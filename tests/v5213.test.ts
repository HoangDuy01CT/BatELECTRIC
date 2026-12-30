import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
describe('0.52.13 rơ le chuyển động', () => {
  it('rơ le có lưỡi tiếp điểm động, giữ mã chân', () => {
    for (const t of ['relay_spdt', 'relay_8', 'relay_11', 'thermal', 'pulse_relay']) {
      expect(JSON.stringify(getDef(t).shapes2d), t).toContain('"move"');
    }
    expect(getDef('relay_8').pins.map((p) => p.id).sort()).toEqual(['1', '3', '4', '5', '6', '8', 'A1', 'A2']);
  });
});
