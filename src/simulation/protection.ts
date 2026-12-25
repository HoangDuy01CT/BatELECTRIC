import type { DeviceInstance } from '../model/types';
import { breakerTripTime } from './current';

/**
 * Đặc tính bảo vệ gần thực tế cho nhóm đóng cắt và bảo vệ. Các đường cong là xấp xỉ theo điểm điển hình của
 * IEC 60898-1 / 60947-2 / 60269-1, không phải đường cong của một hãng cụ thể.
 */

const numOf = (v: string | number | undefined, fb: number) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : fb;
};

/** Nội suy log-log trong bảng [bội số, thời gian s]; dưới điểm đầu: không tác động (Infinity); trên điểm cuối: giữ giá trị cuối. */
export function interpTime(table: [number, number][], x: number): number {
  if (x < table[0][0]) return Infinity;
  for (let i = 1; i < table.length; i++) {
    const [x1, t1] = table[i - 1];
    const [x2, t2] = table[i];
    if (x <= x2) {
      const f = (Math.log(x) - Math.log(x1)) / (Math.log(x2) - Math.log(x1));
      return Math.exp(Math.log(t1) + f * (Math.log(t2) - Math.log(t1)));
    }
  }
  return table[table.length - 1][1];
}

/* ---------------------------- Cầu chì ---------------------------- */

export const FUSE_CLASSES = ['gG (đa năng)', 'aM (bảo vệ động cơ)', 'gR / aR (tác động nhanh)'] as const;
const FUSE_TABLES: Record<string, [number, number][]> = {
  g: [[1.3, 7200], [1.6, 3600], [2, 600], [3, 80], [5, 5], [10, 0.1], [20, 0.01]],
  a: [[4, 7200], [5, 100], [6.3, 10], [10, 0.5], [20, 0.01]],
  r: [[1.3, 7200], [1.6, 1800], [2, 60], [5, 0.5], [10, 0.02], [20, 0.005]],
};
export const fuseClassKey = (d: DeviceInstance): 'g' | 'a' | 'r' => {
  const c = String(d.params.class ?? 'gG');
  return c.startsWith('aM') ? 'a' : c.startsWith('gR') ? 'r' : 'g';
};
/** Thời gian dây chảy đứt (s) tại bội số x = I / In; Infinity nếu không đứt. */
export const fuseMeltTime = (d: DeviceInstance, x: number): number => interpTime(FUSE_TABLES[fuseClassKey(d)], x);
/** Bội số dòng mà cầu chì coi là ngắn mạch (đứt gần như tức thời). */
export const fuseInstantMult = (d: DeviceInstance): number => (fuseClassKey(d) === 'a' ? 20 : 10);

/* ---------------------------- Áp tô mát: vùng từ, nhiệt độ, Icu ---------------------------- */

/** Dải cắt từ theo IEC 60898: dưới `lo` × In không được nhảy từ; từ `hi` × In phải nhảy tức thời. */
export const MAGNETIC_BAND: Record<string, [number, number]> = { B: [3, 5], C: [5, 10], D: [10, 20] };

/** Hệ số hiệu chỉnh dòng định mức theo nhiệt độ môi trường (xấp xỉ 0,5 %/°C so với nhiệt độ chuẩn). */
export function ambientFactor(d: DeviceInstance, kind: string): number {
  const ref = kind === 'mccb' || kind === 'acb' ? 40 : 30;
  const t = numOf(d.params.ambient, ref);
  return Math.min(1.25, Math.max(0.6, 1 - 0.005 * (t - ref)));
}

/** Khả năng cắt ngắn mạch (A). */
export function icuAmps(d: DeviceInstance, kind: string): number {
  const dflt = { mcb: 6, rcbo: 6, rcd: 10, mccb: 25, acb: 50, mpcb: 50 }[kind] ?? 6;
  return Math.max(0.1, numOf(d.params.icu, dflt)) * 1000;
}

/* ---------------------------- Bộ chỉnh điện tử LSI (MCCB / ACB) ---------------------------- */

export const isLsi = (d: DeviceInstance) => String(d.params.unit ?? '').startsWith('Điện tử');
export interface Lsi { ir: number; tr: number; isd: number; tsd: number; ii: number }
export function lsiOf(d: DeviceInstance, In: number): Lsi {
  return {
    ir: In * Math.min(1, Math.max(0.4, numOf(d.params.ir, 1))),
    tr: Math.max(0.5, numOf(d.params.tr, 12)),
    isd: Math.max(1.5, numOf(d.params.isd, 6)),
    tsd: Math.max(0, numOf(d.params.tsd, 0.2)),
    ii: Math.max(2, numOf(d.params.ii, 12)) * In,
  };
}
/** Trễ dài (L): t = tr × (6 / bội số)² (đường cong I²t), không tác động dưới 1,05 Ir. */
export const lsiLongTime = (l: Lsi, I: number): number => (I <= 1.05 * l.ir ? Infinity : Math.max(0.5, l.tr * Math.pow(6 / (I / l.ir), 2)));

/* ---------------------------- RCD ---------------------------- */

export const isSelectiveRcd = (d: DeviceInstance) => String(d.params.delay ?? '').startsWith('Loại S');
/** Thời gian cắt của RCD loại S theo bội số dòng rò x = Irò / IΔn (bảng điển hình: 500 / 200 / 150 ms). */
export const rcdSelectiveTime = (x: number): number => (x >= 5 ? 0.15 : x >= 2 ? 0.2 : 0.5);

/* ---------------------------- Dòng sản phẩm (chọn để điền sẵn Icu) ---------------------------- */

/**
 * Danh mục dòng sản phẩm tham khảo. Icu lấy theo công bố phổ biến của hãng, chỉ để điền sẵn thông số;
 * luôn đối chiếu datasheet của đúng mã hàng trước khi dùng cho thiết kế.
 */
export const SERIES: Record<string, { label: string; icu: number }[]> = {
  mcb: [
    { label: 'Tuỳ chọn (IEC 60898 phổ thông)', icu: 6 },
    { label: 'Schneider Acti9 iC60N', icu: 6 },
    { label: 'Schneider Acti9 iC60H', icu: 10 },
    { label: 'ABB S200 (S203)', icu: 6 },
    { label: 'ABB S200M', icu: 10 },
  ],
  mccb: [
    { label: 'Tuỳ chọn (MCCB phổ thông)', icu: 25 },
    { label: 'Schneider Compact NSX100N', icu: 50 },
    { label: 'ABB Tmax XT1N', icu: 36 },
  ],
  acb: [
    { label: 'Tuỳ chọn (ACB phổ thông)', icu: 50 },
    { label: 'ACB 65 kA', icu: 65 },
    { label: 'ACB 85 kA', icu: 85 },
  ],
};
export const seriesOptions = (kind: string): string[] => (SERIES[kind] ?? []).map((s) => s.label);
export const seriesIcu = (kind: string, label: string): number | undefined => SERIES[kind]?.find((s) => s.label === label)?.icu;

/** Thời gian nhiệt cơ sở của áp tô mát (dùng chung với đường cong cũ để không đổi hành vi). */
export { breakerTripTime };

