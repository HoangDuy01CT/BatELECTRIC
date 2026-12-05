import { useEffect, useState } from 'react';
import {
  cloneProject,
  deleteProject,
  listProjects,
  loadProject,
  saveProject,
  type ProjectMeta,
} from '../storage/projects';
import { useStore } from '../store/useStore';
import { Icon } from './icons';

const when = (t: number) =>
  new Date(t).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Danh sách dự án đã lưu: mở, đổi tên, nhân bản, xoá. */
export function ProjectsDialog() {
  const open = useStore((s) => s.dialog === 'projects');
  const currentId = useStore((s) => s.project.id);
  const [list, setList] = useState<ProjectMeta[]>([]);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const refresh = () => setList(listProjects());

  useEffect(() => {
    if (open) {
      useStore.getState().persist(); // dự án đang mở luôn có trong danh sách
      refresh();
      setConfirmDel(null);
      setRenaming(null);
    }
  }, [open]);

  if (!open) return null;
  const st = useStore.getState();
  const close = () => st.setDialog(null);

  const openIt = (id: string) => {
    const p = loadProject(id);
    if (!p) {
      st.notify('Không đọc được dự án này (dữ liệu bị hỏng).', 'error');
      return;
    }
    if (id !== currentId) {
      st.persist();
      st.openProject(p);
    }
    close();
  };
  const dup = (id: string) => {
    const p = loadProject(id);
    if (!p) return;
    const c = cloneProject(p);
    const r = saveProject(c);
    st.notify(r.ok ? `Đã nhân bản thành "${c.name}".` : 'Không lưu được bản sao (bộ nhớ trình duyệt đầy).', r.ok ? 'ok' : 'error');
    // Giữ dự án đang mở là "dự án gần nhất" để lần sau mở lại đúng.
    useStore.getState().persist();
    refresh();
  };
  const del = (id: string) => {
    deleteProject(id);
    if (id === currentId) st.newProject();
    setConfirmDel(null);
    refresh();
    st.notify('Đã xoá dự án.');
  };
  const rename = () => {
    if (!renaming) return;
    const name = renaming.name.trim();
    setRenaming(null);
    if (!name) return;
    if (renaming.id === currentId) st.setName(name);
    const p = loadProject(renaming.id);
    if (p) saveProject({ ...p, name });
    st.persist();
    refresh();
  };

  return (
    <div className="modal-back" onClick={close} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label="Dự án đã lưu" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Dự án đã lưu</h2>
          <button className="icon-btn small" onClick={close} aria-label="Đóng">
            <Icon name="close" />
          </button>
        </div>
        <p className="muted modal-note">Dự án được lưu trong trình duyệt này. Muốn sao lưu hoặc chuyển sang máy khác, hãy xuất tệp JSON ở menu Dự án.</p>
        {list.length === 0 && <p className="empty-note">Chưa có dự án nào được lưu. Dự án có thiết bị sẽ tự động được lưu.</p>}
        <ul className="proj-list">
          {list.map((m) => (
            <li key={m.id} className={m.id === currentId ? 'current' : ''} data-project={m.id}>
              <div className="proj-main">
                {renaming?.id === m.id ? (
                  <input
                    className="field"
                    autoFocus
                    value={renaming.name}
                    aria-label="Tên dự án"
                    onChange={(e) => setRenaming({ id: m.id, name: e.target.value })}
                    onBlur={rename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') rename();
                      if (e.key === 'Escape') setRenaming(null);
                    }}
                  />
                ) : (
                  <b className="proj-name">
                    {m.name}
                    {m.id === currentId && <span className="chip">đang mở</span>}
                  </b>
                )}
                <span className="muted">
                  {m.devices} thiết bị · {m.connections} kết nối · {when(m.updatedAt)}
                </span>
              </div>
              {confirmDel === m.id ? (
                <div className="proj-actions">
                  <span className="muted">Xoá hẳn?</span>
                  <button className="btn danger" onClick={() => del(m.id)}>Xoá</button>
                  <button className="btn" onClick={() => setConfirmDel(null)}>Huỷ</button>
                </div>
              ) : (
                <div className="proj-actions">
                  <button className="btn" onClick={() => openIt(m.id)}>Mở</button>
                  <button className="btn" onClick={() => setRenaming({ id: m.id, name: m.name })}>Đổi tên</button>
                  <button className="btn" onClick={() => dup(m.id)}>Nhân bản</button>
                  <button className="btn danger" onClick={() => setConfirmDel(m.id)}>Xoá</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
