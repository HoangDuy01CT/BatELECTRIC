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

/** Thông tin khung nhìn để chẩn đoán trên điện thoại: kích thước màn hình, khung trang, tỉ lệ thu/phóng, vùng an toàn trên. */
export function viewportInfo(): string {
  const vv = window.visualViewport;
  const probe = document.getElementById('bx-sat-probe');
  const sat = probe ? Math.round(parseFloat(getComputedStyle(probe).paddingTop) || 0) : 0;
  return `màn hình ${screen.width}×${screen.height} · khung ${window.innerWidth}×${window.innerHeight} · tỉ lệ ${vv ? vv.scale.toFixed(2) : '1'} · mép trên ${sat}`;
}

const isIOS = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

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
  // Phần tử đo vùng an toàn phía trên (env(safe-area-inset-top)).
  if (!document.getElementById('bx-sat-probe')) {
    const pr = document.createElement('div');
    pr.id = 'bx-sat-probe';
    pr.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px)';
    document.body.appendChild(pr);
  }
  // Điện thoại iOS đôi khi dựng trang với khung rộng gấp đôi màn hình (trang bị thu nhỏ còn nửa): ép chiều rộng khung đúng bằng màn hình.
  const META_FIX = (w: string) => `width=${w}, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`;
  const fitWidth = () => {
    if (!isIOS() || screen.width > 700) return;
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const want = window.innerWidth > screen.width * 1.15 ? String(screen.width) : 'device-width';
    const cur = meta.getAttribute('content') ?? '';
    if (!cur.startsWith(`width=${want},`)) meta.setAttribute('content', META_FIX(want));
  };
  // Nếu iOS không báo vùng an toàn phía trên (đo được 0) mà ứng dụng chạy toàn màn hình thì thanh trên bị đè dưới thanh trạng thái/đảo động:
  // tự chừa chỗ (54 px cho iPhone có tai thỏ/đảo động, 20 px cho iPhone cũ).
  const fixTop = () => {
    const standaloneNow = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    const pr = document.getElementById('bx-sat-probe');
    const real = pr ? parseFloat(getComputedStyle(pr).paddingTop) || 0 : 0;
    if (isIOS() && standaloneNow && real < 10 && screen.width <= 700) root.style.setProperty('--sat', screen.height >= 780 ? '54px' : '20px');
    else root.style.removeProperty('--sat');
  };
  fixTop();
  window.addEventListener('resize', fixTop);
  off.push(() => window.removeEventListener('resize', fixTop));
  fitWidth();
  window.addEventListener('resize', fitWidth);
  window.addEventListener('pageshow', fitWidth);
  off.push(() => { window.removeEventListener('resize', fitWidth); window.removeEventListener('pageshow', fitWidth); });
  // Khoá thu/phóng cả trang của iOS (nhúm hai ngón, chạm đúp): iOS bỏ qua user-scalable=no nên trang có thể bị thu nhỏ/phóng to
  // so với màn hình, đẩy thanh trên xuống dưới Dynamic Island và hở dải trống ở đáy. Thu/phóng sơ đồ vẫn dùng sự kiện con trỏ riêng.
  const noGesture = (e: Event) => e.preventDefault();
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, noGesture, { passive: false } as AddEventListenerOptions);
  off.push(() => { for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.removeEventListener(t, noGesture); });
  // Nếu trang đã lỡ bị thu/phóng (scale khác 1) thì đặt lại thẻ viewport để iOS trả về tỉ lệ 1.
  let fixing = false;
  const resetScale = () => {
    if (!vv || fixing || Math.abs(vv.scale - 1) < 0.02) return;
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    fixing = true;
    const orig = meta.getAttribute('content') ?? '';
    meta.setAttribute('content', 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
    window.setTimeout(() => { meta.setAttribute('content', orig); fixing = false; fitWidth(); pin(); }, 250);
  };
  if (vv) { vv.addEventListener('resize', resetScale); off.push(() => vv.removeEventListener('resize', resetScale)); }
  window.addEventListener('pageshow', resetScale);
  window.setTimeout(resetScale, 400);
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
