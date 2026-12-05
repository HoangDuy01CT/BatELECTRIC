import { memo } from 'react';
import { DeviceNode, type NodeStyle } from '../common/DeviceNode';
import type { DeviceStatus } from '../../simulation/types';
import type { DeviceDef, DeviceInstance, Placement } from '../../model/types';

const STYLE_SCH: NodeStyle = { pinRadius: 4, pinFont: 10 };

interface Props {
  def: DeviceDef;
  device: DeviceInstance;
  placement: Placement;
  selected: boolean;
  active?: boolean;
  linked?: string;
  hot?: string | null;
  source?: string | null;
  status?: DeviceStatus;
}

/** Renderer Sơ đồ nguyên lý: ký hiệu điện theo quy ước. */
export const DeviceSymbol = memo(function DeviceSymbol(p: Props) {
  return <DeviceNode view="schematic" style={STYLE_SCH} {...p} />;
});
