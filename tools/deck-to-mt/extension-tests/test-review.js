// node test-review.js ../extension/engine.js — the editing window's code writers (v1.19): absoluteTex after a move or an
// edit, inline bold / italic, flowTex for one-column slides, and withBody (the stored header is kept).
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const src = fs.readFileSync(process.argv[2], 'utf8');
const line = head => { const a = src.indexOf(head); if (a < 0) throw new Error('not found: ' + head); return src.slice(a, src.indexOf('\n', a)); };
const grab = (head, end) => { const a = src.indexOf(head); if (a < 0) throw new Error('not found: ' + head); return src.slice(a, src.indexOf(end, a) + end.length); };
const sec3a = src.slice(src.indexOf('  /* ---------- 3a.'), src.indexOf('  /* ---------- 3b.'));
const code = [line('  const texEsc = '), sec3a, grab('  function withBody(tex, body) {', '\n  }\n'), line('  const storedTables = '), grab('  function flowTex(widgets, storedTex) {', '\n  }\n'),
  line('  const LOW_BLUE = '), grab('  function boldToBlue(html) {', '\n  }\n'),
  grab('  function widgetText(w) {', '\n  }\n'), grab('  function widgetLabel(w) {', '\n  }\n'), grab('  function editChanges(before, after) {', '\n  }\n')].join('\n');
const m = new Function('DOMParser', 'uuid', code + '\nreturn { absoluteTex, inlineTex, frameHtml, withBody, flowTex, boldToBlue, editChanges };')(new JSDOM('').window.DOMParser, () => 'id');

let fail = 0; const ok = (n, c, got) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : `  (got ${JSON.stringify(got)})`)); if (!c) fail++; };
const W = (type, html, p) => ({ id: 'w', type, position: p, zIndex: 1, visible: true, content: type === 'image' ? html : { kind: 'text', html } });
const card = W('text', m.frameHtml({ fill: 'FFFFFF', line: '595959', lineW: 0.75, arc: 2, round: true }), { x: 10, y: 20, width: 20, height: 40 });
const label = W('text', '<p style="text-align: center" data-d2m-nowrap="1" data-d2m-anchor="b" data-d2m-ins="0.6,0.3,0.6,0.3">the C_t</p>', { x: 10, y: 50, width: 20, height: 10 });
const pic = W('image', { kind: 'image', src: 'data/x/182141835396_fig1.png', metadata: {} }, { x: 12, y: 22, width: 16, height: 25 });
let t = m.absoluteTex([card, pic, label]);
ok('one \\put per widget', (t.match(/\\put\(/g) || []).length === 3, t);
ok('a move changes the \\put: x 10 → 30', /\\put\(10,/.test(t) && /\\put\(30,/.test(m.absoluteTex([{ ...card, position: { ...card.position, x: 30 } }])));
ok('y is measured from the top of the 56.25 picture', /\\put\(10,45\b/.test(t), t.match(/\\put\([^)]*\)/g));
ok('card colours kept', /\\definecolor\{dtm\d\}\{HTML\}\{595959\}/.test(t) && /colframe=dtm/.test(t), t);
ok('one-line label stays one line, centred', t.includes('\\makebox[\\linewidth][c]{the C\\_t}'), t);
ok('picture by its file name', t.includes('{182141835396_fig1.png}'));
const doc = h => new JSDOM(`<body>${h}</body>`).window.document.body;
const bi = m.inlineTex(doc('<p><strong><i>Hi</i></strong> and <b>x</b> <em>y</em></p>').firstChild);
ok('bold and italic from the editor', bi === '\\textbf{\\textit{Hi}} and \\textbf{x} \\textit{y}', bi);
const sp = m.inlineTex(doc('<p>50% &amp; $5_a</p>').firstChild);
ok('special characters escaped', sp === '50\\% \\& \\$5\\_a', sp);
const edited = { ...label, content: { kind: 'text', html: '<p style="text-align: left" data-d2m-anchor="t" data-d2m-ins="0.6,0.3,0.6,0.3">New <strong>bold</strong> text</p>' } };
t = m.absoluteTex([edited]);
ok('an edited text box: left, top, wraps, bold', /\\parbox\[c\]\[[\d.]+\\unitlength\]\[t\]/.test(t) && t.includes('New \\textbf{bold} text') && !t.includes('\\makebox[\\linewidth]'), t);
// one-column slides
const f = m.flowTex([W('text', '<p>Second <em>one</em></p>', { x: 0, y: 50, width: 100, height: 10 }), W('text', '<p>First</p><ul><li>a</li><li>b</li></ul>', { x: 0, y: 5, width: 100, height: 10 }),
  W('image', { kind: 'image', src: 'p/1_fig1.png', metadata: { widthValue: 40 } }, { x: 0, y: 30, width: 40, height: 20 })]);
ok('flowTex: top to bottom', f.indexOf('First') < f.indexOf('fig1') && f.indexOf('fig1') < f.indexOf('Second'), f);
ok('flowTex: list and italic', f.includes('\\begin{itemize}') && f.includes('\\item[\\bullet] a') && f.includes('Second \\textit{one}'), f);
ok('flowTex: picture width kept', f.includes('\\includegraphics[width=0.400\\linewidth]{1_fig1.png}'), f);
ok('flowTex: a list sits right under the line before it (as the Session tool writes it)', f.startsWith('First\n\\begin{itemize}'), f);
const tbl = '\\vspace*{10pt}\n\n\\par\\vskip0pt\n{\\renewcommand{\\arraystretch}{1.2}\n\\begin{tabular}{|c|}\n\\hline\nTOOL STYLE \\\\\n\\hline\n\\end{tabular}}';
const ft = m.flowTex([W('table', '<table><tr><td>x</td></tr></table>', { x: 0, y: 40, width: 100, height: 20 }), W('text', '<p>Above</p>', { x: 0, y: 5, width: 100, height: 10 })], `\\slidestandalone{T}{\n\nAbove\n\n${tbl}\n\n    }`);
ok('flowTex: a table keeps its stored code (not edited in the window)', ft === `Above\n\n${tbl}`, ft);
// withBody keeps the header the Session tool wrote
const stored = '\\documentclass[Session_Slide, nagwagrade = low]{nagwa}\n\n\\begin{document}\n    \\grade{02}\n    \\slidestandalone{Reader: "The {Gingerbread} Man"}{\n\nOLD\n\n    }\n\\end{document}';
const nb = m.withBody(stored, 'NEW');
ok('withBody: body replaced, header and title kept', !!nb && nb.includes('NEW') && !nb.includes('OLD') && nb.startsWith('\\documentclass[Session_Slide, nagwagrade = low]') && nb.includes('\\slidestandalone{Reader: "The {Gingerbread} Man"}{') && /\n    \}\n\\end\{document\}$/.test(nb), nb);
ok('withBody: unknown shape → null (nothing saved)', m.withBody('\\begin{document}x\\end{document}', 'NEW') === null);
// v1.19: the Session tool's text rules — colours from its palette by name, others as HTML; the order it writes them in
const it = h => m.inlineTex(doc(h).firstChild);
ok('palette colour → \\textcolor{Blue} (as the Session tool writes it)', it('<p><span style="color: rgb(85, 164, 224)">label</span> rest</p>') === '\\textcolor{Blue}{label} rest', it('<p><span style="color: rgb(85, 164, 224)">label</span> rest</p>'));
ok('other colour → \\textcolor[HTML]', it('<p><span style="color:#1155cc">x</span></p>') === '\\textcolor[HTML]{1155CC}{x}', it('<p><span style="color:#1155cc">x</span></p>'));
ok('black is plain', it('<p><span style="color:#000">x</span></p>') === 'x');
ok('bold inside, colour outside', it('<p><span style="font-weight: bold; color: #E14B3B">x</span></p>') === '\\textcolor{Red}{\\textbf{x}}', it('<p><span style="font-weight: bold; color: #E14B3B">x</span></p>'));
ok('underline from a style', it('<p><span style="text-decoration: underline">x</span></p>') === '\\underline{x}');
// grades 1–3: bold becomes the tool's Blue
const bb = m.boldToBlue('<p><strong>The characters</strong> — Grandma, and <b>x</b></p><p><span style="font-weight: 700">y</span></p>');
ok('grades 1–3: every bold part becomes Blue', bb.n === 3 && !/<strong|<b>|font-weight/.test(bb.html), bb);
ok('… and is written \\textcolor{Blue}, not \\textbf', it(bb.html.split('</p>')[0] + '</p>') === '\\textcolor{Blue}{The characters} — Grandma, and \\textcolor{Blue}{x}', it(bb.html.split('</p>')[0] + '</p>'));
ok('cards are not touched', m.boldToBlue(card.content.html).n === 0);
// layers: drawn in zIndex order, the list (picture numbers) unchanged
const top = { ...pic, zIndex: 9 }, under = { ...card, zIndex: 1 };
const lt = m.absoluteTex([top, under]);
ok('a higher layer is drawn later (on top)', lt.indexOf('tcolorbox') < lt.indexOf('fig1.png'), lt);
// step 3: the edit log — one row per change, readable before / after
const ids = (w, id) => ({ ...JSON.parse(JSON.stringify(w)), id });
const b4 = [ids(card, 'c1'), ids(pic, 'p1'), ids(label, 't1')];
const af = JSON.parse(JSON.stringify(b4));
af[1].position.x = 30;                                    // picture moved
af[0].position.width = 25; af[0].zIndex = 5;              // card resized, layer
af[2].content.html = af[2].content.html.replace('the C_t', 'the <span style="color: rgb(85, 164, 224)">C_t</span>'); // format only
af.push({ ...ids(label, 'new'), content: { kind: 'text', html: '<p>Hello</p>' } });   // added
const ch = m.editChanges(b4, af.filter(w => w.id !== 'p1').concat([af[1]]));
const kinds = ch.map(c => c[0]).sort().join(',');
ok('edit log: moved, resized, layer, format, added', kinds === 'added,format,layer,moved,resized', ch);
const mv = ch.find(c => c[0] === 'moved');
ok('edit log: a picture is named by its file, positions before / after', mv[1] === 'picture fig1.png' && mv[2] === 'x 12, y 22' && mv[3] === 'x 30, y 22', mv);
const fm = ch.find(c => c[0] === 'format');
ok('edit log: a colour change is "format", shown as code', fm[1] === 'text “the C_t”' && fm[3].includes('\\textcolor{Blue}{C\\_t}'), fm);
const tx = m.editChanges([ids(label, 't')], [{ ...ids(label, 't'), content: { kind: 'text', html: '<p>the Cat</p>' } }]);
ok('edit log: new words are "text"', tx.length === 1 && tx[0][0] === 'text' && tx[0][3] === 'the Cat', tx);
ok('edit log: deleted', m.editChanges([ids(card, 'c')], [])[0][0] === 'deleted' && m.editChanges([ids(card, 'c')], [])[0][1] === 'card');
ok('edit log: nothing changed → no rows', m.editChanges(b4, JSON.parse(JSON.stringify(b4))).length === 0);
process.exit(fail ? 1 : 0);
