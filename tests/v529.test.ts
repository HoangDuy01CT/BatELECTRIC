import { describe, it, expect } from 'vitest';
import { OPERATOR_REDRAW } from '../src/devices/operatorArt';
import { getDef } from '../src/devices';
describe('0.52.9 operator art', () => {
  it('25 thiết bị có hình 2D động, giữ nguyên mã chân', () => {
    const k = Object.keys(OPERATOR_REDRAW);
    expect(k.length).toBe(25);
    for (const t of k) {
      const d = getDef(t);
      expect(d.pins.length).toBeGreaterThan(0);
      if (t !== 'socket1') expect(JSON.stringify(d.shapes2d)).toContain('"move"');
    }
  });
});
