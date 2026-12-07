/**
 * Bảng mã chức năng kiểu INVT Goodrive (P00.xx ...) cho biến tần mẫu "INVT Goodrive GD20".
 *
 * Chỉ liệt kê các mã MÔ PHỎNG CÓ DÙNG. Mã và ý nghĩa theo trí nhớ về dòng Goodrive, chưa đối chiếu
 * catalogue từng đời máy; một số giá trị mặc định là mặc định của bộ mô phỏng (ghi rõ ở `simDefault`)
 * chứ không phải mặc định xuất xưởng. Luôn đối chiếu tài liệu hãng cho thiết kế thật.
 */
import { MANUAL } from './invtManual';

export interface InvtParam {
  code: string;
  name: string;
  def: number;
  min: number;
  max: number;
  /** Số chữ số thập phân khi hiển thị. */
  dec: number;
  unit?: string;
  /** Ý nghĩa từng giá trị (với mã chọn chế độ). */
  options?: Record<number, string>;
  /** Mô phỏng chưa hỗ trợ các giá trị này (vẫn nhập được, có cảnh báo khi chạy). */
  unsupported?: number[];
  /** Mặc định của bộ mô phỏng khác mặc định xuất xưởng. */
  simDefault?: string;
  /** Chỉ lưu giá trị (nhập/sửa/khôi phục được) nhưng bộ mô phỏng chưa dùng để tính. */
  store?: boolean;
  /** Mã chỉ đọc: hiển thị giá trị đo trực tiếp (nhóm P17), không lưu vào dự án. */
  ro?: boolean;
  /** Ghi chú ngắn về cách mô phỏng dùng mã này. */
  note?: string;
  /** Mô tả gốc trích từ tài liệu GD20. */
  desc?: string;
  /** Giá trị mặc định xuất xưởng ghi trong tài liệu (khi khác giá trị bộ mô phỏng). */
  fdef?: string;
}

export const INVT_MODEL = 'INVT Goodrive GD20';

/** Chức năng đầu cuối vào mà bộ mô phỏng có xử lý (số theo tài liệu GD20). */
const P05_REAL = [0, 1, 2, 4, 5, 6, 7, 8, 9, 16, 17, 21];
const P05_NOTE: Record<number, string> = {
  7: 'Reset lỗi (lỗi mô phỏng không chốt nên không có tác dụng)',
  8: 'Dừng hoạt động tạm thời (giữ lệnh, tần số về 0)',
  21: 'Thời gian ACC/DEC 1 (đóng = dùng bộ 2 P08.00/P08.01)',
};
const RO1_REAL = [0, 1, 2, 3, 4, 5, 12];

/** Phần mô phỏng thật: ghi đè lên dữ liệu trích từ tài liệu (mã nào không có ở đây thì chỉ lưu giá trị). */
const REAL: Record<string, Partial<InvtParam>> = {
  'P00.00': { def: 2, simDefault: 'Mô phỏng chỉ chạy V/f (SVPWM = 2); xuất xưởng là 1 (SVC1)', unsupported: [0, 1] },
  'P00.01': { unsupported: [2] },
  'P00.03': {}, 'P00.04': {}, 'P00.05': {},
  'P00.06': { unsupported: [1, 2, 3, 4, 5, 7, 8, 9, 10, 11] },
  'P00.10': {}, 'P00.11': {}, 'P00.12': {}, 'P00.13': {}, 'P00.18': {},
  'P01.00': { unsupported: [1, 2] },
  'P01.08': {},
  'P02.02': {}, 'P02.03': {}, 'P02.04': { note: 'Dùng tính điện áp ra theo đường cong V/f (P04).' },
  'P04.00': { unsupported: [], note: '0 = tuyến tính; 1 = đặc tuyến giảm mô-men (mô phỏng theo bình phương tần số).' },
  'P04.01': { note: 'Máy thật: 0.0 = tự động. Mô phỏng: 0.0 = không tăng áp.' },
  'P04.02': {},
  'P05.13': { unsupported: [2, 3] },
  'P06.03': { unsupported: Array.from({ length: 27 }, (_, k) => k).filter((k) => !RO1_REAL.includes(k)) },
  'P08.00': { note: 'Chọn bằng đầu cuối chức năng 21. Mô phỏng chỉ dùng dốc khi P00.11 hoặc P00.12 > 0.' },
  'P08.01': {},
  'P08.06': { note: 'Dùng với đầu cuối chức năng 4/5. Dốc chạy nhích (P08.07/08) chỉ áp dụng khi P00.11 hoặc P00.12 > 0.' },
  'P08.07': {}, 'P08.08': {},
  'P10.02': { simDefault: 'Mô phỏng đặt 20 % (xuất xưởng 0 %)', def: 20 },
  'P10.04': { simDefault: 'Mô phỏng đặt 40 % (xuất xưởng 0 %)', def: 40 },
  'P10.06': { simDefault: 'Mô phỏng đặt 60 % (xuất xưởng 0 %)', def: 60 },
  'P10.08': { simDefault: 'Mô phỏng đặt 80 % (xuất xưởng 0 %)', def: 80 },
};
const S_DEF = [1, 2, 16, 17];
S_DEF.forEach((v, i) => {
  REAL[`P05.0${i + 1}`] = {
    def: v,
    fdef: ['1', '4', '7', '0'][i],
    unsupported: Array.from({ length: 64 }, (_, k) => k).filter((k) => !P05_REAL.includes(k)),
    simDefault: 'Mô phỏng đặt S1 thuận, S2 ngược, S3-S4 đa cấp để mạch mẫu chạy được',
  };
});
const DEC: Record<string, number> = {
  'P00.11': 1, 'P00.12': 1, 'P00.14': 1, 'P02.01': 1, 'P02.05': 1,
  'P08.00': 1, 'P08.01': 1, 'P08.02': 1, 'P08.03': 1, 'P08.04': 1, 'P08.05': 1, 'P08.07': 1, 'P08.08': 1,
  'P17.00': 2, 'P17.01': 2, 'P17.02': 2, 'P17.04': 1, 'P17.08': 2,
};
const LIVE = new Set(['P17.00', 'P17.01', 'P17.02', 'P17.03', 'P17.04', 'P17.05', 'P17.08', 'P17.11']);

export const INVT_PARAMS: InvtParam[] = MANUAL.map((m): InvtParam => {
  const real = REAL[m.code];
  const o = m.options ? { ...m.options } : undefined;
  if (o && m.code.startsWith('P05.0')) for (const k of Object.keys(P05_NOTE)) if (+k in o) o[+k] = P05_NOTE[+k];
  const base: InvtParam = { ...m, options: o, store: !m.ro && !real, note: undefined, dec: DEC[m.code] ?? m.dec };
  if (m.ro) {
    base.store = false;
    base.ro = true;
    base.note = LIVE.has(m.code) ? 'Giá trị đo trực tiếp khi mô phỏng chạy; không lưu.' : 'Chỉ đọc; mô phỏng chưa có giá trị cho mã này.';
  }
  return real ? { ...base, ...real, store: false } : base;
});

export const INVT_BY_CODE: Record<string, InvtParam> = Object.fromEntries(INVT_PARAMS.map((p) => [p.code, p]));
export const INVT_CODES = INVT_PARAMS.map((p) => p.code);
export const INVT_GROUPS = [...new Set(INVT_CODES.map((c) => c.slice(0, 3)))];

export const invtDefaults = (): Record<string, number> => Object.fromEntries(INVT_PARAMS.filter((p) => !p.ro).map((p) => [p.code, p.def]));

type HasParams = { params: Record<string, string | number> };

export const isInvt = (d: HasParams): boolean => d.params.model === INVT_MODEL;

export function invtVal(d: HasParams, code: string): number {
  const p = INVT_BY_CODE[code];
  const v = Number(d.params[code]);
  return Number.isFinite(v) && d.params[code] !== '' ? v : (p?.def ?? 0);
}

export function clampInvt(code: string, v: number): number {
  const p = INVT_BY_CODE[code];
  if (!p) return v;
  const r = Math.round(v * 10 ** p.dec) / 10 ** p.dec;
  return Math.min(p.max, Math.max(p.min, r));
}

/** Chuỗi hiển thị giá trị mã chức năng như trên màn hình bàn phím. */
export function invtFmt(code: string, v: number): string {
  const p = INVT_BY_CODE[code];
  return p ? v.toFixed(p.dec) : String(v);
}

export interface InvtLiveIn {
  setFreq: number;
  outFreq: number;
  outAmps: number | null;
  powered: boolean;
  single: boolean;
}

/** Điện áp ra (V) theo đường cong V/f P04.00, tăng mô-men P04.01-02, điện áp/tần số định mức P02.04/P02.02. */
export function invtVolts(d: HasParams, f: number, single = false): number {
  if (f <= 0) return 0;
  const base = Math.max(1, invtVal(d, 'P02.02'));
  const vr = single ? Math.min(220, invtVal(d, 'P02.04')) : invtVal(d, 'P02.04');
  const ratio = Math.min(1, f / base);
  const curve = invtVal(d, 'P04.00');
  const pow = curve === 1 ? 2 : 1;
  let v = vr * ratio ** pow;
  const cut = (invtVal(d, 'P04.02') / 100) * base;
  const boost = invtVal(d, 'P04.01');
  if (boost > 0 && cut > 0 && f < cut) v += ((vr * boost) / 100) * (1 - f / cut);
  return Math.min(vr, v);
}

/** Giá trị đo trực tiếp của nhóm P17. */
export function invtLive(d: HasParams, code: string, m: InvtLiveIn): number | null {
  const rated = Math.max(1, invtVal(d, 'P02.02'));
  const volts = invtVolts(d, m.outFreq, m.single);
  switch (code) {
    case 'P17.00': return m.setFreq;
    case 'P17.01':
    case 'P17.02': return m.outFreq;
    case 'P17.03': return volts;
    case 'P17.04': return m.outAmps ?? 0;
    case 'P17.05': return m.outFreq > 0 ? (invtVal(d, 'P02.03') * m.outFreq) / rated : 0;
    case 'P17.08': return m.outAmps ? (Math.sqrt(3) * volts * m.outAmps * 0.8) / 1000 : 0;
    case 'P17.11': return m.powered ? (m.single ? 311 : 537) : 0;
    default: return null;
  }
}

/** Mã chỉ lưu mà người dùng đã đổi khỏi mặc định (bộ mô phỏng chưa dùng). */
export function invtStoredChanged(d: HasParams): string[] {
  return INVT_PARAMS.filter((q) => q.store && !q.ro && invtVal(d, q.code) !== q.def).map((q) => q.code);
}
