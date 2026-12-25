import type { Shape } from '../model/types';
import { G } from './gradients';
import { circle, line, path, rect, text } from './shapes';

/**
 * Hình 2D động cơ nhìn ngang kiểu SimuBus: thân xám có gân tản nhiệt, chân đế, bảng tên,
 * cánh quạt vàng/cam ở mặt trước. Khi mô phỏng chạy, cánh quạt quay (SMIL) theo chiều và tốc độ.
 */

const rot = (cx: number, cy: number, x: number, y: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
};

/** Một cánh quạt hình cánh hoa, quay quanh (cx, cy). */
function blade(cx: number, cy: number, deg: number, len: number, wid: number, fill: string, stroke: string, period: number): Shape {
  const pts = [
    [cx, cy - 3],
    [cx - wid, cy - len * 0.25],
    [cx - wid * 0.9, cy - len * 0.8],
    [cx, cy - len],
    [cx + wid * 0.9, cy - len * 0.8],
    [cx + wid * 0.55, cy - len * 0.25],
  ].map(([x, y]) => rot(cx, cy, x, y, deg));
  const f = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const d = `M${f(pts[0])} C${f(pts[1])} ${f(pts[2])} ${f(pts[3])} C${f(pts[4])} ${f(pts[5])} ${f(pts[0])} Z`;
  return { ...path(d, { fill, stroke, sw: 1 }), spin: { cx, cy, period } } as Shape;
}

/** Cánh quạt 4 cánh vàng-cam + trục; đĩa mờ hiện khi quay nhanh để giống ảnh chuyển động. */
export function fan(cx: number, cy: number, len = 30, period = 0.9): Shape[] {
  const cols: [string, string][] = [
    ['#f7c93a', '#b8860b'],
    ['#f2892a', '#a85a0c'],
    ['#f7c93a', '#b8860b'],
    ['#f2892a', '#a85a0c'],
  ];
  return [
    circle(cx, cy, len + 2, { fill: 'rgba(255,190,60,0.2)', stroke: 'none', show: 'on' }),
    ...cols.map(([f, s], i) => blade(cx, cy, i * 90, len, len * 0.42, f, s, period)),
    circle(cx, cy, 6, { fill: G.metal, stroke: '#5b6672', sw: 1.2 }),
    circle(cx, cy, 2.2, { fill: '#2b2f36', stroke: 'none' }),
  ];
}

/** Thân động cơ ngang: x,y,w,h là khung thân (không gồm chân đế). */
export function motorBody(x: number, y: number, w: number, h: number, fill: string = G.motor): Shape[] {
  const ribs: Shape[] = [];
  for (let px = x + 12; px < x + w - 8; px += 11) {
    ribs.push(line(px, y + 7, px, y + h - 7, { stroke: 'rgba(0,0,0,0.13)', sw: 3 }));
    ribs.push(line(px + 3, y + 7, px + 3, y + h - 7, { stroke: 'rgba(255,255,255,0.35)', sw: 1.5 }));
  }
  return [
    rect(x + 8, y + h - 2, w - 16, 10, { r: 3, fill: '#6b7380', stroke: '#3d4450', sw: 1 }),
    rect(x, y, w, h, { r: 14, fill, stroke: '#4b5260', sw: 1.6 }),
    ...ribs,
  ];
}

/** Bảng tên đen có chữ, nằm trên thân. */
export function plate(x: number, y: number, w: number, h: number, lines: string[], size = 8): Shape[] {
  const step = size + 3;
  const y0 = y + h / 2 - ((lines.length - 1) * step) / 2 + size / 3;
  return [
    rect(x, y, w, h, { r: 4, fill: '#1e2024', stroke: '#000', sw: 1, on: { fill: '#17301f' } }),
    ...lines.map((t, i) => text(x + w / 2, y0 + i * step, t, { size: i === 0 ? size : size - 1, weight: i === 0 ? 700 : 400, fill: i === 0 ? '#ffffff' : '#9aa3ad' })),
  ];
}

/** Ký hiệu nguyên lý động cơ: khung, chữ M và vòng nét đứt quay khi chạy. */
export function motorSymbol(w: number, h: number, kind: string, sub: string): Shape[] {
  const cx = w / 2;
  const cy = h / 2;
  return [
    rect(0, 0, w, h, { stroke: '#e4e7ec', sw: 2, fill: '#ffffff', r: 3 }),
    circle(cx, cy, 34, { stroke: '#e4e7ec', sw: 2, fill: 'transparent', on: { stroke: '#f2c230' } }),
    { ...circle(cx, cy, 40, { stroke: '#f2c230', sw: 2.5 }), dash: '10 14', show: 'on', cls: 'spin' } as Shape,
    text(cx, cy - 2, 'M', { size: 24, weight: 700 }),
    text(cx, cy + 16, kind, { size: 11 }),
    text(cx, h - 8, sub, { size: 9, fill: '#aeb4bd' }),
  ];
}
