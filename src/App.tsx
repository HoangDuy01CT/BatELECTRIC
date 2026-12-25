import { GradientDefs } from './devices/gradients';
import { useEffect, useRef, useState } from 'react';
import { Library } from './library/Library';
import { useStore } from './store/useStore';
import { Icon } from './ui/icons';
import { Navbar } from './ui/Navbar';
import { PropertiesPanel } from './ui/PropertiesPanel';
import { ProjectsDialog } from './ui/ProjectsDialog';
import { WiringDialog } from './ui/WiringDialog';
import { Toast } from './ui/Toast';
import { lastProjectId, loadProject } from './storage/projects';
import { SimPanel } from './ui/SimPanel';
import { Workspace } from './ui/Workspace';

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

export default function App() {
  const [libOpen, setLibOpen] = useState(false);
  const running = useStore((s) => s.sim !== null);
  const templateId = useStore((s) => s.templateId);
  const hasSel = useStore((s) => s.selectedId !== null || s.selectedWireId !== null);

  // Nút "Thư viện" nằm ngay trên bảng mô phỏng (đo chiều cao thật, bảng đóng/mở đều đúng).
  const centerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = centerRef.current;
    if (!c) return;
    let ro: ResizeObserver | null = null;
    const set = (h: number) => c.style.setProperty('--simh', `${Math.round(h)}px`);
    const attach = () => {
      ro?.disconnect();
      const el = c.querySelector('.sim-panel');
      if (!el) { set(0); return; }
      ro = new ResizeObserver(() => set(el.getBoundingClientRect().height));
      ro.observe(el);
    };
    attach();
    const mo = new MutationObserver(attach);
    mo.observe(c, { childList: true });
    return () => { ro?.disconnect(); mo.disconnect(); };
  }, []);

  // Mở lại dự án gần nhất khi vào trang.
  useEffect(() => {
    try {
      const id = lastProjectId();
      const p = id ? loadProject(id) : null;
      if (p) useStore.getState().openProject(p);
    } catch {
      /* dự án cũ hỏng: bỏ qua, mở trang trống */
    }
  }, []);

  // Tự lưu sau mỗi thay đổi (chờ 700 ms cho gọn).
  useEffect(() => {
    let t: number | undefined;
    let prev = useStore.getState().project;
    const unsub = useStore.subscribe((st) => {
      if (st.project === prev) return;
      prev = st.project;
      window.clearTimeout(t);
      t = window.setTimeout(() => useStore.getState().persist(), 700);
    });
    const flush = () => useStore.getState().persist();
    window.addEventListener('pagehide', flush);
    return () => {
      unsub();
      window.clearTimeout(t);
      window.removeEventListener('pagehide', flush);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod0 = e.ctrlKey || e.metaKey;
      if (mod0 && e.key.toLowerCase() === 's') {
        e.preventDefault();
        const ok = useStore.getState().persist();
        useStore.getState().notify(ok ? 'Đã lưu dự án.' : 'Không lưu được dự án.', ok ? 'ok' : 'error');
        return;
      }
      if (isTyping(e.target)) return;
      const st = useStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z' && !e.shiftKey) {
        e.preventDefault();
        st.undo();
      } else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) {
        e.preventDefault();
        st.redo();
      } else if (mod && k === 'd') {
        e.preventDefault();
        st.duplicateSelected();
      } else if (!mod && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault();
        st.deleteSelected();
      } else if (!mod && k === 'r') {
        st.rotateSelected();
      } else if (e.key === 'Escape') {
        st.cancelWire();
        st.select(null);
        setLibOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    // Khung làm việc đổi kích thước khi bảng mô phỏng mở/đóng: căn lại để thấy đủ mạch.
    const t = window.setTimeout(() => useStore.getState().fitView(), 120);
    return () => window.clearTimeout(t);
  }, [running, templateId]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      useStore.getState().simTick(Math.min(0.5, (now - last) / 1000));
      last = now;
    }, 100);
    const release = () => useStore.getState().releaseMomentary();
    window.addEventListener('blur', release);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('blur', release);
    };
  }, [running]);

  return (
    <div className={`app${hasSel ? ' has-sel' : ''}`}>
      <GradientDefs />
      <Navbar />
      <ProjectsDialog />
      <WiringDialog />
      <Toast />
      <div className="main">
        <div className={`library-wrap${running ? ' locked' : ''}${libOpen ? ' open' : ''}`}>
          <Library onAdded={() => setLibOpen(false)} onClose={() => setLibOpen(false)} />
        </div>
        {libOpen && <div className="backdrop" onClick={() => setLibOpen(false)} />}
        <div className="center" ref={centerRef}>
          <Workspace />
          <SimPanel />
          {!running && <button className="fab-lib" onClick={() => setLibOpen(true)} aria-label="Mở thư viện thiết bị">
            <Icon name="library" />
            <span>Thư viện</span>
          </button>}
        </div>
        <PropertiesPanel />
      </div>
    </div>
  );
}
