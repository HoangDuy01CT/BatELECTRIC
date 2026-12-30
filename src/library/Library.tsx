import { APP_VERSION } from '../pwa';
import { viewportInfo } from '../viewportGuard';
import { useMemo, useRef, useState } from 'react';
import { CATEGORIES, DEVICES } from '../devices';
import type { DeviceDef } from '../model/types';
import { useStore } from '../store/useStore';
import { Icon } from '../ui/icons';
import { DEVICE_MIME } from './constants';
import { DeviceThumb } from './DeviceThumb';

/** Bỏ dấu tiếng Việt để tìm kiếm "contactor", "khoi dong tu", "den bao"... */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');

const haystack = (d: DeviceDef) => fold(`${d.name} ${d.en} ${d.type} ${d.prefix}`);

const SHORT: Record<string, string> = {
  protect: 'Đóng cắt, điều khiển',
  operator: 'Nút nhấn và công tắc',
  load: 'Tải điện',
  drive: 'Truyền động',
  sensor: 'Cảm biến',
  power: 'Nguồn điện',
  electronic: 'Điện tử',
  meter: 'Đo lường',
  pneumatic: 'Khí nén',
  wiring: 'Đấu nối',
  automation: 'Tự động hóa',
  hydraulic: 'Thủy lực',
};

interface Props {
  /** Gọi sau khi thêm thiết bị (đóng ngăn kéo trên điện thoại). */
  onAdded?: () => void;
  onClose?: () => void;
}

export function Library({ onAdded, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string>('');
  const scroller = useRef<HTMLDivElement>(null);
  const addDevice = useStore((s) => s.addDevice);

  const q = fold(query.trim());
  const groups = useMemo(
    () =>
      CATEGORIES.map((c) => ({
        ...c,
        items: DEVICES.filter((d) => d.category === c.id && (!q || haystack(d).includes(q))),
      })).filter((g) => g.items.length > 0),
    [q],
  );

  const goTo = (id: string) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-sec="${id}"]`);
    if (el && scroller.current) scroller.current.scrollTo({ top: el.offsetTop - 4, behavior: 'smooth' });
    setActive(id);
  };
  const onScroll = () => {
    const sc = scroller.current;
    if (!sc) return;
    let cur: string = groups[0]?.id ?? '';
    sc.querySelectorAll<HTMLElement>('[data-sec]').forEach((el) => {
      if (el.offsetTop <= sc.scrollTop + 24) cur = el.dataset.sec!;
    });
    setActive(cur);
  };
  const current = active || groups[0]?.id;

  return (
    <aside className="library" aria-label="Thư viện thiết bị">
      <div className="panel-head">
        <h2>Cẩm nang linh kiện</h2>
        {onClose && (
          <button className="icon-btn small" onClick={onClose} aria-label="Đóng thư viện">
            <Icon name="close" />
          </button>
        )}
      </div>
      <label className="search">
        <Icon name="search" size={16} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm thiết bị..."
          aria-label="Tìm thiết bị"
        />
        {query && (
          <button className="icon-btn small" onClick={() => setQuery('')} aria-label="Xoá tìm kiếm">
            <Icon name="close" size={14} />
          </button>
        )}
      </label>

      <div className="lib-body">
        <div className="lib-scroll" ref={scroller} onScroll={onScroll}>
          {groups.length === 0 && <p className="empty-note">Không tìm thấy thiết bị phù hợp.</p>}
          {groups.map((g) => (
            <section key={g.id} className="lib-group" data-sec={g.id}>
              <h3 className="lib-sec">
                <span>{g.name}</span>
              </h3>
              <div className="lib-items">
                {g.items.map((d) => (
                  <button
                    key={d.type}
                    className="lib-item"
                    draggable
                    title={`${d.name} — kéo vào không gian làm việc hoặc bấm để thêm`}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(DEVICE_MIME, d.type);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    onClick={() => {
                      addDevice(d.type);
                      onAdded?.();
                    }}
                  >
                    <span className="thumb">
                      <DeviceThumb def={d} />
                    </span>
                    <span className="lib-name">{d.name}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
        <nav className="lib-tabs" aria-label="Nhóm thiết bị">
          {groups.map((g) => (
            <button key={g.id} className={g.id === current ? 'on' : ''} onClick={() => goTo(g.id)}>
              {SHORT[g.id] ?? g.name}
            </button>
          ))}
        </nav>
      </div>
      <p className="lib-hint">
        <span className="app-version" style={{ display: 'block' }}>Phiên bản {APP_VERSION}</span>
        <span className="app-version" style={{ display: 'block', fontSize: 10 }}>{viewportInfo()}</span>
      </p>
    </aside>
  );
}
