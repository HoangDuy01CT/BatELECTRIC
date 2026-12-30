import type { DeviceDef, Move, Shape } from '../model/types';
import { G } from './gradients';
import { failStamp } from './breakerArt';
import { terminal } from './parts2d';
import { circle, line, rect } from './shapes';

/**
 * Hình 2D "giống thật" và có chuyển động cho áp-tô-mát (MCB, MCCB, ACB, MPCB), RCD / RCBO, cầu chì, dao cách ly, tủ điện chính.
 * - Tay gạt đi lên / xuống / dừng ở giữa (nhảy) bằng lò xo; cửa sổ chỉ thị đỏ (đóng) – xanh (cắt) – cam (nhảy).
 * - Cửa sổ tiếp điểm bên trong: lưỡi dao đóng khi thiết bị đóng, hở khi cắt hoặc nhảy.
 * - Cầu chì: cờ đỏ bật lên và dây chảy đứt khi cháy.
 * Chỉ thay hình: mã chân, vị trí chân, logic nhảy giữ nguyên.
 */

const ORANGE = '#f59e0b';
const GOLD = '#f2c230';
const WIN = '#14171b';

const f = (s: Shape, extra: Record<string, unknown>): Shape => ({ ...s, ...extra }) as Shape;
const mv = (s: Shape, m: Move): Shape => ({ ...s, move: m }) as Shape;
const tl = (d: DeviceDef): Shape[] => d.pins.flatMap((p): Shape[] => terminal(p.pos2d.x, p.pos2d.y, 7));
const topXs = (d: DeviceDef): number[] => d.pins.filter((p) => p.pos2d.y < d.size2d.h / 2).map((p) => p.pos2d.x).sort((a, b) => a - b);

const stext = (x: number, y: number, s: string, size = 6, fill = '#2a2f38', weight = 700): Shape =>
  ({ t: 'text', x, y, text: s, size, weight, anchor: 'middle', fill }) as Shape;
const ptext = (x: number, y: number, key: string, pre: string, suf: string, size = 8, fill = '#1f242c'): Shape =>
  ({ t: 'text', x, y, text: '', size, weight: 800, anchor: 'middle', fill, bind: { src: 'param', key, pre, suf } }) as Shape;

function shell(w: number, h: number, fill: string, edge: string, r = 5): Shape[] {
  return [
    rect(2, 3, w - 2, h - 2, { r, fill: 'rgba(0,0,0,0.25)', stroke: 'none' }),
    rect(0, 0, w, h, { r, fill, stroke: edge, sw: 1.6 }),
    rect(0, 0, w, h, { r, fill: G.gloss, stroke: 'none' }),
    rect(1.5, 1.5, 3, h - 3, { r: 1.5, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
  ];
}

/** Cửa sổ chỉ thị: đỏ = đóng, xanh = cắt (hai màu chuyển mượt), cam = nhảy. */
function indicator(cx: number, cy: number, w: number, h: number): Shape[] {
  return [
    rect(cx - w / 2 - 1.2, cy - h / 2 - 1.2, w + 2.4, h + 2.4, { r: 2, fill: WIN, stroke: '#000', sw: 0.8 }),
    rect(cx - w / 2, cy - h / 2, w, h, { r: 1.5, fill: '#2fa84f', stroke: 'none' }),
    f(rect(cx - w / 2, cy - h / 2, w, h, { r: 1.5, fill: '#e5382e', stroke: 'none' }), { show: 'on', fade: 140 }),
    f(rect(cx - w / 2, cy - h / 2, w, h, { r: 1.5, fill: ORANGE, stroke: 'none' }), { flag: 'trip' }),
    rect(cx - w / 2, cy - h / 2, w, h / 2, { r: 1.5, fill: 'rgba(255,255,255,0.25)', stroke: 'none' }),
  ];
}

/** Cửa sổ nhìn thấy tiếp điểm: dao quay quanh chốt trên, đóng khi thiết bị đóng. */
function contactWindow(x: number, y: number, w: number, h: number, cxs: number[], open = 26): Shape[] {
  const out: Shape[] = [rect(x, y, w, h, { r: 3, fill: WIN, stroke: '#3c424b', sw: 1 })];
  for (const cx of cxs) {
    const y1 = y + 3, y2 = y + h - 3;
    out.push(
      circle(cx, y2, 2, { fill: '#8d95a1', stroke: '#5b6672', sw: 0.6 }),
      mv(line(cx, y1, cx, y2, { stroke: '#aeb4bd', sw: 2.6, on: { stroke: GOLD } }), { off: { rot: open }, on: {}, flags: { trip: { rot: open } }, cx, cy: y1, ms: 150, ease: 'spring' }),
      circle(cx, y1, 2.2, { fill: '#8d95a1', stroke: '#5b6672', sw: 0.6 }),
    );
  }
  return out;
}

/** Nhãn RESET màu cam hiện khi thiết bị đã nhảy (đóng lại tay gạt để chạy tiếp). */
const resetPill = (cx: number, cy: number, w = 30): Shape[] => [
  f(rect(cx - w / 2, cy - 6, w, 12, { r: 6, fill: ORANGE, stroke: '#8a3d00', sw: 1 }), { flag: 'trip' }),
  f(stext(cx, cy + 2.6, 'RESET', 6.5, '#fff', 800), { flag: 'trip' }),
];

/** Khối cực đấu dây (hộp đen) ở đầu thiết bị, có rãnh vít. */
function termBlock(x: number, y: number, w: number, h: number, fill = '#2a2d33'): Shape[] {
  return [rect(x, y, w, h, { r: 3, fill, stroke: 'rgba(0,0,0,0.55)', sw: 1 }), rect(x + 1.5, y + 1.5, w - 3, 3, { r: 1.5, fill: 'rgba(255,255,255,0.14)', stroke: 'none' })];
}

/** Tay gạt dùng chung cho các cực: lên = đóng, xuống = cắt, giữa = nhảy. */
function lever(x: number, y: number, w: number, h: number, travel: number, col: string, edge: string): Shape[] {
  const m: Move = { off: { dy: travel }, on: { dy: 0 }, flags: { trip: { dy: travel * 0.5 } }, ms: 160, ease: 'spring' };
  return [
    mv(rect(x, y, w, h, { r: 3, fill: col, stroke: edge, sw: 1 }), m),
    mv(rect(x + 2, y + 2, w - 4, 3, { r: 1.5, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }), m),
    ...[0.4, 0.58, 0.76].map((k) => mv(line(x + 3, y + h * k, x + w - 3, y + h * k, { stroke: 'rgba(0,0,0,0.35)', sw: 1 }), m)),
  ];
}

/* ------------------------------ MCB ------------------------------ */

function mcbArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const dark = d.type.startsWith('mcbk');
  const xs = topXs(d);
  const n = xs.length;
  const pitch = n > 1 ? xs[1] - xs[0] : 30;
  const fill = dark ? '#2a2d33' : '#e9edf1';
  const edge = dark ? '#0b0c0e' : '#9aa1ac';
  const ink = dark ? '#e6e9ee' : '#1f242c';
  const L = xs[0] - pitch / 2 + 2, R = xs[n - 1] + pitch / 2 - 2;
  const slotY = 50, slotH = Math.max(36, h - 96);
  const lw = Math.min(pitch - 6, 22);
  const out: Shape[] = [...shell(w, h, fill, edge)];
  // đường nối giữa các cực
  for (let i = 1; i < n; i++) out.push(line((xs[i - 1] + xs[i]) / 2, 28, (xs[i - 1] + xs[i]) / 2, h - 28, { stroke: dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.18)', sw: 1 }));
  out.push(
    ...termBlock(1, 0, w - 2, 24, dark ? '#15171a' : '#3a3f47'),
    ...termBlock(1, h - 24, w - 2, 24, dark ? '#15171a' : '#3a3f47'),
    // mảnh kẹp ray DIN
    rect(w / 2 - 9, h - 4, 18, 4, { r: 1, fill: '#6b7380', stroke: 'none' }),
    // nhãn dòng định mức
    rect(L, 27, R - L, 19, { r: 2, fill: dark ? '#1b1d21' : '#ffffff', stroke: dark ? '#000' : '#c3c9d2', sw: 0.8 }),
    ptext(w / 2 - 6, 40, 'curve', '', '', 8, ink),
    ptext(w / 2 + 6, 40, 'rating', '', 'A', 8, ink),
    ...resetPill(w / 2, 37, Math.min(30, w - 6)),
    // rãnh tay gạt
    rect(L + 1, slotY, R - L - 2, slotH, { r: 4, fill: dark ? '#0e0f12' : '#9aa3af', stroke: '#2b2f36', sw: 1 }),
  );
  const lx = L + (R - L - (n > 1 ? R - L - 6 : lw)) / 2;
  const lwTot = n > 1 ? R - L - 6 : lw;
  out.push(...lever(lx, slotY + 2, lwTot, 16, slotH - 22, dark ? '#3b3f47' : '#23262b', '#000'));
  out.push(...indicator(w / 2, slotY - 1 + 0.5, Math.min(14, R - L - 6), 3.4));
  out.push(...contactWindow(L + 2, slotY + slotH + 5, R - L - 4, Math.max(12, h - slotY - slotH - 33), xs));
  out.push(...tl(d));
  return out;
}

/* ------------------------------ RCD / RCBO ------------------------------ */

function rcdArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const bo = d.type === 'rcbo';
  const xs = topXs(d);
  const n = xs.length;
  const pitch = n > 1 ? xs[1] - xs[0] : 30;
  const L = xs[0] - pitch / 2 + 2, R = xs[n - 1] + pitch / 2 - 2;
  const tall = h >= 140;
  const slotY = tall ? 54 : 52, slotH = tall ? 34 : 22;
  const out: Shape[] = [
    ...shell(w, h, bo ? '#d6dcd8' : '#e7ecf2', bo ? '#6b7a73' : '#9aa1ac'),
    ...termBlock(1, 0, w - 2, 24, bo ? '#2c3a33' : '#2c3a52'),
    ...termBlock(1, h - 24, w - 2, 24, bo ? '#2c3a33' : '#2c3a52'),
    rect(L, 27, R - L, 22, { r: 2, fill: bo ? '#2f7d5a' : '#2f6fe0', stroke: 'none' }),
    stext(w / 2 - 2, 36, bo ? 'RCBO' : 'RCCB', 6.5, '#fff', 800),
    { ...ptext(w / 2 - 2, 45, 'trip', '', ' mA', 6.5, '#fff') },
    ...(R - L >= 90 ? [ptext(R - 14, 38, 'rating', '', 'A', 7, '#fff')] : []),
    ...resetPill(w / 2, 38, Math.min(40, R - L - 6)),
    rect(L + 1, slotY, R - L - 2, slotH, { r: 4, fill: '#4b5568', stroke: '#000', sw: 1 }),
  ];
  const lw = R - L - 10;
  out.push(...lever(L + 5, slotY + 2, lw, 12, slotH - 16, '#1f2937', '#000'));
  out.push(...indicator(w / 2, slotY - 2, Math.min(16, R - L - 8), 3.4));
  // nút TEST vàng + chữ T
  const ty = tall ? 108 : slotY + slotH + 14;
  out.push(circle(L + 12, ty, 7, { fill: '#f0b429', stroke: '#8a5d00', sw: 1 }), circle(L + 12, ty, 4.2, { fill: 'rgba(255,255,255,0.28)', stroke: 'none' }), stext(L + 12, ty + 2.6, 'T', 7, '#1f242c', 800));
  out.push(...contactWindow(L + 26, ty - 7, R - L - 30, 14, xs));
  out.push(...tl(d));
  return out;
}

/* ------------------------------ Cầu chì ------------------------------ */

function fuseArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const xs = topXs(d);
  const n = xs.length;
  const out: Shape[] = [...shell(w, h, '#d9dde3', '#8d95a1')];
  for (const cx of xs) {
    const hw = 13;
    const holderTop = 26, holderBot = h - 26;
    // chân đế xám đậm + nắp quay (carrier) trắng
    out.push(
      ...termBlock(cx - 14, 0, 28, 24, '#3a3f47'),
      ...termBlock(cx - 14, h - 24, 28, 24, '#3a3f47'),
      rect(cx - hw - 1, holderTop - 2, 2 * hw + 2, holderBot - holderTop + 4, { r: 4, fill: '#9aa3ae', stroke: '#4b5260', sw: 1 }),
    );
    const m: Move = { off: {}, on: {}, flags: { trip: { dy: -3 } }, ms: 220, ease: 'spring' };
    // ruột cầu chì: ống sứ + hai nắp kim loại
    const body: Shape[] = [
      rect(cx - hw, holderTop, 2 * hw, holderBot - holderTop, { r: 4, fill: '#f4f1e8', stroke: '#a8a28f', sw: 1 }),
      rect(cx - hw - 0.5, holderTop, 2 * hw + 1, 9, { r: 3, fill: G.metal, stroke: '#6b7380', sw: 1 }),
      rect(cx - hw - 0.5, holderBot - 9, 2 * hw + 1, 9, { r: 3, fill: G.metal, stroke: '#6b7380', sw: 1 }),
      rect(cx - hw + 3, holderTop + 12, 6, holderBot - holderTop - 24, { r: 3, fill: 'rgba(255,255,255,0.55)', stroke: 'none' }),
    ];
    out.push(...body.map((s) => mv(s, m)));
    // dây chảy: nguyên vẹn / đứt
    out.push(
      f(line(cx, holderTop + 12, cx, holderBot - 12, { stroke: '#b8860b', sw: 1.4 }), { show: 'ok' }),
      f(line(cx, holderTop + 12, cx, (holderTop + holderBot) / 2 - 8, { stroke: '#4a3a14', sw: 1.4 }), { show: 'trip' }),
      f(line(cx, (holderTop + holderBot) / 2 + 8, cx, holderBot - 12, { stroke: '#4a3a14', sw: 1.4 }), { show: 'trip' }),
      f(circle(cx, (holderTop + holderBot) / 2, 7, { fill: 'rgba(40,30,20,0.35)', stroke: 'none' }), { show: 'trip' }),
      // cờ chỉ thị: xám khi tốt, đỏ nhô lên khi cháy
      circle(cx, holderTop + 20, 3, { fill: '#c8ccd3', stroke: '#8d95a1', sw: 0.8 }),
      f(circle(cx, holderTop + 20, 3.4, { fill: '#e11d1d', stroke: '#7a1712', sw: 0.8 }), { show: 'trip' }),
      f(rect(cx - 2, holderTop + 10, 4, 6, { r: 1, fill: '#e11d1d', stroke: 'none' }), { show: 'trip' }),
      ptext(cx, holderTop + (holderBot - holderTop) * 0.62, 'rating', '', 'A', 7.5, '#2a2f38'),
    );
  }
  void n;
  out.push(...tl(d));
  return out;
}

/* ------------------------------ Dao cách ly ------------------------------ */

function isoArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const xs = topXs(d);
  const cx = w / 2;
  const cy = h / 2 + 2;
  const hm: Move = { off: { rot: -90 }, on: { rot: 0 }, cx, cy, ms: 260, ease: 'spring' };
  const out: Shape[] = [
    ...shell(w, h, '#d0d5dc', '#7d8591'),
    ...termBlock(1, 0, w - 2, 24, '#30343b'),
    ...termBlock(1, h - 24, w - 2, 24, '#30343b'),
    rect(5, 28, w - 10, h - 56, { r: 4, fill: '#eef0f3', stroke: '#a3abb7', sw: 1 }),
    stext(cx, 38, 'ISOLATOR', 6.5, '#2a2f38'),
    ptext(cx, 47, 'rating', '', ' A', 7, '#1f242c'),
    // vòng chia độ I – O
    circle(cx, cy, 21, { fill: '#2b2f36', stroke: '#111', sw: 1.4 }),
    circle(cx, cy, 17, { fill: '#e6ac12', stroke: '#7a5b00', sw: 1 }),
    stext(cx, cy - 25, 'I', 7, '#1f2937', 800),
    stext(cx - 27, cy + 2.5, 'O', 7, '#1f2937', 800),
    // tay xoay: dọc = ON, ngang = OFF
    mv(rect(cx - 5, cy - 18, 10, 24, { r: 4, fill: '#d62b2b', stroke: '#6b0f0f', sw: 1 }), hm),
    mv(rect(cx - 2, cy - 15, 4, 8, { r: 2, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }), hm),
    circle(cx, cy, 5, { fill: '#2b2f36', stroke: '#000', sw: 1 }),
    ...contactWindow(8, h - 50, w - 16, 20, xs),
  ];
  out.push(...tl(d));
  return out;
}

/* ------------------------------ MCCB, ACB, MPCB, tủ điện chính ------------------------------ */

function mccbArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...shell(w, h, '#2c3037', '#0b0c0e', 6),
    ...termBlock(1, 0, w - 2, 24, '#15171b'),
    ...termBlock(1, h - 24, w - 2, 24, '#15171b'),
    rect(12, 28, w - 24, 22, { r: 3, fill: '#e9ecf0', stroke: '#9aa1ac', sw: 0.8 }),
    stext(cx - 18, 42, 'MCCB', 7.5, '#1f242c', 800),
    ptext(cx + 18, 42, 'rating', '', ' A', 8, '#1f242c'),
    // rãnh + tay gạt lớn
    rect(cx - 21, 54, 42, 52, { r: 5, fill: '#0e0f12', stroke: '#000', sw: 1 }),
    stext(cx, 63, 'I  ON', 5.5, '#9aa3ad'),
    stext(cx, 102, 'O  OFF', 5.5, '#9aa3ad'),
    ...lever(cx - 15, 66, 30, 18, 14, '#d43b2f', '#450d08'),
    // núm chỉnh Ir / Im
    circle(22, 80, 8, { fill: '#d0d4db', stroke: '#6b7280', sw: 1 }), line(22, 80, 27, 74, { stroke: '#1f242c', sw: 2 }),
    circle(w - 22, 80, 8, { fill: '#d0d4db', stroke: '#6b7280', sw: 1 }), line(w - 22, 80, w - 27, 74, { stroke: '#1f242c', sw: 2 }),
    stext(22, 96, 'Ir', 6, '#c7ccd5'), stext(w - 22, 96, 'Im', 6, '#c7ccd5'),
    ...indicator(cx + 28, 59, 10, 4),
    circle(cx, 118, 5, { fill: '#2b6be0', stroke: '#0f2f73', sw: 1 }),
    ...resetPill(cx, 42, 40),
    stext(cx, 129, 'PUSH TO TRIP', 5, '#c7ccd5'),
    ...tl(d),
  ];
}

function acbArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const press: Move = { off: {}, on: { dy: 1.6 }, ms: 120, ease: 'smooth' };
  const pressOff: Move = { off: { dy: 1.6 }, on: {}, flags: { trip: { dy: 1.6 } }, ms: 120, ease: 'smooth' };
  return [
    ...shell(w, h, '#3a3f47', '#0b0c0e', 7),
    rect(0, 0, w, 24, { r: 7, fill: '#aab1bc', stroke: 'none' }),
    rect(0, h - 40, w, 40, { r: 7, fill: '#aab1bc', stroke: 'none' }),
    rect(10, 28, w - 20, 30, { r: 3, fill: '#0f3b3a', stroke: '#000', sw: 1.2 }),
    ptext(w / 2, 40, 'rating', 'In = ', ' A', 8, '#7be3c6'),
    stext(w / 2, 52, 'Micrologic  L-S-I', 6.5, '#5fb9a1', 400),
    // cửa sổ trạng thái: đóng / mở / nhảy
    rect(10, 64, 56, 20, { r: 3, fill: '#15171b', stroke: '#000', sw: 1 }),
    rect(12, 66, 52, 16, { r: 2, fill: '#2fa84f' }), stext(38, 78, 'OPEN', 8, '#fff', 800),
    f(rect(12, 66, 52, 16, { r: 2, fill: '#d43b2f' }), { show: 'on', fade: 160 }),
    f(stext(38, 78, 'CLOSED', 8, '#fff', 800), { show: 'on', fade: 160 }),
    f(rect(12, 66, 52, 16, { r: 2, fill: ORANGE }), { flag: 'trip' }),
    f(stext(38, 78, 'TRIPPED', 8, '#fff', 800), { flag: 'trip' }),
    rect(74, 64, 66, 20, { r: 3, fill: '#15171b', stroke: '#000', sw: 1 }),
    rect(76, 66, 62, 16, { r: 2, fill: '#e6c200' }), stext(107, 78, 'CHARGED', 8, '#3a2f00', 800),
    // nút ON / OFF lún khi nhấn
    rect(10, 92, 62, 26, { r: 5, fill: '#15171b', stroke: '#000', sw: 1 }),
    rect(78, 92, 62, 26, { r: 5, fill: '#15171b', stroke: '#000', sw: 1 }),
    mv(rect(12, 94, 58, 22, { r: 4, fill: '#2f8f46', stroke: '#0f3d1c', sw: 1.2 }), press),
    mv(stext(41, 109, 'ON  I', 9, '#fff', 800), press),
    mv(rect(80, 94, 58, 22, { r: 4, fill: '#b82a22', stroke: '#450d08', sw: 1.2 }), pressOff),
    mv(stext(109, 109, 'OFF  O', 9, '#fff', 800), pressOff),
    f(rect(12, 94, 58, 22, { r: 4, fill: 'none', stroke: '#9cf5b0', sw: 2.4 }), { show: 'on', fade: 160 }),
    f(rect(80, 94, 58, 22, { r: 4, fill: 'none', stroke: '#ffb4ae', sw: 2.4 }), { show: 'off', fade: 160 }),
    rect(46, 122, 58, 16, { r: 3, fill: '#2b6be0', stroke: '#0f2f73', sw: 1 }), stext(75, 133, 'RESET', 8, '#fff', 800),
    f(rect(44, 120, 62, 20, { r: 4, fill: 'none', stroke: ORANGE, sw: 3 }), { flag: 'trip' }),
    stext(w / 2, 152, 'AIR CIRCUIT BREAKER', 7, '#27406b', 800),
    ...tl(d),
  ];
}

function mpcbArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const kx = 52, ky = h / 2;
  const pm: Move = { off: { rot: -90 }, on: { rot: 0 }, flags: { trip: { rot: -45 } }, cx: kx, cy: ky, ms: 240, ease: 'spring' };
  return [
    ...shell(w, h, '#262a31', '#0b0c0e', 6),
    ...termBlock(1, 0, w - 2, 24, '#101216'),
    ...termBlock(1, h - 24, w - 2, 24, '#101216'),
    rect(10, h - 20, w - 20, 5, { r: 2, fill: '#2f6f3e', stroke: 'none' }),
    circle(kx, ky, 23, { fill: '#e6ac12', stroke: '#7a5b00', sw: 1.4 }),
    circle(kx, ky, 18, { fill: '#15171b', stroke: '#000', sw: 1 }),
    stext(kx, ky - 26, 'I', 8, '#d7dbe2', 800), stext(kx - 28, ky + 3, 'O', 8, '#d7dbe2', 800),
    mv(rect(kx - 3, ky - 17, 6, 19, { r: 3, fill: '#ff5a4d', stroke: '#7a1712', sw: 0.8 }), pm),
    circle(kx, ky, 4, { fill: '#2b2f36', stroke: '#000', sw: 0.8 }),
    rect(82, 34, 24, 22, { r: 3, fill: '#c9372c', stroke: '#450d08', sw: 1.2 }), stext(94, 48, 'STOP', 6, '#fff', 800),
    rect(82, 60, 24, 22, { r: 3, fill: '#2f8f46', stroke: '#0f3d1c', sw: 1.2 }), stext(94, 74, 'START', 5.5, '#fff', 800),
    ...indicator(94, 92, 20, 5),
    stext(kx, h - 32, 'MPCB', 7, '#d7dbe2', 800),
    ...resetPill(94, 104, 36),
    ...tl(d),
  ];
}

function panelArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const hm: Move = { off: { rot: -90 }, on: { rot: 0 }, flags: { trip: { rot: -35 } }, cx, cy: 100, ms: 280, ease: 'spring' };
  return [
    ...shell(w, h, '#7d8793', '#3b434d', 5),
    rect(10, 22, w - 20, h - 44, { r: 4, fill: '#c9cfd8', stroke: '#5c6672', sw: 1 }),
    ...[0, 1, 2, 3, 4].map((i) => rect(w - 34, 32 + i * 7, 18, 3, { r: 1.5, fill: '#8a93a0', stroke: 'none' })),
    ...['L1', 'L2', 'L3', 'N'].flatMap((n, i) => [
      circle(26 + i * 22, 44, 5, { fill: '#3a2f00', stroke: '#111', sw: 1, on: { fill: ['#f6d02f', '#2fb45c', '#e5382e', '#4aa3ff'][i] } }),
      stext(26 + i * 22, 62, n, 6, '#1f2937'),
    ]),
    circle(cx, 100, 31, { fill: '#2b2f36', stroke: '#111', sw: 1.4 }),
    circle(cx, 100, 27, { fill: '#f2c230', stroke: '#7a5b00', sw: 1.2 }),
    stext(cx, 63, 'ON', 7, '#1f2937', 800), stext(cx - 43, 103, 'OFF', 7, '#1f2937', 800),
    mv(rect(cx - 7, 72, 14, 36, { r: 6, fill: '#d62b2b', stroke: '#6b0f0f', sw: 1.2 }), hm),
    mv(rect(cx - 3, 76, 5, 14, { r: 2.5, fill: 'rgba(255,255,255,0.4)', stroke: 'none' }), hm),
    circle(cx, 100, 8, { fill: '#8f1a1a', stroke: '#000', sw: 1 }),
    rect(cx - 36, 138, 72, 14, { r: 3, fill: '#f6f7f9', stroke: '#8a93a0', sw: 0.8 }),
    ptext(cx, 148, 'rating', 'MAIN SWITCH ', 'A', 7, '#1f2937'),
    stext(cx, h - 24, 'TỦ ĐIỆN CHÍNH', 7, '#e9ecef', 800),
    ...resetPill(cx, 125, 44),
    ...indicator(cx, 160, 30, 5),
    ...tl(d),
  ];
}

const wrap = (fn: (d: DeviceDef) => Shape[]) => (d: DeviceDef): Shape[] => [...fn(d), ...failStamp(d)];

export const SWITCH_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  mcb: wrap(mcbArt), mcb1: wrap(mcbArt), mcb2: wrap(mcbArt), mcb4: wrap(mcbArt), mcbk1: wrap(mcbArt), mcbk2: wrap(mcbArt),
  rcd: wrap(rcdArt), rcbo: wrap(rcdArt), rcd1n: wrap(rcdArt), rcd2: wrap(rcdArt), rcd3: wrap(rcdArt),
  fuse: wrap(fuseArt), fuse2: wrap(fuseArt), fuse3: wrap(fuseArt), fuse4: wrap(fuseArt),
  iso3: wrap(isoArt), iso4: wrap(isoArt),
  mccb: wrap(mccbArt), acb: wrap(acbArt), mpcb: wrap(mpcbArt), panel_main: wrap(panelArt),
};

