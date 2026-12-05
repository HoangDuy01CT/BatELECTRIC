import type { PinSpec } from './build';

/** Rút gọn khai báo chân theo cạnh: top/bot/left/right (id, ô, nhãn tuỳ chọn). */
export const top = (id: string, slot: number, label?: string): PinSpec => ({
  id,
  label,
  side: 'top',
  slot,
});
export const bot = (id: string, slot: number, label?: string): PinSpec => ({
  id,
  label,
  side: 'bottom',
  slot,
});
export const left = (id: string, slot: number, label?: string): PinSpec => ({
  id,
  label,
  side: 'left',
  slot,
});
export const right = (id: string, slot: number, label?: string): PinSpec => ({
  id,
  label,
  side: 'right',
  slot,
});
