// Tests the deck download for decks shared only inside Nagwa: background.js (with a fake chrome + fake Google answers)
// → bridge.js (in a headless page) → bytes and file name back in the page. No network.
//   node test-background.js ../extension
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension'));
const DECK = 'https://docs.google.com/presentation/d/1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx/export/pptx';
const bytes = new Uint8Array(9 * 1024 * 1024).map((_, i) => (i * 7) & 255);  // > 2 chunks of 4 MB
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };

function loadBackground(google) {  // google(url) → Response
  let listener = null; const seen = [];
  const chrome = { action: { onClicked: { addListener() {} } }, scripting: {}, tabs: {}, runtime: { onMessage: { addListener: f => { listener = f; } } } };
  const ctx = vm.createContext({ chrome, fetch: async (u, o) => { seen.push(u); return google(u, o); }, crypto: globalThis.crypto, setTimeout, btoa, Uint8Array, String, Map, JSON, Response });
  vm.runInContext(fs.readFileSync(path.join(ext, 'background.js'), 'utf8'), ctx);
  const send = msg => new Promise(res => listener(msg, {}, res));
  return { send, seen };
}
const html = () => new Response('<html>sign in</html>', { status: 200, headers: { 'content-type': 'text/html' } });
const pptx = () => new Response(bytes, { status: 200, headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'content-disposition': `attachment; filename="EG_G04_T1_English_S21_Regular.pptx"; filename*=UTF-8''EG_G04_T1_English_S21_Regular.pptx` } });

(async () => {
  // 1) Nagwa account is the 2nd account signed in to Chrome: first answers are sign-in pages
  {
    const bg = loadBackground(u => (/authuser=1$/.test(u) ? pptx() : html()));
    // bridge.js in a page, talking to this background
    const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only' });
    const w = dom.window; w.chrome = { runtime: { sendMessage: (m, cb) => bg.send(m).then(cb) } };
    w.eval(fs.readFileSync(path.join(ext, 'bridge.js'), 'utf8'));
    ok('bridge announces itself to the engine', w.document.documentElement.dataset.d2mBridge === '1');
    const res = await new Promise(r => { w.addEventListener('message', e => { if (e.data && e.data.__d2m === 'deck-fetch-result') r(e.data); }); w.dispatchEvent(new w.MessageEvent('message', { data: { __d2m: 'deck-fetch', id: 'X', url: DECK }, source: w })); /* jsdom leaves source empty; Chrome sets it */ });
    ok('tries no authuser, then 0, then 1', bg.seen.join(' ') === `${DECK} ${DECK}?authuser=0 ${DECK}?authuser=1`);
    ok('download succeeds with the 2nd account', res.ok === true);
    const got = new Uint8Array(res.bytes || []);
    ok(`all ${bytes.length} bytes come through the chunks unchanged`, got.length === bytes.length && got.every((v, i) => v === bytes[i]));
    ok('file name (= deck title) reaches the page', res.fileName === 'EG_G04_T1_English_S21_Regular.pptx');
  }
  // 2) first account works: one request only
  { const bg = loadBackground(() => pptx()); const r = await bg.send({ type: 'deck-fetch', url: DECK }); ok('one request when the first account can open it', r.ok && bg.seen.length === 1); }
  // 3) no signed-in account can open it
  { const bg = loadBackground(() => html()); const r = await bg.send({ type: 'deck-fetch', url: DECK }); ok('all accounts refused → "no access", 6 tries', !r.ok && /no access/.test(r.error) && bg.seen.length === 6); }
  // 4) deck doesn't exist
  { const bg = loadBackground(() => new Response('', { status: 404 })); const r = await bg.send({ type: 'deck-fetch', url: DECK }); ok('404 everywhere → "deck not found"', !r.ok && r.status === 404 && /not found/.test(r.error)); }
  // 5) server error: stop at once
  { const bg = loadBackground(() => new Response('', { status: 500 })); const r = await bg.send({ type: 'deck-fetch', url: DECK }); ok('500 → stops at once with the status', !r.ok && r.status === 500 && bg.seen.length === 1); }
  // 6) only deck export URLs are allowed
  { const bg = loadBackground(() => pptx()); const r = await bg.send({ type: 'deck-fetch', url: 'https://evil.example/x' }); ok('other URLs refused', !r.ok && bg.seen.length === 0); }
  // v1.17: a pictogram's SVG (for the PNG made in Chrome), only images.nagwa.com/pictogram/{12 digits}.svg
  { const svg = () => new Response('<svg/>', { status: 200, headers: { 'content-type': 'image/svg+xml' } });
    const P = 'https://images.nagwa.com/pictogram/564172629084.svg';
    let bg = loadBackground(svg); let r = await bg.send({ type: 'picture-fetch', url: P }); ok('pictogram SVG fetched, text returned', r.ok && r.text === '<svg/>' && bg.seen.length === 1);
    bg = loadBackground(svg); r = await bg.send({ type: 'picture-fetch', url: 'https://images.nagwa.com/x/564172629084.svg' }); ok('picture-fetch: other URLs refused', !r.ok && bg.seen.length === 0);
    bg = loadBackground(svg); r = await bg.send({ type: 'picture-fetch', url: P + '?x=1' }); ok('picture-fetch: URL with extra parts refused', !r.ok && bg.seen.length === 0);
    bg = loadBackground(() => html()); r = await bg.send({ type: 'picture-fetch', url: P }); ok('picture-fetch: not an SVG → refused', !r.ok && /not an SVG/.test(r.error)); }
  // v1.19 Edit log: only an Apps Script /exec URL, only rows of 11 short texts, only those rows are sent
  { const L = 'https://script.google.com/macros/s/AKfyTEST_log/exec';
    const row = ['v1.19', '125180624168', '182141835396', 'T', '2', 'Connect Plus', 'cards', 'moved', 'picture fig1.png', 'x 1, y 1', 'x 2, y 1'];
    let body = null;
    let bg = loadBackground((u, o) => { body = o.body; return new Response(JSON.stringify({ ok: true, added: 1 }), { status: 200, headers: { 'content-type': 'application/json' } }); });
    let r = await bg.send({ type: 'writer-call', url: L, payload: { action: 'log-edits', rows: [row], extra: 'x' } });
    ok('Edit log call goes through, with only the rows', r.ok && r.data.added === 1 && body === JSON.stringify({ action: 'log-edits', rows: [row] }));
    const bad = [{ url: L, rows: [row.slice(1)] }, { url: L, rows: [[...row.slice(1), 'x'.repeat(2001)]] }, { url: L, rows: Array(101).fill(row) }, { url: 'https://evil.example/exec', rows: [row] }];
    bg = loadBackground(() => { throw new Error('should not be called'); });
    const res = await Promise.all(bad.map(b => bg.send({ type: 'writer-call', url: b.url, payload: { action: 'log-edits', rows: b.rows } })));
    ok('Edit log: wrong row shape, long text, too many rows, other URL refused, nothing sent', res.every(x => !x.ok && /not allowed/.test(x.error)) && bg.seen.length === 0);
    bg = loadBackground(() => html()); r = await bg.send({ type: 'writer-call', url: L, payload: { action: 'log-edits', rows: [row] } }); ok('Edit log not allowed yet → asks for permission', !r.ok && r.needsAuth); }
  // v1.20 approved skips: always the one skipping_validations sheet as CSV, with each signed-in account; nothing from the page
  { const S = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo\/gviz\/tq\?tqx=out:csv&sheet=skipping_validations&range=A:C/;
    const csv = () => new Response('"metasession_id","section_id","permission_tag"\n"486130751356","715191083653","free_worksheet_question_count"\n', { status: 200, headers: { 'content-type': 'text/csv; charset=utf-8' } });
    let bg = loadBackground(u => (/authuser=1$/.test(u) ? csv() : html()));
    let r = await bg.send({ type: 'skips-fetch', url: 'https://evil.example/x' });
    ok('skips: the one sheet only (a URL from the page is ignored), tries each account, CSV text back', r.ok && /^"metasession_id"/.test(r.text) && bg.seen.length === 3 && bg.seen.every(u => S.test(u)) && /&authuser=1$/.test(bg.seen[2]));
    bg = loadBackground(() => html()); r = await bg.send({ type: 'skips-fetch' }); ok('skips: no account can read it → "no access", 6 tries', !r.ok && /no access/.test(r.error) && bg.seen.length === 6);
    bg = loadBackground(() => new Response('', { status: 500 })); r = await bg.send({ type: 'skips-fetch' }); ok('skips: 500 → stops at once', !r.ok && r.status === 500 && bg.seen.length === 1); }
  // v1.34 Graphics status: only the session tag comes from the page; fixed tabs, only that tag's rows asked for, the account
  // that worked is tried first for the next tabs
  { const G = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/(167G4aEN_i5noIDjBOErPP5zMhopJzKPxtqE_szOR5ik|1NeIf27K1HjyoxMSGenVu9DhB1YyKBC54LluLOjdzfmg)\/gviz\/tq\?tqx=out:csv&headers=1&gid=\d+&tq=/;
    const csv = () => new Response('"Question ID","Session Tagging","Graphics Status"\n', { status: 200, headers: { 'content-type': 'text/csv; charset=utf-8' } });
    let bg = loadBackground(u => (/authuser=1$/.test(u) ? csv() : html()));
    let r = await bg.send({ type: 'graphics-fetch', tag: 'EG_G02_T1_Connect Plus_S04_Regular', url: 'https://evil.example/x' });
    const q = decodeURIComponent((bg.seen[0].split('&tq=')[1] || '').replace(/&authuser=\d$/, ''));
    ok('graphics: 7 fixed tabs, the tag only as a row filter, the account that worked first', r.ok && Object.keys(r.tabs).length === 7 && bg.seen.every(u => G.test(u))
      && q === "select * where lower(E) contains 'eg_g02_t1_connect plus_s04_regular'" && bg.seen.length === 3 + 6 && bg.seen.slice(3).every(u => /&authuser=1$/.test(u)));
    bg = loadBackground(() => { throw new Error('should not be called'); });
    const bad = await Promise.all(["x' or 1=1 or E='", 'EG"G', '', 'a'.repeat(200)].map(tag => bg.send({ type: 'graphics-fetch', tag })));
    ok('graphics: a tag with quotes or other signs, empty or too long → refused, nothing fetched', bad.every(x => !x.ok && /not a session tag/.test(x.error)) && bg.seen.length === 0);
    r = await loadBackground(u => /1NeIf27/.test(u) ? html() : csv()).send({ type: 'graphics-fetch', tag: 'EG_G01_T2_اللغة العربية_S21_Regular' });
    ok('graphics: Arabic tags allowed; a sheet with no access → the other one kept, the error said', r.ok && Object.keys(r.tabs).length === 2 && /no access to the Graphics sheet/.test(r.errors['q-languages'])); }
  { const bg = loadBackground(u => /1NeIf27/.test(u) ? html() : new Response('"a"\n', { status: 200, headers: { 'content-type': 'text/csv' } }));
    await bg.send({ type: 'graphics-fetch', tag: 'EG_G06_T2_English_S02_Regular' });
    ok('graphics: no access to the questions sheet → its other 4 tabs not tried (6 tries, not 30)', bg.seen.filter(u => /1NeIf27/.test(u)).length === 6); }
  // v1.34 Graphics notify: only an /exec URL, only the tag and a 12-digit session ID are sent
  { const N = 'https://script.google.com/macros/s/AKfyGFX/exec'; let body = null;
    let bg = loadBackground((u, o) => { body = o.body; return new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } }); });
    let r = await bg.send({ type: 'writer-call', url: N, payload: { action: 'watch-graphics', tag: 'EG_G06_T2_English_S02_Regular', session: '589108539046', email: 'x@y.z' } });
    ok('Graphics notify: goes through with the tag and session only', r.ok && body === JSON.stringify({ action: 'watch-graphics', tag: 'EG_G06_T2_English_S02_Regular', session: '589108539046' }));
    bg = loadBackground(() => { throw new Error('should not be called'); });
    const res = await Promise.all([[N, "x' or 1", '589108539046'], [N, 'EG_G06', '58910853904'], ['https://evil.example/exec', 'EG_G06_T2_English_S02_Regular', '589108539046']]
      .map(([url, tag, session]) => bg.send({ type: 'writer-call', url, payload: { action: 'watch-graphics', tag, session } })));
    ok('Graphics notify: bad tag, bad session ID, other URL refused, nothing sent', res.every(x => !x.ok && /not allowed/.test(x.error)) && bg.seen.length === 0); }
  process.exit(fail ? 1 : 0);
})();
