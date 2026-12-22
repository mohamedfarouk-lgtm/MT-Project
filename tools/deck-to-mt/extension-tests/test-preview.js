// Runs engine.js's previewSession() with a simulated window/session (no Chrome needed).
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = (startMark, endMark) => { const a = src.indexOf(startMark); const b = src.indexOf(endMark, a); if (a < 0 || b < 0) throw new Error('not found: ' + startMark); return src.slice(a, b); };
const code = grab('    /* ----- preview: the whole session', '    async function openSessionPdf() {');
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function makeWindow() {
  const els = {};
  const el = id => (els[id] = els[id] || { id, textContent: '', innerHTML: '', style: { setProperty() {} }, dataset: {} });
  const doc = { html: '', open() {}, write(h) { this.html += h; }, close() {}, getElementById: el, querySelectorAll: () => [] };
  return { document: doc, IntersectionObserver: class { observe() {} }, els };
}
async function run(session, label) {
  const w = makeWindow();
  const env = {
    window: { open: () => w, MTValidate: null }, location: { origin: 'https://content-tools.nagwa.com' },
    fetch: async () => ({ ok: false }), AbortController, setTimeout, clearTimeout, URL, Blob, TextDecoder, atob, console,
    assetUrl: (path, version) => '/asset?path=' + encodeURIComponent(path) + '&v=' + version,
    getSession: async () => session, sid: '708102731948', SAT: '/session-authoring-tool/api', T: 'The School Garden Project',
    log: m => console.log('LOG', m), esc,
    sl: [{ n: 4, slideId: 'S4' }, { n: 5, slideId: 'S5' }],
    qs: [
      { kind: 'q', n: 7, id: '650105253638', role: 'example', text: 'type: mcq\nlanguage: en\n\n@STEM\nWhy did Zeina decide the school playground needed to be improved?\n\n@CHOICES\n-It was too loud for studying.\n*It was empty, gray, and students threw trash on the ground.' },
      { kind: 'q', n: 8, id: '865195492180', role: 'interactive_example', text: 'type: frq\n@STEM\nHow did Zeina show honesty?\n@ANSWER\nShe admitted it.' },
    ],
    pl: { sections: [{ title: 'The School Garden Project' }], items: [] },
  };
  env.pl.items = [{ kind: 's', n: 4, slideId: 'S4' }, env.qs[0], env.qs[1], { kind: 's', n: 5, slideId: 'S5' }];
  const names = Object.keys(env);
  const fn = new Function(...names, 'return previewSession;\n' + code);  // as in the engine, where this part is below the run's return (v1.38.1)
  await fn(...names.map(k => env[k]))();
  const sheets = Object.values(w.els).filter(e => /^sheet-/.test(e.id));
  const html = w.els.pages.innerHTML;
  const status = w.els.status.textContent;
  console.log(`\n[${label}] pages=${w.els.tot.textContent} status="${status}"`);
  return { html, status, total: +w.els.tot.textContent };
}
(async () => {
  let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
  // 1) session lists questions as {kind:'question', questionId}
  const a = await run({ items: [{ kind: 'slide', slideId: 'S4' }, { kind: 'question', questionId: '650105253638.01', role: 'example' }, { kind: 'question', questionId: '865195492180.01', role: 'interactive_example' }, { kind: 'slide', slideId: 'S5' }], sections: [{ title: 'The School Garden Project' }] }, 'questionId field');
  const edited = await run({ items: [{kind:'slide', slideId:'S4'}, {kind:'question', questionId:'650105253638'}],
    slideRefs:{S4:{previewPngPath:'recompiled.png', sourceHash:'new-revision'}} }, 'saved edit');
  ok('preview loads the latest saved image', edited.html.includes('recompiled.png&amp;v=new-revision') || edited.html.includes('recompiled.png&v=new-revision'));
  ok('title + toc + 2 slides + 2 questions + thank you = 7 pages', a.total === 7);
  ok('MCQ text shown with lettered choices', a.html.includes('Why did Zeina decide') && a.html.includes('<b>B</b>') && a.html.includes('qch ok'));
  ok('FRQ answer shown', a.html.includes('She admitted it.'));
  ok('question header has role name', a.html.includes('Interactive Example'));
  // 2) session uses another field name: question_id
  const b = await run({ items: [{ kind: 'slide', slideId: 'S4' }, { kind: 'question', question_id: '650105253638.01' }, { kind: 'slide', slideId: 'S5' }] }, 'question_id field');
  ok('other field name still finds the question', b.html.includes('Why did Zeina decide'));
  // 3) session list has no recognisable questions -> deck order
  const c = await run({ items: [{ kind: 'slide', slideId: 'S4' }, { kind: 'slide', slideId: 'S5' }] }, 'no questions in session list');
  ok('falls back to deck order with both questions', c.html.includes('Why did Zeina decide') && c.html.includes('How did Zeina show honesty') && /deck order/.test(c.status));
  console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
