import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { compile } from '../src/simulation/plc';
import { make, TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;

describe('0.45 ngõ vào analog', () => {
  const build = (pos: number, program: string, vSrc = 10) =>
    make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: vSrc }, at: [0, 1] },
      { key: 'RP', type: 'pot', tag: 'RP1', params: { r: 10000, pos }, at: [1, 1] },
      { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program }, at: [2, 0] },
      { key: 'XA', type: 'plcx_ai4', tag: 'EXP1', params: {}, at: [2, 2] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4, 0] },
    ], [
      ['G.L', 'P.L'], ['G.N', 'P.N'],
      ['V.+', 'RP.A'], ['V.-', 'RP.B'], ['RP.W', 'XA.AI0'], ['V.-', 'XA.AIC'],
      ['G.L', 'P.1L'], ['P.Q0', 'H.X1'], ['H.X2', 'G.N'],
    ]);
  const read = (p: CircuitProject) => {
    const s = settle(p, createSim(p));
    const r = evaluate(p, s);
    return { lamp: r.status[idOf(p, 'HL1')].active, view: r.plc![idOf(p, 'PLC1')], label: r.status[idOf(p, 'EXP1')].label, msgs: r.messages.map((m) => m.text).join('|') };
  };
  it('biến trở 50% giữa 0 và 10 V cho khoảng 5 V ≈ 2048', () => {
    const r = read(build(50, 'Q0 = AI0 > 2000'));
    expect(r.view.analog[0].volts).toBeCloseTo(5, 1);
    expect(r.view.analog[0].raw).toBeGreaterThan(2040);
    expect(r.view.analog[0].raw).toBeLessThan(2056);
    expect(r.lamp).toBe(true);
    expect(r.label).toMatch(/AI0-AI3: 5\.0/);
  });
  it('biến trở 80% (tính từ đầu A, nối +) cho khoảng 2 V, so sánh với 2000 thì đèn tắt', () => {
    const r = read(build(80, 'Q0 = AI0 > 2000'));
    expect(r.view.analog[0].volts).toBeCloseTo(2, 1);
    expect(r.lamp).toBe(false);
  });
  it('AI đọc được trong biểu thức số (D0 = AI0 / 4)', () => {
    const r = read(build(0, 'D0 = AI0 / 4'));
    expect(r.view.regs[0].v).toBeGreaterThanOrEqual(1020);
    expect(r.view.regs[0].v).toBeLessThanOrEqual(1023);
  });
  it('nguồn 24 V vào AI thì báo ngoài thang và chặn ở 4095', () => {
    const r = read(build(0, 'D0 = AI0', 24));
    expect(r.view.analog[0].raw).toBe(4095);
    expect(r.msgs).toMatch(/ngoài thang 0-10 V/);
  });
  it('AI chỉ đọc, không gán được', () => {
    expect(compile('AI0 = 5').errors.length).toBe(1);
    expect(compile('D0 = AI3 + AI7').errors).toEqual([]);
    expect(compile('D0 = AI8').errors.length).toBe(1);
  });
});

describe('0.45 bộ đếm tốc độ cao HSC', () => {
  const build = (program: string) =>
    make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 1] },
      { key: 'GP', type: 'pulse_gen', tag: 'GP1', params: { freq: 1000 }, at: [1, 1] },
      { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program }, at: [2, 0] },
      { key: 'SB', type: 'pb_start', tag: 'SB1', at: [1, 0] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4, 0] },
    ], [
      ['G.L', 'P.L'], ['G.N', 'P.N'],
      ['V.+', 'GP.P'], ['V.-', 'GP.N'], ['GP.OUT', 'P.I0'], ['V.-', 'P.IC'],
      ['V.+', 'SB.13'], ['SB.14', 'P.I1'],
      ['G.L', 'P.1L'], ['P.Q0', 'H.X1'], ['H.X2', 'G.N'],
    ]);
  const prog = 'C1 = HSC(I0, I1, 1000)\nQ0 = C1';
  const run = (p: CircuitProject) => {
    let s = settle(p, createSim(p));
    return {
      on: () => { s = settle(p, setInput(s, idOf(p, 'GP1'), true)); },
      press: (v: boolean) => { s = settle(p, setInput(s, idOf(p, 'SB1'), v)); },
      wait: (sec: number) => { for (let t = 0; t < sec - 1e-9; t += 0.05) s = step(p, s, 0.05); },
      view: () => { const r = evaluate(p, s); return { lamp: r.status[idOf(p, 'HL1')].active, v: r.plc![idOf(p, 'PLC1')] }; },
    };
  };
  it('1000 Hz: sau 0,5 s đếm ~500, sau 1 s đạt 1000 và đèn sáng', () => {
    const r = run(build(prog));
    expect(r.view().v.counters[0].cv).toBe(0);
    r.on();
    r.wait(0.5);
    const mid = r.view();
    expect(mid.v.counters[0].cv).toBeGreaterThan(450);
    expect(mid.v.counters[0].cv).toBeLessThan(550);
    expect(mid.lamp).toBe(false);
    r.wait(0.6);
    expect(r.view().lamp).toBe(true);
    expect(r.view().v.counters[0].cv).toBeGreaterThanOrEqual(1000);
  });
  it('chưa bật phát xung thì không đếm; ngõ reset đưa về 0', () => {
    const r = run(build(prog));
    r.wait(1);
    expect(r.view().v.counters[0].cv).toBe(0);
    r.on();
    r.wait(0.4);
    expect(r.view().v.counters[0].cv).toBeGreaterThan(300);
    r.press(true);
    r.wait(0.1);
    expect(r.view().v.counters[0].cv).toBe(0);
    r.press(false);
    r.wait(0.2);
    expect(r.view().v.counters[0].cv).toBeGreaterThan(100);
  });
  it('cú pháp HSC kiểm tra ngõ xung và giá trị đặt', () => {
    expect(compile('C1 = HSC(I0, I1, 100000)').errors).toEqual([]);
    expect(compile('C1 = HSC(I0 AND I1, I1, 5)').errors.length).toBe(1);
    expect(compile('C1 = HSC(I5, I1, 5)').errors.length).toBe(1);
    expect(compile('C1 = HSC(I0, I1, 3000000000)').errors.length).toBe(1);
  });
});

describe('0.45 Modbus RTU giữa hai PLC', () => {
  const build = (opts: { swap?: boolean; baud2?: string; addr?: number } = {}) =>
    make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'P1', type: 'plc', tag: 'PLC1', params: { program: 'MBW(2, 0, I0)\nD2 = MBR(2, 1)\nQ0 = D2 > 0' }, at: [2, 0] },
      { key: 'P2', type: 'plc', tag: 'PLC2', params: { program: 'Q0 = D0 > 0\nD1 = I0' }, at: [2, 3] },
      { key: 'M1', type: 'plcx_485', tag: 'COM1', params: { host: 'PLC1', role: 'Master' }, at: [3, 0] },
      { key: 'M2', type: 'plcx_485', tag: 'COM2', params: { host: 'PLC2', role: 'Slave', addr: opts.addr ?? 2, baud: opts.baud2 ?? '9600' }, at: [3, 3] },
      { key: 'S1', type: 'pb_start', tag: 'SB1', at: [1, 0] },
      { key: 'S2', type: 'pb_start', tag: 'SB2', at: [1, 3] },
      { key: 'H1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [5, 0] },
      { key: 'H2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [5, 3] },
    ], [
      ['G.L', 'P1.L'], ['G.N', 'P1.N'], ['G.L', 'P2.L'], ['G.N', 'P2.N'], ['G.N', 'P1.IC'], ['G.N', 'P2.IC'],
      ['G.L', 'S1.13'], ['S1.14', 'P1.I0'], ['G.L', 'S2.13'], ['S2.14', 'P2.I0'],
      ['G.L', 'P1.1L'], ['P1.Q0', 'H1.X1'], ['H1.X2', 'G.N'],
      ['G.L', 'P2.1L'], ['P2.Q0', 'H2.X1'], ['H2.X2', 'G.N'],
      ['M1.A', 'M2.A'], opts.swap ? ['M1.B', 'M2.SG'] : ['M1.B', 'M2.B'],
    ]);
  const run = (p: CircuitProject) => {
    let s = settle(p, createSim(p));
    const read = () => { const r = evaluate(p, s); return { h1: r.status[idOf(p, 'HL1')].active, h2: r.status[idOf(p, 'HL2')].active, v1: r.plc![idOf(p, 'PLC1')], st: r.status, msgs: r.messages.map((m) => m.text).join('|') }; };
    return { read, press: (tag: string, v: boolean) => { s = settle(p, setInput(s, idOf(p, tag), v)); s = settle(p, step(p, s, 0.05)); s = settle(p, step(p, s, 0.05)); } };
  };
  it('SB1 ở PLC chủ ghi D0 của PLC tớ làm HL2 sáng; SB2 ở PLC tớ được chủ đọc làm HL1 sáng', () => {
    const r = run(build());
    r.press('SB1', true);
    expect(r.read().h2).toBe(true);
    expect(r.read().h1).toBe(false);
    r.press('SB2', true);
    expect(r.read().h1).toBe(true);
    expect(r.read().v1.modbus?.ok).toBe(true);
    r.press('SB1', false);
    r.press('SB2', false);
    expect(r.read().h2).toBe(false);
    expect(r.read().h1).toBe(false);
  });
  it('sai địa chỉ tớ, sai baud hoặc đấu hở dây B thì không thông', () => {
    for (const o of [{ addr: 5 }, { baud2: '19200' }, { swap: true }]) {
      const r = run(build(o));
      r.press('SB1', true);
      r.press('SB2', true);
      const x = r.read();
      expect(x.h1, JSON.stringify(o)).toBe(false);
      expect(x.h2, JSON.stringify(o)).toBe(false);
      expect(x.v1.modbus?.ok).toBe(false);
    }
  });
  it('PLC tớ ở STOP thì chủ báo mất liên lạc', () => {
    const p = build();
    let s = settle(p, createSim(p));
    s = settle(p, setInput(s, idOf(p, 'SB1'), true));
    s = settle(p, setInput(s, `${idOf(p, 'PLC2')}#stop`, true));
    s = settle(p, step(p, s, 0.05));
    const r = evaluate(p, s);
    expect(r.status[idOf(p, 'HL2')].active).toBe(false);
    expect(r.plc![idOf(p, 'PLC1')].modbus?.ok).toBe(false);
  });
  it('cú pháp MBW/MBR', () => {
    expect(compile('MBW(1, 5, D0 + 1)\nD1 = MBR(1, 5)').errors).toEqual([]);
    expect(compile('MBW(0, 5, D0)').errors.length).toBe(1);
    expect(compile('MBW(1, 40, D0)').errors.length).toBe(1);
    expect(compile('D1 = MBR(300, 1)').errors.length).toBe(1);
    expect(compile('IF I0 THEN D0 = MBR(2, 3)').errors).toEqual([]);
    expect(compile('D1 = MBR(2, 3)').reads).toEqual([{ slave: 2, reg: 3 }]);
  });
});

describe('0.45 mẫu Modbus', () => {
  it('mẫu plcmodbus dựng được và chủ-tớ chạy', () => {
    const p = TEMPLATES.find((t) => t.id === 'plcmodbus')!.build();
    let s = settle(p, createSim(p));
    s = settle(p, setInput(s, idOf(p, 'SB1'), true));
    s = settle(p, step(p, s, 0.05));
    s = settle(p, step(p, s, 0.05));
    expect(evaluate(p, s).status[idOf(p, 'HL2')].active).toBe(true);
  });
});
