// node extract.mjs <bundle.js> <rootName...>  → prints the module-scope declarations the roots need, in bundle order
import fs from 'fs'; import * as acorn from 'acorn'; import { analyze } from 'eslint-scope';
const [file, ...args] = process.argv.slice(2);
const roots = args.filter(a => !a.startsWith('-')), skip = new Set(args.filter(a => a.startsWith('-')).map(a => a.slice(1)));
const src = fs.readFileSync(file, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', ranges: true });
const sm = analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
const mod = sm.acquire(ast).childScopes[0] || sm.acquire(ast); // module scope
const top = mod.type === 'module' ? mod : sm.scopes.find(s => s.type === 'module');
// units: one per function/class decl, one per var declarator; other statements are "loose"
const units = [];
for (const st of ast.body) {
  if (st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') units.push({ st, node: st, names: [st.id.name], kind: null });
  else if (st.type === 'VariableDeclaration') for (const d of st.declarations) units.push({ st, node: d, names: collect(d.id), kind: st.kind });
  else units.push({ st, node: st, names: [], kind: 'loose' });
}
function collect(p) { if (p.type === 'Identifier') return [p.name]; if (p.type === 'ObjectPattern') return p.properties.flatMap(x => collect(x.value || x.argument)); if (p.type === 'ArrayPattern') return p.elements.filter(Boolean).flatMap(collect); if (p.type === 'RestElement') return collect(p.argument); if (p.type === 'AssignmentPattern') return collect(p.left); return []; }
const byName = new Map(); units.forEach(u => u.names.forEach(n => byName.set(n, u)));
const unitAt = pos => { let lo = 0, hi = units.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1, r = units[m].node.range; if (pos < r[0]) hi = m - 1; else if (pos >= r[1]) lo = m + 1; else return units[m]; } return null; };
// edges: unit → module-scope names referenced inside it; also writes from loose statements
for (const u of units) { u.deps = new Set(); u.writes = new Set(); }
for (const v of top.variables) for (const ref of v.references) { const u = unitAt(ref.identifier.range[0]); if (!u) continue; u.deps.add(v.name); if (ref.isWrite()) u.writes.add(v.name); }
const need = new Set(), q = [...roots];
while (q.length) { const n = q.pop(); const u = byName.get(n); if (!u || u.in || skip.has(n)) continue; u.in = true; for (const d of u.deps) if (!need.has(d)) { need.add(d); q.push(d); } need.add(n);
  // loose statements that write to something we need (e.g. registry setup) come too
  for (const l of units) if (l.kind === 'loose' && !l.in && [...l.writes].some(w => w === n)) { l.in = true; for (const d of l.deps) q.push(d); } }
const out = [];
for (const u of units) if (u.in) out.push(u.kind && u.kind !== 'loose' ? `${u.kind} ${src.slice(...u.node.range)};` : src.slice(...u.node.range));
const unresolved = [...new Set(top.through.map(r => r.identifier.name))];
process.env.OUT ? fs.writeFileSync(process.env.OUT, out.join('\n')) : process.stdout.write(out.join('\n'));
if (process.env.UNITS) fs.writeFileSync(process.env.UNITS, JSON.stringify(units.filter(u => u.in).map(u => ({ names: u.names, text: src.slice(...u.node.range) }))));
if (process.env.LIST) console.error('kept:', units.filter(u=>u.in).map(u=>u.names.join(',')||'(loose)').join(' '));
console.error(`units ${units.filter(u => u.in).length} / ${units.length}, chars ${out.join('\n').length}; loose ${units.filter(u=>u.in&&u.kind==='loose').length}`);
