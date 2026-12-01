/**
 * Deck → MT comments API (read-only). Returns, for each slide of a Google Slides deck, its pictures
 * (with position and alt text) and the image comments attached to them, as JSON.
 * Deployed: Execute as "Me", access "Anyone". It never writes to any deck.
 * Usage: <web app url>?deck=<Slides link or ID>
 */
function doGet(e) {
  let out;
  try { out = pictures_(deckId_(e && e.parameter && e.parameter.deck)); }
  catch (err) { out = { error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function deckId_(v) {
  const m = String(v || '').match(/\/presentation\/d\/([\w-]{20,})/) || String(v || '').match(/^([\w-]{20,})$/);
  if (!m) throw new Error('That is not a Google Slides link.');
  return m[1];
}

function readDeck_(id) {
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
  const base = 'https://slides.googleapis.com/v1/presentations/' + id;
  const el = 'objectId,title,description,size,transform,image(sourceUrl)';
  const f1 = 'pageSize,slides(objectId,pageElements(' + el + ',elementGroup(children(' + el + ',elementGroup))))';
  const r = UrlFetchApp.fetch(base + '?fields=' + encodeURIComponent(f1), { headers: auth, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Could not read the deck (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 300));
  const deck = JSON.parse(r.getContentText());
  deck.comments = [];
  let token = '';
  do {
    const u = 'https://www.googleapis.com/drive/v3/files/' + id + '/comments?pageSize=100&includeDeleted=false&fields=' +
      encodeURIComponent('nextPageToken,comments(id,content,anchor,resolved,deleted,quotedFileContent)') + (token ? '&pageToken=' + token : '');
    const x = UrlFetchApp.fetch(u, { headers: auth, muteHttpExceptions: true });
    if (x.getResponseCode() !== 200) throw new Error('Could not read the comments (' + x.getResponseCode() + '): ' + x.getContentText().slice(0, 300));
    const p = JSON.parse(x.getContentText());
    deck.comments = deck.comments.concat(p.comments || []);
    token = p.nextPageToken || '';
  } while (token);
  return deck;
}

function compose_(p, c) { // parent transform applied to a child (scale + translate only)
  if (!p) return c;
  return { scaleX: p.scaleX * c.scaleX, scaleY: p.scaleY * c.scaleY, translateX: p.translateX + p.scaleX * c.translateX, translateY: p.translateY + p.scaleY * c.translateY };
}

function pictures_(id) {
  const deck = readDeck_(id);
  const byPage = {};
  const slides = (deck.slides || []).map(function (s, i) {
    const pics = [];
    const walk = function (els, parent) {
      (els || []).forEach(function (e) {
        const t = compose_(parent, Object.assign({ scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 }, e.transform || {}));
        if (e.image) {
          const w = ((e.size && e.size.width && e.size.width.magnitude) || 0) * t.scaleX, h = ((e.size && e.size.height && e.size.height.magnitude) || 0) * t.scaleY;
          pics.push({ objectId: e.objectId, alt: ((e.title || '') + ' ' + (e.description || '')).trim(), x: Math.round(t.translateX), y: Math.round(t.translateY), w: Math.round(w), h: Math.round(h), comments: [] });
        }
        if (e.elementGroup) walk(e.elementGroup.children, t);
      });
    };
    walk(s.pageElements, null);
    const o = { slide: i + 1, slideId: s.objectId, pictures: pics, slideComments: [], staleTargets: [] };
    byPage[s.objectId] = o;
    return o;
  });
  let orphan = 0;
  (deck.comments || []).forEach(function (c) {
    if (c.deleted) return;
    let a = {};
    try { a = JSON.parse(c.anchor || '{}'); } catch (e) {}
    const text = (c.content || '').trim();
    const pageId = a.page || (a.pages && a.pages[0]);
    const s = byPage[pageId];
    if (!s) { orphan++; return; } // the slide it was written on is no longer in the deck
    const t = (a.targets || [])[0];
    const p = s.pictures.filter(function (x) { return x.objectId === t; })[0];
    if (p) p.comments.push(text);
    else if (a.type === 'shape') s.staleTargets.push(text); // written on a picture that was since deleted or replaced
    else s.slideComments.push(text);
  });
  return { deckId: id, pageSize: deck.pageSize, slides: slides, commentsOnRemovedSlides: orphan };
}
