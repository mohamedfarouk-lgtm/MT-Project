// node test-notes.js ../extension/engine.js — teacher notes: "Engagement:" tag removed, "Blanks:" line second (v1.16).
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const a = src.indexOf('  function teacherNotes(text) {');
const teacherNotes = new Function(src.slice(a, src.indexOf('\n  }\n', a) + 4) + '\nreturn teacherNotes;')();
let fail = 0; const ok = (n, got, want) => { const c = got === want; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : `\n  got:  ${JSON.stringify(got)}\n  want: ${JSON.stringify(want)}`)); if (!c) fail++; };
// S07 slide 5's notes, as written
ok('Blanks moved to the second line, tag kept',
  teacherNotes('Blanks: (randm, randp, a, ucklin)\nEngagement: Point to each picture and ask.\nSource: Reader: The Gingerbread Man'),
  'Point to each picture and ask.\nBlanks: (randm, randp, a, ucklin)\nSource: Reader: The Gingerbread Man');
ok('already second: unchanged', teacherNotes('Engagement: Read the story.\nBlanks: (catch, help, home)'), 'Read the story.\nBlanks: (catch, help, home)');
ok('"Blank:" spelling too', teacherNotes('Blank: (ove)\nEngagement: Say the word.'), 'Say the word.\nBlank: (ove)');
ok('no Blanks: only the tag removed', teacherNotes('Engagement: Ask the class.\nSource: Book'), 'Ask the class.\nSource: Book');
ok('only Blanks', teacherNotes('Blanks: (a, b)'), 'Blanks: (a, b)');
ok('no notes', teacherNotes(''), '');
process.exit(fail ? 1 : 0);
