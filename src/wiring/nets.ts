import { pinKey } from '../model/circuit';
import type { CircuitProject, PinRef } from '../model/types';
import { getDef } from '../devices';
import { NEEDS_PE } from '../simulation/wirecheck';
import { WIRE_COLORS } from './paths';
import { wireColor } from './colors';

/** Các thiết bị nguồn và tên chân nguồn của chúng: dùng để đặt tên mạng và dò ngắn mạch khi đấu dây. */
const SOURCE_PINS: Record<string, string[]> = {
  source_ac3: ['L1', 'L2', 'L3', 'N', 'PE'],
  source_ac1: ['L', 'N'],
  source_dc: ['+', '-'],
};

/** Nhãn chân nguồn, thống nhất giữa các nguồn: N và PE dùng chung, còn pha và cực DC tách theo từng nguồn. */
function sourceClass(project: CircuitProject, ref: PinRef): string | null {
  const d = project.devices[ref.deviceId];
  if (!d || !SOURCE_PINS[d.type]?.includes(ref.pinId)) return null;
  if (ref.pinId === 'N' || ref.pinId === 'PE') return ref.pinId;
  return `${ref.pinId}@${ref.deviceId}`;
}
const classLabel = (c: string) => (c === '-' || c.startsWith('-@') ? '−' : c.split('@')[0]);

class UF {
  p = new Map<string, string>();
  find(k: string): string {
    let r = k;
    while ((this.p.get(r) ?? r) !== r) r = this.p.get(r)!;
    this.p.set(k, r);
    return r;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.p.set(ra, rb);
  }
}

export interface NetInfo {
  /** Mã nhóm dây cùng điện thế. */
  key: string;
  /** Tên hiển thị: L1, N, PE, +, −... hoặc N1, N2 khi mạng không nối thẳng tới chân nguồn. */
  name: string;
  /** true nếu tên lấy từ chân nguồn (chắc chắn), false nếu chỉ là số thứ tự. */
  named: boolean;
  /** Các nhãn nguồn khác nhau trong mạng; từ 2 trở lên là ngắn mạch giữa các chân nguồn. */
  classes: string[];
}

export interface NetMap {
  netOf: (ref: PinRef) => NetInfo;
  byConnection: Map<string, NetInfo>;
  nets: NetInfo[];
}

const cache = new WeakMap<object, NetMap>();

/** Gom các chân nối dây thành mạng (cùng điện thế khi chỉ xét dây, chưa tính tiếp điểm hay cuộn dây). */
export function buildNets(project: CircuitProject): NetMap {
  const hit = cache.get(project);
  if (hit) return hit;
  const uf = new UF();
  for (const c of project.connections) uf.union(pinKey(c.from), pinKey(c.to));
  const classes = new Map<string, Set<string>>();
  const pinsOfRoot = new Map<string, PinRef[]>();
  const add = (ref: PinRef) => {
    const r = uf.find(pinKey(ref));
    (pinsOfRoot.get(r) ?? pinsOfRoot.set(r, []).get(r)!).push(ref);
    const cl = sourceClass(project, ref);
    if (cl) (classes.get(r) ?? classes.set(r, new Set()).get(r)!).add(cl);
  };
  for (const c of project.connections) {
    add(c.from);
    add(c.to);
  }
  // thêm cả các chân nguồn có sẵn trong mạng chưa được liệt kê (cùng một chân chỉ cần thuộc về mạng)
  const infos = new Map<string, NetInfo>();
  let n = 0;
  for (const root of [...pinsOfRoot.keys()].sort()) {
    const cls = [...(classes.get(root) ?? [])].sort();
    const named = cls.length === 1;
    infos.set(root, { key: root, name: named ? classLabel(cls[0]) : cls.length > 1 ? cls.map(classLabel).join('+') : `N${++n}`, named, classes: cls });
  }
  // đánh số lại cho ổn định theo thứ tự dây
  const byConnection = new Map<string, NetInfo>();
  for (const c of project.connections) byConnection.set(c.id, infos.get(uf.find(pinKey(c.from)))!);
  const map: NetMap = {
    netOf: (ref) => infos.get(uf.find(pinKey(ref))) ?? { key: pinKey(ref), name: '', named: false, classes: [] },
    byConnection,
    nets: [...infos.values()],
  };
  cache.set(project, map);
  return map;
}

/**
 * Nếu nối hai chân này thì có gộp hai mạng nguồn khác nhau không (vd L1 với L2, + với −)?
 * Trả về lời mô tả hoặc null. Chỉ phát hiện ngắn mạch giữa các chân của thiết bị nguồn;
 * ngắn mạch qua tiếp điểm hay tải do bộ mô phỏng báo khi chạy.
 */
export function shortIfJoined(project: CircuitProject, a: PinRef, b: PinRef): string | null {
  const nets = buildNets(project);
  const na = nets.netOf(a);
  const nb = nets.netOf(b);
  const ca = new Set<string>(na.classes);
  const cb = new Set<string>(nb.classes);
  // chân nguồn chưa có dây vẫn tính
  const sa = sourceClass(project, a);
  const sb = sourceClass(project, b);
  if (sa) ca.add(sa);
  if (sb) cb.add(sb);
  const all = new Set([...ca, ...cb]);
  if (all.size < 2) return null;
  return `Nối hai chân này sẽ nối tắt ${[...all].map(classLabel).join(' với ')} của nguồn: gây ngắn mạch.`;
}

const colorName = (hex: string | undefined) => (hex ? WIRE_COLORS.find((c) => c.value === hex)?.name ?? hex : '');

export interface WireRow {
  no: number;
  id: string;
  from: string;
  to: string;
  net: string;
  color: string;
  section: string;
  length: string;
}

/** Bảng đấu dây: mỗi dây một hàng, chân gọi theo "ký hiệu thiết bị.tên chân" như trên tủ điện. */
export function wiringRows(project: CircuitProject): WireRow[] {
  const nets = buildNets(project);
  const end = (r: PinRef) => `${project.devices[r.deviceId]?.tag ?? '?'}.${r.pinId}`;
  return project.connections.map((c, i) => ({
    no: i + 1,
    id: c.id,
    from: end(c.from),
    to: end(c.to) + (c.tap ? ' (rẽ nhánh)' : ''),
    net: nets.byConnection.get(c.id)?.name ?? '',
    color: colorName(c.color ?? wireColor('view2d', c.from.pinId, c.to.pinId, c.id)) + (c.colorB && c.colorB !== c.color ? ` / ${colorName(c.colorB)}` : ''),
    section: c.section ? `${c.section}` : '',
    length: c.length ? `${c.length}` : '',
  }));
}

export function wiringCsv(project: CircuitProject): string {
  const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
  const head = ['Số dây', 'Từ (thiết bị.chân)', 'Đến (thiết bị.chân)', 'Mạng', 'Màu dây', 'Tiết diện (mm²)', 'Chiều dài (m)'];
  const rows = wiringRows(project).map((r) => [r.no, r.from, r.to, r.net, r.color, r.section, r.length].map(q).join(','));
  return '\uFEFF' + [head.map(q).join(','), ...rows].join('\r\n');
}

export interface StaticIssue {
  tone: 'err' | 'warn';
  text: string;
  deviceId?: string;
  wireId?: string;
}

/**
 * Kiểm tra đấu dây ngay khi thiết kế (không cần chạy mô phỏng): chân nguồn bị nối tắt với nhau,
 * thiết bị chưa có dây nào, thiết bị vỏ kim loại chưa nối PE, cuộn dây chỉ nối một đầu.
 * Đây là kiểm tra theo cấu trúc dây, không thay cho việc chạy mô phỏng.
 */
export function staticWiringIssues(project: CircuitProject): StaticIssue[] {
  const out: StaticIssue[] = [];
  const nets = buildNets(project);
  const seen = new Set<string>();
  for (const c of project.connections) {
    const n = nets.byConnection.get(c.id)!;
    if (n.classes.length > 1 && !seen.has(n.key)) {
      seen.add(n.key);
      out.push({ tone: 'err', wireId: c.id, text: `Ngắn mạch nguồn: ${n.classes.map(classLabel).join(' và ')} đang nối chung một mạng (có dây ${project.devices[c.from.deviceId]?.tag}.${c.from.pinId} ↔ ${project.devices[c.to.deviceId]?.tag}.${c.to.pinId} trong mạng đó).` });
    }
  }
  const wired = new Set<string>();
  for (const c of project.connections) {
    wired.add(pinKey(c.from));
    wired.add(pinKey(c.to));
  }
  const devicePins = (id: string) => getDef(project.devices[id].type).pins;
  for (const id of project.order) {
    const d = project.devices[id];
    const pins = devicePins(id);
    const mine = pins.filter((p) => wired.has(pinKey({ deviceId: id, pinId: p.id })));
    if (pins.length > 0 && mine.length === 0) {
      out.push({ tone: 'warn', deviceId: id, text: `${d.tag}: chưa có dây nào nối vào.` });
      continue;
    }
    if (NEEDS_PE.has(d.type) && pins.some((p) => p.id === 'PE') && !wired.has(pinKey({ deviceId: id, pinId: 'PE' }))) {
      out.push({ tone: 'warn', deviceId: id, text: `${d.tag}: chưa nối chân PE (tiếp địa vỏ).` });
    }
    const a1 = pins.some((p) => p.id === 'A1');
    const a2 = pins.some((p) => p.id === 'A2');
    if (a1 && a2 && wired.has(pinKey({ deviceId: id, pinId: 'A1' })) !== wired.has(pinKey({ deviceId: id, pinId: 'A2' }))) {
      out.push({ tone: 'warn', deviceId: id, text: `${d.tag}: cuộn dây (A1/A2) mới nối một đầu, chưa thành mạch kín.` });
    }
  }
  return out;
}
