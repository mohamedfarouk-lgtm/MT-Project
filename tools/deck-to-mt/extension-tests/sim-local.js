// The small simulated Session tool, Questions tool, 12-digit service and helper for the tests of “Build on this PC”:
// one page (test-local-run.js), or a Batch page with its deck frames (test-build-local.js).
const fs = require('fs'), path = require('path');
module.exports = ext => {
const { JSDOM, requestInterceptor } = require(path.join(__dirname, '../mmt/node_modules/jsdom')), JSZip = require(path.join(__dirname, '../mmt/node_modules/jszip')), { PDFDocument, PDFName, PDFString } = require(path.join(__dirname, '../mmt/node_modules/pdf-lib'));
const FILES = ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'layout-parts.js', 'question-parts.js', 'local-build.js', 'package-build.js', 'tutors-pdf.js', 'engine.js'].filter(f => fs.existsSync(path.join(ext, f))).map(f => fs.readFileSync(path.join(ext, f), 'utf8'));
const SID = '111122223333', A = '444455556666', B = '555566667777', URL1 = 'https://docs.google.com/presentation/d/1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx/edit';
const TOOL = 'https://content-tools.nagwa.com/session-authoring-tool/', BLANK = '<!DOCTYPE html><html><head></head><body></body></html>';
const textHash = t => require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 12);
const pageOf = async tex => { const d = await PDFDocument.create(); d.addPage([600, 400]).drawRectangle({ x: 10, y: 10, width: 20, height: 20 }); d.setTitle(textHash(tex)); return d.save(); };  // o.marked: a page that says which LaTeX it was made from
const wait = ms => new Promise(r => setTimeout(r, ms));
const PNG1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

// One page. o: deck, one (one section), helper(job, k) → answer or undefined, off (helper not running), ids(count) → answer, comments false, exported (zip bytes),
// meta, questions(qs), slidesMoved, storage, draw(question ID, s) and notes(tex, s) → answer or undefined, preview(question ID, question). The returned object is kept between presses, as a page is.
const page = (o = {}) => dress(new JSDOM(BLANK, { url: TOOL, runScripts: 'outside-only', pretendToBeVisual: true }).window, o);
// Makes a window (a page, or a deck frame of the Batch page) the simulated Session tool with the panel in it.
// o.sid: its session; o.bytes: the deck itself; o.decks: the decks a Batch page can read, by their Google ID; o.pool: the 12-digit service shared with other windows; o.draft: the session's draft; o.toolStatus: how the package's address answers.
function dress(w, o = {}) {
  const mine = o.sid || SID, num = o.number || '21', about = d => ({ metasession_id: d.sid, metasession_number: d.number, session_number: d.number, metasession_title: `Session ${d.number}: Shapes Around Us` });
  if (o.us) w.document.documentElement.dataset.d2mHost = 'userscript';
  const s = { w, o, calls: [], jobs: [], asked: [], saved: [], opened: [], photos: [], looked: {}, open: 0, most: 0, drawn: [], notesTex: [], views: [] };
  Object.assign(w, { Response, Blob, FormData, ArrayBuffer, Uint8Array, DecompressionStream, TextDecoder, TextEncoder, ReadableStream, AbortController });
  if (!w.crypto || !w.crypto.randomUUID || !w.crypto.subtle) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  w.setTimeout = (f, ms, ...a) => setTimeout(f, ms >= 20000 ? ms : Math.min(ms || 0, 5), ...a);  // no real waiting; the long guards stay long
  w.setImmediate = setImmediate; w.clearImmediate = clearImmediate; w.Image = undefined; w.Element.prototype.scrollIntoView = () => {}; w.console.debug = () => {}; w.console.error = () => {};
  for (const [k, v] of Object.entries(o.storage || {})) w.localStorage.setItem(k, v);
  const blobs = new Map(); let blobN = 0; w.URL.createObjectURL = b => { blobs.set('blob:' + ++blobN, b); return 'blob:' + blobN; }; w.URL.revokeObjectURL = u => blobs.delete(u);
  w.open = u => { s.opened.push(u); if (u) return {}; const v = new JSDOM(BLANK, { runScripts: 'outside-only' }).window; s.views.push(v); return v; };
  w.HTMLAnchorElement.prototype.click = function () { s.saved.push({ name: this.download, blob: blobs.get(this.href) }); };
  w.__d2mSvgToPng = async svg => new Blob(['PNG' + svg.length], { type: 'image/png' });
  const qs = o.qs || {}; s.qs = qs; if (!Object.keys(qs).length) for (const [k, sec] of (o.one ? [[1, A]] : [[1, A], [2, B]])) for (let i = 1; i <= (o.one ? 24 : 19); i++) qs[`7${k}${String(i).padStart(10, '0')}`] = { sec, types: k === 1 && i === 4 ? ['string', 'string'] : [i % 2 ? 'mcq' : 'string'] };
  if (o.questions) o.questions(qs);
  const meta = { metasession_id: mine, metasession_number: num, session_number: num, metaclass_id: '768148626092', metasession_type: 'Full Curriculum', course_type: 'Full Curriculum', metasession_title: `Session ${num}: Shapes Around Us`, language: 'en', country: 'eg', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', term: '1', season: '2', academic_year: '26-27', ...o.meta };
  const contentOf = q => q.content || ({ parts: q.types.map((type, i) => ({ n: i + 1, type, stem: q.stem || '<p>x</p>' })) });
  const deckOf = url => s.o.decks ? Object.entries(s.o.decks).find(([id, d]) => url.includes(id) || url.includes(d.sid)) : null, fileOf = d => d.bytes || fs.readFileSync(path.join(__dirname, 'fixtures', d.deck || 'deck-package.pptx'));
  const moves = o.moves || {};  // the move tool's jobs, and their publish (o.publish: Tampermonkey can publish them)
  if (o.publish) w.document.documentElement.dataset.d2mPublish = '1';
  const about2 = id => ({ section_id: id, section_title: id === A ? 'Shapes & Colors' : 'Sizes', question_ids: Object.keys(qs).filter(k => qs[k].sec === id), section_type: 'regular', subject: 'English', subject_id: '817120207197', subject_name: 'English', subject_language_iso_code: 'en', grade_id: '923158968214', grade_url_text: '4', term_code: 't1', country_iso_code: 'eg', language_name: 'English' });
  const moveTool = async (method, J, init) => {
    let m; if (J === '/auth/me') return { user: { email: 'tester@nagwa.com', name: 'Tester' } };
    if ((m = /^\/section\/(\d{12})$/.exec(J))) return about2(m[1]);
    if ((m = /^\/questions\/package\/(\d{12})$/.exec(J))) { const z = new JSZip(), q = qs[m[1]]; z.file(`${m[1]}.json`, JSON.stringify({ question_id: m[1], parent_id: m[1], language_code: 'en', language: 'English', country_code: 'eg', country: 'Egypt', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', section_id: q.sec, number_of_parts: q.types.length, content: contentOf(q) })); for (const [n, b] of Object.entries(q.files || {})) z.file(n, b); return { bytes: await z.generateAsync({ type: 'nodebuffer' }) }; }
    if (J === '/qms/jobs/update' && method === 'POST') { (s.sent ||= []).push(init.body); if (s.o.send) { const a = await s.o.send(s.sent.length, s); if (a) return a; } const z = await JSZip.loadAsync(Buffer.from(await init.body.get('zipFile').arrayBuffer())), n = Object.keys(moves).length, id = `0000000${n}-0000-4000-8000-${mine}`;
      moves[id] = await Promise.all(Object.keys(z.files).filter(n => n.endsWith('.json')).map(async n => JSON.parse(await z.file(n).async('string')))); return { user_id: '1', original_filename: 'x.zip', job_type: 'update', job_id: id }; }
    return [404];
  };
  const route = async (method, url, init) => {
    if (url.includes('/questions-update-clone-convert-tool/api/')) return moveTool(method, url.replace(/^.*\/questions-update-clone-convert-tool\/api/, ''), init);
    const other = deckOf(url), d = other ? other[1] : s.o;
    if (/docs\.google\.com\/presentation/.test(url)) return { bytes: fileOf(d) };
    if (/^https:\/\/script\.google/.test(url)) { if (s.o.comments === false) return [500]; const z = await JSZip.loadAsync(fileOf(d)), n = Object.keys(z.files).filter(f => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length;
      const ids = Array.from({ length: n }, (_, i) => 'g' + (i + 1)); if (s.o.pages) s.o.pages(ids); return { slides: ids.map((slideId, i) => ({ slide: i + 1, slideId, pictures: [], slideComments: [], staleTargets: [] })) }; }
    const p = new URL(url, 'https://content-tools.nagwa.com').pathname; let m;
    if (/\/auth\/session$/.test(p)) return { ok: true, user: { email: 'tester@nagwa.com' } };
    if (/\/session-tags$/.test(p)) return { tags: s.o.decks ? Object.values(s.o.decks).map(d => d.title) : [o.title || 'EG_G04_T1_English_S21_Regular'] };
    if (/\/session-metadata$/.test(p)) return { adminMetadata: other ? { ...meta, ...about(d), ...d.meta } : meta };
    if (/\/new-session$/.test(p) && method === 'GET' && d.draft) return { session: { sessionId: d.sid, revision: 1, sections: [], slideRefs: {}, metadata: { title: '' }, status: 'editing', ...d.draft } };
    if ((m = /\/api\/questions\/(\d{12})(?:\.(\d\d))?\/preview$/.exec(p))) { const q = qs[m[1]], k = +(m[2] || 1), c = q && (s.o.lag ? q.was || contentOf(q) : contentOf(q)), Q = q && { question_id: m[1], number_of_parts: 1, content: { ...c, parts: [{ ...c.parts[k - 1], n: 1 }] } }; if (Q && s.o.preview) s.o.preview(m[0].split('/')[3], Q); return q ? { bytes: `<html><script>\nconst QUESTION = ${JSON.stringify(Q)};\nrun();</script></html>` } : [404]; }
    if ((m = /\/fetch-parent-question\/(\d{12})$/.exec(p))) { s.looked[m[1]] = (s.looked[m[1]] || 0) + 1; if (s.o.look) s.o.look(m[1], s.looked[m[1]], qs); const q = qs[m[1]]; return q ? { question_id: m[1], parent_id: m[1], language_code: 'en', language: 'English', country_code: 'eg', country: 'Egypt', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', section_id: q.sec, number_of_parts: q.types.length, content: s.o.lagQat ? q.was || contentOf(q) : contentOf(q) } : [404]; }
    if ((m = /\/fetch-section\/(\d{12})$/.exec(p))) return { data: { section_id: m[1], section_title: m[1] === A ? 'Shapes & Colors' : 'Sizes', question_ids: [], section_type: 'regular', subject: 'English', subject_id: '817120207197', subject_name: 'English', subject_language_iso_code: 'en', grade_id: '923158968214', grade_url_text: '4', term_code: 't1', country_iso_code: 'eg', language_name: 'English' } };
    if (/\/content-assets\/resolve$/.test(p) && s.o.undecoded) return [422, 'The pictogram could not be decoded as an image.'];
    if (/\/content-assets\/resolve$/.test(p)) return { ok: true, asset: { contentHash: 'H1' } };
    if (/\/session\/download-mt$/.test(p) && s.o.toolStatus) return [s.o.toolStatus];
    if (/\/session\/download-mt$/.test(p) && s.o.exported) return { bytes: s.o.exported };
    return [404];
  };
  w.fetch = async (input, init = {}) => {
    const url = String(input), method = (init.method || 'GET').toUpperCase(); s.calls.push(`${method} ${url.replace(/^https:\/\/content-tools\.nagwa\.com/, '').replace(/\?.*$/, '')}`);
    const one = /fetch-parent-question/.test(url); if (one) s.most = Math.max(s.most, ++s.open); await wait(1); const r = await route(method, url, init).finally(() => { if (one) s.open--; }); return Array.isArray(r) ? new Response(JSON.stringify({ error: r[1] || 'not found' }), { status: r[0] }) : r.bytes ? new Response(r.bytes) : new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } });
  };
  // Tampermonkey's side
  w.document.documentElement.dataset.d2mBridge = '1';
  w.postMessage = data => setTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
  const pool = o.pool || { n: 0 };
  const onePage = PDFDocument.create().then(d => { d.addPage([600, 400]).drawRectangle({ x: 1, y: 1, width: 5, height: 5 }); return d.save(); });
  const FINE = { pages: 1, width: 600, height: 400, letters: [['a', 10, 10, 20, 20]], pictures: 0, outside: { left: 0, right: 0, top: 0, below: 0 } };
  const bridge = {
    'qms-publish': async d => { if (s.o.publishWait) await s.o.publishWait(d, s); (s.published ||= []).push(d.jobId); for (const j of (moves[d.jobId] || []).filter(x => d.ids.includes(String(x.question_id)))) { const q = s.qs[j.question_id]; q.was = contentOf(q); q.sec = String(j.section_id); if (q.content) { q.content = j.content; q.types = j.content.parts.map(p => p.type); } } if (s.o.publishing) s.o.publishing(s); if ((moves[d.jobId] || []).some(x => !d.ids.includes(String(x.question_id)))) return { ok: false, error: 'QMS shows 1 of 2 question(s) published.' }; return { ok: true, published: d.ids.length }; },
    'graphics-fetch': () => ({ ok: true, tabs: {}, errors: {} }),
    'skips-fetch': () => ({ ok: true, text: '"metasession_id","section_id","permission_tag"\n"486130751356","715191083653","free_worksheet_question_count"\n' }),
    'deck-fetch': () => ({ ok: false, error: 'not here' }), 'picture-fetch': d => { s.photos.push(d.url); return { ok: true, text: SVG }; },
    'picture-file': d => { s.photos.push(d.picture); return s.o.photo ? s.o.photo(d.picture) : { ok: true, bytes: new Uint8Array([255, 216, 255, 1]).buffer, ext: 'jpg' }; },
    'new-ids': d => { s.asked.push(d.count); if (s.o.ids) return s.o.ids(d.count, s); return { ok: true, ids: Array.from({ length: d.count }, () => String(800000000000 + ++pool.n)) }; },
    'helper-status': () => s.o.off ? { ok: false, error: 'The helper is not running on this PC.' } : { ok: true, helper: '1.0.0', tex: 'LuaHBTeX', classFiles: { date: '2026-12-13', sha256: 'x' }, slots: 4, ...s.o.status },
    'helper-question': async d => { const id = /questions\/([\d.]+)\/preview/.exec(d.job.url)[1]; s.drawn.push(id); (s.drawnPages ||= {})[id] = Buffer.from(d.job.files[0].b64, 'base64').toString(); await wait(3); const a = s.o.draw && await s.o.draw(id, s); return a || { ok: true, png: PNG1, width: 1472, height: 736 }; },
    'helper-compile': async d => {
      if (d.job.id === '000000000001') { s.notesTex.push(d.job.tex); await wait(3); const a = s.o.notes && await s.o.notes(d.job.tex, s); if (a && !a.ok && a.error) return a; const x = await PDFDocument.create(); for (const m of d.job.tex.split('\\begin{document}')[1].matchAll(/\\(note|label)\{(\d+)\}/g)) { const pg = x.addPage(m[1] === 'note' ? [800, 120] : [330, 55]); pg.drawRectangle({ x: 0, y: 0, width: 5, height: 5 }); pg.node.set(PDFName.of('D2M'), PDFString.of(`${m[1]}:${m[2]}`)); } return { ok: true, pdf: Buffer.from(await x.save()).toString('base64'), boxes: FINE, warnings: [], ms: 5, ...a }; }
      s.jobs.push(d.job); await wait(5); const a = s.o.helper && await s.o.helper(d.job, s.jobs.length, s); return a || { ok: true, pdf: Buffer.from(await (s.o.marked ? pageOf(d.job.tex) : onePage)).toString('base64'), ...(d.job.png && !s.o.oldHelper ? { png: Buffer.from('PNG' + textHash(d.job.tex)).toString('base64') } : {}), boxes: FINE, warnings: [], ms: 5 }; },
  };
  w.addEventListener('message', async e => { const d = e.data, f = d && bridge[d.__d2m]; if (f) w.postMessage({ __d2m: d.__d2m + '-result', id: d.id, ...(await f(d)) }); });
  for (const f of FILES) w.eval(f);
  s.$ = id => w.document.querySelector('#d2m-host').shadowRoot.getElementById(id);
  s.text = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
  s.log = () => [...s.$('d2m-log').querySelectorAll('.d2m-line')].map(s.text); s.said = re => s.log().some(l => re.test(l));
  s.buttons = () => [...s.$('d2m-actions').querySelectorAll('button')]; s.press = re => { const b = s.buttons().find(x => re.test(s.text(x))); if (b) b.click(); return !!b; };
  // presses the button and answers every question with Continue (or with answer(text, s) → true when it pressed something itself), until the run has ended
  s.run = async (answer = () => false, button = 'd2m-local') => {
    s.$('d2m-url').value = s.o.url || URL1; s.checks = []; s.calls.length = s.jobs.length = s.asked.length = s.drawn.length = s.notesTex.length = 0; s.looked = {}; s.most = 0; if (!s.$(button)) return s; s.$(button).click();
    for (let t = Date.now(); Date.now() - t < 20000;) { await wait(10); if (!s.$('d2m-build').disabled) return s;
      const go = s.$('d2m-actions').querySelector('.primary'); if (!go || /^(Save|Preview)/.test(s.text(go))) continue;
      if (answer(s.text(go), s)) continue; if (/^Retry/.test(s.text(go))) { s.checks.push(s.text(go)); s.press(/^Stop$/); continue; }
      s.checks.push(s.text(go)); go.click(); }
    s.stuck = true; return s;
  };
  s.zip = async () => { s.press(/^Save/); const f = s.saved.pop(); return f && f.blob ? { name: f.name, bytes: new Uint8Array(await f.blob.arrayBuffer()), z: await JSZip.loadAsync(await f.blob.arrayBuffer()) } : null; };
  s.pdf = async () => { if (!s.press(/^Save tutors' PDF/)) return null; const f = s.saved.pop(); return { name: f.name, bytes: new Uint8Array(await f.blob.arrayBuffer()), d: await PDFDocument.load(await f.blob.arrayBuffer()) }; };
  return s;
}
async function changed(file, name, edit, use) {
  const z = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', name)));
  for (const f of [].concat(file)) z.file(f, edit(await z.file(f).async('string'), f));
  const tmp = path.join(__dirname, 'fixtures', `_local-${process.pid}-${Math.random().toString(36).slice(2, 8)}.pptx`); fs.writeFileSync(tmp, await z.generateAsync({ type: 'nodebuffer' }));
  try { return await use(path.basename(tmp)); } finally { fs.unlinkSync(tmp); }
}
const presentation = xml => [...xml.matchAll(/<slide slide_id="(\d{12})"/g)].map(m => m[1]);

/* ---------- a Batch page ---------- */
const FRAME = '/session-authoring-tool/api/auth/session', cache = new Map();
const numberOf = title => String(+/_S(\d+)_/.exec(title)[1]);
// the fixture deck with another session ID and name
async function deckFor(sid, title, name = 'deck-package.pptx', edit = null) {
  const key = `${sid}|${title}|${name}`; if (!edit && cache.has(key)) return cache.get(key);
  const z = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', name)));
  for (const f of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) { const x = (await z.file(f).async('string')).split(SID).join(sid).replace(/Session 21/g, `Session ${numberOf(title)}`); z.file(f, edit ? edit(x, f) : x); }
  z.file('docProps/core.xml', (await z.file('docProps/core.xml').async('string')).replace(/<dc:title>[^<]*<\/dc:title>/, `<dc:title>${title}</dc:title>`));
  const b = await z.generateAsync({ type: 'nodebuffer' }); if (!edit) cache.set(key, b); return b;
}
// list: one entry per deck, its frame's options (sid, title, deck, edit and what page() takes). top: the Batch page's own options.
async function batchPage(list, top = {}) {
  const pool = { n: 0 }, decks = {}, links = [];
  for (const [i, d] of list.entries()) { const id = `1BATCHDECK${i + 1}xxxxxxxxxxxxxxxxxxxxx`; d.bytes = d.bytes || await deckFor(d.sid, d.title, d.deck, d.edit); d.pool = pool; d.us = true; d.number = numberOf(d.title); d.url = `https://docs.google.com/presentation/d/${id}/edit`; decks[id] = d; links.push(d.url); }
  const w = new JSDOM(BLANK, { url: TOOL, runScripts: 'outside-only', pretendToBeVisual: true, resources: { interceptors: [requestInterceptor(req => new URL(req.url).pathname === FRAME
    ? new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } }) : new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } }))] } }).window;
  const frames = {}, append = w.Node.prototype.appendChild;
  w.Node.prototype.appendChild = function (n) {
    if (n && n.tagName === 'IFRAME' && /^d2m-deck-/.test(n.name || '')) n.addEventListener('load', () => { const fw = n.contentWindow; if (!fw || fw.dressed) return; fw.dressed = true; fw.name = n.name; frames[n.name.slice(9)] = dress(fw, list[n.name.slice(9) - 1]); });
    return append.call(this, n);
  };
  const s = dress(w, { us: true, ...top, decks }), R = w.document.querySelector('#d2m-host').shadowRoot, q = x => R.querySelector(x), b = { s, w, R, q, frames, list, links, pool, asks: [] };
  const until = async (f, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f()) return true; await wait(10); } return !!f(); };
  const text = x => s.text(typeof x === 'string' ? q(x) : x), pane = k => `#bt-table [data-k="${k}"] `;
  Object.assign(b, { until, text, cell: k => text(pane(k) + '.bt-build .bt-bs'), detail: k => { const e = q(pane(k) + '.bt-build .bt-bd'); return e ? e.getAttribute('title') || s.text(e) : ''; },
    rowButtons: k => [...R.querySelectorAll(pane(k) + '.bt-build button, ' + pane(k) + '.bt-build a')], rowPress: (k, re) => { const x = b.rowButtons(k).find(e => re.test(s.text(e))); if (x) x.click(); return !!x; },
    okBlock: t => q(`#bt-attn .bt-ok[data-type="${t}"]`), okLines: t => [...R.querySelectorAll(`#bt-attn .bt-ok[data-type="${t}"] .bt-okline`)].map(s.text), okPress: t => { const x = q('#bt-ok-' + t); if (x) x.click(); return !!x; },
    paste: async list => { const box = q('#bt-links'); box.value = list.join('\n'); box.dispatchEvent(new w.Event('paste', { bubbles: true })); await wait(30); await until(() => !q('#bt-read').disabled); },
    checkAll: async () => { q('#bt-check').click(); await wait(20); return until(() => !q('#bt-check').disabled && !/Checking|Reading/.test([...R.querySelectorAll('.bt-status')].map(s.text).join())); },
    build: async () => { q('#bt-msg').textContent = ''; q('#bt-build-local').click(); return until(() => !q('#bt-stopall').hidden || /Nothing was started/.test(text('#bt-msg'))); },
    ended: () => b.until(() => q('#bt-stopall').hidden && !R.querySelector('#bt-back').disabled) });
  w.confirm = m => { b.asks.push(m); return b.answer !== false; };
  s.$('d2m-batch').click(); await b.paste(links);
  return b;
}
return { textHash, page, dress, batchPage, deckFor, changed, presentation, wait, SID, A, B, URL1, PNG1, SVG, JSZip, PDFDocument, PDFName, PDFString };
};
