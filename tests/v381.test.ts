import { describe, it, expect } from 'vitest';
import { createProject, createStarterProject, isStarterOnly, addDevice } from '../src/model/circuit';

describe('dự án có sẵn nguồn AC 3 pha', () => {
  it('dự án khởi đầu có đúng một nguồn AC 3 pha G1, đủ hai bố cục', () => {
    const p = createStarterProject();
    expect(p.order.length).toBe(1);
    const d = p.devices[p.order[0]];
    expect(d.type).toBe('source_ac3');
    expect(d.tag).toBe('G1');
    expect(p.layouts.view2d[d.id]).toBeTruthy();
    expect(p.layouts.schematic[d.id]).toBeTruthy();
    expect(isStarterOnly(p)).toBe(true);
  });
  it('thêm thiết bị khác thì không còn là dự án khởi đầu', () => {
    const p = addDevice(createStarterProject(), 'mcb', 'view2d', { at: { x: 300, y: 300 } }).project;
    expect(isStarterOnly(p)).toBe(false);
    expect(isStarterOnly(createProject())).toBe(true);
  });
});
