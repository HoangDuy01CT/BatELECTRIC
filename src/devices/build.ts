import type {
  CategoryId,
  DeviceDef,
  ParamDef,
  PinDef,
  Point,
  Shape,
  Side,
  Size,
} from '../model/types';

/**
 * Chân đấu dây được khai báo theo "ô" (slot) dọc theo một cạnh thiết bị.
 * Cùng một khai báo cho cả hình 2D và ký hiệu nguyên lý, nên hai trang luôn
 * có cùng danh sách chân (cùng mã định danh) và chỉ khác vị trí hiển thị.
 */
export interface PinSpec {
  id: string;
  label?: string;
  side: Side;
  slot: number;
}

export interface DeviceInit {
  type: string;
  name: string;
  en: string;
  category: CategoryId;
  prefix: string;
  size2d: Size;
  sizeSch: Size;
  /** Khoảng cách và độ lệch đầu tiên giữa các chân trên hình 2D. */
  pitch2d?: number;
  offset2d?: number;
  /**
   * Căn giữa từng nhóm chân theo từng cạnh (khoảng cách đều, đối xứng hai bên thân).
   * `sch: false` giữ nguyên vị trí cũ ở ký hiệu nguyên lý (khi ký hiệu tự vẽ dây dẫn đến chân).
   */
  centered?: boolean | { d2?: boolean; sch?: boolean };
  pins: PinSpec[];
  shapes2d: Shape[];
  shapesSch: Shape[];
  params?: ParamDef[];
  specs: [string, string][];
  description: string;
}

/** Ký hiệu nguyên lý: chân cách nhau 40, lệch 20 so với mép. */
const SCH_PITCH = 40;
const SCH_OFFSET = 20;

function place(
  side: Side,
  slot: number,
  size: Size,
  pitch: number,
  offset: number,
  inset = 0,
): Point {
  const along = offset + slot * pitch;
  switch (side) {
    case 'top':
      return { x: along, y: inset };
    case 'bottom':
      return { x: along, y: size.h - inset };
    case 'left':
      return { x: inset, y: along };
    default:
      return { x: size.w - inset, y: along };
  }
}

/** Toạ độ dọc theo cạnh khi căn giữa nhóm ô `slots` trên cạnh dài `len`. */
export function centerAlong(slots: number[], len: number, pitch: number): number[] {
  if (!slots.length) return [];
  const mid = (Math.min(...slots) + Math.max(...slots)) / 2;
  return slots.map((s) => len / 2 + (s - mid) * pitch);
}

/** Cực đấu dây 2D nằm lùi vào thân thiết bị 10 px (tâm vòng đồng), dây cáp bắt đầu từ đó. */
export const TERMINAL_INSET = 10;

export function defineDevice(init: DeviceInit): DeviceDef {
  const p2 = init.pitch2d ?? 30;
  const o2 = init.offset2d ?? 15;
  const c = init.centered;
  const c2 = c === true || (typeof c === 'object' && c.d2 !== false);
  const cs = c === true || (typeof c === 'object' && c.sch !== false);
  const midOf = (side: Side): number => {
    const sl = init.pins.filter((q) => q.side === side).map((q) => q.slot);
    return (Math.min(...sl) + Math.max(...sl)) / 2;
  };
  const placeC = (s: PinSpec, size: Size, pitch: number, offset: number, inset: number, centered: boolean): Point => {
    if (!centered) return place(s.side, s.slot, size, pitch, offset, inset);
    const len = s.side === 'top' || s.side === 'bottom' ? size.w : size.h;
    const along = len / 2 + (s.slot - midOf(s.side)) * pitch;
    return s.side === 'top'
      ? { x: along, y: inset }
      : s.side === 'bottom'
        ? { x: along, y: size.h - inset }
        : s.side === 'left'
          ? { x: inset, y: along }
          : { x: size.w - inset, y: along };
  };
  const legacy = c === undefined;
  const pins: PinDef[] = init.pins.map((s) => ({
    id: s.id,
    label: s.label ?? s.id,
    side: s.side,
    pos2d: placeC(s, init.size2d, p2, o2, TERMINAL_INSET, c2),
    posSch: placeC(s, init.sizeSch, SCH_PITCH, SCH_OFFSET, 0, cs),
  }));
  let shapes2d = init.shapes2d;
  if (legacy) {
    // Thiết bị vẽ tay theo ô mặc định: căn giữa từng nhóm chân rồi dời cực đồng/vít đi cùng chân.
    const old = init.pins.map((s) => place(s.side, s.slot, init.size2d, p2, o2, TERMINAL_INSET));
    const centeredPins = init.pins.map((s) => placeC(s, init.size2d, p2, o2, TERMINAL_INSET, true));
    const hasRing = old.map((o) =>
      init.shapes2d.some((sh) => sh.t === 'circle' && sh.r <= 10 && Math.hypot(sh.cx - o.x, sh.cy - o.y) <= 4),
    );
    const sameLen = (a: number[], b: number[]) => a.every((v, i) => v === b[i]);
    const dx = centeredPins.map((q, i) => q.x - old[i].x);
    const dy = centeredPins.map((q, i) => q.y - old[i].y);
    if (hasRing.every(Boolean) && !(sameLen(dx, dx.map(() => 0)) && sameLen(dy, dy.map(() => 0)))) {
      shapes2d = init.shapes2d.map((sh) => {
        if (sh.t !== 'circle' || sh.r > 10) return sh;
        const k = old.findIndex((o) => Math.hypot(sh.cx - o.x, sh.cy - o.y) <= 4);
        return k < 0 ? sh : { ...sh, cx: sh.cx + dx[k], cy: sh.cy + dy[k] };
      });
      pins.forEach((pn, i) => {
        pn.pos2d = centeredPins[i];
      });
    }
  }

  const ids = new Set<string>();
  for (const p of pins) {
    if (ids.has(p.id)) throw new Error(`Thiết bị ${init.type}: trùng mã chân ${p.id}`);
    ids.add(p.id);
  }

  return {
    type: init.type,
    name: init.name,
    en: init.en,
    category: init.category,
    prefix: init.prefix,
    size2d: init.size2d,
    sizeSch: init.sizeSch,
    pins,
    shapes2d,
    shapesSch: init.shapesSch,
    params: init.params ?? [],
    specs: init.specs,
    description: init.description,
  };
}

/** Tạo dãy chân theo cặp trên/dưới: 1-2, 3-4, 5-6 ... */
export function pairedPins(
  topIds: string[],
  bottomIds: string[],
  startSlot = 0,
): PinSpec[] {
  const out: PinSpec[] = [];
  topIds.forEach((id, i) => out.push({ id, side: 'top', slot: startSlot + i }));
  bottomIds.forEach((id, i) => out.push({ id, side: 'bottom', slot: startSlot + i }));
  return out;
}
