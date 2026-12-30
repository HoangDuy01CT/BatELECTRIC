import { describe, it, expect } from 'vitest';
import { getDef } from '../src/devices';
import { DRIVE_REDRAW } from '../src/devices/driveArt';
describe('0.52.19 truyền động', () => {
  it('8 thiết bị được vẽ lại, giữ mã chân', () => {
    expect(Object.keys(DRIVE_REDRAW).length).toBe(8);
    expect(JSON.stringify(getDef('servo').shapes2d)).toContain('@angle');
    expect(JSON.stringify(getDef('stepper').shapes2d)).toContain('@angle');
    for (const t of ['dol', 'stardelta_starter', 'brake']) expect(JSON.stringify(getDef(t).shapes2d), t).toContain('"move"');
    expect(JSON.stringify(getDef('softstart').shapes2d)).toContain('"flag":"r5"');
    expect(getDef('stardelta_starter').pins.map((p) => p.id).sort()).toEqual(['A1', 'A2', 'L1', 'L2', 'L3', 'U1', 'U2', 'V1', 'V2', 'W1', 'W2']);
    expect(getDef('servo_drive').pins.length).toBe(15);
  });
});
