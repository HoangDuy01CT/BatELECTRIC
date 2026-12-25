import { describe, expect, it } from 'vitest';
import { CONVEYOR_GUIDE } from '../src/devices/conveyorGuide';
import { DEVICES } from '../src/devices';
import { TEMPLATES } from '../src/simulation/templates';

describe('0.50.1 hướng dẫn sử dụng băng tải', () => {
  it('mọi loại băng tải đều có hướng dẫn và mỗi mục có nội dung', () => {
    const types = DEVICES.filter((d) => d.type.startsWith('conveyor')).map((d) => d.type).sort();
    expect(types).toEqual(['conveyor', 'conveyor_pro', 'conveyor_safe', 'conveyor_sort']);
    for (const t of types) {
      expect(CONVEYOR_GUIDE[t]?.length, t).toBeGreaterThan(1);
      for (const s of CONVEYOR_GUIDE[t]) expect(s.items.length, `${t}:${s.h}`).toBeGreaterThan(0);
    }
  });
  it('tên mẫu nhắc trong hướng dẫn có thật; chân nhắc tới có trên thiết bị', () => {
    const names = TEMPLATES.map((t) => t.name);
    for (const sections of Object.values(CONVEYOR_GUIDE)) {
      for (const s of sections.filter((x) => x.h.startsWith('Mẫu'))) {
        for (const m of s.items.join(' ').matchAll(/"([^"]+)"/g)) expect(names, m[1]).toContain(m[1]);
      }
    }
    const safe = DEVICES.find((d) => d.type === 'conveyor_safe')!;
    for (const pin of ['ZA1', 'ZA2', 'ZB1', 'ZB2', 'MA1', 'MA2', 'MB1', 'MB2', 'AW', 'AO', 'Y1', 'Y2', 'LS1', 'LS2', 'EA']) expect(safe.pins.some((p) => p.id === pin), pin).toBe(true);
  });
});
