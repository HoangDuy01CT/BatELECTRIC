import { beforeEach, describe, expect, it } from 'vitest';
import {
  addConnection,
  addDevice,
  changeDeviceType,
  connectionsOfPin,
  createProject,
  pinWorld,
  removeConnection,
  removeDevice,
} from '../src/model/circuit';
import { useStore } from '../src/store/useStore';
import { pathD, routeWire } from '../src/wiring/route';

function twoDevices() {
  const a = addDevice(createProject(), 'pb_start', 'view2d', { at: { x: 100, y: 100 } });
  const b = addDevice(a.project, 'contactor', 'view2d', { at: { x: 500, y: 100 } });
  return { project: b.project, a: a.id, b: b.id };
}

describe('kết nối (dữ liệu trung tâm)', () => {
  it('nối hai chân tạo đúng một kết nối, có ID riêng', () => {
    const { project, a, b } = twoDevices();
    const r = addConnection(project, { deviceId: a, pinId: '14' }, { deviceId: b, pinId: 'A1' });
    expect(r.result).toBe('ok');
    expect(r.project.connections).toHaveLength(1);
    expect(r.project.connections[0].id).toBe(r.id);
  });

  it('từ chối nối chân với chính nó, chân không tồn tại, dây trùng (kể cả ngược chiều)', () => {
    const { project, a, b } = twoDevices();
    const p1 = { deviceId: a, pinId: '14' };
    const p2 = { deviceId: b, pinId: 'A1' };
    expect(addConnection(project, p1, p1).result).toBe('same-pin');
    expect(addConnection(project, p1, { deviceId: b, pinId: 'ZZ' }).result).toBe('missing');
    const ok = addConnection(project, p1, p2).project;
    expect(addConnection(ok, p1, p2).result).toBe('duplicate');
    expect(addConnection(ok, p2, p1).result).toBe('duplicate');
  });

  it('một chân nhận được nhiều dây', () => {
    const { project, a, b } = twoDevices();
    let p = addConnection(project, { deviceId: a, pinId: '14' }, { deviceId: b, pinId: 'A1' }).project;
    p = addConnection(p, { deviceId: a, pinId: '14' }, { deviceId: b, pinId: '13' }).project;
    expect(connectionsOfPin(p, { deviceId: a, pinId: '14' })).toHaveLength(2);
  });

  it('xoá dây và xoá thiết bị dọn dây liên quan', () => {
    const { project, a, b } = twoDevices();
    const r = addConnection(project, { deviceId: a, pinId: '14' }, { deviceId: b, pinId: 'A1' });
    expect(removeConnection(r.project, r.id!).connections).toHaveLength(0);
    expect(removeDevice(r.project, b).connections).toHaveLength(0);
  });

  it('vị trí chân thay đổi theo xoay, dây vẫn giữ nguyên dữ liệu', () => {
    const { project, a } = twoDevices();
    const before = pinWorld(project, 'view2d', { deviceId: a, pinId: '13' })!;
    expect(before.side).toBe('top');
    const rotated = {
      ...project,
      layouts: {
        ...project.layouts,
        view2d: { ...project.layouts.view2d, [a]: { ...project.layouts.view2d[a], rot: 90 as const } },
      },
    };
    const after = pinWorld(rotated, 'view2d', { deviceId: a, pinId: '13' })!;
    expect(after.side).toBe('right');
    expect(after.pt).not.toEqual(before.pt);
  });

  it('đổi loại thiết bị giữ dây còn chân hợp lệ, xoá dây vào chân không còn', () => {
    const base = addDevice(createProject(), 'mcb', 'view2d', { at: { x: 200, y: 200 } });
    const src = addDevice(base.project, 'source_ac3', 'view2d', { at: { x: 200, y: 600 } });
    let p = addConnection(src.project, { deviceId: src.id, pinId: 'L1' }, { deviceId: base.id, pinId: '1' }).project;
    // MCB -> MCCB: cùng chân 1..6, tag giữ nguyên QF1
    let r = changeDeviceType(p, base.id, 'mccb');
    expect(r.dropped).toBe(0);
    expect(r.project.connections).toHaveLength(1);
    expect(r.project.devices[base.id].tag).toBe('QF1');
    // MCB -> cầu chì: chỉ còn chân 1,2 nên dây vào chân 1 vẫn giữ, dây vào chân 3 bị xoá
    p = addConnection(p, { deviceId: src.id, pinId: 'L2' }, { deviceId: base.id, pinId: '3' }).project;
    r = changeDeviceType(p, base.id, 'fuse');
    expect(r.dropped).toBe(1);
    expect(r.project.connections).toHaveLength(1);
    expect(r.project.devices[base.id].tag).toBe('FU1');
  });
});

describe('định tuyến dây', () => {
  it('dây giữa hai chân đối diện chỉ có đoạn ngang/dọc', () => {
    const pts = routeWire({ pt: { x: 0, y: 0 }, side: "bottom" }, { pt: { x: 100, y: 200 }, side: "top" });
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].x === pts[i - 1].x || pts[i].y === pts[i - 1].y).toBe(true);
    }
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[pts.length - 1]).toEqual({ x: 100, y: 200 });
  });

  it('dây tới con trỏ (không có hướng) vẫn vuông góc', () => {
    const pts = routeWire({ pt: { x: 10, y: 10 }, side: 'right' }, { pt: { x: 300, y: 120 } });
    for (let i = 1; i < pts.length; i++) {
      expect(pts[i].x === pts[i - 1].x || pts[i].y === pts[i - 1].y).toBe(true);
    }
    expect(pathD(pts, 8).startsWith('M10 10')).toBe(true);
  });
});

describe('store: dây đồng bộ hai trang và hoàn tác', () => {
  beforeEach(() => {
    useStore.getState().newProject();
  });

  it('kéo dây rồi thả vào chân hợp lệ tạo kết nối và có thể hoàn tác', () => {
    const s = useStore.getState();
    const a = s.addDevice('pb_start', { x: 100, y: 100 });
    const b = s.addDevice('contactor', { x: 500, y: 100 });
    useStore.getState().startWire({ deviceId: a, pinId: '14' }, { x: 0, y: 0 });
    useStore.getState().moveWire({ x: 5, y: 5 }, { deviceId: b, pinId: 'A1' });
    expect(useStore.getState().finishWire()).toBe('ok');
    expect(useStore.getState().project.connections).toHaveLength(1);
    // cùng một danh sách kết nối cho cả hai trang
    useStore.getState().setView('schematic');
    expect(useStore.getState().project.connections).toHaveLength(1);
    useStore.getState().undo();
    expect(useStore.getState().project.connections).toHaveLength(0);
    useStore.getState().redo();
    expect(useStore.getState().project.connections).toHaveLength(1);
  });

  it('thả ra ngoài chân thì huỷ và không tạo dây', () => {
    const s = useStore.getState();
    const a = s.addDevice('lamp', { x: 100, y: 100 });
    useStore.getState().startWire({ deviceId: a, pinId: 'X1' }, { x: 0, y: 0 });
    expect(useStore.getState().finishWire()).toBe('cancelled');
    expect(useStore.getState().project.connections).toHaveLength(0);
  });

  it('chọn dây rồi Delete xoá dây, không xoá thiết bị', () => {
    const s = useStore.getState();
    const a = s.addDevice('pb_start', { x: 100, y: 100 });
    const b = s.addDevice('lamp', { x: 500, y: 100 });
    useStore.getState().startWire({ deviceId: a, pinId: '14' }, { x: 0, y: 0 });
    useStore.getState().moveWire({ x: 0, y: 0 }, { deviceId: b, pinId: 'X1' });
    useStore.getState().finishWire();
    const wire = useStore.getState().project.connections[0].id;
    useStore.getState().selectWire(wire);
    useStore.getState().deleteSelected();
    expect(useStore.getState().project.connections).toHaveLength(0);
    expect(useStore.getState().project.order).toHaveLength(3); // + nguồn G1 có sẵn
  });

  it('xoá thiết bị đang có dây xoá cả dây và hoàn tác khôi phục cả hai', () => {
    const s = useStore.getState();
    const a = s.addDevice('pb_start', { x: 100, y: 100 });
    const b = s.addDevice('lamp', { x: 500, y: 100 });
    useStore.getState().startWire({ deviceId: a, pinId: '14' }, { x: 0, y: 0 });
    useStore.getState().moveWire({ x: 0, y: 0 }, { deviceId: b, pinId: 'X1' });
    useStore.getState().finishWire();
    useStore.getState().select(b);
    useStore.getState().deleteSelected();
    expect(useStore.getState().project.connections).toHaveLength(0);
    useStore.getState().undo();
    expect(useStore.getState().project.connections).toHaveLength(1);
    expect(useStore.getState().project.devices[b]).toBeDefined();
  });
});

describe('định tuyến tránh thiết bị', () => {
  const ortho = (pts: { x: number; y: number }[]) =>
    pts.every((p, i) => i === 0 || p.x === pts[i - 1].x || p.y === pts[i - 1].y);
  const crosses = (pts: { x: number; y: number }[], r: { x: number; y: number; w: number; h: number }) => {
    for (let i = 2; i < pts.length - 1; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      if (Math.max(p.x, q.x) > r.x && Math.min(p.x, q.x) < r.x + r.w && Math.max(p.y, q.y) > r.y && Math.min(p.y, q.y) < r.y + r.h) return true;
    }
    return false;
  };

  it('chân dưới nối chân trên của thiết bị ở bên phải: không cắt thiết bị đích', () => {
    // thiết bị nguồn (0..100 x 400..500), chân dưới tại (50,500); đích (300..540 x 400..540) chân trên tại (420,400)
    const dst = { x: 300, y: 400, w: 240, h: 140 };
    const src = { x: 0, y: 400, w: 100, h: 100 };
    const pts = routeWire({ pt: { x: 50, y: 500 }, side: 'bottom' }, { pt: { x: 420, y: 400 }, side: 'top' }, [src, dst]);
    expect(ortho(pts)).toBe(true);
    expect(crosses(pts, dst)).toBe(false);
    expect(crosses(pts, src)).toBe(false);
    expect(pts[0]).toEqual({ x: 50, y: 500 });
    expect(pts[pts.length - 1]).toEqual({ x: 420, y: 400 });
  });

  it('đường đi giữa hai chân hướng vào nhau vẫn gọn (ít đoạn)', () => {
    const pts = routeWire({ pt: { x: 0, y: 0 }, side: 'right' }, { pt: { x: 300, y: 100 }, side: 'left' }, [
      { x: -100, y: -50, w: 100, h: 100 },
      { x: 300, y: 50, w: 100, h: 100 },
    ]);
    expect(pts.length).toBeLessThanOrEqual(6);
    expect(ortho(pts)).toBe(true);
  });

  it('đủ nhanh với 30 thiết bị và 30 dây', () => {
    const obs = Array.from({ length: 30 }, (_, i) => ({ x: (i % 6) * 220, y: Math.floor(i / 6) * 200, w: 140, h: 120 }));
    const t0 = performance.now();
    for (let i = 0; i < 30; i++) {
      routeWire({ pt: { x: 70 + (i % 6) * 220, y: 120 + Math.floor(i / 6) * 200 }, side: 'bottom' }, { pt: { x: 70 + ((i * 5) % 6) * 220, y: 200 }, side: 'top' }, obs);
    }
    expect(performance.now() - t0).toBeLessThan(250);
  });
});

describe('định tuyến: không quay ngược xuyên thiết bị của chính nó', () => {
  it('chân dưới của nút nhấn nối lên chân trên thiết bị khác không đi qua nút nhấn', () => {
    const sb = { x: 374, y: 400, w: 120, h: 100 };
    const km = { x: 560, y: 400, w: 240, h: 140 };
    const pts = routeWire({ pt: { x: 434, y: 500 }, side: 'bottom' }, { pt: { x: 774, y: 400 }, side: 'top' }, [sb, km]);
    // đoạn đầu phải đi xuống khỏi chân (y tăng), không đi ngược lên qua thiết bị
    expect(pts[1].y).toBeGreaterThan(500);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const hit = (r: { x: number; y: number; w: number; h: number }) =>
        Math.max(p.x, q.x) > r.x && Math.min(p.x, q.x) < r.x + r.w && Math.max(p.y, q.y) > r.y && Math.min(p.y, q.y) < r.y + r.h;
      if (i > 1 && i < pts.length - 1) {
        expect(hit(sb) || hit(km)).toBe(false);
      }
    }
  });
});
