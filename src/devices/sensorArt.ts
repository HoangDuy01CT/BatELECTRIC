import type { DeviceDef, Shape } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { terms } from './protectArt';

/**
 * Hình 2D nhóm Cảm biến: thân đúng kiểu (trụ ren M18, hộp quang, phao nước, laser, công tắc áp, đầu dò nhiệt, encoder, load cell),
 * vật cần phát hiện tiến vào khi người dùng bật "có vật", đèn nguồn/ngõ ra sáng theo trạng thái thật.
 * Mã chân và vị trí chân giữ nguyên.
 */
const DK = '#1f242c';
const base = (w: number, h: number, fill: string, edge: string, top: string): Shape[] => [
  rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
  rect(0, 0, w, h, { r: 7, fill, stroke: edge, sw: 1.6 }),
  rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
  rect(0, 0, w, 5, { r: 2.5, fill: top, stroke: 'none' }),
];
const lamp = (x: number, y: number, color: string, flag: string, r = 3): Shape[] => [
  circle(x, y, r, { fill: '#2a2e34', stroke: '#0b0c0e', sw: 0.8 }),
  { ...circle(x, y, r, { fill: color, stroke: '#0b0c0e', sw: 0.8 }), flag, fade: 200 } as Shape,
];
/** Vật cần phát hiện: tấm kim loại/hộp trượt vào khi `active`. */
const target = (x: number, y: number, w: number, h: number, dx: number, dy: number, fill: string): Shape =>
  ({ ...rect(x, y, w, h, { r: 2, fill, stroke: '#3a3f47', sw: 1 }), move: { off: {}, on: { dx, dy }, cx: x + w / 2, cy: y + h / 2, ms: 220, ease: 'smooth' } }) as Shape;

function proximityArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const out: Shape[] = [
    ...base(w, h, '#dfe3e8', '#6b7684', '#f2c230'),
    // tấm thép tiến lại mặt cảm biến khi có vật
    target(cx - 26, 8, 52, 7, 0, 7, '#9aa3ad'),
    // mặt cảm biến, thân ren có đai ốc
    rect(cx - 15, 24, 30, 12, { r: 3, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    rect(cx - 17, 36, 34, 52, { r: 2, fill: '#b9c0ca', stroke: '#5a6472', sw: 1.2 }),
  ];
  for (let i = 0; i < 9; i++) out.push(line(cx - 17, 40 + i * 5.4, cx + 17, 40 + i * 5.4, { stroke: '#8d95a1', sw: 0.9 }));
  out.push(
    rect(cx - 21, 48, 42, 8, { r: 1.5, fill: '#d7dbe2', stroke: '#6b7380', sw: 0.9 }),
    rect(cx - 21, 70, 42, 8, { r: 1.5, fill: '#d7dbe2', stroke: '#6b7380', sw: 0.9 }),
    rect(cx - 12, 88, 24, 18, { r: 3, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    ...lamp(cx - 6, 97, '#4ade80', 'pwr', 2.6), ...lamp(cx + 6, 97, '#f2c230', 'out', 2.6),
    ...terms(d),
  );
  return out;
}

function photoArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...base(w, h, '#e9ecef', '#6b7684', '#e5382e'),
    target(cx - 24, 6, 48, 14, 0, 8, '#c9a46a'),
    rect(cx - 24, 28, 48, 66, { r: 5, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.2 }),
    circle(cx, 46, 13, { fill: '#15171b', stroke: '#5a6472', sw: 1.4 }),
    circle(cx, 46, 9, { fill: '#7a1712', stroke: '#2b0a08', sw: 1 }),
    { ...circle(cx, 46, 9, { fill: '#ff3b30', stroke: 'none' }), show: 'on', fade: 200 } as Shape,
    circle(cx - 3, 43, 2.6, { fill: 'rgba(255,255,255,0.5)', stroke: 'none' }),
    // tia sáng phản xạ khi có vật
    { ...path(`M${cx - 8},34 L${cx - 18},12 M${cx + 8},34 L${cx + 18},12`, { fill: 'none', stroke: '#ff7a6a', sw: 1.4, dash: '3 2' }), show: 'on', fade: 200 } as Shape,
    rect(cx - 16, 66, 32, 22, { r: 3, fill: '#1c1f24', stroke: '#0b0c0e', sw: 0.8 }),
    ...lamp(cx - 8, 77, '#4ade80', 'pwr', 2.6), ...lamp(cx + 8, 77, '#f2c230', 'out', 2.6),
    ...terms(d),
  ];
}

function levelArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [
    ...base(w, h, '#dfe7ee', '#6b7684', '#2f9bff'),
    // bể nước: nước dâng khi có nước, phao nổi theo
    rect(20, 16, 70, 80, { r: 3, fill: 'rgba(235,245,252,0.9)', stroke: '#5a6472', sw: 1.4 }),
    { ...rect(21.5, 20, 67, 74, { fill: 'rgba(70,150,235,0.65)', stroke: 'none' }), move: { off: { sy: 0.3 }, on: { sy: 0.9 }, cx: 55, cy: 94, ms: 500, ease: 'smooth' } } as Shape,
    line(55, 16, 55, 90, { stroke: '#4a5260', sw: 2 }),
    { ...circle(55, 82, 8, { fill: '#f2c230', stroke: '#8a6a08', sw: 1 }), move: { off: {}, on: { dy: -40 }, cx: 55, cy: 82, ms: 500, ease: 'smooth' } } as Shape,
    rect(96, 28, 38, 50, { r: 4, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    text(115, 48, 'LEVEL', { size: 6, weight: 800, fill: '#e9ecef' }),
    ...lamp(106, 66, '#4ade80', 'pwr', 2.8), ...lamp(124, 66, '#f2c230', 'out', 2.8),
    ...terms(d),
  ];
  return out;
}

function laserArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...base(w, h, '#3a3f47', '#14161a', '#ff3b30'),
    rect(14, 30, 58, 50, { r: 5, fill: '#1c1f24', stroke: '#0b0c0e', sw: 1.2 }),
    circle(32, 55, 10, { fill: '#0b0c0e', stroke: '#6b7380', sw: 1.2 }),
    circle(32, 55, 5, { fill: '#5a1010', stroke: 'none' }),
    { ...circle(32, 55, 5, { fill: '#ff3b30', stroke: 'none' }), show: 'on', fade: 150 } as Shape,
    ...lamp(54, 42, '#4ade80', 'pwr', 2.6), ...lamp(54, 68, '#f2c230', 'out', 2.6),
    // chùm tia đỏ tới vật: tia sáng hơn khi bị chặn
    line(76, 55, 132, 55, { stroke: 'rgba(255,59,48,0.35)', sw: 1.4, dash: '4 3' }),
    { ...line(76, 55, 112, 55, { stroke: '#ff3b30', sw: 2.2 }), show: 'on', fade: 150 } as Shape,
    target(112, 36, 12, 38, -10, 0, '#c9a46a'),
    text(43, 98, 'LASER', { size: 6, weight: 800, fill: '#e9ecef' }),
    ...terms(d),
  ];
}

function pressureArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...base(w, h, '#cfd6df', '#5a6472', '#8b5cf6'),
    rect(40, 30, 70, 50, { r: 5, fill: '#2f3a46', stroke: '#11151b', sw: 1.2 }),
    // vít chỉnh áp và cần micro-switch đổi vị trí khi đủ áp
    circle(cx - 18, 52, 9, { fill: '#cfd3da', stroke: '#6b7380', sw: 1 }), line(cx - 24, 52, cx - 12, 52, { stroke: '#4a5260', sw: 1.6 }),
    rect(cx + 2, 44, 26, 16, { r: 2, fill: '#1c1f24', stroke: '#0b0c0e', sw: 0.8 }),
    { ...line(cx + 5, 52, cx + 25, 46, { stroke: '#d8dce2', sw: 2.4, on: { stroke: '#4ade80' } }), move: { off: {}, on: { rot: 22 }, cx: cx + 5, cy: 52, ms: 160, ease: 'spring' } } as Shape,
    rect(cx - 12, 82, 24, 14, { r: 2, fill: '#b9c0ca', stroke: '#5a6472', sw: 1 }),
    ...[0, 1, 2].map((i) => line(cx - 12, 85 + i * 4, cx + 12, 85 + i * 4, { stroke: '#8d95a1', sw: 0.8 })),
    text(cx, 104, 'PRESSURE SWITCH', { size: 5.5, weight: 800, fill: DK }),
    ...terms(d),
  ];
}

function temperatureArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...base(w, h, '#d9dde3', '#6b7684', '#ef4444'),
    rect(cx - 4, 12, 8, 56, { r: 3, fill: '#c9ced6', stroke: '#5a6472', sw: 1 }),
    circle(cx, 72, 8, { fill: '#e8a0a0', stroke: '#5a6472', sw: 1 }),
    rect(cx - 16, 82, 32, 20, { r: 4, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    { ...text(cx, 95, '25 °C', { size: 7, weight: 800, fill: '#ffb02e', bind: { src: 'param', key: 'temperature', suf: ' °C' } }), noflag: 'sim' } as Shape,
    { ...text(cx, 95, '', { size: 7, weight: 800, fill: '#ffb02e', bind: { src: 'readout', suf: ' °C' } }), flag: 'sim' } as Shape,
    ...terms(d),
  ];
}

function encoderArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [...base(w, h, '#d9dde3', '#6b7684', '#2f6fe0'), rect(30, 16, 130, 66, { r: 6, fill: '#aeb6c0', stroke: '#5a6472', sw: 1.2 })];
  // đĩa mã khe xoay
  const cx = 60, cy = 49;
  out.push(circle(cx, cy, 26, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.2 }), circle(cx, cy, 20, { fill: '#c7ccd5', stroke: '#6b7380', sw: 0.8 }));
  for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; out.push(line(cx + Math.sin(a) * 14, cy - Math.cos(a) * 14, cx + Math.sin(a) * 20, cy - Math.cos(a) * 20, { stroke: '#2b2f36', sw: 1.4 })); }
  out.push(circle(cx, cy, 6, { fill: '#e9ecef', stroke: '#6b7380', sw: 1 }), circle(cx, cy, 2, { fill: '#2b2f36', stroke: 'none' }), rect(98, 38, 50, 22, { r: 3, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }), text(123, 52, 'ENCODER', { size: 6.5, weight: 800, fill: '#e9ecef' }), text(123, 76, '1000 ppr', { size: 6, weight: 700, fill: DK, bind: { src: 'param', key: 'ppr', suf: ' ppr' } }), ...terms(d));
  return out;
}

function loadcellArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...base(w, h, '#d9dde3', '#6b7684', '#f08a1e'),
    rect(30, 22, 100, 56, { r: 6, fill: '#aeb6c0', stroke: '#5a6472', sw: 1.4 }),
    circle(60, 50, 12, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }), circle(100, 50, 12, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    rect(66, 40, 28, 20, { r: 2, fill: '#e6dcc0', stroke: '#8a7a50', sw: 0.8 }),
    path('M68,46 h6 v-3 h6 v6 h6', { fill: 'none', stroke: '#8a6a2c', sw: 1 }),
    text(80, 92, 'LOAD CELL', { size: 6.5, weight: 800, fill: DK }),
    ...terms(d),
  ];
}

export const SENSOR_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  proximity: proximityArt, photo: photoArt, level: levelArt, laser: laserArt,
  pressure_sw: pressureArt, temperature: temperatureArt, encoder: encoderArt, loadcell: loadcellArt,
};
