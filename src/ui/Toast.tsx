import { useEffect } from 'react';
import { useStore } from '../store/useStore';

export function Toast() {
  const toast = useStore((s) => s.toast);
  const busy = useStore((s) => s.busy);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => useStore.setState((s) => (s.toast?.id === toast.id ? { toast: null } : {})), toast.tone === 'error' ? 6000 : 3500);
    return () => window.clearTimeout(t);
  }, [toast]);
  return (
    <div className="toast-zone" aria-live="polite">
      {busy && <div className="toast info">{busy}</div>}
      {toast && <div className={`toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>{toast.text}</div>}
    </div>
  );
}
