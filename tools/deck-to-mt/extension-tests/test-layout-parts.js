// node test-layout-parts.js ../extension — v1.39.0 (Mohamed): a layout slide's saved code read into texts and pictures, and written
// back with only the edited parts changed. The 26 real slides of G3 T2 English S06 / S07 (fixtures/layout-bodies.json) and every
// layout as engine.js's own templateBody writes it. No network.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const extDir = process.argv[2] || path.join(__dirname, '../extension');
let fails = 0;
const ok = (c, m, got) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || got === undefined ? '' : `  (got ${JSON.stringify(got)})`}`); if (!c) fails++; };
const w = new JSDOM('<!DOCTYPE html><body></body>', { runScripts: 'outside-only' }).window;
w.eval(fs.readFileSync(path.join(extDir, 'layout-parts.js'), 'utf8'));
const L = w.D2M_LAYOUT;
// inlineTex and its palette live in engine.js, which hands them over
const eng = fs.readFileSync(path.join(extDir, 'engine.js'), 'utf8');
const TEXESC = `const texEsc = ${/const texEsc = (.*);\n/.exec(eng)[1]};`;
L.use(vm.runInNewContext(`${TEXESC}\n${eng.slice(eng.indexOf('  const TEX_PALETTE = '), eng.indexOf("  // a table widget's HTML"))}\n({ inlineTex, TEX_PALETTE })`));
const BODIES = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/layout-bodies.json'), 'utf8')), body = n => BODIES.find(s => s.name === n).body;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- the real slides ---------- */
for (const s of BODIES) {
  const p = L.parse(s.body);
  ok(p.ok && p.regions.length > 0 && !p.regions.some(r => r.locked), `${s.name}: opens, nothing locked`, p.why || (p.regions || []).map(r => r.locked));
  ok(p.ok && L.write(p, {}) === s.body, `${s.name}: written back the same`);
}
const egg = L.parse(body('egg-bread'));
ok(egg.regions.length === 4 && egg.pics.length === 2, 'word cards: 4 texts, 2 pictures');
ok(egg.pics[0].height === 240 && egg.pics[0].width.k === 0.85 && egg.pics[0].width.unit === '\\linewidth', 'picture box read');
ok(egg.pics[0].file.endsWith('_fig2.png'), 'pictures in code order, not number order');
ok(egg.regions.every(r => r.kind === 'line' && r.centred), 'a word above and a sentence below a picture are centred lines');
ok(egg.tree.filter(n => n.type === 'row').length === 3 && egg.tree[0].cols.length === 2 && egg.tree[0].cols[0].frac === 0.48, 'three rows of two columns');
const talk = L.parse(body('talk-about')), tr = talk.regions[0];
ok(talk.regions.length === 1 && tr.kind === 'flow' && !tr.centred && same(tr.paras.map(p => [p.type, p.num, p.gap]), [['p', null, 0], ['ol', 1, 1], ['ol', 2, 0]].map(([a, b, c]) => [a, b === null ? undefined : b, c])), 'a text and its numbered list are one block; the empty line is kept as a gap', tr.paras.map(p => [p.type, p.num, p.gap]));
const wr = L.parse(body('writing'));
ok(wr.tree.some(n => n.type === 'box' && n.style === 'answer') && wr.regions.length === 3 && wr.regions[0].centred, 'model answer: subtitle, task, and the text in the shaded box');

/* ---------- every layout, as the build writes it ---------- */
const a = eng.indexOf('  const LAYOUT_TEMPLATES = '), b = eng.indexOf("  // the slide built from its layout's template, or null");
const { templateBody, LAYOUT_TEMPLATES } = vm.runInNewContext(`${TEXESC} const geoOf = b => b.geo, ABS_EMU_W = 1200;\n${eng.slice(a, b)}\n({ templateBody, LAYOUT_TEMPLATES })`);
const P = (tex, x = {}) => ({ text: tex.replace(/\\[a-z]+|[{}]/gi, ''), tex, bullet: null, ...x });
const geo = (x, y, w, h) => ({ x, y, w, h });
const txt = (g, ...ps) => ({ type: 'text', geo: g, ps: ps.map(p => typeof p === 'string' ? P(p) : p) });
const pic = (g, id) => ({ type: 'image', geo: g, pic: { w: g.w, h: g.h }, id });
const tab = (g, n) => ({ type: 'table', geo: g, t: { ws: Array(n).fill(1), rows: [Array.from({ length: n }, (_, i) => [P('Head ' + i)]), Array.from({ length: n }, (_, i) => i ? [P('5\\% \\& more'), P('line 2')] : [])] } });
const LIST = [P('Intro \\textcolor{Red}{\\textbf{red}} text'), P('one', { bullet: 'ul' }), P('two', { bullet: 'ul' }), P('after the space', { gap: 2 }), P('first', { bullet: 'ol', num: 1 }), P('second', { bullet: 'ol', num: 2, gap: 1 }), P('a \\newline b')];
const cards = n => Array.from({ length: n }, (_, i) => { const x = (i % 3) * 400, y = 100 + Math.floor(i / 3) * 400; return [txt(geo(x, y, 300, 40), 'Word ' + i), pic(geo(x, y + 50, 300, 200), i), txt(geo(x, y + 260, 300, 40), 'It is word ' + i + '.')]; }).flat();
const top = txt(geo(0, 0, 1200, 40), 'Intro'), right = (n, h = 200) => Array.from({ length: n }, (_, i) => pic(geo(800, 100 + i * (h + 20), 300, h), i));
const SLIDES = {
  text_block: [[txt(geo(0, 0, 1200, 400), ...LIST)]], recap: [[txt(geo(0, 0, 1200, 400), ...LIST)]],
  text_image_below: [[txt(geo(0, 0, 1200, 100), ...LIST), pic(geo(300, 200, 500, 300), 0)]],
  image_text_below: [[pic(geo(300, 0, 500, 300), 0), txt(geo(0, 320, 1200, 100), 'Below')]],
  text_image_text: [[top, pic(geo(300, 100, 500, 300), 0), txt(geo(0, 420, 1200, 100), 'Below')]],
  text_left_image_right: [[txt(geo(0, 0, 700, 400), ...LIST), ...right(1)]],
  text_left_images_right: [2, 4].map(n => [txt(geo(0, 0, 700, 400), ...LIST), ...right(n)]),
  text_image_bottom_right: [[txt(geo(0, 0, 1200, 200), ...LIST), pic(geo(900, 300, 200, 100), 0)]],
  writing_model_answer: [[txt(geo(0, 0, 1200, 90), 'Writing task', 'Write 3 sentences.'), txt(geo(0, 100, 1200, 90), 'Milk is good.')], [txt(geo(0, 0, 1200, 90), 'Writing task', 'Write 3 sentences.'), txt(geo(0, 100, 1200, 90), 'Milk is good.'), pic(geo(300, 300, 300, 100), 0)]],
  table_2col: [[top, tab(geo(0, 100, 1200, 300), 2)]], table_3col: [[tab(geo(0, 100, 1200, 300), 3), txt(geo(0, 500, 1200, 40), 'After')]],
  table_left_image_right: [[top, tab(geo(0, 100, 700, 300), 2), pic(geo(800, 100, 300, 300), 0), txt(geo(0, 450, 700, 40), 'Beside')]],
  two_col_text: [[top, txt(geo(0, 100, 500, 300), ...LIST), txt(geo(650, 100, 500, 300), 'Right')]],
  three_col_text: [[txt(geo(0, 100, 350, 300), 'A'), txt(geo(420, 100, 350, 300), 'B'), txt(geo(830, 100, 350, 300), 'C')]],
  words_images_row: [1, 2, 3, 6].map(n => [top, ...cards(n)]),
  lines_images_right: [[top, txt(geo(0, 100, 700, 300), 'Line 1', 'Line 2'), ...right(2)]],
  word_image_card: [[txt(geo(0, 0, 1200, 40), 'Word'), pic(geo(300, 100, 500, 300), 0)]],
  phonics_list: [[txt(geo(300, 0, 600, 40), 'Listen and repeat', 'ee sound'), txt(geo(420, 100, 300, 300), 'Tr\\textcolor{Red}{ee}', 'Green'), pic(geo(0, 100, 300, 200), 0), pic(geo(850, 100, 300, 200), 1)]],
  cards_grid: [1, 2, 3, 6].map(n => cards(n).filter((x, i) => i % 3 !== 2)),
};
ok(LAYOUT_TEMPLATES.length === 19 && LAYOUT_TEMPLATES.every(n => SLIDES[n]), 'every layout of the build is tried', LAYOUT_TEMPLATES.filter(n => !SLIDES[n]));
const built = {};
for (const name of LAYOUT_TEMPLATES) for (const graphic of [false, true]) for (const sub of ['', '_subtitle']) {
  const bad = [];
  (SLIDES[name] || []).forEach((blocks, k) => {
    const all = sub && name !== 'writing_model_answer' ? [txt(geo(0, -100, 1200, 40), 'The “Subtitle” & more'), ...blocks.map(x => ({ ...x }))] : blocks;
    const imgs = new Map(all.filter(x => x.type === 'image').map(x => [x, graphic ? { id: 'imgq_' + x.id, link: 'l' } : { src: `assets/S99_fig${x.id + 1}.png` }]));
    const r = templateBody({ blocks: all }, name + sub, imgs); if (r.why) return bad.push(`${k}: not built: ${r.why}`);
    built[`${name}${sub}${graphic ? '+ph' : ''}${k}`] = r.body;
    const p = L.parse(r.body);
    if (!p.ok) return bad.push(`${k}: ${p.why}`);
    if (p.regions.some(x => x.locked)) bad.push(`${k}: locked ${p.regions.map(x => x.locked).filter(Boolean)}`);
    if (L.write(p, {}) !== r.body) bad.push(`${k}: written back differently`);
    if (p.pics.length !== imgs.size || !p.pics.every(x => graphic ? /^imgq_\d$/.test(x.placeholder) && !x.file : /_fig\d\.png$/.test(x.file))) bad.push(`${k}: pictures ${JSON.stringify(p.pics)}`);
  });
  ok(!bad.length, `${name}${sub}${graphic ? ', pictures waiting for Graphic' : ''}: opens, nothing locked, written back the same`, bad);
}
const tb = L.parse(built.table_2col0);
ok(tb.regions.filter(r => r.kind === 'cell').length === 4 && tb.tree.some(n => n.type === 'table' && n.rows.length === 2 && n.widths.length === 2), 'a table: one block for each cell, the empty one too');

/* ---------- code that is not ours ---------- */
const no = L.parse('\\begin{tikzpicture}\\end{tikzpicture}');
ok(no.ok === false && /tikzpicture/.test(no.why), 'unknown structure refused, with a reason', no);
ok(['\\begin{center}\nA', 'A } B', '\\includegraphics[scale=2]{a.png}', '{\\raggedright A', ''].every(t => L.parse(t).ok === false), 'broken or other code refused, no crash');
const odd = L.parse('\\raggedright\nA \\strange{x}\\par\\vspace{6pt}\nB\n\\begin{center}\nC\n\\end{center}');
ok(odd.ok && !!odd.regions[0].locked && !odd.regions[1].locked, 'an unknown command locks its text only', odd);

/* ---------- texts edited ---------- */
const edit = (name, i, fn) => { const src = BODIES.some(s => s.name === name) ? body(name) : name, p = L.parse(src), r = p.regions[i]; return L.write(p, { text: new Map([[r.id, fn(L.html(r))]]) }); };
const milk = edit('milk-cheese', 1, h => h.replace('Milk', 'Yogurt'));
ok(milk === body('milk-cheese').replace('{Milk} (noun)', '{Yogurt} (noun)'), 'one word changed, every other byte the same', milk.slice(0, 300));
const spec = edit('recap', 0, h => h.replace('</p>', ' 5% of A &amp; B #1 _x {y} \\z ~ ^</p>'));
ok(/5\\% of A \\& B \\#1 \\_x \\\{y\\\} \\textbackslash\{\}z \\textasciitilde\{\} \\textasciicircum\{\}/.test(spec) && L.html(L.parse(spec).regions[0]).includes(' 5% of A &amp; B #1 _x {y} \\z ~ ^</p>'), 'special characters: escaped in the code, read back as typed', spec.slice(0, 200));
ok(edit('sounds', 1, h => h.replace(/^<p[^>]*>.*?<\/p>/, '<p>مرحبا بكم</p>')).includes('مرحبا بكم'), 'Arabic kept');
ok(/\n {2}\\item\[3\.\] New line\n\\end\{itemize\}/.test(edit('talk-about', 0, h => h.replace('</ol>', '<li>New line</li></ol>'))), 'new list item numbered');
ok(/\\item\[1\.\] What healthy food[^\n]*\n\\end/.test(edit('talk-about', 0, h => h.replace(/<li.*?<\/li>/, ''))), 'an item removed: the numbers follow on');
const mid = edit('recap', 0, h => h.replace(/(<li data-k="2".*?<\/li>)/, '$1<li>Extra</li>'));
ok(/\\item\[3\.\] Extra\n {2}\\item\[4\.\] /.test(mid) && /\\item\[8\.\] /.test(mid) && !/\\item\[9\.\]/.test(mid), 'an item added in the middle: the ones after it move on', mid);
ok(/\\textcolor\[HTML\]\{0072B4\}\{Egg\} \(noun\)\\\\ two\n/.test(edit('egg-bread', 0, h => h.replace('(noun)', '(noun)<br>two'))), 'line break in a centred line');
ok(/\(noun\)\\\\\{\}\[two\]/.test(edit('egg-bread', 0, h => h.replace('(noun)', '(noun)<br>[two]'))), 'a “[” after the line break is not read as an option');
{ const two = edit('egg-bread', 0, h => h.replace('(noun)', '<br>(noun)<br><br>two')), top = edit('egg-bread', 0, h => h.replace(/^(<p[^>]*>)/, '$1<br>'));
  ok(/\(noun\)\\\\ \\mbox\{\}\\\\ two\n/.test(two) && L.html(L.parse(two).regions[0]).endsWith('(noun)<br><br>two</p>'), 'Enter twice in centred text: an empty line LaTeX accepts, read back the same', two.slice(0, 300) + L.html(L.parse(two).regions[0]));
  ok(top === body('egg-bread'), 'Enter at the start of a text: no line break before the first line', top.slice(0, 200)); }
ok(/food\.”\\newline two/.test(edit('\\raggedright\nI like “food.”', 0, h => h.replace('</p>', '<br>two</p>'))), 'line break in a left text');
ok(edit('recap', 0, () => '') === '\\raggedright\n\\mbox{}' && L.html(L.parse('\\raggedright\n\\mbox{}').regions[0]) === '<p data-k="0"></p>', 'emptied region keeps its place, and opens again');
ok(edit('\\raggedright\n\\mbox{}', 0, () => '<p data-k="0">Back</p>') === '\\raggedright\nBack', 'text typed in an emptied region');
ok(edit('sounds', 1, h => h.replace(/<p data-k="1".*?<\/p>/, '')) === body('sounds').replace(/“ea” is usually[^\n]*\n\\vspace\{1\\baselineskip\}\n/, ''), 'a paragraph removed goes with its gap');
ok(edit('ee-sound', 1, h => h.replace('</p>', '</p><p>New</p>')).includes('\\par\\vspace{40pt}\nNew\\par\\vspace{40pt}\nGr'), 'a new paragraph gets the gap of its neighbours');
ok(edit('countable', 1, h => h.replace(/<p data-k="1".*?<\/p>/, '$&<p>New</p>')).includes('Nouns}\\par\\vspace{6pt}\nNew\\par\\vspace{6pt}\nWe can'), 'and is written between them');
ok(edit('countable', 1, h => h.replace('<li data-k="4">', '<li>top</li><li data-k="4">')).includes('one item.\\par\\vspace{6pt}\n\\begin{itemize}\n  \\item[\\bullet] top\n  \\item[\\bullet] a carrot'), 'a bullet added at the top of a list');
ok(edit('talk-about', 0, h => h.replace('</ol>', '</ol><p>After</p>')).includes('\n\\end{itemize}\\par\\vspace{6pt}\nAfter\n\\end{minipage}'), 'a paragraph after a list, without the empty line');
ok(edit('recap', 0, h => h.replace('</p>', '</p><div>In a div</div>loose <b>text</b>')).includes('\nIn a div\\par\\vspace{6pt}\nloose \\textbf{text}\\par'), 'what the browser makes on Enter (a div, loose text) is read as paragraphs');
const cellAt = (i, fn) => { const p = L.parse(built.table_2col0), c = p.regions.filter(r => r.kind === 'cell')[i]; return L.write(p, { text: new Map([[c.id, fn(L.html(c))]]) }); };
ok(cellAt(2, () => '<p>In<br>it</p>') === built.table_2col0.replace(/\\hline\n & /, '\\hline\n In\\newline it& '), 'an empty table cell filled, with a line break', cellAt(2, () => '<p>In<br>it</p>'));
ok(cellAt(1, () => '<p></p>') === built.table_2col0.replace('\\textbf{Head 1}', ''), 'a table cell emptied');
ok(L.html(L.parse('\\raggedright\n\\textcolor{Red}{{a}}\\newline b').regions[0]) === '<p data-k="0"><span style="color:#e14b3b">a</span><br>b</p>', "the build's own forms are read");
{ const bad = [];
  for (const [name, src] of [...BODIES.map(s => [s.name, s.body]), ...Object.entries(built)]) {
    const p = L.parse(src);
    if (L.write(p, { text: new Map(p.regions.map(r => [r.id, L.html(r)])) }) !== src) bad.push(name + ': not edited');
    for (const r of p.regions) {
      const h = L.html(r), one = L.write(p, { text: new Map([[r.id, h.replace(/<\/(p|li)>/g, 'QQ</$1>')]]) }), q = L.parse(one), r2 = q.ok && q.regions.find(x => x.id === r.id);
      if (!r2 || q.regions.length !== p.regions.length || L.html(r2) !== h.replace(/<\/(p|li)>/g, 'QQ</$1>')) { bad.push(`${name} ${r.id}: ${q.why || (r2 && L.html(r2))}`); continue; }
      const back = L.parse(L.write(q, { text: new Map([[r.id, h]]) }));
      if (!back.ok || L.html(back.regions.find(x => x.id === r.id)) !== h) bad.push(`${name} ${r.id}: not restored`);
    }
  }
  ok(!bad.length, 'every text of every slide and layout: edited, read back, restored', bad.slice(0, 4)); }

/* ---------- picture sizes ---------- */
const ree = L.parse(body('ee-sound')), one = L.parse(body('talk-food'));
ok(same(L.boxAt(egg.pics[0], 50, false), { k: 0.425, height: 120 }), '50% scales width and height');
ok(L.maxPct(egg.pics[0], false) === 117 && L.maxPct(ree.pics[0], false) === 100, 'several pictures stop at the block width', [L.maxPct(egg.pics[0], false), L.maxPct(ree.pics[0], false)]);
ok(L.maxPct(one.pics[0], true) === 136 && L.boxAt(one.pics[0], 136, true).k === 1 && L.boxAt(one.pics[0], 136, true).height === 299, 'one picture (220pt) may grow to about 300pt');
const all = L.write(egg, { box: new Map(egg.pics.map(p => [p.id, { k: 0.5, height: 141 }])) });
ok((all.match(/width=0\.5\\linewidth,height=141pt/g) || []).length === 2 && all.replace(/width=0\.5\\linewidth,height=141pt/g, 'width=0.85\\linewidth,height=240pt') === body('egg-bread'), 'both pictures get one box, nothing else changes');
ok(L.write(egg, { box: new Map([['p1', { k: 1, height: 282 }]]) }).includes('[width=\\linewidth,height=282pt,'), 'full width is written as the build does');
const phSrc = built['words_images_row+ph1'], ph = L.parse(phSrc), phW = L.write(ph, { box: new Map(ph.pics.map(p => [p.id, { k: 0.5, height: 141 }])) });
ok(/%d2m-ph:imgq_1:width=0\.5\\linewidth,height=141pt\n/.test(phW) && (phW.match(/>141pt\\dtmph=141pt/g) || []).length === 2 && !/0\.85\\linewidth/.test(phW) && L.parse(phW).pics[0].height === 141, "a Graphic placeholder's marker and frame both change", phW);
ok(L.write(egg, { file: new Map([['p1', 'S04_fig3.png']]) }) === body('egg-bread').replace('S04_fig2.png', 'S04_fig3.png'), 'a file name changed at its own place');

/* ---------- pictures side by side equally tall (v1.40.0) ---------- */
{ const E = L.evenBox || (() => 'no evenBox'), R = L.evenRows || (() => 'no evenRows'), by = (...s) => p => s[+p.id.slice(1) - 1];
  // the height each picture comes out with: its box's height, or less when the box's width stops it
  const tall = (src, shape, room = 0.48 * 750) => L.parse(src).pics.map(p => Math.round(Math.min(p.height, room * p.width.k / shape(p))));
  const eggs = by(2.71, 1.36), was = tall(body('egg-bread'), eggs), done = R(body('egg-bread'), eggs), now = tall(done, eggs);
  ok(was[1] - was[0] > 90 && now[0] === now[1] && now[0] > was[0], 'a wide and a tall picture: equally tall, the wide one not smaller', [was, now]);
  ok(done.replace(/width=[\d.]*\\linewidth,height=\d+pt/g, 'B') === body('egg-bread').replace(/width=[\d.]*\\linewidth,height=\d+pt/g, 'B'), 'only the picture sizes change');
  ok(R(body('egg-bread'), by(0.8, 1.1)) === body('egg-bread'), 'pictures already equally tall: the code stays as it was');
  ok(R(body('egg-bread'), by(2.7, 0)) === body('egg-bread'), 'a picture whose shape is not known: nothing changes');
  ok(R(done, eggs) === done, 'made equal once: a second time changes nothing');
  ok(E(L.parse(body('egg-bread')), by(9, 1)).height === 96, 'a banner does not make the other picture tiny', E(L.parse(body('egg-bread')), by(9, 1)));
  ok(['ee-sound', 'talk-food'].every(n => R(body(n), () => 3) === body(n)), 'a word list between stacked pictures, and one picture beside a text, stay as built');
  // Same height on a slide sized by hand (S05 slide 3: 0.765/203 and 0.85/225)
  const hand = L.write(egg, { box: new Map([['p1', { k: 0.765, height: 203 }]]) }), b = E(L.parse(hand), by(1.63, 1.76));
  ok(b.height === 204 && b.k <= 1, 'pictures sized by hand get one box', b);
  // the build and the pictures Graphic sends later use it
  const cut = (a, z) => eng.slice(eng.indexOf(a), eng.indexOf(z, eng.indexOf(a)));
  const sb = { window: { D2M_LAYOUT: L }, layoutBase: n => n, LAYOUT_OWN: [], uuid: () => 'u', n3: x => x, ABS_EMU_W: 1200, slideDoc: (m, h, x) => x, templateBody: () => ({ body: body('egg-bread') }), picShape: async s => /fig2/.test(s) ? 2.71 : 1.36, Promise, Map };
  const fn = (name, a, z) => { const src = cut(a, z); return src ? vm.runInNewContext(`${src}\n${name}`, sb) : null; };
  const bt = fn('buildTemplate', '  function buildTemplate(', '\n  /* ---------- 3b. images'), P = { x: 0, y: 0, w: 9, h: 9 }, blocks = [0, 1].map(() => ({ type: 'image', pic: P }));
  const files = L.parse(body('egg-bread')).pics.map(p => p.file), im = new Map(blocks.map((x, i) => [x, { kind: 'asset', src: 'a/' + files[i], filename: files[i], shape: [2.71, 1.36][i] }]));
  ok(bt({ layoutTag: 'words_images_row', blocks, sec: { sectionId: 1 } }, 'T', {}, im).tex === done, 'the build makes them equally tall');
  const doc = x => `\\slidestandalone{1}{\n\n${x}\n\n    }\n\\end{document}`, ef = fn('evenFilled', '  async function evenFilled(', '\n  const tplLines');
  module.exports = (ef ? ef(doc(body('egg-bread')), files.map(f => ({ type: 'image', content: { src: 'a/' + f } }))) : Promise.resolve('')).then(t => { ok(t === doc(done), 'so do pictures that came from Graphic', t.slice(0, 200)); });
}

module.exports.then(() => {
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0); });
