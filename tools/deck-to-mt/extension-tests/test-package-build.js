// The package made on this PC: its XML (MMTValidate.buildXml), slide IDs, fixed slides and zip. No network, no helper.
//   node test-package-build.js ../extension
const fs = require('fs'), path = require('path');
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension'));
const deck = n => new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures', n)));
let fail = 0; const ok = (n, c, ...x) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fail++; if (x.length) console.log('     ', ...x); } };

const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const w = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only' }).window;
w.postMessage = data => setTimeout(() => w.dispatchEvent(new w.MessageEvent('message', { data, origin: w.location.origin, source: w })), 0);  // JSZip waits on it (as in test-skips.js)
Object.assign(w, { Response, TextEncoder, TextDecoder });
w.eval(fs.readFileSync(path.join(ext, 'mmt-validate.js'), 'utf8'));
if (fs.existsSync(path.join(ext, 'package-build.js'))) w.eval(fs.readFileSync(path.join(ext, 'package-build.js'), 'utf8'));
const M = w.MMTValidate, P = w.D2MPackage || {};

const A = '444455556666', B = '555566667777', NAME = 'EG_G04_T1_English_S21_Regular';
const META = { metasession_title: 'Session 21: Shapes Around Us', metasession_number: 21, metasession_type: 'Full Curriculum', metaclass_id: '768148626092', season: 2, academic_year: '26-27',
  grade: { title: 'Grade 4', url_text: '4' }, term: { id: '1' }, language: { iso_code: 'en' }, subject: { name: 'English' }, country: { iso_code: 'eg' } };
// the signed-in tools' answers (engine.js mmtFetch), for the questions the test decks use
function services({ one = false, emptyLists = false, meta = META, change = () => {} } = {}) {
  const qs = {}, asked = [];
  for (const [k, sec] of (one ? [[1, A]] : [[1, A], [2, B]])) for (let i = 1; i <= (one ? 24 : 19); i++) {
    const t = i % 2 ? 'mcq' : 'string', two = k === 1 && i === 4;
    qs[`7${k}${String(i).padStart(10, '0')}`] = { type: two ? [t, t] : [t], number_of_parts: two ? 2 : 1, section_id: sec, language: 'en', country: 'eg' };
  }
  change(qs);
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status });
  const fetchFn = async (u, init = {}) => {
    u = String(u); asked.push(u); let m;
    if (/\/metasessions\/\d+/.test(u)) return json({ success: true, data: meta });
    if (/\/questions\/metadata$/.test(u)) return json(JSON.parse(init.body).question_ids.map(String).filter(q => qs[q]).map(q => ({ question_id: q, ...qs[q] })));
    if ((m = /\/questions\/(\d{12})$/.exec(u))) return qs[m[1]] ? json({ question_id: m[1], ...qs[m[1]] }) : json({}, 404);
    if ((m = /\/sections\/(\d{12})$/.exec(u))) return json({ section_title: m[1] === A ? 'Shapes & Colors' : 'Sizes', section_type: 'regular', subject: 'English', subject_name: 'English', grade_url_text: '4', term_code: 't1',
      subject_language_iso_code: 'en', country_iso_code: 'eg', question_ids: emptyLists ? [] : Object.keys(qs).filter(q => qs[q].section_id === m[1]) });
    return json({ error: 'not found' }, 404);
  };
  return { fetchFn, asked };
}
const slideId = n => `3${String(n).padStart(11, '0')}`;
const TWO = { slides: Object.fromEntries([1, 2, 4, 5, 27, 28, 48, 49].map(n => [n, slideId(n)])), worksheets: { [A]: '900000000001', [B]: '900000000002' } };
const ONE = { slides: Object.fromEntries([1, 2, 4, 5, 31, 32].map(n => [n, slideId(n)])), worksheets: { [A]: '900000000001' } };
const parse = xml => new w.DOMParser().parseFromString(xml, 'application/xml');
const own = xml => [...parse(xml).querySelectorAll('slide')].filter(s => s.getAttribute('slide_category') === 'presentation').map(s => s.getAttribute('slide_id'));
const without = (o, k) => { const c = { ...o }; delete c[k]; return c; };

async function xmlTests() {
  const build = (file, svc, ids, o = {}) => M.buildXml(deck(file), { sessionId: '111122223333', name: NAME, fetchFn: svc.fetchFn, ids, ...o });
  let svc = services(), r = await build('deck-package.pptx', svc, TWO);
  ok('XML built, no errors', r.xml && !r.errors.length, r.errors);
  const x = r.xml || '<a/>';
  ok('every presentation slide has the ID given for its deck slide, in deck order', JSON.stringify(own(x)) === JSON.stringify(Object.values(TWO.slides)), own(x));
  ok('each worksheet has its section\'s ID', [...parse(x).querySelectorAll('section')].map(s => s.getAttribute('section_id') + s.querySelector('worksheet').getAttribute('worksheet_id')).join() === `${A}900000000001,${B}900000000002`);
  ok('the 12-digit service is never asked', !svc.asked.some(u => /12digit/.test(u)), svc.asked.filter(u => /12digit/.test(u)));
  ok('written as the Session tool writes it: declaration, <slide …/>, & escaped', x.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<metasession ') && !/><\/(slide|question)>/.test(x) && x.includes('<section_title>Shapes &amp; Colors</section_title>'));
  ok('the title is the session\'s, without “Session 21:”', parse(x).querySelector('metasession_title').textContent === 'Shapes Around Us');

  r = await build('deck-package.pptx', services(), { ...TWO, slides: without(TWO.slides, 5) });
  ok('a slide with no ID given → an error naming the slide, no XML', !r.xml && /slide 5\b/i.test(r.errors.join()), r.errors);
  r = await build('deck-package-one.pptx', services({ one: true }), ONE);
  ok('one section: built', r.xml && own(r.xml).length === 6, r.errors);
  r = await build('deck-package-one.pptx', services({ one: true }), { ...ONE, slides: without(ONE.slides, 31) });
  ok('one section: a slide without an ID never gets the worksheet\'s', !r.xml && /slide 31\b/i.test(r.errors.join()), r.errors);
  r = await build('deck-package-one.pptx', services({ one: true }), { ...ONE, worksheets: {} });
  ok('a worksheet with no ID given → an error naming the section, no XML', !r.xml && r.errors.length === 1 && r.errors[0].includes(A) && /worksheet ID/.test(r.errors[0]), r.errors);
  r = await build('deck-package.pptx', services(), { ...TWO, slides: { ...TWO.slides, 5: TWO.slides[4] } });
  ok('the same ID for two slides → an error, no XML', !r.xml && r.errors.length > 0, r.errors);

  r = await build('deck-package.pptx', services({ emptyLists: true }), TWO);
  ok('the Questions tool\'s empty section lists don\'t stop it', !!r.xml, r.errors);
  r = await build('deck-package.pptx', services({ emptyLists: true, change: q => { q['710000000005'].section_id = B; } }), TWO);
  ok('… but a question of another section does', !r.xml && /710000000005/.test(r.errors.join()), r.errors);
  r = await build('deck-package.pptx', services({ change: q => { delete q['710000000005']; } }), TWO);
  ok('a question missing in QMS → an error naming it, no XML', !r.xml && /710000000005/.test(r.errors.join()), r.errors);
  r = await build('deck-package.pptx', services({ meta: { ...META, metasession_title: 'Session 21: Shapes at Home' } }), TWO);
  ok('a title corrected since the last build is the one used', /<metasession_title>Shapes at Home</.test(r.xml || ''), r.errors);
  r = await build('deck-package.pptx', services({ meta: { ...META, metaclass_id: null } }), TWO);
  ok('a session without a class: metaclass_id of zeros, as in the exports', /metaclass_id="0{12}"/.test(r.xml || ''), r.errors);
}

// engine.js deckForMmt, as it is in the file: the deck without the tags MMT doesn't know
async function deckCopyTests() {
  const fn = /\n  async function deckForMmt[\s\S]*?\n  \}\n/.exec(fs.readFileSync(path.join(ext, 'engine.js'), 'utf8').replace(/\r\n/g, '\n'))[0];
  const deckForMmt = w.eval(`(() => { const deckStandIns = new Map(), deckUpdateSlides = null; ${fn}; return deckForMmt; })()`);
  const src = new w.Uint8Array(deck('deck-layouts.pptx'));
  const count = async b => { const z = await w.JSZip.loadAsync(b); let n = 0; for (const f of Object.keys(z.files)) if (/^ppt\/slides\/slide\d+\.xml$/.test(f)) n += (await z.file(f).async('string')).replace(/<[^>]+>/g, '').split(/layout\s*:/i).length - 1; return n; };
  ok('Check deck\'s copy keeps the layout: lines, as before', await deckForMmt(src) === src && await count(src) > 0);
  ok('the package\'s copy has none', await count(await deckForMmt(src, { layouts: true })) === 0);
}

// a deck as the panel reads it: pages in order; q = a question's slide
const SLIDES = ['title', 'toc', 'secA', 'a1', 'a2', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks'];
function deckOf(pages) {
  const WORDS = { a1: 'Shapes are everywhere around us', a2: 'A cube has six faces', b1: 'Big and small things in the kitchen', recap: 'You learned about shapes' }, text = p => ({ shapes: [[{ text: WORDS[p] || `words of ${p}` }]], tables: [] });
  const slides = pages.map((p, i) => ({ n: i + 1, pageId: 'g_' + p })), at = p => pages.indexOf(p) + 1, secs = { A: { sectionId: A }, B: { sectionId: B } };
  const pl = { sections: [secs.A, secs.B], fixed: ['title', 'toc', 'thanks'].map(k => ({ n: at(k), kind: k })), items: pages.flatMap((p, i) => {
    const n = i + 1; return /^[ab]\d/.test(p) ? [{ kind: 's', n, sec: secs[p[0].toUpperCase()], ...text(p) }] : p === 'recap' ? [{ kind: 's', n, recap: true, sec: null, ...text(p) }]
      : /^q/.test(p) ? [{ kind: 'q', n, slides: [n], role: { qx: 'example', qc: 'checkpoint' }[p] || 'practice', sec: secs[p[1].toUpperCase()] || secs.A }] : []; }) };
  return { pl, slides };
}
const fresh = (n, from = 1) => Array.from({ length: n }, (_, i) => String(500000000000 + from + i));
async function idTests() {
  const d = deckOf(SLIDES), want = P.wanted(d.pl, d.slides);
  let m = P.match(null, want);
  ok('first build: an ID for each of 7 slides and 2 worksheets, none for questions', m.missing === 9 && want.slides.map(s => s.n).join() === '1,2,4,5,8,10,11' && want.worksheets.join() === `${A},${B}`, m, want);
  const kept = P.fill(null, want, fresh(9)); m = P.match(kept, want);
  const first = m.ids;
  ok('second build of the same deck: none missing', m.missing === 0 && Object.keys(first.slides).join() === '1,2,4,5,8,10,11' && Object.keys(first.worksheets).length === 2 && new Set([...Object.values(first.slides), ...Object.values(first.worksheets)]).size === 9);
  const moved = deckOf(['title', 'toc', 'secA', 'a2', 'a1', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks']);
  m = P.match(kept, P.wanted(moved.pl, moved.slides));
  ok('two slides swapped: each keeps its ID', m.missing === 0 && m.ids.slides[4] === first.slides[5] && m.ids.slides[5] === first.slides[4]);
  const more = deckOf(['title', 'toc', 'secA', 'a1', 'a3', 'a2', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks']), w2 = P.wanted(more.pl, more.slides);
  m = P.match(kept, w2); ok('a slide added: exactly one missing', m.missing === 1);
  m = P.match(P.fill(kept, w2, fresh(1, 50)), w2); ok('… and only it gets the new ID', m.missing === 0 && m.ids.slides[5] === '500000000050' && m.ids.slides[4] === first.slides[4] && m.ids.slides[6] === first.slides[5]);
  const swap = deckOf(['title', 'toc', 'secA', 'a1', 'a9', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks']);
  m = P.match(kept, P.wanted(swap.pl, swap.slides)); ok('a slide replaced: the removed one\'s ID is not given to the new one', m.missing === 1);
  const noWs = deckOf(['title', 'toc', 'secA', 'a1', 'qx', 'secB', 'b1', 'qb', 'recap', 'thanks']); ok('a section without worksheet questions needs no worksheet ID', P.wanted(noWs.pl, noWs.slides).worksheets.join() === B);
  const chk = deckOf(['title', 'toc', 'secA', 'a1', 'qc', 'secB', 'b1', 'recap', 'thanks']); ok('a checkpoint question is a worksheet question', P.wanted(chk.pl, chk.slides).worksheets.join() === A);
  let threw = ''; try { const x = deckOf(SLIDES); x.slides[4].pageId = ''; P.wanted(x.pl, x.slides); } catch (e) { threw = e.message; }
  ok('a slide whose identity is not known → an error, not a guess', /slide 5\b/i.test(threw), threw);
  for (const [name, ids] of [['too few', fresh(8)], ['too many', fresh(10)], ['a repeated one', [...fresh(8), fresh(1)[0]]], ['a bad one', [...fresh(8), '12']]]) {
    let t = ''; try { P.fill(null, want, ids); } catch (e) { t = e.message; } ok(`IDs: ${name} → refused, nothing filled in`, !!t); }
  let t = ''; try { P.fill(kept, w2, [first.slides[4]]); } catch (e) { t = e.message; } ok('IDs: one that is already in use → refused', !!t);
  { const [a, b] = want.slides, half = { slides: { ...kept.slides }, worksheets: { ...kept.worksheets } }; delete half.slides[a.key]; delete half.slides[b.key]; half.slides.gone = kept.slides[b.key];
    const r = P.merge(half, { slides: { ...kept.slides, [want.slides[2].key]: '599999999999' }, worksheets: {} }, want);
    ok('IDs of an earlier package: only what is missing here, never one that belongs to another slide', r.n === 1 && r.kept.slides[a.key] === kept.slides[a.key] && !r.kept.slides[b.key] && r.kept.slides[want.slides[2].key] === kept.slides[want.slides[2].key], r.n); }

  P.keep('111122223333', 'deckX', kept);
  ok('kept in the browser by session and deck', JSON.stringify(P.kept('111122223333', 'deckX')) === JSON.stringify(kept) && P.kept('111122223333', 'other') === null && P.kept('999999999999', 'deckX') === null);

  // an earlier package of the session
  const z = new w.JSZip(), sl = id => `<slide slide_id="${id}" slide_category="presentation"/>`, ql = '<slide slide_id="710000000001.01" slide_category="question" question_id="710000000001.01"/>';
  const sheet = t => `\\begin{document}\n\\sessiontitle{Session 1: Some long title}\n\\slidestandalone{Shapes}{\n${t}\n}\\end{document}`;
  const TEX = { '01': '\\begin{document}\\SessionTitle{X}', '02': '\\slidestandalone{Table of Contents}{\\begin{slideToC}', '03': sheet('Shapes are \\textcolor[HTML]{0072B4}{every}where around us\\par\\vspace{6pt}'), '04': sheet('\\begin{minipage}[t]{0.3\\textwidth}\\textbf{A cube} has six faces\\end{minipage}\\includegraphics[width=0.4\\linewidth]{x.png}'), '05': sheet('Big and small things in the kitchen'), '06': sheet('Penguins swim all winter'), '08': sheet('You learned about shapes'), '09': '\\ThankYou{Thank You!}' };
  for (const [n, t] of Object.entries(TEX)) z.file(`6000000000${n}/6000000000${n}.tex`, t);
  const zipOf = async bIds => { z.file('111122223333.xml', `<?xml version="1.0" encoding="utf-8"?>\n<metasession metasession_id="111122223333">${sl('600000000001')}${sl('600000000002')}<section section_id="${A}">${sl('600000000003')}${ql}${sl('600000000004')}<worksheet worksheet_id="600000000011"/></section><section section_id="${B}">${bIds.map(sl).join('')}<worksheet worksheet_id="600000000012"/></section>${sl('600000000008')}${sl('600000000009')}</metasession>`); return z.generateAsync({ type: 'uint8array' }); };
  let r = await P.fromZip(await zipOf(['600000000005']), want, '111122223333'); m = P.match(r.kept, want);
  ok('from an earlier zip: every slide and worksheet its ID', m.missing === 0 && !r.unsure.length && Object.values(m.ids.slides).join() === '600000000001,600000000002,600000000003,600000000004,600000000005,600000000008,600000000009' && m.ids.worksheets[B] === '600000000012', m, r.unsure);
  r = await P.fromZip(await zipOf(['600000000005', '600000000006']), want, '111122223333'); m = P.match(r.kept, want);
  ok('… one slide more in that package: the others are still found', !r.unsure.length && m.missing === 0 && m.ids.slides[8] === '600000000005', r.unsure);
  const from = async pages => { const x = deckOf(pages), wa = P.wanted(x.pl, x.slides), f = await P.fromZip(await zipOf(['600000000005']), wa, '111122223333'); return { unsure: f.unsure.join(), ids: P.match(f.kept, wa).ids.slides }; };
  let q = await from(['title', 'toc', 'secA', 'a2', 'a1', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks']); ok('… slides that changed places keep their own IDs', !q.unsure && q.ids[4] === '600000000004' && q.ids[5] === '600000000003', q);
  q = await from(['title', 'toc', 'secA', 'a1', 'a9', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks']); ok('… a slide replaced: unsure, the old one\'s ID is not used', q.unsure === '5' && !q.ids[5] && q.ids[4] === '600000000003', q);
  const twice = z.file('600000000004/600000000004.tex'), was = await twice.async('string'); z.file('600000000004/600000000004.tex', TEX['03']);
  q = await from(['title', 'toc', 'secA', 'a1', 'a2', 'qa', 'secB', 'b1', 'qb', 'recap', 'thanks']); ok('… two slides with the same words in that package: not guessed', q.unsure === '4,5', q); z.file('600000000004/600000000004.tex', was);
  t = ''; try { await P.fromZip(await zipOf(['600000000005']), want, '222222222222'); } catch (e) { t = e.message; } ok('… another session\'s zip → refused', /111122223333|222222222222/.test(t), t);
  t = ''; try { await P.fromZip(new w.Uint8Array([1, 2, 3]), want, '111122223333'); } catch (e) { t = e.message; } ok('… not a package → refused', !!t);
}

// The fixed slides, word for word as in the exports (session 257102105405, Session tool export of 2026-12-21)
const HEAD = `\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = low]{nagwa}

\\begin{document}
    \\metasessionID{257102105405}
    \\sessioncountry{eg}
    \\subject{English}
    \\languageofinstruction{en}
    \\grade{03}
    \\term{2}
    \\sessiontitle{Session 2: Safety in the Street}`;
function fixedTests() {
  const slideDoc = /\n  function slideDoc\([\s\S]*?\n  \}\n/.exec(fs.readFileSync(path.join(ext, 'engine.js'), 'utf8').replace(/\r\n/g, '\n'))[0], texEsc = /\n  const texEsc = .*\n/.exec(fs.readFileSync(path.join(ext, 'engine.js'), 'utf8').replace(/\r\n/g, '\n'))[0];
  const e = w.eval(`(() => { ${texEsc}; const gradeStyle = () => 'low'; ${slideDoc}; return { slideDoc, texEsc }; })()`);
  const meta = { id: '257102105405', country: 'eg', subject: 'English', language: 'en', grade: '03', term: '2', title: 'Session 2: Safety in the Street' }, info = { number: '2', title: 'Safety in the Street', subject: 'English', sections: ['Safety in the Street'] };
  const make = (kind, i = info, m = meta) => P.fixedTex(kind, e.slideDoc(m, '', ''), i, e.texEsc);
  ok('title slide as exported', make('title') === `${HEAD}\n\n    \\SessionNumber{2}\n    %\n    \\SessionTitle{Safety in the Street}\n    %\n    \\SessionSubject{English}\n\\end{document}`, make('title'));
  ok('contents slide as exported', make('toc', { ...info, sections: ['Let’s Talk', 'A Sports Report'] }) === `${HEAD}\n\n    \\slidestandalone{Table of Contents}{\n        \\begin{slideToC}\n\t\\item {\\bullet}  Let’s Talk\n\t\\item {\\bullet}  A Sports Report\n\t\\end{slideToC}\n    }\n\\end{document}`, make('toc'));
  ok('thank-you slide as exported', make('thanks') === `${HEAD}\n\n    \\ThankYou{Thank You!}\n\\end{document}`, make('thanks'));
  ok('&, % and _ in a title are written for LaTeX, quotes stay', make('title', { ...info, title: '“You & Me”: 100%_a' }).includes('\\SessionTitle{“You \\& Me”: 100\\%\\_a}') && make('toc', { ...info, sections: ['A & B'] }).includes('\\item {\\bullet}  A \\& B\n'));
}

async function zipTests() {
  const { PDFDocument } = w.PDFLib, pdf = async (pages = 1, size = [600, 400]) => { const d = await PDFDocument.create(); for (let i = 0; i < pages; i++) d.addPage(w.Array.from(size)); return new w.Uint8Array(await d.save()); };
  const r = await M.buildXml(deck('deck-package.pptx'), { sessionId: '111122223333', name: NAME, fetchFn: services().fetchFn, ids: TWO }), sid = '111122223333';
  const slides = new Map(), sizes = {}; let k = 0;
  for (const id of Object.values(TWO.slides)) { sizes[id] = [600 + ++k, 400]; slides.set(id, { tex: `\\documentclass{nagwa} ${id === slideId(4) ? `\\includegraphics[width=5pt]{${id}_fig1.png}` : ''}`, files: id === slideId(4) ? [{ name: `${id}_fig1.png`, bytes: new w.Uint8Array([1, 2, 3]) }] : [], pdf: await pdf(1, sizes[id]) }); }
  const all = f => { const m = new Map([...slides].map(([id, s]) => [id, { ...s }])); if (f) f(m); return P.assemble({ sid, xml: r.xml, slides: m }); };
  let a = await all(), z = await w.JSZip.loadAsync(a.zip), names = Object.keys(z.files).sort();
  ok('the package\'s files, no outer folder, nothing else', !a.problems.length && names.join() === [`${sid}.pdf`, `${sid}.xml`, ...Object.values(TWO.slides).flatMap(id => [`${id}/${id}.pdf`, `${id}/${id}.tex`]), `${slideId(4)}/${slideId(4)}_fig1.png`].sort().join(), names, a.problems);
  const pages = (await PDFDocument.load(await z.file(`${sid}.pdf`).async('uint8array'))).getPages().map(p => p.getWidth());
  ok('the session PDF has one page per slide, in the XML\'s order', pages.join() === Object.values(TWO.slides).map(id => sizes[id][0]).join(), pages);
  const v = await M.validateMtZip(a.zip, { sessionId: sid, fetchFn: null }); ok('the quality team\'s package check passes', v.status === 'valid', v.errors);
  const bad = async (name, f, re) => { const b = await all(f); ok(`${name} → no zip`, !b.zip && b.problems.some(p => re.test(p)), b.problems); };
  await bad('a slide in the XML that wasn\'t made', m => m.delete(slideId(5)), /300000000005/);
  await bad('a slide that isn\'t in the XML', m => m.set('399999999999', m.get(slideId(5))), /399999999999/);
  await bad('a picture named in a slide but missing', m => { m.get(slideId(4)).files = []; }, /fig1\.png/);
  await bad('a picture no slide shows', m => { m.get(slideId(5)).files = [{ name: 'x.png', bytes: new w.Uint8Array([1]) }]; }, /x\.png/);
  const two = await pdf(2); await bad('a slide of two pages', m => { m.get(slideId(5)).pdf = two; }, /2 pages/);
}

(async () => {
  await xmlTests(); await deckCopyTests(); await idTests(); fixedTests(); await zipTests();
  console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
