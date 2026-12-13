import type { DeviceDef, Shape } from '../model/types';
import { G } from './gradients';
import { circle, line, rect, text } from './shapes';
import { DK, EDGE, shell, terms } from './protectArt';

/**
 * Hình 2D có trạng thái cho công tắc xoay 3 vị trí, cam switch và ổ cắm công nghiệp.
 * Chỉ thay hình: mã chân giữ nguyên. Kim chỉ vị trí hiện tại (cờ p0, p1, ... do mô phỏng đặt), đèn/cần gạt ổ cắm theo cờ live / off.
 */
const fl = (s: Shape, flag: string): Shape => ({ ...s, flag }) as Shape;
const nofl = (s: Shape, flag: string): Shape => ({ ...s, noflag: flag }) as Shape;
const rad = (deg: number) => (deg * Math.PI) / 180;
/** Kim xoay: vẽ một lần cho mỗi vị trí, chỉ hiện khi đang ở vị trí đó. Góc 0 = hướng lên. */
const pointer = (cx: number, cy: number, r: number, deg: number, flag: string, color = '#f4f5f7'): Shape[] => [
  fl(line(cx, cy, cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r, { stroke: color, sw: 5 }), flag),
  fl(circle(cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r, 3.2, { fill: '#f2c230', stroke: '#8a6d08', sw: 1 }), flag),
];
const dial = (cx: number, cy: number, r: number): Shape[] => [
  circle(cx, cy, r + 6, { fill: '#cfd4db', stroke: EDGE, sw: 1 }),
  circle(cx, cy, r, { fill: G.black, stroke: '#0e1013', sw: 1.4 }),
  circle(cx, cy, r * 0.7, { fill: '#23262c', stroke: '#3c4048', sw: 1 }),
];
const hub = (cx: number, cy: number): Shape => circle(cx, cy, 5, { fill: '#8d95a1', stroke: '#5b6672', sw: 1 });

function selector3Art(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2, cy = 68;
  const angles = [-45, 0, 45];
  const names = ['I', '0', 'II'];
  return [
    ...shell(w, h, '#33363d', '#0b0c0e'),
    ...dial(cx, cy, 26),
    ...angles.flatMap((a, i) => [
      text(cx + Math.sin(rad(a)) * 40, cy - Math.cos(rad(a)) * 40 + 3, names[i], { size: 10, weight: 700, fill: '#e9ecef' }),
    ]),
    ...angles.flatMap((a, i) => pointer(cx, cy, 22, a, `p${i}`, i === 1 ? '#e3e6ea' : '#f2c230')),
    hub(cx, cy),
    ...terms(d),
  ];
}

/** 7 ô góc cố định (-90..90 độ); số vị trí thật của từng cam được xếp vào các ô này (xem CAM_SLOTS trong engine). */
export const CAM_SLOT_ANGLES = [-90, -60, -30, 0, 30, 60, 90];
function camArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2, cy = 56;
  return [
    ...shell(w, h, '#2f3640', '#0b0c0e'),
    rect(10, 22, w - 20, h - 44, { r: 5, fill: '#d6a21e', stroke: '#7a5a05', sw: 1 }),
    ...dial(cx, cy, 21),
    ...CAM_SLOT_ANGLES.map((a) => line(cx + Math.sin(rad(a)) * 30, cy - Math.cos(rad(a)) * 30, cx + Math.sin(rad(a)) * 34, cy - Math.cos(rad(a)) * 34, { stroke: '#1f242c', sw: 2 })),
    ...CAM_SLOT_ANGLES.flatMap((a, i) => pointer(cx, cy, 17, a, `s${i}`)),
    hub(cx, cy),
    ...['0', 'I', 'II', 'III', 'IV', 'V'].map((n) => fl(text(cx, cy + 40, `VT ${n}`, { size: 8, weight: 700, fill: '#1f242c' }), `lab${n}`)),
    fl(text(cx - 40, 33, 'ĐẢO PHA', { size: 6.5, weight: 700, fill: '#b91c1c' }), 'rev'),
    text(cx + 38, 33, 'CAM', { size: 6.5, weight: 700, fill: '#1f242c' }),
    ...terms(d),
  ];
}

function industrialSocket(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2, cy = h / 2;
  const red = true;
  const hole = (x: number, y: number): Shape => circle(cx + x, cy + y, 3, { fill: '#14161a', stroke: '#6b7280', sw: 1 });
  return [
    ...shell(w, h, red ? '#8f1d1d' : '#1d4e8f', '#0b0c0e'),
    circle(cx - 10, cy, 25, { fill: '#e9ecf0', stroke: EDGE, sw: 1.2 }),
    circle(cx - 10, cy, 19, { fill: '#2a2d33', stroke: '#0e1013', sw: 1 }),
    hole(-10, -11), hole(-20, 5), hole(0, 5), hole(-26, -6), hole(6, -6), hole(-10, 11),
    // Công tắc liên động: cần gạt lên = đóng, xuống = ngắt
    rect(cx + 28, cy - 26, 22, 52, { r: 3, fill: '#c9ced7', stroke: EDGE, sw: 1 }),
    nofl(rect(cx + 31, cy - 23, 16, 22, { r: 2, fill: '#3b5bdb', stroke: '#1d2aa8', sw: 1 }), 'off'),
    fl(rect(cx + 31, cy + 1, 16, 22, { r: 2, fill: '#8d95a1', stroke: '#555e6b', sw: 1 }), 'off'),
    circle(cx + 39, cy - 36, 4, { fill: '#2b2e34', stroke: '#111', sw: 1 }),
    fl(circle(cx + 39, cy - 36, 4, { fill: '#4ade80', stroke: '#145a2d', sw: 1 }), 'live'),
    text(cx + 39, cy + 38, 'ON / OFF', { size: 5.5, weight: 700, fill: '#fff' }),
    text(cx - 10, cy + 40, 'CEE 16 A', { size: 6.5, weight: 700, fill: '#fff' }),
    ...terms(d),
  ];
}

export const ROTARY_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  selector3: selector3Art,
  cam: camArt,
  socket: industrialSocket,
};
void DK;
