// “Build on this PC” from the button to the saved package, in a small simulated Session tool, Questions tool and helper.
//   node test-local-run.js ../extension [which scenarios: a pattern for their names]
const fs = require('fs'), path = require('path');
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension')), only = process.argv[3] || '';
const { page, changed, presentation, wait, SID, A, B, URL1, PNG1, SVG, JSZip, PDFDocument, PDFName, PDFString } = require('./sim-local.js')(ext);
let fail = 0; const ok = (n, c, ...x) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fail++; if (x.length) console.log('     ', ...x.map(v => typeof v === 'string' ? v.slice(0, 1500) : v)); } };
const writes = s => s.calls.filter(c => /^(POST|PUT|DELETE) /.test(c) && !/content-assets\/resolve$/.test(c));
const xmlOf = async z => z.z.file(`${SID}.xml`).async('string');
const tail = s => s.log().slice(-6);

const SCENARIOS = {
  async 'whole build'() {
    const s = await page().run(), z = await s.zip();
    ok('Build on this PC: a package at the end', !!z && z.name === `${SID}_mt.zip`, tail(s)); if (!z) return;
    const xml = await xmlOf(z), ids = presentation(xml);
    ok('nothing is written to the Session tool or QMS', !writes(s).length && !s.calls.some(c => /new-session/.test(c)), writes(s));
    ok('the 12-digit service was asked once, for exactly what is needed (8 slides, 2 worksheets)', s.asked.join() === '10', s.asked);
    ok('8 slides made, each with its own ID, in the package and the XML', s.jobs.length === 8 && ids.length === 8 && new Set(ids).size === 8 && ids.every(i => z.z.file(`${i}/${i}.pdf`) && z.z.file(`${i}/${i}.tex`)) && !/"0{9}\d{3}"/.test(xml), ids);
    const tex = async i => z.z.file(`${ids[i]}/${ids[i]}.tex`).async('string'), all = await Promise.all(ids.map((_, i) => tex(i)));
    ok('every slide has “Session 21: Shapes Around Us”, once', all.every(t => t.includes('\\sessiontitle{Session 21: Shapes Around Us}')));
    ok('title, contents and thank you are the fixed slides', all[0].includes('\\SessionNumber{21}') && all[1].includes('\\item {\\bullet}  Shapes \\& Colors') && all[1].includes('\\item {\\bullet}  Sizes') && all[7].includes('\\ThankYou{Thank You!}'));
    const pics = Object.keys(z.z.files).filter(n => /_fig/.test(n)), shown = [...all[3].matchAll(/\\includegraphics(?:\[[^\]]*\])?\{([^{}]+)\}/g)].map(m => m[1]);
    ok('three pictures, numbered as they stand on the slide; the same pictogram twice is two files', pics.length === 3 && shown.join() === [1, 2, 3].map(n => `${ids[3]}_fig${n}.${n === 3 ? 'jpg' : 'png'}`).join() && shown.every(n => pics.includes(`${ids[3]}/${n}`)), pics, shown);
    ok('a picture used twice is downloaded once', s.photos.filter(p => /563108023125/.test(p)).length === 1 && s.photos.filter(p => p === '212178282703').length === 1, s.photos);
    const times = () => [Math.min(...Object.values(s.looked)), Math.max(...Object.values(s.looked)), Object.keys(s.looked).length].join();
    ok('each question is asked for once in the whole build, several at a time', times() === '1,1,38' && s.most >= 4 && s.most <= 6, times(), s.most);
    ok('passed the check, said so', s.said(/VALID/) && !s.said(/INVALID/), tail(s));
    s.press(/Preview all slides/); ok('the slides can be looked at', s.views.length === 1 && s.views[0].document.querySelectorAll('.page').length > 40, s.views.length);
    const t = await s.pdf(), rows = (xml.match(/<(slide|question) /g) || []).length;
    ok('… and the tutors\' PDF: a page for every slide and question part', t && t.name === `${SID}_slides_and_questions.pdf` && t.d.getPageCount() === rows && rows > 40, t && t.d.getPageCount(), rows, tail(s));
    ok('each question part drawn once, by its ID (with its part only when it has several)', s.drawn.length === rows - 8 && new Set(s.drawn).size === s.drawn.length && s.drawn.includes('710000000004.01') && s.drawn.includes('710000000004.02') && s.drawn.includes('710000000001'), s.drawn);
    ok('the end says what is in it, and that the notes are not in the package', s.said(new RegExp(`Tutors' PDF: ${rows} pages: 8 slides, ${rows - 8} questions, \\d+ notes?`)) && s.log().slice(-3).some(l => /notes are in the tutors' PDF, not in the package/.test(l)), tail(s));
    ok('… and both can be looked at and saved', ['Preview all slides', 'Edit slides', 'Save MT package', 'Preview tutors\' PDF', 'Save tutors\' PDF'].every(b => s.buttons().some(x => s.text(x) === b)), s.buttons().map(s.text));
    // the same deck again: same IDs, nothing asked, nothing made again
    await s.run(); const z2 = await s.zip();
    ok('again: the questions are asked for again (QMS may have changed)', times() === '1,1,38', times());
    ok('again: no question is drawn again, the PDF is there', !s.drawn.length && !!await s.pdf(), s.drawn.length);
    ok('again: no new IDs, no slide made again, the same XML', !s.asked.length && !s.jobs.length && z2 && await xmlOf(z2) === xml, s.asked, s.jobs.length, tail(s));
    s.o.pages = a => { [a[3], a[4]] = [a[4], a[3]]; }; await s.run(); const z3 = await s.zip(), ids3 = z3 && presentation(await xmlOf(z3));
    ok('two slides changed places: each keeps its ID', ids3 && ids3[2] === ids[3] && ids3[3] === ids[2] && !s.asked.length, ids3);
    s.o.pages = a => { a[4] = 'gNEW'; }; await s.run(); const z4 = await s.zip(), ids4 = z4 && presentation(await xmlOf(z4));
    ok('a slide replaced: one new ID, the others stay', s.asked.join() === '1' && ids4 && ids4.filter((x, i) => x !== ids[i]).length === 1 && !ids.includes(ids4[3]), ids4, s.asked);
    s.$('d2m-url').value = URL1; s.$('d2m-local').click(); await wait(5); ok('reading the deck again: the old package can\'t be saved any more', !s.press(/^Save/)); s.$('d2m-stop').click();
  },
  async 'words'() {
    const s = await page({ undecoded: true }).run(), told = s.log().join('\n');
    ok('a pictogram the Session tool can\'t decode: said as it is here, not what Build would do', /could not decode pictogram \d{12}\. It is read directly here/.test(told) && !/Build will try|placeholder to Graphic/.test(told), s.log().filter(l => /decode/.test(l)));
    ok('the fixed slides are made here, not by Export', /Slide 1 \(.*\): made at the end/.test(told) && !/made by Export/.test(told), s.log().filter(l => /made (by|at)/.test(l)));
    ok('… and the package is still made', !!await s.zip(), tail(s));
  },
  async 'new question'() {
    // new01 on the deck's slide 6 became question 710000000001 in an earlier run of this browser; the deck still says new01
    const box = t => `<p:sp><p:nvSpPr><p:cNvPr id="90" name="t"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="2000000"/><a:ext cx="7000000" cy="1500000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/>${t.map(l => `<a:p><a:r><a:rPr lang="en-US"/><a:t>${l}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`;
    const deck = x => x.replace('question_id: 710000000001', 'question_id: new01').replace('</p:spTree>', box(['type: mcq', 'language: en', '@STEM', 'Which one?', '@CHOICES', '*A) one', 'B) two']) + '</p:spTree>');
    const storage = { [`d2m-ids:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`]: JSON.stringify({ new01: { id: '710000000001', jobId: 'j', at: 'then' } }) };
    await changed('ppt/slides/slide6.xml', 'deck-package.pptx', deck, async name => {
      let s = await page({ deck: name, storage }).run(), r = await s.zip();
      ok('a new question has its real ID in the XML while the deck still says new01', r && (await xmlOf(r)).includes('question_id="710000000001.01"') && !/new01/.test(await xmlOf(r)), tail(s));
      s = await page({ deck: name, storage, questions: q => { delete q['710000000001']; } }).run();
      ok('… not published in QMS yet → waits with Retry, no IDs asked', s.said(/Make the package's XML failed.*710000000001/) && !s.asked.length && !s.jobs.length && !s.stuck, s.asked, tail(s));
      let looks = 0; s = page({ deck: name, storage, look: (id, n, all) => { if (id === '710000000001') { looks = n; all[id].types = [n === 1 ? 'string' : 'mcq']; } } }); await s.run(); r = await s.zip();
      ok('… the package has the question as QMS has it after the question steps, not as it was before them', looks === 2 && r && /question_id="710000000001\.01"[^>]*question_type="mcq"/.test(await xmlOf(r)), looks, r && (await xmlOf(r)).match(/<[^>]*710000000001[^>]*>/g), tail(s));
      s = page({ deck: name, storage, questions: q => { delete q['710000000001']; } }); const real = { sec: A, types: ['mcq'] };
      await s.run((go, p) => { if (!/^Retry/.test(go) || p.o.look) return false; p.o.look = (id, n, all) => { all['710000000001'] = real; }; p.press(/^Retry/); return true; }); r = await s.zip();
      ok('… published meanwhile → Retry finds it', r && (await xmlOf(r)).includes('question_id="710000000001.01"'), tail(s));
      s = await page({ deck: name }).run();
      ok('… not sent yet → the trial XML is made first, then the question steps start', s.said(/XML can be made/) && /start/.test(s.checks[0]) && !s.asked.length && !s.jobs.length, s.checks, tail(s));
    });
  },
  async 'moved question'() {
    const outside = q => { q['710000000005'].sec = '999900001111'; };
    let s = await page({ questions: outside }).run(); ok('Full Curriculum: a question to be moved → the trial XML counts it as moved, then the move is asked', s.said(/XML can be made/) && /start/.test(s.checks[0]) && !s.asked.length && !s.jobs.length, s.checks, tail(s));
    s = await page({ questions: outside, meta: { metasession_type: 'regular', course_type: 'regular' } }).run(); ok('other sessions: a question from another section → refused, named', s.said(/can't be built on this PC yet.*710000000005 on slide 11/) && !s.asked.length && !s.jobs.length, tail(s));
  },
  async 'refused before anything'() {
    const none = s => !s.asked.length && !s.jobs.length && !writes(s).length && !s.buttons().some(b => /^Save/.test(s.text(b)));
    let s = await page({ off: true }).run(); ok('helper off → its own message, the deck isn\'t even read', s.said(/helper is not running/i) && none(s) && !s.calls.some(c => /presentation/.test(c)), tail(s));
    s = await page({ status: { tex: null, classFiles: { date: '2026-12-13' } } }).run(); ok('the helper has no TeX → said, nothing started', s.said(/did not find TeX/) && none(s), tail(s));
    await changed('ppt/slides/slide5.xml', 'deck-package.pptx', x => x.replace('Image ID: 212178282703', 'Image ID: 212178282703 graphics_team: make it bigger'), async name => {
      s = await page({ deck: name }).run(); ok('a picture for the graphics team → refused, with the slide', s.said(/can't be built on this PC yet.*graphics team \(slide 5\)/) && none(s), tail(s)); });
    s = await page({ meta: { language: 'ar' } }).run(); ok('another language → refused', s.said(/English/) && s.said(/Build in the Session tool|Session tool/) && none(s), tail(s));
    s = await page({ deck: 'deck-package-exam.pptx', one: true }).run(); ok('practice exams → refused, with the slide', s.said(/practice exam.*33/i) && none(s), tail(s));
    s = await page({ comments: false }).run(); ok('the deck\'s slide list can\'t be read → stops, no IDs asked', s.said(/slide list|recogni[sz]ed/i) && none(s), tail(s));
    s = await page({ questions: q => { q['710000000005'].types = ['mcq']; delete q['710000000007']; } }).run(); ok('a question missing in QMS → named, no IDs asked', s.said(/710000000007/) && none(s), tail(s));
    s = await page({ deck: 'deck-package-one.pptx', one: true, questions: q => { for (const k of Object.keys(q)) q[k].types = ['mcq']; q['710000000004'].types = ['mcq', 'mcq']; } }).run(); ok('a rule of the quality team broken (too many MCQs) → said before any ID is asked', s.said(/MCQ/) && none(s), tail(s));
    const xfrm = '<a:xfrm><a:off x="100000" y="2500000"/><a:ext cx="3000000" cy="900000"/></a:xfrm>', nv = (k, c) => `<p:${k}><p:cNvPr id="77" name="x"/><p:${c}/><p:nvPr/></p:${k}>`;
    const drawn = { 'a grouped drawing': `<p:grpSp>${nv('nvGrpSpPr', 'cNvGrpSpPr')}<p:grpSpPr>${xfrm}</p:grpSpPr><p:sp>${nv('nvSpPr', 'cNvSpPr')}<p:spPr>${xfrm}</p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:t>GROUPEDWORDS</a:t></a:r></a:p></p:txBody></p:sp></p:grpSp>`,
      'a line or arrow': `<p:cxnSp>${nv('nvCxnSpPr', 'cNvCxnSpPr')}<p:spPr>${xfrm}</p:spPr></p:cxnSp>`,
      'a chart or diagram': `<p:graphicFrame>${nv('nvGraphicFramePr', 'cNvGraphicFramePr')}<p:xfrm><a:off x="1" y="1"/><a:ext cx="9" cy="9"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"/></a:graphic></p:graphicFrame>` };
    for (const [what, el] of Object.entries(drawn)) for (const n of what === 'a grouped drawing' ? [4, 48] : [4]) await changed(`ppt/slides/slide${n}.xml`, 'deck-package.pptx', x => x.replace('</p:spTree>', `${el}</p:spTree>`), async name => {
      s = await page({ deck: name }).run(); ok(`${what} on ${n === 48 ? 'the recap' : 'a teaching slide'} → refused, with the slide, not left out without a word`, s.log().some(l => /can't be built on this PC yet/.test(l) && l.includes(what) && l.includes(`slide ${n}`)) && none(s), tail(s)); });
    await changed('ppt/slides/slide6.xml', 'deck-package.pptx', x => x.replace('</p:spTree>', `${drawn['a grouped drawing']}</p:spTree>`), async name => { s = await page({ deck: name }).run(); ok('… on a question slide it is only a preview → the package is made', !!await s.zip(), tail(s)); });
    s = await page({ deck: 'deck-reuse.pptx' }).run(); ok('a slide copied from another session → refused', s.said(/another session/) && none(s), tail(s));
    s = await page({ deck: 'deck-graphic-layout.pptx' }).run(); ok('nothing is made for a deck that has other problems', none(s), tail(s));
  },
  async 'pictures'() {
    let s = await page({ photo: () => ({ ok: false, error: 'picture 212178282703 is not on images.nagwa.com' }) }).run();
    ok('a photo that can\'t be read → the slide is named, no package', s.said(/Slide 5\b.*212178282703/) && !s.buttons().some(b => /^Save/.test(s.text(b))), tail(s));
    ok('… and that is known before any ID is asked or any question sent, in words that fit', !s.asked.length && !s.jobs.length && !s.checks.length && s.said(/Nothing was changed/) && !s.said(/sent to Graphic as a placeholder/), s.asked, s.checks, tail(s));
  },
  async 'IDs'() {
    let s = await page({ ids: () => ({ ok: false, error: 'The 12-digit service answered HTTP 500. Nothing was built; try again later.' }) }).run();
    ok('no IDs → stops with its message, asked once, nothing made', s.said(/12-digit service answered HTTP 500/) && s.asked.length === 1 && !s.jobs.length, s.asked, tail(s));
    s = await page({ ids: n => ({ ok: true, ids: Array.from({ length: n }, () => '800000000001') }) }).run(); ok('the same ID ten times → never used', !s.jobs.length && !s.buttons().some(b => /^Save/.test(s.text(b))), tail(s));
    // stopped after the IDs were given: the next build has the same ones
    s = await page({ helper: (j, k, p) => { if (k === 1) p.$('d2m-stop').click(); } }).run(); const n = s.asked.join(), kept = s.w.localStorage.getItem(`d2m-pkg:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`);
    s.o.helper = null; await s.run(); const z = await s.zip(), ids = z && presentation(await xmlOf(z));
    ok('stopped while slides are made, then again: the same IDs, none asked', n === '10' && kept && z && !s.asked.length && ids.every(i => kept.includes(i)), n, tail(s));
    // built elsewhere before: its package is in the Session tool
    const first = await page().run(), old = await first.zip(), oldIds = presentation(await xmlOf(old));
    s = await page({ exported: Buffer.from(old.bytes) }).run((t, p) => /make the package/i.test(t) && !p.used && (p.used = true) && p.press(/IDs of the package in the Session tool/i)); const again = await s.zip();
    ok('a package already in the Session tool: its IDs can be used, none asked', again && presentation(await xmlOf(again)).join() === oldIds.join() && !s.asked.length, s.asked, tail(s));
    // the deck changed since that package: an ID never goes to another slide
    const useTool = (t, p) => /make the package/i.test(t) && !p.used && (p.used = true) && p.press(/IDs of the package in the Session tool/i);
    await changed('ppt/presentation.xml', 'deck-package.pptx', x => { const all = [...x.matchAll(/<p:sldId [^>]*\/>/g)].map(m => m[0]); return x.replace(all[3], '@@').replace(all[4], all[3]).replace('@@', all[4]); }, async name => {
      s = await page({ deck: name, exported: Buffer.from(old.bytes), ids: n => ({ ok: true, ids: Array.from({ length: n }, (_, i) => String(830000000000 + i)) }) }).run(useTool); const z = await s.zip(), ids = z && presentation(await xmlOf(z));
      ok('two slides changed places since that package → each has its own ID', ids && ids[2] === oldIds[3] && ids[3] === oldIds[2] && !s.asked.length, ids, oldIds, tail(s)); });
    await changed('ppt/slides/slide4.xml', 'deck-package.pptx', x => x.replace('Shapes are everywhere.', 'Penguins swim under cold water all winter.'), async name => {
      s = await page({ deck: name, exported: Buffer.from(old.bytes), ids: n => ({ ok: true, ids: Array.from({ length: n }, (_, i) => String(830000000000 + i)) }) }).run(useTool); const z = await s.zip(), ids = z && presentation(await xmlOf(z));
      ok('a slide replaced since that package → a new ID, said before it is asked', ids && !oldIds.includes(ids[2]) && s.asked.join() === '1' && s.said(/Slide\(s\) 4\b.*not found in that package/) && s.checks.some(c => /make the package/.test(c)), ids, s.asked, tail(s)); });
    // this browser has IDs, and the Session tool got a package with other ones since
    const mine = page(); await mine.run(); const my = await mine.zip(), myIds = presentation(await xmlOf(my));
    const other = new JSZip(); for (const [n, f] of Object.entries(my.z.files)) other.file(n.replace(/8000/g, '8111'), /\.(xml|tex)$/.test(n) ? (await f.async('string')).replace(/"8000/g, '"8111').replace(/\{8000/g, '{8111') : await f.async('uint8array'));
    mine.o.exported = await other.generateAsync({ type: 'nodebuffer' }); await mine.run(); let z5 = await mine.zip();
    ok('the Session tool has a package with other IDs → said and asked, this browser\'s IDs stay with Continue', mine.said(/Session tool has a package.*other IDs/) && mine.checks.length === 1 && z5 && presentation(await xmlOf(z5)).join() === myIds.join() && !mine.asked.length, mine.checks, tail(mine));
    await mine.run((t, p) => !p.used2 && (p.used2 = true) && p.press(/IDs of the package in the Session tool/i)); z5 = await mine.zip();
    ok('… or that package\'s IDs', z5 && presentation(await xmlOf(z5)).join() === myIds.map(i => i.replace(/^8000/, '8111')).join() && !mine.asked.length, tail(mine));
    await mine.run(); ok('… the same IDs as in that package → not asked again', !mine.checks.length && !!await mine.zip(), mine.checks, tail(mine));
    s = await page().run((t, p) => { if (/make the package/.test(t)) p.askedWith = p.text(p.$('d2m-log')) + p.text(p.$('d2m-actions')); return false; });
    ok('no IDs known here → the question says they will be new, and to choose the zip if it was built on another computer', /another computer/.test(s.askedWith || ''), (s.askedWith || '').slice(-600));
    // another tab built the same deck while this one waited at the question
    s = await page().run((t, p) => { if (/make the package/.test(t) && !p.tab) { p.tab = true; p.w.localStorage.setItem(`d2m-pkg:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`, first.w.localStorage.getItem(`d2m-pkg:${SID}:1TESTDECKxxxxxxxxxxxxxxxxxxxxxxx`).replace(/"8000/g, '"8222')); } return false; });
    const z6 = await s.zip(); ok('another tab kept IDs for this deck meanwhile → those are used, not replaced', z6 && presentation(await xmlOf(z6)).every(i => /^8222/.test(i)), z6 && presentation(await xmlOf(z6)), tail(s));
    s = await page({ exported: Buffer.from(old.bytes) }).run(); ok('… or new ones, after it says so', s.said(/already has a package/i) && s.asked.join() === '10', tail(s));
  },
  async 'slides'() {
    const bad = (re, a) => j => re.test(j.tex) ? a : undefined, TEXERR = { ok: false, error: 'Undefined control sequence', log: '! Undefined' };
    let s = await page({ helper: bad(/\bcone\b/, TEXERR) }).run(); let r = s.jobs.filter(j => /\bcone\b/.test(j.tex)).length;
    ok('a slide that doesn\'t compile in any layout → named with LaTeX\'s message; the others are kept', s.said(/Slide 5\b.*Undefined control sequence/) && r >= 2 && !s.buttons().some(b => /^Save/.test(s.text(b))), r, tail(s));
    s = page(); let times = 0; s.o.helper = j => /\bcone\b/.test(j.tex) && ++times === 1 ? TEXERR : undefined; await s.run(); let z = await s.zip();
    ok('its first layout doesn\'t compile → the next one, and the log says so', z && times === 2 && s.said(/Slide 5\b.*(instead|usual way|one column)/), times, tail(s));
    const OUT = { pages: 1, width: 600, height: 400, letters: [['a', 10, 10, 20, 20], ['T', 10, -40, 20, -30], ['o', 21, -40, 28, -30]], pictures: 0, outside: { left: 0, right: 0, top: 0, below: 40 } }, pdf = Buffer.from('x').toString('base64');
    s = await page({ helper: bad(/Big and small|Shapes are everywhere/, { ok: true, pdf, boxes: OUT, warnings: [], ms: 1 }) }).run(); ok('text off the slide → an error with the lost words', s.said(/Slides 4, 27: text runs off the slide: “To”/) && !s.buttons().some(b => /^Save/.test(s.text(b))), tail(s));
    const one = await PDFDocument.create(); one.addPage([600, 400]).drawRectangle({ x: 1, y: 1, width: 5, height: 5 }); const onePdf = Buffer.from(await one.save()).toString('base64');
    s = await page({ helper: bad(/\bcone\b/, { ok: true, pdf: onePdf, boxes: { ...OUT, letters: [['a', 10, 10, 20, 20]], outside: { left: 0, right: 0, top: 0, below: 0 } }, warnings: ['The font has no ☂'], ms: 1 }) }).run(); const w1 = s.log().filter(l => /Slide 5: The font has no ☂/.test(l)).length; await s.run(); const w2 = s.log().filter(l => /Slide 5: The font has no ☂/.test(l)).length;
    ok('a letter the font doesn\'t have → said once, and again when the package is built again', w1 === 1 && w2 === 1 && s.jobs.length === 0, w1, w2);
    s = await page({ helper: bad(/\bcone\b/, { ok: false, error: 'The helper is not running on this PC.' }) }).run(); ok('the helper stops → said once, not taken as a bad slide (no other layout tried)', s.said(/helper is not running/) && s.jobs.filter(j => /\bcone\b/.test(j.tex)).length === 1, s.jobs.length, tail(s));
    s = page(); s.o.helper = (j, k, p) => /\bcone\b/.test(j.tex) && !p.fixed ? { ok: false, error: 'The helper is not running on this PC.' } : undefined; let before = 0;
    await s.run((t, p) => { if (!/^Retry/.test(t) || p.fixed) return false; p.fixed = true; before = p.jobs.length; return p.press(/^Retry/); }); z = await s.zip();
    ok('Retry makes only the slide that is missing', z && s.jobs.length === before + 1, before, s.jobs.length, tail(s));
  },
  async 'tutors'() {
    const Q = '710000000005', drawnTwice = s => s.drawn.length !== new Set(s.drawn).size, zipThere = async s => !!await s.zip();
    // the zip doesn't wait for the PDF
    let early = null, s = page(); s.o.draw = async (id, p) => { if (!early) early = p.buttons().map(p.text); }; await s.run();
    ok('the package can be saved before the first question is drawn', early && early.includes('Save MT package') && !early.some(b => /tutors/.test(b)), early);
    // one question can't be drawn
    s = page({ draw: id => id === Q ? { ok: false, error: 'The question is wider than the page: its right side would be cut off.' } : undefined }); let seen = null;
    await s.run((t, p) => { if (/^Retry/.test(t)) { seen = { buttons: p.buttons().map(p.text), n: p.drawn.length }; p.o.draw = null; return p.press(/^Retry/); } return false; });
    ok('one question can\'t be drawn → its slide, ID and reason; the package can still be saved', seen && seen.buttons.includes('Save MT package') && s.said(/Slide 11: Question 710000000005: The question is wider/), seen, tail(s));
    ok('… Retry draws only that one, then the PDF is there', seen && s.drawn.length === seen.n + 1 && s.drawn.at(-1) === Q && !!await s.pdf(), seen, s.drawn.length, tail(s));
    s = await page({ draw: id => id === Q ? { ok: false, error: 'no' } : undefined }).run();
    ok('… Stop instead: no PDF, said clearly, the package can be saved', !await s.pdf() && await zipThere(s) && s.said(/tutors' PDF was not made/i), s.buttons().map(s.text), tail(s));
    // stopped while drawing
    s = page(); s.o.draw = (id, p) => { if (p.drawn.length >= 6) p.$('d2m-stop').click(); }; await s.run();
    ok('stopped while questions are drawn: no more are started, the package can be saved', s.drawn.length <= 10 && !await s.pdf() && await zipThere(s), s.drawn.length, s.buttons().map(s.text), tail(s));
    const before = s.drawn.length; s.o.draw = null; await s.run(); ok('… built again: only the others are drawn', s.drawn.length > 20 && !drawnTwice(s) && !!await s.pdf() && s.drawn.length + before === 39, before, s.drawn.length, tail(s));
    // QMS has other words when the question is drawn
    s = page({ preview: (id, q) => { if (id === Q) q.content.parts[0].stem = s.qs[Q].stem = '<p>corrected</p>'; } }); await s.run();
    ok('a question changed in QMS during the build → said, not mixed: no PDF', s.said(/Question 710000000005 was changed in QMS/) && !await s.pdf() && await zipThere(s), tail(s));
    s = await page({ preview: (id, q) => { if (id === Q) q.content.parts[0].stem = '<p>the old words</p>'; } }).run();
    ok('only the Session tool\'s page is old → drawn with QMS\'s words', !!await s.pdf() && !/the old words/.test(s.drawnPages[Q]), tail(s), s.drawnPages[Q]);
    // … and between two builds
    let stem = ''; s = page({ look: (id, n, qs) => { if (id === Q) qs[Q].stem = stem; } }); await s.run(); stem = '<p>new words</p>'; await s.run();
    ok('changed between two builds → only that one is drawn again', s.drawn.join() === Q && !!await s.pdf(), s.drawn, tail(s));
    // notes
    s = await page({ questions: q => { q[Q].stem = '<p>Listen <audio data-transcript="Say &amp; do"></audio></p>'; } }).run();
    ok('what is said in a question\'s audio is its note', /\\note\{\d+\}\{Say \\& do\}/.test(s.notesTex[0] || '') && s.notesTex.length === 1, (s.notesTex[0] || '').split('begin{document}')[1]);
    s = await page({ questions: q => { q[Q].stem = '<p><audio data-transcript="a ✗ b"></audio></p>'; }, notes: () => ({ warnings: ['The font has no ✗ (U+2717)'] }) }).run();
    ok('a letter the font doesn\'t have → the slide, no PDF, nothing drawn; the package can be saved', s.said(/Slide 11: the teacher note has “✗”/) && !await s.pdf() && await zipThere(s) && !s.drawn.length, s.drawn.length, tail(s));
    ok('… and where to change it: the deck, or QMS for what an audio says', s.said(/Change it in the deck.*audio.*in QMS/), tail(s));
    const z0 = await JSZip.loadAsync(fs.readFileSync(path.join(__dirname, 'fixtures', 'deck-package.pptx'))), rel4 = await z0.file('ppt/slides/_rels/slide4.xml.rels').async('string');
    await changed('ppt/slides/_rels/slide3.xml.rels', 'deck-package.pptx', () => rel4, async name => { const p = await page({ deck: name }).run(); ok('a note on a section\'s slide has no page to go on → said, with the slide', p.said(/Slide 3: the teacher note is not printed/) && !!await p.pdf(), tail(p)); });
    let broken = true; s = page({ draw: id => id === Q && broken ? { ok: true, png: 'AQID', width: 1472, height: 736 } : undefined }); await s.run(); const none = !await s.pdf() && await zipThere(s) && s.said(/picture of question 710000000005.*can't be read/); broken = false; await s.run();
    ok('a damaged picture → said, not kept: building again draws it', none && !!await s.pdf(), tail(s));
    s = await page({ notes: () => ({ ok: false, error: 'The helper is not running on this PC.' }) }).run();
    ok('the helper stops → its message and Retry, the package can be saved', s.said(/helper is not running/) && s.checks.some(c => /^Retry/.test(c)) && !await s.pdf() && await zipThere(s), s.checks, tail(s));
    ok('nothing is written to the Session tool or QMS for the PDF', !writes(s).length, writes(s));
  },
  async 'check'() {
    // the online check can't run: the questions can't be read any more once the slides are made
    let s = page(); s.o.helper = () => { s.broken = true; }; const f = s.w.fetch; s.w.fetch = async (u, i) => s.broken && /fetch-(parent-question|section)/.test(String(u)) ? new Response('{}', { status: 500 }) : f(u, i);
    await s.run(); const labels = s.buttons().map(b => s.text(b));
    ok('the check can\'t run fully → “not fully checked”, only Save anyway', s.said(/not fully checked/i) && labels.some(l => /^Save anyway/.test(l)) && !labels.some(l => /^Save MT package/.test(l)), labels, tail(s));
  },
  async 'present buttons'() {
    const s = page(); ok('the button is there with the helper\'s script, not without', !!s.$('d2m-local') && s.$('d2m-local').style.display !== 'none');
    await s.run(() => false, 'd2m-dryrun'); ok('Check deck asks for no IDs and makes nothing', !s.asked.length && !s.jobs.length && s.said(/Dry run finished|PASSED/), tail(s));
  },
};
(async () => {
  // each scenario has its own pages; they mostly wait, so they run together
  const out = console.log, run = async ([n, f]) => { try { await f(); } catch (e) { fail++; out(`FAIL ${n}: ${e.stack}`); } };
  await Promise.all(Object.entries(SCENARIOS).filter(([n]) => new RegExp(only).test(n)).map(run));
  out(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
})();
