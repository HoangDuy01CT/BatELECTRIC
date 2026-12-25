import type { Paint, Shape, TextBind } from '../model/types';

/* Bảng màu thương hiệu: nền đen, xám kim loại, vàng ánh kim. */
export const INK = '#e4e7ec'; // nét ký hiệu nguyên lý
export const GOLD = '#f2c230';
export const GOLD_DK = '#b98a12';
export const STEEL = '#aeb4bd';
export const STEEL_LT = '#d5d9df';
export const STEEL_DK = '#5b616b';
export const BODY = '#2a2d33';
export const BODY_LT = '#3a3e46';
export const RED = '#d9423a';
export const GREEN = '#2ea55b';
export const BLUE = '#3b82d6';
export const WHITE = '#f4f5f7';

type Opt = Paint & { r?: number; on?: Paint; show?: 'on' | 'off' | 'trip' | 'ok' | 'fwd' | 'rev'; dash?: string };

export const rect = (x: number, y: number, w: number, h: number, o: Opt = {}): Shape => ({
  t: 'rect',
  x,
  y,
  w,
  h,
  ...o,
});

export const circle = (cx: number, cy: number, r: number, o: Opt = {}): Shape => ({
  t: 'circle',
  cx,
  cy,
  r,
  ...o,
});

export const line = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  o: Opt = {},
): Shape => ({ t: 'line', x1, y1, x2, y2, stroke: INK, sw: 2, ...o });

export const path = (d: string, o: Opt = {}): Shape => ({ t: 'path', d, ...o });

export const text = (
  x: number,
  y: number,
  s: string,
  o: Paint & {
    size?: number;
    anchor?: 'start' | 'middle' | 'end';
    weight?: number;
    on?: Paint;
    show?: 'on' | 'off' | 'trip' | 'ok';
    bind?: TextBind;
  } = {},
): Shape => ({ t: 'text', x, y, text: s, size: 12, anchor: 'middle', fill: INK, ...o });

/* ---------------- Ký hiệu nguyên lý dùng chung ---------------- */

const withShow = (shapes: Shape[], show: 'on' | 'off'): Shape[] =>
  shapes.map((s) => ({ ...s, show }));

/** Tiếp điểm thẳng đứng. NO: hở khi nghỉ, kín khi hoạt động. NC ngược lại. */
export function contact(x: number, top: number, bot: number, kind: 'NO' | 'NC'): Shape[] {
  const mid = (top + bot) / 2;
  const closed: Shape[] = [
    line(x, top, x, bot, { stroke: GOLD }),
  ];
  const openNO: Shape[] = [
    line(x, top, x, mid - 10),
    line(x, mid + 10, x, bot),
    line(x, mid + 10, x - 12, mid - 8),
  ];
  const closedNC: Shape[] = [
    line(x, top, x, mid - 10),
    line(x, mid + 10, x, bot),
    line(x, mid - 10, x - 10, mid - 10),
    line(x, mid + 10, x - 10, mid - 10),
  ];
  const openNC: Shape[] = [
    line(x, top, x, mid - 10),
    line(x, mid + 10, x, bot),
    line(x, mid - 10, x - 10, mid - 10),
    line(x, mid + 10, x + 12, mid - 6),
  ];
  return kind === 'NO'
    ? [...withShow(openNO, 'off'), ...withShow(closed, 'on')]
    : [...withShow(closedNC, 'off'), ...withShow(openNC, 'on')];
}

/** Tiếp điểm chuyển mạch (COM trên cùng, NC và NO phía dưới). */
export function changeover(
  xCom: number,
  xNC: number,
  xNO: number,
  top: number,
  bot: number,
): Shape[] {
  const mid = (top + bot) / 2;
  const fixed: Shape[] = [
    line(xCom, top, xCom, mid + 10),
    line(xNC, bot, xNC, mid - 12),
    line(xNO, bot, xNO, mid - 12),
  ];
  return [
    ...fixed,
    ...withShow([line(xCom, mid + 10, xNC, mid - 12)], 'off'),
    ...withShow([line(xCom, mid + 10, xNO, mid - 12, { stroke: GOLD })], 'on'),
  ];
}

/** Cuộn dây (hình chữ nhật theo IEC) giữa hai đầu top/bot tại cột x. */
export function coil(x: number, top: number, bot: number, label = ''): Shape[] {
  const mid = (top + bot) / 2;
  return [
    line(x, top, x, mid - 22),
    line(x, mid + 22, x, bot),
    rect(x - 14, mid - 22, 28, 44, {
      stroke: INK,
      sw: 2,
      fill: 'transparent',
      on: { stroke: GOLD, fill: 'rgba(242,194,48,0.18)' },
    }),
    ...(label ? [text(x, mid + 4, label, { size: 11 })] : []),
  ];
}

/** Khung chữ nhật có tiêu đề, dùng cho thiết bị dạng hộp. */
export function box(w: number, h: number, title: string, sub?: string): Shape[] {
  return [
    rect(0, 0, w, h, { stroke: INK, sw: 2, fill: '#ffffff', r: 3 }),
    text(w / 2, h / 2 + (sub ? -2 : 5), title, { size: 14, weight: 700 }),
    ...(sub ? [text(w / 2, h / 2 + 14, sub, { size: 10, fill: STEEL })] : []),
  ];
}
