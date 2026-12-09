import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const byTag = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const run = (p: CircuitProject, on: string[]) => {
  let s = settle(p, createSim(p));
  for (const t of on) s = settle(p, setInput(s, byTag(p, t), true));
  return evaluate(p, s);
};

describe('biến thể điều khiển (0.20.0)', () => {
  it('contactor 3P + khối phụ 2NO 2NC: NO sáng khi hút, NC sáng khi nhả', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KM', type: 'contactor_aux4', tag: 'KM1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
      { key: 'H2', type: 'lamp', tag: 'H2', params: { voltage: 220 }, at: [3, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KM.A1'], ['KM.A2', 'G.N'],
      ['G.L1', 'KM.23'], ['KM.24', 'H1.X1'], ['H1.X2', 'G.N'],
      ['G.L1', 'KM.31'], ['KM.32', 'H2.X1'], ['H2.X2', 'G.N'],
    ]);
    const off = run(p, []).status;
    expect(off[byTag(p, 'H1')].active).toBe(false);
    expect(off[byTag(p, 'H2')].active).toBe(true);
    const on = run(p, ['SA1']).status;
    expect(on[byTag(p, 'H1')].active).toBe(true);
    expect(on[byTag(p, 'H2')].active).toBe(false);
  });
  it('rơ le 1 tiếp điểm đổi: COM-NC khi nhả, COM-NO khi hút', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KA', type: 'relay_spdt', tag: 'KA1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
      { key: 'H2', type: 'lamp', tag: 'H2', params: { voltage: 220 }, at: [3, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KA.A1'], ['KA.A2', 'G.N'],
      ['G.L1', 'KA.COM'], ['KA.NO', 'H1.X1'], ['H1.X2', 'G.N'], ['KA.NC', 'H2.X1'], ['H2.X2', 'G.N'],
    ]);
    expect(run(p, []).status[byTag(p, 'H2')].active).toBe(true);
    const on = run(p, ['SA1']).status;
    expect(on[byTag(p, 'H1')].active).toBe(true);
    expect(on[byTag(p, 'H2')].active).toBe(false);
  });
  it('contactor module 2P đóng hai cực khi hút', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KM', type: 'contactor_mod', tag: 'KM1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KM.A1'], ['KM.A2', 'G.N'],
      ['G.L1', 'KM.1'], ['KM.2', 'H1.X1'], ['H1.X2', 'KM.4'], ['KM.3', 'G.N'],
    ]);
    expect(run(p, []).status[byTag(p, 'H1')].active).toBe(false);
    expect(run(p, ['SA1']).status[byTag(p, 'H1')].active).toBe(true);
  });
  it('rơ le thời gian biến thể chạy như timer: mô phỏng đếm thời gian', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KT', type: 'timer_dig_on', tag: 'KT1', params: { delay: 3 }, at: [0, 1] },
    ], [['G.L1', 'SA.COM'], ['SA.P1', 'KT.A1'], ['KT.A2', 'G.N']]);
    const r = run(p, ['SA1']).status[byTag(p, 'KT1')];
    expect(r.label).toMatch(/Đếm|Chờ/);
  });
});

describe('contactor có khối phụ 5x-8x và vỏ đen', () => {
  it('NO 83-84 sáng khi hút, NC 61-62 sáng khi nhả (khối phụ 4 tiếp điểm)', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KM', type: 'contactor_aux_a', tag: 'KM1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
      { key: 'H2', type: 'lamp', tag: 'H2', params: { voltage: 220 }, at: [3, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KM.A1'], ['KM.A2', 'G.N'],
      ['G.L1', 'KM.83'], ['KM.84', 'H1.X1'], ['H1.X2', 'G.N'],
      ['G.L1', 'KM.61'], ['KM.62', 'H2.X1'], ['H2.X2', 'G.N'],
    ]);
    expect(run(p, []).status[byTag(p, 'H2')].active).toBe(true);
    const on = run(p, ['SA1']).status;
    expect(on[byTag(p, 'H1')].active).toBe(true);
    expect(on[byTag(p, 'H2')].active).toBe(false);
  });
  it('contactor vỏ đen: 33-34 là NO, 41-42 là NC', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KM', type: 'contactor_blk', tag: 'KM1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
      { key: 'H2', type: 'lamp', tag: 'H2', params: { voltage: 220 }, at: [3, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KM.A1'], ['KM.A2', 'G.N'],
      ['G.L1', 'KM.33'], ['KM.34', 'H1.X1'], ['H1.X2', 'G.N'],
      ['G.L1', 'KM.41'], ['KM.42', 'H2.X1'], ['H2.X2', 'G.N'],
    ]);
    const on = run(p, ['SA1']).status;
    expect(on[byTag(p, 'H1')].active).toBe(true);
    expect(on[byTag(p, 'H2')].active).toBe(false);
  });
});

describe('contactor theo ảnh SimuBus (0.21.1)', () => {
  const lampCircuit = (type: string, noA: string, noB: string, ncA: string, ncB: string, coilN = 'KM.A2') =>
    make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KM', type: type, tag: 'KM1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
      { key: 'H2', type: 'lamp', tag: 'H2', params: { voltage: 220 }, at: [3, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KM.A1'], [coilN, 'G.N'],
      ['G.L1', 'KM.' + noA], ['KM.' + noB, 'H1.X1'], ['H1.X2', 'G.N'],
      ['G.L1', 'KM.' + ncA], ['KM.' + ncB, 'H2.X1'], ['H2.X2', 'G.N'],
    ]);
  it('13NO 21NC 31NC 43NO / 14NO 22NC 32NC 44NO: NO 43-44 và NC 31-32 đổi trạng thái', () => {
    const p = lampCircuit('contactor_4aux', '43', '44', '31', '32');
    expect(run(p, []).status[byTag(p, 'H2')].active).toBe(true);
    const on = run(p, ['SA1']).status;
    expect(on[byTag(p, 'H1')].active).toBe(true);
    expect(on[byTag(p, 'H2')].active).toBe(false);
  });
  it('cuộn dây nối vào đầu A2 phía trên (A2T) vẫn hút', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'SA', type: 'selector', tag: 'SA1', at: [1, 0] },
      { key: 'KM', type: 'contactor_a', tag: 'KM1', at: [0, 1] },
      { key: 'H1', type: 'lamp', tag: 'H1', params: { voltage: 220 }, at: [2, 1] },
    ], [
      ['G.L1', 'SA.COM'], ['SA.P1', 'KM.A1'], ['KM.A2T', 'G.N'],
      ['G.L1', 'KM.13'], ['KM.14', 'H1.X1'], ['H1.X2', 'G.N'],
    ]);
    expect(run(p, []).status[byTag(p, 'H1')].active).toBe(false);
    expect(run(p, ['SA1']).status[byTag(p, 'H1')].active).toBe(true);
  });
  it('khối phụ 53NO 61NC của contactor aux2', () => {
    const p = lampCircuit('contactor_aux2', '53', '54', '61', '62');
    const on = run(p, ['SA1']).status;
    expect(on[byTag(p, 'H1')].active).toBe(true);
    expect(on[byTag(p, 'H2')].active).toBe(false);
  });
});
