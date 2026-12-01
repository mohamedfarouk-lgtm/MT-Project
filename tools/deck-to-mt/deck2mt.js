/* Deck → MT  (v1.8, English single sessions)
 * Click on the Session Authoring Tool page: builds a session from a Google Slides deck.
 * Click on a QMS job page: ticks every unpublished question so you can press Publish.
 * Live steps (Send to QMS, Publish, Export) always wait for your Continue.
 * v1.8: multi-part questions (BASE.1 … BASE.n, one slide per part) become one question; line breaks inside a paragraph are kept.
 * v1.7: a slide with only question_id + question_role is an existing question.
 * v1.6: picture IDs are read from the deck's comments by the script itself (no comments page to run).
 */
(async () => {
  'use strict';
  const HOST = location.host;

  /* ---------- QMS helper mode ---------- */
  if (HOST === 'qms.nagwa.com') {
    const boxes = [...document.querySelectorAll('input.checkbox__input')];
    if (!boxes.length) { alert('Deck → MT: open the QMS job page (Jobs → Job details → the questions list) first.'); return; }
    boxes.forEach(b => { if (!b.checked) b.click(); });
    const btn = document.querySelector('button.btn.btn-green');
    if (btn) { btn.scrollIntoView({ block: 'center', inline: 'center' }); btn.style.outline = '4px solid #f59e0b'; }
    alert(`Deck → MT: selected ${boxes.filter(b => b.checked).length} question(s).\nCheck the list, then press "${btn ? btn.innerText.trim() : 'Publish'}" yourself.\nThen go back to the Session tool and press Continue.`);
    return;
  }
  if (HOST !== 'content-tools.nagwa.com' || !location.pathname.startsWith('/session-authoring-tool')) {
    alert('Deck → MT: open the Session Authoring Tool (content-tools.nagwa.com/session-authoring-tool/) and click the bookmark there.');
    return;
  }
  if (window.__d2m && document.getElementById('d2m-panel')) { document.getElementById('d2m-panel').style.display = 'flex'; return; }

  /* ---------- small helpers ---------- */
  const SAT = '/session-authoring-tool/api', QAT = '/questions-authoring-tool/api';
  // Read-only Google Apps Script that returns each picture's comments (see tools/deck-to-mt/comments-api/). Can be overridden with localStorage 'd2m-api-url'.
  const COMMENTS_API = 'https://script.google.com/macros/s/AKfycbwEAT9gefi7Y9TAQ6qPuIY053OGiYApxZ_ASECCDZTWvt7cCptmqP9fCVYbsE2V61O0mg/exec';
  const commentsApi = () => { try { return localStorage.getItem('d2m-api-url') || COMMENTS_API; } catch (e) { return COMMENTS_API; } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const texEsc = s => String(s).replace(/\\/g, '\\textbackslash{}').replace(/([&%$#_{}])/g, '\\$1').replace(/~/g, '\\textasciitilde{}').replace(/\^/g, '\\textasciicircum{}');
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(16).slice(2) + Date.now());
  async function api(path, body, base = SAT) {
    const r = await fetch(base + path, body === undefined ? { credentials: 'include' } :
      { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.ok === false || j.success === false) {
      const msg = (j && (j.error || j.detail || (j.errorInfo && j.errorInfo.code))) || ('HTTP ' + r.status);
      const e = new Error(`${path}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`); e.payload = j; throw e;
    }
    return j;
  }
  const getSession = async id => (await api(`/new-session?session_id=${id}`)).session;

  /* ---------- panel ---------- */
  const P = document.createElement('div');
  P.id = 'd2m-panel';
  P.style.cssText = 'position:fixed;top:12px;right:12px;width:460px;max-height:calc(100vh - 24px);z-index:2147483647;background:#fff;color:#111;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.2);font:13px/1.45 system-ui,sans-serif;display:flex;flex-direction:column;';
  P.innerHTML = `
  <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid #e2e8f0">
    <b style="font-size:14px;flex:1">Deck → MT</b>
    <button id="d2m-min" title="Hide" style="border:0;background:none;font-size:16px;cursor:pointer">–</button>
  </div>
  <div style="padding:10px 14px;display:grid;gap:6px;border-bottom:1px solid #e2e8f0">
    <label>Google Slides link <input id="d2m-url" style="width:100%;box-sizing:border-box;padding:5px" placeholder="https://docs.google.com/presentation/d/…"></label>
    <label style="font-size:12px;color:#475569">The deck must be shared as “Anyone with the link”. Picture IDs are read from the deck's comments automatically.</label>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <button id="d2m-read" style="padding:6px 12px">Read deck</button>
      <label style="font-size:12px"><input type="checkbox" id="d2m-dry"> Dry run (plan only, change nothing)</label>
    </div>
  </div>
  <div id="d2m-log" style="padding:10px 14px;overflow:auto;flex:1;min-height:120px;white-space:normal"></div>
  <div id="d2m-actions" style="padding:10px 14px;border-top:1px solid #e2e8f0;display:flex;gap:8px;flex-wrap:wrap"></div>`;
  document.body.appendChild(P);
  const $ = id => P.querySelector('#' + id);
  $('d2m-min').onclick = () => { P.style.display = 'none'; };
  const logEl = $('d2m-log');
  function log(html, kind) {
    const d = document.createElement('div');
    d.style.cssText = 'margin:3px 0;' + (kind === 'err' ? 'color:#b91c1c;font-weight:600' : kind === 'ok' ? 'color:#047857' : kind === 'warn' ? 'color:#b45309' : kind === 'h' ? 'font-weight:600;margin-top:10px' : '');
    d.innerHTML = html; logEl.appendChild(d); logEl.scrollTop = logEl.scrollHeight; return d;
  }
  function ask(label, extra = []) { // returns a promise resolved by Continue / Stop
    const a = $('d2m-actions'); a.innerHTML = '';
    return new Promise(res => {
      const go = document.createElement('button'); go.textContent = label; go.style.cssText = 'padding:7px 14px;background:#1d4ed8;color:#fff;border:0;border-radius:6px;cursor:pointer;font-weight:600';
      const stop = document.createElement('button'); stop.textContent = 'Stop'; stop.style.cssText = 'padding:7px 14px';
      go.onclick = () => { a.innerHTML = ''; res(true); }; stop.onclick = () => { a.innerHTML = ''; res(false); };
      extra.forEach(x => a.appendChild(x)); a.appendChild(go); a.appendChild(stop);
    });
  }
  const btn = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.style.padding = '7px 12px'; b.onclick = fn; return b; };

  /* ---------- 1. read the deck (PowerPoint export) ---------- */
  async function unzip(buf) {
    const dv = new DataView(buf.buffer); let e = -1;
    for (let i = buf.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('The deck export is not a valid file. Is the deck shared as “Anyone with the link”?');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    for (let k = 0; k < n; k++) {
      const meth = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), ex = dv.getUint16(p + 30, true), cm = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(buf.slice(p + 46, p + 46 + ln));
      files[name] = async () => { const l2 = dv.getUint16(lo + 26, true), e2 = dv.getUint16(lo + 28, true); const d = buf.slice(lo + 30 + l2 + e2, lo + 30 + l2 + e2 + cs);
        return meth === 0 ? new TextDecoder().decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
      p += 46 + ln + ex + cm;
    }
    return files;
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main', PNS = 'http://schemas.openxmlformats.org/presentationml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  function paraOf(pEl) { // -> {text, html, tex, bullet}
    let text = '', html = '', tex = '';
    for (const r of [...pEl.children].filter(c => c.namespaceURI === A && (c.localName === 'r' || c.localName === 'br'))) {
      if (r.localName === 'br') { text += '\n'; html += '<br>'; tex += '\\newline '; continue; } // a line break inside a paragraph
      const t = (r.getElementsByTagNameNS(A, 't')[0] || {}).textContent || '';
      const pr = r.getElementsByTagNameNS(A, 'rPr')[0]; const b = pr && pr.getAttribute('b') === '1', i = pr && pr.getAttribute('i') === '1';
      text += t; let h = esc(t), x = texEsc(t);
      if (t.trim()) { if (b) { h = `<strong>${h}</strong>`; x = `\\textbf{${x}}`; } if (i) { h = `<em>${h}</em>`; x = `\\textit{${x}}`; } }
      html += h; tex += x;
    }
    const ppr = pEl.getElementsByTagNameNS(A, 'pPr')[0];
    const bu = ppr && (ppr.getElementsByTagNameNS(A, 'buChar')[0] || ppr.getElementsByTagNameNS(A, 'buAutoNum')[0]);
    let bullet = null;
    if (/^\s*[•·▪◦]\s*/.test(text)) { bullet = 'ul'; text = text.replace(/^\s*[•·▪◦]\s*/, ''); html = html.replace(/[•·▪◦]\s*/, ''); tex = tex.replace(/[•·▪◦]\s*/, ''); }
    else if (/^\s*\d+[.)]\s+/.test(text)) { bullet = 'ol'; text = text.replace(/^\s*\d+[.)]\s+/, ''); html = html.replace(/\d+[.)]\s+/, ''); tex = tex.replace(/\d+[.)]\s+/, ''); }
    else if (bu) bullet = bu.localName === 'buAutoNum' ? 'ol' : 'ul';
    return { text: text.trim(), html: html.trim(), tex: tex.trim(), bullet };
  }
  const deckIdOf = url => { const m = url.match(/\/presentation\/d\/([\w-]{20,})/); if (!m) throw new Error('That is not a Google Slides link.'); return m[1]; };
  async function readDeck(url) {
    const deckId = deckIdOf(url);
    const r = await fetch(`https://docs.google.com/presentation/d/${deckId}/export/pptx`, { credentials: 'omit' });
    if (!r.ok) throw new Error(`Could not download the deck (HTTP ${r.status}). Share it as “Anyone with the link”.`);
    const z = await unzip(new Uint8Array(await r.arrayBuffer()));
    if (!z['ppt/presentation.xml']) throw new Error('Could not read the deck. Share it as “Anyone with the link”.');
    const pres = xml(await z['ppt/presentation.xml']()), rels = xml(await z['ppt/_rels/presentation.xml.rels']());
    const target = {}; for (const rel of rels.getElementsByTagName('Relationship')) target[rel.getAttribute('Id')] = rel.getAttribute('Target');
    const order = [...pres.getElementsByTagNameNS(PNS, 'sldId')].map(s => 'ppt/' + target[s.getAttributeNS(R, 'id')]);
    const slides = [];
    for (const [idx, path] of order.entries()) {
      const doc = xml(await z[path]()); const shapes = []; let images = 0, tables = [], pics = [], blocks = [];
      const tree = doc.getElementsByTagNameNS(PNS, 'spTree')[0];
      const yOf = el => { const off = el.getElementsByTagNameNS(A, 'off')[0]; return off ? +off.getAttribute('y') || 0 : 0; };
      const geo = el => { const off = el.getElementsByTagNameNS(A, 'off')[0], ext = el.getElementsByTagNameNS(A, 'ext')[0];
        return { x: off ? +off.getAttribute('x') || 0 : 0, y: off ? +off.getAttribute('y') || 0 : 0, w: ext ? +ext.getAttribute('cx') || 0 : 0, h: ext ? +ext.getAttribute('cy') || 0 : 0 }; };
      for (const el of tree.children) {
        if (el.localName === 'sp') { const ps = [...el.getElementsByTagNameNS(A, 'p')].map(paraOf).filter(p => p.text); if (ps.length) { shapes.push(ps); blocks.push({ type: 'text', ps, y: yOf(el) }); } }
        else if (el.localName === 'pic') {
          images++;
          const nv = el.getElementsByTagNameNS(PNS, 'cNvPr')[0];
          const src = [nv && nv.getAttribute('descr'), nv && nv.getAttribute('title')].filter(Boolean).join(' | ');
          const pic = { src, ...geo(el) }; pics.push(pic); blocks.push({ type: 'image', pic, y: pic.y });
        }
        else if (el.localName === 'graphicFrame' && el.getElementsByTagNameNS(A, 'tbl')[0]) {
          const tbl = el.getElementsByTagNameNS(A, 'tbl')[0];
          const ws = [...tbl.getElementsByTagNameNS(A, 'gridCol')].map(g => +g.getAttribute('w') || 1);
          const rows = [...tbl.getElementsByTagNameNS(A, 'tr')].map(tr => [...tr.getElementsByTagNameNS(A, 'tc')].map(tc => [...tc.getElementsByTagNameNS(A, 'p')].map(paraOf).filter(p => p.text)));
          const t = { ws, rows }; tables.push(t); blocks.push({ type: 'table', t, y: yOf(el) });
        } else if (el.localName === 'grpSp') images++; // grouped drawings are not rebuilt
      }
      blocks.sort((a, b) => a.y - b.y);
      // notes
      let notes = '';
      const relPath = path.replace('slides/', 'slides/_rels/') + '.rels';
      if (z[relPath]) {
        const rd = xml(await z[relPath]()); const nr = [...rd.getElementsByTagName('Relationship')].find(x => /notesSlide$/.test(x.getAttribute('Type')));
        if (nr) { const np = 'ppt/' + nr.getAttribute('Target').replace('../', ''); if (z[np]) {
          const nd = xml(await z[np]());
          for (const sp of nd.getElementsByTagNameNS(PNS, 'sp')) { const ph = sp.getElementsByTagNameNS(PNS, 'ph')[0]; if (ph && ph.getAttribute('type') === 'sldNum') continue; if (ph && ph.getAttribute('type') === 'sldImg') continue;
            const t = [...sp.getElementsByTagNameNS(A, 'p')].map(p => paraOf(p).text).filter(Boolean).join('\n'); if (t) notes += (notes ? '\n' : '') + t; }
        } }
      }
      // teacher notes go in without the "Engagement:" tag
      notes = notes.split('\n').map(l => l.replace(/^\s*engagement\s*:\s*/i, '')).join('\n').trim();
      slides.push({ n: idx + 1, shapes, tables, images, pics, blocks, groups: images - pics.length, notes });
    }
    return slides;
  }

  /* ---------- 1b. picture IDs from the deck's comments ---------- */
  // The PowerPoint export has no comments, so a small read-only Google Apps Script returns, for every picture, the comments written on it.
  // A picture in the export is paired with the script's picture by position and size (EMU); it must pair with exactly one.
  async function fetchComments(url) {
    const r = await fetch(`${commentsApi()}?deck=${encodeURIComponent(url)}`, { credentials: 'omit' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j;
  }
  function applyComments(slides, apiData) {
    const near = (a, b) => Math.abs(a - b) <= 2000, isG = c => /^\s*graphics?\b/i.test(c);
    const rep = { used: 0, conflicts: [], stale: 0, removed: apiData.commentsOnRemovedSlides || 0, loose: [], unpaired: 0 };
    if ((apiData.slides || []).length !== slides.length) { rep.mismatch = true; return rep; }
    slides.forEach((s, i) => {
      const as = apiData.slides[i];
      for (const p of s.pics) {
        const m = as.pictures.filter(q => near(q.x, p.x) && near(q.y, p.y) && near(q.w, p.w) && near(q.h, p.h));
        if (m.length !== 1) { rep.unpaired++; continue; }
        if (imgSource(p.src)) continue; // the alt text already says where the picture comes from
        const good = m[0].comments.filter(c => imgSource(c));
        if (!good.length) continue;
        p.src = good[0]; rep.used++;
        if (new Set(good.map(c => (imgSource(c).id || imgSource(c).link))).size > 1) rep.conflicts.push(`slide ${s.n}`);
      }
      rep.stale += (as.staleTargets || []).filter(isG).length;
      (as.slideComments || []).filter(isG).forEach(c => rep.loose.push(`slide ${s.n}: “${c.slice(0, 50)}”`));
    });
    return rep;
  }

  /* ---------- 2. understand the deck ---------- */
  const kv = (lines, key) => { const l = lines.find(x => x.toLowerCase().startsWith(key + ':')); return l ? l.slice(key.length + 1).trim() : null; };
  // Where an image comes from: a Nagwa ID (placed directly) or a link (sent to Graphic). Same rules as the Questions tool.
  function imgSource(text) {
    const s = String(text || '');
    let m = s.match(/content\.nagwa\.com\/pictograms\/info\/(\d{12})/i) || s.match(/images\.nagwa\.com\/pictogram\/(\d{12})\.svg/i) || s.match(/pictogram(?:\s*id)?\s*[:=]\s*(\d{12})/i);
    if (m) return { kind: 'pictogram', id: m[1] };
    m = s.match(/content\.nagwa\.com\/images\/info\/(\d{12})/i) || s.match(/images\.nagwa\.com\/(\d{12})\.(?:jpg|jpeg|png)/i) || s.match(/(?:^|[^\w])image(?:\s*id)?\s*[:=]\s*(\d{12})/i);
    if (m) return { kind: 'image', id: m[1] };
    const link = (s.match(/https?:\/\/[^\s|"'<>]+/i) || [])[0];
    if (link) return { kind: 'link', link, note: s.replace(link, '').replace(/^\s*graphics?\s*/i, '').replace(/\s*\|\s*/g, ' ').trim() };
    m = s.match(/(?:^|\D)(\d{12})(?:\D|$)/);
    if (m) return { kind: 'auto', id: m[1] };
    return null;
  }
  const normTags = t => t.replace(/@(GRAPHIC_NOTE|ALTTEXT)\s*:\s*/g, '@$1 ');

  function plan(slides) {
    const out = { metasessionId: null, sections: [], items: [], warnings: [], skipped: [], noSource: [] };
    let sec = null;
    for (const s of slides) {
      const lines = s.shapes.flat().flatMap(p => p.text.split('\n')).map(x => x.trim()).filter(Boolean);
      const ms = kv(lines, 'metasession_id'); if (ms && !out.metasessionId) out.metasessionId = ms;
      const st = kv(lines, 'slide_title'), secId = kv(lines, 'section_id'), qid = kv(lines, 'question_id');
      if (secId) { sec = { sectionId: secId.replace(/\D/g, ''), title: kv(lines, 'section_title') || '', type: (kv(lines, 'section_type') || 'regular').toLowerCase() }; out.sections.push(sec); continue; }
      if (qid) {
        // multi-part question: one slide per part, ids BASE.1 … BASE.n (the base is one question)
        const mp = qid.match(/^(.+?)\.(\d{1,2})$/), base = mp ? mp[1] : qid, part = mp ? +mp[2] : null;
        const role = (kv(lines, 'question_role') || 'practice').toLowerCase();
        const typeIdx = lines.findIndex(x => /^type\s*:/i.test(x));
        const firstTag = lines.findIndex(x => /^@(STATEMENT|STEM|PART)\b/i.test(x));
        const hasText = typeIdx >= 0 || (part !== null && firstTag >= 0);
        const prev = part !== null ? out.items.find(x => x.kind === 'q' && x.base === base) : null;
        if (prev) { // a later part of a question already planned: add its text (or just its notes)
          if (s.notes) prev.notes = (prev.notes ? prev.notes + '\n' : '') + s.notes;
          prev.parts = (prev.parts || 1) + 1; prev.slides.push(s.n);
          if (hasText && prev.text) {
            const at = typeIdx >= 0 ? typeIdx : firstTag;
            const body = normTags(lines.slice(at).map(l => (/^@/.test(l) ? '\n' + l : l)).join('\n')).replace(/\n{3,}/g, '\n\n');
            prev.text += '\n\n@PART\n' + body.replace(/^\n+/, '');
            const nn = [...body.matchAll(/@GRAPHIC_NOTE\s*([\s\S]*?)(?=@[A-Z_]+|$)/g)].map(x => x[1].trim());
            prev.graphicNotes += nn.length; prev.idImages += nn.filter(n => { const k = imgSource(n); return k && k.kind !== 'link'; }).length; prev.toGraphic = prev.graphicNotes - prev.idImages;
          }
          continue;
        }
        if (!hasText && /^\d{12}$/.test(base)) {
          // existing question: the slide only has question_id and question_role (and maybe a picture); the question already lives in QMS
          out.items.push({ kind: 'q', n: s.n, base, slides: [s.n], id: base, tmp: null, role, text: '', notes: s.notes, sec, graphicNotes: 0, idImages: 0, toGraphic: 0, images: 0 });
          continue;
        }
        if (!hasText) { out.warnings.push(`Slide ${s.n}: new question ${qid} has no “type:” line (a new question needs its full text), skipped.`); continue; }
        // rebuild the question text with blank lines before each @TAG, as the Questions tool expects (part 1 of a multi-part question starts at its @STATEMENT)
        const at = firstTag >= 0 && (typeIdx < 0 || firstTag < typeIdx) ? firstTag : typeIdx;
        const body = normTags(lines.slice(at).map(l => (/^@/.test(l) ? '\n' + l : l)).join('\n')).replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '');
        const notes = [...body.matchAll(/@GRAPHIC_NOTE\s*([\s\S]*?)(?=@[A-Z_]+|$)/g)].map(x => x[1].trim());
        const withId = notes.filter(n => { const k = imgSource(n); return k && k.kind !== 'link'; }).length;
        const isId = part === null && /^\d{12}$/.test(qid);
        const q = { kind: 'q', n: s.n, base, slides: [s.n], id: isId ? qid : null, tmp: isId ? null : base, role, text: body, notes: s.notes, sec,
          graphicNotes: notes.length, idImages: withId, toGraphic: notes.length - withId, images: 0 };
        // a picture on a question slide is only a preview; the question's image comes from its @GRAPHIC_NOTE
        if (s.images && !notes.length && !q.id) { q.images = s.images; out.warnings.push(`Slide ${s.n}: new question ${qid} shows a picture but has no @GRAPHIC_NOTE, so its image would be lost.`); }
        out.items.push(q);
        continue;
      }
      if (st) {
        const t = st.toLowerCase();
        if (t === 'recap') { const strip = ps => ps.filter(p => !/^(slide_title|slide_id)\s*:/i.test(p.text));
          const shapes = s.shapes.map(strip).filter(ps => ps.length);
          const blocks = s.blocks.map(b => b.type === 'text' ? { ...b, ps: strip(b.ps) } : b).filter(b => b.type !== 'text' || b.ps.length);
          for (const b of blocks) if (b.type === 'image') { b.source = imgSource(b.pic.src); if (!b.source) out.noSource.push(s.n); }
          out.items.push({ kind: 's', n: s.n, recap: true, shapes, blocks, tables: s.tables, notes: s.notes, images: s.images, sec: null }); }
        else if (/^(table of contents|thank you!?)$/.test(t) || kv(lines, 'metasession_id')) out.skipped.push(`Slide ${s.n} (${st}): made by Export.`);
        else out.warnings.push(`Slide ${s.n}: unknown special slide “${st}”, skipped.`);
        continue;
      }
      if (lines.some(l => /^slide_id\s*:/i.test(l))) {
        const shapes = s.shapes.map(ps => ps.filter(p => !/^slide_id\s*:/i.test(p.text))).filter(ps => ps.length);
        if (!sec) { out.warnings.push(`Slide ${s.n}: explanation slide before any section, skipped.`); continue; }
        const blocks = s.blocks.map(b => b.type === 'text' ? { ...b, ps: b.ps.filter(p => !/^slide_id\s*:/i.test(p.text)) } : b).filter(b => b.type !== 'text' || b.ps.length);
        for (const b of blocks) if (b.type === 'image') { b.source = imgSource(b.pic.src); if (!b.source) out.noSource.push(s.n); }
        out.items.push({ kind: 's', n: s.n, recap: false, shapes, blocks, tables: s.tables, notes: s.notes, images: s.images, sec });
        if (s.groups) out.warnings.push(`Slide ${s.n}: has ${s.groups} grouped drawing(s) that the script cannot rebuild. Add them in the tool afterwards.`);
        continue;
      }
      out.skipped.push(`Slide ${s.n}: no slide_id / question_id, skipped.`);
    }
    return out;
  }

  /* ---------- 3. widget slide builder ---------- */
  // item.blocks are in slide order (top to bottom). imgs maps each image block to what was prepared for it:
  //   { kind: 'asset', src, filename, metadata }  or  { kind: 'placeholder', id, link, note, alt }
  function buildSlide(item, sectionTitle, meta, imgs = new Map()) {
    const widgets = []; let y = 8, z = 1; const tex = [];
    let blocks = (item.blocks || item.shapes.map(ps => ({ type: 'text', ps })).concat(item.tables.map(t => ({ type: 'table', t })))).slice();
    const W = (type, content, h) => { widgets.push({ id: uuid(), type, position: { x: 8, y, width: 84, height: h }, angle: 0, zIndex: z++, locked: false, visible: true, style: {}, content }); y += h + 4; };
    let html = '', txt = [];
    const flush = () => { if (html) { W('text', { kind: 'text', html }, 16); tex.push(txt.join('\n\n')); html = ''; txt = []; } };
    // first single-line text block followed by more content = a subtitle (the heading bar always shows the section title)
    const firstText = blocks.findIndex(b => b.type === 'text');
    if (!item.recap && firstText === 0 && blocks.length > 1 && blocks[0].ps.length === 1 && !blocks[0].ps[0].bullet) {
      const pre = new RegExp('^' + sectionTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*', 'i');
      const text = blocks[0].ps[0].text.replace(pre, '');
      html += `<p><strong>${esc(text)}</strong></p>`; txt.push(`\\textbf{${texEsc(text)}}`);
      blocks = blocks.slice(1);
    }
    for (const b of blocks) {
      if (b.type === 'text') {
        let list = null, h = '', x = '';
        const close = () => { if (list) { h += `</${list}>`; x += `\n\\end{${list === 'ul' ? 'itemize' : 'enumerate'}}`; list = null; } };
        for (const p of b.ps) {
          if (p.bullet) { if (list !== p.bullet) { close(); list = p.bullet; h += `<${list}>`; x += `\n\\begin{${list === 'ul' ? 'itemize' : 'enumerate'}}`; }
            h += `<li>${p.html}</li>`; x += `\n\\item${list === 'ul' ? '[\\bullet]' : ''} ${p.tex}`; }
          else { close(); h += `<p>${p.html}</p>`; x += `\n\n${p.tex}`; }
        }
        close(); html += h; txt.push(x.trim());
      } else if (b.type === 'table') {
        flush();
        const t = b.t; const tot = t.ws.reduce((a, c) => a + c, 0); const ws = t.ws.map(w => Math.round(w / tot * 10000)); ws[ws.length - 1] = 10000 - ws.slice(0, -1).reduce((a, c) => a + c, 0);
        const cg = ws.map(w => `<col style="width: ${(w / 100).toFixed(4)}%">`).join('');
        const cell = ps => ps.map(p => p.html).join('<br>') || '<br>';
        const rowsH = t.rows.map((r, i) => '<tr>' + r.map(c => `<td style="vertical-align: middle" data-cell-id="tc_${uuid()}">${i === 0 ? `<strong>${cell(c)}</strong>` : cell(c)}</td>`).join('') + '</tr>').join('');
        W('table', { kind: 'table', html: `<table data-source-col-order="tex"><colgroup>${cg}</colgroup><tbody>${rowsH}</tbody></table>` }, 40);
        const n = ws.length, base = `(\\linewidth-(${2 * n}\\tabcolsep+${n + 1}\\arrayrulewidth))`;
        const spec = ws.slice(0, -1).map(w => `>{\\raggedright\\arraybackslash}m{\\dimexpr${base}*${w}/10000\\relax}`);
        spec.push(`>{\\raggedright\\arraybackslash}m{\\dimexpr\\linewidth-(${2 * n}\\tabcolsep+${n + 1}\\arrayrulewidth)${ws.slice(0, -1).map(w => `-\\dimexpr${base}*${w}/10000\\relax`).join('')}\\relax}`);
        const rowsT = t.rows.map((r, i) => r.map(c => { const v = c.map(p => p.tex).join(' \\newline ') || '\\strut'; return i === 0 && c.length ? `\\textbf{${v}}` : v; }).join(' & ') + ' \\\\\n\\hline').join('\n');
        tex.push(`\\vspace*{10pt}\n\n\\par\\vskip0pt\n{\\renewcommand{\\arraystretch}{1.2}\n\\begin{tabular}{|${spec.join('|')}|}\n\\hline\n${rowsT}\n\\end{tabular}}`);
      } else if (b.type === 'image') {
        flush();
        const im = imgs.get(b);
        if (!im) continue;
        const base = { widthUnit: '%', alignment: 'center', wrap: 'none', caption: '', angle: 0, placement: 'h', lockAspect: true };
        if (im.kind === 'asset') {
          W('image', { kind: 'image', src: im.src, alt: im.metadata.altText || '', metadata: { ...base, widthValue: 60, altText: im.metadata.altText || '', ...im.metadata } }, 40);
          tex.push(`\\begin{center}\n  \\includegraphics[width=0.600\\linewidth]{${im.filename}}\n\\end{center}`);
        } else {
          W('image', { kind: 'image', src: '', alt: im.alt || '', metadata: { ...base, widthValue: 40, altText: im.alt || '', userAltText: im.alt || '', sourceType: 'image_placeholder', sourceId: im.id, placeholderId: im.id, sourceLink: im.link, graphicNote: im.note, placeholderStatus: 'pending', assetResolved: false } }, 30);
          tex.push(`\\begin{center}\n  \\fbox{\\parbox{0.400\\linewidth}{\\centering\\includegraphics[width=0.55\\linewidth]{nagwalogo.png}}}\n\\end{center}`);
        }
      }
    }
    flush();
    const heading = item.recap ? 'Recap' : sectionTitle;
    const body = tex.join('\n\n');
    const doc = `\\documentclass[Session_Slide, nagwalang = ${meta.language || 'en'}, numerals = european, directions = ltr, nagwagrade = high]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${meta.id}}\n    \\sessioncountry{${meta.country || 'eg'}}\n    \\subject{${texEsc(meta.subject || '')}}\n    \\languageofinstruction{${meta.language || 'en'}}\n    \\grade{${meta.grade || ''}}\n    \\term{${meta.term || ''}}\n    \\sessiontitle{${texEsc(meta.title || '')}}\n    \\slidestandalone{${texEsc(heading)}}{\n\n${body}\n\n    }\n\\end{document}`;
    return { widgetCanvas: { version: 1, canvasAspect: '16:9', widgets, exportMode: 'flow', layoutKind: 'column' }, tex: doc, slideTitle: heading, slideType: 'instructional', sectionId: item.recap ? null : item.sec.sectionId, inRecapZone: !!item.recap };
  }

  /* ---------- 3b. images ---------- */
  const placeholderId = () => { const u = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : r & 3 | 8).toString(16); })); return 'imgq_' + u; };
  // Look an ID up in Nagwa's library. 'auto' tries image first, then pictogram.
  async function resolveAsset(src) {
    const kinds = src.kind === 'auto' ? ['image', 'pictogram'] : [src.kind];
    for (const k of kinds) {
      const r = await api('/content-assets/resolve', { sourceType: k, sourceId: src.id }).catch(() => null);
      if (r && r.ok && r.asset) return { kind: k, asset: r.asset };
    }
    return null;
  }
  // Prepare every image block of a slide: copy library images into the slide, make placeholders for links.
  async function prepareImages(item, sid, slideId) {
    const imgs = new Map(); let placeholders = 0;
    for (const b of (item.blocks || []).filter(x => x.type === 'image')) {
      const src = b.source;
      if (src && src.kind !== 'link') {
        const res = b.resolved || await resolveAsset(src);
        if (!res) throw new Error(`Slide ${item.n}: ${src.kind === 'auto' ? 'ID' : src.kind + ' ID'} ${src.id} was not found in Nagwa's library.`);
        const add = await api('/new-session/slides/assets/add-from-content', { sessionId: sid, slideId, sourceType: res.kind, sourceId: src.id, resolvedContentHash: res.asset.contentHash, altText: '' });
        imgs.set(b, { kind: 'asset', src: add.src, filename: add.filename, metadata: add.metadata || {} });
      } else if (src && src.kind === 'link') {
        imgs.set(b, { kind: 'placeholder', id: placeholderId(), link: src.link, note: src.note || `Image from slide ${item.n} of the deck`, alt: '' });
        placeholders++;
      }
    }
    return { imgs, placeholders };
  }
  async function sendToGraphic(sid) {
    const sess = await getSession(sid);
    const r = await fetch(SAT + '/new-session/images/send-to-graphic', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: sid, expectedRevision: sess.revision, idempotencyKey: 'd2m-graphic-' + uuid(), stream: true }) });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error('Send to Graphic: ' + (j.error || (j.detail && (j.detail.error || j.detail)) || r.status)); }
    if (!/ndjson|jsonl/.test(ct)) return r.json();
    const text = await r.text(); let result = null;
    for (const line of text.split('\n')) { if (!line.trim()) continue; let o; try { o = JSON.parse(line); } catch (e) { continue; }
      if (o.type === 'error') throw new Error('Send to Graphic: ' + (o.error || 'failed'));
      if (o.type === 'result') result = o.result || {}; }
    if (!result) throw new Error('Send to Graphic did not return a result.');
    return result;
  }

  /* ---------- 4. Questions Authoring Tool in a hidden frame ---------- */
  async function qatFrame() {
    const f = document.createElement('iframe'); f.src = '/questions-authoring-tool/'; f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:900px;';
    document.body.appendChild(f); await new Promise(r => f.onload = r);
    const w = f.contentWindow, d = () => f.contentDocument;
    for (let i = 0; i < 40 && !d().getElementById('questionInput-editor'); i++) await sleep(250);
    await sleep(800); const no = d().getElementById('restore-no-btn'); if (no && no.offsetParent) no.click();
    return { f, w, d };
  }
  const dismissRestore = async d => { const no = d.getElementById('restore-no-btn'); if (no && no.offsetParent) { no.click(); await sleep(400); return true; } return false; };
  async function qatPrepare(fr, sectionId, text) {
    const d = fr.d(); await dismissRestore(d);
    const ed = d.getElementById('questionInput-editor'); ed.focus(); d.execCommand('selectAll');
    const dt0 = new DataTransfer(); dt0.setData('text/plain', ' '); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt0, bubbles: true, cancelable: true }));
    await sleep(300); await dismissRestore(d);
    const inp = d.getElementById('mainSectionIdInput');
    inp.value = sectionId; inp.dispatchEvent(new Event('input', { bubbles: true }));
    d.getElementById('fetchSectionBtn').click();
    const metaBox = () => (d.getElementById('sectionMetadataDisplay') || {}).innerText || '';
    for (let i = 0; i < 40 && !/\S/.test(metaBox()); i++) await sleep(250);
    await sleep(500);
    if (await dismissRestore(d)) { inp.value = sectionId; inp.dispatchEvent(new Event('input', { bubbles: true })); d.getElementById('fetchSectionBtn').click(); await sleep(2500); }
    if (!/\S/.test(metaBox())) throw new Error(`The Questions tool could not load section ${sectionId}.`);
    // English questions are written left to right (the editor starts in RTL)
    const setLtr = () => { const b = d.querySelector('button[data-action="ltr"]'); if (b) b.click(); ed.style.direction = 'ltr'; ed.style.textAlign = 'left'; };
    setLtr();
    ed.focus(); d.execCommand('selectAll');
    const dt = new DataTransfer(); dt.setData('text/plain', text); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    await sleep(500); setLtr();
    if (getComputedStyle(ed).direction !== 'ltr') throw new Error('The Questions tool editor would not switch to left-to-right.');
    d.getElementById('smart-analyze-btn').click(); await sleep(2500);
    const chips = [...d.querySelectorAll('.preview-summary-chip')].map(c => c.innerText.trim());
    const cards = d.querySelectorAll('.question-card-head').length;
    const errors = +((chips.find(c => /error|خطأ|أخطاء/.test(c)) || '0').match(/\d+/) || [0])[0];
    return { cards, errors, chips };
  }
  // Tick "Existing assets (ID)" for questions whose @GRAPHIC_NOTE has a Pictogram/Image ID, so the tool fetches the image and skips Graphic.
  async function qatResolveIds(fr, list) {
    const d = fr.d(); const failed = [];
    const boxes = () => [...d.querySelectorAll('.resolve-assets-checkbox')];
    for (const [i, q] of list.entries()) {
      if (!q.idImages) continue;
      const cb = boxes()[i]; if (!cb) { failed.push(q); continue; }
      if (!cb.checked) cb.click();
      let ok = false;
      for (let k = 0; k < 50; k++) { await sleep(400); const c = boxes()[i]; if (!c || !c.checked) break; if (k > 4 && !/Fetching images by ID|جاري جلب الصور/.test(d.body.innerText)) { ok = true; break; } }
      const c = boxes()[i]; if (!ok || !c || !c.checked) failed.push(q);
    }
    return failed;
  }
  async function qatCreateJson(fr) {
    const d = fr.d(); await dismissRestore(d); d.getElementById('convert-json-btn').click();
    let ids = [];
    for (let i = 0; i < 40; i++) { await sleep(400); if (await dismissRestore(d)) d.getElementById('convert-json-btn').click(); const m = d.getElementById('jsonOutputModal'); const t = m ? m.innerText : ''; ids = [...t.matchAll(/"question_id"\s*:\s*"(\d{12})"/g)].map(x => x[1]); if (ids.length) break; }
    const c = d.getElementById('json-modal-close-btn'); if (c) c.click();
    return [...new Set(ids)];
  }
  async function qatSend(fr) {
    const w = fr.w, d = fr.d(); let jobId = null; const orig = w.fetch;
    w.fetch = async function (u, o) { const r = await orig.apply(this, arguments); try { if (String(u).endsWith('/qms-jobs') && o && o.method === 'POST') { const j = await r.clone().json(); jobId = j.job_id || jobId; } } catch (e) {} return r; };
    d.getElementById('sendToQmsBtn').click();
    for (let i = 0; i < 60 && !jobId; i++) await sleep(500);
    w.fetch = orig;
    if (!jobId) throw new Error('Send to QMS did not start. Open the Questions tool to see why.');
    let job;
    for (let i = 0; i < 120; i++) { await sleep(2500); const j = await api(`/qms-jobs/${jobId}`, undefined, QAT); job = j.job; if (!j.pending && job && /completed|failed/.test(job.job_status)) break; }
    return { jobId, job };
  }

  /* ---------- main flow ---------- */
  $('d2m-read').onclick = () => run().catch(e => { log(esc(e.message), 'err'); console.error(e); });
  async function run() {
    logEl.innerHTML = ''; $('d2m-actions').innerHTML = '';
    const dry = $('d2m-dry').checked, url = $('d2m-url').value.trim();
    // both tools have their own sign-in; check before doing anything
    const signedIn = async (path) => (await fetch(path, { credentials: 'include' })).status !== 401;
    const satOk = await signedIn(`${SAT}/auth/session`), qatOk = await signedIn(`${QAT}/session-tags`);
    if (!satOk || !qatOk) {
      const which = [!satOk && '<a target="_blank" href="/session-authoring-tool/">Session Authoring Tool</a>', !qatOk && '<a target="_blank" href="/questions-authoring-tool/">Questions Authoring Tool</a>'].filter(Boolean).join(' and ');
      log(`You're not signed in to the ${which}. Open it, sign in with your Nagwa account, then press Read deck again.`, 'err');
      return;
    }
    log('Reading the deck…');
    const slides = await readDeck(url);
    // picture IDs: from alt text, else from the comment written on that picture
    if (slides.some(s => s.pics.length)) {
      try {
        const rep = applyComments(slides, await fetchComments(url));
        if (rep.mismatch) log('The comments service saw a different number of slides than the PowerPoint export, so comments were not used. Read the deck again in a minute.', 'warn');
        else {
          log(`Picture IDs from comments: ${rep.used} picture(s).` + (rep.unpaired ? ` ${rep.unpaired} picture(s) could not be matched to their comments.` : ''), rep.used ? 'ok' : undefined);
          if (rep.conflicts.length) log(`More than one different ID is written on pictures in ${rep.conflicts.join(', ')}. The first one was used; check them.`, 'warn');
          if (rep.stale || rep.removed) log(`Ignored ${rep.stale} “Graphics” comment(s) on pictures that were deleted or replaced, and ${rep.removed} comment(s) on slides no longer in the deck.`);
          if (rep.loose.length) log(`“Graphics” comment(s) on a slide but not on a picture, ignored: ${esc(rep.loose.slice(0, 5).join('; '))}${rep.loose.length > 5 ? '…' : ''}. Put the comment on the picture itself.`, 'warn');
        }
      } catch (e) { log(`Could not read the deck's comments (${esc(e.message)}). Pictures without an ID or link in their alt text will be missing.`, 'warn'); }
    }
    const pl = plan(slides);
    const sid = pl.metasessionId;
    if (!/^\d{12}$/.test(sid || '')) throw new Error('No 12-digit metasession_id found on the title slide.');
    const admin = (await api(`/session-metadata?session_id=${sid}`)).adminMetadata || {};
    const meta = { id: sid, country: admin.country, subject: admin.subject, language: admin.language, grade: admin.grade, term: admin.term, title: admin.metasession_title };
    if (admin.language && admin.language !== 'en') pl.warnings.push(`Session language is “${admin.language}”. This version is built and tested for English sessions.`);
    const qs = pl.items.filter(i => i.kind === 'q'), sl = pl.items.filter(i => i.kind === 's');
    const newQs = qs.filter(q => !q.id), oldQs = qs.filter(q => q.id);
    log(`${esc(admin.metasession_title || sid)} (${sid}) · ${esc(admin.subject || '')} · Grade ${esc(admin.grade || '')} · Term ${esc(admin.term || '')}`, 'h');
    log(`Sections: ${pl.sections.map(s => `${s.sectionId} “${esc(s.title)}” (${s.type})`).join(', ') || 'none'}`);
    log(`${slides.length} slides → ${sl.length} explanation slide(s) to build, ${qs.length} question(s): ${newQs.length} new, ${oldQs.length} existing. Teacher notes on ${pl.items.filter(i => i.notes).length} item(s).`);
    pl.skipped.forEach(s => log(esc(s)));
    pl.warnings.forEach(w => log(esc(w), 'warn'));
    if (!pl.sections.length) throw new Error('No section slide (section_id:) found.');

    // existing questions: where do they live?
    log('Checking existing questions in QMS…');
    const classIds = new Set(pl.sections.map(s => s.sectionId)); const temp = new Map(); const blocked = [];
    const secInfo = {};
    for (const s of pl.sections) { try { secInfo[s.sectionId] = (await api(`/fetch-section/${s.sectionId}`, undefined, QAT)).data; } catch (e) { throw new Error(`Section ${s.sectionId} could not be read from QMS (${e.message}).`); } }
    for (const q of oldQs) {
      if ((secInfo[q.sec.sectionId].question_ids || []).includes(q.id)) { q.source = q.sec.sectionId; continue; }
      const pq = await api(`/fetch-parent-question/${q.id}`, undefined, QAT).catch(() => null);
      if (!pq || !pq.section_id) { blocked.push(`${q.id} (slide ${q.n}): not found in QMS.`); q.blocked = true; continue; }
      if (pq.subject_id && secInfo[q.sec.sectionId].subject_id && pq.subject_id !== secInfo[q.sec.sectionId].subject_id) { blocked.push(`${q.id} (slide ${q.n}): it is a ${pq.subject} Grade ${pq.grade} question, so the session will refuse it.`); q.blocked = true; continue; }
      q.source = pq.section_id; if (!classIds.has(pq.section_id)) temp.set(pq.section_id, true);
    }
    if (temp.size) log(`${temp.size} other section(s) will be added as Temp (question sources): ${[...temp.keys()].join(', ')}`);
    blocked.forEach(b => log(esc(b), 'err'));
    if (blocked.length) log('Fix those questions in the deck (or re-create them in this section) and read the deck again. The script will not skip them silently.', 'err');
    if (newQs.some(q => q.images)) log('Add a @GRAPHIC_NOTE (Pictogram ID, Image ID or link) to the new questions above, then read the deck again.', 'err');

    // images: every slide image needs an ID or a link (from its alt text, or from the comment written on it)
    const slideImgs = sl.flatMap(s => (s.blocks || []).filter(b => b.type === 'image').map(b => ({ s, b })));
    if (slideImgs.length || qs.some(q => q.graphicNotes)) {
      log('Checking images…');
      const missing = [];
      for (const { s, b } of slideImgs) if (b.source && b.source.kind !== 'link') { b.resolved = await resolveAsset(b.source); if (!b.resolved) missing.push(`slide ${s.n} (${b.source.id})`); }
      const byKind = k => slideImgs.filter(x => x.b.source && (k === 'link' ? x.b.source.kind === 'link' : x.b.source.kind !== 'link')).length;
      log(`Slide images: ${byKind('id')} from Nagwa's library, ${byKind('link')} for Graphic (link), ${pl.noSource.length} with no source. New questions with images: ${newQs.filter(q => q.idImages).length} by ID, ${newQs.filter(q => q.toGraphic).length} for Graphic.`);
      if (missing.length) { log(`These IDs were not found in Nagwa's library: ${missing.join(', ')}.`, 'err'); blocked.push('missing image IDs'); }
      if (pl.noSource.length) {
        log(`These slides have a picture with no ID or link, neither in its alt text nor in a comment on that picture: ${[...new Set(pl.noSource)].join(', ')}. Write “Graphics: <ID or link>” as a comment on each picture, then read the deck again.`, 'err');
        blocked.push('images without a source');
      }
    }
    if (dry) {
      if (newQs.length) {
        log(`Dry run: checking the ${newQs.length} new question(s) with the Questions tool's Preview (no IDs reserved, nothing sent)…`, 'h');
        const fr = await qatFrame();
        try {
          const bySec = new Map(); newQs.forEach(q => { const k = q.sec.sectionId; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(q); });
          for (const [secId, list] of bySec) { const pv = await qatPrepare(fr, secId, list.map(q => q.text).join('\n---\n'));
            log(`Section ${secId}: Preview found ${pv.cards} of ${list.length} question(s), ${pv.errors} with errors.`, pv.cards === list.length && !pv.errors ? 'ok' : 'err');
            const bad = await qatResolveIds(fr, list);
            if (list.some(q => q.idImages)) log(bad.length ? `Images by ID could not be fetched for: ${bad.map(q => q.tmp).join(', ')}.` : `Images by ID fetched for ${list.filter(q => q.idImages).length} question(s).`, bad.length ? 'err' : 'ok'); }
        } finally { fr.f.remove(); }
      }
      log('Dry run: building one slide preview to check the layout…', 'h');
      const s0 = sl.find(s => s.tables.length) || sl[0];
      if (s0) {
        // the server only compiles a slide whose section is already in the session; a dry run must not add it
        const cur = await getSession(sid).catch(() => null);
        const inSession = cur && (cur.sections || []).some(x => s0.sec && x.sectionId === s0.sec.sectionId);
        if (!inSession) log('Slide preview skipped: this session doesn\'t have its sections yet, and a dry run doesn\'t add them. The real run adds the sections first, then builds and previews every slide.', 'warn');
        else {
          try {
            const ew = await api('/new-session/slide-widget/ensure-workspace', { sessionId: sid, slideId: null });
            const p = buildSlide(s0, s0.sec ? s0.sec.title || secInfo[s0.sec.sectionId].section_title : '', meta);
            const c = await api('/new-session/slide-widget/compile', { sessionId: sid, slideId: ew.slideId, sourceSlideId: null, sourceSessionId: null, ...p, assets: [], previewOnly: true, editorKind: 'widget' });
            log(`Preview of slide ${s0.n}: <a target="_blank" href="${SAT}/asset?path=${encodeURIComponent(c.previewPngPath)}">open</a>`, 'ok');
          } catch (e) { log(`Slide preview could not be built (${esc(e.message)}). This doesn't block the real run.`, 'warn'); }
        }
      }
      log('Dry run finished. Nothing was sent, published or added.', 'ok'); window.__d2m = { pl, meta }; return;
    }
    if (blocked.length || newQs.some(q => q.images)) return;
    const pendingGraphics = new Set();

    // workspace must be empty
    await api('/new-session/open', { sessionId: sid, metadata: {} });
    let sess = await getSession(sid);
    if ((sess.items || []).length) throw new Error(`Session ${sid} already has ${sess.items.length} item(s). This version only builds into an empty session. Use Clear Draft in the tool first, or pick another session.`);

    // new questions → QMS
    const idMap = [];
    if (newQs.length) {
      const bySec = new Map(); newQs.forEach(q => { const k = q.sec.sectionId; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(q); });
      const fr = await qatFrame();
      try {
        for (const [secId, list] of bySec) {
          log(`Preparing ${list.length} new question(s) for section ${secId}…`, 'h');
          const text = list.map(q => q.text).join('\n---\n');
          const pv = await qatPrepare(fr, secId, text);
          if (pv.cards !== list.length || pv.errors) throw new Error(`The Questions tool previewed ${pv.cards} of ${list.length} question(s) with ${pv.errors} error(s). Open the Questions tool, paste them in to see the problem.`);
          const badImg = await qatResolveIds(fr, list);
          if (badImg.length) throw new Error(`The Questions tool could not fetch the image by ID for: ${badImg.map(q => q.tmp).join(', ')}. Check the IDs in their @GRAPHIC_NOTE.`);
          if (list.some(q => q.toGraphic)) log(`${list.filter(q => q.toGraphic).length} of these question(s) have an image link, so they go to Graphic and will wait in QMS as Pending Graphics.`, 'warn');
          const ids = await qatCreateJson(fr);
          if (ids.length !== list.length) throw new Error(`Create JSON returned ${ids.length} ID(s) for ${list.length} question(s).`);
          list.forEach((q, i) => { q.id = ids[i]; q.source = secId; idMap.push([q.tmp, ids[i], q.n]); });
          log(list.map((q, i) => `${esc(q.tmp)} → <b>${ids[i]}</b>`).join(' · '));
          if (!await ask(`Send ${list.length} question(s) to QMS`)) { log('Stopped before Send to QMS. Nothing was sent.', 'warn'); return; }
          const { jobId, job } = await qatSend(fr);
          const st = (job.job_status_payload || job.file_status_payload || {}).questions || [];
          const bad = st.filter(x => x.status !== 'passed' && x.status !== 'pending_graphics');
          if (bad.length) throw new Error(`QMS job ${jobId}: ${bad.length} question(s) did not pass: ${bad.map(b => b.id + ' ' + (b.status) + (b.error ? ' (' + b.error + ')' : '')).join('; ')}`);
          st.filter(x => x.status === 'pending_graphics').forEach(x => pendingGraphics.add(x.id));
          log(`QMS job ${jobId}: ${st.filter(x => x.status === 'passed').length} passed` + (pendingGraphics.size ? `, ${st.filter(x => x.status === 'pending_graphics').length} waiting for Graphic (they can be published once Graphic finishes).` : '.'), 'ok');
          const open = btn('Open the QMS job', () => window.open(`https://qms.nagwa.com/questions/${jobId}`, '_blank'));
          log('Publish now: open the QMS job, click the Deck → MT bookmark there (it ticks every question), press Publish, then come back and press Continue.');
          if (!await ask('I published them — Continue', [open])) { log('Stopped before building the session. The questions are in QMS, unpublished.', 'warn'); return; }
        }
      } finally { fr.f.remove(); }
      const csv = 'deck_placeholder,qms_id,slide\n' + idMap.map(r => r.join(',')).join('\n');
      log(`New IDs: <a download="${sid}_new_question_ids.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}">download the ID map</a> to update the deck.`, 'ok');
    }

    // sections
    log('Building the session…', 'h');
    sess = await getSession(sid);
    const have = new Set((sess.sections || []).map(s => s.sectionId));
    for (const s of pl.sections) { if (!have.has(s.sectionId)) { sess = await getSession(sid); await api('/new-session/sections/add-from-qms', { sessionId: sid, sectionId: s.sectionId, expectedRevision: sess.revision, ...(s.type && s.type !== 'regular' ? { sectionType: s.type } : {}) }); have.add(s.sectionId); }
      else { sess = await getSession(sid); await api('/new-session/sections/refresh-from-qms', { sessionId: sid, sectionId: s.sectionId, expectedRevision: sess.revision, apply: true }); } }
    for (const t of temp.keys()) if (!have.has(t)) { sess = await getSession(sid); await api('/new-session/sections/add-from-qms', { sessionId: sid, sectionId: t, expectedRevision: sess.revision, sectionType: 'temp' }); have.add(t); }
    log(`Sections ready (${have.size}).`, 'ok');

    // slides
    sess = await getSession(sid);
    const titles = Object.fromEntries((sess.sections || []).map(s => [s.sectionId, s.title]));
    let placeholders = 0;
    for (const [i, s] of sl.entries()) {
      const line = log(`Slide ${s.n} (${i + 1}/${sl.length}): compiling…`);
      const ew = await api('/new-session/slide-widget/ensure-workspace', { sessionId: sid, slideId: null });
      const { imgs, placeholders: ph } = await prepareImages(s, sid, ew.slideId); placeholders += ph;
      const p = buildSlide(s, s.sec ? titles[s.sec.sectionId] || s.sec.title : '', meta, imgs);
      await api('/new-session/slide-widget/compile', { sessionId: sid, slideId: ew.slideId, sourceSlideId: null, sourceSessionId: null, ...p, assets: [], previewOnly: false, editorKind: 'widget' });
      await api('/new-session/slide-widget/save', { sessionId: sid, slideId: ew.slideId, sourceSlideId: null, sourceSessionId: null, ...p, assets: [], addToSession: true, editorKind: 'widget' });
      s.slideId = ew.slideId; line.innerHTML = `Slide ${s.n} (${i + 1}/${sl.length}): added as ${ew.slideId} · <a target="_blank" href="${SAT}/asset?path=${encodeURIComponent(`data/new_sessions/${sid}/slides/${ew.slideId}/${ew.slideId}_preview.png`)}">preview</a>`;
    }

    // questions, in deck order, anchored after the item before them
    const useQs = qs.filter(q => !q.blocked);
    let prev = null, run = null; const runs = [];
    for (const it of pl.items) {
      if (it.kind === 's') { prev = it.recap ? null : { kind: 'slide', slideId: it.slideId, sec: it.sec && it.sec.sectionId }; run = null; continue; }
      if (it.blocked) continue;
      const anchor = prev && prev.sec === it.sec.sectionId ? (prev.kind === 'slide' ? { kind: 'after', after: { kind: 'slide', slideId: prev.slideId } } : { kind: 'after', after: { kind: 'question', questionId: prev.questionId, role: prev.role } }) : { kind: 'start' };
      if (!run || run.sec !== it.sec.sectionId) { run = { sec: it.sec.sectionId, anchor, qs: [] }; runs.push(run); }
      run.qs.push(it); prev = { kind: 'q', questionId: it.id, role: it.role, sec: it.sec.sectionId };
    }
    for (const r of runs) {
      sess = await getSession(sid);
      const body = { sessionId: sid, expectedRevision: sess.revision, operation: 'add_ordered', questions: r.qs.map((q, i) => ({ questionId: q.id, sectionId: r.sec, sourceSectionId: q.source || r.sec, role: q.role, sourceOrder: i })), insertBoundaryBySection: { [r.sec]: r.anchor } };
      let res;
      try { res = await api('/new-session/questions/add-batch', body); }
      catch (e) {
        if (!r.qs.some(q => pendingGraphics.has(q.id))) throw e;
        const keep = r.qs.filter(q => !pendingGraphics.has(q.id)); r.qs.filter(q => pendingGraphics.has(q.id)).forEach(q => { q.later = true; });
        log(`The session wouldn't take questions that are still waiting for Graphic (${r.qs.filter(q => q.later).map(q => q.id).join(', ')}). Add them after Graphic finishes.`, 'warn');
        if (!keep.length) continue;
        sess = await getSession(sid);
        res = await api('/new-session/questions/add-batch', { ...body, expectedRevision: sess.revision, questions: keep.map((q, i) => ({ questionId: q.id, sectionId: r.sec, sourceSectionId: q.source || r.sec, role: q.role, sourceOrder: i })) });
        r.qs = keep;
      }
      if ((res.addedCount || 0) !== r.qs.length) throw new Error(`Only ${res.addedCount} of ${r.qs.length} question(s) were added (${r.qs.map(q => q.id).join(', ')}).`);
    }
    log(`${useQs.length} question(s) placed.`, 'ok');

    // exact order + teacher notes in one save
    sess = await getSession(sid);
    const key = x => x.kind === 'slide' ? 's:' + x.slideId : 'q:' + x.questionId;
    const want = pl.items.filter(i => !i.blocked && !i.later).map(i => i.kind === 's' ? 's:' + i.slideId : 'q:' + i.id);
    const byKey = new Map(sess.items.map(x => [key(x), x]));
    const ordered = want.map(k => byKey.get(k)).filter(Boolean); const rest = sess.items.filter(x => !want.includes(key(x)));
    const recapIdx = ordered.findIndex(x => x.inRecapZone); // keep recap items after class items
    sess.items = recapIdx >= 0 ? [...ordered.filter(x => !x.inRecapZone), ...rest, ...ordered.filter(x => x.inRecapZone)] : [...ordered, ...rest];
    const notes = {};
    for (const it of pl.items) if (it.notes && !it.blocked) {
      if (it.kind === 's' && sess.slideRefs[it.slideId]) { sess.slideRefs[it.slideId].teacherNote = it.notes; notes[it.slideId] = it.notes; }
      if (it.kind === 'q') { const ref = Object.values(sess.slideRefs || {}).find(r => r.questionId === it.id || String(r.questionId || '').startsWith(it.id)); if (ref) ref.teacherNote = it.notes; notes[it.id] = it.notes; }
    }
    await api('/new-session/save', { sessionId: sid, session: sess });
    sess = await getSession(sid);
    const got = sess.items.map(key).filter(k => want.includes(k));
    const okOrder = got.join() === want.filter(k => got.includes(k)).join() && got.length === want.length;
    log(okOrder ? `Order matches the deck (${got.length} items). Teacher notes saved: ${Object.keys(notes).length}.` : `Order check failed: ${got.length}/${want.length} items in place. Check the session in the tool before exporting.`, okOrder ? 'ok' : 'err');

    // Graphic
    if (placeholders) {
      log(`${placeholders} Image Placeholder(s) were made from image links.`, 'h');
      if (!await ask(`Send the session to Graphic`)) { log('Stopped before Send to Graphic. Use “Graphic” in the tool when you are ready.', 'warn'); return; }
      const g = await sendToGraphic(sid);
      log(`Sent to Graphic. ${esc(g.message || JSON.stringify(g).slice(0, 200))}`, 'ok');
    }
    const later = pl.items.filter(i => i.later).length;
    if (placeholders || pendingGraphics.size) {
      log('Stopped before Export because some images are waiting for Graphic.', 'h');
      log(`When Graphic is done: ${pendingGraphics.size ? `publish the ${pendingGraphics.size} waiting question(s) in QMS` + (later ? ` and add ${later} of them to the session (they weren't accepted yet)` : '') + ', ' : ''}${placeholders ? 'press “Graphic → Fetch images” in the Session tool, ' : ''}then Export from the tool.`);
      window.__d2m = { pl, meta, idMap }; return;
    }

    // export
    const rd = await api(`/new-session/export-readiness?session_id=${sid}`);
    const ux = rd.uxSummary || {};
    log(`Ready to export: ${ux.compileSlides || 0} slide(s) to compile, ${ux.questionsReferenced || 0} question(s), ${(rd.blockers || []).length} blocker(s).`, 'h');
    (rd.blockers || []).forEach(b => log(esc(b.message || JSON.stringify(b)), 'err'));
    (rd.validationWarnings || []).forEach(w => log(esc(w.message || JSON.stringify(w)), 'warn'));
    if ((rd.blockers || []).length) { log('Fix the blockers in the tool, then export there.', 'err'); return; }
    if (!await ask('Export and publish the MT package')) { log('Stopped before Export. The session is built; you can export it from the tool.', 'warn'); return; }
    const ex = await api('/new-session/export', { sessionId: sid, idempotencyKey: `d2m-${sid}-${Date.now()}`, teacherNotes: notes });
    const line = log('Exporting…');
    let st;
    for (let i = 0; i < 360; i++) { await sleep(5000); st = await api(`/session/finalize-status?jobId=${ex.jobId}&operationId=${ex.operationId}`); line.textContent = `Exporting… ${st.phase || st.state} ${st.completed || 0}/${st.total || 0}`; if (st.done) break; }
    if (!st || st.state !== 'completed') throw new Error(`Export ended as “${st && st.state}”${st && st.errorCode ? ' (' + st.errorCode + ')' : ''}. Open Export in the tool for details.`);
    line.textContent = 'Export finished and published.';
    log(`<a href="${SAT}/session/download-mt?sessionId=${sid}&t=${Date.now()}" download="${sid}_mt.zip">Download MT package</a> · <a href="${SAT}/session/download-pdf?sessionId=${sid}&t=${Date.now()}" download>Download PDF</a>`, 'ok');
    window.__d2m = { pl, meta, idMap };
  }
})();
