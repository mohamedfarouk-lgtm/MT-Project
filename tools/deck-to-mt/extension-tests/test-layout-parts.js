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

console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
