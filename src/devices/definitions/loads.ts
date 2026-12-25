import { defineDevice } from '../build';
import { G } from '../gradients';
import { terminal } from '../parts2d';
import { bot, left, right, top } from '../pins';
import { operatorDevices, pilot2d } from './operator';
import type { DeviceDef, ParamDef, Shape } from '../../model/types';
import { GOLD, INK, circle, line, path, rect, text } from '../shapes';
import { BELT_GEOM, BELT_WEIGH_AT, BELT_PUSH_AT, BELT_SENSOR_AT, BRANCH_SENSOR_AT } from '../belt';
import { fan, motorBody, motorSymbol, plate } from '../motors2d';

/** Nhóm "Tải điện": đèn báo, bóng đèn, đèn huỳnh quang, còi, động cơ (kiểu thư viện SimuBus). */

/** Thông số điện dùng để tính dòng điện, công suất và dòng khởi động của động cơ. */
export const motorElec = (cos = 0.8, eta = 0.85, ratio = 6.5): ParamDef[] => [
  { key: 'cosphi', label: 'Hệ số công suất cos φ', kind: 'number', default: cos, min: 0.2 },
  { key: 'eta', label: 'Hiệu suất η', kind: 'number', default: eta, min: 0.3 },
  { key: 'startRatio', label: 'Dòng khởi động / dòng định mức', kind: 'number', default: ratio, min: 1 },
  { key: 'startTime', label: 'Thời gian khởi động', kind: 'number', default: 2, unit: 's', min: 0.1 },
  { key: 'load', label: 'Mức tải', kind: 'number', default: 100, unit: '%', min: 0 },
  { key: 'poles', label: 'Số cực', kind: 'select', options: ['2', '4', '6', '8'], default: '4' },
  { key: 'slip', label: 'Độ trượt định mức', kind: 'number', default: 4, unit: '%', min: 0 },
  { key: 'jam', label: 'Sự cố cơ khí', kind: 'select', options: ['Không', 'Kẹt rôto'], default: 'Không' },
  { key: 'insul', label: 'Cấp cách điện', kind: 'select', options: ['B', 'F', 'H'], default: 'B' },
  { key: 'burn', label: 'Cháy khi quá nhiệt', kind: 'select', options: ['Có', 'Không (chỉ cảnh báo)'], default: 'Có' },
];
const lampPower = (w: number): ParamDef => ({ key: 'power', label: 'Công suất', kind: 'number', default: w, unit: 'W', min: 0.1 });

const volt: ParamDef = {
  key: 'voltage',
  label: 'Điện áp',
  kind: 'select',
  default: '220 V AC',
  options: ['24 V DC', '24 V AC', '110 V AC', '220 V AC'],
};

const lampSch = operatorDevices.find((d) => d.type === 'lamp')!.shapesSch;

const pilot = (type: string, name: string, en: string, grad: string, onFill: string, glow: string): DeviceDef =>
  defineDevice({
    type,
    name,
    en,
    category: 'load',
    prefix: 'HL',
    size2d: { w: 90, h: 110 },
    sizeSch: { w: 120, h: 100 },
    pins: [top('X1', 1), bot('X2', 1)],
    shapes2d: pilot2d(grad, onFill, glow),
    shapesSch: lampSch,
    params: [volt, lampPower(2)],
    specs: [['Nguồn cấp', 'X1 - X2']],
    description: 'Đèn báo sáng khi có điện áp đúng định mức đặt vào hai đầu X1 và X2.',
  });

const lampGreen = pilot('lamp_green', 'Đèn báo xanh lá', 'green pilot lamp indicator light đèn tín hiệu', G.green, '#6dff9a', 'rgba(74,222,128,0.4)');
const lampRed = pilot('lamp_red', 'Đèn báo đỏ', 'red pilot lamp indicator light đèn tín hiệu', G.red, '#ff6b5e', 'rgba(255,90,76,0.4)');
const lampYellow = pilot('lamp_yellow', 'Đèn báo vàng', 'yellow amber pilot lamp indicator light đèn tín hiệu', G.yellow, '#ffe45e', 'rgba(255,214,64,0.45)');

const bulb = defineDevice({
  type: 'bulb',
  name: 'Bóng đèn sợi đốt',
  en: 'incandescent light bulb đèn dây tóc',
  category: 'load',
  prefix: 'EL',
  size2d: { w: 90, h: 130 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('X1', 1), bot('X2', 1)],
  shapes2d: [
    circle(45, 52, 31, { fill: G.glass, stroke: '#9aa6b2', sw: 1.4, on: { fill: '#fff3a6', stroke: '#e0a800' } }),
    circle(45, 52, 44, { fill: 'rgba(255,224,102,0.35)', stroke: 'none', show: 'on' }),
    path('M33 82 L40 60 L45 72 L50 60 L57 82', { stroke: '#6b7280', sw: 1.6, fill: 'none', on: { stroke: '#ff9d00' } }),
    rect(32, 82, 26, 24, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    line(32, 89, 58, 89, { stroke: '#7b838f', sw: 1.2 }),
    line(32, 96, 58, 96, { stroke: '#7b838f', sw: 1.2 }),
    rect(37, 106, 16, 8, { r: 3, fill: '#1c1d20', stroke: '#000', sw: 1 }),
    ...terminal(45, 10, 7),
    ...terminal(45, 120, 7),
  ],
  shapesSch: lampSch,
  params: [volt, { key: 'power', label: 'Công suất', kind: 'number', default: 60, unit: 'W', min: 1 }],
  specs: [['Nguồn cấp', 'X1 - X2']],
  description: 'Bóng đèn dây tóc: sáng khi có điện áp đúng định mức giữa X1 và X2.',
});

const fluorescent = defineDevice({
  type: 'fluorescent',
  name: 'Đèn huỳnh quang',
  en: 'fluorescent tube lamp neon đèn ống',
  category: 'load',
  prefix: 'EL',
  size2d: { w: 190, h: 44 },
  sizeSch: { w: 120, h: 100 },
  offset2d: 22,
  pins: [left('X1', 0), right('X2', 0)],
  shapes2d: [
    rect(20, 8, 150, 28, { r: 13, fill: G.tube, stroke: '#7b838f', sw: 1.2, on: { fill: '#f4ffe0', stroke: '#c9d98a' } }),
    rect(20, 8, 150, 28, { r: 13, fill: 'rgba(210,255,120,0.4)', stroke: 'none', show: 'on' }),
    rect(18, 12, 14, 20, { r: 3, fill: '#8d96a2', stroke: '#4b5260', sw: 1 }),
    rect(158, 12, 14, 20, { r: 3, fill: '#8d96a2', stroke: '#4b5260', sw: 1 }),
    ...terminal(10, 22, 7),
    ...terminal(180, 22, 7),
  ],
  shapesSch: lampSch,
  params: [volt, { key: 'power', label: 'Công suất', kind: 'number', default: 18, unit: 'W', min: 1 }],
  specs: [['Nguồn cấp', 'X1 - X2']],
  description: 'Đèn ống huỳnh quang (mô hình đơn giản): sáng khi có điện áp đúng định mức giữa X1 và X2.',
});

const buzzer = defineDevice({
  type: 'buzzer',
  name: 'Còi báo hiệu',
  en: 'buzzer siren horn alarm còi',
  category: 'load',
  prefix: 'HA',
  size2d: { w: 90, h: 110 },
  sizeSch: { w: 120, h: 100 },
  pins: [top('X1', 1), bot('X2', 1)],
  shapes2d: [
    ...pilot2d(G.red, '#ff6b5e', 'rgba(255,90,76,0.4)'),
    path('M32 48 Q45 38 58 48', { stroke: 'rgba(255,255,255,0.7)', sw: 1.5, fill: 'none', show: 'on' }),
    path('M27 43 Q45 28 63 43', { stroke: 'rgba(255,255,255,0.5)', sw: 1.5, fill: 'none', show: 'on' }),
  ],
  shapesSch: [
    line(60, 0, 60, 34),
    line(60, 66, 60, 100),
    circle(60, 50, 16, { stroke: INK, sw: 2, fill: 'transparent', on: { stroke: GOLD, fill: 'rgba(242,194,48,0.35)' } }),
    path('M52 56 Q60 36 68 56', { stroke: INK, sw: 2, fill: 'none' }),
  ],
  params: [volt, lampPower(3), { key: 'sound', label: 'Âm', kind: 'select', default: 'Liên tục', options: ['Liên tục', 'Ngắt quãng'] }],
  specs: [['Nguồn cấp', 'X1 - X2']],
  description: 'Còi báo hiệu kêu khi có điện áp đúng định mức giữa X1 và X2.',
});

const T = (xs: number[], y: number) => xs.flatMap((x) => terminal(x, y, 7));

/** Động cơ 3 pha nhìn ngang: thân, bảng tên và quạt quay (đầu cực do từng thiết bị tự đặt). */
function motorShapes(lines: string[], bodyGrad: string = G.motor, extra: Shape[] = []): Shape[] {
  return [
    ...motorBody(20, 28, 120, 98, bodyGrad),
    ...plate(62, 40, 74, 38, lines),
    ...extra,
    ...fan(52, 100, 30, 0.9),
  ];
}

const motor3kdb = defineDevice({
  type: 'motor3_kdb',
  name: 'Động cơ KĐB 3 pha',
  en: 'three phase induction motor asynchronous động cơ không đồng bộ',
  category: 'load',
  prefix: 'M',
  size2d: { w: 150, h: 150 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 40,
  offset2d: 25,
  pins: [top('U', 0), top('V', 1), top('W', 2), right('PE', 1)],
  shapes2d: [...motorShapes(['3-Phase', 'Induction Motor']), ...T([25, 65, 105], 10), ...terminal(140, 65, 7)],
  shapesSch: motorSymbol(120, 120, '3~', 'KĐB'),
  params: [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 380, unit: 'V', min: 1 },
    { key: 'power', label: 'Công suất', kind: 'number', default: 2.2, unit: 'kW', min: 0 },
    { key: 'speed', label: 'Tốc độ', kind: 'number', default: 1450, unit: 'vòng/phút', min: 1 },
    ...motorElec(),
  ],
  specs: [['Đầu cực', 'U V W (cuộn dây đã đấu sẵn bên trong)'], ['Tiếp địa', 'PE']],
  description:
    'Động cơ không đồng bộ 3 pha có sẵn 3 đầu cực U-V-W. Cấp đủ 3 pha khác nhau đúng điện áp định mức thì quay, đổi thứ tự hai pha sẽ đảo chiều. Cánh quạt quay khi mô phỏng chạy.',
});

const motor2s = defineDevice({
  type: 'motor_2speed',
  name: 'Động cơ 2 tốc độ',
  en: 'two speed motor dahlander động cơ hai tốc độ',
  category: 'load',
  prefix: 'M',
  size2d: { w: 160, h: 160 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 40,
  offset2d: 30,
  pins: [top('U1', 0), top('V1', 1), top('W1', 2), bot('U2', 0), bot('V2', 1), bot('W2', 2), right('PE', 1)],
  shapes2d: [
    ...motorBody(24, 30, 120, 100),
    ...plate(66, 42, 74, 38, ['2-Speed', 'Motor']),
    ...fan(56, 102, 30, 0.9),
    ...T([30, 70, 110], 10),
    ...T([30, 70, 110], 150),
    ...terminal(150, 70, 7),
  ],
  shapesSch: motorSymbol(120, 120, '3~', '2 tốc độ'),
  params: [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 380, unit: 'V', min: 1 },
    { key: 'power', label: 'Công suất', kind: 'number', default: 1.5, unit: 'kW', min: 0 },
    { key: 'speeds', label: 'Tốc độ', kind: 'select', default: '700 / 1400 rpm', options: ['700 / 1400 rpm', '1400 / 2800 rpm'] },
    ...motorElec(0.8, 0.82),
  ],
  specs: [
    ['Tốc độ thấp', 'Cấp 3 pha vào U1-V1-W1, để hở U2-V2-W2 (đấu Δ)'],
    ['Tốc độ cao', 'Nối ngắn U1-V1-W1, cấp 3 pha vào U2-V2-W2 (đấu YY)'],
    ['Tiếp địa', 'PE'],
  ],
  description:
    'Động cơ hai tốc độ kiểu Dahlander. Tốc độ thấp: cấp U1-V1-W1; tốc độ cao: nối ngắn U1-V1-W1 và cấp U2-V2-W2. Cấp cả hai nhóm cùng lúc là sai. Quạt quay chậm ở tốc độ thấp, nhanh ở tốc độ cao.',
});

const motorDc = defineDevice({
  type: 'motor_dc',
  name: 'Động cơ DC',
  en: 'dc motor direct current',
  category: 'load',
  prefix: 'M',
  size2d: { w: 130, h: 150 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 40,
  offset2d: 25,
  pins: [top('A+', 0), top('A-', 1), bot('F+', 0), bot('F-', 1)],
  shapes2d: [
    rect(14, 114, 92, 8, { r: 3, fill: '#6b7380', stroke: '#3d4450', sw: 1 }),
    rect(14, 36, 100, 80, { r: 22, fill: G.teal, stroke: '#2a6a7c', sw: 1.6 }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => line(34 + i * 11, 44, 34 + i * 11, 108, { stroke: 'rgba(255,255,255,0.3)', sw: 2 })),
    rect(100, 52, 22, 48, { r: 6, fill: G.metal, stroke: '#5b6672', sw: 1.2 }),
    ...plate(52, 46, 56, 26, ['Direct-Current', 'motor'], 7),
    ...fan(40, 98, 28, 0.8),
    ...T([25, 65], 10),
    ...T([25, 65], 140),
  ],
  shapesSch: motorSymbol(120, 120, 'DC', 'một chiều'),
  params: [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 220, unit: 'V', min: 1 },
    { key: 'power', label: 'Công suất', kind: 'number', default: 0.75, unit: 'kW', min: 0 },
    { key: 'rpm', label: 'Tốc độ', kind: 'number', default: 1500, unit: 'rpm' },
    { key: 'excitation', label: 'Kích từ', kind: 'select', default: 'Độc lập', options: ['Độc lập', 'Song song', 'Nối tiếp', 'Nam châm vĩnh cửu'] },
    ...motorElec(1, 0.8, 2.5).filter((p) => p.key !== 'cosphi'),
  ],
  specs: [['Phần ứng', 'A+ / A-'], ['Kích từ', 'F+ / F-']],
  description:
    'Động cơ một chiều: cấp DC đúng định mức vào phần ứng A+/A-; kích từ độc lập hoặc song song cần cấp thêm DC cho F+/F-. Đảo cực phần ứng thì đảo chiều quay (cánh quạt quay theo).',
});

const motorVib = defineDevice({
  type: 'motor_vibration',
  name: 'Động cơ rung',
  en: 'vibration motor vibrating động cơ rung',
  category: 'load',
  prefix: 'M',
  size2d: { w: 160, h: 160 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 40,
  offset2d: 30,
  pins: [top('U1', 0), top('V1', 1), top('W1', 2), bot('U2', 0), bot('V2', 1), bot('W2', 2), right('PE', 1)],
  shapes2d: [
    rect(6, 58, 148, 44, { r: 8, fill: G.metal, stroke: '#5b6672', sw: 1.2, shake: 1.5 } as never),
    rect(28, 36, 104, 88, { r: 14, fill: G.navy, stroke: '#17346f', sw: 1.6, shake: 1.5 } as never),
    ...plate(48, 62, 64, 36, ['Vibration', 'Motor']).map((sh) => ({ ...sh, shake: 1.5 }) as Shape),
    // Hai đầu có quả lệch tâm quay: tạo rung.
    circle(18, 80, 11, { fill: '#2b2f36', stroke: '#000', sw: 1 }),
    { ...circle(18, 72, 5, { fill: '#e8b13a', stroke: '#8a5d00', sw: 1 }), spin: { cx: 18, cy: 80, period: 0.25 } } as Shape,
    circle(142, 80, 11, { fill: '#2b2f36', stroke: '#000', sw: 1 }),
    { ...circle(142, 72, 5, { fill: '#e8b13a', stroke: '#8a5d00', sw: 1 }), spin: { cx: 142, cy: 80, period: 0.25 } } as Shape,
    ...T([30, 70, 110], 10),
    ...T([30, 70, 110], 150),
    ...terminal(150, 70, 7),
  ],
  shapesSch: motorSymbol(120, 120, '3~', 'rung'),
  params: [
    {
      key: 'connection',
      label: 'Điện áp / kiểu đấu',
      kind: 'select',
      default: '380 V Δ',
      options: ['380 V Δ', '220 V Δ / 380 V Y', '660 V Y'],
    },
    { key: 'power', label: 'Công suất', kind: 'number', default: 0.55, unit: 'kW', min: 0 },
    { key: 'force', label: 'Lực kích rung', kind: 'number', default: 5, unit: 'kN', min: 0 },
    ...motorElec(0.7, 0.75, 5),
  ],
  specs: [['Cuộn dây', 'U1-U2, V1-V2, W1-W2 (đấu sao hoặc tam giác như động cơ 3 pha)'], ['Tiếp địa', 'PE']],
  description:
    'Động cơ rung 3 pha dùng cho sàng, băng tải rung. Đấu và cấp điện như động cơ 3 pha có 6 đầu cực; khi chạy thân động cơ rung và hai quả lệch tâm quay.',
});


/** Băng tải mini: motor giảm tốc bên trái, dây băng chạy, thùng hàng trượt theo chiều quay (thuận = sang phải). */
function conveyor2d(w: number, h: number): Shape[] {
  const beltL = 104, beltR = w - 12, beltY = 96, beltH = 30;
  const box = (x: number, y: number, bw: number, bh: number, period: number, fill: string): Shape[] => {
    const sl = { dx: 220, period };
    const mk = (sh: Shape): Shape => ({ ...sh, slide: sl }) as Shape;
    return [
      mk(rect(x, y, bw, bh, { r: 2, fill, stroke: '#6b4a1f', sw: 1.2 })),
      mk(rect(x + bw / 2 - 5, y, 10, bh, { fill: '#ecd29a', stroke: 'none' })),
      mk(rect(x + 4, y + bh - 12, 12, 8, { r: 1, fill: '#fff', stroke: '#9a7b3d', sw: 0.6 })),
    ];
  };
  return [
    rect(0, h - 8, w, 6, { r: 3, fill: 'rgba(0,0,0,0.18)', stroke: 'none' }),
    // chân đế
    rect(150, 124, 8, h - 134, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(420, 124, 8, h - 134, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(140, h - 14, 28, 6, { r: 2, fill: '#3d4450', stroke: 'none' }),
    rect(410, h - 14, 28, 6, { r: 2, fill: '#3d4450', stroke: 'none' }),
    // khung và dây băng
    rect(beltL - 4, beltY - 2, beltR - beltL + 8, beltH + 4, { r: 15, fill: G.metal, stroke: '#6b7380', sw: 1.4 }),
    rect(beltL, beltY, beltR - beltL, beltH, { r: 14, fill: '#2a2d33', stroke: '#0e1013', sw: 1.2 }),
    { ...line(beltL + 14, beltY + 5, beltR - 14, beltY + 5, { stroke: '#6b7380', sw: 2.4 }), dash: '9 11', cls: 'belt-run' } as Shape,
    { ...line(beltL + 14, beltY + beltH - 5, beltR - 14, beltY + beltH - 5, { stroke: '#4a4f58', sw: 2.4 }), dash: '9 11', cls: 'belt-run' } as Shape,
    // con lăn hai đầu
    circle(beltL + 14, beltY + beltH / 2, 11, { fill: G.metal, stroke: '#6b7380', sw: 1.2 }),
    circle(beltR - 14, beltY + beltH / 2, 11, { fill: G.metal, stroke: '#6b7380', sw: 1.2 }),
    { ...line(beltL + 14, beltY + beltH / 2 - 8, beltL + 14, beltY + beltH / 2 + 8, { stroke: '#5b6672', sw: 2 }), spin: { cx: beltL + 14, cy: beltY + beltH / 2, period: 1.2 } } as Shape,
    { ...line(beltR - 14, beltY + beltH / 2 - 8, beltR - 14, beltY + beltH / 2 + 8, { stroke: '#5b6672', sw: 2 }), spin: { cx: beltR - 14, cy: beltY + beltH / 2, period: 1.2 } } as Shape,
    // thùng hàng (đứng yên giữa băng khi dừng, trượt khi chạy)
    ...box(215, 58, 44, 36, 7, '#c8975a'),
    ...box(320, 70, 30, 24, 7, '#d9a86a'),
    // hộp số + motor
    ...motorBody(8, 78, 62, 54),
    rect(66, 84, 34, 44, { r: 6, fill: G.blue, stroke: '#123f80', sw: 1.4 }),
    rect(70, 90, 26, 12, { r: 2, fill: '#e9ecef', stroke: '#8d95a1', sw: 0.8 }),
    text(83, 99.5, 'i=30', { size: 7, weight: 700, fill: '#1f242c' }),
    circle(83, 116, 7, { fill: G.metal, stroke: '#5b6672', sw: 1 }),
    ...fan(24, 108, 16, 0.5),
    rect(22, 62, 50, 18, { r: 3, fill: '#4b5260', stroke: '#2a2f38', sw: 1 }),
    line(25, 12, 25, 62, { stroke: '#3a3e46', sw: 2 }), line(55, 12, 55, 62, { stroke: '#3a3e46', sw: 2 }), line(85, 12, 85, 62, { stroke: '#3a3e46', sw: 2 }),
    text(w / 2 + 20, 146, '◀ NGHỊCH        THUẬN ▶', { size: 8, weight: 700, fill: '#5b6672' }),
    ...T([25, 55, 85], 10),
    ...terminal(25, h - 10, 7),
  ];
}

const conveyorDev = defineDevice({
  type: 'conveyor',
  name: 'Băng tải (motor giảm tốc)',
  en: 'conveyor belt gear motor băng tải thùng hàng',
  category: 'load',
  prefix: 'M',
  size2d: { w: 480, h: 170 },
  sizeSch: { w: 120, h: 120 },
  pitch2d: 30,
  offset2d: 25,
  pins: [top('U', 0), top('V', 1), top('W', 2), bot('PE', 0)],
  shapes2d: conveyor2d(480, 170),
  shapesSch: motorSymbol(120, 120, '3~', 'Băng tải'),
  params: [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 380, unit: 'V', min: 1 },
    { key: 'power', label: 'Công suất motor', kind: 'number', default: 0.75, unit: 'kW', min: 0 },
    { key: 'speed', label: 'Tốc độ motor', kind: 'number', default: 1450, unit: 'vòng/phút', min: 1 },
    { key: 'ratio', label: 'Tỉ số truyền hộp số', kind: 'number', default: 30, min: 1 },
    ...motorElec(),
  ],
  specs: [['Đầu cực', 'U V W'], ['Tiếp địa', 'PE'], ['Chiều chạy', 'Thuận: thùng đi sang phải; nghịch: sang trái']],
  description:
    'Băng tải mini có sẵn motor 3 pha giảm tốc. Cấp 3 pha đúng điện áp thì băng tải chạy: thứ tự pha thuận → thùng hàng đi sang phải, đổi hai pha (hoặc đảo chiều bằng contactor/biến tần) → thùng đi sang trái. Qua biến tần, tần số càng thấp băng chạy càng chậm.',
});


/** Phần thêm của băng phân loại: cần gạt xi lanh, băng nhánh bên dưới, cảm biến S3, encoder và đầu cực. */
function sortBits(h: number, R: (sh: Shape) => Shape): Shape[] {
  const g = BELT_GEOM;
  const span = g.r - g.l - 2 * g.pad;
  const xp = g.l + g.pad + BELT_PUSH_AT * span;
  const bx0 = xp - 20;
  const by = 176;
  const x3 = bx0 + 8 + BRANCH_SENSOR_AT * (g.r - bx0 - 16);
  return [
    // băng nhánh bên dưới (chạy chung động cơ)
    rect(bx0, by, g.r - bx0, 26, { r: 13, fill: '#2a2d33', stroke: '#0e1013', sw: 1.2 }),
    { ...line(bx0 + 12, by + 5, g.r - 12, by + 5, { stroke: '#6b7380', sw: 2.2 }), dash: '9 11', cls: 'belt-run' } as Shape,
    rect(g.r - 40, by + 26, 6, h - by - 44, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(bx0 + 20, by + 26, 6, h - by - 44, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(bx0 + 2, by - 30, 4, 30, { fill: 'rgba(0,0,0,0.0)', stroke: 'none' }),
    text(bx0 + 70, by + 44, 'BĂNG NHÁNH', { size: 7, weight: 700, fill: '#5b6672' }),
    // xi lanh gạt trên băng chính: thụt / duỗi theo cờ pe
    R(rect(xp - 15, g.y - 92, 30, 28, { r: 4, fill: '#1f5fbf', stroke: '#123f80', sw: 1.4 })),
    R(text(xp, g.y - 74, 'Y1', { size: 8, weight: 700, fill: '#ffffff' })),
    R({ ...rect(xp - 3, g.y - 64, 6, 14, { fill: '#c7cdd6', stroke: '#6b7380', sw: 1 }), noflag: 'pe' } as Shape),
    R({ ...rect(xp - 3, g.y - 64, 6, 52, { fill: '#c7cdd6', stroke: '#6b7380', sw: 1 }), flag: 'pe' } as Shape),
    R({ ...rect(xp - 14, g.y - 14, 28, 5, { r: 1.5, fill: '#8d95a1', stroke: '#4b5260', sw: 1 }), flag: 'pe' } as Shape),
    // cảm biến S3 cuối nhánh
    rect(x3 - 3, by - 40, 6, 24, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(x3 - 9, by - 52, 18, 14, { r: 3, fill: '#2f3640', stroke: '#11151a', sw: 1 }),
    { ...circle(x3, by - 45, 3.6, { fill: '#7a828d', stroke: '#11151a', sw: 0.6 }), noflag: 's3' } as Shape,
    { ...circle(x3, by - 45, 3.6, { fill: '#38d46a', stroke: '#11151a', sw: 0.6 }), flag: 's3' } as Shape,
    text(x3, by - 56, 'S3', { size: 8, weight: 700, fill: '#5b6672' }),
    // encoder trên trục tang trái
    circle(g.l - 4, g.y + g.hh / 2, 6, { fill: '#e9ecef', stroke: '#5b6672', sw: 1.2 }),
    text(g.l - 4, g.y + g.hh + 12, 'ENC', { size: 7, weight: 700, fill: '#5b6672' }),
    ...T([25, 85, 115, 145, 175, 205, 235, 265, 295, 325, 355, 385, 415], h - 10),
  ];
}

/** Phần thêm của băng an toàn có cân: dây kéo A/B, giả lập lệch băng, bàn cân và các đầu cực thêm. */
function safeBits(w: number, h: number, R: (sh: Shape) => Shape): Shape[] {
  const g = BELT_GEOM;
  const span = g.r - g.l - 2 * g.pad;
  const xw = g.l + g.pad + BELT_WEIGH_AT * span;
  const handle = (x: number, n: number, flag: string, label: string): Shape[] => [
    { ...circle(x, 140, 10, { fill: '#e8564a', stroke: '#7a1d14', sw: 1.4 }), noflag: flag } as Shape,
    { ...circle(x, 152, 10, { fill: '#7a0f0f', stroke: '#3d0707', sw: 1.4 }), flag } as Shape,
    { ...circle(x, 146, 14, { fill: 'rgba(0,0,0,0.01)', stroke: 'none' }), btn: n } as Shape,
    text(x, 172, label, { size: 7, weight: 700, fill: '#5b6672' }),
  ];
  const drift = (x: number, n: number, flag: string, label: string): Shape[] => [
    { ...rect(x, 150, 58, 18, { r: 4, fill: '#f3d46a', stroke: '#9a7b1d', sw: 1.2 }), noflag: flag } as Shape,
    { ...rect(x, 150, 58, 18, { r: 4, fill: '#e8564a', stroke: '#7a1d14', sw: 1.2 }), flag } as Shape,
    { ...rect(x, 150, 58, 18, { r: 4, fill: 'rgba(0,0,0,0.01)', stroke: 'none' }), btn: n } as Shape,
    text(x + 29, 162, label, { size: 7, weight: 700, fill: '#1f242c' }),
  ];
  return [
    line(g.l + 6, 140, g.r - 2, 140, { stroke: '#c0392b', sw: 2.2 }),
    ...handle(g.l + 12, 2, 'za', 'DÂY KÉO A'),
    ...handle(g.r - 12, 3, 'zb', 'DÂY KÉO B'),
    ...drift(g.l + 58, 4, 'da', 'LỆCH TRÁI'),
    ...drift(g.l + 124, 5, 'db', 'LỆCH PHẢI'),
    { ...text(g.l + 215, 162, 'BĂNG RÁCH', { size: 9, weight: 700, fill: '#c0392b' }), flag: 'torn' } as Shape,
    // bàn cân dưới mặt băng
    R(rect(xw - 35, g.y + g.hh + 2, 70, 12, { r: 3, fill: '#d6a400', stroke: '#7a5f00', sw: 1.2 })),
    R(text(xw, g.y + g.hh + 11.5, 'CÂN', { size: 8, weight: 700, fill: '#1f242c' })),
    ...[25, 55, 85, 115, 145, 175, 205, 235].flatMap((y) => terminal(w - 10, y, 7)),
    ...T([445], h - 10),
  ];
}

/** Băng tải đa năng: khung băng nghiêng được, thùng hàng thật vẽ động từ trạng thái mô phỏng (xem DeviceNode). */
function conveyorPro2d(w: number, h: number, sort = false, safe = false): Shape[] {
  const { l: beltL, r: beltR, y: beltY, hh: beltH } = BELT_GEOM;
  const rot = { cx: beltL, cy: beltY + beltH / 2, key: 'tilt', max: 30, a0: 0, a1: -30 };
  const R = (sh: Shape): Shape => ({ ...sh, rot }) as Shape;
  const W = (sh: Shape, is: string[]): Shape => ({ ...sh, when: { key: 'surface', is } }) as Shape;
  const belts = ['Băng cao su', 'Băng PVC trơn'];
  const rollers: Shape[] = [];
  for (let x = beltL + 20; x < beltR - 10; x += 26) rollers.push(R(W(circle(x, beltY + beltH / 2 + 2, 11, { fill: G.metal, stroke: '#6b7380', sw: 1.2 }), ['Con lăn'])));
  const sensor = (frac: number, flag: string, label: string): Shape[] => {
    const x = beltL + BELT_GEOM.pad + frac * (beltR - beltL - 2 * BELT_GEOM.pad);
    return [
      R(rect(x - 3, beltY - 54, 6, 28, { fill: '#5b6672', stroke: '#2f3640', sw: 1 })),
      R(rect(x - 9, beltY - 66, 18, 14, { r: 3, fill: '#2f3640', stroke: '#11151a', sw: 1 })),
      R({ ...circle(x, beltY - 59, 3.6, { fill: '#7a828d', stroke: '#11151a', sw: 0.6 }), noflag: flag } as Shape),
      R({ ...circle(x, beltY - 59, 3.6, { fill: '#38d46a', stroke: '#11151a', sw: 0.6 }), flag } as Shape),
      R(text(x, beltY - 70, label, { size: 8, weight: 700, fill: '#5b6672' })),
    ];
  };
  return [
    rect(0, h - 8, w, 6, { r: 3, fill: 'rgba(0,0,0,0.18)', stroke: 'none' }),
    rect(250, 124, 8, h - 134, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(420, 124, 8, h - 134, { fill: '#5b6672', stroke: '#2f3640', sw: 1 }),
    rect(240, h - 14, 28, 6, { r: 2, fill: '#3d4450', stroke: 'none' }),
    rect(410, h - 14, 28, 6, { r: 2, fill: '#3d4450', stroke: 'none' }),
    R(rect(beltL - 4, beltY - 2, beltR - beltL + 8, beltH + 4, { r: 15, fill: G.metal, stroke: '#6b7380', sw: 1.4 })),
    R(W(rect(beltL, beltY, beltR - beltL, beltH, { r: 14, fill: '#2a2d33', stroke: '#0e1013', sw: 1.2 }), belts)),
    R(W({ ...line(beltL + 14, beltY + 5, beltR - 14, beltY + 5, { stroke: '#6b7380', sw: 2.4 }), dash: '9 11', cls: 'belt-run' } as Shape, belts)),
    R(W({ ...line(beltL + 14, beltY + beltH - 5, beltR - 14, beltY + beltH - 5, { stroke: '#4a4f58', sw: 2.4 }), dash: '9 11', cls: 'belt-run' } as Shape, belts)),
    ...rollers,
    ...sensor(BELT_SENSOR_AT[0], 's1', 'S1'),
    ...sensor(BELT_SENSOR_AT[1], 's2', 'S2'),
    // nút thả thùng (nhấn giữ trong khi chạy mô phỏng)
    { ...circle(150, 44, 15, { fill: '#1e8f46', stroke: '#0d4a22', sw: 1.6, on: { fill: '#38d46a' } }), btn: 1 } as Shape,
    text(150, 47, 'THẢ', { size: 8, weight: 700, fill: '#ffffff' }),
    text(150, 70, 'thùng', { size: 7, fill: '#5b6672' }),
    ...motorBody(8, 78, 62, 54),
    rect(66, 84, 34, 44, { r: 6, fill: G.blue, stroke: '#123f80', sw: 1.4 }),
    rect(70, 90, 26, 12, { r: 2, fill: '#e9ecef', stroke: '#8d95a1', sw: 0.8 }),
    text(83, 99.5, 'i', { size: 7, weight: 700, fill: '#1f242c' }),
    circle(83, 116, 7, { fill: G.metal, stroke: '#5b6672', sw: 1 }),
    ...fan(24, 108, 16, 0.5),
    rect(22, 62, 50, 18, { r: 3, fill: '#4b5260', stroke: '#2a2f38', sw: 1 }),
    line(25, 12, 25, 62, { stroke: '#3a3e46', sw: 2 }), line(55, 12, 55, 62, { stroke: '#3a3e46', sw: 2 }), line(85, 12, 85, 62, { stroke: '#3a3e46', sw: 2 }),
    ...T([25, 55, 85], 10),
    ...(sort ? [...sortBits(h, R), ...(safe ? safeBits(w, h, R) : [])] : [
      ...T([25, 85, 115, 145, 175], h - 10),
      text(85, h - 24, '+24V', { size: 7, weight: 700, fill: '#5b6672' }),
      text(115, h - 24, '0V', { size: 7, weight: 700, fill: '#5b6672' }),
      text(145, h - 24, 'S1', { size: 7, weight: 700, fill: '#5b6672' }),
      text(175, h - 24, 'S2', { size: 7, weight: 700, fill: '#5b6672' }),
    ]),
  ];
}

const conveyorProParams = (): DeviceDef['params'] => [
    { key: 'voltage', label: 'Điện áp', kind: 'number', default: 380, unit: 'V', min: 1 },
    { key: 'power', label: 'Công suất motor', kind: 'number', default: 0.37, unit: 'kW', min: 0 },
    { key: 'speed', label: 'Tốc độ motor', kind: 'number', default: 1450, unit: 'vòng/phút', min: 1 },
    { key: 'ratio', label: 'Tỉ số truyền hộp số', kind: 'number', default: 30, min: 1 },
    { key: 'drum', label: 'Đường kính tang dẫn', kind: 'number', default: 0.1, unit: 'm', min: 0.02 },
    { key: 'length', label: 'Chiều dài băng', kind: 'number', default: 2, unit: 'm', min: 0.5 },
    { key: 'surface', label: 'Kiểu mặt băng', kind: 'select', options: ['Băng cao su', 'Băng PVC trơn', 'Con lăn'], default: 'Băng cao su' },
    { key: 'tilt', label: 'Góc nghiêng (đầu phải cao hơn)', kind: 'number', default: 0, unit: '°', min: 0 },
    { key: 'boxLen', label: 'Chiều dài thùng', kind: 'number', default: 0.3, unit: 'm', min: 0.05 },
    { key: 'boxKg', label: 'Khối lượng thùng cỡ vừa', kind: 'number', default: 5, unit: 'kg', min: 0 },
    { key: 'boxH', label: 'Chiều cao thùng cỡ vừa', kind: 'number', default: 0.25, unit: 'm', min: 0.02 },
    { key: 'boxMix', label: 'Cỡ thùng được thả', kind: 'select', options: ['Một cỡ (vừa)', 'Xen kẽ nhỏ-vừa-to', 'Chỉ thùng nhỏ', 'Chỉ thùng to'], default: 'Một cỡ (vừa)' },
    { key: 's1H', label: 'Độ cao lắp cảm biến S1 (0 = thấy mọi thùng)', kind: 'number', default: 0, unit: 'm', min: 0 },
    { key: 's2H', label: 'Độ cao lắp cảm biến S2 (0 = thấy mọi thùng)', kind: 'number', default: 0, unit: 'm', min: 0 },
    { key: 'maxKg', label: 'Tải tối đa trên băng', kind: 'number', default: 60, unit: 'kg', min: 1 },
    { key: 'ramp', label: 'Thời gian tăng/giảm tốc băng', kind: 'number', default: 0.4, unit: 's', min: 0.02 },
    { key: 'brake', label: 'Phanh dừng băng', kind: 'select', options: ['Không', 'Có'], default: 'Không' },
    { key: 'autofeed', label: 'Tự thả thùng mỗi (0 = tắt)', kind: 'number', default: 0, unit: 's', min: 0 },
    { key: 'feedEnd', label: 'Đầu cấp thùng', kind: 'select', options: ['Đầu trái', 'Đầu phải'], default: 'Đầu trái' },
    { key: 'endAct', label: 'Cuối băng', kind: 'select', options: ['Rơi khỏi băng', 'Dừng ở cuối'], default: 'Rơi khỏi băng' },
    { key: 'sensor', label: 'Kiểu cảm biến S1, S2', kind: 'select', options: ['PNP', 'NPN'], default: 'PNP' },
    ...motorElec(),
];

const conveyorPro = defineDevice({
  type: 'conveyor_pro',
  name: 'Băng tải đa năng (cảm biến + thùng hàng)',
  en: 'conveyor belt multifunction sensor box counter tilt roller băng tải đa năng thùng hàng',
  category: 'load',
  prefix: 'M',
  size2d: { w: 480, h: 170 },
  sizeSch: { w: 240, h: 120 },
  pitch2d: 30,
  offset2d: 25,
  pins: [top('U', 0), top('V', 1), top('W', 2), bot('PE', 0), bot('P', 2, '+24V'), bot('N', 3, '0V'), bot('O1', 4, 'S1'), bot('O2', 5, 'S2')],
  shapes2d: conveyorPro2d(480, 170),
  shapesSch: motorSymbol(240, 120, '3~', 'Băng tải đa năng'),
  params: conveyorProParams(),
  specs: [
    ['Đầu cực động cơ', 'U V W, PE'],
    ['Cảm biến', '+24V, 0V, S1 (gần đầu trái), S2 (gần đầu phải); PNP nối +24V ra S khi có thùng, NPN nối 0V'],
    ['Thả thùng', 'Nhấn nút THẢ trên băng khi đang mô phỏng, hoặc đặt tự thả theo chu kỳ'],
    ['Giới hạn', 'Thùng là khối chữ nhật một hàng, chưa có băng 2 tầng/rẽ nhánh, chưa có gạt thùng'],
  ],
  description:
    'Băng tải có motor 3 pha giảm tốc, hai cảm biến đầu/cuối có tiếp điểm ra để nối PLC, thùng hàng chạy thật theo băng (chặn nhau, đếm, rơi hoặc dừng ở cuối). Chỉnh chiều dài, mặt băng (cao su, PVC, con lăn), góc nghiêng (dốc lớn hơn ma sát thì thùng trượt ngược), khối lượng và tải tối đa, thời gian tăng/giảm tốc hoặc phanh. Qua biến tần, tần số càng thấp băng chạy càng chậm.',
});

const conveyorSort = defineDevice({
  type: 'conveyor_sort',
  name: 'Băng tải phân loại (gạt thùng, băng nhánh, encoder)',
  en: 'conveyor sorting pusher diverter branch encoder cylinder băng tải phân loại gạt thùng rẽ nhánh',
  category: 'load',
  prefix: 'M',
  size2d: { w: 480, h: 260 },
  sizeSch: { w: 560, h: 120 },
  pitch2d: 30,
  offset2d: 25,
  pins: [
    top('U', 0), top('V', 1), top('W', 2), bot('PE', 0), bot('P', 2, '+24V'), bot('N', 3, '0V'), bot('O1', 4, 'S1'), bot('O2', 5, 'S2'), bot('O3', 6, 'S3'),
    bot('Y1', 7, 'Y1'), bot('Y2', 8, 'Y2'), bot('LS1', 9, 'LS1'), bot('LS2', 10, 'LS2'), bot('EA', 11, 'EA'), bot('EB', 12, 'EB'), bot('AO', 13, 'AO'),
  ],
  shapes2d: conveyorPro2d(480, 260, true),
  shapesSch: motorSymbol(560, 120, '3~', 'Băng tải phân loại'),
  params: [
    ...conveyorProParams(),
    { key: 'coilV', label: 'Điện áp cuộn gạt Y1-Y2', kind: 'number', default: 24, unit: 'V DC', min: 1 },
    { key: 'range', label: 'Cảm biến khoảng cách AO: tầm đo (10 V)', kind: 'number', default: 0.5, unit: 'm', min: 0.1 },
    { key: 'stroke', label: 'Thời gian duỗi/thụt cần gạt', kind: 'number', default: 0.4, unit: 's', min: 0.05 },
    { key: 'ppr', label: 'Encoder: số xung mỗi vòng tang', kind: 'number', default: 600, min: 1 },
  ],
  specs: [
    ['Động cơ', 'U V W, PE; băng nhánh chạy chung động cơ với băng chính'],
    ['Cảm biến', '+24V, 0V, S1 (đầu), S2 (cuối), S3 (cuối băng nhánh); PNP nối +24V ra chân S khi có thùng'],
    ['Bộ gạt', 'Cuộn Y1-Y2 24 V DC: có điện thì cần duỗi, thùng ở vị trí gạt rơi xuống băng nhánh. LS1 đóng khi thụt hết, LS2 đóng khi duỗi hết (nối từ +24V)'],
    ['Encoder', 'EA nối +24V khi băng chạy, EB nối +24V khi chạy thuận; đưa EA vào I0-I3 của PLC để đếm xung HSC'],
    ['Cảm biến khoảng cách', 'AO: 0-10 V theo chiều cao thùng dưới S1 (10 V ứng với tầm đo), cấp 24 V giữa +24V và 0V; đưa vào mô-đun AI của PLC để phân loại thùng cao/thấp'],
    ['Giới hạn', 'Gạt vẽ dạng cần đẩy từ trên xuống (hình nhìn nghiêng), chưa có nhánh thứ ba; encoder đếm theo tần số, không có pha A/B thật; chưa nối khí nén'],
  ],
  description:
    'Băng tải đa năng có thêm bộ gạt xi lanh (điều khiển bằng cuộn 24 V DC, có hai công tắc hành trình LS1 LS2), băng nhánh bên dưới có cảm biến S3 và encoder để PLC biết quãng đường băng đã chạy. Thùng tới vị trí gạt lúc cần duỗi thì bị đẩy xuống băng nhánh, các thùng khác đi tiếp băng chính. PLC phải tính thời gian hoặc đếm xung để gạt đúng lúc.',
});

const conveyorSafe = defineDevice({
  type: 'conveyor_safe',
  name: 'Băng tải an toàn có cân (dây kéo, lệch băng, bàn cân)',
  en: 'conveyor safety pull cord emergency stop misalignment belt scale weigh loadcell băng tải an toàn dây kéo dừng khẩn cấp lệch băng cân',
  category: 'load',
  prefix: 'M',
  size2d: { w: 560, h: 260 },
  sizeSch: { w: 640, h: 330 },
  pitch2d: 30,
  offset2d: 25,
  pins: [
    top('U', 0), top('V', 1), top('W', 2), bot('PE', 0), bot('P', 2, '+24V'), bot('N', 3, '0V'), bot('O1', 4, 'S1'), bot('O2', 5, 'S2'), bot('O3', 6, 'S3'),
    bot('Y1', 7, 'Y1'), bot('Y2', 8, 'Y2'), bot('LS1', 9, 'LS1'), bot('LS2', 10, 'LS2'), bot('EA', 11, 'EA'), bot('EB', 12, 'EB'), bot('AO', 13, 'AO'),
    right('ZA1', 0), right('ZA2', 1), right('ZB1', 2), right('ZB2', 3), right('MA1', 4), right('MA2', 5), right('MB1', 6), right('MB2', 7), bot('AW', 14, 'AW'),
  ],
  shapes2d: conveyorPro2d(560, 260, true, true),
  shapesSch: motorSymbol(640, 330, '3~', 'Băng tải an toàn có cân'),
  params: [
    ...conveyorProParams(),
    { key: 'coilV', label: 'Điện áp cuộn gạt Y1-Y2', kind: 'number', default: 24, unit: 'V DC', min: 1 },
    { key: 'range', label: 'Cảm biến khoảng cách AO: tầm đo (10 V)', kind: 'number', default: 0.5, unit: 'm', min: 0.1 },
    { key: 'stroke', label: 'Thời gian duỗi/thụt cần gạt', kind: 'number', default: 0.4, unit: 's', min: 0.05 },
    { key: 'ppr', label: 'Encoder: số xung mỗi vòng tang', kind: 'number', default: 600, min: 1 },
    { key: 'scaleLen', label: 'Chiều dài bàn cân', kind: 'number', default: 0.4, unit: 'm', min: 0.1 },
    { key: 'wRange', label: 'Cân AW: khối lượng ứng với 10 V', kind: 'number', default: 10, unit: 'kg', min: 0.5 },
    { key: 'lightEvery', label: 'Cứ mỗi N thùng có 1 thùng thiếu hàng (nhẹ 60 %, 0 = tắt)', kind: 'number', default: 0, min: 0 },
    { key: 'driftT', label: 'Chạy lệch quá bao lâu thì rách mép (0 = không rách)', kind: 'number', default: 10, unit: 's', min: 0 },
  ],
  specs: [
    ['Động cơ', 'U V W, PE; băng nhánh chạy chung động cơ với băng chính'],
    ['Dây kéo dừng khẩn cấp', 'ZA1-ZA2 (dây A, đầu trái) và ZB1-ZB2 (dây B, đầu phải): tiếp điểm thường đóng, mở khi giật dây. Phải mắc nối tiếp vào mạch dừng. Dây giật là chốt, nhấn lần nữa để reset'],
    ['Cảm biến lệch băng', 'MA1-MA2 (lệch trái) và MB1-MB2 (lệch phải): thường đóng, mở khi băng lệch. Nhấn nút LỆCH TRÁI/PHẢI để giả lập sự cố'],
    ['Bàn cân', 'AW: 0-10 V theo khối lượng đè lên bàn cân (10 V ứng với "khối lượng ứng với 10 V"), cấp 24 V giữa +24V và 0V; vào mô-đun AI của PLC'],
    ['Còn lại', 'Giống băng phân loại: S1 S2 S3, gạt Y1-Y2 với LS1 LS2, encoder EA EB, cảm biến khoảng cách AO'],
    ['Giới hạn', 'Dây kéo và lệch băng chỉ là tiếp điểm, mạch dừng do người dùng mắc; chỉ có tiếp điểm thường đóng (chưa có tiếp điểm NO); cân động đọc tổng phần thùng nằm trên bàn, không lọc rung hay hiệu chuẩn'],
  ],
  description:
    'Băng tải phân loại có thêm an toàn và cân. Hai dây kéo dừng khẩn cấp hai đầu băng và hai cảm biến lệch băng là các tiếp điểm thường đóng, phải mắc nối tiếp vào mạch dừng của contactor mới có tác dụng. Bàn cân dưới băng cho điện áp 0-10 V theo khối lượng thùng, đưa vào mô-đun AI để PLC loại thùng thiếu hàng. Băng chạy lệch quá lâu mà không dừng thì rách mép.',
});

export const loadDevices: DeviceDef[] = [
  lampGreen, lampRed, lampYellow, bulb, fluorescent, buzzer, motor3kdb, motor2s, motorDc, motorVib, conveyorDev, conveyorPro, conveyorSort, conveyorSafe,
];
