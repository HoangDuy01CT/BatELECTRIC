import { describe, expect, it } from 'vitest';
import { secondHalf } from '../src/wiring/paths';
import { DEVICES } from '../src/devices';
import { isRelayLayoutType } from '../src/devices/relayLayout';

describe('màu dây từng đầu', () => {
  it('nửa sau bắt đầu ở giữa chiều dài và kết thúc ở đầu B', () => {
    const h = secondHalf([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
    expect(h[0]).toEqual({ x: 100, y: 0 });
    expect(h[h.length - 1]).toEqual({ x: 100, y: 100 });
    const h2 = secondHalf([{ x: 0, y: 0 }, { x: 100, y: 0 }]);
    expect(h2[0]).toEqual({ x: 50, y: 0 });
  });
});

describe('chân căn giữa, cách đều', () => {
  it('mọi nhóm chân 2D nằm đối xứng trên cạnh thiết bị', () => {
    for (const d of Object.values(DEVICES)) {
      if ((d.type.startsWith('contactor') || isRelayLayoutType(d.type))) continue; // bố cục thực tế riêng, xem v210.test.ts
      for (const side of ['top', 'bottom', 'left', 'right'] as const) {
        const v = d.pins.filter((p) => p.side === side).map((p) => (side === 'top' || side === 'bottom' ? p.pos2d.x : p.pos2d.y));
        if (!v.length) continue;
        const len = side === 'top' || side === 'bottom' ? d.size2d.w : d.size2d.h;
        const c = (Math.min(...v) + Math.max(...v)) / 2;
        expect(Math.abs(c - len / 2), `${d.type} ${side}`).toBeLessThanOrEqual(6);
      }
    }
  });
  it('mỗi chân 2D có cực đồng vẽ đúng chỗ', () => {
    const bad: string[] = [];
    for (const d of Object.values(DEVICES)) {
      for (const p of d.pins) {
        const ok = d.shapes2d.some((s) => s.t === 'circle' && s.r <= 10 && Math.hypot(s.cx - p.pos2d.x, s.cy - p.pos2d.y) <= 4);
        if (!ok) bad.push(d.type + '.' + p.id);
      }
    }
    // MCCB, ACB và cầu chì tự vẽ cực đấu lớn riêng (đã đối xứng sẵn), không dùng vòng đồng chuẩn.
    expect(bad.filter((b) => !/^(mccb|acb|fuse)\./.test(b))).toEqual([]);
  });
});
