import { useEffect, useState } from 'react';
import { TEMPLATES } from '../simulation/templates';
import { MSG_CATS } from '../simulation/diagnostics';
import { useStore } from '../store/useStore';

const ICON = { error: '⛔', warn: '⚠', info: 'ℹ', ok: '✓' } as const;

/** Bảng mô phỏng: hướng dẫn thao tác, thông báo của mạch, và lời nhắc về giới hạn của mô phỏng. */
export function SimPanel() {
  const running = useStore((s) => s.sim !== null);
  const result = useStore((s) => s.simResult);
  const templateId = useStore((s) => s.templateId);
  const time = useStore((s) => s.sim?.time ?? 0);
  const paused = useStore((s) => s.simPaused);
  const log = useStore((s) => s.simLog);
  const lastRun = useStore((s) => s.lastRun);
  const dismiss = useStore((s) => s.dismissLastRun);
  const [open, setOpen] = useState(true);
  // Màn hình thấp (iPhone SE, điện thoại xoay ngang): mở bảng mô phỏng thu gọn để chừa chỗ cho mạch.
  useEffect(() => setOpen(running && window.innerHeight >= 780), [running, templateId]);
  const tpl = TEMPLATES.find((t) => t.id === templateId);
  if (!running && !tpl && !lastRun) return null;
  if (!running && !tpl && lastRun)
    return (
      <section className="sim-panel" aria-label="Mô phỏng">
        <div className="sim-head">
          <b>Mô phỏng hoàn tất</b>
          <span className="muted">{lastRun.t.toFixed(1)} s</span>
          <button className="btn small" onClick={dismiss}>Đóng</button>
        </div>
        <div className="sim-body">
          <p className="cat-line">
            Kết quả: {lastRun.errors} lỗi, {lastRun.warns} cảnh báo. Bấm Chạy để mô phỏng lại.
          </p>
        </div>
      </section>
    );

  const msgs = result?.messages ?? [];
  const errors = msgs.filter((m) => m.tone === 'error').length;
  return (
    <section className={`sim-panel${running ? ' running' : ''}`} aria-label="Mô phỏng">
      <button className="sim-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {running ? <span className="live-dot" /> : null}
        <b>{running ? (paused ? 'ĐÃ TẠM DỪNG' : 'ĐANG MÔ PHỎNG') : tpl!.name}</b>
        {running && time > 0 && <span className="muted">{time.toFixed(1)} s</span>}
        {running && errors > 0 && <span className="badge-err">{errors} lỗi</span>}
        <span className="chev-s">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <div className="sim-body">
          {tpl && (
            <>
              <div className="sim-title">{running ? tpl.name : 'Mạch mẫu đã nạp'}</div>
              <ol className="howto">
                {(running ? tpl.howTo : ['Bấm nút Chạy ở thanh trên để thử mạch này.', ...tpl.howTo]).map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ol>
            </>
          )}
          {running && (
            <div className="sim-cats" aria-live="polite">
              <div className="cat-block cat-state">
                <h4>Trạng thái mô phỏng</h4>
                <ul className="sim-msgs">
                  {log.map((l, i) => (
                    <li key={i} className="tone-info">ℹ {l.text}</li>
                  ))}
                  <li className={`tone-${paused ? 'warn' : 'ok'}`}>
                    {paused ? '⚠ Mô phỏng đang tạm dừng' : '✓ Mô phỏng đang chạy'} (t = {time.toFixed(1)} s)
                  </li>
                </ul>
              </div>
              {msgs.length === 0 && <p className="cat-line tone-ok">{ICON.ok} Không phát hiện vấn đề nào trong mạch.</p>}
              {MSG_CATS.filter((c) => c.id !== 'state').map((c) => {
                const list = msgs.filter((m) => m.cat === c.id);
                if (!list.length) return null;
                return (
                  <div key={c.id} className={`cat-block cat-${c.id}`}>
                    <h4>{c.name} <span className="cat-n">{list.length}</span></h4>
                    <ul className="sim-msgs">
                      {list.map((m, i) => (
                        <li key={i} className={`tone-${m.tone}`}>
                          <span aria-hidden>{ICON[m.tone]}</span> {m.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
          {running && (
            <p className="honest">
              Mô phỏng tính dòng và công suất theo thông số của tải (công suất, điện áp, cos φ, hiệu suất, dòng khởi động) rồi lần theo đường dây
              tới nguồn. Đây là ước lượng, không phải bộ giải mạch đầy đủ: không chia dòng cho các nhánh song song, không có tổng trở nguồn,
              sụt áp chỉ tính khi dây có khai báo tiết diện và chiều dài, chưa mô phỏng quá độ, mô-men hay hài. Thiết bị chưa tính được dòng
              sẽ ghi "chưa mô phỏng".
            </p>
          )}
        </div>
      )}
    </section>
  );
}
