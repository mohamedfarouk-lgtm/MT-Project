// Deck → MT v1.41.0: a published question's JSON read into its texts, written back with only the edited texts changed, and changed
// from one type to another. No network and no window here; engine.js's questionEditor draws the form.
//   fields(part) → [{ key, label, html, plain? }]      write(part, Map(key → html), correct?) → part
//   answersOf(part, type) → answers                     changeType(part, type, answers, stem?) → part
(() => {
  const NAMES = { mcq: 'Multiple choice', mrq: 'Multiple response (two or more)', string: 'Short written answer', frq: 'Open written answer', gap: 'Gap fill', ordering: 'Ordering', matching: 'Matching' };
  const TYPES = Object.keys(NAMES);
  const OWN = ['choices', 'correct_answer', 'ai_template_id', 'acceptable_answers', 'guidelines', 'direction', 'items', 'gap_keys'];  // what belongs to a type
  const copy = x => JSON.parse(JSON.stringify(x));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
  const ta = document.createElement('textarea');
  const unesc = s => s.replace(/&(?:#\d+|#x[\da-f]+|\w+);/gi, e => { ta.innerHTML = e; return ta.value; });

  /* ---------- HTML in pieces ---------- */
  // { k: 'tag' | 'text' | 'blank' | 'media', s: the code as it is }. A blank and a picture or audio with its wrapper are one piece each.
  function pieces(html) {
    const raw = String(html || '').match(/<(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+|</g) || [], out = [];
    for (let i = 0; i < raw.length; i++) {
      const s = raw[i], node = /^<span\b/.test(s) && (/\bdata-node-type="([^"]*)"/.exec(s) || [])[1];
      const whole = (tag, k) => { let d = 0, j = i; do { if (new RegExp(`^<${tag}\\b`).test(raw[j])) d++; else if (raw[j] === `</${tag}>`) d--; j++; } while (d && j < raw.length); out.push({ k, s: raw.slice(i, j).join('') }); i = j - 1; };
      if (node === 'blank-line') whole('span', 'blank');
      else if (node === 'image' || node === 'audio') whole('span', 'media');
      else if (/^<audio\b/.test(s)) whole('audio', 'media');
      else if (/^<img\b/.test(s)) out.push({ k: 'media', s });
      else out.push({ k: /^<./.test(s) ? 'tag' : 'text', s });
    }
    return out;
  }
  const segments = html => pieces(html).filter(p => p.k === 'text').map((p, i) => ({ i, text: unesc(p.s) }));
  function setSegments(html, map) {
    let i = -1;
    return pieces(html).map(p => { if (p.k !== 'text') return p.s; i++; return map.has(i) && map.get(i) !== unesc(p.s) ? esc(map.get(i).replace(/\s*\n\s*/g, ' ')) : p.s; }).join('');
  }
  const mark = s => `[${(/\bsrc="([^"]+)"/.exec(s) || [])[1] || (/<audio/.test(s) ? 'audio' : 'picture')}]`;
  const isGap = p => p.k === 'blank' && /data-node-variation="gap"/.test(p.s);
  const plain = html => segments(html).map(s => s.text).join('').replace(/\u00a0/g, ' ').trim();  // words only

  /* ---------- the question text as typed text: ___ is a blank, [file] a picture or audio ---------- */
  function stemText(html) {
    let out = '';
    for (const p of pieces(html)) {
      if (p.k === 'text') out += unesc(p.s).replace(/[\s\u00a0]+/g, ' ');
      else if (p.k === 'blank') out += '___';
      else if (p.k === 'media') out += mark(p.s);
      else if (/^<br\b/.test(p.s) || (/^<p\b/.test(p.s) && out)) out += '\n';
    }
    return out.trim();
  }
  const rtl = s => /[\u0600-\u06ff]/.test(s) && !/[a-z]/i.test(s);
  const open = s => rtl(s) ? '<span dir="rtl">' : '<span>';
  const para = text => `<p>${open(text)}${esc(text)}</span></p>`;
  const blank = type => `<span data-node-type="blank-line" data-node-variation="${type === 'gap' ? 'gap' : 'space'}">&nbsp;</span>`;
  function stemHtml(text, oldHtml, type) {
    const media = pieces(oldHtml).filter(p => p.k === 'media').map(p => ({ s: p.s, m: mark(p.s) }));
    let out = '', tag = '';
    const put = (s, t) => { if (tag !== t) { out += (tag ? '</span>' : '') + t; tag = t; } out += s; };
    const shut = () => { if (tag) out += '</span>'; tag = ''; };
    String(text).trim().split('\n').forEach((line, n) => {
      if (n) put('<br>', tag || open(line));
      for (const bit of line.split(/(_{3,}|\[[^\][]+\])/)) {
        const k = media.findIndex(x => x.m === bit);
        if (/^_{3,}$/.test(bit)) { shut(); out += blank(type); }
        else if (k >= 0) { shut(); out += media.splice(k, 1)[0].s; }
        else if (bit) put(esc(bit), open(line));
      }
    });
    shut();
    return `<p>${out}${media.map(x => x.s).join('')}</p>`;  // a mark that was deleted: its picture or audio stays, at the end
  }
  const blanksFor = (html, type) => pieces(html).map(p => p.k === 'blank' ? p.s.replace(/data-node-variation="[^"]*"/, `data-node-variation="${type === 'gap' ? 'gap' : 'space'}"`) : p.s).join('');
  // a gap question's text with its words in place; the word joins the text beside it, as in published questions
  // (706128129613: no space after the gap in the text, but one in the answer)
  function filled(stem, words) {
    let out = [], last = '', joined = '', n = 0; const stack = [], all = pieces(stem);
    const after = i => { const x = all.slice(i + 1).find(q => !/^<\/?(?:span|b|strong|i|em|u)\b/.test(q.s)); return x && x.k === 'text' ? unesc(x.s)[0] : ''; };
    const before = i => { const x = all.slice(0, i).reverse().find(q => !/^<\/?(?:span|b|strong|i|em|u)\b/.test(q.s)); return x && x.k === 'text' ? unesc(x.s).slice(-1) : ''; };
    for (const [i, p] of all.entries()) {
      if (isGap(p)) {
        const word = words[n++] ?? '', whole = word.length > 2 && !/\p{L}/u.test(before(i)) && /\p{L}/u.test(after(i)), w = esc(word) + (whole ? ' ' : '');
        if (!joined) { if (last) { out.pop(); joined = last; } else { joined = '<span>'; out.push(joined); } }
        out.push(w); continue;
      }
      if (joined) { const j = joined; joined = ''; if (p.s === j) { stack.push(j); last = ''; continue; } out.push('</span>'); }
      last = '';
      if (/^<span\b/.test(p.s) && p.k === 'tag') stack.push(p.s);
      else if (p.s === '</span>') last = stack.pop() || '';
      out.push(p.s);
    }
    if (joined) out.push('</span>');
    return out.join('');
  }

  /* ---------- a part's texts ---------- */
  const L = i => String.fromCharCode(65 + i), choice = p => p.type === 'mcq' || p.type === 'mrq';
  function fields(p) {
    const f = [{ key: 'stem', label: 'Question', html: p.stem || '' }];
    if (choice(p)) (p.choices || []).forEach((c, i) => f.push({ key: `choice:${i}`, label: `Choice ${c.label || L(i)}`, html: c.value }));
    if (p.type === 'string' || p.type === 'frq') (p.acceptable_answers || []).forEach((a, i) => f.push({ key: `answer:${i}`, label: p.type === 'frq' ? 'Model answer' : 'Accepted answer', html: a }));
    if (p.type === 'gap') (p.gap_keys || []).forEach((k, i) => f.push({ key: `key:${i}`, label: k.correct_order ? `Gap ${k.correct_order}` : 'Extra word', html: k.value, plain: true }));
    if (p.type === 'ordering') (p.items || []).forEach((x, i) => f.push({ key: `item:${i}`, label: `Correct place: ${x.correct_order}`, html: x.value }));
    if (p.type === 'matching') for (const s of ['A', 'B']) ((p.items || {})[s] || []).forEach((x, i) => f.push({ key: `${s.toLowerCase()}:${i}`, label: `${s === 'A' ? 'Left' : 'Right'} ${i + 1}`, html: x.value }));
    if (p.explanation) f.push({ key: 'explanation', label: 'Explanation', html: p.explanation });
    return f;
  }
  const gapWords = p => (p.gap_keys || []).filter(k => k.correct_order).sort((a, b) => a.correct_order - b.correct_order).map(k => k.value);
  function write(part, map, correct) {
    const p = copy(part), old = part, get = (k, was) => map.has(k) ? map.get(k) : was;
    p.stem = get('stem', p.stem);
    if (p.explanation) p.explanation = get('explanation', p.explanation);
    if (choice(p)) {
      p.choices.forEach((c, i) => {
        c.value = get(`choice:${i}`, c.value);
        for (const a of [].concat(p.correct_answer || [])) if (a.label === c.label) a.value = c.value;
      });
      if (correct && correct.slice().sort().join() !== p.choices.map((c, i) => c.is_correct ? i : -1).filter(i => i >= 0).join()) {
        p.choices.forEach((c, i) => { c.is_correct = correct.includes(i); });
        const a = p.choices.filter(c => c.is_correct).map(c => ({ label: c.label, value: c.value }));
        p.correct_answer = p.type === 'mrq' ? a : a[0] || null;
      }
    }
    if (p.type === 'string' || p.type === 'frq') p.acceptable_answers = p.acceptable_answers.map((a, i) => {
      const now = get(`answer:${i}`, a);
      if (now !== a) for (const [j, g] of (old.guidelines || []).entries()) if (String(g.student_answer).trim() === plain(a)) p.guidelines[j].student_answer = plain(now);
      return now;
    });
    if (p.type === 'gap') {
      p.gap_keys.forEach((k, i) => { k.value = get(`key:${i}`, k.value); });
      if (p.stem !== old.stem || gapWords(p).join('\n') !== gapWords(old).join('\n')) p.correct_answer = filled(p.stem, gapWords(p));
    }
    if (p.type === 'ordering') p.items.forEach((x, i) => { const now = get(`item:${i}`, x.value); if (now !== x.value) { x.value = now; p.correct_answer[x.correct_order - 1] = now; } });
    if (p.type === 'matching') {
      p.items.A.forEach((x, i) => { x.value = get(`a:${i}`, x.value); }); p.items.B.forEach((x, i) => { x.value = get(`b:${i}`, x.value); });
      const free = p.items.B.map((b, j) => ({ j, i: p.items.A.findIndex(a => a.label === b.matches) }));
      for (const c of p.correct_answer) {
        const k = free.findIndex(f => f.i >= 0 && old.items.A[f.i].value === c.A && old.items.B[f.j].value === c.B); if (k < 0) continue;
        const [f] = free.splice(k, 1); c.A = p.items.A[f.i].value; c.B = p.items.B[f.j].value;
      }
    }
    return p;
  }

  /* ---------- another type ---------- */
  // the same texts always give the same order, and never the right one
  function shuffle(list, val, rightOrder = true) {
    let h = 7; for (const c of list.map(val).join('|')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = n => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return Math.floor(h / 4294967296 * n); }, right = list.map(val).join('\n');
    for (let t = 0; t < 60; t++) {
      const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
      if (!rightOrder || a.map(val).join('\n') !== right) return a;
    }
    return [...list.slice(1), ...list.slice(0, 1)];
  }
  const values = p => choice(p) ? (p.choices || []).map(c => c.value) : p.type === 'matching' ? [...p.items.A, ...p.items.B].map(x => x.value) : p.type === 'ordering' ? p.items.map(x => x.value) : p.acceptable_answers || [];
  function changeType(part, type, answers, stem) {
    const p = copy(part), rest = {}, was = new Map(values(p).map(v => [stemText(v), v]));
    const html = t => was.get(t.trim()) || para(t.trim());  // a text that was there keeps its bold or picture
    for (const k of Object.keys(p)) if (!OWN.includes(k) && !['n', 'type', 'stem'].includes(k)) rest[k] = p[k];
    const r = { n: p.n, type, stem: blanksFor(stem === undefined ? p.stem : stem, type) }, texts = answers.texts || [];
    if (type === 'mcq' || type === 'mrq') {
      r.choices = texts.map((t, i) => ({ label: L(i), value: html(t), is_correct: (answers.correct || []).includes(i) }));
      const a = r.choices.filter(c => c.is_correct).map(c => ({ label: c.label, value: c.value }));
      r.correct_answer = type === 'mrq' ? a : a[0] || null;
      if (type === 'mcq' && a.length > 1) r.correct_answer = a[0];
    } else if (type === 'string' || type === 'frq') {
      r.ai_template_id = type === 'string' ? '810101820742' : '360195767417';
      r.acceptable_answers = texts.map(html);
      if (type === 'string') {  // answers that stay keep their mark and comment, and marked answers that are not accepted ones stay too
        const old = p.type === 'string' ? p.guidelines || [] : [], now = texts.map(t => t.trim()), gone = (p.type === 'string' ? p.acceptable_answers || [] : []).map(plain).filter(t => !now.includes(t)), key = g => String(g.student_answer).trim();
        const kept = old.filter(g => !gone.includes(key(g))), best = Math.max(0, ...old.map(g => +g.mark || 0)) || 1;
        r.guidelines = [...kept, ...now.filter(t => !kept.some(g => key(g) === t)).map(t => ({ student_answer: t, mark: best, comment: 'Correct answer.' }))];
      }
    } else if (type === 'gap') {
      const words = [...texts.map((t, i) => ({ value: t.trim(), correct_order: i + 1 })), ...(answers.extra || []).map(t => ({ value: t.trim() }))];
      r.gap_keys = shuffle(words, w => w.value, false).map((w, i) => ({ value: w.value, display_order: i + 1, ...(w.correct_order ? { correct_order: w.correct_order } : {}) }));
      r.correct_answer = filled(r.stem, texts.map(t => t.trim()));
    } else if (type === 'ordering') {
      r.direction = 'horizontal'; r.correct_answer = texts.map(html);
      r.items = shuffle(r.correct_answer.map((value, i) => ({ value, k: i + 1 })), x => x.value).map((x, i) => ({ value: x.value, display_order: i + 1, correct_order: x.k }));
    } else if (type === 'matching') {
      const pairs = (answers.pairs || []).map(([a, b], i) => ({ a: html(a), b: html(b), k: i + 1 }));
      r.items = { A: pairs.map(x => ({ value: x.a, label: `A${x.k}` })), B: shuffle(pairs, x => x.b).map((x, i) => ({ value: x.b, label: `B${i + 1}`, matches: `A${x.k}` })) };
      r.correct_answer = pairs.map(x => ({ A: x.a, B: x.b }));
    } else throw new Error(`${type} is not a type this window knows`);
    return { ...r, ...rest };
  }
  // what the question already has, for the boxes of another type
  function answersOf(p, type) {
    const words = v => plain(v), clean = l => l.filter(t => t && !/^\[.*\]$/.test(t));
    let right = [], wrong = [], all = null;
    if (choice(p)) { all = p.choices.map(c => stemText(c.value)); right = all.filter((t, i) => p.choices[i].is_correct); wrong = all.filter((t, i) => !p.choices[i].is_correct); }
    else if (p.type === 'string' || p.type === 'frq') right = p.acceptable_answers.map(words);
    else if (p.type === 'gap') { right = gapWords(p); wrong = p.gap_keys.filter(k => !k.correct_order).map(k => k.value); }
    else if (p.type === 'ordering') { const t = p.correct_answer.map(words); if (type === 'ordering') return { texts: t }; right = type === 'gap' ? [] : [t.join(/letter/i.test(plain(p.stem)) || t.every(x => x.length === 1) ? '' : ' ')]; }
    if (type === 'mcq' || type === 'mrq') {
      if (all) { const c = p.choices.map((x, i) => x.is_correct ? i : -1).filter(i => i >= 0); return { texts: all, correct: type === 'mcq' && c.length > 1 ? [] : c }; }
      return { texts: [...right, ...wrong], correct: type === 'mrq' ? right.map((t, i) => i) : right.length === 1 ? [0] : [] };
    }
    if (type === 'gap') return { texts: clean(right), extra: clean(wrong) };
    if (type === 'ordering') { const t = (p.type === 'string' || p.type === 'frq') && right[0] ? right[0].split(/\s+/) : []; return { texts: t.length > 2 ? t : [] }; }
    if (type === 'matching') return { pairs: p.type === 'matching' ? p.items.A.map(a => [stemText(a.value), stemText((p.items.B.find(b => b.matches === a.label) || {}).value)]) : [] };
    return { texts: clean(right) };
  }

  /* ---------- shown to a person ---------- */
  // The question's HTML with only its plain tags kept (what is stored can't run anything here); each text numbered as in segments()
  function draw(html, { edit = false, src = n => n } = {}) {
    const at = s => esc(s).replace(/"/g, '&quot;'); let i = 0, skip = '';
    return pieces(html).map(p => {
      const [, end, tag] = /^<(\/?)([a-z][a-z0-9]*)/i.exec(p.s) || [], t = (tag || '').toLowerCase();
      if (p.k === 'text') { const n = i++; return skip ? '' : `<span class="q-seg" data-seg="${n}"${edit ? ' contenteditable="true" spellcheck="true"' : ''}>${esc(unesc(p.s))}</span>`; }
      if (skip) { if (end && t === skip) skip = ''; return ''; }
      if (p.k === 'blank') return '<span class="bl"></span>';
      if (p.k === 'media') { const u = (/\bsrc="([^"]+)"/.exec(p.s) || [])[1] || ''; return /<audio/.test(p.s) ? `<audio controls preload="none" src="${at(src(unesc(u)))}"></audio>` : `<img alt="${at(unesc((/\balt="([^"]*)"/.exec(p.s) || [])[1] || ''))}" src="${at(src(unesc(u)))}">`; }
      if (t === 'script' || t === 'style') { if (!end) skip = t; return ''; }
      if (!/^(p|br|div|span|b|strong|i|em|u|sub|sup|ul|ol|li)$/.test(t)) return '';
      return end ? `</${t}>` : `<${t}${/\bdir="rtl"/.test(p.s) ? ' dir="rtl"' : ''}>`;
    }).join('');
  }
  function answerLine(p) {
    const a = answersOf(p, p.type);
    if (choice(p)) return a.texts.map((t, i) => (p.choices[i].is_correct ? '✓ ' : '') + t).join(' / ');
    if (p.type === 'gap') return a.texts.join(', ') + (a.extra.length ? ` (extra: ${a.extra.join(', ')})` : '');
    if (p.type === 'matching') return a.pairs.map(x => x.join(' – ')).join(' / ');
    return a.texts.join(p.type === 'ordering' ? ' | ' : ' / ');
  }
  // what was changed, for the person who corrects the deck → [{ where, from, to }]
  function changes(a, b) {
    const out = [], line = h => stemText(h).replace(/\s+/g, ' '), put = (where, from, to) => { if (from !== to) out.push({ where, from, to }); };
    if (a.statement !== b.statement) {
      const x = segments(a.statement), y = segments(b.statement);
      if (x.length === y.length) x.forEach((s, i) => put('Passage', s.text.trim(), y[i].text.trim())); else put('Passage', line(a.statement), line(b.statement));
    }
    b.parts.forEach((q, i) => {
      const p = a.parts[i], w = t => b.parts.length > 1 ? `Part ${i + 1}, ${t.toLowerCase()}` : t; if (!p) return;
      put(w('Type'), NAMES[p.type] || p.type, NAMES[q.type] || q.type);
      put(w('Question'), line(p.stem), line(q.stem));
      if (NAMES[p.type] && NAMES[q.type]) put(w('Answers'), answerLine(p), answerLine(q));
      put(w('Explanation'), line(p.explanation), line(q.explanation));
    });
    return out;
  }

  /* ---------- checks ---------- */
  function partProblems(p) {
    const out = [], empty = v => !stemText(v), key = v => stemText(v).replace(/\s+/g, ' '), twice = l => l.map(key).find((t, i, a) => t && a.indexOf(t) !== i);
    if (!plain(p.stem) && !pieces(p.stem).some(x => x.k === 'media')) out.push('The question has no text.');
    if (choice(p)) {
      const v = p.choices.map(c => c.value), n = p.choices.filter(c => c.is_correct).length;
      if (v.length < 2) out.push('It needs at least two choices.');
      if (v.some(empty)) out.push('A choice is empty.');
      if (twice(v)) out.push(`Two choices are the same: “${twice(v)}”.`);
      if (p.type === 'mcq' && n !== 1) out.push(n ? 'Only one choice can be correct.' : 'Pick the correct choice.');
      if (p.type === 'mrq' && n < 2) out.push('Pick two or more correct choices.');
    }
    if (p.type === 'string' || p.type === 'frq') { if (!p.acceptable_answers.length) out.push('It needs an accepted answer.'); else if (p.acceptable_answers.some(empty)) out.push('An accepted answer is empty.'); }
    if (p.type === 'gap') {
      const gaps = pieces(p.stem).filter(isGap).length, words = gapWords(p).length;
      if (p.gap_keys.some(k => !String(k.value).trim())) out.push('A word is empty.');
      if (!gaps) out.push('The text has no gap: type ___ where a word is missing.');
      else if (gaps !== words) out.push(`The text has ${gaps} gap${gaps > 1 ? 's' : ''} and there ${words === 1 ? 'is 1 word' : `are ${words} words`} for ${gaps > 1 ? 'them' : 'it'}.`);
    }
    if (p.type === 'ordering') {
      const v = p.items.map(x => x.value);
      if (v.length < 3) out.push('It needs at least three items.');
      else if (v.join('\n') === p.correct_answer.join('\n')) out.push('The items are already shown in the right order.');
      if (v.some(empty)) out.push('An item is empty.');
    }
    if (p.type === 'matching') {
      const { A, B } = p.items;
      if (A.length < 2) out.push('It needs at least two pairs.');
      if ([...A, ...B].some(x => empty(x.value))) out.push('One side of a pair is empty.');
      if (twice(A.map(x => x.value))) out.push(`Two items on the left are the same: “${twice(A.map(x => x.value))}”.`);
    }
    return out;
  }
  const check = c => c.parts.flatMap((p, i) => partProblems(p).map(t => (c.parts.length > 1 ? `Part ${i + 1}: ` : '') + t));
  function cannotEdit(c) {
    const other = c.parts.find(p => !TYPES.includes(p.type)); if (other) return `type ${other.type} is not supported here`;
    const s = [c.statement || '', ...c.parts.flatMap(p => fields(p).map(f => f.html))].join(' ');
    if (/<math|data-node-type="[^"]*(?:math|latex|formula|equation)|\\\(|\$\$/i.test(s)) return 'it has a formula';
    if (/<table\b/i.test(s)) return 'it has a table';
    const node = [...s.matchAll(/data-node-type="([^"]*)"/g)].map(m => m[1]).find(t => !['blank-line', 'image', 'audio'].includes(t));
    return node ? `it has something this window does not know (${node})` : '';
  }
  const hasSound = (c, assets = []) => /<audio\b/.test(JSON.stringify(c)) || assets.some(a => /_(?:introduction|hint|explanation)\.mp3$/i.test(a));

  /* ---------- the same question? ---------- */
  function same(a, b, { anyChoiceOrder = false } = {}) {
    const norm = v => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(k => v[k] !== null && v[k] !== undefined).sort().map(k => [k, norm(v[k])])) : typeof v === 'string' ? v.replace(/&nbsp;/g, '\u00a0') : v;
    const loose = c => ({ ...c, parts: c.parts.map(p => !choice(p) ? p : { ...p, choices: (p.choices || []).map(x => ({ ...x, label: '' })).sort((x, y) => x.value < y.value ? -1 : 1), correct_answer: [].concat(p.correct_answer || []).map(x => x.value).sort() }) });
    const s = c => JSON.stringify(norm(anyChoiceOrder ? loose(c) : c));
    return s(a) === s(b);
  }

  // the same to a reader: words, types, pictures and answers, whatever the markup or the order the choices are shown in
  function looksSame(a, b) {
    if (a.parts.length !== b.parts.length) return false;
    const loose = c => ({ ...c, parts: c.parts.map(p => choice(p) && p.choices ? { ...p, choices: p.choices.slice().sort((x, y) => stemText(x.value) < stemText(y.value) ? -1 : 1) } : p) });
    try { return !changes(loose(a), loose(b)).length; }
    catch (e) { return a.parts.every((p, i) => p.type === b.parts[i].type && stemText(p.stem) === stemText(b.parts[i].stem)); }  // a part without its answers
  }

  window.D2M_QUESTION = { TYPES, NAMES, draw, changes, segments, setSegments, plain, stemText, stemHtml, fields, write, changeType, answersOf, check, cannotEdit, hasSound, same, looksSame };
})();
