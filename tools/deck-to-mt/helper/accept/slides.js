// Every slide of real exported packages, compiled here and compared with the package's own PDF, pixel by pixel.
//   node accept/slides.js <package.zip>…     exit code 1: a slide failed, differs, or there was nothing to compare
// Reads the packages in memory; nothing is copied into the project.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { loadConfig } from '../config.js'; import { createCompiler } from '../compile.js'; import { drawPage } from './pixels.js';
const JSZip = createRequire(import.meta.url)('../../mmt/node_modules/jszip');
const compiler = createCompiler(loadConfig()), jobs = [], t0 = Date.now();
for (const file of process.argv.slice(2)) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file)), sid = path.basename(file).slice(0, 12);
  for (const name of Object.keys(zip.files)) { const m = /(?:^|\/)(\d{12})\/\1\.tex$/.exec(name); if (m && zip.files[name.replace(/tex$/, 'pdf')]) jobs.push({ sid, id: m[1], zip, name, folder: name.slice(0, name.lastIndexOf('/') + 1) }); }
}
const made = pdf => (/LuaTeX-[\d.]+/.exec(pdf.toString('latin1')) || ['?'])[0];  // the TeX that made a PDF
let same = 0; const off = [];
await compiler.warmUp();
await Promise.all(jobs.map(async j => {
  const files = [];
  for (const n of Object.keys(j.zip.files)) if (n.startsWith(j.folder) && /\.(png|jpe?g|pdf)$/i.test(n) && n !== `${j.folder}${j.id}.pdf`) files.push({ name: n.slice(j.folder.length), b64: await j.zip.files[n].async('base64') });
  const r = await compiler.compile({ id: j.id, tex: await j.zip.files[j.name].async('string'), files }), say = t => console.log(`${j.sid} ${j.id}: ${t}`);
  if (!r.ok) return say(`FAILED ${r.error}`);
  const theirs = await j.zip.files[j.name.replace(/tex$/, 'pdf')].async('nodebuffer'), [a, b] = await Promise.all([drawPage(theirs), drawPage(Buffer.from(r.pdf, 'base64'))]);
  if (a.width !== b.width || a.height !== b.height || a.pages !== b.pages) return say(`DIFFERENT size or pages: ${a.width}x${a.height} ${a.pages} / ${b.width}x${b.height} ${b.pages}`);
  if (a.data.equals(b.data)) same++; else {
    let n = 0, most = 0; for (let i = 0; i < a.data.length; i += 4) { const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])); if (d) { n++; most = Math.max(most, d); } }
    say(`DIFFERENT in ${(100 * n / (a.width * a.height)).toFixed(3)}% of the pixels, by at most ${most} of 255 (${made(theirs)} / ${made(Buffer.from(r.pdf, 'base64'))})`);
  }
  if (r.warnings.length) off.push(`${j.sid} ${j.id}: ${r.warnings.join('; ')}`);
  const o = r.boxes.outside; if (o.left > 12 || o.right > 12 || o.top > 12 || o.below > 1) off.push(`${j.sid} ${j.id}: runs off the page ${JSON.stringify(o)}`);
}));
for (const o of off) console.log(o);
console.log(`${same} of ${jobs.length} identical, ${Math.round((Date.now() - t0) / 1000)} s`);
process.exit(jobs.length && same === jobs.length ? 0 : 1);
