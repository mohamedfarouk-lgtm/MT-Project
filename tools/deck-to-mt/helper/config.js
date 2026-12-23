// The helper's own folder: config.json (pairing code, where TeX and Chrome are) and classfiles/ (Nagwa's class files and fonts).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import crypto from 'node:crypto';

export const PORT = 47615;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';  // no I, L, O, 0, 1: easy to read and type

export function defaultDir() {
  return process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'deck-to-mt-helper')
    : path.join(os.homedir(), 'Library', 'Application Support', 'deck-to-mt-helper');
}

export function findTex(bin = path.join(os.homedir(), 'texlive', '2026', 'bin')) {
  const exe = process.platform === 'win32' ? 'lualatex.exe' : 'lualatex';
  try { return fs.readdirSync(bin).map(d => path.join(bin, d)).find(d => fs.existsSync(path.join(d, exe))) || null; } catch { return null; }
}
function findChrome() {
  const places = process.platform === 'win32'
    ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')];
  return places.find(p => fs.existsSync(p)) || null;
}

/** config.json may name texBin or chromePath; what it doesn't name is looked for at every start. */
export function loadConfig(dir = defaultDir()) {
  const file = path.join(dir, 'config.json');
  let saved, isNew = false;
  if (fs.existsSync(file)) {
    try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { saved = null; }
    if (!saved || typeof saved.code !== 'string' || saved.code.length < 8) throw new Error(`${file}: config.json can't be read. Delete it to get a new code, then connect the script again.`);
  } else {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    saved = { code: Array.from({ length: 8 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('') };
    fs.writeFileSync(file, JSON.stringify(saved, null, 2) + '\n', { mode: 0o600 }); isNew = true;
  }
  return { code: saved.code, texBin: saved.texBin || findTex(), clsDir: saved.clsDir || path.join(dir, 'classfiles'), chromePath: saved.chromePath || findChrome(), isNew };
}
