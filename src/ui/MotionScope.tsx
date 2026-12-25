import { useStore } from '../store/useStore';

/**
 * Đồ thị tốc độ (đường xanh, vg/ph) và góc trục (đường cam nét đứt, độ) theo thời gian của động cơ bước / servo.
 * Lấy từ `sim.scope` (tối đa 400 mẫu gần nhất, chỉ ghi lúc trục đang chuyển động).
 */
export function MotionScope({ id }: { id: string }) {
  const data = useStore((s) => s.sim?.scope?.[id]);
  const W = 300, H = 140, L = 38, R = 38, T = 10, B = 22;
  if (!data || data.length < 2) {
    return <p className="muted note">Chưa có dữ liệu: đồ thị hiện khi trục bắt đầu quay.</p>;
  }
  const t0 = data[0][0], t1 = Math.max(data[data.length - 1][0], t0 + 0.1);
  const vmax = Math.max(10, ...data.map((d) => Math.abs(d[1])));
  const pmax = Math.max(1, ...data.map((d) => Math.abs(d[2])));
  const pmin = Math.min(0, ...data.map((d) => d[2]));
  const pTop = Math.max(pmax, 1);
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const yv = (v: number) => T + (1 - (v + vmax) / (2 * vmax)) * (H - T - B);
  const yp = (a: number) => T + (1 - (a - pmin) / (pTop - pmin || 1)) * (H - T - B);
  const path = (f: (d: [number, number, number]) => number) => data.map((d, i) => `${i ? 'L' : 'M'}${x(d[0]).toFixed(1)} ${f(d).toFixed(1)}`).join(' ');
  const last = data[data.length - 1];
  return (
    <figure className="motion-scope" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Đồ thị tốc độ và góc theo thời gian">
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="none" stroke="currentColor" strokeOpacity="0.25" />
        <line x1={L} x2={W - R} y1={yv(0)} y2={yv(0)} stroke="currentColor" strokeOpacity="0.3" strokeDasharray="2 3" />
        <path d={path((d) => yv(d[1]))} fill="none" stroke="#2563eb" strokeWidth="1.8" />
        <path d={path((d) => yp(d[2]))} fill="none" stroke="#ea580c" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x={L - 4} y={T + 8} fontSize="8" textAnchor="end" fill="#2563eb">{Math.round(vmax)}</text>
        <text x={L - 4} y={H - B} fontSize="8" textAnchor="end" fill="#2563eb">{-Math.round(vmax)}</text>
        <text x={W - R + 4} y={T + 8} fontSize="8" fill="#ea580c">{Math.round(pTop)}°</text>
        <text x={W - R + 4} y={H - B} fontSize="8" fill="#ea580c">{Math.round(pmin)}°</text>
        <text x={L} y={H - 8} fontSize="8" fill="currentColor">{t0.toFixed(1)} s</text>
        <text x={W - R} y={H - 8} fontSize="8" textAnchor="end" fill="currentColor">{t1.toFixed(1)} s</text>
        <text x={W / 2} y={H - 8} fontSize="8" textAnchor="middle" fill="currentColor">thời gian</text>
      </svg>
      <figcaption className="muted note">
        <span style={{ color: '#2563eb' }}>━ tốc độ (vg/ph)</span> · <span style={{ color: '#ea580c' }}>┅ góc (°)</span> · hiện {Math.round(last[1])} vg/ph, {last[2].toFixed(1)}°
      </figcaption>
    </figure>
  );
}
