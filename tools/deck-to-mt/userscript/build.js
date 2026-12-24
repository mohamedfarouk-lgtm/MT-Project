// Builds the Tampermonkey script from the extension's files (one source for both):
//   node build.js   → deck-to-mt.user.js (what members install) + deck-to-mt.meta.js (version only, for update checks)
// The version is the extension's manifest version. Push both files to GitHub (main) to release: members see "Update".
const fs = require('fs'), path = require('path');
const here = __dirname, ext = path.join(here, '../extension');
const REPO_RAW = 'https://raw.githubusercontent.com/mohamedfarouk-lgtm/MT-Project/main/tools/deck-to-mt/userscript';
const version = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8')).version;
const read = f => fs.readFileSync(path.join(ext, f), 'utf8');
const sat = ['mmt-validate.js', 'mtvalidate.js', 'sat-editor.js', 'layout-parts.js', 'question-parts.js', 'local-build.js', 'package-build.js', 'tutors-pdf.js', 'engine.js'].map(f => `/* ===== ${f} ===== */\n${read(f)}\n`).join('\n');
const qms = read('engine.js');
const loader = fs.readFileSync(path.join(here, 'loader.js'), 'utf8');
const fill = s => s.split('__VERSION__').join(version).split('__META_URL__').join(REPO_RAW + '/deck-to-mt.meta.js').split('__USER_URL__').join(REPO_RAW + '/deck-to-mt.user.js');
const out = fill(loader).replace('__SAT_CODE__', () => JSON.stringify(sat)).replace('__QMS_CODE__', () => JSON.stringify(qms));
if (/__[A-Z_]+__/.test(fill(loader).replace('__SAT_CODE__', '').replace('__QMS_CODE__', ''))) throw new Error('a placeholder was left in loader.js');
fs.writeFileSync(path.join(here, 'deck-to-mt.user.js'), out);
fs.writeFileSync(path.join(here, 'deck-to-mt.meta.js'), out.slice(0, out.indexOf('// ==/UserScript==') + '// ==/UserScript=='.length) + '\n');
console.log(`deck-to-mt.user.js v${version}: ${(out.length / 1024 / 1024).toFixed(2)} MB`);
