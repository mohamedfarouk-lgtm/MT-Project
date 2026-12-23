// Deck → MT v1.40.0: a layout slide's code (engine.js templateBody) read into its texts and pictures, and written back with only the
// edited parts changed. No network and no window here; engine.js's layoutEditor draws the parts.
//   parse(body) → { ok, body, tree, regions, pics } | { ok: false, why }
//   write(parsed, { text: Map(region id → html), box: Map(pic id → { k, height }), file: Map(pic id → file name) }) → body
(() => {
  let inlineTex = null, COLOR = {};
  const use = t => { inlineTex = t.inlineTex; COLOR = {}; for (const [hex, name] of Object.entries(t.TEX_PALETTE)) if (!COLOR[name]) COLOR[name] = hex; };
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const at = (S, re, i) => { re.lastIndex = i; return re.exec(S); };  // re is sticky (/y)
  // the } of the { at i
  function closing(S, i) {
    for (let d = 0, k = i; k < S.length; k++) {
      if (S[k] === '\\') { k++; continue; }
      if (S[k] === '{') d++;
      else if (S[k] === '}' && --d === 0) return k;
    }
    throw new Error('a { is not closed');
  }

  /* ---------- a paragraph's TeX → HTML ---------- */
  // Reads what the build (paraOf) and the window (inlineTex) write. Anything else: { why }, and that text is shown locked.
  const CHAR = { textbackslash: '\\', textasciitilde: '~', textasciicircum: '^' }, TAG = { textbf: 'strong', textit: 'em', emph: 'em', underline: 'u' };
  function texHtml(S) {
    if (/\n[ \t]*\n/.test(S)) return { why: 'an empty line in the code' };
    let i = 0;
    const group = () => { if (S[i] !== '{') throw new Error('a command without its { }'); const e = closing(S, i), inner = texHtml(S.slice(i + 1, e)); if (inner.why) throw new Error(inner.why); i = e + 1; return inner.html; };
    try {
      let out = '';
      while (i < S.length) {
        const c = S[i];
        if (c === '{') { out += group(); continue; }
        if (c === '~') { out += '&nbsp;'; i++; continue; }
        if (/[}%&#$^_]/.test(c)) return { why: `“${c}” in the code` };
        if (c !== '\\') { out += esc(c); i++; continue; }
        const m = at(S, /\\([a-zA-Z]+)[ \t]*/y, i);
        if (!m) {
          const s = S[i + 1] || '';
          if (s === '\\') { const br = at(S, /\\\\(?![[*])(?:\{\}|\s*(?![\s[*]))/y, i); if (!br) return { why: '“\\\\” with options' }; out += '<br>'; i += br[0].length; }
          else if (/[&%$#_{}]/.test(s)) { out += esc(s); i += 2; }
          else return { why: `“\\${s}”` };
          continue;
        }
        const name = m[1]; i += m[0].length;
        const empty = () => { if (S.startsWith('{}', i)) i += 2; };
        if (TAG[name]) out += `<${TAG[name]}>${group()}</${TAG[name]}>`;
        else if (name === 'textcolor') {
          const col = at(S, /(?:\[HTML\]\{([0-9A-Fa-f]{6})\}|\{([A-Za-z]+)\})/y, i), hex = col && (col[1] || COLOR[col[2]]);
          if (!hex) return { why: 'a colour this window does not know' };
          i += col[0].length; out += `<span style="color:#${hex.toLowerCase()}">${group()}</span>`;
        } else if (name === 'newline') { empty(); out += '<br>'; }
        else if (name === 'textbullet') { empty(); if (S[i] === '~') i++; out += '• '; }
        else if (CHAR[name]) { empty(); out += CHAR[name]; }
        else if (name === 'mbox' && S.startsWith('{}', i)) i += 2;
        else return { why: `“\\${name}”` };
      }
      return { html: out };
    } catch (e) { return { why: e.message }; }
  }

  /* ---------- the slide's code → its parts ---------- */
  const PIC = /\\includegraphics\[width=([\d.]*)(\\linewidth|\\textwidth),height=([\d.]+)pt,keepaspectratio\]\{([^{}]+)\}/y;
  const HOLD = /%d2m-ph:([^:\n]+):width=([\d.]*)(\\linewidth|\\textwidth),height=([\d.]+)pt\n[^\n]*\n%\/d2m-ph\n?/y;
  const LIST = /\\begin\{itemize\}/y;
  const STARTS = /\\(?:noindent|hfill|raggedright|centering|vspace|includegraphics|framebox|fcolorbox|makebox|par)(?![a-zA-Z])|\\(?:begin|end)\{|%d2m-ph:|\{\\(?:renewcommand|raggedright)(?![a-zA-Z])/y;
  const SEP = /\s*(?:\\par(?![a-zA-Z])|\n[ \t]*\n)(?:\s|\\par(?![a-zA-Z])|\\vspace\*?\{[^{}]*\})*/y;
  const SKIP = /\s+|\\(?:noindent|par)(?![a-zA-Z])|\\vspace\*?\{[^{}]*\}|%[ \t]*(?:\n|$)|\\hfill(?![a-zA-Z])(?:\s*\\mbox\{\})?/y;

  function parse(S) {
    const regions = [], pics = [];
    const envEnd = (name, i) => {  // i: after \begin{name}; → the position of its \end
      const re = new RegExp(`\\\\(begin|end)\\{${name}\\}`, 'g'); re.lastIndex = i;
      for (let d = 1, m; (m = re.exec(S));) if (!(d += m[1] === 'begin' ? 1 : -1)) return m.index;
      throw new Error(`the code's ${name} is not closed`);
    };
    const trim = (i, e) => { while (i < e && /\s/.test(S[i])) i++; while (e > i && /\s/.test(S[e - 1]) && S[e - 2] !== '\\') e--; return [i, e]; };
    // the end of the plain text at i: the next \par, empty line or structure outside braces
    const textEnd = (i, end) => {
      for (; i < end; i++) {
        if (at(S, STARTS, i) || at(S, /\n[ \t]*\n/y, i)) return i;
        if (S[i] === '\\') i++;
        else if (S[i] === '{') i = closing(S, i);
        else if (S[i] === '}') throw new Error('a } without its {');
      }
      return end;
    };
    const addRegion = r => {
      const why = r.paras.map(p => texHtml(p.tex).why).find(Boolean); if (why) r.locked = why;
      r.id = 'r' + (regions.length + 1); regions.push(r); return { type: 'region', id: r.id };
    };
    const readList = (i, end, sep, sepSrc) => {  // one itemize → its items as paras
      const from = i + '\\begin{itemize}'.length, e = envEnd('itemize', from), items = [];
      if (e > end) throw new Error('a list is not closed');
      const re = /\s*\\item\[([^\]\n]*)\][ \t]*/y;
      for (let k = from; ;) {
        const m = at(S, re, k);
        if (!m) { if (S.slice(k, e).trim() || !items.length) throw new Error('a list this window does not know'); break; }
        const num = /^(\d+)\.$/.exec(m[1]); if (!num && m[1] !== '\\bullet') throw new Error('a list with its own marks');
        let q = k + m[0].length; const a = q;
        for (; q < e && !at(S, /\s*\\item\[/y, q); q++) { if (S[q] === '\\') { if (at(S, /\\(?:begin|end)\{/y, q)) throw new Error('a list inside a list'); q++; } else if (S[q] === '{') q = closing(S, q); }
        const [s, t] = trim(a, Math.min(q, e));
        items.push({ type: num ? 'ol' : 'ul', ...(num ? { num: +num[1] } : {}), start: s, end: t, tex: S.slice(s, t), gap: 0, sep: '', gapSrc: '', lead: S.slice(items.length ? items[items.length - 1].end : from, s) }); k = q;
      }
      Object.assign(items[0], { gap: sep, gapSrc: sepSrc, first: true });
      items[items.length - 1].close = S.slice(items[items.length - 1].end, e) + '\\end{itemize}';
      return { items, next: e + '\\end{itemize}'.length };
    };
    const readRegion = (i, end, align) => {
      const paras = [], start = i; let stop = i, gap = 0, gapSrc = '';
      for (;;) {
        if (at(S, LIST, i)) { const l = readList(i, end, gap, gapSrc); paras.push(...l.items); stop = l.next; }
        else { const [s, e] = trim(i, textEnd(i, end)); paras.push({ type: 'p', start: s, end: e, tex: S.slice(s, e), gap, sep: '', gapSrc }); stop = e; }
        const m = at(S, SEP, stop), n = m ? stop + m[0].length : end;
        if (!m || n >= end || (at(S, STARTS, n) && !at(S, LIST, n)) || S[n] === '%') break;
        gapSrc = m[0]; gap = [...gapSrc.matchAll(/\\vspace\{([\d.]+)\\baselineskip\}/g)].reduce((a, x) => a + +x[1], 0); i = n;
      }
      paras.forEach((p, k) => { p.sep = k ? S.slice(paras[k - 1].end, p.start) : ''; });
      const centred = align === 'center';
      return { node: addRegion({ kind: centred && paras.length === 1 && paras[0].type === 'p' ? 'line' : 'flow', start, end: stop, centred, paras }), next: stop };
    };
    const readTable = (i, end) => {
      const m = at(S, /\{\\renewcommand\{\\arraystretch\}\{[\d.]+\}(?:\\setlength\{\\tabcolsep\}\{[\d.]+pt\})?\s*\\begin\{center\}\s*\\begin\{tabular\}(?=\{)/y, i);
      if (!m) throw new Error('a table this window does not know');
      const close = closing(S, i), a = i + m[0].length, b = closing(S, a), widths = [...S.slice(a, b).matchAll(/p\{([\d.]+)\\(?:textwidth|linewidth)\}/g)].map(x => +x[1]);
      const e = envEnd('tabular', b); if (close > end || !widths.length) throw new Error('a table this window does not know');
      const rows = []; let k = b + 1, row = [];
      const h = at(S, /\s*\\hline\s*/y, k); if (h) k += h[0].length;
      for (let s = k; k < e;) {
        const rowEnd = at(S, /\\\\\s*\\hline\s*/y, k);
        if (rowEnd || S[k] === '&') {
          const [x, y] = trim(s, k), z = x > y ? y : x;
          row.push(addRegion({ kind: 'cell', start: z, end: y, centred: false, paras: [{ type: 'p', start: z, end: y, tex: S.slice(z, y), gap: 0, sep: '', gapSrc: '' }] }).id);
          k += rowEnd ? rowEnd[0].length : 1; s = k;
          if (rowEnd) { if (row.length !== widths.length) throw new Error('a table row with merged cells'); rows.push(row); row = []; }
        } else if (S[k] === '\\') k += 2;
        else if (S[k] === '{') k = closing(S, k) + 1;
        else { k++; if (k >= e && S.slice(s, e).trim()) throw new Error('a table row is not closed'); }
      }
      if (row.length || !rows.length) throw new Error('a table row is not closed');
      return { node: { type: 'table', rows, widths }, next: close + 1 };
    };
    const blocks = (i, end, align) => {
      const out = []; let rowEnd = -1, m;
      const env = (name, len) => { const e = envEnd(name, i + len); if (e > end) throw new Error(`the code's ${name} is not closed`); return e; };
      while (i < end) {
        if ((m = at(S, SKIP, i))) { i += m[0].length; continue; }
        if ((m = at(S, /\\(raggedright|centering)(?![a-zA-Z])/y, i))) { align = m[1] === 'centering' ? 'center' : 'left'; i += m[0].length; continue; }
        if ((m = at(S, PIC, i)) || (m = at(S, HOLD, i))) {
          const ph = m[0][0] === '%', [k, unit, height] = ph ? m.slice(2) : m.slice(1);
          const p = { id: 'p' + (pics.length + 1), start: i, end: i + m[0].length, file: ph ? null : m[4], placeholder: ph ? m[1] : null, width: { k: k ? +k : 1, unit }, height: +height };
          pics.push(p); out.push({ type: 'pic', id: p.id }); i = p.end; continue;
        }
        if ((m = at(S, /\\begin\{(center|flushright)\}/y, i))) {
          const e = env(m[1], m[0].length), c = m[1] === 'center';
          out.push({ type: c ? 'center' : 'right', children: blocks(i + m[0].length, e, c ? 'center' : 'right') }); i = e + `\\end{${m[1]}}`.length; continue;
        }
        if ((m = at(S, /\\begin\{minipage\}(?:\[([tc])\])?(?=\{)/y, i))) {
          const a = i + m[0].length, b = closing(S, a), w = /^([\d.]+)\\(?:textwidth|linewidth)$/.exec(S.slice(a + 1, b));
          if (!w && !/^\\dimexpr\\linewidth-/.test(S.slice(a + 1, b))) throw new Error('a column width this window does not know');
          const e = env('minipage', b + 1 - i), before = rowEnd >= 0 ? S.slice(rowEnd, i) : 'x';
          const inner = S.slice(b + 1, e), col = { frac: w ? +w[1] : 1, valign: m[1] || 'c', align: /^\s*(?:\\vspace\{0pt\}\s*)?(?:\\centering(?![a-zA-Z])|\\begin\{center\})/.test(inner) ? 'center' : 'left', children: blocks(b + 1, e, align) };
          if (/^\s*\\hfill\s*$/.test(before)) out[out.length - 1].cols.push(col); else out.push({ type: 'row', cols: [col] });
          i = rowEnd = e + '\\end{minipage}'.length; continue;
        }
        if ((m = at(S, /\\makebox\[\\textwidth\]\[c\](?=\{)/y, i))) { const a = i + m[0].length, b = closing(S, a); out.push({ type: 'center', children: blocks(a + 1, b, 'center') }); i = b + 1; continue; }
        if ((m = at(S, /\\(?:framebox|fcolorbox\{[^{}]*\}\{[^{}]*\})(?=\{)/y, i))) { const a = i + m[0].length, b = closing(S, a); out.push({ type: 'box', style: m[0].startsWith('\\frame') ? 'card' : 'answer', children: blocks(a + 1, b, align) }); i = b + 1; continue; }
        if ((m = at(S, /\\begin\{tcolorbox\}(?:\[[^\]]*\])?/y, i))) { const e = env('tcolorbox', m[0].length); out.push({ type: 'box', style: 'word', children: blocks(i + m[0].length, e, align) }); i = e + '\\end{tcolorbox}'.length; continue; }
        if (at(S, /\{\\renewcommand(?![a-zA-Z])/y, i)) { const t = readTable(i, end); out.push(t.node); i = t.next; continue; }
        if ((m = at(S, /\{\\raggedright(?![a-zA-Z])/y, i))) { const b = closing(S, i); out.push(...blocks(i + m[0].length, b, 'left')); i = b + 1; continue; }
        if (at(S, STARTS, i) && !at(S, LIST, i)) throw new Error(`${/[^\n]{0,30}/.exec(S.slice(i))[0]}…`);
        const r = readRegion(i, end, align); if (r.next <= i) throw new Error('code this window does not know');
        out.push(r.node); i = r.next;
      }
      return out;
    };
    try {
      const tree = blocks(0, S.length, 'left');
      if (!regions.length && !pics.length) throw new Error('no text or picture in the code');
      return { ok: true, body: S, tree, regions, pics };
    } catch (e) { return { ok: false, why: `The slide's code has a part this window does not know: ${e.message}` }; }
  }

  /* ---------- a text as HTML, and back ---------- */
  const paraHtml = p => { const h = texHtml(p.tex); return h.why ? esc(p.tex) : h.html; };
  function html(region) {
    let out = '', list = '';
    for (const [k, p] of region.paras.entries()) {
      const tag = p.type === 'p' ? '' : p.type;
      if (list && (list !== tag || p.first)) { out += `</${list}>`; list = ''; }
      if (tag && !list) { out += tag === 'ol' ? `<ol start="${p.num}">` : '<ul>'; list = tag; }
      out += tag ? `<li data-k="${k}">${paraHtml(p)}</li>` : `<p data-k="${k}">${paraHtml(p)}</p>`;
    }
    return out + (list ? `</${list}>` : '');
  }
  const domOf = h => new DOMParser().parseFromString(`<body>${h}</body>`, 'text/html').body;
  const BLOCK = /^(P|DIV|H[1-6]|BLOCKQUOTE|PRE|LI)$/;
  // the edited HTML → its paragraphs: { type, el, list } (the browser may leave divs and loose text among them)
  function parasOf(root) {
    const out = []; let loose = null, lists = 0;
    const walk = (node, list, type) => {
      for (const c of [...node.childNodes]) {
        if (c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName)) { loose = null; walk(c, ++lists, c.tagName.toLowerCase()); loose = null; continue; }
        if (c.nodeType === 1 && BLOCK.test(c.tagName)) {
          loose = null;
          if ([...c.children].some(x => BLOCK.test(x.tagName) || /^(UL|OL)$/.test(x.tagName))) walk(c, list, type); else out.push({ type, el: c, list });
          loose = null; continue;
        }
        if (c.nodeType !== 1 && (c.nodeType !== 3 || (!loose && !c.nodeValue.trim()))) continue;
        if (!loose) { loose = root.ownerDocument.createElement('p'); out.push({ type, el: loose, list }); }
        loose.appendChild(c);
      }
    };
    walk(root, 0, 'p'); return out;
  }
  function regionTex(region, h) {
    // inlineTex writes a line break as \newline{}; in centred text \\ keeps the lines centred
    // (LaTeX refuses a break before the first line and two in a row: the first is dropped, an empty line gets an empty box)
    const brk = s => s.replace(/^(?:\s*\\newline\{\})+\s*/, '').replace(/(\\newline\{\})\s*(?=\\newline\{\})/g, '$1\\mbox{}').replace(/\\newline\{\}\s*(?=([[*])?)/g, (m, next) => region.centred ? (next ? '\\\\{}' : '\\\\ ') : '\\newline ');
    const texOf = el => { for (let z; (z = el.lastChild) && ((z.nodeType === 1 && z.tagName === 'BR') || (z.nodeType === 3 && !z.nodeValue.trim()));) z.remove(); return brk(inlineTex(el)).trim(); };
    const els = parasOf(domOf(h)), used = new Set();
    if (region.kind !== 'flow') {  // one line, or a table cell: everything in it is one paragraph
      const p = region.paras[0], was = domOf(paraHtml(p)).innerHTML;
      if (els.length === 1 && els[0].el.innerHTML === was) return p.tex;
      return els.map(e => texOf(e.el)).filter(Boolean).join(region.centred ? '\\\\ ' : '\\newline ') || (region.kind === 'cell' ? '' : '\\mbox{}');
    }
    const items = els.map(({ type, el, list }) => {
      const k = el.getAttribute('data-k'), p = k !== null && !used.has(k) ? region.paras[+k] : null; if (p) used.add(k);
      const kept = p && el.innerHTML === domOf(paraHtml(p)).innerHTML;
      return { type, list, p: p && p.type === type ? p : null, tex: kept ? p.tex : texOf(el) };
    }).filter(x => x.tex);
    if (!items.length) return '\\mbox{}';
    // numbers: each run of numbers in the slide (1. 2. 3., also across an empty line) goes on counting; a new item joins its list's run
    const run = new Map(); { let last = null; for (const p of region.paras) if (p.type === 'ol') { run.set(p, last && p.num === last.num + 1 ? run.get(last) : { next: p.num }); last = p; } }
    items.forEach((x, i) => {
      if (x.type !== 'ol') return;
      const mate = d => { for (let j = i + d; items[j] && items[j].list === x.list; j += d) if (items[j].run || items[j].p) return items[j].run || run.get(items[j].p); return null; };
      x.run = (x.p && run.get(x.p)) || mate(-1) || mate(1) || { next: 1 }; x.num = x.run.next++;
    });
    const plain = g => g.replace(/\\vspace\{[\d.]+\\baselineskip\}\n?/g, ''), starts = items.map((x, i) => !i || !x.list || x.list !== items[i - 1].list);
    const gapOf = i => {  // the space above a paragraph or list: its own, else its neighbours' (without their empty lines)
      if (items[i].p && items[i].p.gapSrc) return items[i].p.gapSrc;
      const near = [...items.slice(0, i).reverse(), ...items.slice(i + 1)].find(x => x.p && x.p.gapSrc);
      return (near && plain(near.p.gapSrc)) || '\\par\\vspace{6pt}\n';
    };
    return items.map((x, i) => {
      const end = x.list && (i === items.length - 1 || starts[i + 1]) ? (x.p && x.p.close) || '\n\\end{itemize}' : '', gap = starts[i] && i ? gapOf(i) : '';
      if (!x.list) return gap + x.tex;
      const mark = `\\item[${x.type === 'ol' ? x.num + '.' : '\\bullet'}]`, lead = x.p && x.p.lead ? x.p.lead.replace(/\\item\[[^\]]*\]/, () => mark) : `\n  ${mark} `;
      return `${gap}${starts[i] ? '\\begin{itemize}' : ''}${lead}${x.tex}${end}`;
    }).join('');
  }

  /* ---------- picture sizes ---------- */
  // from the size the slide was opened with; the width stops where it fills the picture's block, and only a slide's one picture may
  // go on growing in height, to 300pt (raising the height alone would enlarge tall pictures and not wide ones)
  const kMax = pic => pic.width.unit === '\\linewidth' ? 1 : 0.96;
  const boxAt = (pic, pct) => ({ k: Math.min(Math.max(kMax(pic), pic.width.k), Math.round(pic.width.k * pct * 10) / 1000), height: Math.round(pic.height * pct / 100) });
  const maxPct = (pic, onlyPicture) => Math.max(100, Math.floor(100 * kMax(pic) / pic.width.k + 1e-9), onlyPicture ? Math.floor(100 * 300 / pic.height) : 0);
  function picTex(S, pic, box, file) {
    let s = S.slice(pic.start, pic.end);
    if (box) {
      const old = `${pic.width.k === 1 ? '' : pic.width.k}${pic.width.unit}`, wd = `${box.k === 1 ? '' : box.k}${pic.width.unit}`;
      s = s.replace(/width=[\d.]*\\(?:linewidth|textwidth),height=[\d.]+pt/, () => `width=${wd},height=${box.height}pt`);
      if (pic.placeholder) s = s.split(`\\dimexpr ${old}`).join(`\\dimexpr ${wd}`).replace(/>[\d.]+pt\\dtmph=[\d.]+pt/, () => `>${box.height}pt\\dtmph=${box.height}pt`);
    }
    return file ? s.replace(/\{[^{}]+\}$/, () => `{${file}}`) : s;
  }

  // v1.40.0 pictures side by side come out equally tall. The build gives each the same box, but a wide picture stops at the box's width
  // and a tall one at its height, so nuts came out half as tall as the rice beside them. One box for all of them, as high as the widest
  // picture can be in its block. shapeOf(pic) → width / height (0: not known). null: nothing to change, or a shape isn't known.
  const TEXT_PT = 750;  // \textwidth of the slide, measured in compiled slides (751pt)
  function evenBox(parsed, shapeOf) {
    const { pics, tree } = parsed, room = {}; if (pics.length < 2) return null;
    const walk = (list, w) => { for (const n of list) { if (n.type === 'pic') room[n.id] = w; else if (n.type === 'row') n.cols.forEach(c => walk(c.children, w * c.frac)); else if (n.children) walk(n.children, n.type === 'box' ? w - 10 : w); } };
    walk(tree, TEXT_PT);
    const shape = pics.map(p => shapeOf(p) || 0); if (shape.some(s => !(s > 0))) return null;
    const cap = Math.max(...pics.map(p => p.height)), k0 = Math.max(...pics.map(p => p.width.k)), top = Math.max(k0, Math.min(...pics.map(kMax)));
    const fits = Math.min(...pics.map((p, i) => room[p.id] * top / shape[i]));
    const height = Math.floor(Math.min(cap, Math.max(fits, cap * 0.4)));  // a banner doesn't make the others tiny
    const box = { k: Math.min(top, Math.max(k0, Math.ceil(Math.max(...pics.map((p, i) => height * shape[i] / room[p.id])) * 1000) / 1000)), height };
    return pics.every(p => p.width.k === box.k && p.height === height) ? null : box;
  }
  // a built slide's code with the pictures of its rows equally tall: only where every picture of a row has a block of its own
  // (word cards), not pictures stacked beside a text or a word list
  function evenRows(body, shapeOf) {
    const p = parse(body); if (!p.ok) return body;
    const count = list => list.reduce((a, n) => a + (n.type === 'pic' ? 1 : n.type === 'row' ? n.cols.reduce((b, c) => b + count(c.children), 0) : n.children ? count(n.children) : 0), 0);
    const rows = p.tree.filter(n => n.type === 'row').map(n => n.cols.map(c => count(c.children)));
    if (rows.some(r => r.some(c => c > 1)) || !rows.some(r => r.filter(Boolean).length > 1)) return body;
    const box = evenBox(p, shapeOf);
    return box ? write(p, { box: new Map(p.pics.map(x => [x.id, box])) }) : body;
  }

  function write(parsed, edits = {}) {
    const S = parsed.body, cuts = [];
    for (const r of parsed.regions) if (edits.text && edits.text.has(r.id) && !r.locked) cuts.push({ start: r.start, end: r.end, tex: regionTex(r, edits.text.get(r.id)) });
    for (const p of parsed.pics) { const box = edits.box && edits.box.get(p.id), file = edits.file && edits.file.get(p.id); if (box || file) cuts.push({ start: p.start, end: p.end, tex: picTex(S, p, box, file) }); }
    return cuts.sort((a, b) => b.start - a.start || b.end - a.end).reduce((s, c) => s.slice(0, c.start) + c.tex + s.slice(c.end), S);
  }

  window.D2M_LAYOUT = { use, parse, html, write, boxAt, maxPct, evenBox, evenRows };
})();
