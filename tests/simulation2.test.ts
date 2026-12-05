import { describe, expect, it } from 'vitest';
import { createSim, evaluate, needsTick, setInput, settle, step } from '../src/simulation/engine';
import { make, TEMPLATES } from '../src/simulation/templates';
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
  click(tag: string) {
    this.set(tag, !this.sim.inputs[idOf(this.p, tag)]);
  }
  tap(tag: string) {
    this.set(tag, true);
    this.set(tag, false);
  }
  wait(s: number) {
    for (let t = 0; t < s; t += 0.1) this.sim = step(this.p, this.sim, 0.1);
  }
}

describe('nguồn một chiều', () => {
  it('nguồn DC 24 V cấp cuộn dây 24 V DC và đèn 24 V; sai loại thì báo', () => {
    const p = make(
      'dc',
      [
        { key: 'G', type: 'source_dc', tag: 'G1', params: { voltage: 24 }, at: [0, 0] },
        { key: 'SB', type: 'pb_start', tag: 'SB1', at: [0, 1] },
        { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '24 V DC' }, at: [0, 2] },
        { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [1, 2] },
      ],
      [['G.+', 'SB.13'], ['SB.14', 'KA.A1'], ['KA.A2', 'G.-'], ['SB.14', 'HL.X1'], ['HL.X2', 'G.-']],
    );
    const r = new Run(p);
    expect(r.get('KA1').active).toBe(false);
    r.set('SB1', true);
    expect(r.get('KA1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    const q = { ...p, devices: { ...p.devices, [idOf(p, 'KA1')]: { ...p.devices[idOf(p, 'KA1')], params: { coilVoltage: '220 V AC' } } } };
    const r2 = new Run(q);
    r2.set('SB1', true);
    expect(r2.get('KA1').active).toBe(false);
    expect(r2.msgs()).toContain('KA1');
  });

  it('bộ nguồn AC/DC: có điện ra 24 V DC khi cấp 220 V, không điện khi ngắt', () => {
    const p = make(
      'psu',
      [
        { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
        { key: 'SA', type: 'selector', tag: 'SA1', at: [0, 1] },
        { key: 'PS', type: 'psu', tag: 'PS1', at: [0, 2] },
        { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [1, 3] },
      ],
      [['G.L', 'SA.COM'], ['SA.P1', 'PS.L'], ['PS.N', 'G.N'], ['PS.+', 'HL.X1'], ['PS.-', 'HL.X2']],
    );
    const r = new Run(p);
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('PS1').label).toContain('Không');
    r.click('SA1');
    expect(r.get('PS1').label).toContain('24');
    expect(r.get('HL1').active).toBe(true);
    r.click('SA1');
    expect(r.get('HL1').active).toBe(false);
  });

  it('chỉnh lưu cầu: 24 V AC cho khoảng 21,6 V DC', () => {
    const p = make(
      'rect',
      [
        { key: 'G', type: 'source_ac1', tag: 'G1', params: { voltage: 24 }, at: [0, 0] },
        { key: 'BR', type: 'rectifier', tag: 'BR1', at: [0, 1] },
        { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 24 }, at: [1, 2] },
      ],
      [['G.L', 'BR.AC1'], ['G.N', 'BR.AC2'], ['BR.DC+', 'HL.X1'], ['BR.DC-', 'HL.X2']],
    );
    const r = new Run(p);
    expect(r.get('BR1').label).toContain('21.6');
    expect(r.get('HL1').active).toBe(true);
  });
});

describe('biến áp điều khiển', () => {
  const build = (primary = 380) =>
    make(
      'trafo',
      [
        { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
        { key: 'T', type: 'transformer', tag: 'T1', params: { primary, secondary: 24 }, at: [0, 1] },
        { key: 'SB', type: 'pb_start', tag: 'SB1', at: [1, 2] },
        { key: 'KA', type: 'relay', tag: 'KA1', params: { coilVoltage: '24 V AC' }, at: [1, 3] },
      ],
      [['G.L1', 'T.1U1'], ['G.L2', 'T.1U2'], ['T.2U1', 'SB.13'], ['SB.14', 'KA.A1'], ['KA.A2', 'T.2U2']],
    );
  it('380 V -> 24 V: cuộn 24 V AC hút khi nhấn nút', () => {
    const r = new Run(build());
    expect(r.get('T1').label).toContain('24');
    r.set('SB1', true);
    expect(r.get('KA1').active).toBe(true);
    r.set('SB1', false);
    expect(r.get('KA1').active).toBe(false);
  });
  it('sơ cấp sai định mức: không có điện ra và có thông báo', () => {
    const r = new Run(build(220));
    r.set('SB1', true);
    expect(r.get('T1').label).toContain('Không');
    expect(r.get('KA1').active).toBe(false);
    expect(r.msgs()).toContain('T1');
  });
  it('cuộn thứ cấp cách ly: nối thứ cấp với dây pha không gây ngắn mạch nguồn', () => {
    const p = build();
    const r = new Run(p);
    expect(evaluate(p, r.sim).shorted).toBe(false);
  });
});

describe('rơ-le bảo vệ mất pha', () => {
  const build = () =>
    make(
      'kp',
      [
        { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
        { key: 'KP', type: 'protection', tag: 'KP1', at: [0, 1] },
        { key: 'HL1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [1, 2] },
        { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [2, 2] },
      ],
      [
        ['G.L1', 'KP.L1'], ['G.L2', 'KP.L2'], ['G.L3', 'KP.L3'],
        ['G.L1', 'KP.11'], ['KP.14', 'HL1.X1'], ['KP.12', 'HL2.X1'], ['HL1.X2', 'G.N'], ['HL2.X2', 'G.N'],
      ],
    );
  it('đủ pha: tiếp điểm 14 đóng (đèn 1 sáng)', () => {
    const r = new Run(build());
    expect(r.get('KP1').label).toBe('Đủ pha');
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('HL2').active).toBe(false);
  });
  it('mất một pha: rơ-le nhả, tiếp điểm 12 đóng, có thông báo', () => {
    const p = build();
    const g = idOf(p, 'G1');
    const q = { ...p, connections: p.connections.filter((c) => !(c.from.deviceId === g && c.from.pinId === 'L3' && c.to.pinId === 'L3')) };
    const r = new Run(q);
    expect(r.get('KP1').label).toBe('Lỗi pha');
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('HL2').active).toBe(true);
    expect(r.msgs()).toContain('KP1');
  });
});

describe('rơ-le nhiệt tự nhảy', () => {
  const direct = () => {
    const p = TEMPLATES.find((t) => t.id === 'direct')!.build();
    const id = idOf(p, 'FR1');
    return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, autoTrip: 'Bật', tripAfter: 5 } } } };
  };
  it('chạy liên tục đủ thời gian thì nhảy, động cơ dừng, phải reset mới chạy lại', () => {
    const r = new Run(direct());
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    expect(needsTick(r.p, r.sim)).toBe(true);
    r.wait(3);
    expect(r.get('M1').active).toBe(true);
    expect(r.get('FR1').label).toContain('Nóng');
    r.wait(2.5);
    expect(r.get('FR1').label).toContain('Quá tải');
    expect(r.get('M1').active).toBe(false);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
    r.click('FR1'); // reset
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
  });
  it('dừng trước khi đủ thời gian thì nguội dần, không nhảy', () => {
    const r = new Run(direct());
    r.tap('SB2');
    r.wait(3);
    r.tap('SB1');
    r.wait(4);
    expect(r.get('FR1').label).toBe('Bình thường');
    expect(needsTick(r.p, r.sim)).toBe(false);
  });
  it('mặc định tắt tự nhảy: không bao giờ nhảy', () => {
    const r = new Run(TEMPLATES.find((t) => t.id === 'direct')!.build());
    r.tap('SB2');
    r.wait(30);
    expect(r.get('M1').active).toBe(true);
    expect(needsTick(r.p, r.sim)).toBe(false);
  });
});
