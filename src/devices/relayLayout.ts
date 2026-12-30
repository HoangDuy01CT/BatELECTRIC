import type { DeviceDef, PinDef, Shape, Side } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { G } from './gradients';

/**
 * Hình 2D và vị trí chân cho rơ le trung gian và rơ le thời gian: mỗi loại một kiểu dáng/màu riêng (không dùng logo hay tên hãng),
 * có chiều sâu (lớp bóng, hốc đầu cực, kính phản sáng, nhãn thông số) và hình trạng thái khi chạy (cuộn hút, tiếp điểm đổi,
 * đèn LED, timer đếm). Chỉ đổi vị trí chân và hình; mã chân, ký hiệu nguyên lý và mô phỏng giữ nguyên.
 * Vòng cực: xanh dương = cuộn dây, cam = chung, xanh lá = thường mở (NO), vàng = thường đóng (NC).
 */
type K = 'coil' | 'c' | 'no' | 'nc';
interface P {
  x: number;
  y: number;
  side: Side;
  k: K;
}
interface Layout {
  w: number;
  h: number;
  pins: Record<string, P>;
  art: (d: DeviceDef, lay: Layout) => Shape[];
}

const DK = '#1f242c';
const LT = '#f1f3f5';
const RING: Record<K, string> = { coil: '#4d7fcb', c: '#e07a2e', no: '#3fae5a', nc: '#e0c43a' };
const tag = (x: number, y: number, s: string, size = 7, fill = DK, weight = 800): Shape => text(x, y, s, { size, weight, fill });
const coilText = (x: number, y: number, fill = '#4a5260', size = 6): Shape =>
  text(x, y, '220 V AC', { size, weight: 700, fill, bind: { src: 'param', key: 'coilVoltage' } });

/** Thân có bóng đổ, lớp bóng phủ, gờ sáng trên và gờ tối dưới. */
function frame(w: number, h: number, body: string, edge: string, r = 7): Shape[] {
  return [
    rect(3, 6, w - 3, h - 3, { r: r + 1, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, w, h, { r, fill: body, stroke: edge, sw: 1.7 }),
    rect(1, 1, w - 2, h - 2, { r, fill: G.gloss, stroke: 'none' }),
    line(9, 2.2, w - 9, 2.2, { stroke: 'rgba(255,255,255,0.7)', sw: 1.2 }),
    line(9, h - 2.2, w - 9, h - 2.2, { stroke: 'rgba(0,0,0,0.35)', sw: 1.2 }),
  ];
}
const pockets = (d: DeviceDef, lay: Layout): Shape[] =>
  d.pins.flatMap((p) => {
    const q = lay.pins[p.id];
    return q ? [rect(q.x - 15, q.y - 15, 30, 30, { r: 6, fill: 'rgba(25,30,40,0.30)', stroke: 'rgba(25,30,40,0.5)', sw: 1 })] : [];
  });
const rings = (d: DeviceDef, lay: Layout): Shape[] =>
  d.pins.flatMap((p) => {
    const q = lay.pins[p.id];
    if (!q) return [];
    return [
      circle(q.x, q.y, 11, { fill: '#f4f5f7', stroke: '#9aa3ad', sw: 1 }),
      circle(q.x, q.y, 8.5, { fill: RING[q.k], stroke: '#4a3010', sw: 1 }),
      circle(q.x, q.y, 4.4, { fill: '#8d95a1', stroke: '#3b414a', sw: 0.8 }),
      line(q.x - 3, q.y - 0.4, q.x + 3, q.y + 0.4, { stroke: '#23272d', sw: 1.4 }),
    ];
  });
/** Kính trong suốt: nền xanh nhạt, lớp bóng và vệt phản sáng chéo. */
const glass = (x: number, y: number, w: number, h: number, tint = 'rgba(190,215,235,0.42)'): Shape[] => [
  rect(x, y, w, h, { r: 8, fill: tint, stroke: '#6f8fa8', sw: 1.2 }),
  rect(x, y, w, h, { r: 8, fill: G.gloss, stroke: 'none' }),
  path(`M${x + 8},${y + 3} L${x + w * 0.55},${y + 3} L${x + w * 0.3},${y + h - 3} L${x + 8},${y + h - 3} Z`, { fill: 'rgba(255,255,255,0.22)', stroke: 'none' }),
];
/** Một bộ tiếp điểm đổi: lưỡi nghiêng sang thường đóng khi nhả, sang thường mở khi hút. */
function contactSet(x: number, y0: number): Shape[] {
  return [
    rect(x - 13, y0 + 40, 8, 8, { r: 1.5, fill: '#4f5b6d', stroke: 'none' }),
    rect(x + 5, y0 + 40, 8, 8, { r: 1.5, fill: '#4f5b6d', stroke: 'none' }),
    circle(x - 9, y0 + 41, 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
    circle(x + 9, y0 + 41, 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
    { ...line(x, y0, x - 9, y0 + 41, { stroke: '#7e8998', sw: 3, on: { stroke: '#e08a1e' } }), move: { off: {}, on: { rot: -25 }, cx: x, cy: y0, ms: 120, ease: 'spring' }, fade: 150 } as Shape,
    circle(x, y0, 3, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.8 }),
  ];
}
/** Cuộn dây quấn đồng: tối khi nhả, sáng viền cam khi hút. */
const coilBlock = (x: number, y: number, w: number, h: number): Shape[] => [
  rect(x, y, w, h, { r: 4, fill: '#b9772f', stroke: '#6b3f12', sw: 1 }),
  ...Array.from({ length: Math.floor(h / 7) }, (_, i) => line(x + 3, y + 5 + i * 7, x + w - 3, y + 5 + i * 7, { stroke: '#e2a560', sw: 1.1 })),
  { ...rect(x, y, w, h, { r: 4, fill: 'none', stroke: 'rgba(255,176,46,0)', sw: 2.2, on: { stroke: '#ffb02e' } }), fade: 250 } as Shape,
];
/** Gắn điều kiện theo cờ trạng thái mô phỏng: chỉ vẽ khi cờ `on` bật và cờ `off` tắt. */
const flagged = (s: Shape, on?: string, off?: string): Shape => ({ ...s, ...(on ? { flag: on } : {}), ...(off ? { noflag: off } : {}) }) as Shape;
const dotLed = (x: number, y: number, on: string, off = '#3a3f47', r = 3.6): Shape[] => [
  { ...circle(x, y, r, { fill: off, stroke: '#6b7380', sw: 0.8, on: { fill: on } }), fade: 250 } as Shape,
];

/* ============================= Rơ le đế 8 / 11 chân ============================= */

function socketRelay(d: DeviceDef, lay: Layout, sets: number[], style: { socket: string; edge: string; inner: string; strip: string; title: string; tint: string }): Shape[] {
  const { w, h } = lay;
  const out: Shape[] = [...frame(w, h, style.socket, style.edge)];
  out.push(rect(0, 0, w, 62, { r: 7, fill: '#d2d6dc', stroke: 'none' }), rect(0, h - 62, w, 62, { r: 7, fill: '#d2d6dc', stroke: 'none' }));
  out.push(rect(0, 56, w, h - 112, { fill: style.socket, stroke: 'none' }), rect(10, 58, w - 20, 3, { r: 1.5, fill: style.strip, stroke: 'none' }));
  out.push(...pockets(d, lay));
  out.push(...glass(12, 66, w - 24, h - 132, style.tint));
  out.push(rect(20, 74, w - 40, h - 148, { r: 4, fill: style.inner, stroke: '#a39a86', sw: 0.8 }));
  out.push(...coilBlock(26, 80, 46, h - 160));
  sets.forEach((x) => out.push(...contactSet(x, 82)));
  out.push(
    rect(26, h - 74, w - 52, 14, { r: 2, fill: '#ffffff', stroke: '#b9ad92', sw: 0.8 }),
    tag(w / 2 - 22, h - 64.5, style.title, 6.5, DK),
    coilText(w / 2 + 30, h - 64.5),
    ...dotLed(w - 26, 74, '#ffb02e'),
  );
  return out;
}

function relay8(): Layout {
  const w = 186, h = 210, xs = [30, 72, 114, 156];
  const t = (id: string, i: number, k: K): [string, P] => [id, { x: xs[i], y: 26, side: 'top', k }];
  const b = (id: string, i: number, k: K): [string, P] => [id, { x: xs[i], y: h - 26, side: 'bottom', k }];
  return {
    w, h,
    pins: Object.fromEntries([t('1', 0, 'c'), t('A1', 1, 'coil'), t('3', 2, 'no'), t('4', 3, 'nc'), b('8', 0, 'c'), b('A2', 1, 'coil'), b('6', 2, 'no'), b('5', 3, 'nc')]),
    art: (d, lay) => socketRelay(d, lay, [112, 152], { socket: '#2b2f36', edge: '#14161a', inner: '#ece6d6', strip: '#4d7fcb', title: 'RELAY 8 PIN 2CO', tint: 'rgba(170,205,235,0.42)' }),
  };
}
function relay11(): Layout {
  const w = 266, h = 210, xs = [28, 70, 112, 154, 196, 238];
  const t = (id: string, i: number, k: K): [string, P] => [id, { x: xs[i], y: 26, side: 'top', k }];
  const b = (id: string, i: number, k: K): [string, P] => [id, { x: xs[i], y: h - 26, side: 'bottom', k }];
  return {
    w, h,
    pins: Object.fromEntries([
      t('1', 0, 'c'), t('A1', 1, 'coil'), t('3', 2, 'no'), t('4', 3, 'nc'), t('5', 4, 'nc'),
      b('11', 0, 'c'), b('A2', 1, 'coil'), b('9', 2, 'no'), b('8', 3, 'nc'), b('7', 4, 'no'), b('6', 5, 'c'),
    ]),
    art: (d, lay) => socketRelay(d, lay, [116, 165, 214], { socket: '#3d4350', edge: '#1f232a', inner: '#f6f3ea', strip: '#e08a1e', title: 'RELAY 11 PIN 3CO', tint: 'rgba(210,215,222,0.5)' }),
  };
}

/* ============================= Rơ le mỏng có LED và nút test ============================= */

function relayLed(): Layout {
  const w = 112, h = 200;
  return {
    w, h,
    pins: {
      A1: { x: 24, y: 24, side: 'top', k: 'coil' },
      COM: { x: 88, y: 24, side: 'top', k: 'c' },
      A2: { x: 20, y: h - 24, side: 'bottom', k: 'coil' },
      NC: { x: 56, y: h - 24, side: 'bottom', k: 'nc' },
      NO: { x: 92, y: h - 24, side: 'bottom', k: 'no' },
    },
    art: (d, lay) => {
      const out: Shape[] = [...frame(w, h, '#dfe3e8', '#8a95a3'), rect(0, 0, w, 56, { r: 7, fill: '#c3c9d1', stroke: 'none' }), rect(0, h - 56, w, 56, { r: 7, fill: '#c3c9d1', stroke: 'none' })];
      out.push(rect(0, 50, w, 6, { fill: '#e08a1e', stroke: 'none' }), ...pockets(d, lay));
      out.push(
        // cửa sổ LED
        rect(36, 66, 40, 26, { r: 4, fill: '#2b2f36', stroke: '#14161a', sw: 1 }),
        circle(56, 79, 7, { fill: '#26452f', stroke: '#14161a', sw: 0.8, on: { fill: '#4ade80' } }),
        { ...circle(56, 79, 11, { fill: 'none', stroke: 'rgba(74,222,128,0)', sw: 1.6, on: { stroke: '#4ade80' } }), fade: 300 } as Shape,
        rect(36, 66, 40, 26, { r: 4, fill: G.gloss, stroke: 'none' }),
        // cần test: nằm trên khi nhả, gạt xuống khi hút
        rect(38, 100, 36, 28, { r: 3, fill: '#aab1bb', stroke: '#6b7380', sw: 1 }),
        { ...rect(42, 104, 28, 8, { r: 2, fill: '#f2c230', stroke: '#8a6a08', sw: 0.9 }), move: { off: {}, on: { dy: 12 }, cx: 56, cy: 108, ms: 140, ease: 'spring' } } as Shape,
        tag(56, 137, 'TEST', 5.5, '#4a5260'),
        // nhãn
        rect(14, 142, w - 28, 12, { r: 2, fill: '#ffffff', stroke: '#9aa3ad', sw: 0.7 }),
        coilText(56, 151, '#4a5260', 5.5),
      );
      return out;
    },
  };
}

/* ============================= Rơ le 2 tiếp điểm đổi (hàng ngang) và rơ le nhỏ 1 tiếp điểm đổi ============================= */

function relay2co(): Layout {
  const w = 210, h = 150;
  return {
    w, h,
    pins: {
      A1: { x: 24, y: 24, side: 'top', k: 'coil' },
      '11': { x: 81, y: 24, side: 'top', k: 'c' },
      '21': { x: 157, y: 24, side: 'top', k: 'c' },
      A2: { x: 24, y: h - 24, side: 'bottom', k: 'coil' },
      '12': { x: 62, y: h - 24, side: 'bottom', k: 'nc' },
      '14': { x: 100, y: h - 24, side: 'bottom', k: 'no' },
      '22': { x: 138, y: h - 24, side: 'bottom', k: 'nc' },
      '24': { x: 176, y: h - 24, side: 'bottom', k: 'no' },
    },
    art: (d, lay) => {
      const out: Shape[] = [...frame(w, h, '#5b7fa6', '#2f4a66'), rect(0, 0, w, 44, { r: 7, fill: '#8fa9c6', stroke: 'none' }), rect(0, h - 44, w, 44, { r: 7, fill: '#8fa9c6', stroke: 'none' })];
      out.push(rect(0, 40, w, 4, { fill: '#2f4a66', stroke: 'none' }), ...pockets(d, lay));
      out.push(
        rect(14, 46, w - 28, h - 92, { r: 4, fill: '#e9eef4', stroke: '#2f4a66', sw: 1 }),
        rect(14, 46, w - 28, h - 92, { r: 4, fill: G.gloss, stroke: 'none' }),
        ...coilBlock(20, 50, 40, h - 100),
        ...contactSet(104, 52),
        ...contactSet(154, 52),
        tag(120, 17, 'RELAY 2CO', 7, '#1f2f42'),
        coilText(120, 28, '#2f4a66', 5.5),
        ...dotLed(w - 22, 54, '#ffb02e'),
      );
      return out;
    },
  };
}

function relaySpdt(): Layout {
  const w = 150, h = 170;
  return {
    w, h,
    pins: {
      A1: { x: 24, y: 24, side: 'top', k: 'coil' },
      COM: { x: 58, y: 24, side: 'top', k: 'c' },
      NO: { x: 92, y: 24, side: 'top', k: 'no' },
      NC: { x: 126, y: 24, side: 'top', k: 'nc' },
      A2: { x: 24, y: h - 24, side: 'bottom', k: 'coil' },
    },
    art: (d, lay) => {
      const out: Shape[] = [...frame(w, h, '#2b2f36', '#14161a'), rect(0, 0, w, 50, { r: 7, fill: '#3a3f47', stroke: 'none' }), ...pockets(d, lay)];
      out.push(...glass(10, 52, w - 20, h - 102, 'rgba(190,215,235,0.4)'));
      out.push(
        rect(18, 60, w - 36, h - 118, { r: 4, fill: '#ece6d6', stroke: '#a39a86', sw: 0.8 }),
        ...coilBlock(22, 64, 36, h - 126),
        ...contactSet(98, 64),
        tag(w / 2, h - 36, 'RELAY 1CO', 7, LT),
        coilText(w / 2, h - 28, '#c9ced6', 5.5),
        ...dotLed(w - 20, 62, '#ffb02e'),
      );
      return out;
    },
  };
}

/* ============================= Rơ le điều khiển mức nước ============================= */

function relayLevel(): Layout {
  const w = 180, h = 210;
  const xs = [22, 56, 90, 124, 158];
  const bx = [36, 90, 144];
  return {
    w, h,
    pins: {
      L: { x: xs[0], y: 24, side: 'top', k: 'coil' },
      N: { x: xs[1], y: 24, side: 'top', k: 'coil' },
      E1: { x: xs[2], y: 24, side: 'top', k: 'no' },
      E2: { x: xs[3], y: 24, side: 'top', k: 'no' },
      E3: { x: xs[4], y: 24, side: 'top', k: 'no' },
      '11': { x: bx[0], y: h - 24, side: 'bottom', k: 'c' },
      '12': { x: bx[1], y: h - 24, side: 'bottom', k: 'nc' },
      '14': { x: bx[2], y: h - 24, side: 'bottom', k: 'no' },
    },
    art: (d, lay) => {
      const out: Shape[] = [...frame(w, h, '#d9b44a', '#8a6a18'), rect(0, 0, w, 56, { r: 7, fill: '#b99532', stroke: 'none' }), rect(0, h - 56, w, 56, { r: 7, fill: '#b99532', stroke: 'none' }), ...pockets(d, lay)];
      const wtr = 'rgba(70,150,235,0.62)';
      out.push(
        rect(14, 62, w - 28, h - 124, { r: 6, fill: '#f6efd8', stroke: '#8a6a18', sw: 1 }),
        // Núm chỉnh độ nhạy (xoay theo thông số "sens").
        circle(50, 120, 20, { fill: '#2b2f36', stroke: '#14161a', sw: 1.4 }),
        circle(50, 120, 15.5, { fill: '#cfd3da', stroke: '#6b7380', sw: 1 }),
        { ...line(50, 120, 50, 107, { stroke: '#1b1d21', sw: 3.2 }), rot: { cx: 50, cy: 120, key: 'sens', max: 100, a0: -135, a1: 135 } } as Shape,
        tag(50, 146, 'ĐỘ NHẠY', 5.5, '#4a5260'),
        ...dotLed(28, 74, '#3a3f47'),
        flagged(circle(28, 74, 3.6, { fill: '#4ade80', stroke: '#6b7380', sw: 0.8 }), 'pwr'),
        ...dotLed(58, 74, '#ff5a3a'),
        tag(28, 83, 'PWR', 5.5, '#4a5260'),
        tag(58, 83, 'OUT', 5.5, '#4a5260'),
        // Bể nước và 3 điện cực: E1 cao, E2 thấp, E3 chung (dài nhất).
        rect(98, 76, 60, 66, { r: 3, fill: 'rgba(230,242,252,0.9)', stroke: '#5a6472', sw: 1.2 }),
        flagged(rect(99.5, 116, 57, 25, { fill: wtr, stroke: 'none' }), 'lv1', 'lv2'),
        flagged(rect(99.5, 96, 57, 45, { fill: wtr, stroke: 'none' }), 'lv2'),
        flagged(line(99.5, 96, 156.5, 96, { stroke: '#2b78c9', sw: 1.4 }), 'lv2'),
        flagged(line(99.5, 116, 156.5, 116, { stroke: '#2b78c9', sw: 1.4 }), 'lv1', 'lv2'),
        line(112, 78, 112, 100, { stroke: '#4a5260', sw: 2 }),
        line(128, 78, 128, 120, { stroke: '#4a5260', sw: 2 }),
        line(144, 78, 144, 136, { stroke: '#4a5260', sw: 2 }),
        circle(112, 100, 2.6, { fill: '#8d95a1', stroke: '#3b414a', sw: 0.6 }),
        circle(128, 120, 2.6, { fill: '#8d95a1', stroke: '#3b414a', sw: 0.6 }),
        flagged(circle(112, 100, 3.4, { fill: '#f5c518', stroke: '#8a6a18', sw: 0.8 }), 'hi'),
        flagged(circle(128, 120, 3.4, { fill: '#f5c518', stroke: '#8a6a18', sw: 0.8 }), 'lo'),
        tag(112, 73, 'E1', 5.5, '#4a5260'),
        tag(128, 73, 'E2', 5.5, '#4a5260'),
        tag(144, 73, 'E3', 5.5, '#4a5260'),
        tag(128, 147, 'bấm: đổi mức nước', 5, '#6b7380', 700),
        // lưỡi tiếp điểm đổi: chân chung 11 -> NC 12 khi nhả, kéo sang NO 14 khi rơ le tác động
        rect(30, 160, 120, 12, { r: 5, fill: '#5e4b14', stroke: '#8a6a18', sw: 0.8 }),
        circle(bx[1], 166, 2.4, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
        circle(bx[2], 166, 2.4, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
        { ...line(bx[0], 166, bx[1] - 3, 166, { stroke: '#d8dce2', sw: 3, on: { stroke: '#e08a1e' } }), move: { off: {}, on: { sx: (bx[2] - bx[0] - 3) / (bx[1] - bx[0] - 3) }, cx: bx[0], cy: 166, ms: 130, ease: 'spring' }, fade: 150 } as Shape,
        circle(bx[0], 166, 2.8, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.8 }),
        // Mức nước hiện tại.
        flagged(tag(40, 98, 'NƯỚC CẠN', 7.5, '#7a1f1f'), undefined, 'lv1'),
        flagged(tag(40, 98, 'NƯỚC GIỮA', 7.5, '#8a5a00'), 'lv1', 'lv2'),
        flagged(tag(40, 98, 'NƯỚC ĐẦY', 7.5, '#14508f'), 'lv2'),
      );
      return out;
    },
  };
}

/* ============================= Rơ le thời gian ============================= */

const SCALES: [number, string, string][] = [
  [1, '1 s', '0.5'],
  [10, '10 s', '5'],
  [60, '60 s', '30'],
  [600, '10 m', '300'],
];

/** Đèn nguồn: sáng khi có điện cuộn, nhấp nháy khi đang đếm; đèn ra: sáng khi tiếp điểm đã đổi. */
function timerLeds(x1: number, x2: number, y: number, lab: boolean): Shape[] {
  const out: Shape[] = [
    ...dotLed(x1, y, '#4ade80', '#26452f'),
    flagged(circle(x1, y, 3.6, { fill: '#4ade80', stroke: '#14161a', sw: 0.6 }), 'pwr', 'cnt'),
    { ...flagged(circle(x1, y, 3.6, { fill: '#4ade80', stroke: '#14161a', sw: 0.6 }), 'cnt'), cls: 'blink' } as Shape,
    ...dotLed(x2, y, '#ff5a3a', '#4a2a22'),
  ];
  if (lab) out.push(text(x1, y + 10, 'PWR', { size: 5.5, weight: 700, fill: LT }), text(x2, y + 10, 'OUT', { size: 5.5, weight: 700, fill: LT }));
  return out;
}

function timerDial(accent: string, bodyC: string): Layout['art'] {
  return (d, lay) => {
    const { w, h } = lay;
    const out: Shape[] = [...frame(w, h, bodyC, '#14161a'), rect(0, 0, w, 52, { r: 7, fill: '#2a2e35', stroke: 'none' }), rect(0, h - 52, w, 52, { r: 7, fill: '#2a2e35', stroke: 'none' })];
    out.push(rect(0, 50, w, 4, { fill: accent, stroke: 'none' }), ...pockets(d, lay));
    // mặt trước
    out.push(rect(10, 58, w - 20, 100, { r: 5, fill: '#e7eaee', stroke: '#8d95a1', sw: 1 }));
    const cx = 62, cy = 108;
    // vạch chia 11 điểm từ -135° đến 135°
    for (let i = 0; i <= 10; i++) {
      const a = ((-135 + 27 * i) * Math.PI) / 180;
      out.push(line(cx + Math.sin(a) * 28, cy - Math.cos(a) * 28, cx + Math.sin(a) * 33, cy - Math.cos(a) * 33, { stroke: '#4a5260', sw: i % 5 === 0 ? 1.6 : 0.9 }));
    }
    out.push(circle(cx, cy, 25, { fill: '#2b2f36', stroke: '#14161a', sw: 1.4 }), circle(cx, cy, 20, { fill: '#cfd3da', stroke: '#6b7380', sw: 1 }), circle(cx, cy, 20, { fill: G.gloss, stroke: 'none' }));
    // theo thang: kim chỉ, số thang và vị trí công tắc chọn thang
    SCALES.forEach(([S, , mid], i) => {
      const gte = i === 0 ? 0 : SCALES[i - 1][0] + 1e-9;
      const lt = i === SCALES.length - 1 ? undefined : S + 1e-9;
      const when = { key: 'delay', gte, lt };
      const g = (s: Shape): Shape => ({ ...s, when }) as Shape;
      out.push(
        g({ ...line(cx, cy - 4, cx, cy - 19, { stroke: '#1b1d21', sw: 3.4 }), rot: { cx, cy, key: 'delay', max: S, a0: -135, a1: 135 } } as Shape),
        g(text(cx - 30, cy + 33, '0', { size: 6, weight: 700, fill: DK })),
        g(text(cx, cy - 37, mid, { size: 6, weight: 700, fill: DK })),
        g(text(cx + 30, cy + 33, String(S), { size: 6, weight: 700, fill: DK })),
        g(circle(133, 92 + i * 15, 5, { fill: accent, stroke: DK, sw: 1 })),
      );
    });
    SCALES.forEach(([, lab], i) => out.push(circle(133, 92 + i * 15, 2, { fill: '#8d95a1', stroke: 'none' }), text(142, 94.5 + i * 15, lab, { size: 5.5, weight: 700, fill: DK, anchor: 'start' })));
    // kim đếm đỏ chạy theo thời gian đã trôi (góc do mô phỏng cấp), quay êm
    out.push({ ...line(cx, cy + 3, cx, cy - 31, { stroke: '#e5382e', sw: 1.4 }), rot: { cx, cy, key: '@angle', max: 1, a0: 0, a1: 0 } } as Shape, circle(cx, cy, 2.6, { fill: '#e5382e', stroke: '#7a1712', sw: 0.6 }));
    out.push(tag(140, 82, 'THANG', 5.5, '#4a5260'));
    out.push(...timerLeds(112, 138, 66, false), text(112, 75, 'PWR', { size: 5, weight: 700, fill: '#4a5260' }), text(138, 75, 'OUT', { size: 5, weight: 700, fill: '#4a5260' }));
    out.push(
      text(w / 2, 147, 'ON-delay', { size: 7, weight: 800, fill: DK, bind: { src: 'param', key: 'mode' } }),
    );
    out.push(text(w / 2, 155, 'T = 5 s', { size: 6, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'delay', pre: 'T = ', suf: ' s' } }));
    return out;
  };
}


/** Timer đôi: hai núm T1 / T2 (0-60 s), đèn PWR nháy khi đang chạy, đèn OUT sáng theo pha T1, chữ cho biết tiếp điểm đang đóng. */
function timerTwin(): Layout['art'] {
  return (d, lay) => {
    const { w, h } = lay;
    const out: Shape[] = [...frame(w, h, '#4a2f45', '#14161a'), rect(0, 0, w, 52, { r: 7, fill: '#2a2e35', stroke: 'none' }), rect(0, h - 52, w, 52, { r: 7, fill: '#2a2e35', stroke: 'none' })];
    out.push(rect(0, 50, w, 4, { fill: '#e11d8f', stroke: 'none' }), ...pockets(d, lay));
    out.push(rect(10, 58, w - 20, 100, { r: 5, fill: '#e7eaee', stroke: '#8d95a1', sw: 1 }));
    const knob = (cx: number, key: string, name: string): Shape[] => {
      const cy = 100;
      const o: Shape[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = ((-135 + 27 * i) * Math.PI) / 180;
        o.push(line(cx + Math.sin(a) * 25, cy - Math.cos(a) * 25, cx + Math.sin(a) * 29, cy - Math.cos(a) * 29, { stroke: '#4a5260', sw: i % 5 === 0 ? 1.5 : 0.8 }));
      }
      o.push(
        circle(cx, cy, 22, { fill: '#2b2f36', stroke: '#14161a', sw: 1.3 }),
        circle(cx, cy, 17, { fill: '#cfd3da', stroke: '#6b7380', sw: 1 }),
        circle(cx, cy, 17, { fill: G.gloss, stroke: 'none' }),
        { ...line(cx, cy - 3, cx, cy - 16, { stroke: '#1b1d21', sw: 3.2 }), rot: { cx, cy, key, max: 60, a0: -135, a1: 135 } } as Shape,
        text(cx - 25, cy + 30, '0', { size: 5.5, weight: 700, fill: DK }),
        text(cx + 25, cy + 30, '60', { size: 5.5, weight: 700, fill: DK }),
        text(cx, cy - 33, name, { size: 8, weight: 800, fill: '#c0187a' }),
        text(cx, cy + 38, `${name} = 1 s`, { size: 6, weight: 700, fill: '#4a5260', bind: { src: 'param', key, pre: `${name} = `, suf: ' s' } }),
      );
      return o;
    };
    out.push(...knob(45, 't1', 'T1'), ...knob(125, 't2', 'T2'));
    // đồng hồ pha nhỏ ở giữa: kim đỏ chạy hết pha hiện tại (T1 hoặc T2) theo thời gian mô phỏng
    out.push(
      circle(85, 100, 13, { fill: '#f4f5f7', stroke: '#6b7380', sw: 1 }),
      { ...line(85, 102, 85, 90, { stroke: '#e5382e', sw: 1.5 }), rot: { cx: 85, cy: 100, key: '@angle', max: 1, a0: 0, a1: 0 } } as Shape,
      circle(85, 100, 2, { fill: '#e5382e', stroke: 'none' }),
      text(85, 124, 'PHA', { size: 4.5, weight: 700, fill: '#4a5260' }),
    );
    out.push(
      ...timerLeds(60, 110, 70, false),
      text(60, 80, 'PWR', { size: 5, weight: 700, fill: '#4a5260' }),
      text(110, 80, 'OUT', { size: 5, weight: 700, fill: '#4a5260' }),
      flagged(text(w / 2, 150, '15-18', { size: 7, weight: 800, fill: '#15803d' }), 'on'),
      flagged(text(w / 2, 150, '15-16', { size: 7, weight: 800, fill: '#a16207' }), undefined, 'on'),
      text(w / 2, 170, 'TWIN TIMER', { size: 7, weight: 800, fill: LT }),
    );
    return out;
  };
}

function timerDigital(accent: string, bodyC: string): Layout['art'] {
  return (d, lay) => {
    const { w, h } = lay;
    const out: Shape[] = [...frame(w, h, bodyC, '#14161a'), rect(0, 0, w, 52, { r: 7, fill: '#23272d', stroke: 'none' }), rect(0, h - 52, w, 52, { r: 7, fill: '#23272d', stroke: 'none' })];
    out.push(rect(0, 50, w, 4, { fill: accent, stroke: 'none' }), ...pockets(d, lay));
    out.push(
      rect(14, 60, w - 28, 92, { r: 5, fill: '#2b2f36', stroke: '#14161a', sw: 1 }),
      rect(20, 66, w - 40, 44, { r: 3, fill: '#0d1210', stroke: '#565d68', sw: 1 }),
      // dừng/xong: hiện thời gian đặt; đang đếm: hiện thời gian còn lại
      flagged(text(w / 2 - 6, 99, '5.0', { size: 28, weight: 800, fill: '#7a3326', bind: { src: 'param', key: 'delay', dec: 1 } }), undefined, 'cnt'),
      flagged(text(w / 2 - 6, 99, '0.0', { size: 28, weight: 800, fill: '#ff5a3a', bind: { src: 'readout' } }), 'cnt'),
      text(w - 30, 99, 's', { size: 10, weight: 700, fill: '#ff5a3a' }),
      rect(20, 66, w - 40, 44, { r: 3, fill: G.gloss, stroke: 'none' }),
      ...Array.from({ length: 10 }, (_, i) => flagged({ ...rect(22 + i * ((w - 44) / 10), 104, (w - 44) / 10 - 2, 3, { r: 1, fill: '#ff5a3a' }), fade: 200 } as Shape, 'cnt')),
    );
    out.push(
      rect(22, 116, 34, 12, { r: 2.5, fill: '#6b7380', stroke: '#14161a', sw: 0.9 }), tag(39, 124.8, 'SET', 6, LT),
      rect(68, 116, 34, 12, { r: 2.5, fill: '#6b7380', stroke: '#14161a', sw: 0.9 }), tag(85, 125.4, '▲', 6.5, LT),
      rect(114, 116, 34, 12, { r: 2.5, fill: '#6b7380', stroke: '#14161a', sw: 0.9 }), tag(131, 125.4, '▼', 6.5, LT),
      ...timerLeds(34, 100, 138, false),
      text(44, 141, 'PWR', { size: 5.5, weight: 700, fill: LT, anchor: 'start' }),
      text(110, 141, 'OUT', { size: 5.5, weight: 700, fill: LT, anchor: 'start' }),
      text(w / 2, 150, 'ON-delay', { size: 6.5, weight: 800, fill: LT, bind: { src: 'param', key: 'mode' } }),
    );
    return out;
  };
}

function timerLayout(multi: boolean, art: Layout['art']): Layout {
  const w = 170, h = 210;
  const pins: Record<string, P> = multi
    ? {
        A1: { x: 46, y: 24, side: 'top', k: 'coil' },
        A2: { x: 124, y: 24, side: 'top', k: 'coil' },
        '15': { x: 30, y: h - 24, side: 'bottom', k: 'c' },
        '16': { x: 85, y: h - 24, side: 'bottom', k: 'nc' },
        '18': { x: 140, y: h - 24, side: 'bottom', k: 'no' },
      }
    : {
        A1: { x: 46, y: 24, side: 'top', k: 'coil' },
        '15': { x: 124, y: 24, side: 'top', k: 'c' },
        A2: { x: 30, y: h - 24, side: 'bottom', k: 'coil' },
        '16': { x: 85, y: h - 24, side: 'bottom', k: 'nc' },
        '18': { x: 140, y: h - 24, side: 'bottom', k: 'no' },
      };
  return { w, h, pins, art };
}

/* ============================= Danh mục và áp dụng ============================= */

const LAYOUTS: Record<string, () => Layout> = {
  relay: relay2co,
  relay_spdt: relaySpdt,
  relay_8: relay8,
  relay_11: relay11,
  relay_led: relayLed,
  relay_level: relayLevel,
  timer: () => timerLayout(false, timerDial('#4d7fcb', '#3b414b')),
  timer_multi: () => timerLayout(true, timerDial('#8b5cf6', '#3b3550')),
  timer_twin: () => timerLayout(true, timerTwin()),
  timer_dial_on: () => timerLayout(false, timerDial('#2ea55b', '#2f4a3a')),
  timer_dial_off: () => timerLayout(false, timerDial('#e08a1e', '#4d3b26')),
  timer_dig_on: () => timerLayout(false, timerDigital('#2f6fe0', '#2c3a52')),
  timer_dig_off: () => timerLayout(false, timerDigital('#e08a1e', '#4a3a52')),
};

export const isRelayLayoutType = (type: string): boolean => type in LAYOUTS;

/** Áp bố cục lên định nghĩa thiết bị: đổi kích thước hình, vị trí/cạnh chân 2D và hình vẽ (nhãn chân giữ nguyên). */
export function applyRelayLayout(d: DeviceDef): DeviceDef {
  const make = LAYOUTS[d.type];
  if (!make) return d;
  const lay = make();
  const pins: PinDef[] = d.pins.map((p) => {
    const q = lay.pins[p.id];
    return q ? { ...p, pos2d: { x: q.x, y: q.y }, side: q.side } : p;
  });
  const next: DeviceDef = { ...d, size2d: { w: lay.w, h: lay.h }, pins };
  const art = lay.art(next, lay);
  return { ...next, shapes2d: [...art, ...rings(next, lay)] };
}
