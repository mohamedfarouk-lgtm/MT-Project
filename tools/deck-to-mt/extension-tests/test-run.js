// Runs the whole extension engine (mmt-validate.js + mtvalidate.js + engine.js) in a headless page against a
// simulated Session Authoring Tool / Questions tool, from "Read deck" to Export and validation.
// Every checkpoint is answered "Continue". Records every call the engine makes, the checkpoints and the log.
//
//   node test-run.js <extension dir> [--dry] [--out result.json]
//   node test-run.js --userscript <deck-to-mt.user.js> [...]   → the Tampermonkey script instead (simulated Tampermonkey; UPDATE_TO=1.99 simulates a newer version on GitHub)
//
// Used to prove that a change to the panel or flow leaves Deck → MT doing exactly the same calls in the same order:
// run it on the old and the new engine and compare the "calls" lists (compare-runs.js).
// Needs jsdom (installed in ../mmt: cd ../mmt && npm ci).
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const JSZip = require(path.join(__dirname, '../mmt/node_modules/jszip'));
const moveJobs = [], pendingJobs = {}, qmsTabs = [], QCONTENT = {}, qatLog = [];

const usIdx = process.argv.indexOf('--userscript'), userscript = usIdx > 0 ? path.resolve(process.argv[usIdx + 1]) : null;
const extDir = path.resolve(userscript ? path.join(__dirname, '../extension') : (process.argv[2] || path.join(__dirname, '../extension')));
const dry = process.argv.includes('--dry');
const outIdx = process.argv.indexOf('--out'), outFile = outIdx > 0 ? process.argv[outIdx + 1] : null;
const stopIdx = process.argv.indexOf('--stop-when'), stopWhen = stopIdx > 0 ? new RegExp(process.argv[stopIdx + 1]) : null;  // press ■ Stop when a log line matches
const deckBytes = fs.readFileSync(path.join(__dirname, 'fixtures', process.env.DECK || 'deck.pptx'));  // DECK=deck-more.pptx: picture + two-part question
const mtZip = fs.readFileSync(path.join(__dirname, '../../mt-validation/data/input/issue/132175607851_mt.zip'));

const SID = '111122223333', SEC = '444455556666', OTHER = '555566667777';
const QS = { '777788889999': SEC, '777788880000': SEC, '999900001111': OTHER, '888899990000': SEC };

/* ---------- the simulated tools ---------- */
const sess = { sessionId: SID, revision: 1, items: [], sections: [], slideRefs: {}, metadata: { title: '' } };
let slideN = 0, metaReads = 0;
const CT = process.env.COURSE_TYPE || 'Full Curriculum';  // COURSE_TYPE='Exam Models': a session type whose questions from other sections go in as Temp sections
const admin = { metasession_title: 'Session 21: Shapes Around Us', metasession_type: CT, course_type: CT, season: 2, term: 1, grade: 'G4', language: 'en', country: 'eg', subject: 'English' };
const section = id => ({ section_title: id === SEC ? 'Shapes' : 'Other shapes', question_ids: Object.keys(QS).filter(q => QS[q] === id), subject_id: process.env.MMT_SHAPES === 'real' ? '817120207197' : 7, subject: 'English', term_code: 't1', grade_id: process.env.MMT_SHAPES === 'real' ? '923158968214' : '4', section_type: 'regular',
  ...(process.env.MMT_SHAPES === 'real' ? { subject_name: 'English', subject_language_iso_code: 'en', grade_url_text: '4', country_iso_code: 'eg', country_localization_key: 'Egypt', language_name: 'English' } : {}) });  // real: the Questions tool's section layout (sample 2026-12-03)
function route(method, p, body) {
  const u = new URL(p, 'https://beta-content-tools.nagwa.com');
  const P = u.pathname.replace('/session-authoring-tool/api', 'SAT').replace('/questions-authoring-tool/api', 'QAT');
  const bump = () => { sess.revision++; };
  if (P === 'SAT/auth/session' || P === 'QAT/session-tags') return {};
  if (P === 'SAT/session-metadata') {  // MMT_SHAPES=1: the MMT deck check's read (the 2nd) gets MMT's nested shape, so the deck rules really run
    metaReads++;
    // MMT_SHAPES=real: the layout the Session tool really sends (sample from a Chrome run, 2026-12-03; session id/title changed to the test session)
    if (process.env.MMT_SHAPES === 'real') return { adminMetadata: { metasession_id: SID, metasession_number: '21', session_number: '21', metaclass_id: '768148626092', metasession_type: CT, course_type: CT, metasession_title: admin.metasession_title, language: 'en', country: 'eg', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', term: '1', season: '2', academic_year: '26-27' } };
    if (process.env.MMT_SHAPES && metaReads === 2) return { adminMetadata: { ...admin, subject: { id: 7, name: 'English' }, language: { iso_code: 'en', name: 'English' }, country: { iso_code: 'eg', name: 'egypt' }, grade: { id: 4, url_text: 'grade-4', title: 'Grade 4' }, term: { id: 1 }, metasession_number: 21 } };
    return { adminMetadata: admin };
  }
  let m;
  if ((m = P.match(/^QAT\/fetch-parent-question\/(\d{12})$/))) { if (!QS[m[1]]) return [404];
    const qtype = m[1] === '777788880000' ? 'frq' : 'mcq';
    // MMT_SHAPES=real: the Questions tool's real layout (sample from a Chrome run, 2026-12-03): type per part in content.parts
    if (process.env.MMT_SHAPES === 'real') return { question_id: m[1], parent_id: m[1], language_code: 'en', language: 'English', country_code: 'eg', country: 'Egypt', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', section_id: QS[m[1]], source: 'human', number_of_parts: 1, content: QCONTENT[m[1]] || { parts: [{ n: 1, type: qtype, stem: '<p>…</p>' }] } };
    return { section_id: QS[m[1]], subject_id: 7, subject: 'English', grade: 4, ...(QCONTENT[m[1]] ? { content: QCONTENT[m[1]] } : {}), ...(process.env.MMT_SHAPES ? { type: [qtype], number_of_parts: 1, language: 'en', country: 'eg' } : {}) }; }
  if ((m = P.match(/^QAT\/fetch-section\/(\d{12})$/))) return { data: section(m[1]) };
  if (P === 'SAT/new-session') return { session: JSON.parse(JSON.stringify(sess)) };
  if (P === 'SAT/new-session/open') return { ok: true };
  if (P === 'SAT/new-session/sections/add-from-qms') { sess.sections.push({ sectionId: body.sectionId, title: section(body.sectionId).section_title, sectionType: body.sectionType || 'regular' }); bump(); return { ok: true }; }
  if (P === 'SAT/new-session/sections/refresh-from-qms') return { ok: true };
  if (P === 'SAT/content-assets/resolve') return body.sourceType === 'pictogram' && body.sourceId === '563108023125' ? { ok: true, asset: { contentHash: 'H1' } } : { ok: false };
  if (P === 'SAT/new-session/images/send-to-graphic') return { ok: true, placeholders: 1 };
  // ADD_NEEDS_HASH=1: the Session tool refuses a picture its lookup didn't find (no resolvedContentHash)
  if (P === 'SAT/new-session/slides/assets/add-from-content' && process.env.ADD_NEEDS_HASH && !body.resolvedContentHash) return [400];
  if (P === 'SAT/new-session/slides/assets/add-from-content') return { src: 'assets/' + body.sourceId + '.svg', filename: body.sourceId + '.svg', metadata: {} };
  // PNG_UPLOAD=1: a picture uploaded to the slide (v1.17.1: a pictogram the Session tool can't decode, made into a PNG in Chrome)
  if (P === 'SAT/new-session/slide-canvas/upload-image') { const f = body.get('file'); uploads.push(`${body.get('slideId')} ${f.name} ${f.type}`); return { ok: true, src: `${body.get('slideId')}_${f.name}`, filename: f.name }; }
  if (P === 'SAT/new-session/slide-widget/ensure-workspace') return { slideId: 'SLD' + String(++slideN).padStart(9, '0') };
  if (P === 'SAT/new-session/slide-widget/compile') return { previewPngPath: 'p/' + body.slideId + '.png' };
  if (P === 'SAT/new-session/slide-widget/save' && process.env.DROP_SLIDE && body.slideId.endsWith('2')) return { ok: true };  // test: a save that silently did nothing
  if (P === 'SAT/new-session/slide-widget/save') { sess.items.push({ kind: 'slide', slideId: body.slideId, inRecapZone: !!body.inRecapZone }); sess.slideRefs[body.slideId] = { slideId: body.slideId }; bump(); return { ok: true }; }
  if (P === 'SAT/new-session/questions/add-batch') { for (const q of body.questions) { sess.items.push({ kind: 'question', questionId: q.questionId, role: q.role }); sess.slideRefs['Q' + q.questionId] = { questionId: q.questionId }; } bump(); return { addedCount: body.questions.length }; }
  if (P === 'SAT/new-session/save') { Object.assign(sess, body.session); bump(); return { ok: true }; }
  if (P === 'SAT/new-session/export-readiness') return { blockers: [], validationWarnings: [], uxSummary: { compileSlides: slideN, questionsReferenced: Object.keys(QS).length } };
  if (P === 'SAT/new-session/export') return { jobId: 'J1', operationId: 'O1' };
  if (P === 'SAT/session/finalize-status') return { state: 'completed', phase: 'done', done: true };
  if (P === 'SAT/session/download-mt') return { bytes: mtZip };
  return [404];
}

/* ---------- the page ---------- */
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://beta-content-tools.nagwa.com/session-authoring-tool/', runScripts: userscript ? 'dangerously' : 'outside-only', pretendToBeVisual: true });  // the userscript puts the engine in with a <script>
const w = dom.window;
const calls = [], checkpoints = [], uploads = [], pictureFetches = [];
// an old Illustrator pictogram (DOCTYPE with entities, Illustrator data in <foreignObject>), as on images.nagwa.com
const OLD_SVG = `<?xml version="1.0"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [
<!ENTITY ns_ai "http://ns.adobe.com/AdobeIllustrator/10.0/">
]>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:i="&ns_ai;" viewBox="0 0 10 10"><switch><foreignObject requiredExtensions="&ns_ai;" width="1" height="1"><i:pgfRef/></foreignObject><g><rect width="10" height="10"/></g></switch><i:pgf>DATA</i:pgf></svg>`;
let lastActivity = Date.now();
const norm = s => String(s).replace(/([?&]t=)\d+/g, '$1T').replace(/d2m-\d{12}-\d+/g, 'd2m-KEY');
w.fetch = async (input, init = {}) => {
  lastActivity = Date.now();
  await new Promise(r => realSetTimeout(r, 15));  // like a server: each call takes a moment
  const url = String(input), method = (init.method || 'GET').toUpperCase();
  if (/docs\.google\.com\/presentation\/d\/[\w-]+\/export\/pptx/.test(url)) { calls.push('GET deck export'); return userscript ? new Response('', { status: 403 }) : new Response(deckBytes, { status: 200 }); }  // userscript: like a Nagwa-only deck, the plain download is refused
  if (/^https:\/\/script\.google/.test(url)) { calls.push('GET comments api'); return new Response(JSON.stringify({ slides: [] }), { status: 200 }); }
  // the move tool (JSON Editor Tool): sign-in, section, question package, and the QMS update job (its multipart fields and zip are recorded)
  if (url.includes('/questions-update-clone-convert-tool/api/')) {
    const J = url.replace(/^.*\/questions-update-clone-convert-tool\/api/, '');
    let m;
    if (J === '/auth/me') { calls.push(`${method} JET${J}`); return process.env.JET_SIGNED_OUT ? new Response('{"error":"unauthorized"}', { status: 401 }) : Response.json({ user: { email: 'tester@nagwa.com', name: 'Tester' } }); }
    if ((m = J.match(/^\/section\/(\d{12})$/))) { calls.push(`${method} JET${J}`); return Response.json({ section_id: m[1], ...section(m[1]), subject_id: '817120207197', subject_name: 'English', subject_language_iso_code: 'en', grade_id: '923158968214', grade_url_text: '4', country_iso_code: 'eg', country_localization_key: 'Egypt', language_name: 'English', term_code: 't1' }); }
    if ((m = J.match(/^\/questions\/package\/(\d{12})$/))) { calls.push(`${method} JET${J}`);
      const z = new JSZip(); z.file(`${m[1]}.json`, JSON.stringify({ question_id: m[1], parent_id: m[1], language_code: 'en', language: 'English', country_code: 'eg', country: 'Egypt', subject: 'English', subject_id: '817120207197', grade: '3', grade_id: '111111111111', section_id: QS[m[1]], source: 'human', number_of_parts: 1, content: { parts: [{ n: 1, type: 'mcq', stem: '<p>Old</p>' }] } }, null, 2)); z.file(`${m[1]}_01.svg`, '<svg/>');
      return new Response(await z.generateAsync({ type: 'nodebuffer' }), { status: 200, headers: { 'content-type': 'application/zip' } }); }
    if (J === '/qms/jobs/update' && method === 'POST') {
      const fd = init.body, f = {}; for (const [k, v] of fd.entries()) f[k] = typeof v === 'string' ? v : `<file ${v.name}>`;
      const z = await JSZip.loadAsync(Buffer.from(await fd.get('zipFile').arrayBuffer()));
      const files = Object.keys(z.files).filter(n => !z.files[n].dir).sort();
      const jsons = await Promise.all(files.filter(n => n.endsWith('.json')).map(async n => JSON.parse(await z.file(n).async('string'))));
      moveJobs.push({ fields: f, files, jsons });
      calls.push(`POST JET${J} ${JSON.stringify({ ...f, zipFile: files })}`);
      const jobId = `00000000-0000-4000-8000-${String(moveJobs.length).padStart(12, '0')}`;
      if (userscript) pendingJobs[jobId] = jsons;  // published later through the (simulated) QMS tab
      if (f.tool === 'update') jsons.forEach(j => { j.__update = true; });
      if (userscript) {} else if (!process.env.MOVE_UNPUBLISHED) jsons.forEach(j => { QS[j.question_id] = j.section_id; if (j.__update) QCONTENT[j.question_id] = j.content; });  // the person publishes the job in QMS
      return Response.json({ user_id: '1', original_filename: f.zipFile, job_type: 'update', job_id: jobId });
    }
    calls.push(`${method} JET${J} (not simulated)`); return new Response('{}', { status: 404 });
  }
  let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
  const strip = b => b && typeof b === 'object' ? JSON.stringify(b, (k, v) => (k === 'session' || k === 'tex' || k === 'widgetCanvas' || k === 'metadata') ? '…' : v) : '';
  calls.push(norm(`${method} ${url.replace(/^https:\/\/beta-content-tools\.nagwa\.com/, '')} ${strip(body)}`).trim());
  const r = route(method, url, body);
  if (Array.isArray(r)) return new Response(JSON.stringify({ error: 'not found' }), { status: r[0], headers: { 'content-type': 'application/json' } });
  if (r.bytes) return new Response(r.bytes, { status: 200 });
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
};
// Node's web APIs (jsdom's Blob has no stream(); the engine's unzip needs it), fast timers
Object.assign(w, { Response, Blob, FormData, ArrayBuffer, Uint8Array, DecompressionStream, TextDecoder, TextEncoder, ReadableStream, AbortController });
if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, "crypto", { value: globalThis.crypto, configurable: true });
const realSetTimeout = setTimeout;
// fast clock: every timer fires at once and the page's clock jumps ahead by its delay (waits cost no real time)
let virt = 0; const realNow = Date.now.bind(Date);
w.Date.now = () => realNow() + virt;
// guards of 2 min or more ("timed out" after 3 min) wait 3 real seconds, so a quick answer still comes first
w.setTimeout = (f, ms, ...a) => { if ((ms || 0) >= 120000) return realSetTimeout(() => { virt += ms; f(...a); }, 3000); virt += Math.max(0, ms || 0); return realSetTimeout(f, 0, ...a); };
w.setImmediate = setImmediate; w.clearImmediate = clearImmediate;  // jsdom lacks it (Chrome uses postMessage instead)
w.navigator.clipboard = { writeText: async () => {} };
const rasterized = [];
w.__d2mSvgToPng = async svg => { rasterized.push(svg); return new Blob(['PNG'], { type: 'image/png' }); };
if (typeof File !== 'undefined') w.File = File;
w.Element.prototype.scrollIntoView = function () {};  // jsdom has no layout
w.open = () => null;
w.console.debug = () => {};
const gmCalls = [];
if (userscript) {
  // simulated Tampermonkey: GM_xmlhttpRequest answers the deck export (with the person's Google sign-in) and the GitHub version check
  w.unsafeWindow = w; w.GM_info = { script: { version: 'test' } };
  // Tampermonkey storage + tabs; the QMS job tab is simulated: PUBLISH_FAILS=1 → it reports a failure; else it publishes the job's questions
  const store = {}, listeners = new Map(); let lid = 0;
  w.GM_getValue = k => store[k]; w.GM_deleteValue = k => { delete store[k]; };
  w.GM_setValue = (k, v) => { const o = store[k]; store[k] = v; for (const [, l] of listeners) if (l.k === k) realSetTimeout(() => l.f(k, o, v, true), 0); };
  w.GM_addValueChangeListener = (k, f) => { listeners.set(++lid, { k, f }); return lid; };
  w.GM_removeValueChangeListener = id => listeners.delete(id);
  w.GM_openInTab = url => { qmsTabs.push(url); realSetTimeout(() => {
    const req = store['d2m-publish'], job = (url.match(/questions\/update\/questions\/([0-9a-f-]{36})$/) || [])[1];
    if (!req || req.jobId !== job) return;
    if (process.env.PUBLISH_FAILS) return w.GM_setValue('d2m-publish-result', { nonce: req.nonce, ok: false, error: 'simulated: QMS shows 0 of 1 question(s) published.' });
    (pendingJobs[job] || []).filter(j => req.ids.includes(j.question_id)).forEach(j => { QS[j.question_id] = j.section_id; if (j.__update) QCONTENT[j.question_id] = j.content; });
    w.GM_setValue('d2m-publish-result', { nonce: req.nonce, ok: true, published: req.ids.length });
  }, 50); return { close: () => qmsTabs.push('closed') }; };
  w.GM_xmlhttpRequest = o => realSetTimeout(() => {
    gmCalls.push(`${o.method} ${o.url.replace(/\?t=\d+$/, '')}`);
    if (/docs\.google\.com\/presentation\/d\/[\w-]+\/export\/pptx/.test(o.url)) {
      calls.push('GET deck export');
      const buf = deckBytes.buffer.slice(deckBytes.byteOffset, deckBytes.byteOffset + deckBytes.length);
      return o.onload({ status: 200, response: buf, responseHeaders: 'content-type: application/vnd.openxmlformats-officedocument.presentationml.presentation\r\ncontent-disposition: attachment; filename="EG_G04_T1_English_S21_Regular.pptx"\r\n' });
    }
    if (/^https:\/\/images\.nagwa\.com\/pictogram\/\d{12}\.svg$/.test(o.url) && process.env.PNG_UPLOAD) { pictureFetches.push(o.url); return o.onload({ status: 200, responseText: OLD_SVG, responseHeaders: 'content-type: image/svg+xml\r\n' }); }
    if (/raw\.githubusercontent\.com/.test(o.url)) return o.onload({ status: 200, responseText: `// @version      ${process.env.UPDATE_TO || '0.1'}\n` });
    o.onerror({ error: 'not simulated' });
  }, 5);
  // jsdom leaves event.source empty in postMessage; Chrome sets it to the window
  w.postMessage = (data, origin) => realSetTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
  w.eval(fs.readFileSync(userscript, 'utf8'));
  w.document.querySelector('#d2m-launcher').shadowRoot.querySelector('#go').click();
} else {
  if (process.env.PNG_UPLOAD) {
    // the extension's bridge.js + background.js, for the pictogram SVG only (a deck download is answered "not here" → plain fetch)
    w.document.documentElement.dataset.d2mBridge = '1';
    w.postMessage = (data, origin) => realSetTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
    w.addEventListener('message', e => {
      const t = e.data && e.data.__d2m; if (t !== 'picture-fetch' && t !== 'deck-fetch') return;
      const ok = t === 'picture-fetch' && /^https:\/\/images\.nagwa\.com\/pictogram\/\d{12}\.svg$/.test(e.data.url);
      if (ok) pictureFetches.push(e.data.url);
      w.postMessage({ __d2m: t + '-result', id: e.data.id, ...(ok ? { ok: true, text: OLD_SVG } : { ok: false, error: 'not simulated' }) });
    });
  }
  for (const f of ['mmt-validate.js', 'mtvalidate.js', 'engine.js']) if (fs.existsSync(path.join(extDir, f))) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
}

/* ---------- a fake Questions Authoring Tool page (iframe): editor, section, Preview, Create JSON, Download ZIP ---------- */
// Enough of the real page for the engine's steps (ids and behaviour seen in the real tool, 2026-12-03). Create JSON keeps an
// “id:” header's ID, else gives a new one (that is what reserves IDs in the real tool: recorded as "GET QAT generate-ids").
class FakeDataTransfer { constructor() { this.d = {}; } setData(k, v) { this.d[k] = v; } getData(k) { return this.d[k] || ''; } }
w.DataTransfer = FakeDataTransfer;
w.ClipboardEvent = class extends w.Event { constructor(t, o = {}) { super(t, o); this.clipboardData = o.clipboardData; } };
function fakeQat(f) {
  const fw = f.contentWindow, d = f.contentDocument;
  if (!d.body) { if (!d.documentElement) d.appendChild(d.createElement('html')); d.documentElement.innerHTML = '<head></head><body></body>'; }
  d.body.innerHTML = `<div id="questionInput-editor" contenteditable="true"></div><input id="mainSectionIdInput"><button id="fetchSectionBtn"></button>
    <div id="sectionMetadataDisplay"></div><button data-action="ltr"></button><button id="smart-analyze-btn"></button><div id="chips"></div>
    <button id="convert-json-btn"></button><button id="downloadZipBtn"></button><div id="cards"></div>`;
  if (!('innerText' in fw.HTMLElement.prototype)) Object.defineProperty(fw.HTMLElement.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
  d.execCommand = () => true;
  const ed = d.getElementById('questionInput-editor');
  ed.dispatchEvent = ev => { if (ev.type === 'paste') ed.textContent = ev.clipboardData.getData('text/plain'); return true; };
  d.getElementById('fetchSectionBtn').onclick = () => { const v = d.getElementById('mainSectionIdInput').value; qatLog.push('section ' + v); d.getElementById('sectionMetadataDisplay').textContent = `Subject English Section ${v}`; };
  const blocks = () => ed.textContent.split('\n---\n').filter(b => b.trim());
  d.getElementById('smart-analyze-btn').onclick = () => { const n = blocks().length; d.getElementById('cards').innerHTML = '<div class="question-card-head"></div>'.repeat(n); d.getElementById('chips').innerHTML = `<span class="preview-summary-chip">${n} question</span><span class="preview-summary-chip">0 with errors</span>`; };
  let made = [];
  d.getElementById('convert-json-btn').onclick = () => {
    const sec = d.getElementById('mainSectionIdInput').value;
    made = blocks().map(b => { const id = (b.match(/^id:\s*(\d{12})/m) || [])[1]; if (!id) qatLog.push('generate-ids');
      const qid = id || '5555' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0');
      const type = (b.match(/^type:\s*(\w+)/m) || [])[1] || 'mcq', stem = (b.match(/@STEM\n([^\n]+)/) || [])[1] || '';
      return { question_id: qid, parent_id: qid, language_code: 'en', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', section_id: sec, source: 'human', number_of_parts: 1, content: { parts: [{ n: 1, type, stem: `<p><span>${stem}</span></p>` }] } }; });
    qatLog.push('create json ' + made.map(j => j.question_id).join(','));
    let m = d.getElementById('jsonOutputModal'); if (!m) { m = d.createElement('div'); m.id = 'jsonOutputModal'; d.body.appendChild(m); }
    m.textContent = JSON.stringify(made.length === 1 ? made[0] : made, null, 2) + ' Copy JSON';
    const c = d.createElement('button'); c.id = 'json-modal-close-btn'; c.onclick = () => m.remove(); m.appendChild(c);
  };
  fw.URL.createObjectURL = () => 'blob:fake';
  d.getElementById('downloadZipBtn').onclick = async () => {
    qatLog.push('download zip');
    const inner = new JSZip(); made.forEach(j => inner.file(`${j.question_id}/${j.question_id}.json`, JSON.stringify(j, null, 2)));
    const orig = new JSZip(); orig.file('Original_WithoutImages.zip', await inner.generateAsync({ type: 'nodebuffer' }));
    const outer = new JSZip(); outer.file('package/English_Grade_4_X_Original_20261203.zip', await orig.generateAsync({ type: 'nodebuffer' })); outer.file('package/English_Grade_4_X_CSV_20261203.zip', 'csv');
    const blob = new Blob([await outer.generateAsync({ type: 'nodebuffer' })], { type: 'application/zip' });
    fw.URL.createObjectURL(blob); const a = d.createElement('a'); a.download = 'x.zip'; a.click();
  };
}
const realAppend = w.Node.prototype.appendChild;
w.Node.prototype.appendChild = function (n) {
  const r = realAppend.call(this, n);
  if (n && n.tagName === 'IFRAME' && /questions-authoring-tool/.test(n.src || '')) { calls.push('OPEN Questions tool (iframe)'); fakeQat(n); realSetTimeout(() => n.onload && n.onload(), 10); }
  return r;
};

/* ---------- drive the panel ---------- */
const root = () => (w.document.querySelector('#d2m-host') || {}).shadowRoot || w.document;
const q = s => root().querySelector(s);
const text = el => (el ? el.textContent : '').replace(/\s+/g, ' ').trim();
(async () => {
  await new Promise(r => realSetTimeout(r, 50));
  q('#d2m-url').value = 'https://docs.google.com/presentation/d/1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx/edit';
  if (q('#d2m-dryrun')) (dry ? q('#d2m-dryrun') : q('#d2m-build')).click();  // v1.12 panel
  else { q('#d2m-dry').checked = dry; q('#d2m-read').click(); }                // v1.11 panel
  let failed = null, lastLines = 0, stopped = 0;
  for (;;) {
    await new Promise(r => realSetTimeout(r, 20));
    if (stopWhen && !stopped && [...root().querySelectorAll('#d2m-log .d2m-line')].some(l => stopWhen.test(text(l)))) { stopped = calls.length; q('#d2m-stop').click(); }
    const btns = [...root().querySelectorAll('#d2m-actions button')];
    const self = process.env.SELF_PUBLISH && btns.find(b => /publish it myself/i.test(text(b)));  // SELF_PUBLISH=1: answer “I’ll publish it myself”
    if (self) { checkpoints.push(text(self)); self.click(); continue; }
    const go = btns.find(b => /^(Continue|I published|build anyway)/i.test(text(b)));
    const retry = btns.find(b => /^Retry/.test(text(b)));
    if (retry) { failed = text(retry); break; }
    if (go) { checkpoints.push(text(go)); go.click(); lastActivity = Date.now(); continue; }
    const n = root().querySelectorAll('#d2m-log .d2m-line').length;
    if (n !== lastLines) { lastLines = n; lastActivity = Date.now(); }
    if (Date.now() - lastActivity > 10000) break;
  }
  const log = [...root().querySelectorAll('#d2m-log .d2m-line')].map(text).filter(Boolean);
  const upd = q('#d2m-upd'), launcher = w.document.querySelector('#d2m-launcher');
  const out = { dry, failed, checkpoints, calls, log, moveJobs, qmsTabs, qatLog, status: text(q('#d2m-ptxt')), callsAfterStop: stopped ? calls.slice(stopped) : null,
    userscript: userscript ? { gmCalls, panelUpdate: upd && !upd.hidden ? text(upd) : null, launcherUpdate: launcher ? (b => b.hidden ? null : text(b))(launcher.shadowRoot.querySelector('#u')) : null } : undefined };
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  if (stopped) console.log(`pressed Stop; calls after it: ${out.callsAfterStop.length ? out.callsAfterStop.join(' | ') : 'none'}; status pill: ${out.status}`);
  console.log(`${dry ? 'dry run' : 'live run'}: ${calls.length} calls, ${checkpoints.length} checkpoints, ${log.length} log lines${failed ? `, STOPPED AT "${failed}"` : ''}`);
  if (out.userscript) console.log('userscript: ' + JSON.stringify(out.userscript));
  console.log('last log lines:\n  ' + log.slice(-(+process.env.LOGN || 4)).join('\n  '));
  // deck-new.pptx (with MMT_SHAPES=1): the new question's temporary ID (new01) and the missing session duration must not be counted
  const tmpIssue = process.env.DECK === 'deck-new.pptx' && log.find(l => /^• (Slide 9: (question_role .* found but no question_id|No slide_id)|Session duration is missing)/.test(l));
  if (tmpIssue) console.log(`FAIL counted as an issue: ${tmpIssue}`);
  // deck-unknown.pptx: an alt-text ID the lookup doesn't know is still used (placed directly, or with ADD_NEEDS_HASH=1 sent to Graphic)
  const unkIssue = process.env.DECK === 'deck-unknown.pptx' && !dry && (failed ? `stopped at ${failed}` : !/^done/i.test(out.status) ? `run did not finish (status: ${out.status})` :
    !log.some(l => (process.env.ADD_NEEDS_HASH && process.env.PNG_UPLOAD ? /pictogram 865174687891 placed as a PNG/ : process.env.ADD_NEEDS_HASH ? /865174687891 could not be placed \(lookup: .* goes to Graphic/ : /pictogram 865174687891 placed directly/).test(l)) ? 'picture not placed as expected' :
    process.env.ADD_NEEDS_HASH && process.env.PNG_UPLOAD ? (!uploads.some(u => / 865174687891\.png image\/png$/.test(u)) ? `no PNG uploaded (${uploads.join('; ')})` :
      !pictureFetches.includes('https://images.nagwa.com/pictogram/865174687891.svg') ? 'SVG not fetched through the extension/Tampermonkey' :
      !rasterized.length || /DOCTYPE|foreignObject|i:pgf|&ns_ai;/.test(rasterized[0]) || !/<rect/.test(rasterized[0]) ? `SVG not cleaned: ${rasterized[0]}` :
      calls.some(c => /send-to-graphic/.test(c)) ? 'sent to Graphic although placed' : '') :
    process.env.ADD_NEEDS_HASH && !calls.some(c => /send-to-graphic/.test(c)) ? 'not sent to Graphic' : '');
  if (unkIssue) console.log(`FAIL unknown picture ID: ${unkIssue}`);
  process.exit(failed || tmpIssue || unkIssue ? 1 : 0);
})();
