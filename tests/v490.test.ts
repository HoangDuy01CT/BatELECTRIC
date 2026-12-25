import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const id = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
type Sim = ReturnType<typeof createSim>;
const run = (p: CircuitProject, s0: Sim, sec: number) => {
  let s = s0;
  for (let t = 0; t < sec - 1e-9; t += 0.05) s = settle(p, step(p, s, 0.05));
  return s;
};
const feed = (p: CircuitProject, s: Sim) => {
  const k = `${id(p, 'M1')}:1`;
  return settle(p, setInput(settle(p, setInput(s, k, true)), k, false));
};
const box = (x: number, h = 0.25, kg = 5, len = 0.3) => ({ x, len, kg, h });

const base = (type: string, params: Record<string, string | number>, power = true): CircuitProject =>
  make('t', [
    { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
    { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 2] },
    { key: 'M', type: type, tag: 'M1', params, at: [2, 0] },
    { key: 'H2', type: 'lamp', tag: 'HL2', params: { voltage: 24 }, at: [5, 2] },
  ], [
    ...(power ? [['G.L1', 'M.U']] : []), ['G.L2', 'M.V'], ['G.L3', 'M.W'], ['G.PE', 'M.PE'],
    ['V.+', 'M.P'], ['V.-', 'M.N'],
    ['M.O2', 'H2.X1'], ['H2.X2', 'V.-'],
  ] as [string, string][]);

describe('0.49 thùng nhiều cỡ', () => {
  it('xen kẽ vừa-nhỏ-to: ba thùng đầu có chiều dài, khối lượng, chiều cao khác nhau', () => {
    const p = base('conveyor_pro', { boxMix: 'Xen kẽ nhỏ-vừa-to', endAct: 'Dừng ở cuối' }, false);
    let s = settle(p, createSim(p));
    const sizes: { len: number; kg: number; h: number }[] = [];
    for (let i = 0; i < 3; i++) {
      s = feed(p, s);
      const last = s.belt![id(p, 'M1')].boxes[0];
      sizes.push({ len: last.len, kg: last.kg, h: last.h });
      s = { ...s, belt: { [id(p, 'M1')]: { ...s.belt![id(p, 'M1')], boxes: s.belt![id(p, 'M1')].boxes.map((b) => (b === last ? { ...b, x: 1.9 - i * 0.5 } : b)) } } };
    }
    expect(sizes[0].len).toBeCloseTo(0.3, 3);
    expect(sizes[1].len).toBeCloseTo(0.2, 2);
    expect(sizes[2].len).toBeCloseTo(0.42, 2);
    expect(sizes[2].kg).toBeGreaterThan(sizes[0].kg);
    expect(sizes[1].h).toBeLessThan(sizes[0].h);
  });
  it('cảm biến S2 lắp cao 0,3 m chỉ thấy thùng to (cao 0,375 m), không thấy thùng vừa (0,25 m)', () => {
    const hit = (mix: string) => {
      const p = base('conveyor_pro', { boxMix: mix, s2H: 0.3, endAct: 'Dừng ở cuối' });
      let s = settle(p, createSim(p));
      s = feed(p, s);
      let seen = false;
      for (let t = 0; t < 12; t += 0.1) {
        s = settle(p, step(p, s, 0.1));
        if (evaluate(p, s).status[id(p, 'HL2')].active) seen = true;
      }
      return seen;
    };
    expect(hit('Chỉ thùng to')).toBe(true);
    expect(hit('Một cỡ (vừa)')).toBe(false);
  });
});

describe('0.49 cảm biến khoảng cách ngõ ra 0-10 V và PLC phân loại theo chiều cao', () => {
  const rig = () =>
    make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G2', at: [0, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 2] },
      { key: 'M', type: 'conveyor_sort', tag: 'M1', at: [2, 0] },
      { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program: 'D0 = AI0' }, at: [4, 0] },
      { key: 'XA', type: 'plcx_ai4', tag: 'EXP1', at: [4, 2] },
    ], [
      ['G.L', 'P.L'], ['G.N', 'P.N'],
      ['V.+', 'M.P'], ['V.-', 'M.N'], ['M.AO', 'XA.AI0'], ['V.-', 'XA.AIC'],
    ] as [string, string][]);
  const raw = (h: number | null) => {
    const p = rig();
    let s = settle(p, createSim(p));
    const M = id(p, 'M1');
    s = { ...s, belt: { [M]: { ...s.belt?.[M], ...(h === null ? {} : { boxes: [box(0.5, h)] }), v: 0, tv: 0, cnt: 0, feedT: 0, s1: false, s2: false, over: false, slide: false, fed: false, seq: 0, load: 0, hgt: 0, branch: [], p: 0 } as never } };
    s = run(p, s, 0.3);
    return evaluate(p, s).plc![id(p, 'PLC1')].analog[0];
  };
  it('0 V khi không có thùng; thùng cao 0,25 m cho 5 V; thùng cao 0,375 m cho 7,5 V', () => {
    expect(raw(null).volts).toBeCloseTo(0, 1);
    expect(raw(0.25).volts).toBeCloseTo(5, 0);
    expect(raw(0.375).volts).toBeCloseTo(7.5, 0);
    expect(raw(0.375).raw).toBeGreaterThan(raw(0.25).raw);
  });
});

describe('0.49 tải thật lên motor', () => {
  const amps = (boxKg: number, tilt: number, n: number) => {
    const p = base('conveyor_pro', { boxKg, tilt, endAct: 'Dừng ở cuối', surface: 'Băng cao su', maxKg: 10000, burn: 'Không (chỉ cảnh báo)' });
    let s = settle(p, createSim(p));
    const M = id(p, 'M1');
    s = settle(p, s);
    s = { ...s, belt: { [M]: { ...s.belt![M], boxes: Array.from({ length: n }, (_, i) => box(0.2 + i * 0.35, 0.25, boxKg)) } } };
    s = run(p, s, 3);
    const r = evaluate(p, s);
    return { load: s.belt![M].load, a: r.status[M].amps ?? 0, msgs: r.messages.map((m) => m.text).join('|') };
  };
  it('thùng nặng và dốc làm tải, dòng motor tăng, có cảnh báo quá tải; nhẹ thì không', () => {
    const light = amps(1, 0, 2);
    const heavy = amps(60, 20, 6);
    expect(light.load).toBeLessThan(40);
    expect(heavy.load).toBeGreaterThan(100);
    expect(heavy.a).toBeGreaterThan(light.a * 1.2);
    expect(heavy.msgs).toMatch(/tải trên động cơ/);
    expect(light.msgs).not.toMatch(/tải trên động cơ/);
  });
});

describe('0.49 mẫu phân loại theo chiều cao', () => {
  it('chỉ thùng to bị gạt xuống nhánh, thùng vừa và nhỏ đi thẳng', async () => {
    const { TEMPLATES } = await import('../src/simulation/templates');
    const p = TEMPLATES.find((x) => x.id === 'conveyorheight')!.build();
    const M = id(p, 'M1');
    p.devices[M].params.autofeed = 0;
    let s = settle(p, createSim(p));
    s = settle(p, setInput(s, id(p, 'SB2'), true));
    s = settle(p, setInput(s, id(p, 'SB2'), false));
    s = settle(p, setInput(s, id(p, 'SA1'), true));
    const out: boolean[] = [];
    for (let i = 0; i < 3; i++) {
      const before = s.belt![M].pushed ?? 0;
      s = feed(p, s);
      s = run(p, s, 14);
      out.push((s.belt![M].pushed ?? 0) > before);
    }
    // thứ tự thả: vừa, nhỏ, to
    expect(out).toEqual([false, false, true]);
  });
});
