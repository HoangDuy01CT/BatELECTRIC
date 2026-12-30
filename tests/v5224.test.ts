import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { ELECTRONIC_REDRAW } from '../src/devices/electronicArt';
describe('0.52.24 vẽ lại linh kiện điện tử như thật', () => {
  it('16 linh kiện, không còn khung thẻ, giữ mã chân', () => {
    expect(Object.keys(ELECTRONIC_REDRAW).length).toBe(16);
    const pins: Record<string, string[]> = { resistor: ['A', 'B'], pot: ['A', 'B', 'W'], bjt: ['B', 'C', 'E'], mosfet: ['D', 'G', 'S'], opto: ['A', 'C', 'E', 'K'], ic555: ['CTL', 'DIS', 'GND', 'OUT', 'RST', 'THR', 'TRG', 'VCC'], flipflop: ['CLK', 'D', 'Q', 'QN', 'R', 'S'] };
    for (const [t, ids] of Object.entries(pins)) expect(getDef(t).pins.map((p) => p.id).sort()).toEqual(ids);
    for (const t of Object.keys(ELECTRONIC_REDAW())) expect(JSON.stringify(getDef(t).shapes2d)).not.toContain('"r":8,"fill":"#d9dde4"');
  });
  it('LED sáng và điện trở nóng khi có dòng', () => {
    expect(JSON.stringify(getDef('led').shapes2d)).toContain('"show":"on"');
    expect(JSON.stringify(getDef('resistor').shapes2d)).toContain('"show":"on"');
  });
});
function ELECTRONIC_REDAW() { return ELECTRONIC_REDRAW; }
