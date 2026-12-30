import { describe, expect, it } from 'vitest';
import { DEVICES } from '../src/devices';

describe('contactor 4 tiếp điểm phụ hai khối bên (0.52.5)', () => {
  const d = DEVICES.find((x) => x.type === 'contactor_mc')!;
  const at = (id: string) => d.pins.find((p) => p.id === id)!;
  it('A1, A2 cạnh nhau phía trên, trên hàng 1-3-5', () => {
    expect(at('A1').pos2d.y).toBe(at('A2').pos2d.y);
    expect(at('A1').pos2d.y).toBeLessThan(at('1').pos2d.y);
    expect(at('1').pos2d.y).toBeLessThan(at('2').pos2d.y);
  });
  it('mỗi khối phụ có cặp trên và cặp dưới, nhãn NO/NC', () => {
    expect(at('13').pos2d.y).toBeLessThan(at('21').pos2d.y);
    expect(at('21').pos2d.y).toBeLessThan(at('22').pos2d.y);
    expect(at('22').pos2d.y).toBeLessThan(at('14').pos2d.y);
    expect(at('43').label).toBe('43NO');
    expect(at('32').label).toBe('32NC');
    expect(at('43').pos2d.x).toBeGreaterThan(at('13').pos2d.x);
  });
});
