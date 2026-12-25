import { describe, expect, it } from 'vitest';
import { EDGE_PX, isEdgeTouch, keyboardInset } from '../src/viewportGuard';

describe('0.50.2 viewport guard', () => {
  it('chạm cảm ứng sát mép trái/phải là chạm mép; chuột và chạm giữa màn hình thì không', () => {
    expect(isEdgeTouch(2, 430, 'touch')).toBe(true);
    expect(isEdgeTouch(430 - 3, 430, 'touch')).toBe(true);
    expect(isEdgeTouch(EDGE_PX, 430, 'touch')).toBe(false);
    expect(isEdgeTouch(200, 430, 'touch')).toBe(false);
    expect(isEdgeTouch(2, 430, 'mouse')).toBe(false);
    expect(isEdgeTouch(2, 430, 'pen')).toBe(false);
  });
  it('khoảng bàn phím tính từ visualViewport; thanh địa chỉ co giãn nhỏ không bị tính là bàn phím', () => {
    expect(keyboardInset(932, 932, 0)).toBe(0);
    expect(keyboardInset(932, 632, 0)).toBe(300);
    expect(keyboardInset(932, 600, 40)).toBe(292);
    expect(keyboardInset(932, 880, 0)).toBe(0); // thanh địa chỉ
    expect(keyboardInset(932, 940, 0)).toBe(0); // không bao giờ âm
  });
});
