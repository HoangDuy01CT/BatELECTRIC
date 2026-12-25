import { describe, expect, it } from 'vitest';
import { createSim, evaluate, needsTick, setInput, settle, step } from '../src/simulation/engine';
import { DEVICES } from '../src/devices';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const tpl = () => TEMPLATES.find((t) => t.id === 'flasher')!.build();
const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
type S = ReturnType<typeof createSim>;
const withParam = (p: CircuitProject, tag: string, k: string, v: string | number): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, [k]: v } } } };
};
const on = (p: CircuitProject) => settle(p, setInput(settle(p, createSim(p)), idOf(p, 'SA1'), true));
const adv = (p: CircuitProject, s: S, secs: number, dt = 0.05) => {
  let sim = s;
  for (let t = 0; t < secs - 1e-9; t += dt) sim = step(p, sim, dt);
  return sim;
};
const lamps = (p: CircuitProject, s: S) => {
  const r = evaluate(p, s).status;
  return [r[idOf(p, 'HL1')].active, r[idOf(p, 'HL2')].active];
};

describe('timer đôi (nháy luân phiên)', () => {
  it('khai báo thiết bị: chân A1, A2, 15, 16, 18 và 2 thời gian', () => {
    const d = DEVICES.find((x) => x.type === 'timer_twin')!;
    expect(d.pins.map((p) => p.id).sort()).toEqual(['15', '16', '18', 'A1', 'A2']);
    expect(d.params.map((p) => p.key)).toEqual(expect.arrayContaining(['t1', 't2', 'start', 'cycles']));
    expect(d.shapes2d.length).toBeGreaterThan(40);
  });
  it('chưa có điện cuộn: tiếp điểm 15-16 nên đèn đỏ sáng, đèn xanh tắt', () => {
    const p = tpl();
    const s = settle(p, createSim(p));
    expect(lamps(p, s)).toEqual([false, true]);
  });
  it('bật SA1: HL1 sáng T1 = 1 s rồi HL2 sáng T2 = 2 s, lặp lại', () => {
    const p = tpl();
    let s = on(p);
    expect(lamps(p, s)).toEqual([true, false]);
    s = adv(p, s, 0.5);
    expect(lamps(p, s)).toEqual([true, false]);
    s = adv(p, s, 1); // 1,5 s
    expect(lamps(p, s)).toEqual([false, true]);
    s = adv(p, s, 1); // 2,5 s
    expect(lamps(p, s)).toEqual([false, true]);
    s = adv(p, s, 1); // 3,5 s: chu kỳ 2
    expect(lamps(p, s)).toEqual([true, false]);
    expect(needsTick(p, s)).toBe(true);
  });
  it('nhãn báo pha và thời gian còn lại', () => {
    const p = tpl();
    let s = adv(p, on(p), 0.5);
    const st = evaluate(p, s).status[idOf(p, 'KT1')];
    expect(st.label).toContain('T1');
    expect(st.flags).toMatchObject({ pwr: true, on: true });
    expect(Number(st.readout)).toBeCloseTo(0.5, 1);
    s = adv(p, s, 1);
    expect(evaluate(p, s).status[idOf(p, 'KT1')].label).toContain('T2');
  });
  it('bắt đầu bằng Nghỉ T2 trước', () => {
    const p = withParam(tpl(), 'KT1', 'start', 'Nghỉ T2 trước');
    let s = on(p);
    expect(lamps(p, s)).toEqual([false, true]);
    s = adv(p, s, 2.5);
    expect(lamps(p, s)).toEqual([true, false]);
  });
  it('số chu kỳ hữu hạn: hết thì dừng ở 15-16 và không cần tick nữa', () => {
    const p = withParam(tpl(), 'KT1', 'cycles', 2);
    let s = adv(p, on(p), 6.2);
    expect(lamps(p, s)).toEqual([false, true]);
    expect(evaluate(p, s).status[idOf(p, 'KT1')].label).toContain('Xong');
    expect(needsTick(p, s)).toBe(false);
  });
  it('mất điện cuộn thì reset, bật lại bắt đầu từ T1', () => {
    const p = tpl();
    let s = adv(p, on(p), 1.5);
    expect(lamps(p, s)).toEqual([false, true]);
    s = settle(p, setInput(s, idOf(p, 'SA1'), false));
    expect(lamps(p, s)).toEqual([false, true]);
    s = settle(p, setInput(s, idOf(p, 'SA1'), true));
    expect(lamps(p, s)).toEqual([true, false]);
  });
  it('đổi T1, T2 thì chu kỳ đổi theo: T1 = T2 = 0,5 s', () => {
    const p = withParam(withParam(tpl(), 'KT1', 't1', 0.5), 'KT1', 't2', 0.5);
    let s = adv(p, on(p), 0.3, 0.1);
    expect(lamps(p, s)).toEqual([true, false]);
    s = adv(p, s, 0.4, 0.1);
    expect(lamps(p, s)).toEqual([false, true]);
    s = adv(p, s, 0.5, 0.1);
    expect(lamps(p, s)).toEqual([true, false]);
  });
});
