import { useStore } from '../store/useStore';
import { WIRE_COLORS } from '../wiring/paths';
import { Icon } from './icons';
import { useState } from 'react';
import { WirePicker, WireSample } from './WirePicker';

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
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <>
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
          title="Đi dây tự động: chọn chân kết nối A rồi chân kết nối B (hoặc kéo từ A sang B), dây tự tìm đường đi tránh thiết bị"
        >
          Đi dây tự động
        </button>
        <button
          className={`seg-btn${wireMode === 'manual' ? ' on' : ''}`}
          onClick={() => setWireMode('manual')}
          disabled={running}
          title="Đi dây thủ công: bấm chân đầu, tự bấm từng điểm gấp khúc để chọn đường đi, rồi bấm chân cuối"
        >
          Đi dây thủ công
        </button>
      </div>
      <button className="wire-color wire-color-btn" onClick={() => setPickerOpen(true)} disabled={running} title="Chọn màu dây cho dây mới" aria-label="Màu dây mới">
        <WireSample color={wireColor} size={0.55} />
        <span className="wc-label">{wireColor ? (WIRE_COLORS.find((c) => c.value === wireColor)?.name ?? 'Tuỳ chỉnh') : 'Màu tự động'}</span>
      </button>
      {pickerOpen && <WirePicker value={wireColor} autoLabel="Màu tự động theo tên chân" onPick={setWireColor} onClose={() => setPickerOpen(false)} />}
      {wiringNow && wireMode === 'manual' && (
        <button className="btn small" onClick={cancelWire}>Huỷ dây</button>
      )}
      <span className="sep zoom-inline" />
      <div className="zoom-group zoom-inline">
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
    </div>
    <div className="zoom-float" role="group" aria-label="Thu phóng">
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
    </>
  );
}
