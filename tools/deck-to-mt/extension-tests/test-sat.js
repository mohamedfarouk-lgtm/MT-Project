// node test-sat.js ../extension/sat-editor.js — the Session tool's own writer and canvas store (v1.21), run in jsdom:
// the code it writes for each layout, and its block / table operations as the editing window uses them.
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only' });
const w = dom.window;
if (!w.crypto.randomUUID) w.crypto.randomUUID = () => require('crypto').randomUUID();
w.eval(fs.readFileSync(process.argv[2] || path.join(__dirname, '../extension/sat-editor.js'), 'utf8'));
const SAT = w.D2M_SAT;
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++; };
let n = 0;
const W = (type, content, extra = {}) => ({ id: 'w' + (++n), type, position: { x: 0, y: n * 10, width: 100, height: 10 }, angle: 0, zIndex: n, locked: false, visible: true, style: {}, content, ...extra });
const meta = { language: 'en', grade: '2', newMetasessionId: '125180624168', country: 'eg', subject: 'English', term: '1', sessionTitle: 'Test' };
const tableHtml = '<table><colgroup><col style="width: 50%"><col style="width: 50%"></colgroup><tbody><tr><td><strong>A</strong></td><td>B</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>';
const column = () => ({ version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'column', widgets: [
  W('text', { kind: 'text', html: '<p><strong>Look</strong> and say.</p>' }), W('table', { kind: 'table', html: tableHtml })] });
const body = tex => { const m = /\\slidestandalone\{[^}]*\}\{\n\n([\s\S]*)\n\n {4}\}/.exec(tex); return m ? m[1] : null; };

ok(SAT && typeof SAT.slideTex === 'function' && /^\d+\.[0-9a-f]+$/.test(SAT.release), `loaded (release ${SAT && SAT.release})`);
// 1. the writer: header and body as the tool writes them
const t1 = SAT.slideTex(column(), 'Heading', 'instructional', meta, 'en').tex;
ok(/nagwagrade = low/.test(t1) && /\\grade\{02\}/.test(t1) && /\\slidestandalone\{Heading\}/.test(t1), 'header: grade 2 → low, \\grade{02}, heading');
ok(/\\textbf\{Look\} and say\./.test(t1) && /\\begin\{tabular\}/.test(t1) && /c & d \\\\/.test(t1), 'body: text then table');
// a math arrow stays one: until release 832 the tool turned it into a chemistry arrow (->), v1.43.1
{ const c = column(); c.widgets = [W('math', { kind: 'math', latex: 'A \\rightarrow B', display: 'inline' })]; const t = body(SAT.slideTex(c, 'H', 'instructional', meta, 'en').tex); ok(/A\s*\\rightarrow\s*B/.test(t), `a math arrow stays: ${t}`); }
// order is the layer order (zIndex), not the height on the slide
const c2 = column(); c2.widgets[0].zIndex = 9;
ok(body(SAT.slideTex(c2, 'H', 'instructional', meta, 'en').tex).indexOf('tabular') < body(SAT.slideTex(c2, 'H', 'instructional', meta, 'en').tex).indexOf('Look'), 'one column: blocks written in zIndex order');
// two columns
const two = { version: 1, canvasAspect: '16:9', exportMode: 'flow', layoutKind: 'two-columns', widgets: [
  W('text', { kind: 'text', html: '<p>Left side</p>' }, { layout: { column: 'left' } }), W('text', { kind: 'text', html: '<p>Right side</p>' }, { layout: { column: 'right' } })] };
const t2 = SAT.slideTex(two, 'H', 'instructional', meta, 'en').tex;
ok(/minipage/.test(t2) && t2.indexOf('Left side') < t2.indexOf('Right side'), 'two columns: written side by side (minipage)');

// 2. the store: the window's operations are the tool's own actions
const st = SAT.newCanvas();
st.hydrateFromJson(JSON.stringify(column()));
ok(st.widgets.length === 2 && st.layoutKind === 'column', 'store: slide loaded');
const tbl = st.widgets.find(x => x.type === 'table');
st.setSelectedTableCell({ widgetId: tbl.id, row: 1, col: 0 });
const r1 = st.insertTableRow(false);
const rows = h => (h.match(/<tr\b/g) || []).length;
ok(r1 && r1.ok !== false && rows(st.widgets.find(x => x.id === tbl.id).content.html) === 3, 'table: row added (3 rows)');
st.setSelectedTableCell({ widgetId: tbl.id, row: 0, col: 1 });
st.insertTableColumn(false);
const cols = h => { const tr = /<tr\b[\s\S]*?<\/tr>/.exec(h); return tr ? (tr[0].match(/<t[dh]\b/g) || []).length : 0; };
ok(cols(st.widgets.find(x => x.id === tbl.id).content.html) === 3, 'table: column added (3 columns)');
st.setSelectedTableCell({ widgetId: tbl.id, row: 2, col: 0 });
st.deleteTableRow();
ok(rows(st.widgets.find(x => x.id === tbl.id).content.html) === 2, 'table: row deleted');
st.undo(); ok(rows(st.widgets.find(x => x.id === tbl.id).content.html) === 3, 'undo: row back');
// insert a text block at the top, then move the table up
st.insertColumnWidgetAtIndex(0, 'text', { kind: 'text', html: '<p>New first line</p>' }); const nid = st.selectedWidgetIds[0];
const order = () => [...st.widgets].sort((a, b) => a.zIndex - b.zIndex).map(x => x.type === 'table' ? 'table' : (x.content.html.match(/>([^<]+)</) || [])[1]);
ok(order()[0] === 'New first line', `insert at top: ${order().join(' | ')}`);
st.moveStructuredWidgetUp(tbl.id);
ok(order()[1] === 'table', `table moved up: ${order().join(' | ')}`);
const t3 = SAT.slideTex(JSON.parse(st.serializeCanvas()), 'H', 'instructional', meta, 'en').tex;
ok(t3.indexOf('New first line') < t3.indexOf('tabular') && t3.indexOf('tabular') < t3.indexOf('Look'), 'code follows the new order');
// a new table block (the tool's default) and delete
st.insertColumnWidgetAtIndex(99, 'table', SAT.newTable(2, 3)); const tid = st.selectedWidgetIds[0];
ok(cols(st.widgets.find(x => x.id === tid).content.html) === 3 && rows(st.widgets.find(x => x.id === tid).content.html) === 2, 'new table 2 × 3');
st.removeWidget(nid);
ok(nid && !st.widgets.some(x => x.id === nid) && st.widgets.length === 3, 'block deleted');
// merge two cells
st.setTableCellSelection({ widgetId: tbl.id, anchor: { row: 0, column: 0 }, focus: { row: 0, column: 1 }, mode: 'cell' });
const mg = st.mergeSelectedTableCells();
ok(mg && mg.ok && /colspan="2"/.test(st.widgets.find(x => x.id === tbl.id).content.html), 'cells merged (colspan 2)');
const t4 = SAT.slideTex(JSON.parse(st.serializeCanvas()), 'H', 'instructional', meta, 'en').tex;
ok(/\\multicolumn\{2\}/.test(t4), 'merged cells written as \\multicolumn');

// 3. is a newer release's code the same where we use it? (v1.43.2) Our own file holds every part as the tool wrote it, so it stands in for the tool's file
{ const file = fs.readFileSync(process.argv[2] || path.join(__dirname, '../extension/sat-editor.js'), 'utf8'), diff = t => SAT.changedIn(t);
  ok(diff(file).length === 0, `the same code: nothing changed (${diff(file).slice(0, 5)})`);
  ok(diff(file.replace(/release: "[^"]+"/, 'release: "999.abc"') + '\nvar zzNew=1;function RNx(){return 2}').length === 0, 'other code changed or added: nothing changed for us');
  const a = diff(file.replace('name:`pmatrix to MatrixNotation`', 'name:`pmatrix to MatrixNotatiom`')); ok(a.length === 1 && a[0] === 'xge', `one letter changed in a list we use → that part (${a})`);
  const fn = /\nfunction (\w+)\([\w,]*\)\{/g; let m, n = 0, all = 0; while ((m = fn.exec(file)) && all < 40) { if (m[1].length > 3) continue; all++; if (diff(file.slice(0, m.index + m[0].length) + ';' + file.slice(m.index + m[0].length)).join() === m[1]) n++; } ok(all > 20 && n === all, `a change in any of ${all} functions is seen (${n})`);
  ok(diff(file.replace(/\bxge\b/g, 'xgf')).length > 0, 'a part renamed → changed (our copy has to be rebuilt)');
  ok(diff('').length > 500 && diff('<!doctype html>').length > 500, 'a file that is not the tool\'s → everything changed');
  const t0 = Date.now(); diff(file + 'a=1;'.repeat(700000)); ok(Date.now() - t0 < 3000, `a file as large as the tool's: ${Date.now() - t0} ms`); }

console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
