import { defineDevice } from '../build';
import { bot, left, right, top } from '../pins';
import type { DeviceDef, ParamDef, Shape } from '../../model/types';
import {
  at2d,
  body,
  led,
  screwsBottom,
  screwsLeft,
  screwsRight,
  screwsTop,
} from '../parts2d';
import { GENERIC_PLC, MODEL_PARAM, PLC_MODELS, modelNames } from '../models';
import { GOLD, GREEN, STEEL, STEEL_DK, box, circle, rect, text } from '../shapes';

/* ---------------------------- PLC ---------------------------- */

const plc = defineDevice({
  type: 'plc',
  name: 'PLC',
  en: 'programmable logic controller bộ lập trình',
  category: 'automation',
  prefix: 'PLC',
  size2d: { w: 180, h: 190 },
  sizeSch: { w: 240, h: 260 },
  pins: [
    top('L', 2),
    top('N', 3),
    left('I0', 1),
    left('I1', 2),
    left('I2', 3),
    left('I3', 4),
    left('IC', 5),
    right('Q0', 1),
    right('Q1', 2),
    right('Q2', 3),
    right('Q3', 4),
    bot('1L', 2),
  ],
  shapes2d: [
    ...body(180, 190, '#2d3138'),
    ...screwsTop(at2d([2, 3])),
    ...screwsBottom(at2d([2]), 190),
    ...screwsLeft(at2d([1, 2, 3, 4, 5])),
    ...screwsRight(at2d([1, 2, 3, 4]), 180),
    rect(34, 24, 112, 30, { r: 3, fill: '#1c1f24', stroke: STEEL_DK, sw: 1 }),
    text(90, 44, 'PLC', { size: 18, weight: 700, fill: '#e9ebef' }),
    led(46, 72, GREEN),
    text(60, 76, 'PWR', { size: 7, fill: STEEL, anchor: 'start' }),
    led(46, 92, GREEN),
    text(60, 96, 'RUN', { size: 7, fill: STEEL, anchor: 'start' }),
    text(90, 112, 'PLC', { size: 7, fill: STEEL, bind: { src: 'param', key: 'model' } }),
    text(90, 130, 'ĐẦU VÀO  I0-I3', { size: 8, fill: STEEL, bind: { src: 'param', key: 'ioIn', pre: 'ĐẦU VÀO  ' } }),
    text(90, 146, 'ĐẦU RA  Q0-Q3 (RƠ LE)', { size: 8, fill: STEEL, bind: { src: 'param', key: 'ioOut', pre: 'ĐẦU RA  ' } }),
  ],
  shapesSch: box(240, 260, 'PLC', 'Bộ lập trình'),
  params: [
    { key: MODEL_PARAM, label: 'Hãng / mẫu', kind: 'select', default: GENERIC_PLC, options: modelNames(PLC_MODELS) },
    { key: 'ioIn', label: 'Dải ngõ vào', kind: 'text', default: 'I0 - I3', hidden: true },
    { key: 'ioOut', label: 'Dải ngõ ra', kind: 'text', default: 'Q0 - Q3 (RƠ LE)', hidden: true },
    {
      key: 'supply',
      label: 'Nguồn cấp',
      kind: 'select',
      default: '220 V AC',
      options: ['220 V AC', '24 V DC'],
    },
    {
      key: 'program',
      label: 'Chương trình',
      kind: 'multiline',
      default: '',
    },
  ],
  specs: [
    ['Ngõ vào số', 'I0 - I3 (chung IC)'],
    ['Ngõ ra rơ le', 'Q0 - Q3 (chung 1L)'],
    ['Nguồn cấp', 'L, N'],
    ['Cú pháp', 'Q0 = (I0 OR Q0) AND NOT I1  (AND, OR, NOT, M0-M7, T1 = TON(I2, 5)); chọn hãng/mẫu để viết địa chỉ theo hãng (X0/Y0, I0.0/Q0.0, %I0.0...)'],
  ],
  description:
    'Bộ điều khiển lập trình đọc trạng thái các ngõ vào I0-I3 và đóng/mở các ngõ ra rơ le Q0-Q3 theo chương trình. Mỗi dòng một lệnh dạng Q0 = biểu thức; T1 = TON(biểu thức, giây) là trễ đóng, TOF là trễ nhả. Ngõ vào nhận điện áp giữa Ix và IC; ngõ ra là tiếp điểm khô Qx nối với chung 1L.',
});

/* ---------------------------- Cảm biến ---------------------------- */

const sensorTypes = (options: string[]): ParamDef => ({
  key: 'kind',
  label: 'Kiểu ngõ ra',
  kind: 'select',
  default: options[0],
  options,
});

function sensor2d(bodyFill: string, tip: string, name: string): Shape[] {
  return [
    ...body(90, 130, '#2b2d33'),
    ...screwsBottom(at2d([0, 1, 2]), 130),
    rect(28, 8, 34, 80, { r: 7, fill: bodyFill, stroke: STEEL_DK, sw: 2 }),
    rect(32, 12, 26, 14, { r: 4, fill: tip, stroke: STEEL_DK, sw: 1 }),
    circle(45, 62, 4, { fill: '#3a3d44', stroke: STEEL_DK, sw: 1, on: { fill: GOLD } }),
    text(45, 106, name, { size: 8, fill: STEEL }),
  ];
}

const sensorPins = [bot('BN', 0), bot('BK', 1), bot('BU', 2)];

const proximity = defineDevice({
  type: 'proximity',
  name: 'Cảm biến tiệm cận',
  en: 'proximity sensor inductive',
  category: 'automation',
  prefix: 'BP',
  size2d: { w: 90, h: 130 },
  sizeSch: { w: 120, h: 100 },
  pins: sensorPins,
  shapes2d: sensor2d('#b79a4c', '#6b6f78', 'TIỆM CẬN'),
  shapesSch: box(120, 100, 'PROX', 'Tiệm cận'),
  params: [
    sensorTypes(['PNP - NO', 'PNP - NC', 'NPN - NO', 'NPN - NC']),
    { key: 'distance', label: 'Khoảng cách phát hiện', kind: 'number', default: 8, unit: 'mm', min: 1 },
  ],
  specs: [
    ['BN', 'Dây nâu: nguồn +'],
    ['BK', 'Dây đen: tín hiệu ra'],
    ['BU', 'Dây xanh dương: nguồn 0 V'],
  ],
  description:
    'Phát hiện vật kim loại ở gần không cần tiếp xúc. Khi có vật trong tầm, ngõ ra BK đổi trạng thái theo kiểu PNP/NPN và NO/NC.',
});

const photo = defineDevice({
  type: 'photo',
  name: 'Cảm biến quang',
  en: 'photoelectric sensor optical',
  category: 'automation',
  prefix: 'BP',
  size2d: { w: 90, h: 130 },
  sizeSch: { w: 120, h: 100 },
  pins: sensorPins,
  shapes2d: sensor2d('#d9622b', '#1b1d21', 'QUANG'),
  shapesSch: box(120, 100, 'PHOTO', 'Quang'),
  params: [
    sensorTypes(['PNP - NO', 'PNP - NC', 'NPN - NO', 'NPN - NC']),
    { key: 'distance', label: 'Khoảng cách phát hiện', kind: 'number', default: 300, unit: 'mm', min: 1 },
  ],
  specs: [
    ['BN', 'Dây nâu: nguồn +'],
    ['BK', 'Dây đen: tín hiệu ra'],
    ['BU', 'Dây xanh dương: nguồn 0 V'],
  ],
  description:
    'Phát hiện vật bằng chùm sáng. Khi chùm sáng bị che hoặc phản xạ, ngõ ra BK đổi trạng thái.',
});

const temperature = defineDevice({
  type: 'temperature',
  name: 'Cảm biến nhiệt độ',
  en: 'temperature sensor pt100 thermocouple',
  category: 'automation',
  prefix: 'BT',
  size2d: { w: 60, h: 120 },
  sizeSch: { w: 80, h: 100 },
  pins: [bot('1', 0), bot('2', 1)],
  shapes2d: [
    ...body(60, 120, '#2b2d33'),
    ...screwsBottom(at2d([0, 1]), 120),
    rect(22, 6, 16, 72, { r: 6, fill: '#c9ced6', stroke: STEEL_DK, sw: 2 }),
    circle(30, 86, 9, { fill: '#ef4444', stroke: STEEL_DK, sw: 1.5, on: { fill: GOLD } }),
  ],
  shapesSch: box(80, 100, 'θ', 'PT100'),
  params: [
    {
      key: 'kind',
      label: 'Loại cảm biến',
      kind: 'select',
      default: 'PT100',
      options: ['PT100', 'Cặp nhiệt K', 'NTC 10k'],
    },
    { key: 'temperature', label: 'Nhiệt độ hiện tại', kind: 'number', default: 25, unit: '°C' },
  ],
  specs: [['Đầu ra', 'Hai chân 1 và 2']],
  description:
    'Đo nhiệt độ: điện trở (hoặc điện áp) giữa hai chân 1-2 thay đổi theo nhiệt độ, nối tới bộ điều khiển nhiệt độ.',
});

export const automationDevices: DeviceDef[] = [plc, proximity, photo, temperature];
