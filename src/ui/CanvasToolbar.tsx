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
      <button className={`btn small${chain ? ' on' : ''}`} aria-pressed={chain} disabled={running} onClick={() => setChain(!chain)} title="Nối liên tiếp: nối xong, chân xuất phát vẫn được giữ; bấm các chân khác để nối tiếp nhiều dây từ một chân. Bấm lại chân đó hoặc vùng trống để thôi.">Nối liên tiếp</button>
      <button className={`btn small${multiWire ? ' on' : ''}`} aria-pressed={multiWire} onClick={() => setMultiWire(!multiWire)} title="Chọn nhiều dây: mỗi lần bấm dây là thêm hoặc bỏ khỏi tập chọn (hoặc giữ Shift/Ctrl). Sau đó đổi màu hoặc xoá cùng lúc.">Chọn nhiều dây</button>
      <select className="btn small" value={wireLabels} onChange={(e) => setWireLabels(e.target.value as 'off' | 'net' | 'cable')} aria-label="Nhãn trên dây" title="Nhãn hiện trên dây">
        <option value="off">Nhãn: tắt</option>
        <option value="net">Nhãn: tên mạng</option>
        <option value="cable">Nhãn: tiết diện</option>
      </select>
      <button className="btn small" onClick={() => setDialog('wiring')} title="Bảng đấu dây và kiểm tra lỗi đấu dây">Bảng dây</button>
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
