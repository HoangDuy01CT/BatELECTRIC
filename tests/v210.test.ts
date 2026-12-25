import { describe, expect, it } from 'vitest';
import { DEVICES } from '../src/devices';

const KM = DEVICES.filter((d) => d.type.startsWith('contactor'));

describe('bố cục contactor thực tế (0.22.0)', () => {
  it('có 10 loại contactor, mỗi chân nằm trong hộp và không hai chân trùng chỗ', () => {
    expect(KM.length).toBe(10);
    for (const d of KM) {
      const seen = new Set<string>();
      for (const p of d.pins) {
        expect(p.pos2d.x >= 0 && p.pos2d.x <= d.size2d.w && p.pos2d.y >= 0 && p.pos2d.y <= d.size2d.h, `${d.type}:${p.id}`).toBe(true);
        const k = `${Math.round(p.pos2d.x)},${Math.round(p.pos2d.y)}`;
        expect(seen.has(k), `${d.type}:${p.id} trùng vị trí`).toBe(false);
        seen.add(k);
      }
    }
  });
  it('cuộn dây A1/A2 ở trên, đầu vào L phía trên, đầu ra T phía dưới', () => {
    for (const d of KM) {
      const at = (id: string) => d.pins.find((p) => p.id === id)!.pos2d;
      expect(at('A1').y).toBeLessThan(at('1').y);
      expect(at('1').y).toBeLessThan(at('2').y);
    }
  });
  it('cặp chính 1-2, 3-4, 5-6 thẳng cột với nhau', () => {
    for (const d of KM) {
      for (const [a, b] of [['1', '2'], ['3', '4'], ['5', '6']]) {
        const pa = d.pins.find((p) => p.id === a);
        const pb = d.pins.find((p) => p.id === b);
        if (pa && pb) expect(pa.pos2d.x, `${d.type} ${a}-${b}`).toBe(pb.pos2d.x);
      }
    }
  });
  it('nhãn chân có NO/NC như ảnh', () => {
    const d = DEVICES.find((x) => x.type === 'contactor_4aux')!;
    expect(d.pins.find((p) => p.id === '13')!.label).toBe('13NO');
    expect(d.pins.find((p) => p.id === '21')!.label).toBe('21NC');
    expect(d.pins.find((p) => p.id === '44')!.label).toBe('44NO');
  });
});
