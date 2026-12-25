import type { ViewMode } from '../model/types';

/** Màu dây mặc định theo tên chân (L1 vàng, L2 xanh lá, L3 đỏ, N xanh dương, PE xanh lá sọc...), còn lại chọn ổn định theo mã dây. */
const PALETTE = ['#d6483c', '#2f7fd6', '#e6a700', '#1fa35c', '#8b5cf6', '#e2792b', '#0e9fb3', '#d6489c'];
export function wireColor(view: ViewMode, fromPin: string, toPin: string, id: string): string {
  if (view === 'schematic') return '#1b2333';
  const names = [fromPin, toPin].map((x) => x.toUpperCase());
  const has = (re: RegExp) => names.some((n) => re.test(n));
  if (has(/^L1$|^U$|^R$/)) return '#e6b800';
  if (has(/^L2$|^V$|^S$/)) return '#1fa35c';
  if (has(/^L3$|^W$|^T$/)) return '#d6483c';
  if (has(/^N$|^0V$|^-$|^DC-$|^M$|^BU$/)) return '#2f7fd6';
  if (has(/^PE$|^PE\d?$/)) return '#5aa02c';
  if (has(/^BN$|^\+$|^24V$|^DC\+$|^L\+$/)) return '#8a5a2b';
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

