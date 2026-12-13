import { defineDevice } from '../build';
import { bot, left, right, top } from '../pins';
import type { DeviceDef, Shape } from '../../model/types';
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
import { INVT_PARAMS } from '../invt';
import { onlyGeneric, vfdBrandShapes } from '../vfdArt';
import { GENERIC_VFD, MODEL_PARAM, VFD_MODELS, modelNames } from '../models';
import { GOLD, GREEN, INK, RED, STEEL, STEEL_DK, box, circle, line, path, rect, text } from '../shapes';

/* ---------------------------- Biến tần ---------------------------- */

const vfd = defineDevice({
  type: 'vfd',
  name: 'Biến tần',
  en: 'inverter vfd variable frequency drive',
  category: 'electronic',
  prefix: 'INV',
  size2d: { w: 150, h: 170 },
  sizeSch: { w: 200, h: 240 },
  pins: [
    top('L1', 1),
    top('L2', 2),
    top('L3', 3),
    bot('U', 1),
    bot('V', 2),
    bot('W', 3),
    left('FWD', 1),
    left('REV', 2),
    left('COM', 3),
    left('DI3', 4),
    left('DI4', 5),
    right('R1A', 1),
    right('R1C', 2),
  ],
  shapes2d: [
    ...body(150, 170, '#3a3f47'),
    // Mặt riêng của từng hãng (chọn ở thông số "Hãng / mẫu"); mẫu chung dùng phần bên dưới.
    ...vfdBrandShapes(),
    ...screwsTop(at2d([1, 2, 3])),
    ...screwsBottom(at2d([1, 2, 3]), 170),
    ...screwsLeft(at2d([1, 2, 3, 4, 5])),
    ...screwsRight(at2d([1, 2]), 150),
    ...onlyGeneric([
      rect(30, 28, 90, 38, { r: 3, fill: '#0c1410', stroke: STEEL_DK, sw: 1.5 }),
      // Dòng trên: tần số cài đặt (luôn hiện, đổi theo thông số "Tần số đặt").
      text(75, 42, 'SET 50.0 Hz', { size: 10, weight: 600, fill: '#fbbf24', bind: { src: 'param', key: 'frequency', pre: 'SET ', suf: ' Hz', dec: 1 } }),
      // Dòng dưới: STOP khi dừng; khi chạy hiện tần số ra thực tế; báo lỗi thì hiện Err.
      text(75, 59, 'STOP', { size: 14, weight: 700, fill: '#2a6b45', show: 'off' }),
      text(75, 59, 'RUN', { size: 14, weight: 700, fill: '#4ade80', show: 'on', bind: { src: 'readout', pre: 'OUT ', suf: '' } }),
      rect(30, 28, 90, 38, { r: 3, fill: '#0c1410', stroke: STEEL_DK, sw: 1.5, show: 'trip' }),
      text(75, 55, 'Err', { size: 20, weight: 800, fill: '#ff4d3d', show: 'trip' }),
      text(75, 88, 'BIẾN TẦN', { size: 11, weight: 700, fill: '#e9ebef' }),
      text(75, 101, 'VFD 3 pha', { size: 8, fill: '#e9ebef', bind: { src: 'param', key: 'model' } }),
      rect(34, 112, 24, 14, { r: 2, fill: '#2a2d33', stroke: STEEL_DK, sw: 1 }),
      rect(63, 112, 24, 14, { r: 2, fill: '#2a2d33', stroke: STEEL_DK, sw: 1 }),
      rect(92, 112, 24, 14, { r: 2, fill: '#2a2d33', stroke: STEEL_DK, sw: 1 }),
      led(40, 142, GREEN),
      circle(110, 142, 4, { fill: '#2b2e34', stroke: STEEL_DK, sw: 1 }),
      circle(110, 142, 4, { fill: RED, stroke: STEEL_DK, sw: 1, show: 'trip' }),
    ]),
    // Quạt làm mát: quay khi biến tần đang xuất tần số (nhanh hay chậm theo tần số).
    circle(75, 146, 11, { fill: '#15181c', stroke: STEEL_DK, sw: 1.2 }),
    { ...line(75, 138, 75, 154, { stroke: '#aeb4bd', sw: 2.4 }), spin: { cx: 75, cy: 146, period: 0.35 } } as Shape,
    { ...line(67, 146, 83, 146, { stroke: '#aeb4bd', sw: 2.4 }), spin: { cx: 75, cy: 146, period: 0.35 } } as Shape,
    circle(75, 146, 2.4, { fill: '#5b616b', stroke: 'none' }),
  ],
  shapesSch: [
    ...box(200, 240, 'INV', 'Biến tần'),
    path('M70 150 q 10 -22 20 0 t 20 0 t 20 0', { stroke: STEEL, sw: 1.5, fill: 'none' }),
    text(100, 188, 'f = 50 Hz', { size: 12, weight: 600, fill: '#d97706', bind: { src: 'param', key: 'frequency', pre: 'f = ', suf: ' Hz', dec: 0 } }),
  ],
  params: [
    { key: MODEL_PARAM, label: 'Hãng / mẫu', kind: 'select', default: GENERIC_VFD, options: modelNames(VFD_MODELS) },
    { key: 'power', label: 'Công suất', kind: 'number', default: 2.2, unit: 'kW', min: 0.1 },
    { key: 'jratio', label: 'Quán tính tải / động cơ (0 = nhẹ)', kind: 'number', default: 0, min: 0 },
    { key: 'brake', label: 'Điện trở hãm', kind: 'select', options: ['Không', 'Có'], default: 'Không' },
    { key: 'stall', label: 'Chống kẹt (giới hạn dòng 150 %)', kind: 'select', options: ['Tắt', 'Bật'], default: 'Tắt' },
    { key: 'ocprot', label: 'Bảo vệ quá tải / quá dòng', kind: 'select', options: ['Bật', 'Tắt'], default: 'Bật' },
    {
      key: 'input',
      label: 'Nguồn vào',
      kind: 'select',
      default: '380 V 3 pha',
      options: ['380 V 3 pha', '220 V 1 pha'],
    },
    { key: 'frequency', label: 'Tần số đặt', kind: 'number', default: 50, unit: 'Hz', min: 1 },
    { key: 'accel', label: 'Thời gian tăng tốc', kind: 'number', default: 3, unit: 's', min: 0 },
    { key: 'decel', label: 'Thời gian giảm tốc', kind: 'number', default: 3, unit: 's', min: 0 },
    { key: 'minFreq', label: 'Tần số tối thiểu', kind: 'number', default: 1, unit: 'Hz', min: 0.1 },
    { key: 'maxFreq', label: 'Tần số tối đa', kind: 'number', default: 50, unit: 'Hz', min: 1 },
    { key: 'speed1', label: 'Tốc độ cấp 1 (DI3 nối COM)', kind: 'number', default: 10, unit: 'Hz', min: 0.1 },
    { key: 'speed2', label: 'Tốc độ cấp 2 (DI4 nối COM)', kind: 'number', default: 25, unit: 'Hz', min: 0.1 },
    // Mã chức năng của mẫu INVT (đặt bằng bàn phím trên bảng thuộc tính).
    ...INVT_PARAMS.filter((q) => !q.ro).map((q) => ({ key: q.code, label: `${q.code} ${q.name}`, kind: 'number' as const, default: q.def, hidden: true })),
  ],
  specs: [
    ['Ngõ vào lực', 'L1, L2, L3'],
    ['Ngõ ra lực', 'U, V, W'],
    ['Ngõ điều khiển', 'FWD, REV, COM; DI3, DI4 chọn tốc độ cấp; rơ le báo lỗi R1A-R1C'],
  ],
  description:
    'Biến đổi nguồn xoay chiều thành điện áp, tần số thay đổi để điều khiển tốc độ động cơ. Nối FWD hoặc REV với COM để chạy thuận hoặc nghịch; nối thêm DI3 hoặc DI4 với COM để chạy tốc độ cấp 1 hoặc 2. Tần số ra tăng/giảm dần theo thời gian tăng/giảm tốc. Chọn hãng/mẫu để đổi tên chân và mã tham số theo hãng.',
});

/* ---------------------------- Bộ chỉnh lưu ---------------------------- */

const rectifier = defineDevice({
  type: 'rectifier',
  name: 'Bộ chỉnh lưu cầu',
  en: 'bridge rectifier diode bridge chỉnh lưu',
  category: 'electronic',
  prefix: 'BR',
  size2d: { w: 120, h: 110 },
  sizeSch: { w: 160, h: 140 },
  pins: [top('AC1', 1, '~'), top('AC2', 2, '~'), bot('DC+', 1, '+'), bot('DC-', 2, '−')],
  shapes2d: [
    ...body(120, 110, '#25272c'),
    ...screwsTop(at2d([1, 2])),
    ...screwsBottom(at2d([1, 2]), 110),
    ...label(60, 48, ['CẦU CHỈNH LƯU', '1 pha']),
  ],
  shapesSch: [
    path('M80 20 L130 70 L80 120 L30 70 Z', { stroke: INK, sw: 2, fill: 'transparent' }),
    line(60, 0, 60, 40),
    line(100, 0, 100, 40),
    line(60, 140, 60, 100),
    line(100, 140, 100, 100),
    text(80, 62, '~', { size: 18 }),
    text(80, 92, '=', { size: 18 }),
  ],
  params: [
    { key: 'current', label: 'Dòng tối đa', kind: 'number', default: 25, unit: 'A', min: 0.1 },
    { key: 'voltage', label: 'Điện áp ngược', kind: 'number', default: 1000, unit: 'V', min: 1 },
  ],
  specs: [
    ['Ngõ vào', '2 chân AC (~)'],
    ['Ngõ ra', '+ và −'],
  ],
  description: 'Biến điện áp xoay chiều ở hai chân ~ thành điện áp một chiều ở hai chân + và −.',
});

/* ---------------------------- Bộ nguồn ---------------------------- */

const psu = defineDevice({
  type: 'psu',
  name: 'Bộ nguồn AC/DC',
  en: 'power supply smps bộ nguồn 24V',
  category: 'electronic',
  prefix: 'PS',
  size2d: { w: 120, h: 100 },
  sizeSch: { w: 160, h: 120 },
  pins: [top('L', 1), top('N', 2), bot('+', 1), bot('-', 2, '−')],
  shapes2d: [
    ...body(120, 100, '#2f6b4a'),
    ...screwsTop(at2d([1, 2])),
    ...screwsBottom(at2d([1, 2]), 100),
    ...label(60, 38, ['BỘ NGUỒN', 'AC/DC 24 V']),
    led(96, 74, GREEN),
    text(60, 78, 'DC OK', { size: 8, fill: '#c3d9cb' }),
  ],
  shapesSch: [
    rect(0, 0, 160, 120, { stroke: INK, sw: 2, fill: 'transparent', r: 2 }),
    line(0, 120, 160, 0, { stroke: INK, sw: 1.5 }),
    text(36, 34, '~', { size: 20 }),
    text(124, 100, '=', { size: 20 }),
  ],
  params: [
    { key: 'output', label: 'Điện áp ra', kind: 'number', default: 24, unit: 'V', min: 1 },
    { key: 'current', label: 'Dòng ra', kind: 'number', default: 5, unit: 'A', min: 0.1 },
  ],
  specs: [
    ['Ngõ vào', 'L, N (220 V AC)'],
    ['Ngõ ra', '+ và − (DC)'],
  ],
  description: 'Chuyển điện áp lưới 220 V AC ở L-N thành điện áp một chiều ổn định ở + và −.',
});

/* ---------------------------- Bộ điều khiển nhiệt độ ---------------------------- */

const controller = defineDevice({
  type: 'controller',
  name: 'Bộ điều khiển nhiệt độ',
  en: 'temperature controller pid',
  category: 'electronic',
  prefix: 'TC',
  size2d: { w: 120, h: 130 },
  sizeSch: { w: 160, h: 140 },
  pins: [top('L', 1), top('N', 2), left('TC+', 1), left('TC-', 2, 'TC−'), bot('COM', 1), bot('NO', 2)],
  shapes2d: [
    ...body(120, 130, '#2b2d33'),
    ...screwsTop(at2d([1, 2])),
    ...screwsBottom(at2d([1, 2]), 130),
    ...screwsLeft(at2d([1, 2])),
    rect(32, 28, 70, 26, { r: 2, fill: '#1a0c0c', stroke: STEEL_DK, sw: 1 }),
    text(67, 48, '025', { size: 16, weight: 700, fill: '#ef4444' }),
    rect(32, 58, 70, 22, { r: 2, fill: '#0c1a10', stroke: STEEL_DK, sw: 1 }),
    text(67, 75, '060', { size: 14, weight: 700, fill: '#4ade80' }),
    led(46, 98, GOLD),
    text(78, 102, 'OUT', { size: 8, fill: STEEL }),
  ],
  shapesSch: box(160, 140, 'TC', 'Điều khiển nhiệt độ'),
  params: [
    { key: 'setpoint', label: 'Nhiệt độ đặt', kind: 'number', default: 60, unit: '°C' },
    {
      key: 'mode',
      label: 'Chế độ',
      kind: 'select',
      default: 'Gia nhiệt',
      options: ['Gia nhiệt', 'Làm mát'],
    },
  ],
  specs: [
    ['Nguồn cấp', 'L, N'],
    ['Ngõ vào cảm biến', 'TC+, TC−'],
    ['Ngõ ra', 'Rơ le NO (COM-NO)'],
  ],
  description:
    'Đọc nhiệt độ từ cảm biến ở TC+/TC−, so sánh với nhiệt độ đặt và đóng/mở ngõ ra rơ le COM-NO để điều khiển gia nhiệt hoặc làm mát.',
});

export const electronicDevices: DeviceDef[] = [vfd, rectifier, psu, controller];
