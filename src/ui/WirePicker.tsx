import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { WIRE_COLORS } from '../wiring/paths';

const PE = '#5aa02c';

/** Hình ruột đồng + vỏ dây thật (vỏ bóng, đầu tuốt lộ lõi đồng) như bảng chọn của SimuBus. */
export function WireSample({ color, size = 1 }: { color: string | null; size?: number }) {
  const uid = useId().replace(/:/g, '');
  const c = color ?? '#9aa3af';
  const w = 120 * size, h = 28 * size;
  return (
    <svg width={w} height={h} viewBox="0 0 120 28" aria-hidden="true" className="wire-sample">
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".45" />
          <stop offset=".35" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".28" />
        </linearGradient>
        <clipPath id={`c${uid}`}><rect x="2" y="4" width="78" height="20" rx="4" /></clipPath>
      </defs>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <line key={i} x1="78" x2="118" y1={9 + i * 1.3} y2={9 + i * 1.3} stroke={i % 2 ? '#c9957a' : '#e0b49a'} strokeWidth="1.2" />
      ))}
      <g clipPath={`url(#c${uid})`}>
        <rect x="2" y="4" width="78" height="20" fill={c} />
        {color === PE && <rect x="2" y="14" width="78" height="10" fill="#f2d600" />}
        <rect x="2" y="4" width="78" height="20" fill={`url(#g${uid})`} />
      </g>
      <rect x="2" y="4" width="78" height="20" rx="4" fill="none" stroke="#000" strokeOpacity=".25" />
    </svg>
  );
}

/** Hộp thoại "Chọn màu dây dẫn": ô màu có hình dây thật, màu tự động và màu tuỳ chỉnh. */
export function WirePicker({
  value, autoLabel, onPick, onClose,
}: { value: string | null; autoLabel: string; onPick: (c: string | null) => void; onClose: () => void }) {
  const [custom, setCustom] = useState(value && !WIRE_COLORS.some((c) => c.value === value) ? value : '#ff7a00');
  const pick = (c: string | null) => { onPick(c); onClose(); };
  return createPortal(
    <div className="modal-back sheet-modal" onClick={onClose} role="presentation">
      <div className="modal wire-picker" role="dialog" aria-label="Chọn màu dây dẫn" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Chọn màu dây dẫn</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Đóng">✕</button>
        </div>
        <button className={`wp-auto${value === null ? ' on' : ''}`} onClick={() => pick(null)}>{autoLabel}</button>
        <div className="wp-grid">
          {WIRE_COLORS.map((c) => (
            <button key={c.value} className={`wp-cell${value === c.value ? ' on' : ''}`} onClick={() => pick(c.value)} aria-label={c.name} title={c.name}>
              <WireSample color={c.value} />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
        <div className="wp-custom">
          <label>
            Tuỳ chỉnh màu dây
            <input type="color" value={custom} onChange={(e) => setCustom(e.target.value)} />
          </label>
          <WireSample color={custom} size={0.8} />
          <button className="btn small" onClick={() => pick(custom)}>Dùng màu này +</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
