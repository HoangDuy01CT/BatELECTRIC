import { pinKey } from '../model/circuit';
import type { CircuitProject } from '../model/types';
import type { CurrentReport, LoadReading } from './types';

/**
 * Tính dòng điện từng nhánh từ danh sách tải mà engine cung cấp.
 *
 * Cách làm (mức "dòng theo đường đi", KHÔNG phải bộ giải mạch đầy đủ):
 *  - Mỗi tải kéo một dòng xác định theo thông số (P, U, cos φ, η, ...).
 *  - Dòng được lần theo đường ngắn nhất qua các tiếp điểm đang đóng về đầu nguồn.
 *  - Dòng ở chỗ nhiều tải dùng chung dây = tổng (dây trung tính cộng theo pha).
 * Giới hạn: không chia dòng cho các nhánh song song, không có tổng trở, sụt áp chỉ để hiển thị.
 */

export interface LoadSpec {
  devId: string;
  /** Chân nhận dòng "đi vào" (mỗi chân mang dòng `amps`). */
  hot: string[];
  /** Chân "trở về" (trung tính / cực âm) cũng mang dòng `amps`. */
  ret: string[];
  amps: number;
  reading: LoadReading;
  /** Điện áp cấp (V) để quy đổi công suất khi qua bộ biến đổi. */
  volts: number;
}

export type ConverterKind = 'transformer' | 'psu' | 'rectifier' | 'vfd' | 'softstart';
export interface ConverterSpec {
  devId: string;
  kind: ConverterKind;
  /** Chân đầu vào mang dòng. */
  inHot: string[];
  inRet: string[];
  /** Điện áp đầu vào (V, điện áp mà nguồn cấp thật sự) và số pha đầu vào. */
  vIn: number;
  phasesIn: 1 | 3;
  /** Điện áp đầu ra. */
  vOut: number;
}

export interface SourceTerm {
  devId: string;
  pin: string;
  cls: string;
  /** Nếu là đầu ra của bộ biến đổi: id bộ biến đổi. */
  converter?: string;
}

export interface FlowInput {
  project: CircuitProject;
  links: (devId: string) => [string, string][];
  sources: SourceTerm[];
  loads: LoadSpec[];
  converters: ConverterSpec[];
  /** Cặp đầu nguồn đang bị nối tắt (pha-pha, pha-trung tính) và dòng ngắn mạch giả định. */
  shorts: { a: SourceTerm; b: SourceTerm; amps: number }[];
  /** Chạm đất: đầu nguồn mang điện nối với PE; dòng chạm đất giả định. */
  earth: { a: SourceTerm; b: SourceTerm; amps: number }[];
}

const ANGLE: Record<string, number> = { L1: 0, L2: -120, L3: 120 };
const angleOf = (cls: string) => ((ANGLE[cls] ?? 0) * Math.PI) / 180;

interface Edge {
  dev: string;
  a: string;
  b: string;
  na: string;
  nb: string;
}
interface Term {
  re: number;
  im: number;
}

export interface FlowResult {
  report: CurrentReport;
  /** Dòng ngắn mạch / chạm đất chạy qua từng cực của thiết bị (A): khoá "<dev>:<a>-<b>". */
  edgeFault: Record<string, number>;
  /** Dòng chạm đất (rò) đi qua từng thiết bị (A). */
  earthLeak: Record<string, number>;
  /** Dòng ngắn mạch qua từng thiết bị (A). */
  shortThrough: Record<string, number>;
}

const SQRT3 = Math.sqrt(3);

export function computeFlow(inp: FlowInput): FlowResult {
  const { project } = inp;
  // 1. Nút dây: chỉ hợp nhất theo dây nối (không theo tiếp điểm).
  const parent = new Map<string, string>();
  const find = (k: string): string => {
    let r = k;
    while ((parent.get(r) ?? r) !== r) r = parent.get(r)!;
    let c = k;
    while ((parent.get(c) ?? c) !== r) {
      const n = parent.get(c) ?? c;
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  for (const c of project.connections) {
    const ra = find(pinKey(c.from));
    const rb = find(pinKey(c.to));
    if (ra !== rb) parent.set(ra, rb);
  }
  const node = (dev: string, pin: string) => find(pinKey({ deviceId: dev, pinId: pin }));

  // 2. Cạnh: các cặp chân đang thông nhau bên trong thiết bị.
  const edges: Edge[] = [];
  const adj = new Map<string, { to: string; e: number }[]>();
  for (const id of project.order) {
    for (const [a, b] of inp.links(id)) {
      const na = node(id, a);
      const nb = node(id, b);
      if (na === nb) continue;
      const e = edges.length;
      edges.push({ dev: id, a, b, na, nb });
      (adj.get(na) ?? adj.set(na, []).get(na)!).push({ to: nb, e });
      (adj.get(nb) ?? adj.set(nb, []).get(nb)!).push({ to: na, e });
    }
  }
  const srcAt = new Map<string, SourceTerm[]>();
  for (const s of inp.sources) {
    const n = node(s.devId, s.pin);
    srcAt.set(n, [...(srcAt.get(n) ?? []), s]);
  }

  const flows: Term[][] = edges.map(() => []);
  const powE: { p: number; s: number }[] = edges.map(() => ({ p: 0, s: 0 }));
  const pinFlows = new Map<string, Term[]>();
  const addPin = (dev: string, pin: string, t: Term) => {
    const k = `${dev}:${pin}`;
    pinFlows.set(k, [...(pinFlows.get(k) ?? []), t]);
  };
  const addTerm = (e: number, t: Term) => {
    flows[e].push(t);
    addPin(edges[e].dev, edges[e].a, t);
    addPin(edges[e].dev, edges[e].b, t);
  };

  /** Tìm đường ngắn nhất từ nút `from` tới nút thoả `goal`; trả về danh sách cạnh và nút cuối. */
  const bfs = (from: string, goal: (n: string) => boolean): { path: number[]; end: string } | null => {
    if (goal(from)) return { path: [], end: from };
    const prev = new Map<string, { n: string; e: number }>();
    const seen = new Set([from]);
    const q = [from];
    while (q.length) {
      const n = q.shift()!;
      for (const { to, e } of adj.get(n) ?? []) {
        if (seen.has(to)) continue;
        seen.add(to);
        prev.set(to, { n, e });
        if (goal(to)) {
          const path: number[] = [];
          let c = to;
          while (c !== from) {
            const p = prev.get(c)!;
            path.push(p.e);
            c = p.n;
          }
          return { path, end: to };
        }
        q.push(to);
      }
    }
    return null;
  };

  const readings: Record<string, LoadReading> = {};
  const unknown: string[] = [];
  const outAcc = new Map<string, { p: number; s: number; amps: number }>();
  const isHotCls = (c: string) => c === 'L1' || c === 'L2' || c === 'L3' || c === 'L' || c === 'DC+';

  const routeLoad = (l: LoadSpec): { p: number; s: number } | null => {
    let hotAngle = 0;
    let conv: string | undefined;
    let first = true;
    for (const pin of l.hot) {
      const r = bfs(node(l.devId, pin), (n) => srcAt.has(n));
      if (!r) continue;
      const src = srcAt.get(r.end)![0];
      if (first) {
        hotAngle = angleOf(src.cls);
        conv = src.converter;
        first = false;
        if (conv) {
          const acc = outAcc.get(conv) ?? { p: 0, s: 0, amps: 0 };
          acc.p += l.reading.watts;
          acc.s += l.reading.va;
          // dòng ra của bộ biến đổi = dòng của chân hot đầu tiên (một pha / một cực)
          acc.amps += l.amps;
          outAcc.set(conv, acc);
        }
      }
      const a = isHotCls(src.cls) ? angleOf(src.cls) : hotAngle;
      for (const e of r.path) {
        addTerm(e, { re: l.amps * Math.cos(a), im: l.amps * Math.sin(a) });
        // mỗi dây pha mang 1/số-chân-hot công suất của tải
        powE[e].p += l.reading.watts / l.hot.length;
        powE[e].s += l.reading.va / l.hot.length;
      }
      addPin(l.devId, pin, { re: l.amps, im: 0 });
    }
    for (const pin of l.ret) {
      const r = bfs(node(l.devId, pin), (n) => srcAt.has(n));
      if (!r) continue;
      const a = hotAngle + Math.PI;
      for (const e of r.path) addTerm(e, { re: l.amps * Math.cos(a), im: l.amps * Math.sin(a) });
      addPin(l.devId, pin, { re: l.amps, im: 0 });
    }
    readings[l.devId] = l.reading;
    return first ? null : { p: l.reading.watts, s: l.reading.va };
  };

  // 3. Tải thường rồi tải sinh ra từ bộ biến đổi (tối đa 3 tầng: biến áp -> biến tần -> động cơ...).
  let pending: LoadSpec[] = inp.loads;
  const done = new Set<string>();
  for (let round = 0; round < 3 && pending.length; round++) {
    for (const l of pending) routeLoad(l);
    pending = [];
    for (const cv of inp.converters) {
      const acc = outAcc.get(cv.devId);
      if (!acc || done.has(cv.devId) || acc.amps <= 0) continue;
      done.add(cv.devId);
      const eff = cv.kind === 'softstart' ? 0.995 : cv.kind === 'vfd' ? 0.97 : cv.kind === 'transformer' ? 0.95 : cv.kind === 'psu' ? 0.85 : 0.95;
      const pf = cv.kind === 'vfd' ? 0.95 : cv.kind === 'transformer' ? 0 : 0.9; // biến áp dùng công suất biểu kiến
      let sIn: number;
      let pIn: number;
      if (cv.kind === 'transformer' || cv.kind === 'softstart') {
        sIn = acc.s / eff;
        pIn = acc.p / eff;
      } else if (cv.kind === 'vfd') {
        pIn = acc.p / eff;
        sIn = pIn / pf;
      } else {
        // psu / chỉnh lưu: tải một chiều, công suất ra = U * I
        const pOut = cv.vOut * acc.amps;
        pIn = pOut / eff;
        sIn = pIn / pf;
      }
      const iIn = cv.phasesIn === 3 ? sIn / (SQRT3 * cv.vIn) : sIn / cv.vIn;
      const spec: LoadSpec = {
        devId: cv.devId,
        hot: cv.inHot,
        ret: cv.inRet,
        amps: iIn,
        volts: cv.vIn,
        reading: {
          amps: iIn,
          ampsRun: iIn,
          watts: pIn,
          va: sIn,
          pf: sIn > 0 ? pIn / sIn : 1,
          starting: false,
          estimated: true,
        },
      };
      pending.push(spec);
    }
  }

  // 4. Ngắn mạch / chạm đất: dòng giả định chạy qua đường dẫn giữa hai đầu nguồn.
  const shortThrough: Record<string, number> = {};
  const earthLeak: Record<string, number> = {};
  for (const sh of inp.shorts) {
    const r = bfs(node(sh.a.devId, sh.a.pin), (n) => n === node(sh.b.devId, sh.b.pin));
    if (!r) continue;
    for (const e of r.path) {
      shortThrough[edges[e].dev] = Math.max(shortThrough[edges[e].dev] ?? 0, sh.amps);
      addTerm(e, { re: sh.amps, im: 0 });
    }
  }
  for (const ea of inp.earth) {
    const r = bfs(node(ea.a.devId, ea.a.pin), (n) => n === node(ea.b.devId, ea.b.pin));
    if (!r) continue;
    for (const e of r.path) {
      earthLeak[edges[e].dev] = Math.max(earthLeak[edges[e].dev] ?? 0, ea.amps);
      addTerm(e, { re: ea.amps, im: 0 });
    }
  }

  // 5. Tổng hợp.
  const mag = (list: Term[]) => {
    let re = 0;
    let im = 0;
    for (const t of list) {
      re += t.re;
      im += t.im;
    }
    // dây pha cùng góc: cộng đại số; dây trung tính: cộng vectơ
    return Math.hypot(re, im);
  };
  const pins: Record<string, number> = {};
  for (const [k, v] of pinFlows) pins[k] = round(mag(v));
  const device: Record<string, number> = {};
  edges.forEach((e, i) => {
    if (!flows[i].length) return;
    device[e.dev] = Math.max(device[e.dev] ?? 0, mag(flows[i]));
  });
  for (const k of Object.keys(device)) device[k] = round(device[k]);
  const power: Record<string, { p: number; s: number }> = {};
  edges.forEach((e, i) => {
    if (powE[i].s <= 0 && powE[i].p <= 0) return;
    const cur = power[e.dev];
    if (!cur || powE[i].s > cur.s) power[e.dev] = { p: powE[i].p, s: powE[i].s };
  });
  return {
    report: { pins, device, loads: readings, drops: {}, power, unknown, convOut: Object.fromEntries([...outAcc].map(([k, v]) => [k, round(v.amps)])) },
    edgeFault: {},
    earthLeak,
    shortThrough,
  };
}

const round = (x: number) => Math.round(x * 10000) / 10000;

/* ---------------------------- Đường cong thời gian - dòng ---------------------------- */

export type CurveClass = '10A' | '10' | '20' | '30';

/** Thời gian nhảy (s) của rơ-le nhiệt tại bội số x = I / dòng đặt; Infinity nếu không nhảy. */
export function thermalTripTime(x: number, cls: CurveClass = '10'): number {
  if (x <= 1.05) return Infinity;
  const t72 = { '10A': 5, '10': 8, '20': 16, '30': 24 }[cls];
  const k = t72 * (7.2 * 7.2 - 1.05 * 1.05);
  return Math.max(0.05, k / (x * x - 1.05 * 1.05));
}

/** Thời gian nhảy (s) phần nhiệt của áp tô mát tại bội số x = I / In (xấp xỉ đường cong IEC 60898). */
export function breakerTripTime(x: number): number {
  if (x <= 1.13) return Infinity; // dưới ngưỡng không nhảy
  // Xấp xỉ: 1,45 In ~ 450 s; 2 In ~ 100 s; 3 In ~ 23 s; 5 In ~ 4 s. Không phải đường cong của hãng nào.
  return Math.max(0.05, 520 / Math.pow(x * x - 1, 1.5));
}

/** Bội số cắt từ theo đường cong B/C/D. */
export const MAGNETIC: Record<string, number> = { B: 5, C: 10, D: 20 };
