// What this computer has: versions of the helper, TeX, the class files and Chrome. A missing part is null.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFile } from 'node:child_process';
const HELPER = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'package.json'), 'utf8')).version;
const firstLine = (file, args) => new Promise(r => execFile(file, args, { timeout: 15000 }, (e, out) => r(e ? null : out.split('\n')[0].trim() || null)));

function classFiles(dir) {
  try {
    if (!fs.existsSync(path.join(dir, 'nagwa.cls'))) return null;
    const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile() && !f.name.startsWith('.')).map(f => path.join(f.parentPath, f.name));
    const h = crypto.createHash('sha256'); let newest = 0;
    for (const [name, f] of files.map(f => [path.relative(dir, f).split(path.sep).join('/'), f]).sort((a, b) => a[0] < b[0] ? -1 : 1)) {
      h.update(name + '\0' + crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') + '\n'); newest = Math.max(newest, fs.statSync(f).mtimeMs);
    }
    return { date: new Date(newest).toISOString().slice(0, 10), sha256: h.digest('hex') };
  } catch { return null; }
}

/** On Windows “chrome.exe --version” says nothing and opens a window: its folder has a folder named after the version. */
export async function chromeVersion(exe, platform = process.platform) {
  if (platform !== 'win32') return firstLine(exe, ['--version']);
  try { const v = fs.readdirSync(path.dirname(exe)).filter(n => /^\d+(\.\d+){3}$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop(); return v ? `Google Chrome ${v}` : null; } catch { return null; }
}

/** Read once, at the first call: a change of TeX, class files or Chrome needs a restart of the helper. */
export function createStatus({ texBin, clsDir, chromePath }, { slots, busy }) {
  let known;
  return async () => {
    known ||= Promise.all([texBin ? firstLine(path.join(texBin, 'lualatex'), ['--version']) : null, clsDir ? classFiles(clsDir) : null, chromePath ? chromeVersion(chromePath) : null]);
    const [tex, cls, chrome] = await known;
    return { ok: true, helper: HELPER, tex, classFiles: cls, chrome, slots, busy: busy() };
  };
}
