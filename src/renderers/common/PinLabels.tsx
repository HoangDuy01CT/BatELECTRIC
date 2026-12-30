import { memo } from 'react';
import { getDef } from '../../devices';
import { pinLabelOf } from '../../devices/models';
import { localToWorld, rotateSide, sizeOf } from '../../model/geometry';
import type { CircuitProject, Side, ViewMode } from '../../model/types';
import type { NodeStyle } from './DeviceNode';

export function labelAt(side: Side, x: number, y: number, r: number) {
  switch (side) {
    case 'top':
      return { x, y: y - r - 4, anchor: 'middle' as const };
    case 'bottom':
      return { x, y: y + r + 12, anchor: 'middle' as const };
    case 'left':
      return { x: x - r - 4, y: y + 3.5, anchor: 'end' as const };
    default:
      return { x: x + r + 4, y: y + 3.5, anchor: 'start' as const };
  }
}

/**
 * Nhãn chân vẽ SAU lớp dây để số hiệu tiếp điểm (13NO, A1, 1/L1...) không bị dây che.
 * Chữ có viền nền nên vẫn đọc được khi dây đi ngang qua.
 */
export const PinLabels = memo(function PinLabels({ project, view, style }: { project: CircuitProject; view: ViewMode; style: NodeStyle }) {
  return (
    <g className={`pin-labels pin-labels-${view}`} pointerEvents="none">
      {project.order.map((id) => {
        const device = project.devices[id];
        const placement = project.layouts[view][id];
        if (!device || !placement) return null;
        const def = getDef(device.type);
        const size = sizeOf(def, view);
        return def.pins.map((p) => {
          const local = view === 'view2d' ? p.pos2d : p.posSch;
          const w = localToWorld(local, size, placement);
          const l = labelAt(rotateSide(p.side, placement.rot), w.x, w.y, style.pinRadius);
          return (
            <text key={`${id}:${p.id}`} x={l.x} y={l.y} textAnchor={l.anchor} fontSize={style.pinFont} className="pin-label">
              {pinLabelOf(device, p.id, p.label)}
            </text>
          );
        });
      })}
    </g>
  );
});
