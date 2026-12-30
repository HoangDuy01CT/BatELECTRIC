import { describe, it, expect } from 'vitest';
import { LOAD_REDRAW } from '../src/devices/loadArt';
import { getDef } from '../src/devices';
describe('0.52.10 tải điện', () => {
  it('14 thiết bị vẽ lại, giữ mã chân', () => {
    const k = Object.keys(LOAD_REDRAW);
    expect(k.length).toBe(14);
    const pins: Record<string, string> = { motor3: 'U1,V1,W1,W2,U2,V2,PE', lamp_red: 'X1,X2', fluorescent: 'X1,X2', motor_brake: 'U1,V1,W1,U2,V2,W2,BR1,BR2,PE', motor_dc: 'A+,A-,F+,F-' };
    for (const [t, p] of Object.entries(pins)) expect(getDef(t).pins.map((x) => x.id).join(',')).toBe(p);
    for (const t of k) expect(getDef(t).shapes2d.length).toBeGreaterThan(10);
  });
  it('có hiệu ứng sáng dần, chớp, sóng còi', () => {
    expect(JSON.stringify(getDef('bulb').shapes2d)).toContain('"fade"');
    expect(JSON.stringify(getDef('fluorescent').shapes2d)).toContain('"flicker"');
    expect(JSON.stringify(getDef('buzzer').shapes2d)).toContain('"ripple"');
    expect(JSON.stringify(getDef('motor3').shapes2d)).toContain('"spin"');
  });
});
