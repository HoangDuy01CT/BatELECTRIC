import { describe, expect, it } from 'vitest';
import { createSim, evaluate, needsTick, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
type S = ReturnType<typeof createSim>;
const set = (p: CircuitProject, s: S, tag: string, v: boolean) => settle(p, setInput(s, idOf(p, tag), v));
const withParam = (p: CircuitProject, tag: string, k: string, v: string | number): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, [k]: v } } } };
};
const run = (p: CircuitProject, s: S, secs: number, dt = 0.02) => {
  let sim = s;
  for (let t = 0; t < secs; t += dt) sim = step(p, sim, dt);
  return sim;
};
const mo = (p: CircuitProject, s: S, tag = 'M1') => s.motion?.[idOf(p, tag)] ?? { pos: 0, vel: 0, goal: null, trig: false };
const st = (p: CircuitProject, s: S, tag = 'M1') => evaluate(p, s).status[idOf(p, tag)];

describe('động cơ bước định vị', () => {
  it('100 xung × 1,8° = 180°: quay đúng rồi dừng, giữ vị trí', () => {
    const p = tpl('stepangle');
    let s = settle(p, createSim(p));
    s = set(p, s, 'SA1', true);
    expect(needsTick(p, s)).toBe(true);
    s = run(p, s, 2);
    expect(mo(p, s).pos).toBeCloseTo(180, 5);
    expect(mo(p, s).vel).toBe(0);
    expect(st(p, s).label).toContain('Đã dừng tại 180.0°');
    expect(st(p, s).active).toBe(false);
    expect(needsTick(p, s)).toBe(false);
  });
  it('PUL vẫn bật thì không quay tiếp; tắt rồi bật lại thì quay thêm 180°', () => {
    const p = tpl('stepangle');
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, s, 2);
    s = run(p, s, 1);
    expect(mo(p, s).pos).toBeCloseTo(180, 5);
    s = set(p, s, 'SA1', false);
    s = set(p, s, 'SA1', true);
    s = run(p, s, 2);
    expect(mo(p, s).pos).toBeCloseTo(360, 5);
  });
  it('DIR đảo chiều: quay về -180°', () => {
    const p = tpl('stepangle');
    let s = set(p, settle(p, createSim(p)), 'SA2', true);
    s = set(p, s, 'SA1', true);
    s = run(p, s, 2);
    expect(mo(p, s).pos).toBeCloseTo(-180, 5);
  });
  it('tốc độ hình thang: đỉnh 150 vg/ph, tăng dần rồi giảm, đồ thị có mẫu', () => {
    const p = tpl('stepangle');
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = step(p, s, 0.02);
    expect(Math.abs(mo(p, s).vel)).toBeGreaterThan(0);
    expect(Math.abs(mo(p, s).vel)).toBeLessThan(300);
    s = run(p, s, 2);
    const tr = s.scope![idOf(p, 'M1')];
    const peak = Math.max(...tr.map((x) => Math.abs(x[1])));
    expect(peak).toBeLessThanOrEqual(150.01);
    expect(peak).toBeGreaterThan(140);
    expect(tr.length).toBeGreaterThan(5);
    expect(tr[tr.length - 1][1]).toBe(0);
  });
  it('vi bước 1/2 giảm một nửa góc mỗi xung: 100 xung = 90°', () => {
    const p = withParam(tpl('stepangle'), 'DR1', 'microstep', '2');
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, s, 3);
    expect(mo(p, s).pos).toBeCloseTo(90, 5);
  });
  it('số xung đổi theo thông số: 50 xung = 90°', () => {
    const p = withParam(tpl('stepangle'), 'DR1', 'pulses', 50);
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, s, 2);
    expect(mo(p, s).pos).toBeCloseTo(90, 5);
  });
  it('quán tính quá lớn: dốc tăng tốc vượt giới hạn thì báo mất bước và không quay', () => {
    const p = withParam(tpl('stepangle'), 'M1', 'inertia', 500);
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, s, 1);
    expect(st(p, s).tone).toBe('error');
    expect(st(p, s).label).toBeDefined();
    expect(mo(p, s).pos).toBe(0);
  });
  it('thời gian tăng tốc dài hơn thì đạt đỉnh chậm hơn', () => {
    const a = tpl('stepangle');
    const b = withParam(a, 'DR1', 'ramp', 400);
    const at = (p: CircuitProject) => {
      let s = set(p, settle(p, createSim(p)), 'SA1', true);
      s = run(p, s, 0.1);
      return Math.abs(mo(p, s).vel);
    };
    expect(at(a)).toBeGreaterThan(at(b) * 2);
  });
  it('chế độ liên tục cũ vẫn chạy: tốc độ bám lệnh 300 vg/ph và góc tăng dần', () => {
    const p = withParam(withParam(tpl('stepangle'), 'DR1', 'mode', 'Liên tục'), 'DR1', 'pulseFreq', 1000);
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, s, 1);
    expect(mo(p, s).vel).toBeCloseTo(300, 3);
    expect(mo(p, s).pos).toBeGreaterThan(1000);
    s = set(p, s, 'SA1', false);
    s = run(p, s, 1);
    expect(mo(p, s).vel).toBe(0);
  });
});

describe('servo định vị', () => {
  it('SON + CCW: quay đúng 180° rồi dừng, giữ vị trí', () => {
    const p = tpl('servoangle');
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = set(p, s, 'SA2', true);
    s = run(p, s, 2);
    expect(mo(p, s).pos).toBeCloseTo(180, 5);
    expect(st(p, s).label).toContain('180.0°');
    expect(st(p, s).active).toBe(false);
  });
  it('lệnh thứ hai cộng thêm 180°, CW quay ngược', () => {
    const p = tpl('servoangle');
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, set(p, s, 'SA2', true), 2);
    s = set(p, s, 'SA2', false);
    s = run(p, set(p, s, 'SA2', true), 2);
    expect(mo(p, s).pos).toBeCloseTo(360, 5);
    s = set(p, s, 'SA2', false);
    s = run(p, set(p, s, 'SA3', true), 2);
    expect(mo(p, s).pos).toBeCloseTo(180, 5);
  });
  it('tốc độ không vượt tốc độ lệnh; góc ngắn thì tam giác (không kịp đạt tốc độ tối đa)', () => {
    const p = withParam(tpl('servoangle'), 'DR1', 'angle', 10);
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, set(p, s, 'SA2', true), 2);
    const tr = s.scope![idOf(p, 'M1')];
    const peak = Math.max(...tr.map((x) => Math.abs(x[1])));
    expect(peak).toBeLessThan(200);
    expect(mo(p, s).pos).toBeCloseTo(10, 5);
    const q = tpl('servoangle');
    let s2 = set(q, settle(q, createSim(q)), 'SA1', true);
    s2 = run(q, set(q, s2, 'SA2', true), 2);
    expect(Math.max(...s2.scope![idOf(q, 'M1')].map((x) => Math.abs(x[1])))).toBeLessThanOrEqual(200.01);
  });
  it('chưa bật SON thì không nhận lệnh vị trí', () => {
    const p = tpl('servoangle');
    let s = set(p, settle(p, createSim(p)), 'SA2', true);
    s = run(p, s, 1);
    expect(mo(p, s).pos).toBe(0);
  });
  it('chế độ Tốc độ nội vẫn chạy liên tục như cũ', () => {
    const p = withParam(tpl('servoangle'), 'DR1', 'mode', 'Tốc độ nội');
    let s = set(p, settle(p, createSim(p)), 'SA1', true);
    s = run(p, set(p, s, 'SA2', true), 2);
    expect(mo(p, s).vel).toBeCloseTo(200, 3);
  });
});
