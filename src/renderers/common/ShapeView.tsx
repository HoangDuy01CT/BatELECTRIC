import { memo } from 'react';
import type { Paint, Shape, TextBind, ViewMode } from '../../model/types';

const SCH_INK = '#1b2333';

/** Trên nền sáng của trang nguyên lý, màu nét sáng (dành cho nền tối) được đổi sang mực sẫm. */
function schColor(c: string | undefined): string | undefined {
  if (!c) return c;
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) return c;
  if (c.toLowerCase() === '#f2c230') return '#d97706';
  const n = parseInt(m[1], 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  if (lum < 0.6) return c;
  return lum < 0.8 ? '#64748b' : SCH_INK;
}

interface Props {
  shape: Shape;
  /** Thiết bị đang hoạt động (dùng ở giai đoạn mô phỏng). Giai đoạn 1 luôn là false. */
  active: boolean;
  view?: ViewMode;
  /** Chiều và tốc độ quay lấy từ trạng thái mô phỏng. */
  dir?: 1 | -1;
  speed?: number;
  /** Thông số thiết bị và số đọc mô phỏng, dùng cho chữ động (`bind`). */
  params?: Record<string, string | number>;
  readout?: string;
  /** Trạng thái nhấn từng nút của thiết bị nhiều nút (theo `shape.btn`). */
  bits?: boolean[];
  /** Thiết bị đã nhảy / đứt (cờ báo nhảy, dây chì đứt). */
  tripped?: boolean;
  /** Cờ trạng thái phụ (xem DeviceStatus.flags). */
  flags?: Record<string, boolean>;
  /** Góc trục (độ) của động cơ bước / servo, dùng cho hình có `rot.key === '@angle'`. */
  angle?: number;
}

function boundText(bind: TextBind | undefined, fallback: string, params?: Record<string, string | number>, readout?: string): string {
  if (!bind) return fallback;
  let v: string | number | undefined = bind.src === 'readout' ? readout : params?.[bind.key ?? ''];
  if (v === undefined || v === '') return fallback;
  if (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))) {
    if (bind.dec !== undefined) v = Number(v).toFixed(bind.dec);
  }
  return `${bind.pre ?? ''}${v}${bind.suf ?? ''}`;
}

/** Góc xoay theo thông số (núm xoay): nội suy tuyến tính giữa a0 và a1. */
function rotation(shape: Shape, params?: Record<string, string | number>, angle?: number): string | undefined {
  const r = shape.rot;
  if (!r) return undefined;
  if (r.key === '@angle') return `rotate(${(angle ?? 0).toFixed(1)} ${r.cx} ${r.cy})`; // góc trục thật của động cơ bước / servo
  const n = Number(params?.[r.key]);
  const f = Math.max(0, Math.min(1, (Number.isFinite(n) ? n : 0) / r.max));
  return `rotate(${(r.a0 + (r.a1 - r.a0) * f).toFixed(1)} ${r.cx} ${r.cy})`;
}

/** Vẽ một hình cơ bản từ dữ liệu khai báo thiết bị. */
export const ShapeView = memo(function ShapeView({ shape, active: activeAll, view, dir = 1, speed = 1, params, readout, bits, tripped = false, flags, angle }: Props) {
  const active = shape.btn ? !!bits?.[shape.btn - 1] : activeAll;
  if (shape.show === 'on' && !active) return null;
  if (shape.show === 'off' && active) return null;
  if (shape.show === 'trip' && !tripped) return null;
  if (shape.show === 'ok' && tripped) return null;
  if (shape.show === 'fwd' && !(active && dir === 1)) return null;
  if (shape.show === 'rev' && !(active && dir === -1)) return null;
  if (shape.when) {
    const v = String(params?.[shape.when.key] ?? '');
    if (shape.when.is && !shape.when.is.includes(v)) return null;
    if (shape.when.not && shape.when.not.includes(v)) return null;
    if (shape.when.gte !== undefined || shape.when.lt !== undefined) {
      const n = Number(params?.[shape.when.key]);
      const x = Number.isFinite(n) ? n : 0;
      if (shape.when.gte !== undefined && x < shape.when.gte) return null;
      if (shape.when.lt !== undefined && x >= shape.when.lt) return null;
    }
  }
  if (shape.flag && !flags?.[shape.flag]) return null;
  if (shape.noflag && flags?.[shape.noflag]) return null;

  const paint: Paint = active && shape.on ? { ...shape, ...shape.on } : shape;
  const sch = view === 'schematic';
  const common = {
    fill: sch && shape.t === 'text' ? schColor(paint.fill) : (paint.fill ?? 'none'),
    stroke: sch ? (schColor(paint.stroke) ?? 'none') : (paint.stroke ?? 'none'),
    strokeWidth: paint.sw ?? 1,
    strokeDasharray: shape.dash,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: shape.cls,
    transform: rotation(shape, params, angle),
    ...(shape.btn ? { 'data-btn': shape.btn, style: { cursor: 'pointer' } } : {}),
  };

  // Chuyển động: chỉ chạy khi thiết bị đang hoạt động; tốc độ và chiều theo trạng thái mô phỏng.
  let anim: JSX.Element | null = null;
  if (active && shape.spin) {
    const { cx, cy, period } = shape.spin;
    anim = (
      <animateTransform
        attributeName="transform"
        type="rotate"
        from={`0 ${cx} ${cy}`}
        to={`${dir * 360} ${cx} ${cy}`}
        dur={`${(period / Math.max(0.05, speed)).toFixed(3)}s`}
        repeatCount="indefinite"
      />
    );
  } else if (active && shape.slide) {
    // Băng tải: vật đi từ đầu này sang đầu kia theo chiều quay, hiện dần rồi mờ dần ở hai đầu.
    const { dx, period } = shape.slide;
    const dur = `${(period / Math.max(0.05, speed)).toFixed(3)}s`;
    const a = (-dx / 2) * dir, b = (dx / 2) * dir;
    anim = (
      <>
        <animateTransform attributeName="transform" type="translate" from={`${a} 0`} to={`${b} 0`} dur={dur} repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.88;1" dur={dur} repeatCount="indefinite" />
      </>
    );
  } else if (active && shape.shake) {
    const a = shape.shake;
    anim = (
      <animateTransform
        attributeName="transform"
        type="translate"
        values={`0 0; ${a} ${-a}; ${-a} ${a}; ${a} ${a}; ${-a} ${-a}; 0 0`}
        dur="0.18s"
        repeatCount="indefinite"
      />
    );
  }

  switch (shape.t) {
    case 'rect':
      return <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} {...common}>{anim}</rect>;
    case 'circle':
      return <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...common}>{anim}</circle>;
    case 'line':
      return <line x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} {...common}>{anim}</line>;
    case 'path':
      return <path d={shape.d} {...common}>{anim}</path>;
    case 'text':
      return (
        <text
          x={shape.x}
          y={shape.y}
          fontSize={shape.size ?? 12}
          fontWeight={shape.weight ?? 400}
          textAnchor={shape.anchor ?? 'middle'}
          fill={sch ? (schColor(paint.fill) ?? SCH_INK) : (paint.fill ?? '#e4e7ec')}
          className="shape-text"
        >
          {boundText(shape.bind, shape.text, params, readout)}
        </text>
      );
  }
});
