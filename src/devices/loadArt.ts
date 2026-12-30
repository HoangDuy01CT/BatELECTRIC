import type { DeviceDef, Shape } from '../model/types';
import { G } from './gradients';
import { terminal } from './parts2d';
import { circle, line, path, rect } from './shapes';

/**
 * Hình 2D "giống thật" cho nhóm Tải điện: đèn báo, bóng đèn, đèn ống, còi và các loại động cơ.
 * Chuyển động: quạt/quả lệch tâm quay có quán tính (tăng tốc, chạy đà), đèn sáng và tắt dần,
 * đèn ống chớp lúc khởi động, còi rung và phát sóng âm. Chỉ thay hình: mã chân, vị trí chân giữ nguyên.
 */

const FADE = 450;

const f = (s: Shape, extra: Record<string, unknown>): Shape => ({ ...s, ...extra }) as Shape;
const tl = (d: DeviceDef): Shape[] => d.pins.flatMap((p): Shape[] => terminal(p.pos2d.x, p.pos2d.y, 7));

/** Chữ lấy theo thông số thiết bị (công suất, điện áp...). */
const ptext = (x: number, y: number, key: string, pre: string, suf: string, size = 6.5, fill = '#2a2f36', dec?: number): Shape =>
  ({ t: 'text', x, y, text: '', size, weight: 700, anchor: 'middle', fill, bind: { src: 'param', key, pre, suf, dec } }) as Shape;
const stext = (x: number, y: number, s: string, size = 6, fill = '#2a2f36', weight = 700): Shape =>
  ({ t: 'text', x, y, text: s, size, weight, anchor: 'middle', fill }) as Shape;

/* ------------------------------ Đèn báo ------------------------------ */

function pilotArt(d: DeviceDef, c: { off: string; on: string; hot: string; glow: string; ring: string }): Shape[] {
  const cx = 45, cy = 55;
  const rays = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    return f(line(cx + Math.cos(a) * 33, cy + Math.sin(a) * 33, cx + Math.cos(a) * 41, cy + Math.sin(a) * 41, { stroke: c.on, sw: 2 }), { show: 'on', fade: FADE });
  });
  return [
    // dây dẫn tới mặt sau
    line(45, 10, 45, 30, { stroke: '#c9ced6', sw: 2.2 }),
    line(45, 80, 45, 100, { stroke: '#c9ced6', sw: 2.2 }),
    // bóng đổ + mặt tủ
    rect(12, 24, 68, 68, { r: 10, fill: 'rgba(0,0,0,0.25)', stroke: 'none' }),
    rect(10, 22, 70, 68, { r: 10, fill: '#2b2f36', stroke: '#101215', sw: 1.4 }),
    rect(12, 24, 66, 64, { r: 8, fill: G.gloss, stroke: 'none' }),
    // vòng nhôm (bezel) + đế đen
    circle(cx, cy, 29, { fill: G.metal, stroke: '#6b7380', sw: 1.2 }),
    circle(cx, cy, 25, { fill: '#15171a', stroke: '#050607', sw: 1 }),
    // quầng sáng khi có điện
    f(circle(cx, cy, 40, { fill: c.glow, stroke: 'none' }), { show: 'on', fade: FADE }),
    ...rays,
    // thấu kính: tối khi tắt, sáng dần khi có điện
    circle(cx, cy, 21, { fill: c.off, stroke: '#0b0c0e', sw: 1, on: { fill: c.on } }),
    f(circle(cx, cy, 21, { fill: c.on, stroke: 'none' }), { show: 'on', fade: FADE }),
    f(circle(cx, cy, 12, { fill: c.hot, stroke: 'none', on: { fill: c.hot } }), { show: 'on', fade: FADE }),
    // vân thấu kính + điểm phản chiếu
    circle(cx, cy, 21, { fill: 'none', stroke: 'rgba(255,255,255,0.18)', sw: 1 }),
    circle(cx, cy, 14, { fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
    path(`M${cx - 15} ${cy - 8} Q${cx - 6} ${cy - 20} ${cx + 8} ${cy - 17}`, { fill: 'none', stroke: 'rgba(255,255,255,0.75)', sw: 2.4 }),
    circle(cx + 9, cy + 9, 3, { fill: 'rgba(255,255,255,0.22)', stroke: 'none' }),
    ...tl(d),
  ];
}

const PILOT = {
  lamp: { off: '#3b4a3d', on: '#9cff9c', hot: 'rgba(255,255,255,0.9)', glow: 'rgba(130,255,130,0.35)', ring: '#6dff9a' },
  lamp_green: { off: '#1d5a33', on: '#4ff08a', hot: 'rgba(230,255,235,0.95)', glow: 'rgba(74,222,128,0.4)', ring: '#6dff9a' },
  lamp_red: { off: '#6b1c17', on: '#ff5a4c', hot: 'rgba(255,225,220,0.95)', glow: 'rgba(255,90,76,0.4)', ring: '#ff6b5e' },
  lamp_yellow: { off: '#7a5d0e', on: '#ffd83a', hot: 'rgba(255,250,215,0.95)', glow: 'rgba(255,214,64,0.45)', ring: '#ffe45e' },
};

/* ------------------------------ Bóng đèn, đèn ống ------------------------------ */

function bulbArt(d: DeviceDef): Shape[] {
  const cx = 45;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return f(line(cx + Math.cos(a) * 38, 50 + Math.sin(a) * 38, cx + Math.cos(a) * 52, 50 + Math.sin(a) * 52, { stroke: 'rgba(255,225,120,0.7)', sw: 2 }), { show: 'on', fade: 700 });
  });
  return [
    line(45, 10, 45, 84, { stroke: '#c9ced6', sw: 1.6 }),
    f(circle(cx, 50, 62, { fill: 'rgba(255,214,90,0.10)', stroke: 'none' }), { show: 'on', fade: 700 }),
    f(circle(cx, 50, 46, { fill: 'rgba(255,214,90,0.22)', stroke: 'none' }), { show: 'on', fade: 700 }),
    ...rays,
    // kính: cổ + bầu
    path('M36 86 Q36 74 27 62 Q16 50 18 36 Q22 14 45 14 Q68 14 72 36 Q74 50 63 62 Q54 74 54 86 Z', { fill: 'rgba(214,230,242,0.38)', stroke: '#8f9ba8', sw: 1.4, on: { fill: 'rgba(255,240,170,0.7)', stroke: '#e0a800' }, fade: 700 } as never),
    f(path('M36 86 Q36 74 27 62 Q16 50 18 36 Q22 14 45 14 Q68 14 72 36 Q74 50 63 62 Q54 74 54 86 Z', { fill: 'rgba(255,238,160,0.9)', stroke: 'none' }), { show: 'on', fade: 700 }),
    // trụ thuỷ tinh + hai dây đỡ + tóc đèn
    rect(42, 62, 6, 24, { r: 2, fill: 'rgba(200,214,226,0.7)', stroke: '#8f9ba8', sw: 0.8 }),
    line(41, 84, 38, 50, { stroke: '#7b838f', sw: 1.2 }),
    line(49, 84, 52, 50, { stroke: '#7b838f', sw: 1.2 }),
    path('M38 50 Q40 44 42 50 T46 50 T50 50 T52 50', { fill: 'none', stroke: '#5b6068', sw: 1.8, on: { stroke: '#fff7d0' } }),
    f(path('M38 50 Q40 44 42 50 T46 50 T50 50 T52 50', { fill: 'none', stroke: '#ff9d00', sw: 4.5 }), { show: 'on', fade: 500 }),
    // đuôi xoáy
    rect(33, 86, 24, 26, { r: 3, fill: G.metal, stroke: '#6b7380', sw: 1.2 }),
    ...[92, 98, 104].map((y) => line(33, y, 57, y + 2, { stroke: '#7b838f', sw: 1.6 })),
    rect(37, 112, 16, 6, { r: 3, fill: '#2b2e34', stroke: '#000', sw: 1 }),
    circle(45, 119, 4, { fill: G.metal, stroke: '#5b6672', sw: 1 }),
    path('M26 40 Q28 24 42 20', { fill: 'none', stroke: 'rgba(255,255,255,0.8)', sw: 2.4 }),
    ...tl(d),
  ];
}

function tubeArt(d: DeviceDef): Shape[] {
  return [
    line(10, 22, 26, 22, { stroke: '#c9ced6', sw: 2 }),
    line(164, 22, 180, 22, { stroke: '#c9ced6', sw: 2 }),
    // quầng sáng toả xuống
    f(rect(14, 2, 162, 40, { r: 20, fill: 'rgba(235,255,200,0.28)', stroke: 'none' }), { show: 'on', fade: 800 }),
    // giá đỡ đèn
    rect(22, 6, 10, 32, { r: 3, fill: '#d8dce2', stroke: '#6b7380', sw: 1 }),
    rect(158, 6, 10, 32, { r: 3, fill: '#d8dce2', stroke: '#6b7380', sw: 1 }),
    // ống thuỷ tinh
    rect(30, 10, 130, 24, { r: 12, fill: 'rgba(235,240,245,0.85)', stroke: '#8f9ba8', sw: 1.2, on: { fill: '#f6ffe6', stroke: '#c9d98a' } }),
    f(rect(30, 10, 130, 24, { r: 12, fill: 'rgba(235,255,170,0.85)', stroke: 'none' }), { show: 'on', flicker: true }),
    f(rect(30, 10, 130, 24, { r: 12, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }), { show: 'on', fade: 800 }),
    // điện cực hai đầu: đỏ rực khi chạy
    f(circle(36, 22, 6, { fill: 'rgba(255,150,60,0.9)', stroke: 'none' }), { show: 'on', fade: 500 }),
    f(circle(154, 22, 6, { fill: 'rgba(255,150,60,0.9)', stroke: 'none' }), { show: 'on', fade: 500 }),
    // chụp nhôm + chân cắm
    rect(26, 11, 10, 22, { r: 3, fill: G.metal, stroke: '#6b7380', sw: 1 }),
    rect(154, 11, 10, 22, { r: 3, fill: G.metal, stroke: '#6b7380', sw: 1 }),
    line(30, 14, 30, 30, { stroke: 'rgba(0,0,0,0.25)', sw: 1 }),
    line(160, 14, 160, 30, { stroke: 'rgba(0,0,0,0.25)', sw: 1 }),
    path('M44 14 H146', { fill: 'none', stroke: 'rgba(255,255,255,0.8)', sw: 2.2 }),
    ...tl(d),
  ];
}

/* ------------------------------ Còi ------------------------------ */

function buzzerArt(d: DeviceDef): Shape[] {
  const cx = 45, cy = 55;
  const ring = (delay: number): Shape =>
    ({ ...circle(cx, cy, 26, { fill: 'none', stroke: '#ffb347', sw: 2.2 }), show: 'on', ripple: { period: 1.1, delay, grow: 1.9 } }) as Shape;
  return [
    line(45, 10, 45, 31, { stroke: '#c9ced6', sw: 2.2 }),
    line(45, 80, 45, 100, { stroke: '#c9ced6', sw: 2.2 }),
    ring(0), ring(0.37), ring(0.74),
    // thân còi: hình trụ đen, rung nhẹ khi kêu
    f(circle(cx + 2, cy + 3, 27, { fill: 'rgba(0,0,0,0.28)', stroke: 'none' }), { shake: 0.5 }),
    f(circle(cx, cy, 27, { fill: G.black, stroke: '#050607', sw: 1.6 }), { shake: 0.5 }),
    f(circle(cx, cy, 23, { fill: 'none', stroke: 'rgba(255,255,255,0.12)', sw: 1.4 }), { shake: 0.5 }),
    f(circle(cx, cy, 17, { fill: '#26292f', stroke: '#0b0c0e', sw: 1 }), { shake: 0.5 }),
    f(circle(cx, cy, 6, { fill: '#050607', stroke: '#3a3e46', sw: 1.2 }), { shake: 0.5 }),
    f(circle(cx, cy, 6, { fill: 'rgba(255,170,60,0.55)', stroke: 'none' }), { show: 'on', fade: 200 }),
    f(path(`M${cx - 18} ${cy - 8} Q${cx - 10} ${cy - 20} ${cx + 4} ${cy - 22}`, { fill: 'none', stroke: 'rgba(255,255,255,0.45)', sw: 2 }), { shake: 0.5 }),
    stext(cx - 17, cy + 27, '+', 9, '#ffb347'),
    stext(cx + 17, cy + 27, '–', 9, '#9aa3ad'),
    ...tl(d),
  ];
}

/* ------------------------------ Động cơ ------------------------------ */

/** Quạt làm mát 7 cánh đặt sau lưới chắn; quay có quán tính khi mô phỏng chạy. */
function coolingFan(cx: number, cy: number, R: number, period: number): Shape[] {
  const blades: Shape[] = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i * 360) / n;
    const r = (deg: number, x: number, y: number): [number, number] => {
      const t = (deg * Math.PI) / 180;
      return [cx + (x - cx) * Math.cos(t) - (y - cy) * Math.sin(t), cy + (x - cx) * Math.sin(t) + (y - cy) * Math.cos(t)];
    };
    const p = [r(a, cx - 2.5, cy - 5), r(a - 12, cx - R * 0.5, cy - R * 0.85), r(a + 14, cx + R * 0.05, cy - R * 0.98), r(a + 24, cx + R * 0.38, cy - R * 0.55), r(a, cx + 3, cy - 5)];
    const q = (z: [number, number]) => `${z[0].toFixed(1)} ${z[1].toFixed(1)}`;
    blades.push({ ...path(`M${q(p[0])} Q${q(p[1])} ${q(p[2])} Q${q(p[3])} ${q(p[4])} Z`, { fill: '#3a4049', stroke: '#14161a', sw: 0.8 }), spin: { cx, cy, period } } as Shape);
  }
  return [
    circle(cx, cy, R, { fill: '#0e0f12', stroke: 'none' }),
    ...blades,
    // mờ chuyển động khi quay nhanh
    f(circle(cx, cy, R * 0.92, { fill: 'rgba(120,130,145,0.22)', stroke: 'none' }), { show: 'on', fade: 600 }),
    circle(cx, cy, 5, { fill: G.metal, stroke: '#5b6672', sw: 1 }),
  ];
}

/** Nắp chụp quạt có lưới (đứng yên): nhìn xuyên qua thấy cánh quạt quay phía sau. */
function fanGuard(cx: number, cy: number, R: number): Shape[] {
  const spokes = Array.from({ length: 12 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return line(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, cx + Math.cos(a) * R, cy + Math.sin(a) * R, { stroke: '#8a929d', sw: 1.2 });
  });
  return [
    ...spokes,
    circle(cx, cy, R * 0.66, { fill: 'none', stroke: '#8a929d', sw: 1.2 }),
    circle(cx, cy, R * 0.33, { fill: 'none', stroke: '#8a929d', sw: 1.2 }),
    circle(cx, cy, R, { fill: 'none', stroke: '#4b5260', sw: 3 }),
    circle(cx, cy, 6.5, { fill: G.metal, stroke: '#5b6672', sw: 1.2 }),
    circle(cx - 1.5, cy - 1.8, 1.6, { fill: 'rgba(255,255,255,0.75)', stroke: 'none' }),
  ];
}

/** Gân tản nhiệt chạy dọc thân stator (có vạch sáng/tối để nổi khối). */
function fins(x: number, y: number, w: number, h: number, step = 7): Shape[] {
  const out: Shape[] = [];
  for (let yy = y + 6; yy < y + h - 4; yy += step) {
    out.push(line(x + 4, yy, x + w - 4, yy, { stroke: 'rgba(0,0,0,0.22)', sw: 2.4 }));
    out.push(line(x + 4, yy + 2.4, x + w - 4, yy + 2.4, { stroke: 'rgba(255,255,255,0.45)', sw: 1.2 }));
  }
  return out;
}

/** Hộp đấu dây có nắp và 4 vít. */
function terminalBox(x: number, y: number, w: number, h: number, fill = '#7d8590'): Shape[] {
  const sc = (px: number, py: number): Shape[] => [circle(px, py, 2.2, { fill: G.metal, stroke: '#4b5260', sw: 0.8 }), line(px - 1.4, py - 0.4, px + 1.4, py + 0.4, { stroke: '#4b5260', sw: 0.8 })];
  return [
    rect(x + 1.5, y + 2, w, h, { r: 5, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(x, y, w, h, { r: 5, fill, stroke: '#3d4450', sw: 1.3 }),
    rect(x, y, w, h, { r: 5, fill: G.gloss, stroke: 'none' }),
    ...sc(x + 5, y + 5), ...sc(x + w - 5, y + 5), ...sc(x + 5, y + h - 5), ...sc(x + w - 5, y + h - 5),
  ];
}

interface MotorOpt {
  body: { x: number; y: number; w: number; h: number };
  fan: { cx: number; cy: number; R: number; period: number };
  plate?: { x: number; y: number; w: number; h: number; lines: Shape[] };
  shaft: { x: number; y: number };
  boxTop?: { x: number; y: number; w: number; h: number };
  boxBot?: { x: number; y: number; w: number; h: number };
  grad?: string;
  edge?: string;
  extra?: Shape[];
  under?: Shape[];
  shake?: number;
}

function nameplate(x: number, y: number, w: number, h: number, lines: Shape[]): Shape[] {
  return [
    rect(x, y, w, h, { r: 3, fill: '#e9ecef', stroke: '#8d95a1', sw: 1 }),
    rect(x + 1.5, y + 1.5, w - 3, h - 3, { r: 2, fill: 'none', stroke: 'rgba(0,0,0,0.18)', sw: 0.8 }),
    ...lines,
  ];
}

function motorArt(d: DeviceDef, o: MotorOpt): Shape[] {
  const { x, y, w, h } = o.body;
  const sh = o.shake;
  const wrap = (a: Shape[]): Shape[] => (sh ? a.map((s) => ({ ...s, shake: sh }) as Shape) : a);
  const mid = y + h / 2;
  return [
    ...(o.under ?? []),
    // chân đế
    ...wrap([
      rect(x - 2, y + h - 4, w + 4, 11, { r: 3, fill: '#4b5260', stroke: '#2a2f38', sw: 1.2 }),
      circle(x + 8, y + h + 1.5, 2, { fill: '#14161a', stroke: 'none' }),
      circle(x + w - 8, y + h + 1.5, 2, { fill: '#14161a', stroke: 'none' }),
    ]),
    // trục + then
    ...wrap([
      rect(o.shaft.x, o.shaft.y - 6, 14, 12, { r: 2, fill: G.metal, stroke: '#5b6672', sw: 1.1 }),
      rect(o.shaft.x + 3, o.shaft.y - 7.5, 8, 3, { r: 1, fill: '#9aa2ad', stroke: '#5b6672', sw: 0.8 }),
      line(o.shaft.x + 2, o.shaft.y - 1, o.shaft.x + 12, o.shaft.y - 1, { stroke: 'rgba(255,255,255,0.7)', sw: 1.4 }),
      // nắp bích phía đầu trục
      rect(x + w - 2, mid - h * 0.36, 9, h * 0.72, { r: 3, fill: '#5b6370', stroke: '#2f353e', sw: 1.2 }),
    ]),
    // hộp đấu dây
    ...wrap(o.boxTop ? terminalBox(o.boxTop.x, o.boxTop.y, o.boxTop.w, o.boxTop.h) : []),
    // thân stator
    ...wrap([
      rect(x, y, w, h, { r: 12, fill: o.grad ?? G.motor, stroke: o.edge ?? '#4b5260', sw: 1.6 }),
      ...fins(x, y, w, h),
      rect(x, y, w, h, { r: 12, fill: G.gloss, stroke: 'none' }),
    ]),
    ...wrap(o.boxBot ? terminalBox(o.boxBot.x, o.boxBot.y, o.boxBot.w, o.boxBot.h) : []),
    ...wrap(o.plate ? nameplate(o.plate.x, o.plate.y, o.plate.w, o.plate.h, o.plate.lines) : []),
    ...wrap(o.extra ?? []),
    // quạt + lưới chắn
    ...wrap([circle(o.fan.cx, o.fan.cy, o.fan.R + 4, { fill: '#3a404a', stroke: '#1d2128', sw: 1.4 })]),
    ...wrap(coolingFan(o.fan.cx, o.fan.cy, o.fan.R, o.fan.period)),
    ...wrap(fanGuard(o.fan.cx, o.fan.cy, o.fan.R)),
    // hỏng / kẹt
    f(rect(x, y, w, h, { r: 12, fill: 'rgba(25,10,5,0.62)', stroke: 'none' }), { show: 'trip' }),
    f(circle(x + w / 2, mid, 14, { fill: 'rgba(255,90,40,0.55)', stroke: 'none' }), { show: 'trip' }),
    ...tl(d),
  ];
}

const motorLines = (x: number, y: number, kind: string, keyP = 'power', sufP = ' kW', volt?: string): Shape[] => [
  stext(x, y, kind, 6),
  ptext(x, y + 8, keyP, '', sufP, 7, '#1b2230'),
  ...(volt ? [stext(x, y + 16, volt, 5.5, '#4b5563', 600)] : []),
];

export const LOAD_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  lamp: (d) => pilotArt(d, PILOT.lamp),
  lamp_green: (d) => pilotArt(d, PILOT.lamp_green),
  lamp_red: (d) => pilotArt(d, PILOT.lamp_red),
  lamp_yellow: (d) => pilotArt(d, PILOT.lamp_yellow),
  bulb: bulbArt,
  fluorescent: tubeArt,
  buzzer: buzzerArt,
  // 150x150, chân trên 45/75/105, chân dưới 45/75/105, PE trái
  motor3: (d) =>
    motorArt(d, {
      body: { x: 30, y: 36, w: 96, h: 80 },
      fan: { cx: 52, cy: 92, R: 22, period: 0.8 },
      shaft: { x: 134, y: 76 },
      boxTop: { x: 34, y: 6, w: 82, h: 30 },
      boxBot: { x: 34, y: 124, w: 82, h: 22 },
      plate: { x: 84, y: 46, w: 38, h: 30, lines: motorLines(103, 56, '3~ MOTOR', 'power', ' kW', 'IP55') },
    }),
  motor3_kdb: (d) =>
    motorArt(d, {
      body: { x: 30, y: 36, w: 96, h: 80 },
      fan: { cx: 52, cy: 92, R: 22, period: 0.8 },
      shaft: { x: 134, y: 76 },
      boxTop: { x: 26, y: 6, w: 100, h: 30 },
      plate: { x: 84, y: 46, w: 38, h: 30, lines: motorLines(103, 56, 'KĐB 3~', 'power', ' kW', 'IP55') },
      grad: 'url(#bx-navy)',
      edge: '#17346f',
    }),
  motor1: (d) =>
    motorArt(d, {
      body: { x: 26, y: 40, w: 78, h: 72 },
      fan: { cx: 46, cy: 90, R: 20, period: 0.8 },
      shaft: { x: 112, y: 76 },
      boxTop: { x: 34, y: 8, w: 56, h: 30 },
      plate: { x: 68, y: 50, w: 32, h: 26, lines: motorLines(84, 59, '1~ MOTOR', 'power', ' kW') },
      grad: 'url(#bx-teal)',
      edge: '#2a6a7c',
    }),
  motor_2speed: (d) =>
    motorArt(d, {
      body: { x: 34, y: 38, w: 96, h: 84 },
      fan: { cx: 56, cy: 100, R: 22, period: 0.8 },
      shaft: { x: 138, y: 80 },
      boxTop: { x: 30, y: 6, w: 100, h: 32 },
      boxBot: { x: 30, y: 128, w: 100, h: 28 },
      plate: { x: 88, y: 50, w: 38, h: 30, lines: [stext(107, 61, '2 SPEED', 6.5), stext(107, 70, '2 cấp tốc độ', 5, '#4b5563', 600)] },
      grad: 'url(#bx-grey)',
    }),
  motor_brake: (d) =>
    motorArt(d, {
      body: { x: 46, y: 30, w: 74, h: 62 },
      fan: { cx: 28, cy: 62, R: 15, period: 0.8 },
      shaft: { x: 128, y: 62 },
      boxTop: { x: 50, y: 4, w: 66, h: 26 },
      boxBot: { x: 50, y: 96, w: 66, h: 22 },
      plate: { x: 80, y: 42, w: 36, h: 24, lines: motorLines(98, 51, 'BRAKE', 'power', ' kW') },
      grad: 'url(#bx-motor)',
      under: [],
      extra: [
        // cụm phanh điện từ: má phanh nhả ra khi cuộn BR có điện
        rect(40, 36, 12, 52, { r: 3, fill: '#a32a24', stroke: '#5a110d', sw: 1.2 }),
        f(rect(36, 44, 6, 36, { r: 2, fill: '#2b2e34', stroke: '#000', sw: 0.8 }), { move: { off: { dx: 0 }, on: { dx: -3 }, ms: 260 } }),
        line(43, 44, 43, 80, { stroke: 'rgba(255,255,255,0.35)', sw: 1.2 }),
      ],
    }),
  motor_dc: (d) =>
    motorArt(d, {
      body: { x: 20, y: 38, w: 82, h: 76 },
      fan: { cx: 44, cy: 94, R: 20, period: 0.7 },
      shaft: { x: 110, y: 74 },
      boxTop: { x: 20, y: 6, w: 82, h: 30 },
      boxBot: { x: 20, y: 120, w: 82, h: 28 },
      plate: { x: 62, y: 46, w: 36, h: 28, lines: motorLines(80, 56, 'DC MOTOR', 'power', ' kW') },
      grad: 'url(#bx-teal)',
      edge: '#2a6a7c',
      extra: [
        // chổi than + cổ góp lộ ra ở nắp
        rect(24, 70, 12, 8, { r: 2, fill: '#1c1d20', stroke: '#000', sw: 0.8 }),
      ],
    }),
  motor_vibration: (d) => {
    const weight = (cx: number): Shape[] => [
      circle(cx, 80, 15, { fill: '#3a4049', stroke: '#14161a', sw: 1.4 }),
      circle(cx, 80, 11, { fill: '#14161a', stroke: 'none' }),
      f(path(`M${cx - 8} ${80 + 4} A9 9 0 0 1 ${cx + 8} ${80 + 4} L${cx + 4} ${80 - 8} L${cx - 4} ${80 - 8} Z`, { fill: '#e8b13a', stroke: '#8a5d00', sw: 1 }), { spin: { cx, cy: 80, period: 0.22 } }),
      circle(cx, 80, 3, { fill: G.metal, stroke: '#5b6672', sw: 0.8 }),
    ];
    return [
      ...[
        rect(30, 40, 100, 80, { r: 12, fill: 'url(#bx-navy)', stroke: '#17346f', sw: 1.6 }),
        ...fins(30, 40, 100, 80, 8),
        rect(30, 40, 100, 80, { r: 12, fill: G.gloss, stroke: 'none' }),
        rect(24, 66, 112, 28, { r: 6, fill: '#5b6370', stroke: '#2f353e', sw: 1.2 }),
        ...terminalBox(30, 6, 100, 32),
        ...terminalBox(30, 124, 100, 30),
        ...nameplate(62, 48, 38, 14, [stext(81, 58, 'VIBRATION', 6)]),
      ].map((s) => ({ ...s, shake: 1.2 }) as Shape),
      // hai đầu có quả lệch tâm quay trong nắp chụp
      ...weight(14).map((s) => ({ ...s, shake: 1.2 }) as Shape),
      ...weight(146).map((s) => ({ ...s, shake: 1.2 }) as Shape),
      ...tl(d),
    ];
  },
};

