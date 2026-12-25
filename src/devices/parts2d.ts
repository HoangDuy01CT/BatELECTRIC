import type { Shape } from '../model/types';
import { G } from './gradients';
import { BODY, STEEL_DK, circle, line, rect, text } from './shapes';

/**
 * Các chi tiết dùng chung để vẽ hình 2D của thiết bị.
 * Vị trí vít khớp với vị trí chân mà `defineDevice` tính (pitch 30, offset 15).
 */

/** Toạ độ dọc cạnh thiết bị cho danh sách ô (slot) của hình 2D. */
export const at2d = (slots: number[], pitch = 30, offset = 15): number[] =>
  slots.map((s) => offset + s * pitch);

/** Cực đấu dây kiểu SimuBus: vòng đồng có lỗ đen ở giữa. */
export const terminal = (x: number, y: number, r = 8): Shape[] => [
  circle(x, y, r + 1.4, { fill: 'rgba(0,0,0,0.32)', stroke: 'none' }),
  circle(x, y, r, { fill: G.copper, stroke: '#5a2a0a', sw: 1 }),
  circle(x, y, r * 0.62, { fill: '#25140a', stroke: '#e9a25c', sw: 1 }),
  circle(x - r * 0.28, y - r * 0.32, r * 0.18, { fill: 'rgba(255,255,255,0.55)', stroke: 'none' }),
];

const screw = (x: number, y: number): Shape[] => terminal(x, y);

export const screwsTop = (xs: number[]): Shape[] => xs.flatMap((x) => screw(x, 10));
export const screwsBottom = (xs: number[], h: number): Shape[] =>
  xs.flatMap((x) => screw(x, h - 10));
export const screwsLeft = (ys: number[]): Shape[] => ys.flatMap((y) => screw(10, y));
export const screwsRight = (ys: number[], w: number): Shape[] =>
  ys.flatMap((y) => screw(w - 10, y));

/** Thân thiết bị kiểu SimuBus: nhựa bóng có dải sáng phía trên, bóng đổ phía dưới, viền vát và rãnh lắp thanh DIN. */
export function body(w: number, h: number, fill = BODY, r = 7): Shape[] {
  return [
    rect(2, 3, w - 2, h - 2, { r, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, w, h, { r, fill, stroke: '#3d434d', sw: 1.6 }),
    rect(0, 0, w, h, { r, fill: 'url(#bx-gloss)', stroke: 'none' }),
    rect(4, 4, w - 8, h - 8, { r: Math.max(2, r - 3), fill: 'none', stroke: 'rgba(255,255,255,0.28)', sw: 1 }),
    rect(w * 0.3, h - 7, w * 0.4, 3.5, { r: 1.5, fill: 'rgba(0,0,0,0.35)', stroke: 'none' }),
  ];
}

/** Đèn LED nhỏ, sáng khi thiết bị hoạt động. */
export const led = (cx: number, cy: number, color: string): Shape =>
  circle(cx, cy, 4, { fill: '#2b2e34', stroke: STEEL_DK, sw: 1, on: { fill: color } });

/** Nhãn nhỏ nhiều dòng ở giữa thân thiết bị. */
export function label(cx: number, cy: number, lines: string[], color = '#e9ebef'): Shape[] {
  return lines.map((s, i) =>
    text(cx, cy + i * 13, s, { size: i === 0 ? 11 : 9, weight: i === 0 ? 700 : 400, fill: color }),
  );
}

/** Đường kẻ ngang mảnh trang trí. */
export const groove = (x1: number, x2: number, y: number): Shape =>
  line(x1, y, x2, y, { stroke: 'rgba(255,255,255,0.12)', sw: 1 });

/** Cờ báo "đã nhảy": hình thoi cam có dấu ! ở (cx, cy); chỉ hiện khi thiết bị đã nhảy / đứt. */
export const tripFlag = (cx: number, cy: number, r = 7): Shape[] => [
  { t: 'path', d: `M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy} Z`, fill: '#ff8a1f', stroke: '#8a3d00', sw: 1.2, show: 'trip' } as Shape,
  { t: 'text', x: cx, y: cy + 3.2, text: '!', size: 9, weight: 700, fill: '#fff', anchor: 'middle', show: 'trip' } as Shape,
];
