import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process';
import { startServer } from '../server.js'; import { PORT } from '../config.js'; import { config, slide } from './tools.js';
const main = path.join(import.meta.dirname, '../main.js');
test('the port is taken → one plain sentence, no crash text', async t => {
  const none = async () => ({}); let own; try { own = await startServer({ port: PORT, code: 'x'.repeat(8), status: none, compile: none, question: none }); } catch { }  // taken already by a running helper: just as good
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m main ')); const p = spawn(process.execPath, [main], { env: { ...process.env, D2M_HELPER_DIR: dir } }); let err = ''; p.stderr.on('data', c => err += c);
  const code = await new Promise(r => p.on('close', r)); if (own) { own.closeAllConnections(); await new Promise(r => own.close(r)); } fs.rmSync(dir, { recursive: true });
  assert.equal(code, 1); assert.equal(err.trim(), `The helper is already running, or another program uses port ${PORT}.`);
});
test('"code" shows the pairing code', () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m main ')); const run = () => spawnSync(process.execPath, [main, 'code'], { env: { ...process.env, D2M_HELPER_DIR: dir }, encoding: 'utf8' }).stdout.trim(); const a = run(); assert.match(a, /^[A-Z2-9]{8}$/); assert.equal(run(), a); fs.rmSync(dir, { recursive: true }); });
test('quitting during a slide → no LuaLaTeX, Chrome or folder is left; folders of a helper that crashed are removed at the start', async () => {
  const ID = '323456789012', port = 47990, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m main ')), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m tmp ')), work = path.join(tmp, 'deck-to-mt-helper');
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ code: 'TESTCODE', texBin: config.texBin, clsDir: config.clsDir, chromePath: config.chromePath })); for (const d of ['s-old', 'c-old']) fs.mkdirSync(path.join(work, d), { recursive: true });
  const p = spawn(process.execPath, [main], { env: { ...process.env, D2M_HELPER_DIR: dir, D2M_HELPER_PORT: String(port), TMPDIR: tmp, TEMP: tmp } }); let out = ''; p.stdout.on('data', c => out += c); p.stderr.on('data', c => out += c);
  const running = () => spawnSync('pgrep', ['-f', `lualatex.*${ID}\\.tex`], { encoding: 'utf8' }).stdout.trim(), until = async (f, ms) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise(r => setTimeout(r, 50)); return f(); };
  try {
    assert.ok(await until(() => /Ready\./.test(out), 40000), out); assert.deepEqual(fs.readdirSync(work).filter(n => /old/.test(n)), []); assert.doesNotMatch(out, /TESTCODE/);
    const call = fetch(`http://127.0.0.1:${port}/compile`, { method: 'POST', headers: { 'X-D2M-Code': 'TESTCODE' }, body: JSON.stringify({ id: ID, tex: slide('\\loop\\iftrue\\repeat'), files: [] }) }).catch(() => null);
    assert.ok(await until(running, 5000)); const ended = new Promise(r => p.on('close', r)); p.kill('SIGTERM'); assert.equal(await ended, 0); await call; assert.equal(running(), ''); assert.deepEqual(fs.readdirSync(work), []);
  } finally { p.kill('SIGKILL'); spawnSync('pkill', ['-9', '-f', `lualatex.*${ID}\\.tex`]); fs.rmSync(dir, { recursive: true }); fs.rmSync(tmp, { recursive: true, force: true }); }
});
