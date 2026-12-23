// One question's page → a picture, with the Chrome of this computer: hidden, its own empty profile, and never online.
// Every file comes from the panel; a file it didn't send is named in `missing`, so the picture never has a hole.
import fs from 'node:fs'; import fsp from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';

const WIDTH = 736, SCALE = 2, QUIET = 500, KEEP = 200e6;  // 736: the width of the questions in the Session tool's tutors' PDF
const IGNORE = /^https:\/\/([\w-]+\.)*sentry\.|\/favicon\.ico$|^https:\/\/cdn\.plyr\.io\/static\/blank\.mp4$/;  // error reports; the sound player's empty clip
const httpsUrl = u => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Chrome over its DevTools pipe (no open port) */
async function openChrome(chromePath, workDir) {
  await fsp.mkdir(workDir, { recursive: true, mode: 0o700 });
  const profile = await fsp.mkdtemp(path.join(workDir, 'c-'));
  const p = spawn(chromePath, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--disable-extensions', '--disable-sync', '--disable-background-networking', '--disable-component-update', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', windowsHide: true });
  const calls = new Map(), sessions = new Map(); let n = 0, rest = [], dead = false;
  const gone = new Promise(r => { const end = () => { if (dead) return; dead = true; for (const c of calls.values()) c.no(new Error('Chrome stopped')); calls.clear(); r(); }; p.on('close', end); p.on('error', end); });
  for (const s of [p.stdio[3], p.stdio[4]]) s.on('error', () => { });
  p.stdio[4].on('data', chunk => {
    let at;
    while ((at = chunk.indexOf(0)) >= 0) {
      const m = JSON.parse(Buffer.concat([...rest, chunk.subarray(0, at)]).toString('utf8')); rest = []; chunk = chunk.subarray(at + 1);
      if (m.id) { const c = calls.get(m.id); calls.delete(m.id); if (c) m.error ? c.no(new Error(m.error.message)) : c.ok(m.result); } else sessions.get(m.sessionId)?.(m.method, m.params);
    }
    if (chunk.length) rest.push(chunk);
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { if (dead) return no(new Error('Chrome stopped')); const id = ++n; calls.set(id, { ok, no }); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  const kill = () => { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else try { process.kill(-p.pid, 'SIGKILL'); } catch { } };
  const close = async () => { if (!dead) { kill(); await Promise.race([gone, wait(3000)]); } await fsp.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); };
  try { await Promise.race([send('Browser.getVersion'), wait(20000).then(() => { throw new Error('Chrome did not start'); })]); } catch (e) { await close(); throw e; }
  return { send, sessions, close, pid: () => p.pid, alive: () => !dead, gone };
}

// what the page looks like now; runs in the page. Nagwa's engine puts the question in a scrolling box: what is outside the window isn't painted there.
const LOOK = `(() => { const r = document.getElementById('root'), kids = r ? [...r.children] : [], all = r ? [...r.querySelectorAll('*')] : [];
  const more = e => e.clientWidth > 20 && /auto|scroll/.test(getComputedStyle(e).overflowX) ? e.scrollWidth - e.clientWidth : 0;
  const sounds = [...document.querySelectorAll('audio, video')].filter(a => (a.currentSrc || a.src || a.querySelector('source')) && a.preload !== 'none' && !/\\/blank\\.mp4$/.test(a.currentSrc || a.src));
  return { engine: !!(window.NagwaQuestionsEngine && window.NagwaQuestionsEngine.init), window: innerHeight,
    failed: kids.length === 1 && kids[0].tagName === 'P' ? kids[0].textContent : r && r.querySelector('.instance') && !r.querySelector('.question') ? 'the question is empty' : '', unknown: r && r.querySelector('.question__unsupported-part')?.textContent || '',
    height: Math.ceil(Math.max(0, ...kids.map(c => { const b = c.getBoundingClientRect(); return b.height || c.scrollHeight ? Math.max(b.bottom, b.top + c.scrollHeight) : 0; }))),
wide: Math.max(document.documentElement.scrollWidth - innerWidth, ...all.map(more)) > 1, fonts: document.fonts.status === 'loaded',
    badFonts: [...document.fonts].filter(f => f.status === 'error').map(f => f.family), loading: [...document.images].some(i => !i.complete) || sounds.some(a => !a.error && a.readyState < 1),
    badFiles: [...[...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.currentSrc || i.src), ...sounds.filter(a => a.error).map(a => a.currentSrc || a.src)] }; })()`;
const MAX_HEIGHT = 8000;  // Chrome can't draw a picture over 16384 pixels

export function createDrawer({ chromePath, slots = 4, timeLimitMs = 30000, workDir = path.join(os.tmpdir(), 'deck-to-mt-helper') }) {
  const kept = new Map(); let keptSize = 0, chrome = null, pidNow = 0, busy = 0, closed = false; const waiting = [], ending = new Set();
  const keep = f => { keptSize += f.b64.length - (kept.get(f.url)?.b64.length || 0); kept.delete(f.url); kept.set(f.url, f); for (const [u, x] of kept) { if (keptSize <= KEEP) break; keptSize -= x.b64.length; kept.delete(u); } };
  const forget = () => { kept.clear(); keptSize = 0; };
  const end = c => { const p = c.close().catch(() => { }).finally(() => ending.delete(p)); ending.add(p); return p; };
  /** the running Chrome, or a new one: one for all who ask at the same time */
  const browser = async () => {
    for (; ;) {
      if (closed) throw new Error('stopped');
      const mine = chrome ||= openChrome(chromePath, workDir).then(c => { pidNow = c.pid(); return c; }); let c;
      try { c = await mine; } catch (e) { if (chrome === mine) chrome = null; throw e; }
      if (c.alive()) return c;
      if (chrome === mine) { chrome = null; end(c); }
    }
  };

  async function onePage(c, url, files, signal) {
    // the limit and “stopped” end every wait below: a page that hangs never answers
    let look = null, timer, stop; const over = new Promise((_, no) => {
      timer = setTimeout(() => no(new Error(look && !look.engine ? 'Nagwa\'s question engine did not start.' : `The question took too long (over ${Math.round(timeLimitMs / 1000)} seconds).`)), timeLimitMs);
      stop = () => no(new Error('stopped')); signal.addEventListener('abort', stop, { once: true }); if (signal.aborted) stop();
    }); over.catch(() => { });
    const inTime = p => Promise.race([p, over]); let context, sessionId;
    try {
      context = c.send('Target.createBrowserContext', { disposeOnDetach: true }); context.catch(() => { }); const { browserContextId } = await inTime(context);
      const { targetId } = await inTime(c.send('Target.createTarget', { url: 'about:blank', browserContextId })); ({ sessionId } = await inTime(c.send('Target.attachToTarget', { targetId, flatten: true })));
      const s = (m, p) => inTime(c.send(m, p, sessionId)), missing = new Set(); let last = Date.now();
      c.sessions.set(sessionId, (method, p) => {
        if (method !== 'Fetch.requestPaused') return;
        last = Date.now(); const u = p.request.url.split('#')[0], f = files.get(u);
        const reply = f ? s('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: f.type }, { name: 'access-control-allow-origin', value: '*' }], body: f.b64 })
          : (IGNORE.test(u) || missing.add(u), s('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }));
        reply.catch(() => { }).finally(() => { last = Date.now(); });
      });
      const size = height => s('Emulation.setDeviceMetricsOverride', { width: WIDTH, height, deviceScaleFactor: SCALE, mobile: false });
      await s('Fetch.enable', { patterns: [{ urlPattern: '*' }] }); await size(1000); await s('Page.enable'); await s('Page.navigate', { url });
      for (; ;) {
        await inTime(wait(100)); if (Date.now() - last < QUIET) continue;
        if (missing.size) return { ok: false, missing: [...missing] };
        look = (await s('Runtime.evaluate', { expression: LOOK, returnByValue: true })).result.value; if (!look) continue;
        if (look.badFiles.length) { forget(); return { ok: false, error: `A picture or sound of the question can't be read: ${look.badFiles.map(x => x.split('/').pop()).join(', ')}` }; }
        if (look.badFonts.length) { forget(); return { ok: false, error: `A font of the question can't be read: ${look.badFonts.join(', ')}` }; }
        if (look.failed) return { ok: false, error: `Nagwa's question engine drew nothing: ${look.failed.slice(0, 200)}` };
        if (look.unknown) return { ok: false, error: `Nagwa's question engine: ${look.unknown.slice(0, 200)}` };
        if (!(look.engine && look.height && look.fonts && !look.loading && Date.now() - last >= QUIET)) continue;
        if (look.wide) return { ok: false, error: 'The question is wider than the page: its right side would be cut off.' };
        if (look.height > MAX_HEIGHT) return { ok: false, error: 'The question is too long for one picture.' };
        if (look.height <= look.window) break;
        await size(look.height); last = Date.now();  // a larger window, then look again
      }
      const { data } = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: WIDTH, height: look.height, scale: 1 } });
      return { ok: true, png: data, width: WIDTH * SCALE, height: look.height * SCALE };
    } finally {
      clearTimeout(timer); signal.removeEventListener('abort', stop); if (sessionId) c.sessions.delete(sessionId);
      context?.then(({ browserContextId }) => c.send('Target.disposeBrowserContext', { browserContextId })).catch(() => { });
    }
  }

  async function draw(job, signal = new AbortController().signal) {
    const { url, files = [] } = job || {}, t0 = Date.now();
    if (!httpsUrl(url) || files.some(f => !httpsUrl(f?.url) || typeof f.b64 !== 'string' || !/^[\w.+-]+\/[\w.+-]+(;.*)?$/.test(f.type))) return { ok: false, error: 'wrong address or file' };
    if (!chromePath || !fs.existsSync(chromePath)) return { ok: false, error: 'Chrome was not found on this computer.' };
    if (busy >= slots) await new Promise(r => waiting.push(r)); else busy++;
    try {
      if (signal.aborted) return { ok: false, error: 'stopped' };
      const mine = new Map(files.map(f => [f.url, f])); for (const f of files) if (f.url !== url) keep(f);
      const all = { get: u => mine.get(u) || (u === url ? undefined : kept.get(u)) };
      for (let again = false; ; again = true) {
        let c; try { c = await browser(); const r = await onePage(c, url, all, signal); return r.ok ? { ...r, ms: Date.now() - t0 } : r; } catch (e) { if (again || closed || !c || c.alive()) return { ok: false, error: closed ? 'stopped' : String(e.message || e) }; }
      }
    } finally { const next = waiting.shift(); if (next) next(); else busy--; }
  }
  /** for good: a question in work ends with an error, nothing is started again */
  return { draw, close: async () => { closed = true; const c = chrome && await chrome.catch(() => null); chrome = null; if (c) end(c); await Promise.all(ending); }, pid: () => pidNow };
}
