import { fileNameOf, parseFileText, ProjectFormatError, saveProject, toFileText } from '../storage/projects';
import { useStore } from '../store/useStore';
import { buildPdf } from './pdf';
import { exportPdfPages, exportPng } from './render';
import { saveFile, type SaveOutcome } from './save';

const report = (what: string, r: SaveOutcome) => {
  const { notify } = useStore.getState();
  if (r === 'saved') notify(`Đã xuất ${what}.`);
  else if (r === 'cancelled') notify('Đã huỷ lưu tệp.', 'info');
  else notify(`Không lưu được ${what}. Thử lại hoặc mở bản này trong trình duyệt khác.`, 'error');
};

/** Kết quả mô phỏng hiện tại (nếu đang chạy) được đưa vào hình xuất để thấy trạng thái đang xem. */
const current = () => {
  const s = useStore.getState();
  return { project: s.project, view: s.view, result: s.simResult };
};

export async function exportCurrentPng() {
  const { project, view, result } = current();
  const st = useStore.getState();
  st.setBusy('Đang tạo ảnh PNG...');
  try {
    const blob = await exportPng(project, view, result);
    const suffix = view === 'view2d' ? '2D' : 'nguyen-ly';
    report('ảnh PNG', await saveFile(fileNameOf(`${project.name}-${suffix}`, 'png'), blob));
  } catch {
    st.notify('Không tạo được ảnh PNG.', 'error');
  } finally {
    st.setBusy(null);
  }
}

export async function exportPdf() {
  const { project, result } = current();
  const st = useStore.getState();
  st.setBusy('Đang tạo PDF...');
  try {
    const pages = await exportPdfPages(project, result);
    const bytes = buildPdf(pages, project.name);
    report('tệp PDF', await saveFile(fileNameOf(project.name, 'pdf'), new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' })));
  } catch {
    st.notify('Không tạo được PDF.', 'error');
  } finally {
    st.setBusy(null);
  }
}

export async function exportJson() {
  const { project } = current();
  report('tệp dự án (.json)', await saveFile(fileNameOf(project.name, 'json'), new Blob([toFileText(project)], { type: 'application/json' })));
}

/** Mở dự án từ tệp JSON; dự án đang mở được lưu trước để không mất. */
export async function importFile(file: File) {
  const st = useStore.getState();
  try {
    if (file.size > 8 * 1024 * 1024) throw new ProjectFormatError('Tệp quá lớn.');
    const project = parseFileText(await file.text());
    st.persist();
    st.openProject(project);
    saveProject(project);
    st.notify(`Đã mở "${project.name}" (${project.order.length} thiết bị, ${project.connections.length} kết nối).`);
  } catch (e) {
    st.notify(e instanceof ProjectFormatError ? e.message : 'Không đọc được tệp.', 'error');
  }
}
