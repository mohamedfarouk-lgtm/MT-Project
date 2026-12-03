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
import { validateSessionCsv, resetXmlBuilderCaches } from './src/js/pipeline/xmlBuilder.js';
import { isMergedPptxBasename, skippingValidationsFromSheetRows } from './src/js/shared/sessionCsv.js';
import { initSectionsValidationResults } from './src/js/shared/sectionValidator.js';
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

globalThis.MMTValidate = { validateDeck, validateMtZip, mmtCommit: MMT_COMMIT };
