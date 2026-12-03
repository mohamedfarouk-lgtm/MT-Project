// Runs ../extension/mmt-validate.js (the bundle the extension loads) in Node.
//   node test-bundle.mjs zip <file_mt.zip>…          → JSON per package (same shape as mtvalidate.js --json; compare with ../mtvalidate-tests/compare.js)
//   node test-bundle.mjs deck <deck.pptx> <name>     → deck validation result (API calls answered by --fixture JSON, else "not connected")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const here = path.dirname(fileURLToPath(import.meta.url));
const w = new JSDOM('').window;
Object.assign(globalThis, { window: globalThis, DOMParser: w.DOMParser, Node: w.Node, XMLSerializer: w.XMLSerializer, document: w.document });
(0, eval)(fs.readFileSync(path.join(here, '../extension/mmt-validate.js'), 'utf8'));
const M = globalThis.MMTValidate;

const [mode, ...args] = process.argv.slice(2);
const fixIdx = args.indexOf('--fixture');
const fixture = fixIdx >= 0 ? JSON.parse(fs.readFileSync(args.splice(fixIdx, 2)[1], 'utf8')) : null;
// fixture: { "<url prefix or exact url>": <json body> | {"status": 404} }
const fetchFn = async (url, init = {}) => {
  if (process.env.MMT_URLS) console.error(`[call] ${(init.method || "GET")} ${url}`);
  if (fixture) for (const [k, v] of Object.entries(fixture)) if (url.startsWith(k)) {
    if (v && v.status && !v.body) return new Response('', { status: v.status });
    return new Response(JSON.stringify(v.body ?? v), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  console.error(`[no answer] ${url}`);
  return new Response(JSON.stringify({ error: 'not connected' }), { status: 503 });
};

if (mode === 'zip') {
  const out = {};
  for (const p of args) {
    const name = path.basename(p);
    const r = await M.validateMtZip(fs.readFileSync(p), { sessionId: name.slice(0, 12), fileName: name, fetchFn: fixture ? fetchFn : null });
    out[name] = { status: r.status, errors: r.errors, steps: r.steps, expected_pages: r.expected_pages ?? null, actual_pages: r.actual_pages ?? null };
  }
  console.log(JSON.stringify(out, null, 1));
} else if (mode === 'deck') {
  const [file, name] = args;
  const r = await M.validateDeck(fs.readFileSync(file), { name: name || path.basename(file, '.pptx'), fetchFn, log: (...a) => process.env.MMT_LOG && console.error(...a) });
  console.log(JSON.stringify(r, null, 1));
} else {
  console.error('usage: node test-bundle.mjs zip <zips…> | deck <file.pptx> [name] [--fixture f.json]');
  process.exit(2);
}
