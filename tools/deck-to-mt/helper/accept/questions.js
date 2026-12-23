// Real questions, drawn here and compared with the pictures in the Session tool's tutors' PDFs.
//   node accept/questions.js <folder> [sheet.png folder]
// <folder> (outside the project): list.json [{ type, sid, page, qid, box? }], html/<qid>.html, files.json { address: { type, b64 } }.
// The PDFs are ~/Downloads/<sid>_slides_and_questions.pdf. box: where the question is on the page, when the page is one picture.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { pixels } from '../test/tools.js'; import { loadConfig } from '../config.js'; import { createDrawer } from '../draw.js';
const [dir, out] = process.argv.slice(2), read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const list = read('list.json'), supply = read('files.json'), d = createDrawer(loadConfig()), t0 = Date.now(), lacking = new Set(); let drawn = 0;
if (out) fs.mkdirSync(out, { recursive: true });
async function draw(qid, edit) {
  const url = `https://content-tools.nagwa.com/session-authoring-tool/api/questions/${qid}/preview`; let html = fs.readFileSync(path.join(dir, 'html', qid + '.html'), 'utf8'), r;
  if (edit) { const m = /const QUESTION\s*=\s*(.*);\s*$/m.exec(html), q = JSON.parse(m[1]); edit(q.content); html = html.replace(m[1], () => JSON.stringify(q).replace(/<\//g, '<\\/')); }
  let files = [{ url, type: 'text/html', b64: Buffer.from(html).toString('base64') }];
  for (let round = 0; round < 4; round++) {
    r = await d.draw({ url, files }); if (!r.missing) break;
    const more = r.missing.filter(u => supply[u]); r.missing.filter(u => !supply[u]).forEach(u => lacking.add(u)); if (more.length < r.missing.length) break;
    files = [files[0], ...more.map(u => ({ url: u, ...supply[u] }))];
  }
  return r;
}
await Promise.all(list.map(async q => {
  const r = await draw(q.qid);
  if (!r.ok) return console.log(`${q.type} ${q.qid}: NOT DRAWN ${r.error || 'files missing'}`);
  drawn++; if (out) fs.writeFileSync(path.join(out, q.qid + '.png'), Buffer.from(r.png, 'base64'));
}));
// the same real questions made hard: more text above must not change what stands at the bottom; what the engine can't draw is an error
let bad = 0; const save = (name, r) => { if (out && r.png) fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.png, 'base64')); }, check = (what, ok, r) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ' ' + JSON.stringify({ ...r, png: r.png && '…' })}`); if (!ok) bad++; };
const lines = n => Array.from({ length: n }, (_, i) => `<p>Line ${i + 1} of a long reading text.</p>`).join(''), QUESTIONS = { matching: '803139376153', mcq: '978170407513.01', frq: '629141854187.03' };
await Promise.all([...Object.entries(QUESTIONS).flatMap(([type, id]) => [30, 90].map(async n => {
  const [a, b] = await Promise.all([draw(id), draw(id, c => { c.parts[0].stem += lines(n); })]); save(`${type}-${n}-lines`, b); if (!a.ok || !b.ok) return check(`${type} + ${n} lines`, false, b);
  const p = pixels(Buffer.from(a.png, 'base64')), q = pixels(Buffer.from(b.png, 'base64')), low = 400, x = p.rows(p.height - low, p.height), y = q.rows(q.height - low, q.height);
  check(`${type} + ${n} lines: ${b.height} rows, its end as in the short one`, b.height > a.height + n * 40 && x.every((row, i) => row.every((v, k) => Math.abs(v - y[i][k]) < 4)), b);
})),
  draw(QUESTIONS.mcq, c => { c.parts[0].stem += '<table><tr>' + Array.from({ length: 16 }, (_, i) => `<td>Column${i + 1}</td>`).join('') + '</tr></table>'; }).then(r => { save('wide-table', r); check('a table wider than the page → an error, no picture', !r.ok && !r.png && /wider/.test(r.error), r); }),
  ...[['no items', c => { delete c.parts[0].items; }], ['no parts', c => { delete c.parts; }], ['an empty list of parts', c => { c.parts = []; }], ['a type the engine doesn\'t know', c => { c.parts[0].type = 'hotspot'; }]].map(([n, f]) => draw(QUESTIONS.matching, f).then(r => { save(n.replace(/\W/g, '-'), r); check(`${n} → an error, no picture`, !r.ok && !r.png && !!r.error, r); }))]);
await d.close();
for (const u of lacking) console.log('missing', u);
console.log(`${drawn} of ${list.length} drawn, ${Math.round((Date.now() - t0) / 100) / 10} s`); process.exit(drawn === list.length && !bad ? 0 : 1);
