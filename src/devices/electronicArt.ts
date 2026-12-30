import type { DeviceDef, Shape } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { terms } from './protectArt';
import { G } from './gradients';

/**
 * Nhóm Điện tử & bán dẫn: vẽ chính linh kiện (không còn khung thẻ), chân hàn nối thẳng tới các chân đấu dây.
 * Điện trở có vòng màu theo giá trị, tụ 4 kiểu, LED chóp 5 mm, transistor vỏ TO-3, MOSFET/IGBT/7805 vỏ TO-220, IC DIP.
 * Mã chân và vị trí chân giữ nguyên.
 */
const INKT = '#2b3039';
const CHIP = '#e6e9ee';
const X = (sh: Shape, extra: Record<string, unknown>): Shape => ({ ...sh, ...extra }) as Shape;
const bound = (x: number, y: number, key: string, o: Parameters<typeof text>[3], bind: Record<string, unknown> = {}): Shape =>
  X(text(x, y, '', o), { bind: { src: 'param', key, ...bind } });
const byParam = (x: number, y: number, key: string, map: Record<string, string>, o: Parameters<typeof text>[3] = {}): Shape[] =>
  Object.entries(map).map(([k, v]) => X(text(x, y, v, o), { when: { key, is: [k] } }));
const when = (sh: Shape[], key: string, is: string[]): Shape[] => sh.map((s) => X(s, { when: { key, is } }));

/** Chân hàn kim loại (viền tối + lõi sáng) đi theo đường `d`. */
const lead = (d: string, w = 3): Shape[] => [
  path(d, { fill: 'none', stroke: '#6f7782', sw: w + 1.8 }),
  path(d, { fill: 'none', stroke: '#e3e7ec', sw: w }),
];
const hit = (d: DeviceDef): Shape => rect(0, 0, d.size2d.w, d.size2d.h, { fill: 'rgba(0,0,0,0.001)', stroke: 'none' });
const pin = (d: DeviceDef, id: string): { x: number; y: number } => d.pins.find((p) => p.id === id)?.pos2d ?? { x: 0, y: 0 };
const shadow = (x: number, y: number, w: number, h: number, r = 6): Shape => rect(x + 2, y + 3, w, h, { r, fill: 'rgba(0,0,0,0.2)', stroke: 'none' });

function resistor(d: DeviceDef): Shape[] {
  const a = pin(d, 'A'), b = pin(d, 'B'), y = a.y;
  return [
    hit(d),
    ...lead(`M${a.x} ${y} H44`), ...lead(`M106 ${y} H${b.x}`),
    shadow(38, y - 13, 74, 26, 13),
    rect(38, y - 13, 74, 26, { r: 13, fill: '#e3c98f', stroke: '#8f7740', sw: 1.4 }),
    rect(38, y - 13, 14, 26, { r: 11, fill: '#d6b774', stroke: 'none' }), rect(98, y - 13, 14, 26, { r: 11, fill: '#d6b774', stroke: 'none' }),
    ...([55, 67, 79] as const).map((x, i) => X(rect(x, y - 13, 7, 26, { fill: '#111', stroke: 'none' }), { resBand: i })),
    X(rect(97, y - 13, 6, 26, { fill: '#d9a82a', stroke: 'none' }), { resBand: 3 }),
    rect(46, y - 10, 58, 6, { r: 3, fill: 'rgba(255,255,255,0.45)', stroke: 'none' }),
    rect(38, y - 13, 74, 26, { r: 13, fill: 'rgba(255,110,20,0.2)', stroke: 'none', show: 'on' }),
    bound(75, y - 22, 'r', { size: 13, weight: 800, fill: INKT }, { fmt: 'ohm' }),
    bound(75, y + 30, 'power', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' W' }),
    bound(75, y + 42, 'tol', { size: 9, fill: '#4b5260', weight: 600 }, { pre: 'sai số ±', suf: ' %' }),
    ...terms(d),
  ];
}

function pot(d: DeviceDef): Shape[] {
  const cx = 75, cy = 68;
  const ticks: Shape[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = ((-135 + i * 27) * Math.PI) / 180;
    ticks.push(line(cx + Math.sin(a) * 31, cy - Math.cos(a) * 31, cx + Math.sin(a) * 36, cy - Math.cos(a) * 36, { stroke: '#4b5260', sw: i % 5 === 0 ? 2 : 1 }));
  }
  const a = pin(d, 'A'), b = pin(d, 'B'), w = pin(d, 'W');
  return [
    hit(d),
    ...lead(`M${a.x} ${a.y} H46`), ...lead(`M${b.x} ${b.y} H104`), ...lead(`M${w.x} ${w.y} V44`),
    shadow(cx - 31, cy - 31, 62, 62, 31),
    circle(cx, cy, 31, { fill: '#2c5aa0', stroke: '#17325d', sw: 1.4 }),
    circle(cx, cy, 31, { fill: 'url(#bx-gloss)', stroke: 'none' }),
    ...ticks,
    circle(cx, cy, 22, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
    circle(cx, cy, 17, { fill: '#1d2026', stroke: '#0b0c0e', sw: 1 }),
    circle(cx, cy, 17, { fill: 'none', stroke: '#3a3f47', sw: 3, dash: '1.6 1.6' }),
    X(line(cx, cy, cx, cy - 15, { stroke: '#f4f5f7', sw: 3 }), { rot: { cx, cy, key: 'pos', max: 100, a0: -135, a1: 135 } }),
    circle(cx, cy, 3.5, { fill: '#c9ced7', stroke: 'none' }),
    bound(75, 116, 'r', { size: 12, weight: 800, fill: INKT }, { fmt: 'ohm' }),
    ...terms(d),
  ];
}

const radialLegs = (d: DeviceDef, xa: number, xb: number, yTop: number): Shape[] => {
  const a = pin(d, 'A'), b = pin(d, 'B');
  return [...lead(`M${xa} ${yTop} V100 H${a.x + 14} Q${a.x} 100 ${a.x} 86 V${a.y}`, 2.6), ...lead(`M${xb} ${yTop} V100 H${b.x - 14} Q${b.x} 100 ${b.x} 86 V${b.y}`, 2.6)];
};

function capacitor(d: DeviceDef): Shape[] {
  const a = pin(d, 'A'), b = pin(d, 'B'), y = a.y;
  const cu = (v: string): Shape[] => [bound(75, 56, 'c', { size: 11, weight: 800, fill: v }, { suf: ' µF' }), bound(75, 70, 'voltage', { size: 10, fill: v, weight: 600 }, { suf: ' V' })];
  return [
    hit(d),
    ...when([
      ...lead(`M${a.x} ${y} H38`), ...lead(`M112 ${y} H${b.x}`),
      shadow(36, y - 25, 76, 50, 8),
      rect(36, y - 25, 76, 50, { r: 9, fill: '#1f4f9a', stroke: '#0f2d63', sw: 1.4 }),
      rect(36, y - 25, 76, 18, { r: 8, fill: 'rgba(255,255,255,0.16)', stroke: 'none' }),
      rect(92, y - 25, 20, 50, { r: 6, fill: '#c9d3e3', stroke: '#8a96ab', sw: 1 }),
      ...[0, 1, 2].map((i) => text(102, y - 10 + i * 11, '−', { size: 12, weight: 800, fill: '#1f242c' })),
      text(44, y - 12, '+', { size: 12, weight: 800, fill: '#fff' }),
      ...cu('#fff').map((s) => X(s, { x: 70 })),
    ], 'kind', ['Điện phân']),
    ...when([
      ...radialLegs(d, 66, 84, 70),
      shadow(50, 28, 50, 46, 23),
      circle(75, 52, 25, { fill: '#d9a05b', stroke: '#8a5f2a', sw: 1.4 }),
      circle(66, 42, 8, { fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
      ...cu('#3a2a14'),
    ], 'kind', ['Gốm']),
    ...when([
      ...radialLegs(d, 60, 90, 78),
      shadow(46, 24, 58, 56, 4),
      rect(46, 24, 58, 56, { r: 4, fill: '#e2b53a', stroke: '#8a6a12', sw: 1.4 }),
      rect(46, 24, 58, 12, { r: 4, fill: 'rgba(255,255,255,0.35)', stroke: 'none' }),
      ...cu(INKT),
    ], 'kind', ['Màng']),
    ...when([
      ...lead(`M62 28 V16 H${a.x + 12} Q${a.x} 16 ${a.x} 30 V${a.y}`, 2.6), ...lead(`M88 28 V16 H${b.x - 12} Q${b.x} 16 ${b.x} 30 V${b.y}`, 2.6),
      shadow(46, 28, 58, 72, 9),
      rect(46, 28, 58, 72, { r: 9, fill: G.metal, stroke: '#5a6472', sw: 1.4 }),
      rect(46, 28, 58, 12, { r: 7, fill: '#2b2f36', stroke: 'none' }),
      rect(57, 22, 10, 8, { r: 1.5, fill: '#d7a24a', stroke: '#8a5f2a', sw: 0.8 }), rect(83, 22, 10, 8, { r: 1.5, fill: '#d7a24a', stroke: '#8a5f2a', sw: 0.8 }),
      ...[bound(75, 62, 'c', { size: 11, weight: 800, fill: INKT }, { suf: ' µF' }), bound(75, 77, 'voltage', { size: 10, fill: INKT, weight: 600 }, { suf: ' V~' }), text(75, 91, '50/60 Hz', { size: 8, fill: '#4b5260' })],
    ], 'kind', ['Tụ vận hành']),
    ...terms(d),
  ];
}

function inductor(d: DeviceDef): Shape[] {
  const a = pin(d, 'A'), b = pin(d, 'B'), y = a.y;
  const loops: Shape[] = [];
  for (let i = 0; i < 9; i++) loops.push(rect(50 + i * 6, y - 22, 5, 44, { r: 2.5, fill: G.copper, stroke: '#7d3f12', sw: 0.6 }));
  return [
    hit(d),
    ...lead(`M${a.x} ${y} H40`), ...lead(`M110 ${y} H${b.x}`),
    shadow(40, y - 24, 70, 48, 6),
    rect(40, y - 24, 10, 48, { r: 3, fill: '#3b2f28', stroke: '#1a1410', sw: 1 }),
    rect(100, y - 24, 10, 48, { r: 3, fill: '#3b2f28', stroke: '#1a1410', sw: 1 }),
    rect(46, y - 14, 58, 28, { fill: '#4a3a30', stroke: 'none' }),
    ...loops,
    rect(50, y - 20, 54, 7, { r: 3, fill: 'rgba(255,255,255,0.28)', stroke: 'none' }),
    bound(75, y - 32, 'l', { size: 13, weight: 800, fill: INKT }, { suf: ' mH' }),
    bound(75, y + 40, 'current', { size: 9, fill: '#4b5260', weight: 600 }, { pre: 'Idm ', suf: ' A' }),
    ...terms(d),
  ];
}

function diode(d: DeviceDef, zener = false): Shape[] {
  const a = pin(d, 'A'), k = pin(d, 'K'), y = a.y;
  const body = zener
    ? [
        rect(50, y - 12, 50, 24, { r: 11, fill: 'rgba(214,150,70,0.85)', stroke: '#8a5a20', sw: 1.4 }),
        rect(56, y - 6, 22, 12, { r: 2, fill: '#6a3b12', stroke: 'none' }),
        rect(86, y - 12, 7, 24, { fill: '#111', stroke: 'none' }),
        rect(56, y - 9, 40, 4, { r: 2, fill: 'rgba(255,255,255,0.45)', stroke: 'none' }),
        bound(75, y - 22, 'vz', { size: 13, weight: 800, fill: INKT }, { pre: 'Zener ', suf: ' V' }),
        bound(75, y + 34, 'power', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' W' }),
      ]
    : [
        rect(44, y - 13, 62, 26, { r: 5, fill: G.black, stroke: '#0b0c0e', sw: 1.4 }),
        rect(92, y - 13, 9, 26, { fill: '#d8dde4', stroke: 'none' }),
        rect(48, y - 10, 42, 5, { r: 2, fill: 'rgba(255,255,255,0.22)', stroke: 'none' }),
        text(68, y + 5, '1N4007', { size: 9, weight: 700, fill: CHIP }),
        bound(62, y + 34, 'voltage', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' V' }),
        bound(94, y + 34, 'current', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' A' }),
        text(75, y - 22, 'Diode chỉnh lưu', { size: 11, weight: 800, fill: INKT }),
      ];
  return [
    hit(d), ...lead(`M${a.x} ${y} H${zener ? 52 : 44}`), ...lead(`M${zener ? 98 : 106} ${y} H${k.x}`),
    shadow(zener ? 50 : 44, y - 12, zener ? 50 : 62, 24, 8), ...body,
    rect(zener ? 50 : 44, y - 13, zener ? 50 : 62, 26, { r: 6, fill: 'rgba(255,170,60,0.4)', stroke: '#ff9a3c', sw: 1.6, show: 'on' }),
    ...terms(d),
  ];
}

const LED_COL: Record<string, [string, string, string, string]> = {
  'Đỏ': ['#a92a24', '#6b1511', '#ff5b4f', '255,60,50'],
  'Xanh lá': ['#23913f', '#0f4d22', '#4ade80', '60,220,110'],
  'Vàng': ['#c9a21c', '#7a5d0a', '#ffd84a', '255,210,60'],
  'Xanh dương': ['#2a63cf', '#12306e', '#5aa0ff', '80,150,255'],
  'Trắng': ['#dfe3ea', '#8a909a', '#ffffff', '255,255,255'],
};
function led(d: DeviceDef): Shape[] {
  const a = pin(d, 'A'), k = pin(d, 'K');
  const out: Shape[] = [hit(d), ...lead(`M64 80 V98 H${a.x + 14} Q${a.x} 98 ${a.x} 84 V${a.y}`, 2.6), ...lead(`M86 80 V92 H${k.x - 14} Q${k.x} 92 ${k.x} 78 V${k.y}`, 2.6)];
  out.push(shadow(52, 20, 46, 60, 22));
  for (const [kname, [dim, edge, lit, rgb]] of Object.entries(LED_COL)) {
    const w = { when: { key: 'color', is: [kname] } };
    out.push(
      X(circle(75, 46, 46, { fill: `rgba(${rgb},0.30)`, stroke: 'none', show: 'on' }), w),
      X(circle(75, 46, 32, { fill: `rgba(${rgb},0.30)`, stroke: 'none', show: 'on' }), w),
      X(path('M52 76 V46 a23 23 0 0 1 46 0 V76 Z', { fill: dim, stroke: edge, sw: 1.4, on: { fill: lit, stroke: '#ffffffcc' } }), { ...w, fade: 220 }),
      X(rect(49, 76, 52, 6, { r: 2, fill: dim, stroke: edge, sw: 1 }), w),
    );
  }
  out.push(
    path('M63 74 V50 M87 74 V58', { stroke: '#8d95a1', sw: 2, fill: 'none' }),
    path('M58 50 h10 l-5 -10 Z M82 58 h10', { stroke: '#8d95a1', sw: 1.6, fill: 'rgba(160,168,180,0.6)' }),
    path('M60 40 q2 -14 14 -16', { stroke: 'rgba(255,255,255,0.75)', sw: 3, fill: 'none' }),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const ang = (-150 + i * 50) * (Math.PI / 180);
      return X(line(75 + Math.cos(ang) * 36, 46 + Math.sin(ang) * 36, 75 + Math.cos(ang) * 46, 46 + Math.sin(ang) * 46, { stroke: '#ffd84a', sw: 2 }), { show: 'on' });
    }),
    bound(40, 116, 'if', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' mA' }),
    bound(112, 116, 'vf', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' V' }),
    ...terms(d),
  );
  return out;
}

/** Capsule (hình viên thuốc) nối hai điểm, dùng làm đế TO-3. */
function capsule(x1: number, y1: number, x2: number, y2: number, r: number): string {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
  const nx = (-dy / L) * r, ny = (dx / L) * r;
  return `M${x1 + nx} ${y1 + ny} L${x2 + nx} ${y2 + ny} A${r} ${r} 0 0 0 ${x2 - nx} ${y2 - ny} L${x1 - nx} ${y1 - ny} A${r} ${r} 0 0 0 ${x1 + nx} ${y1 + ny} Z`;
}
function bjt(d: DeviceDef): Shape[] {
  const b = pin(d, 'B'), c = pin(d, 'C'), e = pin(d, 'E');
  return [
    hit(d),
    ...lead(`M${b.x} ${b.y} H56`), ...lead(`M${e.x} ${e.y} V80`), ...lead(`M${c.x} ${c.y} V40`),
    path(capsule(46, 34, 104, 88, 15), { fill: 'rgba(0,0,0,0.2)', stroke: 'none', transform: 'translate(2 3)' } as never),
    path(capsule(46, 34, 104, 88, 15), { fill: G.metal, stroke: '#5a6472', sw: 1.4 }),
    circle(46, 34, 4.5, { fill: '#8d95a1', stroke: '#4b5260', sw: 1 }), circle(104, 88, 4.5, { fill: '#8d95a1', stroke: '#4b5260', sw: 1 }),
    circle(75, 62, 24, { fill: '#aeb5c0', stroke: '#4b5260', sw: 1.4 }),
    circle(75, 62, 20, { fill: G.metal, stroke: '#8d95a1', sw: 1 }),
    circle(75, 62, 15, { fill: 'none', stroke: 'rgba(0,0,0,0.18)', sw: 1 }),
    ...byParam(75, 60, 'polarity', { NPN: '2N3055', PNP: 'MJ2955' }, { size: 8, weight: 800, fill: INKT }),
    ...byParam(75, 70, 'polarity', { NPN: 'NPN', PNP: 'PNP' }, { size: 7, weight: 700, fill: '#4b5260' }),
    bound(30, 112, 'ic', { size: 9, fill: '#4b5260', weight: 600 }, { pre: 'Ic ', suf: ' A' }),
    bound(120, 112, 'voltage', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' V' }),
    X(circle(75, 62, 24, { fill: 'rgba(255,170,60,0.25)', stroke: 'none' }), { show: 'on' }),
    ...terms(d),
  ];
}

/** Vỏ TO-220: tab kim loại (nối chân trên), thân nhựa đen, ba chân phía dưới. */
function to220(d: DeviceDef, top: string, left: string, bottom: string, body: Shape[], midGnd = false): Shape[] {
  const t = pin(d, top), l = pin(d, left), bt = pin(d, bottom);
  const legs: Shape[] = midGnd
    ? [...lead(`M62 80 V94 H${l.x + 14} Q${l.x} 94 ${l.x} 80 V${l.y}`, 2.6), ...lead(`M88 80 V94 H${bt.x - 14} Q${bt.x} 94 ${bt.x} 80 V${bt.y}`, 2.6), ...lead(`M75 80 V${t.y}`, 2.6)]
    : [...lead(`M62 80 V94 H${l.x + 14} Q${l.x} 94 ${l.x} 80 V${l.y}`, 2.6), ...lead(`M75 80 V90`, 2.6), ...lead(`M88 80 V100 H${bt.x} V${bt.y}`, 2.6)];
  return [
    hit(d),
    ...(midGnd ? [] : lead(`M${t.x} ${t.y} V18`)),
    ...legs,
    shadow(53, 18, 44, 62, 4),
    rect(53, 16, 44, 24, { r: 3, fill: G.metal, stroke: '#5a6472', sw: 1.2 }),
    circle(75, 27, 5, { fill: '#e9ecf0', stroke: '#6b7280', sw: 1.2 }),
    rect(53, 40, 44, 40, { r: 3, fill: G.black, stroke: '#0b0c0e', sw: 1.4 }),
    rect(57, 43, 36, 5, { r: 2, fill: 'rgba(255,255,255,0.2)', stroke: 'none' }),
    ...body,
    X(rect(53, 16, 44, 64, { r: 3, fill: 'rgba(255,170,60,0.22)', stroke: 'none' }), { show: 'on' }),
    ...terms(d),
  ];
}
const mosfet = (d: DeviceDef): Shape[] =>
  to220(d, 'D', 'G', 'S', [
    ...byParam(75, 62, 'channel', { 'Kênh N': 'IRF540', 'Kênh P': 'IRF9540' }, { size: 9, weight: 800, fill: CHIP }),
    bound(75, 74, 'voltage', { size: 7, fill: '#9aa3ad' }, { suf: ' V' }),
    bound(40, 112, 'rds', { size: 9, fill: '#4b5260', weight: 600 }, { pre: 'Rds ', suf: ' mΩ' }),
    bound(116, 112, 'current', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' A' }),
  ]);
const igbt = (d: DeviceDef): Shape[] =>
  to220(d, 'C', 'G', 'E', [
    text(75, 62, 'IGBT', { size: 10, weight: 800, fill: CHIP }),
    bound(75, 74, 'voltage', { size: 7, fill: '#9aa3ad' }, { suf: ' V' }),
    bound(40, 112, 'vge', { size: 9, fill: '#4b5260', weight: 600 }, { pre: 'Vge ', suf: ' V' }),
    bound(116, 112, 'current', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' A' }),
  ]);
const reg = (d: DeviceDef): Shape[] =>
  to220(d, 'GND', 'IN', 'OUT', [
    bound(75, 62, 'model', { size: 10, weight: 800, fill: CHIP }),
    bound(75, 74, 'vout', { size: 7, fill: '#9aa3ad' }, { suf: ' V ra' }),
    bound(118, 112, 'current', { size: 9, fill: '#4b5260', weight: 600 }, { suf: ' A' }),
  ], true);

/** IC DIP: thân đen, khuyết bán nguyệt, chấm chân 1; chân bên trái/phải nối tới các chân đấu dây. */
function dip(d: DeviceDef, bx: number, by: number, bw: number, bh: number, conn: { id: string; side: 'L' | 'R' | 'T' | 'B' }[], name: Shape[], extra: Shape[] = [], legsPerSide = 0): Shape[] {
  const out: Shape[] = [hit(d)];
  for (let i = 0; i < legsPerSide; i++) {
    const x = bx + 8 + (i * (bw - 16)) / Math.max(1, legsPerSide - 1);
    const isConn = (s: 'T' | 'B') => conn.some((c) => c.side === s && Math.abs(pin(d, c.id).x - x) < 4);
    if (!isConn('T')) out.push(rect(x - 2.5, by - 7, 5, 8, { fill: '#cfd4db', stroke: '#6f7782', sw: 0.8 }));
    if (!isConn('B')) out.push(rect(x - 2.5, by + bh - 1, 5, 8, { fill: '#cfd4db', stroke: '#6f7782', sw: 0.8 }));
  }
  for (const c of conn) {
    const p = pin(d, c.id);
    if (c.side === 'L') out.push(...lead(`M${bx} ${p.y} H${p.x}`, 3.4));
    if (c.side === 'R') out.push(...lead(`M${bx + bw} ${p.y} H${p.x}`, 3.4));
    if (c.side === 'T') out.push(...lead(`M${p.x} ${by} V${p.y}`, 3.4));
    if (c.side === 'B') out.push(...lead(`M${p.x} ${by + bh} V${p.y}`, 3.4));
  }
  out.push(
    shadow(bx, by, bw, bh, 4),
    rect(bx, by, bw, bh, { r: 4, fill: G.black, stroke: '#0b0c0e', sw: 1.4 }),
    rect(bx + 4, by + 3, bw - 8, 4, { r: 2, fill: 'rgba(255,255,255,0.18)', stroke: 'none' }),
    legsPerSide ? path(`M${bx} ${by + bh / 2 - 6} a6 6 0 0 1 0 12`, { fill: '#0b0d10', stroke: '#555a63', sw: 1 }) : path(`M${bx + bw / 2 - 6} ${by} a6 6 0 0 0 12 0`, { fill: '#0b0d10', stroke: '#555a63', sw: 1 }),
    circle(bx + 9, by + bh - 9, 2.6, { fill: '#555a63', stroke: 'none' }),
    ...name, ...extra, ...terms(d),
  );
  return out;
}
const sm = { size: 7, fill: '#9aa3ad' } as const;
const opto = (d: DeviceDef): Shape[] => dip(d, 52, 22, 46, 76, [{ id: 'A', side: 'L' }, { id: 'K', side: 'L' }, { id: 'C', side: 'R' }, { id: 'E', side: 'R' }], [
  text(75, 54, 'PC817', { size: 11, weight: 800, fill: CHIP }), bound(75, 68, 'ctr', sm, { pre: 'CTR ', suf: ' %' }), bound(75, 80, 'if', sm, { pre: 'IF ', suf: ' mA' }),
  X(circle(64, 32, 3, { fill: '#ff5b4f', stroke: 'none' }), { show: 'on' }),
]);
const ic555 = (d: DeviceDef): Shape[] => {
  const ids = ['TRG', 'THR', 'CTL', 'RST'], ids2 = ['DIS', 'OUT', 'VCC', 'GND'];
  const top = pin(d, 'TRG').y - 14, bot = pin(d, 'RST').y + 14;
  return dip(d, 50, top, 50, bot - top, [...ids.map((id) => ({ id, side: 'L' as const })), ...ids2.map((id) => ({ id, side: 'R' as const }))], [
    text(75, top + 50, 'NE555', { size: 12, weight: 800, fill: CHIP }), text(75, top + 63, 'TIMER', sm),
    ...byParam(75, top + 78, 'mode', { Astable: 'astable', Monostable: 'monostable', Bistable: 'bistable' }, sm),
    bound(75, top + 90, 'vcc', sm, { pre: 'Vcc ', suf: ' V' }),
  ]);
};
const opamp = (d: DeviceDef): Shape[] => dip(d, 48, 26, 54, 70, [{ id: 'IN+', side: 'L' }, { id: 'IN-', side: 'L' }, { id: 'OUT', side: 'R' }, { id: 'V+', side: 'T' }, { id: 'V-', side: 'B' }], [
  bound(75, 54, 'model', { size: 11, weight: 800, fill: CHIP }),
  path('M62 62 L62 82 L82 72 Z', { fill: 'none', stroke: '#9aa3ad', sw: 1.2 }),
  bound(75, 36, 'gbw', sm, { suf: ' MHz' }),
], [], 5);
const gate = (d: DeviceDef): Shape[] => dip(d, 38, 24, 74, 72, [{ id: 'A', side: 'L' }, { id: 'B', side: 'L' }, { id: 'Y', side: 'R' }], [
  ...byParam(75, 56, 'gate', { AND: '74HC08', OR: '74HC32', NOT: '74HC04', NAND: '74HC00', NOR: '74HC02', XOR: '74HC86', XNOR: '74HC266' }, { size: 12, weight: 800, fill: CHIP }),
  ...byParam(75, 70, 'gate', { AND: 'AND', OR: 'OR', NOT: 'NOT', NAND: 'NAND', NOR: 'NOR', XOR: 'XOR', XNOR: 'XNOR' }, sm),
  bound(75, 82, 'vcc', sm, { pre: 'Vcc ', suf: ' V' }),
], [], 7);
const flipflop = (d: DeviceDef): Shape[] => dip(d, 38, 24, 74, 72, [{ id: 'D', side: 'L' }, { id: 'CLK', side: 'L' }, { id: 'Q', side: 'R' }, { id: 'QN', side: 'R' }, { id: 'S', side: 'T' }, { id: 'R', side: 'B' }], [
  ...byParam(75, 56, 'kind', { D: '74HC74', JK: '74HC73', SR: '74HC279', T: '74HC74' }, { size: 12, weight: 800, fill: CHIP }),
  ...byParam(75, 70, 'kind', { D: 'flip-flop D', JK: 'flip-flop JK', SR: 'chốt SR', T: 'flip-flop T' }, sm),
  bound(75, 82, 'edge', sm),
], [], 7);

export const ELECTRONIC_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  resistor, pot, capacitor, inductor, diode: (d) => diode(d), zener: (d) => diode(d, true), led,
  bjt, mosfet, igbt, reg_ic: reg, opto, ic555, opamp, gate, flipflop,
};
