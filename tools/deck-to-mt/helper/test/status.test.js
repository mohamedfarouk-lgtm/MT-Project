import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createStatus, chromeVersion } from '../status.js'; import { findTex } from '../config.js';
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'd2m st '));
test('nothing installed → null for each part, not an error', async () => {
  const s = await createStatus({ texBin: '/none', clsDir: '/none', chromePath: '/none' }, { slots: 3, busy: () => 2 })();
  assert.deepEqual(s, { ok: true, helper: '0.1.0', tex: null, classFiles: null, chrome: null, slots: 3, busy: 2 });
});
test('class files: the fingerprint changes with a name or a byte, not with the copy', async () => {
  const f = async files => { const d = tmp(); for (const [n, t] of files) { fs.mkdirSync(path.dirname(path.join(d, n)), { recursive: true }); fs.writeFileSync(path.join(d, n), t); } const s = await createStatus({ clsDir: d }, { slots: 1, busy: () => 0 })(); fs.rmSync(d, { recursive: true }); return s.classFiles; };
  const a = await f([['nagwa.cls', 'x'], ['sub/b.ttf', 'y']]), b = await f([['sub/b.ttf', 'y'], ['nagwa.cls', 'x'], ['.DS_Store', 'z']]);
  assert.equal(a.sha256, b.sha256); assert.match(a.sha256, /^[0-9a-f]{64}$/); assert.match(a.date, /^\d{4}-\d\d-\d\d$/);
  assert.notEqual(a.sha256, (await f([['nagwa.cls', 'X'], ['sub/b.ttf', 'y']])).sha256); assert.notEqual(a.sha256, (await f([['nagwa.cls', 'x'], ['b.ttf', 'y']])).sha256);
});
test('a class folder without nagwa.cls → null', async () => { const d = tmp(); fs.writeFileSync(path.join(d, 'a.ttf'), 'x'); assert.equal((await createStatus({ clsDir: d }, { slots: 1, busy: () => 0 })()).classFiles, null); fs.rmSync(d, { recursive: true }); });
test('Windows: Chrome\'s version comes from its folder; the program is not started (it would open a window)', async () => {
  const d = tmp(), exe = path.join(d, 'chrome.exe'); fs.writeFileSync(exe, 'x'); for (const v of ['99.0.1.2', '143.0.7499.41', 'Dictionaries']) fs.mkdirSync(path.join(d, v)); assert.equal(await chromeVersion(exe, 'win32'), 'Google Chrome 143.0.7499.41'); fs.rmSync(d, { recursive: true }); assert.equal(await chromeVersion(exe, 'win32'), null);
});
test('TeX is found beside other files in its folder', () => { const d = tmp(), exe = process.platform === 'win32' ? 'lualatex.exe' : 'lualatex'; fs.writeFileSync(path.join(d, '.DS_Store'), 'x'); assert.equal(findTex(d), null); fs.mkdirSync(path.join(d, 'universal')); fs.writeFileSync(path.join(d, 'universal', exe), 'x'); assert.equal(findTex(d), path.join(d, 'universal')); fs.rmSync(d, { recursive: true }); });
