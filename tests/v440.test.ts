import { describe, expect, it } from 'vitest';
import { DEVICES, getDef } from '../src/devices';
import { PLC_PRODUCTS } from '../src/devices/definitions/automation';
import { PLC_ADDR, plcProgramText } from '../src/devices/models';
import { kindOf } from '../src/devices/variants';
import { createSim, evaluate, plcIO, setInput, settle } from '../src/simulation/engine';
import { make } from '../src/simulation/templates';
import { compile } from '../src/simulation/plc';
import type { CircuitProject } from '../src/model/types';

const idOf = (p: CircuitProject, tag: string) => Object.values(p.devices).find((d) => d.tag === tag)!.id;

describe('0.44 PLC theo mã hàng', () => {
  it('mỗi mã có đúng số ngõ vào/ra khai báo, mã chân cũ giữ nguyên, dùng chung hành vi PLC', () => {
    for (const pr of PLC_PRODUCTS) {
      const d = getDef(pr.type);
      expect(kindOf(pr.type)).toBe('plc');
      const io = plcIO({ id: 'x', type: pr.type, tag: 'P', params: {} });
      expect(io, pr.type).toEqual({ nIn: pr.nIn, nOut: pr.nOut });
      for (const id of ['L', 'N', 'IC', '1L', 'I0', 'Q0']) expect(d.pins.some((p) => p.id === id), `${pr.type}:${id}`).toBe(true);
      const ids = d.pins.map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(plcIO({ id: 'x', type: 'plc', tag: 'P', params: {} })).toEqual({ nIn: 4, nOut: 4 });
    expect(DEVICES.filter((d) => kindOf(d.type) === 'plc')).toHaveLength(13);
    expect(DEVICES.filter((d) => kindOf(d.type) === 'plcx')).toHaveLength(5);
  });
  it('địa chỉ theo hãng: Mitsubishi/Delta bát phân, Siemens, Omron, LOGO 1 gốc', () => {
    const d = (style: string) => ({ type: 'plc', params: { model: style } });
    expect(plcProgramText(d('Mitsubishi kiểu FX (X/Y)'), 'Y11 = X12')).toBe('Q9 = I10');
    expect(plcProgramText(d('Delta kiểu DVP (X/Y)'), 'Y7 = X10')).toBe('Q7 = I8');
    expect(plcProgramText(d('Siemens kiểu S7-1200 (I0.0/Q0.0)'), 'Q1.1 = I1.0')).toBe('Q9 = I8');
    expect(plcProgramText(d('Omron kiểu CP1E (0.00/100.00)'), '101.00 = 1.05')).toBe('Q8 = I17');
    expect(plcProgramText(d('Siemens kiểu LOGO! (I1/Q1)'), 'Q2 = I1 AND I8')).toBe('Q1 = I0 AND I7');
    expect(PLC_ADDR['Mitsubishi kiểu FX (X/Y)'].inputs[8]).toBe('X10');
    expect(compile(plcProgramText(d('Mitsubishi kiểu FX (X/Y)'), 'Y11 = X12 OR X17')).errors).toEqual([]);
  });
  const build = (type: string, program: string, ac: boolean, inPin: string) =>
    make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 1] },
      { key: 'P', type: type, tag: 'PLC1', params: { program }, at: [2, 0] },
      { key: 'S', type: 'pb_start', tag: 'SB1', at: [1, 0] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4, 0] },
    ], [
      ['G.L', 'P.L'], ['G.N', 'P.N'],
      ...(ac ? [['G.L', 'S.13'], ['G.N', 'P.IC']] : [['V.+', 'S.13'], ['V.-', 'P.IC']]) as [string, string][],
      ['S.14', `P.${inPin}`],
      ['G.L', 'P.1L'], ['P.Q0', 'H.X1'], ['H.X2', 'G.N'],
    ]);
  const lamp = (p: CircuitProject, press: boolean) => {
    let s = settle(p, createSim(p));
    if (press) s = settle(p, setInput(s, idOf(p, 'SB1'), true));
    const r = evaluate(p, s);
    return { on: r.status[idOf(p, 'HL1')].active, view: r.plc![idOf(p, 'PLC1')], msgs: r.messages.map((m) => m.text).join('|') };
  };
  it('FX3U-24MR: ngõ vào X12 (I10) bằng 24 V DC, chung nối 0 V = kiểu source', () => {
    const p = build('plc_fx3u24', 'Y0 = X12', false, 'I10');
    expect(lamp(p, false).on).toBe(false);
    const r = lamp(p, true);
    expect(r.on).toBe(true);
    expect(r.view.inputs).toHaveLength(14);
    expect(r.view.outputs).toHaveLength(10);
    expect(r.view.inputs[10].on).toBe(true);
    expect(r.view.common).toBe('source');
  });
  it('chung nối +24 V thì ngõ vào nối 0 V mới tác động (sink)', () => {
    const p = make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 1] },
      { key: 'P', type: 'plc_fx3u14', tag: 'PLC1', params: { program: 'Y0 = X7' }, at: [2, 0] },
      { key: 'S', type: 'pb_start', tag: 'SB1', at: [1, 0] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4, 0] },
    ], [
      ['G.L', 'P.L'], ['G.N', 'P.N'], ['V.+', 'P.IC'], ['V.-', 'S.13'], ['S.14', 'P.I7'],
      ['G.L', 'P.1L'], ['P.Q0', 'H.X1'], ['H.X2', 'G.N'],
    ]);
    const r = lamp(p, true);
    expect(r.on).toBe(true);
    expect(r.view.common).toBe('sink');
  });
  it('ngõ vào DC của FX3U không nhận 220 V AC, báo rõ lý do', () => {
    const p = build('plc_fx3u14', 'Y0 = X0', true, 'I0');
    const r = lamp(p, true);
    expect(r.on).toBe(false);
    expect(r.msgs).toMatch(/chỉ nhận DC/);
  });
  it('LOGO! 8 nhận 220 V AC và địa chỉ I1/Q1 bắt đầu từ 1', () => {
    const p = build('plc_logo8', 'Q1 = I1', true, 'I0');
    expect(lamp(p, true).on).toBe(true);
    expect(lamp(p, false).on).toBe(false);
  });
  it('PLC cũ (4 vào/4 ra, nhận cả AC lẫn DC) không đổi', () => {
    const p = build('plc', 'Q0 = I0', true, 'I0');
    expect(lamp(p, true).on).toBe(true);
    const q = build('plc', 'Q0 = I0', false, 'I0');
    expect(lamp(q, true).on).toBe(true);
  });
});

describe('0.44 mô-đun mở rộng', () => {
  const build = (program: string, host = '') =>
    make('t', [
      { key: 'G', type: 'source_ac1', tag: 'G1', at: [0, 0] },
      { key: 'V', type: 'source_dc', tag: 'V1', params: { voltage: 24 }, at: [0, 1] },
      { key: 'P', type: 'plc_fx3u24', tag: 'PLC1', params: { program }, at: [2, 0] },
      { key: 'XI', type: 'plcx_i8', tag: 'EXP1', params: host ? { host } : {}, at: [2, 2] },
      { key: 'XO', type: 'plcx_o8', tag: 'EXP2', params: host ? { host } : {}, at: [4, 2] },
      { key: 'S', type: 'pb_start', tag: 'SB1', at: [1, 0] },
      { key: 'H', type: 'lamp', tag: 'HL1', params: { voltage: 220 }, at: [4, 0] },
    ], [
      ['G.L', 'P.L'], ['G.N', 'P.N'],
      ['V.+', 'S.13'], ['S.14', 'XI.I0'], ['V.-', 'XI.IC'],
      ['G.L', 'XO.1L'], ['XO.Q0', 'H.X1'], ['H.X2', 'G.N'],
    ]);
  const run = (p: CircuitProject) => {
    let s = settle(p, createSim(p));
    const state = () => { const r = evaluate(p, s); return { lamp: r.status[idOf(p, 'HL1')].active, view: r.plc![idOf(p, 'PLC1')], st: r.status, msgs: r.messages.map((m) => m.text).join('|') }; };
    return {
      state,
      press: () => { s = settle(p, setInput(s, idOf(p, 'SB1'), true)); },
      key: (k: string, v: boolean) => { s = settle(p, setInput(s, `${idOf(p, 'PLC1')}#${k}`, v)); },
    };
  };
  it('CPU 24MR có 14 vào/10 ra; mô-đun đầu bắt đầu ở I16 / Q16 (X20 / Y20)', () => {
    const p = build('Y20 = X20');
    const r = run(p);
    expect(r.state().lamp).toBe(false);
    r.press();
    const st = r.state();
    expect(st.lamp).toBe(true);
    expect(st.view.inputs.length).toBe(24);
    expect(st.view.inputs[16].on).toBe(true);
    expect(st.view.outputs[16].on).toBe(true);
    expect(st.st[idOf(p, 'EXP1')].label).toMatch(/PLC1: I16-I23/);
    expect(st.st[idOf(p, 'EXP2')].label).toMatch(/Q16-Q23/);
  });
  it('mô-đun ra tắt khi PLC STOP, ép ngõ ra Q16 hoạt động, nhả thì về theo chương trình', () => {
    const r = run(build('Y20 = 0'));
    expect(r.state().lamp).toBe(false);
    r.key('vQ16', true); r.key('fQ16', true);
    expect(r.state().lamp).toBe(true);
    r.key('stop', true);
    expect(r.state().lamp).toBe(false);
    r.key('stop', false);
    expect(r.state().lamp).toBe(true);
    r.key('fQ16', false);
    expect(r.state().lamp).toBe(false);
  });
  it('mô-đun trỏ tới PLC không tồn tại thì báo thiếu PLC chủ', () => {
    const r = run(build('Y20 = X20', 'PLC9'));
    r.press();
    expect(r.state().lamp).toBe(false);
    expect(r.state().msgs).toMatch(/chưa có PLC chủ/);
  });
});

describe('0.44 mẫu có mô-đun mở rộng', () => {
  it('SB1 tự giữ Y20, SB2 nhả; cả HL1 (mô-đun ra) và HL2 (CPU) cùng sáng', async () => {
    const { TEMPLATES } = await import('../src/simulation/templates');
    const p = TEMPLATES.find((t) => t.id === 'plcexpand')!.build();
    let s = settle(p, createSim(p));
    const lit = () => { const r = evaluate(p, s); return [r.status[idOf(p, 'HL1')]?.active, r.status[idOf(p, 'HL2')]?.active, r.messages.filter((m) => m.tone === 'error').map((m) => m.text)]; };
    expect(lit().slice(0, 2)).toEqual([false, false]);
    s = settle(p, setInput(s, idOf(p, 'SB1'), true));
    s = settle(p, setInput(s, idOf(p, 'SB1'), false));
    expect(lit()).toEqual([true, true, []]);
    s = settle(p, setInput(s, idOf(p, 'SB2'), true));
    s = settle(p, setInput(s, idOf(p, 'SB2'), false));
    expect(lit().slice(0, 2)).toEqual([false, false]);
  });
});
