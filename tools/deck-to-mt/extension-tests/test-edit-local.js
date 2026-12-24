// Slides of a build on this PC edited in Check & edit slides, one deck and in a Batch, in the simulator of sim-local.js.
//   node test-edit-local.js ../extension [which scenarios: a pattern for their names]
const path = require('path');
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension')), only = process.argv[3] || '';
const { page, batchPage, presentation, wait, textHash, changed, SID, JSZip, PDFDocument } = require('./sim-local.js')(ext);
let fail = 0; const ok = (n, c, ...x) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fail++; if (x.length) console.log('     ', ...x.map(v => typeof v === 'string' ? v.slice(0, 900) : v)); } };
const root = s => s.w.document.querySelector('#d2m-host').shadowRoot, tail = s => s.log().slice(-5);
const until = async (f, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await wait(10); } return false; };
const writes = s => s.calls.filter(c => /^(POST|PUT|DELETE) /.test(c) && !/content-assets\/resolve$/.test(c));
const win = s => root(s).querySelector('#d2m-rv'), W = (s, x) => win(s).querySelector(x), msg = s => s.text(W(s, '#rv-msg')), items = s => [...win(s).querySelectorAll('.item:not(.q)')];
// the open slide's first text typed over, in whichever of the views it opened
function type(s, text) {
  const code = W(s, '#rv-code'); if (code) { code.value = code.value.replace(/[A-Za-z]{4,}(?=[^\\{}]*$)/m, text); return code.value.includes(text); }
  const e = [...win(s).querySelectorAll('#rv-ed [contenteditable]')].find(x => x.textContent.trim()) || [...win(s).querySelectorAll('#rv-ed .w, #rv-ed .blk')].find(x => x.textContent.trim()); if (!e) return false;
  e.dispatchEvent(new s.w.MouseEvent('dblclick', { bubbles: true })); e.dispatchEvent(new s.w.FocusEvent('focusin', { bubbles: true })); (e.querySelector('p, li') || e).textContent = text;
  e.dispatchEvent(new s.w.Event('input', { bubbles: true })); e.dispatchEvent(new s.w.FocusEvent('focusout', { bubbles: true })); e.dispatchEvent(new s.w.Event('blur')); return true;
}
const save = async s => { W(s, '#rv-err').textContent = ''; W(s, '#rv-save').click(); await until(() => /Saved and compiled|did not compile|not saved|nothing was saved/i.test(msg(s)) && !W(s, '#rv-save').disabled); };
const open = async (s, i = 0) => { if (!win(s)) { s.press(/^Edit slides/); await until(() => win(s)); } items(s)[i].click(); await until(() => W(s, '#rv-save')); await wait(20); return items(s)[i].dataset.id; };
const done = async s => { W(s, '#rv-close').click(); await wait(30); await until(() => !root(s).querySelector('#d2m-build').disabled); };
const texIn = (z, id) => z.z.file(`${id}/${id}.tex`).async('string'), pdfTitle = async (z, id) => (await PDFDocument.load(await z.z.file(`${id}/${id}.pdf`).async('uint8array'), { updateMetadata: false })).getTitle();
const zipOf = async s => { s.press(/^Save (MT|any)/); const f = s.saved.pop(); return f && { z: await JSZip.loadAsync(await f.blob.arrayBuffer()) }; };
const built = async (o = {}) => { const s = page({ marked: true, ...o }); await s.run(); return s; };
const again = async (s, o = {}) => { const store = Object.fromEntries(Object.keys(s.w.localStorage).map(k => [k, s.w.localStorage.getItem(k)])); return built({ storage: store, ...o }); };

const kept = s => JSON.parse(s.w.localStorage.getItem(Object.keys(s.w.localStorage).find(k => k.startsWith(`d2m-pc-edits:${SID}`)) || '') || '{}');
const gate = () => { let go; const p = new Promise(r => { go = r; }); return { p, go }; }, names = s => s.buttons().map(s.text);
const idsOf = async z => presentation(await z.z.file(`${SID}.xml`).async('string'));
const pick = async (s, id = '563108023125', which = 0) => { [...win(s).querySelectorAll('#rv-ed button')].filter(b => /Change picture/.test(b.textContent)).at(which).click(); W(s, '#rv-pid').value = id; W(s, '#rv-pfind').click(); await until(() => !W(s, '#rv-puse').disabled || W(s, '#rv-pwhy').textContent.length > 20); const can = !W(s, '#rv-puse').disabled; W(s, '#rv-puse').click(); await wait(30); return can; };
const deckWith = async (file, edit) => { const z = await JSZip.loadAsync(require('fs').readFileSync(path.join(__dirname, 'fixtures/deck-package.pptx'))); z.file(file, edit(await z.file(file).async('string'))); return z.generateAsync({ type: 'nodebuffer' }); };
const S1 = '101010101010', S2 = '202020202020', T = n => `EG_G04_T1_English_S${n}_Regular`;
const batchOf = async (o1 = {}, o2 = {}) => { const b = await batchPage([{ sid: S1, title: T('06'), marked: true, ...o1 }, { sid: S2, title: T('08'), marked: true, ...o2 }]); await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids')); b.okPress('ids'); await b.ended(); return b; };
const rowZip = async (b, k = 1) => { b.s.saved.length = 0; b.rowPress(k, /^Save MT/); const f = b.s.saved.pop(); if (!f) return ''; const z = await JSZip.loadAsync(await f.blob.arrayBuffer()); return (await Promise.all(Object.keys(z.files).filter(n => /\.tex$/.test(n)).map(n => z.file(n).async('string')))).join('\n'); };
const again8111 = async z => { const o = new JSZip(); for (const [n, f] of Object.entries(z.z.files)) o.file(n.replace(/8000/g, '8111'), /\.(xml|tex)$/.test(n) ? (await f.async('string')).replace(/"8000/g, '"8111').replace(/\{8000/g, '{8111') : await f.async('uint8array')); return o.generateAsync({ type: 'nodebuffer' }); };

const SCENARIOS = {
  async 'one word changed'() {
    const s = await built(), z0 = await zipOf(s), xml0 = await z0.z.file(`${SID}.xml`).async('string'), ids = presentation(xml0), asked = s.asked.length, wrote = writes(s).length;
    s.press(/^Edit slides/); await until(() => win(s));
    ok('the window lists the teaching slides, in the package\'s order, with their pages', items(s).map(i => i.dataset.id).join() === ids.filter((x, i) => i > 1 && i < ids.length - 1).join() && items(s).every(i => /^blob:/.test(i.querySelector('img').src)), items(s).map(i => i.dataset.id), ids);
    ok('no session ID box; the questions are listed too', W(s, '#rv-sidin').hidden && W(s, '#rv-go').hidden && !!win(s).querySelector('.item.q'));
    for (const [i] of items(s).entries()) { s.jobs.length = 0; const id = await open(s, i), was = W(s, '#rv-pv').src, t = type(s, `Zebra${i}`); await save(s);
      ok(`slide ${i + 1}: changed, made by the helper, its new page shown`, t && /Saved and compiled/.test(msg(s)) && s.jobs.length === 1 && s.jobs[0].id === id && s.jobs[0].tex.includes(`Zebra${i}`) && W(s, '#rv-pv').src !== was, t, msg(s), s.jobs.map(j => j.tex.slice(-900))); }
    ok('nothing went to the Session tool, no new ID was asked for', writes(s).length === wrote && !s.calls.some(c => /new-session/.test(c)) && s.asked.length === asked, writes(s));
    ok('the files from before can\'t be saved any more', !s.buttons().some(b => /^Save/.test(s.text(b))), s.buttons().map(s.text));
    ok('the list for the deck says what was changed', /Correct the deck too/.test(s.text(W(s, '#rv-fixbar'))) && /now: .*Zebra0/.test(W(s, '#rv-fixbar pre').textContent), W(s, '#rv-fixbar').textContent);
    let tutors; const ta = s.w.D2MTutors.assemble; s.w.D2MTutors.assemble = async o => { tutors = o.slides; return ta(o); };
    await done(s); const z = await zipOf(s);
    ok('closing the window makes the package again: the same XML, the edited slides', z && await z.z.file(`${SID}.xml`).async('string') === xml0, tail(s));
    if (z) for (const [i, id] of ids.slice(2, -1).entries()) { const t = await texIn(z, id); ok(`… slide ${i + 1}: LaTeX and page belong together`, t.includes(`Zebra${i}`) && await pdfTitle(z, id) === textHash(t)); }
    const pdf = await s.pdf(); ok('… and the tutors\' PDF', !!pdf && s.said(/correct the deck too/), tail(s));
    ok('… made from the edited pages', tutors && ids.slice(2, -1).every((id, i) => new RegExp(`Zebra${i}`).test(tutors.get(id).tex)));
  },
  async 'not saved when it is wrong'() {
    const s = await built(), id = await open(s); let how = 'error'; const pv = W(s, '#rv-pv').src;
    s.o.helper = () => how === 'error' ? { ok: false, error: 'Undefined control sequence', log: 'x' } : how === 'off' ? { ok: true, pdf: '', boxes: { pages: 1, width: 600, height: 400, letters: [['a', 700, 10, 720, 20]], pictures: 0, outside: { left: 0, right: 120, top: 0, below: 0 } }, warnings: [] } : null;
    type(s, 'Broken'); await save(s); ok('LaTeX stops → not saved, the reason is shown, the page stays', /Undefined control/.test(s.text(W(s, '#rv-err'))) && W(s, '#rv-pv').src === pv, s.text(W(s, '#rv-err')));
    how = 'off'; await save(s); ok('text off the slide → not saved', /runs off the slide/.test(s.text(W(s, '#rv-err'))), s.text(W(s, '#rv-err')));
    ok('… the files are still the good ones', s.buttons().some(b => /^Save MT/.test(s.text(b))) && !kept(s)[id]);
    let asked = 0; s.w.confirm = () => { asked++; return false; }; W(s, '#rv-close').click(); ok('closing with an unsaved change asks first', asked === 1 && !!win(s)); s.w.confirm = () => true; how = ''; s.jobs.length = 0;
    await done(s); ok('… nothing saved → nothing is made again', !s.jobs.length && s.buttons().some(b => /^Save MT/.test(s.text(b))));
  },
  async 'undo save and the deck\'s slide'() {
    const s = await built(), z0 = await zipOf(s), id = await open(s), t0 = await texIn(z0, id); type(s, 'Zebra'); await save(s);
    W(s, '#rv-restore').click(); await until(() => /as it was when you opened/.test(msg(s))); await done(s); let z = await zipOf(s); ok('Undo save → the slide as it was, no edit kept', z && await texIn(z, id) === t0 && !Object.keys(kept(s)).length, tail(s));
    await open(s); type(s, 'Zebra'); await save(s); await done(s);
    const n = await again(s); let zn = await zipOf(n); ok('built again in a new page → the edit is used', zn && (await texIn(zn, id)).includes('Zebra'), tail(n));
    await open(n); ok('… it says so, and offers the deck\'s slide', /Edited here/.test(items(n)[0].textContent) && !!W(n, '#rv-deck')); W(n, '#rv-deck').click(); await until(() => !/Edited here/.test(items(n)[0].textContent)); await done(n); zn = await zipOf(n);
    ok('Use the deck\'s slide → the deck\'s slide, the edit is gone', zn && await texIn(zn, id) === t0 && !Object.keys(kept(n)).length, tail(n));
  },
  async 'the deck changed since'() {
    const s = await built(), id = await open(s), title = items(s)[0].querySelector('.cap span').textContent; type(s, 'Zebra'); await save(s); await done(s);
    const n = +title.split('.')[0];
    await changed(`ppt/slides/slide${n}.xml`, 'deck-package.pptx', x => x.replace(/(<a:t>)([^<]{12,})(<\/a:t>)(?![\s\S]*<a:t>[^<]{12,}<\/a:t>)/, '$1$2 again$3'), async deck => {
      const m = await again(s, { deck }), z = await zipOf(m); ok('the deck\'s slide wins, said with its number, the edit is gone', z && !(await texIn(z, id)).includes('Zebra') && m.said(new RegExp(`Slide ${n} was changed in the deck after it was edited here`)) && !Object.keys(kept(m)).length, tail(m)); });
    const m = await again(s, { meta: { metasession_title: 'Session 21: A Better Title' } }), z = await zipOf(m); ok('only the session\'s title changed → the edit stays, with the new title', z && /Zebra/.test(await texIn(z, id)) && /A Better Title/.test(await texIn(z, id)), tail(m));
    const k = await again(s, { helper: j => /Zebra/.test(j.tex) ? { ok: false, error: 'Undefined control sequence', log: 'x' } : null }), zk = await zipOf(k);
    ok('an edit that no longer compiles → said, the deck\'s slide is in the package, the edit is kept', zk && !(await texIn(zk, id)).includes('Zebra') && k.said(new RegExp(`Slide ${n}: the edit made here can't be used`)) && /Zebra/.test(JSON.stringify(kept(k))), tail(k));
  },
  async 'after Stop'() {
    const s = await built(), real = s.w.D2MPackage.assemble; await open(s, 1); type(s, 'Zebra'); await save(s);
    s.w.D2MPackage.assemble = async (...a) => { s.$('d2m-stop').click(); return real(...a); }; await done(s); s.w.D2MPackage.assemble = real;
    ok('Stop while the files are made again: no files, Edit slides and Make the files again are there', !names(s).some(n => /^Save/.test(n)) && ['Make the files again', 'Edit slides'].every(n => names(s).includes(n)), names(s), tail(s));
    await open(s, 1); ok('… a picture can still be looked up', await pick(s), W(s, '#rv-pwhy') && W(s, '#rv-pwhy').textContent); type(s, 'Yak'); await save(s); ok('… and the slide saved', /Saved and compiled/.test(msg(s)), msg(s), s.text(W(s, '#rv-err'))); await done(s); ok('… then the files are made', names(s).some(n => /^Save MT/.test(n)), names(s));
    await open(s, 0); type(s, 'Emu'); await save(s); s.w.D2MPackage.assemble = async () => { throw new Error('no memory'); }; await done(s);
    ok('it fails → the reason, no question, a button to do it again', s.said(/no memory/) && !names(s).some(n => /^(Retry|Save)/.test(n)) && names(s).includes('Make the files again'), names(s), tail(s));
    s.w.D2MPackage.assemble = real; s.press(/^Make the files again/); await until(() => names(s).some(n => /^Save MT/.test(n))); ok('… which makes them', (await Promise.all((await idsOf(await zipOf(s))).map(async (id, i, a) => texIn(await zipOf(s), id)))).some(t => /Emu/.test(t)));
  },
  async 'a save belongs to its window'() {
    const s = await built(); s.w.confirm = () => true; s.press(/^Preview all/); const v = s.views.at(-1), id = await open(s, 0); type(s, 'Zebra'); let g = gate(); s.o.helper = async j => { if (/Zebra/.test(j.tex)) await g.p; return null; };
    W(s, '#rv-save').click(); await wait(40); const w1 = win(s); v.document.querySelectorAll('[data-edit]')[1].click(); await wait(40); ok('Edit in the preview while a slide is saved → waits, the window stays on it', win(s) === w1 && items(s)[0].classList.contains('on'));
    s.w.localStorage.setItem('session-builder.last-active-session-id', SID); s.o.draft = { sid: SID }; root(s).querySelector('#d2m-review').click(); await wait(40); ok('Check & edit slides while a slide is saved → waits', win(s) === w1 && W(s, '#rv-list .item'));
    const n = s.asked.length; root(s).querySelector('#d2m-local').click(); await wait(40); ok('Build on this PC while a slide is saved → waits', !root(s).querySelector('#d2m-build').disabled && s.said(/window is still saving/), tail(s));
    g.go(); await until(() => /Saved and compiled/.test(msg(s))); await done(s); const z = await zipOf(s); ok('… the edit is in the files', z && /Zebra/.test(await texIn(z, id)), tail(s));
    // a picture that is still downloaded
    await open(s, 1); g = gate(); s.o.photo = async () => { await g.p; return { ok: true, bytes: new Uint8Array([255, 216, 255, 9]).buffer, ext: 'jpg' }; }; await pick(s, '999999999999'); W(s, '#rv-save').click(); await wait(40); const w2 = win(s);
    root(s).querySelector('#d2m-review').click(); await wait(40); g.go(); await wait(150); ok('a changed picture never goes to the Session tool', win(s) === w2 && !s.calls.some(c => /slide-widget/.test(c)), s.calls.filter(c => /slide-widget/.test(c)));
    await done(s); await open(s, 0); type(s, 'Late'); s.w.__d2mPc.outdated = 1; root(s).querySelector('#d2m-dryrun').click(); await until(() => !root(s).querySelector('#d2m-build').disabled); await save(s); ok('a slide of an earlier build is refused, said', /built again|checked again/.test(s.text(W(s, '#rv-err'))), s.text(W(s, '#rv-err')), msg(s));
  },
  async 'a picture of the same kind'() {
    const photo = x => ({ ok: true, bytes: new TextEncoder().encode('JPG' + x).buffer, ext: 'jpg' }), s = await built({ photo }), id = await open(s, 1), t0 = await texIn(await zipOf(s), id);  // the last picture is a JPG before and after: the LaTeX stays the same
    const pics = async p => { const z = await zipOf(p); return z ? Promise.all(Object.keys(z.z.files).filter(n => n.startsWith(`${id}/`) && /_fig/.test(n)).sort().map(n => z.z.file(n).async('string'))) : []; }, was = await pics(s);
    await pick(s, '999999999999', -1); await save(s); ok('saved, it is an edit: the badge and the list have it', /Edited here/.test(items(s)[1].textContent) && /now: 999999999999/.test(W(s, '#rv-fixbar pre').textContent), items(s)[1].textContent, W(s, '#rv-fixbar pre').textContent);
    await done(s); ok('… the LaTeX is the same, the package has the new picture', await texIn(await zipOf(s), id) === t0 && (await pics(s)).includes('JPG999999999999') && was.length === (await pics(s)).length, await pics(s));
    await s.run(); ok('built again in the same page → the new picture', (await pics(s)).includes('JPG999999999999'), await pics(s)); const n = await again(s, { photo }); ok('… and in a new page', (await pics(n)).includes('JPG999999999999'), await pics(n));
    const jobs = s.jobs.length; await open(s, 1); W(s, '#rv-deck').click(); await until(() => !/Edited here/.test(items(s)[1].textContent)); await done(s); ok('the deck\'s slide → the deck\'s pictures', (await pics(s)).join() === was.join(), await pics(s), jobs);
  },
  async 'which edit is used'() {
    const s = await built(), id = await open(s, 1); type(s, 'A cube has six faces Zebra'); await save(s); await done(s);
    const m = page({ marked: true, storage: Object.fromEntries(Object.keys(s.w.localStorage).map(k => [k, s.w.localStorage.getItem(k)])), undecoded: true }); await m.run(); ok('the library doesn\'t answer once → the edit is not lost', !m.said(/changed in the deck after/) && /Zebra/.test(JSON.stringify(kept(m))), tail(m));
    const size = x => x.replace(/(<p:pic>[\s\S]*?<a:ext cx=")(\d+)(" cy=")(\d+)/g, (q, a, w, b, h) => a + Math.round(w / 2) + b + Math.round(h / 2)), side = x => x.replace(/(<p:pic>[\s\S]*?<a:off x=")(\d+)/g, (q, a, x0) => a + (+x0 + 300000));
    for (const [what, f] of [['smaller', size], ['moved sideways', side]]) { const k = await again(s, { bytes: await deckWith('ppt/slides/slide5.xml', f) }); ok(`a picture ${what} in the deck → the deck's slide, said`, k.said(/Slide 5 was changed in the deck after/) && !/Zebra/.test(await texIn(await zipOf(k), id)), tail(k)); }
    const z = await zipOf(s), store = Object.fromEntries(Object.keys(s.w.localStorage).map(x => [x, s.w.localStorage.getItem(x)])), fromTool = async p => { let u = 0; await p.run((t, q) => !u && (u = 1) && q.press(/IDs of the package in the Session tool/i)); };
    const copy = page({ marked: true, storage: store, url: 'https://docs.google.com/presentation/d/1COPYDECKxxxxxxxxxxxxxxxxxxxxxxx/edit', bytes: await deckWith('ppt/slides/slide5.xml', x => x.replace(/(<a:t>)(?!slide|question|layout)([^<:]{6,})(<\/a:t>)/, '$1$2 now$3')), exported: await z.z.generateAsync({ type: 'nodebuffer' }) }); await fromTool(copy);
    const o = page({ marked: true, storage: Object.fromEntries(Object.keys(copy.w.localStorage).map(x => [x, copy.w.localStorage.getItem(x)])) }); await o.run(); ok('a copy of the deck doesn\'t touch the first deck\'s edits', /Zebra/.test(await texIn(await zipOf(o), id)), tail(o));
    s.o.exported = await again8111(z); await fromTool(s); const z2 = await zipOf(s), id2 = id.replace(/^8000/, '8111'); ok('the slides get other IDs → the edit goes with its slide', z2 && /Zebra/.test(await texIn(z2, id2)) && !new RegExp(id).test(await texIn(z2, id2)) && Object.keys(kept(s)).join() === id2, z2 && Object.keys(kept(s)), tail(s));
    const gone = await again(s, { bytes: await deckWith('ppt/slides/slide5.xml', x => x.replace('slide_id: new', 'slide_id: new').replace(/(<a:t>)(?!slide|question|layout)([^<:]{6,})(<\/a:t>)/, '$1$2 now$3')) }); ok('… and is taken out when that slide changes, said', gone.said(/was changed in the deck after/), tail(gone));
  },
  async 'every view'() {
    const s = await built(); await open(s, 0); type(s, 'Zebra'); let asked = 0; s.w.confirm = () => { asked++; return false; }; W(s, '#rv-free').click(); await until(() => W(s, '#rv-arr')); await wait(20); items(s)[1].click(); ok('typed, then Edit freely, then another slide → asks first', asked === 1 && /Zebra/.test(W(s, '#rv-area').textContent), asked);
    s.w.confirm = () => true; await save(s); ok('… saved: the list has the words', /now: .*Zebra/.test(W(s, '#rv-fixbar pre').textContent), W(s, '#rv-fixbar pre').textContent);
    const bytes = await deckWith('ppt/slides/slide5.xml', x => x.replace('<a:p><a:r><a:t>slide_id: new</a:t></a:r></a:p>', '<a:p><a:r><a:t>slide_id: new</a:t></a:r></a:p><a:p><a:r><a:t>layout: cards_grid</a:t></a:r></a:p>')), l = await built({ bytes }), t0 = await zipOf(l), id = await open(l, 1);
    ok('a layout slide', !!W(l, '#rv-lay')); type(l, 'Zebra'); await save(l); await open(l, 0); await open(l, 1); ok('Use the deck\'s slide can be pressed in the layout view', W(l, '#rv-deck') && !W(l, '#rv-deck').disabled); W(l, '#rv-codeview').click(); await wait(20); ok('… and in the code view', W(l, '#rv-code') && !W(l, '#rv-deck').disabled);
    W(l, '#rv-deck').click(); await until(() => !/Edited here/.test(items(l)[1].textContent)); await done(l); ok('… and it does it', await texIn(await zipOf(l), id) === await texIn(t0, id));
    await open(l, 0); type(l, 'Zebra'); l.o.helper = () => ({ ok: false, error: 'The helper is not running on this PC.' }); await save(l); ok('the helper is stopped → not called a slide that doesn\'t compile', /not saved/i.test(msg(l)) && !/did not compile/.test(msg(l)), msg(l));
    ok('no text sends the person to the Session tool', !/Session tool/.test(W(l, '#rv-ed').textContent), (W(l, '#rv-ed').textContent.match(/.{60}Session tool.{40}/) || [])[0]);
  },
  async 'the list in plain words'() {
    const s = await built(), id = await open(s, 0); s.w.__d2mPc.load(id); type(s, 'Zebra'); await save(s); s.w.__d2mPc.changes(id, [['text', 'text “x”', 'See \\textcolor[HTML]{0072B4}{the \\textbf{big} street}. 5\\% / Go', 'See \\textcolor[HTML]{0072B4}{the road}.']]);
    const c = s.w.__d2mPc.list()[0].changes.at(-1); ok('no code of colours and bold in it', c[2] === 'See the big street. 5% / Go' && c[3] === 'See the road.', c); s.w.__d2mPc.changes(id, [['format', 'text “x”', 'a', '\\textcolor[HTML]{0072B4}{a}']]); ok('… only when just the format was changed', /textcolor/.test(s.w.__d2mPc.list()[0].changes.at(-1)[3]));
    await done(s); s.press(/^Preview all/); const caps = [...s.views.at(-1).document.querySelectorAll('.cap')].map(x => x.textContent); ok('the preview names a question\'s role in words', !caps.some(x => /_/.test(x)) && caps.some(x => /· [A-Z][a-z]+( [a-z]+)* · \d{12}/.test(x)), caps.filter(x => /_/.test(x)).slice(0, 3));
  },
  async 'an edit that can\'t be used'() {
    const s = await built(), id = await open(s, 0); type(s, 'Zebra'); await save(s); await done(s); const k = await again(s, { helper: j => /Zebra/.test(j.tex) ? { ok: false, error: 'Undefined control sequence', log: 'x' } : null });
    await open(k, 0); ok('the window says so on the slide, and lists what the edit was', /Edit not used/.test(items(k)[0].querySelector('.badge').textContent) && /not in the files/i.test(W(k, '#rv-fixbar pre').textContent) && /Zebra/.test(W(k, '#rv-fixbar pre').textContent), W(k, '#rv-fixbar').textContent);
    type(k, 'Yak'); await save(k); ok('… saved again: the list has only what is in the slide', /Yak/.test(W(k, '#rv-fixbar pre').textContent) && !/Zebra/.test(W(k, '#rv-fixbar pre').textContent) && /Edited here/.test(items(k)[0].textContent), W(k, '#rv-fixbar pre').textContent);
    await open(k, 1); await open(k, 0); type(k, 'Emu'); await save(k); W(k, '#rv-restore').click(); await until(() => /as it was when you opened/.test(msg(k))); ok('Undo save → the list as it was too', /Yak/.test(W(k, '#rv-fixbar pre').textContent) && !/Emu|put back/.test(W(k, '#rv-fixbar pre').textContent), W(k, '#rv-fixbar pre').textContent);
  },
  async 'browser full'() {
    const s = await built(), id = await open(s), set = s.w.Storage.prototype.setItem; s.w.Storage.prototype.setItem = function (k, v) { if (/pc-edits/.test(k)) throw new Error('full'); return set.call(this, k, v); };
    type(s, 'Zebra'); await save(s); ok('the edit is in the files, and it is said that it is not kept', s.said(/browser is full: the edit is in these files/), tail(s)); await done(s); const z = await zipOf(s); ok('… it is', z && (await texIn(z, id)).includes('Zebra'));
    const set2 = set; const m = await built(), id2 = await open(m); type(m, 'Zebra'); await save(m); await done(m); m.w.Storage.prototype.setItem = function (k, v) { if (/pc-edits/.test(k)) throw new Error('full'); return set2.call(this, k, v); };
    await open(m); type(m, 'Yak'); await save(m); ok('a second edit that can\'t be kept: said in the window, and the first one doesn\'t come back', /browser is full/.test(msg(m)) && !/Zebra/.test(JSON.stringify(kept(m))), msg(m), JSON.stringify(kept(m)).slice(0, 200)); await done(m); await m.run(); ok('… nor in the next build', !/Zebra/.test(await texIn(await zipOf(m), id2)));
    const h = await built(), id3 = await open(h); let writes3 = 0; h.w.Storage.prototype.setItem = function (k, v) { if (/pc-edits/.test(k) && ++writes3 > 1 && /"changes":\[\[/.test(v)) throw new Error('full'); return set2.call(this, k, v); };
    type(h, 'Zebra'); await save(h); ok('only the list for the deck doesn\'t fit → the edit is kept', kept(h)[id3] && /Zebra/.test(kept(h)[id3].body), Object.keys(kept(h)), writes3);
    ok('the slide IDs are still kept', Object.keys(s.w.localStorage).some(k => /^d2m-pkg:/.test(k)));
  },
  async 'an older helper'() {
    const s = await built({ oldHelper: true }); await open(s); ok('it is said why no page is shown', /helper on this computer is an older one/.test(W(s, '#rv-list').textContent) && !win(s).querySelector('img[src=""]'), W(s, '#rv-list').textContent.slice(0, 300));
    type(s, 'Zebra'); await save(s); ok('… a slide can still be saved', /Saved and compiled/.test(msg(s)), msg(s)); await done(s);
    s.press(/^Preview all slides/); ok('… and the preview says it too', /older/.test(s.views.at(-1).document.body.textContent) && !s.views.at(-1).document.querySelector('img[src=""]'));
  },
  async 'preview'() {
    const s = await built(); s.press(/^Preview all slides/); const v = s.views.at(-1), pages = [...v.document.querySelectorAll('.page')];
    ok('every page of the session, questions as drawn', pages.length === 8 + s.drawn.length && pages.every(p => /^blob:/.test(p.querySelector('img').src)), pages.length, s.drawn.length);
    const e = [...v.document.querySelectorAll('[data-edit]')]; ok('Edit on the teaching slides only', e.length === 5, e.length); e[1].click(); await until(() => win(s) && W(s, '#rv-save')); ok('… opens that slide', !!win(s) && items(s).findIndex(i => i.classList.contains('on')) === 1);
    const d = page({ marked: true }); let said = ''; d.o.draw = () => { if (!said) { d.press(/^Edit slides/); said = tail(d).join(); } }; await d.run(); ok('Edit slides while the tutors\' PDF is made → says to wait', /Wait until the tutors' PDF/.test(said), said);
  },
  async 'batch: one deck\'s slides'() {
    const S1 = '101010101010', S2 = '202020202020', T = n => `EG_G04_T1_English_S${n}_Regular`, b = await batchPage([{ sid: S1, title: T('06'), marked: true }, { sid: S2, title: T('08'), marked: true }]);
    await b.checkAll(); await b.build(); await b.until(() => b.okBlock('ids')); b.okPress('ids'); await b.ended(); const s = b.s, press = re => b.rowPress(1, re);
    ok('a finished deck offers both', b.rowButtons(1).some(x => /^Edit slides/.test(s.text(x))) && b.rowButtons(1).some(x => /^Preview all slides/.test(s.text(x))), b.rowButtons(1).map(s.text));
    press(/^Preview all/); ok('Preview all slides opens', b.frames[1].views.length === 1 || s.views.length === 1);
    press(/^Edit slides/); await until(() => win(s)); await open(s); b.frames[1].jobs.length = 0; type(s, 'Zebra'); await save(s);
    ok('saved by that deck\'s frame', /Saved and compiled/.test(msg(s)) && b.frames[1].jobs.length === 1 && !s.jobs.length, msg(s), s.text(W(s, '#rv-err')));
    ok('its old files are gone at once, the other deck\'s are not', !b.rowButtons(1).some(x => /^Save/.test(s.text(x))) && b.rowButtons(2).some(x => /^Save MT/.test(s.text(x))) && /Slides edited/.test(b.cell(1)), b.cell(1));
    let shown = ''; const jobs2 = b.frames[2].jobs.length; W(s, '#rv-close').click(); await until(() => { shown += b.cell(1); return /^Built/.test(b.cell(1)); });
    ok('Back to batch → that deck\'s files are made again, only that one\'s', /Making the files again/.test(shown) && /VALID/.test(b.cell(1)) && b.frames[2].jobs.length === jobs2 && /1 slide was edited here/.test(b.detail(1)), b.cell(1), b.detail(1));
    press(/^Save MT/); const f = s.saved.pop(), z = f && await JSZip.loadAsync(await f.blob.arrayBuffer()); ok('… with the edit', !!z && (await Promise.all(Object.keys(z.files).filter(n => /\.tex$/.test(n)).map(n => z.file(n).async('string')))).some(t => t.includes('Zebra')));
    press(/^Edit slides/); await until(() => win(s)); await open(s, 1); type(s, 'Yak'); await save(s); const w1 = b.frames[1].w, v = w1.D2MPackage.assemble; w1.D2MPackage.assemble = async () => { throw new Error('no memory'); }; W(s, '#rv-close').click();
    ok('it fails → the row says why and doesn\'t wait for anybody', await until(() => /^Stopped/.test(b.cell(1))) && /no memory/.test(b.detail(1)) && /edits are kept/.test(b.detail(1)), b.cell(1), b.detail(1));
    w1.D2MPackage.assemble = v; ok('… Edit slides is still there', press(/^Edit slides/) && await until(() => win(s))); await open(s, 1); type(s, 'Yaks'); await save(s); W(s, '#rv-close').click(); ok('… and it can be made again', await until(() => /^Built/.test(b.cell(1))), b.cell(1), b.detail(1));
  },
  async 'batch: edited through Show'() {
    const b = await batchOf(), s = b.s, f = b.frames[1]; b.R.querySelector('[data-k="1"] .bt-show, .bt-show').click(); await wait(20); await open(f, 0); type(f, 'Zebra'); await save(f);
    ok('the row lets go of its old files at once', !b.rowButtons(1).some(x => /^Save/.test(s.text(x))) && /Slides edited/.test(b.cell(1)), b.cell(1)); W(f, '#rv-close').click(); await until(() => /^Built/.test(b.cell(1)) && b.rowButtons(1).some(x => /^Save tutors/.test(s.text(x))));
    ok('… and gets the new ones', /Zebra/.test(await rowZip(b)), b.cell(1));
    await f.run(); await wait(60); b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s, 0); type(s, 'Yak'); await save(s); ok('built again in its own panel, then edited from the row: the old files go', !b.rowButtons(1).some(x => /^Save/.test(s.text(x))), b.cell(1), b.rowButtons(1).map(s.text));
    W(s, '#rv-close').click(); await until(() => /^Built/.test(b.cell(1)) && b.rowButtons(1).some(x => /^Save tutors/.test(s.text(x)))); ok('… and the new ones come', /Yak/.test(await rowZip(b)), b.cell(1));
  },
  async 'batch: other buttons meanwhile'() {
    const b = await batchOf(), s = b.s, f = b.frames[1], say = () => b.text('#bt-msg'); b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s, 0); type(s, 'Zebra'); let g = gate(); f.o.helper = async () => { await g.p; return null; }; W(s, '#rv-save').click(); await wait(40);
    b.q('#bt-read').click(); b.q('#bt-check').click(); b.R.querySelector('.bt-recheck').click(); await wait(200); ok('Read, Check all and Re-check wait while slides are edited', s.w.document.querySelectorAll('iframe').length === 2 && /editing window/.test(say()) && !/Checking|Reading/.test(b.text('#bt-table')), say());
    g.go(); await until(() => /Saved and compiled/.test(msg(s))); f.o.helper = null; g = gate(); const real = f.w.D2MPackage.assemble; f.w.D2MPackage.assemble = async (...a) => { await g.p; return real(...a); }; W(s, '#rv-close').click(); await wait(40);
    b.q('#bt-read').click(); b.q('#bt-check').click(); await wait(150); ok('… and while the files are made again', s.w.document.querySelectorAll('iframe').length === 2 && /made again/.test(say()) && /Making the files again/.test(b.cell(1)), say(), b.cell(1));
  },
  async 'batch: Stop, then a failure'() {
    const b = await batchOf(), s = b.s, f = b.frames[1], real = f.w.D2MPackage.assemble, g = gate(); b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s, 0); type(s, 'Zebra'); await save(s); f.w.D2MPackage.assemble = async (...a) => { await g.p; return real(...a); }; W(s, '#rv-close').click(); await wait(40);
    const stop = b.R.querySelector('[data-k="1"] .bt-stop'); ok('its row has Stop', !!stop); if (stop) stop.dispatchEvent(new b.w.MouseEvent('mousedown', { bubbles: true, button: 0 })); g.go(); await until(() => /^Stopped/.test(b.cell(1)), 4000); ok('… which stops it, the edits are kept', /edits are kept/.test(b.detail(1)), b.cell(1), b.detail(1));
    const rep = () => JSON.parse(s.w.localStorage.getItem('d2m-batch-report') || '{}').rows.find(r => r.session_id === S1); ok('the report says it too', rep().status === 'Stopped', rep());
    f.w.D2MPackage.assemble = async () => { throw new Error('no memory'); }; b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s, 0); type(s, 'Yak'); await save(s); W(s, '#rv-close').click(); await until(() => /no memory/.test(b.detail(1)), 3000); ok('a later failure gives its own reason, not the old Stop', /no memory/.test(b.detail(1)) && !/stopped by you/i.test(b.detail(1)), b.detail(1));
    f.w.D2MPackage.assemble = real; const ask = (k, slide) => b.w.dispatchEvent(new b.w.MessageEvent('message', { data: { __d2m: 'edit-slide', sid: S1, slide }, origin: b.w.location.origin, source: b.frames[k].w })); const second = f.w.__d2mPc.slides()[1].id;
    ask(2, second); await wait(40); ok('Edit in a preview: another deck\'s frame can\'t ask for this deck', !win(s)); ask(1, second); await until(() => win(s) && W(s, '#rv-save')); ok('… its own opens the slide', items(s)[1].classList.contains('on')); await open(s, 0); type(s, 'Emu'); await save(s); W(s, '#rv-close').click(); await until(() => /^Built/.test(b.cell(1)));
    ok('… and the end is a whole package again, in the report too', /Emu/.test(await rowZip(b)) && rep().status === 'Built on this PC', b.cell(1), rep());
  },
  async 'batch: a note that is over'() {
    const b = await batchOf(), s = b.s; b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s, 0); type(s, 'Zebra'); await save(s); W(s, '#rv-close').click(); await until(() => /^Built/.test(b.cell(1)));
    b.list[0].helper = b.frames[1].o.helper = j => /Zebra/.test(j.tex) ? { ok: false, error: 'Undefined control sequence', log: 'x' } : null; b.R.querySelector('.bt-recheck').click(); await wait(50); await b.until(() => !/Checking|Reading/.test([...b.R.querySelectorAll('.bt-status')].map(s.text).join())); await wait(100); await b.build(); await b.ended();
    ok('an edit that can\'t be used is on the row', /edit made here can't be used/.test(b.detail(1)), b.detail(1)); b.rowPress(1, /^Edit slides/); await until(() => win(s)); await open(s, 0); type(s, 'Yak'); await save(s); W(s, '#rv-close').click(); await until(() => /^Built/.test(b.cell(1))); ok('… until the slide is edited again', !/can't be used/.test(b.detail(1)), b.detail(1));
  },
};
(async () => {
  for (const [n, f] of Object.entries(SCENARIOS)) if (!only || new RegExp(only).test(n)) { console.log(`# ${n}`); try { await f(); } catch (e) { ok(`${n}: ran to the end`, false, e.stack); } }
  console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
})();
