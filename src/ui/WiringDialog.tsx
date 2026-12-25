import { saveFile } from '../export/save';
import { fileNameOf } from '../storage/projects';
import { useStore } from '../store/useStore';
import { staticWiringIssues, wiringCsv, wiringRows } from '../wiring/nets';
import { Icon } from './icons';

/** Bảng đấu dây: danh sách dây (từ, đến, mạng, màu, tiết diện) kèm kiểm tra đấu dây khi thiết kế, xuất CSV. */
export function WiringDialog() {
  const open = useStore((s) => s.dialog === 'wiring');
  const project = useStore((s) => s.project);
  if (!open) return null;
  const st = useStore.getState();
  const close = () => st.setDialog(null);
  const rows = wiringRows(project);
  const issues = staticWiringIssues(project);
  const go = (wireId?: string, deviceId?: string) => {
    if (wireId) st.selectWire(wireId);
    else if (deviceId) st.select(deviceId);
    close();
  };
  const exportCsv = async () => {
    const r = await saveFile(fileNameOf(`${project.name}-bang-dau-day`, 'csv'), new Blob([wiringCsv(project)], { type: 'text/csv;charset=utf-8' }));
    st.notify(r === 'saved' ? 'Đã xuất bảng đấu dây (CSV).' : r === 'cancelled' ? 'Đã huỷ lưu tệp.' : 'Không lưu được tệp CSV.', r === 'saved' ? 'ok' : r === 'cancelled' ? 'info' : 'error');
  };
  return (
    <div className="modal-back" onClick={close} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label="Bảng đấu dây" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 760 }}>
        <div className="modal-head">
          <h2>Bảng đấu dây</h2>
          <button className="icon-btn small" onClick={close} aria-label="Đóng"><Icon name="close" /></button>
        </div>
        <ul className="wiring-checks" aria-label="Kiểm tra đấu dây">
          {issues.length === 0 && <li className="good">Không thấy lỗi đấu dây theo cấu trúc. (Chạy mô phỏng để kiểm tra thêm hoạt động của mạch.)</li>}
          {issues.map((it, i) => (
            <li key={i} className={it.tone === 'err' ? 'err' : ''} onClick={() => go(it.wireId, it.deviceId)}>{it.text}</li>
          ))}
        </ul>
        {rows.length === 0 ? <p className="empty-note">Chưa có dây nào.</p> : (
          <div className="wiring-scroll">
            <table className="wiring-table">
              <thead><tr><th>Số</th><th>Từ</th><th>Đến</th><th>Mạng</th><th>Màu</th><th>mm²</th><th>m</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} onClick={() => go(r.id)}>
                    <td>{r.no}</td><td>{r.from}</td><td>{r.to}</td><td>{r.net}</td><td>{r.color}</td><td>{r.section}</td><td>{r.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="modal-actions" style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button className="btn" onClick={() => void exportCsv()} disabled={rows.length === 0}>Xuất CSV</button>
          <button className="btn" onClick={close}>Đóng</button>
        </div>
        <p className="muted modal-note">Tên mạng chỉ lấy được khi dây nối thẳng tới chân nguồn (L1, N, PE, +, −); sau tiếp điểm hay thiết bị đóng cắt, mạng được đánh số N1, N2…</p>
      </div>
    </div>
  );
}
