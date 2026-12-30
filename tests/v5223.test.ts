import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { resistorBand } from '../src/renderers/common/ShapeView';
describe('0.52.23 điện tử và bán dẫn', () => {
  it('vòng màu điện trở đúng chuẩn', () => {
    expect([0, 1, 2, 3].map((i) => resistorBand(i, 4700, 1))).toEqual(['#e8d02c', '#8a4fc8', '#d9423a', '#8a4b1f']);
    expect([0, 1, 2, 3].map((i) => resistorBand(i, 220, 5))).toEqual(['#d9423a', '#d9423a', '#8a4b1f', '#d9a82a']);
    expect([0, 1, 2, 3].map((i) => resistorBand(i, 0.47, 10))).toEqual(['#e8d02c', '#8a4fc8', '#c0c4cc', '#c0c4cc']);
    expect(resistorBand(2, 1e6, 5)).toBe('#2f9e4f');
  });
  it('hình gắn thông số, giữ mã chân', () => {
    expect(JSON.stringify(getDef('resistor').shapes2d)).toContain('resBand');
    expect(JSON.stringify(getDef('capacitor').shapes2d)).toContain('Tụ vận hành');
    expect(JSON.stringify(getDef('led').shapes2d)).toContain('Xanh dương');
    expect(getDef('bjt').pins.map((p) => p.id).sort()).toEqual(['B', 'C', 'E']);
    expect(getDef('gate').pins.length).toBe(3);
  });
});
