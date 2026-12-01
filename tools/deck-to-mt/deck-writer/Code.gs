/**
 * Deck → MT "Deck writer" (Apps Script web app).
 * Replaces temporary question IDs in a Google Slides deck with the real QMS IDs, and nothing else.
 *
 * Deploy: Execute as "User accessing the web app", Who has access "Anyone within Nagwa".
 * So every edit is made with the person's OWN Google account and their own edit rights on the deck.
 *
 * POST body (JSON): { action: "replace-question-ids", deck: "<Slides ID or link>", pairs: [["tmp1","123456789012"], ...], dry: true|false }
 * Only text lines of the form  question_id: <value>  are changed, and only when <value> is exactly a given temporary ID,
 * or that ID followed by a part number (tmp.1 → 123456789012.1). Whole-ID match: "new1" never matches "new10".
 * dry: true → reports where each ID was found, changes nothing.
 * Answer: { ok, user, dry, results: { "<tmp>": { newId, slides: [slide numbers], replaced: n } } }
 */
function doGet() {
  // Opening the URL once in a browser asks the person to allow the script; after that the extension can call it.
  return HtmlService.createHtmlOutput('<p style="font:15px system-ui;padding:24px">Deck → MT Deck writer is allowed for ' +
    Session.getActiveUser().getEmail() + '. You can close this tab and press <b>Retry</b> in the Deck → MT panel.</p>');
}

function doPost(e) {
  let out;
  try { out = handle_(JSON.parse((e && e.postData && e.postData.contents) || '{}')); }
  catch (err) { out = { error: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(req) {
  if (req.action !== 'replace-question-ids') throw new Error('Unknown action.');
  const m = String(req.deck || '').match(/\/presentation\/d\/([\w-]{20,})/) || String(req.deck || '').match(/^([\w-]{20,})$/);
  if (!m) throw new Error('That is not a Google Slides deck ID.');
  const pairs = Array.isArray(req.pairs) ? req.pairs : [];
  if (!pairs.length || pairs.length > 200) throw new Error('No ID pairs given.');
  const map = {};
  pairs.forEach(function (p) {
    const tmp = String(p[0] || ''), id = String(p[1] || '');
    if (!/^[\w.\-]{1,64}$/.test(tmp) || !/^\d{12}$/.test(id)) throw new Error('Bad ID pair: ' + tmp + ' → ' + id);
    map[tmp] = id;
  });
  const dry = !!req.dry;
  const results = {};
  Object.keys(map).forEach(function (t) { results[t] = { newId: map[t], slides: [], replaced: 0 }; });

  const pres = SlidesApp.openById(m[1]);
  pres.getSlides().forEach(function (slide, i) {
    eachShape_(slide.getPageElements(), function (shape) {
      const text = shape.getText();
      // bottom-up, so replacing a value of a different length doesn't shift the positions of lines not yet handled
      text.getParagraphs().reverse().forEach(function (para) {
        const range = para.getRange();
        const line = range.asString().replace(/[\r\n\u000b]+$/, '');
        const lm = line.match(/^(\s*question_id\s*:\s*)(\S+)\s*$/i);
        if (!lm) return;
        const value = lm[2];
        // exact temporary ID, or the ID + ".<part>"
        const mm = value.match(/^(.+?)(\.\d{1,2})?$/);
        let tmp = null, suffix = '';
        if (map[value] !== undefined) tmp = value;
        else if (mm && mm[2] && map[mm[1]] !== undefined) { tmp = mm[1]; suffix = mm[2]; }
        if (tmp === null) return;
        const r = results[tmp];
        if (r.slides.indexOf(i + 1) < 0) r.slides.push(i + 1);
        if (dry) return;
        // replace only the value characters inside this paragraph
        const start = range.getStartIndex() + lm[1].length;
        text.getRange(start, start + value.length).setText(map[tmp] + suffix);
        r.replaced++;
      });
    });
  });
  if (!dry) pres.saveAndClose();
  return { ok: true, user: Session.getActiveUser().getEmail(), dry: dry, results: results };
}

function eachShape_(elements, fn) {
  elements.forEach(function (el) {
    const t = el.getPageElementType();
    if (t === SlidesApp.PageElementType.SHAPE) fn(el.asShape());
    else if (t === SlidesApp.PageElementType.GROUP) eachShape_(el.asGroup().getChildren(), fn);
  });
}
