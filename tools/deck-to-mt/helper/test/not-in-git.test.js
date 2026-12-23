// Nagwa's class files and fonts must never be in the project: the team installs from a public link there.
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync, spawnSync } from 'node:child_process';
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
test('no class files or fonts in git', () => {
  const files = execFileSync('git', ['-c', 'core.quotepath=off', 'ls-files'], { cwd: root, encoding: 'utf8' }).split('\n');
  assert.ok(files.length > 50);
  assert.deepEqual(files.filter(f => /(^|\/)nagwa[\w-]*\.(cls|sty)$|^nagwa-latex-cls|\.(otf|ttf)$/i.test(f)), []);
});
for (const p of ['nagwa-latex-cls-main/nagwa.cls', 'nagwa-latex-cls-main.zip'])
  test(`${p} is ignored`, () => assert.equal(spawnSync('git', ['check-ignore', '-q', p], { cwd: root }).status, 0));
