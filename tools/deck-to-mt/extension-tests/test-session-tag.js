// node test-session-tag.js ../extension/engine.js — the session tag the Questions tool asks for before sending questions whose
// pictures go to the graphics team gets the deck's name (v1.16). The form below copies the Questions tool's own
// promptForSessionTags (read 2026-12-03). Needs: cd ../mmt && npm ci (jsdom).
const fs = require('fs'), path = require('path');
const { JSDOM } = require(path.join(__dirname, '../mmt/node_modules/jsdom'));
const src = fs.readFileSync(process.argv[2], 'utf8');
const a = src.indexOf('  function qatSessionTag(d, tag, st) {');
const qatSessionTag = new Function(src.slice(a, src.indexOf('\n  }\n', a) + 4) + '\nreturn qatSessionTag;')();
const TAG = 'EG_G02_T1_Connect Plus_S07_Final Revision';

// the tool's form: one input per language, Skip / Add to sheet; tag must be in the sheet; other grade → "Add anyway" first
function form({ sheet = [TAG], langs = ['Original'], otherGrade = false, sheetLoaded = true } = {}) {
  const d = new JSDOM('<body><button id="sendToQmsBtn">Send to QMS</button></body>').window.document;
  const res = { result: undefined };
  const m = d.createElement('div'); m.className = 'session-tag-modal';
  const ins = langs.map(l => { const i = d.createElement('input'); i.className = 'session-tag-input'; i.dataset.lang = l; m.append(i); return i; });
  const p = d.createElement('p'); p.className = 'session-tag-error'; m.append(p);
  const skip = d.createElement('button'); skip.className = 'btn session-tag-skip'; skip.textContent = 'Skip'; skip.onclick = () => { res.result = null; m.remove(); };
  const add = d.createElement('button'); add.className = 'btn session-tag-confirm'; add.textContent = 'Add to sheet'; m.append(skip, add);
  if (!sheetLoaded) { add.disabled = true; p.textContent = 'Could not load the session tags sheet: HTTP 500'; }
  let warned = false;
  add.onclick = () => {
    if (!ins.every(i => sheet.includes(i.value.trim()))) { p.textContent = "This tag is not in the sessions sheet (Sessions' Statuses). Copy it again from the sheet."; return; }
    if (otherGrade && !warned) { warned = true; p.textContent = 'This tag is for a different grade than the section (EG_G03_T1_). Click "Add anyway" if you\'re sure.'; add.textContent = 'Add anyway'; return; }
    res.result = Object.fromEntries(ins.map(i => [i.dataset.lang, i.value])); m.remove();
  };
  d.body.append(m);
  return { d, res };
}
const run = f => { const st = {}; for (let i = 0; i < 5; i++) qatSessionTag(f.d, TAG, st); return st; };
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };

let f = form(); let st = run(f);
ok('deck name given and "Add to sheet" pressed', st.filled && !st.missing && f.res.result && f.res.result.Original === TAG);

f = form({ otherGrade: true }); st = run(f);
ok('other grade: "Add anyway" pressed once, noted', f.res.result && f.res.result.Original === TAG && st.clicks === 2 && /different grade/.test(st.anyway));

f = form({ sheet: ['EG_G02_T1_Connect Plus_S06_Final Revision'] }); st = run(f);
ok('tag not in the sheet: reported, form closed, Skip never pressed (nothing sent)', /not in the sessions sheet/.test(st.missing) && f.res.result === undefined && !f.d.querySelector('.session-tag-modal'));

f = form({ sheetLoaded: false }); st = run(f);
ok('sheet not loaded: reported, form closed, nothing sent', /Could not load/.test(st.missing) && f.res.result === undefined && !f.d.querySelector('.session-tag-modal'));

f = form({ langs: ['Original', 'Translated'], sheet: [TAG] }); st = run(f);
ok('two languages: both fields get the tag', f.res.result && f.res.result.Original === TAG && f.res.result.Translated === TAG);

const d = new JSDOM('<body><input class="other"><button id="sendToQmsBtn">Send</button></body>').window.document;
st = {}; qatSessionTag(d, TAG, st);
ok('no form: nothing touched', !st.filled && !st.missing);
process.exit(fail ? 1 : 0);
