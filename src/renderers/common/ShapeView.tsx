import { memo, useEffect, useRef, type ReactNode } from 'react';
import type { Move, Paint, Shape, TextBind, Tf, ViewMode } from '../../model/types';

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

const BAND = ['#111111', '#8a4b1f', '#d9423a', '#e8812c', '#e8d02c', '#2f9e4f', '#2f6fd6', '#8a4fc8', '#8d9199', '#f2f2f2'];
const TOL_COL: Record<string, string> = { '0.5': '#2f9e4f', '1': '#8a4b1f', '2': '#d9423a', '5': '#d9a82a', '10': '#c0c4cc' };
/** Màu vòng thứ `i` của điện trở 4 vòng theo giá trị `r` (Ω) và sai số `tol` (%). */
export function resistorBand(i: number, r: number, tol: number): string {
  if (i === 3) return TOL_COL[String(tol)] ?? '#d9a82a';
  if (!(r > 0)) return BAND[0];
  let e = Math.floor(Math.log10(r)) - 1;
  let m = Math.round(r / Math.pow(10, e));
  if (m >= 100) { m = Math.round(m / 10); e += 1; }
  if (i === 0) return BAND[Math.floor(m / 10) % 10];
  if (i === 1) return BAND[m % 10];
  return e === -1 ? '#d9a82a' : e === -2 ? '#c0c4cc' : BAND[Math.max(0, Math.min(9, e))];
}
function ohm(v: number): string {
  const f = (x: number) => String(Math.round(x * 100) / 100);
  return v >= 1e6 ? `${f(v / 1e6)} MΩ` : v >= 1e3 ? `${f(v / 1e3)} kΩ` : `${f(v)} Ω`;
}

function boundText(bind: TextBind | undefined, fallback: string, params?: Record<string, string | number>, readout?: string): string {
  if (!bind) return fallback;
  let v: string | number | undefined = bind.src === 'readout' ? readout : params?.[bind.key ?? ''];
  if (v === undefined || v === '') return fallback;
  if (bind.fmt === 'ohm' && Number.isFinite(Number(v))) return `${bind.pre ?? ''}${ohm(Number(v))}${bind.suf ?? ''}`;
  if (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)))) {
    if (bind.dec !== undefined) v = Number(v).toFixed(bind.dec);
  }
  return `${bind.pre ?? ''}${v}${bind.suf ?? ''}`;
}

/** Góc xoay theo thông số (núm xoay): nội suy tuyến tính giữa a0 và a1. */
function rotation(shape: Shape, params?: Record<string, string | number>, angle?: number): string | undefined {
  const r = shape.rot;
  if (!r) return undefined;
  if (r.key === '@angle') return `rotate(${(angle ?? r.a0 ?? 0).toFixed(1)} ${r.cx} ${r.cy})`; // góc trục thật của động cơ bước / servo
  const n = Number(params?.[r.key]);
  const f = Math.max(0, Math.min(1, (Number.isFinite(n) ? n : 0) / r.max));
  return `rotate(${(r.a0 + (r.a1 - r.a0) * f).toFixed(1)} ${r.cx} ${r.cy})`;
}

const TF0 = [0, 0, 0, 1, 1];
const tfVec = (t: Tf | undefined): number[] => [t?.dx ?? 0, t?.dy ?? 0, t?.rot ?? 0, t?.sx ?? 1, t?.sy ?? 1];
/** Tư thế đích: cờ trạng thái riêng (vị trí công tắc xoay) trước, rồi tác động / nghỉ. */
function moveTarget(m: Move, active: boolean, flags?: Record<string, boolean>): number[] {
  if (m.flags && flags) for (const k of Object.keys(m.flags)) if (flags[k]) return tfVec(m.flags[k]);
  return tfVec(active ? m.on : m.off);
}
const moveAttr = (v: number[], cx: number, cy: number): string | undefined =>
  v.every((n, i) => Math.abs(n - TF0[i]) < 1e-3)
    ? undefined
    : `translate(${v[0].toFixed(2)} ${v[1].toFixed(2)}) translate(${cx} ${cy}) rotate(${v[2].toFixed(2)}) scale(${v[3].toFixed(3)} ${v[4].toFixed(3)}) translate(${-cx} ${-cy})`;
/** Nảy nhẹ khi tới nơi (easeOutBack), hoặc êm (easeInOut). */
const easeFn = (kind: 'spring' | 'smooth', p: number): number => {
  if (kind === 'smooth') return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const c1 = 2.2, c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

/** Bọc hình bằng nhóm có chuyển động mượt; chạy bằng requestAnimationFrame, không dựng lại React mỗi khung. */
function Moving({ move, active, flags, children }: { move: Move; active: boolean; flags?: Record<string, boolean>; children: ReactNode }) {
  const cx = move.cx ?? 0, cy = move.cy ?? 0;
  const target = moveTarget(move, active, flags);
  const key = target.join('|');
  const ref = useRef<SVGGElement>(null);
  const cur = useRef<number[]>(target);
  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    const from = [...cur.current];
    const to = target;
    if (from.every((n, i) => Math.abs(n - to[i]) < 1e-4)) return;
    const ms = move.ms ?? (move.ease === 'smooth' ? 260 : 220);
    const kind = move.ease ?? 'spring';
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = easeFn(kind, p);
      cur.current = from.map((n, i) => n + (to[i] - n) * e);
      const a = moveAttr(cur.current, cx, cy);
      if (a) g.setAttribute('transform', a);
      else g.removeAttribute('transform');
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <g ref={ref} transform={moveAttr(cur.current, cx, cy)}>
      {children}
    </g>
  );
}

/** Quay có quán tính: tăng tốc dần khi có điện, chạy đà rồi dừng hẳn khi mất điện; góc giữ nguyên khi dừng. */
function Spinning({ cx, cy, period, active, dir, speed, children }: { cx: number; cy: number; period: number; active: boolean; dir: number; speed: number; children: ReactNode }) {
  const ref = useRef<SVGGElement>(null);
  const st = useRef({ a: 0, w: 0, raf: 0, t: 0 });
  const target = active ? Math.max(-900, Math.min(900, (dir * 360 * Math.max(0.05, speed)) / period)) : 0;
  useEffect(() => {
    const s = st.current;
    cancelAnimationFrame(s.raf);
    s.t = 0;
    const tick = (now: number) => {
      const dt = s.t ? Math.min(0.1, (now - s.t) / 1000) : 0.016;
      s.t = now;
      const tau = Math.abs(target) >= Math.abs(s.w) ? 0.7 : 1.8;
      s.w += (target - s.w) * (1 - Math.exp(-dt / tau));
      if (target === 0 && Math.abs(s.w) < 1.5) s.w = 0;
      s.a = (s.a + s.w * dt) % 360;
      ref.current?.setAttribute('transform', `rotate(${s.a.toFixed(2)} ${cx} ${cy})`);
      if (target !== 0 || s.w !== 0) s.raf = requestAnimationFrame(tick);
    };
    s.raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(s.raf);
  }, [target, cx, cy]);
  useEffect(() => () => cancelAnimationFrame(st.current.raf), []);
  return (
    <g ref={ref} transform={`rotate(${st.current.a.toFixed(2)} ${cx} ${cy})`}>
      {children}
    </g>
  );
}

/** Vẽ một hình cơ bản từ dữ liệu khai báo thiết bị. */
export const ShapeView = memo(function ShapeView({ shape, active: activeAll, view, dir = 1, speed = 1, params, readout, bits, tripped = false, flags, angle }: Props) {
  const active = shape.btn ? !!bits?.[shape.btn - 1] : activeAll;
  const showHidden = (shape.show === 'on' && !active) || (shape.show === 'off' && active);
  if (showHidden && !shape.fade) return null;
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
    fill: shape.resBand !== undefined ? resistorBand(shape.resBand, Number(params?.r ?? 1000), Number(params?.tol ?? 5)) : sch && shape.t === 'text' ? schColor(paint.fill) : (paint.fill ?? 'none'),
    stroke: sch ? (schColor(paint.stroke) ?? 'none') : (paint.stroke ?? 'none'),
    strokeWidth: paint.sw ?? 1,
    strokeDasharray: shape.dash,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: shape.cls,
    transform: rotation(shape, params, angle),
    ...(shape.fade ? { style: { transition: `fill ${shape.fade}ms ease, stroke ${shape.fade}ms ease` } } : {}),
    ...(shape.btn ? { 'data-btn': shape.btn, style: { cursor: 'pointer' } } : {}),
  };

  // Chuyển động: chỉ chạy khi thiết bị đang hoạt động; tốc độ và chiều theo trạng thái mô phỏng.
  let anim: JSX.Element | null = null;
  if (active && shape.ripple && shape.t === 'circle') {
    const rp = shape.ripple;
    const dur = `${rp.period}s`;
    const begin = `${rp.delay ?? 0}s`;
    anim = (
      <>
        <animate attributeName="r" from={shape.r} to={shape.r * (rp.grow ?? 2.4)} dur={dur} begin={begin} repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.75;0" dur={dur} begin={begin} repeatCount="indefinite" />
      </>
    );
  } else if (active && shape.flicker) {
    anim = <animate attributeName="opacity" values="0;1;0.1;0.9;0.05;1;0.35;1;1" dur="1.2s" fill="freeze" />;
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

  let el: JSX.Element;
  switch (shape.t) {
    case 'rect':
      el = <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} {...common}>{anim}</rect>;
      break;
    case 'circle':
      el = <circle cx={shape.cx} cy={shape.cy} r={shape.r} {...common}>{anim}</circle>;
      break;
    case 'line':
      el = <line x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} {...common}>{anim}</line>;
      break;
    case 'path':
      el = <path d={shape.d} {...common}>{anim}</path>;
      break;
    case 'text':
      el = (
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
      break;
  }
  if (shape.spin) el = <Spinning cx={shape.spin.cx} cy={shape.spin.cy} period={shape.spin.period} active={active} dir={dir} speed={speed} children={el} />;
  if (shape.move) el = <Moving move={shape.move} active={active} flags={flags}>{el}</Moving>;
  if (shape.fade) el = <g style={{ opacity: showHidden ? 0 : 1, transition: `opacity ${shape.fade}ms ease`, pointerEvents: 'none' }}>{el}</g>;
  return el;
});
