import { Component, type ReactNode } from 'react';

/** Bắt lỗi khi vẽ giao diện: thay vì màn hình trắng, hiện nguyên nhân và các nút khôi phục. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) {
    return { err };
  }
  componentDidCatch(err: Error) {
    try {
      (window as unknown as { __bootErrors?: string[] }).__bootErrors?.push('React: ' + err.message + '\n' + String(err.stack ?? '').split('\n').slice(0, 4).join('\n'));
    } catch {
      /* bỏ qua */
    }
  }
  private reset = (clearAll: boolean) => {
    try {
      if (clearAll) {
        for (const k of Object.keys(localStorage)) if (k.startsWith('batelectric.')) localStorage.removeItem(k);
      } else {
        localStorage.removeItem('batelectric.last.v1');
      }
      navigator.serviceWorker?.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
      caches?.keys().then((ks) => ks.forEach((k) => caches.delete(k)));
    } catch {
      /* bỏ qua */
    }
    setTimeout(() => location.reload(), 300);
  };
  render() {
    const { err } = this.state;
    if (!err) return this.props.children;
    return (
      <div style={{ padding: 20, font: '15px/1.5 -apple-system,system-ui,sans-serif', background: '#0d0d0f', color: '#e9ebef', minHeight: '100vh' }}>
        <h2 style={{ color: '#f2c230', margin: '0 0 8px' }}>BATELECTRIC gặp lỗi</h2>
        <p>Ứng dụng không vẽ được giao diện. Dự án của bạn vẫn còn trong bộ nhớ trình duyệt. Thử lần lượt:</p>
        <p>
          <button onClick={() => this.reset(false)} style={{ padding: '10px 14px', marginRight: 8, fontSize: 15 }}>Mở lại, bỏ dự án gần nhất</button>
          <button onClick={() => this.reset(true)} style={{ padding: '10px 14px', fontSize: 15 }}>Xoá toàn bộ dữ liệu rồi mở lại</button>
        </p>
        <pre style={{ whiteSpace: 'pre-wrap', color: '#ff8a82', fontSize: 12 }}>{err.message}{'\n'}{String(err.stack ?? '').split('\n').slice(0, 5).join('\n')}</pre>
      </div>
    );
  }
}
