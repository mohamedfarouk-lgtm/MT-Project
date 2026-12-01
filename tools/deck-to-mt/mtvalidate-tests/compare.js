// node compare.js ref.json js.json  -> step-by-step diff between Python and JS results
const fs = require('fs');
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const [a, b] = [rd(process.argv[2]), rd(process.argv[3])];
let same = 0, diff = 0;
for (const k of Object.keys(a).sort()) {
  const x = a[k], y = b[k];
  if (!y) { console.log(`✗ ${k}: missing in JS`); diff++; continue; }
  const probs = [];
  if (x.status !== y.status) probs.push(`status py=${x.status} js=${y.status}`);
  if (x.expected_pages !== y.expected_pages || x.actual_pages !== y.actual_pages) probs.push(`pages py=${x.expected_pages}/${x.actual_pages} js=${y.expected_pages}/${y.actual_pages}`);
  const pe = x.errors, je = y.errors;
  const n = Math.max(pe.length, je.length);
  for (let i = 0; i < n; i++) if (pe[i] !== je[i]) probs.push(`  py: ${pe[i]}\n  js: ${je[i]}`);
  if (JSON.stringify(x.steps.map(s => s[0])) !== JSON.stringify(y.steps.map(s => s[0]))) probs.push('step names differ');
  if (probs.length) { diff++; console.log(`✗ ${k}\n${probs.join('\n')}`); } else { same++; console.log(`✓ ${k}  (${x.status}, ${pe.length} error(s))`); }
}
console.log(`\n${same} identical, ${diff} different`);
