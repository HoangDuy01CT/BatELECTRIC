import { describe, expect, it } from 'vitest';
import { createSim, evaluate, replaceDevice, setInput, settle, step } from '../src/simulation/engine';
import { DEVICES } from '../src/devices';
import { contactorSeriesOf, CONTACTOR_SERIES } from '../src/devices/contactorSeries';
import { TEMPLATES, make } from '../src/simulation/templates';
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
  trip(tag: string, sub = '') {
    return this.sim.trips?.[idOf(this.p, tag) + sub];
  }
  replace(tag: string) {
    this.sim = settle(this.p, replaceDevice(this.sim, idOf(this.p, tag)));
  }
}
const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
};
const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();

describe('khai báo thông số mới', () => {
  it('contactor và rơ le có mã hàng, tuổi thọ, số lần đã đóng cắt, lõi từ; timer có sai số; PLC có lọc và kiểu ngõ ra', () => {
    const keys = (t: string) => DEVICES.find((d) => d.type === t)!.params.map((p) => p.key);
    expect(keys('contactor')).toEqual(expect.arrayContaining(['series', 'life', 'ops', 'armature']));
    expect(keys('contactor_aux4')).toEqual(expect.arrayContaining(['series', 'life']));
    expect(keys('relay_spdt')).toEqual(expect.arrayContaining(['life', 'ops', 'armature']));
    expect(keys('timer')).toContain('tol');
    expect(keys('plc')).toEqual(expect.arrayContaining(['filter', 'outtype']));
    expect(keys('pb_start')).toEqual(expect.arrayContaining(['life', 'ops']));
  });
  it('bảng mã hàng: LC1D09 = 9 A, LC1D25 = 25 A; ABB AF96 = 96 A', () => {
    expect(contactorSeriesOf('Schneider TeSys D LC1D09')?.ie).toBe(9);
    expect(contactorSeriesOf('Schneider TeSys D LC1D25')?.ie).toBe(25);
    expect(contactorSeriesOf('ABB AF96')?.ie).toBe(96);
    expect(contactorSeriesOf('Tuỳ chọn')).toBeUndefined();
    expect(CONTACTOR_SERIES.length).toBeGreaterThan(15);
  });
});

describe('cuộn dây contactor', () => {
  const direct = (kmP: Record<string, string | number> = {}) => withParams(tpl('direct'), 'KM1', kmP);
  it('bình thường: hút, giữ tự giữ, không báo hỏng', () => {
    const r = new Run(direct());
    r.tap('SB2');
    r.wait(30);
    expect(r.get('KM1').active).toBe(true);
    expect(r.trip('KM1')).toBeUndefined();
  });
  it('cuộn 24 V AC cấp 220 V: nóng và cháy sau vài giây, contactor không còn hút', () => {
    const r = new Run(direct({ coilVoltage: '24 V AC' }));
    r.set('SB2', true);
    r.wait(1);
    expect(r.msgs()).toContain('nóng quá mức');
    expect(r.trip('KM1')).toBeUndefined();
    r.wait(6);
    expect(r.trip('KM1')).toMatch(/^HỎNG: cuộn dây/);
    expect(r.get('KM1').label).toContain('cháy cuộn dây');
    expect(r.get('KM1').active).toBe(false);
  });
  it('cuộn 380 V AC cấp 220 V (58 %): không hút, rung, sau đó nóng và cháy chậm', () => {
    const r = new Run(direct({ coilVoltage: '380 V AC' }));
    r.set('SB2', true);
    r.wait(2);
    expect(r.get('KM1').active).toBe(false);
    expect(r.msgs()).toContain('chưa hút hẳn');
    r.wait(120);
    expect(r.trip('KM1')).toMatch(/^HỎNG: cuộn dây/);
  });
  it('lõi từ kẹt: có điện nhưng không hút, dòng cuộn dây gấp 8 lần, cháy sau khoảng 30 s', () => {
    const r = new Run(direct({ armature: 'Kẹt (không hút)' }));
    r.set('SB2', true);
    r.wait(1);
    expect(r.get('KM1').active).toBe(false);
    expect(r.get('KM1').label).toContain('Kẹt');
    expect(r.get('KM1').amps!).toBeGreaterThan(0.2);
    expect(r.get('M1').active).toBe(false);
    r.wait(40);
    expect(r.trip('KM1')).toMatch(/^HỎNG: cuộn dây/);
  });
  it('thay contactor mới thì chạy lại được', () => {
    const r = new Run(direct({ coilVoltage: '24 V AC' }));
    r.set('SB2', true);
    r.wait(8);
    expect(r.trip('KM1')).toBeDefined();
    r.set('SB2', false);
    r.replace('KM1');
    expect(r.trip('KM1')).toBeUndefined();
    // cuộn vẫn 24 V AC nên cháy lại; đổi về 220 V thì chạy tốt
    const ok = new Run(direct());
    ok.tap('SB2');
    expect(ok.get('KM1').active).toBe(true);
  });
});

describe('tiếp điểm: tuổi thọ, hàn dính, quá tải', () => {
  const direct = (kmP: Record<string, string | number> = {}) => withParams(tpl('direct'), 'KM1', kmP);
  it('hết tuổi thọ điện: lần nhả cuối làm tiếp điểm bị hàn, động cơ không dừng được', () => {
    const r = new Run(direct({ life: 3, ops: 2 }));
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    r.tap('SB1');
    expect(r.trip('KM1')).toMatch(/^HỎNG: tiếp điểm bị hàn dính/);
    expect(r.get('KM1').label).toContain('bị hàn');
    expect(r.get('M1').active).toBe(true);
    r.replace('KM1');
    expect(r.get('M1').active).toBe(false);
  });
  it('còn ít lần đóng cắt thì báo nên thay sớm; đếm số lần đóng', () => {
    const r = new Run(direct({ life: 100, ops: 95 }));
    r.tap('SB2');
    r.tap('SB1');
    expect(r.msgs()).toMatch(/còn \d+ lần đóng cắt/);
    expect(r.sim.heat[`${idOf(r.p, 'KM1')}#ops`]).toBe(1);
  });
  it('dòng tải vượt dòng định mức tiếp điểm: có cảnh báo', () => {
    const r = new Run(direct({ rating: 4 }));
    r.tap('SB2');
    expect(r.msgs()).toContain('lớn hơn dòng định mức 4 A');
  });
  type Dv = { key: string; type: string; tag: string; params: Record<string, string | number>; at: [number, number] };
  const shortCircuit = (withBreaker: boolean) => {
    const devs: Dv[] = [
      { key: 'G', type: 'source_ac1', tag: 'G1', params: { isc: 3 }, at: [0, 0] },
      { key: 'G2', type: 'source_ac1', tag: 'G2', params: {}, at: [3, 0] },
      { key: 'K', type: 'contactor', tag: 'KM1', params: { coilVoltage: '220 V AC', rating: 25 }, at: [0, 2] },
    ];
    if (withBreaker) devs.push({ key: 'Q', type: 'mcb', tag: 'QF1', params: { rating: 16, curve: 'C', icu: 6 }, at: [0, 1] });
    return make('ngắn mạch qua contactor', devs, [
      ...(withBreaker
        ? [['G.L', 'Q.1'], ['G.N', 'Q.3'], ['Q.2', 'K.1'], ['Q.4', 'K.3'], ]
        : [['G.L', 'K.1'], ['G.N', 'K.3']]),
      ['G2.L', 'K.A1'],
      ['G2.N', 'K.A2'],
      ['K.2', 'K.4'],
    ] as [string, string][]);
  };
  it('ngắn mạch 3 kA qua contactor 25 A mà không có bảo vệ: tiếp điểm hàn dính', () => {
    const r = new Run(shortCircuit(false));
    expect(r.trip('KM1')).toMatch(/^HỎNG: tiếp điểm/);
  });
  it('có áp tô mát cắt trước: contactor không bị hàn', () => {
    const r = new Run(shortCircuit(true));
    expect(r.trip('KM1')).toBeUndefined();
    expect(r.trip('QF1')).toBeDefined();
  });
});

describe('timer: sai số thời gian', () => {
  const t = (tol: number) => withParams(tpl('timer'), 'KT1', { tol });
  it('sai số +10 %: 5 s thành 5,5 s', () => {
    const r = new Run(t(10));
    r.set('SA1', true);
    r.wait(5.2);
    expect(r.get('KT1').active).toBe(false);
    r.wait(0.6);
    expect(r.get('KT1').active).toBe(true);
  });
  it('sai số -10 %: tác động ở 4,5 s; sai số 0 như cũ (5 s)', () => {
    const r = new Run(t(-10));
    r.set('SA1', true);
    r.wait(4.7);
    expect(r.get('KT1').active).toBe(true);
    const z = new Run(t(0));
    z.set('SA1', true);
    z.wait(4.7);
    expect(z.get('KT1').active).toBe(false);
    z.wait(0.5);
    expect(z.get('KT1').active).toBe(true);
  });
});

describe('PLC: lọc ngõ vào và quá tải ngõ ra', () => {
  const q0 = (r: Run) => r.get('PLC1').bits![4];
  it('không lọc: nhấn nhanh vẫn ăn (như trước)', () => {
    const r = new Run(tpl('plcmotor'));
    r.tap('SB2');
    expect(q0(r)).toBe(true);
  });
  it('lọc 20 ms: xung ngắn (tiếp điểm nảy) bị bỏ qua, nhấn đủ lâu mới nhận', () => {
    const r = new Run(withParams(tpl('plcmotor'), 'PLC1', { filter: 20 }));
    r.tap('SB2');
    r.wait(0.1);
    expect(q0(r)).toBe(false);
    r.set('SB2', true);
    expect(q0(r)).toBe(false);
    r.wait(0.1);
    expect(q0(r)).toBe(true);
    r.set('SB2', false);
    r.wait(0.1);
    expect(q0(r)).toBe(true); // tự giữ
  });
  const heavy = (outtype: string, watts: number) =>
    make('PLC tải nặng', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'SA1', type: 'selector', tag: 'SA1', params: { initial: '0' }, at: [1, 0] },
      { key: 'PLC', type: 'plc', tag: 'PLC1', params: { program: 'Q0 = I0', outtype }, at: [2, 1] },
      { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220, power: watts }, at: [4, 1] },
    ], [
      ['G.L', 'PLC.L'], ['G.N', 'PLC.N'], ['G.N', 'PLC.IC'], ['G.L', 'SA1.COM'], ['SA1.P1', 'PLC.I0'], ['G.L', 'PLC.1L'],
      ['PLC.Q0', 'HL1.X1'], ['HL1.X2', 'G.N'],
    ]);
  it('tải vừa phải thì chạy bình thường, không cảnh báo', () => {
    const r = new Run(heavy('Rơ le (2 A)', 100));
    r.set('SA1', true);
    expect(r.get('HL1').active).toBe(true);
    expect(r.msgs()).not.toContain('vượt giới hạn');
  });
  it('tải 1 kW (4,5 A) trên ngõ ra rơ le 2 A: cảnh báo, chưa hỏng', () => {
    const r = new Run(heavy('Rơ le (2 A)', 1000));
    r.set('SA1', true);
    expect(r.msgs()).toContain('vượt giới hạn 2 A');
    expect(r.trip('PLC1', '#Q0')).toBeUndefined();
  });
  it('tải 3 kW (13 A) trên ngõ ra rơ le: tiếp điểm bị hàn, đèn sáng mãi cả khi tắt lệnh; thay PLC thì hết', () => {
    const r = new Run(heavy('Rơ le (2 A)', 3000));
    r.set('SA1', true);
    expect(r.trip('PLC1', '#Q0')).toMatch(/bị hàn dính/);
    r.set('SA1', false);
    expect(r.get('HL1').active).toBe(true);
    r.replace('PLC1');
    expect(r.trip('PLC1', '#Q0')).toBeUndefined();
    expect(r.get('HL1').active).toBe(false);
  });
  it('tải 600 W (2,7 A) trên transistor 0,5 A: cháy transistor, hở mạch', () => {
    const r = new Run(heavy('Transistor (0,5 A)', 600));
    r.set('SA1', true);
    expect(r.trip('PLC1', '#Q0')).toMatch(/transistor/);
    expect(r.get('HL1').active).toBe(false);
  });
});

describe('nút nhấn: tuổi thọ tiếp điểm', () => {
  it('START hết tuổi thọ: không còn đóng được (hở mạch), có thông báo, thay mới thì dùng lại được', () => {
    const r = new Run(withParams(tpl('direct'), 'SB2', { life: 3, ops: 1 }));
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    r.tap('SB1');
    r.tap('SB2');
    expect(r.trip('SB2')).toMatch(/^HỎNG: tiếp điểm nút nhấn mòn/);
    expect(r.get('M1').active).toBe(false);
    expect(r.msgs()).toContain('SB2');
    r.replace('SB2');
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true); // thiết bị mới: bộ đếm của mô phỏng về 0
  });
  it('STOP hết tuổi thọ: tiếp điểm hở luôn, mạch không chạy được', () => {
    const r = new Run(withParams(tpl('direct'), 'SB1', { life: 1, ops: 0 }));
    r.tap('SB1');
    expect(r.trip('SB1')).toMatch(/^HỎNG/);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
  });
});
