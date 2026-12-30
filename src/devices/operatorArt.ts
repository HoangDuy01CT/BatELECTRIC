import type { DeviceDef, Move, Shape, Tf } from '../model/types';
import { G } from './gradients';
import { terminal } from './parts2d';
import { shell } from './protectArt';
import { circle, line, rect, text } from './shapes';

/**
 * Hình 2D có chuyển động cho nhóm "Công tắc và nút nhấn".
 * - Nhấn lún, nhả nảy lại: núm nhấn, cần gạt, cần hành trình, bàn đạp.
 * - Xoay mượt: núm chọn, cam switch, tay gạt thuận nghịch, kim đồng hồ hẹn giờ.
 * - Tiếp điểm bên trong: lưỡi tiếp điểm đóng / mở trong "cửa sổ cắt" của từng thiết bị.
 * - Đèn và khoá cơ: quầng sáng khi tác động, cổ vàng khoá của nút dừng khẩn cấp, nút RESET bật lên.
 * Chỉ thay hình: mã chân, vị trí chân và ký hiệu nguyên lý giữ nguyên.
 */

type Pt = [number, number];
const DEG = 180 / Math.PI;
const GOLD = '#f2c230';
const STEEL = '#aeb4bd';
const WIN = '#14171b';
const WIN_EDGE = '#3c424b';
const COND = '#c9ced6';

const mv = (s: Shape, move: Move, btn?: number): Shape => ({ ...s, move, ...(btn ? { btn } : {}) }) as Shape;
const withBtn = (s: Shape, btn?: number): Shape => (btn ? ({ ...s, btn } as Shape) : s);

/** Cực đấu dây. Nhãn chân do lớp PinLabels vẽ phía trên dây nên không vẽ ở đây (tham số giữ để gọi gọn). */
function tl(d: DeviceDef, _ink?: string, _beside?: boolean): Shape[] {
  void _ink;
  void _beside;
  return d.pins.flatMap((p): Shape[] => terminal(p.pos2d.x, p.pos2d.y, 7));
}

/** Cửa sổ cắt tối màu để nhìn thấy tiếp điểm bên trong. */
const win = (x: number, y: number, w: number, h: number): Shape =>
  rect(x, y, w, h, { r: 4, fill: WIN, stroke: WIN_EDGE, sw: 1 });

const dot = (x: number, y: number, r = 2.6): Shape => circle(x, y, r, { fill: '#8d95a1', stroke: '#5b6672', sw: 0.8 });

/**
 * Lưỡi tiếp điểm hai trạng thái. Vẽ ở tư thế ĐÓNG (đầu lưỡi chạm điểm cố định C), trục quay tại P.
 * `closedWhen`: thiết bị tác động ('on') hay nghỉ ('off') thì tiếp điểm đóng. Mở thì xoay `open` độ quanh P.
 */
function blade(P: Pt, C: Pt, closedWhen: 'on' | 'off', o: { open?: number; btn?: number; sw?: number } = {}): Shape[] {
  const open = o.open ?? 26;
  const move: Move = closedWhen === 'on'
    ? { off: { rot: -open }, on: {}, cx: P[0], cy: P[1], ms: 170 }
    : { off: {}, on: { rot: -open }, cx: P[0], cy: P[1], ms: 170 };
  const closedCol = GOLD;
  const base = closedWhen === 'on' ? { stroke: STEEL, on: { stroke: closedCol } } : { stroke: closedCol, on: { stroke: STEEL } };
  return [
    dot(C[0], C[1]),
    mv(line(P[0], P[1], C[0], C[1], { sw: 3.4, ...base }), move, o.btn),
    withBtn(dot(P[0], P[1], 3), o.btn),
  ];
}

/**
 * Lưỡi chuyển mạch: gốc P, vẽ thẳng đứng chiều dài L; mỗi tư thế đích (điểm chạm) cho một góc xoay và độ dài tương ứng.
 * Điểm chạm do `off` (nghỉ), `on` (tác động) hoặc `flags` (vị trí công tắc xoay) quy định.
 */
function xblade(P: Pt, L: number, t: { off?: Pt; on?: Pt; flags?: Record<string, Pt> }, o: { btn?: number; pads?: Pt[] } = {}): Shape[] {
  const tf = (T: Pt): Tf => {
    const dx = T[0] - P[0], dy = T[1] - P[1];
    return { rot: Math.atan2(dy, dx) * DEG - 90, sy: Math.hypot(dx, dy) / L };
  };
  const move: Move = { cx: P[0], cy: P[1], ms: 190 };
  if (t.off) move.off = tf(t.off);
  if (t.on) move.on = tf(t.on);
  if (t.flags) move.flags = Object.fromEntries(Object.entries(t.flags).map(([k, v]) => [k, tf(v)]));
  return [
    ...(o.pads ?? []).map((q) => dot(q[0], q[1])),
    mv(line(P[0], P[1], P[0], P[1] + L, { sw: 3.4, stroke: GOLD }), move, o.btn),
    withBtn(dot(P[0], P[1], 3), o.btn),
  ];
}

const conductor = (x1: number, y1: number, x2: number, y2: number): Shape => line(x1, y1, x2, y2, { sw: 1.8, stroke: COND });

/** Núm nhấn có vành, giếng lún, bóng đổ và quầng sáng khi nhấn; lún sâu `depth` px rồi nảy lại khi nhả. */
function cap(cx: number, cy: number, r: number, grad: string, title: string, o: { btn?: number; depth?: number; glow?: string; ring?: number } = {}): Shape[] {
  const depth = o.depth ?? 4;
  const press: Move = { off: {}, on: { dy: depth, sx: 0.95, sy: 0.95 }, cx, cy, ms: 200 };
  const shadow: Move = { off: {}, on: { dy: -2.5, sx: 0.84, sy: 0.84 }, cx, cy, ms: 200 };
  const ring = o.ring ?? r + 5;
  return [
    circle(cx, cy, ring, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(cx, cy, ring - 4, { fill: '#0e1013' }),
    circle(cx, cy, ring + 2.5, { fill: 'none', stroke: o.glow ?? GOLD, sw: 3, show: 'on' }),
    mv(circle(cx + 1, cy + 4, r, { fill: 'rgba(0,0,0,0.55)' }), shadow, o.btn),
    mv(circle(cx, cy, r, { fill: grad, stroke: 'rgba(0,0,0,0.5)', sw: 1.2, on: { fill: grad } }), press, o.btn),
    mv(circle(cx, cy, r - 3.5, { fill: 'none', stroke: 'rgba(255,255,255,0.22)', sw: 1.2 }), press, o.btn),
    mv(circle(cx - r * 0.32, cy - r * 0.36, r * 0.26, { fill: 'rgba(255,255,255,0.4)' }), { ...press, on: { dy: depth, sx: 0.5, sy: 0.5 } }, o.btn),
    ...(title ? [mv(text(cx, cy + 3, title, { size: Math.min(9, r * 0.38), weight: 700, fill: 'rgba(255,255,255,0.92)' }), press, o.btn)] : []),
  ];
}

const label = (x: number, y: number, s: string, ink = 'rgba(255,255,255,0.6)', size = 6.5): Shape =>
  text(x, y, s, { size, weight: 700, fill: ink });

/* ---------------------------- Nút nhấn đơn START / STOP ---------------------------- */

function pbSingle(d: DeviceDef, grad: string, title: string, nc: boolean): Shape[] {
  return [
    ...shell(90, 110, '#1b1d21', '#050607'),
    rect(4, 4, 82, 102, { r: 5, fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
    ...cap(41, 55, 24, grad, title, { glow: nc ? '#ff6b5f' : '#7dffa8' }),
    win(70, 24, 16, 64),
    conductor(78, 22, 78, 34),
    ...blade([78, 34], [78, 76], nc ? 'off' : 'on', { open: 11 }),
    conductor(78, 76, 78, 90),
    label(78, 99, nc ? 'NC' : 'NO'),
    ...tl(d, 'rgba(255,255,255,0.7)', true),
  ];
}

/* ---------------------------- Công tắc chọn 2 vị trí ---------------------------- */

/** Tay vặn: thân tròn, cần trắng xoay quanh tâm. */
function knobLever(cx: number, cy: number, r: number, move: Move, tip = true): Shape[] {
  return [
    circle(cx, cy, r + 5, { fill: '#cfd4db', stroke: '#8d95a1', sw: 1 }),
    circle(cx, cy, r, { fill: G.black, stroke: '#0e1013', sw: 1.4 }),
    circle(cx, cy, r * 0.72, { fill: '#23262c', stroke: '#3c4048', sw: 1 }),
    mv(rect(cx - 4.5, cy - r - 2, 9, r + 2, { r: 4, fill: '#eef0f3', stroke: '#6b7480', sw: 1 }), move),
    ...(tip ? [mv(circle(cx, cy - r + 3, 2.6, { fill: GOLD, stroke: '#8a6d08', sw: 0.8 }), move)] : []),
    circle(cx, cy, 4.5, { fill: '#8d95a1', stroke: '#5b6672', sw: 1 }),
  ];
}

function selector2(d: DeviceDef): Shape[] {
  const cx = 45, cy = 42;
  const turn: Move = { off: { rot: -42 }, on: { rot: 42 }, cx, cy, ease: 'smooth', ms: 280 };
  return [
    ...shell(90, 110, '#33363d', '#0b0c0e'),
    ...knobLever(cx, cy, 18, turn),
    label(13, 36, '0', '#e9ecef', 10),
    label(77, 36, 'I', '#e9ecef', 10),
    win(8, 66, 74, 26),
    ...xblade([45, 70], 18, { off: [15, 87], on: [75, 87] }, { pads: [[15, 87], [75, 87]] }),
    label(26, 83, 'P0', 'rgba(255,255,255,0.45)', 5.5),
    label(64, 83, 'P1', 'rgba(255,255,255,0.45)', 5.5),
    ...tl(d, 'rgba(255,255,255,0.7)', true),
  ];
}

/* ---------------------------- Công tắc hành trình ---------------------------- */

function limitArt(d: DeviceDef): Shape[] {
  const push: Move = { off: {}, on: { dy: 10 }, ms: 170 };
  return [
    ...shell(90, 110, '#3d4a3a', '#0b0c0e'),
    // cần nhấn có con lăn, lún xuống khi bị vật chạm
    mv(rect(41, 6, 8, 30, { r: 2, fill: '#9aa3ad', stroke: '#5b6672', sw: 1 }), push),
    mv(circle(45, 12, 8, { fill: '#8f949c', stroke: '#5b6672', sw: 1.6, on: { fill: GOLD } }), push),
    mv(circle(45, 12, 2.6, { fill: '#2a2d33' }), push),
    rect(18, 30, 54, 28, { r: 5, fill: '#252b24', stroke: '#5b6672', sw: 1.5 }),
    text(45, 49, 'LS', { size: 11, weight: 700, fill: '#e3e6ea' }),
    win(8, 64, 74, 28),
    ...xblade([45, 69], 16, { off: [15, 87], on: [75, 87] }, { pads: [[15, 87], [75, 87]] }),
    label(26, 83, 'NC', 'rgba(255,255,255,0.45)', 5.5),
    label(64, 83, 'NO', 'rgba(255,255,255,0.45)', 5.5),
    ...tl(d, 'rgba(255,255,255,0.7)', true),
  ];
}

/* ---------------------------- Nút dừng khẩn cấp ---------------------------- */

function estopArt(d: DeviceDef): Shape[] {
  const cx = 75, cy = 60;
  const sink: Move = { off: {}, on: { dy: 5, sx: 0.93, sy: 0.93 }, cx, cy, ms: 240 };
  const shade: Move = { off: {}, on: { dy: -3, sx: 0.8, sy: 0.8 }, cx, cy, ms: 240 };
  const head = (r: number, mm: string): Shape[] => {
    const w = { key: 'diameter', is: [mm] };
    const add = (s: Shape): Shape => ({ ...s, when: w }) as Shape;
    return [
      add(mv(circle(cx + 1, cy + 5, r, { fill: 'rgba(0,0,0,0.5)' }), shade)),
      add(mv(circle(cx, cy, r, { fill: G.red, stroke: '#5a0f0b', sw: 1.4 }), sink)),
      add(mv(circle(cx, cy, r * 0.68, { fill: 'none', stroke: 'rgba(255,255,255,0.22)', sw: 1.4 }), sink)),
      add(mv(circle(cx - r * 0.3, cy - r * 0.36, r * 0.26, { fill: 'rgba(255,255,255,0.45)' }), sink)),
    ];
  };
  return [
    ...shell(150, 120, '#e8c21a', '#6b5606'),
    // cổ vàng, đổi sang viền đỏ nổi khi nút đã bị khoá
    circle(cx, cy, 24, { fill: '#f6d33a', stroke: '#6b5606', sw: 1.4 }),
    circle(cx, cy, 21, { fill: '#17191c' }),
    circle(cx, cy, 26.5, { fill: 'none', stroke: '#e5382e', sw: 3, show: 'on' }),
    ...head(19, '40 mm'),
    ...head(16, '30 mm'),
    ...head(13, '22 mm'),
    text(cx, 100, 'E-STOP', { size: 8, weight: 800, fill: '#1f242c' }),
    { ...text(24, 66, 'XOAY', { size: 7, weight: 800, fill: '#1f242c' }), when: { key: 'release', is: ['Xoay'] } } as Shape,
    { ...text(24, 66, 'KÉO', { size: 7, weight: 800, fill: '#1f242c' }), when: { key: 'release', is: ['Kéo'] } } as Shape,
    text(126, 66, 'KHOÁ', { size: 7, weight: 800, fill: '#b91c1c', show: 'on' }),
    // khối tiếp điểm NC 11-12 (trên) và NO 13-14 (dưới)
    win(44, 17, 62, 20),
    conductor(60, 17, 60, 28),
    conductor(90, 17, 90, 28),
    ...blade([60, 28], [90, 28], 'off', { open: 24 }),
    win(44, 83, 62, 20),
    conductor(60, 92, 60, 102),
    conductor(90, 92, 90, 102),
    ...blade([60, 92], [90, 92], 'on', { open: 24 }),
    label(26, 30, 'NC', 'rgba(0,0,0,0.55)', 6.5),
    label(26, 98, 'NO', 'rgba(0,0,0,0.55)', 6.5),
    ...tl(d, 'rgba(0,0,0,0.65)', true),
  ];
}

/* ---------------------------- Công tắc xoay 3 vị trí / cam / thuận nghịch ---------------------------- */

const rad = (deg: number) => (deg * Math.PI) / 180;

function selector3Art(d: DeviceDef): Shape[] {
  const cx = 85, cy = 60;
  const ang = [-45, 0, 45];
  const turn: Move = { flags: { p0: { rot: -45 }, p1: { rot: 0 }, p2: { rot: 45 } }, off: { rot: 0 }, on: { rot: 0 }, cx, cy, ease: 'smooth', ms: 300 };
  const names = ['I', '0', 'II'];
  return [
    ...shell(150, 120, '#33363d', '#0b0c0e'),
    ...knobLever(cx, cy, 22, turn),
    ...ang.map((a, i) => label(cx + Math.sin(rad(a)) * 38, cy - Math.cos(rad(a)) * 38 + 3, names[i], '#e9ecef', 10)),
    // cửa sổ lưỡi chuyển mạch: COM trên, ba tiếp điểm P1 - P0 - P2 phía dưới
    win(8, 26, 48, 68),
    ...xblade([32, 34], 44, { flags: { p0: [14, 84], p1: [32, 84], p2: [50, 84] }, off: [32, 84], on: [32, 84] }, { pads: [[14, 84], [32, 84], [50, 84]] }),
    label(14, 91, 'P1', 'rgba(255,255,255,0.45)', 5.5),
    label(32, 91, 'P0', 'rgba(255,255,255,0.45)', 5.5),
    label(50, 91, 'P2', 'rgba(255,255,255,0.45)', 5.5),
    ...tl(d, 'rgba(255,255,255,0.7)', true),
  ];
}

/** 7 ô góc cố định (-90..90 độ); số vị trí thật của từng cam được xếp vào các ô này (xem CAM_SLOTS trong engine). */
export const CAM_ANGLES = [-90, -60, -30, 0, 30, 60, 90];
function camArt(d: DeviceDef): Shape[] {
  const cx = 72, cy = 60;
  const flags = Object.fromEntries(CAM_ANGLES.map((a, i) => [`s${i}`, { rot: a } as Tf]));
  const turn: Move = { flags, off: { rot: 0 }, on: { rot: 0 }, cx, cy, ease: 'smooth', ms: 320 };
  return [
    ...shell(150, 120, '#2f3640', '#0b0c0e'),
    rect(8, 22, 134, 76, { r: 5, fill: '#d6a21e', stroke: '#7a5a05', sw: 1 }),
    ...CAM_ANGLES.map((a) => line(cx + Math.sin(rad(a)) * 31, cy - Math.cos(rad(a)) * 31, cx + Math.sin(rad(a)) * 35, cy - Math.cos(rad(a)) * 35, { stroke: '#1f242c', sw: 2 })),
    ...knobLever(cx, cy, 20, turn),
    ...['0', 'I', 'II', 'III', 'IV', 'V'].map((n) => ({ ...text(cx, cy + 40, `VT ${n}`, { size: 8, weight: 700, fill: '#1f242c' }), flag: `lab${n}` }) as Shape),
    { ...text(30, 34, 'ĐẢO PHA', { size: 6.5, weight: 700, fill: '#b91c1c' }), flag: 'rev' } as Shape,
    text(128, 34, 'CAM', { size: 6.5, weight: 700, fill: '#1f242c' }),
    // ba tầng tiếp điểm: đóng khi vị trí hiện tại có tầng đóng
    win(104, 40, 34, 52),
    ...[112, 121, 130].flatMap((x): Shape[] => [conductor(x, 40, x, 46), ...blade([x, 46], [x, 84], 'on', { open: 14 })]),
    ...tl(d, 'rgba(0,0,0,0.7)', true),
  ];
}

function revswArt(d: DeviceDef): Shape[] {
  const cx = 95, cy = 54;
  const turn: Move = { off: { rot: -42 }, on: { rot: 42 }, cx, cy, ease: 'smooth', ms: 300 };
  return [
    rect(0, 0, 190, 140, { r: 6, fill: '#2f5f9e', stroke: '#17346f', sw: 1.6 }),
    rect(0, 0, 190, 140, { r: 6, fill: G.gloss, stroke: 'none' }),
    win(14, 84, 162, 38),
    conductor(45, 18, 45, 122),
    conductor(95, 18, 95, 86),
    conductor(145, 18, 145, 86),
    // L2, L3: thẳng ở vị trí thuận, chéo nhau ở vị trí nghịch (đảo hai pha)
    ...xblade([95, 88], 28, { off: [95, 116], on: [145, 116] }, { pads: [[45, 116], [95, 116], [145, 116]] }),
    ...xblade([145, 88], 28, { off: [145, 116], on: [95, 116] }),
    conductor(95, 116, 95, 122),
    conductor(145, 116, 145, 122),
    ...knobLever(cx, cy, 20, turn),
    label(48, 58, 'F', '#e8ecf2', 11),
    label(142, 58, 'R', '#e8ecf2', 11),
    text(95, 80, 'THUẬN', { size: 7.5, weight: 700, fill: '#7be3a0', show: 'off' }),
    text(95, 80, 'NGHỊCH', { size: 7.5, weight: 700, fill: '#ff9a8f', show: 'on' }),
    ...tl(d, 'rgba(255,255,255,0.75)', true),
  ];
}

/* ---------------------------- Công tắc âm tường ---------------------------- */

const PLATE = '#e9d5c8';
const PLATE_EDGE = '#9c8271';
function plate(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    rect(2, 3, w - 2, h - 2, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, w, h, { r: 7, fill: PLATE, stroke: '#3d434d', sw: 1.6 }),
    rect(0, 0, w, h, { r: 7, fill: G.gloss, stroke: 'none' }),
    rect(4, 4, w - 8, h - 8, { r: 5, fill: 'none', stroke: 'rgba(255,255,255,0.35)', sw: 1 }),
  ];
}

/** Phím bập bênh: nửa trên và nửa dưới nhún ngược nhau quanh trục giữa phím. */
function rocker(): Shape[] {
  const top: Move = { off: {}, on: { sy: 0.7 }, cx: 50, cy: 27, ms: 180 };
  const bot: Move = { off: { sy: 0.7 }, on: {}, cx: 50, cy: 83, ms: 180 };
  return [
    rect(28, 22, 44, 66, { r: 6, fill: '#c9ad9b', stroke: PLATE_EDGE, sw: 1.2 }),
    mv(rect(31, 25, 38, 30, { r: 4, fill: '#f6ece4', stroke: '#bda594', sw: 0.8 }), top),
    mv(rect(31, 55, 38, 30, { r: 4, fill: '#dcc4b4', stroke: '#bda594', sw: 0.8 }), bot),
    line(36, 55, 64, 55, { stroke: 'rgba(0,0,0,0.25)', sw: 1.2 }),
    circle(50, 40, 3, { fill: '#9aa3ad', stroke: 'none', show: 'off' }),
    circle(50, 70, 3, { fill: '#4ade80', stroke: 'none', show: 'on' }),
  ];
}

const WALL_WIN = { x: 14, y: 94, w: 72, h: 38 };
function wallWin(): Shape[] {
  return [win(WALL_WIN.x, WALL_WIN.y, WALL_WIN.w, WALL_WIN.h)];
}

function sw1Art(d: DeviceDef): Shape[] {
  return [
    ...plate(d), ...rocker(), ...wallWin(),
    conductor(50, 100, 50, 106),
    ...blade([50, 106], [50, 126], 'on', { open: 26 }),
    conductor(50, 126, 50, 132),
    ...tl(d),
  ];
}

function sw3Art(d: DeviceDef): Shape[] {
  return [
    ...plate(d), ...rocker(), ...wallWin(),
    ...xblade([50, 100], 20, { off: [24, 124], on: [76, 124] }, { pads: [[24, 124], [76, 124]] }),
    ...tl(d),
  ];
}

function swMidArt(d: DeviceDef): Shape[] {
  return [
    ...plate(d), ...rocker(), ...wallWin(),
    ...xblade([26, 100], 24, { off: [26, 124], on: [74, 124] }, { pads: [[26, 124], [74, 124]] }),
    ...xblade([74, 100], 24, { off: [74, 124], on: [26, 124] }),
    ...tl(d),
  ];
}

/* ---------------------------- Công tắc thẻ từ ---------------------------- */

function keycardArt(d: DeviceDef): Shape[] {
  const slide: Move = { off: { dy: -2 }, on: { dy: 24 }, ms: 320, ease: 'smooth' };
  return [
    ...plate(d),
    win(12, 32, 26, 66),
    conductor(25, 17, 25, 42),
    ...blade([25, 42], [25, 88], 'on', { open: 22 }),
    conductor(25, 88, 25, 103),
    conductor(105, 17, 105, 103),
    // thẻ trượt vào khe: phần dưới bị tấm che khe
    mv(rect(44, 14, 52, 34, { r: 4, fill: '#2c3e8f', stroke: '#1a2660', sw: 1.2 }), slide),
    mv(rect(44, 20, 52, 6, { fill: '#10163a', stroke: 'none' }), slide),
    mv(rect(50, 31, 12, 9, { r: 1.5, fill: GOLD, stroke: '#8a6d08', sw: 0.8 }), slide),
    rect(40, 50, 60, 44, { r: 5, fill: '#d9bfae', stroke: PLATE_EDGE, sw: 1.2 }),
    rect(46, 48, 48, 5, { r: 2, fill: '#2b2f36', stroke: 'none' }),
    circle(70, 76, 4.5, { fill: '#2b2e34', stroke: '#111', sw: 1 }),
    circle(70, 76, 4.5, { fill: '#4ade80', stroke: '#145a2d', sw: 1, show: 'on' }),
    circle(70, 76, 9, { fill: 'rgba(74,222,128,0.35)', show: 'on' }),
    label(70, 90, 'THẺ', 'rgba(0,0,0,0.5)', 7),
    ...tl(d, 'rgba(0,0,0,0.65)', true),
  ];
}

/* ---------------------------- Ổ cắm ---------------------------- */

function outletFace(): Shape[] {
  const slots: Shape[] = [0, 1].flatMap((k) => {
    const y = 50 + k * 46;
    return [
      rect(38, y, 4, 12, { r: 1, fill: '#2b2f36', stroke: 'none' }),
      rect(58, y, 4, 12, { r: 1, fill: '#2b2f36', stroke: 'none' }),
      circle(50, y + 20, 2.4, { fill: '#2b2f36', stroke: 'none' }),
    ];
  });
  return [rect(28, 28, 44, 94, { r: 5, fill: '#f6ece4', stroke: PLATE_EDGE, sw: 1.2 }), ...slots];
}

function socket1Art(d: DeviceDef): Shape[] {
  return [
    ...plate(d), ...outletFace(),
    circle(76, 36, 10, { fill: 'rgba(74,222,128,0.35)', show: 'on' }),
    circle(76, 36, 4.5, { fill: '#2b2e34', stroke: '#111', sw: 1 }),
    circle(76, 36, 4.5, { fill: '#4ade80', stroke: '#145a2d', sw: 1, show: 'on' }),
    ...tl(d, 'rgba(0,0,0,0.65)', false),
  ];
}

function gfciArt(d: DeviceDef): Shape[] {
  const test: Move = { off: {}, on: { dy: 2.2 }, ms: 160 };
  const reset: Move = { off: { dy: 1.5 }, on: { dy: -2.8 }, ms: 260 };
  return [
    ...plate(d), ...outletFace(),
    rect(32, 30, 16, 10, { r: 2, fill: '#1c2760', stroke: 'none' }),
    rect(52, 30, 16, 10, { r: 2, fill: '#7c1a12', stroke: 'none' }),
    mv(rect(33, 31, 14, 8, { r: 1.5, fill: '#2c3e8f', stroke: '#101a50', sw: 0.8 }), test),
    mv(rect(53, 31, 14, 8, { r: 1.5, fill: '#e5382e', stroke: '#7a1410', sw: 0.8 }), reset),
    mv(text(40, 37.4, 'TEST', { size: 4.6, weight: 700, fill: '#fff' }), test),
    mv(text(60, 37.4, 'RESET', { size: 4.2, weight: 700, fill: '#fff' }), reset),
    circle(80, 36, 4.5, { fill: '#2fb45c', stroke: '#145a2d', sw: 1, show: 'off' }),
    circle(80, 36, 4.5, { fill: '#e5382e', stroke: '#7a1410', sw: 1, show: 'on' }),
    circle(80, 36, 9, { fill: 'rgba(229,56,46,0.35)', show: 'on' }),
    // lưỡi cắt L và N: mở khi ổ đã nhảy
    win(20, 124, 60, 11),
    ...blade([24, 128], [76, 128], 'off', { open: 10 }),
    ...tl(d, 'rgba(0,0,0,0.65)', false),
  ];
}

/* ---------------------------- Nút nhấn 2 tiếp điểm (tự phục hồi / tự giữ) ---------------------------- */

function pbPair(d: DeviceDef): Shape[] {
  const grad = d.type.endsWith('_r') ? G.red : G.green;
  const latch = d.type.includes('_lat');
  return [
    ...shell(100, 130, '#1b1d21', '#050607'),
    rect(4, 4, 92, 122, { r: 6, fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
    conductor(25, 17, 25, 90),
    conductor(75, 17, 75, 90),
    ...cap(50, 46, 19, grad, '', { ring: 24, glow: latch ? '#ffd24a' : '#7dffa8' }),
    label(50, 83, latch ? 'LATCHING' : 'MOMENTARY', 'rgba(255,255,255,0.55)', 6),
    win(12, 88, 76, 28),
    ...blade([25, 92], [25, 110], 'off', { open: 28 }),
    ...blade([75, 92], [75, 110], 'on', { open: 28 }),
    conductor(25, 110, 25, 113),
    conductor(75, 110, 75, 113),
    label(38, 106, 'NC', 'rgba(255,255,255,0.4)', 5.5),
    label(62, 106, 'NO', 'rgba(255,255,255,0.4)', 5.5),
    ...tl(d, 'rgba(255,255,255,0.7)', true),
  ];
}

/* ---------------------------- Hộp nút nhấn 2, 3 nút ---------------------------- */

function pbBox(d: DeviceDef): Shape[] {
  const n = d.type === 'pb_box2' ? 2 : 3;
  const { w } = d.size2d;
  const grads = n === 2 ? [G.green, G.red] : [G.green, G.blue, G.red];
  const nc = n === 2 ? [false, true] : [false, false, true];
  const glow = n === 2 ? ['#7dffa8', '#ff6b5f'] : ['#7dffa8', '#7fb4ff', '#ff6b5f'];
  const caps = n === 2 ? ['I', 'O'] : ['I', 'II', 'O'];
  const cx = (k: number) => w / 2 + (k - (n - 1) / 2) * 60;
  const out: Shape[] = [
    ...shell(w, 140, '#1b1d21', '#050607'),
    rect(4, 4, w - 8, 132, { r: 6, fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
  ];
  for (let k = 0; k < n; k++) {
    const x = cx(k), b = k + 1;
    out.push(
      withBtn(conductor(x, 17, x, 94), b),
      ...cap(x, 56, 17, grads[k], caps[k], { btn: b, glow: glow[k], ring: 23, depth: 4 }),
      win(x - 16, 88, 32, 30),
      ...blade([x, 94], [x, 112], nc[k] ? 'off' : 'on', { open: 28, btn: b }),
      conductor(x, 112, x, 122),
      label(x + 10, 109, nc[k] ? 'NC' : 'NO', 'rgba(255,255,255,0.4)', 5.5),
    );
  }
  return [...out, ...tl(d, 'rgba(255,255,255,0.7)', true)];
}

/* ---------------------------- Công tắc hành trình cần gạt / chân ---------------------------- */

function limit2Art(d: DeviceDef): Shape[] {
  const latch = d.type === 'lim_latch';
  const push: Move = { off: {}, on: { dy: 11 }, ms: 190 };
  return [
    rect(40, 4, 20, 8, { r: 2, fill: G.metal, stroke: '#6b7280', sw: 1 }),
    rect(6, 36, 88, 104, { r: 7, fill: '#2f5f9e', stroke: '#17346f', sw: 1.6 }),
    rect(6, 36, 88, 104, { r: 7, fill: G.gloss, stroke: 'none' }),
    // cần nhấn có con lăn, lún xuống khi bị vật tác động rồi nảy lại
    rect(32, 26, 36, 14, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1 }),
    mv(rect(46, 6, 8, 28, { r: 2, fill: '#b9bec6', stroke: '#6b7480', sw: 1 }), push),
    mv(circle(50, 10, 8, { fill: '#8f949c', stroke: '#4b5563', sw: 1.6, on: { fill: GOLD } }), push),
    mv(circle(50, 10, 2.6, { fill: '#2a2d33' }), push),
    text(50, 64, latch ? 'LATCHING' : 'MOMENTARY', { size: 7.5, weight: 700, fill: 'rgba(255,255,255,0.85)' }),
    conductor(25, 17, 25, 96),
    conductor(75, 17, 75, 96),
    win(12, 92, 76, 38),
    ...blade([25, 98], [25, 122], 'off', { open: 26 }),
    ...blade([75, 98], [75, 122], 'on', { open: 26 }),
    conductor(25, 122, 25, 132),
    conductor(75, 122, 75, 132),
    label(40, 118, 'NC', 'rgba(255,255,255,0.45)', 5.5),
    label(60, 118, 'NO', 'rgba(255,255,255,0.45)', 5.5),
    circle(50, 80, 4, { fill: '#2b2e34', stroke: '#111', sw: 1 }),
    circle(50, 80, 4, { fill: GOLD, stroke: '#8a6d08', sw: 1, show: 'on' }),
    ...tl(d, 'rgba(255,255,255,0.75)', true),
  ];
}

function footArt(d: DeviceDef): Shape[] {
  const nc = d.type === 'foot_nc';
  const pedal: Move = { off: {}, on: { rot: 9 }, cx: 22, cy: 74, ms: 220 };
  return [
    rect(2, 3, 148, 127, { r: 14, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, 150, 130, { r: 14, fill: '#c5ccd6', stroke: '#3d434d', sw: 1.6 }),
    rect(0, 0, 150, 130, { r: 14, fill: G.gloss, stroke: 'none' }),
    // nắp chắn chân
    path2('M22 76 L22 52 Q75 30 128 52 L128 76', { fill: '#8d95a1', stroke: '#5b6672', sw: 1.4 }),
    win(48, 22, 54, 38),
    conductor(75, 17, 75, 28),
    ...blade([75, 28], [75, 54], nc ? 'off' : 'on', { open: 26 }),
    label(92, 42, nc ? 'NC' : 'NO', 'rgba(255,255,255,0.5)', 6),
    conductor(75, 54, 75, 112),
    // bàn đạp: bản lề bên trái, đạp thì mặt trước chúi xuống
    mv(rect(20, 76, 110, 34, { r: 8, fill: '#b4bcc8', stroke: '#6b7280', sw: 1.4 }), pedal),
    ...[0, 1, 2, 3, 4].map((k) => mv(line(36 + k * 20, 82, 36 + k * 20, 104, { sw: 6, stroke: 'rgba(255,255,255,0.4)' }), pedal)),
    mv(text(80, 96, `Foot Switch (${nc ? 'NC' : 'NO'})`, { size: 8, weight: 700, fill: '#2b3039' }), pedal),
    circle(22, 74, 4, { fill: '#6b7280', stroke: '#3d434d', sw: 1 }),
    ...tl(d, 'rgba(0,0,0,0.65)', true),
  ];
}
const path2 = (dd: string, o: { fill?: string; stroke?: string; sw?: number }): Shape => ({ t: 'path', d: dd, ...o }) as Shape;

/* ---------------------------- Công tắc hẹn giờ ---------------------------- */

function timeswitchArt(d: DeviceDef): Shape[] {
  const cx = 70, cy = 64;
  const ticks = Array.from({ length: 24 }, (_, i) => {
    const a = (i * 15 * Math.PI) / 180;
    const big = i % 6 === 0;
    return line(cx + Math.sin(a) * (big ? 28 : 31), cy - Math.cos(a) * (big ? 28 : 31), cx + Math.sin(a) * 35, cy - Math.cos(a) * 35, { stroke: '#1b2333', sw: big ? 2 : 1 });
  });
  return [
    rect(2, 3, 138, 167, { r: 8, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, 140, 170, { r: 8, fill: '#c5ccd6', stroke: '#3d434d', sw: 1.6 }),
    rect(0, 0, 140, 170, { r: 8, fill: G.gloss, stroke: 'none' }),
    text(70, 18, 'Time Switch', { size: 10, weight: 700, fill: '#1b2333' }),
    circle(cx, cy, 40, { fill: '#f4f5f7', stroke: '#5b6672', sw: 1.6 }),
    ...ticks,
    text(cx, cy - 18, '24', { size: 7, weight: 700, fill: '#1b2333' }),
    text(cx, cy + 25, '12', { size: 7, weight: 700, fill: '#1b2333' }),
    // kim quay theo đồng hồ mô phỏng, một vòng = một chu kỳ
    { ...line(cx, cy, cx, cy - 31, { stroke: '#c0392b', sw: 2.4 }), rot: { cx, cy, key: '@angle', max: 1, a0: 0, a1: 0 } } as Shape,
    circle(cx, cy, 4, { fill: '#2b2f36', stroke: 'none' }),
    rect(20, 108, 100, 20, { r: 3, fill: '#3b4a45', stroke: '#1b2333', sw: 1 }),
    text(70, 124, 'ON', { size: 13, weight: 700, fill: '#7be3a0', show: 'on' }),
    text(70, 124, 'OFF', { size: 13, weight: 700, fill: '#8aa097', show: 'off' }),
    circle(112, 20, 4, { fill: '#6b2b27', stroke: '#7a1410', sw: 1 }),
    circle(112, 20, 4, { fill: '#e5382e', stroke: '#7a1410', sw: 1, show: 'on' }),
    win(14, 134, 112, 16),
    conductor(10, 153, 10, 142),
    conductor(130, 153, 130, 142),
    ...blade([24, 142], [116, 142], 'on', { open: 7 }),
    conductor(10, 142, 24, 142),
    conductor(116, 142, 130, 142),
    ...tl(d, 'rgba(0,0,0,0.65)', false),
  ];
}

export const OPERATOR_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  pb_start: (d) => pbSingle(d, G.green, 'START', false),
  pb_stop: (d) => pbSingle(d, G.red, 'STOP', true),
  selector: selector2,
  limit: limitArt,
  estop: estopArt,
  selector3: selector3Art,
  cam: camArt,
  revsw: revswArt,
  sw1: sw1Art,
  sw3: sw3Art,
  sw_mid: swMidArt,
  keycard: keycardArt,
  socket1: socket1Art,
  socket_gfci: gfciArt,
  pb_mom_g: pbPair,
  pb_mom_r: pbPair,
  pb_lat_g: pbPair,
  pb_lat_r: pbPair,
  pb_box2: pbBox,
  pb_box3: pbBox,
  lim_latch: limit2Art,
  lim_mom: limit2Art,
  foot_no: footArt,
  foot_nc: footArt,
  timeswitch: timeswitchArt,
};
