// v1.20: the quality team's approved skips (skipping_validations sheet) are used by the package validation.
// The sheet's CSV (as Google gives it) → engine.js csvRows → both validators (mtvalidate.js = the Python's rules,
// mmt-validate.js = the MMT tool's copy). A package with 7 sections fails "between 1 and 4 sections" without the skip
// and passes that check with an extra_regular_sections row for its metasession. No network.
//   node test-skips.js ../extension
const fs = require('fs'), path = require('path'), vm = require('vm');
const JSZip = require(path.join(__dirname, '../mmt/node_modules/jszip'));
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension'));
const ZIP = path.join(__dirname, '../../mt-validation/data/input/issue/132175607851_mt.zip');
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };

// engine.js csvRows, as it is in the file
const eng = fs.readFileSync(path.join(ext, 'engine.js'), 'utf8');
const m = /\n  function csvRows\(text\) \{[\s\S]*?\n  \}\n/.exec(eng);
const csvRows = m && vm.runInNewContext(`(${m[0].trim()})`);

// both validators in one page (as in the Session tool)
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const w = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only' }).window;
// JSZip waits on postMessage, which jsdom doesn't deliver: as in the browser (test-run.js does the same)
w.postMessage = data => setTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
for (const f of ['mmt-validate.js', 'mtvalidate.js']) w.eval(fs.readFileSync(path.join(ext, f), 'utf8'));
const { MTValidate, MMTValidate } = w;

const SECTIONS = /Session must have between 1 and 4 sections/;
(async () => {
  ok('engine has csvRows', typeof csvRows === 'function');
  const csv = '"metasession_id","section_id","permission_tag"\n"132175607851","","extra_regular_sections"\n"486130751356","715191083653","free_worksheet_question_count"\n"1","","made_up_tag"\n"2","say ""hi"", ok","no_examples"\r\n';
  const rows = csvRows(csv);
  ok('CSV read: header + 4 rows, quotes and commas inside cells kept, CRLF ok', rows.length === 5 && rows[1][0] === '132175607851' && rows[1][1] === '' && rows[4][1] === 'say "hi", ok' && rows[4][2] === 'no_examples');
  const p = MTValidate.permissionsFromSheetRows(rows);
  ok('unknown tag reported like the Python (and that row ignored)', p.errors.length === 1 && /Unknown permission_tag 'made_up_tag' for metasession_id '1'/.test(p.errors[0]) && p.byMeta.has('132175607851') && !p.byMeta.has('1'));

  // the 7-section package (make_mutations.py "too_many_sections")
  const zip = await JSZip.loadAsync(fs.readFileSync(ZIP));
  const x = await zip.file('132175607851.xml').async('string');
  zip.file('132175607851.xml', x.replace('</metasession>', [0, 1, 2, 3, 4].map(i => `<section section_id="77777777777${i}" section_type="revision"><section_title>R${i}</section_title></section>`).join('') + '</metasession>'));
  const bytes = new w.Uint8Array(await zip.generateAsync({ type: 'uint8array' }));  // the page's own byte array, as the engine gives it

  const own0 = await MTValidate.validateMtZip(bytes, { sessionId: '132175607851', api: null });
  const own1 = await MTValidate.validateMtZip(bytes, { sessionId: '132175607851', api: null, permissionsByMeta: p.byMeta });
  ok('validator (Python rules): 7 sections is an issue without the skip', own0.errors.some(e => SECTIONS.test(e)));
  ok('validator (Python rules): not an issue with the approved skip, and says so', !own1.errors.some(e => SECTIONS.test(e)) && own1.permission_info.some(l => /extra_regular_sections' applied for this session/.test(l)));
  const other = MTValidate.permissionsFromSheetRows(rows.filter(r => r[0] !== '132175607851')).byMeta;
  const own2 = await MTValidate.validateMtZip(bytes, { sessionId: '132175607851', api: null, permissionsByMeta: other });
  ok('validator (Python rules): another session\'s skip does not apply', own2.errors.some(e => SECTIONS.test(e)) && !own2.permission_info.length);

  const mmt0 = await MMTValidate.validateMtZip(bytes, { sessionId: '132175607851', fetchFn: null });
  const mmt1 = await MMTValidate.validateMtZip(bytes, { sessionId: '132175607851', fetchFn: null, permissionRows: rows });
  ok('MMT validations: 7 sections is an issue without the skip', (mmt0.errors || []).some(e => SECTIONS.test(e)));
  ok('MMT validations: not an issue with the same rows', !(mmt1.errors || []).some(e => SECTIONS.test(e)) && (mmt1.permission_info || []).some(l => /extra_regular_sections/.test(l)));

  // MMT 5382185 (2026-12-08): allow_duplicate_question_id (the quality team's sheet has it since then) is a known tag, and
  // with it the session may use a question twice; both validators (v1.34.3)
  const dupRows = csvRows('"metasession_id","section_id","permission_tag"\n"132175607851","","allow_duplicate_question_id"\n');
  const pd = MTValidate.permissionsFromSheetRows(dupRows);
  ok('allow_duplicate_question_id: a known tag (no "Unknown permission_tag")', pd.errors.length === 0 && pd.byMeta.has('132175607851'));
  const z2 = await JSZip.loadAsync(fs.readFileSync(ZIP)), x2 = await z2.file('132175607851.xml').async('string');
  const qs = [...new Set([...x2.matchAll(/question_id="(\d{12}(?:\.\d+)?)"/g)].map(m => m[1]))];
  z2.file('132175607851.xml', x2.replace(`question_id="${qs[1]}"`, `question_id="${qs[0]}"`));
  const dupBytes = new w.Uint8Array(await z2.generateAsync({ type: 'uint8array' })), DUP = /Duplicate question_id/i;
  const d0 = await MTValidate.validateMtZip(dupBytes, { sessionId: '132175607851', api: null });
  const d1 = await MTValidate.validateMtZip(dupBytes, { sessionId: '132175607851', api: null, permissionsByMeta: pd.byMeta });
  ok('validator (Python rules): a question used twice is an issue without the skip, not with it', d0.errors.some(e => DUP.test(e)) && !d1.errors.some(e => DUP.test(e)));
  const m0 = await MMTValidate.validateMtZip(dupBytes, { sessionId: '132175607851', fetchFn: null });
  const m1 = await MMTValidate.validateMtZip(dupBytes, { sessionId: '132175607851', fetchFn: null, permissionRows: dupRows });
  ok('MMT validations: the same', (m0.errors || []).some(e => DUP.test(e)) && !(m1.errors || []).some(e => DUP.test(e)) && !JSON.stringify(m1).includes('Unknown permission_tag'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + (e && e.stack || e)); process.exit(1); });
