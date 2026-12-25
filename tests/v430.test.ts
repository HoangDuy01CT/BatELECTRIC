import { describe, expect, it } from 'vitest';
import { compile, evalExpr, type Expr } from '../src/simulation/plc';
import { branchesText, flow, insertLine, outText, parseRungs, readerOf, replaceLine, swapLines, toBranches } from '../src/simulation/ladder';

const exprOf = (s: string): Expr => compile(`Q0 = ${s}`).stmts[0].expr;
const names = ['I0', 'I1', 'I2', 'I3', 'M0'];
const table = (e: Expr) => {
  const out: boolean[] = [];
  for (let m = 0; m < 32; m++) {
    const b: Record<string, boolean> = {};
    names.forEach((n, i) => (b[n] = !!(m & (1 << i))));
    out.push(evalExpr(e, { b: (n) => !!b[n], n: () => 0 }));
  }
  return out;
};

describe('0.43 Ladder: biểu thức ↔ nhánh', () => {
  const cases = [
    'I0', 'NOT I0', 'I0 AND I1', 'I0 OR I1', '(I0 OR Q0) AND NOT I1', 'NOT (I0 AND I1)', 'NOT (I0 OR I1) AND M0',
    '(I0 OR I1) AND (I2 OR I3)', 'I0 AND (I1 OR (I2 AND NOT M0))', 'NOT ((I0 OR I1) AND I2)',
  ];
  for (const c of cases)
    it(`giữ nguyên bảng chân trị: ${c}`, () => {
      const e = exprOf(c);
      const br = toBranches(e)!;
      expect(br).not.toBeNull();
      const back = exprOf(branchesText(br));
      // Q0 trong biểu thức được coi là biến thường (reader cho false)
      expect(table(back)).toEqual(table(e));
    });
  it('so sánh được giữ và lật khi NOT', () => {
    const e = exprOf('NOT (D0 > 5) AND I0');
    const br = toBranches(e)!;
    expect(branchesText(br)).toBe('D0 <= 5 AND I0');
    expect(compile(`Q0 = ${branchesText(br)}`).errors).toEqual([]);
  });
  it('quá phức tạp thì trả null', () => {
    const e = exprOf('(I0 OR I1) AND (I2 OR I3) AND (M0 OR M1) AND (M2 OR M3) AND (M4 OR M5)');
    expect(toBranches(e)).toBeNull();
  });
  it('hằng 1 là dây thẳng, hằng 0 là hở', () => {
    expect(toBranches({ k: 'const', v: true })).toEqual([[]]);
    expect(toBranches({ k: 'const', v: false })).toEqual([]);
    expect(branchesText([])).toBe('0');
  });
});

describe('0.43 Ladder: nấc và sửa dòng', () => {
  const src = 'Q0 = (I0 OR Q0) AND NOT I1 // tự giữ\nT1 = TON(I2, 5)\nC1 = CTU(I0, I1, 3)\nD0 = D0 + 1';
  it('đọc các nấc và biết nấc nào sửa được', () => {
    const { rungs, errors } = parseRungs(src);
    expect(errors).toEqual([]);
    expect(rungs.map((r) => r.editable)).toEqual([true, true, false, false]);
    expect(rungs[0].branches).toHaveLength(2);
    expect(rungs[1].out).toEqual({ kind: 'TON', target: 'T1', delay: 5 });
  });
  it('sinh lại dòng, giữ chú thích', () => {
    const { rungs } = parseRungs(src);
    const r = rungs[0];
    const br = r.branches!.map((b) => [...b]);
    br[0][0] = { t: 'var', name: 'I3', neg: false };
    const text = replaceLine(src, r.line, outText(r.out!, branchesText(br)));
    expect(text.split('\n')[0]).toMatch(/\/\/ tự giữ$/);
    expect(compile(text).errors).toEqual([]);
    expect(text.split('\n').slice(1)).toEqual(src.split('\n').slice(1));
  });
  it('thêm, đổi chỗ, xoá dòng', () => {
    expect(insertLine('', 0, 'Q0 = I0')).toBe('Q0 = I0');
    expect(insertLine('A\nB', 2, 'C')).toBe('A\nB\nC');
    expect(swapLines('A\nB\nC', 1, 2)).toBe('B\nA\nC');
    expect(replaceLine('A\nB', 1, null)).toBe('B');
  });
  it('dòng có nhiều lệnh (;) hoặc IF chỉ xem', () => {
    const { rungs } = parseRungs('Q0 = I0; Q1 = I1\nIF M0 THEN SET Q2 = I0');
    expect(rungs.every((r) => !r.editable)).toBe(true);
  });
});

describe('0.43 Ladder: tô màu dòng điện', () => {
  it('dòng điện đi theo từng tiếp điểm và nhánh', () => {
    const br = toBranches(exprOf('(I0 OR Q0) AND NOT I1'))!;
    const r = (b: Record<string, boolean>) => readerOf({ bools: b, nums: {} });
    let f = flow(br, r({ I0: true }));
    expect(f.out).toBe(true);
    expect(f.branch).toEqual([true, false]);
    f = flow(br, r({ I0: true, I1: true }));
    expect(f.out).toBe(false);
    expect(f.atoms[0]).toEqual([true, false]);
    f = flow(br, r({ Q0: true }));
    expect(f.branch).toEqual([false, true]);
    f = flow(br, r({}));
    expect(f.out).toBe(false);
  });
  it('so sánh dùng giá trị số', () => {
    const br = toBranches(exprOf('D0 > 5 AND I0'))!;
    expect(flow(br, readerOf({ bools: { I0: true }, nums: { D0: 6 } })).out).toBe(true);
    expect(flow(br, readerOf({ bools: { I0: true }, nums: { D0: 5 } })).out).toBe(false);
  });
});
