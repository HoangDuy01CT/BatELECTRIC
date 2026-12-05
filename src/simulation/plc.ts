/**
 * Chương trình PLC dạng văn bản rất đơn giản (logic bool, mỗi dòng một câu lệnh):
 *   Q0 = (I0 OR Q0) AND NOT I1
 *   T1 = TON(I2, 5)        // trễ đóng 5 s; TOF(...) là trễ nhả
 *   Q1 = T1
 * Biến: I0-I3 (ngõ vào), Q0-Q3 (ngõ ra), M0-M7 (cờ nhớ), T1-T4 (bộ định thời).
 * Mỗi lần quét các dòng được chạy lần lượt từ trên xuống; biến đọc thấy giá trị mới nhất.
 */

import type { TimerState } from './types';

export type Expr =
  | { k: 'const'; v: boolean }
  | { k: 'var'; name: string }
  | { k: 'not'; a: Expr }
  | { k: 'and'; a: Expr; b: Expr }
  | { k: 'or'; a: Expr; b: Expr };

export interface Stmt {
  line: number;
  target: string;
  expr: Expr;
  timer?: { mode: 'ON-delay' | 'OFF-delay'; delay: number };
}

export interface Program {
  stmts: Stmt[];
  errors: string[];
}

const READ = /^(I[0-3]|Q[0-3]|M[0-7]|T[1-4])$/;
const WRITE = /^(Q[0-3]|M[0-7]|T[1-4])$/;

function tokenize(src: string): string[] | null {
  const out: string[] = [];
  const re = /\s*([A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?|[()=,&|!])/y;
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
  atom(): Expr {
    const p = this.next();
    if (p === undefined) throw new Error('thiếu biểu thức');
    if (p === '(') {
      const e = this.or();
      if (this.next() !== ')') throw new Error('thiếu dấu )');
      return e;
    }
    const u = p.toUpperCase();
    if (u === '1' || u === 'TRUE') return { k: 'const', v: true };
    if (u === '0' || u === 'FALSE') return { k: 'const', v: false };
    if (READ.test(u)) return { k: 'var', name: u };
    throw new Error(`không hiểu "${p}" (biến hợp lệ: I0-I3, Q0-Q3, M0-M7, T1-T4)`);
  }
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
      const toks = tokenize(text);
      if (!toks) throw new Error('ký tự không hợp lệ');
      if (toks.length < 3 || toks[1] !== '=') throw new Error('cần dạng "Q0 = biểu thức"');
      const target = toks[0].toUpperCase();
      if (!WRITE.test(target)) throw new Error(`"${toks[0]}" không ghi được (dùng Q0-Q3, M0-M7, T1-T4)`);
      const rest = toks.slice(2);
      const head = rest[0]?.toUpperCase();
      if ((head === 'TON' || head === 'TOF') && rest[1] === '(') {
        if (!target.startsWith('T')) throw new Error('TON/TOF chỉ gán cho T1-T4');
        // tìm dấu phẩy cuối cùng ở mức ngoặc 1
        let depth = 0;
        let comma = -1;
        for (let k = 1; k < rest.length; k++) {
          if (rest[k] === '(') depth++;
          else if (rest[k] === ')') depth--;
          else if (rest[k] === ',' && depth === 1) comma = k;
        }
        if (comma < 0 || rest[rest.length - 1] !== ')' || depth !== 0) throw new Error('cần dạng T1 = TON(biểu thức, giây)');
        const delay = Number(rest[comma + 1]);
        if (comma + 2 !== rest.length - 1 || !Number.isFinite(delay) || delay < 0) throw new Error('thời gian trễ phải là số giây');
        const p = new Parser(rest.slice(2, comma));
        const expr = p.or();
        if (!p.done()) throw new Error('biểu thức thừa');
        stmts.push({ line, target, expr, timer: { mode: head === 'TON' ? 'ON-delay' : 'OFF-delay', delay } });
      } else {
        if (target.startsWith('T')) throw new Error('T1-T4 phải gán bằng TON(...) hoặc TOF(...)');
        const p = new Parser(rest);
        const expr = p.or();
        if (!p.done()) throw new Error(`biểu thức thừa gần "${p.peek()}"`);
        stmts.push({ line, target, expr });
      }
    } catch (e) {
      errors.push(`dòng ${line}: ${(e as Error).message}`);
    }
  });
  const prog = { stmts, errors };
  if (cache.size > 200) cache.clear();
  cache.set(source, prog);
  return prog;
}

export const timerKey = (id: string, t: string) => `${id}:${t}`;

export function evalExpr(e: Expr, read: (name: string) => boolean): boolean {
  switch (e.k) {
    case 'const':
      return e.v;
    case 'var':
      return read(e.name);
    case 'not':
      return !evalExpr(e.a, read);
    case 'and':
      return evalExpr(e.a, read) && evalExpr(e.b, read);
    case 'or':
      return evalExpr(e.a, read) || evalExpr(e.b, read);
  }
}

export type Tick = (cur: TimerState | undefined, mode: string, delay: number, powered: boolean) => TimerState;

/** Một chu kỳ quét: đọc ngõ vào, chạy các dòng lần lượt, trả về biến và bộ định thời mới. */
export function scan(
  prog: Program,
  id: string,
  inputs: boolean[],
  vars0: Record<string, boolean>,
  timers0: Record<string, TimerState>,
  tick: Tick,
): { vars: Record<string, boolean>; timers: Record<string, TimerState> } {
  const vars: Record<string, boolean> = { ...vars0, RUN: true };
  const timers = { ...timers0 };
  const read = (n: string) => {
    if (n[0] === 'I') return !!inputs[Number(n[1])];
    if (n[0] === 'T') return !!timers[timerKey(id, n)]?.out;
    return !!vars[n];
  };
  for (const s of prog.stmts) {
    const v = evalExpr(s.expr, read);
    if (s.timer) timers[timerKey(id, s.target)] = tick(timers[timerKey(id, s.target)], s.timer.mode, s.timer.delay, v);
    else vars[s.target] = v;
  }
  // Giữ khoá ổn định để so sánh: bỏ biến false (trừ RUN).
  for (const k of Object.keys(vars)) if (!vars[k] && k !== 'RUN') delete vars[k];
  return { vars, timers };
}
