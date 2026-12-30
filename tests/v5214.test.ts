import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
describe('0.52.14 timer chuyển động', () => {
  it('timer núm xoay có kim đếm theo góc mô phỏng, giữ mã chân', () => {
    expect(JSON.stringify(getDef('timer').shapes2d)).toContain('@angle');
    expect(getDef('timer').pins.map((p) => p.id).sort()).toEqual(['15', '16', '18', 'A1', 'A2']);
  });
});
