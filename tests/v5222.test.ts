import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { METER_REDRAW } from '../src/devices/meterArt';
describe('0.52.22 đo lường', () => {
  it('14 thiết bị vẽ lại, giữ mã chân', () => {
    expect(Object.keys(METER_REDRAW).length).toBe(14);
    expect(JSON.stringify(getDef('voltmeter').shapes2d)).toContain('@angle');
    expect(JSON.stringify(getDef('voltmeter').shapes2d)).toContain('readout');
    expect(getDef('voltmeter').pins.map((p) => p.id).sort()).toEqual(['1', '2']);
    expect(getDef('ct').pins.map((p) => p.id).sort()).toEqual(['P1', 'P2', 'S1', 'S2']);
    expect(getDef('dmm').pins.length).toBe(3);
  });
});
