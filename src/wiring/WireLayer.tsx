import { memo, useMemo } from 'react';
import { getDef } from '../devices';
import { deviceBounds, sizeOf } from '../model/geometry';
import { pinWorld } from '../model/circuit';
import type { ViewMode } from '../model/types';
import { useStore } from '../store/useStore';
import { connectionPoints, manualRoute, secondHalf } from './paths';
import { pathD, routeWire } from './route';

/** Màu dây mặc định theo tên chân (L1 vàng, L2 xanh lá, L3 đỏ, N xanh dương, PE xanh lá sọc...), còn lại chọn ổn định theo mã dây. */
const PALETTE = ['#d6483c', '#2f7fd6', '#e6a700', '#1fa35c', '#8b5cf6', '#e2792b', '#0e9fb3', '#d6489c'];
export function wireColor(view: ViewMode, fromPin: string, toPin: string, id: string): string {
  if (view === 'schematic') return '#1b2333';
  const names = [fromPin, toPin].map((x) => x.toUpperCase());
  const has = (re: RegExp) => names.some((n) => re.test(n));
  if (has(/^L1$|^U$|^R$/)) return '#e6b800';
  if (has(/^L2$|^V$|^S$/)) return '#1fa35c';
  if (has(/^L3$|^W$|^T$/)) return '#d6483c';
  if (has(/^N$|^0V$|^-$|^DC-$|^M$|^BU$/)) return '#2f7fd6';
  if (has(/^PE$|^PE\d?$/)) return '#5aa02c';
  if (has(/^BN$|^\+$|^24V$|^DC\+$|^L\+$/)) return '#8a5a2b';
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Điểm giữa theo chiều dài của đường dây. */
function midOf(pts: { x: number; y: number }[]): { x: number; y: number } {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc + L >= total / 2 && L > 0) {
      const t = (total / 2 - acc) / L;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
    }
    acc += L;
  }
  return pts[0] ?? { x: 0, y: 0 };
}
const dcLabel = (w?: { volts?: number; amps?: number }) =>
  !w || w.volts === undefined ? null : `${w.volts.toFixed(Math.abs(w.volts) < 10 ? 2 : 1)} V · ${(w.amps ?? 0) < 1 ? `${((w.amps ?? 0) * 1000).toFixed((w.amps ?? 0) * 1000 < 10 ? 1 : 0)} mA` : `${(w.amps ?? 0).toFixed(2)} A`}`;
const wireClass = (w?: { phase: string; live: boolean; short: boolean; flow?: number }) =>
  !w ? '' : w.short ? ' sim short' : w.live ? ` sim live${(w.flow ?? 0) > 0.001 ? ' flowing' : ''} ph-${w.phase.replace('+', 'P').replace('-', 'M')}` : ' sim dead';

/**
 * Vẽ mọi dây của dự án trên một trang. Dữ liệu là danh sách kết nối dùng chung;
 * mỗi trang tự tính đường đi từ vị trí chân của mình, nên nối ở trang nào
 * thì trang kia tự có dây tương ứng mà không cần sao chép gì.
 */
export const WireLayer = memo(function WireLayer({ view }: { view: ViewMode }) {
  const project = useStore((s) => s.project);
  const selectedWireId = useStore((s) => s.selectedWireId);
  const wiring = useStore((s) => s.wiring);
  const simResult = useStore((s) => s.simResult);
  const radius = view === 'view2d' ? 8 : 0;
  const obstacles = useMemo(
    () =>
      project.order.map((id) =>
        deviceBounds(sizeOf(getDef(project.devices[id].type), view), project.layouts[view][id]),
      ),
    [project.order, project.devices, project.layouts, view],
  );

  const wires = useMemo(
    () =>
      project.connections.flatMap((c) => {
        const r = connectionPoints(project, view, c, obstacles);
        if (!r) return [];
        return [{ id: c.id, mid: midOf(r.pts), d: pathD(r.pts, radius), a: r.a, b: r.b, manual: r.manual, via: c.route?.[view] ?? [], dB: c.colorB && c.colorB !== c.color ? pathD(secondHalf(r.pts), radius) : null, colorB: c.colorB, custom: !!c.color || !!c.colorB, color: c.color ?? wireColor(view, c.from.pinId, c.to.pinId, c.id) }];
      }),
    [project, view, obstacles, radius],
  );

  let temp: string | null = null;
  if (wiring) {
    const a = pinWorld(project, view, wiring.from);
    if (a) {
      const hover = wiring.hover ? pinWorld(project, view, wiring.hover) : null;
      const end = hover ?? { pt: wiring.cursor };
      temp = wiring.points.length > 0 || wiring.manual
        ? pathD(manualRoute(a, end, wiring.points), radius)
        : pathD(routeWire(a, end), radius);
    }
  }

  return (
    <g className={`wires wires-${view}`}>
      {wires.map((w) => (
        <g key={w.id} data-wire-id={w.id} style={{ ['--wc' as string]: w.color, ['--wcb' as string]: w.colorB }} className={`wire-group${w.custom ? ' custom' : ''}${w.dB ? ' two-tone' : ''}${w.id === selectedWireId ? ' selected' : ''}${wireClass(simResult?.wires[w.id])}`}>
          <path className="wire-hit" d={w.d} />
          <path className="wire-casing" d={w.d} />
          <path className="wire" d={w.d} />
          <path className="wire-hl" d={w.d} />
          <path className="wire-flow" d={w.d} />
          {w.dB && <path className="wire wire-b" d={w.dB} />}
          {dcLabel(simResult?.wires[w.id]) && (
            <text className="wire-dc-label" x={w.mid.x} y={w.mid.y - 5} textAnchor="middle" fontSize={view === 'view2d' ? 11 : 10}>{dcLabel(simResult?.wires[w.id])}</text>
          )}
          <circle className="ferrule" cx={w.a.x} cy={w.a.y} r={4.2} />
          <circle className="ferrule" cx={w.b.x} cy={w.b.y} r={4.2} />
          {w.id === selectedWireId && w.via.map((p, i) => (
            <circle key={i} className="waypoint" data-waypoint={`${w.id}:${i}`} cx={p.x} cy={p.y} r={6} />
          ))}
        </g>
      ))}
      {wiring && wiring.points.map((p, i) => <circle key={`t${i}`} className="waypoint temp" cx={p.x} cy={p.y} r={4} />)}
      {temp && <path className="wire temp" d={temp} />}
    </g>
  );
});
