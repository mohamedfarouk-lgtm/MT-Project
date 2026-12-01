// Runs tools/deck-to-mt/deck-writer/Code.gs against a mocked SlidesApp.
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(process.argv[2], 'utf8');

function makeShape(str) {
  const sh = { s: str };
  const textRange = (a, b) => ({
    asString: () => sh.s.slice(a, b),
    getStartIndex: () => a,
    setText: t => { sh.s = sh.s.slice(0, a) + t + sh.s.slice(b); },
  });
  sh.text = {
    getParagraphs: () => { const out = []; let i = 0; for (const line of sh.s.split('\n')) { const a = i, b = i + line.length + 1; out.push({ getRange: () => textRange(a, Math.min(b, sh.s.length)) }); i = b; } return out; },
    getRange: (a, b) => textRange(a, b),
  };
  return { getPageElementType: () => 'SHAPE', asShape: () => ({ getText: () => sh.text }), _sh: sh };
}
function makeDeck(slides) {
  const els = slides.map(texts => texts.map(makeShape));
  return { els, pres: { getSlides: () => els.map(e => ({ getPageElements: () => e })), saveAndClose() {} } };
}
function run(slides, req) {
  const deck = makeDeck(slides);
  const ctx = { SlidesApp: { openById: () => deck.pres, PageElementType: { SHAPE: 'SHAPE', GROUP: 'GROUP' } },
    Session: { getActiveUser: () => ({ getEmail: () => 'person@example.org' }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } }, HtmlService: {} };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  const out = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(req) } }).s);
  return { out, texts: deck.els.map(e => e.map(x => x._sh.s)) };
}
let fail = 0; const check = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(extra))); if (!cond) fail++; };
const DECK = 'a'.repeat(30);
const slides = [
  ['slide_title: Title\nmetasession_id: 708102731948'],
  ['question_id: new1\nquestion_role: example\ntype: mcq'],
  ['question_id: new10\nquestion_role: practice'],
  ['question_id: new2.1\nquestion_role: example', 'other box\nquestion_id: keep'],
  ['question_id: new2.2'],
  ['Question_ID :  new3  \nquestion_id: new1x\ntext mentions new1 here\nquestion_id: new3.1'],
];
const pairs = [['new1', '111111111111'], ['new2', '222222222222'], ['new3', '333333333333']];
const d = run(slides, { action: 'replace-question-ids', deck: DECK, pairs, dry: true });
check('dry: found new1 on slide 2 only (not new10, not new1x)', JSON.stringify(d.out.results.new1.slides) === '[2]', d.out.results.new1);
check('dry: new2 parts on slides 4,5', JSON.stringify(d.out.results.new2.slides.sort()) === '[4,5]', d.out.results.new2);
check('dry: new3 on slide 6', JSON.stringify(d.out.results.new3.slides) === '[6]', d.out.results.new3);
check('dry: nothing changed', JSON.stringify(d.texts) === JSON.stringify(slides), d.texts);
const w = run(slides, { action: 'replace-question-ids', deck: DECK, pairs });
check('new1 replaced', w.texts[1][0] === 'question_id: 111111111111\nquestion_role: example\ntype: mcq', w.texts[1]);
check('new10 untouched', w.texts[2][0].startsWith('question_id: new10'), w.texts[2]);
check('multi-part .1/.2 keep their part', w.texts[3][0].startsWith('question_id: 222222222222.1') && w.texts[4][0] === 'question_id: 222222222222.2', [w.texts[3], w.texts[4]]);
check('other line in other box untouched', w.texts[3][1] === 'other box\nquestion_id: keep', w.texts[3]);
check('several IDs in one box, mixed case/spacing', w.texts[5][0] === 'Question_ID :  333333333333  \nquestion_id: new1x\ntext mentions new1 here\nquestion_id: 333333333333.1', w.texts[5]);
check('counts', w.out.results.new3.replaced === 2 && w.out.results.new1.replaced === 1 && w.out.results.new2.replaced === 2, w.out.results);
const bad = run(slides, { action: 'replace-question-ids', deck: DECK, pairs: [['new1', '123']] });
check('bad pair refused', /Bad ID pair/.test(bad.out.error || ''), bad.out);
const act = run(slides, { action: 'delete-everything', deck: DECK, pairs });
check('other actions refused', /Unknown action/.test(act.out.error || ''), act.out);
console.log(fail ? `${fail} FAILED` : 'all passed');
process.exit(fail ? 1 : 0);
