import { describe, expect, it } from 'vitest';
import { createSim, evaluate, needsTick, setInput, settle, step } from '../src/simulation/engine';
import { compile } from '../src/simulation/plc';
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
  tap(tag: string) {
    this.set(tag, true);
    this.set(tag, false);
  }
  wait(s: number) {
    for (let t = 0; t < s - 1e-9; t += 0.1) this.sim = step(this.p, this.sim, 0.1);
  }
}
const tpl = (id: string) => new Run(TEMPLATES.find((t) => t.id === id)!.build());
const withParam = (p: CircuitProject, tag: string, k: string, v: string | number): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, [k]: v } } } };
};

describe('trình biên dịch PLC', () => {
  it('đọc đúng câu lệnh, bỏ chú thích, báo lỗi theo dòng', () => {
    const p = compile('// c\nQ0 = (I0 OR Q0) AND NOT I1; T1 = TON(I2, 5)\nQ99 = I0\nQ1 = I99');
    expect(p.stmts.map((s) => s.target)).toEqual(['Q0', 'T1']);
    expect(p.stmts[1].timer).toEqual({ mode: 'ON-delay', delay: 5 });
    expect(p.errors).toHaveLength(2);
    expect(p.errors.join('|')).toContain('Q99');
  });
  it('T chỉ gán bằng TON/TOF và TON chỉ gán cho T', () => {
    expect(compile('T1 = I0').errors).toHaveLength(1);
    expect(compile('Q0 = TON(I0, 2)').errors).toHaveLength(1);
    expect(compile('T2 = TOF(I0 AND I1, 3)').errors).toHaveLength(0);
  });
});

describe('biến tần', () => {
  it('chạy thuận, nghịch theo lệnh; hai lệnh cùng lúc là lỗi', () => {
    const r = tpl('vfd');
    expect(r.get('INV1').label).toContain('Sẵn sàng');
    expect(r.get('M1').active).toBe(false);
    r.set('SA1', true);
    r.wait(6);
    expect(r.get('INV1').label).toContain('Chạy thuận 30.0 Hz');
    expect(r.get('M1').active).toBe(true);
    expect(r.get('M1').dir).toBe(1);
    expect(r.get('M1').label).toContain('30.0 Hz');
    expect(r.get('HL1').active).toBe(false);
    r.set('SA1', false);
    r.wait(6);
    r.set('SA2', true);
    r.wait(6);
    expect(r.get('M1').active).toBe(true);
    expect(r.get('M1').dir).toBe(-1);
    r.set('SA1', true);
    expect(r.get('M1').active).toBe(false);
    expect(r.get('INV1').tone).toBe('error');
    expect(r.get('HL1').active).toBe(true);
    expect(r.msgs()).toContain('FWD và REV');
    r.set('SA1', false);
    expect(r.get('HL1').active).toBe(false);
  });
  it('tần số đặt đổi nhãn; mất pha đầu vào thì lỗi', () => {
    const p = withParam(TEMPLATES.find((t) => t.id === 'vfd')!.build(), 'INV1', 'frequency', 45);
    const r = new Run(p);
    r.set('SA1', true);
    r.wait(6);
    expect(r.get('INV1').label).toContain('Chạy thuận 45.0 Hz');
    // Chọn nguồn vào 220 V 1 pha nhưng cấp 380 V 3 pha vào L1-L2: sai điện áp
    const q = withParam(p, 'INV1', 'input', '220 V 1 pha');
    const r2 = new Run(q);
    r2.set('SA1', true);
    expect(r2.get('M1').active).toBe(false);
    expect(r2.get('INV1').tone).toBe('error');
  });
  it('tần số trên 50 Hz giữ điện áp, vẫn chạy', () => {
    const r = new Run(withParam(withParam(TEMPLATES.find((t) => t.id === 'vfd')!.build(), 'INV1', 'frequency', 60), 'INV1', 'maxFreq', 60));
    r.set('SA1', true);
    r.wait(6);
    expect(r.get('INV1').label).toContain('60.0 Hz');
    expect(r.get('M1').active).toBe(true);
  });
});

describe('PLC', () => {
  it('start/stop tự giữ trong chương trình', () => {
    const r = tpl('plcmotor');
    expect(r.get('PLC1').label).toContain('RUN');
    expect(r.get('PLC1').label).toContain('I:0100');
    expect(r.get('M1').active).toBe(false);
    r.tap('SB2');
    expect(r.get('KM1').active).toBe(true);
    expect(r.get('M1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('PLC1').label).toContain('Q:1100');
    r.set('SB1', true);
    expect(r.get('M1').active).toBe(false);
    r.set('SB1', false);
    expect(r.get('M1').active).toBe(false); // không tự chạy lại
  });
  it('chương trình quyết định: bỏ phần tự giữ thì nhả nút là dừng', () => {
    const r = new Run(withParam(TEMPLATES.find((t) => t.id === 'plcmotor')!.build(), 'PLC1', 'program', 'Q0 = I0 AND I1'));
    r.set('SB2', true);
    expect(r.get('M1').active).toBe(true);
    r.set('SB2', false);
    expect(r.get('M1').active).toBe(false);
  });
  it('không có chương trình thì ngõ ra ngắt và có thông báo; lỗi cú pháp được báo', () => {
    const base = TEMPLATES.find((t) => t.id === 'plcmotor')!.build();
    const r = new Run(withParam(base, 'PLC1', 'program', ''));
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
    expect(r.msgs()).toContain('chưa có chương trình');
    const r2 = new Run(withParam(base, 'PLC1', 'program', 'Q0 = I0 AND'));
    expect(r2.msgs()).toContain('lỗi chương trình');
  });
  it('cắt áp tô mát lực thì động cơ dừng nhưng PLC vẫn chạy (nguồn riêng)', () => {
    const r = tpl('plcmotor');
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    r.set('QF1', false);
    expect(r.get('M1').active).toBe(false);
    expect(r.get('PLC1').label).toContain('RUN');
  });
  it('đèn luân phiên dùng hai TON', () => {
    const r = tpl('plcblink');
    expect(r.get('HL1').active).toBe(false);
    r.set('SA1', true);
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('HL2').active).toBe(false);
    expect(needsTick(r.p, r.sim)).toBe(true);
    r.wait(2.2);
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('HL2').active).toBe(true);
    r.wait(2.0);
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('HL2').active).toBe(false);
    r.set('SA1', false);
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('HL2').active).toBe(false);
  });
  it('nguồn cấp sai loại thì PLC không chạy', () => {
    const r = new Run(withParam(TEMPLATES.find((t) => t.id === 'plcblink')!.build(), 'PLC1', 'supply', '24 V DC'));
    r.set('SA1', true);
    expect(r.get('HL1').active).toBe(false);
    expect(r.msgs()).toContain('nguồn cấp không khớp');
  });
});

describe('thiết bị mới có hành vi', () => {
  const circuit = (breaker: string, extra: [string, string][] = []) =>
    make(
      'new',
      [
        { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
        { key: 'BUS', type: 'busbar', tag: 'XB1', at: [0, 1] },
        { key: 'QF', type: breaker, tag: 'QF1', at: [0, 2] },
        { key: 'TB', type: 'terminal', tag: 'XT1', at: [1, 1] },
        { key: 'M', type: 'motor3', tag: 'M1', at: [0, 3] },
      ],
      [
        ['G.L1', 'BUS.L1'], ['G.L2', 'BUS.L2'], ['G.L3', 'BUS.L3'],
        ['BUS.L1b', 'QF.1'], ['BUS.L2b', 'QF.3'], ['BUS.L3b', 'QF.5'],
        ['QF.2', 'M.U1'], ['QF.4', 'M.V1'], ['QF.6', 'M.W1'],
        ['M.U1', 'M.W2'], ['M.V1', 'M.U2'], ['M.W1', 'M.V2'],
        ...extra,
      ],
    );
  it.each(['rcd', 'rcbo', 'mpcb'])('%s đóng cắt như áp tô mát', (t) => {
    const r = new Run(circuit(t));
    expect(r.get('M1').active).toBe(true);
    r.set('QF1', false);
    expect(r.get('M1').active).toBe(false);
    r.set('QF1', true);
    expect(r.get('M1').active).toBe(true);
  });
  it('nút dừng khẩn cấp nhấn thì khoá mở tiếp điểm 11-12 và đóng 13-14', () => {
    const p = make(
      'es',
      [
        { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
        { key: 'ES', type: 'estop', tag: 'SB0', at: [0, 1] },
        { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [0, 2] },
        { key: 'HL2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [1, 2] },
      ],
      [['G.L', 'ES.11'], ['ES.12', 'HL.X1'], ['HL.X2', 'G.N'], ['G.L', 'ES.13'], ['ES.14', 'HL2.X1'], ['HL2.X2', 'G.N']],
    );
    const r = new Run(p);
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('HL2').active).toBe(false);
    r.set('SB0', true);
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('HL2').active).toBe(true);
    expect(r.get('SB0').label).toContain('khoá');
    r.set('SB0', false);
    expect(r.get('HL1').active).toBe(true);
  });
  it('thiết bị chưa mô phỏng được nêu rõ, thiết bị đã mô phỏng thì không', () => {
    const p = make('v', [{ key: 'V', type: 'dmm', tag: 'PM1', at: [0, 0] }, { key: 'G', type: 'source_ac1', tag: 'G1', at: [1, 0] }], []);
    expect(new Run(p).msgs()).toContain('Đồng hồ vạn năng');
    expect(new Run(circuit('mcb')).msgs()).not.toContain('Chưa mô phỏng');
  });
});

describe('khí nén và đồng hồ đo', () => {
  it('xi lanh duỗi khi nhấn nút, cảm biến và đèn theo vị trí', () => {
    const r = tpl('pneumatic');
    expect(r.get('MC1').active).toBe(true);
    expect(r.get('MA1').label).toBe('Thu về');
    expect(r.get('HL1').active).toBe(false);
    r.set('SB1', true);
    expect(r.get('YV1').active).toBe(true);
    expect(r.get('MA1').label).toBe('Duỗi ra');
    expect(r.get('BM1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    r.set('SB1', false);
    expect(r.get('MA1').label).toBe('Thu về');
    expect(r.get('HL1').active).toBe(false);
    expect(r.msgs()).toContain('Khí nén chỉ mô phỏng');
    expect(r.msgs()).not.toContain('Chưa mô phỏng');
  });
  it('không có áp khi máy nén mất điện hoặc cuộn sai điện áp', () => {
    const base = TEMPLATES.find((t) => t.id === 'pneumatic')!.build();
    const r = new Run(base);
    r.set('QF1', false);
    r.set('SB1', true);
    expect(r.get('MC1').active).toBe(false);
    expect(r.get('MA1').label).toBe('Thu về'); // khí không có áp nên giữ nguyên vị trí
    const r2 = new Run(withParam(base, 'YV1', 'coil', '220 V AC'));
    r2.set('SB1', true);
    expect(r2.get('YV1').active).toBe(false);
    expect(r2.get('MA1').label).toBe('Thu về');
  });
  it('cảm biến chưa gắn xi lanh thì cảnh báo', () => {
    const r = new Run(withParam(TEMPLATES.find((t) => t.id === 'pneumatic')!.build(), 'BM1', 'cylinder', ''));
    expect(r.msgs()).toContain('chưa nhập');
  });
  it('volt kế đo điện áp thật và báo sai loại / quá thang', () => {
    const mk = (kind: string, range: number) =>
      make(
        'vm',
        [
          { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
          { key: 'V', type: 'voltmeter', tag: 'PV1', params: { kind, range }, at: [1, 0] },
        ],
        [['G.L', 'V.1'], ['G.N', 'V.2']],
      );
    expect(new Run(mk('AC', 500)).get('PV1').label).toBe('220 V AC');
    expect(new Run(mk('DC', 500)).get('PV1').label).toContain('Sai loại');
    expect(new Run(mk('AC', 100)).get('PV1').label).toBe('Quá thang');
  });
});

describe('cảm biến và công tắc áp suất', () => {
  const base = () => TEMPLATES.find((t) => t.id === 'sensors')!.build();
  it('PNP NO điều khiển relay; NC đảo ngược', () => {
    const r = new Run(base());
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('BP1').label).toContain('Không có vật');
    r.set('BP1', true);
    expect(r.get('BP1').label).toContain('Có vật');
    expect(r.get('KA1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    r.set('BP1', false);
    expect(r.get('HL1').active).toBe(false);
    const nc = new Run(withParam(base(), 'BP1', 'kind', 'PNP - NC'));
    expect(nc.get('HL1').active).toBe(true);
    nc.set('BP1', true);
    expect(nc.get('HL1').active).toBe(false);
  });
  it('NPN kéo BK xuống 0 V nên đèn nối với + sáng', () => {
    const r = new Run(base());
    expect(r.get('HL2').active).toBe(false);
    r.set('BP2', true);
    expect(r.get('HL2').active).toBe(true);
    r.set('BP2', false);
    expect(r.get('HL2').active).toBe(false);
  });
  it('công tắc áp suất đổi COM-NO / COM-NC', () => {
    const r = new Run(base());
    expect(r.get('HL3').active).toBe(false);
    expect(r.get('HL4').active).toBe(true);
    r.set('SP1', true);
    expect(r.get('HL3').active).toBe(true);
    expect(r.get('HL4').active).toBe(false);
  });
  it('mất nguồn 24 V thì ngõ ra không làm việc và có cảnh báo', () => {
    const p = base();
    const id = idOf(p, 'BP1');
    // bỏ dây cấp BN của BP1
    const cut = p.connections.filter((c) => !((c.from.deviceId === id && c.from.pinId === 'BN') || (c.to.deviceId === id && c.to.pinId === 'BN')));
    const r = new Run({ ...p, connections: cut });
    r.set('BP1', true);
    expect(r.get('HL1').active).toBe(false);
    expect(r.msgs()).toContain('nguồn cấp không đúng');
  });
  it('ngõ ra tương tự của cảm biến laser được báo là chưa mô phỏng', () => {
    const p = make('l', [{ key: 'L', type: 'laser', tag: 'BL1', params: { kind: '4-20 mA' }, at: [0, 0] }], []);
    expect(new Run(p).msgs()).toContain('chưa mô phỏng');
  });
});
