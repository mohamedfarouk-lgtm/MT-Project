// node test-arrange.js ../extension — the editing window's Arrange tools and “Edit freely” (v1.33). On a simulated Session
// tool page: free slides are picked (Shift+click, a box), lined up, made one size, spread, tidied and dragged with snapping;
// an override Deck → MT wrote can be saved again, one written by hand can't; a slide in the Session tool's columns is turned
// free, keeps its pictures' order, is saved with its code as a TeX override, and Undo save puts the columns back.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
w.Element.prototype.scrollIntoView = function () {};
w.Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, x: 0, y: 0, width: 1000, height: 562.5, right: 1000, bottom: 562.5 }; };
w.document.execCommand = () => true;
Object.assign(w, { Response });
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${typeof got === 'string' ? got.slice(0, 500) : JSON.stringify(got)})`}`); if (!c) fails++; };

const SID = '125180624168';
const FREE_MARK = '% Deck → MT: a free layout, written from the blocks when saved'; // a slide turned free in the window, not saved yet
const header = body => `\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = low]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${SID}}\n    \\sessioncountry{eg}\n    \\subject{English}\n    \\languageofinstruction{en}\n    \\grade{02}\n    \\term{1}\n    \\sessiontitle{Test}\n    \\slidestandalone{Words}{\n\n${body}\n\n    }\n\\end{document}\n`;
const W = (id, type, pos, content, z, layout) => ({ id, type, position: pos, angle: 0, zIndex: z, locked: false, visible: true, style: {}, content, ...(layout ? { layout } : {}) });
const pic = n => ({ kind: 'image', src: `data/new_sessions/${SID}/slides/A/A_fig${n}.png`, alt: '', metadata: { widthUnit: '%', widthValue: 100, lockAspect: true } });
const free = (widgets, override) => ({ widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', widgets, ...(override ? { manualTexOverride: override } : {}) } });
const slides = {
  // A: four pictures a little off (sizes 20/21/19.5/20.5, tops 10/11.5, 60/59), a text; its override is what Deck → MT writes
  A: free([W('p1', 'image', { x: 5, y: 10, width: 20, height: 30 }, pic(1), 1), W('p2', 'image', { x: 30, y: 11.5, width: 21, height: 31 }, pic(2), 2),
    W('p3', 'image', { x: 5.6, y: 60, width: 19.5, height: 29 }, pic(3), 3), W('p4', 'image', { x: 30.5, y: 59, width: 20.5, height: 30.5 }, pic(4), 4),
    W('t1', 'text', { x: 60, y: 40, width: 30, height: 10 }, { kind: 'text', html: '<p>Words</p>' }, 5)], FREE_MARK),
  // B: a free slide whose override was written by hand in the Session tool
  B: free([W('b1', 'text', { x: 10, y: 10, width: 30, height: 10 }, { kind: 'text', html: '<p>Hand made</p>' }, 1)], 'HAND'),
  // C: listen and repeat in the Session tool's 3 columns (as v1.33 builds it): title, 2 left pictures, 3 words, 1 right picture
  C: { widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'multi-columns', columnVerticalAlign: 'center',
    layoutColumns: [{ id: 'left', widthPct: 25 }, { id: 'words', widthPct: 42 }, { id: 'right', widthPct: 25 }], widgets: [
      W('c0', 'text', { x: 0, y: 0, width: 0, height: 0 }, { kind: 'text', html: '<p><strong>Listen and repeat</strong></p>' }, 1),
      W('cl1', 'image', { x: 0, y: 0, width: 0, height: 0 }, pic(1), 2, { columnId: 'left' }), W('cl2', 'image', { x: 0, y: 0, width: 0, height: 0 }, pic(2), 3, { columnId: 'left' }),
      W('cw1', 'text', { x: 0, y: 0, width: 0, height: 0 }, { kind: 'text', html: '<p style="text-align: center">Cube</p>' }, 4, { columnId: 'words' }),
      W('cw2', 'text', { x: 0, y: 0, width: 0, height: 0 }, { kind: 'text', html: '<p style="text-align: center">Tube</p>' }, 5, { columnId: 'words' }),
      W('cw3', 'text', { x: 0, y: 0, width: 0, height: 0 }, { kind: 'text', html: '<p style="text-align: center">Mule</p>' }, 6, { columnId: 'words' }),
      W('cr1', 'image', { x: 0, y: 0, width: 0, height: 0 }, pic(3), 7, { columnId: 'right' })] } },
  // D: one column with pictures inside a table: not turned free
  D: { widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'column', widgets: [
    W('d1', 'table', { x: 0, y: 0, width: 0, height: 0 }, { kind: 'table', html: '<table><tbody><tr><td><p><img class="uploaded-image" src="x.png" style="width: 60%"></p></td></tr></tbody></table>' }, 1)] } },
};
for (const [id, s] of Object.entries(slides)) { s.tex = header('OLD'); s.slideRef = { slideId: id, slideTitle: 'Words', slideType: 'instructional' }; s.previewPngPath = `p/${id}.png`; }
const meta = { language: 'en', grade: '2', country: 'eg', subject: 'English', term: '1', sessionTitle: 'Test' };
const saves = [], compiles = [];
w.fetch = async (url, init = {}) => {
  const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', '');
  const body = init.body ? JSON.parse(init.body) : null;
  const J = x => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
  if (P === '/new-session') return J({ session: { sessionId: SID, meta, items: Object.keys(slides).map(k => ({ kind: 'slide', slideId: k })), slideRefs: Object.fromEntries(Object.entries(slides).map(([k, s]) => [k, s.slideRef])) } });
  if (P === '/new-session/slide-widget') return J(JSON.parse(JSON.stringify(slides[u.searchParams.get('slide_id')])));
  if (P === '/new-session/slide-widget/compile') { compiles.push(body); return J({ previewPngPath: 'p/new.png' }); }
  if (P === '/new-session/slide-widget/save') { saves.push(body); slides[body.slideId] = { ...slides[body.slideId], widgetCanvas: body.widgetCanvas, tex: body.tex }; return J({ ok: true }); }
  return J({});
};
w.localStorage.setItem('session-builder.last-active-session-id', SID);
for (const f of ['sat-editor.js', 'layout-parts.js', 'engine.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
const R = w.document.getElementById('d2m-host').shadowRoot;
const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
const until = async (f, what, n = 300) => { for (let i = 0; i < n; i++) { const v = f(); if (v) return v; await tick(10); } throw new Error('timed out: ' + what); };
const ptr = (el, type, x, y, shift) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, shiftKey: !!shift }));
const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
const box = id => R.querySelector(`#d2m-rv .w[data-id="${id}"]`);
const msgText = () => R.querySelector('#rv-msg').textContent;
// px on the 1000 × 562.5 test slide for a point in % of the slide
const px = (x, y) => [x * 10, y * 5.625];
const open = async id => { click(R.querySelector(`#d2m-rv .item[data-id="${id}"]`)); await until(() => R.querySelector('#rv-save') && (R.querySelector('#rv-area .w') || R.querySelector('#rv-area .blk')) && R.querySelector(`#rv-pv`).src.includes(`p%2F${id}.png`), 'slide ' + id); await tick(); };
const lastSave = () => saves[saves.length - 1];
const pos = id => lastSave().widgetCanvas.widgets.find(x => x.id === id).position;

(async () => {
  R.getElementById('d2m-review').click();
  await until(() => R.querySelector('#d2m-rv .item[data-id="A"]'), 'slide list');
  // the override check: slide A's override is the window's own code for its blocks → can be saved; B's was hand-written → can't
  const wv = w; // the engine's absoluteTex isn't global: A gets an override equal to what Save writes, by saving once
  await open('A');
  ok(!R.querySelector('#rv-save').disabled && !!R.querySelector('#rv-arr'), 'a free slide opens with the Arrange bar and can be saved');
  await R.querySelector('#rv-save').onclick(); await tick();
  const firstOv = lastSave().widgetCanvas.manualTexOverride;
  await open('B');
  ok(R.querySelector('#rv-save').disabled && /its own code \(a TeX override\)/.test(msgText()), 'an override written by hand in the Session tool is not saved over', msgText());
  await open('A');
  ok(!!firstOv && !R.querySelector('#rv-save').disabled && !/written in the Session tool/.test(msgText()), 'an override Deck → MT wrote (the window\'s own code for the blocks) can be saved again', msgText());
  // Shift+click p1 then p2, Same size → p2 gets p1's size on its own middle
  ptr(box('p1'), 'pointerdown', ...px(10, 20)); ptr(w.document, 'pointerup', ...px(10, 20));
  ptr(box('p2'), 'pointerdown', ...px(35, 20), true); await tick();
  ok(R.querySelectorAll('#d2m-rv .w.sel').length === 2, 'Shift+click picks a second item', R.querySelectorAll('#d2m-rv .w.sel').length);
  click(R.querySelector('#ar-ss')); await tick();
  click(R.querySelector('#ar-t')); await tick();
  await R.querySelector('#rv-save').onclick(); await tick();
  ok(pos('p2').width === 20 && pos('p2').height === 30 && pos('p2').y === pos('p1').y, 'Same size, then Top: the second picture is the first one\'s size, level with it', [pos('p1'), pos('p2')]);
  // a box dragged from the empty corner picks p3, p4 (and nothing above); Align bottom levels them
  ptr(R.querySelector('#rv-area'), 'pointerdown', ...px(1, 55)); ptr(w.document, 'pointermove', ...px(30, 80)); ptr(w.document, 'pointermove', ...px(55, 95)); ptr(w.document, 'pointerup', ...px(55, 95)); await tick();
  ok([...R.querySelectorAll('#d2m-rv .w.sel')].map(x => x.dataset.id).sort().join() === 'p3,p4', 'a box dragged on the slide picks the items it touches', [...R.querySelectorAll('#d2m-rv .w.sel')].map(x => x.dataset.id));
  // dragging p3 moves p3 and p4 together; p3's top snaps to p1's bottom + nothing: it snaps to the nearest line within 1.4 %
  const p3 = { ...slides.A.widgetCanvas.widgets.find(x => x.id === 'p3').position };
  ptr(box('p3'), 'pointerdown', ...px(10, 70)); ptr(w.document, 'pointermove', ...px(12, 70)); ptr(w.document, 'pointermove', ...px(10 + 0.3, 70 + 0.5)); await tick();
  ok(R.querySelectorAll('#d2m-rv .guide').length > 0, 'lines show while the block lines up with another item', R.querySelectorAll('#d2m-rv .guide').length);
  ptr(w.document, 'pointerup', ...px(10.3, 70.5)); await tick();
  await R.querySelector('#rv-save').onclick(); await tick();
  const gb = { x: Math.min(pos('p3').x, pos('p4').x), r: Math.max(pos('p3').x + pos('p3').width, pos('p4').x + pos('p4').width) };
  const lines = ['p1', 'p2', 't1'].flatMap(id => [pos(id).x, pos(id).x + pos(id).width / 2, pos(id).x + pos(id).width]).concat(50);
  ok(Math.abs((pos('p4').x - pos('p3').x) - (30.5 - 5.6)) < 0.001 && [gb.x, (gb.x + gb.r) / 2, gb.r].some(v => lines.some(l => Math.abs(l - v) < 0.001)), 'a drag moves both picked items together, and the block snaps onto another item’s edge or middle', [pos('p1'), pos('p2'), pos('p3'), pos('p4')]);
  // Tidy (nothing picked → the whole slide): the four pictures one size, rows level, columns lined up
  ptr(R.querySelector('#rv-area'), 'pointerdown', ...px(99, 1)); ptr(w.document, 'pointerup', ...px(99, 1)); await tick();
  click(R.querySelector('#ar-tidy')); await tick();
  const tidyMsg = msgText();
  await R.querySelector('#rv-save').onclick(); await tick();
  const ps = ['p1', 'p2', 'p3', 'p4'].map(pos);
  ok(ps.every(p => Math.abs(p.width - ps[0].width) < 0.001 && Math.abs(p.height - ps[0].height) < 0.001), 'Tidy: the four pictures one size', ps);
  ok(Math.abs(ps[0].y - ps[1].y) < 0.001 && Math.abs(ps[2].y - ps[3].y) < 0.001 && Math.abs(ps[0].x - ps[2].x) < 0.001 && Math.abs(ps[1].x - ps[3].x) < 0.001, 'Tidy: rows level, columns lined up', ps);
  ok(/Tidied/.test(tidyMsg), 'Tidy says what it did', tidyMsg);
  // Spread across: three items picked with Shift → equal gaps
  click(R.querySelector('#rv-add')); await tick();
  const added = lastSave().widgetCanvas.widgets.length; // (before the save below) – the new text is picked
  ptr(box('p1'), 'pointerdown', ...px(10, 20), true); ptr(box('p2'), 'pointerdown', ...px(35, 20), true); await tick();
  click(R.querySelector('#ar-da')); await tick();
  await R.querySelector('#rv-save').onclick(); await tick();
  const sp = lastSave().widgetCanvas.widgets.filter(x => x.id === 'p1' || x.id === 'p2' || !['p3', 'p4', 't1'].includes(x.id)).map(x => x.position).sort((a, b) => a.x - b.x);
  const gaps = sp.slice(1).map((p, i) => p.x - (sp[i].x + sp[i].width));
  ok(sp.length === 3 && Math.abs(gaps[0] - gaps[1]) < 0.01, 'Spread across: even gaps between three items', gaps);
  // the saved code draws each picture where it is: one \put per item, the override is that code
  const sv = lastSave();
  ok(sv.widgetCanvas.manualTexOverride === sv.tex && (sv.tex.match(/\\includegraphics/g) || []).length === 4, 'saved with its code as the TeX override, every picture drawn', sv.tex.slice(0, 200));
  // a hand-made override slide keeps its lock; pictures in a table: no Edit freely
  await open('D');
  click(R.querySelector('#rv-free')); await tick(50);
  ok(/pictures inside a table/.test(msgText()) && R.querySelector('#rv-free'), 'a slide with pictures inside a table is not turned free', msgText());
  // Edit freely on the 3-column listen slide
  await open('C');
  click(R.querySelector('#rv-free'));
  await until(() => R.querySelector('#rv-arr') && box('cl1'), 'free canvas', 400);
  ok(/Free layout, starting where the Session tool puts the blocks/.test(msgText()), 'Edit freely opens the slide on the free canvas', msgText());
  await R.querySelector('#rv-save').onclick(); await tick();
  const fc = lastSave().widgetCanvas, P = id => fc.widgets.find(x => x.id === id).position;
  ok(lastSave().slideId === 'C' && fc.exportMode === 'absolute' && fc.layoutKind === 'free' && fc.manualTexOverride === lastSave().tex && !/Deck → MT: a free layout/.test(lastSave().tex), 'saved as a free slide, its code as the TeX override', [fc.exportMode, fc.layoutKind, (fc.manualTexOverride || '').slice(0, 60)]);
  ok(fc.widgets.filter(x => x.type === 'image').map(x => x.id).join() === 'cl1,cl2,cr1', 'the pictures keep their order (the Session tool numbers their files by it)', fc.widgets.map(x => x.id));
  ok(P('cl1').x + P('cl1').width <= P('cw1').x + 0.01 && P('cw1').x + P('cw1').width <= P('cr1').x + 0.01, 'left pictures, words, right picture, left to right', [P('cl1'), P('cw1'), P('cr1')]);
  ok(P('c0').y + P('c0').height <= Math.min(P('cl1').y, P('cw1').y) + 0.01 && P('cl1').y < P('cl2').y && P('cw1').y < P('cw2').y && P('cw2').y < P('cw3').y, 'the title above, each column top to bottom', [P('c0'), P('cl1'), P('cl2'), P('cw1'), P('cw2'), P('cw3')]);
  ok(fc.widgets.every(x => !x.layout && x.position.x >= 0 && x.position.y >= 0 && x.position.x + x.position.width <= 100.001 && x.position.y + x.position.height <= 100.001), 'every block on the slide, no column marks left', fc.widgets.map(x => x.position));
  ok(Math.abs(P('cl1').width - P('cr1').width) < 0.001, 'pictures one size, as the Session tool had them', [P('cl1').width, P('cr1').width]);
  // Undo save: the Session tool's columns come back
  await R.querySelector('#rv-restore').onclick(); await tick();
  const back = lastSave().widgetCanvas;
  ok(back.layoutKind === 'multi-columns' && !back.manualTexOverride && lastSave().tex === slides.C.tex, 'Undo save puts the Session tool\'s columns back', [back.layoutKind, !!back.manualTexOverride]);
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
