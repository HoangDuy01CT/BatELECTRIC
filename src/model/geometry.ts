import type { DeviceDef, Placement, Point, Rotation, Side, Size, ViewMode } from './types';

export const GRID = 10;

export function snap(v: number, step = GRID): number {
  return Math.round(v / step) * step;
}

export function sizeOf(def: DeviceDef, view: ViewMode): Size {
  return view === 'view2d' ? def.size2d : def.sizeSch;
}

export function pinLocal(def: DeviceDef, pinId: string, view: ViewMode): Point | null {
  const pin = def.pins.find((p) => p.id === pinId);
  if (!pin) return null;
  return view === 'view2d' ? pin.pos2d : pin.posSch;
}

/** Xoay điểm p quanh tâm c theo bội số 90 độ (theo chiều kim đồng hồ trong hệ toạ độ SVG). */
export function rotatePoint(p: Point, c: Point, rot: Rotation): Point {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  switch (rot) {
    case 90:
      return { x: c.x - dy, y: c.y + dx };
    case 180:
      return { x: c.x - dx, y: c.y - dy };
    case 270:
      return { x: c.x + dy, y: c.y - dx };
    default:
      return { x: c.x + dx, y: c.y + dy };
  }
}

/** Đổi toạ độ cục bộ của thiết bị sang toạ độ không gian làm việc. */
export function localToWorld(p: Point, size: Size, pl: Placement): Point {
  const c = { x: size.w / 2, y: size.h / 2 };
  const r = rotatePoint(p, c, pl.rot);
  return { x: pl.x + r.x, y: pl.y + r.y };
}

const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];

/** Hướng mà chân quay ra sau khi xoay thiết bị. */
export function rotateSide(side: Side, rot: Rotation): Side {
  const steps = rot / 90;
  return SIDES[(SIDES.indexOf(side) + steps) % 4];
}

export function nextRotation(rot: Rotation): Rotation {
  return ((rot + 90) % 360) as Rotation;
}

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function deviceBounds(size: Size, pl: Placement): Bounds {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: size.w, y: 0 },
    { x: size.w, y: size.h },
    { x: 0, y: size.h },
  ].map((p) => localToWorld(p, size, pl));
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function boundsOverlap(a: Bounds, b: Bounds, pad = 0): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

export function unionBounds(list: Bounds[]): Bounds | null {
  if (list.length === 0) return null;
  const x1 = Math.min(...list.map((b) => b.x));
  const y1 = Math.min(...list.map((b) => b.y));
  const x2 = Math.max(...list.map((b) => b.x + b.w));
  const y2 = Math.max(...list.map((b) => b.y + b.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
