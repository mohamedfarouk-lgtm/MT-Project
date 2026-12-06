// Runs the MMT deck check (the bundle the extension loads) on a deck, offline, with the session details from the panel's
// "Copy API samples" JSON, and prints the issues grouped by kind (slide numbers and quoted values folded) + the full list.
//   node mmt-deck-check.mjs <deck.pptx> "<deck name, e.g. EG_G02_T1_Connect Plus_S07_Final Revision>" [api-samples.json]
// Without samples the session details are "not connected" and MMT checks almost nothing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');  // project root (.claude/skills/deck-to-mt/scripts)
const tool = path.join(root, 'tools/deck-to-mt');
const [deck, name, samplesFile] = process.argv.slice(2);
if (!deck || !name) { console.error('usage: node mmt-deck-check.mjs <deck.pptx> "<deck name>" [api-samples.json]'); process.exit(2); }

const { JSDOM } = createRequire(path.join(tool, 'mmt/package.json'))('jsdom');  // needs: cd tools/deck-to-mt/mmt && npm ci
const w = new JSDOM('').window;
Object.assign(globalThis, { window: globalThis, DOMParser: w.DOMParser, Node: w.Node, XMLSerializer: w.XMLSerializer, document: w.document });
(0, eval)(fs.readFileSync(path.join(tool, 'extension/mmt-validate.js'), 'utf8'));

// the engine's own translation of the Session tool's flat session details into MMT's layout (so this matches the extension)
const engine = fs.readFileSync(path.join(tool, 'extension/engine.js'), 'utf8');
const fnSrc = engine.match(/function mmtMetaFromFlat\(d\) \{[\s\S]*?\n  \}\n/);
if (!fnSrc) throw new Error('mmtMetaFromFlat not found in engine.js: update this script');
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const mmtMetaFromFlat = (0, eval)(`(isObj => (${fnSrc[0].trim()}))`)(isObj);

const samples = samplesFile ? JSON.parse(fs.readFileSync(samplesFile, 'utf8')).samples || {} : {};
const meta = samples.metasession && samples.metasession.body;
const fetchFn = async url => {
  if (meta && /admin\.classes\.nagwa\.com\/api\/v1\/metasessions\//.test(url))
    return Response.json({ success: true, data: mmtMetaFromFlat(meta) });
  return new Response(JSON.stringify({ error: 'not connected' }), { status: 503 });  // questions/sections: not answered offline
};

const r = await globalThis.MMTValidate.validateDeck(fs.readFileSync(deck), { name, fetchFn, log: () => {} });
const fold = e => String(e).replace(/'[^']*'/g, "'…'").replace(/\b[Ss]lide \d+/g, 'Slide N').replace(/\d{12}(\.\d+)?/g, '<id>');
let total = 0;
for (const [k, v] of Object.entries(r)) {
  if (!Array.isArray(v) || !v.length || typeof v[0] !== 'string') continue;
  total += /Warnings$/.test(k) ? 0 : v.length;
  const groups = new Map();
  for (const e of v) { const g = fold(e); groups.set(g, [...(groups.get(g) || []), (String(e).match(/[Ss]lide (\d+)/) || [])[1]].filter(Boolean)); }
  console.log(`\n== ${k} (${v.length})`);
  for (const [g, slides] of groups) console.log(`  ${v.filter(e => fold(e) === g).length} × ${g}${slides.length ? `  [slides ${slides.join(', ')}]` : ''}`);
}
console.log(`\nissues (warnings not counted): ${total}${meta ? '' : '  (no API samples: session details not connected)'}`);
