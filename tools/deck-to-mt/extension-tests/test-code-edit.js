// node test-code-edit.js ../extension — v1.37.2 (Mohamed): a slide built from a layout template (phonics_list: its words are
// only in its code, the widgets are its pictures) opens in “Check & edit slides” as its code. A word changed there is saved
// as the slide's code (the header kept, the pictures kept), only if it compiles; unbalanced braces are refused before any
// save; keys typed in the code box don't touch the pictures; Undo save puts the slide back as it was.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const SID = '257102105405', SLIDE = '327105645480';
const HEAD = '\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = low]{nagwa}\n\n\\begin{document}\n    \\metasessionID{' + SID + '}\n    \\sessioncountry{eg}\n    \\subject{English}\n    \\languageofinstruction{en}\n    \\grade{3}\n    \\term{2}\n    \\sessiontitle{Safety in the Street}\n    \\slidestandalone{Phonics}{\n\n';
const BODY = '\\begin{center}\n\\textbf{Listen and repeat}\\par\n\\underline{Short /oo/ sound}\n\\end{center}\nb\\textcolor{Red}{oo}k\\par\\vspace{40pt}\nl\\textcolor{Red}{oo}k\\par\\vspace{40pt}';
const DOC = HEAD + BODY + '\n\n    }\n\\end{document}';
const pic = { id: 'p1', type: 'image', position: { x: 5, y: 20, width: 20, height: 30 }, angle: 0, zIndex: 1, locked: false, visible: true, style: {}, content: { kind: 'image', src: 'data/x/fig1.png', metadata: {} } };
const wait = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) await new Promise(r => setTimeout(r, 10)); return f(); };

(async () => {
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  w.document.execCommand = () => true;
  Object.assign(w, { Response });
  const posts = []; let compileFails = false;
  w.fetch = async (url, init) => {
    const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', '');
    const J = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
    if (init && init.method === 'POST') {
      const body = JSON.parse(init.body || '{}'); posts.push({ P, body });
      if (P === '/new-session/slide-widget/compile' && compileFails) return J({ error: 'compile failed', compileError: 'Undefined control sequence' }, 400);
      return J({ ok: true, previewPngPath: 'data/x/pv.png' });
    }
    if (P === '/new-session') return J({ session: { sessionId: SID, meta: { grade: '3', subject: 'English' }, items: [{ kind: 'slide', slideId: SLIDE }], slideRefs: { [SLIDE]: { slideTitle: 'Phonics' } } } });
    if (P === '/new-session/slide-widget') return J({ widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', widgets: [pic], manualTexOverride: DOC }, tex: DOC, slideRef: { slideTitle: 'Phonics' }, previewPngPath: 'data/x/old.png' });
    return J({});
  };
  w.localStorage.setItem('session-builder.last-active-session-id', SID);
  for (const f of ['sat-editor.js', 'layout-parts.js', 'engine.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
  const R = w.document.getElementById('d2m-host').shadowRoot;
  R.getElementById('d2m-review').click();
  await wait(() => R.querySelector('#d2m-rv .item'));
  R.querySelector('#d2m-rv .item').click();
  await wait(() => R.querySelector('#rv-codeview')); if (R.querySelector('#rv-codeview')) R.querySelector('#rv-codeview').click();  // v1.39.0 it opens as blocks; Edit code gives this box
  const ta = await wait(() => R.querySelector('#rv-code')) && R.querySelector('#rv-code');
  ok(!!ta, 'a layout-template slide opens with its code in a text box');
  if (!ta) { console.log(`${fails} failed`); process.exit(1); }
  const save = R.querySelector('#rv-save'), msg = () => R.querySelector('#rv-msg').textContent;
  ok(ta.value === BODY, 'the box holds the slide\'s body only (not its header)', ta.value);
  ok(!save.disabled && !/written in the Session tool/.test(msg()), 'Save & compile is on, and the old “written in the Session tool” message is gone', [save.disabled, msg()]);
  ok(/layout template/.test(R.querySelector('.rv-code .lbl').textContent), 'the window says the slide was built from a layout template');
  // keys typed in the code box don't reach the slide's pictures (Backspace / Delete would delete the picked one)
  ta.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
  ta.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  // unbalanced braces: refused before anything is sent
  ta.value = BODY.replace('b\\textcolor{Red}{oo}k', 'B\\textcolor{Red}{ook');
  save.click(); await new Promise(r => setTimeout(r, 50));
  ok(posts.length === 0 && /must match/.test(msg()), 'unbalanced braces: nothing sent, the window says so', [posts.length, msg()]);
  // a failed compile saves nothing
  compileFails = true; ta.value = BODY.replace('b\\textcolor{Red}{oo}k', 'B\\textcolor{Red}{oo}k');
  save.click(); await wait(() => posts.length >= 1);
  await new Promise(r => setTimeout(r, 30));
  ok(posts.length === 1 && posts[0].P === '/new-session/slide-widget/compile' && /did not compile/.test(msg()), 'a code that does not compile: compiled only, not saved', [posts.map(p => p.P), msg()]);
  // the capital letters saved
  compileFails = false; posts.length = 0;
  ta.value = BODY.replace('b\\textcolor{Red}{oo}k', 'B\\textcolor{Red}{oo}k').replace('l\\textcolor{Red}{oo}k', 'L\\textcolor{Red}{oo}k');
  save.click(); await wait(() => posts.length >= 2);
  const sv = posts.find(p => p.P === '/new-session/slide-widget/save');
  const want = DOC.replace('b\\textcolor{Red}{oo}k', 'B\\textcolor{Red}{oo}k').replace('l\\textcolor{Red}{oo}k', 'L\\textcolor{Red}{oo}k');
  ok(!!sv && sv.body.tex === want, 'saved: the new words in the slide\'s code, the header as it was', sv && sv.body.tex);
  ok(!!sv && sv.body.widgetCanvas.manualTexOverride === want, 'the code is kept as the slide\'s override (the template layout stays)');
  ok(!!sv && sv.body.widgetCanvas.widgets.length === 1 && sv.body.widgetCanvas.widgets[0].id === 'p1', 'the picture is kept (keys in the code box did not delete it)', sv && sv.body.widgetCanvas.widgets.length);
  ok(/Saved and compiled/.test(msg()), 'the window says it saved', msg());
  // Undo save: the slide as it was, and the box shows the old code again
  posts.length = 0;
  R.querySelector('#rv-restore').click(); await wait(() => posts.length >= 2); await new Promise(r => setTimeout(r, 30));
  const back = posts.find(p => p.P === '/new-session/slide-widget/save');
  ok(!!back && back.body.tex === DOC && back.body.widgetCanvas.manualTexOverride === DOC, 'Undo save puts the slide\'s code back as it was', back && back.body.tex);
  ok(ta.value === BODY, 'the box shows the code as it was after Undo save', ta.value);
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
