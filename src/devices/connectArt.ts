import type { DeviceDef, Shape } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { terms } from './protectArt';
import { G } from './gradients';

/**
 * Nhóm Đấu nối và Tự động hóa vẽ như đồ thật: cầu đấu trên ray DIN, thanh cái đồng, ổ cắm công nghiệp CEE,
 * module I/O PLC, màn hình HMI, bộ điều khiển PID 1/16 DIN, bộ chuyển đổi tín hiệu, gateway RS485.
 * Đèn PWR sáng khi nguồn cấp đúng (mô phỏng báo cờ pwr); các tín hiệu khác chưa mô phỏng. Mã chân giữ nguyên.
 */
const DK = '#1f242c';
const WH = '#e6e9ee';
const X = (sh: Shape, extra: Record<string, unknown>): Shape => ({ ...sh, ...extra }) as Shape;
const bound = (x: number, y: number, key: string, o: Parameters<typeof text>[3], bind: Record<string, unknown> = {}): Shape =>
  X(text(x, y, '', o), { bind: { src: 'param', key, ...bind } });
const when = (sh: Shape[], key: string, o: { is?: string[]; gte?: number; lt?: number }): Shape[] => sh.map((s) => X(s, { when: { key, ...o } }));
const flagged = (sh: Shape, flag: string): Shape => X(sh, { flag });
const lamp = (x: number, y: number, color: string, flag: string, r = 3): Shape[] => [
  circle(x, y, r, { fill: '#2a2e34', stroke: '#0b0c0e', sw: 0.8 }),
  X(circle(x, y, r, { fill: color, stroke: '#0b0c0e', sw: 0.8 }), { flag, fade: 200 }),
];
const shell = (x: number, y: number, w: number, h: number, fill: string, edge: string, r = 6): Shape[] => [
  rect(x + 2, y + 3, w, h, { r, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
  rect(x, y, w, h, { r, fill, stroke: edge, sw: 1.5 }),
  rect(x, y, w, h, { r, fill: 'url(#bx-gloss)', stroke: 'none' }),
];
const screw = (x: number, y: number, r = 5): Shape[] => [
  circle(x, y, r, { fill: G.metal, stroke: '#6b7280', sw: 1 }),
  line(x - r * 0.65, y, x + r * 0.65, y, { stroke: '#3a3f47', sw: 1.4 }),
  line(x, y - r * 0.65, x, y + r * 0.65, { stroke: '#3a3f47', sw: 1.4 }),
];
/** Ray DIN thép có rãnh dài, nằm ngang. */
const rail = (x: number, y: number, w: number): Shape[] => [
  rect(x, y, w, 18, { fill: '#b9c0ca', stroke: '#6b7380', sw: 1 }),
  ...Array.from({ length: Math.floor(w / 24) }, (_, i) => rect(x + 8 + i * 24, y + 6, 14, 6, { r: 3, fill: '#5a6270', stroke: 'none' })),
];
/** Khối đầu nối cắm (pluggable) màu xanh lá với đầu vít, dọc theo cạnh. */
const plug = (x: number, y: number, w: number, h: number, n: number, vertical = true): Shape[] => {
  const out: Shape[] = [rect(x, y, w, h, { r: 3, fill: '#3b9c5a', stroke: '#1c5a31', sw: 1.2 })];
  for (let i = 0; i < n; i++) out.push(...(vertical ? screw(x + w / 2, y + 9 + (i * (h - 18)) / Math.max(1, n - 1), 4.4) : screw(x + 9 + (i * (w - 18)) / Math.max(1, n - 1), y + h / 2, 4.4)));
  return out;
};
const hit = (d: DeviceDef): Shape => rect(0, 0, d.size2d.w, d.size2d.h, { fill: 'rgba(0,0,0,0.001)', stroke: 'none' });
const pin = (d: DeviceDef, id: string): { x: number; y: number } => d.pins.find((p) => p.id === id)?.pos2d ?? { x: 0, y: 0 };

/* ------------------------------- Đấu nối ------------------------------- */

function terminalArt(d: DeviceDef, pe = false): Shape[] {
  const body = pe ? '#d9c92a' : '#d5d9df';
  return [
    hit(d), ...rail(4, 51, 142),
    ...shell(53, 14, 44, 92, body, pe ? '#6b6410' : '#7b838f', 5),
    ...(pe ? [rect(53, 14, 22, 92, { r: 5, fill: '#2f9e4f', stroke: 'none' })] : []),
    rect(58, 22, 34, 12, { r: 2, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }), rect(58, 86, 34, 12, { r: 2, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }),
    ...screw(75, 28, 4.6), ...screw(75, 92, 4.6),
    rect(70, 36, 10, 48, { r: 2, fill: G.copper, stroke: '#7d3f12', sw: 0.8 }),
    ...(pe
      ? [path('M66 60 h18 M69 65 h12 M72 70 h6', { stroke: DK, sw: 1.6, fill: 'none' }), line(75, 52, 75, 60, { stroke: DK, sw: 1.6 }), text(75, 80, 'PE', { size: 8, weight: 800, fill: DK })]
      : [text(75, 66, '1', { size: 9, weight: 800, fill: '#4b5260' })]),
    ...(pe
      ? [bound(122, 38, 'section', { size: 10, weight: 800, fill: '#2b3039' }, { suf: ' mm²' }), text(122, 90, 'tiếp địa', { size: 8, fill: '#4b5260' })]
      : [bound(122, 30, 'current', { size: 10, weight: 800, fill: '#2b3039' }, { suf: ' A' }), bound(122, 43, 'voltage', { size: 9, fill: '#4b5260' }, { suf: ' V' }), bound(122, 90, 'section', { size: 9, fill: '#4b5260' }, { suf: ' mm²' })]),
    ...terms(d),
  ];
}

function busbarArt(d: DeviceDef): Shape[] {
  const poles: [string, string, string][] = [['L1', '#8a4b1f', 'L1'], ['L2', '#222', 'L2'], ['L3', '#8d9199', 'L3'], ['N', '#2f6fd6', 'N']];
  const out: Shape[] = [hit(d), ...shell(16, 22, 128, 76, '#3a3e46', '#16181c', 6)];
  poles.forEach(([id, col, lab]) => {
    const x = pin(d, id).x;
    out.push(
      rect(x - 7, 14, 14, 92, { r: 2, fill: G.copper, stroke: '#7d3f12', sw: 0.9 }),
      rect(x - 7, 14, 14, 10, { r: 2, fill: 'rgba(255,255,255,0.3)', stroke: 'none' }),
      ...screw(x, 30, 4.8), ...screw(x, 90, 4.8),
      rect(x - 9, 66, 18, 14, { r: 2, fill: col, stroke: '#0b0c0e', sw: 0.8 }),
      text(x, 76.5, lab, { size: 8, weight: 800, fill: col === '#222' || col === '#8a4b1f' || col === '#2f6fd6' ? WH : DK }),
    );
  });
  out.push(
    rect(22, 40, 116, 16, { r: 3, fill: 'rgba(255,255,255,0.9)', stroke: '#8a909a', sw: 0.8 }),
    bound(44, 52, 'poles', { size: 9, weight: 800, fill: '#2b3039' }), bound(80, 52, 'current', { size: 9, weight: 800, fill: '#2b3039' }, { suf: ' A' }), bound(116, 52, 'voltage', { size: 9, weight: 800, fill: '#2b3039' }, { suf: ' V' }),
    ...terms(d));
  return out;
}

function socketArt(d: DeviceDef): Shape[] {
  const cx = 95, cy = 60;
  const face = (main: string, edge: string): Shape[] => [
    circle(cx, cy, 40, { fill: main, stroke: edge, sw: 2 }),
    circle(cx, cy, 33, { fill: 'rgba(0,0,0,0.25)', stroke: 'rgba(255,255,255,0.3)', sw: 1 }),
    circle(cx, cy, 28, { fill: '#e8eaee', stroke: '#8a909a', sw: 1 }),
    path(`M${cx - 6} ${cy - 29} h12 v8 h-12 Z`, { fill: main, stroke: edge, sw: 1 }),
    ...[-58, 58, -18, 18].map((a) => { const r = (a * Math.PI) / 180; return circle(cx + Math.sin(r) * 17, cy - Math.cos(r) * 17 + 3, 4, { fill: '#1b1d21', stroke: '#6b7380', sw: 1.2 }); }),
    circle(cx, cy + 14, 4.4, { fill: '#1b1d21', stroke: '#6b7380', sw: 1.2 }),
  ];
  return [
    hit(d),
    ...shell(20, 20, 150, 80, '#5b616b', '#2b2f36', 8),
    ...[35, 65, 95, 125, 155].flatMap((x) => [...screw(x, 30, 4.6), ...screw(x, 84, 4.6)]),
    ...when(face('#2457b5', '#12306e'), 'voltage', { lt: 300 }),
    ...when(face('#c0392b', '#6b1511'), 'voltage', { gte: 300 }),
    text(cx, cy + 3, '', { size: 1 }),
    ...lamp(36, 46, '#4ade80', 'live', 4), ...lamp(154, 46, '#ff5b4f', 'off', 4),
    text(36, 58, 'CÓ ĐIỆN', { size: 5.5, weight: 700, fill: WH }), text(154, 58, 'NGẮT', { size: 5.5, weight: 700, fill: WH }),
    bound(36, 74, 'voltage', { size: 8, weight: 800, fill: WH }, { suf: ' V' }), bound(154, 74, 'ip', { size: 8, weight: 800, fill: WH }),
    bound(cx, 97, 'type', { size: 7.5, weight: 800, fill: '#d5d9df' }),
    ...terms(d),
  ];
}

/* ------------------------------ Tự động hóa ------------------------------ */

const pwrLed = (x: number, y: number): Shape[] => [...lamp(x, y, '#4ade80', 'pwr', 3), text(x + 8, y + 3, 'PWR', { size: 6.5, weight: 700, fill: '#c6ccd6', anchor: 'start' })];

function ioArt(d: DeviceDef, kind: 'dio' | 'aio'): Shape[] {
  const { w, h } = d.size2d;
  const out: Shape[] = [hit(d), ...rail(0, h / 2 - 9, w).slice(0, 0), ...shell(22, 18, w - 44, h - 30, '#cfd5de', '#7b838f', 6)];
  out.push(rect(22, 18, w - 44, 14, { r: 5, fill: '#2f6fd6', stroke: 'none' }), text(w / 2, 29, kind === 'dio' ? 'DI / DO' : 'AI / AO', { size: 9, weight: 800, fill: '#fff' }));
  out.push(...plug(4, 24, 18, h - 40, kind === 'dio' ? 5 : 4), ...plug(w - 22, 24, 18, h - 40, kind === 'dio' ? 5 : 4), ...plug(w / 2 - 33, 3, 66, 14, 2, false));
  const rows = kind === 'dio' ? 4 : 2;
  const ys = (i: number) => (kind === 'dio' ? 42 + i * 26 : 56 + i * 32);
  for (let i = 0; i < rows; i++) {
    const y = ys(i);
    if (kind === 'dio') out.push(...lamp(40, y, '#4ade80', 'din' + i), ...lamp(w - 40, y, '#f2c230', 'dout' + i), text(54, y + 3, 'I' + i, { size: 8, weight: 700, fill: DK, anchor: 'start' }), text(w - 54, y + 3, 'Q' + i, { size: 8, weight: 700, fill: DK, anchor: 'end' }));
    else out.push(rect(32, y - 9, 26, 18, { r: 3, fill: '#0c0f0c', stroke: '#000', sw: 1 }), text(45, y + 4, '---', { size: 9, weight: 800, fill: '#4ade80' }), text(64, y + 3, 'AI' + i, { size: 8, weight: 700, fill: DK, anchor: 'start' }), text(w - 54, y + 3, 'AO' + i, { size: 8, weight: 700, fill: DK, anchor: 'end' }));
  }
  if (kind === 'dio') out.push(bound(w / 2, 142, 'output', { size: 9, weight: 800, fill: DK }, { pre: 'Ngõ ra ' }), bound(w / 2, 153, 'bus', { size: 8, fill: '#4b5260' }), ...pwrLed(w / 2 - 12, 164), bound(w / 2, 176, 'supply', { size: 8, fill: '#4b5260' }));
  else out.push(bound(w / 2, 112, 'aiType', { size: 9, weight: 800, fill: DK }, { pre: 'AI ' }), bound(w / 2, 123, 'aoType', { size: 9, weight: 800, fill: DK }, { pre: 'AO ' }), ...pwrLed(w / 2 - 12, 134), bound(w / 2, 147, 'res', { size: 8, fill: '#4b5260' }, { suf: ' bit' }));
  out.push(...terms(d));
  return out;
}

/** HMI cỡ lớn (320 × 240) để dễ nhìn, kéo thả và đấu dây trên màn hình cảm ứng. */
const HMI_W = 320, HMI_H = 240;
export function applyHmiLayout(d: DeviceDef): DeviceDef {
  if (d.type !== 'hmi') return d;
  const oh = d.size2d.h;
  const top = d.pins.filter((p) => p.side === 'top'), bot = d.pins.filter((p) => p.side === 'bottom');
  const pins = d.pins.map((p) => {
    if (p.side === 'top') return { ...p, pos2d: { x: HMI_W / 2 + (top.indexOf(p) - (top.length - 1) / 2) * 90, y: p.pos2d.y } };
    if (p.side === 'bottom') return { ...p, pos2d: { x: HMI_W / 2 + (bot.indexOf(p) - (bot.length - 1) / 2) * 62, y: HMI_H - (oh - p.pos2d.y) } };
    return p;
  });
  const next = { ...d, size2d: { w: HMI_W, h: HMI_H }, pins };
  return { ...next, shapes2d: hmiArt(next) };
}

function hmiArt(d: DeviceDef): Shape[] {
  const W = d.size2d.w, H = d.size2d.h;
  const sx = 28, sy = 38, sw = W - 56, sh = H - 92;
  const hs = [10, 20, 14, 30, 19, 25];
  const bars = hs.map((hh, i) => rect(sx + 124 + i * 21, sy + 98 - hh * 1.4, 14, hh * 1.4, { r: 2, fill: '#4cc2ff', stroke: 'none' }));
  const gx = sx + 56, gy = sy + 62;
  return [
    hit(d), ...shell(16, 22, W - 32, H - 44, '#2b2f36', '#0b0c0e', 14),
    rect(sx - 6, sy - 6, sw + 12, sh + 12, { r: 7, fill: '#05080c', stroke: '#000', sw: 1.5 }),
    ...[
      rect(sx, sy, sw, sh, { r: 4, fill: '#0f2a44', stroke: 'none' }),
      rect(sx, sy, sw, 22, { r: 4, fill: '#1d6fb8', stroke: 'none' }), text(sx + 10, sy + 15, 'HMI · MÀN HÌNH VẬN HÀNH', { size: 12, weight: 700, fill: '#fff', anchor: 'start' }),
      circle(gx, gy, 30, { fill: 'none', stroke: '#4cc2ff', sw: 6 }), path(`M${gx} ${gy} L${gx + 19} ${gy - 20}`, { stroke: '#ff5b4f', sw: 3.5, fill: 'none' }), circle(gx, gy, 3.5, { fill: '#e9ecf0', stroke: 'none' }),
      ...bars, line(sx + 118, sy + 99, sx + 252, sy + 99, { stroke: '#2c5f8a', sw: 1.4 }),
      rect(sx + 124, sy + 30, 128, 22, { r: 4, fill: '#0a1722', stroke: '#2c5f8a', sw: 1.2 }), text(sx + 188, sy + 47, '24.0 V', { size: 16, weight: 800, fill: '#7dffa3' }),
      rect(sx + 14, sy + sh - 38, 100, 30, { r: 5, fill: '#2ea55b', stroke: '#1b6a38', sw: 1.2 }), text(sx + 64, sy + sh - 18, 'START', { size: 14, weight: 800, fill: '#fff' }),
      rect(sx + 130, sy + sh - 38, 100, 30, { r: 5, fill: '#d9423a', stroke: '#8f241e', sw: 1.2 }), text(sx + 180, sy + sh - 18, 'STOP', { size: 14, weight: 800, fill: '#fff' }),
    ].map((q) => flagged(q, 'pwr')),
    rect(sx, sy, sw, sh, { r: 4, fill: 'url(#bx-gloss)', stroke: 'none' }),
    ...lamp(36, H - 40, '#4ade80', 'pwr', 5), bound(W / 2 - 30, H - 36, 'size', { size: 13, weight: 800, fill: '#c6ccd6' }, { suf: '" TFT' }), bound(W - 70, H - 36, 'protocol', { size: 11, weight: 700, fill: '#9aa3ad' }),
    ...terms(d),
  ];
}

function pidArt(d: DeviceDef): Shape[] {
  const seg = (x: number, y: number, w: number, h: number, txt: string, col: string, bindKey?: string, readout = false): Shape[] => [
    rect(x, y, w, h, { r: 2.5, fill: '#0c0f0c', stroke: '#000', sw: 1 }),
    flagged(readout ? X(text(x + w / 2, y + h * 0.76, txt, { size: h * 0.66, weight: 800, fill: col }), { bind: { src: 'readout' } }) : bindKey ? bound(x + w / 2, y + h * 0.76, bindKey, { size: h * 0.66, weight: 800, fill: col }, { dec: 1 }) : text(x + w / 2, y + h * 0.76, txt, { size: h * 0.66, weight: 800, fill: col }), 'pwr'),
  ];
  return [
    hit(d), ...shell(22, 16, 106, 130, '#2b2f36', '#0b0c0e', 6),
    rect(28, 22, 94, 118, { r: 4, fill: '#1b1d21', stroke: '#0b0c0e', sw: 1 }),
    ...seg(34, 30, 82, 26, '----', '#ff4d3d', undefined, true), text(38, 66, 'PV', { size: 7, weight: 700, fill: '#9aa3ad', anchor: 'start' }),
    ...seg(34, 70, 82, 22, '', '#4ade80', 'sp'), text(38, 102, 'SV', { size: 7, weight: 700, fill: '#9aa3ad', anchor: 'start' }),
    ...lamp(60, 100, '#4ade80', 'out', 2.6), text(66, 102, 'OUT', { size: 6, fill: '#9aa3ad', anchor: 'start' }), ...lamp(92, 100, '#ff5b4f', 'al', 2.6), text(98, 102, 'AL1', { size: 6, fill: '#9aa3ad', anchor: 'start' }),
    ...['SET', '◄', '▼', '▲'].flatMap((t, i) => [rect(34 + i * 21, 112, 18, 16, { r: 3, fill: '#4b5260', stroke: '#0b0c0e', sw: 1 }), text(43 + i * 21, 123, t, { size: 7, weight: 800, fill: WH })]),
    ...lamp(38, 134, '#4ade80', 'pwr', 2.6), bound(82, 137, 'input', { size: 7, weight: 700, fill: '#9aa3ad' }), bound(112, 137, 'output', { size: 7, weight: 700, fill: '#9aa3ad' }),
    ...terms(d),
  ];
}

function converterArt(d: DeviceDef): Shape[] {
  return [
    hit(d), ...shell(34, 14, 82, 92, '#e0b52a', '#8a6a12', 5),
    rect(40, 22, 70, 18, { r: 2, fill: '#2b2f36', stroke: '#0b0c0e', sw: 1 }), text(75, 34, 'SIGNAL', { size: 9, weight: 800, fill: '#f2c230' }),
    ...pwrLed(46, 50),
    bound(75, 64, 'input', { size: 9, weight: 800, fill: DK }), text(75, 73, '▼', { size: 7, fill: DK }), bound(75, 83, 'output', { size: 9, weight: 800, fill: DK }),
    rect(46, 87, 58, 10, { r: 2, fill: '#0c0f0c', stroke: '#000', sw: 0.8 }),
    flagged(X(text(75, 95, '', { size: 8, weight: 800, fill: '#4ade80' }), { bind: { src: 'readout' } }), 'pwr'),
    bound(75, 103, 'isolation', { size: 7, weight: 700, fill: '#5a4208' }, { pre: 'Cách ly: ' }),
    ...terms(d),
  ];
}

function gatewayArt(d: DeviceDef): Shape[] {
  return [
    hit(d), ...shell(30, 14, 96, 100, '#3b4350', '#0b0c0e', 6),
    rect(36, 20, 84, 16, { r: 3, fill: '#1d6fb8', stroke: 'none' }), text(78, 32, 'RS485 ⇄ ETHERNET', { size: 7.5, weight: 800, fill: '#fff' }),
    ...['PWR', 'RX', 'TX', 'LINK'].flatMap((t, i) => [circle(44 + i * 20, 46, 3, { fill: '#2a2e34', stroke: '#0b0c0e', sw: 0.8 }), i === 0 ? flagged(circle(44, 46, 3, { fill: '#4ade80', stroke: '#0b0c0e', sw: 0.8 }), 'pwr') : rect(0, 0, 0, 0), text(44 + i * 20, 57, t, { size: 6, weight: 700, fill: '#c6ccd6' })]),
    rect(98, 70, 22, 22, { r: 2, fill: '#9aa3ad', stroke: '#4b5260', sw: 1 }), rect(101, 73, 16, 12, { fill: '#1b1d21', stroke: 'none' }), ...[0, 1, 2, 3, 4, 5].map((i) => line(103 + i * 2.4, 85, 103 + i * 2.4, 90, { stroke: '#d9a82a', sw: 1 })),
    bound(60, 76, 'baud', { size: 9, weight: 800, fill: WH }, { suf: ' bps' }), bound(60, 88, 'parity', { size: 8, fill: '#9aa3ad' }, { pre: 'Parity: ' }), bound(75, 106, 'mode', { size: 7.5, weight: 700, fill: '#c6ccd6' }),
    ...terms(d),
  ];
}

export const CONNECT_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = {
  terminal: (d) => terminalArt(d), pe_terminal: (d) => terminalArt(d, true), busbar: busbarArt, socket: socketArt,
  plc_dio: (d) => ioArt(d, 'dio'), plc_aio: (d) => ioArt(d, 'aio'), hmi: hmiArt, pid: pidArt, converter: converterArt, gateway: gatewayArt,
};
