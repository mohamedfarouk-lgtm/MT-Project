// ==UserScript==
// @name         Deck → MT
// @namespace    nagwa-deck-to-mt
// @version      __VERSION__
// @description  Builds Nagwa MT packages from a Google Slides deck in the Session Authoring Tool, then validates the exported package. Uses your own sign-in; no API keys.
// @match        https://content-tools.nagwa.com/session-authoring-tool*
// @match        https://qms.nagwa.com/*
// @grant        GM_xmlhttpRequest
// @grant        GM_info
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_removeValueChangeListener
// @grant        GM_openInTab
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      raw.githubusercontent.com
// @connect      images.nagwa.com
// @connect      self
// @connect      127.0.0.1
// @connect      12digit.nagwa.com
// @connect      classes-resources.nagwa.com
// @connect      session-authoring-tool-assets.nagwa.com
// @updateURL    __META_URL__
// @downloadURL  __USER_URL__
// @run-at       document-idle
// ==/UserScript==
/* Deck → MT as a Tampermonkey script (made by tools/deck-to-mt/userscript/build.js — edit loader.js and the extension files, not the built file).
 * This part does what the extension's background.js + bridge.js do:
 *  - a small “Deck → MT” button (bottom right); pressing it puts the engine into the page (it must run in the page itself);
 *  - downloads the deck WITH the person's Google sign-in (decks shared only inside Nagwa), trying each signed-in Google account;
 *  - Deck writer calls (only its /exec URL, only replace-question-ids);
 *  - checks GitHub for a newer version and shows “Update” (Tampermonkey also checks by itself about once a day);
 *  - publishes a move / update job in QMS when the person chose “publish it for me” in the panel (only that job's questions).
 *  - talks to the Deck → MT helper on this PC (127.0.0.1, slides → PDF, questions → pictures), and downloads photos and questions'
 *    files for it, and gets new slide IDs from Nagwa's 12-digit service. The helper's pairing code is typed once in Tampermonkey's menu and kept in Tampermonkey; the page never gets it.
 * Nothing else is stored and no keys are used.
 */
(function () {
  'use strict';
  const VERSION = '__VERSION__', META_URL = '__META_URL__', USER_URL = '__USER_URL__';
  const page = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const onSat = () => location.host === 'content-tools.nagwa.com' && location.pathname.startsWith('/session-authoring-tool');
  const onQmsJob = () => location.host === 'qms.nagwa.com' && /^\/questions\/\d+/.test(location.pathname);
  if (!onSat() && location.host !== 'qms.nagwa.com') return;
  // Batch mode (Phase 2): only the batch page's deck frames get the engine; any other frame gets nothing (the Session tool's own
  // frames, e.g. the hidden Questions tool frames, QMS frames). page (unsafeWindow) is the real window, also in Tampermonkey's sandbox.
  // A deck frame is a direct child of the top frame; a frame of that name deeper down gets nothing.
  const DECK_FRAME = page !== page.top;
  if (DECK_FRAME && !(onSat() && page.parent === page.top && /^d2m-deck-[0-9]+$/.test(page.name))) return;
  const root = document.documentElement;
  root.dataset.d2mHost = 'userscript';

  /* ---------- requests with the person's Google sign-in ---------- */
  const gm = o => new Promise((resolve, reject) => GM_xmlhttpRequest({ timeout: 180000, ...o, onload: resolve,
    onerror: e => reject(new Error((e && e.error) || 'network error')), ontimeout: () => reject(new Error('timed out')) }));
  const header = (r, name) => { const m = new RegExp('^' + name + ':\\s*(.*)$', 'im').exec(r.responseHeaders || ''); return m ? m[1].trim() : ''; };
  const DECK_EXPORT = /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]{20,}\/export\/pptx$/;
  const WRITER = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
  const PICTOGRAM = /^https:\/\/images\.nagwa\.com\/pictogram\/\d{12}\.svg$/;
  // a pictogram's SVG only (public, no sign-in sent), up to 5 MB
  async function pictureFetch(url) {
    if (!PICTOGRAM.test(url)) return { ok: false, error: 'URL not allowed' };
    const r = await gm({ method: 'GET', url, anonymous: true, timeout: 60000 });
    if (r.status < 200 || r.status >= 300) return { ok: false, status: r.status };
    if (!/svg/.test(header(r, 'content-type'))) return { ok: false, error: 'not an SVG' };
    const text = r.responseText || '';
    return text.length > 5e6 ? { ok: false, error: 'the SVG is too big' } : { ok: true, text };
  }

  /* ---------- the helper on this PC (tools/deck-to-mt/helper) ---------- */
  const HELPER = 'http://127.0.0.1:47615', HELPER_CODE = 'd2m-helper-code', CONNECT = 'Tampermonkey menu → “Deck → MT: connect the helper on this PC”';
  const HELPER_CALLS = { 'helper-status': ['GET', '/status', 20000], 'helper-compile': ['POST', '/compile', 15 * 60000], 'helper-question': ['POST', '/question', 10 * 60000] };  // a slide or question may wait for the ones before it
  async function helperCall(type, job, code = GM_getValue(HELPER_CODE)) {
    if (!code) return { ok: false, error: `Connect the helper first: ${CONNECT}.` };
    const [method, at, timeout] = HELPER_CALLS[type], data = method === 'POST' ? JSON.stringify(job || {}) : undefined; let r, a = null;
    if (data && data.length > 60e6) return { ok: false, error: 'This slide or question is too big for the helper (over 60 MB).' };  // over 64 MB Tampermonkey 5.5.1 answers nothing, and nothing after it
    try { r = await gm({ method, url: HELPER + at, timeout, anonymous: true, headers: { 'X-D2M-Code': code, ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) }, ...(data ? { data } : {}) }); }
    catch (e) { return { ok: false, error: /timed out/.test(e.message) ? 'The helper did not answer in time.' : 'The helper is not running on this PC.' }; }
    try { a = JSON.parse(r.responseText); } catch { }
    if (r.status === 401) return { ok: false, error: `The code is not right. Connect the helper again: ${CONNECT}.` };
    if (!a || typeof a.ok !== 'boolean') return { ok: false, error: 'The helper is not running on this PC (another program answers in its place).' };
    return a;
  }
  async function connectHelper() {
    const typed = window.prompt('The code the Deck → MT helper on this PC shows (8 letters and numbers):'); if (!typed) return;
    const code = typed.replace(/\s/g, '').toUpperCase();
    if (!/^[A-HJKMNP-Z2-9]{8}$/.test(code)) return window.alert('That is not a helper code. It has 8 letters and numbers, without I, L, O, 0 and 1.');
    const r = await helperCall('helper-status', null, code);
    if (!r.ok) return window.alert(/code is not right/.test(r.error) ? 'The code is not right. Nothing was changed.' : r.error);
    GM_setValue(HELPER_CODE, code); window.alert('Deck → MT is connected to the helper on this PC.');
  }
  // a library photo by its ID, as the file itself. The site calls every file "binary/octet-stream": its first bytes say what it is.
  const FILE_MAX = 40e6;
  async function pictureFile(id) {
    if (!/^\d{12}$/.test(id || '')) return { ok: false, error: 'not a picture ID' };
    for (const e of ['jpg', 'png', 'jpeg']) {
      const r = await gm({ method: 'GET', url: `https://images.nagwa.com/${id}.${e}`, anonymous: true, responseType: 'arraybuffer', timeout: 120000 });
      if (r.status === 403 || r.status === 404) continue;  // the site answers 403 for a file it doesn't have
      if (r.status !== 200 || !r.response) return { ok: false, error: `picture ${id}: HTTP ${r.status}` };
      const b = new Uint8Array(r.response), ext = b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF ? 'jpg' : b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47 ? 'png' : '';
      if (!ext) return { ok: false, error: `picture ${id}: the file is not a JPG or PNG` };
      return b.length > FILE_MAX ? { ok: false, error: `picture ${id} is too big` } : { ok: true, bytes: r.response, ext };
    }
    return { ok: false, error: `picture ${id} is not on images.nagwa.com` };
  }
  // New 12-digit IDs, for a package made on this PC. Asked once and never again by itself: an ID given out is used up.
  async function newIds(count) {
    if (!Number.isInteger(count) || count < 1 || count > 80) return { ok: false, error: 'number of IDs not allowed' };
    const no = why => ({ ok: false, error: `The 12-digit service ${why}. Nothing was built; try again later.` });
    let r; try { r = await gm({ method: 'GET', url: `https://12digit.nagwa.com/get.bulk.codes/${count}/cps/cps.system/`, anonymous: true, timeout: 60000 }); } catch (e) { return no('did not answer'); }
    if (r.status !== 200) return no(`answered HTTP ${r.status}`);
    let ids; try { ids = JSON.parse(r.responseText).map(String); } catch (e) { return no('gave something that is not a list of IDs'); }
    if (ids.length !== count || !ids.every(x => /^\d{12}$/.test(x)) || new Set(ids).size !== count) return no(`gave ${ids.length} ID(s) for ${count}, or some that can't be right`);
    return { ok: true, ids };
  }
  // the files a question's preview uses: Nagwa's question engine, its fonts, the question's pictures and sounds
  const QUESTION_FILE = /^https:\/\/(content-tools\.nagwa\.com\/session-authoring-tool\/api\/(nagwa-questions-engine|questions\/\d{12}(\.\d{1,2})?\/v\/\w+)\/assets|classes-resources\.nagwa\.com\/engines|session-authoring-tool-assets\.nagwa\.com\/cdn\/public\/question-assets)(\/[\w-][\w.-]*)+$/;
  async function questionFile(url) {
    if (!QUESTION_FILE.test(url || '')) return { ok: false, error: 'URL not allowed' };
    const r = await gm({ method: 'GET', url, anonymous: !url.startsWith('https://content-tools.'), responseType: 'arraybuffer', timeout: 120000 }), type = header(r, 'content-type').split(';')[0].trim();
    if (r.status !== 200 || !r.response) return { ok: false, error: `HTTP ${r.status}` };
    if (!type || type === 'text/html') return { ok: false, error: 'a web page came instead of the file' };
    return r.response.byteLength > FILE_MAX ? { ok: false, error: 'the file is too big' } : { ok: true, bytes: r.response, type };
  }

  // The quality team's approved skips (the skipping_validations sheet validate_mt.py reads): read only, this one fixed URL (v1.20)
  const SKIPS_CSV = 'https://docs.google.com/spreadsheets/d/1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo/gviz/tq?tqx=out:csv&sheet=skipping_validations&range=A:C';
  // The Graphics team's trackers (v1.34): read only, these fixed tabs. The page gives only the session tag; the query asks Google
  // for that tag's rows only (the tag is column P on the slides sheet, E on the questions tabs), so the big tabs never come down whole.
  const GFX_SLIDES = 'https://docs.google.com/spreadsheets/d/1E9VPDP4_5gbnFpLK4yjoLPGfinEUCiDEd9f6KLOyRcQ/gviz/tq?tqx=out:csv&headers=1&gid=';
  const GFX_QUESTIONS = 'https://docs.google.com/spreadsheets/d/1NeIf27K1HjyoxMSGenVu9DhB1YyKBC54LluLOjdzfmg/gviz/tq?tqx=out:csv&headers=1&gid=';
  const GFX_TABS = { 'slides-details': GFX_SLIDES + '0', 'q-languages': GFX_QUESTIONS + '226753432',
    'q-mathematics': GFX_QUESTIONS + '1313158047', 'q-science': GFX_QUESTIONS + '804288203', 'q-business': GFX_QUESTIONS + '1942102548', 'q-social': GFX_QUESTIONS + '978478773' };
  const GFX_TAG = /^[\p{L}\p{N}_ ]{3,120}$/u;
  const gfxQuery = (tag, k) => '&tq=' + encodeURIComponent(`select * where lower(${k === 'slides-details' ? 'P' : 'E'}) contains '${tag.toLowerCase()}'`);
  // A sheet as CSV with the person's Google sign-in: each signed-in account in turn (the one that worked last time first)
  async function sheetCsv(url, prefer, name = 'the Graphics sheet') {
    let lastStatus = 0;
    for (const au of prefer != null ? [prefer, '', '0', '1', '2', '3', '4'].filter((x, i, a) => a.indexOf(x) === i) : ['', '0', '1', '2', '3', '4']) {
      let r;
      try { r = await gm({ method: 'GET', url: url + (au ? `&authuser=${au}` : ''), anonymous: false, timeout: 60000 }); }
      catch (e) { return { ok: false, error: String(e.message || e) }; }
      const ok = r.status >= 200 && r.status < 300;
      if (ok && /text\/csv/.test(header(r, 'content-type'))) { const text = r.responseText || ''; return text.length > 2e6 ? { ok: false, error: 'the sheet is too big' } : { ok: true, text, au }; }
      if (!ok && r.status !== 401 && r.status !== 403 && r.status !== 404) return { ok: false, status: r.status, error: `HTTP ${r.status}` };
      lastStatus = ok ? 403 : r.status;
    }
    return { ok: false, status: lastStatus, error: `no access to ${name} with any Google account signed in to Chrome` };
  }
  const skipsFetch = () => sheetCsv(SKIPS_CSV, null, 'the skipping_validations sheet');
  async function graphicsFetch(tag) {
    tag = String(tag || '').trim();
    if (!GFX_TAG.test(tag)) return { ok: false, error: 'not a session tag' };
    const tabs = {}, errors = {}, denied = new Set(); let au = null;
    for (const [k, base] of Object.entries(GFX_TABS)) {
      const book = base.split('/gviz/')[0];
      if (denied.has(book)) { errors[k] = 'no access (as the tab before)'; continue; }  // no access to a spreadsheet: its other tabs not tried
      const r = await sheetCsv(base + gfxQuery(tag, k), au);
      if (r.ok) { tabs[k] = r.text; au = r.au; } else { errors[k] = r.error || `HTTP ${r.status}`; if (/^no access/.test(r.error || '')) denied.add(book); }
    }
    return Object.keys(tabs).length ? { ok: true, tabs, errors } : { ok: false, error: Object.values(errors)[0] || 'no answer' };
  }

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
    // Edit log (Apps Script, runs as its owner): only an /exec URL, only rows of 11 short texts (v1.19)
    if ((payload || {}).action === 'log-edits') {
      const p = payload;
      if (!WRITER.test(url) || !(Array.isArray(p.rows) && p.rows.length > 0 && p.rows.length <= 100 && p.rows.every(r => Array.isArray(r) && r.length === 11 && r.every(x => typeof x === 'string' && x.length <= 2000)))) return { ok: false, error: 'request not allowed' };
      let r;
      try { r = await gm({ method: 'POST', url, anonymous: false, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, data: JSON.stringify({ action: 'log-edits', rows: p.rows }) }); }
      catch (e) { return { ok: false, error: String(e.message || e) }; }
      if (/text\/html/.test(header(r, 'content-type'))) return { ok: false, needsAuth: true, status: r.status };
      if (r.status < 200 || r.status >= 300) return { ok: false, status: r.status };
      try { return { ok: true, data: JSON.parse(r.responseText) }; } catch (e) { return { ok: false, error: 'the Edit log did not answer with JSON' }; }
    }
    // Graphics notify (Apps Script, runs as its owner): only an /exec URL, only a session tag and a 12-digit session ID (v1.34)
    if ((payload || {}).action === 'watch-graphics') {
      const tag = String(payload.tag || '').trim(), session = String(payload.session || '');
      if (!WRITER.test(url) || !GFX_TAG.test(tag) || !/^\d{12}$/.test(session)) return { ok: false, error: 'request not allowed' };
      let r;
      try { r = await gm({ method: 'POST', url, anonymous: false, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, data: JSON.stringify({ action: 'watch-graphics', tag, session }) }); }
      catch (e) { return { ok: false, error: String(e.message || e) }; }
      if (/text\/html/.test(header(r, 'content-type'))) return { ok: false, needsAuth: true, status: r.status };
      if (r.status < 200 || r.status >= 300) return { ok: false, status: r.status };
      try { return { ok: true, data: JSON.parse(r.responseText) }; } catch (e) { return { ok: false, error: 'Graphics notify did not answer with JSON' }; }
    }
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

  /* ---------- publish a QMS update job (moves, updates) after the person said so in the panel ---------- */
  // Session tool side: the request is kept in Tampermonkey's storage (not in a link, so a link alone can never publish), a QMS tab
  // opens on the job, and the QMS side below answers in the same storage. Only questions this run sent, only that job.
  const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const PUB = 'd2m-publish', PUB_RES = 'd2m-publish-result', PUB_MAX = 15 * 60000;
  function qmsPublish(jobId, ids) {
    if (!JOB_ID.test(String(jobId || '')) || !Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(x => /^\d{12}$/.test(String(x))))
      return Promise.resolve({ ok: false, error: 'request not allowed' });
    const nonce = Math.random().toString(36).slice(2) + Date.now();
    GM_deleteValue(PUB_RES);
    GM_setValue(PUB, { jobId, ids: ids.map(String), nonce, at: Date.now() });
    const tab = GM_openInTab(`https://qms.nagwa.com/questions/update/questions/${jobId}`, { active: false, insert: true });
    return new Promise(resolve => {
      let lid = null;
      let fin = false;
      const end = res => { if (fin) return; fin = true; clearTimeout(t); clearInterval(poll); if (lid !== null) GM_removeValueChangeListener(lid); if (GM_getValue(PUB)?.nonce === nonce) GM_deleteValue(PUB); try { if (tab && tab.close) tab.close(); } catch (e) {} resolve(res); };
      const t = setTimeout(() => end({ ok: false, error: 'QMS did not answer within 15 minutes (is the QMS tab still open, are you signed in to QMS?)' }), PUB_MAX);
      const receive = v => {
        if (v && v.nonce === nonce) end({ ok: !!v.ok, error: v.error || '', published: v.published || 0 });
      };
      const check = () => {
        receive(GM_getValue(PUB_RES));
        if (!fin && tab?.closed) end({ ok: false, error: 'The QMS job tab closed before confirming publication. Check the job in QMS.' });
      };
      const poll = setInterval(check, 2000);
      lid = GM_addValueChangeListener(PUB_RES, (k, o, v) => receive(v));
      check();
    });
  }

  // QMS side: runs on the job page that qmsPublish opened (and only while its request is fresh)
  async function qmsAutoPublish() {
    const req = GM_getValue(PUB);
    if (!req || !req.nonce || Date.now() - req.at > PUB_MAX) return;
    const say = (res) => { GM_setValue(PUB_RES, { nonce: req.nonce, ...res }); };
    if (/^\/login/.test(location.pathname)) return say({ ok: false, error: 'you are not signed in to QMS in this browser. Sign in to QMS, then try again.' });
    const m = location.pathname.match(/^\/questions\/update\/questions\/([0-9a-f-]{36})$/i);
    if (!m || m[1] !== req.jobId) return;
    const note = document.createElement('div');
    note.style.cssText = 'all:initial;position:fixed;left:16px;bottom:16px;z-index:2147483646;font:600 13px system-ui,sans-serif;background:#4f46e5;color:#fff;padding:10px 14px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,.25)';
    note.textContent = `Deck → MT: publishing ${req.ids.length} question(s) of this job…`; document.body.appendChild(note);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const cards = () => [...document.querySelectorAll('.question-card')].map(c => {
      const id = ((c.querySelector('.question-card__id') || {}).textContent || '').replace(/\D/g, ''), b = c.querySelector('.question-card__publish-btn');
      return { id, b, label: b ? b.textContent.trim() : '' };
    });
    const tabCount = name => { const b = [...document.querySelectorAll('.filter-tabs__button')].find(x => new RegExp('^\\s*' + name + '\\s*\\(').test(x.textContent)); const n = b && /\((\d+)\)/.exec(b.textContent); return n ? +n[1] : null; };
    const want = new Set(req.ids), again = (what) => { GM_setValue(PUB, { ...req, [what]: (req[what] || 0) + 1 }); location.reload(); };
    if (req.phase !== 'verify') {
      // the job may still be processing: wait for all its questions (60 s per page load, reload up to 12 times).
      // A card shows before QMS has finished the job (seen 2026-12-03: Publish then fails); ready = the job's questions are
      // counted as Unpublished (or Published).
      let cs = [];
      const ready = () => (tabCount('Unpublished') || 0) + (tabCount('Published') || 0) >= want.size;
      for (let i = 0; i < 60; i++) {
        if (tabCount('All') === want.size && tabCount('Published') === want.size) return say({ ok: true, published: want.size });
        cs = cards(); if ([...want].every(id => cs.some(c => c.id === id)) && ready()) break; await wait(1000); }
      const missing = [...want].filter(id => !cs.some(c => c.id === id));
      if (missing.length || !ready()) {
        const all = tabCount('All'), pub = tabCount('Published');
        if (all === want.size && pub === want.size) return say({ ok: true, published: pub });  // already published
        if ((req.reloads || 0) < 12) return again('reloads');
        return say({ ok: false, error: `the QMS job is not ready to publish${missing.length ? ` (question(s) ${missing.join(', ')} not shown)` : ''}: still processing, or it failed. Look at the job in QMS.` });
      }
      for (const c of cs.filter(c => want.has(c.id) && /^publish$/i.test(c.label))) { note.textContent = `Deck → MT: publishing ${c.id}…`; c.b.click(); await wait(2500); }
      GM_setValue(PUB, { ...req, phase: 'verify' }); await wait(1500); location.reload(); return;
    }
    // after a reload: the job's questions must all be published (the job holds only the questions Deck → MT sent)
    let all = null, pub = null;
    for (let i = 0; i < 30; i++) { all = tabCount('All'); pub = tabCount('Published'); if (all) break; await wait(1000); }
    const left = cards().filter(c => want.has(c.id) && /^publish$/i.test(c.label)).map(c => c.id);
    if (all && pub === all && !left.length) { note.textContent = 'Deck → MT: published. You can close this tab.'; return say({ ok: true, published: pub }); }
    if ((req.tries || 0) < 2) { GM_setValue(PUB, { ...req, phase: 'publish', tries: (req.tries || 0) + 1 }); location.reload(); return; }
    say({ ok: false, error: `QMS shows ${pub ?? '?'} of ${all ?? '?'} question(s) published${left.length ? `; still unpublished: ${left.join(', ')}` : ''}.` });
  }
  if (!DECK_FRAME && location.host === 'qms.nagwa.com') qmsAutoPublish().catch(e => { const req = GM_getValue(PUB); if (req && req.nonce) GM_setValue(PUB_RES, { nonce: req.nonce, ok: false, error: String((e && e.message) || e) }); });

  // The engine (in the page) asks with window.postMessage, exactly as it asks the extension's bridge.js.
  page.addEventListener('message', async e => {
    if ((e.source !== page && e.source !== window) || e.origin !== location.origin || !e.data) return;
    const { __d2m: type, id } = e.data;
    const calls = { 'deck-fetch': d => deckFetch(d.url), 'writer-call': d => writerCall(d.url, d.payload), 'picture-fetch': d => pictureFetch(d.url), 'skips-fetch': () => skipsFetch(), 'graphics-fetch': d => graphicsFetch(d.tag),
      ...(onSat() ? { 'qms-publish': d => qmsPublish(d.jobId, d.ids), 'picture-file': d => pictureFile(d.picture), 'question-file': d => questionFile(d.url), 'new-ids': d => newIds(d.count), 'helper-status': () => helperCall('helper-status'),
        'helper-compile': d => helperCall('helper-compile', d.job), 'helper-question': d => helperCall('helper-question', d.job) } : {}) };
    if (typeof type !== 'string' || !Object.hasOwn(calls, type)) return;
    let res;
    try { res = await calls[type](e.data); }
    catch (err) { res = { ok: false, error: String((err && err.message) || err) }; }
    page.postMessage({ __d2m: type + '-result', id, ...res }, location.origin);
  });
  if (onSat()) { root.dataset.d2mBridge = '1'; root.dataset.d2mPublish = '1'; }
  if (onSat() && !DECK_FRAME) GM_registerMenuCommand('Deck → MT: connect the helper on this PC', connectHelper);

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

  // A deck frame: the engine starts by itself (the batch page drives it); no launcher, no update check there.
  if (DECK_FRAME) { open(); return; }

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
      up.hidden = false; up.textContent = `Update to v${m[1]}`;
      up.title = 'Opens the Tampermonkey update page: press “Update” there, then reload this tab.';
      root.dataset.d2mUpdate = m[1]; root.dataset.d2mUpdateUrl = USER_URL;
      document.dispatchEvent(new Event('d2m-update'));  // the open panel shows its own Update button
    } catch (e) { /* offline or GitHub unreachable: try again later */ }
  }
  checkUpdate(); setInterval(checkUpdate, 60 * 60 * 1000);
})();
