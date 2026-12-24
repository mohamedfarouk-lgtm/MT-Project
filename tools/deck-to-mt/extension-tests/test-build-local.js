// “Build all on this PC”: the Batch page with real deck frames, in the small simulated Session tool and helper of sim-local.js.
//   node test-build-local.js ../extension [which scenarios: a pattern for their names]
const path = require('path');
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension')), only = process.argv[3] || '';
const { page, batchPage, deckFor, presentation, wait, SID, A, JSZip, PDFDocument } = require('./sim-local.js')(ext);
let fail = 0; const ok = (n, c, ...x) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fail++; if (x.length) console.log('     ', ...x.map(v => typeof v === 'string' ? v.slice(0, 1500) : v)); } };
const S1 = '101010101010', S2 = '202020202020', S3 = '303030303030', T = n => `EG_G04_T1_English_S${n}_Regular`;
const two = (a = {}, b = {}) => [{ sid: S1, title: T('06'), ...a }, { sid: S2, title: T('08'), ...b }];
const writes = b => [b.s, ...Object.values(b.frames)].flatMap(s => s.calls).filter(c => /^(POST|PUT|DELETE) /.test(c) && !/content-assets\/resolve$/.test(c));
const asked = b => Object.values(b.frames).flatMap(s => s.asked);
const xmlIn = async (bytes, sid) => (await JSZip.loadAsync(bytes)).file(`${sid}.xml`).async('string');
const tail = s => s ? s.log().slice(-5) : 'no frame';
// a package made earlier for the session, as the Session tool would give it; swap: its IDs begin with other numbers; edit(text, name): its XML and LaTeX changed
const madeBefore = async (sid, title, swap = null, edit = null) => {
  const s = page({ sid, title, number: String(+/_S(\d+)_/.exec(title)[1]), bytes: await deckFor(sid, title), pool: { n: 500 } }); await s.run(); const z = await s.zip(); if (edit) { const o = new JSZip(); for (const [n, f] of Object.entries(z.z.files)) if (!f.dir) o.file(n, /\.(xml|tex)$/.test(n) ? edit(await f.async('string'), n) : await f.async('uint8array')); return o.generateAsync({ type: 'nodebuffer' }); } if (!swap) return Buffer.from(z.bytes);
  const o = new JSZip(); for (const [n, f] of Object.entries(z.z.files)) if (!f.dir) o.file(n.replace(/8000/g, swap), /\.(xml|tex)$/.test(n) ? (await f.async('string')).replace(/"8000/g, `"${swap}`).replace(/\{8000/g, `{${swap}`) : await f.async('uint8array'));
  return o.generateAsync({ type: 'nodebuffer' });
};

const SCENARIOS = {
  /* ---------- the local build inside a deck frame ---------- */
  async 'frame: what it tells the batch'() {
    const b = await batchPage(two()); await b.checkAll(); const f = b.frames[1], L = () => f.w.__d2mLocal; let at = null, early = null;
    ok('Check all works with the frames', /^Ready|^Issues/.test(b.text('#bt-table [data-k="1"] .bt-status')) && !!f, b.text('#bt-table'));
    f.o.draw = () => { if (!early) early = { ...L() }; };
    await f.run(t => { if (/make the package/.test(t)) at = { ...L() }; return false; });
    ok('the ID prompt tells how many IDs and for which session', at && at.sid === S1 && at.need === 10 && at.from === 'new' && !at.zip, at);
    ok('the package is handed over before the tutors\' PDF is made', early && early.zip && early.zip.name === `${S1}_mt.zip` && !early.tutors, early && Object.keys(early));
    ok('… then the PDF, and the check\'s result', L().tutors && L().tutors.name === `${S1}_slides_and_questions.pdf` && L().checked === 'VALID' && (await PDFDocument.load(L().tutors.bytes)).getPageCount() > 40, L() && Object.keys(L()));
    ok('… the package is the one the frame would save', L().zip.bytes.length === (await f.zip()).bytes.length);
    await f.run(); ok('kept IDs → no prompt, nothing asked', !f.checks.length && L().need === 0 && L().from === 'browser' && !f.asked.length && !!L().zip, f.checks, L() && Object.keys(L()));
    f.$('d2m-url').value = f.o.url; f.$('d2m-local').click(); await wait(5); ok('a new run forgets the last run\'s files', !L().zip && !L().tutors, L() && Object.keys(L())); f.$('d2m-stop').click();
  },
  async 'frame: the PDF fails'() {
    const b = await batchPage(two({ draw: id => id === '710000000005' ? { ok: false, error: 'too wide' } : undefined })); await b.checkAll(); const f = b.frames[1]; await f.run();
    ok('the PDF fails → the package is there, no PDF', f.w.__d2mLocal && f.w.__d2mLocal.zip && !f.w.__d2mLocal.tutors, tail(f));
  },
  async 'frame: the IDs of an earlier package'() {
    const old = await madeBefore(S1, T('06')), ids = presentation(await xmlIn(old, S1)), other = await madeBefore(S2, T('08'), '8111');
    const b = await batchPage([...two({ exported: old }, { exported: other }), { sid: S3, title: T('09'), toolStatus: 500 }]); await b.checkAll(); const [f, g, h] = [1, 2, 3].map(k => b.frames[k]), L = s => s.w.__d2mLocal || {};
    await f.run(); ok('a package in the Session tool, no IDs in this browser → that package\'s IDs, without asking', !f.checks.length && !f.asked.length && L(f).from === 'tool' && L(f).zip && presentation(await xmlIn(L(f).zip.bytes, S1)).join() === ids.join(), f.checks, f.asked, tail(f));
    // this browser made its own IDs for deck 2 before that package came
    delete g.o.exported; await g.run(); g.o.exported = other; await g.run();
    ok('different IDs in the browser and the package → the run ends, no question, with what to do', !g.checks.length && !L(g).zip && g.said(/other IDs/) && g.said(/single-deck panel/), g.checks, tail(g));
    await h.run(); ok('it can\'t be checked whether there is a package, and no IDs are known → no new IDs are taken', !h.checks.length && !h.asked.length && !L(h).zip && h.said(/could not be checked.*package/i), h.checks, tail(h));
    b.w.localStorage.clear(); f.o.exported = Buffer.from('not a zip'); await f.run(); ok('the package there can\'t be read, and no IDs are known → no new IDs are taken', !f.checks.length && !f.asked.length && !L(f).zip && f.said(/single-deck panel/), f.checks, tail(f));
  },
  async 'frame: not fully checked'() {
    const b = await batchPage(two()); await b.checkAll(); const f = b.frames[1];
    f.o.helper = () => { f.broken = true; }; const get = f.w.fetch; f.w.fetch = async (u, i) => f.broken && /fetch-(parent-question|section)/.test(String(u)) ? new Response('{}', { status: 500 }) : get(u, i);
    await f.run(); const L = f.w.__d2mLocal; ok('the check can\'t run fully → the batch is told so', L && L.zip && L.checked === 'VALID, API checks not run', L && L.checked, tail(f));
  },

  /* ---------- Build all on this PC ---------- */
  async 'gate'() {
    const b = await batchPage(two({ draft: { items: [{ kind: 'slide', slideId: 'S1' }, { kind: 'question', questionId: '710000000001', role: 'practice' }] } }), { off: true }), go = b.q('#bt-build-local');
    ok('the button is there, off until Check all', go && go.disabled && b.text(go) === 'Build all on this PC' && /Check all first/.test(go.title), go && go.title); if (!go) return;
    await b.checkAll(); ok('… and on after it, also for a deck whose session has a draft (its choice is for the Session tool only)', !go.disabled && b.q('#bt-table [data-k="1"] select').value === 'skip' && /Session tool/.test(b.text('#bt-table [data-k="1"] .bt-choice-cell')), go.title, b.text('#bt-table [data-k="1"] .bt-choice-cell'));
    await b.build(); ok('the helper isn\'t running → said, no deck starts', /helper is not running/.test(b.text('#bt-msg')) && !go.disabled && !b.cell(1) && !Object.values(b.frames).some(f => f.jobs.length), b.text('#bt-msg'), b.cell(1));
    b.s.o.off = false; b.s.o.status = { tex: null }; await b.build(); ok('the helper has no TeX → said, no deck starts', /did not find TeX/.test(b.text('#bt-msg')) && !b.cell(1), b.text('#bt-msg'));
    b.w.eval('delete window.D2MLocal'); b.s.$('bt-back').click(); b.s.$('d2m-batch').click(); ok('without the helper\'s part of the script there is no button', !b.q('#bt-build-local') || b.q('#bt-build-local').hidden);
  },
  async 'two decks'() {
    const draft = { items: [{ kind: 'slide', slideId: 'S1' }, { kind: 'question', questionId: '710000000001', role: 'practice' }] };
    const b = await batchPage(two({ draft })); await b.checkAll(); b.q('#bt-table [data-k="1"] select').value = 'clear'; b.q('#bt-table [data-k="1"] select').dispatchEvent(new b.w.Event('change', { bubbles: true }));
    let most = 0; for (const f of Object.values(b.frames)) f.o.helper = () => { most = Math.max(most, Object.values(b.frames).filter(x => !x.$('d2m-stop').disabled).length); };
    await b.build(); await b.until(() => b.okBlock('ids'));
    ok('one OK names each deck and how many new IDs it needs', b.okLines('ids').length === 2 && /^S06: 10 new IDs/.test(b.okLines('ids')[0]) && /^S08: 10 new IDs/.test(b.okLines('ids')[1]) && b.text(b.q('#bt-ok-ids')) === 'Take the IDs', b.okLines('ids'), b.cell(1), b.detail(1), b.cell(2));
    ok('… and no ID is asked for before it', !asked(b).length, asked(b));
    ok('the decks\' steps are those of a build on this PC', !/Export|Sections/.test(b.text('#bt-table [data-k="1"] .bt-steps')) && /Slides/.test(b.text('#bt-table [data-k="1"] .bt-steps')), b.text('#bt-table [data-k="1"] .bt-steps'));
    b.okPress('ids'); await b.ended();
    ok('both are built, at the same time', [1, 2].every(k => /^Built on this PC/.test(b.cell(k))) && most === 2, b.cell(1), b.detail(1), b.cell(2), most);
    ok('exactly the IDs that were OK\'d', asked(b).join() === '10,10', asked(b));
    ok('no draft is cleared, opened, written or exported, also with “Clear & rebuild” chosen', !writes(b).length && !b.q('#bt-confirm'), writes(b));
    ok('the IDs are kept: the same decks again need no OK', await (async () => { b.answer = true; await b.checkAll(); await b.build(); let seen = false; await b.until(() => { if (b.okBlock('ids')) seen = true; return !b.q('#bt-stopall').hidden; }, 2000); await b.until(() => { if (b.okBlock('ids')) seen = true; return b.q('#bt-stopall').hidden; }); return !seen && asked(b).length === 2 && [1, 2].every(k => /^Built/.test(b.cell(k))); })(), asked(b), b.cell(1), b.cell(2));
  },
  async 'OK for IDs'() {
    // deck 2 has to move a question first: it doesn't hold up deck 1, and gets an OK of its own
    const b = await batchPage([...two({}, { publish: true, questions: q => { q['710000000005'].sec = '999900001111'; } }), { sid: S3, title: T('09') }]); await b.checkAll();
    await b.build(); await b.until(() => b.okBlock('ids') && b.okBlock('send'));
    ok('a deck with a question to move waits for Send to QMS; the others get their OK for IDs', b.okLines('ids').map(l => l.slice(0, 3)).join() === 'S06,S09' && /^S08: move 1/.test(b.okLines('send')[0] || ''), b.okLines('ids'), b.okLines('send'), b.cell(2), b.detail(2));
    b.okPress('ids'); await b.until(() => /^Built/.test(b.cell(1)) && /^Built/.test(b.cell(3))); ok('… and are built; nothing was sent, no ID taken for the other', !b.frames[2].asked.length && !writes(b).length && b.frames[1].asked.join() === '10', writes(b), b.cell(1));
    b.okPress('send'); await b.until(() => b.okBlock('publish')); ok('Publish waits for its own OK', !!b.okBlock('publish') && !(b.frames[2].published || []).length, b.cell(2), b.detail(2));
    b.okPress('publish'); await b.until(() => b.okBlock('ids')); ok('the deck that gets there later needs its own OK for IDs', b.okLines('ids').length === 1 && /^S08/.test(b.okLines('ids')[0]) && !b.frames[2].asked.length, b.okLines('ids'), b.cell(2), b.detail(2));
    b.okPress('ids'); await b.ended(); ok('… and is built', /^Built/.test(b.cell(2)), b.cell(2), b.detail(2));
    ok('only the move was written, to the move tool', writes(b).every(c => /questions-update-clone-convert-tool/.test(c)) && writes(b).length === 1, writes(b));
  },
  async 'one deck stops'() {
    const line = x => x.replace('</p:spTree>', '<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="77" name="x"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr><a:xfrm><a:off x="100000" y="2500000"/><a:ext cx="3000000" cy="900000"/></a:xfrm></p:spPr></p:cxnSp></p:spTree>');
    const b = await batchPage([...two({ edit: (x, f) => /slide4\.xml$/.test(f) ? line(x) : x }), { sid: S3, title: T('09') }]); await b.checkAll();
    // deck 3 names another session by now
    b.list[2].bytes = b.frames[3].o.bytes = await deckFor('404040404040', T('09'));
    await b.build(); await b.until(() => b.okBlock('ids')); 
    ok('a deck that can\'t be built here → its reason, with the slide', /^Stopped/.test(b.cell(1)) && /line or arrow.*slide 4/.test(b.detail(1)) && !/Continue…/.test(b.detail(1)), b.cell(1), b.detail(1));
    ok('the deck names another session now → stopped before any ID', await b.until(() => /^Stopped/.test(b.cell(3)), 5000) && /names session …4040/.test(b.detail(3)) && !b.frames[3].asked.length, b.cell(3), b.detail(3));
    ok('the OK is only for the deck that goes on', b.okLines('ids').length === 1 && /^S08/.test(b.okLines('ids')[0]), b.okLines('ids'));
    b.okPress('ids'); await b.ended(); ok('… which is built', /^Built/.test(b.cell(2)), b.cell(2), b.detail(2));
  },
  async 'IDs known elsewhere'() {
    const old = await madeBefore(S1, T('06')), other = await madeBefore(S2, T('08'), '8111');
    const b = await batchPage([...two({ exported: old }), { sid: S3, title: T('09'), toolStatus: 500 }]); await b.checkAll(); await b.frames[2].run(); b.frames[2].o.exported = other;
    await b.build(); await b.ended();
    ok('a package in the Session tool, no IDs here → built with its IDs, said, no OK asked', /^Built/.test(b.cell(1)) && /IDs are those of the package in the Session tool/.test(b.detail(1)) && !b.frames[1].asked.length, b.cell(1), b.detail(1));
    ok('different IDs → stopped, with what to do', /^Stopped/.test(b.cell(2)) && /other IDs/.test(b.detail(2)) && /single-deck panel/.test(b.detail(2)) && !/<b>|Fix the cause/.test(b.detail(2)), b.cell(2), b.detail(2));
    ok('can\'t be checked → stopped, no ID taken', /^Stopped/.test(b.cell(3)) && /could not be checked/.test(b.detail(3)) && !b.frames[3].asked.length, b.cell(3), b.detail(3));
  },
  async 'put back while the others build'() {
    let hold; const held = new Promise(r => { hold = r; }), b = await batchPage(two({ comments: false }, { helper: () => held.then(() => undefined) })); b.list[0].comments = true; await b.checkAll(); b.list[0].comments = false;
    await b.build(); await b.until(() => /^Stopped/.test(b.cell(1)) && b.okBlock('ids')); b.okPress('ids'); b.frames[1].o.comments = true;
    b.q('#bt-table [data-k="1"] .bt-recheck').click(); await b.until(() => b.q('#bt-table [data-k="1"] .bt-join')); const j = b.q('#bt-table [data-k="1"] .bt-join'); if (j) j.click();
    await b.until(() => b.okBlock('ids')); ok('Build now in a batch on this PC builds on this PC too', !!j && /^S06/.test(b.okLines('ids')[0] || ''), b.cell(1), b.detail(1)); b.okPress('ids'); hold(); await b.ended();
    ok('… nothing written to the Session tool', /^Built/.test(b.cell(1)) && /^Built/.test(b.cell(2)) && !writes(b).length, b.cell(1), b.detail(1), writes(b));
  },

  /* ---------- how a deck ends, its files and the report ---------- */
  async 'files'() {
    const b = await batchPage(two()); await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids')); b.okPress('ids'); await b.ended();
    ok('done → “Built on this PC – package VALID”', b.cell(1) === 'Built on this PC – package VALID', b.cell(1), b.detail(1));
    ok('… with its own files, and no link to the Session tool\'s package', ['Save MT package', 'Preview tutors\' PDF', 'Save tutors\' PDF'].every(t => b.rowButtons(1).some(x => b.text(x) === t)) && !b.q('#bt-table a[href*="download-"]'), b.rowButtons(1).map(b.text));
    const leave = () => { const e = new b.w.Event('beforeunload', { cancelable: true }); b.w.dispatchEvent(e); return e.defaultPrevented; };
    ok('files not saved: leaving the page asks', leave());
    b.answer = false; for (const [n, sel] of [['Read decks again', '#bt-read'], ['Check all', '#bt-check'], ['Re-check', '#bt-table [data-k="1"] .bt-recheck']]) {
      const before = b.asks.length, x = b.q(sel); x.click(); await wait(20); ok(`${n} asks first, and “Cancel” keeps the files`, b.asks.length === before + 1 && /not saved/.test(b.asks.at(-1)) && /^Built/.test(b.cell(1)) && !x.disabled, b.asks.length - before, b.cell(1)); }
    const before = b.asks.length; await b.paste(b.links.slice().reverse()); ok('other links ask first too, and “Cancel” puts the links back', b.asks.length === before + 1 && /^Built/.test(b.cell(1)) && b.q('#bt-links').value === b.links.join('\n'), b.asks.length - before, b.q('#bt-links').value);
    b.s.saved.length = 0; b.rowPress(1, /^Save MT package/); const z = b.s.saved[0], own = b.frames[1].w.__d2mLocal.zip.bytes;
    ok('the package is saved by its name, the bytes are the frame\'s', z && z.name === `${S1}_mt.zip` && Buffer.from(await z.blob.arrayBuffer()).equals(Buffer.from(own)) && (await xmlIn(await z.blob.arrayBuffer(), S1)).includes(S1), z && z.name);
    ok('Save all: what isn\'t saved yet, each once', b.text('#bt-files').includes('3 files') && (b.q('#bt-save-all').click(), await b.until(() => b.s.saved.length >= 4, 5000), await wait(100), b.s.saved.map(f => f.name).join() === [`${S1}_mt.zip`, `${S1}_slides_and_questions.pdf`, `${S2}_mt.zip`, `${S2}_slides_and_questions.pdf`].join()), b.text('#bt-files'), b.s.saved.map(f => f.name));
    ok('all saved → nothing asks any more, and each can still be saved again', !leave() && !b.q('#bt-save-all') && b.rowPress(1, /^Save MT package/) && b.s.saved.length === 5, b.text('#bt-files'));
    b.rowPress(2, /^Preview tutors' PDF/); ok('Preview opens the PDF', b.s.opened.some(u => /^blob:/.test(u)), b.s.opened);
    // the report
    const rep = JSON.parse(b.w.localStorage.getItem('d2m-batch-report')); ok('the report has a row per deck', rep && rep.rows.length === 2 && rep.rows.every(r => r.status === 'Built on this PC' && r.package_validation === 'VALID' && r.issues === '0'), rep && rep.rows);
    ok('… its summary counts them', /2 built on this PC/i.test(b.text('#bt-report')), b.text('#bt-report'));
    b.s.$('bt-back').click(); b.s.$('d2m-batch').click(); ok('… and it is read again later', /Last batch report.*2 built on this PC/i.test(b.text('#bt-report')), b.text('#bt-report'));
  },
  async 'files missing'() {
    const b = await batchPage([...two({ draw: id => id === '710000000005' ? { ok: false, error: 'The question is wider than the page.' } : undefined }), { sid: S3, title: T('09') }]); await b.checkAll();
    const f3 = b.frames[3]; f3.o.draw = async () => { if (!f3.halted) { f3.halted = true; const x = b.q('#bt-table [data-k="3"] .bt-stop'); f3.hadStop = !!x; if (x) x.dispatchEvent(new b.w.MouseEvent('mousedown', { bubbles: true, button: 0 })); } };
    const f2 = b.frames[2]; f2.o.helper = () => { f2.broken = true; }; const get = f2.w.fetch; f2.w.fetch = async (u, i) => f2.broken && /fetch-(parent-question|section)/.test(String(u)) ? new Response('{}', { status: 500 }) : get(u, i);
    await b.build(); await b.until(() => b.okLines('ids').length === 3); b.okPress('ids'); await b.ended();
    ok('the PDF failed → said with its slide and question; the package can be saved', /^Package ready, tutors' PDF missing/.test(b.cell(1)) && /Slide 11: Question 710000000005/.test(b.detail(1)) && b.rowButtons(1).some(x => b.text(x) === 'Save MT package') && !b.rowButtons(1).some(x => /tutors/.test(b.text(x))), b.cell(1), b.detail(1), b.rowButtons(1).map(b.text));
    ok('Stop after the package is ready → it can be saved', f3.hadStop && /^Package ready, tutors' PDF missing/.test(b.cell(3)) && /stopped by you/i.test(b.detail(3)) && b.rowButtons(3).some(x => b.text(x) === 'Save MT package'), f3.hadStop, b.cell(3), b.detail(3));
    ok('not fully checked → “Save anyway”, said, and not part of Save all', /not fully checked/i.test(b.cell(2) + b.detail(2)) && b.rowButtons(2).some(x => /^Save anyway/.test(b.text(x))) && !/VALID$/.test(b.cell(2)), b.cell(2), b.detail(2), b.rowButtons(2).map(b.text));
    b.s.saved.length = 0; b.q('#bt-save-all').click(); await wait(200); ok('… Save all leaves it', !b.s.saved.some(f => f.name === `${S2}_mt.zip`) && b.s.saved.some(f => f.name === `${S1}_mt.zip`), b.s.saved.map(f => f.name));
    const rep = JSON.parse(b.w.localStorage.getItem('d2m-batch-report')); ok('the report says what is missing', /tutors' PDF/.test(rep.rows[0].reason) && rep.rows[1].package_validation === 'VALID, API checks not run', rep.rows);
  },
  async 'a step fails'() {
    const down = { ok: false, error: 'The helper is not running on this PC.' };
    const b = await batchPage(two({ helper: j => /\bcone\b/.test(j.tex) ? { ok: false, error: 'Undefined control sequence', log: '! Undefined' } : undefined }, { helper: (j, k) => k > 2 ? down : undefined })); await b.checkAll();
    await b.build(); await b.until(() => b.okLines('ids').length === 2); b.okPress('ids'); await b.ended();
    ok('a slide doesn\'t compile → its reason, what to do, no word of Continue…', /^Stopped at/.test(b.cell(1)) && /Slide 5.*Undefined control sequence/.test(b.detail(1)) && /Re-check/.test(b.detail(1)) && /IDs.*stay the same/.test(b.detail(1)) && !/Continue…/.test(b.detail(1)), b.cell(1), b.detail(1));
    ok('the helper stops in the middle → said, the batch ends', /helper is not running/.test(b.detail(2)) && b.q('#bt-stopall').hidden, b.cell(2), b.detail(2));
    ok('no files, nothing to ask when leaving', !b.q('#bt-save-all') && !b.rowButtons(1).some(x => /Save/.test(b.text(x))));
    b.frames[1].o.helper = b.frames[2].o.helper = null; await b.checkAll(); await b.build(); await b.ended();
    ok('built again after the fix: the same IDs, only what is missing is made', [1, 2].every(k => /^Built/.test(b.cell(k))) && asked(b).join() === '10,10', b.cell(1), b.detail(1), b.cell(2), asked(b));
  },

  /* ---------- from the independent review ---------- */
  async 'IDs that can\'t be compared'() {
    const b = await batchPage(two()), cls = k => b.q(`#bt-table [data-k="${k}"] .bt-bs`).className, key = sid => Object.keys(b.w.localStorage).find(k => k.startsWith(`d2m-pkg:${sid}`)), kept = sid => JSON.parse(b.w.localStorage.getItem(key(sid)));
    const lose = sid => { const v = kept(sid), k = Object.keys(v.slides)[3], id = v.slides[k]; delete v.slides[k]; b.w.localStorage.setItem(key(sid), JSON.stringify(v)); return [k, id]; };
    await b.checkAll(); await b.build(); await b.until(() => b.okLines('ids').length === 2); b.okPress('ids'); await b.ended();
    b.answer = true; b.frames[1].o.toolStatus = 500; b.frames[2].o.exported = Buffer.from('not a zip'); await b.checkAll(); await b.build(); await b.ended();
    const rep = () => JSON.parse(b.w.localStorage.getItem('d2m-batch-report')).rows;
    ok('the package in the Session tool can\'t be checked, this browser has the IDs → built, but said on the row and in the report, not green', [1, 2].every(k => /^Built/.test(b.cell(k)) && /could not be compared/.test(b.detail(k)) && /\bwait\b/.test(cls(k))) && /could not be compared/.test(rep()[0].reason), b.cell(1), b.detail(1), cls(1), b.detail(2), cls(2));
    // … and one slide has no ID here
    lose(S1); const [k2, id2] = lose(S2); b.frames[2].o.exported = Buffer.from(b.frames[2].w.__d2mLocal.zip.bytes); await b.checkAll();
    await b.build(); await b.until(() => b.okBlock('ids') || b.q('#bt-stopall').hidden); if (b.okBlock('ids')) b.okPress('ids'); await b.ended();
    ok('… then a slide without an ID stops the deck: the package may have one for it', /^Stopped/.test(b.cell(1)) && /could not be/.test(b.detail(1)) && b.frames[1].asked.join() === '10', b.cell(1), b.detail(1), b.frames[1].asked);
    ok('a slide without an ID here that the package has → the package\'s ID, no new one', /^Built/.test(b.cell(2)) && kept(S2).slides[k2] === id2 && b.frames[2].asked.join() === '10', b.cell(2), b.detail(2), kept(S2).slides[k2], id2, b.frames[2].asked);
  },
  async 'a package that is partly another'() {
    const words = (x, n) => /\.tex$/.test(n) && /cone/.test(x) ? x.replace(/\\slidestandalone\{([^{}]*)\}[\s\S]*\\end\{document\}/, (m, t) => `\\slidestandalone{${t}}{ Completely different words about weather yesterday }\n\\end{document}`) : x;
    const b = await batchPage(two({ exported: await madeBefore(S1, T('06'), null, words) }, { exported: await madeBefore(S2, T('08'), null, (x, n) => /\.xml$/.test(n) ? x.replace(/worksheet_id="\d+"/g, '') : 'nothing here') })); await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids') && /^Stopped/.test(b.cell(2)));
    ok('one slide isn\'t in the Session tool\'s package → the OK names it', b.okLines('ids').length === 1 && /^S06: 1 new ID\b.*slide 5/i.test(b.okLines('ids')[0]), b.okLines('ids')); if (b.okBlock('ids')) b.okPress('ids'); await b.ended();
    ok('… and so does the row', /^Built/.test(b.cell(1)) && /package in the Session tool.*slide 5/i.test(b.detail(1)), b.cell(1), b.detail(1));
    ok('none of its slides is in it → stopped, no ID taken', /^Stopped/.test(b.cell(2)) && /none of/i.test(b.detail(2)) && !b.frames[2].asked.length, b.cell(2), b.detail(2));
  },
  async 'the package address hangs'() {
    const b = await batchPage(two()); await b.checkAll(); const f = b.frames[1].w, get = f.fetch, later = f.setTimeout; let hang = 0, gone = 0;
    f.fetch = async (u, i) => { if (/download-mt/.test(String(u))) { hang++; await new Promise((_, no) => i.signal.addEventListener('abort', () => { gone++; no(new Error('aborted')); })); } return get(u, i); };
    await b.build(); await b.until(() => hang); b.q('#bt-stopall').click();
    ok('Stop all ends a deck that waits for the package\'s address', await b.until(() => b.q('#bt-stopall').hidden, 3000) && gone === 1 && /stopped by you/.test(b.detail(1)) && !/Fix the cause/.test(b.detail(1)), b.cell(1), b.detail(1), gone);
    if (!gone) return; f.setTimeout = (fn, ms, ...a) => later(fn, ms === 45000 ? 50 : ms, ...a); await b.checkAll(); await b.build();
    ok('no answer → given up after a while, the others are not held up', await b.until(() => /^Stopped/.test(b.cell(1)) && b.okLines('ids').length === 1) && /could not be checked/.test(b.detail(1)), b.cell(1), b.detail(1), b.okLines('ids')); b.q('#bt-stopall').click(); await b.ended();
  },
  async 'after the batch, one deck again'() {
    const b = await batchPage(two({ helper: j => /\bcone\b/.test(j.tex) ? { ok: false, error: 'Undefined control sequence', log: '! Undefined' } : undefined })); await b.checkAll(); await b.build(); await b.until(() => b.okLines('ids').length === 2); b.okPress('ids'); await b.ended();
    const go = b.q('#bt-build-local'); ok('a deck that failed → the button says to Re-check first', go.disabled && /Re-check/.test(go.title), go.title);
    b.frames[1].o.helper = null; b.q('#bt-table [data-k="1"] .bt-recheck').click(); await wait(30); await b.until(() => !b.q('#bt-check').disabled); const jobs = b.frames[2].jobs.length;
    ok('Re-check of it alone is enough', !go.disabled && b.asks.length === 0, go.title, b.asks); if (go.disabled) return;
    await b.build(); await b.ended(); ok('… only that deck is built, the other keeps its files', /^Built/.test(b.cell(1)) && /^Built/.test(b.cell(2)) && b.frames[2].jobs.length === jobs && !b.asks.length && [1, 2].every(k => b.rowButtons(k).some(x => b.text(x) === 'Save MT package')) && b.text('#bt-files').includes('4 files'), b.cell(1), b.detail(1), b.cell(2), b.asks, b.text('#bt-files'));
    ok('all built → nothing left to build', go.disabled && /Re-check/.test(go.title), go.title);
  },
  async 'what the rows say'() {
    const bad = f => { const V = f.w.MMTValidate; f.w.MMTValidate = { ...V, validateMtZip: async (...a) => ({ ...await V.validateMtZip(...a), status: 'invalid', errors: ['Slide title too long'], steps: [['XML', ['Slide title too long']]] }) }; };
    const b = await batchPage([...two(), { sid: S3, title: T('09') }, { sid: '404040404040', title: T('10') }]); await b.checkAll(); bad(b.frames[1]);
    const M = b.frames[2].w.MMTValidate; b.frames[2].w.MMTValidate = { ...M, buildXml: async () => ({ xml: null, errors: ['Slide 4: no title'] }) };
    const D = b.frames[3].w.D2MTutors; b.frames[3].w.D2MTutors = { ...D, assemble: async () => ({ pdf: null, problems: ['Question 5 has no page.'] }) };
    const K = b.frames[4].w.D2MPackage; b.frames[4].w.D2MPackage = { ...K, keep: () => { throw new Error('storage is full'); } };
    await b.build(); await b.until(() => b.okLines('ids').length === 3); b.okPress('ids'); await b.ended(); const rep = JSON.parse(b.w.localStorage.getItem('d2m-batch-report')).rows;
    ok('the package has errors → stopped at the package check, with the errors', /^Stopped at the package check$/.test(b.cell(1)) && rep[0].stopped_at === 'the package check' && /Slide title too long/.test(b.text('#bt-table [data-k="1"] .bt-build') + rep[0].issue_text), b.cell(1), rep[0]);
    ok('the builder refuses the deck → its reason and one instruction', /Slide 4: no title/.test(b.detail(2)) && !/press Build on this PC/i.test(b.detail(2)) && /Re-check/.test(b.detail(2)), b.detail(2));
    ok('the PDF doesn\'t fit together → said once, no words run together', (b.detail(3).match(/PDF was not made/g) || []).length === 1 && /has no page\. The package/.test(b.detail(3)) && !/press Build on this PC/i.test(b.detail(3)), b.detail(3));
    ok('the new IDs could not be kept → said on the row, not green', /^Built/.test(b.cell(4)) && /could not keep the IDs/.test(b.detail(4)) && /wait/.test(b.q('#bt-table [data-k="4"] .bt-bs').className), b.detail(4));
  },
  async 'a send without an answer'() {
    const b = await batchPage([...two({}, { publish: true, questions: q => { q['710000000005'].sec = '999900001111'; } }), { sid: S3, title: T('09'), publish: true }]); await b.checkAll(); const f = b.frames[2].w, get = f.fetch; f.fetch = async (u, i) => { if (/qms\/jobs\/update/.test(String(u))) throw new Error('network lost'); return get(u, i); };
    // a question of deck 3 left its section after the check
    const g = b.frames[3].w, got = g.fetch; g.fetch = async (u, i) => { const a = await got(u, i); if (!/fetch-parent-question\/710000000005/.test(String(u))) return a; return new Response(JSON.stringify({ ...await a.json(), section_id: '999900001111' })); };
    await b.build(); await b.until(() => b.okLines('send').length === 2 && b.okBlock('ids')); ok('a deck that needs a send since its check doesn\'t hold up the others\' IDs', b.okLines('ids').length === 1 && /^S06/.test(b.okLines('ids')[0]), b.okLines('ids'), b.cell(3), b.detail(1));
    const x = b.q('#bt-table [data-k="3"] .bt-stop'); x.dispatchEvent(new b.w.MouseEvent('mousedown', { bubbles: true, button: 0 })); await b.until(() => b.okLines('send').length === 1); b.okPress('send'); await b.until(() => /^Stopped/.test(b.cell(2)));
    ok('it may be in QMS → to look there first, not to build again', /may or may not be in QMS/.test(b.detail(2)) && !/build it again: the IDs/.test(b.detail(2)) && /only after|before you build/i.test(b.detail(2)), b.detail(2)); b.q('#bt-stopall').click(); await b.ended();
  },
};
(async () => {
  const out = console.log, run = async ([n, f]) => { try { await f(); } catch (e) { fail++; out(`FAIL ${n}: ${e.stack}`); } };
  await Promise.all(Object.entries(SCENARIOS).filter(([n]) => new RegExp(only).test(n)).map(run));
  out(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
})();
