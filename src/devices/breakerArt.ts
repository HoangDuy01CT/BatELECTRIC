import type { DeviceDef, Shape } from '../model/types';
import { G } from './gradients';
import { terminal } from './parts2d';
import { circle, line, rect, text } from './shapes';

/**
 * Hình 2D riêng cho từng loại khí cụ bảo vệ: MCB (trắng / đen), MCCB, ACB, tủ điện chính, RCD, RCBO, MPCB, rơ-le nhiệt.
 * Ba trạng thái: ĐÓNG (tay gạt lên, màu chính), CẮT (tay gạt xuống, xám), NHẢY do sự cố (tay gạt ở giữa, màu cam + nút RESET).
 * Chỉ thay hình: mã chân, vị trí chân và logic trip giữ nguyên (trạng thái nhảy lấy từ cờ `trip` của mô phỏng).
 */
type St = 'on' | 'off' | 'trip';
const put = (s: Shape, st: St): Shape => (st === 'trip' ? { ...s, flag: 'trip' } : { ...s, show: st, noflag: 'trip' }) as Shape;
const mode = (st: St, ...s: Shape[]): Shape[] => s.map((x) => put(x, st));
const SH = (w: number, h: number, fill: string, edge: string, r = 6): Shape[] => [
  rect(2, 3, w - 2, h - 2, { r, fill: 'rgba(0,0,0,0.25)', stroke: 'none' }),
  rect(0, 0, w, h, { r, fill, stroke: edge, sw: 1.6 }),
  rect(0, 0, w, h, { r, fill: 'url(#bx-gloss)', stroke: 'none' }),
];
const rings = (d: DeviceDef): Shape[] => d.pins.flatMap((p) => terminal(p.pos2d.x, p.pos2d.y));
const poles = (d: DeviceDef): number[] => d.pins.filter((p) => p.pos2d.y < d.size2d.h / 2).map((p) => p.pos2d.x).sort((a, b) => a - b);
const ORANGE = '#f59e0b';
const resetTag = (cx: number, cy: number, w = 30): Shape[] => [
  put(rect(cx - w / 2, cy - 6, w, 12, { r: 6, fill: ORANGE, stroke: '#8a3d00', sw: 1 }), 'trip'),
  put(text(cx, cy + 2.6, 'RESET', { size: 6.5, weight: 700, fill: '#fff' }), 'trip'),
];

/** Tay gạt bập bênh cho một cực: rãnh + tay (lên = đóng, xuống = cắt, giữa = nhảy). */
function rocker(cx: number, y: number, wd: number, ht: number, c: { slot: string; on: string; off: string; edge: string; mark?: string }): Shape[] {
  const hh = ht * 0.48;
  const at = (k: St) => (k === 'on' ? y + 2 : k === 'off' ? y + ht - hh - 2 : y + (ht - hh) / 2);
  const col = (k: St) => (k === 'on' ? c.on : k === 'off' ? c.off : ORANGE);
  const out: Shape[] = [rect(cx - wd / 2 - 2, y - 2, wd + 4, ht + 4, { r: 4, fill: c.slot, stroke: c.edge, sw: 1 })];
  (['on', 'off', 'trip'] as St[]).forEach((k) => {
    out.push(
      put(rect(cx - wd / 2, at(k), wd, hh, { r: 3, fill: col(k), stroke: 'rgba(0,0,0,0.55)', sw: 1 }), k),
      put(rect(cx - wd / 2 + 2, at(k) + 1.5, wd - 4, 3, { r: 1.5, fill: 'rgba(255,255,255,0.45)', stroke: 'none' }), k),
    );
  });
  return out;
}
/** Cửa sổ chỉ thị: đỏ = đóng, xanh = cắt, cam = nhảy. */
const win = (cx: number, cy: number, w = 12, h = 5): Shape[] => [
  ...mode('on', rect(cx - w / 2, cy - h / 2, w, h, { r: 1.5, fill: '#e5382e', stroke: '#4a0d0a', sw: 0.8 })),
  ...mode('off', rect(cx - w / 2, cy - h / 2, w, h, { r: 1.5, fill: '#2fa84f', stroke: '#0f3d1c', sw: 0.8 })),
  ...mode('trip', rect(cx - w / 2, cy - h / 2, w, h, { r: 1.5, fill: ORANGE, stroke: '#8a3d00', sw: 0.8 })),
];

/** MCB: trắng (mcb, mcb1/2/4) hoặc đen (mcbk). */
function mcb(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const dark = d.type.startsWith('mcbk');
  const xs = poles(d);
  const body = dark ? '#2a2d33' : '#eceff3';
  const out: Shape[] = [
    ...SH(w, h, body, dark ? '#0b0c0e' : '#9aa1ac', 5),
    rect(0, 0, w, 22, { r: 5, fill: dark ? '#17191d' : '#c3c9d2', stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 5, fill: dark ? '#17191d' : '#c3c9d2', stroke: 'none' }),
    rect(3, 26, w - 6, h - 52, { r: 3, fill: dark ? '#363a42' : '#f9fafb', stroke: dark ? '#0b0c0e' : '#b4bbc6', sw: 0.8 }),
  ];
  const rk = dark
    ? { slot: '#0e0f12', on: '#111318', off: '#4a4f58', edge: '#000' }
    : { slot: '#6b7280', on: '#1f6fe0', off: '#aeb5c0', edge: '#3f4651' };
  xs.forEach((x) => out.push(...rocker(x, h / 2 - 24, dark ? 22 : 16, 46, rk), ...win(x, h / 2 - 32, 10, 4)));
  out.push(text(w / 2, h / 2 + 36, dark ? 'MCB' : `MCB ${xs.length}P C`, { size: 7, weight: 700, fill: dark ? '#d7dbe2' : '#2a2f38' }));
  out.push(...resetTag(w / 2, h / 2 + 47, Math.min(30, w - 6)), ...rings(d));
  return out;
}

/** MCCB: vỏ đúc đen, một tay gạt lớn chung, hai núm chỉnh Ir/Im, nút thử "PUSH TO TRIP". */
function mccb(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const out: Shape[] = [
    ...SH(w, h, '#2c3037', '#0b0c0e'),
    rect(0, 0, w, 24, { r: 6, fill: '#15171b', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#15171b', stroke: 'none' }),
    rect(12, 28, w - 24, 20, { r: 3, fill: '#e9ecf0', stroke: '#9aa1ac', sw: 0.8 }),
    text(cx, 41, 'MCCB 3P  100A', { size: 8, weight: 700, fill: '#1f242c' }),
    rect(cx - 21, 52, 42, 52, { r: 5, fill: '#0e0f12', stroke: '#000', sw: 1 }),
    ...mode('on', rect(cx - 17, 55, 34, 22, { r: 4, fill: '#d43b2f', stroke: '#450d08', sw: 1 }), text(cx, 70, 'I  ON', { size: 8, weight: 700, fill: '#fff' })),
    ...mode('off', rect(cx - 17, 79, 34, 22, { r: 4, fill: '#8a919c', stroke: '#2b2f36', sw: 1 }), text(cx, 94, 'O  OFF', { size: 8, weight: 700, fill: '#1f242c' })),
    ...mode('trip', rect(cx - 17, 67, 34, 22, { r: 4, fill: ORANGE, stroke: '#8a3d00', sw: 1 }), text(cx, 82, 'TRIP', { size: 8, weight: 700, fill: '#fff' })),
    circle(24, 78, 8, { fill: '#d0d4db', stroke: '#6b7280', sw: 1 }), line(24, 78, 29, 72, { stroke: '#1f242c', sw: 2 }),
    circle(w - 24, 78, 8, { fill: '#d0d4db', stroke: '#6b7280', sw: 1 }), line(w - 24, 78, w - 29, 72, { stroke: '#1f242c', sw: 2 }),
    text(24, 94, 'Ir', { size: 6, weight: 700, fill: '#c7ccd5' }), text(w - 24, 94, 'Im', { size: 6, weight: 700, fill: '#c7ccd5' }),
    circle(cx, 114, 5, { fill: '#2b6be0', stroke: '#0f2f73', sw: 1 }),
    text(cx, 128, 'PUSH TO TRIP', { size: 5.5, weight: 700, fill: '#c7ccd5' }),
    ...resetTag(cx, 107, 40),
    ...rings(d),
  ];
  return out;
}

/** ACB: máy cắt không khí, mặt trước đen/bạc, màn hình bộ bảo vệ, nút ON xanh / OFF đỏ, cửa sổ OPEN/CLOSED/TRIP, nút RESET. */
function acb(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [
    ...SH(w, h, '#3a3f47', '#0b0c0e', 7),
    rect(0, 0, w, 24, { r: 7, fill: '#aab1bc', stroke: 'none' }),
    rect(0, h - 40, w, 40, { r: 7, fill: '#aab1bc', stroke: 'none' }),
    rect(10, 28, w - 20, 30, { r: 3, fill: '#0f3b3a', stroke: '#000', sw: 1.2 }),
    text(w / 2, 41, 'Ir 1600 A   Isd 10×', { size: 8, weight: 700, fill: '#7be3c6' }),
    text(w / 2, 53, 'Micrologic  I>  t>', { size: 6.5, fill: '#5fb9a1' }),
    rect(10, 64, 56, 20, { r: 3, fill: '#15171b', stroke: '#000', sw: 1 }),
    ...mode('on', rect(12, 66, 52, 16, { r: 2, fill: '#d43b2f' }), text(38, 78, 'CLOSED', { size: 8, weight: 700, fill: '#fff' })),
    ...mode('off', rect(12, 66, 52, 16, { r: 2, fill: '#2fa84f' }), text(38, 78, 'OPEN', { size: 8, weight: 700, fill: '#fff' })),
    ...mode('trip', rect(12, 66, 52, 16, { r: 2, fill: ORANGE }), text(38, 78, 'TRIPPED', { size: 8, weight: 700, fill: '#fff' })),
    rect(74, 64, 66, 20, { r: 3, fill: '#15171b', stroke: '#000', sw: 1 }),
    rect(76, 66, 62, 16, { r: 2, fill: '#e6c200' }), text(107, 78, 'CHARGED', { size: 8, weight: 700, fill: '#3a2f00' }),
    rect(12, 94, 58, 22, { r: 4, fill: '#2f8f46', stroke: '#0f3d1c', sw: 1.2 }), text(41, 109, 'ON  I', { size: 9, weight: 700, fill: '#fff' }),
    rect(80, 94, 58, 22, { r: 4, fill: '#b82a22', stroke: '#450d08', sw: 1.2 }), text(109, 109, 'OFF  O', { size: 9, weight: 700, fill: '#fff' }),
    ...mode('on', rect(12, 94, 58, 22, { r: 4, fill: 'none', stroke: '#9cf5b0', sw: 2.4 })),
    ...mode('off', rect(80, 94, 58, 22, { r: 4, fill: 'none', stroke: '#ffb4ae', sw: 2.4 })),
    rect(46, 122, 58, 16, { r: 3, fill: '#2b6be0', stroke: '#0f2f73', sw: 1 }), text(75, 133, 'RESET', { size: 8, weight: 700, fill: '#fff' }),
    put(rect(44, 120, 62, 20, { r: 4, fill: 'none', stroke: ORANGE, sw: 3 }), 'trip'),
    text(w / 2, 150, 'AIR CIRCUIT BREAKER', { size: 7, weight: 700, fill: '#27406b' }),
    ...rings(d),
  ];
  return out;
}

/** Tủ điện chính: tủ sơn xám, cửa có khe thoáng, tay xoay đỏ-vàng (dọc = đóng, ngang = cắt, chéo cam = nhảy), đèn pha. */
function panelMain(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const hand = (x2: number, y2: number, c: string): Shape => line(cx, 100, x2, y2, { stroke: c, sw: 12 });
  const out: Shape[] = [
    ...SH(w, h, '#7d8793', '#3b434d', 5),
    rect(10, 22, w - 20, h - 44, { r: 4, fill: '#c9cfd8', stroke: '#5c6672', sw: 1 }),
    ...[0, 1, 2, 3, 4].map((i) => rect(w - 34, 32 + i * 7, 18, 3, { r: 1.5, fill: '#8a93a0', stroke: 'none' })),
    circle(18, 34, 2, { fill: '#6b7380', stroke: 'none' }), circle(18, h - 34, 2, { fill: '#6b7380', stroke: 'none' }),
    ...['L1', 'L2', 'L3', 'N'].flatMap((n, i) => [
      circle(26 + i * 22, 44, 5, { fill: '#3a2f00', stroke: '#111', sw: 1, on: { fill: ['#f6d02f', '#2fb45c', '#e5382e', '#4aa3ff'][i] } }),
      text(26 + i * 22, 62, n, { size: 6, weight: 700, fill: '#1f2937' }),
    ]),
    circle(cx, 100, 30, { fill: '#f2c230', stroke: '#7a5b00', sw: 1.6 }),
    circle(cx, 100, 24, { fill: '#e6ac12', stroke: '#7a5b00', sw: 1 }),
    text(cx, 66, 'ON', { size: 7, weight: 700, fill: '#1f2937' }), text(cx - 42, 103, 'OFF', { size: 7, weight: 700, fill: '#1f2937' }),
    ...mode('on', hand(cx, 78, '#d62b2b'), circle(cx, 100, 7, { fill: '#8f1a1a', stroke: '#000', sw: 1 })),
    ...mode('off', hand(cx - 22, 100, '#6b7280'), circle(cx, 100, 7, { fill: '#2b2f36', stroke: '#000', sw: 1 })),
    ...mode('trip', hand(cx - 16, 84, ORANGE), circle(cx, 100, 7, { fill: '#8a3d00', stroke: '#000', sw: 1 })),
    rect(cx - 36, 138, 72, 14, { r: 3, fill: '#f6f7f9', stroke: '#8a93a0', sw: 0.8 }),
    text(cx, 148, 'MAIN SWITCH 100A', { size: 7, weight: 700, fill: '#1f2937' }),
    ...resetTag(cx, 160, 44),
    text(cx, h - 24, 'TỦ ĐIỆN CHÍNH', { size: 7, weight: 700, fill: '#e9ecef' }),
    ...rings(d),
  ];
  return out;
}

/** RCD (RCCB) trắng-xanh dương và RCBO xám-xanh lá: 1 tay gạt chung, nút TEST vàng, cửa sổ nhảy. */
function rcd(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const bo = d.type === 'rcbo';
  const xs = poles(d);
  const cx = w / 2;
  const out: Shape[] = [
    ...SH(w, h, bo ? '#d3dad6' : '#e6ebf1', bo ? '#6b7a73' : '#9aa1ac', 5),
    rect(0, 0, w, 22, { r: 5, fill: bo ? '#8aa79a' : '#9db4d4', stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 5, fill: bo ? '#8aa79a' : '#9db4d4', stroke: 'none' }),
    rect(4, 26, w - 8, 22, { r: 3, fill: bo ? '#2f7d5a' : '#2f6fe0', stroke: 'none' }),
    text(cx, 40, bo ? 'RCBO 30mA' : 'RCCB 30mA', { size: 7.5, weight: 700, fill: '#fff' }),
    ...rocker(cx, 54, Math.max(20, w - 28), 34, bo ? { slot: '#5a6760', on: '#c9372c', off: '#b9c1bd', edge: '#2d3833' } : { slot: '#5b6b86', on: '#1f4fd0', off: '#c1c8d3', edge: '#2d3a52' }),
    ...win(w - 14, 33, 10, 4),
    circle(18, 97, 7, { fill: '#f0b429', stroke: '#8a5d00', sw: 1 }), text(18, 100, 'T', { size: 8, weight: 700, fill: '#1f242c' }),
    text(cx + 8, 100, bo ? 'C16' : 'A 40A', { size: 7, weight: 700, fill: '#2a2f38' }),
    ...resetTag(cx, 94, Math.min(40, w - 8)), ...rings(d),
  ];
  void xs;
  return out;
}

/** MPCB: vỏ đen, núm xoay lớn (I = đóng, O = cắt, nhảy = chéo cam), nút STOP đỏ / START đen. */
function mpcb(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const kx = 52, ky = h / 2;
  const ptr = (x: number, y: number, c: string): Shape => line(kx, ky, x, y, { stroke: c, sw: 4 });
  return [
    ...SH(w, h, '#262a31', '#0b0c0e'),
    rect(0, 0, w, 24, { r: 6, fill: '#101216', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#101216', stroke: 'none' }),
    rect(10, h - 20, w - 20, 5, { r: 2, fill: '#2f6f3e', stroke: 'none' }),
    circle(kx, ky, 22, { fill: '#e6ac12', stroke: '#7a5b00', sw: 1.4 }),
    circle(kx, ky, 17, { fill: '#15171b', stroke: '#000', sw: 1 }),
    text(kx, ky - 24.5, 'I', { size: 8, weight: 700, fill: '#d7dbe2' }), text(kx - 26, ky + 3, 'O', { size: 8, weight: 700, fill: '#d7dbe2' }),
    ...mode('on', ptr(kx, ky - 14, '#ff5a4d')), ...mode('off', ptr(kx - 14, ky, '#c7ccd5')), ...mode('trip', ptr(kx - 10, ky - 10, ORANGE)),
    rect(82, 34, 24, 22, { r: 3, fill: '#c9372c', stroke: '#450d08', sw: 1.2 }), text(94, 48, 'STOP', { size: 6, weight: 700, fill: '#fff' }),
    rect(82, 60, 24, 22, { r: 3, fill: '#2f8f46', stroke: '#0f3d1c', sw: 1.2 }), text(94, 74, 'START', { size: 5.5, weight: 700, fill: '#fff' }),
    ...win(94, 90, 20, 6),
    ...resetTag(94, 104, 36),
    text(kx, h - 32, 'MPCB', { size: 7, weight: 700, fill: '#d7dbe2' }),
    ...rings(d),
  ];
}

/** Rơ-le nhiệt: vỏ xám nhạt, đầu thân xanh dương đậm, núm chỉnh dòng có thang, STOP đen, RESET xanh (nhảy: nhô lên, cam), cờ đỏ. */
function thermal(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...SH(w, h, '#e9e4d6', '#8f8a7a'),
    rect(0, 0, w, 24, { r: 6, fill: '#27406b', stroke: 'none' }),
    rect(0, h - 24, w, 24, { r: 6, fill: '#27406b', stroke: 'none' }),
    rect(0, 34, 22, 60, { r: 3, fill: '#2e7d46', stroke: '#14391f', sw: 1 }), rect(w - 22, 34, 22, 60, { r: 3, fill: '#d6b80f', stroke: '#6b5a07', sw: 1 }),
    text(11, 100, 'NO', { size: 6.5, weight: 700, fill: '#14391f' }), text(w - 11, 100, 'NC', { size: 6.5, weight: 700, fill: '#6b5a07' }),
    rect(26, 30, w - 52, 72, { r: 4, fill: '#f7f5ee', stroke: '#a8a28f', sw: 1 }),
    circle(52, 58, 17, { fill: '#cfd4db', stroke: '#6b7280', sw: 1 }), circle(52, 58, 13, { fill: '#1f4fd0', stroke: '#0f2f73', sw: 1 }),
    line(52, 58, 60, 49, { stroke: '#fff', sw: 2.6 }),
    text(52, 84, '1.0–1.6 A', { size: 7, weight: 700, fill: '#1f242c' }),
    rect(76, 36, 24, 13, { r: 2, fill: '#2a2d33', stroke: '#0e1013', sw: 1 }), text(88, 45.5, 'STOP', { size: 6, weight: 700, fill: '#e9ecef' }),
    ...mode('on', rect(76, 53, 24, 13, { r: 2, fill: '#2b6be0', stroke: '#0f2f73', sw: 1 }), text(88, 62.5, 'RESET', { size: 6, weight: 700, fill: '#fff' })),
    ...mode('off', rect(76, 53, 24, 13, { r: 2, fill: '#2b6be0', stroke: '#0f2f73', sw: 1 }), text(88, 62.5, 'RESET', { size: 6, weight: 700, fill: '#fff' })),
    put(rect(74, 51, 28, 17, { r: 3, fill: ORANGE, stroke: '#8a3d00', sw: 1.4 }), 'trip'), put(text(88, 62.5, 'RESET', { size: 6, weight: 700, fill: '#fff' }), 'trip'),
    ...mode('on', circle(88, 80, 3.2, { fill: '#2b2e34', stroke: '#111', sw: 1 })), ...mode('off', circle(88, 80, 3.2, { fill: '#2b2e34', stroke: '#111', sw: 1 })),
    put(circle(88, 80, 3.2, { fill: '#ff3b30', stroke: '#7a1712', sw: 1 }), 'trip'),
    text(w / 2, h - 28, 'THERMAL RELAY', { size: 6.5, weight: 700, fill: '#e9ecef' }),
    ...rings(d),
  ];
}

const BREAKER_BASE: Record<string, (d: DeviceDef) => Shape[]> = {
  mcb, mcb1: mcb, mcb2: mcb, mcb4: mcb, mcbk1: mcb, mcbk2: mcb,
  mccb, acb, panel_main: panelMain,
  rcd, rcbo: rcd, rcd1n: rcd, rcd2: rcd, rcd3: rcd,
  mpcb, thermal,
};
/** Dấu "HỎNG" đỏ nghiêng hiện khi tiếp điểm bị hàn vì cắt ngắn mạch vượt khả năng cắt (cờ `fail` do mô phỏng đặt). */
const failStamp = (d: DeviceDef): Shape[] => {
  const { w, h } = d.size2d;
  const cx = w / 2, cy = h / 2;
  const bw = Math.min(w - 6, 74);
  return [
    { ...rect(cx - bw / 2, cy - 9, bw, 18, { r: 3, fill: 'rgba(185,28,28,0.92)', stroke: '#fecaca', sw: 1.2 }), flag: 'fail' },
    { ...text(cx, cy + 4, 'HỎNG', { size: 11, weight: 800, fill: '#fff' }), flag: 'fail' },
  ] as Shape[];
};
export const BREAKER_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = Object.fromEntries(
  Object.entries(BREAKER_BASE).map(([k, f]) => [k, (d: DeviceDef) => [...f(d), ...failStamp(d)]]),
);
void G;
