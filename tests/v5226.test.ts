import { describe, it, expect } from 'vitest';
import { createSim, evaluate, settle, step } from '../src/simulation/engine';
import { addConnection, addDevice, createProject, setParam } from '../src/model/circuit';
import type { CircuitProject, PinRef } from '../src/model/types';

const mk = (types: string[]) => {
  let p = createProject('t');
  const ids: Record<string, string> = {};
  for (const t of types) { const r = addDevice(p, t, 'view2d', {}); p = r.project; ids[t] = r.id; }
  return { p, ids };
};
const pr = (deviceId: string, pinId: string): PinRef => ({ deviceId, pinId });
const wire = (p: CircuitProject, a: PinRef, b: PinRef) => addConnection(p, a, b).project;
const run = (p: CircuitProject, s: number) => { let sim = settle(p, createSim(p)); for (let t = 0; t < s; t += 0.1) sim = step(p, sim, 0.1); return sim; };

describe('0.52.26 PID và bộ chuyển đổi tín hiệu', () => {
  it('PID đưa nhiệt độ lò lên gần SV và giữ ổn định', () => {
    const { p: p0, ids } = mk(['source_ac3', 'pid', 'temperature', 'resistor']);
    let p = p0;
    const src = Object.values(p.devices).find((d) => d.type === 'source_ac3')!.id;
    p = wire(p, pr(src, 'L1'), pr(ids.pid, 'L')); p = wire(p, pr(src, 'N'), pr(ids.pid, 'N'));
    p = wire(p, pr(ids.temperature, '1'), pr(ids.pid, 'PV+')); p = wire(p, pr(ids.temperature, '2'), pr(ids.pid, 'PV-'));
    p = wire(p, pr(ids.resistor, 'A'), pr(ids.pid, 'OUT+')); p = wire(p, pr(ids.resistor, 'B'), pr(ids.pid, 'OUT-'));
    p = setParam(p, ids.pid, 'sp', 100);
    const sim = run(p, 420);
    const st = evaluate(p, sim).status[ids.pid];
    const T = sim.heat[`${ids.temperature}#T`];
    expect(Math.abs(T - 100)).toBeLessThan(5);
    expect(st.label).toContain('PV');
    expect(st.flags?.pwr).toBe(true);
    expect(evaluate(p, sim).status[ids.temperature].readout).toBeDefined();
  });
  it('quá nhiệt thì đóng AL1-ALC và báo động', () => {
    const { p: p0, ids } = mk(['source_ac3', 'pid', 'temperature']);
    let p = p0;
    const src = Object.values(p.devices).find((d) => d.type === 'source_ac3')!.id;
    p = wire(p, pr(src, 'L1'), pr(ids.pid, 'L')); p = wire(p, pr(src, 'N'), pr(ids.pid, 'N'));
    p = wire(p, pr(ids.temperature, '1'), pr(ids.pid, 'PV+')); p = wire(p, pr(ids.temperature, '2'), pr(ids.pid, 'PV-'));
    p = setParam(p, ids.temperature, 'temperature', 150); p = setParam(p, ids.pid, 'sp', 100); p = setParam(p, ids.pid, 'alarm', 10);
    const sim = run(p, 1);
    expect(evaluate(p, sim).status[ids.pid].flags?.al).toBe(true);
  });
  it('chưa nối cảm biến thì không có PV và có cảnh báo', () => {
    const { p: p0, ids } = mk(['source_ac3', 'pid']);
    let p = p0;
    const src = Object.values(p.devices).find((d) => d.type === 'source_ac3')!.id;
    p = wire(p, pr(src, 'L1'), pr(ids.pid, 'L')); p = wire(p, pr(src, 'N'), pr(ids.pid, 'N'));
    const sim = run(p, 1);
    expect(evaluate(p, sim).status[ids.pid].label).toContain('không có PV');
  });
  it('bộ chuyển đổi PT100 0-200 °C ra 4-20 mA: 100 °C = 12 mA', () => {
    const { p: p0, ids } = mk(['source_dc', 'converter', 'temperature']);
    let p = p0;
    p = wire(p, pr(ids.source_dc, '+'), pr(ids.converter, '24V')); p = wire(p, pr(ids.source_dc, '-'), pr(ids.converter, '0V'));
    p = wire(p, pr(ids.temperature, '1'), pr(ids.converter, 'IN+')); p = wire(p, pr(ids.temperature, '2'), pr(ids.converter, 'IN-'));
    p = setParam(p, ids.temperature, 'temperature', 100);
    const st = evaluate(p, run(p, 0.5)).status[ids.converter];
    expect(st.readout).toBe('12.00 mA');
    expect(st.tone).toBe('ok');
  });
  it('bộ chuyển đổi sai loại đầu dò thì cảnh báo', () => {
    const { p: p0, ids } = mk(['source_dc', 'converter', 'temperature']);
    let p = p0;
    p = wire(p, pr(ids.source_dc, '+'), pr(ids.converter, '24V')); p = wire(p, pr(ids.source_dc, '-'), pr(ids.converter, '0V'));
    p = wire(p, pr(ids.temperature, '1'), pr(ids.converter, 'IN+')); p = wire(p, pr(ids.temperature, '2'), pr(ids.converter, 'IN-'));
    p = setParam(p, ids.temperature, 'kind', 'Cặp nhiệt K');
    const r = evaluate(p, run(p, 0.5));
    expect(r.messages.map((m) => m.text).join('|')).toContain('đầu dò là');
  });
});
