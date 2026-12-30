import { describe, it, expect } from 'vitest';
import { SWITCH_REDRAW } from '../src/devices/switchArt';
import { getDef } from '../src/devices';
describe('0.52.11 áp-tô-mát, cầu chì, RCD, dao cách ly', () => {
  it('21 thiết bị vẽ lại, giữ nguyên mã chân', () => {
    const k = Object.keys(SWITCH_REDRAW);
    expect(k.length).toBe(21);
    expect(getDef('mcb').pins.map((p) => p.id).join(',')).toBe('1,3,5,2,4,6');
    expect(getDef('mpcb').pins.map((p) => p.id).join(',')).toBe('1,3,5,2,4,6');
    expect(getDef('fuse4').pins.length).toBe(8);
    for (const t of k) expect(getDef(t).shapes2d.length).toBeGreaterThan(15);
  });
  it('tay gạt/tay xoay có chuyển động, cầu chì có trạng thái cháy', () => {
    for (const t of ['mcb', 'mcb1', 'rcd', 'mccb', 'acb', 'mpcb', 'iso3', 'panel_main']) expect(JSON.stringify(getDef(t).shapes2d)).toContain('"move"');
    expect(JSON.stringify(getDef('fuse').shapes2d)).toContain('"show":"trip"');
  });
});
