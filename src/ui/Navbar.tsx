import { useRef, useState } from 'react';
import type { ViewMode } from '../model/types';
import { useStore } from '../store/useStore';
import { isStarterOnly } from '../model/circuit';
import { exportCurrentPng, exportJson, exportPdf, importFile } from '../export/actions';
import { TEMPLATES } from '../simulation/templates';
import { Icon } from './icons';
import { useSound } from '../audio';

const TABS: { id: ViewMode; label: string }[] = [
  { id: 'view2d', label: 'SƠ ĐỒ 2D' },
  { id: 'schematic', label: 'SƠ ĐỒ NGUYÊN LÝ' },
];

export function Navbar() {
  const name = useStore((s) => s.project.name);
  const view = useStore((s) => s.view);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const hasDevices = useStore((s) => s.project.order.length > 0);
  const { setName, setView, undo, redo, newProject } = useStore.getState();

  const running = useStore((s) => s.sim !== null);
  const { startSim, stopSim, loadTemplate, pauseSim, resumeSim } = useStore.getState();
  const paused = useStore((s) => s.simPaused);
  const [menu, setMenu] = useState(false);
  const [sndOpen, setSndOpen] = useState(false);
  const sndOn = useSound((s) => s.on);
  const sndVol = useSound((s) => s.vol);
  const fileRef = useRef<HTMLInputElement>(null);
  const saveState = useStore((s) => s.saveState);
  const { setDialog, persist, notify } = useStore.getState();
  const act = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };
  const [pending, setPending] = useState<string | null>(null); // 'blank' hoặc mã mạch mẫu chờ xác nhận

  const apply = (what: string) => {
    if (what === 'blank') newProject();
    else loadTemplate(what);
    setPending(null);
    setMenu(false);
  };
  const choose = (what: string) => {
    // Xác nhận ngay trong menu (không dùng hộp thoại của trình duyệt).
    if (!isStarterOnly(useStore.getState().project)) setPending(what);
    else apply(what);
  };

  return (
    <header className="navbar" data-running={running ? "1" : undefined}>
      <div className="brand">
        <img src={`${import.meta.env.BASE_URL}logo-emblem.png`} alt="BATELECTRIC" width={36} height={36} className="brand-mark" />
        <div className="brand-text">
          <span className="brand-name">BATELECTRIC</span>
          <span className="brand-sub">Electrical Design &amp; Simulation</span>
        </div>
      </div>

      <input
        className="project-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={(e) => !e.target.value.trim() && setName('Dự án mới')}
        aria-label="Tên dự án"
        spellCheck={false}
      />

      <span className={`save-state ${saveState}`} title="Trạng thái lưu" aria-live="polite">
        {saveState === 'saved' ? 'Đã lưu' : saveState === 'error' ? 'Chưa lưu được' : ''}
      </span>

      <div className="nav-actions">
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Chọn tệp dự án"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void importFile(f);
          }}
        />
        <div className="menu-wrap">
          <button
            className={`btn-menu${menu ? ' open' : ''}`}
            onClick={() => {
              setMenu((m) => !m);
              setPending(null);
            }}
            aria-expanded={menu}
            aria-haspopup="menu"
            aria-label="Dự án và mạch mẫu"
          >
            <Icon name="folder" />
            <span className="lbl">Dự án</span>
          </button>
          {menu && (
            <>
              <div className="menu-backdrop" onClick={() => setMenu(false)} />
              <div className="menu" role="menu">
                {pending && (
                  <div className="menu-confirm" role="alert">
                    <span>Thay dự án hiện tại bằng «{pending === 'blank' ? 'Dự án trống mới' : TEMPLATES.find((t) => t.id === pending)?.name}»? Thay đổi chưa lưu có thể bị mất.</span>
                    <div>
                      <button className="btn danger" onClick={() => apply(pending)}>Thay thế</button>
                      <button className="btn" onClick={() => setPending(null)}>Huỷ</button>
                    </div>
                  </div>
                )}
                <button role="menuitem" className="menu-item" onClick={() => choose('blank')} aria-label="Dự án trống mới">
                  <b>Dự án trống mới</b>
                  <span>Bắt đầu một mạch mới từ đầu</span>
                </button>
                <button role="menuitem" className="menu-item" onClick={act(() => setDialog('projects'))} data-act="open">
                  <b>Mở dự án đã lưu…</b>
                  <span>Danh sách dự án trong trình duyệt: mở, đổi tên, nhân bản, xoá</span>
                </button>
                <button
                  role="menuitem"
                  className="menu-item"
                  data-act="save"
                  onClick={act(() => {
                    const ok = persist();
                    notify(ok ? 'Đã lưu dự án.' : 'Không lưu được: bộ nhớ trình duyệt đầy hoặc bị chặn. Hãy xuất tệp JSON để sao lưu.', ok ? 'ok' : 'error');
                  })}
                >
                  <b>Lưu ngay</b>
                  <span>Ctrl+S · dự án cũng tự lưu sau mỗi thay đổi</span>
                </button>
                <button role="menuitem" className="menu-item" data-act="import" onClick={act(() => fileRef.current?.click())}>
                  <b>Mở từ tệp JSON…</b>
                  <span>Nhập dự án đã xuất trước đó</span>
                </button>
                <button role="menuitem" className="menu-item" data-act="wiring" onClick={act(() => setDialog('wiring'))}>
                  <b>Bảng đấu dây và kiểm tra…</b>
                  <span>Danh sách dây, lỗi đấu dây, xuất CSV</span>
                </button>
                <div className="menu-title">Xuất</div>
                <button role="menuitem" className="menu-item" data-act="png" onClick={act(() => void exportCurrentPng())}>
                  <b>Ảnh PNG của trang đang xem</b>
                  <span>{view === 'view2d' ? 'Sơ đồ 2D' : 'Sơ đồ nguyên lý'}</span>
                </button>
                <button role="menuitem" className="menu-item" data-act="pdf" onClick={act(() => void exportPdf())}>
                  <b>Tệp PDF (cả hai trang)</b>
                  <span>Sơ đồ 2D và sơ đồ nguyên lý, nền sáng để in</span>
                </button>
                <button role="menuitem" className="menu-item" data-act="json" onClick={act(() => void exportJson())}>
                  <b>Tệp dự án (.json)</b>
                  <span>Sao lưu hoặc chuyển sang máy khác</span>
                </button>
                <div className="menu-title">Mạch thực hành mẫu</div>
                {TEMPLATES.map((t) => (
                  <button key={t.id} role="menuitem" className="menu-item" onClick={() => choose(t.id)} data-template={t.id}>
                    <b>{t.name}</b>
                    <span>{t.summary}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <button className="icon-btn ur" onClick={undo} disabled={!canUndo || running} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">
          <Icon name="undo" />
        </button>
        <button className="icon-btn ur" onClick={redo} disabled={!canRedo || running} title="Làm lại (Ctrl+Y)" aria-label="Làm lại">
          <Icon name="redo" />
        </button>
        <div className="menu-wrap">
          <button className="icon-btn" data-act="sound" onClick={() => setSndOpen((v) => !v)} title="Âm thanh mô phỏng" aria-label="Âm thanh mô phỏng" aria-expanded={sndOpen}>
            <Icon name={sndOn && sndVol > 0 ? 'sound' : 'mute'} />
          </button>
          {sndOpen && (
            <>
              <div className="menu-backdrop" onClick={() => setSndOpen(false)} />
              <div className="menu sound-pop" role="dialog" aria-label="Âm thanh">
                <label className="sound-row">
                  <input type="checkbox" checked={sndOn} onChange={(e) => useSound.getState().setOn(e.target.checked)} />
                  <span>Bật âm thanh thiết bị</span>
                </label>
                <label className="sound-row">
                  <span>Âm lượng</span>
                  <input type="range" min={0} max={1} step={0.05} value={sndVol} disabled={!sndOn} onChange={(e) => useSound.getState().setVol(Number(e.target.value))} aria-label="Âm lượng" />
                </label>
                <p className="sound-note">Chỉ phát khi đang chạy mô phỏng. Nếu iPhone không có tiếng, tắt chế độ im lặng (gạt cạnh máy).</p>
              </div>
            </>
          )}
        </div>
      </div>

      {running && (
        <button
          className="run-btn pause"
          onClick={paused ? resumeSim : pauseSim}
          aria-label={paused ? 'Tiếp tục mô phỏng' : 'Tạm dừng mô phỏng'}
        >
          <span className="pz-ico">{paused ? '▶' : '❚❚'}</span>
          <span className="pz-txt"> {paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
        </button>
      )}
      <button
        className={`run-btn${running ? ' running' : ''}`}
        onClick={running ? stopSim : startSim}
        disabled={!hasDevices}
        aria-label={running ? 'Dừng mô phỏng' : 'Chạy mô phỏng'}
      >
        <Icon name={running ? 'stop' : 'play'} size={16} />
        <span>{running ? 'Dừng' : 'Chạy'}</span>
      </button>

      <nav className="view-switch" role="tablist" aria-label="Chế độ làm việc">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={view === t.id}
            className={view === t.id ? 'active' : ''}
            onClick={() => setView(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
