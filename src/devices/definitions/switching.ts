import { defineDevice, pairedPins } from '../build';
import { seriesOptions } from '../../simulation/protection';
import { G } from '../gradients';
import { tripFlag, terminal } from '../parts2d';
import type { DeviceDef, ParamDef, Shape } from '../../model/types';
import {
  BODY,
  BODY_LT,
  GOLD,
  INK,
  RED,
  STEEL,
  STEEL_DK,
  circle,
  contact,
  line,
  rect,
  text,
} from '../shapes';

const GOLD_FUSE = '#9a8f6c';

/** Ký hiệu nguyên lý chung cho áp tô mát 3 cực: 3 tiếp điểm NO có dấu × và thanh liên động. */
function breakerSymbol(label: string, rating: string): Shape[] {
  const xs = [20, 60, 100];
  const top = 0;
  const bot = 120;
  const mid = 60;
  const shapes: Shape[] = [];
  for (const x of xs) {
    shapes.push(...contact(x, top, bot, 'NO'));
    // Dấu × thể hiện khả năng cắt (thiết bị đóng cắt có bảo vệ).
    shapes.push(line(x - 6, mid - 14, x + 6, mid - 2, { show: 'off' }));
    shapes.push(line(x - 6, mid - 2, x + 6, mid - 14, { show: 'off' }));
  }
  shapes.push(line(20, mid, 100, mid, { dash: '4 3', sw: 1.5, stroke: STEEL }));
  shapes.push(text(60, 20, label, { size: 12, weight: 700, fill: GOLD }));
  shapes.push(text(60, 108, rating, { size: 10, fill: STEEL }));
  return shapes;
}

const ratingParam = (def: number, unit = 'A'): ParamDef => ({
  key: 'rating',
  label: 'Dòng định mức',
  kind: 'number',
  default: def,
  unit,
  min: 1,
});

/** Hình 2D của áp tô mát: thân trắng/đen có khối, cần gạt xanh, cực đồng. */
function breaker2d(
  w: number,
  h: number,
  pitch: number,
  title: string,
  bodyFill: string,
  _leverFill: string,
): Shape[] {
  const poles = 3;
  const dark = bodyFill === BODY;
  const shapes: Shape[] = [
    rect(0, 0, w, h, { r: 5, fill: dark ? G.black : G.white, stroke: dark ? '#050607' : '#8d95a1', sw: 1.6 }),
    rect(0, 0, w, 22, { r: 5, fill: dark ? '#2f3238' : G.grey, stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 5, fill: dark ? '#2f3238' : G.grey, stroke: 'none' }),
  ];
  for (let i = 0; i < poles; i++) {
    const cx = 15 + i * pitch;
    shapes.push(...terminal(cx, 10), ...terminal(cx, h - 10));
    shapes.push(rect(cx - 10, h / 2 - 20, 20, 40, { r: 3, fill: dark ? '#14161a' : '#c9ced7', stroke: dark ? '#000' : '#8d95a1', sw: 1 }));
    shapes.push(rect(cx - 8, h / 2 + 2, 16, 15, { r: 2, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'off' }));
    shapes.push(rect(cx - 8, h / 2 - 17, 16, 15, { r: 2, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'on' }));
    shapes.push(circle(cx, h / 2 - 27, 2.6, { fill: '#2a6b3c', on: { fill: '#4ade80' } }));
  }
  shapes.push(text(w / 2, h / 2 + 34, title, { size: 10, weight: 700, fill: dark ? '#e9ebef' : '#2a2f38' }));
  shapes.push(...tripFlag(w - 12, h / 2 + 34));
  return shapes;
}

const mcb = defineDevice({
  type: 'mcb',
  name: 'MCB 3P',
  en: 'miniature circuit breaker aptomat cb',
  category: 'switching',
  prefix: 'QF',
  size2d: { w: 90, h: 130 },
  sizeSch: { w: 120, h: 120 },
  pins: pairedPins(['1', '3', '5'], ['2', '4', '6']),
  shapes2d: breaker2d(90, 130, 30, 'MCB 3P', '#d8dbe0', RED),
  shapesSch: breakerSymbol('QF', 'MCB'),
  params: [
    ratingParam(32),
    { key: 'curve', label: 'Đặc tính cắt từ', kind: 'select', default: 'C', options: ['B', 'C', 'D'] },
    { key: 'autoTrip', label: 'Tự nhảy khi quá dòng (mô phỏng)', kind: 'select', default: 'Bật', options: ['Bật', 'Tắt'] },
    { key: 'series', label: 'Dòng sản phẩm (tự điền khả năng cắt)', kind: 'select', default: 'Tuỳ chọn (IEC 60898 phổ thông)', options: seriesOptions('mcb') },
    { key: 'icu', label: 'Khả năng cắt Icu', kind: 'number', default: 6, unit: 'kA', min: 0.5 },
    { key: 'ambient', label: 'Nhiệt độ môi trường (chuẩn 30 °C)', kind: 'number', default: 30, unit: '°C', min: -10 },
  ],
  specs: [
    ['Số cực', '3P'],
    ['Điện áp định mức', '400 V AC'],
    ['Khả năng cắt', '6 kA'],
  ],
  description:
    'Áp tô mát loại nhỏ bảo vệ quá tải (nhiệt) và ngắn mạch (từ). Khi đóng, cả ba cực dẫn điện từ chân trên (1, 3, 5) xuống chân dưới (2, 4, 6).',
});

const mccb = defineDevice({
  type: 'mccb',
  name: 'MCCB 3P',
  en: 'moulded case circuit breaker aptomat khối',
  category: 'switching',
  prefix: 'QF',
  size2d: { w: 120, h: 150 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 40,
  offset2d: 20,
  pins: pairedPins(['1', '3', '5'], ['2', '4', '6']),
  shapes2d: breaker2d(120, 150, 40, 'MCCB 3P', BODY, GOLD),
  shapesSch: breakerSymbol('QF', 'MCCB'),
  params: [
    ratingParam(100),
    { key: 'im', label: 'Ngưỡng cắt từ (× dòng định mức)', kind: 'number', default: 10, min: 2 },
    { key: 'autoTrip', label: 'Tự nhảy khi quá dòng (mô phỏng)', kind: 'select', default: 'Bật', options: ['Bật', 'Tắt'] },
    { key: 'series', label: 'Dòng sản phẩm (tự điền khả năng cắt)', kind: 'select', default: 'Tuỳ chọn (MCCB phổ thông)', options: seriesOptions('mccb') },
    { key: 'icu', label: 'Khả năng cắt Icu', kind: 'number', default: 25, unit: 'kA', min: 0.5 },
    { key: 'ambient', label: 'Nhiệt độ môi trường (chuẩn 40 °C)', kind: 'number', default: 40, unit: '°C', min: -10 },
    { key: 'unit', label: 'Bộ chỉnh bảo vệ', kind: 'select', default: 'Nhiệt-từ', options: ['Nhiệt-từ', 'Điện tử LSI'] },
    { key: 'ir', label: 'LSI: dòng Ir (× In)', kind: 'number', default: 1, min: 0.4 },
    { key: 'tr', label: 'LSI: trễ dài tr (s tại 6 × Ir)', kind: 'number', default: 12, unit: 's', min: 0.5 },
    { key: 'isd', label: 'LSI: ngưỡng trễ ngắn Isd (× Ir)', kind: 'number', default: 6, min: 1.5 },
    { key: 'tsd', label: 'LSI: trễ ngắn tsd (s, 0 = tức thời)', kind: 'number', default: 0, unit: 's', min: 0 },
    { key: 'ii', label: 'LSI: ngưỡng tức thời Ii (× In)', kind: 'number', default: 12, min: 2 },
  ],
  specs: [
    ['Số cực', '3P'],
    ['Điện áp định mức', '690 V AC'],
    ['Khả năng cắt', '25 kA'],
  ],
  description:
    'Áp tô mát khối cho dòng lớn, có thể chỉnh dòng bảo vệ. Đóng cắt đồng thời ba pha từ chân trên xuống chân dưới.',
});

const acb = defineDevice({
  type: 'acb',
  name: 'ACB 3P',
  en: 'air circuit breaker máy cắt không khí',
  category: 'switching',
  prefix: 'QF',
  size2d: { w: 150, h: 170 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 50,
  offset2d: 25,
  pins: pairedPins(['1', '3', '5'], ['2', '4', '6']),
  shapes2d: [
    ...breaker2d(150, 170, 50, 'ACB 3P', BODY_LT, RED),
    rect(10, 150, 130, 14, { r: 2, fill: '#15171b', stroke: STEEL_DK, sw: 1 }),
    text(75, 161, 'AIR CIRCUIT BREAKER', { size: 8, fill: STEEL }),
  ],
  shapesSch: breakerSymbol('QF', 'ACB'),
  params: [
    ratingParam(1600),
    { key: 'im', label: 'Ngưỡng cắt từ (× dòng định mức)', kind: 'number', default: 10, min: 2 },
    { key: 'autoTrip', label: 'Tự nhảy khi quá dòng (mô phỏng)', kind: 'select', default: 'Bật', options: ['Bật', 'Tắt'] },
    { key: 'series', label: 'Dòng sản phẩm (tự điền khả năng cắt)', kind: 'select', default: 'Tuỳ chọn (ACB phổ thông)', options: seriesOptions('acb') },
    { key: 'icu', label: 'Khả năng cắt Icu', kind: 'number', default: 50, unit: 'kA', min: 0.5 },
    { key: 'ambient', label: 'Nhiệt độ môi trường (chuẩn 40 °C)', kind: 'number', default: 40, unit: '°C', min: -10 },
    { key: 'unit', label: 'Bộ chỉnh bảo vệ', kind: 'select', default: 'Điện tử LSI', options: ['Nhiệt-từ', 'Điện tử LSI'] },
    { key: 'ir', label: 'LSI: dòng Ir (× In)', kind: 'number', default: 1, min: 0.4 },
    { key: 'tr', label: 'LSI: trễ dài tr (s tại 6 × Ir)', kind: 'number', default: 12, unit: 's', min: 0.5 },
    { key: 'isd', label: 'LSI: ngưỡng trễ ngắn Isd (× Ir)', kind: 'number', default: 6, min: 1.5 },
    { key: 'tsd', label: 'LSI: trễ ngắn tsd (s, 0 = tức thời)', kind: 'number', default: 0.2, unit: 's', min: 0 },
    { key: 'ii', label: 'LSI: ngưỡng tức thời Ii (× In)', kind: 'number', default: 12, min: 2 },
  ],
  specs: [
    ['Số cực', '3P'],
    ['Điện áp định mức', '690 V AC'],
    ['Khả năng cắt', '50 kA'],
  ],
  description:
    'Máy cắt không khí dùng ở tủ tổng, dòng định mức lớn, bảo vệ chọn lọc. Đóng cắt ba pha từ chân trên xuống chân dưới.',
});

const fuse = defineDevice({
  type: 'fuse',
  name: 'Cầu chì',
  en: 'fuse cc',
  category: 'switching',
  prefix: 'FU',
  size2d: { w: 30, h: 110 },
  sizeSch: { w: 40, h: 80 },
  pins: [
    { id: '1', side: 'top', slot: 0 },
    { id: '2', side: 'bottom', slot: 0 },
  ],
  shapes2d: [
    rect(2, 12, 26, 86, { r: 8, fill: '#e9e2cf', stroke: STEEL_DK, sw: 1.5 }),
    rect(0, 4, 30, 14, { r: 2, fill: STEEL, stroke: STEEL_DK, sw: 1 }),
    rect(0, 92, 30, 14, { r: 2, fill: STEEL, stroke: STEEL_DK, sw: 1 }),
    line(15, 22, 15, 88, { stroke: GOLD_FUSE, sw: 1.5 }),
  ],
  shapesSch: [
    line(20, 0, 20, 20),
    rect(10, 20, 20, 40, { stroke: INK, sw: 2, fill: 'transparent', on: { stroke: GOLD } }),
    line(20, 20, 20, 60),
    line(20, 60, 20, 80),
  ],
  params: [ratingParam(10), { key: 'class', label: 'Loại cầu chì', kind: 'select', default: 'gG (đa năng)', options: ['gG (đa năng)', 'aM (bảo vệ động cơ)', 'gR / aR (tác động nhanh)'] }],
  specs: [
    ['Loại', 'Cầu chì ống'],
    ['Điện áp định mức', '500 V AC'],
  ],
  description:
    'Bảo vệ ngắn mạch: dây chảy dẫn điện bình thường, nóng chảy và cắt mạch khi dòng vượt giá trị định mức.',
});


export const switchingDevices: DeviceDef[] = [mcb, mccb, acb, fuse];
