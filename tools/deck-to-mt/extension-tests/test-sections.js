// The signed-in Questions tool gives a section's question_ids as an empty list; QMS gives the full list. Checks that "Validate"
// on a real English MT package then reports no false "NOT in section.question_ids", and still reports a question that really
// belongs to another section. The simulated tools answer from the package's own XML, in the layouts seen in Chrome (2026-12-03).
//   node test-sections.js
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const ext = process.env.EXT || path.join(__dirname, '../extension');  // EXT=<dir>: another version
const ZIP = path.join(__dirname, '../../mt-validation/data/input/issue/356173580860_mt.zip');
const zipBytes = fs.readFileSync(ZIP);
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };

async function xmlInfo() {  // sections, their questions (base id → types, parts) and the metasession attributes, from the package XML
  const JSZip = require(path.join(__dirname, '../mmt/node_modules/jszip'));
  const z = await JSZip.loadAsync(zipBytes); const name = Object.keys(z.files).find(f => /^\d{12}\.xml$/.test(f));
  const doc = new JSDOM(await z.file(name).async('string'), { contentType: 'text/xml' }).window.document;
  const root = doc.documentElement, meta = {}; for (const a of root.attributes) meta[a.name] = a.value;
  const qs = {};
  for (const sec of doc.getElementsByTagName('section')) for (const q of sec.querySelectorAll('[question_id]')) {
    const [base, part] = q.getAttribute('question_id').split('.');
    const e = qs[base] = qs[base] || { section: sec.getAttribute('section_id'), types: [], parts: +(q.getAttribute('number_of_parts') || 1) };
    e.types[(+part || 1) - 1] = q.getAttribute('question_type') || 'mcq';
  }
  const titles = {}; for (const sec of doc.getElementsByTagName('section')) { const t = [...sec.children].find(c => c.tagName === 'section_title'); titles[sec.getAttribute('section_id')] = t ? t.textContent.trim() : ''; }
  return { meta, qs, titles, sections: [...doc.getElementsByTagName('section')].map(s => s.getAttribute('section_id')) };
}

async function validate(info, wrongQ) {
  const dom = new JSDOM('<!DOCTYPE html><html><head></head><body></body></html>', { url: 'https://beta-content-tools.nagwa.com/session-authoring-tool/', runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window, M = info.meta;
  const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'content-type': 'application/json' } });
  w.fetch = async (u) => {
    const p = new URL(String(u), 'https://beta-content-tools.nagwa.com').pathname + new URL(String(u), 'https://beta-content-tools.nagwa.com').search;
    let m;
    if (/session-metadata/.test(p)) return json({ adminMetadata: { metasession_id: M.metasession_id, metasession_number: M.metasession_number, metaclass_id: M.metaclass_id, metasession_type: 'Full Curriculum', course_type: 'Full Curriculum', metasession_title: '', language: M.language, country: M.country, subject: M.subject, subject_id: '603128185835', grade: M.grade, grade_id: '195136132631', term: M.term, season: M.season, academic_year: M.academic_year } });
    if ((m = p.match(/fetch-section\/(\d{12})/))) return json({ data: { section_id: m[1], section_title: info.titles[m[1]] || '', subject_id: '603128185835', subject_name: M.subject, subject_language_iso_code: M.language, term_code: 't' + M.term, grade_id: '195136132631', grade_url_text: M.grade, country_iso_code: M.country, question_ids: [] } });
    if ((m = p.match(/fetch-parent-question\/(\d{12})/))) { const q = info.qs[m[1]]; if (!q) return json({ error: 'not found' }, 404);
      return json({ question_id: m[1], parent_id: m[1], language_code: M.language, language: M.language, country_code: M.country, country: M.country, subject: M.subject, subject_id: '603128185835', grade: M.grade, grade_id: '195136132631', section_id: m[1] === wrongQ ? '111111111111' : q.section, number_of_parts: q.parts, type: q.types }); }
    return json({}, 200);
  };
  Object.assign(w, { Response, Blob, DecompressionStream, TextDecoder, TextEncoder, ReadableStream, AbortController });
  if (!w.crypto || !w.crypto.randomUUID) Object.defineProperty(w, 'crypto', { value: globalThis.crypto, configurable: true });
  w.setImmediate = setImmediate; const rst = setTimeout; w.setTimeout = (f, ms, ...a) => rst(f, 0, ...a);
  w.Element.prototype.scrollIntoView = function () {}; w.console.debug = () => {}; w.navigator.clipboard = { writeText: async () => {} };
  for (const f of ['mmt-validate.js', 'mtvalidate.js', 'engine.js']) w.eval(fs.readFileSync(path.join(ext, f), 'utf8'));
  await new Promise(r => rst(r, 50));
  const R = w.document.querySelector('#d2m-host').shadowRoot;
  await R.getElementById('d2m-val-file').onchange({ target: { files: [{ name: path.basename(ZIP), arrayBuffer: async () => zipBytes.buffer.slice(zipBytes.byteOffset, zipBytes.byteOffset + zipBytes.length) }], value: '' } });
  return [...R.querySelectorAll('#d2m-log .d2m-line')].map(l => l.textContent.replace(/\s+/g, ' ').trim());
}

(async () => {
  const info = await xmlInfo();
  const n = Object.keys(info.qs).length;
  ok(`package has regular sections with questions (${info.sections.length} sections, ${n} questions)`, info.sections.length > 0 && n > 5);
  const a = await validate(info, null);
  ok('the section checks really ran (no section_title stop)', !a.some(l => /No section_title/.test(l)));
  ok('no false "NOT in section.question_ids" when every question is in its section', !a.some(l => /NOT in (section\.question_ids|this section)/.test(l)));
  ok('says the other direction is not checked', a.some(l => /Not checked: whether section\(s\) .* have questions in QMS/.test(l)));
  const wrongQ = Object.keys(info.qs)[3];
  const b = await validate(info, wrongQ);
  const hits = b.filter(l => /NOT in this section in QMS/.test(l));
  ok(`a question that really belongs to another section is still reported (${wrongQ}), and only that one`, hits.length === 1 && hits[0].includes(wrongQ) && /\b1 question_id/.test(hits[0]));
  console.log('\nvalidation lines (all in place):\n  ' + a.filter(l => /Validation of|^• |Not checked/.test(l)).slice(0, 12).join('\n  '));
  process.exit(fail ? 1 : 0);
})();
