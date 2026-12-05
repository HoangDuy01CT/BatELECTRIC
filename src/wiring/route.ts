import type { Bounds } from '../model/geometry';
import type { Point, Side } from '../model/types';

const DIR: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const horizontal = (s: Side) => s === 'left' || s === 'right';

export interface Anchor {
  pt: Point;
  /** Hướng chân quay ra; không có (đầu dây đang kéo theo con trỏ) thì nối thẳng tới điểm. */
  side?: Side;
}

/**
 * Định tuyến dây theo phương ngang/dọc: dây rời chân theo hướng chân quay ra,
 * rồi đi bằng các đoạn vuông góc tới chân kia. Cùng một thuật toán cho cả hai trang,
 * vì đường dây chỉ phụ thuộc vị trí chân trên trang đó.
 */
function simpleRoute(a: Anchor, b: Anchor, stub: number): Point[] {
  const sa = a.side ? { x: a.pt.x + DIR[a.side].x * stub, y: a.pt.y + DIR[a.side].y * stub } : a.pt;
  const sb = b.side ? { x: b.pt.x + DIR[b.side].x * stub, y: b.pt.y + DIR[b.side].y * stub } : b.pt;
  const pts: Point[] = [a.pt, sa];

  const ha = a.side ? horizontal(a.side) : null;
  const hb = b.side ? horizontal(b.side) : null;

  if (ha === null || hb === null) {
    const h = ha ?? !hb!;
    pts.push(h ? { x: sb.x, y: sa.y } : { x: sa.x, y: sb.y });
  } else if (ha && hb) {
    const mx = (sa.x + sb.x) / 2;
    pts.push({ x: mx, y: sa.y }, { x: mx, y: sb.y });
  } else if (!ha && !hb) {
    const my = (sa.y + sb.y) / 2;
    pts.push({ x: sa.x, y: my }, { x: sb.x, y: my });
  } else {
    pts.push(ha ? { x: sb.x, y: sa.y } : { x: sa.x, y: sb.y });
  }
  pts.push(sb, b.pt);

  // bỏ điểm trùng liên tiếp
  return pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
}

/** Chuỗi đường vẽ SVG, bo tròn các góc theo bán kính `r` (0 = góc vuông). */
export function pathD(pts: Point[], r = 0): string {
  if (pts.length < 2) return '';
  if (r <= 0 || pts.length < 3) return 'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L');
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i - 1];
    const c = pts[i];
    const n = pts[i + 1];
    const l1 = Math.hypot(c.x - p.x, c.y - p.y);
    const l2 = Math.hypot(n.x - c.x, n.y - c.y);
    const k = Math.min(r, l1 / 2, l2 / 2);
    const a = { x: c.x - ((c.x - p.x) / l1) * k, y: c.y - ((c.y - p.y) / l1) * k };
    const b = { x: c.x + ((n.x - c.x) / l2) * k, y: c.y + ((n.y - c.y) / l2) * k };
    d += ` L${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L${last.x} ${last.y}`;
}


/* ------------------------- Định tuyến tránh thiết bị ------------------------- */

const MARGIN = 4; // vùng đệm quanh thiết bị khi kiểm tra va chạm
const CHANNEL = 24; // khoảng cách đường dây chạy vòng quanh thiết bị
const BEND_COST = 30;

function hitsRect(p: Point, q: Point, r: Bounds): boolean {
  const x1 = Math.min(p.x, q.x);
  const x2 = Math.max(p.x, q.x);
  const y1 = Math.min(p.y, q.y);
  const y2 = Math.max(p.y, q.y);
  return x2 > r.x - MARGIN && x1 < r.x + r.w + MARGIN && y2 > r.y - MARGIN && y1 < r.y + r.h + MARGIN;
}

function pathHits(pts: Point[], obstacles: Bounds[]): boolean {
  for (let i = 1; i < pts.length; i++) {
    for (const r of obstacles) if (hitsRect(pts[i - 1], pts[i], r)) return true;
  }
  return false;
}

function simplify(pts: Point[]): Point[] {
  const out = pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y);
  // gộp các điểm thẳng hàng
  return out.filter((p, i) => {
    if (i === 0 || i === out.length - 1) return true;
    const a = out[i - 1];
    const b = out[i + 1];
    return !((a.x === p.x && p.x === b.x) || (a.y === p.y && p.y === b.y));
  });
}

function cost(pts: Point[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
  return len + BEND_COST * Math.max(0, pts.length - 2);
}

/**
 * Định tuyến dây ngang/dọc có tránh thiết bị: thử các đường 1 đến 4 đoạn đi qua các
 * "hành lang" quanh thiết bị, chọn đường ngắn nhất, ít góc nhất mà không cắt ngang thiết bị nào.
 * Nếu không có đường nào sạch thì dùng đường đơn giản (dây có thể chồng lên thiết bị).
 */
export function routeWire(a: Anchor, b: Anchor, obstacles: Bounds[] = [], stub = 18): Point[] {
  const simple = simpleRoute(a, b, stub);
  if (obstacles.length === 0 || !a.side || !b.side) return simple;

  const d = (s: Side) => DIR[s];
  const sa = { x: a.pt.x + d(a.side).x * stub, y: a.pt.y + d(a.side).y * stub };
  const sb = { x: b.pt.x + d(b.side).x * stub, y: b.pt.y + d(b.side).y * stub };

  const lo = { x: Math.min(sa.x, sb.x) - 220, y: Math.min(sa.y, sb.y) - 220 };
  const hi = { x: Math.max(sa.x, sb.x) + 220, y: Math.max(sa.y, sb.y) + 220 };
  const nearby = obstacles.filter((r) => r.x < hi.x && r.x + r.w > lo.x && r.y < hi.y && r.y + r.h > lo.y);

  const xs = new Set<number>([sa.x, sb.x, (sa.x + sb.x) / 2]);
  const ys = new Set<number>([sa.y, sb.y, (sa.y + sb.y) / 2]);
  for (const r of nearby) {
    xs.add(r.x - CHANNEL);
    xs.add(r.x + r.w + CHANNEL);
    ys.add(r.y - CHANNEL);
    ys.add(r.y + r.h + CHANNEL);
  }
  const X = [...xs];
  const Y = [...ys];

  // raw = đường từ đầu dây rời chân (sa) tới đầu dây vào chân (sb), chưa gộp điểm,
  // để kiểm tra va chạm cả khi dây quay ngược qua chính thiết bị của nó.
  const cands: { raw: Point[]; full: Point[] }[] = [];
  const push = (mid: Point[]) => {
    const raw = [sa, ...mid, sb];
    cands.push({ raw, full: simplify([a.pt, ...raw, b.pt]) });
  };
  push([{ x: sa.x, y: sb.y }]);
  push([{ x: sb.x, y: sa.y }]);
  for (const x of X) push([{ x, y: sa.y }, { x, y: sb.y }]);
  for (const y of Y) push([{ x: sa.x, y }, { x: sb.x, y }]);
  for (const y of Y) for (const x of X) {
    push([{ x: sa.x, y }, { x, y }, { x, y: sb.y }]);
    push([{ x, y: sa.y }, { x, y }, { x: sb.x, y }]);
  }

  const scored = cands.map((c) => ({ ...c, c: cost(c.full) })).sort((p, q) => p.c - q.c);
  for (const cand of scored) {
    if (!pathHits(cand.raw, nearby)) return cand.full;
  }
  return simple;
}
