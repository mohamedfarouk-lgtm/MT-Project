// Tests the Tampermonkey part of deck-to-mt.user.js with a simulated Tampermonkey (no network):
// deck download with each signed-in Google account, errors, Deck writer limits, the QMS button, the update check.
//   node test-userscript.js ../userscript/deck-to-mt.user.js
const fs = require('fs'), path = require('path');
const { JSDOM, requestInterceptor } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const file = path.resolve(process.argv[2] || path.join(__dirname, '../userscript/deck-to-mt.user.js'));
const src = fs.readFileSync(file, 'utf8');
const DECK = 'https://docs.google.com/presentation/d/1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx/export/pptx';
const WRITER = 'https://script.google.com/macros/s/AKfyTEST_writer/exec';
const bytes = new Uint8Array(3 * 1024 * 1024).map((_, i) => (i * 13) & 255);
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const PPTX_H = 'content-type: application/vnd.openxmlformats-officedocument.presentationml.presentation\r\ncontent-disposition: attachment; filename*=UTF-8\'\'EG_G04_T1_English_S21_Regular.pptx\r\n';

// Tampermonkey storage shared by every simulated tab (as in the browser)
const store = {}, listeners = new Map(); let lid = 0; const tabs = [];
function page(url, google, version = '0.1', body = '', before = null) {
  const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>${body}</body></html>`, { url, runScripts: 'outside-only' });
  return install(dom.window, google, version, before);
}
// the simulated Tampermonkey in one window (a tab, or a frame inside a tab), then the built script
function install(w, google, version = '0.1', before = null) {
  const seen = [];
  w.unsafeWindow = w; w.GM_info = { script: {} };
  w.GM_getValue = k => store[k]; w.GM_deleteValue = k => { delete store[k]; };
  w.GM_setValue = (k, v) => { const o = store[k]; store[k] = v; for (const [, l] of listeners) if (l.k === k) setTimeout(() => l.f(k, o, v, true), 0); };
  w.GM_addValueChangeListener = (k, f) => { listeners.set(++lid, { k, f }); return lid; };
  w.GM_removeValueChangeListener = id => listeners.delete(id);
  w.GM_openInTab = u => { const t = { url: u, closed: false, close() { t.closed = true; } }; tabs.push(t); return t; };
  w.GM_xmlhttpRequest = o => setTimeout(() => {
    seen.push(o.url);
    if (/raw\.githubusercontent/.test(o.url)) return o.onload({ status: 200, responseText: `// @version      ${version}\n` });
    const r = google(o); r.error ? o.onerror(r) : o.onload(r);
  }, 1);
  w.postMessage = (data) => setTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
  w.open = u => { w.opened = u; };
  w.GM_registerMenuCommand = (name, f) => { (w.menu ||= {})[name] = f; };
  if (before) before(w);
  w.eval(src);
  const ask = (type, data) => new Promise(res => {
    const on = e => { if (e.data && e.data.__d2m === type + '-result' && e.data.id === 'X') {  // the panel takes only the answer to its own message
      w.removeEventListener('message', on); res(e.data); } };
    w.addEventListener('message', on); w.postMessage({ __d2m: type, id: 'X', ...data });
    if (/^(helper-|picture-file|question-file|new-ids)/.test(type)) setTimeout(() => res({ ok: false, error: 'no answer' }), 1000);  // a script without these calls never answers
  });
  return { w, seen, ask };
}
const html = () => ({ status: 200, responseHeaders: 'content-type: text/html\r\n', response: new ArrayBuffer(10), responseText: '<html>' });
const pptx = () => ({ status: 200, responseHeaders: PPTX_H, response: bytes.buffer });
const SAT = 'https://content-tools.nagwa.com/session-authoring-tool/';
const wait = ms => new Promise(r => setTimeout(r, ms));
const FRAME_SRC = 'https://content-tools.nagwa.com/session-authoring-tool/api/auth/session';  // the batch page's frame address (engine.js FRAME_SRC)
// A Session tool tab holding one frame (name, url); the simulated Tampermonkey and the built script run in the frame's window.
// jsdom ignores @noframes, so without the loader's own frame guard the script would run in every frame here.
function framePage(url, name, google, version = '0.1', nested = false) {
  const answer = req => {
    const u = new URL(req.url);
    if (u.href === FRAME_SRC) return new Response(JSON.stringify({ ok: true, user: { email: 'tester@nagwa.com' } }), { status: 200, headers: { 'content-type': 'application/json' } });
    return new Response('<!DOCTYPE html><html><head></head><body></body></html>', { status: 200, headers: { 'content-type': 'text/html' } });
  };
  const top = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: SAT, runScripts: 'outside-only', resources: { interceptors: [requestInterceptor(answer)] } });
  // nested: the frame sits inside another Session tool frame (its parent is not the top frame)
  let holderLoaded = Promise.resolve(top.window);
  if (nested) { const h = top.window.document.createElement('iframe'); h.src = SAT; holderLoaded = new Promise(r => h.addEventListener('load', () => r(h.contentWindow), { once: true })); top.window.document.body.appendChild(h); }
  return holderLoaded.then(hw => new Promise((resolve, reject) => {
    const f = hw.document.createElement('iframe');
    if (name) f.name = name;
    f.src = url;
    const t = setTimeout(() => reject(new Error('frame did not load: ' + url)), 10000);
    f.addEventListener('load', () => {
      clearTimeout(t);
      const fw = f.contentWindow, scripts = [];
      fw.name = name;  // jsdom doesn't copy the iframe's name into the frame's window.name; Chrome does
      const before = w => new w.MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.tagName === 'SCRIPT') scripts.push(n.textContent); })
        .observe(w.document, { childList: true, subtree: true });
      const p = install(fw, google, version, before);
      resolve({ ...p, scripts, top: top.window, frame: f });
    }, { once: true });
    hw.document.body.appendChild(f);
  }));
}

(async () => {
  { const p = page(SAT, o => (/authuser=1$/.test(o.url) ? pptx() : html()));
    ok('says it is the bridge (the engine uses it)', p.w.document.documentElement.dataset.d2mBridge === '1' && p.w.document.documentElement.dataset.d2mHost === 'userscript');
    const r = await p.ask('deck-fetch', { url: DECK });
    ok('tries no authuser, then 0, then 1', p.seen.filter(u => u.startsWith(DECK)).join(' ') === `${DECK} ${DECK}?authuser=0 ${DECK}?authuser=1`);
    const got = new Uint8Array(r.bytes || []);
    ok('deck downloaded with the 2nd Google account, all bytes', r.ok && got.length === bytes.length && got.every((v, i) => v === bytes[i]));
    ok('file name (= deck title) comes through', r.fileName === 'EG_G04_T1_English_S21_Regular.pptx');
    ok('launcher shown on the Session tool', p.w.document.querySelector('#d2m-launcher').style.display !== 'none');
    await wait(20); ok('no Update button when GitHub has the same or an older version', p.w.document.querySelector('#d2m-launcher').shadowRoot.querySelector('#u').hidden);
  }
  { const p = page(SAT, html); const r = await p.ask('deck-fetch', { url: DECK }); ok('no account can open it → "no access" after 6 tries', !r.ok && /no access/.test(r.error) && p.seen.filter(u => u.startsWith(DECK)).length === 6); }
  { const p = page(SAT, () => ({ status: 404, responseHeaders: '' })); const r = await p.ask('deck-fetch', { url: DECK }); ok('404 → "deck not found"', !r.ok && r.status === 404 && /not found/.test(r.error)); }
  { const p = page(SAT, () => ({ status: 500, responseHeaders: '' })); const r = await p.ask('deck-fetch', { url: DECK }); ok('500 → stops at once', !r.ok && r.status === 500 && p.seen.filter(u => u.startsWith(DECK)).length === 1); }
  { const p = page(SAT, pptx); const r = await p.ask('deck-fetch', { url: 'https://evil.example/x.pptx' }); ok('other URLs refused', !r.ok && !p.seen.some(u => /evil/.test(u))); }
  { const p = page(SAT, o => ({ status: 200, responseHeaders: 'content-type: application/json\r\n', responseText: JSON.stringify({ ok: true, replaced: 2, sent: o.data }) }));
    const good = { action: 'replace-question-ids', deck: '1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx', pairs: [['new-1', '123456789012']] };
    const r = await p.ask('writer-call', { url: WRITER, payload: good });
    ok('Deck writer call goes through', r.ok && r.data.replaced === 2 && JSON.parse(r.data.sent).pairs[0][1] === '123456789012');
    const bad1 = await p.ask('writer-call', { url: WRITER, payload: { ...good, action: 'delete-everything' } });
    const bad2 = await p.ask('writer-call', { url: 'https://script.google.com/macros/s/X/exec?x=1', payload: good });
    const bad3 = await p.ask('writer-call', { url: WRITER, payload: { ...good, pairs: [['a', 'not-an-id']] } });
    ok('Deck writer: other actions, URLs or IDs refused', [bad1, bad2, bad3].every(x => !x.ok && /not allowed/.test(x.error)));
    // v1.19 Edit log: only rows of 11 short texts, only the log-edits action, only an /exec URL
    const row = ['v1.19', '125180624168', '182141835396', 'T', '2', 'Connect Plus', 'cards', 'moved', 'picture fig1.png', 'x 1, y 1', 'x 2, y 1'];
    const lg = await p.ask('writer-call', { url: WRITER, payload: { action: 'log-edits', rows: [row] } });
    ok('Edit log call goes through, with only the rows', lg.ok && JSON.stringify(JSON.parse(lg.data.sent)) === JSON.stringify({ action: 'log-edits', rows: [row] }));
    const lb = await Promise.all([
      p.ask('writer-call', { url: WRITER, payload: { action: 'log-edits', rows: [row.slice(1)] } }),
      p.ask('writer-call', { url: WRITER, payload: { action: 'log-edits', rows: [[...row.slice(1), 'x'.repeat(2001)]] } }),
      p.ask('writer-call', { url: WRITER, payload: { action: 'log-edits', rows: Array(101).fill(row) } }),
      p.ask('writer-call', { url: 'https://evil.example/exec', payload: { action: 'log-edits', rows: [row] } }),
      p.ask('writer-call', { url: WRITER, payload: { action: 'log-edits', rows: [[...row.slice(1), { x: 1 }]] } })]);
    ok('Edit log: wrong row shape, long text, too many rows, other URL, non-text refused', lb.every(x => !x.ok && /not allowed/.test(x.error)));
  }
  { const p = page(SAT, () => ({ status: 200, responseHeaders: 'content-type: text/html\r\n', responseText: '<html>' }));
    const r = await p.ask('writer-call', { url: WRITER, payload: { action: 'replace-question-ids', deck: '1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx', pairs: [['n', '123456789012']] } });
    ok('Deck writer not allowed yet → asks for permission', !r.ok && r.needsAuth); }
  // v1.20 approved skips: the one skipping_validations sheet as CSV, with each signed-in account
  { const p = page(SAT, o => (/authuser=2$/.test(o.url) ? { status: 200, responseHeaders: 'content-type: text/csv; charset=utf-8\r\n', responseText: '"metasession_id","section_id","permission_tag"\n"486130751356","715191083653","free_worksheet_question_count"\n' } : html()));
    const r = await p.ask('skips-fetch', { url: 'https://evil.example/x' }); const s = p.seen.filter(u => !/raw\.githubusercontent/.test(u));
    ok('skips: the one sheet only, tries each account, CSV text back', r.ok && /^"metasession_id"/.test(r.text) && s.length === 4 && s.every(u => u.startsWith('https://docs.google.com/spreadsheets/d/1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo/gviz/tq?tqx=out:csv&sheet=skipping_validations&range=A:C')));
    const p2 = page(SAT, html); const r2 = await p2.ask('skips-fetch', {}); ok('skips: no account can read it → "no access"', !r2.ok && /no access/.test(r2.error)); }
  // v1.34 Graphics status: fixed tabs, the tag only as a row filter (checked), the account that worked first
  { const p = page(SAT, o => (/authuser=2$/.test(o.url) ? { status: 200, responseHeaders: 'content-type: text/csv; charset=utf-8\r\n', responseText: '"Question ID","Session Tagging","Graphics Status"\n' } : html()));
    const r = await p.ask('graphics-fetch', { tag: 'EG_G06_T2_English_S02_Regular', url: 'https://evil.example/x' }); const s = p.seen.filter(u => !/raw\.githubusercontent/.test(u));
    ok('graphics: 6 fixed tabs, only this tag\'s rows asked for, account 2 reused', r.ok && Object.keys(r.tabs).length === 6 && s.length === 4 + 5
      && s.every(u => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/(1E9VPDP4_5gbnFpLK4yjoLPGfinEUCiDEd9f6KLOyRcQ|1NeIf27K1HjyoxMSGenVu9DhB1YyKBC54LluLOjdzfmg)\/gviz\/tq\?tqx=out:csv&headers=1&gid=\d+&tq=select%20\*%20where%20lower\([EP]\)%20contains%20'eg_g06_t2_english_s02_regular'/.test(u)));
    const r2 = await p.ask('graphics-fetch', { tag: "x' or E='" }); ok('graphics: a tag with a quote → refused', !r2.ok && /not a session tag/.test(r2.error)); }
  { const N = 'https://script.google.com/macros/s/AKfyGFX/exec'; let body = null;
    const p = page(SAT, o => { if (o.url === N) { body = o.data; return { status: 200, responseHeaders: 'content-type: application/json\r\n', responseText: '{"ok":true}' }; } return html(); });
    const r = await p.ask('writer-call', { url: N, payload: { action: 'watch-graphics', tag: 'EG_G06_T2_English_S02_Regular', session: '589108539046', email: 'x@y.z' } });
    const r2 = await p.ask('writer-call', { url: N, payload: { action: 'watch-graphics', tag: "x' or 1", session: '589108539046' } });
    ok('Graphics notify: the tag and session only; a bad tag refused', r.ok && body === JSON.stringify({ action: 'watch-graphics', tag: 'EG_G06_T2_English_S02_Regular', session: '589108539046' }) && !r2.ok && /not allowed/.test(r2.error)); }
  { const p = page('https://qms.nagwa.com/jobs', pptx); ok('QMS: no button on other pages', p.w.document.querySelector('#d2m-launcher').style.display === 'none');
    ok('QMS: not a bridge', !p.w.document.documentElement.dataset.d2mBridge); }
  { const p = page('https://qms.nagwa.com/questions/123456', pptx); const b = p.w.document.querySelector('#d2m-launcher');
    ok('QMS job page: "tick all questions" button', b.style.display !== 'none' && /tick all/.test(b.shadowRoot.querySelector('#go').textContent)); }
  { const p = page(SAT, pptx, '9.9'); await wait(20); const u = p.w.document.querySelector('#d2m-launcher').shadowRoot.querySelector('#u');
    ok('newer version on GitHub → "Update to v9.9" button', !u.hidden && /9\.9/.test(u.textContent) && p.w.document.documentElement.dataset.d2mUpdate === '9.9');
    u.click(); ok('Update opens the install link (Tampermonkey shows Update)', /deck-to-mt\.user\.js$/.test(p.w.opened || '')); }
  /* ---------- the helper on this PC (Build on this PC) ---------- */
  { const HELP = 'http://127.0.0.1:47615', CODE = 'ABCD2345', KEY = 'd2m-helper-code', J = 'content-type: application/json\r\n';
    const json = (o, status = 200) => ({ status, responseHeaders: J, responseText: JSON.stringify(o) }), heard = [];
    const helper = o => { heard.push({ url: o.url, method: o.method, code: (o.headers || {})['X-D2M-Code'], data: o.data }); return (o.headers || {})['X-D2M-Code'] === CODE ? json({ ok: true, helper: '0.1.0', pdf: 'UERG' }) : json({ ok: false, error: 'wrong code' }, 401); };
    let p = page(SAT, helper); delete store[KEY];
    let r = await p.ask('helper-compile', { job: { id: '1' } }); ok('helper: no code yet → "Connect the helper first", nothing sent', !r.ok && /Connect the helper/.test(r.error) && !heard.length);
    const menu = Object.keys(p.w.menu || {}).find(k => /connect the helper on this PC/.test(k)), says = []; ok('helper: a menu command to connect it', !!menu);
    const pair = async typed => { says.length = 0; p.w.prompt = () => typed; p.w.alert = t => says.push(t); if (menu) await p.w.menu[menu](); return says.join(); };
    ok('helper: a wrong code is not kept', /not right/.test(await pair('ABCD2346')) && !store[KEY]); ok('helper: no code typed → nothing', await pair(null) === '' && !store[KEY]);
    heard.length = 0; ok('helper: something that is not a code is not even sent', /8 letters/.test(await pair('hello')) && !heard.length && !store[KEY]);
    ok('helper: the right code, typed in small letters with a space → kept', /connected/i.test(await pair(' abcd 2345 ')) && store[KEY] === CODE);
    heard.length = 0; r = await p.ask('helper-compile', { job: { id: '123456789012', tex: 'x' }, url: 'https://evil.example', code: 'ZZZZ9999' });
    ok('helper: compile goes to the helper with the kept code; an address or code from the page is not used', r.ok && r.pdf === 'UERG' && heard.length === 1 && heard[0].url === HELP + '/compile' && heard[0].method === 'POST' && heard[0].code === CODE && heard[0].data === JSON.stringify({ id: '123456789012', tex: 'x' }));
    const st = await p.ask('helper-status', {}), qd = await p.ask('helper-question', { job: { url: 'https://x' } });
    ok('helper: status and question', st.ok && qd.ok && heard[1].url === HELP + '/status' && heard[1].method === 'GET' && heard[2].url === HELP + '/question');
    ok('helper: no answer to the page has the code', ![r, st, qd].some(x => JSON.stringify(x).includes(CODE)) && !p.w.document.documentElement.outerHTML.includes(CODE));
    heard.length = 0; r = await p.ask('helper-compile', { job: { tex: 'x'.repeat(61e6) } }); ok('helper: over 60 MB is not sent (Tampermonkey would answer nothing any more)', !r.ok && /too big/.test(r.error) && !heard.length);
    store[KEY] = 'OLDC2345'; r = await p.ask('helper-status', {}); ok('helper: another code since → says to connect again', !r.ok && /code is not right/i.test(r.error) && /connect the helper/i.test(r.error)); store[KEY] = CODE;
    p = page(SAT, () => ({ error: 'refused' })); r = await p.ask('helper-status', {}); ok('helper: off → "The helper is not running"', !r.ok && /The helper is not running/.test(r.error));
    p = page(SAT, () => html()); r = await p.ask('helper-status', {}); ok('helper: another program on its port → not taken as the helper', !r.ok && /not running|another program/.test(r.error));
    p = page(SAT, () => json({ ok: false, error: 'too big' }, 413)); r = await p.ask('helper-compile', { job: {} }); ok('helper: its own error comes back', !r.ok && /too big/.test(r.error));
    heard.length = 0; p = page('https://qms.nagwa.com/jobs', helper); ok('helper: not answered on QMS, no menu there', await Promise.race([p.ask('helper-status', {}), wait(80).then(() => null)]) === null && !heard.length && !Object.keys(p.w.menu || {}).length);
    ok('helper: only the helper of this computer may be reached', /@connect\s+127\.0\.0\.1\n/.test(src) && !/@connect\s+(\*|localhost)/.test(src)); }
  { const svc = 'https://12digit.nagwa.com/get.bulk.codes/', ids = n => Array.from({ length: n }, (_, i) => String(100000000001 + i)), answer = body => ({ status: 200, responseHeaders: 'content-type: application/json\r\n', responseText: typeof body === 'string' ? body : JSON.stringify(body) }); let sent = [];
    const with12 = a => page(SAT, o => { if (/12digit/.test(o.url)) sent.push(o); return typeof a === 'function' ? a(o) : a; });
    let r = await with12(answer(ids(3))).ask('new-ids', { count: 3 });
    ok('new IDs: the exact count asked once, no sign-in sent', r.ok && r.ids.join() === ids(3).join() && sent.length === 1 && sent[0].url === svc + '3/cps/cps.system/' && sent[0].method === 'GET' && sent[0].anonymous === true, r);
    r = await with12(answer(ids(2).map(Number))).ask('new-ids', { count: 2 }); ok('new IDs: numbers are read as IDs', r.ok && r.ids.join() === ids(2).join());
    for (const [name, a] of [['one too few', answer(ids(2))], ['one too many', answer(ids(4))], ['a repeated one', answer([...ids(2), ids(1)[0]])], ['11 digits', answer([...ids(2), '12345678901'])], ['not JSON', answer('<html>')], ['not a list', answer({ ids: ids(3) })], ['HTTP 500', { status: 500, responseHeaders: '', responseText: JSON.stringify(ids(3)) }], ['no connection', { error: 'x' }]]) {
      sent = []; r = await with12(a).ask('new-ids', { count: 3 }); ok(`new IDs: ${name} → an error, no IDs, not asked again`, !r.ok && !r.ids && !!r.error && sent.length === 1, r); }
    for (const count of [0, -1, 81, 2.5, '3', '3/../../x', null, undefined]) { sent = []; r = await with12(answer(ids(3))).ask('new-ids', { count }); ok(`new IDs: count ${count} → refused, nothing sent`, !r.ok && /not allowed/.test(r.error) && !sent.length, r); }
    sent = []; const q = page('https://qms.nagwa.com/jobs', o => { if (/12digit/.test(o.url)) sent.push(o); return answer(ids(3)); }); ok('new IDs: not answered on QMS', await Promise.race([q.ask('new-ids', { count: 3 }), wait(80).then(() => null)]) === null && !sent.length);
    ok('new IDs: Tampermonkey may reach the service', /@connect\s+12digit\.nagwa\.com\n/.test(src)); }
  { const jpg = new Uint8Array([255, 216, 255, 224, 1, 2]).buffer, pngB = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]).buffer, bin = b => ({ status: 200, responseHeaders: 'content-type: binary/octet-stream\r\n', response: b }), no = { status: 403, responseHeaders: '', response: new ArrayBuffer(0) };
    let p = page(SAT, o => /\.jpg$/.test(o.url) ? bin(jpg) : no), r = await p.ask('picture-file', { picture: '212178282703' });
    ok('photo: {id}.jpg from images.nagwa.com, no sign-in sent', r.ok && r.ext === 'jpg' && r.bytes.byteLength === 6 && p.seen.filter(u => /images/.test(u)).join() === 'https://images.nagwa.com/212178282703.jpg');
    p = page(SAT, o => /\.png$/.test(o.url) ? bin(pngB) : no); r = await p.ask('picture-file', { picture: '212178282703' }); ok('photo: .jpg refused, then .png', r.ok && r.ext === 'png');
    p = page(SAT, () => no); r = await p.ask('picture-file', { picture: '212178282703' }); ok('photo: not there → says so with the ID', !r.ok && /212178282703/.test(r.error) && p.seen.filter(u => /images/.test(u)).length === 3);
    p = page(SAT, () => html()); r = await p.ask('picture-file', { picture: '212178282703' }); ok('photo: a web page is not a picture', !r.ok && !r.bytes);
    p = page(SAT, () => ({ status: 500, responseHeaders: '' })); r = await p.ask('picture-file', { picture: '212178282703' }); ok('photo: a server error is not "not there"', !r.ok && /500/.test(r.error));
    p = page(SAT, () => bin(jpg)); for (const id of ['../x', '12', '', undefined]) { r = await p.ask('picture-file', { picture: id }); ok(`photo: ID ${id} refused`, !r.ok && !p.seen.some(u => /images/.test(u))); } }
  { const T = 'https://content-tools.nagwa.com/session-authoring-tool/api/', good = [T + 'nagwa-questions-engine/assets/index-CTw7lI5V.js', T + 'questions/543190157023/v/60cd0ffa05e6/assets/543190157023_01.png', T + 'questions/814148052614.01/v/92a12fb3b2aa/assets/814148052614_01.mp3',
      'https://classes-resources.nagwa.com/engines/unzipped/nagwa_questions_engine/assets/a-b_1.woff2', 'https://session-authoring-tool-assets.nagwa.com/cdn/public/question-assets/1/2/x.png'];
    const bad = ['http://content-tools.nagwa.com/session-authoring-tool/api/nagwa-questions-engine/assets/a.js', T + 'new-session?session_id=1', T + 'nagwa-questions-engine/assets/../../new-session', T + 'questions/543190157023/preview', 'https://evil.example/engines/a.js', 'https://classes-resources.nagwa.com.evil.example/engines/a.js', 'https://classes-resources.nagwa.com/engines/%2e%2e/a', T + 'nagwa-questions-engine/assets/a.js?x=1', 'file:///etc/hosts', '', undefined];
    let p = page(SAT, () => ({ status: 200, responseHeaders: 'content-type: font/woff2; x\r\n', response: new ArrayBuffer(5) })), all = [];
    for (const url of good) all.push(await p.ask('question-file', { url })); ok('question file: the engine\'s and the questions\' own files', all.every(r => r.ok && r.type === 'font/woff2' && r.bytes.byteLength === 5));
    const n = p.seen.length; all = []; for (const url of bad) all.push(await p.ask('question-file', { url })); ok('question file: any other address → not allowed, nothing asked', all.every(r => !r.ok && /not allowed/.test(r.error)) && p.seen.length === n);
    p = page(SAT, () => html()); let r = await p.ask('question-file', { url: good[0] }); ok('question file: a sign-in page is not a file', !r.ok && !r.bytes);
    p = page(SAT, () => ({ status: 404, responseHeaders: '' })); r = await p.ask('question-file', { url: good[1] }); ok('question file: 404 → an error', !r.ok && /404/.test(r.error)); }
  /* ---------- publishing a QMS update job (moves / updates) ---------- */
  const JOB = '257557f8-fada-4f24-9e86-fc45f50c2d12', JOBURL = `https://qms.nagwa.com/questions/update/questions/${JOB}`;
  const card = (id, label = 'Publish') => `<div class="question-card"><h3 class="question-card__title">Question <span class="question-card__id">(${id})</span></h3><button class="question-card__publish-btn"><span>${label}</span></button></div>`;
  const tabsBar = (all, pub) => `<button class="filter-tabs__button">All (${all})</button><button class="filter-tabs__button">Published (${pub})</button><button class="filter-tabs__button">Unpublished (${all - pub})</button>`;
  { const p = page(SAT, pptx);
    ok('Session tool: says it can publish', p.w.document.documentElement.dataset.d2mPublish === '1');
    const bad = []; for (const d of [{ jobId: 'x', ids: ['974159753023'] }, { jobId: JOB, ids: ['abc'] }, { jobId: JOB, ids: [] }]) bad.push(await p.ask('qms-publish', d));
    ok('publish: bad job ID / question IDs refused, no tab opened', bad.every(r => !r.ok && /not allowed/.test(r.error)) && !tabs.length);
    const pr = p.ask('qms-publish', { jobId: JOB, ids: ['974159753023'] });
    await wait(10);
    ok('publish: request kept in Tampermonkey storage (not in the link), QMS job tab opened', tabs.length === 1 && tabs[0].url === JOBURL && store['d2m-publish'] && store['d2m-publish'].jobId === JOB);
    const req = store['d2m-publish'];
    store['d2m-publish-result'] = undefined; p.w.GM_setValue('d2m-publish-result', { nonce: 'someone-else', ok: true });
    await wait(20); ok('publish: an answer for another request is ignored', store['d2m-publish'] && !tabs[0].closed);
    p.w.GM_setValue('d2m-publish-result', { nonce: req.nonce, ok: true, published: 1 });
    const r = await pr; ok('publish: the QMS answer comes back, the tab is closed, the request removed', r.ok && tabs[0].closed && !store['d2m-publish']);
  }
  { const p = page(SAT, pptx);
    const result = p.ask('qms-publish', {jobId: JOB, ids: ['974159753023']});
    await wait(20);
    store['d2m-publish-result'] = {nonce: store['d2m-publish'].nonce, ok:true, published:1};
    ok('a stored confirmation is recovered after a missed notification', (await result).ok);
    const closed = p.ask('qms-publish', {jobId: JOB, ids: ['974159753023']});
    await wait(20); tabs.at(-1).close();
    ok('closing the QMS job tab ends the wait', /tab closed/.test((await closed).error));
  }
  { // QMS side, job page: only the requested question is published
    store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'N1', at: Date.now() };
    const clicked = [];
    page(JOBURL, pptx, '0.1', tabsBar(2, 0) + card('974159753023') + card('111111111111'), w => w.document.querySelectorAll('.question-card__publish-btn').forEach(b => b.addEventListener('click', () => clicked.push(b.closest('.question-card').querySelector('.question-card__id').textContent))));
    await wait(4500);
    ok('QMS: presses Publish only for the requested question, then checks after reloading', clicked.join() === '(974159753023)' && store['d2m-publish'].phase === 'verify');
  }
  { // seen in QMS 2026-12-03: the card shows while the job is still processing (Unpublished 0); pressing Publish then fails
    store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'N1b', at: Date.now(), reloads: 12 }; delete store['d2m-publish-result'];
    let n = 0, polls = 0;
    page(JOBURL, pptx, '0.1', tabsBar(1, 0).replace('Unpublished (1)', 'Unpublished (0)') + card('974159753023'), w => {
      w.setTimeout = (fn, ms, ...a) => { if (ms === 1000) polls++; return setTimeout(fn, 0, ...a); };
      w.document.querySelector('.question-card__publish-btn').addEventListener('click', () => n++);
    });
    for (let i = 0; i < 100 && !store['d2m-publish-result']; i++) await wait(20);
    ok('QMS: job still processing (card shown, Unpublished 0) → nothing pressed, says it is not ready', n === 0 && polls === 60 && store['d2m-publish-result'] && !store['d2m-publish-result'].ok && /not ready/.test(store['d2m-publish-result'].error)); }
  { store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'N2', at: Date.now(), phase: 'verify' }; delete store['d2m-publish-result'];
    page(JOBURL, pptx, '0.1', tabsBar(1, 1)); await wait(50);
    ok('QMS: all of the job published → answers ok', store['d2m-publish-result'] && store['d2m-publish-result'].nonce === 'N2' && store['d2m-publish-result'].ok); }
  { store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'N3', at: Date.now(), phase: 'verify', tries: 2 }; delete store['d2m-publish-result'];
    page(JOBURL, pptx, '0.1', tabsBar(1, 0) + card('974159753023')); await wait(50);
    ok('QMS: still unpublished after the tries → answers with the problem', store['d2m-publish-result'] && !store['d2m-publish-result'].ok && /974159753023/.test(store['d2m-publish-result'].error)); }
  { store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'N4', at: Date.now() }; delete store['d2m-publish-result'];
    page('https://qms.nagwa.com/login', pptx); await wait(50);
    ok('QMS: signed out → answers "not signed in"', store['d2m-publish-result'] && !store['d2m-publish-result'].ok && /not signed in/.test(store['d2m-publish-result'].error)); }
  { delete store['d2m-publish']; delete store['d2m-publish-result'];
    let n = 0; page(JOBURL, pptx, '0.1', tabsBar(1, 0) + card('974159753023'), w => w.document.querySelector('.question-card__publish-btn').addEventListener('click', () => n++));
    await wait(1500); ok('QMS: without a request from the panel, nothing is pressed', n === 0 && !store['d2m-publish-result']); }
  { store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'N5', at: Date.now() - 16 * 60000 }; delete store['d2m-publish-result'];
    let n = 0; page(JOBURL, pptx, '0.1', tabsBar(1, 0) + card('974159753023'), w => w.document.querySelector('.question-card__publish-btn').addEventListener('click', () => n++));
    await wait(1500); ok('QMS: an old request (over 15 min) is ignored', n === 0 && !store['d2m-publish-result']); }
  /* ---------- batch mode (Phase 2): the script in a frame of a Session tool tab ---------- */
  // Only the batch page's deck frames (named d2m-deck-<k>, on the Session tool) get the engine; any other frame gets nothing
  // (Pitfall 7: the Session tool's own frames, e.g. the hidden Questions tool frames). The deck frames load FRAME_SRC, a small
  // JSON answer under the Session tool path (02-GATE-RESULT.md), served here as application/json as the Session tool does.
  for (const c of [
    { name: '', url: FRAME_SRC, deck: false, what: 'unnamed frame at the frame address' },
    { name: '', url: SAT, deck: false, what: 'unnamed frame at a normal Session tool page' },
    { name: 'evil', url: SAT, deck: false, what: 'frame named "evil" on the Session tool' },
    { name: 'd2m-deck-x', url: FRAME_SRC, deck: false, what: 'frame named "d2m-deck-x" on the Session tool' },
    { name: 'd2m-deck-1', url: 'https://qms.nagwa.com/login', deck: false, what: 'frame named d2m-deck-1 on QMS' },  // a tab here would answer "not signed in" at once
    { name: 'd2m-deck-1', url: FRAME_SRC, deck: true, what: 'deck frame d2m-deck-1 at the frame address (JSON)' },
    { name: 'd2m-deck-2', url: SAT, deck: true, what: 'deck frame d2m-deck-2 at a normal Session tool page' },
    { name: 'd2m-deck-1', url: FRAME_SRC, deck: false, nested: true, what: 'frame named d2m-deck-1 at the frame address, inside another frame (not a direct child of the top)' }]) {
    if (/qms/.test(c.url)) { store['d2m-publish'] = { jobId: JOB, ids: ['974159753023'], nonce: 'NF', at: Date.now() }; delete store['d2m-publish-result']; }
    const p = await framePage(c.url, c.name, pptx, '0.1', !!c.nested);
    const d = p.w.document, r = d.documentElement.dataset;
    const fetched = await Promise.race([p.ask('deck-fetch', { url: DECK }).then(x => x.ok), wait(80).then(() => null)]);
    await wait(30);
    const gh = p.seen.some(u => /raw\.githubusercontent/.test(u)), engine = p.scripts.some(t => t.includes('d2m-host'));
    if (c.deck) {
      ok(`${c.what}: says it is the userscript bridge`, r.d2mHost === 'userscript' && r.d2mBridge === '1');
      ok(`${c.what}: no launcher, no update check`, !d.querySelector('#d2m-launcher') && !gh);
      ok(`${c.what}: the engine is put into the frame by itself`, engine && p.scripts.length === 1);
      ok(`${c.what}: a deck download asked inside the frame is answered`, fetched === true);
    } else {
      ok(`${c.what}: does nothing (no dataset, no launcher, no update check, no engine, no answer)`, !r.d2mHost && !r.d2mBridge && !d.querySelector('#d2m-launcher') && !gh && !engine && fetched === null && !p.seen.length, { host: r.d2mHost, launcher: !!d.querySelector('#d2m-launcher'), gh, engine, fetched });
      if (/qms/.test(c.url)) ok(`${c.what}: no QMS auto-publish in a frame`, !store['d2m-publish-result']);
    }
  }
  delete store['d2m-publish']; delete store['d2m-publish-result'];
  process.exit(fail ? 1 : 0);
})();
