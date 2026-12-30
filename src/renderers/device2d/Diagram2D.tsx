import { getDef } from '../../devices';
import { useStore } from '../../store/useStore';
import { Canvas } from '../common/Canvas';
import { useMemo } from 'react';
import { WireHits, WireLayer } from '../../wiring/WireLayer';
import { Device2D } from './Device2D';
import { PinLabels } from '../common/PinLabels';

/** Trang Sơ đồ 2D: đọc dữ liệu trung tâm và bố cục `view2d`. */
export function Diagram2D() {
  const project = useStore((s) => s.project);
  const selectedId = useStore((s) => s.selectedId);
  const wiring = useStore((s) => s.wiring);
  const chainFrom = useStore((s) => s.chainFrom);
  const simResult = useStore((s) => s.simResult);
  const linked = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const c of project.connections)
      for (const r of [c.from, c.to]) (m[r.deviceId] ??= []).push(r.pinId);
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...new Set(v)].join(',')]));
  }, [project.connections]);
  // Thiết bị đang chọn vẽ sau cùng để nằm trên cùng.
  const ids = selectedId && project.devices[selectedId]
    ? [...project.order.filter((i) => i !== selectedId), selectedId]
    : project.order;
  return (
    <Canvas view="view2d" className="ws-2d">
      <WireHits view="view2d" />
      {ids.map((id) => {
        const device = project.devices[id];
        return (
          <Device2D
            key={id}
            def={getDef(device.type)}
            device={device}
            placement={project.layouts.view2d[id]}
            selected={id === selectedId}
            linked={linked[id]}
            hot={wiring?.hover?.deviceId === id ? wiring.hover.pinId : null}
            source={wiring?.from.deviceId === id ? wiring.from.pinId : chainFrom?.deviceId === id ? chainFrom.pinId : null}
            status={simResult?.status[id]}
          />
        );
      })}
      <WireLayer view="view2d" />
      <PinLabels project={project} view="view2d" style={{ pinRadius: 5.5, pinFont: 9 }} />
    </Canvas>
  );
}
