import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const byTag = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const swapPins = (p: CircuitProject, tag: string, a: string, b: string): CircuitProject => {
  const id = byTag(p, tag);
  const sw = (r: { deviceId: string; pinId: string }) => (r.deviceId === id ? { ...r, pinId: r.pinId === a ? b : r.pinId === b ? a : r.pinId } : r);
  return { ...p, connections: p.connections.map((c) => ({ ...c, from: sw(c.from), to: sw(c.to) })) };
};
const run = (p: CircuitProject, on: string[]) => {
  let s = settle(p, createSim(p));
  for (const t of on) s = settle(p, setInput(s, byTag(p, t), true));
  return evaluate(p, s);
};

describe('động cơ bước (0.19.0)', () => {
  it('chưa có xung thì giữ vị trí, có xung thì quay, DIR đảo chiều', () => {
    const p = tpl('stepper');
    const m = byTag(p, 'M1');
    expect(run(p, []).status[m].active).toBe(false);
    const a = run(p, ['SA1']).status[m];
    expect(a.active).toBe(true);
    expect(a.label).toContain('300');
    const b = run(p, ['SA1', 'SA2']).status[m];
    expect(b.dir).toBe(-a.dir!);
  });
  it('tần số quá cao thì mất bước', () => {
    const p = tpl('stepper');
    const d = byTag(p, 'DR1');
    const q = { ...p, devices: { ...p.devices, [d]: { ...p.devices[d], params: { ...p.devices[d].params, pulseFreq: 20000 } } } };
    const r = run(q, ['SA1']);
    expect(r.status[byTag(q, 'M1')].active).toBe(false);
    expect(r.status[byTag(q, 'M1')].tone).toBe('error');
  });
  it('dây sai cặp cuộn thì không quay', () => {
    const p = swapPins(tpl('stepper'), 'M1', 'A-', 'B+');
    const r = run(p, ['SA1']).status[byTag(p, 'M1')];
    expect(r.active).toBe(false);
    expect(r.tone).toBe('error');
  });
  it('đảo A+ với A- chỉ đổi chiều quay', () => {
    const p0 = tpl('stepper');
    const p = swapPins(p0, 'M1', 'A+', 'A-');
    expect(run(p, ['SA1']).status[byTag(p, 'M1')].dir).toBe(-run(p0, ['SA1']).status[byTag(p0, 'M1')].dir!);
  });
  it('driver có dòng tiêu thụ khi có điện', () => {
    const p = tpl('stepper');
    expect(run(p, ['SA1']).status[byTag(p, 'DR1')].label).toContain('Quay');
  });
});

describe('servo (0.19.0)', () => {
  it('SON + CCW chạy thuận, CW chạy nghịch, cả hai thì không chạy', () => {
    const p = tpl('servo');
    const m = byTag(p, 'M1');
    expect(run(p, []).status[m].active).toBe(false);
    expect(run(p, ['SA2']).status[m].active).toBe(false);
    const f = run(p, ['SA1', 'SA2']).status[m];
    expect(f.active).toBe(true);
    expect(f.label).toContain('1500');
    expect(run(p, ['SA1', 'SA3']).status[m].dir).toBe(-f.dir!);
    expect(run(p, ['SA1', 'SA2', 'SA3']).status[m].active).toBe(false);
  });
  it('sai thứ tự U-V-W hoặc thiếu encoder thì lỗi', () => {
    const p = swapPins(tpl('servo'), 'M1', 'U', 'V');
    const r = run(p, ['SA1', 'SA2']).status[byTag(p, 'M1')];
    expect(r.active).toBe(false);
    expect(r.tone).toBe('error');
    const q = swapPins(tpl('servo'), 'M1', 'EA', 'EB');
    expect(run(q, ['SA1', 'SA2']).status[byTag(q, 'M1')].active).toBe(false);
  });
  it('tốc độ lệnh vượt định mức bị giới hạn', () => {
    const p = tpl('servo');
    const d = byTag(p, 'DR1');
    const q = { ...p, devices: { ...p.devices, [d]: { ...p.devices[d], params: { ...p.devices[d].params, speed: 5000 } } } };
    expect(run(q, ['SA1', 'SA2']).status[byTag(q, 'M1')].label).toContain('3000');
  });
});

describe('động cơ DC chỉnh tốc độ theo điện áp (0.19.0)', () => {
  it('điện áp phần ứng thấp hơn định mức thì quay chậm hơn, quá áp thì dừng', () => {
    const p = TEMPLATES.find((t) => t.id === 'motors')!.build();
    const ps = byTag(p, 'PS1');
    const m = byTag(p, 'M5');
    const setV = (v: number) => ({ ...p, devices: { ...p.devices, [ps]: { ...p.devices[ps], params: { ...p.devices[ps].params, output: v } } } });
    const full = run(setV(24), ['SA1']).status[m];
    const half = run(setV(12), ['SA1']).status[m];
    expect(half.active).toBe(true);
    expect(half.speed!).toBeLessThan(full.speed!);
    expect(half.label).toContain('50');
    expect(run(setV(36), ['SA1']).status[m].active).toBe(false);
  });
});
