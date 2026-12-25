import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';

const build = (params: Record<string, unknown>) =>
  make('t', [
    { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
    { key: 'P', type: 'plc', tag: 'PLC1', params: { program: 'C1 = CTU(I0, I1, 5)\nD0 = D0 + 0\nM16 = I0 OR M16\nQ0 = C1.CV >= 2', ...params }, at: [2, 0] },
    { key: 'S', type: 'pb_start', tag: 'SB1', at: [1, 0] },
  ], [['G.L', 'P.L'], ['G.N', 'P.N'], ['G.N', 'P.IC'], ['G.L', 'S.13'], ['S.14', 'P.I0']]);
const id = (p: ReturnType<typeof build>, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;

function pulses(p: ReturnType<typeof build>, n: number) {
  let s = settle(p, createSim(p));
  const sb = id(p, 'SB1');
  for (let i = 0; i < n; i++) {
    s = settle(p, setInput(s, sb, true)); s = settle(p, step(p, s, 0.05));
    s = settle(p, setInput(s, sb, false)); s = settle(p, step(p, s, 0.05));
  }
  return s;
}
const cv = (p: ReturnType<typeof build>, s: ReturnType<typeof createSim>) => evaluate(p, s).plc![id(p, 'PLC1')].counters[0]?.cv;

describe('0.46 nhớ khi mất điện và watchdog', () => {
  it('không bật nhớ: STOP rồi RUN thì bộ đếm về 0', () => {
    const p = build({ retain: 'Không' });
    let s = pulses(p, 3);
    expect(cv(p, s)).toBe(3);
    s = settle(p, setInput(s, `${id(p, 'PLC1')}#stop`, true));
    s = settle(p, setInput(s, `${id(p, 'PLC1')}#stop`, false));
    expect(cv(p, s)).toBe(0);
  });
  it('bật nhớ: STOP rồi RUN giữ nguyên bộ đếm và M16', () => {
    const p = build({ retain: 'Có' });
    let s = pulses(p, 3);
    s = settle(p, setInput(s, `${id(p, 'PLC1')}#stop`, true));
    expect(cv(p, s)).toBe(0);
    s = settle(p, setInput(s, `${id(p, 'PLC1')}#stop`, false));
    expect(cv(p, s)).toBe(3);
    expect(evaluate(p, s).plc![id(p, 'PLC1')].bools.Q0).toBe(true);
  });
  it('watchdog nhỏ hơn thời gian quét thì PLC dừng và báo lỗi', () => {
    const p = build({ wdt: 0.35 });
    const s = settle(p, createSim(p));
    const r = evaluate(p, s);
    expect(r.plc![id(p, 'PLC1')].mode).toBe('STOP');
    expect(r.messages.some((m) => /WATCHDOG/.test(m.text))).toBe(true);
    const p2 = build({ wdt: 50 });
    expect(evaluate(p2, settle(p2, createSim(p2))).plc![id(p2, 'PLC1')].mode).toBe('RUN');
  });
});
