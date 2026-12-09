/* mtvalidate.js — JavaScript port of the quality team's MT validator (tools/mt-validation/)
 *
 * Same rules and the same messages as validate_mt.py + section_validation.py +
 * session_content_rules.py + session_permissions.py (steps 1–13).
 * Self-contained: its own ZIP reader, XML parser and PDF page counter, so it runs
 * in the Deck → MT bookmark (browser) and in Node (for testing) with no libraries.
 *
 * Use:
 *   const r = await MTValidate.validateMtZip(zipBytes, { sessionId, api, permissions });
 *   MTValidate.formatVerbose(r)  // same layout as `validate_mt.py <id> -v`
 *
 * `api` is optional. Without it, steps 5b and 12 are "(skipped)" and season / Rule 40-60
 * are not checked, exactly like `validate_mt.py --no-api`. With it, it must provide
 * (all async, NO API KEYS — use the person's own signed-in tools):
 *   fetchQuestion(baseId)      -> {status:'ok', payload} | {status:'notfound'} | {status:'error', payload:msg}
 *                                 payload like QMS GET /v1/questions/{id}: {language,country,grade,subject,type:[...],number_of_parts}
 *   fetchSection(sectionId)    -> QMS GET /v1/sections/{id} object, or null
 *   fetchMetasession(id)       -> admin metasession `data` object, or null
 *
 * `permissions`: a PermissionContext (see permissionsFromSheetRows); default none.
 *
 * Node CLI (offline checks):  node mtvalidate.js <path/to/{id}_mt.zip> [--json]
 */
(function (global, factory) {
  const M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  else global.MTValidate = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* =====================================================================
   * Python-compatible formatting helpers
   * ===================================================================== */
  const pyStr = v => {
    if (v === null || v === undefined) return 'None';
    if (v === true) return 'True';
    if (v === false) return 'False';
    if (Array.isArray(v)) return '[' + v.map(pyRepr).join(', ') + ']';
    if (typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => pyRepr(k) + ': ' + pyRepr(x)).join(', ') + '}';
    return String(v);
  };
  const NONPRINT = /[\p{C}\p{Z}]/u;
  function pyRepr(v) {
    if (typeof v !== 'string') return pyStr(v);
    const q = v.includes("'") && !v.includes('"') ? '"' : "'";
    let out = q;
    for (const ch of v) {
      if (ch === '\\') out += '\\\\';
      else if (ch === q) out += '\\' + q;
      else if (ch === '\n') out += '\\n';
      else if (ch === '\r') out += '\\r';
      else if (ch === '\t') out += '\\t';
      else if (ch !== ' ' && NONPRINT.test(ch)) {
        const c = ch.codePointAt(0);
        out += c <= 0xff ? '\\x' + c.toString(16).padStart(2, '0')
          : c <= 0xffff ? '\\u' + c.toString(16).padStart(4, '0')
          : '\\U' + c.toString(16).padStart(8, '0');
      } else out += ch;
    }
    return out + q;
  }
  const pyTruthy = v => !(v === null || v === undefined || v === false || v === 0 || v === '' ||
    (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length));
  const pySet = arr => '{' + arr.map(pyRepr).join(', ') + '}';
  const pad2 = n => (n < 0 ? '-' + String(-n).padStart(2, '0') : String(n).padStart(2, '0'));
  // Python round(x, 1) then repr (66.7, 100.0)
  function pyRound1(x) {
    const t = x * 10, f = Math.floor(t);
    let n = t - f === 0.5 ? (f % 2 === 0 ? f : f + 1) : Math.round(t);
    const r = n / 10;
    return Number.isInteger(r) ? r.toFixed(1) : String(r);
  }
  const strip = v => (v === null || v === undefined ? '' : String(v).trim());
  // int(str(value).strip()) or None
  function toInt(v) {
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    if (!/^[+-]?\d+(?:_\d+)*$/.test(s)) return null;
    return parseInt(s.replace(/_/g, ''), 10);
  }
  const basename = p => p.split(/[\\/]/).pop();
  const empty = v => v === null || v === undefined || String(v).trim() === '';

  /* =====================================================================
   * ZIP reader (stored + deflate), like Python zipfile namelist/infolist/read
   * ===================================================================== */
  async function inflate(bytes, format) {
    const ds = new DecompressionStream(format);
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  class BadZip extends Error {}
  function openZip(buf) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new BadZip('File is not a zip file');
    let count = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
    if (count === 0xffff || cdOff === 0xffffffff) {  // zip64
      const loc = eocd - 20;
      if (loc < 0 || dv.getUint32(loc, true) !== 0x07064b50) throw new BadZip('Bad zip64 locator');
      const z64 = Number(dv.getBigUint64(loc + 8, true));
      count = Number(dv.getBigUint64(z64 + 32, true)); cdOff = Number(dv.getBigUint64(z64 + 48, true));
    }
    const entries = [];
    const utf8 = new TextDecoder('utf-8'), cp = new TextDecoder('latin1');
    let p = cdOff;
    for (let i = 0; i < count; i++) {
      if (p + 46 > u8.length || dv.getUint32(p, true) !== 0x02014b50) throw new BadZip('Bad central directory');
      const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
      let csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      let lho = dv.getUint32(p + 42, true);
      const nameBytes = u8.subarray(p + 46, p + 46 + nlen);
      const name = (flags & 0x800 ? utf8 : cp).decode(nameBytes);
      // zip64 extra field
      let x = p + 46 + nlen; const xe = x + xlen;
      while (x + 4 <= xe) {
        const id = dv.getUint16(x, true), sz = dv.getUint16(x + 2, true);
        if (id === 1) {
          let q = x + 4;
          if (usize === 0xffffffff) { usize = Number(dv.getBigUint64(q, true)); q += 8; }
          if (csize === 0xffffffff) { csize = Number(dv.getBigUint64(q, true)); q += 8; }
          if (lho === 0xffffffff) { lho = Number(dv.getBigUint64(q, true)); q += 8; }
        }
        x += 4 + sz;
      }
      entries.push({ filename: name, method, csize, file_size: usize, lho, is_dir: name.endsWith('/') });
      p += 46 + nlen + xlen + clen;
    }
    const byName = new Map(entries.map(e => [e.filename, e]));
    return {
      infolist: () => entries,
      namelist: () => entries.map(e => e.filename),
      async read(name) {
        const e = byName.get(name);
        if (!e) throw new Error(`There is no item named ${pyRepr(name)} in the archive`);
        if (dv.getUint32(e.lho, true) !== 0x04034b50) throw new BadZip('Bad magic number for file header');
        const start = e.lho + 30 + dv.getUint16(e.lho + 26, true) + dv.getUint16(e.lho + 28, true);
        const raw = u8.subarray(start, start + e.csize);
        if (e.method === 0) return raw;
        if (e.method === 8) return inflate(raw, 'deflate-raw');
        throw new Error(`compression method ${e.method} not supported`);
      },
    };
  }

  /* =====================================================================
   * XML parser → ElementTree-like elements (strict well-formedness, like expat)
   * ===================================================================== */
  class XMLParseError extends Error {}
  class Elem {
    constructor(tag, attrib, parent) { this.tag = tag; this.attrib = attrib; this.parent = parent; this.children = []; this.text = null; }
    get(k) { return Object.prototype.hasOwnProperty.call(this.attrib, k) ? this.attrib[k] : null; }
    find(tag) { return this.children.find(c => c.tag === tag) || null; }
    findall(tag) { return this.children.filter(c => c.tag === tag); }
    *iter(tag) { if (!tag || this.tag === tag) yield this; for (const c of this.children) yield* c.iter(tag); }
    // ".//tag" : all descendants (not self)
    descendants(tag) { const out = []; for (const c of this.children) for (const e of c.iter(tag)) out.push(e); return out; }
    // ".//parent/child"
    descendantsPath(parentTag, childTag) { const out = []; for (const p of this.descendants(parentTag)) out.push(...p.findall(childTag)); return out; }
  }
  const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
  const CH = String.fromCharCode, NAME_HI = CH(0xC0) + '-' + CH(0xFFFF);  // built from codes: Chrome rejects files holding U+FFFF
  const NAME_START = new RegExp('[A-Za-z_:' + NAME_HI + ']'), NAME_CH = new RegExp('[A-Za-z0-9_:.\\-' + CH(0xB7) + NAME_HI + ']');
  function parseXml(src) {
    if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);
    src = src.replace(/\r\n?/g, '\n');
    let i = 0, root = null, cur = null;
    const n = src.length;
    const err = (msg, at = i) => {
      const before = src.slice(0, at); const line = before.split('\n').length;
      const col = at - (before.lastIndexOf('\n') + 1);
      throw new XMLParseError(`${msg}: line ${line}, column ${col}`);
    };
    const decode = (s, at) => s.replace(/&([^;&<\s]*);?/g, (m, name, off) => {
      if (!m.endsWith(';')) err('not well-formed (invalid token)', at + off);
      if (name[0] === '#') {
        const cp = name[1] === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        if (!/^#(x[0-9a-fA-F]+|[0-9]+)$/.test(name) || !(cp === 9 || cp === 10 || cp === 13 || (cp >= 0x20 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp <= 0x10ffff)))
          err('reference to invalid character number', at + off);
        return String.fromCodePoint(cp);
      }
      if (!(name in ENT)) err('undefined entity', at + off);
      return ENT[name];
    });
    const addText = t => {
      if (!cur || !t) return;
      if (cur.children.length) { const last = cur.children[cur.children.length - 1]; last.tail = (last.tail || '') + t; }
      else cur.text = (cur.text || '') + t;
    };
    const readName = () => {
      const s = i;
      if (i >= n || !NAME_START.test(src[i])) err('not well-formed (invalid token)');
      while (i < n && NAME_CH.test(src[i])) i++;
      return src.slice(s, i);
    };
    const skipWs = () => { while (i < n && /[ \t\n]/.test(src[i])) i++; };
    while (i < n) {
      const lt = src.indexOf('<', i);
      if (lt !== i) {
        const end = lt < 0 ? n : lt;
        const t = src.slice(i, end);
        if (!cur) { if (/[^ \t\n]/.test(t)) err(root ? 'junk after document element' : 'syntax error', i + t.search(/[^ \t\n]/)); }
        else { if (t.includes(']]>')) err('not well-formed (invalid token)', i + t.indexOf(']]>')); addText(decode(t, i)); }
        i = end; if (lt < 0) break; continue;
      }
      if (src.startsWith('<!--', i)) {
        const e = src.indexOf('-->', i + 4); if (e < 0) err('unclosed token');
        i = e + 3; continue;
      }
      if (src.startsWith('<![CDATA[', i)) {
        if (!cur) err('not well-formed (invalid token)');
        const e = src.indexOf(']]>', i + 9); if (e < 0) err('unclosed CDATA section');
        addText(src.slice(i + 9, e)); i = e + 3; continue;
      }
      if (src.startsWith('<?', i)) {
        const e = src.indexOf('?>', i + 2); if (e < 0) err('unclosed token');
        if (/^<\?xml[ \t\n?]/i.test(src.slice(i, i + 6)) && i !== 0) err('XML or text declaration not at start of entity');
        i = e + 2; continue;
      }
      if (src.startsWith('<!DOCTYPE', i)) {
        if (root) err('syntax error');
        let depth = 0, j = i + 9;
        for (; j < n; j++) { if (src[j] === '[') depth++; else if (src[j] === ']') depth--; else if (src[j] === '>' && depth <= 0) break; }
        if (j >= n) err('unclosed token');
        i = j + 1; continue;
      }
      if (src[i + 1] === '/') {
        i += 2; const name = readName(); skipWs();
        if (src[i] !== '>') err('not well-formed (invalid token)');
        if (!cur || cur.tag !== name) err('mismatched tag', lt + 2);
        i++; cur = cur.parent; continue;
      }
      // start tag
      if (!cur && root) err('junk after document element');
      i++; const tag = readName(); const attrib = {};
      for (;;) {
        const hadWs = /[ \t\n]/.test(src[i] || ''); skipWs();
        if (i >= n) err('unclosed token');
        if (src[i] === '>' || src.startsWith('/>', i)) break;
        if (!hadWs) err('not well-formed (invalid token)');
        const an = readName(); skipWs();
        if (src[i] !== '=') err('not well-formed (invalid token)');
        i++; skipWs();
        const q = src[i]; if (q !== '"' && q !== "'") err('not well-formed (invalid token)');
        const e = src.indexOf(q, i + 1); if (e < 0) err('unclosed token');
        const raw = src.slice(i + 1, e);
        if (raw.includes('<')) err('not well-formed (invalid token)', i + 1 + raw.indexOf('<'));
        if (Object.prototype.hasOwnProperty.call(attrib, an)) err('duplicate attribute');
        attrib[an] = decode(raw.replace(/[\t\n]/g, ' '), i + 1);
        i = e + 1;
      }
      const el = new Elem(tag, attrib, cur);
      if (cur) cur.children.push(el); else root = el;
      if (src[i] === '/') { i += 2; } else { i++; cur = el; }
    }
    if (!root) err('no element found');
    if (cur) err('no element found', n);
    return root;
  }

  /* =====================================================================
   * PDF page counter (like pypdf len(reader.pages): walks the /Pages tree)
   * ===================================================================== */
  function bytesToLatin1(u8) {
    let s = ''; const CH = 0x8000;
    for (let k = 0; k < u8.length; k += CH) s += String.fromCharCode.apply(null, u8.subarray(k, k + CH));
    return s;
  }
  const latin1ToBytes = s => { const u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k) & 0xff; return u; };
  // Minimal PDF object parser: dict, array, name, number, ref, string, hex, bool, null
  function pdfParse(s, pos = 0) {
    const WS = /[\x00\t\n\f\r ]/, DELIM = /[()<>[\]{}/%]/;
    const ws = () => { for (;;) { while (pos < s.length && WS.test(s[pos])) pos++; if (s[pos] === '%') { while (pos < s.length && s[pos] !== '\n' && s[pos] !== '\r') pos++; } else break; } };
    const tok = () => { const st = pos; while (pos < s.length && !WS.test(s[pos]) && !DELIM.test(s[pos])) pos++; return s.slice(st, pos); };
    function val() {
      ws();
      const c = s[pos];
      if (c === '<' && s[pos + 1] === '<') {
        pos += 2; const d = {};
        for (;;) { ws(); if (s[pos] === '>' && s[pos + 1] === '>') { pos += 2; return { t: 'dict', v: d }; } if (pos >= s.length) throw new Error('eof'); const k = val(); if (k.t !== 'name') throw new Error('dict key'); d[k.v] = val(); }
      }
      if (c === '[') { pos++; const a = []; for (;;) { ws(); if (s[pos] === ']') { pos++; return { t: 'array', v: a }; } if (pos >= s.length) throw new Error('eof'); a.push(val()); } }
      if (c === '/') { pos++; return { t: 'name', v: tok() }; }
      if (c === '(') { let depth = 1; pos++; while (pos < s.length && depth) { if (s[pos] === '\\') pos++; else if (s[pos] === '(') depth++; else if (s[pos] === ')') depth--; pos++; } return { t: 'str' }; }
      if (c === '<') { const e = s.indexOf('>', pos); pos = e + 1; return { t: 'str' }; }
      const w = tok();
      if (!w) { pos++; return { t: 'other' }; }
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
        if (/^\d+$/.test(w)) {  // maybe "n g R"
          const save = pos; ws(); const g = tok();
          if (/^\d+$/.test(g)) { ws(); if (s[pos] === 'R' && (pos + 1 >= s.length || WS.test(s[pos + 1]) || DELIM.test(s[pos + 1]))) { pos++; return { t: 'ref', v: +w }; } }
          pos = save;
        }
        return { t: 'num', v: +w };
      }
      return { t: 'kw', v: w };
    }
    const v = val(); return { v, pos };
  }
  async function countPdfPages(u8) {
    try {
      const s = bytesToLatin1(u8);
      if (!s.startsWith('%PDF')) { const h = s.indexOf('%PDF'); if (h < 0 || h > 1024) return null; }
      const objs = new Map();   // objnum -> parsed value (later definitions win)
      const trailers = [];
      const re = /(\d+)\s+(\d+)\s+obj\b/g;
      let m;
      while ((m = re.exec(s))) {
        const num = +m[1];
        let parsed;
        try { parsed = pdfParse(s, re.lastIndex); } catch (e) { continue; }
        objs.set(num, parsed.v);
        let after = parsed.pos;
        const sm = /^\s*stream(\r\n|\n|\r)?/.exec(s.slice(after, after + 20));
        if (sm && parsed.v.t === 'dict') {
          const d = parsed.v.v; const dataStart = after + sm[0].length;
          let len = d.Length && d.Length.t === 'num' ? d.Length.v : -1;
          if (len < 0 || s.slice(dataStart + len, dataStart + len + 30).search(/\s*endstream/) !== 0) {
            const es = s.indexOf('endstream', dataStart); len = es - dataStart;
            while (len > 0 && /[\r\n]/.test(s[dataStart + len - 1])) len--;
          }
          const isObjStm = d.Type && d.Type.v === 'ObjStm';
          const isXRef = d.Type && d.Type.v === 'XRef';
          if (isXRef) trailers.push(d);
          if (isObjStm) {
            let data = s.slice(dataStart, dataStart + len);
            const f = d.Filter && (d.Filter.t === 'array' ? d.Filter.v[0] : d.Filter);
            if (f && f.v === 'FlateDecode') data = bytesToLatin1(await inflate(latin1ToBytes(data), 'deflate'));
            const N = d.N.v, first = d.First.v;
            const head = data.slice(0, first).trim().split(/\s+/).map(Number);
            for (let k = 0; k < N; k++) {
              try { objs.set(head[2 * k], pdfParse(data, first + head[2 * k + 1]).v); } catch (e) { /* skip */ }
            }
          }
          const es = s.indexOf('endstream', dataStart + Math.max(len, 0));
          re.lastIndex = es > 0 ? es : after;
        } else re.lastIndex = after;
      }
      const tr = /trailer\s*<</g;
      while ((m = tr.exec(s))) { try { const p = pdfParse(s, m.index + 7); if (p.v.t === 'dict') trailers.push(p.v.v); } catch (e) { /* skip */ } }
      const deref = v => { let k = 0; while (v && v.t === 'ref' && k++ < 32) v = objs.get(v.v); return v; };
      let rootRef = null;
      for (const t of trailers) if (t.Root) rootRef = t.Root;
      const catalog = deref(rootRef);
      if (!catalog || catalog.t !== 'dict') return null;
      const top = deref(catalog.v.Pages);
      if (!top || top.t !== 'dict') return null;
      let count = 0; const seen = new Set();
      const walk = (node, ref) => {
        if (ref !== undefined) { if (seen.has(ref)) return; seen.add(ref); }
        const d = node.v;
        const t = d.Type ? d.Type.v : (d.Kids ? 'Pages' : 'Page');
        if (t === 'Pages') {
          const kids = deref(d.Kids);
          if (!kids || kids.t !== 'array') throw new Error('kids');
          for (const k of kids.v) { const kn = deref(k); if (kn && kn.t === 'dict') walk(kn, k.t === 'ref' ? k.v : undefined); }
        } else if (t === 'Page') count++;
      };
      walk(top, catalog.v.Pages.t === 'ref' ? catalog.v.Pages.v : undefined);
      return count;
    } catch (e) { return null; }
  }

  /* =====================================================================
   * Constants (validate_mt.py)
   * ===================================================================== */
  const NORMALIZED_METASESSION_TYPES = ['foundation', 'regular', 'revision'];
  const METASESSION_TYPE_ALIASES = {
    'Foundation': 'foundation', 'foundation': 'foundation', 'Full Curriculum': 'regular', 'full curriculum': 'regular',
    'regular': 'regular', 'Final Revision': 'revision', 'final revision': 'revision', 'revision': 'revision',
  };
  const PRESENTATION_ROLES = new Set(['title', 'toc', 'instructional', 'video', 'activity', 'thank_you']);
  const QUESTION_ROLES = new Set(['example', 'interactive_example']);
  const EXAMPLE_TITLES = { en: 'Example', ar: 'مثال', fr: 'Exemple', es: 'Ejemplo', de: 'Beispiel', it: 'Esempio' };
  const INTERACTIVE_EXAMPLE_TITLES = { en: 'Interactive Example', ar: 'مثال تفاعلي', fr: 'Exemple Interactif', es: 'Ejemplo Interactivo', de: 'Interaktives Beispiel', it: 'Esempio Interattivo' };
  const THANK_YOU_TITLES = { en: 'Thank You!', ar: 'شكرًا جزيلًا!', fr: 'Merci!', es: '¡Gracias!', de: 'Vielen Dank!', it: 'Grazie!' };
  const WELL_DONE_TITLES = { ar: 'عمل رائع!', de: 'Gut gemacht!', en: 'Well Done!', es: '¡Bien hecho!', fr: 'Bravo !', it: 'Ben fatto!' };
  const has = (o, k) => k !== null && k !== undefined && Object.prototype.hasOwnProperty.call(o, k);
  const EXCLUDED_SUBJECTS = new Set(['Mathematics • Arts Section', 'Mathematics • Scientific Section', 'الرياضيات • القسم الأدبي', 'الرياضيات • القسم العلمي']);
  const QUESTION_ID_RE = /^\d{12}\.\d{2}$/;
  const PLAIN_ID_RE = /^\d{12}$/;
  const QUESTION_CONTAINER_ID_ATTR = { worksheet: 'worksheet_id', essay_questions: 'essay_questions_id', exam: 'exam_id' };

  /* =====================================================================
   * Permissions (session_permissions.py)
   * ===================================================================== */
  const KNOWN_PERMISSION_TAGS = new Set(['questionless_section', 'mcq_free_percentage', 'free_worksheet_question_count', 'no_examples', 'no_interactive_examples', 'extra_regular_sections', 'allow_duplicate_question_id']);
  class PermissionContext {
    constructor() { this.session_tags = new Set(); this.section_tags = new Map(); }
    hasSessionPermission(tag) { return this.session_tags.has(tag); }
    hasSectionPermission(sid, tag) { const s = this.section_tags.get(strip(sid)); return !!(s && s.has(tag)); }
    infoLines() {
      const lines = [...this.session_tags].sort().map(t => `permission_tag '${t}' applied for this session.`);
      for (const sid of [...this.section_tags.keys()].sort()) for (const t of [...this.section_tags.get(sid)].sort()) lines.push(`permission_tag '${t}' applied for section ${sid}.`);
      return lines;
    }
  }
  /** rows of the skipping_validations sheet (A:C) → {byMeta: Map(metaId → PermissionContext), errors} */
  function permissionsFromSheetRows(rows) {
    const byMeta = new Map(), errors = [];
    if (!rows || !rows.length) return { byMeta, errors };
    const start = rows[0] && strip(rows[0][0]).toLowerCase() === 'metasession_id' ? 1 : 0;
    for (const row of rows.slice(start)) {
      if (!row || !row.length) continue;
      const meta = strip(row[0]), sid = strip(row[1]), tag = strip(row[2]);
      if (!meta || !tag) continue;
      if (!KNOWN_PERMISSION_TAGS.has(tag)) { errors.push(`Unknown permission_tag '${tag}' for metasession_id '${meta}'.`); continue; }
      if (!byMeta.has(meta)) byMeta.set(meta, new PermissionContext());
      const ctx = byMeta.get(meta);
      if (sid) { if (!ctx.section_tags.has(sid)) ctx.section_tags.set(sid, new Set()); ctx.section_tags.get(sid).add(tag); }
      else ctx.session_tags.add(tag);
    }
    return { byMeta, errors };
  }

  /* =====================================================================
   * Parsing helpers (validate_mt.py)
   * ===================================================================== */
  function parseQuestionId(qid) {
    if (qid && QUESTION_ID_RE.test(qid)) { const [b, p] = qid.split('.'); return [b, parseInt(p, 10)]; }
    return [null, null];
  }
  function areQuestionTypesCompatible(x, a) {
    if (x === a) return true;
    if (x === 'frq' && ['frq', 'frq_ai', 'short_answer', 'essay'].includes(a)) return true;
    if (x === 'gap' && ['gap', 'gapText'].includes(a)) return true;
    return false;
  }
  function normalizeMetasessionType(v) {
    if (v === null || v === undefined) return null;
    const s = String(v).trim();
    return has(METASESSION_TYPE_ALIASES, s) ? METASESSION_TYPE_ALIASES[s] : s.toLowerCase();
  }
  function normalizeSectionType(v) {
    if (v === null || v === undefined) return null;
    const l = String(v).trim().toLowerCase();
    if (l === 'full curriculum') return 'regular';
    if (l === 'final revision') return 'revision';
    if (l === 'foundation') return 'foundation';
    return l;
  }
  const labelOf = s => s.slide_id || s.slide_number || '<unknown>';

  function collectSlides(root) {
    const slides = [];
    const add = (el, section_id) => slides.push({
      elem: el, section_id,
      slide_id: el.get('slide_id'), slide_number: el.get('slide_number'), slide_number_int: toInt(el.get('slide_number')),
      slide_category: el.get('slide_category'), slide_role: el.get('slide_role'), slide_title: el.get('slide_title'),
      video_id: el.get('video_id'), question_id: el.get('question_id'), question_type: el.get('question_type'),
      number_of_parts: el.get('number_of_parts'), part_number: el.get('part_number'),
    });
    for (const c of root.children) {
      if (c.tag === 'slide') add(c, null);
      else if (c.tag === 'section') { const sid = c.get('section_id'); for (const sub of c.iter('slide')) add(sub, sid); }
    }
    return slides;
  }
  function collectAllQuestions(root, slides) {
    const qs = [];
    for (const s of slides) {
      if (QUESTION_ROLES.has(s.slide_role)) qs.push({
        question_id: s.question_id, question_type: s.question_type, number_of_parts: s.number_of_parts, part_number: s.part_number,
        origin: 'live', source: `${s.slide_role} slide '${labelOf(s)}'`, section_id: s.section_id, slide_number_int: s.slide_number_int,
      });
    }
    const enclosingSection = el => { let c = el.parent; while (c) { if (c.tag === 'section') return c.get('section_id'); c = c.parent; } return null; };
    for (const q of root.iter('question')) {
      const p = q.parent; const container = p ? p.tag : '?';
      const idAttr = QUESTION_CONTAINER_ID_ATTR[container];
      const cid = (p && idAttr ? p.get(idAttr) : null) || '<unknown>';
      qs.push({
        question_id: q.get('question_id'), question_type: q.get('question_type'), number_of_parts: q.get('number_of_parts'), part_number: q.get('part_number'),
        origin: container, source: `${container} '${cid}'`, section_id: enclosingSection(q), slide_number_int: null,
      });
    }
    return qs;
  }

  /* =====================================================================
   * Steps (validate_mt.py)
   * ===================================================================== */
  function expectedSeason(g, term, courseType) {
    const label = strip(courseType).toLowerCase(), t = strip(term);
    if (g >= 1 && g <= 10) {
      if (label === 'foundation') return '1';
      if (t === '0') return '1';
      if (t === '1' && label === 'full curriculum') return '2';
      if (t === '1' && label === 'final revision') return '3';
      if (t === '2' && label === 'full curriculum') return '4';
      if (t === '2' && label === 'final revision') return '5';
    }
    if ((g === 11 || g === 12) && t === '0') {
      if (label === 'foundation') return '6';
      if (label === 'full curriculum') return '7';
      if (label === 'final revision') return '8';
    }
    return null;
  }
  function courseTypeFromApiData(d) {
    if (!pyTruthy(d)) return '';
    let raw = d.course_type;
    if (raw === null || raw === undefined || String(raw).trim() === '') raw = d.metasession_type;
    return pyTruthy(raw) ? String(raw).trim() : '';
  }
  function validateSeasonFromCourseType(meta, apiData) {
    const errors = [];
    if (!pyTruthy(apiData)) { errors.push('metasession: cannot validate season — Metasession API data unavailable.'); return errors; }
    const ct = courseTypeFromApiData(apiData);
    if (!ct) { errors.push('metasession: cannot validate season — Metasession API did not return course_type.'); return errors; }
    const g = toInt(meta.grade);
    if (g === null) return errors;
    const exp = expectedSeason(g, meta.term, ct);
    if (exp === null) errors.push(`metasession: cannot determine expected season for course_type '${ct}', grade ${g}, term '${pyStr(meta.term)}'`);
    else if (pyStr(meta.season) !== exp) errors.push(`metasession: 'season' should be '${exp}' for course_type '${ct}' grade ${g} term '${pyStr(meta.term)}' (got '${pyStr(meta.season)}')`);
    return errors;
  }
  function validateMetasession(root) {
    const errors = [];
    const g = k => root.get(k);
    const language = g('language'), country = g('country'), grade = g('grade'), subject = g('subject'), mtype = g('metasession_type');
    if (!language) errors.push("metasession: missing/empty 'language'");
    if (!country) errors.push("metasession: missing/empty 'country'");
    if (!subject) errors.push("metasession: missing/empty 'subject'");
    if (!grade) errors.push("metasession: missing/empty 'grade'");
    else if (!/^\d+$/.test(grade) || String(parseInt(grade, 10)) !== grade || !(parseInt(grade, 10) >= 1 && parseInt(grade, 10) <= 12))
      errors.push(`metasession: 'grade' must be an integer 1-12 without prefix/leading zero (got '${grade}')`);
    const nt = normalizeMetasessionType(mtype);
    if (!NORMALIZED_METASESSION_TYPES.includes(nt))
      errors.push(`metasession: 'metasession_type' must be one of ${pyStr(NORMALIZED_METASESSION_TYPES)} or a supported legacy label (got '${pyStr(mtype)}')`);
    const meta = {
      metasession_id: g('metasession_id'), metasession_number: g('metasession_number'), language, country, grade, subject,
      metasession_type: nt, metasession_type_raw: mtype, season: g('season'), term: g('term'),
    };
    return [errors, meta];
  }
  function validateMetasessionTitle(root) {
    const t = root.find('metasession_title');
    if (!t) return ['<metasession_title> element is missing'];
    if (!(t.text && t.text.trim())) return ['<metasession_title> must not be empty'];
    return [];
  }
  function validateSlidesGeneral(slides) {
    const errors = [];
    for (const s of slides) {
      const label = labelOf(s);
      for (const a of ['slide_id', 'slide_number', 'slide_category', 'slide_role', 'slide_title'])
        if (empty(s[a])) errors.push(`Slide '${label}': missing/empty '${a}'`);
      const cat = s.slide_category, role = s.slide_role;
      if (cat === 'presentation') { if (role !== null && !PRESENTATION_ROLES.has(role)) errors.push(`Slide '${label}': role '${role}' invalid for slide_category='presentation'`); }
      else if (cat === 'question') { if (role !== null && !QUESTION_ROLES.has(role)) errors.push(`Slide '${label}': role '${role}' invalid for slide_category='question'`); }
      else if (cat !== null) errors.push(`Slide '${label}': invalid slide_category '${cat}' (expected 'presentation' or 'question')`);
    }
    return errors;
  }
  function validateSlideNumberSequence(root) {
    const errors = [];
    const slides = root.descendants('slide'), n = slides.length;
    for (let k = 0; k < n; k++) {
      const actual = slides[k].get('slide_number'), exp = String(k + 1);
      if (actual !== exp) {
        const label = slides[k].get('slide_id') || actual || '<unknown>';
        errors.push(`slide_number sequence invalid: expected 1..${n} in document order (first mismatch: slide '${label}' should be '${exp}', got '${pyStr(actual)}')`);
        break;
      }
    }
    if (n >= 1) { const r = (slides[0].get('slide_role') || '').trim(); if (r !== 'title') errors.push(`Slide 1 must have slide_role 'title' (got '${r}')`); }
    if (n >= 2) { const r = (slides[1].get('slide_role') || '').trim(); if (r !== 'toc') errors.push(`Slide 2 must have slide_role 'toc' (got '${r}')`); }
    return errors;
  }
  function validateSlideGroups(root) {
    const errors = [], seen = new Map();
    for (const g of root.iter('slide_group')) {
      const gid = g.get('slide_group_id'), label = gid || '<unknown>';
      if (!gid) errors.push("slide_group: missing/empty 'slide_group_id'");
      else if (!PLAIN_ID_RE.test(gid)) errors.push(`slide_group '${label}': slide_group_id must be a 12-digit ID`);
      else seen.set(gid, (seen.get(gid) || 0) + 1);
      const pages = g.get('pages');
      if (pages !== 'single' && pages !== 'multiple') errors.push(`slide_group '${label}': pages must be 'single' or 'multiple' (got '${pyStr(pages)}')`);
      if (!g.children.length) errors.push(`slide_group '${label}': must contain at least one child slide`);
      for (const c of g.children) {
        if (c.tag === 'slide_group') errors.push(`slide_group '${label}': nested slide_group is not allowed`);
        else if (c.tag !== 'slide') errors.push(`slide_group '${label}': child <${c.tag}> is invalid; expected <slide>`);
      }
    }
    for (const [gid, c] of seen) if (c > 1) errors.push(`Duplicate slide_group_id '${gid}' used ${c} times`);
    return errors;
  }
  function validateSections(root, metasessionType, permissions) {
    const errors = [];
    const nt = normalizeMetasessionType(metasessionType);
    for (const sec of root.findall('section')) {
      const sid = sec.get('section_id'), label = sid || '<unknown>';
      if (!sid) errors.push("Section: missing/empty 'section_id'");
      const st = sec.get('section_type');
      if (!st) errors.push(`Section '${label}': missing/empty 'section_type'`);
      else {
        const sn = normalizeSectionType(st);
        if (nt === 'foundation' && sn !== 'foundation') errors.push(`Section '${label}': section_type must be 'foundation' for a foundation metasession (got '${st}')`);
        else if (nt === 'regular' && sn !== 'regular' && sn !== 'revision') errors.push(`Section '${label}': section_type must be 'regular' or 'revision' for a regular metasession (got '${st}')`);
        else if (nt === 'revision' && sn !== 'revision') errors.push(`Section '${label}': section_type must be 'revision' for a revision metasession (got '${st}')`);
      }
      const title = sec.find('section_title');
      if (!title || !(title.text && title.text.trim())) errors.push(`Section '${label}': missing/empty <section_title>`);
      if (!sec.find('worksheet')) {
        const stws = st ? normalizeSectionType(st) : null;
        if (stws !== 'revision' && stws !== 'foundation') {
          const skip = permissions && permissions.hasSectionPermission(sid, 'questionless_section');
          if (!skip) errors.push(`Section '${label}': missing <worksheet>`);
        }
      }
    }
    for (const tag of ['worksheet', 'essay_questions'])
      for (const el of root.iter(tag)) {
        const p = el.parent;
        if (!p || p.tag !== 'section') errors.push(`<${tag}> must be a direct child of <section> only (found under <${p ? p.tag : '?'}>)`);
      }
    return errors;
  }
  function validateSectionSlides(slides, language) {
    const errors = [];
    for (const s of slides) {
      if (s.section_id === null) continue;
      const role = s.slide_role, label = labelOf(s);
      if (role === 'video') {
        if (!s.video_id) errors.push(`Video slide '${label}': missing 'video_id'`);
        else if (s.video_id !== s.slide_id) errors.push(`Video slide '${label}': video_id '${s.video_id}' must equal slide_id '${pyStr(s.slide_id)}'`);
      } else if (QUESTION_ROLES.has(role)) {
        for (const a of ['question_id', 'question_type', 'number_of_parts', 'part_number'])
          if (empty(s[a])) errors.push(`${role} slide '${label}': missing/empty '${a}'`);
        if (s.question_id && s.slide_id && s.question_id !== s.slide_id)
          errors.push(`${role} slide '${label}': slide_id must equal question_id (question_id='${s.question_id}')`);
        if (has(EXAMPLE_TITLES, language)) {
          const exp = (role === 'example' ? EXAMPLE_TITLES : INTERACTIVE_EXAMPLE_TITLES)[language];
          if (s.slide_title !== exp) errors.push(`${role} slide '${label}': slide_title should be '${exp}' for language '${language}' (got '${pyStr(s.slide_title)}')`);
        }
      }
    }
    return errors;
  }
  function validateQuestionAttrs(q, ctx) {
    const errors = [], qid = q.get('question_id') || '<unknown>';
    for (const a of ['question_id', 'question_type', 'number_of_parts', 'part_number'])
      if (empty(q.get(a))) errors.push(`${ctx}: question '${qid}' missing/empty '${a}'`);
    return errors;
  }
  function validateWorksheets(root) {
    const errors = [];
    for (const ws of root.iter('worksheet')) {
      const id = ws.get('worksheet_id'), label = id || '<unknown>';
      if (!id) errors.push("Worksheet: missing/empty 'worksheet_id'");
      for (const q of ws.findall('question')) errors.push(...validateQuestionAttrs(q, `Worksheet '${label}'`));
    }
    return errors;
  }
  function validateEssayQuestions(root) {
    const errors = [];
    for (const es of root.iter('essay_questions')) {
      const id = es.get('essay_questions_id'), label = id || '<unknown>';
      if (!id) errors.push("Essay questions: missing/empty 'essay_questions_id'");
      for (const q of es.findall('question')) {
        errors.push(...validateQuestionAttrs(q, `Essay questions '${label}'`));
        const t = q.get('question_type'), qid = q.get('question_id') || '<unknown>';
        if (t !== null && t !== 'frq') errors.push(`Essay questions '${label}': question '${qid}' must have question_type='frq' (got '${t}')`);
      }
    }
    return errors;
  }
  function validateThankYou(slides, language) {
    const ty = slides.filter(s => s.slide_role === 'thank_you');
    if (!ty.length) return ['Thank-you slide is missing'];
    const errors = [];
    for (const s of ty) {
      const label = labelOf(s);
      if (s.slide_category !== 'presentation') errors.push(`Thank-you slide '${label}': slide_category must be 'presentation' (got '${pyStr(s.slide_category)}')`);
      if (has(THANK_YOU_TITLES, language) && s.slide_title !== THANK_YOU_TITLES[language])
        errors.push(`Thank-you slide '${label}': slide_title should be '${THANK_YOU_TITLES[language]}' for language '${language}' (got '${pyStr(s.slide_title)}')`);
    }
    return errors;
  }
  const TASHKEEL_RE = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
  function normalizeWellDone(title) {
    let t = (title || '').trim().replace(TASHKEEL_RE, '').toLowerCase().trim();
    t = t.replace(/¡/g, '');
    t = t.replace(/^[!؟?。．. ]+|[!؟?。．. ]+$/g, '');
    return t.replace(/\s+/g, ' ');
  }
  const WELL_DONE_SET = new Set(Object.values(WELL_DONE_TITLES).map(normalizeWellDone));
  const isWellDoneTitle = t => WELL_DONE_SET.has(normalizeWellDone(t));
  function validateWellDone(slides, language) {
    const wd = slides.filter(s => isWellDoneTitle(s.slide_title || ''));
    if (!wd.length || !has(WELL_DONE_TITLES, language)) return [];
    const exp = WELL_DONE_TITLES[language];
    return wd.filter(s => s.slide_title !== exp).map(s => `Well-done slide '${labelOf(s)}': slide_title should be '${exp}' for language '${language}' (got '${pyStr(s.slide_title)}')`);
  }
  function validateExam(root) {
    const errors = [];
    for (const ex of root.findall('exam')) {
      const id = ex.get('exam_id'), label = id || '<unknown>';
      if (!id) errors.push("Exam: missing/empty 'exam_id'");
      else if (!PLAIN_ID_RE.test(id)) errors.push(`Exam '${label}': exam_id must be a 12-digit ID`);
      const ta = ex.get('exam_title'), tc = ex.find('exam_title');
      if (!((ta && ta.trim()) || (tc && tc.text && tc.text.trim()))) errors.push(`Exam '${label}': missing/empty 'exam_title'`);
      if (!(ex.get('duration') && ex.get('duration').trim())) errors.push(`Exam '${label}': missing/empty 'duration'`);
      for (const q of ex.findall('question')) errors.push(...validateQuestionAttrs(q, `Exam '${label}'`));
    }
    return errors;
  }
  function validateQuestionIds(slides) {
    const errors = [], seen = new Map();
    for (const s of slides) if (s.slide_id) seen.set(s.slide_id, (seen.get(s.slide_id) || 0) + 1);
    for (const [sid, c] of seen) if (c > 1) errors.push(`Duplicate slide_id '${sid}' used ${c} times`);
    const groups = new Map();
    for (const s of slides.filter(x => QUESTION_ROLES.has(x.slide_role))) {
      const qid = s.question_id, label = labelOf(s);
      const [base, part] = parseQuestionId(qid);
      if (base === null) { errors.push(`Question slide '${label}': question_id '${pyStr(qid)}' has invalid format (expected 12-digit base + .NN part)`); continue; }
      const np = toInt(s.number_of_parts), pa = toInt(s.part_number);
      if (np === null) errors.push(`Question '${qid}': 'number_of_parts' must be numeric`);
      if (pa === null) errors.push(`Question '${qid}': 'part_number' must be numeric`);
      if (pa !== null && pa !== part) errors.push(`Question '${qid}': id part '${pad2(part)}' does not match part_number '${pa}'`);
      if (np === 1 && pa !== null && pa !== 1) errors.push(`Question '${qid}': single-part question must have part_number='1'`);
      if (!groups.has(base)) groups.set(base, []);
      groups.get(base).push({ question_id: qid, part, n_parts: np, slide_number: s.slide_number_int, section_id: s.section_id });
    }
    for (const [base, parts] of groups) {
      const declared = [...new Set(parts.map(p => p.n_parts).filter(x => x !== null))];
      const maxDecl = declared.length ? Math.max(...declared) : 1;
      if (maxDecl <= 1 && parts.length <= 1) continue;
      const sorted = [...parts].sort((a, b) => a.part - b.part);
      const present = sorted.map(p => p.part);
      if (declared.length > 1) errors.push(`Multi-part question ${base}: inconsistent number_of_parts across parts ${pyStr([...declared].sort((a, b) => a - b))}`);
      const expected = Array.from({ length: Math.max(maxDecl, 0) }, (_, k) => k + 1);
      if (present.join(',') !== expected.join(',') || present.length !== expected.length)
        errors.push(`Multi-part question ${base}: parts present ${pyStr(present)} do not form a consecutive sequence ${pyStr(expected)} matching number_of_parts`);
      const nums = sorted.map(p => p.slide_number);
      if (nums.every(x => x !== null))
        for (let k = 1; k < nums.length; k++) if (nums[k] !== nums[k - 1] + 1) { errors.push(`Multi-part question ${base}: parts not in consecutive slides (slide ${nums[k - 1]} then ${nums[k]})`); break; }
      const secs = [...new Set(sorted.map(p => p.section_id))];
      if (secs.length > 1) errors.push(`Multi-part question ${base}: parts span multiple sections ${pySet(secs)}`);
    }
    return errors;
  }
  function validateNonliveQuestionFormats(questions) {
    const errors = [];
    for (const e of questions) {
      if (e.origin === 'live') continue;
      const qid = e.question_id, src = e.source;
      if (!qid) continue;
      const [base, part] = parseQuestionId(qid);
      if (base === null) { errors.push(`${src}: question_id '${qid}' has invalid format (expected 12-digit base + .NN part)`); continue; }
      const np = toInt(e.number_of_parts), pa = toInt(e.part_number);
      if (pa !== null && pa !== part) errors.push(`${src}: question '${qid}' id part '${pad2(part)}' does not match part_number '${pa}'`);
      if (np === 1 && pa !== null && pa !== 1) errors.push(`${src}: question '${qid}' single-part must have part_number='1'`);
    }
    return errors;
  }
  async function validateQuestionsWithApi(questions, metadata, fetchQ) {
    const errors = [], complete = ['exam', 'live', 'worksheet'];
    const byBase = new Map();
    for (const e of questions) {
      const [base, part] = parseQuestionId(e.question_id);
      if (base === null) continue;
      if (!byBase.has(base)) byBase.set(base, []);
      byBase.get(base).push([e, part]);
    }
    for (const [base, entries] of byBase) {
      const { status, payload } = await fetchQ(base);
      const sources = () => [...new Set(entries.map(([e]) => e.source))].sort().join('; ');
      if (status === 'notfound') { errors.push(`Question ${base}: does not exist (API returned 404) [${sources()}]`); continue; }
      if (status !== 'ok') { errors.push(`Question ${base}: API request failed (${pyStr(payload)})`); continue; }
      const api = payload || {};
      for (const f of ['language', 'country', 'grade', 'subject']) {
        const xv = metadata[f] === undefined ? null : metadata[f], av = api[f] === undefined ? null : api[f];
        if (xv !== av) {
          if (f === 'subject' && (EXCLUDED_SUBJECTS.has(xv) || EXCLUDED_SUBJECTS.has(av))) continue;
          errors.push(`Question ${base}: ${f} mismatch - XML '${pyStr(xv)}', API '${pyStr(av)}' [${sources()}]`);
        }
      }
      let types = pyTruthy(api.type) ? api.type : [];
      if (typeof types === 'string') types = Array.from(types);
      const apiN = api.number_of_parts;
      const isInt = Number.isInteger(apiN) || typeof apiN === 'boolean';
      const apiNum = typeof apiN === 'boolean' ? +apiN : apiN;
      for (const [e, part] of entries) {
        const qid = e.question_id, src = e.source;
        if (!(part >= 1 && part <= types.length)) { errors.push(`Question ${qid} (${src}): part ${part} requested but API has ${types.length} part(s)`); continue; }
        const at = types[part - 1];
        if (!areQuestionTypesCompatible(e.question_type, at)) errors.push(`Question ${qid} (${src}): type mismatch - XML '${pyStr(e.question_type)}', API '${pyStr(at)}'`);
        if (complete.includes(e.origin) && isInt) {
          const xn = toInt(e.number_of_parts);
          if (xn !== null && xn !== apiNum) errors.push(`Question ${qid} (${src}): number_of_parts mismatch - XML '${xn}', API '${pyStr(apiN)}'`);
        }
      }
      if (isInt && apiNum > 1) {
        for (const origin of complete) {
          const op = new Set(entries.filter(([e]) => e.origin === origin).map(([, p]) => p));
          if (!op.size) continue;
          const missing = []; for (let k = 1; k <= apiNum; k++) if (!op.has(k)) missing.push(k);
          if (missing.length) errors.push(`Multi-part question ${base}: missing parts vs API: ${missing.map(m => `${base}.${pad2(m)}`).join(', ')} [${origin}]`);
        }
      }
    }
    return errors;
  }
  function validateZipPairs(zip, slides) {
    const errors = [], names = new Set(zip.namelist());
    const videoIds = new Set(slides.filter(s => s.slide_role === 'video' && s.video_id).map(s => s.video_id));
    const folders = new Set();
    for (const n of names) if (n.includes('/')) { const f = n.split('/')[0]; if (f) folders.add(f); }
    for (const f of [...folders].sort()) {
      if (videoIds.has(f)) continue;
      const hasTex = names.has(`${f}/${f}.tex`), hasPdf = names.has(`${f}/${f}.pdf`);
      if (hasTex && !hasPdf) errors.push(`Subfolder '${f}': has ${f}.tex but missing ${f}.pdf`);
      else if (hasPdf && !hasTex) errors.push(`Subfolder '${f}': has ${f}.pdf but missing ${f}.tex`);
    }
    return errors;
  }
  function validateVideoMp4(zip, slides) {
    const errors = [], infos = new Map(zip.infolist().map(i => [i.filename, i]));
    for (const s of slides) {
      if (s.slide_role !== 'video') continue;
      const folder = s.video_id; if (!folder) continue;
      const mp4 = [...infos.entries()].filter(([n, i]) => n.toLowerCase().endsWith('.mp4') && !i.is_dir && n.split('/')[0] === folder).map(([n]) => n);
      if (!mp4.length) { errors.push(`Video slide '${labelOf(s)}': folder '${folder}' has no .mp4 file`); continue; }
      if (!mp4.some(n => infos.get(n).file_size > 0)) errors.push(`Video slide '${labelOf(s)}': .mp4 file is empty (0 KB): ${mp4.sort().join(', ')}`);
    }
    return errors;
  }
  function computeExpectedPages(slides) {
    const b = { title: 0, toc: 0, instructional: 0, video: 0, thank_you: 0, example: 0, interactive_example: 0 };
    for (const s of slides) if (has(b, s.slide_role)) b[s.slide_role]++;
    return [b.title + b.toc + b.instructional + b.video + b.thank_you, b];
  }
  async function findAndCountPdfPages(sessionId, zip) {
    const matches = zip.namelist().filter(f => f.endsWith('.pdf') && basename(f) === `${sessionId}.pdf`);
    if (!matches.length) return [null, null, `PDF file not found: ${sessionId}.pdf`];
    if (matches.length > 1) return [null, null, `Multiple PDFs found with name ${sessionId}.pdf`];
    let pages = null;
    try { pages = await countPdfPages(await zip.read(matches[0])); } catch (e) { pages = null; }
    if (pages === null) return [basename(matches[0]), null, 'Failed to read PDF pages'];
    return [basename(matches[0]), pages, null];
  }

  /* =====================================================================
   * Session content rules (session_content_rules.py) — step 5c
   * ===================================================================== */
  const ICT_SUBJECTS = new Set(['تكنولوجيا المعلومات والاتصالات', 'information and communication technology', 'ict', 'تكنولوجيا المعلومات والاتصالات (ict)', 'information and communication technology (ict)']);
  const WORKSHEET_COUNT_BOUNDS = { 1: [20, 40], 2: [15, 25], 3: [10, 20], 4: [10, 15] };
  const SCR_QID_RE = /^\d{12}(?:\.\d+)?$/;
  const scrNormType = v => { const l = strip(v).toLowerCase(); return l === 'full curriculum' ? 'regular' : l === 'final revision' ? 'revision' : l; };
  function splitQuestionIdForApi(q) {
    const s = strip(q);
    if (!s) return [null, null];
    if (!s.includes('.')) return [s, null];
    const k = s.indexOf('.'); const ip = s.slice(0, k).trim(), dp = s.slice(k + 1).trim();
    if (!ip) return [null, null];
    if (!dp || dp === '0') return [ip, null];
    const n = toInt(dp);
    return [ip, n];
  }
  const isQuestionIdScr = v => { const s = strip(v); return !!(s && SCR_QID_RE.test(s)); };
  function questionTypeFromMetadata(qid, md) {
    const [base, idx] = splitQuestionIdForApi(qid);
    if (!base) return null;
    const m = md.get(base); if (!pyTruthy(m)) return null;
    const t = m.type;
    if (typeof t === 'string') return strip(t).toLowerCase();
    if (!Array.isArray(t) || !t.length) return null;
    if (idx === null) return strip(t[0]).toLowerCase();
    const i = idx - 1;
    return i >= 0 && i < t.length ? strip(t[i]).toLowerCase() : null;
  }
  function sectionsMap(root, onlyRegular) {
    const m = new Map();
    for (const s of root.descendants('section')) {
      const sid = strip(s.get('section_id')), st = scrNormType(s.get('section_type'));
      if (!sid) continue;
      if (onlyRegular) { if (st === 'regular') m.set(sid, st); } else m.set(sid, st || 'unknown');
    }
    return m;
  }
  function validateSessionContentRules(root, { xmlMetasessionType, metadataById, grade, subject, permissions }) {
    const perms = permissions || new PermissionContext();
    const regular = sectionsMap(root, true), all = sectionsMap(root, false);
    const errors = [];
    const isRegular = scrNormType(xmlMetasessionType) === 'regular';
    // total section count
    if (isRegular) {
      const c = all.size;
      if (c < 1 || (c > 4 && !perms.hasSessionPermission('extra_regular_sections'))) errors.push(`Session must have between 1 and 4 sections; found ${c}.`);
    }
    // question_id uniqueness
    const loc = new Map();
    const addLoc = (q, l) => { if (q && isQuestionIdScr(q)) { if (!loc.has(q)) loc.set(q, []); loc.get(q).push(l); } };
    for (const s of root.descendants('slide')) if (s.get('slide_category') === 'question') addLoc(strip(s.get('question_id')), `live slide ${strip(s.get('slide_number')) || '?'}`);
    for (const q of root.descendantsPath('worksheet', 'question')) addLoc(strip(q.get('question_id')), 'worksheet');
    for (const q of root.descendantsPath('exam', 'question')) addLoc(strip(q.get('question_id')), 'exam');
    // MMT 5382185 (2026-12-08): allow_duplicate_question_id skips this check for the session
    if (!perms.hasSessionPermission('allow_duplicate_question_id')) for (const q of [...loc.keys()].sort()) if (loc.get(q).length > 1) errors.push(`Duplicate question_id '${q}' found at: ${loc.get(q).join(', ')}.`);
    // worksheet counts
    const bounds = regular.size ? WORKSHEET_COUNT_BOUNDS[regular.size] : null;
    if (bounds) {
      const [mn, mx] = bounds;
      for (const s of root.descendants('section')) {
        const sid = strip(s.get('section_id'));
        if (!regular.has(sid)) continue;
        if (perms.hasSectionPermission(sid, 'questionless_section') || perms.hasSectionPermission(sid, 'free_worksheet_question_count')) continue;
        let c = 0; for (const ch of s.children) if (ch.tag === 'worksheet') c += ch.findall('question').length;
        if (c === 0) errors.push(`section ${sid}: regular section must have a worksheet with questions.`);
        else if (c < mn || c > mx) errors.push(`section ${sid}: worksheet has ${c} question(s); expected ${mn}-${mx} for ${regular.size} regular section(s).`);
      }
    }
    // live roles
    for (const s of root.descendants('section')) {
      const sid = strip(s.get('section_id'));
      if (!regular.has(sid) || perms.hasSectionPermission(sid, 'questionless_section')) continue;
      let ex = 0, ie = 0;
      for (const sl of s.descendants('slide')) {
        if (sl.get('slide_category') !== 'question') continue;
        const r = strip(sl.get('slide_role')).toLowerCase().replace(/ /g, '_');
        if (r === 'example') ex++; else if (r === 'interactive_example') ie++;
      }
      if (ex < 2 && !perms.hasSectionPermission(sid, 'no_examples')) errors.push(`section ${sid}: missing at least two example question slides.`);
      if (ie < 2 && !perms.hasSectionPermission(sid, 'no_interactive_examples')) errors.push(`section ${sid}: missing at least two interactive_example question slides.`);
    }
    // instructional
    for (const s of root.descendants('section')) {
      const sid = strip(s.get('section_id')) || '<unknown>';
      if (!s.descendants('slide').some(sl => strip(sl.get('slide_role')).toLowerCase().replace(/ /g, '_') === 'instructional'))
        errors.push(`section ${sid}: missing at least one instructional slide.`);
    }
    // Rule 40/60
    if (metadataById) errors.push(...rule4060(root, xmlMetasessionType, metadataById, grade, subject, perms));
    return errors;
  }
  function isRule40Exempt(grade, subject) {
    const m = /\d+/.exec(strip(grade));
    const g = m ? parseInt(m[0], 10) : (toInt(strip(grade)) ?? -1);
    if (g === 10 || g === 11 || g === 12) return true;
    const subj = strip(subject).toLowerCase();
    if (g === 1 && subj === 'اللغة العربية') return true;
    return ICT_SUBJECTS.has(subj);
  }
  function rule4060(root, mtype, md, grade, subject, perms) {
    if (scrNormType(mtype) !== 'regular') return [];
    if (perms.hasSessionPermission('mcq_free_percentage')) return [];
    if (isRule40Exempt(grade, subject)) return [];
    const rows = [];
    for (const s of root.descendants('slide')) {
      if (s.get('slide_category') !== 'question') continue;
      const q = strip(s.get('question_id')); if (!q) continue;
      let r = strip(s.get('slide_role')).toLowerCase().replace(/ /g, '_');
      if (r === 'interactive') r = 'interactive_example';
      if (QUESTION_ROLES.has(r)) rows.push([q, 'live']);
    }
    for (const q of root.descendantsPath('worksheet', 'question')) { const id = strip(q.get('question_id')); if (id) rows.push([id, 'worksheet']); }
    let lt = 0, lm = 0, wt = 0, wm = 0;
    for (const [q, bucket] of rows) {
      if (!isQuestionIdScr(q)) continue;
      const t = questionTypeFromMetadata(q, md); if (!t) continue;
      if (bucket === 'live') { lt++; if (t === 'mcq') lm++; } else { wt++; if (t === 'mcq') wm++; }
    }
    const errors = [], total = lt + wt, mcq = lm + wm;
    if (total > 0 && mcq / total > 0.6)
      errors.push(`MCQ share is ${pyRound1(100 * mcq / total)}% (${mcq}/${total}); must be less than or equal to 60% (non-MCQ must be at least 40%; currently ${pyRound1(100 * (total - mcq) / total)}%).`);
    if (lt > 0 && lm === lt) errors.push(`Live question slides have 0% non-MCQ (${lm}/${lt} MCQ); at least one non-MCQ live question is required.`);
    if (wt > 0 && wm === wt) errors.push(`Worksheet questions have 0% non-MCQ (${wm}/${wt} MCQ); at least one non-MCQ practice question is required.`);
    return errors;
  }

  /* =====================================================================
   * Section API validation (section_validation.py) — step 5b
   * ===================================================================== */
  const SV_QID_RE = /^(\d{12})\.(\d{2})$/;
  const isSectionId = v => PLAIN_ID_RE.test(strip(v));
  const svNormType = (raw, def = 'regular') => { const s = strip(raw) || strip(def) || 'regular'; const l = s.toLowerCase(); return l === 'full curriculum' ? 'regular' : l === 'final revision' ? 'revision' : l; };
  function svBaseId(q) { const s = strip(q); if (!s) return null; const m = SV_QID_RE.exec(s); if (m) return m[1]; return PLAIN_ID_RE.test(s) ? s : null; }
  function svCollectSections(root, slides) {
    const out = [];
    for (const c of root.children) {
      if (c.tag !== 'section') continue;
      const sid = strip(c.get('section_id'));
      const t = c.find('section_title');
      const used = [];
      for (const s of slides) {
        if (s.section_id !== sid || !QUESTION_ROLES.has(s.slide_role)) continue;
        const b = svBaseId(s.question_id); if (b) used.push(b);
      }
      for (const ws of c.findall('worksheet')) for (const q of ws.findall('question')) { const b = svBaseId(q.get('question_id')); if (b) used.push(b); }
      out.push({ section_id: sid, section_type: svNormType(c.get('section_type')), section_title: t && t.text ? t.text.trim() : '', used_question_ids: used });
    }
    return out;
  }
  function svCoverage(root, slides) {
    const errors = [];
    const ids = svCollectSections(root, slides).filter(s => isSectionId(s.section_id));
    if (!ids.length) errors.push('Session has no sections: XML contains no valid section_id values.');
    const orphans = [];
    for (const s of slides) {
      if (!QUESTION_ROLES.has(s.slide_role)) continue;
      const q = strip(s.question_id); if (!q) continue;
      if (!isSectionId(s.section_id)) orphans.push(`Slide ${s.slide_number || s.slide_id || '?'}: question_id '${q}' is not assigned to a section (missing section_id).`);
    }
    if (orphans.length) { errors.push(`${orphans.length} ${orphans.length === 1 ? 'question' : 'questions'} are not assigned to a section.`); errors.push(`Example: ${orphans[0]}`); }
    return errors;
  }
  const svStr = v => (v === null || v === undefined ? '' : pyStr(v));
  function svMetaValues(md) {
    const o = k => (pyTruthy(md[k]) ? md[k] : {});
    const sub = o('subject'), lang = o('language'), ctry = o('country'), gr = o('grade'), term = o('term');
    const g = (obj, k) => (typeof obj === 'object' && has(obj, k) ? obj[k] : '');
    return {
      subject_id: svStr(g(sub, 'id')), subject_name: svStr(g(sub, 'name')), subject_language_iso_code: svStr(g(lang, 'iso_code')),
      term_code: typeof term === 'object' && !Array.isArray(term) ? `t${svStr(g(term, 'id'))}` : '',
      grade_id: svStr(g(gr, 'id')), grade_url_text: svStr(g(gr, 'url_text')), country_localization_key: svStr(g(ctry, 'name')),
      country_iso_code: svStr(g(ctry, 'iso_code')), language_name: svStr(g(lang, 'name')),
    };
  }
  const SV_SPECS = [['subject_id', 'subject.id'], ['subject_name', 'subject.name'], ['subject_language_iso_code', 'language.iso_code'], ['term_code', 'term.id (as t{id})'], ['grade_id', 'grade.id'], ['grade_url_text', 'grade.url_text'], ['country_localization_key', 'country.name'], ['country_iso_code', 'country.iso_code'], ['language_name', 'language.name']];
  async function validateSectionsApi(root, slides, metasessionId, api) {
    const mid = strip(metasessionId) || strip(root.get('metasession_id'));
    if (!mid || !/^\d+$/.test(mid)) return ['Could not determine metasession_id for section validation.'];
    const cov = svCoverage(root, slides);
    if (cov.length) return cov;
    const sections = svCollectSections(root, slides);
    const secCache = new Map();
    const getSec = async id => { if (!secCache.has(id)) secCache.set(id, await api.fetchSection(id)); return secCache.get(id); };
    const titleErr = [];
    for (const s of sections) {
      const sid = s.section_id; if (!isSectionId(sid)) continue;
      const d = await getSec(sid);
      if (!pyTruthy(d)) { titleErr.push(`[section_id=${sid}] Could not fetch section data from QMS API for section_title validation.`); continue; }
      const at = strip(d.section_title);
      if (!at) { titleErr.push(`[section_id=${sid}] No section_title in API response.`); continue; }
      const xt = strip(s.section_title);
      if (xt !== at) titleErr.push(`[section_id=${sid}] section_title from XML (${pyRepr(xt)}) does not match API section_title (${pyRepr(at)}).`);
    }
    if (titleErr.length) return titleErr;
    const md = mid.length === 12 ? await api.fetchMetasession(mid) : null;
    const errors = [];
    for (const s of sections) {
      const sid = s.section_id;
      if (!isSectionId(sid)) { errors.push(`Section has invalid or missing section_id: ${pyRepr(sid)}`); continue; }
      const sd = await getSec(sid);
      if (sd === null || sd === undefined) errors.push(`[section_id=${sid}] Could not fetch section data from QMS API.`);
      if (md === null || md === undefined) errors.push(`[metasession_id=${mid}] Could not fetch metasession data from API.`);
      if (sd === null || sd === undefined || md === null || md === undefined) continue;
      const mv = svMetaValues(md);
      for (const [f, ml] of SV_SPECS) {
        const ss = (pyTruthy(sd[f]) ? pyStr(sd[f]) : '').trim(), ms = (mv[f] || '').trim();
        if (ss && ms && ss.toLowerCase() !== ms.toLowerCase())
          errors.push(`[section_id=${sid}] Mismatch: section.${f}=${pyRepr(ss)} vs metasession.${ml}=${pyRepr(ms)}`);
      }
      const apiQ = new Set(Array.isArray(sd.question_ids) ? sd.question_ids.map(pyStr) : []);
      const used = [...new Set(s.used_question_ids.filter(Boolean))].sort();
      if (!['revision', 'foundation'].includes(svNormType(s.section_type))) {
        const missing = used.filter(q => !apiQ.has(q));
        const unused = [...apiQ].filter(q => !used.includes(q)).sort();
        if (missing.length) errors.push(`[section_id=${sid}] ${missing.length} question_id(s) used in XML but NOT in section.question_ids: ${pyStr(missing)}`);
        if (unused.length) errors.push(`[section_id=${sid}] ${unused.length} question_id(s) in section API but not used in this session: ${pyStr(unused.slice(0, 200))}${unused.length > 200 ? ` (and ${unused.length - 200} more)` : ''}`);
      }
    }
    return errors;
  }

  /* =====================================================================
   * Engine (run_validation)
   * ===================================================================== */
  async function validateMtZip(zipBytes, opts = {}) {
    let sessionId = opts.sessionId ? String(opts.sessionId) : '';
    const api = opts.api || null;
    const result = {
      session_id: sessionId, status: 'unknown', errors: [], expected_pages: null, actual_pages: null, difference: null,
      pdf_filename: null, slide_breakdown: null, metadata: {}, permission_info: [], steps: [],
    };
    const addStep = (name, errs) => { result.steps.push([name, errs]); result.errors.push(...errs); };
    let zip;
    try { zip = openZip(zipBytes); }
    catch (e) { result.status = 'invalid'; result.errors.push(e instanceof BadZip ? 'Invalid ZIP file' : `Error reading ZIP: ${e.message}`); return result; }
    if (!sessionId) {  // guess from the single top-level {id}.xml
      const x = zip.namelist().find(n => /^\d{12}\.xml$/.test(n));
      sessionId = result.session_id = x ? x.slice(0, 12) : '';
    }
    const xmlName = `${sessionId}.xml`;
    const xmlMatches = zip.namelist().filter(f => f.endsWith(xmlName));
    if (!xmlMatches.length) { result.status = 'invalid'; result.errors.push(`XML file not found: ${xmlName}`); return result; }
    let root;
    try { root = parseXml(new TextDecoder('utf-8').decode(await zip.read(xmlMatches[0]))); }
    catch (e) {
      if (e instanceof XMLParseError) { result.status = 'invalid'; result.errors.push(`XML is not well-formed: ${e.message}`); return result; }
      throw e;
    }
    if (root.tag !== 'metasession') {
      const m = root.descendants('metasession')[0];
      if (!m) { result.status = 'invalid'; result.errors.push('Root <metasession> element not found'); return result; }
      root = m;
    }
    const slides = collectSlides(root);
    const allQuestions = collectAllQuestions(root, slides);
    const [metaErrors, metadata] = validateMetasession(root);
    result.metadata = metadata;
    const language = metadata.language, mtype = metadata.metasession_type;
    const metasessionId = metadata.metasession_id || root.get('metasession_id') || sessionId;
    let perms = opts.permissions;
    if (!perms && opts.permissionsByMeta) perms = opts.permissionsByMeta.get(strip(metasessionId));
    perms = perms || new PermissionContext();
    result.permission_info = perms.infoLines();

    // question metadata cache shared by steps 5c and 12
    const qCache = new Map();
    const fetchQ = async b => {
      if (!qCache.has(b)) {
        let r; try { r = await api.fetchQuestion(b); } catch (e) { r = { status: 'error', payload: e.message }; }
        qCache.set(b, r || { status: 'error', payload: 'unknown error' });
      }
      return qCache.get(b);
    };
    if (api) {
      let md = null; try { md = await api.fetchMetasession(strip(metasessionId)); } catch (e) { md = null; }
      metaErrors.push(...validateSeasonFromCourseType(metadata, md));
    }
    addStep('Step 1 - <metasession>', metaErrors);
    addStep('Step 2 - <metasession_title>', validateMetasessionTitle(root));
    addStep('Step 3a - <slide_group>', validateSlideGroups(root));
    addStep('Step 3/4 - slides (general/title/toc)', validateSlidesGeneral(slides));
    addStep('Step 3b - slide_number sequence', validateSlideNumberSequence(root));
    addStep('Step 5 - <section>', validateSections(root, mtype, perms));
    if (api) addStep('Step 5b - section API validation', await validateSectionsApi(root, slides, metasessionId, api));
    else result.steps.push(['Step 5b - section API validation', ['(skipped)']]);
    let contentMd = null;
    if (api) {
      contentMd = new Map();
      for (const el of [...root.descendants('slide'), ...root.descendants('question')]) {
        const [b] = splitQuestionIdForApi(el.get('question_id'));
        if (!b || !/^\d{12}$/.test(b) || contentMd.has(b)) continue;
        const r = await fetchQ(b);
        if (r.status === 'ok' && r.payload && typeof r.payload === 'object') contentMd.set(b, r.payload);
      }
    }
    addStep('Step 5c - session content rules', validateSessionContentRules(root, {
      xmlMetasessionType: mtype, metadataById: contentMd, grade: metadata.grade || '', subject: metadata.subject || '', permissions: perms,
    }));
    addStep('Step 6 - section slides', validateSectionSlides(slides, language));
    addStep('Step 7 - <worksheet>', validateWorksheets(root));
    addStep('Step 8 - <essay_questions>', validateEssayQuestions(root));
    addStep('Step 9 - thank-you slide', validateThankYou(slides, language));
    addStep('Step 9b - well-done slide', validateWellDone(slides, language));
    addStep('Step 10 - <exam>', validateExam(root));
    addStep('Step 11 - question IDs', validateQuestionIds(slides));
    addStep('Step 11b - worksheet/essay/exam question IDs', validateNonliveQuestionFormats(allQuestions));
    if (api) addStep('Step 12 - API validation (all questions)', await validateQuestionsWithApi(allQuestions, metadata, fetchQ));
    else result.steps.push(['Step 12 - API validation (all questions)', ['(skipped)']]);
    addStep('Step 13 - tex/pdf pairs', validateZipPairs(zip, slides));
    addStep('Step 13 - video mp4 files', validateVideoMp4(zip, slides));
    const [expected, breakdown] = computeExpectedPages(slides);
    result.expected_pages = expected; result.slide_breakdown = breakdown;
    const [pdfName, actual, pdfErr] = await findAndCountPdfPages(sessionId, zip);
    result.pdf_filename = pdfName;
    const pageErrors = [];
    if (pdfErr) pageErrors.push(pdfErr);
    else if (actual !== null) {
      result.actual_pages = actual; result.difference = actual - expected;
      if (actual !== expected) pageErrors.push(`PDF page count mismatch (expected ${expected}, got ${actual})`);
    }
    addStep('Step 13 - PDF page count', pageErrors);
    result.status = result.errors.length ? 'invalid' : 'valid';
    return result;
  }

  /* =====================================================================
   * Triage (classify / auto-fixable / suggested action) and output
   * ===================================================================== */
  function classifyIssue(message) {
    const t = (message || '').toLowerCase(), i = s => t.includes(s);
    if (i('regular session must have between') || i('regular section must have a worksheet') || i('worksheet has') ||
      i('missing at least one example') || i('missing at least two example') || i('missing at least one interactive_example') ||
      i('missing at least two interactive_example') || (i('missing at least') && i('example question slide')) || i('mcq share')) return 'session_content';
    if (i('slide_group')) return 'slide_group';
    if (i('pdf page count') || i('pdf file not found') || i('failed to read pdf')) return 'pdf_page_count';
    if (i('video slide') && i('.mp4')) return 'video_asset';
    if (i('subfolder') || (i('missing ') && (i('.tex') || i('.pdf')))) return 'tex_pdf_pair';
    if (i('section_id=') || i('section api') || i('section.question_ids')) return 'section_api';
    if (i('api request failed')) return 'qms_api';
    if (i('does not exist (api returned 404)') || i('type mismatch')) return 'question_metadata';
    if (i('season') || i('thank-you') || i('well-done') || i('section_title')) return 'season_title_metadata';
    if (i('html')) return 'html_generation';
    return 'xml_schema';
  }
  const AUTO_FIX = [/metasession: 'season' should be/, /Thank-you slide '.+': slide_title should be/, /Well-done slide '.+': slide_title should be/,
    /\[section_id=\d{12}\] section_title from XML/, /(example|interactive_example) slide '.+': slide_id must equal question_id/, /Question [\d]+\.[\d]+ \(.+?\): type mismatch/];
  const isAutoFixableIssue = m => AUTO_FIX.some(r => r.test(m || ''));
  function suggestedActionFor(message, category) {
    if (isAutoFixableIssue(message)) return 'Run or review Step 4b --invalid-handle; re-validate after applied fix.';
    return ({
      slide_group: 'Inspect package migration; verify XML group, slide folders, and TeX references.',
      sheet_mapping: 'Check Google Sheets auth/quota and rerun migration after resolving mapping write.',
      video_asset: 'Add a non-empty .mp4 to the video slide folder in the MT package, then rebuild.',
      tex_pdf_pair: 'Inspect MT package folder contents; rebuild after fixing missing TeX/PDF pair.',
      pdf_page_count: 'Compare XML counted presentation slides with rendered PDF pages; rebuild after correction.',
      qms_api: 'Check API availability and source metadata; rerun validation if the API issue was transient.',
      section_api: 'Check API availability and source metadata; rerun validation if the API issue was transient.',
      question_metadata: 'Check API availability and source metadata; rerun validation if the API issue was transient.',
      session_content: 'Review section structure/questions or add an approved skipping_validations permission tag.',
      season_title_metadata: 'Review source metadata/title mismatch; Step 4b may fix known safe cases.',
    })[category] || 'Manual review required; fix source package or XML, then rerun validation.';
  }
  function issueCodeFor(message) {
    const words = (message || '').match(/[a-zA-Z0-9]+/g) || [];
    return `${classifyIssue(message)}.${words.slice(0, 6).join('_').toLowerCase() || 'issue'}`.slice(0, 96);
  }
  /** One row per issue: {stage, message, category, issue_code, auto_fixable, suggested_action} */
  function issueRows(result) {
    const rows = [];
    for (const [stage, errs] of result.steps || []) for (const m of errs) {
      if (!m || m === '(skipped)') continue;
      const category = classifyIssue(m);
      rows.push({ stage, message: m, category, issue_code: issueCodeFor(m), auto_fixable: isAutoFixableIssue(m), suggested_action: suggestedActionFor(m, category) });
    }
    return rows;
  }
  function formatVerbose(r) {
    const L = [], m = r.metadata || {}, b = r.slide_breakdown;
    L.push(`🔍 Validating session: ${r.session_id}`, '='.repeat(70));
    if (Object.keys(m).length) {
      L.push(`   • MT / Metasession ID: ${m.metasession_id || r.session_id} (number ${m.metasession_number || '-'})`);
      L.push(`   • Type: ${pyStr(m.metasession_type)} | Language: ${pyStr(m.language)} | Country: ${pyStr(m.country)} | Grade: ${pyStr(m.grade)} | Season: ${pyStr(m.season)}`);
      L.push(`   • Subject: ${pyStr(m.subject)}`);
    }
    for (const i of r.permission_info || []) L.push(`   • ${i}`);
    if (b) L.push(`   • Slides: title=${b.title}, toc=${b.toc}, instructional=${b.instructional}, video=${b.video}, thank_you=${b.thank_you}, example=${b.example}, interactive_example=${b.interactive_example}`);
    L.push(`   • Expected PDF pages: ${pyStr(r.expected_pages)} | Actual: ${pyStr(r.actual_pages)}`, '-'.repeat(70));
    for (const [name, errs] of r.steps) {
      const real = errs.filter(e => e !== '(skipped)');
      if (errs.length === 1 && errs[0] === '(skipped)') L.push(`⏭️  ${name}: skipped`);
      else if (!real.length) L.push(`✅ ${name}`);
      else { L.push(`❌ ${name}:`); for (const e of real) L.push(`     • ${e}`); }
    }
    L.push('='.repeat(70), r.status === 'valid' ? '✅ VALIDATION PASSED' : `❌ VALIDATION FAILED (${r.errors.length} error(s))`);
    return L.join('\n');
  }

  const M = {
    validateMtZip, formatVerbose, issueRows, classifyIssue, isAutoFixableIssue, suggestedActionFor, issueCodeFor,
    PermissionContext, permissionsFromSheetRows, KNOWN_PERMISSION_TAGS,
    // internals exposed for tests
    _: { parseXml, openZip, countPdfPages, pyRepr, pyRound1, expectedSeason },
  };

  /* ---------- Node CLI ---------- */
  if (typeof require === 'function' && typeof module === 'object' && require.main === module) {
    (async () => {
      const fs = require('fs'), path = require('path');
      const args = process.argv.slice(2), json = args.includes('--json');
      const files = args.filter(a => a !== '--json');
      if (!files.length) { console.error('usage: node mtvalidate.js <{id}_mt.zip> [...] [--json]'); process.exit(2); }
      const out = {}; let bad = 0;
      for (const f of files) {
        const sid = path.basename(f).split('_')[0];
        const r = await validateMtZip(fs.readFileSync(f), { sessionId: /^\d{12}$/.test(sid) ? sid : '' });
        if (r.status !== 'valid') bad++;
        if (json) out[path.basename(f)] = { status: r.status, expected_pages: r.expected_pages, actual_pages: r.actual_pages, steps: r.steps, errors: r.errors };
        else console.log(formatVerbose(r) + '\n');
      }
      if (json) process.stdout.write(JSON.stringify(out, null, 1) + '\n');
      process.exit(bad ? 1 : 0);
    })();
  }
  return M;
});
