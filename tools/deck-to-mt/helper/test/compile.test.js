import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { createCompiler } from '../compile.js'; import { readBoxes } from '../boxes.js'; import { drawPage } from '../accept/pixels.js'; import { config, slide, png, pixels } from './tools.js';
const ID = '123456789012', work = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m work ')), outside = fs.mkdtempSync(path.join(os.tmpdir(), 'd2mout'));
const make = (over = {}) => createCompiler({ texBin: config.texBin, clsDir: config.clsDir, slots: 4, workDir: work, ...over });
const c = make(), b64 = b => Buffer.from(b).toString('base64'), job = (body, files = [], id = ID) => ({ id, tex: slide(body), files });
const running = () => { try { return execFileSync('pgrep', ['-f', 'lualatex.*' + ID + '\\.tex'], { encoding: 'utf8' }).trim(); } catch { return ''; } };
const until = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise(r => setTimeout(r, 25)); return f(); };
before(() => c.warmUp());
after(() => { fs.rmSync(work, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true }); });
const T = (name, f) => test(name, { concurrency: false }, async () => { await f(); assert.deepEqual(fs.readdirSync(work), [], 'the work folder is empty'); assert.equal(running(), '', 'nothing left running'); });

T('a small slide → 1 page, 800 x 600', async () => {
  const r = await c.compile(job('Hello world.')); assert.equal(r.ok, true, r.error); assert.equal(Buffer.from(r.pdf, 'base64').subarray(0, 5).toString(), '%PDF-');
  assert.deepEqual([r.boxes.pages, r.boxes.width, r.boxes.height], [1, 800, 600]); assert.match(r.boxes.letters.map(l => l[0]).join(''), /Helloworld\./); assert.ok(r.ms > 0);
});
T('a wrong command → its name, line and the end of the log', async () => {
  const r = await c.compile(job('Hello \\undefinedthing.')); assert.equal(r.ok, false); assert.match(r.error, /Undefined control sequence/); assert.match(r.error, /undefinedthing/); assert.ok(r.log.length > 0 && r.log.length <= 4000); assert.equal(r.pdf, undefined);
});
T('a missing picture → its name', async () => { const r = await c.compile(job('\\includegraphics{123456789012_fig9.png}')); assert.equal(r.ok, false); assert.match(r.error, /fig9/); });
T('two slides at once with the same picture name → each has its own picture', async () => {
  const one = rgb => c.compile(job('\\includegraphics[width=300pt]{123456789012_fig1.png}', [{ name: '123456789012_fig1.png', b64: b64(png(60, 40, rgb)) }]));
  const [r, g] = await Promise.all([one([255, 0, 0]), one([0, 200, 0])]); assert.ok(r.ok && g.ok, r.error || g.error);
  const has = async (x, want) => { const { data } = await drawPage(Buffer.from(x.pdf, 'base64'), 1); let n = 0; for (let i = 0; i < data.length; i += 4) if (want.every((v, k) => Math.abs(data[i + k] - v) < 12)) n++; return n; };
  assert.ok(await has(r, [255, 0, 0]) > 5000); assert.ok(await has(g, [0, 200, 0]) > 5000); assert.equal(await has(r, [0, 200, 0]), 0); assert.equal(r.boxes.pictures, 1);
});
T('file names that could leave the folder or replace the slide → refused', async () => {
  for (const name of ['../x.png', '/tmp/x.png', 'a/b.png', 'x.tex', 'nagwa.cls', '.png', 'x.png\0', 'a\\b.png', '']) { const r = await c.compile(job('x', [{ name, b64: '' }])); assert.equal(r.ok, false, name); assert.match(r.error, /file name/); }
  for (const id of ['../../x', '12', '', undefined]) assert.match((await c.compile({ id, tex: 'x', files: [] })).error, /slide ID/);
});
T('two pictures of about 20 MB → ok', async () => {
  const big = b64(png(2700, 2500)); assert.ok(big.length > 26e6);
  const r = await c.compile(job('\\includegraphics[width=200pt]{a.png}\\includegraphics[width=200pt]{b.png}', [{ name: 'a.png', b64: big }, { name: 'b.png', b64: big }])); assert.equal(r.ok, true, r.error); assert.equal(r.boxes.pictures, 2);
});
T('class folder with a space in its path → ok', async () => { assert.match(config.clsDir, / /, 'this computer\'s folder has a space; the work folder too'); assert.match(work, / /); assert.equal((await c.compile(job('ok'))).ok, true); });
T('a file with the slide\'s own name, or two names that are the same on a Mac or Windows → refused', async () => {
  for (const names of [[ID + '.pdf'], [ID + '.PDF'], ['a.png', 'A.PNG']]) { const r = await c.compile(job('x', names.map(name => ({ name, b64: b64(png(4, 4, [0, 0, 0])) })))); assert.equal(r.ok, false, names.join()); assert.match(r.error, /file name/); }
});
T('letters a font doesn\'t have → named in warnings; none → no warnings', async () => { const r = await c.compile(job('Hello 你好 end')); assert.equal(r.ok, true); assert.deepEqual(r.warnings, ['The font has no 你 (U+4F60)', 'The font has no 好 (U+597D)']); assert.deepEqual((await c.compile(job('Hello'))).warnings, []); });
T('a Lua error → not ok, with its text', async () => { const r = await c.compile(job('a\\directlua{error("badthing")}b')); assert.equal(r.ok, false); assert.match(r.error, /badthing/); assert.equal(r.pdf, undefined); });
T('what is drawn outside the page is measured on each side; a picture that is a PDF counts like any other', async () => {
  const out = async (body, files) => { const r = await c.compile(job(body, files)); assert.equal(r.ok, true, r.error); return r.boxes; }, edge = async (...a) => (await out(...a)).outside;
  const fine = await edge('Hello'); assert.ok(fine.below === 0 && fine.right === 0 && fine.left <= 12 && fine.top <= 12, JSON.stringify(fine));
  assert.ok((await edge('\\noindent\\rule{1000pt}{3pt}')).right > 100, 'a line'); assert.ok((await edge('Many words here. '.repeat(400))).below > 100, 'text');
  const p = Buffer.from((await c.compile(job('Pic'))).pdf, 'base64'), low = await out('\\vspace*{530pt}\\includegraphics[width=300pt]{p.pdf}', [{ name: 'p.pdf', b64: b64(p) }]); assert.ok(low.outside.below > 10, JSON.stringify(low.outside)); assert.equal(low.pictures, 1);
  // a picture whose own page hides a part of it: the hidden part is not on the slide
  const hidden = await edge('\\includegraphics[width=300pt]{q.pdf}', [{ name: 'q.pdf', b64: (await c.compile(job('\\noindent\\rule{5000pt}{3pt}'))).pdf }]); assert.equal(hidden.right, 0);
});
T('no TeX on the computer → a plain sentence', async () => { assert.match((await make({ texBin: '/none' }).compile(job('x'))).error, /TeX was not found/); });
T('overfull slide: the letters below the page are seen', async () => { const r = await c.compile(job('Many words here. '.repeat(400))); assert.equal(r.ok, true, r.error); assert.equal(r.boxes.pages, 1); assert.ok(r.boxes.letters.filter(l => l[2] < 0).length > 1000); });
test('a PDF that can\'t be read → throws', async () => { await assert.rejects(readBoxes(Buffer.from('not a pdf'))); await assert.rejects(readBoxes(Buffer.alloc(0))); });
test('png: true → a picture of the first page, 1280 wide, as the page looks; not asked for → none', async () => {
  const c = createCompiler(config), job = { id: '123456789012', tex: slide('\\textcolor{Blue}{\\rule{200pt}{60pt}}') };
  try {
    const [a, b] = await Promise.all([c.compile({ ...job, png: true }), c.compile(job)]); assert.equal(a.ok, true, a.error); assert.equal(b.png, undefined);
    const p = pixels(Buffer.from(a.png, 'base64')); assert.equal(p.width, 1280); assert.equal(p.height, Math.round(1280 * a.boxes.height / a.boxes.width));
    let blue = 0; for (let y = 0; y < p.height; y += 4) for (let x = 0; x < p.width; x += 4) { const [r, g, l] = p.at(x, y); if (Math.abs(r - 0x55) < 9 && Math.abs(g - 0xA4) < 9 && Math.abs(l - 0xE0) < 9) blue++; } assert.ok(blue > 500, `${blue} blue points`);
  } finally { await c.close(); }
});
