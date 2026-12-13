import { centerAlong, defineDevice, type PinSpec } from '../build';
import { bot, left, right, top } from '../pins';
import type { DeviceDef, ParamDef, Shape } from '../../model/types';
import { G } from '../gradients';
import { body, terminal } from '../parts2d';
import { GOLD, INK, STEEL, STEEL_DK, changeover, circle, contact, line, rect, text } from '../shapes';

/**
 * Công tắc, ổ cắm, nút nhấn và công tắc hành trình theo thư viện SimuBus.
 * Mọi thiết bị dùng cùng quy ước chân: cặp tiếp điểm nằm thẳng đứng (đầu trên - đầu dưới),
 * nhóm chân căn giữa và cách đều (2D 40–60 px, nguyên lý 40 px).
 */

interface Init {
  type: string;
  name: string;
  en: string;
  prefix: string;
  w: number;
  h: number;
  pitch?: number;
  pins: PinSpec[];
  art: Shape[];
  sch: Shape[];
  schSize?: { w: number; h: number };
  params?: ParamDef[];
  specs: [string, string][];
  desc: string;
  cat?: 'operator' | 'power';
}

const SW = 40; // khoảng cách chân ở ký hiệu nguyên lý

/** Cực đấu dây (vòng đồng) đặt đúng vị trí chân do defineDevice tính. */
function terminals(pins: PinSpec[], w: number, h: number, pitch: number): Shape[] {
  const out: Shape[] = [];
  for (const side of ['top', 'bottom', 'left', 'right'] as const) {
    const ps = pins.filter((p) => p.side === side);
    const along = centerAlong(ps.map((p) => p.slot), side === 'top' || side === 'bottom' ? w : h, pitch);
    ps.forEach((p, i) => {
      const a = along[i];
      const [x, y] = side === 'top' ? [a, 10] : side === 'bottom' ? [a, h - 10] : side === 'left' ? [10, a] : [w - 10, a];
      out.push(...terminal(x, y, 7));
      out.push(text(side === 'left' ? x + 14 : side === 'right' ? x - 14 : x, side === 'top' ? y + 21 : side === 'bottom' ? y - 14 : y + 3, p.label ?? p.id, { size: 7, weight: 700, fill: 'rgba(0,0,0,0.65)' }));
    });
  }
  return out;
}

function make(i: Init): DeviceDef {
  const pitch = i.pitch ?? 40;
  const slots = (side: PinSpec['side']) => i.pins.filter((p) => p.side === side).length;
  const wide = Math.max(slots('top'), slots('bottom'));
  const sch = i.schSize ?? { w: Math.max(120, (wide + 1) * SW), h: 100 };
  return defineDevice({
    type: i.type,
    name: i.name,
    en: i.en,
    category: i.cat ?? 'operator',
    prefix: i.prefix,
    size2d: { w: i.w, h: i.h },
    sizeSch: sch,
    pitch2d: pitch,
    centered: true,
    pins: i.pins,
    shapes2d: [...i.art, ...terminals(i.pins, i.w, i.h, pitch)],
    shapesSch: i.sch,
    params: i.params ?? [],
    specs: i.specs,
    description: i.desc,
  });
}

/** x của ô `k` (trong `n` ô) ở ký hiệu nguyên lý rộng `w`. */
const sx = (k: number, n: number, w = 120) => w / 2 + (k - (n - 1) / 2) * SW;

const linkage = (x1: number, x2: number, y = 51): Shape[] => [
  line(x2, y, x1, y, { dash: '4 3', sw: 1.5, stroke: STEEL }),
];
const handIcon = (x: number, y = 51): Shape[] => [line(x, y - 10, x, y + 10, { sw: 2.5 })];

/* ---------------------------- Công tắc âm tường ---------------------------- */

const plate = (w: number, h: number): Shape[] => [
  ...body(w, h, '#e9d5c8', 7),
  rect(w / 2 - 20, 0, 40, 14, { r: 2, fill: G.metal, stroke: '#7b838d', sw: 1 }),
  rect(w / 2 - 20, h - 14, 40, 14, { r: 2, fill: G.metal, stroke: '#7b838d', sw: 1 }),
];
/** Phím gạt: nghỉ = nghiêng lên, đóng = nghiêng xuống. */
const rocker = (w: number, h: number): Shape[] => [
  rect(w / 2 - 17, 30, 34, h - 60, { r: 4, fill: '#d9bfae', stroke: '#9c8271', sw: 1.2 }),
  rect(w / 2 - 14, 33, 28, (h - 66) / 2, { r: 3, fill: '#f3e6dc', stroke: 'none', show: 'off' }),
  rect(w / 2 - 14, h / 2, 28, (h - 66) / 2, { r: 3, fill: '#f3e6dc', stroke: 'none', show: 'on' }),
];

const sw1 = make({
  type: 'sw1', name: 'Công tắc 1 cực', en: 'switch 1 pole single pole công tắc đèn gạt', prefix: 'S',
  w: 100, h: 150, pins: [top('COM', 1), bot('L1', 1), left('PE', 0)],
  art: [...plate(100, 150), ...rocker(100, 150)],
  sch: [...contact(60, 0, 100, 'NO'), ...handIcon(30), ...linkage(30, 54)],
  specs: [['Tiếp điểm', '1 cực: COM-L1'], ['Chân PE', 'Tiếp địa, không nối vào mạch điện']],
  desc: 'Công tắc 1 cực: gạt phím để đóng hoặc cắt dây pha giữa COM và L1. Khi mô phỏng, bấm vào công tắc để đổi trạng thái.',
});

const sw3 = make({
  type: 'sw3', name: 'Công tắc 3 chiều', en: 'switch 3 way two way công tắc 2 chiều cầu thang', prefix: 'S',
  w: 100, h: 150, pins: [top('COM', 1), bot('L1', 0), bot('L2', 2), left('PE', 0)],
  art: [...plate(100, 150), ...rocker(100, 150)],
  sch: [...changeover(60, 20, 100, 0, 100), ...handIcon(36), ...linkage(36, 54)],
  specs: [['Tiếp điểm', '1 chuyển mạch: COM-L1 (vị trí 1) hoặc COM-L2 (vị trí 2)'], ['Ứng dụng', 'Hai công tắc 3 chiều điều khiển một đèn từ hai nơi']],
  desc: 'Công tắc 3 chiều (còn gọi 2 chiều): COM nối với L1 ở vị trí đầu, gạt phím thì COM nối sang L2. Dùng cặp để bật tắt một đèn từ hai vị trí.',
});

const xover: Shape[] = [
  line(sx(0, 3), 0, sx(0, 3), 100, { show: 'off' }),
  line(sx(2, 3), 0, sx(2, 3), 100, { show: 'off' }),
  line(sx(0, 3), 0, sx(0, 3), 30, { show: 'on' }),
  line(sx(2, 3), 0, sx(2, 3), 30, { show: 'on' }),
  line(sx(0, 3), 30, sx(2, 3), 70, { show: 'on', stroke: GOLD }),
  line(sx(2, 3), 30, sx(0, 3), 70, { show: 'on', stroke: GOLD }),
  line(sx(0, 3), 70, sx(0, 3), 100, { show: 'on' }),
  line(sx(2, 3), 70, sx(2, 3), 100, { show: 'on' }),
];

const swMid = make({
  type: 'sw_mid', name: 'Công tắc trung gian', en: 'intermediate switch 4 way công tắc 4 chiều trung gian', prefix: 'S',
  w: 100, h: 150, pins: [top('L1', 0), top('L2', 2), bot('COM1', 0), bot('COM2', 2), left('PE', 0)],
  art: [...plate(100, 150), ...rocker(100, 150)],
  sch: [...xover, ...handIcon(60), ...linkage(60, 80)],
  specs: [['Tiếp điểm', 'Thẳng: L1-COM1, L2-COM2. Chéo: L1-COM2, L2-COM1'], ['Ứng dụng', 'Đặt giữa hai công tắc 3 chiều để điều khiển đèn từ 3 nơi trở lên']],
  desc: 'Công tắc trung gian đảo chéo hai dây: ở vị trí nghỉ L1-COM1 và L2-COM2 thông thẳng, gạt phím thì đổi thành L1-COM2 và L2-COM1.',
});

const keycard = make({
  type: 'keycard', name: 'Công tắc thẻ từ', en: 'keycard switch hotel công tắc thẻ từ khách sạn', prefix: 'S',
  w: 130, h: 120, pins: [top('L', 0), top('N', 2), bot('L1', 0), bot('N1', 2)],
  art: [
    ...body(130, 120, '#e3b8a6', 8),
    rect(14, 26, 102, 58, { r: 4, fill: '#d29f8c', stroke: '#8c5a49', sw: 1.2 }),
    rect(22, 40, 86, 10, { r: 2, fill: '#6a463b', stroke: 'none' }),
    rect(40, 52, 50, 24, { r: 3, fill: 'none', stroke: 'rgba(255,255,255,0.6)', sw: 1.2, dash: '4 3' }),
    text(65, 69, 'Keycard', { size: 9, weight: 700, fill: '#5b3a2f' }),
    rect(40, 52, 50, 24, { r: 3, fill: 'rgba(242,194,48,0.55)', stroke: GOLD, sw: 1.2, show: 'on' }),
  ],
  sch: [...contact(sx(0, 3), 0, 100, 'NO'), line(sx(2, 3), 0, sx(2, 3), 100), ...handIcon(sx(0, 3) - 30), ...linkage(sx(0, 3) - 30, sx(0, 3) - 6), text(sx(0, 3) - 30, 94, 'THẺ', { size: 8, fill: STEEL })],
  specs: [['Tiếp điểm', 'L-L1 đóng khi có thẻ'], ['Chân N', 'N-N1 luôn thông (cắm thẻ chỉ đóng pha)']],
  desc: 'Công tắc thẻ từ khách sạn: khi cắm thẻ vào, tiếp điểm L-L1 đóng và cấp điện cho phòng; rút thẻ thì cắt. Bấm vào công tắc khi mô phỏng để cắm hoặc rút thẻ.',
});

/* ---------------------------- Ổ cắm ---------------------------- */

const outlet = (w: number, h: number, gfci: boolean): Shape[] => [
  ...plate(w, h),
  rect(w / 2 - 22, 28, 44, h - 56, { r: 5, fill: '#f6ece4', stroke: '#9c8271', sw: 1.2 }),
  ...[0, 1].flatMap((k) => {
    const y = 44 + k * ((h - 56) / 2) - (k ? 2 : 0);
    return [
      rect(w / 2 - 10, y, 4, 12, { r: 1, fill: '#2b2f36', stroke: 'none' }),
      rect(w / 2 + 6, y, 4, 12, { r: 1, fill: '#2b2f36', stroke: 'none' }),
      circle(w / 2, y + 20, 2.4, { fill: '#2b2f36', stroke: 'none' }),
    ];
  }),
  ...(gfci
    ? [
        rect(w / 2 - 16, 33, 14, 7, { r: 1.5, fill: '#2c3e8f', stroke: 'none' }),
        rect(w / 2 + 2, 33, 14, 7, { r: 1.5, fill: '#c0392b', stroke: 'none' }),
        text(w / 2 - 9, 39, 'TEST', { size: 4.5, fill: '#fff' }),
        text(w / 2 + 9, 39, 'RESET', { size: 4.5, fill: '#fff' }),
        circle(w - 24, 36, 4, { fill: '#2fb45c', stroke: '#145a2d', sw: 1, show: 'off' }),
        circle(w - 24, 36, 4, { fill: '#e5382e', stroke: '#7a1410', sw: 1, show: 'on' }),
      ]
    : [
        // Đèn báo có điện ở ổ cắm thường
        circle(w - 24, 36, 4, { fill: '#2b2e34', stroke: '#111', sw: 1 }),
        circle(w - 24, 36, 4, { fill: '#4ade80', stroke: '#145a2d', sw: 1, show: 'on' }),
      ]),
];
const outletSch = (gfci: boolean): Shape[] => [
  rect(30, 6, 60, 88, { r: 3, fill: '#ffffff', stroke: INK, sw: 2 }),
  line(0, 20, 30, 20), line(0, 60, 30, 60),
  line(90, 20, 120, 20, { show: 'off' }), line(90, 60, 120, 60, { show: 'off' }),
  ...(gfci
    ? [
        line(90, 20, 100, 20, { show: 'on' }), line(90, 60, 100, 60, { show: 'on' }),
        line(100, 20, 108, 14, { show: 'on', stroke: '#ef4d4d' }), line(100, 60, 108, 54, { show: 'on', stroke: '#ef4d4d' }),
      ]
    : []),
  path2(45, 80),
  text(60, 36, gfci ? 'GFCI' : 'Ổ', { size: 10, weight: 700 }),
  text(60, 52, gfci ? 'RCD' : 'cắm', { size: 9, fill: STEEL }),
];
function path2(x: number, y: number): Shape {
  return line(x, y, x + 30, y, { sw: 1.5, stroke: STEEL });
}

const OUTLET_PINS: PinSpec[] = [left('L', 0), left('N', 1), right('L2', 0, 'L'), right('N2', 1, 'N'), bot('PE', 1)];
const socket1 = make({
  type: 'socket1', name: 'Ổ cắm', en: 'socket outlet power socket ổ cắm điện', prefix: 'XS',
  w: 100, h: 150, pins: OUTLET_PINS, art: outlet(100, 150, false), sch: outletSch(false),
  schSize: { w: 120, h: 100 },
  specs: [['Chân vào', 'L, N (đầu cấp điện)'], ['Chân ra', 'L, N phía lỗ cắm; nối tải vào đây'], ['Tiếp địa', 'PE']],
  desc: 'Ổ cắm đôi: điện vào ở L, N bên trái và có ở hai chân L, N bên phải (phía lỗ cắm) để nối tải. PE là tiếp địa.',
});

const socketGfci = make({
  type: 'socket_gfci', name: 'Ổ cắm GFCI/AFCI', en: 'gfci afci rcd socket ổ cắm chống giật chống rò', prefix: 'XS',
  w: 100, h: 150, pins: OUTLET_PINS, art: outlet(100, 150, true), sch: outletSch(true),
  schSize: { w: 120, h: 100 },
  specs: [['Nút TEST', 'Bấm khi mô phỏng: ổ cắt điện phía lỗ cắm'], ['Nút RESET', 'Bấm lại: đóng điện trở lại'], ['Giới hạn', 'Chưa mô phỏng dòng rò thật; chỉ thao tác TEST/RESET bằng tay']],
  desc: 'Ổ cắm chống giật. Phím TEST/RESET được mô phỏng bằng tay: bấm vào ổ khi chạy để cắt (TEST) hoặc đóng lại (RESET) điện phía lỗ cắm. Chưa tính dòng rò thực.',
});

/* ---------------------------- Nút nhấn 2 tiếp điểm ---------------------------- */

const PB_PINS: PinSpec[] = [top('11', 0), bot('12', 0), top('23', 1), bot('24', 1)];
const pbFace = (grad: string, caption: string, w = 100, h = 130): Shape[] => [
  rect(0, 0, w, h, { r: 8, fill: G.black, stroke: '#050607', sw: 1.6 }),
  rect(4, 4, w - 8, h - 8, { r: 6, fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
  circle(w / 2, 50, 31, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
  circle(w / 2, 50, 26, { fill: '#17191c' }),
  circle(w / 2, 50, 22, { fill: grad, stroke: 'rgba(0,0,0,0.45)', sw: 1.2, on: { fill: '#555' } }),
  circle(w / 2 - 7, 41, 6, { fill: 'rgba(255,255,255,0.35)', show: 'off' }),
  text(w / 2, 100, caption, { size: 9, weight: 700, fill: 'rgba(255,255,255,0.6)' }),
];
const pbSch = (momentary: boolean): Shape[] => [
  ...contact(sx(0, 2), 0, 100, 'NC'),
  ...contact(sx(1, 2), 0, 100, 'NO'),
  ...linkage(sx(0, 2) - 8, sx(1, 2) - 8),
  ...(momentary ? [] : [line(sx(0, 2) - 8, 44, sx(1, 2) - 8, 44, { sw: 1.5, stroke: STEEL, dash: '2 2' }), text(60, 96, 'tự giữ', { size: 8, fill: STEEL })]),
  line(sx(0, 2) - 8, 41, sx(0, 2) - 8, 61, { sw: 2.5 }),
];
function pushPair(type: string, name: string, en: string, grad: string, momentary: boolean): DeviceDef {
  return make({
    type, name, en, prefix: 'SB', w: 100, h: 130, pitch: 50, pins: PB_PINS,
    art: pbFace(grad, momentary ? 'Momentary' : 'Latching'), sch: pbSch(momentary),
    specs: [['Tiếp điểm', '1 NC (11-12) + 1 NO (23-24)'], ['Kiểu', momentary ? 'Nhấn nhả, tự phục hồi' : 'Nhấn giữ khoá, nhấn lần nữa để nhả']],
    desc: momentary
      ? 'Nút nhấn tự phục hồi có 2 tiếp điểm: khi nhấn, 11-12 (thường đóng) mở ra và 23-24 (thường mở) đóng lại; thả tay thì lò xo trả về.'
      : 'Nút nhấn tự giữ (khoá cơ): bấm một lần thì giữ nguyên trạng thái nhấn (11-12 mở, 23-24 đóng), bấm lần nữa mới nhả.',
  });
}
const pbMomG = pushPair('pb_mom_g', 'Nút nhấn tự phục hồi (xanh)', 'push button momentary green nút nhấn nhả xanh', G.green, true);
const pbMomR = pushPair('pb_mom_r', 'Nút nhấn tự phục hồi (đỏ)', 'push button momentary red nút nhấn nhả đỏ', G.red, true);
const pbLatG = pushPair('pb_lat_g', 'Nút nhấn tự giữ (xanh)', 'push button latching green nút nhấn tự giữ xanh', G.green, false);
const pbLatR = pushPair('pb_lat_r', 'Nút nhấn tự giữ (đỏ)', 'push button latching red nút nhấn tự giữ đỏ', G.red, false);

/* ---------------------------- Hộp nút nhấn ---------------------------- */

function pbBox(n: 2 | 3): DeviceDef {
  const w = n === 2 ? 130 : 190;
  const grads = n === 2 ? [G.green, G.red] : [G.green, G.blue, G.red];
  const nc = n === 2 ? [false, true] : [false, false, true];
  const ids = n === 2 ? [['13', '14'], ['21', '22']] : [['13', '14'], ['33', '34'], ['21', '22']];
  const pins: PinSpec[] = [
    ...ids.map((p, k) => top(p[0], k)),
    ...ids.map((p, k) => bot(p[1], k)),
  ];
  const cx = (k: number) => w / 2 + (k - (n - 1) / 2) * 60;
  const bits = (k: number) => ({ btn: k + 1 } as const);
  return make({
    type: n === 2 ? 'pb_box2' : 'pb_box3',
    name: n === 2 ? 'Hộp nút nhấn 2 nút' : 'Hộp nút nhấn 3 nút',
    en: `push button box ${n} buttons hộp nút nhấn start stop`,
    prefix: 'SB', w, h: 140, pitch: 60, pins,
    art: [
      rect(0, 0, w, 140, { r: 8, fill: G.black, stroke: '#050607', sw: 1.6 }),
      rect(4, 4, w - 8, 132, { r: 6, fill: 'none', stroke: 'rgba(255,255,255,0.1)', sw: 1 }),
      ...grads.flatMap((g, k): Shape[] => [
        circle(cx(k), 70, 24, { fill: G.metal, stroke: '#6b7280', sw: 1.2 }),
        circle(cx(k), 70, 20, { fill: '#17191c' }),
        { ...circle(cx(k), 70, 17, { fill: g, stroke: 'rgba(0,0,0,0.45)', sw: 1.2 }), ...bits(k) } as Shape,
        circle(cx(k) - 5, 63, 4.5, { fill: 'rgba(255,255,255,0.35)' }),
        text(cx(k), 108, nc[k] ? 'NC' : 'NO', { size: 8, weight: 700, fill: 'rgba(255,255,255,0.55)' }),
      ]),
    ],
    sch: ids.flatMap((_, k): Shape[] => [
      ...contact(sx(k, n), 0, 100, nc[k] ? 'NC' : 'NO').map((s) => ({ ...s, btn: k + 1 }) as Shape),
      line(sx(k, n) - 8, 41, sx(k, n) - 8, 61, { sw: 2.5 }),
      line(sx(k, n) - 8, 51, sx(k, n) - 2, 51, { sw: 1.5, stroke: STEEL, dash: '3 2' }),
    ]),
    specs: [['Số nút', String(n)], ['Tiếp điểm', ids.map((p, k) => `${p.join('-')} ${nc[k] ? 'NC' : 'NO'}`).join(', ')], ['Kiểu', 'Mỗi nút nhấn nhả tự phục hồi, thao tác riêng từng nút']],
    desc: `Hộp nút nhấn ${n} nút bố trí cạnh nhau, mỗi nút có tiếp điểm riêng. Khi mô phỏng, bấm đúng vào từng nút tròn để thao tác nút đó.`,
  });
}
const pbBox2 = pbBox(2);
const pbBox3 = pbBox(3);

/* ---------------------------- Công tắc hành trình, công tắc chân ---------------------------- */

const LIM_PINS: PinSpec[] = [top('21', 0, 'NC'), bot('22', 0, 'NC'), top('13', 1, 'NO'), bot('14', 1, 'NO')];
function limit2(type: string, name: string, en: string, momentary: boolean): DeviceDef {
  return make({
    type, name, en, prefix: 'SQ', w: 100, h: 150, pitch: 50, pins: LIM_PINS,
    art: [
      rect(40, 0, 20, 16, { r: 2, fill: G.metal, stroke: '#6b7280', sw: 1 }),
      rect(36, 14, 4, 10, { r: 1, fill: '#9aa3ad', stroke: 'none' }),
      circle(38, 6, 6, { fill: G.metal, stroke: '#6b7280', sw: 1 }),
      rect(6, 22, 88, 106, { r: 7, fill: '#2f5f9e', stroke: '#17346f', sw: 1.6 }),
      rect(6, 22, 88, 106, { r: 7, fill: G.gloss, stroke: 'none' }),
      text(50, 76, momentary ? 'Momentary' : 'Latching', { size: 9, weight: 700, fill: 'rgba(255,255,255,0.85)' }),
      rect(30, 128, 40, 22, { r: 3, fill: G.metal, stroke: '#6b7280', sw: 1 }),
      line(38, 24, 38, 8, { sw: 3, stroke: '#9aa3ad', show: 'off' }),
      line(38, 24, 58, 14, { sw: 3, stroke: GOLD, show: 'on' }),
    ],
    sch: [
      ...contact(sx(0, 2), 0, 100, 'NC'),
      ...contact(sx(1, 2), 0, 100, 'NO'),
      ...linkage(sx(0, 2) - 8, sx(1, 2) - 8),
      ...(momentary ? [] : [text(60, 96, 'tự giữ', { size: 8, fill: STEEL })]),
      path2(sx(0, 2) - 8, 40),
    ],
    specs: [['Tiếp điểm', '1 NC (21-22) + 1 NO (13-14)'], ['Kiểu', momentary ? 'Cần gạt tự phục hồi' : 'Cần gạt tự giữ, gạt ngược lại mới nhả']],
    desc: momentary
      ? 'Công tắc hành trình cần gạt tự phục hồi: khi vật tác động vào cần, 21-22 mở và 13-14 đóng; vật rời đi thì lò xo trả về.'
      : 'Công tắc hành trình cần gạt tự giữ: tác động một lần thì giữ nguyên trạng thái cho đến khi có tác động ngược lại (bấm lần nữa khi mô phỏng).',
  });
}
const limLatch = limit2('lim_latch', 'C.tắc hành trình (tự giữ)', 'limit switch latching công tắc hành trình tự giữ', false);
const limMom = limit2('lim_mom', 'C.tắc hành trình (tự phục hồi)', 'limit switch momentary công tắc hành trình tự phục hồi', true);

function foot(type: string, nc: boolean): DeviceDef {
  return make({
    type, name: nc ? 'Công tắc chân (NC)' : 'Công tắc chân (NO)', en: `foot switch pedal công tắc chân đạp ${nc ? 'nc' : 'no'}`,
    prefix: 'SF', w: 150, h: 130, pitch: 60, pins: [top('1', 0), bot('2', 0)],
    art: [
      ...body(150, 130, '#c5ccd6', 14),
      rect(30, 24, 100, 78, { r: 10, fill: '#b4bcc8', stroke: '#6b7280', sw: 1.4 }),
      ...[0, 1, 2, 3, 4].map((k) => line(40 + k * 18, 32, 40 + k * 18, 94, { sw: 6, stroke: 'rgba(255,255,255,0.35)' })),
      text(80, 70, `Foot Switch (${nc ? 'NC' : 'NO'})`, { size: 9, weight: 700, fill: '#2b3039' }),
      rect(30, 24, 100, 78, { r: 10, fill: 'rgba(0,0,0,0.18)', stroke: 'none', show: 'on' }),
    ],
    sch: [...contact(60, 0, 100, nc ? 'NC' : 'NO'), line(30, 82, 54, 60, { sw: 2.5, stroke: STEEL }), line(22, 82, 38, 82, { sw: 3 })],
    specs: [['Tiếp điểm', nc ? '1 NC (1-2)' : '1 NO (1-2)'], ['Kiểu', 'Đạp giữ, nhả chân tự trả về']],
    desc: nc
      ? 'Công tắc chân thường đóng: khi đạp, tiếp điểm 1-2 mở ra; nhả chân thì đóng lại.'
      : 'Công tắc chân thường mở: khi đạp, tiếp điểm 1-2 đóng lại; nhả chân thì mở ra.',
  });
}
const footNo = foot('foot_no', false);
const footNc = foot('foot_nc', true);

/* ---------------------------- Công tắc thuận nghịch, hẹn giờ ---------------------------- */

const revsw = make({
  type: 'revsw', name: 'Công tắc thuận nghịch', en: 'forward reverse switch drum công tắc đảo chiều thuận nghịch', prefix: 'SA',
  w: 190, h: 140, pitch: 50, pins: [top('L1', 0), top('L2', 1), top('L3', 2), bot('T1', 0), bot('T2', 1), bot('T3', 2)],
  art: [
    rect(0, 0, 190, 140, { r: 6, fill: '#2f5f9e', stroke: '#17346f', sw: 1.6 }),
    rect(14, 30, 162, 80, { r: 4, fill: G.black, stroke: '#050607', sw: 1.2 }),
    text(95, 66, 'Forward-Reverse Switch', { size: 9, weight: 700, fill: '#e8ecf2' }),
    text(95, 86, 'THUẬN', { size: 9, weight: 700, fill: '#7be3a0', show: 'off' }),
    text(95, 86, 'NGHỊCH', { size: 9, weight: 700, fill: '#ff9a8f', show: 'on' }),
    rect(164, 56, 26, 14, { r: 5, fill: '#15181d', stroke: '#050607', sw: 1 }),
  ],
  sch: [
    line(sx(0, 3), 0, sx(0, 3), 100),
    line(sx(1, 3), 0, sx(1, 3), 100, { show: 'off' }),
    line(sx(2, 3), 0, sx(2, 3), 100, { show: 'off' }),
    line(sx(1, 3), 0, sx(1, 3), 30, { show: 'on' }), line(sx(2, 3), 0, sx(2, 3), 30, { show: 'on' }),
    line(sx(1, 3), 30, sx(2, 3), 70, { show: 'on', stroke: GOLD }), line(sx(2, 3), 30, sx(1, 3), 70, { show: 'on', stroke: GOLD }),
    line(sx(1, 3), 70, sx(1, 3), 100, { show: 'on' }), line(sx(2, 3), 70, sx(2, 3), 100, { show: 'on' }),
    line(sx(0, 3) - 12, 50, sx(2, 3) + 12, 50, { sw: 1.5, stroke: STEEL, dash: '4 3' }),
    text(60, 94, 'F ⇄ R', { size: 9, fill: STEEL }),
  ],
  params: [{ key: 'initial', label: 'Vị trí ban đầu', kind: 'select', default: 'Thuận', options: ['Thuận', 'Nghịch'] }],
  specs: [['Thuận', 'L1-T1, L2-T2, L3-T3'], ['Nghịch', 'L1-T1, L2-T3, L3-T2 (đảo hai pha)'], ['Giới hạn', 'Chỉ có hai vị trí thuận/nghịch, chưa có vị trí 0 giữa']],
  desc: 'Công tắc đảo chiều dạng cam: ở vị trí thuận nối thẳng L→T; ở vị trí nghịch đảo hai pha L2, L3 để động cơ 3 pha quay ngược. Bấm vào công tắc khi mô phỏng để đổi.',
});

const timeSwitch = make({
  type: 'timeswitch', name: 'Công tắc hẹn giờ', en: 'time switch timer clock công tắc hẹn giờ lập trình', prefix: 'KT',
  w: 140, h: 170, pitch: 40, pins: [bot('L', 0), bot('N', 1), bot('N1', 2), bot('L1', 3)],
  art: [
    ...body(140, 170, '#c5ccd6', 8),
    text(70, 28, 'Time Switch', { size: 11, weight: 700, fill: '#1b2333' }),
    rect(22, 38, 96, 34, { r: 3, fill: '#3b4a45', stroke: '#1b2333', sw: 1 }),
    text(70, 61, 'ON', { size: 16, weight: 700, fill: '#7be3a0', show: 'on' }),
    text(70, 61, 'OFF', { size: 16, weight: 700, fill: '#8aa097', show: 'off' }),
    circle(124, 46, 4, { fill: '#e5382e', stroke: '#7a1410', sw: 1 }),
    ...[0, 1, 2, 3].map((k) => rect(22 + k * 25, 84, 20, 12, { r: 6, fill: '#6b7280', stroke: '#4b5563', sw: 1 })),
  ],
  sch: [
    rect(10, 8, 100, 84, { r: 3, fill: '#ffffff', stroke: INK, sw: 2 }),
    circle(60, 36, 14, { fill: 'none', stroke: INK, sw: 1.8 }),
    line(60, 36, 60, 26, { sw: 1.8 }), line(60, 36, 68, 40, { sw: 1.8 }),
    text(60, 72, 'KT', { size: 12, weight: 700 }),
    text(60, 87, 'L→L1 theo giờ', { size: 8, fill: STEEL }),
    line(sx(0, 4), 92, sx(0, 4), 100), line(sx(3, 4), 92, sx(3, 4), 100),
  ],
  schSize: { w: 160, h: 100 },
  params: [
    { key: 'period', label: 'Chu kỳ lặp', kind: 'number', default: 20, unit: 's', min: 1 },
    { key: 'on', label: 'Thời gian đóng trong mỗi chu kỳ', kind: 'number', default: 10, unit: 's', min: 0 },
  ],
  specs: [['Tiếp điểm', 'L-L1 đóng theo chu kỳ, N-N1 luôn thông'], ['Giới hạn', 'Dùng đồng hồ mô phỏng (giây), không phải giờ thực trong ngày']],
  desc: 'Công tắc hẹn giờ: đóng tiếp điểm L-L1 trong khoảng "Thời gian đóng" đầu mỗi chu kỳ rồi tự cắt, lặp lại theo đồng hồ mô phỏng. N-N1 luôn thông.',
});

export const switchDevices: DeviceDef[] = [
  sw1, sw3, swMid, keycard, socket1, socketGfci,
  pbMomG, pbMomR, pbLatG, pbLatR, pbBox2, pbBox3,
  limLatch, limMom, footNo, footNc, revsw, timeSwitch,
];
void STEEL_DK;
