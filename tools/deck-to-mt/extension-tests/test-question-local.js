// Questions of a build on this PC edited in Check & edit slides, sent to QMS and published, then the files made again: one deck and in a Batch.
//   node test-question-local.js ../extension [which scenarios: a pattern for their names]
const path = require('path');
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension')), only = process.argv[3] || '';
const { page, batchPage, presentation, wait, SID, JSZip } = require('./sim-local.js')(ext), SAMPLE = require('./fixtures/questions.json');
let fail = 0; const ok = (n, c, ...x) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fail++; if (x.length) console.log('     ', ...x.map(v => typeof v === 'string' ? v.slice(0, 900) : JSON.stringify(v, null, 1)?.slice(0, 1200))); } };
const root = s => s.w.document.querySelector('#d2m-host').shadowRoot, tail = s => s.log().slice(-6), copy = v => JSON.parse(JSON.stringify(v));
const until = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await wait(10); } return false; };
const win = s => root(s).querySelector('#d2m-rv'), W = (s, x) => win(s)?.querySelector(x), bar = s => s.text(W(s, '#rv-fixbar')), names = s => s.buttons().map(s.text);
const M = '710000000001', G = '710000000003', P2 = '710000000004', IMG = new Uint8Array([137, 80, 78, 71, 9]);
const own = qs => { qs[M] = { ...qs[M], types: ['mcq'], content: copy(SAMPLE.mcq.content), files: { [`${M}_1.png`]: IMG } }; qs[G] = { ...qs[G], types: ['gap'], content: copy(SAMPLE.gap.content) }; };
const built = async (o = {}) => { const s = page({ marked: true, publish: true, us: true, questions: own, ...o }); await s.run(); return s; };
const storeOf = s => Object.fromEntries(Object.keys(s.w.localStorage).map(k => [k, s.w.localStorage.getItem(k)]));
const again = (s, o = {}) => built({ storage: storeOf(s), qs: s.qs, questions: null, ...o });
const recs = s => JSON.parse(s.w.localStorage.getItem(`d2m-pc-fixes:${SID}`) || '{}');
const open = async (s, q = M) => { if (!win(s)) { s.press(/^Edit slides/); await until(() => win(s)); } W(s, `.item.q[data-id="${q}"]`)?.click(); return until(() => W(s, '#q-save') || W(s, '.qform .err')?.textContent); };
// a word typed into the open question; its new text
const type = (s, word = 'Zebra') => { const e = [...win(s).querySelectorAll('.q-seg')].find(x => x.textContent.trim().length > 4); e.textContent = `${word} ${e.textContent}`; e.dispatchEvent(new s.w.Event('input', { bubbles: true })); };
const save = async s => { W(s, '#q-save').click(); await wait(5); await until(() => W(s, '#q-problems')?.textContent || W(s, '#q-choose .warnline') || (W(s, '#q-save') && W(s, '#q-save').textContent === 'Save' && W(s, '#q-save').disabled)); };
const busy = s => /Sending to QMS|Publishing in QMS|Checking QMS/.test(bar(s)), press = async (s, id) => { const b = W(s, id); if (!b) return false; b.click(); await wait(20); await until(() => !win(s) || !busy(s)); return true; };
const send = async s => { await press(s, '#qf-send'); return press(s, '#qf-yes'); }, publish = s => press(s, '#qf-auto');
const done = async s => { W(s, '#rv-close').click(); await wait(30); await until(() => !root(s).querySelector('#d2m-build').disabled); };
const zipOf = async s => { s.press(/^Save (MT|any)/); const f = s.saved.pop(); return f && { z: await JSZip.loadAsync(await f.blob.arrayBuffer()) }; }, xmlOf = z => z.z.file(`${SID}.xml`).async('string');
const sentZip = async (s, k = 0) => { const f = s.sent[k]; return { form: Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === 'string')), z: await JSZip.loadAsync(Buffer.from(await f.get('zipFile').arrayBuffer())) }; };
const S1 = '101010101010', S2 = '202020202020', T = n => `EG_G04_T1_English_S${n}_Regular`;
const batchOf = async (o1 = {}, o2 = {}) => { const qs = {}, moves = {}, all = { marked: true, publish: true, questions: own, qs, moves }, b = await batchPage([{ sid: S1, title: T('06'), ...all, ...o1 }, { sid: S2, title: T('08'), ...all, ...o2 }], { publish: true, qs, moves, questions: own }); b.qs = qs; await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids')); b.okPress('ids'); await b.ended(); return b; };

const SCENARIOS = {
  async 'a word, from the form to the files'() {
    const s = await built(), z0 = await zipOf(s), x0 = await xmlOf(z0), was = copy(s.qs[M].content), asked = s.asked.length;
    await open(s); const list = [...win(s).querySelectorAll('.item')].map(i => i.dataset.id), order = [...x0.matchAll(/<(?:slide|question) [^>]*?(?:question_id="(\d{12})[^"]*"|slide_id="(\d{12})")[^>]*>/g)].map(m => /question_id="(\d{12})/.exec(m[0])?.[1] || m[2]).filter((x, i, a) => x !== a[i - 1]), ids = presentation(x0);
    ok('the window lists slides and questions where they are in the session, the parts of one question once', list.join() === order.filter(x => ![ids[0], ids[1], ids.at(-1)].includes(x)).join(), list, order);
    ok('the form opens with the published words', !!W(s, '#q-save') && W(s, '#q-save').disabled, s.text(W(s, '#rv-ed')));
    s.calls.length = 0; type(s); await save(s);
    ok('saved here: nothing was sent, the files of before can\'t be saved', recs(s)[M]?.state === 'saved' && !s.sent && !s.calls.some(c => /^(POST|PUT|DELETE)/.test(c)) && !names(s).some(n => /^Save/.test(n)), recs(s), names(s), s.calls);
    ok('the bar says what waits, without the Session tool\'s words', /edited, not sent/.test(bar(s)) && /can't be saved until/.test(bar(s)) && !/Export|into the session/.test(bar(s)), bar(s));
    await press(s, '#qf-send'); ok('Send asks first', !s.sent && /replaces the question in every session that uses it/.test(bar(s)), bar(s));
    await press(s, '#qf-yes'); const j = await sentZip(s), a = JSON.parse(await j.z.file(`${M}/${M}.json`).async('string'));
    ok('one update job, with this question only', s.sent.length === 1 && j.form.jobType === 'update' && j.form.tool === 'update' && j.form.questionIds === M && Object.keys(j.z.files).filter(n => !n.endsWith('/')).join() === [`${M}/${M}.json`, `${M}/${M}_1.png`].join(), j.form, Object.keys(j.z.files));
    ok('… its own files and details as they were, only the words changed', Buffer.compare(Buffer.from(await j.z.file(`${M}/${M}_1.png`).async('uint8array')), Buffer.from(IMG)) === 0 && a.section_id === s.qs[M].sec && a.number_of_parts === 1 && /Zebra/.test(a.content.parts[0].stem) && JSON.stringify({ ...a.content.parts[0], stem: '' }) === JSON.stringify({ ...was.parts[0], stem: '' }), a);
    ok('not published yet: Publish is asked for', recs(s)[M].state === 'sent' && /not published yet/.test(bar(s)) && !s.published && !!W(s, '#qf-auto'), bar(s));
    await publish(s); ok('published → done, nothing went to the session\'s draft', s.published?.length === 1 && recs(s)[M].state === 'done' && !s.calls.some(c => /new-session/.test(c)), recs(s), bar(s));
    ok('the list for the deck has it in words', /Question 710000000001/.test(W(s, '#rv-fixbar pre')?.textContent) && /now: .*Zebra/.test(W(s, '#rv-fixbar pre').textContent), bar(s));
    s.drawn.length = 0; s.jobs.length = 0; let list2; const ta = s.w.D2MTutors.assemble; s.w.D2MTutors.assemble = async o => { list2 = o; return ta(o); };
    await done(s); const z = await zipOf(s); ok('the files again: the same XML and IDs, no slide made again, only this question drawn', z && await xmlOf(z) === x0 && !s.jobs.length && s.drawn.join() === M && s.asked.length === asked && !!await s.pdf(), tail(s), s.drawn);
    const n = await again(s); ok('built again → no question about it, files at once', !!await zipOf(n) && !n.sent, tail(n));
  },
  async 'another type'() {
    const s = await built(), x0 = await xmlOf(await zipOf(s)); await open(s); ok('the form warns with the section\'s share of multiple choice', true);
    const sel = W(s, '.q-type'); sel.value = 'string'; sel.dispatchEvent(new s.w.Event('change', { bubbles: true })); await wait(10); await save(s); ok('saved with the new type', recs(s)[M]?.content.parts[0].type === 'string', bar(s), s.text(W(s, '#q-problems')));
    await send(s); await publish(s); await done(s); const z = await zipOf(s), x = z && await xmlOf(z), row = t => new RegExp(`<[^>]*question_id="${M}[^"]*"[^>]*>`).exec(t)[0];
    ok('the XML has the new type, and nothing else is different', z && /question_type="mcq"/.test(row(x0)) && /question_type="string"/.test(row(x)) && x.replace(row(x), '') === x0.replace(row(x0), ''), tail(s));
    // a practice question: its section's share
    const p = [...x0.matchAll(/<question [^>]*question_id="(\d{12})/g)].map(m => m[1]).find(q => /type="mcq"/.test(new RegExp(`<question [^>]*question_id="${q}[^>]*`).exec(x0)[0])); s.qs[p].content = copy(SAMPLE.mcq.content);
    await open(s, p); const e = W(s, '.q-type'); e.value = 'frq'; e.dispatchEvent(new s.w.Event('change', { bubbles: true })); await wait(10); ok('a practice question: how much multiple choice is left in its section', /then has \d+ multiple choice of \d+ practice questions/.test(s.text(W(s, '.qform'))), s.text(W(s, '.qform')));
  },
  async 'waiting: not published, page closed in between'() {
    const s = await built(); await open(s); type(s); await save(s); await done(s);
    ok('closed before it was sent → no files, the question named', !names(s).some(n => /^Save/.test(n)) && names(s).includes('Edit slides') && s.said(/Question 710000000001: .*not sent/i), names(s), tail(s));
    const n = await again(s); ok('a new page and build → still no files, still named', !names(n).some(x => /^Save/.test(x)) && n.said(/710000000001/), tail(n));
    await open(n); ok('… the edit is in the form', /Zebra/.test(win(n).querySelector('.qform').textContent)); await send(n); await done(n); ok('sent, not published → the same', !names(n).some(x => /^Save/.test(x)) && n.said(/not published/i), tail(n));
    n.qs[M].was = n.qs[M].content; n.qs[M].content = recs(n)[M].content; // published by hand
    const m = await again(n); ok('published in QMS meanwhile → the next build sees it and makes the files', !!await zipOf(m) && recs(m)[M].state === 'done', tail(m), recs(m));
    const d = await built(); await open(d); type(d); await save(d); d.w.confirm = () => true; W(d, '#q-drop').click(); await until(() => !recs(d)[M]); await done(d); ok('Drop my edit → the files are back', !!await zipOf(d) && !d.sent, tail(d));
  },
  async 'someone changed it in QMS'() {
    const s = await built(); await open(s); type(s); s.qs[M].content = copy(s.qs[M].content); s.qs[M].content.parts[0].stem = '<p>Theirs is here</p>'; await save(s);
    ok('before Save → the person chooses', !recs(s)[M] && /changed in QMS after you opened it/.test(s.text(W(s, '#q-choose'))), s.text(W(s, '#rv-ed')));
    W(s, '#q-current').click(); await until(() => /Theirs/.test(s.text(W(s, '.qform')))); type(s); await save(s); s.qs[M].content = copy(s.qs[M].content); s.qs[M].content.parts[0].stem = '<p>Again theirs</p>'; await send(s);
    ok('before Send → nothing is sent, the edit is kept', !s.sent && recs(s)[M].state === 'saved' && /changed in QMS/.test(bar(s)), bar(s));
    await open(s); ok('… the form says so and offers both', /changed in QMS/.test(s.text(W(s, '#q-choose'))) && !!W(s, '#q-keep')); W(s, '#q-keep').click(); await wait(20); await until(() => !W(s, '#q-choose .warnline')); await send(s); ok('Keep my edit → sent', s.sent?.length === 1 && recs(s)[M].state === 'sent', bar(s));
  },
  async 'the send: refused, no answer'() {
    let how = 'no'; const s = await built({ send: () => { if (how === 'no') return [400, 'bad zip']; if (how === 'lost') throw new Error('network'); } }); await open(s); type(s); await save(s); await send(s);
    ok('refused → the edit is kept, to send again', recs(s)[M].state === 'saved' && /bad zip/.test(bar(s)), bar(s));
    how = 'lost'; await send(s); ok('no answer → not sent again by itself, look in QMS', recs(s)[M].state === 'sending' && /Update Published Questions/.test(bar(s)) && !W(s, '#qf-send') && s.sent.length === 2, bar(s), recs(s));
    await press(s, '#qf-did'); ok('“I published it” but QMS doesn\'t have it → still waiting', recs(s)[M].state === 'sending' && s.sent.length === 2, bar(s));
    how = ''; await press(s, '#qf-lost'); ok('It isn\'t there → can be sent again', recs(s)[M].state === 'saved' && !!W(s, '#qf-send'), bar(s)); await send(s); await publish(s); ok('… and published', recs(s)[M].state === 'done', bar(s));
  },
  async 'the preview is behind QMS'() {
    const s = await built(); await open(s); type(s); await save(s); await send(s); s.o.lagQat = true; await publish(s);
    ok('published, but QMS still gives the old words to other tools → waits, says why', recs(s)[M].state === 'live' && /old words/.test(bar(s)), bar(s), recs(s));
    await done(s); ok('… no files', !names(s).some(n => /^Save/.test(n)), names(s)); s.o.lagQat = false; s.press(/^Edit slides/); await until(() => win(s)); await press(s, '#qf-did'); ok('Check again → done', recs(s)[M].state === 'done', bar(s)); await done(s); ok('… the files', !!await zipOf(s) && !!await s.pdf(), tail(s));
  },
  // seen live (2026-12-24): the Session tool's own page of a question kept the old words for minutes after the publish
  async 'the Session tool\'s page is behind'() {
    const s = await built(); await open(s); type(s); await save(s); await send(s); s.o.lag = true; await publish(s); ok('its page still has the old words → done, no waiting', recs(s)[M].state === 'done', bar(s));
    await open(s); ok('“As QMS has it now” shows the new words', /Zebra/.test(W(s, '.q-see iframe').getAttribute('srcdoc') || ''), W(s, '.q-see')?.innerHTML);
    await done(s); ok('… the files, and the question is drawn with the new words', !!await zipOf(s) && !!await s.pdf() && /Zebra/.test(s.drawnPages[M]), tail(s), s.drawnPages[M]);
    const n = await again(s); n.o.lag = true; ok('… also in a new build', !!await n.pdf() && /Zebra/.test(n.drawnPages[M]), tail(n));
  },
  async 'edited again'() {
    const s = await built(); await open(s); type(s); await save(s); await send(s); await open(s); ok('a sent edit is what the form shows', /Zebra/.test(s.text(W(s, '.qform'))) && /don’t publish that job/.test(s.text(W(s, '.qform'))), s.text(W(s, '.qform'))); type(s, 'Lion'); await save(s); await send(s);
    const ids = Object.values(recs(s))[0]; ok('sent again as another job; the first one is named: don\'t publish', s.sent.length === 2 && ids.oldJobs.length === 1 && ids.oldJobs[0] !== ids.jobId && /Don’t publish update job/.test(bar(s)), bar(s), ids);
    await publish(s); ok('only the later job is published', s.published.join() === ids.jobId && recs(s)[M].state === 'done' && /Lion/.test(s.qs[M].content.parts[0].stem)); await done(s);
    s.qs[M].content = copy(s.qs[M].content); s.qs[M].content.parts[0].stem = s.qs[M].content.parts[0].stem.replace('Lion ', ''); const n = await again(s); ok('the older job published after it → no files, said', !names(n).some(x => /^Save/.test(x)) && n.said(/older update job/i), tail(n));
  },
  async 'one at a time'() {
    let go; const gate = new Promise(r => { go = r; }), s = await built({ publishWait: () => gate }); await open(s); type(s); await save(s); await send(s); W(s, '#qf-auto').click(); await until(() => /Publishing in QMS/.test(bar(s)));
    W(s, '#rv-close').click(); await wait(30); ok('the window stays while QMS is working, and says so', !!win(s) && /Keep this window open/.test(bar(s)), win(s) && bar(s)); go(); await until(() => !busy(s)); await done(s); ok('… then the files', !!await zipOf(s), tail(s));
    const p = await built(); let hold; const g2 = new Promise(r => { hold = r; }); p.o.draw = async () => { await g2; }; p.w.confirm = () => true; await open(p); type(p); await save(p); await send(p); await publish(p); W(p, '#rv-close').click(); await wait(40); p.press(/^Edit slides/); await wait(40); ok('the files are being made → the window waits', !win(p), tail(p)); hold(); await until(() => !root(p).querySelector('#d2m-build').disabled);
  },
  async 'the preview\'s Edit'() {
    const s = await built(); s.press(/^Preview all/); const v = s.views.at(-1), e = v.document.querySelector(`[data-editq="${M}"]`); ok('Edit on a question in the preview', !!e); e?.click(); await until(() => win(s) && W(s, '#q-save')); ok('… opens it', W(s, `.item.q[data-id="${M}"]`)?.classList.contains('on') && !!W(s, '#q-save'));
    s.qs[G].content.parts[0].stem += '<math>x</math>'; W(s, `.item.q[data-id="${G}"]`).click(); await until(() => /can’t be edited here/.test(s.text(W(s, '#rv-ed')))); ok('one this window can\'t edit → why, and where instead; no button that needs the session\'s draft', /formula/.test(s.text(W(s, '#rv-ed'))) && !W(s, '#q-tool'), s.text(W(s, '#rv-ed')));
  },
  async 'a question of several parts'() {
    const s = await built(); s.qs[P2].content = { parts: [1, 2].map(n => ({ n, type: 'string', stem: `<p>Part number ${n}</p>`, ai_template_id: '1', acceptable_answers: ['<p>yes</p>'], guidelines: [] })) }; await open(s, P2); ok('both parts in one form, one entry in the list', win(s).querySelectorAll('.q-part').length === 2 && win(s).querySelectorAll(`.item.q[data-id="${P2}"]`).length === 1); type(s); await save(s); await send(s); await publish(s); s.drawn.length = 0; await done(s); ok('published and drawn again, both parts', recs(s)[P2]?.state === 'done' && s.drawn.sort().join() === `${P2}.01,${P2}.02`, s.drawn, tail(s));
  },
  async 'batch: edited from its row'() {
    const b = await batchOf(), s = b.s; const s1 = { ...s, w: b.w }; b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s); type(s); await save(s); ok('the row says a question was edited, no files', /[Qq]uestion/.test(b.cell(1) + b.detail(1)) && !b.rowButtons(1).some(x => /^Save/.test(s.text(x))), b.cell(1), b.detail(1));
    W(s, '#rv-close').click(); await until(() => !/Making/.test(b.cell(1)) && b.rowButtons(1).some(x => /^Edit/.test(s.text(x)))); ok('closed, not published → the row names it, no files; the other row keeps its own', /not published yet/.test(b.cell(1)) && /710000000001/.test(b.detail(1)) && !b.rowButtons(1).some(x => /^Save/.test(s.text(x))) && b.rowButtons(2).some(x => /^Save MT/.test(s.text(x))), b.cell(1), b.detail(1));
    b.rowPress(1, /^Edit slides/); await until(() => win(s)); await send(s); await publish(s); const pub = b.w.localStorage.getItem(`d2m-pc-fixes:${S1}`); W(s, '#rv-close').click(); await wait(50); await until(() => [1, 2].every(k => /VALID/.test(b.cell(k))));
    ok('published → its files again', /"done"/.test(pub) && b.rowButtons(1).some(x => /^Save MT/.test(s.text(x))), b.cell(1), pub);
    const redrawn = b.frames[2].drawn.filter(q => q === M).length; ok('the other deck with the same question is made again too', redrawn === 2, b.frames[2].drawn.length, b.cell(2), b.detail(2));
  },
  async 'batch: while another deck is still being built'() {
    let go; const gate = new Promise(r => { go = r; }), qs = {}, moves = {}, all = { marked: true, publish: true, questions: own, qs, moves };
    const b = await batchPage([{ sid: S1, title: T('06'), ...all }, { sid: S2, title: T('08'), ...all, draw: async id => { if (id === G) await gate; } }], { publish: true, qs, moves, questions: own }), s = b.s; await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids')); b.okPress('ids'); await until(() => /VALID/.test(b.cell(1)));
    b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s); type(s); await save(s); await send(s); ok('“Publish for me” is not offered (one QMS tab publishes at a time), QMS can be opened', !W(s, '#qf-auto') && !!W(s, '#qf-open') && !!W(s, '#qf-did'), bar(s));
    qs[M].was = qs[M].content; qs[M].content = JSON.parse(b.w.localStorage.getItem(`d2m-pc-fixes:${S1}`))[M].content; await press(s, '#qf-did'); W(s, '#rv-close').click(); await until(() => /VALID/.test(b.cell(1))); const n = () => b.frames[2].drawn.filter(q => q === M).length, n0 = n(); go(); await b.ended(); await until(() => n() === n0 + 1 && /VALID/.test(b.cell(2)));
    ok('the deck that read the old words meanwhile is made again when it is ready', n() === n0 + 1 && /VALID/.test(b.cell(2)) && b.rowButtons(2).some(x => /^Save tutors/.test(s.text(x))), n(), n0, b.cell(2), b.detail(2));
  },
  async 'dropped after it was sent'() {
    const s = await built(), msgs = []; s.w.confirm = m => { msgs.push(m); return true; }; await open(s); type(s); await save(s); await send(s); await press(s, `[data-drop="${M}"]`);
    ok('Drop says the job must not be published', /Don’t publish update job/.test(msgs.at(-1)) && !/Export/.test(msgs.at(-1)) && recs(s)[M].state === 'done' && !/Zebra/.test(JSON.stringify(recs(s)[M].content)) && recs(s)[M].oldJobs.length === 1, msgs, recs(s)[M]); await done(s); ok('… the files with QMS\'s words', !!await zipOf(s), tail(s));
  },
  async 'review: theirs published before ours'() {
    const s = await built(), theirs = (t, sec) => { const q = s.qs[M]; q.content = copy(q.content); if (t) q.content.parts[0].stem = `<p>${t}</p>`; if (sec) q.sec = sec; }, sec0 = s.qs[M].sec, sec1 = Object.values(s.qs).find(q => q.sec !== sec0).sec;
    await open(s); type(s); await save(s); await send(s); theirs('Theirs is newer'); await open(s); ok('a sent edit, QMS changed since → the form says so', /changed in QMS/.test(s.text(W(s, '#q-choose'))), s.text(W(s, '#q-choose')));
    await publish(s); ok('“Publish for me” looks at QMS again: theirs stays, the job is named', !s.published && /Theirs is newer/.test(s.qs[M].content.parts[0].stem) && /changed in QMS/.test(bar(s)) && /Don’t publish update job/.test(bar(s)) && recs(s)[M].state === 'saved', bar(s), recs(s)[M].state);
    await open(s); W(s, '#q-keep')?.click(); await wait(20); await until(() => !W(s, '#q-choose .warnline')); await send(s); theirs('', sec1); await publish(s); ok('moved to another section meanwhile → not published', !s.published && s.qs[M].sec === sec1 && /another section/.test(bar(s)), bar(s));
    await send(s); const j = JSON.parse(await (await sentZip(s, s.sent.length - 1)).z.file(`${M}/${M}.json`).async('string')); await publish(s); ok('sent again → with its new section, and published', j.section_id === sec1 && s.qs[M].sec === sec1 && /Zebra/.test(s.qs[M].content.parts[0].stem) && recs(s)[M].state === 'done', bar(s));
  },
  async 'review: a server error, and an edit over it'() {
    let how = 504; const s = await built({ send: () => how ? [how, 'gateway'] : null }); await open(s); type(s); await save(s); await send(s); ok('HTTP 504 → it may be in QMS: not offered again by itself', recs(s)[M].state === 'sending' && !W(s, '#qf-send') && /Update Published Questions/.test(bar(s)), bar(s), recs(s)[M].state);
    await open(s); type(s, 'Lion'); await save(s); ok('… Save waits until the person has looked in QMS', recs(s)[M].state === 'sending' && /It is not there/.test(s.text(W(s, '#q-problems'))), s.text(W(s, '#q-problems')));
  },
  async 'review: drop'() {
    const s = await built(); s.w.confirm = () => true; await open(s); const sel = W(s, '.q-type'); sel.value = 'string'; sel.dispatchEvent(new s.w.Event('change', { bubbles: true })); await wait(10); await save(s); await send(s); s.o.lagQat = true; await publish(s); const live = recs(s)[M].state; await press(s, `[data-drop="${M}"]`); s.o.lagQat = false; await done(s);
    const z = await zipOf(s); ok('a new type, published, then dropped → the files have what QMS has', live === 'live' && z && /question_type="string"/.test(new RegExp(`<[^>]*question_id="${M}[^>]*`).exec(await xmlOf(z))[0]) && recs(s)[M]?.state === 'done', tail(s), live);
    const t = await built(); t.w.confirm = () => true; await open(t); type(t); await save(t); await send(t); await publish(t); await open(t); type(t, 'Lion'); await save(t); await send(t); await press(t, `[data-drop="${M}"]`); const r = recs(t)[M]; ok('a second edit dropped → the first, published one is still remembered', r?.state === 'done' && /Zebra/.test(r.content.parts[0].stem) && !/Lion/.test(r.content.parts[0].stem) && r.oldJobs.length === 1, r || 'no record'); await done(t); ok('… and the files are made', !!await zipOf(t), tail(t));
    const zebra = t.qs[M].content; t.qs[M].content = JSON.parse(await (await sentZip(t, t.sent.length - 1)).z.file(`${M}/${M}.json`).async('string')).content; const n = await again(t); ok('the dropped job published later → said, no files, Send or Drop', !names(n).some(x => /^Save/.test(x)) && n.said(/older update job/i) && recs(n)[M]?.state === 'saved', tail(n)); n.w.confirm = () => true; await open(n); await press(n, `[data-drop="${M}"]`); await done(n); ok('… Drop → what QMS has', !!await zipOf(n), tail(n));
    t.qs[M].content = copy(zebra); t.qs[M].content.parts[0].stem = '<p>A colleague, much later</p>'; const c = await again(t); ok('a colleague\'s later change is not taken for an older job', !!await zipOf(c), tail(c));
  },
  async 'review: two questions'() {
    const s = await built(); await open(s, M); type(s); await save(s); await open(s, G); type(s, 'Lion'); await save(s); await send(s); ok('two edits → a job each', s.sent.length === 2 && recs(s)[M].jobId !== recs(s)[G].jobId, recs(s)[M].jobId, recs(s)[G].jobId);
    await open(s, M); type(s, 'Tiger'); await save(s); await send(s); await publish(s); ok('one edited again → its first job is not published, the others are', s.published?.length === 2 && !s.published.includes(recs(s)[M].oldJobs[0]) && recs(s)[M].state === 'done' && recs(s)[G].state === 'done' && /Tiger/.test(s.qs[M].content.parts[0].stem) && /Lion/.test(JSON.stringify(s.qs[G].content)), s.published, bar(s));
  },
  async 'review: another tab'() {
    const s = await built(); s.w.localStorage.setItem(`d2m-pc-fixes:${SID}`, JSON.stringify({ [M]: { state: 'saved', at: Date.now(), content: copy(SAMPLE.gap.content), before: s.qs[M].content, base: s.qs[M].content } })); s.saved.length = 0; s.press(/^Save MT/); await wait(30); await until(() => !root(s).querySelector('#d2m-build').disabled);
    ok('edited in another tab → the old files are not saved, and it says why', !s.saved.length && !names(s).some(n => /^Save/.test(n)) && s.said(/710000000001/), names(s), tail(s));
    const b = await batchOf(); b.w.localStorage.setItem(`d2m-pc-fixes:${S1}`, JSON.stringify({ [M]: { state: 'saved', at: Date.now(), content: copy(SAMPLE.gap.content), before: b.qs[M].content, base: b.qs[M].content } })); b.s.saved.length = 0; b.q('#bt-save-all').click(); await until(() => b.s.saved.length >= 2 && /not published yet/.test(b.cell(1)), 5000);
    ok('Save all: that row is left out and says why, the other deck is saved', b.s.saved.length === 2 && b.s.saved.every(f => f.name.startsWith(S2)) && /710000000001/.test(b.detail(1)), b.s.saved.map(f => f.name), b.cell(1), b.detail(1));
  },
  async 'review: the XML refuses it'() {
    const s = await built(); await open(s); type(s); await save(s); await send(s); await publish(s); const real = s.w.MMTValidate.buildXml; s.w.MMTValidate.buildXml = async () => ({ errors: ['type not allowed here'] }); await done(s);
    ok('the reason is shown, nothing can be saved, the edit is kept', s.said(/type not allowed here/) && !names(s).some(n => /^Save/.test(n)) && names(s).includes('Make the files again') && recs(s)[M].state === 'done', names(s), tail(s)); s.w.MMTValidate.buildXml = real; s.press(/^Make the files again/); await wait(30); await until(() => !root(s).querySelector('#d2m-build').disabled); ok('… Make the files again works later', !!await zipOf(s), tail(s));
  },
  async 'batch: three decks with the same question'() {
    const qs = {}, moves = {}, all = { marked: true, publish: true, questions: own, qs, moves }, b = await batchPage(['06', '08', '09'].map((n, i) => ({ sid: `${i + 1}0`.repeat(6), title: T(n), ...all })), { publish: true, qs, moves, questions: own }), s = b.s; await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids')); b.okPress('ids'); await b.ended();
    const made = [0, 0, 0]; [1, 2, 3].forEach(k => { const P = b.frames[k].w.D2MPackage, f = P.assemble; P.assemble = (...a) => { made[k - 1]++; return f(...a); }; });
    b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s); type(s); await save(s); await send(s); await publish(s); W(s, '#rv-close').click(); await until(() => made.every(n => n) && [1, 2, 3].every(k => /VALID/.test(b.cell(k)))); await wait(1500);
    ok('each deck is made again once', made.join() === '1,1,1' && [1, 2, 3].every(k => b.rowButtons(k).some(x => /^Save MT/.test(s.text(x)))), made, [1, 2, 3].map(b.cell));
  },
  // edited, published, then the old words typed back and published. Q_ORIG=<a question's JSON from QMS>: with that question's own text
  async 'undo: the old words back'() {
    const span = t => `<p><span>${t}</span></p>`, orig = process.env.Q_ORIG ? JSON.parse(require('fs').readFileSync(process.env.Q_ORIG, 'utf8')).content
      : { parts: [{ n: 1, type: 'mcq', stem: '<p><span>Choose the correct answer.<br>To look at a book and understand it means to </span><span data-node-type="blank-line" data-node-variation="space"> </span><span>.</span></p>', choices: ['draw', 'sing', 'read'].map((v, i) => ({ label: 'ABC'[i], value: span(v), is_correct: i === 2 })), correct_answer: { label: 'C', value: span('read') }, explanation: null }] };
    const s = await built({ questions: qs => { own(qs); qs[M].content = copy(orig); } }), x0 = await xmlOf(await zipOf(s)), put = async (from, to) => { await open(s); const e = [...win(s).querySelectorAll('.q-seg')].find(x => x.textContent.includes(from)); e.innerHTML = e.innerHTML.replace(from, to); e.dispatchEvent(new s.w.Event('input', { bubbles: true })); await save(s); };
    await put(' means to', ' side means to'); await send(s); await publish(s); ok('the edit is published', recs(s)[M]?.state === 'done' && / side means to/.test(s.qs[M].content.parts[0].stem) && s.qs[M].content.parts[0].stem.replace(' side means to', ' means to') === orig.parts[0].stem, s.qs[M].content.parts[0].stem);
    await put(' side means to', ' means to'); await send(s); const sent = JSON.parse(await (await sentZip(s, 1)).z.file(`${M}/${M}.json`).async('string')).content; ok('the undo sends the original, letter by letter', JSON.stringify(sent) === JSON.stringify(orig), sent, orig);
    await publish(s); ok('… published → done, nothing left to correct in the deck', JSON.stringify(s.qs[M].content) === JSON.stringify(orig) && recs(s)[M].state === 'done' && !(recs(s)[M].olds || []).length && W(s, '#pc-list').hidden, recs(s)[M], bar(s));
    await done(s); const z = await zipOf(s); ok('… and the files are as before', z && await xmlOf(z) === x0, tail(s));
  },
  async 'batch: published by hand in QMS'() {
    const b = await batchOf(), s = b.s; b.w.localStorage.setItem(`d2m-pc-fixes:${S1}`, JSON.stringify({ [M]: { state: 'sent', jobId: 'j1', at: 5, content: copy(b.qs[M].content), before: copy(SAMPLE.gap.content), base: copy(SAMPLE.gap.content) } }));
    b.rowPress(2, /^Edit slides/); await until(() => win(s)); await open(s); ok('another session\'s edit that QMS already has → its form doesn\'t name it', !new RegExp(S1).test(s.text(W(s, '.qform'))), s.text(W(s, '.qform')));
    type(s); await save(s); await send(s); ok('… and it doesn\'t stop this one', JSON.parse(b.w.localStorage.getItem(`d2m-pc-fixes:${S2}`))[M].state === 'sent', bar(s));
  },
  async 'batch: published, then dropped'() {
    const b = await batchOf(), s = b.s; s.w.confirm = () => true; let made = 0; const P = b.frames[2].w.D2MPackage, f = P.assemble; P.assemble = (...a) => { made++; return f(...a); };
    b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s); type(s); await save(s); await send(s); s.o.lagQat = b.frames[1].o.lagQat = b.frames[2].o.lagQat = true; await publish(s); const state = JSON.parse(b.w.localStorage.getItem(`d2m-pc-fixes:${S1}`))[M].state;
    await press(s, `[data-drop="${M}"]`); s.o.lagQat = b.frames[1].o.lagQat = b.frames[2].o.lagQat = false; W(s, '#rv-close').click(); await until(() => made && [1, 2].every(k => /VALID/.test(b.cell(k)))); await wait(800);
    ok('an edit dropped after it was published → the other deck gets QMS\'s words too, once', state === 'live' && made === 1, state, made, b.cell(1), b.cell(2));
  },
  async 'batch: the same question sent from two decks'() {
    const b = await batchOf(), s = b.s, edit = async (k, w) => { b.rowPress(k, /^Edit slides/); await until(() => win(s)); await open(s); type(s, w); await save(s); }, close = async () => { W(s, '#rv-close').click(); await wait(50); await until(() => !/Making/.test(b.cell(1) + b.cell(2))); };
    await edit(1, 'Zebra'); await send(s); await close(); await edit(2, 'Lion'); ok('the form of the second one names the first one\'s session', new RegExp(S1).test(s.text(W(s, '.qform'))), s.text(W(s, '.qform'))); await send(s); ok('… and it can\'t be sent before that one is published or dropped', !b.frames[2].sent && new RegExp(S1).test(bar(s)), bar(s));
  },
  async 'batch: in the deck\'s own panel'() {
    const b = await batchOf(), f = b.frames[1]; f.press(/^Edit slides/); await until(() => win(f)); await open(f); type(f); await save(f); await send(f); ok('Show: “Publish for me” is not offered there', !W(f, '#qf-auto') && !!W(f, '#qf-did'), bar(f));
  },
  async 'batch: from the preview'() {
    const b = await batchOf(), s = b.s; b.rowPress(1, /^Preview all/); const v = b.frames[1].views.at(-1); const got = []; b.w.addEventListener('message', e => got.push(e.data)); v.document.querySelector(`[data-editq="${M}"]`).click(); await until(() => got.some(d => d.__d2m === 'edit-question')); b.w.dispatchEvent(new b.w.MessageEvent('message', { data: got.find(d => d.__d2m === 'edit-question'), origin: b.w.location.origin, source: b.frames[1].w })); await until(() => win(s) && W(s, '#q-save')); ok('Edit on a question opens it on the batch page', W(s, `.item.q[data-id="${M}"]`)?.classList.contains('on') && W(s, '#rv-close').textContent === 'Back to batch');
    b.w.confirm = () => true; W(s, '#rv-close').click(); await wait(40); ok('closed without an edit → the row as it was', /VALID/.test(b.cell(1)) && b.rowButtons(1).some(x => /^Save MT/.test(s.text(x))), b.cell(1));
  },
};
(async () => {
  for (const [name, run] of Object.entries(SCENARIOS)) { if (only && !new RegExp(only).test(name)) continue; console.log(`# ${name}`); try { await run(); } catch (e) { fail++; console.log('FAIL', name, e.stack.split('\n').slice(0, 4).join('\n')); } }
  console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
})();
