/**
 * Deck → MT "Graphics notify" (Apps Script web app + a timer), v1.34.
 * Tells the team's Google Chat space when the Graphics team finishes items of a session someone built with Deck → MT.
 *  - Deck → MT registers each Build: { action: "watch-graphics", tag: <the deck's name = Session Tag>, session: <12 digits> }.
 *    The person is taken from their Google sign-in here, not from the request. Registering again moves the session to the
 *    last person who built it and keeps what was already announced.
 *  - Every 30 minutes (setup() makes the timer) it reads the two Graphics sheets (read only) and, for each registered
 *    session, posts one message for the rows that turned Done / Pictogram Done since the last look: which items, "N of M
 *    done", and who built it. All done → said once, and the session is no longer watched. Watches end after 60 days.
 *
 * Deploy: Execute as "Me" (someone who can open both Graphics sheets), Who has access "Anyone within Nagwa".
 * Script properties: CHAT_WEBHOOK = the Chat space's incoming webhook URL (never put it in the project files).
 */
const SLIDES_SHEET = '167G4aEN_i5noIDjBOErPP5zMhopJzKPxtqE_szOR5ik';       // MT Generation Session Figures
const QUESTIONS_SHEET = '1NeIf27K1HjyoxMSGenVu9DhB1YyKBC54LluLOjdzfmg';    // QMS Graphics Workflow
const TABS = [[SLIDES_SHEET, 'Original', 'Slide picture'], [SLIDES_SHEET, 'Edited', 'Edited picture'],
  [QUESTIONS_SHEET, 'Languages', 'Question'], [QUESTIONS_SHEET, 'Mathematics', 'Question'], [QUESTIONS_SHEET, 'Science', 'Question'],
  [QUESTIONS_SHEET, 'Business Administration', 'Question'], [QUESTIONS_SHEET, 'Social Sciences', 'Question']];
const TAG = /^[\p{L}\p{N}_ ]{3,120}$/u;
const DONE = /^(done|pictogram done)$/i;
const KEEP_DAYS = 60;

function doGet() {
  return HtmlService.createHtmlOutput('<p style="font:15px system-ui;padding:24px">Deck → MT Graphics notify is allowed for ' +
    Session.getActiveUser().getEmail() + '. You can close this tab.</p>');
}

function doPost(e) {
  let out;
  try { out = handle_(JSON.parse((e && e.postData && e.postData.contents) || '{}')); }
  catch (err) { out = { error: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

const tagKey_ = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();

function handle_(req) {
  if (req.action !== 'watch-graphics') throw new Error('Unknown action.');
  const tag = String(req.tag || '').trim(), session = String(req.session || '');
  if (!TAG.test(tag) || !/^\d{12}$/.test(session)) throw new Error('Give the session tag and the 12-digit session ID.');
  const email = Session.getActiveUser().getEmail() || '';
  if (!email) throw new Error('No Google sign-in.');
  const props = PropertiesService.getScriptProperties(), key = 'w:' + tagKey_(tag);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const old = JSON.parse(props.getProperty(key) || 'null');
    // what is already done now is not news: only later changes are announced
    const done = old ? old.done : items_(tag).filter(x => DONE.test(x.status)).map(x => x.key);
    props.setProperty(key, JSON.stringify({ tag, session, email, at: Date.now(), done }));
    return { ok: true, watching: tag, alreadyDone: done.length };
  } finally { lock.releaseLock(); }
}

// every row of the Graphics sheets, by tag: { tagKey: [{ key, kind, id, status }] }
function allItems_() {
  const by = {}, books = {};
  TABS.forEach(([book, tab, kind]) => {
    const ss = books[book] || (books[book] = SpreadsheetApp.openById(book)), sh = ss.getSheetByName(tab);
    if (!sh) return;
    const rows = sh.getDataRange().getDisplayValues(); if (!rows.length) return;
    const head = rows[0].map(h => String(h).replace(/\s+/g, ' ').trim().toLowerCase()), col = n => head.findIndex(h => h.indexOf(n) === 0);
    const cTag = col('session tag'), cSt = col('graphics status');
    if (cTag < 0 || cSt < 0) return;
    const ids = tab === 'Original' ? [['image id', 'image '], ['pictogram id', 'pictogram ']] : tab === 'Edited' ? [['figure name', 'figure ']] : [['question id', '']];
    rows.slice(1).forEach((r, i) => {
      const t = tagKey_(r[cTag]); if (!t) return;
      const id = ids.map(([h, w]) => { const v = String(r[col(h)] || '').trim(); return v ? w + v : ''; }).filter(String).join(', ') || 'row ' + (i + 2);
      (by[t] = by[t] || []).push({ key: tab + ':' + id, kind, id, status: String(r[cSt] || '').trim() });
    });
  });
  return by;
}
const items_ = tag => allItems_()[tagKey_(tag)] || [];

function check() {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  const keys = Object.keys(all).filter(k => k.indexOf('w:') === 0);
  if (!keys.length) return;
  const hook = all.CHAT_WEBHOOK;
  if (!hook) throw new Error('Set the Script property CHAT_WEBHOOK (the Chat space\'s webhook URL).');
  const by = allItems_(), now = Date.now();
  keys.forEach(k => {
    const w = JSON.parse(all[k]);
    if (now - w.at > KEEP_DAYS * 864e5) { props.deleteProperty(k); return; }
    const its = by[k.slice(2)] || [], done = its.filter(x => DONE.test(x.status)), fresh = done.filter(x => w.done.indexOf(x.key) < 0);
    if (!fresh.length) return;
    const all3 = done.length === its.length;
    post_(hook, `*Graphics: ${fresh.length} item(s) done* for ${w.tag} (session ${w.session})\n` +
      fresh.slice(0, 20).map(x => `• ${x.kind} ${x.id}: ${x.status}`).join('\n') + (fresh.length > 20 ? `\n… and ${fresh.length - 20} more` : '') +
      `\n${all3 ? '*All ' + its.length + ' done.* Press Continue in Deck → MT to go on.' : done.length + ' of ' + its.length + ' done.'}` +
      `\nBuilt by ${nameOf_(w.email)} (${w.email})`);
    if (all3) props.deleteProperty(k);
    else props.setProperty(k, JSON.stringify(Object.assign(w, { done: w.done.concat(fresh.map(x => x.key)) })));
  });
}

const nameOf_ = email => String(email).split('@')[0].split(/[._-]+/).filter(String).map(s => s[0].toUpperCase() + s.slice(1)).join(' ');

function post_(hook, text) {
  const r = UrlFetchApp.fetch(hook, { method: 'post', contentType: 'application/json; charset=UTF-8', payload: JSON.stringify({ text }), muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('Chat answered HTTP ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
}

// run once from the editor: the 30-minute timer (only one)
function setup() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'check').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('check').timeBased().everyMinutes(30).create();
}

// run once from the editor to see a message arrive in the space
function testMessage() {
  post_(PropertiesService.getScriptProperties().getProperty('CHAT_WEBHOOK'), 'Deck → MT Graphics notify is connected to this space.');
}
