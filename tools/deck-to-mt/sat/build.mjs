// node build.mjs <bundle.js> <release> <out.js> — see build.sh
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
const [bundle, release, out] = process.argv.slice(2);
// roots: kN = slide code writer, iB = canvas store factory, VR = a new block's default content, Qb = a new table (rows, cols);
// the tool's block order per layout: eC (one column), nC / tC (two columns: full-width blocks / one side), OC / EC (multi-columns:
// blocks above and below the columns / one column), PC / FC / RC (custom: a one-column section / a two-column side / a numbered
// column), IC (a section kind's column count), LC (a section kind with numbered columns); its table grid: $R (the table in
// a widget's HTML), Kw (grid: physicalCells by Pw(row, column), with merged cells); vb (the writer's language argument)
// skipped (given below instead): Uo = Pinia's defineStore, sk = marks the tool's preview stale
// The minified names change with every release. Names below are in release 833.bbf9f1cb (the same as in 826 and 832); the comments above use 684's names.
// New release: node rename.mjs <old bundle> <new bundle> <old names…> finds them (check any it marks "exact ×2" by hand).
const N = { kN: 'RN', iB: 'xz', VR: 'iR', Qb: 'Jb', eC: 'XT', nC: 'QT', tC: 'ZT', OC: 'gE', EC: 'hE', PC: 'bE', FC: 'xE', RC: 'wE', IC: 'SE', LC: 'CE',
  $R: 'gR', Kw: 'oD', Pw: '$E', vb: 'mb', Uo: 'ds', sk: 'IA' };
const roots = ['kN', 'iB', 'VR', 'Qb', 'eC', 'nC', 'tC', 'OC', 'EC', 'PC', 'FC', 'RC', 'IC', 'LC', '$R', 'Kw', 'Pw', 'vb'].map(k => N[k]);
const list = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sat-')), 'units.json');
const code = execFileSync('node', ['extract.mjs', bundle, ...roots, '-' + N.Uo, '-' + N.sk], { maxBuffer: 64 << 20, env: { ...process.env, OUT: '', UNITS: list } }).toString();
const units = JSON.parse(fs.readFileSync(list, 'utf8')); fs.rmSync(path.dirname(list), { recursive: true });
// v1.43.2: a fingerprint of each part we take, so the panel can see whether a newer release still has them all, letter for letter.
// Not seen: new code elsewhere that changes one of these parts while the tool runs.
function print(s) { let a = 0x9e3779b9, b = 0x5f356495; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ (a >>> 15)) >>> 0).toString(36) + '.' + ((b ^ (b >>> 13)) >>> 0).toString(36); }
function changedIn(text) {
  const left = new Map(PARTS.split(' ').map(p => { const [name, size, mark] = p.split(':'); return [name, { size: +size, mark }]; }));
  const word = /(?:(?:async )?function\*? ?|class )?([A-Za-z_$][\w$]*)/g;  // where a part can begin: “function name(”, “class name”, “name=”
  for (let m; left.size && (m = word.exec(text));) { const p = left.get(m[1]); if (p && (m[0] !== m[1] || text[word.lastIndex] === '=') && print(text.substr(m.index, p.size)) === p.mark) left.delete(m[1]); }
  return [...left.keys()];
}
const several = units.filter(u => u.names.length !== 1); if (several.length) { console.error('build: a part with several names; changedIn() has to learn it:', several.map(u => u.names)); process.exit(1); }
const PARTS = units.filter(u => u.text !== u.names[0]).map(u => `${u.names[0]}:${u.text.length}:${print(u.text)}`).join(' ');
{ const missed = changedIn(fs.readFileSync(bundle, 'utf8')); if (missed.length) { console.error('build: parts changedIn() does not find in their own release:', missed); process.exit(1); } }

const prelude = `/* Deck → MT: the Session Authoring Tool's own slide-code writer and widget-canvas store, from its frontend release ${release}
 * (session-authoring-tool-assets.nagwa.com). Built by tools/deck-to-mt/sat/build.sh — do not edit. Sets window.D2M_SAT. */
(function () {
'use strict';
// Pinia's defineStore, as far as the canvas store uses it: state, getters (this = the store), actions bound to the store
function ${N.Uo}(id, def) {
  return function useStore() {
    const s = def.state();
    for (const [k, g] of Object.entries(def.getters || {})) Object.defineProperty(s, k, { get() { return g.call(s, s); }, enumerable: false });
    for (const [k, a] of Object.entries(def.actions || {})) s[k] = a.bind(s);
    s.$id = id;
    return s;
  };
}
function ${N.sk}() {}  // the tool marks its own preview stale here; the window compiles itself
`;
const epilogue = `
const PARTS = ${JSON.stringify(PARTS)};
${print}
${changedIn}
window.D2M_SAT = { changedIn, release: ${JSON.stringify(release)}, slideTex: ${N.kN}, lang: ${N.vb}, newCanvas: () => ${N.iB}('d2m-canvas')(), defaultContent: ${N.VR}, newTable: ${N.Qb},
  order: { column: ${N.eC}, twoFull: ${N.nC}, twoSide: ${N.tC}, multiEdges: ${N.OC}, multiColumn: ${N.EC}, sectionOne: ${N.PC}, sectionSide: ${N.FC}, sectionColumn: ${N.RC}, sectionColumns: ${N.IC}, numbered: ${N.LC} },
  table: { find: ${N.$R}, grid: ${N.Kw}, key: ${N.Pw} } };
})();
`;
fs.writeFileSync(out, prelude + code + epilogue);
const s = fs.readFileSync(out, 'utf8');
const bad = [...s].filter(c => { const p = c.codePointAt(0); return (p >= 0xFDD0 && p <= 0xFDEF) || (p & 0xFFFE) === 0xFFFE; }).length;
if (bad) { console.error(`build: ${bad} Unicode non-character(s); Chrome would refuse the file.`); process.exit(1); }
if (/x-api-key|AIza[0-9A-Za-z_-]{20}/.test(s)) { console.error('build: something like an API key is in the output.'); process.exit(1); }
console.log(`${out} built (${s.length} bytes) from Session tool release ${release}`);
