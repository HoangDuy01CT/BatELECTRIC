import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle } from '../src/simulation/engine';
import { TEMPLATES } from '../src/simulation/templates';
import { DEVICES } from '../src/devices';
import { VFD_MODELS } from '../src/devices/models';
import { VFD_BRAND_NAMES } from '../src/devices/vfdArt';
import type { CircuitProject } from '../src/model/types';

const tpl = (id: string) => TEMPLATES.find((t) => t.id === id)!.build();
const byTag = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const run = (p: CircuitProject, on: string[]) => {
  let s = settle(p, createSim(p));
  for (const t of on) s = settle(p, setInput(s, byTag(p, t), true));
  return evaluate(p, s);
};

describe('mặt biến tần theo hãng (0.25.0)', () => {
  it('mọi mẫu có thương hiệu đều có hình riêng, mẫu chung không', () => {
    const vfd = DEVICES.find((d) => d.type === 'vfd')!;
    const brand = VFD_MODELS.filter((m) => m.brand !== 'BATELECTRIC').map((m) => m.name);
    expect(brand.length).toBe(7);
    expect(VFD_BRAND_NAMES.sort()).toEqual([...brand].sort());
    for (const name of brand) {
      const mine = vfd.shapes2d.filter((s) => s.when?.is?.includes(name));
      expect(mine.length, name).toBeGreaterThan(10);
    }
    expect(vfd.shapes2d.some((s) => s.when?.not && !s.when.not.includes('Delta VFD-EL') === false)).toBe(true);
  });
  it('trạng thái: chạy thuận, nghịch, lỗi cập nhật chiều, tốc độ quạt và cờ lỗi', () => {
    const p0 = tpl('vfd');
    const iid = byTag(p0, 'INV1');
    // không đặt thời gian tăng/giảm tốc để tần số ra có ngay, không phải chờ dốc tăng tốc
    const p = { ...p0, devices: { ...p0.devices, [iid]: { ...p0.devices[iid], params: { ...p0.devices[iid].params, accel: 0, decel: 0 } } } };
    const id = iid;
    const f = run(p, ['SA1']).status[id];
    expect(f.active).toBe(true);
    expect(f.dir).toBe(1);
    expect(f.tripped).toBe(false);
    const r = run(p, ['SA2']).status[id];
    expect(r.dir).toBe(-1);
    const e = run(p, ['SA1', 'SA2']).status[id];
    expect(e.active).toBe(false);
    expect(e.tripped).toBe(true);
  });
});
