import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { SENSOR_REDRAW } from '../src/devices/sensorArt';
describe('0.52.20 cảm biến', () => {
  it('8 cảm biến vẽ lại, có chuyển động, giữ mã chân', () => {
    expect(Object.keys(SENSOR_REDRAW).length).toBe(8);
    for (const t of ['proximity', 'photo', 'level', 'laser', 'pressure_sw']) expect(JSON.stringify(getDef(t).shapes2d), t).toContain('"move"');
    expect(getDef('proximity').pins.map((p) => p.id).sort()).toEqual(['BK', 'BN', 'BU']);
    expect(getDef('pressure_sw').pins.map((p) => p.id).sort()).toEqual(['COM', 'NC', 'NO']);
  });
});
