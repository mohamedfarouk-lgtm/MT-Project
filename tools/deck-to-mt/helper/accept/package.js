// A package made on this PC against the one the Session tool exported: the XML, each slide's LaTeX, and each slide's page pixel by pixel.
//   node accept/package.js <ours.zip> <exported.zip>     exit code 1: something differs (each difference is listed)
// Reads the packages in memory; nothing is copied into the project. Picture files may differ (the slides' pages are compared instead).
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { drawPage } from './pixels.js';
const JSZip = createRequire(import.meta.url)('../../mmt/node_modules/jszip');
const [a, b] = await Promise.all(process.argv.slice(2, 4).map(f => JSZip.loadAsync(fs.readFileSync(f)))), diffs = [], say = t => { diffs.push(t); console.log(t); };
const files = z => Object.keys(z.files).filter(n => !z.files[n].dir), xmlName = z => files(z).find(n => /^\d{12}\.xml$/.test(n)), read = (z, n, as = 'string') => z.file(n).async(as);
const cut = t => t.length > 220 ? t.slice(0, 220) + '…' : t;

// XML: line by line, and in a changed line the attributes that differ
const [x, y] = await Promise.all([read(a, xmlName(a)), read(b, xmlName(b))]);
if (x !== y) {
  const p = x.split('\n'), q = y.split('\n'), attrs = l => new Map([...l.matchAll(/([\w:]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
  if (p.length !== q.length) say(`XML: ${p.length} lines, exported ${q.length}`);
  const inQ = new Set(q), inP = new Set(p), left = p.filter(l => !inQ.has(l)), right = q.filter(l => !inP.has(l));
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const l = left[i], r = right[i], m = l && attrs(l), n = r && attrs(r), names = m && n && l.trim().split(' ')[0] === r.trim().split(' ')[0] ? [...new Set([...m.keys(), ...n.keys()])].filter(k => m.get(k) !== n.get(k)) : [];
    say(names.length ? `XML ${r.trim().split(' ')[0]} ${n.get('slide_id') || n.get('question_id') || ''}: ${names.map(k => `${k} ours “${m.get(k)}”, exported “${n.get(k)}”`).join(', ')}` : `XML: ours “${cut((l || '').trim())}”, exported “${cut((r || '').trim())}”`);
  }
}
const ids = z => files(z).map(n => /^(\d{12})\/\1\.tex$/.exec(n)).filter(Boolean).map(m => m[1]), ours = new Set(ids(a)), theirs = new Set(ids(b)); let same = 0;
for (const id of theirs) if (!ours.has(id)) say(`Slide ${id}: only in the exported package`);
for (const id of ours) if (!theirs.has(id)) say(`Slide ${id}: only in ours`);
// a slide's page: how many of its pixels can be told apart (over 32 of 255: a picture saved again differs a little everywhere)
const order = [...y.matchAll(/slide_id="(\d{12})"/g)].map(m => m[1]).filter((id, i, all) => all.indexOf(id) === i);
for (const id of order.filter(i => ours.has(i) && theirs.has(i))) {
  const n = order.indexOf(id) + 1, [t, u] = await Promise.all([a, b].map(z => read(z, `${id}/${id}.tex`))), [p, q] = await Promise.all([a, b].map(async z => drawPage(await read(z, `${id}/${id}.pdf`, 'nodebuffer'))));
  const names = s => s.replace(/(\\includegraphics(?:\[[^\]]*\])?\{)[^{}]+\}/g, '$1picture}'), code = names(t) === names(u) ? '' : 'LaTeX differs';
  let page = ''; if (p.width !== q.width || p.height !== q.height || p.pages !== q.pages) page = `page ${p.width}x${p.height} (${p.pages}), exported ${q.width}x${q.height} (${q.pages})`;
  else { let k = 0; for (let i = 0; i < p.data.length; i += 4) if (Math.max(Math.abs(p.data[i] - q.data[i]), Math.abs(p.data[i + 1] - q.data[i + 1]), Math.abs(p.data[i + 2] - q.data[i + 2])) > 32) k++; if (k) page = `${(100 * k / (p.width * p.height)).toFixed(3)}% of the page looks different`; }
  if (code || page) say(`Slide ${id} (no. ${n} in the XML): ${[code, page].filter(Boolean).join('; ')}`); else same++;
}
console.log(`${same} of ${theirs.size} slides the same, XML ${x === y ? 'identical' : 'different'}, ${diffs.length} difference(s)`);
process.exit(diffs.length || !theirs.size ? 1 : 0);
