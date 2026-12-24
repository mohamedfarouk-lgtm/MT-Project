// Deck → MT, “Build on this PC”: what the package is made of. No page and no network here; engine.js calls it (window.D2MPackage).
// Slide IDs: each Google slide keeps its ID however often the package is made and wherever the slide is moved to.
(() => {
  const ID = /^\d{12}$/, isId = v => ID.test(String(v ?? ''));

  const wordsOf = t => String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' ');
  // What needs an ID. key: the Google slide's own ID, which stays with the slide when it is moved. Questions have their own IDs.
  // words: the slide's text, to find it again in a package made earlier.
  function wanted(pl, slides) {
    const byN = new Map(slides.map(s => [s.n, s])), kinds = new Map((pl.fixed || []).map(f => [f.n, f.kind])), words = new Map();
    for (const it of pl.items) if (it.kind === 's') { kinds.set(it.n, it.recap ? 'recap' : it.sec.sectionId); words.set(it.n, wordsOf([...(it.shapes || []).flat(), ...(it.tables || []).flatMap(t => t.rows.flat(2))].map(p => p.text).join(' '))); }
    const out = [...kinds.keys()].sort((a, b) => a - b).map(n => ({ n, key: (byN.get(n) || {}).pageId, block: kinds.get(n), words: words.get(n) || '' }));
    for (const s of out) if (!s.key) throw new Error(`Slide ${s.n} can't be recognised (the deck's slide list could not be read). Read the deck again.`);
    const practice = new Set(pl.items.filter(q => q.kind === 'q' && [q, ...(q.partList || [])].some(p => /^(practice|checkpoint)$/i.test(p.role || ''))).map(q => q.sec && q.sec.sectionId));
    return { slides: out, worksheets: pl.sections.map(s => s.sectionId).filter((id, i, all) => practice.has(id) && all.indexOf(id) === i) };
  }
  // kept: { slides: { key: id }, worksheets: { sectionId: id } }  →  the IDs by the deck's slide numbers, and how many are missing
  function match(kept, want) {
    const k = kept || { slides: {}, worksheets: {} }, ids = { slides: {}, worksheets: {} }; let missing = 0;
    for (const s of want.slides) if (isId(k.slides[s.key])) ids.slides[s.n] = k.slides[s.key]; else missing++;
    for (const id of want.worksheets) if (isId(k.worksheets[id])) ids.worksheets[id] = k.worksheets[id]; else missing++;
    return { ids, missing };
  }
  // new IDs for what has none. A removed slide's ID stays with it (it may come back) and is never given to another slide.
  function fill(kept, want, fresh) {
    const out = { slides: { ...(kept || {}).slides }, worksheets: { ...(kept || {}).worksheets } };
    const used = [...Object.values(out.slides), ...Object.values(out.worksheets)], list = (fresh || []).map(String), n = match(kept, want).missing;
    if (list.length !== n || !list.every(isId) || new Set([...used, ...list]).size !== used.length + list.length) throw new Error(`The new IDs can't be used (${n} needed, ${list.length} given, each must be new).`);
    let i = 0;
    for (const s of want.slides) if (!isId(out.slides[s.key])) out.slides[s.key] = list[i++];
    for (const id of want.worksheets) if (!isId(out.worksheets[id])) out.worksheets[id] = list[i++];
    return out;
  }
  // what this browser has, and from a package made earlier only what is missing here; an ID that already belongs to another slide is left out
  function merge(kept, more, want) {
    const out = { slides: { ...kept.slides }, worksheets: { ...kept.worksheets } }, used = new Set([...Object.values(out.slides), ...Object.values(out.worksheets)]); let n = 0;
    const add = (k, key) => { const id = more[k][key]; if (!isId(out[k][key]) && isId(id) && !used.has(id)) { out[k][key] = id; used.add(id); n++; } };
    for (const s of want.slides) add('slides', s.key); for (const id of want.worksheets) add('worksheets', id);
    return { kept: out, n };
  }
  // a slide's text out of its LaTeX, without the section's title (the deck's slide doesn't have it)
  function texWords(tex) {
    const at = tex.indexOf('\\slidestandalone{'), body = tex.slice(at >= 0 ? at : Math.max(0, tex.indexOf('\\begin{document}')));
    return wordsOf(body.replace(/\\slidestandalone\{[^{}]*\}/, ' ')
      .replace(/\\includegraphics(\[[^\]]*\])?\{[^{}]*\}|\\(begin|end)\{[^{}]*\}(\[[^\]]*\]|\([^)]*\))*|\\(vspace|hspace|setlength|fontsize)\*?(\{[^{}]*\})+|\\put\([^)]*\)|\\makebox\([^)]*\)/g, ' ')
      .replace(/-?[\d.]+\s*(pt|em|ex|cm|mm|\\[a-zA-Z]*(width|height|length))(?![a-zA-Z])/g, ' ')
      .replace(/\\(text)?color(\[HTML\])?\{[^{}]*\}|\\[a-zA-Z]+\*?(\[[^\]]*\])*(?=\{)|(?<!\\)[{}]/g, '')  // a word coloured in part stays one word
      .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])*/g, ' '));
  }
  // how alike two texts are, 0 to 1, by the groups of three letters in their words, in any order (columns are written in another order)
  function alike(a, b) {
    const count = t => { const m = new Map(); let n = 0; for (const x of t.split(' ').filter(Boolean)) for (let w = ` ${x} `, i = 0; i + 2 < w.length; i++, n++) m.set(w.slice(i, i + 3), (m.get(w.slice(i, i + 3)) || 0) + 1); return { m, n }; }, x = count(a), y = count(b);
    let both = 0; for (const [g, n] of x.m) both += Math.min(n, y.m.get(g) || 0);
    return x.n + y.n ? 2 * both / (x.n + y.n) : 0;
  }
  // The IDs of a package made earlier (Session tool's or ours). Title, contents, recap and thank you are known by what they are, the others
  // by their words, wherever they stand now. A slide that isn't surely in that package is listed in unsure and never gets another slide's ID.
  async function fromZip(bytes, want, sid) {
    let xml = null, zip = null;
    try { zip = await window.JSZip.loadAsync(bytes); const f = Object.keys(zip.files).find(n => /(^|\/)\d{12}\.xml$/.test(n)); xml = f && await zip.file(f).async('string'); } catch (e) { /* said below */ }
    const doc = xml && new DOMParser().parseFromString(xml, 'application/xml'), root = doc && doc.documentElement;
    if (!root || root.tagName !== 'metasession') throw new Error('That file is not an MT package.');
    if (root.getAttribute('metasession_id') !== String(sid)) throw new Error(`That package is session ${root.getAttribute('metasession_id')}, the deck is session ${sid}.`);
    const old = [], kept = { slides: {}, worksheets: {} }, left = new Set(want.slides);
    for (const el of [...root.getElementsByTagName('slide')].filter(x => !x.getAttribute('question_id'))) {
      const id = el.getAttribute('slide_id'), sec = el.closest('section'), f = Object.keys(zip.files).find(n => n.endsWith(`${id}/${id}.tex`)), tex = f ? await zip.file(f).async('string') : '';
      if (isId(id) && tex) old.push({ id, words: texWords(tex), block: sec ? sec.getAttribute('section_id') : /\\ThankYou\{/.test(tex) ? 'thanks' : /\\SessionTitle\{/.test(tex) ? 'title' : /\\begin\{slideToC\}/.test(tex) ? 'toc' : 'recap' });
    }
    const take = (s, o) => { kept.slides[s.key] = o.id; left.delete(s); old.splice(old.indexOf(o), 1); };
    for (const kind of ['title', 'toc', 'recap', 'thanks']) { const d = want.slides.filter(s => s.block === kind), o = old.filter(x => x.block === kind); if (d.length === 1 && o.length === 1) take(d[0], o[0]); }
    // Each other's best and no second one as good (four real sessions: the same slide 0.96 and more, two different ones at most 0.63): first inside the section, then what is left, for slides moved to another section
    const pair = (deck, there) => {
      const best = (x, list) => { const r = list.map(y => [alike(x.words, y.words), y]).sort((p, q) => q[0] - p[0]); return r[0] && r[0][0] >= 0.8 && !(r[1] && r[1][0] === r[0][0]) ? r[0][1] : null; };
      for (const [s, o] of deck.map(s => [s, best(s, there)]).filter(([s, o]) => o && best(o, deck) === s)) take(s, o);
    };
    for (const sec of new Set(want.slides.map(s => s.block))) pair([...left].filter(s => s.block === sec), old.filter(o => o.block === sec));
    pair([...left], [...old]);
    const unsure = [...left].map(s => s.n);
    for (const w of root.getElementsByTagName('worksheet')) { const sec = w.parentNode.getAttribute('section_id'), id = w.getAttribute('worksheet_id'); if (sec && isId(id)) kept.worksheets[sec] = id; }
    return { kept, unsure };
  }
  const KEY = (sid, deckId) => `d2m-pkg:${sid}:${deckId}`;
  const keep = (sid, deckId, ids) => localStorage.setItem(KEY(sid, deckId), JSON.stringify(ids));
  function kept(sid, deckId) { try { const v = JSON.parse(localStorage.getItem(KEY(sid, deckId))); return v && v.slides && v.worksheets ? v : null; } catch (e) { return null; } }

  // The three slides Export makes itself, word for word as in its packages (checked on 14 exports of Nov–Dec 2026).
  // page: any slide of the session from engine.js slideDoc, for the head. info: { number, title, subject, sections }, as in the XML.
  function fixedTex(kind, page, info, esc) {
    const head = page.slice(0, page.indexOf('\\slidestandalone{')).trimEnd();
    const body = { title: () => `    \\SessionNumber{${esc(info.number)}}\n    %\n    \\SessionTitle{${esc(info.title)}}\n    %\n    \\SessionSubject{${esc(info.subject)}}`,
      toc: () => `    \\slidestandalone{Table of Contents}{\n        \\begin{slideToC}\n${info.sections.map(t => `\t\\item {\\bullet}  ${esc(t)}\n`).join('')}\t\\end{slideToC}\n    }`,
      thanks: () => '    \\ThankYou{Thank You!}' }[kind]();
    return `${head}\n\n${body}\n\\end{document}`;
  }

  const shown = tex => [...String(tex).matchAll(/\\includegraphics(?:\[[^\]]*\])?\{([^{}]+)\}/g)].map(m => m[1]);
  // slides: Map(slide ID → { tex, files: [{ name, bytes }], pdf })  →  { zip, sessionPdf, problems }. No zip when anything doesn't fit.
  async function assemble({ sid, xml, slides }) {
    const problems = [], doc = new DOMParser().parseFromString(xml, 'application/xml'), { PDFDocument } = window.PDFLib;
    const order = [...doc.getElementsByTagName('slide')].filter(s => !s.getAttribute('question_id')).map(s => s.getAttribute('slide_id'));
    for (const id of order) if (!slides.has(id)) problems.push(`Slide ${id} is in the XML but was not made.`);
    for (const id of slides.keys()) if (!order.includes(id)) problems.push(`Slide ${id} was made but is not in the XML.`);
    const all = await PDFDocument.create(), zip = new window.JSZip(), put = (name, data) => zip.file(name, data, { createFolders: false });  // no entries for the folders, as in the exports
    put(`${sid}.xml`, xml);
    for (const id of order.filter(x => slides.has(x))) {
      const s = slides.get(id), names = s.files.map(f => f.name), used = new Set(shown(s.tex));
      for (const n of used) if (!names.includes(n)) problems.push(`Slide ${id}: its picture ${n} is missing.`);
      for (const n of names) if (!used.has(n)) problems.push(`Slide ${id}: its picture ${n} is not shown on it.`);
      const one = await PDFDocument.load(s.pdf), n = one.getPageCount();
      if (n !== 1) problems.push(`Slide ${id}: its PDF has ${n} pages.`); else all.addPage((await all.copyPages(one, [0]))[0]);
      put(`${id}/${id}.tex`, s.tex); put(`${id}/${id}.pdf`, s.pdf);
      for (const f of s.files) put(`${id}/${f.name}`, f.bytes);
    }
    if (problems.length) return { zip: null, sessionPdf: null, problems };
    const sessionPdf = await all.save(); put(`${sid}.pdf`, sessionPdf);
    return { zip: await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }), sessionPdf, problems };
  }

  window.D2MPackage = { wanted, match, fill, merge, fromZip, keep, kept, fixedTex, assemble };
})();
