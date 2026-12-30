import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { POWER_REDRAW } from '../src/devices/powerArt';
describe('0.52.21 nguồn điện', () => {
  it('5 thiết bị vẽ lại, giữ mã chân', () => {
    expect(Object.keys(POWER_REDAW_KEYS()).length).toBe(5);
    expect(JSON.stringify(getDef('solenoid').shapes2d)).toContain('"move"');
    expect(JSON.stringify(getDef('psu').shapes2d)).toContain('readout');
    expect(getDef('psu').pins.map((p) => p.id).sort()).toEqual(['+', '-', 'L', 'N']);
    expect(getDef('transformer').pins.length).toBe(4);
  });
});
function POWER_REDAW_KEYS() { return POWER_REDRAW; }
