import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  st(tag: string) {
    return evaluate(this.p, this.sim).status[idOf(this.p, tag)];
  }
  set(key: string, v: boolean) {
    const [tag, n] = key.split(':');
    this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag) + (n ? ':' + n : ''), v));
  }
  wait(s: number) {
    for (let t = 0; t < s - 1e-9; t += 0.1) this.sim = step(this.p, this.sim, 0.1);
  }
}
const lampOn = (r: Run) => r.st('HL1').active;
const SRC = { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] as [number, number] };
const LAMP = { key: 'HL', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [3, 3] as [number, number] };

describe('công tắc 3 chiều: điều khiển đèn từ hai nơi', () => {
  const p = make('cầu thang', [
    SRC,
    { key: 'S1', type: 'sw3', tag: 'S1', at: [1, 1] },
    { key: 'S2', type: 'sw3', tag: 'S2', at: [2, 1] },
    LAMP,
  ], [
    ['G.L', 'S1.COM'], ['S1.L1', 'S2.L1'], ['S1.L2', 'S2.L2'], ['S2.COM', 'HL.X1'], ['HL.X2', 'G.N'],
  ]);
  it('đổi trạng thái ở bất kỳ công tắc nào cũng đổi đèn', () => {
    const r = new Run(p);
    expect(lampOn(r)).toBe(true); // cả hai ở vị trí 1: thông L1
    r.set('S1', true);
    expect(lampOn(r)).toBe(false);
    r.set('S2', true);
    expect(lampOn(r)).toBe(true);
    r.set('S1', false);
    expect(lampOn(r)).toBe(false);
  });
});

describe('công tắc trung gian giữa hai công tắc 3 chiều', () => {
  const p = make('3 nơi', [
    SRC,
    { key: 'S1', type: 'sw3', tag: 'S1', at: [1, 1] },
    { key: 'SM', type: 'sw_mid', tag: 'S2', at: [2, 1] },
    { key: 'S3', type: 'sw3', tag: 'S3', at: [3, 1] },
    LAMP,
  ], [
    ['G.L', 'S1.COM'], ['S1.L1', 'SM.L1'], ['S1.L2', 'SM.L2'], ['SM.COM1', 'S3.L1'], ['SM.COM2', 'S3.L2'], ['S3.COM', 'HL.X1'], ['HL.X2', 'G.N'],
  ]);
  it('mỗi lần đổi một công tắc bất kỳ thì đèn đổi trạng thái', () => {
    const r = new Run(p);
    const a = lampOn(r);
    r.set('S1', true);
    expect(lampOn(r)).toBe(!a);
    r.set('S2', true);
    expect(lampOn(r)).toBe(a);
    r.set('S3', true);
    expect(lampOn(r)).toBe(!a);
  });
});

describe('công tắc thẻ từ, 1 cực, ổ cắm', () => {
  it('thẻ từ chỉ cấp pha khi có thẻ', () => {
    const r = new Run(make('thẻ', [SRC, { key: 'K', type: 'keycard', tag: 'S1', at: [1, 1] }, LAMP], [['G.L', 'K.L'], ['K.L1', 'HL.X1'], ['HL.X2', 'G.N']]));
    expect(lampOn(r)).toBe(false);
    r.set('S1', true);
    expect(lampOn(r)).toBe(true);
  });
  it('công tắc 1 cực và ổ cắm cấp điện cho đèn', () => {
    const r = new Run(make('ổ', [
      SRC, { key: 'S', type: 'sw1', tag: 'S1', at: [1, 1] }, { key: 'X', type: 'socket1', tag: 'XS1', at: [2, 1] }, LAMP,
    ], [['G.L', 'S.COM'], ['S.L1', 'X.L'], ['G.N', 'X.N'], ['X.L2', 'HL.X1'], ['X.N2', 'HL.X2']]));
    expect(lampOn(r)).toBe(false);
    r.set('S1', true);
    expect(lampOn(r)).toBe(true);
  });
  it('ổ GFCI: bấm TEST cắt điện phía lỗ cắm', () => {
    const r = new Run(make('gfci', [SRC, { key: 'X', type: 'socket_gfci', tag: 'XS1', at: [1, 1] }, LAMP], [['G.L', 'X.L'], ['G.N', 'X.N'], ['X.L2', 'HL.X1'], ['X.N2', 'HL.X2']]));
    expect(lampOn(r)).toBe(true);
    r.set('XS1', true);
    expect(lampOn(r)).toBe(false);
  });
});

describe('nút nhấn 2 tiếp điểm và hộp nút', () => {
  it('nút tự phục hồi: nhấn thì NO đóng, NC mở', () => {
    const p = make('pb', [SRC, { key: 'B', type: 'pb_mom_g', tag: 'SB1', at: [1, 1] }, LAMP], [['G.L', 'B.23'], ['B.24', 'HL.X1'], ['HL.X2', 'G.N']]);
    const r = new Run(p);
    expect(lampOn(r)).toBe(false);
    r.set('SB1', true);
    expect(lampOn(r)).toBe(true);
    r.set('SB1', false);
    expect(lampOn(r)).toBe(false);
  });
  it('hộp 2 nút: từng nút thao tác riêng', () => {
    const p = make('box', [SRC, { key: 'B', type: 'pb_box2', tag: 'SB1', at: [1, 1] }, LAMP], [['G.L', 'B.13'], ['B.14', 'HL.X1'], ['HL.X2', 'G.N']]);
    const r = new Run(p);
    r.set('SB1:2', true); // nhấn nút đỏ: không ảnh hưởng nhánh nút xanh
    expect(lampOn(r)).toBe(false);
    r.set('SB1:1', true);
    expect(lampOn(r)).toBe(true);
    expect(r.st('SB1').bits).toEqual([true, true]);
  });
  it('công tắc chân NC và hành trình tự giữ', () => {
    const r = new Run(make('foot', [SRC, { key: 'F', type: 'foot_nc', tag: 'SF1', at: [1, 1] }, LAMP], [['G.L', 'F.1'], ['F.2', 'HL.X1'], ['HL.X2', 'G.N']]));
    expect(lampOn(r)).toBe(true);
    r.set('SF1', true);
    expect(lampOn(r)).toBe(false);
  });
});

describe('thuận nghịch và hẹn giờ', () => {
  it('công tắc thuận nghịch đảo chiều động cơ', () => {
    const p = make('rev', [
      { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
      { key: 'R', type: 'revsw', tag: 'SA1', at: [1, 1] },
      { key: 'M', type: 'motor3', tag: 'M1', at: [1, 3] },
    ], [
      ['G.L1', 'R.L1'], ['G.L2', 'R.L2'], ['G.L3', 'R.L3'],
      ['R.T1', 'M.U1'], ['R.T2', 'M.V1'], ['R.T3', 'M.W1'],
      ['M.U1', 'M.W2'], ['M.V1', 'M.U2'], ['M.W1', 'M.V2'],
    ]);
    const r = new Run(p);
    const fwd = r.st('M1');
    r.set('SA1', true);
    const rev = r.st('M1');
    expect(fwd.dir).toBe(1);
    expect(rev.dir).toBe(-1);
  });
  it('công tắc hẹn giờ đóng 10 s rồi cắt theo chu kỳ 20 s', () => {
    const p = make('ts', [SRC, { key: 'T', type: 'timeswitch', tag: 'KT1', at: [1, 1] }, LAMP], [['G.L', 'T.L'], ['G.N', 'T.N'], ['T.L1', 'HL.X1'], ['T.N1', 'HL.X2']]);
    const r = new Run(p);
    expect(lampOn(r)).toBe(true);
    r.wait(12);
    expect(lampOn(r)).toBe(false);
    r.wait(10);
    expect(lampOn(r)).toBe(true);
  });
});
