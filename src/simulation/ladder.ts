/**
 * Ladder (LAD) là CÁCH NHÌN thứ hai của cùng một chương trình văn bản PLC (không có dữ liệu riêng):
 * mỗi câu lệnh = một nấc; biểu thức bool được đưa về dạng "tổng của các tích" = các nhánh song song,
 * mỗi nhánh gồm các tiếp điểm nối tiếp. Sửa ladder = ghi lại đúng dòng văn bản tương ứng (các dòng khác, chú thích giữ nguyên).
 */
import { compile, evalExpr, type CmpOp, type Expr, type Num, type Reader, type Stmt } from './plc';

export type Atom =
  | { t: 'var'; name: string; neg: boolean }
  | { t: 'cmp'; expr: Expr; text: string };

export type Branches = Atom[][];

const FLIP: Record<CmpOp, CmpOp> = { '=': '<>', '<>': '=', '<': '>=', '>=': '<', '>': '<=', '<=': '>' };

export function numText(n: Num): string {
  switch (n.n) {
    case 'lit': return String(n.v);
    case 'reg': case 'bool': return n.name;
    case 'cv': return `${n.name}.CV`;
    case 'et': return `${n.name}.ET`;
    case 'mbr': return `MBR(${n.slave}, ${n.reg})`;
    case 'neg': return `-(${numText(n.a)})`;
    default: return `(${numText(n.a)} ${n.op} ${numText(n.b)})`;
  }
}

const MAX_BRANCH = 8;
const MAX_SERIES = 8;

/** Đưa biểu thức về các nhánh song song; null nếu quá phức tạp (khi đó nấc chỉ xem, sửa bằng văn bản). */
export function toBranches(e: Expr): Branches | null {
  const go = (x: Expr, neg: boolean): Branches => {
    switch (x.k) {
      case 'const': return x.v !== neg ? [[]] : [];
      case 'var': return [[{ t: 'var', name: x.name, neg }]];
      case 'not': return go(x.a, !neg);
      case 'cmp': {
        const op = neg ? FLIP[x.op] : x.op;
        return [[{ t: 'cmp', expr: { ...x, op }, text: `${numText(x.a)} ${op} ${numText(x.b)}` }]];
      }
      default: {
        const isAnd = (x.k === 'and') !== neg;
        const a = go(x.a, neg);
        const b = go(x.b, neg);
        if (!isAnd) return [...a, ...b];
        const out: Branches = [];
        for (const p of a) for (const q of b) out.push([...p, ...q]);
        if (out.length > MAX_BRANCH) throw new Error('big');
        return out;
      }
    }
  };
  try {
    const r = go(e, false);
    if (r.length > MAX_BRANCH || r.some((b) => b.length > MAX_SERIES)) return null;
    return r;
  } catch {
    return null;
  }
}

const atomText = (a: Atom) => (a.t === 'var' ? (a.neg ? `NOT ${a.name}` : a.name) : a.text);

export function branchesText(br: Branches): string {
  if (br.length === 0) return '0';
  const parts = br.map((b) => (b.length === 0 ? '1' : b.map(atomText).join(' AND ')));
  if (br.some((b) => b.length === 0)) return '1';
  return br.length === 1 ? parts[0] : parts.map((p, i) => (br[i].length > 1 ? `(${p})` : p)).join(' OR ');
}

export type OutKind = 'coil' | 'set' | 'reset' | 'TON' | 'TOF' | 'TP' | 'R_TRIG' | 'F_TRIG';

export interface RungModel {
  /** Số dòng (từ 1) trong văn bản. */
  line: number;
  stmt: Stmt;
  /** Có sửa được bằng ladder không. */
  editable: boolean;
  branches: Branches | null;
  out?: { kind: OutKind; target: string; delay: number };
}

export function outText(out: { kind: OutKind; target: string; delay: number }, cond: string): string {
  switch (out.kind) {
    case 'coil': return `${out.target} = ${cond}`;
    case 'set': return `SET ${out.target} = ${cond}`;
    case 'reset': return `RESET ${out.target} = ${cond}`;
    case 'TON': case 'TOF': case 'TP': return `${out.target} = ${out.kind}(${cond}, ${out.delay})`;
    default: return `${out.target} = ${out.kind}(${cond})`;
  }
}

/** Đọc chương trình (đã đổi sang địa chỉ I/Q/M) thành các nấc. */
export function parseRungs(source: string): { rungs: RungModel[]; errors: string[] } {
  const prog = compile(source);
  const lines = source.split(/\r?\n/);
  const perLine = new Map<number, number>();
  prog.stmts.forEach((s) => perLine.set(s.line, (perLine.get(s.line) ?? 0) + 1));
  const rungs = prog.stmts.map((stmt): RungModel => {
    const single = perLine.get(stmt.line) === 1 && !(lines[stmt.line - 1] ?? '').replace(/(\/\/|#).*$/, '').includes(';');
    const branches = stmt.kind === 'reg' ? (stmt.cond ? toBranches(stmt.cond) : [[]]) : toBranches(stmt.kind === 'counter' ? stmt.expr : stmt.expr);
    let out: RungModel['out'];
    if (stmt.kind === 'bool') out = { kind: 'coil', target: stmt.target, delay: 0 };
    else if (stmt.kind === 'set') out = { kind: 'set', target: stmt.target, delay: 0 };
    else if (stmt.kind === 'reset') out = { kind: 'reset', target: stmt.target, delay: 0 };
    else if (stmt.kind === 'timer' && stmt.timer) out = { kind: stmt.timer.mode === 'ON-delay' ? 'TON' : stmt.timer.mode === 'OFF-delay' ? 'TOF' : 'TP', target: stmt.target, delay: stmt.timer.delay };
    else if (stmt.kind === 'edge') out = { kind: stmt.edge === 'R' ? 'R_TRIG' : 'F_TRIG', target: stmt.target, delay: 0 };
    const editable = single && !!out && !!branches && !stmt.cond;
    return { line: stmt.line, stmt, editable, branches, out };
  });
  return { rungs, errors: prog.errors };
}

/** Ghi lại một dòng, giữ chú thích cuối dòng. */
export function replaceLine(source: string, line: number, text: string | null): string {
  const lines = source.split(/\r?\n/);
  const old = lines[line - 1] ?? '';
  const cm = /(\s*(?:\/\/|#).*)$/.exec(old);
  if (text === null) lines.splice(line - 1, 1);
  else lines[line - 1] = text + (cm ? cm[1] : '');
  return lines.join('\n');
}

export function insertLine(source: string, afterLine: number, text: string): string {
  const lines = source.split(/\r?\n/);
  if (lines.length === 1 && lines[0].trim() === '') return text;
  lines.splice(afterLine, 0, text);
  return lines.join('\n');
}

export function swapLines(source: string, a: number, b: number): string {
  const lines = source.split(/\r?\n/);
  [lines[a - 1], lines[b - 1]] = [lines[b - 1], lines[a - 1]];
  return lines.join('\n');
}

/* ---------------------------- Tô màu theo thời gian thực ---------------------------- */

export interface LiveVals {
  bools: Record<string, boolean>;
  nums: Record<string, number>;
}

export const readerOf = (v: LiveVals): Reader => ({
  b: (n) => !!v.bools[n],
  n: (x) => (x.n === 'reg' ? v.nums[x.name] ?? 0 : x.n === 'cv' ? v.nums[`${x.name}.CV`] ?? 0 : x.n === 'et' ? v.nums[`${x.name}.ET`] ?? 0 : x.n === 'bool' ? (v.bools[x.name] ? 1 : 0) : 0),
});

export const atomPass = (a: Atom, r: Reader): boolean => (a.t === 'var' ? r.b(a.name) !== a.neg : evalExpr(a.expr, r));

/** Dòng điện có chảy qua từng tiếp điểm / từng nhánh / cả nấc không. */
export function flow(br: Branches, r: Reader): { atoms: boolean[][]; branch: boolean[]; out: boolean } {
  const atoms = br.map((b) => {
    let alive = true;
    return b.map((a) => {
      alive = alive && atomPass(a, r);
      return alive; // nhánh còn "có điện" tới hết tiếp điểm này
    });
  });
  const branch = br.map((b, i) => (b.length === 0 ? true : atoms[i][b.length - 1]));
  return { atoms, branch, out: branch.some(Boolean) };
}
