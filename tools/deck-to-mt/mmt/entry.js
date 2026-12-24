/* Deck → MT — bridge to the MMT tool's validations (https://github.com/farouknagwa/mmt).
 * Bundled by build.sh into ../extension/mmt-validate.js, which sets window.MMTValidate.
 * The MMT code itself is in ./src (copied by sync.sh, pinned to the commit in ./MMT_COMMIT, keys removed).
 *
 * Every network call MMT makes goes through `fetchFn`. The engine passes one that answers from the
 * person's signed-in Nagwa tools (no API keys). Anything it can't answer is reported as "not checked".
 */
import JSZip from 'jszip';
import * as PDFLib from 'pdf-lib';
import { createVirtualFs } from './src/js/io/virtualFs.js';
import { validatePresentationFile as validateSinglePptx } from './src/js/pipeline/extractCsv.js';
import { validatePresentationFile as validateMergedPptx } from './src/js/pipeline/extractCsvMerged.js';
import { validateSessionCsv, resetXmlBuilderCaches, runXmlBuilder } from './src/js/pipeline/xmlBuilder.js';
import { isMergedPptxBasename, loadSessionRows, skippingValidationsFromSheetRows, writeSessionRows } from './src/js/shared/sessionCsv.js';
import { initSectionsValidationResults } from './src/js/shared/sectionValidator.js';
import { buildReportRow, getMetasessionReportRow, getRawMetasessionData } from './src/js/shared/metasessionApi.js';
import { runValidation } from './src/js/mtzip/validateMtZip.js';
import { clearMtZipApiCaches } from './src/js/mtzip/mtZipApis.js';

// MMT reads these as globals (index.html loads them from CDNs; here they are bundled).
globalThis.JSZip = globalThis.JSZip || JSZip;
globalThis.PDFLib = globalThis.PDFLib || PDFLib;
if (typeof window === 'undefined') globalThis.window = globalThis;

const MMT_COMMIT = __MMT_COMMIT__;

/** skipping_validations sheet rows ([[metasession_id, section_id, tag], …], header row included) → MMT's permission map. */
function permissionsFromRows(rows) {
  if (!rows) return null;
  const [byMeta] = skippingValidationsFromSheetRows(rows);
  return byMeta;
}

/** The deck in MMT's virtual folder, ready for its steps. */
async function openDeck(pptxBytes, { name, fetchFn, permissionRows, log }) {
  const vfs = createVirtualFs();
  const pptxName = `${String(name || 'deck').replace(/\.pptx$/i, '').replace(/[\\/:*?"<>|]/g, '_').trim()}.pptx`;
  await vfs.mkdir('sessions', { recursive: true });
  await vfs.writeBytes(`sessions/${pptxName}`, pptxBytes instanceof Uint8Array ? pptxBytes : new Uint8Array(pptxBytes));
  await vfs.mkdir('csvs', { recursive: true });
  resetXmlBuilderCaches();
  await initSectionsValidationResults(vfs);
  const permissionsByMeta = permissionsFromRows(permissionRows) || new Map();
  const ctx = {
    vfs, log, googleSheets: null,
    config: { fetchFn, JSZip, csvsPath: 'csvs', sessionsPath: 'sessions', permissionsByMeta, validateOnlyQuiet: true },
  };
  return { ctx, pptxName, permissionsByMeta };
}

/**
 * Validate a writer's deck (MMT "Validate only"), before anything is built.
 * @param {Uint8Array|ArrayBuffer} pptxBytes  the deck's PowerPoint export
 * @param {object} o
 * @param {string} o.name           deck title, e.g. "EG_G04_T1_English_S21_Regular" (MMT checks it against the session)
 * @param {Function} o.fetchFn      fetch-compatible function (signed-in adapter)
 * @param {string[][]} [o.permissionRows]  skipping_validations rows; null → no approved skips loaded
 * @param {Function} [o.log]        receives MMT's detailed log lines
 */
async function validateDeck(pptxBytes, { name, fetchFn, permissionRows = null, log = () => {} } = {}) {
  const { ctx, pptxName, permissionsByMeta } = await openDeck(pptxBytes, { name, fetchFn, permissionRows, log });
  const out = {
    mmtCommit: MMT_COMMIT, pptxName, metasessionId: '',
    pptxErrors: [], csvErrors: [], metasessionErrors: [], sectionErrors: [], sectionWarnings: [],
    missingQuestionErrors: [], xmlOutputErrors: [], xmlOutputWarnings: [], csvs: 0,
  };
  const extract = isMergedPptxBasename(pptxName) ? validateMergedPptx : validateSinglePptx;
  const { pptxErrors, csvOutcomes } = await extract(ctx, pptxName);
  out.pptxErrors.push(...pptxErrors);
  if (!csvOutcomes.length && !pptxErrors.length) out.pptxErrors.push('No CSV output was produced for this presentation.');
  const cache = new Map();
  for (const oc of csvOutcomes) {
    out.csvs++;
    out.metasessionId = out.metasessionId || oc.metasessionId || '';
    out.pptxErrors.push(...(oc.pptxNameErrors || []));
    out.csvErrors.push(...(oc.csvErrors || []));
    out.metasessionErrors.push(...(oc.metasessionErrors || []));
    if (oc.csvPath && !(oc.csvErrors || []).length) {
      const r = await validateSessionCsv(ctx, oc.csvPath, {
        metasessionDetailsCache: cache, writeReports: false, fatalMetasessionApi: false, permissionsByMeta,
      });
      out.sectionErrors.push(...(r.sectionErrors || []));
      out.sectionWarnings.push(...(r.sectionWarnings || []));
      out.missingQuestionErrors.push(...(r.missingQuestionErrors || []));
      out.xmlOutputErrors.push(...(r.xmlOutputErrors || []));
      out.xmlOutputWarnings.push(...(r.xmlOutputWarnings || []));
      if (r.metasessionId) out.metasessionId = r.metasessionId;
    }
  }
  const errs = ['pptxErrors', 'csvErrors', 'metasessionErrors', 'sectionErrors', 'missingQuestionErrors', 'xmlOutputErrors'];
  out.passed = errs.every(k => !out[k].length);
  return out;
}

/**
 * Validate an exported MT package (MMT "MT Validation" tab = validate_mt.py all).
 * @param {Uint8Array|ArrayBuffer} zipBytes
 * @param {object} o
 * @param {string} o.sessionId
 * @param {Function} [o.fetchFn]  signed-in adapter; omit → API steps skipped
 * @param {string[][]} [o.permissionRows]
 */
async function validateMtZip(zipBytes, { sessionId, fileName, fetchFn = null, permissionRows = null } = {}) {
  clearMtZipApiCaches();
  let zip;
  try { zip = await JSZip.loadAsync(zipBytes); }
  catch { return { session_id: sessionId, status: 'invalid', errors: ['Invalid ZIP file'], steps: [], mmtCommit: MMT_COMMIT }; }
  const r = await runValidation(sessionId, { name: fileName || `${sessionId}_mt.zip` }, {
    zip, useApi: !!fetchFn, permissionsByMeta: permissionsFromRows(permissionRows) || new Map(), fetchFn,
  });
  r.mmtCommit = MMT_COMMIT;
  return r;
}

/** MMT keeps a session's details until the page is reloaded; a title corrected since then must be the one in the package. */
async function refreshSession(sessionId, fetchFn) {
  const had = await getRawMetasessionData(sessionId, { fatal: false, log() {}, fetchFn });
  const r = had && await fetchFn(`https://admin.classes.nagwa.com/api/v1/metasessions/${sessionId}/`), now = r && r.ok && (await r.json()).data;
  if (!now) return;
  for (const k of Object.keys(had)) delete had[k];
  Object.assign(had, now);
  for (const extended of [false, true]) Object.assign(await getMetasessionReportRow(sessionId, { extended, fatal: false, fetchFn }), buildReportRow(now, { extended, metasessionId: sessionId }));
}

/**
 * The package's {session}.xml, from MMT's own builder, with IDs we give it: it never gets to ask the 12-digit service.
 * @param {Uint8Array|ArrayBuffer} pptxBytes  the deck, with 12-digit question IDs and without tags MMT doesn't know
 * @param {object} o  sessionId, and name, fetchFn, permissionRows, log as in validateDeck
 * @param {{slides: Object<string,string>, worksheets: Object<string,string>}} o.ids  slide IDs by the deck's slide number, worksheet IDs by section_id
 * @returns {Promise<{xml: string|null, errors: string[]}>}
 */
async function buildXml(pptxBytes, { sessionId, name, fetchFn, permissionRows = null, log = () => {}, ids } = {}) {
  const errors = [], lines = [], fail = (...e) => ({ xml: null, errors: [...new Set([...errors, ...e].map(String))] });
  const note = (...a) => { lines.push(a.join(' ')); log(...a); };
  const NO_WORKSHEET = 'none', given = ids.worksheets || {};
  let rows = null, sections = null, asked = 0;
  const types = new Map();  // question → its section in QMS, from the answers MMT reads anyway
  const fetch2 = async (url, init) => {
    const u = String(url);
    if (/^https:\/\/12digit\./.test(u)) {
      // MMT asks once, for the worksheets of all sections in the deck's order. Anything else means a slide without an ID.
      if (sections && !asked++ && u.includes(`/get.bulk.codes/${sections.length}/`)) return new Response(JSON.stringify(sections.map(id => given[id] || NO_WORKSHEET)), { status: 200 });
      errors.push(`The XML builder asked for an ID that wasn't prepared (${u.replace(/^.*codes\/(\d+).*$/, '$1')}).`);
      return new Response('[]', { status: 200 });
    }
    const r = await fetchFn(url, init);
    if (!r.ok) return r;
    if (/\/questions\/metadata$/.test(u)) { const j = await r.clone().json(); for (const q of (Array.isArray(j) ? j : j.data || [])) types.set(String(q.question_id), String(q.section_id || '')); }
    // Session duration: never asked from writers (2026-12-03) and not in the package. MMT gives no rows without one; it only uses it for "at least 1 minute a slide"
    if (/\/metasessions\/\d{12}\/?$/.test(u)) { const j = await r.json(); if (j.data && !(Number(j.data.duration) > 0)) j.data.duration = 9999; return new Response(JSON.stringify(j), { status: r.status }); }
    // The Questions tool gives a section's question list empty: fill it with the deck's questions QMS has in that section, so only real mismatches are left
    const m = /\/sections\/(\d{12})$/.exec(u);
    if (m) { const j = await r.json(), d = j.data || j;
      if (Array.isArray(d.question_ids) && !d.question_ids.length) d.question_ids = [...types].filter(([, sec]) => sec === m[1]).map(([id]) => id);
      return new Response(JSON.stringify(j), { status: r.status }); }
    return r;
  };
  await refreshSession(sessionId, fetch2);
  const { ctx, pptxName } = await openDeck(pptxBytes, { name, fetchFn: fetch2, permissionRows, log: note });
  if (isMergedPptxBasename(pptxName)) return fail('A deck with several sessions can\'t be built here.');
  const { pptxErrors, csvOutcomes } = await validateSinglePptx(ctx, pptxName);
  for (const oc of csvOutcomes) errors.push(...(oc.pptxNameErrors || []), ...(oc.csvErrors || []), ...(oc.metasessionErrors || []));
  const csv = csvOutcomes.map(oc => oc.csvPath).filter(Boolean);
  if (pptxErrors.length || errors.length || csv.length !== 1) return fail(...pptxErrors, ...(csv.length || errors.length || pptxErrors.length ? [] : ['The deck could not be read.']));

  rows = await loadSessionRows(ctx.vfs, csv[0]);
  const text = v => String(v ?? '').trim(), used = [];
  rows.forEach((row, i) => {
    if (text(row.question_id) || text(row.video_id) || text(row.activity_id) || text(row.exam_title) || text(row.exam_id)) return;
    const n = text(row.slide_number) || String(i + 1), id = text((ids.slides || {})[n]);
    if (!/^\d{12}$/.test(id)) { errors.push(`Slide ${n}: no slide ID was prepared for it.`); return; }
    row.slide_id = id; used.push(id);
  });
  if (rows.some(r => text(r.exam_title) || text(r.exam_id))) errors.push('Practice exams (exam_title) can\'t be built here yet.');
  sections = [...new Set(rows.slice(2).map(r => text(r.section_id)).filter(Boolean))];
  for (const id of sections) if (rows.some(r => text(r.section_id) === id && /^(practice|checkpoint)$/i.test(text(r.question_role))) && !/^\d{12}$/.test(text(given[id]))) errors.push(`Section ${id}: no worksheet ID was prepared for it.`);
  const all = [...used, ...Object.values(given)];
  if (new Set(all).size !== all.length) errors.push('The same ID was prepared for two slides or worksheets.');
  if (errors.length) return fail();
  await writeSessionRows(ctx.vfs, csv[0], rows);

  try { await runXmlBuilder(ctx); }
  catch (e) { return fail(...lines.filter(l => /^\s+- /.test(l) && !/WARNING/.test(l)).map(l => l.replace(/^\s+- /, '')), e.message || e); }
  const file = (await ctx.vfs.glob('xml/*.xml'))[0];
  let xml = await ctx.vfs.readText(file);
  // as the Session tool writes it: a declaration, <slide …/>, no empty worksheet, zeros for a session without a class
  xml = xml.replace(/><\/[a-z_]+>/g, '/>').replace(/\n[ ]*<worksheet [^>]*\/>/g, '');
  if (!/^<metasession [^>]*metaclass_id=/.test(xml)) xml = xml.replace(/^(<metasession [^>]*?metasession_number="[^"]*")/, '$1 metaclass_id="000000000000"');
  xml = `<?xml version="1.0" encoding="utf-8"?>\n${xml}`;

  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const made = [...doc.getElementsByTagName('slide')].filter(s => !s.getAttribute('question_id') && !s.getAttribute('video_id') && !s.getAttribute('activity_id')).map(s => s.getAttribute('slide_id'));
  if (made.join() !== used.join()) errors.push('The XML doesn\'t have the deck\'s slides in the deck\'s order.');
  if (doc.getElementsByTagName('slide_group').length) errors.push('Slides in several parts can\'t be built here yet.');
  for (const w of doc.getElementsByTagName('worksheet')) if (!/^\d{12}$/.test(w.getAttribute('worksheet_id') || '')) errors.push('A worksheet has no ID.');
  return errors.length ? fail() : { xml, errors: [] };
}

globalThis.MMTValidate = { validateDeck, validateMtZip, buildXml, mmtCommit: MMT_COMMIT };
