/** Tạo tệp PDF tối giản: mỗi trang là một ảnh JPEG đặt vừa khổ A4 (ngang hoặc dọc theo tỉ lệ ảnh). */
export interface PdfPage {
  jpeg: Uint8Array;
  /** Kích thước ảnh theo điểm ảnh. */
  w: number;
  h: number;
}

const enc = new TextEncoder();
const A4 = { long: 841.89, short: 595.28 };
const MARGIN = 24;

export function buildPdf(pages: PdfPage[], title = 'BATELECTRIC'): Uint8Array {
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;
  const push = (b: Uint8Array | string) => {
    const u = typeof b === 'string' ? enc.encode(b) : b;
    chunks.push(u);
    len += u.length;
  };
  const obj = (n: number, body: () => void) => {
    offsets[n] = len;
    push(`${n} 0 obj\n`);
    body();
    push('\nendobj\n');
  };

  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  // 1 Catalog, 2 Pages, 3 Info, rồi mỗi trang 3 đối tượng: Page, Nội dung, Ảnh.
  const pageObj = (i: number) => 4 + i * 3;
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () =>
    push(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>`),
  );
  const safe = title.replace(/[^\x20-\x7e]/g, '?').replace(/[()\\]/g, '');
  obj(3, () => push(`<< /Title (${safe}) /Producer (BATELECTRIC) >>`));

  pages.forEach((p, i) => {
    const landscape = p.w >= p.h;
    const pw = landscape ? A4.long : A4.short;
    const ph = landscape ? A4.short : A4.long;
    const k = Math.min((pw - 2 * MARGIN) / p.w, (ph - 2 * MARGIN) / p.h);
    const w = p.w * k;
    const h = p.h * k;
    const x = (pw - w) / 2;
    const y = (ph - h) / 2;
    const n = pageObj(i);
    obj(n, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`,
      ),
    );
    const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    obj(n + 1, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    obj(n + 2, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`,
      );
      push(p.jpeg);
      push('\nendstream');
    });
  });

  const count = 4 + pages.length * 3;
  const xref = len;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
