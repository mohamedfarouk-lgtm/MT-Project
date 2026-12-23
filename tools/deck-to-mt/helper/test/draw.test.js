import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { createDrawer } from '../draw.js'; import { config, png, pixels } from './tools.js';
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m draw ')), make = (over = {}) => createDrawer({ chromePath: config.chromePath, workDir: work, timeLimitMs: 6000, ...over });
const H = 'https://content-tools.nagwa.com', A = H + '/session-authoring-tool/api/nagwa-questions-engine/assets/', url = H + '/session-authoring-tool/api/questions/123456789012/preview';
const b64 = x => Buffer.from(x).toString('base64'), file = (u, type, x) => ({ url: u, type, b64: b64(x) });
// a small question engine of our own, with Nagwa's scrolling box around the question: `n` lines of 40 px, a word in a web font, a picture, a red end
const engine = file(A + 'engine.js', 'application/javascript', `window.NagwaQuestionsEngine = { init(o) { const r = document.querySelector('#root'); if (o.nothing) return;
  const end = (css) => '<i style="position:absolute;width:20px;height:20px;background:#f00;' + css + '"></i>';
  r.innerHTML = '<div><div style="overflow:auto hidden;position:relative"><div style="position:relative;height:' + o.n * 40 + 'px;width:' + (o.wide ? o.wide + 'px' : 'auto') + ';font-family:Klee">Hello' + (o.pic ? '<img src="' + o.pic + '">' : '') + end('right:0;bottom:0') + (o.unknown ? '<div class="question__unsupported-part">Part type "x" is not yet supported.</div>' : '') + '</div></div></div>' + (o.second ? '<div style="height:100px;background:#f00"></div>' : '');
  if (o.empty) r.innerHTML = '<div class="instance" style="height:90px">Submit</div>';
  if (o.over) r.firstElementChild.style.height = '50px';
  if (o.never) { const go = () => { fetch('/again').catch(() => {}); setTimeout(go, 50); }; go(); } if (o.hang) setTimeout(() => { for (;;); }, 300); } };`);
const css = file(A + 'engine.css', 'text/css', `@font-face{font-family:Klee;src:url(./klee.ttf)} body{background:#fff}`), font = file(A + 'klee.ttf', 'font/ttf', fs.readFileSync(path.join(config.clsDir, 'KleeOne-SemiBold.ttf')));
const page = (o = { n: 5 }, u = url) => file(u, 'text/html', `<!doctype html><link rel="stylesheet" href="${A}engine.css"><style>html,body,#root{height:100%}html,body{margin:0;overflow:hidden}#root{min-height:0}</style><script src="${A}engine.js"></script><div id="root"></div><script>addEventListener('load',()=>{ if (window.NagwaQuestionsEngine) NagwaQuestionsEngine.init(${JSON.stringify(o)}); });setTimeout(()=>{ if(!root.childElementCount) root.innerHTML='<p>Question engine failed to load.</p>'; }, 1500);</script>`);
const size = r => { const b = Buffer.from(r.png, 'base64'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const chromes = () => { try { return execFileSync('pgrep', ['-f', `user-data-dir=${work}`], { encoding: 'utf8' }).trim().split('\n').filter(Boolean).map(Number); } catch { return []; } };
const until = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise(r => setTimeout(r, 50)); return f(); };
const d = make(); after(async () => { await d.close(); fs.rmSync(work, { recursive: true, force: true }); });

test('files not supplied → missing lists them, no picture; then with them → a picture twice the size', async () => {
  let r = await d.draw({ url, files: [page()] }); assert.deepEqual([r.ok, r.png, r.missing.toSorted()], [false, undefined, [A + 'engine.css', A + 'engine.js']]);
  r = await d.draw({ url, files: [page(), engine, css] }); assert.deepEqual([r.ok, r.png, r.missing], [false, undefined, [A + 'klee.ttf']]);
  r = await d.draw({ url, files: [page(), font] }); assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(size(r), [1472, 400]); assert.deepEqual([r.width, r.height], [1472, 400]);
});
const red = ([r, g, b]) => r > 200 && g < 60 && b < 60, look = r => pixels(Buffer.from(r.png, 'base64')), full = o => ({ url, files: [page(o), engine, css, font] });
test('higher than the window → all of it is drawn, down to the last row', async () => { for (const n of [80, 30]) { const r = await d.draw(full({ n })); assert.equal(r.ok, true, r.error); assert.deepEqual(size(r), [1472, n * 80]); const p = look(r); assert.ok(red(p.at(1460, n * 80 - 4)), 'the end of the question'); assert.ok(!red(p.at(1460, n * 80 - 60))); } });
test('wider than the page, or too long for one picture → an error, no cut-off picture', async () => {
  for (const [o, why] of [[{ n: 5, wide: 760 }, /wider than the page/], [{ n: 250 }, /too long/]]) { const x = await d.draw(full(o)); assert.equal(x.ok, false); assert.equal(x.png, undefined); assert.match(x.error, why); }
});
test('what stands below the first box is drawn too', async () => {
  let r = await d.draw(full({ n: 5, second: true })); assert.equal(r.height, 600); assert.ok(red(look(r).at(700, 590)));
  r = await d.draw(full({ n: 5, over: true })); assert.equal(r.height, 400); assert.ok(red(look(r).at(1460, 390)));
});
test('the engine starts but draws nothing, or can\'t draw a part → an error, never a picture of its message', async () => {
  let r = await d.draw(full({ nothing: true })); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /engine/);
  r = await d.draw(full({ n: 5, empty: true })); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /empty/);
  r = await d.draw(full({ n: 5, unknown: true })); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /not yet supported/);
});
test('a page that hangs → an error at the limit, or at once when the panel goes away; its place is free again', async () => {
  const x = make({ timeLimitMs: 2500, slots: 1 }); try {
    let t = Date.now(), r = await x.draw(full({ n: 5, hang: true })); assert.equal(r.ok, false); assert.match(r.error, /too long/); assert.ok(Date.now() - t < 4500);
    assert.equal((await x.draw(full({ n: 5 }))).ok, true);
    const stop = new AbortController(); setTimeout(() => stop.abort(), 1200); t = Date.now(); r = await x.draw(full({ n: 5, hang: true }), stop.signal); assert.match(r.error, /stopped/); assert.ok(Date.now() - t < 2200);
    assert.equal((await x.draw(full({ n: 5 }))).ok, true);
  } finally { await x.close(); }
});
test('Chrome ends, then four at once → one new Chrome', async () => {
  const w = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m four ')), x = make({ workDir: w }); try {
    await x.draw(full({ n: 5 })); process.kill(x.pid(), 'SIGKILL'); const rs = await Promise.all([1, 2, 3, 4].map(() => x.draw(full({ n: 5 })))); assert.ok(rs.every(r => r.ok), JSON.stringify(rs.map(r => r.error)));
    assert.ok(await until(() => fs.readdirSync(w).length === 1, 3000), 'one profile folder');
  } finally { await x.close(); assert.deepEqual(fs.readdirSync(w), []); fs.rmSync(w, { recursive: true, force: true }); }
});
test('close() during a question → it ends with an error, no Chrome is started again', async () => {
  const w = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m shut ')), x = make({ workDir: w }), p = x.draw(full({ n: 5, never: true })); await until(() => x.pid(), 5000); await x.close();
  assert.equal((await p).ok, false); assert.equal((await x.draw(full({ n: 5 }))).ok, false); assert.deepEqual(fs.readdirSync(w), []); fs.rmSync(w, { recursive: true, force: true });
});
test('a broken file is not remembered: it is asked for again', async () => { const x = make(); try { await x.draw({ url, files: [page(), engine, css, file(A + 'klee.ttf', 'font/ttf', 'not a font')] }); assert.equal((await x.draw({ url, files: [page(), engine, css, font] })).ok, true); await x.draw({ url, files: [page(), engine, css, file(A + 'klee.ttf', 'font/ttf', 'not a font')] }); const r = await x.draw({ url, files: [page()] }); assert.ok(r.missing?.length, JSON.stringify(r).slice(0, 200)); } finally { await x.close(); } });
test('a picture not supplied → missing; supplied → drawn; broken → its name', async () => {
  const pic = H + '/session-authoring-tool/api/questions/123456789012/v/abc/assets/p_01.png', all = [page({ n: 5, pic }), engine, css, font];
  let r = await d.draw({ url, files: all }); assert.deepEqual([r.ok, r.missing], [false, [pic]]);
  r = await d.draw({ url, files: [...all, file(pic, 'image/png', 'not a picture')] }); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /p_01\.png/);
  r = await d.draw({ url, files: [...all, file(pic, 'image/png', png(30, 30, [255, 0, 0]))] }); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
});
test('a sound: not supplied → missing; supplied → its length is known before the picture; broken → its name', async () => {
  const snd = H + '/session-authoring-tool/api/questions/123456789012/v/abc/assets/s_01.wav', n = 8000 * 3, wav = Buffer.alloc(44 + n, 128);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(n, 40);
  // the question grows to 100 px for each second of sound once its length is known, as a player shows it
  const eng = file(A + 'engine.js', 'application/javascript', `window.NagwaQuestionsEngine = { init(o) { const r = document.querySelector('#root'); r.innerHTML = '<div style="height:40px"><audio preload="metadata"></audio></div>'; const a = r.querySelector('audio'); a.onloadedmetadata = () => { a.parentNode.style.height = Math.round(a.duration) * 100 + 'px'; }; setTimeout(() => { a.src = '${snd}'; }, 100); } };`);
  const x = make(); try {
    let r = await x.draw({ url, files: [page(), eng, css, font] }); assert.deepEqual([r.ok, r.missing], [false, [snd]]);
    r = await x.draw({ url, files: [page(), eng, css, font, file(snd, 'audio/wav', 'not a sound')] }); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /s_01\.wav/);
    r = await x.draw({ url, files: [page(), eng, css, font, file(snd, 'audio/wav', wav)] }); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200)); assert.equal(r.height, 600);
  } finally { await x.close(); }
});
test('error reports and the player\'s empty clip are not missing files', async () => {
  const x = make(), eng = file(A + 'engine.js', 'application/javascript', `window.NagwaQuestionsEngine = { init() { document.querySelector('#root').innerHTML = '<div style="height:40px"><video src="https://cdn.plyr.io/static/blank.mp4"></video></div>'; fetch('https://o1.ingest.sentry.io/x').catch(() => {}); } };`);
  try { const r = await x.draw({ url, files: [page(), eng, css, font] }); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200)); } finally { await x.close(); }
});
test('a broken font → an error with its name', async () => { const x = make(); try { const r = await x.draw({ url, files: [page(), engine, css, file(A + 'klee.ttf', 'font/ttf', 'not a font')] }); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /font/i); } finally { await x.close(); } });
test('the engine doesn\'t start → an error, never a picture of its error text', async () => { const x = make(); try { const r = await x.draw({ url, files: [page(), file(A + 'engine.js', 'application/javascript', 'throw new Error("no")'), css, font] }); assert.equal(r.ok, false); assert.equal(r.png, undefined); assert.match(r.error, /engine/); } finally { await x.close(); } });
test('the question\'s own page is never remembered', async () => { const r = await d.draw({ url, files: [] }); assert.deepEqual([r.ok, r.missing], [false, [url]]); });
test('four at once → each its own question', async () => { const rs = await Promise.all([3, 4, 5, 6, 7, 8].map(n => { const u = url.replace('123456789012', '10000000000' + n); return d.draw({ url: u, files: [page({ n }, u), engine, css, font] }); })); assert.deepEqual(rs.map(r => r.height), [240, 320, 400, 480, 560, 640]); });
test('a page that never finishes → an error at the limit, the next draw works', async () => { const x = make({ timeLimitMs: 2500 }); try { const r = await x.draw({ url, files: [page({ n: 5, never: true }), engine, css, font, file(H + '/again', 'text/plain', 'x')] }); assert.equal(r.ok, false); assert.match(r.error, /took too long/); assert.equal((await x.draw({ url, files: [page()] })).ok, true); } finally { await x.close(); } });
test('the panel goes away → stops', async () => { const stop = new AbortController(), p = d.draw({ url, files: [page({ n: 5, never: true }), engine, css, font, file(H + '/again', 'text/plain', 'x')] }, stop.signal); setTimeout(() => stop.abort(), 400); const t = Date.now(), r = await p; assert.equal(r.ok, false); assert.match(r.error, /stopped/); assert.ok(Date.now() - t < 2000); });
test('Chrome ends by itself → the next draw starts a new one', async () => { await d.draw({ url, files: [page()] }); const x = make(); try { await x.draw({ url, files: [page(), engine, css, font] }); process.kill(x.pid(), 'SIGKILL'); const r = await x.draw({ url, files: [page(), engine, css, font] }); assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200)); } finally { await x.close(); } });
test('no Chrome → a plain sentence', async () => { assert.match((await make({ chromePath: null }).draw({ url, files: [page()] })).error, /Chrome was not found/); assert.match((await make({ chromePath: '/none' }).draw({ url, files: [page()] })).error, /Chrome was not found/); });
test('only https addresses', async () => { for (const u of ['file:///etc/hosts', 'http://127.0.0.1/', 'x', undefined]) assert.match((await d.draw({ url: u, files: [] })).error, /wrong address/); });
test('close() → no Chrome of ours left, its profile removed', async () => { assert.ok(chromes().length); await d.close(); assert.ok(await until(() => !chromes().length, 3000)); assert.deepEqual(fs.readdirSync(work), []); });
