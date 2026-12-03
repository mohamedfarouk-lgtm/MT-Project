// node test-readiness.js ../extension/engine.js — export-readiness "not ready" (ok:false WITH blockers) is shown as blockers, not "refused" (v1.17.1)
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const a = src.indexOf('    function blockerText(b)'), b = src.indexOf('\n    // The tool says the title is missing', a);
if (a < 0 || b < 0) throw new Error('readiness code not found');
const api = async () => { const e = new Error('/new-session/export-readiness?session_id=1: HTTP 200'); e.payload = PAYLOAD; throw e; };
let PAYLOAD;
const readiness = new Function('api', 'sid', src.slice(a, b) + '\nreturn readiness;')(api, '1');
let fail = 0; const ok = (n, c, got) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  (got ' + JSON.stringify(got) + ')')); if (!c) fail++; };
(async () => {
  PAYLOAD = { ok: false, blockers: [{ slideId: '182141835396', title: 'Reader', readiness: 'missing_asset', safeDiagnostics: ['Image asset is missing: asset.'], recommendedAction: 'Restore the missing asset referenced by this Slide.' }] };
  let r = await readiness();
  ok('not ready with blockers → answer kept, blockers named', r.rd === PAYLOAD && /182141835396 “Reader”: Image asset is missing.*Restore/.test(r.problem), r);
  PAYLOAD = { ok: false, error: 'boom' };
  r = await readiness();
  ok('a real refusal is still a refusal', r.rd === null && /HTTP 200/.test(r.problem), r);
  process.exit(fail ? 1 : 0);
})();
