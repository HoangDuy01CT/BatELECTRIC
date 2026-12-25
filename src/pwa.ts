import { useStore } from './store/useStore';

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';

/**
 * Đăng ký service worker để chạy ngoại tuyến và nhận bản cập nhật.
 * Bản mới được tải ngầm; khi sẵn sàng sẽ báo người dùng, và áp dụng ở lần mở kế tiếp để không ngắt bản vẽ đang làm.
 * Chỉ chạy khi build thật (không chạy ở chế độ dev, trong khung bị chặn hoặc mở bằng file://).
 */
export function registerOffline(): void {
  try {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) {
              useStore.getState().notify('Đã có phiên bản mới của BATELECTRIC. Đóng rồi mở lại ứng dụng để cập nhật.', 'info');
            }
          });
        });
        // Kiểm tra bản mới mỗi khi quay lại ứng dụng.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {
        /* môi trường không cho phép service worker: ứng dụng vẫn chạy bình thường */
      });
  } catch {
    /* bỏ qua */
  }
}
