import { useEffect, useRef, type DragEvent, type PointerEvent, type ReactNode } from 'react';
import { DEVICE_MIME } from '../../library/constants';
import { clampZoom, screenToWorld, zoomAt } from '../../model/camera';
import { parsePinKey } from '../../model/circuit';
import { snap } from '../../model/geometry';
import { BOX_BUTTONS, isInteractive, isMomentary } from '../../simulation/engine';
import type { Camera, Point, ViewMode } from '../../model/types';
import { useStore } from '../../store/useStore';
import { isEdgeTouch } from '../../viewportGuard';

type Gesture =
  | { kind: 'none' }
  | { kind: 'pan'; start: Point; cam0: Camera; moved: boolean }
  | { kind: 'drag'; id: string; off: Point; start: Point; moved: boolean }
  | { kind: 'wire'; start: Point }
  | { kind: 'wp'; id: string; index: number; moved: boolean }
  | { kind: 'input'; id: string; momentary: boolean }
  | { kind: 'pinch'; d0: number; c0: Point; cam0: Camera };

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const DRAG_THRESHOLD = 4;

interface Props {
  view: ViewMode;
  className?: string;
  children: ReactNode;
}

/**
 * Không gian làm việc dùng chung cho hai trang: lưới, kéo nền để di chuyển,
 * cuộn chuột / chụm hai ngón để phóng to thu nhỏ, kéo thiết bị, thả từ thư viện.
 * Mỗi trang giữ camera riêng trong store nên chuyển trang không mất vị trí đang xem.
 */
export function Canvas({ view, className = '', children }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const cam = useStore((s) => s.cameras[view]);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>({ kind: 'none' });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      useStore.getState().setCanvasSize({ w: r.width, h: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const at = { x: e.clientX - r.left, y: e.clientY - r.top };
      const st = useStore.getState();
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0015));
      st.setCamera(view, zoomAt(st.cameras[view], factor, at));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener('wheel', onWheel);
    };
  }, [view]);

  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    const pt = local(e);
    pointers.current.set(e.pointerId, pt);
    wrapRef.current!.setPointerCapture(e.pointerId);
    const st = useStore.getState();
    const cam0 = st.cameras[view];

    if (pointers.current.size === 2) {
      if (gesture.current.kind === 'wire') st.cancelWire();
      st.releaseMomentary();
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: 'pinch', d0: dist(a, b), c0: mid(a, b), cam0 };
      return;
    }
    if (pointers.current.size > 2) return;

    // Chạm sát mép màn hình (dễ trùng cử chỉ vuốt của iOS): chỉ kéo cuộn khung, không bắt đầu kéo thiết bị hay chân.
    if (isEdgeTouch(e.clientX, window.innerWidth, e.pointerType) && !st.wiring) {
      gesture.current = { kind: 'pan', start: pt, cam0, moved: false };
      return;
    }

    if (st.sim) {
      // Chế độ chạy mô phỏng: không sửa mạch, chỉ thao tác nút/công tắc.
      const devEl = (e.target as Element).closest('[data-device-id]');
      if (devEl && e.button === 0) {
        const id = devEl.getAttribute('data-device-id')!;
        const type = st.project.devices[id]?.type;
        if (type && isInteractive(type)) {
          if (type === 'relay_level') {
            // Rơ le mức nước: bấm để đổi mức nước (Cạn → Giữa → Đầy → Giữa → Cạn).
            st.simCycleLevel(id);
            st.select(id);
            gesture.current = { kind: 'none' };
            return;
          }
          if (type === 'selector3' || type === 'cam') {
            // Công tắc xoay: bấm nửa trái = lùi một vị trí, nửa phải = tiến một vị trí.
            const r = devEl.getBoundingClientRect();
            st.simStepPos(id, e.clientX < r.left + r.width / 2 ? -1 : 1);
            st.select(id);
            gesture.current = { kind: 'input', id: `${id}:spring`, momentary: true };
            return;
          }
          const momentary = isMomentary(type);
          let key = id;
          if (type in BOX_BUTTONS) {
            // Hộp nhiều nút: chỉ nhận thao tác khi bấm đúng vào một nút.
            const b = (e.target as Element).closest('[data-btn]')?.getAttribute('data-btn');
            if (!b) {
              st.select(id);
              gesture.current = { kind: 'none' };
              return;
            }
            key = `${id}:${b}`;
          }
          st.simInput(key, momentary ? true : !st.sim.inputs[key]);
          gesture.current = { kind: 'input', id: key, momentary };
          return;
        }
        st.select(id);
        gesture.current = { kind: 'none' };
        return;
      }
      gesture.current = { kind: 'pan', start: pt, cam0, moved: false };
      return;
    }
    const wpEl = (e.target as Element).closest('[data-waypoint]');
    if (wpEl && e.button === 0 && !st.wiring) {
      const [id, idx] = wpEl.getAttribute('data-waypoint')!.split(':');
      gesture.current = { kind: 'wp', id, index: Number(idx), moved: false };
      return;
    }
    const pinEl = (e.target as Element).closest('[data-device-pin]');
    const pinRef = pinEl ? parsePinKey(pinEl.getAttribute('data-device-pin')!) : null;
    if (st.wiring && st.wiring.manual && e.button === 0) {
      // Đang đi dây thủ công: bấm chân để kết thúc, bấm vùng trống để thêm điểm gấp khúc.
      const w = screenToWorld(pt, cam0);
      const from = st.wiring.from;
      if (pinRef && !(pinRef.deviceId === from.deviceId && pinRef.pinId === from.pinId)) {
        st.moveWire(w, pinRef);
        st.finishWire();
      } else if (!pinRef) {
        st.addWaypoint({ x: snap(w.x), y: snap(w.y) });
      }
      gesture.current = { kind: 'none' };
      return;
    }
    if (pinRef && e.button === 0 && st.chain && st.chainFrom && !st.sim) {
      // Nối liên tiếp: chân xuất phát đang được giữ, bấm chân khác là nối ngay.
      const from = st.chainFrom;
      const w = screenToWorld(pt, cam0);
      gesture.current = { kind: 'none' };
      if (pinRef.deviceId === from.deviceId && pinRef.pinId === from.pinId) {
        st.setChainFrom(null);
        return;
      }
      st.startWire(from, w);
      st.moveWire(w, pinRef);
      const res = st.finishWire();
      if (res === 'duplicate') st.notify('Hai chân này đã có dây nối với nhau.', 'info');
      return;
    }
    if (pinRef && e.button === 0) {
      st.startWire(pinRef, screenToWorld(pt, cam0));
      gesture.current = { kind: 'wire', start: pt };
      return;
    }
    const wireEl = (e.target as Element).closest('[data-wire-id]');
    if (wireEl && e.button === 0) {
      const wid = wireEl.getAttribute('data-wire-id')!;
      if (e.shiftKey || e.ctrlKey || e.metaKey || st.multiWire) st.toggleWire(wid);
      else st.selectWire(wid);
      gesture.current = { kind: 'none' };
      return;
    }
    const target = (e.target as Element).closest('[data-device-id]');
    if (target && e.button === 0) {
      const id = target.getAttribute('data-device-id')!;
      const pl = st.project.layouts[view][id];
      const w = screenToWorld(pt, cam0);
      st.select(id);
      gesture.current = { kind: 'drag', id, off: { x: w.x - pl.x, y: w.y - pl.y }, start: pt, moved: false };
    } else {
      gesture.current = { kind: 'pan', start: pt, cam0, moved: false };
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) {
      // Rê chuột (chưa bấm) khi đang đi dây thủ công: dây theo con trỏ và bắt chân.
      const st0 = useStore.getState();
      if (st0.wiring?.manual) {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-device-pin]');
        const ref = el ? parsePinKey(el.getAttribute('data-device-pin')!) : null;
        const from = st0.wiring.from;
        const hover = ref && !(ref.deviceId === from.deviceId && ref.pinId === from.pinId) ? ref : null;
        const w = screenToWorld(local(e), st0.cameras[view]);
        st0.moveWire({ x: snap(w.x), y: snap(w.y) }, hover);
      }
      return;
    }
    const pt = local(e);
    pointers.current.set(e.pointerId, pt);
    const g = gesture.current;
    const st = useStore.getState();

    if (g.kind === 'wp') {
      if (!g.moved) {
        g.moved = true;
        st.checkpoint();
      }
      const w = screenToWorld(pt, st.cameras[view]);
      st.moveWaypoint(g.id, g.index, { x: snap(w.x), y: snap(w.y) });
    } else if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const zoom = clampZoom(g.cam0.zoom * (dist(a, b) / g.d0));
      const c1 = mid(a, b);
      const wp = screenToWorld(g.c0, g.cam0);
      st.setCamera(view, { zoom, x: c1.x - wp.x * zoom, y: c1.y - wp.y * zoom });
    } else if (g.kind === 'wire') {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-device-pin]');
      const ref = el ? parsePinKey(el.getAttribute('data-device-pin')!) : null;
      const from = st.wiring?.from;
      const hover = ref && from && !(ref.deviceId === from.deviceId && ref.pinId === from.pinId) ? ref : null;
      st.moveWire(screenToWorld(pt, st.cameras[view]), hover);
    } else if (g.kind === 'drag') {
      if (!g.moved) {
        if (Math.hypot(pt.x - g.start.x, pt.y - g.start.y) < DRAG_THRESHOLD) return;
        g.moved = true;
        st.checkpoint(); // một mốc hoàn tác cho cả lần kéo
      }
      const w = screenToWorld(pt, st.cameras[view]);
      st.moveDevice(g.id, snap(w.x - g.off.x), snap(w.y - g.off.y));
    } else if (g.kind === 'pan') {
      const dx = pt.x - g.start.x;
      const dy = pt.y - g.start.y;
      if (!g.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      g.moved = true;
      st.setCamera(view, { ...g.cam0, x: g.cam0.x + dx, y: g.cam0.y + dy });
    }
  };

  const onPointerEnd = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (g.kind === 'input' && g.momentary) {
      if (g.id.endsWith(':spring')) useStore.getState().simSpringBack(g.id.slice(0, -7));
      else useStore.getState().simInput(g.id, false);
    }
    if (g.kind === 'wire') {
      const st = useStore.getState();
      if (e.type !== 'pointerup') st.cancelWire();
      else if (st.wiring?.hover) st.finishWire();
      else if (st.wiring?.manual) {
        // Thủ công: thả ở vùng trống = thêm điểm gấp khúc và đi tiếp.
        const pt = local(e);
        if (Math.hypot(pt.x - g.start.x, pt.y - g.start.y) > 12) {
          const w = screenToWorld(pt, st.cameras[view]);
          st.addWaypoint({ x: snap(w.x), y: snap(w.y) });
        }
      } else st.cancelWire();
    }
    // Bấm vào vùng trống (không kéo) thì bỏ chọn.
    if (g.kind === 'pan' && !g.moved && e.type === 'pointerup') useStore.getState().select(null);
    if (pointers.current.size === 0 || g.kind === 'pinch') gesture.current = { kind: 'none' };
  };

  const onDragOver = (e: DragEvent) => {
    if (e.dataTransfer.types.includes(DEVICE_MIME)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    }
  };

  const onDrop = (e: DragEvent) => {
    const type = e.dataTransfer.getData(DEVICE_MIME);
    if (!type) return;
    e.preventDefault();
    const st = useStore.getState();
    st.addDevice(type, screenToWorld(local(e), st.cameras[view]));
  };

  const t = `translate(${cam.x} ${cam.y}) scale(${cam.zoom})`;
  const gridId = `grid-${view}`;

  return (
    <div
      ref={wrapRef}
      className={`canvas ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <svg className="canvas-svg" width="100%" height="100%" role="img" aria-label="Không gian làm việc">
        <defs>
          <pattern id={`${gridId}-minor`} width={10} height={10} patternUnits="userSpaceOnUse" patternTransform={t}>
            <path d="M10 0H0V10" fill="none" className="grid-minor" strokeWidth={1 / cam.zoom} />
          </pattern>
          <pattern id={`${gridId}-major`} width={50} height={50} patternUnits="userSpaceOnUse" patternTransform={t}>
            <path d="M50 0H0V50" fill="none" className="grid-major" strokeWidth={1 / cam.zoom} />
          </pattern>
        </defs>
        {cam.zoom >= 0.6 && <rect width="100%" height="100%" fill={`url(#${gridId}-minor)`} />}
        <rect width="100%" height="100%" fill={`url(#${gridId}-major)`} />
        <g transform={t}>{children}</g>
      </svg>
    </div>
  );
}
