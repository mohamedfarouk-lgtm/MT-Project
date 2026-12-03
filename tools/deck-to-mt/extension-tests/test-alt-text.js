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
ok('counts: 2 from alt text, 1 from comments', rep.alt === 2 && rep.used === 1);
process.exit(fail ? 1 : 0);
