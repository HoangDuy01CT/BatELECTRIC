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
  tap(tag: string) {
    this.set(tag, true);
    this.set(tag, false);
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

describe('chuyển sao - tam giác: xung dòng', () => {
  const run = (kt?: number, startTime = 2) => {
    let p = withParams(tpl('stardelta'), 'M1', { startTime });
    if (kt !== undefined) p = withParams(p, 'KT1', { delay: kt });
    return new Run(p);
  };
  it('đấu sao tăng tốc chậm (1/3 mô-men): hết 5 s vẫn chưa lên tốc độ, còn đang khởi động', () => {
    const r = run();
    r.tap('SB2');
    r.wait(4.5);
    expect(r.get('M1').starting).toBe(true);
    expect(r.get('M1').rpm!).toBeGreaterThan(600);
    expect(r.get('M1').rpm!).toBeLessThan(1440);
  });
  it('chuyển sang tam giác khi chưa đủ tốc độ thì dòng vọt lên (xung), rồi giảm về dòng chạy', () => {
    const r = run(1); // chuyển rất sớm: tốc độ mới ~ 17 %
    r.tap('SB2');
    r.wait(0.5);
    const star = r.get('M1').amps!;
    r.wait(1.5);
    const peak = r.get('M1').amps!;
    expect(peak).toBeGreaterThan(star * 2.5);
    r.wait(10);
    const runA = r.get('M1').amps!;
    expect(runA).toBeLessThan(peak / 3);
    expect(r.get('M1').starting).toBe(false);
  });
  it('chuyển muộn (động cơ gần đủ tốc độ) thì xung nhỏ hơn chuyển sớm', () => {
    const peak = (kt: number) => {
      const r = run(kt);
      r.tap('SB2');
      r.wait(kt + 0.2);
      return r.get('M1').amps!;
    };
    expect(peak(5.5)).toBeLessThan(peak(1.5));
  });
  it('dừng rồi bấm lại ngay: động cơ còn chạy đà nên dòng khởi động thấp hơn khởi động từ nghỉ', () => {
    const r = run();
    r.tap('SB2');
    r.wait(14);
    r.tap('SB1');
    r.wait(0.3);
    r.tap('SB2');
    const again = r.get('M1').amps!;
    const cold = run();
    cold.tap('SB2');
    expect(again).toBeLessThan(cold.get('M1').amps!);
  });
});

describe('biến tần: quá áp DC bus và điện trở hãm, chống kẹt', () => {
  const vfd = (inv: Record<string, string | number>, m: Record<string, string | number> = {}) =>
    new Run(withParams(withParams(tpl('vfd'), 'INV1', { frequency: 50, accel: 1, ...inv }), 'M1', m));
  it('tải quán tính lớn, giảm tốc quá nhanh: báo OV khi dừng', () => {
    const r = vfd({ decel: 3, jratio: 4 });
    r.set('SA1', true);
    r.wait(3);
    expect(r.trip('INV1')).toBeUndefined();
    r.set('SA1', false);
    r.wait(0.5);
    expect(r.trip('INV1')).toMatch(/^LỖI OV/);
    expect(r.get('INV1').tripped).toBe(true);
  });
  it('giảm tốc đủ dài thì không lỗi; có điện trở hãm thì cho phép giảm tốc nhanh hơn', () => {
    const slow = vfd({ decel: 8, jratio: 4 });
    slow.set('SA1', true);
    slow.wait(3);
    slow.set('SA1', false);
    slow.wait(9);
    expect(slow.trip('INV1')).toBeUndefined();
    const brake = vfd({ decel: 3, jratio: 4, brake: 'Có' });
    brake.set('SA1', true);
    brake.wait(3);
    brake.set('SA1', false);
    brake.wait(4);
    expect(brake.trip('INV1')).toBeUndefined();
  });
  it('tắt bảo vệ thì không báo OV', () => {
    const r = vfd({ decel: 3, jratio: 4, ocprot: 'Tắt' });
    r.set('SA1', true);
    r.wait(3);
    r.set('SA1', false);
    r.wait(4);
    expect(r.trip('INV1')).toBeUndefined();
  });
  it('chống kẹt bật: kẹt rôto bị giới hạn dòng 150 %, báo quá tải OL (không phải OC)', () => {
    const r = vfd({ stall: 'Bật' }, { jam: 'Kẹt rôto' });
    r.set('SA1', true);
    r.wait(1);
    expect(r.trip('INV1')).toBeUndefined();
    expect(r.get('M1').amps!).toBeLessThan(1.6 * 2.2 * 2.3);
    r.wait(120);
    expect(r.trip('INV1')).toMatch(/^LỖI OL/);
  });
});

describe('khởi động mềm không bypass', () => {
  it('có bypass: chạy dài hạn quá tải không báo lỗi khởi động mềm; không bypass: quá tải khi chạy làm quá nhiệt', () => {
    const mk = (bypass: string) => {
      const r = new Run(withParams(withParams(tpl('softstart'), 'QS1', { power: 2.2, rampUp: 1, rampDown: 0, bypass }), 'M1', { load: 150 }));
      r.set('SA1', true);
      r.wait(150);
      return r;
    };
    expect(mk('Có').trip('QS1')).toBeUndefined();
    const nb = mk('Không');
    expect(nb.trip('QS1')).toMatch(/quá tải khi chạy/);
    expect(nb.get('QS1').tripped).toBe(true);
  });
  it('nhãn trạng thái đổi theo bypass', () => {
    const r = new Run(withParams(tpl('softstart'), 'QS1', { rampUp: 1, bypass: 'Không' }));
    r.set('SA1', true);
    r.wait(2);
    expect(r.get('QS1').label).toMatch(/thyristor/);
  });
});
