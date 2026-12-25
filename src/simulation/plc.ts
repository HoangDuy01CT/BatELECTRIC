/**
 * Chương trình PLC dạng văn bản (mỗi dòng một câu lệnh, chạy lần lượt từ trên xuống mỗi chu kỳ quét):
 *
 *   Q0 = (I0 OR Q0) AND NOT I1        // logic bool, AND OR NOT, so sánh D0 > 5
 *   T1 = TON(I2, 5)                    // trễ đóng 5 s; TOF = trễ nhả; TP = xung 5 s khi có cạnh lên
 *   C1 = CTU(I0, I1, 10)               // đếm lên: ngõ đếm, ngõ reset, giá trị đặt
 *   C2 = CTD(I0, I1, 10)               // đếm xuống: ngõ đếm, ngõ nạp (nạp lại giá trị đặt), giá trị đặt
 *   C3 = CTUD(I0, I1, I2, 10)          // đếm lên-xuống: lên, xuống, reset, giá trị đặt
 *   C4 = HSC(I0, I1, 100000)           // đếm tốc độ cao: ngõ xung (I0-I3), ngõ reset, giá trị đặt (tới 2 tỉ); đếm theo tần số xung
 *   M0 = R_TRIG(I0)                    // xung một chu kỳ quét ở cạnh lên; F_TRIG = cạnh xuống
 *   SET Q0 = I0                        // đặt và giữ; RESET Q0 = I1 (hoặc RST) để xoá
 *   D0 = D0 + 1                        // thanh ghi số: + - * / % và C1.CV (giá trị đếm), T1.ET (giây đã trôi)
 *   IF M0 THEN D0 = D0 + 1             // chỉ chạy khi điều kiện đúng (dùng với D, SET, RESET)
 *
 * Biến: I0-I31 (ngõ vào, số ngõ thật tuỳ mã PLC), Q0-Q31 (ngõ ra), M0-M31 (cờ nhớ), T1-T8 (bộ định thời),
 * C1-C8 (bộ đếm), D0-D31 (thanh ghi số).
 * Lưu ý: các biến đọc thấy giá trị mới nhất ở dòng phía trên; đọc biến ở dòng phía dưới sẽ thấy giá trị của chu kỳ quét trước.
 */

import type { TimerState } from './types';

export type Num =
  | { n: 'lit'; v: number }
  | { n: 'reg'; name: string }
  | { n: 'cv'; name: string }
  | { n: 'et'; name: string }
  | { n: 'bool'; name: string }
  | { n: 'mbr'; slave: number; reg: number }
  | { n: 'neg'; a: Num }
  | { n: 'bin'; op: '+' | '-' | '*' | '/' | '%'; a: Num; b: Num };

export type CmpOp = '=' | '<>' | '<' | '>' | '<=' | '>=';

export type Expr =
  | { k: 'const'; v: boolean }
  | { k: 'var'; name: string }
  | { k: 'not'; a: Expr }
  | { k: 'and'; a: Expr; b: Expr }
  | { k: 'or'; a: Expr; b: Expr }
  | { k: 'cmp'; op: CmpOp; a: Num; b: Num };

export type StmtKind = 'bool' | 'timer' | 'counter' | 'edge' | 'set' | 'reset' | 'reg' | 'mbw';

export interface Stmt {
  line: number;
  target: string;
  /** Biểu thức bool chính (điều kiện đóng/đặt/kích). Với bộ đếm là ngõ đếm đầu tiên. */
  expr: Expr;
  kind?: StmtKind;
  timer?: { mode: 'ON-delay' | 'OFF-delay' | 'PULSE'; delay: number };
  counter?: { type: 'CTU' | 'CTD' | 'CTUD' | 'HSC'; args: Expr[]; preset: number };
  edge?: 'R' | 'F';
  /** Biểu thức số của phép gán thanh ghi D. */
  num?: Num;
  /** Điều kiện "IF ... THEN" (chỉ dùng với D, SET, RESET). */
  cond?: Expr;
  /** Lệnh Modbus ghi MBW(địa chỉ tớ, thanh ghi, giá trị). */
  mb?: { slave: number; reg: number };
}

export interface Program {
  stmts: Stmt[];
  errors: string[];
  /** Các cặp (địa chỉ tớ, thanh ghi) mà chương trình đọc bằng MBR. */
  reads: { slave: number; reg: number }[];
}

const READ = /^(MBOK|I(?:[0-9]|[12][0-9]|3[01])|Q(?:[0-9]|[12][0-9]|3[01])|M(?:[0-9]|[12][0-9]|3[01])|T[1-8]|C[1-8])$/;
const BOOLW = /^(Q(?:[0-9]|[12][0-9]|3[01])|M(?:[0-9]|[12][0-9]|3[01]))$/;
const REGW = /^D(?:[0-9]|[12][0-9]|3[01])$/;
const TIMERW = /^T[1-8]$/;
const COUNTW = /^C[1-8]$/;
const REG = /^(?:D(?:[0-9]|[12][0-9]|3[01])|AI[0-7])$/; // AI0-AI7: ngõ vào analog (chỉ đọc)
const CV = /^(C[1-8])\.CV$/;
const ET = /^(T[1-8])\.ET$/;
const CMP = new Set(['=', '==', '<>', '!=', '<', '>', '<=', '>=']);

function tokenize(src: string): string[] | null {
  const out: string[] = [];
  const re = /\s*([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z]+)?|\d+(?:\.\d+)?|<=|>=|<>|!=|==|[()=,&|!+\-*/%<>])/y;
  let pos = 0;
  while (pos < src.length) {
    if (/^\s*$/.test(src.slice(pos))) break;
    re.lastIndex = pos;
    const m = re.exec(src);
    if (!m) return null;
    out.push(m[1]);
    pos = re.lastIndex;
  }
  return out;
}

const VAR_HELP = 'biến hợp lệ: I0-I3, Q0-Q3, M0-M31, T1-T8, C1-C8, D0-D31';

class Parser {
  i = 0;
  constructor(private t: string[]) {}
  peek() {
    return this.t[this.i];
  }
  next() {
    return this.t[this.i++];
  }
  done() {
    return this.i >= this.t.length;
  }
  or(): Expr {
    let a = this.and();
    while (this.peek()?.toUpperCase() === 'OR' || this.peek() === '|') {
      this.next();
      a = { k: 'or', a, b: this.and() };
    }
    return a;
  }
  and(): Expr {
    let a = this.not();
    while (this.peek()?.toUpperCase() === 'AND' || this.peek() === '&') {
      this.next();
      a = { k: 'and', a, b: this.not() };
    }
    return a;
  }
  not(): Expr {
    const p = this.peek();
    if (p?.toUpperCase() === 'NOT' || p === '!') {
      this.next();
      return { k: 'not', a: this.not() };
    }
    return this.atom();
  }
  /** Token bắt đầu một biểu thức số (số, D, Cx.CV, Tx.ET). */
  private numStart(p: string | undefined): boolean {
    if (p === undefined) return false;
    const u = p.toUpperCase();
    return /^\d/.test(p) || REG.test(u) || CV.test(u) || ET.test(u);
  }
  atom(): Expr {
    const save = this.i;
    const p = this.next();
    if (p === undefined) throw new Error('thiếu biểu thức');
    if (p === '(') {
      try {
        const e = this.or();
        if (this.next() !== ')') throw new Error('thiếu dấu )');
        if (!CMP.has(this.peek() ?? '') && !'+-*/%'.includes(this.peek() ?? '#')) return e;
      } catch {
        /* thử đọc như biểu thức số có so sánh, ví dụ (D0 + 1) > 3 */
      }
      this.i = save;
      return this.compare();
    }
    const u = p.toUpperCase();
    if (this.numStart(p) || p === '-') {
      this.i = save;
      return this.compare();
    }
    if (READ.test(u)) return { k: 'var', name: u };
    if (u === 'TRUE') return { k: 'const', v: true };
    if (u === 'FALSE') return { k: 'const', v: false };
    throw new Error(`không hiểu "${p}" (${VAR_HELP})`);
  }
  /** Biểu thức số có so sánh: D0 > 5, (D0 + 1) <= C1.CV. Số 0 và 1 đứng một mình vẫn là hằng bool. */
  private compare(): Expr {
    const a = this.numExpr();
    const op = this.peek();
    if (op !== undefined && CMP.has(op)) {
      this.next();
      const b = this.numExpr();
      const o = op === '==' ? '=' : op === '!=' ? '<>' : op;
      return { k: 'cmp', op: o as CmpOp, a, b };
    }
    if (a.n === 'lit' && (a.v === 0 || a.v === 1)) return { k: 'const', v: a.v === 1 };
    throw new Error('thiếu toán tử so sánh (= <> < > <= >=) sau biểu thức số');
  }
  numExpr(): Num {
    let a = this.term();
    while (this.peek() === '+' || this.peek() === '-') {
      const op = this.next() as '+' | '-';
      a = { n: 'bin', op, a, b: this.term() };
    }
    return a;
  }
  private term(): Num {
    let a = this.factor();
    while (this.peek() === '*' || this.peek() === '/' || this.peek() === '%') {
      const op = this.next() as '*' | '/' | '%';
      a = { n: 'bin', op, a, b: this.factor() };
    }
    return a;
  }
  private factor(): Num {
    const p = this.next();
    if (p === undefined) throw new Error('thiếu giá trị số');
    if (p === '-') return { n: 'neg', a: this.factor() };
    if (p === '(') {
      const e = this.numExpr();
      if (this.next() !== ')') throw new Error('thiếu dấu )');
      return e;
    }
    if (/^\d/.test(p)) {
      const v = Number(p);
      if (!Number.isFinite(v)) throw new Error(`"${p}" không phải số`);
      return { n: 'lit', v };
    }
    const u = p.toUpperCase();
    if (u === 'MBR' && this.peek() === '(') {
      this.next();
      const sl = Number(this.next());
      const comma = this.next();
      const rg = Number(this.next());
      if (comma !== ',' || this.next() !== ')') throw new Error('cần dạng MBR(địa chỉ tớ, số thanh ghi)');
      if (!Number.isInteger(sl) || sl < 1 || sl > 247) throw new Error('địa chỉ tớ Modbus phải là số nguyên từ 1 đến 247');
      if (!Number.isInteger(rg) || rg < 0 || rg > 31) throw new Error('thanh ghi Modbus phải là số nguyên từ 0 đến 31 (tương ứng D0-D31 của PLC tớ)');
      return { n: 'mbr', slave: sl, reg: rg };
    }
    if (REG.test(u)) return { n: 'reg', name: u };
    const cv = CV.exec(u);
    if (cv) return { n: 'cv', name: cv[1] };
    const et = ET.exec(u);
    if (et) return { n: 'et', name: et[1] };
    if (/^(I(?:[0-9]|[12][0-9]|3[01])|Q(?:[0-9]|[12][0-9]|3[01])|M(?:[0-9]|[12][0-9]|3[01]))$/.test(u)) return { n: 'bool', name: u };
    throw new Error(`không hiểu "${p}" trong biểu thức số (D0-D31, C1.CV, T1.ET, số)`);
  }
}

/** Tách đối số của lời gọi hàm FUNC(a, b, c) thành các nhóm token (dấu phẩy ở mức ngoặc 1). */
function callArgs(rest: string[]): string[][] | null {
  if (rest.length < 3 || rest[1] !== '(' || rest[rest.length - 1] !== ')') return null;
  const args: string[][] = [[]];
  let depth = 0;
  for (let k = 1; k < rest.length; k++) {
    const t = rest[k];
    if (t === '(') {
      depth++;
      if (depth > 1) args[args.length - 1].push(t);
    } else if (t === ')') {
      depth--;
      if (depth === 0 && k !== rest.length - 1) return null;
      if (depth > 0) args[args.length - 1].push(t);
    } else if (t === ',' && depth === 1) args.push([]);
    else args[args.length - 1].push(t);
  }
  return depth === 0 ? args : null;
}

function parseBool(toks: string[], what: string): Expr {
  if (toks.length === 0) throw new Error(`thiếu ${what}`);
  const p = new Parser(toks);
  const e = p.or();
  if (!p.done()) throw new Error(`biểu thức thừa gần "${p.peek()}"`);
  return e;
}

function parseNumber(tok: string[], what: string): number {
  if (tok.length !== 1 || !/^\d+(?:\.\d+)?$/.test(tok[0])) throw new Error(`${what} phải là một số`);
  return Number(tok[0]);
}

const cache = new Map<string, Program>();

export function compile(source: string): Program {
  const hit = cache.get(source);
  if (hit) return hit;
  const stmts: Stmt[] = [];
  const errors: string[] = [];
  // Bỏ chú thích trước, rồi mới tách theo dấu ; để chú thích có thể chứa dấu ;.
  const lines: { text: string; line: number }[] = [];
  source.split(/\r?\n/).forEach((raw, idx) => {
    for (const part of raw.replace(/(\/\/|#).*$/, '').split(';')) lines.push({ text: part.trim(), line: idx + 1 });
  });
  lines.forEach(({ text, line }) => {
    if (!text) return;
    try {
      let toks = tokenize(text);
      if (!toks) throw new Error('ký tự không hợp lệ');
      // Tiền tố IF ... THEN
      let cond: Expr | undefined;
      if (toks[0].toUpperCase() === 'IF') {
        const th = toks.findIndex((t) => t.toUpperCase() === 'THEN');
        if (th < 0) throw new Error('thiếu THEN: dạng "IF điều kiện THEN D0 = D0 + 1"');
        cond = parseBool(toks.slice(1, th), 'điều kiện sau IF');
        toks = toks.slice(th + 1);
        if (toks.length === 0) throw new Error('thiếu câu lệnh sau THEN');
      }
      const head = toks[0].toUpperCase();
      // SET / RESET
      if (head === 'SET' || head === 'RESET' || head === 'RST') {
        const target = toks[1]?.toUpperCase() ?? '';
        if (!BOOLW.test(target) || toks[2] !== '=') throw new Error(`cần dạng "${head} Q0 = điều kiện" (Q0-Q3 hoặc M0-M31)`);
        const expr = parseBool(toks.slice(3), 'điều kiện');
        stmts.push({ line, target, expr, kind: head === 'SET' ? 'set' : 'reset', cond });
        return;
      }
      if (head === 'MBW') {
        const a = callArgs(toks);
        if (!a || a.length !== 3) throw new Error('cần dạng MBW(địa chỉ tớ, số thanh ghi, giá trị)');
        const sl = parseNumber(a[0], 'địa chỉ tớ');
        const rg = parseNumber(a[1], 'số thanh ghi');
        if (!Number.isInteger(sl) || sl < 1 || sl > 247) throw new Error('địa chỉ tớ Modbus phải là số nguyên từ 1 đến 247');
        if (!Number.isInteger(rg) || rg < 0 || rg > 31) throw new Error('thanh ghi Modbus phải là số nguyên từ 0 đến 31 (tương ứng D0-D31 của PLC tớ)');
        const p = new Parser(a[2]);
        const num = p.numExpr();
        if (!p.done()) throw new Error(`biểu thức thừa gần "${p.peek()}"`);
        stmts.push({ line, target: 'MBW', expr: { k: 'const', v: true }, kind: 'mbw', num, cond, mb: { slave: sl, reg: rg } });
        return;
      }
      if (toks.length < 3 || toks[1] !== '=') throw new Error('cần dạng "Q0 = biểu thức"');
      const target = toks[0].toUpperCase();
      const rest = toks.slice(2);
      const fn = rest[0]?.toUpperCase();
      const args = callArgs(rest);
      const isCall = (names: string[]) => !!args && names.includes(fn);
      const noCond = () => {
        if (cond) throw new Error('IF ... THEN chỉ dùng với thanh ghi D, SET và RESET');
      };

      if (TIMERW.test(target) || isCall(['TON', 'TOF', 'TP'])) {
        noCond();
        if (!TIMERW.test(target)) throw new Error('TON/TOF/TP chỉ gán cho T1-T8');
        if (!isCall(['TON', 'TOF', 'TP'])) throw new Error('T1-T8 phải gán bằng TON(...), TOF(...) hoặc TP(...)');
        if (args!.length !== 2) throw new Error(`cần dạng ${target} = ${fn}(biểu thức, giây)`);
        const delay = parseNumber(args![1], 'thời gian trễ (giây)');
        const expr = parseBool(args![0], 'biểu thức kích');
        const mode = fn === 'TON' ? 'ON-delay' : fn === 'TOF' ? 'OFF-delay' : 'PULSE';
        stmts.push({ line, target, expr, kind: 'timer', timer: { mode, delay } });
        return;
      }
      if (COUNTW.test(target) || isCall(['CTU', 'CTD', 'CTUD', 'HSC'])) {
        noCond();
        if (!COUNTW.test(target)) throw new Error('CTU/CTD/CTUD/HSC chỉ gán cho C1-C8');
        if (!isCall(['CTU', 'CTD', 'CTUD', 'HSC'])) throw new Error('C1-C8 phải gán bằng CTU(...), CTD(...), CTUD(...) hoặc HSC(...)');
        const type = fn as 'CTU' | 'CTD' | 'CTUD' | 'HSC';
        const want = type === 'CTUD' ? 4 : 3;
        const usage = type === 'CTU' ? 'CTU(ngõ đếm, ngõ reset, giá trị đặt)' : type === 'CTD' ? 'CTD(ngõ đếm, ngõ nạp, giá trị đặt)' : type === 'HSC' ? 'HSC(ngõ xung I0-I3, ngõ reset, giá trị đặt)' : 'CTUD(đếm lên, đếm xuống, reset, giá trị đặt)';
        if (args!.length !== want) throw new Error(`cần dạng ${target} = ${usage}`);
        const preset = parseNumber(args![want - 1], 'giá trị đặt');
        const maxPv = type === 'HSC' ? 2147483647 : 32767;
        if (!Number.isInteger(preset) || preset > maxPv) throw new Error(`giá trị đặt phải là số nguyên từ 0 đến ${maxPv}`);
        const exprs = args!.slice(0, want - 1).map((a, k) => parseBool(a, `ngõ thứ ${k + 1} của ${type}`));
        if (type === 'HSC' && !(exprs[0].k === 'var' && /^I[0-3]$/.test(exprs[0].name))) throw new Error('ngõ xung của HSC phải là một ngõ vào đơn I0-I3 (ngõ nối với nguồn xung)');
        stmts.push({ line, target, expr: exprs[0], kind: 'counter', counter: { type, args: exprs, preset } });
        return;
      }
      if (REGW.test(target)) {
        const p = new Parser(rest);
        const num = p.numExpr();
        if (!p.done()) throw new Error(`biểu thức thừa gần "${p.peek()}"`);
        stmts.push({ line, target, expr: { k: 'const', v: true }, kind: 'reg', num, cond });
        return;
      }
      if (!BOOLW.test(target)) throw new Error(`"${toks[0]}" không ghi được (dùng Q0-Q3, M0-M31, T1-T8, C1-C8, D0-D31)`);
      noCond();
      if (isCall(['R_TRIG', 'F_TRIG'])) {
        if (args!.length !== 1) throw new Error(`cần dạng ${target} = ${fn}(biểu thức)`);
        stmts.push({ line, target, expr: parseBool(args![0], 'biểu thức'), kind: 'edge', edge: fn === 'R_TRIG' ? 'R' : 'F' });
        return;
      }
      stmts.push({ line, target, expr: parseBool(rest, 'biểu thức'), kind: 'bool' });
    } catch (e) {
      errors.push(`dòng ${line}: ${(e as Error).message}`);
    }
  });
  const prog = { stmts, errors, reads: collectReads(stmts) };
  if (cache.size > 200) cache.clear();
  cache.set(source, prog);
  return prog;
}

export const timerKey = (id: string, t: string) => `${id}:${t}`;

export interface Reader {
  b: (name: string) => boolean;
  n: (n: Num) => number;
}

export function evalNum(e: Num, r: Reader): number {
  switch (e.n) {
    case 'lit':
      return e.v;
    case 'neg':
      return -evalNum(e.a, r);
    case 'bin': {
      const a = evalNum(e.a, r);
      const b = evalNum(e.b, r);
      if (e.op === '+') return a + b;
      if (e.op === '-') return a - b;
      if (e.op === '*') return a * b;
      if (b === 0) return 0; // chia cho 0: PLC thật báo lỗi; ở đây trả 0
      return e.op === '/' ? Math.trunc(a / b) : a % b;
    }
    default:
      return r.n(e);
  }
}

export function evalExpr(e: Expr, r: Reader): boolean {
  switch (e.k) {
    case 'const':
      return e.v;
    case 'var':
      return r.b(e.name);
    case 'not':
      return !evalExpr(e.a, r);
    case 'and':
      return evalExpr(e.a, r) && evalExpr(e.b, r);
    case 'or':
      return evalExpr(e.a, r) || evalExpr(e.b, r);
    case 'cmp': {
      const a = evalNum(e.a, r);
      const b = evalNum(e.b, r);
      switch (e.op) {
        case '=':
          return a === b;
        case '<>':
          return a !== b;
        case '<':
          return a < b;
        case '>':
          return a > b;
        case '<=':
          return a <= b;
        default:
          return a >= b;
      }
    }
  }
}

function collectReads(stmts: Stmt[]): { slave: number; reg: number }[] {
  const out = new Map<string, { slave: number; reg: number }>();
  const num = (n: Num | undefined) => {
    if (!n) return;
    if (n.n === 'mbr') out.set(`${n.slave}:${n.reg}`, { slave: n.slave, reg: n.reg });
    else if (n.n === 'neg') num(n.a);
    else if (n.n === 'bin') {
      num(n.a);
      num(n.b);
    }
  };
  const ex = (e: Expr | undefined) => {
    if (!e) return;
    if (e.k === 'cmp') {
      num(e.a);
      num(e.b);
    } else if (e.k === 'not') ex(e.a);
    else if (e.k === 'and' || e.k === 'or') {
      ex(e.a);
      ex(e.b);
    }
  };
  for (const s of stmts) {
    num(s.num);
    ex(s.expr);
    ex(s.cond);
    s.counter?.args.forEach(ex);
  }
  return [...out.values()];
}

export type Tick = (cur: TimerState | undefined, mode: string, delay: number, powered: boolean) => TimerState;
export type PlcVars = Record<string, boolean | number>;

const clamp16 = (v: number) => Math.max(-32768, Math.min(32767, v));

/** Một chu kỳ quét: đọc ngõ vào, chạy các dòng lần lượt, trả về biến và bộ định thời mới. */
export function scan(
  prog: Program,
  id: string,
  inputs: boolean[],
  vars0: PlcVars,
  timers0: Record<string, TimerState>,
  tick: Tick,
): { vars: PlcVars; timers: Record<string, TimerState> } {
  const vars: PlcVars = { ...vars0, RUN: true };
  const timers = { ...timers0 };
  const delayOf = new Map<string, number>();
  for (const s of prog.stmts) if (s.timer) delayOf.set(s.target, s.timer.delay);
  const b = (n: string): boolean => {
    if (n[0] === 'I') return !!inputs[Number(n.slice(1))];
    if (n[0] === 'T') return !!timers[timerKey(id, n)]?.out;
    return !!vars[n];
  };
  const r: Reader = {
    b,
    n: (e) => {
      switch (e.n) {
        case 'reg':
          return Number(vars[e.name]) || 0;
        case 'cv':
          return Number(vars[`${e.name}#cv`]) || 0;
        case 'et': {
          const el = timers[timerKey(id, e.name)]?.elapsed ?? 0;
          const d = delayOf.get(e.name);
          return Math.round((d === undefined ? el : Math.min(el, d)) * 1000) / 1000;
        }
        case 'bool':
          return b(e.name) ? 1 : 0;
        case 'mbr':
          return Number(vars[`MB#r:${e.slave}:${e.reg}`]) || 0;
        default:
          return 0;
      }
    },
  };
  for (const s of prog.stmts) {
    if (s.cond && !evalExpr(s.cond, r)) continue;
    switch (s.kind ?? (s.timer ? 'timer' : 'bool')) {
      case 'timer': {
        const v = evalExpr(s.expr, r);
        timers[timerKey(id, s.target)] = tick(timers[timerKey(id, s.target)], s.timer!.mode, s.timer!.delay, v);
        break;
      }
      case 'counter': {
        const c = s.counter!;
        const val = c.args.map((a) => evalExpr(a, r));
        const kCv = `${s.target}#cv`;
        let cv = Number(vars[kCv]) || 0;
        const prevA = !!vars[`${s.target}#a`];
        const prevB = !!vars[`${s.target}#b`];
        if (c.type === 'HSC') {
          // Số đếm tăng theo tần số xung × thời gian trong bước mô phỏng (hscTick); ở đây chỉ reset và so sánh.
          if (val[1]) {
            cv = 0;
            vars[`${s.target}#f`] = 0;
          }
          vars[`${s.target}#r`] = val[1];
          vars[s.target] = cv >= c.preset;
        } else if (c.type === 'CTU') {
          if (val[1]) cv = 0;
          else if (val[0] && !prevA) cv = clamp16(cv + 1);
          vars[`${s.target}#a`] = val[0];
          vars[s.target] = cv >= c.preset;
        } else if (c.type === 'CTD') {
          if (val[1]) cv = c.preset;
          else if (val[0] && !prevA) cv = clamp16(cv - 1);
          vars[`${s.target}#a`] = val[0];
          vars[s.target] = cv <= 0;
        } else {
          if (val[2]) cv = 0;
          else {
            if (val[0] && !prevA) cv = clamp16(cv + 1);
            if (val[1] && !prevB) cv = clamp16(cv - 1);
          }
          vars[`${s.target}#a`] = val[0];
          vars[`${s.target}#b`] = val[1];
          vars[s.target] = cv >= c.preset;
        }
        vars[kCv] = cv;
        break;
      }
      case 'mbw': {
        // Ghi vào PLC tớ qua RS485: động cơ mô phỏng (modbusExchange) lấy giá trị này sau chu kỳ quét. Cộng lệch để số 0 không bị xoá.
        const v = evalNum(s.num!, r);
        vars[`MB#w:${s.mb!.slave}:${s.mb!.reg}`] = clamp16(Math.trunc(Number.isFinite(v) ? v : 0)) + 32769;
        break;
      }
      case 'edge': {
        const cur = evalExpr(s.expr, r);
        const prev = !!vars[`${s.target}#e`];
        vars[s.target] = s.edge === 'R' ? cur && !prev : !cur && prev;
        vars[`${s.target}#e`] = cur;
        break;
      }
      case 'set':
        if (evalExpr(s.expr, r)) vars[s.target] = true;
        break;
      case 'reset':
        if (evalExpr(s.expr, r)) vars[s.target] = false;
        break;
      case 'reg': {
        const v = evalNum(s.num!, r);
        vars[s.target] = Number.isFinite(v) ? clamp16(Math.trunc(v)) : 0;
        break;
      }
      default:
        vars[s.target] = evalExpr(s.expr, r);
    }
  }
  // Giữ khoá ổn định để so sánh: bỏ biến false hoặc 0 (trừ RUN).
  for (const k of Object.keys(vars)) if (!vars[k] && k !== 'RUN') delete vars[k];
  return { vars, timers };
}
