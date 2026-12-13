import { describe, expect, it } from 'vitest';
import { createSim, evaluate, resetFault, setInput, settle, step } from '../src/simulation/engine';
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
  wait(s: number, dt = 0.05) {
    for (let t = 0; t < s - 1e-9; t += dt) this.sim = step(this.p, this.sim, dt);
  }
  trip(tag: string) {
    return this.sim.trips?.[idOf(this.p, tag)];
  }
  reset(tag: string) {
    this.sim = settle(this.p, resetFault(this.sim, idOf(this.p, tag)));
  }
}
const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
};
const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();

describe('biến tần: bảo vệ quá tải, quá dòng', () => {
  it('đúng công suất: chạy bình thường lâu dài, không báo lỗi', () => {
    const r = new Run(tpl('vfd'));
    r.set('SA1', true);
    r.wait(120);
    expect(r.trip('INV1')).toBeUndefined();
    expect(r.get('M1').active).toBe(true);
  });
  it('biến tần nhỏ hơn động cơ: quá tải OL sau một thời gian, động cơ dừng, đèn lỗi, reset chạy lại', () => {
    const r = new Run(withParams(tpl('vfd'), 'INV1', { power: 1.5, frequency: 50 }));
    r.set('SA1', true);
    r.wait(2);
    expect(r.trip('INV1')).toBeUndefined();
    r.wait(120);
    expect(r.trip('INV1')).toMatch(/^LỖI OL/);
    expect(r.get('M1').active).toBe(false);
    expect(r.get('INV1').tripped).toBe(true);
    expect(r.msgs()).toContain('LỖI OL');
    r.reset('INV1');
    expect(r.trip('INV1')).toBeUndefined();
    r.wait(1);
    expect(r.get('M1').active).toBe(true);
  });
  it('quá tải càng lớn thì báo lỗi càng nhanh', () => {
    const t = (pw: number) => {
      const r = new Run(withParams(tpl('vfd'), 'INV1', { power: pw, frequency: 50 }));
      r.set('SA1', true);
      let s = 0;
      while (!r.trip('INV1') && s < 300) {
        r.wait(1);
        s++;
      }
      return s;
    };
    expect(t(1.5)).toBeLessThan(t(1.6));
  });
  it('động cơ kẹt rôto sau biến tần: quá dòng OC ngay', () => {
    const r = new Run(withParams(tpl('vfd'), 'M1', { jam: 'Kẹt rôto' }));
    r.set('SA1', true);
    r.wait(0.5);
    expect(r.trip('INV1')).toMatch(/^LỖI OC/);
    expect(r.trip('M1')).toBeUndefined();
  });
  it('tắt bảo vệ thì không báo lỗi; mất điện vào thì lỗi tự xoá', () => {
    const off = new Run(withParams(tpl('vfd'), 'INV1', { power: 1.5, ocprot: 'Tắt' }));
    off.set('SA1', true);
    off.wait(120);
    expect(off.trip('INV1')).toBeUndefined();
    const r = new Run(withParams(tpl('vfd'), 'M1', { jam: 'Kẹt rôto' }));
    r.set('SA1', true);
    r.wait(0.5);
    expect(r.trip('INV1')).toBeDefined();
    r.set('QF1', false);
    r.wait(0.5);
    expect(r.trip('INV1')).toBeUndefined();
  });
});

describe('khởi động mềm: giảm tốc mềm và quá nhiệt', () => {
  it('nhả RUN khi đã chạy: điện áp hạ dần trong rampDown rồi cắt', () => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { rampUp: 2, rampDown: 4, kick: 30 }));
    r.set('SA1', true);
    r.wait(3);
    expect(r.get('QS1').label).toMatch(/Hết tăng tốc/);
    r.set('SA1', false);
    expect(r.get('M1').active).toBe(true);
    const a = r.get('M1').rpm!;
    r.wait(2);
    expect(r.get('QS1').label).toMatch(/Giảm tốc mềm/);
    const b = r.get('M1').rpm!;
    expect(b).toBeLessThan(a);
    r.wait(3);
    expect(r.get('M1').active).toBe(false);
  });
  it('rampDown = 0: cắt ngay như trước', () => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { rampUp: 2, rampDown: 0 }));
    r.set('SA1', true);
    r.wait(3);
    r.set('SA1', false);
    expect(r.get('M1').active).toBe(false);
  });
  it('bật lại RUN giữa lúc giảm tốc thì tăng tốc lại từ đầu', () => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { rampUp: 3, rampDown: 5 }));
    r.set('SA1', true);
    r.wait(4);
    r.set('SA1', false);
    r.wait(1);
    r.set('SA1', true);
    expect(r.get('QS1').label).toMatch(/Tăng tốc/);
  });
  it('khởi động liên tiếp quá nhiều: quá nhiệt, khoá, reset được', () => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { power: 2.2, rampUp: 6, rampDown: 0, ilim: 3.5 }));
    let n = 0;
    while (!r.trip('QS1') && n < 12) {
      r.set('SA1', true);
      r.wait(6.5);
      r.set('SA1', false);
      r.wait(2);
      n++;
    }
    expect(r.trip('QS1')).toMatch(/^LỖI quá nhiệt/);
    expect(n).toBeGreaterThan(1);
    expect(n).toBeLessThan(9);
    r.set('SA1', true);
    expect(r.get('M1').active).toBe(false);
    expect(r.get('QS1').tripped).toBe(true);
    r.wait(200);
    r.reset('QS1');
    expect(r.trip('QS1')).toBeUndefined();
    r.set('SA1', false);
    r.set('SA1', true);
    expect(r.get('M1').active).toBe(true);
  });
  it('khởi động thưa (nghỉ đủ lâu) thì không quá nhiệt', () => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { power: 2.2, rampUp: 6, rampDown: 0 }));
    for (let i = 0; i < 6; i++) {
      r.set('SA1', true);
      r.wait(6.5);
      r.set('SA1', false);
      r.wait(150);
    }
    expect(r.trip('QS1')).toBeUndefined();
  });
});
