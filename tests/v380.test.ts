import { describe, it, expect } from 'vitest';
import { diffSounds, ambientSounds, soundCat } from '../src/audio/events';
import type { SimResult, DeviceStatus } from '../src/simulation/types';

const res = (s: Record<string, Partial<DeviceStatus>>): SimResult => ({
  status: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { active: false, label: '', tone: 'off', ...v } as DeviceStatus])),
  wires: {}, messages: [], shorted: false,
});
const types: Record<string, string> = { a: 'contactor_a', b: 'pb_start', c: 'mcb2', d: 'fuse3', e: 'motor3', f: 'vfd', g: 'buzzer', h: 'lamp', i: 'cyl_double', j: 'valve52', k: 'transformer', l: 'resistor', m: 'proximity', n: 'plc' };
const t = (id: string) => types[id];

describe('v0.38 âm thanh', () => {
  it('phân loại thiết bị, kể cả biến thể', () => {
    expect(soundCat('contactor_4p')).toBe('clack');
    expect(soundCat('mcb4')).toBe('breaker');
    expect(soundCat('timer_dig_on')).toBe('clack');
    expect(soundCat('fuse2')).toBe('fuse');
    expect(soundCat('conveyor')).toBe('motor');
    expect(soundCat('không_có')).toBe('other');
  });
  it('contactor hút/nhả, nút nhấn, áp tô mát, van, xi lanh', () => {
    const p = res({ a: { active: false }, b: { active: false }, c: { active: false }, j: { active: false }, i: { active: false } });
    const n = res({ a: { active: true }, b: { active: true }, c: { active: true }, j: { active: true }, i: { active: true } });
    const k = diffSounds(p, n, t).map((e) => e.kind).sort();
    expect(k).toEqual(['breaker-on', 'click-on', 'clack-on', 'hiss', 'valve'].sort());
    expect(diffSounds(n, p, t).map((e) => e.kind)).toContain('clack-off');
  });
  it('bảo vệ nhảy, cầu chì đứt, thiết bị hỏng', () => {
    const p = res({ c: { active: true }, d: { active: true }, e: {} });
    const n = res({ c: { active: false, tripped: true }, d: { active: false, tripped: true }, e: { label: 'HỎNG – cháy cuộn dây' } });
    const k = diffSounds(p, n, t).map((e) => e.kind).sort();
    expect(k).toEqual(['fail', 'fuse', 'trip']);
  });
  it('linh kiện thụ động và trạng thái không đổi thì im lặng', () => {
    const p = res({ l: { active: false }, a: { active: true } });
    const n = res({ l: { active: true }, a: { active: true } });
    expect(diffSounds(p, n, t)).toEqual([]);
    expect(diffSounds(null, n, t)).toEqual([]);
  });
  it('gộp tiếng cùng loại (tối đa 2)', () => {
    const ids = ['a', 'a2', 'a3', 'a4'];
    const ty = (id: string) => (ids.includes(id) ? 'contactor' : undefined);
    const p = res(Object.fromEntries(ids.map((i) => [i, { active: false }])));
    const n = res(Object.fromEntries(ids.map((i) => [i, { active: true }])));
    expect(diffSounds(p, n, ty).length).toBe(2);
  });
  it('tiếng liên tục: động cơ theo tốc độ, biến tần theo tần số, còi, biến áp', () => {
    const a = ambientSounds(res({ e: { active: true, speed: 0.5 }, f: { active: true, freq: 25 }, g: { active: true }, k: { active: true }, h: { active: true } }), t);
    const by = Object.fromEntries(a.map((x) => [x.id, x]));
    expect(by.e.voice).toBe('motor');
    expect(by.e.pitch).toBeCloseTo(0.5);
    expect(by.f.voice).toBe('drive');
    expect(by.f.pitch).toBeCloseTo(0.5);
    expect(by.g.voice).toBe('buzzer');
    expect(by.k.voice).toBe('xfmr');
    expect(by.h).toBeUndefined();
  });
  it('động cơ dừng, biến tần 0 Hz, thiết bị hỏng thì không kêu', () => {
    const a = ambientSounds(res({ e: { active: false, speed: 0 }, f: { active: true, freq: 0 }, g: { active: true, label: 'HỎNG' } }), t);
    expect(a).toEqual([]);
  });
});
