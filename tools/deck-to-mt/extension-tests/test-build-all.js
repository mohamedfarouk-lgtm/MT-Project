// node test-build-all.js ../extension: Build all (Phase 3) on the batch page: every deck that is not on Skip builds at the same time,
// each in its own frame named d2m-deck-<k> on its own session, waiting at each live step type for one OK.
// Usage (from the project root): node tools/deck-to-mt/extension-tests/test-build-all.js tools/deck-to-mt/extension   (needs: cd tools/deck-to-mt/mmt && npm ci)
//   ONLY=<regex>: run only the cases whose name matches (e.g. ONLY=label, ONLY='parallel|Skip').
// Proves: every checkpoint / ask / askPublish label in engine.js's run() matches exactly one entry of the batch's PROMPTS table and
// none is left over (a renamed label fails here, and at run time Stops the deck: D-13); Build all opens only after Check all (D-15);
// the decks build at once (two frames' Stop enabled together) and each frame's POSTs carry only its own session ID (BUILD-01); a
// Skip row is never built; the building steps are answered by the batch; Export waits for one OK that lists both decks and releases
// both (no Export POST before it: BUILD-02); Send to Graphic waits for its own OK and the deck ends Waiting for Graphic (D-05); a
// prompt the batch doesn't know Stops only that deck and is never clicked (D-13); the Build column shows the live state (BUILD-07).
// The page plays a simulated Session tool with one draft per session ID (makeSim); the deck frames run the real engine on the
// fast virtual clock (the top page keeps the real clock: its frame / engine waits are counted in its own time, as test-batch.js).
// Output: PASS/FAIL lines, exit code = failures.
const fs = require('fs'), path = require('path');
const { JSDOM, requestInterceptor } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const JSZip = require(path.join(__dirname, '../mmt/node_modules/jszip'));
const extDir = path.resolve(process.argv[2] || path.join(__dirname, '../extension'));
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const realSetTimeout = setTimeout;
const pause = ms => new Promise(r => realSetTimeout(r, ms));
const waitUntil = async (cond, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return true; await pause(10); } return !!cond(); };
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const step = async (name, fn) => { if (ONLY && !ONLY.test(name)) return; console.log(`--- ${name} ---`); try { await fn(); } catch (e) { ok(false, `${name} (threw: ${e.message})`); } };
const T0 = Date.now();

const FRAME_SRC = '/session-authoring-tool/api/auth/session';
const ENGINE_SRC = fs.readFileSync(path.join(extDir, 'engine.js'), 'utf8');
const ENGINE = ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'layout-parts.js', 'question-parts.js', 'engine.js'].filter(f => fs.existsSync(path.join(extDir, f))).map(f => fs.readFileSync(path.join(extDir, f), 'utf8'));
const mtZip = fs.readFileSync(path.join(__dirname, '../../mt-validation/data/input/issue/132175607851_mt.zip'));
const link = id => `https://docs.google.com/presentation/d/${id}/edit`;
const SID_NATIVE = '111122223333';  // the session ID on the fixtures' title slides
const SEC = '444455556666';
// every fixture question sits in the deck's own section here: the slice-1 decks need no move (plan 03-02 adds the move decks)
const QS = { '777788889999': SEC, '777788880000': SEC, '999900001111': SEC, '888899990000': SEC };
const admin = { metasession_title: 'Session 21: Shapes Around Us', metasession_type: 'Full Curriculum', course_type: 'Full Curriculum', season: 2, term: 1, grade: 'G4', language: 'en', country: 'eg', subject: 'English' };
const OTHER = '555566667777';  // a section outside the session (a question there is moved in: Full Curriculum)
const DONE_LINE = 'Export finished and published.';
const GFX_LINE = /^Stopped before Export because some (images|questions) are waiting for Graphic\.$/;

/* ---------- the simulated Session tool, one draft per session ID (test-run.js route(), per session) ---------- */
// qs: this sim's question → section map (QMS). The move decks use their own map, so a move never leaks into another scenario.
// Plan 03-02 adds QMS itself: the Questions tool's Send to QMS (qms-jobs), new questions that show in their section only once
// the test publishes them (publishNew), the move / update tool's jobs (JET qms/jobs/update) and their publish (publishJet).
function makeSim(seed = {}, qs = QS, bad = false) {
  const fail = {}, S = {}, jobs = {}, Q = { ...qs }, QC = {}, qmsJobs = {}, jetJobs = {}, pendingNew = [];
  let qn = 0, jn = 0;
  const section = id => ({ section_title: id === SEC ? 'Shapes' : 'Other shapes', question_ids: Object.keys(Q).filter(q => Q[q] === id), subject_id: 7, subject: 'English', term_code: 't1', grade_id: '4', section_type: 'regular' });
  const sessOf = sid => (S[sid] = S[sid] || { sess: { sessionId: sid, revision: 1, items: [], sections: [], slideRefs: {}, metadata: { title: '' } }, slideN: 0, deleted: false, saves: [], needsHash: false });
  for (const [sid, o] of Object.entries(seed)) { const s = sessOf(sid); if (o.items) s.sess.items = o.items; if (o.needsHash) s.needsHash = true; if (o.status) s.sess.status = o.status; }
  function route(method, p, body, sid, frame) {
    const u = new URL(p, 'https://content-tools.nagwa.com');
    const P = u.pathname.replace('/session-authoring-tool/api', 'SAT').replace('/questions-authoring-tool/api', 'QAT');
    let m;
    if (fail[sid]?.test(P)) return [500, 'simulated compile error'];
    if (P === 'SAT/auth/session') return { ok: true, user: { email: 'tester@nagwa.com' } };
    if (P === 'QAT/session-tags') return {};
    if (P === 'SAT/session-metadata') return { adminMetadata: { ...admin, metasession_id: u.searchParams.get('session_id') } };
    if ((m = P.match(/^QAT\/fetch-parent-question\/(\d{12})$/))) return Q[m[1]] ? { section_id: Q[m[1]], subject_id: 7, subject: 'English', grade: 4, ...(QC[m[1]] ? { content: QC[m[1]] } : {}) } : [404];
    if ((m = P.match(/^QAT\/fetch-section\/(\d{12})$/))) return { data: section(m[1]) };
    // the Questions tool's Send to QMS: one job per send; its questions arrive unpublished (not in their section until publishNew)
    if (P === 'QAT/qms-jobs' && method === 'POST') { const j = bad || String(700000000000 + (++jn)); qmsJobs[j] = (body && body.questions || []).map(q => ({ frame, id: String(q.question_id), section: String(q.section_id) })); pendingNew.push(...qmsJobs[j]); return { job_id: j }; }
    if ((m = P.match(/^QAT\/qms-jobs\/([\w-]+)$/))) return qmsJobs[m[1]] ? { pending: false, job: { job_status: 'completed', job_status_payload: { questions: qmsJobs[m[1]].map(q => ({ id: q.id, status: 'passed' })) } } } : [404];
    if (P === 'SAT/content-assets/resolve') return body && body.sourceType === 'pictogram' && body.sourceId === '563108023125' ? { ok: true, asset: { contentHash: 'H1' } } : { ok: false };
    if (P === 'SAT/session/finalize-status') return { state: 'completed', phase: 'done', done: true };
    if (P === 'SAT/session/download-mt') return { bytes: mtZip };
    if (!/^\d{12}$/.test(sid || '')) return [404];
    const s = sessOf(sid), bump = () => { s.sess.revision++; };
    if (P === 'SAT/new-session') return s.deleted ? [404] : { session: JSON.parse(JSON.stringify(s.sess)) };
    if (P === 'SAT/new-session/open') { s.deleted = false; return { ok: true }; }
    if (P === 'SAT/new-session/delete') { Object.assign(s.sess, { items: [], sections: [], slideRefs: {} }); s.slideN = 0; s.deleted = true; return { ok: true }; }
    if (P === 'SAT/new-session/sections/add-from-qms') { s.sess.sections.push({ sectionId: body.sectionId, title: section(body.sectionId).section_title, sectionType: body.sectionType || 'regular' }); bump(); return { ok: true }; }
    if (P === 'SAT/new-session/images/send-to-graphic') return { ok: true, placeholders: 1 };
    if (P === 'SAT/new-session/slide-widget') { const b = s.saves.filter(b => b.slideId === u.searchParams.get('slide_id')).pop(); return b ? { widgetCanvas: JSON.parse(JSON.stringify(b.widgetCanvas)), tex: b.tex, slideRef: { slideId: b.slideId, slideTitle: b.slideTitle } } : [404]; }
    if (P === 'SAT/new-session/slide/compile-preview') return { ok: true };
    // needsHash (test-run.js ADD_NEEDS_HASH=1): a picture the lookup didn't find is refused, so it goes to Graphic as a placeholder
    if (P === 'SAT/new-session/slides/assets/add-from-content' && s.needsHash && !body.resolvedContentHash) return [400];
    if (P === 'SAT/new-session/slides/assets/add-from-content') return { src: 'assets/' + body.sourceId + '.svg', filename: body.sourceId + '.svg', metadata: {} };
    if (P === 'SAT/new-session/slide-widget/ensure-workspace') return { slideId: 'SLD' + String(++s.slideN).padStart(9, '0') };
    if (P === 'SAT/new-session/slide-widget/compile') return { previewPngPath: 'p/' + body.slideId + '.png' };
    if (P === 'SAT/new-session/slide-widget/save') { s.saves.push(body); s.sess.items.push({ kind: 'slide', slideId: body.slideId, inRecapZone: !!body.inRecapZone }); s.sess.slideRefs[body.slideId] = { slideId: body.slideId }; bump(); return { ok: true }; }
    if (P === 'SAT/new-session/questions/add-batch') { for (const q of body.questions) { s.sess.items.push({ kind: 'question', questionId: q.questionId, role: q.role }); s.sess.slideRefs['Q' + q.questionId] = { questionId: q.questionId }; } bump(); return { addedCount: body.questions.length }; }
    if (P === 'SAT/new-session/save') { Object.assign(s.sess, body.session); bump(); return { ok: true }; }
    if (P === 'SAT/new-session/export-readiness') return { blockers: [], validationWarnings: [], uxSummary: { compileSlides: s.slideN, questionsReferenced: Object.keys(Q).length } };
    if (P === 'SAT/new-session/export') { const j = 'J' + sid; jobs[j] = sid; return { jobId: j, operationId: 'O' + sid }; }
    return [404];
  }
  return {
    fail, S, Q, route, section, qmsJobs, jetJobs, pendingNew,
    nextQid: () => '5555' + String(++qn).padStart(8, '0'),  // Create JSON's reserved IDs
    publishNew: frame => { for (const q of pendingNew.filter(q => q.frame === frame)) { Q[q.id] = q.section; pendingNew.splice(pendingNew.indexOf(q), 1); } },  // the person publishes the new questions in QMS
    jetJob: jsons => { const id = `00000000-0000-4000-8000-${String(Object.keys(jetJobs).length + 1).padStart(12, '0')}`; jetJobs[id] = jsons; return id; },
    // a move / update job published in QMS (Tampermonkey's publish-it-for-me): the question's section, and an update's text
    publishJet: (jobId, ids) => { for (const j of (jetJobs[jobId] || []).filter(j => ids.includes(String(j.question_id)))) { Q[j.question_id] = String(j.section_id); if (j.__update) QC[j.question_id] = j.content; } },
  };
}
// the session ID a call carries: in its body (sessionId, session.sessionId) or its address (session_id, sessionId)
const sidOf = (url, body) => { const u = new URL(url, 'https://content-tools.nagwa.com'); return String((body && typeof body === 'object' && (body.sessionId || (body.session && body.session.sessionId))) || u.searchParams.get('session_id') || u.searchParams.get('sessionId') || ''); };
// ctl (per page): gate[name] = { re, p }: that frame's calls whose "METHOD path" matches re wait for the promise p (a deck held back
// by the test); onCall(name, line): every recorded call, as it happens.
function makeFetch(sim, decks, name, all, frameCalls, ctl = {}) {
  return async (input, init = {}) => {
    await pause(15);  // like a server: each call takes a moment (as test-run.js)
    const url = String(input), method = (init.method || 'GET').toUpperCase();
    const rec = line => { all.push({ frame: name, line, at: all.length }); (frameCalls[name] = frameCalls[name] || []).push(line); if (ctl.onCall) ctl.onCall(name, line); };
    const g = ctl.gate && ctl.gate[name];
    if (g && g.re.test(`${method} ${url}`)) await g.p;
    let m;
    if ((m = url.match(/docs\.google\.com\/presentation\/d\/([\w-]+)\/export\/pptx/))) { rec(`GET deck export ${m[1]}`); return decks[m[1]] ? new Response(decks[m[1]], { status: 200 }) : new Response('', { status: 404 }); }
    if (/^https:\/\/script\.google/.test(url)) { rec('GET comments api'); return new Response(JSON.stringify({ slides: [] }), { status: 200 }); }
    // the move / update tool (JSON Editor Tool), as test-run.js: sign-in, section, question package, the QMS update job
    if (url.includes('/questions-update-clone-convert-tool/api/')) {
      const J = url.replace(/^.*\/questions-update-clone-convert-tool\/api/, ''); rec(`${method} JET${J}`);
      if (J === '/auth/me') return Response.json({ user: { email: 'tester@nagwa.com', name: 'Tester' } });
      if ((m = J.match(/^\/section\/(\d{12})$/))) return Response.json({ section_id: m[1], ...sim.section(m[1]), subject_id: '817120207197', subject_name: 'English', subject_language_iso_code: 'en', grade_id: '923158968214', grade_url_text: '4', country_iso_code: 'eg', country_localization_key: 'Egypt', language_name: 'English', term_code: 't1' });
      if ((m = J.match(/^\/questions\/package\/(\d{12})$/))) {
        const z = new JSZip(); z.file(`${m[1]}.json`, JSON.stringify({ question_id: m[1], parent_id: m[1], language_code: 'en', language: 'English', country_code: 'eg', country: 'Egypt', subject: 'English', subject_id: '817120207197', grade: '3', grade_id: '111111111111', section_id: sim.Q[m[1]], source: 'human', number_of_parts: 1, content: { parts: [{ n: 1, type: 'mcq', stem: '<p>Old</p>' }] } }, null, 2)); z.file(`${m[1]}_01.svg`, '<svg/>');
        return new Response(await z.generateAsync({ type: 'nodebuffer' }), { status: 200, headers: { 'content-type': 'application/zip' } });
      }
      if (J === '/qms/jobs/update' && method === 'POST') {
        const fd = init.body, tool = fd.get('tool');
        const z = await JSZip.loadAsync(Buffer.from(await fd.get('zipFile').arrayBuffer()));
        const jsons = await Promise.all(Object.keys(z.files).filter(n => !z.files[n].dir && n.endsWith('.json')).map(async n => JSON.parse(await z.file(n).async('string'))));
        if (tool === 'update') jsons.forEach(j => { j.__update = true; });
        return Response.json({ user_id: '1', original_filename: 'x.zip', job_type: 'update', job_id: sim.jetJob(jsons) });  // published later (publishJet)
      }
      return new Response('{}', { status: 404 });
    }
    if (/^https:\/\/docs\.google\.com\/spreadsheets/.test(url)) { rec(`${method} ${url.split('?')[0]}`); return new Response('{}', { status: 404 }); }
    let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
    const sid = sidOf(url, body), P = url.replace(/^https:\/\/(beta-)?content-tools\.nagwa\.com/, '').split('?')[0].replace('/session-authoring-tool/api', 'SAT').replace('/questions-authoring-tool/api', 'QAT');
    rec(`${method} ${P} ${sid}`.trim());
    if (sim.qmsFailure && P.endsWith('/'+sim.qmsFailure)) return Response.json({error:'read failed'},{status:500});
    if (sim.recompileFail && P==='SAT/new-session/slide/compile-preview') return Response.json({ok:false},{status:500});
    if (P==='SAT/new-session/images/fetch') return Response.json(sim.fetchResult || {applied:1});
    if (sim.graphics && P==='SAT/new-session/slide-widget') return Response.json({widgetCanvas:{}});
    const r = sim.route(method, url, body, sid, name);
    if (Array.isArray(r)) return new Response(JSON.stringify({ error: r[1] || 'not found' }), { status: r[0], headers: { 'content-type': 'application/json' } });
    if (r.bytes) return new Response(r.bytes, { status: 200 });
    return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}
// a fake Questions Authoring Tool page (test-run.js fakeQat): Preview, Create JSON (reserves IDs: sim.nextQid), Download ZIP, and
// Send to QMS (#sendToQmsBtn: POST …/qms-jobs through the Questions tool window's own fetch, which qatSend wraps).
// qx: { fetch: the deck frame's fetch, sim, frame: the deck frame's name, ctl }
class FakeDataTransfer { constructor() { this.d = {}; } setData(k, v) { this.d[k] = v; } getData(k) { return this.d[k] || ''; } }
function fakeQat(f, qx = {}) {
  const fw = f.contentWindow, d = f.contentDocument;
  if (!d.body) { if (!d.documentElement) d.appendChild(d.createElement('html')); d.documentElement.innerHTML = '<head></head><body></body>'; }
  d.body.innerHTML = `<div id="questionInput-editor" contenteditable="true"></div><input id="mainSectionIdInput"><button id="fetchSectionBtn"></button>
    <div id="sectionMetadataDisplay"></div><button data-action="ltr"></button><button id="smart-analyze-btn"></button><div id="chips"></div>
    <button id="convert-json-btn"></button><button id="downloadZipBtn"></button><button id="sendToQmsBtn"></button><div id="cards"></div>`;
  if (!('innerText' in fw.HTMLElement.prototype)) Object.defineProperty(fw.HTMLElement.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
  d.execCommand = () => true;
  if (qx.fetch) fw.fetch = qx.fetch;
  const ed = d.getElementById('questionInput-editor');
  ed.dispatchEvent = ev => { if (ev.type === 'paste') ed.textContent = ev.clipboardData.getData('text/plain'); return true; };
  d.getElementById('fetchSectionBtn').onclick = () => { d.getElementById('sectionMetadataDisplay').textContent = `Subject English Section ${d.getElementById('mainSectionIdInput').value}`; };
  const blocks = () => ed.textContent.split('\n---\n').filter(b => b.trim());
  d.getElementById('smart-analyze-btn').onclick = () => { const n = blocks().length; d.getElementById('cards').innerHTML = '<div class="question-card-head"></div>'.repeat(n); d.getElementById('chips').innerHTML = `<span class="preview-summary-chip">${n} question</span><span class="preview-summary-chip">${qx.ctl?.badPreview === qx.frame ? 1 : 0} with errors</span>`; };
  let made = [];
  d.getElementById('convert-json-btn').onclick = () => {
    const sec = d.getElementById('mainSectionIdInput').value;
    made = blocks().map(b => { const id = (b.match(/^id:\s*(\d{12})/m) || [])[1];
      const qid = id || (qx.sim ? qx.sim.nextQid() : '555500000000');
      const type = (b.match(/^type:\s*(\w+)/m) || [])[1] || 'mcq', stem = (b.match(/@STEM\n([^\n]+)/) || [])[1] || '';
      return { question_id: qid, parent_id: qid, language_code: 'en', subject: 'English', subject_id: '817120207197', grade: '4', grade_id: '923158968214', section_id: sec, source: 'human', number_of_parts: 1, content: { parts: [{ n: 1, type, stem: `<p><span>${stem}</span></p>` }] } }; });
    if (qx.ctl && qx.ctl.onQat) qx.ctl.onQat(qx.frame, 'create json');
    let m = d.getElementById('jsonOutputModal'); if (!m) { m = d.createElement('div'); m.id = 'jsonOutputModal'; d.body.appendChild(m); }
    m.textContent = JSON.stringify(made.length === 1 ? made[0] : made, null, 2) + ' Copy JSON';
    const c = d.createElement('button'); c.id = 'json-modal-close-btn'; c.onclick = () => m.remove(); m.appendChild(c);
  };
  fw.URL.createObjectURL = () => 'blob:fake';
  d.getElementById('downloadZipBtn').onclick = async () => {
    const inner = new JSZip(); made.forEach(j => inner.file(`${j.question_id}/${j.question_id}.json`, JSON.stringify(j, null, 2)));
    const orig = new JSZip(); orig.file('Original_WithoutImages.zip', await inner.generateAsync({ type: 'nodebuffer' }));
    const outer = new JSZip(); outer.file('package/English_Grade_4_X_Original_20261203.zip', await orig.generateAsync({ type: 'nodebuffer' })); outer.file('package/English_Grade_4_X_CSV_20261203.zip', 'csv');
    const blob = new Blob([await outer.generateAsync({ type: 'nodebuffer' })], { type: 'application/zip' });
    fw.URL.createObjectURL(blob); const a = d.createElement('a'); a.download = 'x.zip'; a.click();
  };
  // Send to QMS: the window's fetch at click time (qatSend has wrapped it to catch the job ID)
  d.getElementById('sendToQmsBtn').onclick = () => {
    if (qx.ctl && qx.ctl.onQat) qx.ctl.onQat(qx.frame, 'send');
    fw.fetch('https://content-tools.nagwa.com/questions-authoring-tool/api/qms-jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ questions: made.map(j => ({ question_id: j.question_id, section_id: j.section_id })) }) });
  };
}
// the web APIs, timers and hooks test-batch.js gives its windows; fast: every timer fires at once and the window's clock jumps ahead
function patchWin(win, fetchFn, { fast = false, onDeckFrame = null, qx = null } = {}) {
  win.fetch = fetchFn;
  Object.assign(win, { Response, Blob, FormData, ArrayBuffer, Uint8Array, DecompressionStream, TextDecoder, TextEncoder, ReadableStream, AbortController });
  if (!win.crypto || !win.crypto.randomUUID) Object.defineProperty(win, 'crypto', { value: globalThis.crypto, configurable: true });
  if (fast) {
    let virt = 0; const realNow = Date.now.bind(Date);
    win.Date.now = () => realNow() + virt;
    win.setTimeout = (f, ms, ...a) => { if ((ms || 0) >= 120000) return realSetTimeout(() => { virt += ms; f(...a); }, 3000); virt += Math.max(0, ms || 0); return realSetTimeout(f, 0, ...a); };
  }
  win.setImmediate = setImmediate; win.clearImmediate = clearImmediate;
  win.navigator.clipboard = { writeText: async () => {} };
  win.Element.prototype.scrollIntoView = function () {};
  win.open = () => null;
  win.console.debug = () => {};
  win.document.execCommand = () => true;
  if (typeof File !== 'undefined') win.File = File;
  win.DataTransfer = FakeDataTransfer;
  win.ClipboardEvent = class extends win.Event { constructor(t, o = {}) { super(t, o); this.clipboardData = o.clipboardData; } };
  const realAppend = win.Node.prototype.appendChild;
  win.Node.prototype.appendChild = function (n) {
    const r = realAppend.call(this, n);
    if (n && n.tagName === 'IFRAME' && /questions-authoring-tool/.test(n.src || '')) { fakeQat(n, { fetch: fetchFn, frame: win.name, ...(qx || {}) }); realSetTimeout(() => n.onload && n.onload(), 10); }
    if (n && n.tagName === 'IFRAME' && onDeckFrame && /^d2m-deck-/.test(n.name || '')) onDeckFrame(n);
    return r;
  };
}
// The deck frame's bridge (bridge.js / Tampermonkey's part), answered at once: the deck download says "not here" (the engine
// then downloads it itself), the skips sheet, the Graphics sheets, the Deck writer (IDs written into the deck), Graphics notify
// (not set up) and, with Tampermonkey, qms-publish: the one-slot publish handshake, played with an in-flight counter (pub.max).
const SKIPS_CSV = '"metasession_id","section_id","permission_tag"\n"486130751356","715191083653","free_worksheet_question_count"\n';
function bridgeIn(fw, sim, pub) {
  fw.document.documentElement.dataset.d2mBridge = '1';
  // jsdom leaves event.source empty in postMessage; Chrome sets it to the window (bridgeCall checks it)
  fw.postMessage = data => realSetTimeout(() => fw.dispatchEvent(new fw.MessageEvent('message', { data, origin: fw.location.origin, source: fw })), 0);
  const answer = (e, o) => fw.postMessage({ __d2m: e.data.__d2m + '-result', id: e.data.id, ...o });
  fw.addEventListener('message', e => {
    const t = e.data && e.data.__d2m; if (!t || /-result$/.test(t)) return;
    if (t === 'deck-fetch' || t === 'picture-fetch') return answer(e, { ok: false, error: 'not simulated' });
    if (t === 'skips-fetch') return answer(e, { ok: true, text: SKIPS_CSV });
    if (t === 'graphics-fetch' && sim.graphics) {
      const tag=e.data.tag, state=sim.graphics[tag];
      return answer(e,{ok:true,errors:{},tabs:state==='none'?{}:{'slides-details':'Session Tagging,Status,Slide Number\n'+tag+','+(state==='open'?'PENDING':'READY')+',42'}});
    }
    if (t === 'graphics-fetch') return answer(e, { ok: true, tabs: {}, errors: {} });
    if (t === 'writer-call') {
      const pl = e.data.payload || {};
      if (pl.action === 'replace-question-ids') return answer(e, { ok: true, data: { results: Object.fromEntries((pl.pairs || []).map(([tmp]) => [tmp, { slides: [9] }])) } });
      return answer(e, { ok: false, error: 'not simulated' });
    }
    if (t === 'qms-publish') {
      if (pub.refuse) return answer(e, { ok: false, error: 'manual publishing required' });
      pub.calls.push({ frame: fw.name, jobId: e.data.jobId, ids: e.data.ids });
      pub.inFlight++; pub.max = Math.max(pub.max, pub.inFlight);
      realSetTimeout(() => { sim.publishJet(e.data.jobId, e.data.ids || []); pub.inFlight--; answer(e, { ok: true, published: (e.data.ids || []).length }); }, 150);
    }
  });
}
// MMT's issue lists are emptied, as test-batch.js does (the fixture decks are not complete MT decks)
const MMT_LISTS = ['pptxErrors', 'csvErrors', 'metasessionErrors', 'sectionErrors', 'missingQuestionErrors', 'xmlOutputErrors'];
const evalEngine = win => {
  for (const src of ENGINE.slice(0, -1)) win.eval(src);
  if (win.MMTValidate && win.MMTValidate.validateDeck) { const real = win.MMTValidate.validateDeck; win.MMTValidate.validateDeck = async (...a) => { const r = await real(...a); for (const k of MMT_LISTS) if (Array.isArray(r[k])) r[k] = []; return r; }; }
  win.eval(ENGINE[ENGINE.length - 1]);
};
// a Session tool tab whose deck frames load FRAME_SRC; each deck frame gets the engine (the loaders' part) and the fast clock.
// opts.bridge: the deck frames get the bridge (bridgeIn); opts.tm: and are the Tampermonkey build with publish-it-for-me
// (dataset d2mHost / d2mPublish, set before the engine is evaluated in the frame: canPublish() reads them).
function page(decks, sim, opts = {}) {
  const all = [], frameCalls = {}, ctl = { gate: {}, onCall: null, onQat: null }, pub = { inFlight: 0, max: 0, calls: [] };
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true,
    resources: { interceptors: [requestInterceptor(req => new URL(req.url).pathname === FRAME_SRC
      ? new Response(JSON.stringify({ ok: true, user: { email: 'tester@nagwa.com' } }), { status: 200, headers: { 'content-type': 'application/json' } })
      : new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } }))] } });
  const w = dom.window;
  const onDeckFrame = f => f.addEventListener('load', () => {
    const fw = f.contentWindow; if (!fw || fw.__d2mTestReady) return; fw.__d2mTestReady = true;
    fw.name = f.name;  // jsdom doesn't copy the iframe's name into the frame's window.name; Chrome does
    patchWin(fw, makeFetch(sim, decks, f.name, all, frameCalls, ctl), { fast: true, qx: { sim, ctl } });
    if (opts.bridge || opts.tm) bridgeIn(fw, sim, pub);
    if (opts.tm) { fw.document.documentElement.dataset.d2mHost = 'userscript'; fw.document.documentElement.dataset.d2mPublish = '1'; }
    evalEngine(fw);
  });
  patchWin(w, makeFetch(sim, decks, 'top', all, frameCalls, ctl), { onDeckFrame });
  if (sim.graphics) w.document.documentElement.dataset.d2mHost = 'userscript';
  evalEngine(w);
  return { w, all, frameCalls, ctl, pub, R: w.document.getElementById('d2m-host').shadowRoot };
}

/* ---------- the label table (D-13): every prompt label in run() against PROMPTS ---------- */
// The arguments of a call, top level only: brackets, strings, template literals (with ${…}) and comments are skipped over.
function callArgs(src, i) {
  const out = [], stack = []; let cur = '';
  for (; i < src.length; i++) {
    const c = src[i], top = stack[stack.length - 1];
    if (top === "'" || top === '"') { cur += c; if (c === '\\') { cur += src[++i]; continue; } if (c === top) stack.pop(); continue; }
    if (top === '`') { cur += c; if (c === '\\') { cur += src[++i]; continue; } if (c === '`') stack.pop(); else if (c === '$' && src[i + 1] === '{') { cur += '{'; i++; stack.push('${'); } continue; }
    if (c === '/' && src[i + 1] === '/') { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 1; continue; }
    if (c === "'" || c === '"' || c === '`') { stack.push(c); cur += c; continue; }
    if (c === '(' || c === '[' || c === '{') { stack.push(c); cur += c; continue; }
    if (c === ')' || c === ']' || c === '}') { if (!stack.length) { out.push(cur.trim()); return out; } stack.pop(); cur += c; continue; }
    if (c === ',' && !stack.length) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  return out;
}
// a string or template literal as the text the panel shows; each ${…} becomes a sample number
const literal = a => {
  if (/^'(?:[^'\\]|\\.)*'$/.test(a)) return a.slice(1, -1).replace(/\\(.)/g, '$1');
  if (/^`[\s\S]*`$/.test(a)) { let s = '', d = 0; const t = a.slice(1, -1); for (let i = 0; i < t.length; i++) { if (!d && t[i] === '$' && t[i + 1] === '{') { d = 1; i++; s += '7'; continue; } if (d) { if (t[i] === '{') d++; else if (t[i] === '}') d--; continue; } s += t[i]; } return s; }
  return null;
};
function engineLabels(src) {
  const from = src.search(/  async function run\(dry[,)]/), body = src.slice(from);
  const lineAt = i => src.slice(0, from + i).split('\n').length;
  const cps = [], asks = [];
  for (const m of body.matchAll(/(?<![\w.])checkpoint\(/g)) { const a = callArgs(body, m.index + m[0].length); cps.push({ line: lineAt(m.index), src: a[2], text: literal(a[2] || '') }); }
  for (const m of body.matchAll(/(?<![\w.])ask\(/g)) { const a = callArgs(body, m.index + m[0].length); asks.push({ line: lineAt(m.index), src: a[0], text: literal(a[0] || '') }); }
  const ap = src.slice(src.indexOf('async function askPublish('), src.indexOf('  // "Deck writer"'));
  const apAt = ap.search(/(?<![\w.])checkpoint\(/), apArgs = apAt >= 0 ? callArgs(ap, apAt + 'checkpoint('.length) : [];
  const pub = [{ src: apArgs[2], text: literal(apArgs[2] || '') }];
  // Build on this PC asks for its IDs in localIds, before run()
  const li = src.slice(src.indexOf('  async function localIds('), src.indexOf('  /* the slides */')), lids = [...li.matchAll(/(?<![\w.])checkpoint\(/g)].map(m => { const a = callArgs(li, m.index + m[0].length); return { src: a[2], text: literal(a[2] || '') }; });
  return { cps, asks, pub, lids, shown: [...[...cps, ...lids].map(c => c.text === null ? null : `Continue: ${c.text}`), ...asks.map(a => a.text), ...pub.map(p => p.text === null ? null : `Continue: ${p.text}`)] };
}

(async () => {
  /* ---------- the decks: copies of the fixtures with their own session ID and name ---------- */
  const fx = f => fs.readFileSync(path.join(__dirname, 'fixtures', f));
  const swap = async (bytes, sid, title) => {
    const z = await JSZip.loadAsync(bytes);
    for (const n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) z.file(n, (await z.file(n).async('string')).split(SID_NATIVE).join(sid));
    if (title) z.file('docProps/core.xml', (await z.file('docProps/core.xml').async('string')).replace(/<dc:title>[^<]*<\/dc:title>/, `<dc:title>${title}</dc:title>`));
    return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  };
  const deckQids = async bytes => { const z = await JSZip.loadAsync(bytes); const out = new Set(); for (const n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) for (const m of (await z.file(n).async('string')).matchAll(/question_id:\s*(\d{12})/g)) out.add(m[1]); return [...out]; };
  const deckSlides = async bytes => { const z = await JSZip.loadAsync(bytes); let n = 0; for (const f of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) { const t = await z.file(f).async('string'); if (/slide_id:/.test(t) || /slide_title:\s*Recap</.test(t)) n++; } return n; };

  /* ---------- 1. label table ---------- */
  await step('label table', async () => {
    const L = engineLabels(ENGINE_SRC);
    console.log(`label scanner: ${L.cps.length} checkpoint labels, ${L.asks.length} ask labels, ${L.pub.length} askPublish label`);
    ok(L.cps.length === 20 && L.asks.length === 4 && L.pub.length === 1 && L.lids.length === 1, 'the scanner finds the label of every prompt in run(): 20 checkpoint( (Build on this PC has its own start), 4 ask(, 1 askPublish, 1 for the IDs of Build on this PC (26 in all)', { cp: L.cps.map(c => c.line), ask: L.asks.map(a => a.line) });
    ok(L.shown.every(t => typeof t === 'string' && t.length > 0), 'every label is a string or template literal', [...L.cps, ...L.asks, ...L.pub, ...L.lids].filter(x => x.text === null).map(x => x.src));
    const sim = makeSim(), pg = page({}, sim);
    pg.R.getElementById('d2m-batch').click();
    const B = pg.w.__d2mBatch || {};
    ok(typeof B.classify === 'function' && Array.isArray(B.PROMPTS), 'window.__d2mBatch has classify and PROMPTS', Object.keys(B));
    if (typeof B.classify !== 'function' || !Array.isArray(B.PROMPTS)) return;
    const hits = t => B.PROMPTS.filter(([re]) => re.test(t));
    const bad = L.shown.filter(t => hits(t).length !== 1);
    ok(!bad.length, 'every label in engine.js matches exactly one PROMPTS entry', bad.map(t => `${t} → ${hits(t).length}`));
    const unused = B.PROMPTS.filter(([re]) => !/\^Retry/.test(re.source) && !L.shown.some(t => re.test(t)));
    ok(!unused.length, 'no PROMPTS entry is left without a label in engine.js (the Retry: row comes from attempt())', unused.map(([re]) => re.source));
    ok(B.PROMPTS.every(([re]) => re.source.startsWith('^') && re.source.endsWith('$') && !re.flags.includes('i')), 'every PROMPTS entry is anchored and case-sensitive', B.PROMPTS.map(([re]) => String(re)));
    ok(B.classify('Continue: brand new').cls === 'unknown', "classify('Continue: brand new') is unknown", B.classify('Continue: brand new'));
    ok(B.classify('Retry: Start Export').cls === 'retry' && B.classify('Continue: export MT package').cls === 'ok' && B.classify('Continue: send 5 to QMS').cls === 'ok' && B.classify('Continue: save order & notes').cls === 'auto',
      'classify: a Retry prompt is retry; Export and send N to QMS are OK points; save order & notes is answered', ['Retry: Start Export', 'Continue: export MT package', 'Continue: send 5 to QMS', 'Continue: save order & notes'].map(t => B.classify(t).cls));
    ok(B.classify('continue: start').cls === 'unknown' && B.classify('Continue: start ').cls === 'unknown', 'classify: case and spaces count (no fuzzy match)');
  });

  /* ---------- the batch page driven through its own controls ---------- */
  async function batch(decks, links, sim, opts) {
    const pg = page(decks, sim, opts), w = pg.w, R = pg.R;
    const q = s => R.querySelector(s), qa = s => [...R.querySelectorAll(s)];
    R.getElementById('d2m-batch').click();
    const box = q('#bt-links'); box.value = links.join('\n'); box.dispatchEvent(new w.Event('paste', { bubbles: true }));
    await pause(40); await waitUntil(() => q('#bt-read') && !q('#bt-read').disabled && qa('#bt-table [data-k]').length === links.length, 30000);
    const status = k => { const s = q(`#bt-table [data-k="${k}"] .bt-status`); return s ? s.textContent.trim() : ''; };
    const cell = k => { const s = q(`#bt-table [data-k="${k}"] .bt-build .bt-bs`); return s ? s.textContent.trim() : ''; };
    const detail = k => { const s = q(`#bt-table [data-k="${k}"] .bt-build .bt-bd`); return s ? (s.getAttribute('title') || s.textContent).trim() : ''; };
    const frames = () => [...w.document.querySelectorAll('iframe')].filter(f => /^d2m-deck-/.test(f.name));
    const frame = k => frames().find(f => f.name === 'd2m-deck-' + k);
    const frameRoot = f => { const h = f && f.contentDocument && f.contentDocument.getElementById('d2m-host'); return h ? h.shadowRoot : null; };
    const running = () => frames().filter(f => { const r = frameRoot(f), s = r && r.getElementById('d2m-stop'); return s && !s.disabled; }).length;
    const primary = k => { const r = frameRoot(frame(k)), p = r && [...r.querySelectorAll('#d2m-actions .d2m-btn.primary')].pop(); return p ? p.textContent.trim() : ''; };
    const linesOf = k => { const r = frameRoot(frame(k)); return r ? [...r.querySelectorAll('#d2m-log .d2m-line')].map(d => d.textContent.replace(/\s+/g, ' ').trim()) : []; };
    const buildBtn = () => q('#bt-build');
    const okBlock = t => q(`#bt-attn .bt-ok[data-type="${t}"]`);
    const okLines = t => { const b = okBlock(t); return b ? [...b.querySelectorAll('.bt-okline')].map(x => x.textContent.trim()) : []; };
    const checkAll = async ks => { q('#bt-check').click(); await pause(300); return waitUntil(() => ks.every(k => /^(Ready|Issues)/.test(status(k))) && !q('#bt-check').disabled, 120000); };
    return { ...pg, q, qa, status, cell, detail, frames, frame, frameRoot, running, primary, linesOf, buildBtn, okBlock, okLines, checkAll };
  }
  const once = fn => { let p = null; return () => (p = p || fn()); };

  /* ---------- scenario A: two decks with no draft and one deck on Skip ---------- */
  const SID_1 = '101010101010', SID_2 = '202020202020', SID_3 = '303030303030';
  const ID1 = 'deck1AAAAAAAAAAAAAAAAAAAAA', ID2 = 'deck2BBBBBBBBBBBBBBBBBBBBB', ID3 = 'deck3CCCCCCCCCCCCCCCCCCCCC';
  const runA = once(async () => {
    const base = fx('deck.pptx'), QIDS = await deckQids(base), NSL = await deckSlides(base);
    const decks = { [ID1]: await swap(base, SID_1, 'EG_G04_T1_English_S06_Regular'), [ID2]: await swap(base, SID_2, 'EG_G04_T1_English_S08_Regular'), [ID3]: await swap(base, SID_3, 'EG_G04_T1_English_S09_Regular') };
    // row 3's session has a part-built draft from its deck, so its choice is Skip (the default)
    const sim = makeSim({ [SID_3]: { items: [{ kind: 'slide', slideId: 'SLD000000001' }, { kind: 'question', questionId: QIDS[0], role: 'practice' }] } });
    const b = await batch(decks, [link(ID1), link(ID2), link(ID3)], sim);
    const o = { b, NSL, seen: { 1: new Set(), 2: new Set(), 3: new Set() }, maxRunning: 0 };
    const choice3 = b.q('#bt-table [data-k="3"] select.bt-choice');
    o.choice3 = choice3 ? choice3.value : null;
    o.beforeCheck = b.buildBtn() ? { exists: true, disabled: b.buildBtn().disabled } : { exists: false };
    o.checked = await b.checkAll([1, 2]);
    o.statuses = [b.status(1), b.status(2)];
    o.afterCheck = b.buildBtn() ? { exists: true, disabled: b.buildBtn().disabled, title: b.buildBtn().title } : { exists: false };
    if (!b.buildBtn() || b.buildBtn().disabled) return o;
    // a row read again after its check needs a new check: Read decks again → Build all off; Check all → on again
    b.q('#bt-read').click(); await pause(40); await waitUntil(() => !b.q('#bt-read').disabled && b.qa('#bt-table [data-k]').length === 3, 30000);
    o.afterReread = { disabled: b.buildBtn().disabled, title: b.buildBtn().title };
    o.rechecked = await b.checkAll([1, 2]);
    o.afterRecheck = { disabled: b.buildBtn().disabled };
    if (b.buildBtn().disabled) return o;
    o.mark = b.all.length;
    b.buildBtn().click();
    o.clickedAt = Date.now();
    // until both decks wait at Export (or the run ends): note the Build column, the frames running at once, the OK block
    const sample = () => { o.maxRunning = Math.max(o.maxRunning, b.running()); for (const k of [1, 2, 3]) o.seen[k].add(b.cell(k)); };
    const parked = () => [1, 2].every(k => /^Waiting at Export/.test(b.cell(k)));
    const ended = () => [1, 2].every(k => /^(Exported|Stopped|Waiting for Graphic)/.test(b.cell(k)));
    await waitUntil(() => { sample(); if (parked() && b.okBlock('export') && !o.okSeenAt) { o.okSeenAt = Date.now(); o.primariesAtOk = [b.primary(1), b.primary(2)]; o.okLinesAtOk = b.okLines('export'); } return (parked() && (b.okBlock('export') || Date.now() - o.clickedAt > 20000)) || ended(); }, 120000);
    sample();
    o.parked = parked();
    o.exportPostsBeforeOk = b.all.slice(o.mark).filter(c => c.frame !== 'top' && /^POST SAT\/new-session\/export\b/.test(c.line)).length;
    o.okBlocksBefore = b.qa('#bt-attn .bt-ok').map(x => x.dataset.type);
    const go = b.okBlock('export') && b.okBlock('export').querySelector('button.b.build');
    o.okButton = go ? { text: go.textContent.trim(), disabled: go.disabled } : null;
    if (go && !go.disabled) {
      o.okClicks = 1; go.click();
      o.afterClick = { text: go.textContent.trim(), disabled: go.disabled };
      await waitUntil(() => { sample(); return ended(); }, 120000);
      await waitUntil(() => !b.q('#bt-check').disabled, 5000);
      sample();
    }
    o.final = [b.cell(1), b.cell(2), b.cell(3)];
    o.dl = [1, 2, 3].map(k => { const a = b.q(`#bt-table [data-k="${k}"] .bt-build a.bt-dl:not(.bt-pdf)`); return a ? [a.getAttribute('href'), a.getAttribute('download')] : null; });
    o.pdf = [1, 2, 3].map(k => { const a = b.q(`#bt-table [data-k="${k}"] .bt-build a.bt-pdf`); return a ? [a.getAttribute('href'), a.getAttribute('download')] : null; });
    o.sids = [1, 2, 3].map(k => (b.q(`#bt-table [data-k="${k}"] .bt-sid`) || {}).textContent || '');
    o.finalDetail = [b.detail(1), b.detail(2), b.detail(3)];
    o.logs = [b.linesOf(1), b.linesOf(2)];
    o.okBlocksAfter = b.qa('#bt-attn .bt-ok').map(x => x.dataset.type);
    o.msg = b.q('#bt-msg').textContent;
    o.summary = b.q('#bt-report').textContent;
    o.buildAfter = b.buildBtn() ? b.buildBtn().disabled : null;
    o.styleLeft = b.frames().filter(f => { const r = b.frameRoot(f); return r && r.getElementById('d2m-batch-drive'); }).map(f => f.name);
    o.runs = JSON.parse(b.w.localStorage.getItem('d2m-runs') || '{}');
    return o;
  });

  await step('D-15', async () => {
    const o = await runA();
    ok(o.choice3 === 'skip', 'set-up: row 3 has a draft from its deck, choice Skip', o.choice3);
    ok(o.beforeCheck.exists && o.beforeCheck.disabled, 'Build all (#bt-build) is there and disabled before Check all', o.beforeCheck);
    ok(o.checked && o.statuses.every(s => /^Ready/.test(s)), 'Check all: rows 1 and 2 Ready', o.statuses);
    ok(o.afterCheck.exists && !o.afterCheck.disabled, 'Build all is enabled once Check all gave both rows to build a Ready result', o.afterCheck);
    ok(o.afterReread && o.afterReread.disabled && /^Check all first/.test(o.afterReread.title), 'Read decks again after the check: Build all is disabled again (“Check all first…”)', o.afterReread);
    ok(o.rechecked && o.afterRecheck && !o.afterRecheck.disabled, 'a new Check all enables it again', o.afterRecheck);
  });
  await step('parallel', async () => {
    const o = await runA(), b = o.b;
    ok(o.mark !== undefined, 'Build all was pressed');
    if (o.mark === undefined) return;
    ok(o.maxRunning >= 2, 'both decks build at the same time (two frames\' Stop enabled at one moment)', o.maxRunning);
    for (const [k, sid] of [[1, SID_1], [2, SID_2]]) {
      const mine = b.all.slice(o.mark).filter(c => c.frame === 'd2m-deck-' + k);
      const posts = mine.filter(c => /^POST /.test(c.line)), withSid = posts.filter(c => /\s\d{12}$/.test(c.line));
      ok(posts.some(c => /^POST SAT\/new-session\/open /.test(c.line)) && posts.some(c => /^POST SAT\/new-session\/slide-widget\/save /.test(c.line)), `frame d2m-deck-${k} really builds (open, slide saves)`, posts.slice(0, 5).map(c => c.line));
      ok(withSid.length > 0 && withSid.every(c => c.line.endsWith(' ' + sid)), `every POST from frame d2m-deck-${k} that names a session names its own (${sid})`, withSid.filter(c => !c.line.endsWith(' ' + sid)).map(c => c.line));
    }
    ok(!b.all.slice(o.mark).some(c => c.frame === 'top' && /^POST /.test(c.line)), 'the batch page itself sends no POST (no Clear row here)', b.all.slice(o.mark).filter(c => c.frame === 'top' && /^POST /.test(c.line)).map(c => c.line));
  });
  await step('Skip', async () => {
    const o = await runA(), b = o.b;
    if (o.mark === undefined) return ok(false, 'Build all was pressed');
    const after = b.all.slice(o.mark);
    ok(!after.some(c => c.frame === 'd2m-deck-3'), 'the Skip row\'s frame makes no call after Build all (its Build is never clicked)', after.filter(c => c.frame === 'd2m-deck-3').map(c => c.line).slice(0, 5));
    ok(!after.some(c => /^POST /.test(c.line) && c.line.endsWith(' ' + SID_3)), 'no POST carries the Skip row\'s session ID', after.filter(c => c.line.endsWith(' ' + SID_3)).map(c => c.line));
    ok(!after.some(c => c.line.endsWith(' ' + SID_3)), 'no request at all (GET or POST, any frame or the page) carries the Skip row\'s session ID (the D-16 re-read leaves it alone)', after.filter(c => c.line.endsWith(' ' + SID_3)).map(c => c.line));
    ok([...o.seen[3]].every(t => t === 'Skipped'), 'the Skip row\'s Build cell reads Skipped all along', [...o.seen[3]]);
    ok(!o.runs[SID_3], 'no run record was written for the Skip row\'s session', o.runs[SID_3]);
  });
  await step('status', async () => {
    const o = await runA();
    if (o.mark === undefined) return ok(false, 'Build all was pressed');
    for (const k of [1, 2]) {
      const s = [...o.seen[k]];
      ok(s.some(t => t === 'Building' || t === 'Starting…'), `row ${k}: the Build cell shows Starting… / Building while it builds`, s);
      ok(s.includes('Waiting at Export'), `row ${k}: the Build cell shows Waiting at Export while it waits for the OK`, s);
    }
    ok(o.parked, 'both decks wait at Export (no OK given yet)');
  });
  await step('one Export OK', async () => {
    const o = await runA();
    if (o.mark === undefined) return ok(false, 'Build all was pressed');
    ok(o.exportPostsBeforeOk === 0, 'no Export POST from any frame before the Export OK is clicked', o.exportPostsBeforeOk);
    ok(!!o.okSeenAt && o.primariesAtOk.every(p => p === 'Continue: export MT package'), 'the OK block for Export lists both decks when both wait at Export', o.primariesAtOk);
    ok(JSON.stringify(o.okBlocksBefore) === '["export"]', 'one OK block is open: Export', o.okBlocksBefore);
    ok(o.okLinesAtOk && o.okLinesAtOk.length === 2 && /^S06: /.test(o.okLinesAtOk[0]) && /^S08: /.test(o.okLinesAtOk[1]), 'the Export block lists both decks by their short name (S06, S08)', o.okLinesAtOk);
    ok(o.okButton && o.okButton.text === 'Export ready decks (2)' && !o.okButton.disabled, 'its button reads “Export ready decks (2)”', o.okButton);
    ok(o.afterClick && o.afterClick.disabled, 'after the click the button is disabled', o.afterClick);
    ok(o.final[0].startsWith('Exported – package ') && o.final[1].startsWith('Exported – package '), 'one click: both rows end Exported', o.final);
    ok([0, 1].every(i => o.dl[i] && o.dl[i][0] === `/session-authoring-tool/api/session/download-mt?sessionId=${o.sids[i]}&t=` + o.dl[i][0].split('&t=')[1] && o.dl[i][1] === o.sids[i] + '_mt.zip') && !o.final[2].startsWith('Exported') === !o.dl[2], 'v1.37.0: each exported row has its own Download MT package link (its session ID), a row not exported has none', [o.dl, o.sids, o.final[2]]);
    ok([0, 1].every(i => o.pdf[i] && o.pdf[i][0] === `/session-authoring-tool/api/session/download-pdf?sessionId=${o.sids[i]}&t=` + o.pdf[i][0].split('&t=')[1] && o.pdf[i][1] === o.sids[i] + '.pdf') && !o.final[2].startsWith('Exported') === !o.pdf[2], 'v1.37.3: each exported row has its own Download PDF link (its session ID), a row not exported has none', [o.pdf, o.sids, o.final[2]]);
    ok(o.logs.every((lines,i) => {
      const verdict = lines.find(l => /^Validation of /.test(l));
      return o.final[i].includes(verdict ? verdict.includes(': INVALID') ? 'INVALID' : 'VALID' : 'not checked');
    }), 'each exported row agrees with its own validation log', o.finalDetail);
    ok(o.logs.every(l => l.includes(DONE_LINE)), `both frames' logs have “${DONE_LINE}”`, o.logs.map(l => l.slice(-2)));
    ok(!o.okBlocksAfter.length, 'no OK block is left open after the batch', o.okBlocksAfter);
    ok(o.msg === 'Batch ended.' && /^2 exported(?: \([^)]+\))?, 1 skipped\./.test(o.summary), 'the end message counts 2 exported and 1 skipped', o.msg);
    ok(o.buildAfter === true, 'Build all stays disabled after the batch (a new Check all is needed)', o.buildAfter);
    ok(!o.styleLeft.length, 'the #d2m-batch-drive style is removed from every frame when its run ends', o.styleLeft);
    ok(o.runs[SID_1] && o.runs[SID_1].exported === true && o.runs[SID_2] && o.runs[SID_2].exported === true && o.runs[SID_1].deck === link(ID1) && o.runs[SID_2].deck === link(ID2), 'd2m-runs: each session has its own record, exported, with its own deck', { a: o.runs[SID_1], b: o.runs[SID_2] });
  });

  /* ---------- scenario B: a deck that goes to Graphic, and a deck shown a prompt the batch doesn't know ---------- */
  const SID_N = '505050505050', SID_G = '606060606060';
  const IDN = 'deckNNNNNNNNNNNNNNNNNNNNNN', IDG = 'deckGGGGGGGGGGGGGGGGGGGGGG';
  const runB = once(async () => {
    const decks = { [IDN]: await swap(fx('deck.pptx'), SID_N, 'EG_G04_T1_English_S10_Regular'), [IDG]: await swap(fx('deck-unknown.pptx'), SID_G, 'EG_G04_T1_English_S11_Regular') };
    // deck-unknown's picture is not in the library and the session refuses it without a hash, so it becomes a Graphic placeholder
    const sim = makeSim({ [SID_G]: { needsHash: true } });
    const b = await batch(decks, [link(IDN), link(IDG)], sim);
    const o = { b, seen: { 1: new Set(), 2: new Set() }, fakeClicks: 0 };
    o.checked = await b.checkAll([1, 2]);
    o.statuses = [b.status(1), b.status(2)];
    for (const k of [1, 2]) { const t = b.q(`#bt-table [data-k="${k}"] input.bt-anyway`); if (t) { t.checked = true; t.dispatchEvent(new b.w.Event('change', { bubbles: true })); } }
    if (!b.buildBtn() || b.buildBtn().disabled) { o.notStarted = b.buildBtn() ? b.buildBtn().title : 'no #bt-build'; return o; }
    o.mark = b.all.length;
    b.buildBtn().click();
    const sample = () => { for (const k of [1, 2]) o.seen[k].add(b.cell(k)); };
    await waitUntil(() => { sample(); return (b.okBlock('graphic') && b.okBlock('export')) || [1, 2].every(k => /^(Exported|Stopped|Waiting for Graphic)/.test(b.cell(k))); }, 120000);
    o.primaries = [b.primary(1), b.primary(2)];
    o.graphicLines = b.okLines('graphic'); o.exportLines = b.okLines('export');
    o.graphicPostsBefore = b.all.slice(o.mark).filter(c => /^POST SAT\/new-session\/images\/send-to-graphic\b/.test(c.line)).length;
    const gb = b.okBlock('graphic') && b.okBlock('graphic').querySelector('button.b.build');
    o.graphicButton = gb ? gb.textContent.trim() : null;
    if (gb) { gb.click(); await waitUntil(() => { sample(); return /^(Exported|Stopped|Waiting for Graphic)/.test(b.cell(2)); }, 60000); }
    o.final2 = b.cell(2); o.detail2 = b.detail(2); o.log2 = b.linesOf(2);
    o.graphicPosts = b.all.slice(o.mark).filter(c => /^POST SAT\/new-session\/images\/send-to-graphic\b/.test(c.line)).map(c => c.line);
    // deck 1 still waits at Export: the engine shows a prompt this batch doesn't know (as ask() builds one: Stop, then the primary)
    o.cell1Before = b.cell(1);
    const f1 = b.frame(1), r1 = b.frameRoot(f1);
    if (r1 && /^Waiting at Export/.test(b.cell(1))) {
      const a = r1.getElementById('d2m-actions'), fd = f1.contentDocument;
      a.innerHTML = '';
      const st = fd.createElement('button'); st.textContent = 'Stop'; st.className = 'd2m-btn';
      const go = fd.createElement('button'); go.textContent = 'Continue: brand new'; go.className = 'd2m-btn primary'; go.onclick = () => { o.fakeClicks++; };
      a.appendChild(st); a.appendChild(go);
      o.injected = true;
      await waitUntil(() => { sample(); return /^(Exported|Stopped|Waiting for Graphic)/.test(b.cell(1)) && r1.getElementById('d2m-stop').disabled; }, 60000);
    }
    await waitUntil(() => !b.q('#bt-check').disabled, 5000);
    o.final1 = b.cell(1); o.detail1 = b.detail(1); o.stop1 = r1 ? r1.getElementById('d2m-stop').disabled : null;
    o.exportPosts1 = b.all.slice(o.mark).filter(c => c.frame === 'd2m-deck-1' && /^POST SAT\/new-session\/export\b/.test(c.line)).length;
    o.okBlocksAfter = b.qa('#bt-attn .bt-ok').map(x => x.dataset.type);
    o.msg = b.q('#bt-msg').textContent;
    o.summary = b.q('#bt-report').textContent;
    return o;
  });
  await step('Graphic', async () => {
    const o = await runB();
    ok(o.checked && /^Ready/.test(o.statuses[0]) && o.statuses[1] === 'Issues', 'set-up: Check all: row 1 Ready, the Graphic deck Issues (its picture is not in the library), build anyway ticked on it (D-10)', o.statuses);
    if (o.mark === undefined) return ok(false, 'Build all was pressed', o.notStarted);
    ok(o.primaries[1] === 'Continue: send to Graphic', 'the Graphic deck reaches “Continue: send to Graphic” and waits there', o.primaries);
    ok(o.graphicPostsBefore === 0, 'no send-to-graphic POST before the Graphic OK is clicked', o.graphicPostsBefore);
    ok(o.graphicLines.length === 1 && /^S11: /.test(o.graphicLines[0]), 'the OK block “Send to Graphic” lists the Graphic deck only', o.graphicLines);
    ok(o.exportLines.length === 1 && /^S10: /.test(o.exportLines[0]), 'the Export block lists the other deck at the same time', o.exportLines);
    ok(o.graphicButton === 'Send to Graphic', 'the Graphic OK button reads “Send to Graphic”', o.graphicButton);
    ok(o.graphicPosts.length === 1 && o.graphicPosts[0].endsWith(' ' + SID_G), 'after the click: one send-to-graphic POST, for the Graphic deck\'s session', o.graphicPosts);
    ok(o.final2 === 'Waiting for Graphic' && /Continue/.test(o.detail2), 'the Graphic deck ends Waiting for Graphic (finish it later with Continue…)', [o.final2, o.detail2]);
    ok(o.log2.some(l => GFX_LINE.test(l)), 'its frame log has the engine\'s “Stopped before Export … waiting for Graphic.” line', o.log2.slice(-3));
    ok([...o.seen[2]].includes('Waiting at Send to Graphic'), 'its Build cell showed “Waiting at Send to Graphic” while it waited', [...o.seen[2]]);
  });
  await step('unknown prompt', async () => {
    const o = await runB();
    if (o.mark === undefined) return ok(false, 'Build all was pressed', o.notStarted);
    ok(o.injected, 'set-up: deck 1 waits at Export and its frame shows the prompt “Continue: brand new”', o.cell1Before);
    ok(o.final1 === 'Stopped at an unknown checkpoint', 'the deck ends “Stopped at an unknown checkpoint”', o.final1);
    ok(/Continue: brand new/.test(o.detail1) && /finish the deck with Continue/.test(o.detail1), 'its detail names the label and says to finish it with Continue…', o.detail1);
    ok(o.fakeClicks === 0, 'the unknown prompt\'s button was never clicked', o.fakeClicks);
    ok(o.stop1 === true, 'the deck\'s run has ended (its Stop is disabled: no prompt left waiting)', o.stop1);
    ok(o.exportPosts1 === 0, 'the stopped deck made no Export POST', o.exportPosts1);
    ok(!o.okBlocksAfter.length, 'no OK block is left open (the Export block went with the stopped deck)', o.okBlocksAfter);
    ok(/^1 waiting for Graphic, 1 stopped\./.test(o.summary), 'the end message: 1 waiting for Graphic, 1 stopped', o.msg);
  });

  async function pair(a, b, moves = false, tm = true, bad = false) {
    const fixture = async (name, sid) => swap(typeof name === 'object' ? await variant(name) : fx(name + '.pptx'), sid, sid === SID_1 ? 'S01' : 'S02');
    const decks = { [ID1]: await fixture(a, SID_1), [ID2]: await fixture(b, SID_2) };
    // moves: true = 999900001111 is in another section (a move); an object = that question → section map itself
    const sim = makeSim({}, moves && typeof moves === 'object' ? moves : moves ? { ...QS, '999900001111': OTHER } : QS, bad);
    const x = await batch(decks, [link(ID1), link(ID2)], sim, { tm, bridge: true });
    await x.checkAll([1, 2]);
    for (const t of x.qa('input.bt-anyway')) { t.checked = true; t.dispatchEvent(new x.w.Event('change', { bubbles: true })); }
    if (x.buildBtn().disabled) throw Error(x.buildBtn().title);
    const until = async f => {
      if (!await waitUntil(() => f() || [1, 2].some(k => /^Stopped/.test(x.cell(k))), 5500) || !f())
        throw Error(JSON.stringify([1, 2].map(k => [x.primary(k), x.detail(k), x.linesOf(k).slice(-2)])));
    };
    const click = t => x.okBlock(t).querySelector('button').click();
    const hold = () => {
      let release;
      x.ctl.gate['d2m-deck-2'] = { re: /export\/pptx/, p: new Promise(resolve => { release = resolve; }) };
      return release;
    };
    return Object.assign(x, { sim, until, click, hold, replace: async (name, sid = SID_2) => { decks[ID2] = await fixture(name, sid); } });
  }

  const rowStop = (b,k) => b.q(`#bt-table [data-k="${k}"] .bt-stop`);
  const reportKey = 'd2m-batch-report';
  for (const mode of ['results','missing','interrupt','offline']) await step('report ' + mode, async () => {
    const b = await pair('deck','deck');
    try {
      b.buildBtn().click();
      await b.until(() => b.okLines('export').length === 2);
      const problems = Array.from({length:65}, (_,i) => 'خطأ "' + i + '"\n' + 'x'.repeat(140));
      for (const k of [1,2]) {
        const w = b.frame(k).contentWindow, R = b.frameRoot(b.frame(k));
        const errors = k === 2 ? problems : [];
        w.__d2m.validation = {status:'valid', steps:[]};
        if (mode === 'missing') {
          if (k === 1) w.MMTValidate = w.MTValidate = null;
          else { const fetch = w.fetch; w.fetch = (url, opts) => String(url).includes("download-mt") ? Promise.resolve({ok:false,status:503}) : fetch(url,opts); }
          continue;
        }
        w.MMTValidate.validateMtZip = async () => {
          if (mode === 'interrupt') {
            if (k === 1) R.getElementById('d2m-stop').click();
            else b.q('#bt-table [data-k="2"] .bt-stop')?.click();
          }
          if (mode === 'offline') {
            const line = w.document.createElement('div');
            line.className = 'd2m-line warn'; line.textContent = 'API checks not run (section not usable yet)';
            R.getElementById('d2m-log').append(line);
          }
          return {session_id:k === 1 ? SID_1 : SID_2, status: errors.length ? 'invalid':'valid', errors, steps:[['Package',errors]]};
        };
        w.MTValidate.validateMtZip = async () => ({errors:[]});
      }
      if (mode === 'missing') {
        const set = b.w.Storage.prototype.setItem;
        b.w.Storage.prototype.setItem = function (k,v) { if (k === reportKey) throw Error('full'); return set.call(this,k,v); };
      }
      b.click('export');
      await waitUntil(() => b.q('#bt-stopall').hidden, 8000);
      const bar = b.q('#bt-report');
      ok(!!bar && !bar.hidden && b.q('#bt-msg').textContent === 'Batch ended.', 'report visible on completion', [b.cell(1),b.cell(2)]);
      if (mode === 'missing') {
        ok([1,2].every(k => b.cell(k) === 'Exported – package not checked') && /validator/.test(b.detail(1)) && /503/.test(b.detail(2)), 'missing validator and failed download ignore stale validation', [b.detail(1),b.detail(2)]);
        ok(bar?.querySelector('a[download]') && /Download it now/.test(bar.textContent), 'storage failure retains download');
        return;
      }
      const raw = b.w.localStorage.getItem(reportKey), report = JSON.parse(raw);
      if (mode === 'interrupt') {
        ok(report?.rows.every(r => r.package_validation === 'not checked' && /stopped before/.test(r.reason)), 'frame and row stops discard late verdicts', report?.rows.map(r => r.reason));
        return;
      }
      if (mode === 'offline') {
        ok(b.cell(1) === 'Exported – package VALID, API checks not run' && /1 with API checks not run/.test(bar.textContent), 'offline VALID is distinct', b.cell(1));
        return;
      }
      ok(b.cell(1) === 'Exported – package VALID' && b.cell(2) === 'Exported – package INVALID, 65 issues' && !!b.q('.bt-bs.invalid'), 'exact package verdicts', [b.cell(1),b.cell(2)]);
      ok(bar?.textContent.includes('2 exported (1 package INVALID).') && report?.rows[1].issue_text.includes(problems[64]), 'summary and uncut issue 65');
      ok(b.qa('#bt-table [data-k="2"] .bt-build .bt-bd').length === 65 && !b.qa('#bt-table [data-k="2"] .bt-bd').some(x => x.textContent.endsWith('…')), 'v1.38.0: every package issue is listed, none cut', b.qa('#bt-table [data-k="2"] .bt-bd').length);
      ok(b.q('#bt-table [data-k="2"] .bt-build').textContent.includes(problems[64]), 'the last issue is there without pressing Show');
      const next = page({},makeSim({}, QS),{tm:true,bridge:true});
      try {
        report.rows[0].deck = '  =1+1';
        next.w.localStorage.setItem(reportKey,JSON.stringify(report));
        next.R.getElementById('d2m-batch').click();
        const saved = next.R.querySelector('#bt-report'), a = saved.querySelector('a');
        ok(/Last batch report/.test(saved.textContent) && /^batch_report_\d{4}-\d\d-\d\d_\d{4}\.csv$/.test(a.download),'dated CSV after reopening');
        const csv = decodeURIComponent(a.href.split(',').slice(1).join(','));
        const rows = [[]];
        for (const m of csv.slice(1).matchAll(/"((?:[^"]|"")*)"(\r\n|,|$)/g)) {
          rows.at(-1).push(m[1].replace(/""/g,'"'));
          if (m[2] === '\r\n') rows.push([]);
        }
        const keys = 'deck deck_link session_id grade_term status stopped_at reason graphic_done package_validation issues issue_text date_time'.split(' ');
        ok(csv.startsWith('\uFEFF') && JSON.stringify(rows[0]) === JSON.stringify(keys) && rows.length === 3 && report.rows.every((r,i) => keys.every((k,j) => rows[i+1][j] === (i===0 && !j ? "'" : '') + r[k])), 'CSV round trips every field including formulas, quotes, Unicode and newlines');
      } finally { next.w.close(); }
    } finally { b.w.close(); }
  });
  await step('report Graphic and unfinished export', async () => {
    const b = await pair('deck','deck');
    try {
      const stopWith = async messages => {
        b.buildBtn().click();
        await b.until(() => b.okBlock('export'));
        messages.forEach((text,i) => {
          const R = b.frameRoot(b.frame(i+1)), line = R.host.ownerDocument.createElement('div');
          line.className = 'd2m-line'; line.textContent = text;
          R.getElementById('d2m-log').append(line);
        });
        b.q('#bt-stopall').click();
        await waitUntil(() => b.q('#bt-stopall').hidden, 5000);
        return JSON.parse(b.w.localStorage.getItem(reportKey));
      };
      const first = await stopWith(['Stopped before Export: some template slides have no picture yet. Press Continue again later.',
        'Stopped before Export: some slides did not recompile. Press Continue again later.']);
      ok(first.rows[0].status === 'Waiting for Graphic' && first.rows[1].stopped_at === 'fetch images', 'only confirmed missing pictures wait for Graphic');
      // Restore both simulated drafts to the empty state seen by the first check.
      delete b.sim.S[SID_1]; delete b.sim.S[SID_2];
      await b.checkAll([1,2]);
      ok(b.q('#bt-report').textContent.startsWith('Last batch report') && b.w.localStorage.getItem(reportKey) === JSON.stringify(first), 'check keeps previous report');
      const second = await stopWith(['Exporting… 1/2', 'Export finished and published.']);
      ok(second.rows[0].stopped_at === 'Export' && /already started/.test(second.rows[0].reason) &&
        second.rows[1].package_validation === 'not checked' && /Stopped after the Export/.test(second.rows[1].reason), 'second report replaces first and distinguishes unfinished Export from interrupted check');
    } finally { b.w.close(); }
  });
  async function continuation(modes, run) {
    const decks = {}, seed = {}, records = {}, keys = {}, ids = [], links = [];
    const sim = makeSim(), slideId = 'SLD900000001';
    sim.graphics = {};
    for (const [i,mode] of modes.entries()) {
      const sid = String(700000000001+i), id = ID1+i, tag = 'S0'+(i+1), url = link(id);
      ids.push(sid); links.push(url);
      decks[id] = await swap(fx(['A','B','added'].includes(mode) ? 'deck-new.pptx' : 'deck.pptx'),sid,tag);
      const items = [{kind:'slide',slideId}];
      if (['A','B','C','fail','bad'].includes(mode)) {
        const qid = ['A','B'].includes(mode) ? '555500000001' : '777788889999';
        if (mode !== 'B') items.push({kind:'question',questionId:qid,role:'practice'});
        keys['d2m-ids:'+sid+':'+id] = {new01:{id:qid,jobId:mode==='bad'?'odd':'700000000123'}};
        delete sim.Q[qid];
        if (mode==='fail') sim.qmsFailure = qid;
      }
      if (mode==='added') items.push({kind:'question',questionId:'777788889999',role:'example'});
      seed[sid] = {items:mode==='empty'?[]:items,status:mode==='exported'?'exported':'draft'};
      if (mode!=='paste') records[sid] = {deck:url,deckName:tag,outcome:'waiting for Graphic',at:Date.now()-i*10000,
        graphicSent:mode==='lost'?null:1,graphicSlides:['fetch','failed','pending','fetched','recompile'].includes(mode)?[slideId]:[],graphicFetched:mode==='fetched'?2:null};
      sim.graphics[tag] = mode==='paste'?'none':mode==='ready'?'open':'done';
    }
    Object.assign(sim.S,makeSim(seed).S);
    const b = await batch(decks,links.length===1?[...links,link(ID2)]:links,sim,{tm:true,bridge:true});
    try {
      b.q('#bt-back').click();
      bridgeIn(b.w,sim,b.pub);
      const store = b.w.localStorage;
      store.setItem('d2m-runs',JSON.stringify(records));
      for (const [key,data] of Object.entries(keys)) store.setItem(key,JSON.stringify(data));
      store.setItem('d2m-last-url','keep');
      b.R.getElementById('d2m-batch').click();
      if (modes.includes('paste')) {
        const box = b.q('#bt-gfx-links'); box.value=links[modes.indexOf('paste')]; box.dispatchEvent(new b.w.Event('change'));
      }
      const start = b.q('#bt-cont');
      if (!start) throw Error('Continue batch missing');
      await waitUntil(() => b.qa('#bt-gfx-table input:enabled').length === modes.length,3000);
      for (let i=0;i<modes.length;i++) b.qa('#bt-gfx-table input')[i].click();
      ok(!start.disabled,'Continue batch enabled for selected rows');
      for (const [i,m] of modes.entries()) {
        if (m==='open' || m==='ready' || m==='changed') sim.graphics['S0'+(i+1)] = m==='open'?'open':m==='changed'?'none':'done';
        if (m==='recompile') sim.recompileFail=true;
        if (m==='failed' || m==='pending') sim.fetchResult = {[m]:1};
      }
      const posts = () => b.all.filter(x => /^POST /.test(x.line));
      const ended = () => b.q('#bt-stopall').hidden;
      const until = async f => { if (!await waitUntil(f,8000)) throw Error(JSON.stringify(ids.map((_,i)=>[b.cell(i+1),b.detail(i+1),b.primary(i+1)]))); };
      if (modes[0]==='tab') store.setItem('session-builder.last-active-session-id',ids[0]);
      if (modes[0]==='drift') decks[ID1+'0']=await swap(fx('deck.pptx'),SID_2,'S01');
      start.click(); start.click();
      await run({...b,sim,ids,posts,ended,until,store});
      await until(ended);
      ok(store.getItem('d2m-last-url')==='keep' && b.q('#bt-check').disabled && b.buildBtn().disabled && !b.q('.bt-recheck'),'Continue preserves single link and locks old controls');
      const p = JSON.parse(store.getItem(reportKey));
      if (modes.length===5) {
        b.q('#bt-read').click(); await until(()=>!b.q('#bt-read').disabled);
        ok(!b.q('#bt-check').disabled,'Read decks again restores Build table');
      }
      ok(p.kind==='continue' && p.rows.length===ids.length,'Continue report has every row');
    } finally { b.w.close(); }
  }
  await step('CONT export three while one waits for Graphics', () => continuation(['ready','ready','open','ready'], async b => {
    await b.until(() => b.okLines('export').length === 3);
    const edit = b.q('#bt-table [data-k="1"] .bt-edit');
    const root = edit.getRootNode();
    edit.click();
    ok(b.okLines('export').length === 2 && root.querySelector('#rv-sidin')?.value === b.ids[0], 'editor holds only its own deck');
    b.q('#bt-table [data-k="1"] .bt-edit').getRootNode().querySelector('#rv-close').click();
    ok(b.q('#bt-table [data-k="1"] .bt-preview') && b.okLines('export').length === 3, 'return restores the batch and its previews');
    // v1.41.0 Edit on a question in a deck's preview: that deck's frame asks the batch page, which opens it as Edit slides does
    const ask = (k, sid) => b.w.dispatchEvent(new b.w.MessageEvent('message', { source: b.frame(k).contentWindow, origin: b.w.location.origin, data: { __d2m: 'edit-question', sid, qid: '777788880000' } }));
    ask(1, b.ids[1]);
    ok(!root.querySelector('#d2m-rv') && b.okLines('export').length === 3, 'v1.41.0: a frame can open its own session only');
    ask(2, b.ids[1]);
    ok(b.okLines('export').length === 2 && root.querySelector('#rv-sidin')?.value === b.ids[1] && !b.okLines('export').some(l => l.includes(b.ids[1])), 'v1.41.0: Edit in a preview opens that deck and holds its Export', b.okLines('export'));
    root.querySelector('#rv-close').click(); ok(b.okLines('export').length === 3, 'v1.41.0: closed: it can be exported again');
    b.store.setItem('d2m-fixes:' + b.ids[0], JSON.stringify({ 777788880000: { state: 'saved', content: { parts: [] }, before: { parts: [] } } }));
    b.q('#bt-table [data-k="1"] .bt-edit').click(); root.querySelector('#rv-close').click();
    ok(b.okLines('export').length === 2 && /question fix/i.test(b.detail(1)) && b.q('#bt-table [data-k="1"] .bt-edit'), 'v1.41.0: a question fix not finished: that deck is not exported with the others, and says why', [b.okLines('export'), b.detail(1)]);
    b.store.removeItem('d2m-fixes:' + b.ids[0]); b.q('#bt-table [data-k="1"] .bt-edit').click(); root.querySelector('#rv-close').click(); ok(b.okLines('export').length === 3, 'v1.41.0: finished: it can be');
    // it finishes after that window is closed: the page notices by itself
    b.store.setItem('d2m-fixes:' + b.ids[0], JSON.stringify({ 777788880000: { state: 'saved', content: { parts: [] }, before: { parts: [] } } })); b.w.dispatchEvent(new b.w.Event('d2m-fixes')); const n2 = b.okLines('export').length;
    b.store.removeItem('d2m-fixes:' + b.ids[0]); b.w.dispatchEvent(new b.w.Event('d2m-fixes')); ok(n2 === 2 && b.okLines('export').length === 3, 'v1.41.0: finished after the window is closed: offered again', [n2, b.okLines('export').length]);
    b.q('#bt-table [data-k="1"] .bt-preview').click();
    ok(b.frame(1).style.left === '0px' && b.frame(1).contentDocument.getElementById('d2m-frame-back'), 'preview brings its deck frame on screen');
    b.frame(1).contentDocument.getElementById('d2m-frame-back').click();
    // a fix saved just as Export is pressed: that deck is not exported with this OK, and is asked about again
    b.store.setItem('d2m-fixes:' + b.ids[0], JSON.stringify({ 777788880000: { state: 'saved', content: { parts: [] }, before: { parts: [] } } }));
    b.okBlock('export').querySelector('button').click();
    await b.until(() => [2,4].every(k => b.cell(k).startsWith('Exported')) && /question fix/i.test(b.detail(1)));
    ok(!b.cell(1).startsWith('Exported') && !b.okLines('export').length, 'v1.41.0: a fix saved as Export is pressed: that deck waits for a new OK', [b.cell(1), b.detail(1)]);
    b.store.removeItem('d2m-fixes:' + b.ids[0]); b.w.dispatchEvent(new b.w.Event('d2m-fixes')); ok(b.okLines('export').length === 1, 'v1.41.0: and is offered when the fix is finished', b.okLines('export'));
    b.okBlock('export').querySelector('button').click();
    await b.until(b.ended);
    ok([1,2,4].every(k => b.cell(k).startsWith('Exported')) && b.cell(3).includes('Waiting for Graphic'), 'exports the three ready decks');
    ok(b.posts().filter(x => x.line.includes('new-session/export')).length === 3, 'only three export requests');
    ok([1,2,4].every(k => b.q(`#bt-table [data-k="${k}"] .bt-build a.bt-dl`)?.getAttribute('download') === b.ids[k - 1] + '_mt.zip') && !b.q('#bt-table [data-k="3"] a.bt-dl'), 'v1.37.0: Continue batch: the three exported decks each have Download MT package, the deck waiting for Graphic has none', [1,2,3,4].map(k => b.q(`#bt-table [data-k="${k}"] a.bt-dl`)?.getAttribute('download') || null));
    ok([1,2,4].every(k => b.q(`#bt-table [data-k="${k}"] .bt-build a.bt-pdf`)?.getAttribute('download') === b.ids[k - 1] + '.pdf') && !b.q('#bt-table [data-k="3"] a.bt-pdf'), 'v1.37.3: Continue batch: the three exported decks each have Download PDF, the deck waiting for Graphic has none', [1,2,3,4].map(k => b.q(`#bt-table [data-k="${k}"] a.bt-pdf`)?.getAttribute('download') || null));
  }));
  await step('CONT mixed five',()=>continuation(['ready','open','empty','exported','changed'],async b=>{
    await b.until(()=>b.okBlock('export'));
    ok(b.cell(2).includes('Waiting for Graphic: 0 of 1 done') && b.cell(3)==='Stopped: not started' && b.cell(4)==='Stopped: not started' && b.cell(5)==='Waiting for Graphic','live status and draft checks',[1,2,3,4,5].map(b.cell));
    ok(b.frames().length===1 && b.posts().every(x=>x.frame==='d2m-deck-1' && !x.line.includes('new-session/export')),'only eligible frame runs and Export waits');
    b.okBlock('export').querySelector('button').click(); await b.until(b.ended);
    ok(b.cell(1).startsWith('Exported') && b.posts().filter(x=>x.line.includes('new-session/export')).length===1,'one simulated export after approval');

  }));
  await step('CONT added question',()=>continuation(['added'],async b=>{
    await b.until(b.ended);
    ok(b.cell(1)==='Stopped: not started' && /1 new question.*not in QMS yet: use Continue…/.test(b.detail(1)) && !b.posts().length,'v1.37.4: Continue batch leaves a deck with a question added since alone, and says what to use',[b.cell(1),b.detail(1)]);
  }));
  for (const mode of ['A','B','C','bad','fail']) await step('CONT QMS '+mode,()=>continuation([mode],async b=>{
    if (mode==='fail') {
      await b.until(b.ended);
      ok(b.cell(1)==='Stopped at Publish in QMS' && !b.posts().length,'QMS failure stops before frame'); return;
    }
    await b.until(()=>b.q('.bt-wait'));
    ok(!b.frames().length && !b.posts().length && !b.okBlock('export'),'unpublished question blocks frame');
    ok(mode==='bad' ? !b.q('.bt-wait a') : b.q('.bt-wait a')?.textContent==='700000000123','job by saved question ID or safe text');
    const go=b.q('.bt-wait button'); go.click(); go.click();
    await b.until(()=>b.q('.bt-wait .bt-oknote'));
    if (mode==='C') {
      b.sim.Q['777788889999']=SEC;
      b.q('.bt-wait button').click(); await b.until(()=>b.okBlock('export'));
      ok(!b.posts().some(x=>/qms-jobs|new-session\/export/.test(x.line)),'published question resumes without resend');
    }
    b.q('#bt-stopall').click();
  }));
  await step('CONT fetch and fetched',()=>continuation(['fetch','fetched'],async b=>{
    await b.until(()=>b.okLines('export').length===2);
    ok(b.posts().filter(x=>x.line.includes('images/fetch')).length===1 && b.posts().some(x=>x.line.includes('slide/compile-preview')) && !b.posts().some(x=>x.line.includes('send-to-graphic')),'fetch only once and never resend');
    b.q('#bt-stopall').click();
  }));
  await step('CONT failed fetch',()=>continuation(['failed','lost'],async b=>{
    await b.until(b.ended);
    ok(b.cell(1)==='Stopped at fetch images' && b.cell(2)==='Stopped: not started','fetch failure and missing browser record');
  }));
  await step('CONT pasted override',()=>continuation(['paste'],async b=>{
    await b.until(()=>b.okBlock('export'));
    ok(b.okLines('export')[0].includes('check its pictures first'),'override warning at Export');
    b.q('#bt-stopall').click();
  }));
  await step('CONT hold Export and stop individual waiting deck',()=>continuation(['A','ready'],async b=>{
    await b.until(()=>b.q('.bt-wait') && b.cell(2)==='Waiting at Export');
    ok(b.okLines('export').length === 1,'Ready deck can export while another question is unpublished');
    let release;
    b.ctl.gate.top={re:/fetch-parent-question/,p:new Promise(done=>release=done)};
    b.q('.bt-wait button').click();
    b.q('#bt-table [data-k="1"] .bt-stop').click();
    release();
    await b.until(()=>b.okBlock('export'));
    ok(!b.frame(1) && b.cell(1)==='Stopped at Publish in QMS' && b.okLines('export').length===1,'late check cannot revive stopped row');
    b.q('#bt-stopall').click();
  }));
  await step('CONT changed draft while waiting',()=>continuation(['C'],async b=>{
    await b.until(()=>b.q('.bt-wait'));
    b.sim.Q['777788889999']=SEC;
    b.sim.S[b.ids[0]].sess.status='exported';
    b.q('.bt-wait button').click(); await b.until(b.ended);
    ok(b.cell(1)==='Stopped: not started' && !b.posts().length,'draft revalidated after publication');
  }));
  for (const mode of ['pending','recompile']) await step('CONT '+mode,()=>continuation([mode],async b=>{
    await b.until(b.ended);
    ok(b.cell(1)===(mode==='pending'?'Waiting for Graphic':'Stopped at fetch images') && !b.okBlock('export'),'pending and failed recompile are distinct',b.cell(1));
  }));
  for (const mode of ['tab','drift']) await step('CONT refuse '+mode,()=>continuation([mode],async b=>{
    await b.until(b.ended);
    ok(b.cell(1)==='Stopped: not started' && !b.frames().length && !b.posts().length,'open and changed sessions never start');
  }));
  const quiet = (b,k) => b.frameRoot(b.frame(k)).getElementById('d2m-stop').disabled && !b.primary(k);
  const stopped = (b,k) => /^Stopped at /.test(b.cell(k)) && quiet(b,k);
  async function finishOther(b, k) {
    if (!await waitUntil(() => b.okLines('export').length === 1, 5000)) throw Error([b.cell(1), b.cell(2), b.detail(1), b.detail(2)].join(' / '));
    ok(b.okLines('export')[0].startsWith('S0' + k + ':'), 'only the remaining deck needs approval');
    b.click('export');
    ok(await waitUntil(() => b.cell(k).startsWith('Exported – package ') && stopped(b,3-k), 5000), 'other deck completes independently');
    b.w.close();
  }
  for (const preview of [false,true]) await step(preview ? 'Preview failure' : 'failing deck', async () => {
    const b = await pair(preview ? 'deck-new' : 'deck','deck');
    if (preview) b.ctl.badPreview = 'd2m-deck-1';
    else b.sim.fail[SID_1] = /slide-widget\/compile$/;
    b.buildBtn().click();
    await waitUntil(() => stopped(b,1), 5000);
    const detail = b.detail(1);
    ok(stopped(b,1) && !rowStop(b,1) && !detail.includes('Retry') && (preview ?
      b.cell(1) === 'Stopped at Preview' && detail.endsWith('Fix the questions in the deck, then Re-check.') :
      detail.includes('simulated compile error') && detail.endsWith('Finish it with Continue… after fixing the cause.')),
      preview ? 'Preview failure gives correction instructions' : 'failing deck keeps error and stops without retry', [b.cell(1),detail]);
    await finishOther(b,2);
  });

  for (const k of [1,2]) await step(k === 1 ? 'Stop at an OK' : 'Stop while the other waits', async () => {
    const b = await pair('deck','deck'), release = b.hold();
    b.buildBtn().click();
    await b.until(() => b.cell(1) === 'Waiting at Export');
    try {
      rowStop(b,k).click();
      ok(b.q('#bt-msg').textContent.startsWith('Building 1 deck.'), 'count updates immediately');
      if (k === 2) ok(b.okLines('export').length === 1, 'Stop while the other waits releases Export immediately');
    } finally { release(); }
    ok(await waitUntil(() => stopped(b,k), 5000) && b.detail(k) === 'stopped by you' && (k !== 1 || b.cell(k) === 'Stopped at Export'), 'manual stop records step and reason');
    await finishOther(b,3-k);
  });

  for (const mode of ['starting','building','waiting','queued']) await step('Stop all ' + mode, async () => {
    const b = await pair('deck-new','deck-new'), mark = b.all.length;
    b.buildBtn().click();
    if (mode === 'building') await b.until(() => b.running() === 2);
    if (mode === 'waiting' || mode === 'queued') {
      await b.until(() => b.okLines('send').length === 2); b.click('send');
      if (mode === 'waiting') await b.until(() => b.qa('.bt-wait a').length === 2);
    }
    const all = b.q('#bt-stopall');
    ok(!all.hidden, 'Stop all visible during ' + mode); all.click();
    const ended = await waitUntil(() => all.hidden, 1500);
    ok(ended && [1,2].every(k => stopped(b,k) && b.detail(k) === 'stopped by you') &&
      !b.q('.bt-wait,.bt-ok,.bt-stop') && b.q('#bt-report').textContent.startsWith('2 stopped.'), 'Stop all ' + mode + ' drains both frames', [b.cell(1),b.cell(2)]);
    if (mode === 'starting') ok(!b.all.slice(mark).some(c=>c.line.startsWith('POST')), 'no work starts after immediate Stop all');
    if (mode === 'queued') ok(!b.all.slice(mark).some(c=>c.frame==='d2m-deck-2' && c.line.startsWith('POST QAT/qms-jobs')), 'queued deck never sends');
    b.w.close();
  });

  await step('stopped deck keeps going', async () => {
    const b = await pair('deck','deck'), release = b.hold();
    b.buildBtn().click(); await b.until(() => b.cell(1) === 'Waiting at Export');
    const R = b.frameRoot(b.frame(2)), actions = R.getElementById('d2m-actions');
    let cancel = 0, proceed = 0;
    try {
      rowStop(b,2).click();
      actions.innerHTML = '<button class="d2m-btn">Stop</button><button class="d2m-btn primary">Continue: reserve IDs</button>';
      actions.firstChild.onclick = () => { cancel++; actions.replaceChildren(); };
      actions.lastChild.onclick = () => { proceed++; };
      ok(await waitUntil(() => cancel, 500) && !proceed, 'stop a late prompt without accepting it');
    } finally { release(); }
    await finishOther(b,1);
  });
  await step('SEND barrier', async () => {
    const b = await pair('deck-new', 'deck-new'), release = b.hold();
    const sends = () => b.all.filter(c => c.line.startsWith('POST QAT/qms-jobs'));
    b.buildBtn().click();
    await b.until(() => /^Waiting at Send/.test(b.cell(1)));
    ok(!b.okBlock('send'), 'SEND barrier waits for second deck');
    release();
    await b.until(() => b.okLines('send').length === 2);
    ok(!sends().length && b.okLines('send').every(l => /send \d+ new questions to QMS/.test(l)), 'SEND barrier counts and no early POST', b.okLines('send'));
    let firstWaiting;
    b.ctl.onQat = (frame, action) => { if (frame === 'd2m-deck-2' && action === 'create json') firstWaiting = b.primary(1); };
    b.click('send');
    ok(b.detail(2) === 'Next in line', 'SEND barrier queues second deck');
    await b.until(() => b.q('.bt-wait'));
    ok(b.q('.bt-wait').textContent.includes('Still sending: S02'), 'wait list identifies the remaining sender');
    await b.until(() => [1, 2].every(k => b.primary(k) === 'I published them, continue'));
    ok(firstWaiting === 'I published them, continue' && sends().length === 2, 'SEND barrier holds turn across ID reservation and Send', firstWaiting);
    b.w.close();
  });

  await step('export during manual publish', async () => {
    const b = await pair('deck', 'deck-new');
    b.buildBtn().click();
    await b.until(() => b.okBlock('send')); b.click('send');
    await b.until(() => /Waiting at Export/.test(b.cell(1)) && b.primary(2) === 'I published them, continue');
    ok(b.okLines('export').length === 1, 'fast deck can export during manual publish');
    b.sim.publishNew('d2m-deck-2');
    b.q('.bt-wait button').click();
    await b.until(() => b.okLines('export').length === 2);
    ok(b.qa('.bt-ok').length === 1, 'one Export OK covers both');
    b.w.close();
  });

  for (const mixed of [false, true]) await step(mixed ? 'interleaved late arrival' : 'late arrival', async () => {
    const b = await pair(mixed ? 'deck-update' : 'deck-new', 'deck'), release = b.hold();
    await b.replace('deck-new'); // changed since Check all
    b.buildBtn().click();
    await b.until(() => b.okBlock('send')); b.click('send');
    if (mixed) await b.until(() => b.primary(1) === 'Continue: publish it for me');
    release();
    await b.until(() => b.okBlock('send') && (!mixed || b.okBlock('publish')));
    ok(b.okBlock('send').textContent.includes('Another deck reached Send to QMS after your last OK.') && b.okLines('send').length === 1, 'late arrival requires a fresh OK');
    if (mixed) {
      ok(/publish update job [0-9a-f-]{36}/i.test(b.okLines('publish')[0]), 'interleaved Publish and Send', b.okLines('publish'));
      b.click('publish'); b.click('send');
      await b.until(() => /Waiting at Export/.test(b.cell(1)) && /I published them/.test(b.primary(2)));
    }
    b.w.close();
  });

  async function waiting(name = 'deck-new', other = 'deck', opts = {}) {
    const b = await pair(name, other, opts.moves, opts.tm !== false, opts.bad);
    b.w.document.title = 'Session tool';
    let tones = 0;
    b.w.AudioContext = class {
      currentTime = 0;
      createOscillator() { return { frequency: {}, connect() {}, start() { tones++; }, stop() {} }; }
      createGain() { return { gain: { linearRampToValueAtTime() {} }, connect() {} }; }
    };
    b.buildBtn().click();
    await b.until(() => b.okBlock('send'));
    const title = b.w.document.title, first = tones;
    b.click('send');
    await b.until(() => /I published/.test(b.primary(1)) && ((other === 'deck' && !opts.moves) || /I published/.test(b.primary(2))));
    const wait = () => b.q('#bt-attn .bt-wait');
    if (!wait()) throw Error('missing Publish in QMS list');
    return Object.assign(b, { wait, title, first, tones: () => tones, resume: () => wait().querySelector('button.b.build').click() });
  }
  await step('wait list', async () => {
    const b = await waiting('deck-new', 'deck-new');
    const links = b.qa('.bt-wait a');
    ok(b.qa('.bt-wait').length === 1 && links.length === 2 && links.every((a,i) =>
      a.target === '_blank' && a.rel === 'noopener' && a.href === 'https://qms.nagwa.com/questions/' + Object.keys(b.sim.qmsJobs)[i]), 'wait list has both job links');
    ok([1,2].every(k => b.detail(k) === 'QMS job ' + Object.keys(b.sim.qmsJobs)[k-1]), 'job IDs in Build column');
    for (const k of [1,2]) b.sim.publishNew('d2m-deck-' + k);
    b.resume();
    await b.until(() => b.okLines('export').length === 2);
    ok(!b.wait(), 'one Continue releases both decks');
    b.w.close();
  });
  await step('Check again', async () => {
    const b = await waiting();
    b.resume();
    await b.until(() => b.primary(1) === 'Check again' && b.wait());
    ok(b.wait().textContent.includes("QMS doesn't show them published yet.") && !/^Stopped/.test(b.cell(1)), 'Check again waits for another click');
    b.sim.publishNew('d2m-deck-1'); b.resume();
    await b.until(() => b.okLines('export').length === 2);
    b.w.close();
  });
  for (const kind of ['move', 'update']) await step('extension ' + kind + ' wait', async () => {
    const move = kind === 'move';
    const b = await waiting(move ? 'deck' : 'deck-update', 'deck', { moves: move, tm: false });
    const id = Object.keys(b.sim.jetJobs)[0];
    ok(b.wait().textContent.includes(kind + ' job ' + id) && b.q('.bt-wait a')?.href === 'https://qms.nagwa.com/questions/update/questions/' + id, kind + ' job link');
    for (const [job, qs] of Object.entries(b.sim.jetJobs)) b.sim.publishJet(job, qs.map(q => String(q.question_id)));
    b.resume();
    await b.until(() => b.okBlock('export'));
    b.w.close();
  });
  await step('bad job id', async () => {
    const b = await waiting('deck-new', 'deck', { bad: '123oops' });
    ok(!b.wait().querySelector('a') && b.wait().textContent.includes('123oops'), 'bad job id stays plain text');
    b.w.close();
  });
  await step('short job id', async () => {
    const b = await waiting('deck-new', 'deck', { bad: '123' });
    ok(!b.wait().querySelector('a') && b.wait().textContent.includes('123'), 'short job id stays plain text');
    b.w.close();
  });
  await step('publish fallback', async () => {
    const b = await pair('deck-update', 'deck');
    b.pub.refuse = true;
    b.buildBtn().click();
    await b.until(() => b.okBlock('send')); b.click('send');
    await b.until(() => b.okBlock('publish')); b.click('publish');
    await b.until(() => b.q('.bt-wait'));
    const id = Object.keys(b.sim.jetJobs)[0];
    ok(b.q('.bt-wait a')?.textContent === id, 'failed auto publish offers the manual job');
    b.sim.publishJet(id, b.sim.jetJobs[id].map(q => String(q.question_id)));
    b.q('.bt-wait button').click();
    await b.until(() => b.okLines('export').length === 2);
    b.w.close();
  });
  await step('attention', async () => {
    const b = await waiting('deck-new', 'deck-new');
    ok(b.first === 1 && b.title === '⏸ OK needed: Send to QMS – Deck → MT', 'Send alert');
    ok(b.tones() === 2 && b.w.document.title === '⏸ OK needed: Publish in QMS – Deck → MT' && !b.q('#bt-keep').hidden, 'one alert even after second arrival', b.tones());
    for (const k of [1,2]) b.sim.publishNew('d2m-deck-' + k);
    b.resume(); await b.until(() => b.okLines('export').length === 2); b.click('export');
    await b.until(() => !b.q('#bt-check').disabled);
    ok(b.tones() === 3 && b.w.document.title === 'Session tool' && b.q('#bt-keep').hidden, 'restore title and hide note after batch');
    b.w.close();
  });

  await step('resumed publish', async () => {
    const first = await pair('deck-update', 'deck'), key = 'd2m-updates:' + SID_1;
    first.buildBtn().click();
    await first.until(() => first.okBlock('send')); first.click('send');
    await first.until(() => first.okBlock('publish'));
    const [id, saved] = Object.entries(JSON.parse(first.w.localStorage.getItem(key)))[0];
    first.w.close();
    const b = await pair('deck-update', 'deck');
    saved.jobId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    b.w.localStorage.setItem(key, JSON.stringify({ [id]: saved }));
    b.buildBtn().click();
    await b.until(() => b.okBlock('send')); b.click('send');
    await b.until(() => b.okBlock('publish'));
    const line = b.okLines('publish')[0];
    ok(line.includes(saved.jobId) && line.includes(Object.keys(b.sim.jetJobs)[0]), 'resumed publish lists saved and new jobs', line);
    b.w.close();
  });

  await step('Already published in QMS', async () => {
    const b = await pair('deck-update', 'deck', true);
    b.buildBtn().click();
    await b.until(() => b.okLines('send').length === 2); b.click('send');
    await b.until(() => b.okLines('publish').length === 2);
    for (const [job, qs] of Object.entries(b.sim.jetJobs)) b.sim.publishJet(job, qs.map(q => String(q.question_id)));
    b.q('#bt-manual-publish').click();
    await b.until(() => b.okLines('export').length === 2);
    ok(!b.pub.calls.length, 'manually published update and move reach Export without auto-publishing');
    b.w.close();
  });

  await step('Publish one at a time', async () => {
    const b = await pair('deck', 'deck', true);
    let manual = 0;
    for (const f of b.frames()) b.frameRoot(f).addEventListener('click', e => { if (/myself/.test(e.target.textContent)) manual++; });
    b.buildBtn().click();
    await b.until(() => b.okLines('send').length === 2); b.click('send');
    await b.until(() => b.okLines('publish').length === 2);
    ok(b.okLines('publish').every(l => /publish move job [0-9a-f-]{36}/i.test(l)), 'move job IDs listed', b.okLines('publish'));
    b.click('publish');
    await b.until(() => b.pub.calls.length === 2 && !b.pub.inFlight);
    ok(!manual && b.pub.max === 1, 'Publish one at a time uses only primary', b.pub.max);
    b.w.close();
  });

  /* ---------- review fixes (03-REVIEW.md: CR-01, WR-02, WR-03, WR-04) ---------- */
  // CR-01: a Publish OK covers only the job(s) its line listed. Deck 1 (Tampermonkey) has updates and a move: its update job's
  // publish needs one OK, its move job's publish (a later prompt in the same run) a second one that names the move job.
  await step('CR-01 second publish needs its own OK', async () => {
    const b = await pair('deck-update', 'deck', { ...QS, '777788880000': OTHER });
    let manual = 0;
    for (const f of b.frames()) b.frameRoot(f).addEventListener('click', e => { if (/myself/.test(e.target.textContent)) manual++; });
    b.buildBtn().click();
    await b.until(() => b.okLines('send').length === 2); b.click('send');
    await b.until(() => b.okLines('publish').length === 2);
    const first = b.okLines('publish');
    ok(/^S01: publish update job [0-9a-f-]{36}$/i.test(first[0]) && /^S02: publish move job [0-9a-f-]{36}$/i.test(first[1]), 'CR-01: the first Publish OK lists S01\'s update job and S02\'s move job', first);
    const listed = first.map(l => /job ([0-9a-f-]{36})$/i.exec(l)?.[1]).filter(Boolean);
    b.click('publish');
    // deck 1 goes on to its move (Send OK already given) and reaches a second publish prompt, for its move job
    const second = await waitUntil(() => b.okLines('publish').length === 1 && /^S01: publish move job /.test(b.okLines('publish')[0]), 8000);
    const pubBefore = b.pub.calls.map(c => c.jobId);
    const moveJob = second ? /job ([0-9a-f-]{36})$/i.exec(b.okLines('publish')[0])?.[1] : null;
    ok(second, 'CR-01: S01\'s move publish parks the deck again and opens a new Publish OK naming the move job', [b.okLines('publish'), b.cell(1), b.detail(1), b.primary(1), pubBefore]);
    ok(second && b.okBlock('publish').textContent.includes('S01 reached another Publish after your last OK.'), 'CR-01: the new block says S01 reached another Publish after the last OK', second && b.okBlock('publish').textContent);
    ok(!!moveJob && !listed.includes(moveJob), 'CR-01: the second OK names a job the first OK did not list', [listed, moveJob]);
    ok(pubBefore.every(j => listed.includes(j)), 'CR-01: before the second OK, only the jobs the first OK listed were published', [listed, pubBefore]);
    ok(b.cell(1) === 'Waiting at Publish' && b.detail(1) === 'Waiting for your OK', 'CR-01: S01 reads “Waiting at Publish / Waiting for your OK”', [b.cell(1), b.detail(1)]);
    if (second) {
      b.click('publish');
      ok(await waitUntil(() => b.pub.calls.some(c => c.jobId === moveJob && c.frame === 'd2m-deck-1'), 5000), 'CR-01: the second OK publishes S01\'s move job', b.pub.calls);
      await b.until(() => b.okLines('export').length === 2); b.click('export');
      ok(await waitUntil(() => b.cell(1).startsWith('Exported – package ') && b.cell(2).startsWith('Exported – package '), 8000), 'CR-01: both decks end Exported', [b.cell(1), b.cell(2), b.detail(1), b.detail(2)]);
    }
    ok(!manual && b.pub.max === 1, 'CR-01: never “I’ll publish it myself”, one publish at a time', [manual, b.pub.max]);
    b.w.close();
  });

  // WR-02: a row's Stop survives the Build column's updates: a caption change keeps the same Stop button (the detail is
  // updated in place), and a Stop pressed just before a full re-render still stops the deck (it acts on mousedown).
  await step('WR-02 row Stop survives re-render', async () => {
    const b = await pair('deck', 'deck'), release = b.hold();
    b.buildBtn().click();
    try {
      await b.until(() => b.cell(2) === 'Building' && rowStop(b, 2));
      const btn = rowStop(b, 2), R = b.frameRoot(b.frame(2));
      R.getElementById('d2m-cap2').textContent = 'caption WR-02';
      const shown = await waitUntil(() => b.detail(2).includes('caption WR-02'), 3000);
      ok(shown && btn.isConnected && rowStop(b, 2) === btn, 'WR-02: a caption change updates the detail and keeps the same Stop button', [shown, btn.isConnected, b.detail(2)]);
      // press: mousedown, then a full re-render (any change event on the table re-renders while the batch builds), then the click
      const btn2 = rowStop(b, 2);
      btn2.dispatchEvent(new b.w.MouseEvent('mousedown', { bubbles: true, button: 0 }));
      const tr = btn2.closest('[data-k]');
      tr.dispatchEvent(new b.w.Event('change', { bubbles: true }));
      ok(!btn2.isConnected || /^Stop/.test(b.cell(2)), 'WR-02 set-up: the re-render replaced the Stop button (or the deck already stops)', btn2.isConnected);
      btn2.dispatchEvent(new b.w.MouseEvent('click', { bubbles: true, button: 0 }));
      ok(/^Stop/.test(b.cell(2)), 'WR-02: Stop pressed across a re-render stops the deck', [b.cell(2), b.detail(2)]);
    } finally { release(); }
    ok(await waitUntil(() => stopped(b, 2) && b.detail(2) === 'stopped by you', 5000), 'WR-02: the deck ends Stopped, “stopped by you”', [b.cell(2), b.detail(2)]);
    await finishOther(b, 1);
  });

  // WR-03: a deck whose engine stops itself (a Stopped error: a warn line, not an err line) shows that line as its reason
  await step('WR-03 stop reason from a warn line', async () => {
    const b = await pair('deck-new', 'deck'), route = b.sim.route;
    // QMS answers deck 1's Send with no job ID: the engine ends with “Send to QMS stopped: … may already be in QMS …” (warn)
    b.sim.route = (method, url, body, sid, frame) => method === 'POST' && /\/qms-jobs$/.test(url) && frame === 'd2m-deck-1' ? {} : route(method, url, body, sid, frame);
    b.buildBtn().click();
    await b.until(() => b.okLines('send').length === 1); b.click('send');
    ok(await waitUntil(() => stopped(b, 1), 8000), 'WR-03: the deck stops by itself after the Send', [b.cell(1), b.detail(1)]);
    const d = b.detail(1);
    ok(/^Send to QMS stopped: /.test(d) && d.includes('The questions may already be in QMS'), 'WR-03: its Build column reason is the engine\'s “Send to QMS stopped: … may already be in QMS …” line', [b.cell(1), d]);
    ok(b.linesOf(1).some(l => l === d), 'WR-03: the reason is the frame\'s own log line', b.linesOf(1).slice(-2));
    await finishOther(b, 2);
  });

  // WR-04: the deck's title slide names another session than the one Check all read: the deck stops at start, before any POST
  await step('WR-04 session changed after the check', async () => {
    const b = await pair('deck', 'deck'), mark = b.all.length;
    await b.replace('deck', SID_3);  // deck 2 now names SID_3 (the row still has SID_2 from the check)
    b.buildBtn().click();
    ok(await waitUntil(() => stopped(b, 2), 8000), 'WR-04: the deck is Stopped', [b.cell(2), b.detail(2), b.primary(2)]);
    ok(b.cell(2) === 'Stopped at start' && b.detail(2) === `the deck now names session …${SID_3.slice(-4)}, not …${SID_2.slice(-4)} from the check – Re-check`, 'WR-04: “Stopped at start” + “the deck now names session …NNNN, not …MMMM from the check – Re-check”', [b.cell(2), b.detail(2)]);
    const posts = b.all.slice(mark).filter(c => c.frame === 'd2m-deck-2' && /^POST /.test(c.line)).map(c => c.line);
    ok(!posts.length, 'WR-04: the deck sent no POST (neither session was opened)', posts);
    await finishOther(b, 1);
  });
  /* ---------- plan 03-05: the row's draft choice at Build all (D-16, D-17, D-18, Pitfall 6, BUILD-06) ---------- */
  // three decks with the given fixtures on SID_1..3; seed: makeSim's per-session drafts
  const FOREIGN = '123412341234';  // a question that is in no deck: a draft holding it is "from something else"
  const otherDraft = () => ({ items: [{ kind: 'question', questionId: FOREIGN, role: 'practice' }] });
  async function trio(names, seed = {}) {
    const sids = [SID_1, SID_2, SID_3, SID_4], ids = [ID1, ID2, ID3, ID4], decks = {};
    for (let i = 0; i < names.length; i++) decks[ids[i]] = await swap(fx(names[i] + '.pptx'), sids[i], `S0${i + 1}`);
    const sim = makeSim(seed);
    const x = await batch(decks, ids.slice(0, names.length).map(link), sim, { bridge: true, tm: true });
    const ks = names.map((_, i) => i + 1);
    const choose = (k, v) => { const s = x.q(`#bt-table [data-k="${k}"] select.bt-choice`); if (!s) return false; s.value = v; s.dispatchEvent(new x.w.Event('change', { bubbles: true })); return s.value === v; };
    const tickAll = () => { for (const t of x.qa('input.bt-anyway')) { t.checked = true; t.dispatchEvent(new x.w.Event('change', { bubbles: true })); } };
    const ended = () => x.q('#bt-stopall').hidden && /^Batch ended/.test(x.q('#bt-msg').textContent);
    // gives every OK and every QMS publish until the batch ends (the decks' questions are published just before Continue)
    const drive = async (ms = 90000) => waitUntil(() => {
      if (ended()) return true;
      for (const t of ['send', 'publish', 'graphic', 'export']) { const g = x.okBlock(t) && x.okBlock(t).querySelector('button'); if (g && !g.disabled) g.click(); }
      const wb = x.q('#bt-attn .bt-wait button'); if (wb) { for (const k of ks) sim.publishNew('d2m-deck-' + k); wb.click(); }
      return false;
    }, ms);
    const confirm = async () => {
      if (!await waitUntil(() => x.q('#bt-confirm'), 15000)) return false;
      for (const f of x.qa('#bt-confirm .bt-four')) { f.value = f.dataset.want; f.dispatchEvent(new x.w.Event('input', { bubbles: true })); }
      const go = x.q('#bt-confirm-go'); if (!go || go.disabled) return false;
      go.click(); return true;
    };
    const deckCalls = from => x.all.slice(from).filter(c => /^d2m-deck-/.test(c.frame));
    return Object.assign(x, { sim, ks, choose, tickAll, ended, drive, confirm, deckCalls });
  }
  const CAME_BACK = 'draft came back after Clear. Clear it again with Clear draft…, then rebuild.';
  const SID_4 = '404040404040', ID4 = 'deck4DDDDDDDDDDDDDDDDDDDDD';

  // scenario C: rows 1 and 2 on Clear & rebuild (a draft from something else), row 3 with no draft; deck-new, so every deck
  // gets new question IDs (d2m-ids) on its way to Done. Cancel first, then the full confirm.
  const runC = once(async () => {
    const b = await trio(['deck-new', 'deck-new', 'deck-new'], { [SID_1]: otherDraft(), [SID_2]: otherDraft() });
    const o = { b };
    o.checked = await b.checkAll([1, 2, 3]);
    b.tickAll();
    o.chosen = b.choose(1, 'clear') && b.choose(2, 'clear');
    o.gate = { disabled: b.buildBtn().disabled, title: b.buildBtn().title };
    if (b.buildBtn().disabled) return o;
    let clicks = 0;
    for (const k of b.ks) b.frameRoot(b.frame(k)).getElementById('d2m-build').addEventListener('click', () => { clicks++; });
    // Cancel
    b.w.localStorage.setItem(reportKey, 'unchanged');
    o.mark1 = b.all.length;
    b.buildBtn().click();
    o.dialog = await waitUntil(() => b.q('#bt-confirm'), 15000);
    o.dialogText = o.dialog ? b.q('#bt-confirm').textContent : '';
    if (o.dialog) b.q('#bt-confirm-cancel').click();
    await waitUntil(() => b.q('#bt-stopall').hidden, 5000); await pause(300);
    o.keptReport = b.w.localStorage.getItem(reportKey);
    o.cancel = { msg: b.q('#bt-msg').textContent, deletes: b.all.slice(o.mark1).filter(c => /^POST SAT\/new-session\/delete/.test(c.line)).length,
      deckCalls: b.deckCalls(o.mark1).length, clicks, cells: b.ks.map(k => b.cell(k)), building: !b.q('#bt-stopall').hidden, buildOff: b.buildBtn().disabled };
    if (!o.dialog || b.buildBtn().disabled) return o;
    // the full confirm
    o.mark = b.all.length;
    b.ctl.onCall = (name, line) => {
      if (o.firstDeck === undefined && /^d2m-deck-/.test(name)) { o.firstDeck = b.all.length - 1; o.runsAtStart = JSON.parse(b.w.localStorage.getItem('d2m-runs') || '{}'); }
      if (name === 'top') for (const k of [1, 2]) if (/Clearing/.test(b.cell(k))) o.sawClearing = true;
    };
    const sample = setInterval(() => { for (const k of [1, 2]) if (/^Clearing…$/.test(b.cell(k))) o.sawClearing = true; }, 5);
    b.buildBtn().click();
    o.confirmed = await b.confirm();
    o.done = o.confirmed && await b.drive();
    clearInterval(sample);
    o.final = b.ks.map(k => b.cell(k)); o.details = b.ks.map(k => b.detail(k));
    o.msg = b.q('#bt-msg').textContent;
    o.summary = b.q('#bt-report').textContent;
    o.afterClear = b.w.localStorage.getItem('d2m-after-clear');
    o.runs = JSON.parse(b.w.localStorage.getItem('d2m-runs') || '{}');
    o.idKeys = Object.keys(b.w.localStorage).filter(k => /^d2m-ids:/.test(k));
    b.ctl.onCall = null;
    return o;
  });
  await step('Clear cancel', async () => {
    const o = await runC();
    ok(o.checked && o.chosen, 'set-up: Check all ended and rows 1 and 2 are on Clear & rebuild');
    ok(!o.gate.disabled, 'clear: Build all is enabled with rows on Clear & rebuild (the 03-01 refusal is gone)', o.gate);
    if (o.gate.disabled) return;
    ok(o.dialog && /Clear these drafts\?/.test(o.dialogText) && o.dialogText.includes(SID_1) && o.dialogText.includes(SID_2) && !o.dialogText.includes(SID_3), 'clear: Build all opens the Clear confirm first, listing only the two Clear sessions', o.dialogText.slice(0, 200));
    if (!o.cancel) return;
    ok(o.keptReport === 'unchanged', 'Clear cancel preserves previous report');
    ok(o.cancel.msg === 'Nothing was cleared or started.', 'clear Cancel: .msg “Nothing was cleared or started.”', o.cancel.msg);
    ok(o.cancel.deletes === 0, 'clear Cancel: no POST new-session/delete', o.cancel.deletes);
    ok(o.cancel.clicks === 0 && o.cancel.deckCalls === 0, 'clear Cancel: no frame Build clicked, no call from any deck frame', o.cancel);
    ok(!o.cancel.building && !o.cancel.buildOff, 'clear Cancel: the batch is not building and Build all can be pressed again', o.cancel);
  });
  await step('Clear & rebuild', async () => {
    const o = await runC();
    if (o.mark === undefined) return ok(false, 'clear: Build all was pressed a second time', o.cancel);
    ok(o.confirmed, 'clear: the full confirm (every last 4 digits) was given');
    const top = o.b.all.slice(o.mark).filter(c => c.frame === 'top');
    const del = sid => top.findIndex(c => c.line === `POST SAT/new-session/delete ${sid}`);
    const gone = sid => top.findIndex((c, i) => i > del(sid) && c.line === `GET SAT/new-session ${sid}`);
    ok(del(SID_1) >= 0 && del(SID_2) >= 0 && !top.some(c => c.line === `POST SAT/new-session/delete ${SID_3}`), 'clear: one delete per Clear row, none for the no-draft row', top.filter(c => /delete/.test(c.line)).map(c => c.line));
    ok(gone(SID_1) > del(SID_1) && del(SID_2) > gone(SID_1), 'clear: the deletes run one after another (the second starts after the first one\'s 404 GET)', top.slice(0, 20).map(c => c.line));
    const lastCheck = Math.max(...[SID_1, SID_2].map(gone).map(i => i < 0 ? Infinity : o.b.all.indexOf(top[i])));
    ok(o.firstDeck !== undefined && o.firstDeck > lastCheck, 'clear: no deck frame makes a call before every delete and its 404 check are done', { firstDeck: o.firstDeck, lastCheck });
    ok(o.runsAtStart && o.runsAtStart[SID_1]?.cleared === true && o.runsAtStart[SID_2]?.cleared === true && o.runsAtStart[SID_1]?.deck === link(ID1), 'clear: d2m-runs marks both sessions cleared (with their deck) before the builds start', o.runsAtStart);
    ok(o.sawClearing, 'clear: the Clear rows show “Clearing…” while they are cleared (BUILD-07)');
    ok(o.afterClear === null, 'clear: localStorage d2m-after-clear stays null (no reload flow: D-18)', o.afterClear);
    ok(o.done && o.final.every(c => c.startsWith('Exported – package ')), 'clear & rebuild: all three decks end Exported after the OKs', [o.final, o.details]);
  });
  await step('d2m-runs', async () => {
    const o = await runC();
    if (!o.done) return ok(false, 'clear: the 3-deck build ran to its end', o.final);
    const sids = [SID_1, SID_2, SID_3], decks = [ID1, ID2, ID3];
    ok(sids.every((s, i) => o.runs[s] && o.runs[s].deck === link(decks[i]) && o.runs[s].exported === true), 'BUILD-06: d2m-runs has 3 records, each with its own deck and exported true', sids.map(s => o.runs[s]));
    ok(sids.every(s => o.runs[s] && o.runs[s].outcome && o.runs[s].outcome !== 'cleared'), 'BUILD-06: each record has its own outcome (the cleared mark was followed by the build)', sids.map(s => o.runs[s] && o.runs[s].outcome));
    ok(sids.every((s, i) => o.idKeys.includes(`d2m-ids:${s}:${decks[i]}`)), 'BUILD-06: each deck has its own d2m-ids:<sid>:<deckId> key', o.idKeys);
  });

  // scenario D: four Clear rows. Row 4's draft comes back during the wait after the clears (the batch's 404 check after the
  // wait); row 1's comes back after that check (the 404 check at its 'start' prompt); row 2 gets a foreign item before add
  // sections; row 3's delete fails.
  const runD = once(async () => {
    const b = await trio(['deck', 'deck', 'deck', 'deck'], { [SID_1]: otherDraft(), [SID_2]: otherDraft(), [SID_3]: otherDraft(), [SID_4]: otherDraft() });
    const o = { b };
    o.checked = await b.checkAll([1, 2, 3, 4]);
    b.tickAll();
    o.chosen = [1, 2, 3, 4].every(k => b.choose(k, 'clear'));
    o.gate = { disabled: b.buildBtn().disabled, title: b.buildBtn().title };
    if (b.buildBtn().disabled) return o;
    b.sim.fail[SID_3] = /new-session\/delete$/;
    const after = { [SID_1]: 0, [SID_4]: 0 };
    const back = sid => realSetTimeout(() => { const s = b.sim.S[sid]; s.deleted = false; s.sess.items = [{ kind: 'question', questionId: FOREIGN, role: 'practice' }]; }, 0);
    b.ctl.onCall = (name, line) => {
      if (name !== 'top') return;
      // row 4: the first GET after its delete answers 404 (the clear passes); then its draft is back
      // row 1: the second GET (the check after the wait) answers 404 too; then its draft is back
      for (const [sid, n] of [[SID_4, 1], [SID_1, 2]])
        if (line === `GET SAT/new-session ${sid}` && b.all.some(c => c.line === `POST SAT/new-session/delete ${sid}`) && ++after[sid] === n) back(sid);
      // row 2: once its frame has opened the session, the batch's next look finds a foreign item
      if (line === `GET SAT/new-session ${SID_2}` && (b.frameCalls['d2m-deck-2'] || []).includes(`POST SAT/new-session/open ${SID_2}`) && !o.injected2) {
        o.injected2 = true; b.sim.S[SID_2].sess.items.push({ kind: 'question', questionId: FOREIGN, role: 'practice' });
      }
    };
    o.mark = b.all.length;
    b.buildBtn().click();
    o.confirmed = await b.confirm();
    o.done = o.confirmed && await b.drive(60000);
    o.final = b.ks.map(k => b.cell(k)); o.details = b.ks.map(k => b.detail(k));
    o.calls = b.ks.map(k => b.all.slice(o.mark).filter(c => c.frame === 'd2m-deck-' + k).map(c => c.line));
    o.sectionsAdded2 = o.calls[1].some(l => /^POST SAT\/new-session\/sections\/add-from-qms/.test(l));
    b.ctl.onCall = null;
    return o;
  });
  await step('draft came back', async () => {
    const o = await runD();
    ok(o.checked && o.chosen, 'set-up: four rows on Clear & rebuild');
    if (o.gate.disabled) return ok(false, 'clear: Build all is enabled with rows on Clear & rebuild', o.gate);
    ok(o.confirmed, 'clear: the confirm was given');
    ok(o.final[3] === 'Stopped at start' && o.details[3] === CAME_BACK, 'draft came back after the wait: row 4 Stopped at start with “draft came back after Clear…”', [o.final[3], o.details[3]]);
    ok(!o.calls[3].length, 'draft came back after the wait: row 4\'s frame was never started (no call from it)', o.calls[3].slice(0, 5));
    ok(o.final[0] === 'Stopped at start' && o.details[0] === CAME_BACK, 'draft came back at its start prompt: row 1 Stopped at start with the same reason', [o.final[0], o.details[0]]);
    ok(o.calls[0].length > 0 && !o.calls[0].some(l => /^POST /.test(l)), 'draft came back at its start prompt: row 1\'s run began but never opened the session (no POST)', o.calls[0].filter(l => /^POST /.test(l)));
    ok(o.injected2 && o.final[1] === 'Stopped at add sections' && o.details[1] === CAME_BACK, 'draft came back before add sections: row 2 Stopped at add sections with the same reason', [o.injected2, o.final[1], o.details[1]]);
    ok(!o.sectionsAdded2, 'draft came back: row 2 added no section', o.calls[1].filter(l => /sections/.test(l)));
  });
  await step('clear failed', async () => {
    const o = await runD();
    if (o.gate.disabled) return ok(false, 'clear: Build all is enabled with rows on Clear & rebuild', o.gate);
    ok(o.final[2] === 'Stopped at Clear' && /simulated compile error/.test(o.details[2]) && o.details[2].endsWith('. The other decks still start.'), 'clear failed: row 3 reads “Stopped at Clear” + “<error>. The other decks still start.”', [o.final[2], o.details[2]]);
    ok(!o.calls[2].length, 'clear failed: row 3\'s frame was never started', o.calls[2].slice(0, 5));
    ok(o.calls[1].some(l => l === `POST SAT/new-session/open ${SID_2}`), 'clear failed: the other rows still start (row 2 opened its session)', o.calls[1].slice(0, 5));
    ok(o.done && o.b.q('#bt-report').textContent.startsWith('4 stopped.'), 'clear: the batch ends with 4 stopped', o.b.q('#bt-msg').textContent);
  });

  // scenario E: three decks with no draft. Row 1's draft grows after the check (D-16); row 2's session is the one this tab's
  // Session tool has open (Pitfall 6); row 3 builds.
  const runE = once(async () => {
    const b = await trio(['deck', 'deck', 'deck']);
    const o = { b };
    o.checked = await b.checkAll([1, 2, 3]);
    o.gate = { disabled: b.buildBtn().disabled, title: b.buildBtn().title };
    if (b.buildBtn().disabled) return o;
    b.sim.S[SID_1].sess.items = [{ kind: 'slide', slideId: 'SLD900000001' }];
    b.w.localStorage.setItem('session-builder.last-active-session-id', SID_2);
    o.mark = b.all.length;
    const msgs = new Set(), sample = setInterval(() => msgs.add(b.q('#bt-msg').textContent), 5);
    b.buildBtn().click();
    o.done = await b.drive(60000);
    clearInterval(sample);
    o.msgs = [...msgs];
    o.final = b.ks.map(k => b.cell(k)); o.details = b.ks.map(k => b.detail(k));
    o.calls = b.ks.map(k => b.all.slice(o.mark).filter(c => c.frame === 'd2m-deck-' + k).map(c => c.line));
    o.posts = sid => b.all.slice(o.mark).filter(c => /^POST /.test(c.line) && c.line.endsWith(' ' + sid)).map(c => c.line);
    o.msg = b.q('#bt-msg').textContent;
    o.summary = b.q('#bt-report').textContent;
    return o;
  });
  await step('D-16 drift', async () => {
    const o = await runE();
    ok(o.checked, 'set-up: Check all ended');
    if (o.mark === undefined) return ok(false, 'drift: Build all was pressed', o.gate);
    ok(o.final[0] === 'Stopped: not started' && o.details[0] === 'draft changed since the check – Re-check', 'drift: the row whose draft changed since the check is “Stopped: not started” + “draft changed since the check – Re-check”', [o.final[0], o.details[0]]);
    ok(!o.calls[0].length && !o.posts(SID_1).length, 'drift: its frame was never started and no POST names its session', o.calls[0].slice(0, 5));
    ok(o.final[2].startsWith('Exported – package '), 'drift: the other row builds (Exported)', o.final[2]);
    ok(o.msgs.includes('Checking the drafts again…'), 'drift: .msg shows “Checking the drafts again…” while the drafts are read again', o.msgs);
    ok(o.msgs.some(m => /Stopped: 2\./.test(m)) && /2 stopped/.test(o.summary), 'drift: the messages count the rows not started', [o.msgs, o.msg]);
  });
  await step('open in this tab', async () => {
    const o = await runE();
    if (o.mark === undefined) return ok(false, 'open in this tab: Build all was pressed', o.gate);
    ok(o.final[1] === 'Stopped: not started' && o.details[1] === `this tab has session …${SID_2.slice(-4)} open in the Session tool: open another session, reload, then Build all`, 'open in this tab: that row is “Stopped: not started” + “this tab has session …<last 4> open in the Session tool…”', [o.final[1], o.details[1]]);
    ok(!o.calls[1].length && !o.posts(SID_2).length, 'open in this tab: its frame was never started and no POST names its session', o.calls[1].slice(0, 5));
  });

  // v1.38.0: Check all reads the drafts again (EG G9 T2 S03: a session built between the first read and the batch was “not started”
  // on every Build all, whatever Check all said)
  await step('Check all refreshes the draft', async () => {
    const b = await trio(['deck', 'deck']);
    try {
      await b.checkAll([1, 2]);
      b.choose(1, 'skip');
      b.sim.S[SID_1].sess.items = [{ kind: 'slide', slideId: 'SLD900000001' }];
      await b.checkAll([1, 2]);
      b.tickAll();
      ok(/1\//.test((b.q('#bt-table [data-k="1"] .bt-draft') || {}).textContent || ''), 'Check all: the row shows the draft as it is now', (b.q('#bt-table [data-k="1"] .bt-draft') || {}).textContent);
      b.choose(1, 'continue');
      b.buildBtn().click();
      await b.drive(60000);
      ok(b.detail(1) !== 'draft changed since the check – Re-check' && b.cell(1) !== 'Stopped: not started', 'Check all: a draft changed before it no longer blocks Build all', [b.cell(1), b.detail(1)]);
    } finally { b.w.close(); }
  });
  await step('Re-check and Build now while the others build', async () => {
    const b = await trio(['deck', 'deck']);
    let release;
    try {
      await b.checkAll([1, 2]); b.tickAll();
      b.sim.S[SID_1].sess.items = [{ kind: 'slide', slideId: 'SLD900000001' }];
      b.ctl.gate['d2m-deck-2'] = { re: /slide-widget\/compile/, p: new Promise(r => { release = r; }) };
      b.buildBtn().click();
      await waitUntil(() => b.cell(1) === 'Stopped: not started' && b.cell(2) === 'Building', 20000);
      const re = () => b.q('#bt-table [data-k="1"] .bt-recheck'), live = b.q('#bt-table [data-k="2"] .bt-recheck');
      ok(re() && !re().disabled && live.disabled, 'during a build: Re-check is on for the stopped deck, off for the one building', [b.cell(1), b.cell(2)]);
      ok(!b.q('#bt-table [data-k="1"] .bt-join'), 'no Build now before the new check');
      re().click();
      await waitUntil(() => /^(Ready|Issues)/.test(b.status(1)), 60000);
      ok(b.cell(2) === 'Building', 'the other deck is still building after the Re-check', b.cell(2));
      b.tickAll(); b.choose(1, 'continue');
      const join = b.q('#bt-table [data-k="1"] .bt-join');
      ok(!!join, 'Build now is offered once it is checked and not on Skip', b.q('#bt-table [data-k="1"]').textContent.slice(0, 300));
      if (!join) return;
      join.click();
      ok(!b.q('#bt-table [data-k="1"] .bt-join'), 'Build now goes away once pressed');
      release();
      await b.drive(90000);
      ok([1, 2].every(k => b.cell(k).startsWith('Exported')), 'both decks finish in the same batch', [b.cell(1), b.detail(1), b.cell(2), b.detail(2)]);
      ok(/2 exported/i.test(b.q('#bt-report').textContent), 'one report for both', b.q('#bt-report').textContent);
    } finally { if (release) release(); b.w.close(); }
  });

  await step('waiting deck after Re-check', async () => {
    const b = await pair('deck','deck');
    try {
      b.sim.S[SID_1] = { sess:{sessionId:SID_1, items:[{kind:'slide', slideId:'SLD900000001'}]}, deleted:false };
      b.w.localStorage.setItem('d2m-runs', JSON.stringify({[SID_1]:{deck:link(ID1),graphicSent:1}}));
      b.q('#bt-table [data-k="1"] .bt-recheck').click();
      await waitUntil(() => !b.q('#bt-check').disabled,6000);
      ok(b.qa('#bt-table [data-k="1"] .bt-choice option').map(o => o.value).join() === 'skip,clear', 'waiting restriction after Re-check');
    } finally { b.w.close(); }
  });
  // scenario F: two Continue rows. Row 1 holds a part-built draft from its deck; row 2 a built draft that this browser sent to
  // Graphic earlier (its d2m-runs record has graphicSent), so its run reaches "Continue: fetch images".
  const runF = once(async () => {
    const base = fx('deck.pptx'), QIDS = await deckQids(base), NSL = await deckSlides(base);
    const built = [...Array.from({ length: NSL }, (_, i) => ({ kind: 'slide', slideId: 'SLD9000001' + String(i).padStart(2, '0') })), ...QIDS.map(q => ({ kind: 'question', questionId: q, role: 'practice' }))];
    const b = await trio(['deck', 'deck'], { [SID_1]: { items: [{ kind: 'slide', slideId: 'SLD900000001' }, { kind: 'question', questionId: QIDS[0], role: 'practice' }] }, [SID_2]: { items: built } });
    const o = { b, prompts: { 1: new Set(), 2: new Set() } };
    o.drafts = [1, 2].map(k => { const d = b.q(`#bt-table [data-k="${k}"] .bt-draft`); return d ? d.textContent : ''; });
    o.checked = await b.checkAll([1, 2]);
    b.tickAll();
    o.chosen = b.choose(1, 'continue') && b.choose(2, 'continue');
    b.w.localStorage.setItem('d2m-runs', JSON.stringify({ [SID_2]: { deck: link(ID2), graphicSent: Date.now() - 3600000, graphicSlides: [built[0].slideId], graphicFetched: null, at: Date.now() } }));
    if (b.buildBtn().disabled) { o.gate = b.buildBtn().title; return o; }
    o.mark = b.all.length;
    // the batch answers a prompt from its MutationObserver at once; this one is created first, so it sees each prompt before
    const mos = [1, 2].map(k => { const f = b.frame(k), R = b.frameRoot(f), mo = new f.contentWindow.MutationObserver(() => o.prompts[k].add(b.primary(k))); mo.observe(R, { childList: true, subtree: true, characterData: true }); return mo; });
    b.buildBtn().click();
    o.done = await b.drive(60000);
    mos.forEach(mo => mo.disconnect());
    o.final = [1, 2].map(k => b.cell(k)); o.details = [1, 2].map(k => b.detail(k));
    o.logs = [1, 2].map(k => b.linesOf(k));
    return o;
  });
  await step('Continue row', async () => {
    const o = await runF();
    ok(/part-built/.test(o.drafts[0]) && o.checked && o.chosen, 'set-up: row 1 part-built from its deck, both rows on Continue', [o.drafts, o.chosen]);
    if (o.mark === undefined) return ok(false, 'Continue row: Build all was pressed', o.gate);
    ok(o.prompts[1].has('Continue: continue this session'), 'Continue row: the deck reached “Continue: continue this session” and the batch answered it', [...o.prompts[1]]);
    ok(o.final[0].startsWith('Exported – package ') && o.logs[0].some(l => /^found session .*part-built from this deck/i.test(l) || /part-built/.test(l)), 'Continue row: the deck finishes (Exported) from its part-built draft', [o.final[0], o.details[0]]);
  });
  await step('Continue row, question added since', async () => {  // v1.37.4 (EG G9 T2 S03): new01 is the name of a question already in the deck with its real ID
    const old = await deckQids(fx('deck.pptx')), NSL = await deckSlides(fx('deck.pptx'));
    const built = [...Array.from({ length: NSL }, (_, i) => ({ kind: 'slide', slideId: 'SLD9000001' + String(i).padStart(2, '0') })), ...old.map(q => ({ kind: 'question', questionId: q, role: 'practice' }))];
    const b = await trio(['deck-new', 'deck'], { [SID_1]: { items: built }, [SID_2]: { items: built.slice(0, 1) } });
    b.w.localStorage.setItem('d2m-ids:' + SID_1 + ':' + ID1, JSON.stringify({ new01: { id: old[0], jobId: 'oldjob' } }));
    b.q('#bt-read').click(); await waitUntil(() => !b.q('#bt-read').disabled && b.q('#bt-table [data-k="1"] .bt-draft'), 15000);
    const draft = b.q('#bt-table [data-k="1"] .bt-draft').textContent;
    await b.checkAll([1, 2]); b.tickAll();
    ok(/^Draft: part-built .*, 1 new/.test(draft) && b.choose(1, 'continue') && b.choose(2, 'skip'), 'the draft is this deck\'s, with 1 new question, and Continue is offered', draft);
    const from = b.all.length, sends = () => b.all.slice(from).filter(c => /^POST .*qms-jobs/.test(c.line)).length, exports = () => b.all.slice(from).filter(c => /^POST SAT\/new-session\/export /.test(c.line + ' ')).length;
    b.buildBtn().click();
    const asked = await waitUntil(() => b.okBlock('send'), 60000);
    ok(asked && !sends() && !exports(), 'it waits for the Send to QMS OK before anything is sent', [asked, sends(), exports()]);
    await b.drive(90000);
    const items = b.sim.S[SID_1].sess.items.filter(x => x.kind === 'question').map(x => x.questionId), added = items.filter(x => !old.includes(x));
    ok(b.cell(1).startsWith('Exported') && added.length === 1 && items.length === old.length + 1 && sends() === 1 && b.sim.S[SID_1].sess.items.filter(x => x.kind === 'slide').length === NSL,
      'only the added question is created and added, nothing twice, then exported', [b.cell(1), b.detail(1), items, sends()]);
  });
  await step('fetch images', async () => {
    const o = await runF();
    if (o.mark === undefined) return ok(false, 'fetch images: Build all was pressed', o.gate);
    ok(o.prompts[2].has('Continue: fetch images'), 'fetch images: the Continue row sent to Graphic earlier reaches “Continue: fetch images”', [...o.prompts[2]]);
    ok(o.final[1] === 'Stopped at fetch images' && o.details[1] === 'sent to Graphic earlier: finish it with Continue batch.', 'fetch images: it is Stopped at fetch images + “sent to Graphic earlier: finish it with Continue batch.”', [o.final[1], o.details[1]]);
    ok(!o.b.all.slice(o.mark).some(c => /content-assets|graphic\/fetch|fetch-from-graphic/i.test(c.line) && c.frame === 'd2m-deck-2'), 'fetch images: nothing was fetched for it');
  });

  // Phase 4 variations reuse the title, roles and text of the real fixture slides.
  async function variant(opts) {
    const deck = await JSZip.loadAsync(fx('deck-new.pptx'));
    const slide = n => 'ppt/slides/slide' + n + '.xml';
    const question = await deck.file(slide(9)).async('string');
    if (opts.update) {
      const updates = await JSZip.loadAsync(fx('deck-update.pptx'));
      deck.file(slide(5), await updates.file(slide(5)).async('string'));
    }
    if (opts.two || opts.split) deck.file(slide(5), question.replace('new01', 'new02'));
    if (opts.split) deck.file(slide(6), (await deck.file(slide(3)).async('string')).replace(SEC, OTHER).replace('Shapes', 'More shapes'));
    if (opts.fewer) deck.file(slide(7), await deck.file(slide(4)).async('string'));
    else if (opts.three || opts.split) deck.file(slide(7), question.replace('new01', 'new03'));
    return deck.generateAsync({ type: 'nodebuffer' });
  }
  const serialCases = async (b, fn) => {
    try { await fn(); } finally {
      if (!b.q('#bt-stopall').hidden) b.q('#bt-stopall').click();
      ok(await waitUntil(() => b.q('#bt-stopall').hidden, 5000), 'barrier batch ends');
      ok(b.pub.max <= 1, 'only one publish at a time');
      b.w.close();
    }
  };
  await step('WR-01 turn ends at add sections', async () => {
    const b = await pair('deck-update', 'deck-update', false, false);
    await serialCases(b, async () => {
      let release;
      b.ctl.gate['d2m-deck-1'] = { re: /slide-widget\/compile/, p: new Promise(resolve => { release = resolve; }) };
      try {
        b.buildBtn().click(); await b.until(() => b.okLines('send').length === 2); b.click('send');
        ok(await waitUntil(() => Object.keys(b.sim.jetJobs).length === 2 && b.cell(1) === 'Building', 3000),
          'WR-01 second deck sends before the first finishes slides', [b.cell(1),b.detail(2)]);
      } finally { release(); }
    });
  });
  await step("CR-01 published deck doesn't hold Publish", async () => {
    const b = await pair({ update: true }, 'deck'), release = b.hold();
    await serialCases(b, async () => {
      try {
        await b.replace('deck-update');
        b.buildBtn().click(); await b.until(() => b.okBlock('send')); b.click('send');
        await b.until(() => b.okBlock('publish')); b.click('publish');
        await b.until(() => b.primary(1) === 'I published them, continue');
      } finally { release(); }
      await b.until(() => b.okBlock('send')); b.click('send');
      await b.until(() => b.primary(2) === 'Continue: publish it for me');
      ok(!!b.okBlock('publish') && b.pub.calls.length === 1, 'CR-01 published deck leaves Publish open for a late arrival', b.detail(2));
    });
  });
  await step('WR-05 live number', async () => {
    const b = await pair('deck', { two: true });
    await serialCases(b, async () => {
      await b.replace({ two: true, three: true });
      b.buildBtn().click(); await b.until(() => b.okBlock('send'));
      ok(b.okLines('send')[0] === 'S02: send 3 new questions to QMS (the check counted 2)', 'WR-05 live number and prior count', b.okLines('send'));
    });
  });
  await step('WR-05 several sections', async () => {
    const b = await pair({split:true}, 'deck-new');
    await serialCases(b, async () => {
      b.buildBtn().click(); await b.until(() => b.okLines('send').length === 2);
      const line = b.okLines('send')[0];
      ok(line.includes('send 1 new questions') && line.includes('2 sections: 2 jobs') && !line.includes('check counted'), 'WR-05 first section compared to its own count', line);
      b.click('send');
      await b.until(() => b.qa('.bt-wait a').length === 2);
      for (const k of [1,2]) b.sim.publishNew('d2m-deck-'+k);
      b.q('.bt-wait button').click();
      await b.until(() => b.q('.bt-wait')?.textContent.includes('section 2 of 2'));
      ok(Object.keys(b.sim.qmsJobs).length === 3, 'both checked sections covered by one approval');
    });
  });
  await step('D-26 unseen Send needs a new OK', async () => {
    const b = await pair('deck','deck-update');
    await serialCases(b, async () => {
      await b.replace({update:true});
      b.buildBtn().click(); await b.until(() => b.okBlock('send')); b.click('send');
      await b.until(() => b.okBlock('publish')); b.click('publish');
      await b.until(() => b.okBlock('send') || b.q('.bt-wait'));
      ok(b.okBlock('send')?.textContent.includes('S02 reached another Send to QMS after your last OK.') &&
        !Object.keys(b.sim.qmsJobs).length && Object.keys(b.sim.jetJobs).length === 1, 'D-26 no unapproved new job before second OK');
      if (b.okBlock('send')) {
        b.click('send'); await b.until(() => b.q('.bt-wait'));
        ok(Object.keys(b.sim.qmsJobs).length === 1, 'D-26 sends only once after the second OK');
      }
    });
  });
  await step('D-26 changed second section', async () => {
    const b = await pair('deck', {split:true});
    await serialCases(b, async () => {
      await b.replace({split:true, fewer:true});
      b.buildBtn().click(); await b.until(() => b.okBlock('send')); b.click('send');
      await b.until(() => b.q('.bt-wait'));
      b.sim.publishNew('d2m-deck-2'); b.q('.bt-wait button').click();
      await b.until(() => b.okBlock('send') || b.q('.bt-wait'));
      const line = b.okLines('send')[0] || '';
      ok(line.includes('send 1 new questions to QMS (the check counted 2)') && Object.keys(b.sim.qmsJobs).length === 1,
        'D-26 changed count requires approval before second section', line);
      ok(!line.includes('2 jobs'), 'completed first job excluded from renewed approval', line);
    });
  });
  await step('D-26 unchanged updates new questions and moves', async () => {
    const b = await pair({update:true},'deck',true);
    await serialCases(b, async () => {
      b.buildBtn().click(); await b.until(() => b.okLines('send').length === 2);
      const line = b.okLines('send')[0];
      ok(line.includes('send 1 new') && line.includes('move 1') && line.includes('send 1 updates'), 'mixed Send lists all three parts',line);
      b.click('send');
      await b.until(() => b.okLines('publish').length === 2); b.click('publish');
      await b.until(() => b.q('.bt-wait'));
      b.sim.publishNew('d2m-deck-1'); b.q('.bt-wait button').click();
      await b.until(() => b.okBlock('publish') || b.okBlock('export') || b.okBlock('send'));
      ok(!b.okBlock('send'), 'unchanged mixed deck needs no second Send');
      if (b.okBlock('publish')) b.click('publish');
      await b.until(() => b.okLines('export').length === 2);
      b.click('export'); await b.until(() => b.q('#bt-stopall').hidden);
      ok(b.pub.max === 1 && Object.keys(b.sim.qmsJobs).length === 1, 'mixed batch finishes with serial publishing');
    });
  });
  await step('IN-01 job link', async () => {
    const id = '00000000-0000-4000-8000-000000000010';
    const b = await waiting('deck-new','deck',{bad:id});
    await serialCases(b, async () => {
      ok(b.q('.bt-wait a')?.href === 'https://qms.nagwa.com/questions/' + id, 'IN-01 UUID new question job links to QMS');
    });
  });
  await step('IN-03 releasing lines', async () => {
    const b = await trio(['deck-new','deck-new','deck-new']);
    await serialCases(b, async () => {
      await b.checkAll(b.ks); b.tickAll(); b.buildBtn().click();
      if (!await waitUntil(() => b.okLines('send').length === 3, 6000)) throw Error('missing Send');
      b.okBlock('send').querySelector('button').click();
      await waitUntil(() => b.primary(1) === 'I published them, continue', 5000);
      const lines = b.okLines('send');
      ok(lines.length === 2 && lines[0].startsWith('S02:') && lines[1].startsWith('S03:'), 'IN-03 only active and queued rows remain',lines);
    });
  });

  console.log(`wall time: ${((Date.now() - T0) / 1000).toFixed(1)} s`);
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails);
})().catch(e => { console.error(e); process.exit(1); });
