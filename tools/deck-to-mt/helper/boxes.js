// What a PDF's first page shows and what runs off it, in points. The panel decides what is wrong.
//   letters [[letter, left, bottom, right, top]] from the bottom left      pictures: how many
//   outside { left, right, top, below }: how far something is drawn beyond each edge (within 300 points)
import zlib from 'node:zlib'; import { PDFiumLibrary } from '@hyzyla/pdfium';
let ready; export const pdfium = () => (ready ||= PDFiumLibrary.init());
const round = x => Math.round(x * 10) / 10, AROUND = 300;

/** The page is made larger on every side and drawn: a picture's or box's stated size isn't enough, a part of it can be hidden. */
function drawnOutside(m, page, width, height) {
  const M = AROUND, w = Math.round(width + 2 * M), h = Math.round(height + 2 * M), out = { left: 0, right: 0, top: 0, below: 0 };
  m._FPDFPage_SetMediaBox(page, -M, -M, width + M, height + M); m._FPDFPage_SetCropBox(page, -M, -M, width + M, height + M);
  if (Math.abs(m._FPDF_GetPageWidthF(page) - width - 2 * M) > 1) throw new Error('the PDF\'s page can\'t be made larger');
  const b = m._FPDFBitmap_Create(w, h, 0); if (!b) throw new Error('the PDF\'s page can\'t be drawn');
  try {
    m._FPDFBitmap_FillRect(b, 0, 0, w, h, 0xFFFFFFFF); m._FPDF_RenderPageBitmap(b, page, 0, 0, w, h, 0, 0);
    const at = m._FPDFBitmap_GetBuffer(b), d = m.HEAPU8.subarray(at, at + w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x === M && y >= M && y < h - M) x = w - M;  // the page itself
      const i = (y * w + x) * 4; if (d[i] > 249 && d[i + 1] > 249 && d[i + 2] > 249) continue;
      out.left = Math.max(out.left, M - x); out.right = Math.max(out.right, x + 1 - (w - M)); out.top = Math.max(out.top, M - y); out.below = Math.max(out.below, y + 1 - (h - M));
    }
  } finally { m._FPDFBitmap_Destroy(b); }
  return out;
}

export async function readBoxes(bytes) {
  if (!bytes || !bytes.length) throw new Error('the PDF is empty');
  const lib = await pdfium(), m = lib.module, doc = await lib.loadDocument(bytes);
  const mem = m.wasmExports.malloc(32);
  try {
    const pages = doc.getPageCount(), page = doc.getPage(0), { originalWidth: width, originalHeight: height } = page.getOriginalSize();
    if (!(width > 0 && height > 0)) throw new Error('the PDF\'s page size can\'t be read');
    const letters = [], text = m._FPDFText_LoadPage(page.pageIdx); let pictures = 0;
    if (!text) throw new Error('the PDF\'s text can\'t be read');
    for (let i = 0, n = m._FPDFText_CountChars(text); i < n; i++) {
      const u = m._FPDFText_GetUnicode(text, i), c = u ? String.fromCodePoint(u) : '?'; if (/\s/.test(c) || u < 32) continue;
      if (!m._FPDFText_GetCharBox(text, i, mem, mem + 8, mem + 16, mem + 24)) throw new Error('a letter\'s place can\'t be read');
      const [l, r, b, t] = [0, 8, 16, 24].map(o => round(m.HEAPF64[(mem + o) >> 3])); letters.push([c, l, b, r, t]);
    }
    m._FPDFText_ClosePage(text);
    for (let i = 0, n = m._FPDFPage_CountObjects(page.pageIdx); i < n; i++) if ([3, 5].includes(m._FPDFPageObj_GetType(m._FPDFPage_GetObject(page.pageIdx, i)))) pictures++;  // 5: a picture that is a PDF
    return { pages, width, height, letters, pictures, outside: drawnOutside(m, page.pageIdx, width, height) };
  } finally { m.wasmExports.free(mem); doc.destroy(); }
}

/** The first page as a PNG, for the editing window and the preview. */
export async function pagePng(bytes, wide = 1280) {
  const doc = await (await pdfium()).loadDocument(bytes);
  try {
    const page = doc.getPage(0); let rgb;
    const { width, height } = await page.render({ scale: wide / page.getOriginalSize().originalWidth, render: async ({ data, width: w, height: h }) => {
      rgb = Buffer.alloc((w * 3 + 1) * h);  // each row: 0 (no filter), then red, green, blue
      for (let y = 0, o = 0, i = 0; y < h; y++) { o++; for (let x = 0; x < w; x++, i += 4) { rgb[o++] = data[i]; rgb[o++] = data[i + 1]; rgb[o++] = data[i + 2]; } }
      return rgb;
    } });
    const chunk = (type, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(type, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, d.length + 8)), d.length + 8); return b; };
    const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head.set([8, 2], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rgb, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
  } finally { doc.destroy(); }
}
