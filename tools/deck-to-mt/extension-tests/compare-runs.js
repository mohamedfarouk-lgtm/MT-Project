// node compare-runs.js old.json new.json — compares two test-run.js results: the calls to the tools and the checkpoints.
// Calls made only by the MMT validations (session details / questions read for the checks) are listed separately.
const fs = require('fs');
const [a, b] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const diff = (x, y) => { const out = []; const n = Math.max(x.length, y.length); for (let i = 0; i < n; i++) if (x[i] !== y[i]) out.push(`#${i}\n  old: ${x[i]}\n  new: ${y[i]}`); return out; };
// what changes the session or QMS (POSTs) must be identical, in the same order; reads may differ (the MMT checks read more)
const writes = r => r.calls.filter(c => /^POST /.test(c));
const reads = r => r.calls.filter(c => !/^POST /.test(c));
const dw = diff(writes(a), writes(b)), dc = diff(a.checkpoints, b.checkpoints);
console.log(`changes to the session/QMS (POST): old ${writes(a).length}, new ${writes(b).length} → ${dw.length ? 'DIFFERENT' : 'identical'}`);
dw.slice(0, 20).forEach(x => console.log(x));
console.log(`checkpoints: old ${a.checkpoints.length}, new ${b.checkpoints.length} → ${dc.length ? 'DIFFERENT' : 'identical'}`);
dc.forEach(x => console.log(x));
const cnt = r => reads(r).reduce((m, c) => (m[c.replace(/\d{12}/g, 'ID').replace(/\?.*/, '')] = (m[c.replace(/\d{12}/g, 'ID').replace(/\?.*/, '')] || 0) + 1, m), {});
const ca = cnt(a), cb = cnt(b);
const keys = [...new Set([...Object.keys(ca), ...Object.keys(cb)])].filter(k => ca[k] !== cb[k]);
console.log(`reads that differ in number: ${keys.length ? '' : 'none'}`); keys.forEach(k => console.log(`  ${k}: old ${ca[k] || 0}, new ${cb[k] || 0}`));
console.log(`ended: old ${a.failed ? 'stopped at ' + a.failed : 'finished'}, new ${b.failed ? 'stopped at ' + b.failed : 'finished'}`);
process.exit(dw.length || dc.length || (!!a.failed !== !!b.failed) ? 1 : 0);
