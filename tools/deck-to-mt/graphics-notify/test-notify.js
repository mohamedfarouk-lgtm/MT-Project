// Runs tools/deck-to-mt/graphics-notify/Code.gs against mocked Apps Script services (sheets, properties, Chat webhook).
//   node test-notify.js Code.gs
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(process.argv[2], 'utf8');
const TAG = 'EG_G06_T2_English_S02_Regular';
const H_DET = ['Session ID', 'Session Name', 'Slide ID', 'Image ID', 'Source Link', 'Slide Number', 'Graphic Note', 'Image Link', 'Slide PDF', 'Image ID', 'Pictogram ID', 'Status', 'Graphics Specilaist', 'Session Date', 'Priority', 'Session Tagging', 'Writer'];
const det = (ref, lib, status, tag) => ['1', 'S', '2', ref, 's', '7', '', '', '', lib, '', status, '', '', '', tag, ''];
const H_Q = ['Question ID', 'Figures Count', 'Link\n(Question Package + Screenshot of whole Question + Graphics CSV)', 'Job ID', 'Session Tagging', 'Conduction Date', 'Priority', 'Graphics Member', 'Date', 'Graphics Status'];
function world() {
  const tabs = {
    Details: [H_DET, det('imgq_a', '', 'PENDING', TAG), det('imgq_z', '111111111111', 'READY', 'EG_G06_T2_English_S03_Regular')],
    Languages: [H_Q, ['163126794746', '1', '', '', TAG, '', '', '', '2/6/2027', 'Done'], ['950123479684', '1', '', '', ` ${TAG.toLowerCase()} `, '', '', '', '', '']],
    Mathematics: [H_Q], Science: [H_Q], 'Business Administration': [H_Q], 'Social Sciences': [H_Q],
  };
  const props = { CHAT_WEBHOOK: 'https://chat.googleapis.com/v1/spaces/X/messages?key=k&token=t' }, posts = [], triggers = [], opened = [], writes = [], maxRows = { n: 2000 };
  const ctx = {
    SpreadsheetApp: { openById: id => { opened.push(id); return { getSheetByName: n => tabs[n] && { getDataRange: () => ({ getDisplayValues: () => tabs[n].map(r => r.slice()) }), getMaxRows: () => maxRows.n, insertRowsAfter: (a, k) => { maxRows.n += k; },
      getRange: (r, c) => ({ setValue: v => { if (r > maxRows.n) throw new Error('outside the sheet'); while (tabs[n].length < r) tabs[n].push(tabs[n][0].map(() => '')); tabs[n][r - 1][c - 1] = v; writes.push([n, r, c, v]); } }) } }; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Session: { getActiveUser: () => ({ getEmail: () => ctx.me }) }, me: 'mohamed.abdelaziz@nagwa.com',
    UrlFetchApp: { fetch: (u, o) => { posts.push({ u, text: JSON.parse(o.payload).text }); return { getResponseCode: () => 200, getContentText: () => '{}' }; } },
    ScriptApp: { getProjectTriggers: () => triggers, deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), newTrigger: f => ({ timeBased: () => ({ everyMinutes: m => ({ create: () => triggers.push({ getHandlerFunction: () => f, m }) }) }) }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } }, HtmlService: {},
  };
  vm.createContext(ctx); vm.runInContext(code, ctx);
  const post = req => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(req) } }).s);
  return { ctx, tabs, props, posts, triggers, post, writes, maxRows };
}
let fail = 0; const ok = (n, c, x) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : '  ' + JSON.stringify(x))); if (!c) fail++; };

{ const w = world();
  let r = w.post({ action: 'watch-graphics', tag: TAG, session: '589108539046', email: 'someone.else@nagwa.com' });
  const st = JSON.parse(w.props['w:' + TAG.toLowerCase()] || '{}');
  ok('register: the person from the sign-in (not the request); what is already done is not news', r.ok && r.alreadyDone === 1 && st.email === 'mohamed.abdelaziz@nagwa.com' && st.session === '589108539046', { r, st });
  w.ctx.check(); ok('nothing new → no message', w.posts.length === 0, w.posts);
  w.tabs.Details[1][11] = 'READY'; w.tabs.Details[1][9] = '903123130193'; w.ctx.check();
  ok('a row turns Done → one message: the item, N of M, who built it', w.posts.length === 1 && /1 item\(s\) done\* for EG_G06_T2_English_S02_Regular \(session 589108539046\)/.test(w.posts[0].text)
    && /• Slide picture image 903123130193: READY/.test(w.posts[0].text) && /2 of 3 done\./.test(w.posts[0].text) && /Built by Mohamed Abdelaziz \(mohamed\.abdelaziz@nagwa\.com\)/.test(w.posts[0].text)
    && !/111111111111/.test(w.posts[0].text) && w.posts[0].u === w.props.CHAT_WEBHOOK, w.posts);
  w.ctx.check(); ok('not said twice', w.posts.length === 1);
  w.tabs.Details[1][11] = 'APPLIED'; w.ctx.check(); ok('READY → APPLIED is not news', w.posts.length === 1);
  w.ctx.me = 'maria.martinez@nagwa.com'; r = w.post({ action: 'watch-graphics', tag: TAG, session: '589108539046' });
  ok('registered again by someone else → theirs now, the announced items kept', r.ok && r.alreadyDone === 2 && JSON.parse(w.props['w:' + TAG.toLowerCase()]).email === 'maria.martinez@nagwa.com');
  w.tabs.Languages[2][9] = 'pictogram done'; w.ctx.check();
  ok('the last one (tag written with spaces / small letters) → "All 3 done", watch ended', w.posts.length === 2 && /\*All 3 done\.\*/.test(w.posts[1].text) && /Question 950123479684: pictogram done/.test(w.posts[1].text) && /Built by Maria Martinez/.test(w.posts[1].text) && !w.props['w:' + TAG.toLowerCase()], w.posts[1]); }
{ const w = world();
  const bad = [{ action: 'watch-graphics', tag: "x' or 1", session: '589108539046' }, { action: 'watch-graphics', tag: TAG, session: '123' }, { action: 'log-edits', tag: TAG, session: '589108539046' }].map(w.post);
  ok('a bad tag, a bad session ID, another action → refused, nothing stored', bad.every(x => x.error) && !Object.keys(w.props).some(k => k.startsWith('w:')), bad);
  w.ctx.me = ''; ok('no sign-in → refused', !!w.post({ action: 'watch-graphics', tag: TAG, session: '589108539046' }).error); }
{ const w = world();
  w.post({ action: 'watch-graphics', tag: TAG, session: '589108539046' });
  const k = 'w:' + TAG.toLowerCase(); w.props[k] = JSON.stringify({ ...JSON.parse(w.props[k]), at: Date.now() - 61 * 864e5 });
  w.tabs.Details[1][11] = 'READY'; w.ctx.check(); ok('watches end after 60 days', !w.props[k] && w.posts.length === 0);
  delete w.props.CHAT_WEBHOOK; w.post({ action: 'watch-graphics', tag: TAG, session: '589108539046' });
  let err = ''; try { w.ctx.check(); } catch (e) { err = e.message; } ok('no webhook set → a clear error', /CHAT_WEBHOOK/.test(err), err);
  w.ctx.setup(); w.ctx.setup(); ok('setup: one 30-minute timer, however often it is run', w.triggers.length === 1 && w.triggers[0].m === 30); }
// v1.38.2: the sheet is the Session tool's own list: nothing is written on it
{ const w = world(); const r = w.post({ action: 'add-graphics-rows', tag: TAG, session: '589108539046', rows: [{ source: 'https://x.y/z', slide: 'https://docs.google.com/presentation/d/1GXN7BvY5eFl8ndtsu7TFRGtuQdwWO3M28iF9iFnYeUI/edit' }] });
  ok('add rows (v1.38.1) is gone: refused, nothing written', /Unknown action/.test(r.error) && w.writes.length === 0, r); }
process.exit(fail ? 1 : 0);
