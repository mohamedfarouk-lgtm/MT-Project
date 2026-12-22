// node test-change-picture.js ../extension — v1.39.0 (Mohamed): a slide's picture changed by its library ID in “Check & edit slides”.
// The fake server does what the real one did in the picture test (session 999999000001, 2026-12-22): an added file gets the next free
// _figN; a save renames it to its widget's place in the widgets and in tex, NOT in the TeX override, and overwrites the old file.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const SID = '257102105405', SLIDE = '327105645480', F = n => `${SLIDE}_fig${n}.png`;
const docOf = (b, grade) => `\\documentclass[nagwalang = en, directions = ltr]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${SID}}\n    \\grade{${grade}}\n    \\slidestandalone{${SLIDE}}{\n\n${b}\n\n    }\n\\end{document}`;
const img = f => `\\begin{minipage}[t]{0.3067\\textwidth}\\vspace{0pt}\\begin{center}\n\\includegraphics[width=0.85\\linewidth,height=160pt,keepaspectratio]{${f}}\n\\end{center}\\end{minipage}`;
const word = t => `\\begin{minipage}[t]{0.3067\\textwidth}\\vspace{0pt}\\begin{center}\n${t}\n\\end{center}\\end{minipage}`;
const row = l => '\\noindent\n' + l.join('\n\\hfill\n') + '\n';
const THREE = row(['Bread', 'Egg', 'Rice'].map(word)) + '\\vspace*{8pt}\n' + row([2, 1, 3].map(n => img(F(n))));
const LIB = { 111111111111: ['image', 1000, 500], 222222222222: ['pictogram', 500, 500], 333333333333: ['image', 1500, 500], 555555555555: ['image', 1000, 500, 'jpg'] };
const wait = async (f, n = 400) => { for (let i = 0; i < n && !f(); i++) await new Promise(r => setTimeout(r, 5)); return f(); };
const names = t => [...t.matchAll(/\{([^{}]*_fig\d+\.(?:png|jpg))\}/g)].map(m => m[1]).join(' ');

async function open(o = {}) {
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window, body = o.body || THREE, files = {}, x = { w, files, posts: [], saves: 0, resolves: [] };
  Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  Object.assign(w, { Response, Blob, File, FormData, Uint8Array, ArrayBuffer }); w.document.execCommand = () => true;
  for (let n = 1; n <= (o.count || 3); n++) files[F(n)] = 'old ' + n;
  const sv = x.sv = { widgetCanvas: o.canvas || { version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', manualTexOverride: docOf(o.ovBody || body, '3'),
    widgets: [1, 2, 3].slice(0, o.count || 3).map(n => ({ id: 'w' + n, type: 'image', position: { x: 5, y: 20, width: 20, height: 30 }, angle: 0, zIndex: n, visible: true, content: { kind: 'image', src: 'data/x/' + F(n), alt: '', metadata: { widthUnit: '%', widthValue: 100, sourceType: 'nagwa_image', sourceId: '90000000000' + n } } })) }, tex: docOf(body, '03') };
  if (o.setup) o.setup(sv, files);
  const free = (ext = 'png') => { const as = (n, e) => F(n).replace('png', e); let n = 1; while (x.perExt ? files[as(n, ext)] : files[as(n, 'png')] || files[as(n, 'jpg')]) n++; return as(n, ext); };
  w.fetch = async (url, init) => {
    const u = new URL(url, 'https://content-tools.nagwa.com'), P = u.pathname.replace('/session-authoring-tool/api', '');
    const J = (v, s = 200) => new Response(JSON.stringify(v), { status: s, headers: { 'content-type': 'application/json' } });
    if (P === '/asset') { const f = u.searchParams.get('path').split('/').pop(); return files[f] === undefined ? new Response('', { status: 404 }) : new Response(files[f], { headers: { 'content-type': 'image/png' } }); }
    if (init && init.method === 'POST') {
      if (P === '/new-session/slide-canvas/upload-image') { if (x.failUpload) return J({ ok: false, error: 'busy' }, 500); const f = init.body.get('file'), name = free(f.name.split('.').pop()); files[name] = await f.text(); x.posts.push({ P, body: { bytes: files[name] } }); return J({ ok: true, src: 'data/x/' + name, filename: name, metadata: { sourceType: 'upload' } }); }
      const b = JSON.parse(init.body || '{}');
      if (P === '/content-assets/resolve') { x.resolves.push(b.sourceId); const l = LIB[b.sourceId]; return l && l[0] === b.sourceType ? J({ ok: true, asset: { sourceType: l[0], sourceId: b.sourceId, width: l[1], height: l[2], contentHash: 'sha256:x', previewUrl: '/api/content-assets/preview?token=' + b.sourceId } }) : J({ ok: false, error: 'The Content service denied access to this asset.' }, 403); }
      x.posts.push({ P, body: b });
      if (P === '/new-session/slides/assets/add-from-content') { if (x.refuseAdd) return J({ ok: false, error: 'This asset cannot be used.' }, 422); const name = free(LIB[b.sourceId][3]); files[name] = 'new ' + b.sourceId; return J({ ok: true, src: 'data/x/' + name, filename: name, metadata: { sourceType: 'nagwa_' + b.sourceType, sourceId: b.sourceId, altText: 'alt ' + b.sourceId } }); }
      if (P === '/new-session/slide-widget/compile' && x.compileFails) return J({ error: 'compile failed', compileError: 'Undefined control sequence' }, 400);
      if (P === '/new-session/slide-widget/save') {
        x.saves++; if (x.failSave === x.saves) return J({ ok: false, error: 'busy' }, 500);
        const c = b.widgetCanvas; let tex = b.tex; const map = {}, bytes = {};
        c.widgets.filter(z => z.type === 'image' && z.content.src).forEach((z, i) => { const was = z.content.src.split('/').pop(), to = F(i + 1).replace('png', was.split('.').pop()); map[was] = to; bytes[to] = files[was]; z.content.src = 'data/x/' + to; });
        tex = tex.replace(/\{([^{}]*_fig\d+\.(?:png|jpg))\}/g, (m, f) => `{${map[f] || f}}`);
        Object.keys(files).forEach(f => delete files[f]); Object.assign(files, bytes); if (x.corrupt) { files[F(x.corrupt === true ? 2 : x.corrupt)] = 'something else'; x.corrupt = false; }
        sv.widgetCanvas = c; sv.tex = tex;
      }
      return J({ ok: true, previewPngPath: 'data/x/pv.png' });
    }
    if (P === '/new-session') return J({ session: { sessionId: SID, meta: { grade: '3', subject: 'English' }, items: [{ kind: 'slide', slideId: SLIDE }], slideRefs: { [SLIDE]: { slideTitle: 'Words' } } } });
    if (P === '/new-session/slide-widget') return J({ ...JSON.parse(JSON.stringify(sv)), slideRef: { slideTitle: 'Words' }, previewPngPath: 'data/x/pv0.png' });
    return J({});
  };
  let blobs = 0; w.URL.createObjectURL = () => 'blob:old-' + ++blobs;
  w.Image = class { set src(u) { const id = (/token=(\d+)/.exec(u) || [])[1], l = LIB[id] || [0, 1000, 500]; this.naturalWidth = l[1]; this.naturalHeight = l[2]; setTimeout(() => this.onload && this.onload(), 0); } };
  w.localStorage.setItem('session-builder.last-active-session-id', SID);
  for (const f of ['sat-editor.js', 'layout-parts.js', 'engine.js']) w.eval(fs.readFileSync(path.join(extDir, f), 'utf8'));
  const R = x.R = w.document.getElementById('d2m-host').shadowRoot; x.q = s => R.querySelector(s); x.msg = () => x.q('#rv-msg').textContent;
  x.show = async () => { R.querySelector('#d2m-rv .item').click(); await wait(() => x.q('#rv-ed .hint') === null && x.q('#rv-save')); await new Promise(r => setTimeout(r, 20)); };
  R.getElementById('d2m-review').click(); await wait(() => R.querySelector('#d2m-rv .item')); await x.show();
  x.pick = f => { const d = [...R.querySelectorAll('[data-pic]')].find(e => decodeURIComponent((e.querySelector('img') || {}).src || '').includes(f)); d.click(); return d; };
  x.find = async id => { if (!x.q('#rv-pid')) x.q('#rv-pic').click(); x.q('#rv-pid').value = id; x.q('#rv-pfind').click(); await wait(() => !x.q('#rv-pfind').disabled); };
  x.change = async (f, id) => { x.pick(f); await x.find(id); x.q('#rv-puse').click(); };
  x.click = async s => { x.posts.length = 0; x.q(s).click(); await wait(() => x.posts.length || !x.q('#rv-save').disabled); await wait(() => !x.q('#rv-save').disabled && !R.querySelector('#d2m-rv').inert); await new Promise(r => setTimeout(r, 30)); };
  x.bytes = () => sv.widgetCanvas.widgets.filter(z => z.type === 'image').map(z => files[z.content.src.split('/').pop()]).join(' | ');
  x.adds = () => x.posts.filter(p => /add-from-content/.test(p.P)).length;
  x.log = () => JSON.parse(w.localStorage.getItem('d2m-edit-log-queue') || '[]').flat().join('|');
  return x;
}
module.exports = { open, F };
const same = x => names(x.sv.tex) === names(x.sv.widgetCanvas.manualTexOverride);

(async () => {
  let x = await open();
  if (!x.q('#rv-pic') || x.q('#rv-pic').hidden) { ok(false, 'Change picture is there on a layout slide'); console.log('1 failed'); process.exit(1); }
  x.pick('_fig2'); await x.find('111111111111');
  ok(/token=111111111111/.test(x.q('#rv-pview').src) && /session-authoring-tool\/api\/content-assets/.test(x.q('#rv-pview').src) && !x.posts.length, 'a library ID shows its picture; nothing is sent to the session', x.posts);
  x.q('#rv-pcancel').click(); ok(!x.q('#rv-pid') && !x.posts.length && /_fig2/.test(decodeURIComponent(x.pick('_fig2').querySelector('img').src)), 'Cancel changes nothing');
  await x.find('444444444444'); ok(/denied access/.test(x.q('#rv-pwhy').textContent) && x.q('#rv-puse').disabled && !x.posts.length, 'an unknown ID: the reason, nothing to use', x.q('#rv-pwhy').textContent);
  await x.find('12345'); ok(/12/.test(x.q('#rv-pwhy').textContent) && x.q('#rv-puse').disabled, 'not a library ID: says what to enter');
  await x.find('https://images.nagwa.com/pictogram/222222222222.svg'); ok(!x.q('#rv-puse').disabled, 'a link with the ID works too'); x.q('#rv-pcancel').click();

  await x.change('_fig2', '111111111111');
  ok(/token=111111111111/.test(x.R.querySelector('.lp.sel img').src) && !x.posts.length, 'used: shown on the slide, not sent yet');
  await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | new 111111111111 | old 3', 'saved: the new picture in its own place, the others as they were', x.bytes());
  ok(same(x) && names(x.sv.tex) === [F(2), F(1), F(3)].join(' '), 'the code names the same files in both copies', [names(x.sv.tex), names(x.sv.widgetCanvas.manualTexOverride)]);
  { const m = x.sv.widgetCanvas.widgets[1]; ok(m.id === 'w2' && m.content.metadata.sourceId === '111111111111' && m.content.metadata.widthValue === 100 && m.content.metadata.widthUnit === '%', 'same place in the list, same width setting, the new ID', m); }
  ok(/change it in the deck too/.test(x.msg()) && /picture\|picture 1\|900000000002\|111111111111/.test(x.log()), 'the message and the edit log say it', [x.msg(), x.log()]);
  // an ordinary save after it, then Undo, then Undo save
  const r = x.R.querySelector('[data-region]'); r.innerHTML = r.innerHTML.replace('Bread', 'Toast'); r.dispatchEvent(new x.w.Event('input')); await x.click('#rv-save');
  ok(!x.adds() && x.bytes() === 'old 1 | new 111111111111 | old 3' && same(x) && /Toast/.test(x.sv.tex), 'a later save keeps the picture and adds nothing', x.bytes());
  await x.click('#rv-restore');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && same(x) && x.sv.tex === docOf(THREE, '03') && x.sv.widgetCanvas.manualTexOverride === docOf(THREE, '3') && x.sv.widgetCanvas.widgets[1].content.metadata.sourceId === '900000000002', 'Undo save: every file, name and word as when it was opened', [x.bytes(), names(x.sv.tex), x.msg()]);
  await x.change('_fig1', '222222222222'); await x.click('#rv-save'); x.q('#rv-undo').click(); await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && same(x), 'Undo then Save after a saved change brings the old picture back', x.bytes());

  x = await open(); x.refuseAdd = true; await x.change('_fig1', '111111111111'); await x.click('#rv-save');
  ok(x.saves === 0 && /cannot be used/.test(x.q('#rv-err').textContent) && !JSON.stringify(x.posts).includes('image_placeholder') && x.bytes() === 'old 1 | old 2 | old 3', 'an ID the Session tool refuses: nothing saved, no Graphic placeholder', x.q('#rv-err').textContent);

  x = await open(); x.compileFails = true; await x.change('_fig2', '111111111111'); await x.click('#rv-save'); const a1 = x.adds(); ok(x.saves === 0 && /did not compile/.test(x.msg()), 'a failed compile saves nothing');
  x.compileFails = false; await x.click('#rv-save'); ok(a1 + x.adds() === 1 && x.bytes() === 'old 1 | new 111111111111 | old 3', 'and the next try uses the file already added', [a1, x.adds(), x.bytes()]);

  x = await open(); x.failSave = 2; await x.change('_fig2', '111111111111'); await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | new 111111111111 | old 3' && !same(x) && /once more/.test(x.msg()), 'the second save fails: the picture is right, the window asks for one more save', x.msg());
  await x.show(); ok([...x.R.querySelectorAll('[data-pic] img')].map(i => /_fig(\d)/.exec(decodeURIComponent(i.src))[1]).join('') === '213', 'opened again: the right pictures', [...x.R.querySelectorAll('[data-pic] img')].map(i => i.src));
  await x.click('#rv-save'); ok(same(x) && x.bytes() === 'old 1 | new 111111111111 | old 3', 'and saving puts the code right', [names(x.sv.tex), names(x.sv.widgetCanvas.manualTexOverride)]);

  x = await open({ setup: (sv, files) => { files[F(1)] = files[F(3)] = 'twin'; sv.widgetCanvas.widgets[2].content.metadata.sourceId = sv.widgetCanvas.widgets[0].content.metadata.sourceId; } });
  await x.change('_fig3', '222222222222'); await x.click('#rv-save'); ok(x.bytes() === 'twin | old 2 | new 222222222222' && same(x), 'two pictures with one ID: only the picked one changes', x.bytes());

  x = await open(); await x.change('_fig2', '111111111111'); x.corrupt = true; await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && same(x) && /put back/.test(x.msg()), 'the wrong picture after the save: put back, and said', [x.bytes(), x.msg()]);

  x = await open({ count: 1, body: `\\begin{center}\n%d2m-ph:imgq_1:width=0.72\\textwidth,height=200pt\n{\\fbox{x}}%\n%/d2m-ph\n\n\\end{center}`, setup: sv => { sv.widgetCanvas.widgets[0].content = { kind: 'image', src: '', metadata: { sourceType: 'image_placeholder', placeholderId: 'imgq_1' } }; } });
  ok(x.R.querySelector('[data-pic]') && x.q('#rv-pic').hidden, 'a picture waiting for Graphic has no Change picture');

  // the putting back itself fails: it must say so, not “nothing was saved”
  x = await open(); await x.change('_fig2', '111111111111'); x.corrupt = true; x.failUpload = true; await x.click('#rv-save');
  ok(/could not be put back/.test(x.msg()) && !/nothing was saved/.test(x.msg()), 'a wrong picture that can\'t be put back is said plainly', x.msg());

  // a picture nobody touched comes out wrong: it is put back too, and Undo save brings back every picture
  x = await open(); await x.change('_fig2', '111111111111'); x.corrupt = 3; await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && same(x) && /put back/.test(x.msg()), 'another picture damaged by the save: all put back', [x.bytes(), x.msg()]);
  x = await open(); await x.change('_fig2', '111111111111'); await x.click('#rv-save'); const r3 = x.R.querySelector('[data-region]'); r3.innerHTML = r3.innerHTML.replace('Bread', 'Bun'); r3.dispatchEvent(new x.w.Event('input')); x.corrupt = 3; await x.click('#rv-save'); await x.click('#rv-restore');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && same(x), 'Undo save puts back every picture, not only the changed one', x.bytes());
  // two pictures of different file types changed in one save, then Undo save (numbers counted for each type, or for all)
  for (const perExt of [true, false]) {
    x = await open(); x.perExt = perExt; await x.change('_fig1', '222222222222'); await x.change('_fig2', '555555555555'); await x.click('#rv-save');
    const mid = [x.bytes(), names(x.sv.tex)]; await x.click('#rv-restore');
    ok(mid[0] === 'new 222222222222 | new 555555555555 | old 3' && mid[1] === [F(2).replace('png', 'jpg'), F(1), F(3)].join(' ') && x.bytes() === 'old 1 | old 2 | old 3' && x.sv.tex === docOf(THREE, '03') && same(x), `a PNG and a JPG in one save, then Undo save (${perExt ? 'numbers per type' : 'one numbering'}): each in its own place`, [mid, x.bytes(), names(x.sv.tex), x.msg()]);
  }
  // the last step fails: Edit code in the same window names the files that are there
  x = await open(); x.failSave = 2; await x.change('_fig2', '111111111111'); await x.click('#rv-save'); x.q('#rv-codeview').click();
  ok(names(x.q('#rv-code').value) === [F(2), F(1), F(3)].join(' '), 'after a failed last step, Edit code has the right file names', names(x.q('#rv-code').value));

  /* ---- block slides (the Session tool's own layouts) and free slides ---- */
  const pic = (n, extra = {}, widthValue = 60) => ({ id: 'w' + n, type: 'image', position: { x: 5 + 30 * (n - 1), y: 20, width: 25, height: 30 }, angle: 0, zIndex: n, locked: false, visible: true, style: {}, content: { kind: 'image', src: 'data/x/' + F(n), alt: '', metadata: { widthUnit: '%', widthValue, alignment: 'center', sourceType: 'nagwa_image', sourceId: '90000000000' + n } }, ...extra });
  const text = (id, html, y) => ({ id, type: 'text', position: { x: 5, y, width: 90, height: 10 }, angle: 0, zIndex: 9, locked: false, visible: true, style: {}, content: { kind: 'text', html } });
  const blocks = more => ({ version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'column', widgets: [text('t1', '<p>Look.</p>', 2), pic(1), pic(2), pic(3), ...(more || [])] });
  const at = (x, id) => x.sv.widgetCanvas.widgets.find(z => z.id === id), clean = x => !/"pick"/.test(JSON.stringify(x.sv.widgetCanvas));
  const blk = (x, id, s) => x.R.querySelector(`.blk[data-id="${id}"] ${s}`), choose = async (x, id, lib) => { blk(x, id, '[data-a="pic"]').click(); await x.find(lib); x.q('#rv-puse').click(); await wait(() => blk(x, id, 'img') && /token=/.test(blk(x, id, 'img').src)); };

  x = await open({ canvas: blocks(), body: 'OLD' }); await choose(x, 'w2', '222222222222');
  ok(blk(x, 'w2', 'input').value === '30' && blk(x, 'w1', 'input').value === '60' && !x.posts.length, 'block slide: a taller picture gets a smaller width, so it stands no higher; nothing sent yet', blk(x, 'w2', 'input').value);
  await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | new 222222222222 | old 3' && at(x, 'w2').content.metadata.sourceId === '222222222222' && at(x, 'w2').content.metadata.widthValue === 30 && clean(x) && names(x.sv.tex) === [F(1), F(2), F(3)].join(' '), 'saved: in its own place, the others as they were', [x.bytes(), names(x.sv.tex), x.msg()]);
  ok(/change it in the deck too/.test(x.msg()) && /picture\|[^|]*\|900000000002\|222222222222/.test(x.log()), 'the message and the edit log say it', x.log());
  await x.click('#rv-save'); ok(!x.adds() && x.bytes() === 'old 1 | new 222222222222 | old 3' && at(x, 'w2').content.metadata.sourceId === '222222222222', 'saved again: nothing added, the picture stays', x.bytes());
  x.q('#rv-undo').click(); await x.click('#rv-save'); ok(x.bytes() === 'old 1 | old 2 | old 3' && at(x, 'w2').content.metadata.sourceId === '900000000002' && at(x, 'w2').content.metadata.widthValue === 60, 'Undo then Save brings the old picture and width back', x.bytes());
  await choose(x, 'w1', '333333333333'); ok(blk(x, 'w1', 'input').value === '60', 'a wider picture keeps the width'); await x.click('#rv-save'); await x.click('#rv-restore');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && at(x, 'w1').content.metadata.sourceId === '900000000001' && x.sv.tex === docOf('OLD', '03') && blk(x, 'w1', 'img').src.includes('_fig1'), 'Undo save: as it was when opened', [x.bytes(), x.msg()]);
  x = await open({ canvas: blocks(), body: 'OLD' }); await choose(x, 'w2', '111111111111'); x.corrupt = true; await x.click('#rv-save');
  ok(x.bytes() === 'old 1 | old 2 | old 3' && /put back/.test(x.msg()) && /_fig2/.test(blk(x, 'w2', 'img').src), 'block slide, the wrong picture after the save: put back, and shown so', [x.bytes(), x.msg()]);
  x = await open({ canvas: blocks([{ ...text('tb', '', 80), type: 'table', content: { kind: 'table', html: `<table><tbody><tr><td><img src="data/x/${F(4)}"></td></tr></tbody></table>` } }]), body: 'OLD' });
  ok(x.R.querySelectorAll('.blk').length === 5 && !x.R.querySelector('[data-a="pic"]'), 'a slide with pictures inside a table: no Change picture');

  const free = () => ({ version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', widgets: [text('t1', '<p>Look.</p>', 2), pic(1), pic(2), pic(3)] });
  const wEl = (x, id) => x.R.querySelector(`.w[data-id="${id}"]`), hold = (x, id) => { for (const e of ['pointerdown', 'pointerup']) wEl(x, id).dispatchEvent(new x.w.MouseEvent(e, { bubbles: true, cancelable: true })); };
  x = await open({ canvas: free(), body: 'OLD' }); const pos = JSON.stringify(at(x, 'w2').position);
  x.q('#rv-pic').click(); ok(!x.q('#rv-pid') && /picture/.test(x.msg()), 'free slide: nothing picked, it asks for a picture', x.msg());
  hold(x, 'w2'); await x.find('222222222222'); x.q('#rv-puse').click(); ok(/token=222222222222/.test(wEl(x, 'w2').innerHTML), 'free slide: the new picture is shown in its box');
  await x.click('#rv-save'); ok(x.bytes() === 'old 1 | new 222222222222 | old 3' && JSON.stringify(at(x, 'w2').position) === pos && at(x, 'w2').content.metadata.sourceId === '222222222222' && clean(x), 'saved: right place, box unchanged', [x.bytes(), x.msg()]);
  await x.click('#rv-restore'); ok(x.bytes() === 'old 1 | old 2 | old 3' && at(x, 'w2').content.metadata.sourceId === '900000000002' && x.sv.tex === docOf('OLD', '03'), 'free slide, Undo save: as it was', [x.bytes(), x.msg()]);

  // widths: worked out from the picture on the slide, not from one tried before it; a put-back brings the width back too
  x = await open({ canvas: blocks(), body: 'OLD' }); await choose(x, 'w2', '222222222222'); await choose(x, 'w2', '333333333333');
  ok(blk(x, 'w2', 'input').value === '60', 'a tall picture tried, then a wide one: the full width again', blk(x, 'w2', 'input').value);
  await choose(x, 'w2', '222222222222'); x.corrupt = true; await x.click('#rv-save');
  ok(blk(x, 'w2', 'input').value === '60' && at(x, 'w2').content.metadata.widthValue === 60, 'put back: the old picture has its old width in the window too', blk(x, 'w2', 'input').value);
  await choose(x, 'w2', '222222222222'); blk(x, 'w2', 'input').value = '45'; blk(x, 'w2', 'input').onchange({ target: { value: '45' } }); await choose(x, 'w2', '333333333333');
  ok(blk(x, 'w2', 'input').value === '45', 'a width set by hand is kept as the new starting point', blk(x, 'w2', 'input').value);

  // Edit freely, and the last step of the save fails: opened again, it is still a free slide with the right picture
  x = await open({ canvas: blocks(), body: 'OLD' }); x.q('#rv-free').click(); await wait(() => wEl(x, 'w2')); hold(x, 'w2'); await x.find('111111111111'); x.q('#rv-puse').click(); x.failSave = 2; await x.click('#rv-save');
  ok(!same(x) && /once more/.test(x.msg()), 'free slide: the last step fails, and it says so', x.msg()); await x.show();
  ok(!x.q('#rv-code') && !!wEl(x, 'w2'), 'opened again: a free slide, not code'); if (wEl(x, 'w2')) { await x.click('#rv-save'); ok(same(x) && x.bytes() === 'old 1 | new 111111111111 | old 3', 'and saving puts its code right', x.bytes()); }

  // Edit freely with a changed picture: it goes along, and Undo save there still brings back the slide as it was opened
  x = await open({ canvas: blocks(), body: 'OLD' }); await choose(x, 'w2', '111111111111'); await x.click('#rv-save'); await choose(x, 'w3', '222222222222');
  x.q('#rv-free').click(); await wait(() => wEl(x, 'w3')); ok(/token=222222222222/.test(wEl(x, 'w3').innerHTML) && /_fig2/.test(wEl(x, 'w2').innerHTML), 'Edit freely shows the changed pictures');
  await x.click('#rv-save'); ok(x.bytes() === 'old 1 | new 111111111111 | new 222222222222' && same(x) && clean(x) && /picture\|[^|]*\|900000000003\|222222222222/.test(x.log()), 'and saves them', [x.bytes(), x.log(), x.msg()]);
  await x.click('#rv-restore'); ok(x.bytes() === 'old 1 | old 2 | old 3' && x.sv.widgetCanvas.layoutKind === 'column', 'and Undo save there puts back the opened slide with its pictures', [x.bytes(), x.msg()]);
  console.log(fails ? `${fails} failed` : 'all passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
