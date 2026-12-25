import { describe, expect, it } from 'vitest';
import { createSim, evaluate, replaceDevice, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  get(tag: string) {
    return evaluate(this.p, this.sim).status[idOf(this.p, tag)];
  }
  msgs() {
    return evaluate(this.p, this.sim).messages.map((m) => m.text).join(' | ');
  }
  set(tag: string, v: boolean) {
    this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag), v));
  }
  tap(tag: string) {
    this.set(tag, true);
    this.set(tag, false);
  }
  wait(s: number, dt = 0.05) {
    for (let t = 0; t < s - 1e-9; t += dt) this.sim = step(this.p, this.sim, dt);
  }
  trip(tag: string) {
    return this.sim.trips?.[idOf(this.p, tag)];
  }
}
const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
};
const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const direct = (m: Record<string, string | number> = {}, fr: Record<string, string | number> = { autoTrip: 'Tắt' }) =>
  withParams(withParams(withParams(tpl('direct'), 'M1', m), 'FR1', fr), 'QF1', { rating: 63 });

describe('dòng khởi động động cơ theo thời gian', () => {
  it('giữ mức khởi động đến ~80 % thời gian rồi giảm dần về dòng chạy', () => {
    const r = new Run(withParams(direct(), 'M1', { startTime: 4 }));
    r.tap('SB2');
    const a0 = r.get('M1').amps!;
    r.wait(2);
    const a2 = r.get('M1').amps!;
    r.wait(1.6); // 3,6 s = 90 % thời gian khởi động
    const a36 = r.get('M1').amps!;
    r.wait(1);
    const run = r.get('M1').amps!;
    expect(a0).toBeGreaterThan(run * 6);
    expect(a2).toBeCloseTo(a0, 1);
    expect(a36).toBeLessThan(a0 * 0.7);
    expect(a36).toBeGreaterThan(run * 1.5);
    expect(r.get('M1').starting).toBe(false);
  });
});

describe('tốc độ có độ trượt', () => {
  it('4 cực, trượt 4 %, đầy tải: 1440 vg/ph; 2 cực: 2880; non tải trượt ít hơn', () => {
    const r = new Run(direct());
    r.tap('SB2');
    r.wait(3);
    expect(r.get('M1').rpm).toBe(1440);
    expect(r.get('M1').label).toContain('1440 vg/ph');
    const r2 = new Run(direct({ poles: '2' }));
    r2.tap('SB2');
    r2.wait(3);
    expect(r2.get('M1').rpm).toBe(2880);
    const r3 = new Run(direct({ load: 50 }));
    r3.tap('SB2');
    r3.wait(3);
    expect(r3.get('M1').rpm).toBe(1470);
  });
  it('đang khởi động thì tốc độ chưa lên đủ', () => {
    const r = new Run(direct());
    r.tap('SB2');
    r.wait(0.5);
    expect(r.get('M1').rpm!).toBeLessThan(600);
  });
});

describe('kẹt rôto và cháy động cơ', () => {
  it('kẹt rôto: không quay, dòng giữ mức khởi động mãi', () => {
    const r = new Run(direct({ jam: 'Kẹt rôto' }));
    r.tap('SB2');
    r.wait(6);
    const s = r.get('M1');
    expect(s.rpm).toBe(0);
    expect(s.starting).toBe(true);
    expect(s.label).toContain('KẸT RÔTO');
    expect(s.amps!).toBeGreaterThan(20);
  });
  it('không có rơ le nhiệt: kẹt rôto kéo dài thì cháy, mất dòng, báo HỎNG', () => {
    const r = new Run(direct({ jam: 'Kẹt rôto' }));
    r.tap('SB2');
    r.wait(10);
    expect(r.trip('M1')).toBeUndefined();
    expect(r.msgs()).toContain('đang nóng lên');
    r.wait(15);
    expect(r.trip('M1')).toMatch(/^HỎNG/);
    const s = r.get('M1');
    expect(s.label).toContain('HỎNG');
    expect(s.active).toBe(false);
    expect(s.flags?.fail).toBe(true);
    expect(s.amps ?? 0).toBe(0);
  });
  it('rơ le nhiệt đặt đúng nhảy trước khi cháy', () => {
    const r = new Run(direct({ jam: 'Kẹt rôto' }, { autoTrip: 'Theo dòng thật', setting: 4.5 }));
    r.tap('SB2');
    r.wait(30);
    expect(r.trip('FR1')).toMatch(/quá tải/);
    expect(r.trip('M1')).toBeUndefined();
  });
  it('cấp cách điện H chịu lâu hơn cấp B', () => {
    const burnTime = (insul: string) => {
      const r = new Run(direct({ jam: 'Kẹt rôto', insul }));
      r.tap('SB2');
      let t = 0;
      while (!r.trip('M1') && t < 100) {
        r.wait(0.5);
        t += 0.5;
      }
      return t;
    };
    expect(burnTime('H')).toBeGreaterThan(burnTime('B') * 1.5);
  });
  it('tuỳ chọn "chỉ cảnh báo" thì không cháy; thay động cơ mới sau khi cháy', () => {
    const w = new Run(direct({ jam: 'Kẹt rôto', burn: 'Không (chỉ cảnh báo)' }));
    w.tap('SB2');
    w.wait(40);
    expect(w.trip('M1')).toBeUndefined();
    const r = new Run(direct({ jam: 'Kẹt rôto' }));
    r.tap('SB2');
    r.wait(30);
    expect(r.trip('M1')).toMatch(/^HỎNG/);
    r.sim = replaceDevice(r.sim, idOf(r.p, 'M1'));
    expect(r.trip('M1')).toBeUndefined();
  });
  it('khởi động bình thường nhiều lần không làm cháy, và nguội đi khi dừng', () => {
    const r = new Run(direct());
    for (let i = 0; i < 5; i++) {
      r.tap('SB2');
      r.wait(3);
      r.tap('SB1');
      r.wait(30);
    }
    expect(r.trip('M1')).toBeUndefined();
    expect(Object.keys(r.sim.i2t).filter((k) => k.startsWith('m:'))).toHaveLength(0);
  });
});

describe('khởi động mềm: giới hạn dòng', () => {
  const ampsAtMid = (ilim: number) => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { ilim, rampUp: 6, kick: 40 }));
    r.set('SA1', true);
    r.wait(2.5);
    return r.get('M1').amps!;
  };
  it('giới hạn dòng 2 × In cho dòng thấp hơn 3,5 × In', () => {
    const lo = ampsAtMid(2);
    const hi = ampsAtMid(3.5);
    expect(lo).toBeLessThan(hi);
  });
});
