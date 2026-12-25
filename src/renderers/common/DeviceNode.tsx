import { BELT_GEOM, BELT_PUSH_AT } from '../../devices/belt';
import { memo } from 'react';
import { deviceBounds, localToWorld, rotateSide, sizeOf } from '../../model/geometry';
import type { DeviceStatus } from '../../simulation/types';
import type { DeviceDef, DeviceInstance, Placement, Side, ViewMode } from '../../model/types';
import { ShapeView } from './ShapeView';
import { pinLabelOf } from '../../devices/models';

export interface NodeStyle {
  pinRadius: number;
  pinFont: number;
}

export interface DeviceNodeProps {
  view: ViewMode;
  def: DeviceDef;
  device: DeviceInstance;
  placement: Placement;
  selected: boolean;
  active?: boolean;
  style: NodeStyle;
  /** Mã các chân đã có dây, cách nhau bằng dấu phẩy (chuỗi để memo so sánh ổn định). */
  linked?: string;
  /** Chân đang được rê tới khi kéo dây. */
  hot?: string | null;
  /** Chân xuất phát của dây đang kéo. */
  source?: string | null;
  /** Trạng thái khi đang mô phỏng. */
  status?: DeviceStatus;
}

function labelAt(side: Side, x: number, y: number, r: number) {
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
 * Một thiết bị trên một trang. Hình vẽ lấy từ định nghĩa thiết bị theo trang đang hiển thị;
 * dữ liệu (ID, ký hiệu, chân) luôn là dữ liệu trung tâm dùng chung.
 */
const METERS = new Set(['ammeter', 'wattmeter', 'cosphi', 'voltmeter']);
const fmtNum = (x: number, unit: string) => (x >= 100 ? `${Math.round(x)} ${unit}` : x >= 10 ? `${x.toFixed(1)} ${unit}` : `${x.toFixed(2)} ${unit}`);
/** Dòng điện / công suất của thiết bị khi mô phỏng, ví dụ "4.92 A · 2.2 kW · cos φ 0.80". */
function currentText(st: DeviceStatus): string {
  if (st.volts !== undefined) {
    const I = st.amps ?? 0;
    const V = Math.abs(st.volts);
    const p = [`${V.toFixed(V < 10 ? 2 : 1)} V`, I < 1 ? `${(I * 1000).toFixed(I * 1000 < 10 ? 1 : 0)} mA` : fmtNum(I, 'A')];
    if (st.watts) p.push(st.watts < 1 ? `${(st.watts * 1000).toFixed(0)} mW` : `${st.watts.toFixed(st.watts < 10 ? 2 : 1)} W`);
    return p.join(' · ');
  }
  const parts = [fmtNum(st.amps ?? 0, 'A')];
  if (st.watts) parts.push(st.watts >= 1000 ? `${(st.watts / 1000).toFixed(2)} kW` : `${Math.round(st.watts)} W`);
  if (st.pf && st.watts) parts.push(`cos φ ${st.pf.toFixed(2)}`);
  if (st.starting) parts.push('đang khởi động');
  return parts.join(' · ');
}

/** Thùng hàng của băng tải đa năng: vẽ theo vị trí thật trong mô phỏng, nghiêng cùng khung băng; kích thước theo cỡ thùng. */
function BeltBoxes({ belt }: { belt: { boxes: { f: number; w: number; h: number }[]; tilt: number; branch?: { f: number; w: number; h: number }[] } }) {
  const g = BELT_GEOM;
  const x0 = g.l + g.pad;
  const span = g.r - g.l - 2 * g.pad;
  const bx0 = g.l + g.pad + BELT_PUSH_AT * span - 20;
  const bspan = g.r - bx0 - 16;
  const pxH = (h: number) => Math.max(12, Math.min(52, h * 120));
  const crate = (key: string, cx: number, base: number, w: number, h: number, fill: string) => (
    <g key={key}>
      <rect x={cx - w / 2} y={base - h} width={w} height={h} rx={2} fill={fill} stroke="#6b4a1f" strokeWidth={1.2} />
      <rect x={cx - Math.min(5, w / 4)} y={base - h} width={Math.min(10, w / 2)} height={h} fill="#ecd29a" />
      <rect x={cx - w / 2 + 3} y={base - Math.min(12, h / 2)} width={Math.min(12, w / 3)} height={Math.min(8, h / 3)} rx={1} fill="#fff" stroke="#9a7b3d" strokeWidth={0.6} />
    </g>
  );
  return (
    <>
      {belt.branch?.map((b, i) => crate(`b${i}`, bx0 + 8 + b.f * bspan, 176, Math.max(10, b.w * bspan), Math.min(30, pxH(b.h)), '#d9a66a'))}
      <g transform={`rotate(${-belt.tilt} ${g.l} ${g.y + g.hh / 2})`} pointerEvents="none">
        {belt.boxes.map((b, i) => crate(`m${i}`, x0 + b.f * span, g.y, Math.max(10, b.w * span), pxH(b.h), '#c8975a'))}
      </g>
    </>
  );
}

export const DeviceNode = memo(function DeviceNode(props: DeviceNodeProps) {
  const { view, def, device, placement, selected, active = false, style, linked = '', hot = null, source = null, status } = props;
  const isActive = status ? status.active : active;
  const linkedSet = linked ? linked.split(',') : [];
  const size = sizeOf(def, view);
  const shapes = view === 'view2d' ? def.shapes2d : def.shapesSch;
  const cx = size.w / 2;
  const cy = size.h / 2;
  const bounds = deviceBounds(size, placement);

  return (
    <g
      data-device-id={device.id}
      className={`dev dev-${view}${selected ? ' is-selected' : ''}${isActive ? ' is-active' : ''}${status?.dir === -1 ? ' dir-rev' : ''}${status ? ' simulated' : ''}`}
    >
      <g transform={`translate(${placement.x} ${placement.y}) rotate(${placement.rot} ${cx} ${cy})`}>
        {selected && (
          <rect className="halo" x={-10} y={-10} width={size.w + 20} height={size.h + 20} rx={8} />
        )}
        <rect className="hit" x={-12} y={-12} width={size.w + 24} height={size.h + 24} fill="transparent" />
        <g className="shape-layer">
          {shapes.map((s, i) => (
            <ShapeView key={i} shape={s} active={isActive} view={view} dir={status?.dir} speed={status?.speed} params={device.params} readout={status?.readout} bits={status?.bits} tripped={status?.tripped} flags={status?.flags} angle={status?.angle} />
          ))}
          {view === 'view2d' && status?.belt && <BeltBoxes belt={status.belt} />}
        </g>
      </g>

      {def.pins.map((p) => {
        const local = view === 'view2d' ? p.pos2d : p.posSch;
        const w = localToWorld(local, size, placement);
        const side = rotateSide(p.side, placement.rot);
        const l = labelAt(side, w.x, w.y, style.pinRadius);
        return (
          <g
            key={p.id}
            className={`pin${linkedSet.includes(p.id) ? ' linked' : ''}${hot === p.id ? ' hot' : ''}${source === p.id ? ' source' : ''}`}
            data-device-pin={`${device.id}:${p.id}`}
          >
            <title>{`${device.tag} · chân ${pinLabelOf(device, p.id, p.label)}`}</title>
            <circle className="pin-hit" cx={w.x} cy={w.y} r={14} fill="transparent" />
            <circle className="pin-dot" cx={w.x} cy={w.y} r={style.pinRadius} />
            <text x={l.x} y={l.y} textAnchor={l.anchor} fontSize={style.pinFont} className="pin-label">
              {pinLabelOf(device, p.id, p.label)}
            </text>
          </g>
        );
      })}

      <text
        className="tag"
        x={bounds.x + bounds.w / 2}
        y={bounds.y - 28}
        textAnchor="middle"
        fontSize={13}
      >
        {device.tag}
        {status && <tspan className={`tag-status tone-${status.tone}`}>{`  ·  ${status.label}`}</tspan>}
      </text>
      {status && (status.trip || (typeof status.amps === 'number' && status.amps > 0) || status.volts !== undefined) && !METERS.has(device.type) && (
        <text
          className={`tag-amps${status.trip ? ' is-trip' : status.starting ? ' is-start' : ''}`}
          x={bounds.x + bounds.w / 2}
          y={bounds.y + bounds.h + 16}
          textAnchor="middle"
          fontSize={11}
        >
          {status.trip ? 'ĐÃ NHẢY – cần reset' : currentText(status)}
        </text>
      )}
      {status?.usage && (
        <text className="tag-usage" x={bounds.x + bounds.w / 2} y={bounds.y - 13} textAnchor="middle" fontSize={11}>
          {status.usage}
        </text>
      )}
    </g>
  );
});
