// node test-question-fix.js ../extension — v1.41.0 (Mohamed): a question fixed in the session is saved and sent with the Session
// tool's own calls, published in QMS, and only then brought into the session. The simulated tool behaves as seen live on
// 2026-12-23 (question 412107193280): the job is “completed” while it is still unpublished, the package changes only after
// Publish and a while, the section refresh copies the type from the package and drops the section's worksheet ID.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
const src = fs.readFileSync(path.join(extDir, 'engine.js'), 'utf8');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const grab = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) { console.log('FAIL not in engine.js: ' + a); process.exit(1); } return src.slice(i, j); };
const block = grab('  /* ---------- 4c. fixes of published questions', '  /* ---------- 5. validations from the MMT tool');
const typeFix = grab('  function partTypeFixes(s)', '  // The server sometimes times out');
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/questions.json'), 'utf8')), copy = x => JSON.parse(JSON.stringify(x));
const SID = '715147432592', S1 = '936161594786', S2 = '428128406481', M = FIX.mcq.id, R = FIX.reading.id, OTHER = '111111111111';

function world(o = {}) {
  const w = new JSDOM('<!DOCTYPE html><body></body>', { url: 'https://content-tools.nagwa.com/', runScripts: 'outside-only' }).window;
  w.eval(fs.readFileSync(path.join(extDir, 'question-parts.js'), 'utf8'));
  const x = { calls: [], logs: [], live: { [M]: copy(FIX.mcq.content), [R]: copy(FIX.reading.content), [OTHER]: copy(FIX.string.content) }, qms: {}, pending: {}, jobs: {}, after: {}, w };
  x.qms = copy(x.live);
  const parts = c => c.parts.map((p, i) => ({ partNumber: i + 1, questionType: p.type, numberOfParts: c.parts.length }));
  const refs = (id, sec, role) => FIX.reading.id === id
    ? x.live[id].parts.map((p, i) => ({ questionId: `${id}.0${i + 1}`, role, sourceSectionId: sec, questionType: p.type, partNumber: i + 1, parts: parts(x.live[id]) }))
    : [{ questionId: id, role, sourceSectionId: sec, questionType: x.live[id].parts[0].type }];
  const all = [...refs(M, S2, 'practice'), ...refs(M, S2, 'example'), ...refs(R, S1, 'example'), ...refs(OTHER, S1, 'practice')];
  const sec = (id, ws) => ({ sectionId: id, sectionType: 'regular', worksheet: { worksheetId: ws } });
  x.draft = { sessionId: SID, revision: 33, items: [{ kind: 'slide', slideId: '178160219541', sectionId: S1 }, ...all.map(r => ({ kind: 'question', questionId: r.questionId, role: r.role, sectionId: r.sourceSectionId }))],
    sections: [sec(S1, '514106131626'), sec(S2, '192105313956')], questionRefs: Object.fromEntries(all.map(r => [`${r.questionId}:${r.role}:${r.sourceSectionId}`, r])) };
  x.draft.meta = { sections: copy(x.draft.sections) };
  x.checkCopy = copy(x.live);  // what the readiness check compares with, renewed by a refresh only
  const err = (status, error, code) => Object.assign(new Error(error), { status, payload: { error, code } });
  const U = `/new-session/${SID}/question-updates`;
  const api = async (p, body, base, limit, method = body === undefined ? 'GET' : 'POST') => {
    x.calls.push([method, p, body && copy(body)]); let m;
    if (p.startsWith('/new-session?')) return { session: copy(x.draft) };
    if (p === '/new-session/save' && x.saveFails > 0) { x.saveFails--; throw err(504, 'timeout'); }
    if (p === '/new-session/save') { x.draft = { ...copy(body.session), revision: x.draft.revision + 1 }; return { ok: true }; }
    if (p === U) return { pending: Object.keys(x.pending).map(q => ({ questionId: q, sending: false })), jobs: copy(x.listed || []) };
    if (p === U + '/send' && x.noAnswer) throw err(504, 'no answer');
    if (p === U + '/send') {
      if (!body.questionIds || !body.questionIds.length) throw new Error('an empty list sends everybody\'s edits');
      const jobId = 'JOB' + (Object.keys(x.jobs).length + 1); x.jobs[jobId] = { ids: body.questionIds, polls: 0, content: Object.fromEntries(body.questionIds.map(q => [q, copy(x.pending[q])])) };
      return { jobs: [{ jobId, questions: body.questionIds.map(q => ({ questionId: q, status: 'sending', error: null })) }], failed: [] };
    }
    if ((m = /jobs\/(\w+)\/poll$/.exec(p))) {
      const j = x.jobs[m[1]]; if (++j.polls < 2) return { state: 'processing', questions: [] };
      if (o.refuse) return { state: 'failed', questions: j.ids.map(q => ({ questionId: q, status: 'failed', error: o.refuse })) };
      for (const q of j.ids) { x.qms[q] = copy(j.content[q]); delete x.pending[q]; }
      return { state: 'completed', questions: j.ids.map(q => ({ questionId: q, status: 'completed', error: null })) };
    }
    if ((m = new RegExp(U + '/(\\d{12})$').exec(p))) {
      const q = m[1], sha = 'sha-' + JSON.stringify(x.qms[q]).length;
      if (method === 'GET') return { questionId: q, content: copy(x.pending[q] || x.qms[q]), originalContent: copy(x.qms[q]), baseSha: sha, hasPending: !!x.pending[q], stale: false, assets: [], context: {} };
      if (method === 'DELETE') { delete x.pending[q]; return { ok: true }; }
      if (body.baseSha !== sha) throw err(409, 'the question changed in QMS', 'QUESTION_CHANGED_IN_QMS');
      if (JSON.stringify(body.content) === JSON.stringify(x.qms[q])) { delete x.pending[q]; return { ok: true, hasPending: false }; }
      x.pending[q] = copy(body.content); return { ok: true, hasPending: true };
    }
    if (p === '/new-session/sections/refresh-from-qms') {
      if (body.expectedRevision !== x.draft.revision) throw err(409, 'revision');
      for (const r of Object.values(x.draft.questionRefs)) if (r.sourceSectionId === body.sectionId) { const c = x.live[r.questionId.slice(0, 12)]; r.questionType = c.parts[(r.partNumber || 1) - 1].type; if (r.parts) r.parts = parts(c); x.checkCopy[r.questionId.slice(0, 12)] = copy(c); }
      if (!o.keepsWorksheet) for (const l of [x.draft.sections, x.draft.meta.sections]) delete l.find(s => s.sectionId === body.sectionId).worksheet;
      if (o.reorders) x.draft.items.push(x.draft.items.shift());
      x.draft.revision += 3; return { ok: true };
    }
    if (p.startsWith('/new-session/export-readiness')) {
      const bad = Object.values(x.draft.questionRefs).filter(r => o.stuck === r.questionId || x.checkCopy[r.questionId.slice(0, 12)].parts[(r.partNumber || 1) - 1].type !== r.questionType);
      if (bad.length) throw Object.assign(new Error('no'), { status: 400, payload: { blockers: bad.map(r => ({ message: `Question ${r.questionId} (live '${r.questionId}'): type mismatch - XML 'mcq', API 'frq'` })) } });
      return { blockers: [] };
    }
    throw new Error('not simulated: ' + method + ' ' + p);
  };
  // published in QMS: the package follows a few reads later
  x.publish = job => { for (const q of x.jobs[job].ids) x.after[q] = { n: 3, content: x.jobs[job].content[q] }; };
  const jetFetch = async p => { const q = p.slice(-12); if (x.onRead) await x.onRead(q); if (x.unreadable) throw new Error('HTTP 502'); x.calls.push(['GET', 'JET' + p]); const a = x.after[q]; if (a && a.n-- <= 0) { x.live[q] = a.content; delete x.after[q]; } return { arrayBuffer: async () => ({ [`${q}.json`]: JSON.stringify({ question_id: q, content: x.live[q] }) }) }; };
  const JSZip = { loadAsync: async b => ({ files: Object.fromEntries(Object.keys(b).map(n => [n, { dir: false }])), file: n => ({ async: async () => b[n] }) }) };
  w.JSZip = JSZip;
  const make = new Function('window', 'localStorage', 'api', 'jetFetch', 'getSession', 'sleep', 'critical', 'log', 'esc', 'SAT', 'blockerText', 'BUSY', `${typeFix}\n${block}\nreturn { fixes, loadQuestion, saveFix, discardFix, sendFixes, packageContent, waitLive, refreshSection, finishFixes, othersPending, ...(typeof dropFix === 'undefined' ? {} : { dropFix, looked, fixedSince }) };`);
  Object.assign(x, make(w, w.localStorage, api, jetFetch, async () => copy(x.draft), async () => {}, f => f(), t => x.logs.push(t), t => t, '/session-authoring-tool/api', b => b.message, s => [502, 503, 504].includes(s)));
  x.again = () => Object.assign(x, make(w, w.localStorage, api, jetFetch, async () => copy(x.draft), async () => {}, f => f(), t => x.logs.push(t), t => t, '/session-authoring-tool/api', b => b.message, s => [502, 503, 504].includes(s)));
  x.did = (method, re) => x.calls.filter(c => c[0] === method && re.test(c[1]));
  x.edit = async (q, fn) => { const l = await x.loadQuestion(SID, q), c = copy(l.content); fn(c, w.D2M_QUESTION); return x.saveFix(SID, q, c, l.baseSha); };
  return x;
}
const word = c => { c.parts[0].stem = c.parts[0].stem.replace('every day', 'every morning'); };
const toString = (c, Q) => { c.parts[0] = Q.changeType(c.parts[0], 'string', { texts: ['some'] }); };

(async () => {
  let x = world(), r;
  await x.edit(M, word);
  let f = x.fixes(SID)[M];
  ok(f && f.state === 'saved' && /every morning/.test(f.content.parts[0].stem) && /every day/.test(f.before.parts[0].stem), 'a saved edit is remembered with the text before it', f);
  ok(x.did('PUT', /question-updates/).length === 1 && x.did('PUT', /question-updates/)[0][2].baseSha, 'saved with the version it was read from');
  x.pending[OTHER] = copy(FIX.mcq.content);
  r = await x.othersPending(SID); ok(r.join() === OTHER, 'another person\'s waiting edit is named', r);
  r = await x.sendFixes(SID, [M]);
  ok(r.sent.join() === M && !r.failed.length && JSON.stringify(x.did('POST', /send$/).map(c => c[2])) === JSON.stringify([{ questionIds: [M] }]) && x.pending[OTHER], 'only this question is sent, the other person\'s edit is not', r);
  ok(x.fixes(SID)[M].state === 'sent' && x.fixes(SID)[M].jobId === 'JOB1', 'sent, with its job');
  r = await x.finishFixes(SID);
  ok(!r.done.length && r.left[0].qid === M && /not published/i.test(r.left[0].why) && !x.did('POST', /refresh/).length, '“completed” but unpublished is not done, and the session is not refreshed', r);
  x.again(); ok(x.fixes(SID)[M].state === 'sent', 'the page reloaded: still listed');
  x.publish('JOB1');
  r = await x.finishFixes(SID);
  ok(r.done.join() === M && !r.left.length && x.fixes(SID)[M].state === 'done', 'published: done', r);
  ok(x.draft.sections.map(s => s.worksheet && s.worksheet.worksheetId).join() === '514106131626,192105313956' && x.draft.meta.sections.map(s => s.worksheet && s.worksheet.worksheetId).join() === '514106131626,192105313956', 'worksheet IDs kept in both places', x.draft.sections);
  ok(x.did('POST', /refresh/).length === 1 && x.did('POST', /refresh/)[0][2].sectionId === S2 && x.did('POST', /refresh/)[0][2].apply === true, 'one refresh, of the question\'s own section');

  // a type change, in two roles
  x = world(); await x.edit(M, toString); await x.sendFixes(SID, [M]); x.publish('JOB1'); r = await x.finishFixes(SID);
  ok(r.done.join() === M && Object.values(x.draft.questionRefs).filter(q => q.questionId === M).map(q => q.questionType).join() === 'string,string', 'a new type: both of its places in the session have it', r);
  // a part of a reading question
  x = world(); await x.edit(R, (c, Q) => { c.parts[2] = Q.changeType(c.parts[2], 'string', { texts: ['strong'] }); }); await x.sendFixes(SID, [R]); x.publish('JOB1'); r = await x.finishFixes(SID);
  ok(r.done.join() === R && x.did('POST', /send$/)[0][2].questionIds.join() === R && x.draft.questionRefs[`${R}.03:example:${S1}`].questionType === 'string' && x.draft.questionRefs[`${R}.01:example:${S1}`].questionType === 'mcq', 'one part of a reading question: one update, only that part changes', r);

  // the refresh does something else
  x = world({ reorders: true }); await x.edit(M, word); await x.sendFixes(SID, [M]); x.publish('JOB1'); r = await x.finishFixes(SID);
  ok(!r.done.length && /order/i.test(r.left[0].why) && x.fixes(SID)[M].state === 'live', 'a refresh that moves items is not called done', r);
  x = world({ keepsWorksheet: true }); await x.edit(M, word); await x.sendFixes(SID, [M]); x.publish('JOB1'); await x.finishFixes(SID);
  ok(!x.did('POST', /new-session\/save/).length, 'nothing lost: the draft is not saved again');
  x = world({ stuck: M }); await x.edit(M, word); await x.sendFixes(SID, [M]); x.publish('JOB1'); r = await x.finishFixes(SID);
  ok(!r.done.length && /type mismatch/.test(r.left[0].why), 'the readiness check still names it: not done', r);

  // refused, changed meanwhile, undone, edited again
  x = world({ refuse: 'Choices are not valid' }); await x.edit(M, word); r = await x.sendFixes(SID, [M]);
  ok(!r.sent.length && r.failed[0].qid === M && /Choices are not valid/.test(r.failed[0].error) && x.fixes(SID)[M].state === 'saved' && x.pending[M], 'refused by QMS: the reason, and the edit is kept', r);
  x = world(); let l = await x.loadQuestion(SID, M); x.qms[M].parts[0].stem += ' '; let e = await x.saveFix(SID, M, FIX.string.content, l.baseSha).catch(e => e);
  ok(e instanceof Error && e.payload.code === 'QUESTION_CHANGED_IN_QMS' && !x.fixes(SID)[M], 'changed in QMS meanwhile: not saved, not remembered', e);
  x = world(); await x.edit(M, word); await x.discardFix(SID, M); ok(!x.fixes(SID)[M] && !x.pending[M], 'an edit can be dropped');
  x = world(); await x.edit(M, word); await x.edit(M, c => { c.parts[0].stem = FIX.mcq.content.parts[0].stem; }); ok(!x.fixes(SID)[M], 'edited back to the published text: nothing left to send');
  x = world(); await x.edit(M, word); await x.sendFixes(SID, [M]); await x.edit(M, c => { c.parts[0].stem = c.parts[0].stem.replace('every morning', 'each morning'); });
  f = x.fixes(SID)[M]; ok(f.state === 'saved' && (f.oldJobs || []).join() === 'JOB1' && /every day/.test(f.before.parts[0].stem), 'edited again before publishing: the first job is marked as replaced', f);
  await x.sendFixes(SID, [M]); x.publish('JOB1'); r = await x.finishFixes(SID); ok(!r.done.length, 'the replaced job published: that is not the fix', r);
  x.publish('JOB2'); r = await x.finishFixes(SID); ok(r.done.join() === M, 'the second one published: done');
  e = await x.sendFixes(SID, []).catch(e => e); ok(e instanceof Error, 'an empty list is never sent');
  // edited in the Session tool itself
  x = world(); x.fixes(SID, { [M]: { state: 'saved', inTool: true } }); x.pending[M] = copy(FIX.mcq.content); word(x.pending[M]); r = await x.finishFixes(SID);
  ok(!r.done.length && /Session tool/.test(r.left[0].why), 'edited in the Session tool and not sent: not done', r);
  x.qms[M] = x.pending[M]; delete x.pending[M]; r = await x.finishFixes(SID); ok(!r.done.length, 'sent but not published: not done', r);
  x.live[M] = copy(x.qms[M]); r = await x.finishFixes(SID); ok(r.done.join() === M, 'published: done', r);
  // QMS writes the same question a little differently
  x = world(); await x.edit(M, word); await x.sendFixes(SID, [M]); x.live[M] = JSON.parse(JSON.stringify(x.qms[M]).replace(/<span>/g, '<span class=\\"n\\">')); r = await x.finishFixes(SID); ok(r.done.join() === M, 'published with other markup: still the fix', r);
  // review of 2026-12-23. An edit made while the check runs is never called published
  const typed = c => { c.parts[0].stem = c.parts[0].stem.replace('every morning', 'each morning'); };
  x = world(); await x.edit(M, word); await x.sendFixes(SID, [M]); x.live[M] = copy(x.qms[M]);
  x.onRead = async () => { x.onRead = null; await x.edit(M, typed); }; r = await x.finishFixes(SID); f = x.fixes(SID)[M];
  ok(!r.done.length && r.left[0].qid === M && f.state === 'saved' && /each morning/.test(f.content.parts[0].stem) && x.pending[M], 'edited again while QMS is checked: still to send', [r, f.state]);
  x = world(); await x.edit(M, word); await x.sendFixes(SID, [M]); x.live[M] = copy(x.qms[M]); await x.finishFixes(SID); await x.edit(M, typed); await x.sendFixes(SID, [M]); x.live[M] = copy(x.qms[M]); await x.finishFixes(SID);
  x.unreadable = true; r = await x.finishFixes(SID); ok((x.fixes(SID)[M].oldJobs || []).length && r.left.length === 1 && /could not be/.test(r.left[0].why), 'its package can’t be read: said, not taken as published', r);
  // damage by a refresh is said until the person has looked
  const once = { reorders: true }; x = world(once); await x.edit(M, word); await x.sendFixes(SID, [M]); x.publish('JOB1'); await x.finishFixes(SID); once.reorders = false; r = await x.finishFixes(SID);
  ok(!r.done.length && /order/i.test(r.left[0].why), 'moved items: still said the second time', r);
  x.looked(SID, M); const n0 = x.did('POST', /refresh/).length; r = await x.finishFixes(SID); ok(r.done.join() === M && x.did('POST', /refresh/).length === n0, 'the person has looked: done, not refreshed again', r);
  // the worksheet ID put back although the save failed at first
  for (const n of [1, 9]) {
    x = world(); await x.edit(M, word); await x.sendFixes(SID, [M]); x.publish('JOB1'); x.saveFails = n; r = await x.finishFixes(SID); if (n > 1) { ok(!r.done.length, 'the save fails again and again: not done', r); x.saveFails = 0; r = await x.finishFixes(SID); }
    ok(r.done.join() === M && x.draft.sections.map(s => s.worksheet && s.worksheet.worksheetId).join() === '514106131626,192105313956', `the save after the refresh failed ${n} time(s): the worksheet ID is back`, [r, x.draft.sections]);
  }
  // only our own text is sent
  x = world(); await x.edit(M, word); x.pending[M].parts[0].stem += '<p>theirs</p>'; r = await x.sendFixes(SID, [M]);
  ok(!x.did('POST', /send$/).length && r.failed[0].qid === M && x.fixes(SID)[M].state === 'saved', 'someone saved over our edit: not sent as ours', r);
  x = world(); await x.edit(M, word); delete x.pending[M]; x.qms[M].parts[0].stem += '<p>new in QMS</p>'; r = await x.sendFixes(SID, [M]);
  ok(!x.did('POST', /send$/).length && r.failed[0].qid === M && /changed/i.test(r.failed[0].error), 'changed in QMS since: not overwritten without asking', r);
  x = world(); await x.edit(M, word); x.listed = [{ jobId: 'OLD', questions: [{ questionId: M }] }]; x.noAnswer = true; e = await x.sendFixes(SID, [M]).catch(e => e);
  ok(e instanceof Error && x.fixes(SID)[M].state === 'saved', 'Send gets no answer: an older job is not taken for this one', x.fixes(SID)[M]);
  // refused after the window lost the job
  x = world({ refuse: 'Choices are not valid' }); await x.edit(M, word); f = x.fixes(SID)[M]; x.jobs.JOB7 = { ids: [M], polls: 5, content: {} }; x.fixes(SID, { [M]: { ...f, state: 'sent', jobId: 'JOB7' } }); r = await x.finishFixes(SID, 0);
  ok(x.fixes(SID)[M].state === 'saved' && /Choices are not valid/.test(r.left[0].why), 'refused after a reload: the reason, and it can be sent again', r);
  // edited in the Session tool: not before there is an edit
  x = world(); x.fixes(SID, { [M]: { state: 'saved', inTool: true, before: copy(FIX.mcq.content) } }); r = await x.finishFixes(SID); ok(!r.done.length && x.fixes(SID)[M].state !== 'done', 'to be edited in the Session tool, not edited yet: not done', r);
  // is the published text a fix's (then the deck's older update is not asked for again)?
  { const c = FIX.mcq.content, d = FIX.string.content, fs = x.fixedSince || (() => null);
    ok(fs({ state: 'done', content: d }, c) === true && fs({ state: 'saved', content: d, prev: { state: 'done', content: c } }, c) === true, 'a fix, and a fix edited again: not compared with the deck');
    ok(fs(undefined, c) === false && fs({ state: 'saved', content: d, before: c }, c) === false, 'no fix, or one never sent: compared with the deck');
    ok(fs({ state: 'done', inTool: true, content: c }, c) === true && fs({ state: 'saved', inTool: true, before: d }, c) === true && fs({ state: 'saved', inTool: true, before: c }, c) === false, 'edited in the Session tool: once its text is published'); }
  // given up
  x = world(); await x.edit(M, word); await x.sendFixes(SID, [M]); await x.dropFix(SID, M); ok(!x.fixes(SID)[M], 'a sent fix can be dropped');
  x = world(); await x.edit(M, word); await x.dropFix(SID, M); ok(!x.fixes(SID)[M] && !x.pending[M], 'a saved one too, with its edit in the Session tool');
  // the choices come back in another order (as QMS does, seen 2026-12-23), and only a space was changed
  x = world(); await x.edit(M, c => { c.parts[0].stem = c.parts[0].stem.replace('every day', 'every  day'); }); await x.sendFixes(SID, [M]); x.live[M] = copy(x.qms[M]);
  { const p = x.live[M].parts[0]; p.choices.reverse().forEach((c, i) => { c.label = 'ABCDE'[i]; }); p.correct_answer.label = p.choices.find(c => c.is_correct).label; }
  r = await x.finishFixes(SID); ok(r.done.join() === M, 'only a space changed, choices in another order: published', r);
  // storage refused
  x = world(); Object.getPrototypeOf(x.w.localStorage).setItem = () => { throw new Error('quota'); }; e = await x.edit(M, word).catch(e => e);
  ok(e instanceof Error && !x.pending[M], 'the browser cannot remember it: nothing is saved in the tool', e);
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
