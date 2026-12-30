import type { DeviceDef, Shape } from '../model/types';
import { G } from './gradients';
import { terminal, tripFlag } from './parts2d';
import { circle, line, rect, text } from './shapes';

/**
 * Hình 2D thật hơn cho nhóm đóng cắt / bảo vệ (theo ảnh SimuBus): rơ-le nhiệt, áp tô mát bảo vệ động cơ, MCCB,
 * cầu chì, RCD/RCBO, chống sét lan truyền, rơ-le bảo vệ động cơ. Chỉ thay hình; chân, vị trí chân, thông số và ký hiệu nguyên lý giữ nguyên.
 */
export const DK = '#1f242c';
export const EDGE = '#8d95a1';

export const terms = (d: DeviceDef): Shape[] => d.pins.flatMap((p) => terminal(p.pos2d.x, p.pos2d.y));
export const shell = (w: number, h: number, fill: string, edge = EDGE): Shape[] => [
  rect(2, 3, w - 2, h - 2, { r: 6, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
  rect(0, 0, w, h, { r: 6, fill, stroke: edge, sw: 1.6 }),
  rect(0, 0, w, h, { r: 6, fill: 'url(#bx-gloss)', stroke: 'none' }),
];
export const knob = (cx: number, cy: number, r: number, color = G.black): Shape[] => [
  circle(cx, cy, r + 2, { fill: '#cfd4db', stroke: EDGE, sw: 1 }),
  circle(cx, cy, r, { fill: color, stroke: '#0e1013', sw: 1.2 }),
  line(cx, cy, cx + r * 0.55, cy - r * 0.75, { stroke: '#f4f5f7', sw: 2.6 }),
  circle(cx, cy, r * 0.25, { fill: '#e9ecf0', stroke: 'none' }),
];
export const led = (cx: number, cy: number, on: string, r = 3): Shape => ({ ...circle(cx, cy, r, { fill: '#2b2e34', stroke: '#111', sw: 1, on: { fill: on } }), fade: 250 }) as Shape;
const lever = (cx: number, cy: number): Shape[] => [
  rect(cx - 10, cy - 20, 20, 40, { r: 3, fill: '#c9ced7', stroke: EDGE, sw: 1 }),
  rect(cx - 8, cy + 2, 16, 16, { r: 2, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'off' }),
  rect(cx - 8, cy - 18, 16, 16, { r: 2, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'on' }),
];

function thermal(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#d9dde4'),
    rect(0, 0, w, 24, { r: 6, fill: '#aab1bc', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#aab1bc', stroke: 'none' }),
    rect(0, 34, 22, 60, { r: 3, fill: '#2e7d46', stroke: '#14391f', sw: 1 }),
    rect(w - 22, 34, 22, 60, { r: 3, fill: '#d6b80f', stroke: '#6b5a07', sw: 1 }),
    text(11, 100, 'NO', { size: 6.5, weight: 700, fill: '#14391f' }),
    text(w - 11, 100, 'NC', { size: 6.5, weight: 700, fill: '#6b5a07' }),
    rect(26, 30, w - 52, 72, { r: 4, fill: '#eef0f3', stroke: '#a3abb7', sw: 1 }),
    ...knob(52, 58, 15, G.blue),
    text(52, 84, '1.0–1.6 A', { size: 7, weight: 700, fill: DK }),
    rect(76, 38, 24, 13, { r: 2, fill: '#2a2d33', stroke: '#0e1013', sw: 1 }),
    text(88, 47.5, 'STOP', { size: 6, weight: 700, fill: '#e9ecef' }),
    rect(76, 55, 24, 13, { r: 2, fill: '#d9423a', stroke: '#7a1712', sw: 1 }),
    text(88, 64.5, 'RESET', { size: 6, weight: 700, fill: '#fff' }),
    circle(88, 80, 3, { fill: '#2b2e34', stroke: '#111', sw: 1, show: 'ok' }), circle(88, 80, 3, { fill: '#ff3b30', stroke: '#7a1712', sw: 1, show: 'trip' }),
    ...tripFlag(w / 2, 114, 6),
    text(w / 2, h - 28, 'THERMAL RELAY', { size: 6.5, weight: 700, fill: DK }),
    ...terms(d),
  ];
}

function mpcb(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#2b2f36', '#0b0c0e'),
    rect(0, 0, w, 24, { r: 6, fill: '#15171b', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#15171b', stroke: 'none' }),
    rect(10, h - 20, w - 20, 5, { r: 2, fill: '#2f6f3e', stroke: 'none' }),
    rect(26, 28, w - 52, h - 56, { r: 4, fill: '#3a3e46', stroke: '#0b0c0e', sw: 1 }),
    ...knob(52, h / 2, 14),
    rect(78, 36, 22, 26, { r: 3, fill: G.red, stroke: '#7a1712', sw: 1.2 }),
    text(89, 52, 'STOP', { size: 6, weight: 700, fill: '#fff' }),
    rect(78, 64, 22, 20, { r: 3, fill: '#15171b', stroke: '#000', sw: 1.2 }),
    text(89, 77, 'START', { size: 5.5, weight: 700, fill: '#e9ecef' }),
    led(112, h / 2, '#4ade80', 3.5),
    ...tripFlag(112, h / 2 + 16, 6),
    text(w / 2, h - 28, 'MPCB', { size: 7, weight: 700, fill: '#d7dbe2' }),
    ...terms(d),
  ];
}

function mccb(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#e7eaee'),
    rect(0, 0, w, 24, { r: 6, fill: '#bfc5cf', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#bfc5cf', stroke: 'none' }),
    rect(14, 30, w - 28, h - 60, { r: 4, fill: '#f6f7f9', stroke: '#a3abb7', sw: 1 }),
    text(w / 2, 44, 'ON', { size: 8, weight: 700, fill: DK }),
    rect(w / 2 - 16, 50, 32, 52, { r: 4, fill: '#2b2f36', stroke: '#0e1013', sw: 1.2 }),
    rect(w / 2 - 13, 53, 26, 22, { r: 3, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'on' }),
    rect(w / 2 - 13, 77, 26, 22, { r: 3, fill: '#7d8591', stroke: '#2b2f36', sw: 1, show: 'off' }),
    text(w / 2, 112, 'OFF', { size: 8, weight: 700, fill: DK }),
    text(w / 2, 125, 'MCCB', { size: 7, weight: 700, fill: '#2a2f38' }),
    ...tripFlag(w - 20, 42, 6),
    ...terms(d),
  ];
}

function fuse1(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    rect(1, 3, w - 1, h - 2, { r: 5, fill: 'rgba(0,0,0,0.2)', stroke: 'none' }),
    rect(0, 0, w, h, { r: 5, fill: G.grey, stroke: EDGE, sw: 1.4 }),
    rect(4, 24, w - 8, h - 48, { r: 3, fill: '#f6f7f9', stroke: '#a3abb7', sw: 1 }),
    circle(w / 2, 56, 3, { fill: '#e11d1d', stroke: '#7a1712', sw: 0.8, show: 'ok' }),
    circle(w / 2, 56, 3, { fill: '#3b3b3b', stroke: '#111', sw: 0.8, show: 'trip' }),
    line(w / 2, 30, w / 2, 50, { stroke: '#9a9a9a', sw: 1, show: 'trip' }),
    ...tripFlag(w / 2, 38, 5),
    text(w / 2, 78, 'Fuse', { size: 7, weight: 700, fill: DK }),
    ...terms(d),
  ];
}

function rcd(d: DeviceDef, label: string): Shape[] {
  const { w, h } = d.size2d;
  const top = d.pins.filter((p) => p.pos2d.y < 20);
  return [
    ...shell(w, h, '#e1e5ea'),
    rect(0, 0, w, 24, { r: 6, fill: '#bfc5cf', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#bfc5cf', stroke: 'none' }),
    ...top.flatMap((p) => lever(p.pos2d.x, 48)),
    rect(16, 76, w - 32, 22, { r: 3, fill: '#f6f7f9', stroke: '#a3abb7', sw: 1 }),
    circle(32, 87, 6.5, { fill: '#f0b429', stroke: '#8a5d00', sw: 1 }),
    text(32, 89.8, 'T', { size: 7.5, weight: 700, fill: DK }),
    circle(52, 87, 6.5, { fill: '#2b2f36', stroke: '#000', sw: 1 }),
    text(52, 89.8, 'R', { size: 7.5, weight: 700, fill: '#e9ecef' }),
    text(w - 52, 90, label, { size: 8, weight: 700, fill: DK }),
    ...tripFlag(w - 14, 36, 6),
    ...terms(d),
  ];
}

function spd(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const top = d.pins.filter((p) => p.pos2d.y < 20);
  return [
    ...shell(w, h, '#d5d9df'),
    rect(0, 0, w, 24, { r: 6, fill: '#aab1bc', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#aab1bc', stroke: 'none' }),
    ...top.flatMap((p) => [({ ...rect(p.pos2d.x - 11, 32, 22, 30, { r: 3, fill: '#2fb45c', stroke: '#14391f', sw: 1, on: { fill: '#e5382e' } }) , fade: 400 }) as Shape]),
    rect(14, 70, w - 28, 18, { r: 3, fill: '#f6f7f9', stroke: '#a3abb7', sw: 1 }),
    text(w / 2, 83, 'SPD  Type 2  40 kA', { size: 8, weight: 700, fill: DK }),
    rect(w / 2 - 12, h - 30, 24, 6, { r: 2, fill: '#2e7d46', stroke: 'none' }),
    rect(w / 2 - 12, h - 30, 24, 3, { r: 1, fill: '#e6c200', stroke: 'none' }),
    ...terms(d),
  ];
}

/** Rơ-le bảo vệ động cơ / mất pha: thân trắng, nhãn xanh, núm chỉnh và đèn trạng thái. */
function motorRelay(d: DeviceDef, title: string, knobs: number): Shape[] {
  const { w, h } = d.size2d;
  const x0 = d.pins.some((p) => p.pos2d.x < 16) ? 24 : 12;
  const x1 = d.pins.some((p) => p.pos2d.x > w - 16) ? w - 24 : w - 12;
  const mid = (x0 + x1) / 2;
  const out: Shape[] = [
    ...shell(w, h, '#eef1f5'),
    rect(0, 0, w, 22, { r: 6, fill: '#c7ccd5', stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 6, fill: '#c7ccd5', stroke: 'none' }),
    rect(x0, 28, x1 - x0, 16, { r: 3, fill: '#2f6fe0', stroke: '#1d3fa8', sw: 1 }),
    text(mid, 40, title, { size: 7, weight: 700, fill: '#fff' }),
  ];
  const gap = (x1 - x0) / (knobs + 1);
  for (let i = 0; i < knobs; i++) out.push(...knob(x0 + gap * (i + 1), 70, 11, G.blue));
  out.push(led(mid - 14, h - 34, '#e5382e'), led(mid + 14, h - 34, '#4ade80'));
  out.push(text(mid - 14, h - 27, 'FAULT', { size: 5, weight: 700, fill: DK }), text(mid + 14, h - 27, 'RUN', { size: 5, weight: 700, fill: DK }));
  out.push(...terms(d));
  return out;
}

export const REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  thermal, mpcb, mccb, fuse: fuse1,
  rcd: (d) => rcd(d, 'RCCB 30mA'), rcbo: (d) => rcd(d, 'RCBO 30mA'), spd,
  protection: (d) => motorRelay(d, 'PHASE', 1),
  relay_curr: (d) => motorRelay(d, 'MOTOR PROTECTION RELAY', 2),
};
