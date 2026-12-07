import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import { DEVICES } from '../src/devices';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
class Run {
  sim: SimState;
  constructor(public p: CircuitProject) { this.sim = settle(p, createSim(p)); }
  st(tag: string) { return evaluate(this.p, this.sim).status[idOf(this.p, tag)]; }
  set(tag: string, v: boolean) { this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag), v)); }
  wait(s: number) { for (let t = 0; t < s - 1e-9; t += 0.1) this.sim = step(this.p, this.sim, 0.1); }
}
/** Nguồn 1 pha → thiết bị bảo vệ 2 cực (L ở chân 1, N ở chân 3) → bóng đèn. */
const lamp = (type: string, params: Record<string, string | number> = {}) =>
  make('bv', [
    { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
    { key: 'Q', type: type, tag: 'Q1', params, at: [1, 1] },
    { key: 'HL', type: 'bulb', tag: 'HL1', params: { voltage: 220, power: 100 }, at: [2, 2] },
  ], [['G.L', 'Q.1'], ['G.N', 'Q.3'], ['Q.2', 'HL.X1'], ['Q.4', 'HL.X2']]);

describe('thiết bị bảo vệ nhiều cực', () => {
  it('đủ biến thể 1P-4P', () => {
    const types = DEVICES.map((d) => d.type);
    for (const t of ['fuse2', 'fuse3', 'fuse4', 'mcb1', 'mcb2', 'mcb4', 'mcbk1', 'mcbk2', 'rcd1n', 'rcd2', 'rcd3', 'iso3', 'iso4', 'panel_main']) expect(types).toContain(t);
  });
  for (const t of ['mcb2', 'mcbk2', 'fuse2', 'rcd2', 'rcd1n', 'iso3', 'iso4', 'mcb4', 'fuse4']) {
    it(`${t}: dẫn điện khi đóng, hở khi cắt`, () => {
      const r = new Run(lamp(t));
      if (t === 'iso3') return; // chỉ 3 cực: đèn nối chân 4 không tồn tại
      const lit = () => r.st('HL1').active;
      if (t.startsWith('fuse')) { expect(lit()).toBe(true); return; }
      expect(lit()).toBe(true);
      r.set('Q1', false);
      expect(lit()).toBe(false);
      r.set('Q1', true);
      expect(lit()).toBe(true);
    });
  }
  it('cầu chì 2P đứt khi ngắn mạch', () => {
    const p = make('nm', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'Q', type: 'fuse2', tag: 'F1', params: { rating: 2 }, at: [1, 1] },
      { key: 'HL', type: 'bulb', tag: 'HL1', params: { voltage: 220, power: 2000 }, at: [2, 2] },
    ], [['G.L', 'F1.1'].map((x) => x.replace('F1', 'Q')) as [string, string], ['G.N', 'Q.3'], ['Q.2', 'HL.X1'], ['Q.4', 'HL.X2']]);
    const r = new Run(p);
    r.wait(30);
    expect(r.st('HL1').active).toBe(false);
  });
});

describe('băng tải', () => {
  const rig = (swap: boolean) =>
    make('bt', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'M', type: 'conveyor', tag: 'M1', at: [1, 1] },
    ], [['G.L1', 'M.U'], ['G.L2', swap ? 'M.W' : 'M.V'], ['G.L3', swap ? 'M.V' : 'M.W'], ['G.PE', 'M.PE']]);
  it('chạy thuận / nghịch theo thứ tự pha và có nhãn chiều', () => {
    const a = new Run(rig(false)).st('M1');
    const b = new Run(rig(true)).st('M1');
    expect(a.active).toBe(true);
    expect(b.active).toBe(true);
    expect(a.dir).not.toBe(b.dir);
    expect(a.label).toMatch(/Băng tải chạy (thuận|nghịch)/);
    expect(b.label).toMatch(/Băng tải chạy (thuận|nghịch)/);
  });
  it('không cấp điện thì dừng', () => {
    const p = rig(false);
    p.connections = [];
    expect(new Run(p).st('M1').active).toBe(false);
  });
});

describe('mẫu băng tải thuận / nghịch', () => {
  it('SB2 chạy một chiều, SB3 chạy chiều ngược lại', async () => {
    const { TEMPLATES } = await import('../src/simulation/templates');
    const p = TEMPLATES.find((t) => t.id === 'conveyor-rev')!.build();
    const r = new Run(p);
    r.set('SB2', true); r.set('SB2', false);
    const fwd = r.st('M1');
    expect(fwd.active).toBe(true);
    r.set('SB1', true); r.set('SB1', false);
    expect(r.st('M1').active).toBe(false);
    r.set('SB3', true); r.set('SB3', false);
    const rev = r.st('M1');
    expect(rev.active).toBe(true);
    expect(rev.dir).toBe(-fwd.dir!);
  });
});
