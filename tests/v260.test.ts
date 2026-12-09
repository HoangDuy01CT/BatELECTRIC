import { describe, expect, it } from 'vitest';
import { DEVICES } from '../src/devices';
import { isRelayLayoutType } from '../src/devices/relayLayout';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { TEMPLATES, make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { Dev } from '../src/simulation/templates';

const byTag = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const RELAYS = DEVICES.filter((d) => isRelayLayoutType(d.type));

describe('bố cục rơ le và timer (0.26.0)', () => {
  it('có 12 loại rơ le/timer, chân nằm trong hộp và không chồng nhau', () => {
    expect(RELAYS.length).toBe(12);
    for (const d of RELAYS) {
      for (const p of d.pins) {
        expect(p.pos2d.x >= 0 && p.pos2d.x <= d.size2d.w && p.pos2d.y >= 0 && p.pos2d.y <= d.size2d.h, `${d.type}:${p.id}`).toBe(true);
      }
      for (let i = 0; i < d.pins.length; i++)
        for (let j = i + 1; j < d.pins.length; j++) {
          const a = d.pins[i].pos2d, b = d.pins[j].pos2d;
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${d.type}:${d.pins[i].id}-${d.pins[j].id}`).toBeGreaterThanOrEqual(30);
        }
    }
  });
  it('rơ le đế 8 và 11 chân có đúng số chân và số chân ghi trên đế', () => {
    const ids = (t: string) => DEVICES.find((d) => d.type === t)!.pins.map((p) => p.id).sort();
    expect(ids('relay_8')).toEqual(['1', '3', '4', '5', '6', '8', 'A1', 'A2']);
    expect(ids('relay_11')).toEqual(['1', '11', '3', '4', '5', '6', '7', '8', '9', 'A1', 'A2']);
    expect(ids('relay_led')).toEqual(['A1', 'A2', 'COM', 'NC', 'NO']);
    const label = (t: string, id: string) => DEVICES.find((d) => d.type === t)!.pins.find((p) => p.id === id)!.label;
    expect(label('relay_8', 'A1')).toBe('2');
    expect(label('relay_8', 'A2')).toBe('7');
    expect(label('relay_11', 'A2')).toBe('10');
  });
});

describe('rơ le đế cắm: tiếp điểm đổi theo cuộn dây', () => {
  const cases: Record<string, { c: string; no: string; nc: string }[]> = {
    relay_8: [{ c: '1', no: '3', nc: '4' }, { c: '8', no: '6', nc: '5' }],
    relay_11: [{ c: '1', no: '3', nc: '4' }, { c: '6', no: '7', nc: '5' }, { c: '11', no: '9', nc: '8' }],
    relay_led: [{ c: 'COM', no: 'NO', nc: 'NC' }],
  };
  for (const [type, sets] of Object.entries(cases)) {
    it(`${type}: chưa hút thì chung nối thường đóng, hút thì nối thường mở`, () => {
      sets.forEach((s, i) => {
        const dev: Dev[] = [
          { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
          { key: 'SA', type: 'selector', tag: 'SA1', at: [0, 1] },
          { key: 'K', type: type, tag: 'KA1', params: { coilVoltage: '220 V AC' }, at: [1, 1] },
          { key: 'H1', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [0, 3] },
          { key: 'H2', type: 'lamp', tag: 'HL2', params: { voltage: 220 }, at: [1, 3] },
        ];
        const wires: [string, string][] = [
          ['G.L', 'SA.COM'], ['SA.P1', 'K.A1'], ['K.A2', 'G.N'], ['G.L', `K.${s.c}`],
          [`K.${s.nc}`, 'H1.X1'], [`K.${s.no}`, 'H2.X1'], ['H1.X2', 'G.N'], ['H2.X2', 'G.N'],
        ];
        const p = make('t', dev, wires);
        const base = settle(p, createSim(p));
        const off = evaluate(p, base);
        expect(off.status[byTag(p, 'KA1')].active, `${type} bộ ${i + 1}`).toBe(false);
        expect(off.status[byTag(p, 'HL1')].active, `${type} bộ ${i + 1} nhả`).toBe(true);
        expect(off.status[byTag(p, 'HL2')].active).toBe(false);
        const on = evaluate(p, settle(p, setInput(base, byTag(p, 'SA1'), true)));
        expect(on.status[byTag(p, 'KA1')].active).toBe(true);
        expect(on.status[byTag(p, 'HL1')].active, `${type} bộ ${i + 1} hút`).toBe(false);
        expect(on.status[byTag(p, 'HL2')].active).toBe(true);
      });
    });
  }
});

describe('timer: cờ trạng thái và số đếm để vẽ', () => {
  it('có điện cuộn thì bật cờ pwr và cnt, số đếm bằng thời gian còn lại', () => {
    const p = TEMPLATES.find((t) => t.id === 'timer')!.build();
    const kt = byTag(p, 'KT1');
    const s0 = evaluate(p, settle(p, createSim(p)));
    expect(s0.status[kt].flags).toEqual({ pwr: false, cnt: false });
    expect(s0.status[kt].readout).toBeUndefined();
    const s1 = evaluate(p, settle(p, setInput(settle(p, createSim(p)), byTag(p, 'SA1'), true)));
    expect(s1.status[kt].flags).toEqual({ pwr: true, cnt: true });
    expect(s1.status[kt].readout).toBe('5.0');
  });
});
