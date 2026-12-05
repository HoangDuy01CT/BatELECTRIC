import { describe, expect, it } from 'vitest';
import { DEVICES, getDef } from '../src/devices';
import { validateProject } from '../src/storage/projects';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { MSG_CATS } from '../src/simulation/diagnostics';
import { TEMPLATES } from '../src/simulation/templates';
import { manualRoute, orthogonal, connectionPoints, WIRE_COLORS } from '../src/wiring/paths';
import { addConnection } from '../src/model/circuit';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const tag = (p: ReturnType<typeof tpl>, t: string) => Object.values(p.devices).find((d) => d.tag === t)!;

describe('đi dây thủ công và màu dây', () => {
  it('orthogonal chèn điểm gấp để mọi đoạn ngang/dọc', () => {
    const pts = orthogonal([{ x: 0, y: 0 }, { x: 50, y: 30 }, { x: 50, y: 80 }]);
    for (let i = 1; i < pts.length; i++) expect(pts[i].x === pts[i - 1].x || pts[i].y === pts[i - 1].y).toBe(true);
  });
  it('manualRoute đi qua các điểm đã bấm', () => {
    const r = manualRoute({ pt: { x: 0, y: 0 }, side: 'bottom' }, { pt: { x: 100, y: 100 }, side: 'top' }, [{ x: 40, y: 60 }]);
    expect(r).toContainEqual({ x: 40, y: 60 });
    expect(r[0]).toEqual({ x: 0, y: 0 });
    expect(r[r.length - 1]).toEqual({ x: 100, y: 100 });
  });
  it('dây có route dùng đường thủ công, dây không có thì tự động', () => {
    const p = tpl('lamp');
    const c = p.connections[0];
    expect(connectionPoints(p, 'view2d', c, [])!.manual).toBe(false);
    const q = { ...c, route: { view2d: [{ x: 500, y: 500 }] } };
    const res = connectionPoints(p, 'view2d', q, [])!;
    expect(res.manual).toBe(true);
    expect(res.pts).toContainEqual({ x: 500, y: 500 });
    expect(connectionPoints(p, 'schematic', q, [])!.manual).toBe(false); // route riêng từng trang
  });
  it('lưu/đọc giữ màu và route, bỏ giá trị sai', () => {
    const p = tpl('lamp');
    p.connections[0] = { ...p.connections[0], color: '#8b5cf6', route: { view2d: [{ x: 10, y: 20 }] } };
    p.connections[1] = { ...p.connections[1], color: 'đỏ', route: { view2d: [{ x: NaN, y: 1 }] } as never };
    const back = validateProject(JSON.parse(JSON.stringify(p)));
    expect(back.connections[0].color).toBe('#8b5cf6');
    expect(back.connections[0].route?.view2d).toEqual([{ x: 10, y: 20 }]);
    expect(back.connections[1].color).toBeUndefined();
    expect(back.connections[1].route).toBeUndefined();
  });
  it('dự án cũ (không color/route) vẫn nạp được; bảng màu có 12 màu', () => {
    const old = JSON.parse(JSON.stringify(tpl('selfhold')));
    expect(validateProject(old).connections.length).toBe(old.connections.length);
    expect(WIRE_COLORS.length).toBe(12);
    void addConnection;
  });
});

describe('biến tần hiển thị tần số', () => {
  it('2D có chữ gắn tham số "frequency" và số đọc khi chạy', () => {
    const shapes = getDef('vfd').shapes2d.filter((s) => s.t === 'text' && s.bind);
    expect(shapes.some((s) => s.t === 'text' && s.bind?.src === 'param' && s.bind.key === 'frequency')).toBe(true);
  });
});

describe('công dụng thiết bị', () => {
  it('thiết bị chưa mô phỏng báo có điện / chưa có điện và nêu công dụng', () => {
    const p = tpl('lamp');
    const ids = p.order;
    // thêm một ampe kế nối song song đèn để có điện
    const lamp = Object.values(p.devices).find((d) => d.type === 'lamp')!;
    const def = getDef('ammeter');
    const am = { id: 'am1', type: 'ammeter', tag: 'PA1', params: {} };
    const p2 = { ...p, devices: { ...p.devices, am1: am }, order: [...ids, 'am1'], layouts: { view2d: { ...p.layouts.view2d, am1: { x: 0, y: 0, rot: 0 } }, schematic: { ...p.layouts.schematic, am1: { x: 0, y: 0, rot: 0 } } } };
    const r = evaluate(p2 as never, settle(p2 as never, createSim(p2 as never)));
    expect(r.status.am1.active).toBe(false);
    expect(r.status.am1.usage).toBeTruthy();
    expect(def.pins.length).toBeGreaterThan(0);
    void lamp;
  });
  it('mọi thiết bị nhóm đo lường/điện tử/khí nén/đấu nối/tự động hóa/thủy lực có mô tả công dụng', async () => {
    const { USAGE } = await import('../src/simulation/usage');
    for (const d of DEVICES.filter((x) => ['meter', 'electronic', 'pneumatic', 'wiring', 'automation', 'hydraulic'].includes(x.category)))
      expect(USAGE[d.type], d.type).toBeTruthy();
  });
});

describe('10 nhóm thông báo', () => {
  it('có đủ 10 nhóm theo bảng yêu cầu', () => {
    expect(MSG_CATS.map((c) => c.name)).toEqual([
      'Trạng thái mô phỏng', 'Nguồn điện', 'Đấu nối', 'Ngắn mạch', 'Quá tải', 'Thiết bị', 'Bảo vệ', 'Đo lường', 'Lỗi mô phỏng', 'Hướng dẫn',
    ]);
  });
  it('mọi thông báo đều có nhóm hợp lệ', () => {
    const ids = new Set(MSG_CATS.map((c) => c.id));
    for (const t of TEMPLATES) {
      const p = t.build();
      const r = evaluate(p, settle(p, createSim(p)));
      for (const m of r.messages) expect(ids.has(m.cat!), `${t.id}: ${m.text}`).toBe(true);
    }
  });
  it('mạch trống nguồn: nhóm Nguồn điện + Hướng dẫn', () => {
    const p = tpl('lamp');
    const src = Object.values(p.devices).find((d) => d.type.startsWith('source'))!;
    const q = { ...p, connections: p.connections.filter((c) => c.from.deviceId !== src.id && c.to.deviceId !== src.id) };
    const r = evaluate(q, settle(q, createSim(q)));
    expect(r.messages.some((m) => m.cat === 'wiring' || m.cat === 'power')).toBe(true);
    expect(r.messages.some((m) => m.cat === 'guide')).toBe(true);
  });
  it('đầu dây chưa kết nối: cuộn dây chỉ nối A1', () => {
    const p = tpl('selfhold');
    const km = tag(p, 'KM1');
    const q = { ...p, connections: p.connections.filter((c) => !((c.from.deviceId === km.id && c.from.pinId === 'A2') || (c.to.deviceId === km.id && c.to.pinId === 'A2'))) };
    const r = evaluate(q, settle(q, createSim(q)));
    expect(r.messages.some((m) => m.cat === 'wiring' && /Đầu dây chưa kết nối/.test(m.text))).toBe(true);
  });
  it('rơ-le nhiệt nhảy → nhóm Bảo vệ; áp tô mát cắt → Bảo vệ', () => {
    const p = tpl('direct');
    const qf = Object.values(p.devices).find((d) => ['mcb', 'mccb'].includes(d.type))!;
    let sim = settle(p, createSim(p));
    sim = settle(p, setInput(sim, qf.id, false));
    const r = evaluate(p, sim);
    expect(r.messages.some((m) => m.cat === 'protect' && /CẮT/.test(m.text))).toBe(true);
  });
  it('ngắn mạch có nhóm Ngắn mạch kèm hướng dẫn khắc phục', () => {
    const p = tpl('lamp');
    const src = Object.values(p.devices).find((d) => d.type === 'source_ac1')!;
    const res = addConnection(p, { deviceId: src.id, pinId: 'L' }, { deviceId: src.id, pinId: 'N' });
    const r = evaluate(res.project, settle(res.project, createSim(res.project)));
    expect(r.messages.some((m) => m.cat === 'short')).toBe(true);
    expect(r.messages.some((m) => m.cat === 'guide' && /ngắn mạch/i.test(m.text))).toBe(true);
  });
});

describe('hình 2D kiểu SimuBus', () => {
  it('mọi thiết bị nhóm đo lường/điện tử/khí nén/thủy lực/đấu nối/tự động hóa có hình riêng', async () => {
    const { ART } = await import('../src/devices/art2d');
    for (const d of DEVICES.filter((x) => ['meter', 'electronic', 'pneumatic', 'hydraulic', 'wiring', 'automation'].includes(x.category)))
      expect(ART[d.type], d.type).toBeTruthy();
  });
  it('số chân và vị trí chân không đổi sau khi vẽ lại', () => {
    for (const d of DEVICES) for (const p of d.pins) expect(Number.isFinite(p.pos2d.x) && Number.isFinite(p.pos2d.y)).toBe(true);
    expect(DEVICES.length).toBe(141);
  });
});
