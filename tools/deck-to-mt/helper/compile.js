// One slide's LaTeX → its PDF, as the Session tool's server makes it. Each slide has its own new folder, deleted afterwards.
import fs from 'node:fs'; import fsp from 'node:fs/promises'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { readBoxes, pagePng } from './boxes.js';

export const slotsHere = () => Math.min(6, Math.max(1, Math.floor(os.availableParallelism() / 2)));
const FILE = /^[\w-]+\.(png|jpe?g|pdf)$/i;

/** LaTeX's own first error, up to the line it is about: "! …", what it was reading, "l.12 …" */
function firstError(log) {
  const at = log.search(/^! /m), lua = /^\[?\\directlua\]?:\d+: .*|^\S+\.lua:\d+: .*/m.exec(log); if (at < 0) return lua ? `Lua: ${lua[0].slice(0, 300)}` : 'LaTeX ended with an error';
  const lines = log.slice(at + 2).split('\n').slice(0, 15), where = lines.findIndex(l => /^l\.\d+/.test(l));
  return lines.slice(0, where > 0 ? where + 1 : 1).map(l => l.trim()).filter(Boolean).join(' ').slice(0, 400);
}

/** letters no font of the slide has: LaTeX draws nothing or a box, and goes on */
const missingLetters = log => [...new Set([...log.matchAll(/^Missing character: There is no (.+?) in font /gm)].map(m => `The font has no ${m[1]}`))];

export function createCompiler({ texBin, clsDir, slots = slotsHere(), timeLimitMs = 60000, workDir = path.join(os.tmpdir(), 'deck-to-mt-helper') }) {
  const exe = texBin && path.join(texBin, process.platform === 'win32' ? 'lualatex.exe' : 'lualatex');
  const sep = path.delimiter, env = { ...process.env, openout_any: 'p', max_print_line: '1000' };
  for (const k of ['TEXINPUTS', 'LUAINPUTS']) env[k] = `.${sep}${clsDir}//${sep}`;
  for (const k of ['OPENTYPEFONTS', 'TTFONTS']) env[k] = `${clsDir}//${sep}`;
  env.OSFONTDIR = `${clsDir}//`;
  let busy = 0; const waiting = [], closing = new AbortController(), now = new Set();
  const enter = signal => new Promise((ok, no) => {
    if (signal?.aborted) return no(new Error('stopped'));
    if (busy < slots) { busy++; return ok(); }
    const w = () => { busy++; signal?.removeEventListener('abort', off); ok(); }, off = () => { waiting.splice(waiting.indexOf(w), 1); no(new Error('stopped')); };
    waiting.push(w); signal?.addEventListener('abort', off, { once: true });
  });
  const leave = () => { busy--; waiting.shift()?.(); };

  /** → { why: it was ended, or null; code: LuaLaTeX's own } */
  function run(dir, id, signal, limit) {
    return new Promise((ok, no) => {
      // its own process group: whatever it started ends with it
      const p = spawn(exe, ['-no-shell-escape', '-interaction=nonstopmode', `${id}.tex`], { cwd: dir, env, stdio: 'ignore', detached: process.platform !== 'win32', windowsHide: true });
      let why = null;
      const end = w => { why ||= w; if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else try { process.kill(-p.pid, 'SIGKILL'); } catch { } };
      const timer = limit && setTimeout(() => end('late'), limit), onStop = () => end('stopped');
      signal?.addEventListener('abort', onStop, { once: true });
      const tidy = () => { clearTimeout(timer); signal?.removeEventListener('abort', onStop); };
      p.on('error', e => { tidy(); no(e); }); p.on('close', code => { tidy(); ok({ why, code }); });
      if (signal?.aborted) end('stopped');
    });
  }

  async function work({ id, tex, files, png }, signal, limit) {
    const t0 = Date.now(); await fsp.mkdir(workDir, { recursive: true, mode: 0o700 });
    const dir = await fsp.mkdtemp(path.join(workDir, 's-'));
    try {
      await fsp.writeFile(path.join(dir, `${id}.tex`), tex);
      for (const f of files) await fsp.writeFile(path.join(dir, f.name), Buffer.from(f.b64, 'base64'));
      const { why, code } = await run(dir, id, signal, limit);
      if (why === 'stopped') return { ok: false, error: 'stopped' };
      const log = await fsp.readFile(path.join(dir, `${id}.log`), 'utf8').catch(() => ''), tail = log.slice(-4000);
      if (why === 'late') return { ok: false, error: `The slide took too long (over ${Math.round(limit / 1000)} seconds).`, log: tail };
      const pdf = await fsp.readFile(path.join(dir, `${id}.pdf`)).catch(() => null);
      if (code !== 0 || !pdf || !pdf.length || /^! /m.test(log)) return { ok: false, error: firstError(log), log: tail };
      return { ok: true, pdf: pdf.toString('base64'), boxes: await readBoxes(pdf), ...(png ? await pagePng(pdf).then(b => ({ png: b.toString('base64') }), () => ({})) : {}), warnings: missingLetters(log), ms: Date.now() - t0 };
    } finally { await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); }
  }

  async function compile(job, signal, limit = timeLimitMs) {
    const { id, tex, files = [], png = false } = job || {};
    if (!/^\d{12}$/.test(id || '')) return { ok: false, error: 'wrong slide ID' };
    if (typeof tex !== 'string' || !tex) return { ok: false, error: 'no LaTeX' };
    const names = new Set([`${id}.pdf`]);  // LaTeX's own; and a Mac or Windows takes a.png and A.PNG for one file
    for (const f of files) {
      if (typeof f?.name !== 'string' || !FILE.test(f.name) || typeof f.b64 !== 'string' || names.has(f.name.toLowerCase())) return { ok: false, error: `wrong file name: ${String(f?.name).slice(0, 60)}` };
      names.add(f.name.toLowerCase());
    }
    if (!exe || !fs.existsSync(exe)) return { ok: false, error: 'TeX was not found on this computer.' };
    const stop = signal ? AbortSignal.any([signal, closing.signal]) : closing.signal;
    try { await enter(stop); } catch { return { ok: false, error: 'stopped' }; }
    const p = work({ id, tex, files, png: png === true }, stop, limit); now.add(p);
    try { return await p; } finally { now.delete(p); leave(); }
  }
  /** One small slide without a time limit: the very first run on a computer makes the list of fonts. */
  const warmUp = () => compile({ id: '000000000000', tex: '\\documentclass[Session_Slide, nagwalang = en, numerals = european, directions = ltr, nagwagrade = high]{nagwa}\n\\begin{document}\n\\slidestandalone{Ready}{Ready.}\n\\end{document}\n' }, undefined, 0);
  /** for good: running slides are stopped and their folders removed */
  const close = async () => { closing.abort(); await Promise.allSettled(now); };
  return { compile, warmUp, close, slots, busy: () => busy };
}
