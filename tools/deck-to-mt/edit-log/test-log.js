// Runs tools/deck-to-mt/edit-log/Code.gs against a mocked SpreadsheetApp.
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(process.argv[2], 'utf8');
function run(req, props = { SHEET_ID: 'sheet1' }, sheet = { rows: [] }) {
  const sh = {
    getLastRow: () => sheet.rows.length,
    appendRow: r => sheet.rows.push(r), setFrozenRows() {},
    getRange: (row, col, n, m) => ({ setValues: v => { if (row !== sheet.rows.length + 1 || v.length !== n || v.some(x => x.length !== m)) throw new Error('bad range'); sheet.rows.push(...v); } }),
  };
  const ctx = {
    SpreadsheetApp: { openById: id => { if (id !== 'sheet1') throw new Error('no sheet'); return { getSheetByName: () => sheet.made ? sh : null, insertSheet: () => { sheet.made = true; return sh; } }; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => 'person@example.org' }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } }, HtmlService: {},
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  return { out: JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(req) } }).s), sheet };
}
let fail = 0; const check = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + JSON.stringify(extra))); if (!cond) fail++; };
const row = ['v1.19', '125180624168', '182141835396', 'Reader', '2', 'Connect Plus', 'cards', 'moved', 'picture fig1', '19.5,17.1', '26.8,17.1'];
let r = run({ action: 'log-edits', rows: [row, row] });
check('rows added under a header', r.out.ok && r.out.added === 2 && r.sheet.rows.length === 3 && r.sheet.rows[0][0] === 'Time' && r.sheet.rows[1].length === 13, r);
check('user comes from the sign-in, not the request', r.sheet.rows[1][1] === 'person@example.org');
check('the second call adds below, no second header', (() => { const s = r.sheet; s.made = true; const r2 = run({ action: 'log-edits', rows: [row] }, undefined, s); return r2.sheet.rows.length === 4 && r2.sheet.rows[3][2] === 'v1.19'; })());
r = run({ action: 'log-edits', rows: [['=HYPERLINK("x")', '+1', '-2', '@a', 'ok', '', '', '', '', '', '']] });
check('formula-like text is stored as text', r.sheet.rows[1].slice(2, 7).join('|') === "'=HYPERLINK(\"x\")|'+1|'-2|'@a|ok", r.sheet.rows[1]);
check('other actions refused', !!run({ action: 'replace-question-ids', rows: [row] }).out.error);
check('a row of the wrong shape refused, nothing written', (() => { const x = run({ action: 'log-edits', rows: [row, row.slice(1)] }); return !!x.out.error && x.sheet.rows.length === 0; })());
check('a too-long text refused', !!run({ action: 'log-edits', rows: [[...row.slice(0, 10), 'x'.repeat(2001)]] }).out.error);
check('more than 100 rows refused', !!run({ action: 'log-edits', rows: Array(101).fill(row) }).out.error);
check('no sheet set → a clear error', /SHEET_ID/.test(run({ action: 'log-edits', rows: [row] }, {}).out.error || ''));
process.exit(fail ? 1 : 0);
