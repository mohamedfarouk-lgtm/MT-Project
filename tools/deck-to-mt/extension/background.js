/* Deck → MT extension — background (service worker)
 * 1. Toolbar click: opens the Deck → MT panel on the Session Authoring Tool (or the QMS helper on a QMS job page).
 * 2. Downloads a Google Slides deck's PowerPoint export WITH the person's Google sign-in, so decks shared
 *    only inside Nagwa work (the page itself can't: cross-site request). Only that one URL shape is allowed.
 * Nothing is stored and no keys are used.
 */
const SAT_URL = 'https://content-tools.nagwa.com/session-authoring-tool/';

chrome.action.onClicked.addListener(async tab => {
  const url = tab.url || '';
  const onSat = /^https:\/\/content-tools\.nagwa\.com\/session-authoring-tool(\/|$)/.test(url);
  const onQms = /^https:\/\/qms\.nagwa\.com\//.test(url);
  if (!onSat && !onQms) { chrome.tabs.create({ url: SAT_URL }); return; }
  const target = { tabId: tab.id };
  if (onSat) await chrome.scripting.executeScript({ target, files: ['bridge.js'] });  // isolated world: talks to this worker
  await chrome.scripting.executeScript({ target, files: onSat ? ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'engine.js'] : ['engine.js'], world: 'MAIN' });
});

// Deck downloads are kept here briefly and handed to the page in chunks (messages have a size limit).
const held = new Map();
const CHUNK = 4 * 1024 * 1024;
const DECK_EXPORT = /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]{20,}\/export\/pptx$/;
const WRITER = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const PICTOGRAM = /^https:\/\/images\.nagwa\.com\/pictogram\/\d{12}\.svg$/;
// The quality team's approved skips (the skipping_validations sheet validate_mt.py reads): read only, this one fixed URL (v1.20)
const SKIPS_CSV = 'https://docs.google.com/spreadsheets/d/1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo/gviz/tq?tqx=out:csv&sheet=skipping_validations&range=A:C';

// The Graphics team's trackers (v1.34): read only, these fixed tabs. The page gives only the session tag; the query asks Google
// for that tag's rows only (column E is the tag in every tab), so the big tabs never come down whole.
const GFX_SLIDES = 'https://docs.google.com/spreadsheets/d/167G4aEN_i5noIDjBOErPP5zMhopJzKPxtqE_szOR5ik/gviz/tq?tqx=out:csv&headers=1&gid=';
const GFX_QUESTIONS = 'https://docs.google.com/spreadsheets/d/1NeIf27K1HjyoxMSGenVu9DhB1YyKBC54LluLOjdzfmg/gviz/tq?tqx=out:csv&headers=1&gid=';
const GFX_TABS = { 'slides-original': GFX_SLIDES + '1579079225', 'slides-edited': GFX_SLIDES + '0', 'q-languages': GFX_QUESTIONS + '226753432',
  'q-mathematics': GFX_QUESTIONS + '1313158047', 'q-science': GFX_QUESTIONS + '804288203', 'q-business': GFX_QUESTIONS + '1942102548', 'q-social': GFX_QUESTIONS + '978478773' };
const GFX_TAG = /^[\p{L}\p{N}_ ]{3,120}$/u;
// v1.38.1 a missing Graphic sheet row: a picture link and a Google Slides slide link
const GFX_SOURCE = /^https?:\/\/[^\s"'<>]{4,1500}$/;
const GFX_SLIDE = /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]{20,}\/edit(#slide=id\.[\w.:-]{1,80})?$/;
const gfxQuery = tag => '&tq=' + encodeURIComponent(`select * where lower(E) contains '${tag.toLowerCase()}'`);
// A sheet as CSV with the person's Google sign-in: each signed-in account in turn (the one that worked last time first)
async function sheetCsv(url, prefer, name = 'the Graphics sheet') {
  let lastStatus = 0;
  for (const au of prefer != null ? [prefer, '', '0', '1', '2', '3', '4'].filter((x, i, a) => a.indexOf(x) === i) : ['', '0', '1', '2', '3', '4']) {
    let r;
    try { r = await fetch(url + (au ? `&authuser=${au}` : ''), { credentials: 'include', redirect: 'follow' }); }
    catch (e) { return { ok: false, error: String(e.message || e) }; }
    if (r.ok && /text\/csv/.test(r.headers.get('content-type') || '')) { const text = await r.text(); return text.length > 2e6 ? { ok: false, error: 'the sheet is too big' } : { ok: true, text, au }; }
    if (!r.ok && r.status !== 401 && r.status !== 403 && r.status !== 404) return { ok: false, status: r.status, error: `HTTP ${r.status}` };
    lastStatus = r.ok ? 403 : r.status;
  }
  return { ok: false, status: lastStatus, error: `no access to ${name} with any Google account signed in to Chrome` };
}

function b64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    if (msg.type === 'deck-fetch') {
      if (!DECK_EXPORT.test(msg.url)) return { ok: false, error: 'URL not allowed' };
      // A deck shared only inside Nagwa needs the Nagwa Google account. If Chrome has several Google accounts and the first
      // one isn't Nagwa's, Google answers with a sign-in / "request access" page (HTML): then try the other signed-in accounts.
      let r = null, lastErr = null, lastStatus = 0;
      for (const au of ['', '0', '1', '2', '3', '4']) {
        try { r = await fetch(msg.url + (au ? `?authuser=${au}` : ''), { credentials: 'include', redirect: 'follow' }); }
        catch (e) { lastErr = String(e.message || e); r = null; continue; }
        if (r.ok && !/text\/html/.test(r.headers.get('content-type') || '')) break;
        if (!r.ok && r.status !== 401 && r.status !== 403 && r.status !== 404) break;  // a real error, not an access problem
        lastStatus = r.ok ? 403 : r.status; r = null;
      }
      if (!r) return lastErr && !lastStatus ? { ok: false, error: lastErr }
        : { ok: false, status: lastStatus, error: lastStatus === 404 ? 'deck not found (HTTP 404) with any Google account signed in to Chrome' : 'no access with any Google account signed in to Chrome' };
      if (!r.ok) return { ok: false, status: r.status };
      const u8 = new Uint8Array(await r.arrayBuffer());
      const token = crypto.randomUUID();
      held.set(token, u8);
      setTimeout(() => held.delete(token), 120000);
      // file name of the export = the deck's title (MMT checks it); from Content-Disposition
      const cd = r.headers.get('content-disposition') || '';
      const fn = (/filename\*=UTF-8''([^;]+)/i.exec(cd) || [])[1] ? decodeURIComponent(/filename\*=UTF-8''([^;]+)/i.exec(cd)[1]) : ((/filename="?([^";]+)"?/i.exec(cd) || [])[1] || '');
      return { ok: true, token, size: u8.length, fileName: fn };
    }
    if (msg.type === 'writer-call') {
      // Edit log (Apps Script, runs as its owner): only an /exec URL, only rows of 11 short texts (v1.19)
      if ((msg.payload || {}).action === 'log-edits') {
        const p = msg.payload;
        if (!WRITER.test(msg.url) || !(Array.isArray(p.rows) && p.rows.length > 0 && p.rows.length <= 100 && p.rows.every(r => Array.isArray(r) && r.length === 11 && r.every(x => typeof x === 'string' && x.length <= 2000)))) return { ok: false, error: 'request not allowed' };
        let r;
        try { r = await fetch(msg.url, { method: 'POST', credentials: 'include', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'log-edits', rows: p.rows }) }); }
        catch (e) { return { ok: false, error: String(e.message || e) }; }
        if (/text\/html/.test(r.headers.get('content-type') || '')) return { ok: false, needsAuth: true, status: r.status };
        if (!r.ok) return { ok: false, status: r.status };
        try { return { ok: true, data: await r.json() }; } catch (e) { return { ok: false, error: 'the Edit log did not answer with JSON' }; }
      }
      // Graphics notify (Apps Script, runs as its owner): only an /exec URL, only a session tag and a 12-digit session ID (v1.34)
      if ((msg.payload || {}).action === 'watch-graphics') {
        const tag = String(msg.payload.tag || '').trim(), session = String(msg.payload.session || '');
        if (!WRITER.test(msg.url) || !GFX_TAG.test(tag) || !/^\d{12}$/.test(session)) return { ok: false, error: 'request not allowed' };
        let r;
        try { r = await fetch(msg.url, { method: 'POST', credentials: 'include', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'watch-graphics', tag, session }) }); }
        catch (e) { return { ok: false, error: String(e.message || e) }; }
        if (/text\/html/.test(r.headers.get('content-type') || '')) return { ok: false, needsAuth: true, status: r.status };
        if (!r.ok) return { ok: false, status: r.status };
        try { return { ok: true, data: await r.json() }; } catch (e) { return { ok: false, error: 'Graphics notify did not answer with JSON' }; }
      }
      // v1.38.1 the pictures a failed Send to Graphic left off the Graphic sheet (same Apps Script): checked fields only
      if ((msg.payload || {}).action === 'add-graphics-rows') {
        const P = msg.payload;
        const tag = String(P.tag || '').trim(), session = String(P.session || ''), rows = Array.isArray(P.rows) ? P.rows.map(r => ({ source: String((r || {}).source || ''), slide: String((r || {}).slide || '') })) : [];
        if (!WRITER.test(msg.url) || !GFX_TAG.test(tag) || !/^\d{12}$/.test(session) || !rows.length || rows.length > 50 || !rows.every(r => GFX_SOURCE.test(r.source) && GFX_SLIDE.test(r.slide))) return { ok: false, error: 'request not allowed' };
        let r;
        try { r = await fetch(msg.url, { method: 'POST', credentials: 'include', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'add-graphics-rows', tag, session, rows }) }); }
        catch (e) { return { ok: false, error: String(e.message || e) }; }
        if (/text\/html/.test(r.headers.get('content-type') || '')) return { ok: false, needsAuth: true, status: r.status };
        if (!r.ok) return { ok: false, status: r.status };
        try { return { ok: true, data: await r.json() }; } catch (e) { return { ok: false, error: 'Graphics notify did not answer with JSON' }; }
      }
      // Deck writer (Apps Script, runs as the person): only its /exec URL, only the one action, only well-formed ID pairs
      const p = msg.payload || {};
      const pairsOk = Array.isArray(p.pairs) && p.pairs.length > 0 && p.pairs.length <= 200 &&
        p.pairs.every(x => Array.isArray(x) && x.length === 2 && /^[\w.\-]{1,64}$/.test(String(x[0])) && /^\d{12}$/.test(String(x[1])));
      if (!WRITER.test(msg.url) || p.action !== 'replace-question-ids' || !/^[\w-]{20,}$/.test(String(p.deck || '')) || !pairsOk)
        return { ok: false, error: 'request not allowed' };
      let r;
      try {
        r = await fetch(msg.url, { method: 'POST', credentials: 'include', redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: p.action, deck: p.deck, pairs: p.pairs, dry: !!p.dry }) });
      } catch (e) { return { ok: false, error: String(e.message || e) }; }
      const ct = r.headers.get('content-type') || '';
      if (/text\/html/.test(ct)) return { ok: false, needsAuth: true, status: r.status };  // Google sign-in / "Allow" page
      if (!r.ok) return { ok: false, status: r.status };
      try { return { ok: true, data: await r.json() }; } catch (e) { return { ok: false, error: 'the Deck writer did not answer with JSON' }; }
    }
    if (msg.type === 'skips-fetch') {  // no URL comes from the page: always the one sheet, with the person's Google sign-in
      return sheetCsv(SKIPS_CSV, null, 'the skipping_validations sheet');
    }
    if (msg.type === 'graphics-fetch') {  // only the session tag comes from the page (checked); the tabs are fixed (v1.34)
      const tag = String(msg.tag || '').trim();
      if (!GFX_TAG.test(tag)) return { ok: false, error: 'not a session tag' };
      const tabs = {}, errors = {}, denied = new Set(); let au = null;
      for (const [k, base] of Object.entries(GFX_TABS)) {
        const book = base.split('/gviz/')[0];
        if (denied.has(book)) { errors[k] = 'no access (as the tab before)'; continue; }  // no access to a spreadsheet: its other tabs not tried
        const r = await sheetCsv(base + gfxQuery(tag), au);
        if (r.ok) { tabs[k] = r.text; au = r.au; } else { errors[k] = r.error || `HTTP ${r.status}`; if (/^no access/.test(r.error || '')) denied.add(book); }
      }
      return Object.keys(tabs).length ? { ok: true, tabs, errors } : { ok: false, error: Object.values(errors)[0] || 'no answer' };
    }
    if (msg.type === 'picture-fetch') {
      // a pictogram's SVG only (public, no sign-in sent), up to 5 MB
      if (!PICTOGRAM.test(msg.url)) return { ok: false, error: 'URL not allowed' };
      let r;
      try { r = await fetch(msg.url, { credentials: 'omit' }); } catch (e) { return { ok: false, error: String(e.message || e) }; }
      if (!r.ok) return { ok: false, status: r.status };
      if (!/svg/.test(r.headers.get('content-type') || '')) return { ok: false, error: 'not an SVG' };
      const text = await r.text();
      return text.length > 5e6 ? { ok: false, error: 'the SVG is too big' } : { ok: true, text };
    }
    if (msg.type === 'deck-chunk') {
      const u8 = held.get(msg.token);
      if (!u8) return { ok: false, error: 'expired' };
      const part = u8.subarray(msg.i * CHUNK, (msg.i + 1) * CHUNK);
      if ((msg.i + 1) * CHUNK >= u8.length) held.delete(msg.token);
      return { ok: true, b64: b64(part), last: (msg.i + 1) * CHUNK >= u8.length };
    }
    if (msg.type === 'frame-inject') {
      // Batch mode (Phase 2): put the engine into the batch page's own deck frames, never into other frames (the hidden Questions
      // tool frames would alert). Only the tab's top frame on the Session tool may ask, only for a frame named d2m-deck-<n>;
      // only our own files go in.
      const name = String(msg.name || '');
      const fromTop = !!(sender && sender.tab) && sender.frameId === 0;
      // the prefix ends with the path's '/', so a look-alike host (content-tools.nagwa.com.evil…) never matches
      const fromSat = String((sender && (sender.url || (sender.tab && sender.tab.url))) || '').startsWith('https://content-tools.nagwa.com/session-authoring-tool/');
      if (!fromTop || !fromSat || !/^d2m-deck-[0-9]+$/.test(name)) return { ok: false, error: 'not allowed' };
      try {
        const tabId = sender.tab.id;
        // each frame says its name only if it is a direct child of the top frame, on the Session tool at the frame address the
        // batch page uses (the top frame and every other frame say nothing); a function only, no files, goes to every frame
        const probe = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () =>
          (window !== window.top && window.parent === window.top && window.location.origin === 'https://content-tools.nagwa.com'
            && window.location.pathname === '/session-authoring-tool/api/auth/session') ? window.name : '' });
        const hits = (probe || []).filter(x => x && x.frameId !== 0 && x.result === name);
        if (hits.length !== 1) return { ok: false, error: hits.length ? `more than one frame named ${name}` : 'frame not found' };
        const frameIds = [hits[0].frameId];
        // the document the probe answered in (Chrome 106+), so a frame that navigated since gets nothing; else the frame
        const target = hits[0].documentId ? { tabId, documentIds: [hits[0].documentId] } : { tabId, frameIds };
        await chrome.scripting.executeScript({ target, files: ['bridge.js'] });  // isolated world: the frame's own bridge
        await chrome.scripting.executeScript({ target, files: ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'engine.js'], world: 'MAIN' });
        return { ok: true, frameIds };
      } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
    }
    return { ok: false, error: 'unknown message' };
  })().then(reply);
  return true;  // async reply
});
