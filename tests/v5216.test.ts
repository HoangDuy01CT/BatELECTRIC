import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
describe('0.52.16 rơ le còn thiếu', () => {
  it('rơ le áp/dòng/an toàn/mức/contactor vỏ đen có lưỡi động, giữ mã chân', () => {
    for (const t of ['relay_volt', 'relay_curr', 'safety_relay', 'relay_level', 'contactor_blk']) {
      expect((JSON.stringify(getDef(t).shapes2d).match(/"move"/g) ?? []).length, t).toBeGreaterThanOrEqual(1);
    }
    expect(JSON.stringify(getDef('timer_twin').shapes2d)).toContain('@angle');
    expect(getDef('safety_relay').pins.map((p) => p.id).sort()).toEqual(['13', '14', '23', '24', 'A1', 'A2', 'S11', 'S12', 'S21', 'S22']);
  });
});
