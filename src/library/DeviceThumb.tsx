import { memo } from 'react';
import { ShapeView } from '../renderers/common/ShapeView';
import type { DeviceDef } from '../model/types';

/** Hình thu nhỏ 2D của thiết bị dùng trong thư viện (cùng dữ liệu hình vẽ với trang Sơ đồ 2D). */
export const DeviceThumb = memo(function DeviceThumb({ def }: { def: DeviceDef }) {
  const { w, h } = def.size2d;
  return (
    <svg viewBox={`-12 -12 ${w + 24} ${h + 24}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {def.shapes2d.map((s, i) => (
        <ShapeView key={i} shape={s} active={false} view="view2d" />
      ))}
    </svg>
  );
});
