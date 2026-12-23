// node test-question-edit.js ../extension — v1.41.0 (Mohamed): the session's questions are listed in Check & edit slides, their
// words typed in place, their type changed to any of our seven, and the fix sent, published and brought into the session from there.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/questions.json'), 'utf8')), copy = x => JSON.parse(JSON.stringify(x)), S = JSON.stringify;
const SID = '715147432592', SEC = '936161594786', M = FIX.mcq.id, R = FIX.reading.id, STR = FIX.string.id, F = '222222222222', OTHER = '333333333333';
const wait = async (f, n = 400) => { for (let i = 0; i < n && !f(); i++) await new Promise(r => setTimeout(r, 5)); return f(); };

async function open(o = {}) {
  const w = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true }).window;
  if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  const x = { w, calls: [], confirms: [], yes: true, opened: [], pending: copy(o.pending || {}), published: false, polls: 0, job: null, stale: !!o.stale };
  w.confirm = t => { x.confirms.push(t); return x.yes; }; w.open = u => { x.opened.push(u); return null; };
  w.document.execCommand = (c, _, v) => { if (c === 'insertText') { const s = w.document.activeElement; x.inserted = v; } return true; };
  const st = w.setTimeout.bind(w); w.setTimeout = (f, ms, ...a) => st(f, ms >= 1000 && ms < 20000 ? 1 : ms, ...a);  // the waits between polls
  Object.assign(w, { Response });
  x.live = { [M]: copy(FIX.mcq.content), [R]: copy(FIX.reading.content), [STR]: copy(FIX.string.content), [F]: { parts: [{ n: 1, type: 'counting', stem: '<p>How many?</p>', correct_answer: { value: 3 } }] } };
  x.qms = copy(x.live);
  const ref = (id, role, n) => [`${id}:${role}:${SEC}`, { questionId: id, role, sourceSectionId: SEC, questionType: x.live[id.slice(0, 12)].parts[(n || 1) - 1].type, ...(n ? { partNumber: n } : {}) }];
  const q = (id, role) => ({ kind: 'question', questionId: id, role, sectionId: SEC });
  const reading = [1, 2, 3, 4].map(n => `${R}.0${n}`);
  x.draft = { sessionId: SID, revision: 5, meta: { grade: '3', sections: [] }, sections: [{ sectionId: SEC }], slideRefs: { A1: { slideTitle: 'Words' }, A2: { slideTitle: 'Rule' } },
    items: [{ kind: 'slide', slideId: 'A1', sectionId: SEC }, q(M, 'example'), ...reading.map(i => q(i, 'example')), { kind: 'slide', slideId: 'A2', sectionId: SEC }, q(STR, 'practice'), q(F, 'practice')],
    questionRefs: Object.fromEntries([ref(M, 'example'), ...reading.map((i, k) => ref(i, 'example', k + 1)), ref(STR, 'practice'), ref(F, 'practice')]) };
  w.fetch = async (url, init = {}) => {
    const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', ''), method = init.method || 'GET', body = init.body ? JSON.parse(init.body) : undefined;
    const J = (b, s = 200) => new Response(S(b), { status: s, headers: { 'content-type': 'application/json' } }); let m;
    x.calls.push([method, P, body]);
    if (P === '/new-session') return J({ session: x.draft });
    if (P === '/new-session/save') { x.draft = { ...body.session, revision: x.draft.revision + 1 }; return J({ ok: true }); }
    if (P === '/new-session/export-readiness') return J({ blockers: [] });
    if (P === '/new-session/sections/refresh-from-qms') { for (const r of Object.values(x.draft.questionRefs)) r.questionType = x.live[r.questionId.slice(0, 12)].parts[(r.partNumber || 1) - 1].type; x.draft.revision++; return J({ ok: true }); }
    if ((m = /questions\/package\/(\d{12})$/.exec(P))) return new Response(new TextEncoder().encode(S({ q: m[1], content: x.live[m[1]] })));
    const U = `/new-session/${SID}/question-updates`;
    if (P === U) return J({ pending: Object.keys(x.pending).map(i => ({ questionId: i, sending: false })), jobs: [] });
    if (P === U + '/send') { x.job = Object.fromEntries(body.questionIds.map(i => [i, copy(x.pending[i])])); return J({ jobs: [{ jobId: 'J1', questions: body.questionIds.map(i => ({ questionId: i, status: 'sending' })) }], failed: [] }); }
    if (P === U + '/jobs/J1/poll') {
      if (o.refuse) return J({ state: 'failed', questions: Object.keys(x.job).map(i => ({ questionId: i, status: 'failed', error: o.refuse })) });
      for (const i in x.job) { x.qms[i] = x.job[i]; delete x.pending[i]; } return J({ state: 'completed', questions: Object.keys(x.job).map(i => ({ questionId: i, status: 'completed', error: null })) });
    }
    if ((m = new RegExp(U + '/(\\d{12})$').exec(P))) {
      const i = m[1], sha = 'v' + S(x.qms[i]).length;
      if (method === 'GET') return J({ content: x.pending[i] || x.qms[i], originalContent: x.qms[i], baseSha: sha, hasPending: !!x.pending[i], stale: x.stale, assets: o.assets || [], context: {} });
      if (method === 'DELETE') { delete x.pending[i]; return J({ ok: true }); }
      if (body.baseSha !== sha) return J({ ok: false, error: 'The question changed in QMS.', code: 'QUESTION_CHANGED_IN_QMS' }, 409);
      if (S(body.content) === S(x.qms[i])) delete x.pending[i]; else x.pending[i] = body.content; return J({ ok: true, hasPending: !!x.pending[i] });
    }
    return J({});
  };
  w.JSZip = { loadAsync: async b => { const j = JSON.parse(new TextDecoder().decode(b)); return { files: { [j.q + '.json']: {} }, file: () => ({ async: async () => S({ question_id: j.q, content: j.content }) }) }; } };
  if (o.tm) {  // the Tampermonkey script: it publishes the job in a QMS tab
    w.document.documentElement.dataset.d2mHost = 'userscript'; w.document.documentElement.dataset.d2mPublish = '1'; x.asked = [];
    w.addEventListener('message', e => { const d = e.data; if (!d || d.__d2m !== 'qms-publish') return; x.asked.push({ jobId: d.jobId, ids: d.ids }); if (o.tm === 'ok') for (const i of d.ids) x.live[i] = copy(x.qms[i]);
      w.dispatchEvent(new w.MessageEvent('message', { source: w, data: { __d2m: 'qms-publish-result', id: d.id, ok: o.tm === 'ok', error: o.tm === 'ok' ? '' : 'the Publish button is off.' } })); });
  }
  w.localStorage.setItem('session-builder.last-active-session-id', SID);
  if (o.fixes) w.localStorage.setItem('d2m-fixes:' + SID, S(o.fixes));
  for (const f of ['sat-editor.js', 'layout-parts.js', 'question-parts.js', 'engine.js']) if (fs.existsSync(path.join(extDir, f))) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
  const root = w.document.getElementById('d2m-host').shadowRoot;
  Object.assign(x, { q: s => root.querySelector('#d2m-rv ' + s), all: s => [...root.querySelectorAll('#d2m-rv ' + s)] });
  root.getElementById('d2m-review').click(); await wait(() => x.q('.item'));
  x.pick = async id => { x.q(`.item[data-id="${id}"]`).click(); await wait(() => x.q('#q-save') || x.q('#q-tool') || x.q('#rv-ed .err')); };
  x.type = (el, t) => { el.textContent = t; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  x.fill = (el, t) => { el.value = t; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  x.kind = (t, n = 0) => { const s = x.all('.q-type')[n]; s.value = t; s.dispatchEvent(new w.Event('change', { bubbles: true })); };
  x.save = async () => { const n = x.calls.length; x.q('#q-save').click(); await wait(() => (x.calls.slice(n).some(c => c[0] === 'PUT') && !x.q('#q-save.busy')) || x.q('#q-problems').textContent, 100); await new Promise(r => setTimeout(r, 20)); return (x.calls.slice(n).find(c => c[0] === 'PUT') || [])[2]; };
  x.fix = () => JSON.parse(w.localStorage.getItem('d2m-fixes:' + SID) || '{}');
  x.seg = t => x.all('.q-seg').find(s => s.textContent.includes(t));
  return x;
}

(async () => {
  let x = await open(), b;
  ok(x.all('.item').map(i => i.dataset.id).join() === ['A1', M, R, 'A2', STR, F].join(), 'slides and questions in the session\'s order, a reading question once', x.all('.item').map(i => i.dataset.id));
  if (!x.q(`.item[data-id="${M}"]`)) { console.log(`${fails} failed`); process.exit(1); }
  ok(/Example/.test(x.q(`.item[data-id="${M}"]`).textContent) && /Multiple choice/.test(x.q(`.item[data-id="${M}"]`).textContent) && /2\. Rule/.test(x.q('.item[data-id="A2"]').textContent), 'its role and type; slides keep their numbers', x.q(`.item[data-id="${M}"]`).textContent);

  // a word
  await x.pick(M);
  ok(x.q('#q-save').disabled && /every session/.test(x.q('#rv-ed').textContent) && x.all('.q-seg').some(s => s.textContent === ' milk every day.'), 'opens with its texts, Save off');
  x.type(x.seg('every day'), ' milk every morning.');
  ok(!x.q('#q-save').disabled, 'typing turns Save on');
  b = await x.save();
  ok(b && S(b.content) === S(FIX.mcq.content).replace('every day', 'every morning') && b.baseSha, 'only that word changes in what is saved', b);
  ok(x.fix()[M].state === 'saved' && /not sent/i.test(x.q(`.item[data-id="${M}"]`).textContent) && !x.q('#rv-fixbar').hidden && /Send 1 fix/.test(x.q('#rv-fixbar').textContent), 'marked in the list, and Send appears', x.q('#rv-fixbar').textContent);

  // send, publish (the extension: the person publishes), into the session
  x.pending[OTHER] = {};
  x.q('#qf-send').click(); await wait(() => x.q('#qf-yes'));
  ok(!x.calls.some(c => /send$/.test(c[1])) && new RegExp(OTHER).test(x.q('#rv-fixbar').textContent), 'asked first; another person\'s edit is named', x.q('#rv-fixbar').textContent);
  x.q('#qf-yes').click(); await wait(() => x.q('#qf-did'));
  ok(S(x.calls.filter(c => /send$/.test(c[1])).map(c => c[2])) === S([{ questionIds: [M] }]), 'only this question is sent');
  ok(/Not published yet/i.test(x.q(`.item[data-id="${M}"]`).textContent), 'marked as not published');
  x.q('#qf-open').click(); ok(/qms\.nagwa\.com\/questions\/update\/questions\/J1$/.test(x.opened[0]), 'the job opens in QMS', x.opened);
  x.q('#qf-did').click(); await wait(() => /not published in QMS yet/.test(x.q('#rv-fixbar').textContent), 2000);
  ok(/not published in QMS yet/.test(x.q('#rv-fixbar').textContent) && x.fix()[M].state === 'sent', 'said published but it is not: told so', x.q('#rv-fixbar').textContent);
  x.live[M] = copy(x.qms[M]); x.q('#qf-did').click(); await wait(() => x.fix()[M].state === 'done', 2000); await wait(() => /In the session/i.test(x.q(`.item[data-id="${M}"]`).textContent));
  ok(x.fix()[M].state === 'done' && /In the session/i.test(x.q(`.item[data-id="${M}"]`).textContent), 'published: in the session', x.fix()[M]);
  ok(/every day/.test(x.q('#qf-deck').textContent) && /every morning/.test(x.q('#qf-deck').textContent) && /deck/i.test(x.q('#qf-deck').textContent), 'the old and new text for the deck', x.q('#rv-fixbar').textContent);

  // each type, from the multiple choice
  const lines = (a, t) => x.fill(x.all('.q-lines')[a], t), rows = () => x.all('.q-row');
  const put = { string: () => x.fill(rows()[0].querySelector('textarea'), 'any'), frq: () => x.fill(rows()[0].querySelector('textarea'), 'I like milk.'),
    mrq: () => rows()[0].querySelector('input').click(), gap: () => {}, ordering: () => lines(0, 'I\nlike\nmilk.'),
    matching: () => { x.q('.q-add').click(); x.q('.q-add').click(); rows().slice(0, 2).forEach((r, i) => { const t = r.querySelectorAll('textarea'); x.fill(t[0], 'L' + i); x.fill(t[1], 'R' + i); }); } };
  for (const t of Object.keys(put)) {
    x = await open(); await x.pick(M); x.kind(t);
    ok(x.q('.q-stem') && /___/.test(x.q('.q-stem').value) && /instruction still fits/.test(x.q('#rv-ed').textContent), `${t}: its boxes, the question as text`, x.q('.q-stem') && x.q('.q-stem').value);
    while (x.all('.q-row').length > 1 && ['matching'].includes(t)) x.q('.q-del').click();
    put[t](); b = await x.save(); const p = b && b.content.parts[0], Q = x.w.D2M_QUESTION;
    ok(p && p.type === t && !Q.check(b.content).length && x.fix()[M].state === 'saved', `${t}: saved`, p || x.q('#q-problems').textContent);
  }
  x = await open(); await x.pick(M); x.kind('string'); x.kind('mcq'); ok(x.q('#q-save').disabled && x.seg('every day'), 'back to the first type: as it was, nothing to save');
  // more choices without another type
  x = await open(); await x.pick(M); x.q('.q-rewrite').click(); x.q('.q-add').click(); x.fill(x.all('.q-row').pop().querySelector('textarea'), 'any'); b = await x.save();
  ok(b && b.content.parts[0].choices.length === 4 && b.content.parts[0].correct_answer.label === 'C' && b.content.parts[0].stem === FIX.mcq.content.parts[0].stem, 'a choice added, the rest as it was', b);
  // words typed in place first are kept in the boxes, the explanation too
  x = await open(); await x.pick(M); x.type(x.seg('every day'), ' milk every morning.'); x.type(x.all('.q-seg').find(s => s.textContent === 'an'), 'many'); x.q('.q-rewrite').click();
  ok(/every morning/.test(x.q('.q-stem').value) && x.all('.q-row textarea')[0].value === 'many', 'typed words are in the boxes', x.q('.q-stem').value);
  x.q('.q-add').click(); x.fill(x.all('.q-row').pop().querySelector('textarea'), 'any'); b = await x.save();
  ok(b && /every morning/.test(b.content.parts[0].stem) && /many/.test(b.content.parts[0].choices[0].value) && b.content.parts[0].choices.length === 4, 'and in what is saved', b);
  x = await open(); await x.pick(M); x.type(x.seg('every day'), ' milk every morning.'); x.kind('string'); x.fill(x.q('.q-row textarea'), 'any'); b = await x.save(); ok(b && /every morning/.test(b.content.parts[0].stem) && b.content.parts[0].type === 'string', 'also with another type', b);
  // given up from the bar, also when its question is no longer listed
  x = await open({ fixes: { 444444444444: { state: 'sent', jobId: 'J9', content: FIX.mcq.content, before: FIX.mcq.content } } }); ok(x.q('[data-drop="444444444444"]'), 'a fix of a question no longer here can be dropped');
  if (x.q('[data-drop]')) { x.q('[data-drop]').click(); await wait(() => !x.fix()[444444444444], 60); ok(!x.fix()[444444444444] && /J9/.test(x.confirms.join()), 'after a warning about its job', x.confirms); }
  // no saving while QMS is checked
  x = await open({ fixes: { [STR]: { state: 'sent', jobId: 'J9', content: FIX.string.content, before: FIX.mcq.content } } }); await x.pick(M); x.type(x.seg('every day'), ' milk.'); const slow = x.w.fetch; x.w.fetch = async (u, i) => { if (/package/.test(u)) await new Promise(r => setTimeout(r, 150)); return slow(u, i); };
  x.q('#qf-did').click(); x.q('#q-save').click(); await new Promise(r => setTimeout(r, 40)); ok(!x.calls.some(c => c[0] === 'PUT') && /wait/i.test(x.q('#q-problems').textContent), 'Save waits while QMS is checked', x.q('#q-problems').textContent);
  // correct answer
  x = await open(); await x.pick(M); x.all('[data-correct]')[0].click(); b = await x.save(); ok(b && b.content.parts[0].correct_answer.label === 'A' && b.content.parts[0].choices.filter(c => c.is_correct).length === 1, 'another correct answer', b);
  // refused before saving
  x = await open(); await x.pick(M); x.type(x.all('.q-seg').find(s => s.textContent === 'an'), 'some'); b = await x.save(); ok(!b && /the same/.test(x.q('#q-problems').textContent), 'two equal choices: said, not saved', x.q('#q-problems').textContent);
  // parts and the passage
  x = await open(); await x.pick(R); ok(x.all('.q-part').length === 4 && x.all('.q-passage .q-seg').length > 0, 'a reading question: its passage and four parts');
  const first = x.q('.q-passage .q-seg'), was = first.textContent; x.type(first, was + '!'); b = await x.save(); ok(b && S(b.content.parts) === S(FIX.reading.content.parts) && b.content.statement.includes('!'), 'only the passage changes');

  // notes and refusals
  x = await open(); await x.pick(STR); ok(/audio is not changed/.test(x.q('#rv-ed').textContent), 'a listening question: its audio may not match any more');
  x = await open(); await x.pick(F); ok(!x.q('#q-save') && /counting/.test(x.q('#rv-ed').textContent), 'a type the window does not know: why');
  x.q('#q-tool').click(); await wait(() => x.fix()[F]); ok(x.fix()[F].inTool === true && /Session tool/.test(x.q('#rv-fixbar').textContent), 'remembered until its edit in the Session tool is in the session', x.fix());
  x = await open({ refuse: 'Choices are not valid' }); await x.pick(M); x.type(x.seg('every day'), ' milk.'); await x.save(); x.q('#qf-send').click(); await wait(() => x.q('#qf-yes')); x.q('#qf-yes').click(); await wait(() => /Choices are not valid/.test(x.q('#rv-fixbar').textContent), 2000);
  ok(/Choices are not valid/.test(x.q('#rv-fixbar').textContent) && x.fix()[M].state === 'saved' && x.pending[M] && x.q('#qf-send'), 'QMS refuses: the reason, the edit kept, Send still there', x.q('#rv-fixbar').textContent);

  // published by the script, only after a press
  for (const tm of ['ok', 'no']) {
    x = await open({ tm }); await x.pick(M); x.type(x.seg('every day'), ' milk.'); await x.save(); x.q('#qf-send').click(); await wait(() => x.q('#qf-yes')); x.q('#qf-yes').click(); await wait(() => x.q('#qf-auto'), 2000);
    ok(!x.asked.length, 'sent, and nothing is published before “Publish for me”'); x.q('#qf-auto').click(); await wait(() => tm === 'ok' ? x.fix()[M].state === 'done' : /Publish button is off/.test(x.q('#rv-fixbar').textContent), 2000);
    ok(S(x.asked) === S([{ jobId: 'J1', ids: [M] }]) && (tm === 'ok' ? x.fix()[M].state === 'done' : x.fix()[M].state === 'sent' && x.q('#qf-did')), tm === 'ok' ? 'Publish for me: this job and question only, then into the session' : 'publishing failed: the reason, and “I published it” is there', [x.asked, x.q('#rv-fixbar').textContent]);
  }

  // changed in QMS while it was open
  x = await open(); await x.pick(M); x.type(x.seg('every day'), ' milk.'); x.qms[M].parts[0].stem = x.qms[M].parts[0].stem.replace('Choose', 'Pick'); await x.save(); await wait(() => x.q('#q-keep'));
  ok(x.q('#q-keep') && x.q('#q-current') && !x.fix()[M], 'changed in QMS meanwhile: asked which text to use');
  x.q('#q-keep').click(); await wait(() => x.fix()[M]); ok(x.fix()[M] && / milk\.</.test(x.pending[M].parts[0].stem), 'keep mine: saved over the new version');
  // leaving with an edit not saved
  x = await open(); await x.pick(M); x.type(x.seg('every day'), ' milk.'); x.yes = false; x.q('.item[data-id="A2"]').click(); x.q('#rv-close').click();
  ok(x.confirms.length === 2 && x.q('#q-save'), 'an unsaved edit is not lost without asking', x.confirms); x.yes = true; x.q('#rv-close').click(); ok(!x.q('.win'), 'closes when told to');
  // plain words only
  x = await open(); await x.pick(M); const e = new x.w.Event('paste', { bubbles: true, cancelable: true }); e.clipboardData = { getData: t => t === 'text/plain' ? 'two\nwords' : '<b>two</b>' }; x.seg('every day').dispatchEvent(e); ok(e.defaultPrevented && x.inserted === 'two words', 'pasted text arrives as plain words', x.inserted);
  // dropped
  x = await open(); await x.pick(M); x.type(x.seg('every day'), ' milk.'); await x.save(); await x.pick(M); x.q('#q-drop').click(); await wait(() => !x.fix()[M]); ok(!x.fix()[M] && !x.pending[M] && x.q('#rv-fixbar').hidden, 'a saved edit can be dropped');
  console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL', e); process.exit(1); });
