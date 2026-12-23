import test, { before, after } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { createCompiler } from '../compile.js'; import { config, slide } from './tools.js';
const ID = '223456789012', work = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m work ')), outside = fs.mkdtempSync(path.join(os.tmpdir(), 'd2mout'));
const make = (over = {}) => createCompiler({ texBin: config.texBin, clsDir: config.clsDir, slots: 4, workDir: work, ...over });
const c = make(), b64 = b => Buffer.from(b).toString('base64'), job = (body, files = [], id = ID) => ({ id, tex: slide(body), files });
const running = () => { try { return execFileSync('pgrep', ['-f', 'lualatex.*' + ID + '\\.tex'], { encoding: 'utf8' }).trim(); } catch { return ''; } };
const until = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise(r => setTimeout(r, 25)); return f(); };
before(() => c.warmUp());
after(() => { fs.rmSync(work, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true }); });
const T = (name, f) => test(name, { concurrency: false }, async () => { await f(); assert.deepEqual(fs.readdirSync(work), [], 'the work folder is empty'); assert.equal(running(), '', 'nothing left running'); });

T('endless LaTeX → stopped at the limit', async () => { const t = Date.now(), r = await make({ timeLimitMs: 2500 }).compile(job('\\loop\\iftrue\\repeat')); assert.equal(r.ok, false); assert.match(r.error, /took too long/); assert.ok(Date.now() - t < 6000); });
T('no other program is started and nothing is written outside the folder', async () => {
  const o = outside.replace(/\\/g, '/');
  await c.compile(job(`x\\directlua{os.execute('touch ${o}/a') pcall(io.popen, 'touch ${o}/b') local f = io.open('${o}/c', 'w') if f then f:write('x') f:close() end}\\immediate\\write18{touch ${o}/d}`));
  await c.compile(job(`\\newwrite\\w\\immediate\\openout\\w=${o}/e.txt\\immediate\\write\\w{x}\\immediate\\closeout\\w`)); assert.deepEqual(fs.readdirSync(outside), []);
});
T('the panel goes away → LuaLaTeX stops, its folder is removed', async () => {
  const stop = new AbortController(), p = c.compile(job('\\loop\\iftrue\\repeat'), stop.signal); assert.ok(await until(running, 4000)); stop.abort(); const r = await p; assert.equal(r.ok, false); assert.match(r.error, /stopped/); assert.ok(await until(() => !running(), 1000));
});
T('waiting slides that are cancelled never start', async () => { const one = make({ slots: 1 }), stop = new AbortController(), a = one.compile(job('ok')), b = one.compile(job('ok'), stop.signal); stop.abort(); assert.match((await b).error, /stopped/); assert.equal((await a).ok, true); });
T('never more than `slots` at once, and all are done', async () => {
  const two = make({ slots: 2 }); let most = 0; const seen = setInterval(() => { most = Math.max(most, fs.readdirSync(work).length); }, 10);
  const all = await Promise.all(Array.from({ length: 5 }, (_, i) => two.compile(job(`Slide ${i}`)))); clearInterval(seen); assert.ok(all.every(r => r.ok)); assert.equal(most, 2); assert.equal(two.busy(), 0);
});
T('close() → running and waiting slides stop, nothing is left, no new slide starts', async () => {
  const one = make({ slots: 1 }), a = one.compile(job('\\loop\\iftrue\\repeat')), b = one.compile(job('ok')); assert.ok(await until(running, 4000)); await one.close();
  assert.equal(running(), ''); assert.deepEqual(fs.readdirSync(work), []); assert.match((await a).error, /stopped/); assert.match((await b).error, /stopped/); assert.match((await one.compile(job('ok'))).error, /stopped/);
});
