import type { Bounds } from '../model/geometry';
import { pinWorld } from '../model/circuit';
import type { CircuitProject, Connection, Point, ViewMode } from '../model/types';
import { routeWire, type Anchor } from './route';

/** Bảng màu dây thường dùng trong tủ điện. */
export const WIRE_COLORS: { name: string; value: string }[] = [
  { name: 'Vàng (L1)', value: '#e6b800' },
  { name: 'Xanh lá (L2)', value: '#1fa35c' },
  { name: 'Đỏ (L3)', value: '#d6483c' },
  { name: 'Xanh dương (N / 0V)', value: '#2f7fd6' },
  { name: 'Xanh lá sọc (PE)', value: '#5aa02c' },
  { name: 'Nâu (+24V)', value: '#8a5a2b' },
  { name: 'Đen', value: '#23272e' },
  { name: 'Trắng', value: '#f2f4f7' },
  { name: 'Cam', value: '#e2792b' },
  { name: 'Tím', value: '#8b5cf6' },
  { name: 'Xám', value: '#7b8391' },
  { name: 'Hồng', value: '#d6489c' },
];

/** Nối các điểm gấp khúc bằng đoạn ngang/dọc (chèn điểm gấp nếu hai điểm không thẳng hàng). */
export function orthogonal(pts: Point[]): Point[] {
  const out: Point[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const p = out[out.length - 1];
    const q = pts[i];
    if (p.x !== q.x && p.y !== q.y) out.push({ x: q.x, y: p.y });
    out.push(q);
  }
  return out.filter((p, i) => i === 0 || p.x !== out[i - 1].x || p.y !== out[i - 1].y);
}

/** Đường đi thủ công: chân A → (đoạn ra khỏi chân) → các điểm người dùng bấm → chân B. */
export function manualRoute(a: Anchor, b: Anchor, via: Point[], stub = 18): Point[] {
  const D = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] } as const;
  const sa = a.side ? { x: a.pt.x + D[a.side][0] * stub, y: a.pt.y + D[a.side][1] * stub } : null;
  const sb = b.side ? { x: b.pt.x + D[b.side][0] * stub, y: b.pt.y + D[b.side][1] * stub } : null;
  const seq: Point[] = [a.pt, ...(sa ? [sa] : []), ...via, ...(sb ? [sb] : []), b.pt];
  return orthogonal(seq);
}

/** Đường đi cuối cùng của một kết nối trên một trang (thủ công nếu có điểm, ngược lại tự động). */
/** Nửa sau (từ giữa chiều dài dây đến đầu B) của đường dây, dùng để tô màu riêng đầu B. */
export function secondHalf(pts: Point[]): Point[] {
  if (pts.length < 2) return pts;
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = lens.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let i = 0; i < lens.length; i++) {
    if (acc + lens[i] >= total / 2) {
      const t = lens[i] === 0 ? 0 : (total / 2 - acc) / lens[i];
      const m = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * t, y: pts[i].y + (pts[i + 1].y - pts[i].y) * t };
      return [m, ...pts.slice(i + 1)];
    }
    acc += lens[i];
  }
  return pts.slice(-2);
}

export function connectionPoints(
  project: CircuitProject,
  view: ViewMode,
  c: Connection,
  obstacles: Bounds[],
): { pts: Point[]; a: Point; b: Point; manual: boolean } | null {
  const a = pinWorld(project, view, c.from);
  const b = pinWorld(project, view, c.to);
  if (!a || !b) return null;
  const via = c.route?.[view];
  if (via && via.length > 0) return { pts: manualRoute(a, b, via), a: a.pt, b: b.pt, manual: true };
  return { pts: routeWire(a, b, obstacles), a: a.pt, b: b.pt, manual: false };
}
