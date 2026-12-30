import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
describe('0.52.12 contactor chuyển động', () => {
  it('tiếp điểm chính và phụ có lưỡi dao chuyển động, giữ mã chân', () => {
    for (const t of ['contactor', 'contactor_a', 'contactor_b', 'contactor_4p', 'contactor_aux4', 'contactor_4aux', 'contactor_aux2', 'contactor_aux_a', 'contactor_mc']) {
      const s = JSON.stringify(getDef(t).shapes2d);
      expect((s.match(/"move"/g) ?? []).length, t).toBeGreaterThanOrEqual(3);
    }
    expect(getDef('contactor_mc').pins.map((p) => p.id).sort()).toEqual(['1', '13', '14', '2', '21', '22', '3', '31', '32', '4', '43', '44', '5', '6', 'A1', 'A2']);
  });
});
