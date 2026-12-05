import type { Camera, Point, Size } from './types';
import type { Bounds } from './geometry';

export const MIN_ZOOM = 0.2;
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

export function fitBounds(b: Bounds, canvas: Size, pad = 60): Camera {
  const zoom = clampZoom(Math.min((canvas.w - pad * 2) / b.w, (canvas.h - pad * 2) / b.h, 1.5));
  return {
    zoom,
    x: canvas.w / 2 - (b.x + b.w / 2) * zoom,
    y: canvas.h / 2 - (b.y + b.h / 2) * zoom,
  };
}
