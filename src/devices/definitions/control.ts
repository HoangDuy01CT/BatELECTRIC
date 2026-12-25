import { defineDevice } from '../build';
import { bot, left, right, top } from '../pins';
import type { DeviceDef, ParamDef, Shape } from '../../model/types';
import {
  at2d,
  body,
  label,
  led,
  screwsBottom,
  screwsLeft,
  screwsRight,
  screwsTop,
} from '../parts2d';
import { G } from '../gradients';
import {
  GOLD,
  GREEN,
  INK,
  STEEL,
  STEEL_DK,
  box,
  changeover,
  circle,
  coil,
  contact,
  line,
  path,
  rect,
  text,
} from '../shapes';

const coilVoltage: ParamDef = {
  key: 'coilVoltage',
  label: 'Điện áp cuộn dây',
  kind: 'select',
  default: '220 V AC',
  options: ['24 V DC', '24 V AC', '110 V AC', '220 V AC', '380 V AC'],
};


/* ------------------------------ Contactor ------------------------------ */

const contactor = defineDevice({
  type: 'contactor',
  name: 'Contactor 3P',
  en: 'khởi động từ contactor khoi dong tu',
  category: 'control',
  prefix: 'KM',
  size2d: { w: 150, h: 140 },
  sizeSch: { w: 240, h: 140 },
  pins: [
    top('1', 1, '1/L1'),
    top('3', 2, '3/L2'),
    top('5', 3, '5/L3'),
    top('A1', 4),
    bot('2', 1, '2/T1'),
    bot('4', 2, '4/T2'),
    bot('6', 3, '6/T3'),
    bot('A2', 4),
    left('21', 1),
    left('22', 2),
    right('13', 1),
    right('14', 2),
  ],
  shapes2d: [
    rect(0, 0, 150, 140, { r: 7, fill: G.white, stroke: '#8d95a1', sw: 1.6 }),
    rect(0, 0, 150, 22, { r: 7, fill: G.grey, stroke: 'none' }),
    rect(0, 118, 150, 22, { r: 7, fill: G.grey, stroke: 'none' }),
    ...screwsTop(at2d([1, 2, 3, 4])),
    ...screwsBottom(at2d([1, 2, 3, 4]), 140),
    ...screwsLeft(at2d([1, 2])),
    ...screwsRight(at2d([1, 2]), 150),
    rect(24, 30, 102, 80, { r: 4, fill: '#1d2430', stroke: '#0b0e13', sw: 1 }),
    ...[0, 1, 2].map((i) => rect(30 + i * 32, 38, 26, 42, { r: 3, fill: '#2f6fbf', stroke: '#14407a', sw: 1, on: { fill: '#58b6ff' } })),
    rect(30, 84, 90, 3, { fill: 'rgba(255,255,255,0.18)' }),
    text(75, 100, 'CONTACTOR 3P', { size: 8, weight: 700, fill: '#ffffff' }),
    text(103, 104, 'HÚT', { size: 6, weight: 700, fill: '#7dff9c', show: 'on' }),
  ],
  shapesSch: [
    ...[60, 100, 140].flatMap((x) => contact(x, 0, 140, 'NO')),
    line(60, 70, 166, 70, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    ...coil(180, 0, 140),
    // tiếp điểm phụ NC (21-22) bên trái
    line(0, 60, 20, 60),
    line(20, 100, 0, 100),
    ...contact(20, 60, 100, 'NC'),
    // tiếp điểm phụ NO (13-14) bên phải
    line(240, 60, 220, 60),
    line(220, 100, 240, 100),
    ...contact(220, 60, 100, 'NO'),
  ],
  params: [
    coilVoltage,
    { key: 'rating', label: 'Dòng định mức (AC-3)', kind: 'number', default: 25, unit: 'A', min: 1 },
  ],
  specs: [
    ['Số cực chính', '3 NO'],
    ['Tiếp điểm phụ', '1 NO (13-14) + 1 NC (21-22)'],
    ['Cuộn dây', 'A1 - A2'],
  ],
  description:
    'Khi cuộn dây A1-A2 có điện, lõi từ hút làm 3 tiếp điểm chính (1-2, 3-4, 5-6) và tiếp điểm phụ NO (13-14) đóng, tiếp điểm phụ NC (21-22) mở. Mất điện cuộn dây thì mọi tiếp điểm trở về trạng thái ban đầu.',
});

/* ------------------------------ Relay trung gian ------------------------------ */

const relay = defineDevice({
  type: 'relay',
  name: 'Relay trung gian',
  en: 'relay intermediate trung gian',
  category: 'control',
  prefix: 'KA',
  size2d: { w: 210, h: 110 },
  sizeSch: { w: 280, h: 130 },
  pins: [
    top('A1', 0),
    top('11', 2),
    top('21', 5),
    bot('A2', 0),
    bot('12', 1),
    bot('14', 3),
    bot('22', 4),
    bot('24', 6),
  ],
  shapes2d: [
    ...body(210, 110, '#2f4a66'),
    ...screwsTop(at2d([0, 2, 5])),
    ...screwsBottom(at2d([0, 1, 3, 4, 6]), 110),
    rect(22, 24, 166, 62, { r: 3, fill: '#1c2a3a', stroke: STEEL_DK, sw: 1 }),
    ...label(105, 46, ['RELAY TRUNG GIAN', '2 tiếp điểm chuyển (2CO)']),
    led(40, 72, GREEN),
  ],
  shapesSch: [
    ...coil(20, 0, 130),
    line(34, 65, 100, 65, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    ...changeover(100, 60, 140, 0, 130),
    line(100, 65, 234, 65, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    ...changeover(220, 180, 260, 0, 130),
  ],
  params: [
    coilVoltage,
    { key: 'rating', label: 'Dòng tiếp điểm', kind: 'number', default: 10, unit: 'A', min: 1 },
  ],
  specs: [
    ['Tiếp điểm', '2 chuyển mạch (11-12-14, 21-22-24)'],
    ['Cuộn dây', 'A1 - A2'],
  ],
  description:
    'Khi cuộn dây A1-A2 có điện, mỗi tiếp điểm chuyển mạch đổi từ COM-NC (11-12, 21-22) sang COM-NO (11-14, 21-24). Dùng để nhân tiếp điểm và cách ly mạch điều khiển.',
});

/* ------------------------------ Relay nhiệt ------------------------------ */

const bimetal = (x: number): Shape[] => [
  line(x, 0, x, 38),
  rect(x - 10, 38, 20, 64, { r: 2, stroke: INK, sw: 2, fill: 'transparent', on: { stroke: GOLD } }),
  path(`M${x} 44 L${x - 6} 56 L${x + 6} 70 L${x - 6} 84 L${x} 96`, {
    stroke: INK,
    sw: 1.5,
    fill: 'none',
  }),
  line(x, 102, x, 140),
];

const thermal = defineDevice({
  type: 'thermal',
  name: 'Relay nhiệt',
  en: 'thermal overload relay rơ le nhiệt',
  category: 'control',
  prefix: 'FR',
  size2d: { w: 120, h: 130 },
  sizeSch: { w: 200, h: 140 },
  pins: [
    top('1', 1, '1/L1'),
    top('3', 2, '3/L2'),
    top('5', 3, '5/L3'),
    bot('2', 1, '2/T1'),
    bot('4', 2, '4/T2'),
    bot('6', 3, '6/T3'),
    left('97', 1),
    left('98', 2),
    right('95', 1),
    right('96', 2),
  ],
  shapes2d: [
    ...body(120, 130, '#4a5058'),
    ...screwsTop(at2d([1, 2, 3])),
    ...screwsBottom(at2d([1, 2, 3]), 130),
    ...screwsLeft(at2d([1, 2])),
    ...screwsRight(at2d([1, 2]), 120),
    circle(60, 52, 22, { fill: '#c9772a', stroke: STEEL_DK, sw: 2 }),
    line(60, 52, 72, 40, { stroke: '#1b1d21', sw: 3 }),
    ...label(60, 90, ['RELAY NHIỆT']),
    rect(40, 100, 40, 10, { r: 2, fill: '#2a2d33', stroke: STEEL_DK, sw: 1 }),
    text(60, 108, 'TEST/RESET', { size: 6, fill: STEEL }),
  ],
  shapesSch: [
    ...[60, 100, 140].flatMap(bimetal),
    line(60, 70, 140, 70, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    // tiếp điểm phụ NO (97-98)
    line(0, 60, 20, 60),
    line(20, 100, 0, 100),
    ...contact(20, 60, 100, 'NO'),
    // tiếp điểm phụ NC (95-96): cắt mạch điều khiển khi quá tải
    line(200, 60, 180, 60),
    line(180, 100, 200, 100),
    ...contact(180, 60, 100, 'NC'),
  ],
  params: [
    { key: 'setting', label: 'Dòng đặt', kind: 'number', default: 10, unit: 'A', min: 0.1 },
    {
      key: 'class',
      label: 'Cấp ngắt',
      kind: 'select',
      default: 'Class 10A',
      options: ['Class 10A', 'Class 20', 'Class 30'],
    },
    {
      key: 'autoTrip',
      label: 'Tự nhảy (mô phỏng): theo dòng thật / Bật = theo thời gian chạy',
      kind: 'select',
      default: 'Theo dòng thật',
      options: ['Theo dòng thật', 'Bật', 'Tắt'],
    },
    { key: 'tripAfter', label: 'Nhảy sau (chỉ khi chọn "Bật")', kind: 'number', default: 10, unit: 's', min: 1 },
    { key: 'reset', label: 'Cách reset sau khi nhảy', kind: 'select', default: 'Thủ công', options: ['Thủ công', 'Tự động sau khi nguội'] },
    { key: 'coolTime', label: 'Thời gian nguội để tự reset', kind: 'number', default: 30, unit: 's', min: 5 },
  ],
  specs: [
    ['Mạch chính', '3 cực (1-2, 3-4, 5-6)'],
    ['Tiếp điểm phụ', '1 NC (95-96) + 1 NO (97-98)'],
  ],
  description:
    'Bảo vệ quá tải động cơ: khi dòng vượt dòng đặt trong thời gian dài, thanh lưỡng kim nóng lên làm tiếp điểm NC (95-96) mở, NO (97-98) đóng, ngắt cuộn dây contactor.',
});

/* ------------------------------ Timer ------------------------------ */

const timer = defineDevice({
  type: 'timer',
  name: 'Timer (relay thời gian)',
  en: 'timer on-delay relay thời gian',
  category: 'control',
  prefix: 'KT',
  size2d: { w: 150, h: 130 },
  sizeSch: { w: 200, h: 130 },
  pins: [top('A1', 0), top('15', 3), bot('A2', 0), bot('16', 2), bot('18', 4)],
  shapes2d: [
    ...body(150, 130, '#3a3d44'),
    ...screwsTop(at2d([0, 3])),
    ...screwsBottom(at2d([0, 2, 4]), 130),
    circle(75, 56, 26, { fill: '#1d1f23', stroke: STEEL_DK, sw: 2 }),
    circle(75, 56, 20, { fill: '#cfd3da', stroke: STEEL_DK, sw: 1 }),
    line(75, 56, 88, 42, { stroke: '#1b1d21', sw: 3 }),
    ...label(75, 98, ['TIMER ON-DELAY']),
    led(130, 20, GOLD),
  ],
  shapesSch: [
    ...coil(20, 0, 130, 'T'),
    line(34, 65, 140, 65, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    ...changeover(140, 100, 180, 0, 130),
  ],
  params: [
    {
      key: 'mode',
      label: 'Chế độ',
      kind: 'select',
      default: 'ON-delay',
      options: ['ON-delay', 'OFF-delay'],
    },
    { key: 'delay', label: 'Thời gian đặt', kind: 'number', default: 5, unit: 's', min: 0.1 },
    coilVoltage,
  ],
  specs: [
    ['Tiếp điểm', '1 chuyển mạch (15-16-18)'],
    ['Cuộn dây', 'A1 - A2'],
  ],
  description:
    'Chế độ ON-delay: sau khi cuộn dây A1-A2 có điện và đủ thời gian đặt, tiếp điểm đổi từ 15-16 sang 15-18. Mất điện cuộn dây thì tiếp điểm trở về ngay.',
});

/* ------------------------------ Relay bảo vệ ------------------------------ */

const protection = defineDevice({
  type: 'protection',
  name: 'Relay bảo vệ (mất pha)',
  en: 'phase failure relay bảo vệ thứ tự pha',
  category: 'control',
  prefix: 'KP',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [
    top('L1', 0),
    top('L2', 1),
    top('L3', 2),
    bot('11', 0),
    bot('12', 1),
    bot('14', 2),
  ],
  shapes2d: [
    ...body(90, 110, '#3f3a52'),
    ...screwsTop(at2d([0, 1, 2])),
    ...screwsBottom(at2d([0, 1, 2]), 110),
    ...label(45, 46, ['RELAY', 'BẢO VỆ PHA']),
    led(45, 82, GREEN),
  ],
  shapesSch: box(120, 100, 'KP', 'Bảo vệ pha'),
  params: [
    { key: 'voltage', label: 'Điện áp giám sát', kind: 'number', default: 380, unit: 'V', min: 1 },
  ],
  specs: [
    ['Ngõ vào', 'L1, L2, L3'],
    ['Ngõ ra', '1 chuyển mạch (11-12-14)'],
  ],
  description:
    'Giám sát 3 pha. Khi đủ pha và đúng thứ tự pha, tiếp điểm đóng 11-14; khi mất pha hoặc đảo pha thì chuyển về 11-12.',
});

export const controlDevices: DeviceDef[] = [contactor, relay, thermal, timer, protection];
