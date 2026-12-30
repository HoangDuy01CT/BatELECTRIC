import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { CONNECT_REDRAW } from '../src/devices/connectArt';
import { SIMULATED } from '../src/simulation/engine';
describe('0.52.25 đấu nối và tự động hóa', () => {
  it('10 thiết bị vẽ lại, giữ mã chân', () => {
    expect(Object.keys(CONNECT_REDRAW).length).toBe(10);
    expect(getDef('terminal').pins.map((p) => p.id).sort()).toEqual(['1', '2']);
    expect(getDef('busbar').pins.length).toBe(8);
    expect(getDef('socket').pins.length).toBe(10);
    expect(getDef('plc_dio').pins.length).toBe(12);
    expect(getDef('pid').pins.map((p) => p.id).sort()).toEqual(['AL1', 'ALC', 'L', 'N', 'OUT+', 'OUT-', 'PV+', 'PV-']);
    expect(JSON.stringify(getDef('hmi').shapes2d)).toContain('"flag":"pwr"');
  });
  it('thiết bị tự động hóa có trạng thái cấp nguồn', () => {
    for (const t of ['plc_dio', 'plc_aio', 'hmi', 'pid', 'converter', 'gateway']) expect(SIMULATED.has(t)).toBe(true);
  });
});
