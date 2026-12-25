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
}

const LANE_STEP = 7;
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
    for (const k of [1, -1, 2, -2, 3, -3]) {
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
    if (!via || via.length === 0) continue;
    const a = pinWorld(project, view, c.from);
    const b = pinWorld(project, view, c.to);
    if (!a || !b) continue;
    const pts = manualRoute(a, b, via);
    const pins = mk(c);
    done.set(c.id, { id: c.id, pts, a: a.pt, b: b.pt, manual: true, hops: [], pins });
    used.push(...segsOf(pts, pins));
  }
  // 2) dây tự động, dây ngắn trước để dây dài vòng ra ngoài
  const autos = conns
    .filter((c) => !done.has(c.id))
    .map((c) => ({ c, a: pinWorld(project, view, c.from), b: pinWorld(project, view, c.to) }))
    .filter((x): x is { c: Connection; a: NonNullable<typeof x.a>; b: NonNullable<typeof x.b> } => !!x.a && !!x.b)
    .sort((p, q) => Math.abs(p.a.pt.x - p.b.pt.x) + Math.abs(p.a.pt.y - p.b.pt.y) - (Math.abs(q.a.pt.x - q.b.pt.x) + Math.abs(q.a.pt.y - q.b.pt.y)));
  for (const { c, a, b } of autos) {
    const pins = mk(c);
    let pts = routeWire(a, b, obstacles, 18, { used, pins });
    pts = nudgeLanes(pts, used, pins, obstacles);
    done.set(c.id, { id: c.id, pts, a: a.pt, b: b.pt, manual: false, hops: [], pins });
    used.push(...segsOf(pts, pins));
  }
  // giữ thứ tự gốc của danh sách kết nối
  const list = conns.map((c) => done.get(c.id)).filter((w): w is LaidWire => !!w);
  const hops = findHops(list);
  list.forEach((w, i) => (w.hops = hops[i]));
  byView.set(view, list);
  return list;
}
