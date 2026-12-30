import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { getDef } from '../devices';
import type { CircuitProject, ViewMode } from '../model/types';
import { DeviceNode, type NodeStyle } from '../renderers/common/DeviceNode';
import type { SimResult } from '../simulation/types';
import { GRADIENT_DEFS } from '../devices/gradients';
import { pathD } from '../wiring/route';
import { wireColor } from '../wiring/WireLayer';
import { secondHalf } from '../wiring/paths';
import { layoutWires } from '../wiring/layout';
import { PinLabels } from '../renderers/common/PinLabels';

const STYLE: Record<ViewMode, NodeStyle> = {
  view2d: { pinRadius: 5.5, pinFont: 9 },
  schematic: { pinRadius: 4, pinFont: 10 },
};
const BG: Record<ViewMode, string> = { view2d: '#f3f5f8', schematic: '#ffffff' };
export const VIEW_TITLE: Record<ViewMode, string> = { view2d: 'SƠ ĐỒ 2D', schematic: 'SƠ ĐỒ NGUYÊN LÝ' };

/** Cảnh tĩnh của một trang: dây + thiết bị, không có tương tác. */
function Scene({ project, view, result }: { project: CircuitProject; view: ViewMode; result: SimResult | null }) {
  const laid = new Map(layoutWires(project, view).map((w) => [w.id, w]));
  const linked: Record<string, string[]> = {};
  for (const c of project.connections) for (const r of [c.from, c.to]) (linked[r.deviceId] ??= []).push(r.pinId);
  return (
    <g id="scene">
      {project.order.map((id) => {
        const device = project.devices[id];
        return (
          <DeviceNode
            key={id}
            view={view}
            style={STYLE[view]}
            def={getDef(device.type)}
            device={device}
            placement={project.layouts[view][id]}
            selected={false}
            linked={[...new Set(linked[id] ?? [])].join(',')}
            status={result?.status[id]}
          />
        );
      })}
      <g className={`wires wires-${view}`}>
        {project.connections.flatMap((c) => {
          const lw = laid.get(c.id);
          if (!lw) return [];
          const rt = { pts: lw.pts, a: lw.a, b: lw.b };
          const a = { pt: rt.a };
          const b = { pt: rt.b };
          const d = pathD(rt.pts, view === 'view2d' ? 8 : 0, lw.hops);
          const w = result?.wires[c.id];
          const cls = !w ? '' : w.short ? ' sim short' : w.live ? ` sim live ph-${w.phase.replace('+', 'P').replace('-', 'M')}` : ' sim dead';
          return [
            <g key={c.id} className={`wire-group${cls}${c.colorB && c.colorB !== c.color ? ' two-tone' : ''}`} style={{ ['--wc' as string]: c.color ?? wireColor(view, c.from.pinId, c.to.pinId, c.id), ['--wcb' as string]: c.colorB }}>
              <path className="wire-casing" d={d} />
              <path className="wire" d={d} />
              <path className="wire-hl" d={d} />
              {c.colorB && c.colorB !== c.color && <path className="wire wire-b" d={pathD(secondHalf(rt.pts), view === 'view2d' ? 8 : 0)} />}
              <circle className="ferrule" cx={a.pt.x} cy={a.pt.y} r={4.2} />
              <circle className="ferrule" cx={b.pt.x} cy={b.pt.y} r={4.2} />
            </g>,
          ];
        })}
      </g>
      <PinLabels project={project} view={view} style={STYLE[view]} />
    </g>
  );
}

const COPY_PROPS = [
  'fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap',
  'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'paint-order', 'display',
];

function inlineStyles(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  let style = '';
  for (const p of COPY_PROPS) style += `${p}:${cs.getPropertyValue(p)};`;
  dst.setAttribute('style', style);
  dst.removeAttribute('class');
  for (let i = 0; i < src.children.length; i++) inlineStyles(src.children[i], dst.children[i]);
}

export interface RenderedSvg {
  svg: string;
  width: number;
  height: number;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Dựng một trang thành SVG độc lập (kiểu dáng đã nhúng sẵn) kèm tiêu đề dự án. */
export function renderViewToSvg(project: CircuitProject, view: ViewMode, result: SimResult | null = null): RenderedSvg {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:10px;height:10px;overflow:hidden;pointer-events:none';
  host.className = view === 'view2d' ? 'ws-2d' : 'ws-sch';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() =>
      root.render(
        <svg xmlns="http://www.w3.org/2000/svg" width={10} height={10}>
          <Scene project={project} view={view} result={result} />
        </svg>,
      ),
    );
    const scene = host.querySelector('#scene') as SVGGElement;
    const clone = scene.cloneNode(true) as SVGGElement;
    inlineStyles(scene, clone);
    clone.querySelectorAll('.hit,.halo,.pin-hit,title,.wire-hit').forEach((n) => n.remove());
    const bb = scene.getBBox();
    const pad = 40;
    const head = 56;
    const x = bb.x - pad;
    const y = bb.y - pad - head;
    const w = Math.max(bb.width + pad * 2, 600);
    const h = bb.height + pad * 2 + head + 20;
    const date = new Date().toLocaleDateString('vi-VN');
    const body = new XMLSerializer().serializeToString(clone);
    const empty = project.order.length === 0 ? `<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" fill="#98a0ad" font-size="18">Trang này chưa có thiết bị</text>` : '';
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">` +
      `<defs>${GRADIENT_DEFS}</defs>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${BG[view]}"/>` +
      `<text x="${x + 20}" y="${y + 30}" fill="#a56a00" font-family="Arial, sans-serif" font-size="20" font-weight="800">BATELECTRIC · ${esc(project.name)}</text>` +
      `<text x="${x + 20}" y="${y + 50}" fill="#5b6676" font-family="Arial, sans-serif" font-size="13">${VIEW_TITLE[view]} · ${project.order.length} thiết bị · ${project.connections.length} kết nối · ${date}</text>` +
      `<line x1="${x + 20}" y1="${y + head - 2}" x2="${x + w - 20}" y2="${y + head - 2}" stroke="#a56a00" stroke-opacity="0.4"/>` +
      body +
      empty +
      `</svg>`;
    return { svg, width: w, height: h };
  } finally {
    root.unmount();
    host.remove();
  }
}

function loadImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không dựng được ảnh'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

async function rasterize(r: RenderedSvg, opt: { print: boolean }): Promise<HTMLCanvasElement> {
  const img = await loadImage(r.svg);
  const scale = Math.min(4096 / r.width, 4096 / r.height, Math.max(2, 1800 / r.width));
  const c = document.createElement('canvas');
  c.width = Math.round(r.width * scale);
  c.height = Math.round(r.height * scale);
  const ctx = c.getContext('2d')!;
  // Bản in: đảo sáng/tối, giữ nguyên màu sắc, để in ra giấy trắng đỡ tốn mực.
  if (opt.print) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.filter = 'invert(1) hue-rotate(180deg)';
  }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Không tạo được tệp'))), type, q));

export async function exportPng(project: CircuitProject, view: ViewMode, result: SimResult | null): Promise<Blob> {
  return toBlob(await rasterize(renderViewToSvg(project, view, result), { print: false }), 'image/png');
}

export async function exportPdfPages(project: CircuitProject, result: SimResult | null) {
  const pages = [];
  for (const view of ['view2d', 'schematic'] as const) {
    const c = await rasterize(renderViewToSvg(project, view, result), { print: true });
    const blob = await toBlob(c, 'image/jpeg', 0.92);
    pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height });
  }
  return pages;
}
