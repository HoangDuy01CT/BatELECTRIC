import { memo, useMemo } from 'react';
import { pinWorld } from '../model/circuit';
import type { ViewMode } from '../model/types';
import { useStore } from '../store/useStore';
import { manualRoute, secondHalf } from './paths';
import { layoutWires } from './layout';
import { buildNets, shortIfJoined } from './nets';
import { wireColor } from './colors';
import { pathD, routeWire } from './route';
import { getDef } from '../devices';
import { matePins } from './mates';

export { wireColor };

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

/** Dữ liệu vẽ của mọi dây trên một trang (dùng chung cho lớp bắt chạm và lớp hiển thị). */
function useWires(view: ViewMode) {
  const project = useStore((s) => s.project);
  const radius = view === 'view2d' ? 8 : 0;
  return useMemo(() => {
    const byId = new Map(project.connections.map((c) => [c.id, c]));
    return layoutWires(project, view).flatMap((lw) => {
      const c = byId.get(lw.id)!;
      return [{
        id: c.id, pts: lw.pts, tap: lw.tap, mid: midOf(lw.pts), net: buildNets(project).byConnection.get(c.id)?.name ?? '', cable: c.section ? `${c.section} mm²${c.length ? ` · ${c.length} m` : ''}` : '', d: pathD(lw.pts, radius, lw.hops), a: lw.a, b: lw.b, manual: lw.manual,
        via: c.route?.[view] ?? [],
        dB: c.colorB && c.colorB !== c.color ? pathD(secondHalf(lw.pts), radius) : null,
        colorB: c.colorB, custom: !!c.color || !!c.colorB,
        color: c.color ?? wireColor(view, c.from.pinId, c.to.pinId, c.id),
      }];
    });
  }, [project, view, radius]);
}

/**
 * Lớp bắt chạm của dây, vẽ DƯỚI thiết bị để không che chân và thân thiết bị:
 * bấm vào dây chỗ hở thì chọn dây, chỗ có thiết bị thì chọn thiết bị.
 */
export const WireHits = memo(function WireHits({ view }: { view: ViewMode }) {
  const wires = useWires(view);
  return (
    <g className={`wires wire-hits wires-${view}`}>
      {wires.map((w) => (
        <g key={w.id} data-wire-id={w.id}>
          <path className="wire-hit" d={w.d} />
        </g>
      ))}
    </g>
  );
});

/**
 * Lớp hiển thị dây, vẽ TRÊN thiết bị nên dây đi ngang qua thiết bị vẫn nhìn thấy.
 * Dữ liệu là danh sách kết nối dùng chung; mỗi trang tự tính đường đi từ vị trí chân
 * của mình, nên nối ở trang nào thì trang kia tự có dây tương ứng.
 */
export const WireLayer = memo(function WireLayer({ view }: { view: ViewMode }) {
  const project = useStore((s) => s.project);
  const selectedWireId = useStore((s) => s.selectedWireId);
  const extraWires = useStore((s) => s.extraWires);
  const labels = useStore((s) => s.wireLabels);
  const wiring = useStore((s) => s.wiring);
  const simResult = useStore((s) => s.simResult);
  const radius = view === 'view2d' ? 8 : 0;
  const wires = useWires(view);

  // chân có từ 2 dây trở lên: vẽ chấm nối
  const junctions = useMemo(() => {
    const n = new Map<string, { pt: { x: number; y: number }; n: number }>();
    for (const w of wires) {
      if (w.tap) {
        const k = `${w.b.x},${w.b.y}`;
        n.set(k, { pt: w.b, n: 2 + (n.get(k)?.n ?? 0) });
      }
      for (const pt of w.tap ? [w.a] : [w.a, w.b]) {
        const k = `${pt.x},${pt.y}`;
        const e = n.get(k);
        if (e) e.n++;
        else n.set(k, { pt, n: 1 });
      }
    }
    return [...n.values()].filter((e) => e.n >= 2).map((e) => e.pt);
  }, [wires]);

  let temp: string | null = null;
  let bad = false;
  // Gợi ý chân đối: làm nổi bật chân cùng tiếp điểm/cuộn dây ở đầu kia của chân đang kéo dây
  const mateHints: { x: number; y: number; id: string }[] = [];
  if (wiring && !wiring.tapFrom) {
    const dev = project.devices[wiring.from.deviceId];
    if (dev) {
      for (const m of matePins(getDef(dev.type).pins.map((p) => p.id), wiring.from.pinId)) {
        const w = pinWorld(project, view, { deviceId: dev.id, pinId: m });
        if (w) mateHints.push({ x: w.pt.x, y: w.pt.y, id: m });
      }
    }
  }
  if (wiring) {
    const a = wiring.tapFrom ? { pt: wiring.tapFrom.pt, side: undefined } : pinWorld(project, view, wiring.from);
    if (a) {
      const hover = wiring.hover ? pinWorld(project, view, wiring.hover) : null;
      const end = hover ?? { pt: wiring.tapTo?.pt ?? wiring.cursor };
      if (wiring.hover) bad = shortIfJoined(project, wiring.from, wiring.hover) !== null;
      temp = wiring.points.length > 0 || wiring.manual
        ? pathD(manualRoute(a, end, wiring.points), radius)
        : pathD(routeWire(a, end), radius);
    }
  }

  return (
    <g className={`wires wire-top wires-${view}`}>
      {wires.map((w) => (
        <g key={w.id} data-wire-id={w.id} style={{ ['--wc' as string]: w.color, ['--wcb' as string]: w.colorB }} className={`wire-group${w.custom ? ' custom' : ''}${w.dB ? ' two-tone' : ''}${w.id === selectedWireId || extraWires.includes(w.id) ? ' selected' : ''}${wireClass(simResult?.wires[w.id])}`}>
          <path className="wire-casing" d={w.d} />
          <path className="wire" d={w.d} />
          <path className="wire-hl" d={w.d} />
          <path className="wire-flow" d={w.d} />
          {w.dB && <path className="wire wire-b" d={w.dB} />}
          {dcLabel(simResult?.wires[w.id]) && (
            <text className="wire-dc-label" x={w.mid.x} y={w.mid.y - 5} textAnchor="middle" fontSize={view === 'view2d' ? 11 : 10}>{dcLabel(simResult?.wires[w.id])}</text>
          )}
          {labels !== 'off' && (labels === 'net' ? w.net : w.cable) && !dcLabel(simResult?.wires[w.id]) && (
            <text className="wire-tag" x={w.mid.x} y={w.mid.y - 5} textAnchor="middle" fontSize={10}>{labels === 'net' ? w.net : w.cable}</text>
          )}
          <circle className="ferrule" cx={w.a.x} cy={w.a.y} r={4.2} />
          {!w.tap && <circle className="ferrule" cx={w.b.x} cy={w.b.y} r={4.2} />}
          {w.id === selectedWireId && !extraWires.length && w.pts.slice(1, -1).map((p, i, arr) => {
            // tay nắm đoạn: giữa các đoạn không chạm chân, kéo để dời đoạn đó
            const q = arr[i + 1];
            const idx = i + 1;
            if (!q || idx < 1 || idx + 1 > w.pts.length - 2) return null;
            const horiz = p.y === q.y;
            if (!horiz && p.x !== q.x) return null;
            if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 16) return null;
            return (
              <rect key={`s${i}`} className={`seg-handle ${horiz ? 'h' : 'v'}`} data-seg={`${w.id}:${idx}`}
                x={(p.x + q.x) / 2 - (horiz ? 9 : 4)} y={(p.y + q.y) / 2 - (horiz ? 4 : 9)} width={horiz ? 18 : 8} height={horiz ? 8 : 18} rx={4} />
            );
          })}
          {w.id === selectedWireId && w.via.map((p, i) => (
            <circle key={i} className="waypoint" data-waypoint={`${w.id}:${i}`} cx={p.x} cy={p.y} r={6} />
          ))}
        </g>
      ))}
      {junctions.map((p, i) => <circle key={`j${i}`} className="junction" cx={p.x} cy={p.y} r={5.6} />)}
      {wiring && wiring.points.map((p, i) => <circle key={`t${i}`} className="waypoint temp" cx={p.x} cy={p.y} r={4} />)}
      {mateHints.map((m) => <circle key={`mate${m.id}`} className="mate-hint" cx={m.x} cy={m.y} r={13} />)}
      {wiring?.tapTo && <circle className="junction tap-target" cx={wiring.tapTo.pt.x} cy={wiring.tapTo.pt.y} r={7} />}
      {temp && <path className={`wire temp${bad ? ' bad' : ''}`} d={temp} />}
    </g>
  );
});
