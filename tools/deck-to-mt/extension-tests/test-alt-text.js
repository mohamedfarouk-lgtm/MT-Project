// node test-alt-text.js ../extension/engine.js — picture IDs: the alt text (from the comments API) wins over comments (v1.15.2).
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = (head, end) => { const a = src.indexOf(head); if (a < 0) throw new Error('not found: ' + head); return src.slice(a, src.indexOf(end, a) + end.length); };
const imgSource = new Function(grab('  function imgSource(text) {', '\n  }\n') + '\nreturn imgSource;')();
const applyComments = new Function('imgSource', grab('  function applyComments(slides, apiData) {', '\n  }\n') + '\nreturn applyComments;')(imgSource);

const at = (x, extra) => ({ x, y: 100000, w: 900000, h: 900000, ...extra });
const slides = [{ n: 5, pics: [at(0, { src: '' }), at(1000000, { src: '' }), at(2000000, { src: '' }), at(3000000, { src: 'Pictogram ID: 111111111111' })] }];
const api = { slides: [{ pictures: [
  at(0, { alt: 'Graphics: 913175782063', comments: ['Graphics: 835151860354'] }),  // alt and comment differ → alt
  at(1000000, { alt: '', comments: ['Graphics: 564172629084'] }),                   // no alt → comment
  at(2000000, { alt: 'Image ID: 762192570730', comments: ['Graphics: https://www.shutterstock.com/x'] }),  // alt ID beats a link comment
  at(3000000, { alt: 'Graphics: 222222222222', comments: [] }),                     // export already had alt text → kept
], slideComments: [], staleTargets: [] }] };
const rep = applyComments(slides, api);
const got = slides[0].pics.map(p => p.src);
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : `  (got ${JSON.stringify(got)})`)); if (!c) fail++; };
ok('alt text wins over a different comment', got[0] === 'Graphics: 913175782063');
ok('comment used when there is no alt text', got[1] === 'Graphics: 564172629084');
ok('alt text ID wins over a link comment', got[2] === 'Image ID: 762192570730');
ok("export's own alt text kept", got[3] === 'Pictogram ID: 111111111111');
ok('counts: 3 from alt text (one already in the export), 1 from comments', rep.alt === 3 && rep.used === 1);
const s2 = [{ n: 6, pics: [at(5000000, { src: 'Graphics: 333333333333' })] }];
const r2 = applyComments(s2, { slides: [{ pictures: [], slideComments: [], staleTargets: [] }] });
ok('export alt text counted even when the picture is not matched to the comments service', r2.alt === 1 && r2.unpaired === 0);
// v1.16: an ID or link followed by `graphics_team: <edits>` goes to Graphic, with the edits as the note
const g1 = imgSource('Graphics: 865174687891 graphics_team: make the ginger root brown');
ok('ID + graphics_team → Graphic, linked to the pictogram, edits kept', g1.kind === 'link' && g1.edit && g1.link === 'https://images.nagwa.com/pictogram/865174687891.svg' && g1.note === 'ID: 865174687891. make the ginger root brown');
const g2 = imgSource('Image ID: 762192570730\ngraphics_team: crop the left side');
ok('Image ID + graphics_team → linked to the image page', g2.kind === 'link' && g2.link === 'https://content.nagwa.com/images/info/762192570730' && /^Image ID/.test(g2.note));
const g3 = imgSource('https://www.shutterstock.com/image-vector/x-123 graphics_team: remove the text');
ok('link + graphics_team → the link, edits as the note', g3.kind === 'link' && g3.link === 'https://www.shutterstock.com/image-vector/x-123' && g3.note === 'remove the text');
ok('plain ID still placed by ID', imgSource('Graphics: 913175782063').kind === 'auto');
ok('Pictogram ID still placed by ID', imgSource('Pictogram ID: 434194363657').kind === 'pictogram');
// v1.36.1 a question picture's alt-text ID becomes the question's @GRAPHIC_NOTE
const questionNotes = new Function('imgSource', grab('  function questionPictureNotes(body, slide) {', '\n  }\n') + '\nreturn questionPictureNotes;')(imgSource);
const question = '@STEM\nLook at the picture.';
const apply = (...sources) => questionNotes(question, { images: sources.length, pics: sources.map(src => ({ src })) });
ok('new and updated question text can carry typed and bare alt IDs', apply('Image ID: 762192570730', 'Pictogram ID: 434194363657', 'Asset 913175782063') === question + '\n\n@GRAPHIC_NOTE Image ID: 762192570730\n\n@GRAPHIC_NOTE Pictogram ID: 434194363657\n\n@GRAPHIC_NOTE 913175782063');
ok('missing, ambiguous, overlong and edit-request IDs keep the missing-source check', [apply('Screenshot.png'), apply('Image ID: 7621925707301'), apply('111111111111 or 222222222222'), apply('111111111111', 'unknown'), apply('111111111111 graphics_team: crop')].every(body => body === question));
const authored = question + '\n@GRAPHIC_NOTE use this reference';
ok('authored question note stays intact', questionNotes(authored, {images:1,pics:[{src:'111111111111'}]}) === authored);
ok('an off-canvas screenshot is ignored, the shown picture still gives its note', questionNotes(question, { images: 2, questionImages: 1, pics: [{ src: 'Image ID: 762192570730' }, { src: 'Screenshot.png', off: true }] }) === question + '\n\n@GRAPHIC_NOTE Image ID: 762192570730');
ok('a grouped drawing without an ID keeps the missing-source check', questionNotes(question, { images: 2, questionImages: 2, pics: [{ src: 'Image ID: 762192570730' }] }) === question);
process.exit(fail ? 1 : 0);
