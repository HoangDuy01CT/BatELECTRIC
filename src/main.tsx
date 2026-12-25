import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { registerOffline } from './pwa';
import { initSound } from './audio';
import { installViewportGuard } from './viewportGuard';
import { useStore } from './store/useStore';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
registerOffline();
initSound();
installViewportGuard(() => useStore.getState().notify('Đã chặn vuốt cạnh. Dùng nút Dự án để chuyển hoặc lưu.', 'info'));
