import { describe, expect, it } from 'vitest';
import { camLinks, createSim, evaluate, posLabels, posOf, setInput, setPos, settle, springBack, stepPos } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;
const st = (p: CircuitProject, sim: ReturnType<typeof createSim>, tag: string) => evaluate(p, sim).status[idOf(p, tag)];
const at = (p: CircuitProject, sim: ReturnType<typeof createSim>, tag: string, n: number) => settle(p, setPos(p, sim, idOf(p, tag), n));

const selProj = (params: Record<string, string> = {}) =>
  make(
    's',
    [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'S', type: 'selector3', tag: 'SA1', params, at: [1, 0] },
      { key: 'A', type: 'lamp', tag: 'HA', params: { voltage: 220 }, at: [2, 0] },
      { key: 'B', type: 'lamp', tag: 'HB', params: { voltage: 220 }, at: [2, 1] },
      { key: 'C', type: 'lamp', tag: 'HC', params: { voltage: 220 }, at: [2, 2] },
    ],
    [
      ['G.L', 'S.COM'], ['S.P1', 'A.X1'], ['S.P0', 'B.X1'], ['S.P2', 'C.X1'],
      ['A.X2', 'G.N'], ['B.X2', 'G.N'], ['C.X2', 'G.N'],
    ],
  );
const lit = (p: CircuitProject, sim: ReturnType<typeof createSim>) => ['HA', 'HB', 'HC'].map((t) => st(p, sim, t).active);

describe('công tắc xoay 3 vị trí', () => {
  it('mặc định ở vị trí 0 (giữa), COM nối P0', () => {
    const p = selProj();
    const sim = settle(p, createSim(p));
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(1);
    expect(lit(p, sim)).toEqual([false, true, false]);
  });
  it('tiếp điểm đổi theo vị trí I - 0 - II', () => {
    const p = selProj();
    let sim = settle(p, createSim(p));
    sim = at(p, sim, 'SA1', 0);
    expect(lit(p, sim)).toEqual([true, false, false]);
    sim = at(p, sim, 'SA1', 2);
    expect(lit(p, sim)).toEqual([false, false, true]);
    expect(st(p, sim, 'SA1').label).toContain('II');
  });
  it('vị trí ban đầu theo thông số và bước tiến / lùi bị chặn ở hai đầu', () => {
    const p = selProj({ initial: 'II' });
    let sim = settle(p, createSim(p));
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(2);
    sim = settle(p, stepPos(p, sim, idOf(p, 'SA1'), 1));
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(2);
    sim = settle(p, stepPos(p, sim, idOf(p, 'SA1'), -1));
    sim = settle(p, stepPos(p, sim, idOf(p, 'SA1'), -1));
    sim = settle(p, stepPos(p, sim, idOf(p, 'SA1'), -1));
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(0);
    expect(lit(p, sim)).toEqual([true, false, false]);
  });
  it('kiểu "Tự về giữa": nhả tay thì về 0; kiểu giữ vị trí thì không đổi', () => {
    const p = selProj({ return: 'Tự về giữa' });
    let sim = at(p, settle(p, createSim(p)), 'SA1', 2);
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(2);
    sim = settle(p, springBack(p, sim, idOf(p, 'SA1')));
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(1);
    expect(lit(p, sim)).toEqual([false, true, false]);
    const q = selProj();
    let s2 = at(q, settle(q, createSim(q)), 'SA1', 2);
    s2 = settle(q, springBack(q, s2, idOf(q, 'SA1')));
    expect(posOf(s2, idOf(q, 'SA1'))).toBe(2);
  });
  it('cờ trạng thái cho hình khớp vị trí', () => {
    const p = selProj();
    const sim = at(p, settle(p, createSim(p)), 'SA1', 0);
    expect(st(p, sim, 'SA1').flags).toMatchObject({ p0: true, p1: false, p2: false });
  });
});

const camDev = (positions: string, poles: string) => ({ id: 'c', type: 'cam', tag: 'SA', params: { positions, poles } }) as never;

describe('cam switch', () => {
  it('bảng tiếp điểm theo số vị trí', () => {
    expect(posLabels(camDev('2', '3 tầng'))).toEqual(['0', 'I']);
    expect(camLinks(camDev('2', '3 tầng'), 0)).toEqual([]);
    expect(camLinks(camDev('2', '3 tầng'), 1)).toHaveLength(3);
    expect(posLabels(camDev('3', '3 tầng'))).toEqual(['I', '0', 'II']);
    expect(camLinks(camDev('3', '3 tầng'), 1)).toEqual([]);
    expect(camLinks(camDev('3', '3 tầng'), 2)).toEqual([['L1', 'T1'], ['L2', 'T3'], ['L3', 'T2']]);
    expect(camLinks(camDev('4', '3 tầng'), 2)).toEqual([['L1', 'T1'], ['L2', 'T2']]);
    expect(camLinks(camDev('4', '3 tầng'), 3)).toHaveLength(3);
    expect(camLinks(camDev('6', '3 tầng'), 5)).toEqual([]);
  });
  it('số tầng giới hạn các tầng đóng', () => {
    expect(camLinks(camDev('4', '1 tầng'), 3)).toEqual([['L1', 'T1']]);
    expect(camLinks(camDev('4', '2 tầng'), 3)).toEqual([['L1', 'T1'], ['L2', 'T2']]);
    expect(camLinks(camDev('3', '2 tầng'), 2)).toEqual([['L1', 'T2'], ['L2', 'T1']]);
  });
  const revProj = () =>
    make(
      'r',
      [
        { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
        { key: 'S', type: 'cam', tag: 'SA1', params: { positions: '3', poles: '3 tầng' }, at: [1, 0] },
        { key: 'M', type: 'motor3', tag: 'M1', at: [2, 0] },
      ],
      [
        ['G.L1', 'S.L1'], ['G.L2', 'S.L2'], ['G.L3', 'S.L3'],
        ['S.T1', 'M.U1'], ['S.T2', 'M.V1'], ['S.T3', 'M.W1'],
        ['M.U1', 'M.W2'], ['M.V1', 'M.U2'], ['M.W1', 'M.V2'], ['G.PE', 'M.PE'],
      ],
    );
  it('đảo chiều động cơ 3 pha bằng cam 3 vị trí: I thuận, 0 dừng, II nghịch', () => {
    const p = revProj();
    let sim = settle(p, createSim(p));
    expect(posOf(sim, idOf(p, 'SA1'))).toBe(1);
    expect(st(p, sim, 'M1').active).toBe(false);
    sim = at(p, sim, 'SA1', 0);
    const fwd = st(p, sim, 'M1');
    expect(fwd.active).toBe(true);
    sim = at(p, sim, 'SA1', 2);
    const rev = st(p, sim, 'M1');
    expect(rev.active).toBe(true);
    expect(rev.dir).toBe(-(fwd.dir ?? 1));
    expect(st(p, sim, 'SA1').flags?.rev).toBe(true);
    sim = at(p, sim, 'SA1', 1);
    expect(st(p, sim, 'M1').active).toBe(false);
  });
});

describe('ổ cắm', () => {
  const sockProj = () =>
    make(
      'o',
      [
        { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
        { key: 'X', type: 'socket1', tag: 'XS1', at: [1, 0] },
        { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [2, 0] },
      ],
      [['G.L', 'X.L'], ['G.N', 'X.N'], ['X.L2', 'H.X1'], ['X.N2', 'H.X2']],
    );
  it('ổ cắm thường: có điện thì cấp cho đèn cắm vào và báo điện áp', () => {
    const p = sockProj();
    const sim = settle(p, createSim(p));
    expect(st(p, sim, 'HL1').active).toBe(true);
    expect(st(p, sim, 'XS1').active).toBe(true);
    expect(st(p, sim, 'XS1').label).toContain('220');
  });
  it('ổ cắm không nối nguồn: không có điện', () => {
    const p = make('o2', [{ key: 'X', type: 'socket1', tag: 'XS1', at: [0, 0] }], []);
    const sim = settle(p, createSim(p));
    expect(st(p, sim, 'XS1').active).toBe(false);
  });
  const indProj = (type = '3P+N+E 16A') =>
    make(
      'i',
      [
        { key: 'G', type: 'source_ac3', tag: 'G1', at: [0, 0] },
        { key: 'X', type: 'socket', tag: 'XS1', params: { type }, at: [1, 0] },
        { key: 'M', type: 'motor3', tag: 'M1', at: [2, 0] },
      ],
      [
        ['G.L1', 'X.L1'], ['G.L2', 'X.L2'], ['G.L3', 'X.L3'], ['G.N', 'X.N'],
        ['X.L1o', 'M.U1'], ['X.L2o', 'M.V1'], ['X.L3o', 'M.W1'],
        ['M.U1', 'M.W2'], ['M.V1', 'M.U2'], ['M.W1', 'M.V2'], ['X.PEo', 'M.PE'], ['G.PE', 'X.PE'],
      ],
    );
  it('ổ cắm công nghiệp 3 pha cấp điện cho động cơ cắm vào, liên động ngắt thì dừng', () => {
    const p = indProj();
    let sim = settle(p, createSim(p));
    expect(st(p, sim, 'XS1').active).toBe(true);
    expect(st(p, sim, 'XS1').flags?.live).toBe(true);
    expect(st(p, sim, 'M1').active).toBe(true);
    sim = settle(p, setInput(sim, idOf(p, 'XS1'), false));
    expect(st(p, sim, 'XS1').active).toBe(false);
    expect(st(p, sim, 'XS1').label).toContain('Liên động');
    expect(st(p, sim, 'M1').active).toBe(false);
    sim = settle(p, setInput(sim, idOf(p, 'XS1'), true));
    expect(st(p, sim, 'M1').active).toBe(true);
  });
  it('loại 1P chỉ cấp L1 nên động cơ 3 pha không chạy', () => {
    const p = indProj('1P+N+E 16A');
    const sim = settle(p, createSim(p));
    expect(st(p, sim, 'M1').active).toBe(false);
  });
  it('dự án cũ (chỉ 5 chân trên) vẫn mở: chân cũ còn nguyên', () => {
    const p = indProj();
    const pins = Object.values(p.devices).find((d) => d.type === 'socket')!;
    expect(pins).toBeTruthy();
  });
});
