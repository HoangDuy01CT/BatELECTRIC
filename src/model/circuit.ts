import { getDef } from '../devices';
import { MODEL_PARAM, presetParams } from '../devices/models';
import type {
  CircuitProject,
  DeviceInstance,
  Placement,
  PinRef,
  Point,
  Side,
  ViewMode,
} from './types';
import {
  boundsOverlap,
  deviceBounds,
  localToWorld,
  nextRotation,
  rotateSide,
  sizeOf,
  snap,
} from './geometry';

/**
 * Logic thuần (không phụ thuộc giao diện) thao tác trên dữ liệu mạch điện trung tâm.
 * Mọi hàm trả về dự án MỚI (bất biến) để store có thể lưu lịch sử hoàn tác.
 */

export const VIEWS: ViewMode[] = ['view2d', 'schematic'];

let counter = 0;
export function uid(prefix: string): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

export function createProject(name = 'Dự án mới'): CircuitProject {
  return {
    id: uid('prj'),
    name,
    devices: {},
    order: [],
    connections: [],
    layouts: { view2d: {}, schematic: {} },
  };
}

/** Dự án mới luôn có sẵn nguồn AC 3 pha (G1) ở góc trên bên trái. */
export function createStarterProject(name = 'Dự án mới'): CircuitProject {
  return addDevice(createProject(name), 'source_ac3', 'view2d', { at: { x: 200, y: 140 } }).project;
}

/** Dự án chỉ có nguồn mặc định, chưa có gì khác: coi như chưa làm gì (không cần lưu, không cần hỏi xác nhận khi thay). */
export function isStarterOnly(p: CircuitProject): boolean {
  return p.order.length === 0 || (p.order.length === 1 && p.devices[p.order[0]]?.type === 'source_ac3' && p.connections.length === 0);
}

/** Ký hiệu thiết bị kế tiếp theo tiền tố: QF1, QF2, KM1... */
export function nextTag(prefix: string, devices: Record<string, DeviceInstance>): string {
  const re = new RegExp(`^${prefix}(\\d+)$`);
  let max = 0;
  for (const d of Object.values(devices)) {
    const m = re.exec(d.tag);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${max + 1}`;
}

function occupied(project: CircuitProject, view: ViewMode, exceptId?: string) {
  return project.order
    .filter((id) => id !== exceptId && project.layouts[view][id])
    .map((id) =>
      deviceBounds(sizeOf(getDef(project.devices[id].type), view), project.layouts[view][id]),
    );
}

/** Tìm chỗ trống trong một trang để đặt thiết bị mới (quét từ trái sang phải, trên xuống dưới). */
export function findFreeSpot(
  project: CircuitProject,
  view: ViewMode,
  size: { w: number; h: number },
  from: Point = { x: 60, y: 80 },
): Point {
  const taken = occupied(project, view);
  const gap = 50;
  for (let y = from.y; y < from.y + 4000; y += 20) {
    for (let x = from.x; x < from.x + 1400; x += 20) {
      const cand = { x, y, w: size.w, h: size.h };
      if (!taken.some((b) => boundsOverlap(cand, b, gap))) return { x: snap(x), y: snap(y) };
    }
  }
  return { x: snap(from.x), y: snap(from.y) };
}

export interface AddOptions {
  /** Tâm vị trí mong muốn trên trang đang làm việc (toạ độ không gian làm việc). */
  at?: Point;
  /** Tự dịch chuyển nếu trùng thiết bị khác (dùng khi bấm thêm ở giữa màn hình). */
  avoidOverlap?: boolean;
}

export function addDevice(
  project: CircuitProject,
  type: string,
  view: ViewMode,
  opt: AddOptions = {},
): { project: CircuitProject; id: string } {
  const def = getDef(type);
  const id = uid('dev');
  const device: DeviceInstance = {
    id,
    type,
    tag: nextTag(def.prefix, project.devices),
    params: Object.fromEntries(def.params.map((p) => [p.key, p.default])),
  };

  const placements: Record<ViewMode, Placement> = { view2d: null!, schematic: null! };
  for (const v of VIEWS) {
    const size = sizeOf(def, v);
    if (v === view && opt.at) {
      let x = snap(opt.at.x - size.w / 2);
      let y = snap(opt.at.y - size.h / 2);
      if (opt.avoidOverlap) {
        const taken = occupied(project, v);
        for (let i = 0; i < 40; i++) {
          if (!taken.some((b) => boundsOverlap({ x, y, w: size.w, h: size.h }, b, 50))) break;
          x += 30;
          y += 30;
        }
      }
      placements[v] = { x, y, rot: 0 };
    } else {
      // Trang còn lại: đặt vào chỗ trống, người dùng tự sắp xếp độc lập sau đó.
      placements[v] = { ...findFreeSpot(project, v, size), rot: 0 };
    }
  }

  return {
    id,
    project: {
      ...project,
      devices: { ...project.devices, [id]: device },
      order: [...project.order, id],
      layouts: {
        view2d: { ...project.layouts.view2d, [id]: placements.view2d },
        schematic: { ...project.layouts.schematic, [id]: placements.schematic },
      },
    },
  };
}

/** Xoá thiết bị: xoá khỏi dữ liệu trung tâm, hai bố cục và mọi kết nối liên quan. */
export function removeDevice(project: CircuitProject, id: string): CircuitProject {
  if (!project.devices[id]) return project;
  const { [id]: _dev, ...devices } = project.devices;
  const { [id]: _a, ...view2d } = project.layouts.view2d;
  const { [id]: _b, ...schematic } = project.layouts.schematic;
  void _dev;
  void _a;
  void _b;
  return {
    ...project,
    devices,
    order: project.order.filter((x) => x !== id),
    connections: project.connections.filter((c) => c.from.deviceId !== id && c.to.deviceId !== id),
    layouts: { view2d, schematic },
  };
}

export function duplicateDevice(
  project: CircuitProject,
  id: string,
): { project: CircuitProject; id: string } | null {
  const src = project.devices[id];
  if (!src) return null;
  const def = getDef(src.type);
  const newId = uid('dev');
  const device: DeviceInstance = {
    id: newId,
    type: src.type,
    tag: nextTag(def.prefix, project.devices),
    params: { ...src.params },
  };
  const shift = (pl: Placement): Placement => ({ ...pl, x: pl.x + 40, y: pl.y + 40 });
  return {
    id: newId,
    project: {
      ...project,
      devices: { ...project.devices, [newId]: device },
      order: [...project.order, newId],
      layouts: {
        view2d: { ...project.layouts.view2d, [newId]: shift(project.layouts.view2d[id]) },
        schematic: { ...project.layouts.schematic, [newId]: shift(project.layouts.schematic[id]) },
      },
    },
  };
}

export function movePlacement(
  project: CircuitProject,
  view: ViewMode,
  id: string,
  x: number,
  y: number,
): CircuitProject {
  const pl = project.layouts[view][id];
  if (!pl || (pl.x === x && pl.y === y)) return project;
  return {
    ...project,
    layouts: { ...project.layouts, [view]: { ...project.layouts[view], [id]: { ...pl, x, y } } },
  };
}

/** Xoay thiết bị 90° quanh tâm, chỉ trong trang đang làm việc (bố cục hai trang độc lập). */
export function rotateDevice(project: CircuitProject, view: ViewMode, id: string): CircuitProject {
  const pl = project.layouts[view][id];
  if (!pl) return project;
  const size = sizeOf(getDef(project.devices[id].type), view);
  const cx = pl.x + size.w / 2;
  const cy = pl.y + size.h / 2;
  const rot = nextRotation(pl.rot);
  // Giữ nguyên tâm thiết bị, chỉ đổi hướng.
  return {
    ...project,
    layouts: {
      ...project.layouts,
      [view]: { ...project.layouts[view], [id]: { ...pl, rot, x: snap(cx - size.w / 2), y: snap(cy - size.h / 2) } },
    },
  };
}

export type TagResult = 'ok' | 'empty' | 'duplicate';

export function setTag(project: CircuitProject, id: string, tag: string): { project: CircuitProject; result: TagResult } {
  const t = tag.trim();
  if (!t) return { project, result: 'empty' };
  if (Object.values(project.devices).some((d) => d.id !== id && d.tag === t)) {
    return { project, result: 'duplicate' };
  }
  const dev = project.devices[id];
  if (!dev || dev.tag === t) return { project, result: 'ok' };
  return { project: { ...project, devices: { ...project.devices, [id]: { ...dev, tag: t } } }, result: 'ok' };
}

export function setParam(
  project: CircuitProject,
  id: string,
  key: string,
  value: string | number,
): CircuitProject {
  const dev = project.devices[id];
  if (!dev || dev.params[key] === value) return project;
  // Chọn mẫu / hãng (biến tần, PLC): áp thông số mặc định của mẫu; dây và mã chân giữ nguyên.
  const preset = key === MODEL_PARAM ? presetParams(dev.type, String(value)) : {};
  return {
    ...project,
    devices: { ...project.devices, [id]: { ...dev, params: { ...dev.params, ...preset, [key]: value } } },
  };
}


/* ------------------------------ Kết nối (dây) ------------------------------ */

export const pinKey = (r: PinRef): string => `${r.deviceId}:${r.pinId}`;

export function parsePinKey(key: string): PinRef | null {
  const i = key.indexOf(':');
  return i < 0 ? null : { deviceId: key.slice(0, i), pinId: key.slice(i + 1) };
}

export function pinExists(project: CircuitProject, ref: PinRef): boolean {
  const dev = project.devices[ref.deviceId];
  return !!dev && getDef(dev.type).pins.some((p) => p.id === ref.pinId);
}

/** Vị trí chân trên không gian làm việc của một trang và hướng chân quay ra (đã tính xoay). */
export function pinWorld(
  project: CircuitProject,
  view: ViewMode,
  ref: PinRef,
): { pt: Point; side: Side } | null {
  const dev = project.devices[ref.deviceId];
  const pl = project.layouts[view][ref.deviceId];
  if (!dev || !pl) return null;
  const def = getDef(dev.type);
  const pin = def.pins.find((p) => p.id === ref.pinId);
  if (!pin) return null;
  const local = view === 'view2d' ? pin.pos2d : pin.posSch;
  return {
    pt: localToWorld(local, sizeOf(def, view), pl),
    side: rotateSide(pin.side, pl.rot),
  };
}

export type ConnectResult = 'ok' | 'missing' | 'same-pin' | 'duplicate';

/** Nối hai chân. Hợp lệ khi cả hai chân tồn tại, khác nhau và chưa có dây giữa hai chân này. */
export function addConnection(
  project: CircuitProject,
  a: PinRef,
  b: PinRef,
): { project: CircuitProject; result: ConnectResult; id?: string } {
  if (!pinExists(project, a) || !pinExists(project, b)) return { project, result: 'missing' };
  if (pinKey(a) === pinKey(b)) return { project, result: 'same-pin' };
  const dup = project.connections.some(
    (c) =>
      (pinKey(c.from) === pinKey(a) && pinKey(c.to) === pinKey(b)) ||
      (pinKey(c.from) === pinKey(b) && pinKey(c.to) === pinKey(a)),
  );
  if (dup) return { project, result: 'duplicate' };
  const id = uid('wire');
  return {
    id,
    result: 'ok',
    project: { ...project, connections: [...project.connections, { id, from: a, to: b }] },
  };
}

/** Chân mà một điểm rẽ nhánh trên dây `host` tại vị trí s nối tới về mặt điện (đầu gần hơn của dây). */
export function tapHostPin(project: CircuitProject, tap: { wireId: string; s: number }): PinRef | null {
  const h = project.connections.find((c) => c.id === tap.wireId);
  return h ? (tap.s < 0.5 ? h.from : h.to) : null;
}

/** Nối chân `a` vào giữa một dây có sẵn (rẽ nhánh). Không kiểm tra trùng: nhiều nhánh có thể cùng một chỗ. */
export function addTapConnection(
  project: CircuitProject,
  a: PinRef,
  tap: { wireId: string; s: number },
): { project: CircuitProject; result: ConnectResult; id?: string } {
  const host = tapHostPin(project, tap);
  if (!host || !pinExists(project, a)) return { project, result: 'missing' };
  if (pinKey(a) === pinKey(host)) return { project, result: 'same-pin' };
  const id = uid('wire');
  const s = Math.min(1, Math.max(0, tap.s));
  return { id, result: 'ok', project: { ...project, connections: [...project.connections, { id, from: a, to: host, tap: { wireId: tap.wireId, s } }] } };
}

export function removeConnection(project: CircuitProject, id: string): CircuitProject {
  if (!project.connections.some((c) => c.id === id)) return project;
  return { ...project, connections: project.connections.filter((c) => c.id !== id) };
}

/** Các kết nối đang gắn vào một chân. */
export function connectionsOfPin(project: CircuitProject, ref: PinRef) {
  const k = pinKey(ref);
  return project.connections.filter((c) => pinKey(c.from) === k || pinKey(c.to) === k);
}

/**
 * Đổi loại thiết bị (cùng ID, cùng vị trí ở cả hai trang). Dây vẫn giữ nếu chân cùng mã
 * còn tồn tại ở loại mới; dây vào chân không còn bị xoá và được đếm trong `dropped`.
 */
export function changeDeviceType(
  project: CircuitProject,
  id: string,
  newType: string,
): { project: CircuitProject; dropped: number } {
  const dev = project.devices[id];
  if (!dev || dev.type === newType) return { project, dropped: 0 };
  const def = getDef(newType);
  const params = Object.fromEntries(
    def.params.map((p) => {
      const old = dev.params[p.key];
      const usable =
        old !== undefined && (p.kind !== 'select' || (p.options ?? []).includes(String(old)));
      return [p.key, usable ? old : p.default];
    }),
  );
  const oldPrefix = getDef(dev.type).prefix;
  const tag = oldPrefix === def.prefix ? dev.tag : nextTag(def.prefix, project.devices);
  const next: CircuitProject = {
    ...project,
    devices: { ...project.devices, [id]: { ...dev, type: newType, tag, params } },
  };
  const kept = next.connections.filter(
    (c) =>
      (c.from.deviceId !== id || pinExists(next, c.from)) &&
      (c.to.deviceId !== id || pinExists(next, c.to)),
  );
  return {
    project: { ...next, connections: kept },
    dropped: next.connections.length - kept.length,
  };
}
