import type { DeviceDef, Shape } from '../model/types';
import { G } from './gradients';
import { circle, line, path, rect, text } from './shapes';
import { DK, EDGE, led, shell, terms } from './protectArt';

/**
 * Hình 2D thật hơn cho nhóm điều khiển: contactor, rơ-le trung gian, timer, SSR, rơ-le an toàn, rơ-le xung, PLC.
 * Chỉ thay hình: chân, vị trí chân, thông số và ký hiệu nguyên lý giữ nguyên. Phần "on" bật khi thiết bị đang hoạt động
 * (cuộn dây có điện, PLC có nguồn); đèn ngõ vào/ngõ ra của PLC theo `btn` (bits 1-4 = I0-I3, 5-8 = Q0-Q3).
 */
const band = (w: number, h: number, c = '#bfc5cf'): Shape[] => [
  rect(0, 0, w, 22, { r: 6, fill: c, stroke: 'none' }),
  rect(0, h - 22, w, 22, { r: 6, fill: c, stroke: 'none' }),
];
const dark = (w: number, h: number, c = '#2b2f36'): Shape[] => [
  rect(0, 0, w, 22, { r: 6, fill: '#15171b', stroke: 'none' }),
  rect(0, h - 22, w, 22, { r: 6, fill: '#15171b', stroke: 'none' }),
  rect(0, 22, w, h - 44, { fill: c, stroke: 'none' }),
];
const plate = (x: number, y: number, w: number, h: number): Shape =>
  rect(x, y, w, h, { r: 3, fill: '#f6f7f9', stroke: '#a3abb7', sw: 1 });
const tag = (x: number, y: number, s: string, fill = DK, size = 6): Shape => text(x, y, s, { size, weight: 700, fill });
const coilTxt = (x: number, y: number, fill = DK): Shape => text(x, y, '220 V AC', { size: 6, weight: 700, fill, bind: { src: 'param', key: 'coilVoltage' } });
const dial = (cx: number, cy: number, r: number, ticks = 9): Shape[] => {
  const out: Shape[] = [circle(cx, cy, r + 3, { fill: '#e9ecf0', stroke: EDGE, sw: 1 })];
  for (let i = 0; i < ticks; i++) {
    const a = (-135 + (270 / (ticks - 1)) * i) * (Math.PI / 180);
    out.push(line(cx + Math.sin(a) * (r + 1), cy - Math.cos(a) * (r + 1), cx + Math.sin(a) * (r + 4), cy - Math.cos(a) * (r + 4), { stroke: DK, sw: 1 }));
  }
  out.push(circle(cx, cy, r, { fill: G.black, stroke: '#0e1013', sw: 1.2 }), line(cx, cy, cx + r * 0.6, cy - r * 0.6, { stroke: '#f4f5f7', sw: 2.4 }));
  return out;
};

function contactor(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#3a3f47', '#0b0c0e'),
    ...dark(w, h, '#2b2f36'),
    rect(0, 40, 22, 62, { r: 3, fill: '#c7ccd5', stroke: EDGE, sw: 1 }),
    rect(w - 22, 40, 22, 62, { r: 3, fill: '#c7ccd5', stroke: EDGE, sw: 1 }),
    tag(11, 112, 'NC', '#14391f', 6.5), tag(w - 11, 112, 'NO', '#14391f', 6.5),
    plate(36, 30, w - 72, 34),
    tag(w / 2, 42, 'CONTACTOR 3P', DK, 7.5), tag(w / 2, 52, 'AC-3  25 A', '#4a5260', 6), coilTxt(w / 2, 60),
    rect(w / 2 - 24, 70, 48, 30, { r: 4, fill: '#1c1f24', stroke: '#000', sw: 1 }),
    rect(w / 2 - 20, 73, 40, 12, { r: 3, fill: '#e08a1e', stroke: '#8a5208', sw: 1, show: 'off' }),
    rect(w / 2 - 20, 84, 40, 12, { r: 3, fill: '#f2a93b', stroke: '#8a5208', sw: 1, show: 'on' }),
    tag(w / 2, 109, 'PUSH TO TEST', '#d7dbe2', 5),
    led(w - 38, 76, '#4ade80', 3.5), tag(w - 38, 90, 'ON', '#d7dbe2', 5),
    ...terms(d),
  ];
}

function relay(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#2f3640', '#0b0c0e'),
    ...dark(w, h, '#262b33'),
    rect(14, 26, w - 28, h - 52, { r: 5, fill: 'rgba(190,220,245,0.30)', stroke: '#9fb8cc', sw: 1.2 }),
    rect(26, 34, 54, h - 68, { r: 4, fill: G.copper, stroke: '#7d3f12', sw: 1 }),
    ...[0, 1, 2, 3, 4].map((i) => line(30, 40 + i * 9, 76, 40 + i * 9, { stroke: '#7d3f12', sw: 0.8 })),
    line(98, 36, 98, h - 40, { stroke: '#8d95a1', sw: 2 }),
    line(98, 70, 128, 50, { stroke: '#e9ecef', sw: 3, show: 'off' }),
    line(98, 70, 128, 78, { stroke: '#f2c230', sw: 3, show: 'on' }),
    line(150, 36, 150, h - 40, { stroke: '#8d95a1', sw: 2 }),
    line(150, 70, 178, 50, { stroke: '#e9ecef', sw: 3, show: 'off' }),
    line(150, 70, 178, 78, { stroke: '#f2c230', sw: 3, show: 'on' }),
    rect(w / 2 - 28, h - 34, 56, 12, { r: 2, fill: '#f6f7f9', stroke: '#a3abb7', sw: 0.8 }),
    tag(w / 2, h - 25, 'RELAY 2CO', DK, 6.5),
    led(w - 24, 34, '#4ade80', 3.5),
    coilTxt(w - 50, 34, '#d7dbe2'),
    ...terms(d),
  ];
}

function timer(d: DeviceDef, label: string): Shape[] {
  const { w, h } = d.size2d;
  const top = d.pins.some((p) => p.pos2d.y < 20 && (p.pos2d.x < w / 2 - 10 || p.pos2d.x > w / 2 + 10));
  const cx1 = w / 2 - 28;
  const cx2 = w / 2 + 28;
  return [
    ...shell(w, h, '#dfe5ee'),
    ...band(w, h, '#aab6c6'),
    rect(10, 28, w - 20, 16, { r: 3, fill: '#2f6fe0', stroke: '#1d3fa8', sw: 1 }),
    text(w / 2, 40, label, { size: 7, weight: 700, fill: '#fff', bind: { src: 'param', key: 'mode' } }),
    ...dial(cx1, 70, 11, 7), ...dial(cx2, 70, 11, 9),
    tag(cx1, 90, 'RANGE', DK, 5), tag(cx2, 90, 'TIME', DK, 5),
    text(cx2, 98, '5 s', { size: 6, weight: 700, fill: DK, bind: { src: 'param', key: 'delay', suf: ' s' } }),
    led(w / 2 - 12, h - 32, '#4ade80', 3), led(w / 2 + 12, h - 32, '#f2c230', 3),
    tag(w / 2 - 12, h - 26, 'Ur', DK, 5), tag(w / 2 + 12, h - 26, 'REL', DK, 5),
    ...(top ? [] : []),
    ...terms(d),
  ];
}

/** Rơ le thời gian màn hình số: thay hai núm xoay bằng màn hình LED 4 chữ số và 3 phím. */
function timerDigital(d: DeviceDef, label: string): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#dfe5ee'),
    ...band(w, h, '#aab6c6'),
    rect(10, 28, w - 20, 16, { r: 3, fill: '#2f6fe0', stroke: '#1d3fa8', sw: 1 }),
    text(w / 2, 40, label, { size: 7, weight: 700, fill: '#fff', bind: { src: 'param', key: 'mode' } }),
    rect(14, 50, w - 28, 28, { r: 3, fill: '#1a0a0a', stroke: '#000', sw: 1 }),
    text(w / 2, 71, '8.8.8.8', { size: 17, weight: 700, fill: '#ff3b30', bind: { src: 'param', key: 'delay', suf: ' s' } }),
    ...[0, 1, 2].map((i) => circle(w / 2 - 26 + i * 26, 90, 5, { fill: '#8d95a1', stroke: '#5b6672', sw: 1 })),
    tag(w / 2 - 26, 101, 'ON', DK, 5), tag(w / 2, 101, 'SET', DK, 5), tag(w / 2 + 26, 101, '+', DK, 5),
    led(w / 2 - 12, h - 32, '#4ade80', 3), led(w / 2 + 12, h - 32, '#f2c230', 3),
    ...terms(d),
  ];
}

function ssr(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#1d1f24', '#000'),
    rect(0, 0, w, 22, { r: 6, fill: '#101114', stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 6, fill: '#101114', stroke: 'none' }),
    rect(12, 28, w - 24, h - 56, { r: 4, fill: '#2a2d33', stroke: '#0b0c0e', sw: 1 }),
    tag(w / 2, 40, 'INPUT  4-32 V DC', '#d7dbe2', 5.5),
    { ...rect(w / 2 - 22, 48, 44, 18, { r: 5, fill: '#3a1210', stroke: '#000', sw: 1, on: { fill: '#ff3b30' } }), fade: 250 } as Shape,
    tag(w / 2, 59, 'LED', '#ffd2cf', 5.5),
    text(w / 2, 82, 'SSR 25 A', { size: 11, weight: 700, fill: '#f4f5f7' }),
    tag(w / 2, 96, 'LOAD  24-380 V AC', '#d7dbe2', 5.5),
    ...terms(d),
  ];
}

function safety(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#f2c230', '#8a6a06'),
    rect(0, 0, w, 22, { r: 6, fill: '#c99b12', stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 6, fill: '#c99b12', stroke: 'none' }),
    rect(24, 28, w - 48, 36, { r: 3, fill: '#15171b', stroke: '#000', sw: 1 }),
    text(w / 2, 44, 'SAFETY RELAY', { size: 8.5, weight: 700, fill: '#f2c230' }),
    tag(w / 2, 57, 'E-STOP  2 kênh', '#d7dbe2', 6),
    plate(30, 72, w - 60, 52),
    led(52, 86, '#4ade80', 3.5), tag(52, 97, 'POWER', DK, 5),
    led(w / 2, 86, '#4ade80', 3.5), tag(w / 2, 97, 'K1', DK, 5),
    led(w - 52, 86, '#4ade80', 3.5), tag(w - 52, 97, 'K2', DK, 5),
    rect(w / 2 - 22, 106, 44, 12, { r: 2, fill: '#c9ced7', stroke: EDGE, sw: 1 }),
    tag(w / 2, 115, 'RESET', DK, 6),
    ...terms(d),
  ];
}

function pulse(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#eef1f5'),
    ...band(w, h, '#c7ccd5'),
    rect(14, 28, w - 28, 30, { r: 3, fill: '#2f6fe0', stroke: '#1d3fa8', sw: 1 }),
    text(w / 2, 41, 'IMPULSE RELAY', { size: 7.5, weight: 700, fill: '#fff' }),
    tag(w / 2, 52, 'Bistable  16 A', '#dbe6ff', 6),
    rect(w / 2 - 26, 66, 52, 22, { r: 4, fill: '#2b2f36', stroke: '#0e1013', sw: 1.2 }),
    { ...rect(w / 2 - 23, 69, 22, 16, { r: 3, fill: '#7d8591', stroke: '#2b2f36', sw: 1, on: { fill: '#4ade80' } }), move: { off: {}, on: { dx: 24 }, cx: w / 2, cy: 77, ms: 140, ease: 'spring' }, fade: 200 } as Shape,
    tag(w / 2 - 12, 98, 'OFF', DK, 5.5), tag(w / 2 + 12, 98, 'ON', DK, 5.5),
    ...terms(d),
  ];
}

/** PLC: đèn I0-I3 bên trái, Q0-Q3 bên phải theo đúng hàng chân. */
function plc(d: DeviceDef, title: string, withProgram: boolean): Shape[] {
  const { w, h } = d.size2d;
  const left = d.pins.filter((p) => p.pos2d.x < 20 && /^(I|AI)/.test(p.id) && !/^IC$/.test(p.id));
  const right = d.pins.filter((p) => p.pos2d.x > w - 20 && /^(Q|AO)/.test(p.id) && !/^QC$/.test(p.id));
  const out: Shape[] = [
    ...shell(w, h, '#2d3138', '#0b0c0e'),
    rect(0, 0, w, 22, { r: 6, fill: '#15171b', stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 6, fill: '#15171b', stroke: 'none' }),
    rect(62, 26, w - 124, 28, { r: 3, fill: '#101114', stroke: '#000', sw: 1 }),
    text(w / 2, 45, title, { size: title.length > 3 ? 11 : 16, weight: 700, fill: '#e9ebef' }),
  ];
  left.forEach((p, i) => {
    const y = p.pos2d.y;
    out.push(circle(34, y, 4, { fill: '#26332b', stroke: '#0b0c0e', sw: 1, ...(withProgram ? { btn: i + 1, on: { fill: '#4ade80' } } : {}) } as never));
    out.push(text(44, y + 2.5, p.id, { size: 6.5, weight: 700, fill: '#aeb4bd', anchor: 'start' }));
  });
  right.forEach((p, i) => {
    const y = p.pos2d.y;
    out.push(circle(w - 34, y, 4, { fill: '#3a2f14', stroke: '#0b0c0e', sw: 1, ...(withProgram ? { btn: i + 5, on: { fill: '#f2c230' } } : {}) } as never));
    out.push(text(w - 44, y + 2.5, p.id, { size: 6.5, weight: 700, fill: '#aeb4bd', anchor: 'end' }));
  });
  const my = Math.min(h - 70, 92);
  out.push(
    led(w / 2 - 18, my, '#4ade80', 3.5), tag(w / 2 - 18, my + 11, 'PWR', '#aeb4bd', 5.5),
    led(w / 2 + 18, my, '#4ade80', 3.5), tag(w / 2 + 18, my + 11, 'RUN', '#aeb4bd', 5.5),
    rect(w / 2 - 22, my + 20, 44, 12, { r: 2, fill: '#0e1013', stroke: '#3a3e46', sw: 1 }),
    tag(w / 2, my + 29, 'PROG', '#7d8591', 5.5),
  );
  if (withProgram) {
    out.push(text(w / 2, my + 48, 'PLC', { size: 6.5, fill: '#aeb4bd', bind: { src: 'param', key: 'model' } }));
  }
  out.push(...terms(d));
  return out;
}


/* ------------------------- Biến thể contactor, rơ le, driver và thiết bị có trạng thái ------------------------- */

/** Chữ nhỏ ghi loại tiếp điểm phụ trên từng biến thể contactor. */
const KM_SUB: Record<string, string> = {
  contactor_a: '3P + 1NO',
  contactor_b: '3P + 1NC',
  contactor_aux4: '3P + AUX 2NO 2NC',
  contactor_4p: '4P + 1NO',
  contactor_mod: 'MODULE 2P',
  contactor_aux_a: '3P + AUX 4 TIẾP ĐIỂM',
  contactor_aux2: '3P + AUX 53/61',
  contactor_4aux: '3P + 4 TIẾP ĐIỂM PHỤ',
  contactor_blk: '3P + 2NO 2NC',
};

/** Contactor mọi biến thể: khối tiếp điểm phụ sau mỗi cụm chân bên hông, nút test lún xuống và đèn ON khi cuộn hút. */
function contactorGen(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const side = (left: boolean): Shape[] => {
    const ps = d.pins.filter((p) => (left ? p.pos2d.x < 18 : p.pos2d.x > w - 18));
    if (!ps.length) return [];
    const y0 = Math.min(...ps.map((p) => p.pos2d.y)) - 9;
    const y1 = Math.max(...ps.map((p) => p.pos2d.y)) + 9;
    return [rect(left ? 0 : w - 22, y0, 22, y1 - y0, { r: 3, fill: '#c7ccd5', stroke: EDGE, sw: 1 })];
  };
  const cx = w / 2;
  const mod = d.type === 'contactor_mod';
  return [
    ...shell(w, h, '#3a3f47', '#0b0c0e'),
    ...dark(w, h, '#2b2f36'),
    ...side(true), ...side(false),
    plate(cx - 40, 28, 80, 30),
    tag(cx, 38, mod ? 'MODULAR' : 'CONTACTOR', DK, 7), tag(cx, 46, KM_SUB[d.type] ?? d.name, '#4a5260', 5), coilTxt(cx, 54),
    // ba tiếp điểm chính: hở khi nhả, nối khi hút
    ...[-18, 0, 18].filter((_, i) => !mod || i !== 2).flatMap((dx) => [
      line(cx + dx, 64, cx + dx, 72, { stroke: '#c7ccd5', sw: 2.4 }),
      line(cx + dx, 86, cx + dx, 94, { stroke: '#c7ccd5', sw: 2.4 }),
      line(cx + dx, 74, cx + dx + 5, 84, { stroke: '#e9ecef', sw: 2.4, show: 'off' }),
      line(cx + dx, 72, cx + dx, 86, { stroke: '#f2c230', sw: 3, show: 'on' }),
    ]),
    rect(cx - 22, 98, 44, 14, { r: 3, fill: '#e08a1e', stroke: '#8a5208', sw: 1, show: 'off' }),
    rect(cx - 22, 103, 44, 12, { r: 3, fill: '#f2a93b', stroke: '#8a5208', sw: 1, show: 'on' }),
    led(w - 34, 66, '#4ade80', 3.5), tag(w - 34, 78, 'ON', '#d7dbe2', 5),
    ...terms(d),
  ];
}

/** Rơ le trung gian 1 tiếp điểm đổi: cần COM nằm ở NC khi nhả, gạt sang NO khi hút. */
function relaySpdt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...shell(w, h, '#2f3640', '#0b0c0e'),
    ...dark(w, h, '#262b33'),
    rect(12, 26, w - 24, h - 52, { r: 5, fill: 'rgba(190,220,245,0.30)', stroke: '#9fb8cc', sw: 1.2 }),
    rect(18, 32, 26, h - 64, { r: 4, fill: G.copper, stroke: '#7d3f12', sw: 1 }),
    ...[0, 1, 2, 3].map((i) => line(21, 38 + i * 8, 41, 38 + i * 8, { stroke: '#7d3f12', sw: 0.8 })),
    line(cx + 10, 36, cx + 10, h - 40, { stroke: '#8d95a1', sw: 2 }),
    line(cx + 10, h / 2, cx + 30, h / 2 - 14, { stroke: '#e9ecef', sw: 3, show: 'off' }),
    line(cx + 10, h / 2, cx + 30, h / 2 + 12, { stroke: '#f2c230', sw: 3, show: 'on' }),
    tag(cx + 34, h / 2 - 14, 'NC', '#d7dbe2', 5), tag(cx + 34, h / 2 + 12, 'NO', '#d7dbe2', 5),
    led(w - 14, h - 14, '#4ade80', 3),
    tag(cx, h - 8, 'AUX RELAY', '#d7dbe2', 5),
    ...terms(d),
  ];
}

/** Rơ le điều khiển mức nước: ba điện cực E1-E2-E3 dài ngắn khác nhau, đèn nguồn và đèn rơ le. */
function relayLevel(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...shell(w, h, '#c9d3df'),
    ...band(w, h, '#9fb0c4'),
    rect(14, 30, w - 28, 34, { r: 4, fill: '#eef3f9', stroke: '#8d95a1', sw: 1 }),
    tag(w / 2, 42, 'WATER LEVEL', DK, 7), tag(w / 2, 52, 'CONTROLLER', DK, 6),
    ...[0, 1, 2].flatMap((i) => [
      line(w / 2 - 24 + i * 24, 70, w / 2 - 24 + i * 24, 70 + 18 + (2 - i) * 4, { stroke: '#5b6672', sw: 3 }),
      tag(w / 2 - 24 + i * 24, h - 28, `E${i + 1}`, DK, 5),
    ]),
    led(20, h - 34, '#4ade80', 3), led(w - 20, h - 34, '#f2c230', 3),
    ...terms(d),
  ];
}

/** Bộ điều khiển (driver) bước/servo: đèn nguồn sáng khi có điện, đèn lỗi đỏ khi báo lỗi, màn hình hiện tốc độ. */
function driverArt(title: string, color: string) {
  return (d: DeviceDef): Shape[] => {
    const { w, h } = d.size2d;
    return [
      ...shell(w, h, color, '#0b0c0e'),
      rect(10, 24, w - 20, 34, { r: 4, fill: '#10161f', stroke: '#000', sw: 1 }),
      text(w / 2, 36, title, { size: 7, weight: 700, fill: '#9fd0ff' }),
      text(w / 2, 51, '---', { size: 12, weight: 700, fill: '#ff6b5e', bind: { src: 'readout' } }),
      circle(w / 2 - 24, h - 40, 4, { fill: '#2b2e34', stroke: '#111', sw: 1, on: { fill: '#4ade80' } }),
      circle(w / 2 + 24, h - 40, 4, { fill: '#2b2e34', stroke: '#111', sw: 1, show: 'ok' }),
      circle(w / 2 + 24, h - 40, 4, { fill: '#ff3b30', stroke: '#7a1712', sw: 1, show: 'trip' }),
      tag(w / 2 - 24, h - 30, 'PWR', '#d7dbe2', 5), tag(w / 2 + 24, h - 30, 'ALM', '#d7dbe2', 5),
      ...terms(d),
    ];
  };
}

/** Công tắc chọn 2 vị trí: tay gạt nghiêng trái (0) hoặc nghiêng phải (I) theo vị trí hiện tại. */
function selectorArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...shell(w, h, '#33363d', '#0b0c0e'),
    circle(cx, 52, 26, { fill: '#17191c', stroke: '#5b6672', sw: 2 }),
    line(cx, 52, cx - 15, 32, { stroke: '#e3e6ea', sw: 11, show: 'off' }),
    line(cx, 52, cx + 15, 32, { stroke: '#f2c230', sw: 11, show: 'on' }),
    circle(cx, 52, 6, { fill: '#8d95a1', stroke: '#5b6672', sw: 1 }),
    text(cx - 28, 86, '0', { size: 11, weight: 700, fill: '#e9ecef' }),
    text(cx + 28, 86, 'I', { size: 11, weight: 700, fill: '#f2c230' }),
    ...terms(d),
  ];
}

/** Nút dừng khẩn cấp: nấm đỏ nổi lên khi nhả, lún xuống và có vành khoá khi đã nhấn. */
function estopArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...shell(w, h, '#d9b61a', '#6b5a07'),
    circle(cx, 54, 30, { fill: '#2a2d33', stroke: '#0e1013', sw: 1.5 }),
    circle(cx, 52, 25, { fill: '#e0332b', stroke: '#7a1712', sw: 1.5, show: 'off' }),
    circle(cx - 8, 44, 8, { fill: 'rgba(255,255,255,0.35)', stroke: 'none', show: 'off' }),
    circle(cx, 56, 22, { fill: '#a8231d', stroke: '#5a0f0b', sw: 1.5, show: 'on' }),
    text(cx, 92, 'EMERGENCY STOP', { size: 6, weight: 700, fill: '#1f242c' }),
    text(cx, 102, 'ĐÃ NHẤN', { size: 7, weight: 700, fill: '#7a1712', show: 'on' } as never),
    ...terms(d),
  ];
}

/** Công tắc áp suất: kim đồng hồ thấp khi thiếu áp, cao khi đủ áp và đèn xanh sáng. */
function pressureArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...shell(w, h, '#3b4a5a', '#0b0c0e'),
    circle(cx, 54, 28, { fill: '#eef0f3', stroke: '#8d95a1', sw: 2 }),
    path('M ' + (cx - 20) + ' 66 A 22 22 0 0 1 ' + (cx + 20) + ' 66', { stroke: '#4ade80', sw: 3 }),
    line(cx, 54, cx - 16, 66, { stroke: '#d9423a', sw: 2.4, show: 'off' }),
    line(cx, 54, cx + 16, 36, { stroke: '#d9423a', sw: 2.4, show: 'on' }),
    circle(cx, 54, 3, { fill: '#1f242c', stroke: 'none' }),
    tag(cx, 92, 'BAR', '#d7dbe2', 6),
    led(w - 14, 14, '#4ade80', 3),
    ...terms(d),
  ];
}

/** Thêm đèn báo "có điện ra" vào hình sẵn có (biến áp, chỉnh lưu...). */
const withLed = (d: DeviceDef): Shape[] => [...d.shapes2d, led(d.size2d.w - 10, 10, '#4ade80', 3.5)];

export const CONTROL_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  contactor,
  relay,
  timer: (d) => timer(d, 'ON-DELAY'),
  timer_multi: (d) => timer(d, 'MULTI-FUNCTION'),
  timer_dial_on: (d) => timer(d, 'ON-DELAY'),
  timer_dial_off: (d) => timer(d, 'OFF-DELAY'),
  timer_dig_on: (d) => timerDigital(d, 'ON-DELAY'),
  timer_dig_off: (d) => timerDigital(d, 'OFF-DELAY'),
  contactor_a: contactorGen, contactor_b: contactorGen, contactor_aux4: contactorGen, contactor_4p: contactorGen, contactor_mod: contactorGen,
  contactor_aux_a: contactorGen, contactor_blk: contactorGen, contactor_aux2: contactorGen, contactor_4aux: contactorGen,
  relay_spdt: relaySpdt, relay_level: relayLevel,
  stepper_driver: driverArt('STEPPER DRIVER', '#26364d'), servo_drive: driverArt('SERVO DRIVE', '#2b3f33'),
  selector: selectorArt, estop: estopArt, pressure_sw: pressureArt,
  transformer: withLed, rectifier: withLed,
  ssr,
  safety_relay: safety,
  pulse_relay: pulse,
  plc: (d) => plc(d, 'PLC', true),
  plc_dio: (d) => plc(d, 'DI/DO', false),
  plc_aio: (d) => plc(d, 'AI/AO', false),
};
