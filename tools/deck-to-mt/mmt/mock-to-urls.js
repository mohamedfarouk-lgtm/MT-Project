// node mock-to-urls.js fixture.json > urls.json — turns the mtvalidate-tests mock API data into the URL answers test-bundle.mjs serves
const fx = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
const out = {};
for (const [b, e] of Object.entries(fx.questions))
  out[`https://qms-api.nagwa.com/v1/questions/${b}`] = e.status === 'ok' ? { body: e.payload } : { status: e.status === 'notfound' ? 404 : 500 };
for (const [s, d] of Object.entries(fx.sections)) out[`https://qms-api.nagwa.com/v1/sections/${s}`] = { body: d };
for (const [m, d] of Object.entries(fx.metas)) out[`https://admin.classes.nagwa.com/api/v1/metasessions/${m}/`] = { body: { success: true, data: d } };
out['https://'] = { status: 404 };  // anything else: not found (like the mock's missing entries)
console.log(JSON.stringify(out));
