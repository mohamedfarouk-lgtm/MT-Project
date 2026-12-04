/**
 * Deck → MT "Edit log" (Apps Script web app).
 * Adds rows to one shared Google Sheet: the changes people make in the "Check & edit slides" window, so the
 * script can learn which deck layouts it builds wrongly. It can only append rows to that one sheet.
 *
 * Deploy: Execute as "Me" (the sheet's owner), Who has access "Anyone within Nagwa". People using the window
 * then need no access to the sheet; the user column is filled here from their Google sign-in, not from the request.
 * Set the sheet: Project Settings → Script properties → SHEET_ID = <the Sheet's ID>.
 *
 * POST body (JSON): { action: "log-edits", rows: [[version, sessionId, slideId, slideTitle, grade, subject, layout,
 *   change, item, before, after], ...] }   (1–100 rows, 11 strings each, every string at most 2000 characters)
 * Answer: { ok, added } or { error }.
 */
const COLUMNS = ['Time', 'User', 'Version', 'Session', 'Slide', 'Slide title', 'Grade', 'Subject', 'Layout', 'Change', 'Item', 'Before', 'After'];
const TAB = 'Edits';

function doGet() {
  return HtmlService.createHtmlOutput('<p style="font:15px system-ui;padding:24px">Deck → MT Edit log is allowed for ' +
    Session.getActiveUser().getEmail() + '. You can close this tab.</p>');
}

function doPost(e) {
  let out;
  try { out = handle_(JSON.parse((e && e.postData && e.postData.contents) || '{}')); }
  catch (err) { out = { error: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// a cell is written as text: anything that would start a formula gets a leading apostrophe
function cell_(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function handle_(req) {
  if (req.action !== 'log-edits') throw new Error('Unknown action.');
  const rows = Array.isArray(req.rows) ? req.rows : [];
  if (!rows.length || rows.length > 100) throw new Error('Give 1–100 rows.');
  rows.forEach(function (r, i) {
    if (!Array.isArray(r) || r.length !== COLUMNS.length - 2 || !r.every(function (x) { return typeof x === 'string' && x.length <= 2000; }))
      throw new Error('Row ' + (i + 1) + ' is not 11 short texts.');
  });
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('The Edit log has no sheet yet (Script property SHEET_ID).');
  const user = Session.getActiveUser().getEmail() || 'unknown';
  const now = new Date();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(id);
    const sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
    if (sh.getLastRow() === 0) { sh.appendRow(COLUMNS); sh.setFrozenRows(1); }
    const values = rows.map(function (r) { return [now, user].concat(r.map(cell_)); });
    sh.getRange(sh.getLastRow() + 1, 1, values.length, COLUMNS.length).setValues(values);
  } finally { lock.releaseLock(); }
  return { ok: true, added: rows.length };
}
