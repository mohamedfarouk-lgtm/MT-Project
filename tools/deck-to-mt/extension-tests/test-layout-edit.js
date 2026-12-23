// node test-layout-edit.js ../extension — v1.39.0 (Mohamed): a layout slide opens in “Check & edit slides” as blocks: its texts are
// typed in place, its pictures are resized together. Saved into the slide's own code (only the edited parts change), only if it
// compiles; Undo save puts everything back; code the window doesn't know opens in the code editor.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const BODIES = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/layout-bodies.json'), 'utf8')), body = n => BODIES.find(s => s.name === n).body;
const SID = '257102105405', SLIDE = '327105645480';
const docOf = (b, grade, dir = 'ltr') => `\\documentclass[Session_Slide, nagwalang = en, directions = ${dir}, nagwagrade = low]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${SID}}\n    \\grade{${grade}}\n    \\slidestandalone{${SLIDE}}{\n\n${b}\n\n    }\n\\end{document}`;
const wait = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise(r => setTimeout(r, 5)); return f(); };
const pause = ms => new Promise(r => setTimeout(r, ms));

async function open(b, { grade = '3', dir, tex } = {}) {
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window, OV = docOf(b, '3', dir), TEX = tex || docOf(b, '03', dir);
  if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  const files = [...b.matchAll(/\]\{(S\d+_fig\d+\.png)\}/g)].map(m => m[1]).sort();
  const widgets = files.map((f, i) => ({ id: 'w' + (i + 1), type: 'image', position: { x: 5, y: 20, width: 20, height: 30 }, angle: 0, zIndex: i + 1, visible: true, content: { kind: 'image', src: 'data/x/' + f, metadata: {} } }));
  const cmds = []; const x = { w, OV, TEX, posts: [], cmds, compileFails: false, confirms: [], sayYes: false };
  w.document.execCommand = (c, _, v) => { cmds.push([c, v]); if (x.onCommand) x.onCommand(c, v); return true; };
  w.confirm = t => { x.confirms.push(t); return x.sayYes; };
  Object.assign(w, { Response });
  w.fetch = async (url, init) => {
    const P = new URL(url, 'https://content-tools.nagwa.com').pathname.replace('/session-authoring-tool/api', '');
    const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
    if (init && init.method === 'POST') {
      x.posts.push({ P, body: JSON.parse(init.body || '{}') });
      if (P === '/new-session/slide-widget/compile' && x.compileFails) return J({ error: 'compile failed', compileError: 'Undefined control sequence' }, 400);
      return J({ ok: true, previewPngPath: 'data/x/pv.png' });
    }
    if (P === '/new-session') return J({ session: { sessionId: SID, meta: { grade, subject: 'English' }, items: [{ kind: 'slide', slideId: SLIDE }], slideRefs: { [SLIDE]: { slideTitle: 'Words' } } } });
    if (P === '/new-session/slide-widget') return J({ widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', widgets, manualTexOverride: OV }, tex: TEX, slideRef: { slideTitle: 'Words' }, previewPngPath: 'data/x/pv0.png' });
    return J({});
  };
  w.localStorage.setItem('session-builder.last-active-session-id', SID);
  for (const f of ['sat-editor.js', 'layout-parts.js', 'engine.js']) if (fs.existsSync(path.join(extDir, f))) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
  const R = x.R = w.document.getElementById('d2m-host').shadowRoot;
  R.getElementById('d2m-review').click(); await wait(() => R.querySelector('#d2m-rv .item')); R.querySelector('#d2m-rv .item').click();
  await wait(() => R.querySelector('[data-region]') || R.querySelector('#rv-code'));
  x.regions = () => [...R.querySelectorAll('[data-region]')]; x.pics = () => [...R.querySelectorAll('[data-pic]')]; x.q = s => R.querySelector(s); x.msg = () => x.q('#rv-msg').textContent;
  x.type = (i, fn) => { const el = x.regions()[i]; el.innerHTML = fn(el.innerHTML); el.dispatchEvent(new w.Event('input')); };
  x.key = (el, key, o = {}) => { const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...o }); el.dispatchEvent(e); return e; };
  x.save = async () => { x.posts.length = 0; x.q('#rv-save').click(); await wait(() => !x.q('#rv-save').disabled); return x.saved(); };
  x.saved = () => (x.posts.find(p => p.P === '/new-session/slide-widget/save') || {}).body;
  return x;
}

(async () => {
  const EGG = body('egg-bread');
  let x = await open(EGG);
  ok(x.regions().length === 4 && !x.q('#rv-code'), 'a layout slide opens as its texts, no code in sight', [x.regions().length, !!x.q('#rv-code')]);
  if (!x.regions().length) { console.log(`${fails} failed`); process.exit(1); }
  ok(x.regions().map(r => r.textContent).join('|') === 'Egg (noun)|Bread (noun)|Eggs are full of protein.|Bread is rich in carbohydrates.' && x.regions().every(r => r.dir === 'auto' && r.isContentEditable !== false && r.getAttribute('contenteditable') === 'true'), 'the texts as on the slide, ready to type in');
  ok(x.pics().length === 2 && /fig2\.png/.test(decodeURIComponent(x.pics()[0].querySelector('img').src)) && /fig1\.png/.test(decodeURIComponent(x.pics()[1].querySelector('img').src)), 'each picture in its own place (fig2 left, fig1 right)');
  ok(['rv-al', 'rv-add', 'rv-del', 'rv-lock'].every(id => x.q('#' + id).disabled) && !x.q('#rv-b').disabled && x.q('#rv-arr').hidden, 'buttons for free slides are off, text buttons on');

  let s = await x.save();
  ok(s && s.widgetCanvas.manualTexOverride === x.OV && s.tex === x.TEX, 'Save with no edit posts the same code');
  x.type(0, h => h.replace('Egg', 'Duck egg')); s = await x.save();
  ok(x.posts.map(p => p.P).join() === '/new-session/slide-widget/compile,/new-session/slide-widget/save', 'typed and saved: compiled, then saved', x.posts.map(p => p.P));
  ok(s.widgetCanvas.manualTexOverride === x.OV.replace('{Egg}', '{Duck egg}') && s.tex === x.TEX.replace('{Egg}', '{Duck egg}') && /\\grade\{3\}/.test(s.widgetCanvas.manualTexOverride) && /\\grade\{03\}/.test(s.tex), 'only that word changed, in both codes; each keeps its own header');
  ok(s.widgetCanvas.widgets.length === 2 && /Look at the compiled slide/.test(x.msg()), 'the pictures are kept, and the message asks to look at the result', x.msg());
  const log = JSON.parse(x.w.localStorage.getItem('d2m-edit-log-queue') || '[]').flat().join('|');
  ok(/\|text\|text “Egg \(noun\)”\|.*Egg.*\|.*Duck egg/.test(log), 'the edit log has the words before and after', log);

  // sizes
  const boxes = t => [...t.matchAll(/includegraphics\[width=([\d.]*)\\linewidth,height=(\d+)pt/g)].map(m => m[1] + '/' + m[2]).join(' ');
  ok(x.q('#rv-size').textContent === '100%' && !x.q('#rv-pic').hidden, 'size starts at 100%');
  x.q('#rv-size-minus').click(); x.q('#rv-size-minus').click(); s = await x.save();
  ok(x.q('#rv-size').textContent === '90%' && boxes(s.tex) === '0.765/216 0.765/216' && boxes(s.widgetCanvas.manualTexOverride) === '0.765/216 0.765/216', 'smaller: both pictures, one box', boxes(s.tex));
  x.pics()[1].click(); x.q('#rv-only').click(); x.q('#rv-size-minus').click(); s = await x.save();
  ok(boxes(s.tex) === '0.765/216 0.723/204', '“Only this picture”: the picked one only', boxes(s.tex));
  x.q('#rv-only').click(); s = await x.save();
  ok(boxes(s.tex) === '0.723/204 0.723/204', 'turned off: all equal again', boxes(s.tex));
  for (let i = 0; i < 12; i++) x.q('#rv-size-plus').click();
  ok(x.q('#rv-size').textContent === '117%' && /fill/.test(x.msg()), 'larger stops where the picture fills its block', [x.q('#rv-size').textContent, x.msg()]);
  for (let i = 0; i < 30; i++) x.q('#rv-size-minus').click();
  ok(x.q('#rv-size').textContent === '30%', 'smaller stops at 30%');
  x.posts.length = 0; x.q('#rv-restore').click(); await wait(() => x.posts.length >= 2); await pause(30);
  ok(x.saved().tex === x.TEX && x.saved().widgetCanvas.manualTexOverride === x.OV && x.regions()[0].textContent === 'Egg (noun)' && x.q('#rv-size').textContent === '100%', 'Undo save puts the code back, and the blocks show it');

  // v1.40.0 Same height: a wide and a tall picture; then larger / smaller keeps them equal, Undo takes it back
  ok(!!x.q('#rv-even'), 'several pictures: a Same height button');
  if (x.q('#rv-even')) {
    x.q('#rv-even').click(); ok(/still loading/.test(x.msg()), 'pictures not loaded yet: it says so', x.msg());
    x.pics().forEach((d, i) => { const im = d.querySelector('img'); for (const [k, v] of [['complete', true], ['naturalWidth', [2710, 1360][i]], ['naturalHeight', 1000]]) Object.defineProperty(im, k, { value: v, configurable: true }); });
    x.q('#rv-even').click(); s = await x.save();
    ok(boxes(s.tex) === '0.994/132 0.994/132', 'Same height: one box both pictures fill in height', boxes(s.tex));
    ok(boxes(s.widgetCanvas.manualTexOverride) === boxes(s.tex) && x.q('#rv-size').textContent === '100%', 'in both codes; the size counts from here');
    x.q('#rv-even').click(); ok(/already/.test(x.msg()), 'pressed again: nothing to do', x.msg());
    x.q('#rv-size-minus').click(); s = await x.save(); const [a, b] = boxes(s.tex).split(' ');
    ok(a === b && /\/125$/.test(a), 'smaller: still equal', boxes(s.tex));
    x.q('#rv-undo').click(); x.q('#rv-undo').click(); s = await x.save(); ok(boxes(s.tex) === '0.85/240 0.85/240', 'Undo twice: as it was', boxes(s.tex));
  }

  // failed compile, undo / redo
  x.compileFails = true; x.type(1, h => h.replace('Bread', 'Loaf')); await x.save();
  ok(x.posts.length === 1 && /did not compile/.test(x.msg()) && x.regions()[1].textContent === 'Loaf (noun)', 'a failed compile saves nothing and keeps what was typed', x.posts.map(p => p.P));
  x.compileFails = false; x.q('#rv-size-minus').click();
  x.q('#rv-undo').click(); ok(x.q('#rv-size').textContent === '100%' && x.regions()[1].textContent === 'Loaf (noun)', 'Undo: the size first');
  x.key(x.regions()[0], 'z', { ctrlKey: true }); ok(x.regions()[1].textContent === 'Bread (noun)', 'then the text (Ctrl+Z)');
  x.q('#rv-redo').click(); x.q('#rv-redo').click(); ok(x.regions()[1].textContent === 'Loaf (noun)' && x.q('#rv-size').textContent === '95%', 'Redo brings both back');

  // keys, paste, bold
  x.cmds.length = 0; let e = x.key(x.regions()[0], 'Enter'); ok(e.defaultPrevented && x.cmds[0][0] === 'insertLineBreak', 'Enter in a one-line text: a line break', x.cmds);
  const paste = (el, text) => { const p = new x.w.Event('paste', { bubbles: true, cancelable: true }); p.clipboardData = { getData: t => t === 'text/plain' ? text : '<b>' + text + '</b>' }; el.dispatchEvent(p); return p; };
  x.cmds.length = 0; e = paste(x.regions()[0], 'x\ny'); ok(e.defaultPrevented && x.cmds.length === 1 && x.cmds[0].join() === 'insertText,x y', 'pasted text arrives plain, on one line', x.cmds);
  x.regions()[0].focus(); x.cmds.length = 0;
  x.onCommand = c => { if (c === 'foreColor') x.regions()[0].innerHTML = '<p data-k="0"><span style="color: rgb(85, 164, 224)">Egg</span></p>'; };
  x.key(x.regions()[0], 'b', { ctrlKey: true }); s = await x.save();
  ok(x.cmds.filter(c => c[0] === 'foreColor').length === 1 && s.tex.includes('\\textcolor{Blue}{Egg}\n'), 'Bold in grade 3 gives the Session tool’s Blue, once', x.cmds);

  // edit code
  x.type(0, () => '<p data-k="0">Changed</p>'); x.q('#rv-codeview').click();
  ok(x.confirms.length === 1 && !x.q('#rv-code'), 'Edit code with unsaved edits asks first; No stays here');
  x.sayYes = true; x.q('#rv-codeview').click();
  ok(x.q('#rv-code') && x.q('#rv-code').value.includes('{Blue}{Egg}') && !x.regions().length, 'Yes: the saved code opens', x.q('#rv-code') && x.q('#rv-code').value.slice(0, 160));

  // flow texts, grade 4, one picture, Arabic, waiting for Graphic, unknown code
  x = await open(body('talk-food'), { grade: '4' });
  x.cmds.length = 0; e = x.key(x.regions()[0], 'Enter'); ok(!e.defaultPrevented && !x.cmds.length, 'Enter in a text with paragraphs is the browser’s own (a new paragraph or list item)');
  x.regions()[0].focus(); x.key(x.regions()[0], 'b', { metaKey: true }); ok(x.cmds.some(c => c[0] === 'bold'), 'grade 4: Bold is bold');
  for (let i = 0; i < 12; i++) x.q('#rv-size-plus').click(); s = await x.save();
  ok(boxes(s.tex) === '/299' && x.q('#rv-only').closest('label').hidden, 'one picture may grow to about 300pt high; nothing to choose between', boxes(s.tex));
  x = await open('\\raggedright\nمرحبا', { dir: 'rtl' });
  ok(x.q('#rv-lay').dir === 'rtl' && x.q('#rv-size').closest('.sz').hidden, 'an Arabic slide is laid out right to left; no picture, no size buttons');
  x = await open('\\raggedright\nA \\strange{x}\n\\begin{center}\nB\n\\end{center}');
  ok(x.regions().length === 2 && x.regions()[0].getAttribute('contenteditable') !== 'true' && /Edit code/.test(x.regions()[0].title) && x.regions()[1].getAttribute('contenteditable') === 'true', 'a text with an unknown command is locked, the rest is not');
  x = await open('\\begin{tikzpicture}\\end{tikzpicture}');
  ok(!x.regions().length && x.q('#rv-code') && /tikzpicture/.test(x.q('.rv-code .lbl').textContent), 'unknown code opens in the code editor, with the reason', x.q('.rv-code .lbl') && x.q('.rv-code .lbl').textContent);
  // a stored tex whose body is not the override's: each keeps its own words outside the edit
  x = await open('\\raggedright\nOne\\par\\vspace{6pt}\nTwo', { tex: docOf('\\raggedright\nOne\\par\\vspace{9pt}\nTwo', '03') });
  x.type(0, h => h.replace('Two', 'Three')); s = await x.save();
  ok(s.tex.includes('One\\par\\vspace{9pt}\nThree') && s.widgetCanvas.manualTexOverride.includes('One\\par\\vspace{6pt}\nThree'), 'tex and override are each written from their own code');
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
