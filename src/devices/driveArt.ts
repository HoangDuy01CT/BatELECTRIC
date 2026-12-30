import type { DeviceDef, Shape } from '../model/types';
import { circle, line, rect, text } from './shapes';
import { terms } from './protectArt';

/**
 * Hình 2D nhóm Truyền động: servo và động cơ bước nhìn từ mặt trước (mặt bích, trục có then quay đúng góc mô phỏng),
 * driver có tản nhiệt, đèn PWR/RUN/ALM, bộ khởi động mềm có thang tiến độ tăng tốc, DOL và sao-tam giác có lưỡi tiếp điểm động,
 * phanh điện từ có má phanh nhả ra khi có điện. Mã chân và vị trí chân giữ nguyên.
 */
const DK = '#1f242c';
const bodyRect = (w: number, h: number, fill: string, edge: string, top: string): Shape[] => [
  rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
  rect(0, 0, w, h, { r: 7, fill, stroke: edge, sw: 1.6 }),
  rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
  rect(0, 0, w, 6, { r: 3, fill: top, stroke: 'none' }),
];
const lamp = (x: number, y: number, color: string, flag: string, r = 3.2): Shape[] => [
  circle(x, y, r, { fill: '#2a2e34', stroke: '#0b0c0e', sw: 0.8 }),
  { ...circle(x, y, r, { fill: color, stroke: '#0b0c0e', sw: 0.8 }), flag, fade: 200 } as Shape,
];
const lampOn = (x: number, y: number, color: string, r = 3.2): Shape =>
  ({ ...circle(x, y, r, { fill: '#2a3a30', stroke: '#0b0c0e', sw: 0.8, on: { fill: color } }), fade: 200 }) as Shape;
const bolt = (x: number, y: number): Shape[] => [circle(x, y, 3.2, { fill: '#6b7380', stroke: '#2b2f36', sw: 0.8 }), circle(x, y, 1.2, { fill: '#2b2f36', stroke: 'none' })];
const angleLine = (cx: number, cy: number, r0: number, r1: number, stroke: string, sw: number): Shape =>
  ({ ...line(cx, cy - r0, cx, cy - r1, { stroke, sw }), rot: { cx, cy, key: '@angle', max: 1, a0: 0, a1: 0 } }) as Shape;

/** Servo: mặt bích vuông, thân tròn, trục quay theo góc thật; nhãn công suất/tốc độ lấy từ thông số. */
function servoArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = 90, cy = 108;
  return [
    ...bodyRect(w, h, '#d9dde3', '#6b7684', '#e5382e'),
    rect(36, 26, 108, 108, { r: 9, fill: '#b9c0ca', stroke: '#5a6472', sw: 1.4 }),
    rect(36, 26, 108, 108, { r: 9, fill: 'url(#bx-gloss)', stroke: 'none' }),
    ...[[46, 36], [134, 36], [46, 124], [134, 124]].flatMap(([x, y]) => bolt(x, y)),
    circle(cx, cy - 2, 40, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.4 }),
    circle(cx, cy - 2, 34, { fill: '#8d95a1', stroke: '#4a5260', sw: 1 }),
    circle(cx, cy - 2, 26, { fill: '#c7ccd5', stroke: '#6b7380', sw: 1 }),
    // vạch tiêu theo góc quay thật
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => line(cx + Math.sin((i * Math.PI) / 4) * 30, cy - 2 - Math.cos((i * Math.PI) / 4) * 30, cx + Math.sin((i * Math.PI) / 4) * 34, cy - 2 - Math.cos((i * Math.PI) / 4) * 34, { stroke: '#2b2f36', sw: 1 })),
    circle(cx, cy - 2, 12, { fill: '#e9ecef', stroke: '#6b7380', sw: 1 }),
    angleLine(cx, cy - 2, 0, 22, '#e5382e', 2.6),
    rect(cx - 3, cy - 10, 6, 5, { r: 1, fill: '#4a5260', stroke: 'none' }),
    circle(cx, cy - 2, 3.4, { fill: '#2b2f36', stroke: 'none' }),
    rect(46, 142, 88, 30, { r: 3, fill: '#f4f5f7', stroke: '#8d95a1', sw: 0.8 }),
    text(90, 153, 'AC SERVO', { size: 6.5, weight: 800, fill: DK }),
    text(90, 163, '0.4 kW', { size: 6, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'power', suf: ' kW' } }),
    text(90, 171, '3000 rpm', { size: 5.2, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'rpm', suf: ' rpm' } }),
    ...terms(d),
  ];
}

/** Động cơ bước: mặt bích 42 mm, rôto có rãnh then quay theo góc. */
function stepperArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...bodyRect(w, h, '#3a3f47', '#14161a', '#2f6fe0'),
    rect(cx - 40, 26, 80, 80, { r: 7, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.3 }),
    rect(cx - 40, 26, 80, 80, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
    ...[[cx - 32, 34], [cx + 32, 34], [cx - 32, 98], [cx + 32, 98]].flatMap(([x, y]) => bolt(x, y)),
    circle(cx, 66, 28, { fill: '#8d95a1', stroke: '#2b2f36', sw: 1 }),
    circle(cx, 66, 22, { fill: '#c7ccd5', stroke: '#6b7380', sw: 1 }),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => line(cx + Math.sin((i * Math.PI) / 6) * 17, 66 - Math.cos((i * Math.PI) / 6) * 17, cx + Math.sin((i * Math.PI) / 6) * 22, 66 - Math.cos((i * Math.PI) / 6) * 22, { stroke: '#8d95a1', sw: 1 })),
    circle(cx, 66, 9, { fill: '#e9ecef', stroke: '#6b7380', sw: 1 }),
    angleLine(cx, 66, 0, 15, '#2f6fe0', 2.6),
    circle(cx, 66, 2.6, { fill: '#2b2f36', stroke: 'none' }),
    text(cx, 108, 'Stepper NEMA', { size: 5.6, weight: 700, fill: '#aeb4bd' }),
    ...terms(d),
  ];
}

/** Driver động cơ bước: tản nhiệt có lá, công tắc DIP vi bước, đèn PWR/RUN/ALM theo trạng thái. */
function stepperDriverArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [
    ...bodyRect(w, h, '#27324a', '#11151b', '#2f6fe0'),
    rect(40, 22, 80, 22, { r: 3, fill: '#0c0f14', stroke: '#000', sw: 1 }),
    text(80, 36, 'STEPPER DRIVER', { size: 6, weight: 800, fill: '#7aa8ff' }),
  ];
  // công tắc DIP vi bước
  out.push(rect(44, 54, 72, 16, { r: 2, fill: '#1c2233', stroke: '#0b0c0e', sw: 1 }));
  for (let i = 0; i < 6; i++) out.push(rect(48 + i * 11, 57, 8, 10, { r: 1.5, fill: i % 2 ? '#e9ecef' : '#7d8591', stroke: '#2b2f36', sw: 0.6 }));
  out.push(text(80, 79, 'MICROSTEP', { size: 4.6, weight: 700, fill: '#9aa8c4' }));
  // tản nhiệt
  for (let i = 0; i < 10; i++) out.push(rect(46 + i * 7.4, 88, 4.4, 84, { r: 1.2, fill: '#10131a', stroke: '#000', sw: 0.5 }));
  out.push(
    ...lamp(50, 190, '#4ade80', 'pwr'), text(60, 192.4, 'PWR', { size: 5, weight: 700, fill: '#9aa8c4', anchor: 'start' }),
    ...lamp(90, 190, '#4ade80', 'run'), text(100, 192.4, 'RUN', { size: 5, weight: 700, fill: '#9aa8c4', anchor: 'start' }),
    ...lamp(125, 190, '#ff3b30', 'alm'), text(133, 192.4, 'ALM', { size: 5, weight: 700, fill: '#9aa8c4', anchor: 'start' }),
    ...terms(d),
  );
  return out;
}

/** Driver servo: màn 7 đoạn hiện tốc độ, bốn phím, đèn PWR/RUN/ALM, khe tản nhiệt. */
function servoDriveArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const out: Shape[] = [
    ...bodyRect(w, h, '#2e4a3a', '#11151b', '#2ea55b'),
    rect(36, 24, w - 72, 30, { r: 3, fill: '#0c140f', stroke: '#000', sw: 1 }),
    text(cx, 34, 'SERVO DRIVE', { size: 5.5, weight: 800, fill: '#7be0a0' }),
    text(cx, 48, '----', { size: 14, weight: 800, fill: '#ff5a3a', bind: { src: 'readout' } }),
    rect(36, 24, w - 72, 30, { r: 3, fill: 'url(#bx-gloss)', stroke: 'none' }),
  ];
  ['MODE', '▲', '▼', 'SET'].forEach((s, i) => out.push(rect(38 + i * 20, 62, 16, 10, { r: 2.5, fill: '#6b7380', stroke: '#14161a', sw: 0.8 }), text(46 + i * 20, 69.4, s, { size: 4.4, weight: 700, fill: '#e9ecef' })));
  out.push(
    ...lamp(48, 86, '#4ade80', 'pwr'), text(56, 88.4, 'PWR', { size: 4.8, weight: 700, fill: '#b9d8c4', anchor: 'start' }),
    ...lamp(80, 86, '#4ade80', 'run'), text(88, 88.4, 'RUN', { size: 4.8, weight: 700, fill: '#b9d8c4', anchor: 'start' }),
    ...lamp(112, 86, '#ff3b30', 'alm'), text(120, 88.4, 'ALM', { size: 4.8, weight: 700, fill: '#b9d8c4', anchor: 'start' }),
  );
  for (let i = 0; i < 7; i++) out.push(rect(46, 104 + i * 6, w - 92, 2, { r: 1, fill: 'rgba(0,0,0,0.35)', stroke: 'none' }));
  out.push(...terms(d));
  return out;
}

/** Phanh điện từ: đĩa phanh, hai má kẹp, cuộn dây đồng. Có điện thì má nhả ra (phanh nhả). */
function brakeArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2, cy = 70;
  const pad = (dir: number): Shape =>
    ({ ...rect(cx + dir * 38 - 5, cy - 16, 10, 32, { r: 2, fill: '#5a3a1e', stroke: '#2b1a0a', sw: 1, on: { fill: '#7a5a3a' } }), move: { off: {}, on: { dx: dir * 6 }, cx, cy, ms: 160, ease: 'spring' } }) as Shape;
  return [
    ...bodyRect(w, h, '#c9ced6', '#5a6472', '#f2c230'),
    circle(cx, cy, 36, { fill: '#8d95a1', stroke: '#3a3f47', sw: 1.4 }),
    circle(cx, cy, 30, { fill: '#aab1bb', stroke: '#6b7380', sw: 1 }),
    ...[0, 1, 2, 3, 4, 5].map((i) => line(cx + Math.sin((i * Math.PI) / 3) * 10, cy - Math.cos((i * Math.PI) / 3) * 10, cx + Math.sin((i * Math.PI) / 3) * 28, cy - Math.cos((i * Math.PI) / 3) * 28, { stroke: '#6b7380', sw: 1 })),
    circle(cx, cy, 9, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    pad(-1), pad(1),
    // cuộn dây đồng ở cạnh
    rect(14, 28, 14, 56, { r: 3, fill: '#b9772f', stroke: '#6b3f12', sw: 1 }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => line(16, 33 + i * 7, 26, 33 + i * 7, { stroke: '#e2a560', sw: 1 })),
    { ...rect(14, 28, 14, 56, { r: 3, fill: 'none', stroke: 'rgba(255,176,46,0)', sw: 2, on: { stroke: '#ffb02e' } }), fade: 250 } as Shape,
    lampOn(w - 18, 22, '#4ade80'),
    text(cx, h - 10, 'PHANH ĐIỆN TỪ', { size: 6, weight: 800, fill: DK }),
    ...terms(d),
  ];
}

/** Lưỡi tiếp điểm chính trong cửa sổ: nhấc lên khi nhả, đóng khi có điện. */
const mainBlade = (x: number, y0: number, y1: number, hot = '#ffb02e'): Shape[] => [
  line(x, y0 - 6, x, y0, { stroke: '#c9ced6', sw: 2.6 }),
  line(x, y1, x, y1 + 6, { stroke: '#c9ced6', sw: 2.6 }),
  circle(x, y1, 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
  { ...line(x, y0, x, y1, { stroke: '#8d95a1', sw: 3.4, on: { stroke: hot } }), move: { off: { rot: -24 }, on: {}, cx: x, cy: y0, ms: 130, ease: 'spring' }, fade: 120 } as Shape,
  circle(x, y0, 2.4, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
];

/** DOL: contactor có cửa sổ ba lưỡi và rơ le nhiệt có cờ báo; đèn ON theo cuộn dây. */
function dolArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  return [
    ...bodyRect(w, h, '#dfe3e8', '#6b7684', '#4d7fcb'),
    rect(34, 24, 82, 38, { r: 4, fill: '#2e343d', stroke: '#1b1f25', sw: 1.2 }),
    ...[52, 75, 98].flatMap((x) => mainBlade(x, 32, 52)),
    rect(34, 24, 82, 38, { r: 4, fill: 'url(#bx-gloss)', stroke: 'none' }),
    rect(34, 68, 82, 34, { r: 3, fill: '#f7f8fa', stroke: '#8d95a1', sw: 0.8 }),
    text(75, 79, 'DOL', { size: 9, weight: 800, fill: DK }),
    text(75, 88, 'Khởi động trực tiếp', { size: 4.8, weight: 700, fill: '#4a5260' }),
    text(75, 96, '220 V AC', { size: 4.8, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'coilVoltage' } }),
    lampOn(w - 14, 70, '#4ade80', 3.4),
    ...terms(d),
  ];
}

/** Khởi động mềm: thang 5 vạch tiến độ tăng tốc, đèn RUN/BYPASS/FAULT, hai núm chỉnh. */
function softArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [
    ...bodyRect(w, h, '#2f4a7a', '#11151b', '#f2c230'),
    rect(34, 22, 82, 20, { r: 3, fill: '#0c0f14', stroke: '#000', sw: 1 }),
    text(75, 35, 'SOFT STARTER', { size: 6, weight: 800, fill: '#8fb8ff' }),
  ];
  ['r1', 'r2', 'r3', 'r4', 'r5'].forEach((f, i) => out.push(rect(40 + i * 14, 48, 11, 6, { r: 1, fill: '#1c2233', stroke: '#0b0c0e', sw: 0.6 }), { ...rect(40 + i * 14, 48, 11, 6, { r: 1, fill: i > 2 ? '#f2c230' : '#4ade80', stroke: '#0b0c0e', sw: 0.6 }), flag: f, fade: 180 } as Shape));
  out.push(
    text(75, 62, 'TIẾN ĐỘ TĂNG TỐC', { size: 4.4, weight: 700, fill: '#9aa8c4' }),
    ...lamp(46, 76, '#4ade80', 'run'), text(54, 78.4, 'RUN', { size: 4.6, weight: 700, fill: '#c6d4ee', anchor: 'start' }),
    ...lamp(76, 76, '#2f9bff', 'bypass'), text(84, 78.4, 'BYP', { size: 4.6, weight: 700, fill: '#c6d4ee', anchor: 'start' }),
    ...lamp(104, 76, '#ff3b30', 'fault'), text(111, 78.4, 'ERR', { size: 4.6, weight: 700, fill: '#c6d4ee', anchor: 'start' }),
    circle(54, 94, 6, { fill: '#cfd3da', stroke: '#14161a', sw: 1 }), line(54, 94, 54, 89, { stroke: '#1b1d21', sw: 1.6 }),
    circle(96, 94, 6, { fill: '#cfd3da', stroke: '#14161a', sw: 1 }), line(96, 94, 100, 91, { stroke: '#1b1d21', sw: 1.6 }),
    text(54, 106, 'T-UP', { size: 4.4, weight: 700, fill: '#9aa8c4' }), text(96, 106, 'KICK', { size: 4.4, weight: 700, fill: '#9aa8c4' }),
    ...terms(d),
  );
  return out;
}

/** Sao-tam giác: ba cửa sổ tiếp điểm (KM1 chính, KM2 tam giác, KM3 sao) và đồng hồ định thời. */
function starDeltaArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [...bodyRect(w, h, '#dfe3e8', '#6b7684', '#2ea55b')];
  [[28, 'KM1'], [86, 'KM2'], [144, 'KM3']].forEach(([x0, n]) => {
    out.push(rect(x0 as number, 24, 48, 34, { r: 4, fill: '#2e343d', stroke: '#1b1f25', sw: 1.2 }), ...[1, 2, 3].flatMap((i) => mainBlade((x0 as number) + i * 12, 31, 48)), text((x0 as number) + 24, 68, n as string, { size: 6, weight: 800, fill: DK }));
  });
  out.push(
    rect(34, 76, 152, 28, { r: 3, fill: '#f7f8fa', stroke: '#8d95a1', sw: 0.8 }),
    text(110, 88, 'Y / Δ', { size: 9, weight: 800, fill: DK }),
    text(110, 98, '6 s', { size: 5, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'delay', pre: 'Chuyển sau ', suf: ' s' } }),
    lampOn(w - 16, 82, '#4ade80', 3.4),
    ...terms(d),
  );
  return out;
}

export const DRIVE_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  servo: servoArt, stepper: stepperArt, stepper_driver: stepperDriverArt, servo_drive: servoDriveArt,
  brake: brakeArt, dol: dolArt, softstart: softArt, stardelta_starter: starDeltaArt,
};
