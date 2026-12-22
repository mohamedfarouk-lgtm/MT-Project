// Runs tools/deck-to-mt/graphics-notify/Code.gs against mocked Apps Script services (sheets, properties, Chat webhook).
//   node test-notify.js Code.gs
const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync(process.argv[2], 'utf8');
const TAG = 'EG_G06_T2_English_S02_Regular';
const H_ORIG = ['Source', 'Slide', 'Image ID', 'Pictogram ID', 'Session Tag', 'Conduction Date\n(d/m/y)', 'Requested By', 'Graphics Member', 'Graphics Status', 'Comment'];
const H_Q = ['Question ID', 'Figures Count', 'Link\n(Question Package + Screenshot of whole Question + Graphics CSV)', 'Job ID', 'Session Tagging', 'Conduction Date', 'Priority', 'Graphics Member', 'Date', 'Graphics Status'];
function world() {
  const tabs = {
    Original: [H_ORIG, ['s', 'https://drive.google.com/x', '903123130193', '', TAG, '', 'Noha', '', 'Coding', ''], ['s', '', '111111111111', '', 'EG_G06_T2_English_S03_Regular', '', '', '', 'Done', '']],
    Edited: [['Pictogram ID', 'Figure name', 'Output Path', 'Pictogram Comment', 'Session Tag', 'Conduction Date', 'Requested By', 'Graphics Member', 'Graphics Status']],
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
  w.tabs.Original[1][8] = 'Done'; w.ctx.check();
  ok('a row turns Done → one message: the item, N of M, who built it', w.posts.length === 1 && /1 item\(s\) done\* for EG_G06_T2_English_S02_Regular \(session 589108539046\)/.test(w.posts[0].text)
    && /• Slide picture image 903123130193: Done/.test(w.posts[0].text) && /2 of 3 done\./.test(w.posts[0].text) && /Built by Mohamed Abdelaziz \(mohamed\.abdelaziz@nagwa\.com\)/.test(w.posts[0].text)
    && !/111111111111/.test(w.posts[0].text) && w.posts[0].u === w.props.CHAT_WEBHOOK, w.posts);
  w.ctx.check(); ok('not said twice', w.posts.length === 1);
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
  w.tabs.Original[1][8] = 'Done'; w.ctx.check(); ok('watches end after 60 days', !w.props[k] && w.posts.length === 0);
  delete w.props.CHAT_WEBHOOK; w.post({ action: 'watch-graphics', tag: TAG, session: '589108539046' });
  let err = ''; try { w.ctx.check(); } catch (e) { err = e.message; } ok('no webhook set → a clear error', /CHAT_WEBHOOK/.test(err), err);
  w.ctx.setup(); w.ctx.setup(); ok('setup: one 30-minute timer, however often it is run', w.triggers.length === 1 && w.triggers[0].m === 30); }
// v1.38.1: rows the Session tool's send did not put on the sheet
{ const w = world(), S = '589108539046', D = 'https://docs.google.com/presentation/d/1GXN7BvY5eFl8ndtsu7TFRGtuQdwWO3M28iF9iFnYeUI/edit#slide=id.p53', A = 'https://drive.google.com/file/d/1gDcFgL_BUo35qZbNiBBpFT90D6EtTMZL/view?usp=drive_link', B = 'https://www.shutterstock.com/image-photo/x-1';
  // the Conduction Date formula fills the column far below the last request
  for (let i = 0; i < 5; i++) w.tabs.Original.push(['', '', '', '', '', '', '', '', '', '']); w.tabs.Original.forEach((r, i) => { if (i) r[5] = 'formula'; });
  const add = (rows, x) => w.post({ action: 'add-graphics-rows', tag: TAG, session: S, rows, ...x });
  let r = add([{ source: A, slide: D }, { source: B, slide: D }, { source: B, slide: D }]);
  ok('add rows: right below the last request, once each', r.ok && r.added === 2 && r.present === 0 && w.tabs.Original[3][0] === A && w.tabs.Original[4][0] === B && w.tabs.Original[3][1] === D && w.tabs.Original[3][4] === TAG && w.tabs.Original[3][6] === 'Mohamed Abdelaziz', { r, t: w.tabs.Original });
  ok('add rows: only Source, Slide, Session Tag, Requested By; the date formula and other rows untouched', w.writes.length === 8 && w.writes.every(x => x[0] === 'Original' && x[1] >= 4 && [1, 2, 5, 7].includes(x[2])) && w.tabs.Original.every((x, i) => !i || x[5] === 'formula'), w.writes);
  r = add([{ source: A.replace('drive_link', 'sharing'), slide: D }]); ok('add rows: the same Drive file again → already there', r.ok && r.added === 0 && r.present === 1 && w.writes.length === 8, r);
  r = add([{ source: A, slide: D }], { tag: 'EG_G09_T2_English_S02_Regular' }); ok('add rows: the same picture for another session is added', r.added === 1);
  const bad = [add([]), add(Array(51).fill({ source: B, slide: D })), add([{ source: '=1+1', slide: D }]), add([{ source: B, slide: 'https://evil.example/' }]), add([{ source: B, slide: D }], { tag: "x' or 1" }), add([{ source: B, slide: D }], { session: '1' }), add('x'), add([null])];
  ok('add rows: none, too many, a formula, another site, bad tag or session → refused, nothing written', bad.every(x => x.error) && w.writes.length === 12, bad);
  w.ctx.me = ''; ok('add rows: no sign-in → refused', !!add([{ source: B, slide: D }]).error && w.writes.length === 12);
  const w2 = world(); w2.maxRows.n = 3; r = w2.post({ action: 'add-graphics-rows', tag: TAG, session: S, rows: [{ source: B, slide: D }] }); ok('add rows: a full sheet gets a new row', r.added === 1 && w2.maxRows.n === 4, r);
  const w3 = world(); w3.ctx.me = '=evil@nagwa.com'; w3.post({ action: 'add-graphics-rows', tag: TAG, session: S, rows: [{ source: B, slide: D }] }); ok('add rows: a name that looks like a formula is written as text', w3.writes.every(x => !/^[=+@-]/.test(x[3])), w3.writes); }
process.exit(fail ? 1 : 0);
