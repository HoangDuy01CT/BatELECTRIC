import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
describe('0.52.17 PLC chung, mô-đun mở rộng, máy phát xung', () => {
  it('có đèn ngõ và hình riêng, giữ mã chân', () => {
    expect(JSON.stringify(getDef('plc').shapes2d)).toContain('"btn"');
    expect(JSON.stringify(getDef('plcx_o8').shapes2d)).toContain('"btn"');
    expect(JSON.stringify(getDef('pulse_gen').shapes2d)).toContain('blink');
    expect(getDef('plcx_io16').pins.length).toBe(18);
    expect(getDef('pulse_gen').pins.map((p) => p.id).sort()).toEqual(['N', 'OUT', 'P']);
  });
});
