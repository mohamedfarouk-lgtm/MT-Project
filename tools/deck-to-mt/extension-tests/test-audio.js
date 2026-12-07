// node test-audio.js ../extension/engine.js — listening scripts (v1.22–v1.23): audio_script lines taken out of the question,
// speakers written `Name (Voice): words` (several on one line too), the voices the Questions tool has, its defaults.
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = (head, end) => { const a = src.indexOf(head); if (a < 0) throw new Error('not found: ' + head); return src.slice(a, src.indexOf(end, a) + end.length); };
const line = head => { const a = src.indexOf(head); if (a < 0) throw new Error('not found: ' + head); return src.slice(a, src.indexOf('\n', a)); };
const code = [line('  const AUDIO_KEY = '), line('  const DECK_KEY = '), line('  const TTS_VOICES = '), line('  const voiceOf = '), line('  const END_AUDIO = '),
  grab('  function audioSegments(script) {', '\n  }\n'), grab('  function takeAudio(lines, first = 0) {', '\n  }\n')].join('\n');
const m = new Function(code + '\nreturn { audioSegments, takeAudio };')();
let fail = 0; const ok = (n, c, got) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : `  (got ${JSON.stringify(got)})`)); if (!c) fail++; };
const seg = s => m.audioSegments(s);

let r = seg('Tom (charon): Hello! Mum (Aoede): Hello! How are you?');
ok('two speakers on one line (Farouk\'s example)', JSON.stringify(r.segments) === JSON.stringify([
  { speaker: 'Speaker 1', voice: 'Charon', transcript: 'Hello!', name: 'Tom' }, { speaker: 'Speaker 2', voice: 'Aoede', transcript: 'Hello! How are you?', name: 'Mum' }]) && !r.errors.length, r);
r = seg('Tom (Charon): Hello! What is this?\nMum (Aoede): It is a cat.\nTom: It says meow!');
ok('a speaker named before keeps the voice (Tom: …)', r.segments.length === 3 && r.segments[2].name === 'Tom' && r.segments[2].voice === 'Charon' && r.segments[2].speaker === 'Speaker 1' && r.segments[2].transcript === 'It says meow!' && !r.errors.length, r);
r = seg('Tom (Charon): Hello!\nMum (Aoede): Hi!\nTom (Charon): Bye!');
ok('a voice may be written again', r.segments.map(x => x.speaker + x.voice).join() === 'Speaker 1Charon,Speaker 2Aoede,Speaker 1Charon', r);
r = seg('Look! It is a cat.\nTom says hi.');
ok('no speakers: one voice, Charon (the tool\'s Speaker 1)', r.segments.length === 1 && r.segments[0].voice === 'Charon' && r.segments[0].transcript === 'Look! It is a cat.\nTom says hi.' && !r.errors.length, r);
r = seg('Tom (Bob): Hi');
ok('an unknown voice is an error that lists the voices', r.errors.length === 1 && /“Bob” is not one of the Questions tool's voices \(Charon, Alnilam/.test(r.errors[0]), r.errors);
r = seg('Mum (Despina): Hi!\nTom: Hello!');
ok('a new speaker with no voice is an error, not read in the other voice', r.errors.length === 1 && /“Tom:” has no voice: write it as Tom \(Voice\)/.test(r.errors[0]), r.errors);
r = seg('Speaker one (ACHIRD): Good morning, class.');
ok('voice names in any case; names with spaces', r.segments[0].voice === 'Achird' && r.segments[0].name === 'Speaker one', r);
r = seg('Tom (Charon): The time is 10:30 now.');
ok('a colon inside the words stays in the words', r.segments.length === 1 && r.segments[0].transcript === 'The time is 10:30 now.', r);
// the script lines on the slide
const t = m.takeAudio(['type: mcq', '@STEM', 'Listen.', 'audio_script: Tom (Charon): Hello!', 'Mum (Aoede): Hi, Tom.', 'Tom: Bye!', '@CHOICES', '*A', '-B']);
ok('the dialogue lines are taken out of the question, up to the next @TAG', t.lines.join('|') === 'type: mcq|@STEM|Listen.|⟦D2M-AUDIO-1⟧|@CHOICES|*A|-B' && t.scripts.length === 1 && t.scripts[0] === 'Tom (Charon): Hello!\nMum (Aoede): Hi, Tom.\nTom: Bye!', t);
const t2 = m.takeAudio(['audi_script: Look!', 'question_role: practice']);
ok('the old spelling audi_script: is still read; a deck key ends the script', t2.scripts[0] === 'Look!' && t2.lines.join() === '⟦D2M-AUDIO-1⟧,question_role: practice', t2);
// v1.31: the audio's place is kept (a token line where the audio_script was); end_audio ends the script, the next line is question text
const t3 = m.takeAudio(['@STEM', 'Listen and write the missing letter.', 'AUDIO_SCRIPT: cake', 'End_Audio', 'c@BLANKke', '@ANSWER', 'a'], 4);
ok('end_audio ends the script; the token stays where the audio_script was (numbered after the earlier audios)', t3.scripts.join() === 'cake' && t3.lines.join('|') === '@STEM|Listen and write the missing letter.|⟦D2M-AUDIO-5⟧|c@BLANKke|@ANSWER|a', t3);
const t4 = m.takeAudio(['audio_script: Tom (Charon): Hi!', 'Mum (Aoede): Hello.', 'end_audio:', 'Who speaks first?']);
ok('a dialogue over two lines, then end_audio: (with a colon)', t4.scripts[0] === 'Tom (Charon): Hi!\nMum (Aoede): Hello.' && t4.lines.join('|') === '⟦D2M-AUDIO-1⟧|Who speaks first?', t4);
console.log(fail ? `${fail} failed` : 'all passed');
process.exit(fail ? 1 : 0);
