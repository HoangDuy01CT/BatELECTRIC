import type { DeviceDef, Shape } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { terms } from './protectArt';

/**
 * Hình 2D nhóm Đo lường. Volt kế, ampe kế, watt kế, tần số kế và cos φ là đồng hồ kim: kim quay theo ĐÚNG giá trị mô phỏng
 * (góc do mô phỏng cấp), số điện tử bên dưới là số đọc thật, thang ghi theo thông số. Các đồng hồ chưa mô phỏng số đọc
 * (kWh, vạn năng, dao động ký, điện trở, megger, CT, PT, nhiệt độ, áp suất) chỉ hiện thông số đã đặt và dấu "---", không giả số.
 * Mã chân và vị trí chân giữ nguyên.
 */
const DK = '#1f242c';
const body = (w: number, h: number, fill: string, edge: string, top: string): Shape[] => [
  rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
  rect(0, 0, w, h, { r: 7, fill, stroke: edge, sw: 1.6 }),
  rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
  rect(0, 0, w, 5, { r: 2.5, fill: top, stroke: 'none' }),
];
const digital = (x: number, y: number, w: number, h: number, fallback: string, color: string): Shape[] => {
  return [
    rect(x, y, w, h, { r: 2.5, fill: '#0c0f0c', stroke: '#000', sw: 1 }),
    text(x + w / 2, y + h * 0.74, fallback, { size: h * 0.62, weight: 800, fill: color, bind: { src: 'readout' } }),
    rect(x, y, w, h, { r: 2.5, fill: 'url(#bx-gloss)', stroke: 'none' }),
  ];
};
const AMIN = -50, AMAX = 50;
const pt = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + Math.sin((a * Math.PI) / 180) * r, cy - Math.cos((a * Math.PI) / 180) * r];

/** Mặt đồng hồ kim: cung chia vạch, kim quay theo '@angle', nhãn hai đầu thang. */
function dial(cx: number, cy: number, r: number, left: string, right: string, rightBind?: { key: string; suf: string }, mid?: string): Shape[] {
  const out: Shape[] = [path(`M${pt(cx, cy, r, AMIN).join(',')} A${r},${r} 0 0 1 ${pt(cx, cy, r, AMAX).join(',')}`, { fill: 'none', stroke: '#2b2f36', sw: 1.4 })];
  for (let i = 0; i <= 20; i++) {
    const a = AMIN + ((AMAX - AMIN) * i) / 20;
    const big = i % 5 === 0;
    const [x0, y0] = pt(cx, cy, r, a), [x1, y1] = pt(cx, cy, r - (big ? 7 : 4), a);
    out.push(line(x0, y0, x1, y1, { stroke: i >= 18 ? '#c0392b' : '#2b2f36', sw: big ? 1.4 : 0.8 }));
  }
  const [lx, ly] = pt(cx, cy, r - 14, AMIN), [rx, ry] = pt(cx, cy, r - 14, AMAX), [mx, my] = pt(cx, cy, r - 14, 0);
  out.push(text(lx, ly + 3, left, { size: 5.4, weight: 800, fill: DK }), text(rx, ry + 3, right, { size: 5.4, weight: 800, fill: DK, ...(rightBind ? { bind: { src: 'param', key: rightBind.key, suf: rightBind.suf } } : {}) }));
  if (mid) out.push(text(mx, my + 3, mid, { size: 5.4, weight: 800, fill: DK }));
  out.push(
    { ...line(cx, cy, cx, cy - r + 2, { stroke: '#c0392b', sw: 1.6 }), rot: { cx, cy, key: '@angle', max: 1, a0: AMIN, a1: AMIN } } as Shape,
    circle(cx, cy, 4, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
  );
  return out;
}

interface Pn { sym: string; unit?: string; bind?: { key: string; suf: string }; mid?: string; accent: string; cls?: boolean; body?: string }
function panelMeter(d: DeviceDef, o: Pn): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const out: Shape[] = [
    ...body(w, h, o.body ?? '#e9ecef', '#5a6472', o.accent),
    rect(26, 12, w - 52, 78, { r: 5, fill: '#fbfaf3', stroke: '#6b7380', sw: 1.2 }),
    ...dial(cx, 82, 48, '0', o.unit ?? '', o.bind, o.mid),
    text(cx, 48, o.sym, { size: 15, weight: 800, fill: DK }),
  ];
  if (o.cls) out.push(text(cx, 60, 'cl 1.5', { size: 5, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'class', pre: 'cl ' } }));
  out.push(rect(26, 12, w - 52, 78, { r: 5, fill: 'url(#bx-gloss)', stroke: 'none' }), ...digital(cx - 26, 94, 52, 16, '---', '#4ade80'), ...terms(d));
  return out;
}

/** Đồng hồ chưa mô phỏng số đọc: hiện thông số đặt và "---", ghi rõ để không bị hiểu nhầm là số thật. */
function noteTag(w: number, y: number): Shape {
  return text(w / 2, y, 'chưa mô phỏng số đọc', { size: 4.6, weight: 700, fill: '#8a5a00' });
}

function kwhArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const out: Shape[] = [...body(w, h, '#e6e9ee', '#5a6472', '#f08a1e'), rect(24, 20, w - 48, 74, { r: 4, fill: '#fbfaf3', stroke: '#6b7380', sw: 1 })];
  out.push(text(cx, 31, 'kWh', { size: 9, weight: 800, fill: DK }));
  for (let i = 0; i < 7; i++) out.push(rect(cx - 49 + i * 14, 38, 12, 16, { r: 1.5, fill: i === 6 ? '#b0301f' : '#14161a', stroke: '#000', sw: 0.8 }), text(cx - 43 + i * 14, 50, '-', { size: 11, weight: 800, fill: '#f4f5f7' }));
  out.push(
    text(cx, 66, '3 × 380/220 V', { size: 5.6, weight: 700, fill: DK, bind: { src: 'param', key: 'voltage', pre: 'U = ', suf: ' V' } }),
    text(cx, 75, '10 A', { size: 5.6, weight: 700, fill: DK, bind: { src: 'param', key: 'current', pre: 'I = ', suf: ' A' } }),
    text(cx, 84, '1000 imp/kWh', { size: 5.2, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'constant', suf: ' imp/kWh' } }),
    noteTag(w, 104), ...terms(d),
  );
  return out;
}

function dmmArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...body(w, h, '#f2c230', '#8a6a06', '#2b2f36'),
    rect(34, 12, w - 68, 30, { r: 3, fill: '#9bb08a', stroke: '#3a4a2e', sw: 1.2 }),
    text(cx, 33, '----', { size: 18, weight: 800, fill: '#1f2a18' }),
    text(40, 20, 'AC', { size: 5, weight: 800, fill: '#1f2a18', anchor: 'start', bind: { src: 'param', key: 'mode' } }),
    circle(cx, 66, 17, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.4 }), circle(cx, 66, 13, { fill: '#cfd3da', stroke: '#6b7380', sw: 1 }), line(cx, 66, cx + 7, 58, { stroke: '#1b1d21', sw: 2.4 }),
    text(cx - 36, 64, 'V', { size: 6.5, weight: 800, fill: DK }), text(cx + 36, 64, 'Ω', { size: 6.5, weight: 800, fill: DK }), text(cx, 90, 'A', { size: 6.5, weight: 800, fill: DK }),
    text(cx, 100, 'Tự động', { size: 5, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'range' } }), noteTag(w, 112), ...terms(d),
  ];
}

function scopeArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [...body(w, h, '#3a3f47', '#14161a', '#2f9bff'), rect(30, 12, w - 60, 70, { r: 4, fill: '#0c140f', stroke: '#000', sw: 1.2 })];
  for (let i = 1; i < 8; i++) out.push(line(30 + i * ((w - 60) / 8), 12, 30 + i * ((w - 60) / 8), 82, { stroke: '#1f3a28', sw: 0.6 }));
  for (let i = 1; i < 6; i++) out.push(line(30, 12 + i * (70 / 6), w - 30, 12 + i * (70 / 6), { stroke: '#1f3a28', sw: 0.6 }));
  out.push(line(30, 47, w - 30, 47, { stroke: '#4ade80', sw: 1.2 }), text(w / 2, 94, '1 ms/div', { size: 5.2, weight: 700, fill: '#d7dbe2', bind: { src: 'param', key: 'timebase', suf: ' ms/div' } }), text(w / 2, 103, '1 V/div', { size: 5.2, weight: 700, fill: '#d7dbe2', bind: { src: 'param', key: 'vdiv', suf: ' V/div' } }), text(w / 2, 114, 'chưa mô phỏng dạng sóng', { size: 4.6, weight: 700, fill: '#ffb02e' }), ...terms(d));
  return out;
}

function ohmArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...body(w, h, '#dfe3e8', '#5a6472', '#8b5cf6'),
    rect(30, 14, w - 60, 40, { r: 3, fill: '#0c0f0c', stroke: '#000', sw: 1 }), text(cx, 42, '----', { size: 20, weight: 800, fill: '#ffb02e' }), text(w - 38, 24, 'Ω', { size: 9, weight: 800, fill: '#ffb02e' }),
    text(cx, 70, 'Thang 2000 Ω', { size: 6, weight: 700, fill: DK, bind: { src: 'param', key: 'range', pre: 'Thang ', suf: ' Ω' } }), text(cx, 82, '2 dây', { size: 6, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'mode' } }), noteTag(w, 100), ...terms(d),
  ];
}

function meggerArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const out: Shape[] = [...body(w, h, '#3a4a3a', '#14201a', '#f2c230'), rect(24, 12, w - 48, 54, { r: 5, fill: '#fbfaf3', stroke: '#6b7380', sw: 1.2 })];
  out.push(...dial(cx, 62, 38, '0', '∞'), text(cx, 36, 'MΩ', { size: 9, weight: 800, fill: DK }));
  out.push(text(cx, 80, '500 V', { size: 8, weight: 800, fill: '#f2c230', bind: { src: 'param', key: 'testV' } }), text(cx, 90, 'Thang 2000 MΩ', { size: 5.4, weight: 700, fill: '#d7dbe2', bind: { src: 'param', key: 'range', pre: 'Thang ', suf: ' MΩ' } }), noteTag(w, 102), ...terms(d));
  return out;
}

function ctArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...body(w, h, '#3a3f47', '#14161a', '#e08a1e'),
    circle(cx, 60, 32, { fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.4 }), circle(cx, 60, 15, { fill: '#e9ecef', stroke: '#6b7380', sw: 1.2 }),
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const [x0, y0] = pt(cx, 60, 17, i * 30), [x1, y1] = pt(cx, 60, 31, i * 30); return line(x0, y0, x1, y1, { stroke: '#b9772f', sw: 2 }); }),
    rect(cx - 5, 12, 10, 96, { r: 2, fill: '#c9ced6', stroke: '#6b7380', sw: 1 }),
    text(cx + 46, 62, '100/5', { size: 6.5, weight: 800, fill: '#e9ecef', bind: { src: 'param', key: 'ratio' } }),
    text(cx - 44, 62, 'cl 0.5', { size: 5.5, weight: 700, fill: '#aeb4bd', bind: { src: 'param', key: 'class', pre: 'cl ' } }),
    ...terms(d),
  ];
}

function ptArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...body(w, h, '#c9ced6', '#5a6472', '#2ea55b'),
    rect(34, 18, w - 68, 70, { r: 4, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.2 }),
    rect(46, 30, 20, 46, { r: 3, fill: '#b9772f', stroke: '#6b3f12', sw: 1 }), rect(w - 66, 30, 20, 46, { r: 3, fill: '#b9772f', stroke: '#6b3f12', sw: 1 }),
    rect(cx - 6, 24, 12, 58, { r: 2, fill: '#8d95a1', stroke: '#3a3f47', sw: 1 }),
    text(cx, 100, '380/100', { size: 7, weight: 800, fill: DK, bind: { src: 'param', key: 'ratio', suf: ' V' } }), text(cx, 110, 'cl 0.5', { size: 5, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'class', pre: 'cl ' } }), ...terms(d),
  ];
}

function thermoArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...body(w, h, '#2b2f36', '#0b0c0e', '#ef4444'),
    rect(30, 14, w - 60, 38, { r: 3, fill: '#0c0f0c', stroke: '#000', sw: 1 }), text(cx, 42, '----', { size: 22, weight: 800, fill: '#ff5a3a' }), text(w - 38, 24, '°C', { size: 8, weight: 800, fill: '#ff5a3a' }),
    text(cx, 68, 'PT100', { size: 7, weight: 800, fill: '#d7dbe2', bind: { src: 'param', key: 'input' } }),
    text(cx, 80, '0…400 °C', { size: 5.6, weight: 700, fill: '#aeb4bd', bind: { src: 'param', key: 'max', pre: 'đến ', suf: ' °C' } }), noteTag(w, 100), ...terms(d),
  ];
}

function pressureArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...body(w, h, '#cfd6df', '#5a6472', '#8b5cf6'),
    circle(cx, 52, 38, { fill: '#aeb4bd', stroke: '#3a3f47', sw: 1.6 }), circle(cx, 52, 33, { fill: '#fbfaf3', stroke: '#6b7380', sw: 1 }),
    ...dial(cx, 56, 28, '0', '10', { key: 'max', suf: ' bar' }), text(cx, 78, 'bar', { size: 6, weight: 800, fill: DK }),
    text(cx, 100, 'cl 1.6', { size: 5, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'class', pre: 'cl ' } }), noteTag(w, 112), ...terms(d),
  ];
}

export const METER_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  voltmeter: (d) => panelMeter(d, { sym: 'V', unit: '', bind: { key: 'range', suf: ' V' }, accent: '#2f6fe0', cls: true }),
  ammeter: (d) => panelMeter(d, { sym: 'A', bind: { key: 'range', suf: ' A' }, accent: '#e5382e', cls: true }),
  wattmeter: (d) => panelMeter(d, { sym: 'W', unit: 'U×I', accent: '#f2c230', mid: '' }),
  freqmeter: (d) => panelMeter(d, { sym: 'Hz', bind: { key: 'range', suf: ' Hz' }, accent: '#2ea55b' }),
  cosphi: (d) => panelMeter(d, { sym: 'cos φ', unit: '1', accent: '#8b5cf6', mid: '0.5' }),
  kwh: kwhArt, dmm: dmmArt, scope: scopeArt, ohmmeter: ohmArt, megger: meggerArt, ct: ctArt, pt: ptArt, thermometer: thermoArt, pressuregauge: pressureArt,
};
