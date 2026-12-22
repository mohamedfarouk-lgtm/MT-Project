// v1.34 Graphics status: the Graphics team's sheets (as Google's gviz CSV, already filtered to rows whose tag contains the deck
// name) → engine.js graphicsRows → the items the panel lists. Headers as in the real sheets (read 2026-12-08), with their
// line breaks; a near tag (… S21 vs … S2) must not count; a blank status is "not started". No network.
//   node test-graphics.js ../extension/engine.js
const fs = require('fs'), vm = require('vm');
const eng = fs.readFileSync(process.argv[2], 'utf8');
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const csvRowsSrc = /\n  function csvRows\(text\) \{[\s\S]*?\n  \}\n/.exec(eng)[0];
const a = eng.indexOf('  const GFX_DONE'), b = eng.indexOf('  async function loadGraphics');
const { graphicsRows } = vm.runInNewContext(`${csvRowsSrc}${eng.slice(a, b)}; ({ graphicsRows })`);
const TAG = 'EG_G06_T2_English_S02_Regular';
const tabs = {
  // v1.38.2 "MT Sessions Figures", tab Details: two "Image ID" columns (the placeholder's, then the library's), "Status" not "Graphics Status"
  'slides-details': '"Session ID","Session Name","Slide ID","Image ID","Source Link","Slide Number","Graphic Note","Image Link","Slide PDF","Image ID","Pictogram ID","Status","Graphics Specilaist","Session Date","Priority","Session Tagging","Writer"\n'
    + `"1","S","2","imgq_a","https://www.shutterstock.com/x","10","","","https://drive.google.com/file/d/abc/view","903123130193","","READY","","","","${TAG}",""\n`
    + `"1","S","2","imgq_b","https://www.shutterstock.com/y","11","","","https://drive.google.com/file/d/def/view","","250187142723","APPLIED","","","","${TAG} ",""\n`
    + `"1","S","2","imgq_c","https://www.shutterstock.com/z","12","","","https://drive.google.com/file/d/ghi/view","","","PENDING","","","","${TAG.toLowerCase()}",""\n`
    + `"1","S","2","imgq_d","https://www.shutterstock.com/z","13","","","","111111111111","","PENDING","","","","${TAG}1",""\n`,
  'q-languages': '"Question ID","Figures Count","Link\n(Question Package + Screenshot of whole Question + Graphics CSV)","Job ID","Session Tagging","Conduction Date","Priority","Graphics Member","Date","Graphics Status","Graphics Reviewer","Date","Output Path","Graphics Notes","Rejection Comment","Content Reviewer","Content Uploaded"\n'
    + `"163126794746","1","https://drive.google.com/drive/folders/pkg","cad74d57","${TAG}","2/6/2027","","Eman","","Pictogram Done","","","https://drive.google.com/file/d/out/view","","","","FALSE"\n`
    + `"950123479684","1","https://drive.google.com/drive/folders/pkg2","cad74d57","${TAG}","2/6/2027","","Eman","2/6/2027","done","","","javascript:alert(1)","","","","FALSE"\n`,
  'q-mathematics': '"Question ID","Session Tagging"\n',  // no status column: skipped, no crash
};
const it = graphicsRows(tabs, TAG);
const by = id => it.find(x => x.id.includes(id)) || {};
ok('rows of this tag only (stray spaces and case ignored; a longer tag that only contains it is left out)', it.length === 5 && !by('111111111111').kind);
ok('slide pictures: the library ID, status, the slide PDF link, the placeholder ID', by('903123130193').kind === 'Slide picture' && by('903123130193').id === 'image 903123130193' && by('903123130193').status === 'READY'
  && by('250187142723').id === 'pictogram 250187142723' && by('903123130193').link === 'https://drive.google.com/file/d/abc/view' && by('903123130193').ref === 'imgq_a');
ok('a picture with no library ID yet: named by its slide', by('slide 12').ref === 'imgq_c' && by('slide 12').status === 'PENDING');
ok('questions: the ID, the status from "Graphics Status" (not "Date"), the output link; a non-Drive link dropped', by('163126794746').kind === 'Question' && by('163126794746').status === 'Pictogram Done'
  && by('163126794746').link === 'https://drive.google.com/file/d/out/view' && by('950123479684').link === '');
ok('done: READY / APPLIED on the slides sheet, Done / Pictogram Done on the questions sheet: 4 of 5', it.filter(x => x.done).length === 4 && !by('slide 12').done);
ok('no tabs / empty text → no rows', graphicsRows({}, TAG).length === 0 && graphicsRows({ 'q-science': '' }, TAG).length === 0);
process.exit(fail ? 1 : 0);
