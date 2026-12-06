// node rename.mjs <old-bundle.js> <new-bundle.js> name...  → for each module-level name in the old bundle, the name of the
// declaration in the new bundle that matches it best (same code with local names ignored). Used when a new release renames.
import fs from 'fs'; import * as acorn from 'acorn';
const [oldFile, newFile, ...names] = process.argv.slice(2);
function units(file) {
  const src = fs.readFileSync(file, 'utf8');
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
  const out = new Map();
  for (const st of ast.body) {
    if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id) out.set(st.id.name, src.slice(...st.range));
    else if (st.type === 'VariableDeclaration') for (const d of st.declarations) if (d.id.type === 'Identifier') out.set(d.id.name, src.slice(...d.range));
  }
  return out;
}
// shape: identifiers → "_", so only keywords, punctuation, literals and property names after "." are compared
const shape = s => s.replace(/\.\s*([A-Za-z_$][\w$]*)/g, '.#$1').replace(/(^|[^.#\w$])([A-Za-z_$][\w$]*)/g, (m, p, id) =>
  /^(function|return|let|const|var|new|if|else|for|of|in|while|do|switch|case|break|continue|typeof|instanceof|null|true|false|this|class|extends|try|catch|finally|throw|void|delete|async|await|yield|default)$/.test(id) ? m : p + '_');
const grams = s => { const g = new Map(); for (let i = 0; i + 8 <= s.length; i += 2) { const k = s.slice(i, i + 8); g.set(k, (g.get(k) || 0) + 1); } return g; };
const sim = (a, b) => { let inter = 0, tot = 0; for (const [k, v] of a) { inter += Math.min(v, b.get(k) || 0); tot += v; } for (const [, v] of b) tot += v; return (2 * inter) / (tot || 1); };
const A = units(oldFile), B = units(newFile);
const bShapes = [...B].map(([n, s]) => { const sh = shape(s); return { n, sh, g: grams(sh), len: sh.length }; });
for (const name of names) {
  const s = A.get(name); if (!s) { console.log(`${name}\t?\tnot in the old bundle`); continue; }
  const sh = shape(s), g = grams(sh);
  const exact = bShapes.filter(b => b.sh === sh);
  if (exact.length === 1) { console.log(`${name}\t${exact[0].n}\texact`); continue; }
  const pool = exact.length ? exact : bShapes.filter(b => b.len > sh.length * 0.6 && b.len < sh.length * 1.6);
  const ranked = pool.map(b => ({ n: b.n, s: sim(g, b.g) })).sort((x, y) => y.s - x.s).slice(0, 3);
  console.log(`${name}\t${ranked[0]?.n}\t${exact.length ? `exact ×${exact.length}: ` : ''}${ranked.map(r => `${r.n} ${r.s.toFixed(3)}`).join(', ')}`);
}
