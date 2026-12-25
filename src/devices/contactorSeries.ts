/**
 * Mã hàng contactor: dòng AC-3 (Ie, A) và tuổi thọ điện AC-3 (số lần đóng cắt, làm tròn).
 * Giá trị nhớ từ catalogue công khai của hãng, cần đối chiếu datasheet trước khi dùng thật.
 */
export const CONTACTOR_SERIES: { label: string; ie: number; life: number }[] = [
  { label: 'Tuỳ chọn', ie: 0, life: 0 },
  ...([['09', 9], ['12', 12], ['18', 18], ['25', 25], ['32', 32], ['40', 40], ['50', 50], ['65', 65], ['80', 80], ['95', 95]] as [string, number][]).map(([n, ie]) => ({
    label: `Schneider TeSys D LC1D${n}`,
    ie,
    life: ie <= 25 ? 2000000 : 1500000,
  })),
  ...([['09', 9], ['12', 12], ['16', 16], ['26', 26], ['38', 38], ['52', 52], ['65', 65], ['96', 96]] as [string, number][]).map(([n, ie]) => ({
    label: `ABB AF${n}`,
    ie,
    life: 1500000,
  })),
];
export const contactorSeriesOptions = () => CONTACTOR_SERIES.map((c) => c.label);
export const contactorSeriesOf = (label: string) => CONTACTOR_SERIES.find((c) => c.label === label && c.ie > 0);

/** Số lần đóng cắt đã đếm trong mô phỏng cộng số lần đã đặt sẵn trong thông số (thiết bị cũ). */
export const opsTotal = (d: { params: Record<string, string | number> }, counted: number | undefined) => (Number(d.params.ops) || 0) + (counted ?? 0);
/** Tuổi thọ điện (số lần). */
export const lifeOf = (d: { params: Record<string, string | number> }, fallback: number) => {
  const n = Number(d.params.life);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};
