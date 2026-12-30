/**
 * Hỗ trợ điện thoại:
 *  - Bàn phím ảo: đo phần màn hình bị bàn phím che (--kb) và chiều cao còn thấy (--vvh) để các bảng cố định
 *    (bảng thuộc tính, hộp thoại dạng sheet) được đẩy lên trên bàn phím; ô đang gõ được cuộn vào giữa vùng thấy.
 *  - Vuốt cạnh của iOS: khi chạy như ứng dụng đã cài (không có thanh trình duyệt) chặn cử chỉ quay lại bằng
 *    một mục lịch sử đệm, để lỡ vuốt từ mép trái không thoát khỏi ứng dụng.
 */

export const EDGE_PX = 18;

/** Chạm từ mép màn hình (vùng dễ kích hoạt cử chỉ hệ thống) thì không nên bắt đầu kéo thiết bị hoặc chân. */
export function isEdgeTouch(clientX: number, viewportW: number, pointerType: string): boolean {
  return pointerType === 'touch' && (clientX < EDGE_PX || clientX > viewportW - EDGE_PX);
}

/** Phần dưới của màn hình bị bàn phím che, tính theo visualViewport. Không bao giờ âm. */
export function keyboardInset(innerHeight: number, vvHeight: number, vvOffsetTop: number): number {
  const kb = innerHeight - vvHeight - vvOffsetTop;
  return kb > 80 ? Math.round(kb) : 0; // dưới 80 px là thanh địa chỉ co giãn, không phải bàn phím
}

const isTextField = (el: Element | null): boolean =>
  !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes((el as HTMLInputElement).type)) || el.tagName === 'SELECT');

export function installViewportGuard(onBlockedBack?: () => void): () => void {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const off: (() => void)[] = [];

  const apply = () => {
    if (!vv) return;
    const kb = keyboardInset(window.innerHeight, vv.height, vv.offsetTop);
    root.style.setProperty('--kb', `${kb}px`);
    root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
    root.toggleAttribute('data-kb', kb > 0);
    const a = document.activeElement;
    if (kb > 0 && isTextField(a)) (a as HTMLElement).scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  if (vv) {
    vv.addEventListener('resize', apply);
    vv.addEventListener('scroll', apply);
    off.push(() => {
      vv.removeEventListener('resize', apply);
      vv.removeEventListener('scroll', apply);
    });
    apply();
  }
  // iOS có thể trượt cả trang lên (sau khi bàn phím/menu/phóng to) làm thanh trên lọt vào vùng Dynamic Island và bị làm mờ:
  // luôn kéo trang về vị trí gốc, ứng dụng tự cuộn bên trong.
  const pin = () => {
    if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    if (document.scrollingElement && document.scrollingElement.scrollTop !== 0) document.scrollingElement.scrollTop = 0;
  };
  window.addEventListener('scroll', pin, { passive: true });
  window.addEventListener('orientationchange', pin);
  window.addEventListener('pageshow', pin);
  off.push(() => { window.removeEventListener('scroll', pin); window.removeEventListener('orientationchange', pin); window.removeEventListener('pageshow', pin); });
  const onFocus = (e: FocusEvent) => {
    if (!isTextField(e.target as Element)) return;
    // Bàn phím hiện sau khi lấy tiêu điểm một chút: đợi rồi cuộn ô vào vùng nhìn thấy.
    window.setTimeout(apply, 350);
  };
  document.addEventListener('focusin', onFocus);
  off.push(() => document.removeEventListener('focusin', onFocus));

  // Ứng dụng đã cài lên màn hình chính: không có nút quay lại của trình duyệt, nên chặn vuốt cạnh.
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (standalone && window.matchMedia?.('(pointer: coarse)').matches) {
    history.pushState({ bx: 1 }, '');
    const onPop = () => {
      history.pushState({ bx: 1 }, '');
      onBlockedBack?.();
    };
    window.addEventListener('popstate', onPop);
    off.push(() => window.removeEventListener('popstate', onPop));
  }
  return () => off.forEach((f) => f());
}
