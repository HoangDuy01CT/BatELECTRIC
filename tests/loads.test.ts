import { describe, expect, it } from 'vitest';
import { CATEGORIES, DEVICES } from '../src/devices';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';

describe('nhóm Tải điện', () => {
  it('có nhóm riêng với đèn báo 3 màu, bóng đèn, đèn huỳnh quang, còi, động cơ', () => {
    expect(CATEGORIES.some((c) => c.id === 'load')).toBe(true);
    const types = DEVICES.filter((d) => d.category === 'load').map((d) => d.type);
    for (const t of ['lamp', 'lamp_green', 'lamp_red', 'lamp_yellow', 'bulb', 'fluorescent', 'buzzer', 'motor1', 'motor3', 'motor_2speed', 'motor_vibration', 'motor_dc'])
      expect(types).toContain(t);
  });

  it.each(['lamp_green', 'lamp_red', 'lamp_yellow', 'bulb', 'fluorescent', 'buzzer'])('%s sáng/kêu khi có điện 220 V và tắt khi cắt', (type) => {
    const p0 = TEMPLATES.find((t) => t.id === 'lamp')!.build();
    const hl = Object.values(p0.devices).find((d) => d.tag === 'HL1')!;
    const sa = Object.values(p0.devices).find((d) => d.tag === 'SA1')!;
    const p = { ...p0, devices: { ...p0.devices, [hl.id]: { ...hl, type } } };
    let sim = settle(p, createSim(p));
    expect(evaluate(p, sim).status[hl.id].active).toBe(false);
    sim = settle(p, setInput(sim, sa.id, true));
    const st = evaluate(p, sim).status[hl.id];
    expect(st.active).toBe(true);
    expect(st.label).toBe(type === 'buzzer' ? 'Kêu' : 'Sáng');
  });
});

describe('mô phỏng các động cơ tải điện', () => {
  const build = () => TEMPLATES.find((t) => t.id === 'motors')!.build();
  const byTag = (p: ReturnType<typeof build>, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
  it('mỗi động cơ dừng khi chưa đóng và chạy (có tốc độ, chiều) khi cấp điện', () => {
    const p = build();
    let sim = settle(p, createSim(p));
    for (const q of ['QF1', 'QF2', 'QF3', 'QF4']) sim = settle(p, setInput(sim, byTag(p, q), false));
    const st0 = evaluate(p, sim).status;
    for (const t of ['M1', 'M2', 'M3', 'M4', 'M5']) expect(st0[byTag(p, t)].active, t).toBe(false);
    for (const q of ['QF1', 'QF2', 'QF3', 'QF4', 'SA1']) sim = settle(p, setInput(sim, byTag(p, q), true));
    const st = evaluate(p, sim).status;
    for (const t of ['M1', 'M2', 'M3', 'M4', 'M5']) expect(st[byTag(p, t)].active, `${t}: ${st[byTag(p, t)].label}`).toBe(true);
    expect(st[byTag(p, 'M3')].label).toContain('Tốc độ thấp');
    expect(st[byTag(p, 'M3')].speed).toBeCloseTo(0.5);
    expect(st[byTag(p, 'M2')].speed).toBeCloseTo(1);
    expect(st[byTag(p, 'M4')].label).toBe('Đang rung');
    expect(st[byTag(p, 'M5')].dir).toBe(1);
  });
  it('đảo cực động cơ DC thì quay ngược; sai điện áp thì không chạy', () => {
    const p0 = build();
    const m5 = byTag(p0, 'M5');
    const rev = {
      ...p0,
      connections: p0.connections.map((c) => {
        const sw = (r: { deviceId: string; pinId: string }) => (r.deviceId === m5 ? { ...r, pinId: r.pinId === 'A+' ? 'A-' : r.pinId === 'A-' ? 'A+' : r.pinId } : r);
        return { ...c, from: sw(c.from), to: sw(c.to) };
      }),
    };
    let sim = settle(rev, createSim(rev));
    sim = settle(rev, setInput(sim, byTag(rev, 'SA1'), true));
    expect(evaluate(rev, sim).status[m5].dir).toBe(-1);
    const bad = { ...p0, devices: { ...p0.devices, [m5]: { ...p0.devices[m5], params: { ...p0.devices[m5].params, voltage: 220 } } } };
    let s2 = settle(bad, createSim(bad));
    s2 = settle(bad, setInput(s2, byTag(bad, 'SA1'), true));
    expect(evaluate(bad, s2).status[m5].active).toBe(false);
  });
});
