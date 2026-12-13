import { describe, expect, it } from 'vitest';
import { createSim, cycleLevel, evaluate, levelOf, setInput, setLevel, settle } from '../src/simulation/engine';
import { make, TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const withParam = (p: CircuitProject, tag: string, k: string, v: string | number): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, [k]: v } } } };
};
const lvlProj = (extra: Record<string, string | number> = {}) => {
  let p = make(
    'm',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'K', type: 'relay_level', tag: 'KL1', at: [1, 0] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [2, 0] },
    ],
    [['G.L', 'K.L'], ['G.N', 'K.N'], ['G.L', 'K.11'], ['K.14', 'H.X1'], ['H.X2', 'G.N']],
  );
  for (const [k, v] of Object.entries(extra)) p = withParam(p, 'KL1', k, v);
  return p;
};
const st = (p: CircuitProject, sim: ReturnType<typeof createSim>, tag: string) => evaluate(p, sim).status[idOf(p, tag)];
const go = (p: CircuitProject, lv: 0 | 1 | 2, sim0?: ReturnType<typeof createSim>) => settle(p, setLevel(sim0 ?? settle(p, createSim(p)), idOf(p, 'KL1'), lv));

describe('rơ le mức nước', () => {
  it('bơm cấp: cạn thì bơm chạy, giữa giữ nguyên, đầy thì dừng, hạ xuống giữa vẫn dừng, cạn lại chạy', () => {
    const p = lvlProj();
    let sim = settle(p, createSim(p));
    expect(st(p, sim, 'KL1').active).toBe(true); // bể cạn: bơm chạy
    expect(st(p, sim, 'HL1').active).toBe(true);
    sim = go(p, 1, sim);
    expect(st(p, sim, 'KL1').active).toBe(true); // nước dâng tới E2: vẫn bơm
    sim = go(p, 2, sim);
    expect(st(p, sim, 'KL1').active).toBe(false); // chạm E1: dừng
    expect(st(p, sim, 'HL1').active).toBe(false);
    sim = go(p, 1, sim);
    expect(st(p, sim, 'KL1').active).toBe(false); // hạ xuống giữa: vẫn dừng (trễ)
    sim = go(p, 0, sim);
    expect(st(p, sim, 'KL1').active).toBe(true); // cạn: bơm lại
  });
  it('chế độ xả: đầy thì chạy, giữa giữ, cạn thì dừng', () => {
    const p = lvlProj({ mode: 'Xả (hút cạn)' });
    let sim = settle(p, createSim(p));
    expect(st(p, sim, 'KL1').active).toBe(false);
    sim = go(p, 2, sim);
    expect(st(p, sim, 'KL1').active).toBe(true);
    sim = go(p, 1, sim);
    expect(st(p, sim, 'KL1').active).toBe(true);
    sim = go(p, 0, sim);
    expect(st(p, sim, 'KL1').active).toBe(false);
  });
  it('ngưỡng nhạy: nước điện trở 80 kΩ, ngưỡng 50 kΩ thì điện cực không thấy nước, bơm chạy mãi và có cảnh báo', () => {
    const p = lvlProj({ water: 80, sens: 50 });
    let sim = go(p, 2);
    expect(st(p, sim, 'KL1').active).toBe(true);
    expect(evaluate(p, sim).messages.map((m) => m.text).join(' ')).toMatch(/không "thấy" nước/);
    const p2 = lvlProj({ water: 80, sens: 100 });
    sim = go(p2, 2);
    expect(st(p2, sim, 'KL1').active).toBe(false);
  });
  it('mất điện thì nhả; không có điện không bơm', () => {
    const p = lvlProj();
    const noPower = { ...p, connections: p.connections.filter((c) => !(c.to.pinId === 'L' && c.to.deviceId === idOf(p, 'KL1'))) };
    const sim = settle(noPower, createSim(noPower));
    expect(st(noPower, sim, 'KL1').active).toBe(false);
  });
  it('bấm đổi mức: Cạn → Giữa → Đầy → Giữa → Cạn', () => {
    const p = lvlProj();
    const id = idOf(p, 'KL1');
    let sim = createSim(p);
    const seq: number[] = [];
    for (let i = 0; i < 5; i++) {
      sim = cycleLevel(sim, id);
      seq.push(levelOf(sim, id));
    }
    expect(seq).toEqual([1, 2, 1, 0, 1]);
    void setInput;
  });
  it('mạch mẫu bơm nước tự động chạy đúng', () => {
    const t = TEMPLATES.find((x) => x.id === 'waterpump')!;
    expect(t).toBeTruthy();
    const p = t.build();
    let sim = settle(p, createSim(p));
    const id = idOf(p, 'KL1');
    sim = settle(p, setInput(sim, idOf(p, 'QF1'), true));
    expect(evaluate(p, sim).status[idOf(p, 'KM1')].active).toBe(true); // bể cạn
    expect(evaluate(p, sim).status[idOf(p, 'M1')].active).toBe(true);
    sim = settle(p, setLevel(sim, id, 2));
    expect(evaluate(p, sim).status[idOf(p, 'KM1')].active).toBe(false);
    expect(evaluate(p, sim).status[idOf(p, 'M1')].active).toBe(false);
  });
});
