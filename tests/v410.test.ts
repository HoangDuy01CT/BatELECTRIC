import { describe, expect, it } from 'vitest';
import { createSim, evaluate, setInput, settle, step } from '../src/simulation/engine';
import { compile, scan, type PlcVars } from '../src/simulation/plc';
import { TEMPLATES } from '../src/simulation/templates';
import type { CircuitProject } from '../src/model/types';
import type { SimState, TimerState } from '../src/simulation/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;

/** Chạy chương trình thuần (không timer): mỗi phần tử của seq là trạng thái 4 ngõ vào của một chu kỳ quét. */
function runPure(src: string, seq: string[]) {
  const prog = compile(src);
  expect(prog.errors).toEqual([]);
  let vars: PlcVars = {};
  const out: PlcVars[] = [];
  for (const s of seq) {
    const inputs = [0, 1, 2, 3].map((i) => s[i] === '1');
    vars = scan(prog, 'x', inputs, vars, {}, (c) => c as TimerState).vars;
    out.push(vars);
  }
  return out;
}

class Run {
  sim: SimState;
  constructor(public p: CircuitProject) {
    this.sim = settle(p, createSim(p));
  }
  on(tag: string) {
    return evaluate(this.p, this.sim).status[idOf(this.p, tag)].active;
  }
  set(tag: string, v: boolean) {
    this.sim = settle(this.p, setInput(this.sim, idOf(this.p, tag), v));
  }
  wait(s: number, dt = 0.05) {
    for (let t = 0; t < s - 1e-9; t += dt) this.sim = step(this.p, this.sim, dt);
  }
}
const blink = (program: string): CircuitProject => {
  const p = TEMPLATES.find((t) => t.id === 'plcblink')!.build();
  const id = idOf(p, 'PLC1');
  return { ...p, devices: { ...p.devices, [id]: { ...p.devices[id], params: { ...p.devices[id].params, program } } } };
};

describe('0.41 PLC: biên dịch', () => {
  it('nhận đủ các lệnh mới', () => {
    const src = [
      'T1 = TON(I0, 5)', 'T2 = TOF(I0, 2)', 'T3 = TP(I0, 1.5)',
      'C1 = CTU(I0, I1, 10)', 'C2 = CTD(I0, I1, 10)', 'C3 = CTUD(I0, I1, I2, 10)',
      'M0 = R_TRIG(I0)', 'M1 = F_TRIG(I0)', 'SET Q0 = I0', 'RESET Q0 = I1', 'RST M5 = I1',
      'D0 = D0 + 1', 'IF M0 THEN D1 = D1 * 2', 'Q1 = D0 > 5 AND C1.CV <= 3', 'M31 = I0', 'D31 = T1.ET',
    ].join('\n');
    const p = compile(src);
    expect(p.errors).toEqual([]);
    expect(p.stmts).toHaveLength(16);
    expect(p.stmts[2].timer).toEqual({ mode: 'PULSE', delay: 1.5 });
    expect(p.stmts[3].counter).toMatchObject({ type: 'CTU', preset: 10 });
  });
  it('chương trình cũ biên dịch y như cũ', () => {
    const p = compile('Q0 = (I0 OR Q0) AND NOT I1\nT1 = TON(I2, 5)\nQ1 = T1');
    expect(p.errors).toEqual([]);
    expect(p.stmts.map((s) => s.target)).toEqual(['Q0', 'T1', 'Q1']);
    expect(p.stmts[1].timer).toEqual({ mode: 'ON-delay', delay: 5 });
  });
  it('báo lỗi tiếng Việt kèm số dòng', () => {
    const e = (s: string) => compile(s).errors.join(' | ');
    expect(e('Q0 = I0\nC1 = CTU(I0, I1)')).toMatch(/dòng 2: cần dạng C1 = CTU\(ngõ đếm, ngõ reset, giá trị đặt\)/);
    expect(e('C1 = CTU(I0, I1, 2.5)')).toMatch(/số nguyên/);
    expect(e('IF I0 D0 = 1')).toMatch(/thiếu THEN/);
    expect(e('IF I0 THEN Q0 = I1')).toMatch(/chỉ dùng với thanh ghi D, SET và RESET/);
    expect(e('Q0 = D0 + 1')).toMatch(/thiếu toán tử so sánh/);
    expect(e('Q99 = I0')).toMatch(/không ghi được/);
    expect(e('T1 = I0')).toMatch(/TON\(\.\.\.\), TOF\(\.\.\.\) hoặc TP/);
    expect(e('Q0 = I99')).toMatch(/không hiểu "I99"/);
    expect(e('SET T1 = I0')).toMatch(/cần dạng "SET Q0 = điều kiện"/);
  });
});

describe('0.41 PLC: bộ đếm', () => {
  it('CTU đếm cạnh lên, đủ giá trị đặt thì ngõ ra lên, reset thì về 0', () => {
    const r = runPure('C1 = CTU(I0, I1, 3)\nM0 = C1\nD0 = C1.CV', ['1000', '1000', '0000', '1000', '0000', '1000', '0000', '0100']);
    expect(r.map((v) => v.D0 ?? 0)).toEqual([1, 1, 1, 2, 2, 3, 3, 0]);
    expect(r.map((v) => !!v.M0)).toEqual([false, false, false, false, false, true, true, false]);
  });
  it('CTD nạp giá trị đặt rồi đếm xuống, về 0 thì ngõ ra lên', () => {
    const r = runPure('C1 = CTD(I0, I1, 2)\nM0 = C1\nD0 = C1.CV', ['0100', '1100', '0000', '1000', '0000', '1000']);
    // chu kỳ 1 nạp 2; chu kỳ 2 đang nạp nên không đếm; sau đó đếm xuống 1, 0
    expect(r.map((v) => v.D0 ?? 0)).toEqual([2, 2, 2, 1, 1, 0]);
    expect(!!r[5].M0).toBe(true);
    expect(!!r[3].M0).toBe(false);
  });
  it('CTUD đếm lên, đếm xuống và reset', () => {
    const r = runPure('C1 = CTUD(I0, I1, I2, 2)\nD0 = C1.CV\nM0 = C1', ['1000', '0000', '1000', '0000', '0100', '0000', '0010']);
    expect(r.map((v) => v.D0 ?? 0)).toEqual([1, 1, 2, 2, 1, 1, 0]);
    expect(r.map((v) => !!v.M0)).toEqual([false, false, true, true, false, false, false]);
  });
  it('bộ đếm trong mạch thật: đếm 3 lần nhấn mới đóng ngõ ra', () => {
    const r = new Run(blink('C1 = CTU(I0, I3, 3)\nQ0 = C1'));
    for (let i = 0; i < 2; i++) {
      r.set('SA1', true);
      r.set('SA1', false);
    }
    expect(r.on('HL1')).toBe(false);
    r.set('SA1', true);
    r.set('SA1', false);
    expect(r.on('HL1')).toBe(true);
  });
});

describe('0.41 PLC: cạnh, đặt/xoá, thanh ghi, so sánh', () => {
  it('R_TRIG chỉ phát xung một chu kỳ quét, F_TRIG ở cạnh xuống', () => {
    const r = runPure('M0 = R_TRIG(I0)\nM1 = F_TRIG(I0)\nIF M0 THEN D0 = D0 + 1', ['0000', '1000', '1000', '1000', '0000', '0000', '1000']);
    expect(r.map((v) => !!v.M0)).toEqual([false, true, false, false, false, false, true]);
    expect(r.map((v) => !!v.M1)).toEqual([false, false, false, false, true, false, false]);
    expect(r.map((v) => v.D0 ?? 0)).toEqual([0, 1, 1, 1, 1, 1, 2]);
  });
  it('SET giữ trạng thái, RESET xoá; dòng sau thắng dòng trước', () => {
    const r = runPure('SET Q0 = I0\nRESET Q0 = I1', ['1000', '0000', '0100', '0000', '1100']);
    expect(r.map((v) => !!v.Q0)).toEqual([true, true, false, false, false]);
  });
  it('số học + - * / % và so sánh', () => {
    const r = runPure('D0 = 7 * 3 - 4 % 3\nD1 = D0 / 2\nD2 = -D1 + 1\nM0 = D0 > 10 AND (D0 + 1) <= 21\nM1 = D1 <> 10\nM2 = D2 = -9', ['0000']);
    expect(r[0].D0).toBe(20);
    expect(r[0].D1).toBe(10);
    expect(r[0].D2).toBe(-9);
    expect(!!r[0].M0).toBe(true);
    expect(!!r[0].M1).toBe(false);
    expect(!!r[0].M2).toBe(true);
  });
  it('chia cho 0 cho kết quả 0 (không làm sập chương trình), giá trị giới hạn 16 bit', () => {
    const r = runPure('D0 = 5 / 0\nD1 = 30000 + 30000\nD2 = 0 - 30000 - 30000', ['0000']);
    expect(r[0].D0 ?? 0).toBe(0);
    expect(r[0].D1).toBe(32767);
    expect(r[0].D2).toBe(-32768);
  });
  it('tăng D mỗi chu kỳ rồi so sánh làm ngõ ra', () => {
    const r = runPure('D0 = D0 + 1\nQ0 = D0 >= 3', ['0000', '0000', '0000', '0000']);
    expect(r.map((v) => !!v.Q0)).toEqual([false, false, true, true]);
  });
});

describe('0.41 PLC: bộ định thời xung TP', () => {
  it('TP tạo xung đúng độ rộng dù ngõ kích nhả sớm, không kích lại khi đang chạy', () => {
    const r = new Run(blink('T1 = TP(I0, 2)\nQ0 = T1'));
    expect(r.on('HL1')).toBe(false);
    r.set('SA1', true);
    r.set('SA1', false);
    expect(r.on('HL1')).toBe(true);
    r.wait(1.0);
    expect(r.on('HL1')).toBe(true);
    r.set('SA1', true); // kích lại khi xung đang chạy: bị bỏ qua
    r.wait(0.5);
    r.set('SA1', false);
    r.wait(0.7);
    expect(r.on('HL1')).toBe(false);
  });
});

describe('0.41 PLC: mạch mẫu đếm', () => {
  it('nhấn SB1 ba lần HL1 mới sáng, SB2 xoá bộ đếm', () => {
    const r = new Run(TEMPLATES.find((t) => t.id === 'plccount')!.build());
    const tap = () => { r.set('SB1', true); r.set('SB1', false); };
    expect(r.on('HL2')).toBe(false);
    tap();
    expect(r.on('HL2')).toBe(true);
    expect(r.on('HL1')).toBe(false);
    tap(); tap();
    expect(r.on('HL1')).toBe(true);
    r.set('SB2', true);
    expect(r.on('HL1')).toBe(false);
    expect(r.on('HL2')).toBe(false);
    r.set('SB2', false);
    tap();
    expect(r.on('HL1')).toBe(false); // đếm lại từ 0
    expect(r.on('HL2')).toBe(true);
  });
});
