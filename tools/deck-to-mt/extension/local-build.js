// Deck → MT, “Build on this PC”: the panel's side of the helper (tools/deck-to-mt/helper), through the Tampermonkey script.
// engine.js uses it. In the extension (Load unpacked) nobody answers these calls.
//   status() → versions        compileSlide({ id, tex, files: [{ name, bytes }] }) → { ok, pdf, boxes, warnings, ms } | { ok: false, error, log }
//   photo(pictureId) → { ok, bytes, ext } | { ok: false, error }, a library photo from images.nagwa.com
//   offPage(boxes) → { letters, text, sides } outside the page      drawQuestion(questionId) → { ok, png, width, height, question } | { ok: false, error }
(() => {
  const ask = (type, data = {}, timeout = 16 * 60000) => new Promise(resolve => {
    const id = crypto.randomUUID(), end = r => { window.removeEventListener('message', on); clearTimeout(t); resolve(r); };
    const on = e => { if (e.source === window && e.data && e.data.__d2m === type + '-result' && e.data.id === id) end(e.data); };
    const t = setTimeout(() => end({ ok: false, error: 'no answer (update the Tampermonkey script)' }), timeout);
    window.addEventListener('message', on); window.postMessage({ __d2m: type, id, ...data }, location.origin);
  });
  const toB64 = bytes => { const u = new Uint8Array(bytes); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const fromB64 = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

  const status = () => ask('helper-status', {}, 30000);

  async function photo(picture) { const r = await ask('picture-file', { picture }, 400000); return r.ok ? { ok: true, bytes: new Uint8Array(r.bytes), ext: r.ext } : { ok: false, error: r.error }; }

  async function compileSlide({ id, tex, files = [], png = false }) {
    const size = files.reduce((n, f) => n + f.bytes.byteLength, 0); if (size > 45e6) return { ok: false, error: `The slide's pictures are too big together (${Math.round(size / 1e6)} MB; at most 45 MB).` };
    const r = await ask('helper-compile', { job: { id, tex, files: files.map(f => ({ name: f.name, b64: toB64(f.bytes) })), ...(png ? { png } : {}) } });
    return r.ok ? { ok: true, pdf: fromB64(r.pdf), ...(r.png ? { png: fromB64(r.png) } : {}), boxes: r.boxes, warnings: r.warnings || [], ms: r.ms } : { ok: false, error: r.error, log: r.log };
  }

  // What runs off a slide's page: LaTeX says nothing about it, and Export lets it through. Throws when the page can't be judged.
  // letters and text: the words outside. sides: where anything is cut off (text, picture, line); Nagwa's heading shape stands 10 points over its corner.
  function offPage(boxes, tolerance = 0.5) {
    const no = why => { throw new Error(`the slide's page can't be checked: ${why}`); }, num = Number.isFinite, SIDES = { left: 12, right: 12, top: 12, below: 1 };
    if (!boxes || !Array.isArray(boxes.letters)) no('nothing was read from its PDF');
    const { pages, width: W, height: H, letters, pictures, outside } = boxes;
    if (!(num(W) && num(H) && W > 0 && H > 0)) no('no page size');
    if (pages !== 1) no(`it has ${pages} pages`);
    if (!letters.length && !pictures) no('it has no text and no picture');
    if (!outside || !Object.keys(SIDES).every(s => num(outside[s]))) no('what is outside it was not measured');
    let n = 0, text = '', last = null, tall = 0;  // tall: the line's tallest letter so far; a space is wider than a third of it
    for (const [c, ...b] of letters) {
      if (b.length !== 4 || !b.every(num)) no('a letter\'s place is missing');
      const [l, bo, r, t] = b; if (l >= -tolerance && bo >= -tolerance && r <= W + tolerance && t <= H + tolerance) { last = null; continue; }
      const newLine = !last || bo > last[3] || t < last[1] || l < last[0]; tall = newLine ? t - bo : Math.max(tall, t - bo);
      const newWord = text && (newLine || l - last[2] > tall * 0.35);
      n++; if (text.length <= 80) text += (newWord ? ' ' : '') + c; last = b;
    }
    return { letters: n, text: text.length > 80 ? text.slice(0, 80) + '…' : text, sides: Object.keys(SIDES).filter(s => outside[s] > SIDES[s]) };
  }

  // One question as in the tutors' PDF. The helper says which files the page asks for; they are fetched and it is asked again.
  // question: the words the page has, as the Session tool gave them (null when they can't be read)
  const wordsIn = html => { try { return JSON.parse(/const QUESTION\s*=\s*(\{[^\n]*\})\s*;?\s*(?:\n|<\/script>)/.exec(html)[1]); } catch (e) { return null; } };
  // The Session tool keeps a question's page for a while, so after a publish it still has the old words (seen for minutes, 2026-12-24). The page is
  // only the question's text and the question engine: QMS's words are put in our copy of it. Not when they have other pictures or sounds: the page
  // knows only its own files, so it is left as it is, and the difference is noticed by the caller.
  const files = o => [...new Set(JSON.stringify(o).match(/[\w%.-]+\.(?:png|jpe?g|gif|svg|webp|mp3|wav|ogg|m4a|mp4|webm)\b/gi) || [])].sort().join('|');
  const sorted = o => JSON.stringify(o, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p < q ? -1 : 1)) : x));
  function withWords(html, content, part) {
    const q = wordsIn(html), p = content && content.parts && content.parts[part - 1]; if (!p || !q || !q.content || (q.content.parts || []).length !== 1) return html;
    const now = { ...content, parts: [{ ...p, n: 1 }] }; if (sorted(now) === sorted(q.content) || files(now) !== files(q.content)) return html;
    return html.replace(/(const QUESTION\s*=\s*)\{[^\n]*\}(\s*;?\s*(?:\n|<\/script>))/, (m, a, z) => a + JSON.stringify({ ...q, content: now }).replace(/</g, '\\u003c') + z);
  }
  const engine = new Map();  // the question engine's own files, the same for every question: downloaded once
  async function questionFile(url) {
    if (engine.has(url)) return engine.get(url);
    const p = ask('question-file', { url }, 150000).then(r => { if (!r.ok) throw new Error(`${url.split('/').pop()}: ${r.error}`); return { url, type: r.type, b64: toB64(r.bytes) }; });
    if (/\/nagwa-questions-engine\/assets\//.test(url)) { engine.set(url, p); p.catch(() => engine.delete(url)); }
    return p;
  }
  // content: the question's words in QMS, all its parts; part: the one to draw
  async function drawQuestion(questionId, content, part = 1) {
    const say = why => ({ ok: false, error: `Question ${questionId}: ${why}` });
    if (!/^\d{12}(\.\d{1,2})?$/.test(questionId || '')) return say('not a question ID');
    try {
      const at = `/session-authoring-tool/api/questions/${questionId}/preview`, r = await fetch(at, { credentials: 'same-origin', cache: 'no-store' }), html = r.ok ? withWords(await r.text(), content, part) : '';
      if (!r.ok || !/const QUESTION\s*=/.test(html)) return say(r.ok ? 'the Session tool did not show it (are you signed in?)' : `the Session tool answered HTTP ${r.status}`);
      const url = location.origin + at, page = { url, type: 'text/html', b64: toB64(new TextEncoder().encode(html)) }; let more = [], a;
      for (let round = 0; round < 4; round++) {
        a = await ask('helper-question', { job: { url, files: [page, ...more] } });
        if (a.ok) return { ok: true, png: fromB64(a.png), width: a.width, height: a.height, question: wordsIn(html) };
        if (!a.missing) { engine.clear(); return say(a.error); }  // the file at fault may be one of these
        if (round < 3) more = await Promise.all(a.missing.map(questionFile));
      }
      return say(`files still missing: ${a.missing.map(u => u.split('/').pop()).join(', ')}`);
    } catch (e) { return say(String((e && e.message) || e)); }
  }

  // the page a question would be drawn from ('': it can't be read), and its words (null), without drawing it
  const questionPage = async (questionId, content, part = 1) => { const r = await fetch(`/session-authoring-tool/api/questions/${questionId}/preview`, { credentials: 'same-origin', cache: 'no-store' }); return r.ok ? withWords(await r.text(), content, part) : ''; };
  const shownQuestion = async (...a) => wordsIn(await questionPage(...a));

  window.D2MLocal = { status, photo, compileSlide, offPage, drawQuestion, questionPage, shownQuestion };
})();
