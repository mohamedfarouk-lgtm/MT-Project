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
const updLater = {}, moveJobs = [], pendingJobs = {}, qmsTabs = [], QCONTENT = {}, qatLog = [], audioGen = [], qatPastes = [];

const usIdx = process.argv.indexOf('--userscript'), userscript = usIdx > 0 ? path.resolve(process.argv[usIdx + 1]) : null;
const extDir = path.resolve(userscript ? path.join(__dirname, '../extension') : (process.argv[2] || path.join(__dirname, '../extension')));
const dry = process.argv.includes('--dry');
const outIdx = process.argv.indexOf('--out'), outFile = outIdx > 0 ? process.argv[outIdx + 1] : null;
const stopIdx = process.argv.indexOf('--stop-when'), stopWhen = stopIdx > 0 ? new RegExp(process.argv[stopIdx + 1]) : null;  // press ■ Stop when a log line matches
let deckBytes = fs.readFileSync(path.join(__dirname, 'fixtures', process.env.DECK || 'deck.pptx'));  // DECK=deck-more.pptx: picture + two-part question
const mtZip = fs.readFileSync(path.join(__dirname, '../../mt-validation/data/input/issue/132175607851_mt.zip'));

const SID = '111122223333', SEC = '444455556666', OTHER = '555566667777';
const QS = { '777788889999': SEC, '777788880000': SEC, '999900001111': OTHER, '888899990000': SEC };

/* ---------- the simulated tools ---------- */
const sess = { sessionId: SID, revision: 1, items: [], sections: [], slideRefs: {}, metadata: { title: '' } };
let srcRefused = 0; const refreshes = [];
let slideN = 0, metaReads = 0, deleted = false, exportBody = null; const addBatches = [], figN = {};  // v1.33.2: what add-batch and export received  // deleted: v1.25 Clear draft removed the draft (the tool then answers 404)
const CT = process.env.COURSE_TYPE || 'Full Curriculum';  // COURSE_TYPE='Exam Models': a session type whose questions from other sections go in as Temp sections
const admin = { metasession_title: 'Session 21: Shapes Around Us', metasession_type: CT, course_type: CT, season: 2, term: 1, grade: process.env.GRADE || 'G4', language: 'en', country: 'eg', subject: 'English' };
const section = id => ({ section_title: id === SEC ? 'Shapes' : 'Other shapes', question_ids: Object.keys(QS).filter(q => QS[q] === id), subject_id: process.env.MMT_SHAPES === 'real' ? '817120207197' : 7, subject: 'English', term_code: 't1', grade_id: process.env.MMT_SHAPES === 'real' ? '923158968214' : '4', section_type: 'regular',
  ...(process.env.MMT_SHAPES === 'real' ? { subject_name: 'English', subject_language_iso_code: 'en', grade_url_text: '4', country_iso_code: 'eg', country_localization_key: 'Egypt', language_name: 'English' } : {}) });  // real: the Questions tool's section layout (sample 2026-12-03)
function route(method, p, body) {
  const u = new URL(p, 'https://content-tools.nagwa.com');
  const P = u.pathname.replace('/session-authoring-tool/api', 'SAT').replace('/questions-authoring-tool/api', 'QAT');
  const bump = () => { sess.revision++; };
  if (P === 'SAT/auth/session') return { ok: true, user: { email: 'tester@nagwa.com' } };
  if (P === 'QAT/session-tags') return {};
  if (P === 'QAT/qms-jobs/JOBLATE') return { job: { job_status: 'completed', job_status_payload: { questions: qmsJob.map(id => ({ id, status: 'passed' })) } } };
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
  // v1.22 the Questions tool's Generate Audio (its body as read from the tool's code: transcript, voice, instruction)
  if (P === 'QAT/generate-audio' || P === 'QAT/generate-multi-audio') { audioGen.push({ path: P.slice(4), ...body }); return { success: true, audio: 'UklGRiQAAABXQVZF', mimeType: 'audio/wav', url: `temp-audio/a${audioGen.length}.wav`, ...(body.transcript ? { transcript: body.transcript } : {}) }; }
  if (P === 'SAT/new-session') return deleted || (u.searchParams.get('session_id') && u.searchParams.get('session_id') !== SID) ? [404] : { session: JSON.parse(JSON.stringify(sess)) };
  if (P === 'SAT/new-session/open') { deleted = false; return { ok: true }; }
  if (P === 'SAT/new-session/delete') { if (body.sessionId !== SID) return [404]; Object.assign(sess, { items: [], sections: [], slideRefs: {} }); slideN = 0; deleted = true; return { ok: true }; }  // v1.25 the tool's Clear Draft
  if (P === 'SAT/new-session/sections/add-from-qms') { sess.sections.push({ sectionId: body.sectionId, title: section(body.sectionId).section_title, sectionType: body.sectionType || 'regular' }); bump(); return { ok: true }; }
  if (P === 'SAT/new-session/sections/refresh-from-qms') { refreshes.push(body.sectionId); return { ok: true }; }
  // SRC_STALE=1 (v1.33.5): the session's copy of the section is older than QMS until it is refreshed; =missing: refused every time
  if (P === 'SAT/new-session/questions/add-batch' && process.env.SRC_STALE && (process.env.SRC_STALE === 'missing' || !srcRefused || !refreshes.length)) { if (!srcRefused) refreshes.length = 0; srcRefused++; if (process.env.SRC_STALE === 'missing') QS['777788889999'] = OTHER; /* =missing: QMS has the question in another section (v1.33.6: its own record decides) */ return [400, 'This Question is not part of the source QMS Section.']; }
  if (P === 'SAT/content-assets/resolve') return body.sourceType === 'pictogram' && body.sourceId === '563108023125' ? { ok: true, asset: { contentHash: 'H1' } } : { ok: false };
  if (P === 'SAT/new-session/images/send-to-graphic') return process.env.GRAPHIC_FAIL  // v1.36.3: the Session tool's answer for G3 T2 S01
    ? { ok: false, registered: 1, uploaded: 0, failed: 1, placeholderCount: 1, registerFailed: [], uploadFailed: [{ slideId: '960180723046', error: 'The PDF was uploaded but no matching Graphic sheet rows were updated.' }] }
    : { ok: true, placeholders: 1 };
  // GRAPHIC=1 (v1.28): Fetch images answers as the tool's progress stream; round 1 = Graphic not done yet, round 2 = picture filled in
  if (P === 'SAT/new-session/images/fetch') { const ph = (saves.find(b => JSON.stringify(b.widgetCanvas || {}).includes('image_placeholder')) || {}).slideId;
    const res = graphicRound < 2 ? { applied: 0, skipped: 0, failed: 0, pending: 1, results: [{ status: 'pending', slideId: ph }] } : { applied: 1, skipped: 0, failed: 0, pending: 0, results: [{ status: 'applied', slideId: ph }] };
    // round 2: the tool puts Graphic's picture into the placeholder widget (its src); a TeX override is left as it was
    if (graphicRound >= 2) for (const b of saves.filter(b => b.slideId === ph)) for (const w of b.widgetCanvas.widgets || []) if (w.content && w.content.metadata && w.content.metadata.sourceType === 'image_placeholder') w.content.src = 'assets/graphic_865174687891.png';
    return { ndjson: [{ type: 'progress', phase: 'checking_queue', message: 'Checking…' }, { type: 'result', result: res }] }; }
  // v1.29 the tool's add-slide (copy a slide from another session): the copy gets a new slide ID in this session
  if (P === 'SAT/new-session/add-slide') { copies.push(body); const id = 'CPY' + String(copies.length).padStart(9, '0'); sess.items.push({ kind: 'slide', slideId: id, sourceSlideId: body.sourceSlideId }); sess.slideRefs[id] = { slideId: id }; bump(); return { ok: true, slideId: id, slideRef: { sourceSessionId: body.sourceSessionId } }; }
  // v1.33.4 the editing window's (and Continue's) read of one slide: its latest save
  if (P === 'SAT/new-session/slide-widget') { const b = saves.filter(b => b.slideId === u.searchParams.get('slide_id')).pop(); return b ? { widgetCanvas: JSON.parse(JSON.stringify(b.widgetCanvas)), tex: b.tex, slideRef: { slideId: b.slideId, slideTitle: b.slideTitle } } : [404]; }
  if (P === 'SAT/new-session/slide/compile-preview') { previews.push(body.slideId); return { ok: true }; }
  // ADD_NEEDS_HASH=1: the Session tool refuses a picture its lookup didn't find (no resolvedContentHash)
  if (P === 'SAT/new-session/slides/assets/add-from-content' && process.env.ADD_NEEDS_HASH && !body.resolvedContentHash) return [400];
  // FIG_NAMES=1: files named as the Session tool names them, <slideId>_fig<n> in the order they are added to a slide (v1.33.7)
  if (P === 'SAT/new-session/slides/assets/add-from-content' && process.env.FIG_NAMES) { const n = (figN[body.slideId] = (figN[body.slideId] || 0) + 1); const f = `${body.slideId}_fig${n}.jpg`; return { src: `data/new_sessions/${SID}/slides/${body.slideId}/${f}`, filename: f, metadata: { sourceId: body.sourceId, sourceType: body.sourceType } }; }
  if (P === 'SAT/new-session/slides/assets/add-from-content') return { src: 'assets/' + body.sourceId + '.svg', filename: body.sourceId + '.svg', metadata: {} };
  // PNG_UPLOAD=1: a picture uploaded to the slide (v1.17.1: a pictogram the Session tool can't decode, made into a PNG in Chrome)
  if (P === 'SAT/new-session/slide-canvas/upload-image') { const f = body.get('file'); uploads.push(`${body.get('slideId')} ${f.name} ${f.type}`); return { ok: true, src: `${body.get('slideId')}_${f.name}`, filename: f.name }; }
  if (P === 'SAT/new-session/slide-widget/ensure-workspace') return { slideId: 'SLD' + String(++slideN).padStart(9, '0') };
  // v1.33.1: the real Session tool checks every widget's size (seen live 2026-12-08: “Slide 847194238531 validation failed:
  // Widget width must be greater than 0. at widgets[0].position.width”)
  if (/^SAT\/new-session\/slide-widget\/(compile|save)$/.test(P) && body.widgetCanvas) {
    const k = (body.widgetCanvas.widgets || []).findIndex(w => !(w.position && w.position.width > 0));
    if (k >= 0) { refusedWidth.push(body.slideId); return [400, `Slide ${body.slideId} validation failed: Widget width must be greater than 0. at widgets[${k}].position.width`]; }
  }
  if (P === 'SAT/new-session/slide-widget/compile') { compiles.push(body);
    if (process.env.CARDS_FAIL && body.widgetCanvas.exportMode === 'absolute') return [400];  // CARDS_FAIL=1: the tool refuses the card layout
    return { previewPngPath: 'p/' + body.slideId + '.png' }; }
  if (P === 'SAT/new-session/slide-widget/save' && process.env.DROP_SLIDE && body.slideId.endsWith('2')) return { ok: true };  // test: a save that silently did nothing
  if (P === 'SAT/new-session/slide-widget/save') { saves.push(body); sess.items.push({ kind: 'slide', slideId: body.slideId, inRecapZone: !!body.inRecapZone }); sess.slideRefs[body.slideId] = { slideId: body.slideId }; bump(); return { ok: true }; }
  if (P === 'SAT/new-session/questions/add-batch') { addBatches.push(body); for (const q of body.questions) { sess.items.push({ kind: 'question', questionId: q.questionId, role: q.role }); sess.slideRefs['Q' + q.questionId] = { questionId: q.questionId };
    // PART_TYPES=1 (v1.36.2, live 2026-12-17): a multi-part question whose parts 1-2 are mcq and 3+ frq; add-batch stamps part 1's type on every part's ref
    const mp = process.env.PART_TYPES && /^(\d{12})\.(\d{1,2})$/.exec(q.questionId); if (mp) { const n = body.questions.filter(x => x.questionId.startsWith(mp[1] + '.')).length + 2; (sess.questionRefs = sess.questionRefs || {})[q.questionId] = { questionId: q.questionId, partNumber: +mp[2], questionType: 'mcq', parts: Array.from({ length: Math.max(n, 3) }, (_, i) => ({ partNumber: i + 1, questionType: i < 2 ? 'mcq' : 'frq' })) }; } }
    bump(); return { addedCount: body.questions.length }; }
  if (P === 'SAT/new-session/save') { Object.assign(sess, body.session); bump(); return { ok: true }; }
  // … and (live 2026-12-23) the readiness check refuses it too
  if (P === 'SAT/new-session/export-readiness' && process.env.PART_TYPES) { const bad = Object.values((sess || {}).questionRefs || {}).filter(r => { const p = (r.parts || []).find(p => p.partNumber === r.partNumber); return p && p.questionType !== r.questionType; }); if (bad.length) return { ok: false, blockers: bad.map(r => ({ code: 'mt_question_api', message: `Question ${r.questionId}: type mismatch - XML '${r.questionType}', API 'frq'` })) }; }
  if (P === 'SAT/new-session/export-readiness') return { blockers: [], validationWarnings: [], uxSummary: { compileSlides: slideN, questionsReferenced: Object.keys(QS).length } };
  if (P === 'SAT/new-session/export' && process.env.PART_TYPES) { const bad = Object.values(sess.questionRefs || {}).find(r => { const p = (r.parts || []).find(p => p.partNumber === r.partNumber); return p && p.questionType !== r.questionType; }); if (bad) return [400, `Question ${bad.questionId} (live '${bad.questionId}'): type mismatch - XML '${bad.questionType}', API 'frq'`]; }
  if (P === 'SAT/new-session/export') { exportBody = body; } if (P === 'SAT/new-session/export') return { jobId: 'J1', operationId: 'O1' };
  if (P === 'SAT/session/finalize-status' && process.env.EXPORT502 === 'restart' && export502 >= 2) return { state: 'interrupted', phase: 'interrupted', done: true, errorCode: 'export_interrupted_by_server_restart' };
  if (P === 'SAT/session/finalize-status') return { state: 'completed', phase: 'done', done: true };
  if (P === 'SAT/session/download-mt') return { bytes: mtZip };
  return [404];
}

/* ---------- the page ---------- */
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: userscript ? 'dangerously' : 'outside-only', pretendToBeVisual: true });  // the userscript puts the engine in with a <script>
const w = dom.window;
const GFX_NOTIFY = 'https://script.google.com/macros/s/AKfyGFXNOTIFY/exec', gfxWatches = [];
if (process.env.FIX_OPEN) w.localStorage.setItem('d2m-fixes:' + SID, JSON.stringify({ 777788889999: { state: 'saved', content: { parts: [] }, before: { parts: [] } } }));
if (process.env.GFX) w.localStorage.setItem('d2m-gfx-notify-url', GFX_NOTIFY);  // v1.34: Graphics notify set up in this browser
// TOOL_RELEASE=<release>: the Session tool page loads that frontend release (v1.26 warns when it isn't the editing window's)
if (process.env.TOOL_RELEASE) { const sc = w.document.createElement('script'); sc.src = `https://session-authoring-tool-assets.nagwa.com/cdn/public/frontend/releases/${process.env.TOOL_RELEASE}/assets/${process.env.TOOL_FILE || 'index'}-Test1234.js`; w.document.head.appendChild(sc); }
let graphicRound = 0; const previews = [], graphicStatus = [], copies = [];
const calls = [], checkpoints = [], uploads = [], pictureFetches = [], compiles = [], saves = [], refusedWidth = [];
// an old Illustrator pictogram (DOCTYPE with entities, Illustrator data in <foreignObject>), as on images.nagwa.com
const OLD_SVG = `<?xml version="1.0"?>
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [
<!ENTITY ns_ai "http://ns.adobe.com/AdobeIllustrator/10.0/">
]>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:i="&ns_ai;" viewBox="0 0 10 10"><switch><foreignObject requiredExtensions="&ns_ai;" width="1" height="1"><i:pgfRef/></foreignObject><g><rect width="10" height="10"/></g></switch><i:pgf>DATA</i:pgf></svg>`;
let lastActivity = Date.now();
const norm = s => String(s).replace(/([?&]t=)\d+/g, '$1T').replace(/d2m-\d{12}-\d+/g, 'd2m-KEY');
// HANG=lost|landed|stop (v1.31.3, Mohamed): the first slide save never answers. lost: it never reached the draft; landed: it
// did, only the answer never came; stop: the person presses Stop while it hangs. A hung call ends only if the page cancels it.
let hung = 0, hungAt = 0, read502 = 0, export502 = 0;
w.fetch = async (input, init = {}) => {
  // TOOL_CODE=same|changed|none (v1.43.2): the newer release's code has the parts we use as they are, has one changed, or can't be read
  if (/\/frontend\/releases\//.test(String(input && input.url || input))) { const t = fs.readFileSync(path.join(extDir, 'sat-editor.js'), 'utf8'), c = process.env.TOOL_CODE; if (!c || c === 'none') return new Response('no', { status: 403 }); return new Response(c === 'same' ? t : t.replace('name:`pmatrix to MatrixNotation`', 'name:`pmatrix`')); }
  lastActivity = Date.now();
  await new Promise(r => realSetTimeout(r, 15));  // like a server: each call takes a moment
  const url = String(input), method = (init.method || 'GET').toUpperCase();
  if (process.env.EXPORT502 && export502 < 2 && /finalize-status/.test(url)) { export502++; return new Response('', { status: 502 }); }
  if (process.env.READ502 && read502 < 2 && /\/new-session\?session_id=/.test(url) && saves.length) { read502++; return new Response('', { status: 502 }); }
  if (process.env.HANG && !hung && url.includes('/new-session/slide-widget/save')) {
    hung = 1; hungAt = calls.length; calls.push('POST SAT/new-session/slide-widget/save (no answer)');
    if (process.env.HANG === 'landed') { const b = JSON.parse(init.body); sess.items.push({ kind: 'slide', slideId: b.slideId, inRecapZone: !!b.inRecapZone }); sess.slideRefs[b.slideId] = { slideId: b.slideId }; saves.push(b); }
    if (process.env.HANG === 'stop') realSetTimeout(() => root().querySelector('#d2m-stop').click(), 300);
    return new Promise((res, rej) => { if (init.signal) init.signal.addEventListener('abort', () => rej(new w.DOMException('The operation was aborted.', 'AbortError'))); });
  }
  if (/docs\.google\.com\/presentation\/d\/[\w-]+\/export\/pptx/.test(url)) { calls.push('GET deck export'); return userscript ? new Response('', { status: 403 }) : new Response(deckBytes, { status: 200 }); }  // userscript: like a Nagwa-only deck, the plain download is refused
  if (/^https:\/\/script\.google/.test(url)) { calls.push('GET comments api'); return new Response(JSON.stringify({ slides: /^(on|off)$/.test(process.env.GRAPHIC_FAIL || '') ? Array.from({ length: +process.env.DECK_SLIDES }, (_, i) => ({ slide: i + 1, slideId: 'g_page' + (i + 1), pictures: [], slideComments: [], staleTargets: [] })) : [] }), { status: 200 }); }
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
      // UPD_TYPE=1 (v1.41.0): the update changes only the type: QMS still has the question with the same text and its old type
      if (process.env.UPD_TYPE) for (const j of jsons) { updLater[j.question_id] = j.content; QCONTENT[j.question_id] = { ...j.content, parts: j.content.parts.map(p => ({ ...p, type: 'opinion' })) }; }
      return Response.json({ user_id: '1', original_filename: f.zipFile, job_type: 'update', job_id: jobId });
    }
    calls.push(`${method} JET${J} (not simulated)`); return new Response('{}', { status: 404 });
  }
  let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
  const strip = b => b && typeof b === 'object' ? JSON.stringify(b, (k, v) => (k === 'session' || k === 'tex' || k === 'widgetCanvas' || k === 'metadata') ? '…' : v) : '';
  calls.push(norm(`${method} ${url.replace(/^https:\/\/(beta-)?content-tools\.nagwa\.com/, '')} ${strip(body)}`).trim());
  const r = route(method, url, body);
  if (Array.isArray(r)) return new Response(JSON.stringify({ error: r[1] || 'not found' }), { status: r[0], headers: { 'content-type': 'application/json' } });
  if (r.bytes) return new Response(r.bytes, { status: 200 });
  if (r.ndjson) return new Response(r.ndjson.map(x => JSON.stringify(x)).join('\n') + '\n', { status: 200, headers: { 'content-type': 'application/x-ndjson' } });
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
// v1.20 the approved skips sheet (as Google's CSV); SKIPS=none: one row fewer
const SKIPS_SHEET = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo\/gviz\/tq\?tqx=out:csv&sheet=skipping_validations&range=A:C/;
const SKIPS_CSV = '"metasession_id","section_id","permission_tag"\n"486130751356","715191083653","free_worksheet_question_count"\n' + (process.env.SKIPS === 'none' ? '' : '"132175607851","","extra_regular_sections"\n');
let skipsFetches = 0; const gfxFetches = [];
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
  w.GM_registerMenuCommand = () => {};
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
    if (o.url === GFX_NOTIFY) { gfxWatches.push(o.data); return o.onload({ status: 200, responseHeaders: 'content-type: application/json\r\n', responseText: JSON.stringify({ ok: true, watching: 'x', alreadyDone: 0 }) }); }
    if (/^https:\/\/docs\.google\.com\/spreadsheets\/d\/(1E9VPDP4|1NeIf27K)\w+\/gviz\/tq\?tqx=out:csv&headers=1&gid=\d+&tq=/.test(o.url)) {  // v1.34 Graphics sheets
      gfxFetches.push(o.url); const orig = /1E9VPDP4.*gid=0&/.test(o.url), lang = /gid=226753432/.test(o.url);
      return o.onload({ status: 200, responseHeaders: 'content-type: text/csv; charset=utf-8\r\n', responseText: orig ? '"Image ID","Slide Number","Slide PDF","Image ID","Pictogram ID","Status","Session Tagging"\n"imgq_a","3","https://drive.google.com/file/d/abc/view","903123130193","","READY","EG_G04_T1_English_S21_Regular"\n'
        : lang ? '"Question ID","Figures Count","Link","Job ID","Session Tagging","Conduction Date","Priority","Graphics Member","Date","Graphics Status"\n"163126794746","1","","","EG_G04_T1_English_S21_Regular","","","","2/6/2027",""\n' : '"Question ID","Session Tagging","Graphics Status"\n' });
    }
    if (SKIPS_SHEET.test(o.url)) { skipsFetches++; return o.onload({ status: 200, responseText: SKIPS_CSV, responseHeaders: 'content-type: text/csv; charset=utf-8\r\n' }); }
    o.onerror({ error: 'not simulated' });
  }, 5);
  // jsdom leaves event.source empty in postMessage; Chrome sets it to the window
  w.postMessage = (data, origin) => realSetTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
  w.eval(fs.readFileSync(userscript, 'utf8'));
  w.document.querySelector('#d2m-launcher').shadowRoot.querySelector('#go').click();
} else {
  if (process.env.PNG_UPLOAD || process.env.DECK_LATER || /^(on|off)$/.test(process.env.GRAPHIC_FAIL || '')) {
    // the extension's bridge.js + background.js, for the pictogram SVG only (a deck download is answered "not here" → plain fetch)
    w.document.documentElement.dataset.d2mBridge = '1';
    w.postMessage = (data, origin) => realSetTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);
    w.addEventListener('message', e => {
      const t = e.data && e.data.__d2m;
      if (t === 'skips-fetch') { skipsFetches++; return w.postMessage({ __d2m: 'skips-fetch-result', id: e.data.id, ok: true, text: SKIPS_CSV }); }
      if (t === 'graphics-fetch') {  // GRAPHIC_FAIL=on: the Session tool's rows for the saved placeholders are on the sheet; off: none
        const refs = process.env.GRAPHIC_FAIL === 'on' ? saves.flatMap(s => ((s.widgetCanvas || {}).widgets || []).map(x => ((x.content || {}).metadata || {}).placeholderId).filter(Boolean)) : [];
        return w.postMessage({ __d2m: 'graphics-fetch-result', id: e.data.id, ok: true, errors: {}, tabs: { 'slides-details': ['Image ID,Slide Number,Slide PDF,Image ID,Pictogram ID,Status,Session Tagging', ...refs.map(x => `${x},3,,,,PENDING,${e.data.tag}`)].join('\n') } });
      }
      if (t === 'writer-call' && e.data.payload.action === 'watch-graphics') return w.postMessage({ __d2m: 'writer-call-result', id: e.data.id, ok: true, data: { ok: true } });
      if (t === 'writer-call' && process.env.DECK_LATER) return w.postMessage({ __d2m: 'writer-call-result', id: e.data.id, ok: true, data: { ok: true, results: Object.fromEntries((e.data.payload.pairs || []).map(([tmp]) => [tmp, { slides: [9] }])) } });
      if (t !== 'picture-fetch' && t !== 'deck-fetch') return;
      const ok = t === 'picture-fetch' && !process.env.GRAPHIC_FAIL && /^https:\/\/images\.nagwa\.com\/pictogram\/\d{12}\.svg$/.test(e.data.url);
      if (ok) pictureFetches.push(e.data.url);
      w.postMessage({ __d2m: t + '-result', id: e.data.id, ...(ok ? { ok: true, text: OLD_SVG } : { ok: false, error: 'not simulated' }) });
    });
  }
  for (const f of ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'layout-parts.js', 'question-parts.js', 'engine.js']) if (fs.existsSync(path.join(extDir, f))) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
}

/* ---------- a fake Questions Authoring Tool page (iframe): editor, section, Preview, Create JSON, Download ZIP ---------- */
// Enough of the real page for the engine's steps (ids and behaviour seen in the real tool, 2026-12-03). Create JSON keeps an
// “id:” header's ID, else gives a new one (that is what reserves IDs in the real tool: recorded as "GET QAT generate-ids").
class FakeDataTransfer { constructor() { this.d = {}; } setData(k, v) { this.d[k] = v; } getData(k) { return this.d[k] || ''; } }
w.DataTransfer = FakeDataTransfer;
w.ClipboardEvent = class extends w.Event { constructor(t, o = {}) { super(t, o); this.clipboardData = o.clipboardData; } };
let qmsJob = [], mmtFetchFn = null;
// DECK_LATER: the added question goes in the middle of its section (S03 slide 27), so its slide and the last question's change places
let laterBytes = null;
const laterReady = !process.env.DECK_LATER ? null : (async () => {
  const z = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', process.env.DECK_LATER))), f = n => `ppt/slides/slide${n}.xml`;
  const a = await z.file(f(8)).async('string'), b = await z.file(f(9)).async('string');
  z.file(f(8), b); z.file(f(9), a); laterBytes = await z.generateAsync({ type: 'nodebuffer' });
})();
function fakeQat(f) {
  const fw = f.contentWindow, d = f.contentDocument;
  if (!d.body) { if (!d.documentElement) d.appendChild(d.createElement('html')); d.documentElement.innerHTML = '<head></head><body></body>'; }
  d.body.innerHTML = `<div id="questionInput-editor" contenteditable="true"></div><input id="mainSectionIdInput"><button id="fetchSectionBtn"></button>
    <div id="sectionMetadataDisplay"></div><button data-action="ltr"></button><button id="smart-analyze-btn"></button><div id="chips"></div>
    <button id="convert-json-btn"></button><button id="downloadZipBtn"></button><div id="cards"></div>`;
  if (!('innerText' in fw.HTMLElement.prototype)) Object.defineProperty(fw.HTMLElement.prototype, 'innerText', { get() { return this.textContent; }, configurable: true });
  d.execCommand = () => true;
  const ed = d.getElementById('questionInput-editor');
  // the editor's own audio insert (richTextManager.insertAudioPlaceholder): replaces the selection with its audio placeholder
  fw.richTextManager = { generatedAudioUrl: null, async insertAudioPlaceholder(b64, transcript, mime, opts) {
    const sel = fw.getSelection(), r = sel.getRangeAt(0); r.deleteContents();
    const m = d.createElement('span'); m.className = 'audio-placeholder-wrapper'; const a = d.createElement('audio');
    a.setAttribute('transcript', transcript); a.setAttribute('data-voice', opts.voice || ''); if (this.generatedAudioUrl) a.setAttribute('data-server-url', this.generatedAudioUrl);
    m.appendChild(a); r.insertNode(m); qatLog.push(`insert audio ${opts.voice} “${transcript}” ${mime} ${this.generatedAudioUrl}`); this.generatedAudioUrl = null; } };
  ed.dispatchEvent = ev => { if (ev.type === 'paste') { ed.textContent = ev.clipboardData.getData('text/plain'); qatPastes.push(ed.textContent); } return true; };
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
    qatLog.push('editor ' + ed.innerHTML);
    let m = d.getElementById('jsonOutputModal'); if (!m) { m = d.createElement('div'); m.id = 'jsonOutputModal'; d.body.appendChild(m); }
    m.textContent = JSON.stringify(made.length === 1 ? made[0] : made, null, 2) + ' Copy JSON';
    const c = d.createElement('button'); c.id = 'json-modal-close-btn'; c.onclick = () => m.remove(); m.appendChild(c);
  };
  if (process.env.DECK_LATER) {  // Send to QMS, published at once
    const b = d.createElement('button'); b.id = 'sendToQmsBtn'; d.body.appendChild(b);
    fw.fetch = async () => { made.forEach(j => { QS[j.question_id] = j.section_id; }); qmsJob = made.map(j => j.question_id); calls.push('POST QAT/qms-jobs ' + qmsJob.join(',')); return Response.json({ job_id: 'JOBLATE' }); };
    b.onclick = () => fw.fetch('/questions-authoring-tool/api/qms-jobs', { method: 'POST' });
  }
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
const log0 = () => [...root().querySelectorAll('#d2m-log .d2m-line')].map(text);
(async () => {
  await new Promise(r => realSetTimeout(r, 50));
  q('#d2m-url').value = 'https://docs.google.com/presentation/d/1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx/edit';
  if (w.MMTValidate && w.MMTValidate.validateDeck) { const real = w.MMTValidate.validateDeck; w.MMTValidate.validateDeck = (b, o) => { mmtFetchFn = o.fetchFn; return real(b, o); }; }
  if (laterReady) await laterReady;
  if (q('#d2m-dryrun')) (dry ? q('#d2m-dryrun') : q('#d2m-build')).click();  // v1.12 panel
  else { q('#d2m-dry').checked = dry; q('#d2m-read').click(); }                // v1.11 panel
  let failed = null, lastLines = 0, stopped = 0, continued = 0;
  for (;;) {
    await new Promise(r => realSetTimeout(r, 20));
    if (stopWhen && !stopped && [...root().querySelectorAll('#d2m-log .d2m-line')].some(l => stopWhen.test(text(l)))) { stopped = calls.length; q('#d2m-stop').click(); }
    // CONTINUE=1 (with --stop-when): once the stopped run has ended, press Continue… and pick the session (v1.25)
    if (process.env.CONTINUE && stopped && !continued && !q('#d2m-build').disabled) { continued = calls.length;
      // DECK_LATER=<deck> (v1.37.4): the writer changed the deck after the build; its new01 was the name of a question an earlier run already created (its ID is in the deck)
      if (process.env.DECK_LATER) { deckBytes = laterBytes; w.localStorage.setItem(`d2m-ids:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`, JSON.stringify({ new01: { id: '777788889999', jobId: 'oldjob', at: 'then' } })); }
      // PC_FIX=1 (v1.46.0): the updated question was edited again in a build on this PC, and that edit was published
      if (process.env.PC_FIX) { const f = {}; for (const [id, c] of Object.entries(QCONTENT)) { const now = JSON.parse(JSON.stringify(c)); now.parts[0].stem = '<p>Edited on this PC</p>'; f[id] = { state: 'done', at: 5, before: c, content: now, oldJobs: [] }; QCONTENT[id] = now; } if (!Object.keys(f).length) { failed = 'no update was published'; break; } w.localStorage.setItem('d2m-pc-fixes:' + SID, JSON.stringify(f)); }
      q('#d2m-continue').click(); await new Promise(r => realSetTimeout(r, 20));
      const pick = [...root().querySelectorAll('#d2m-actions button')].find(b => text(b) === `Continue ${SID}`); if (!pick) { failed = 'Continue… listed no session'; break; } pick.click(); lastActivity = Date.now(); continue; }
    // GRAPHIC=1: each time the run ends waiting for Graphic, press Continue… and pick the session (twice: pending, then filled)
    if (process.env.GRAPHIC && graphicRound < 2 && !q('#d2m-build').disabled && /Waiting for Graphic/.test(text(q('#d2m-ptxt')))) {
      graphicStatus.push(log0().slice(-3).join(' ')); graphicRound++; q('#d2m-continue').click(); await new Promise(r => realSetTimeout(r, 20));
      const pick = [...root().querySelectorAll('#d2m-actions button')].find(b => text(b) === `Continue ${SID}`); if (!pick) { failed = 'Continue… listed no session'; break; } pick.click(); lastActivity = Date.now(); continue; }
    const btns = [...root().querySelectorAll('#d2m-actions button')];
    const self = process.env.SELF_PUBLISH && btns.find(b => /publish it myself/i.test(text(b)));  // SELF_PUBLISH=1: answer “I’ll publish it myself”
    if (self) { checkpoints.push(text(self)); self.click(); continue; }
    const go = btns.find(b => /^(Continue|I published|build anyway)/i.test(text(b)));
    const retry = btns.find(b => /^Retry/.test(text(b)));
    if (retry) { failed = text(retry); break; }
    if (go && process.env.UPD_TYPE && /^I published/.test(text(go))) Object.assign(QCONTENT, JSON.parse(JSON.stringify(updLater)));
    // FIX_OPEN=1 (v1.41.0): a question fixed in the preview and not sent; it is finished when Export asks again
    if (go && process.env.FIX_OPEN && text(go) === 'Continue: export MT package' && checkpoints.includes(text(go))) w.localStorage.removeItem('d2m-fixes:' + SID);
    // FIX_LATE=1 (v1.41.0): a fix comes into the session while Export is being asked
    if (go && process.env.FIX_LATE && text(go) === 'Continue: export MT package') { calls.push('OK to export'); w.localStorage.setItem('d2m-fixes:' + SID, JSON.stringify({ 777788889999: { state: 'done', at: 5, content: { parts: [] }, before: { parts: [] } } })); }
    if (go) { checkpoints.push(text(go)); go.click(); lastActivity = Date.now(); continue; }
    const n = root().querySelectorAll('#d2m-log .d2m-line').length;
    if (n !== lastLines) { lastLines = n; lastActivity = Date.now(); }
    if (Date.now() - lastActivity > 10000) break;
  }
  if (process.env.UPD_TYPE) {
    const g = failed ? `stopped at ${failed}` : !Object.keys(updLater).length ? 'no update was sent' : !log0().some(l => /^Before Export: QMS doesn't show these update/.test(l)) ? 'an update that changes only the type was taken as published' : !exportBody ? 'not exported after it was published' : '';
    console.log(g ? `FAIL update of the type: ${g}` : 'PASS update of the type: not published until QMS has the new type'); if (g) process.exitCode = 1;
  }
  if (process.env.FIX_LATE) {
    const a = calls.indexOf('OK to export'), r = calls.findIndex((c, i) => i > a && /export-readiness/.test(c)), e = calls.findIndex(c => /^POST SAT\/new-session\/export\b(?!-)/.test(c) || /^POST .*\/new-session\/export\b(?!-)/.test(c));
    const g = failed ? `stopped at ${failed}` : a < 0 ? 'Export was not asked' : e < 0 ? 'not exported' : !(r > a && r < e) ? 'exported without asking the readiness check about the changed session' : calls.filter(c => c === 'OK to export').length !== 1 ? 'Export asked twice' : '';
    console.log(g ? `FAIL late question fix: ${g}` : 'PASS late question fix: the readiness check runs again before Export'); if (g) process.exitCode = 1;
  }
  if (process.env.FIX_OPEN) {
    const n = checkpoints.filter(c => c === 'Continue: export MT package').length, ex = calls.filter(c => /^POST SAT\/new-session\/export /.test(c) || /new-session\/export\b(?!-)/.test(c) && /^POST/.test(c)).length;
    const g = failed ? `stopped at ${failed}` : n !== 2 ? `Export asked ${n} time(s)` : ex !== 1 ? `${ex} export(s)` : !log0().some(l => /^Export waits:.*777788889999/.test(l)) ? 'the question is not named' : '';
    console.log(g ? `FAIL open question fix: ${g}` : 'PASS open question fix: Export waits, names the question, and goes on when it is finished'); if (g) process.exitCode = 1;
  }
  // SRC_STALE (v1.33.5): a refused add-batch refreshes the section and tries again; still refused → the questions QMS doesn't have there, by name and slide
  if (process.env.SRC_STALE) {
    const L = log0().join('\n');
    const g = process.env.SRC_STALE === 'missing'
      ? (!failed ? 'the run did not stop' : !/because of this one: 777788889999 \(slide \d+\): QMS has it in section 555566667777, not 444455556666/.test(L) ? 'the refused question is not named' : !refreshes.length ? 'section not refreshed first' : '')
      : (failed ? `stopped at ${failed}` : !/was older than QMS; refreshed it, and the questions went in/.test(L) ? 'no refresh message' : srcRefused !== 1 ? `refused ${srcRefused} time(s)` : '');
    console.log(g ? `FAIL source section: ${g}` : `PASS source section: ${process.env.SRC_STALE === 'missing' ? 'refused again after the refresh, the question named with its slide' : 'refused once, section refreshed, questions added'}`);
    if (g) process.exitCode = 1;
  }
  // GFX=1 (v1.34): after the run, Graphics status…: filled in with the deck's name from the run, then Show lists the sheet rows
  if (process.env.GFX) {
    const wait = ms => new Promise(r => realSetTimeout(r, ms));
    q('#d2m-gfx').click(); await wait(50);
    const pre = q('#d2m-gfx-tag') && q('#d2m-gfx-tag').value;
    [...root().querySelectorAll('#d2m-actions button')].find(b => text(b) === 'Show').click(); await wait(800);
    const l = log0(), i = l.findIndex(x => /^Graphics status for/.test(x));
    let bad = pre !== 'EG_G04_T1_English_S21_Regular' ? `tag filled in as "${pre}"` : gfxFetches.length !== 6 ? `${gfxFetches.length} tab(s) read, expected 6`
      : !/^Graphics status for “EG_G04_T1_English_S21_Regular”: 1 of 2 done/.test(l[i] || '') ? `count line: ${l[i] || l.slice(-3).join(' | ')}`
      : !/^• Question 163126794746: not started/.test(l[i + 1] || '') || !/^• Slide picture image 903123130193: READY · slide/.test(l[i + 2] || '') ? `items: ${l.slice(i + 1, i + 3).join(' | ')}` : '';
    const wb = gfxWatches.length === 1 && JSON.parse(gfxWatches[0]), wl = l.some(x => /^Graphics notify: the team's Chat space will be told when the Graphics team finishes items of “EG_G04_T1_English_S21_Regular”\.$/.test(x));
    if (!bad && !(wb && wb.action === 'watch-graphics' && wb.tag === 'EG_G04_T1_English_S21_Regular' && wb.session === SID && Object.keys(wb).length === 3 && wl)) bad = `Graphics notify: ${JSON.stringify(gfxWatches)} ${wl ? '' : 'no log line'}`;
    console.log(bad ? `FAIL Graphics status button: ${bad}` : 'PASS Graphics status button: deck name filled in, 6 tabs read, 1 of 2 done, not-done first; the Build registered with Graphics notify (tag + session only)'); if (bad) process.exitCode = 1;
  }
  // CLEAR=1: after the run, Clear draft… (v1.25): the look-up, a wrong confirmation (button stays off), the right one, then checks
  let clear = null;
  if (process.env.CLEAR) {
    const wait = ms => new Promise(r => realSetTimeout(r, ms)), before = calls.length;
    const ids = () => Object.keys(w.localStorage).filter(k => k.startsWith('d2m-ids:')).map(k => w.localStorage.getItem(k)).join('|');
    if (!ids()) w.localStorage.setItem(`d2m-ids:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`, JSON.stringify({ new01: { id: '123456789012', jobId: 'job', at: 'then' } }));  // what a real run leaves
    const idsBefore = ids();
    q('#d2m-clear').click(); await wait(50);
    const prefilled = q('#d2m-clr-sid') && q('#d2m-clr-sid').value;
    if (process.env.CLEAR_SID) q('#d2m-clr-sid').value = process.env.CLEAR_SID;
    [...root().querySelectorAll('#d2m-actions button')].find(b => text(b) === 'Look up').click(); await wait(400);
    const goBtn = () => [...root().querySelectorAll('#d2m-actions button')].find(b => /^Clear draft of/.test(text(b)));
    const four = q('#d2m-clr-four');
    let offWhenWrong = null, called = false;
    if (four && goBtn()) {
      four.value = '0000'; four.oninput(); offWhenWrong = goBtn().disabled;
      four.value = (process.env.CLEAR_SID || SID).slice(-4); four.oninput(); goBtn().click(); await wait(400);
    }
    const after = calls.slice(before);
    called = after.some(c => /^POST .*new-session\/delete/.test(c));
    let runs = {}; try { runs = JSON.parse(w.localStorage.getItem('d2m-runs') || '{}'); } catch (e) {}
    clear = { prefilled, offWhenWrong, called, idsEntries: idsBefore ? idsBefore.split('|').length : 0, calls: after, gone: deleted, idsKept: ids() === idsBefore && (!idsBefore || ids().length > 0), record: runs[SID] || null,
      afterClear: w.localStorage.getItem('d2m-after-clear'), reload: [...root().querySelectorAll('#d2m-actions button')].some(b => /Reload the tab/.test(text(b))) };
    console.log('clear draft: ' + JSON.stringify({ ...clear, calls: clear.calls.filter(c => /^POST/.test(c)) }));
    const want = process.env.CLEAR_SID ? { called: false, gone: false } : { prefilled: SID, offWhenWrong: true, called: true, gone: true, idsKept: true, reload: true };
    const bad = Object.entries(want).filter(([k, v]) => clear[k] !== v);
    if (bad.length) { console.log('FAIL clear draft: ' + bad.map(([k, v]) => `${k} is ${clear[k]}, expected ${v}`).join('; ')); process.exitCode = 1; } else console.log('PASS clear draft');
  }
  const log = [...root().querySelectorAll('#d2m-log .d2m-line')].map(text).filter(Boolean);
  const upd = q('#d2m-upd'), launcher = w.document.querySelector('#d2m-launcher');
  const out = { dry, failed, checkpoints, calls, log, moveJobs, qmsTabs, qatLog, status: text(q('#d2m-ptxt')), callsAfterStop: stopped ? calls.slice(stopped) : null, continuedAt: continued || null, clear,
    userscript: userscript ? { gmCalls, panelUpdate: upd && !upd.hidden ? text(upd) : null, launcherUpdate: launcher ? (b => b.hidden ? null : text(b))(launcher.shadowRoot.querySelector('#u')) : null } : undefined };
  // EXPECT_REPORT='re1|re2|…' (v1.27): the writer's report lists exactly these problems (one regex each, in any order)
  if (process.env.EXPECT_REPORT) {
    const rows = (w.__d2mReport || []).map(r => `${r.slide}: ${r.what} → ${r.fix}`), want = process.env.EXPECT_REPORT === 'none' ? [] : process.env.EXPECT_REPORT.split('|').map(x => new RegExp(x));
    const missing = want.filter(re => !rows.some(r => re.test(r))), extra = rows.filter(r => !want.some(re => re.test(r)));
    const ok = !missing.length && !extra.length && (want.length || log.some(l => /no problems found in the deck/.test(l)));
    console.log(`${ok ? 'PASS' : 'FAIL'} writer's report: ${rows.length} row(s)${missing.length ? `; missing: ${missing.join(', ')}` : ''}${extra.length ? `; not expected: ${extra.join(' / ')}` : ''}`);
    if (!ok) process.exitCode = 1;
  }
  if (process.env.TOOL_RELEASE) {
    const ours = (fs.readFileSync(path.join(extDir, 'sat-editor.js'), 'utf8').match(/release: "([^"]+)"/) || [])[1];
    const warned = log.some(l => /Session tool now runs frontend release/.test(l)), want = process.env.TOOL_RELEASE !== ours && process.env.TOOL_CODE !== 'same';
    if (process.env.TOOL_CODE) { const re = { same: /release 999\S+: the code the editing window uses is the same as in its copy/, changed: /1 part of the code the editing window uses has changed/, none: /could not be checked/ }[process.env.TOOL_CODE], said = log.some(l => re.test(l)); console.log(`${said ? 'PASS' : 'FAIL'} release check (${process.env.TOOL_CODE}): the log says so`); if (!said) process.exitCode = 1; }
    console.log(`${warned === want ? 'PASS' : 'FAIL'} release check: tool ${process.env.TOOL_RELEASE}, editing window ${ours}: ${warned ? 'warned' : 'no warning'}`);
    if (warned !== want) process.exitCode = 1;
  }
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  if (stopped) console.log(`pressed Stop; calls after it: ${out.callsAfterStop.length ? out.callsAfterStop.join(' | ') : 'none'}; status pill: ${out.status}`);
  console.log(`${dry ? 'dry run' : 'live run'}: ${calls.length} calls, ${checkpoints.length} checkpoints, ${log.length} log lines${failed ? `, STOPPED AT "${failed}"` : ''}`);
  if (out.userscript) console.log('userscript: ' + JSON.stringify(out.userscript));
  console.log('last log lines:\n  ' + log.slice(-(+process.env.LOGN || 4)).join('\n  '));
  // deck-new.pptx (with MMT_SHAPES=1): the new question's temporary ID (new01) and the missing session duration must not be counted
  const tmpIssue = process.env.DECK === 'deck-new.pptx' && log.find(l => /^• (Slide 9: (question_role .* found but no question_id|No slide_id)|Session duration is missing)/.test(l));
  if (tmpIssue) console.log(`FAIL counted as an issue: ${tmpIssue}`);
  // deck-unknown.pptx: an alt-text ID the lookup doesn't know is still used (placed directly, or with ADD_NEEDS_HASH=1 sent to Graphic)
  const unkIssue = process.env.DECK === 'deck-unknown.pptx' && !dry && !process.env.GRAPHIC && (failed ? `stopped at ${failed}` : !(process.env.ADD_NEEDS_HASH && !process.env.PNG_UPLOAD && !process.env.GRAPHIC ? /^Waiting for Graphic/ : /^done/i).test(out.status) ? `run did not finish (status: ${out.status})` :
    !log.some(l => (process.env.ADD_NEEDS_HASH && process.env.PNG_UPLOAD ? /pictogram 865174687891 placed as a PNG/ : process.env.ADD_NEEDS_HASH ? /865174687891 could not be placed \(lookup: .* goes to Graphic/ : /pictogram 865174687891 placed directly/).test(l)) ? 'picture not placed as expected' :
    process.env.ADD_NEEDS_HASH && process.env.PNG_UPLOAD ? (!uploads.some(u => / 865174687891\.png image\/png$/.test(u)) ? `no PNG uploaded (${uploads.join('; ')})` :
      !pictureFetches.includes('https://images.nagwa.com/pictogram/865174687891.svg') ? 'SVG not fetched through the extension/Tampermonkey' :
      !rasterized.length || /DOCTYPE|foreignObject|i:pgf|&ns_ai;/.test(rasterized[0]) || !/<rect/.test(rasterized[0]) ? `SVG not cleaned: ${rasterized[0]}` :
      calls.some(c => /send-to-graphic/.test(c)) ? 'sent to Graphic although placed' : '') :
    process.env.ADD_NEEDS_HASH && !calls.some(c => /send-to-graphic/.test(c)) ? 'not sent to Graphic' : '');
  if (unkIssue) console.log(`FAIL unknown picture ID: ${unkIssue}`);
  // GRAPHIC_FAIL=1 (v1.36.3): a Send to Graphic the Session tool answers ok:false is reported as a problem, with its reason
  if (process.env.GRAPHIC_FAIL) {
    const L = log.join('\n');
    const g = !/Sent to Graphic, but the Session tool reports a problem: 1 registered on the Graphic sheet, 0 slide PDF\(s\) uploaded, 1 failed \(slide 960180723046: The PDF was uploaded but no matching Graphic sheet rows were updated\.\)/.test(L) ? 'the failed send is not reported'
      : /Sent to Graphic\. \{/.test(L) ? 'the failed send is still logged as sent' : '';
    console.log(g ? `FAIL graphic send problem: ${g}` : 'PASS graphic send problem: reported with the Session tool\'s reason');
    if (g) process.exitCode = 1;
  }
  // GRAPHIC_FAIL=on|off (v1.38.2, G9 T2 S02): after a failed answer the pictures are looked up on MT Sessions Figures: on = the rows are
  // there (said, nothing to do); off = they are not (each named with its deck slide). Nothing is ever written. The run goes on.
  if (/^(on|off)$/.test(process.env.GRAPHIC_FAIL || '')) {
    const L = log.join('\n'), on = /\d+ of \d+ picture\(s\) are on the Graphics sheet \(MT Sessions Figures\)/.test(L), off = /Not found under “[^”]+” on the Graphics sheet \(MT Sessions Figures, Details; a row with no session tag is not seen\): slide \d+ of the deck, https?:/.test(L);
    const g = on !== (process.env.GRAPHIC_FAIL === 'on') || off !== (process.env.GRAPHIC_FAIL === 'off') ? `on the sheet: ${on}, missing: ${off}` : /by hand/.test(L) ? 'still asks for rows by hand' : '';
    const h = g || (!/Stopped before Export because some images are waiting for Graphic/.test(L) ? 'the run did not go on' : '');
    console.log(h ? `FAIL graphic rows: ${h}` : `PASS graphic rows (${process.env.GRAPHIC_FAIL})`);
    if (h) process.exitCode = 1;
  }
  // GRAPHIC=1 (v1.28): sent once; Continue fetches (still pending → stops before Export); Continue again fetches the picture,
  // recompiles only its slide, then exports
  if (process.env.GRAPHIC) {
    const idx = re => calls.map((c, i) => re.test(c) ? i : -1).filter(i => i >= 0);
    const sends = idx(/send-to-graphic/), fetches = idx(/images\/fetch/), exports = idx(/^POST \S*new-session\/export /);
    const ph = (saves.find(b => JSON.stringify(b.widgetCanvas || {}).includes('image_placeholder')) || {}).slideId;
    // v1.33.4 deck-graphic-layout.pptx: the tagged slide keeps its template while its picture is with Graphic (a marked frame),
    // and Continue swaps the frame for Graphic's picture in the override, then compiles and saves the slide
    const GLAY = process.env.DECK === 'deck-graphic-layout.pptx';
    const glay = () => { const sv = saves.filter(b => b.slideId === ph), first = sv[0] || {}, last = sv[sv.length - 1] || {}, o1 = (first.widgetCanvas || {}).manualTexOverride || '', o2 = (last.widgetCanvas || {}).manualTexOverride || '';
      return sv.length !== 2 ? `${sv.length} save(s) of the template slide, expected 2`
        : !/%d2m-ph:imgq_[^:]+:width=\\linewidth,height=2[02]0pt/.test(o1) || !/\\begin\{minipage\}\[t\]\{0\.(64|56)\\textwidth\}/.test(o1) ? 'first build is not the template with a marked placeholder'
        : !/includegraphics\[width=\\linewidth,height=2[02]0pt,keepaspectratio\]\{graphic_865174687891\.png\}/.test(o2) || /d2m-ph|nagwalogo/.test(o2) ? 'the picture was not put into the template'
        : last.tex !== o2 ? 'saved code and override differ'
        : previews.length ? `compile-preview also called for ${previews}` : ''; };
    const cps = k => checkpoints.filter(c => c === 'Continue: ' + k).length;
    const g = failed ? `stopped at ${failed}` : sends.length !== 1 ? `sent to Graphic ${sends.length} time(s)` : fetches.length !== 2 ? `Fetch images called ${fetches.length} time(s)`
      : fetches[0] < sends[0] ? 'fetched before sending' : cps('send to Graphic') !== 1 || cps('fetch images') !== 2 ? `checkpoints: ${checkpoints.join(' / ')}`
      : !/still waiting for Graphic/.test(graphicStatus[1] || '') ? `round 1 did not stop as waiting: ${graphicStatus[1]}`
      : exports.length !== 1 || exports[0] < fetches[1] ? `exported ${exports.length} time(s)${exports[0] < fetches[1] ? ' before the pictures were in' : ''}`
      : GLAY ? glay()
      : JSON.stringify(previews) !== JSON.stringify([ph]) ? `recompiled ${JSON.stringify(previews)}, expected [${ph}]`
      : !/^done/i.test(out.status) ? `final status ${out.status}` : '';
    // v1.32: the picture waiting for Graphic is drawn as wide as a picture (as the pictures placed by ID), not 40 %
    const phSave = saves.find(b => b.slideId === ph), phW = phSave && phSave.widgetCanvas.widgets.find(w => w.content && w.content.metadata && w.content.metadata.sourceType === 'image_placeholder');
    // v1.33.2: the width that fits the slide (59 % here), the same in the widget and the code
    const pwv = phW && phW.content.metadata.widthValue;
    const pw = !phW ? 'no placeholder saved' : !(pwv >= 50 && pwv <= 60) || !phSave.tex.includes(`\\fbox{\\parbox{${(pwv / 100).toFixed(3)}\\linewidth}`) ? `placeholder width ${phW.content.metadata.widthValue}, code ${(phSave.tex.match(/\\fbox\{\\parbox\{[^}]*\}/) || [''])[0]}` : '';
    if (GLAY) {} else if (pw) { console.log(`FAIL placeholder size: ${pw}`); process.exitCode = 1; } else console.log(`PASS placeholder size: as wide as a picture (${pwv} %)`);
    console.log(g ? `FAIL continue after Graphic: ${g}` : `PASS continue after Graphic: sent once, round 1 waits (1 pending), round 2 fetches, ${GLAY ? `puts the picture into the ${ph} template` : `recompiles ${ph}`}, exports`);
    if (g) process.exitCode = 1;
    // v1.34: each stop for Graphic also says what the Graphics sheets show (here: no bridge, said so)
    const gs = graphicStatus.slice(0, 2).filter(t => /Graphics status: the Graphics sheets could not be read \(the extension \/ Tampermonkey bridge is not on this page\)/.test(t)).length;
    console.log(gs === 2 ? 'PASS Graphics status at each stop for Graphic' : `FAIL Graphics status: said at ${gs} of 2 stops for Graphic`); if (gs !== 2) process.exitCode = 1;
  }
  // deck-beside.pptx (v1.34): text with pictures beside it, on either side, stays beside: one picture → the tool's columns (text
  // and picture on the deck's sides, as wide as the deck has them, the picture first when it is on the left); 2–3 → free; a
  // picture under the text → one column
  if (process.env.DECK === 'deck-beside.pptx') {
    const want = { 'Text left, one picture right': ['multi-columns', 'ti'], 'One picture left, text right': ['multi-columns', 'it'], 'Text left, two pictures right': ['free'],
      'Three pictures left, text right': ['free'], 'A picture, the text, a picture': ['free'], 'This is a cube.': ['column'] };
    const bad = [];
    for (const [k, [kind, order]] of Object.entries(want)) {
      const sv = saves.filter(b => b.widgetCanvas && (b.widgetCanvas.widgets || []).some(w => w.type === 'text' && (w.content.html || '').includes(k))).pop();
      if (!sv) { bad.push(`${k}: not saved`); continue; }
      const wc = sv.widgetCanvas, ws = wc.widgets, T = ws.find(w => w.type === 'text'), I = ws.filter(w => w.type === 'image');
      if (wc.layoutKind !== kind) { bad.push(`${k}: ${wc.layoutKind}`); continue; }
      if (kind === 'free' && !I.every(i => i.position.x + i.position.width <= T.position.x + 1 || i.position.x >= T.position.x + T.position.width - 1)) bad.push(`${k}: a picture over the text`);
      if (kind === 'multi-columns') {
        const got = ws.map(w => w.type[0]).join(''), side = order === 'ti' ? ['left', 'right'] : ['right', 'left'], c = wc.layoutColumns;
        if (got !== order || T.layout.columnId !== side[0] || I[0].layout.columnId !== side[1] || !(T.position.x < I[0].position.x) === (order === 'ti')) bad.push(`${k}: ${got}, text in ${T.layout.columnId}`);
        else if (Math.abs(c.find(x => x.id === side[0]).widthPct - 54) > 3 || !/\\begin\{minipage\}\{0\.\d+\\textwidth\}/.test(sv.tex)) bad.push(`${k}: columns ${JSON.stringify(c)}`);
      }
    }
    console.log(bad.length ? `FAIL beside: ${bad.join('; ')}` : 'PASS beside: one picture beside the text in two columns (either side), 2–3 pictures free, a picture under the text one column'); if (bad.length) process.exitCode = 1;
  }
  // v1.34.3: on slides with a layout: line the MMT rules read the slide_id as “new” + that line, so their slide_id lines there
  // are not counted (said once); a slide_id line elsewhere still counts
  if (process.env.DECK === 'deck-layouts.pptx' && process.env.MMT_SHAPES === 'real') {
    const said = log.find(l => /^The MMT rules don't know the layout tag: \d+ line\(s\) saying the slide_id is missing on slide\(s\) with a layout: line \(9, 10, /.test(l));
    const left = log.filter(l => /^• Slide (\d+): No slide_id/.test(l)).map(l => +/Slide (\d+)/.exec(l)[1]);
    const bad = !said ? 'no "not counted" line' : left.some(n => n >= 9) ? `still counted on layout slide(s) ${left.filter(n => n >= 9)}` : !left.length ? 'the slide_id lines on slides without a layout line were dropped too' : '';
    console.log(bad ? `FAIL layout tag vs MMT: ${bad}` : 'PASS layout tag vs MMT: slide_id lines on layout slides not counted, said once; others still counted'); if (bad) process.exitCode = 1;
  }
  // v1.33.1: no slide may reach the Session tool with a widget of no width (the real tool refuses it; the slide then falls back)
  if (refusedWidth.length) { console.log(`FAIL widget sizes: the Session tool refused slide(s) ${refusedWidth.join(', ')}: a widget with width 0`); process.exitCode = 1; }
  // deck-audio.pptx (v1.22): the listening question's audio_script → the Questions tool's Generate Audio, inserted where its stem ends;
  // a dry run generates nothing; the script's lines are not in the question text
  // deck-update.pptx + CONTINUE (v1.31.3, Mohamed): a run stopped after its updates were sent AND published, then continued:
  // the updates are not sent again (as before) and not published again either: no second “publish it for me”, no QMS tab
  // reopened, no second “Publish the update job…” note; the log says they are already published
  let updIssue = '';
  if (process.env.DECK === 'deck-update.pptx' && process.env.CONTINUE) {
    const pubAsks = checkpoints.filter(c => /publish it for me/.test(c)).length, tabs = qmsTabs.filter(t => t !== 'closed').length;
    const notes = log.filter(l => /Publish the update job in QMS \(Update Published Questions\) while/.test(l)).length;
    updIssue = failed ? `stopped at ${failed}` : !continued ? 'never continued'
      : pubAsks > 1 ? `asked ${pubAsks} times to publish the same update job`
      : tabs > (userscript ? 1 : 0) ? `opened the update job in QMS ${tabs} time(s)`
      : notes > (userscript ? 0 : 1) ? `told ${notes} times to publish the same update job`
      : !log.some(l => /already published in QMS/.test(l)) ? 'the log does not say the updates are already published'
      : process.env.PC_FIX && !log.some(l => /edited in Build on this PC/.test(l)) ? 'the log does not say that the session may still have the old words' : '';
    console.log(updIssue ? `FAIL continue after updates: ${updIssue}` : 'PASS continue after updates: already-published updates are neither sent nor published again');
  }
  // v1.37.4 (EG G9 T2 S03): MMT stopped at question_status: update / temporary IDs, so the section rules never ran and the check said PASSED
  if (dry && process.env.MMT_SHAPES === 'real' && /^deck-(update|new|question-alt)\.pptx$/.test(process.env.DECK || '')) {
    const has = re => log.some(l => re.test(l));
    const g = !has(new RegExp(`^• section 444455556666: worksheet has ${process.env.DECK === 'deck-new.pptx' ? 2 : process.env.DECK === 'deck-question-alt.pptx' ? '\\d+' : 1} question\\(s\\); expected 20`)) ? 'the worksheet count was not checked'
      : !has(/^• section 444455556666: missing at least two example question slides/) ? 'the examples were not checked'
      : has(/Deck check .*PASSED/) ? 'the check says PASSED'
      : !has(/White-Glove Queue.*111122223333 \| 444455556666 \| free_worksheet_question_count/) || !has(/White-Glove Queue.*444455556666.*no_examples/) ? 'the White-Glove rows are not shown'
      : has(/^•.*API type array/) ? 'a false line about the types of a multi-part new question'
      : log.some(l => /^•.*(question_status|0000000000\d\d)/.test(l)) ? `a line about a tag or a stand-in ID: ${log.find(l => /^•.*(question_status|0000000000\d\d)/.test(l))}` : '';
    console.log(g ? `FAIL section rules on ${process.env.DECK}: ${g}` : `PASS section rules on ${process.env.DECK}: worksheet count and examples checked, White-Glove rows shown`);
    if (g) process.exitCode = 1;
  }
  // v1.37.4: what the deck says about its questions is for the deck check only; the package after Export is checked against QMS
  if (dry && process.env.MMT_SHAPES === 'real' && process.env.DECK === 'deck-update.pptx') {
    QCONTENT['777788889999'] = { parts: [{ n: 1, type: 'ordering', stem: '<p>…</p>' }] };
    const a = await (await mmtFetchFn('https://qms-api.nagwa.com/v1/questions/777788889999')).json();
    console.log(String(a.type) === 'ordering' ? 'PASS after the deck check a question\'s type comes from QMS' : `FAIL after the deck check a question's type still comes from the deck: ${a.type}`);
    if (String(a.type) !== 'ordering') process.exitCode = 1;
  }
  if (process.env.DECK_LATER) {
    const ids = sess.items.filter(x => x.kind === 'question').map(x => x.questionId), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    const added = ids.filter(x => !/^(777788889999|777788880000|999900001111)$/.test(x)), rem = JSON.parse(w.localStorage.getItem(`d2m-ids:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`) || '{}');
    const slideSaves = saves.filter(b => b.addToSession).map(b => b.slideId);
    const g = failed ? `stopped at ${failed}` : !continued ? 'never continued' : added.length !== 1 ? `${added.length} new question(s) in the session, expected 1; log: ${log.slice(-2).join(' | ')}`
      : ids.join() !== ['777788889999', '777788880000', added[0], '999900001111'].join() ? `not in deck order: ${ids.join(', ')}`
      : calls.filter(c => /^POST QAT\/qms-jobs/.test(c)).length !== 1 ? 'not sent to QMS exactly once' : dup.length ? `twice in the session: ${dup.join(', ')}` : new Set(slideSaves).size !== slideSaves.length || slideSaves.length !== sess.items.filter(x => x.kind === 'slide').length ? 'a slide was built twice'
      : (rem.new01 || {}).id !== added[0] ? 'new01 is not remembered with its new ID' : !Object.values(rem).some(x => x.id === '777788889999') ? 'the earlier question is forgotten'
      : !log.some(l => /new01.*777788889999.*already in the deck/.test(l)) ? 'no note that new01 was used before' : !exportBody ? 'not exported' : '';
    console.log(g ? `FAIL question added after the build: ${g}` : 'PASS question added after the build: new01 created as a new question, added once, exported');
    if (g) process.exitCode = 1;
  }
  // HANG (v1.31.3): a save that never answers. lost/landed: after the time limit the tool checks the draft and retries only if
  // the slide isn't there; every slide ends up in the session once and the run finishes. stop: Stop ends the run at once.
  let hangIssue = '';
  if (process.env.HANG) {
    const slideSaves = saves.filter(b => b.addToSession).map(b => b.slideId), dup = slideSaves.filter((x, i) => slideSaves.indexOf(x) !== i);
    const inSess = (sess.items || []).filter(x => x.kind === 'slide').map(x => x.slideId), dupS = inSess.filter((x, i) => inSess.indexOf(x) !== i);
    const note = log.some(l => /did not answer in \d+ s/.test(l));
    hangIssue = !hung ? 'no save was hung'
      : process.env.HANG === 'stop' ? (!/^stopped/i.test(out.status) ? `status after Stop: ${out.status}${failed ? ` (failed at ${failed})` : ''}` : calls.slice(hungAt + 1).some(c => /^POST/.test(c)) ? `kept changing things after Stop: ${calls.slice(hungAt + 1).filter(c => /^POST/.test(c)).join(', ')}` : '')
      : failed ? `stopped at ${failed}` : !note ? 'no note that the Session tool did not answer'
      : dup.length || dupS.length ? `slide(s) saved twice: ${[...dup, ...dupS].join(', ')}`
      : process.env.HANG === 'landed' && slideSaves.length !== inSess.length ? `saves ${slideSaves.length}, slides ${inSess.length}` : !/^done/i.test(out.status) ? `final status ${out.status}` : '';
    console.log(hangIssue ? `FAIL hung save (${process.env.HANG}): ${hangIssue}` : `PASS hung save (${process.env.HANG}): ${process.env.HANG === 'stop' ? 'Stop ends the run at once, nothing sent after it' : 'time limit, draft checked, each slide in the session once, run finished'}`);
  }
  let audioIssue = '';
  if (process.env.DECK === 'deck-audio.pptx') {
    const pasted = qatLog.filter(l => /^insert audio/.test(l));
    const multi = audioGen.find(g => g.path === 'generate-multi-audio'), single = audioGen.find(g => g.path === 'generate-audio');
    const editor = qatLog.find(l => /^editor /.test(l)) || '';
    audioIssue = failed ? `stopped at ${failed}` : dry
      ? (audioGen.length ? 'a dry run generated audio' : !log.some(l => /3 listening question\(s\) have an audio_script: new02 \(slide \d+: Tom Charon, Mum Aoede\), new03 \(slide \d+: Speaker 1 Charon\), new06 \(slide \d+: Speaker 1 Charon\)/.test(l)) ? 'dry run does not name the listening questions and their voices' : '')
      : audioGen.length !== 3 ? `${audioGen.length} audio generated, expected 3`
      : !multi || JSON.stringify(multi.segments) !== JSON.stringify([{ speaker: 'Speaker 1', voice: 'Charon', transcript: 'Look! What is it?' }, { speaker: 'Speaker 2', voice: 'Aoede', transcript: 'It is a cat.' }, { speaker: 'Speaker 1', voice: 'Charon', transcript: 'It says meow.' }]) || multi.instruction !== '' ? `generate-multi-audio body ${JSON.stringify(multi)}`
      : !single || single.transcript !== 'The sun is hot.' || single.voice !== 'Charon' || !audioGen.some(g => g.transcript === 'cake') ? `generate-audio body ${JSON.stringify(single)}`
      : !checkpoints.includes('Continue: generate audio') ? `no OK asked before generating (checkpoints: ${checkpoints.join(' / ')})`
      : !checkpoints.length || !log.length ? 'no log'
      : (qatLog.filter(l => /^insert audio/.test(l)).length !== 3) ? `inserted: ${qatLog.filter(l => /^insert audio/.test(l)).join(' | ')}`
      : !/data-voice="Charon,Aoede,Charon"/.test(editor) ? `the dialogue's voices are not on its audio: ${editor}`
      : /audi_?o?_script|end_audio|It says meow|The sun is hot|D2M-AUDIO/.test(editor.replace(/<span class="audio-placeholder-wrapper">.*?<\/span>/gs, '')) ? `the script or its token is left in the question text: ${editor}`
      : !/Listen and choose the animal\.\n<span class="audio-placeholder-wrapper">.*?<\/span>\n\n@CHOICES/s.test(editor) || !/Listen\. What is hot\?\n<span class="audio-placeholder-wrapper">.*?<\/span>\n\n@ANSWER/s.test(editor) ? `audio not right after the stems: ${editor}`
      : !/Listen and write the missing letter\.\n<span class="audio-placeholder-wrapper">.*?<\/span>\nc@BLANKke/s.test(editor) ? `the phonics audio is not where its audi_script was (between the instruction and c@BLANKke): ${editor}`
      : !['new02', 'new03'].every(q => log.some(l => new RegExp(`question ${q}: the audio_script is not inside @STEM`).test(l))) || log.some(l => /question new06: the audio_script is not inside/.test(l)) ? 'no warning (or a wrong one) for an audi_script outside @STEM' : '';
    if (audioIssue) console.log(`FAIL audio: ${audioIssue}`); else console.log(dry ? 'audio: dry run names the listening questions and voices, generates nothing' : 'audio: a dialogue (Tom Charon, Mum Aoede) and a one-voice audio generated after an OK, inserted after the stems before Create JSON; the phonics audio where its audi_script was, end_audio ending the script');
  }
  // deck-listen.pptx (v1.30): “Listen and repeat” (word list in the middle, pictures down both sides, 3+2 and 4+4) drawn like the
  // deck; the letters written as separate runs come out as whole words with the sound in bold
  // v1.33: built in the Session tool's own 3 columns (left pictures, one word a row, right pictures), no TeX override, the code
  // being the tool's own writer's for those blocks, so a Compile in the Session tool's editor gives the same slide
  if (process.env.DECK === 'deck-listen.pptx' && !dry) {
    const st = saves.filter(b => b.widgetCanvas.layoutKind === 'multi-columns'), WS = b => b.widgetCanvas.widgets;
    const inCol = (b, id, type) => WS(b).filter(x => x.layout && x.layout.columnId === id && (!type || x.type === type));
    const per = st.map(b => [inCol(b, 'left', 'image').length, inCol(b, 'words', 'text').length, inCol(b, 'right', 'image').length]);
    const html = st.map(b => WS(b).filter(x => x.type === 'text').map(x => x.content.html).join(' ')).join(' ');
    const S = w.D2M_SAT, body = t => (/\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n([\s\S]*)\n\n {4}\}\n\\end\{document\}/.exec(t || '') || [])[1];
    const own = b => body(S.slideTex(b.widgetCanvas, 'x', 'instructional', { language: 'en', newMetasessionId: SID }, S.lang('en')).tex);
    const g = failed ? `stopped at ${failed}` : st.length !== 2 ? `${st.length} slide(s) in the tool's columns, expected 2`
      : JSON.stringify(per) !== '[[3,5,2],[4,8,4]]' ? `left pictures / words / right pictures per slide ${JSON.stringify(per)}, expected [[3,5,2],[4,8,4]]`
      : st.some(b => b.widgetCanvas.manualTexOverride || b.widgetCanvas.exportMode !== 'flow') ? 'a TeX override or the free layout was kept'
      : st.some(b => b.widgetCanvas.columnVerticalAlign !== 'center' || b.widgetCanvas.layoutColumns.map(c => c.id).join() !== 'left,words,right') ? 'columns not left / words / right, centred'
      : st.some(b => new Set(WS(b).filter(x => x.type === 'image').map(x => x.content.metadata.widthValue)).size !== 1) ? 'the pictures of a slide are not one size'
      : st.some(b => !WS(b).some(x => !x.layout && /Listen and repeat/.test(x.content.html || '') && x.zIndex < Math.min(...WS(b).filter(y => y.layout).map(y => y.zIndex)))) ? 'the title is not above the columns'
      : !/M<strong>oo<\/strong>d/.test(html) || !/C<strong>ub<\/strong>/.test(html) ? `words or bold letters lost: ${html.slice(0, 300)}`
      : !/C<strong>ub<\/strong><span style="color: #E14B3B">e<\/span>/.test(html) ? `the red silent e is not kept in the slide: ${(html.match(/C<strong>ub.{0,80}/) || [''])[0]}`
      : /\\textcolor\{[^}]*\}\{\\textcolor/.test(st[1].tex) || (st[1].tex.match(/\\textcolor\{Red\}\{t?e\}/g) || []).length !== 8 ? `the colour is not written once per silent e: ${(st[1].tex.match(/.{0,20}\\textcolor.{0,30}/g) || []).join(' | ')}`
      : st.some(b => body(b.tex) !== own(b)) ? `the slide code is not the Session tool's own for these blocks: ${body(st[0].tex).slice(0, 300)}`
      : saves.some(b => !st.includes(b) && b.widgetCanvas.layoutKind !== 'column') ? 'another slide changed layout' : '';
    console.log(g ? `FAIL listen and repeat: ${g}` : 'PASS listen and repeat: 3+2 and 4+4 built in the Session tool’s 3 columns (one word a row, pictures one size, title above), no TeX override, the tool’s own code; bold sounds and the red silent e kept');
    if (g) process.exitCode = 1;
  }
  // deck-cells.pptx (v1.33): pictures over a table's cells go inside the cells, one width for all (a share of the cell, as the
  // deck has it), one column layout, no TeX override; the code is the Session tool's own writer's for the blocks
  if (process.env.DECK === 'deck-cells.pptx' && !dry) {
    const st = saves.filter(b => /uploaded-image/.test(JSON.stringify(b.widgetCanvas.widgets))), wc = st[0] && st[0].widgetCanvas;
    const tb = wc && wc.widgets.find(x => x.type === 'table'), cells = tb ? tb.content.html.split('<td').slice(1) : [];
    const S = w.D2M_SAT, body = t => (/\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n([\s\S]*)\n\n {4}\}\n\\end\{document\}/.exec(t || '') || [])[1];
    const own = b => body(S.slideTex(b.widgetCanvas, 'x', 'instructional', { language: 'en', newMetasessionId: SID }, S.lang('en')).tex);
    const g = failed ? `stopped at ${failed}` : st.length !== 1 ? `${st.length} slide(s) with pictures in table cells, expected 1`
      : wc.layoutKind !== 'column' || wc.manualTexOverride || wc.widgets.some(x => x.type === 'image') ? 'not one column without an override, or a picture left outside the table'
      : cells.length !== 6 || !cells.slice(0, 3).every(c => /<img class="uploaded-image"[^>]*style="width: 65%"/.test(c)) || cells.slice(3).some(c => /<img/.test(c)) ? `pictures not in the first row's cells at one width: ${tb && tb.content.html.slice(0, 400)}`
      : !/>cat</.test(cells[3]) ? 'the words row is lost'
      : !/\\includegraphics\[width=0\.650\\linewidth\]\{563108023125\.svg\}/.test(st[0].tex) ? 'the pictures are not in the slide code'
      : !/<p><strong>Look and say\.<\/strong><\/p>/.test(wc.widgets[0].content.html) ? 'the line above the table is not the subtitle'
      : body(st[0].tex) !== own(st[0]) ? 'the slide code is not the Session tool\'s own for these blocks' : '';
    console.log(g ? `FAIL pictures in cells: ${g}` : 'PASS pictures in cells: each picture inside its table cell at one width, one column, no TeX override, the tool’s own code');
    if (g) process.exitCode = 1;
  }
  // deck-columns.pptx (v1.32): pictures beside a table (G6 S07 slide 1) drawn in the free layout and tidied like page 4 of the
  // hand-made PDF: the 4 grid pictures one size, rows level, columns lined up, clear of the table as drawn, the pictures centred
  // on the table's height; the smaller fifth picture keeps its size
  if (process.env.DECK === 'deck-columns.pptx' && !dry) {
    const abs = saves.filter(b => b.widgetCanvas.exportMode === 'absolute');
    const ws = abs[0] ? abs[0].widgetCanvas.widgets : [], P = w => w.position, eq = (a, b) => Math.abs(a - b) < 0.05;
    const pics = ws.filter(w => w.type === 'image').sort((a, b) => P(a).x - P(b).x || P(a).y - P(b).y), tb = ws.find(w => w.type === 'table');
    const grid = pics.slice(0, 4), fifth = pics[4], mid = w => P(w).y + P(w).height / 2;
    const gridMid = grid.length === 4 ? (Math.min(...grid.map(w => P(w).y)) + Math.max(...grid.map(w => P(w).y + P(w).height))) / 2 : 0;
    const g = failed ? `stopped at ${failed}` : abs.length !== 1 ? `${abs.length} slide(s) in the free layout, expected 1`
      : pics.length !== 5 || !tb ? `${pics.length} pictures, table ${!!tb}`
      : !grid.every(w => eq(P(w).width, P(grid[0]).width) && eq(P(w).height, P(grid[0]).height)) ? `grid pictures not one size: ${JSON.stringify(grid.map(P))}`
      : !eq(P(grid[0]).x, P(grid[1]).x) || !eq(P(grid[2]).x, P(grid[3]).x) || !eq(P(grid[0]).y, P(grid[2]).y) || !eq(P(grid[1]).y, P(grid[3]).y) ? `grid not lined up: ${JSON.stringify(grid.map(P))}`
      : pics.some(w => P(w).x < P(tb).x + P(tb).width) ? `a picture overlaps the table: table ends at ${P(tb).x + P(tb).width}, pictures at ${pics.map(w => P(w).x)}`
      : !(P(fifth).width < P(grid[0]).width) ? 'the smaller fifth picture was made the grid size'
      : Math.abs(gridMid - mid(tb)) > 1 || Math.abs(mid(fifth) - mid(tb)) > 1 ? `not centred on the table: table ${mid(tb)}, grid ${gridMid}, fifth ${mid(fifth)}`
      : !ws.some(w => w.type === 'text' && /Hobbies and Talents/.test(w.content.html) && P(w).y + P(w).height <= Math.min(P(tb).y, ...pics.map(x => P(x).y))) ? 'the heading is not above the table and pictures'
      : saves.some(b => !abs.includes(b) && b.widgetCanvas.exportMode !== 'flow') ? 'another slide changed layout' : '';
    console.log(g ? `FAIL pictures beside a table: ${g}` : 'PASS pictures beside a table: the 4 grid pictures one size, lined up, clear of the table, centred on it; the fifth keeps its size');
    if (g) process.exitCode = 1;
  }
  // deck-reuse.pptx (v1.29): slide_id + source_session_id → the tool's add-slide (copied, not built); a 12-digit slide_id
  // without its session → built from the deck, and the writer is told
  if (process.env.DECK === 'deck-reuse.pptx') {
    const g = failed ? `stopped at ${failed}` : dry ? (copies.length ? 'a dry run copied a slide' : !log.some(l => /slide_id 518103125085 is a slide to reuse, but the deck doesn't say which session/.test(l)) ? 'no warning for the slide_id without its session' : '')
      : copies.length !== 1 ? `add-slide called ${copies.length} time(s)`
      : JSON.stringify([copies[0].sessionId, copies[0].sourceSlideId, copies[0].sourceSessionId, !!copies[0].sectionId]) !== JSON.stringify([SID, '719152417849', '125180624168', true]) ? `add-slide body ${JSON.stringify(copies[0])}`
      : saves.some(b => JSON.stringify(b).includes('Old slide, copied')) ? 'the copied slide was also built from the deck'
      : !saves.some(b => JSON.stringify(b).includes('This slide has no source session')) ? 'the slide without its session was not built from the deck'
      : !(sess.items || []).some(x => x.slideId === 'CPY000000001') ? 'the copy is not in the session order' : '';
    console.log(g ? `FAIL reuse slide: ${g}` : `PASS reuse slide: ${dry ? 'dry run warns about the slide_id without its session' : 'copied with add-slide (slide + session), the other slide built from the deck, order kept'}`);
    if (g) process.exitCode = 1;
  }
  // deck-grid.pptx (v1.29): word cards with no boxes (word / picture / sentence in 4 columns) are drawn like the deck too
  // v1.33: in the Session tool's own layouts: the title in a one-column section, the cards in a four-columns section, each
  // column word / picture / sentence (so the rows line up), no TeX override
  if (process.env.DECK === 'deck-grid.pptx' && !dry) {
    const st = saves.filter(b => b.widgetCanvas.layoutKind === 'custom'), wc = st[0] && st[0].widgetCanvas;
    const secs = wc ? wc.layoutSections.map(s => s.kind).join() : '', four = wc && wc.layoutSections.find(s => s.kind === 'four-columns');
    const col = k => wc.widgets.filter(x => x.layout && x.layout.sectionId === four.id && x.layout.columnId === String(k)).sort((a, b) => a.zIndex - b.zIndex);
    const shape = four ? [0, 1, 2, 3].map(k => col(k).map(x => x.type === 'image' ? 'P' : 'T').join('')) : [];
    const g = failed ? `stopped at ${failed}` : st.length !== 1 ? `${st.length} slide(s) in the tool's sections, expected 1`
      : saves.some(b => b !== st[0] && b.widgetCanvas.layoutKind !== 'column') ? 'another slide changed layout'
      : secs !== 'one-column,four-columns' ? `sections ${secs}, expected one-column,four-columns`
      : JSON.stringify(shape) !== '["TPT","TPT","TPT","TPT"]' ? `columns ${JSON.stringify(shape)}, expected word / picture / sentence in each`
      : !/cube/.test(col(0)[0].content.html) || !/dice/.test(col(0)[2].content.html) ? 'the first card is not cube / its picture / its sentence'
      : new Set(wc.widgets.filter(x => x.type === 'image').map(x => x.content.metadata.widthValue)).size !== 1 ? 'the pictures are not one size'
      : wc.manualTexOverride || wc.exportMode !== 'flow' ? 'a TeX override or the free layout was kept' : '';
    console.log(g ? `FAIL word cards: ${g}` : 'PASS word cards: built in the Session tool’s sections (title, then 4 columns of word / picture / sentence), pictures one size, no TeX override; other slides one column');
    if (g) process.exitCode = 1;
  }
  // deck-layouts.pptx (v1.32): slides tagged “layout: …” are written from their templates; a slide that doesn't fit its layout and an unknown name are built the usual way
  // PART_TYPES=1 (v1.36.2): the Session tool stored part 1's type (mcq) on part 3 of a multi-part question and Export refused
  // “type mismatch” (G3 T2 S02-S04, 2026-12-17); the part's own type is put back before Export, and the export goes through
  if (process.env.PART_TYPES && !dry) {
    const g = failed ? `stopped at ${failed}` : !log.some(l => /^Question types corrected before Export .*888899990000\.03 mcq → frq/.test(l)) ? 'no correction logged for 888899990000.03'
      : !exportBody ? 'Export was not started' : '';
    console.log(g ? `FAIL multi-part question types: ${g}` : 'PASS multi-part question types: part 3 set back to frq before Export, the export went through');
    if (g) process.exitCode = 1;
  }
  // deck-question-alt.pptx (v1.36.1): a question picture whose alt text gives one asset ID becomes the question's @GRAPHIC_NOTE
  // (first part and later parts); a later part's picture with no usable ID is reported like a first part's
  if (process.env.DECK === 'deck-question-alt.pptx') {
    const pasted = qatPastes.join('\n');
    const g = failed ? `stopped at ${failed}` : !pasted ? 'nothing pasted into the Questions tool'
      : !/What is this\?[\s\S]*@GRAPHIC_NOTE Image ID: 762192570730/.test(pasted) ? 'new06: no @GRAPHIC_NOTE Image ID from its alt text'
      : !/Name the second shape\.[\s\S]*@GRAPHIC_NOTE Pictogram ID: 434194363657/.test(pasted) ? 'new07 part 2: no @GRAPHIC_NOTE Pictogram ID from its alt text'
      : /Screenshot/.test(pasted) ? 'an alt text without an ID was written as a note'
      : log.some(l => /Slide (9|11): .*(picture|GRAPHIC_NOTE)/.test(l)) ? 'a picture with a usable ID was still reported'
      : !log.some(l => /Slide 13: question new08 shows a picture without a usable asset ID/.test(l)) ? 'the later part without a usable ID was not reported'
      : !log.some(l => /New questions with images: 2 by ID, 0 for Graphic/.test(l)) ? 'the by-ID count is not 2' : '';
    console.log(g ? `FAIL question picture alt IDs: ${g}` : 'PASS question picture alt IDs: written as @GRAPHIC_NOTE (part 1 and a later part), the picture without an ID reported');
    if (g) process.exitCode = 1;
  }
  // deck-blank-lines.pptx (v1.34.5): empty lines between paragraphs are kept as space; at the start or end of a box they are dropped
  if (process.env.DECK === 'deck-blank-lines.pptx') {
    const tb = saves.find(b => /First paragraph\./.test(b.tex || '')), un = saves.find(b => /Untagged first\./.test(b.tex || ''));
    const body = b => (b.tex.split('\\slidestandalone')[1] || '');
    const g = failed ? `stopped at ${failed}` : dry ? '' : !tb ? 'text_block slide not built'
      : !/First paragraph\.\\par\\vspace\{6pt\}\n\\vspace\{1\\baselineskip\}\nSecond paragraph\.\\par\\vspace\{6pt\}\n\\vspace\{2\\baselineskip\}\nThird paragraph\.\\par\\vspace\{6pt\}\nFourth paragraph\./.test(tb.tex) ? 'text_block: the empty lines are not 1 and 2 lines of space'
      : /baselineskip\}\nFirst|Fourth paragraph\.\\par\\vspace\{6pt\}\n\\vspace/.test(tb.tex) ? 'text_block: an empty line at the start or end of the box was kept'
      : !un ? 'untagged slide not built'
      : (un.widgetCanvas.widgets || []).map(w => (w.content && w.content.html) || '').join('').split('<p>&nbsp;</p>').length !== 2 ? 'untagged: not one blank paragraph between the first two lines'
      : /~\s*\n*\s*Untagged first|^\{?\s*~/.test(body(un)) || !/Untagged first\.[\s\S]*~[\s\S]*Untagged second\./.test(un.tex) ? 'untagged: the blank line is missing, or kept before the first line' : '';
    console.log(g ? `FAIL blank lines: ${g}` : `PASS blank lines: ${dry ? 'dry run' : 'kept between paragraphs (1 and 2 lines), dropped at the start and end of a box, on a template slide and an untagged one'}`);
    if (g) process.exitCode = 1;
  }
  // deck-long-text.pptx (v1.36.3): text too long for one slide at the Session tool's size is reported (log, writer's report); a short slide is not
  if (process.env.DECK === 'deck-long-text.pptx') {
    const L = log.join('\n'), m = [...new Set((L.match(/Slide \d+: its text is likely too long for one slide in the Session tool/g) || []))];
    const g = failed ? `stopped at ${failed}` : m.length !== 1 ? `${m.length} slide(s) reported, expected 1 (the long story)`
      : dry ? (!/Report for the deck’s writer[\s\S]*its text is likely too long for one slide/.test(L) ? 'not in the report for the writer' : '')
      : !new RegExp(`Look first at slide\\(s\\) ${m[0].match(/\d+/)[0]} of the deck`).test(L) ? 'not named at the Export checkpoint' : '';
    console.log(g ? `FAIL long text: ${g}` : `PASS long text: the long slide is reported${dry ? ' (dry run)' : ''}, the short one is not`);
    if (g) process.exitCode = 1;
  }
  // deck-fit.pptx (v1.38.0): the same full page of text is fine from grade 4 and too long in grades 1–3 (each has its own text size)
  if (process.env.DECK === 'deck-fit.pptx') {
    const low = /^G?[1-3]$/.test(process.env.GRADE || 'G4'), hit = /its text is likely too long for one slide|its text almost fills the slide/.test(log.join('\n'));
    const g = failed ? `stopped at ${failed}` : hit !== low ? (hit ? 'reported although it fits' : 'not reported although it is too long') : '';
    console.log(g ? `FAIL text fit: ${g}` : `PASS text fit: ${low ? 'too long in grades 1–3' : 'fits from grade 4'}`);
    if (g) process.exitCode = 1;
  }
  // EXPORT502 (v1.38.0): looking at the Export's progress fails twice with a 502: asked again, the run finishes. restart: the server had
  // restarted and dropped the Export (G9 T2 S03, 22 Dec 2026): said in words, never shown as exported
  if (process.env.EXPORT502) {
    const text = log.join('\n') + ' ' + out.status + ' ' + (failed || ''), said = /server restarted before the Export finished, so nothing was published/.test(text);
    const g = export502 !== 2 ? `${export502} looks failed, expected 2` : process.env.EXPORT502 === 'restart' ? (!said ? 'the restart is not explained' : /Export finished and published/.test(text) ? 'shown as exported' : '') : failed ? `stopped at ${failed}` : !/^done/i.test(out.status) ? `final status ${out.status}` : '';
    console.log(g ? `FAIL busy export: ${g}` : `PASS busy export (${process.env.EXPORT502})`);
    process.exitCode = g ? 1 : 0;
  }
  // READ502 (v1.38.0): the session's read fails twice with a 502 once the slides are in: asked again, the run finishes, nothing twice
  if (process.env.READ502) {
    const n = (sess.items || []).map(x => x.slideId || x.questionId), g = read502 !== 2 ? `${read502} reads failed, expected 2` : failed ? `stopped at ${failed}` : new Set(n).size !== n.length ? 'an item is in the session twice' : !/^done/i.test(out.status) ? `final status ${out.status}` : '';
    console.log(g ? `FAIL busy read: ${g}` : 'PASS busy read: a 502 on reading the session is asked again, the run finishes');
    if (g) process.exitCode = 1;
  }
  // deck-bold.pptx (v1.37.0): grades 1–3 build bold as the Session tool's Blue (HTML and code); other grades keep bold
  if (process.env.DECK === 'deck-bold.pptx') {
    const low = /^G?[1-3]$/.test(process.env.GRADE || 'G4');
    const tb = saves.find(b => /Tagged: the/.test(b.tex || '')), un = saves.find(b => /Untagged: a/.test(b.tex || ''));
    const html = b => (b.widgetCanvas.widgets || []).map(w => (w.content && w.content.html) || '').join('');
    const texs = b => b.tex + (b.widgetCanvas.manualTexOverride || '');
    const g = failed ? `stopped at ${failed}` : dry ? '' : !tb || !un ? 'slides not built'
      : low ? ([tb, un].some(b => /\\textbf\{/.test(texs(b))) ? 'grade ' + process.env.GRADE + ': \\textbf still in the slide code'
          : !/\\textcolor\{Blue\}\{cat\}/.test(tb.tex) || !/\\textcolor\{Blue\}\{mat\}/.test(tb.tex) ? 'text_block: cat / mat are not \\textcolor{Blue}'
          : !/\\textcolor\{Blue\}\{big\}/.test(un.tex) ? 'untagged: big is not \\textcolor{Blue} in the code'
          : /<strong|<b>/.test(html(un)) || !/color:\s*(#55a4e0|rgb\(85, 164, 224\))/i.test(html(un)) ? 'untagged: the widget HTML still has bold, or not the Blue span'
          : !/\\textcolor\{Red\}\{\{e\}\}/.test(un.tex) || /Blue\}\{e\}/.test(un.tex) ? 'untagged: the bold red e is not kept red (\\textcolor{Red}{{e}})'
          : !/color:\s*(#e14b3b|rgb\(225, 75, 59\))[^>]*>e</i.test(html(un)) ? 'untagged: the widget HTML does not keep the red e as plain red' : '')
      : !/\\textbf\{cat\}/.test(tb.tex) || !/\\textbf\{big\}/.test(un.tex) || /textcolor\{Blue\}/.test(tb.tex + un.tex) ? 'grade ' + (process.env.GRADE || 'G4') + ': bold was not kept as bold' : '';
    console.log(g ? `FAIL bold: ${g}` : `PASS bold: ${dry ? 'dry run' : low ? 'grade ' + process.env.GRADE + ' built Blue (code and widgets), no bold left, the bold red e kept red' : 'grade ' + (process.env.GRADE || 'G4') + ' keeps bold'}`);
    if (g) process.exitCode = 1;
  }
  // deck-numbers.pptx (v1.36.2): "1." and "2." typed by the writer stay 1. and 2. when a plain line sits between them
  if (process.env.DECK === 'deck-numbers.pptx') {
    const tb = saves.find(b => /Student A: Stop!/.test(b.tex || '')), un = saves.find(b => /Pupil A: Stop!/.test(b.tex || ''));
    const html = b => (b.widgetCanvas.widgets || []).map(w => (w.content && w.content.html) || '').join('');
    const g = failed ? `stopped at ${failed}` : dry ? '' : !tb || !un ? 'slides not built'
      : !/\\item\[1\.\] Student A: Stop![\s\S]*Student B: Wait[\s\S]*\\item\[2\.\] Student A: Be careful!/.test(tb.tex) ? 'text_block: the second line is not numbered 2.'
      : !/<ol start="2"><li>Pupil A: Be careful!/.test(html(un)) || !/\\setcounter\{enumi\}\{1\}\s*\\item Pupil A: Be careful!/.test(un.tex) ? 'untagged: the second line is not numbered 2.' : '';
    console.log(g ? `FAIL typed numbers: ${g}` : `PASS typed numbers: ${dry ? 'dry run' : '1. and 2. kept across a plain line, on a template slide and an untagged one'}`);
    if (g) process.exitCode = 1;
  }
  if (process.env.DECK === 'deck-layouts.pptx') {
    // v1.32.2: the misfit slide (text + 2 pictures) is now drawn in the free layout like the deck, also kept as an override: not a template
    const tpl = saves.filter(b => b.widgetCanvas.exportMode === 'absolute' && b.widgetCanvas.manualTexOverride === b.tex && !/\\begin\{picture\}\(100,/.test(b.tex));
    const has = re => tpl.find(b => re.test(b.tex));
    const lr = has(/Let's practice our writing skills/), wr = has(/Ticket machine/), tb = has(/Story Elements/), tc = has(/Other word/);
    const L = log.join('\n');
    const g = failed ? `stopped at ${failed}` : dry ? (!/Layouts tagged on 18 of \d+ slide\(s\): text_left_image_right, words_images_row, table_3col_subtitle, two_col_text, text_image_below, table_left_image_right, three_col_text, lines_images_right, word_image_card, text_image_bottom_right, phonics_list, cards_grid, text_left_images_right_subtitle, writing_model_answer, recap/.test(L) ? 'dry run does not list the tagged layouts' : !/unknown layout “picture_wall”/.test(L) ? 'unknown layout not reported' : '')
      : tpl.length !== 16 ? `${tpl.length} slide(s) built from a template, expected 16`
      : !lr || !/\\begin\{minipage\}\[t\]\{0\.56\\textwidth\}/.test(lr.tex) || !/height=200pt,keepaspectratio\]\{/.test(lr.tex) || lr.widgetCanvas.widgets.filter(x => x.type === 'image').length !== 1 ? 'text_left_image_right: not 0.56 / 0.40 with a 200pt picture widget'
      : !wr || (wr.tex.match(/\\begin\{minipage\}\[t\]\{0\.48\\textwidth\}/g) || []).length !== 6 || (wr.tex.match(/height=225pt/g) || []).length !== 2 || !/We heard an announcement\./.test(wr.tex) || wr.tex.indexOf('Ticket machine') > wr.tex.indexOf('includegraphics') ? 'words_images_row: not 3 rows of 2 columns (word, 225pt picture, sentence) after the intro'
      : !tb || !/\\begin\{center\}\n\\textbf\{Story Elements\}\n\\end\{center\}/.test(tb.tex) || !/\\begin\{tabular\}\{\|[^\n]*p\{[^\n]*\|[^\n]*p\{[^\n]*\|[^\n]*p\{[^}]*\}\|\}/.test(tb.tex) || !/Adam and Lara \\\\ \\hline/.test(tb.tex) ? 'table_3col_subtitle: subtitle or 3-column table missing'
      : !tc || (tc.tex.match(/\\begin\{minipage\}\[t\]\{0\.48\\textwidth\}/g) || []).length !== 2 || tc.tex.indexOf('Word (noun)') > tc.tex.indexOf('Other word') ? 'two_col_text: not two columns, left then right'
      : !(x => x && /\\underline\{Short \/oo\/ sound\}/.test(x.tex) && (x.tex.match(/\\begin\{minipage\}\[t\]\{0\.30\\textwidth\}/g) || []).length === 2 && /Book\\par\\vspace\{40pt\}/.test(x.tex) && (x.tex.match(/height=130pt/g) || []).length === 4)(has(/Listen and repeat/)) ? 'phonics_list: title, underlined sound, word list between two picture columns'
      : !(x => x && (x.tex.match(/\\framebox\{/g) || []).length === 4 && (x.tex.match(/height=75pt/g) || []).length === 4 && x.tex.indexOf('What do you notice') < x.tex.indexOf('framebox'))(has(/He's tall and fast/)) ? 'cards_grid: 4 framed cards in 2 rows after the intro'
      : !(x => x && /\\textbf\{Asking and Answering Questions\}\n\\end\{center\}/.test(x.tex) && /\\begin\{minipage\}\[t\]\{0\.36\\textwidth\}/.test(x.tex) && (x.tex.match(/height=120pt/g) || []).length === 2 && x.tex.indexOf('The Answer') < x.tex.indexOf('includegraphics'))(has(/This is a bag/)) ? 'text_left_images_right_subtitle: subtitle, text left, 2 stacked 120pt pictures right'
      : !(x => x && /\\textbf\{This is your example writing task with a possible model answer\.\}\n\\end\{center\}/.test(x.tex) && /opening sentence\.\\par\\vspace\{10pt\}\n\\noindent\\fcolorbox\{Blue\}\{Grey!10\}/.test(x.tex) && /Dear Diary,\\par\\vspace\{6pt\}\nI had the most exciting day today!\n\\vspace\{6pt\}\n\\end\{minipage\}/.test(x.tex))(has(/Dear Diary/)) ? 'writing_model_answer (three boxes): subtitle, task, model answer in the shaded box'
      : !(x => x && /weekend\.\\par\\vspace\{10pt\}\n\\noindent\\fcolorbox/.test(x.tex) && !/Model answer/.test(x.tex) && /fcolorbox[^]*On Saturday/.test(x.tex))(has(/my grandmother/)) ? 'writing_model_answer (Model answer: line): not split at the label'
      : !/layout writing_model_answer not used \(could not tell where the model answer starts/.test(L) ? 'writing_model_answer that cannot be split is not reported'
      : !(x => x && x.inRecapZone && x.sectionId === null && /\\item\[1\.\] Shapes have faces\./.test(x.tex))(has(/we covered the following/)) ? 'recap: not a numbered list in the recap zone'
      : !/layout text_left_image_right not used \(2 picture\(s\) \(the layout has 1\)\); built the usual way/.test(L) ? 'a slide that does not fit its layout is not reported'
      : !/unknown layout “picture_wall”/.test(L) ? 'unknown layout not reported'
      : (L.match(/built ✓ from the [a-z_0-9]+ template/g) || []).length !== 16 ? 'the log does not say which slides used a template' : '';
    console.log(g ? `FAIL layouts: ${g}` : `PASS layouts: ${dry ? 'dry run lists the tagged layouts and reports the unknown name' : '16 tagged slides built from their templates, the misfit and the unknown name built the usual way and reported'}`);
    if (g) process.exitCode = 1;
    if (process.env.DUMP_TEX) fs.writeFileSync(process.env.DUMP_TEX, JSON.stringify(tpl.map(b => b.tex)));
  }
  // deck-cards.pptx (v1.18): the flash-card slide is drawn like the deck (absolute mode), the other slides stay one column
  let cardIssue = '';
  if (process.env.DECK === 'deck-cards.pptx' && !dry) {
    const abs = saves.filter(b => b.widgetCanvas.exportMode === 'absolute'), wc = abs[0] && abs[0].widgetCanvas;
    const puts = wc ? (abs[0].tex.match(/\\put\(/g) || []).length : 0, boxes = wc ? (abs[0].tex.match(/\\begin\{tcolorbox\}\[/g) || []).length : 0;
    const pics = wc ? wc.widgets.filter(x => x.type === 'image') : [];
    cardIssue = failed ? `stopped at ${failed}` : process.env.CARDS_FAIL
      ? (abs.length ? 'card layout saved although the tool refused it' : !log.some(l => /card layout did not compile.*one column instead/.test(l)) ? 'no fallback message' : saves.length !== compiles.filter(c => c.widgetCanvas.exportMode !== 'absolute').length ? 'fallback slide not saved' : '')
      : abs.length !== 1 ? `${abs.length} absolute slide(s) saved, expected 1`
      : saves.some(b => b !== abs[0] && b.widgetCanvas.exportMode !== 'flow') ? 'another slide changed layout'
      : wc.layoutKind !== 'free' || boxes !== 4 || pics.length !== 4 || puts !== wc.widgets.length ? `layout ${wc.layoutKind}, ${boxes} boxes, ${pics.length} pictures, ${puts} \\put for ${wc.widgets.length} widgets`
      : wc.widgets.some(x => !(x.position.width > 0 && x.position.height > 0 && x.position.x >= 0 && x.position.x + x.position.width <= 100.01 && x.position.y >= 0 && x.position.y + x.position.height <= 100.01)) ? 'a widget is outside the slide or has no size'
      : wc.manualTexOverride !== abs[0].tex ? 'TeX override missing (an editor recompile would turn the cards grey)'
      : !/colframe=dtm\d/.test(abs[0].tex) || !/\\definecolor\{dtm\d\}\{HTML\}\{595959\}/.test(abs[0].tex) ? 'the deck outline colour is not used'
      : /\\fontsize|\\(tiny|small|large|Large|LARGE|huge|Huge)\b/.test(abs[0].tex) ? 'text size changed (the Session tool has one text size)'
      : /\\(centering|raggedright|raggedleft|noindent)[A-Za-z]/.test(abs[0].tex) ? 'a TeX command runs into the text (e.g. \\centeringG: "Undefined control sequence")'
      : !/\\makebox\[\\linewidth\]\[c\]\{the C\\_\\_\\_e\}/.test(abs[0].tex) ? 'a one-line deck label is not kept on one line'
      : !log.some(l => /built ✓ as cards, like the deck/.test(l)) ? 'log does not say the slide was built as cards' : '';
    if (cardIssue) console.log(`FAIL cards: ${cardIssue}`); else console.log(`cards: ${process.env.CARDS_FAIL ? 'refused card layout fell back to one column' : `1 slide drawn like the deck (${boxes} cards, ${puts} placed items)`}`);
  }
  // v1.33.2: a multi-part question goes in part by part, each part with its own role (deck-parts: 1 example, 2-3 interactive)
  // and its own teacher notes; deck-more's two practice parts go in as parts too
  let partsIssue = '';
  if (['deck-parts.pptx', 'deck-more.pptx'].includes(process.env.DECK) && !dry && !failed) {
    const sent = addBatches.flatMap(b => b.questions).filter(q => /^888899990000/.test(q.questionId)).map(q => `${q.questionId}:${q.role}`).join(' ');
    const want = process.env.DECK === 'deck-parts.pptx' ? '888899990000.01:example 888899990000.02:interactive_example 888899990000.03:interactive_example' : '888899990000.01:practice 888899990000.02:practice';
    const inSess = sess.items.filter(x => /^888899990000/.test(x.questionId)).map(x => x.questionId).join(' '), wantIds = want.replace(/:\w+/g, '');
    const tn = (exportBody && exportBody.teacherNotes) || {};
    partsIssue = sent !== want ? `added ${sent || 'nothing'}, expected ${want}`
      : inSess !== wantIds ? `session order ${inSess}, expected ${wantIds}`
      : process.env.DECK === 'deck-parts.pptx' && exportBody && !(/Part one/.test(tn['888899990000.01'] || '') && /Part three/.test(tn['888899990000.03'] || '') && !tn['888899990000.02'] && !tn['888899990000']) ? `teacher notes ${JSON.stringify(Object.keys(tn).filter(k => /^8888/.test(k)))}, expected on .01 and .03`
      : !log.some(l => /Order matches the deck/.test(l)) ? 'order check did not pass' : '';
    console.log(partsIssue ? `FAIL multi-part question: ${partsIssue}` : `multi-part question: added part by part (${want})`);
  }
  // v1.33.2: a one-column slide with a lot of text gives its picture the width that keeps it on the slide (G6 S01 slide 22:
  // seven lines and a 60 % picture ran off the bottom); here the deck's 4:3 picture after seven lines must be under 60 %
  if (process.env.DECK === 'deck-parts.pptx' && !dry && !failed) {
    const col = saves.find(b => b.widgetCanvas.layoutKind === 'column' && b.widgetCanvas.widgets.some(w => w.type === 'image') && /listening skills/.test(JSON.stringify(b.widgetCanvas)));
    const im = col && col.widgetCanvas.widgets.find(w => w.type === 'image'), wv = im && im.content.metadata.widthValue;
    const fitIssue = !col ? 'no one-column slide with the picture saved' : !(wv >= 25 && wv < 60) ? `picture width ${wv} %, expected under 60 %` : !col.tex.includes(`width=${(wv / 100).toFixed(3)}\\linewidth`) ? 'the TeX width is not the widget width' : '';
    if (fitIssue) { console.log(`FAIL picture fits the slide: ${fitIssue}`); process.exitCode = 1; } else console.log(`PASS picture fits the slide: ${wv} % wide after seven lines`);
  }
  // v1.20: after the package validation the log says whether the approved skips were used (or why they couldn't be read)
  let skipIssue = '';
  if (log.some(l => /^Validation of /.test(l))) {
    const bridged = userscript || process.env.PNG_UPLOAD || process.env.DECK_LATER || /^(on|off)$/.test(process.env.GRAPHIC_FAIL || '');
    const want = !bridged ? /approved skips \(skipping_validations sheet\) could not be read \(the extension \/ Tampermonkey bridge is not on this page\)/
      // the simulated package's XML is another session's (132175607851), so no skip applies here; test-skips.js checks one that does
      : process.env.SKIPS === 'none' ? /^Approved skips loaded \(skipping_validations sheet, 1 row\(s\)\); none for this session\.$/
      : /^Approved skips loaded \(skipping_validations sheet, 2 row\(s\)\); none for this session\.$/;
    skipIssue = !log.some(l => want.test(l)) ? `no log line ${want}` : bridged && skipsFetches !== 1 ? `sheet read ${skipsFetches} time(s), expected once (kept 10 minutes)` : '';
    console.log(skipIssue ? `FAIL approved skips: ${skipIssue}` : `approved skips: ${bridged ? 'read once, loaded, passed to the validations' : 'no bridge, said so'}`);
  }
  // v1.33.7: two pictures beside a text box 56 % wide (EG G06 S02 slides 4, 11, 14) stay beside it, in the free layout
  if (process.env.DECK === 'deck-parts.pptx' && !dry && !failed) {
    const b = saves.find(b => /reading skills/.test(JSON.stringify(b.widgetCanvas))), ws = b ? b.widgetCanvas.widgets : [];
    const tx = ws.find(w => w.type === 'text' && /reading skills/.test(w.content.html || '')), im = ws.filter(w => w.type === 'image');
    const sideIssue = !b ? 'slide not saved' : b.widgetCanvas.exportMode !== 'absolute' ? `built as ${b.widgetCanvas.layoutKind} (the pictures go under the text)` : im.length !== 2 || im.some(w => w.position.x < tx.position.x + tx.position.width) ? 'the pictures are not to the right of the text' : '';
    if (sideIssue) { console.log(`FAIL pictures beside a wide text box: ${sideIssue}`); process.exitCode = 1; } else console.log('PASS pictures beside a wide text box: kept beside it (free layout)');
  }
  // v1.33.7 (FIG_NAMES=1: files named in the order they are added, as the Session tool does): on every slide the pictures
  // were added in the order they stand on it, so fig1, fig2 … run in widget order (G6 S01 slide 10 came out swapped)
  if (process.env.FIG_NAMES && !dry && !failed) {
    const figs = b => b.widgetCanvas.widgets.filter(w => w.type === 'image' && w.content && w.content.src).map(w => (w.content.src.match(/_fig(\d+)\./) || [])[1]).filter(Boolean);
    const bad = saves.filter(b => figs(b).some((f, i) => +f !== i + 1));
    if (bad.length) { console.log(`FAIL picture order: ${bad.length} slide(s) with pictures added out of order (${bad.map(b => figs(b).map(f => 'fig' + f).join(' ')).join('; ')})`); process.exitCode = 1; }
    else console.log(`PASS picture order: pictures added in the order they stand on each slide (${saves.filter(b => figs(b).length > 1).length} slide(s) with two or more)`);
  }
  // v1.37.3 questions from other sections are named (ID, slide) whatever the session type: COURSE_TYPE='Exam Models' with
  // deck.pptx (999900001111 comes in through Temp section 555566667777) and deck-two.pptx (that section is the session's second one)
  if (process.env.COURSE_TYPE === 'Exam Models' && /^deck(-two)?\.pptx$/.test(process.env.DECK || 'deck.pptx')) {
    const two = process.env.DECK === 'deck-two.pptx', L = log.join('\n');
    const g = two ? (!/^Question\(s\) used on one section's slides but kept in another section of this session .*999900001111 \(slide \d+, section 444455556666\) is in section 555566667777/m.test(L) ? 'the question kept in the session\'s other section is not named'
        : /added as Temp/.test(L) ? 'a section of the session is added as Temp' : '')
      : !/added as Temp \(question sources\): 555566667777 \(999900001111 on slide \d+\)/.test(L) ? 'the Temp line does not name the question it brings' : '';
    console.log(g ? `FAIL questions from other sections: ${g}` : `PASS questions from other sections: ${two ? 'one kept in another section of this session' : 'the Temp section'} named with its question and slide`);
    if (g) process.exitCode = 1;
  }
  if (process.env.DUMP_SAVES) fs.writeFileSync(process.env.DUMP_SAVES, JSON.stringify(saves));
  process.exit((failed && process.env.SRC_STALE !== 'missing') || partsIssue || tmpIssue || unkIssue || cardIssue || skipIssue || audioIssue || updIssue || hangIssue ? 1 : process.exitCode || 0);  // checks that only set process.exitCode count too
})();
