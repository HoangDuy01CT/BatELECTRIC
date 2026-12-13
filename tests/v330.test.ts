import { describe, expect, it } from 'vitest';
import { createSim, evaluate, isFailed, replaceDevice, setInput, settle, step } from '../src/simulation/engine';
import { TEMPLATES, make } from '../src/simulation/templates';
import { ambientFactor, fuseMeltTime, interpTime, rcdSelectiveTime, seriesIcu, seriesOptions } from '../src/simulation/protection';
import type { CircuitProject, DeviceInstance } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  res() {
    return evaluate(this.p, this.sim);
  }
  st(tag: string) {
    return this.res().status[idOf(this.p, tag)];
  }
  closed(tag: string) {
    return !!this.sim.inputs[idOf(this.p, tag)];
  }
  trip(tag: string) {
    return this.sim.trips?.[idOf(this.p, tag)];
  }
  set(tag: string, v: boolean) {
    this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag), v));
  }
  wait(s: number, dt = 0.05) {
    for (let t = 0; t < s - 1e-9; t += dt) this.sim = step(this.p, this.sim, dt);
  }
}
const withParams = (p: CircuitProject, tag: string, params: Record<string, string | number>): CircuitProject => {
  const id = idOf(p, tag);
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, ...params } } } };
};
const dev = (type: string, params: Record<string, string | number> = {}) => ({ id: 'x', type, tag: 'X', params }) as DeviceInstance;

/** Ngắn mạch pha-pha ngay sau một áp tô mát (nguồn có dòng ngắn mạch dự kiến isc kA). */
const shortAt = (qfType: string, params: Record<string, string | number>, isc: number) =>
  make('sm', [
    { key: 'G', type: 'source_ac3', tag: 'G1', params: { isc }, at: [0, 0] },
    { key: 'QF', type: qfType, tag: 'QF1', params, at: [0, 1] },
  ], [['G.L1', 'QF.1'], ['G.L2', 'QF.3'], ['QF.2', 'QF.4']]);

describe('khả năng cắt Icu và hỏng thiết bị', () => {
  it('ngắn mạch nhỏ hơn Icu: nhảy bình thường, reset được', () => {
    const r = new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: 6 }, 3));
    expect(r.closed('QF1')).toBe(false);
    expect(isFailed(r.sim, idOf(r.p, 'QF1'))).toBe(false);
    expect(r.st('QF1').label).toContain('nhảy');
  });
  it('ngắn mạch 10 kA vượt Icu 6 kA: tiếp điểm bị hàn, vẫn đóng, không thao tác được', () => {
    const r = new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: 6 }, 10));
    const id = idOf(r.p, 'QF1');
    expect(isFailed(r.sim, id)).toBe(true);
    expect(r.closed('QF1')).toBe(true);
    expect(r.trip('QF1')).toMatch(/Icu 6/);
    expect(r.st('QF1').label).toContain('HỎNG');
    expect(r.st('QF1').flags?.fail).toBe(true);
    expect(r.res().messages.some((m) => m.deviceId === id && /HỎNG/.test(m.text))).toBe(true);
    r.set('QF1', false);
    expect(r.closed('QF1')).toBe(true); // bị hàn, gạt không được
  });
  it('thay thiết bị mới thì hết hỏng và ở vị trí cắt', () => {
    const r = new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: 6 }, 10));
    r.sim = settle(r.p, replaceDevice(r.sim, idOf(r.p, 'QF1')));
    expect(isFailed(r.sim, idOf(r.p, 'QF1'))).toBe(false);
  });
  it('chọn dòng sản phẩm Acti9 iC60H (Icu 10 kA) chịu được ngắn mạch 8 kA', () => {
    expect(seriesOptions('mcb')).toContain('Schneider Acti9 iC60H');
    expect(seriesIcu('mcb', 'Schneider Acti9 iC60H')).toBe(10);
    const ok = new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: seriesIcu('mcb', 'Schneider Acti9 iC60H')! }, 8));
    expect(isFailed(ok.sim, idOf(ok.p, 'QF1'))).toBe(false);
    expect(ok.closed('QF1')).toBe(false);
    const bad = new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: 6 }, 8));
    expect(isFailed(bad.sim, idOf(bad.p, 'QF1'))).toBe(true);
  });
  it('MCB phía sau hỏng thì thiết bị phía trước (MCCB Icu 25 kA) cắt thay', () => {
    const p = make('tầng', [
      { key: 'G', type: 'source_ac3', tag: 'G1', params: { isc: 10 }, at: [0, 0] },
      { key: 'Q0', type: 'mccb', tag: 'QF0', params: { rating: 100, icu: 25 }, at: [0, 1] },
      { key: 'Q1', type: 'mcb', tag: 'QF1', params: { rating: 16, curve: 'C', icu: 6 }, at: [0, 2] },
    ], [['G.L1', 'Q0.1'], ['G.L2', 'Q0.3'], ['Q0.2', 'Q1.1'], ['Q0.4', 'Q1.3'], ['Q1.2', 'Q1.4']]);
    const r = new Run(p);
    expect(isFailed(r.sim, idOf(p, 'QF1'))).toBe(true);
    expect(r.closed('QF0')).toBe(false);
    expect(isFailed(r.sim, idOf(p, 'QF0'))).toBe(false);
  });
});

describe('vùng cắt từ, nhiệt độ môi trường', () => {
  it('MCB C16, dòng 112 A (7 × In) nằm trong dải từ 80-160 A: không nhảy ngay mà nhảy sau khoảng 1 s', () => {
    const r = new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: 6 }, 0.112));
    expect(r.closed('QF1')).toBe(true);
    r.wait(0.4);
    expect(r.closed('QF1')).toBe(true);
    r.wait(1.5);
    expect(r.closed('QF1')).toBe(false);
    expect(r.trip('QF1')).toMatch(/vùng cắt từ/);
  });
  it('dòng 160 A (10 × In) nhảy tức thời', () => {
    expect(new Run(shortAt('mcb', { rating: 16, curve: 'C', icu: 6 }, 0.16)).closed('QF1')).toBe(false);
  });
  it('hệ số nhiệt độ: 30 °C = 1, 50 °C = 0,9 cho MCB; chuẩn MCCB là 40 °C', () => {
    expect(ambientFactor(dev('mcb', { ambient: 30 }), 'mcb')).toBe(1);
    expect(ambientFactor(dev('mcb', { ambient: 50 }), 'mcb')).toBeCloseTo(0.9, 5);
    expect(ambientFactor(dev('mccb', { ambient: 40 }), 'mccb')).toBe(1);
    expect(ambientFactor(dev('mccb', { ambient: 60 }), 'mccb')).toBeCloseTo(0.9, 5);
  });
});

describe('bộ chỉnh điện tử LSI: chọn lọc theo thời gian', () => {
  const acbShort = (tsd: number, isc = 3) =>
    shortAt('acb', { rating: 1600, unit: 'Điện tử LSI', ir: 1, tr: 12, isd: 1.5, tsd, ii: 12, icu: 50 }, isc);
  it('trễ ngắn tsd = 0,3 s: chưa nhảy ngay, nhảy sau 0,3 s', () => {
    const r = new Run(acbShort(0.3));
    expect(r.closed('QF1')).toBe(true);
    r.wait(0.2);
    expect(r.closed('QF1')).toBe(true);
    r.wait(0.3);
    expect(r.closed('QF1')).toBe(false);
    expect(r.trip('QF1')).toMatch(/tsd/);
  });
  it('tsd = 0: tức thời', () => {
    expect(new Run(acbShort(0)).closed('QF1')).toBe(false);
  });
  it('dòng quá tải nhẹ (1,3 × Ir): cắt trễ dài, lâu hơn nhiều so với trễ ngắn', () => {
    // 1,3 × 1600 = 2080 A; tr = 12 s tại 6 × Ir => t = 12 × (6/1.3)² ≈ 256 s
    const p = shortAt('acb', { rating: 1600, unit: 'Điện tử LSI', ir: 1, tr: 12, isd: 6, tsd: 0.2, ii: 12, icu: 50 }, 2.08);
    const r = new Run(p);
    r.wait(100);
    expect(r.closed('QF1')).toBe(true);
    r.wait(250);
    expect(r.closed('QF1')).toBe(false);
    expect(r.trip('QF1')).toMatch(/quá tải/);
  });
  it('chọn lọc: MCCB phía sau nhảy trước, ACB phía trước (trễ 0,3 s) vẫn đóng', () => {
    const p = make('chọn lọc', [
      { key: 'G', type: 'source_ac3', tag: 'G1', params: { isc: 5 }, at: [0, 0] },
      { key: 'A', type: 'acb', tag: 'QF0', params: { rating: 1600, unit: 'Điện tử LSI', isd: 1.5, tsd: 0.3, ii: 12, icu: 50 }, at: [0, 1] },
      { key: 'M', type: 'mccb', tag: 'QF1', params: { rating: 100, im: 10, icu: 25 }, at: [0, 2] },
    ], [['G.L1', 'A.1'], ['G.L2', 'A.3'], ['A.2', 'M.1'], ['A.4', 'M.3'], ['M.2', 'M.4']]);
    const r = new Run(p);
    r.wait(1);
    expect(r.closed('QF1')).toBe(false);
    expect(r.closed('QF0')).toBe(true);
  });
  it('MCCB không đặt LSI vẫn chạy kiểu nhiệt-từ như cũ', () => {
    expect(new Run(shortAt('mccb', { rating: 100, im: 10, icu: 25 }, 3)).closed('QF1')).toBe(false);
  });
});

describe('cầu chì gG / aM / gR', () => {
  it('đường cong chảy: gG 2 × In = 600 s, aM 2 × In không chảy, gR 2 × In = 60 s', () => {
    expect(fuseMeltTime(dev('fuse', { class: 'gG (đa năng)' }), 2)).toBeCloseTo(600, 0);
    expect(fuseMeltTime(dev('fuse', { class: 'aM (bảo vệ động cơ)' }), 2)).toBe(Infinity);
    expect(fuseMeltTime(dev('fuse', { class: 'gR / aR (tác động nhanh)' }), 2)).toBeCloseTo(60, 0);
    expect(fuseMeltTime(dev('fuse'), 1.1)).toBe(Infinity);
  });
  it('nội suy log-log đi qua các điểm bảng và giảm dần theo dòng', () => {
    const tb: [number, number][] = [[2, 100], [4, 10]];
    expect(interpTime(tb, 2)).toBeCloseTo(100, 5);
    expect(interpTime(tb, 4)).toBeCloseTo(10, 5);
    expect(interpTime(tb, 3)).toBeLessThan(100);
    expect(interpTime(tb, 3)).toBeGreaterThan(10);
  });
  const fuseShort = (cls: string, isc: number) =>
    make('cc', [
      { key: 'G', type: 'source_ac3', tag: 'G1', params: { isc }, at: [0, 0] },
      { key: 'F', type: 'fuse2', tag: 'FU1', params: { rating: 16, class: cls }, at: [0, 1] },
    ], [['G.L1', 'F.1'], ['G.L2', 'F.3'], ['F.2', 'F.4']]);
  it('200 A (12,5 × In): gG đứt tức thời, aM chịu được thêm vài phần mười giây rồi đứt', () => {
    expect(new Run(fuseShort('gG (đa năng)', 0.2)).trip('FU1')).toBeDefined();
    const r = new Run(fuseShort('aM (bảo vệ động cơ)', 0.2));
    expect(r.trip('FU1')).toBeUndefined();
    r.wait(1);
    expect(r.trip('FU1')).toBeDefined();
  });
});

describe('RCD loại S và cảnh báo sát ngưỡng', () => {
  const leak = (delay: string, isc: number) =>
    make('rò', [
      { key: 'G', type: 'source_ac3', tag: 'G1', params: { isc }, at: [0, 0] },
      { key: 'R', type: 'rcd', tag: 'QR1', params: { trip: 30, delay }, at: [0, 1] },
    ], [['G.L1', 'R.1'], ['R.2', 'G.PE']]);
  it('thời gian cắt loại S theo bội số dòng rò', () => {
    expect(rcdSelectiveTime(1.2)).toBe(0.5);
    expect(rcdSelectiveTime(2)).toBe(0.2);
    expect(rcdSelectiveTime(6)).toBe(0.15);
  });
  it('RCD loại G nhảy ngay khi dòng rò vượt 30 mA; loại S chỉ nhảy sau khoảng 0,5 s', () => {
    const g = new Run(leak('Tức thời (loại G)', 0.0001));
    expect(g.closed('QR1')).toBe(false);
    const s = new Run(leak('Loại S (chọn lọc, trễ)', 0.0001));
    expect(s.closed('QR1')).toBe(true);
    s.wait(0.3);
    expect(s.closed('QR1')).toBe(true);
    s.wait(0.5);
    expect(s.closed('QR1')).toBe(false);
    expect(s.trip('QR1')).toMatch(/loại S/);
  });
  it('dòng rò 20 mA (67 % ngưỡng): chưa nhảy nhưng có cảnh báo sát ngưỡng', () => {
    const r = new Run(leak('Tức thời (loại G)', 0.00004));
    expect(r.closed('QR1')).toBe(true);
    expect(r.res().messages.some((m) => /sát|ngoài ý muốn/.test(m.text))).toBe(true);
  });
});

describe('rơ le nhiệt tự reset sau khi nguội', () => {
  const tpl = () => TEMPLATES.find((t) => t.id === 'direct')!.build();
  const run = (reset: string) => {
    const r = new Run(withParams(withParams(tpl(), 'FR1', { autoTrip: 'Theo dòng thật', setting: 3, reset, coolTime: 5 }), 'QF1', { rating: 32 }));
    r.set('SB2', true);
    r.set('SB2', false);
    for (let t = 0; t < 600 && !r.sim.inputs[idOf(r.p, 'FR1')]; t++) r.wait(1);
    return r;
  };
  it('thủ công: nhảy xong vẫn giữ trạng thái nhảy', () => {
    const r = run('Thủ công');
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(true);
    r.wait(20);
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(true);
  });
  it('tự động: sau 5 s nguội thì tự trả về', () => {
    const r = run('Tự động sau khi nguội');
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(true);
    expect(r.st('FR1').label).toContain('nguội');
    r.wait(6);
    expect(r.sim.inputs[idOf(r.p, 'FR1')]).toBe(false);
    expect(r.trip('FR1')).toBeUndefined();
  });
});
