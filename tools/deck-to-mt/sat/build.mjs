// node build.mjs <bundle.js> <release> <out.js> — see build.sh
import fs from 'fs'; import { execFileSync } from 'child_process';
const [bundle, release, out] = process.argv.slice(2);
// roots: kN = slide code writer, iB = canvas store factory, VR = a new block's default content, Qb = a new table (rows, cols);
// the tool's block order per layout: eC (one column), nC / tC (two columns: full-width blocks / one side), OC / EC (multi-columns:
// blocks above and below the columns / one column), PC / FC / RC (custom: a one-column section / a two-column side / a numbered
// column), IC (a section kind's column count), LC (a section kind with numbered columns); its table grid: $R (the table in
// a widget's HTML), Kw (grid: physicalCells by Pw(row, column), with merged cells); vb (the writer's language argument)
// skipped (given below instead): Uo = Pinia's defineStore, sk = marks the tool's preview stale
const code = execFileSync('node', ['extract.mjs', bundle, 'kN', 'iB', 'VR', 'Qb', 'eC', 'nC', 'tC', 'OC', 'EC', 'PC', 'FC', 'RC', 'IC', 'LC', '$R', 'Kw', 'Pw', 'vb', '-Uo', '-sk'], { maxBuffer: 64 << 20, env: { ...process.env, OUT: '' } }).toString();
const prelude = `/* Deck → MT: the Session Authoring Tool's own slide-code writer and widget-canvas store, from its frontend release ${release}
 * (session-authoring-tool-assets.nagwa.com). Built by tools/deck-to-mt/sat/build.sh — do not edit. Sets window.D2M_SAT. */
(function () {
'use strict';
// Pinia's defineStore, as far as the canvas store uses it: state, getters (this = the store), actions bound to the store
function Uo(id, def) {
  return function useStore() {
    const s = def.state();
    for (const [k, g] of Object.entries(def.getters || {})) Object.defineProperty(s, k, { get() { return g.call(s, s); }, enumerable: false });
    for (const [k, a] of Object.entries(def.actions || {})) s[k] = a.bind(s);
    s.$id = id;
    return s;
  };
}
function sk() {}  // the tool marks its own preview stale here; the window compiles itself
`;
const epilogue = `
window.D2M_SAT = { release: ${JSON.stringify(release)}, slideTex: kN, lang: vb, newCanvas: () => iB('d2m-canvas')(), defaultContent: VR, newTable: Qb,
  order: { column: eC, twoFull: nC, twoSide: tC, multiEdges: OC, multiColumn: EC, sectionOne: PC, sectionSide: FC, sectionColumn: RC, sectionColumns: IC, numbered: LC },
  table: { find: $R, grid: Kw, key: Pw } };
})();
`;
fs.writeFileSync(out, prelude + code + epilogue);
const s = fs.readFileSync(out, 'utf8');
const bad = [...s].filter(c => { const p = c.codePointAt(0); return (p >= 0xFDD0 && p <= 0xFDEF) || (p & 0xFFFE) === 0xFFFE; }).length;
if (bad) { console.error(`build: ${bad} Unicode non-character(s); Chrome would refuse the file.`); process.exit(1); }
if (/x-api-key|AIza[0-9A-Za-z_-]{20}/.test(s)) { console.error('build: something like an API key is in the output.'); process.exit(1); }
console.log(`${out} built (${s.length} bytes) from Session tool release ${release}`);
