import type { Camera, Point, Size } from './types';
import type { Bounds } from './geometry';

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;

export const clampZoom = (z: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

export function screenToWorld(p: Point, cam: Camera): Point {
  return { x: (p.x - cam.x) / cam.zoom, y: (p.y - cam.y) / cam.zoom };
}

/** Phóng to/thu nhỏ sao cho điểm màn hình `at` giữ nguyên vị trí trên không gian làm việc. */
export function zoomAt(cam: Camera, factor: number, at: Point): Camera {
  const zoom = clampZoom(cam.zoom * factor);
  const w = screenToWorld(at, cam);
  return { zoom, x: at.x - w.x * zoom, y: at.y - w.y * zoom };
}

/** Phần khung bị thanh công cụ nổi che (điện thoại): căn mạch vào vùng còn trống. */
export function toolInset(canvas: Size): { top: number; right: number } {
  if (canvas.w >= 900) return { top: 0, right: 0 };
  const portrait = canvas.h >= canvas.w;
  return { top: portrait ? 56 : 52, right: portrait ? 52 : 0 };
}

export function fitBounds(b: Bounds, canvas: Size, pad = canvas.w < 900 ? 14 : 60): Camera {
  const ins = toolInset(canvas);
  const w = canvas.w - ins.right;
  const h = canvas.h - ins.top;
  const zoom = clampZoom(Math.min((w - pad * 2) / b.w, (h - pad * 2) / b.h, 1.5));
  return {
    zoom,
    x: w / 2 - (b.x + b.w / 2) * zoom,
    y: ins.top + h / 2 - (b.y + b.h / 2) * zoom,
  };
}
