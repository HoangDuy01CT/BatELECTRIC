import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const build = (program: string): CircuitProject => {
  const p = TEMPLATES.find((t) => t.id === 'plcblink')!.build();
  const id = idOf(p, 'PLC1');
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, program } } } };
};
class R {
  sim: SimState;
  plc: string;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
    this.plc = idOf(p, 'PLC1');
  }
  key(k: string, v: boolean) { this.sim = settle(this.p, setInput(this.sim, `${this.plc}#${k}`, v)); }
  lamp(tag: string) { return evaluate(this.p, this.sim).status[idOf(this.p, tag)].active; }
  view() { return evaluate(this.p, this.sim).plc![this.plc]; }
  wait(s: number) { for (let t = 0; t < s - 1e-9; t += 0.05) this.sim = step(this.p, this.sim, 0.05); }
}

describe('0.42 PLC: RUN/STOP và ép', () => {
  it('mặc định RUN, có giám sát', () => {
    const r = new R(build('Q0 = I0'));
    expect(r.view().mode).toBe('RUN');
    expect(r.view().inputs).toHaveLength(4);
  });
  it('ép ngõ vào I0 = 1 làm Q0 đóng, nhả ép thì ngắt', () => {
    const r = new R(build('Q0 = I0'));
    expect(r.lamp('HL1')).toBe(false);
    r.key('vI0', true); r.key('fI0', true);
    expect(r.lamp('HL1')).toBe(true);
    expect(r.view().inputs[0]).toEqual({ on: true, forced: true });
    r.key('fI0', false); r.key('vI0', false);
    expect(r.lamp('HL1')).toBe(false);
  });
  it('STOP ngắt mọi ngõ ra và xoá nhớ; RUN chạy lại', () => {
    const r = new R(build('Q0 = I0\nM0 = I0\nQ1 = M0'));
    r.key('vI0', true); r.key('fI0', true);
    expect(r.lamp('HL1')).toBe(true);
    r.key('stop', true);
    expect(r.view().mode).toBe('STOP');
    expect(r.lamp('HL1')).toBe(false);
    expect(r.lamp('HL2')).toBe(false);
    expect(evaluate(r.p, r.sim).status[r.plc].label).toMatch(/^STOP/);
    r.key('stop', false);
    expect(r.view().mode).toBe('RUN');
    expect(r.lamp('HL1')).toBe(true);
  });
  it('ép ngõ ra Q1 = 1 dù chương trình đặt 0, nhả thì về theo chương trình', () => {
    const r = new R(build('Q0 = I0'));
    r.key('vQ1', true); r.key('fQ1', true);
    expect(r.lamp('HL2')).toBe(true);
    expect(r.view().outputs[1]).toEqual({ on: true, forced: true });
    r.key('fQ1', false);
    expect(r.lamp('HL2')).toBe(false);
  });
  it('ép Q = 0 ngắt ngõ ra dù chương trình đóng; STOP thì ép Q không có tác dụng', () => {
    const r = new R(build('Q0 = 1'));
    r.key('vI0', true);
    expect(r.lamp('HL1')).toBe(true);
    r.key('vQ0', false); r.key('fQ0', true);
    expect(r.lamp('HL1')).toBe(false);
    r.key('fQ0', false);
    r.key('stop', true);
    r.key('vQ0', true); r.key('fQ0', true);
    expect(r.lamp('HL1')).toBe(false);
  });
  it('giám sát timer, counter, thanh ghi', () => {
    const r = new R(build('T1 = TON(I0, 2)\nC1 = CTU(I0, I1, 5)\nD0 = D0 + 1\nM3 = I0\nQ0 = T1'));
    r.key('vI0', true); r.key('fI0', true);
    r.wait(1);
    let v = r.view();
    expect(v.timers[0].name).toBe('T1');
    expect(v.timers[0].et).toBeGreaterThan(0.5);
    expect(v.timers[0].q).toBe(false);
    expect(v.mems[0]).toEqual({ name: 'M3', on: true });
    expect(v.regs[0].v).toBeGreaterThan(0);
    expect(v.counters[0].cv).toBe(1);
    r.wait(1.5);
    v = r.view();
    expect(v.timers[0].q).toBe(true);
    expect(v.outputs[0].on).toBe(true);
    r.key('stop', true);
    expect(r.view().timers[0].et).toBe(0);
    expect(r.view().counters[0].cv).toBe(0);
  });
});
