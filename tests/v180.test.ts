import { describe, expect, it } from 'vitest';
import { DEVICES } from '../src/devices';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';

const TYPES = ['contactor', 'relay', 'timer', 'timer_multi', 'ssr', 'safety_relay', 'pulse_relay', 'plc', 'plc_dio', 'plc_aio'];

describe('hình 2D điều khiển vẽ lại (0.18.0)', () => {
  for (const t of TYPES) {
    it(`${t}: có hình, mỗi chân có cực đồng và vẫn giữ mã chân`, () => {
      const d = DEVICES.find((x) => x.type === t)!;
      expect(d.shapes2d.length).toBeGreaterThan(10);
      expect(d.pins.length).toBeGreaterThan(3);
      const circles = d.shapes2d.filter((s) => s.t === 'circle').length;
      expect(circles).toBeGreaterThanOrEqual(d.pins.length);
    });
  }

  it('contactor, rơ-le, timer có phần hình đổi theo trạng thái hoạt động', () => {
    for (const t of ['contactor', 'relay', 'timer', 'ssr', 'pulse_relay']) {
      const d = DEVICES.find((x) => x.type === t)!;
      expect(d.shapes2d.some((s) => s.show === 'on' || s.show === 'off' || (s as { on?: unknown }).on), t).toBe(true);
    }
  });

  it('PLC báo bit I0-I3 và Q0-Q3 để đèn ngõ vào/ngõ ra sáng đúng', () => {
    const p = TEMPLATES.find((t) => t.id === 'plcmotor')!.build();
    const sb2 = Object.values(p.devices).find((d) => d.tag === 'SB2')!.id;
    const plc = Object.values(p.devices).find((d) => d.tag === 'PLC1')!.id;
    let sim = settle(p, createSim(p));
    sim = settle(p, setInput(sim, sb2, true));
    const st = evaluate(p, sim).status[plc];
    expect(st.bits).toHaveLength(8);
    expect(st.bits!.slice(0, 4).some(Boolean) || st.bits!.slice(4).some(Boolean)).toBe(true);
    const led = DEVICES.find((x) => x.type === 'plc')!.shapes2d.filter((s) => (s as { btn?: number }).btn);
    expect(led.map((s) => (s as { btn: number }).btn).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
