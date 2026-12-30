import type { DeviceDef, Shape } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { terms } from './protectArt';

/**
 * Hình 2D nhóm Nguồn điện: máy biến áp lõi thép có cuộn dây, bộ nguồn AC/DC gắn thanh DIN có đèn DC OK và số điện áp ra,
 * cầu chỉnh lưu có tản nhiệt, bộ điều khiển nhiệt độ có hai màn số, van điện từ có lõi hút xuống khi có điện.
 * Nguồn AC 1 pha/3 pha/DC giữ nguyên. Mã chân và vị trí chân giữ nguyên.
 */
const DK = '#1f242c';
const base = (w: number, h: number, fill: string, edge: string, top: string): Shape[] => [
  rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
  rect(0, 0, w, h, { r: 7, fill, stroke: edge, sw: 1.6 }),
  rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
  rect(0, 0, w, 5, { r: 2.5, fill: top, stroke: 'none' }),
];
const lampOn = (x: number, y: number, color: string, r = 3): Shape =>
  ({ ...circle(x, y, r, { fill: '#2a3a30', stroke: '#0b0c0e', sw: 0.8, on: { fill: color } }), fade: 220 }) as Shape;
const display = (x: number, y: number, w: number, h: number, txt: string, color: string, extra: Partial<Shape> = {}): Shape[] => [
  rect(x, y, w, h, { r: 2.5, fill: '#0c0f0c', stroke: '#000', sw: 1 }),
  { ...text(x + w / 2, y + h * 0.74, txt, { size: h * 0.62, weight: 800, fill: color }), ...extra } as Shape,
  rect(x, y, w, h, { r: 2.5, fill: 'url(#bx-gloss)', stroke: 'none' }),
];

function transformerArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [...base(w, h, '#3a3f47', '#14161a', '#e08a1e')];
  // lõi thép ghép lá, hai cuộn dây đồng
  out.push(rect(16, 24, w - 32, 78, { r: 3, fill: '#8d95a1', stroke: '#3a3f47', sw: 1.2 }));
  for (let i = 0; i < 12; i++) out.push(line(18 + i * ((w - 36) / 11), 26, 18 + i * ((w - 36) / 11), 100, { stroke: 'rgba(0,0,0,0.25)', sw: 0.8 }));
  out.push(rect(30, 36, 22, 54, { r: 3, fill: '#b9772f', stroke: '#6b3f12', sw: 1 }), rect(w - 52, 36, 22, 54, { r: 3, fill: '#b9772f', stroke: '#6b3f12', sw: 1 }));
  for (let i = 0; i < 7; i++) out.push(line(32, 41 + i * 7.5, 50, 41 + i * 7.5, { stroke: '#e2a560', sw: 1 }), line(w - 50, 41 + i * 7.5, w - 32, 41 + i * 7.5, { stroke: '#e2a560', sw: 1 }));
  out.push(
    { ...rect(30, 36, 22, 54, { r: 3, fill: 'none', stroke: 'rgba(255,176,46,0)', sw: 2, on: { stroke: '#ffb02e' } }), fade: 300 } as Shape,
    { ...rect(w - 52, 36, 22, 54, { r: 3, fill: 'none', stroke: 'rgba(255,176,46,0)', sw: 2, on: { stroke: '#ffb02e' } }), fade: 300 } as Shape,
    text(w / 2, 62, 'T', { size: 14, weight: 800, fill: '#1c1f24' }),
    ...display(w / 2 - 22, 70, 44, 16, '0 V', '#ffb02e', { bind: { src: 'readout' } }),
    text(w / 2, 114, '380 / 220 V', { size: 5.6, weight: 800, fill: '#d7dbe2', bind: { src: 'param', key: 'primary', suf: ' V' } }),
    ...terms(d),
  );
  return out;
}

function psuArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [
    ...base(w, h, '#dfe3e8', '#6b7684', '#2ea55b'),
    rect(14, 20, w - 28, 50, { r: 3, fill: '#f7f8fa', stroke: '#8d95a1', sw: 0.8 }),
    text(w / 2, 31, 'POWER SUPPLY', { size: 6, weight: 800, fill: DK }),
    text(w / 2, 40, 'AC → DC', { size: 5, weight: 700, fill: '#4a5260' }),
    ...display(w / 2 - 26, 46, 52, 18, '24.0 V', '#4ade80', { bind: { src: 'readout' } }),
    // núm chỉnh điện áp và đèn DC OK
    circle(30, 78, 6, { fill: '#cfd3da', stroke: '#14161a', sw: 1 }), line(30, 78, 34, 74, { stroke: '#1b1d21', sw: 1.6 }), text(30, 69, 'V ADJ', { size: 4, weight: 700, fill: '#4a5260' }),
    lampOn(w - 22, 76, '#4ade80', 3.4), text(w - 22, 69, 'DC OK', { size: 4, weight: 700, fill: '#4a5260' }),
    ...terms(d),
  ];
  return out;
}

function rectifierArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [...base(w, h, '#2f3a46', '#11151b', '#f2c230'), rect(20, 22, w - 40, 62, { r: 4, fill: '#1c2229', stroke: '#0b0c0e', sw: 1 })];
  // sơ đồ cầu diode in trên thân và các lá tản nhiệt
  out.push(path('M34,40 l10,10 l10,-10 M44,50 v-8', { fill: 'none', stroke: '#9aa8c4', sw: 1.4 }), path('M66,40 l10,10 l10,-10 M76,50 v-8', { fill: 'none', stroke: '#9aa8c4', sw: 1.4 }));
  for (let i = 0; i < 8; i++) out.push(rect(30 + i * 8.6, 62, 4.6, 18, { r: 1, fill: '#4a5260', stroke: 'none' }));
  out.push(text(w / 2, 31, 'BRIDGE', { size: 5.8, weight: 800, fill: '#e9ecef' }), ...display(w - 44, 28, 26, 12, '0', '#ffb02e', { bind: { src: 'readout' } }), lampOn(w - 20, 86, '#4ade80', 3), ...terms(d));
  return out;
}

function controllerArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [
    ...base(w, h, '#2b2f36', '#0b0c0e', '#e5382e'),
    ...display(26, 24, 68, 20, '25.0', '#ff5a3a'),
    ...display(26, 48, 68, 16, '100', '#4ade80', { bind: { src: 'param', key: 'setpoint' } }),
    text(18, 36, 'PV', { size: 4.6, weight: 700, fill: '#aeb4bd' }), text(18, 58, 'SV', { size: 4.6, weight: 700, fill: '#aeb4bd' }),
  ];
  ['SET', '▲', '▼', '◄'].forEach((s, i) => out.push(rect(24 + i * 18, 72, 15, 10, { r: 2.5, fill: '#6b7380', stroke: '#14161a', sw: 0.8 }), text(31.5 + i * 18, 79.4, s, { size: 4.6, weight: 700, fill: '#e9ecef' })));
  out.push(lampOn(36, 92, '#ff5a3a', 2.8), text(46, 94, 'OUT', { size: 4.6, weight: 700, fill: '#aeb4bd', anchor: 'start' }), lampOn(76, 92, '#4ade80', 2.8), text(86, 94, 'AL', { size: 4.6, weight: 700, fill: '#aeb4bd', anchor: 'start' }), text(w / 2, 108, 'PID CONTROLLER', { size: 5, weight: 800, fill: '#d7dbe2' }), ...terms(d));
  return out;
}

/** Van điện từ: thân van, cuộn dây đồng phía trên; có điện thì lõi hút xuống và dòng chảy mở thông. */
function solenoidArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  return [
    ...base(w, h, '#cfd6df', '#5a6472', '#2f9bff'),
    rect(cx - 30, 26, 60, 28, { r: 4, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1.2 }),
    ...[0, 1, 2, 3, 4].map((i) => line(cx - 26, 31 + i * 5, cx + 26, 31 + i * 5, { stroke: '#b9772f', sw: 1.6 })),
    { ...rect(cx - 30, 26, 60, 28, { r: 4, fill: 'none', stroke: 'rgba(255,176,46,0)', sw: 2, on: { stroke: '#ffb02e' } }), fade: 250 } as Shape,
    rect(cx - 6, 54, 12, 8, { r: 1, fill: '#9aa3ad', stroke: '#5a6472', sw: 0.8 }),
    { ...rect(cx - 4, 36, 8, 34, { r: 2, fill: '#d7dbe2', stroke: '#6b7380', sw: 0.8 }), move: { off: {}, on: { dy: 6 }, cx, cy: 53, ms: 120, ease: 'spring' } } as Shape,
    rect(20, 70, w - 40, 26, { r: 4, fill: '#b9c0ca', stroke: '#5a6472', sw: 1.2 }),
    rect(10, 76, 14, 14, { r: 2, fill: '#8d95a1', stroke: '#5a6472', sw: 1 }), rect(w - 24, 76, 14, 14, { r: 2, fill: '#8d95a1', stroke: '#5a6472', sw: 1 }),
    // dòng chảy: sáng và chạy khi van mở
    { ...line(26, 83, w - 26, 83, { stroke: '#2f9bff', sw: 3, dash: '5 4' }), show: 'on', fade: 200 } as Shape,
    lampOn(w - 20, 36, '#4ade80', 3),
    text(cx, 108, 'VAN ĐIỆN TỪ', { size: 5.6, weight: 800, fill: DK }),
    ...terms(d),
  ];
}

export const POWER_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  transformer: transformerArt, psu: psuArt, rectifier: rectifierArt, controller: controllerArt, solenoid: solenoidArt,
};
