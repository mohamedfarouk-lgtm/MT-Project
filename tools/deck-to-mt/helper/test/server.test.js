import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { startServer } from '../server.js'; import { loadConfig } from '../config.js';
const CODE = 'ABCD2345';
let calls, logs;
const start = (over = {}) => { calls = []; logs = []; return startServer({ port: 0, code: CODE, log: l => logs.push(l),
  status: async () => ({ ok: true, helper: 'x' }), compile: async b => { calls.push(b); return { ok: true, n: b.tex.length }; }, question: async b => { calls.push(b); return { ok: true }; }, ...over }); };
function ask(server, { method = 'POST', path: p = '/compile', headers = {}, body = '{"tex":"x"}', code = CODE } = {}) {
  return new Promise((resolve, reject) => {
    const port = server.address().port;
    const q = http.request({ host: '127.0.0.1', port, method, path: p, headers: { host: `127.0.0.1:${port}`, ...(code ? { 'x-d2m-code': code } : {}), ...headers } }, r => {
      let t = ''; r.on('data', c => t += c); r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, text: t, json: (() => { try { return JSON.parse(t); } catch { return null; } })() })); });
    q.on('error', reject); if (method === 'POST') q.write(body); q.end();
  });
}
const withServer = (name, f, over) => test(name, async () => { const s = await start(over); try { await f(s); } finally { s.closeAllConnections(); await new Promise(r => s.close(r)); } });

withServer('no code, wrong code → 401, and the job function is not called', async s => {
  for (const code of [null, 'ABCD2346', 'x', CODE + 'A']) assert.equal((await ask(s, { code })).status, 401);
  assert.equal((await ask(s, { method: 'GET', path: '/status', code: null })).status, 401);
  assert.deepEqual(calls, []);
});
for (const origin of ['https://content-tools.nagwa.com', 'null', 'http://127.0.0.1:47615', 'file://'])
  withServer(`Origin ${origin} → 403, even with the right code`, async s => { assert.equal((await ask(s, { headers: { origin } })).status, 403); assert.deepEqual(calls, []); });
for (const origin of [null, 'chrome-extension://dhdgffkkebhmkfjojejmpbldmpobfkfo'])
  withServer(`Origin ${origin} → 200`, async s => { const r = await ask(s, { headers: origin ? { origin } : {} }); assert.equal(r.status, 200); assert.deepEqual(r.json, { ok: true, n: 1 }); });
withServer('Host evil.example → 403', async s => { assert.equal((await ask(s, { headers: { host: `evil.example:${s.address().port}` } })).status, 403); assert.deepEqual(calls, []); });
withServer('OPTIONS gets no Access-Control-Allow-* header', async s => {
  const r = await ask(s, { method: 'OPTIONS', headers: { origin: 'https://content-tools.nagwa.com', 'access-control-request-method': 'POST', 'access-control-request-private-network': 'true' }, code: null });
  assert.equal(r.status, 403); assert.deepEqual(Object.keys(r.headers).filter(h => h.startsWith('access-control')), []);
});
withServer('status, unknown address, wrong method, broken JSON', async s => {
  assert.deepEqual((await ask(s, { method: 'GET', path: '/status' })).json, { ok: true, helper: 'x' });
  assert.equal((await ask(s, { path: '/other' })).status, 404);
  assert.equal((await ask(s, { method: 'GET' })).status, 404);
  assert.equal((await ask(s, { body: '{' })).status, 400);
});
{ let go; const gate = new Promise(r => { go = r; });
withServer('the answer begins at once, the result follows: Tampermonkey sends the next call only when an answer has begun', async s => {
  const port = s.address().port, call = body => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/compile', headers: { host: `127.0.0.1:${port}`, 'x-d2m-code': CODE } }, ok); q.on('error', no); q.end(body); });
  const r = await Promise.race([call('{"tex":"x"}'), new Promise((_, no) => setTimeout(() => no(new Error('no answer while the job runs')), 1000))]); assert.equal(r.statusCode, 200);
  let t = ''; r.on('data', c => t += c); const ended = new Promise(e => r.on('end', e)); await new Promise(e => setTimeout(e, 100)); assert.equal(t, ''); go(); await ended; assert.deepEqual(JSON.parse(t), { ok: true, late: 1 });
}, { compile: () => gate.then(() => ({ ok: true, late: 1 })) }); }
withServer('a job that throws → not ok with its message, the next call works', async s => {
  const r = await ask(s, { path: '/question' }); assert.equal(r.json.ok, false); assert.match(r.json.error, /boom/); assert.equal((await ask(s)).status, 200);
}, { question: async () => { throw new Error('boom'); } });
withServer('body over the limit → 413; under it → 200', async s => {
  assert.equal((await ask(s, { body: JSON.stringify({ tex: 'x'.repeat(70e6) }) })).status, 200);
  const r = await ask(s, { body: JSON.stringify({ tex: 'x'.repeat(121e6) }) }).catch(e => ({ status: e.code }));
  assert.ok(r.status === 413 || r.status === 'EPIPE' || r.status === 'ECONNRESET', String(r.status)); assert.equal(calls.length, 1);
});
withServer('the panel goes away → the job is told to stop', async s => {
  const port = s.address().port, q = http.request({ host: '127.0.0.1', port, method: 'POST', path: '/compile', headers: { 'x-d2m-code': CODE } }); q.on('error', () => {}); q.end('{"tex":"x"}');
  const signal = await gotSignal; q.destroy(); await new Promise(r => signal.aborted ? r() : signal.addEventListener('abort', r)); assert.ok(signal.aborted);
}, { compile: (b, signal) => new Promise(r => { sendSignal(signal); signal.addEventListener('abort', () => r({ ok: false })); }) });
let sendSignal; const gotSignal = new Promise(r => sendSignal = r);
withServer('listens on 127.0.0.1 only', async s => assert.equal(s.address().address, '127.0.0.1'));
withServer('port taken → one plain sentence', async s => {
  const port = s.address().port;
  await assert.rejects(start({ port }), { message: `The helper is already running, or another program uses port ${port}.` });
});
withServer('the code is not in any answer or log line', async s => {
  const all = [await ask(s), await ask(s, { code: 'wrong' }), await ask(s, { method: 'GET', path: '/status' }), await ask(s, { path: '/' + CODE })];
  assert.ok(!all.some(r => (r.text + JSON.stringify(r.headers)).includes(CODE))); assert.ok(logs.length); assert.ok(!logs.join('\n').includes(CODE));
});
test('config: made at the first start, readable by this person only, same code afterwards', () => {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'd2m cfg ')), 'new'); const a = loadConfig(dir), b = loadConfig(dir);
  assert.match(a.code, /^[A-HJKMNP-Z2-9]{8}$/); assert.equal(a.code, b.code);
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(dir, 'config.json')).mode & 0o777, 0o600);
  assert.notEqual(loadConfig(path.join(dir, 'other')).code, a.code); assert.equal(a.clsDir, path.join(dir, 'classfiles'));
  fs.rmSync(path.dirname(dir), { recursive: true });
});
test('config: a broken file → a plain sentence, the file is left alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'd2m')); fs.writeFileSync(path.join(dir, 'config.json'), '{'); assert.throws(() => loadConfig(dir), /config\.json can't be read/); assert.equal(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'), '{'); fs.rmSync(dir, { recursive: true });
});
