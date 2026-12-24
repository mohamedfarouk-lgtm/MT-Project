// Deck → MT, “Build on this PC”: the tutors' PDF, {sid}_slides_and_questions.pdf. No page and no network here; engine.js calls it (window.D2MTutors).
// The same pages as the Session tool's “Download pdf”: every slide with its teacher note, every question part with its answer, ID and role.
(() => {
  // one part of a question as the Session tool's preview gives it: the shared text, and that part alone, numbered 1
  const onePart = (content, part) => { const p = content && content.parts && content.parts[part - 1]; return p ? { ...content, parts: [{ ...p, n: 1 }] } : null; };
  // the question that was drawn is the one this build's package was checked with
  function sameQuestion(kept, part, drawn) {
    const a = onePart(kept, part), b = onePart(drawn && drawn.content, 1), rest = (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p < q ? -1 : 1)) : x);
    return !!a && !!b && drawn.content.parts.length === 1 && JSON.stringify(a, rest) === JSON.stringify(b, rest);
  }
  // What is said in a question's audio: the Session tool prints it as a teacher note. A text shared by the parts belongs to the first one.
  function transcripts(content, part) {
    const one = onePart(content, part); if (!one) return [];
    return [part === 1 ? one.statement : '', one.parts[0].stem].flatMap(html => [...new DOMParser().parseFromString(String(html || ''), 'text/html').querySelectorAll('audio[data-transcript]')].map(a => a.getAttribute('data-transcript').trim())).filter(Boolean);
  }

  // The pages, from the package's own XML. entries: the deck's slides and question parts [{ id, role, notes, n }] (id: slide ID, question ID or
  // question ID with its part); contents: question ID → its words in QMS. Throws when the deck and the XML don't have the same.
  function pages(xml, given, contents) {
    const roleOf = t => String(t || '').trim().toLowerCase().replace(/[\s-]+/g, '_'), entries = given.map(e => ({ ...e, role: roleOf(e.role) }));
    const doc = new DOMParser().parseFromString(xml, 'application/xml'), left = new Set(entries), seen = new Set(), twice = new Set(), wrong = [], out = [];
    const find = (id, role, sheet) => {  // the same question may be there twice: first the entry of this role and place, one not used yet
      const rank = e => (left.has(e) ? 0 : 4) + (role ? e.role === role ? 0 : 2 : 0) + (/^(practice|checkpoint)$/.test(e.role) === sheet ? 0 : 1);
      const e = entries.filter(x => x.id === id).sort((a, b) => rank(a) - rank(b))[0]; left.delete(e); return e;
    };
    const last = base => { const parts = entries.filter(e => e.id.startsWith(base + '.')).sort((a, b) => a.id < b.id ? 1 : -1); return parts[0]; };  // a part the deck doesn't list has the last listed one's role, as in the package
    for (const el of doc.querySelectorAll('slide, question')) {
      const q = el.getAttribute('question_id'), sheet = el.tagName === 'question';
      if (!q) {
        const id = el.getAttribute('slide_id'), e = find(id); if (!e) { wrong.push(`Slide ${id} is in the package but not in the deck.`); continue; }
        out.push({ key: id, kind: 'slide', id, note: String(e.notes || '').trim(), n: e.n }); continue;
      }
      const [base, nn = '01'] = q.split('.'), part = +nn, key = `${base}.${String(part).padStart(2, '0')}`, several = +(el.getAttribute('number_of_parts') || 1) > 1, live = roleOf(el.getAttribute('slide_role'));
      if (several && seen.has(key)) { twice.add(base); continue; } seen.add(key);
      const own = find(key, live, sheet), e = own || find(base, live, sheet) || last(base), content = contents.get(base);
      if (!e) { wrong.push(`Question ${key} is in the package but not in the deck.`); continue; }
      if (!onePart(content, part)) { wrong.push(`Question ${key} (slide ${e.n}): its words could not be read from QMS.`); continue; }
      const tidy = t => String(t || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).join('\n'), note = own || (e.id === base && part === 1) ? tidy(e.notes) : '';
      const said = transcripts(content, part).map(tidy).filter(t => !`\n${note}\n`.includes(`\n${t}\n`));  // not again when the writer wrote it too
      out.push({ key, kind: 'question', id: base, part, label: several ? key : base, role: live || e.role, note: [note, ...said].filter(Boolean).join('\n'), n: e.n });
    }
    for (const base of twice) wrong.push(`Question ${base} (slide ${(entries.find(e => e.id.split('.')[0] === base) || {}).n}) has several parts and is in the session more than once: its notes and roles can't be told apart here. Take the PDF of this session from the Session tool.`);
    for (const e of left) if (!twice.has(e.id.split('.')[0])) wrong.push(`${e.role ? 'Question' : 'Slide'} ${e.id} (slide ${e.n}) is in the deck but not in the package.`);
    if (wrong.length) throw new Error(wrong.join(' '));
    return out;
  }

  /* the notes and labels: one LaTeX document, each on its own page, for the helper's compiler. Its measures are the Session tool's own (points). */
  const ROLES = { example: ['Example', '.909804,.952941,.988235', '.180392,.490196,.768627'], interactive_example: ['Interactive example', '.94902,.917647,.988235', '.478431,.282353,.768627'],
    practice: ['Practice', '.901961,.968627,.933333', '.117647,.568627,.360784'], checkpoint: ['Checkpoint', '.901961,.968627,.933333', '.117647,.568627,.360784'] };
  // \DMpage{height}{name}{content}: an 800 pt wide yellow page; its name is in the PDF page itself, so nothing is put on a wrong page.
  // \note: LaTeX counts the lines. At most two → the band (120 high); more → pages of 11 lines of its own. \DMat{x}{y}: a box with its baseline there.
  const HEAD = String.raw`\documentclass{minimal}
\usepackage{fontspec,xcolor}
\directlua{luaotfload.add_fallback("d2mnote",{"NagwaMath.otf:mode=node;","NotoColorEmoji.ttf:mode=harf;"})luaotfload.add_fallback("d2marabic",{"Noto-Regular.ttf:mode=harf;","NagwaMath.otf:mode=node;","NotoColorEmoji.ttf:mode=harf;"})}
\newfontfamily\DMfont{Noto-Regular.ttf}[Renderer=HarfBuzz,RawFeature={fallback=d2mnote}]
\newfontfamily\DMarabic{DroidArabicNaskhRegular.ttf}[Renderer=HarfBuzz,Script=Arabic,RawFeature={fallback=d2marabic}]
\definecolor{D2Mback}{rgb}{1,.972549,.882353}\definecolor{D2Mbar}{rgb}{.85098,.466667,.0235294}\definecolor{D2Mhead}{rgb}{.572549,.25098,.054902}\definecolor{D2Mtext}{rgb}{.117647,.160784,.231373}
\hoffset=-1in\voffset=-1in\parindent=0pt\parskip=0pt\maxdepth=\maxdimen\splitmaxdepth=\maxdimen\splittopskip=22bp
\widowpenalty=0\clubpenalty=0\brokenpenalty=0\interlinepenalty=0\hbadness=10000\vbadness=10000\hfuzz=\maxdimen\vfuzz=\maxdimen
\newbox\DMnote\newbox\DMpart\newbox\DMid\newbox\DMrole\newdimen\DMleft\newdimen\DMall
\def\AR#1{{\DMarabic\textdir TRT #1}}\def\LR#1{{\textdir TLT #1}}\def\EN#1{{\textdir TLT\DMfont #1}}\def\DMbreak{\penalty500 }
\def\DMsize#1#2{\DMfont\fontsize{#1}{#2}\selectfont\lineskiplimit=-\maxdimen}
\long\def\DMat#1#2#3{\vbox to 0pt{\kern#2\vbox to 0pt{\vss\hbox to 0pt{\kern#1#3\hss}}\vss}}
\long\def\DMship#1#2#3#4{\pagewidth=#1\pageheight=#2\pdfvariable pageattr{/D2M (#3)}\shipout\vbox to #2{\offinterlineskip#4\vss}}
\long\def\DMpage#1#2#3{\DMship{800bp}{#1}{#2}{\DMat{0pt}{#1}{\color{D2Mback}\vrule width 800bp height #1}\DMat{0pt}{3bp}{\color{D2Mbar}\vrule width 800bp height 3bp}#3}}
\long\def\note#1#2{\setbox\DMnote\vtop{\hsize=783bp\DMsize{12bp}{25.2bp}\raggedright\noindent#2\par}%
  \ifdim\dp\DMnote<40bp
    \DMpage{120bp}{note:#1}{\DMat{10.8bp}{24.7bp}{\DMsize{13bp}{13bp}\color{D2Mhead}Teacher note}\DMat{10.8bp}{52.6bp}{\color{D2Mtext}\box\DMnote}}%
  \else
    \setbox\DMnote\vbox{\hsize=741bp\DMsize{22bp}{47.9bp}\raggedright\noindent\vrule width 0pt height 22bp depth 0pt#2\par}%
    \loop\setbox\DMpart\vsplit\DMnote to 501bp
      \DMpage{600bp}{note:#1}{\DMat{27.6bp}{44.7bp}{\DMsize{16bp}{16bp}\color{D2Mhead}Teacher note}\DMat{27.6bp}{63.1bp}{\color{D2Mtext}\vtop{\kern0pt\unvbox\DMpart}}}%
    \ifvoid\DMnote\else\repeat
  \fi}
\def\DMidsize#1.#2.#3\end{\ifx\relax#2\relax23.5bp\else21.5bp\fi}
\def\label#1#2#3#4#5{\setbox\DMid\hbox{\DMsize{\DMidsize#2..\end}{24bp}#2}\setbox\DMrole\hbox{\DMsize{23.5bp}{24bp}#3}%
  \DMleft=\dimexpr\wd\DMid+44bp\relax\DMall=\dimexpr\DMleft+\wd\DMrole+44bp\relax
  \DMship{\DMall}{55bp}{label:#1}{\DMat{0pt}{55bp}{\color[rgb]{#5}\vrule width \DMall height 55bp}\DMat{2bp}{53bp}{\color[rgb]{#4}\vrule width \dimexpr\DMleft-4bp\relax height 51bp}%
    \DMat{22bp}{32bp}{\color[rgb]{#5}\box\DMid}\DMat{\dimexpr\DMleft+22bp\relax}{32bp}{\color{white}\box\DMrole}}}
\begin{document}
`;
  const texLetters = s => s.replace(/[\\&%$#_{}~^]/g, c => ({ '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' }[c] || '\\' + c));
  // Signs written as several letters that are one emoji (a keycap, a family, a flag, a skin colour) go to the emoji font together
  const EMOJI = /([0-9#*]\ufe0f?\u20e3|\p{RI}\p{RI}|\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(?:\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)+|\p{Extended_Pictographic}\p{Emoji_Modifier})/u;
  // a word over 30 letters may be broken: at the marks of an address, or anywhere if it must
  const word = x => { const c = [...x]; return c.length <= 30 ? texLetters(x) : c.map((l, i) => texLetters(l) + (i === c.length - 1 || /\p{M}/u.test(c[i + 1]) ? '' : /[/.?&=_-]/.test(l) ? '\\allowbreak{}' : '\\DMbreak{}')).join(''); };
  const plain = t => t.split(EMOJI).map((x, i) => i % 2 ? `\\EM{${texLetters(x)}}` : x.replace(/[\u200d\ufe0e\ufe0f]/g, '').split(' ').map(word).join(' ')).join('');
  // Arabic runs from right to left; the marks between two Arabic words belong to them, numbers and English words in it keep their order.
  // A line that begins with an Arabic letter is an Arabic line.
  const AR = '[\\u0600-\\u065f\\u066a-\\u06ff\\u0750-\\u077f\\u08a0-\\u08ff\\ufb50-\\ufdff\\ufe70-\\ufefc]', DIGITS = '\\d\\u0660-\\u0669', ARABIC = new RegExp(`(${AR}+(?:[\\s${DIGITS}.,:;!?"'“”‘’()«»–—-]+${AR}+)*)`), LEFT = new RegExp(`([A-Za-z${DIGITS}]+(?:[ .,:'’/&_-]*[A-Za-z${DIGITS}]+)*)`);
  const arabic = t => `\\AR{${t.split(LEFT).map((x, i) => i % 2 ? `\\${/[A-Za-z]/.test(x) ? 'EN' : 'LR'}{${plain(x)}}` : plain(x)).join('')}}`;
  const line = l => new RegExp(`^[^\\p{L}]*${AR}`, 'u').test(l) ? arabic(l) : l.split(ARABIC).map((x, i) => i % 2 ? arabic(x) : plain(x)).join('');
  const noteText = t => String(t).replace(/[\u00ad\u200b\u200c\u200e\u200f\u202a-\u202e\u2060\ufeff]/g, '').split(/[\n\v\f\r\u2028\u2029]+/).map(l => l.replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean).map(line).join('\\par\n');
  // list: pages(). Page k's note and label are named note:k and label:k. '' when there is nothing to make
  function notesTex(list) {
    const body = list.flatMap((p, k) => {
      const role = p.kind === 'question' && ROLES[p.role]; if (p.kind === 'question' && !role) throw new Error(`Question ${p.label} (slide ${p.n}) has no known role (“${p.role || ''}”).`);
      return [p.note && `\\note{${k}}{${noteText(p.note)}}`, role && `\\label{${k}}{${p.label}}{${role[0]}}{${role[1]}}{${role[2]}}`].filter(Boolean);
    });
    const all = body.join('\n'), emoji = all.includes('\\EM{') ? '\\newfontfamily\\DMemoji{NotoColorEmoji.ttf}[Renderer=HarfBuzz]\\def\\EM#1{{\\DMemoji #1}}\n' : '';  // only when needed: the font is a large one
    return all ? `${HEAD}${emoji}${all}\n\\end{document}\n` : '';
  }
  // the helper's “The font has no ✗ (U+2717)”: which slides' notes have that letter
  const missing = (list, warnings) => (warnings || []).map(w => {
    const m = /U\+([0-9A-F]{4,6})/i.exec(w), c = m && String.fromCodePoint(parseInt(m[1], 16)), at = c ? [...new Set(list.filter(p => (p.note || '').includes(c)).map(p => p.n))].sort((a, b) => a - b) : [];
    return at.length ? `Slide${at.length > 1 ? 's' : ''} ${at.join(', ')}: the teacher note has “${c}” (U+${m[1]}), which the font doesn't have.` : w;
  });

  // The PDF. slides: Map(slide ID → { pdf }), the zip's own; drawn: Map(key → { png, width, height }); notesPdf: notesTex() compiled.
  // → { pdf, problems, count }. Everything has its page and every page was asked for, or there is no PDF.
  const W = 800, H = 600, BAND = 120, SMALL = 0.8;  // with a note in the band, the page above it is at 0.8, centred
  async function assemble({ pages: list, slides, drawn, notesPdf }) {
    const { PDFDocument, PDFName } = window.PDFLib, problems = [], pdf = await PDFDocument.create(), name = p => p.kind === 'slide' ? `slide ${p.n}` : `question ${p.label} (slide ${p.n})`;
    const extra = new Map(), src = notesPdf ? await PDFDocument.load(notesPdf) : null;  // “note:3” → its pages
    if (src) src.getPages().forEach((pg, i) => { const v = pg.node.get(PDFName.of('D2M')), k = v ? v.decodeText() : `page ${i + 1}`; extra.set(k, [...(extra.get(k) || []), { i, height: pg.getHeight() }]); });
    const parts = src ? await pdf.embedPdf(src, src.getPageIndices()) : [], slidePages = new Map(), pictures = new Map(), plan = [];
    const wanted = new Set(list.filter(p => p.kind === 'slide').map(p => p.key)); for (const id of slides.keys()) if (!wanted.has(id)) problems.push(`Slide ${id} was made but is not in the list of pages.`);
    for (const [k, p] of list.entries()) {
      const mine = extra.get(`note:${k}`) || [], label = extra.get(`label:${k}`) || []; extra.delete(`note:${k}`); extra.delete(`label:${k}`);
      if (p.note ? !mine.length || (mine.length > 1 && mine.some(x => x.height < H - 1)) : mine.length) problems.push(p.note ? `The teacher note of ${name(p)} did not come out.` : `The teacher note of ${name(p)} was not asked for.`);
      if (p.kind === 'question') { if (label.length !== 1) problems.push(`The label of ${name(p)} did not come out.`); if (!drawn.has(p.key)) problems.push(`The picture of ${name(p)} is missing.`); }
      else if (!slides.has(p.key)) problems.push(`The PDF of ${name(p)} is missing.`);
      else if (!slidePages.has(p.key)) { const one = await PDFDocument.load(slides.get(p.key).pdf), n = one.getPageCount(); if (n !== 1) problems.push(`The PDF of ${name(p)} has ${n} pages.`); else slidePages.set(p.key, one); }
      plan.push({ p, k, mine, label: label[0] });
    }
    for (const k of extra.keys()) problems.push(`A page of the notes was not asked for (${k}).`);
    const count = { slides: list.filter(p => p.kind === 'slide').length, questions: list.filter(p => p.kind === 'question').length, notes: list.filter(p => p.note).length, pages: 0 };
    if (problems.length) return { pdf: null, problems, count };
    for (const { p, mine, label } of plan) {
      const band = mine.length === 1 && mine[0].height < H - 1, f = band ? SMALL : 1, left = band ? (W - W * f) / 2 : 0, low = band ? BAND : 0;
      if (p.kind === 'slide') {
        const one = slidePages.get(p.key), { width, height } = one.getPage(0).getSize(), fit = Math.min(W / width, H / height);
        if (!band && width === W && height === H) pdf.addPage((await pdf.copyPages(one, [0]))[0]);  // as it is
        else { const [x] = await pdf.embedPdf(one, [0]), s = fit * f; pdf.addPage([W, H]).drawPage(x, { x: left + (W - width * fit) / 2 * f, y: low + (H - height * fit) / 2 * f, xScale: s, yScale: s }); }
      } else {
        const d = drawn.get(p.key), fit = Math.min(752 / d.width, 552 / d.height), wide = d.width * fit, high = d.height * fit, k = wide / 736, page = pdf.addPage([W, H]), tag = parts[label.i];
        if (!pictures.has(p.key)) try { pictures.set(p.key, await pdf.embedPng(d.png)); } catch (e) { problems.push(`The picture of ${name(p)} can't be read.`); continue; }
        page.drawImage(pictures.get(p.key), { x: left + (W - wide) / 2 * f, y: low + (H - high) / 2 * f, width: wide * f, height: high * f });
        page.drawPage(tag, { x: left + ((W + wide) / 2 - tag.width * k) * f, y: low + ((H + high) / 2 - tag.height * k) * f, xScale: k * f, yScale: k * f });
      }
      const last = pdf.getPage(pdf.getPageCount() - 1), whole = { x: 0, y: 0, xScale: 1, yScale: 1 };
      if (band) last.drawPage(parts[mine[0].i], whole); else for (const m of mine) pdf.addPage([W, H]).drawPage(parts[m.i], whole);
    }
    if (problems.length) return { pdf: null, problems, count };
    count.pages = pdf.getPageCount();
    return { pdf: await pdf.save(), problems, count };
  }

  window.D2MTutors = { pages, transcripts, sameQuestion, notesTex, missing, assemble };
})();
