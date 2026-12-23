// The only door to the helper: 127.0.0.1, with the pairing code, and never for a web page.
import http from 'node:http'; import crypto from 'node:crypto';

export const MAX_BODY = 120e6;
const sha = s => crypto.createHash('sha256').update(String(s)).digest();

export async function startServer({ port, code, status, compile, question, log = () => {} }) {
  const jobs = { 'GET /status': status, 'POST /compile': compile, 'POST /question': question };
  const right = sha(code);
  const server = http.createServer((q, r) => {
    const t0 = Date.now(), key = `${q.method} ${q.url}`, job = Object.hasOwn(jobs, key) ? jobs[key] : null;
    const answer = (n, body, headers = {}) => {
      if (r.headersSent || r.destroyed) return;
      const b = Buffer.from(JSON.stringify(body)); r.writeHead(n, { 'content-type': 'application/json', 'content-length': b.length, 'cache-control': 'no-store', ...headers }); r.end(b);
      log(`${job ? key : q.method + ' ?'} ${n} ${Date.now() - t0} ms`);
    };
    const refuse = (n, error) => { answer(n, { ok: false, error }, { connection: 'close' }); q.resume(); };
    const { port: p } = server.address(), origin = q.headers.origin;
    // a web page always sends its Origin with these calls; a site that points its own name at 127.0.0.1 sends its own Host
    if (origin !== undefined && !/^(chrome|moz)-extension:\/\/[\w-]+$/.test(origin)) return refuse(403, 'not for web pages');
    if (q.headers.host !== `127.0.0.1:${p}`) return refuse(403, 'wrong address');
    if (!crypto.timingSafeEqual(sha(q.headers['x-d2m-code'] || ''), right)) return refuse(401, 'wrong code');
    if (!job) return refuse(404, 'unknown call');
    if (+q.headers['content-length'] > MAX_BODY) return refuse(413, 'too big');
    const parts = []; let n = 0;
    q.on('data', c => { n += c.length; if (n > MAX_BODY) { parts.length = 0; refuse(413, 'too big'); } else parts.push(c); });
    q.on('end', async () => {
      if (n > MAX_BODY) return;
      const stop = new AbortController(); r.on('close', () => { if (!r.writableFinished) stop.abort(); });
      let body = null;
      if (q.method === 'POST') { try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return refuse(400, 'not JSON'); } }
      // the answer begins now, its content follows: Tampermonkey (Chrome) sends the next call only when this one's answer has begun
      r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.flushHeaders();
      let result; try { result = await job(body, stop.signal); } catch (e) { result = { ok: false, error: String((e && e.message) || e) }; }
      if (!r.destroyed) r.end(JSON.stringify(result)); log(`${key} ${result?.ok ? 'ok' : result?.missing ? 'files missing' : 'not ok'} ${Date.now() - t0} ms`);
    });
    q.on('error', () => {});
  });
  await new Promise((ok, no) => {
    server.once('error', e => no(e.code === 'EADDRINUSE' ? new Error(`The helper is already running, or another program uses port ${port}.`) : e));
    server.listen(port, '127.0.0.1', ok);
  });
  return server;
}
