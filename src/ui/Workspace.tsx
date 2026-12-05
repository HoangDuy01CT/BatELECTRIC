import { Diagram2D } from '../renderers/device2d/Diagram2D';
import { DiagramSchematic } from '../renderers/schematic/DiagramSchematic';
import { useStore } from '../store/useStore';
import { CanvasToolbar } from './CanvasToolbar';

export function Workspace() {
  const view = useStore((s) => s.view);
  const empty = useStore((s) => s.project.order.length === 0);
  const running = useStore((s) => s.sim !== null);

  return (
    <main className={`workspace${running ? ' is-running' : ''}`}>
      {view === 'view2d' ? <Diagram2D /> : <DiagramSchematic />}
      <div className="page-badge">{view === 'view2d' ? 'SƠ ĐỒ 2D' : 'SƠ ĐỒ NGUYÊN LÝ'}</div>
      <CanvasToolbar />
      {empty && (
        <div className="empty-hint">
          <strong>Không gian làm việc trống</strong>
          <span>Kéo thiết bị từ thư viện vào đây, hoặc bấm vào thiết bị để thêm.</span>
        </div>
      )}
    </main>
  );
}
