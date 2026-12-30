import type { DeviceDef, Move, PinDef, Shape, Side } from '../model/types';
import { circle, line, path, rect, text } from './shapes';
import { G } from './gradients';

/**
 * Bố cục 2D và hình vẽ sáng kiểu thực tế cho họ contactor: cuộn dây A1/A2 ở hàng trên cùng, đầu cực chính 1-3-5 (L) ở hàng
 * kế tiếp, đầu ra 2-4-6 (T) phía dưới, tiếp điểm phụ ở cột bên hoặc khối giữa thân. Chỉ đổi vị trí chân và hình;
 * mã chân và ký hiệu nguyên lý giữ nguyên nên dự án đã lưu vẫn mở được.
 */
interface P {
  x: number;
  y: number;
  side: Side;
  label: string;
}
interface Layout {
  w: number;
  h: number;
  pins: Record<string, P>;
  sub: string;
  style: 'std' | 'blk' | 'mod' | 'mc';
  /** Khung chứa cụm tiếp điểm phụ giữa thân (nếu có). */
  center?: { x: number; y: number; w: number; h: number };
}

const lab = (id: string): string => {
  const n = id.length === 2 ? id : '';
  const noNc: Record<string, string> = { '3': 'NO', '4': 'NO', '1': 'NC', '2': 'NC' };
  return n ? `${id}${noNc[n[1]] ?? ''}` : id;
};
const auxLabel = (id: string): string => {
  if (!/^[1-9][1-4]$/.test(id)) return id;
  const k = id[1];
  return `${id}${k === '3' || k === '4' ? 'NO' : 'NC'}`;
};

function std(type: string, n4: boolean): Layout {
  const w = n4 ? 224 : 180;
  const h = 240;
  const cols = n4 ? [40, 80, 120, 160] : [40, 90, 140];
  const pins: Record<string, P> = {};
  const L = n4 ? ['1', '3', '5', '7'] : ['1', '3', '5'];
  const T = n4 ? ['2', '4', '6', '8'] : ['2', '4', '6'];
  const lbl = n4 ? ['1/L1', '3/L2', '5/L3', '7/L4'] : ['1/L1', '3/L2', '5/L3'];
  const lt = n4 ? ['2/T1', '4/T2', '6/T3', '8/T4'] : ['2/T1', '4/T2', '6/T3'];
  L.forEach((id, i) => (pins[id] = { x: cols[i], y: 62, side: 'top', label: lbl[i] }));
  T.forEach((id, i) => (pins[id] = { x: cols[i], y: h - 62, side: 'bottom', label: lt[i] }));
  const mid = (cols[0] + cols[cols.length - 1]) / 2;
  pins.A1 = { x: mid - 24, y: 16, side: 'top', label: 'A1' };
  pins.A2T = { x: mid + 24, y: 16, side: 'top', label: 'A2' };
  pins.A2 = { x: mid + 24, y: h - 16, side: 'bottom', label: 'A2' };
  const right = w;
  const rc = (ids: string[], ys: number[]) => ids.forEach((id, i) => (pins[id] = { x: right, y: ys[i], side: 'right', label: auxLabel(id) }));
  let sub = '3P';
  let center: Layout['center'];
  const grid = (top: string[], bot: string[], x0: number, x1: number) => {
    const xs = top.map((_, i) => x0 + ((x1 - x0) * (top.length === 1 ? 0.5 : i / (top.length - 1))));
    top.forEach((id, i) => (pins[id] = { x: xs[i], y: 106, side: 'top', label: auxLabel(id) }));
    bot.forEach((id, i) => (pins[id] = { x: xs[i], y: 138, side: 'bottom', label: auxLabel(id) }));
    center = { x: 14, y: 84, w: w - 28 - (pins['13'] || pins['21'] ? 8 : 0), h: 74 };
  };
  switch (type) {
    case 'contactor':
      sub = '3P + 1NO + 1NC';
      rc(['21', '13', '14', '22'], [84, 108, h - 108, h - 84]);
      break;
    case 'contactor_a':
      sub = '3P + 1NO';
      rc(['13', '14'], [100, h - 100]);
      break;
    case 'contactor_b':
      sub = '3P + 1NC';
      rc(['21', '22'], [100, h - 100]);
      break;
    case 'contactor_4p':
      sub = '4P + 1NO';
      rc(['13', '14'], [100, h - 100]);
      break;
    case 'contactor_aux2':
      sub = '3P + AUX 53/61';
      rc(['13', '14'], [100, h - 100]);
      grid(['53', '61'], ['54', '62'], 50, 100);
      break;
    case 'contactor_aux_a':
      sub = '3P + AUX 4 TIẾP ĐIỂM';
      rc(['13', '14'], [100, h - 100]);
      grid(['53', '61', '71', '83'], ['54', '62', '72', '84'], 34, 132);
      break;
    case 'contactor_aux4':
      sub = '3P + AUX 2NO 2NC';
      grid(['13', '23', '31', '41'], ['14', '24', '32', '42'], 34, 142);
      break;
    case 'contactor_4aux':
      sub = '3P + 4 TIẾP ĐIỂM PHỤ';
      grid(['13', '21', '31', '43'], ['14', '22', '32', '44'], 34, 142);
      break;
  }
  return { w, h, pins, sub, style: 'std', center };
}

function blk(): Layout {
  const w = 190, h = 240;
  const pins: Record<string, P> = {
    A1: { x: 62, y: 16, side: 'top', label: 'A1' },
    A2: { x: 128, y: 16, side: 'top', label: 'A2' },
    '1': { x: 45, y: 62, side: 'top', label: '1/L1' },
    '3': { x: 95, y: 62, side: 'top', label: '3/L2' },
    '5': { x: 145, y: 62, side: 'top', label: '5/L3' },
    '2': { x: 45, y: h - 16, side: 'bottom', label: '2/T1' },
    '4': { x: 95, y: h - 16, side: 'bottom', label: '4/T2' },
    '6': { x: 145, y: h - 16, side: 'bottom', label: '6/T3' },
  };
  const ys = [100, 126, 152, 178];
  ['13', '21', '33', '41'].forEach((id, i) => (pins[id] = { x: 0, y: ys[i], side: 'left', label: i % 2 ? 'NC' : 'NO' }));
  ['14', '22', '34', '42'].forEach((id, i) => (pins[id] = { x: w, y: ys[i], side: 'right', label: i % 2 ? 'NC' : 'NO' }));
  return { w, h, pins, sub: '3P + 4 TIẾP ĐIỂM PHỤ', style: 'blk' };
}

/** Contactor dáng thật: cuộn A1 A2 cạnh nhau phía trên, hai khối phụ hai bên (cặp đầu trên + cặp đầu dưới). */
function mc(): Layout {
  const w = 216, h = 250;
  const pins: Record<string, P> = {
    A1: { x: 84, y: 18, side: 'top', label: 'A1' },
    A2: { x: 132, y: 18, side: 'top', label: 'A2' },
    '1': { x: 56, y: 64, side: 'top', label: '1/L1' },
    '3': { x: 108, y: 64, side: 'top', label: '3/L2' },
    '5': { x: 160, y: 64, side: 'top', label: '5/L3' },
    '2': { x: 56, y: h - 18, side: 'bottom', label: '2/T1' },
    '4': { x: 108, y: h - 18, side: 'bottom', label: '4/T2' },
    '6': { x: 160, y: h - 18, side: 'bottom', label: '6/T3' },
  };
  const ys = [88, 114, 172, 198];
  ['13', '21', '22', '14'].forEach((id, i) => (pins[id] = { x: 0, y: ys[i], side: 'left', label: auxLabel(id) }));
  ['43', '31', '32', '44'].forEach((id, i) => (pins[id] = { x: w, y: ys[i], side: 'right', label: auxLabel(id) }));
  return { w, h, pins, sub: '3P + 4 TIẾP ĐIỂM PHỤ (2 KHỐI BÊN)', style: 'mc' };
}

function mod(): Layout {
  const w = 96, h = 170;
  return {
    w, h, sub: 'MODULE 2P', style: 'mod',
    pins: {
      A1: { x: 48, y: 12, side: 'top', label: 'A1' },
      '1': { x: 26, y: 44, side: 'top', label: '1' },
      '3': { x: 70, y: 44, side: 'top', label: '3' },
      '2': { x: 26, y: h - 44, side: 'bottom', label: '2' },
      '4': { x: 70, y: h - 44, side: 'bottom', label: '4' },
      A2: { x: 48, y: h - 12, side: 'bottom', label: 'A2' },
    },
  };
}

const STD = new Set(['contactor', 'contactor_a', 'contactor_b', 'contactor_4p', 'contactor_aux2', 'contactor_aux_a', 'contactor_aux4', 'contactor_4aux']);

export function contactorLayout(type: string): Layout | null {
  if (STD.has(type)) return std(type, type === 'contactor_4p');
  if (type === 'contactor_blk') return blk();
  if (type === 'contactor_mc') return mc();
  if (type === 'contactor_mod') return mod();
  return null;
}
void lab;

const DK = '#1f242c';
const tag = (x: number, y: number, s: string, size = 6.5, fill = DK): Shape => text(x, y, s, { size, weight: 700, fill });

/** Đầu bắt dây thật: vòng báo chức năng (cam: cực chính/cuộn dây, xanh lá: NO, vàng: NC), đầu vít chữ thập thép có bóng. */
function ring(p: P, id: string): Shape[] {
  const nc = /NC$/.test(p.label) || (/^[2-9]?[1-4]$/.test(id) && id.length === 2 && (id[1] === '1' || id[1] === '2'));
  const no = /NO$/.test(p.label) || (id.length === 2 && (id[1] === '3' || id[1] === '4'));
  const c = no ? '#3fae5a' : nc ? '#e0c43a' : '#e07a2e';
  const { x, y } = p;
  return [
    circle(x, y, 11.2, { fill: 'rgba(0,0,0,0.28)', stroke: 'none' }),
    circle(x, y, 10.6, { fill: 'none', stroke: c, sw: 2.2 }),
    circle(x, y, 8.6, { fill: 'url(#bx-cs-screw)', stroke: '#4b525e', sw: 1 }),
    circle(x, y, 6.2, { fill: 'none', stroke: 'rgba(0,0,0,0.22)', sw: 0.8 }),
    path(`M${x - 4.4} ${y - 0.8} H${x + 4.4} M${x - 0.8} ${y - 4.4} V${y + 4.4}`, { fill: 'none', stroke: '#2a2f37', sw: 1.7 }),
    path(`M${x - 6.2} ${y - 3} A6.8 6.8 0 0 1 ${x + 2} ${y - 6.4}`, { fill: 'none', stroke: 'rgba(255,255,255,0.8)', sw: 1.2 }),
  ];
}

/** Hộp đầu cực: hốc lõm, lồng kẹp dây kim loại và miệng luồn dây (hướng ra ngoài thân). */
function cage(p: P, w: number): Shape[] {
  const { x, y, side } = p;
  if (side === 'left' || side === 'right') {
    const dir = side === 'left' ? 1 : -1;
    const x0 = side === 'left' ? x - 6 : x - 22 + 6;
    return [
      rect(x0, y - 13, 28, 26, { r: 4, fill: 'rgba(12,15,20,0.55)', stroke: 'rgba(0,0,0,0.55)', sw: 1 }),
      rect(x0 + 2, y - 11, 24, 22, { r: 3, fill: 'url(#bx-cs-cage)', stroke: '#5b6573', sw: 0.8 }),
      rect(side === 'left' ? x - 9 : x - 1, y - 6, 10, 12, { r: 2, fill: 'url(#bx-cs-dark)', stroke: '#000', sw: 0.8 }),
      rect(x + dir * 14 - 3, y - 9, 6, 18, { r: 2, fill: 'url(#bx-cs-brass)', stroke: '#6b4d12', sw: 0.6 }),
    ].slice(0, 4);
  }
  const up = side === 'top';
  const my = up ? y - 24 : y + 15;
  void w;
  return [
    rect(x - 18, y - 18, 36, 36, { r: 6, fill: 'rgba(10,13,18,0.5)', stroke: 'rgba(0,0,0,0.55)', sw: 1.1 }),
    rect(x - 14.5, y - 14.5, 29, 29, { r: 4, fill: 'url(#bx-cs-cage)', stroke: '#566070', sw: 0.9 }),
    rect(x - 9, my, 18, 9, { r: 2.5, fill: 'url(#bx-cs-dark)', stroke: '#000', sw: 0.9 }),
    rect(x - 7, up ? my + 5 : my + 1, 14, 3, { r: 1, fill: 'url(#bx-cs-brass)', stroke: 'none' }),
    rect(x - 14.5, up ? y + 8 : y - 14.5, 29, 6.5, { r: 3, fill: 'rgba(0,0,0,0.12)', stroke: 'none' }),
  ];
}

/** Kiểu dáng/màu riêng cho từng loại contactor (không dùng logo hay tên hãng, chỉ gợi dáng thật). */
interface Skin {
  shape: 'round' | 'step' | 'chamfer';
  body: string; // thân giữa
  cap: string; // nắp đầu cực trên/dưới
  edge: string; // viền
  stripe?: string; // dải màu ngang trên thân
  win: string; // nền cửa sổ tiếp điểm
  winEdge: string;
  fixed: string; // đầu tiếp điểm cố định
  moving: string; // lưỡi tiếp điểm khi hở
  hot: string; // tiếp điểm khi hút
  panel: string; // nền cụm tiếp điểm phụ giữa thân
  panelEdge: string;
  dark?: boolean; // thân tối: chữ sáng
  screws?: boolean;
  vents?: boolean;
  ribs?: boolean;
  title: string;
}
const SKINS: Record<string, Skin> = {
  // 3P + 1NO + 1NC: thân xám than, nắp xám sáng, cửa sổ khói
  contactor: { shape: 'step', body: '#5d646e', cap: '#c9ced6', edge: '#3c424b', stripe: '#e0a21c', win: '#2e343d', winEdge: '#1b1f25', fixed: '#aab3c0', moving: '#7e8998', hot: '#ffb02e', panel: '#f1f3f6', panelEdge: '#2e343d', dark: true, vents: true, title: 'CONTACTOR' },
  // 3P + 1NO: thân trắng, nắp xanh dương, dải xanh
  contactor_a: { shape: 'round', body: '#f1f3f5', cap: '#a9c4ec', edge: '#3a62a3', stripe: '#2f5fb3', win: '#dce8f7', winEdge: '#7f9fcc', fixed: '#4f5b6d', moving: '#8693a8', hot: '#e08a1e', panel: '#ffffff', panelEdge: '#9db3d6', screws: true, title: 'CONTACTOR' },
  // 3P + 1NC: thân xám nhạt, nắp đen, dải đỏ, cắt góc
  contactor_b: { shape: 'chamfer', body: '#cfd3d9', cap: '#9aa1ab', edge: '#1d2025', stripe: '#d9423a', win: '#e7eaee', winEdge: '#8d95a1', fixed: '#3b414a', moving: '#7a8493', hot: '#d9423a', panel: '#f6f7f9', panelEdge: '#8d95a1', ribs: true, title: 'CONTACTOR' },
  // 3P + AUX 2NO 2NC: thân sáng, khối phụ than đậm
  contactor_aux4: { shape: 'step', body: '#d9dde3', cap: '#bcc3cd', edge: '#6e7682', stripe: '#3b414a', win: '#e9ecf0', winEdge: '#8d95a1', fixed: '#4a5260', moving: '#8793a4', hot: '#e08a1e', panel: '#f6f7f9', panelEdge: '#3b414a', vents: true, title: 'CONTACTOR' },
  // 3P + 4 tiếp điểm phụ: thân kem xanh lá, nắp lục
  contactor_4aux: { shape: 'round', body: '#e4ebe2', cap: '#a5d3b5', edge: '#2f6f48', stripe: '#2f6f48', win: '#e9f2ea', winEdge: '#8fb59c', fixed: '#35523f', moving: '#7f9a88', hot: '#2ea55b', panel: '#f7faf7', panelEdge: '#7fa38c', screws: true, title: 'CONTACTOR' },
  // 3P + AUX 53/61: thân trắng ngà, nắp cam
  contactor_aux2: { shape: 'chamfer', body: '#ece7dc', cap: '#f3c98a', edge: '#a8620a', stripe: '#a8620a', win: '#f4efe4', winEdge: '#b9ad92', fixed: '#6b5a3a', moving: '#a39a86', hot: '#d9423a', panel: '#fbf8f1', panelEdge: '#b9ad92', ribs: true, title: 'CONTACTOR' },
  // 3P + AUX 4 tiếp điểm: thân xanh navy, nắp xám
  contactor_aux_a: { shape: 'step', body: '#34425c', cap: '#b4bccb', edge: '#222c40', stripe: '#6aa7ff', win: '#222c40', winEdge: '#141b29', fixed: '#b4bccb', moving: '#7e8aa3', hot: '#6aa7ff', panel: '#eef2f8', panelEdge: '#222c40', dark: true, screws: true, title: 'CONTACTOR' },
  // 4P: thân xám trung, nắp đen, dải vàng, ốc bắt
  contactor_4p: { shape: 'round', body: '#9aa1ab', cap: '#767d88', edge: '#14161a', stripe: '#f2c230', win: '#c9ced6', winEdge: '#565d68', fixed: '#2e333b', moving: '#6b7380', hot: '#f2c230', panel: '#e9ecf0', panelEdge: '#565d68', screws: true, vents: true, title: 'CONTACTOR 4P' },
  contactor_blk: { shape: 'round', body: '#1d2026', cap: '#b9bec6', edge: '#0f1115', stripe: '#f2c230', win: '#2b2f36', winEdge: '#000', fixed: '#c9ced6', moving: '#7e8998', hot: '#f2c230', panel: '#2b2f36', panelEdge: '#000', dark: true, ribs: true, title: 'AC Contactor' },
  contactor_mod: { shape: 'round', body: '#f4f5f7', cap: '#e1e4e9', edge: '#9aa3ad', stripe: '#e08a1e', win: '#ffffff', winEdge: '#a3abb7', fixed: '#4f5b6d', moving: '#8693a8', hot: '#e08a1e', panel: '#ffffff', panelEdge: '#a3abb7', ribs: true, title: 'Modular AC' },
};
const DEFAULT_SKIN = SKINS.contactor_a;

/** Hình dáng ngoài theo kiểu: bo tròn, bậc vai (nắp hẹp hơn thân) hoặc cắt góc. */
function silhouette(k: Skin, w: number, h: number, TB: number, BB: number): Shape[] {
  const sh = rect(3, 6, w - 3, h - 3, { r: 8, fill: 'rgba(0,0,0,0.22)', stroke: 'none' });
  if (k.shape === 'step') {
    return [
      sh,
      rect(0, TB - 12, w, h - TB - BB + 24, { r: 4, fill: k.body, stroke: k.edge, sw: 1.6 }),
      rect(7, 0, w - 14, TB, { r: 6, fill: k.cap, stroke: k.edge, sw: 1.6 }),
      rect(7, h - BB, w - 14, BB, { r: 6, fill: k.cap, stroke: k.edge, sw: 1.6 }),
      rect(1, TB - 10, w - 2, h - TB - BB + 20, { r: 3, fill: k.body, stroke: 'none' }),
    ];
  }
  if (k.shape === 'chamfer') {
    const c = 16;
    const d = `M${c},0 H${w - c} L${w},${c} V${h - c} L${w - c},${h} H${c} L0,${h - c} V${c} Z`;
    return [
      sh,
      path(d, { fill: k.body, stroke: k.edge, sw: 1.6 }),
      path(`M${c},0 H${w - c} L${w},${c} V${TB} H0 V${c} Z`, { fill: k.cap, stroke: 'none' }),
      path(`M0,${h - BB} H${w} V${h - c} L${w - c},${h} H${c} L0,${h - c} Z`, { fill: k.cap, stroke: 'none' }),
      path(d, { fill: 'none', stroke: k.edge, sw: 1.6 }),
    ];
  }
  return [
    sh,
    rect(0, 0, w, h, { r: 7, fill: k.body, stroke: k.edge, sw: 1.6 }),
    rect(0, 0, w, TB, { r: 7, fill: k.cap, stroke: 'none' }),
    rect(0, h - BB, w, BB, { r: 7, fill: k.cap, stroke: 'none' }),
    rect(0, TB - 8, w, 8, { fill: k.body, stroke: 'none' }),
    rect(0, h - BB, w, 8, { fill: k.body, stroke: 'none' }),
  ];
}


/**
 * Lưỡi tiếp điểm động: vẽ ở tư thế ĐÓNG (từ chốt P tới điểm tiếp xúc Q); quay quanh P khi hở.
 * closedWhen = 'on' (NO: hút thì đóng) hoặc 'off' (NC: hút thì hở).
 */
function bladeAt(P: [number, number], Q: [number, number], closedWhen: 'on' | 'off', cold: string, hot: string, sw = 3, open = 24): Shape[] {
  const swing = Q[0] === P[0] ? -open : (Q[1] > P[1] ? 1 : -1) * open;
  const m: Move = closedWhen === 'on' ? { off: { rot: swing }, on: {}, cx: P[0], cy: P[1], ms: 130, ease: 'spring' } : { off: {}, on: { rot: swing }, cx: P[0], cy: P[1], ms: 130, ease: 'spring' };
  const col = closedWhen === 'on' ? { stroke: cold, on: { stroke: hot } } : { stroke: hot, on: { stroke: cold } };
  return [
    circle(Q[0], Q[1], 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
    { ...line(P[0], P[1], Q[0], Q[1], { sw, ...col }), move: m } as Shape,
    circle(P[0], P[1], 2.4, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
  ];
}

/** Cửa sổ tiếp điểm phụ: mỗi cặp chân NO (n3-n4) hoặc NC (n1-n2) có một lưỡi dao đóng/hở theo trạng thái cuộn dây. */
function auxBlades(d: DeviceDef, lay: Layout, hot: string): Shape[] {
  const out: Shape[] = [];
  const ids = d.pins.map((p) => p.id).filter((id) => /^[1-9][1-4]$/.test(id) && lay.pins[id]);
  const pairs: { a: P; b: P; no: boolean }[] = [];
  for (const id of ids) {
    if (id[1] !== '1' && id[1] !== '3') continue;
    const mate = id[0] + String(Number(id[1]) + 1);
    if (lay.pins[mate] && ids.includes(mate)) pairs.push({ a: lay.pins[id], b: lay.pins[mate], no: id[1] === '3' });
  }
  for (const side of ['left', 'right'] as const) {
    const col = pairs.filter((q) => q.a.side === side && q.b.side === side && q.a.x === q.b.x).sort((p, q) => Math.abs(q.b.y - q.a.y) - Math.abs(p.b.y - p.a.y));
    col.forEach((q, i) => {
      const x = side === 'right' ? lay.w - 6 - i * 8 : 6 + i * 8;
      const y1 = Math.min(q.a.y, q.b.y) + 2, y2 = Math.max(q.a.y, q.b.y) - 2;
      out.push(rect(x - 3.5, y1 - 3, 7, y2 - y1 + 6, { r: 3, fill: '#1c2026', stroke: '#3c424b', sw: 0.8 }), ...bladeAt([x, y1], [x, y2], q.no ? 'on' : 'off', '#aeb4bd', hot, 2.6, 22));
    });
  }
  // contactor vỏ đen: cặp chân phụ nằm ngang hai bên (13-14 cùng hàng); mỗi bên một nửa lưỡi, đóng thẳng hàng, hở thì cùng nhấc lên
  for (const q of pairs.filter((q) => q.a.side === 'left' && q.b.side === 'right' && q.a.y === q.b.y)) {
    const y = q.a.y, hw = lay.w;
    for (const [px, tx] of [[15, 34], [hw - 15, hw - 34]]) {
      out.push(rect(Math.min(px, tx) - 4, y - 5, 27, 10, { r: 4, fill: '#1c2026', stroke: '#3c424b', sw: 0.8 }), ...bladeAt([px, y], [tx, y], q.no ? 'on' : 'off', '#aeb4bd', hot, 2.6, 24));
    }
  }
  const grid = pairs.filter((q) => q.a.side === 'top' && q.b.side === 'bottom' && q.a.x === q.b.x);
  for (const q of grid) {
    out.push(...bladeAt([q.a.x, q.a.y + 3], [q.a.x, q.b.y - 3], q.no ? 'on' : 'off', '#aeb4bd', hot, 3, 28));
  }
  return out;
}

/** Hình của contactor: mỗi loại một kiểu dáng/màu, cửa sổ thấy tiếp điểm hở/nối, đèn ON đổi theo trạng thái. */
function mcArt(d: DeviceDef, lay: Layout): Shape[] {
  const { w, h } = lay;
  const out: Shape[] = [
    rect(3, 6, w - 3, h - 3, { r: 8, fill: 'rgba(0,0,0,0.22)', stroke: 'none' }),
    // hai khối phụ gắn hai bên, mỗi khối có cặp đầu trên và cặp đầu dưới
    rect(0, 72, 40, 140, { r: 5, fill: '#aeb4bd', stroke: '#4a5260', sw: 1.4 }),
    rect(w - 40, 72, 40, 140, { r: 5, fill: '#aeb4bd', stroke: '#4a5260', sw: 1.4 }),
    // thân chính
    rect(30, 0, w - 60, h, { r: 7, fill: '#e3e5e8', stroke: '#8d95a1', sw: 1.6 }),
    // khối cuộn dây nhô cao phía trên
    rect(58, 0, w - 116, 38, { r: 6, fill: '#2b2f36', stroke: '#0a0b0d', sw: 1.4 }),
    rect(1, 1, w - 2, h - 2, { r: 7, fill: G.gloss, stroke: 'none' }),
  ];
  for (const id of ['A1', 'A2', '1', '3', '5', '2', '4', '6']) {
    const q = lay.pins[id];
    out.push(rect(q.x - 16, q.y - 15, 32, 30, { r: 6, fill: 'rgba(25,30,40,0.30)', stroke: 'rgba(25,30,40,0.5)', sw: 1 }));
  }
  // chữ nổi giữa cặp trên và cặp dưới của từng khối phụ
  const lt = ['13NO', '21NC', '22NC', '14NO'], rt = ['43NO', '31NC', '32NC', '44NO'];
  out.push(
    text(20, 148, lt[0] + ' ' + lt[1], { size: 5.2, weight: 800, fill: '#1f242c' }),
    text(20, 160, lt[2] + ' ' + lt[3], { size: 5.2, weight: 800, fill: '#1f242c' }),
    text(w - 20, 148, rt[0] + ' ' + rt[1], { size: 5.2, weight: 800, fill: '#1f242c' }),
    text(w - 20, 160, rt[2] + ' ' + rt[3], { size: 5.2, weight: 800, fill: '#1f242c' }),
  );
  // cửa sổ ba tiếp điểm chính
  const xs = [56, 108, 160];
  out.push(rect(36, 90, w - 72, 46, { r: 4, fill: '#2e343d', stroke: '#1b1f25', sw: 1.2 }));
  for (const x of xs) {
    out.push(
      line(x, 94, x, 106, { stroke: '#c9ced6', sw: 3 }),
      line(x, 120, x, 132, { stroke: '#c9ced6', sw: 3 }),
      ...bladeAt([x, 106], [x, 120], 'on', '#7e8998', '#ffb02e', 4, 26),
    );
  }
  out.push(
    rect(36, 90, w - 72, 46, { r: 4, fill: 'none', stroke: '#3fae5a', sw: 2.4, show: 'on' }),
    rect(48, 150, w - 96, 40, { r: 3, fill: '#f1f3f5', stroke: '#8d95a1', sw: 0.8 }),
    tag(w / 2, 162, 'CONTACTOR', 9, DK),
    tag(w / 2, 172, '3P + 4 TIẾP ĐIỂM PHỤ', 5.4, '#4a5260'),
    text(w / 2, 182, '220 V AC', { size: 5.4, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'coilVoltage' } }),
    { ...circle(w - 50, 52, 3.4, { fill: '#9aa3ad', stroke: '#6b7380', sw: 0.8, on: { fill: '#4ade80' } }), fade: 300 } as Shape,
  );
  out.push(...auxBlades(d, lay, '#ffb02e'));
  for (const p of d.pins) {
    const q = lay.pins[p.id];
    if (q) out.push(...ring(q, p.id));
  }
  return out;
}

export function contactorArt(d: DeviceDef, lay: Layout): Shape[] {
  if (lay.style === 'mc') return mcArt(d, lay);
  const { w, h } = lay;
  const k = SKINS[d.type] ?? DEFAULT_SKIN;
  const mod = lay.style === 'mod';
  const blkS = lay.style === 'blk';
  const TB = mod ? 64 : 82;
  const BB = mod ? 64 : blkS ? 34 : 82;
  const out: Shape[] = silhouette(k, w, h, TB, BB);
  // chiều sâu: lớp bóng khối phủ toàn thân (sáng ở gờ trên, tối dần xuống và ra hai bên), gờ sáng/tối
  out.push(
    rect(1, 1, w - 2, h - 2, { r: 7, fill: 'url(#bx-cs-v)', stroke: 'none' }),
    rect(1, 1, w - 2, h - 2, { r: 7, fill: 'url(#bx-cs-h)', stroke: 'none' }),
    line(10, 2.4, w - 10, 2.4, { stroke: 'rgba(255,255,255,0.75)', sw: 1.2 }),
    line(10, h - 2.4, w - 10, h - 2.4, { stroke: 'rgba(0,0,0,0.4)', sw: 1.2 }),
  );
  // hộp đầu cực: mỗi chân chính và cuộn dây có hốc, lồng kẹp dây và miệng luồn dây
  for (const [id, q] of Object.entries(lay.pins)) {
    if (d.pins.some((x) => x.id === id) && (/^[1-8]$/.test(id) || id === 'A1' || id === 'A2' || id === 'A2T')) out.push(...cage(q, w));
  }
  // rãnh nắp đầu cực trên và dưới (khe thoát nhiệt/khí hồ quang)
  if (!mod) {
    for (let i = 0; i < 5; i++) out.push(rect(w / 2 - 22 + i * 10, TB - 9, 5, 3.2, { r: 1.5, fill: 'rgba(0,0,0,0.38)', stroke: 'none' }));
    if (!blkS) for (let i = 0; i < 5; i++) out.push(rect(w / 2 - 22 + i * 10, h - BB + 6, 5, 3.2, { r: 1.5, fill: 'rgba(0,0,0,0.38)', stroke: 'none' }));
  }
  if (k.stripe && !blkS) out.push(rect(blkS ? 0 : 10, TB - 5, w - 20, 4, { r: 2, fill: k.stripe, stroke: 'none' }));
  if (k.screws) for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) out.push(circle(x, y, 3.4, { fill: '#e9ecf0', stroke: '#7e8693', sw: 0.8 }), line(x - 2, y, x + 2, y, { stroke: '#7e8693', sw: 0.9 }));
  if (k.vents && !blkS && !mod) {
    for (let i = 0; i < 3; i++) out.push(rect(w - 34 + i * 8, TB + 4, 4, 9, { r: 2, fill: k.edge, stroke: 'none' }));
  }
  if (k.ribs) {
    for (let i = 0; i < 4; i++) out.push(line(8 + i * 5, 4, 8 + i * 5, 14, { stroke: k.edge, sw: 0.8 }));
  }
  if (blkS) {
    out.push(
      rect(0, TB, w, h - TB - BB, { fill: k.body, stroke: 'none' }),
      rect(26, 96, w - 52, 70, { r: 4, fill: k.panel, stroke: k.panelEdge, sw: 1 }),
      line(26, 108, w - 26, 108, { stroke: '#4a5260', sw: 1 }),
      text(w / 2, 126, 'AC', { size: 15, weight: 800, fill: '#f4f5f7' }),
      text(w / 2, 146, 'Contactor', { size: 11, weight: 800, fill: '#f4f5f7' }),
      rect(w - 50, 154, 20, 6, { r: 3, fill: '#d9423a', stroke: 'none' }),
    );
  } else if (mod) {
    out.push(
      rect(8, 64, w - 16, h - 128, { r: 3, fill: k.panel, stroke: k.panelEdge, sw: 1 }),
      text(w / 2, 86, 'Modular AC', { size: 8, weight: 800, fill: DK }),
      text(w / 2, 97, 'Contactor', { size: 8, weight: 800, fill: DK }),
      rect(w / 2 - 20, 106, 40, 12, { r: 2, fill: '#dfe3e9', stroke: '#a3abb7', sw: 0.8 }),
      rect(w / 2 - 6, 109, 12, 6, { r: 1, fill: '#e08a1e', stroke: '#8a5208', sw: 0.8, show: 'off' }),
      rect(w / 2 - 6, 109, 12, 6, { r: 1, fill: '#3fae5a', stroke: '#1d6b30', sw: 0.8, show: 'on' }),
    );
  } else if (lay.center) {
    const c = lay.center;
    out.push(
      rect(c.x - 3, c.y - 3, c.w + 6, c.h + 6, { r: 6, fill: k.panelEdge, stroke: 'none' }),
      rect(c.x, c.y, c.w, c.h, { r: 4, fill: k.panel, stroke: 'none' }),
      tag(c.x + c.w / 2, c.y + c.h / 2 + 2, lay.sub.replace('3P + ', ''), 5.5, '#6b7380'),
    );
  } else {
    // cửa sổ: ba cặp tiếp điểm chính, hở khi nhả và nối khi hút
    const xs = lay.w > 200 ? [40, 80, 120, 160] : [40, 90, 140];
    const ww = lay.pins['13'] || lay.pins['21'] ? w - 40 : w - 32;
    out.push(rect(16, 84, ww, 50, { r: 4, fill: k.win, stroke: k.winEdge, sw: 1.2 }));
    for (const x of xs) {
      out.push(
        line(x, 88, x, 100, { stroke: k.fixed, sw: 3 }),
        line(x, 118, x, 130, { stroke: k.fixed, sw: 3 }),
        ...bladeAt([x, 100], [x, 118], 'on', k.moving, k.hot, 4, 26),
        circle(x, 88, 2.4, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
        circle(x, 130, 2.4, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
      );
    }
    out.push(
      rect(16, 84, ww, 50, { r: 4, fill: G.gloss, stroke: 'none' }),
      rect(16, 84, ww, 50, { r: 4, fill: 'none', stroke: '#3fae5a', sw: 2.4, show: 'on' }),
    );
    out.push(
      rect(26, 138, w - 52 - (lay.pins['13'] || lay.pins['21'] ? 6 : 0), 28, { r: 3, fill: '#f8f9fb', stroke: k.winEdge, sw: 0.8 }),
      tag(w / 2 - 3, 147, k.title, 8.5, DK),
      tag(w / 2 - 3, 155, lay.sub, 5.2, '#4a5260'),
      text(w / 2 - 3, 162, '220 V AC', { size: 5.2, weight: 700, fill: '#4a5260', bind: { src: 'param', key: 'coilVoltage' } }),
    );
  }
  out.push({ ...circle(mod ? w - 12 : 14, mod ? 70 : 152, 3.2, { fill: '#9aa3ad', stroke: '#6b7380', sw: 0.8, on: { fill: '#4ade80' } }), fade: 300 } as Shape);
  if (!mod) out.push(...auxBlades(d, lay, k.hot));
  for (const p of d.pins) {
    const q = lay.pins[p.id];
    if (q) out.push(...ring(q, p.id));
  }
  return out;
}

/** Áp bố cục lên định nghĩa thiết bị: đổi kích thước hình, vị trí/nhãn/cạnh chân 2D và hình vẽ. */
export function applyContactorLayout(d: DeviceDef): DeviceDef {
  const lay = contactorLayout(d.type);
  if (!lay) return d;
  const pins: PinDef[] = d.pins.map((p) => {
    const q = lay.pins[p.id];
    return q ? { ...p, pos2d: { x: q.x, y: q.y }, side: q.side, label: q.label } : p;
  });
  const next: DeviceDef = { ...d, size2d: { w: lay.w, h: lay.h }, pins };
  return { ...next, shapes2d: contactorArt(next, lay) };
}
