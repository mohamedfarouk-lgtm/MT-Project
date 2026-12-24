// Is the helper of this computer running, and does it have the kit's parts? Exit 1 when something is missing.
import fs from 'node:fs'; import path from 'node:path'; import { loadConfig, defaultDir, PORT } from './config.js';
const kit = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'kit.json'), 'utf8')), { code } = loadConfig(process.env.D2M_HELPER_DIR || defaultDir());
const s = await fetch(`http://127.0.0.1:${+process.env.D2M_HELPER_PORT || PORT}/status`, { headers: { 'X-D2M-Code': code }, signal: AbortSignal.timeout(20000) }).then(r => r.json()).catch(() => null);
const bad = !s?.ok ? ['The helper is not running.'] : [!s.tex && 'TeX was not found.', !s.chrome && 'Google Chrome was not found.', s.classFiles?.sha256 !== kit.classFiles && 'The class files are not the ones of this kit.'].filter(Boolean);
console.log(bad.length ? `PROBLEM: ${bad.join(' ')}` : `The helper is running (kit ${kit.date}, class files ${s.classFiles.date}, ${s.chrome}).`); process.exit(bad.length ? 1 : 0);
