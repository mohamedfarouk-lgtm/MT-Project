// node test-blocks.js ../extension — the editing window's block editor (v1.21) on a simulated Session tool page: a one-column
// slide with a table and a two-column slide are opened, edited with the Session tool's own actions (add a table row, type in a
// cell, merge, add / move / delete blocks, undo) and saved; the saved code must be what the Session tool's own writer makes.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
w.Element.prototype.scrollIntoView = function () {};
w.document.execCommand = () => true;
Object.assign(w, { Response });
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${typeof got === 'string' ? got.slice(0, 400) : JSON.stringify(got)})`}`); if (!c) fails++; };

const SID = '125180624168';
let n = 0;
const W = (type, content, extra = {}) => ({ id: 'w' + (++n), type, position: { x: 0, y: n * 10, width: 100, height: 10 }, angle: 0, zIndex: n, locked: false, visible: true, style: {}, content, ...extra });
const table = '<table><colgroup><col style="width: 50%"><col style="width: 50%"></colgroup><tbody><tr><td><strong>Word</strong></td><td><strong>Meaning</strong></td></tr><tr><td>cat</td><td>a pet</td></tr></tbody></table>';
const header = (title, body) => `\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = low]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${SID}}\n    \\sessioncountry{eg}\n    \\subject{English}\n    \\languageofinstruction{en}\n    \\grade{02}\n    \\term{1}\n    \\sessiontitle{Test}\n    \\slidestandalone{${title}}{\n\n${body}\n\n    }\n\\end{document}\n`;
const slides = {
  S1: { widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'column', widgets: [W('text', { kind: 'text', html: '<p>Read the table.</p>' }), W('table', { kind: 'table', html: table })] } },
  S3: { widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'column', widgets: [
    W('image', { kind: 'image', src: 'data/new_sessions/125180624168/slides/S3/S3_fig1.png', alt: '', metadata: { widthUnit: '%', widthValue: 60 } }),
    W('text', { kind: 'text', html: '<p>Between</p>' }),
    W('image', { kind: 'image', src: 'data/new_sessions/125180624168/slides/S3/S3_fig2.png', alt: '', metadata: { widthUnit: '%', widthValue: 60 } })] } },
  S2: { widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'two-columns', widgets: [
    W('text', { kind: 'text', html: '<p>Left words</p>' }, { layout: { column: 'left' } }), W('text', { kind: 'text', html: '<p>Right words</p>' }, { layout: { column: 'right' } })] } },
};
for (const [id, s] of Object.entries(slides)) { s.tex = header('Vocabulary', 'OLD BODY'); s.slideRef = { slideId: id, slideTitle: 'Vocabulary', slideType: 'instructional' }; s.previewPngPath = `p/${id}.png`; }
const meta = { language: 'en', grade: '2', country: 'eg', subject: 'English', term: '1', sessionTitle: 'Test' };
const saves = [], compiles = [];
w.fetch = async (url, init = {}) => {
  const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', '');
  const body = init.body ? JSON.parse(init.body) : null;
  const J = x => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
  if (P === '/new-session') return J({ session: { sessionId: SID, meta, items: Object.keys(slides).map(k => ({ kind: 'slide', slideId: k })), slideRefs: Object.fromEntries(Object.entries(slides).map(([k, s]) => [k, s.slideRef])) } });
  if (P === '/new-session/slide-widget') { const s = slides[u.searchParams.get('slide_id')]; return J({ ...JSON.parse(JSON.stringify(s)) }); }
  if (P === '/new-session/slide-widget/compile') { compiles.push(body); return J({ previewPngPath: 'p/new.png' }); }
  if (P === '/new-session/slide-widget/save') { saves.push(body); return J({ ok: true }); }
  return J({});
};
w.localStorage.setItem('session-builder.last-active-session-id', SID);
for (const f of ['sat-editor.js', 'layout-parts.js', 'question-parts.js', 'engine.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
const R = w.document.getElementById('d2m-host').shadowRoot;
const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 200; i++) { const v = f(); if (v) return v; await tick(10); } throw new Error('timed out: ' + what); };
const S = w.D2M_SAT;
const satTex = (canvas) => S.slideTex(canvas, 'Vocabulary', 'instructional', { ...meta, newMetasessionId: SID }, S.lang('en')).tex;
const bodyOf = tex => (/\\slidestandalone\{Vocabulary\}\{\n\n([\s\S]*)\n\n {4}\}/.exec(tex) || [])[1];
const mouse = (el, opts = {}) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, ...opts }));
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));

(async () => {
  R.getElementById('d2m-review').click();
  const item = await until(() => R.querySelector('#d2m-rv .item[data-id="S1"]'), 'slide list');
  // 1. one-column slide with a table
  click(item);
  await until(() => R.querySelector('#d2m-rv .blk table'), 'table block');
  ok(R.querySelectorAll('#d2m-rv .blk').length === 2 && /column layout/.test(R.querySelector('#rv-msg').textContent), 'one-column slide opened as blocks (text, table)');
  const cell = (r, c) => [...R.querySelectorAll('#d2m-rv .blk table tr')][r].querySelectorAll('td,th')[c];
  ok(cell(1, 0).getAttribute('contenteditable') === 'true', 'table cells are editable');
  mouse(cell(1, 0)); await tick();
  ok(R.querySelector('#rv-tbar').classList.contains('on'), 'table tools shown when a cell is picked');
  click(R.querySelector('#tb-rb')); await tick();
  ok(R.querySelectorAll('#d2m-rv .blk table tr').length === 3, 'Row below → 3 rows');
  const c = cell(2, 0); c.innerHTML = 'dog'; c.dispatchEvent(new w.Event('input', { bubbles: true }));
  const c2 = cell(2, 1); c2.innerHTML = 'a <strong>pet</strong> too'; c2.dispatchEvent(new w.Event('input', { bubbles: true }));
  await tick();
  // merge the header row
  mouse(cell(0, 0)); await tick(); mouse(cell(0, 1), { shiftKey: true }); await tick();
  click(R.querySelector('#tb-m')); await tick();
  ok(/non-anchor cell is empty/.test(R.querySelector('#rv-msg').textContent) && !/colspan/.test(R.querySelector('#d2m-rv .blk table').outerHTML), "the Session tool's rule: no merge while the other cell has text (its message shown)");
  const h2 = cell(0, 1); h2.innerHTML = ''; h2.dispatchEvent(new w.Event('input', { bubbles: true })); await tick();
  mouse(cell(0, 0)); await tick(); mouse(cell(0, 1), { shiftKey: true }); await tick();
  click(R.querySelector('#tb-m')); await tick();
  ok(/colspan="2"/.test(R.querySelector('#d2m-rv .blk table').outerHTML), 'Shift+click two cells + Merge → one header cell');
  // add a text block at the top, then move it down past the table
  click(R.querySelector('#d2m-rv .bcol .add button[data-t="text"]')); await tick();
  const texts = () => [...R.querySelectorAll('#d2m-rv .blk')].map(b => b.querySelector('table') ? 'TABLE' : b.textContent.replace(/[↑↓✕]/g, '').trim());
  ok(texts()[0] === 'New text', 'a text block added at the top', texts());
  const first = R.querySelectorAll('#d2m-rv .blk')[0].querySelector('.tx'); first.innerHTML = '<p>Look at the words.</p>'; first.dispatchEvent(new w.Event('input', { bubbles: true }));
  click(R.querySelectorAll('#d2m-rv .blk')[0].querySelector('[data-a="down"]')); await tick();
  ok(texts()[0] === 'Read the table.' && texts()[1] === 'Look at the words.', 'moved down one place', texts());
  // undo the move, then redo it
  click(R.querySelector('#rv-undo')); await tick();
  ok(texts()[0] === 'Look at the words.', 'Undo puts the move back', texts());
  click(R.querySelector('#rv-redo')); await tick();
  ok(texts()[1] === 'Look at the words.', 'Redo moves it again', texts());
  // save
  await R.querySelector('#rv-save').onclick(); await tick();
  const sv = saves[saves.length - 1];
  ok(!!sv && sv.slideId === 'S1' && compiles.length === 1 && compiles[0].previewOnly === false, 'compiled for real, then saved');
  const want = bodyOf(satTex(sv.widgetCanvas));
  ok(!!want && sv.tex === header('Vocabulary', want), 'saved code = the Session tool\'s own writer for the saved blocks, in the stored header', sv && sv.tex);
  ok(/\\multicolumn\{2\}/.test(sv.tex) && /dog & a \\textbf\{pet\} too/.test(sv.tex) && sv.tex.indexOf('Read the table.') < sv.tex.indexOf('Look at the words.') && sv.tex.indexOf('Look at the words.') < sv.tex.indexOf('tabular'), 'the code has the merge, the typed cells and the new order', sv.tex);
  ok(sv.widgetCanvas.layoutKind === 'column' && sv.widgetCanvas.exportMode === 'flow' && !sv.widgetCanvas.manualTexOverride, 'still a one-column slide, no TeX override');
  ok(!/contenteditable|class="on"/.test(JSON.stringify(sv.widgetCanvas)), 'no editing marks saved in the blocks');
  // delete the text block that was added
  const added = [...R.querySelectorAll('#d2m-rv .blk')].find(b => /Look at the words/.test(b.textContent));
  click(added.querySelector('[data-a="del"]')); await tick();
  ok(!texts().includes('Look at the words.'), 'block deleted', texts());
  // 2. a two-column slide: blocks in their columns, saved as two columns
  click(R.querySelector('#d2m-rv .item[data-id="S2"]'));
  await until(() => R.querySelectorAll('#d2m-rv .bcol').length === 2 && /two-columns/.test(R.querySelector('#rv-msg').textContent), 'two columns');
  const cols = [...R.querySelectorAll('#d2m-rv .bcol')].map(c => c.querySelector('.lbl').textContent + ':' + c.textContent.replace(/[↑↓✕]|\+ Text|\+ Table/g, '').replace(/^(Left|Right)/, '').trim());
  ok(cols[0] === 'Left:Left words' && cols[1] === 'Right:Right words', 'each block in its column', cols);
  const right = R.querySelectorAll('#d2m-rv .bcol')[1];
  click(right.querySelectorAll('.add')[1].querySelector('button[data-t="table"]')); await tick();
  ok(R.querySelectorAll('#d2m-rv .bcol')[1].querySelector('table') !== null, 'a table added in the right column');
  await R.querySelector('#rv-save').onclick(); await tick();
  const s2 = saves[saves.length - 1];
  ok(s2.slideId === 'S2' && s2.widgetCanvas.layoutKind === 'two-columns' && /minipage/.test(s2.tex) && s2.tex.indexOf('Left words') < s2.tex.indexOf('Right words') && s2.tex.indexOf('Right words') < s2.tex.indexOf('tabular'), 'saved as two columns: the table under the right column\'s text', s2.tex);
  ok(s2.tex === header('Vocabulary', bodyOf(satTex(s2.widgetCanvas))), 'two columns: saved code = the Session tool\'s writer');
  ok(Array.isArray(s2.assets), "the writer's assets list is sent with the save");
  // 3. pictures keep their order (the server numbers picture files by order): text may pass a picture, two pictures may not swap
  click(R.querySelector('#d2m-rv .item[data-id="S3"]'));
  await until(() => R.querySelectorAll('#d2m-rv .blk img').length === 2, 'two pictures');
  const kinds = () => [...R.querySelectorAll('#d2m-rv .blk')].map(b => b.querySelector('img') ? (b.querySelector('img').src.match(/fig\d/) || ['?'])[0] : 'text');
  click(R.querySelectorAll('#d2m-rv .blk')[1].querySelector('[data-a="up"]')); await tick();
  ok(kinds().join() === 'text,fig1,fig2', 'text moved above a picture', kinds());
  click(R.querySelectorAll('#d2m-rv .blk')[2].querySelector('[data-a="up"]')); await tick();
  ok(kinds().join() === 'text,fig1,fig2' && /Two pictures can't change places/.test(R.querySelector('#rv-msg').textContent), "two pictures can't swap (move undone, message shown)", kinds());
  click(R.querySelector('#rv-redo')); await tick();
  ok(kinds().join() === 'text,fig1,fig2', 'Redo does not bring the refused move back', kinds());
  click(R.querySelectorAll('#d2m-rv .blk')[1].querySelector('[data-a="up"]')); await tick();
  ok(kinds().join() === 'fig1,text,fig2', 'a picture may still move past text', kinds());
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
