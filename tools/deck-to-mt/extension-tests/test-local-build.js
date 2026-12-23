// The panel's side of “Build on this PC”: node test-local-build.js ../extension   (no helper, no network: both simulated)
const fs = require('fs'), path = require('path'); const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const src = fs.readFileSync(path.join(path.resolve(process.argv[2] || path.join(__dirname, '../extension')), 'local-build.js'), 'utf8');
let fail = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c || x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 300))); if (!c) fail++; };
const O = 'https://content-tools.nagwa.com', PAGE = '<html><div id="root"></div><script>const QUESTION = {}</script></html>';
function panel(bridge, pageAnswer = () => ({ ok: true, status: 200, text: async () => PAGE })) {
  const w = new JSDOM('<!doctype html><body></body>', { url: O + '/session-authoring-tool/', runScripts: 'outside-only' }).window, asked = [], pages = []; w.crypto.randomUUID ||= () => require('crypto').randomUUID();
  w.postMessage = d => setTimeout(async () => { if (!d.__d2m || /-result$/.test(d.__d2m)) return; asked.push(d); const r = await bridge(d.__d2m, d); w.dispatchEvent(new w.MessageEvent('message', { data: { __d2m: d.__d2m + '-result', id: d.id, ...r }, origin: O, source: w })); }, 0);
  w.fetch = async (u, o) => { pages.push([u, o]); return pageAnswer(u); }; w.eval(src); return { L: w.D2MLocal, asked, pages, w };
}
const throwsLike = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };
(async () => {
  const { L } = panel(async () => ({ ok: true })), NONE = { left: 0, right: 0, top: 0, below: 0 }, box = (letters, pictures = 0, o = {}) => ({ pages: 1, width: 800, height: 600, letters, pictures, outside: NONE, ...o });
  const word = (t, x, y) => [...t].flatMap((c, i) => c === ' ' ? [] : [[c, x + i * 10, y, x + i * 10 + 8, y + 14]]);
  ok('offPage: all inside → nothing', JSON.stringify(L.offPage(box(word('Hello', 10, 300), 1))) === '{"letters":0,"text":"","sides":[]}');
  ok('offPage: 0.4 pt over is not counted, 0.6 is', L.offPage(box([['a', 10, -0.4, 18, 14]])).letters === 0 && L.offPage(box([['a', 10, -0.6, 18, 14]])).letters === 1);
  ok('offPage: left, right, below, above', L.offPage(box([['a', -5, 10, 3, 20], ['b', 795, 10, 803, 20], ['c', 10, -9, 18, 3], ['d', 10, 590, 18, 604], ['e', 10, 10, 18, 20]])).letters === 4);
  { const r = L.offPage(box([...word('Seen', 10, 300), ...word('Notice', 10, -20), ...word('The writer used', 10, -50)])); ok('offPage: the cut-off words, with their spaces', r.text === 'Notice The writer used', r); }
  { const r = L.offPage(box(Array.from({ length: 30 }, (_, i) => word('word', 10, -20 - 30 * i)).flat())); ok('offPage: at most 80 characters of them', r.letters === 120 && r.text.length <= 81 && r.text.endsWith('…'), r); }
  { const sides = o => L.offPage(box(word('a', 10, 10), 0, { outside: { ...NONE, ...o } })).sides.join(); ok('offPage: the sides something is cut off at; the heading\'s own shape (10 pt over the corner) is not counted', sides({ left: 10, top: 5 }) === '' && sides({ below: 17 }) === 'below' && sides({ right: 40, left: 20 }) === 'left,right'); }
  for (const [n, b] of [['no page size', box(word('a', 1, 1), 0, { width: undefined })], ['size 0', box(word('a', 1, 1), 0, { height: 0 })], ['no letters and no pictures', box([])], ['no boxes', null], ['a place that is not a number', box([['a', 1, null, 3, 4]])], ['the outside not measured', box(word('a', 1, 1), 0, { outside: undefined })], ['the outside half measured', box(word('a', 1, 1), 0, { outside: { left: 0 } })]])
    ok(`offPage: ${n} → throws, never "nothing cut off"`, throwsLike(() => L.offPage(b), /can't be checked/));
  ok('offPage: two pages → throws', throwsLike(() => L.offPage(box(word('a', 1, 1), 0, { pages: 2 })), /2 pages/));

  { const p = panel(async (t, d) => ({ ok: true, pdf: Buffer.from('%PDF-x').toString('base64'), boxes: { pages: 1 }, warnings: ['w'], ms: 5 })), big = new Uint8Array(200000).map((_, i) => i & 255), r = await p.L.compileSlide({ id: '123456789012', tex: 'T', files: [{ name: 'a.png', bytes: big }] });
    ok('compileSlide: pictures sent as they are, the PDF comes back as bytes', r.ok && Buffer.from(r.pdf).toString() === '%PDF-x' && r.boxes.pages === 1 && r.warnings[0] === 'w' && p.asked[0].__d2m === 'helper-compile' && Buffer.from(p.asked[0].job.files[0].b64, 'base64').equals(Buffer.from(big)) && p.asked[0].job.files[0].name === 'a.png'); }
  { const p = panel(async () => ({ ok: true })), r = await p.L.compileSlide({ id: '123456789012', tex: 'T', files: [{ name: 'a.png', bytes: { byteLength: 26e6 } }, { name: 'b.png', bytes: { byteLength: 20e6 } }] }); ok('compileSlide: pictures too big for one call → says so, nothing sent', !r.ok && /too big/.test(r.error) && /46 MB/.test(r.error) && !p.asked.length, r); }
  { const p = panel(async () => ({ ok: false, error: 'Undefined control sequence' })), r = await p.L.compileSlide({ id: '1', tex: '', files: [] }); ok('compileSlide: LaTeX\'s error comes back', !r.ok && /Undefined/.test(r.error)); }
  { const p = panel(async (t, d) => d.picture === '212178282703' ? { ok: true, ext: 'jpg', bytes: new Uint8Array([255, 216]).buffer } : { ok: false, error: 'not there' }), r = await p.L.photo('212178282703'), n = await p.L.photo('111111111111');
    ok('photo: its bytes and kind; not there → the error', r.ok && r.ext === 'jpg' && r.bytes instanceof p.w.Uint8Array && r.bytes.length === 2 && p.asked[0].__d2m === 'picture-file' && !n.ok && /not there/.test(n.error)); }
  { const p = panel(async () => ({ ok: true, helper: '0.1.0' })); ok('status', (await p.L.status()).helper === '0.1.0' && p.asked[0].__d2m === 'helper-status'); }

  const A = O + '/session-authoring-tool/api/nagwa-questions-engine/assets/', png = Buffer.from('PNG!').toString('base64'), Q = '978170407513.01';
  const world = (need, over = {}) => { const has = new Set(); return async (t, d) => { if (t === 'question-file') return over.file ? over.file(d.url) : { ok: true, type: 'font/woff2', bytes: new Uint8Array([1, 2, 3]).buffer };
    d.job.files.forEach(f => has.add(f.url)); const m = (need.find(l => l.some(u => !has.has(u))) || []).filter(u => !has.has(u)); return m.length ? { ok: false, missing: m } : { ok: true, png, width: 1472, height: 400 }; }; };
  { const p = panel(world([[A + 'e.js', A + 'e.css'], [A + 'f.woff2']])), r = await p.L.drawQuestion(Q), qs = p.asked.filter(a => a.__d2m === 'helper-question'), fs_ = p.asked.filter(a => a.__d2m === 'question-file').map(a => a.url);
    ok('drawQuestion: files asked for twice → fetched, then drawn', r.ok && Buffer.from(r.png).toString() === 'PNG!' && r.height === 400 && qs.length === 3 && fs_.length === 3, r);
    ok('drawQuestion: the question\'s page from the Session tool, read only', p.pages.length === 1 && p.pages[0][0] === `/session-authoring-tool/api/questions/${Q}/preview` && !(p.pages[0][1] || {}).method && qs[0].job.url === `${O}/session-authoring-tool/api/questions/${Q}/preview` && Buffer.from(qs[0].job.files[0].b64, 'base64').toString() === PAGE);
    ok('drawQuestion: the page is sent every time, a file only when it is missing', qs.every(q => q.job.files[0].url === q.job.url) && qs.map(q => q.job.files.length).join() === '1,3,2');
    await p.L.drawQuestion('978170407513.02'); ok('drawQuestion: the next question downloads nothing again', p.asked.filter(a => a.__d2m === 'question-file').length === 3); }
  { const p = panel(world([[A + 'e.js', A + 'e.css']])); await Promise.all([1, 2, 3, 4].map(i => p.L.drawQuestion('97817040751' + i))); ok('drawQuestion: four at once → each engine file downloaded once', p.asked.filter(a => a.__d2m === 'question-file').length === 2); }
  { let n = 0; const p = panel(world([[A + 'e.js']], { file: () => ++n === 1 ? { ok: false, error: 'HTTP 502' } : { ok: true, type: 'text/javascript', bytes: new ArrayBuffer(1) } })), r = await p.L.drawQuestion(Q);
    ok('drawQuestion: a file that can\'t be fetched → an error with its name, no picture', !r.ok && !r.png && /e\.js/.test(r.error) && /502/.test(r.error), r); ok('drawQuestion: and it is asked again on Retry', (await p.L.drawQuestion(Q)).ok); }
  { let n = 0; const p = panel(async (t, d) => t === 'question-file' ? { ok: true, type: 'font/woff2', bytes: new ArrayBuffer(1) } : ++n === 2 ? { ok: false, error: 'A font can\'t be read' } : d.job.files.length > 1 ? { ok: true, png } : { ok: false, missing: [A + 'f.woff2'] });
    await p.L.drawQuestion(Q); const r = await p.L.drawQuestion(Q); ok('drawQuestion: after an error the engine\'s files are downloaded again', r.ok && p.asked.filter(a => a.__d2m === 'question-file').length === 2, r); }
  { let k = 0; const p = panel(async t => t === 'question-file' ? { ok: true, type: 'image/png', bytes: new ArrayBuffer(1) } : { ok: false, missing: [A + `n${++k}.png`] }), r = await p.L.drawQuestion(Q); ok('drawQuestion: always something missing → an error after 4 rounds', !r.ok && /n4\.png/.test(r.error) && k === 4, r); }
  { const p = panel(async () => ({ ok: false, error: 'The helper is not running' })), r = await p.L.drawQuestion(Q); ok('drawQuestion: the helper\'s error comes back', !r.ok && /not running/.test(r.error)); }
  for (const [n, a] of [['404', { ok: false, status: 404, text: async () => '' }], ['a sign-in page', { ok: true, status: 200, text: async () => '<html>Login</html>' }]]) { const p = panel(world([]), () => a), r = await p.L.drawQuestion(Q); ok(`drawQuestion: ${n} instead of the question → an error with its ID, nothing drawn`, !r.ok && r.error.includes(Q) && !p.asked.length, r); }
  { const p = panel(world([])); for (const q of ['x', '12', '978170407513/../x', '']) { const r = await p.L.drawQuestion(q); ok(`drawQuestion: ID "${q}" refused`, !r.ok && !p.pages.length); } }
  process.exit(fail ? 1 : 0);
})();
