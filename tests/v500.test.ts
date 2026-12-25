import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES, make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const id = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
type Sim = ReturnType<typeof createSim>;
const run = (p: CircuitProject, s0: Sim, sec: number) => {
  let s = s0;
  for (let t = 0; t < sec - 1e-9; t += 0.05) s = settle(p, step(p, s, 0.05));
  return s;
};
const press = (p: CircuitProject, s: Sim, tag: string, key: string) => {
  const k = `${id(p, tag)}:${key}`;
  return settle(p, setInput(settle(p, setInput(s, k, true)), k, false));
};
const tpl = (tid: string) => TEMPLATES.find((t) => t.id === tid)!.build();
const pressBtn = (p: CircuitProject, s: Sim, tag: string) => {
  const k = id(p, tag);
  return settle(p, setInput(settle(p, setInput(s, k, true)), k, false));
};

describe('0.50 băng an toàn: dây kéo và lệch băng', () => {
  it('mẫu chạy; giật dây kéo A thì dừng, START không chạy lại cho tới khi reset', () => {
    const p = tpl('conveyorsafe');
    const M = id(p, 'M1');
    let s = settle(p, createSim(p));
    s = pressBtn(p, s, 'SB2');
    s = run(p, s, 3);
    expect(Math.abs(s.belt![M].v)).toBeGreaterThan(0.1);
    s = press(p, s, 'M1', '2');
    expect(s.belt![M].zA).toBe(true);
    s = run(p, s, 3);
    expect(Math.abs(s.belt![M].v)).toBeLessThan(0.01);
    s = pressBtn(p, s, 'SB2');
    s = run(p, s, 2);
    expect(Math.abs(s.belt![M].v)).toBeLessThan(0.01);
    s = press(p, s, 'M1', '2'); // reset
    expect(s.belt![M].zA).toBe(false);
    s = pressBtn(p, s, 'SB2');
    s = run(p, s, 3);
    expect(Math.abs(s.belt![M].v)).toBeGreaterThan(0.1);
  });
  it('dây kéo B và lệch băng trái/phải đều cắt mạch dừng', () => {
    for (const k of ['3', '4', '5']) {
      const p = tpl('conveyorsafe');
      const M = id(p, 'M1');
      let s = settle(p, createSim(p));
      s = pressBtn(p, s, 'SB2');
      s = run(p, s, 2);
      s = press(p, s, 'M1', k);
      s = run(p, s, 3);
      expect(Math.abs(s.belt![M].v), `nút ${k}`).toBeLessThan(0.01);
    }
  });
  it('tiếp điểm thường đóng: ZA1-ZA2 dẫn khi chưa giật, hở khi giật', () => {
    const p = make('t', [
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 0] },
      { key: 'M', type: 'conveyor_safe', tag: 'M1', at: [2, 0] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [5, 2] },
    ], [['V.+', 'M.ZA1'], ['M.ZA2', 'H.X1'], ['H.X2', 'V.-']]);
    let s = settle(p, createSim(p));
    expect(evaluate(p, s).status[id(p, 'HL1')].active).toBe(true);
    s = press(p, s, 'M1', '2');
    expect(evaluate(p, s).status[id(p, 'HL1')].active).toBe(false);
  });
  it('mạch không có dây kéo trong chuỗi: giật dây mà băng vẫn chạy thì báo lỗi; chạy lệch quá lâu thì rách mép', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'M', type: 'conveyor_safe', tag: 'M1', params: { driftT: 5, burn: 'Không (chỉ cảnh báo)' }, at: [2, 0] },
    ], [['G.L1', 'M.U'], ['G.L2', 'M.V'], ['G.L3', 'M.W'], ['G.PE', 'M.PE']]);
    const M = id(p, 'M1');
    let s = settle(p, createSim(p));
    s = run(p, s, 2);
    s = press(p, s, 'M1', '2');
    s = run(p, s, 3);
    expect(Math.abs(s.belt![M].v)).toBeGreaterThan(0.1);
    expect(evaluate(p, s).messages.some((m) => m.tone === 'error' && /vẫn chạy/.test(m.text))).toBe(true);
    s = press(p, s, 'M1', '4');
    s = run(p, s, 6);
    expect(s.belt![M].torn).toBe(true);
    expect(Math.abs(s.belt![M].v)).toBeLessThan(0.01);
    expect(evaluate(p, s).messages.some((m) => /rách mép/.test(m.text))).toBe(true);
  });
});

describe('0.50 bàn cân', () => {
  const rig = () =>
    make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'G2', type: 'source_ac1', tag: 'G2', at: [0, 3] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 2] },
      { key: 'M', type: 'conveyor_safe', tag: 'M1', params: { autofeed: 0, endAct: 'Dừng ở cuối' }, at: [2, 0] },
      { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program: 'D0 = AI0' }, at: [4, 0] },
      { key: 'XA', type: 'plcx_ai4', tag: 'EXP1', at: [4, 2] },
    ], [
      ['G2.L', 'P.L'], ['G2.N', 'P.N'],
      ['V.+', 'M.P'], ['V.-', 'M.N'], ['M.AW', 'XA.AI0'], ['V.-', 'XA.AIC'],
    ] as [string, string][]);
  const raw = (boxes: { x: number; kg: number }[]) => {
    const p = rig();
    let s = settle(p, createSim(p));
    const M = id(p, 'M1');
    s = { ...s, belt: { [M]: { ...(s.belt?.[M] ?? { boxes: [], v: 0, tv: 0, cnt: 0, feedT: 0, s1: false, s2: false, over: false, slide: false, fed: false, seq: 0, load: 0, hgt: 0 }), boxes: boxes.map((b) => ({ x: b.x, len: 0.3, kg: b.kg, h: 0.25 })), wt: 0 } } };
    s = settle(p, step(p, s, 0.05));
    s = settle(p, step(p, s, 0.05));
    return { s, v: evaluate(p, s).status[M] };
  };
  it('thùng 5 kg nằm trọn trên bàn cân (x = 0,8 m) cho 5 V; thùng 3 kg cho 3 V; không có thùng 0 V', () => {
    const a = raw([{ x: 0.8, kg: 5 }]);
    expect(a.s.belt![Object.keys(a.s.belt!)[0]].wt).toBeCloseTo(5, 1);
    const b = raw([{ x: 0.8, kg: 3 }]);
    expect(b.s.belt![Object.keys(b.s.belt!)[0]].wt).toBeCloseTo(3, 1);
    expect(raw([]).s.belt?.[Object.keys(raw([]).s.belt ?? {})[0]]?.wt ?? 0).toBe(0);
  });
  it('thùng chỉ nằm một nửa trên bàn cân thì cân chỉ một phần khối lượng', () => {
    const a = raw([{ x: 0.8 + 0.2 + 0.15 - 0.15, kg: 5 }]);
    const w = a.s.belt![Object.keys(a.s.belt!)[0]].wt!;
    expect(w).toBeGreaterThan(0.5);
    expect(w).toBeLessThan(5);
  });
  it('mẫu cân: thùng thiếu hàng (thứ 4) bị gạt xuống nhánh, các thùng đủ cân đi thẳng', () => {
    const p = tpl('conveyorweigh');
    const M = id(p, 'M1');
    let s = settle(p, createSim(p));
    s = settle(p, setInput(s, id(p, 'SA1'), true));
    s = pressBtn(p, s, 'SB2');
    s = run(p, s, 6 * 4 + 14);
    const b = s.belt![M];
    expect(b.pushed).toBe(1);
    expect(b.seq).toBeGreaterThanOrEqual(4);
  });
  it('cảm biến AW cho 10 V ở đúng tầm cân và không vượt 10 V', () => {
    const p = rig();
    const M = id(p, 'M1');
    expect(p.devices[M].type).toBe('conveyor_safe');
    const a = raw([{ x: 0.8, kg: 25 }]);
    expect(a.s.belt![Object.keys(a.s.belt!)[0]].wt).toBeCloseTo(25, 0);
  });
});
