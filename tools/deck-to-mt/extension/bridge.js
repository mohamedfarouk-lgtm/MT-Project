/* Deck → MT extension — bridge (isolated content script on the Session Authoring Tool)
 * The engine runs in the page (it must, to drive the Questions tool frame). It asks for a deck
 * download with window.postMessage; this relays to the background worker and posts the bytes back.
 * Only deck-export requests are relayed (the background checks the URL shape too).
 */
(() => {
  if (window.__d2mBridgeInstalled) return;
  window.__d2mBridgeInstalled = true;
  const send = m => new Promise(res => chrome.runtime.sendMessage(m, res));
  // Deck writer calls (only to an Apps Script web app URL; the background checks it and the request shape too)
  window.addEventListener('message', async e => {
    if (e.source !== window || !e.data || e.data.__d2m !== 'writer-call') return;
    const { id, url, payload } = e.data;
    let res;
    try { res = await send({ type: 'writer-call', url, payload }); } catch (err) { res = { ok: false, error: String(err && err.message || err) }; }
    window.postMessage({ __d2m: 'writer-call-result', id, ...(res || { ok: false, error: 'no answer' }) }, location.origin);
  });
  // A pictogram's SVG from images.nagwa.com (the page may not fetch it; the background checks the URL shape too)
  window.addEventListener('message', async e => {
    if (e.source !== window || !e.data || e.data.__d2m !== 'picture-fetch') return;
    const { id, url } = e.data;
    let res;
    try { res = await send({ type: 'picture-fetch', url }); } catch (err) { res = { ok: false, error: String(err && err.message || err) }; }
    window.postMessage({ __d2m: 'picture-fetch-result', id, ...(res || { ok: false, error: 'no answer' }) }, location.origin);
  });
  // The quality team's approved skips (skipping_validations sheet): the background reads only that one sheet (v1.20)
  window.addEventListener('message', async e => {
    if (e.source !== window || !e.data || e.data.__d2m !== 'skips-fetch') return;
    let res;
    try { res = await send({ type: 'skips-fetch' }); } catch (err) { res = { ok: false, error: String(err && err.message || err) }; }
    window.postMessage({ __d2m: 'skips-fetch-result', id: e.data.id, ...(res || { ok: false, error: 'no answer' }) }, location.origin);
  });
  // The Graphics team's trackers: only the session tag goes; the background reads only its fixed tabs (v1.34)
  window.addEventListener('message', async e => {
    if (e.source !== window || !e.data || e.data.__d2m !== 'graphics-fetch') return;
    let res;
    try { res = await send({ type: 'graphics-fetch', tag: String(e.data.tag || '') }); } catch (err) { res = { ok: false, error: String(err && err.message || err) }; }
    window.postMessage({ __d2m: 'graphics-fetch-result', id: e.data.id, ...(res || { ok: false, error: 'no answer' }) }, location.origin);
  });
  // Batch mode (Phase 2): the batch page asks for the engine in one of its own deck frames (by the frame's name). Only from the
  // tab's top frame: this file is itself put into the deck frames, and a copy there relays nothing (the background checks too).
  window.addEventListener('message', async e => {
    if (window !== window.top || e.source !== window || !e.data || e.data.__d2m !== 'frame-inject') return;
    let res;
    try { res = await send({ type: 'frame-inject', name: String(e.data.name || '') }); } catch (err) { res = { ok: false, error: String(err && err.message || err) }; }
    window.postMessage({ __d2m: 'frame-inject-result', id: e.data.id, ...(res || { ok: false, error: 'no answer' }) }, location.origin);
  });
  window.addEventListener('message', async e => {
    if (e.source !== window || !e.data || e.data.__d2m !== 'deck-fetch') return;
    const { id, url } = e.data;
    const answer = x => window.postMessage({ __d2m: 'deck-fetch-result', id, ...x }, location.origin);
    try {
      const head = await send({ type: 'deck-fetch', url });
      if (!head || !head.ok) return answer({ ok: false, status: head && head.status, error: head && head.error });
      const out = new Uint8Array(head.size);
      let off = 0;
      for (let i = 0; ; i++) {
        const c = await send({ type: 'deck-chunk', token: head.token, i });
        if (!c || !c.ok) return answer({ ok: false, error: (c && c.error) || 'chunk failed' });
        const bin = atob(c.b64);
        for (let k = 0; k < bin.length; k++) out[off + k] = bin.charCodeAt(k);
        off += bin.length;
        if (c.last) break;
      }
      answer({ ok: true, bytes: out.buffer, fileName: head.fileName || '' });
    } catch (err) { answer({ ok: false, error: String(err && err.message || err) }); }
  });
  // tell the engine the bridge is there
  document.documentElement.dataset.d2mBridge = '1';
})();
