// A PDF's page as pixels, for comparisons (tests and accept/).
import { pdfium } from '../boxes.js';
export async function drawPage(bytes, scale = 2, n = 0) {
  const doc = await (await pdfium()).loadDocument(bytes);
  try { let px; const r = await doc.getPage(n).render({ scale, render: async o => { px = Buffer.from(o.data); return px; } }); return { width: r.width, height: r.height, data: px, pages: doc.getPageCount() }; } finally { doc.destroy(); }
}
