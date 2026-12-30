import { describe, expect, it } from 'vitest';
import { addTapConnection, tapHostPin } from '../src/model/circuit';
import { layoutWires, moveSegment, nearestOnWire, pointAtFraction } from '../src/wiring/layout';
import { buildNets } from '../src/wiring/nets';
import { useStore } from '../src/store/useStore';

const P = (x: number, y: number) => ({ x, y });

describe('0.52.0 hình học dây', () => {
  it('điểm theo tỉ lệ và điểm gần nhất khớp nhau', () => {
    const pts = [P(0, 0), P(100, 0), P(100, 100)];
    expect(pointAtFraction(pts, 0.5).pt).toEqual(P(100, 0));
    const near = nearestOnWire(pts, P(60, 8));
    expect(near.pt).toEqual(P(60, 0));
    expect(pointAtFraction(pts, near.s).pt.x).toBeCloseTo(60);
  });
  it('dời đoạn giữa vuông góc, giữ đoạn ra khỏi chân đủ dài', () => {
    const pts = [P(0, 0), P(20, 0), P(20, 100), P(80, 100), P(80, 200), P(100, 200)];
    const out = moveSegment(pts, 2, 140)!; // đoạn ngang y=100 -> y=140
    expect(out.map((p) => p.y)).toEqual([0, 140, 140, 200]);
    expect(moveSegment(pts, 0, 5)).toBeNull(); // đoạn chạm chân
    expect(moveSegment(pts, 1, 5)).toBeNull(); // đoạn dọc x=20 sát chân quá ngắn (<18)
    expect(moveSegment(pts, 1, 40)!.map((p) => p.x)).toEqual([40, 40, 80, 80]);
  });
});

describe('0.52.0 rẽ nhánh', () => {
  const setup = () => {
    useStore.getState().loadTemplate('direct');
    return useStore.getState().project;
  };
  it('nhánh nối vào giữa dây, về điện cùng mạng với chân đầu của dây chủ', () => {
    const p = setup();
    const host = p.connections[0];
    const other = p.connections[5].to;
    const res = addTapConnection(p, other, { wireId: host.id, s: 0.3 });
    expect(res.result).toBe('ok');
    const c = res.project.connections.find((x) => x.id === res.id)!;
    expect(c.to).toEqual(host.from);
    expect(tapHostPin(p, { wireId: host.id, s: 0.9 })).toEqual(host.to);
    const nets = buildNets(res.project);
    expect(nets.netOf(other).key).toBe(nets.netOf(host.from).key);
  });
  it('dây nhánh được bố trí, đầu B nằm trên dây chủ ở cả hai trang', () => {
    const p = setup();
    const host = p.connections[0];
    const res = addTapConnection(p, p.connections[5].to, { wireId: host.id, s: 0.5 });
    for (const view of ['view2d', 'schematic'] as const) {
      const laid = layoutWires(res.project, view);
      const hw = laid.find((w) => w.id === host.id)!;
      const tw = laid.find((w) => w.id === res.id)!;
      expect(tw.tap).toBe(true);
      expect(nearestOnWire(hw.pts, tw.b).d).toBeLessThan(0.5);
      expect(tw.pts[tw.pts.length - 1]).toEqual(tw.b);
    }
  });
  it('xoá dây chủ thì nhánh vẫn vẽ được như dây thường tới chân', () => {
    const p = setup();
    const host = p.connections[0];
    const res = addTapConnection(p, p.connections[5].to, { wireId: host.id, s: 0.5 });
    const without = { ...res.project, connections: res.project.connections.filter((c) => c.id !== host.id) };
    const laid = layoutWires(without, 'view2d');
    expect(laid.find((w) => w.id === res.id)!.tap).toBe(false);
  });
  it('kéo từ giữa dây tới chân: startBranch rồi finishWire tạo dây rẽ nhánh', () => {
    const p = setup();
    const st = useStore.getState();
    const host = p.connections[0];
    const target = p.connections[5].to;
    st.startBranch(host.id, 0.4, P(0, 0), P(1, 1));
    st.moveWire(P(2, 2), target);
    expect(st.finishWire()).toBe('ok');
    const made = useStore.getState().project.connections.slice(-1)[0];
    expect(made.tap?.wireId).toBe(host.id);
    expect(made.from).toEqual(target);
  });
  it('bỏ điểm gấp khúc của dây thủ công', () => {
    const p = setup();
    const c = p.connections[0];
    const st = useStore.getState();
    st.setWireRoute(c.id, [P(10, 10), P(10, 50), P(40, 50)]);
    st.removeWaypoint(c.id, 1);
    expect(useStore.getState().project.connections.find((x) => x.id === c.id)!.route?.[useStore.getState().view]).toHaveLength(2);
  });
});
