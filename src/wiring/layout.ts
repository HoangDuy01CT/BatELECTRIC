import type { Bounds } from '../model/geometry';
import { deviceBounds, sizeOf } from '../model/geometry';
import { getDef } from '../devices';
import { pinKey, pinWorld } from '../model/circuit';
import type { CircuitProject, Connection, Point, ViewMode } from '../model/types';
import { manualRoute } from './paths';
import { routeWire, type Hop, type Seg } from './route';

export interface LaidWire {
  id: string;
  pts: Point[];
  a: Point;
  b: Point;
  manual: boolean;
  hops: Hop[];
  pins: string[];
  /** Dây rẽ nhánh: đầu B nằm trên dây khác (không phải chân thiết bị). */
  tap: boolean;
}

const LANE_STEP = 7;

const segLen = (p: Point, q: Point) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y);

/** Điểm nằm ở tỉ lệ s (0..1) theo chiều dài dây, kèm chỉ số đoạn chứa nó. */
export function pointAtFraction(pts: Point[], s: number): { pt: Point; seg: number } {
  const total = pts.slice(1).reduce((a, q, i) => a + segLen(pts[i], q), 0);
  let want = Math.min(1, Math.max(0, s)) * total;
  for (let i = 1; i < pts.length; i++) {
    const l = segLen(pts[i - 1], pts[i]);
    if (want <= l || i === pts.length - 1) {
      const t = l === 0 ? 0 : Math.min(1, want / l);
      return { pt: { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t }, seg: i - 1 };
    }
    want -= l;
  }
  return { pt: pts[0], seg: 0 };
}

/** Điểm gần nhất trên dây tới vị trí p: trả về tỉ lệ s theo chiều dài, toạ độ và khoảng cách. */
export function nearestOnWire(pts: Point[], p: Point): { s: number; pt: Point; seg: number; d: number } {
  const total = pts.slice(1).reduce((a, q, i) => a + segLen(pts[i], q), 0) || 1;
  let best = { s: 0, pt: pts[0], seg: 0, d: Infinity };
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const l = segLen(a, b);
    const t = l === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l)));
    const pt = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    const d = Math.hypot(pt.x - p.x, pt.y - p.y);
    if (d < best.d) best = { s: (acc + l * t) / total, pt, seg: i - 1, d };
    acc += l;
  }
  return best;
}

/**
 * Kéo đoạn thứ i của dây (nối pts[i] với pts[i+1]) vuông góc tới toạ độ `coord`.
 * Trả về các điểm gấp khúc mới (không gồm hai đầu chân) để lưu thành đường đi thủ công, hoặc null nếu
 * đoạn đó không dời được (đoạn chạm chân, hoặc làm đoạn ra khỏi chân quá ngắn/đảo chiều).
 */
export function moveSegment(pts: Point[], i: number, coord: number, minStub = 18): Point[] | null {
  const n = pts.length;
  if (i < 1 || i + 1 > n - 2) return null;
  const vertical = pts[i].x === pts[i + 1].x;
  if (!vertical && pts[i].y !== pts[i + 1].y) return null;
  const key = vertical ? 'x' : 'y';
  const out = pts.map((p) => ({ ...p }));
  out[i][key] = coord;
  out[i + 1][key] = coord;
  const before = pts[i - 1];
  const after = pts[i + 2];
  for (const [nb, moved, orig] of [[before, out[i], pts[i]], [after, out[i + 1], pts[i + 1]]] as const) {
    // đoạn kề nằm dọc theo trục di chuyển: không được đảo chiều
    if (Math.sign(orig[key] - nb[key]) !== 0 && Math.sign(moved[key] - nb[key]) !== Math.sign(orig[key] - nb[key])) return null;
  }
  if (i === 1 && Math.abs(out[1][key] - pts[0][key]) < minStub) return null;
  if (i + 1 === n - 2 && Math.abs(out[n - 2][key] - pts[n - 1][key]) < minStub) return null;
  return out.slice(1, -1);
}
const MARGIN = 4;

function hits(p: Point, q: Point, r: Bounds): boolean {
  return Math.max(p.x, q.x) > r.x - MARGIN && Math.min(p.x, q.x) < r.x + r.w + MARGIN && Math.max(p.y, q.y) > r.y - MARGIN && Math.min(p.y, q.y) < r.y + r.h + MARGIN;
}

const segsOf = (pts: Point[], pins: string[]): Seg[] =>
  pts.slice(1).map((q, i) => ({ x1: pts[i].x, y1: pts[i].y, x2: q.x, y2: q.y, pins }));

/** Có đoạn nào của `pts` chồng song song lên `used` (cách nhau dưới `LANE`)? */
function overlapsAny(p: Point, q: Point, used: Seg[], pins: string[]): boolean {
  const horiz = p.y === q.y;
  for (const s of used) {
    if (s.pins.some((x) => pins.includes(x))) continue;
    if (horiz && s.y1 === s.y2 && Math.abs(p.y - s.y1) < 5) {
      if (Math.min(Math.max(p.x, q.x), Math.max(s.x1, s.x2)) - Math.max(Math.min(p.x, q.x), Math.min(s.x1, s.x2)) > 2) return true;
    } else if (!horiz && s.x1 === s.x2 && Math.abs(p.x - s.x1) < 5) {
      if (Math.min(Math.max(p.y, q.y), Math.max(s.y1, s.y2)) - Math.max(Math.min(p.y, q.y), Math.min(s.y1, s.y2)) > 2) return true;
    }
  }
  return false;
}

/**
 * Tách làn: đoạn giữa của dây tự động (không chạm đầu chân) nào đang chồng lên dây khác
 * thì dịch ngang/dọc từng bước nhỏ tới khi hết chồng và không cắt thiết bị.
 */
export function nudgeLanes(pts: Point[], used: Seg[], pins: string[], obstacles: Bounds[]): Point[] {
  const out = pts.map((p) => ({ ...p }));
  for (let i = 1; i + 2 < out.length; i++) {
    const p = out[i];
    const q = out[i + 1];
    if (!overlapsAny(p, q, used, pins)) continue;
    const horiz = p.y === q.y;
    const before = out[i - 1];
    const after = out[i + 2];
    for (const k of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      const off = k * LANE_STEP;
      const np = horiz ? { x: p.x, y: p.y + off } : { x: p.x + off, y: p.y };
      const nq = horiz ? { x: q.x, y: q.y + off } : { x: q.x + off, y: q.y };
      // hai đoạn kề phải giữ chiều và còn đủ dài
      const dirOk = (from: Point, a0: Point, a1: Point) => {
        const old = horiz ? a0.y - from.y : a0.x - from.x;
        const now = horiz ? a1.y - from.y : a1.x - from.x;
        return Math.sign(old) === Math.sign(now) && Math.abs(now) >= 6;
      };
      if (!dirOk(before, p, np) || !dirOk(after, q, nq)) continue;
      if (overlapsAny(np, nq, used, pins)) continue;
      const seq = [before, np, nq, after];
      if (obstacles.some((r) => seq.slice(1).some((s, j) => hits(seq[j], s, r)))) continue;
      out[i] = np;
      out[i + 1] = nq;
      break;
    }
  }
  return out;
}

interface BundleWire {
  id: string;
  pts: Point[];
  pins: string[];
}

const dirSign = (a: number, b: number) => (b > a ? 1 : b < a ? -1 : 0);

/**
 * Gom bó: các đoạn giữa song song, cùng hành lang, chồng lên nhau theo chiều dài được xếp thành các làn đều nhau
 * (cách LANE_STEP) quanh vị trí chung. Thứ tự làn chọn theo hướng rẽ của hai đầu đoạn (rẽ về phía nào thì nằm làn phía đó)
 * để các dây trong bó ít cắt nhau. Dây nào sau khi xếp làn bị đảo chiều, quá ngắn hoặc cắt thiết bị thì giữ nguyên đường cũ.
 */
export function bundleLanes(wires: BundleWire[], obstacles: Bounds[]): Map<string, Point[]> {
  interface Seg { w: number; i: number; coord: number; lo: number; hi: number; key: number; horiz: boolean }
  const segs: Seg[] = [];
  wires.forEach((w, wi) => {
    const n = w.pts.length;
    for (let i = 1; i + 2 < n; i++) {
      const p = w.pts[i];
      const q = w.pts[i + 1];
      const horiz = p.y === q.y;
      if (!horiz && p.x !== q.x) continue;
      const c = horiz ? 'y' : 'x';
      const o = horiz ? 'x' : 'y';
      const b = w.pts[i - 1];
      const a = w.pts[i + 2];
      segs.push({
        w: wi, i, coord: p[c], lo: Math.min(p[o], q[o]), hi: Math.max(p[o], q[o]), horiz,
        // rẽ về phía nhỏ hơn (-1) ở cả hai đầu => làn nhỏ nhất
        key: dirSign(p[c], b[c]) + dirSign(q[c], a[c]),
      });
    }
  });
  const shift = new Map<string, number>(); // `${w}:${i}` -> độ dời
  for (const horiz of [true, false]) {
    const list = segs.filter((s) => s.horiz === horiz).sort((a, b) => a.coord - b.coord);
    const seen = new Set<Seg>();
    for (const start of list) {
      if (seen.has(start)) continue;
      // gom cụm: cách nhau dưới 5 px và chồng lấn chiều dài (bắc cầu qua các đoạn trung gian)
      const cluster: Seg[] = [start];
      seen.add(start);
      for (let k = 0; k < cluster.length; k++) {
        for (const t of list) {
          if (seen.has(t)) continue;
          const c = cluster[k];
          if (Math.abs(t.coord - c.coord) < 5 && Math.min(t.hi, c.hi) - Math.max(t.lo, c.lo) > 2) {
            cluster.push(t);
            seen.add(t);
          }
        }
      }
      // các đoạn chung chân (cùng một dây hoặc cùng chân) dùng chung một làn
      const lanes: Seg[][] = [];
      for (const s of cluster.sort((a, b) => a.key - b.key || a.lo - b.lo)) {
        const home = lanes.find((l) => l.some((t) => t.w === s.w || wires[t.w].pins.some((x) => wires[s.w].pins.includes(x))));
        if (home) home.push(s);
        else lanes.push([s]);
      }
      if (lanes.length < 2) continue;
      const base = cluster.reduce((a, s) => a + s.coord, 0) / cluster.length;
      lanes.forEach((l, k) => {
        const off = Math.round(base + (k - (lanes.length - 1) / 2) * LANE_STEP) - Math.round(base);
        for (const s of l) shift.set(`${s.w}:${s.i}`, off);
      });
    }
  }
  const out = new Map<string, Point[]>();
  wires.forEach((w, wi) => {
    const np = w.pts.map((p) => ({ ...p }));
    let any = false;
    for (let i = 1; i + 2 < w.pts.length; i++) {
      const off = shift.get(`${wi}:${i}`);
      if (!off) continue;
      const horiz = w.pts[i].y === w.pts[i + 1].y;
      const c = horiz ? 'y' : 'x';
      np[i][c] += off;
      np[i + 1][c] += off;
      any = true;
    }
    if (!any) return;
    // kiểm tra: mỗi đoạn giữ chiều cũ và đủ dài, không cắt thiết bị
    for (let i = 1; i < np.length; i++) {
      const dx0 = w.pts[i].x - w.pts[i - 1].x;
      const dy0 = w.pts[i].y - w.pts[i - 1].y;
      const dx1 = np[i].x - np[i - 1].x;
      const dy1 = np[i].y - np[i - 1].y;
      if (Math.sign(dx0) !== Math.sign(dx1) || Math.sign(dy0) !== Math.sign(dy1)) return;
      if (Math.abs(dx1) + Math.abs(dy1) < 5) return;
    }
    if (np.slice(1).some((q, j) => obstacles.some((r) => hits(np[j], q, r)))) return;
    out.set(w.id, np);
  });
  return out;
}

/** Điểm cắt giữa dây ngang này và dây dọc khác → cầu vượt cho dây ngang. */
function findHops(all: { pts: Point[]; pins: string[]; manual: boolean }[]): Hop[][] {
  const res: Hop[][] = all.map(() => []);
  for (let a = 1; a < all.length; a++) {
    // dây ngang là dây đến sau (dây trước vẫn thẳng)
    const A = all[a];
    for (let i = 1; i < A.pts.length; i++) {
      const p = A.pts[i - 1];
      const q = A.pts[i];
      if (p.y !== q.y) continue;
      for (let b = 0; b < a; b++) {
        const B = all[b];
        if (B.pins.some((x) => A.pins.includes(x))) continue;
        for (let j = 1; j < B.pts.length; j++) {
          const u = B.pts[j - 1];
          const v = B.pts[j];
          if (u.x !== v.x) continue;
          if (u.x > Math.min(p.x, q.x) && u.x < Math.max(p.x, q.x) && p.y > Math.min(u.y, v.y) && p.y < Math.max(u.y, v.y)) {
            res[a].push({ seg: i - 1, x: u.x });
          }
        }
      }
    }
  }
  return res;
}

const cache = new WeakMap<CircuitProject, Map<ViewMode, LaidWire[]>>();

/**
 * Bố trí toàn bộ dây của một trang: dây thủ công giữ nguyên, dây tự động lần lượt tránh
 * thiết bị và tránh chồng lên dây đã có, sau đó tách làn và tính cầu vượt tại điểm giao.
 */
export function layoutWires(project: CircuitProject, view: ViewMode): LaidWire[] {
  let byView = cache.get(project);
  const hit = byView?.get(view);
  if (hit) return hit;
  if (!byView) cache.set(project, (byView = new Map()));

  const obstacles = project.order.map((id) => deviceBounds(sizeOf(getDef(project.devices[id].type), view), project.layouts[view][id]));
  const conns = project.connections;
  const done = new Map<string, LaidWire>();
  const used: Seg[] = [];

  const mk = (c: Connection) => [pinKey(c.from), pinKey(c.to)];
  // 1) dây thủ công trước
  for (const c of conns) {
    const via = c.route?.[view];
    if (!via || via.length === 0 || c.tap) continue;
    const a = pinWorld(project, view, c.from);
    const b = pinWorld(project, view, c.to);
    if (!a || !b) continue;
    const pts = manualRoute(a, b, via);
    const pins = mk(c);
    done.set(c.id, { id: c.id, pts, a: a.pt, b: b.pt, manual: true, hops: [], pins, tap: false });
    used.push(...segsOf(pts, pins));
  }
  // 2) dây tự động, dây ngắn trước để dây dài vòng ra ngoài
  const autos = conns
    .filter((c) => !done.has(c.id) && !c.tap)
    .map((c) => ({ c, a: pinWorld(project, view, c.from), b: pinWorld(project, view, c.to) }))
    .filter((x): x is { c: Connection; a: NonNullable<typeof x.a>; b: NonNullable<typeof x.b> } => !!x.a && !!x.b)
    .sort((p, q) => Math.abs(p.a.pt.x - p.b.pt.x) + Math.abs(p.a.pt.y - p.b.pt.y) - (Math.abs(q.a.pt.x - q.b.pt.x) + Math.abs(q.a.pt.y - q.b.pt.y)));
  for (const { c, a, b } of autos) {
    const pins = mk(c);
    let pts = routeWire(a, b, obstacles, 18, { used, pins });
    done.set(c.id, { id: c.id, pts, a: a.pt, b: b.pt, manual: false, hops: [], pins, tap: false });
    used.push(...segsOf(pts, pins));
  }
  // 2b) gom bó: xếp làn đều cho các đoạn song song chồng nhau của dây tự động
  const autoLaid = autos.map(({ c }) => done.get(c.id)!);
  const bundled = bundleLanes(autoLaid.map((w) => ({ id: w.id, pts: w.pts, pins: w.pins })), obstacles);
  for (const w of autoLaid) {
    const np = bundled.get(w.id);
    if (np) w.pts = np;
  }
  // 3) dây rẽ nhánh: đầu B đặt trên dây chủ đã bố trí; chủ cũng là dây rẽ nhánh thì xét ở vòng sau
  let todo = conns.filter((c) => c.tap);
  for (let round = 0; round < 4 && todo.length; round++) {
    const rest: Connection[] = [];
    for (const c of todo) {
      const host = done.get(c.tap!.wireId);
      if (!host) {
        if (conns.some((h) => h.id === c.tap!.wireId) && round < 3) rest.push(c);
        else {
          // dây chủ đã bị xoá: coi như dây bình thường nối tới chân
          const a0 = pinWorld(project, view, c.from);
          const b0 = pinWorld(project, view, c.to);
          if (!a0 || !b0) continue;
          const pins0 = mk(c);
          const pts0 = routeWire(a0, b0, obstacles, 18, { used, pins: pins0 });
          done.set(c.id, { id: c.id, pts: pts0, a: a0.pt, b: b0.pt, manual: false, hops: [], pins: pins0, tap: false });
          used.push(...segsOf(pts0, pins0));
        }
        continue;
      }
      const a = pinWorld(project, view, c.from);
      if (!a) continue;
      const at = pointAtFraction(host.pts, c.tap!.s);
      const p = host.pts[at.seg];
      const q = host.pts[at.seg + 1];
      const horiz = p.y === q.y;
      const side = horiz ? (a.pt.y < at.pt.y ? 'top' : 'bottom') : a.pt.x < at.pt.x ? 'left' : 'right';
      const anchor = { pt: at.pt, side } as const;
      const pins = [...mk(c), ...host.pins];
      const via = c.route?.[view];
      const pts = via && via.length > 0 ? manualRoute(a, anchor, via) : routeWire(a, anchor, obstacles, 12, { used, pins });
      done.set(c.id, { id: c.id, pts, a: a.pt, b: at.pt, manual: !!(via && via.length), hops: [], pins, tap: true });
      used.push(...segsOf(pts, pins));
    }
    todo = rest;
  }
  // giữ thứ tự gốc của danh sách kết nối
  const list = conns.map((c) => done.get(c.id)).filter((w): w is LaidWire => !!w);
  const hops = findHops(list);
  list.forEach((w, i) => (w.hops = hops[i]));
  byView.set(view, list);
  return list;
}
