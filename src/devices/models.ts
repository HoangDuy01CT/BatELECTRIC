import type { DeviceInstance, ParamDef } from '../model/types';
import { INVT_MODEL, invtDefaults } from './invt';
import { kindOf } from './variants';

/**
 * Mẫu / thương hiệu cho Biến tần và PLC.
 *
 * Nguyên tắc tương thích: MÃ CHÂN GỐC (FWD, REV, I0, Q0...) không bao giờ đổi, nên dây đã nối và dự án
 * đã lưu vẫn đúng khi người dùng đổi mẫu. Mẫu chỉ đổi NHÃN hiển thị của chân, nhãn + giá trị mặc định
 * của thông số, và (với PLC) cách viết địa chỉ trong chương trình.
 *
 * Giới hạn trung thực: đây là mẫu "theo kiểu hãng" (cách đặt tên chân, địa chỉ, mã tham số, giá trị mặc định
 * tham khảo), KHÔNG phải bản sao đúng từng mã hàng. Luôn đối chiếu tài liệu hãng cho model thực tế.
 */
export interface ModelPreset {
  /** Tên hiển thị, cũng là giá trị lưu trong thông số `model`. */
  name: string;
  brand: string;
  note: string;
  /** Nhãn chân theo hãng, khoá là mã chân gốc. */
  pinLabels?: Record<string, string>;
  /** Nhãn thông số theo hãng (có mã tham số), khoá là khoá thông số. */
  paramLabels?: Record<string, string>;
  /** Thông số chung không dùng ở mẫu này (ẩn khỏi bảng thuộc tính). */
  hideParams?: string[];
  /** Giá trị đặt khi chọn mẫu này. */
  params: Record<string, string | number>;
}

export const GENERIC_VFD = 'Biến tần chung (BATELECTRIC)';
export const GENERIC_PLC = 'PLC chung (BATELECTRIC)';

const VFD_NOTE =
  'Nhãn chân và mã tham số theo kiểu hãng, giá trị mặc định là tham khảo (đặt 50 Hz theo lưới Việt Nam). Đối chiếu tài liệu của model thực tế trước khi dùng cho thiết kế thật.';
const PLC_NOTE =
  'Cách đặt tên chân và địa chỉ theo kiểu hãng, cấu hình mô phỏng vẫn là 4 ngõ vào / 4 ngõ ra rơ-le. Không phải đúng từng mã hàng; đối chiếu tài liệu hãng.';

export const VFD_MODELS: ModelPreset[] = [
  {
    name: GENERIC_VFD,
    brand: 'BATELECTRIC',
    note: 'Biến tần mô phỏng tổng quát: FWD / REV / COM, rơ-le lỗi R1A-R1C.',
    params: { accel: 3, decel: 3, minFreq: 1, maxFreq: 50, speed1: 10, speed2: 25 },
  },
  {
    name: 'Mitsubishi FR-D700',
    brand: 'Mitsubishi',
    note: VFD_NOTE,
    pinLabels: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', FWD: 'STF', REV: 'STR', COM: 'SD', DI3: 'RH', DI4: 'RM', R1A: 'A', R1C: 'C' },
    paramLabels: {
      accel: 'Pr.7 Thời gian tăng tốc',
      decel: 'Pr.8 Thời gian giảm tốc',
      minFreq: 'Pr.2 Tần số tối thiểu',
      maxFreq: 'Pr.1 Tần số tối đa',
      speed1: 'Pr.4 Tốc độ cấp cao RH',
      speed2: 'Pr.5 Tốc độ cấp trung RM',
    },
    params: { accel: 5, decel: 5, minFreq: 1, maxFreq: 50, speed1: 50, speed2: 30 },
  },
  {
    name: 'Delta VFD-EL',
    brand: 'Delta',
    note: VFD_NOTE,
    pinLabels: { L1: 'R/L1', L2: 'S/L2', L3: 'T/L3', U: 'U/T1', V: 'V/T2', W: 'W/T3', COM: 'DCM', DI3: 'MI3', DI4: 'MI4', R1A: 'RA', R1C: 'RC' },
    paramLabels: {
      accel: '01.09 Thời gian tăng tốc 1',
      decel: '01.10 Thời gian giảm tốc 1',
      minFreq: '01.05 Tần số ra tối thiểu',
      maxFreq: '01.00 Tần số ra tối đa',
      speed1: '05.01 Tốc độ cấp 1 (MI3)',
      speed2: '05.02 Tốc độ cấp 2 (MI4)',
    },
    params: { accel: 10, decel: 10, minFreq: 1, maxFreq: 50, speed1: 10, speed2: 20 },
  },
  {
    name: 'Schneider ATV320',
    brand: 'Schneider',
    note: VFD_NOTE,
    pinLabels: { FWD: 'LI1', REV: 'LI2', COM: '+24', DI3: 'LI3', DI4: 'LI4' },
    paramLabels: {
      accel: 'ACC Thời gian tăng tốc',
      decel: 'DEC Thời gian giảm tốc',
      minFreq: 'LSP Tần số thấp',
      maxFreq: 'HSP Tần số cao',
      speed1: 'SP2 Tốc độ đặt trước 2 (LI3)',
      speed2: 'SP3 Tốc độ đặt trước 3 (LI4)',
    },
    params: { accel: 3, decel: 3, minFreq: 1, maxFreq: 50, speed1: 10, speed2: 15 },
  },
  {
    name: 'Siemens SINAMICS V20',
    brand: 'Siemens',
    note: VFD_NOTE,
    pinLabels: { FWD: 'DI1', REV: 'DI2', COM: 'COM', DI3: 'DI3', DI4: 'DI4', R1A: 'DO1 NO', R1C: 'DO1 C' },
    paramLabels: {
      accel: 'P1120 Thời gian tăng tốc',
      decel: 'P1121 Thời gian giảm tốc',
      minFreq: 'P1080 Tần số tối thiểu',
      maxFreq: 'P1082 Tần số tối đa',
      speed1: 'P1001 Tần số cố định 1 (DI3)',
      speed2: 'P1002 Tần số cố định 2 (DI4)',
    },
    params: { accel: 10, decel: 10, minFreq: 1, maxFreq: 50, speed1: 10, speed2: 15 },
  },
  {
    name: 'ABB ACS355',
    brand: 'ABB',
    note: VFD_NOTE,
    pinLabels: { U: 'T1/U', V: 'T2/V', W: 'T3/W', FWD: 'DI1', REV: 'DI2', COM: 'DCOM', DI3: 'DI3', DI4: 'DI4', R1A: 'RO1A', R1C: 'RO1C' },
    paramLabels: {
      accel: '2202 Thời gian tăng tốc 1',
      decel: '2203 Thời gian giảm tốc 1',
      minFreq: '2007 Tần số tối thiểu',
      maxFreq: '2008 Tần số tối đa',
      speed1: '1202 Tốc độ cố định 1 (DI3, đặt theo Hz)',
      speed2: '1203 Tốc độ cố định 2 (DI4, đặt theo Hz)',
    },
    params: { accel: 5, decel: 5, minFreq: 1, maxFreq: 50, speed1: 10, speed2: 25 },
  },
  {
    name: 'LS iG5A',
    brand: 'LS',
    note: VFD_NOTE,
    pinLabels: { L1: 'R', L2: 'S', L3: 'T', FWD: 'FX', REV: 'RX', COM: 'CM', DI3: 'P1', DI4: 'P2', R1A: '30A', R1C: '30C' },
    paramLabels: {
      accel: 'ACC Thời gian tăng tốc',
      decel: 'dEC Thời gian giảm tốc',
      minFreq: 'F23 Tần số khởi động',
      maxFreq: 'F21 Tần số tối đa',
      speed1: 'St1 Tần số đa cấp 1 (P1)',
      speed2: 'St2 Tần số đa cấp 2 (P2)',
    },
    params: { accel: 5, decel: 10, minFreq: 1, maxFreq: 50, speed1: 10, speed2: 20 },
  },
  {
    name: INVT_MODEL,
    brand: 'INVT',
    note:
      'Có bàn phím vận hành và mã chức năng P00.xx, P01.xx, P02.xx, P05.xx, P06.xx, P10.xx như Goodrive: sửa mã trên bàn phím sẽ đổi cách chạy. Mặc định xuất xưởng: lệnh chạy bằng bàn phím (P00.01 = 0) - muốn chạy bằng S1/S2 đặt P00.01 = 1. Mã theo trí nhớ về dòng Goodrive, đối chiếu tài liệu hãng.',
    pinLabels: { L1: 'R', L2: 'S', L3: 'T', FWD: 'S1', REV: 'S2', COM: 'COM', DI3: 'S3', DI4: 'S4', R1A: 'RO1A', R1C: 'RO1C' },
    hideParams: ['frequency', 'accel', 'decel', 'minFreq', 'maxFreq', 'speed1', 'speed2'],
    params: { ...invtDefaults() },
  },
];

/** Địa chỉ PLC theo hãng: tên cho I0-I3, Q0-Q3, M0-M7. */
export interface PlcAddr {
  inputs: string[];
  outputs: string[];
  memory: string[];
}

const seq = (f: (n: number) => string, n: number) => Array.from({ length: n }, (_, i) => f(i));

const pad2 = (n: number) => String(n).padStart(2, '0');
const hex = (n: number) => n.toString(16).toUpperCase();
const mem = (f: (n: number) => string) => seq(f, 32);

/** Tên địa chỉ theo kiểu hãng cho tối đa 32 ngõ vào / 32 ngõ ra (số ngõ thật tuỳ mã hàng). */
const addrOf = (inp: (i: number) => string, out: (i: number) => string, m: (i: number) => string): PlcAddr => ({
  inputs: seq(inp, 32), outputs: seq(out, 32), memory: mem(m),
});

export const LOGO_STYLE = 'Siemens kiểu LOGO! (I1/Q1)';
export const ZELIO_STYLE = 'Schneider kiểu Zelio (I1/Q1)';

export const PLC_ADDR: Record<string, PlcAddr> = {
  [GENERIC_PLC]: addrOf((i) => `I${i}`, (i) => `Q${i}`, (i) => `M${i}`),
  // Mitsubishi và Delta đánh số NGÕ theo hệ bát phân: X0-X7, X10-X17 (không có X8, X9).
  'Mitsubishi kiểu FX (X/Y)': addrOf((i) => `X${i.toString(8)}`, (i) => `Y${i.toString(8)}`, (i) => `M${i}`),
  'Siemens kiểu S7-1200 (I0.0/Q0.0)': addrOf((i) => `I${Math.floor(i / 8)}.${i % 8}`, (i) => `Q${Math.floor(i / 8)}.${i % 8}`, (i) => `M${Math.floor(i / 8)}.${i % 8}`),
  'Omron kiểu CP1E (0.00/100.00)': addrOf((i) => `${Math.floor(i / 12)}.${pad2(i % 12)}`, (i) => `${100 + Math.floor(i / 8)}.${pad2(i % 8)}`, (i) => `W${Math.floor(i / 8)}.${pad2(i % 8)}`),
  'Delta kiểu DVP (X/Y)': addrOf((i) => `X${i.toString(8)}`, (i) => `Y${i.toString(8)}`, (i) => `M${i}`),
  'Schneider kiểu M221 (%I/%Q)': addrOf((i) => `%I0.${i}`, (i) => `%Q0.${i}`, (i) => `%M${i}`),
  'LS kiểu XBC (P00/P40)': addrOf((i) => `P${Math.floor(i / 16)}${hex(i % 16)}`, (i) => `P${4 + Math.floor(i / 16)}${hex(i % 16)}`, (i) => `M${i}`),
  [LOGO_STYLE]: addrOf((i) => `I${i + 1}`, (i) => `Q${i + 1}`, (i) => `M${i + 1}`),
  [ZELIO_STYLE]: addrOf((i) => `I${i + 1}`, (i) => `Q${i + 1}`, (i) => `M${i + 1}`),
};

const plcPins = (a: PlcAddr, com: string, outCom: string, power: [string, string]): Record<string, string> => {
  const r: Record<string, string> = { L: power[0], N: power[1], IC: com, '1L': outCom };
  // Nhãn chỉ cho các chân có thật ở mã lớn nhất (24 ngõ vào, 16 ngõ ra).
  a.inputs.slice(0, 24).forEach((n, i) => (r[`I${i}`] = n));
  a.outputs.slice(0, 16).forEach((n, i) => (r[`Q${i}`] = n));
  return r;
};

const plcParams = (a: PlcAddr, supply: string, nIn = 4, nOut = 4, outKind = 'RƠ LE') => ({
  supply,
  ioIn: `${a.inputs[0]} - ${a.inputs[nIn - 1]}`,
  ioOut: `${a.outputs[0]} - ${a.outputs[nOut - 1]} (${outKind})`,
});

export const PLC_MODELS: ModelPreset[] = [
  {
    name: GENERIC_PLC,
    brand: 'BATELECTRIC',
    note: 'PLC mô phỏng tổng quát: I0-I3, Q0-Q3 (rơ-le), nhớ M0-M31, định thời T1-T8, bộ đếm C1-C8, thanh ghi D0-D31.',
    params: plcParams(PLC_ADDR[GENERIC_PLC], '220 V AC'),
  },
  {
    name: 'Mitsubishi kiểu FX (X/Y)',
    brand: 'Mitsubishi',
    note: PLC_NOTE,
    pinLabels: plcPins(PLC_ADDR['Mitsubishi kiểu FX (X/Y)'], 'COM', 'COM1', ['L', 'N']),
    params: plcParams(PLC_ADDR['Mitsubishi kiểu FX (X/Y)'], '220 V AC'),
  },
  {
    name: 'Siemens kiểu S7-1200 (I0.0/Q0.0)',
    brand: 'Siemens',
    note: PLC_NOTE,
    pinLabels: plcPins(PLC_ADDR['Siemens kiểu S7-1200 (I0.0/Q0.0)'], '1M', '1L', ['L1', 'N']),
    params: plcParams(PLC_ADDR['Siemens kiểu S7-1200 (I0.0/Q0.0)'], '220 V AC'),
  },
  {
    name: 'Omron kiểu CP1E (0.00/100.00)',
    brand: 'Omron',
    note: PLC_NOTE,
    pinLabels: plcPins(PLC_ADDR['Omron kiểu CP1E (0.00/100.00)'], 'COM', 'COM1', ['L1', 'L2/N']),
    params: plcParams(PLC_ADDR['Omron kiểu CP1E (0.00/100.00)'], '220 V AC'),
  },
  {
    name: 'Delta kiểu DVP (X/Y)',
    brand: 'Delta',
    note: PLC_NOTE,
    pinLabels: plcPins(PLC_ADDR['Delta kiểu DVP (X/Y)'], 'S/S', 'C0', ['24V', '0V']),
    params: plcParams(PLC_ADDR['Delta kiểu DVP (X/Y)'], '24 V DC'),
  },
  {
    name: 'Schneider kiểu M221 (%I/%Q)',
    brand: 'Schneider',
    note: PLC_NOTE,
    pinLabels: plcPins(PLC_ADDR['Schneider kiểu M221 (%I/%Q)'], 'COM0', 'COM0', ['+24V', '0V']),
    params: plcParams(PLC_ADDR['Schneider kiểu M221 (%I/%Q)'], '24 V DC'),
  },
  {
    name: 'LS kiểu XBC (P00/P40)',
    brand: 'LS',
    note: PLC_NOTE,
    pinLabels: plcPins(PLC_ADDR['LS kiểu XBC (P00/P40)'], 'COM', 'COM', ['L', 'N']),
    params: plcParams(PLC_ADDR['LS kiểu XBC (P00/P40)'], '220 V AC'),
  },
  {
    name: LOGO_STYLE,
    brand: 'Siemens',
    note: PLC_NOTE + ' Kiểu LOGO! đánh số từ 1 (I1, Q1): ở kiểu này I1 là ngõ vào thứ nhất, KHÔNG viết địa chỉ chung I0/Q0 trong cùng chương trình.',
    pinLabels: plcPins(PLC_ADDR[LOGO_STYLE], 'N', 'Q', ['L1', 'N']),
    params: plcParams(PLC_ADDR[LOGO_STYLE], '220 V AC'),
  },
  {
    name: ZELIO_STYLE,
    brand: 'Schneider',
    note: PLC_NOTE + ' Kiểu Zelio đánh số từ 1 (I1, Q1): ở kiểu này I1 là ngõ vào thứ nhất, KHÔNG viết địa chỉ chung I0/Q0 trong cùng chương trình.',
    pinLabels: plcPins(PLC_ADDR[ZELIO_STYLE], 'COM', 'COM', ['+24V', '0V']),
    params: plcParams(PLC_ADDR[ZELIO_STYLE], '24 V DC'),
  },
];

export const MODEL_PARAM = 'model';
export const modelNames = (list: ModelPreset[]) => list.map((m) => m.name);

const REGISTRY: Record<string, ModelPreset[]> = { vfd: VFD_MODELS, plc: PLC_MODELS };

export const hasModels = (type: string) => kindOf(type) in REGISTRY;

export function presetOf(d: { type: string; params: Record<string, string | number> }): ModelPreset | undefined {
  const list = REGISTRY[kindOf(d.type)];
  if (!list) return undefined;
  const name = String(d.params[MODEL_PARAM] ?? '');
  return list.find((m) => m.name === name);
}

/** Thông số đặt thêm khi chọn một mẫu (rỗng nếu không phải thiết bị có mẫu). */
export function presetParams(type: string, name: string): Record<string, string | number> {
  const m = REGISTRY[kindOf(type)]?.find((x) => x.name === name);
  return m ? { ...m.params } : {};
}

/** Nhãn chân hiển thị: nhãn theo hãng nếu có, ngược lại nhãn gốc của thiết bị. */
export function pinLabelOf(d: Pick<DeviceInstance, 'type' | 'params'>, pinId: string, base: string): string {
  return presetOf(d)?.pinLabels?.[pinId] ?? base;
}

export const paramHidden = (d: Pick<DeviceInstance, 'type' | 'params'>, key: string): boolean =>
  !!presetOf(d)?.hideParams?.includes(key);

export function paramLabelOf(d: Pick<DeviceInstance, 'type' | 'params'>, def: ParamDef): string {
  return presetOf(d)?.paramLabels?.[def.key] ?? def.label;
}

/** Gọi tên chân trong thông báo: "FWD" hoặc "FWD (STF)" khi mẫu đặt tên khác. */
export function pinName(d: Pick<DeviceInstance, 'type' | 'params'>, pinId: string): string {
  const l = presetOf(d)?.pinLabels?.[pinId];
  return l && l !== pinId ? `${pinId} (${l})` : pinId;
}

/**
 * Đổi địa chỉ theo hãng trong chương trình PLC về địa chỉ gốc (I0, Q0, M0) trước khi biên dịch.
 * Địa chỉ gốc vẫn dùng được ở mọi mẫu.
 */
export function plcProgramText(d: Pick<DeviceInstance, 'type' | 'params'>, src: string): string {
  const addr = PLC_ADDR[String(d.params[MODEL_PARAM] ?? '')];
  if (!addr || String(d.params[MODEL_PARAM]) === GENERIC_PLC) return src;
  const map = new Map<string, string>();
  addr.inputs.forEach((n, i) => map.set(n.toUpperCase(), `I${i}`));
  addr.outputs.forEach((n, i) => map.set(n.toUpperCase(), `Q${i}`));
  addr.memory.forEach((n, i) => map.set(n.toUpperCase(), `M${i}`));
  const names = [...map.keys()].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.%]/g, '\\$&'));
  const re = new RegExp(`(?<![A-Za-z0-9_.%])(${names.join('|')})(?![A-Za-z0-9_.])`, 'gi');
  return src.replace(re, (m) => map.get(m.toUpperCase()) ?? m);
}
