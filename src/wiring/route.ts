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

/** Cầu vượt: dây ngang nhảy qua dây dọc tại hoành độ x của đoạn thứ `seg` (đoạn pts[seg] → pts[seg+1]). */
export interface Hop {
  seg: number;
  x: number;
}
export const HOP_R = 5;

/** Chuỗi đường vẽ SVG, bo tròn các góc theo bán kính `r` (0 = góc vuông), có thể kèm cầu vượt. */
export function pathD(pts: Point[], r = 0, hops: Hop[] = []): string {
  if (pts.length < 2) return '';
  if (hops.length === 0 && (r <= 0 || pts.length < 3)) return 'M' + pts.map((p) => `${p.x} ${p.y}`).join(' L');
  let d = `M${pts[0].x} ${pts[0].y}`;
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p = pts[i];
    const q = pts[i + 1];
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    if (len === 0) continue;
    const ux = (q.x - p.x) / len;
    const uy = (q.y - p.y) / len;
    // điểm kết thúc đoạn thẳng (đã chừa chỗ bo góc tại điểm q)
    let endK = 0;
    if (r > 0 && i + 2 < n) {
      const l2 = Math.hypot(pts[i + 2].x - q.x, pts[i + 2].y - q.y);
      endK = Math.min(r, len / 2, l2 / 2);
    }
    // phần đầu đoạn đã bị bo góc tại p
    let startK = 0;
    if (r > 0 && i > 0) {
      const l1 = Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      startK = Math.min(r, l1 / 2, len / 2);
    }
    const hs = hops
      .filter((h) => h.seg === i && uy === 0)
      .map((h) => h.x)
      .filter((x) => Math.abs(x - p.x) > startK + HOP_R + 1 && Math.abs(x - q.x) > endK + HOP_R + 1)
      .sort((a, b) => (a - b) * (ux > 0 ? 1 : -1));
    for (const x of hs) {
      const y = p.y;
      d += ` L${x - ux * HOP_R} ${y} A${HOP_R} ${HOP_R} 0 0 ${ux > 0 ? 1 : 0} ${x + ux * HOP_R} ${y}`;
    }
    const ex = q.x - ux * endK;
    const ey = q.y - uy * endK;
    d += ` L${ex} ${ey}`;
    if (endK > 0) {
      const l2 = Math.hypot(pts[i + 2].x - q.x, pts[i + 2].y - q.y);
      const nx = (pts[i + 2].x - q.x) / l2;
      const ny = (pts[i + 2].y - q.y) / l2;
      d += ` Q${q.x} ${q.y} ${q.x + nx * endK} ${q.y + ny * endK}`;
    }
  }
  return d;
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

/** Đoạn dây đã định tuyến (để dây sau tránh chồng lên). */
export interface Seg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Các chân mà dây này nối vào; hai dây chung chân được phép đi sát nhau. */
  pins: string[];
}

export interface RouteOpts {
  used?: Seg[];
  /** Các chân của dây đang định tuyến. */
  pins?: string[];
}

const OVERLAP_PX = 3; // điểm phạt cho mỗi px đi chồng lên dây khác
const CROSS_COST = 14;
const LANE = 5; // hai đoạn song song cách nhau dưới mức này coi là chồng

const shares = (a: string[] | undefined, b: string[]) => !!a && a.some((x) => b.includes(x));

/** Độ dài chồng lấn (px) và số điểm cắt của một đường so với các đoạn dây đã có. */
export function overlapScore(pts: Point[], used: Seg[], pins: string[]): { overlap: number; cross: number } {
  let overlap = 0;
  let cross = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const horiz = p.y === q.y;
    for (const s of used) {
      if (shares(pins, s.pins)) continue;
      const sh = s.y1 === s.y2;
      if (horiz && sh) {
        if (Math.abs(p.y - s.y1) < LANE) {
          const lo = Math.max(Math.min(p.x, q.x), Math.min(s.x1, s.x2));
          const hi = Math.min(Math.max(p.x, q.x), Math.max(s.x1, s.x2));
          if (hi - lo > 2) overlap += hi - lo;
        }
      } else if (!horiz && !sh) {
        if (Math.abs(p.x - s.x1) < LANE) {
          const lo = Math.max(Math.min(p.y, q.y), Math.min(s.y1, s.y2));
          const hi = Math.min(Math.max(p.y, q.y), Math.max(s.y1, s.y2));
          if (hi - lo > 2) overlap += hi - lo;
        }
      } else {
        const h = horiz ? { p, q } : { p: { x: s.x1, y: s.y1 }, q: { x: s.x2, y: s.y2 } };
        const v = horiz ? { p: { x: s.x1, y: s.y1 }, q: { x: s.x2, y: s.y2 } } : { p, q };
        const x = v.p.x;
        const y = h.p.y;
        if (x > Math.min(h.p.x, h.q.x) + 1 && x < Math.max(h.p.x, h.q.x) - 1 && y > Math.min(v.p.y, v.q.y) + 1 && y < Math.max(v.p.y, v.q.y) - 1) cross++;
      }
    }
  }
  return { overlap, cross };
}

/**
 * Tìm đường bằng lưới Dijkstra (có phạt góc) khi các đường mẫu đều cắt thiết bị.
 * Lưới là giao của mọi đường hành lang quanh thiết bị lân cận, nên đủ nhỏ để chạy tức thì.
 */
function gridRoute(sa: Point, sb: Point, X: number[], Y: number[], nearby: Bounds[]): Point[] | null {
  const xs = [...new Set(X)].sort((p, q) => p - q);
  const ys = [...new Set(Y)].sort((p, q) => p - q);
  const W = xs.length;
  const H = ys.length;
  if (W * H > 6000) return null;
  const sx = xs.indexOf(sa.x);
  const sy = ys.indexOf(sa.y);
  const tx = xs.indexOf(sb.x);
  const ty = ys.indexOf(sb.y);
  if (sx < 0 || sy < 0 || tx < 0 || ty < 0) return null;
  const DX = [1, -1, 0, 0];
  const DY = [0, 0, 1, -1];
  const idx = (x: number, y: number, d: number) => (y * W + x) * 5 + d; // d = 4: chưa có hướng
  const dist = new Float64Array(W * H * 5).fill(Infinity);
  const prev = new Int32Array(W * H * 5).fill(-1);
  // heap nhị phân
  const heap: [number, number][] = [];
  const push = (c: number, n: number) => {
    heap.push([c, n]);
    let i = heap.length - 1;
    while (i > 0) {
      const par = (i - 1) >> 1;
      if (heap[par][0] <= heap[i][0]) break;
      [heap[par], heap[i]] = [heap[i], heap[par]];
      i = par;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const s0 = idx(sx, sy, 4);
  dist[s0] = 0;
  push(0, s0);
  let goal = -1;
  while (heap.length) {
    const [c, n] = pop();
    if (c > dist[n]) continue;
    const d = n % 5;
    const cell = (n - d) / 5;
    const x = cell % W;
    const y = (cell - x) / W;
    if (x === tx && y === ty) {
      goal = n;
      break;
    }
    for (let k = 0; k < 4; k++) {
      const nx = x + DX[k];
      const ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const p = { x: xs[x], y: ys[y] };
      const q = { x: xs[nx], y: ys[ny] };
      if (nearby.some((r) => hitsRect(p, q, r))) continue;
      const nc = c + Math.abs(q.x - p.x) + Math.abs(q.y - p.y) + (d !== 4 && d !== k ? BEND_COST : 0);
      const ni = idx(nx, ny, k);
      if (nc < dist[ni]) {
        dist[ni] = nc;
        prev[ni] = n;
        push(nc, ni);
      }
    }
  }
  if (goal < 0) return null;
  const out: Point[] = [];
  for (let n = goal; n >= 0; n = prev[n]) {
    const d = n % 5;
    const cell = (n - d) / 5;
    const x = cell % W;
    out.push({ x: xs[x], y: ys[(cell - x) / W] });
  }
  return out.reverse();
}

/**
 * Định tuyến dây ngang/dọc có tránh thiết bị: thử các đường 1 đến 4 đoạn đi qua các
 * "hành lang" quanh thiết bị, chọn đường ngắn nhất, ít góc nhất mà không cắt ngang thiết bị nào
 * và (nếu có `used`) ít chồng lên hay cắt qua dây khác. Không có đường mẫu nào sạch thì tìm
 * bằng lưới; chỉ khi lưới cũng bế tắc mới dùng đường đơn giản (dây có thể chồng lên thiết bị).
 */
export function routeWire(a: Anchor, b: Anchor, obstacles: Bounds[] = [], stub = 18, opts: RouteOpts = {}): Point[] {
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

  const used = opts.used ?? [];
  const pins = opts.pins ?? [];
  const scored = cands.map((c) => ({ ...c, c: cost(c.full) })).sort((p, q) => p.c - q.c);
  let best: Point[] | null = null;
  let bestScore = Infinity;
  let seen = 0;
  for (const cand of scored) {
    if (cand.c >= bestScore) break;
    if (pathHits(cand.raw, nearby)) continue;
    let score = cand.c;
    if (used.length) {
      const o = overlapScore(cand.full, used, pins);
      score += o.overlap * OVERLAP_PX + o.cross * CROSS_COST;
    }
    if (score < bestScore) {
      bestScore = score;
      best = cand.full;
    }
    if (++seen >= 60) break;
  }
  if (best) return best;

  const g = gridRoute(sa, sb, X, Y, nearby);
  if (g) return simplify([a.pt, ...g, b.pt]);
  return simple;
}
