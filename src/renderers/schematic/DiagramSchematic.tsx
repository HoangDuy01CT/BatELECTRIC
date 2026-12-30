import { getDef } from '../../devices';
import { useStore } from '../../store/useStore';
import { Canvas } from '../common/Canvas';
import { useMemo } from 'react';
import { WireHits, WireLayer } from '../../wiring/WireLayer';
import { DeviceSymbol } from './DeviceSymbol';
import { PinLabels } from '../common/PinLabels';

/** Trang Sơ đồ nguyên lý: cùng dữ liệu trung tâm, bố cục `schematic` riêng. */
export function DiagramSchematic() {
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
  const ids = selectedId && project.devices[selectedId]
    ? [...project.order.filter((i) => i !== selectedId), selectedId]
    : project.order;
  return (
    <Canvas view="schematic" className="ws-sch">
      <WireHits view="schematic" />
      {ids.map((id) => {
        const device = project.devices[id];
        return (
          <DeviceSymbol
            key={id}
            def={getDef(device.type)}
            device={device}
            placement={project.layouts.schematic[id]}
            selected={id === selectedId}
            linked={linked[id]}
            hot={wiring?.hover?.deviceId === id ? wiring.hover.pinId : null}
            source={wiring?.from.deviceId === id ? wiring.from.pinId : chainFrom?.deviceId === id ? chainFrom.pinId : null}
            status={simResult?.status[id]}
          />
        );
      })}
      <WireLayer view="schematic" />
      <PinLabels project={project} view="schematic" style={{ pinRadius: 4, pinFont: 10 }} />
    </Canvas>
  );
}
