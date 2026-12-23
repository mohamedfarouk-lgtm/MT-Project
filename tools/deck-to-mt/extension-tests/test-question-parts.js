// node test-question-parts.js ../extension — v1.41.0 (Mohamed): a question's JSON read into texts, written back with only the edited
// texts changed, and changed from any of the seven types we use to any other. Real questions of G3 T2 English S05–S07
// (fixtures/questions.json). QUESTIONS=<file of { id: { content } }> also checks every question in that file. No network.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const w = new JSDOM('<!DOCTYPE html><body></body>', { runScripts: 'outside-only' }).window;
const src = path.join(extDir, 'question-parts.js');
if (!fs.existsSync(src)) { console.log('FAIL question-parts.js is missing'); process.exit(1); }
w.eval(fs.readFileSync(src, 'utf8'));
const Q = w.D2M_QUESTION, S = JSON.stringify, copy = x => JSON.parse(S(x));
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/questions.json'), 'utf8')), part = k => copy(F[k].content.parts[0]);
const TYPES = ['mcq', 'mrq', 'string', 'frq', 'gap', 'ordering', 'matching'], P = t => `<p><span>${t}</span></p>`;
const M = m => new w.Map(m);

// texts
const m = part('mcq');
ok(Q.segments(m.stem).map(s => s.text).join('|') === 'Choose the correct answer.|I drink | milk every day.', 'the texts in order, the blank is not one', Q.segments(m.stem));
ok(Q.setSegments(m.stem, M([[2, ' milk & <tea>.']])) === m.stem.replace(' milk every day.', ' milk &amp; &lt;tea&gt;.'), 'only that text changes; typed signs are escaped');
ok(Q.setSegments(m.stem, M([[2, ' milk every day.']])) === m.stem, 'a text typed back the same changes nothing');
ok(Q.setSegments('<p><span title="a > b">x &amp; y&nbsp;</span></p>', M([[0, 'x & z\u00a0']])) === '<p><span title="a > b">x &amp; z&nbsp;</span></p>', 'a > inside a tag, &amp; and &nbsp; survive');

// nothing edited → the same bytes; every real question passes the check
const all = Object.fromEntries(Object.values(F).map(q => [q.id, q]));
if (process.env.QUESTIONS) Object.assign(all, JSON.parse(fs.readFileSync(process.env.QUESTIONS, 'utf8')));
let n = 0; const bad = [];
for (const [id, q] of Object.entries(all)) for (const p of q.content.parts) {
  n++; const f = Q.fields(p);
  if (S(Q.write(p, M([]))) !== S(p)) bad.push([id, p.n, 'no edit']);
  if (S(Q.write(p, M(f.map(x => [x.key, x.html])))) !== S(p)) bad.push([id, p.n, 'same texts written']);
  // every text edited and edited back: every copy followed
  const mark = Q.write(p, M(f.map(x => [x.key, x.plain ? x.html + '~' : Q.setSegments(x.html, M(Q.segments(x.html).map(s => [s.i, s.text + '~'])))])));
  if (S(mark).replace(/~/g, '') !== S(p)) bad.push([id, p.n, 'marked and unmarked']);
  if (Q.check({ parts: [p] }).length) bad.push([id, p.n, Q.check({ parts: [p] })]);
}
ok(!bad.length, `${n} real parts: no edit gives the same bytes, and all pass the check`, bad.slice(0, 5));

// copies of a text follow it
let e = Q.write(m, M([['choice:2', P('much')]]));
ok(e.choices[2].value === P('much') && e.correct_answer.value === P('much') && e.correct_answer.label === 'C' && m.choices[2].value === P('some'), 'mcq: the correct answer follows its choice; the original is not touched', e.correct_answer);
e = Q.write(m, M([]), [0]); ok(e.choices.map(c => c.is_correct).join() === 'true,false,false' && S(e.correct_answer) === S({ label: 'A', value: P('an') }), 'mcq: another correct answer', e.correct_answer);
e = Q.write(part('mrq'), M([['choice:3', P('Food makes us strong.')]])); ok(e.correct_answer[1].value === P('Food makes us strong.') && e.correct_answer.length === 3, 'mrq: its answer list follows', e.correct_answer);
e = Q.write(part('string'), M([['answer:0', P('ee')]])); ok(e.guidelines[0].student_answer === 'ee' && e.guidelines[0].mark === 1, 'string: the guideline follows', e.guidelines);
e = Q.write(part('gap'), M([['key:0', 'iron & zinc']])); ok(e.gap_keys[0].value === 'iron & zinc' && /Meat gives you iron &amp; zinc to make/.test(e.correct_answer) && /give you vitamins to/.test(e.correct_answer), 'gap: the filled-in text follows', e.correct_answer);
e = Q.write(part('gap'), M([['stem', part('gap').stem.replace('Meat', 'Fish')]])); ok(/Fish gives you protein to/.test(e.correct_answer), 'gap: a word changed in the text changes in the filled-in text');
e = Q.write(part('ordering'), M([['item:0', P('kids')]])); ok(e.items[0].value === P('kids') && e.correct_answer[1] === P('kids'), 'ordering: the right order follows', e.correct_answer);
e = Q.write(part('matching'), M([['a:1', P('Yoghurt')]])); ok(e.items.A[1].value === P('Yoghurt') && e.correct_answer[1].A === P('Yoghurt') && /_03\.svg/.test(e.correct_answer[1].B), 'matching: the pairs follow', e.correct_answer[1]);

// the check
const C = (p, map, cor) => Q.check({ parts: [Q.write(p, M(map || []), cor)] });
ok(C(m, [['choice:0', P('some ')]]).length === 1 && C(m, [['choice:0', P('Some')]]).length === 0, 'two equal choices refused; another capital is another choice');
ok(C(m, [['choice:0', P(' ')]]).length === 1 && C(m, [], []).length === 1 && C(m, [], [0, 1]).length === 1, 'an empty choice, no correct answer and two correct answers refused');
ok(C(part('mrq'), [], [0]).length === 1 && C(part('mrq'), [], [0, 1]).length === 0, 'mrq needs two or more');
ok(C(m, [['stem', '<p><span> </span></p>']]).length === 1, 'an empty question refused');
ok(Q.check({ parts: [{ ...m }, C && Q.write(m, M([]), [])] })[0].startsWith('Part 2'), 'a problem names its part');

ok(/teaching ourselves how/.test(Q.write({ ...part('gap'), stem: '<p><span>teaching </span><span data-node-type="blank-line" data-node-variation="gap"> </span><span>how. s</span><span data-node-type="blank-line" data-node-variation="gap"> </span><span>t</span></p>' }, M([['key:2', 'ourselves'], ['key:0', 'ee']])).correct_answer)
  && /how\. seet</.test(Q.write({ ...part('gap'), stem: '<p><span>teaching </span><span data-node-type="blank-line" data-node-variation="gap"> </span><span>how. s</span><span data-node-type="blank-line" data-node-variation="gap"> </span><span>t</span></p>' }, M([['key:2', 'ourselves'], ['key:0', 'ee']])).correct_answer), 'gap: a missing space after a whole word is added (706128129613), letters inside a word stay joined');

// the question text as typed text
const g = part('gap');
ok(Q.stemText(m.stem) === 'Choose the correct answer.\nI drink ___ milk every day.', 'a blank is ___, a new line a new line', Q.stemText(m.stem));
ok(Q.stemHtml('Complete.\nI drink ___ & eat.', m.stem, 'string') === '<p><span>Complete.<br>I drink </span><span data-node-type="blank-line" data-node-variation="space">&nbsp;</span><span> &amp; eat.</span></p>', 'typed text back to the question\'s code', Q.stemHtml('Complete.\nI drink ___ & eat.', m.stem, 'string'));
const au = part('string'), sound = /<span class="audio-wrapper"[\s\S]*?<\/audio><\/span>/.exec(au.stem)[0];
ok(Q.stemHtml(Q.stemText(au.stem), au.stem, 'string').includes(sound) && Q.stemHtml('Only words', au.stem, 'mcq').includes(sound), 'the audio stays, also when its mark is deleted');

// every type to every type
const ANS = { mcq: { texts: ['one', 'two', 'three'], correct: [1] }, mrq: { texts: ['one', 'two', 'three', 'four'], correct: [0, 2] }, string: { texts: ['some', 'any'] }, frq: { texts: ['I like milk.'] },
  gap: { texts: ['red', 'blue'], extra: ['green'] }, ordering: { texts: ['I', 'like', 'the', 'red', 'the'] }, matching: { pairs: [['Soup', 'hot'], ['Ice', 'cold'], ['Tea', 'warm']] } };
const kinds = v => Array.isArray(v) ? [v.length ? kinds(v[0]) : 'empty'] : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => k !== 'explanation' && k !== 'correct_order').sort().map(k => [k, kinds(v[k])])) : typeof v;
for (const from of TYPES) for (const to of TYPES) {
  const p = part(from); if (from !== 'mcq') p.explanation = P('Because.');
  const stem = to === 'gap' ? Q.stemHtml('Fill in.\nA ___ and a ___ pen.', p.stem, 'gap') : undefined;
  const r = Q.changeType(p, to, ANS[to], stem), pr = Q.check({ parts: [r] });
  const shape = S(kinds(r)) === S(kinds(part(to)));
  const media = (p.stem.match(/src="[^"]+"/g) || []).every(x => r.stem.includes(x));
  if (!(r.type === to && !pr.length && shape && media && r.n === p.n && S(r.explanation) === S(p.explanation))) ok(false, `${from} → ${to}`, { pr, r: kinds(r), want: kinds(part(to)) });
  else ok(true, `${from} → ${to}`);
}
let r = Q.changeType(m, 'string', { texts: ['some'] });
ok(r.ai_template_id === '810101820742' && r.guidelines[0].student_answer === 'some' && r.guidelines[0].mark === 1 && r.guidelines[0].comment === 'Correct answer.' && !('choices' in r), 'string: its template and guideline');
ok(Q.changeType(m, 'frq', { texts: ['x'] }).ai_template_id === '360195767417', 'frq: its template');
r = Q.changeType(m, 'ordering', ANS.ordering);
ok(r.direction === 'horizontal' && r.correct_answer.map(x => x.replace(/<[^>]+>/g, '')).join(' ') === 'I like the red the' && r.items.map(i => i.display_order).join() === '1,2,3,4,5' && r.items.some(i => i.display_order !== i.correct_order) && r.items.every(i => i.value === r.correct_answer[i.correct_order - 1]), 'ordering: shuffled, the right order kept', r.items);
r = Q.changeType(m, 'matching', ANS.matching);
ok(r.items.B.some((b, i) => b.matches !== `A${i + 1}`) && r.items.B.every((b, i) => b.label === `B${i + 1}`) && r.correct_answer.map(c => (c.A + c.B).replace(/<[^>]+>/g, '')).join() === 'Souphot,Icecold,Teawarm', 'matching: the right side shuffled, the pairs kept', r.items.B);
r = Q.changeType(m, 'gap', ANS.gap, Q.stemHtml('A ___ and a ___ pen.', m.stem, 'gap'));
ok((r.stem.match(/data-node-variation="gap"/g) || []).length === 2 && r.correct_answer === P('A red and a blue pen.') && r.gap_keys.filter(k => !k.correct_order).map(k => k.value).join() === 'green', 'gap: its blanks, its filled-in text, the extra word', r);
ok(/data-node-variation="space"/.test(Q.changeType(g, 'mcq', ANS.mcq).stem) && !/variation="gap"/.test(Q.changeType(g, 'mcq', ANS.mcq).stem), 'a gap\'s blanks become ordinary blanks');
ok(/dir="rtl"/.test(Q.changeType(m, 'frq', { texts: ['الطعام مفيد'] }).acceptable_answers[0]), 'an Arabic answer reads right to left');
const no = (t, a, s) => Q.check({ parts: [Q.changeType(m, t, a, s)] }).length;
ok(no('mrq', { texts: ['a', 'b'], correct: [0] }) && no('ordering', { texts: ['a', 'b'] }) && no('matching', { pairs: [['a', 'b']] }) && no('string', { texts: [] }) && no('gap', ANS.gap) && no('gap', ANS.gap, Q.stemHtml('___ ___ ___', m.stem, 'gap')), 'too few answers, and words that don\'t fit the gaps, refused');

// what is carried over
ok(S(Q.answersOf(m, 'string')) === S({ texts: ['some'] }) && S(Q.answersOf(m, 'mrq')) === S({ texts: ['an', 'a', 'some'], correct: [2] }) && S(Q.answersOf(m, 'gap')) === S({ texts: ['some'], extra: ['an', 'a'] }), 'the choices are carried over', [Q.answersOf(m, 'string'), Q.answersOf(m, 'gap')]);
ok(S(Q.answersOf(g, 'string')) === S({ texts: ['vitamins', 'protein'] }) && S(Q.answersOf(g, 'gap')) === S({ texts: ['vitamins', 'protein'], extra: ['sugar'] }) && Q.answersOf(part('ordering'), 'frq').texts[0] === 'The children can dress themselves.' && S(Q.answersOf(m, 'matching')) === S({ pairs: [] }), 'gap words, an ordered sentence; nothing for matching');

// not for this window
ok(Q.cannotEdit(F.mcq.content) === '' && Q.cannotEdit(F.reading.content) === '' && /counting/.test(Q.cannotEdit({ parts: [{ type: 'counting', stem: '' }] })) && /formula/.test(Q.cannotEdit({ parts: [{ ...m, stem: '<p><math-field>x</math-field></p>' }] })) && /table/.test(Q.cannotEdit({ parts: [m], statement: '<table></table>' })), 'other types, formulas and tables are for the Session tool');
ok(!Q.hasSound(F.mcq.content, []) && Q.hasSound(F.string.content, []) && Q.hasSound(F.mcq.content, ['1_01_hint.mp3']), 'audio and voice-overs are noticed');

// drawn for typing: only the texts can be edited, nothing in the question's code can run here
const d = new JSDOM(Q.draw('<p onclick="x()"><b>Hi</b> <span dir="rtl" style="color:red">نص</span><script>alert(1)</script><span data-node-type="blank-line" data-node-variation="space"> </span><img onerror="x()" src="1_01.svg" alt="a &quot;b"></p>', { edit: true, src: n => '/files/' + n })).window.document;
ok(!d.querySelector('script,[onclick],[onerror]') && d.querySelector('b [data-seg="0"][contenteditable="true"]').textContent === 'Hi' && d.querySelector('[dir="rtl"] [data-seg="2"]') && d.querySelector('img').getAttribute('src') === '/files/1_01.svg' && d.querySelectorAll('.bl').length === 1, 'drawn: texts to type in, the blank and picture fixed, no script', d.body.innerHTML);
ok([...new JSDOM(Q.draw(m.stem, { edit: true })).window.document.querySelectorAll('[data-seg]')].map(x => x.textContent).join('|') === Q.segments(m.stem).map(s => s.text).join('|') && !/contenteditable/.test(Q.draw(m.stem)), 'its numbers are the segments\' numbers');
// what the writer must correct in the deck
const CH = (a, b) => Q.changes({ parts: [a] }, { parts: [b] }).map(c => `${c.where}: ${c.from} → ${c.to}`);
ok(S(CH(m, Q.write(m, M([[ 'stem', m.stem.replace('every day', 'every morning')]])))) === S(['Question: Choose the correct answer. I drink ___ milk every day. → Choose the correct answer. I drink ___ milk every morning.']), 'the old and the new text', CH(m, Q.write(m, M([['stem', m.stem.replace('every day', 'every morning')]]))));
ok(S(CH(m, Q.changeType(m, 'string', { texts: ['some'] }))) === S(['Type: Multiple choice → Short written answer', 'Answers: an / a / ✓ some → some']) && S(CH(m, oth0())) === S(['Answers: an / a / ✓ some → ✓ an / a / some']) && !CH(m, copy(m)).length, 'a new type or correct answer', CH(m, Q.changeType(m, 'string', { texts: ['some'] })));
function oth0() { return Q.write(m, M([]), [0]); }
ok(Q.changes({ statement: '<p><span>One.</span></p><p><span>Two.</span></p>', parts: [m, m] }, { statement: '<p><span>One.</span></p><p><span>Too.</span></p>', parts: [m, oth0()] }).map(c => c.where + c.from).join('|') === 'PassageTwo.|Part 2, answersan / a / ✓ some', 'a passage: only the changed text; a part is named');

// the same question?
const sh = copy(m); sh.choices = [2, 0, 1].map((k, i) => ({ ...m.choices[k], label: 'ABC'[i] })); sh.correct_answer.label = 'A';
const oth = Q.write(m, M([]), [0]), key = { correct_answer: m.correct_answer, choices: m.choices, stem: m.stem, type: m.type, n: m.n };
const same = (a, b, o) => Q.same({ parts: [a] }, { parts: [b] }, o);
ok(same(m, key) && same(m, sh, { anyChoiceOrder: true }) && !same(m, sh), 'key order never matters; the order of choices only when asked');
ok(!same(m, Q.changeType(m, 'string', ANS.string)) && !same(m, oth, { anyChoiceOrder: true }) && !Q.same({ parts: [m], statement: 'a' }, { parts: [m], statement: 'b' }), 'another type, answer or passage is a difference');
// one more accepted answer: the others keep their mark and comment (5 of the 9 real ones have 100)
{ const p = part('string'), t = Q.answersOf(p, 'string').texts; p.guidelines = [...p.guidelines.map(g => ({ ...g, mark: 100, comment: 'Perfect answer!' })), { student_answer: 'nearly', mark: 50, comment: 'Almost.' }];
  const g = Q.changeType(p, 'string', { texts: [...t, 'another'] }).guidelines, h = Q.changeType(p, 'string', { texts: ['another'] }).guidelines;
  ok(S(g) === S([...p.guidelines, { student_answer: 'another', mark: 100, comment: 'Correct answer.' }]), 'string: an answer added, marks and comments kept', g);
  ok(S(h) === S([p.guidelines[p.guidelines.length - 1], { student_answer: 'another', mark: 100, comment: 'Correct answer.' }]), 'string: an answer removed goes with its mark', h); }
// the same to a reader: formatting, shuffled choices and shuffled items don't count; words, type and answers do
const looks = (a, b) => Q.looksSame({ parts: [a] }, { parts: [b] });
ok(looks(m, sh) && looks(m, { ...m, stem: m.stem.replace(/<span>/g, '<span class="x">') }) && !looks(m, oth) && !looks(m, Q.changeType(m, 'string', ANS.string)) && !looks(m, Q.write(m, M([['choice:0', P('one')]]))) && !Q.looksSame({ parts: [m] }, { parts: [m, m] }), 'looks the same');
ok(Q.looksSame({ parts: [{ type: 'mcq', stem: '<p>a</p>' }] }, { parts: [{ type: 'mcq', stem: '<p>a</p>' }] }) && !Q.looksSame({ parts: [{ type: 'counting', stem: 'a' }] }, { parts: [{ type: 'opinion', stem: 'a' }] }), 'also for a question it cannot read in full');
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
