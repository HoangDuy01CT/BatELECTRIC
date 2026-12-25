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
import { GENERIC_PLC, LOGO_STYLE, MODEL_PARAM, PLC_ADDR, PLC_MODELS, ZELIO_STYLE, modelNames } from '../models';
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
    ['Cú pháp', 'Q0 = (I0 OR Q0) AND NOT I1 · T1 = TON/TOF/TP(I2, 5) · C1 = CTU(I0, I1, 10) · M0 = R_TRIG(I0) · SET Q0 = I0 · D0 = D0 + 1 · IF M0 THEN D0 = D0 + 1 · so sánh D0 > 5, C1.CV >= 3 · AI0 (đọc ngõ tương tự 0-4095 từ mô-đun AI) · C1 = HSC(I0, I1, 1000) đếm xung tốc độ cao · MBW(2, 0, D0) ghi, D3 = MBR(2, 1) đọc thanh ghi PLC tớ qua RS485 (MBOK = trạng thái); chọn hãng/mẫu để viết địa chỉ theo hãng (X0/Y0, I0.0/Q0.0, %I0.0...)'],
    ['Biến', 'I0-I3, Q0-Q3, M0-M31, T1-T8, C1-C8, D0-D31'],
  ],
  description:
    'Bộ điều khiển lập trình đọc trạng thái các ngõ vào I0-I3 và đóng/mở các ngõ ra rơ le Q0-Q3 theo chương trình. Mỗi dòng một lệnh chạy từ trên xuống trong mỗi chu kỳ quét: Q0 = biểu thức; T1 = TON(biểu thức, giây) là trễ đóng, TOF là trễ nhả, TP là xung; C1 = CTU/CTD/CTUD là bộ đếm; R_TRIG/F_TRIG là cạnh lên/xuống; SET/RESET đặt và xoá; D0-D31 là thanh ghi số có + - * / % và so sánh. Ngõ vào nhận điện áp giữa Ix và IC; ngõ ra là tiếp điểm khô Qx nối với chung 1L.',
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

/* ---------------------------- PLC theo mã hàng ---------------------------- */

interface PlcProduct {
  type: string;
  code: string;
  brand: string;
  style: string;
  nIn: number;
  nOut: number;
  supply: '220 V AC' | '24 V DC';
  inKind: 'DC' | 'AC';
  outType: 'Rơ le (2 A)' | 'Transistor (0,5 A)';
  title: string;
}

/**
 * Số ngõ vào/ra theo thông số công bố phổ biến của từng mã. Đây là cấu hình MÔ PHỎNG đơn giản hoá
 * (một chung IC cho mọi ngõ vào, một chung 1L cho mọi ngõ ra); đối chiếu catalog hãng trước khi dùng cho thiết kế thật.
 */
export const PLC_PRODUCTS: PlcProduct[] = [
  { type: 'plc_fx3u14', code: 'FX3U-14MR', brand: 'Mitsubishi', style: 'Mitsubishi kiểu FX (X/Y)', nIn: 8, nOut: 6, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Mitsubishi FX3U-14MR' },
  { type: 'plc_fx3u24', code: 'FX3U-24MR', brand: 'Mitsubishi', style: 'Mitsubishi kiểu FX (X/Y)', nIn: 14, nOut: 10, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Mitsubishi FX3U-24MR' },
  { type: 'plc_fx3u32', code: 'FX3U-32MR', brand: 'Mitsubishi', style: 'Mitsubishi kiểu FX (X/Y)', nIn: 16, nOut: 16, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Mitsubishi FX3U-32MR' },
  { type: 'plc_s71212', code: 'S7-1200 CPU 1212C AC/DC/Rly', brand: 'Siemens', style: 'Siemens kiểu S7-1200 (I0.0/Q0.0)', nIn: 8, nOut: 6, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Siemens S7-1200 1212C' },
  { type: 'plc_s71214', code: 'S7-1200 CPU 1214C DC/DC/Rly', brand: 'Siemens', style: 'Siemens kiểu S7-1200 (I0.0/Q0.0)', nIn: 14, nOut: 10, supply: '24 V DC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Siemens S7-1200 1214C' },
  { type: 'plc_logo8', code: 'LOGO! 8 230RCE', brand: 'Siemens', style: LOGO_STYLE, nIn: 8, nOut: 4, supply: '220 V AC', inKind: 'AC', outType: 'Rơ le (2 A)', title: 'Rơ le lập trình Siemens LOGO! 8' },
  { type: 'plc_cp1e20', code: 'CP1E-E20DR-A', brand: 'Omron', style: 'Omron kiểu CP1E (0.00/100.00)', nIn: 12, nOut: 8, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Omron CP1E-E20DR-A' },
  { type: 'plc_cp1e40', code: 'CP1E-E40DR-A', brand: 'Omron', style: 'Omron kiểu CP1E (0.00/100.00)', nIn: 24, nOut: 16, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Omron CP1E-E40DR-A' },
  { type: 'plc_dvp14', code: 'DVP-14SS2 (R)', brand: 'Delta', style: 'Delta kiểu DVP (X/Y)', nIn: 8, nOut: 6, supply: '24 V DC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Delta DVP-14SS2' },
  { type: 'plc_dvp24', code: 'DVP-24ES2 (R)', brand: 'Delta', style: 'Delta kiểu DVP (X/Y)', nIn: 14, nOut: 10, supply: '220 V AC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'PLC Delta DVP-24ES2' },
  { type: 'plc_zelio10', code: 'Zelio SR3B101BD', brand: 'Schneider', style: ZELIO_STYLE, nIn: 6, nOut: 4, supply: '24 V DC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'Rơ le lập trình Schneider Zelio SR3B101BD' },
  { type: 'plc_zelio26', code: 'Zelio SR3B261BD', brand: 'Schneider', style: ZELIO_STYLE, nIn: 16, nOut: 10, supply: '24 V DC', inKind: 'DC', outType: 'Rơ le (2 A)', title: 'Rơ le lập trình Schneider Zelio SR3B261BD' },
];

function plcProduct(pr: PlcProduct): DeviceDef {
  const rows = Math.max(pr.nIn + 1, pr.nOut);
  const pitch = rows > 12 ? 24 : 30;
  const h = (rows + 1) * pitch + 90;
  const a = PLC_ADDR[pr.style];
  // Nhóm chân căn giữa từng cạnh (cùng công thức với defineDevice khi centered: true).
  const ysOf = (n: number) => Array.from({ length: n }, (_, i) => h / 2 + (i + 1 - (n + 1) / 2) * pitch);
  const inYs = ysOf(pr.nIn + 1);
  const outYs = ysOf(pr.nOut);
  const pins = [
    top('L', 2),
    top('N', 3),
    ...Array.from({ length: pr.nIn }, (_, i) => left(`I${i}`, i + 1)),
    left('IC', pr.nIn + 1),
    ...Array.from({ length: pr.nOut }, (_, i) => right(`Q${i}`, i + 1)),
    bot('1L', 2),
  ];
  const ioIn = `${a.inputs[0]} - ${a.inputs[pr.nIn - 1]}`;
  const ioOut = `${a.outputs[0]} - ${a.outputs[pr.nOut - 1]} (${pr.outType.startsWith('Tran') ? 'TRANSISTOR' : 'RƠ LE'})`;
  const supplyOptions = ['220 V AC', '24 V DC'];
  const params: ParamDef[] = plc.params.map((p) => {
    if (p.key === MODEL_PARAM) return { ...p, default: pr.style, options: [pr.style], hidden: true };
    if (p.key === 'ioIn') return { ...p, default: ioIn };
    if (p.key === 'ioOut') return { ...p, default: ioOut };
    if (p.key === 'supply') return { ...p, default: pr.supply, options: supplyOptions };
    return p;
  });
  params.push({ key: 'inkind', label: 'Loại điện áp ngõ vào', kind: 'text', default: pr.inKind, hidden: true });
  params.push({ key: 'outtype', label: 'Kiểu ngõ ra', kind: 'select', options: ['Rơ le (2 A)', 'Transistor (0,5 A)'], default: pr.outType });
  const inKindText = pr.inKind === 'AC' ? 'xoay chiều 100-240 V' : 'một chiều 24 V (đấu chung IC vào +24 V hoặc 0 V đều được)';
  return defineDevice({
    type: pr.type,
    name: pr.title,
    en: `plc ${pr.code} ${pr.brand} programmable logic controller bộ lập trình`,
    category: 'automation',
    prefix: 'PLC',
    size2d: { w: 180, h },
    sizeSch: { w: 240, h: 20 + (rows + 1) * 40 },
    pitch2d: pitch,
    centered: true,
    pins,
    shapes2d: [
      ...body(180, h, '#2d3138'),
      ...screwsTop([75, 105]),
      ...screwsBottom([90], h),
      ...screwsLeft(inYs),
      ...screwsRight(outYs, 180),
      rect(34, 24, 112, 34, { r: 3, fill: '#1c1f24', stroke: STEEL_DK, sw: 1 }),
      text(90, 38, pr.brand.toUpperCase(), { size: 8, weight: 700, fill: STEEL }),
      text(90, 51, pr.code.length > 16 ? pr.code.slice(0, 16) : pr.code, { size: 9, weight: 700, fill: '#e9ebef' }),
      led(46, 72, GREEN),
      text(60, 76, 'PWR', { size: 7, fill: STEEL, anchor: 'start' }),
      led(46, 92, GREEN),
      text(60, 96, 'RUN', { size: 7, fill: STEEL, anchor: 'start' }),
      text(90, 130, ioIn, { size: 8, fill: STEEL, bind: { src: 'param', key: 'ioIn', pre: 'VÀO  ' } }),
      text(90, 146, ioOut, { size: 8, fill: STEEL, bind: { src: 'param', key: 'ioOut', pre: 'RA  ' } }),
    ],
    shapesSch: box(240, 20 + (rows + 1) * 40, 'PLC', pr.code),
    params,
    specs: [
      ['Mã hàng mô phỏng', `${pr.brand} ${pr.code}`],
      ['Ngõ vào số', `${ioIn} (${pr.nIn} ngõ, ${inKindText}, chung IC)`],
      ['Ngõ ra', `${ioOut} (${pr.nOut} ngõ, chung 1L)`],
      ['Nguồn cấp', `L, N (${pr.supply})`],
      ['Cú pháp', 'Giống PLC chung: Q0 = (I0 OR Q0) AND NOT I1 · T1 = TON(I2, 5) · C1 = CTU(...) · ... Địa chỉ viết theo hãng được đổi sang I/Q/M khi chạy.'],
      ['Giới hạn', 'Đơn giản hoá: một chung cho tất cả ngõ vào và một chung cho tất cả ngõ ra. Ngõ vào analog dùng mô-đun AI rời, bộ đếm tốc độ cao dùng lệnh HSC với ngõ I0-I3; chưa có ngõ vào analog hay xung tích hợp sẵn trên thân PLC.'],
    ],
    description: `${pr.title} ở mức mô phỏng: ${pr.nIn} ngõ vào ${pr.inKind === 'AC' ? 'xoay chiều' : 'một chiều 24 V'}, ${pr.nOut} ngõ ra ${pr.outType.startsWith('Tran') ? 'transistor' : 'rơ le'}. Cùng bộ lệnh với PLC chung (tiếp điểm, định thời, bộ đếm, cạnh, thanh ghi). Số ngõ lấy theo thông số công bố phổ biến, hãy đối chiếu catalog của hãng.`,
  });
}

/* ---------------------------- Mô-đun mở rộng vào/ra ---------------------------- */

const EXP_MODULES = [
  { type: 'plcx_i8', title: 'Mô-đun mở rộng PLC 8 ngõ vào DC', nIn: 8, nOut: 0 },
  { type: 'plcx_o8', title: 'Mô-đun mở rộng PLC 8 ngõ ra rơ le', nIn: 0, nOut: 8 },
  { type: 'plcx_io16', title: 'Mô-đun mở rộng PLC 8 vào DC / 8 ra rơ le', nIn: 8, nOut: 8 },
];

function plcExpansion(m: (typeof EXP_MODULES)[number]): DeviceDef {
  const pitch = 30;
  const rows = Math.max(m.nIn ? m.nIn + 1 : 0, m.nOut);
  const h = (rows + 1) * pitch + 90;
  const ysOf = (n: number) => Array.from({ length: n }, (_, i) => h / 2 + (i + 1 - (n + 1) / 2) * pitch);
  const pins = [
    ...Array.from({ length: m.nIn }, (_, i) => left(`I${i}`, i + 1)),
    ...(m.nIn ? [left('IC', m.nIn + 1)] : []),
    ...Array.from({ length: m.nOut }, (_, i) => right(`Q${i}`, i + 1)),
    ...(m.nOut ? [bot('1L', 2)] : []),
  ];
  const params: ParamDef[] = [
    { key: 'host', label: 'PLC chủ (ký hiệu)', kind: 'text', default: '' },
    ...(m.nIn ? [{ key: 'inkind', label: 'Loại điện áp ngõ vào', kind: 'text', default: 'DC', hidden: true } as ParamDef] : []),
  ];
  return defineDevice({
    type: m.type,
    name: m.title,
    en: 'plc expansion module mô-đun mở rộng vào ra',
    category: 'automation',
    prefix: 'EXP',
    size2d: { w: 140, h },
    sizeSch: { w: 200, h: 20 + (rows + 1) * 40 },
    pitch2d: pitch,
    centered: true,
    pins,
    shapes2d: [
      ...body(140, h, '#2d3138'),
      ...(m.nOut ? screwsBottom([70], h) : []),
      ...(m.nIn ? screwsLeft(ysOf(m.nIn + 1)) : []),
      ...(m.nOut ? screwsRight(ysOf(m.nOut), 140) : []),
      rect(24, 24, 92, 34, { r: 3, fill: '#1c1f24', stroke: STEEL_DK, sw: 1 }),
      text(70, 38, 'MỞ RỘNG', { size: 8, weight: 700, fill: STEEL }),
      text(70, 51, `${m.nIn ? m.nIn + ' VÀO' : ''}${m.nIn && m.nOut ? ' / ' : ''}${m.nOut ? m.nOut + ' RA' : ''}`, { size: 9, weight: 700, fill: '#e9ebef' }),
      led(36, 76, GREEN),
      text(50, 80, 'RUN', { size: 7, fill: STEEL, anchor: 'start' }),
    ],
    shapesSch: box(200, 20 + (rows + 1) * 40, 'PLC', 'Mở rộng'),
    params,
    specs: [
      ['Ngõ vào', m.nIn ? `${m.nIn} ngõ DC 24 V (chung IC)` : 'Không có'],
      ['Ngõ ra', m.nOut ? `${m.nOut} ngõ rơ le (chung 1L)` : 'Không có'],
      ['Địa chỉ', 'Nối tiếp sau các ngõ của CPU, mỗi khối làm tròn lên bội số 8 (CPU 14 vào thì mô-đun đầu là I16...). Đặt "PLC chủ" bằng ký hiệu PLC; để trống thì dùng PLC đầu tiên.'],
      ['Nguồn', 'Cấp qua cáp mở rộng từ PLC chủ (không đấu L, N); chỉ chạy khi PLC chủ có điện và ở RUN.'],
    ],
    description: 'Mô-đun mở rộng ngõ vào/ra gắn bên cạnh PLC. Chương trình của PLC chủ dùng các ngõ này như I/Q tiếp theo (ví dụ CPU 14 vào / 10 ra: mô-đun vào đầu tiên là I16-I23, mô-đun ra đầu tiên là Q16-Q23). Đơn giản hoá: không mô phỏng cáp bus và giới hạn số mô-đun của từng hãng.',
  });
}

/* ---------------------------- Mô-đun analog và máy phát xung ---------------------------- */

const analogModule = (() => {
  const pitch = 30;
  const h = 6 * pitch + 90;
  const ys = Array.from({ length: 5 }, (_, i) => h / 2 + (i + 1 - 3) * pitch);
  return defineDevice({
    type: 'plcx_ai4',
    name: 'Mô-đun mở rộng PLC 4 ngõ vào analog 0-10 V',
    en: 'plc analog input module ai 0-10v mô-đun analog',
    category: 'automation',
    prefix: 'EXP',
    size2d: { w: 140, h },
    sizeSch: { w: 200, h: 20 + 6 * 40 },
    pitch2d: pitch,
    centered: true,
    pins: [left('AI0', 1), left('AI1', 2), left('AI2', 3), left('AI3', 4), left('AIC', 5)],
    shapes2d: [
      ...body(140, h, '#2d3138'),
      ...screwsLeft(ys),
      rect(24, 24, 92, 34, { r: 3, fill: '#1c1f24', stroke: STEEL_DK, sw: 1 }),
      text(70, 38, 'ANALOG', { size: 8, weight: 700, fill: STEEL }),
      text(70, 51, '4 AI 0-10 V', { size: 9, weight: 700, fill: '#e9ebef' }),
      led(36, 76, GREEN),
      text(50, 80, 'RUN', { size: 7, fill: STEEL, anchor: 'start' }),
    ],
    shapesSch: box(200, 20 + 6 * 40, 'PLC', 'Analog 4AI'),
    params: [{ key: 'host', label: 'PLC chủ (ký hiệu)', kind: 'text', default: '' }],
    specs: [
      ['Ngõ vào', '4 ngõ điện áp 0-10 V, chung AIC (nối cực âm / 0 V của nguồn tín hiệu)'],
      ['Giá trị số', '12 bit: 0 V = 0, 10 V = 4095. Chương trình đọc bằng AI0..AI7 (số liên tục theo thứ tự mô-đun), ví dụ D0 = AI0 hoặc Q0 = AI0 > 2000.'],
      ['Nguồn tín hiệu', 'Nối biến trở (chia áp giữa nguồn DC 10 V và 0 V) hoặc nguồn DC; trên 10,5 V hoặc dưới -0,5 V thì báo ngoài thang.'],
      ['Giới hạn', 'Chỉ 0-10 V. Chưa có 4-20 mA, PT100, ngõ ra analog, lọc nhiễu hay sai số chuyển đổi.'],
    ],
    description: 'Mô-đun mở rộng đọc 4 điện áp analog 0-10 V thành số 12 bit cho chương trình PLC (AI0-AI7). Đọc điện áp thật tại chân AI so với AIC nên đo được cả điểm giữa của biến trở chia áp.',
  });
})();

const rs485Module = defineDevice({
  type: 'plcx_485',
  name: 'Mô-đun truyền thông RS485 (Modbus RTU) cho PLC',
  en: 'plc rs485 communication module modbus rtu truyền thông',
  category: 'automation',
  prefix: 'COM',
  size2d: { w: 140, h: 210 },
  sizeSch: { w: 200, h: 200 },
  centered: true,
  pins: [left('A', 1), left('B', 2), left('SG', 3)],
  shapes2d: [
    ...body(140, 210, '#2d3138'),
    ...screwsLeft([75, 105, 135]),
    rect(24, 24, 92, 34, { r: 3, fill: '#1c1f24', stroke: STEEL_DK, sw: 1 }),
    text(70, 38, 'RS485', { size: 8, weight: 700, fill: STEEL }),
    text(70, 51, 'MODBUS RTU', { size: 9, weight: 700, fill: '#e9ebef' }),
    text(70, 90, 'Master', { size: 10, weight: 700, fill: '#fbbf24', bind: { src: 'param', key: 'role' } }),
    led(36, 120, GREEN),
    text(50, 124, 'RUN', { size: 7, fill: STEEL, anchor: 'start' }),
  ],
  shapesSch: box(200, 200, 'PLC', 'RS485'),
  params: [
    { key: 'host', label: 'PLC chủ (ký hiệu)', kind: 'text', default: '' },
    { key: 'role', label: 'Vai trò Modbus', kind: 'select', options: ['Master', 'Slave'], default: 'Master' },
    { key: 'addr', label: 'Địa chỉ tớ (Slave)', kind: 'number', default: 1, min: 1 },
    { key: 'baud', label: 'Tốc độ', kind: 'select', options: ['9600', '19200', '38400', '115200'], default: '9600' },
  ],
  specs: [
    ['Dây', 'A nối A, B nối B giữa các mô-đun (nối đảo thì không thông); SG là mass tín hiệu, nên nối nhưng mô phỏng không bắt buộc'],
    ['Master', 'PLC có mô-đun vai trò Master dùng MBW(địa chỉ tớ, thanh ghi, giá trị) để ghi và D0 = MBR(địa chỉ tớ, thanh ghi) để đọc; thanh ghi 0-31 là D0-D31 của PLC tớ. Biến MBOK = true khi trao đổi thành công'],
    ['Slave', 'PLC có mô-đun vai trò Slave và địa chỉ khớp; chương trình của PLC tớ đọc/ghi D0-D31 như bình thường'],
    ['Giới hạn', 'Mỗi lần quét trao đổi xong ngay: không tính thời gian khung theo tốc độ baud, không CRC, không timeout/thử lại; chỉ thanh ghi D0-D31, chưa có coil, chưa nối được với biến tần hay thiết bị ngoài'],
  ],
  description: 'Mô-đun truyền thông RS485 giúp hai hay nhiều PLC trao đổi thanh ghi theo Modbus RTU (một Master, các Slave có địa chỉ riêng).',
});

const pulseGen = defineDevice({
  type: 'pulse_gen',
  name: 'Máy phát xung 24 V',
  en: 'pulse generator encoder frequency source phát xung',
  category: 'automation',
  prefix: 'GP',
  size2d: { w: 120, h: 110 },
  sizeSch: { w: 140, h: 100 },
  centered: true,
  pins: [top('P', 1), top('N', 2), bot('OUT', 1)],
  shapes2d: [
    ...body(120, 110, '#2d3138'),
    ...screwsTop([45, 75]),
    ...screwsBottom([60], 110),
    rect(16, 26, 88, 40, { r: 3, fill: '#1c1f24', stroke: STEEL_DK, sw: 1 }),
    text(60, 41, 'PHÁT XUNG', { size: 8, weight: 700, fill: STEEL }),
    text(60, 56, '1000 Hz', { size: 11, weight: 700, fill: '#fbbf24', bind: { src: 'param', key: 'freq', suf: ' Hz' } }),
    led(26, 84, GREEN),
    text(40, 88, 'ON', { size: 7, fill: STEEL, anchor: 'start' }),
  ],
  shapesSch: box(140, 100, 'GP', 'Pulse'),
  params: [{ key: 'freq', label: 'Tần số xung', kind: 'number', default: 1000, unit: 'Hz', min: 1 }],
  specs: [
    ['Cấp nguồn', 'P (+24 V DC) và N (0 V)'],
    ['Ngõ ra', 'OUT nối vào ngõ vào PLC (I0-I3); bấm vào thiết bị khi chạy để bật/tắt phát xung'],
    ['Cách mô phỏng', 'Khi bật, OUT ở mức cao; bộ đếm tốc độ cao HSC của PLC tăng đúng bằng tần số × thời gian, KHÔNG mô phỏng từng xung.'],
  ],
  description: 'Nguồn xung tần số cài đặt dùng thử bộ đếm tốc độ cao HSC của PLC (thay cho encoder hoặc cảm biến tốc độ). Bật tắt bằng cách bấm vào thiết bị khi chạy mô phỏng.',
});

export const automationDevices: DeviceDef[] = [plc, ...PLC_PRODUCTS.map(plcProduct), ...EXP_MODULES.map(plcExpansion), analogModule, rs485Module, pulseGen, proximity, photo, temperature];
