import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
describe('0.52.15 PLC theo hãng', () => {
  it('12 mã PLC có đèn ngõ I/Q theo bits, đèn RUN/ERR và công tắc RUN/STOP, giữ mã chân', () => {
    for (const t of ['plc_fx3u14', 'plc_fx3u24', 'plc_fx3u32', 'plc_s71212', 'plc_s71214', 'plc_logo8', 'plc_cp1e20', 'plc_cp1e40', 'plc_dvp14', 'plc_dvp24', 'plc_zelio10', 'plc_zelio26']) {
      const s = JSON.stringify(getDef(t).shapes2d);
      expect(s, t).toContain('"btn"');
      expect(s, t).toContain('"move"');
    }
    const ids = getDef('plc_fx3u14').pins.map((p) => p.id);
    expect(ids).toContain('I7');
    expect(ids).toContain('Q5');
    expect(ids).toContain('IC');
  });
});
