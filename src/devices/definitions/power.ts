import { fan, motorBody, plate } from '../motors2d';
import { defineDevice } from '../build';
import { bot, left, top } from '../pins';
import type { DeviceDef, Shape } from '../../model/types';
import { at2d, body, label, led, screwsBottom, screwsLeft, screwsTop } from '../parts2d';
import { motorElec } from './loads';
import { GOLD, GREEN, INK, STEEL_DK, circle, line, path, rect, text } from '../shapes';

const ringStyle = {
  stroke: INK,
  sw: 2,
  fill: 'transparent',
  on: { stroke: GOLD, fill: 'rgba(242,194,48,0.16)' },
};

/** Điểm trên đường tròn đối diện chân (dùng nối chân tới vòng tròn ký hiệu). */
function onCircleBottom(cx: number, cy: number, r: number, x: number, clampTo: number) {
  const tx = cx + Math.max(-clampTo, Math.min(clampTo, x - cx));
  const ty = cy + Math.sqrt(r * r - (tx - cx) ** 2);
  return { tx, ty };
}

/* ---------------------------- Động cơ ---------------------------- */

const motor3 = defineDevice({
  type: 'motor3',
  name: 'Động cơ 3 pha',
  en: 'three phase motor động cơ không đồng bộ',
  category: 'power',
  prefix: 'M',
  size2d: { w: 150, h: 150 },
  sizeSch: { w: 200, h: 160 },
  pins: [
    top('U1', 1),
    top('V1', 2),
    top('W1', 3),
    bot('W2', 1),
    bot('U2', 2),
    bot('V2', 3),
    left('PE', 2),
  ],
  shapes2d: [
    ...motorBody(22, 28, 118, 98),
    ...plate(62, 40, 72, 38, ['3-Phase', 'Motor 3~']),
    ...fan(52, 100, 30, 0.9),
    ...screwsTop(at2d([1, 2, 3])),
    ...screwsBottom(at2d([1, 2, 3]), 150),
    ...screwsLeft(at2d([2])),
  ],
  shapesSch: [
    circle(100, 80, 50, ringStyle),
    { ...circle(100, 80, 56, { stroke: GOLD, sw: 2.5 }), dash: '12 18', show: 'on', cls: 'spin' } as Shape,
    text(100, 78, 'M', { size: 24, weight: 700 }),
    text(100, 100, '3~', { size: 13 }),
    line(60, 0, 60, 50),
    line(100, 0, 100, 30),
    line(140, 0, 140, 50),
    line(60, 160, 60, 110),
    line(100, 160, 100, 130),
    line(140, 160, 140, 110),
    line(0, 100, 54, 100),
  ],
  params: [
    { key: 'power', label: 'Công suất', kind: 'number', default: 2.2, unit: 'kW', min: 0.1 },
    {
      key: 'connection',
      label: 'Điện áp / kiểu đấu',
      kind: 'select',
      default: '380 V Δ',
      options: ['380 V Δ', '220 V Δ / 380 V Y', '660 V Y'],
    },
    { key: 'speed', label: 'Tốc độ', kind: 'number', default: 1450, unit: 'vòng/phút', min: 1 },
    ...motorElec(),
  ],
  specs: [
    ['Cuộn dây', 'U1-U2, V1-V2, W1-W2'],
    ['Cách đấu', 'Sao (Y) hoặc tam giác (Δ) bằng cách nối 6 đầu cực'],
  ],
  description:
    'Động cơ không đồng bộ 3 pha có 6 đầu cực. Cấp điện 3 pha vào U1, V1, W1 thì quay; đổi thứ tự hai pha sẽ đảo chiều quay. Nối sao hoặc tam giác tuỳ điện áp.',
});

const motor1 = defineDevice({
  type: 'motor1',
  name: 'Động cơ 1 pha',
  en: 'single phase motor động cơ một pha',
  category: 'power',
  prefix: 'M',
  size2d: { w: 120, h: 130 },
  sizeSch: { w: 160, h: 140 },
  pins: [top('L', 1), top('N', 2), left('PE', 1)],
  shapes2d: [
    ...motorBody(20, 26, 94, 84),
    ...plate(50, 36, 60, 30, ['1-Phase', 'Motor 1~'], 7),
    ...fan(42, 86, 26, 0.9),
    ...screwsTop(at2d([1, 2])),
    ...screwsLeft(at2d([1])),
  ],
  shapesSch: [
    circle(80, 70, 40, ringStyle),
    { ...circle(80, 70, 46, { stroke: GOLD, sw: 2.5 }), dash: '10 16', show: 'on', cls: 'spin' } as Shape,
    text(80, 68, 'M', { size: 22, weight: 700 }),
    text(80, 88, '1~', { size: 12 }),
    line(60, 0, 60, 35),
    line(100, 0, 100, 35),
    line(0, 60, 41, 60),
  ],
  params: [
    { key: 'power', label: 'Công suất', kind: 'number', default: 0.75, unit: 'kW', min: 0.05 },
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 220, unit: 'V', min: 1 },
    ...motorElec(0.8, 0.7, 5),
  ],
  specs: [['Đầu cực', 'L, N, PE']],
  description: 'Động cơ 1 pha cấp điện qua hai đầu L và N, vỏ nối đất PE.',
});

/* ---------------------------- Máy biến áp ---------------------------- */

const transformer = defineDevice({
  type: 'transformer',
  name: 'Máy biến áp 1 pha',
  en: 'transformer biến áp',
  category: 'power',
  prefix: 'T',
  size2d: { w: 120, h: 130 },
  sizeSch: { w: 160, h: 160 },
  pins: [top('1U1', 1), top('2U1', 2), bot('1U2', 1), bot('2U2', 2)],
  shapes2d: [
    ...body(120, 130, '#3b3e45'),
    ...screwsTop(at2d([1, 2])),
    ...screwsBottom(at2d([1, 2]), 130),
    rect(18, 34, 84, 62, { r: 3, fill: '#565b64', stroke: STEEL_DK, sw: 1.5 }),
    rect(26, 42, 28, 46, { r: 3, fill: '#b5651d', stroke: '#6b3b0f', sw: 1.5 }),
    rect(66, 42, 28, 46, { r: 3, fill: '#c8872e', stroke: '#6b3b0f', sw: 1.5 }),
    text(40, 112, 'SƠ CẤP', { size: 8, fill: '#c3c8d0' }),
    text(80, 112, 'THỨ CẤP', { size: 8, fill: '#c3c8d0' }),
  ],
  shapesSch: [
    circle(60, 80, 28, ringStyle),
    circle(100, 80, 28, ringStyle),
    line(60, 0, 60, 52),
    line(100, 0, 100, 52),
    line(60, 160, 60, 108),
    line(100, 160, 100, 108),
  ],
  params: [
    { key: 'primary', label: 'Điện áp sơ cấp', kind: 'number', default: 380, unit: 'V', min: 1 },
    { key: 'secondary', label: 'Điện áp thứ cấp', kind: 'number', default: 220, unit: 'V', min: 1 },
    { key: 'power', label: 'Công suất', kind: 'number', default: 100, unit: 'VA', min: 1 },
  ],
  specs: [
    ['Sơ cấp', '1U1 - 1U2'],
    ['Thứ cấp', '2U1 - 2U2'],
  ],
  description:
    'Biến đổi điện áp xoay chiều theo tỉ số vòng dây. Cấp điện sơ cấp 1U1-1U2, lấy điện áp ra ở thứ cấp 2U1-2U2.',
});

/* ---------------------------- Nguồn ---------------------------- */

function sourceLeads(
  cx: number,
  cy: number,
  r: number,
  h: number,
  xs: number[],
  clampTo: number,
): Shape[] {
  return xs.map((x) => {
    const { tx, ty } = onCircleBottom(cx, cy, r, x, clampTo);
    return path(`M${x} ${h} L${x} ${cy + r + 14} L${tx.toFixed(1)} ${ty.toFixed(1)}`, {
      stroke: INK,
      sw: 2,
      fill: 'none',
    });
  });
}

const source3 = defineDevice({
  type: 'source_ac3',
  name: 'Nguồn AC 3 pha',
  en: 'three phase supply nguồn 380V 3 pha',
  category: 'power',
  prefix: 'G',
  size2d: { w: 150, h: 110 },
  sizeSch: { w: 200, h: 140 },
  pins: [bot('L1', 0), bot('L2', 1), bot('L3', 2), bot('N', 3), bot('PE', 4)],
  shapes2d: [
    ...body(150, 110, '#4a4d56'),
    ...screwsBottom(at2d([0, 1, 2, 3, 4]), 110),
    ...label(75, 36, ['NGUỒN AC 3 PHA', '380 V • 50 Hz']),
    led(75, 70, GREEN),
  ],
  shapesSch: [
    circle(100, 50, 36, ringStyle),
    text(100, 56, '3~', { size: 18, weight: 700 }),
    ...sourceLeads(100, 50, 36, 140, [20, 60, 100, 140, 180], 28),
  ],
  params: [
    { key: 'voltage', label: 'Điện áp dây', kind: 'number', default: 380, unit: 'V', min: 1 },
    { key: 'frequency', label: 'Tần số', kind: 'number', default: 50, unit: 'Hz', min: 1 },
    { key: 'isc', label: 'Dòng ngắn mạch giả định tại nguồn', kind: 'number', default: 3, unit: 'kA', min: 0.1 },
  ],
  specs: [['Đầu ra', 'L1, L2, L3, N, PE']],
  description: 'Nguồn lưới 3 pha 4 dây có dây trung tính N và dây nối đất PE. Luôn có điện khi chạy mô phỏng.',
});

const source1 = defineDevice({
  type: 'source_ac1',
  name: 'Nguồn AC 1 pha',
  en: 'single phase supply nguồn 220V',
  category: 'power',
  prefix: 'G',
  size2d: { w: 120, h: 110 },
  sizeSch: { w: 160, h: 130 },
  pins: [bot('L', 1), bot('N', 2)],
  shapes2d: [
    ...body(120, 110, '#4a4d56'),
    ...screwsBottom(at2d([1, 2]), 110),
    ...label(60, 36, ['NGUỒN AC 1 PHA', '220 V • 50 Hz']),
    led(60, 70, GREEN),
  ],
  shapesSch: [
    circle(80, 45, 30, ringStyle),
    text(80, 53, '~', { size: 26, weight: 700 }),
    ...sourceLeads(80, 45, 30, 130, [60, 100], 20),
  ],
  params: [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 220, unit: 'V', min: 1 },
    { key: 'isc', label: 'Dòng ngắn mạch giả định tại nguồn', kind: 'number', default: 3, unit: 'kA', min: 0.1 },
    { key: 'frequency', label: 'Tần số', kind: 'number', default: 50, unit: 'Hz', min: 1 },
  ],
  specs: [['Đầu ra', 'L (pha), N (trung tính)']],
  description: 'Nguồn lưới 1 pha: L là dây pha, N là dây trung tính.',
});

const sourceDc = defineDevice({
  type: 'source_dc',
  name: 'Nguồn DC',
  en: 'dc supply battery nguồn một chiều 24V',
  category: 'power',
  prefix: 'G',
  size2d: { w: 120, h: 110 },
  sizeSch: { w: 160, h: 130 },
  pins: [bot('+', 1), bot('-', 2, '−')],
  shapes2d: [
    ...body(120, 110, '#4a4d56'),
    ...screwsBottom(at2d([1, 2]), 110),
    ...label(60, 36, ['NGUỒN DC', '24 V']),
    led(60, 70, GREEN),
  ],
  shapesSch: [
    circle(80, 45, 30, ringStyle),
    line(65, 40, 95, 40),
    line(65, 52, 95, 52, { dash: '5 3' }),
    ...sourceLeads(80, 45, 30, 130, [60, 100], 20),
  ],
  params: [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 24, unit: 'V', min: 1 },
    { key: 'isc', label: 'Dòng ngắn mạch giả định tại nguồn', kind: 'number', default: 3, unit: 'kA', min: 0.1 },
    { key: 'rin', label: 'Nội trở nguồn (bộ giải DC)', kind: 'number', default: 0.05, unit: 'Ω', min: 0.001 },
    { key: 'imax', label: 'Dòng định mức (báo quá tải)', kind: 'number', default: 10, unit: 'A', min: 0.1 },
  ],
  specs: [['Đầu ra', '+ và −']],
  description: 'Nguồn một chiều: đầu + là cực dương, đầu − là cực âm.',
});

export const powerDevices: DeviceDef[] = [motor3, motor1, transformer, source3, source1, sourceDc];
