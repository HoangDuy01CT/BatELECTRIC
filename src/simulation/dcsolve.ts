import { getDef } from '../devices';
import { kindOf } from '../devices/variants';
import { pinKey } from '../model/circuit';
import type { CircuitProject, DeviceInstance } from '../model/types';
import type { SimMessage } from './types';

/**
 * Bộ giải mạch một chiều bằng phương pháp điện thế nút (MNA, dạng Norton).
 *
 * Phần tử: nguồn DC (có nội trở), điện trở, biến trở, đèn / còi / van điện từ / cuộn dây DC (điện trở tương đương),
 * diode, LED, Zener (mô hình tuyến tính từng đoạn, lặp đến khi trạng thái ổn định), tiếp điểm / công tắc / cầu chì đóng
 * (điện trở nhỏ 1 mΩ), ampe kế (10 mΩ), volt kế (10 MΩ), cảm biến 3 dây (tải nuôi ~10 mA + ngõ ra là tiếp điểm).
 *
 * Chỉ giải những mạng có nối với một nguồn DC; phần xoay chiều không bị chạm tới.
 */

export interface DcInput {
  project: CircuitProject;
  /** Các cặp chân đang thông nhau bên trong thiết bị (tiếp điểm đang đóng). */
  links: (d: DeviceInstance) => [string, string][];
  /** Đầu ra DC của bộ nguồn / chỉnh lưu đang có điện. */
  derived: Map<string, { volts: number; kind: 'AC' | 'DC' }>;
}

export type ElemKind = 'source' | 'link' | 'res' | 'load' | 'diode' | 'led' | 'zener' | 'meterV' | 'meterA' | 'sensor' | 'supply';

export interface DcElem {
  id: string;
  dev: string;
  kind: ElemKind;
  pa: string;
  pb: string;
  a: number;
  b: number;
  /** Điện áp a − b (V) và dòng chảy từ a sang b (A). Với nguồn: dòng đi ra từ cực + qua mạch. */
  v: number;
  i: number;
}

export interface DcSolution {
  active: boolean;
  elems: DcElem[];
  /** Điện thế (V, so với cực − của nguồn trong cùng mạng) của từng chân có điện. */
  pinV: Map<string, number>;
  /** Dòng lớn nhất qua thiết bị (A) và dòng qua từng chân (A, trị tuyệt đối). */
  devI: Record<string, number>;
  pinI: Record<string, number>;
  /** Điện áp rơi trên thiết bị hai chân (V). */
  devV: Record<string, number>;
  devices: Set<string>;
  messages: SimMessage[];
  /** Điện áp giữa hai chân (a − b); null nếu một trong hai chân không nằm trong mạng có điện. */
  between: (dev: string, a: string, b: string) => number | null;
  energized: (dev: string, pin: string) => boolean;
}

const EMPTY: DcSolution = {
  active: false, elems: [], pinV: new Map(), devI: {}, pinI: {}, devV: {}, devices: new Set(), messages: [],
  between: () => null, energized: () => false,
};

const GMIN = 1e-12;
const R_LINK = 0.001;
const num = (v: unknown, fb: number) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fb;
};
/** Điện áp định mức từ thông số dạng "24 V DC" hoặc số. */
const rated = (v: unknown, fb = 24): { v: number; dc: boolean; ac: boolean } => {
  const s = String(v ?? '');
  return { v: num(v, fb), dc: /DC/i.test(s) || typeof v === 'number', ac: /AC/i.test(s) };
};
const fmtA = (x: number) => (Math.abs(x) < 1 ? `${(x * 1000).toFixed(x * 1000 < 10 ? 1 : 0)} mA` : `${x.toFixed(2)} A`);
const fmtV = (x: number) => `${x.toFixed(x < 10 ? 2 : 1)} V`;

interface Branch {
  elem: number;
  a: number;
  b: number;
  vf: number;
  rd: number;
  on: boolean;
  /** Dòng nhánh (A) chảy a → b. */
  i: number;
}

interface RawElem {
  id: string;
  dev: string;
  kind: ElemKind;
  pa: string;
  pb: string;
  a: number;
  b: number;
  g: number;
  /** Nguồn: E (V). */
  e?: number;
  /** Nhánh diode (bật/tắt theo vòng lặp). */
  branches?: { a: number; b: number; vf: number; rd: number }[];
  meta?: Record<string, number | string>;
}

function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-30) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/** Điện trở tương đương của tải DC từ điện áp và công suất định mức. */
const loadR = (v: number, p: number) => Math.max(0.01, (v * v) / Math.max(0.01, p));

export function solveDc(inp: DcInput): DcSolution {
  const { project } = inp;
  // 1. Nút: chỉ hợp nhất theo dây nối.
  const par = new Map<string, string>();
  const find = (k: string): string => {
    let r = k;
    while ((par.get(r) ?? r) !== r) r = par.get(r)!;
    let c = k;
    while ((par.get(c) ?? c) !== r) {
      const n = par.get(c) ?? c;
      par.set(c, r);
      c = n;
    }
    return r;
  };
  for (const c of project.connections) {
    const a = find(pinKey(c.from));
    const b = find(pinKey(c.to));
    if (a !== b) par.set(a, b);
  }
  const ids = new Map<string, number>();
  const nodeOf = (dev: string, pin: string) => {
    const r = find(pinKey({ deviceId: dev, pinId: pin }));
    if (!ids.has(r)) ids.set(r, ids.size);
    return ids.get(r)!;
  };

  // 2. Phần tử.
  const els: RawElem[] = [];
  const hasPin = (d: DeviceInstance, p: string) => getDef(d.type).pins.some((x) => x.id === p);
  const two = (d: DeviceInstance): [string, string] => {
    const p = getDef(d.type).pins;
    return [p[0].id, p[1].id];
  };
  const add = (e: Omit<RawElem, 'a' | 'b'> & { devId?: string }) => {
    els.push({ ...e, a: nodeOf(e.dev, e.pa), b: nodeOf(e.dev, e.pb) });
  };
  for (const id of project.order) {
    const d = project.devices[id];
    const k = kindOf(d.type);
    const mk = (kind: ElemKind, pa: string, pb: string, g: number, extra: Partial<RawElem> = {}) =>
      add({ id: `${id}:${pa}-${pb}:${kind}`, dev: id, kind, pa, pb, g, ...extra });
    // Nguồn
    if (d.type === 'source_dc') {
      mk('source', '+', '-', 1 / Math.max(1e-3, num(d.params.rin, 0.05)), { e: num(d.params.voltage, 24), meta: { imax: num(d.params.imax, 10) } });
    } else if (d.type === 'converter') {
      const o = inp.derived.get(id);
      if (o && o.kind === 'DC') mk('source', 'OUT+', 'OUT-', 1 / 100, { e: o.volts, meta: { imax: 0.02 } });
    } else if (d.type === 'psu' || d.type === 'rectifier') {
      const o = inp.derived.get(id);
      if (o && o.kind === 'DC') {
        const [p, n] = d.type === 'psu' ? ['+', '-'] : ['DC+', 'DC-'];
        mk('source', p, n, 1 / (d.type === 'psu' ? 0.05 : 0.5), { e: o.volts, meta: { imax: d.type === 'psu' ? num(d.params.current, 5) : 1e9 } });
      }
    }
    // Tiếp điểm đang đóng bên trong thiết bị.
    const isAm = k === 'ammeter';
    for (const [a, b] of inp.links(d)) {
      if (!hasPin(d, a) || !hasPin(d, b)) continue;
      const sensor = ['proximity', 'photo', 'level', 'laser', 'cylsensor'].includes(k);
      mk(isAm ? 'meterA' : sensor ? 'sensor' : 'link', a, b, 1 / (isAm ? 0.01 : sensor ? 0.5 : R_LINK));
    }
    switch (k) {
      case 'resistor':
        mk('res', 'A', 'B', 1 / Math.max(1e-3, num(d.params.r, 1000)), { meta: { pmax: num(d.params.power, 0.25) } });
        break;
      case 'pot': {
        const r = Math.max(1, num(d.params.r, 10000));
        const w = Math.min(0.999, Math.max(0.001, num(d.params.pos, 50) / 100));
        mk('res', 'A', 'W', 1 / (r * w), { meta: { pmax: num(d.params.power, 0.5) / 2 } });
        mk('res', 'W', 'B', 1 / (r * (1 - w)), { meta: { pmax: num(d.params.power, 0.5) / 2 } });
        break;
      }
      case 'lamp':
      case 'lamp_green':
      case 'lamp_red':
      case 'lamp_yellow':
      case 'bulb':
      case 'buzzer': {
        const r = rated(d.params.voltage);
        if (r.ac && !r.dc) break;
        if (hasPin(d, 'X1')) mk('load', 'X1', 'X2', 1 / loadR(r.v, num(d.params.power, 3)), { meta: { vr: r.v, pr: num(d.params.power, 3) } });
        break;
      }
      case 'motor3_kdb':
        // Băng tải phân loại: cuộn gạt Y1-Y2 là tải một chiều 8 W.
        if (d.type === 'conveyor_sort' || d.type === 'conveyor_safe') {
          const o = inp.derived.get(id);
          if (o && o.kind === 'DC') mk('source', 'AO', 'N', 1 / 100, { e: o.volts, meta: { imax: 0.02 } });
          const ow = inp.derived.get(`${id}#w`);
          if (ow && ow.kind === 'DC') mk('source', 'AW', 'N', 1 / 100, { e: ow.volts, meta: { imax: 0.02 } });
          const v = num(d.params.coilV, 24);
          mk('load', 'Y1', 'Y2', 1 / loadR(v, 8), { meta: { vr: v, pr: 8, coil: 1 } });
        }
        break;
      case 'solenoid': {
        const r = rated(d.params.voltage);
        if (r.dc) mk('load', 'A1', 'A2', 1 / loadR(r.v, num(d.params.power, 8)), { meta: { vr: r.v, pr: num(d.params.power, 8) } });
        break;
      }
      case 'contactor':
      case 'relay':
      case 'timer': {
        const raw = String(d.params.coilVoltage ?? '');
        if (!/DC/i.test(raw)) break;
        const v = num(raw, 24);
        const p = k === 'contactor' ? 4 : k === 'timer' ? 1 : 1.2;
        if (hasPin(d, 'A1') && hasPin(d, 'A2')) mk('load', 'A1', 'A2', 1 / loadR(v, p), { meta: { vr: v, pr: p, coil: 1 } });
        break;
      }
      case 'diode': {
        const [a, c] = two(d);
        add({ id: `${id}:${a}-${c}:diode`, dev: id, kind: 'diode', pa: a, pb: c, g: GMIN, branches: [{ a: nodeOf(id, a), b: nodeOf(id, c), vf: num(d.params.vf, 0.7), rd: 0.1 }], meta: { imax: num(d.params.i, 1) } });
        break;
      }
      case 'led': {
        const [a, c] = two(d);
        add({ id: `${id}:${a}-${c}:led`, dev: id, kind: 'led', pa: a, pb: c, g: GMIN, branches: [{ a: nodeOf(id, a), b: nodeOf(id, c), vf: num(d.params.vf, 2), rd: 2 }], meta: { imax: num(d.params.if, 20) / 1000 } });
        break;
      }
      case 'zener': {
        const [a, c] = two(d);
        const vz = Math.max(0.5, num(d.params.vz, 5.1));
        add({
          id: `${id}:${a}-${c}:zener`, dev: id, kind: 'zener', pa: a, pb: c, g: GMIN,
          branches: [{ a: nodeOf(id, a), b: nodeOf(id, c), vf: 0.7, rd: 0.1 }, { a: nodeOf(id, c), b: nodeOf(id, a), vf: vz, rd: 1 }],
          meta: { pmax: num(d.params.power, 0.5), vz },
        });
        break;
      }
      case 'voltmeter':
        if (hasPin(d, '1') && hasPin(d, '2')) mk('meterV', '1', '2', 1e-7);
        break;
      case 'proximity':
      case 'photo':
      case 'level':
      case 'laser':
      case 'cylsensor':
        if (hasPin(d, 'BN') && hasPin(d, 'BU')) mk('supply', 'BN', 'BU', 1 / 2400);
        break;
      default:
        break;
    }
  }
  if (!els.some((e) => e.kind === 'source')) return EMPTY;

  // 3. Mạng con có nguồn: hợp nhất nút theo phần tử (kể cả diode, để biết "có thể chạm tới nguồn").
  const n = ids.size;
  const cp = Array.from({ length: n }, (_, i) => i);
  const cf = (x: number): number => (cp[x] === x ? x : (cp[x] = cf(cp[x])));
  for (const e of els) cp[cf(e.a)] = cf(e.b);
  const srcComps = new Set(els.filter((e) => e.kind === 'source').map((e) => cf(e.a)));
  const inScope = (node: number) => srcComps.has(cf(node));

  const nodeVolt = new Array<number>(n).fill(NaN);
  const result: DcElem[] = [];
  const messages: SimMessage[] = [];
  const diodeBranches: Branch[] = [];

  for (const comp of srcComps) {
    const nodes = Array.from({ length: n }, (_, i) => i).filter((i) => cf(i) === comp);
    const idx = new Map(nodes.map((x, i) => [x, i]));
    const cel = els.filter((e) => inScope(e.a) && cf(e.a) === comp);
    const ref = cel.find((e) => e.kind === 'source')!.b; // cực − của nguồn đầu tiên
    const brs: Branch[] = [];
    cel.forEach((e) => {
      const ei = els.indexOf(e);
      for (const br of e.branches ?? []) brs.push({ elem: ei, a: br.a, b: br.b, vf: br.vf, rd: br.rd, on: false, i: 0 });
    });
    const m = nodes.length;
    let x: number[] = new Array(m).fill(0);
    const build = () => {
      const A = Array.from({ length: m }, () => new Array<number>(m).fill(0));
      const z = new Array<number>(m).fill(0);
      const stamp = (a: number, b: number, g: number) => {
        const ia = idx.get(a)!, ib = idx.get(b)!;
        A[ia][ia] += g; A[ib][ib] += g; A[ia][ib] -= g; A[ib][ia] -= g;
      };
      for (let i = 0; i < m; i++) A[i][i] += GMIN;
      for (const e of cel) {
        if (e.a === e.b) continue;
        stamp(e.a, e.b, e.g);
        if (e.e !== undefined) {
          z[idx.get(e.a)!] += e.e * e.g;
          z[idx.get(e.b)!] -= e.e * e.g;
        }
      }
      for (const br of brs) {
        if (!br.on || br.a === br.b) continue;
        const g = 1 / br.rd;
        stamp(br.a, br.b, g);
        z[idx.get(br.a)!] += br.vf * g;
        z[idx.get(br.b)!] -= br.vf * g;
      }
      // Đặt nút tham chiếu = 0 V: bỏ hàng/cột của nó.
      const r = idx.get(ref)!;
      const keep = Array.from({ length: m }, (_, i) => i).filter((i) => i !== r);
      const A2 = keep.map((i) => keep.map((j) => A[i][j]));
      const z2 = keep.map((i) => z[i]);
      const sol = A2.length ? solveLinear(A2, z2) : [];
      const out = new Array<number>(m).fill(0);
      if (sol) keep.forEach((i, k) => (out[i] = sol[k]));
      return { out, ok: !!sol };
    };
    let guard = 0;
    for (;;) {
      const r = build();
      x = r.out;
      let changed = false;
      for (const br of brs) {
        const vd = x[idx.get(br.a)!] - x[idx.get(br.b)!];
        const cur = br.on ? (vd - br.vf) / br.rd : 0;
        if (!br.on && vd > br.vf + 1e-9) {
          br.on = true;
          changed = true;
        } else if (br.on && cur < -1e-12) {
          br.on = false;
          changed = true;
        }
      }
      if (!changed || ++guard > 60) break;
    }
    // Nút "có điện": nối với nút tham chiếu qua phần tử dẫn (g > 1e-9 hoặc diode đang mở).
    const live = new Set<number>([ref]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const e of cel) {
        const on = e.branches ? brs.some((b) => b.elem === els.indexOf(e) && b.on) : e.g > 1e-9;
        if (!on) continue;
        if (live.has(e.a) !== live.has(e.b)) {
          live.add(e.a);
          live.add(e.b);
          grew = true;
        }
      }
    }
    nodes.forEach((nd, i) => {
      if (live.has(nd)) nodeVolt[nd] = x[i];
    });
    // Dòng qua từng phần tử.
    for (const e of cel) {
      const va = nodeVolt[e.a], vb = nodeVolt[e.b];
      const a = Number.isFinite(va) ? va : 0, b = Number.isFinite(vb) ? vb : 0;
      let cur: number;
      if (e.kind === 'source') cur = ((e.e ?? 0) - (a - b)) * e.g;
      else if (e.branches) {
        cur = 0;
        const ei = els.indexOf(e);
        const mine = brs.filter((br) => br.elem === ei);
        mine.forEach((br, k) => {
          const vd = (Number.isFinite(nodeVolt[br.a]) ? nodeVolt[br.a] : 0) - (Number.isFinite(nodeVolt[br.b]) ? nodeVolt[br.b] : 0);
          const ib = br.on ? (vd - br.vf) / br.rd : 0;
          cur += k === 0 ? ib : -ib; // nhánh thứ hai (Zener ngược) đi từ K về A
        });
      } else cur = (a - b) * e.g;
      if (Math.abs(cur) < 1e-9) cur = 0;
      result.push({ id: e.id, dev: e.dev, kind: e.kind, pa: e.pa, pb: e.pb, a: e.a, b: e.b, v: a - b, i: cur });
    }
    diodeBranches.push(...brs);
  }

  // 4. Gom kết quả theo chân và thiết bị.
  const pinV = new Map<string, number>();
  const devI: Record<string, number> = {};
  const pinI: Record<string, number> = {};
  const devV: Record<string, number> = {};
  const devices = new Set<string>();
  for (const e of result) {
    devices.add(e.dev);
    devI[e.dev] = Math.max(devI[e.dev] ?? 0, Math.abs(e.i));
    for (const p of [e.pa, e.pb]) pinI[pinKey({ deviceId: e.dev, pinId: p })] = Math.max(pinI[pinKey({ deviceId: e.dev, pinId: p })] ?? 0, Math.abs(e.i));
    if (e.kind !== 'link' && e.kind !== 'sensor' && e.kind !== 'meterA') devV[e.dev] = Math.max(devV[e.dev] ?? 0, Math.abs(e.v));
  }
  for (const id of project.order) {
    for (const p of getDef(project.devices[id].type).pins) {
      const nd = ids.get(find(pinKey({ deviceId: id, pinId: p.id })));
      if (nd !== undefined && Number.isFinite(nodeVolt[nd])) pinV.set(pinKey({ deviceId: id, pinId: p.id }), nodeVolt[nd]);
    }
  }
  const between = (dev: string, a: string, b: string) => {
    const va = pinV.get(pinKey({ deviceId: dev, pinId: a }));
    const vb = pinV.get(pinKey({ deviceId: dev, pinId: b }));
    return va === undefined || vb === undefined ? null : va - vb;
  };
  const energized = (dev: string, pin: string) => {
    const v = pinV.get(pinKey({ deviceId: dev, pinId: pin }));
    return v !== undefined && Math.abs(v) > 0.05;
  };

  // 5. Cảnh báo bằng tiếng Việt.
  const tag = (id: string) => project.devices[id].tag;
  const msg = (cat: SimMessage['cat'], tone: SimMessage['tone'], text: string, deviceId?: string) => messages.push({ cat, tone, text, deviceId });
  const hasWire = (dev: string, pin: string) => project.connections.some((c) => [c.from, c.to].some((r) => r.deviceId === dev && r.pinId === pin));
  for (const e of result) {
    const raw = els.find((x) => x.id === e.id)!;
    const d = project.devices[e.dev];
    const I = Math.abs(e.i), V = Math.abs(e.v);
    if (e.kind === 'source') {
      const E = raw.e ?? 0;
      const vt = e.v;
      const imax = num(raw.meta?.imax, 1e9);
      if (E > 1 && (vt < 0.1 * E || I > 5 * imax)) {
        msg('short', 'error', `Ngắn mạch DC: hai cực của ${d.tag} (${fmtV(E)}) gần như nối thẳng với nhau, điện áp ra sụp còn ${fmtV(Math.max(0, vt))}, dòng tính được ${fmtA(I)}. Tìm dây nối thẳng cực + với cực − hoặc tải bị chập; ngoài thực tế cầu chì hoặc áp tô mát phải cắt.`, e.dev);
      } else if (I > imax * 1.001) {
        msg('overload', 'warn', `Nguồn ${d.tag} quá tải: dòng ${fmtA(I)} vượt dòng định mức ${fmtA(imax)}. Giảm tải hoặc dùng nguồn lớn hơn.`, e.dev);
      } else if (I < 1e-6 && (raw.pa === 'AO' || raw.pa === 'AW') && (!hasWire(e.dev, raw.pa) || E < 0.01)) {
        // Ngõ ra analog của băng tải chưa nối dây: không cần cảnh báo.
      } else if (I < 1e-6 && els.some((x) => x.kind === 'load' || x.kind === 'res' || x.kind === 'led')) {
        msg('wiring', 'info', `Mạch DC của ${d.tag} đang hở: nguồn không cấp dòng. Kiểm tra công tắc/tiếp điểm đang cắt hoặc dây chưa nối về cực âm.`, e.dev);
      }
    } else if (e.kind === 'res') {
      const P = I * I * (1 / raw.g);
      const pmax = num(raw.meta?.pmax, 0.25);
      if (P > pmax * 1.0001) msg('overload', 'warn', `Điện trở ${d.tag} quá công suất: tiêu thụ ${P.toFixed(P < 1 ? 2 : 1)} W, định mức ${pmax} W (nóng, có thể cháy). Tăng công suất điện trở hoặc giảm dòng.`, e.dev);
    } else if (e.kind === 'led') {
      const imax = num(raw.meta?.imax, 0.02);
      if (I > 1.5 * imax) msg('overload', 'error', `LED ${d.tag} quá dòng: ${fmtA(I)} so với định mức ${fmtA(imax)}. Thiếu hoặc điện trở hạn dòng quá nhỏ, LED sẽ cháy.`, e.dev);
    } else if (e.kind === 'diode') {
      const imax = num(raw.meta?.imax, 1);
      if (I > imax) msg('overload', 'warn', `Diode ${d.tag} quá dòng: ${fmtA(I)} vượt ${fmtA(imax)}.`, e.dev);
    } else if (e.kind === 'zener') {
      const P = I * (e.v < 0 ? num(raw.meta?.vz, 5.1) : 0.7);
      if (e.i < 0 && P > num(raw.meta?.pmax, 0.5)) msg('overload', 'warn', `Zener ${d.tag} quá công suất: ${P.toFixed(2)} W so với ${num(raw.meta?.pmax, 0.5)} W.`, e.dev);
    } else if (e.kind === 'load') {
      const vr = num(raw.meta?.vr, 24);
      const coil = !!raw.meta?.coil;
      const what = coil ? 'Cuộn dây' : d.type.includes('lamp') || d.type === 'bulb' ? 'Đèn' : d.type === 'buzzer' ? 'Còi' : 'Tải';
      if (V > 1.3 * vr && V > 1) msg('overload', 'warn', `${what} ${d.tag} bị cấp ${fmtV(V)}, cao hơn nhiều so với định mức ${fmtV(vr)}: quá áp, dễ hỏng.`, e.dev);
      else if (coil && V > 1 && V < 0.75 * vr) msg('device', 'warn', `Cuộn dây ${d.tag}: chỉ có ${fmtV(V)} (${Math.round((V / vr) * 100)} % định mức ${fmtV(vr)}) nên không hút. Kiểm tra điện trở nối tiếp hoặc sụt áp trên dây.`, e.dev);
      else if (!coil && V > 1 && V < 0.75 * vr) msg('device', 'info', `${what} ${d.tag}: chỉ có ${fmtV(V)} (định mức ${fmtV(vr)}) nên không đạt đủ.`, e.dev);
    } else if (e.kind === 'sensor' && I > 0.2) {
      msg('overload', 'error', `Ngõ ra cảm biến ${d.tag} mang ${fmtA(I)}, vượt giới hạn 200 mA: quá dòng hoặc ngắn mạch phía tải. Cảm biến thật sẽ tự ngắt bảo vệ.`, e.dev);
    } else if (e.kind === 'link' && I > 0 && d.type !== 'terminal') {
      const k = kindOf(d.type);
      const lim = k === 'fuse' || ['mcb', 'mccb', 'acb', 'mpcb', 'rcd', 'rcbo', 'isolator'].includes(k) ? num(d.params.rating, 0) : 0;
      if (lim > 0 && I > lim * 1.13) msg('overload', 'warn', `${d.tag}: dòng ${fmtA(I)} vượt định mức ${lim} A.`, e.dev);
    }
  }
  // Hở mạch: tải có một chân có điện, chân kia là đầu cụt (không còn phần tử nào khác nối vào nút đó).
  const deg = new Map<number, number>();
  for (const e of els) if (e.a !== e.b) for (const nd of [e.a, e.b]) deg.set(nd, (deg.get(nd) ?? 0) + 1);
  const seen = new Set<string>();
  for (const e of els) {
    if (!['res', 'load', 'led'].includes(e.kind) || !inScope(e.a) || e.a === e.b) continue;
    if (project.devices[e.dev].type === 'pot') continue;
    for (const [near, far, pn, pf] of [[e.a, e.b, e.pa, e.pb], [e.b, e.a, e.pb, e.pa]] as [number, number, string, string][]) {
      if ((deg.get(far) ?? 0) > 1 || (deg.get(near) ?? 0) < 2 || seen.has(e.dev)) continue;
      const vn = nodeVolt[near];
      if (!Number.isFinite(vn) || Math.abs(vn) < 0.05) continue; // phía có điện chỉ ở 0 V: bình thường
      seen.add(e.dev);
      const noWire = !hasWire(e.dev, pf);
      msg('wiring', noWire ? 'warn' : 'info',
        noWire
          ? `Hở mạch: ${tag(e.dev)} có điện ở chân ${pn} nhưng chân ${pf} chưa nối dây về cực âm nguồn nên không có dòng.`
          : `Hở mạch: ${tag(e.dev)} có điện ở chân ${pn} nhưng dây ở chân ${pf} không dẫn tiếp về cực âm nguồn nên không có dòng.`,
        e.dev);
    }
  }
  void diodeBranches;
  return { active: true, elems: result, pinV, devI, pinI, devV, devices, messages, between, energized };
}
