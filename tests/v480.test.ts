import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { make, TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const id = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const sim = (p: CircuitProject, s0 = settle(p, createSim(p))) => {
  let s = s0;
  return {
    get s() { return s; },
    wait(sec: number) { for (let t = 0; t < sec - 1e-9; t += 0.05) s = settle(p, step(p, s, 0.05)); },
    set(tag: string, key: string, v: boolean) { s = settle(p, setInput(s, key === '' ? id(p, tag) : `${id(p, tag)}${key}`, v)); },
    feed() { this.set('M1', ':1', true); this.set('M1', ':1', false); },
    st(tag: string) { return evaluate(p, s).status[id(p, tag)]; },
    belt() { return s.belt![id(p, 'M1')]; },
  };
};

const manual = (params: Record<string, string | number> = {}): CircuitProject =>
  make('t', [
    { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
    { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 2] },
    { key: 'M', type: 'conveyor_sort', tag: 'M1', params, at: [2, 0] },
    { key: 'SB', type: 'pb_start', tag: 'SB1', at: [1, 2] },
    { key: 'H1', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [5, 0] },
    { key: 'H2', type: 'lamp', tag: 'HL2', params: { voltage: 24 }, at: [5, 2] },
    { key: 'H3', type: 'lamp', tag: 'HL3', params: { voltage: 24 }, at: [5, 4] },
  ], [
    ['G.L1', 'M.U'], ['G.L2', 'M.V'], ['G.L3', 'M.W'], ['G.PE', 'M.PE'],
    ['V.+', 'M.P'], ['V.-', 'M.N'],
    ['V.+', 'SB.13'], ['SB.14', 'M.Y1'], ['M.Y2', 'V.-'],
    ['M.O3', 'H1.X1'], ['H1.X2', 'V.-'],
    ['M.LS1', 'H2.X1'], ['H2.X2', 'V.-'],
    ['M.LS2', 'H3.X1'], ['H3.X2', 'V.-'],
  ] as [string, string][]);

describe('0.48 băng tải phân loại: bộ gạt, băng nhánh', () => {
  it('công tắc hành trình: LS1 đóng khi thụt, LS2 đóng khi cuộn Y1 có điện và cần duỗi hết', () => {
    const r = sim(manual());
    expect(r.st('HL2').active).toBe(true);
    expect(r.st('HL3').active).toBe(false);
    r.set('SB1', '', true);
    r.wait(0.2);
    expect(r.st('HL2').active).toBe(false);
    r.wait(0.5);
    expect(r.st('HL3').active).toBe(true);
    expect(r.belt().p).toBe(1);
    r.set('SB1', '', false);
    r.wait(0.6);
    expect(r.st('HL2').active).toBe(true);
  });
  it('gạt đúng lúc thì thùng xuống băng nhánh, chạy tới S3 và được đếm', () => {
    const r = sim(manual({ drum: 0.1 }));
    r.feed();
    r.set('SB1', '', true);
    r.wait(12);
    const b = r.belt();
    expect(b.pushed).toBe(1);
    expect(b.cntB).toBe(1);
    expect(b.cnt).toBe(0);
  });
  it('không gạt thì thùng đi hết băng chính, nhánh trống', () => {
    const r = sim(manual());
    r.feed();
    r.wait(12);
    const b = r.belt();
    expect(b.pushed).toBe(0);
    expect(b.cnt).toBe(1);
    expect(b.branch).toEqual([]);
  });
});

describe('0.48 mẫu PLC phân loại dùng encoder', () => {
  const t = () => {
    const p = TEMPLATES.find((x) => x.id === 'conveyorsort')!.build();
    p.devices[id(p, 'M1')].params.autofeed = 0;
    return p;
  };
  it('mẫu có sẵn và PLC gạt thùng theo số xung encoder khi bật chọn gạt', () => {
    const p = t();
    const r = sim(p);
    r.set('SB2', '', true);
    r.set('SB2', '', false);
    r.set('SA1', '', true);
    r.feed();
    r.wait(14);
    expect(r.belt().pushed).toBe(1);
    expect(r.belt().cntB).toBe(1);
  });
  it('tắt công tắc gạt thì thùng đi thẳng', () => {
    const p = t();
    const r = sim(p);
    r.set('SB2', '', true);
    r.set('SB2', '', false);
    r.feed();
    r.wait(14);
    expect(r.belt().pushed).toBe(0);
    expect(r.belt().cnt).toBe(1);
  });
  it('xung encoder tỉ lệ với quãng đường: băng chạy 4 s đếm xấp xỉ vận tốc × thời gian × xung/mét', () => {
    const p = t();
    const r = sim(p);
    r.set('SB2', '', true);
    r.set('SB2', '', false);
    r.wait(4);
    const view = evaluate(p, r.s).plc![id(p, 'PLC1')];
    const cv = view.counters[0].cv;
    const expected = (0.2531 * 3.6 * 600) / (Math.PI * 0.1);
    expect(cv).toBeGreaterThan(expected * 0.7);
    expect(cv).toBeLessThan(expected * 1.3);
  });
});
