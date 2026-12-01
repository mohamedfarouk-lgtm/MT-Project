// JS validator WITH API steps, api object reading the same mock fixture
const fs = require('fs'), path = require('path');
const MT = require(process.argv[2]);
const fx = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const api = {
  async fetchQuestion(b) { const e = fx.questions[b]; return e ? { status: e.status, payload: e.payload ?? null } : { status: 'notfound' }; },
  async fetchSection(id) { return fx.sections[id] ?? null; },
  async fetchMetasession(id) { return /^\d{12}$/.test(id) ? (fx.metas[id] ?? null) : null; },
};
(async () => {
  const out = {};
  for (const f of process.argv.slice(4)) {
    const r = await MT.validateMtZip(fs.readFileSync(f), { sessionId: path.basename(f).split('_')[0], api });
    out[path.basename(f)] = { status: r.status, expected_pages: r.expected_pages, actual_pages: r.actual_pages, steps: r.steps, errors: r.errors };
  }
  process.stdout.write(JSON.stringify(out, null, 1));
})();
