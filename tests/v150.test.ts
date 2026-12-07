import { describe, expect, it } from 'vitest';
import { INVT_MODEL, INVT_PARAMS, invtLive, invtStoredChanged, invtVolts } from '../src/devices/invt';
import { initialKeypad, press, view } from '../src/devices/keypad';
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


const wire = (p: CircuitProject, pin: string) => {
  const id = idOf(p, 'INV1');
  return addConnection(p, { deviceId: id, pinId: pin }, { deviceId: id, pinId: 'COM' }).project;
};
const dev = (codes: Record<string, number> = {}) => ({ params: { ...Object.fromEntries(INVT_PARAMS.filter((q) => !q.ro).map((q) => [q.code, q.def])), ...codes } });

describe('INVT – dữ liệu mã chức năng mở rộng', () => {
  it('có đủ nhóm P00-P11, P13, P14, P17 và 393 mã theo tài liệu', () => {
    const groups = new Set(INVT_PARAMS.map((p) => p.code.slice(0, 3)));
    for (const g of ['P00', 'P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10', 'P11', 'P14', 'P17']) expect(groups.has(g), g).toBe(true);
    expect(INVT_PARAMS.length).toBe(393);
    for (const g of ['P13']) expect(groups.has(g), g).toBe(true);
  });

  it('đường cong V/f: thẳng, mô-men giảm, tăng mô-men', () => {
    expect(invtVolts(dev(), 50)).toBeCloseTo(380);
    expect(invtVolts(dev(), 25)).toBeCloseTo(190);
    expect(invtVolts(dev({ 'P04.00': 1 }), 25)).toBeCloseTo(95);
    expect(invtVolts(dev({ 'P04.01': 5 }), 5)).toBeGreaterThan(invtVolts(dev(), 5));
    expect(invtVolts(dev({ 'P02.04': 400 }), 50)).toBeCloseTo(400);
    expect(invtVolts(dev(), 0)).toBe(0);
  });

  it('P17 đo trực tiếp và chỉ đọc trên bàn phím', () => {
    const live = (c: string) => invtLive(dev(), c, { setFreq: 30, outFreq: 25, outAmps: 4, powered: true, single: false });
    expect(live('P17.00')).toBe(30);
    expect(live('P17.01')).toBe(25);
    expect(live('P17.03')).toBeCloseTo(190);
    expect(live('P17.04')).toBe(4);
    expect(live('P17.11')).toBe(537);
    const ctx = { value: () => 0, live };
    let s = initialKeypad();
    const eff: unknown[] = [];
    // PRG, chọn nhóm cuối (P17), vào mã, vào giá trị, thử ▲, lưu
    for (const k of ['PRG', 'DOWN', 'ENT', 'ENT', 'UP', 'ENT'] as const) {
      const r = press(s, k, ctx);
      s = r.state;
      eff.push(...r.effects);
    }
    expect(eff).toEqual([]);
    expect(s.mode).toBe('code');
    expect(view({ ...s, mode: 'value' }, ctx, { setFreq: 0, outFreq: 0, outVolts: 0, outAmps: null, rpm: 0 }, false).text).toBe('30.00');
  });

  it('mã chỉ lưu đã đổi được liệt kê', () => {
    expect(invtStoredChanged(dev())).toEqual([]);
    expect(invtStoredChanged(dev({ 'P09.04': 3, 'P14.00': 7 }))).toEqual(['P09.04', 'P14.00']);
  });
});

describe('INVT – mã mới đổi cách chạy', () => {
  const base = { 'P00.01': 1, 'P00.11': 0, 'P00.12': 0 };

  it('đầu cuối 4: chạy nhích thuận ở P08.06 dù không có lệnh chạy', () => {
    const p = wire(invt({ ...base, 'P05.03': 4, 'P08.06': 8 }), 'DI3');
    const r = new Run(p);
    expect(r.st('M1').active).toBe(true);
    expect(r.st('INV1').label).toContain('Chạy nhích thuận 8.0 Hz');
  });

  it('đầu cuối 5: chạy nhích ngược', () => {
    const r = new Run(wire(invt({ ...base, 'P05.03': 5 }), 'DI3'));
    expect(r.st('INV1').label).toContain('Chạy nhích nghịch');
  });

  it('đầu cuối 9: lỗi ngoài báo lỗi và không có điện ra', () => {
    const r = new Run(wire(invt({ ...base, 'P05.03': 9 }), 'DI3'));
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(false);
    expect(r.st('INV1').tone).toBe('error');
    expect(r.msgs()).toContain('lỗi ngoài');
  });

  it('đầu cuối 8: tạm dừng đưa tần số về 0 nhưng giữ lệnh', () => {
    const r = new Run(wire(invt({ ...base, 'P05.03': 8 }), 'DI3'));
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(false);
  });

  it('P05.13 = 1: 2 dây kiểu 2, S1 chạy và S2 chỉ đảo chiều', () => {
    const r = new Run(invt({ ...base, 'P05.13': 1 }));
    r.set('SA2', true); // chỉ S2: không chạy
    expect(r.st('M1').active).toBe(false);
    r.set('SA1', true); // S1 + S2: chạy ngược
    expect(r.st('INV1').label).toContain('Chạy nghịch');
    r.set('SA2', false); // chỉ S1: chạy thuận
    expect(r.st('INV1').label).toContain('Chạy thuận');
  });

  it('P06.03 = 2 / 3: RO1 báo chạy thuận / chạy ngược', () => {
    const f = new Run(invt({ ...base, 'P06.03': 2 }));
    f.set('SA1', true);
    expect(f.st('HL1').active).toBe(true);
    const f2 = new Run(invt({ ...base, 'P06.03': 2 }));
    f2.set('SA2', true);
    expect(f2.st('HL1').active).toBe(false);
    const r = new Run(invt({ ...base, 'P06.03': 3 }));
    r.set('SA2', true);
    expect(r.st('HL1').active).toBe(true);
  });

  it('đầu cuối 21: dùng thời gian tăng tốc bộ 2 (chậm hơn)', () => {
    const slow = wire(invt({ 'P00.01': 1, 'P00.11': 4, 'P00.12': 4, 'P05.03': 21, 'P08.00': 20 }), 'DI3');
    const fast = invt({ 'P00.01': 1, 'P00.11': 4, 'P00.12': 4, 'P05.03': 21, 'P08.00': 20 });
    const a = new Run(slow);
    const b = new Run(fast);
    a.set('SA1', true);
    b.set('SA1', true);
    a.wait(2);
    b.wait(2);
    expect(a.st('INV1').freq!).toBeLessThan(b.st('INV1').freq!);
    expect(a.st('INV1').freq!).toBeCloseTo(5, 0);
  });

  it('thông báo liệt kê mã chỉ lưu đã đổi', () => {
    const r = new Run(invt({ ...base, 'P09.04': 3 }));
    r.set('SA1', true);
    expect(r.msgs()).toContain('P09.04');
  });
});
