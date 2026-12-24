// The tutors' PDF made on this PC: what goes on which page, the LaTeX of its notes and labels, the PDF and its check. No network, no helper.
//   node test-tutors-pdf.js ../extension
const fs = require('fs'), path = require('path');
const ext = path.resolve(process.argv[2] || path.join(__dirname, '../extension'));
let fail = 0; const ok = (n, c, ...x) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fail++; if (x.length) console.log('     ', ...x.map(v => typeof v === 'string' ? v : JSON.stringify(v)).map(v => String(v).slice(0, 900))); } };
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom')), zlib = require('zlib');
const w = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only' }).window;
Object.assign(w, { Response, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer });
w.eval(fs.readFileSync(path.join(ext, 'mmt-validate.js'), 'utf8'));
if (fs.existsSync(path.join(ext, 'tutors-pdf.js'))) w.eval(fs.readFileSync(path.join(ext, 'tutors-pdf.js'), 'utf8'));
const T = w.D2MTutors || {}, says = f => { try { f(); return ''; } catch (e) { return e.message; } };

const S = n => `60000000000${n}`, Q1 = '978129818182', Q2 = '309104954080', Q3 = '156125135261';
const slide = n => `<slide slide_id="${S(n)}" slide_category="presentation"/>`, qSlide = (id, part, parts, role) => `<slide slide_id="${id}.0${part}" slide_category="question" slide_role="${role}" question_id="${id}.0${part}" number_of_parts="${parts}" part_number="${part}"/>`;
const wsQ = (id, part, parts) => `<question question_id="${id}.0${part}" number_of_parts="${parts}" part_number="${part}" question_type="mcq"/>`;
const xmlOf = (a, b = '') => `<?xml version="1.0"?><metasession metasession_id="111122223333">${slide(1)}${slide(2)}<section section_id="444455556666">${a}<worksheet worksheet_id="600000000011">${b}</worksheet></section>${slide(8)}${slide(9)}</metasession>`;
const XML = xmlOf(slide(3) + qSlide(Q1, 1, 1, 'interactive_example') + qSlide(Q2, 1, 2, 'example') + qSlide(Q2, 2, 2, 'interactive_example') + slide(4), wsQ(Q3, 1, 1));
const slides = [1, 2, 3, 4, 8, 9].map((s, i) => ({ id: S(s), notes: { 3: 'Show the picture.', 4: 'One.\nTwo.' }[s] || '', n: [1, 2, 4, 8, 10, 11][i] }));
const ENTRIES = [...slides, { id: Q1, role: 'interactive_example', notes: 'Ask first.', n: 5 }, { id: Q2 + '.01', role: 'example', notes: '', n: 6 }, { id: Q2 + '.02', role: 'interactive_example', notes: '', n: 7 }, { id: Q3, role: 'practice', notes: '', n: 9 }];
const audio = t => `<p>Listen:<span class="audio-wrapper"><audio src="x.mp3" data-transcript="${t}"></audio></span></p>`, part = (n, stem = '<p>x</p>') => ({ n, type: 'mcq', stem });
const CONTENTS = () => new Map([[Q1, { parts: [part(1, audio('slip'))] }], [Q2, { statement: audio('Lily said, &quot;Look &amp; see!&quot;'), parts: [part(1), part(2)] }], [Q3, { parts: [part(1)] }]]);
const get = (xml = XML, e = ENTRIES, c = CONTENTS()) => T.pages(xml, e, c);

function pageTests() {
  const p = get();
  ok('pages in the XML\'s order: title, contents, slides, questions, worksheet, recap, thank you', p.map(x => x.key).join() === [S(1), S(2), S(3), Q1 + '.01', Q2 + '.01', Q2 + '.02', S(4), Q3 + '.01', S(8), S(9)].join(), p.map(x => x.key));
  ok('what is a slide, what a question, and the deck\'s slide numbers', p.map(x => x.kind[0]).join('') === 'sssqqqsqss' && p.map(x => x.n).join() === '1,2,4,5,6,7,8,9,10,11', p);
  ok('a question of one part: its ID; of several: with .01, .02', p[3].label === Q1 && p[4].label === Q2 + '.01' && p[5].label === Q2 + '.02', p[3], p[5]);
  ok('the roles, a worksheet question\'s from the deck', p.map(x => x.role || '').filter(Boolean).join() === 'interactive_example,example,interactive_example,practice', p);
  ok('a slide\'s note, its lines kept', p[2].note === 'Show the picture.' && p[6].note === 'One.\nTwo.' && p[0].note === '');
  ok('a writer\'s note and a listening text: both, the writer\'s first', p[3].note === 'Ask first.\nslip', p[3].note);
  ok('audio in the statement: a note on part 1, none on part 2; &quot; and &amp; are read as letters', p[4].note === 'Lily said, "Look & see!"' && p[5].note === '', p[4].note, p[5].note);
  const c = CONTENTS(); c.get(Q2).statement = '<p>x</p>'; c.get(Q2).parts[1].stem = audio('Second.'); const q = get(XML, ENTRIES, c);
  ok('audio in part 2\'s own text: a note on part 2 only', q[4].note === '' && q[5].note === 'Second.', q[4].note, q[5].note);
  const same = ENTRIES.map(e => e.id === Q1 ? { ...e, notes: 'slip' } : e); ok('the writer already wrote the listening text → once', get(XML, same)[3].note === 'slip');
  // one deck slide for a question of several parts
  const whole = [...ENTRIES.filter(e => !e.id.startsWith(Q2)), { id: Q2, role: 'example', notes: 'Whole.', n: 6 }], c2 = CONTENTS(); c2.get(Q2).statement = '';
  { const r = get(XML, whole, c2); ok('a question with one slide in the deck for all its parts: each part a page, the note once, on the first', r[4].note === 'Whole.' && r[5].note === '' && r[5].role === 'interactive_example' && r[5].n === 6, r[4], r[5]); }
  // the same question as an example and in the worksheet
  const twice = get(xmlOf(slide(3) + qSlide(Q1, 1, 1, 'interactive_example') + qSlide(Q2, 1, 2, 'example') + qSlide(Q2, 2, 2, 'interactive_example') + slide(4), wsQ(Q3, 1, 1) + wsQ(Q1, 1, 1)), [{ id: Q1, role: 'practice', notes: 'Again.', n: 20 }, ...ENTRIES]);
  ok('the same question twice: each page its own role, note and slide number', twice[3].role === 'interactive_example' && twice[3].n === 5 && twice[8].role === 'practice' && twice[8].n === 20 && twice[8].note === 'Again.\nslip', twice[3], twice[8]);
  // parts QMS has and the deck doesn't list: the package's builder gives them the role of the last listed part
  { const c5 = CONTENTS(); c5.get(Q2).parts.push(part(3)); const x3 = (role3, tail = '') => xmlOf(slide(3) + qSlide(Q1, 1, 1, 'interactive_example') + (tail ? '' : qSlide(Q2, 1, 3, 'example') + qSlide(Q2, 2, 3, 'interactive_example') + qSlide(Q2, 3, 3, role3)) + slide(4), wsQ(Q3, 1, 1) + tail);
    const r = get(x3('interactive_example'), ENTRIES, c5); ok('a part the deck doesn\'t list: the last listed part\'s role, as in the package; no note', r[6].key === Q2 + '.03' && r[6].role === 'interactive_example' && r[6].n === 7 && r[6].note === '', r[6]);
    ok('a live question\'s role is the package\'s own', get(x3('example'), ENTRIES, c5)[6].role === 'example');
    const sheet = ENTRIES.map(e => e.id === Q2 + '.01' ? { ...e, role: 'practice' } : e.id === Q2 + '.02' ? { ...e, role: 'checkpoint' } : e), t = get(x3('', wsQ(Q2, 1, 3) + wsQ(Q2, 2, 3) + wsQ(Q2, 3, 3)), sheet, c5).slice(-5, -2);
    ok('… in the worksheet too', t.map(x => x.role).join() === 'practice,checkpoint,checkpoint', t); }
  ok('a role written with a space or in capitals is the same role', get(XML.replace(/ slide_role="[^"]*"/g, ''), ENTRIES.map(e => e.role ? { ...e, role: e.role.replace('_', ' ').replace(/^i/, 'I') } : e))[3].role === 'interactive_example');
  { const two = xmlOf(slide(3) + qSlide(Q1, 1, 1, 'interactive_example') + qSlide(Q2, 1, 2, 'example') + qSlide(Q2, 2, 2, 'example') + slide(4), wsQ(Q3, 1, 1) + wsQ(Q2, 1, 2) + wsQ(Q2, 2, 2));
    const e = says(() => get(two, [...ENTRIES.filter(x => !x.id.startsWith(Q2)), { id: Q2, role: 'example', notes: 'ONE', n: 6 }, { id: Q2, role: 'practice', notes: 'TWO', n: 40 }]));
    ok('a question of several parts that is there twice → said, never a guess whose note is whose', e.includes(Q2) && /more than once/.test(e) && !/not in the package/.test(e), e); }
  { const c6 = CONTENTS(); c6.get(Q1).parts[0].stem = audio('Boy: Hi.&#10;Girl: Hello.'); const r = get(XML, ENTRIES.map(e => e.id === Q1 ? { ...e, notes: 'Listen twice.\nBoy: Hi.\nGirl: Hello.' } : e), c6); ok('a listening text of several lines the writer already wrote → once', r[3].note === 'Listen twice.\nBoy: Hi.\nGirl: Hello.', r[3].note); }
  let m = says(() => get(XML, ENTRIES.filter(e => e.id !== S(4) && e.id !== Q3))); ok('a page of the XML the deck doesn\'t have → an error with its ID', m.includes(S(4)) && m.includes(Q3), m);
  m = says(() => get(XML, [...ENTRIES, { id: '999900001111', role: 'practice', notes: '', n: 30 }])); ok('a question of the deck that isn\'t in the XML → an error, never left out silently', /999900001111/.test(m) && /30/.test(m), m);
  const c3 = CONTENTS(); c3.delete(Q3); m = says(() => get(XML, ENTRIES, c3)); ok('a question whose words are not known → an error', m.includes(Q3), m);
  const c4 = CONTENTS(); c4.get(Q2).parts.pop(); m = says(() => get(XML, ENTRIES, c4)); ok('a part QMS doesn\'t have → an error', m.includes(Q2 + '.02'), m);
  // what was drawn against what the package was checked with
  const full = CONTENTS().get(Q2), shown = p => ({ content: { statement: full.statement, parts: [{ ...full.parts[p - 1], n: 1 }] } });
  ok('the drawn question is the one of this build: the same words', T.sameQuestion(full, 2, shown(2)) && T.sameQuestion(CONTENTS().get(Q1), 1, { content: CONTENTS().get(Q1) }));
  ok('… another part, other words or nothing → not the same', !T.sameQuestion(full, 1, { content: { ...shown(1).content, statement: 'other' } }) && !T.sameQuestion(full, 1, { content: { ...shown(1).content, parts: [part(1, 'other')] } }) && !T.sameQuestion(full, 1, null) && !T.sameQuestion(full, 1, {}));
}

function texTests() {
  const P = (note, o = {}) => ({ key: 'k', kind: 'slide', id: S(3), note, n: 4, ...o }), q = (label, role, note = '') => ({ key: label, kind: 'question', label, role, note, n: 5 });
  const tex = T.notesTex([P(''), P('50% & #1 _x_ {a} \\b ^c ~d $5'), P('One.\nTwo.'), q('978129818182', 'interactive_example', 'slip'), q('309104954080.02', 'practice')]);
  ok('what LaTeX reads as commands is written as letters', tex.includes('50\\% \\& \\#1 \\_x\\_ \\{a\\} \\textbackslash{}b \\textasciicircum{}c \\textasciitilde{}d \\$5'), tex.slice(-900));
  ok('two paragraphs stay two', /One\.\\par\s*Two\./.test(tex));
  const keys = [...tex.matchAll(/\\(note|label)\{(\d+)\}/g)].map(m => `${m[1]}:${m[2]}`);
  ok('each note and label once, named by its page', keys.join() === 'note:1,note:2,note:3,label:3,label:4', keys);
  ok('a label: ID, role in words, the role\'s colours', /\\label\{3\}\{978129818182\}\{Interactive example\}\{\.94902,\.917647,\.988235\}\{\.478431,\.282353,\.768627\}/.test(tex) && /\\label\{4\}\{309104954080\.02\}\{Practice\}\{\.901961,/.test(tex), tex.slice(-700));
  ok('Checkpoint has its own word; an unknown role is an error', /\{Checkpoint\}/.test(T.notesTex([q('978129818182', 'checkpoint')])) && /978129818182/.test(says(() => T.notesTex([q('978129818182', 'other')]))));
  ok('no notes and no questions → nothing to make', T.notesTex([P(''), P('')]) === '');
  const ar = T.notesTex([P('Say مرحبا بك now, then سلام')]); ok('Arabic words run from right to left, together', /Say \\AR\{مرحبا بك\} now, then \\AR\{سلام\}/.test(ar), ar.slice(-200));
  const text = t => /\\note\{0\}\{([\s\S]*)\}\n\\end\{document\}/.exec(T.notesTex([P(t)]))[1];
  ok('… a whole Arabic note too, with its full stops; numbers and English words keep their order', text('اقرأ. ثم اسأل: 25 مرة؟') === '\\AR{اقرأ. ثم اسأل: \\LR{25} مرة؟}' && text('Say: قال نعم. لا! (once).') === 'Say: \\AR{قال نعم. لا}! (once).' && text('اقرأ كلمة ice cream مع الطلاب.') === '\\AR{اقرأ كلمة \\EN{ice cream} مع الطلاب.}', text('اقرأ. ثم اسأل: 25 مرة؟'), text('Say: قال نعم. لا! (once).'), text('اقرأ كلمة ice cream مع الطلاب.'));
  ok('letters nobody sees are left out (zero width, soft hyphen), tabs are spaces', text('\u200ba\u00adb\u200e\tc\u00a0d\ufeff') === 'ab c d', text('\u200ba\u00adb\u200e\tc\u00a0d\ufeff'));
  ok('emoji of several signs stay one: keycap, family, flag, skin colour; a single one is an ordinary letter', text('1\ufe0f\u20e3 👨‍👩‍👧 🇪🇬 👍🏽 🙂 ❤\ufe0f') === '\\EM{1\ufe0f\u20e3} \\EM{👨‍👩‍👧} \\EM{🇪🇬} \\EM{👍🏽} 🙂 ❤', text('1\ufe0f\u20e3 👨‍👩‍👧 🇪🇬 👍🏽 🙂 ❤\ufe0f'));
  { const link = text('See https://ar.wikipedia.org/wiki/%D8%A7%D9%84%D8%B5%D9%81%D8%AD%D8%A9'), word = text('x'.repeat(70)), out = t => t.replace(/\\allowbreak\{\}|\\DMbreak\{\}/g, '');
    ok('a very long word may be broken anywhere, an address first at its marks; nothing is lost', /g\\DMbreak\{\}\/\\allowbreak\{\}w/.test(link) && /D\\DMbreak\{\}8/.test(link) && out(link) === 'See https://ar.wikipedia.org/wiki/\\%D8\\%A7\\%D9\\%84\\%D8\\%B5\\%D9\\%81\\%D8\\%AD\\%D8\\%A9' && out(word) === 'x'.repeat(70) && word.includes('break'), link, word);
    ok('ordinary words are never broken', !/break/.test(text('One/two. Three-four, internationalization.'))); }
  // the helper says which letter is missing, not where
  const w1 = ['The font has no ✗ (U+2717)'], ps = [P('ok'), P('a ✗ b', { n: 7 }), q('978129818182', 'practice', '✗')];
  ok('a letter the fonts don\'t have: the slides whose note has it', T.missing(ps, w1).join() === 'Slides 5, 7: the teacher note has “✗” (U+2717), which the font doesn\'t have.', T.missing(ps, w1));
  ok('… no warning → nothing; one nobody has → still said', !T.missing(ps, []).length && /☂/.test(T.missing(ps, ['The font has no ☂ (U+2602)']).join()));
}

// a PNG of one colour, w × h
function png(wide, high, rgb = [200, 30, 30]) {
  const crc = b => { const o = Buffer.alloc(4); o.writeUInt32BE(zlib.crc32(b)); return o; }, chunk = (t, d) => { const n = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); n.writeUInt32BE(d.length); return Buffer.concat([n, b, crc(b)]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(wide, 0); head.writeUInt32BE(high, 4); head.set([8, 2, 0, 0, 0], 8); const raw = Buffer.alloc((wide * 3 + 1) * high); for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) raw.set(rgb, y * (wide * 3 + 1) + 1 + x * 3);
  return new w.Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
async function pdfTests() {
  const { PDFDocument, PDFName, PDFRawStream, PDFArray, decodePDFRawStream } = w.PDFLib;
  const onePdf = async (size = [800, 600], pages = 1, draw = pg => pg.drawRectangle({ x: 1, y: 1, width: 5, height: 5 })) => { const d = await PDFDocument.create(); for (let i = 0; i < pages; i++) draw(d.addPage(w.Array.from(size))); return new w.Uint8Array(await d.save()); };
  const list = get(), slides = new Map(); for (const p of list) if (p.kind === 'slide') slides.set(p.key, { pdf: await onePdf() });
  const drawn = new Map([[Q1 + '.01', { png: png(1472, 736), width: 1472, height: 736 }], [Q2 + '.01', { png: png(1472, 2944), width: 1472, height: 2944 }], [Q2 + '.02', { png: png(1472, 400), width: 1472, height: 400 }], [Q3 + '.01', { png: png(1472, 400), width: 1472, height: 400 }]]);
  // what LaTeX makes: a page for each note and label. long: note → how many pages of its own
  const notes = async (l = list, long = {}, change = x => x) => { const d = await PDFDocument.create(), add = (name, size) => { const pg = d.addPage(w.Array.from(size)); pg.drawRectangle({ x: 0, y: 0, width: 9, height: 9 }); pg.node.set(PDFName.of('D2M'), d.context.obj(PDFName.of('x'))); pg.node.set(PDFName.of('D2M'), w.PDFLib.PDFString.of(name)); };
    for (const [name, size] of change(l.flatMap((p, k) => [...(p.note ? long[k] ? Array.from({ length: long[k] }, () => [`note:${k}`, [800, 600]]) : [[`note:${k}`, [800, 120]]] : []), ...(p.kind === 'question' ? [[`label:${k}`, [330, 55]]] : [])]))) add(name, size); return new w.Uint8Array(await d.save()); };
  const make = async (o = {}) => T.assemble({ pages: list, slides, drawn, notesPdf: await notes(), ...o });
  // what stands on a page: [x, y, width scale, height scale] of every picture and part, in the order drawn
  const put = async (pdf, i) => { const d = await PDFDocument.load(pdf), pg = d.getPages()[i], c = pg.node.Contents(), arr = c instanceof PDFArray ? c.asArray().map(r => d.context.lookup(r)) : [c]; let t = ''; for (const s of arr) t += Buffer.from(s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s.getUnencodedContents()).toString('latin1') + '\n';
    const out = []; for (const q of t.split(/\bq\b/).slice(1)) if (/ Do/.test(q)) { let m = [1, 0, 0, 1, 0, 0]; for (const c of q.matchAll(/([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm/g)) { const [a, b, e, f, x, y] = c.slice(1).map(Number); m = [a * m[0] + b * m[2], a * m[1] + b * m[3], e * m[0] + f * m[2], e * m[1] + f * m[3], x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]]; } out.push([m[4], m[5], m[0], m[3]].map(v => Math.round(v * 1000) / 1000)); } return out; };
  const near = (a, b) => a && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.02);

  let r = await make(), d = r.pdf && await PDFDocument.load(r.pdf);
  ok('one page per slide and question part, 800 × 600, and what is in it is counted', d && d.getPageCount() === 10 && d.getPages().every(p => p.getWidth() === 800 && p.getHeight() === 600) && JSON.stringify(r.count) === '{"slides":6,"questions":4,"notes":4,"pages":10}', r.problems, r.count);
  if (!d) return;
  let at = await put(r.pdf, 2); ok('a note in a band: the page at 0.8, at 80 / 120, the band below it', at.length === 2 && near(at[0], [80, 120, 0.8, 0.8]) && near(at[1], [0, 0, 1, 1]), at);
  at = await put(r.pdf, 5); { const wide = 752, high = 752 * 400 / 1472, k = 752 / 736; ok('a wide question: 752 wide, centred, its label on the picture\'s top right corner', near(at[0], [24, 300 - high / 2, wide, high]) && near(at[1], [776 - 330 * k, 300 + high / 2 - 55 * k, k, k]), at); }
  at = await put(r.pdf, 4); { const high = 552, wide = 276, f = 0.8, k = wide / 736 * f; ok('a tall question: 552 high, centred; with a band everything at 0.8', near(at[0], [80 + 262 * f, 120 + 24 * f, wide * f, high * f]) && near(at[1], [80 + 538 * f - 330 * k, 120 + 576 * f - 55 * k, k, k]) && near(at[2], [0, 0, 1, 1]), at); }
  r = await make({ notesPdf: await notes(list, { 3: 1, 6: 2 }) }); d = await PDFDocument.load(r.pdf); at = await put(r.pdf, 3);
  ok('a long note: the page as it is, the note on its own page after it, or on two', d.getPageCount() === 13 && r.count.pages === 13 && r.count.notes === 4 && near(at[0], [24, 112, 752, 376]) && near((await put(r.pdf, 4))[0], [0, 0, 1, 1]) && near((await put(r.pdf, 8))[0], [0, 0, 1, 1]), r.count, at);
  { const twice = [...list, { ...list[7], note: '' }], x = await T.assemble({ pages: twice, slides, drawn, notesPdf: await notes(twice) }), count = async b => { const y = await PDFDocument.load(b); return y.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && String(o.dict.get(PDFName.of('Subtype'))) === '/Image').length; };
    ok('the same question twice: two pages, its picture once in the file', x.pdf && x.count.pages === 11 && await count(x.pdf) === 4, x.problems, x.pdf && await count(x.pdf)); }
  { const small = new Map(slides); small.set(S(8), { pdf: await onePdf([400, 300]) }); const x = await make({ slides: small }); ok('a slide of another size fills the page', x.pdf && near((await put(x.pdf, 8))[0], [0, 0, 2, 2]), x.problems, x.pdf && await put(x.pdf, 8)); }
  const without = (m, k) => { const n = new Map(m); n.delete(k); return n; }, bad = async (name, o, re) => { const x = await make(o); ok(`${name} → named, no PDF`, !x.pdf && x.problems.some(p => re.test(p)), x.problems); };
  await bad('a slide that wasn\'t made', { slides: without(slides, S(4)) }, /slide 8\b/i);
  await bad('a slide nobody asked for', { slides: new Map([...slides, ['699999999999', slides.get(S(1))]]) }, /699999999999/);
  await bad('a slide of two pages', { slides: new Map([...slides, [S(4), { pdf: await onePdf([800, 600], 2) }]]) }, /slide 8\b.*2 pages/i);
  await bad('a question without its picture', { drawn: without(drawn, Q3 + '.01') }, /156125135261/);
  await bad('a picture that can\'t be read', { drawn: new Map([...drawn, [Q3 + '.01', { png: new w.Uint8Array([1, 2, 3]), width: 1472, height: 400 }]]) }, /picture of question 156125135261.*can't be read/);
  await bad('a note that didn\'t come out', { notesPdf: await notes(list, {}, l => l.filter(x => x[0] !== 'note:6')) }, /note of slide 8\b/i);
  await bad('a label that didn\'t come out', { notesPdf: await notes(list, {}, l => l.filter(x => x[0] !== 'label:7')) }, /156125135261/);
  await bad('a note nobody asked for', { notesPdf: await notes(list, {}, l => [...l, ['note:0', [800, 120]]]) }, /not asked for/);
  await bad('a note twice in a band', { notesPdf: await notes(list, {}, l => [...l, ['note:6', [800, 120]]]) }, /note of slide 8\b/i);
  await bad('no notes made at all', { notesPdf: null }, /note of slide 4\b/i);
  { const plain = [{ ...list[0] }], x = await T.assemble({ pages: plain, slides: new Map([[S(1), slides.get(S(1))]]), drawn: new Map(), notesPdf: null }); ok('a session without notes and questions needs no notes', x.pdf && x.count.pages === 1, x.problems); }
}

(async () => {
  pageTests(); texTests(); await pdfTests();
  console.log(fail ? `${fail} failed` : 'all passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
