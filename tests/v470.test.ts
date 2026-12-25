import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const build = (params: Record<string, string | number> = {}, power = true): CircuitProject =>
  make('t', [
    { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
    { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 2] },
    { key: 'M', type: 'conveyor_pro', tag: 'M1', params, at: [2, 0] },
    { key: 'H1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [5, 0] },
    { key: 'H2', type: 'lamp', tag: 'HL2', params: { voltage: 24 }, at: [5, 2] },
  ], [
    ...(power ? [['G.L1', 'M.U']] : []), ['G.L2', 'M.V'], ['G.L3', 'M.W'], ['G.PE', 'M.PE'],
    ['V.+', 'M.P'], ['V.-', 'M.N'],
    ['M.O1', 'H1.X1'], ['H1.X2', 'V.-'], ['M.O2', 'H2.X1'], ['H2.X2', 'V.-'],
  ] as [string, string][]);
const id = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const run = (p: CircuitProject, s0: ReturnType<typeof createSim>, sec: number) => {
  let s = s0;
  for (let t = 0; t < sec; t += 0.1) s = settle(p, step(p, s, 0.1));
  return s;
};
const feed = (p: CircuitProject, s: ReturnType<typeof createSim>) => {
  const k = `${id(p, 'M1')}:1`;
  s = settle(p, setInput(s, k, true));
  return settle(p, setInput(s, k, false));
};

describe('0.47 băng tải đa năng', () => {
  it('thả thùng, thùng chạy qua S1 rồi S2 làm đèn sáng, rơi khỏi băng và được đếm', () => {
    const p = build();
    let s = settle(p, createSim(p));
    s = feed(p, s);
    const M = id(p, 'M1');
    expect(s.belt![M].boxes.length).toBe(1);
    const seen = { h1: false, h2: false };
    for (let t = 0; t < 14; t += 0.1) {
      s = settle(p, step(p, s, 0.1));
      const r = evaluate(p, s);
      if (r.status[id(p, 'HL1')].active) seen.h1 = true;
      if (r.status[id(p, 'HL2')].active) seen.h2 = true;
    }
    expect(seen).toEqual({ h1: true, h2: true });
    expect(s.belt![M].boxes.length).toBe(0);
    expect(s.belt![M].cnt).toBe(1);
  });
  it('không có điện 3 pha thì băng đứng', () => {
    const p = build({}, false);
    let s = settle(p, createSim(p));
    s = feed(p, s);
    s = run(p, s, 3);
    expect(s.belt![id(p, 'M1')].boxes[0].x).toBeCloseTo(0.15, 2);
  });
  it('Dừng ở cuối: thùng xếp hàng, không rơi', () => {
    const p = build({ endAct: 'Dừng ở cuối', autofeed: 1 });
    let s = settle(p, createSim(p));
    s = run(p, s, 30);
    const b = s.belt![id(p, 'M1')];
    expect(b.boxes.length).toBeGreaterThan(3);
    expect(Math.max(...b.boxes.map((x) => x.x))).toBeLessThanOrEqual(2 - 0.15 + 1e-6);
    const sorted = b.boxes.map((x) => x.x).sort((a, c) => a - c);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(0.3);
  });
  it('dốc lớn hơn ma sát: thùng trượt ngược khi băng đứng; cao su 20° thì giữ được', () => {
    const slip = build({ surface: 'Con lăn', tilt: 25 }, false);
    let s = settle(slip, createSim(slip));
    s = feed(slip, s);
    const M = id(slip, 'M1');
    s = { ...s, belt: { [M]: { ...s.belt![M], boxes: [{ x: 1, len: 0.3, kg: 5, h: 0.25 }] } } };
    s = run(slip, s, 3);
    expect(s.belt![M].boxes[0].x).toBeLessThan(0.2);
    const hold = build({ tilt: 20 }, false);
    let h = settle(hold, createSim(hold));
    h = feed(hold, h);
    const H = id(hold, 'M1');
    h = { ...h, belt: { [H]: { ...h.belt![H], boxes: [{ x: 1, len: 0.3, kg: 5, h: 0.25 }] } } };
    h = run(hold, h, 3);
    expect(h.belt![H].boxes[0].x).toBeCloseTo(1, 2);
  });
  it('quá tải: tải vượt mức tối đa làm băng chạy chậm và báo cảnh báo', () => {
    const p = build({ maxKg: 4, boxKg: 5, endAct: 'Dừng ở cuối' });
    let s = settle(p, createSim(p));
    s = feed(p, s);
    s = run(p, s, 1);
    const r = evaluate(p, s);
    expect(r.messages.some((m) => /vượt tải tối đa/.test(m.text))).toBe(true);
  });
  it('mẫu băng tải đa năng dựng được', async () => {
    const { TEMPLATES } = await import('../src/simulation/templates');
    const t = TEMPLATES.find((x) => x.id === 'conveyorpro');
    expect(t).toBeTruthy();
    expect(Object.keys(t!.build().devices).length).toBeGreaterThan(5);
  });
});
