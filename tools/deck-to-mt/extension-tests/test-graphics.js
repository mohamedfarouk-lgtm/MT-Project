// v1.34 Graphics status: the Graphics team's sheets (as Google's gviz CSV, already filtered to rows whose tag contains the deck
// name) → engine.js graphicsRows → the items the panel lists. Headers as in the real sheets (read 2026-12-08), with their
// line breaks; a near tag (… S21 vs … S2) must not count; a blank status is "not started". No network.
//   node test-graphics.js ../extension/engine.js
const fs = require('fs'), vm = require('vm');
const eng = fs.readFileSync(process.argv[2], 'utf8');
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const csvRowsSrc = /\n  function csvRows\(text\) \{[\s\S]*?\n  \}\n/.exec(eng)[0];
const a = eng.indexOf('  const GFX_DONE'), b = eng.indexOf('  async function loadGraphics');
const { graphicsRows, GFX_DONE } = vm.runInNewContext(`${csvRowsSrc}${eng.slice(a, b)}; ({ graphicsRows, GFX_DONE })`);
const TAG = 'EG_G06_T2_English_S02_Regular';
const tabs = {
  'slides-original': '"Source","Slide","Image ID","Pictogram ID","Session Tag","Conduction Date\n(d/m/y)","Requested By","Graphics Member","Graphics Status","Comment"\n'
    + `"https://www.shutterstock.com/x","https://drive.google.com/file/d/abc/view","903123130193","","${TAG}","04/10/2026","Noha","","Done",""\n`
    + `"https://www.shutterstock.com/y","https://drive.google.com/file/d/def/view","","250187142723","${TAG} ","04/10/2026","Noha","","Coding",""\n`
    + `"https://www.shutterstock.com/z","https://drive.google.com/file/d/ghi/view","111111111111","","${TAG}1","04/10/2026","Noha","","",""\n`,
  'slides-edited': '"Pictogram ID","Figure name","Output Path","Pictogram Comment","Session Tag","Conduction Date\n(d/m/y)","Requested By","Graphics Member","Graphics Status"\n'
    + `"943198162539","943198162539_1","https://drive.google.com/drive/folders/out","Remove the boy","${TAG.toLowerCase()}","16/09/2026","Amany","",""\n`,
  'q-languages': '"Question ID","Figures Count","Link\n(Question Package + Screenshot of whole Question + Graphics CSV)","Job ID","Session Tagging","Conduction Date","Priority","Graphics Member","Date","Graphics Status","Graphics Reviewer","Date","Output Path","Graphics Notes","Rejection Comment","Content Reviewer","Content Uploaded"\n'
    + `"163126794746","1","https://drive.google.com/drive/folders/pkg","cad74d57","${TAG}","2/6/2027","","Eman","","Pictogram Done","","","https://drive.google.com/file/d/out/view","","","","FALSE"\n`
    + `"950123479684","1","https://drive.google.com/drive/folders/pkg2","cad74d57","${TAG}","2/6/2027","","Eman","2/6/2027","done","","","javascript:alert(1)","","","","FALSE"\n`,
  'q-mathematics': '"Question ID","Session Tagging"\n',  // no status column: skipped, no crash
};
const it = graphicsRows(tabs, TAG);
const by = id => it.find(x => x.id.includes(id)) || {};
ok('rows of this tag only (stray spaces and case ignored; a longer tag that only contains it is left out)', it.length === 5 && !by('111111111111').kind);
ok('slide pictures: image or pictogram ID, status, the slide link', by('903123130193').kind === 'Slide picture' && by('903123130193').id === 'image 903123130193' && by('903123130193').status === 'Done'
  && by('250187142723').id === 'pictogram 250187142723' && by('903123130193').link === 'https://drive.google.com/file/d/abc/view');
ok('edited pictures: the figure name; blank status kept blank (shown "not started")', by('943198162539_1').kind === 'Edited picture' && by('943198162539_1').id === 'figure 943198162539_1' && by('943198162539_1').status === '');
ok('questions: the ID, the status from "Graphics Status" (not "Date"), the output link; a non-Drive link dropped', by('163126794746').kind === 'Question' && by('163126794746').status === 'Pictogram Done'
  && by('163126794746').link === 'https://drive.google.com/file/d/out/view' && by('950123479684').link === '');
ok('done = Done / Pictogram Done, any case: 3 of 5', it.filter(x => GFX_DONE.test(x.status)).length === 3);
ok('no tabs / empty text → no rows', graphicsRows({}, TAG).length === 0 && graphicsRows({ 'q-science': '' }, TAG).length === 0);
process.exit(fail ? 1 : 0);
