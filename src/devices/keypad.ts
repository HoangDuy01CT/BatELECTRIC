import { INVT_BY_CODE, INVT_CODES, INVT_GROUPS, clampInvt, invtFmt } from './invt';

/**
 * Bàn phím vận hành kiểu INVT Goodrive: PRG/ESC, DATA/ENT, ▲, ▼, SHIFT, RUN, STOP/RST.
 * Phần này chỉ là máy trạng thái thuần (không dính giao diện) để kiểm thử.
 *
 *  - Màn hình thường: hiện tần số/điện áp/dòng...; SHIFT đổi đại lượng; ▲▼ chỉnh tần số đặt (khi P00.06 = 0).
 *  - PRG: vào menu nhóm (P00, P01...) -> DATA/ENT vào mã (P00.01...) -> DATA/ENT vào sửa giá trị.
 *  - Sửa giá trị: ▲▼ đổi theo chữ số đang chọn, SHIFT dời chữ số, DATA/ENT lưu, PRG/ESC huỷ.
 */
export type KeyName = 'PRG' | 'ENT' | 'UP' | 'DOWN' | 'SHIFT' | 'RUN' | 'STOP';
export type KeypadMode = 'monitor' | 'group' | 'code' | 'value';

export interface KeypadState {
  mode: KeypadMode;
  group: number;
  /** Chỉ số mã trong nhóm. */
  code: number;
  draft: number;
  /** Chữ số đang sửa: 0 = hàng nhỏ nhất. */
  digit: number;
  monitor: number;
}

export const MONITOR_ITEMS = ['Tần số đặt', 'Tần số ra', 'Điện áp ra', 'Dòng ra', 'Tốc độ'] as const;

export const initialKeypad = (): KeypadState => ({ mode: 'monitor', group: 0, code: 0, draft: 0, digit: 0, monitor: 0 });

export const codesOfGroup = (g: number): string[] => INVT_CODES.filter((c) => c.startsWith(INVT_GROUPS[g]));
export const currentCode = (s: KeypadState): string => codesOfGroup(s.group)[s.code] ?? INVT_CODES[0];

export interface KeypadCtx {
  /** Giá trị hiện tại của mã chức năng. */
  value: (code: string) => number;
  /** Giá trị đo trực tiếp của mã chỉ đọc (P17.xx). */
  live?: (code: string) => number | null;
}

export type KeypadEffect =
  | { kind: 'set'; code: string; value: number }
  | { kind: 'run'; on: boolean }
  | { kind: 'restore' };

const digitsOf = (code: string): number => {
  const p = INVT_BY_CODE[code];
  return p ? String(Math.trunc(p.max)).length + p.dec : 1;
};

const wrap = (i: number, n: number) => ((i % n) + n) % n;

export function press(s: KeypadState, key: KeyName, ctx: KeypadCtx): { state: KeypadState; effects: KeypadEffect[] } {
  const none = { state: s, effects: [] as KeypadEffect[] };
  if (key === 'RUN') return { state: s, effects: [{ kind: 'run', on: true }] };
  if (key === 'STOP') return { state: s, effects: [{ kind: 'run', on: false }] };

  switch (s.mode) {
    case 'monitor': {
      if (key === 'PRG') return { state: { ...s, mode: 'group' }, effects: [] };
      if (key === 'SHIFT') return { state: { ...s, monitor: (s.monitor + 1) % MONITOR_ITEMS.length }, effects: [] };
      if (key === 'UP' || key === 'DOWN') {
        // Chỉ chỉnh được tần số đặt khi nguồn tần số là bàn phím.
        if (ctx.value('P00.06') !== 0) return none;
        const max = ctx.value('P00.03');
        const v = clampInvt('P00.10', Math.min(max, Math.max(0, ctx.value('P00.10') + (key === 'UP' ? 0.5 : -0.5))));
        return { state: s, effects: [{ kind: 'set', code: 'P00.10', value: v }] };
      }
      return none;
    }
    case 'group': {
      if (key === 'PRG') return { state: { ...s, mode: 'monitor' }, effects: [] };
      if (key === 'UP') return { state: { ...s, group: wrap(s.group + 1, INVT_GROUPS.length), code: 0 }, effects: [] };
      if (key === 'DOWN') return { state: { ...s, group: wrap(s.group - 1, INVT_GROUPS.length), code: 0 }, effects: [] };
      if (key === 'ENT') return { state: { ...s, mode: 'code', code: 0 }, effects: [] };
      return none;
    }
    case 'code': {
      const list = codesOfGroup(s.group);
      if (key === 'PRG') return { state: { ...s, mode: 'group' }, effects: [] };
      if (key === 'UP') return { state: { ...s, code: wrap(s.code + 1, list.length) }, effects: [] };
      if (key === 'DOWN') return { state: { ...s, code: wrap(s.code - 1, list.length) }, effects: [] };
      if (key === 'ENT') {
        const code = list[s.code];
        return { state: { ...s, mode: 'value', draft: INVT_BY_CODE[code]?.ro ? 0 : ctx.value(code), digit: 0 }, effects: [] };
      }
      return none;
    }
    default: {
      const list = codesOfGroup(s.group);
      const code = list[s.code];
      const p = INVT_BY_CODE[code];
      if (key === 'PRG') return { state: { ...s, mode: 'code' }, effects: [] };
      if (p.ro) return key === 'ENT' ? { state: { ...s, mode: 'code' }, effects: [] } : none;
      if (key === 'SHIFT') return { state: { ...s, digit: (s.digit + 1) % digitsOf(code) }, effects: [] };
      if (key === 'UP' || key === 'DOWN') {
        const step = 10 ** (s.digit - p.dec);
        const v = clampInvt(code, s.draft + (key === 'UP' ? step : -step));
        return { state: { ...s, draft: v }, effects: [] };
      }
      if (key === 'ENT') {
        const effects: KeypadEffect[] =
          code === 'P00.18' ? (s.draft === 1 ? [{ kind: 'restore' }] : []) : [{ kind: 'set', code, value: s.draft }];
        return { state: { ...s, mode: 'code', code: wrap(s.code + 1, list.length) }, effects };
      }
      return none;
    }
  }
}

export interface Monitor {
  /** Tần số đặt, tần số ra (Hz), điện áp ra (V), dòng ra (A, null nếu chưa tính được), tốc độ (vg/ph). */
  setFreq: number;
  outFreq: number;
  outVolts: number;
  outAmps: number | null;
  rpm: number;
}

export interface KeypadView {
  text: string;
  unit: 'Hz' | 'A' | 'V' | 'rpm' | '';
  flashing: boolean;
  /** Dòng phụ: tên mã / đại lượng. */
  hint: string;
}

export function view(s: KeypadState, ctx: KeypadCtx, m: Monitor, running: boolean): KeypadView {
  switch (s.mode) {
    case 'group':
      return { text: INVT_GROUPS[s.group], unit: '', flashing: false, hint: 'Chọn nhóm (▲▼), DATA/ENT để vào' };
    case 'code': {
      const code = codesOfGroup(s.group)[s.code];
      const p = INVT_BY_CODE[code];
      const val = p.ro ? (ctx.live?.(code) ?? null) : ctx.value(code);
      return { text: code, unit: '', flashing: false, hint: `${p.name} = ${val === null ? '----' : invtFmt(code, val)}${p.unit ? ' ' + p.unit : ''}${p.ro ? ' (chỉ đọc)' : ''}` };
    }
    case 'value': {
      const code = codesOfGroup(s.group)[s.code];
      const p = INVT_BY_CODE[code];
      const opt = p.options?.[s.draft];
      return {
        text: p.ro ? ((v) => (v === null || v === undefined ? '----' : invtFmt(code, v)))(ctx.live?.(code)) : invtFmt(code, s.draft),
        unit: '',
        flashing: !p.ro,
        hint: `${code} ${p.name}${opt ? ': ' + opt : ''}${p.unit ? ' (' + p.unit + ')' : ''}`,
      };
    }
    default: {
      const i = s.monitor;
      const text =
        i === 0 ? m.setFreq.toFixed(2) : i === 1 ? m.outFreq.toFixed(2) : i === 2 ? m.outVolts.toFixed(0) : i === 3 ? (m.outAmps === null ? '----' : m.outAmps.toFixed(1)) : m.rpm.toFixed(0);
      const unit = i <= 1 ? 'Hz' : i === 2 ? 'V' : i === 3 ? 'A' : 'rpm';
      return { text, unit, flashing: i === 0 && !running, hint: MONITOR_ITEMS[i] };
    }
  }
}
