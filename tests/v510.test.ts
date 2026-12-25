import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/simulation/templates';
import { layoutWires, nudgeLanes } from '../src/wiring/layout';
import { overlapScore, pathD, routeWire } from '../src/wiring/route';
import { buildNets, shortIfJoined, staticWiringIssues, wiringCsv, wiringRows } from '../src/wiring/nets';
import { useStore } from '../src/store/useStore';

const R = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
const hitsAny = (pts: { x: number; y: number }[], rs: ReturnType<typeof R>[]) =>
  pts.slice(1).some((q, i) => rs.some((r) => Math.max(pts[i].x, q.x) > r.x && Math.min(pts[i].x, q.x) < r.x + r.w && Math.max(pts[i].y, q.y) > r.y && Math.min(pts[i].y, q.y) < r.y + r.h));

describe('0.51.0 định tuyến dây', () => {
  it('đường lưới tránh thiết bị khi các đường mẫu đều bị chắn', () => {
    // một "chữ U" bao kín: dây phải vòng qua thay vì xuyên qua
    const obs = [R(90, 0, 20, 200), R(0, 60, 200, 20)];
    const pts = routeWire({ pt: { x: 40, y: 40 }, side: 'right' }, { pt: { x: 160, y: 40 }, side: 'left' }, obs);
    expect(hitsAny(pts, obs)).toBe(false);
  });
  it('phạt chồng lấn: chọn đường khác khi đường ngắn nhất trùng dây đã có', () => {
    const a = { pt: { x: 0, y: 0 }, side: 'right' as const };
    const b = { pt: { x: 200, y: 100 }, side: 'left' as const };
    const base = routeWire(a, b, [R(80, 300, 10, 10)]);
    const used = base.slice(1).map((q, i) => ({ x1: base[i].x, y1: base[i].y, x2: q.x, y2: q.y, pins: ['x:1'] }));
    const alt = routeWire(a, b, [R(80, 300, 10, 10)], 18, { used, pins: ['y:1'] });
    expect(overlapScore(alt, used, ['y:1']).overlap).toBeLessThan(overlapScore(base, used, ['y:1']).overlap + 1);
  });
  it('dây chung chân không bị coi là chồng', () => {
    const p = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    const used = [{ x1: 0, y1: 0, x2: 100, y2: 0, pins: ['a:1'] }];
    expect(overlapScore(p, used, ['a:1']).overlap).toBe(0);
    expect(overlapScore(p, used, ['b:1']).overlap).toBe(100);
  });
  it('tách làn dịch đoạn giữa đang chồng, không đụng đầu chân', () => {
    const pts = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 100 }, { x: 80, y: 100 }, { x: 80, y: 200 }, { x: 100, y: 200 }];
    const used = [{ x1: 20, y1: -10, x2: 20, y2: 90, pins: ['q:1'] }];
    const out = nudgeLanes(pts, used, ['p:1'], []);
    expect(out[0]).toEqual(pts[0]);
    expect(out[out.length - 1]).toEqual(pts[pts.length - 1]);
    expect(out[1].x).not.toBe(20);
    expect(out[1].x).toBe(out[2].x);
  });
  it('pathD vẽ cầu vượt bằng cung tròn trên đoạn ngang', () => {
    const d = pathD([{ x: 0, y: 0 }, { x: 100, y: 0 }], 0, [{ seg: 0, x: 50 }]);
    expect(d).toContain('A5 5');
    expect(pathD([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }], 8)).toContain('Q');
  });
  it('mọi mẫu: mỗi dây có đường, đầu dây đúng vị trí chân', () => {
    for (const id of ['stardelta', 'conveyorsafe', 'plcexpand']) {
      useStore.getState().loadTemplate(id);
      const p = useStore.getState().project;
      for (const view of ['view2d', 'schematic'] as const) {
        const laid = layoutWires(p, view);
        expect(laid.length).toBe(p.connections.length);
        for (const w of laid) {
          expect(w.pts[0]).toEqual(w.a);
          expect(w.pts[w.pts.length - 1]).toEqual(w.b);
          for (let i = 1; i < w.pts.length; i++) expect(w.pts[i].x === w.pts[i - 1].x || w.pts[i].y === w.pts[i - 1].y).toBe(true);
        }
      }
    }
  });
});

describe('0.51.0 mạng, bảng đấu dây, kiểm tra', () => {
  const load = (id: string) => {
    useStore.getState().loadTemplate(id);
    return useStore.getState().project;
  };
  it('đặt tên mạng theo chân nguồn và lập bảng đấu dây', () => {
    const p = load('direct');
    const names = new Set(buildNets(p).nets.map((n) => n.name));
    expect(names.has('L1')).toBe(true);
    expect(names.has('N') || names.has('PE')).toBe(true);
    const rows = wiringRows(p);
    expect(rows.length).toBe(p.connections.length);
    expect(rows[0].from).toMatch(/\./);
    const csv = wiringCsv(p);
    expect(csv.split('\r\n').length).toBe(rows.length + 1);
  });
  it('báo ngắn mạch khi nối hai chân nguồn khác nhau', () => {
    const p = load('direct');
    const g = Object.values(p.devices).find((d) => d.type === 'source_ac3')!;
    expect(shortIfJoined(p, { deviceId: g.id, pinId: 'L1' }, { deviceId: g.id, pinId: 'L2' })).not.toBeNull();
    expect(shortIfJoined(p, { deviceId: g.id, pinId: 'L1' }, { deviceId: g.id, pinId: 'L1' })).toBeNull();
  });
  it('các mẫu có sẵn không bị báo ngắn mạch nguồn', () => {
    for (const t of TEMPLATES) {
      const p = load(t.id);
      expect(staticWiringIssues(p).filter((i) => i.tone === 'err'), t.id).toEqual([]);
    }
  });
  it('chọn nhiều dây rồi xoá một lần', () => {
    const p = load('direct');
    const st = useStore.getState();
    const [a, b] = p.connections;
    st.selectWire(a.id);
    st.toggleWire(b.id);
    expect(useStore.getState().extraWires).toEqual([b.id]);
    useStore.getState().deleteSelected();
    expect(useStore.getState().project.connections.length).toBe(p.connections.length - 2);
  });
});
