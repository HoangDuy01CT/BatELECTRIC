/** Bảng gradient dùng chung để vẽ thiết bị 2D có khối, bóng như ứng dụng SimuBus. */
export const G = {
  copper: 'url(#bx-copper)',
  metal: 'url(#bx-metal)',
  black: 'url(#bx-black)',
  red: 'url(#bx-red)',
  green: 'url(#bx-green)',
  yellow: 'url(#bx-yellow)',
  blue: 'url(#bx-blue)',
  white: 'url(#bx-white)',
  grey: 'url(#bx-grey)',
  handle: 'url(#bx-handle)',
  glass: 'url(#bx-glass)',
  motor: 'url(#bx-motor)',
  tube: 'url(#bx-tube)',
  teal: 'url(#bx-teal)',
  navy: 'url(#bx-navy)',
  gloss: 'url(#bx-gloss)',
};

const stops = (s: [number, string][]) => s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
const lin = (id: string, s: [number, string][], x2 = 0, y2 = 1) =>
  `<linearGradient id="bx-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
const rad = (id: string, s: [number, string][]) =>
  `<radialGradient id="bx-${id}" cx="0.38" cy="0.32" r="0.75">${stops(s)}</radialGradient>`;

export const GRADIENT_DEFS =
  rad('copper', [[0, '#f7b873'], [0.55, '#c8742b'], [1, '#7d3f12']]) +
  lin('metal', [[0, '#f7f8fa'], [0.5, '#cfd3da'], [1, '#98a0ab']]) +
  lin('black', [[0, '#555860'], [0.45, '#25272c'], [1, '#101114']]) +
  rad('red', [[0, '#ffb3a8'], [0.5, '#e5382e'], [1, '#8a1511']]) +
  rad('green', [[0, '#b9f6c9'], [0.5, '#2fb45c'], [1, '#11632f']]) +
  rad('yellow', [[0, '#fff2a8'], [0.5, '#e0b020'], [1, '#7a5a08']]) +
  rad('blue', [[0, '#bcdcff'], [0.5, '#3b82d6'], [1, '#123f80']]) +
  lin('white', [[0, '#ffffff'], [1, '#dde2e9']]) +
  lin('grey', [[0, '#e6e9ee'], [1, '#b4bbc6']]) +
  lin('handle', [[0, '#8793ff'], [1, '#2c3cd6']]) +
  rad('glass', [[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(214,230,242,0.3)']]) +
  lin('motor', [[0, '#e9ecf0'], [0.5, '#9aa2ad'], [1, '#5f6670']]) +
  lin('teal', [[0, '#c9eef5'], [0.5, '#6fbacb'], [1, '#2f7f94']]) +
  lin('navy', [[0, '#7aa7e6'], [0.5, '#2f5fb8'], [1, '#17346f']]) +
  lin('gloss', [[0, 'rgba(255,255,255,0.38)'], [0.35, 'rgba(255,255,255,0.08)'], [0.7, 'rgba(0,0,0,0.05)'], [1, 'rgba(0,0,0,0.32)']]) +
  lin('tube', [[0, '#f5f7f9'], [0.5, '#c9d0d8'], [1, '#8d96a2']]);

/** SVG ẩn chứa các gradient; các SVG khác trong cùng trang tham chiếu bằng url(#bx-...). */
export function GradientDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs dangerouslySetInnerHTML={{ __html: GRADIENT_DEFS }} />
    </svg>
  );
}
