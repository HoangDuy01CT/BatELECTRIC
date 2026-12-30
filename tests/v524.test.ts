import { describe, expect, it } from 'vitest';
import { bundleLanes } from '../src/wiring/layout';
import { layoutWires } from '../src/wiring/layout';
import { useStore } from '../src/store/useStore';

const P = (x: number, y: number) => ({ x, y });
const mk = (id: string, y: number, endY: number, pin: string) => ({
  id, pins: [pin],
  pts: [P(0, 0), P(30, 0), P(30, y), P(200, y), P(200, endY), P(230, endY)],
});

describe('0.52.4 gom bó dây', () => {
  it('ba đoạn ngang cùng hành lang được xếp thành ba làn đều nhau', () => {
    const ws = [mk('a', 100, 300, 'a:1'), mk('b', 100, 300, 'b:1'), mk('c', 100, 300, 'c:1')];
    const res = bundleLanes(ws, []);
    const out = new Map(ws.map((w) => [w.id, res.get(w.id) ?? w.pts])); // làn giữa không đổi nên không có trong kết quả
    const ys = ['a', 'b', 'c'].map((id) => out.get(id)![2].y).sort((p, q) => p - q);
    expect(new Set(ys).size).toBe(3);
    expect(ys[1] - ys[0]).toBe(7);
    expect(ys[2] - ys[1]).toBe(7);
    for (const id of ['a', 'b', 'c']) {
      const p = out.get(id)!;
      expect(p[2].y).toBe(p[3].y); // vẫn là một đoạn ngang
      expect(p[0]).toEqual(P(0, 0)); // đầu chân không đổi
    }
  });
  it('dây chung chân dùng chung một làn; dây một mình không bị dời', () => {
    const same = bundleLanes([mk('a', 100, 300, 'x:1'), mk('b', 100, 300, 'x:1')], []);
    expect(same.size).toBe(0);
    const alone = bundleLanes([mk('a', 100, 300, 'a:1')], []);
    expect(alone.size).toBe(0);
  });
  it('dây bị đảo chiều sau khi dời thì giữ nguyên đường cũ', () => {
    const tight = { id: 't', pins: ['t:1'], pts: [P(0, 0), P(10, 0), P(10, 3), P(200, 3), P(200, 300), P(210, 300)] };
    const out = bundleLanes([tight, mk('b', 3, 300, 'b:1'), mk('c', 3, 300, 'c:1')], []);
    expect(out.has('t') ? out.get('t')![2].y > 0 : true).toBe(true);
  });
  it('mọi mẫu: sau gom bó mọi đoạn vẫn ngang hoặc dọc, đầu dây đúng chân', () => {
    for (const id of ['stardelta', 'conveyorsafe', 'direct']) {
      useStore.getState().loadTemplate(id);
      const p = useStore.getState().project;
      for (const view of ['view2d', 'schematic'] as const) {
        for (const w of layoutWires(p, view)) {
          expect(w.pts[0]).toEqual(w.a);
          for (let i = 1; i < w.pts.length; i++) expect(w.pts[i].x === w.pts[i - 1].x || w.pts[i].y === w.pts[i - 1].y).toBe(true);
        }
      }
    }
  });
});
