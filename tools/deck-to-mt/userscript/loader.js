// ==UserScript==
// @name         Deck → MT
// @namespace    nagwa-deck-to-mt
// @version      __VERSION__
// @description  Builds Nagwa MT packages from a Google Slides deck in the Session Authoring Tool, then validates the exported package. Uses your own sign-in; no API keys.
// @match        https://beta-content-tools.nagwa.com/session-authoring-tool*
// @match        https://qms.nagwa.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_info
// @grant        unsafeWindow
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      raw.githubusercontent.com
// @updateURL    __META_URL__
// @downloadURL  __USER_URL__
// @run-at       document-idle
// @noframes
// ==/UserScript==
/* Deck → MT as a Tampermonkey script (made by tools/deck-to-mt/userscript/build.js — edit loader.js and the extension files, not the built file).
 * This part does what the extension's background.js + bridge.js do:
 *  - a small “Deck → MT” button (bottom right); pressing it puts the engine into the page (it must run in the page itself);
 *  - downloads the deck WITH the person's Google sign-in (decks shared only inside Nagwa), trying each signed-in Google account;
 *  - Deck writer calls (only its /exec URL, only replace-question-ids);
 *  - checks GitHub for a newer version and shows “Update” (Tampermonkey also checks by itself about once a day).
 * Nothing is stored and no keys are used.
 */
(function () {
  'use strict';
  const VERSION = '__VERSION__', META_URL = '__META_URL__', USER_URL = '__USER_URL__';
  const page = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const onSat = () => location.host === 'beta-content-tools.nagwa.com' && location.pathname.startsWith('/session-authoring-tool');
  const onQmsJob = () => location.host === 'qms.nagwa.com' && /^\/questions\/\d+/.test(location.pathname);
  if (!onSat() && location.host !== 'qms.nagwa.com') return;
  const root = document.documentElement;
  root.dataset.d2mHost = 'userscript';

  /* ---------- requests with the person's Google sign-in ---------- */
  const gm = o => new Promise((resolve, reject) => GM_xmlhttpRequest({ timeout: 180000, ...o, onload: resolve,
    onerror: e => reject(new Error((e && e.error) || 'network error')), ontimeout: () => reject(new Error('timed out')) }));
  const header = (r, name) => { const m = new RegExp('^' + name + ':\\s*(.*)$', 'im').exec(r.responseHeaders || ''); return m ? m[1].trim() : ''; };
  const DECK_EXPORT = /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]{20,}\/export\/pptx$/;
  const WRITER = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

  async function deckFetch(url) {
    if (!DECK_EXPORT.test(url)) return { ok: false, error: 'URL not allowed' };
    // A deck shared only inside Nagwa needs the Nagwa Google account. With several Google accounts in Chrome, Google answers the
    // others with a sign-in / "request access" page (HTML): then try the next signed-in account.
    let r = null, lastErr = null, lastStatus = 0;
    for (const au of ['', '0', '1', '2', '3', '4']) {
      try { r = await gm({ method: 'GET', url: url + (au ? `?authuser=${au}` : ''), responseType: 'arraybuffer', anonymous: false }); }
      catch (e) { lastErr = String(e.message || e); r = null; continue; }
      const ok = r.status >= 200 && r.status < 300;
      if (ok && !/text\/html/.test(header(r, 'content-type'))) break;
      if (!ok && r.status !== 401 && r.status !== 403 && r.status !== 404) break;  // a real error, not an access problem
      lastStatus = ok ? 403 : r.status; r = null;
    }
    if (!r) return lastErr && !lastStatus ? { ok: false, error: lastErr }
      : { ok: false, status: lastStatus, error: lastStatus === 404 ? 'deck not found (HTTP 404) with any Google account signed in to Chrome' : 'no access with any Google account signed in to Chrome' };
    if (r.status < 200 || r.status >= 300) return { ok: false, status: r.status };
    const cd = header(r, 'content-disposition');
    const star = /filename\*=UTF-8''([^;]+)/i.exec(cd), plain = /filename="?([^";]+)"?/i.exec(cd);
    return { ok: true, bytes: r.response, fileName: star ? decodeURIComponent(star[1]) : (plain ? plain[1] : '') };
  }

  async function writerCall(url, payload) {
    // Deck writer (Apps Script, runs as the person): only its /exec URL, only the one action, only well-formed ID pairs
    const p = payload || {};
    const pairsOk = Array.isArray(p.pairs) && p.pairs.length > 0 && p.pairs.length <= 200 &&
      p.pairs.every(x => Array.isArray(x) && x.length === 2 && /^[\w.\-]{1,64}$/.test(String(x[0])) && /^\d{12}$/.test(String(x[1])));
    if (!WRITER.test(url) || p.action !== 'replace-question-ids' || !/^[\w-]{20,}$/.test(String(p.deck || '')) || !pairsOk)
      return { ok: false, error: 'request not allowed' };
    let r;
    try {
      r = await gm({ method: 'POST', url, anonymous: false, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify({ action: p.action, deck: p.deck, pairs: p.pairs, dry: !!p.dry }) });
    } catch (e) { return { ok: false, error: String(e.message || e) }; }
    if (/text\/html/.test(header(r, 'content-type'))) return { ok: false, needsAuth: true, status: r.status };  // Google sign-in / "Allow" page
    if (r.status < 200 || r.status >= 300) return { ok: false, status: r.status };
    try { return { ok: true, data: JSON.parse(r.responseText) }; } catch (e) { return { ok: false, error: 'the Deck writer did not answer with JSON' }; }
  }

  // The engine (in the page) asks with window.postMessage, exactly as it asks the extension's bridge.js.
  page.addEventListener('message', async e => {
    if ((e.source !== page && e.source !== window) || e.origin !== location.origin || !e.data) return;
    const { __d2m: type, id } = e.data;
    if (type !== 'deck-fetch' && type !== 'writer-call') return;
    let res;
    try { res = type === 'deck-fetch' ? await deckFetch(e.data.url) : await writerCall(e.data.url, e.data.payload); }
    catch (err) { res = { ok: false, error: String((err && err.message) || err) }; }
    page.postMessage({ __d2m: type + '-result', id, ...res }, location.origin);
  });
  if (onSat()) root.dataset.d2mBridge = '1';

  /* ---------- the engine, put into the page on demand ---------- */
  const SAT_CODE = __SAT_CODE__;
  const QMS_CODE = __QMS_CODE__;
  function runInPage(code) {
    const s = document.createElement('script');
    s.textContent = code;
    (document.head || root).appendChild(s); s.remove();
  }
  function open() {
    const host = document.getElementById('d2m-host');
    if (onSat() && host) { host.style.display = ''; return; }
    runInPage(onSat() ? SAT_CODE : QMS_CODE);
  }

  /* ---------- launcher button (bottom right) ---------- */
  const L = document.createElement('div');
  L.id = 'd2m-launcher';
  L.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483646';
  const sh = L.attachShadow({ mode: 'open' });
  sh.innerHTML = `<style>
    .b{font:600 13px system-ui,sans-serif;border:0;border-radius:999px;padding:9px 14px;cursor:pointer;color:#fff;
       background:linear-gradient(135deg,#4f46e5,#7c3aed);box-shadow:0 4px 14px rgba(79,70,229,.35)}
    .u{background:#fbbf24;color:#1f2937;margin-right:6px;box-shadow:0 4px 14px rgba(0,0,0,.15)}
    [hidden]{display:none}</style>
    <button class="b u" id="u" hidden></button><button class="b" id="go"></button>`;
  const go = sh.getElementById('go'), up = sh.getElementById('u');
  go.textContent = location.host === 'qms.nagwa.com' ? 'Deck → MT: tick all questions' : 'Deck → MT';
  go.title = `Deck → MT v${VERSION}`;
  go.onclick = open;
  up.onclick = () => window.open(USER_URL, '_blank');
  document.body.appendChild(L);
  // on QMS the button is only shown on a job's question list (the page changes without reloading)
  const place = () => { L.style.display = onSat() || onQmsJob() ? '' : 'none'; };
  place(); setInterval(place, 1500);

  /* ---------- newer version on GitHub? ---------- */
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  async function checkUpdate() {
    try {
      const r = await gm({ method: 'GET', url: META_URL + '?t=' + Date.now(), anonymous: true, timeout: 20000 });
      const m = /@version\s+([\d.]+)/.exec(r.responseText || '');
      if (!m || !newer(m[1], VERSION)) return;
      up.hidden = false; up.textContent = `⬆ Update to v${m[1]}`;
      up.title = 'Opens the Tampermonkey update page: press “Update” there, then reload this tab.';
      root.dataset.d2mUpdate = m[1]; root.dataset.d2mUpdateUrl = USER_URL;
      document.dispatchEvent(new Event('d2m-update'));  // the open panel shows its own Update button
    } catch (e) { /* offline or GitHub unreachable: try again later */ }
  }
  checkUpdate(); setInterval(checkUpdate, 60 * 60 * 1000);
})();
