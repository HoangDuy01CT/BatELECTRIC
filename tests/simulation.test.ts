import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;

class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  get(tag: string) {
    return evaluate(this.p, this.sim).status[idOf(this.p, tag)];
  }
  press(tag: string, v = true) {
    this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag), v));
  }
  click(tag: string) {
    this.press(tag, !this.sim.inputs[idOf(this.p, tag)]);
  }
  tap(tag: string) {
    this.press(tag, true);
    this.press(tag, false);
  }
  wait(sec: number) {
    for (let t = 0; t < sec; t += 0.1) this.sim = step(this.p, this.sim, 0.1);
  }
  res() {
    return evaluate(this.p, this.sim);
  }
}

describe('mạch mẫu dựng đúng', () => {
  it('cả 14 mạch dựng được, mọi dây hợp lệ, không ngắn mạch lúc nghỉ', () => {
    expect(TEMPLATES).toHaveLength(21);
    for (const t of TEMPLATES) {
      const p = t.build();
      expect(Object.keys(p.devices).length, t.id).toBeGreaterThan(2);
      expect(Object.keys(p.layouts.view2d).sort(), t.id).toEqual(Object.keys(p.layouts.schematic).sort());
      const r = new Run(p).res();
      expect(r.shorted, t.id).toBe(false);
      expect(r.messages.filter((m) => m.tone === 'error'), t.id).toEqual([]);
    }
  });
});

describe('đèn bật/tắt', () => {
  it('sáng khi công tắc ở vị trí I', () => {
    const r = new Run(tpl('lamp'));
    expect(r.get('HL1').active).toBe(false);
    r.click('SA1');
    expect(r.get('HL1').active).toBe(true);
    r.click('SA1');
    expect(r.get('HL1').active).toBe(false);
  });
  it('sai điện áp đèn thì không sáng và có thông báo', () => {
    const p = tpl('lamp');
    const id = idOf(p, 'HL1');
    const q = { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { voltage: 24 } } } };
    const r = new Run(q);
    r.click('SA1');
    expect(r.get('HL1').active).toBe(false);
    expect(r.res().messages.some((m) => m.text.includes('HL1'))).toBe(true);
  });
});

describe('tự giữ contactor', () => {
  it('nhấn START rồi nhả vẫn giữ, STOP nhả', () => {
    const r = new Run(tpl('selfhold'));
    expect(r.get('KM1').active).toBe(false);
    r.press('SB2');
    expect(r.get('KM1').active).toBe(true);
    r.press('SB2', false);
    expect(r.get('KM1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    r.tap('SB1');
    expect(r.get('KM1').active).toBe(false);
    expect(r.get('HL1').active).toBe(false);
  });
  it('không có tự giữ khi bỏ dây tiếp điểm phụ', () => {
    const p = tpl('selfhold');
    const km = idOf(p, 'KM1');
    const q = { ...p, connections: p.connections.filter((c) => !(c.from.deviceId === km && c.from.pinId === '14')) };
    const r = new Run(q);
    r.press('SB2');
    expect(r.get('KM1').active).toBe(true);
    r.press('SB2', false);
    expect(r.get('KM1').active).toBe(false);
  });
});

describe('động cơ chạy trực tiếp', () => {
  it('START chạy thuận, STOP dừng', () => {
    const r = new Run(tpl('direct'));
    expect(r.get('M1').active).toBe(false);
    r.tap('SB2');
    expect(r.get('KM1').active).toBe(true);
    expect(r.get('M1')).toMatchObject({ active: true, dir: 1 });
    r.tap('SB1');
    expect(r.get('M1').active).toBe(false);
  });
  it('rơ-le nhiệt nhảy thì dừng và không chạy lại cho tới khi reset', () => {
    const r = new Run(tpl('direct'));
    r.tap('SB2');
    r.click('FR1');
    expect(r.get('M1').active).toBe(false);
    expect(r.get('KM1').active).toBe(false);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
    r.click('FR1');
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
  });
  it('cắt áp tô mát thì động cơ dừng', () => {
    const r = new Run(tpl('direct'));
    r.tap('SB2');
    r.click('QF1');
    expect(r.get('M1').active).toBe(false);
  });
  it('mất một pha thì động cơ không chạy', () => {
    const p = tpl('direct');
    const g = idOf(p, 'G1');
    const qf = idOf(p, 'QF1');
    const q = { ...p, connections: p.connections.filter((c) => !(c.from.deviceId === g && c.from.pinId === 'L2' && c.to.deviceId === qf)) };
    const r = new Run(q);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
  });
});

describe('đảo chiều', () => {
  it('thuận, liên động, dừng, rồi nghịch', () => {
    const r = new Run(tpl('reversing'));
    r.tap('SB2');
    expect(r.get('M1')).toMatchObject({ active: true, dir: 1 });
    r.tap('SB3');
    expect(r.get('KM2').active).toBe(false);
    expect(r.get('M1').dir).toBe(1);
    expect(r.res().shorted).toBe(false);
    r.tap('SB1');
    expect(r.get('M1').active).toBe(false);
    r.tap('SB3');
    expect(r.get('KM2').active).toBe(true);
    expect(r.get('KM1').active).toBe(false);
    expect(r.get('M1')).toMatchObject({ active: true, dir: -1 });
    r.tap('SB2');
    expect(r.get('KM1').active).toBe(false);
  });
  it('bỏ liên động rồi hút cả hai contactor thì báo ngắn mạch', () => {
    const p = tpl('reversing');
    const km2 = idOf(p, 'KM2');
    const km1 = idOf(p, 'KM1');
    // nối thẳng SB2.14 và SB3.14 vào cả hai cuộn dây, bỏ khoá liên động
    const noLock = p.connections.filter((c) => !['21', '22'].some((x) => [c.from, c.to].some((e) => (e.deviceId === km1 || e.deviceId === km2) && e.pinId === x)));
    const sb2 = idOf(p, 'SB2');
    const sb3 = idOf(p, 'SB3');
    const mk = (a: string, ap: string, b: string, bp: string, i: number) => ({
      id: `x${i}`,
      from: { deviceId: a, pinId: ap },
      to: { deviceId: b, pinId: bp },
    });
    const q = { ...p, connections: [...noLock, mk(sb2, '14', km1, 'A1', 1), mk(sb3, '14', km2, 'A1', 2)] };
    const r = new Run(q);
    r.press('SB2');
    r.press('SB3');
    expect(r.res().shorted).toBe(true);
    expect(r.res().messages.some((m) => m.text.includes('NGẮN MẠCH'))).toBe(true);
    expect(r.res().messages.some((m) => m.text.includes('không ổn định'))).toBe(false);
  });
});

describe('sao – tam giác', () => {
  it('chạy sao rồi sang tam giác sau thời gian đặt', () => {
    const r = new Run(tpl('stardelta'));
    r.tap('SB2');
    expect(r.get('KM1').active).toBe(true);
    expect(r.get('KM2').active).toBe(true);
    expect(r.get('KM3').active).toBe(false);
    expect(r.get('M1').active).toBe(true);
    expect(r.get('M1').label).toContain('sao');
    r.wait(3);
    expect(r.get('KM2').active).toBe(true);
    expect(r.get('KM3').active).toBe(false);
    r.wait(2.3);
    expect(r.get('KM2').active).toBe(false);
    expect(r.get('KM3').active).toBe(true);
    expect(r.get('M1').active).toBe(true);
    expect(r.get('M1').label).not.toContain('sao');
    expect(r.res().shorted).toBe(false);
    r.tap('SB1');
    expect(r.get('KM1').active).toBe(false);
    expect(r.get('KM3').active).toBe(false);
    expect(r.get('M1').active).toBe(false);
    r.wait(1);
    expect(r.get('KT1').active).toBe(false);
  });
});

describe('rơ-le thời gian', () => {
  it('ON-delay: HL1 sáng lúc chờ, HL2 sáng sau 5 s, reset khi cắt', () => {
    const r = new Run(tpl('timer'));
    r.click('SA1');
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('HL2').active).toBe(false);
    r.wait(4);
    expect(r.get('HL2').active).toBe(false);
    expect(r.get('KT1').label).toContain('Đếm');
    r.wait(1.2);
    expect(r.get('HL1').active).toBe(false);
    expect(r.get('HL2').active).toBe(true);
    r.click('SA1');
    expect(r.get('HL2').active).toBe(false);
  });
});

describe('an toàn của bộ máy', () => {
  it('ngắn mạch nguồn được phát hiện', () => {
    const p = tpl('lamp');
    const g = idOf(p, 'G1');
    const q = {
      ...p,
      connections: [...p.connections, { id: 'bad', from: { deviceId: g, pinId: 'L' }, to: { deviceId: g, pinId: 'N' } }],
    };
    expect(evaluate(q, settle(q, createSim(q))).shorted).toBe(true);
  });
  it('mạch dao động được báo thay vì treo', () => {
    const p = tpl('selfhold');
    const km = idOf(p, 'KM1');
    const g = idOf(p, 'G1');
    // L1 -> KM1.21 -> KM1.22 -> KM1.A1: tiếp điểm thường đóng của chính nó trước cuộn dây
    const q = {
      ...p,
      connections: [
        { id: 'o1', from: { deviceId: g, pinId: 'L1' }, to: { deviceId: km, pinId: '21' } },
        { id: 'o2', from: { deviceId: km, pinId: '22' }, to: { deviceId: km, pinId: 'A1' } },
        { id: 'o3', from: { deviceId: km, pinId: 'A2' }, to: { deviceId: g, pinId: 'N' } },
      ],
    };
    const s = settle(q, createSim(q));
    expect(s.oscillating).toBe(true);
    expect(evaluate(q, s).messages.some((m) => m.text.includes('không ổn định'))).toBe(true);
  });
  it('dây có điện được tô theo pha', () => {
    const r = new Run(tpl('direct'));
    const res = r.res();
    const phases = new Set(Object.values(res.wires).map((w) => w.phase));
    expect(phases.has('L1')).toBe(true);
    expect(phases.has('none')).toBe(true);
  });
});

describe('hai động cơ tuần tự', () => {
  it('M2 chỉ chạy sau M1; dừng chung; quá tải một động cơ cắt cả hai', () => {
    const r = new Run(tpl('sequence'));
    r.tap('SB3');
    expect(r.get('KM2').active).toBe(false);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    expect(r.get('M2').active).toBe(false);
    r.tap('SB3');
    expect(r.get('M2').active).toBe(true);
    expect(r.get('M1').active).toBe(true);
    expect(r.res().shorted).toBe(false);
    r.tap('SB1');
    expect(r.get('M1').active || r.get('M2').active).toBe(false);
    r.tap('SB2');
    r.tap('SB3');
    r.click('FR2');
    expect(r.get('M1').active || r.get('M2').active).toBe(false);
  });
});

describe('dừng khẩn cấp', () => {
  it('phải reset trước khi chạy; SB0 cắt tất cả và không tự chạy lại', () => {
    const r = new Run(tpl('emergency'));
    expect(r.get('HL2').active).toBe(true);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
    r.tap('SB3');
    expect(r.get('KA1').active).toBe(true);
    expect(r.get('HL2').active).toBe(false);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    r.press('SB0');
    expect(r.get('M1').active).toBe(false);
    expect(r.get('KA1').active).toBe(false);
    expect(r.get('HL2').active).toBe(true);
    r.press('SB0', false);
    expect(r.get('M1').active).toBe(false);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
    r.tap('SB3');
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    expect(r.res().shorted).toBe(false);
  });
});

describe('mạch mẫu biến áp / nguồn DC / mất pha', () => {
  it('biến áp 380/24 V cấp điều khiển; sai định mức sơ cấp thì không chạy', () => {
    const r = new Run(tpl('trafo'));
    expect(r.get('T1').label).toContain('24');
    r.tap('SB2');
    expect(r.get('KM1').active).toBe(true);
    expect(r.get('M1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    r.tap('SB1');
    expect(r.get('M1').active).toBe(false);
    const p = tpl('trafo');
    const t = idOf(p, 'T1');
    const q = { ...p, devices: { ...p.devices, [t]: { ...p.devices[t], params: { ...p.devices[t].params, primary: 220 } } } };
    const r2 = new Run(q);
    r2.tap('SB2');
    expect(r2.get('M1').active).toBe(false);
  });

  it('DC 24 V tự giữ, tiếp điểm cách ly đóng cắt đèn 220 V', () => {
    const r = new Run(tpl('dc24'));
    expect(r.get('PS1').label).toContain('24');
    r.tap('SB2');
    expect(r.get('KA1').active).toBe(true);
    expect(r.get('HL1').active).toBe(true);
    expect(r.get('HL2').active).toBe(true);
    r.tap('SB1');
    expect(r.get('KA1').active).toBe(false);
    expect(r.get('HL2').active).toBe(false);
    expect(r.res().shorted).toBe(false);
  });

  it('mất pha L3 làm động cơ dừng và báo đèn lỗi; khôi phục thì chạy lại', () => {
    const r = new Run(tpl('phaseloss'));
    expect(r.get('KP1').label).toBe('Đủ pha');
    expect(r.get('HL2').active).toBe(false);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    r.click('SA1');
    expect(r.get('KP1').label).toBe('Lỗi pha');
    expect(r.get('M1').active).toBe(false);
    expect(r.get('HL2').active).toBe(true);
    r.tap('SB2');
    expect(r.get('M1').active).toBe(false);
    r.click('SA1');
    r.tap('SB2');
    expect(r.get('M1').active).toBe(true);
    expect(r.res().shorted).toBe(false);
  });
});
