import type { DeviceDef, Shape } from '../model/types';
import { circle, path, rect, text } from './shapes';
import { terms } from './protectArt';

/**
 * Hình 2D cho PLC theo mã hàng: thân giống kiểu dáng từng hãng (không dùng logo), đèn trạng thái từng ngõ vào/ra
 * sáng đúng theo mô phỏng, đèn PWR/RUN/ERR, công tắc RUN/STOP gạt thật, cổng truyền thông, khe tản nhiệt.
 * Mã chân, vị trí chân và ký hiệu nguyên lý giữ nguyên.
 */
interface Look { body: string; edge: string; band: string; accent: string; lcd: boolean; text: string }
const LOOK: Record<string, Look> = {
  fx: { body: '#34373d', edge: '#14161a', band: '#22252a', accent: '#c8342b', lcd: false, text: '#e9ebef' },
  s7: { body: '#d3d8de', edge: '#7c8794', band: '#aeb6c0', accent: '#0e9f9a', lcd: false, text: '#1f242c' },
  logo: { body: '#c9ced5', edge: '#6f7a87', band: '#9aa4b0', accent: '#e08a1e', lcd: true, text: '#1f242c' },
  omron: { body: '#cfd6df', edge: '#6a7a8c', band: '#98a8bb', accent: '#2f6fe0', lcd: false, text: '#1f242c' },
  delta: { body: '#e8ebef', edge: '#8a929d', band: '#c4cad2', accent: '#f08a1e', lcd: false, text: '#1f242c' },
  generic: { body: '#3b4048', edge: '#14161a', band: '#262a30', accent: '#2f6fe0', lcd: false, text: '#e9ebef' },
  zelio: { body: '#aeb4bc', edge: '#5a626d', band: '#8a929c', accent: '#2ea55b', lcd: true, text: '#1f242c' },
};
const FAMILY: Record<string, keyof typeof LOOK> = {
  plc_fx3u14: 'fx', plc_fx3u24: 'fx', plc_fx3u32: 'fx', plc_s71212: 's7', plc_s71214: 's7', plc_logo8: 'logo',
  plc: 'generic', plc_cp1e20: 'omron', plc_cp1e40: 'omron', plc_dvp14: 'delta', plc_dvp24: 'delta', plc_zelio10: 'zelio', plc_zelio26: 'zelio',
};
const led = (x: number, y: number, on: string, extra: Record<string, unknown> = {}, r = 3): Shape =>
  ({ ...circle(x, y, r, { fill: '#2a3a30', stroke: '#0b0c0e', sw: 0.8, on: { fill: on } }), fade: 180, ...extra }) as Shape;
const flagLed = (x: number, y: number, color: string, flag: string, r = 3.4): Shape[] => [
  circle(x, y, r, { fill: '#2a2e34', stroke: '#0b0c0e', sw: 0.8 }),
  { ...circle(x, y, r, { fill: color, stroke: '#0b0c0e', sw: 0.8 }), flag, fade: 200 } as Shape,
];

function plcArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const L = LOOK[FAMILY[d.type]];
  const ins = d.pins.filter((p) => /^I\d+$/.test(p.id)).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const outs = d.pins.filter((p) => /^Q\d+$/.test(p.id)).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  const out: Shape[] = [
    rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, w, h, { r: 7, fill: L.body, stroke: L.edge, sw: 1.6 }),
    rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
    // khối đầu cực hai bên (tối hơn thân)
    rect(0, 0, 46, h, { r: 6, fill: L.band, stroke: L.edge, sw: 1 }),
    rect(w - 46, 0, 46, h, { r: 6, fill: L.band, stroke: L.edge, sw: 1 }),
    rect(0, 0, w, 6, { r: 3, fill: L.accent, stroke: 'none' }),
  ];
  // khe tản nhiệt phía dưới
  for (let i = 0; i < 6; i++) out.push(rect(58, h - 34 + i * 4.5 - 4, w - 116, 1.8, { r: 0.9, fill: 'rgba(0,0,0,0.35)', stroke: 'none' }));
  // đèn từng ngõ vào (trái) và ra (phải) theo bits mô phỏng; chữ địa chỉ theo hãng
  ins.forEach((p, i) => {
    out.push(led(31, p.pos2d.y, '#4ade80', { btn: i + 1 }));
  });
  outs.forEach((p, j) => {
    out.push(led(w - 31, p.pos2d.y, '#f2c230', { btn: ins.length + j + 1 }));
  });
  // tấm giữa: nhãn mã hàng, đèn trạng thái, công tắc RUN/STOP, cổng truyền thông
  const cx = w / 2;
  out.push(
    rect(54, 14, w - 108, 40, { r: 3, fill: L.lcd ? '#0f2418' : '#1c1f24', stroke: '#0b0c0e', sw: 1 }),
    text(cx, 31, d.name.replace(/^(PLC|Rơ le lập trình) /, '').split(' ').slice(1).join(' ') || d.name, { size: 6.5, weight: 800, fill: L.lcd ? '#9be8a8' : '#e9ebef' }),
    text(cx, 44, 'Mô phỏng', { size: 5, weight: 700, fill: L.lcd ? '#5fae70' : '#8d95a1' }),
    rect(54, 14, w - 108, 40, { r: 3, fill: 'url(#bx-gloss)', stroke: 'none' }),
  );
  const ly = 72;
  const rows: [string, string, string, string][] = [['PWR', '#4ade80', 'pwr', ''], ['RUN', '#4ade80', 'run', ''], ['ERR', '#ff3b30', 'err', '']];
  rows.forEach(([lab, col, flag], i) => {
    out.push(...flagLed(66, ly + i * 15, col, flag), text(75, ly + i * 15 + 2.4, lab, { size: 5.5, weight: 700, fill: L.text, anchor: 'start' }));
  });
  // công tắc RUN/STOP: cần gạt trượt (STOP khi cờ stop)
  out.push(
    rect(cx - 8, ly + 52, 40, 12, { r: 6, fill: '#101114', stroke: '#3a3e46', sw: 1 }),
    { ...rect(cx - 6, ly + 54, 17, 8, { r: 4, fill: '#d7dbe2', stroke: '#6b7380', sw: 0.8 }), move: { off: { dx: 19 }, on: { dx: 0 }, flags: { stop: { dx: 19 }, run: { dx: 0 } }, cx: cx, cy: ly + 58, ms: 200, ease: 'spring' } } as Shape,
    text(cx - 18, ly + 60.5, 'RUN', { size: 4.5, weight: 700, fill: L.text, anchor: 'end' }),
    text(cx + 36, ly + 60.5, 'STOP', { size: 4.5, weight: 700, fill: L.text, anchor: 'start' }),
  );
  if (L.lcd) {
    // bốn phím mũi tên của rơ le lập trình
    [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(([dx, dy]) => out.push(rect(cx + 14 + dx * 10 - 4, ly + 20 + dy * 8 - 3, 8, 6, { r: 1.5, fill: '#6b7380', stroke: '#14161a', sw: 0.7 })));
  } else {
    // cổng truyền thông RJ45 / USB
    out.push(rect(cx + 6, ly + 4, 26, 18, { r: 2, fill: '#15171b', stroke: '#6b7380', sw: 1 }), ...Array.from({ length: 6 }, (_, i) => rect(cx + 9 + i * 3.4, ly + 14, 1.6, 6, { fill: '#e0b040', stroke: 'none' })), text(cx + 19, ly + 33, 'COM', { size: 4.5, weight: 700, fill: L.text }));
  }
  out.push(...terms(d));
  return out;
}

export const PLC_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = Object.fromEntries(Object.keys(FAMILY).map((t) => [t, plcArt]));

/* ---------------------- Mô-đun mở rộng và máy phát xung ---------------------- */

const XT: Record<string, { title: string; sub: string; accent: string }> = {
  plcx_i8: { title: 'EXP DI 8', sub: '8 ngõ vào DC', accent: '#2ea55b' },
  plcx_o8: { title: 'EXP DO 8', sub: '8 ngõ ra rơ le', accent: '#e08a1e' },
  plcx_io16: { title: 'EXP IO 16', sub: '8 vào / 8 ra', accent: '#2f6fe0' },
  plcx_ai4: { title: 'EXP AI 4', sub: '4 ngõ vào analog 0-10 V', accent: '#8b5cf6' },
  plcx_485: { title: 'EXP RS485', sub: 'Modbus RTU', accent: '#0e9f9a' },
};
function plcxArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const X = XT[d.type];
  const cx = w / 2;
  const out: Shape[] = [
    rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, w, h, { r: 7, fill: '#3b4048', stroke: '#14161a', sw: 1.6 }),
    rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
    rect(0, 0, 36, h, { r: 6, fill: '#262a30', stroke: '#14161a', sw: 1 }),
    rect(w - 36, 0, 36, h, { r: 6, fill: '#262a30', stroke: '#14161a', sw: 1 }),
    rect(0, 0, w, 6, { r: 3, fill: X.accent, stroke: 'none' }),
    rect(40, 14, w - 80, 36, { r: 3, fill: '#15171b', stroke: '#0b0c0e', sw: 1 }),
    text(cx, 29, X.title, { size: 7.5, weight: 800, fill: '#e9ebef' }),
    text(cx, 42, X.sub, { size: 4.6, weight: 700, fill: '#8d95a1' }),
    rect(40, 14, w - 80, 36, { r: 3, fill: 'url(#bx-gloss)', stroke: 'none' }),
    // đèn nguồn/chạy: sáng khi mô-đun đã gắn PLC chủ và PLC đang chạy
    led(cx - 16, 62, '#4ade80', {}, 3.2), text(cx - 16, 73, 'RUN', { size: 4.5, weight: 700, fill: '#aeb4bd' }),
  ];
  if (d.type === 'plcx_485') {
    out.push({ ...led(cx + 16, 62, '#f2c230', {}, 3.2), cls: 'blink' } as Shape, text(cx + 16, 73, 'TX/RX', { size: 4.5, weight: 700, fill: '#aeb4bd' }));
  }
  const outs = d.pins.filter((p) => /^Q\d+$/.test(p.id)).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
  outs.forEach((p, j) => out.push({ ...circle(w - 24, p.pos2d.y, 3, { fill: '#3a2f14', stroke: '#0b0c0e', sw: 0.8, on: { fill: '#f2c230' } }), btn: j + 1, fade: 180 } as Shape));
  if (d.type === 'plcx_ai4') {
    d.pins.filter((p) => /^AI\d$/.test(p.id)).forEach((p) => out.push(rect(22, p.pos2d.y - 3, 12, 6, { r: 1.5, fill: '#1c1f24', stroke: '#0b0c0e', sw: 0.6 }), rect(23, p.pos2d.y - 2, 5, 4, { r: 1, fill: '#8b5cf6', stroke: 'none' })));
  }
  for (let i = 0; i < 5; i++) out.push(rect(46, h - 30 + i * 4, w - 92, 1.6, { r: 0.8, fill: 'rgba(0,0,0,0.35)', stroke: 'none' }));
  out.push(...terms(d));
  return out;
}

/** Máy phát xung: sóng vuông trên cửa sổ, đèn nhấp nháy khi đang phát, tần số theo thông số. */
function pulseArt(d: DeviceDef): Shape[] {
  const { w, h } = d.size2d;
  const cx = w / 2;
  const sq = `M18,60 h10 v-14 h10 v14 h10 v-14 h10 v14 h10 v-14 h10 v14 h10`;
  return [
    rect(3, 5, w - 3, h - 3, { r: 7, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    rect(0, 0, w, h, { r: 7, fill: '#2f3a46', stroke: '#11151b', sw: 1.6 }),
    rect(0, 0, w, h, { r: 7, fill: 'url(#bx-gloss)', stroke: 'none' }),
    rect(0, 0, w, 6, { r: 3, fill: '#f2c230', stroke: 'none' }),
    rect(14, 22, w - 28, 50, { r: 3, fill: '#0f1a14', stroke: '#0b0c0e', sw: 1 }),
    { ...path(sq, { fill: 'none', stroke: '#2f5a3e', sw: 1.6 }) },
    { ...path(sq, { fill: 'none', stroke: '#4ade80', sw: 1.8 }), show: 'on', fade: 200 } as Shape,
    text(cx, 82, '1000 Hz', { size: 8, weight: 800, fill: '#e9ebef', bind: { src: 'param', key: 'freq', suf: ' Hz' } }),
    { ...circle(w - 22, 30, 3.4, { fill: '#2a3a30', stroke: '#0b0c0e', sw: 0.8, on: { fill: '#4ade80' } }), cls: 'blink', fade: 150 } as Shape,
    ...terms(d),
  ];
}
Object.assign(PLC_REDRAW, Object.fromEntries(Object.keys(XT).map((t) => [t, plcxArt])), { pulse_gen: pulseArt });
