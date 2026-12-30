import type { DeviceDef, Shape } from '../model/types';
import { circle, line, rect, text } from './shapes';
import { REDRAW } from './protectArt';
import { CONTROL_REDRAW } from './controlArt';

/**
 * Lưỡi tiếp điểm động cho rơ le điện áp, rơ le dòng/bảo vệ động cơ và rơ le an toàn: một khe nhỏ cạnh cụm chân ra,
 * lưỡi nằm ở NC khi nhả và kéo sang NO khi tác động (rơ le an toàn: cặp NO đóng khi rơ le đã sẵn sàng).
 * Vẽ thêm lên hình hiện có; mã chân và vị trí chân giữ nguyên.
 */
const PREV: Record<string, (d: DeviceDef) => Shape[]> = { ...REDRAW, ...CONTROL_REDRAW };
const pin = (d: DeviceDef, id: string) => d.pins.find((p) => p.id === id)?.pos2d;
const HOT = '#ffb02e';
const COLD = '#aeb4bd';

/** Đổi mạch dọc: chân chung (yc) ở trên, NC (yn) giữa, NO (yo) dưới; lưỡi dài ra khi tác động. */
function spdtV(x: number, yc: number, yn: number, yo: number): Shape[] {
  const len = yn - yc - 3;
  return [
    rect(x - 7, yc - 5, 14, yo - yc + 10, { r: 5, fill: '#1c2026', stroke: '#3c424b', sw: 0.8 }),
    circle(x, yn, 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
    circle(x, yo, 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
    { ...line(x, yc, x, yc + len, { stroke: COLD, sw: 2.8, on: { stroke: HOT } }), move: { off: {}, on: { sy: (yo - yc - 3) / len }, cx: x, cy: yc, ms: 130, ease: 'spring' }, fade: 150 } as Shape,
    circle(x, yc, 2.6, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.8 }),
  ];
}
/** Cặp thường mở: lưỡi ngắn ở trên đóng xuống tiếp điểm dưới khi tác động. */
function noV(x: number, y1: number, y2: number): Shape[] {
  return [
    rect(x - 7, y1 - 5, 14, y2 - y1 + 10, { r: 5, fill: '#1c2026', stroke: '#3c424b', sw: 0.8 }),
    circle(x, y2, 2.2, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.6 }),
    { ...line(x, y1, x, y2 - 3, { stroke: COLD, sw: 2.8, on: { stroke: HOT } }), move: { off: { sy: 0.35 }, on: { sy: 1 }, cx: x, cy: y1, ms: 130, ease: 'spring' }, fade: 150 } as Shape,
    circle(x, y1, 2.6, { fill: '#e9ecef', stroke: '#7e8693', sw: 0.8 }),
  ];
}

const dpdt = (d: DeviceDef): Shape[] => {
  const c = pin(d, '11'), n = pin(d, '12'), o = pin(d, '14');
  if (!c || !n || !o) return [];
  const x = c.x - 24;
  return [...spdtV(x, c.y, n.y, o.y), text(x - 11, n.y + 2, 'NC', { size: 4.5, weight: 700, fill: '#4a5260' }), text(x - 11, o.y + 2, 'NO', { size: 4.5, weight: 700, fill: '#4a5260' })];
};
const safety = (d: DeviceDef): Shape[] => {
  const a = pin(d, '13'), b = pin(d, '14'), c = pin(d, '23'), e = pin(d, '24');
  if (!a || !b || !c || !e) return [];
  return [...noV(a.x - 22, a.y, b.y), ...noV(a.x - 22, c.y, e.y)];
};

const EXTRA: Record<string, (d: DeviceDef) => Shape[]> = { relay_volt: dpdt, relay_curr: dpdt, protection: () => [], safety_relay: safety };
export const RELAY_EXTRA_REDRAW: Record<string, (d: DeviceDef) => Shape[]> = Object.fromEntries(
  ['relay_volt', 'relay_curr', 'safety_relay'].map((t) => [t, (d: DeviceDef) => [...(PREV[t] ? PREV[t](d) : d.shapes2d), ...EXTRA[t](d)]]),
);
