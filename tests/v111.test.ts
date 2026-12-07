import { describe, expect, it } from 'vitest';
import { INVT_MODEL, INVT_PARAMS, invtDefaults, invtVal } from '../src/devices/invt';
import { initialKeypad, press, view, codesOfGroup, currentCode, type KeyName, type KeypadEffect, type KeypadState } from '../src/devices/keypad';
import { addConnection, setParam } from '../src/model/circuit';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
};
/** Mạch mẫu biến tần đổi sang mẫu INVT, rồi đặt thêm các mã chức năng. */
const invt = (codes: Record<string, number> = {}): CircuitProject => {
  const p0 = TEMPLATES.find((t) => t.id === 'vfd')!.build();
  const p = setParam(p0, idOf(p0, 'INV1'), 'model', INVT_MODEL);
  return withParams(p, 'INV1', { 'P00.11': 4, 'P00.12': 2, ...codes });
};
class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  st(tag: string) {
    return evaluate(this.p, this.sim).status[idOf(this.p, tag)];
  }
  msgs() {
    return evaluate(this.p, this.sim).messages.map((m) => m.text).join(' | ');
  }
  set(tag: string, v: boolean) {
    this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag), v));
  }
  wait(s: number) {
    for (let t = 0; t < s - 1e-9; t += 0.1) this.sim = step(this.p, this.sim, 0.1);
  }
}

describe('bàn phím INVT – máy trạng thái', () => {
  const vals = (over: Record<string, number> = {}) => {
    const v = { ...invtDefaults(), ...over };
    return { value: (c: string) => v[c] };
  };
  const keys = (ks: KeyName[], over: Record<string, number> = {}) => {
    let s: KeypadState = initialKeypad();
    const eff: KeypadEffect[] = [];
    for (const k of ks) {
      const r = press(s, k, vals(over));
      s = r.state;
      eff.push(...r.effects);
    }
    return { s, eff };
  };

  it('PRG vào nhóm, ENT vào mã, ENT vào giá trị; PRG lùi từng cấp', () => {
    expect(keys(['PRG']).s.mode).toBe('group');
    expect(keys(['PRG', 'ENT']).s.mode).toBe('code');
    expect(keys(['PRG', 'ENT', 'ENT']).s.mode).toBe('value');
    expect(keys(['PRG', 'ENT', 'ENT', 'PRG']).s.mode).toBe('code');
    expect(keys(['PRG', 'ENT', 'PRG']).s.mode).toBe('group');
    expect(keys(['PRG', 'PRG']).s.mode).toBe('monitor');
  });

  it('chọn nhóm P05 rồi mã P05.01 bằng ▲▼', () => {
    const { s: s0 } = keys(['PRG', 'UP', 'UP', 'UP', 'UP', 'UP', 'ENT']); // P00 -> P01 -> P02 -> P03 -> P04 -> P05
    expect(currentCode(s0)).toBe('P05.00');
    const { s } = keys(['PRG', 'UP', 'UP', 'UP', 'UP', 'UP', 'ENT', 'UP']);
    expect(currentCode(s)).toBe('P05.01');
    expect(view(s, vals(), { setFreq: 0, outFreq: 0, outVolts: 0, outAmps: null, rpm: 0 }, false).text).toBe('P05.01');
    const g = keys(['PRG', 'DOWN']).s; // vòng về nhóm cuối
    expect(codesOfGroup(g.group)[0]).toBe('P17.00');
  });

  it('sửa P00.11 từ 10.0 lên 12.0 bằng SHIFT chọn hàng đơn vị, lưu bằng ENT', () => {
    const idx = codesOfGroup(0).indexOf('P00.11');
    const nav: KeyName[] = ['PRG', 'ENT', ...Array<KeyName>(idx).fill('UP'), 'ENT'];
    const { s, eff } = keys([...nav, 'SHIFT', 'UP', 'UP', 'ENT']);
    expect(eff).toEqual([{ kind: 'set', code: 'P00.11', value: 12 }]);
    expect(s.mode).toBe('code');
  });

  it('PRG khi đang sửa thì huỷ, không lưu; giá trị bị kẹp trong giới hạn', () => {
    const nav: KeyName[] = ['PRG', 'ENT', 'ENT']; // P00.00: 0..2
    expect(keys([...nav, 'UP', 'PRG']).eff).toEqual([]);
    const { eff } = keys([...nav, 'UP', 'UP', 'UP', 'UP', 'ENT'], { 'P00.00': 2 });
    expect(eff).toEqual([{ kind: 'set', code: 'P00.00', value: 2 }]);
  });

  it('▲▼ ở màn hình thường chỉnh P00.10 chỉ khi nguồn tần số là bàn phím', () => {
    expect(keys(['UP']).eff).toEqual([{ kind: 'set', code: 'P00.10', value: 50 }]); // đã ở mức tối đa
    expect(keys(['DOWN', 'DOWN'], { 'P00.10': 30 }).eff[1]).toEqual({ kind: 'set', code: 'P00.10', value: 29.5 });
    expect(keys(['UP'], { 'P00.06': 6 }).eff).toEqual([]);
  });

  it('RUN và STOP phát lệnh chạy; SHIFT đổi đại lượng hiển thị; P00.18 = 1 khôi phục mặc định', () => {
    expect(keys(['RUN']).eff).toEqual([{ kind: 'run', on: true }]);
    expect(keys(['PRG', 'ENT', 'RUN', 'STOP']).eff).toEqual([{ kind: 'run', on: true }, { kind: 'run', on: false }]);
    expect(keys(['SHIFT', 'SHIFT']).s.monitor).toBe(2);
    const nav: KeyName[] = ['PRG', 'ENT', ...Array<KeyName>(codesOfGroup(0).indexOf('P00.18')).fill('UP'), 'ENT'];
    expect(currentCode(keys(nav.slice(0, -1)).s)).toBe('P00.18');
    expect(keys([...nav, 'UP', 'ENT']).eff).toEqual([{ kind: 'restore' }]);
  });

  it('mọi mã có mặc định trong giới hạn và tên không trống', () => {
    for (const p of INVT_PARAMS) {
      expect(p.def, p.code).toBeGreaterThanOrEqual(p.min);
      expect(p.def, p.code).toBeLessThanOrEqual(p.max);
      expect(p.name.length).toBeGreaterThan(0);
    }
    expect(new Set(INVT_PARAMS.map((p) => p.code)).size).toBe(INVT_PARAMS.length);
  });
});

describe('INVT – mã chức năng đổi cách chạy', () => {
  it('mặc định P00.01 = 0: lệnh đầu cuối bị bỏ qua, có hướng dẫn; RUN trên bàn phím mới chạy', () => {
    const r = new Run(invt());
    r.set('SA1', true);
    r.wait(6);
    expect(r.st('M1').active).toBe(false);
    expect(r.msgs()).toContain('P00.01 = 0');
    r.set('SA1', false);
    r.set('INV1', true); // phím RUN
    r.wait(6);
    expect(r.st('M1').active).toBe(true);
    expect(r.st('INV1').label).toContain('Chạy thuận 50.0 Hz');
    r.set('INV1', false); // phím STOP: giảm tốc
    r.wait(0.5);
    expect(r.st('INV1').label).toContain('Giảm tốc');
    r.wait(4);
    expect(r.st('M1').active).toBe(false);
  });

  it('P00.01 = 1: chạy bằng S1/S2; phím RUN bị bỏ qua và báo', () => {
    const r = new Run(invt({ 'P00.01': 1, 'P00.10': 30 }));
    r.set('INV1', true);
    r.wait(2);
    expect(r.st('M1').active).toBe(false);
    expect(r.msgs()).toContain('RUN bị bỏ qua');
    r.set('INV1', false);
    r.set('SA1', true);
    r.wait(8);
    expect(r.st('INV1').label).toContain('Chạy thuận 30.0 Hz');
    r.set('SA1', false);
    r.set('SA2', true);
    r.wait(12);
    expect(r.st('M1').dir).toBe(-1);
  });

  it('tăng tốc theo P00.11: 4 s để lên 50 Hz', () => {
    const r = new Run(invt({ 'P00.01': 1 }));
    r.set('SA1', true);
    r.wait(2);
    const label = r.st('INV1').label;
    expect(label).toContain('Tăng tốc');
    expect(r.sim.vfd![idOf(r.p, 'INV1')].f).toBeGreaterThan(22);
    expect(r.sim.vfd![idOf(r.p, 'INV1')].f).toBeLessThan(28);
  });

  it('P00.13 = 1 đảo chiều quay; P00.13 = 2 cấm chạy ngược', () => {
    const a = new Run(invt({ 'P00.01': 1, 'P00.13': 1, 'P00.11': 0, 'P00.12': 0 }));
    a.set('SA1', true);
    expect(a.st('M1').dir).toBe(-1);
    const b = new Run(invt({ 'P00.01': 1, 'P00.13': 2, 'P00.11': 0, 'P00.12': 0 }));
    b.set('SA2', true);
    expect(b.st('M1').active).toBe(false);
    expect(b.msgs()).toContain('cấm đảo chiều');
    b.set('SA2', false);
    b.set('SA1', true);
    expect(b.st('M1').active).toBe(true);
  });

  it('P01.08 = 1 dừng tự do: bỏ lệnh chạy thì cắt điện ra ngay, P01.08 = 0 thì giảm tốc', () => {
    const coast = new Run(invt({ 'P00.01': 1, 'P01.08': 1 }));
    coast.set('SA1', true);
    coast.wait(6);
    expect(coast.st('M1').active).toBe(true);
    coast.set('SA1', false);
    expect(coast.st('M1').active).toBe(false);
    const ramp = new Run(invt({ 'P00.01': 1, 'P01.08': 0 }));
    ramp.set('SA1', true);
    ramp.wait(6);
    ramp.set('SA1', false);
    expect(ramp.st('M1').active).toBe(true);
  });

  it('giới hạn trên P00.04 kẹp tần số đặt; giới hạn dưới P00.05 nâng tần số thấp', () => {
    const hi = new Run(invt({ 'P00.01': 1, 'P00.10': 50, 'P00.04': 35, 'P00.11': 0, 'P00.12': 0 }));
    hi.set('SA1', true);
    expect(hi.st('INV1').label).toContain('35.0 Hz');
    expect(hi.msgs()).toContain('giới hạn trên');
    const lo = new Run(invt({ 'P00.01': 1, 'P00.10': 3, 'P00.05': 10, 'P00.11': 0, 'P00.12': 0 }));
    lo.set('SA1', true);
    expect(lo.st('INV1').label).toContain('10.0 Hz');
  });

  it('P00.06 = 6: đa cấp theo S3/S4 (% của P00.03); nguồn tần số AI chưa mô phỏng thì 0 Hz và báo', () => {
    let p = invt({ 'P00.01': 1, 'P00.06': 6, 'P00.11': 0, 'P00.12': 0, 'P10.02': 20, 'P10.04': 40, 'P10.08': 80 });
    const id = idOf(p, 'INV1');
    const base = p;
    p = addConnection(base, { deviceId: id, pinId: 'DI3' }, { deviceId: id, pinId: 'COM' }).project; // bit 1: bước 1
    const a = new Run(p);
    a.set('SA1', true);
    expect(a.st('INV1').label).toContain('20.0 Hz'); // 40 % × 50 Hz
    const q = addConnection(addConnection(base, { deviceId: id, pinId: 'DI3' }, { deviceId: id, pinId: 'COM' }).project, { deviceId: id, pinId: 'DI4' }, { deviceId: id, pinId: 'COM' }).project;
    const b = new Run(q);
    b.set('SA1', true);
    expect(b.st('INV1').label).toContain('40.0 Hz'); // bước 3: 80 %
    const c = new Run(withParams(base, 'INV1', { 'P00.06': 1 }));
    c.set('SA1', true);
    expect(c.st('M1').active).toBe(false);
    expect(c.msgs()).toContain('P00.06 = 1');
  });

  it('P06.03: RO1 báo đang chạy (mặc định) hoặc báo lỗi', () => {
    const run = new Run(invt({ 'P00.01': 1, 'P00.11': 0, 'P00.12': 0 }));
    expect(run.st('HL1').active).toBe(false);
    run.set('SA1', true);
    expect(run.st('HL1').active).toBe(true); // RO1 = đang chạy
    const flt = new Run(invt({ 'P00.01': 1, 'P06.03': 5, 'P00.11': 0, 'P00.12': 0 }));
    flt.set('SA1', true);
    expect(flt.st('HL1').active).toBe(false);
    flt.set('SA2', true);
    expect(flt.st('HL1').active).toBe(true); // lỗi S1 + S2 cùng đóng
  });

  it('đổi mẫu khác thì mạch chạy theo thông số chung như cũ (không phụ thuộc mã P)', () => {
    const p0 = TEMPLATES.find((t) => t.id === 'vfd')!.build();
    const p = withParams(setParam(p0, idOf(p0, 'INV1'), 'model', INVT_MODEL), 'INV1', { model: 'Delta VFD-EL', accel: 0, decel: 0 });
    const r = new Run(p);
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(true);
    expect(invtVal(p.devices[idOf(p, 'INV1')], 'P00.01')).toBe(0);
  });
});
