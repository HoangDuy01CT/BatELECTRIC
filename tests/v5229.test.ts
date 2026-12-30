import { describe, expect, it } from 'vitest';
import { ambientSounds } from '../src/audio/events';

describe('0.52.29 tiếng động cơ', () => {
  const res = (st: object) => ({ status: { M1: st } }) as never;
  it('động cơ dừng (speed còn 1) không phát tiếng', () => {
    expect(ambientSounds(res({ active: false, label: 'Dừng', tone: 'info', speed: 1 }), () => 'motor3')).toEqual([]);
  });
  it('động cơ đang chạy có tiếng', () => {
    expect(ambientSounds(res({ active: true, label: 'Quay thuận', tone: 'ok', speed: 1 }), () => 'motor3').length).toBe(1);
  });
});
