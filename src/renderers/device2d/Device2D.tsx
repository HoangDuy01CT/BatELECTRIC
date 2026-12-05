import { memo } from 'react';
import { DeviceNode, type NodeStyle } from '../common/DeviceNode';
import type { DeviceStatus } from '../../simulation/types';
import type { DeviceDef, DeviceInstance, Placement } from '../../model/types';

const STYLE_2D: NodeStyle = { pinRadius: 5.5, pinFont: 9 };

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

/** Renderer Sơ đồ 2D: hình dáng thiết bị thực tế. */
export const Device2D = memo(function Device2D(p: Props) {
  return <DeviceNode view="view2d" style={STYLE_2D} {...p} />;
});
