import { TERMINAL_INSET } from '../src/devices/build';
import { isRelayLayoutType } from '../src/devices/relayLayout';
import { beforeEach, describe, expect, it } from 'vitest';
import { CATEGORIES, DEVICES, getDef } from '../src/devices';
import { addDevice, createProject, nextTag, rotateDevice, removeDevice, setTag } from '../src/model/circuit';
import { localToWorld } from '../src/model/geometry';
import { useStore } from '../src/store/useStore';

describe('thư viện thiết bị', () => {
  it('đủ 11 nhóm, 198 thiết bị và mỗi thiết bị khai báo đầy đủ', () => {
    expect(CATEGORIES).toHaveLength(12);
    expect(DEVICES).toHaveLength(198);
    for (const c of CATEGORIES) expect(DEVICES.some((d) => d.category === c.id), c.id).toBe(true);
    // số thiết bị theo từng nhóm khớp danh mục yêu cầu
    const count = (id: string) => DEVICES.filter((d) => d.category === id).length;
    expect(Object.fromEntries(CATEGORIES.map((c) => [c.id, count(c.id)]))).toEqual({
      protect: 71, operator: 25, load: 18, drive: 9, sensor: 9, power: 8, electronic: 16, meter: 14, pneumatic: 15, wiring: 4, automation: 6, hydraulic: 3,
    });
    for (const d of DEVICES) {
      expect(CATEGORIES.some((c) => c.id === d.category), d.type).toBe(true);
      expect(d.pins.length, d.type).toBeGreaterThan(0);
      expect(d.shapes2d.length, d.type).toBeGreaterThan(0);
      expect(d.shapesSch.length, d.type).toBeGreaterThan(0);
      expect(d.specs.length, d.type).toBeGreaterThan(0);
      expect(d.description.length, d.type).toBeGreaterThan(10);
    }
  });

  it('mọi thiết bị có thông số riêng (không dùng một bộ chung) và tên tiếng Việt', () => {
    for (const d of DEVICES) {
      expect(d.name.length, d.type).toBeGreaterThan(2);
      expect(d.params.length + d.specs.length, d.type).toBeGreaterThan(1);
    }
    expect(new Set(DEVICES.map((d) => JSON.stringify(d.params.map((p) => p.key)))).size).toBeGreaterThan(40);
  });

  it('mã thiết bị là duy nhất', () => {
    expect(new Set(DEVICES.map((d) => d.type)).size).toBe(DEVICES.length);
  });

  it('chân nằm trên mép hộp ở cả hai trang', () => {
    for (const d of DEVICES) {
      // Họ contactor đặt chân 2D theo bố cục thực tế (hàng cuộn dây, hàng L, T, tiếp điểm phụ giữa thân): chỉ cần nằm trong hộp.
      if ((d.type.startsWith('contactor') || isRelayLayoutType(d.type))) {
        for (const p of d.pins) expect(p.pos2d.x >= 0 && p.pos2d.x <= d.size2d.w && p.pos2d.y >= 0 && p.pos2d.y <= d.size2d.h, `${d.type}:${p.id}`).toBe(true);
        continue;
      }
      for (const p of d.pins) {
        for (const [pos, size] of [
          [p.pos2d, d.size2d],
          [p.posSch, d.sizeSch],
        ] as const) {
          const k = pos === p.pos2d ? TERMINAL_INSET : 0; // cực 2D lùi vào thân 10 px
          const onEdge = pos.x === k || pos.y === k || pos.x === size.w - k || pos.y === size.h - k;
          expect(onEdge, `${d.type}:${p.id}`).toBe(true);
          expect(pos.x >= 0 && pos.x <= size.w && pos.y >= 0 && pos.y <= size.h, `${d.type}:${p.id}`).toBe(true);
        }
      }
    }
  });

  it('chân trên hai trang có cùng cạnh khi chưa xoay', () => {
    for (const d of DEVICES) {
      if ((d.type.startsWith('contactor') || isRelayLayoutType(d.type))) continue;
      for (const p of d.pins) {
        const edge = (pos: { x: number; y: number }, s: { w: number; h: number }, k: number) =>
          p.side === 'top' ? pos.y === k : p.side === 'bottom' ? pos.y === s.h - k : p.side === 'left' ? pos.x === k : pos.x === s.w - k;
        expect(edge(p.pos2d, d.size2d, TERMINAL_INSET), `${d.type}:${p.id}`).toBe(true);
        expect(edge(p.posSch, d.sizeSch, 0), `${d.type}:${p.id}`).toBe(true);
      }
    }
  });
});

describe('dữ liệu mạch trung tâm', () => {
  it('thêm thiết bị ở một trang tạo thiết bị ở cả hai trang với cùng ID', () => {
    const p0 = createProject();
    const { project, id } = addDevice(p0, 'contactor', 'view2d', { at: { x: 300, y: 200 } });
    expect(Object.keys(project.devices)).toEqual([id]);
    expect(project.layouts.view2d[id]).toBeDefined();
    expect(project.layouts.schematic[id]).toBeDefined();
    // chỉ MỘT bộ thiết bị
    expect(project.order).toEqual([id]);
  });

  it('vị trí hai trang độc lập', () => {
    const { project, id } = addDevice(createProject(), 'mcb', 'schematic', { at: { x: 500, y: 400 } });
    const a = project.layouts.view2d[id];
    const b = project.layouts.schematic[id];
    expect(b.x).toBe(500 - 60);
    expect(a.x !== b.x || a.y !== b.y).toBe(true);
  });

  it('ký hiệu thiết bị tăng dần theo tiền tố và không trùng', () => {
    let p = createProject();
    for (let i = 0; i < 3; i++) p = addDevice(p, 'contactor', 'view2d', { at: { x: 100 + i * 300, y: 100 } }).project;
    p = addDevice(p, 'mcb', 'view2d', { at: { x: 100, y: 500 } }).project;
    const tags = Object.values(p.devices).map((d) => d.tag).sort();
    expect(tags).toEqual(['KM1', 'KM2', 'KM3', 'QF1']);
    expect(nextTag('KM', p.devices)).toBe('KM4');
  });

  it('xoá thiết bị xoá ở cả hai trang và các kết nối liên quan', () => {
    let p = createProject();
    const a = addDevice(p, 'pb_start', 'view2d', { at: { x: 100, y: 100 } });
    const b = addDevice(a.project, 'contactor', 'view2d', { at: { x: 400, y: 100 } });
    p = {
      ...b.project,
      connections: [
        { id: 'c1', from: { deviceId: a.id, pinId: '14' }, to: { deviceId: b.id, pinId: 'A1' } },
      ],
    };
    const q = removeDevice(p, a.id);
    expect(q.devices[a.id]).toBeUndefined();
    expect(q.layouts.view2d[a.id]).toBeUndefined();
    expect(q.layouts.schematic[a.id]).toBeUndefined();
    expect(q.connections).toHaveLength(0);
    expect(q.order).toEqual([b.id]);
  });

  it('không cho trùng ký hiệu thiết bị', () => {
    let p = createProject();
    const a = addDevice(p, 'contactor', 'view2d', { at: { x: 100, y: 100 } });
    const b = addDevice(a.project, 'contactor', 'view2d', { at: { x: 500, y: 100 } });
    p = b.project;
    expect(setTag(p, b.id, 'KM1').result).toBe('duplicate');
    expect(setTag(p, b.id, '  ').result).toBe('empty');
    expect(setTag(p, b.id, 'KM9').result).toBe('ok');
  });

  it('xoay bốn lần trở về ban đầu và chân xoay đúng', () => {
    const { project, id } = addDevice(createProject(), 'contactor', 'view2d', { at: { x: 300, y: 300 } });
    const def = getDef('contactor');
    const pin = def.pins.find((x) => x.id === 'A1')!;
    const before = localToWorld(pin.pos2d, def.size2d, project.layouts.view2d[id]);
    let q = project;
    for (let i = 0; i < 4; i++) q = rotateDevice(q, 'view2d', id);
    expect(q.layouts.view2d[id].rot).toBe(0);
    expect(localToWorld(pin.pos2d, def.size2d, q.layouts.view2d[id])).toEqual(before);
    // xoay chỉ ảnh hưởng trang hiện tại
    const r = rotateDevice(project, 'view2d', id);
    expect(r.layouts.schematic[id].rot).toBe(0);
    expect(r.layouts.view2d[id].rot).toBe(90);
  });
});

describe('store: chọn dùng chung, hoàn tác, làm lại', () => {
  beforeEach(() => {
    useStore.getState().newProject();
    useStore.getState().setView('view2d');
  });

  it('chọn thiết bị ở trang này được nhận ra ở trang kia', () => {
    const s = useStore.getState();
    const id = s.addDevice('motor3', { x: 300, y: 300 });
    s.setView('schematic');
    expect(useStore.getState().selectedId).toBe(id);
    expect(useStore.getState().project.layouts.schematic[id]).toBeDefined();
  });

  it('hoàn tác và làm lại thêm/xoá thiết bị', () => {
    const s = useStore.getState();
    const id = s.addDevice('lamp', { x: 300, y: 300 });
    // dự án khởi đầu đã có sẵn nguồn AC 3 pha G1
    expect(Object.keys(useStore.getState().project.devices)).toHaveLength(2);
    useStore.getState().deleteSelected();
    expect(Object.keys(useStore.getState().project.devices)).toHaveLength(1);
    useStore.getState().undo();
    expect(useStore.getState().project.devices[id]).toBeDefined();
    useStore.getState().undo();
    expect(Object.keys(useStore.getState().project.devices)).toHaveLength(1);
    useStore.getState().redo();
    expect(useStore.getState().project.devices[id]).toBeDefined();
  });

  it('kéo thiết bị chỉ tạo một mốc hoàn tác', () => {
    const s = useStore.getState();
    const id = s.addDevice('lamp', { x: 300, y: 300 });
    const start = { ...useStore.getState().project.layouts.view2d[id] };
    useStore.getState().checkpoint();
    for (let i = 1; i <= 20; i++) useStore.getState().moveDevice(id, start.x + i * 10, start.y);
    expect(useStore.getState().project.layouts.view2d[id].x).toBe(start.x + 200);
    useStore.getState().undo();
    expect(useStore.getState().project.layouts.view2d[id].x).toBe(start.x);
  });

  it('đổi tên dự án không bị hoàn tác cùng thao tác khác', () => {
    useStore.getState().addDevice('lamp', { x: 100, y: 100 });
    useStore.getState().setName('Mạch tự giữ');
    useStore.getState().undo();
    expect(useStore.getState().project.name).toBe('Mạch tự giữ');
  });
});
