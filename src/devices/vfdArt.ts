import type { Shape } from '../model/types';
import { G } from './gradients';
import { circle, line, rect, text } from './shapes';
import { VFD_MODELS } from './models';

/**
 * Mặt biến tần riêng cho từng hãng (kiểu dáng gợi lại bàn phím thật, không dùng logo).
 * Mọi hình có điều kiện `when` theo thông số "Hãng / mẫu", nên đổi mẫu là đổi mặt ngay. Trạng thái khi chạy:
 * màn hình hiện tần số đặt (dừng) hoặc tần số ra (chạy), đèn RUN, đèn thuận/nghịch, đèn lỗi và chữ Err khi báo lỗi.
 */
interface Style {
  body: string;
  edge: string;
  bezel: string;
  lcd: string;
  digit: string;
  dim: string;
  text: string;
  accent?: string;
  keys: 'dial' | 'row4' | 'pad' | 'round4' | 'soft' | 'dialrs' | 'grid';
  setKey?: string;
}
const STYLES: Record<string, Style> = {
  Mitsubishi: { body: '#d7dae0', edge: '#8d95a1', bezel: '#2a2d33', lcd: '#140a0a', digit: '#ff4d3d', dim: '#7e2d25', text: '#2b3038', keys: 'dial' },
  Delta: { body: '#3d4350', edge: '#1f232a', bezel: '#15181c', lcd: '#0d1210', digit: '#ff5a3a', dim: '#7a3326', text: '#e9ebef', keys: 'row4' },
  Schneider: { body: '#e6e8ec', edge: '#9aa3ad', bezel: '#8b95a1', lcd: '#cfe6d6', digit: '#14341f', dim: '#6f9a80', text: '#2b3038', accent: '#3dcd58', keys: 'pad' },
  Siemens: { body: '#dfe3e8', edge: '#8a95a3', bezel: '#6b7683', lcd: '#d4dde3', digit: '#1b2733', dim: '#7d8c9a', text: '#2b3038', accent: '#00a3a1', keys: 'round4' },
  ABB: { body: '#f0f1f3', edge: '#9aa0a8', bezel: '#6b7280', lcd: '#b9c9bd', digit: '#1c2a20', dim: '#7c8f82', text: '#2b3038', accent: '#d9231b', keys: 'soft' },
  LS: { body: '#cfd4db', edge: '#6b7380', bezel: '#23262c', lcd: '#0e0a0a', digit: '#ff3b2e', dim: '#7a2a22', text: '#23262c', accent: '#2f6fe0', keys: 'dialrs' },
  INVT: { body: '#4a4f58', edge: '#23272d', bezel: '#1b1e23', lcd: '#0c0a08', digit: '#ff3b2e', dim: '#7a2a22', text: '#e9ebef', accent: '#b4bbc6', keys: 'grid', setKey: 'P00.10' },
};

const W = (s: Shape, names: string[]): Shape => ({ ...s, when: { key: 'model', is: names } }) as Shape;
const R = (x: number, y: number, w: number, h: number, o: Parameters<typeof rect>[4] = {}) => rect(x, y, w, h, o);

function lamp(x: number, y: number, color: string, mode: 'on' | 'fwd' | 'rev' | 'trip', lab: string, tc: string): Shape[] {
  return [
    circle(x, y, 3.8, { fill: '#2b2e34', stroke: '#5b616b', sw: 0.9 }),
    circle(x, y, 3.8, { fill: color, stroke: '#ffffff55', sw: 0.8, show: mode }),
    text(x, y + 11, lab, { size: 5.5, weight: 700, fill: tc }),
  ];
}
function key(x: number, y: number, w: number, h: number, lab: string, fill: string, tc: string, edge: string): Shape[] {
  return [R(x, y, w, h, { r: 2.5, fill, stroke: edge, sw: 0.9 }), text(x + w / 2, y + h / 2 + 2.6, lab, { size: 6.5, weight: 800, fill: tc })];
}
function dot(x: number, y: number, r: number, lab: string, fill: string, tc: string, edge: string): Shape[] {
  return [circle(x, y, r, { fill, stroke: edge, sw: 1 }), text(x, y + 2.4, lab, { size: r > 8 ? 7 : 6, weight: 800, fill: tc })];
}

function keysOf(s: Style): Shape[] {
  const GR = '#9aa1ab', LT = '#e9ecf0', DKK = '#2b2f36', RUN = '#2ea55b', STP = '#d9423a';
  switch (s.keys) {
    case 'dial':
      return [
        ...key(28, 96, 28, 12, 'PU', LT, DKK, s.edge),
        ...key(94, 96, 28, 12, 'EXT', LT, DKK, s.edge),
        circle(75, 103, 11, { fill: GR, stroke: '#5b616b', sw: 1.2 }),
        line(75, 103, 75, 94, { stroke: '#23262c', sw: 2 }),
      ];
    case 'row4':
      return [...key(27, 96, 22, 12, 'RUN', RUN, '#fff', s.edge), ...key(52, 96, 22, 12, 'STOP', STP, '#fff', s.edge), ...key(77, 96, 22, 12, 'MODE', '#6b7380', '#fff', s.edge), ...key(102, 96, 22, 12, 'ENT', '#6b7380', '#fff', s.edge)];
    case 'pad':
      return [
        ...key(27, 94, 24, 12, 'ESC', LT, DKK, s.edge),
        circle(75, 102, 12, { fill: '#d0d5dc', stroke: s.edge, sw: 1.2 }),
        text(75, 98, '▲', { size: 6, fill: DKK }),
        text(75, 109, '▼', { size: 6, fill: DKK }),
        ...key(99, 94, 24, 12, 'ENT', LT, DKK, s.edge),
        ...dot(52, 120, 5, '', RUN, '#fff', s.edge),
        ...dot(98, 120, 5, '', STP, '#fff', s.edge),
      ];
    case 'round4':
      return [
        ...dot(39, 103, 7.5, 'OK', LT, DKK, s.accent!),
        ...dot(63, 103, 7.5, '▲', LT, DKK, s.accent!),
        ...dot(87, 103, 7.5, '▼', LT, DKK, s.accent!),
        ...dot(111, 103, 7.5, 'FN', LT, DKK, s.accent!),
      ];
    case 'soft':
      return [
        ...key(27, 96, 30, 12, 'MENU', '#d9dde3', DKK, s.edge),
        ...dot(67, 102, 5.5, '▲', '#d9dde3', DKK, s.edge),
        ...dot(83, 102, 5.5, '▼', '#d9dde3', DKK, s.edge),
        ...key(93, 96, 30, 12, 'ENTER', '#d9dde3', DKK, s.edge),
      ];
    case 'dialrs':
      return [
        ...dot(33, 103, 7.5, 'RUN', RUN, '#fff', s.edge),
        ...dot(117, 103, 7.5, 'STOP', STP, '#fff', s.edge),
        circle(75, 103, 11, { fill: '#aab1bb', stroke: '#5b616b', sw: 1.2 }),
        line(75, 103, 69, 96, { stroke: '#23262c', sw: 2 }),
      ];
    case 'grid':
      return [
        ...key(28, 90, 28, 12, 'PRG', '#6b7380', '#fff', s.edge),
        ...key(61, 90, 28, 12, 'ENT', '#6b7380', '#fff', s.edge),
        ...key(94, 90, 28, 12, 'RUN', RUN, '#fff', s.edge),
        ...key(28, 106, 28, 12, '▲', '#6b7380', '#fff', s.edge),
        ...key(61, 106, 28, 12, '▼', '#6b7380', '#fff', s.edge),
        ...key(94, 106, 28, 12, 'STOP', STP, '#fff', s.edge),
      ];
  }
}

function brandArt(s: Style, names: string[]): Shape[] {
  const out: Shape[] = [
    R(0, 0, 150, 170, { r: 7, fill: s.body, stroke: s.edge, sw: 1.8 }),
    R(1, 1, 148, 168, { r: 7, fill: G.gloss, stroke: 'none' }),
    R(23, 23, 104, 42, { r: 4, fill: s.bezel, stroke: s.edge, sw: 1 }),
    R(27, 27, 96, 34, { r: 2, fill: s.lcd, stroke: 'none' }),
    text(75, 52, '50.0 Hz', { size: 17, weight: 800, fill: s.dim, show: 'off', bind: { src: 'param', key: s.setKey ?? 'frequency', suf: ' Hz', dec: 1 } }),
    text(75, 52, '0.0 Hz', { size: 17, weight: 800, fill: s.digit, show: 'on', bind: { src: 'readout' } }),
    // báo lỗi: phủ màn hình, hiện Err
    R(27, 27, 96, 34, { r: 2, fill: s.lcd, stroke: 'none', show: 'trip' }),
    text(75, 50, 'Err', { size: 20, weight: 800, fill: '#ff4d3d', show: 'trip' }),
    text(75, 58, 'FAULT', { size: 5.5, weight: 700, fill: '#ff4d3d', show: 'trip' }),
  ];
  if (s.accent) out.push(R(10, 67, 130, 2.5, { r: 1, fill: s.accent, stroke: 'none' }));
  out.push(...lamp(36, 76, '#4ade80', 'on', 'RUN', s.text), ...lamp(62, 76, '#4ade80', 'fwd', 'FWD', s.text), ...lamp(88, 76, '#fbbf24', 'rev', 'REV', s.text), ...lamp(114, 76, '#ff4d3d', 'trip', 'FAULT', s.text));
  out.push(...keysOf(s));
  out.push(text(75, 130, 'VFD', { size: 7, weight: 700, fill: s.text, bind: { src: 'param', key: 'model' } }));
  return out.map((x) => W(x, names));
}

const BRANDED = VFD_MODELS.filter((m) => STYLES[m.brand]);
export const VFD_BRAND_NAMES: string[] = BRANDED.map((m) => m.name);

/** Hình riêng của từng hãng (đặt ngay sau thân biến tần, trước ốc vít). */
export function vfdBrandShapes(): Shape[] {
  const out: Shape[] = [];
  for (const brand of Object.keys(STYLES)) {
    const names = BRANDED.filter((m) => m.brand === brand).map((m) => m.name);
    if (names.length) out.push(...brandArt(STYLES[brand], names));
  }
  return out;
}

/** Chỉ vẽ cho mẫu chung (hoặc dự án cũ chưa có mẫu). */
export const onlyGeneric = (list: Shape[]): Shape[] => list.map((x) => ({ ...x, when: { key: 'model', not: VFD_BRAND_NAMES } }) as Shape);
