// node test-oq-direction.js ../extension/engine.js — ordering of letters/words goes horizontal, statements stay vertical (v1.17).
// The preview below copies the Questions tool's own select (.oq-direction-selector, data-question-id) and its change handler
// (_handleOQDirectionChange: sets the part's direction, then re-renders the preview), read 2026-12-03. Needs: cd ../mmt && npm ci.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = head => { const a = src.indexOf(head); if (a < 0) throw new Error('not found: ' + head); return src.slice(a, src.indexOf('\n  }\n', a) + 4); };
const sleep = () => Promise.resolve();
const oqHorizontal = new Function(grab('  function oqHorizontal(part) {') + '\nreturn oqHorizontal;')();
const qatOrderDirections = new Function('sleep', 'oqHorizontal', grab('  async function qatOrderDirections(fr) {') + '\nreturn qatOrderDirections;')(sleep, oqHorizontal);

function tool(questions, { noSelect = [] } = {}) {
  const w = new JSDOM('<body><div id="questionsPreview"></div></body>').window, d = w.document;
  const app = { QuestionType: { ORDERING: 'ordering' }, questions, questionOQDirections: {} };
  const render = () => {
    d.getElementById('questionsPreview').innerHTML = questions.map(q => `<div class="question-preview" data-id="${q.metadata.id}">${
      q.parts.some(p => p.type === 'ordering') && !noSelect.includes(q.metadata.id) ? `<select class="oq-direction-selector" data-question-id="${q.metadata.id}"><option value="vertical" ${(app.questionOQDirections[q.metadata.id] ?? 'vertical') === 'vertical' ? 'selected' : ''}>Vertical</option><option value="horizontal" ${app.questionOQDirections[q.metadata.id] === 'horizontal' ? 'selected' : ''}>Horizontal</option></select>` : ''}</div>`).join('');
  };
  d.getElementById('questionsPreview').addEventListener('change', e => {
    if (!e.target.classList.contains('oq-direction-selector')) return;
    const id = e.target.dataset.questionId, v = e.target.value; app.questionOQDirections[id] = v;
    const q = questions.find(q => q.metadata.id === id); q && q.parts.forEach(p => { if (p.type === 'ordering') p.direction = v; });
    render();
  });
  render(); w.app = app;
  return { w, d: () => d, app };
}
const oq = (id, stem, choices) => ({ metadata: { id }, parts: [{ type: 'ordering', stem, choices }] });
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };

ok('words → sentence (S07)', oqHorizontal({ stem: '<p>Put the words in the correct order to make a sentence.</p>', choices: ['catch', 'You', 'can’t', 'me.'] }));
ok('letters → word', oqHorizontal({ stem: 'Put the letters in order to make a word.', choices: ['t', 'a', 'c'] }));
ok('one-word items, other stem', oqHorizontal({ stem: 'Put in order.', choices: ['<p>Grandma</p>', 'opens', 'the', 'door.'] }));
ok('statements stay vertical', !oqHorizontal({ stem: 'Put the sentences in the correct order.', choices: ['The fox is hungry.', 'He climbs on the fox’s nose.', 'Grandma saves him.'] }));
ok('events stay vertical', !oqHorizontal({ stem: 'Order the events of the story.', choices: ['Grandma bakes', 'He runs away', 'The fox helps'] }));

(async () => {
  const qs = [
    oq('q1', 'Put the words in the correct order to make a sentence.', ['catch', 'You', 'can’t', 'me.']),
    { metadata: { id: 'q2' }, parts: [{ type: 'mcq', stem: 'Choose the words.', choices: ['a', 'b'] }] },
    oq('q3', 'Put the sentences in order.', ['The fox is hungry.', 'Grandma saves him.']),
    oq('q4', 'Put the letters in order to make a word.', ['t', 'a', 'c']),
  ];
  const t = tool(qs); const r = await qatOrderDirections(t);
  ok('set through the tool\'s own select: words + letters', JSON.stringify(r) === JSON.stringify({ set: [1, 4], failed: [] }));
  ok('the parts now say horizontal (what Create JSON reads)', qs[0].parts[0].direction === 'horizontal' && qs[3].parts[0].direction === 'horizontal' && t.app.questionOQDirections.q1 === 'horizontal');
  ok('statements and other types untouched', qs[2].parts[0].direction === undefined && qs[1].parts[0].direction === undefined && !('q3' in t.app.questionOQDirections));
  ok('second pass does nothing', JSON.stringify(await qatOrderDirections(t)) === JSON.stringify({ set: [], failed: [] }));

  const qs2 = [oq('q1', 'Put the words in order.', ['go', 'home'])];
  const r2 = await qatOrderDirections(tool(qs2, { noSelect: ['q1'] }));
  ok('no select in the preview: reported as failed', r2.failed.length === 1 && !r2.set.length);

  const w = new JSDOM('<body></body>').window;
  ok('no app in the frame: nothing done', JSON.stringify(await qatOrderDirections({ w, d: () => w.document })) === JSON.stringify({ set: [], failed: [] }));

  // the strict log: a failure stops the send
  const oqLog = new Function('esc', 'log', grab('  function oqLog(r, names, strict) {') + '\nreturn oqLog;')(s => s, () => {});
  let threw = false; try { oqLog({ set: [], failed: [1] }, ['new03'], true); } catch (e) { threw = /new03/.test(e.message) && /Nothing was sent/.test(e.message); }
  ok('strict: a failure stops the send, named', threw);
  process.exit(fail ? 1 : 0);
})();
