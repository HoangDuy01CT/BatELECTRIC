import { describe, it, expect } from 'vitest';
import { matePins } from '../src/wiring/mates';
describe('0.52.18 gợi ý chân đối', () => {
  it('cuộn dây, tiếp điểm, relay và PLC', () => {
    expect(matePins(['A1', 'A2', '1', '2', '3', '4', '13', '14'], 'A1')).toEqual(['A2']);
    expect(matePins(['A1', 'A2', '1', '2'], 'A2')).toEqual(['A1']);
    expect(matePins(['1', '2', '3', '4', '13', '14'], '13')).toEqual(['14']);
    expect(matePins(['1', '2', '3', '4'], '4')).toEqual(['3']);
    expect(matePins(['A1', '11', '12', '14'], '11').sort()).toEqual(['12', '14']);
    expect(matePins(['A1', '15', '16', '18'], '16')).toEqual(['15']);
    expect(matePins(['I0', 'I1', 'IC', 'Q0', '1L'], 'I1')).toEqual(['IC']);
    expect(matePins(['I0', 'IC', 'Q0', '1L'], 'Q0')).toEqual(['1L']);
    expect(matePins(['U', 'V'], 'U')).toEqual([]);
  });
});
