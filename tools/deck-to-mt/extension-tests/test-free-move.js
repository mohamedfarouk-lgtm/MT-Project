// node test-free-move.js ../extension — the editing window on a free (absolute) slide that Deck → MT built (its code kept as a
// TeX override): a picture is dragged and resized with the mouse, the slide is saved, and the saved code must draw the picture
// where it now is and at its new size (Mohamed, 2026-12-07: "the free edit of images … doesn't reflect after compiling").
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
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${typeof got === 'string' ? got.slice(0, 600) : JSON.stringify(got)})`}`); if (!c) fails++; };

const SID = '125180624168';
const header = body => `\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = low]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${SID}}\n    \\sessioncountry{eg}\n    \\subject{English}\n    \\languageofinstruction{en}\n    \\grade{02}\n    \\term{1}\n    \\sessiontitle{Test}\n    \\slidestandalone{Words}{\n\n${body}\n\n    }\n\\end{document}\n`;
const W = (id, type, pos, content, z) => ({ id, type, position: pos, angle: 0, zIndex: z, locked: false, visible: true, style: {}, content });
const frame = '<div data-frame="tcolorbox" data-d2m-frame="1" data-d2m-fill="FFFFFF" data-d2m-line="595959"><p></p></div>';
const widgets = [
  W('card1', 'text', { x: 5, y: 10, width: 40, height: 80 }, { kind: 'text', html: frame }, 1),
  W('pic1', 'image', { x: 10, y: 20, width: 30, height: 40 }, { kind: 'image', src: 'data/new_sessions/125180624168/slides/F1/F1_fig1.png', alt: '', metadata: {} }, 2),
  W('txt1', 'text', { x: 50, y: 40, width: 40, height: 10 }, { kind: 'text', html: '<p>Cat</p>' }, 3),
];
const slide = { widgetCanvas: { version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', widgets, manualTexOverride: 'OLD' }, tex: header('OLD'), slideRef: { slideId: 'F1', slideTitle: 'Words', slideType: 'instructional' }, previewPngPath: 'p/F1.png' };
const meta = { language: 'en', grade: '2', country: 'eg', subject: 'English', term: '1', sessionTitle: 'Test' };
const saves = [], compiles = [];
w.fetch = async (url, init = {}) => {
  const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', '');
  const body = init.body ? JSON.parse(init.body) : null;
  const J = x => new Response(JSON.stringify(x), { status: 200, headers: { 'content-type': 'application/json' } });
  if (P === '/new-session') return J({ session: { sessionId: SID, meta, items: [{ kind: 'slide', slideId: 'F1' }], slideRefs: { F1: slide.slideRef } } });
  if (P === '/new-session/slide-widget') return J(JSON.parse(JSON.stringify(slide)));
  if (P === '/new-session/slide-widget/compile') { compiles.push(body); return J({ previewPngPath: 'p/new.png' }); }
  if (P === '/new-session/slide-widget/save') { saves.push(body); return J({ ok: true }); }
  return J({});
};
w.localStorage.setItem('session-builder.last-active-session-id', SID);
for (const f of ['sat-editor.js', 'layout-parts.js', 'engine.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
const R = w.document.getElementById('d2m-host').shadowRoot;
const tick = (ms = 20) => new Promise(r => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 200; i++) { const v = f(); if (v) return v; await tick(10); } throw new Error('timed out: ' + what); };
const ptr = (el, type, x, y) => el.dispatchEvent(new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }));
const putOf = (tex, file) => { const m = new RegExp('\\\\put\\(([\\d.]+),([\\d.]+)\\)\\{\\\\makebox\\(0,0\\)\\[lt\\]\\{\\\\parbox\\{([\\d.]+)\\\\linewidth\\}\\{\\\\centering\\\\includegraphics\\[width=\\\\linewidth,height=([\\d.]+)\\\\unitlength,keepaspectratio\\]\\{' + file).exec(tex || ''); return m && m.slice(1).map(Number); };

(async () => {
  R.getElementById('d2m-review').click();
  const item = await until(() => R.querySelector('#d2m-rv .item[data-id="F1"]'), 'slide list');
  item.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const imgBox = () => [...R.querySelectorAll('#d2m-rv img')].map(i => i.parentElement).find(d => d && /fig1/.test(d.innerHTML) && d.querySelector('i.h'));
  const box = await until(imgBox, 'picture on the free canvas');
  // drag the picture 200 px right, 56.25 px down (= +20 % across, +10 % down)
  ptr(box, 'pointerdown', 100, 100); ptr(w.document, 'pointermove', 200, 130); ptr(w.document, 'pointermove', 300, 156.25); ptr(w.document, 'pointerup', 300, 156.25); await tick();
  // resize it from its handle: 100 px wider
  const h = imgBox().querySelector('i.h');
  ptr(h, 'pointerdown', 500, 400); ptr(w.document, 'pointermove', 550, 400); ptr(w.document, 'pointermove', 600, 400); ptr(w.document, 'pointerup', 600, 400); await tick();
  await R.querySelector('#rv-save').onclick(); await tick();
  const sv = saves[saves.length - 1];
  ok(!!sv, 'the slide was saved', R.querySelector('#rv-msg') && R.querySelector('#rv-msg').textContent);
  if (sv) {
    const p = sv.widgetCanvas.widgets.find(x => x.id === 'pic1').position;
    ok(Math.abs(p.x - 30) < 0.5 && Math.abs(p.y - 30) < 0.5 && p.width > 35, 'the saved blocks have the picture moved and wider', p);
    const put = putOf(sv.tex, 'F1_fig1.png');
    ok(!!put && Math.abs(put[0] - p.x) < 0.01 && put[2] > 0.35, 'the saved code draws the picture where it now is, at its new width', put || sv.tex);
    ok(sv.widgetCanvas.manualTexOverride === sv.tex && compiles.length === 1 && compiles[0].tex === sv.tex, 'the TeX override is replaced by the new code and that code is compiled', sv.widgetCanvas.manualTexOverride && sv.widgetCanvas.manualTexOverride.slice(0, 80));
  }
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
