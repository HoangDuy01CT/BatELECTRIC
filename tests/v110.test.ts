import { describe, expect, it } from 'vitest';
import { DEVICES, getDef } from '../src/devices';
import { kindOf } from '../src/devices/variants';
import { GENERIC_PLC, PLC_ADDR, PLC_MODELS, VFD_MODELS, pinLabelOf, plcProgramText } from '../src/devices/models';
import { addConnection, setParam } from '../src/model/circuit';
import { createSim, evaluate, needsTick, setInput, settle, step } from '../src/simulation/engine';
import { compile } from '../src/simulation/plc';
import { TEMPLATES } from '../src/simulation/templates';
import { parseFileText, toFileText } from '../src/storage/projects';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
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
  tap(tag: string) {
    this.set(tag, true);
    this.set(tag, false);
  }
  wait(s: number) {
    for (let t = 0; t < s - 1e-9; t += 0.1) this.sim = step(this.p, this.sim, 0.1);
  }
  freq() {
    return this.sim.vfd?.[idOf(this.p, 'INV1')]?.f ?? 0;
  }
}

describe('0.11: biến tần – thời gian tăng/giảm tốc', () => {
  const base = () => withParams(tpl('vfd'), 'INV1', { accel: 4, decel: 2, maxFreq: 50, frequency: 40 });

  it('tăng tốc theo dốc: giữa chừng chưa tới tần số đặt, sau đó ổn định', () => {
    const r = new Run(base());
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(false); // vừa ra lệnh, tần số còn 0
    expect(needsTick(r.p, r.sim)).toBe(true);
    r.wait(2);
    expect(r.freq()).toBeGreaterThan(20);
    expect(r.freq()).toBeLessThan(30); // 50 Hz / 4 s = 12,5 Hz/s -> ~25 Hz sau 2 s
    expect(r.st('INV1').label).toContain('Tăng tốc');
    expect(r.st('M1').active).toBe(true);
    r.wait(4);
    expect(r.freq()).toBeCloseTo(40, 1);
    expect(r.st('INV1').label).toContain('Chạy thuận 40.0 Hz');
    expect(needsTick(r.p, r.sim)).toBe(false);
  });

  it('bỏ lệnh chạy: giảm tốc dần về 0 rồi mới dừng', () => {
    const r = new Run(base());
    r.set('SA1', true);
    r.wait(8);
    r.set('SA1', false);
    expect(r.st('M1').active).toBe(true); // vẫn còn điện ra khi giảm tốc
    expect(needsTick(r.p, r.sim)).toBe(true);
    r.wait(0.8);
    expect(r.freq()).toBeGreaterThan(0);
    expect(r.freq()).toBeLessThan(40);
    expect(r.st('INV1').label).toContain('Giảm tốc');
    r.wait(3);
    expect(r.freq()).toBe(0);
    expect(r.st('M1').active).toBe(false);
  });

  it('đảo chiều khi đang chạy: giảm về 0 rồi mới đổi chiều', () => {
    const r = new Run(base());
    r.set('SA1', true);
    r.wait(8);
    r.set('SA1', false);
    r.set('SA2', true);
    r.wait(0.5);
    expect(r.st('M1').dir).toBe(1); // chưa đổi chiều khi còn quay
    r.wait(10);
    expect(r.st('M1').dir).toBe(-1);
    expect(r.freq()).toBeCloseTo(40, 1);
  });

  it('thời gian tăng/giảm tốc bằng 0 và dự án cũ (không có thông số) chạy tức thời như trước', () => {
    for (const legacy of [false, true]) {
      const p = withParams(tpl('vfd'), 'INV1', { frequency: 30, accel: 0, decel: 0 });
      if (legacy) {
        const id = idOf(p, 'INV1');
        const rest = { ...p.devices[id].params };
        for (const k of ['accel', 'decel', 'minFreq', 'maxFreq', 'speed1', 'speed2', 'model']) delete rest[k];
        p.devices[id] = { ...p.devices[id], params: rest };
      }
      const r = new Run(p);
      r.set('SA1', true);
      expect(r.st('INV1').label).toContain('Chạy thuận 30.0 Hz');
      expect(r.st('M1').active).toBe(true);
    }
  });

  it('tần số đặt vượt tần số tối đa bị giới hạn và có cảnh báo', () => {
    const r = new Run(withParams(tpl('vfd'), 'INV1', { frequency: 60, maxFreq: 50, accel: 0, decel: 0 }));
    r.set('SA1', true);
    expect(r.st('INV1').label).toContain('50.0 Hz');
    expect(r.msgs()).toContain('vượt tần số tối đa');
  });

  it('mất nguồn vào thì cắt ngay, không giữ tần số cũ', () => {
    const r = new Run(base());
    r.set('SA1', true);
    r.wait(6);
    r.set('QF1', false);
    expect(r.st('M1').active).toBe(false);
    expect(r.freq()).toBe(0);
  });
});

describe('0.11: biến tần – tốc độ cấp qua DI3 / DI4', () => {
  const wired = (pin: 'DI3' | 'DI4') => {
    let p = withParams(tpl('vfd'), 'INV1', { accel: 0, decel: 0, frequency: 30, speed1: 12, speed2: 20 });
    const id = idOf(p, 'INV1');
    p = addConnection(p, { deviceId: id, pinId: pin }, { deviceId: id, pinId: 'COM' }).project;
    return p;
  };
  it('DI3 nối COM chạy tốc độ cấp 1, DI4 nối COM chạy cấp 2 (ưu tiên hơn)', () => {
    const a = new Run(wired('DI3'));
    a.set('SA1', true);
    expect(a.st('INV1').label).toContain('12.0 Hz');
    const b = new Run(wired('DI4'));
    b.set('SA1', true);
    expect(b.st('INV1').label).toContain('20.0 Hz');
  });
  it('tốc độ cấp bị giới hạn bởi tần số tối thiểu và tối đa', () => {
    const p = withParams(wired('DI3'), 'INV1', { speed1: 3, minFreq: 5 });
    const r = new Run(p);
    r.set('SA1', true);
    expect(r.st('INV1').label).toContain('5.0 Hz');
  });
});

describe('0.11: chọn hãng / mẫu', () => {
  it('chọn mẫu áp thông số mặc định và nhãn chân theo hãng, mã chân gốc không đổi', () => {
    const p0 = tpl('vfd');
    const id = idOf(p0, 'INV1');
    const before = JSON.stringify(p0.connections);
    const p = setParam(p0, id, 'model', 'Mitsubishi FR-D700');
    expect(p.devices[id].params.accel).toBe(5);
    expect(p.devices[id].params.model).toBe('Mitsubishi FR-D700');
    expect(pinLabelOf(p.devices[id], 'FWD', 'FWD')).toBe('STF');
    expect(pinLabelOf(p.devices[id], 'COM', 'COM')).toBe('SD');
    expect(JSON.stringify(p.connections)).toBe(before); // dây không đổi
    // Mạch vẫn chạy như cũ với nhãn mới
    const r = new Run(withParams(p, 'INV1', { accel: 0, decel: 0 }));
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(true);
  });

  it('thông báo nêu tên chân theo hãng', () => {
    const p0 = tpl('vfd');
    const p = setParam(p0, idOf(p0, 'INV1'), 'model', 'Mitsubishi FR-D700');
    const r = new Run(withParams(p, 'INV1', { accel: 0, decel: 0 }));
    r.set('SA1', true);
    r.set('SA2', true);
    expect(r.msgs()).toContain('FWD (STF)');
    expect(r.msgs()).toContain('REV (STR)');
  });

  it('mọi mẫu chỉ nhắc tới chân và thông số có thật của thiết bị; có đủ 8 mẫu biến tần, 9 mẫu PLC', () => {
    expect(VFD_MODELS).toHaveLength(8);
    expect(PLC_MODELS).toHaveLength(9);
    for (const [type, list] of [['vfd', VFD_MODELS], ['plc', PLC_MODELS]] as const) {
      const def = getDef(type);
      // PLC theo mã hàng (biến thể) có thêm chân I4.., Q4..: gộp chân của mọi biến thể cùng loại
      const pins = new Set(DEVICES.filter((x) => kindOf(x.type) === type).flatMap((x) => x.pins.map((q) => q.id)));
      const keys = new Set(def.params.map((x) => x.key));
      expect(def.params.find((x) => x.key === 'model')!.options).toEqual(list.map((m) => m.name));
      for (const m of list) {
        for (const k of Object.keys(m.pinLabels ?? {})) expect(pins.has(k), `${m.name}:${k}`).toBe(true);
        for (const k of Object.keys(m.paramLabels ?? {})) expect(keys.has(k), `${m.name}:${k}`).toBe(true);
        for (const k of Object.keys(m.params)) expect(keys.has(k), `${m.name}:${k}`).toBe(true);
      }
    }
  });

  it('mẫu lưu trong dự án và mở lại đúng', () => {
    const p0 = tpl('vfd');
    const id = idOf(p0, 'INV1');
    const p = setParam(p0, id, 'model', 'Delta VFD-EL');
    const back = parseFileText(toFileText(p));
    expect(back.devices[id].params.model).toBe('Delta VFD-EL');
    expect(back.devices[id].params.accel).toBe(10);
  });
});

describe('0.11: PLC – địa chỉ theo hãng', () => {
  it('đổi địa chỉ hãng về địa chỉ gốc, giữ nguyên địa chỉ gốc và không đụng tới từ khác', () => {
    const d = (m: string) => ({ type: 'plc', params: { model: m } });
    expect(plcProgramText(d('Mitsubishi kiểu FX (X/Y)'), 'Y0 = (X0 OR Y0) AND NOT X1')).toBe('Q0 = (I0 OR Q0) AND NOT I1');
    expect(plcProgramText(d('Siemens kiểu S7-1200 (I0.0/Q0.0)'), 'Q0.1 = I0.2 AND M0.3')).toBe('Q1 = I2 AND M3');
    expect(plcProgramText(d('Omron kiểu CP1E (0.00/100.00)'), '100.00 = 0.01 OR 0.03')).toBe('Q0 = I1 OR I3');
    expect(plcProgramText(d('Schneider kiểu M221 (%I/%Q)'), '%Q0.3 = %I0.0')).toBe('Q3 = I0');
    expect(plcProgramText(d('LS kiểu XBC (P00/P40)'), 'P41 = P02')).toBe('Q1 = I2');
    expect(plcProgramText(d('Delta kiểu DVP (X/Y)'), 'Y1 = X3 // X9 giữ nguyên')).toBe('Q1 = I3 // X9 giữ nguyên');
    expect(plcProgramText(d('Mitsubishi kiểu FX (X/Y)'), 'Q0 = I0')).toBe('Q0 = I0');
    expect(plcProgramText(d(GENERIC_PLC), 'Y0 = X0')).toBe('Y0 = X0');
    expect(compile(plcProgramText(d('Mitsubishi kiểu FX (X/Y)'), 'Y0 = X0')).errors).toHaveLength(0);
  });

  it('mọi mẫu: địa chỉ không trùng nhau và dịch ngược đủ 4 vào, 4 ra, 8 nhớ', () => {
    for (const [name, a] of Object.entries(PLC_ADDR)) {
      const all = [...a.inputs, ...a.outputs, ...a.memory];
      expect(new Set(all).size, name).toBe(all.length);
      const src = [...a.outputs.map((o, i) => `${o} = ${a.inputs[i]}`), `${a.memory[7]} = ${a.inputs[0]}`].join('\n');
      expect(compile(plcProgramText({ type: 'plc', params: { model: name } }, src)).errors, name).toHaveLength(0);
    }
  });

  it('PLC chạy chương trình viết theo địa chỉ Mitsubishi (X/Y) giống bản gốc', () => {
    const run = (model: string | undefined, program: string) => {
      let p = tpl('plcmotor');
      p = withParams(p, 'PLC1', { program, ...(model ? { model } : {}) });
      const r = new Run(p);
      r.tap('SB2');
      return r.st('M1').active;
    };
    const canonical = run(undefined, 'Q0 = (I0 OR Q0) AND I1\nQ1 = Q0');
    expect(canonical).toBe(true);
    expect(run('Mitsubishi kiểu FX (X/Y)', 'Y0 = (X0 OR Y0) AND X1\nY1 = Y0')).toBe(true);
    // chọn mẫu Mitsubishi mà vẫn viết địa chỉ gốc: vẫn chạy
    expect(run('Mitsubishi kiểu FX (X/Y)', 'Q0 = (I0 OR Q0) AND I1\nQ1 = Q0')).toBe(true);
    // chương trình sai địa chỉ của mẫu khác (Siemens) thì báo lỗi, không chạy
    expect(run('Mitsubishi kiểu FX (X/Y)', 'Q0.0 = (I0.0 OR Q0.0) AND I0.1')).toBe(false);
  });

  it('chọn mẫu PLC đặt dải ngõ và nguồn cấp theo mẫu, nhãn chân theo hãng', () => {
    const p0 = tpl('plcmotor');
    const id = idOf(p0, 'PLC1');
    const p = setParam(p0, id, 'model', 'Delta kiểu DVP (X/Y)');
    expect(p.devices[id].params.supply).toBe('24 V DC');
    expect(p.devices[id].params.ioIn).toBe('X0 - X3');
    expect(pinLabelOf(p.devices[id], 'Q2', 'Q2')).toBe('Y2');
    expect(JSON.stringify(p.connections)).toBe(JSON.stringify(p0.connections));
  });
});
