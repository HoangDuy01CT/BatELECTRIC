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
  const wireLabels = useStore((s) => s.wireLabels);
  const chain = useStore((s) => s.chain);
  const multiWire = useStore((s) => s.multiWire);
  const wiringNow = useStore((s) => s.wiring !== null);
  const { setWireMode, setWireColor, cancelWire, setWireLabels, setChain, setMultiWire, setDialog } = useStore.getState();
  const { rotateSelected, duplicateSelected, deleteSelected, zoomBy, fitView } = useStore.getState();
  void view;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [popOpen, setPopOpen] = useState(false);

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
      <button className={`btn small gear-btn${popOpen ? ' on' : ''}`} aria-expanded={popOpen} aria-haspopup="dialog" onClick={() => setPopOpen(!popOpen)} title="Cài đặt đi dây: kiểu đi dây, màu, nối liên tiếp, chọn nhiều dây, nhãn, bảng dây">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
        <span className="gear-label">{wireMode === 'manual' ? 'Vẽ đường' : 'Kéo dây'}</span>
      </button>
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
    {popOpen && (
      <div className="wire-pop" role="dialog" aria-label="Cài đặt đi dây">
        <div className="pop-head"><b>Cài đặt đi dây</b><button className="icon-btn small" onClick={() => setPopOpen(false)} aria-label="Đóng"><Icon name="close" /></button></div>
        <div className="pop-row">
          <span className="pop-label">Kiểu đi dây</span>
          <div className="seg" role="group" aria-label="Kiểu đi dây">
            <button className={`seg-btn${wireMode === 'auto' ? ' on' : ''}`} onClick={() => setWireMode('auto')} disabled={running} title="Kéo từ chân này sang chân kia, dây tự tìm đường tránh thiết bị">Kéo dây</button>
            <button className={`seg-btn${wireMode === 'manual' ? ' on' : ''}`} onClick={() => setWireMode('manual')} disabled={running} title="Tự bấm từng điểm gấp khúc để chọn đường đi của dây">Vẽ đường</button>
          </div>
        </div>
        <div className="pop-row">
          <span className="pop-label">Màu dây mới</span>
          <button className="wire-color wire-color-btn" onClick={() => setPickerOpen(true)} disabled={running} aria-label="Màu dây mới">
            <WireSample color={wireColor} size={0.55} />
            <span className="wc-label">{wireColor ? (WIRE_COLORS.find((c) => c.value === wireColor)?.name ?? 'Tuỳ chỉnh') : 'Màu tự động'}</span>
          </button>
        </div>
        <div className="pop-row">
          <span className="pop-label">Nối liên tiếp</span>
          <button className={`switch${chain ? ' on' : ''}`} role="switch" aria-checked={chain} disabled={running} onClick={() => setChain(!chain)} title="Nối xong, chân xuất phát vẫn được giữ để bấm tiếp các chân khác"><i /></button>
        </div>
        <div className="pop-row">
          <span className="pop-label">Chọn nhiều dây</span>
          <button className={`switch${multiWire ? ' on' : ''}`} role="switch" aria-checked={multiWire} onClick={() => setMultiWire(!multiWire)} title="Mỗi lần bấm dây là thêm hoặc bỏ khỏi tập chọn"><i /></button>
        </div>
        <div className="pop-row">
          <span className="pop-label">Nhãn trên dây</span>
          <select className="btn small" value={wireLabels} onChange={(e) => setWireLabels(e.target.value as 'off' | 'net' | 'cable')} aria-label="Nhãn trên dây">
            <option value="off">Tắt</option>
            <option value="net">Tên mạng</option>
            <option value="cable">Tiết diện</option>
          </select>
        </div>
        <div className="pop-row">
          <span className="pop-label">Bảng đấu dây</span>
          <button className="btn small" onClick={() => { setPopOpen(false); setDialog('wiring'); }}>Mở bảng</button>
        </div>
        <p className="pop-hint">Kéo từ thân dây ra chân để rẽ nhánh; kéo ô vàng để dời đoạn dây.</p>
      </div>
    )}
    {pickerOpen && <WirePicker value={wireColor} autoLabel="Màu tự động theo tên chân" onPick={setWireColor} onClose={() => setPickerOpen(false)} />}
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
