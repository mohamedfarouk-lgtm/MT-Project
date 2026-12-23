// node test-batch.js ../extension: the batch page (Phase 2): paste links, rows, flags, draft choice, Clear confirm that clears nothing, Back to single deck.
// Usage (from the project root): node tools/deck-to-mt/extension-tests/test-batch.js tools/deck-to-mt/extension   (needs: cd tools/deck-to-mt/mmt && npm ci)
// Proves: Batch… opens a full page and hides the single-deck panel; 2–5 links pasted are read right away (no button), once per
// list; each row shows deck name, session ID, grade / term, slide and question counts; a bad link, an unreadable deck, a deck with
// no session ID and rows sharing a session ID are flagged and never buildable; each row shows its draft and the Skip / Continue /
// Clear & rebuild choice; the Clear confirm needs every last 4 digits and never clears anything; the batch page only sends GETs;
// Back to single deck shows today's panel with the deck link unchanged; a Stop pressed earlier doesn't break the reads.
// Part 2 (Check all, plan 02-03): every buildable row is dry-run at once by the real engine in its own frame named d2m-deck-<k>
// (src /session-authoring-tool/api/auth/session, a JSON answer that starts no Session tool app); verdicts Ready / Ready – n notes /
// Issues with slide numbers; Re-check, Show/Hide, build anyway; the frame guards (d2m-last-url, d2m-after-clear, live buttons
// hidden) and a frame Dry run making the same calls as a solo Dry run. Cases tagged [T3] are Show/Hide, build anyway and reopen.
// Output: PASS/FAIL lines, exit code = failures.
const fs = require('fs'), path = require('path');
const { JSDOM, requestInterceptor } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const JSZip = require(path.join(__dirname, '../mmt/node_modules/jszip'));
const extDir = path.resolve(process.argv[2] || path.join(__dirname, '../extension'));
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const realSetTimeout = setTimeout;
const pause = ms => new Promise(r => realSetTimeout(r, ms));

const SID_A = '111122223333', SID_B = '222233334444', SID_P = '333344445555', SID_F = '666677778888', SID_BUILT = '555500001111';
const SEC = '444455556666', FOREIGN_Q = '123412341234';
const admin = { metasession_title: 'Session 21: Shapes Around Us', metasession_type: 'Full Curriculum', course_type: 'Full Curriculum', season: 2, term: 1, grade: 'G4', language: 'en', country: 'eg', subject: 'English' };
const link = id => `https://docs.google.com/presentation/d/${id}/edit`;
const ID = { A: 'deckAAAAAAAAAAAAAAAAAAAAAA', A2: 'deckA2AAAAAAAAAAAAAAAAAAAA', B: 'deckBBBBBBBBBBBBBBBBBBBBBB', C: 'deckCCCCCCCCCCCCCCCCCCCCCC',
  E: 'deckEEEEEEEEEEEEEEEEEEEEEE', P: 'deckPPPPPPPPPPPPPPPPPPPPPP', F: 'deckFFFFFFFFFFFFFFFFFFFFFF', BUILT: 'deckDDDDDDDDDDDDDDDDDDDDDD',
  X1: 'deckX1XXXXXXXXXXXXXXXXXXXX', X2: 'deckX2XXXXXXXXXXXXXXXXXXXX', X3: 'deckX3XXXXXXXXXXXXXXXXXXXX', X4: 'deckX4XXXXXXXXXXXXXXXXXXXX' };
const L = Object.fromEntries(Object.entries(ID).map(([k, v]) => [k, link(v)]));
L.D = 'hello';

(async () => {
  /* ---------- the decks: deck.pptx and copies made here (fixtures are not changed) ---------- */
  const deckBytes = fs.readFileSync(path.join(__dirname, 'fixtures', 'deck.pptx'));
  const base = await JSZip.loadAsync(deckBytes);
  const slideFiles = Object.keys(base.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  const texts = {}; for (const n of slideFiles) texts[n] = await base.file(n).async('string');
  // what the deck holds (plan()'s rules): questions = distinct 12-digit question_id bases; slides = slide_id slides + the recap slide
  const QIDS = [...new Set(Object.values(texts).flatMap(t => [...t.matchAll(/question_id:\s*(\d{12})/g)].map(m => m[1])))];
  const NSL = Object.values(texts).filter(t => /slide_id:/.test(t) || /slide_title:\s*Recap</.test(t)).length;
  const titleSlide = slideFiles.find(n => texts[n].includes('metasession_id: ' + SID_A));
  ok(QIDS.length === 3 && NSL === 3 && !!titleSlide, 'fixture deck read: 3 questions, 3 slides, a title slide with its session ID', { QIDS, NSL, titleSlide });
  async function copy(edit, title) {
    const z = await JSZip.loadAsync(deckBytes);
    const before = texts[titleSlide], after = edit(before);
    z.file(titleSlide, after);
    if (title) z.file('docProps/core.xml', (await z.file('docProps/core.xml').async('string')).replace(/<dc:title>[^<]*<\/dc:title>/, `<dc:title>${title}</dc:title>`));
    return { bytes: await z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }), changed: after !== before };
  }
  const withSid = sid => copy(t => t.replace('metasession_id: ' + SID_A, 'metasession_id: ' + sid));
  const B = await copy(t => t.replace('metasession_id: ' + SID_A, 'metasession_id: ' + SID_B), 'EG_G04_T1_English_S22_Regular');
  const C = await copy(t => t.replace(/<a:t>metasession_id: \d{12}<\/a:t>/, '<a:t></a:t>'));
  const Pd = await withSid(SID_P), Fd = await withSid(SID_F), Dd = await withSid(SID_BUILT);
  ok(B.changed && C.changed && Pd.changed && Fd.changed && Dd.changed, 'deck copies made: other session IDs, one with no session ID');
  const DECKS = { [ID.A]: deckBytes, [ID.A2]: deckBytes, [ID.B]: B.bytes, [ID.C]: C.bytes, [ID.P]: Pd.bytes, [ID.F]: Fd.bytes, [ID.BUILT]: Dd.bytes,
    [ID.X1]: deckBytes, [ID.X2]: deckBytes, [ID.X3]: deckBytes, [ID.X4]: deckBytes };  // ID.E: not there (404)

  /* ---------- the simulated Session tool / Questions tool ---------- */
  const slide = n => ({ kind: 'slide', slideId: 'SLD00000000' + n });
  const question = id => ({ kind: 'question', questionId: id, role: 'practice' });
  const SESS = {
    [SID_P]: { sessionId: SID_P, status: 'draft', updatedBy: 'someone@nagwa.com', items: [slide(1), slide(2), question(QIDS[0])], meta: {} },  // part-built: 2 of 3 slides, 1 of 3 questions
    [SID_F]: { sessionId: SID_F, status: 'exported', updatedBy: 'tester@nagwa.com', items: [slide(1), question(FOREIGN_Q)], meta: {} },     // a question not in the deck
    [SID_BUILT]: { sessionId: SID_BUILT, status: 'draft', items: [slide(1), slide(2), slide(3), ...QIDS.map(question)], meta: {} },
  };
  let authFail = false, authDelay = 0;  // WR-03 cases: the "who am I" look-up fails, or takes a while
  function route(method, p, body) {
    const u = new URL(p, 'https://content-tools.nagwa.com');
    const P = u.pathname.replace('/session-authoring-tool/api', 'SAT').replace('/questions-authoring-tool/api', 'QAT');
    let m;
    if (P === 'SAT/auth/session') return authFail ? [500, 'down'] : { ok: true, user: { email: 'tester@nagwa.com' } };
    if (P === 'QAT/session-tags') return {};
    if (P === 'SAT/session-metadata') return { adminMetadata: { ...admin, metasession_id: u.searchParams.get('session_id') } };
    if ((m = P.match(/^QAT\/fetch-parent-question\/(\d{12})$/))) return QIDS.includes(m[1]) ? { section_id: SEC, subject_id: 7, subject: 'English', grade: 4 } : [404];
    if ((m = P.match(/^QAT\/fetch-section\/(\d{12})$/))) return { data: { section_title: 'Shapes', question_ids: QIDS } };
    if (P === 'SAT/new-session') { const s = SESS[u.searchParams.get('session_id')]; return s ? { session: JSON.parse(JSON.stringify(s)) } : [404]; }
    if (P === 'SAT/new-session/delete') return { ok: true };  // recorded; must never be reached from the batch page
    return [404];
  }

  /* ---------- the page ---------- */
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  const calls = []; let exports = 0;
  w.fetch = async (input, init = {}) => {
    await pause(2);  // like a server: each call takes a moment
    const url = String(input), method = (init.method || 'GET').toUpperCase();
    if (authDelay && /\/auth\/session/.test(url)) await pause(authDelay);
    let m;
    if ((m = url.match(/docs\.google\.com\/presentation\/d\/([\w-]+)\/export\/pptx/))) {
      exports++; calls.push(`GET deck export ${m[1]}`);
      return DECKS[m[1]] ? new Response(DECKS[m[1]], { status: 200 }) : new Response('', { status: 404 });
    }
    if (/^https:\/\/script\.google/.test(url) || /^https:\/\/docs\.google\.com\/spreadsheets/.test(url)) { calls.push(`${method} ${url.split('?')[0]}`); return new Response('{}', { status: 404 }); }
    let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
    calls.push(`${method} ${url.replace(/^https:\/\/content-tools\.nagwa\.com/, '')}`);
    const r = route(method, url, body);
    if (Array.isArray(r)) return new Response(JSON.stringify({ error: r[1] || 'not found' }), { status: r[0], headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  // Node's web APIs (jsdom's Blob has no stream(); the engine's unzip needs it), as test-run.js does
  Object.assign(w, { Response, Blob, FormData, ArrayBuffer, Uint8Array, DecompressionStream, TextDecoder, TextEncoder, ReadableStream, AbortController });
  if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  w.setImmediate = setImmediate; w.clearImmediate = clearImmediate;
  w.navigator.clipboard = { writeText: async () => {} };
  w.Element.prototype.scrollIntoView = function () {};
  w.open = () => null;
  w.console.debug = () => {};
  w.document.execCommand = () => true;
  for (const f of ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'layout-parts.js', 'question-parts.js', 'engine.js']) if (fs.existsSync(path.join(extDir, f))) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
  const R = w.document.getElementById('d2m-host').shadowRoot;
  const q = s => R.querySelector(s), qa = s => [...R.querySelectorAll(s)];
  const waitFor = async (cond, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return true; await pause(10); } return !!cond(); };
  // a read is running while "Read decks again" is disabled; wait a little (the paste read starts one tick later), then until it ends
  const idle = async () => { await pause(40); await waitFor(() => q('#bt-read') && !q('#bt-read').disabled); await pause(20); };
  const rows = () => qa('#bt-table [data-k]');
  const rowText = k => { const r = q(`#bt-table [data-k="${k}"]`); return r ? r.textContent.replace(/\s+/g, ' ') : ''; };
  const flagOf = k => { const r = q(`#bt-table [data-k="${k}"]`); return r ? qa(`#bt-table [data-k="${k}"] .bt-flag`).map(x => x.textContent).join(' | ') : ''; };
  const box = () => q('#bt-links');
  const paste = text => { box().value = text; box().dispatchEvent(new w.Event('paste', { bubbles: true })); };
  const change = text => { box().value = text; box().dispatchEvent(new w.Event('change', { bubbles: true })); };
  const sel = () => (w.__d2mBatch && w.__d2mBatch.selection ? w.__d2mBatch.selection() : []);
  const by = sid => sel().find(e => e.sid === sid) || {};
  const step = async (name, fn) => { try { await fn(); } catch (e) { ok(false, `${name} (threw: ${e.message})`); } };

  /* ---------- 0. a single-deck Dry run stopped earlier in the page (Pitfall 11: RUN.stop must not block the batch reads) ---------- */
  const URL0 = L.A;
  R.getElementById('d2m-url').value = URL0;
  R.getElementById('d2m-dryrun').click();
  R.getElementById('d2m-stop').click();
  await waitFor(() => R.getElementById('d2m-stop').disabled);
  ok(R.getElementById('d2m-stop').disabled && R.getElementById('d2m-ptxt').textContent === 'Stopped', 'a single-deck Dry run was started and stopped before Batch…', R.getElementById('d2m-ptxt').textContent);

  /* ---------- 1. Batch… opens the batch page; the single-deck panel is hidden ---------- */
  const batchBtn = R.getElementById('d2m-batch');
  ok(!!batchBtn && batchBtn.textContent === 'Batch' && batchBtn.closest('[aria-label="Deck mode"]'), 'the mode switch includes Batch', batchBtn && batchBtn.textContent);
  if (!batchBtn) { console.log(`${fails} failed`); process.exit(fails || 1); }
  const callsBefore = calls.length; exports = 0;  // the stopped Dry run above downloaded the deck once
  R.host.ownerDocument.defaultView.localStorage.setItem('d2m-batch-report', '{"version":1,"rows":[null]}');
  batchBtn.click();
  ok(q('#bt-report')?.hidden, 'malformed stored report ignored');
  ok(!!q('#d2m-bt'), 'Batch… opens the batch page (#d2m-bt)');
  ok(R.getElementById('d2m-panel').hidden === true, 'the single-deck panel is hidden (hidden attribute) while the batch page is open', R.getElementById('d2m-panel').hidden);
  ok(!!box() && !!q('#bt-read') && !!q('#bt-back') && !!q('#bt-table'), 'the batch page has the links box, Read decks again, Back to single deck and the table');
  if (!box()) { console.log(`${fails} failed`); process.exit(fails || 1); }

  /* ---------- 2. 2 to 5 links ---------- */
  await step('1 link', async () => {
    paste(L.A); await idle();
    ok(/2 to 5/.test(q('#bt-msg').textContent) && rows().length === 0, '1 link: “2 to 5” message, no rows', q('#bt-msg').textContent);
  });
  await step('6 links', async () => {
    paste([L.A, L.B, L.C, L.X1, L.X2, L.X3].join('\n')); await idle();
    ok(/2 to 5/.test(q('#bt-msg').textContent) && rows().length === 0, '6 links: “2 to 5” message, no rows', q('#bt-msg').textContent);
    ok(exports === 0, '1 or 6 links: no deck is downloaded', exports);
  });

  /* ---------- 3. paste 5 links: rows appear without pressing anything (D-03) ---------- */
  const five = [L.A, L.B, L.C, L.D, L.E].join('\n');
  await step('read on paste', async () => {
    exports = 0;
    paste(five); await idle();  // no click on #bt-read here
    ok(rows().length === 5 && rows().map(r => r.dataset.k).join() === '1,2,3,4,5', 'paste of 5 links: one row per link, read right after the paste (no button pressed)', rows().map(r => r.dataset.k));
    ok(exports === 4, 'each readable link is downloaded once (the non-Slides link is not)', exports);
    ok(!/2 to 5/.test(q('#bt-msg').textContent), 'no “2 to 5” message with 5 links', q('#bt-msg').textContent);
    const a = rowText(1), b = rowText(2);
    ok(a.includes('EG_G04_T1_English_S21_Regular') && a.includes(SID_A), 'row 1: deck name and session ID from the title slide', a);
    ok(a.includes('G4 / 1'), 'row 1: grade / term from the Session tool (a row read works after the earlier Stop)', a);
    ok(q('#bt-table [data-k="1"] .bt-slides').textContent.trim() === String(NSL) && q('#bt-table [data-k="1"] .bt-qs').textContent.trim() === String(QIDS.length), 'row 1: slide and question counts as plan() counts them', [q('#bt-table [data-k="1"] .bt-slides').textContent, q('#bt-table [data-k="1"] .bt-qs').textContent]);
    ok(b.includes('EG_G04_T1_English_S22_Regular') && b.includes(SID_B) && b.includes('G4 / 1'), 'row 2: its own deck name, session ID and grade / term', b);
    ok(!flagOf(1) && !flagOf(2), 'rows 1 and 2 have no flag', [flagOf(1), flagOf(2)]);
    ok(/no session ID/.test(flagOf(3)), 'row 3 (no metasession_id): flagged “no session ID”', flagOf(3));
    ok(/not a Google Slides link/.test(flagOf(4)), 'row 4 (“hello”): flagged “not a Google Slides link”', flagOf(4));
    ok(/can't read the deck/.test(flagOf(5)), 'row 5 (export answers 404): flagged “can\'t read the deck”', flagOf(5));
    const s = sel();
    ok(s.length === 5 && s.map(e => e.buildable).join() === 'true,true,false,false,false', 'selection(): rows 1–2 buildable, flagged rows 3–5 never', s.map(e => e.buildable));
    ok(s[0] && s[0].url === L.A && s[0].name === 'EG_G04_T1_English_S21_Regular' && s[0].sid === SID_A && 'draft' in s[0] && 'choice' in s[0], 'selection() gives url, name, sid, buildable, draft and choice per row', s[0]);
  });

  /* ---------- 4. the same list is not read twice; Read decks again re-reads it ---------- */
  await step('same list', async () => {
    exports = 0; change(five); await pause(150); await idle();
    ok(exports === 0, 'change with the same links: nothing read again', exports);
    q('#bt-read').click(); await idle();
    ok(exports === 4 && rows().length === 5, 'Read decks again re-reads the same list', exports);
  });
  await step('read on change', async () => {
    exports = 0; change([L.A, L.B].join('\n')); await idle();
    ok(rows().length === 2 && exports === 2, 'change with a new list: rows read again (2 rows, 2 downloads)', [rows().length, exports]);
  });
  await step('paste then change', async () => {
    exports = 0; const t = [L.B, L.A2].join('\n');
    paste(t); change(t); box().dispatchEvent(new w.Event('blur')); await idle(); await pause(100); await idle();
    ok(rows().length === 2 && exports === 2, 'paste followed at once by change/blur with the same text: each deck read once', [rows().length, exports]);
  });

  /* ---------- 4b. WR-04: Back is off while the rows are being read (the reads share RUN.stop / inflight with the single-deck panel) ---------- */
  await step('Back while reading', async () => {
    paste([L.A, L.B].join('\n'));
    const started = await waitFor(() => q('#bt-read') && q('#bt-read').disabled, 2000);
    const backOff = !!q('#bt-back') && q('#bt-back').disabled;
    q('#bt-back').click();
    ok(started && !!q('#d2m-bt') && R.getElementById('d2m-panel').hidden === true && backOff, 'WR-04: while the rows are read, Back is disabled and clicking it keeps the batch page open (single-deck panel stays hidden)', { started, open: !!q('#d2m-bt'), backOff });
    if (!q('#d2m-bt')) R.getElementById('d2m-batch').click();
    await idle();
    ok(rows().length === 2 && /2 of 2 decks can be built/.test(q('#bt-msg').textContent), 'WR-04: the read finishes normally (2 of 2 decks can be built)', q('#bt-msg').textContent);
    ok(!q('#bt-back').disabled, 'WR-04: after the read, Back is enabled again');
    q('#bt-back').click();
    ok(!q('#d2m-bt') && R.getElementById('d2m-panel').hidden === false, 'WR-04: after the read, Back closes the batch page');
    R.getElementById('d2m-batch').click();
  });

  /* ---------- 5. duplicate session IDs ---------- */
  await step('duplicates', async () => {
    paste([L.A, L.A2].join('\n')); await idle();
    ok(/session ID used by another row/.test(flagOf(1)) && /session ID used by another row/.test(flagOf(2)), 'two decks with the same session ID: both rows flagged', [flagOf(1), flagOf(2)]);
    ok(sel().every(e => e.buildable === false), 'rows sharing a session ID are never buildable', sel().map(e => e.buildable));
  });

  /* ---------- 6. too many links after rows were shown: the table is emptied ---------- */
  await step('6 links after rows', async () => {
    paste([L.A, L.B, L.X1, L.X2, L.X3, L.X4].join('\n')); await idle();
    ok(/2 to 5/.test(q('#bt-msg').textContent) && rows().length === 0 && sel().length === 0, '6 links after a read: “2 to 5” message and the old rows are gone', rows().length);
  });

  /* ---------- 7. draft per row and its choices (D-11, D-12) ---------- */
  await step('draft rows', async () => {
    paste([L.A, L.P, L.F, L.BUILT].join('\n')); await idle();
    const dr = k => { const c = q(`#bt-table [data-k="${k}"] .bt-draft`); return c ? c.textContent.trim() : ''; };
    const opts = k => qa(`#bt-table [data-k="${k}"] select.bt-choice option`).map(o => o.value);
    const chosen = k => { const s = q(`#bt-table [data-k="${k}"] select.bt-choice`); return s ? s.value : null; };
    ok(dr(1) === 'Draft: none' && !q('#bt-table [data-k="1"] select.bt-choice'), 'draft: session with no draft (404) → “Draft: none”, no choice', dr(1));
    ok(dr(2).startsWith(`Draft: part-built 2/${NSL} slides, 1/${QIDS.length} questions`), 'draft: session with 2 slides and 1 question of this deck → part-built 2/N, 1/Q', dr(2));
    ok(opts(2).join() === 'skip,continue,clear' && chosen(2) === 'skip', 'draft from this deck: choice Skip (selected), Continue, Clear & rebuild', [opts(2), chosen(2)]);
    ok(qa('#bt-table [data-k="2"] select.bt-choice option').map(o => o.textContent).join('|') === 'Skip|Continue|Clear & rebuild', 'draft choice labels: Skip, Continue, Clear & rebuild');
    ok(/^Draft: from something else/.test(dr(3)) && /exported/.test(dr(3)), 'draft: a question not in the deck → “from something else”, exported shown', dr(3));
    ok(opts(3).join() === 'skip,clear' && chosen(3) === 'skip', 'draft from something else: choice Skip (selected) and Clear & rebuild only (no Continue)', [opts(3), chosen(3)]);
    ok(dr(4).startsWith(`Draft: built ${NSL}/${NSL} slides, ${QIDS.length}/${QIDS.length} questions`) && opts(4).join() === 'skip,continue,clear', 'draft: every slide and question in → built, same choices', dr(4));
    const s = sel();
    ok(by(SID_A).draft && by(SID_A).draft.kind === 'none' && by(SID_A).choice === null, 'selection(): no draft → draft.kind none, choice null', by(SID_A));
    ok(by(SID_P).draft && by(SID_P).draft.kind === 'part-built' && by(SID_P).choice === 'skip' && by(SID_P).draft.slidesIn === 2 && by(SID_P).draft.qIn === 1, 'selection(): part-built draft, choice skip, its counts', by(SID_P));
    ok(by(SID_F).draft && by(SID_F).draft.kind === 'other' && by(SID_BUILT).draft && by(SID_BUILT).draft.kind === 'built', 'selection(): draft kinds other and built', s.map(e => e.draft && e.draft.kind));
    // choosing Clear & rebuild only marks the row: nothing is sent
    const n = calls.length;
    for (const k of [2, 3]) { const se = q(`#bt-table [data-k="${k}"] select.bt-choice`); se.value = 'clear'; se.dispatchEvent(new w.Event('change', { bubbles: true })); }
    await pause(50);
    ok(by(SID_P).choice === 'clear' && by(SID_F).choice === 'clear', 'choice Clear & rebuild is kept in selection()', [by(SID_P).choice, by(SID_F).choice]);
    ok(calls.length === n, 'choosing Clear & rebuild sends nothing', calls.slice(n));
  });

  /* ---------- 8. the one Clear confirm (D-13..D-15): names every session, needs every last 4 digits, clears nothing ---------- */
  await step('confirm dialog', async () => {
    const cc = w.__d2mBatch && w.__d2mBatch.confirmClears;
    ok(typeof cc === 'function', 'window.__d2mBatch.confirmClears exists (confirm dialog)');
    if (typeof cc !== 'function') return;
    const entries = sel().filter(e => e.choice === 'clear');
    const fill = async (vals) => { const fs4 = qa('#bt-confirm .bt-four'); fs4.forEach((f, i) => { if (vals[i] !== undefined) { f.value = vals[i]; f.dispatchEvent(new w.Event('input', { bubbles: true })); } }); await pause(10); };
    const n0 = calls.length;
    let p = cc(entries); await waitFor(() => q('#bt-confirm'));
    const dlg = q('#bt-confirm'), txt = dlg ? dlg.textContent : '';
    ok(!!dlg && txt.includes(SID_P) && txt.includes(SID_F) && /EG_G04_T1_English_S21_Regular/.test(txt), 'confirm dialog lists both sessions with their deck names', txt.slice(0, 300));
    ok(/exported/.test(txt) && /someone@nagwa\.com/.test(txt), 'confirm dialog warns: exported draft, last changed by someone else', txt.slice(0, 400));
    ok(qa('#bt-confirm .bt-four').length === 2 && qa('#bt-confirm .bt-four').every(f => f.maxLength === 4), 'confirm dialog: one last-4-digits box per session');
    const go = () => q('#bt-confirm-go');
    ok(go() && go().disabled && /Clear 2 drafts/.test(go().textContent), 'confirm button “Clear 2 drafts” is disabled at first', go() && go().textContent);
    await fill([SID_P.slice(-4)]);
    ok(go().disabled, 'confirm button still disabled with only one of the two last-4 digits typed');
    await fill([SID_P.slice(-4), '0000']);
    ok(go().disabled, 'confirm button still disabled with a wrong last 4 digits');
    await fill([SID_P.slice(-4), SID_F.slice(-4)]);
    ok(!go().disabled, 'confirm button enabled once every last 4 digits match');
    q('#bt-confirm-cancel').click();
    ok(await p === false && !q('#bt-confirm'), 'confirm Cancel → false, dialog closed');
    ok(!calls.slice(n0).some(c => /^POST .*new-session\/delete/.test(c)), 'after confirm Cancel: no POST new-session/delete', calls.slice(n0));
    p = cc(entries); await waitFor(() => q('#bt-confirm'));
    await fill([SID_P.slice(-4), SID_F.slice(-4)]);
    go().click();
    ok(await p === true && !q('#bt-confirm'), 'full confirm → true, dialog closed');
    await pause(100);
    ok(!calls.slice(n0).some(c => /^POST .*new-session\/delete/.test(c)), 'after a full confirm: still no POST new-session/delete (Phase 2 never clears)', calls.slice(n0));
  });

  /* ---------- 8b. WR-03: confirmClears answers true only for exactly the rows it showed; it never stays pending ---------- */
  await step('confirm gaps', async () => {
    const cc = w.__d2mBatch && w.__d2mBatch.confirmClears; if (typeof cc !== 'function') return;
    const entries = sel().filter(e => e.choice === 'clear');
    const settle = (p, ms = 600) => Promise.race([p, pause(ms).then(() => 'pending')]);
    const tidy = () => { if (q('#bt-confirm-cancel')) q('#bt-confirm-cancel').click(); };
    // a row with no 12-digit session ID among them: refused with a message, no dialog
    let r = await settle(cc([...entries, { sid: '12', name: 'bad row' }]));
    const m1 = q('#bt-msg').textContent, dlg1 = !!q('#bt-confirm'); tidy();
    ok(r === false && !dlg1 && /session ID/i.test(m1), 'WR-03: a row with a bad session ID among them → false at once, no dialog, a visible message', { r, dlg1, m1 });
    // the same session twice: refused too (one box would confirm two rows)
    r = await settle(cc([entries[0], { ...entries[0] }]));
    const dlg2 = !!q('#bt-confirm'); tidy();
    ok(r === false && !dlg2, 'WR-03: the same session ID twice → false, no dialog', { r, dlg2 });
    // the "who am I" look-up fails: the dialog says it couldn't check, instead of leaving the warning out
    authFail = true;
    let p = cc(entries); await waitFor(() => q('#bt-confirm'), 2000);
    const t3 = q('#bt-confirm') ? q('#bt-confirm').textContent : ''; tidy(); authFail = false;
    ok(/couldn't check who you are signed in as/i.test(t3), 'WR-03: /auth/session fails → the dialog shows “couldn\'t check who you are signed in as”', t3.slice(0, 400));
    ok(await settle(p) === false, 'WR-03: that dialog\'s Cancel → false');
    // Back while the dialog is open → false
    p = cc(entries); await waitFor(() => q('#bt-confirm'), 2000);
    q('#bt-back').click();
    ok(await settle(p) === false, 'WR-03: Back while the dialog is open → false');
    R.getElementById('d2m-batch').click();
    // the batch page opened again while the dialog is open (Batch… pressed in code) → false, no dialog left
    p = cc(entries); await waitFor(() => q('#bt-confirm'), 2000);
    R.getElementById('d2m-batch').click();
    r = await settle(p);
    ok(r === false && !q('#bt-confirm'), 'WR-03: the batch page reopened while the dialog is open → false, no dialog left', { r, dlg: !!q('#bt-confirm') });
    tidy();
    // Back and Batch… again while the "who am I" look-up is still running → false; the old dialog never shows on the new page
    authDelay = 300;
    p = cc(entries); await pause(20);
    q('#bt-back').click(); R.getElementById('d2m-batch').click();
    r = await settle(p, 1000); await pause(50);
    const dlg5 = !!q('#bt-confirm'); authDelay = 0; tidy();
    ok(r === false && !dlg5, 'WR-03: Back then Batch… during the look-up → false, no dialog on the new page', { r, dlg5 });
    ok(!!q('#d2m-bt') && rows().length === 4, 'WR-03 cases leave the batch page open with its 4 rows', rows().length);
  });

  /* ---------- 9. only GETs from the batch page ---------- */
  await step('only GETs', async () => {
    const mine = calls.slice(callsBefore);
    ok(mine.length > 0 && !mine.some(c => /^POST /.test(c)), 'every call the batch page made is a GET (no POST at all)', mine.filter(c => /^POST /.test(c)));
    ok(!calls.some(c => /new-session\/delete/.test(c)), 'new-session/delete was never called');
  });

  /* ---------- 10. Back to single deck ---------- */
  await step('Back', async () => {
    ok(q('#bt-back').textContent === 'Single deck', 'the batch page\'s mode switch says “Single deck”', q('#bt-back').textContent);
    q('#bt-back').click();
    ok(!q('#d2m-bt'), 'Back to single deck closes the batch page');
    ok(R.getElementById('d2m-panel').hidden === false, 'Back to single deck shows the single-deck panel again');
    ok(R.getElementById('d2m-url').value === URL0, 'the deck link in the single-deck panel is unchanged', R.getElementById('d2m-url').value);
    R.getElementById('d2m-batch').click();
    ok(rows().length === 4 && R.getElementById('d2m-panel').hidden === true, 'Batch… again: the rows read before are still there', rows().length);
    q('#bt-back').click();
  });

  await step('waiting list', async () => {
    const records = {}, save = () => w.localStorage.setItem('d2m-runs', JSON.stringify(records));
    for (let i = 0; i < 12; i++) records[String(700000000000+i)] = {
      deck:link('rememberedDeck000000000'+i), deckName:'Tag'+i, at:Date.now()-i*60000,
      outcome:i === 1 || i === 10 ? 'stopped' : 'waiting for Graphic', graphicSent:i === 1,
      exported:i === 8, cleared:i === 9
    };
    delete records['700000000011'].deck;
    records['700000000006'].deckName = 'A "<b>deck</b>"';
    save(); batchBtn.click();
    const gfx = () => qa('#bt-gfx-table tbody tr'), text = i => gfx()[i]?.textContent || '';
    ok(gfx().length === 8 && text(0).includes('Tag0') && text(7).includes('Tag7'), 'waiting list filters records, newest first without a six-row cap');
    await pause(40);
    ok(text(0).includes('bridge is not on this page'), 'missing bridge is an explicit error');
    q('#bt-back').click();
    let unblock, active = 0, peak = 0, recovered = false;
    const held = new Promise(resolve => unblock = resolve);
    const graphics = async tag => {
      peak = Math.max(peak, ++active);
      if (tag === 'Tag0') await held;
      await pause(15); active--;
      if (tag === 'Tag3' && !recovered) return {ok:false,error:'offline'};
      const errors = ['Tag1','Tag4'].includes(tag) ? {'slides-details':'failed'} : {};
      const rows = tag === 'Tag1' ? Array.from({length:7},(_,i) => [tag,'',i,i ? 'javascript:noop' : 'https://docs.google.com/a']) : [];
      return {ok:true,errors,tabs:{'q-science':['Session Tag,Graphics Status,Question ID,Output Path',tag === 'Tag2' ? '' : tag+',Done,1,',...rows.map(r => r.join(','))].join('\n')}};
    };
    w.document.documentElement.dataset.d2mBridge = '1';
    fakeBridge(w,DECKS,{graphics});
    const mark = calls.length;
    batchBtn.click();
    await waitFor(() => text(7).includes('Graphic done'),1500);
    ok(peak === 3 && text(0).includes('Checking Graphic…') && text(7).includes('Graphic done: 1 of 1'), 'three concurrent reads and a slow first row');
    ok(text(1).includes('Waiting for Graphic: 1 of 8 done') && text(1).includes('not started') && text(1).includes('4 more open items'), 'open items win over partial sheet reads');
    const links = gfx()[1].querySelectorAll('a');
    ok(links.length === 1 && links[0].rel === 'noopener' && links[0].target === '_blank','only safe open-item links');
    ok(text(2).includes('No rows for this deck') && text(3).includes("Couldn't read the Graphics sheets: offline") && text(4).includes("Some Graphics sheets couldn't be read: slides (Details)"),'empty, failed and partial sheets differ');
    ok(text(6).includes('<b>deck</b>') && !gfx()[6].querySelector('b'), 'stored markup appears as text');
    const tick = i => gfx()[i].querySelector('input');
    ok(!q('#bt-gfx input:checked') && tick(0).disabled && gfx()[3].querySelectorAll('input').length === 1, 'no automatic ticks');
    gfx()[1].querySelector('details').open = true; await pause(20);
    for (const i of [1,2,3,4,5]) tick(i).click();
    ok(w.__d2mBatch.waiting().length === 5 && tick(6).disabled && tick(6).title === 'Up to 5 decks at once.' && gfx()[1].querySelector('details').open,'five including overrides, details survive');
    recovered = true; unblock(); await pause(40); q('#bt-gfx-read').click();
    await waitFor(() => text(3).includes('Graphic done'),1500);
    ok(!tick(3).checked && tick(1).checked, 'refresh clears changed consent only');
    const pasteGfx = async list => {
      const box = q('#bt-gfx-links'); box.value = list.join('\n'); box.dispatchEvent(new w.Event('paste')); await pause(220);
    };
    await pasteGfx([L.P,L.P,L.A,L.F,'bad']);
    ok(gfx().length === 12 && text(8).includes('not run in this browser') && text(8).includes('Graphic done') && q('#bt-gfx').textContent.includes('is already in the list.'),'pasted deck is checked once');
    ok([9,10].every(i => text(i).includes('nothing to continue') && !tick(i)) && text(11).includes('not a Google Slides link'),'no draft, foreign draft and bad link blocked');
    const n = calls.length;
    await pasteGfx(Array(6).fill(L.P));
    ok(calls.length === n && q('#bt-gfx').textContent.includes('Paste up to 5 deck links'), 'reject six before reading');
    await pasteGfx([]);
    ok(gfx().length === 8 && !calls.slice(mark).some(c => /^POST/.test(c)), 'removing pasted links removes their rows, no writes');
    records[SID_P] = {deck:L.P, deckName:'Waiting', graphicSent:1, at:Date.now()}; save();
    paste([L.P,L.BUILT].join('\n')); await idle();
    const choices = k => qa('#bt-table [data-k="'+k+'"] option').map(x => x.value).join();
    ok(choices(1)==='skip,clear' && choices(2)==='skip,continue,clear' && rows()[0].textContent.includes('Finish it with Continue batch below.'),'waiting deck for Build all excludes Continue only for waiting draft');
    q('#bt-read').click(); await idle();
    ok(choices(1)==='skip,clear','waiting restriction survives reread');
    q('#bt-gfx-read').click();
    q('#bt-back').click(); w.localStorage.removeItem('d2m-runs');
    batchBtn.click(); await pause(120);
    ok(gfx().length === 0, 'late sheet answers cannot repopulate a reopened page');
    ok(q('#bt-gfx-actions').hidden && !q('#bt-gfx-links').closest('details').open, 'empty waiting list keeps previous-deck lookup collapsed');
    ok(q('#bt-links').compareDocumentPosition(q('#bt-gfx-links')) & w.Node.DOCUMENT_POSITION_FOLLOWING, 'new batch links come before previous-deck lookup');
    ok(q('#bt-gfx').textContent.includes('No deck is waiting for Graphic in this browser.'),'empty list');
  });

  await checkAll();
  await delivery();

  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails);
})().catch(e => { console.error(e); process.exit(1); });

/* =====================================================================================================================
   Part 2 (plan 02-03): Check all. Each buildable row is dry-run by the real engine in its own frame named d2m-deck-<k>.
   This test plays the loaders' part (plan 02-04): when a deck frame has loaded, the four engine files are evaluated in it.
   ===================================================================================================================== */
// The frame address (02-GATE-RESULT.md, "lighter frame page proven"): a small JSON answer under the Session tool path, so the
// engine's host/path check passes and no Session tool app starts (the app re-saves the last-active session on every load).
const FRAME_SRC = '/session-authoring-tool/api/auth/session';
const P2 = { SID_A: '111122223333', SID_R: '222233334444', SEC: '444455556666', OTHER: '555566667777' };
const QS2 = { '777788889999': P2.SEC, '777788880000': P2.SEC, '999900001111': P2.OTHER, '888899990000': P2.SEC };  // as test-run.js
// the writer's report run-all.sh expects for deck-report.pptx (its EXPECT_REPORT), one regex per row
const EXPECT_R = ['^9: Unknown tag @GUILDELINES → Did you mean @GUIDELINES', '^9: Tag GRAPHIC_NOTE written without its @', '^10: .*Bobby',
  '^10: question new05: the audio_script is not inside @STEM', '^10: question new05: write audio_script: \\(not audi_script:\\)', '^11: A picture has no ID or link'].map(x => new RegExp(x));
const ENGINE = ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'layout-parts.js', 'question-parts.js', 'engine.js'].filter(f => fs.existsSync(path.join(extDir, f))).map(f => fs.readFileSync(path.join(extDir, f), 'utf8'));
const norm2 = s => String(s).replace(/([?&]t=)\d+/g, '$1T').replace(/d2m-\d{12}-\d+/g, 'd2m-KEY');
const section2 = id => ({ section_title: id === P2.SEC ? 'Shapes' : 'Other shapes', question_ids: Object.keys(QS2).filter(q => QS2[q] === id), subject_id: 7, subject: 'English', term_code: 't1', grade_id: '4', section_type: 'regular' });
// the read-only part of test-run.js's simulated tools (a Dry run needs nothing else); both sessions have an empty draft
function route2(method, p, body) {
  const u = new URL(p, 'https://content-tools.nagwa.com');
  const P = u.pathname.replace('/session-authoring-tool/api', 'SAT').replace('/questions-authoring-tool/api', 'QAT');
  let m;
  if (P === 'SAT/auth/session') return { ok: true, user: { email: 'tester@nagwa.com' } };
  if (P === 'QAT/session-tags') return {};
  if (P === 'SAT/session-metadata') return { adminMetadata: admin };
  if ((m = P.match(/^QAT\/fetch-parent-question\/(\d{12})$/))) return QS2[m[1]] ? { section_id: QS2[m[1]], subject_id: 7, subject: 'English', grade: 4 } : [404];
  if ((m = P.match(/^QAT\/fetch-section\/(\d{12})$/))) return { data: section2(m[1]) };
  if (P === 'SAT/new-session') { const sid = u.searchParams.get('session_id'); return [P2.SID_A, P2.SID_R].includes(sid) ? { session: { sessionId: sid, revision: 1, items: [], sections: [], slideRefs: {}, metadata: { title: '' } } } : [404]; }
  if (P === 'SAT/content-assets/resolve') return body && body.sourceType === 'pictogram' && body.sourceId === '563108023125' ? { ok: true, asset: { contentHash: 'H1' } } : { ok: false };
  return [404];
}
function fetch2(list, decks) {
  return async (input, init = {}) => {
    await pause(15);  // like a server: each call takes a moment (as test-run.js)
    const url = String(input), method = (init.method || 'GET').toUpperCase();
    let m;
    if ((m = url.match(/docs\.google\.com\/presentation\/d\/([\w-]+)\/export\/pptx/))) { list.push(`GET deck export ${m[1]}`); return decks[m[1]] ? new Response(decks[m[1]], { status: 200 }) : new Response('', { status: 404 }); }
    if (/^https:\/\/script\.google/.test(url)) { list.push('GET comments api'); return new Response(JSON.stringify({ slides: [] }), { status: 200 }); }
    if (url.includes('/questions-update-clone-convert-tool/api/')) {
      const J = url.replace(/^.*\/questions-update-clone-convert-tool\/api/, ''); list.push(`${method} JET${J}`);
      if (J === '/auth/me') return Response.json({ user: { email: 'tester@nagwa.com', name: 'Tester' } });
      if ((m = J.match(/^\/section\/(\d{12})$/))) return Response.json({ section_id: m[1], ...section2(m[1]), subject_id: '817120207197', subject_name: 'English', subject_language_iso_code: 'en', grade_id: '923158968214', grade_url_text: '4', country_iso_code: 'eg', country_localization_key: 'Egypt', language_name: 'English', term_code: 't1' });
      return new Response('{}', { status: 404 });
    }
    if (/^https:\/\/docs\.google\.com\/spreadsheets/.test(url)) { list.push(`${method} ${url.split('?')[0]}`); return new Response('{}', { status: 404 }); }
    let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
    const strip = b => b && typeof b === 'object' ? JSON.stringify(b, (k, v) => (k === 'session' || k === 'tex' || k === 'widgetCanvas' || k === 'metadata') ? '…' : v) : '';
    list.push(norm2(`${method} ${url.replace(/^https:\/\/(beta-)?content-tools\.nagwa\.com/, '')} ${strip(body)}`).trim());
    const r = route2(method, url, body);
    if (Array.isArray(r)) return new Response(JSON.stringify({ error: r[1] || 'not found' }), { status: r[0], headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json' } });
  };
}
// a fake Questions Authoring Tool page for the Dry run's Preview (as test-run.js: editor, section, Preview chips)
class FakeDataTransfer { constructor() { this.d = {}; } setData(k, v) { this.d[k] = v; } getData(k) { return this.d[k] || ''; } }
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
  d.getElementById('fetchSectionBtn').onclick = () => { d.getElementById('sectionMetadataDisplay').textContent = `Subject English Section ${d.getElementById('mainSectionIdInput').value}`; };
  const blocks = () => ed.textContent.split('\n---\n').filter(b => b.trim());
  d.getElementById('smart-analyze-btn').onclick = () => { const n = blocks().length; d.getElementById('cards').innerHTML = '<div class="question-card-head"></div>'.repeat(n); d.getElementById('chips').innerHTML = `<span class="preview-summary-chip">${n} question</span><span class="preview-summary-chip">0 with errors</span>`; };
}
// the web APIs, timers and hooks test-run.js gives its page; fast: every timer fires at once and the page's clock jumps ahead
function patchWin(win, list, decks, { fast = false, onDeckFrame = null } = {}) {
  win.fetch = fetch2(list, decks);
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
    if (n && n.tagName === 'IFRAME' && /questions-authoring-tool/.test(n.src || '')) { list.push('OPEN Questions tool (iframe)'); fakeQat(n); realSetTimeout(() => n.onload && n.onload(), 10); }
    if (n && n.tagName === 'IFRAME' && onDeckFrame && /^d2m-deck-/.test(n.name || '')) onDeckFrame(n);
    return r;
  };
}
// The fixture decks are not complete MT decks (one section, three questions), so the MMT rules always find issues in them, and
// with this harness MMT can't read the question look-up either ("Could not fetch QMS question metadata": an error line). Both
// would make every row Issues. MMT still runs and makes its calls, but its issue lists are emptied, the same way in every
// window (solo and frames), so the verdicts below come from the engine's own checks and the writer's report. MMT's own
// rules are tested by run-all.sh.
const MMT_LISTS = ['pptxErrors', 'csvErrors', 'metasessionErrors', 'sectionErrors', 'missingQuestionErrors', 'xmlOutputErrors'];
const evalEngine = win => {
  for (const src of ENGINE.slice(0, -1)) win.eval(src);
  if (win.MMTValidate && win.MMTValidate.validateDeck) { const real = win.MMTValidate.validateDeck; win.MMTValidate.validateDeck = async (...a) => { const r = await real(...a); for (const k of MMT_LISTS) if (Array.isArray(r[k])) r[k] = []; return r; }; }
  win.eval(ENGINE[ENGINE.length - 1]);
};
// a Session tool tab: the engine evaluated at top level (before(w) runs first, e.g. to set localStorage keys)
function page(decks, { frames = false, fast = false, before = null, onDeckFrame = null } = {}) {
  const list = [];
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true,
    ...(frames ? { resources: { interceptors: [requestInterceptor(req => new URL(req.url).pathname === FRAME_SRC
      ? new Response(JSON.stringify({ ok: true, user: { email: 'tester@nagwa.com' } }), { status: 200, headers: { 'content-type': 'application/json' } })
      : new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } }))] } } : {}) });
  const w = dom.window;
  if (before) before(w);
  patchWin(w, list, decks, { fast, onDeckFrame });
  evalEngine(w);
  return { w, list, R: w.document.getElementById('d2m-host').shadowRoot };
}
const lineOf = d => ({ kind: (d.className.match(/\b(err|warn|ok|h)\b/) || [])[1] || '', text: d.textContent.replace(/\s+/g, ' ').trim(), box: !!d.querySelector('.d2m-cp') });
const linesIn = R => [...R.querySelectorAll('#d2m-log .d2m-line')].map(lineOf);
const FINISH = 'Dry run finished. Nothing was sent, published or added.';
const reportRows = win => (win.__d2mReport || []).map(r => `${r.slide}: ${r.what} → ${r.fix}`);
const reportIs = rows => !EXPECT_R.some(re => !rows.some(r => re.test(r))) && !rows.some(r => !EXPECT_R.some(re => re.test(r)));
const waitUntil = async (cond, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (cond()) return true; await pause(10); } return !!cond(); };
async function soloDry(pg, url) {
  pg.R.getElementById('d2m-url').value = url;
  pg.R.getElementById('d2m-dryrun').click();
  await waitUntil(() => pg.R.getElementById('d2m-stop').disabled, 60000);
  return linesIn(pg.R);
}

async function checkAll() {
  console.log('--- Check all (plan 02-03) ---');
  const deckA = fs.readFileSync(path.join(__dirname, 'fixtures', 'deck.pptx'));
  const swap = async (bytes, edit) => { const z = await JSZip.loadAsync(bytes); for (const n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) z.file(n, edit(await z.file(n).async('string'))); return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }); };
  const deckR = await swap(fs.readFileSync(path.join(__dirname, 'fixtures', 'deck-report.pptx')), t => t.split(P2.SID_A).join(P2.SID_R));
  const deckC = await swap(deckA, t => t.replace(/<a:t>metasession_id: \d{12}<\/a:t>/, '<a:t></a:t>'));
  const ID_R = 'deckRRRRRRRRRRRRRRRRRRRRRR';
  const DECKS2 = { [ID.A]: deckA, [ID_R]: deckR, [ID.C]: deckC };
  const LA = L.A, LR = link(ID_R), LC = L.C;

  /* ---------- top level, no frame: today's behaviour (and the solo Dry runs the frames are compared with) ---------- */
  const solo = page(DECKS2, { fast: true, before: w => w.localStorage.setItem('d2m-last-url', 'X-solo') });
  ok(solo.R.getElementById('d2m-url').value === 'X-solo', 'top level: #d2m-url is pre-filled from d2m-last-url (as today)', solo.R.getElementById('d2m-url').value);
  ok(!solo.R.getElementById('d2m-frame-css') && solo.R.getElementById('d2m-batch').hidden === false, 'top level: no style hides the live buttons and Batch… is shown');
  const soloA = await soloDry(solo, LA);
  ok(solo.w.localStorage.getItem('d2m-last-url') === LA, 'top level: a Dry run writes d2m-last-url (as today)', solo.w.localStorage.getItem('d2m-last-url'));
  { const u = solo.R.getElementById('d2m-url'); u.value = 'Z-typed'; u.dispatchEvent(new solo.w.Event('change'));
    ok(solo.w.localStorage.getItem('d2m-last-url') === 'Z-typed', 'CR-02 counterpart, top level: typing in the deck box (change event) writes d2m-last-url (as today)', solo.w.localStorage.getItem('d2m-last-url'));
    u.value = LA; }
  ok(soloA.some(l => l.text === FINISH) && !soloA.some(l => l.kind === 'err') && !reportRows(solo.w).length, 'harness: the solo Dry run of deck A finishes, no error line, no report row', soloA.filter(l => l.kind === 'err').map(l => l.text));
  const soloR = page(DECKS2, { fast: true });
  const soloRl = await soloDry(soloR, LR);
  ok(soloRl.some(l => l.text === FINISH) && reportIs(reportRows(soloR.w)), 'harness: the solo Dry run of the deck-report copy finishes with exactly run-all.sh\'s report rows', reportRows(soloR.w));
  const acTop = page(DECKS2, { fast: true, before: w => w.localStorage.setItem('d2m-after-clear', JSON.stringify({ sid: P2.SID_A, deck: LA, at: Date.now() })) });
  ok(await waitUntil(() => acTop.w.localStorage.getItem('d2m-after-clear') === null, 3000), 'top level: d2m-after-clear is consumed when the panel opens (as today)');

  /* ---------- the batch page in a tab whose frames load FRAME_SRC ---------- */
  const frameCalls = {};
  const onDeckFrame = f => f.addEventListener('load', () => {
    const fw = f.contentWindow; if (!fw || fw.__d2mTestReady) return; fw.__d2mTestReady = true;
    fw.name = f.name;  // jsdom doesn't copy the iframe's name into the frame's window.name; Chrome does
    patchWin(fw, (frameCalls[f.name] = []), DECKS2, { fast: true });
    evalEngine(fw);
  });
  const top = page(DECKS2, { frames: true, onDeckFrame });
  const w = top.w, R = top.R, q = s => R.querySelector(s), qa = s => [...R.querySelectorAll(s)];
  const injectsNoBridge = []; { const realPM = w.postMessage.bind(w); w.postMessage = (d, o) => { if (d && d.__d2m === 'frame-inject') injectsNoBridge.push(d.name); return realPM(d, o); }; }
  // keys shared with the frames, set after this tab's own engine has started (it reads them at start)
  w.localStorage.setItem('d2m-last-url', 'X');
  const AC = JSON.stringify({ sid: P2.SID_A, deck: LA, at: Date.now() });
  w.localStorage.setItem('d2m-after-clear', AC);
  const topLog = R.getElementById('d2m-log').innerHTML, topD2m = w.__d2m;
  R.getElementById('d2m-batch').click();
  const box = q('#bt-links'); box.value = [LA, LR, LC].join('\n'); box.dispatchEvent(new w.Event('paste', { bubbles: true }));
  await pause(40); await waitUntil(() => q('#bt-read') && !q('#bt-read').disabled && qa('#bt-table [data-k]').length === 3, 20000);
  const sel = () => (w.__d2mBatch && w.__d2mBatch.selection ? w.__d2mBatch.selection() : []);
  ok(sel().map(e => e.buildable).join() === 'true,true,false', 'Check all set-up: rows A and R buildable, row C (no session ID) flagged', sel().map(e => e.buildable));
  const chk = () => q('#bt-check');
  if (!chk()) { ok(false, 'the batch page has a “Check all” button (#bt-check); the Check all cases are skipped'); return; }
  ok(/Check all/.test(chk().textContent) && !chk().disabled, 'the batch page has an enabled “Check all” button', chk().textContent);
  const status = k => { const s = q(`#bt-table [data-k="${k}"] .bt-status`); return s ? s.textContent.trim() : ''; };
  const issues = k => qa(`#bt-table [data-k="${k}"] .bt-issue`).map(x => x.textContent.trim());
  const frames = () => [...w.document.querySelectorAll('iframe')].filter(f => /^d2m-deck-/.test(f.name));
  const frameRoot = f => { const h = f.contentDocument && f.contentDocument.getElementById('d2m-host'); return h ? h.shadowRoot : null; };
  const running = () => frames().filter(f => { const r = frameRoot(f), s = r && r.getElementById('d2m-stop'); return s && !s.disabled; }).length;
  const done = k => /^(Ready|Issues)/.test(status(k));
  const exportsOf = id => top.list.filter(c => c === `GET deck export ${id}`).length;

  chk().click();
  let most = 0; const t0 = Date.now();
  while (Date.now() - t0 < 120000) { most = Math.max(most, running()); if (Date.now() - t0 > 300 && done(1) && done(2) && chk() && !chk().disabled) break; await pause(5); }
  const [f1, f2] = [frames().find(f => f.name === 'd2m-deck-1'), frames().find(f => f.name === 'd2m-deck-2')];
  ok(frames().length === 2 && !!f1 && !!f2, 'Check all: one frame per buildable row, named d2m-deck-1 and d2m-deck-2', frames().map(f => f.name));
  if (!f1 || !f2) return;
  ok([f1, f2].every(f => f.getAttribute('src') === FRAME_SRC && f.contentWindow.location.pathname === FRAME_SRC), `the frames load ${FRAME_SRC} (no Session tool app, gate decision)`, [f1, f2].map(f => f.getAttribute('src')));
  ok([f1, f2].every(f => f.style.left === '-3000px' && parseInt(f.style.width, 10) > 0 && parseInt(f.style.height, 10) > 0 && f.style.display !== 'none'), 'the frames are off-screen with a real size, never display:none', [f1, f2].map(f => f.style.cssText));
  ok(!!w.document.getElementById('d2m-bt-frames') && w.document.getElementById('d2m-bt-frames').parentNode === w.document.body && f1.parentNode.id === 'd2m-bt-frames', 'the frames sit in #d2m-bt-frames on the page body (outside the panel)');
  ok(most >= 2, 'both Dry runs ran at the same time (both frames\' Stop enabled at one moment)', most);
  ok(status(1).startsWith('Ready'), 'row A (deck.pptx): Ready', status(1));
  ok(status(2) === 'Issues', 'row R (the deck-report copy): Issues', status(2));
  const slidesIn = issues(2).flatMap(t => ((t.match(/^Slides? ([\d, ]+):/) || [])[1] || '').split(/,\s*/).filter(Boolean));
  ok(['9', '10', '11'].every(n => slidesIn.includes(n)) && issues(2).every(t => !/…/.test(t)), 'row R: one line per problem in full (v1.38.0: nothing cut), with slides 9, 10 and 11', issues(2));
  ok(reportIs(reportRows(f2.contentWindow)), 'row R: the frame\'s report rows are exactly run-all.sh\'s EXPECT_REPORT rows (no extra row)', reportRows(f2.contentWindow));
  ok(!injectsNoBridge.length, 'no bridge on the page: Check all asks for no frame-inject (the frames get the engine another way)', injectsNoBridge);
  ok(!frames().some(f => f.name === 'd2m-deck-3') && /Not checked/.test(status(3)), 'row C (flagged): no frame, its Check cell says it was not checked', status(3));
  ok(w.localStorage.getItem('d2m-last-url') === 'X', 'd2m-last-url is not touched by the frames', w.localStorage.getItem('d2m-last-url'));
  { const fu = frameRoot(f1).getElementById('d2m-url'), fw = f1.contentWindow; fu.value = 'Y-typed'; fu.dispatchEvent(new fw.Event('change'));
    ok(w.localStorage.getItem('d2m-last-url') === 'X' && fw.localStorage.getItem('d2m-last-url') === 'X', 'CR-02: typing in a frame\'s deck box (change event) does not write d2m-last-url (D-21)', [w.localStorage.getItem('d2m-last-url'), fw.localStorage.getItem('d2m-last-url')]);
    fu.value = LA; }
  ok(frameRoot(f1).getElementById('d2m-url').value === LA && frameRoot(f2).getElementById('d2m-url').value === LR, 'each frame\'s deck box holds its own deck link');
  ok(w.localStorage.getItem('d2m-after-clear') === AC, 'd2m-after-clear is not consumed by the frames', w.localStorage.getItem('d2m-after-clear'));
  for (const [f, n] of [[f1, 1], [f2, 2]]) {
    const fr = frameRoot(f), css = fr.getElementById('d2m-frame-css'), t = css ? css.textContent : '';
    ok(fr.getElementById('d2m-batch').hidden === true, `frame ${n}: Batch… is hidden`);
    ok(!!css && ['#d2m-build', '#d2m-continue', '#d2m-clear', '#d2m-review'].every(id => t.includes(id)) && /display:\s*none/.test(t), `frame ${n}: a style hides Build, Continue…, Clear draft… and Check & edit slides…`, t);
    ok(['d2m-build', 'd2m-continue', 'd2m-clear', 'd2m-review', 'd2m-dryrun', 'd2m-stop'].every(id => fr.getElementById(id)), `frame ${n}: those buttons are still in the DOM`);
  }
  ok(R.getElementById('d2m-log').innerHTML === topLog && w.__d2m === topD2m, 'Check all leaves this tab\'s own log and window.__d2m untouched');
  ok(!top.list.some(c => /^POST /.test(c)), 'the batch page itself sends no POST (the frames\' calls are their own)', top.list.filter(c => /^POST /.test(c)));
  // REL-02: frame 1's Dry run made the same calls as the solo top-level Dry run of the same deck
  const split = l => ({ inOrder: l.filter(c => !/^GET /.test(c)), gets: l.filter(c => /^GET /.test(c)).sort() });
  const fa = split(frameCalls['d2m-deck-1'] || []), sa = split(solo.list);
  ok((frameCalls['d2m-deck-1'] || []).length > 0 && JSON.stringify(fa) === JSON.stringify(sa), 'frame-vs-solo: frame 1\'s Dry run makes the same calls as a solo Dry run of deck A (POSTs in order, GETs as a multiset)',
    { frameOnly: [...fa.inOrder, ...fa.gets].filter(c => ![...sa.inOrder, ...sa.gets].includes(c)), soloOnly: [...sa.inOrder, ...sa.gets].filter(c => ![...fa.inOrder, ...fa.gets].includes(c)), n: [fa.inOrder.length + fa.gets.length, sa.inOrder.length + sa.gets.length] });

  /* ---------- build anyway, selection() (D-07, D-16) ---------- */
  const tick = () => q('#bt-table [data-k="2"] input.bt-anyway');
  ok(!!tick() && tick().checked === false && !q('#bt-table [data-k="1"] input.bt-anyway') && !q('#bt-table [data-k="3"] input.bt-anyway'), '[T3] the Issues row has an unticked “build anyway” tick; the Ready and flagged rows have none');
  if (tick()) { tick().checked = true; tick().dispatchEvent(new w.Event('change', { bubbles: true })); }
  const s2 = sel().find(e => e.sid === P2.SID_R) || {}, s1 = sel().find(e => e.sid === P2.SID_A) || {};
  ok(s2.anyway === true && s1.anyway === false, '[T3] ticking “build anyway” shows in selection() (anyway true)', [s1.anyway, s2.anyway]);
  ok(s2.status === 'Issues' && Array.isArray(s2.issues) && s2.issues.length > 0 && String(s1.status).startsWith('Ready'), '[T3] selection() carries each row\'s status and issue lines', [s1.status, s2.status, s2.issues]);

  /* ---------- Re-check one row (D-09) ---------- */
  const f2log = frameRoot(f2).getElementById('d2m-log').innerHTML, n1 = (frameCalls['d2m-deck-1'] || []).length, exA = exportsOf(ID.A);
  const re1 = q('#bt-table [data-k="1"] .bt-recheck');
  ok(!!re1 && !re1.disabled, 'row A has an enabled Re-check');
  if (re1) {
    re1.click();
    await waitUntil(() => !done(1), 2000);
    await waitUntil(() => done(1) && chk() && !chk().disabled, 60000);
    ok(exportsOf(ID.A) === exA + 1, 'Re-check re-reads that deck (one more download of deck A)', exportsOf(ID.A) - exA);
    ok((frameCalls['d2m-deck-1'] || []).length > n1 && status(1).startsWith('Ready'), 'Re-check Dry-runs that deck again in frame 1 and it ends Ready', status(1));
    ok(frameRoot(f2).getElementById('d2m-log').innerHTML === f2log && frames().length === 2 && frames()[0] === f1, 'Re-check runs only that deck (frame 2 untouched, no new frame)');
  }

  // v1.38.0: the picked deck's pane shows everything (it was a separate Check details view)
  const card = k => q(`#bt-list [data-pick="${k}"]`), pane = k => q(`#bt-table section[data-k="${k}"]`);
  ok(card(1) && card(2) && !pane(1).hidden && pane(2).hidden && card(1).hasAttribute('aria-current'), 'the first deck is picked, the others\' panes are hidden');
  ok((/(\d+) issues?/.exec(card(2).querySelector('.bt-cs').textContent) || [])[1] === String(pane(2).querySelectorAll('.bt-issue').length), 'the list counts the same issues as the pane', [card(2).textContent, pane(2).querySelectorAll('.bt-issue').length]);
  card(2).click();
  ok(pane(1).hidden && !pane(2).hidden && card(2).hasAttribute('aria-current'), 'a click on a deck shows its pane');
  ok(pane(2).textContent.includes('Unknown tag @GUILDELINES') && pane(2).textContent.includes('Did you mean @GUIDELINES') && issues(2).every(t => /^(Slide \d+|Whole deck):/.test(t)), 'the pane has every issue in full, with its slide and what to do', issues(2));
  ok(!pane(2).querySelector('[data-fold="passed"]')?.open, 'passing checks start folded');
  const logBox = pane(2).querySelector('[data-fold="log"]');
  logBox.open = true; await pause(30);
  ok(pane(2).querySelector('.bt-log').textContent.includes('Dry run finished.'), 'the full log is in the pane');
  const evil = pane(2).querySelector('.bt-log script, .bt-issue script'); ok(!evil, 'log and issues are text, never markup');
  /* ---------- Show / Hide (D-02) ---------- */
  const show = k => q(`#bt-table [data-k="${k}"] .bt-show`);
  ok(!!show(2) && show(2).textContent.trim() === 'Show', '[T3] row R has a Show link', show(2) && show(2).textContent);
  if (show(2)) {
    show(2).click();
    ok(f2.style.left !== '-3000px' && f2.style.display !== 'none' && show(2).textContent.trim() === 'Hide' && frames()[1] === f2 && f2.isConnected, '[T3] Show puts row R\'s own frame on screen (same frame element) and the link reads Hide', [f2.style.cssText, show(2).textContent]);
    f2.contentDocument.getElementById('d2m-frame-back').click();
    ok(f2.style.left === '-3000px' && show(2).textContent.trim() === 'Show' && f2.style.display !== 'none', '[T3] Hide puts it back off-screen (never display:none)', f2.style.cssText);
  }

  /* ---------- Back to single deck, then Batch… again: the frames and the verdicts are kept ---------- */
  if (q('#bt-back')) q('#bt-back').click();
  R.getElementById('d2m-batch').click();
  ok(status(1).startsWith('Ready') && status(2) === 'Issues' && issues(2).length > 0, '[T3] reopen: the table still shows the verdicts', [status(1), status(2)]);
  const re1b = q('#bt-table [data-k="1"] .bt-recheck'), n1b = (frameCalls['d2m-deck-1'] || []).length;
  if (re1b) { re1b.click(); await waitUntil(() => !done(1), 2000); await waitUntil(() => done(1) && chk() && !chk().disabled, 60000); }
  ok(!!re1b && (frameCalls['d2m-deck-1'] || []).length > n1b && status(1).startsWith('Ready') && frames().filter(f => f.name === 'd2m-deck-1').length === 1 && frames()[0] === f1 && f1.isConnected,
    '[T3] reopen: Re-check works on the same frame element (no new d2m-deck-1)', [frames().map(f => f.name), status(1)]);
  if (show(2)) show(2).click();
  ok(!!show(2) && f2.style.left !== '-3000px' && show(2).textContent.trim() === 'Hide', '[T3] reopen: Show still reveals row R\'s frame', f2.style.cssText);
  if (show(2)) show(2).click();

  /* ---------- WR-01: Read decks again drops the old frames, so a later Check all makes one frame per name ---------- */
  if (show(2)) show(2).click();  // a frame on screen when Read decks again is pressed
  const shownBefore = f2.style.left !== '-3000px';
  q('#bt-read').click();
  await pause(40); await waitUntil(() => q('#bt-read') && !q('#bt-read').disabled && qa('#bt-table [data-k]').length === 3, 20000);
  ok(shownBefore && frames().length === 0 && !f2.isConnected, 'WR-01: Read decks again on the same list removes the old frames (the one on screen too)', { shownBefore, frames: frames().map(f => f.name), f2: f2.isConnected });
  chk().click();
  { const t1 = Date.now(); while (Date.now() - t1 < 120000) { if (Date.now() - t1 > 300 && done(1) && done(2) && chk() && !chk().disabled) break; await pause(5); } }
  const names = frames().map(f => f.name);
  ok(names.length === 2 && names.filter(n => n === 'd2m-deck-1').length === 1 && names.filter(n => n === 'd2m-deck-2').length === 1 && status(1).startsWith('Ready') && status(2) === 'Issues',
    'WR-01: read, Check all, Read decks again, Check all → exactly one d2m-deck-1 and one d2m-deck-2', { names, s: [status(1), status(2)] });
  if (q('#bt-back')) q('#bt-back').click();
}

/* =====================================================================================================================
   Plan 02-04: how the engine gets into the deck frames. With the extension (the page has its bridge, no d2mHost), the batch page
   asks the background once per new frame (frame-inject, by the frame's name); with Tampermonkey (d2mHost 'userscript') or no
   bridge, it asks nothing: the loader starts the engine in each deck frame by itself.
   ===================================================================================================================== */
// A fake bridge in the top frame (bridge.js + background.js's part): answers deck downloads from the fixture decks, and
// frame-inject by putting the engine into the named frame (as executeScript with frameIds would), or with a refusal.
function fakeBridge(w, decks, { inject = null, refuse = null, graphics = null } = {}) {
  const asked = [];
  const answer = (type, id, res) => realSetTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data: { __d2m: type + '-result', id, ...res }, origin: w.location.origin, source: w })), 5);
  w.postMessage = d => {
    if (!d || !d.__d2m || /-result$/.test(d.__d2m)) return;
    asked.push(d.__d2m === 'frame-inject' ? `frame-inject ${d.name}` : d.__d2m);
    if (d.__d2m === 'graphics-fetch' && graphics) return graphics(d.tag).then(r => answer(d.__d2m,d.id,r));
    if (d.__d2m === 'deck-fetch') { const m = /\/d\/([\w-]+)\/export/.exec(d.url || ''), b = m && decks[m[1]]; return answer('deck-fetch', d.id, b ? { ok: true, bytes: Uint8Array.from(b).buffer, fileName: '' } : { ok: false, status: 404 }); }
    if (d.__d2m === 'frame-inject' && inject) {
      if (refuse) return answer('frame-inject', d.id, refuse);
      const f = [...w.document.querySelectorAll('iframe')].find(x => x.name === d.name);
      if (!f) return answer('frame-inject', d.id, { ok: false, error: 'frame not found' });
      inject(f); return answer('frame-inject', d.id, { ok: true, frameIds: [7] });
    }
    if (d.__d2m !== 'frame-inject') answer(d.__d2m, d.id, { ok: false, error: 'not in this test' });
  };
  return asked;
}
async function delivery() {
  console.log('--- engine delivery into the deck frames (plan 02-04) ---');
  const deckA = fs.readFileSync(path.join(__dirname, 'fixtures', 'deck.pptx'));
  const swap = async (bytes, edit) => { const z = await JSZip.loadAsync(bytes); for (const n of Object.keys(z.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) z.file(n, edit(await z.file(n).async('string'))); return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }); };
  const deckR = await swap(fs.readFileSync(path.join(__dirname, 'fixtures', 'deck-report.pptx')), t => t.split(P2.SID_A).join(P2.SID_R));
  const deckC = await swap(deckA, t => t.replace(/<a:t>metasession_id: \d{12}<\/a:t>/, '<a:t></a:t>'));
  const ID_R = 'deckRRRRRRRRRRRRRRRRRRRRRR', DECKS2 = { [ID.A]: deckA, [ID_R]: deckR, [ID.C]: deckC };
  const evalIn = f => { const fw = f.contentWindow; if (!fw || fw.__d2mTestReady) return; fw.__d2mTestReady = true; fw.name = f.name; patchWin(fw, [], DECKS2, { fast: true }); evalEngine(fw); };
  const open = async (pg, links) => {
    const R = pg.R, q = s => R.querySelector(s);
    R.getElementById('d2m-batch').click();
    const box = q('#bt-links'); box.value = links.join('\n'); box.dispatchEvent(new pg.w.Event('paste', { bubbles: true }));
    await pause(40); await waitUntil(() => q('#bt-read') && !q('#bt-read').disabled && R.querySelectorAll('#bt-table [data-k]').length === links.length, 20000);
    const status = k => { const s = q(`#bt-table [data-k="${k}"] .bt-status`); return s ? s.textContent.trim() : ''; };
    const issues = k => [...R.querySelectorAll(`#bt-table [data-k="${k}"] .bt-issue`)].map(x => x.textContent.trim());
    const idle = () => q('#bt-check') && !q('#bt-check').disabled;
    const checkAllNow = async ks => { q('#bt-check').click(); await pause(300); await waitUntil(() => ks.every(k => /^(Ready|Issues)/.test(status(k))) && idle(), 120000); };
    const frames = () => [...pg.w.document.querySelectorAll('iframe')].filter(f => /^d2m-deck-/.test(f.name));
    return { q, status, issues, idle, checkAllNow, frames };
  };

  // the extension: the page has bridge.js (d2mBridge), no d2mHost
  { const pg = page(DECKS2, { frames: true, before: w => { w.document.documentElement.dataset.d2mBridge = '1'; } });
    const asked = fakeBridge(pg.w, DECKS2, { inject: evalIn });
    const b = await open(pg, [L.A, link('deckRRRRRRRRRRRRRRRRRRRRRR')]);
    await b.checkAllNow([1, 2]);
    const inj = asked.filter(x => /^frame-inject/.test(x));
    ok(JSON.stringify(inj) === JSON.stringify(['frame-inject d2m-deck-1', 'frame-inject d2m-deck-2']), 'extension: Check all asks the bridge for frame-inject once per new frame, by its name d2m-deck-<k>', inj);
    ok(b.frames().length === 2 && b.frames().every(f => f.getAttribute('src') === FRAME_SRC), `extension: the frames load ${FRAME_SRC}`, b.frames().map(f => f.getAttribute('src')));
    ok(b.status(1).startsWith('Ready') && b.status(2) === 'Issues' && !b.issues(2).some(t => /did not start/.test(t)), 'extension: the engine put in by frame-inject runs each deck\'s Dry run (row A Ready, row R Issues)', [b.status(1), b.status(2), b.issues(2)]);
    const re = b.q('#bt-table [data-k="1"] .bt-recheck');
    if (re) { re.click(); await waitUntil(() => !/^(Ready|Issues)/.test(b.status(1)), 2000); await waitUntil(() => /^(Ready|Issues)/.test(b.status(1)) && b.idle(), 60000); }
    const inj2 = asked.filter(x => /^frame-inject/.test(x));
    ok(!!re && inj2.length === 2 && b.status(1).startsWith('Ready'), 'extension: Re-check uses the frame it has, no second frame-inject', [inj2, b.status(1)]);
    if (b.q('#bt-back')) b.q('#bt-back').click(); }

  // the extension, refused: the row says the tool did not start in its frame, with the answer's reason
  { const pg = page(DECKS2, { frames: true, before: w => { w.document.documentElement.dataset.d2mBridge = '1'; } });
    const asked = fakeBridge(pg.w, DECKS2, { inject: evalIn, refuse: { ok: false, error: 'frame not found' } });
    const b = await open(pg, [L.A, L.C]);
    // waitEngine allows the engine 60 s to start: jump the page's clock once the refusal is in, so the test does not wait
    const realNow = pg.w.Date.now.bind(pg.w.Date);
    realSetTimeout(function jump() { if (asked.some(x => /^frame-inject/.test(x))) realSetTimeout(() => { pg.w.Date.now = () => realNow() + 61000; }, 300); else realSetTimeout(jump, 20); }, 20);
    await b.checkAllNow([1]);
    ok(b.status(1) === 'Issues' && b.issues(1).some(t => /the tool did not start in its frame/.test(t) && /frame not found/.test(t)), 'extension: a refused frame-inject → Issues "the tool did not start in its frame (frame not found)"', b.issues(1));
    if (b.q('#bt-back')) b.q('#bt-back').click(); }

  // Tampermonkey: the page says d2mHost 'userscript'; the loader in each deck frame starts the engine by itself (played here)
  { const pg = page(DECKS2, { frames: true, onDeckFrame: f => f.addEventListener('load', () => evalIn(f)), before: w => { const r = w.document.documentElement.dataset; r.d2mHost = 'userscript'; r.d2mBridge = '1'; } });
    const asked = fakeBridge(pg.w, DECKS2, { inject: evalIn });
    const b = await open(pg, [L.A, L.C]);
    await b.checkAllNow([1]);
    ok(!asked.some(x => /^frame-inject/.test(x)) && b.status(1).startsWith('Ready'), 'Tampermonkey: Check all asks for no frame-inject; the deck frame\'s own loader started the engine (row A Ready)', [asked, b.status(1)]);
    if (b.q('#bt-back')) b.q('#bt-back').click(); }
}
