// Tests the Tampermonkey part of deck-to-mt.user.js with a simulated Tampermonkey (no network):
// deck download with each signed-in Google account, errors, Deck writer limits, the QMS button, the update check.
//   node test-userscript.js ../userscript/deck-to-mt.user.js
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const file = path.resolve(process.argv[2] || path.join(__dirname, '../userscript/deck-to-mt.user.js'));
const src = fs.readFileSync(file, 'utf8');
const DECK = 'https://docs.google.com/presentation/d/1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx/export/pptx';
const WRITER = 'https://script.google.com/macros/s/AKfyTEST_writer/exec';
const bytes = new Uint8Array(3 * 1024 * 1024).map((_, i) => (i * 13) & 255);
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const PPTX_H = 'content-type: application/vnd.openxmlformats-officedocument.presentationml.presentation\r\ncontent-disposition: attachment; filename*=UTF-8\'\'EG_G04_T1_English_S21_Regular.pptx\r\n';

function page(url, google, version = '0.1') {
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url, runScripts: 'outside-only' });
  const w = dom.window, seen = [];
  w.unsafeWindow = w; w.GM_info = { script: {} };
  w.GM_xmlhttpRequest = o => setTimeout(() => {
    seen.push(o.url);
    if (/raw\.githubusercontent/.test(o.url)) return o.onload({ status: 200, responseText: `// @version      ${version}\n` });
    const r = google(o); r.error ? o.onerror(r) : o.onload(r);
  }, 1);
  w.postMessage = (data) => setTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
  w.open = u => { w.opened = u; };
  w.eval(src);
  const ask = (type, data) => new Promise(res => {
    const on = e => { if (e.data && e.data.__d2m === type + '-result') { w.removeEventListener('message', on); res(e.data); } };
    w.addEventListener('message', on); w.postMessage({ __d2m: type, id: 'X', ...data });
  });
  return { w, seen, ask };
}
const html = () => ({ status: 200, responseHeaders: 'content-type: text/html\r\n', response: new ArrayBuffer(10), responseText: '<html>' });
const pptx = () => ({ status: 200, responseHeaders: PPTX_H, response: bytes.buffer });
const SAT = 'https://beta-content-tools.nagwa.com/session-authoring-tool/';
const wait = ms => new Promise(r => setTimeout(r, ms));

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
  }
  { const p = page(SAT, () => ({ status: 200, responseHeaders: 'content-type: text/html\r\n', responseText: '<html>' }));
    const r = await p.ask('writer-call', { url: WRITER, payload: { action: 'replace-question-ids', deck: '1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx', pairs: [['n', '123456789012']] } });
    ok('Deck writer not allowed yet → asks for permission', !r.ok && r.needsAuth); }
  { const p = page('https://qms.nagwa.com/jobs', pptx); ok('QMS: no button on other pages', p.w.document.querySelector('#d2m-launcher').style.display === 'none');
    ok('QMS: not a bridge', !p.w.document.documentElement.dataset.d2mBridge); }
  { const p = page('https://qms.nagwa.com/questions/123456', pptx); const b = p.w.document.querySelector('#d2m-launcher');
    ok('QMS job page: "tick all questions" button', b.style.display !== 'none' && /tick all/.test(b.shadowRoot.querySelector('#go').textContent)); }
  { const p = page(SAT, pptx, '9.9'); await wait(20); const u = p.w.document.querySelector('#d2m-launcher').shadowRoot.querySelector('#u');
    ok('newer version on GitHub → "Update to v9.9" button', !u.hidden && /9\.9/.test(u.textContent) && p.w.document.documentElement.dataset.d2mUpdate === '9.9');
    u.click(); ok('Update opens the install link (Tampermonkey shows Update)', /deck-to-mt\.user\.js$/.test(p.w.opened || '')); }
  process.exit(fail ? 1 : 0);
})();
