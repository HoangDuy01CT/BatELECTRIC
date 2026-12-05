import { defineDevice } from '../build';
import { bot, top } from '../pins';
import type { DeviceDef, Shape } from '../../model/types';
import { G } from '../gradients';
import { at2d, body, screwsBottom, screwsTop, terminal } from '../parts2d';
import {
  GOLD,
  INK,
  STEEL,
  STEEL_DK,
  changeover,
  circle,
  contact,
  line,
  rect,
  text,
} from '../shapes';

/* ---------------------------- Nút nhấn ---------------------------- */

/** Tay nhấn nét đứt gắn vào tiếp điểm (thể hiện thao tác bằng tay). */
const pushActuator = (): Shape[] => [
  line(54, 51, 28, 51, { dash: '4 3', sw: 1.5, stroke: STEEL }),
  line(28, 41, 28, 61, { sw: 2.5 }),
];

/** Thân đen, vòng kim loại, núm nhấn tròn có bóng (xanh/đỏ), cực đồng trên và dưới. */
function pushButton2d(grad: string, pressed: string, title: string): Shape[] {
  return [
    rect(0, 0, 90, 110, { r: 8, fill: G.black, stroke: '#050607', sw: 1.6 }),
    rect(4, 4, 82, 102, { r: 6, fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
    ...terminal(45, 10),
    ...terminal(45, 100),
    circle(45, 55, 30, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(45, 55, 25, { fill: '#17191c' }),
    circle(45, 55, 21, { fill: grad, stroke: 'rgba(0,0,0,0.45)', sw: 1.2, on: { fill: pressed } }),
    ellipse2(38, 45),
    text(45, 59, title, { size: 8, weight: 700, fill: 'rgba(255,255,255,0.9)' }),
  ];
}
/** Vệt sáng bóng trên núm. */
const ellipse2 = (x: number, y: number): Shape => circle(x, y, 6, { fill: 'rgba(255,255,255,0.35)', show: 'off' });

const pbStart = defineDevice({
  type: 'pb_start',
  name: 'Nút nhấn START',
  en: 'push button start nút nhấn mở máy on',
  category: 'operator',
  prefix: 'SB',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('13', 1), bot('14', 1)],
  shapes2d: pushButton2d(G.green, '#1b6e3c', 'START'),
  shapesSch: [...contact(60, 0, 100, 'NO'), ...pushActuator()],
  params: [],
  specs: [
    ['Tiếp điểm', '1 NO (13-14)'],
    ['Kiểu', 'Nhấn nhả, tự trả về'],
  ],
  description:
    'Nút nhấn thường mở. Khi nhấn, tiếp điểm 13-14 đóng; khi nhả tay, lò xo đưa tiếp điểm về trạng thái hở.',
});

const pbStop = defineDevice({
  type: 'pb_stop',
  name: 'Nút nhấn STOP',
  en: 'push button stop nút nhấn dừng off',
  category: 'operator',
  prefix: 'SB',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('11', 1), bot('12', 1)],
  shapes2d: pushButton2d(G.red, '#7d1d1a', 'STOP'),
  shapesSch: [...contact(60, 0, 100, 'NC'), ...pushActuator()],
  params: [],
  specs: [
    ['Tiếp điểm', '1 NC (11-12)'],
    ['Kiểu', 'Nhấn nhả, tự trả về'],
  ],
  description:
    'Nút nhấn thường đóng. Khi nhấn, tiếp điểm 11-12 mở và cắt mạch; khi nhả tay, tiếp điểm trở về trạng thái kín.',
});

/* ---------------------------- Công tắc chọn / hành trình ---------------------------- */

const selector = defineDevice({
  type: 'selector',
  name: 'Công tắc chọn 2 vị trí',
  en: 'selector switch công tắc xoay',
  category: 'operator',
  prefix: 'SA',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('COM', 1), bot('P0', 0, '0'), bot('P1', 2, 'I')],
  shapes2d: [
    ...body(90, 110, '#33363d'),
    ...screwsTop(at2d([1])),
    ...screwsBottom(at2d([0, 2]), 110),
    circle(45, 52, 26, { fill: '#17191c', stroke: STEEL_DK, sw: 2 }),
    rect(37, 30, 16, 44, { r: 7, fill: '#e3e6ea', stroke: STEEL_DK, sw: 1.5 }),
    text(18, 90, '0', { size: 10, fill: STEEL }),
    text(72, 90, 'I', { size: 10, fill: STEEL }),
  ],
  shapesSch: [
    ...changeover(60, 20, 100, 0, 100),
    line(50, 56, 32, 56, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    line(32, 46, 32, 66, { sw: 2.5 }),
  ],
  params: [
    {
      key: 'initial',
      label: 'Vị trí ban đầu',
      kind: 'select',
      default: '0',
      options: ['0', 'I'],
    },
  ],
  specs: [
    ['Số vị trí', '2 (0 và I)'],
    ['Tiếp điểm', 'COM-P0 ở vị trí 0, COM-P1 ở vị trí I'],
  ],
  description:
    'Công tắc xoay giữ vị trí. Ở vị trí 0, COM nối với P0; xoay sang vị trí I, COM nối với P1.',
});

const limitSwitch = defineDevice({
  type: 'limit',
  name: 'Công tắc hành trình',
  en: 'limit switch công tắc hành trình',
  category: 'operator',
  prefix: 'SQ',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('COM', 1), bot('NC', 0), bot('NO', 2)],
  shapes2d: [
    ...body(90, 110, '#3d4a3a'),
    ...screwsTop(at2d([1])),
    ...screwsBottom(at2d([0, 2]), 110),
    rect(20, 28, 50, 46, { r: 4, fill: '#252b24', stroke: STEEL_DK, sw: 1.5 }),
    line(60, 40, 84, 22, { stroke: '#b9bec6', sw: 5 }),
    circle(84, 22, 9, { fill: '#8f949c', stroke: STEEL_DK, sw: 2, on: { fill: GOLD } }),
    text(40, 56, 'LS', { size: 11, weight: 700, fill: '#e3e6ea' }),
  ],
  shapesSch: [
    ...changeover(60, 20, 100, 0, 100),
    line(50, 56, 32, 56, { dash: '4 3', sw: 1.5, stroke: STEEL }),
    circle(26, 56, 6, { stroke: INK, sw: 2, fill: 'transparent' }),
  ],
  params: [
    {
      key: 'initial',
      label: 'Trạng thái ban đầu',
      kind: 'select',
      default: 'Thả',
      options: ['Thả', 'Nhấn'],
    },
  ],
  specs: [['Tiếp điểm', '1 chuyển mạch (COM-NC-NO)']],
  description:
    'Khi vật cơ khí chạm cần gạt, tiếp điểm chuyển từ COM-NC sang COM-NO; khi vật rời khỏi, lò xo đưa về trạng thái ban đầu.',
});

/* ---------------------------- Đèn báo ---------------------------- */

/** Đèn báo kiểu SimuBus: nắp mờ trên thân đen; khi có điện, nắp sáng rực và toả quầng. */
export function pilot2d(grad: string, onFill: string, glow: string): Shape[] {
  return [
    rect(0, 0, 90, 110, { r: 8, fill: G.black, stroke: '#050607', sw: 1.6 }),
    ...terminal(45, 10),
    ...terminal(45, 100),
    circle(45, 55, 38, { fill: glow, stroke: 'none', show: 'on' }),
    circle(45, 55, 30, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(45, 55, 25, { fill: '#17191c' }),
    circle(45, 55, 22, { fill: grad, stroke: 'rgba(0,0,0,0.45)', sw: 1.2, on: { fill: onFill } }),
    circle(38, 46, 6, { fill: 'rgba(255,255,255,0.3)' }),
  ];
}


const lamp = defineDevice({
  type: 'lamp',
  name: 'Đèn báo',
  en: 'indicator lamp pilot light đèn tín hiệu',
  category: 'operator',
  prefix: 'HL',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('X1', 1), bot('X2', 1)],
  shapes2d: pilot2d(G.green, '#6dff9a', 'rgba(74,222,128,0.4)'),
  shapesSch: [
    line(60, 0, 60, 34),
    line(60, 66, 60, 100),
    circle(60, 50, 16, {
      stroke: INK,
      sw: 2,
      fill: 'transparent',
      on: { stroke: GOLD, fill: 'rgba(242,194,48,0.35)' },
    }),
    line(49, 39, 71, 61),
    line(71, 39, 49, 61),
  ],
  params: [
    {
      key: 'voltage',
      label: 'Điện áp',
      kind: 'select',
      default: '220 V AC',
      options: ['24 V DC', '24 V AC', '110 V AC', '220 V AC'],
    },
    { key: 'power', label: 'Công suất', kind: 'number', default: 2, unit: 'W', min: 0.1 },
  ],
  specs: [['Nguồn cấp', 'X1 - X2']],
  description: 'Đèn báo sáng khi có điện áp đặt vào hai đầu X1 và X2.',
});

export const operatorDevices: DeviceDef[] = [pbStart, pbStop, selector, limitSwitch, lamp];
