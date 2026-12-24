// The tutors' PDF against real ones of the Session tool. The PDFs stay outside the project.
//   node accept/tutors.js <ours.pdf> <exported.pdf>             page by page: kind, ID, role, note, how much of the page looks different. Exit 1 when anything but the look differs
//   node accept/tutors.js --notes <out.pdf> <exported.pdf> …    the exported PDFs' own notes made with our LaTeX: the same kind of page, the same lines, in the same places
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { pdfium } from '../boxes.js'; import { drawPage } from './pixels.js';
const ROLE = 'Interactive example|Example|Practice|Checkpoint', here = path.dirname(new URL(import.meta.url).pathname);

/** pages → { kind: slide | question | note, label, role, note, lines: the note's [{ x, y, text }] with y the baseline from the page's top } */
export async function readTutors(bytes) {
  const lib = await pdfium(), m = lib.module, doc = await lib.loadDocument(bytes), mem = m.wasmExports.malloc(16), out = [];
  try {
    for (let k = 0; k < doc.getPageCount(); k++) {
      const page = doc.getPage(k), { originalWidth: width, originalHeight: height } = page.getOriginalSize(), text = m._FPDFText_LoadPage(page.pageIdx), chars = [];
      for (let i = 0, n = m._FPDFText_CountChars(text); i < n; i++) {
        const u = m._FPDFText_GetUnicode(text, i); if (u < 32 || !m._FPDFText_GetCharOrigin(text, i, mem, mem + 8)) continue;
        chars.push({ c: String.fromCodePoint(u), x: m.HEAPF64[mem >> 3], y: height - m.HEAPF64[(mem + 8) >> 3] });
      }
      m._FPDFText_ClosePage(text);
      const all = chars.map(c => c.c).join(''), at = all.lastIndexOf('Teacher note'), noteAt = at >= 0 && [10.8, 27.6].some(x => Math.abs(chars[at].x - x) < 1) ? at : -1, lines = [];
      if (noteAt >= 0) for (const c of chars.slice(noteAt + 12)) { const l = lines.at(-1); if (l && Math.abs(l.y - c.y) < 4) l.text += c.c; else if (c.c.trim()) lines.push({ x: c.x, y: c.y, text: c.c }); }
      for (const l of lines) l.text = l.text.trim();
      const own = noteAt >= 0 && chars[noteAt].x > 20, lab = new RegExp(`(\\d{12}(?:\\.\\d\\d)?)\\s*(${ROLE})`).exec(all.slice(0, noteAt >= 0 ? noteAt : undefined));
      out.push({ page: k + 1, width, height, kind: own ? 'note' : lab ? 'question' : 'slide', label: lab ? lab[1] : '', role: lab ? lab[2] : '', note: lines.map(l => l.text).join(' '), lines });
    }
  } finally { doc.destroy(); m.wasmExports.free(mem); }
  return out;
}
/** how much of a page looks different, in squares of 8 points: small shifts and other smoothing don't count */
async function looks(a, i, b, j) {
  const p = await drawPage(a, 1, i), q = await drawPage(b, 1, j), S = 8, w = Math.min(p.width, q.width), h = Math.min(p.height, q.height); let n = 0, bad = 0;
  const mean = (d, x, y) => { let s = 0; for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) { const o = ((y + v) * d.width + x + u) * 4; s += d.data[o] + d.data[o + 1] + d.data[o + 2]; } return s / (3 * S * S); };
  for (let y = 0; y + S <= h; y += S) for (let x = 0; x + S <= w; x += S) { n++; if (Math.abs(mean(p, x, y) - mean(q, x, y)) > 40) bad++; }
  return bad / n;
}

async function compare(ours, theirs) {
  const A = fs.readFileSync(ours), B = fs.readFileSync(theirs), a = await readTutors(A), b = await readTutors(B), words = t => t.normalize('NFKC').replace(/\s+/g, ''); let bad = 0;
  const say = t => { bad++; console.log('DIFFERENT ' + t); };
  if (a.length !== b.length) say(`${a.length} pages, theirs ${b.length}`);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const p = a[i], q = b[i], at = `page ${i + 1}`;
    if (p.kind !== q.kind || p.label !== q.label || p.role !== q.role) say(`${at}: ${p.kind} ${p.label} ${p.role} | theirs ${q.kind} ${q.label} ${q.role}`);
    if (words(p.note) !== words(q.note)) say(`${at}: note “${p.note.slice(0, 80)}” | theirs “${q.note.slice(0, 80)}”`);
    if (p.width !== q.width || p.height !== q.height) say(`${at}: ${p.width}x${p.height} | theirs ${q.width}x${q.height}`);
    const l = await looks(A, i, B, i); if (l > 0.02) console.log(`look      ${at} (${p.kind} ${p.label}): ${(l * 100).toFixed(1)} % of the page`);
  }
  console.log(`${a.length} pages: ${['slide', 'question', 'note'].map(k => `${a.filter(p => p.kind === k).length} ${k}`).join(', ')}, ${a.filter(p => p.note).length} with a note; ${bad} difference(s)`); return bad;
}

async function notes(out, files) {
  const { loadConfig } = await import('../config.js'), { createCompiler } = await import('../compile.js'), w = {};
  w.PDFLib = createRequire(path.join(here, '../../mmt/x.js'))('pdf-lib'); new Function('window', fs.readFileSync(path.join(here, '../../extension/tutors-pdf.js'), 'utf8'))(w);
  const real = []; for (const f of files) for (const p of await readTutors(fs.readFileSync(f))) if (p.note) real.push({ ...p, file: path.basename(f).slice(0, 12) });
  const own = JSON.parse(process.env.NOTES || '[]'), text = p => p.lines.map((l, i) => (i ? /^Blanks?:/.test(l.text) || /^Blanks?:/.test(p.lines[i - 1].text) ? '\n' : ' ' : '') + l.text).join('')  /* the “Blanks:” line is a paragraph of its own */, list = [...real.map(text), ...own].map((note, i) => ({ kind: 'slide', note, n: i + 1 }));
  const c = createCompiler(loadConfig()), r = await c.compile({ id: '000000000001', tex: w.D2MTutors.notesTex(list), files: [] }); if (!r.ok) { console.log('NOT MADE', r.error, r.log); return 1; }
  const pdf = Buffer.from(r.pdf, 'base64'); fs.writeFileSync(out, pdf); let bad = 0, dx = 0, dy = 0, breaks = 0;
  const doc = await w.PDFLib.PDFDocument.load(pdf), names = doc.getPages().map(p => String(p.node.get(w.PDFLib.PDFName.of('D2M')))), mine = await readTutors(pdf);
  real.forEach((p, i) => {
    const at = names.flatMap((n, k) => n === `(note:${i})` ? [k] : []), o = mine[at[0]], kind = p.height && p.kind === 'note' ? 600 : 120, off = p.kind === 'note' ? 0 : 480, say = t => { bad++; console.log(`${p.file} p${p.page}: ${t}`); };
    if (at.length !== 1) return say(`${at.length} pages`); if (o.height !== kind) return say(`${o.height} high, theirs ${kind}`);
    if (o.lines.map(l => l.text).join('|') !== p.lines.map(l => l.text).join('|')) { breaks++; return console.log(`${p.file} p${p.page}: other lines\n   ${o.lines.map(l => l.text).join('\n   ')}\n  theirs\n   ${p.lines.map(l => l.text).join('\n   ')}`); }
    p.lines.forEach((l, k) => { dx = Math.max(dx, Math.abs(l.x - o.lines[k].x)); dy = Math.max(dy, Math.abs(l.y - off - o.lines[k].y)); });
  });
  console.log(`${real.length} real notes: ${bad} on another kind of page, ${breaks} with other lines; places at most ${dx.toFixed(2)} / ${dy.toFixed(2)} points apart; ${names.length} pages in ${r.ms} ms; missing: ${r.warnings.join(', ') || 'none'}`);
  own.forEach((t, i) => console.log(`own ${i + 1}: ${names.filter(n => n === `(note:${real.length + i})`).length} page(s), ${mine.filter((m, k) => names[k] === `(note:${real.length + i})`).map(m => `${m.lines.length} lines`).join(' + ')}`)); return bad;
}
const args = process.argv.slice(2);
if (process.argv[1] && path.resolve(process.argv[1]) === path.join(here, 'tutors.js')) process.exit((args[0] === '--notes' ? await notes(args[1], args.slice(2)) : await compare(args[0], args[1])) ? 1 : 0);
