/* Deck → MT extension — background (service worker)
 * 1. Toolbar click: opens the Deck → MT panel on the Session Authoring Tool (or the QMS helper on a QMS job page).
 * 2. Downloads a Google Slides deck's PowerPoint export WITH the person's Google sign-in, so decks shared
 *    only inside Nagwa work (the page itself can't: cross-site request). Only that one URL shape is allowed.
 * Nothing is stored and no keys are used.
 */
const SAT_URL = 'https://beta-content-tools.nagwa.com/session-authoring-tool/';

chrome.action.onClicked.addListener(async tab => {
  const url = tab.url || '';
  const onSat = /^https:\/\/beta-content-tools\.nagwa\.com\/session-authoring-tool(\/|$)/.test(url);
  const onQms = /^https:\/\/qms\.nagwa\.com\//.test(url);
  if (!onSat && !onQms) { chrome.tabs.create({ url: SAT_URL }); return; }
  const target = { tabId: tab.id };
  if (onSat) await chrome.scripting.executeScript({ target, files: ['bridge.js'] });  // isolated world: talks to this worker
  await chrome.scripting.executeScript({ target, files: onSat ? ['mmt-validate.js', 'mtvalidate.js', 'engine.js'] : ['engine.js'], world: 'MAIN' });
});

// Deck downloads are kept here briefly and handed to the page in chunks (messages have a size limit).
const held = new Map();
const CHUNK = 4 * 1024 * 1024;
const DECK_EXPORT = /^https:\/\/docs\.google\.com\/presentation\/d\/[\w-]{20,}\/export\/pptx$/;
const WRITER = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const PICTOGRAM = /^https:\/\/images\.nagwa\.com\/pictogram\/\d{12}\.svg$/;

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
    return { ok: false, error: 'unknown message' };
  })().then(reply);
  return true;  // async reply
});
