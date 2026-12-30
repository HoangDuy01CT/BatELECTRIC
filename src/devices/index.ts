import { loadDevices } from './definitions/loads';
import { OVERLAY, artBox } from './art2d';
import { rect, text } from './shapes';
import type { CategoryDef, CategoryId, DeviceDef } from '../model/types';
import { automationDevices } from './definitions/automation';
import { catalogDevices } from './definitions/catalog';
import { controlDevices } from './definitions/control';
import { electronicDevices } from './definitions/electronic';
import { operatorDevices } from './definitions/operator';
import { REDRAW } from './protectArt';
import { CONTROL_REDRAW } from './controlArt';
import { ROTARY_REDRAW } from './rotaryArt';
import { OPERATOR_REDRAW } from './operatorArt';
import { LOAD_REDRAW } from './loadArt';
import { SWITCH_REDRAW } from './switchArt';
import { PLC_REDRAW } from './plcArt';
import { RELAY_EXTRA_REDRAW } from './relayExtra';
import { DRIVE_REDRAW } from './driveArt';
import { SENSOR_REDRAW } from './sensorArt';
import { POWER_REDRAW } from './powerArt';
import { METER_REDRAW } from './meterArt';
import { ELECTRONIC_REDRAW } from './electronicArt';
import { CONNECT_REDRAW, applyHmiLayout } from './connectArt';
import { BREAKER_REDRAW } from './breakerArt';
import { applyContactorLayout } from './contactorLayout';
import { applyRelayLayout } from './relayLayout';
import { kindOf } from './variants';
import { contactorSeriesOptions } from './contactorSeries';
import type { ParamDef } from '../model/types';
const ALL_REDRAW = { ...REDRAW, ...CONTROL_REDRAW, ...BREAKER_REDRAW, ...ROTARY_REDRAW, ...OPERATOR_REDRAW, ...LOAD_REDRAW, ...SWITCH_REDRAW, ...PLC_REDRAW, ...RELAY_EXTRA_REDRAW, ...DRIVE_REDRAW, ...SENSOR_REDRAW, ...POWER_REDRAW, ...METER_REDRAW, ...ELECTRONIC_REDRAW, ...CONNECT_REDRAW };
import { protect2Devices } from './definitions/protect2';
import { powerDevices } from './definitions/power';
import { switchingDevices } from './definitions/switching';
import { switchDevices } from './definitions/switches';

/** Thêm một thiết bị mới chỉ cần khai báo trong thư mục definitions và đưa vào danh sách này. */
/** Thiết bị khai báo từ đầu mang nhóm cũ; chuyển sang 11 nhóm thư viện mà không đổi `type` (dự án đã lưu vẫn mở được). */
const GROUP_OF: Record<string, CategoryId> = {
  plc: 'protect', plc_fx3u14: 'protect', plc_fx3u24: 'protect', plc_fx3u32: 'protect', plc_s71212: 'protect', plc_s71214: 'protect', plc_logo8: 'protect',
  plc_cp1e20: 'protect', plc_cp1e40: 'protect', plc_dvp14: 'protect', plc_dvp24: 'protect', plc_zelio10: 'protect', plc_zelio26: 'protect', plcx_i8: 'protect', plcx_o8: 'protect', plcx_io16: 'protect', plcx_ai4: 'protect', plcx_485: 'protect', pulse_gen: 'protect', contactor: 'protect', relay: 'protect', thermal: 'protect', timer: 'protect', protection: 'protect',
  mcb: 'protect', mccb: 'protect', acb: 'protect', fuse: 'protect',
  pb_start: 'operator', pb_stop: 'operator', selector: 'operator', limit: 'operator', lamp: 'load',
  motor1: 'load', motor3: 'load', vfd: 'drive',
  proximity: 'sensor', photo: 'sensor', temperature: 'sensor',
  source_ac1: 'power', source_ac3: 'power', source_dc: 'power', psu: 'power', transformer: 'power', rectifier: 'power', controller: 'power',
};

const BASE_DEVICES: DeviceDef[] = [
  ...switchingDevices,
  ...protect2Devices,
  ...controlDevices,
  ...operatorDevices,
  ...powerDevices,
  ...electronicDevices,
  ...automationDevices,
].map((d) => ({ ...d, category: GROUP_OF[d.type] ?? d.category })).concat(catalogDevices, loadDevices, switchDevices);

/** Phủ mặt nạ kiểu SimuBus cho các thiết bị khai báo riêng; giữ nguyên chân đấu nối và ký hiệu nguyên lý. */
const OVERLAID: DeviceDef[] = BASE_DEVICES.map((d) => {
  const o = OVERLAY[d.type];
  if (!o) return d;
  const { w, h } = d.size2d;
  const lines = d.name.length > 17 ? 2 : 1;
  const has = (side: string) => d.pins.some((p) => (side === 'left' ? p.pos2d.x < 16 : side === 'right' ? p.pos2d.x > w - 16 : side === 'top' ? p.pos2d.y < 16 : p.pos2d.y > h - 16));
  const il = has('left') ? 20 : 6, ir = has('right') ? 20 : 6, it = has('top') ? 20 : 6, ib = has('bottom') ? 20 : 6;
  const narrow = w < 110;
  return {
    ...d,
    shapes2d: [
      ...d.shapes2d,
      rect(il, it, w - il - ir, h - it - ib, { r: 5, fill: '#dfe3e9', stroke: '#9aa3ad', sw: 1 }),
      rect(il, it, w - il - ir, h - it - ib, { r: 5, fill: 'url(#bx-gloss)', stroke: 'none' }),
      ...o.art(artBox(w, h)),
      ...(narrow ? [] : lines === 1
        ? [text(w / 2, h - 26, d.name, { size: 9.5, weight: 700, fill: '#2b3039' })]
        : [text(w / 2, h - 34, d.name.slice(0, d.name.lastIndexOf(' ', 17)), { size: 9.5, weight: 700, fill: '#2b3039' }), text(w / 2, h - 23, d.name.slice(d.name.lastIndexOf(' ', 17) + 1), { size: 9.5, weight: 700, fill: '#2b3039' })]),
    ],
  };
});

/** Hình vẽ riêng cho nhóm bảo vệ thay hoàn toàn hình chung (giữ nguyên chân, vị trí chân và ký hiệu nguyên lý). */
/** Thông số "đời thực" cho nhóm điều khiển: tuổi thọ tiếp điểm, lõi từ kẹt, sai số timer, lọc ngõ vào PLC... */
function withRealism(d: DeviceDef): DeviceDef {
  const k = kindOf(d.type);
  const extra: ParamDef[] = [];
  const has = (key: string) => d.params.some((p) => p.key === key);
  const add = (p: ParamDef) => {
    if (!has(p.key)) extra.push(p);
  };
  if (k === 'contactor' || k === 'relay') {
    if (k === 'contactor') add({ key: 'series', label: 'Mã hàng', kind: 'select', options: contactorSeriesOptions(), default: 'Tuỳ chọn' });
    add({ key: 'life', label: 'Tuổi thọ điện (lần đóng cắt)', kind: 'number', default: k === 'contactor' ? 1000000 : 100000, min: 1 });
    add({ key: 'ops', label: 'Số lần đã đóng cắt (thiết bị cũ)', kind: 'number', default: 0, min: 0 });
    add({ key: 'armature', label: 'Lõi từ', kind: 'select', options: ['Bình thường', 'Kẹt (không hút)'], default: 'Bình thường' });
  } else if (k === 'timer') {
    add({ key: 'tol', label: 'Sai số thời gian', kind: 'number', default: 0, unit: '%' });
  } else if (d.type === 'pb_start' || d.type === 'pb_stop') {
    add({ key: 'life', label: 'Tuổi thọ tiếp điểm (lần nhấn)', kind: 'number', default: 1000000, min: 1 });
    add({ key: 'ops', label: 'Số lần đã nhấn (thiết bị cũ)', kind: 'number', default: 0, min: 0 });
  } else if (k === 'plc') {
    add({ key: 'filter', label: 'Lọc ngõ vào (0 = tắt)', kind: 'number', default: 0, unit: 'ms', min: 0 });
    add({ key: 'retain', label: 'Nhớ khi mất điện (D, bộ đếm, M16-M31)', kind: 'select', options: ['Không', 'Có'], default: 'Không' });
    add({ key: 'wdt', label: 'Watchdog (0 = tắt)', kind: 'number', default: 0, unit: 'ms', min: 0 });
    add({ key: 'outtype', label: 'Kiểu ngõ ra', kind: 'select', options: ['Rơ le (2 A)', 'Transistor (0,5 A)'], default: 'Rơ le (2 A)' });
  }
  return extra.length ? { ...d, params: [...d.params, ...extra] } : d;
}

export const DEVICES: DeviceDef[] = OVERLAID.map((d) => withRealism(applyRelayLayout(applyContactorLayout(applyHmiLayout(ALL_REDRAW[d.type] ? { ...d, shapes2d: ALL_REDRAW[d.type](d) } : d)))));

export const CATEGORIES: CategoryDef[] = [
  { id: 'operator', name: 'Công tắc và nút nhấn' },
  { id: 'load', name: 'Tải điện' },
  { id: 'protect', name: 'Điều khiển, đóng cắt và bảo vệ' },
  { id: 'drive', name: 'Động cơ và truyền động' },
  { id: 'sensor', name: 'Cảm biến' },
  { id: 'power', name: 'Nguồn điện và biến đổi năng lượng' },
  { id: 'meter', name: 'Đo lường điện' },
  { id: 'electronic', name: 'Điện tử và bán dẫn' },
  { id: 'wiring', name: 'Đấu nối và phân phối điện' },
  { id: 'automation', name: 'Tự động hóa và truyền thông' },
];

const MAP: Record<string, DeviceDef> = Object.fromEntries(DEVICES.map((d) => [d.type, d]));

export function getDef(type: string): DeviceDef {
  const def = MAP[type];
  if (!def) throw new Error(`Không có định nghĩa thiết bị: ${type}`);
  return def;
}

export function hasDef(type: string): boolean {
  return type in MAP;
}
