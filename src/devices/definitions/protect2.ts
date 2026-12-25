import { defineDevice, pairedPins } from '../build';
import { seriesOptions } from '../../simulation/protection';
import { G } from '../gradients';
import { terminal, tripFlag } from '../parts2d';
import type { DeviceDef, ParamDef, Shape } from '../../model/types';
import { GOLD, INK, STEEL, STEEL_DK, circle, contact, line, rect, text } from '../shapes';

/** Biến thể 1P/2P/3P/4P của cầu chì, MCB, RCD, dao cách ly và tủ điện chính (khớp nhóm "Thiết bị bảo vệ" của SimuBus). */

const topIds = (n: number) => Array.from({ length: n }, (_, i) => String(i * 2 + 1));
const botIds = (n: number) => Array.from({ length: n }, (_, i) => String(i * 2 + 2));
const cxOf = (n: number, w: number, i: number) => w / 2 + (i - (n - 1) / 2) * 30;
const autoTrip: ParamDef = { key: 'autoTrip', label: 'Tự nhảy khi quá dòng (mô phỏng)', kind: 'select', default: 'Bật', options: ['Bật', 'Tắt'] };
const rating = (def: number): ParamDef => ({ key: 'rating', label: 'Dòng định mức', kind: 'number', default: def, unit: 'A', min: 1 });
const curve: ParamDef = { key: 'curve', label: 'Đặc tính cắt từ', kind: 'select', default: 'C', options: ['B', 'C', 'D'] };

/** Ký hiệu nguyên lý n cực: mỗi cực là tiếp điểm NO có dấu ×, nối bằng thanh liên động. */
function polesSymbol(n: number, label: string, sub: string): Shape[] {
  const out: Shape[] = [];
  for (let i = 0; i < n; i++) {
    const x = 20 + i * 40;
    out.push(...contact(x, 0, 120, 'NO'));
    out.push(line(x - 6, 46, x + 6, 58, { show: 'off' }), line(x - 6, 58, x + 6, 46, { show: 'off' }));
  }
  if (n > 1) out.push(line(20, 60, 20 + (n - 1) * 40, 60, { dash: '4 3', sw: 1.5, stroke: STEEL }));
  out.push(text(20 + ((n - 1) * 40) / 2, 20, label, { size: 12, weight: 700, fill: GOLD }));
  out.push(text(20 + ((n - 1) * 40) / 2, 108, sub, { size: 10, fill: STEEL }));
  return out;
}

function fuseSymbol(n: number): Shape[] {
  const out: Shape[] = [];
  for (let i = 0; i < n; i++) {
    const x = 20 + i * 40;
    out.push(line(x, 0, x, 20), rect(x - 10, 20, 20, 40, { stroke: INK, sw: 2, fill: 'transparent', on: { stroke: GOLD } }), line(x, 20, x, 80));
  }
  return out;
}

const handle = (cx: number, h: number): Shape[] => [
  rect(cx - 10, h / 2 - 20, 20, 40, { r: 3, fill: '#c9ced7', stroke: '#8d95a1', sw: 1 }),
  rect(cx - 8, h / 2 + 2, 16, 15, { r: 2, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'off' }),
  rect(cx - 8, h / 2 - 17, 16, 15, { r: 2, fill: G.handle, stroke: '#1d2aa8', sw: 1, show: 'on' }),
];

function mcbArt(n: number, title: string): { w: number; h: number; shapes: Shape[] } {
  const w = Math.max(40, n * 30), h = 130;
  const s: Shape[] = [
    rect(0, 0, w, h, { r: 5, fill: G.white, stroke: '#8d95a1', sw: 1.6 }),
    rect(0, 0, w, 22, { r: 5, fill: G.grey, stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 5, fill: G.grey, stroke: 'none' }),
  ];
  for (let i = 0; i < n; i++) {
    const cx = cxOf(n, w, i);
    s.push(...terminal(cx, 10), ...terminal(cx, h - 10), ...handle(cx, h));
    s.push(circle(cx, h / 2 - 27, 2.6, { fill: '#2a6b3c', on: { fill: '#4ade80' } }));
  }
  s.push(text(w / 2, h / 2 + 34, title, { size: 9, weight: 700, fill: '#2a2f38' }), ...tripFlag(w / 2, h / 2 + 50, 6));
  return { w, h, shapes: s };
}

/** MCB gia dụng thân đen, cần gạt ON/OFF. */
function mcbBlackArt(n: number): { w: number; h: number; shapes: Shape[] } {
  const w = Math.max(44, n * 44), h = 150;
  const s: Shape[] = [rect(0, 0, w, h, { r: 5, fill: G.black, stroke: '#050607', sw: 1.6 })];
  for (let i = 0; i < n; i++) {
    const cx = w / 2 + (i - (n - 1) / 2) * 44;
    s.push(...terminal(cx, 10), ...terminal(cx, h - 10));
    s.push(text(cx, 45, 'ON', { size: 9, weight: 700, fill: '#e9ebef' }), text(cx, 100, 'OFF', { size: 9, weight: 700, fill: '#e9ebef' }));
    s.push(rect(cx - 12, 52, 24, 40, { r: 3, fill: '#2f3238', stroke: '#000', sw: 1 }));
    s.push(rect(cx - 10, 56, 20, 16, { r: 2, fill: '#6b7280', show: 'on' }), rect(cx - 10, 72, 20, 16, { r: 2, fill: '#6b7280', show: 'off' }));
    s.push(circle(cx, 108, 2.4, { fill: '#7f1d1d', on: { fill: '#3b0d0d' } }), ...tripFlag(cx, 126, 6));
  }
  return { w, h, shapes: s };
}

function fuseArt(n: number): { w: number; h: number; shapes: Shape[] } {
  const w = Math.max(40, n * 40), h = 150;
  const s: Shape[] = [rect(0, 0, w, h, { r: 4, fill: G.grey, stroke: '#8d95a1', sw: 1.4 })];
  for (let i = 0; i < n; i++) {
    const cx = w / 2 + (i - (n - 1) / 2) * 40;
    s.push(...terminal(cx, 10), ...terminal(cx, h - 10));
    s.push(rect(cx - 14, 30, 28, 70, { r: 3, fill: '#f4f6f8', stroke: '#a3abb7', sw: 1 }));
    s.push(circle(cx, 78, 3, { fill: '#e11d1d', show: 'ok' }), circle(cx, 78, 3, { fill: '#3b3b3b', show: 'trip' }));
    s.push(line(cx, 36, cx, 94, { stroke: '#9a9a9a', sw: 1, show: 'ok' }), line(cx, 36, cx, 62, { stroke: '#9a9a9a', sw: 1, show: 'trip' }), line(cx, 74, cx, 94, { stroke: '#9a9a9a', sw: 1, show: 'trip' }), ...tripFlag(cx, 46, 6));
    s.push(text(cx, 118, 'Fuse', { size: 9, weight: 700, fill: '#2a2f38' }));
  }
  return { w, h, shapes: s };
}

function rcdArt(n: number, title: string): { w: number; h: number; shapes: Shape[] } {
  const w = Math.max(70, n * 30 + 30), h = 150;
  const s: Shape[] = [
    rect(0, 0, w, h, { r: 5, fill: G.white, stroke: '#8d95a1', sw: 1.6 }),
    rect(0, 0, w, 22, { r: 5, fill: G.grey, stroke: 'none' }),
    rect(0, h - 22, w, 22, { r: 5, fill: G.grey, stroke: 'none' }),
  ];
  for (let i = 0; i < n; i++) {
    const cx = w / 2 + (i - (n - 1) / 2) * 30;
    s.push(...terminal(cx, 10), ...terminal(cx, h - 10), ...handle(cx, h - 20));
  }
  s.push(rect(w / 2 - 22, h - 56, 44, 18, { r: 3, fill: '#e5e9ee', stroke: '#8d95a1', sw: 1 }));
  s.push(rect(w / 2 - 20, h - 54, 14, 14, { r: 2, fill: '#f0b429', stroke: '#8a5d00', sw: 1 }), text(w / 2 - 13, h - 44, 'T', { size: 9, weight: 700, fill: '#2a2f38' }));
  s.push(text(w / 2 + 8, h - 44, title, { size: 8, weight: 700, fill: '#2a2f38' }), ...tripFlag(w - 12, 36, 6));
  return { w, h, shapes: s };
}

function isolatorArt(n: number, title: string): { w: number; h: number; shapes: Shape[] } {
  const w = Math.max(60, n * 30), h = 140;
  const s: Shape[] = [
    rect(0, 0, w, h, { r: 5, fill: G.grey, stroke: '#8d95a1', sw: 1.6 }),
    rect(4, 22, w - 8, h - 44, { r: 4, fill: '#eef0f3', stroke: '#a3abb7', sw: 1 }),
  ];
  for (let i = 0; i < n; i++) {
    const cx = cxOf(n, w, i);
    s.push(...terminal(cx, 10), ...terminal(cx, h - 10));
  }
  s.push(circle(w / 2, h / 2, 16, { fill: '#2b2f36', stroke: '#111', sw: 1.5 }));
  s.push(rect(w / 2 - 5, h / 2 - 30, 10, 36, { r: 4, fill: '#2f6fe0', stroke: '#1d3fa8', sw: 1, show: 'on' }));
  s.push(rect(w / 2 - 30, h / 2 - 5, 36, 10, { r: 4, fill: '#2f6fe0', stroke: '#1d3fa8', sw: 1, show: 'off' }));
  s.push(text(w / 2, 36, title, { size: 8, weight: 700, fill: '#2a2f38' }));
  s.push(text(w / 2, h - 32, 'ON  /  OFF', { size: 8, fill: '#2a2f38' }));
  return { w, h, shapes: s };
}

const common = (n: number) => ({ pins: pairedPins(topIds(n), botIds(n)), centered: true as const, sizeSch: { w: n * 40, h: 120 } });

const mcbDev = (type: string, n: number, black = false): DeviceDef => {
  const a = black ? mcbBlackArt(n) : mcbArt(n, `MCB ${n}P`);
  return defineDevice({
    type, name: `MCB ${n}P${black ? ' (nút gạt đen)' : ''}`, en: `mcb ${n}p aptomat miniature circuit breaker`, category: 'protect', prefix: 'QF',
    size2d: { w: a.w, h: a.h }, pitch2d: black ? 44 : 30, ...common(n), shapes2d: a.shapes, shapesSch: polesSymbol(n, 'QF', 'MCB'),
    params: [rating(black ? 20 : 32), curve, autoTrip,
      { key: 'series', label: 'Dòng sản phẩm (tự điền khả năng cắt)', kind: 'select', default: 'Tuỳ chọn (IEC 60898 phổ thông)', options: seriesOptions('mcb') },
      { key: 'icu', label: 'Khả năng cắt Icu', kind: 'number', default: 6, unit: 'kA', min: 0.5 },
      { key: 'ambient', label: 'Nhiệt độ môi trường (chuẩn 30 °C)', kind: 'number', default: 30, unit: '°C', min: -10 },],
    specs: [['Số cực', `${n}P`], ['Điện áp định mức', n === 1 ? '230 V AC' : '400 V AC'], ['Khả năng cắt', '6 kA']],
    description: `Áp tô mát loại nhỏ ${n} cực: bảo vệ quá tải (nhiệt) và ngắn mạch (từ). Đóng thì mỗi cực dẫn từ chân trên xuống chân dưới (1→2, 3→4...).`,
  });
};

const fuseDev = (type: string, n: number): DeviceDef => {
  const a = fuseArt(n);
  return defineDevice({
    type, name: `Cầu chì ${n}P`, en: `fuse ${n}p cầu chì`, category: 'protect', prefix: 'FU',
    size2d: { w: a.w, h: a.h }, pitch2d: 40, offset2d: 20, ...common(n), sizeSch: { w: n * 40, h: 80 },
    shapes2d: a.shapes, shapesSch: fuseSymbol(n), params: [rating(10), { key: 'class', label: 'Loại cầu chì', kind: 'select', default: 'gG (đa năng)', options: ['gG (đa năng)', 'aM (bảo vệ động cơ)', 'gR / aR (tác động nhanh)'] }],
    specs: [['Số cực', `${n}P`], ['Điện áp định mức', '500 V AC']],
    description: `Cầu chì ${n} cực: mỗi cực có dây chảy riêng, nóng chảy khi quá dòng kéo dài hoặc ngắn mạch (cực nào đứt thì cực đó hở).`,
  });
};

const rcdDev = (type: string, n: number, name: string): DeviceDef => {
  const a = rcdArt(n, name);
  return defineDevice({
    type, name: `RCD ${name}`, en: `rcd rccb ${name} chống dòng rò`, category: 'protect', prefix: 'QR',
    size2d: { w: a.w, h: a.h }, ...common(n), shapes2d: a.shapes, shapesSch: polesSymbol(n, 'RCD', 'RCD'),
    params: [rating(40), { key: 'trip', label: 'Dòng rò tác động', kind: 'number', default: 30, unit: 'mA', min: 1 }, { key: 'type', label: 'Loại', kind: 'select', default: 'A', options: ['A', 'AC', 'B'] }, { key: 'delay', label: 'Thời gian cắt', kind: 'select', default: 'Tức thời (loại G)', options: ['Tức thời (loại G)', 'Loại S (chọn lọc, trễ)'] }, { key: 'autoTrip', label: 'Tự nhảy khi dòng rò (mô phỏng)', kind: 'select', default: 'Bật', options: ['Bật', 'Tắt'] }],
    specs: [['Số cực', name], ['Dòng rò', '30 mA']],
    description: 'Cắt mạch khi dòng rò xuống đất vượt ngưỡng (không bảo vệ quá dòng). Có nút TEST.',
  });
};

const isoDev = (type: string, n: number): DeviceDef => {
  const a = isolatorArt(n, `ISOLATOR ${n}P`);
  return defineDevice({
    type, name: `Dao cách ly ${n}P`, en: `isolator switch dao cách ly ${n}p`, category: 'protect', prefix: 'QS',
    size2d: { w: a.w, h: a.h }, ...common(n), shapes2d: a.shapes, shapesSch: polesSymbol(n, 'QS', 'ISO'),
    params: [rating(63)],
    specs: [['Số cực', `${n}P`]],
    description: 'Dao cách ly đóng cắt bằng tay, không có bảo vệ quá dòng. Bấm vào thiết bị khi chạy mô phỏng để đóng/cắt.',
  });
};

/** Tủ điện chính: ngõ vào 3P+N ở trên, ngõ ra ở dưới, thông qua công tắc tổng đóng/cắt bằng tay. */
const panelMain = defineDevice({
  type: 'panel_main', name: 'Tủ điện chính', en: 'main distribution panel tủ điện tổng', category: 'protect', prefix: 'MDB',
  size2d: { w: 180, h: 200 }, sizeSch: { w: 160, h: 120 }, centered: true,
  pins: pairedPins(['1', '3', '5', '7'], ['2', '4', '6', '8']),
  pitch2d: 40,
  shapes2d: [
    rect(0, 0, 180, 200, { r: 6, fill: '#8e97a3', stroke: '#4b5563', sw: 2 }),
    rect(10, 22, 160, 156, { r: 4, fill: '#d6dbe2', stroke: '#6b7280', sw: 1 }),
    ...[0, 1, 2, 3].map((i) => rect(22 + i * 38, 40, 28, 52, { r: 3, fill: '#1f2937', stroke: '#000', sw: 1 })),
    ...[0, 1, 2, 3].map((i) => rect(22 + i * 38, 104, 28, 52, { r: 3, fill: '#1f2937', stroke: '#000', sw: 1 })),
    rect(60, 60, 60, 16, { r: 2, fill: '#2f6fe0', show: 'on' }), rect(60, 60, 60, 16, { r: 2, fill: '#9ca3af', show: 'off' }),
    text(90, 170, 'TỦ ĐIỆN CHÍNH (CÔNG TẮC TỔNG)', { size: 8, weight: 700, fill: '#1f2937' }),
    ...[0, 1, 2, 3].flatMap((i) => [...terminal(30 + i * 40, 10), ...terminal(30 + i * 40, 190)]),
  ],
  shapesSch: polesSymbol(4, 'MDB', 'Tủ tổng').map((s) => s),
  params: [rating(100)],
  specs: [['Ngõ vào', 'L1 L2 L3 N (chân 1, 3, 5, 7)'], ['Ngõ ra', 'chân 2, 4, 6, 8']],
  description: 'Tủ điện tổng rút gọn: công tắc tổng đóng cắt bằng tay, nối ngõ vào (trên) với ngõ ra (dưới). Chưa mô phỏng bảo vệ bên trong tủ.',
});

export const protect2Devices: DeviceDef[] = [
  fuseDev('fuse2', 2), fuseDev('fuse3', 3), fuseDev('fuse4', 4),
  mcbDev('mcb1', 1), mcbDev('mcb2', 2), mcbDev('mcb4', 4),
  mcbDev('mcbk1', 1, true), mcbDev('mcbk2', 2, true),
  rcdDev('rcd1n', 2, '1P+N'), rcdDev('rcd2', 2, '2P'), rcdDev('rcd3', 3, '3P'),
  isoDev('iso3', 3), isoDev('iso4', 4),
  panelMain,
];
void STEEL_DK;
