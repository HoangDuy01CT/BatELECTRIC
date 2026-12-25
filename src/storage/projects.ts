import { getDef } from '../devices';
import { pinExists, uid } from '../model/circuit';
import type { CircuitProject, Connection, Placement, Point } from '../model/types';

/**
 * Lưu dự án trong trình duyệt (localStorage). Dữ liệu chỉ nằm trên trình duyệt này;
 * muốn mang sang máy khác hoặc sao lưu thì xuất ra tệp JSON.
 */

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface ProjectMeta {
  id: string;
  name: string;
  updatedAt: number;
  devices: number;
  connections: number;
}

const INDEX = 'batelectric.index.v1';
const ITEM = (id: string) => `batelectric.project.v1.${id}`;
const LAST = 'batelectric.last.v1';
export const FILE_FORMAT = 'batelectric-project';
export const FILE_VERSION = 1;

const defaultKV = (): KV | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // truy cập bị chặn (chế độ riêng tư...)
  }
};

export type SaveResult = { ok: true } | { ok: false; reason: 'unavailable' | 'quota' };

function readIndex(kv: KV): ProjectMeta[] {
  try {
    const raw = kv.getItem(INDEX);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((m) => m && typeof m.id === 'string') : [];
  } catch {
    return [];
  }
}

export function listProjects(kv: KV | null = defaultKV()): ProjectMeta[] {
  if (!kv) return [];
  return readIndex(kv).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveProject(p: CircuitProject, kv: KV | null = defaultKV(), now = Date.now()): SaveResult {
  if (!kv) return { ok: false, reason: 'unavailable' };
  try {
    kv.setItem(ITEM(p.id), JSON.stringify(p));
    const meta: ProjectMeta = {
      id: p.id,
      name: p.name,
      updatedAt: now,
      devices: p.order.length,
      connections: p.connections.length,
    };
    kv.setItem(INDEX, JSON.stringify([...readIndex(kv).filter((m) => m.id !== p.id), meta]));
    kv.setItem(LAST, p.id);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'quota' };
  }
}

export function loadProject(id: string, kv: KV | null = defaultKV()): CircuitProject | null {
  if (!kv) return null;
  try {
    const raw = kv.getItem(ITEM(id));
    return raw ? validateProject(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function deleteProject(id: string, kv: KV | null = defaultKV()): void {
  if (!kv) return;
  try {
    kv.removeItem(ITEM(id));
    kv.setItem(INDEX, JSON.stringify(readIndex(kv).filter((m) => m.id !== id)));
    if (kv.getItem(LAST) === id) kv.removeItem(LAST);
  } catch {
    /* bỏ qua */
  }
}

export function lastProjectId(kv: KV | null = defaultKV()): string | null {
  try {
    return kv?.getItem(LAST) ?? null;
  } catch {
    return null;
  }
}

export function forgetLast(kv: KV | null = defaultKV()): void {
  try {
    kv?.removeItem(LAST);
  } catch {
    /* bỏ qua */
  }
}

/** Bản sao độc lập: ID dự án mới, thiết bị và kết nối giữ nguyên ID (chỉ có nghĩa trong dự án đó). */
export function cloneProject(p: CircuitProject, name = `${p.name} (bản sao)`): CircuitProject {
  return { ...JSON.parse(JSON.stringify(p)), id: uid('prj'), name };
}

/* ---------------------------- Kiểm tra dữ liệu ---------------------------- */

export class ProjectFormatError extends Error {}

/** Kiểm tra cấu trúc và làm sạch: thiết bị lạ, kết nối hỏng và bố cục thiếu đều được xử lý chứ không làm hỏng ứng dụng. */
export function validateProject(raw: unknown): CircuitProject {
  const o = raw as Partial<CircuitProject> | null;
  if (!o || typeof o !== 'object' || typeof o.devices !== 'object' || !o.devices || !Array.isArray(o.connections) || !o.layouts)
    throw new ProjectFormatError('Tệp không đúng định dạng dự án BATELECTRIC.');
  const devices: CircuitProject['devices'] = {};
  for (const [id, d] of Object.entries(o.devices)) {
    if (!d || typeof d.type !== 'string') continue;
    try {
      getDef(d.type);
    } catch {
      continue; // loại thiết bị không tồn tại
    }
    const def = getDef(d.type);
    devices[id] = {
      id,
      type: d.type,
      tag: typeof d.tag === 'string' && d.tag ? d.tag : id,
      params: { ...Object.fromEntries(def.params.map((p) => [p.key, p.default])), ...(d.params ?? {}) },
    };
  }
  const order = (Array.isArray(o.order) ? o.order : Object.keys(devices)).filter((id) => devices[id]);
  for (const id of Object.keys(devices)) if (!order.includes(id)) order.push(id);
  const base = (i: number): Placement => ({ x: 80 + (i % 5) * 260, y: 80 + Math.floor(i / 5) * 260, rot: 0 });
  const layouts: CircuitProject['layouts'] = { view2d: {}, schematic: {} };
  for (const v of ['view2d', 'schematic'] as const) {
    order.forEach((id, i) => {
      const pl = o.layouts?.[v]?.[id];
      const ok = pl && Number.isFinite(pl.x) && Number.isFinite(pl.y);
      layouts[v][id] = ok ? { x: pl.x, y: pl.y, rot: ([0, 90, 180, 270].includes(pl.rot) ? pl.rot : 0) as Placement['rot'] } : base(i);
    });
  }
  const project: CircuitProject = {
    id: typeof o.id === 'string' && o.id ? o.id : uid('prj'),
    name: typeof o.name === 'string' && o.name.trim() ? o.name : 'Dự án đã mở',
    devices,
    order,
    connections: [],
    layouts,
  };
  const seen = new Set<string>();
  for (const c of o.connections) {
    if (!c?.from || !c?.to || typeof c.id !== 'string' || seen.has(c.id)) continue;
    if (!pinExists(project, c.from) || !pinExists(project, c.to)) continue;
    seen.add(c.id);
    const conn: Connection = { id: c.id, from: { deviceId: c.from.deviceId, pinId: c.from.pinId }, to: { deviceId: c.to.deviceId, pinId: c.to.pinId } };
    if (typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color)) conn.color = c.color;
    if (typeof c.colorB === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.colorB)) conn.colorB = c.colorB;
    if (Number.isFinite(c.section) && Number(c.section) > 0 && Number(c.section) <= 1000) conn.section = Number(c.section);
    if (Number.isFinite(c.length) && Number(c.length) > 0 && Number(c.length) <= 100000) conn.length = Number(c.length);
    if (c.route && typeof c.route === 'object') {
      const clean = (v: unknown): Point[] | undefined => {
        if (!Array.isArray(v)) return undefined;
        const pts = v.filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)).map((q) => ({ x: Number(q.x), y: Number(q.y) }));
        return pts.length ? pts : undefined;
      };
      const r: Connection['route'] = {};
      const a = clean(c.route.view2d);
      const b = clean(c.route.schematic);
      if (a) r.view2d = a;
      if (b) r.schematic = b;
      if (r.view2d || r.schematic) conn.route = r;
    }
    project.connections.push(conn);
  }
  return project;
}

/* ---------------------------- Tệp JSON ---------------------------- */

export function toFileText(p: CircuitProject): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, exportedAt: new Date().toISOString(), project: p }, null, 2);
}

/** Đọc tệp dự án; dự án nhập vào luôn có ID mới để không ghi đè dự án đang có. */
export function parseFileText(text: string): CircuitProject {
  let data: { format?: string; version?: number; project?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    throw new ProjectFormatError('Tệp không phải JSON hợp lệ.');
  }
  if (data?.format !== FILE_FORMAT) throw new ProjectFormatError('Tệp không phải dự án BATELECTRIC.');
  if (typeof data.version !== 'number' || data.version > FILE_VERSION)
    throw new ProjectFormatError('Tệp được tạo bởi phiên bản mới hơn, chưa mở được.');
  return { ...validateProject(data.project), id: uid('prj') };
}

export const fileNameOf = (name: string, ext: string) =>
  `${name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 60) || 'du-an'}.${ext}`;
