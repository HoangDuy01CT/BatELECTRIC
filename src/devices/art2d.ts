import type { Shape } from '../model/types';
import { G } from './gradients';
import { circle, line, path, rect, text } from './shapes';

/**
 * Hình 2D kiểu SimuBus cho từng loại thiết bị trong danh mục (đo lường, điện tử, khí nén, thủy lực,
 * đấu nối, tự động hóa, truyền động, rơ le...). Mỗi hàm vẽ phần "mặt" ở giữa thân; nhãn tên do danh mục thêm.
 * `on` / `show` dùng chung cơ chế với các hình khác: khi thiết bị hoạt động hình sẽ đổi trạng thái.
 */
interface Box { cx: number; cy: number; x0: number; x1: number; y0: number; y1: number; w: number; h: number }
const box = (w: number, h: number): Box => ({ cx: w / 2, cy: 24 + (h - 68) / 2, x0: 26, x1: w - 26, y0: 24, y1: h - 44, w: w - 52, h: h - 68 });
const DK = '#1f242c';
const LED = (x: number, y: number, c: string, r = 3.5): Shape[] => [
  circle(x, y, r, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: c } }),
];

/** Đồng hồ kim tròn: kim nằm ở 0 khi tắt, quay lên giữa thang khi có điện. */
function analog(b: Box, unit: string): Shape[] {
  const r = Math.min(b.h / 2, 36);
  const { cx, cy } = b;
  const ticks: Shape[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (-210 + i * (240 / 8)) * (Math.PI / 180);
    const r1 = r - 4, r2 = r - (i % 2 ? 7 : 10);
    ticks.push(line(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a), cx + r2 * Math.cos(a), cy + r2 * Math.sin(a), { stroke: DK, sw: 1.2 }));
  }
  const nd = (deg: number) => { const a = deg * (Math.PI / 180); return line(cx, cy + 6, cx + (r - 9) * Math.cos(a), cy + 6 + (r - 9) * Math.sin(a), { stroke: '#d9423a', sw: 2 }); };
  return [
    circle(cx, cy, r + 3, { fill: G.metal, stroke: '#6b7280', sw: 1.4 }),
    circle(cx, cy, r, { fill: '#fdfdfb', stroke: '#9aa3ad', sw: 1 }),
    ...ticks,
    text(cx, cy - r * 0.35, unit, { size: 11, weight: 700, fill: DK }),
    { ...nd(-205), show: 'off' } as Shape,
    { ...nd(-90), show: 'on' } as Shape,
    circle(cx, cy + 6, 3, { fill: DK, stroke: 'none' }),
    text(cx, cy + r * 0.62, '', { size: 9, weight: 700, fill: '#0b5cad', bind: { src: 'readout' } }),
    path(`M${cx - r + 4} ${cy - 6} A ${r - 4} ${r - 4} 0 0 1 ${cx + r - 4} ${cy - 6}`, { stroke: 'rgba(255,255,255,0.7)', sw: 1.5, fill: 'none' }),
  ];
}

/** Đồng hồ số: màn LCD xanh lá; số đọc lấy từ mô phỏng nếu thiết bị có, ngược lại hiện "----". */
function digital(b: Box, unit: string): Shape[] {
  const w = Math.min(b.w, 92), h = Math.min(b.h, 46);
  return [
    rect(b.cx - w / 2 - 3, b.cy - h / 2 - 3, w + 6, h + 6, { r: 5, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    rect(b.cx - w / 2, b.cy - h / 2, w, h, { r: 3, fill: '#b9d9a6', stroke: '#55704a', sw: 1, on: { fill: '#c8ecb0' } }),
    text(b.cx, b.cy + 4, '----', { size: 16, weight: 700, fill: '#263a20', bind: { src: 'readout' } }),
    text(b.cx + w / 2 - 4, b.cy + h / 2 - 5, unit, { size: 9, weight: 700, fill: '#263a20', anchor: 'end' }),
  ];
}

function scope(b: Box): Shape[] {
  const w = Math.min(b.w, 96), h = Math.min(b.h, 52);
  const x = b.cx - w / 2, y = b.cy - h / 2;
  const grid: Shape[] = [];
  for (let i = 1; i < 4; i++) grid.push(line(x + (w * i) / 4, y, x + (w * i) / 4, y + h, { stroke: 'rgba(80,220,120,0.25)', sw: 1 }));
  for (let i = 1; i < 3; i++) grid.push(line(x, y + (h * i) / 3, x + w, y + (h * i) / 3, { stroke: 'rgba(80,220,120,0.25)', sw: 1 }));
  const mid = y + h / 2;
  return [
    rect(x - 4, y - 4, w + 8, h + 8, { r: 6, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    rect(x, y, w, h, { r: 3, fill: '#06120a', stroke: '#1d3a26', sw: 1 }),
    ...grid,
    line(x, mid, x + w, mid, { stroke: '#38d46a', sw: 1.4, show: 'off' }),
    path(`M${x} ${mid} q ${w / 8} ${-h * 0.45} ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0 t ${w / 4} 0`, { stroke: '#38d46a', sw: 1.6, fill: 'none', show: 'on' }),
  ];
}

const X = (sh: Shape, extra: Record<string, unknown>): Shape => ({ ...sh, ...extra }) as Shape;
/** Chữ thay đổi theo giá trị một thông số chọn (hiện đúng một biến thể). */
const byParam = (x: number, y: number, key: string, map: Record<string, string>, o: Parameters<typeof text>[3] = {}): Shape[] =>
  Object.entries(map).map(([k, v]) => X(text(x, y, v, o), { when: { key, is: [k] } }));
const bound = (x: number, y: number, key: string, o: Parameters<typeof text>[3], bind: Record<string, unknown> = {}): Shape =>
  X(text(x, y, '', o), { bind: { src: 'param', key, ...bind } });

function resistor(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    line(b.x0, cy, b.x1, cy, { stroke: '#aab2bd', sw: 3 }),
    rect(cx - 30, cy - 11, 60, 22, { r: 10, fill: '#e8cf9a', stroke: '#9c8350', sw: 1.2 }),
    ...([-18, -9, 0] as const).map((dx, i) => X(rect(cx + dx, cy - 11, 5, 22, { fill: '#111', stroke: 'none' }), { resBand: i })),
    X(rect(cx + 15, cy - 11, 4, 22, { fill: '#d9a82a', stroke: 'none' }), { resBand: 3 }),
    rect(cx - 26, cy - 8, 52, 5, { r: 2, fill: 'rgba(255,255,255,0.45)', stroke: 'none' }),
    bound(cx, cy + 24, 'r', { size: 9, weight: 700, fill: DK }, { fmt: 'ohm' }),
  ];
}

function pot(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 26, cy - 22, 52, 44, { r: 6, fill: '#2c5aa0', stroke: '#17325d', sw: 1.2 }),
    circle(cx, cy, 15, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    // vạch núm xoay theo vị trí con trượt (0-100 %) trên cung 270°
    X(line(cx, cy, cx, cy - 11, { stroke: DK, sw: 3 }), { rot: { cx, cy, key: 'pos', max: 100, a0: -135, a1: 135 } }),
    bound(cx, cy + 20, 'r', { size: 9, fill: '#e7efff', weight: 700 }, { fmt: 'ohm' }),
  ];
}

function capacitor(b: Box): Shape[] {
  const { cx, cy } = b;
  const leg = [line(cx - 8, cy + 18, cx - 8, b.y1, { stroke: '#aab2bd', sw: 2.5 }), line(cx + 8, cy + 18, cx + 8, b.y1, { stroke: '#aab2bd', sw: 2.5 })];
  const kind = (is: string[]) => ({ when: { key: 'kind', is } });
  return [
    ...leg,
    // điện phân (trụ xanh, vạch cực âm, đỉnh có rãnh chữ K)
    ...[
      rect(cx - 20, cy - 26, 40, 46, { r: 6, fill: G.navy, stroke: '#17346f', sw: 1.2 }),
      rect(cx - 20, cy - 26, 9, 46, { r: 4, fill: 'rgba(255,255,255,0.75)', stroke: 'none' }),
      text(cx - 15, cy - 2, '−', { size: 12, weight: 700, fill: DK }),
      bound(cx + 6, cy - 6, 'c', { size: 8, fill: '#fff', weight: 700 }, { suf: 'µF' }),
      bound(cx + 6, cy + 6, 'voltage', { size: 8, fill: '#fff' }, { suf: 'V' }),
      path(`M${cx - 20} ${cy - 24} h40`, { stroke: 'rgba(255,255,255,0.5)', sw: 1.2, fill: 'none' }),
    ].map((sh) => X(sh, kind(['Điện phân']))),
    // gốm (đĩa cam)
    ...[
      circle(cx, cy - 4, 20, { fill: '#d9a05b', stroke: '#8a5f2a', sw: 1.2 }),
      circle(cx - 6, cy - 10, 6, { fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
      bound(cx, cy - 2, 'c', { size: 8, fill: '#3a2a14', weight: 700 }, { suf: 'µF' }),
    ].map((sh) => X(sh, kind(['Gốm']))),
    // màng (hộp vàng)
    ...[
      rect(cx - 24, cy - 22, 48, 38, { r: 3, fill: '#e2b53a', stroke: '#8a6a12', sw: 1.2 }),
      rect(cx - 24, cy - 22, 48, 8, { r: 3, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
      bound(cx, cy - 4, 'c', { size: 8, fill: DK, weight: 700 }, { suf: 'µF' }),
      bound(cx, cy + 8, 'voltage', { size: 8, fill: DK }, { suf: 'V' }),
    ].map((sh) => X(sh, kind(['Màng']))),
    // tụ vận hành động cơ (lon nhôm tròn, 2 cọc dẹt)
    ...[
      rect(cx - 22, cy - 24, 44, 42, { r: 8, fill: '#b9c0ca', stroke: '#5a6472', sw: 1.2 }),
      rect(cx - 22, cy - 24, 44, 9, { r: 6, fill: '#2b2f36', stroke: 'none' }),
      bound(cx, cy - 2, 'c', { size: 8, fill: DK, weight: 700 }, { suf: 'µF' }),
      bound(cx, cy + 10, 'voltage', { size: 8, fill: DK }, { suf: 'V~' }),
    ].map((sh) => X(sh, kind(['Tụ vận hành']))),
  ];
}

function inductor(b: Box): Shape[] {
  const { cx, cy } = b;
  const loops: string[] = [];
  for (let i = 0; i < 5; i++) loops.push(`M${cx - 30 + i * 12} ${cy} a 6 12 0 0 1 12 0`);
  return [
    line(b.x0, cy, cx - 30, cy, { stroke: '#aab2bd', sw: 3 }),
    line(cx + 30, cy, b.x1, cy, { stroke: '#aab2bd', sw: 3 }),
    path(loops.join(' '), { stroke: '#c8742b', sw: 4, fill: 'none' }),
    path(loops.join(' '), { stroke: '#f2b25d', sw: 1.4, fill: 'none' }),
  ];
}

function diode(b: Box, zener = false): Shape[] {
  const { cx, cy } = b;
  return [
    line(b.x0, cy, b.x1, cy, { stroke: '#aab2bd', sw: 3 }),
    rect(cx - 24, cy - 11, 48, 22, { r: 4, fill: zener ? '#2b4b52' : G.black, stroke: '#0e1013', sw: 1.2 }),
    rect(cx + 12, cy - 11, 7, 22, { fill: '#d8dde4', stroke: 'none' }),
    rect(cx - 20, cy - 8, 28, 4, { r: 2, fill: 'rgba(255,255,255,0.25)', stroke: 'none' }),
    zener ? bound(cx - 6, cy + 4, 'vz', { size: 7, fill: '#cfd4db', weight: 600 }, { pre: 'Z', suf: 'V' }) : text(cx - 6, cy + 4, '1N4007', { size: 7, fill: '#cfd4db', weight: 600 }),
  ];
}

const LED_COL: Record<string, [string, string, string, string]> = {
  'Đỏ': ['#9b2a24', '#6b1511', '#ff5b4f', 'rgba(255,60,50,0.35)'],
  'Xanh lá': ['#1f7a3a', '#0f4d22', '#4ade80', 'rgba(60,220,110,0.35)'],
  'Vàng': ['#b8901a', '#7a5d0a', '#ffd84a', 'rgba(255,210,60,0.38)'],
  'Xanh dương': ['#2457b5', '#12306e', '#5aa0ff', 'rgba(80,150,255,0.38)'],
  'Trắng': ['#c9ced6', '#8a909a', '#ffffff', 'rgba(255,255,255,0.45)'],
};
function led(b: Box): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [
    line(cx - 7, cy + 8, cx - 7, b.y1, { stroke: '#aab2bd', sw: 2.5 }),
    line(cx + 7, cy + 8, cx + 7, b.y1 - 6, { stroke: '#aab2bd', sw: 2.5 }),
  ];
  for (const [k, [dim, edge, lit, glow]] of Object.entries(LED_COL)) {
    const w = { when: { key: 'color', is: [k] } };
    out.push(
      X(circle(cx, cy - 6, 30, { fill: glow, stroke: 'none', show: 'on' }), w),
      X(path(`M${cx - 17} ${cy + 10} V${cy - 8} a17 17 0 0 1 34 0 V${cy + 10} Z`, { fill: dim, stroke: edge, sw: 1.2, on: { fill: lit, stroke: '#ffffffaa' } }), { ...w, fade: 220 }),
      X(rect(cx - 19, cy + 10, 38, 4, { r: 1, fill: dim, stroke: 'none' }), w),
    );
  }
  out.push(path(`M${cx - 10} ${cy - 10} q 3 -9 10 -10`, { stroke: 'rgba(255,255,255,0.7)', sw: 2, fill: 'none' }));
  return out;
}

/** Linh kiện 3 chân dạng TO-220: thân đen, lưng kim loại có lỗ bắt vít. */
function to220(b: Box, name: string | Shape[]): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 22, cy - 28, 44, 20, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(cx, cy - 19, 4.5, { fill: '#e9ecf0', stroke: '#6b7280', sw: 1 }),
    rect(cx - 22, cy - 8, 44, 30, { r: 3, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    ...(typeof name === 'string' ? [text(cx, cy + 12, name, { size: 9, weight: 700, fill: '#d7dbe2' })] : name),
    ...[-12, 0, 12].map((dx) => line(cx + dx, cy + 22, cx + dx, b.y1 + 4, { stroke: '#aab2bd', sw: 2.5 })),
  ];
}

/** Vi mạch DIP: thân đen, khuyết nửa tròn, chân hai bên. */
function dip(b: Box, name: string | Shape[], pinsPerSide = 4, extra: Shape[] = []): Shape[] {
  const { cx, cy } = b;
  const w = 66, h = 48;
  const pins: Shape[] = [];
  for (let i = 0; i < pinsPerSide; i++) {
    const x = cx - w / 2 + 8 + (i * (w - 16)) / Math.max(1, pinsPerSide - 1);
    pins.push(rect(x - 2.5, cy - h / 2 - 7, 5, 8, { fill: '#c9cfd8', stroke: 'none' }), rect(x - 2.5, cy + h / 2 - 1, 5, 8, { fill: '#c9cfd8', stroke: 'none' }));
  }
  return [
    ...pins,
    rect(cx - w / 2, cy - h / 2, w, h, { r: 4, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    path(`M${cx - 6} ${cy - h / 2} a6 6 0 0 0 12 0`, { fill: '#0b0d10', stroke: '#555a63', sw: 1 }),
    circle(cx - w / 2 + 8, cy - h / 2 + 10, 2.5, { fill: '#555a63', stroke: 'none' }),
    ...(typeof name === 'string' ? [text(cx, cy + 4, name, { size: 11, weight: 700, fill: '#d7dbe2' })] : name),
    ...extra,
  ];
}

const tri = (x: number, y: number, s = 12): Shape => path(`M${x - s} ${y - s} L${x + s} ${y} L${x - s} ${y + s} Z`, { stroke: '#cfd4db', sw: 1.4, fill: 'none' });

function ct(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    circle(cx, cy, 26, { fill: G.white, stroke: '#7b838f', sw: 1.6 }),
    circle(cx, cy, 26, { fill: 'rgba(0,0,0,0.12)', stroke: 'none' }),
    circle(cx, cy, 13, { fill: '#2a2d33', stroke: '#7b838f', sw: 1.4 }),
    line(cx - 36, cy, cx + 36, cy, { stroke: '#d6483c', sw: 5, show: 'on' }),
    line(cx - 36, cy, cx + 36, cy, { stroke: '#8a8f98', sw: 5, show: 'off' }),
    text(cx, cy - 31, 'CT 100/5A', { size: 8, weight: 700, fill: DK }),
  ];
}

function pt(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 24, 60, 48, { r: 5, fill: G.navy, stroke: '#17346f', sw: 1.2 }),
    path(`M${cx - 18} ${cy - 10} q 6 -8 12 0 t 12 0 M${cx - 18} ${cy + 12} q 6 -8 12 0 t 12 0`, { stroke: '#f2b25d', sw: 2.4, fill: 'none' }),
    line(cx - 20, cy, cx + 20, cy, { stroke: '#cfd8e8', sw: 1.4, dash: '3 2' }),
    text(cx, cy - 28, 'PT/VT', { size: 8, weight: 700, fill: DK }),
  ];
}

/* ------------------------------- Khí nén ------------------------------- */

const AIR = '#3b82d6';
function cylinder(b: Box, kind: 'single' | 'double' | 'rodless'): Shape[] {
  const { cy } = b;
  const x0 = b.x0 + 2, bw = 74;
  const out: Shape[] = [];
  if (kind === 'rodless') {
    out.push(
      rect(x0 - 2, cy - 11, bw + 18, 22, { r: 6, fill: G.blue, stroke: '#123f80', sw: 1.2 }),
      { ...rect(x0 + 10, cy - 7, 24, 14, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1.2 }), cls: 'cyl-car' } as Shape,
    );
    return out;
  }
  out.push(
    { ...rect(x0 + 40, cy - 3, 40, 6, { fill: G.metal, stroke: '#6b7280', sw: 1 }), cls: 'cyl-rod' } as Shape,
    rect(x0, cy - 14, bw, 28, { r: 5, fill: G.blue, stroke: '#123f80', sw: 1.2 }),
    rect(x0 + bw - 8, cy - 16, 8, 32, { r: 2, fill: '#cfd4db', stroke: '#6b7280', sw: 1 }),
    rect(x0, cy - 16, 8, 32, { r: 2, fill: '#cfd4db', stroke: '#6b7280', sw: 1 }),
    rect(x0 + 10, cy - 11, bw - 20, 5, { r: 2, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }),
  );
  if (kind === 'single') out.push(path(`M${x0 + 12} ${cy + 20} l4 -5 l4 5 l4 -5 l4 5 l4 -5 l4 5`, { stroke: '#7b838f', sw: 1.6, fill: 'none' }));
  return out;
}

function valve(b: Box, pos: string): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 18, 60, 36, { r: 4, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    rect(cx - 44, cy - 14, 14, 28, { r: 3, fill: G.black, stroke: '#0e1013', sw: 1.2, on: { fill: '#2f7fd6' } }),
    rect(cx + 30, cy - 14, 14, 28, { r: 3, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    text(cx, cy + 5, pos, { size: 15, weight: 700, fill: DK }),
    ...[-18, -6, 6, 18].map((dx) => circle(cx + dx, cy - 18, 3.5, { fill: '#d8dde4', stroke: '#6b7280', sw: 1 })),
    ...LED(cx - 37, cy - 21, '#4ade80', 2.6),
  ];
}

function fru(b: Box, kind: 'filter' | 'reg' | 'lub'): Shape[] {
  const { cx, cy } = b;
  const bowl = kind === 'lub' ? 'rgba(235,150,40,0.55)' : 'rgba(180,215,240,0.6)';
  const out: Shape[] = [
    rect(cx - 20, cy - 26, 40, 16, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    rect(cx - 17, cy - 10, 34, 36, { r: 8, fill: bowl, stroke: '#6b7280', sw: 1.4 }),
    path(`M${cx - 12} ${cy - 4} v 20`, { stroke: 'rgba(255,255,255,0.75)', sw: 2.4, fill: 'none' }),
  ];
  if (kind === 'reg') out.push(circle(cx, cy - 30, 9, { fill: '#e5382e', stroke: '#8a1511', sw: 1.2 }), line(cx, cy - 36, cx, cy - 24, { stroke: '#fff', sw: 2 }));
  else out.push(rect(cx - 6, cy + 26, 12, 6, { fill: '#8d96a2', stroke: 'none' }));
  return out;
}

function gaugeFace(b: Box, unit: string): Shape[] {
  return analog(b, unit);
}

function compressor(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 40, cy - 6, 80, 28, { r: 14, fill: G.navy, stroke: '#17346f', sw: 1.2 }),
    rect(cx - 30, cy - 4, 60, 5, { r: 2, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
    rect(cx - 28, cy - 26, 30, 22, { r: 5, fill: G.motor, stroke: '#4b5260', sw: 1.2 }),
    circle(cx + 14, cy - 15, 9, { fill: G.metal, stroke: '#4b5260', sw: 1.2 }),
    path(`M${cx + 14} ${cy - 24} v -6`, { stroke: '#6b7280', sw: 3, fill: 'none' }),
    circle(cx + 14, cy - 15, 6, { fill: 'none', stroke: '#2a2d33', sw: 2, cls: 'spin', spin: { cx: cx + 14, cy: cy - 15, period: 0.6 }, show: 'on' } as never),
    line(cx - 30, cy + 22, cx - 30, cy + 30, { stroke: '#555', sw: 4 }),
    line(cx + 30, cy + 22, cx + 30, cy + 30, { stroke: '#555', sw: 4 }),
  ];
}

function throttle(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 28, cy - 10, 56, 20, { r: 4, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    rect(cx - 8, cy - 22, 16, 12, { r: 2, fill: G.black, stroke: '#0e1013', sw: 1 }),
    line(cx - 10, cy - 16, cx + 10, cy - 16, { stroke: '#cfd4db', sw: 1.4 }),
    path(`M${cx - 14} ${cy + 3} l10 -6 v12 z M${cx + 14} ${cy + 3} l-10 -6 v12 z`, { fill: AIR, stroke: 'none' }),
  ];
}

function checkv(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 12, 60, 24, { r: 12, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    path(`M${cx - 12} ${cy} h24 m-8 -7 l8 7 l-8 7`, { stroke: '#d9423a', sw: 3, fill: 'none' }),
  ];
}

function silencer(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 8, cy - 28, 16, 12, { r: 2, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    path(`M${cx - 8} ${cy - 16} L${cx - 22} ${cy + 22} H${cx + 22} L${cx + 8} ${cy - 16} Z`, { fill: '#d4a94a', stroke: '#8a6a1c', sw: 1.2 }),
    ...[-10, 0, 10].map((dx) => line(cx + dx, cy - 6, cx + dx * 1.2, cy + 16, { stroke: 'rgba(90,60,10,0.45)', sw: 1.2 })),
  ];
}

/* ------------------------------- Thủy lực ------------------------------- */

const OIL = '#e08a1e';
function hydPump(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 42, cy - 16, 36, 34, { r: 6, fill: G.motor, stroke: '#4b5260', sw: 1.2 }),
    rect(cx - 6, cy - 12, 44, 26, { r: 5, fill: OIL, stroke: '#8a4a0a', sw: 1.2 }),
    rect(cx - 2, cy - 8, 36, 5, { r: 2, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }),
    circle(cx + 20, cy + 1, 7, { fill: G.metal, stroke: '#4b5260', sw: 1.2 }),
    circle(cx + 20, cy + 1, 4.5, { fill: 'none', stroke: '#2a2d33', sw: 2, cls: 'spin', spin: { cx: cx + 20, cy: cy + 1, period: 0.8 }, show: 'on' } as never),
    rect(cx + 34, cy - 4, 10, 10, { fill: '#cfd4db', stroke: '#6b7280', sw: 1 }),
    line(cx - 42, cy + 18, cx + 38, cy + 18, { stroke: '#555', sw: 4 }),
  ];
}

function hydValve(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 18, 60, 36, { r: 3, fill: '#5d6c7c', stroke: '#2f3a46', sw: 1.2 }),
    rect(cx - 30, cy - 18, 60, 36, { r: 3, fill: 'rgba(255,255,255,0.12)', stroke: 'none' }),
    rect(cx - 44, cy - 13, 14, 26, { r: 3, fill: '#2a2d33', stroke: '#0e1013', sw: 1.2, on: { fill: '#e08a1e' } }),
    rect(cx + 30, cy - 13, 14, 26, { r: 3, fill: '#2a2d33', stroke: '#0e1013', sw: 1.2 }),
    ...[-20, -7, 7, 20].map((dx) => circle(cx + dx, cy + 18, 3.5, { fill: '#c9cfd8', stroke: '#2f3a46', sw: 1 })),
    text(cx, cy + 4, '4/3', { size: 14, weight: 700, fill: '#e9ecf0' }),
  ];
}

function hydCyl(b: Box): Shape[] {
  const { cy } = b;
  const x0 = b.x0 + 2;
  return [
    { ...rect(x0 + 40, cy - 5, 36, 10, { fill: G.metal, stroke: '#6b7280', sw: 1 }), cls: 'cyl-rod' } as Shape,
    rect(x0, cy - 17, 74, 34, { r: 4, fill: '#d8861b', stroke: '#7a4509', sw: 1.4 }),
    rect(x0 + 10, cy - 13, 54, 5, { r: 2, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }),
    rect(x0, cy - 19, 9, 38, { r: 2, fill: '#5d6c7c', stroke: '#2f3a46', sw: 1 }),
    rect(x0 + 65, cy - 19, 9, 38, { r: 2, fill: '#5d6c7c', stroke: '#2f3a46', sw: 1 }),
  ];
}

/* ------------------------------- Đấu nối ------------------------------- */

function terminalBlock(b: Box, green = false): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [];
  const n = 4, w = 22, x0 = cx - (n * w) / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * w;
    out.push(
      rect(x, cy - 22, w - 2, 44, { r: 3, fill: green ? '#d9d12a' : '#dfe3e9', stroke: '#8a919c', sw: 1.2 }),
      ...(green ? [rect(x, cy - 22, (w - 2) / 2, 44, { r: 3, fill: '#2ea55b', stroke: 'none' })] : []),
      circle(x + (w - 2) / 2, cy - 8, 6, { fill: G.metal, stroke: '#6b7280', sw: 1 }),
      line(x + (w - 2) / 2 - 4, cy - 8, x + (w - 2) / 2 + 4, cy - 8, { stroke: DK, sw: 1.6 }),
      rect(x + 3, cy + 6, w - 8, 10, { r: 2, fill: 'rgba(0,0,0,0.18)', stroke: 'none' }),
    );
  }
  return out;
}

function busbar(b: Box): Shape[] {
  const { cx, cy } = b;
  return [-14, 0, 14].flatMap((dy) => [
    rect(cx - 44, cy + dy - 4, 88, 8, { r: 1.5, fill: G.copper, stroke: '#7d3f12', sw: 1 }),
    ...[-30, -10, 10, 30].map((dx) => circle(cx + dx, cy + dy, 2.2, { fill: '#25140a', stroke: 'none' })),
  ]);
}

function socket(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    circle(cx, cy, 27, { fill: '#c0322b', stroke: '#7a1712', sw: 1.6 }),
    circle(cx, cy, 20, { fill: '#2a2d33', stroke: '#111', sw: 1.2 }),
    ...[0, 72, 144, 216, 288].map((a) => circle(cx + 12 * Math.cos(((a - 90) * Math.PI) / 180), cy + 12 * Math.sin(((a - 90) * Math.PI) / 180), 2.6, { fill: '#d8dde4', stroke: 'none' })),
    rect(cx - 3, cy - 22, 6, 6, { fill: '#d8dde4', stroke: 'none' }),
  ];
}

/* ------------------------------- Tự động hóa ------------------------------- */

function ioModule(b: Box, label: string): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [
    rect(cx - 46, cy - 26, 92, 52, { r: 5, fill: '#2d3440', stroke: '#11151b', sw: 1.2 }),
    rect(cx - 40, cy - 21, 80, 12, { r: 2, fill: '#10161e', stroke: 'none' }),
    text(cx, cy - 12, label, { size: 8, weight: 700, fill: '#6ee7a0' }),
  ];
  for (let i = 0; i < 8; i++) out.push(...LED(cx - 35 + i * 10, cy + 4, i % 3 === 0 ? '#4ade80' : '#fbbf24', 2.8));
  out.push(rect(cx - 40, cy + 12, 80, 8, { r: 2, fill: '#3d4552', stroke: 'none' }));
  return out;
}

function hmi(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 46, cy - 30, 92, 58, { r: 6, fill: G.black, stroke: '#0e1013', sw: 1.4 }),
    rect(cx - 40, cy - 25, 80, 40, { r: 3, fill: '#173a5c', stroke: '#0b1e33', sw: 1, on: { fill: '#2b7bc4' } }),
    rect(cx - 34, cy - 19, 24, 9, { r: 2, fill: '#4ade80', stroke: 'none', show: 'on' }),
    rect(cx - 34, cy - 19, 24, 9, { r: 2, fill: '#3a5470', stroke: 'none', show: 'off' }),
    rect(cx - 4, cy - 19, 24, 9, { r: 2, fill: '#fbbf24', stroke: 'none', show: 'on' }),
    path(`M${cx - 34} ${cy + 8} l10 -8 l8 5 l10 -10 l10 6 l12 -8`, { stroke: '#8ad0ff', sw: 1.6, fill: 'none' }),
    ...[-18, -6, 6, 18].map((dx) => rect(cx + dx - 4, cy + 19, 8, 5, { r: 1, fill: '#555a63', stroke: 'none' })),
  ];
}

function pid(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 36, cy - 28, 72, 56, { r: 4, fill: '#20252d', stroke: '#0e1013', sw: 1.2 }),
    rect(cx - 30, cy - 23, 60, 15, { r: 2, fill: '#2b0a0a', stroke: 'none' }),
    text(cx, cy - 11, '25.0', { size: 13, weight: 700, fill: '#ff4d3d' }),
    rect(cx - 30, cy - 5, 60, 15, { r: 2, fill: '#0a2b12', stroke: 'none' }),
    text(cx, cy + 7, '30.0', { size: 13, weight: 700, fill: '#4ade80' }),
    ...[-18, -6, 6, 18].map((dx) => circle(cx + dx, cy + 20, 3.4, { fill: '#555a63', stroke: '#1b1f25', sw: 1 })),
    ...LED(cx + 24, cy - 26, '#4ade80', 2.2),
  ];
}

function smallBox(b: Box, label: string, ports = false): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [
    rect(cx - 40, cy - 24, 80, 48, { r: 5, fill: '#2d3440', stroke: '#11151b', sw: 1.2 }),
    text(cx, cy - 4, label, { size: 11, weight: 700, fill: '#e9ecf0' }),
    ...LED(cx - 30, cy - 17, '#4ade80', 2.8),
    ...LED(cx - 20, cy - 17, '#fbbf24', 2.8),
  ];
  if (ports) for (let i = 0; i < 2; i++) out.push(rect(cx - 22 + i * 28, cy + 6, 20, 13, { r: 2, fill: '#cfd4db', stroke: '#6b7280', sw: 1 }), rect(cx - 18 + i * 28, cy + 10, 12, 4, { fill: '#2a2d33', stroke: 'none' }));
  return out;
}

/* ------------------------------- Truyền động ------------------------------- */

function servo(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 42, cy - 18, 20, 36, { r: 3, fill: '#2a2d33', stroke: '#0e1013', sw: 1.2 }),
    rect(cx - 24, cy - 22, 58, 44, { r: 6, fill: G.navy, stroke: '#17346f', sw: 1.2 }),
    rect(cx - 20, cy - 18, 50, 5, { r: 2, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
    rect(cx + 34, cy - 7, 12, 14, { r: 1, fill: G.metal, stroke: '#6b7280', sw: 1 }),
    line(cx + 40, cy - 5, cx + 40, cy + 5, { stroke: '#555', sw: 1.4, cls: 'spin', spin: { cx: cx + 40, cy, period: 0.5 }, show: 'on', noflag: 'posmode' } as never),
    line(cx + 40, cy - 5, cx + 40, cy + 5, { stroke: '#d9480f', sw: 2, flag: 'posmode', rot: { cx: cx + 40, cy, key: '@angle', max: 1, a0: 0, a1: 0 } } as never),
    text(cx - 32, cy + 4, 'ENC', { size: 7, fill: '#9aa3ad', weight: 700 }),
  ];
}

function stepper(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 28, cy - 28, 56, 56, { r: 4, fill: '#3a3f47', stroke: '#11151b', sw: 1.4 }),
    rect(cx - 28, cy - 28, 56, 56, { r: 4, fill: 'rgba(255,255,255,0.15)', stroke: 'none' }),
    ...[-20, 20].flatMap((dx) => [-20, 20].map((dy) => circle(cx + dx, cy + dy, 3, { fill: '#c9cfd8', stroke: '#11151b', sw: 1 }))),
    circle(cx, cy, 13, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    line(cx, cy - 11, cx, cy + 11, { stroke: '#555', sw: 2, cls: 'spin', spin: { cx, cy, period: 1.2 }, show: 'on', noflag: 'posmode' } as never),
    line(cx, cy - 11, cx, cy + 11, { stroke: '#d9480f', sw: 2.4, flag: 'posmode', rot: { cx, cy, key: '@angle', max: 1, a0: 0, a1: 0 } } as never),
    circle(cx, cy, 3, { fill: DK, stroke: 'none' }),
  ];
}

function brake(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    circle(cx, cy, 28, { fill: '#5b616b', stroke: '#2a2d33', sw: 1.4 }),
    circle(cx, cy, 20, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(cx, cy, 7, { fill: DK, stroke: 'none' }),
    rect(cx + 18, cy - 8, 14, 16, { r: 2, fill: '#c8742b', stroke: '#7d3f12', sw: 1, on: { fill: '#8d96a2' } }),
    ...LED(cx - 20, cy - 22, '#4ade80', 2.8),
  ];
}

function starter(b: Box, label: string, kind: 'dol' | 'soft' | 'sd'): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [
    rect(cx - 44, cy - 26, 88, 52, { r: 5, fill: kind === 'soft' ? '#2e4b7a' : '#3a3f47', stroke: '#11151b', sw: 1.2 }),
    rect(cx - 38, cy - 21, 52, 14, { r: 2, fill: '#0c1410', stroke: 'none' }),
    text(cx - 12, cy - 10, label, { size: 9, weight: 700, fill: '#4ade80' }),
    circle(cx + 28, cy - 12, 8, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    line(cx + 28, cy - 17, cx + 28, cy - 8, { stroke: DK, sw: 2 }),
    ...LED(cx - 34, cy + 10, '#4ade80', 3),
    ...LED(cx - 22, cy + 10, '#d9423a', 3),
  ];
  if (kind === 'sd') out.push(text(cx + 14, cy + 14, 'Y/Δ', { size: 12, weight: 700, fill: '#e9ecf0' }));
  return out;
}

/* ------------------------------- Rơ le / bảo vệ ------------------------------- */

function relayModule(b: Box, label: string, color = '#3a3f47', accent = '#4ade80'): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 36, cy - 28, 72, 56, { r: 4, fill: color, stroke: '#11151b', sw: 1.2 }),
    rect(cx - 36, cy - 28, 72, 56, { r: 4, fill: 'rgba(255,255,255,0.12)', stroke: 'none' }),
    rect(cx - 28, cy - 22, 56, 14, { r: 2, fill: '#e9ecef', stroke: '#9aa3ad', sw: 1 }),
    text(cx, cy - 12, label, { size: 9, weight: 700, fill: DK }),
    circle(cx - 18, cy + 6, 8, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    line(cx - 18, cy + 6, cx - 13, cy + 1, { stroke: DK, sw: 2 }),
    circle(cx + 8, cy + 6, 8, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    line(cx + 8, cy + 6, cx + 3, cy + 1, { stroke: DK, sw: 2 }),
    ...LED(cx + 26, cy + 6, accent, 3),
    ...LED(cx + 26, cy + 18, '#fbbf24', 3),
  ];
}

function spd(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 24, cy - 28, 48, 56, { r: 4, fill: '#2f3a46', stroke: '#11151b', sw: 1.2 }),
    rect(cx - 16, cy - 22, 32, 14, { r: 2, fill: '#4ade80', stroke: '#1f7a42', sw: 1, show: 'off' }),
    rect(cx - 16, cy - 22, 32, 14, { r: 2, fill: '#4ade80', stroke: '#1f7a42', sw: 1, show: 'on' }),
    path(`M${cx + 2} ${cy + 2} l-8 12 h6 l-4 12 l12 -16 h-7 l5 -8 z`, { fill: '#fbbf24', stroke: '#8a6a1c', sw: 1 }),
  ];
}

function ssr(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 26, 60, 52, { r: 3, fill: '#2a2d33', stroke: '#11151b', sw: 1.2 }),
    ...[-18, -9, 0, 9, 18].map((dx) => rect(cx + dx - 2, cy - 20, 4, 14, { fill: '#aab2bd', stroke: 'none' })),
    text(cx, cy + 8, 'SSR-40DA', { size: 8, weight: 700, fill: '#d7dbe2' }),
    ...LED(cx + 22, cy + 18, '#d9423a', 2.8),
  ];
}

/* ------------------------------- Cảm biến ------------------------------- */

function probeThermo(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 7, cy - 28, 14, 40, { r: 4, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(cx, cy + 16, 12, { fill: '#d9423a', stroke: '#7a1712', sw: 1.2 }),
    rect(cx - 3, cy - 24, 6, 36, { r: 3, fill: '#d9423a', stroke: 'none' }),
    ...[-18, -8, 2].map((dy) => line(cx + 9, cy + dy, cx + 17, cy + dy, { stroke: DK, sw: 1.4 })),
  ];
}

function encoder(b: Box): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [circle(cx, cy, 28, { fill: G.metal, stroke: '#6b7280', sw: 1.4 }), circle(cx, cy, 20, { fill: '#1f242c', stroke: 'none' })];
  const slots: Shape[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180;
    slots.push(line(cx + 10 * Math.cos(a), cy + 10 * Math.sin(a), cx + 19 * Math.cos(a), cy + 19 * Math.sin(a), { stroke: '#e9ecf0', sw: 2.4 }));
  }
  return [...out, ...slots.map((s) => ({ ...s, cls: 'spin', spin: { cx, cy, period: 1.4 }, show: 'on' }) as Shape), ...slots.map((s) => ({ ...s, show: 'off' }) as Shape), circle(cx, cy, 4, { fill: G.metal, stroke: 'none' })];
}

function loadcell(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 40, cy - 12, 80, 24, { r: 4, fill: G.metal, stroke: '#6b7280', sw: 1.4 }),
    circle(cx - 14, cy, 6, { fill: '#2a2d33', stroke: 'none' }),
    circle(cx + 14, cy, 6, { fill: '#2a2d33', stroke: 'none' }),
    rect(cx - 6, cy - 5, 12, 10, { fill: '#d9a82a', stroke: '#8a6a1c', sw: 1 }),
    ...[-34, 34].map((dx) => circle(cx + dx, cy, 3, { fill: '#c9cfd8', stroke: '#6b7280', sw: 1 })),
  ];
}

function laser(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 36, cy - 14, 62, 28, { r: 4, fill: '#d9423a', stroke: '#7a1712', sw: 1.2 }),
    circle(cx + 26, cy, 10, { fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    circle(cx + 26, cy, 4, { fill: '#ff6b5e', stroke: 'none', on: { fill: '#fff' } }),
    line(cx + 36, cy, cx + 50, cy, { stroke: '#ff2a1d', sw: 2, show: 'on' }),
    ...LED(cx - 26, cy - 6, '#4ade80', 2.8),
  ];
}

function levelSensor(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 7, cy - 28, 14, 36, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    rect(cx - 12, cy - 30, 24, 10, { r: 3, fill: '#2f5fb8', stroke: '#17346f', sw: 1.2 }),
    rect(cx - 5, cy + 8, 10, 16, { r: 3, fill: '#aab2bd', stroke: '#6b7280', sw: 1 }),
    path(`M${cx - 28} ${cy + 18} q7 -5 14 0 t14 0 t14 0 t14 0`, { stroke: '#3b82d6', sw: 2, fill: 'none' }),
    ...LED(cx + 20, cy - 25, '#4ade80', 2.8),
  ];
}

function pressureSw(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 18, cy - 22, 36, 30, { r: 4, fill: '#cfd4db', stroke: '#6b7280', sw: 1.2 }),
    circle(cx, cy - 8, 9, { fill: G.black, stroke: '#0e1013', sw: 1 }),
    line(cx, cy - 8, cx + 5, cy - 14, { stroke: '#e9ecf0', sw: 2 }),
    rect(cx - 9, cy + 8, 18, 14, { fill: G.metal, stroke: '#6b7280', sw: 1 }),
    ...[-3, 0, 3].map((dy) => line(cx - 9, cy + 12 + dy * 2, cx + 9, cy + 12 + dy * 2, { stroke: '#8d96a2', sw: 1 })),
  ];
}

function cylSensor(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 10, 60, 20, { r: 5, fill: '#4a7fb8', stroke: '#173e6b', sw: 1.2 }),
    rect(cx - 14, cy - 6, 28, 4, { r: 2, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }),
    ...LED(cx + 20, cy, '#fbbf24', 3.4),
    line(cx - 30, cy, cx - 44, cy, { stroke: '#8a5a2b', sw: 3 }),
  ];
}

function solenoidValve(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 22, cy - 6, 44, 28, { r: 4, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    rect(cx - 16, cy - 28, 32, 24, { r: 4, fill: G.black, stroke: '#0e1013', sw: 1.2, on: { fill: '#2f7fd6' } }),
    rect(cx - 12, cy - 24, 24, 4, { r: 1.5, fill: 'rgba(255,255,255,0.3)', stroke: 'none' }),
    ...LED(cx + 8, cy - 14, '#4ade80', 2.6),
  ];
}

function breaker(b: Box, label: string, opts: { test?: boolean; dial?: boolean } = {}): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [
    rect(cx - 40, cy - 26, 80, 50, { r: 4, fill: '#f2f4f7', stroke: '#9aa3ad', sw: 1.2 }),
    rect(cx - 40, cy - 26, 80, 50, { r: 4, fill: 'rgba(0,0,0,0.06)', stroke: 'none' }),
    text(cx, cy + 20, label, { size: 8, weight: 700, fill: '#475569' }),
  ];
  if (opts.dial) out.push(circle(cx - 12, cy - 4, 13, { fill: G.black, stroke: '#0e1013', sw: 1.2 }), line(cx - 12, cy - 4, cx - 6, cy - 12, { stroke: '#e9ecf0', sw: 2.4 }), rect(cx + 8, cy - 18, 24, 26, { r: 3, fill: G.handle, stroke: '#1a2a9a', sw: 1.2 }));
  else {
    for (const dx of [-26, -10, 6]) out.push(rect(cx + dx, cy - 20, 14, 26, { r: 2, fill: '#e1e5ea', stroke: '#9aa3ad', sw: 1 }), rect(cx + dx + 2, cy - 14, 10, 12, { r: 2, fill: G.handle, stroke: '#1a2a9a', sw: 1 }));
    if (opts.test) out.push(circle(cx + 30, cy - 8, 5.5, { fill: '#f5d442', stroke: '#8a6a1c', sw: 1.2 }), text(cx + 30, cy - 5, 'T', { size: 8, weight: 700, fill: DK }));
  }
  return out;
}

function estop(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    circle(cx, cy, 28, { fill: '#e8c820', stroke: '#8a7208', sw: 1.4 }),
    circle(cx, cy, 20, { fill: G.red, stroke: '#7a1712', sw: 1.4 }),
    circle(cx - 6, cy - 7, 6, { fill: 'rgba(255,255,255,0.55)', stroke: 'none' }),
  ];
}

function knob(b: Box, positions: number): Shape[] {
  const { cx, cy } = b;
  const marks: Shape[] = [];
  for (let i = 0; i < positions; i++) {
    const a = (-135 + (i * 90) / Math.max(1, positions - 1) * (positions > 2 ? 1 : 0.0) + (positions <= 2 ? i * 90 : 0) - 0) * (Math.PI / 180);
    marks.push(line(cx + 24 * Math.cos(a - Math.PI / 4), cy + 24 * Math.sin(a - Math.PI / 4), cx + 28 * Math.cos(a - Math.PI / 4), cy + 28 * Math.sin(a - Math.PI / 4), { stroke: DK, sw: 2 }));
  }
  return [
    circle(cx, cy, 30, { fill: G.black, stroke: '#0e1013', sw: 1.4 }),
    circle(cx, cy, 22, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    rect(cx - 5, cy - 22, 10, 26, { r: 3, fill: DK, stroke: 'none' }),
    ...marks,
  ];
}

function motorBrake(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 44, cy - 22, 70, 44, { r: 8, fill: G.motor, stroke: '#4b5260', sw: 1.2 }),
    ...[-34, -22, -10, 2, 14].map((dx) => line(cx + dx, cy - 20, cx + dx, cy + 20, { stroke: 'rgba(0,0,0,0.2)', sw: 2 })),
    rect(cx + 26, cy - 18, 14, 36, { r: 2, fill: '#c8742b', stroke: '#7d3f12', sw: 1.2, on: { fill: '#8d96a2' } }),
    rect(cx + 40, cy - 5, 12, 10, { fill: G.metal, stroke: '#6b7280', sw: 1 }),
  ];
}

/* ------- Mặt nạ cho thiết bị khai báo riêng (nguồn, rơ le, PLC, cảm biến...) ------- */

function sourceFace(b: Box, name: string, rating: string, dc = false): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 44, cy - 24, 88, 48, { r: 5, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    text(cx, cy - 8, name, { size: 8.5, weight: 700, fill: '#fbbf24' }),
    text(cx, cy + 6, rating, { size: 10, fill: '#d7dbe2' }),
    circle(cx - 34, cy + 17, 3, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: '#4ade80' } }),
    ...(dc ? [text(cx + 30, cy + 20, '+  −', { size: 9, weight: 700, fill: '#ef6b61' })] : [path(`M${cx + 24} ${cy + 18} q 4 -8 8 0 t 8 0`, { stroke: '#8ad0ff', sw: 1.6, fill: 'none' })]),
  ];
}

function transformerFace(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 36, cy - 26, 72, 50, { r: 3, fill: '#8d96a2', stroke: '#4b5260', sw: 1.2 }),
    rect(cx - 30, cy - 20, 18, 38, { r: 2, fill: '#c8742b', stroke: '#7d3f12', sw: 1 }),
    rect(cx + 12, cy - 20, 18, 38, { r: 2, fill: '#e0a050', stroke: '#7d3f12', sw: 1 }),
    rect(cx - 10, cy - 24, 20, 46, { fill: '#b9c0ca', stroke: '#4b5260', sw: 1 }),
    ...[-10, -2, 6, 14].map((dy) => line(cx - 30, cy + dy, cx - 12, cy + dy, { stroke: 'rgba(0,0,0,0.25)', sw: 1 })),
  ];
}

function rectifierFace(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 28, cy - 28, 56, 52, { r: 4, fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    path(`M${cx} ${cy - 22} l18 18 l-18 18 l-18 -18 Z`, { fill: 'none', stroke: '#8ad0ff', sw: 1.6 }),
    text(cx - 12, cy - 2, '~', { size: 13, weight: 700, fill: '#d7dbe2' }),
    text(cx + 12, cy - 4, '+', { size: 12, weight: 700, fill: '#ef6b61' }),
    text(cx + 12, cy + 12, '−', { size: 12, weight: 700, fill: '#d7dbe2' }),
    text(cx, cy + 20, 'KBPC', { size: 8, fill: '#9aa3ad', weight: 700 }),
  ];
}

function psuFace(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 40, cy - 26, 80, 52, { r: 3, fill: '#aab2bd', stroke: '#6b7280', sw: 1.2 }),
    ...[-30, -20, -10, 0, 10, 20, 30].map((dx) => line(cx + dx, cy - 22, cx + dx, cy - 8, { stroke: '#6b7280', sw: 1.6 })),
    text(cx - 12, cy + 6, '24V', { size: 13, weight: 700, fill: DK }),
    text(cx - 12, cy + 18, 'DC OK', { size: 7, weight: 700, fill: '#2a6b45' }),
    circle(cx + 26, cy + 6, 4, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: '#4ade80' } }),
    circle(cx + 26, cy + 18, 3, { fill: G.metal, stroke: '#4b5260', sw: 1 }),
  ];
}

function controllerFace(b: Box): Shape[] { return pid(b); }

function plcFace(b: Box): Shape[] {
  const { cx, cy } = b;
  const out: Shape[] = [
    rect(cx - 50, cy - 36, 100, 72, { r: 5, fill: '#2d3440', stroke: '#11151b', sw: 1.2 }),
    rect(cx - 44, cy - 31, 88, 16, { r: 2, fill: '#10161e', stroke: 'none' }),
    text(cx, cy - 19, 'PLC', { size: 12, weight: 700, fill: '#6ee7a0' }),
    text(cx - 36, cy - 4, 'PWR', { size: 7, weight: 700, fill: '#c9cfd8' }),
    text(cx - 6, cy - 4, 'RUN', { size: 7, weight: 700, fill: '#c9cfd8' }),
    circle(cx - 36, cy + 4, 3, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: '#4ade80' } }),
    circle(cx - 6, cy + 4, 3, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: '#4ade80' } }),
  ];
  for (let i = 0; i < 8; i++) out.push(circle(cx - 36 + i * 10, cy + 20, 2.6, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: i % 2 ? '#fbbf24' : '#4ade80' } }));
  return out;
}

function inductiveProx(b: Box, color: string): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 36, cy - 12, 56, 24, { r: 3, fill: color, stroke: 'rgba(0,0,0,0.5)', sw: 1.2 }),
    rect(cx - 30, cy - 8, 40, 4, { r: 2, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }),
    rect(cx + 20, cy - 10, 10, 20, { fill: '#cfd4db', stroke: '#6b7280', sw: 1 }),
    circle(cx + 33, cy, 8, { fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    circle(cx + 33, cy, 4, { fill: '#4a5560', stroke: 'none', on: { fill: '#6ee7a0' } }),
    circle(cx - 24, cy + 6, 3, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: '#fbbf24' } }),
  ];
}

function thermalFace(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 40, cy - 28, 80, 54, { r: 4, fill: '#c8742b', stroke: '#7d3f12', sw: 1.2 }),
    rect(cx - 40, cy - 28, 80, 54, { r: 4, fill: 'rgba(255,255,255,0.15)', stroke: 'none' }),
    circle(cx - 14, cy - 4, 14, { fill: G.black, stroke: '#0e1013', sw: 1.2 }),
    line(cx - 14, cy - 4, cx - 6, cy - 12, { stroke: '#e9ecf0', sw: 2.6 }),
    rect(cx + 8, cy - 20, 26, 12, { r: 2, fill: '#d9423a', stroke: '#7a1712', sw: 1 }),
    text(cx + 21, cy - 11, 'RESET', { size: 6.5, weight: 700, fill: '#fff' }),
    rect(cx + 8, cy - 4, 26, 12, { r: 2, fill: '#2a2d33', stroke: '#0e1013', sw: 1 }),
    text(cx + 21, cy + 5, 'TEST', { size: 6.5, weight: 700, fill: '#d7dbe2' }),
    text(cx, cy + 20, '1.0 – 1.6 A', { size: 7.5, weight: 700, fill: '#3b1f08' }),
  ];
}

function timerFace(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 36, cy - 28, 72, 54, { r: 4, fill: '#2e4b7a', stroke: '#11151b', sw: 1.2 }),
    rect(cx - 30, cy - 22, 60, 14, { r: 2, fill: '#e9ecef', stroke: '#9aa3ad', sw: 1 }),
    text(cx, cy - 12, 'ON DELAY', { size: 8, weight: 700, fill: DK }),
    circle(cx - 12, cy + 7, 11, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    line(cx - 12, cy + 7, cx - 6, cy, { stroke: DK, sw: 2.4 }),
    ...LED(cx + 18, cy + 2, '#4ade80', 3),
    ...LED(cx + 18, cy + 14, '#fbbf24', 3),
  ];
}

function mediumRelay(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 40, cy - 28, 80, 54, { r: 4, fill: 'rgba(120,200,255,0.35)', stroke: '#5b8fb8', sw: 1.4 }),
    rect(cx - 34, cy - 22, 68, 12, { r: 2, fill: '#e9ecef', stroke: '#9aa3ad', sw: 1 }),
    text(cx, cy - 13, 'RELAY 2CO', { size: 8, weight: 700, fill: DK }),
    rect(cx - 26, cy - 4, 24, 20, { r: 2, fill: '#6b3b1d', stroke: '#3b1f08', sw: 1 }),
    rect(cx + 2, cy - 4, 24, 20, { r: 2, fill: '#d8dde4', stroke: '#8a919c', sw: 1, on: { fill: '#9bd0ff' } }),
    ...LED(cx + 30, cy + 20, '#4ade80', 2.8),
  ];
}

function phaseRelay(b: Box): Shape[] {
  const { cx, cy } = b;
  return [
    rect(cx - 30, cy - 28, 60, 54, { r: 4, fill: '#5b3f78', stroke: '#2b1b3d', sw: 1.2 }),
    rect(cx - 24, cy - 22, 48, 12, { r: 2, fill: '#e9ecef', stroke: '#9aa3ad', sw: 1 }),
    text(cx, cy - 13, 'PHASE', { size: 8, weight: 700, fill: DK }),
    ...[-14, 0, 14].map((dx, i) => circle(cx + dx, cy + 2, 5, { fill: '#3a3f47', stroke: '#1b1f25', sw: 1, on: { fill: ['#e6b800', '#1fa35c', '#d6483c'][i] } })),
    ...LED(cx, cy + 16, '#4ade80', 3),
  ];
}

export type ArtFn = (b: Box) => Shape[];

/** Bảng hình theo mã thiết bị. Thiết bị không có trong bảng dùng hình mặc định của danh mục. */
export const ART: Record<string, ArtFn> = {
  voltmeter: (b) => analog(b, 'V'), ammeter: (b) => analog(b, 'A'), wattmeter: (b) => analog(b, 'W'), cosphi: (b) => analog(b, 'cos φ'),
  megger: (b) => analog(b, 'MΩ'), ohmmeter: (b) => analog(b, 'Ω'), thermometer: (b) => analog(b, '°C'), pressuregauge: (b) => gaugeFace(b, 'bar'), airgauge: (b) => gaugeFace(b, 'bar'),
  dmm: (b) => digital(b, 'V·A·Ω'), kwh: (b) => digital(b, 'kWh'), freqmeter: (b) => digital(b, 'Hz'),
  scope, ct, pt,
  resistor, pot, capacitor, inductor, diode: (b) => diode(b), zener: (b) => diode(b, true), led,
  igbt: (b) => to220(b, 'IGBT'), bjt: (b) => to220(b, byParam(b.cx, b.cy + 12, 'polarity', { NPN: '2N3055', PNP: 'MJ2955' }, { size: 9, weight: 700, fill: '#d7dbe2' })), mosfet: (b) => to220(b, byParam(b.cx, b.cy + 12, 'channel', { 'Kênh N': 'IRF540', 'Kênh P': 'IRF9540' }, { size: 9, weight: 700, fill: '#d7dbe2' })), reg_ic: (b) => to220(b, [bound(b.cx, b.cy + 12, 'model', { size: 9, weight: 700, fill: '#d7dbe2' })]),
  opto: (b) => dip(b, 'PC817', 2), ic555: (b) => dip(b, 'NE555', 4, byParam(b.cx, b.cy + 17, 'mode', { Astable: 'astable', Monostable: 'monostable', Bistable: 'bistable' }, { size: 7, fill: '#9aa3ad' })), opamp: (b) => dip(b, [bound(b.cx - 4, b.cy + 4, 'model', { size: 11, weight: 700, fill: '#d7dbe2' })], 4, [tri(b.cx + 28, b.cy)]),
  gate: (b) => dip(b, byParam(b.cx, b.cy + 4, 'gate', { AND: '74HC08', OR: '74HC32', NOT: '74HC04', NAND: '74HC00', NOR: '74HC02', XOR: '74HC86', XNOR: '74HC266' }, { size: 11, weight: 700, fill: '#d7dbe2' }), 5, byParam(b.cx, b.cy + 17, 'gate', { AND: 'AND', OR: 'OR', NOT: 'NOT', NAND: 'NAND', NOR: 'NOR', XOR: 'XOR', XNOR: 'XNOR' }, { size: 7, fill: '#9aa3ad' })), flipflop: (b) => dip(b, byParam(b.cx, b.cy + 4, 'kind', { D: '74HC74', JK: '74HC73', SR: '74HC279', T: '74HC74' }, { size: 11, weight: 700, fill: '#d7dbe2' }), 5, byParam(b.cx, b.cy + 17, 'kind', { D: 'D', JK: 'JK', SR: 'SR', T: 'T' }, { size: 7, fill: '#9aa3ad' })),
  compressor, airfilter: (b) => fru(b, 'filter'), regulator: (b) => fru(b, 'reg'), lubricator: (b) => fru(b, 'lub'),
  valve32: (b) => valve(b, '3/2'), valve52: (b) => valve(b, '5/2'), valve53: (b) => valve(b, '5/3'),
  throttle, checkvalve: checkv, quickexhaust: (b) => valve(b, 'QE'), silencer,
  cyl_single: (b) => cylinder(b, 'single'), cyl_double: (b) => cylinder(b, 'double'), cyl_rodless: (b) => cylinder(b, 'rodless'),
  hyd_pump: hydPump, hyd_valve: hydValve, hyd_cyl: hydCyl,
  terminal: (b) => terminalBlock(b), pe_terminal: (b) => terminalBlock(b, true), busbar, socket,
  plc_dio: (b) => ioModule(b, 'DI/DO 16'), plc_aio: (b) => ioModule(b, 'AI/AO 4-20mA'), hmi, pid, converter: (b) => smallBox(b, '4-20mA'), gateway: (b) => smallBox(b, 'RS485', true),
  servo, stepper, brake, dol: (b) => starter(b, 'DOL', 'dol'), softstart: (b) => starter(b, 'SOFT', 'soft'), stardelta_starter: (b) => starter(b, 'Y-Δ', 'sd'),
  relay_volt: (b) => relayModule(b, 'U<>'), relay_curr: (b) => relayModule(b, 'I<>'), timer_multi: (b) => relayModule(b, 'TIMER', '#2e4b7a'),
  safety_relay: (b) => relayModule(b, 'SAFETY', '#c9a31a'), pulse_relay: (b) => relayModule(b, 'PULSE'), ssr, spd,
  rcd: (b) => breaker(b, 'RCCB 30mA', { test: true }), rcbo: (b) => breaker(b, 'RCBO', { test: true }), mpcb: (b) => breaker(b, 'MPCB', { dial: true }),
  estop, selector3: (b) => knob(b, 3), cam: (b) => knob(b, 4), motor_brake: motorBrake,
  temperature: probeThermo, encoder, loadcell, laser, level: levelSensor, pressure_sw: pressureSw, cylsensor: cylSensor, solenoid: solenoidValve,
};

/** Thiết bị khai báo ở nơi khác: phủ một mặt nạ sáng lên giữa thân (không đụng tới chân đấu nối). */
export const OVERLAY: Record<string, { fill?: string; art: ArtFn }> = {
  source_ac3: { art: (b) => sourceFace(b, 'AC 3 PHA', '380 V · 50 Hz') },
  source_ac1: { art: (b) => sourceFace(b, 'AC 1 PHA', '220 V · 50 Hz') },
  source_dc: { art: (b) => sourceFace(b, 'DC', '24 V', true) },
  transformer: { art: transformerFace }, rectifier: { art: rectifierFace }, psu: { art: psuFace }, controller: { art: controllerFace },
  plc: { art: plcFace }, proximity: { art: (b) => inductiveProx(b, '#d4a94a') }, photo: { art: (b) => inductiveProx(b, '#e2792b') },
  thermal: { art: thermalFace }, timer: { art: timerFace }, relay: { art: mediumRelay }, protection: { art: phaseRelay }
};

export { box as artBox };
