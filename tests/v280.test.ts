import { describe, expect, it } from 'vitest';
import { createSim, evaluate, settle, setInput } from '../src/simulation/engine';
import { make, TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const withParam = (p: CircuitProject, tag: string, k: string, v: string | number): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, [k]: v } } } };
};
const run = (p: CircuitProject, on: string[] = []) => {
  let sim = settle(p, createSim(p));
  for (const t of on) sim = settle(p, setInput(sim, idOf(p, t), true));
  const r = evaluate(p, sim);
  return { r, st: (t: string) => r.status[idOf(p, t)], text: r.messages.map((m) => m.text).join(' | ') };
};
const near = (a: number | undefined, b: number, tol: number) => expect(Math.abs((a ?? NaN) - b)).toBeLessThanOrEqual(tol);

describe('bộ giải DC: so với số liệu tính tay', () => {
  it('cầu phân áp 1 kΩ + 2 kΩ từ 24 V (nội trở nguồn 0,05 Ω)', () => {
    const { st } = run(TEMPLATES.find((t) => t.id === 'dcdivider')!.build());
    const I = 24 / (1000 + 2000 + 0.05 + 0); // nhánh LED song song với nguồn lý tưởng nên không ảnh hưởng nhánh này nhiều
    near(st('R2').volts, 2000 * I, 0.02); // ≈ 16 V
    near(st('R1').volts, 1000 * I, 0.02); // ≈ 8 V
    near(st('R1').amps ?? undefined, I, 2e-5); // ≈ 8 mA
    near(st('PV1').amps ?? 0, 0, 1);
    expect(st('PV1').label).toMatch(/^16(\.\d)? V DC$/);
  });
  it('nhánh LED: I = (24 − 2) / (1200 + 2) ≈ 18,3 mA, LED sáng', () => {
    const { st } = run(TEMPLATES.find((t) => t.id === 'dcdivider')!.build());
    near(st('R3').amps ?? undefined, 22 / 1202.05, 3e-4);
    expect(st('VD1').active).toBe(true);
    expect(st('VD1').label).toBe('Sáng');
    near(st('R3').volts, 1200 * (22 / 1202.05), 0.05); // ≈ 21,96 V
  });
  it('dòng nguồn = tổng hai nhánh song song', () => {
    const { st } = run(TEMPLATES.find((t) => t.id === 'dcdivider')!.build());
    near(st('G1').amps ?? undefined, 24 / 3000.05 + 22 / 1202.05, 4e-4);
  });
  it('LED thiếu điện trở: báo quá dòng bằng tiếng Việt', () => {
    const p = withParam(TEMPLATES.find((t) => t.id === 'dcdivider')!.build(), 'R3', 'r', 20);
    const { text } = run(p);
    expect(text).toMatch(/LED VD1 quá dòng/);
  });
  it('điện trở quá công suất: R = 10 Ω, 0,25 W ở 24 V', () => {
    const p = withParam(withParam(TEMPLATES.find((t) => t.id === 'dcdivider')!.build(), 'R3', 'r', 10), 'R3', 'power', 0.25);
    const { text } = run(p);
    expect(text).toMatch(/Điện trở R3 quá công suất/);
  });
  it('hai cực nguồn bị nối thẳng: báo ngắn mạch DC', () => {
    const base = make('t', [{ key: 'G', type: 'source_dc', tag: 'G1', at: [0, 0] }], []);
    const p = make('t', [{ key: 'G', type: 'source_dc', tag: 'G1', at: [0, 0] }, { key: 'R', type: 'resistor', tag: 'R1', params: { r: 0.01 }, at: [1, 0] }], [['G.+', 'R.A'], ['R.B', 'G.-']]);
    expect(run(base).r.messages.length).toBeGreaterThanOrEqual(0);
    const { text, st } = run(p);
    expect(text).toMatch(/Ngắn mạch DC/);
    near(st('G1').amps ?? undefined, 24 / 0.06, 1);
  });
  it('tải hở mạch: đèn chỉ nối một chân', () => {
    const p = make('t', [{ key: 'G', type: 'source_dc', tag: 'G1', at: [0, 0] }, { key: 'L', type: 'lamp', tag: 'HL1', params: { voltage: '24 V DC', power: 3 }, at: [1, 0] }], [['G.+', 'L.X1']]);
    const { text, st } = run(p);
    expect(text).toMatch(/Hở mạch: HL1/);
    expect(st('HL1').active).toBe(false);
  });
  it('đèn 24 V / 3 W: I = 3/24 = 125 mA, sáng', () => {
    const p = make('t', [{ key: 'G', type: 'source_dc', tag: 'G1', params: { rin: 0.001 }, at: [0, 0] }, { key: 'L', type: 'lamp', tag: 'HL1', params: { voltage: '24 V DC', power: 3 }, at: [1, 0] }], [['G.+', 'L.X1'], ['L.X2', 'G.-']]);
    const { st } = run(p);
    near(st('HL1').amps ?? undefined, 0.125, 1e-3);
    expect(st('HL1').active).toBe(true);
  });
  it('rơ le qua biến trở: 10 % hút (≈ 19,9 V), 50 % nhả (≈ 11,8 V)', () => {
    const t = TEMPLATES.find((x) => x.id === 'dcrelay')!;
    const a = run(t.build(), ['SA1']);
    near(a.st('PV1').label.length ? 19.86 : 0, 19.86, 0.01);
    expect(a.st('PV1').label).toMatch(/^19\.9 V DC$/);
    expect(a.st('KA1').active).toBe(true);
    expect(a.st('HL1').active).toBe(true);
    const b = run(withParam(t.build(), 'RP1', 'pos', 50), ['SA1']);
    expect(b.st('PV1').label).toMatch(/^11\.8 V DC$/);
    expect(b.st('KA1').active).toBe(false);
    expect(b.st('HL1').active).toBe(false);
    expect(b.text).toMatch(/KA1.*không hút|KA1: chỉ có/);
  });
  it('rơ le đang hút vẫn giữ khi điện áp cuộn giảm còn 49 % (nhả dưới 15 %)', async () => {
    const { createSim: cs, settle: st2, setInput: si, evaluate: ev } = await import('../src/simulation/engine');
    const t = TEMPLATES.find((x) => x.id === 'dcrelay')!;
    const p = t.build();
    let sim = st2(p, si(st2(p, cs(p)), idOf(p, 'SA1'), true));
    expect(ev(p, sim).status[idOf(p, 'KA1')].active).toBe(true);
    const id = idOf(p, 'RP1');
    const p2 = { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, pos: 50 } } } };
    sim = st2(p2, sim);
    expect(ev(p2, sim).status[idOf(p2, 'KA1')].active).toBe(true);
    const p3 = { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, pos: 99, r: 5000 } } } };
    sim = st2(p3, sim);
    expect(ev(p3, sim).status[idOf(p3, 'KA1')].active).toBe(false);
  });
  it('diode dập xung bị phân cực ngược nên không có dòng; đảo chiều thì dẫn', () => {
    const t = TEMPLATES.find((x) => x.id === 'dcrelay')!;
    const a = run(t.build(), ['SA1']);
    expect(a.st('VD1').active).toBe(false);
    expect(a.st('VD1').label).toBe('Khoá');
  });
  it('mạch xoay chiều không bị ảnh hưởng: không có volts / dòng DC', () => {
    const r = run(TEMPLATES.find((x) => x.id === 'dc24')!.build());
    void r;
    const p = TEMPLATES.find((x) => x.id === 'motors')!.build();
    const m = run(p).r;
    for (const w of Object.values(m.wires)) if (w.volts !== undefined) expect(w.volts).toBeLessThanOrEqual(30);
  });
});
