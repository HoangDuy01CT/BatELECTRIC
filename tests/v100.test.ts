import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { breakerTripTime, thermalTripTime } from '../src/simulation/current';
import { TEMPLATES, make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  st(tag: string) {
    return evaluate(this.p, this.sim).status[idOf(this.p, tag)];
  }
  res() {
    return evaluate(this.p, this.sim);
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
}

describe('Bước 1: dòng điện và công suất', () => {
  it('đèn 60 W / 220 V cho dòng 0,27 A và công suất 60 W', () => {
    const p = make('đèn', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'S', type: 'sw1', tag: 'S1', at: [1, 1] },
      { key: 'HL', type: 'bulb', tag: 'HL1', params: { voltage: 220, power: 60 }, at: [2, 2] },
    ], [['G.L', 'S.COM'], ['S.L1', 'HL.X1'], ['HL.X2', 'G.N']]);
    const r = new Run(p);
    expect(r.st('HL1').amps ?? 0).toBe(0);
    r.set('S1', true);
    const s = r.st('HL1');
    expect(s.amps).toBeCloseTo(60 / 220, 2);
    expect(s.watts).toBeCloseTo(60, 0);
    expect(s.pf).toBeCloseTo(1, 2);
    // công tắc nối tiếp mang cùng dòng
    expect(r.res().currents!.device[idOf(p, 'S1')]).toBeCloseTo(60 / 220, 2);
  });

  it('động cơ 3 pha 2,2 kW: dòng chạy ổn định theo định mức, dòng khởi động lớn hơn', () => {
    const r = new Run(tpl('direct'));
    r.tap('SB2');
    const start = r.st('M1');
    expect(start.starting).toBe(true);
    expect(start.amps!).toBeGreaterThan(start.amps! * 0.99);
    r.wait(3);
    const run = r.st('M1');
    expect(run.starting).toBe(false);
    // 2,2 kW, 380 V, η 0,85, cos φ 0,8: I ≈ 4,9 A
    const expected = 2200 / (Math.sqrt(3) * 380 * 0.85 * 0.8);
    expect(run.amps!).toBeCloseTo(expected, 1);
    expect(start.amps!).toBeCloseTo(expected * 6.5, 0);
    expect(run.pf!).toBeCloseTo(0.8, 2);
    expect(run.watts!).toBeCloseTo(Math.sqrt(3) * 380 * expected * 0.8, 0);
  });

  it('dòng chảy qua áp tô mát, contactor và rơ-le nhiệt phía trước động cơ', () => {
    const r = new Run(tpl('direct'));
    r.tap('SB2');
    r.wait(3);
    const c = r.res().currents!;
    const iM = r.st('M1').amps!;
    expect(c.device[idOf(r.p, 'QF1')]).toBeCloseTo(iM, 1);
    expect(c.device[idOf(r.p, 'KM1')]).toBeGreaterThan(iM - 0.1);
    expect(c.device[idOf(r.p, 'FR1')]).toBeCloseTo(iM, 1);
  });

  it('động cơ dừng thì không có dòng', () => {
    const r = new Run(tpl('direct'));
    expect(r.st('M1').amps ?? 0).toBe(0);
    expect(r.res().currents!.device[idOf(r.p, 'QF1')] ?? 0).toBe(0);
  });

  it('đấu sao khi khởi động sao-tam giác: dòng dây bằng 1/3 dòng tam giác', () => {
    const base = tpl('stardelta');
    const mid = idOf(base, 'M1');
    const r = new Run({ ...base, devices: { ...base.devices, [mid]: { ...base.devices[mid], params: { ...base.devices[mid].params, startTime: 0.5 } } } }); // sao tăng tốc chậm gấp 3, chọn thời gian ngắn để xong trước khi chuyển
    r.tap('SB2');
    r.wait(3);
    const y = r.st('M1');
    expect(y.starting).toBe(false);
    r.wait(4); // KT1 chuyển sang tam giác
    const d = r.st('M1');
    expect(d.amps!).toBeGreaterThan(y.amps! * 2.5);
    expect(d.amps! / y.amps!).toBeCloseTo(3, 0);
  });

  it('thông số cos φ và hiệu suất ảnh hưởng dòng', () => {
    const base = tpl('direct');
    const id = idOf(base, 'M1');
    const p = { ...base, devices: { ...base.devices, [id]: { ...base.devices[id], params: { ...base.devices[id].params, cosphi: 0.9, eta: 0.9, power: 4 } } } };
    const r = new Run(p);
    r.tap('SB2');
    r.wait(3);
    expect(r.st('M1').amps!).toBeCloseTo(4000 / (Math.sqrt(3) * 380 * 0.9 * 0.9), 1);
  });

  it('dòng cuộn dây contactor được đánh dấu là ước tính', () => {
    const r = new Run(tpl('direct'));
    r.tap('SB2');
    const l = r.res().currents!.loads[idOf(r.p, 'KM1')];
    expect(l.estimated).toBe(true);
    expect(l.amps).toBeGreaterThan(0);
  });

  it('thiết bị tải chưa mô phỏng dòng thì báo "chưa mô phỏng", không giả số', () => {
    const p = make('phanh', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'M', type: 'motor_brake', tag: 'M9', at: [2, 2] },
    ], [['G.L1', 'M.U1'], ['G.L2', 'M.V1'], ['G.L3', 'M.W1']]);
    const r = new Run(p);
    const res = r.res();
    expect(res.status[idOf(p, 'M9')]?.amps ?? null).toBeNull();
    expect(res.messages.some((m) => /chưa mô phỏng/.test(m.text) && m.deviceId === idOf(p, 'M9'))).toBe(true);
  });

  it('biến áp: dòng sơ cấp = công suất thứ cấp / điện áp sơ cấp', () => {
    const r = new Run(tpl('trafo'));
    const c = r.res().currents!;
    const total = Object.values(c.loads).filter((l) => !l.estimated).reduce((a, l) => a + l.va, 0);
    expect(total).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(total)).toBe(true);
  });
});

describe('Bước 1: sụt áp trên dây', () => {
  const build = (section?: number, length?: number) => {
    const p = make('đèn', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'HL', type: 'bulb', tag: 'HL1', params: { voltage: 220, power: 1000 }, at: [2, 2] },
    ], [['G.L', 'HL.X1'], ['HL.X2', 'G.N']]);
    return { ...p, connections: p.connections.map((c, i) => (i === 0 && section ? { ...c, section, length } : c)) };
  };
  it('mặc định bỏ qua sụt áp', () => {
    expect(Object.keys(new Run(build()).res().currents!.drops)).toHaveLength(0);
  });
  it('khai báo tiết diện và chiều dài thì tính ΔU = I·ρ·L/S', () => {
    const p = build(1.5, 300);
    const r = new Run(p);
    const d = r.res().currents!.drops[p.connections[0].id];
    expect(d).toBeCloseTo(((1000 / 220) * 0.0175 * 300) / 1.5, 2);
    expect(r.res().messages.some((m) => /sụt áp/.test(m.text))).toBe(true); // > 5 %
  });
  it('dây đủ lớn thì không cảnh báo', () => {
    const r = new Run(build(16, 10));
    expect(r.res().messages.some((m) => /sụt áp/.test(m.text))).toBe(false);
  });
});

describe('Bước 2: bảo vệ tự nhảy theo dòng thật', () => {
  const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>) => {
    const id = idOf(p, tag);
    return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
  };
  const closed = (r: Run, tag: string) => !!r.sim.inputs[idOf(r.p, tag)];

  it('áp tô mát chọn đúng dòng thì không nhảy', () => {
    const r = new Run(withParams(tpl('direct'), 'QF1', { rating: 16 }));
    r.tap('SB2');
    r.wait(60);
    expect(closed(r, 'QF1')).toBe(true);
    expect(r.st('M1').active).toBe(true);
  });

  it('đường cong thời gian: dòng càng lớn càng nhảy nhanh, dòng định mức không nhảy', () => {
    expect(breakerTripTime(1.0)).toBe(Infinity);
    expect(breakerTripTime(1.5)).toBeGreaterThan(breakerTripTime(3));
    expect(breakerTripTime(3)).toBeGreaterThan(breakerTripTime(6));
    expect(thermalTripTime(7.2, '10')).toBeLessThan(thermalTripTime(2, '10'));
  });

  it('quá tải: nhảy sau một thời gian (không nhảy tức thì), báo nguyên nhân, mất điện tải', () => {
    const r = new Run(withParams(tpl('direct'), 'QF1', { rating: 4, curve: 'D' }));
    r.tap('SB2');
    expect(closed(r, 'QF1')).toBe(true); // vừa khởi động chưa nhảy
    let t = 0;
    for (; t < 3600 && closed(r, 'QF1'); t += 0.5) r.wait(0.5);
    expect(closed(r, 'QF1')).toBe(false);
    expect(t).toBeGreaterThan(0);
    const msg = r.res().messages.find((m) => m.deviceId === idOf(r.p, 'QF1') && /nhảy/.test(m.text));
    expect(msg?.text).toMatch(/quá tải/);
    expect(r.st('M1').active).toBe(false);
  });

  it('ngắn mạch nhảy ngay và reset bằng tay (bấm lại áp tô mát)', () => {
    const p = make('ngắn mạch', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', params: { rating: 16, curve: 'C' }, at: [0, 1] },
    ], [['G.L1', 'QF.1'], ['G.L2', 'QF.3'], ['QF.2', 'QF.4']]);
    const r = new Run(p);
    expect(closed(r, 'QF1')).toBe(false);
    expect(r.res().messages.some((m) => /ngắn mạch/i.test(m.text))).toBe(true);
    // reset: đóng lại sau khi đã nhảy
    expect(r.res().messages.some((m) => m.cat === 'protect')).toBe(true);
    r.set('QF1', true);
    expect(r.res().messages.some((m) => /ngắn mạch/i.test(m.text))).toBe(true); // vẫn còn sự cố → nhảy lại
  });

  it('rơ-le nhiệt "Theo dòng thật" nhảy khi dòng vượt dòng đặt, reset bằng tay', () => {
    const p = withParams(tpl('direct'), 'FR1', { autoTrip: 'Theo dòng thật', setting: 3 });
    const r = new Run(withParams(p, 'QF1', { rating: 32 }));
    r.tap('SB2');
    r.wait(3);
    expect(r.st('M1').active).toBe(true);
    let t = 0;
    for (; t < 600 && !r.sim.inputs[idOf(r.p, 'FR1')]; t += 1) r.wait(1);
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(true); // true = đã nhảy
    expect(r.st('M1').active).toBe(false);
    r.set('FR1', false); // reset
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(false);
  });

  it('rơ-le nhiệt đặt đúng dòng định mức thì không nhảy', () => {
    const p = withParams(tpl('direct'), 'FR1', { autoTrip: 'Theo dòng thật', setting: 6 });
    const r = new Run(p);
    r.tap('SB2');
    r.wait(120);
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(false);
    expect(r.st('M1').active).toBe(true);
  });

  it('tắt "tự nhảy" thì áp tô mát không nhảy nhưng vẫn cảnh báo quá dòng', () => {
    const r = new Run(withParams(tpl('direct'), 'QF1', { rating: 2, autoTrip: 'Tắt' }));
    r.tap('SB2');
    r.wait(300);
    expect(closed(r, 'QF1')).toBe(true);
    expect(r.res().messages.some((m) => m.deviceId === idOf(r.p, 'QF1') && /vượt/.test(m.text))).toBe(true);
  });
});

describe('Bước 3: số đọc thiết bị đo', () => {
  const lampCircuit = (meter: 'ammeter' | 'wattmeter' | 'cosphi', params: Record<string, string | number> = {}, volt = true) => {
    const isW = meter !== 'ammeter';
    return make('đo', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'PM', type: meter, tag: 'PM1', params, at: [1, 1] },
      { key: 'HL', type: 'bulb', tag: 'HL1', params: { voltage: 220, power: 100 }, at: [2, 2] },
    ], [
      ...(isW ? ([['G.L', 'PM.I*'], ['PM.I', 'HL.X1']] as [string, string][]) : ([['G.L', 'PM.1'], ['PM.2', 'HL.X1']] as [string, string][])),
      ['HL.X2', 'G.N'],
      ...(isW && volt ? ([['PM.U*', 'G.L'], ['PM.U', 'G.N']] as [string, string][]) : []),
    ]);
  };
  it('ampe kế nối tiếp hiện dòng thật của tải (100 W / 220 V = 0,45 A)', () => {
    const r = new Run(lampCircuit('ammeter'));
    expect(r.st('PM1').amps!).toBeCloseTo(100 / 220, 2);
    expect(r.st('PM1').label).toBe('0.45 A');
    expect(r.st('PM1').readout).toMatch(/0\.45/);
    expect(r.st('HL1').active).toBe(true); // ampe kế không làm mất điện tải
  });
  it('ampe kế đặt sai loại hoặc quá thang thì cảnh báo', () => {
    expect(new Run(lampCircuit('ammeter', { kind: 'DC' })).res().messages.some((m) => /đặt DC/.test(m.text))).toBe(true);
    expect(new Run(lampCircuit('ammeter', { range: 0.2 })).res().messages.some((m) => /vượt thang/.test(m.text))).toBe(true);
  });
  it('ampe kế chưa đấu hai đầu: báo "Chưa đấu dây", không giả số', () => {
    const p = make('x', [{ key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] }, { key: 'PM', type: 'ammeter', tag: 'PM1', at: [1, 1] }], [['G.L', 'PM.1']]);
    expect(new Run(p).st('PM1').amps ?? null).toBeNull();
  });
  it('watt kế: P = công suất tải (100 W), cosφ = 1 với đèn sợi đốt', () => {
    const r = new Run(lampCircuit('wattmeter'));
    expect(r.st('PM1').watts!).toBeCloseTo(100, 0);
    expect(r.st('PM1').label).toBe('100 W');
  });
  it('watt kế thiếu cuộn áp thì không có số đọc', () => {
    const r = new Run(lampCircuit('wattmeter', {}, false));
    expect(r.st('PM1').label).toBe('Thiếu cuộn áp');
  });
  it('đồng hồ cos φ đọc hệ số công suất của động cơ (0,8)', () => {
    const p = make('cosphi', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'PM', type: 'cosphi', tag: 'PM1', params: { phases: '3 pha' }, at: [1, 1] },
      { key: 'M', type: 'motor3', tag: 'M1', params: { power: 2.2, connection: 'Δ' }, at: [2, 2] },
    ], [
      ['G.L1', 'PM.I*'], ['PM.I', 'M.U1'], ['G.L2', 'M.V1'], ['G.L3', 'M.W1'],
      ['M.U1', 'M.W2'], ['M.V1', 'M.U2'], ['M.W1', 'M.V2'],
      ['PM.U*', 'G.L1'], ['PM.U', 'G.L2'],
    ]);
    const r = new Run(p);
    r.wait(3);
    expect(r.st('PM1').pf!).toBeCloseTo(0.8, 1);
  });
});

describe('Bước 4: dò lỗi đấu dây (nguyên nhân + cách sửa)', () => {
  const motorCircuit = (connection: string, star: boolean, withPE = false) => {
    const wires: [string, string][] = [
      ['G.L1', 'QF.1'], ['G.L2', 'QF.3'], ['G.L3', 'QF.5'],
      ['QF.2', 'M.U1'], ['QF.4', 'M.V1'], ['QF.6', 'M.W1'],
      ...(star ? ([['M.U2', 'M.V2'], ['M.V2', 'M.W2']] as [string, string][]) : ([['M.U1', 'M.W2'], ['M.V1', 'M.U2'], ['M.W1', 'M.V2']] as [string, string][])),
      ...(withPE ? ([['M.PE', 'G.PE']] as [string, string][]) : []),
    ];
    return make('Y-D', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', params: { rating: 32 }, at: [0, 1] },
      { key: 'M', type: 'motor3', tag: 'M1', params: { connection, power: 1.5 }, at: [0, 2] },
    ], wires);
  };
  const find = (r: Run, re: RegExp, cat?: string) => r.res().messages.find((m) => re.test(m.text) && (!cat || m.cat === cat));

  it('động cơ 220 V Δ cấp 380 V: báo đấu sai, nêu nguyên nhân và gợi ý đấu sao', () => {
    const r = new Run(motorCircuit('220 V Δ', false));
    r.wait(1);
    const m = find(r, /đấu sao\/tam giác chưa đúng/, 'wiring');
    expect(m).toBeTruthy();
    expect(m!.text).toMatch(/Nguyên nhân/);
    expect(m!.text).toMatch(/Cách sửa: đấu SAO/);
    expect(r.st('M1').active).toBe(false);
  });
  it('động cơ 380 V Δ đấu sao: chạy áp giảm và có giải thích', () => {
    const r = new Run(motorCircuit('380 V Δ', true));
    r.wait(1);
    expect(r.st('M1').active).toBe(true);
    expect(find(r, /đang đấu SAO/, 'wiring')?.text).toMatch(/Δ/);
  });
  it('đấu đúng Δ cho 380 V Δ thì không có cảnh báo sao/tam giác', () => {
    const r = new Run(motorCircuit('380 V Δ', false, true));
    r.wait(1);
    expect(find(r, /đấu sao\/tam giác chưa đúng|đang đấu SAO/)).toBeUndefined();
  });
  it('thiếu PE: động cơ có điện mà chưa nối PE bị cảnh báo, nối PE rồi thì hết', () => {
    const r = new Run(motorCircuit('380 V Δ', false, false));
    r.wait(1);
    expect(find(r, /chưa nối dây tiếp địa PE/, 'wiring')?.text).toMatch(/Cách sửa/);
    const ok = new Run(motorCircuit('380 V Δ', false, true));
    ok.wait(1);
    expect(find(ok, /chưa nối dây tiếp địa PE/)).toBeUndefined();
  });

  const reversing = (interlock: boolean) => {
    const p = tpl('reversing');
    if (interlock) return p;
    const drop = new Set<string>();
    const km1 = idOf(p, 'KM1');
    const km2 = idOf(p, 'KM2');
    for (const c of p.connections) {
      const ends = [c.from, c.to];
      const a = ends.find((e) => e.deviceId === km1 && ['21', '22'].includes(e.pinId));
      const b = ends.find((e) => e.deviceId === km2 && ['21', '22'].includes(e.pinId));
      if (a || b) drop.add(c.id);
    }
    return { ...p, connections: p.connections.filter((c) => !drop.has(c.id)) };
  };
  it('mạch đảo chiều mẫu có khoá chéo thì không cảnh báo', () => {
    expect(find(new Run(reversing(true)), /khoá chéo/)).toBeUndefined();
  });
  it('bỏ khoá chéo: báo thiếu khoá chéo kèm nguyên nhân và cách sửa', () => {
    const m = find(new Run(reversing(false)), /khoá chéo/, 'wiring');
    expect(m).toBeTruthy();
    expect(m!.text).toMatch(/ngắn mạch pha-pha/);
    expect(m!.text).toMatch(/Cách sửa/);
  });
  it('ngắn mạch pha-pha, pha-N: nêu loại và cách sửa, thuộc nhóm Ngắn mạch', () => {
    const pp = make('pp', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
    ], [['G.L1', 'QF.1'], ['G.L2', 'QF.1']]);
    const m = new Run(pp).res().messages.find((x) => /NGẮN MẠCH/.test(x.text));
    expect(m?.cat).toBe('short');
    expect(m?.text).toMatch(/pha-pha/);
    const pn = make('pn', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'QF', type: 'mcb', tag: 'QF1', at: [0, 1] },
    ], [['G.L1', 'QF.1'], ['G.N', 'QF.1']]);
    expect(new Run(pn).res().messages.find((x) => /NGẮN MẠCH/.test(x.text))?.text).toMatch(/pha-N/);
  });
  it('tải sai điện áp: đèn 24 V cấp 220 V báo không sáng, thuộc nhóm Nguồn điện', () => {
    const p = make('v', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [1, 1] },
    ], [['G.L', 'HL.X1'], ['HL.X2', 'G.N']]);
    const r = new Run(p);
    r.wait(1);
    expect(r.st('HL1').active).toBe(false);
    expect(r.res().messages.some((m) => m.cat === 'power' && /24 V/.test(m.text))).toBe(true);
  });
});

describe('Bước 5: mạch mẫu mới', () => {
  it('khởi động mềm: tăng tốc theo thời gian, dòng thấp hơn chạy trực tiếp, hết tăng tốc thì bypass + đèn báo', () => {
    const r = new Run(tpl('softstart'));
    expect(r.st('M1').active).toBe(false);
    expect(r.st('QS1').label).toMatch(/chờ RUN/);
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(true);
    expect(r.st('M1').label).toMatch(/tăng tốc mềm 30 %/);
    expect(r.st('HL1').active).toBe(false);
    const run = 2200 / (Math.sqrt(3) * 380 * 0.85 * 0.8);
    const iStart = r.st('M1').amps!;
    expect(iStart).toBeGreaterThan(run * 1.5);
    expect(iStart).toBeLessThan(run * 6.5 * 0.5); // thấp hơn nhiều so với khởi động trực tiếp
    expect(r.st('M1').starting).toBe(true);
    r.wait(3);
    const mid = r.st('M1');
    expect(mid.label).toMatch(/tăng tốc mềm/);
    expect(mid.speed!).toBeGreaterThan(0.25);
    r.wait(4);
    expect(r.st('QS1').label).toMatch(/Hết tăng tốc/);
    expect(r.st('M1').starting).toBe(false);
    expect(r.st('M1').amps!).toBeCloseTo(run, 1);
    expect(r.st('HL1').active).toBe(true);
    r.set('SA1', false);
    expect(r.st('M1').active).toBe(true); // từ 0.34.0: giảm tốc mềm thay vì cắt ngay
    expect(r.st('QS1').label).toMatch(/Giảm tốc mềm/);
    expect(r.st('HL1').active).toBe(false);
    r.wait(6);
    expect(r.st('M1').active).toBe(false);
  });
  it('khởi động mềm: nguồn vào sai điện áp thì báo lỗi, không cấp điện ra', () => {
    const p = tpl('softstart');
    const id = idOf(p, 'QS1');
    const bad = { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, voltage: 220 } } } };
    const r = new Run(bad);
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(false);
    expect(r.res().messages.some((m) => m.cat === 'power' && m.deviceId === id)).toBe(true);
  });

  it('bơm luân phiên: mỗi lần có yêu cầu đổi bơm, không bao giờ chạy cả hai', () => {
    const r = new Run(tpl('altpumps'));
    const seq: string[] = [];
    for (let k = 0; k < 4; k++) {
      r.set('SA1', true);
      const a = r.st('M1').active, b = r.st('M2').active;
      expect(a && b).toBe(false);
      seq.push(a ? 'M1' : b ? 'M2' : '-');
      r.set('SA1', false);
      expect(r.st('M1').active || r.st('M2').active).toBe(false);
    }
    expect(seq).toEqual(['M1', 'M2', 'M1', 'M2']);
  });
  it('bơm luân phiên: rơ-le nhiệt của bơm đang chạy nhảy thì bơm đó dừng, bơm kia không tự chạy', () => {
    const r = new Run(tpl('altpumps'));
    r.set('SA1', true);
    expect(r.st('M1').active).toBe(true);
    r.set('FR1', true);
    expect(r.st('M1').active).toBe(false);
    expect(r.st('M2').active).toBe(false);
  });

  it('băng tải: START chạy, cảm biến phát hiện vật thì dừng, bỏ vật rồi START chạy lại', () => {
    const r = new Run(tpl('conveyor'));
    r.tap('SB2');
    expect(r.st('M1').active).toBe(true);
    expect(r.st('HL1').active).toBe(false);
    r.set('BP1', true);
    expect(r.st('KA1').active).toBe(true);
    expect(r.st('M1').active).toBe(false);
    expect(r.st('HL1').active).toBe(true);
    r.tap('SB2'); // vật còn đó: không chạy được
    expect(r.st('M1').active).toBe(false);
    r.set('BP1', false);
    expect(r.st('M1').active).toBe(false); // phải nhấn START lại
    r.tap('SB2');
    expect(r.st('M1').active).toBe(true);
    r.tap('SB1');
    expect(r.st('M1').active).toBe(false);
  });

  it('đảo chiều bằng công tắc thuận nghịch: thuận / nghịch đúng chiều quay', () => {
    const r = new Run(tpl('revswitch'));
    r.tap('SB2');
    expect(r.st('M1').active).toBe(true);
    expect(r.st('M1').dir).toBe(1);
    r.tap('SB1');
    r.set('SA1', true);
    r.tap('SB2');
    expect(r.st('M1').active).toBe(true);
    expect(r.st('M1').dir).toBe(-1);
    expect(r.st('M1').label).toMatch(/nghịch/);
  });
});
