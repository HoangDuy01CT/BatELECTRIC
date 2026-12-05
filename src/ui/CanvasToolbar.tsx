import { useStore } from '../store/useStore';
import { WIRE_COLORS } from '../wiring/paths';
import { Icon } from './icons';

export function CanvasToolbar() {
  const view = useStore((s) => s.view);
  const zoom = useStore((s) => s.cameras[s.view].zoom);
  const running = useStore((s) => s.sim !== null);
  const hasSel = useStore((s) => s.selectedId !== null);
  const hasWire = useStore((s) => s.selectedWireId !== null);
  const wireMode = useStore((s) => s.wireMode);
  const wireColor = useStore((s) => s.wireColor);
  const wiringNow = useStore((s) => s.wiring !== null);
  const { setWireMode, setWireColor, cancelWire } = useStore.getState();
  const { rotateSelected, duplicateSelected, deleteSelected, zoomBy, fitView } = useStore.getState();
  void view;

  return (
    <div className="toolbar" role="toolbar" aria-label="Công cụ thao tác">
      <button className="icon-btn" onClick={rotateSelected} disabled={!hasSel || running} title="Xoay 90° (R)" aria-label="Xoay thiết bị">
        <Icon name="rotate" />
      </button>
      <button className="icon-btn" onClick={duplicateSelected} disabled={!hasSel || running} title="Nhân bản (Ctrl+D)" aria-label="Nhân bản thiết bị">
        <Icon name="copy" />
      </button>
      <button className="icon-btn danger" onClick={deleteSelected} disabled={(!hasSel && !hasWire) || running} title="Xoá (Delete)" aria-label="Xoá thiết bị hoặc dây">
        <Icon name="trash" />
      </button>
      <span className="sep" />
      <div className="seg" role="group" aria-label="Kiểu đi dây">
        <button
          className={`seg-btn${wireMode === 'auto' ? ' on' : ''}`}
          onClick={() => setWireMode('auto')}
          disabled={running}
          title="Đi dây tự động: kéo từ chân này sang chân kia, dây tự tìm đường tránh thiết bị"
        >
          Dây tự động
        </button>
        <button
          className={`seg-btn${wireMode === 'manual' ? ' on' : ''}`}
          onClick={() => setWireMode('manual')}
          disabled={running}
          title="Đi dây thủ công: bấm chân đầu, bấm từng điểm gấp khúc, rồi bấm chân cuối"
        >
          Dây thủ công
        </button>
      </div>
      <label className="wire-color" title="Màu dây cho dây mới">
        <span className="swatch" style={{ background: wireColor ?? 'conic-gradient(#e6b800,#1fa35c,#d6483c,#2f7fd6,#e6b800)' }} />
        <select
          value={wireColor ?? ''}
          onChange={(e) => setWireColor(e.target.value || null)}
          disabled={running}
          aria-label="Màu dây mới"
        >
          <option value="">Màu tự động</option>
          {WIRE_COLORS.map((c) => (
            <option key={c.value} value={c.value}>{c.name}</option>
          ))}
        </select>
      </label>
      {wiringNow && wireMode === 'manual' && (
        <button className="btn small" onClick={cancelWire}>Huỷ dây</button>
      )}
      <span className="sep" />
      <button className="icon-btn" onClick={() => zoomBy(1 / 1.25)} title="Thu nhỏ" aria-label="Thu nhỏ">
        <Icon name="zoomOut" />
      </button>
      <span className="zoom-pct" aria-live="polite">{Math.round(zoom * 100)}%</span>
      <button className="icon-btn" onClick={() => zoomBy(1.25)} title="Phóng to" aria-label="Phóng to">
        <Icon name="zoomIn" />
      </button>
      <button className="icon-btn" onClick={fitView} title="Căn vừa tất cả thiết bị" aria-label="Căn vừa màn hình">
        <Icon name="fit" />
      </button>
    </div>
  );
}
