import { describe, expect, it } from 'vitest';
import { DEVICES } from '../src/devices';
import { BREAKER_REDRAW } from '../src/devices/breakerArt';

const hasState = (d: (typeof DEVICES)[number], f: (s: any) => boolean) => d.shapes2d.some(f);
describe('v0.27 khí cụ bảo vệ', () => {
  const types = Object.keys(BREAKER_REDRAW);
  it('mỗi loại có đủ hình đóng, cắt, nhảy và nút reset', () => {
    for (const t of types) {
      const d = DEVICES.find((x) => x.type === t)!;
      expect(d, t).toBeTruthy();
      expect(hasState(d, (s) => s.show === 'on'), t + ' on').toBe(true);
      expect(hasState(d, (s) => (s.show === 'off' && s.noflag === 'trip') || s.move) || t === 'thermal', t + ' off').toBe(true);
      expect(hasState(d, (s) => s.flag === 'trip'), t + ' trip').toBe(true);
      expect(hasState(d, (s) => s.t === 'text' && s.text === 'RESET'), t + ' reset').toBe(true);
    }
  });
  it('giữ nguyên mã chân', () => {
    expect(DEVICES.find((d) => d.type === 'mccb')!.pins.map((p) => p.id)).toEqual(['1', '3', '5', '2', '4', '6']);
    expect(DEVICES.find((d) => d.type === 'panel_main')!.pins.map((p) => p.id).sort()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });
});
