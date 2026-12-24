/* Deck → MT  (v1.38.1, single sessions and batches)
 * Click the extension on the Session Authoring Tool page: builds a session from a Google Slides deck.
 * Click it on a QMS job page: ticks every unpublished question so you can press Publish.
 * Live steps (Send to QMS, Publish, Export) always wait for your Continue.
 * v1.9: Chrome extension (runs in the page exactly like the bookmark). Decks shared only inside Nagwa are read with your
 *       Google sign-in (through the extension). After Export the MT package is downloaded and validated (mtvalidate.js);
 *       "Validate an MT zip…" checks any package file.
 * v1.9.1: a checkpoint (Continue / Stop) after every live step: start, reserve IDs, send to QMS, publish, add sections,
 *       build slides, add questions, save order & notes, Graphic, Export. Stopping says what state the session is in.
 * v1.9.2: Term 0 check before anything changes (the Session tool accepts Term 0 only for Grade 11/12 or Foundation):
 *       Foundation sessions get their untyped sections added as foundation; otherwise the run stops with an explanation.
 * v1.9.3: each section's term in QMS (deck sections AND Temp question-source sections) is checked against the session before
 *       anything changes; Final Revision sessions add untyped sections as revision; a failed "add section" names the section
 *       and shows its QMS term/grade.
 * v1.9.4: "Term 0" refusal with neither session nor section Term 0: shows the draft's settings, then (checkpoint) re-opens
 *       the draft with the session's own details and retries once; if that fails, writes a report for the tool's maintainers.
 * v1.9.5: the draft is opened WITH the session's details (title from the session details or the deck's title slide) and any
 *       draft's empty title (and a term reading 0) is filled; before Export, a missing title is set automatically (checkpoint),
 *       trying each way the tool may store it and checking export readiness after each. A session already built from this deck
 *       is finished (title, Export, validation) instead of refused.
 * v1.9.6: runs on the BETA tools (beta-content-tools.nagwa.com); the Session and Questions tool calls follow the page's host.
 * v1.24: back on the LIVE tools (content-tools.nagwa.com) only (Mohamed, 2026-12-06): beta keeps its own drafts, so sessions
 *       built there never showed in the live Session tool.
 * v1.25: Continue… (the sessions this browser started and didn't export: pick one, it goes on from where it stopped with the
 *       deck it was built from) and Clear draft… (the Session tool's own Clear Draft for one session, after a look-up and typing
 *       the last 4 digits; QMS questions and the remembered question IDs are kept, so a rebuild reuses them).
 * v1.26: warns when the Session tool runs a newer frontend release than the one the editing window's code was built from
 *       (its minified names change with each release): in the panel and in Check & edit slides, with the rebuild steps.
 * v1.27: a report for the deck's writer after a Dry run (and when a Build stops on deck problems): every problem the run
 *       found in the deck, by slide, with what to do: CSV + copy as text. New check: unknown or misspelled @TAGs in question
 *       text (the Questions tool's own tag list) and tags written without their @.
 * v1.31: listening audio goes where its `audio_script:` line is when that line is inside @STEM / @STATEMENT (e.g. between a
 *       phonics instruction and the word with the blank); a line `end_audio` ends the script. A script outside the stem goes
 *       to the end of the stem as before, and the writer's report says so (Mohamed, 2026-12-07).
 * v1.31.1: panel cleanup (unslop-ui skill): one solid accent colour instead of gradients, no shimmer or hover lift, sentence-case
 *       section labels, no decorative icons (⇄, ■, ⬆); the hint says picture IDs come from alt text or a comment; Drive folder on hold.
 *       Dark mode: the Validate / Continue / Check & edit / Clear draft / Stop buttons get dark colours. Messages: no em dashes in
 *       the “I published …, continue” buttons; no ⏳ / ⚠ in front of lines already coloured as warnings.
 * v1.31.2: the listening tag is `audio_script:` (Mohamed, 2026-12-07): every message says so; the old spelling `audi_script:` is
 *       still read and the writer's report asks to change it.
 * v1.31.3: Continue no longer asks to publish (or publishes again) updates that QMS already shows as published. Check & edit
 *       slides opens the session Deck → MT is building or last built (not the old one the Session tool's page last had open), with
 *       the session ID in a box to open another. The editing window's bars use the solid accent colour too.
 * v1.34.3: the MMT rules updated to MMT 5382185 (2026-12-08: the skipping_validations tag allow_duplicate_question_id; duration-only
 *   slides no longer exam markers); the Python-rules validator knows that tag too. On slides with a layout: line, MMT's “No
 *   slide_id” lines are not counted (MMT doesn't know the tag and reads the slide_id as “new” + the layout line).
 * v1.34.4: the editing window's copy of the Session tool's code rebuilt from its frontend release 761.7f42c780 (was 726).
 * v1.37.3: batch: each exported deck's row also has Download PDF (the session PDF), next to Download MT package.
 *   The editing window's copy of the Session tool's code rebuilt from its frontend release 794.181b3334 (was 791; same code).
 *   Questions from other sections are named (ID, slide) in every session type: kept in another section of this session, or
 *   brought in by a Temp section (the Temp line listed only section IDs).
 * v1.37.2: Check & edit slides opens a layout-template slide (its words only in its code, e.g. phonics_list) as its code:
 *   change the words, Save & compile keeps the layout and pictures; it was locked as “written in the Session tool”
 * v1.37.1: the editing window's copy of the Session tool's code rebuilt from its frontend release 791.9c859d75 (was 779).
 * v1.37.0: grades 1–3 (the Session tool's nagwagrade = low, whose slide font has no bold): every slide is built with bold as the
 *   tool's Blue (\textcolor{Blue}, #55A4E0 in the widgets); Batch: each exported deck has its own Download MT package link;
 *   a little motion in the panel and the Batch page (none when the system asks for reduced motion)
 * v1.36.3: a slide whose text is likely too long for one slide at the Session tool's text size is reported (check, writer's
 *   report, Export checkpoint); a Send to Graphic the Session tool answers ok:false is reported with its reason, not as sent
 * v1.36.2: before Export, each part of a multi-part question gets its own type back (the Session tool had stored part 1's type on every
 *   part, and Export refused “type mismatch”); a number the writer typed (“2. …”) is kept after a plain line, not counted again from 1
 * v1.36.1: a question slide's picture whose alt text (or comment) gives one asset ID becomes the question's @GRAPHIC_NOTE
 *   (Image ID / Pictogram ID / bare ID), on the first part and on later parts; a later part's picture with no usable ID is
 *   reported like a first part's (its image would be lost).
 * v1.34.2: rebuilt again from the Session tool's next live release, 726.ba917dba (same slide code as 721).
 * v1.34.1: the editing window's copy of the Session tool's code rebuilt from its live release 721.de1cb8c0 (it writes the
 *   same slide code as 710 for every test deck; the panel no longer warns about the release).
 * v1.34: Graphics status… shows a session's rows in the Graphics team's sheets (slides: Original, Edited; questions: the subject
 *   tabs), found by the session tag (the deck's name), with "N of M done"; also shown at each stop for Graphic. And one picture
 *   with text beside it, on either side, is built beside it without a layout tag: the Session tool's columns layout, the two
 *   columns as wide as the deck has them (it went under the text). 2 or more pictures beside text stay free, as before.
 * v1.33.7: pictures beside a text box wider than 55 % of the slide (EG G06 S02 slides 4, 11, 14) are kept beside it, not put
 *   under it. And a slide's pictures are added in the order they stand on the built slide: the Session tool numbers the files
 *   (_fig1, _fig2) in that order, so G6 S01 slide 10 (right picture a little higher, added first) came out swapped.
 * v1.33.3: the editing window's copy of the Session tool's code rebuilt from its live release 710.1686b001 (the code it uses is
 *   the same as 708's; the panel no longer warns about the release).
 * v1.33.2: a multi-part question (BASE.1 … BASE.n) goes into the session part by part (BASE.01 …), each part with the role and
 *   teacher notes of its own slide, as the Session tool's own deck import does (G6 S01: part 1 example, parts 2-4 interactive).
 *   A picture on a one-column slide gets the width that fits under the text (G6 S01 slide 22 ran off the bottom at 60 %).
 * v1.33.1: slides built in the Session tool's own layouts (listen and repeat, word cards, pictures in cells) are placed by
 *       its own canvas store before they are sent: v1.33 sent every block at 0 × 0 and the live tool refused them (“Widget
 *       width must be greater than 0”), so they fell back to the free drawing.
 * v1.32.2: pictures beside a table or text box (G6 S07 slide 1: a sentence table, 2 + 2 + 1 pictures) are drawn in the
 *       Session tool's free layout like the deck, tidied: pictures of nearly the same size get one size, rows level, columns
 *       lined up, clear of the table as drawn, centred on its height. A picture waiting for Graphic is drawn as big as the
 *       picture it stands for (it was smaller). The tool's column layout was tried and dropped: it puts a column's second
 *       picture in a row below the table.
 * v1.31.4: a slide's compile or save that gets no answer in 150 s is cancelled and treated as a server timeout: the draft is
 *       checked (it may have gone through) and the call is retried only if it didn't. Stop cancels a call still waiting (not Send
 *       to QMS or Start Export), so the run stops at once instead of hanging on “Stopping…”.
 * v1.9.7: server timeouts (502/503/504) while building slides are retried (10/20/40/60 s); a timed-out save is checked
 *       before re-sending so a slide is never added twice; a session part-built from this deck continues from the next slide.
 * v1.10: new look (soft colours, dark mode, collapsible). Retry button on every live step (work done so far is kept;
 *       each step checks first so nothing is done twice; Send to QMS is never repeated automatically). New question IDs are
 *       remembered (a re-run reuses them) and written back into the deck through the Deck writer (dry check → checkpoint →
 *       write → re-read to confirm). One "Preview all slides" page at the Export checkpoint; after Export the whole session
 *       PDF (title → Thank You) opens in a tab. Per-slide preview links removed.
 * v1.10.1: "Preview all slides" looks like a PDF viewer (pages, page counter, zoom) and shows the questions themselves:
 *       the rendered question from its QMS package (Questions update tool) when available, else the deck's question text
 *       (stem, lettered choices with the correct one marked, answer, image notes).
 * v1.10.2: question pages show the deck's text immediately (no waiting on QMS; rendered versions replace it within 8 s if
 *       available); question IDs read under several field names; deck order used if the session list gives no questions.
 * v1.11: the MMT tool's validations (github.com/farouknagwa/mmt, bundled in mmt-validate.js, keys removed): the deck is checked
 *       with MMT's rules right after it is read (a checkpoint before building if issues are found), and the exported MT package
 *       with MMT's validate_mt.py clone. MMT's API calls are answered from the signed-in tools (session details, QMS section,
 *       QMS question); calls with no signed-in route yet are listed as "not checked". "Copy API samples" confirms the shapes.
 * v1.12: new panel (like the science team's Session Builder): its own shadow root, sections Data source / Run / Progress / Log,
 *       status pill, step tracker and progress bar, Dry run / Build / Validate / ■ Stop buttons, draggable. Stop works at any
 *       time (Send to QMS, Start Export and writing IDs into the deck finish first). "Still waiting" note after 90 s of silence.
 *       Before/after counts for sections, slides and questions (and the QMS job's size). The last deck link is remembered.
 *       Decks shared only inside Nagwa: the download tries each Google account signed in to Chrome.
 * v1.13: also runs as a Tampermonkey script (tools/deck-to-mt/userscript/): installed once from a link, an “Update” button in the
 *       panel when a newer version is on GitHub. Deck download and the Deck writer then go through Tampermonkey instead of the extension.
 *       Links like /presentation/u/1/d/… are accepted.
 * v1.14: Full Curriculum sessions: questions from sections outside the session are MOVED into the section whose slides use them
 *       (the move tool / QSA, same IDs) instead of adding their sections as Temp: checkpoint → one QMS update job with your own
 *       email → you publish it in QMS (Update Published Questions) → each question's new section is checked before sections are added.
 *       Sent moves are remembered per session and never sent twice. Other session types keep Temp sections.
 *       Publishing: asked first (“publish it for me” / “I’ll publish it myself”); with the Tampermonkey script, “for me” publishes
 *       that job's questions in a background QMS tab. The extension leaves publishing to the person.
 * v1.15: Update published questions: a question slide with `question_status: update` (existing question_id + role + the full
 *       updated question, same format as a new one) is made into JSON by the Questions tool with its own ID (an `id:` line, so no
 *       new IDs), sent first as one update job (update tool, your email), published after asking (as moves), and checked in QMS
 *       before Export. The build runs meanwhile. Same fingerprint → not sent twice. In Full Curriculum the update also carries the
 *       move into the slide's section. MMT doesn't know the tag yet: its lines about it on update slides are not counted.
 * v1.17: an ordering of letters (to make a word) or of words (to make a sentence) is set to horizontal in the Questions tool's
 *       preview (its own Display Direction select) before Create JSON; statements stay vertical. New questions and updates.
 *       A pictogram the Session tool can't decode (old Illustrator SVG) is made into a PNG in Chrome and uploaded to the slide
 *       (its SVG is fetched through the extension / Tampermonkey: new permission for images.nagwa.com); else Graphic as before.
 * v1.16: pictures for the graphics team: an ID or link followed by `graphics_team: <edits>` (alt text or @GRAPHIC_NOTE) goes to
 *       Graphic with the edits as its note; the panel says before building that the session needs Graphic (which slides); questions
 *       with such a picture keep "Existing assets" unticked; the session tag the Questions tool asks for is the deck's name. Teacher notes: the "Blanks:" line goes second.
 * v1.15.3: a 12-digit ID in a picture's alt text is used even when the library lookup doesn't find it (no longer stops the run):
 *       placed directly, or if the Session tool refuses, an Image Placeholder linked to images.nagwa.com goes to Graphic. The lookup's
 *       reason is shown.
 * v1.15.2: picture IDs are read from each picture's alt text (through the comments API: the export drops alt text); comments
 *       only when the alt text has no ID or link. Before, the alt text was never read, so comments (sometimes outdated) were used.
 * v1.15.1: MMT deck check: lines about new questions' temporary IDs (new01…) are not counted (MMT reads only 12-digit IDs);
 *       "Session duration is missing" is not counted (deck and package checks): not needed.
 * v1.13.4: sections: the signed-in Questions tool gives no question list, so questions are checked one by one against QMS (no false "NOT in section.question_ids").
 * v1.13.3: grade / subject IDs passed to MMT too (confirmed the same IDs as QMS), so sections are compared with the session.
 * v1.13.2: Questions tool answers (type per part in content.parts, language_code / country_code) translated for MMT's question checks.
 * v1.13.1: the session details (flat in the Session tool) are translated into MMT's layout, so the MMT deck and package checks run.
 * v1.8: multi-part questions (BASE.1 … BASE.n, one slide per part) become one question; line breaks inside a paragraph are kept.
 * v1.7: a slide with only question_id + question_role is an existing question.
 * v1.6: picture IDs are read from the deck's comments by the script itself (no comments page to run).
 * v1.37.4: the deck check's section rules (worksheet count, examples, MCQ share) run on decks with question_status: update and
 *       new questions too, and name the White-Glove rows; Continue creates questions added after the build; a reused new01 is new.
 * v1.37.5: the editing window's copy of the Session tool's code rebuilt from its frontend release 799.09e36edd (was 794; same code).
 * v1.38.0: Batch in a new layout (deck list, the picked deck's issues in full, steps, log); Check all reads the drafts again; a stopped
 *       deck can be checked again and put back (Build now) while the others build; the "text too long" estimate has its own sizes for
 *       grades 4 and up; a read of the session or of the Export's progress refused by a busy server (502) is asked again.
 * v1.38.1: when Send to Graphic fails to put a picture on the Graphic sheet, Deck → MT adds the missing row itself (Graphics notify
 *       script), or gives the exact values to add by hand.
 * v1.38.2: slide pictures are read from MT Sessions Figures (the sheet the Graphics team uses now; READY / APPLIED = done). After a
 *   failed Send to Graphic the pictures are looked up there and the missing ones named; Deck → MT no longer writes rows on a sheet.
 * v1.39.0: Check & edit slides opens a layout slide as its texts and pictures, not as code (layout-parts.js reads the code and writes
 *   only what was edited); its pictures are resized together; a picture is changed for another by its library ID on any slide.
 * v1.40.0: pictures side by side on a layout slide (word cards) are built equally tall, also when Graphic's pictures come in later;
 *   Same height in Check & edit slides does it on a slide already built. Question types the Session tool stored wrong on later parts
 *   are corrected before the readiness check too, which now refuses them.
 * v1.41.0: a question's words, answers and type (all seven types) are changed from the preview or Check & edit slides, sent to QMS and
 *   published as an update; Export waits until the published question and the session have the change (question-parts.js reads and writes
 *   the question). A deck update that changes only the type or the answers is no longer taken as already published.
 * v1.41.1: the editing window's copy of the Session tool's code is from its release 826; the warning about another release works again
 *   (since release 820 the tool's file is main-….js, and the panel looked only for index-….js).
 * v1.43.2: the warning about another Session tool release comes only when code the editing window uses has changed, or it can't be checked
 * v1.46.0: Build on this PC: a question's words, answers and type edited after the build, sent to QMS as an update and published, with your
 *   OK; no draft in the Session tool is needed. The package and the tutors' PDF can't be saved until it is published, then they are made again.
 *   Questions are drawn with QMS's words also while the Session tool still keeps their old page (seen for minutes after a publish).
 * v1.45.0: the slides of a build on this PC are looked at and edited in Check & edit slides, from the panel and from a batch row, and the
 *       files are made again (pcSlides, pcDesk). Edits are kept in this browser; the deck and the Session tool are not changed.
 * v1.44.0: Build all on this PC: 2 to 5 decks at once on the Batch page, without the Session tool's build or Export: one OK for all
 *       the new slide IDs, no draft touched, each deck's package and tutors' PDF saved from its row or with Save all
 * v1.43.1: the editing window's copy of the Session tool's code is from its release 833 (it no longer turns math arrows into chemistry arrows)
 * v1.43.0: Build on this PC also makes the tutors' PDF ({sid}_slides_and_questions.pdf): the package's slides with their teacher notes,
 *   every question part drawn with its answer, ID and role, and what is said in a question's audio as its note (tutors-pdf.js).
 * v1.42.1: Build on this PC asks QMS for each question once per build (was 7 to 12 times); its messages say what happens here, not in Export.
 * v1.42.0: Build on this PC: the MT package made on this computer with the helper (../helper), without the Session tool's build, compile
 *   or Export; its slide IDs come from the 12-digit service and are kept for the deck. Shown in the Tampermonkey version only.
 */
(async () => {
  'use strict';
  const HOST = location.host;
  // How this copy was started: the Tampermonkey script (userscript) or the Chrome extension. Only changes the wording of hints.
  const VIA_US = document.documentElement.dataset.d2mHost === 'userscript';
  const HOW = VIA_US ? 'press the “Deck → MT” button (bottom right)' : 'click the extension icon';

  /* ---------- QMS helper mode ---------- */
  if (HOST === 'qms.nagwa.com') {
    const boxes = [...document.querySelectorAll('input.checkbox__input')];
    if (!boxes.length) { alert('Deck → MT: open the QMS job page (Jobs → Job details → the questions list) first.'); return; }
    boxes.forEach(b => { if (!b.checked) b.click(); });
    const btn = document.querySelector('button.btn.btn-green');
    if (btn) { btn.scrollIntoView({ block: 'center', inline: 'center' }); btn.style.outline = '4px solid #f59e0b'; }
    alert(`Deck → MT: selected ${boxes.filter(b => b.checked).length} question(s).\nCheck the list, then press "${btn ? btn.innerText.trim() : 'Publish'}" yourself.\nThen go back to the Session tool and press Continue.`);
    return;
  }
  if (HOST !== 'content-tools.nagwa.com' || !location.pathname.startsWith('/session-authoring-tool')) {
    alert(`Deck → MT: open the Session Authoring Tool (content-tools.nagwa.com/session-authoring-tool/) and ${HOW} there.`);
    return;
  }
  if (document.getElementById('d2m-host')) { document.getElementById('d2m-host').style.display = ''; return; }
  // a deck frame of the Phase 2 batch page; never true in a normal tab
  const BATCH_FRAME = window !== window.top && /^d2m-deck-\d+$/.test(window.name);

  /* ---------- small helpers ---------- */
  const SAT = '/session-authoring-tool/api', QAT = '/questions-authoring-tool/api';
  // Read-only Google Apps Script that returns each picture's comments (see tools/deck-to-mt/comments-api/). Can be overridden with localStorage 'd2m-api-url'.
  const COMMENTS_API = 'https://script.google.com/macros/s/AKfycbwEAT9gefi7Y9TAQ6qPuIY053OGiYApxZ_ASECCDZTWvt7cCptmqP9fCVYbsE2V61O0mg/exec';
  const commentsApi = () => { try { return localStorage.getItem('d2m-api-url') || COMMENTS_API; } catch (e) { return COMMENTS_API; } };
  // Run state. Stop can be pressed at any time: the run stops at its next wait or call to the tools, except inside
  // `critical` steps (Send to QMS, Start Export), which always finish first so nothing is left half-sent.
  const RUN = { active: false, stop: false, critical: 0, what: '', last: Date.now(), waiting: false, outcome: '' };
  const stoppedHere = () => new Stopped(`Stopped by you${RUN.what ? ` during “${RUN.what}”` : ''}. What was done before is kept; each step checks first, so a new run does only what is missing.`);
  // one timer per wait (Chrome throttles chains of short timers in background tabs); ■ Stop rejects the waits that are not critical
  const sleepers = new Set();
  const sleep = ms => new Promise((res, rej) => {
    if (RUN.stop && !RUN.critical) return rej(stoppedHere());
    const z = { critical: RUN.critical > 0, stop: e => { clearTimeout(t); sleepers.delete(z); rej(e); } };
    const t = setTimeout(() => { sleepers.delete(z); res(); }, ms);
    sleepers.add(z);
  });
  const critical = async fn => { RUN.critical++; try { return await fn(); } finally { RUN.critical--; } };
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const texEsc = s => String(s).replace(/[\\&%$#_{}~^]/g, c => ({ '\\': '\\textbackslash{}', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' }[c] || '\\' + c));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(16).slice(2) + Date.now());
  // v1.31.3 (Mohamed: stuck 105 s on a slide save): calls still waiting for an answer. Stop cancels the ones that are not
  // critical; a call given a time limit (`limit`, ms) is cancelled when it runs out and fails like a server timeout (504),
  // so apiPatient checks whether it went through anyway and retries only if it didn't.
  const inflight = new Set();
  async function api(path, body, base = SAT, limit = 0, method = body === undefined ? 'GET' : 'POST') {
    if (RUN.stop && !RUN.critical) throw stoppedHere();
    RUN.last = Date.now(); RUN.lastCall = path.split('?')[0];
    const call = { ac: new AbortController(), critical: RUN.critical > 0, stopped: false, late: false };
    const t = limit ? setTimeout(() => { call.late = true; call.ac.abort(); }, limit) : null;
    inflight.add(call);
    let r, j;
    try {
      r = await fetch(base + path, body === undefined ? { ...(method === 'GET' ? {} : { method }), credentials: 'include', signal: call.ac.signal } :
        { method, credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: call.ac.signal });
      j = await r.json().catch(e => { if (call.late || call.stopped) throw e; return {}; });
    } catch (e) {
      if (call.stopped) throw stoppedHere();
      if (call.late) { const x = new Error(`${path.split('?')[0]}: the Session tool did not answer in ${Math.round(limit / 1000)} s`); x.status = 504; x.late = true; throw x; }
      throw e;
    } finally { clearTimeout(t); inflight.delete(call); }
    if (!r.ok || j.ok === false || j.success === false) {
      const msg = (j && (j.error || j.detail || (j.errorInfo && j.errorInfo.code))) || ('HTTP ' + r.status);
      const e = new Error(`${path}: ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`); e.payload = j; e.status = r.status; throw e;
    }
    return j;
  }
  // v1.38.0: only a read, so a server that is busy for a moment (502/503/504) is asked again; one 502 here used to stop a deck
  // whose slides were all built (EG G9 T2 S01, 22 Dec 2026)
  const getSession = async id => {
    for (let k = 0; ; k++) {
      try { return (await api(`/new-session?session_id=${id}`)).session; }
      catch (e) { if (!BUSY(e.status) || k >= 3) throw e; await sleep([5, 15, 30][k] * 1000); }
    }
  };
  // v1.36.2 (live 2026-12-17, G3 T2 S02-S04): when questions are added, the Session tool now stores part 1's type on every part of a
  // multi-part question (its own `parts` list still has each part's type), and Export then refuses “type mismatch - XML 'mcq', API 'frq'”.
  // Each part's ref gets its own type back from that list (as in sessions that exported, e.g. 796196386857). → the parts changed
  function partTypeFixes(s) {
    const fixed = [];
    for (const r of Object.values((s && s.questionRefs) || {})) {
      const p = (r.parts || []).find(p => p.partNumber === r.partNumber);
      if (p && p.questionType && r.questionType && p.questionType !== r.questionType) { fixed.push(`${r.questionId} ${r.questionType} → ${p.questionType}`); r.questionType = p.questionType; }
    }
    return fixed;
  }
  // The server sometimes times out (502/503/504), e.g. while compiling a slide. Retry, waiting longer each time.
  // Only for calls that are safe to repeat; `done()` can check whether a timed-out call actually went through.
  const BUSY = s => s === 502 || s === 503 || s === 504 || s === 524;  // 524: Cloudflare gave up waiting (seen 2026-12-07 on slow compiles)
  const CALL_LIMIT = 150000;  // a slide's compile or save that has not answered in 150 s is treated as timed out
  async function apiPatient(path, body, what, done) {
    const waits = [10, 20, 40, 60];
    for (let k = 0; ; k++) {
      try { return await api(path, body, SAT, CALL_LIMIT); }
      catch (e) {
        if (!BUSY(e.status) || k >= waits.length) throw e;
        if (done && await done().catch(() => false)) { if (e.late) log(esc(`${what}: the Session tool did not answer in ${CALL_LIMIT / 1000} s, but the draft shows it went through.`), 'warn'); return { recovered: true }; }
        log(esc(e.late ? `${what}: the Session tool did not answer in ${CALL_LIMIT / 1000} s. Checked the draft: not there yet, so trying again in ${waits[k]} s (${k + 1}/${waits.length})…`
          : `${what}: the server timed out (HTTP ${e.status}). Trying again in ${waits[k]} s (${k + 1}/${waits.length})…`), 'warn');
        await sleep(waits[k] * 1000);
        if (done && await done().catch(() => false)) return { recovered: true };
      }
    }
  }

  /* ---------- panel ---------- */
  const VERSION = 'v1.46.0';
  // The panel lives in a shadow root: the page's styles and the panel's never mix, and the page's own lookups never see it.
  const HOSTEL = document.createElement('div');
  HOSTEL.id = 'd2m-host';
  HOSTEL.style.cssText = 'all:initial;position:fixed;top:14px;right:14px;z-index:2147483647';
  const ROOT = HOSTEL.attachShadow({ mode: 'open' });
  ROOT.innerHTML = `<style>
:host{--bg:#fff;--soft:#f4f5f9;--line:#e5e7eb;--text:#1f2937;--muted:#6b7280;--accent:#4f46e5;--accent2:#7c3aed;
  --log:#f8fafc;--logtext:#334155;--ok:#047857;--warn:#92400e;--err:#b91c1c;--cp:#f1f5f9;--cpline:#cbd5e1;--link:#4338ca;--chip:#e2e8f0;--code:#fff}
:host([data-theme="dark"]){--bg:#1e2126;--soft:#262a31;--line:#353a42;--text:#e3e5e9;--muted:#9aa1ab;
  --log:#0f172a;--logtext:#cbd5e1;--ok:#6ee7b7;--warn:#fcd34d;--err:#fca5a5;--cp:#1e293b;--cpline:#334155;--link:#a5b4fc;--chip:#334155;--code:#020617}
:host([data-theme="dark"]) button.b.val{background:#2a2f4d;color:#c7d2fe}
:host([data-theme="dark"]) button.b.clr{background:#3a2a20;color:#fdba74}
:host([data-theme="dark"]) button.b.stop{background:#3d2326;color:#fca5a5}
*{box-sizing:border-box}
#d2m-panel{width:500px;max-width:calc(100vw - 28px);max-height:calc(100vh - 28px);display:flex;flex-direction:column;background:var(--bg);color:var(--text);
  font:13px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;border-radius:16px;overflow:hidden;
  box-shadow:0 12px 32px rgba(0,0,0,.18),0 0 0 1px rgba(0,0,0,.08)}
.head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--accent);color:#fff;cursor:move;user-select:none}
.title{flex:1;min-width:0}.title b{display:block;font-size:14px}.title span{font-size:11px;opacity:.85}
.pill{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:600;background:rgba(255,255,255,.2);white-space:nowrap}
.dot{width:9px;height:9px;border-radius:50%;background:#a7f3d0}
.pill.running .dot{background:none;border:2px solid #fff;border-top-color:transparent;animation:spin .8s linear infinite}
.pill.waiting .dot{background:#fde68a;animation:blink 1.2s infinite}.pill.error .dot{background:#fecaca}.pill.stopped .dot{background:#fde68a}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes blink{50%{opacity:.3}}
.upd{border:0;background:#fbbf24;color:#1f2937;font-weight:600;font-size:11.5px;padding:6px 10px;border-radius:999px;cursor:pointer;margin-right:6px;white-space:nowrap}.upd[hidden]{display:none}
#d2m-panel[hidden]{display:none}
.ibtn{border:0;background:rgba(255,255,255,.18);color:#fff;width:28px;height:28px;border-radius:9px;cursor:pointer;font-size:15px;line-height:1}
.ibtn:hover{background:rgba(255,255,255,.34)}
.body{padding:14px 14px 12px;display:flex;flex-direction:column;gap:14px;overflow:auto;flex:1;min-height:0}
#d2m-panel.min .body,#d2m-panel.min #d2m-actions{display:none}
.sec{display:flex;flex-direction:column;gap:8px}
.lbl{font-size:11px;font-weight:600;color:var(--muted)}
.seg{display:grid;grid-template-columns:1fr 1fr;background:var(--soft);border-radius:10px;padding:2px;gap:2px}
.sg{border:0;background:transparent;border-radius:8px;padding:6px;font:inherit;font-weight:600;color:var(--muted);cursor:pointer}
.sg.on{background:var(--bg);color:var(--accent);box-shadow:0 1px 4px rgba(0,0,0,.12)}.sg:disabled{cursor:not-allowed;opacity:.6}
input{width:100%;min-width:0;padding:10px 12px;border:1.5px solid var(--line);border-radius:10px;font:inherit;outline:0;background:var(--soft);color:var(--text)}
input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(99,102,241,.15)}
.hint{font-size:11.5px;color:var(--muted)}
.grid{display:grid;grid-template-columns:1fr 1fr 1.4fr auto;gap:8px}
.grid3{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.clr{background:#fff7ed;color:#c2410c}
button.b,.d2m-btn{border:0;border-radius:10px;padding:10px 14px;font:inherit;font-weight:600;cursor:pointer;transition:background-color .15s ease-out,opacity .15s ease-out}
button.b:hover:not(:disabled),.d2m-btn:hover{opacity:.88}
button.b:disabled{opacity:.4;cursor:not-allowed}
.dry{background:var(--soft);color:var(--text)}.build{background:var(--accent);color:#fff}
.val{background:#eef2ff;color:#4338ca}.stop{background:#fee2e2;color:#b91c1c}
.steps{display:flex}
.step{flex:1;text-align:center;font-size:10.5px;color:var(--muted);position:relative;padding-top:20px}
.step:before{content:'';position:absolute;top:2px;left:50%;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--line);z-index:1}
.step:after{content:'';position:absolute;top:7px;right:50%;width:100%;height:2px;background:var(--line)}
.step:first-child:after{display:none}
.step.done{color:var(--accent)}.step.done:before,.step.done:after{background:var(--accent)}
.step.on{color:var(--text);font-weight:600}.step.on:before{background:var(--bg);border:3px solid var(--accent);animation:pulse 1.3s infinite}.step.on:after{background:var(--accent)}
@keyframes pulse{50%{box-shadow:0 0 0 5px rgba(99,102,241,.2)}}
.bar{height:7px;border-radius:99px;background:var(--soft);overflow:hidden}
.bar i{display:block;height:100%;width:0;border-radius:99px;background:var(--accent);transition:width .4s}
.cap{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);min-height:16px}
#d2m-log{background:var(--log);color:var(--logtext);border-radius:12px;padding:10px 12px;min-height:150px;max-height:46vh;overflow:auto;font-size:12.5px;line-height:1.6}
.d2m-line{padding:2px 0;overflow-wrap:anywhere}
.d2m-line.ok{color:var(--ok)}.d2m-line.warn{color:var(--warn)}.d2m-line.err{color:var(--err);font-weight:600}
.d2m-line.h{color:var(--text);font-weight:600;margin-top:8px}
.d2m-cp{border:1px solid var(--cpline);background:var(--cp);border-radius:10px;padding:8px 10px;margin:6px 0;color:var(--logtext)}.d2m-cp b{display:block;color:var(--text)}
.d2m-pill{display:inline-block;font-size:10.5px;padding:0 7px;border-radius:99px;background:var(--chip);color:var(--logtext);margin-left:4px}
#d2m-log a{color:var(--link)}#d2m-log .d2m-btn{background:var(--chip);color:var(--logtext);padding:5px 10px;margin-top:4px}
code,.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
pre,textarea{background:var(--code);color:var(--logtext);border:1px solid var(--cpline);border-radius:8px}
#d2m-actions{padding:10px 14px;border-top:1px solid var(--line);display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;background:var(--bg)}
#d2m-actions:empty{display:none}
#d2m-actions .d2m-btn{background:var(--soft);color:var(--text)}#d2m-actions .d2m-btn.primary{background:var(--accent);color:#fff}
/* v1.37.0 motion: small and quick, none when the system asks for less motion */
@keyframes d2m-in{from{opacity:0;transform:translateY(10px) scale(.98)}}@keyframes d2m-fade{from{opacity:0;transform:translateY(3px)}}
@keyframes d2m-glow{50%{box-shadow:0 0 0 4px rgba(99,102,241,.28)}}@keyframes d2m-shine{from{background-position:100% 0}to{background-position:0 0}}
@media (prefers-reduced-motion:no-preference){
#d2m-panel{animation:d2m-in .28s cubic-bezier(.2,.8,.2,1)}
.d2m-line,.d2m-cp{animation:d2m-fade .22s ease-out}
button.b,.d2m-btn,.sg{transition:background-color .15s ease-out,color .15s ease-out,opacity .15s ease-out,transform .1s ease-out}
button.b:active:not(:disabled),.d2m-btn:active,.sg:active:not(:disabled){transform:scale(.97)}
#d2m-actions .d2m-btn.primary{animation:d2m-glow 1.8s ease-in-out infinite}
#d2m-panel.running .bar i{background:linear-gradient(90deg,var(--accent) 0 35%,#a5b4fc 50%,var(--accent) 65% 100%);background-size:300% 100%;animation:d2m-shine 1.4s linear infinite}
}
</style>
<div id="d2m-panel">
  <div class="head" id="d2m-drag">
    <div class="title"><b>Deck → MT</b><span>${VERSION}</span></div>
    <button class="upd" id="d2m-upd" hidden></button>
    <span class="pill" id="d2m-pill"><i class="dot"></i><em id="d2m-ptxt" style="font-style:normal">Ready</em></span>
    <button type="button" class="ibtn" id="d2m-theme"></button>
    <button class="ibtn" id="d2m-fold" title="Collapse / expand">–</button><button class="ibtn" id="d2m-min" title="Hide (${HOW} to show it again)">×</button>
  </div>
  <div class="body">
    <div class="sec"><div class="seg" role="group" aria-label="Deck mode"><button type="button" class="sg on" aria-pressed="true">Single deck</button><button type="button" class="sg" id="d2m-batch" aria-pressed="false">Batch</button></div>
      <label class="lbl" for="d2m-url">Deck link</label>
      <input id="d2m-url" title="Use a deck shared with you or inside Nagwa. Picture IDs come from alt text or comments." placeholder="Google Slides link: https://docs.google.com/presentation/d/…">
      <div class="hint">Checking reads the deck without changing it.</div>
    </div>
    <div class="sec"><div class="lbl">Run</div>
      <div class="grid">
        <button class="b dry" id="d2m-dryrun" title="Read and check everything; nothing is created, sent or changed">Check deck</button>
        <button class="b build" id="d2m-build" title="Build the MT package; stops for your OK before every step that changes something">Build</button>
        <button class="b build" id="d2m-local" hidden title="Make the MT package on this computer, without the Session tool's server (needs the helper program running)">Build on this PC</button>
        <button class="b val" id="d2m-val" title="Check an exported {id}_mt.zip with the quality team's rules">Validate MT zip…</button>
        <button class="b stop" id="d2m-stop" disabled title="Stop the run (a step that is sending to QMS or starting the export finishes first)">Stop</button>
      </div>
      <input type="file" id="d2m-val-file" accept=".zip" hidden>
      <div class="grid3">
        <button class="b val" id="d2m-continue" title="Go on with a session you started in this browser and didn't export: it continues from where it stopped, with the deck it was built from (nothing is done twice)">Continue…</button>
        <button class="b val" id="d2m-review" title="Look at the open session's slides and fix any that don't look right (move, resize, edit text), then save and compile">Check &amp; edit slides…</button>
        <button class="b val" id="d2m-gfx" title="What the Graphics team has done for a session: its rows in the Graphics sheets (slides and questions), found by the session tag (the deck's name)">Graphics status…</button>
        <button class="b clr" id="d2m-clear" title="Clear a session's draft in the Session tool (as its Clear Draft does), to build it again from the start. QMS questions are not touched">Clear draft…</button>
      </div>
    </div>
    <div class="sec"><div class="lbl">Progress</div><div class="steps" id="d2m-steps"></div>
      <div class="bar" id="d2m-bar"><i id="d2m-fill"></i></div><div class="cap"><span id="d2m-cap1"></span><span id="d2m-cap2"></span></div></div>
    <div class="sec"><div class="lbl">Log</div><div id="d2m-log"></div></div>
  </div>
  <div id="d2m-actions"></div>
</div>`;
  document.body.appendChild(HOSTEL);
  const P = ROOT.getElementById('d2m-panel');
  const $ = id => ROOT.getElementById(id);
  const themeButton = $('d2m-theme');
  function applyTheme(theme) {
    HOSTEL.dataset.theme = theme;
    HOSTEL.style.colorScheme = theme;
    themeButton.textContent = theme === 'dark' ? '☀' : '☾';
    themeButton.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    themeButton.setAttribute('aria-label', themeButton.title);
  }
  let savedTheme;
  try { savedTheme = localStorage.getItem('d2m-theme'); } catch (e) {}
  const systemTheme = window.matchMedia?.('(prefers-color-scheme: dark)');
  applyTheme(savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : systemTheme?.matches ? 'dark' : 'light');
  systemTheme?.addEventListener('change', e => {
    if (savedTheme !== 'dark' && savedTheme !== 'light') applyTheme(e.matches ? 'dark' : 'light');
  });
  themeButton.onclick = () => {
    savedTheme = HOSTEL.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(savedTheme);
    try { localStorage.setItem('d2m-theme', savedTheme); } catch (e) {}
  };
  $('d2m-min').onclick = () => { HOSTEL.style.display = 'none'; };
  // Newer version on GitHub (the Tampermonkey script checks and sets data-d2m-update / -url): show “Update”.
  const showUpdate = () => {
    const v = document.documentElement.dataset.d2mUpdate, u = document.documentElement.dataset.d2mUpdateUrl;
    if (!v || !u) return;
    const b = $('d2m-upd'); b.hidden = false; b.textContent = `Update to v${v}`;
    b.title = 'Opens the Tampermonkey update page: press “Update” there, then reload this tab.';
    b.onclick = () => { window.open(u, '_blank'); log(`Update to v${esc(v)}: press “Update” in the Tampermonkey tab that opened, then reload this tab. A run in progress is not affected until you reload.`, 'ok'); };
  };
  document.addEventListener('d2m-update', showUpdate); showUpdate();
  $('d2m-fold').onclick = () => { P.classList.toggle('min'); $('d2m-fold').textContent = P.classList.contains('min') ? '+' : '–'; };
  $('d2m-drag').onmousedown = e => {
    if (e.target.closest('button')) return;
    const r = HOSTEL.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => { HOSTEL.style.left = Math.max(0, ev.clientX - dx) + 'px'; HOSTEL.style.top = Math.max(0, ev.clientY - dy) + 'px'; HOSTEL.style.right = 'auto'; };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
  };
  // the last deck link is remembered
  if (!BATCH_FRAME) try { $('d2m-url').value = localStorage.getItem('d2m-last-url') || ''; } catch (e) {}  // D-21: a batch frame gets its deck from the batch page
  if (!BATCH_FRAME) $('d2m-url').addEventListener('change', () => { try { localStorage.setItem('d2m-last-url', $('d2m-url').value.trim()); } catch (e) {} });  // D-21
  // progress: steps, bar, status pill
  const STAGES = [['read', 'Read'], ['check', 'Check'], ['qms', 'QMS'], ['sections', 'Sections'], ['slides', 'Slides'], ['questions', 'Questions'], ['order', 'Order'], ['export', 'Export'], ['validate', 'Validate']];
  $('d2m-steps').innerHTML = STAGES.map(([k, t]) => `<div class="step" data-k="${k}">${t}</div>`).join('');
  const ui = {
    status(kind, text) { $('d2m-pill').className = 'pill ' + kind; $('d2m-ptxt').textContent = text; $('d2m-panel').classList.toggle('running', kind === 'running'); },
    busy(b) { ['d2m-dryrun', 'd2m-build', 'd2m-local', 'd2m-val', 'd2m-continue', 'd2m-gfx', 'd2m-clear', 'd2m-batch'].forEach(id => { $(id).disabled = b; }); $('d2m-stop').disabled = !b; },
    stage(k) { let hit = false; RUN.stage = k; if (k && RUN.sid && !RUN.dry) runSave(RUN.sid, { stage: k });
      ROOT.querySelectorAll('.step').forEach(el => { const on = el.dataset.k === k; el.classList.toggle('on', on); el.classList.toggle('done', k === 'done' || (!hit && !on && !!k)); if (on) hit = true; }); },
    progress(d, t, label) { $('d2m-fill').style.width = (t ? Math.round(d / t * 100) : 0) + '%'; $('d2m-cap1').textContent = t ? (label || '') : ''; $('d2m-cap2').textContent = t ? `${d} / ${t}` : ''; },
  };
  const logEl = $('d2m-log');
  function log(html, kind) {
    const d = document.createElement('div');
    d.className = 'd2m-line' + (kind ? ' ' + kind : '');
    d.innerHTML = html; logEl.appendChild(d); logEl.scrollTop = logEl.scrollHeight; RUN.last = Date.now(); return d;
  }
  // Before/after check for a step: the tool's own count before and after, against what the step meant to add.
  function countCheck(what, before, after, added) {
    const ok = after - before === added;
    log(`${esc(what)}: ${before} → ${after} ${ok ? '✓' : `⚠ expected +${added}, got ${after - before >= 0 ? '+' : ''}${after - before}. Check the session in the tool.`}`, ok ? 'ok' : 'warn');
    return ok;
  }
  function ask(label, extra = [], stopLabel = 'Stop') { // returns a promise resolved by Continue / Stop (also the panel's ■ Stop)
    const a = $('d2m-actions'); a.innerHTML = '';
    const was = $('d2m-ptxt').textContent; ui.status('waiting', 'Waiting for you'); RUN.waiting = true;
    return new Promise(res => {
      const done = v => { a.innerHTML = ''; RUN.waiting = false; RUN.cancelAsk = null; if (RUN.active) ui.status('running', was === 'Waiting for you' ? 'Running' : was); res(v); };
      const go = document.createElement('button'); go.textContent = label; go.className = 'd2m-btn primary';
      const stop = document.createElement('button'); stop.textContent = stopLabel; stop.className = 'd2m-btn';
      go.onclick = () => done(true); stop.onclick = () => done(false);
      RUN.cancelAsk = () => done(false);
      extra.forEach(x => a.appendChild(x)); a.appendChild(stop); a.appendChild(go);
    });
  }
  // "still waiting" note when nothing has happened for 90 s during a run (not while waiting for the person)
  setInterval(() => {
    if (RUN.active && !RUN.waiting && Date.now() - RUN.last > 90000 && Date.now() - (RUN.lastWaitNote || 0) >= 60000) {
      log(`Still waiting${RUN.lastCall ? ` for the tool (${esc(RUN.lastCall)})` : ''}: ${Math.round((Date.now() - RUN.last) / 1000)} s with no answer. Press Stop to stop here.`, 'warn');
      RUN.lastWaitNote = Date.now();
    }
  }, 15000);
  const btn = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.className = 'd2m-btn'; b.onclick = fn; return b; };
  // Checkpoint between steps: says what was done and what comes next; Continue or Stop.
  let stepNo = 0;
  async function checkpoint(done, next, label, ifStopped, extra = []) {
    stepNo++;
    const box = log(`<div class="d2m-cp"><b>Checkpoint ${stepNo}</b>
      ${done ? `<div>✔ Done: ${done}</div>` : ''}<div>➜ Next: ${next}</div></div>`);
    box.scrollIntoView({ block: 'nearest' });
    RUN.what = label;
    const go = await ask(`Continue: ${label}`, extra);
    if (!go) { log(`Stopped at checkpoint ${stepNo}. ${ifStopped}`, 'warn'); RUN.outcome = 'stopped'; }
    return go;
  }
  // Run a step; if it fails, show the error with Retry / Stop. Retry runs the same step again with everything
  // done so far kept (e.g. publish the questions in QMS, then press Retry). `fn` must be safe to repeat.
  class Stopped extends Error {}
  async function attempt(label, fn, hint = '', stay = () => []) {  // stay: buttons that are there too while it waits
    for (let again = 0; ;) {
      try { return await fn(); }
      catch (e) {
        if (e instanceof Stopped) throw e;
        console.error(e);
        if (RUN.quiet) { if (again++) throw new Error(`${label} failed: ${e.message}`); await sleep(2000); continue; }
        log(`<b>${esc(label)} failed:</b> ${esc(e.message)}${hint ? `<br><span style="opacity:.85">${hint}</span>` : ''}<br>Fix the problem, then press <b>Retry</b>: the work done so far is kept.`, 'err');
        // a link the person must open (opened from their click, so the browser doesn't block it)
        const extra = [...stay(), ...(e.openUrl ? [btn(e.openLabel || 'Open', () => window.open(e.openUrl, '_blank'))] : [])];
        if (!await ask(`Retry: ${label}`, extra)) throw new Stopped(`Stopped at “${label}”. The work done before it is kept.`);
        log(`Retrying: ${esc(label)}…`);
      }
    }
  }
  const RESTART = ' To build it again from the start, press “Clear draft…” in this panel first (or Clear Draft in the Session tool).';

  /* ---------- sessions started in this browser (v1.25: Continue…) ---------- */
  // One record per session a real Build worked on: the deck it was built from, the last step reached, how the run ended,
  // whether it was exported or its draft cleared. Kept in this site's storage (30 most recent). The Session tool's draft is
  // always what decides what is done: a Build of the same deck continues a part-built session on any computer.
  const RUNS_KEY = 'd2m-runs';
  function runsGet() { try { const r = JSON.parse(localStorage.getItem(RUNS_KEY) || '{}'); return r && typeof r === 'object' ? r : {}; } catch (e) { return {}; } }
  function runSave(sid, patch) {
    if (!/^\d{12}$/.test(String(sid || ''))) return;
    try {
      const r = runsGet(); r[sid] = { ...(r[sid] || {}), ...patch, at: Date.now() };
      localStorage.setItem(RUNS_KEY, JSON.stringify(Object.fromEntries(Object.entries(r).sort((a, b) => b[1].at - a[1].at).slice(0, 30))));
    } catch (e) {}
  }
  const STAGE_NAME = k => (STAGES.find(x => x[0] === k) || [k, k || 'the start'])[1];
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} day(s) ago`; };

  /* ---------- 1. read the deck (PowerPoint export) ---------- */
  async function unzip(buf) {
    const dv = new DataView(buf.buffer); let e = -1;
    for (let i = buf.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('The deck export is not a valid file. Check that you can open the deck in Google Slides with your Nagwa account.');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {};
    for (let k = 0; k < n; k++) {
      const meth = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), ex = dv.getUint16(p + 30, true), cm = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(buf.slice(p + 46, p + 46 + ln));
      files[name] = async () => { const l2 = dv.getUint16(lo + 26, true), e2 = dv.getUint16(lo + 28, true); const d = buf.slice(lo + 30 + l2 + e2, lo + 30 + l2 + e2 + cs);
        return meth === 0 ? new TextDecoder().decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
      p += 46 + ln + ex + cm;
    }
    return files;
  }
  const xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main', PNS = 'http://schemas.openxmlformats.org/presentationml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  function paraOf(pEl) { // -> {text, html, tex, bullet}
    let text = '', html = '', tex = '', sz = 0;
    for (const r of [...pEl.children].filter(c => c.namespaceURI === A && (c.localName === 'r' || c.localName === 'br'))) {
      if (r.localName === 'br') { text += '\n'; html += '<br>'; tex += '\\newline '; continue; } // a line break inside a paragraph
      const t = (r.getElementsByTagNameNS(A, 't')[0] || {}).textContent || '';
      const pr = r.getElementsByTagNameNS(A, 'rPr')[0]; const b = pr && pr.getAttribute('b') === '1', i = pr && pr.getAttribute('i') === '1';
      if (!sz && t.trim() && pr && +pr.getAttribute('sz')) sz = +pr.getAttribute('sz') / 100;
      text += t; let h = esc(t), x = texEsc(t);
      if (t.trim()) { if (b) { h = `<strong>${h}</strong>`; x = `\\textbf{${x}}`; } if (i) { h = `<em>${h}</em>`; x = `\\textit{${x}}`; } }
      // v1.30 coloured letters (“Listen and repeat”: the silent e in red): a clearly coloured run keeps its colour, written as the
      // Session tool writes colour (its palette name, else [HTML]); black, greys and theme colours stay plain
      const fill = pr && [...pr.children].find(c => c.localName === 'solidFill'), rgb = fill && [...fill.children].find(c => c.localName === 'srgbClr');
      const hex = rgb ? String(rgb.getAttribute('val') || '').toUpperCase() : '';
      if (t.trim() && /^[0-9A-F]{6}$/.test(hex)) {
        const ch = [0, 2, 4].map(k => parseInt(hex.slice(k, k + 2), 16));
        if (Math.max(...ch) - Math.min(...ch) > 60) { h = `<span style="color: #${hex}">${h}</span>`; x = TEX_PALETTE[hex] ? `\\textcolor{${TEX_PALETTE[hex]}}{${x}}` : `\\textcolor[HTML]{${hex}}{${x}}`; }
      }
      html += h; tex += x;
    }
    const ppr = pEl.getElementsByTagNameNS(A, 'pPr')[0];
    const bu = ppr && (ppr.getElementsByTagNameNS(A, 'buChar')[0] || ppr.getElementsByTagNameNS(A, 'buAutoNum')[0]);
    let bullet = null, num;
    if (/^\s*[•·▪◦]\s*/.test(text)) { bullet = 'ul'; text = text.replace(/^\s*[•·▪◦]\s*/, ''); html = html.replace(/[•·▪◦]\s*/, ''); tex = tex.replace(/[•·▪◦]\s*/, ''); }
    else if (/^\s*\d+[.)]\s+/.test(text)) { bullet = 'ol'; num = parseInt(text, 10); text = text.replace(/^\s*\d+[.)]\s+/, ''); html = html.replace(/\d+[.)]\s+/, ''); tex = tex.replace(/\d+[.)]\s+/, ''); }
    else if (bu) bullet = bu.localName === 'buAutoNum' ? 'ol' : 'ul';
    const algn = ppr && ppr.getAttribute('algn');
    return { text: text.trim(), html: html.trim(), tex: tex.trim(), bullet, num, sz, align: algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : algn === 'just' ? 'justify' : 'left' };
  }
  const deckIdOf = url => { const m = url.match(/\/presentation\/(?:u\/\d+\/)?d\/([\w-]{20,})/); /* also /u/1/d/… links (several Google accounts) */ if (!m) throw new Error('That is not a Google Slides link.'); return m[1]; };
  // Through the extension (your Google sign-in: decks shared inside Nagwa work); else a public download (bookmark behaviour).
  function bridgeFetch(url) {
    return new Promise((resolve, reject) => {
      const id = uuid();
      const on = e => {
        if (e.source !== window || !e.data || e.data.__d2m !== 'deck-fetch-result' || e.data.id !== id) return;
        window.removeEventListener('message', on); clearTimeout(t);
        e.data.ok ? resolve(Object.assign(new Uint8Array(e.data.bytes), { fileName: e.data.fileName || '' })) : reject(Object.assign(new Error(e.data.error || 'HTTP ' + e.data.status), { status: e.data.status }));
      };
      const t = setTimeout(() => { window.removeEventListener('message', on); reject(new Error('timed out')); }, 180000);
      window.addEventListener('message', on);
      window.postMessage({ __d2m: 'deck-fetch', id, url }, location.origin);
    });
  }
  // Generic request to the extension (through bridge.js → background.js); resolves with the background's answer.
  function bridgeCall(type, data, timeout = 180000) {
    return new Promise((resolve, reject) => {
      const id = uuid();
      const on = e => {
        if (e.source !== window || !e.data || e.data.__d2m !== type + '-result' || e.data.id !== id) return;
        window.removeEventListener('message', on); clearTimeout(t); resolve(e.data);
      };
      const t = setTimeout(() => { window.removeEventListener('message', on); reject(new Error('timed out')); }, timeout);
      window.addEventListener('message', on);
      window.postMessage({ __d2m: type, id, ...data }, location.origin);
    });
  }
  // Publish a QMS update job (moves, updates) through Tampermonkey, which opens the job in a QMS tab and presses Publish for
  // the given questions only. Only with the Tampermonkey script (it can act on the QMS site); the extension leaves it to the person.
  const canPublish = () => VIA_US && !!document.documentElement.dataset.d2mPublish;
  async function qmsPublish(jobId, ids) {
    RUN.last = Date.now(); RUN.lastCall = 'QMS confirmation for job ' + jobId;
    const r = await bridgeCall('qms-publish', { jobId, ids }, 16 * 60000).catch(e => ({ ok: false, error: e.message }));
    RUN.last = Date.now(); RUN.lastCall = '';
    return r && r.ok ? r : { ok: false, error: (r && r.error) || 'no answer' };
  }
  // Ask before publishing: Continue = publish it for me; the other button = I'll publish it myself. Returns 'auto', 'self' or null (stopped).
  async function askPublish(done, what, ifStopped, extra = []) {
    let self = false;
    const sb = btn('I’ll publish it myself', () => { self = true; const p = $('d2m-actions').querySelector('.primary'); if (p) p.click(); });
    if (BATCH_FRAME) {
      sb.dataset.publishMode = 'manual';
      sb.textContent = 'I published this job in QMS';
    }
    const go = await checkpoint(done, `publish ${what} in QMS for you: a QMS tab opens in the background, presses Publish for these question(s) only, checks that they are published and closes. Or press “I’ll publish it myself”.`, 'publish it for me', ifStopped, [sb, ...extra]);
    return !go ? null : self ? (BATCH_FRAME ? 'confirmed' : 'self') : 'auto';
  }
  // "Deck writer": a small Apps Script web app that runs as the person using it (their own edit rights on the deck) and
  // only replaces question_id values (tools/deck-to-mt/deck-writer/). Set once per browser, or fill DECK_WRITER_URL.
  const DECK_WRITER_URL = 'https://script.google.com/macros/s/AKfycbzNZeLhA9ZcidqqwP4C_H_qvaZ50rQs_5edPnYVMKx5ayfH94v9qMdAHaeyClhKLqAHCQ/exec';  // team deployment (runs as the person using it)
  const deckWriterUrl = () => { try { return localStorage.getItem('d2m-writer-url') || DECK_WRITER_URL; } catch (e) { return DECK_WRITER_URL; } };
  async function callWriter(writerUrl, payload) {
    if (!document.documentElement.dataset.d2mBridge) throw new Error(`${VIA_US ? 'Tampermonkey' : 'the extension'} is not connected to this page; reload the page and ${HOW}`);
    const r = await bridgeCall('writer-call', { url: writerUrl, payload });
    if (r.needsAuth) throw Object.assign(new Error('the Deck writer needs your permission once. Press “Allow the Deck writer”, choose your Nagwa account and press Allow in that tab, close it, then press Retry.'),
      { openUrl: writerUrl, openLabel: 'Allow the Deck writer' });
    if (!r.ok) throw new Error(r.error || ('HTTP ' + r.status));
    if (r.data && r.data.error) throw new Error(r.data.error);
    return r.data;
  }
  async function fetchDeckExport(deckId) {
    const url = `https://docs.google.com/presentation/d/${deckId}/export/pptx`;
    let bridgeErr = null;
    if (document.documentElement.dataset.d2mBridge) {
      try { return await bridgeFetch(url); } catch (e) { bridgeErr = e; }
    }
    const r = await fetch(url, { credentials: 'omit' }).catch(() => null);
    if (r && r.ok) {
      const cd = r.headers.get('content-disposition') || '', m = /filename\*=UTF-8''([^;]+)/i.exec(cd), m2 = /filename="?([^";]+)"?/i.exec(cd);
      return Object.assign(new Uint8Array(await r.arrayBuffer()), { fileName: m ? decodeURIComponent(m[1]) : (m2 ? m2[1] : '') });
    }
    throw new Error(bridgeErr
      ? `Could not download the deck with your Google sign-in (${bridgeErr.message}). Check that you can open it in Google Slides with your Nagwa account, and that this account is signed in to Chrome.`
      : `Could not download the deck (HTTP ${r ? r.status : 'network error'}). Reload the Session tool tab and ${HOW} again; if it still fails, check that the deck is shared inside Nagwa or with you.`);
  }
  // Teacher notes: without the "Engagement:" tag; the "Blanks: <answers>" line (answers to the blanks the tutor elicits on the
  // slide) keeps its tag and goes on the second line, right after the engagement text (v1.16).
  function teacherNotes(text) {
    const ls = String(text || '').split('\n').map(l => l.replace(/^\s*engagement\s*:\s*/i, '').trim()).filter(Boolean);
    const isBlank = l => /^blanks?\s*:/i.test(l), blanks = ls.filter(isBlank), rest = ls.filter(l => !isBlank(l));
    return (rest.length ? [rest[0], ...blanks, ...rest.slice(1)] : blanks).join('\n');
  }
  // An empty shape with a visible outline or fill: a card/frame drawn around other things (v1.18).
  function frameOf(el, g) {
    const spPr = [...el.children].find(c => c.localName === 'spPr'); if (!spPr || !(g.w > 0 && g.h > 0)) return null;
    const pg = [...spPr.children].find(c => c.localName === 'prstGeom'); const prst = pg ? pg.getAttribute('prst') : '';
    if (!/^(rect|roundRect|snipRoundRect|flowChartAlternateProcess)$/.test(prst)) return null;
    const hex = n => { const c = n && n.getElementsByTagNameNS(A, 'srgbClr')[0]; return c ? c.getAttribute('val').toUpperCase() : null; };
    const fillEl = [...spPr.children].find(c => /^(solidFill|noFill|gradFill|blipFill|pattFill)$/.test(c.localName));
    const ln = [...spPr.children].find(c => c.localName === 'ln');
    const lnFill = ln && [...ln.children].find(c => /^(solidFill|noFill)$/.test(c.localName));
    const line = lnFill && lnFill.localName === 'solidFill' ? hex(lnFill) || '595959' : null;
    const fill = fillEl && fillEl.localName === 'solidFill' ? hex(fillEl) || 'FFFFFF' : null;
    if (!line && !fill) return null;
    const gd = pg.getElementsByTagNameNS(A, 'gd')[0]; const adj = gd ? +(/val\s+(\d+)/.exec(gd.getAttribute('fmla') || '') || [])[1] : 16667;
    return { ...g, round: prst !== 'rect', radius: prst === 'rect' ? 0 : Math.min(g.w, g.h) * (Number.isFinite(adj) ? adj : 16667) / 100000, line, lineW: ln && +ln.getAttribute('w') || 9525, fill };
  }
  // Measure source text with the browser's line wrapping. The compiled slide can use different fonts.
  function textFitWarnings(slide, size) {
    const warnings = [];
    if (!size?.width || !size.height) return warnings;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;visibility:hidden;left:0;top:0;white-space:pre-wrap;font-family:Arial,sans-serif;line-height:normal;margin:0;padding:0;border:0';
    try {
      for (const b of slide.blocks || []) {
        if (b.type !== 'text' || !b.geo?.w || !b.geo.h) continue;
        const {x,y,w,h} = b.geo, i = b.ins, unit = 9525;
        const excerpt = b.ps.map(p => p.text).join(' ').slice(0, 72);
        let reason = '';
        if (x + w > size.width + unit || y + h > size.height + unit || x < -unit || y < -unit) reason = 'has a text box extending past the slide edge';
        else if (i && b.ps.every(p => p.sz > 0)) {
          box.style.width = Math.max(1, (w-i.l-i.r)/unit) + 'px';
          box.innerHTML = b.ps.map(p => '<div style="font-size:' + p.sz + 'pt">' + '<br>'.repeat(p.gap || 0) + p.html + '</div>').join('');
          if (!box.isConnected) document.body.appendChild(box);
          if (box.scrollHeight > (h-i.t-i.b)/unit + 2 || box.scrollWidth > box.clientWidth + 2) reason = 'may overflow its text box';
        }
        if (reason) warnings.push('Slide ' + slide.n + ': “' + excerpt + '” ' + reason + '. Check it in preview.');
      }
    } finally { box.remove(); }
    return warnings;
  }

  // v1.36.3 Will the text fit at the Session tool's text size? The deck's own check (above) measures at the deck's smaller sizes,
  // so G3 T2 S01 slide 18 and S04 slide 5 passed it and still ran off the bottom of the built slide. Measured on compiled slides
  // (in % of the slide's width; the slide is 75 high): the body starts 10.3 down, a line is 3.3 (+0.8 after each paragraph,
  // +4.8 for a subtitle), about 68 characters fit across the page and 46 in the text column beside a picture. Within ~2.5 of
  // the real slides; text estimated to end past 70 is reported. Only slides whose text sits in one column we know.
  const FIT_COLUMN = { text_left_image_right: 'column', text_left_images_right: 'column', lines_images_right: 'column', text_block: 'full' };
  // v1.38.0: those sizes are the slides of grades 1–3 (nagwagrade = low). From grade 4 the Session tool's text is smaller: measured on
  // the compiled G9 T2 S01–S03 slides, 86 characters fit across the page and 48 beside a picture, +0.65 after a paragraph; the
  // estimate is 0.8–2 above where the text of all six really ends (S01 slide 5: 68, was estimated at 84), so reported past 73.
  const FIT = { low: { full: 68, column: 46, para: 0.8, from: 70 }, high: { full: 86, column: 48, para: 0.65, from: 73 } };
  function satFitWarning(slide, grade) {
    const lay = slide.layoutTag || '', base = layoutBase(lay);
    const texts = (slide.blocks || []).filter(b => b.type === 'text');
    if (!texts.length || (lay ? !(base in FIT_COLUMN) : (slide.blocks || []).some(b => b.type !== 'text'))) return '';
    const F = FIT[gradeStyle(grade)], C = F[lay ? FIT_COLUMN[base] : 'full'];
    const lines = t => { let n = 1, cur = 0; for (const w of String(t).split(/\s+/).filter(Boolean)) { if (cur && cur + 1 + w.length > C) { n++; cur = w.length; } else cur += (cur ? 1 : 0) + w.length; } return n; };
    let y = 10.3, ps = texts.flatMap(b => b.ps || []);
    if (/_subtitle$/.test(lay) && texts.length > 1) { y += 4.8; ps = texts.slice(1).flatMap(b => b.ps || []); }
    for (const p of ps) y += 3.3 * (p.gap || 0) + String(p.text || '').split('\n').reduce((a, t) => a + 3.3 * lines(t), 0) + F.para;
    const at = Math.round(y);
    // the estimate can be about 2.5 off, so text that just fits may still run off: said as close, not as too long (v1.38.0)
    return y <= F.from ? '' : at > 75 ? `Slide ${slide.n}: its text is likely too long for one slide in the Session tool (about ${at - 75} over the limit: ${at}, and a slide holds 75; the tool's text is larger than the deck's), so the last lines may run off the bottom`
      : `Slide ${slide.n}: its text almost fills the slide in the Session tool (about ${at}, and a slide holds 75; the tool's text is larger than the deck's), so the last line may touch or run off the bottom`;
  }

  async function readDeck(url) {
    const deckId = deckIdOf(url);
    const pptx = await fetchDeckExport(deckId);
    const z = await unzip(pptx);
    if (!z['ppt/presentation.xml']) throw new Error('Could not read the deck. Check that you can open it in Google Slides with your Nagwa account.');
    const pres = xml(await z['ppt/presentation.xml']()), rels = xml(await z['ppt/_rels/presentation.xml.rels']());
    const target = {}; for (const rel of rels.getElementsByTagName('Relationship')) target[rel.getAttribute('Id')] = rel.getAttribute('Target');
    const order = [...pres.getElementsByTagNameNS(PNS, 'sldId')].map(s => 'ppt/' + target[s.getAttributeNS(R, 'id')]);
    const size = pres.getElementsByTagNameNS(PNS, 'sldSz')[0];
    const width = Number(size?.getAttribute('cx')), height = Number(size?.getAttribute('cy'));
    const slides = [];
    for (const [idx, path] of order.entries()) {
      const doc = xml(await z[path]()); const shapes = []; let offCanvasPictures = 0, images = 0, tables = [], pics = [], blocks = [], frames = [], lost = [];
      const tree = doc.getElementsByTagNameNS(PNS, 'spTree')[0];
      const yOf = el => { const off = el.getElementsByTagNameNS(A, 'off')[0]; return off ? +off.getAttribute('y') || 0 : 0; };
      const geo = el => { const off = el.getElementsByTagNameNS(A, 'off')[0], ext = el.getElementsByTagNameNS(A, 'ext')[0];
        return { x: off ? +off.getAttribute('x') || 0 : 0, y: off ? +off.getAttribute('y') || 0 : 0, w: ext ? +ext.getAttribute('cx') || 0 : 0, h: ext ? +ext.getAttribute('cy') || 0 : 0 }; };
      for (const el of tree.children) {
        if (el.localName === 'sp') {
          // v1.34.5 empty lines between paragraphs are kept as p.gap (how many come before it); empty lines at the start or end of a box are dropped
          const ps = [...el.getElementsByTagNameNS(A, 'p')].map(paraOf).reduce((a, p) => { if (!p.text) { a.gap++; return a; } if (a.ps.length && a.gap) p.gap = a.gap; a.gap = 0; a.ps.push(p); return a; }, { ps: [], gap: 0 }).ps;
          if (ps.length) { shapes.push(ps); const bp = el.getElementsByTagNameNS(A, 'bodyPr')[0]; const ins = (k, d) => bp && bp.getAttribute(k) !== null ? +bp.getAttribute(k) || 0 : d; // the text box's inner margins (Slides' defaults)
            blocks.push({ type: 'text', ps, y: yOf(el), geo: geo(el), anchor: (bp && bp.getAttribute('anchor')) || 't', ins: { l: ins('lIns', 91440), t: ins('tIns', 45720), r: ins('rIns', 91440), b: ins('bIns', 45720) } }); }
          else { const f = frameOf(el, geo(el)); if (f) frames.push(f); }
        }
        else if (el.localName === 'pic') {
          images++;
          const nv = el.getElementsByTagNameNS(PNS, 'cNvPr')[0];
          const src = [nv && nv.getAttribute('descr'), nv && nv.getAttribute('title')].filter(Boolean).join(' | ');
          const pic = { src, ...geo(el) };
          // Off-canvas reference screenshots are not visible images in the question.
          const rotated = Number(el.getElementsByTagNameNS(A, 'xfrm')[0]?.getAttribute('rot'));
          if (!rotated && width > 0 && height > 0 && pic.w > 0 && pic.h > 0 &&
              (pic.x >= width || pic.y >= height || pic.x + pic.w <= 0 || pic.y + pic.h <= 0)) { offCanvasPictures++; pic.off = true; }
          pics.push(pic); blocks.push({ type: 'image', pic, y: pic.y });
        }
        else if (el.localName === 'graphicFrame' && el.getElementsByTagNameNS(A, 'tbl')[0]) {
          const tbl = el.getElementsByTagNameNS(A, 'tbl')[0];
          const ws = [...tbl.getElementsByTagNameNS(A, 'gridCol')].map(g => +g.getAttribute('w') || 1);
          const rows = [...tbl.getElementsByTagNameNS(A, 'tr')].map(tr => [...tr.getElementsByTagNameNS(A, 'tc')].map(tc => [...tc.getElementsByTagNameNS(A, 'p')].map(paraOf).filter(p => p.text)));
          const hs = [...tbl.getElementsByTagNameNS(A, 'tr')].map(tr => +tr.getAttribute('h') || 0); // v1.33 row heights (pictures over cells)
          const t = { ws, rows, hs }; tables.push(t); blocks.push({ type: 'table', t, y: yOf(el), geo: geo(el) });
        } else if (el.localName === 'grpSp') { images++; lost.push('a grouped drawing'); } // grouped drawings are not rebuilt
        else if (el.localName === 'cxnSp') lost.push('a line or arrow'); else if (el.localName === 'graphicFrame') lost.push('a chart or diagram');
      }
      blocks.sort((a, b) => a.y - b.y);
      // notes
      let notes = '';
      const relPath = path.replace('slides/', 'slides/_rels/') + '.rels';
      if (z[relPath]) {
        const rd = xml(await z[relPath]()); const nr = [...rd.getElementsByTagName('Relationship')].find(x => /notesSlide$/.test(x.getAttribute('Type')));
        if (nr) { const np = 'ppt/' + nr.getAttribute('Target').replace('../', ''); if (z[np]) {
          const nd = xml(await z[np]());
          for (const sp of nd.getElementsByTagNameNS(PNS, 'sp')) { const ph = sp.getElementsByTagNameNS(PNS, 'ph')[0]; if (ph && ph.getAttribute('type') === 'sldNum') continue; if (ph && ph.getAttribute('type') === 'sldImg') continue;
            const t = [...sp.getElementsByTagNameNS(A, 'p')].map(p => paraOf(p).text).filter(Boolean).join('\n'); if (t) notes += (notes ? '\n' : '') + t; }
        } }
      }
      notes = teacherNotes(notes);
      slides.push({ n: idx + 1, shapes, tables, images, questionImages: images - offCanvasPictures, pics, blocks, frames, groups: images - pics.length, lost, notes });
    }
    // kept for the MMT deck validation: the file itself and the deck's title (MMT checks the name, e.g. EG_G04_T1_English_S21_Regular)
    slides.pptx = pptx;
    slides.size = { width, height };
    if (z['docProps/core.xml']) { const t = xml(await z['docProps/core.xml']()).getElementsByTagNameNS('http://purl.org/dc/elements/1.1/', 'title')[0]; slides.title = t ? t.textContent.trim() : ''; }
    if (!slides.title && pptx.fileName) slides.title = pptx.fileName.replace(/\.pptx$/i, '');
    return slides;
  }

  /* ---------- 1b. picture IDs from the deck's comments ---------- */
  // The PowerPoint export has no comments and no alt text, so a small read-only Google Apps Script returns, for every picture, its alt
  // text and the comments written on it. A picture in the export is paired with the script's picture by position and size (EMU); it
  // must pair with exactly one. The alt text wins; a comment is used only when the alt text gives no ID or link (v1.15.2).
  async function fetchComments(url) {
    const r = await fetch(`${commentsApi()}?deck=${encodeURIComponent(url)}`, { credentials: 'omit' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j;
  }
  function applyComments(slides, apiData) {
    const near = (a, b) => Math.abs(a - b) <= 2000, isG = c => /^\s*graphics?\b/i.test(c);
    const rep = { alt: 0, used: 0, conflicts: [], stale: 0, removed: apiData.commentsOnRemovedSlides || 0, loose: [], unpaired: 0 };
    if ((apiData.slides || []).length !== slides.length) { rep.mismatch = true; return rep; }
    slides.forEach((s, i) => {
      const as = apiData.slides[i]; s.pageId = as.slideId || '';  // v1.38.1: the slide's own link
      for (const p of s.pics) {
        if (imgSource(p.src)) { rep.alt++; continue; } // the export's alt text already says where the picture comes from
        const m = as.pictures.filter(q => near(q.x, p.x) && near(q.y, p.y) && near(q.w, p.w) && near(q.h, p.h));
        if (m.length !== 1) { rep.unpaired++; continue; }
        if (imgSource(m[0].alt)) { p.src = m[0].alt; rep.alt++; continue; }  // the picture's alt text (the export drops it)
        const good = m[0].comments.filter(c => imgSource(c));
        if (!good.length) continue;
        p.src = good[0]; rep.used++;
        if (new Set(good.map(c => (imgSource(c).id || imgSource(c).link))).size > 1) rep.conflicts.push(`slide ${s.n}`);
      }
      rep.stale += (as.staleTargets || []).filter(isG).length;
      (as.slideComments || []).filter(isG).forEach(c => rep.loose.push(`slide ${s.n}: “${c.slice(0, 50)}”`));
    });
    return rep;
  }

  /* ---------- 2. understand the deck ---------- */
  const kv = (lines, key) => { const l = lines.find(x => x.toLowerCase().startsWith(key + ':')); return l ? l.slice(key.length + 1).trim() : null; };
  // Where an image comes from: a Nagwa ID (placed directly) or a link (sent to Graphic). Same rules as the Questions tool.
  // `graphics_team: <edits>` after an ID or link = the writer wants the graphics team to change the picture (v1.16): it goes to
  // Graphic as a placeholder linked to that picture, with the edits as its note (and a question's "Existing assets" stays unticked).
  function imgSource(text) {
    const s = String(text || '');
    const gt = s.match(/graphics_team\s*:\s*([\s\S]*)$/i);
    if (gt) {
      const before = s.slice(0, gt.index), edits = gt[1].trim();
      const link = (before.match(/https?:\/\/[^\s|"'<>]+/i) || [])[0], id = (before.match(/(?:^|\D)(\d{12})(?:\D|$)/) || [])[1];
      const isImage = !link && /image(?:\s*id)?\s*[:=]|images\/info\//i.test(before) && !/pictogram/i.test(before), label = isImage ? 'Image ID' : /pictogram/i.test(before) ? 'Pictogram ID' : 'ID';
      if (link) return { kind: 'link', link, note: edits, edit: true };
      if (id) return { kind: 'link', link: isImage ? `https://content.nagwa.com/images/info/${id}` : `https://images.nagwa.com/pictogram/${id}.svg`, id, note: `${label}: ${id}. ${edits}`, edit: true };
    }
    let m = s.match(/content\.nagwa\.com\/pictograms\/info\/(\d{12})/i) || s.match(/images\.nagwa\.com\/pictogram\/(\d{12})\.svg/i) || s.match(/pictogram(?:\s*id)?\s*[:=]\s*(\d{12})/i);
    if (m) return { kind: 'pictogram', id: m[1] };
    m = s.match(/content\.nagwa\.com\/images\/info\/(\d{12})/i) || s.match(/images\.nagwa\.com\/(\d{12})\.(?:jpg|jpeg|png)/i) || s.match(/(?:^|[^\w])image(?:\s*id)?\s*[:=]\s*(\d{12})/i);
    if (m) return { kind: 'image', id: m[1] };
    const link = (s.match(/https?:\/\/[^\s|"'<>]+/i) || [])[0];
    if (link) return { kind: 'link', link, note: s.replace(link, '').replace(/^\s*graphics?\s*/i, '').replace(/\s*\|\s*/g, ' ').trim() };
    m = s.match(/(?:^|\D)(\d{12})(?:\D|$)/);
    if (m) return { kind: 'auto', id: m[1] };
    return null;
  }
  const normTags = t => t.replace(/@(GRAPHIC_NOTE|ALTTEXT)\s*:\s*/g, '@$1 ');
  // v1.22 listening questions: the writer puts `audio_script: <what is said>` on the question slide (`audi_script:`, the old spelling, is read
  // too). The script may go on over the next lines, up to the next tag line (`key:` or @TAG). Its lines are taken out of the
  // question text; a token marks where the audio goes (the end of the question's first @STEM, else its first @STATEMENT),
  // and is replaced by the Questions tool's own audio (Generate Audio + Insert) in a real run, or removed in a dry run.
  const AUDIO_KEY = /^audi(?:o)?_script\s*:\s*/i, AUDIO_VOICE = 'Charon';
  const DECK_KEY = /^(type|language|question_id|question_role|question_status|slide_id|source_session_id|slide_title|section_id|section_title|section_type|metasession_id|video_id|activity_id|audi(?:o)?_script)\s*:/i;  // Charon: the tool's default voice for Speaker 1
  const AUDIO_TOKEN_RE = /\n?⟦D2M-AUDIO-(\d+)⟧/g;
  const noAudioTokens = t => String(t || '').replace(AUDIO_TOKEN_RE, '');
  let audioN = 0;
  // v1.23 speakers (Farouk, 2026-12-06): `Name (Voice): words` starts a speaker's part, anywhere in the script (several on
  // one line too); `Name: words` at a line start continues a speaker named before. Voices: the Questions tool's eight; a
  // speaker with no voice gets the tool's own default for its place (1st male Charon, 2nd female Aoede, …).
  const TTS_VOICES = { male: ['Charon', 'Alnilam', 'Sadachbia', 'Rasalgethi'], female: ['Aoede', 'Despina', 'Achird', 'Callirrhoe'] };
  const voiceOf = v => [...TTS_VOICES.male, ...TTS_VOICES.female].find(x => x.toLowerCase() === String(v || '').trim().toLowerCase()) || null;
  function audioSegments(script) {
    const known = new Map(), segs = [], errors = [];
    const mark = /([A-Za-z\u00C0-\u024F][\w\u00C0-\u024F' .-]{0,30}?)\s*\(\s*([A-Za-z]+)\s*\)\s*:/g;
    const lines = String(script).split('\n');
    let cur = null;
    const push = (name, voice, text) => { cur = { name, voice, text: text.trim() }; segs.push(cur); };
    for (const line of lines) {
      let rest = line, m;
      // a line that starts with a speaker named before, without a voice: "Tom: …"
      const plain = /^([A-Za-z\u00C0-\u024F][\w\u00C0-\u024F' .-]{0,30}?)\s*:\s*/.exec(rest);
      if (plain && known.has(plain[1].trim().toLowerCase()) && !/^\s*[^:(]*\(/.test(rest.slice(0, plain[0].length))) { push(plain[1].trim(), known.get(plain[1].trim().toLowerCase()), ''); rest = rest.slice(plain[0].length); }
      else if (plain && known.size && plain[1].trim().split(/\s+/).length <= 3 && !mark.test(rest.slice(0, plain[0].length))) errors.push(`“${plain[1].trim()}:” has no voice: write it as ${plain[1].trim()} (Voice): the first time ${plain[1].trim()} speaks`);
      let last = 0; mark.lastIndex = 0;
      while ((m = mark.exec(rest))) {
        const before = rest.slice(last, m.index);
        if (before.trim()) { if (cur) cur.text += (cur.text ? ' ' : '') + before.trim(); else push('', null, before); }
        const name = m[1].trim(), v = voiceOf(m[2]);
        if (!v) errors.push(`“${m[2]}” is not one of the Questions tool's voices (${[...TTS_VOICES.male, ...TTS_VOICES.female].join(', ')})`);
        known.set(name.toLowerCase(), v || known.get(name.toLowerCase()) || null);
        push(name, v || known.get(name.toLowerCase()), '');
        last = m.index + m[0].length;
      }
      const tail = rest.slice(last);
      if (tail.trim()) { if (cur) cur.text += (cur.text ? '\n' : '') + tail.trim(); else push('', null, tail); }
    }
    const parts = segs.filter(x => x.text);
    // speakers in order of first appearance; a speaker without a voice gets the tool's default for its place
    const order = []; for (const x of parts) { const k = x.name.toLowerCase(); if (!order.includes(k)) order.push(k); }
    for (const x of parts) {
      const i = order.indexOf(x.name.toLowerCase());
      if (!x.voice) x.voice = (known.get(x.name.toLowerCase())) || (i % 2 ? TTS_VOICES.female[0] : TTS_VOICES.male[0]);
      x.speaker = `Speaker ${i + 1}`;
    }
    return { segments: parts.map(x => ({ speaker: x.speaker, voice: x.voice, transcript: x.text, name: x.name })), errors };
  }
  // v1.31 (Mohamed, 2026-12-07): the script ends at a line `end_audio` (or the next tag line), and the audio goes where the
  // audio_script line was: a token line is left in its place (numbered from `first`, as plan numbers the audios).
  const END_AUDIO = /^end_audio\s*:?\s*$/i;
  function takeAudio(lines, first = 0) {
    const out = [], scripts = [];
    for (let i = 0; i < lines.length; i++) {
      if (END_AUDIO.test(lines[i])) continue;
      if (!AUDIO_KEY.test(lines[i])) { out.push(lines[i]); continue; }
      const parts = [lines[i].replace(AUDIO_KEY, '')];
      while (i + 1 < lines.length && !/^@[A-Z_]+/.test(lines[i + 1]) && !DECK_KEY.test(lines[i + 1]) && !END_AUDIO.test(lines[i + 1])) parts.push(lines[++i]);
      if (i + 1 < lines.length && END_AUDIO.test(lines[i + 1])) i++;
      const t = parts.map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
      if (t) { scripts.push(t); out.push(`⟦D2M-AUDIO-${first + scripts.length}⟧`); }
    }
    return { lines: out, scripts };
  }
  // the audio stays where its audio_script was when that is inside a @STEM / @STATEMENT block; otherwise it goes to the end of the
  // first @STEM (as before v1.31) and the writer is told
  function placeAudio(body, audios, n, qid, warnings) {
    for (const a of audios) {
      const tok = `⟦D2M-AUDIO-${a.n}⟧`, at = body.indexOf(tok);
      const tag = at < 0 ? null : ([...body.slice(0, at).matchAll(/(?:^|\n)@([A-Z_]+)/gi)].pop() || [])[1];  // the block it is in: the last tag that starts a line
      if (tag && /^(STEM|STATEMENT)$/i.test(tag)) continue;
      if (at >= 0) body = body.replace(new RegExp(`\\n?${tok}`), '');
      body = markAudio(body, a.n);
      warnings.push(`Slide ${n}: question ${qid}: the audio_script is not inside @STEM, so its audio goes at the end of the stem. To place it exactly, put the audio_script line inside @STEM where the audio should be.`);
    }
    return body;
  }
  // the token goes at the end of the first @STEM block (else @STATEMENT, else the end of the text)
  function markAudio(body, n) {
    const tok = `⟦D2M-AUDIO-${n}⟧`, m = /@(STEM|STATEMENT)\b[^\n]*/i.exec(body);
    if (!m) return `${body}\n${tok}`;
    const next = body.slice(m.index + m[0].length).search(/\n\s*\n|\n@/);
    const at = next < 0 ? body.length : m.index + m[0].length + next;
    return body.slice(0, at) + `\n${tok}` + body.slice(at);
  }

  // v1.32 “layout: <name>” on an explanation slide (in its slide_id box) picks the layout's template; a name that isn't in the registry is reported
  function layoutOf(n, lines, warnings) {
    const tag = kv(lines, 'layout'); if (tag === null) return {};
    const name = tag.trim().toLowerCase().replace(/\s+/g, '_');
    if (!name || !layoutKnown(name)) { warnings.push(`Slide ${n}: unknown layout “${esc(tag)}”. Use a layout name from the layout registry (for example text_left_image_right or words_images_row); until then the slide is built from what the deck shows.`); return {}; }
    return { layoutTag: name };
  }
  // v1.36.1 a question slide's picture whose alt text (or comment) gives one asset ID becomes the question's @GRAPHIC_NOTE
  // (Image ID / Pictogram ID / bare ID), so the image is fetched by ID instead of being lost. Only when every picture the
  // question shows has exactly one usable ID; a note the writer typed is kept as it is. Off-canvas screenshots are ignored.
  function questionPictureNotes(body, slide) {
    const shown = slide.questionImages ?? slide.images, pics = (slide.pics || []).filter(p => !p.off);
    if (/@GRAPHIC_NOTE\b/i.test(body) || !shown || pics.length !== shown) return body;
    const notes = [];
    for (const pic of pics) {
      const ids = new Set(String(pic.src || '').match(/(?<!\d)\d{12}(?!\d)/g));
      const source = imgSource(pic.src);
      if (ids.size !== 1 || !source?.id || !ids.has(source.id) || source.kind === 'link') return body;
      const label = source.kind === 'image' ? 'Image ID: ' : source.kind === 'pictogram' ? 'Pictogram ID: ' : '';
      notes.push('@GRAPHIC_NOTE ' + label + source.id);
    }
    return [body, ...notes].join('\n\n');
  }
  function plan(slides) {
    audioN = 0;  // token numbers start again for each reading of the deck
    const out = { metasessionId: null, sections: [], items: [], warnings: [], skipped: [], noSource: [], fixed: [] };
    let sec = null;
    for (const s of slides) {
      const lines = s.shapes.flat().flatMap(p => p.text.split('\n')).map(x => x.trim()).filter(Boolean);
      const ms = kv(lines, 'metasession_id'); if (ms && !out.metasessionId) { out.metasessionId = ms; out.title = kv(lines, 'slide_title') || ''; }
      const st = kv(lines, 'slide_title'), secId = kv(lines, 'section_id'), qid = kv(lines, 'question_id');
      if (secId) {
        const given = (kv(lines, 'section_type') || '').trim().toLowerCase();
        const type = given === 'full curriculum' ? 'regular' : given === 'final revision' ? 'revision' : (given || 'regular');
        sec = { sectionId: secId.replace(/\D/g, ''), title: kv(lines, 'section_title') || '', type, typeGiven: !!given }; out.sections.push(sec); continue;
      }
      if (qid) {
        if (lines.some(l => /^audi_script\s*:/i.test(l))) out.warnings.push(`Slide ${s.n}: question ${qid}: write audio_script: (not audi_script:). It is read either way for now.`);
        const au = takeAudio(lines, audioN), audios = au.scripts.map(script => ({ n: ++audioN, script, ...audioSegments(script) }));
        for (const a of audios) for (const e of a.errors) out.warnings.push(`Slide ${s.n}: question ${qid}: audio_script: ${e}. Fix the voice, then read the deck again (nothing is built while it is wrong).`);
        lines.splice(0, lines.length, ...au.lines);
        // multi-part question: one slide per part, ids BASE.1 … BASE.n (the base is one question)
        const mp = qid.match(/^(.+?)\.(\d{1,2})$/), base = mp ? mp[1] : qid, part = mp ? +mp[2] : null;
        const role = (kv(lines, 'question_role') || 'practice').toLowerCase();
        const isUpdate = /^update$/i.test((kv(lines, 'question_status') || '').trim());
        const typeIdx = lines.findIndex(x => /^type\s*:/i.test(x));
        const firstTag = lines.findIndex(x => /^@(STATEMENT|STEM|PART)\b/i.test(x));
        const hasText = typeIdx >= 0 || (part !== null && firstTag >= 0);
        const prev = part !== null ? out.items.find(x => x.kind === 'q' && x.base === base) : null;
        if (prev) { // a later part of a question already planned: add its text (or just its notes)
          if (s.notes) prev.notes = (prev.notes ? prev.notes + '\n' : '') + s.notes;
          prev.parts = (prev.parts || 1) + 1; prev.slides.push(s.n);
          (prev.partList = prev.partList || []).push({ part, role, notes: s.notes || '' });  // v1.33.2: each part goes in the session with its own role and notes
          if (hasText && prev.text) {
            const at = typeIdx >= 0 ? typeIdx : firstTag;
            let body = normTags(lines.slice(at).map(l => (/^@/.test(l) ? '\n' + l : l)).join('\n')).replace(/\n{3,}/g, '\n\n');
            body = placeAudio(body, audios, s.n, qid, out.warnings);
            body = questionPictureNotes(body, s);
            if (audios.length) prev.audios = [...(prev.audios || []), ...audios];
            prev.text += '\n\n@PART\n' + body.replace(/^\n+/, '');
            const nn = [...body.matchAll(/@GRAPHIC_NOTE\s*([\s\S]*?)(?=@[A-Z_]+|$)/g)].map(x => x[1].trim());
            const partImages = s.questionImages ?? s.images;
            if (partImages && !nn.length && (prev.update || !prev.id)) {
              prev.images += partImages;
              out.warnings.push(`Slide ${s.n}: question ${base} shows a picture without a usable asset ID or @GRAPHIC_NOTE, so its image would be lost.`);
            }
            prev.graphicNotes += nn.length; prev.idImages += nn.filter(n => { const k = imgSource(n); return k && k.kind !== 'link'; }).length; prev.toGraphic = prev.graphicNotes - prev.idImages;
          }
          continue;
        }
        if (isUpdate && !/^\d{12}$/.test(base)) { out.warnings.push(`Slide ${s.n}: question_status: update needs the question's existing 12-digit question_id (found “${qid}”), skipped.`); continue; }
        if (isUpdate && !hasText) { out.warnings.push(`Slide ${s.n}: question ${qid} is marked question_status: update but has no updated question text (“type:” line …), so it is used as it is in QMS.`); }
        if (audios.length && !hasText) out.warnings.push(`Slide ${s.n}: question ${qid} has an audio_script but no question text (“type:” line …), so no audio is made: an existing question keeps the audio it has in QMS.`);
        if (!hasText && /^\d{12}$/.test(base)) {
          // existing question: the slide only has question_id and question_role (and maybe a picture); the question already lives in QMS
          out.items.push({ kind: 'q', n: s.n, base, slides: [s.n], id: base, tmp: null, role, text: '', notes: s.notes, sec, graphicNotes: 0, idImages: 0, toGraphic: 0, images: 0, ...(part !== null ? { partList: [{ part, role, notes: s.notes || '' }] } : {}) });
          continue;
        }
        if (!hasText) { out.warnings.push(`Slide ${s.n}: new question ${qid} has no “type:” line (a new question needs its full text), skipped.`); continue; }
        // rebuild the question text with blank lines before each @TAG, as the Questions tool expects (part 1 of a multi-part question starts at its @STATEMENT)
        const at = firstTag >= 0 && (typeIdx < 0 || firstTag < typeIdx) ? firstTag : typeIdx;
        let body = normTags(lines.slice(at).map(l => (/^@/.test(l) ? '\n' + l : l)).join('\n')).replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '');
        body = placeAudio(body, audios, s.n, qid, out.warnings);
        body = questionPictureNotes(body, s);
        const notes = [...body.matchAll(/@GRAPHIC_NOTE\s*([\s\S]*?)(?=@[A-Z_]+|$)/g)].map(x => x[1].trim());
        const withId = notes.filter(n => { const k = imgSource(n); return k && k.kind !== 'link'; }).length;
        const isId = isUpdate || (part === null && /^\d{12}$/.test(qid));
        const q = { kind: 'q', n: s.n, base, slides: [s.n], id: isId ? base : null, tmp: isId ? null : base, role, text: body, notes: s.notes, sec,
          graphicNotes: notes.length, idImages: withId, toGraphic: notes.length - withId, images: 0, update: isUpdate, ...(audios.length ? { audios } : {}), ...(part !== null ? { partList: [{ part, role, notes: s.notes || '' }] } : {}) };
        const questionImages = s.questionImages ?? s.images;
        // an update keeps its picture only through its @GRAPHIC_NOTE (the update replaces the whole question)
        if (isUpdate && questionImages && !notes.length) { q.images = questionImages; out.warnings.push(`Slide ${s.n}: question ${base} (update) shows a picture but has no @GRAPHIC_NOTE, so the updated question would lose its image.`); }
        // a picture on a question slide is only a preview; the question's image comes from its @GRAPHIC_NOTE
        if (questionImages && !notes.length && !q.id) { q.images = questionImages; out.warnings.push(`Slide ${s.n}: new question ${qid} shows a picture but has no @GRAPHIC_NOTE, so its image would be lost.`); }
        out.items.push(q);
        continue;
      }
      if (st) {
        const t = st.toLowerCase();
        if (t === 'recap') { const strip = ps => ps.filter(p => !/^(slide_title|slide_id|layout)\s*:/i.test(p.text));
          const shapes = s.shapes.map(strip).filter(ps => ps.length);
          const blocks = s.blocks.map(b => b.type === 'text' ? { ...b, ps: strip(b.ps) } : b).filter(b => b.type !== 'text' || b.ps.length);
          for (const b of blocks) if (b.type === 'image') { b.source = imgSource(b.pic.src); if (!b.source) out.noSource.push(s.n); }
          out.items.push({ kind: 's', n: s.n, recap: true, shapes, blocks, frames: s.frames || [], tables: s.tables, notes: s.notes, images: s.images, sec: null, ...layoutOf(s.n, lines, out.warnings) }); }
        else if (/^(table of contents|thank you!?)$/.test(t) || kv(lines, 'metasession_id')) { out.skipped.push(`Slide ${s.n} (${st}): made by Export.`); out.fixed.push({ n: s.n, kind: /^table/.test(t) ? 'toc' : /^thank/.test(t) ? 'thanks' : 'title' }); }
        else out.warnings.push(`Slide ${s.n}: unknown special slide “${st}”, skipped.`);
        continue;
      }
      if (lines.some(l => /^slide_id\s*:/i.test(l))) {
        const ID_LINE = /^(slide_id|source_session_id|layout)\s*:/i;
        const shapes = s.shapes.map(ps => ps.filter(p => !ID_LINE.test(p.text))).filter(ps => ps.length);
        if (!sec) { out.warnings.push(`Slide ${s.n}: explanation slide before any section, skipped.`); continue; }
        // v1.29 a slide to reuse: its 12-digit slide_id and, under it, “source_session_id: <the session it is in>” (the tool's
        // add-slide needs both; MMT accepts only 12 digits, 12 digits.N or “new” as a slide_id, so the session has its own line)
        const reuseId = String(kv(lines, 'slide_id') || '').trim(), fromSess = String(kv(lines, 'source_session_id') || '').trim();
        if (/^\d{12}$/.test(reuseId)) {
          if (/^\d{12}$/.test(fromSess)) { out.items.push({ kind: 's', n: s.n, recap: false, reuse: { slideId: reuseId, sessionId: fromSess }, shapes: [], blocks: [], frames: [], tables: [], notes: s.notes, images: [], sec }); continue; }
          out.warnings.push(`Slide ${s.n}: slide_id ${reuseId} is a slide to reuse, but the deck doesn't say which session it is in. Add “source_session_id: &lt;its metasession ID&gt;” under the slide_id; until then this slide is built from what the deck shows.`);
        }
        const blocks = s.blocks.map(b => b.type === 'text' ? { ...b, ps: b.ps.filter(p => !ID_LINE.test(p.text)) } : b).filter(b => b.type !== 'text' || b.ps.length);
        for (const b of blocks) if (b.type === 'image') { b.source = imgSource(b.pic.src); if (!b.source) out.noSource.push(s.n); }
        out.items.push({ kind: 's', n: s.n, recap: false, shapes, blocks, frames: s.frames || [], tables: s.tables, notes: s.notes, images: s.images, sec, ...layoutOf(s.n, lines, out.warnings) });
        if (s.groups) out.warnings.push(`Slide ${s.n}: has ${s.groups} grouped drawing(s) that the script cannot rebuild. Add them in the tool afterwards.`);
        continue;
      }
      out.skipped.push(`Slide ${s.n}: no slide_id / question_id, skipped.`);
    }
    return out;
  }

  /* ---------- 3. widget slide builder ---------- */
  // item.blocks are in slide order (top to bottom). imgs maps each image block to what was prepared for it:
  //   { kind: 'asset', src, filename, metadata }  or  { kind: 'placeholder', id, link, note, alt }
  // v1.37.0 grades 1–3 (the Session tool's nagwagrade = low): the slide font has no bold, so every slide is built with bold as the
  // tool's Blue, as “Make them blue” in Check & edit slides does: in the widgets' HTML and in the slide's code (\textcolor{Blue})
  function buildSlide(item, sectionTitle, meta, imgs = new Map()) {
    const p = buildSlideAs(item, sectionTitle, meta, imgs);
    return p && meta && boldIsBlue(meta.grade) ? boldAsBlue(p) : p;
  }
  // the grades whose bold is built Blue: the Session tool's “low” grades (1–3). Its own limit, so adding a grade here never
  // changes the slide's nagwagrade (the font class), which gradeStyle sets as the tool does
  const BOLD_BLUE_UP_TO_GRADE = 3;
  const boldIsBlue = g => { const n = parseInt(String(g ?? '').replace(/\D+/g, ''), 10); return n > 0 && n <= BOLD_BLUE_UP_TO_GRADE; };
  function boldAsBlue(p) {
    // bold the writer coloured (a red silent e) keeps its colour and only loses the bold; other bold becomes Blue
    const tex = t => typeof t === 'string' ? t.replace(/(\\textcolor(?:\[HTML\])?\{[^{}]*\}\{(?:\\(?:textit|underline)\{)*)\\textbf\{/g, '$1{').replace(/\\textbf\{/g, '\\textcolor{Blue}{') : t;
    const wc = p.widgetCanvas;
    if (wc) {
      for (const w of wc.widgets || []) if ((w.type === 'text' || w.type === 'table') && w.content && typeof w.content.html === 'string') w.content.html = boldToBlue(w.content.html).html;
      if (wc.manualTexOverride) wc.manualTexOverride = tex(wc.manualTexOverride);
    }
    p.tex = tex(p.tex);
    return p;
  }
  function buildSlideAs(item, sectionTitle, meta, imgs = new Map()) {
    if (item.layoutTag && !item.noTemplate) { const t = buildTemplate(item, sectionTitle, meta, imgs); if (t) return t; }
    if (!item.flowOnly && cardFrames(item).length === 1 && item.blocks.filter(b => b.type === 'image').length === 1 &&
        item.blocks.some(b => b.type === 'text') && item.blocks.every(b => geoOf(b)?.w > 0 && geoOf(b).h > 0))
      return buildAbsolute(item, sectionTitle, meta, imgs);
    if (!item.flowOnly && !item.noStruct && SATX()) {
      let st = null; try { st = buildStructured(item, sectionTitle, meta, imgs); } catch (e) { console.warn('[Deck → MT] slide', item.n, 'not built in the tool\'s layouts:', e); }
      if (st) return st;
    }
    if (useAbsolute(item)) return buildAbsolute(item, sectionTitle, meta, imgs);
    const widgets = []; let y = 8, z = 1; const tex = [];
    let blocks = (item.blocks || item.shapes.map(ps => ({ type: 'text', ps })).concat(item.tables.map(t => ({ type: 'table', t })))).slice();
    const W = (type, content, h) => { widgets.push({ id: uuid(), type, position: { x: 8, y, width: 84, height: h }, angle: 0, zIndex: z++, locked: false, visible: true, style: {}, content }); y += h + 4; };
    let html = '', txt = [];
    const flush = () => { if (html) { W('text', { kind: 'text', html }, 16); tex.push(txt.join('\n\n')); html = ''; txt = []; } };
    // first single-line text block followed by more content = a subtitle (the heading bar always shows the section title)
    const firstText = blocks.findIndex(b => b.type === 'text');
    if (!item.recap && firstText === 0 && blocks.length > 1 && blocks[0].ps.length === 1 && !blocks[0].ps[0].bullet) {
      const pre = new RegExp('^' + sectionTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*', 'i');
      const text = blocks[0].ps[0].text.replace(pre, '');
      html += `<p><strong>${esc(text)}</strong></p>`; txt.push(`\\textbf{${texEsc(text)}}`);
      blocks = blocks.slice(1);
    }
    // v1.33.2: pictures one under the other get the width that lets everything fit on the slide (G6 S01 slide 22: seven lines
    // of text and a 60 % picture ran off the bottom). Measured on a compiled slide, in % of the slide's width: the body starts
    // 10.3 down and ends 72 down, a text line is 3.3, a list item 4.2, a centred picture or table adds 3.5 around it, the
    // text column is 93.8 wide (about one character per unit). Never wider than 60 %, never narrower than 25 %.
    const fitW = (() => {
      const pics = blocks.filter(b => b.type === 'image' && imgs.get(b)); if (!pics.length) return () => 60;
      let used = 10.3 + (html ? 3.3 : 0);
      for (const b of blocks) {
        if (b.type === 'text') for (const p of b.ps) used += p.bullet ? 4.2 * Math.max(1, Math.ceil(String(p.text || '').length / 88)) : 3.3 * Math.max(1, Math.ceil(String(p.text || '').length / 93));
        else if (b.type === 'table') used += 3.5 + 5 * ((b.t && b.t.rows && b.t.rows.length) || 2);
        else if (imgs.get(b)) used += 3.5;
      }
      const room = Math.max(0, 72 - used) / pics.length;
      return b => { const im = imgs.get(b), r = (im && im.shape) || (b.pic && b.pic.w > 0 && b.pic.h > 0 ? b.pic.w / b.pic.h : 4 / 3);
        return Math.round(Math.max(25, Math.min(60, room * r / 93.8 * 100))); };
    })();
    for (const b of blocks) {
      if (b.type === 'text') {
        let list = null, h = '', x = '', k = 0;
        const close = () => { if (list) { h += `</${list}>`; x += `\n\\end{${list === 'ul' ? 'itemize' : 'enumerate'}}`; list = null; } };
        for (const p of b.ps) {
          // v1.34.5 an empty line in the deck: a blank line (a paragraph holding a non-breaking space, as the Session tool writes it: ~)
          let cont = false;
          if (p.gap && (h || list)) { cont = list === 'ol' && p.bullet === 'ol'; close(); for (let g = 0; g < p.gap; g++) { h += '<p>&nbsp;</p>'; x += '\n\n~'; } }
          // v1.36.2 a number the writer typed (“2. …”) is kept, even after a plain line ended the list (G3 T2 S02 slide 28 showed 1., 1.)
          if (p.bullet === 'ol' && p.num && list === 'ol' && p.num !== k + 1) close();
          if (p.bullet) { if (list !== p.bullet) { close(); list = p.bullet; if (!cont) k = 0; if (list === 'ol' && p.num) k = p.num - 1; h += list === 'ol' && k ? `<ol start="${k + 1}">` : `<${list}>`; x += `\n\\begin{${list === 'ul' ? 'itemize' : 'enumerate'}}${list === 'ol' && k ? `\\setcounter{enumi}{${k}}` : ''}`; }
            if (list === 'ol') k++;
            h += `<li>${p.html}</li>`; x += `\n\\item${list === 'ul' ? '[\\bullet]' : ''} ${p.tex}`; }
          else { close(); k = 0; h += `<p>${p.html}</p>`; x += `\n\n${p.tex}`; }
        }
        close(); html += h; txt.push(x.trim());
      } else if (b.type === 'table') {
        flush();
        const t = tableParts(b.t);
        W('table', { kind: 'table', html: t.html }, 40);
        tex.push(t.tex);
      } else if (b.type === 'image') {
        flush();
        const im = imgs.get(b);
        if (!im) continue;
        const base = { widthUnit: '%', alignment: 'center', wrap: 'none', caption: '', angle: 0, placement: 'h', lockAspect: true };
        const wv = fitW(b), wt = (wv / 100).toFixed(3);
        if (im.kind === 'asset') {
          W('image', { kind: 'image', src: im.src, alt: im.metadata.altText || '', metadata: { ...base, altText: im.metadata.altText || '', ...im.metadata, widthValue: wv } }, 40);
          tex.push(`\\begin{center}\n  \\includegraphics[width=${wt}\\linewidth]{${im.filename}}\n\\end{center}`);
        } else {
          W('image', { kind: 'image', src: '', alt: im.alt || '', metadata: { ...base, widthValue: wv, altText: im.alt || '', userAltText: im.alt || '', sourceType: 'image_placeholder', sourceId: im.id, placeholderId: im.id, sourceLink: im.link, graphicNote: im.note, placeholderStatus: 'pending', assetResolved: false } }, 40);
          // v1.32 as wide as a picture (v1.33.2: the width that fits, from the deck's shape), so the slide keeps its shape until Graphic sends the picture
          tex.push(`\\begin{center}\n  \\fbox{\\parbox{${wt}\\linewidth}{\\centering\\includegraphics[width=0.55\\linewidth]{nagwalogo.png}}}\n\\end{center}`);
        }
      }
    }
    flush();
    const heading = item.recap ? 'Recap' : sectionTitle;
    const body = tex.join('\n\n');
    const doc = slideDoc(meta, heading, body);
    return { widgetCanvas: { version: 1, canvasAspect: '16:9', widgets, exportMode: 'flow', layoutKind: 'column' }, tex: doc, slideTitle: heading, slideType: 'instructional', sectionId: item.recap ? null : item.sec.sectionId, inRecapZone: !!item.recap };
  }

  /* ---------- 3a. slides drawn like the deck (v1.18) ---------- */
  // A slide whose deck shows cards (empty outlined boxes with a picture or text inside them, two or more of them)
  // cannot be told as one column. It is built in the tool's absolute mode: every frame, picture, text box and table
  // goes where the deck has it, scaled together to fill the slide. The TeX is written here (white rounded cards, the
  // deck's outline; text in the tool's one size) and kept as the slide's TeX override, so a later Compile in the editor keeps it.
  const ABS_EMU_W = 9144000, ABS_H = 56.25; // a 16:9 deck; the tool's absolute canvas is 100 × 56.25 units
  const geoOf = b => b.pic || b.geo || null;
  function cardFrames(item) {
    const inside = (f, g) => { const cx = g.x + g.w / 2, cy = g.y + g.h / 2; return cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h; };
    return (item.frames || []).filter(f => (item.blocks || []).some(b => geoOf(b) && inside(f, geoOf(b))));
  }
  // v1.29 word cards drawn without boxes (S21: a word above each picture, a sentence below): the size of the widest row of
  // 2+ pictures side by side in which every picture has a text box lined up above or below it; 0 when there is none.
  // One column would put all the words, then all the pictures, then all the sentences, losing which goes with which.
  function gridCols(item) {
    const bl = item.blocks || [], mid = g => g.y + g.h / 2;
    const pics = bl.filter(b => b.type === 'image' && b.pic && b.pic.w > 0 && b.pic.h > 0);
    const texts = bl.filter(b => b.type === 'text' && geoOf(b)).map(geoOf);
    let best = 0;
    for (const p of pics) {
      const row = pics.filter(q => Math.abs(mid(q.pic) - mid(p.pic)) < Math.max(p.pic.h, q.pic.h) * 0.35).map(q => q.pic).sort((a, b) => a.x - b.x);
      if (row.length < 2 || row.some((g, i) => i && g.x < row[i - 1].x + row[i - 1].w * 0.9)) continue; // side by side, not stacked
      const lined = g => texts.some(t => { const cx = t.x + t.w / 2; return cx > g.x - g.w * 0.25 && cx < g.x + g.w * 1.25 && t.w < g.w * 3 && (t.y + t.h <= g.y + g.h * 0.2 || t.y >= g.y + g.h * 0.8); });
      if (row.every(lined)) best = Math.max(best, row.length);
    }
    return best;
  }
  // v1.30 pictures on both sides of a text box (“Listen and repeat”: a word list in the middle, pictures down the left and the
  // right, 3+2, 3+3, 4+4…): true when some text box has a picture wholly to its left and one wholly to its right, 3+ in all.
  // One column would put the words, then every picture under them.
  function sidePics(item) {
    const bl = item.blocks || [];
    const pics = bl.filter(b => b.type === 'image' && b.pic && b.pic.w > 0 && b.pic.h > 0).map(b => b.pic);
    if (pics.length < 3) return false;
    return bl.filter(b => b.type === 'text' && geoOf(b)).map(geoOf).some(t => {
      const L = pics.filter(g => g.x + g.w <= t.x + t.w * 0.05).length, R = pics.filter(g => g.x >= t.x + t.w * 0.95).length;
      return L >= 1 && R >= 1 && L + R >= 3;
    });
  }
  const useAbsolute = item => !item.flowOnly && (cardFrames(item).length >= 2 || gridCols(item) >= 2 || sidePics(item) || !!picColumns(item)) && (item.blocks || []).every(b => geoOf(b) && geoOf(b).w > 0 && geoOf(b).h > 0);
  // v1.32 pictures beside a table or text box (G6 S07 slide 1: a sentence table, then 2 + 2 + 1 pictures): drawn in the free
  // layout like the deck, tidied (tidyBeside). Items that overlap across the slide form a column; a box as wide as several
  // columns goes above or below them. Returns { cols, above, below } or null when the slide is not laid out that way.
  function picColumns(item) {
    const bl = item.blocks || [];
    if (bl.length < 3 || bl.some(b => !geoOf(b) || !(geoOf(b).w > 0 && geoOf(b).h > 0))) return null;
    if (bl.filter(b => b.type === 'image').length < 2 || !bl.some(b => b.type !== 'image')) return null;
    // a table as wide as its columns (a deck's table frame can be much wider than the table it draws: G6 S07, 3000000 vs 1562100)
    const span = b => { const g = geoOf(b); return b.type === 'table' ? { ...g, w: Math.min(g.w, b.t.ws.reduce((a, c) => a + c, 0)) } : g; };
    // v1.33.7: a box is across the columns only if it also reaches over a picture (EG G06 S02 slides 4, 11, 14: a text box 56 %
    // wide on the left, two pictures on the right, was taken as a full-width box and the slide went into one column)
    const pics = bl.filter(b => b.type === 'image'), overX = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const wide = b => span(b).w > ABS_EMU_W * 0.55 && pics.some(p => p !== b && overX(span(b), span(p)) > span(p).w * 0.25), cols = [];
    for (const b of bl.filter(b => !wide(b)).sort((a, c) => span(a).x - span(c).x)) {
      const g = span(b), c = cols.find(c => Math.min(c.x2, g.x + g.w) - Math.max(c.x1, g.x) > Math.min(c.x2 - c.x1, g.w) * 0.5);
      if (c) { c.blocks.push(b); c.x1 = Math.min(c.x1, g.x); c.x2 = Math.max(c.x2, g.x + g.w); } else cols.push({ blocks: [b], x1: g.x, x2: g.x + g.w });
    }
    if (cols.length < 2 || cols.length > 4) return null;
    if (!cols.some(c => c.blocks.every(b => b.type === 'image')) || !cols.some(c => c.blocks.some(b => b.type !== 'image'))) return null;
    for (let k = 1; k < cols.length; k++) if (cols[k].x1 < cols[k - 1].x2 - (cols[k - 1].x2 - cols[k - 1].x1) * 0.25) return null; // overlapping columns
    const top = Math.min(...cols.flatMap(c => c.blocks.map(b => geoOf(b).y))), bottom = Math.max(...cols.flatMap(c => c.blocks.map(b => geoOf(b).y + geoOf(b).h)));
    const above = [], below = [];
    for (const b of bl.filter(wide)) { const g = geoOf(b); if (g.y + g.h <= top + g.h * 0.25) above.push(b); else if (g.y >= bottom - g.h * 0.25) below.push(b); else return null; }
    for (const c of cols) c.blocks.sort((a, b) => geoOf(a).y - geoOf(b).y);
    return { cols, above: above.sort((a, b) => geoOf(a).y - geoOf(b).y), below: below.sort((a, b) => geoOf(a).y - geoOf(b).y) };
  }
  // The deck's boxes, tidied the way a person lines them up by hand in the Session tool (page 4 of the G6 S07 PDF): pictures
  // within 10 % of each other's width and height get one size (kept on their centres); pictures side by side get one top,
  // pictures one above the other one left; a column of pictures nearly centred on the table's (or text's) height is centred
  // on it; pictures start a gap clear of the table or text, which counts as wide as it is drawn. The whole slide is then
  // scaled to fit as before. Returns a Map block → box (deck units).
  function tidyBeside(L) {
    const G = new Map(), gap = ABS_EMU_W * 0.02;
    for (const c of L.cols) for (const b of c.blocks) { const g = geoOf(b); G.set(b, { ...g, ...(b.type === 'table' ? { w: Math.min(g.w, b.t.ws.reduce((a, x) => a + x, 0)) } : {}) }); }
    const pics = L.cols.flatMap(c => c.blocks).filter(b => b.type === 'image'), box = b => G.get(b);
    const near = (a, b, f) => Math.abs(a - b) <= Math.max(a, b) * f;
    const sizes = [];
    for (const b of pics) { const g = box(b), grp = sizes.find(gr => gr.every(o => near(box(o).w, g.w, 0.1) && near(box(o).h, g.h, 0.1))); grp ? grp.push(b) : sizes.push([b]); }
    for (const grp of sizes) {
      const w = grp.reduce((a, b) => a + box(b).w, 0) / grp.length, h = grp.reduce((a, b) => a + box(b).h, 0) / grp.length;
      for (const b of grp) { const g = box(b); g.x += (g.w - w) / 2; g.y += (g.h - h) / 2; g.w = w; g.h = h; }
    }
    const lineUp = (key, size) => {
      const done = new Set();
      for (const b of pics) {
        if (done.has(b)) continue;
        const mid = o => box(o)[key] + box(o)[size] / 2;
        const line = pics.filter(o => !done.has(o) && Math.abs(mid(o) - mid(b)) < Math.min(box(o)[size], box(b)[size]) * 0.35);
        const v = line.reduce((a, o) => a + box(o)[key], 0) / line.length;
        for (const o of line) { box(o)[key] = v; done.add(o); }
      }
    };
    lineUp('y', 'h'); lineUp('x', 'w');
    const midY = bs => (Math.min(...bs.map(b => box(b).y)) + Math.max(...bs.map(b => box(b).y + box(b).h))) / 2;
    const words = L.cols.filter(c => c.blocks.some(b => b.type !== 'image'));
    if (words.length) {
      const target = midY(words.flatMap(c => c.blocks));
      for (const c of L.cols.filter(c => c.blocks.every(b => b.type === 'image'))) {
        const d = target - midY(c.blocks);
        if (Math.abs(d) <= 5143500 * 0.12) for (const b of c.blocks) box(b).y += d;
      }
    }
    for (const t of words) {
      const i = L.cols.indexOf(t), x1 = Math.min(...t.blocks.map(b => box(b).x)), x2 = Math.max(...t.blocks.map(b => box(b).x + box(b).w));
      const right = L.cols.slice(i + 1).flatMap(c => c.blocks), left = L.cols.slice(0, i).flatMap(c => c.blocks);
      const r = right.length ? x2 + gap - Math.min(...right.map(b => box(b).x)) : 0, l = left.length ? Math.max(...left.map(b => box(b).x + box(b).w)) + gap - x1 : 0;
      if (r > 0) for (const b of right) box(b).x += r;
      if (l > 0) for (const b of left) box(b).x -= l;
    }
    return G;
  }
  // nagwagrade: the Session tool's own rule (grades 1-3 → low, else high); it sets the text style, and a TeX override keeps what is written here
  const gradeStyle = g => { const n = parseInt(String(g ?? '').replace(/\D+/g, ''), 10); return n > 0 && n <= 3 ? 'low' : 'high'; };
  function slideDoc(meta, heading, body, grade = gradeStyle(meta.grade)) {
    return `\\documentclass[Session_Slide, nagwalang = ${meta.language || 'en'}, numerals = european, directions = ltr, nagwagrade = ${grade}]{nagwa}\n\n\\begin{document}\n    \\metasessionID{${meta.id}}\n    \\sessioncountry{${meta.country || 'eg'}}\n    \\subject{${texEsc(meta.subject || '')}}\n    \\languageofinstruction{${meta.language || 'en'}}\n    \\grade{${meta.grade || ''}}\n    \\term{${meta.term ?? ''}}\n    \\sessiontitle{${texEsc(meta.title || '')}}\n    \\slidestandalone{${texEsc(heading)}}{\n\n${body}\n\n    }\n\\end{document}`;
  }
  // ---- deck → slide items. Each item carries what the code writer needs (card colours, text margins, one-line labels)
  // in its own HTML, so the editing window (v1.19) can write the same code again after a change.
  const n3 = v => (Math.round(v * 1000) / 1000).toString();
  function buildAbsolute(item, sectionTitle, meta, imgs) {
    const frames = cardFrames(item), blocks = (item.blocks || []).filter(b => b.type !== 'image' || imgs.get(b));
    // v1.32 pictures beside a table or text box (no cards, no word cards, no pictures on both sides): tidied first
    const singleCard = frames.length === 1 && blocks.filter(b => b.type === 'image').length === 1;
    const L = !singleCard && frames.length < 2 && gridCols(item) < 2 && !sidePics(item) ? picColumns(item) : null, T = L ? tidyBeside(L) : new Map();
    const box = b => T.get(b) || geoOf(b);
    const all = [...frames, ...blocks.map(box)];
    const minX = Math.min(...all.map(g => g.x)), minY = Math.min(...all.map(g => g.y));
    const bw = Math.max(...all.map(g => g.x + g.w)) - minX, bh = Math.max(...all.map(g => g.y + g.h)) - minY;
    const u = 100 / ABS_EMU_W, s = Math.min(singleCard ? Infinity : 1.6, (singleCard ? 48 : 96) / (bw * u), ABS_H / (bh * u) * 0.96);
    const offX = (100 - bw * u * s) / 2, offY = singleCard ? (ABS_H - bh * u * s) / 2 : Math.min(1.5, (ABS_H - bh * u * s) / 2);
    // one transform for every item: the widgets keep the positions, the code is written from the widgets
    const pos = g => ({ x: +n3((g.x - minX) * u * s + offX), y: +n3(((g.y - minY) * u * s + offY) / ABS_H * 100), width: Math.max(0.5, +n3(g.w * u * s)), height: Math.max(0.5, +n3(g.h * u * s / ABS_H * 100)) });
    const widgets = []; let z = 1;
    const W = (type, content, g) => widgets.push({ id: uuid(), type, position: pos(g), angle: 0, zIndex: z++, locked: false, visible: true, style: {}, content });
    for (const f of frames) W('text', { kind: 'text', html: frameHtml({ fill: f.fill, line: f.line, lineW: f.line ? f.lineW / 12700 : 0, arc: f.radius * u * s, round: f.round }) }, f);
    for (const bl of blocks) {
      if (bl.type === 'image') {
        const im = imgs.get(bl);
        const base = { widthUnit: '%', alignment: 'center', wrap: 'none', caption: '', angle: 0, placement: 'h', lockAspect: true, widthValue: 100 };
        if (im.kind === 'asset') W('image', { kind: 'image', src: im.src, alt: im.metadata.altText || '', metadata: { ...base, altText: im.metadata.altText || '', ...im.metadata } }, box(bl));
        else W('image', { kind: 'image', src: '', alt: im.alt || '', metadata: { ...base, altText: im.alt || '', userAltText: im.alt || '', sourceType: 'image_placeholder', sourceId: im.id, placeholderId: im.id, sourceLink: im.link, graphicNote: im.note, placeholderStatus: 'pending', assetResolved: false } }, box(bl));
      } else if (bl.type === 'text') {
        const g = box(bl), i = bl.ins || { l: 91440, t: 45720, r: 91440, b: 45720 };
        // the box's inner margins, in slide units; capped so the text keeps at least half the box
        const ins = [Math.min(i.l, g.w / 4), Math.min(i.t, g.h / 4), Math.min(i.r, g.w / 4), Math.min(i.b, g.h / 4)].map(v => n3(v * u * s)).join(',');
        // a line that fits on one line in the deck stays on one line (the tool's one text size is larger than a 13 pt label)
        const oneLine = p => !p.bullet && !/\n/.test(p.text) && p.text.length * (p.sz || 14) * 0.55 * 12700 <= g.w - i.l - i.r;
        const html = bl.ps.map((p, k) => (k && p.gap ? '<p>&nbsp;</p>'.repeat(p.gap) : '') + `<p${p.align !== 'left' ? ` style="text-align: ${p.align}"` : ''}${oneLine(p) ? ' data-d2m-nowrap="1"' : ''}${k === 0 ? ` data-d2m-anchor="${bl.anchor === 'ctr' ? 'c' : bl.anchor === 'b' ? 'b' : 't'}" data-d2m-ins="${ins}"` : ''}>${p.bullet ? '• ' : ''}${p.html}</p>`).join('');
        W('text', { kind: 'text', html }, g);
      } else if (bl.type === 'table') W('table', { kind: 'table', html: tableParts(bl.t).html }, box(bl));
    }
    const heading = item.recap ? 'Recap' : sectionTitle, doc = slideDoc(meta, heading, absoluteTex(widgets));
    // the override keeps the drawn cards when someone recompiles in the editor; a slide still waiting for the graphics
    // team keeps none, so the editor writes the TeX again from the widgets once its picture arrives
    const pending = widgets.some(w => w.type === 'image' && !w.content.src);
    const widgetCanvas = { version: 1, canvasAspect: '16:9', widgets, exportMode: 'absolute', layoutKind: 'free', ...(pending ? {} : { manualTexOverride: doc }) };
    return { widgetCanvas, tex: doc, slideTitle: heading, slideType: 'instructional', sectionId: item.recap ? null : item.sec.sectionId, inRecapZone: !!item.recap };
  }
  // A card's look, kept in its HTML (the Session tool stores the HTML as it is; checked 2026-12-04 on S07).
  function frameHtml(f) {
    const fill = f.fill || 'FFFFFF', line = f.line || '', lw = +f.lineW || 0, arc = +f.arc || 0;
    return `<div class="rte-textbox" data-frame="tcolorbox" data-d2m-frame="1" data-d2m-fill="${fill}" data-d2m-line="${line}" data-d2m-linew="${n3(lw)}" data-d2m-arc="${n3(arc)}" data-d2m-round="${f.round === false ? 0 : 1}" style="border: ${line ? `${Math.max(1, Math.round(lw * 1.33))}px solid #${line}` : '0'}; border-radius: ${f.round === false ? 0 : 12}px; background: #${fill}; padding: 10px 12px; margin: 0;"><p><br></p></div>`;
  }

  /* ---------- 3d. slides in the Session tool's own layouts (v1.33) ---------- */
  // Mohamed (2026-12-07): the Session tool's editor keeps pictures in a row or a column the same size and lined up, and a
  // free slide with a TeX override can't be edited there (the tool compiles the override, not the blocks). So a slide whose
  // deck layout the tool's own layouts can tell is built in them, with no override; its code is the tool's own writer's:
  //  - “Listen and repeat” (pictures left and right of a word list): 3 columns, one word a row between its pictures;
  //  - word cards in rows (a word above each picture, a sentence below): one section of 2–4 columns for each row of cards;
  //  - pictures over a table's cells: each picture inside its cell, as wide as the deck has it in that cell.
  // Card slides (drawn boxes) and pictures stacked beside a table stay free: the tool's columns pair the blocks row by row
  // across the columns, so a picture beside a tall table would drop below it. Layout-tagged slides (v1.32) are not changed.
  const byY = (a, b) => geoOf(a).y - geoOf(b).y;
  const sParas = ps => ps.filter(p => p.text.trim()).map((p, i) => (i && p.gap ? '<p>&nbsp;</p>'.repeat(p.gap) : '') + `<p${p.align && p.align !== 'left' ? ` style="text-align: ${p.align}"` : ''}>${p.bullet ? '• ' : ''}${p.html}</p>`).join('');
  const sFiller = () => ({ kind: 'text', html: '<p>&nbsp;</p>' }); // an empty row keeps the rows lined up (the tool's “gap” has no code yet)
  // picture width in % of its column for a deck width (EMU) and a column (% of the text width), the same for every picture of the slide
  const sWidth = (w, colPct) => Math.max(20, Math.min(100, Math.round(w / ABS_EMU_W * 100 / colPct * 100 / 5) * 5));
  function sImage(im, wv) {
    const base = { widthUnit: '%', alignment: 'center', wrap: 'none', caption: '', angle: 0, placement: 'h', lockAspect: true, widthValue: wv };
    if (im.kind === 'asset') return { kind: 'image', src: im.src, alt: im.metadata.altText || '', metadata: { ...im.metadata, ...base, altText: im.metadata.altText || '' } };
    return { kind: 'image', src: '', alt: im.alt || '', metadata: { ...base, altText: im.alt || '', userAltText: im.alt || '', sourceType: 'image_placeholder', sourceId: im.id, placeholderId: im.id, sourceLink: im.link, graphicNote: im.note, placeholderStatus: 'pending', assetResolved: false } };
  }
  // the deck's layout in the tool's terms: { kind, … } or null
  function listenPlan(item) {
    const bl = item.blocks || [], pics = bl.filter(b => b.type === 'image');
    let best = null;
    for (const t of bl.filter(b => b.type === 'text')) {
      const g = t.geo, L = pics.filter(b => b.pic.x + b.pic.w <= g.x + g.w * 0.05), R = pics.filter(b => b.pic.x >= g.x + g.w * 0.95);
      // the word list: most pictures beside it, then the tallest (a title between the top pictures has them beside it too)
      const n = L.length + R.length;
      if (L.length && R.length && n >= 3 && (!best || n > best.n || (n === best.n && g.h > best.t.geo.h))) best = { t, L, R, n };
    }
    if (!best || pics.some(b => !best.L.includes(b) && !best.R.includes(b))) return null;
    // the title above the word list runs across the three columns, anything under it below them
    const core = [best.t, ...best.L, ...best.R], top = best.t.geo.y, bottom = best.t.geo.y + best.t.geo.h;
    const above = [], below = [];
    for (const b of bl.filter(b => !core.includes(b))) { const g = geoOf(b); if (g.y + g.h <= top + g.h * 0.25) above.push(b); else if (g.y >= bottom - g.h * 0.25) below.push(b); else return null; }
    return { kind: 'listen', t: best.t, L: best.L.sort(byY), R: best.R.sort(byY), above: above.sort(byY), below: below.sort(byY) };
  }
  // v1.34 one picture with text beside it, on either side (Mohamed: “a text and a picture beside it without tags”): two columns
  // of the tool's multi-columns layout, as wide as the deck has them; a box above or below both runs across. A box that is
  // neither beside the picture nor clear above or below it (overlapping it) → null: built as before.
  function besidePlan(item) {
    const bl = item.blocks || [], pics = bl.filter(b => b.type === 'image');
    if (pics.length !== 1 || bl.length < 2) return null;
    const p = pics[0], P = geoOf(p), side = [], above = [], below = [];
    for (const b of bl.filter(b => b !== p)) {
      const g = geoOf(b), L = g.x + g.w <= P.x + P.w * 0.05, R = g.x >= P.x + P.w * 0.95;
      const vOver = Math.min(g.y + g.h, P.y + P.h) - Math.max(g.y, P.y);
      if ((L || R) && vOver > Math.min(g.h, P.h) * 0.3) side.push({ b, left: L });
      else if (g.y + g.h <= P.y + g.h * 0.25) above.push(b);
      else if (g.y >= P.y + P.h - g.h * 0.25) below.push(b);
      else return null;
    }
    if (!side.length || side.some(x => x.left !== side[0].left)) return null;
    return { kind: 'beside', p, textLeft: side[0].left, side: side.map(x => x.b).sort(byY), above: above.sort(byY), below: below.sort(byY) };
  }
  function cardsPlan(item) {
    const bl = item.blocks || [], pics = bl.filter(b => b.type === 'image'), mid = g => g.y + g.h / 2;
    if (pics.length < 2 || bl.some(b => b.type === 'table')) return null;
    const rows = [];
    for (const p of pics.slice().sort(byY)) { const r = rows.find(r => r.some(q => Math.abs(mid(q.pic) - mid(p.pic)) < Math.max(p.pic.h, q.pic.h) * 0.35)); r ? r.push(p) : rows.push([p]); }
    for (const r of rows) { r.sort((a, b) => a.pic.x - b.pic.x); if (r.length < 2 || r.length > 4 || r.some((b, i) => i && b.pic.x < r[i - 1].pic.x + r[i - 1].pic.w * 0.9)) return null; }
    const cols = new Map(pics.map(p => [p, { above: [], below: [] }])), free = [];
    for (const t of bl.filter(b => b.type === 'text')) {
      const g = t.geo, cx = g.x + g.w / 2; let at = null, d0 = Infinity;
      for (const p of pics) {
        const q = p.pic; if (cx < q.x - q.w * 0.25 || cx > q.x + q.w * 1.25 || g.w > q.w * 3) continue;
        const up = g.y + g.h <= q.y + q.h * 0.2, d = up ? q.y - (g.y + g.h) : g.y >= q.y + q.h * 0.8 ? g.y - (q.y + q.h) : Infinity;
        if (d < q.h * 0.75 && d < d0) { d0 = d; at = { p, up }; }
      }
      if (at) cols.get(at.p)[at.up ? 'above' : 'below'].push(t); else free.push(t);
    }
    if (!rows.every(r => r.every(p => cols.get(p).above.length + cols.get(p).below.length))) return null; // word cards have their words
    return { kind: 'cards', rows, cols, free };
  }
  function cellsPlan(item) {
    const bl = item.blocks || [], tabs = bl.filter(b => b.type === 'table' && b.geo && b.t.hs && b.t.hs.length === b.t.rows.length && b.t.hs.every(h => h > 0));
    if (!tabs.length) return null;
    const into = new Map();
    for (const p of bl.filter(b => b.type === 'image' && b.pic && b.pic.w > 0)) {
      const cx = p.pic.x + p.pic.w / 2, cy = p.pic.y + p.pic.h / 2;
      for (const tb of tabs) {
        const g = tb.geo, W = tb.t.ws.reduce((a, c) => a + c, 0), H = tb.t.hs.reduce((a, c) => a + c, 0);
        if (cx < g.x || cx > g.x + W || cy < g.y || cy > g.y + Math.max(H, g.h)) continue;
        let x = g.x, c = 0; while (c < tb.t.ws.length - 1 && cx > x + tb.t.ws[c]) x += tb.t.ws[c++];
        let y = g.y, r = 0; while (r < tb.t.hs.length - 1 && cy > y + tb.t.hs[r]) y += tb.t.hs[r++];
        into.set(p, { tb, r, c, cw: tb.t.ws[c] }); break;
      }
    }
    if (!into.size) return null;
    const keys = [...into.values()].map(v => `${tabs.indexOf(v.tb)}:${v.r}:${v.c}`);
    return new Set(keys).size === keys.length ? { kind: 'cells', into } : null; // one picture a cell
  }
  function structTex(canvas, meta, heading) {
    const S = SATX(), r = S.slideTex(canvas, heading, 'instructional', { ...meta, newMetasessionId: String(meta.id || '') }, S.lang(meta.language || 'en'));
    const b = /\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n([\s\S]*)\n\n {4}\}\n\\end\{document\}/.exec(r.tex || '');
    if (!b) throw new Error('unexpected code from the writer');
    return { tex: slideDoc(meta, heading, b[1]), assets: r.assets || [] };
  }
  function buildStructured(item, sectionTitle, meta, imgs) {
    const bl = item.blocks || [];
    if (!bl.length || cardFrames(item).length >= 2 || !bl.every(b => geoOf(b) && geoOf(b).w > 0 && geoOf(b).h > 0)) return null;
    const plan = (sidePics(item) && listenPlan(item)) || (gridCols(item) >= 2 && cardsPlan(item)) || cellsPlan(item) || besidePlan(item);
    if (!plan) return null;
    const widgets = []; let z = 1;
    const W = (type, content, layout) => { widgets.push({ id: uuid(), type, position: { x: 0, y: 0, width: 0, height: 0 }, angle: 0, zIndex: z++, locked: false, visible: true, style: {}, content, ...(layout ? { layout } : {}) }); };
    // the first text, one line on top of the slide, is the subtitle, bold, as the usual build writes it (the heading bar shows the section)
    const top = bl.slice().sort(byY)[0], isSub = b => b === top && b.type === 'text' && b.ps.length === 1 && !b.ps[0].bullet && !item.recap && bl.length > 1;
    const pre = new RegExp('^' + String(sectionTitle || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*', 'i');
    const T = (b, layout) => {
      const inCol = layout && (layout.columnId != null || layout.column != null);
      const html = isSub(b) && !inCol ? `<p><strong>${esc(b.ps[0].text.replace(pre, ''))}</strong></p>` : sParas(b.ps);
      if (html) W('text', { kind: 'text', html }, layout);
    };
    const avgW = ps => ps.reduce((a, b) => a + b.pic.w, 0) / ps.length;
    const canvas = { version: 1, canvasAspect: '16:9', exportMode: 'flow', widgets };
    if (plan.kind === 'listen') {
      const span = bs => Math.max(...bs.map(b => b.pic.x + b.pic.w)) - Math.min(...bs.map(b => b.pic.x));
      const raw = [span(plan.L), plan.t.geo.w, span(plan.R)], sum = raw.reduce((a, c) => a + c, 0);
      const pct = raw.map(v => Math.max(15, Math.round(v / sum * 92))); pct[1] = 92 - pct[0] - pct[2];
      if (pct[1] < 15) return null;
      const pw = avgW([...plan.L, ...plan.R]);
      for (const b of plan.above) b.type === 'text' ? T(b) : W('table', { kind: 'table', html: tableParts(b.t).html });
      for (const b of plan.L) { const im = imgs.get(b); if (im) W('image', sImage(im, sWidth(pw, pct[0])), { columnId: 'left' }); }
      for (const p of plan.t.ps.filter(p => p.text.trim())) W('text', { kind: 'text', html: sParas([p]) }, { columnId: 'words' });
      for (const b of plan.R) { const im = imgs.get(b); if (im) W('image', sImage(im, sWidth(pw, pct[2])), { columnId: 'right' }); }
      for (const b of plan.below) b.type === 'text' ? T(b) : W('table', { kind: 'table', html: tableParts(b.t).html });
      Object.assign(canvas, { layoutKind: 'multi-columns', layoutColumns: [{ id: 'left', widthPct: pct[0] }, { id: 'words', widthPct: pct[1] }, { id: 'right', widthPct: pct[2] }], columnVerticalAlign: 'center' });
    } else if (plan.kind === 'beside') {
      const tw = Math.max(...plan.side.map(b => geoOf(b).x + geoOf(b).w)) - Math.min(...plan.side.map(b => geoOf(b).x)), pw = geoOf(plan.p).w;
      const tPct = Math.max(25, Math.min(67, Math.round(tw / (tw + pw) * 92))), pPct = 92 - tPct;
      const tc = plan.textLeft ? 'left' : 'right', pc = plan.textLeft ? 'right' : 'left', im = imgs.get(plan.p);
      const put = (b, layout) => b.type === 'text' ? T(b, layout) : b.type === 'table' ? W('table', { kind: 'table', html: tableParts(b.t).html }, layout) : null;
      for (const b of plan.above) put(b);
      // widgets in the order they stand on the slide, left to right (the order the Session tool numbers the picture files in)
      if (!plan.textLeft && im) W('image', sImage(im, sWidth(pw, pPct)), { columnId: pc });
      for (const b of plan.side) put(b, { columnId: tc });
      if (plan.textLeft && im) W('image', sImage(im, sWidth(pw, pPct)), { columnId: pc });
      for (const b of plan.below) put(b);
      const cols = [{ id: 'left', widthPct: plan.textLeft ? tPct : pPct }, { id: 'right', widthPct: plan.textLeft ? pPct : tPct }];
      Object.assign(canvas, { layoutKind: 'multi-columns', layoutColumns: cols, columnVerticalAlign: 'center' });
    } else if (plan.kind === 'cards') {
      const sections = [], parts = [...plan.rows.map(r => ({ row: r, y: Math.min(...r.map(p => p.pic.y), ...r.flatMap(p => plan.cols.get(p).above.map(t => t.geo.y))) })), ...plan.free.map(t => ({ t, y: t.geo.y }))].sort((a, b) => a.y - b.y);
      const pw = avgW(plan.rows.flat());
      for (const part of parts) {
        if (part.t) {
          const last = sections[sections.length - 1];
          const sec = last && last.kind === 'one-column' ? last : (sections.push({ id: `s${sections.length + 1}`, kind: 'one-column' }), sections[sections.length - 1]);
          T(part.t, { sectionId: sec.id });
          continue;
        }
        const n = part.row.length, sec = { id: `s${sections.length + 1}`, kind: ['', '', 'two-columns', 'three-columns', 'four-columns'][n] }; sections.push(sec);
        const colPct = n === 2 ? 48 : (100 - 4 * (n - 1)) / n, up = Math.max(...part.row.map(p => plan.cols.get(p).above.length)), down = Math.max(...part.row.map(p => plan.cols.get(p).below.length));
        part.row.forEach((p, k) => {
          const L = n === 2 ? { sectionId: sec.id, column: k ? 'right' : 'left' } : { sectionId: sec.id, columnId: String(k) }, c = plan.cols.get(p), im = imgs.get(p);
          const above = c.above.sort(byY), below = c.below.sort(byY);
          for (let i = above.length; i < up; i++) W('text', sFiller(), L);
          for (const t of above) T(t, L);
          if (im) W('image', sImage(im, sWidth(pw, colPct)), L); else W('text', sFiller(), L);
          for (const t of below) T(t, L);
          for (let i = below.length; i < down; i++) W('text', sFiller(), L);
        });
      }
      Object.assign(canvas, { layoutKind: 'custom', layoutSections: sections });
    } else {
      // pictures inside table cells: every picture of a table needs its file (a picture still with Graphic can't sit in a cell)
      if ([...plan.into.keys()].some(p => !imgs.get(p) || imgs.get(p).kind !== 'asset')) return null;
      for (const b of bl.filter(b => !plan.into.has(b)).sort(byY)) {
        if (b.type === 'text') T(b);
        else if (b.type === 'image') { const im = imgs.get(b); if (im) W('image', sImage(im, 60)); }
        else {
          const mine = [...plan.into].filter(([, v]) => v.tb === b);
          const wv = mine.length ? Math.max(30, Math.min(100, Math.round(mine.reduce((a, [p, v]) => a + p.pic.w / v.cw, 0) / mine.length * 100 / 5) * 5)) : 0;
          W('table', { kind: 'table', html: tableParts(b.t, (r, c) => {
            const hit = mine.find(([, v]) => v.r === r && v.c === c); if (!hit) return '';
            const im = imgs.get(hit[0]), alt = esc(im.metadata.altText || '');
            return `<p style="text-align: center"><img class="uploaded-image" src="${esc(im.src)}" alt="${alt}" style="width: ${wv}%" data-img-width="${wv}" data-img-width-unit="%" data-img-align="center" data-img-alt="${alt}"></p>`;
          }).html });
        }
      }
      canvas.layoutKind = 'column';
    }
    // v1.33.1: the Session tool's own canvas store places the widgets (positions and sizes), as its editor does for these
    // layouts: the server refuses a widget of no width (live 2026-12-08, slide 847194238531: “Widget width must be greater
    // than 0”), and its editor shows the blocks where the store puts them. A widget it drops or can't size: built as before.
    const st = SATX().newCanvas(); st.hydrateFromJson(JSON.stringify(canvas));
    const placed = JSON.parse(st.serializeCanvas());
    if (!placed.widgets || placed.widgets.length !== widgets.length || placed.widgets.some(w => !(w.position && w.position.width > 0 && w.position.height > 0))) return null;
    const widgetCanvas = { ...canvas, ...placed };
    const heading = item.recap ? 'Recap' : sectionTitle, { tex, assets } = structTex(widgetCanvas, meta, heading);
    return { widgetCanvas, tex, assets, structured: plan.kind, slideTitle: heading, slideType: 'instructional', sectionId: item.recap ? null : item.sec.sectionId, inRecapZone: !!item.recap };
  }
  // ---- slide items → code: the one writer for card slides, used by the build and by the editing window.
  // Every widget becomes one \put at its position (the tool's own absolute layout: x and width in % of the slide
  // width, y and height in % of its height), in widget order (the order the server numbers the picture files in).
  function absoluteTex(widgets) {
    const doc = html => new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
    const colors = new Map(), color = hex => { hex = String(hex).replace('#', '').toUpperCase(); if (!colors.has(hex)) colors.set(hex, `dtm${colors.size + 1}`); return colors.get(hex); };
    const n4 = v => (v / 100).toFixed(4);
    const puts = [];
    // drawn in layer order (a later \put is on top); the widget list itself keeps its order (picture file numbers)
    const layered = widgets.map((w, k) => [w, k]).sort((a, b) => ((a[0].zIndex || 0) - (b[0].zIndex || 0)) || a[1] - b[1]).map(x => x[0]);
    for (const w of layered.filter(w => w.visible !== false)) {
      const p = w.position, b = { x: p.x, top: p.y / 100 * ABS_H, w: p.width, h: p.height / 100 * ABS_H };
      const put = (bb, body) => puts.push(`\\put(${n3(bb.x)},${n3(ABS_H - bb.top)}){\\makebox(0,0)[lt]{\\parbox{${n4(bb.w)}\\linewidth}{${body}}}}`);
      if (w.type === 'image') {
        const src = (w.content && w.content.src) || '';
        if (src) put(b, `\\centering\\includegraphics[width=\\linewidth,height=${n3(b.h)}\\unitlength,keepaspectratio]{${src.split('/').pop()}}`);
        // v1.32 a picture still with Graphic: a frame the size of the picture it stands for, the logo in its middle (it was half as wide)
        else put(b, `{\\setlength{\\fboxsep}{0pt}\\fbox{\\parbox[c][${n3(b.h)}\\unitlength][c]{\\dimexpr\\linewidth-2\\fboxrule\\relax}{\\centering\\includegraphics[width=0.4\\linewidth,height=${n3(b.h * 0.5)}\\unitlength,keepaspectratio]{nagwalogo.png}}}}`);
        continue;
      }
      const body = doc(w.content && w.content.html);
      if (w.type === 'table') { const t = tableFromHtml(body); if (t) put(b, t); continue; }
      const fr = body.querySelector('[data-frame="tcolorbox"]');
      if (fr && !fr.textContent.trim()) { // a card
        const d = k => fr.getAttribute('data-d2m-' + k);
        const line = d('line') === null ? '595959' : d('line'), lw = d('linew') === null ? 0.75 : +d('linew'), arc = d('arc') === null ? 3 : +d('arc');
        const opts = [`colback=${color(d('fill') || 'FFFFFF')}`, line ? `colframe=${color(line)}` : 'colframe=white', `boxrule=${line ? lw.toFixed(2) : 0}pt`,
          `arc=${n3(arc)}\\unitlength`, d('round') === '0' ? 'sharp corners' : '', 'boxsep=0pt,left=0pt,right=0pt,top=0pt,bottom=0pt', `height=${n3(b.h)}\\unitlength`].filter(Boolean).join(',');
        put(b, `\\begin{tcolorbox}[${opts}]\\mbox{}\\end{tcolorbox}`);
        continue;
      }
      // text: the paragraphs inside the box's margins, the box's vertical anchor, one text size
      const ps = [...body.querySelectorAll('p, li')].filter(x => x.tagName !== 'P' || !x.closest('li'));
      if (!ps.length || !ps.some(x => x.textContent.trim())) continue;
      const first = ps[0], ins = (first.getAttribute('data-d2m-ins') || '0.6,0.3,0.6,0.3').split(',').map(Number);
      const tb = { x: b.x + ins[0], top: b.top + ins[1], w: Math.max(b.w - ins[0] - ins[2], b.w / 2), h: Math.max(b.h - ins[1] - ins[3], b.h / 2) };
      const v = { c: 'c', b: 'b' }[first.getAttribute('data-d2m-anchor')] || 't';
      const al = { center: '\\centering', right: '\\raggedleft', left: '\\raggedright' };
      const lines = ps.map(x => {
        const a = (x.style && x.style.textAlign) || 'left', t = inlineTex(x).trim(), li = x.tagName === 'LI';
        if (!t && !li) return '{\\strut\\par}';  // v1.34.5 an empty line kept from the deck
        if (!li && x.getAttribute('data-d2m-nowrap') === '1') return `{\\noindent\\makebox[\\linewidth][${{ center: 'c', right: 'r' }[a] || 'l'}]{${t}}\\par}`;
        return `{${al[a] ? al[a] + ' ' : ''}${li ? '\\textbullet~' : ''}${t}\\par}`;
      });
      put(tb, `\\parbox[c][${n3(tb.h)}\\unitlength][${v}]{\\linewidth}{${lines.join('\n')}}`);
    }
    const defs = [...colors].map(([hex, name]) => `\\definecolor{${name}}{HTML}{${hex}}`);
    return [...defs, '\\setlength{\\unitlength}{0.01\\linewidth}', '\\noindent', `\\begin{picture}(100,${ABS_H})`, ...puts, '\\end{picture}'].join('\n');
  }
  // HTML text → TeX: bold, italic, underline, colour, line breaks; everything else is plain text (escaped). Commands
  // always get braces, so nothing runs into the text after them. As the Session tool writes them: bold, then italic,
  // then underline, then the colour outside — \textcolor{Name} for its palette colours, else \textcolor[HTML]{…}.
  const TEX_PALETTE = { E14B3B: 'Red', '55A4E0': 'Blue', '109E24': 'Green', F3A203: 'Orange', '7C24E7': 'Purple', E132A2: 'Pink', '8A5D3B': 'Brown', '4C4C4E': 'Grey', FF0000: 'Red', '00FF00': 'Green', '0000FF': 'Blue' };
  const cssHex = v => {
    v = String(v || '').trim().toLowerCase(); if (!v || v === 'inherit' || v === 'transparent') return null;
    if (v[0] === '#') { const h = v.slice(1); return h.length === 3 ? h.split('').map(c => c + c).join('').toUpperCase() : h.length === 6 ? h.toUpperCase() : null; }
    const m = /rgba?\(([^)]+)\)/.exec(v); return m ? m[1].split(',').slice(0, 3).map(x => Math.max(0, Math.min(255, parseInt(x, 10) || 0)).toString(16).padStart(2, '0')).join('').toUpperCase() : null;
  };
  function inlineTex(node) {
    let out = '';
    for (const c of node.childNodes) {
      if (c.nodeType === 3) { out += texEsc(c.nodeValue.replace(/\u00a0/g, ' ')).replace(/•\s*/g, '\\textbullet{}~'); continue; }
      if (c.nodeType !== 1) continue;
      const t = c.tagName, st = c.style || {};
      let r = inlineTex(c);
      if (t === 'BR') { out += '\\newline{}'; continue; }
      if (!r.trim()) { out += r; continue; }
      if (t === 'STRONG' || t === 'B' || /bold|[6-9]00/.test(st.fontWeight || '')) r = `\\textbf{${r}}`;
      if (t === 'EM' || t === 'I' || /italic|oblique/.test(st.fontStyle || '')) r = `\\textit{${r}}`;
      if (t === 'U' || /underline/.test(`${st.textDecoration || ''} ${st.textDecorationLine || ''}`)) r = `\\underline{${r}}`;
      const hex = cssHex(st.color || (t === 'FONT' ? c.getAttribute('color') : ''));
      if (hex && hex !== '000000') r = TEX_PALETTE[hex] ? `\\textcolor{${TEX_PALETTE[hex]}}{${r}}` : `\\textcolor[HTML]{${hex}}{${r}}`;
      out += r;
    }
    return out;
  }
  // a table widget's HTML → tabular (column widths from its colgroup; the first row bold as the build writes it)
  function tableFromHtml(body) {
    const rows = [...body.querySelectorAll('tr')].map(tr => [...tr.children].map(td => inlineTex(td).trim()));
    if (!rows.length) return null;
    const n = Math.max(...rows.map(r => r.length));
    let ws = [...body.querySelectorAll('col')].map(c => parseFloat(c.style.width) || 0);
    if (ws.length !== n || ws.some(x => !(x > 0))) ws = Array(n).fill(100 / n);
    const tot = ws.reduce((a, c) => a + c, 0); ws = ws.map(w => Math.round(w / tot * 10000)); ws[n - 1] = 10000 - ws.slice(0, -1).reduce((a, c) => a + c, 0);
    const base = `(\\linewidth-(${2 * n}\\tabcolsep+${n + 1}\\arrayrulewidth))`;
    const spec = ws.map(w => `>{\\raggedright\\arraybackslash}m{\\dimexpr${base}*${w}/10000\\relax}`);
    const rowsT = rows.map(r => [...r, ...Array(n - r.length).fill('')].map(c => c || '\\strut').join(' & ') + ' \\\\\n\\hline').join('\n');
    return `{\\renewcommand{\\arraystretch}{1.2}\n\\begin{tabular}{|${spec.join('|')}|}\n\\hline\n${rowsT}\n\\end{tabular}}`;
  }
  function tableParts(t, add = () => '') { // add(row, col): extra HTML for a cell (v1.33: a picture inside it)
    const tot = t.ws.reduce((a, c) => a + c, 0); const ws = t.ws.map(w => Math.round(w / tot * 10000)); ws[ws.length - 1] = 10000 - ws.slice(0, -1).reduce((a, c) => a + c, 0);
    const cg = ws.map(w => `<col style="width: ${(w / 100).toFixed(4)}%">`).join('');
    const cell = ps => ps.map(p => p.html).join('<br>') || '<br>';
    const inCell = (c, i, j) => {
      const ex = add(i, j), h = i === 0 ? `<strong>${cell(c)}</strong>` : cell(c);
      return ex ? (c.length ? `<p>${h}</p>` : '') + ex : h;
    };
    const rowsH = t.rows.map((r, i) => '<tr>' + r.map((c, j) => `<td style="vertical-align: middle" data-cell-id="tc_${uuid()}">${inCell(c, i, j)}</td>`).join('') + '</tr>').join('');
    const n = ws.length, base = `(\\linewidth-(${2 * n}\\tabcolsep+${n + 1}\\arrayrulewidth))`;
    const spec = ws.slice(0, -1).map(w => `>{\\raggedright\\arraybackslash}m{\\dimexpr${base}*${w}/10000\\relax}`);
    spec.push(`>{\\raggedright\\arraybackslash}m{\\dimexpr\\linewidth-(${2 * n}\\tabcolsep+${n + 1}\\arrayrulewidth)${ws.slice(0, -1).map(w => `-\\dimexpr${base}*${w}/10000\\relax`).join('')}\\relax}`);
    const rowsT = t.rows.map((r, i) => r.map(c => { const v = c.map(p => p.tex).join(' \\newline ') || '\\strut'; return i === 0 && c.length ? `\\textbf{${v}}` : v; }).join(' & ') + ' \\\\\n\\hline').join('\n');
    return { html: `<table data-source-col-order="tex"><colgroup>${cg}</colgroup><tbody>${rowsH}</tbody></table>`, tex: `\\vspace*{10pt}\n\n\\par\\vskip0pt\n{\\renewcommand{\\arraystretch}{1.2}\n\\begin{tabular}{|${spec.join('|')}|}\n\\hline\n${rowsT}\n\\end{tabular}}` };
  }

  /* ---------- 3c. layout templates (v1.32) ---------- */
  // A slide tagged “layout: <name>” (a line in its slide_id box; names from layouts/LAYOUT-REGISTRY.md in the project) is written
  // from that layout's LaTeX template instead of being guessed from the deck: the template's TeX goes in as the slide's TeX
  // override (absolute mode, picture widgets only, so the Session tool knows the slide's pictures). If the slide doesn't fit its
  // layout (e.g. a second picture on text_left_image_right), or the layout has no template yet, it is built the usual way and the
  // log says why. Pictures that still go to Graphic (placeholders) also use the usual way, so they can be swapped in later.
  const LAYOUT_TEMPLATES = ['text_block', 'text_image_below', 'image_text_below', 'text_image_text', 'text_left_image_right', 'text_left_images_right', 'text_image_bottom_right', 'writing_model_answer',
    'table_2col', 'table_3col', 'table_left_image_right', 'two_col_text', 'three_col_text', 'words_images_row', 'lines_images_right', 'word_image_card',
    'recap', 'phonics_list', 'cards_grid'];  // v1.32.1: recap, phonics_list and cards_grid from templates too (untagged slides keep the deck-copying builders)
  const LAYOUT_OWN = [];  // layouts left to the extension's own builders (none since v1.32.1)
  const LAYOUT_LATER = ['images_left_text_right', 'table_images', 'table_images_below', 'text_images_alternating'];  // named in the registry, no template yet
  const layoutBase = name => String(name || '').trim().toLowerCase().replace(/_subtitle$/, '');
  const layoutKnown = name => { const b = layoutBase(name); return LAYOUT_TEMPLATES.includes(b) || LAYOUT_OWN.includes(b) || LAYOUT_LATER.includes(b); };
  // paragraphs → TeX: plain paragraphs with a small gap, bullets as \item[\bullet], numbered lines as \item[1.], \item[2.] …
  function tplParas(ps) {
    // v1.34.5 an empty line in the deck adds one line of space (\\baselineskip) on top of the 6pt gap; inside a list it ends the
    // list there and a new one starts after the space, its numbering continuing
    const out = []; let list = null, k = 0, cont = null, gap = '';
    const close = () => { if (list) { out.push(list.join('\n') + '\n\\end{itemize}'); list = null; } };
    for (const p of ps) {
      if (p.gap && (out.length || list)) { cont = list ? list.type : null; close(); gap = `\\vspace{${p.gap}\\baselineskip}\n`; }
      if (p.bullet) { if (!list) { list = [gap + '\\begin{itemize}']; list.type = p.bullet; if (cont !== p.bullet) k = 0; gap = ''; } list.push(`  \\item[${p.bullet === 'ol' ? `${k = p.num || k + 1}.` : '\\bullet'}] ${p.tex}`); }  // v1.36.2 a typed number is kept
      else { close(); out.push(gap + p.tex); gap = ''; k = 0; }
      cont = null;
    }
    close();
    return out.join('\\par\\vspace{6pt}\n');
  }
  function tplTable(t, width = '\\textwidth', total = 0.90) {
    const tot = t.ws.reduce((a, c) => a + c, 0) || 1, n = t.ws.length;
    const spec = t.ws.map(w => `>{\\raggedright\\arraybackslash}p{${(Math.round(w / tot * total * 1000) / 1000 - 0.012).toFixed(3)}${width}}`).join('|');
    // the header row bold, as the finished slides and the usual build write it
    const rows = t.rows.map((r, i) => [...r, ...Array(Math.max(0, n - r.length)).fill([])].slice(0, n).map(c => { const v = c.map(p => p.tex).join(' \\newline '); return i === 0 && v && !/^\\textbf\{[^]*\}$/.test(v) ? `\\textbf{${v}}` : v; }).join(' & ') + ' \\\\ \\hline').join('\n');
    return `{\\renewcommand{\\arraystretch}{1.15}\\setlength{\\tabcolsep}{4pt}\n\\begin{center}\n\\begin{tabular}{|${spec}|}\n\\hline\n${rows}\n\\end{tabular}\n\\end{center}}`;
  }
  // v1.33.4 a picture still with Graphic: a framed placeholder the size the picture will have (the deck's shape, capped at the
  // template's height), between markers that keep its id and the template's options; when Graphic's picture arrives,
  // Continue swaps the marked frame for the picture (fillTemplatePictures), so the slide keeps its layout meanwhile
  const tplImg = (im, opts, pic = im.pic) => {
    if (im.kind === 'asset' || im.src) return `\\includegraphics[${opts},keepaspectratio]{${im.filename || String(im.src || '').split('/').pop()}}`;
    const W = (/width=([^,]+)/.exec(opts) || [, '\\linewidth'])[1], H = (/height=([\d.]+)pt/.exec(opts) || [, '150'])[1];
    const R = pic && pic.w ? Math.max(100, Math.min(3000, Math.round(pic.h / pic.w * 1000))) : 750;
    // its own length register (\\dimen0 is LaTeX's scratch \\dimen@, which graphicx overwrites)
    return `%d2m-ph:${im.id}:${opts}\n{\\ifdefined\\dtmph\\else\\newdimen\\dtmph\\fi\\setlength{\\fboxsep}{0pt}\\dtmph=\\dimexpr ${W}*${R}/1000\\relax\\ifdim\\dtmph>${H}pt\\dtmph=${H}pt\\fi` +
      `\\fbox{\\parbox[c][\\dtmph][c]{\\dimexpr ${W}-2\\fboxrule\\relax}{\\centering\\includegraphics[width=0.4\\linewidth,height=0.5\\dtmph,keepaspectratio]{nagwalogo.png}}}}%\n%/d2m-ph\n`;
  };
  // the marked frames of a template slide → the pictures Graphic put in its widgets (by placeholder id); null if none changed
  function fillTemplatePictures(tex, widgets) {
    let n = 0;
    const out = String(tex || '').replace(/%d2m-ph:([^:\n]+):([^\n]*)\n[^\n]*\n%\/d2m-ph\n?/g, (m, id, opts) => {
      const w = (widgets || []).find(x => x.type === 'image' && x.content && x.content.src && ((x.content.metadata || {}).placeholderId === id || (x.content.metadata || {}).sourceId === id || x.d2mPh === id));
      if (!w) return m;
      n++; return `\\includegraphics[${opts},keepaspectratio]{${String(w.content.src).split('/').pop()}}`;
    });
    return n ? { tex: out, filled: n, left: (out.match(/%d2m-ph:/g) || []).length } : null;
  }
  // v1.40.0 … and once none is waiting, pictures side by side are made equally tall, as the build does
  async function evenFilled(tex, widgets) {
    const m = /(\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n)([\s\S]*)(\n\n {4}\}\n\\end\{document\})/.exec(tex); if (!m || !window.D2M_LAYOUT) return tex;
    const shapes = new Map(await Promise.all((widgets || []).filter(w => w.type === 'image' && w.content && w.content.src).map(async w => [String(w.content.src).split('/').pop(), await picShape(w.content.src)])));
    const body = window.D2M_LAYOUT.evenRows(m[2], p => shapes.get(p.file));
    return tex.slice(0, m.index) + m[1] + body + m[3] + tex.slice(m.index + m[0].length);
  }
  const tplLines = (ps, perLine) => ps.reduce((a, p) => a + (p.gap || 0) + Math.max(1, Math.ceil(p.text.length / perLine)), 0);
  const tplCol = (w, body, pos = 't') => `\\begin{minipage}[${pos}]{${w}\\textwidth}\\vspace{0pt}\\begin{center}\n${body}\n\\end{center}\\end{minipage}`;
  // the template body for one slide, or { why } when the slide doesn't fit the layout
  function templateBody(item, name, imgs) {
    const base = layoutBase(name), sub = /_subtitle$/i.test(String(name).trim()) || base === 'writing_model_answer';  // writing_model_answer always opens with its subtitle
    const blocks = (item.blocks || []).slice().sort((a, b) => (geoOf(a) || {}).y - (geoOf(b) || {}).y || (geoOf(a) || {}).x - (geoOf(b) || {}).x);
    let texts = blocks.filter(b => b.type === 'text'), pics = blocks.filter(b => b.type === 'image'), tables = blocks.filter(b => b.type === 'table');
    if (pics.some(b => !imgs.get(b))) return { why: 'a picture could not be placed' };
    const need = (np, nt) => (np !== null && pics.length !== np) ? `${pics.length} picture(s) (the layout has ${np})` : (nt !== null && tables.length !== nt) ? `${tables.length} table(s) (the layout has ${nt})` : '';
    let head = '';
    if (sub) { // _subtitle: the first line of the top text box is the subtitle, bold and centred under the banner
      const t0 = texts[0]; if (!t0) return { why: 'no text for the subtitle' };
      head = `\\begin{center}\n\\textbf{${texEsc(t0.ps[0].text)}}\n\\end{center}\n\\vspace*{6pt}\n`;
      const rest = t0.ps.slice(1); texts = rest.length ? [{ ...t0, ps: rest }, ...texts.slice(1)] : texts.slice(1);
    }
    const allPs = texts.flatMap(b => b.ps), im = b => ({ ...imgs.get(b), pic: b.pic }), g = b => geoOf(b) || { x: 0, y: 0, w: 0, h: 0 };
    const stack = list => list.map(b => b.type === 'text' ? tplParas(b.ps) : b.type === 'table' ? tplTable(b.t) : '').filter(Boolean).join('\\par\\vspace{8pt}\n');
    let body = '', w;
    switch (base) {
      case 'text_block':
        if ((w = need(0, 0))) return { why: w };
        body = `\\raggedright\n${stack(texts)}`; break;
      case 'text_image_below': case 'image_text_below': case 'text_image_text': {
        if ((w = need(1, 0))) return { why: w };
        const H = Math.max(110, Math.min(200, 230 - 14 * tplLines(allPs, 90)));
        const seq = blocks.filter(b => b.type === 'image').concat(texts).sort((a, b) => g(a).y - g(b).y);
        body = seq.map(b => b.type === 'image' ? `\\begin{center}\n${tplImg(im(b), `width=0.72\\textwidth,height=${H}pt`)}\n\\end{center}` : `{\\raggedright ${tplParas(b.ps)}\\par}`).join('\n\\vspace{6pt}\n');
        break; }
      case 'text_left_image_right': {
        if ((w = need(1, 0))) return { why: w };
        const p = pics[0].pic, wide = p.w > p.h * 1.3, [L, R] = wide ? ['0.56', '0.40'] : ['0.64', '0.32'];
        body = `\\noindent\n\\begin{minipage}[t]{${L}\\textwidth}\n  \\vspace{0pt}\\raggedright\n${stack(texts)}\n\\end{minipage}\n\\hfill\n\\begin{minipage}[t]{${R}\\textwidth}\n  \\vspace{0pt}\\centering\n  ${tplImg(im(pics[0]), `width=\\linewidth,height=${wide ? 200 : 220}pt`)}\n\\end{minipage}`; break; }
      case 'text_left_images_right': {  // v1.32.3: text left, 2–4 pictures stacked on the right (the storyboard's split: text 62%, pictures 38%)
        if ((w = need(null, 0))) return { why: w };
        if (pics.length < 2 || pics.length > 4) return { why: `${pics.length} picture(s) (the layout has 2–4; one picture is text_left_image_right)` };
        const H = Math.min(200, Math.floor((250 - 10 * (pics.length - 1)) / pics.length));
        body = `\\noindent\n\\begin{minipage}[t]{0.60\\textwidth}\n  \\vspace{0pt}\\raggedright\n${stack(texts)}\n\\end{minipage}\n\\hfill\n\\begin{minipage}[t]{0.36\\textwidth}\n  \\vspace{0pt}\\centering\n${pics.slice().sort((a, b) => g(a).y - g(b).y).map(p => `  ${tplImg(im(p), `width=\\linewidth,height=${H}pt`)}`).join('\\par\\vspace{10pt}\n')}\n\\end{minipage}`; break; }
      case 'writing_model_answer': {  // v1.32.4: the subtitle, the task, then the model answer in the shaded box of the finished writing slides
        if ((w = need(null, 0))) return { why: w };
        if (pics.length > 1) return { why: `${pics.length} pictures (the layout has at most 1)` };
        const LABEL = /^\s*(?:a\s+|possible\s+)?model\s+answer\s*(?::\s*|$)/i;  // “Model answer:” or a line that is just “Model answer”
        let task, model;
        const lab = texts.flatMap(t => t.ps).findIndex(p => LABEL.test(p.text) && p.text.replace(LABEL, '').length < p.text.length);
        if (lab >= 0) {  // a “Model answer:” line: everything after it is the model answer (the label itself is dropped)
          const all = texts.flatMap(t => t.ps), lp = all[lab], rest = lp.text.replace(LABEL, '').trim();
          task = all.slice(0, lab); model = (rest ? [{ ...lp, tex: texEsc(rest), text: rest }] : []).concat(all.slice(lab + 1));
        } else if (texts.length >= 2) { task = texts.slice(0, -1).flatMap(t => t.ps); model = texts[texts.length - 1].ps; }  // the model answer in its own text box (the last one)
        else return { why: 'could not tell where the model answer starts: put it in its own text box, or start it with a “Model answer:” line' };
        if (!task.length || !model.length) return { why: !task.length ? 'no task above the model answer' : 'no model answer' };
        body = `\\raggedright\n${tplParas(task)}\\par\\vspace{10pt}\n\\noindent\\fcolorbox{Blue}{Grey!10}{%\n\\begin{minipage}{\\dimexpr\\linewidth-2\\fboxsep-2\\fboxrule\\relax}\n\\raggedright\\vspace{6pt}\n${tplParas(model)}\n\\vspace{6pt}\n\\end{minipage}%\n}` + (pics.length ? `\\par\\vspace{8pt}\n\\begin{center}\n${tplImg(im(pics[0]), 'width=0.40\\textwidth,height=100pt')}\n\\end{center}` : '');
        break; }
      case 'text_image_bottom_right':
        if ((w = need(1, 0))) return { why: w };
        body = `\\raggedright\n${stack(texts)}\\par\\vspace{6pt}\n\\begin{flushright}\n${tplImg(im(pics[0]), 'width=0.30\\textwidth,height=110pt')}\n\\end{flushright}`; break;
      case 'table_2col': case 'table_3col': {
        if ((w = need(0, 1))) return { why: w };
        const n = base === 'table_2col' ? 2 : 3; if (tables[0].t.ws.length !== n) return { why: `the table has ${tables[0].t.ws.length} columns` };
        body = stack(texts.concat(tables).sort((a, b) => g(a).y - g(b).y));
        body = `\\raggedright\n${body}`; break; }
      case 'table_left_image_right': {
        if ((w = need(1, 1))) return { why: w };
        const t = tables[0], above = texts.filter(b => g(b).y + g(b).h <= g(t).y + 20000), side = texts.filter(b => !above.includes(b));
        body = `${above.length ? `{\\raggedright ${stack(above)}\\par}\\vspace{8pt}\n` : ''}\\noindent\n\\begin{minipage}[t]{0.64\\textwidth}\n  \\vspace{0pt}\\raggedright\n${tplTable(t.t, '\\linewidth', 0.98)}${side.length ? `\n${stack(side)}` : ''}\n\\end{minipage}\n\\hfill\n\\begin{minipage}[t]{0.32\\textwidth}\n  \\vspace{0pt}\\centering\n  ${tplImg(im(pics[0]), 'width=\\linewidth,height=220pt')}\n\\end{minipage}`; break; }
      case 'two_col_text': case 'three_col_text': {
        if ((w = need(0, 0))) return { why: w };
        const n = base === 'two_col_text' ? 2 : 3, W = ABS_EMU_W;
        let cols = Array.from({ length: n }, () => []), top = [];
        if (texts.length === 1 && n === 2 && texts[0].ps.some(p => p.text.trim() === '||')) { // one box split by a || line
          const k = texts[0].ps.findIndex(p => p.text.trim() === '||'); cols = [[{ ps: texts[0].ps.slice(0, k) }], [{ ps: texts[0].ps.slice(k + 1) }]];
        } else {
          const narrow = texts.filter(b => g(b).w < W * (n === 2 ? 0.62 : 0.45)), firstY = Math.min(...narrow.map(b => g(b).y));
          top = texts.filter(b => !narrow.includes(b) && g(b).y < firstY); if (texts.some(b => !narrow.includes(b) && !top.includes(b))) return { why: 'a wide text box is not above the columns' };
          for (const b of narrow) cols[Math.min(n - 1, Math.floor((g(b).x + g(b).w / 2) / (W / n)))].push(b);
        }
        if (cols.some(c => !c.length)) return { why: `a column has no text (found ${cols.map(c => c.length).join(' + ')} box(es))` };
        const cw = n === 2 ? '0.48' : '0.31';
        body = `${top.length ? `{\\raggedright ${stack(top)}\\par}\\vspace{8pt}\n` : ''}\\noindent\n` + cols.map(c => `\\begin{minipage}[t]{${cw}\\textwidth}\n  \\vspace{0pt}\\raggedright\n${c.map(b => tplParas(b.ps)).join('\\par\\vspace{6pt}\n')}\n\\end{minipage}`).join('\n\\hfill\n'); break; }
      case 'words_images_row': {
        if ((w = need(null, 0))) return { why: w };
        if (!pics.length) return { why: 'no pictures' };
        // rows of pictures (centres within half a picture height), each picture with the text box lined up above it (the word) and below it (the sentence)
        const rows = []; for (const p of pics.slice().sort((a, b) => g(a).y - g(b).y)) { const r = rows.find(r => Math.abs((g(r[0]).y + g(r[0]).h / 2) - (g(p).y + g(p).h / 2)) < g(p).h * 0.5); r ? r.push(p) : rows.push([p]); }
        rows.forEach(r => r.sort((a, b) => g(a).x - g(b).x));
        const n = Math.max(...rows.map(r => r.length)); if (n > 5 || rows.length > 2) return { why: `${rows.length} row(s) of up to ${n} pictures (the layout has 1–2 rows of up to 5)` };
        const used = new Set(), over = (t, p) => { const cx = g(t).x + g(t).w / 2; return cx > g(p).x - g(p).w * 0.25 && cx < g(p).x + g(p).w * 1.25; };
        const cells = rows.map((r, ri) => r.map(p => {
          const lo = ri ? g(rows[ri - 1][0]).y + g(rows[ri - 1][0]).h : -Infinity, hi = rows[ri + 1] ? g(rows[ri + 1][0]).y : Infinity;
          const near = list => list.filter(t => !used.has(t) && over(t, p) && g(t).w < g(p).w * 3);
          const word = near(texts).filter(t => g(t).y + g(t).h <= g(p).y + g(p).h * 0.2 && g(t).y >= lo - g(t).h * 0.5).sort((a, b) => (g(b).y + g(b).h) - (g(a).y + g(a).h))[0];
          if (word) used.add(word);
          const sent = near(texts).filter(t => g(t).y >= g(p).y + g(p).h * 0.8 && g(t).y < hi).sort((a, b) => g(a).y - g(b).y)[0];
          if (sent) used.add(sent);
          return { p, word, sent };
        }));
        if (cells.flat().some(c => !c.word)) return { why: 'a picture has no word above it' };
        const intro = texts.filter(t => !used.has(t)), first = Math.min(...pics.map(p => g(p).y));
        if (intro.some(t => g(t).y > first)) return { why: 'a text box is not lined up with a picture' };
        const CW = { 1: '0.48', 2: '0.48', 3: '0.3067', 4: '0.2350', 5: '0.1840' }[n], PER = { 1: 45, 2: 45, 3: 28, 4: 20, 5: 16 }[n];
        const longest = Math.max(1, ...cells.flat().map(c => c.sent ? tplLines(c.sent.ps, PER) : 1));
        const H = Math.max(100, (rows.length > 1 || n >= 4 ? 120 : n === 3 ? 180 : 240) - (intro.length ? 15 : 0) - 20 * (longest - 1));
        const row = list => list.length === 1 ? '\\noindent\\makebox[\\textwidth][c]{' + list[0] + '}\\par\n' : '\\noindent\n' + list.join('\n\\hfill\n') + '\n';
        body = (intro.length ? `{\\raggedright ${stack(intro)}\\par}\\vspace{6pt}\n` : '') + cells.map(r =>
          row(r.map(c => tplCol(CW, tplParas(c.word.ps)))) + '\\vspace*{8pt}\n' +
          row(r.map(c => tplCol(CW, tplImg(im(c.p), `width=0.85\\linewidth,height=${H}pt`)))) +
          (r.some(c => c.sent) ? '\\vspace*{8pt}\n' + row(r.map(c => tplCol(CW, c.sent ? tplParas(c.sent.ps) : '\\mbox{}'))) : '')).join('\\vspace*{14pt}\n');
        break; }
      case 'lines_images_right': {
        if ((w = need(null, 0))) return { why: w };
        if (!pics.length || allPs.length < pics.length) return { why: `${allPs.length} line(s) for ${pics.length} picture(s)` };
        const lines = allPs.slice(allPs.length - pics.length), intro = allPs.slice(0, allPs.length - pics.length), H = pics.length <= 2 ? 110 : 70;
        const ordered = pics.slice().sort((a, b) => g(a).y - g(b).y);
        body = (intro.length ? `{\\raggedright ${tplParas(intro)}\\par}\\vspace{10pt}\n` : '') + lines.map((p, i) =>
          `\\noindent\n\\begin{minipage}[c]{0.70\\textwidth}\\raggedright ${tplParas([p])}\\end{minipage}\n\\hfill\n\\begin{minipage}[c]{0.25\\textwidth}\\centering\n  ${tplImg(im(ordered[i]), `width=\\linewidth,height=${H}pt`)}\n\\end{minipage}`).join('\\par\\vspace{10pt}\n');
        break; }
      case 'recap':  // the intro line, then the numbered points (bold labels and italic examples come from the deck)
        if ((w = need(0, 0))) return { why: w };
        if (!allPs.length) return { why: 'no text' };
        body = `\\raggedright\n${tplParas(allPs)}`; break;
      case 'phonics_list': {  // the title and the sound centred, the word list in the middle, pictures down both sides (finished CP G1–G2 slides)
        if ((w = need(null, 0))) return { why: w };
        const mid = texts.filter(t => pics.some(p => g(p).x + g(p).w <= g(t).x + g(t).w * 0.05) && pics.some(p => g(p).x >= g(t).x + g(t).w * 0.95))
          .sort((a, b) => b.ps.length - a.ps.length)[0];
        if (!mid) return { why: 'no word list with pictures on both sides' };
        let head = texts.filter(t => t !== mid && g(t).y + g(t).h <= g(mid).y + g(mid).h * 0.2).flatMap(t => t.ps), words = mid.ps.slice();
        if (!head.length && /listen/i.test(words[0].text)) head = words.splice(0, Math.min(2, words.length - 1));
        if (texts.some(t => t !== mid && !(g(t).y + g(t).h <= g(mid).y + g(mid).h * 0.2))) return { why: 'a text box is not above the word list' };
        if (!words.length) return { why: 'no words' };
        const L = pics.filter(p => g(p).x + g(p).w / 2 < g(mid).x + g(mid).w / 2).sort((a, b) => g(a).y - g(b).y), R = pics.filter(p => !L.includes(p)).sort((a, b) => g(a).y - g(b).y);
        const H = Math.max(50, Math.min(130, Math.floor(260 / Math.max(L.length, R.length, 1)))), gap = words.length <= 4 ? 40 : words.length <= 6 ? 24 : 12;
        const side = list => `\\begin{minipage}[t]{0.30\\textwidth}\\vspace{0pt}\\centering\n${list.map(p => tplImg(im(p), `width=\\linewidth,height=${H}pt`)).join('\\par\\vspace{12pt}\n') || '\\mbox{}'}\n\\end{minipage}`;
        const hd = head.map((p, k) => k === 0 ? p.tex : `\\underline{${p.tex}}`).join('\\par\\vspace{4pt}\n');
        body = (hd ? `\\begin{center}\n${hd}\n\\end{center}\n\\vspace*{10pt}\n` : '') + `\\noindent\n${side(L)}\n\\hfill\n\\begin{minipage}[t]{0.36\\textwidth}\\vspace{0pt}\\centering\n${words.map(p => p.tex).join(`\\par\\vspace{${gap}pt}\n`)}\n\\end{minipage}\n\\hfill\n${side(R)}`;
        break; }
      case 'cards_grid': {  // framed cards, 2 a row (3 when there are 3 or 6), each its text above its picture (finished slides 454153542947, 383164256089)
        if ((w = need(null, 0))) return { why: w };
        if (!pics.length || pics.length > 6) return { why: `${pics.length} picture(s) (the layout has 1–6 cards)` };
        const used = new Set(), over = (t, p) => { const cx = g(t).x + g(t).w / 2; return cx > g(p).x - g(p).w * 0.25 && cx < g(p).x + g(p).w * 1.25 && g(t).w < g(p).w * 3; };
        const ordered = pics.slice().sort((a, b) => (Math.abs(g(a).y - g(b).y) > Math.min(g(a).h, g(b).h) * 0.5 ? g(a).y - g(b).y : g(a).x - g(b).x));
        const cards = ordered.map(p => {
          const near = texts.filter(t => !used.has(t) && over(t, p));
          const t = near.filter(t => g(t).y + g(t).h <= g(p).y + g(p).h * 0.2).sort((a, b) => (g(b).y + g(b).h) - (g(a).y + g(a).h))[0]
            || near.filter(t => g(t).y >= g(p).y + g(p).h * 0.8).sort((a, b) => g(a).y - g(b).y)[0];
          if (t) used.add(t); return { p, t };
        });
        if (cards.some(c => !c.t)) return { why: 'a card picture has no text above or below it' };
        const intro = texts.filter(t => !used.has(t));
        if (intro.some(t => g(t).y > Math.min(...pics.map(p => g(p).y)))) return { why: 'a text box is not part of a card' };
        const per = pics.length === 3 || pics.length >= 5 ? 3 : 2, rowsN = Math.ceil(pics.length / per), CW = per === 3 ? '0.31' : '0.48';
        const H = rowsN === 1 ? 150 : per === 3 ? 60 : 75;
        const card = c => `\\begin{minipage}[t]{${CW}\\textwidth}\\vspace{0pt}\\centering\n\\framebox{\\begin{minipage}{\\dimexpr\\linewidth-2\\fboxsep-2\\fboxrule\\relax}\\centering\\vspace*{5pt}\n${tplParas(c.t.ps)}\\par\\vspace{8pt}\n${tplImg(im(c.p), `width=0.8\\linewidth,height=${H}pt`)}\\par\\vspace*{5pt}\n\\end{minipage}}\n\\end{minipage}`;
        const rowsT = []; if (cards.length === 1) rowsT.push('\\noindent\\makebox[\\textwidth][c]{' + card(cards[0]) + '}\\par'); else for (let k = 0; k < cards.length; k += per) rowsT.push('\\noindent\n' + cards.slice(k, k + per).map(card).join('\n\\hfill\n') + (cards.slice(k, k + per).length < per ? '\n\\hfill\\mbox{}' : ''));
        body = (intro.length ? `{\\raggedright ${stack(intro)}\\par}\\vspace{8pt}\n` : '') + rowsT.join('\n\\vspace*{10pt}\n');
        break; }
      case 'word_image_card':
        if ((w = need(1, 0))) return { why: w };
        if (!allPs.length) return { why: 'no word' };
        body = `\\begin{center}\n\\begin{minipage}{0.48\\textwidth}\n\\begin{tcolorbox}[colback=white,colframe=Grey,boxrule=1pt,arc=8pt]\n\\centering\n${tplParas(allPs)}\\par\\vspace{10pt}\n${tplImg(im(pics[0]), 'width=0.8\\linewidth,height=150pt')}\n\\end{tcolorbox}\n\\end{minipage}\n\\end{center}`; break;
      default: return { why: LAYOUT_LATER.includes(base) ? 'this layout has no template yet' : 'not a layout with a template' };
    }
    return { body: head + body };
  }
  // the slide built from its layout's template, or null (item.layoutWhy says why) to build it the usual way
  function buildTemplate(item, sectionTitle, meta, imgs) {
    const name = item.layoutTag, base = layoutBase(name);
    if (!name || LAYOUT_OWN.includes(base)) return null;
    const r = templateBody(item, name, imgs);
    if (!r.body) { item.layoutWhy = r.why; return null; }
    // v1.40.0 pictures side by side equally tall, by the shapes of the library's pictures (the deck's boxes are often square)
    const shapes = new Map([...imgs.values()].map(im => [im.filename || String(im.src || '').split('/').pop(), im.shape]));
    if (window.D2M_LAYOUT) r.body = window.D2M_LAYOUT.evenRows(r.body, p => shapes.get(p.file));
    const widgets = []; let z = 1;
    for (const b of (item.blocks || []).filter(b => b.type === 'image')) {
      const im = imgs.get(b), p = b.pic;
      widgets.push({ id: uuid(), type: 'image', position: { x: +n3(p.x / ABS_EMU_W * 100), y: +n3(p.y / 5143500 * 100), width: Math.max(0.5, +n3(p.w / ABS_EMU_W * 100)), height: Math.max(0.5, +n3(p.h / 5143500 * 100)) }, angle: 0, zIndex: z++, locked: false, visible: true, style: {},
        content: im.kind === 'asset' ? { kind: 'image', src: im.src, alt: (im.metadata || {}).altText || '', metadata: { widthUnit: '%', alignment: 'center', wrap: 'none', caption: '', angle: 0, placement: 'h', lockAspect: true, widthValue: 100, ...(im.metadata || {}) } }
          // v1.33.4 a picture for Graphic: the same placeholder widget as the usual build, so Send to Graphic finds it
          : { kind: 'image', src: '', alt: im.alt || '', metadata: { widthUnit: '%', alignment: 'center', wrap: 'none', caption: '', angle: 0, placement: 'h', lockAspect: true, widthValue: 100, altText: im.alt || '', userAltText: im.alt || '', sourceType: 'image_placeholder', sourceId: im.id, placeholderId: im.id, sourceLink: im.link, graphicNote: im.note, placeholderStatus: 'pending', assetResolved: false } } });
    }
    const heading = item.recap ? 'Recap' : sectionTitle, doc = slideDoc(meta, heading, r.body);
    return { widgetCanvas: { version: 1, canvasAspect: '16:9', widgets, exportMode: 'absolute', layoutKind: 'free', manualTexOverride: doc }, tex: doc, slideTitle: heading, slideType: 'instructional', sectionId: item.recap ? null : item.sec.sectionId, inRecapZone: !!item.recap, template: base };
  }

  /* ---------- 3b. images ---------- */
  const placeholderId = () => { const u = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : r & 3 | 8).toString(16); })); return 'imgq_' + u; };
  // Look an ID up in Nagwa's library. 'auto' tries image first, then pictogram. Not found → null, with the tool's reason in src.why.
  async function resolveAsset(src) {
    const kinds = src.kind === 'auto' ? ['image', 'pictogram'] : [src.kind], why = [];
    for (const k of kinds) {
      const r = await api('/content-assets/resolve', { sourceType: k, sourceId: src.id }).catch(e => { why.push(`${k}: ${e.status === 200 ? 'not found' : e.message.replace(/^\/content-assets\/resolve: /, '')}`); return null; });
      if (r && r.ok && r.asset) return { kind: k, asset: r.asset };
      if (r) why.push(`${k}: not found`);
    }
    src.why = why.join('; ');
    return null;
  }
  // v1.17: some pictograms on images.nagwa.com are old Adobe Illustrator SVGs (a DOCTYPE with entities, Illustrator's own data
  // in <foreignObject>/<i:pgf>) that the Session tool can't decode ("content_asset_decode_failed"; seen on S07: 564172629084,
  // 917171484894, 865174687891). Chrome can: the SVG is fetched through the extension/Tampermonkey (images.nagwa.com allows no
  // page fetch), cleaned, drawn as a PNG and uploaded to the slide with the Session tool's own "upload image" call.
  function cleanSvg(t) {
    const ents = {}, dt = /<!DOCTYPE[\s\S]*?\]>\s*|<!DOCTYPE[^>]*>\s*/i.exec(t);
    if (dt) { for (const m of dt[0].matchAll(/<!ENTITY\s+([\w.-]+)\s+"([^"]*)"\s*>/g)) ents[m[1]] = m[2]; t = t.replace(dt[0], ''); }
    t = t.replace(/&([\w.-]+);/g, (m, n) => n in ents ? ents[n] : m);
    const doc = new DOMParser().parseFromString(t, 'image/svg+xml');
    if (doc.querySelector('parsererror') || !doc.documentElement || doc.documentElement.localName !== 'svg') throw new Error('the SVG could not be read');
    // Illustrator's private data (and anything outside SVG) would block the drawing; it is never part of the picture
    [...doc.getElementsByTagName('*')].filter(e => ['foreignObject', 'metadata', 'script'].includes(e.localName) || e.namespaceURI !== 'http://www.w3.org/2000/svg').forEach(e => e.remove());
    return new XMLSerializer().serializeToString(doc);
  }
  async function svgToPng(svg) {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('Chrome could not draw the SVG')); img.src = url; });
      const vb = ((/viewBox="([^"]+)"/.exec(svg) || [])[1] || '').trim().split(/[\s,]+/).map(Number);
      let w = vb.length === 4 && vb[2] > 0 ? vb[2] : img.naturalWidth, h = vb.length === 4 && vb[3] > 0 ? vb[3] : img.naturalHeight;
      if (!(w > 0 && h > 0)) throw new Error('the SVG has no size');
      const s = 1200 / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data; let ink = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i] > 10) ink++;
      if (ink < w * h * 0.002) throw new Error('the drawing came out empty');
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      if (!blob) throw new Error('Chrome could not make the PNG');
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }
  async function pictogramPng(id) {
    if (!document.documentElement.dataset.d2mBridge) throw new Error(`${VIA_US ? 'Tampermonkey' : 'the extension'} is not connected to this page`);
    const r = await bridgeCall('picture-fetch', { url: `https://images.nagwa.com/pictogram/${id}.svg` });
    if (!r || !r.ok || !r.text) throw new Error((r && (r.error || (r.status && 'HTTP ' + r.status))) || 'the SVG could not be downloaded');
    return (window.__d2mSvgToPng || svgToPng)(cleanSvg(r.text));
  }
  async function uploadPictogramPng(id, sid, slideId) {
    const png = await pictogramPng(id);
    if (RUN.stop && !RUN.critical) throw stoppedHere();
    RUN.last = Date.now(); RUN.lastCall = '/new-session/slide-canvas/upload-image';
    return uploadPicture(png, `${id}.png`, sid, slideId);
  }
  // a picture's bytes put on the slide with the Session tool's own “upload image” call
  async function uploadPicture(blob, name, sid, slideId) {
    const fd = new FormData(); fd.set('sessionId', sid); fd.set('slideId', slideId); fd.set('file', new File([blob], name, { type: blob.type || 'image/png' }));
    const res = await fetch(SAT + '/new-session/slide-canvas/upload-image', { method: 'POST', credentials: 'include', body: fd });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.ok === false || !j.src) throw new Error(`the upload was refused (${String(j.error || j.detail || 'HTTP ' + res.status)})`);
    return { kind: 'asset', src: j.src, filename: j.filename, metadata: j.metadata || {} };
  }
  // An ID the lookup doesn't know (v1.15.3: a 12-digit ID in the alt text is enough): place it directly without the lookup's hash;
  // if the Session tool refuses that too, an Image Placeholder linked to the picture goes to Graphic, so the picture is never dropped.
  async function addUnresolved(item, b, sid, slideId) {
    const src = b.source, errs = [];
    for (const k of src.kind === 'auto' ? ['pictogram', 'image'] : [src.kind]) {
      try {
        const add = await api('/new-session/slides/assets/add-from-content', { sessionId: sid, slideId, sourceType: k, sourceId: src.id, altText: '' });
        if (add && add.src) { log(`Slide ${item.n}: ${k} ${src.id} placed directly (the library lookup didn't find it: ${esc(src.why || '?')}).`, 'warn'); return { kind: 'asset', src: add.src, filename: add.filename, metadata: add.metadata || {} }; }
        errs.push(`${k}: no picture returned`);
      } catch (e) { if (e instanceof Stopped) throw e; errs.push(`${k}: ${e.message.replace(/^\/new-session\/slides\/assets\/add-from-content: /, '')}`); }
    }
    if (src.kind !== 'image') {
      try { const up = await uploadPictogramPng(src.id, sid, slideId); log(`Slide ${item.n}: pictogram ${src.id} placed as a PNG made from its SVG on images.nagwa.com (the Session tool could not read the SVG itself: ${esc(src.why || '?')}).`, 'warn'); return up; }
      catch (e) { if (e instanceof Stopped) throw e; errs.push(`PNG from the SVG: ${e.message}`); }
    }
    const link = `https://images.nagwa.com/${src.kind === 'image' ? '' : 'pictogram/'}${src.id}${src.kind === 'image' ? '.png' : '.svg'}`;
    log(`Slide ${item.n}: ${src.id} could not be placed (lookup: ${esc(src.why || '?')}; ${esc(errs.join('; '))}), so it goes to Graphic as a placeholder linked to <span class="mono">${esc(link)}</span>.`, 'warn');
    b.toGraphic = true;
    return { kind: 'placeholder', id: placeholderId(), link, note: `${src.kind === 'image' ? 'Image' : 'Pictogram'} ID: ${src.id} (slide ${item.n} of the deck)`, alt: '' };
  }
  // v1.33.2: a picture's own shape (width / height) read from its file, so a one-column slide can size it to fit; 0 if unknown
  function picShape(src) {
    if (!src || typeof Image === 'undefined') return Promise.resolve(0);
    return new Promise(res => { const im = new Image(), t = setTimeout(() => res(0), 2500);
      im.onload = () => { clearTimeout(t); res(im.naturalHeight > 0 ? im.naturalWidth / im.naturalHeight : 0); }; im.onerror = () => { clearTimeout(t); res(0); }; im.src = /^(https?|blob):/.test(src) ? src : assetUrl(src); });
  }
  // Prepare every image block of a slide: copy library images into the slide, make placeholders for links.
  // v1.33.7: the pictures are added in the order they stand on the built slide. The Session tool numbers a slide's picture
  // files (…_fig1, _fig2) in that order, so a picture added out of it shows the other one's file (G6 S01 slide 10: the right
  // picture sat a little higher in the deck, was added first, and the two came out swapped). The order is read from a
  // trial build with stand-ins for the pictures.
  function slideOrder(item, build) {
    const pics = (item.blocks || []).filter(x => x.type === 'image');
    if (!build || pics.length < 2) return pics;
    try {
      const fake = new Map(pics.map((b, i) => [b, b.source && b.source.kind === 'link' ? { kind: 'placeholder', id: `d2m-order-${i}`, link: '', note: '', alt: '' } : { kind: 'asset', src: `d2m-order-${i}.png`, filename: `d2m-order-${i}.png`, metadata: {} }]));
      const p = build(fake), seen = [...JSON.stringify(p && p.widgetCanvas || {}).matchAll(/d2m-order-(\d+)/g)].map(m => +m[1]);
      const order = [...new Set(seen)].map(i => pics[i]);
      return [...order, ...pics.filter(b => !order.includes(b))];
    } catch (e) { return pics; }
  }
  async function prepareImages(item, sid, slideId, build) {
    const imgs = new Map(); let placeholders = 0;
    for (const b of slideOrder(item, build)) {
      const src = b.source;
      if (src && src.kind !== 'link') {
        const res = b.resolved || await resolveAsset(src);
        if (!res) { const im = await addUnresolved(item, b, sid, slideId); imgs.set(b, im); if (im.kind === 'placeholder') placeholders++; continue; }
        const add = await api('/new-session/slides/assets/add-from-content', { sessionId: sid, slideId, sourceType: res.kind, sourceId: src.id, resolvedContentHash: res.asset.contentHash, altText: '' });
        imgs.set(b, { kind: 'asset', src: add.src, filename: add.filename, metadata: add.metadata || {}, shape: await picShape(add.src) });
      } else if (src && src.kind === 'link') {
        imgs.set(b, { kind: 'placeholder', id: placeholderId(), link: src.link, note: src.note || `Image from slide ${item.n} of the deck`, alt: '' });
        placeholders++;
      }
    }
    return { imgs, placeholders };
  }
  /* v1.39.0 a slide's picture changed by its library ID (Check & edit slides). What the Session tool does with the files (tried in the test
     session 999999000001, 2026-12-22): an added file gets the next free _figN; a save renames it to its widget's place, in the widgets
     and in tex but NOT in the TeX override, and overwrites the file that was there. So: after a save the slide is read back and the
     override given tex's names, and an old picture only comes back if its own bytes are uploaded again. */
  const pictureId = t => { const m = /^(\d{12})$/.exec(String(t || '').trim()) || /^https?:\/\/(?:images|content)\.nagwa\.com\/(?:[\w-]+\/)*(\d{12})(?:\.\w+)?(?:[?#]\S*)?$/.exec(String(t || '').trim()); return m ? m[1] : null; };
  async function findPicture(id) {
    const src = { kind: 'auto', id }, r = await resolveAsset(src);
    if (r) return { id, kind: r.kind, asset: r.asset, previewUrl: r.asset.previewUrl ? SAT + String(r.asset.previewUrl).replace(/^\/api/, '') : '' };
    // an old Illustrator pictogram: the Session tool can't read it, addPicture makes a PNG of it
    if (/pictogram: [^;]*decod/i.test(src.why)) return { id, kind: 'pictogram', asset: null, previewUrl: `https://images.nagwa.com/pictogram/${id}.svg` };
    throw new Error(`${id} was not found in the library (${src.why})`);
  }
  async function addPicture(found, sid, slideId) {
    if (!found.asset) return uploadPictogramPng(found.id, sid, slideId);
    const add = await api('/new-session/slides/assets/add-from-content', { sessionId: sid, slideId, sourceType: found.kind, sourceId: found.id, resolvedContentHash: found.asset.contentHash, altText: '' });
    if (!add || !add.src) throw new Error(`the Session tool gave no picture for ${found.id}`);
    return { src: add.src, filename: add.filename, metadata: add.metadata || {} };
  }
  async function pictureBytes(src) {  // same-origin: with 'include' the CDN's redirect is blocked
    const r = await fetch(assetUrl(src), { credentials: 'same-origin' }); if (!r.ok) throw new Error(`the picture's file could not be read (HTTP ${r.status})`);
    return r.blob();
  }
  const blobHash = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('');
  const fileName = src => String(src || '').split('/').pop();
  const picNames = tex => [...String(tex || '').matchAll(/\\includegraphics(?:\[[^\]]*\])?\{([^{}]+)\}/g)].map(m => m[1]);
  // a widget's picture replaced in place: same id, same place in the list, same size settings
  const SIZE_KEYS = ['widthUnit', 'widthValue', 'alignment', 'wrap', 'caption', 'angle', 'placement', 'lockAspect'];
  function withPicture(w, added) {
    const old = (w.content || {}).metadata || {}, md = { ...(added.metadata || {}) }; for (const k of SIZE_KEYS) if (old[k] !== undefined) md[k] = old[k];
    return { ...w, content: { ...w.content, src: added.src, alt: md.altText || '', metadata: md } };
  }
  // the override with tex's file names, by position (null: its pictures are not the same ones, or nothing to change)
  function namesOfTex(ov, tex) {
    const want = picNames(tex), has = picNames(ov); if (!ov || want.length !== has.length || want.every((n, i) => n === has[i])) return null;
    let k = 0; return ov.replace(/(\\includegraphics(?:\[[^\]]*\])?\{)[^{}]+\}/g, (m, a) => `${a}${want[k++]}}`);
  }
  // reads the slide back and gives the override tex's file names → { g, again }: again = why that second save failed
  async function settlePictures(sid, slideId, save) {
    const g = await api(`/new-session/slide-widget?session_id=${sid}&slide_id=${slideId}`), fixed = namesOfTex((g.widgetCanvas || {}).manualTexOverride, g.tex);
    if (!fixed) return { g };
    g.widgetCanvas = { ...g.widgetCanvas, manualTexOverride: fixed };
    try { await save(g.widgetCanvas, g.tex, 'picture names put right in its code'); return { g }; } catch (e) { return { g, again: e }; }
  }
  // Saves a slide whose changed pictures are already in canvas and tex, then checks that every picture's file holds what it should
  // (want: widget id → its file's hash) and that the code shows each widget's own file where it stood → { g, again, wrong, unread }
  async function savePictures({ sid, slideId, canvas, tex, want, save, label }) {
    const idOf = new Map(canvas.widgets.filter(w => w.type === 'image' && w.content && w.content.src).map(w => [fileName(w.content.src), w.id])), places = picNames(tex).map(n => idOf.get(n));
    await save(canvas, tex, label);
    let r; try { r = await settlePictures(sid, slideId, save); } catch (e) { return { unread: e }; }
    const now = new Map(((r.g.widgetCanvas || {}).widgets || []).map(w => [w.id, w])), shown = picNames(r.g.tex);
    if ([...want.keys()].some(id => !now.has(id)) || places.some((id, i) => id && now.has(id) && shown[i] !== fileName(now.get(id).content.src))) return { ...r, wrong: true };
    try { return { ...r, wrong: (await Promise.all([...want].map(async ([id, h]) => (await blobHash(await pictureBytes(now.get(id).content.src))) === h))).includes(false) }; }
    catch (e) { return { ...r, unread: e }; }
  }
  // a slide put back with its old pictures (blobs: widget id → its bytes): all are uploaded again first, then their names go into the
  // code in one pass (a new name can be another picture's old one)
  async function putPictures({ sid, slideId, canvas, tex, blobs, save, label }) {
    const c = JSON.parse(JSON.stringify(canvas)), want = new Map(), to = new Map();
    for (const [id, blob] of blobs) {
      const w = c.widgets.find(x => x.id === id), was = fileName(w.content.src), up = await uploadPicture(blob, was, sid, slideId);
      w.content.src = up.src; to.set(was, up.filename || fileName(up.src)); want.set(id, await blobHash(blob));
    }
    const named = s => s.replace(/\{([^{}]+)\}/g, (m, n) => to.has(n) ? `{${to.get(n)}}` : m);
    if (c.manualTexOverride) c.manualTexOverride = named(c.manualTexOverride);
    return savePictures({ sid, slideId, canvas: c, tex: named(tex), want, save, label });
  }
  const PICK_CSS = `#d2m-rv .pch{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px;margin:0 12px 8px;padding:8px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#334155}#d2m-rv .pch [hidden]{display:none}#d2m-rv .pch input{width:13em;padding:4px 7px}#d2m-rv .pch img{max-height:110px;max-width:200px;background:#fff}#d2m-rv .pch #rv-pwhy{flex:1;min-width:8em}
#d2m-rv .pch button{border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#111;padding:4px 9px;cursor:pointer}`;
  // the small form: a library ID, its picture, Use this picture / Cancel
  function pictureChooser(host, onPick) {
    if (!ROOT.getElementById('d2m-pick-css')) { const st = document.createElement('style'); st.id = 'd2m-pick-css'; st.textContent = PICK_CSS; ROOT.appendChild(st); }
    host.innerHTML = `<div class="pch"><input id="rv-pid" placeholder="Library ID (12 digits)" aria-label="Library ID" autocomplete="off"><button id="rv-pfind">Look up</button><img id="rv-pview" alt="" hidden><span id="rv-pwhy"></span><button id="rv-puse" class="go" disabled>Use this picture</button><button id="rv-pcancel">Cancel</button></div>`;
    const q = s => host.querySelector(s), close = () => { host.innerHTML = ''; }; let found = null;
    const look = async () => {
      const id = pictureId(q('#rv-pid').value); found = null; q('#rv-puse').disabled = true; q('#rv-pview').hidden = true;
      if (!id) { q('#rv-pwhy').textContent = 'Enter the picture\'s 12-digit library ID, or its images.nagwa.com link.'; return; }
      q('#rv-pfind').disabled = true; q('#rv-pwhy').textContent = 'Looking…';
      try { const f = await findPicture(id); if (!q('#rv-pid')) return; found = f; q('#rv-pview').src = f.previewUrl; q('#rv-pview').hidden = !f.previewUrl; q('#rv-pwhy').textContent = `${f.kind} ${id}`; q('#rv-puse').disabled = false; }
      catch (e) { if (q('#rv-pwhy')) q('#rv-pwhy').textContent = e.message; }
      finally { if (q('#rv-pfind')) q('#rv-pfind').disabled = false; }
    };
    q('#rv-pfind').onclick = look; q('#rv-pcancel').onclick = close; q('#rv-puse').onclick = () => { const f = found; close(); if (f) onPick(f); };
    host.firstChild.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') return close(); if (e.key === 'Enter' && e.target.id === 'rv-pid') { e.preventDefault(); look(); } });
    q('#rv-pid').focus();
  }
  /* A slide's changed pictures, for the three editing windows (layout, block and free slides). A window only marks a widget with the
     library ID chosen for it (content.pick; none = the picture the slide opened with); undo and redo work on that mark. The desk knows
     what is on the server, shows, adds, saves and checks the pictures, and never lets a mark reach the server. */
  function pictureDesk(sid, slideId, g) {
    const copy = v => JSON.parse(JSON.stringify(v)), live = new Map(), orig = new Map(), added = new Map(), found = {}, urls = {};
    const real = w => w.type === 'image' && w.content && w.content.src, pickOf = w => (w.content && w.content.pick) || '';
    let server = { canvas: copy(g.widgetCanvas || {}), tex: g.tex }, touched = false, risked = false;  // risked: a save with a changed picture was sent, so any picture's file may differ
    for (const w of server.canvas.widgets || []) if (real(w)) live.set(w.id, { pick: '', content: w.content });
    const setPicks = picks => { for (const [id, pick] of picks) live.get(id).pick = pick; };
    const took = x => { server = { canvas: copy(x.widgetCanvas), tex: x.tex }; touched = true; desk.saves++; for (const w of server.canvas.widgets || []) if (real(w) && live.has(w.id)) live.get(w.id).content = w.content; };
    const strip = w => { if (w.content && 'pick' in w.content) delete w.content.pick; return w; };
    // the canvas as the server has its pictures: after a picture change the window's own copy has older file names and IDs
    const merged = canvas => { const c = copy(canvas); c.widgets = c.widgets.map(w => { const l = touched && real(w) && live.get(w.id); return strip(l ? { ...withPicture(w, l.content), content: { ...withPicture(w, l.content).content, alt: l.content.alt } } : w); }); return c; };
    // the window can't be used until the whole save is over (saveCanvas frees it after each call)
    const held = async (save, run) => { const el = REVIEW.el; el.inert = true; try { return await run(async (...a) => { try { return await save(...a); } finally { el.inert = true; } }); } finally { el.inert = false; } };
    const lost = e => ({ ok: false, stop: true, msg: `Saved, but the slide could not be read back (${e.message}): open it again from the list before you change anything else.` });
    async function addFor(w) {  // added once, kept for the next try if the save fails
      const id = pickOf(w), a = added.get(w.id); if (a && a.pick === id) return a;
      const o = orig.get(w.id), x = id ? await addPicture(found[id], sid, slideId) : { ...await uploadPicture(o.blob, fileName(o.content.src), sid, slideId), metadata: o.content.metadata };
      const r = { ...x, pick: id, hash: await blobHash(await pictureBytes(x.src)) }; added.set(w.id, r); return r;
    }
    const desk = {
      found, saves: 0,
      can: w => !!(w && live.has(w.id)),
      livePick: id => (live.get(id) || { pick: '' }).pick,
      opened: id => (live.get(id) || { content: {} }).content,
      override: () => server.canvas.manualTexOverride,
      // the file on the server, or the picture chosen and not saved yet
      url(w) {
        const l = live.get(w.id), c = pickOf(w); if (!l || c === l.pick) return assetUrl((l ? l.content : w.content).src);
        return c ? found[c].previewUrl : urls[w.id] = urls[w.id] || URL.createObjectURL(orig.get(w.id).blob);
      },
      // write(canvas) → { tex, assets } from the canvas with its new files. Answer: { ok, note, again } or { ok: false, msg, stop };
      // an error means that nothing was saved (e.say: what to tell the person)
      save: (canvas0, write, save, label) => held(save, async put => {
        const canvas = merged(canvas0), need = canvas0.widgets.filter(w => real(w) && live.has(w.id) && pickOf(w) !== live.get(w.id).pick), before = new Map(), want = new Map();
        // every picture's bytes as they are now: what the save must leave alone, and what is put back if it doesn't
        if (need.length) await Promise.all(canvas.widgets.filter(w => real(w) && live.has(w.id)).map(async w => {
          const l = live.get(w.id); try { const b = await pictureBytes(l.content.src); before.set(w.id, b); want.set(w.id, await blobHash(b)); if (!l.pick && !orig.has(w.id)) orig.set(w.id, { blob: b, content: l.content }); } catch (e) { /* not readable: a picture to be changed stops below, another is not compared */ }
        }));
        for (const w of need) {
          try {
            if (!before.has(w.id)) throw new Error('the picture on the slide could not be read, so it could not be put back later');
            const a = await addFor(w), k = canvas.widgets.findIndex(x => x.id === w.id); canvas.widgets[k] = withPicture(canvas.widgets[k], a); want.set(w.id, a.hash);
          } catch (e) { e.say = 'The picture could not be changed, so nothing was saved. Choose another one, or press Undo.'; throw e; }
        }
        const { tex, assets = [] } = write(canvas);
        if (!need.length) { await put(canvas, tex, label, assets); server = { canvas, tex }; return { ok: true, note: '' }; }
        const old = server, was = need.map(w => [w.id, live.get(w.id).pick]);
        risked = true;
        const r = await savePictures({ sid, slideId, canvas, tex, want, save: (c, x, l) => put(c, x, l, x === tex ? assets : []), label: label + ', with a changed picture' });
        for (const w of need) added.delete(w.id);  // the save gave the file its place's name
        setPicks(need.map(w => [w.id, pickOf(w)]));
        if (!r.g) return lost(r.unread);
        if (r.wrong) {
          const bad = why => ({ ok: false, stop: true, msg: `The Session tool put a wrong picture on this slide, and it could not be put back${why}: press Undo save, or check this slide in the Session tool.` });
          let p; try { p = await putPictures({ sid, slideId, ...old, blobs: before, save: put, label: 'put back: a wrong picture came out' }); } catch (e) { return bad(` (${e.message})`); }
          if (!p.g || p.wrong) return bad('');
          took(p.g); setPicks(was);
          return { ok: false, msg: 'The Session tool put a wrong picture on this slide, so the slide was put back as it was before this save. Your other changes are still here: save them again.' };
        }
        took(r.g);
        return { ok: true, again: r.again && `The picture is on the slide, but the last step failed (${r.again.message}). Press Save & compile once more.`,
          note: ' The picture is changed in this session only: change it in the deck too, or a rebuild brings the old picture back.' + (r.unread ? ' The picture\'s file could not be checked: look at it too.' : '') };
      }),
      // the slide as it was when opened, with its own pictures
      restore: (backup, save) => held(save, async put => {
        const mine = risked ? [...orig.keys()] : [];
        if (!mine.length) { await put(backup.widgetCanvas, backup.tex, 'put back as it was'); server = { canvas: copy(backup.widgetCanvas || {}), tex: backup.tex }; return { ok: true }; }
        const r = await putPictures({ sid, slideId, canvas: backup.widgetCanvas, tex: backup.tex, blobs: new Map(mine.map(id => [id, orig.get(id).blob])), save: put, label: 'put back as it was' });
        if (!r.g) return lost(r.unread);
        if (r.wrong) return { ok: false, msg: 'The slide\'s words are back, but not every picture is: press Undo save again.' };
        took(r.g); setPicks(mine.map(id => [id, ''])); return r.again ? { ok: false, msg: `The slide is back, but the last step failed (${r.again.message}): press Undo save again.` } : { ok: true };
      }),
    };
    return desk;
  }
  // The Session tool numbers a slide's picture files, also those inside a table; those are not followed by the desk, so such a slide's
  // pictures are changed in the Session tool
  const tablePictures = widgets => (widgets || []).some(w => w.type === 'table' && /<img/i.test((w.content && w.content.html) || ''));
  // the Session tool's Graphic calls (read from its code, release 707): a POST that answers with a progress stream (ndjson)
  // whose "result" line is the answer; an "error" line is a failure
  async function graphicCall(sid, path, what, key) {
    const sess = await getSession(sid);
    const r = await fetch(SAT + path, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: sid, expectedRevision: sess.revision, idempotencyKey: key + uuid(), stream: true }) });
    const ct = r.headers.get('content-type') || '';
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(what + ': ' + (j.error || (j.detail && (j.detail.error || j.detail)) || r.status)); }
    if (!/ndjson|jsonl/.test(ct)) return r.json();
    const text = await r.text(); let result = null;
    for (const line of text.split('\n')) { if (!line.trim()) continue; let o; try { o = JSON.parse(line); } catch (e) { continue; }
      if (o.type === 'error') throw new Error(what + ': ' + (o.error || 'failed'));
      if (o.type === 'result') result = o.result || {}; }
    if (!result) throw new Error(what + ' did not return a result.');
    return result;
  }
  const sendToGraphic = sid => graphicCall(sid, '/new-session/images/send-to-graphic', 'Send to Graphic', 'd2m-graphic-');
  // v1.28 “Graphic → Fetch images”: puts the pictures Graphic finished into their placeholders.
  // Answer: { applied, skipped, failed, pending, results:[{status, slideId, slideIds, slides}], compileSlideIds }
  const fetchFromGraphic = sid => graphicCall(sid, '/new-session/images/fetch', 'Fetch images', 'd2m-fetch-images-');
  // the slides a fetch changed (the tool's own rule: results applied/partial, plus compileSlideIds)
  function fetchedSlides(res) {
    const ok = st => /^(applied|partial)$/i.test(String(st || ''));
    const ids = new Set((res.compileSlideIds || []).map(x => String(x || '').trim()));
    for (const r of res.results || []) {
      if (ok(r.status)) { if (r.slideId) ids.add(String(r.slideId).trim()); for (const x of r.slideIds || []) ids.add(String(x || '').trim()); }
      for (const sl of r.slides || []) if (sl.slideId && ok(sl.status || r.status)) ids.add(String(sl.slideId).trim());
    }
    ids.delete(''); return ids;
  }

  /* ---------- 4. Questions Authoring Tool in a hidden frame ---------- */
  const groupBy = (list, key) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
  // an update's text for the Questions tool: the “id:” header line keeps the question's own ID (no new ID is reserved)
  const updText = list => list.map(q => `id: ${q.id}\n${q.text}`).join('\n---\n');
  // a sent update's fingerprint (its text and section: the same text is never sent twice) and its stems (to see it published in QMS)
  const fingerprint = q => { let h = 5381; const t = q.updTo + '\n' + noAudioTokens(q.text) + (q.audios ? '\n' + q.audios.map(a => a.script).join('\n') : ''); for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
  // v1.33.2: a question's entries in the session: one per part (BASE.01 …, its own role and notes), or the question itself
  const normQ = id => { const m = /^(\d{12})\.(\d{1,2})$/.exec(String(id || '').trim()); return m ? `${m[1]}.${String(+m[2]).padStart(2, '0')}` : String(id || '').trim(); };
  // v1.33.6 the section QMS has a question in, from the question's own record (as the move check reads it); '' if QMS doesn't know it
  const qmsSectionOf = async (id, ask = i => api(`/fetch-parent-question/${i}`, undefined, QAT)) => { const pq = await ask(id).catch(() => null); const q = pq && (pq.data && typeof pq.data === 'object' ? pq.data : pq); return q && q.section_id ? String(q.section_id) : ''; };
  const qEntries = q => q.partList ? q.partList.map(p => ({ questionId: normQ(`${q.id}.${p.part}`), role: p.role, notes: p.notes })) : [{ questionId: q.id, role: q.role, notes: q.notes }];
  const stemsOf = j => ((j && j.content && j.content.parts) || []).map(p => String(p.stem || '')).join('\n§\n');
  async function qatFrame() {
    const f = document.createElement('iframe'); f.src = '/questions-authoring-tool/'; f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:900px;';
    document.body.appendChild(f); await new Promise(r => f.onload = r);
    const w = f.contentWindow, d = () => f.contentDocument;
    for (let i = 0; i < 40 && !d().getElementById('questionInput-editor'); i++) await sleep(250);
    await sleep(800); const no = d().getElementById('restore-no-btn'); if (no && no.offsetParent) no.click();
    return { f, w, d };
  }
  const dismissRestore = async d => { const no = d.getElementById('restore-no-btn'); if (no && no.offsetParent) { no.click(); await sleep(400); return true; } return false; };
  async function qatPrepare(fr, sectionId, text, audios = null) {
    if (!audios) text = noAudioTokens(text);
    const d = fr.d(); await dismissRestore(d);
    const ed = d.getElementById('questionInput-editor'); ed.focus(); d.execCommand('selectAll');
    const dt0 = new DataTransfer(); dt0.setData('text/plain', ' '); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt0, bubbles: true, cancelable: true }));
    await sleep(300); await dismissRestore(d);
    const inp = d.getElementById('mainSectionIdInput');
    inp.value = sectionId; inp.dispatchEvent(new Event('input', { bubbles: true }));
    d.getElementById('fetchSectionBtn').click();
    const metaBox = () => (d.getElementById('sectionMetadataDisplay') || {}).innerText || '';
    for (let i = 0; i < 40 && !/\S/.test(metaBox()); i++) await sleep(250);
    await sleep(500);
    if (await dismissRestore(d)) { inp.value = sectionId; inp.dispatchEvent(new Event('input', { bubbles: true })); d.getElementById('fetchSectionBtn').click(); await sleep(2500); }
    if (!/\S/.test(metaBox())) throw new Error(`The Questions tool could not load section ${sectionId}.`);
    // English questions are written left to right (the editor starts in RTL)
    const setLtr = () => { const b = d.querySelector('button[data-action="ltr"]'); if (b) b.click(); ed.style.direction = 'ltr'; ed.style.textAlign = 'left'; };
    setLtr();
    ed.focus(); d.execCommand('selectAll');
    const dt = new DataTransfer(); dt.setData('text/plain', text); ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    await sleep(500); setLtr();
    if (getComputedStyle(ed).direction !== 'ltr') throw new Error('The Questions tool editor would not switch to left-to-right.');
    if (audios) await qatAudio(fr, audios);
    d.getElementById('smart-analyze-btn').click(); await sleep(2500);
    const chips = [...d.querySelectorAll('.preview-summary-chip')].map(c => c.innerText.trim());
    const cards = d.querySelectorAll('.question-card-head').length;
    const errors = +((chips.find(c => /error|خطأ|أخطاء/.test(c)) || '0').match(/\d+/) || [0])[0];
    return { cards, errors, chips };
  }
  // v1.22: each audio token in the editor → the Questions tool's own audio, as its Insert Audio window makes it: the script goes to
  // its Generate Audio service (POST api/generate-audio {transcript, voice, instruction}, read from the tool's code 2026-12-06),
  // then the token is selected and the tool's own insertAudioPlaceholder puts the audio there (uploaded to its temp-audio
  // store; on Create JSON / Send it becomes the QMS audio with its transcript). A generated audio is kept on the item, so a
  // Retry does not generate it again. audios: [{ n, script, name }]
  async function qatAudio(fr, audios) {
    const d = fr.d(), w = fr.w, rtm = w.richTextManager, ed = d.getElementById('questionInput-editor');
    if (!rtm || typeof rtm.insertAudioPlaceholder !== 'function') throw new Error('The Questions tool has no audio insert any more (its page changed). Nothing was generated.');
    for (const a of audios) {
      const tok = `⟦D2M-AUDIO-${a.n}⟧`, tw = d.createTreeWalker(ed, w.NodeFilter.SHOW_TEXT);
      let node; while ((node = tw.nextNode()) && !node.nodeValue.includes(tok));
      if (!node) throw new Error(`The place for the audio of ${a.name} was not found in the Questions tool editor.`);
      const segs = (a.segments && a.segments.length ? a.segments : [{ speaker: 'Speaker 1', voice: AUDIO_VOICE, transcript: a.script, name: '' }]).map(({ speaker, voice, transcript }) => ({ speaker, voice, transcript }));
      if (!a.made) {
        // as the tool's Generate Audio: one speaker → generate-audio {transcript, voice, instruction}; more → generate-multi-audio {segments, instruction}
        const r = segs.length === 1 ? await api('/generate-audio', { transcript: segs[0].transcript, voice: segs[0].voice, instruction: '' }, QAT)
          : await api('/generate-multi-audio', { segments: segs, instruction: '' }, QAT);
        if (!r || !r.audio) throw new Error(`The Questions tool's Generate Audio gave no audio for ${a.name}${r && r.error ? ` (${r.error})` : ''}.`);
        a.made = { audio: r.audio, mime: r.mimeType || 'audio/wav', url: r.url || null, transcript: r.transcript || (segs.length === 1 ? segs[0].transcript : segs.map(x => `[${x.speaker}] ${x.transcript}`).join(' ')) };
        const who = (a.segments || []).filter((x, i, all) => all.findIndex(y => y.speaker === x.speaker) === i).map(x => `${x.name || x.speaker} ${x.voice}`).join(', ') || AUDIO_VOICE;
        log(`Audio generated for ${esc(a.name)} (${esc(who)}): “${esc(a.script.length > 80 ? a.script.slice(0, 80) + '…' : a.script)}”.`, 'ok');
      }
      const i = node.nodeValue.indexOf(tok), range = d.createRange();
      range.setStart(node, i); range.setEnd(node, i + tok.length);
      const sel = w.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      rtm.generatedAudioUrl = a.made.url;
      await rtm.insertAudioPlaceholder(a.made.audio, a.made.transcript, a.made.mime, { speaker: segs.map(x => x.speaker).join(','), voice: segs.map(x => x.voice).join(',') });
    }
    const left = (ed.textContent.match(/⟦D2M-AUDIO-\d+⟧/g) || []).length, placed = ed.querySelectorAll('.audio-placeholder-wrapper audio').length;
    if (left || placed < audios.length) throw new Error(`Audio placed for ${placed} of ${audios.length} listening question(s) in the Questions tool.`);
  }
  // the audio items of a list of questions, named for the log
  const voicesText = auds => auds.map(a => `${esc(a.name)}: ${(a.segments || []).filter((x, i, all) => all.findIndex(y => y.speaker === x.speaker) === i).map(x => `${esc(x.name || x.speaker)} ${x.voice}`).join(', ') || AUDIO_VOICE}`).join('; ');
  const audioItems = (list, nameOf) => list.flatMap(q => (q.audios || []).map(a => Object.assign(a, { name: nameOf(q) })));
  // Tick "Existing assets (ID)" for questions whose @GRAPHIC_NOTE has a Pictogram/Image ID, so the tool fetches the image and skips Graphic.
  async function qatResolveIds(fr, list) {
    const d = fr.d(); const failed = [];
    const boxes = () => [...d.querySelectorAll('.resolve-assets-checkbox')];
    for (const [i, q] of list.entries()) {
      if (!q.idImages || q.toGraphic) continue;  // a picture for the graphics team: the whole question goes to Graphic, box left unticked
      const cb = boxes()[i]; if (!cb) { failed.push(q); continue; }
      if (!cb.checked) cb.click();
      let ok = false;
      for (let k = 0; k < 50; k++) { await sleep(400); const c = boxes()[i]; if (!c || !c.checked) break; if (k > 4 && !/Fetching images by ID|جاري جلب الصور/.test(d.body.innerText)) { ok = true; break; } }
      const c = boxes()[i]; if (!ok || !c || !c.checked) failed.push(q);
    }
    return failed;
  }
  // v1.17: an ordering of letters (to make a word) or of words (to make a sentence) is shown in a row; an ordering of
  // statements stays one under the other (the tool's default, vertical). Letters/words: the stem says so, or every item is one word.
  function oqHorizontal(part) {
    const txt = h => String(h == null ? '' : h).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim();
    if (/\b(letters?|words?)\b/i.test(txt(part.stem))) return true;
    const items = (part.choices || []).map(c => txt(c && typeof c === 'object' ? (c.text ?? c.value) : c));
    return items.length > 1 && items.every(c => c && !/\s/.test(c));
  }
  // Sets each such question's "Display Direction" in the Questions tool's preview (its own select, as a person would),
  // before Create JSON. → { set: [question numbers], failed: [question numbers] }
  async function qatOrderDirections(fr) {
    const d = fr.d(), app = fr.w.app, out = { set: [], failed: [] };
    if (!app || !Array.isArray(app.questions)) return out;
    const OQ = (app.QuestionType && app.QuestionType.ORDERING) || 'ordering';
    for (const [i, q] of app.questions.entries()) {
      const p = (q.parts || []).find(p => p.type === OQ);
      if (!p || !oqHorizontal(p) || p.direction === 'horizontal') continue;
      const id = String(q.metadata && q.metadata.id);
      const sel = [...d.querySelectorAll('select.oq-direction-selector')].find(s => s.dataset.questionId === id);
      if (sel) { sel.value = 'horizontal'; sel.dispatchEvent(new (d.defaultView.Event)('change', { bubbles: true })); await sleep(200); }
      const now = (q.parts || []).filter(p => p.type === OQ);
      (sel && now.every(p => p.direction === 'horizontal') ? out.set : out.failed).push(i + 1);
    }
    return out;
  }
  // logs what qatOrderDirections did (names: the questions' IDs/temporary IDs in preview order); strict → a failure stops the send
  function oqLog(r, names, strict) {
    const nm = ns => ns.map(n => esc(names[n - 1] || `#${n}`)).join(', ');
    if (r.set.length) log(`Ordering of letters/words shown in a row (horizontal): ${nm(r.set)}.`, 'ok');
    if (r.failed.length) { const m = `Could not set the ordering direction to horizontal in the Questions tool for: ${nm(r.failed)}.`; if (strict) throw new Error(m + ' Nothing was sent.'); log(m, 'err'); }
  }
  async function qatCreateJson(fr) {
    const d = fr.d(); await dismissRestore(d); d.getElementById('convert-json-btn').click();
    let ids = [];
    for (let i = 0; i < 40; i++) { await sleep(400); if (await dismissRestore(d)) d.getElementById('convert-json-btn').click(); const m = d.getElementById('jsonOutputModal'); const t = m ? m.innerText : ''; ids = [...t.matchAll(/"question_id"\s*:\s*"(\d{12})"/g)].map(x => x[1]); if (ids.length) break; }
    const c = d.getElementById('json-modal-close-btn'); if (c) c.click();
    return [...new Set(ids)];
  }
  // The Questions tool's own "Download ZIP" (after Create JSON), caught in the page (nothing is saved or sent): its "Original"
  // zips hold one folder per question, {id}/{id}.json + pictures (the layout the update tool sends; seen 2026-12-03).
  // → { id: { fileName: bytes } }
  async function qatOriginalFiles(fr) {
    const w = fr.w, d = fr.d(); await dismissRestore(d);
    const JSZip = window.JSZip; if (!JSZip) throw new Error('the zip library is not loaded (open Deck → MT again).');
    let blob = null; const oc = w.URL.createObjectURL, ac = w.HTMLAnchorElement.prototype.click;
    w.URL.createObjectURL = function (b) { if (!blob && b && typeof b.arrayBuffer === 'function') blob = b; return oc.apply(this, arguments); };
    w.HTMLAnchorElement.prototype.click = function () { if (this.download) return; return ac.apply(this, arguments); };  // no file is saved
    try { d.getElementById('downloadZipBtn').click(); for (let i = 0; i < 60 && !blob; i++) await sleep(500); }
    finally { w.URL.createObjectURL = oc; w.HTMLAnchorElement.prototype.click = ac; }
    if (!blob) throw new Error('the Questions tool did not make its ZIP (Download ZIP).');
    const out = {};
    const walk = async (bytes, depth) => {
      const z = await JSZip.loadAsync(bytes);
      for (const n of Object.keys(z.files)) {
        if (z.files[n].dir || /_CSV_/i.test(n)) continue;
        const b = await z.file(n).async('uint8array');
        if (/\.zip$/i.test(n)) { if (depth < 4) await walk(b, depth + 1); continue; }
        const m = n.match(/(?:^|\/)(\d{12})\/([^/]+)$/);
        if (m) (out[m[1]] = out[m[1]] || {})[m[2]] = b;
      }
    };
    await walk(new Uint8Array(await blob.arrayBuffer()), 0);
    return out;
  }
  // The Questions tool asks for a session tag before sending questions whose pictures go to the graphics team (v1.16): after
  // uploading them to Drive, before the QMS job, its "Add N question(s) to the Graphics sheet" form (promptForSessionTags, read
  // 2026-12-03): one .session-tag-input per language, "Add to sheet" (.session-tag-confirm), "Skip"; the tag must be in the
  // sessions sheet (its /session-tags list); a tag for another grade than the section turns the button into "Add anyway".
  // We give the deck's name (e.g. EG_G02_T1_Connect Plus_S07_Final Revision), press Add (and Add anyway once: it is this
  // session's own tag), and never press Skip (the pictures would then miss the Graphics sheet). st keeps the state across calls.
  function qatSessionTag(d, tag, st) {
    const m = d.querySelector('.session-tag-modal');
    if (!m) return st;
    const btn = m.querySelector('.session-tag-confirm'), err = (m.querySelector('.session-tag-error') || {}).textContent || '';
    if (!st.filled) {
      for (const i of m.querySelectorAll('.session-tag-input')) if (!i.value || i.dataset.lang === 'Original') {
        i.value = tag; i.dispatchEvent(new (d.defaultView.Event)('input', { bubbles: true }));  // the frame's own Event
      }
      st.filled = true;
      if (btn && !btn.disabled) { btn.click(); st.clicks = 1; } else { st.missing = err || 'the form could not load the sessions sheet'; m.remove(); }
      return st;
    }
    if (/not in the sessions sheet|مش موجود/i.test(err) || (btn && btn.disabled)) { st.missing = err.trim() || 'the form could not load the sessions sheet'; m.remove(); return st; }  // removed, never skipped: Skip would send without the Graphics sheet
    if (/different grade|لصف تاني/i.test(err) && st.clicks === 1 && btn) { btn.click(); st.clicks = 2; st.anyway = err.trim(); }
    return st;
  }
  async function qatSend(fr, tag = '') {
    const w = fr.w, d = fr.d(); let jobId = null, posted = false, answered = false; const orig = w.fetch;
    const st = {};
    // `posted` is set BEFORE the request goes out, so we always know whether a job may have been created.
    w.fetch = async function (u, o) {
      const isJob = String(u).endsWith('/qms-jobs') && o && o.method === 'POST';
      if (isJob) posted = true;
      try { const r = await orig.apply(this, arguments); if (isJob) { try { const j = await r.clone().json(); jobId = j.job_id || jobId; } catch (e) {} } return r; }
      finally { if (isJob) answered = true; }
    };
    d.getElementById('sendToQmsBtn').click();
    try {
      // did the click send anything? With pictures for the graphics team the tool first uploads them to Drive and asks for the
      // session tag, which can take minutes: wait long enough that a late send is never mistaken for "nothing sent".
      for (let i = 0; i < (tag ? 1200 : 60) && !posted; i++) {
        await sleep(500);
        if (tag && !posted) qatSessionTag(fr.d(), tag, st);
        if (st.missing) break;
      }
      for (let i = 0; i < 360 && posted && !answered; i++) await sleep(500);  // wait for the tool's answer (up to 3 min)
    } finally { w.fetch = orig; }
    if (st.missing && !posted) throw Object.assign(new Error(`The Questions tool asked for the session tag and did not accept “${tag}”: ${st.missing} Nothing was sent (its form was closed without sending). Check that the deck's name is the session's tag in the sessions sheet.`), { notPosted: true });
    if (st.filled) log(`Session tag “${esc(tag)}” given to the Questions tool for the Graphics sheet.`);
    if (st.anyway) log(`The Questions tool noted: “${esc(st.anyway)}”. “Add anyway” was pressed, since this is the session's own tag.`, 'warn');
    if (!posted) throw Object.assign(new Error(`Send to QMS did not start (the button sent nothing)${st.filled ? ' after the session tag was given' : ''}. Open the Questions tool to see why.`), { notPosted: true });
    if (!jobId) throw new Error('the questions were sent, but no QMS job ID came back, so they may or may not be in QMS. Look at the QMS Jobs page before doing anything else.');
    let job;
    for (let i = 0; i < 120; i++) { await sleep(2500); const j = await api(`/qms-jobs/${jobId}`, undefined, QAT); job = j.job; if (!j.pending && job && /completed|failed/.test(job.job_status)) break; }
    return { jobId, job };
  }

  /* ---------- 4b. move questions between sections (Full Curriculum sessions) ---------- */
  // Done exactly as the team's move tool does it (JSON Editor Tool → "QSA Section Mover", same site, the person's own sign-in):
  // the question's package (JSON + pictures) → section_id and the target section's subject/grade/country/language fields set
  // (the tool's own mapping, read 2026-12-03) → zip with one folder per question → "Send to QMS" as an update job, tool "qsa".
  // QMS then lists the job under Update Published Questions; the move happens when the person publishes it (tested 2026-12-03).
  const JET = '/questions-update-clone-convert-tool/api', JET_PAGE = '/questions-update-clone-convert-tool/qsa';
  async function jetFetch(path, init) {
    if (RUN.stop && !RUN.critical) throw stoppedHere();
    RUN.last = Date.now(); RUN.lastCall = path.split('?')[0];
    const r = await fetch(JET + path, { credentials: 'include', ...(init || {}) });
    if (r.status === 401 || r.status === 403) throw Object.assign(new Error(`the move tool (JSON Editor Tool) says you are not signed in (HTTP ${r.status}).`), { status: r.status, openUrl: JET_PAGE, openLabel: 'Open the move tool to sign in' });
    if (!r.ok) { const t = await r.text().catch(() => ''); let m = t; try { const j = JSON.parse(t); m = j.error || j.detail || t; } catch (e) {} throw Object.assign(new Error(`${path.split('?')[0]}: ${String(m || 'HTTP ' + r.status).slice(0, 200)}`), { status: r.status }); }
    return r;
  }
  async function jetEmail() {
    const j = await (await jetFetch('/auth/me')).json().catch(() => ({}));
    const em = j && j.user && j.user.email;
    if (!em) throw Object.assign(new Error('the move tool did not say who is signed in.'), { openUrl: JET_PAGE, openLabel: 'Open the move tool to sign in' });
    return em;
  }
  // the move tool's own mapping (SA in its code): section_id + the target section's details; the question's content is not touched
  function qsaApply(q, secId, s) {
    const h = { ...q }; h.section_id = secId;
    if (s.subject_id) h.subject_id = s.subject_id.toString();
    if (s.subject_name) h.subject = s.subject_name;
    if (s.subject_language_iso_code) h.language_code = s.subject_language_iso_code;
    if (s.grade_id) h.grade_id = s.grade_id.toString();
    if (s.grade_url_text) h.grade = s.grade_url_text;
    if (s.country_iso_code) h.country_code = s.country_iso_code;
    if (s.country_localization_key) h.country = s.country_localization_key;
    if (s.language_name) h.language = s.language_name;
    return h;
  }
  // moves: [{ id, to }] → { blob, ids }. Safe to repeat (reads only).
  async function qsaZip(moves) {
    const JSZip = window.JSZip;
    if (!JSZip) throw new Error('the zip library is not loaded (open Deck → MT again from the button).');
    const secs = {}, out = new JSZip();
    for (const { id, to } of moves) {
      if (!secs[to]) secs[to] = await (await jetFetch(`/section/${to}`)).json();
      if (String(secs[to].section_id || to) !== String(to)) throw new Error(`the move tool gave section ${secs[to].section_id} for ${to}.`);
      const pkg = await JSZip.loadAsync(await (await jetFetch(`/questions/package/${id}`)).arrayBuffer());
      const names = Object.keys(pkg.files).filter(n => !pkg.files[n].dir);
      const jn = names.find(n => n.split('/').pop().toLowerCase() === `${id}.json`);
      if (!jn) throw new Error(`question ${id}: its package has no ${id}.json.`);
      let data = JSON.parse(await pkg.file(jn).async('string'));
      data = Array.isArray(data) ? data.map(x => qsaApply(x, to, secs[to])) : qsaApply(data, to, secs[to]);
      const first = Array.isArray(data) ? data[0] : data;
      if (String(first.question_id) !== String(id)) throw new Error(`question ${id}: its package holds question ${first.question_id}.`);
      out.folder(id);
      out.file(`${id}/${id}.json`, JSON.stringify(data, null, 2));
      for (const n of names) if (n !== jn) out.file(`${id}/${n.split('/').pop()}`, await pkg.file(n).async('uint8array'));
    }
    return { blob: await out.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }), ids: moves.map(m => m.id) };
  }
  // Sends once. Throws { notPosted } only when the job was surely not created (the tool answered with an error).
  // tool 'qsa' = a move (QSA Section Mover), 'update' = an updated question (Update Questions); both are QMS update jobs.
  async function qsaSend(blob, ids, email, tool = 'qsa') {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*$/, '');
    const fd = new FormData();
    fd.append('zipFile', blob, tool === 'qsa' ? `qsa-${stamp}.zip` : `json-export-${stamp}.zip`); fd.append('email', email); fd.append('jobType', 'update'); fd.append('tool', tool); fd.append('questionIds', ids.join(','));
    let r;
    try { r = await fetch(JET + '/qms/jobs/update', { method: 'POST', credentials: 'include', body: fd }); }
    catch (e) { throw new Error(`the move was sent but no answer came back (${e.message}), so the job may or may not be in QMS. Look at QMS → Update Published Questions before doing anything else.`); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(`the move tool refused the move: ${j.error || 'HTTP ' + r.status}`), { notPosted: true, status: r.status });
    if (!j.job_id) throw new Error('the move was sent, but no QMS job ID came back. Look at QMS → Update Published Questions before doing anything else.');
    return j.job_id;
  }

  /* ---------- 4c. fixes of published questions, made in the session (v1.41.0) ---------- */
  // Mohamed: a word or a type noticed in the preview is fixed there. The Session tool's own calls save and send the edit
  // (question-updates, release 817); QMS publishes it; then the question's section is refreshed, so the draft and the
  // readiness check know it. Its job says “completed” while it is still unpublished, so only the question's package counts.
  // One record per question and session in this browser: saved (not sent) → sent → live (published) → done (in the session).
  function fixes(sid, save) {
    const k = `d2m-fixes:${sid}`;
    if (save) { localStorage.setItem(k, JSON.stringify(save)); return save; }  // a full storage is an error here: a fix must not be forgotten
    try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; }
  }
  function setFix(sid, qid, rec) { const f = fixes(sid); if (rec) f[qid] = { ...rec, at: Math.max(Date.now(), ((f[qid] || {}).at || 0) + 1) }; else delete f[qid]; fixes(sid, f); window.dispatchEvent(new window.Event('d2m-fixes')); return rec; }
  const updUrl = (sid, qid) => `/new-session/${sid}/question-updates${qid ? '/' + qid : ''}`;
  const loadQuestion = (sid, qid) => api(updUrl(sid, qid));
  // Saves the edit in the Session tool (not in QMS yet). Throws payload.code QUESTION_CHANGED_IN_QMS when `baseSha` is old.
  async function saveFix(sid, qid, content, baseSha) {
    const old = fixes(sid)[qid], going = old && old.state !== 'saved';
    const before = (old && old.before) || (await loadQuestion(sid, qid)).originalContent;
    const rec = { state: 'saved', content, before, baseSha, oldJobs: [...((old && old.oldJobs) || []), ...(going && old.jobId ? [old.jobId] : [])], prev: going ? { ...old, prev: undefined } : old && old.prev };
    setFix(sid, qid, rec);
    let now;
    try { await critical(() => api(updUrl(sid, qid), { content, baseSha }, SAT, 0, 'PUT')); now = await loadQuestion(sid, qid); }
    catch (e) { if (!now) setFix(sid, qid, old); throw e; }
    // the same text as in QMS: nothing to send
    return setFix(sid, qid, now.hasPending ? { ...rec, content: now.content } : rec.prev || null);
  }
  async function discardFix(sid, qid) {
    await critical(() => api(updUrl(sid, qid), undefined, SAT, 0, 'DELETE'));
    const r = fixes(sid)[qid]; setFix(sid, qid, (r && r.prev) || null);
  }
  // Export no longer waits for this fix. A saved edit is taken back; one in an update job can only be left unpublished.
  async function dropFix(sid, qid) {
    const f = fixes(sid)[qid]; if (!f) return;
    if (f.state === 'saved' && !f.inTool) try { return await discardFix(sid, qid); } catch (e) { if (e.status !== 404) throw e; }  // no longer in the session
    const p = f.prev; setFix(sid, qid, p ? { ...p, oldJobs: [...new Set([...(p.oldJobs || []), ...(f.oldJobs || []), ...(f.jobId ? [f.jobId] : [])])] } : null);
  }
  // the person has looked at what a refresh changed
  const looked = (sid, qid) => { const f = fixes(sid)[qid]; if (f) setFix(sid, qid, { ...f, damage: undefined, refreshed: true }); };
  // is the published text a fix's? Then the deck's older update job must not be asked for again
  function fixedSince(f, published) {
    if (!f) return false;
    if (f.state !== 'saved') return true;
    return f.inTool ? !!f.before && !window.D2M_QUESTION.looksSame(published, f.before) : !!f.prev && f.prev.state !== 'saved';
  }
  // edits waiting in the Session tool that were not made here: named, never sent
  async function othersPending(sid) {
    const mine = fixes(sid);
    return ((await api(updUrl(sid))).pending || []).map(p => String(p.questionId)).filter(q => !mine[q]);
  }
  // Sends these edits only: an empty list would send everybody's. → { sent: [qid], failed: [{ qid, error }] }
  async function sendFixes(sid, qids) {
    const mine = fixes(sid), ids = qids.filter(q => mine[q] && mine[q].state === 'saved' && !mine[q].inTool), out = { sent: [], failed: [] };
    if (!ids.length) throw new Error('there is no saved edit to send.');
    const back = (q, error) => { setFix(sid, q, { ...fixes(sid)[q], state: 'saved', jobId: undefined }); out.failed.push({ qid: q, error: String(error || 'QMS refused it without a reason') }); };
    const list = await api(updUrl(sid)), waiting = new Set((list.pending || []).map(p => String(p.questionId))), known = new Set((list.jobs || []).map(j => j.jobId));
    // only the text saved here is sent: not somebody else's, and not over a newer one in QMS
    for (const q of ids.slice()) {
      let no = '';
      if (waiting.has(q)) { if (!window.D2M_QUESTION.same((await loadQuestion(sid, q)).content, mine[q].content)) no = 'it was edited somewhere else after your edit. Open the question, check its text and save it again.'; }
      else try { await critical(() => api(updUrl(sid, q), { content: mine[q].content, baseSha: mine[q].baseSha }, SAT, 0, 'PUT')); }
      catch (e) { if (!e.payload || e.payload.code !== 'QUESTION_CHANGED_IN_QMS') throw e; no = 'it changed in QMS after your edit. Open the question, check its text and save it again.'; }
      if (no) { back(q, no); ids.splice(ids.indexOf(q), 1); }
    }
    if (!ids.length) return out;
    const res = await critical(async () => {
      let r;
      try { r = await api(updUrl(sid) + '/send', { questionIds: ids }); }
      catch (e) {  // no answer: the job may be there all the same
        if (e.status && !BUSY(e.status)) throw e;
        r = await api(updUrl(sid)).catch(() => ({})); r.jobs = (r.jobs || []).filter(j => !known.has(j.jobId)); if (!r.jobs.some(j => (j.questions || []).some(q => ids.includes(String(q.questionId))))) throw e;
      }
      for (const j of r.jobs || []) for (const q of j.questions || []) if (ids.includes(String(q.questionId))) {
        const id = String(q.questionId), f = fixes(sid)[id];  // edited again meanwhile (another tab): that edit is still to send
        setFix(sid, id, f && f.at === mine[id].at ? { ...f, state: 'sent', jobId: j.jobId } : { ...(f || mine[id]), oldJobs: [...((f || mine[id]).oldJobs || []), j.jobId], prev: { ...mine[id], prev: undefined, state: 'sent', jobId: j.jobId } });
      }
      return r;
    });
    for (const f of res.failed || []) { const q = String(f.questionId || f); if (ids.includes(q)) back(q, f.error || f.message); }
    for (const j of res.jobs || []) {
      const its = (j.questions || []).map(q => String(q.questionId)).filter(q => ids.includes(q)); if (!its.length) continue;
      let p = null;
      for (let k = 0; k < 100 && !(p && p.state !== 'processing'); k++) { await sleep(3000); p = await api(`${updUrl(sid)}/jobs/${j.jobId}/poll`, {}).catch(e => { if (e.status && !BUSY(e.status)) throw e; return null; }); }
      for (const q of its) {
        const s = ((p && p.questions) || []).find(x => String(x.questionId) === q) || {};
        if (s.error || s.status === 'failed' || (p && p.state === 'failed')) back(q, s.error); else { out.sent.push(q); if (p && fixes(sid)[q].state === 'sent') setFix(sid, q, { ...fixes(sid)[q], taken: true }); }
      }
    }
    for (const q of ids) if (!out.sent.includes(q) && !out.failed.some(f => f.qid === q)) back(q, 'the Session tool made no job for it');
    return out;
  }
  // the published question, from its package
  async function packageContent(qid) {
    const z = await window.JSZip.loadAsync(await (await jetFetch(`/questions/package/${qid}`, { cache: 'no-store' })).arrayBuffer());
    const n = Object.keys(z.files).find(n => n.split('/').pop() === `${qid}.json`); if (!n) throw new Error(`the package of question ${qid} has no ${qid}.json.`);
    const j = JSON.parse(await z.file(n).async('string'));
    return (Array.isArray(j) ? j[0] : j).content;
  }
  // (QMS may write the same question a little differently: the same to a reader counts too, unless the old one already was)
  async function fixLive(qid, content, before) {
    const Q = window.D2M_QUESTION, now = await packageContent(qid);
    return Q.same(now, content, { anyChoiceOrder: true }) || (!!before && Q.looksSame(now, content) && !Q.looksSame(before, content));
  }
  // fixes not finished: Export waits for them
  const openFixes = sid => Object.entries(fixes(sid)).filter(([, f]) => f.state !== 'done').map(([q]) => q);
  // the ones QMS doesn't show yet, after up to `seconds` → [{ qid, why }]
  async function waitLive(sid, qids, seconds = 180) {
    let left = qids.map(qid => ({ qid, why: '' }));
    for (let k = 0; left.length; k++) {
      const next = [];
      await Promise.all(left.map(async ({ qid }) => {
        try { const f = fixes(sid)[qid]; if (!await fixLive(qid, f.content, f.before)) next.push({ qid, why: 'it is not published in QMS yet.' }); }
        catch (e) { next.push({ qid, why: `its published version could not be read (${e.message})`, openUrl: e.openUrl, openLabel: e.openLabel }); }
      }));
      left = next; if (!left.length || k * 5 >= seconds) break;
      await sleep(5000);
    }
    return left;
  }
  const secLists = s => [s.sections || [], (s.meta && s.meta.sections) || []], wsId = x => x && x.worksheet && x.worksheet.worksheetId, WS_KEY = sid => `d2m-worksheets:${sid}`;
  const keptWorksheets = sid => { try { return JSON.parse(localStorage.getItem(WS_KEY(sid)) || 'null'); } catch (e) { return null; } };
  // remembered until they are back, also when saving them fails or the page is closed in between
  function keepWorksheets(sid, s) {
    const k = keptWorksheets(sid) || [{}, {}];
    secLists(s).forEach((l, i) => l.forEach(x => { if (wsId(x)) k[i][x.sectionId] = wsId(x); }));
    try { localStorage.setItem(WS_KEY(sid), JSON.stringify(k)); } catch (e) { /* storage blocked: only this run knows them */ }
    keepWorksheets.now = { sid, k };
  }
  async function putWorksheetsBack(sid) {
    const k = keptWorksheets(sid) || (keepWorksheets.now && keepWorksheets.now.sid === sid && keepWorksheets.now.k) || [{}, {}];
    for (let t = 0; ; t++) {
      const now = await getSession(sid); let lost = 0;
      secLists(now).forEach((l, i) => l.forEach(x => { const w = k[i][x.sectionId]; if (w && !wsId(x)) { x.worksheet = { ...(x.worksheet || {}), worksheetId: w }; lost++; } }));
      if (!lost) { try { localStorage.removeItem(WS_KEY(sid)); } catch (e) {} keepWorksheets.now = null; return now; }
      try { await critical(() => api('/new-session/save', { sessionId: sid, session: now })); }
      catch (e) { if (t >= 3 || !(BUSY(e.status) || e.status === 409)) throw new Error(`the worksheet ID of a refreshed section could not be put back (${e.message})`); await sleep(3000); }  // it may have been saved all the same: looked at again
    }
  }
  // Refresh one section from QMS. The Session tool then forgets the section's worksheet ID (seen live 2026-12-23): put back.
  // `strict`: a refresh that also moves or drops anything is an error.
  async function refreshSection(sid, sectionId, strict = false) {
    return critical(async () => {
      const was = await getSession(sid); keepWorksheets(sid, was);
      await api('/new-session/sections/refresh-from-qms', { sessionId: sid, sectionId, expectedRevision: was.revision, apply: true });
      const now = await putWorksheetsBack(sid);
      if (strict) {
        const had = secLists(was).map(l => l.filter(wsId).map(x => x.sectionId));
        const look = { 'the worksheet IDs': s => secLists(s).map((l, i) => l.filter(x => had[i].includes(x.sectionId)).map(wsId)), 'the sections': s => (s.sections || []).map(x => x.sectionId), 'the order of the slides and questions': s => (s.items || []).map(x => [x.kind, x.slideId || x.questionId, x.role, x.sectionId]) };
        const bad = Object.keys(look).filter(k => JSON.stringify(look[k](was)) !== JSON.stringify(look[k](now)));
        if (bad.length) throw Object.assign(new Error(`refreshing section ${sectionId} changed ${bad.join(' and ')}. Look at the session in the Session tool before Export.`), { damage: true });
      }
      return now;
    });
  }
  const refsOf = (s, qid) => Object.values(s.questionRefs || {}).filter(r => String(r.questionId).slice(0, 12) === qid);
  // Everything sent: published? then into the session. Safe to repeat. → { done: [qid], left: [{ qid, why }] }
  async function finishFixes(sid, seconds = 180) {
    const out = { done: [], left: [] }, all = Object.entries(fixes(sid)), ready = [];
    // an edit made while this runs is never called published: its record is no longer the one that was checked
    const seen = {}, mark = (q, change) => { const f = fixes(sid)[q]; if (!f || f.at !== seen[q].at) { if (f && !out.left.some(l => l.qid === q)) out.left.push({ qid: q, why: 'it was edited again meanwhile. That edit is not sent to QMS yet.' }); return false; } setFix(sid, q, { ...f, ...change }); seen[q] = fixes(sid)[q]; return true; };
    for (const [qid, f] of all) {
      seen[qid] = f;
      if (f.damage) out.left.push({ qid, why: f.damage });
      else if (f.inTool && f.state !== 'done') {
        try {
          const l = await loadQuestion(sid, qid);
          if (l.hasPending) out.left.push({ qid, why: 'its edit in the Session tool is not sent to QMS yet.' });
          else if (!await fixLive(qid, l.content)) out.left.push({ qid, why: 'its update from the Session tool is not published in QMS yet.' });
          else if (f.state === 'saved' && f.before && window.D2M_QUESTION.same(l.content, f.before)) out.left.push({ qid, why: 'it is not edited in the Session tool yet. If you don’t want to edit it, press Drop.' });
          else if (mark(qid, { state: 'live', content: l.content })) ready.push(qid);
        } catch (e) { out.left.push({ qid, why: `it could not be checked (${e.message})` }); }
      } else if (f.state === 'saved') out.left.push({ qid, why: 'the edit is not sent to QMS yet.' });
      else if (f.state === 'done' && (f.oldJobs || []).length) {
        try { if (!await fixLive(qid, f.content, f.before) && mark(qid, { state: 'sent' })) out.left.push({ qid, why: `QMS no longer shows this fix. An older update job (${f.oldJobs.join(', ')}) may have been published after it: edit the question again.` }); }
        catch (e) { out.left.push({ qid, why: `its published version could not be read (${e.message})` }); }
      } else if (f.state === 'live') ready.push(qid);
      else if (f.state === 'sent' && f.jobId && !f.taken) {  // the window lost the job (page reloaded, no answer): did QMS take it?
        const p = await api(`${updUrl(sid)}/jobs/${f.jobId}/poll`, {}).catch(() => null), s = ((p && p.questions) || []).find(x => String(x.questionId) === qid) || {};
        if (s.error || s.status === 'failed' || (p && p.state === 'failed')) { if (mark(qid, { state: 'saved', jobId: undefined })) out.left.push({ qid, why: `QMS did not take it: ${s.error || 'no reason given'}. The edit is kept: correct it or send it again.` }); }
        else if (p && p.state === 'completed') mark(qid, { taken: true });
      }
    }
    const sent = all.map(([q]) => q).filter(q => (fixes(sid)[q] || {}).state === 'sent' && !out.left.some(l => l.qid === q));
    const late = sent.length ? await waitLive(sid, sent, seconds) : [];
    out.left.push(...late);
    for (const q of sent) if (!late.some(l => l.qid === q) && mark(q, { state: 'live' })) ready.push(q);
    if (!ready.length) return out;
    // one refresh per section, for all its questions
    const failed = new Map(), s0 = await getSession(sid), have = new Set((s0.sections || []).map(x => String(x.sectionId))), secs = new Map();
    for (const q of ready) if (!seen[q].refreshed) for (const r of refsOf(s0, q)) if (have.has(String(r.sourceSectionId))) secs.set(String(r.sourceSectionId), [...new Set([...(secs.get(String(r.sourceSectionId)) || []), q])]);
    for (const [sec, qs] of secs) try { await refreshSection(sid, sec, true); } catch (e) { qs.forEach(q => { failed.set(q, e.message); if (e.damage) mark(q, { damage: e.message }); }); }
    await critical(async () => {
      const s = await getSession(sid); let n = partTypeFixes(s).length;
      for (const q of ready) for (const r of refsOf(s, q)) { const p = seen[q].content.parts[(r.partNumber || 1) - 1]; if (p && r.questionType && r.questionType !== p.type) { r.questionType = p.type; n++; } }
      if (n) await api('/new-session/save', { sessionId: sid, session: s });
    });
    let said = [], why = '';
    try { said = (await api(`/new-session/export-readiness?session_id=${sid}`)).blockers || []; }
    catch (e) { const p = e.payload || {}; if (!p.blockers && !p.errors && !p.error) why = `the readiness check could not be read (${e.message})`; said = [...(p.blockers || []), ...(p.errors || []), p.error].filter(Boolean); }
    said = said.map(b => typeof b === 'string' ? b : b.message || JSON.stringify(b));
    for (const q of ready) {
      const bad = failed.get(q) || why || said.find(t => t.includes(q) && /type mismatch/i.test(t));
      if (bad) out.left.push({ qid: q, why: bad }); else if (mark(q, { state: 'done', refreshed: undefined })) out.done.push(q);
    }
    return out;
  }

  /* ---------- 5. validations from the MMT tool (mmt-validate.js) ---------- */
  // The MMT tool (github.com/farouknagwa/mmt) holds the team's full validations: the deck before anything is built,
  // and the exported MT package. Its code calls Nagwa's APIs with keys; here every call it makes goes through mmtFetch,
  // which answers from the person's own signed-in tools. No keys. A call with no signed-in route is "not checked".
  // v1.42.1 Build on this PC: QMS's answer about a question is kept for the build, so the deck check, the trial XML and the package's check
  // don't each ask again (41 questions were 310 calls, one after another). null: always ask. Emptied after the question steps.
  let keptQuestions = null, keptAt = 0;
  function parentQuestion(id) {
    const ask = () => api(`/fetch-parent-question/${id}`, undefined, QAT);
    if (!keptQuestions) return ask();
    const kept = keptQuestions;
    if (!kept.has(id)) { const p = ask(); kept.set(id, p); p.catch(() => kept.delete(id)); }
    return kept.get(id);
  }
  // all of them a few at a time, before the check asks for them one by one; what fails here is asked for again by the check itself
  async function keepQuestions(items) {
    const queue = [...new Set(items.filter(i => i.kind === 'q').map(q => String(q.id || q.tmp || '')).filter(id => /^\d{12}$/.test(id)))];
    await Promise.all(Array.from({ length: 6 }, async () => { for (let id; !RUN.stop && (id = queue.shift());) await parentQuestion(id).catch(() => {}); }));
  }
  const mmtApi = { samples: {}, missing: {}, failed: {}, bad: {}, emptyLists: new Set() };
  const mmtJson = (status, body) => new Response(body === undefined ? '' : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  // Each route checks that the answer has the shape MMT reads; if not, the check is "not checked" (never a false issue).
  // A wrong shape answers 404 so MMT doesn't retry with waits; the results are then cleaned (see validatePackage / validateDeckMmt).
  async function mmtQuestion(id) {
    const own = deckStandIns.get(id);
    if (own) {
      const type = questionTypes(own), parts = questionCount([own]);
      while (type.length && type.length < parts) type.push(type[type.length - 1]);  // a part without its own type: line has the one before it
      return { q: { question_id: id, type, number_of_parts: parts, section_id: own.sec && own.sec.sectionId } };
    }
    const j = await parentQuestion(id).catch(e => { if (e.status === 404) return null; throw e; });
    const q = j && (isObj(j.data) ? j.data : j);
    if (!q || (!q.section_id && !q.type && !q.question_id)) return { notFound: true };
    const m = { ...mmtQuestionFromQat(q) };  // a copy: the answer may be kept
    if (!Array.isArray(m.type) || !m.type.length) return { bad: true, sample: j };
    const upd = deckUpdates.get(id), types = upd ? questionTypes(upd) : [];
    if (types.length === m.type.length) m.type = types;  // the types it will have once its update is published
    return { q: { question_id: id, ...m } };
  }
  // The Session tool gives the session details flat (seen 2026-12-03: grade "3", term "1", language "en", subject "English", country "eg");
  // MMT reads nested objects (grade.url_text / grade.title, term.id, language.iso_code, subject.name, country.iso_code).
  // grade_id / subject_id are the same IDs QMS uses (confirmed 2026-12-03: a Grade 3 session's subject_id 817120207197 and
  // grade_id 923158968214 are on its QMS questions too), and QMS sections give grade_url_text as the grade number ("8").
  // country.name and language.name are left out (MMT skips a comparison when one side is empty).
  function mmtMetaFromFlat(d) {
    if (!isObj(d) || isObj(d.grade)) return d;  // already nested
    const out = { ...d }, txt = v => (v === null || v === undefined ? '' : String(v).trim());
    const g = (txt(d.grade).match(/\d+/) || [])[0];
    if (g) out.grade = { title: `Grade ${parseInt(g, 10)}`, url_text: String(parseInt(g, 10)), ...(txt(d.grade_id) ? { id: txt(d.grade_id) } : {}) };
    if (txt(d.term) !== '') out.term = { id: txt(d.term) };
    if (txt(d.language)) out.language = { iso_code: txt(d.language).toLowerCase() };
    if (txt(d.subject)) out.subject = { name: txt(d.subject), ...(txt(d.subject_id) ? { id: txt(d.subject_id) } : {}) };
    if (txt(d.country)) out.country = { iso_code: txt(d.country).toLowerCase() };
    return out;
  }
  // The Questions tool's question (seen 2026-12-03): language "English" + language_code "en", country "Egypt" + country_code "eg",
  // grade "3", subject "English", number_of_parts, and the type of each part in content.parts[].type. MMT reads QMS's layout:
  // language / country as codes (compared with the package's language="en" country="eg") and a type list, one per part.
  function mmtQuestionFromQat(q) {
    if (Array.isArray(q.type)) return q;  // already QMS's layout
    const parts = q.content && Array.isArray(q.content.parts) ? [...q.content.parts].sort((a, b) => (a.n || 0) - (b.n || 0)) : [];
    const out = { ...q, type: parts.map(p => p && p.type).filter(Boolean) };
    if (q.language_code) out.language = String(q.language_code).toLowerCase();
    if (q.country_code) out.country = String(q.country_code).toLowerCase();
    if (out.number_of_parts == null && parts.length) out.number_of_parts = parts.length;
    delete out.content;  // the question text isn't needed by the checks
    return out;
  }
  const MMT_ROUTES = [
    // metasession details (MMT: admin.classes.nagwa.com/api/v1/metasessions/{id}/ → {success, data}); MMT reads nested objects (grade.url_text, language.iso_code…)
    { kind: 'metasession', re: /^https:\/\/admin\.classes\.nagwa\.com\/api\/v1\/metasessions\/(\d{12})\/?$/,
      get: async m => { const j = await api(`/session-metadata?session_id=${m[1]}`); const raw = j.adminMetadata;
        if (!raw) return { notFound: true };
        const d = mmtMetaFromFlat(raw);
        if (!isObj(d.grade) || !(isObj(d.language) || /^[a-z]{2}$/.test(String(d.language || '')))) return { bad: true, sample: d };
        return { body: { success: true, data: d }, sample: raw }; } },
    // QMS section (MMT: qms-api.nagwa.com/v1/sections/{id}) — the Questions tool's fetch-section
    { kind: 'section', re: /^https:\/\/qms-api\.nagwa\.com\/v1\/sections\/(\d{12})$/,
      get: async m => { const d = (await api(`/fetch-section/${m[1]}`, undefined, QAT)).data;
        if (!d) return { notFound: true };
        if (!Array.isArray(d.question_ids)) return { bad: true, sample: d };
        if (!d.question_ids.length) mmtApi.emptyLists.add(m[1]);  // the Questions tool gives an empty list (see mmtSectionLists)
        const own = [...deckStandIns].filter(([, q]) => q.sec && q.sec.sectionId === m[1]).map(([id]) => id);
        return { body: own.length && d.question_ids.length ? { ...d, question_ids: [...d.question_ids, ...own] } : d }; } },
    // QMS question (MMT: qms-api.nagwa.com/v1/questions/{id}) — the Questions tool's fetch-parent-question
    { kind: 'question', re: /^https:\/\/qms-api\.nagwa\.com\/v1\/questions\/(\d{12})$/,
      get: async m => { const r = await mmtQuestion(m[1]); return r.q ? { body: r.q } : r; } },
    // QMS question metadata, many at once (MMT: POST qms-api.nagwa.com/v1/questions/metadata {question_ids}) — one fetch-parent-question each
    { kind: 'questions-metadata', method: 'POST', re: /^https:\/\/qms-api\.nagwa\.com\/v1\/questions\/metadata$/,
      get: async (m, init) => { const ids = (JSON.parse(init.body || '{}').question_ids || []).map(String);
        const out = [];
        for (const id of ids) { const r = await mmtQuestion(id); if (r.bad) return r; if (r.q) out.push(r.q); }
        return { body: out }; } },
    // Never answered: 12digit.nagwa.com (MMT mints new slide IDs there while building the XML; a check must not use up IDs).
  ];
  async function mmtFetch(url, init = {}) {
    if (RUN.stop && !RUN.critical) return mmtJson(404, { error: 'stopped' });  // answer at once so MMT doesn't retry with waits
    const u = String(url), method = (init.method || 'GET').toUpperCase();
    const route = MMT_ROUTES.find(r => (r.method || 'GET') === method && r.re.test(u));
    const kind = route ? route.kind : u.replace(/^https:\/\/([^/?]+)\/(?:api\/)?(?:v1\/)?([a-z-]+(?:\/[a-z-]+)?).*$/i, '$1/$2');
    if (!route) { mmtApi.missing[kind] = (mmtApi.missing[kind] || 0) + 1; return mmtJson(404, { error: 'no signed-in route for this check yet' }); }
    if (mmtApi.bad[kind]) return mmtJson(404, { error: 'answer shape not confirmed' });
    try {
      const r = await route.get(u.match(route.re), init);
      if (r.bad) { mmtApi.bad[kind] = true; mmtApi.samples[kind] = { url: u, unexpectedShape: true, body: r.sample }; return mmtJson(404, { error: 'answer shape not confirmed' }); }
      if (r.notFound) return mmtJson(404, { error: 'not found' });
      if (!mmtApi.samples[kind]) mmtApi.samples[kind] = { url: u, body: r.sample || r.body };
      return mmtJson(200, r.body);
    } catch (e) {
      if (e.status === 404 || e instanceof Stopped) return mmtJson(404, { error: 'not found' });
      mmtApi.failed[kind] = (mmtApi.failed[kind] || 0) + 1;
      return mmtJson(e.status || 502, { error: e.message });
    }
  }
  const mmtReset = () => { mmtApi.missing = {}; mmtApi.failed = {}; mmtApi.bad = {}; mmtApi.samples = {}; mmtApi.emptyLists = new Set(); };
  const mmtUnusable = kinds => kinds.filter(k => mmtApi.bad[k] || mmtApi.failed[k] || mmtApi.missing[k]);
  // The Questions tool's section answer has an empty question_ids list even when the section has questions (seen 2026-12-03:
  // a Full Curriculum package got "16 question_id(s) used in XML but NOT in section.question_ids" for every question).
  // QMS's own answer has the full list. So for those sections each listed question is checked on its own: QMS says which
  // section a question belongs to. Real problems stay (with the same wording); false ones are removed. The other direction
  // (section questions the session doesn't use) can't be checked without the list: reported as not checked.
  const SECTION_LIST_ERR = /^\[section_id=(\d{12})\] (\d+) question_id\(s\) used in (XML|processing) but NOT in section\.question_ids: (.*)$/;
  // Full Curriculum deck check: the deck's sections (set by run before the check). A used question that QMS has in a section
  // outside them is moved into the deck's section before building (v1.14), so the deck check notes it instead of counting it.
  let deckMoveSections = null;
  // slides of questions marked question_status: update (MMT doesn't know that tag yet, commit 16e44a9 of 2026-12-03 neither)
  let deckUpdateSlides = null;
  // slides of new questions (temporary IDs like new01, created in QMS by the run)
  let deckNewSlides = null;
  // v1.37.4 MMT stops at its first look at the tags on a question_status: update slide, so its section rules (worksheet count,
  // examples, MCQ share) never ran and the check still said PASSED (EG G9 T2 S03: refused only at Export). MMT now reads a copy of
  // the deck without the question_status lines and with a 12-digit stand-in for each temporary ID; the deck itself is not changed.
  let deckStandIns = new Map();  // stand-in ID → the new question (answered from the deck, never looked up in QMS)
  let deckUpdates = new Map();   // question ID → the question with its updated text
  const questionTypes = q => [...String(q.text || '').matchAll(/^type\s*:\s*([\w-]+)/gim)].map(m => m[1].toLowerCase());
  async function deckForMmt(bytes, { layouts = false, names = new Map() } = {}) {  // for the XML made on this PC (Check deck reports as before): layouts: also without the layout: lines; names: new01 → its ID
    const JSZip = window.JSZip, standIn = new Map([...[...deckStandIns].map(([id, q]) => [q.tmp, id]), ...names]);
    if (!JSZip || (!standIn.size && !(deckUpdateSlides && deckUpdateSlides.size) && !layouts)) return bytes;
    const zip = await JSZip.loadAsync(bytes), A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
    for (const name of Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))) {
      const xml = await zip.file(name).async('string');
      if (!(layouts ? /(question_(status|id)|layout)\s*:/i : /question_(status|id)\s*:/i).test(xml.replace(/<[^>]+>/g, ''))) continue;
      const doc = new DOMParser().parseFromString(xml, 'application/xml'); let changed = false;
      for (const p of [...doc.getElementsByTagNameNS(A, 'p')]) {
        const lines = [{ br: null, ts: [] }];  // a paragraph's lines: soft breaks (a:br) split it
        for (const c of [...p.childNodes]) {
          if (c.localName === 'br') lines.push({ br: c, ts: [] });
          else if (c.localName === 'r' || c.localName === 'fld') lines[lines.length - 1].ts.push(...c.getElementsByTagNameNS(A, 't'));
        }
        for (const { br, ts } of lines) {
          const text = ts.map(t => t.textContent).join('');
          if (/^\s*question_status\s*:/i.test(text) || (layouts && /^\s*layout\s*:/i.test(text))) { ts.forEach(t => { t.textContent = ''; }); if (br) br.remove(); changed = true; continue; }
          const m = /^(\s*question_id\s*:\s*)(.+?)(\.\d{1,2})?\s*$/i.exec(text);
          if (m && standIn.has(m[2])) { ts.forEach((t, i) => { t.textContent = i ? '' : m[1] + standIn.get(m[2]) + (m[3] || ''); }); changed = true; }
        }
      }
      if (changed) zip.file(name, new XMLSerializer().serializeToString(doc));
    }
    return zip.generateAsync({ type: 'uint8array' });
  }
  // The White-Glove Queue (skipping_validations sheet): the rows that would excuse these issues, once the exception is approved
  function whiteGloveNote(errs, sid, after = '') {
    const rows = new Set();
    for (const e of errs) for (const m of String(e).matchAll(/section (\d{12}): (worksheet has \d+ question|regular section must have a worksheet|missing at least two (example|interactive_example) question)/g))
      rows.add(`${m[1]} | ${m[3] === 'example' ? 'no_examples' : m[3] ? 'no_interactive_examples' : 'free_worksheet_question_count'}`);
    if (rows.size) log(`Export will be refused for these sections. Add what is missing to the deck, or, if the exception is approved (a writing section, for example), add to <a href="https://docs.google.com/spreadsheets/d/1m-gKt3Y6ihjp9Py3GuwLfCuNq_PjUyP5IqJl3cS68Lo/edit" target="_blank" rel="noopener">The White-Glove Queue</a> (metasession_id | section_id | permission_tag): ${[...rows].map(r => `<b class="mono">${esc(sid)} | ${r}</b>`).join(' · ')}.${after}`, 'warn');
  }
  // v1.34.3 slides with a layout: line (Maria's layout tags) that the tool read as slides: MMT doesn't know the tag and reads
  // the slide_id as “new” + the layout line, so it reports the slide_id missing or malformed there (EG G6 S02 slide 11)
  let deckLayoutSlides = null;
  // MMT asks for a session duration the session details don't give; not needed for our packages (Merhan, 2026-12-03)
  const NO_DURATION = e => /^Session duration is missing from the Metasession API response/.test(String(e));
  async function mmtSectionLists(errs, moveInto = null) {
    const out = [], moved = [];
    for (const e of errs) {
      const m = SECTION_LIST_ERR.exec(String(e));
      if (!m || !mmtApi.emptyLists.has(m[1])) { out.push(e); continue; }
      const ids = [...new Set((m[4].match(/\d{12}(?:\.\d+)?/g) || []))], wrong = [];
      for (const id of ids) {
        const r = await mmtQuestion(id.split('.')[0]).catch(() => ({}));
        if (!r.q || String(r.q.section_id) !== m[1]) {
          if (moveInto && r.q && r.q.section_id && moveInto.has(m[1]) && !moveInto.has(String(r.q.section_id))) moved.push(`${id} (now in ${r.q.section_id})`);
          else wrong.push(id);
        }
      }
      if (moved.length) log(`Section ${m[1]}: ${moved.length} question(s) are in a section outside this session in QMS: ${moved.join(', ')}. Full Curriculum session: they will be moved into this section before building, so the deck check doesn't count them.`, 'warn');
      if (wrong.length) out.push(`[section_id=${m[1]}] ${wrong.length} question_id(s) used in ${m[3]} but NOT in this section in QMS (checked question by question): ${JSON.stringify(wrong)}`);
    }
    return out;
  }
  // The quality team's approved skips: the skipping_validations sheet validate_mt.py reads (session_permissions.py), read with the
  // person's Google sign-in through the extension / Tampermonkey (no keys). Kept 10 minutes. (v1.20)
  let skips = null;  // { rows, n, errors, at } or { error, at }
  function csvRows(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  async function loadSkips() {
    if (skips && skips.rows && Date.now() - skips.at < 10 * 60000) return skips;
    let r;
    if (!document.documentElement.dataset.d2mBridge) r = { ok: false, error: 'the extension / Tampermonkey bridge is not on this page' };
    else try { r = await bridgeCall('skips-fetch', {}, 120000); } catch (e) { r = { ok: false, error: /timed out/.test(e.message) ? 'no answer (update the extension / Tampermonkey script)' : e.message }; }
    if (r && r.ok) {
      const rows = csvRows(r.text || '');
      if (!rows.length || String(rows[0][0] || '').trim().toLowerCase() !== 'metasession_id') skips = { error: 'the sheet did not have its metasession_id / section_id / permission_tag columns', at: Date.now() };
      else { const p = window.MTValidate ? window.MTValidate.permissionsFromSheetRows(rows) : { errors: [] }; skips = { rows, n: rows.length - 1, errors: p.errors, at: Date.now() }; }
    } else skips = { error: (r && (r.error || (r.status && `HTTP ${r.status}`))) || 'no answer', at: Date.now() };
    return skips;
  }
  // The Graphics team's trackers (v1.34): the slides sheet (MT Sessions Figures, tab Details; v1.38.2, the team left MT Generation Session Figures) and the questions sheet's subject tabs, read with
  // the person's Google sign-in through the extension / Tampermonkey; only the rows whose Session Tag is this deck's name.
  const GFX_DONE = /^(done|pictogram done)$/i, GFX_SLIDE_DONE = /^(ready|applied)$/i;  // READY: the picture is made; APPLIED: the Session tool has put it on the slide
  const GFX_KIND = { 'slides-details': 'Slide picture', 'q-languages': 'Question', 'q-mathematics': 'Question', 'q-science': 'Question', 'q-business': 'Question', 'q-social': 'Question' };
  const tagKey = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  function graphicsRows(tabs, tag) {
    const items = [];
    for (const [k, text] of Object.entries(tabs || {})) {
      const rows = csvRows(text || ''); if (!rows.length) continue;
      const head = rows[0].map(h => String(h).replace(/\s+/g, ' ').trim().toLowerCase());
      const col = n => head.findIndex(h => h.startsWith(n));
      const slides = k === 'slides-details', cTag = col('session tag'), cSt = slides ? head.indexOf('status') : col('graphics status');
      if (cTag < 0 || cSt < 0) continue;
      // Details has two "Image ID" columns: the placeholder's (imgq_…, kept as ref), then the library ID Graphics gives it
      const ids = slides ? [[head.lastIndexOf('image id'), 'image'], [col('pictogram id'), 'pictogram']] : [[col('question id'), '']];
      const cLink = col(slides ? 'slide pdf' : 'output path'), cRef = slides ? head.indexOf('image id') : -1, cNo = slides ? col('slide number') : -1;
      for (const r of rows.slice(1)) {
        if (tagKey(r[cTag]) !== tagKey(tag)) continue;
        const cell = c => String(r[c] ?? '').trim(), status = cell(cSt), link = cell(cLink);
        const id = ids.map(([c, w]) => { const v = c === cRef ? '' : cell(c); return v ? (w ? `${w} ${v}` : v) : ''; }).filter(Boolean).join(', ') || (cell(cNo) ? `on slide ${cell(cNo)} of the session` : '');
        items.push({ kind: GFX_KIND[k], id: id || '(no ID in the row)', status, done: (slides ? GFX_SLIDE_DONE : GFX_DONE).test(status), ref: cell(cRef), link: /^https:\/\/(drive|docs)\.google\.com\//.test(link) ? link : '' });
      }
    }
    return items;
  }
  async function loadGraphics(tag) {
    if (!document.documentElement.dataset.d2mBridge) return { error: 'the extension / Tampermonkey bridge is not on this page' };
    let r;
    try { r = await bridgeCall('graphics-fetch', { tag }, 240000); } catch (e) { r = { ok: false, error: /timed out/.test(e.message) ? 'no answer (update the extension / Tampermonkey script)' : e.message }; }
    if (!r || !r.ok) return { error: (r && (r.error || (r.status && `HTTP ${r.status}`))) || 'no answer' };
    return { items: graphicsRows(r.tabs, tag), errors: r.errors || {} };
  }
  // v1.34 Graphics notify (graphics-notify/Code.gs): each Build registers its session, so the team's Chat space is told, with
  // this person's name, when the Graphics team finishes its items. Quiet when not set up; never stops a run.
  const GFX_NOTIFY_URL = 'https://script.google.com/macros/s/AKfycby7gJneOUozTQN4x6RDdfwT3lecSVpZzhanHDUyRmvX7kqa93GX2v88_-4uexnGd-zt/exec';  // the team's Graphics notify /exec URL, once deployed; or set per browser (localStorage d2m-gfx-notify-url)
  const gfxNotifyUrl = () => { try { return localStorage.getItem('d2m-gfx-notify-url') || GFX_NOTIFY_URL; } catch (e) { return GFX_NOTIFY_URL; } };
  async function watchGraphics(tag, session) {
    const url = gfxNotifyUrl();
    if (!url || !tag || !document.documentElement.dataset.d2mBridge) return;
    let r;
    try { r = await bridgeCall('writer-call', { url, payload: { action: 'watch-graphics', tag, session } }, 120000); } catch (e) { r = { ok: false, error: e.message }; }
    if (r.ok && r.data && r.data.ok) { log(`Graphics notify: the team's Chat space will be told when the Graphics team finishes items of “${esc(tag)}”.`); return; }
    if (r.needsAuth) { log(`Graphics notify needs your permission once: <a href="${esc(url)}" target="_blank" rel="noopener">open it</a>, allow, then Build or Continue again.`, 'warn'); return; }
    if (/permissions? (is|are) not sufficient|Required permissions/i.test((r.data && r.data.error) || '')) { log('Graphics notify is off: its script has lost its permission to read the Graphics sheets, so no Chat message will come for this session. This is not about your account: the script’s owner opens it at script.google.com, runs setup, and allows every permission it asks for. The build is not affected.', 'warn'); return; }
    log(`Graphics notify: this session was not registered (${esc((r.data && r.data.error) || r.error || ('HTTP ' + r.status))}). No Chat message will come for it.`, 'warn');
  }
  // v1.38.2 the Session tool can answer a send with a problem although its rows are on the sheet (G9 T2 S02, G3 T2 S01): each picture
  // still waiting is looked up there by its placeholder ID, and the ones really missing are named. The sheet is the Session tool's own
  // list, so nothing is written on it. Never stops a run.
  async function checkGraphicRows(sid, tag, slideIds, noOf) {
    const want = [];
    try {
      for (const id of slideIds) {
        const g = await api(`/new-session/slide-widget?session_id=${sid}&slide_id=${id}`);
        for (const wd of (g.widgetCanvas || {}).widgets || []) {
          const m = (wd.content || {}).metadata || {};
          if (m.sourceType === 'image_placeholder' && !m.assetResolved && !(wd.content || {}).src) want.push({ ref: String(m.placeholderId || m.sourceId || ''), source: String(m.sourceLink || '').trim(), n: noOf(id) });
        }
      }
    } catch (e) { log(`The pictures sent to Graphic could not be checked (${esc(e.message)}). Look for “${esc(tag)}” on MT Sessions Figures.`, 'warn'); return; }
    if (!want.length) return;
    const g = await loadGraphics(tag), err = g.error || (g.errors || {})['slides-details'];
    if (err) { log(`Whether the pictures reached the Graphics sheet could not be checked (${esc(err)}). Look for “${esc(tag)}” on MT Sessions Figures, tab Details.`, 'warn'); return; }
    const have = new Set(g.items.map(x => x.ref).filter(Boolean)), missing = want.filter(x => !have.has(x.ref));
    if (missing.length < want.length) log(`${want.length - missing.length} of ${want.length} picture(s) are on the Graphics sheet (MT Sessions Figures).`, 'ok');
    if (missing.length) log(`Not found under “${esc(tag)}” on the Graphics sheet (MT Sessions Figures, Details; a row with no session tag is not seen): ${missing.map(x => `slide ${esc(String(x.n || '?'))} of the deck${x.source ? `, ${esc(x.source)}` : ''}`).join(' — ')}. Check the sheet again in a few minutes; if still missing, use Graphic → Send to Graphic in the Session tool, or tell the Graphics team.`, 'warn');
  }
  async function graphicsNote(tag) {
    if (!tag) return;
    const g = await loadGraphics(tag);
    if (g.error) { log(`Graphics status: the Graphics sheets could not be read (${esc(g.error)}).`, 'warn'); return g; }
    const bad = Object.keys(g.errors);
    if (bad.length) log(`Graphics status: not read: ${bad.map(esc).join(', ')} (${esc(g.errors[bad[0]])}).`, 'warn');
    if (!g.items.length) { log(`Graphics status: no rows for “${esc(tag)}” in the Graphics sheets (slides: MT Sessions Figures, Details; questions: the subject tabs). If something was sent, check the Session Tag written there.`, 'warn'); return g; }
    const done = g.items.filter(x => x.done).length;
    log(`Graphics status for “${esc(tag)}”: <b>${done} of ${g.items.length} done</b> (slides: READY / APPLIED; questions: Done / Pictogram Done).`, done === g.items.length ? 'ok' : 'h');
    for (const x of [...g.items].sort((a, b) => a.done - b.done))
      log(`• ${x.kind} ${esc(x.id)}: <b>${esc(x.status || 'not started')}</b>${x.link ? ` · <a href="${esc(x.link)}" target="_blank" rel="noopener">${x.kind === 'Slide picture' ? 'slide' : 'output'}</a>` : ''}`, x.done ? 'ok' : undefined);
    return g;
  }
  function skipsNote(info) {
    if (!skips || skips.error) { log(`The approved skips (skipping_validations sheet) could not be read (${esc((skips && skips.error) || 'not tried')}): an issue listed here may be one the quality team has approved.`, 'warn'); return; }
    if (skips.errors.length) log(`skipping_validations sheet: ${skips.errors.map(esc).join(' ')} (the quality team's validator stops on this; here those rows are ignored).`, 'warn');
    log(`Approved skips loaded (skipping_validations sheet, ${skips.n} row(s))${!info ? '' : info.length ? `; used for this session: ${info.map(esc).join(' ')}` : '; none for this session'}.`);
  }
  function mmtSectionListNote() {
    if (mmtApi.emptyLists.size) log(`Not checked: whether section(s) ${[...mmtApi.emptyLists].join(', ')} have questions in QMS that this session doesn't use (the signed-in tools don't give a section's question list). Questions the session uses were checked one by one.`, 'warn');
  }
  function mmtApiReport() {
    const miss = Object.entries(mmtApi.missing), fail = Object.entries(mmtApi.failed), bad = Object.keys(mmtApi.bad);
    if (bad.length) log(`Not checked: the signed-in tools answered ${bad.map(esc).join(', ')} in a form the MMT checks don't read yet. Press “Copy API samples” and send them to Claude Code to connect them.`, 'warn');
    if (miss.length) log(`Not checked (no signed-in route yet): ${miss.map(([k, n]) => `${esc(k)} ×${n}`).join(', ')}.`, 'warn');
    if (fail.length) log(`Signed-in tool calls that failed: ${fail.map(([k, n]) => `${esc(k)} ×${n}`).join(', ')}.`, 'warn');
    if (Object.keys(mmtApi.samples).length) {
      const text = JSON.stringify({ mmtCommit: window.MMTValidate && window.MMTValidate.mmtCommit, samples: mmtApi.samples }, null, 1);
      const b = btn('Copy API samples (to confirm the connection)', async () => { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; });
      log('').appendChild(b);
    }
  }
  function showIssues(title, groups) {
    for (const [name, errs, kind] of groups) {
      const real = (errs || []).filter(e => e && e !== '(skipped)');
      if (!real.length) continue;
      log(`${esc(name)}:`, 'h');
      for (const e of real.slice(0, 60)) log(`• ${esc(e)}${kind !== 'warn' && window.MTValidate && window.MTValidate.isAutoFixableIssue(e) ? ' <span class="d2m-pill">auto-fixable</span>' : ''}`, kind || 'err');
      if (real.length > 60) log(`… and ${real.length - 60} more (in the CSV).`, kind || 'err');
    }
  }
  const csvLink = (fileName, rows) => {
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = 'stage,category,auto_fixable,message,suggested_action\n' + rows.map(x => [x.stage, x.category || '', x.auto_fixable ? 'yes' : 'no', x.message, x.suggested_action || ''].map(q).join(',')).join('\n');
    log(`<a download="${esc(fileName)}" href="data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + csv)}">Download the issues (CSV)</a>`);
  };

  /* ---------- v1.27: the report for the deck's writer ---------- */
  // Problems in the deck itself (not in the tool or the person's set-up), collected during a run: slide, what, what to do.
  const REPORT = [];
  const wr = (slide, what, fix) => { what = String(what).replace(/<[^>]+>/g, '').replace(/^Slide \d+:\s*/i, ''); if (!REPORT.some(r => r.what === what)) REPORT.push({ slide: slide == null || slide === '' ? '' : String(slide), what, fix: fix || '' }); };
  const slideOf = t => { const m = /\bslides?\s+(\d+)/i.exec(String(t)); return m ? m[1] : ''; };
  // the Questions tool's tags: its VALID_TAGS and the ones its parser reads (read from its code, release of 2026-12-06)
  const QAT_TAGS = ['STEM', 'CHOICES', 'ANSWER', 'GAPS', 'MATCHING_PAIRS', 'BLANK', 'STATEMENT', 'PART', 'OVERVIEW', 'TASK', 'GUIDELINES', 'PIECES', 'SOLUTION',
    'COMPLETE_IMAGE', 'POEM', 'END_POEM', 'SPLIT', 'SINGLE', 'FREE', 'TRIANGLE', 'ALTTEXT', 'GRAPHIC_NOTE', 'TASK_TARGET', 'OVERALL_TASK_INSTRUCTIONS', 'EXPLANATION'];
  const editDist = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  function tagIssues(text) {
    const out = [], seen = new Set();
    for (const m of String(text || '').matchAll(/(^|\s)@([A-Za-z_]{2,})/g)) {
      if (/^BLANK[a-z]+$/.test(m[2])) continue;  // @BLANKip is a blank followed by the letters ip
      const t = m[2].toUpperCase(); if (QAT_TAGS.includes(t) || seen.has(t)) continue; seen.add(t);
      const best = QAT_TAGS.map(k => [k, editDist(t, k)]).sort((x, y) => x[1] - y[1])[0];
      out.push({ what: `Unknown tag @${m[2]}`, fix: best && best[1] <= Math.max(2, Math.floor(t.length / 4)) ? `Did you mean @${best[0]}?` : `Use one of the Questions tool's tags (@STEM, @CHOICES, @ANSWER, …).` });
    }
    for (const m of String(text || '').matchAll(/(^|\n)[ \t]*(GRAPHIC_NOTE|ALTTEXT|STEM|CHOICES|ANSWER|GAPS|GUIDELINES|STATEMENT|MATCHING_PAIRS)\b\s*:?/g))
      out.push({ what: `Tag ${m[2]} written without its @`, fix: `Write it as @${m[2]}.` });
    return out;
  }
  function showReport(sid) {
    if (!REPORT.length) { log('Report for the deck’s writer: no problems found in the deck.', 'ok'); return; }
    const rows = [...REPORT].sort((a, b) => (+a.slide || 1e9) - (+b.slide || 1e9));
    const text = rows.map(r => `${r.slide ? `Slide ${r.slide}` : 'Whole deck'}: ${r.what}${r.fix ? ` → ${r.fix}` : ''}`).join('\n');
    log(`<div class="d2m-cp"><b>Report for the deck’s writer: ${rows.length} problem(s)</b>${rows.map(r => `<div>${r.slide ? `Slide ${esc(r.slide)}` : 'Whole deck'}: ${esc(r.what)}${r.fix ? ` <i>→ ${esc(r.fix)}</i>` : ''}</div>`).join('')}</div>`, 'warn');
    const q = v => `"${String(v).replace(/"/g, '""')}"`;
    const csv = 'slide,problem,what_to_do\n' + rows.map(r => [r.slide, r.what, r.fix].map(q).join(',')).join('\n');
    const line = log(`<a download="${esc((sid || 'deck') + '_deck_report.csv')}" href="data:text/csv;charset=utf-8,${encodeURIComponent('﻿' + csv)}">Download the report (CSV)</a> · `);
    const cb = document.createElement('a'); cb.href = '#'; cb.textContent = 'Copy as text'; cb.id = 'd2m-report-copy';
    cb.onclick = e => { e.preventDefault(); navigator.clipboard.writeText(text).then(() => { cb.textContent = 'Copied ✓'; }, () => { cb.textContent = 'Copy failed: select the lines above'; }); };
    line.appendChild(cb);
    window.__d2mReport = rows;
  }

  // 5a. the deck, before anything is built (MMT "Validate only\": tags, CSV rows, metasession, sections, QMS questions, XML)
  const questionCount = questions => questions.reduce((n, q) => n + (q.partList?.length || 1), 0);
  function worksheetCounts(questions) {
    const counts = new Map();
    for (const q of questions) {
      const sid = q.sec?.sectionId;
      if (!sid) continue;
      const parts = (q.partList || [q]).filter(p => p.role === 'practice' || p.role === 'checkpoint');
      counts.set(sid, (counts.get(sid) || 0) + parts.length);
    }
    return counts;
  }
  async function validateDeckMmt(slides, sid = '') {
    if (!window.MMTValidate) { log(`The MMT validations are not loaded. Reload the page and ${HOW} again.`, 'err'); return null; }
    if (!slides.pptx) return null;
    mmtReset();
    const line = log('Checking the deck with the MMT tool\'s rules…');
    const sk = await loadSkips();
    const r = await window.MMTValidate.validateDeck(await deckForMmt(slides.pptx), { name: slides.title || '', fetchFn: mmtFetch, permissionRows: sk.rows || null, log: (...a) => console.debug('[MMT]', ...a) });
    line.remove();
    for (const k of Object.keys(r)) if (Array.isArray(r[k])) r[k] = r[k].map(e => typeof e === 'string' ? e.replace(/\b0{9}\d{3}\b/g, id => deckStandIns.has(id) ? deckStandIns.get(id).tmp : id) : e);
    // what depends on an API answer that couldn't be used is "not checked", not an issue
    if (mmtUnusable(['questions-metadata']).length && r.missingQuestionErrors.length) {
      log(`Not checked: whether ${r.missingQuestionErrors.length} question(s) exist in QMS (and so the package XML, which MMT only builds when none are missing).`, 'warn');
      r.missingQuestionErrors = [];
    }
    // MMT reads the slides only after it has the session details: without usable details almost nothing was checked
    r.notChecked = mmtUnusable(['metasession']).length > 0;
    if (r.notChecked) {
      const dep = e => /metasession (data|API)|from API/i.test(e);
      r.sectionErrors = r.sectionErrors.filter(e => !dep(e)); r.metasessionErrors = r.metasessionErrors.filter(e => !dep(e));
      log('Not checked: the deck rules need the session details from the signed-in tools, and they could not be used (see below).', 'warn');
    }
    if (deckUpdateSlides && deckUpdateSlides.size) {
      const tagLine = e => { const m = /^Slide (\d+): (invalid question_role '[a-z_\s]+question_status:_?update'|question_id '\d{12}(?:\.\d+)?' exists but question_role is missing\.)/i.exec(String(e)); return !!m && deckUpdateSlides.has(+m[1]); };
      const n0 = r.csvErrors.length; r.csvErrors = r.csvErrors.filter(e => !tagLine(e));
      if (n0 !== r.csvErrors.length) log(`The MMT rules don't know the question_status tag yet: ${n0 - r.csvErrors.length} line(s) about it on update slide(s) ${[...deckUpdateSlides].join(', ')} are not counted.`, 'warn');
    }
    if (deckNewSlides && deckNewSlides.size) {  // MMT reads only 12-digit question_ids, so a new question's temporary ID (new01…) looks missing
      const tmpLine = e => { const m = /^(?:Slide (\d+): (?:question_role '[^']*' found but no question_id\.|No slide_id, question_id, video_id, or activity_id )|Invalid format for question_id '[^']*' on slide (\d+)\.)/.exec(String(e)); return !!m && deckNewSlides.has(+(m[1] || m[2])); };
      const n0 = r.csvErrors.length; r.csvErrors = r.csvErrors.filter(e => !tmpLine(e));
      if (n0 !== r.csvErrors.length) log(`The MMT rules only read 12-digit question IDs: ${n0 - r.csvErrors.length} line(s) about the temporary IDs of new questions (slides ${[...deckNewSlides].join(', ')}) are not counted. New questions are checked by the Questions tool's Preview instead.`, 'warn');
    }
    if (deckLayoutSlides && deckLayoutSlides.size) {
      const layLine = e => { const m = /^(?:Slide (\d+): No slide_id, question_id, video_id, or activity_id |Invalid format for slide_id '[^']*layout\s*:[^']*' on slide (\d+)\.)/.exec(String(e)); return !!m && deckLayoutSlides.has(+(m[1] || m[2])); };
      const n0 = r.csvErrors.length; r.csvErrors = r.csvErrors.filter(e => !layLine(e));
      if (n0 !== r.csvErrors.length) log(`The MMT rules don't know the layout tag: ${n0 - r.csvErrors.length} line(s) saying the slide_id is missing on slide(s) with a layout: line (${[...deckLayoutSlides].join(', ')}) are not counted. Deck → MT read slide_id on those slides.`, 'warn');
    }
    r.metasessionErrors = r.metasessionErrors.filter(e => !NO_DURATION(e));
    r.sectionErrors = await mmtSectionLists(r.sectionErrors, deckMoveSections); r.missingQuestionErrors = await mmtSectionLists(r.missingQuestionErrors, deckMoveSections);
    r.passed = ['pptxErrors', 'csvErrors', 'metasessionErrors', 'sectionErrors', 'missingQuestionErrors', 'xmlOutputErrors'].every(k => !r[k].length);
    const groups = [['Deck / slides', r.pptxErrors], ['Slide rows', r.csvErrors], ['Session details', r.metasessionErrors],
      ['Sections', r.sectionErrors], ['Questions missing in QMS', r.missingQuestionErrors], ['Package XML (as it would be built)', r.xmlOutputErrors],
      ['Sections (warnings)', r.sectionWarnings, 'warn'], ['Package XML (warnings)', r.xmlOutputWarnings, 'warn']];
    const n = groups.filter(g => g[2] !== 'warn').reduce((a, g) => a + g[1].length, 0);
    const verdict = !r.passed ? `${n} issue(s)` : r.notChecked ? 'NOT CHECKED' : 'PASSED';
    log(`Deck check (MMT rules, deck name “${esc(r.pptxName.replace(/\.pptx$/, ''))}”): ${verdict}`, !r.passed ? 'err' : r.notChecked ? 'warn' : 'ok');
    showIssues('deck', groups);
    whiteGloveNote([...r.csvErrors, ...r.sectionErrors, ...r.xmlOutputErrors], r.metasessionId || sid, ' This check reads the sheet again after 10 minutes, or when the page is reloaded.');
    mmtSectionListNote(); mmtApiReport(); skipsNote();
    const rows = groups.flatMap(([stage, errs, kind]) => errs.map(m => ({ stage: stage + (kind ? ' (warning)' : ''), message: m })));
    if (rows.length) csvLink(`${r.metasessionId || 'deck'}_deck_check.csv`, rows);
    return r;
  }

  // 5b. the exported MT package (MMT "MT Validation" = validate_mt.py all, with the API steps through mmtFetch)
  async function validatePackage(bytes, sessionId) {
    if (!window.MMTValidate && !window.MTValidate) { log(`The validator is not loaded. Reload the page and ${HOW} again.`, 'err'); return null; }
    const line = log('Validating the MT package…');
    mmtReset();
    const sk = await loadSkips(), permissionRows = sk.rows || null;
    let r;
    if (window.MMTValidate) {
      r = await window.MMTValidate.validateMtZip(bytes, { sessionId, fetchFn: mmtFetch, permissionRows });
      const unusable = mmtUnusable(['metasession', 'section', 'question']);
      if (unusable.length) {  // results built on unusable answers would show false issues: run the offline checks only
        r = await window.MMTValidate.validateMtZip(bytes, { sessionId, fetchFn: null, permissionRows });
        r.notChecked = true;
        log(`API checks not run (${unusable.map(esc).join(', ')} not usable yet): season, section API, Rule 40/60 and question API checks are “not checked”.`, 'warn');
      } else if (mmtApi.emptyLists.size) {
        const steps = [];
        for (const [name, errs] of (r.steps || [])) { const fixed = await mmtSectionLists(errs); if (fixed.length) steps.push([name, fixed]); }
        r.steps = steps; r.errors = await mmtSectionLists(r.errors || []);
        if (!r.errors.length) r.status = 'valid';
      }
      if (r.errors && r.errors.some(NO_DURATION)) {
        r.errors = r.errors.filter(e => !NO_DURATION(e)); r.steps = (r.steps || []).map(([n, errs]) => [n, errs.filter(e => !NO_DURATION(e))]).filter(([, errs]) => errs.length);
        if (!r.errors.length) r.status = 'valid';
      }
    }
    // Deck → MT's own port of validate_mt.py (offline checks) is still run: it catches an empty .mp4, which MMT misses
    const own = window.MTValidate ? await window.MTValidate.validateMtZip(bytes, { sessionId, api: null, permissionsByMeta: permissionRows ? window.MTValidate.permissionsFromSheetRows(permissionRows).byMeta : null }) : null;
    if (!r) r = own;
    else if (own) {
      const extra = own.errors.filter(e => !r.errors.includes(e) && !/^XML is not well-formed/.test(e) && !/question_id 'None'/.test(e));
      if (extra.length) { r.steps.push(['Deck → MT own check', extra]); r.errors.push(...extra); r.status = 'invalid'; }
    }
    line.remove();
    // a package that can't be opened at all (not a zip, XML missing or broken) has errors but no steps: show them as one
    if (!(r.steps || []).length && (r.errors || []).length) r.steps = [['Package', r.errors.slice()]];
    const rows = window.MTValidate ? window.MTValidate.issueRows(r) : r.errors.map(m => ({ stage: '', message: m }));
    log(`Validation of ${esc(r.session_id || 'package')}: ${r.status === 'valid' ? 'VALID' : `INVALID, ${rows.length} issue(s)`} · PDF pages ${r.expected_pages ?? '?'} expected / ${r.actual_pages ?? '?'} found`, r.status === 'valid' ? 'ok' : 'err');
    showIssues('package', r.steps.map(([name, errs]) => [name, errs]));
    if (window.MMTValidate) { mmtSectionListNote(); mmtApiReport(); }
    skipsNote(r.permission_info || (own && own.permission_info) || []);
    if (rows.length) csvLink(`${r.session_id || 'mt'}_validation.csv`, rows);
    return r;
  }
  $('d2m-val').onclick = () => $('d2m-val-file').click();
  $('d2m-val-file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    logEl.innerHTML = ''; $('d2m-actions').innerHTML = '';
    const m = f.name.match(/(\d{12})/);
    ui.busy(true); ui.stage('validate'); ui.status('running', 'Validating');
    let ok = true;
    try { await validatePackage(new Uint8Array(await f.arrayBuffer()), m ? m[1] : ''); }
    catch (err) { ok = false; log(esc(err.message), 'err'); console.error(err); }
    finally { ui.busy(false); ui.stage(ok ? 'done' : 'validate'); ui.status(ok ? 'done' : 'error', ok ? 'Validated' : 'Error'); }
  };

  /* ---------- 6. check & edit slides (v1.19) ---------- */
  // A window over the Session tool: the open session's slides with their compiled previews; Edit opens a slide.
  // Card slides (absolute): drag, resize, edit text (bold / italic), add or delete text boxes. One-column slides:
  // edit the text. Save writes the code with the same writer as the build (absoluteTex / flowTex), compiles it for
  // real, and saves only if that worked; the slide as it was is kept so "Undo save" can put it back.
  // Pictures can be moved, resized and changed for another (v1.39.0), not added, deleted or reordered: the server numbers picture files by their
  // order in the slide, and a new order can copy one picture over another.
  const REVIEW_CSS = `
#d2m-rv .bar2[hidden]{display:none!important}
#d2m-rv{position:fixed;inset:0;background:rgba(15,23,42,.55);display:flex;align-items:stretch;justify-content:center;padding:18px;z-index:2;font:13px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--text)}
#d2m-rv .win{background:var(--bg);border-radius:16px;display:flex;flex-direction:column;width:min(1400px,100%);overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35)}
#d2m-rv .top{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--accent);color:#fff}
#d2m-rv .top b{flex:1;font-size:14px}
#d2m-rv .main{display:flex;flex:1;min-height:0}
#d2m-rv .list{width:230px;overflow:auto;border-right:1px solid var(--line);padding:10px;display:flex;flex-direction:column;gap:10px;background:var(--soft)}
#d2m-rv .item{border:2px solid transparent;border-radius:10px;padding:6px;background:var(--bg);cursor:pointer}
#d2m-rv .item.on{border-color:var(--accent)}#d2m-rv .item img{width:100%;border-radius:6px;display:block;background:#fff}
#d2m-rv .item .cap{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin-top:4px}
#d2m-rv .ed{flex:1;display:flex;flex-direction:column;min-width:0;overflow:auto}
#d2m-rv .bar2{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line)}
#d2m-rv .bar2 button{border:0;border-radius:8px;padding:6px 10px;font:inherit;font-weight:600;cursor:pointer;background:var(--soft);color:var(--text)}
#d2m-rv .bar2 button:disabled{opacity:.4;cursor:not-allowed}
#d2m-rv .bar2 .go{background:var(--accent);color:#fff}
#d2m-rv .bar2 .msg{flex:1;min-width:200px;font-size:12px;color:var(--muted)}
#d2m-rv .stage{display:flex;gap:14px;padding:12px;flex-wrap:wrap;align-items:flex-start}
#d2m-rv .canvas{position:relative;width:min(820px,100%);aspect-ratio:16/9;background:#fff;box-shadow:0 0 0 1px #cbd5e1;overflow:visible;flex:none;color:#111;font-family:"Comic Sans MS","Segoe Print",system-ui,sans-serif}
#d2m-rv .w{position:absolute;box-sizing:border-box;cursor:move}
#d2m-rv .w.sel{outline:2px solid #6366f1;outline-offset:1px}
#d2m-rv .w img{width:100%;height:100%;object-fit:contain;pointer-events:none;display:block}
#d2m-rv .w .ph{width:100%;height:100%;border:1px dashed #94a3b8;display:grid;place-items:center;font-size:11px;color:#64748b}
#d2m-rv .w .tx{width:100%;height:100%;overflow:visible;outline:0;display:flex;flex-direction:column}
#d2m-rv .w .tx p{margin:0}#d2m-rv .w .tx [data-d2m-nowrap]{white-space:nowrap}#d2m-rv .w .tx[contenteditable=true]{cursor:text;background:rgba(99,102,241,.06)}
#d2m-rv .w .h{position:absolute;right:-6px;bottom:-6px;width:12px;height:12px;background:#6366f1;border-radius:3px;cursor:nwse-resize;display:none}
#d2m-rv .w.sel .h{display:block}
#d2m-rv .flow{width:min(820px,100%);display:flex;flex-direction:column;gap:8px}
#d2m-rv .flow .tx{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:#fff;color:#111;outline:0}
#d2m-rv .flow .tx:focus{border-color:#6366f1}#d2m-rv .flow .tx p{margin:0}
#d2m-rv .pv{width:min(420px,100%)}#d2m-rv .pv img{width:100%;border-radius:8px;box-shadow:0 0 0 1px #cbd5e1;background:#fff}
#d2m-rv .pv .lbl{margin:4px 0}
#d2m-rv .rv-code{flex:1 1 480px;min-width:0;display:flex;flex-direction:column;gap:6px}#d2m-rv .rv-code .lbl{font-size:12px;color:var(--muted)}
#d2m-rv #rv-code{width:100%;min-height:380px;padding:10px 12px;font:12.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;resize:vertical;white-space:pre;overflow:auto}
#d2m-rv .err{color:#b91c1c;white-space:pre-wrap;font-size:12px}
#d2m-rv .lowbar{margin:8px 12px 0;padding:8px 10px;border-radius:8px;background:#e0f2fe;color:#075985;font-size:12px}#d2m-rv .lowbar button{margin-left:8px;border:0;border-radius:6px;padding:4px 8px;background:#0284c7;color:#fff;font-weight:600;cursor:pointer}
#d2m-rv .sw{display:inline-flex;gap:3px;align-items:center}#d2m-rv .bar2 .swb{width:16px;height:16px;padding:0;border-radius:50%;box-shadow:0 0 0 1px #cbd5e1}
#d2m-rv .w.locked{cursor:not-allowed}#d2m-rv .w.locked::after{content:"🔒";position:absolute;right:2px;top:2px;font-size:11px}
#d2m-rv .guide{position:absolute;pointer-events:none;z-index:9999}#d2m-rv .guide.x{top:0;bottom:0;width:0;border-left:1px dashed #db2777}#d2m-rv .guide.y{left:0;right:0;height:0;border-top:1px dashed #db2777}
#d2m-rv .marq{position:absolute;border:1px solid #6366f1;background:rgba(99,102,241,.08);pointer-events:none;z-index:9998}
#d2m-rv .arr{flex-wrap:wrap;gap:4px;align-items:center}#d2m-rv .arr .lbl{font-size:12px;color:#64748b;margin-right:2px}#d2m-rv .arr .sep{width:1px;align-self:stretch;background:#e2e8f0;margin:0 4px}`;
  const assetUrl = (p, v) => `${location.origin}${SAT}/asset?path=${encodeURIComponent(p)}&v=${encodeURIComponent(v || Date.now())}`;
  const openSessionId = () => { try { return localStorage.getItem('session-builder.last-active-session-id') || ''; } catch (e) { return ''; } };
  // the slide's stored code with a new body (the header — grade, language, session — stays as the tool wrote it)
  function withBody(tex, body) {
    const m = /\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{/.exec(tex || ''), end = (tex || '').lastIndexOf('\\end{document}');
    if (!m || end < 0) return null;
    const close = tex.lastIndexOf('}', end);
    return tex.slice(0, m.index + m[0].length) + '\n\n' + body + '\n\n    ' + tex.slice(close);
  }
  // one-column slides: the widgets top to bottom, written the way the Session tool writes them (no TeX override).
  // Tables are not edited in the window: each one keeps its code from the stored slide (the tool's own table style).
  const storedTables = tex => (tex || '').match(/\\vspace\*\{10pt\}\n\n\\par\\vskip0pt\n\{\\renewcommand[\s\S]*?\\end\{tabular\}\}/g) || [];
  function flowTex(widgets, storedTex) {
    const doc = html => new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
    const out = [], tables = storedTables(storedTex);
    for (const w of [...widgets].filter(w => w.visible !== false).sort((a, b) => a.position.y - b.position.y || a.zIndex - b.zIndex)) {
      if (w.type === 'image') {
        const src = (w.content && w.content.src) || '', wv = ((w.content.metadata || {}).widthValue || 60) / 100;
        out.push(src ? `\\begin{center}\n  \\includegraphics[width=${wv.toFixed(3)}\\linewidth]{${src.split('/').pop()}}\n\\end{center}`
          : `\\begin{center}\n  \\fbox{\\parbox{${wv.toFixed(3)}\\linewidth}{\\centering\\includegraphics[width=0.55\\linewidth]{nagwalogo.png}}}\n\\end{center}`);
        continue;
      }
      const body = doc(w.content && w.content.html);
      if (w.type === 'table') { const kept = tables.shift(); if (kept) { out.push(kept); continue; } const t = tableFromHtml(body); if (t) out.push(`\\vspace*{10pt}\n\n\\par\\vskip0pt\n${t}`); continue; }
      const parts = [];
      for (const el of body.children) {
        if (el.tagName === 'UL' || el.tagName === 'OL') {
          const env = el.tagName === 'UL' ? 'itemize' : 'enumerate';
          parts.push(`\\begin{${env}}\n${[...el.children].map(li => `\\item${env === 'itemize' ? '[\\bullet]' : ''} ${inlineTex(li).trim()}`).join('\n')}\n\\end{${env}}`);
        } else { const t = inlineTex(el).trim(); if (t) parts.push(t); }
      }
      // as the Session tool writes it: a list sits right under the line before it, other parts have a blank line between
      if (parts.length) out.push(parts.reduce((a, p) => a + (/^\\begin\{(itemize|enumerate)\}/.test(p) ? '\n' : '\n\n') + p));
    }
    return out.join('\n\n');
  }
  const REVIEW = { el: null };
  // v1.31.3 (Mohamed): the session to check is the one Deck → MT is building or last built here (an unfinished run of the last
  // 12 h, e.g. waiting for Graphic after a reload), else the one the Session tool's page last had open (builds never open it)
  function reviewSessionId() {
    if (/^\d{12}$/.test(String(RUN.sid || ''))) return String(RUN.sid);
    const recent = Object.entries(runsGet()).filter(([id, r]) => /^\d{12}$/.test(id) && !r.exported && !r.cleared && Date.now() - (r.at || 0) < 12 * 3600000).sort((x, y) => y[1].at - x[1].at)[0];
    return recent ? recent[0] : openSessionId();
  }
  /* ---------- questions in Check & edit slides (v1.41.0) ---------- */
  const QUESTION_CSS = `#d2m-rv .item .qbox{background:#fff;color:#111;border-radius:6px;padding:8px;font-size:11px;line-height:1.35;min-height:34px}#d2m-rv .item .badge:empty{display:none}
#d2m-rv .item .badge{display:inline-block;margin-top:4px;border-radius:5px;padding:1px 6px;font-size:10.5px;font-weight:600;background:#fef3c7;color:#92400e}#d2m-rv .item .badge.done{background:#dcfce7;color:#166534}
#d2m-rv #rv-fixbar{padding:8px 14px;border-bottom:1px solid var(--line);background:#fffbeb;color:#422006;display:flex;flex-direction:column;gap:6px;max-height:40%;overflow:auto}#d2m-rv #rv-fixbar[hidden]{display:none}
#d2m-rv #rv-fixbar .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#d2m-rv #rv-fixbar .bad{color:#b91c1c}#d2m-rv #rv-fixbar button,#d2m-rv .qform button{border:1px solid #cbd5e1;border-radius:7px;background:#fff;color:#111;padding:5px 10px;font:inherit;cursor:pointer}
#d2m-rv #rv-fixbar button.go,#d2m-rv .qform button.go{background:#4f46e5;border-color:#4f46e5;color:#fff;font-weight:600}#d2m-rv .qform button:disabled{opacity:.45;cursor:not-allowed}
#d2m-rv .qform{flex:1 1 460px;min-width:0;display:flex;flex-direction:column;gap:10px}#d2m-rv .qform .note{font-size:12px;color:var(--muted)}#d2m-rv .qform .warnline{font-size:12px;background:#fef3c7;color:#78350f;border-radius:7px;padding:6px 9px}
#d2m-rv .q-part,#d2m-rv .q-passage{border:1px solid var(--line);border-radius:10px;background:#fff;color:#111;padding:10px 12px;display:flex;flex-direction:column;gap:8px}#d2m-rv .q-part .q-head{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#d2m-rv .q-part label,#d2m-rv .q-part .lbl,#d2m-rv .q-passage .lbl{font-size:11.5px;color:#64748b}#d2m-rv .qform select,#d2m-rv .qform textarea{font:inherit;color:#111;background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:5px 8px}
#d2m-rv .qform textarea{width:100%;box-sizing:border-box;resize:vertical}#d2m-rv .qform input[type=radio],#d2m-rv .qform input[type=checkbox]{width:16px;height:16px;flex:none;margin:7px 0 0;accent-color:#4f46e5}#d2m-rv .qform select{width:auto}#d2m-rv .q-row input{margin:0!important}
#d2m-rv .q-field{display:flex;gap:8px;align-items:flex-start}#d2m-rv .q-field .q-txt{flex:1;border:1px dashed #cbd5e1;border-radius:7px;padding:5px 8px;line-height:1.55}#d2m-rv .q-field .q-txt p{margin:0 0 .3em}#d2m-rv .q-field .q-txt p:last-child{margin:0}
#d2m-rv .q-seg{white-space:pre-wrap;outline:0;border-radius:3px}#d2m-rv .q-seg[contenteditable]:hover{background:#eef2ff}#d2m-rv .q-seg[contenteditable]:focus{background:#e0e7ff}#d2m-rv .q-seg:empty{display:inline-block;min-width:2em;background:#eef2ff}
#d2m-rv .bl{display:inline-block;min-width:3.2em;border-bottom:1.5px solid #111;height:1em;vertical-align:baseline}#d2m-rv .q-field img{max-width:180px;max-height:120px;vertical-align:middle}#d2m-rv .q-row{display:flex;gap:8px;align-items:center}
#d2m-rv .q-see{flex:1 1 360px;min-width:300px}#d2m-rv .q-see iframe{width:100%;height:460px;border:1px solid var(--line);border-radius:8px;background:#fff}#d2m-rv #q-problems:empty{display:none}`;
  const ROLE = r => ({ example: 'Example', interactive_example: 'Interactive Example', practice: 'Practice', checkpoint: 'Checkpoint' })[String(r || '').toLowerCase()] || 'Question';
  const FIX_LABEL = f => !f ? '' : f.inTool && f.state !== 'done' ? 'Edited in the Session tool' : ({ saved: 'Edited, not sent', sent: 'Not published yet', live: 'Not in the session yet', done: 'In the session' })[f.state] || '';
  // Where the question form and its bar read, keep and send an edit: the Session tool's own question update (here), or a build on this PC (pcStore)
  const sessionStore = sid => ({
    sid, all: () => fixes(sid), load: qid => loadQuestion(sid, qid), save: (qid, content, sha) => saveFix(sid, qid, content, sha), discard: qid => discardFix(sid, qid), drop: qid => dropFix(sid, qid),
    send: ids => sendFixes(sid, ids), finish: () => finishFixes(sid), others: () => othersPending(sid).catch(() => []), src: (qid, n) => `${SAT}${updUrl(sid, qid)}/assets/${encodeURIComponent(n)}`, canPublish, say: t => t,
  });
  const typeName = t => (window.D2M_QUESTION && window.D2M_QUESTION.NAMES[t]) || t || '';
  const JOB_URL = j => `https://qms.nagwa.com/questions/update/questions/${j}`;
  // the bar above the slides: send, publish, bring into the session, and what to correct in the deck
  function fixBar(store, bar, changed) {
    const auto = () => store.canPublish() && !(store.deckList && (BATCH.building || BATCH_FRAME));  // Tampermonkey publishes one job at a time, and a deck of the batch may be at it
    let note = '', bad = false, mode = '', others = [];
    const mono = l => l.map(q => `<span class="mono">${esc(q)}</span>`).join(', '), many = (n, w) => `${n} ${w}${n === 1 ? '' : /x$/.test(w) ? 'es' : 's'}`;
    const S = store.say, say = (t, b = false) => { note = S(t); bad = b; };
    const why = l => l.map(x => `Question ${x.qid}: ${x.why || x.error}`).join('\n');
    const run = async (text, fn) => { if (store.busy && store.busy()) { say('The files are being made: wait until they are ready.', true); return draw(); } mode = 'busy'; REVIEW.busy = true; say(text); draw(); try { await fn(); } catch (e) { say(e.message, true); } mode = ''; REVIEW.busy = false; draw(); changed(); };
    const finish = async () => { say('Checking QMS, then bringing the fix into the session. After Publish this can take a few minutes…'); draw(); const r = await store.finish(); if (r.left.length) say(why(r.left), true); else say(`${many(r.done.length, 'fix')} published and in the session.`); };
    function draw() {
      const all = Object.entries(store.all()), saved = all.filter(([, f]) => f.state === 'saved' && !f.inTool), wait = all.filter(([, f]) => f.state !== 'done' && (f.inTool || f.state !== 'saved'));
      const jobs = [...new Set(wait.map(([, f]) => f.state === 'sent' && f.jobId).filter(Boolean))], lost = all.filter(([, f]) => f.state === 'sending').map(([q]) => q), shown = store.deckList ? [] : all.filter(([, f]) => f.state !== 'saved' && f.before && f.content), older = [...new Set(all.flatMap(([, f]) => f.state === 'done' ? [] : f.oldJobs || []))];
      bar.hidden = !all.length && !note;
      bar.innerHTML = (note ? `<div class="${bad ? 'bad' : ''}" id="qf-msg" style="white-space:pre-wrap">${esc(note)}</div>` : '') + (mode === 'busy' ? '' : mode === 'ask'
        ? `<div>Send ${many(saved.length, 'question update')} to QMS (${mono(saved.map(([q]) => q))})? Once published, ${saved.length === 1 ? 'it replaces the question' : 'they replace the questions'} in every session that uses ${saved.length === 1 ? 'it' : 'them'}.${others.length ? ` Also waiting in the Session tool, edited elsewhere and not sent now: ${mono(others)}.` : ''}</div><div class="row"><button class="go" id="qf-yes">Send to QMS</button><button id="qf-no">Not now</button></div>`
        : (saved.length ? `<div class="row"><button class="go" id="qf-send">Send ${many(saved.length, 'fix')} to QMS</button><span>${mono(saved.map(([q]) => q))}: ${S(`edited, not sent. Export waits for ${saved.length === 1 ? 'it' : 'them'}.`)}</span></div>` : '')
        + (wait.length ? `<div class="row"><span>${mono(wait.map(([q]) => q))}: ${wait.every(([, f]) => f.inTool) ? 'edited in the Session tool. Send and publish it there' : wait.every(([, f]) => f.state === 'live') ? S('published, not in the session yet') : 'sent to QMS, not published yet'}. ${S(`Export waits for ${wait.length === 1 ? 'it' : 'them'}.`)}</span>${auto() && jobs.length ? '<button class="go" id="qf-auto">Publish for me</button>' : ''}${jobs.length ? `<button id="qf-open">Open the update job${jobs.length > 1 ? 's' : ''} in QMS</button>` : ''}<button id="qf-did"${auto() && jobs.length ? '' : ' class="go"'}>${wait.every(([, f]) => f.state === 'live') ? S('Bring into the session') : 'I published it'}</button></div>` : '')
        + (lost.length ? `<div class="row"><span class="bad">${mono(lost)}: sent, but no answer came back. Look in QMS → Update Published Questions. If the update is there, publish it, then press “I published it”.</span><button id="qf-lost">It is not there</button></div>` : '')
        + (all.some(([, f]) => f.damage) ? `<div class="row"><button id="qf-looked">I checked the session, it is right</button></div>` : '')
        + (all.some(([, f]) => f.state !== 'done') ? `<div class="row">${all.filter(([, f]) => f.state !== 'done').map(([q]) => `<button data-drop="${esc(q)}" title="${S('Export no longer waits for this fix')}">Drop ${esc(q)}</button>`).join('')}</div>` : '')
        + (older.length ? `<div class="bad">Don’t publish update job ${older.map(esc).join(', ')}: a later fix replaces it.</div>` : '')
        + (shown.length ? `<details id="qf-deck"><summary>Correct the deck too (${shown.length})</summary><div>If the deck is not corrected, building it again can bring the old text back.</div><pre style="white-space:pre-wrap;margin:6px 0;font:inherit"></pre><button id="qf-copy">Copy for the deck</button></details>` : ''));
      const on = (id, f) => { const b = bar.querySelector(id); if (b) b.onclick = f; };
      if (shown.length && bar.querySelector('#qf-deck')) {
        const t = shown.map(([q, f]) => `Question ${q}\n` + window.D2M_QUESTION.changes(f.before, f.content).map(c => `  ${c.where}\n    was: ${c.from}\n    now: ${c.to}`).join('\n')).join('\n\n');
        bar.querySelector('#qf-deck pre').textContent = t;
        on('#qf-copy', e => navigator.clipboard.writeText(t).then(() => { e.target.textContent = 'Copied'; }, () => { e.target.textContent = 'Copy failed: select the text'; }));
      }
      on('#qf-send', async () => { say(''); others = await store.others(); mode = 'ask'; draw(); });
      on('#qf-looked', () => run('Checking QMS…', async () => { for (const [q, f] of all) if (f.damage) looked(sid, q); await finish(); }));
      bar.querySelectorAll('[data-drop]').forEach(b => { b.onclick = () => {
        const id = b.dataset.drop, f = store.all()[id]; if (!f) return draw();
        const t = f.inTool ? 'If you edited it in the Session tool, that edit stays there.' : f.state === 'saved' ? 'Your edit is removed, and the question stays as QMS has it.' : f.state === 'live' ? 'It is already published in QMS, but this session may not have it.' : `Don’t publish update job ${f.jobId || ''} in QMS: it would still change the question.`;
        if (confirm(S(`Drop the fix of question ${id}? Export no longer waits for it. ${t}`))) run('Dropping the fix…', async () => { await store.drop(id); say(''); });
      }; });
      on('#qf-no', () => { mode = ''; draw(); });
      on('#qf-yes', () => run('Sending to QMS…', async () => {
        const r = await store.send(saved.map(([q]) => q));
        if (r.failed.length) say(`QMS did not take ${many(r.failed.length, 'fix')}; the edit is kept.\n${why(r.failed)}`, true); else say(`${many(r.sent.length, 'fix')} sent to QMS. Publish now.`);
      }));
      on('#qf-open', () => jobs.forEach(j => window.open(JOB_URL(j), '_blank')));
      on('#qf-auto', () => run('Publishing in QMS…', async () => {
        for (const j of jobs) {
          if (store.beforePublish) await store.beforePublish(wait.filter(([, f]) => f.jobId === j).map(([q]) => q));
          const r = await critical(() => qmsPublish(j, wait.filter(([, f]) => f.jobId === j).map(([q]) => q)));
          if (!r.ok) throw new Error(`Publishing update job ${j} did not work: ${r.error} Publish it yourself in QMS, then press “I published it”.`);
        }
        await finish();
      }));
      on('#qf-lost', () => { lost.forEach(store.lost); say(''); changed(); draw(); });
      on('#qf-did', () => run('Checking QMS…', finish));
    }
    draw();
    return { draw: () => { if (!mode) draw(); }, clear: () => { if (!mode) { say(''); draw(); } } };
  }
  // One question: its texts typed in place, or, for another type, that type's boxes. Saved in the Session tool; sent from the bar.
  async function questionEditor(ctx) {
    const { store, qid, sess, changed } = ctx, sid = store.sid, Q = window.D2M_QUESTION, el = REVIEW.el, ed = el.querySelector('#rv-ed'), turn = REVIEW.turn;
    REVIEW.unsaved = null;
    ed.innerHTML = '<div class="stage"><div class="hint">Loading the question…</div></div>';
    let g = null, why = '';
    try { g = await store.load(qid); why = Q.cannotEdit(g.content); } catch (e) { why = e.message; }
    const page = store.page && g ? await store.page(qid, g.originalContent).catch(() => '') : '';
    if (REVIEW.el !== el || REVIEW.turn !== turn) return;  // another one was opened meanwhile
    const rec = store.all()[qid], see = `<div class="q-see"><div class="lbl">As QMS has it now</div><iframe title="Question ${qid}" src="${SAT}/questions/${qid}/preview?t=${Date.now()}"${page ? ` srcdoc="${esc(page).replace(/"/g, '&quot;')}"` : ''}></iframe></div>`;
    if (why) {
      ed.innerHTML = `<div class="stage"><div class="qform"><div class="err">This question can’t be edited here: ${esc(why)}.</div>${store.elsewhere ? `<div class="note">${store.elsewhere}</div>` : rec && rec.inTool && rec.state !== 'done' ? '<div class="note">Edit it in the Session tool, send it and publish it there. Export waits until the change is in the session.</div><div><button id="q-drop">I didn’t edit it</button></div>' : '<div class="note">Edit it in the Session tool instead (Edit question). Press this first, so Export waits until the change is in the session.</div><div><button class="go" id="q-tool">Edit this one in the Session tool</button></div>'}</div>${see}</div>`;
      const t = ed.querySelector('#q-tool'), d = ed.querySelector('#q-drop');
      if (t) t.onclick = () => { setFix(sid, qid, { state: 'saved', inTool: true, before: g && g.originalContent }); changed(); questionEditor(ctx); };
      if (d) d.onclick = () => { setFix(sid, qid, null); changed(); questionEditor(ctx); };
      return;
    }
    let base, forced, pass, st, sha = g.baseSha;
    const src = n => store.src(qid, n);
    // the boxes start from what was typed in place so far
    const from = s => s.src || s.p, toBoxes = s => { const now = Q.write(s.p, s.map, s.correct || undefined); if (JSON.stringify(now) !== JSON.stringify(from(s))) s.cache = {}; s.src = now; s.boxes = true; };
    const box = s => s.cache[s.type] || (s.cache[s.type] = (() => {
      const a = Q.answersOf(from(s), s.type), pad = (l, n, v) => { const x = l.slice(); while (x.length < n) x.push(v()); return x; };
      const min = { mcq: 2, mrq: 3, string: 1, frq: 1 }[s.type] || 0;
      return { stem: Q.stemText(from(s).stem), texts: pad(a.texts || [], min, () => ''), correct: a.correct || [], extra: a.extra || [], pairs: pad(a.pairs || [], 2, () => ['', '']) };
    })());
    const answers = s => {
      const b = box(s), k = b.texts.map((t, i) => i).filter(i => b.texts[i].trim());
      return { texts: k.map(i => b.texts[i].trim()), correct: b.correct.map(i => k.indexOf(i)).filter(i => i >= 0), extra: b.extra.filter(t => t.trim()), pairs: b.pairs.filter(p => p.some(t => t.trim())).map(p => p.map(t => t.trim())) };
    };
    const build = () => ({ ...base, ...(pass === null ? {} : { statement: pass }), parts: st.map(s => !s.boxes ? Q.write(s.p, s.map, s.correct || undefined) : Q.changeType(from(s), s.type, answers(s), box(s).stem.trim() === Q.stemText(from(s).stem) ? undefined : Q.stemHtml(box(s).stem, from(s).stem, s.type))) });
    const dirty = () => forced || JSON.stringify(build()) !== JSON.stringify(base);
    const text = (key, html, plain) => `<div class="q-txt" dir="auto" data-key="${key}">${plain ? `<span class="q-seg" data-seg="0" contenteditable="true">${esc(html)}</span>` : Q.draw(html, { edit: true, src })}</div>`;
    const rows = (s, n) => {
      const b = box(s), tick = s.type === 'mcq' ? 'radio' : s.type === 'mrq' ? 'checkbox' : '', two = s.type === 'matching', list = two ? b.pairs : b.texts;
      return list.map((t, i) => `<div class="q-row" data-row="${i}">${tick ? `<input type="${tick}" name="qr${n}" title="Correct"${b.correct.includes(i) ? ' checked' : ''}>` : ''}${(two ? t : [t]).map((v, k) => `<textarea rows="${s.type === 'frq' ? 2 : 1}" dir="auto" data-col="${k}">${esc(v)}</textarea>`).join('')}<button class="q-del" title="Remove">✕</button></div>`).join('') + `<div><button class="q-add">+ ${two ? 'Pair' : tick ? 'Choice' : 'Answer'}</button></div>`;
    };
    const boxes = (s, n) => {
      const b = box(s), lines = (k, l, h) => `<div><div class="lbl">${l}</div><textarea class="q-lines" data-list="${k}" rows="${Math.max(3, h.length + 1)}" dir="auto">${esc(h.join('\n'))}</textarea></div>`;
      return `<div><div class="lbl">Question (___ is a ${s.type === 'gap' ? 'gap' : 'blank'}${/\[/.test(b.stem) ? '; a name in [ ] is its picture or audio' : ''})</div><textarea class="q-stem" rows="${Math.max(2, b.stem.split('\n').length + 1)}" dir="auto">${esc(b.stem)}</textarea></div>`
        + (s.type === 'gap' ? lines('texts', 'The missing words, in order, one per line', b.texts) + lines('extra', 'Extra words that fit no gap, one per line', b.extra)
          : s.type === 'ordering' ? lines('texts', 'The items in the right order, one per line (students see them shuffled)', b.texts)
          : `<div class="lbl">${{ mcq: 'Choices: mark the correct one', mrq: 'Choices: mark the correct ones', string: 'Accepted answers', frq: 'Model answers', matching: 'Pairs (students see the right side shuffled)' }[s.type]}</div>${rows(s, n)}`);
    };
    const partHtml = (s, n) => {
      const c = s.p.type === 'mcq' ? 'radio' : s.p.type === 'mrq' ? 'checkbox' : '';
      return `<div class="q-head">${st.length > 1 ? `<b>Part ${n + 1}</b>` : ''}<select class="q-type" aria-label="Question type">${Q.TYPES.map(t => `<option value="${t}"${t === s.type ? ' selected' : ''}>${esc(Q.NAMES[t])}</option>`).join('')}</select>${s.boxes ? '' : `<button class="q-rewrite" title="Type the whole question again, with its answers">Add or remove ${c ? 'choices' : 'answers'}…</button>`}</div>`
        + (s.type !== s.p.type ? `<div class="warnline">Check that the instruction still fits the new type.${mix(s)}</div>` : '')
        + (s.boxes ? boxes(s, n) : Q.fields(s.p).map(f => { const i = /^choice:(\d+)$/.exec(f.key); return `<div><div class="lbl">${esc(f.label)}</div><div class="q-field">${c && i ? `<input type="${c}" name="qc${n}" data-correct="${i[1]}" title="Correct"${(s.correct || [...s.p.choices.keys()].filter(k => s.p.choices[k].is_correct)).includes(+i[1]) ? ' checked' : ''}>` : ''}${text(f.key, s.map.has(f.key) ? s.map.get(f.key) : f.html, f.plain)}</div></div>`; }).join(''));
    };
    // how much of the section's practice is multiple choice after the change
    function mix(s) {
      const mine = refsOf(sess, qid), sec = (mine[0] || {}).sourceSectionId, all = Object.values(sess.questionRefs || {}).filter(r => r.sourceSectionId === sec && r.role === 'practice');
      if (!all.length || !mine.some(r => r.role === 'practice')) return '';
      const type = r => String(r.questionId).slice(0, 12) === qid && (r.partNumber || 1) - 1 === st.indexOf(s) ? s.type : r.questionType;
      return ` Section ${esc(sec)} then has ${all.filter(r => type(r) === 'mcq').length} multiple choice of ${all.length} practice questions.`;
    }
    const q = s => ed.querySelector(s), again = () => { q('#q-save').disabled = !dirty(); };
    function start(content, isForced) { base = content; forced = isForced; pass = null; st = base.parts.map(p => ({ p, type: p.type, map: new Map(), correct: null, boxes: false, cache: {} })); }
    function drawPart(n) { const d = ed.querySelectorAll('.q-part')[n]; d.innerHTML = partHtml(st[n], n); }
    function choose(textIs) {
      q('#q-choose').innerHTML = `<div class="warnline">${esc(textIs)} <button id="q-current">Start from the current text</button> <button id="q-keep">Keep my edit</button></div>`;
      q('#q-current').onclick = async () => { try { g = await store.load(qid); sha = g.baseSha; start(g.originalContent, g.hasPending); form(); } catch (e) { q('#q-problems').textContent = e.message; } };
      q('#q-keep').onclick = async () => { try { sha = (await store.load(qid)).baseSha; q('#q-choose').innerHTML = ''; forced = true; again(); await save(); } catch (e) { q('#q-problems').textContent = e.message; } };
    }
    async function save() {
      const c = build(), bad = Q.check(c), b = q('#q-save');
      if (REVIEW.busy) { q('#q-problems').textContent = 'Please wait until QMS is checked (see above), then press Save again.'; return; }
      q('#q-problems').textContent = bad.join('\n'); if (bad.length) return;
      b.classList.add('busy'); b.disabled = true; b.textContent = 'Saving…';
      try { await store.save(qid, c, sha); }
      catch (e) {
        b.classList.remove('busy'); b.textContent = 'Save'; again();
        if (e.payload && e.payload.code === 'QUESTION_CHANGED_IN_QMS') choose('This question changed in QMS after you opened it.'); else q('#q-problems').textContent = `Not saved: ${e.message}`;
        return;
      }
      changed();
      if (REVIEW.el === el && REVIEW.turn === turn) await questionEditor(ctx);
    }
    function form() {
      const f = store.all()[qid], notes = [];
      if (g.hasPending && !f) notes.push('An edit made elsewhere is waiting in the Session tool for this question. It is included here, and saving takes it over.');
      if (f && f.state === 'sent') notes.push(`This fix is in update job ${f.jobId}, not published yet. If you edit it again, don’t publish that job.`);
      if (store.elsewhereSent) { const x = store.elsewhereSent(qid, g.originalContent); if (x) notes.push(`Session ${x.sid} has an edit of this question too, sent to QMS and not published yet${x.jobId ? ` (update job ${x.jobId})` : ''}. Publish or drop that one first.`); }
      if (f && f.state === 'sending') notes.push('This edit was sent, but no answer came back. Look in QMS → Update Published Questions before you edit it again.');
      if (Q.hasSound(base, g.assets || [])) notes.push('The audio is not changed and may no longer match.');
      ed.innerHTML = `<div class="bar2"><b class="mono">${qid}</b><span class="msg">This changes the question in every session that uses it.</span>${f && f.state === 'saved' ? '<button id="q-drop">Drop my edit</button>' : ''}<button class="go" id="q-save">Save</button></div>
        <div class="stage"><div class="qform"><div id="q-choose"></div><div class="err" id="q-problems"></div>${notes.map(t => `<div class="warnline">${esc(t)}</div>`).join('')}
        ${base.statement ? `<div class="q-passage"><div class="lbl">Passage, for all parts</div><div class="q-field">${text('statement', base.statement)}</div></div>` : ''}${st.map((s, n) => `<div class="q-part">${partHtml(s, n)}</div>`).join('')}</div>${see}</div>`;
      again(); q('#q-save').onclick = save;
      if (q('#q-drop')) q('#q-drop').onclick = async () => { if (!confirm('Drop your edit of this question? It goes back to what QMS has.')) return; try { await store.discard(qid); changed(); await questionEditor(ctx); } catch (e) { q('#q-problems').textContent = e.message; } };
      const at = e => { const d = e.target.closest('.q-part'); return d ? [...ed.querySelectorAll('.q-part')].indexOf(d) : -1; }, body = q('.qform');
      body.addEventListener('input', e => {
        const t = e.target, n = at(e), s = st[n], seg = t.closest('.q-txt');
        if (seg) {
          const key = seg.dataset.key, m = new Map([...seg.querySelectorAll('.q-seg')].map(x => [+x.dataset.seg, x.textContent]));
          if (key === 'statement') pass = Q.setSegments(base.statement, m);
          else { const fl = Q.fields(s.p).find(x => x.key === key); s.map.set(key, fl.plain ? m.get(0) : Q.setSegments(fl.html, m)); }
        } else if (t.matches('.q-stem')) box(s).stem = t.value;
        else if (t.matches('.q-lines')) box(s)[t.dataset.list] = t.value.split('\n');
        else if (t.matches('.q-row textarea')) { const i = +t.closest('.q-row').dataset.row, b = box(s); if (s.type === 'matching') b.pairs[i][+t.dataset.col] = t.value; else b.texts[i] = t.value; }
        q('#q-problems').textContent = ''; again();
      });
      body.addEventListener('change', e => {
        const t = e.target, n = at(e), s = st[n]; if (!s) return;
        if (t.matches('.q-type')) { if (!s.boxes) toBoxes(s); s.type = t.value; s.boxes = s.type !== s.p.type; drawPart(n); }
        else if (t.dataset.correct !== undefined) s.correct = [...t.closest('.q-part').querySelectorAll('[data-correct]')].filter(x => x.checked).map(x => +x.dataset.correct);
        else if (t.matches('.q-row input')) box(s).correct = [...t.closest('.q-part').querySelectorAll('.q-row input')].map((x, i) => x.checked ? i : -1).filter(i => i >= 0);
        else return;
        again();
      });
      body.addEventListener('click', e => {
        const t = e.target.closest('button'), n = at(e), s = st[n]; if (!t || !s) return;
        const b = () => box(s), two = s.type === 'matching';
        if (t.matches('.q-rewrite')) toBoxes(s);
        else if (t.matches('.q-add')) { if (two) b().pairs.push(['', '']); else b().texts.push(''); }
        else if (t.matches('.q-del')) { const i = +t.closest('.q-row').dataset.row; (two ? b().pairs : b().texts).splice(i, 1); b().correct = b().correct.filter(k => k !== i).map(k => k > i ? k - 1 : k); }
        else return;
        drawPart(n); again();
      });
      body.addEventListener('paste', e => { if (!e.target.closest('.q-seg')) return; e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*[\r\n]+\s*/g, ' ')); });
      body.addEventListener('drop', e => { if (e.target.closest('.q-seg')) e.preventDefault(); });
      body.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.q-seg')) e.preventDefault(); });
    }
    start(g.content, false); form();
    REVIEW.unsaved = () => ed.contains(q('#q-save')) && dirty();
    if (g.stale) choose('This question changed in QMS after this edit was saved.');
  }

  // a slide made on this PC is being saved: its window can't be replaced and no other build starts until it is done
  const SAVING = 'The editing window is still saving, or waiting for QMS: wait until it is done, then press the button again.', pcSaving = () => !!(REVIEW.pc && REVIEW.el && (REVIEW.el.inert || REVIEW.busy));
  async function openReview(want, onClose, { question, pc, slide } = {}) {
    if (pcSaving()) return log(SAVING, 'warn');
    if (pc && !RUN.active) RUN.stop = false;  // a Stop pressed earlier would refuse the picture look-ups
    const sid = want || reviewSessionId();
    if (!/^\d{12}$/.test(sid)) { log('Open the session in the Session tool first, then press Check & edit slides.', 'warn'); return; }
    if (!ROOT.getElementById('d2m-rv-css')) { const st = document.createElement('style'); st.id = 'd2m-rv-css'; st.textContent = REVIEW_CSS + QUESTION_CSS; ROOT.appendChild(st); }
    const leave = () => !(REVIEW.unsaved && REVIEW.unsaved()) || confirm(`Your changes to this ${REVIEW.pc && !REVIEW.el?.querySelector('#q-save') ? 'slide' : 'question'} are not saved yet. Leave them?`);
    if (REVIEW.el) { if (!leave()) return; REVIEW.el.remove(); }
    REVIEW.unsaved = null; REVIEW.pc = pc || null;
    const el = document.createElement('div'); el.id = 'd2m-rv'; REVIEW.el = el;
    el.innerHTML = `<div class="win"><div class="top"><b>Check &amp; edit slides</b><input class="mono" id="rv-sidin" aria-label="Session ID" maxlength="12" style="width:130px;padding:4px 8px"><button class="ibtn" id="rv-go" title="Open this session" style="width:auto;padding:0 10px;font-size:12px">Open</button><button class="ibtn" id="rv-close" title="Close">×</button></div>
      <div class="main"><div class="list" id="rv-list">Loading the session…</div><div class="ed" id="rv-ed"><div class="stage"><div class="hint">Pick a slide on the left.</div></div></div></div></div>`;
    ROOT.appendChild(el);
    const q = s => el.querySelector(s);
    q('#rv-sidin').value = sid;
    if (onClose) {
      q('#rv-sidin').readOnly = true;
      q('#rv-go').hidden = true;
      q('#rv-close').textContent = pc && !BATCH.el?.isConnected ? 'Done' : 'Back to batch';
      q('#rv-close').style.width = 'auto';
    }
    q('#rv-go').onclick = () => { const v = q('#rv-sidin').value.replace(/\D/g, ''); if (!onClose && /^\d{12}$/.test(v)) openReview(v).catch(e => log(esc(e.message), 'err')); };
    q('#rv-sidin').onkeydown = e => { if (e.key === 'Enter') q('#rv-go').click(); };
    releaseCheck().then(rm => { if (!rm || rm.same || !el.isConnected) return; const n = document.createElement('div'); n.className = 'err'; n.id = 'rv-release'; n.style.cssText = 'padding:6px 12px'; n.innerHTML = RELEASE_HINT(rm); q('.win').insertBefore(n, q('.main')); });
    const bar = document.createElement('div'); bar.id = 'rv-fixbar'; bar.hidden = true; q('.win').insertBefore(bar, q('.main'));
    q('#rv-close').onclick = () => { if (el.inert || (pc && REVIEW.busy) || !leave()) return; REVIEW.unsaved = null; el.remove(); REVIEW.el = null; REVIEW.pc = null; onClose?.(); };
    if (pc) return pcList(el, pc, slide || question, leave);
    let sess;
    try { sess = await getSession(sid); } catch (e) { q('#rv-list').innerHTML = `<div class="err">${esc(e.message)}</div>`; return; }
    if (REVIEW.el !== el) return;  // closed meanwhile
    const refs = sess.slideRefs || {};
    const slides = (sess.items || []).filter(x => x.kind === 'slide');
    q('#rv-list').innerHTML = '';
    const pick = (it, open) => { if (!leave()) return; REVIEW.unsaved = null; REVIEW.turn = {}; el.querySelectorAll('.item').forEach(i => i.classList.toggle('on', i === it)); open(); };
    const store = sessionStore(sid);
    // v1.41.0 the questions, where they are in the session; the parts of one question are one entry
    const badges = () => { const f = fixes(sid); el.querySelectorAll('.item.q').forEach(i => { const x = f[i.dataset.id], b = i.querySelector('.badge'); b.textContent = FIX_LABEL(x); b.classList.toggle('done', !!x && x.state === 'done'); }); };
    const fb = window.D2M_QUESTION ? fixBar(store, bar, badges) : null;
    const changed = () => { badges(); fb.clear(); };
    const addQuestion = (x, prev) => {
      const qid = String(x.questionId).slice(0, 12); if (!fb || (prev && prev.kind === 'question' && String(prev.questionId).slice(0, 12) === qid && prev.role === x.role)) return;
      const types = [...new Set(refsOf(sess, qid).map(r => typeName(r.questionType)))];
      const it = document.createElement('div'); it.className = 'item q'; it.dataset.id = qid;
      it.innerHTML = `<div class="qbox">${esc(types.join(', ') || 'Question')}</div><div class="cap"><span>Question · ${esc(ROLE(x.role))}</span><span class="mono">${qid}</span></div><span class="badge"></span>`;
      it.onclick = () => pick(it, () => questionEditor({ store, qid, sess, changed }));
      q('#rv-list').appendChild(it);
    };
    const inOrder = sess.items || [];
    inOrder.forEach((x, i) => {
      if (x.kind !== 'slide') { if (/^\d{12}/.test(String(x.questionId || ''))) addQuestion(x, inOrder[i - 1]); return; }
      const k = slides.indexOf(x);
      const r = refs[x.slideId] || {};
      const it = document.createElement('div'); it.className = 'item'; it.dataset.id = x.slideId;
      it.innerHTML = `<img alt="" loading="lazy"><div class="cap"><span>${k + 1}. ${esc(r.slideTitle || r.title || 'Slide')}</span><span class="mono">${esc(x.slideId)}</span></div>`;
      if (r.previewPngPath) it.querySelector('img').src = assetUrl(r.previewPngPath, r.sourceHash || '');
      it.onclick = () => pick(it, () => editSlide(sid, x.slideId, it, sess.meta || {}));
      q('#rv-list').appendChild(it);
    });
    if (!q('.item')) q('#rv-list').textContent = 'This session has no slides yet.';
    badges();
    if (question) { const it = q(`.item.q[data-id="${String(question).slice(0, 12)}"]`); if (it) { it.click(); it.scrollIntoView?.({ block: 'nearest' }); } else q('#rv-ed').innerHTML = `<div class="stage"><div class="err">Question ${esc(question)} is not in this session any more.</div></div>`; }
  }
  // the slides and questions of a build on this PC, and what to correct in the deck
  function pcList(el, pc, first, leave) {
    const q = s => el.querySelector(s), list = q('#rv-list'), bar = q('#rv-fixbar'), store = pc.questions; list.innerHTML = ''; q('#rv-sidin').hidden = true;
    bar.innerHTML = '<div id="pc-fix" hidden></div><div id="pc-list" hidden></div>'; const [fix, deck] = bar.children;
    const show = () => { bar.hidden = fix.hidden && deck.hidden; }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    pc.list0 = () => {
      const l = pc.list(), qs = store.changes(), line = c => `  ${c[0]}${c[1] ? ` · ${c[1]}` : ''}\n    was: ${c[2]}\n    now: ${c[3]}`; deck.hidden = !l.length && !qs.length;
      const t = [...l.map(x => `Slide ${x.n}${x.title ? ` (${x.title})` : ''}\n${(x.unused ? `  NOT IN THE FILES: ${x.unused}\n` : '') + (x.changes.map(line).join('\n') || '  changed')}`), ...qs.map(x => `Question ${x.id}\n${x.changes.map(c => line([c.where, '', c.from, c.to])).join('\n')}`)].join('\n\n');
      deck.innerHTML = `<details id="pc-deck"><summary>Correct the deck too (${[l.length && many(l.length, 'slide'), qs.length && many(qs.length, 'question')].filter(Boolean).join(', ')})</summary><div>The deck doesn't have these edits.${l.length ? ' Slides: only this browser uses them in the next build, until the slide changes in the deck.' : ''}${qs.length ? ' Questions: they are changed in QMS, so every build has them.' : ''}</div><pre style="white-space:pre-wrap;margin:6px 0;font:inherit"></pre><button id="pc-copy">Copy</button></details>`;
      deck.querySelector('pre').textContent = t; deck.querySelector('#pc-copy').onclick = e => navigator.clipboard.writeText(t).then(() => { e.target.textContent = 'Copied'; }, () => { e.target.textContent = 'Copy failed: select the text'; });
      const all = pc.slides(), f = store.all(); list.querySelectorAll('.item').forEach(i => {
        const b = i.querySelector('.badge'); if (i.classList.contains('q')) { b.textContent = store.label(f[i.dataset.id]); b.classList.toggle('done', f[i.dataset.id]?.state === 'done'); return; }
        const x = all.find(y => y.id === i.dataset.id); b.textContent = x.unused ? 'Edit not used' : x.edited ? 'Edited here' : ''; });
      show();
    };
    const fb = fixBar(store, fix, () => pc.list0()), changed = () => { fb.clear(); pc.list0(); };
    if (!pc.slides().some(x => x.png)) list.insertAdjacentHTML('beforeend', `<div style="padding:10px">${OLD_HELPER}</div>`);
    const slides = new Map(pc.slides().map(x => [x.id, x]));
    for (const p of pc.order()) {
      const it = document.createElement('div'), x = slides.get(p.id); it.className = p.kind === 'q' ? 'item q' : 'item'; it.dataset.id = p.id;
      it.innerHTML = p.kind === 'q' ? `<div class="qbox">${esc(p.types.map(typeName).join(', ') || 'Question')}</div><div class="cap"><span>Question · ${esc(ROLE(p.role))}</span><span class="mono">${p.id}</span></div><span class="badge"></span>`
        : `<img alt="" loading="lazy"><div class="cap"><span>${x.n}. ${esc(x.title || 'Slide')}</span><span class="mono">${esc(x.id)}</span></div><span class="badge"></span>`;
      if (x && x.png) it.querySelector('img').src = x.png;
      it.onclick = () => { if (el.inert || !leave()) return; REVIEW.unsaved = null; REVIEW.turn = {}; list.querySelectorAll('.item').forEach(i => i.classList.toggle('on', i === it)); if (p.kind === 'q') questionEditor({ store, qid: p.id, sess: pc.refs(), changed }); else editSlide(pc.sid, p.id, it, pc.meta); };
      list.appendChild(it);
    }
    pc.list0(); const it = first && list.querySelector(`.item[data-id="${first}"]`); if (it) { it.click(); it.scrollIntoView?.({ block: 'nearest' }); }
  }
  // what the two windows below do differently for a slide of this PC
  const savedNote = () => REVIEW.pc ? (REVIEW.pc.said || '') + ' The package and the tutors\' PDF are made again when you close this window.' : ' If this slide is open in the Session tool\'s editor too, reload that page before saving there, or it will save its older copy.';
  const here = t => !REVIEW.pc ? t : String(t).replace(/The slide did not compile, so nothing was saved\./, 'The slide is not saved: the reason is under it.')
    .replace(/it stays in the Session tool's layout/, 'it stays in its layout').replace(/(edit (?:it|this one|this slide)|Do that) in the Session tool(?!['’])/gi, '$1 in the deck').replace(/ \((\w+) layout\): click/, ' ($1 layout): click').replace(/Blocks as in the Session tool/, 'The slide\'s blocks')
    .replace(/Compile with the Session tool’s own code, and save only if it compiles/, 'Make this slide on this PC, and save it only if that works').replace(/ Saved with a TeX override, so the Session tool’s editor then compiles it as you placed it\./, '')
    .replace(/where the Session tool puts the/g, 'where the layout puts the').replace(/puts the Session tool’s layout back/, 'puts the layout back').replace(/ in the Session tool, so/, ', so').replace(/the Session tool numbers picture files/, 'picture files are numbered');
  const compiling = () => REVIEW.pc ? 'Making the slide on this PC (it waits for its turn while other decks are built)…' : 'Compiling…';
  async function pcSave(pc, slideId, listItem, img, canvas, tex, label, files) {
    const editor = REVIEW.el, dup = [...new Map((files || pc.files(slideId)).map(f => [f.name, f])).values()]; editor.inert = true; let said;
    try { said = await pc.save(slideId, { canvas, tex, files: dup }); } finally { editor.inert = false; }
    pc.said = said;
    if (pc.page(slideId)) { img.src = pc.page(slideId); if (listItem) listItem.querySelector('img').src = img.src; }
    pc.list0(); log(`Slide ${esc(slideId)}: ${label}.${esc(said)}`, 'ok');
  }
  // “Use the deck's slide”: beside Undo save, which only goes back to the slide as it was opened
  function deckButton(pc, q, slideId, listItem, meta, saveCanvas, msg) {
    const d = pc && pc.deckSlide(slideId); if (!d) return;
    const b = document.createElement('button'); b.id = 'rv-deck'; b.textContent = 'Use the deck’s slide'; b.title = 'Take out every edit made here on this slide'; q('#rv-restore').before(b);
    b.onclick = async () => { b.disabled = true; try { await saveCanvas(d.widgetCanvas, d.tex, 'the deck\'s slide again', [], d.files); REVIEW.unsaved = null; editSlide(pc.sid, slideId, listItem, meta); } catch (e) { b.disabled = false; msg(e.message, true); } };
  }
  // The Session tool's own editing rules (read from its widget editor, 2026-12-04), followed here:
  // move/resize stay inside the slide; smallest size 5 %; locked items do not move; arrow keys 1 % (Shift 5 %);
  // Ctrl+] / Ctrl+[ one layer up / down; Ctrl+D duplicates 2 % lower-right; Delete removes; Esc deselects; Tab picks
  // the next item; Ctrl+Z / Ctrl+Shift+Z undo / redo; pictures keep their shape when resized; colours from its
  // palette, written \textcolor{Name}. Grades 1–3: the slide font has no bold, so bold is the palette's Blue.
  const SAT_PALETTE = [['Red', 'E14B3B'], ['Blue', '55A4E0'], ['Green', '109E24'], ['Orange', 'F3A203'], ['Purple', '7C24E7'], ['Pink', 'E132A2'], ['Brown', '8A5D3B'], ['Grey', '4C4C4E']];
  const LOW_BLUE = '#55A4E0';
  // grades 1–3: bold → the tool's Blue (same HTML its own colour button makes); bold with its own colour keeps it, without the bold.
  // Returns how many were changed.
  function boldToBlue(html) {
    const body = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
    let n = 0;
    for (const b of [...body.querySelectorAll('strong, b, span[style*="font-weight"]')]) {
      if (b.closest('[data-frame]') && !b.textContent.trim()) continue;
      if (b.tagName === 'SPAN' && !/bold|[6-9]00/.test(b.style.fontWeight)) continue;
      // v1.37.0 bold the writer coloured keeps that colour and only loses the bold (else the Blue inside would hide it)
      let coloured = false;
      for (let e = b; e && e !== body; e = e.parentElement) { const h = cssHex(e.style.color || (e.tagName === 'FONT' ? e.getAttribute('color') : '')); if (h && h !== '000000') { coloured = true; break; } }
      if (coloured) { if (b.tagName === 'SPAN') b.style.fontWeight = ''; else b.replaceWith(...b.childNodes); n++; continue; }
      const s = body.ownerDocument.createElement('span'); s.style.color = LOW_BLUE;
      if (b.tagName === 'SPAN') { b.style.fontWeight = ''; s.innerHTML = b.outerHTML; } else s.innerHTML = b.innerHTML;
      b.replaceWith(s); n++;
    }
    return { html: body.innerHTML, n };
  }
  // ---- edit log (step 3): what a person changed in the window, one row per change, sent to the team's Edit log sheet
  // (tools/deck-to-mt/edit-log/). Rows wait in this browser until they are sent (no log set up yet, offline, …).
  const EDIT_LOG_URL = '';  // the team's Edit log /exec URL, once deployed; or set per browser (localStorage d2m-log-url)
  const editLogUrl = () => { try { return localStorage.getItem('d2m-log-url') || EDIT_LOG_URL; } catch (e) { return EDIT_LOG_URL; } };
  const LOG_QUEUE = 'd2m-edit-log-queue';
  // a widget's text as code, per paragraph with its alignment: shows wording and formatting (bold, colour, …) at once
  function widgetText(w) {
    if (!w || w.type !== 'text') return '';
    const body = new DOMParser().parseFromString(`<body>${(w.content && w.content.html) || ''}</body>`, 'text/html').body;
    return [...body.querySelectorAll('p, li')].filter(x => x.tagName !== 'P' || !x.closest('li'))
      .map(x => { const a = (x.style && x.style.textAlign) || ''; return (a && a !== 'left' ? `[${a}] ` : '') + inlineTex(x).trim(); }).filter(Boolean).join(' / ');
  }
  function widgetLabel(w) {
    if (w.type === 'image') return 'picture ' + (((w.content && w.content.src) || '').split('/').pop().replace(/^\d+_/, '') || '(waiting for Graphic)');
    if (w.type === 'table') return 'table';
    const body = new DOMParser().parseFromString(`<body>${(w.content && w.content.html) || ''}</body>`, 'text/html').body;
    const t = body.textContent.replace(/\s+/g, ' ').trim();
    return t ? 'text “' + (t.length > 40 ? t.slice(0, 40) + '…' : t) + '”' : (body.querySelector('[data-frame]') ? 'card' : 'text box');
  }
  // before / after widget lists → [change, item, before, after]
  function editChanges(before, after) {
    const out = [], B = new Map((before || []).map(w => [w.id, w])), A = new Map((after || []).map(w => [w.id, w]));
    const xy = p => `x ${n3(p.x)}, y ${n3(p.y)}`, wh = p => `w ${n3(p.width)}, h ${n3(p.height)}`, near = (a, b) => Math.abs(a - b) < 0.05;
    for (const [id, b] of B) if (!A.has(id)) out.push(['deleted', widgetLabel(b), `${xy(b.position)}; ${wh(b.position)}`, '']);
    for (const [id, a] of A) {
      const b = B.get(id);
      if (!b) { out.push(['added', widgetLabel(a), '', `${xy(a.position)}; ${wh(a.position)}${a.type === 'text' ? '; ' + widgetText(a) : ''}`]); continue; }
      const item = widgetLabel(b), p = b.position, q = a.position;
      if (!near(p.x, q.x) || !near(p.y, q.y)) out.push(['moved', item, xy(p), xy(q)]);
      if (!near(p.width, q.width) || !near(p.height, q.height)) out.push(['resized', item, wh(p), wh(q)]);
      if ((b.zIndex || 0) !== (a.zIndex || 0)) out.push(['layer', item, String(b.zIndex || 0), String(a.zIndex || 0)]);
      if (b.type === 'image' && ((b.content || {}).pick || '') !== ((a.content || {}).pick || '')) { const id = w => w.content.pick || (w.content.metadata || {}).sourceId || fileName(w.content.src); out.push(['picture', item, id(b), id(a)]); }
      if (!!b.locked !== !!a.locked) out.push([a.locked ? 'locked' : 'unlocked', item, '', '']);
      if (b.type === 'text' && b.content.html !== a.content.html) {
        const tb = widgetText(b), ta = widgetText(a);
        const words = w => new DOMParser().parseFromString(`<body>${w.content.html || ''}</body>`, 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
        if (tb !== ta) out.push([words(b) === words(a) ? 'format' : 'text', item, tb, ta]);
      }
    }
    return out;
  }
  function queueEdits(rows) {
    let q = []; try { q = JSON.parse(localStorage.getItem(LOG_QUEUE) || '[]'); } catch (e) { q = []; }
    q.push(...rows); if (q.length > 2000) q = q.slice(-2000);
    try { localStorage.setItem(LOG_QUEUE, JSON.stringify(q)); } catch (e) { /* full: the oldest rows are lost first next time */ }
    return q.length;
  }
  // sends what is waiting, 100 rows a call; returns { sent, waiting, why }
  async function sendEdits() {
    let q = []; try { q = JSON.parse(localStorage.getItem(LOG_QUEUE) || '[]'); } catch (e) { q = []; }
    const url = editLogUrl();
    if (!q.length) return { sent: 0, waiting: 0 };
    if (!url) return { sent: 0, waiting: q.length, why: 'the Edit log is not set up yet' };
    let sent = 0;
    try {
      while (q.length) {
        const part = q.slice(0, 100);
        const r = await bridgeCall('writer-call', { url, payload: { action: 'log-edits', rows: part } }, 60000);
        if (r.needsAuth) return { sent, waiting: q.length, why: 'the Edit log needs your permission once', openUrl: url };
        if (!r.ok || (r.data && r.data.error)) return { sent, waiting: q.length, why: (r.data && r.data.error) || r.error || ('HTTP ' + r.status) };
        q = q.slice(part.length); sent += part.length;
        localStorage.setItem(LOG_QUEUE, JSON.stringify(q));
      }
    } catch (e) { return { sent, waiting: q.length, why: e.message }; }
    return { sent, waiting: 0 };
  }
  // ---- v1.21: slides in the Session tool's block layouts (one column, two columns, columns, sections) are edited as
  // blocks with the tool's own canvas store and saved with its own code writer (extension/sat-editor.js, built from the
  // tool's frontend by tools/deck-to-mt/sat/): add, edit, move and delete text and table blocks; table cells, rows,
  // columns, merges; picture width and order. Pictures are not added or deleted here (the server numbers picture files by order); one can be changed for another (v1.39.0).
  const SATX = () => window.D2M_SAT || null;
  // v1.26: the Session tool's frontend release (from its own script tag) against the one sat-editor.js was built from
  // v1.43.2: only a change in the code we use matters, so the tool's own file is looked through for our parts (once per page)
  const TOOL_FILE = /\/frontend\/releases\/([^/]+)\/assets\/(?:index|main)-[\w-]+\.js/;
  let releaseAnswer = null;
  function releaseCheck() {
    return releaseAnswer ||= (async () => {
      const src = [...document.querySelectorAll('script[src]')].map(sc => sc.src).find(u => TOOL_FILE.test(u)), S = SATX();
      const tool = src && TOOL_FILE.exec(src)[1], ours = (S || {}).release;
      if (!tool || !ours || tool === ours) return null;
      try {
        const r = await fetch(src, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
        const changed = S.changedIn(await r.text()).length;
        return { tool, ours, changed, same: !changed };
      } catch (e) { releaseAnswer = null; return { tool, ours, why: e.message }; }
    })();
  }
  const RELEASE_HINT = m => m.same ? `Session tool release ${esc(m.tool)}: the code the editing window uses is the same as in its copy (${esc(m.ours)}).`
    : `The Session tool now runs frontend release ${esc(m.tool)}; the editing window's copy of its code is from ${esc(m.ours)}. ${m.changed ? `${m.changed} part${m.changed > 1 ? 's' : ''} of the code the editing window uses ${m.changed > 1 ? 'have' : 'has'} changed.` : `Whether the code the editing window uses has changed could not be checked (${esc(m.why)}).`} Slides still open and save, but check each saved slide's preview, and ask for a Deck → MT update (rebuild: tools/deck-to-mt/sat/README.md, rename.mjs).`;
  const STRUCTURED = ['column', 'two-columns', 'multi-columns', 'custom'];
  const FREE_MARK = '% Deck → MT: a free layout, written from the blocks when saved'; // v1.33 “Edit freely”, until the first save
  // the code the Session tool writes for this canvas, inside the slide's stored header
  function satSlideTex(canvas, ref, meta, sid, storedTex) {
    const S = SATX(), m = { ...(meta || {}), newMetasessionId: String(sid) };
    const r = S.slideTex(canvas, ref.slideTitle || ref.title || 'Slide', ref.slideType || 'instructional', m, S.lang(m.language || 'en')), t = r.tex;
    const b = /\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n([\s\S]*)\n\n {4}\}\n\\end\{document\}/.exec(t);
    return { tex: (b && withBody(storedTex, b[1])) || t, assets: r.assets || [] };
  }
  // the blocks in the order the tool writes them, grouped as the slide shows them: rows of side-by-side columns
  function blockRows(st) {
    const S = SATX(), O = S.order, vis = st.widgets.filter(w => w.visible !== false), rows = [];
    const col = (label, list, insert) => ({ label, list, insert });
    if (st.layoutKind === 'column') rows.push([col('', O.column(vis), (i, t, c) => st.insertColumnWidgetAtIndex(i, t, c))]);
    else if (st.layoutKind === 'two-columns') {
      const full = O.twoFull(vis); if (full.length) rows.push([col('Full width', full, null)]);
      rows.push(['left', 'right'].map(s => col(s === 'left' ? 'Left' : 'Right', O.twoSide(vis, s), (i, t, c) => st.insertTwoColumnWidgetAtIndex(s, i, t, c))));
    } else if (st.layoutKind === 'multi-columns') {
      const e = O.multiEdges(vis, st.layoutColumns);
      if (e.leading.length) rows.push([col('Above the columns', e.leading, null)]);
      rows.push(st.layoutColumns.map((c, k) => col(`Column ${k + 1}`, O.multiColumn(vis, c.id), (i, t, x) => st.insertNativeColumnWidgetAtIndex(c.id, i, t, x))));
      if (e.trailing.length) rows.push([col('Below the columns', e.trailing, null)]);
    } else for (const [k, sec] of st.layoutSections.entries()) {
      const name = `Section ${k + 1}`;
      if (sec.kind === 'one-column') rows.push([col(name, O.sectionOne(vis, sec.id), (i, t, c) => st.insertWidgetInSection(sec.id, null, i, t, c))]);
      else if (sec.kind === 'two-columns') rows.push(['left', 'right'].map(s => col(`${name} · ${s}`, O.sectionSide(vis, sec.id, s), (i, t, c) => st.insertWidgetInSection(sec.id, s, i, t, c))));
      else if (O.numbered(sec.kind)) rows.push(Array.from({ length: O.sectionColumns(sec.kind) }, (_, n) => col(`${name} · column ${n + 1}`, O.sectionColumn(vis, sec.id, n), (i, t, c) => st.insertWidgetInSection(sec.id, n, i, t, c))));
    }
    return rows;
  }
  // a rendered table: the tool's own grid (merged cells included) → each cell element's {row, col}
  function cellCoords(tableEl) {
    const g = SATX().table.grid(tableEl), at = new Map();
    for (const m of [g.physicalCells, ...Object.values(g).filter(v => v instanceof Map)]) {
      if (!m) continue;
      for (const [k, el] of m) { const [r, c] = String(k).split(':').map(Number); if (el && el.nodeType === 1 && !at.has(el)) at.set(el, { row: r, col: c }); }
    }
    return at;
  }
  const BLOCK_CSS = `#d2m-rv .blocks{width:min(860px,100%);display:flex;flex-direction:column;gap:10px}
#d2m-rv .brow{display:flex;gap:10px;align-items:flex-start}#d2m-rv .bcol{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;border:1px dashed #cbd5e1;border-radius:8px;padding:6px}
#d2m-rv .bcol>.lbl{font-size:11px;color:#64748b}#d2m-rv .blk{position:relative;border:1px solid var(--line);border-radius:8px;background:#fff;color:#111;padding:6px 8px}
#d2m-rv .blk.sel{border-color:#6366f1;box-shadow:0 0 0 2px rgba(99,102,241,.25)}#d2m-rv .blk .tools{display:none;position:absolute;right:4px;top:-12px;gap:2px;background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:1px}
#d2m-rv .blk.sel .tools{display:flex}#d2m-rv .blk .tools button{border:0;background:none;cursor:pointer;padding:1px 5px;font-size:12px}
#d2m-rv .blk .tx{outline:0;min-height:1.2em}#d2m-rv .blk .tx p{margin:0}#d2m-rv .blk table{border-collapse:collapse;width:100%}
#d2m-rv .blk td,#d2m-rv .blk th{border:1px solid #475569;padding:3px 5px;min-width:2em;vertical-align:middle;outline:0}#d2m-rv .blk td.on,#d2m-rv .blk th.on{background:#e0e7ff}
#d2m-rv .blk img{display:block;margin:0 auto;max-width:100%}#d2m-rv .blk .other{font-size:12px;color:#64748b}
#d2m-rv .add{display:flex;gap:4px}#d2m-rv .add button{flex:1;border:1px dashed #cbd5e1;background:none;border-radius:6px;font-size:11px;color:#64748b;cursor:pointer;padding:2px}
#d2m-rv .tbar{display:none;gap:4px;flex-wrap:wrap;margin:0 12px}#d2m-rv .tbar.on{display:flex}#d2m-rv .tbar button{font-size:12px}`;
  // v1.39.0 a layout slide's blocks (layoutEditor), drawn at the widths in its code
  const LAYOUT_CSS = `#d2m-rv .laywrap{width:min(860px,100%)}#d2m-rv .laybar{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--text);margin-bottom:8px}#d2m-rv .laybar label{display:inline-flex;gap:4px;align-items:center;margin:0;color:inherit}#d2m-rv .laybar label input{width:auto;margin:0}
#d2m-rv .laybar [hidden]{display:none}#d2m-rv .laybar .sz{display:inline-flex;gap:6px;align-items:center}#d2m-rv .laybar .grow{flex:1}#d2m-rv .laybar b{min-width:3.2em;text-align:center}
#d2m-rv .laybar button{border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#111;padding:4px 9px;cursor:pointer}
#d2m-rv #rv-lay{container-type:inline-size;background:#fff;color:#111;border:1px solid var(--line);border-radius:8px;padding:14px;font-size:17px;line-height:1.35}
#d2m-rv .lr{display:flex;justify-content:space-between;gap:6px;margin:6px 0}#d2m-rv .lc{min-width:0}#d2m-rv .lt{border:1px dashed #cbd5e1;border-radius:6px;padding:4px 7px;margin:4px 0;min-height:1.4em;outline:0}
#d2m-rv .lt:focus{border:1px solid #6366f1;box-shadow:0 0 0 2px rgba(99,102,241,.25)}#d2m-rv .lt.mid{text-align:center}#d2m-rv .lt p{margin:0 0 .35em}#d2m-rv .lt p:last-child{margin:0}#d2m-rv .lt ul,#d2m-rv .lt ol{margin:.2em 0;padding-inline-start:1.7em}
#d2m-rv .lt.locked{background:#f1f5f9;color:#64748b;cursor:not-allowed}#d2m-rv .lp{display:flex;justify-content:center;border:1px dashed transparent;border-radius:6px;padding:3px;margin:4px 0;cursor:pointer;outline:0}
#d2m-rv .lp.sel{border:1px solid #6366f1;box-shadow:0 0 0 2px rgba(99,102,241,.25)}#d2m-rv .lp img{display:block;object-fit:contain}#d2m-rv .lp .ph{display:flex;align-items:center;justify-content:center;border:1px solid #94a3b8;color:#64748b;font-size:12px}
#d2m-rv .lg.right .lp{justify-content:flex-end}#d2m-rv .lb{border:1px solid #94a3b8;border-radius:8px;padding:6px 10px;margin:6px 0}#d2m-rv .lb.answer{border-color:#55A4E0;background:#f3f4f6;border-radius:0}
#d2m-rv #rv-lay table{width:92%;margin:6px auto;border-collapse:collapse}#d2m-rv #rv-lay td{border:1px solid #475569;padding:2px;vertical-align:top}`;
  // v1.33 “Edit freely”: a structured slide's blocks on the free canvas, roughly where the Session tool's layout puts them (its
  // rows: a column's blocks one under another; side-by-side columns paired row by row; a picture as wide as its share of the
  // column, as tall as its own shape makes it). Units while placing: x and widths in % of the slide's width, y and heights in
  // the same units (the slide is 56.25 tall); turned into % of the height at the end. The whole is shrunk if it is too tall.
  async function freeFromLayout(cv) {
    const S = SATX(), O = S.order, vis = (cv.widgets || []).filter(w => w.visible !== false), H = ABS_H, GAP = 2;
    const keep = w => !(w.type === 'text' && !doc(w.content && w.content.html).textContent.replace(/ /g, ' ').trim()); // empty rows (fillers) dropped
    const doc = html => new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
    // the pictures' own shapes (width / height), read from their files; 4:3 if a file doesn't answer in time
    const shape = new Map();
    await Promise.all(vis.filter(w => w.type === 'image' && w.content && w.content.src).map(w => new Promise(res => {
      const im = new Image(), done = r => { shape.set(w.id, r > 0 && isFinite(r) ? r : 4 / 3); res(); };
      const t = setTimeout(() => done(0), 1500); im.onload = () => { clearTimeout(t); done(im.naturalWidth / im.naturalHeight); }; im.onerror = () => { clearTimeout(t); done(0); };
      im.src = w.content.url || assetUrl(w.content.src);
    })));
    const widthOf = w => { const m = (w.content && w.content.metadata) || {}; return m.widthUnit === '%' && m.widthValue > 0 ? Math.min(100, m.widthValue) : 60; };
    const size = (w, colW) => { // [width, height] in slide units
      if (w.type === 'image') { const wd = colW * widthOf(w) / 100; return [wd, wd / (shape.get(w.id) || 4 / 3)]; }
      if (w.type === 'table') { const rows = ((w.content.html || '').match(/<tr/g) || []).length || 1; return [colW, rows * 5]; }
      const b = doc(w.content.html), ps = [...b.querySelectorAll('p, li')].filter(x => x.textContent.trim()), cpl = Math.max(4, colW / 1.3);
      const lines = (ps.length ? ps : [b]).reduce((a, x) => a + Math.max(1, Math.ceil(x.textContent.trim().length / cpl)), 0);
      return [colW, lines * 2.9 + 1.2];
    };
    const out = [], center = (cv.columnVerticalAlign || 'top') === 'center';
    let y = 1;
    const place = (w, x, colW, top, rowH) => {
      const [wd, ht] = size(w, colW), dx = w.type === 'image' ? (colW - wd) / 2 : 0, dy = center ? (rowH - ht) / 2 : 0;
      out.push({ w, x: x + dx, y: top + dy, wd, ht });
    };
    const stack = list => { for (const w of list.filter(keep)) { const [, ht] = size(w, 100); place(w, 0, 100, y, ht); y += ht + GAP; } };
    const rows = (cols, widths) => { // columns side by side, paired row by row, as the tool's writer pairs them
      const n = cols.length, used = widths.reduce((a, c) => a + c, 0), gap = n > 1 ? (100 - used) / (n - 1) : 0, xs = widths.map((_, k) => widths.slice(0, k).reduce((a, c) => a + c, 0) + k * gap);
      const lists = cols.map(c => c.filter(keep)), depth = Math.max(0, ...lists.map(l => l.length));
      for (let r = 0; r < depth; r++) {
        const rowH = Math.max(0, ...lists.map((l, k) => l[r] ? size(l[r], widths[k])[1] : 0));
        lists.forEach((l, k) => { if (l[r]) place(l[r], xs[k], widths[k], y, rowH); });
        y += rowH + GAP;
      }
    };
    const even = n => { const w = (100 - 4 * (n - 1)) / n; return Array(n).fill(w); };
    if (cv.layoutKind === 'column') stack(O.column(vis));
    else if (cv.layoutKind === 'two-columns') { stack(O.twoFull(vis)); rows([O.twoSide(vis, 'left'), O.twoSide(vis, 'right')], [48, 48]); }
    else if (cv.layoutKind === 'multi-columns') {
      const cols = cv.layoutColumns || [], e = O.multiEdges(vis, cols);
      stack(e.leading); rows(cols.map(c => O.multiColumn(vis, c.id)), cols.map(c => c.widthPct)); stack(e.trailing);
    } else for (const sec of cv.layoutSections || []) {
      if (sec.kind === 'one-column') stack(O.sectionOne(vis, sec.id));
      else if (sec.kind === 'two-columns') rows([O.sectionSide(vis, sec.id, 'left'), O.sectionSide(vis, sec.id, 'right')], [48, 48]);
      else { const n = O.sectionColumns(sec.kind); rows(Array.from({ length: n }, (_, k) => O.sectionColumn(vis, sec.id, k)), even(n)); }
    }
    // too tall for the slide: everything shrunk together (pictures keep their shape, on their own middles across)
    const f = y > H - 1 ? (H - 1) / y : 1, at = new Map(out.map(o => [o.w.id, o]));
    // the blocks keep their order in the list (the Session tool numbers picture files by it); only where they are changes
    return (cv.widgets || []).filter(w => at.has(w.id)).map((w, k) => {
      const { x, y: top, wd, ht } = at.get(w.id), nw = w.type === 'image' ? wd * f : wd, nx = w.type === 'image' ? x + (wd - nw) / 2 : x;
      const c = JSON.parse(JSON.stringify(w)); delete c.layout;
      c.position = { x: +n3(nx), y: +n3(top * f / H * 100), width: +n3(Math.max(1, nw)), height: +n3(Math.max(1, ht * f / H * 100)) };
      c.zIndex = k + 1; c.locked = false; c.visible = true;
      return c;
    });
  }
  async function editBlocks(ctx) {
    const pc = REVIEW.pc;  // this window's slides, if they were made on this PC
    const { sid, slideId, listItem, meta, g, ed } = ctx, S = SATX();
    const low = gradeStyle(meta && meta.grade) === 'low', ref = g.slideRef || {};
    if (!ROOT.getElementById('d2m-blk-css')) { const st = document.createElement('style'); st.id = 'd2m-blk-css'; st.textContent = BLOCK_CSS; ROOT.appendChild(st); }
    const st = S.newCanvas(); st.hydrateFromJson(JSON.stringify(g.widgetCanvas || {}));
    const backup = { widgetCanvas: g.widgetCanvas, tex: g.tex }, desk = pc ? pcDesk(pc, slideId, g) : pictureDesk(sid, slideId, g);
    let logBase = JSON.parse(JSON.stringify(st.widgets));
    const B = (id, label, title, cls) => `<button id="${id}" title="${title}"${cls ? ` class="${cls}"` : ''}>${label}</button>`;
    ed.innerHTML = here(`<div class="bar2">
        ${low ? B('rv-b', '<b style="color:#55A4E0">B</b>', 'Grades 1–3 have no bold: makes the text the Session tool’s Blue (Ctrl+B)') : B('rv-b', '<b>B</b>', 'Bold (Ctrl+B)')}
        ${B('rv-i', '<i>I</i>', 'Italic (Ctrl+I)')}${B('rv-u', '<u>U</u>', 'Underline (Ctrl+U)')}
        <span class="sw" title="Text colour (the Session tool’s colours)">${[['Black', '000000'], ...SAT_PALETTE].map(([n, h]) => `<button class="swb" data-col="#${h}" title="${n}" style="background:#${h}"></button>`).join('')}</span>
        ${B('rv-al', '⯇', 'Align left')}${B('rv-ac', '≡', 'Align center')}${B('rv-ar', '⯈', 'Align right')}${B('rv-aj', '☰', 'Justify')}
        ${B('rv-undo', 'Undo', 'Undo (Ctrl+Z)')}${B('rv-redo', 'Redo', 'Redo (Ctrl+Shift+Z)')}
        <span class="msg" id="rv-msg">Blocks as in the Session tool (${esc(st.layoutKind)} layout): click a block to select it, type to edit, ↑ ↓ to move it, + to add one. Tables: click a cell; Shift+click to select several.</span>
        ${B('rv-free', 'Edit freely', 'Turn this slide into a free slide to place everything yourself (with the Arrange tools). Saved with a TeX override, so the Session tool’s editor then compiles it as you placed it. Nothing changes until you save.')}
        ${B('rv-restore', 'Undo save', 'Put back the slide as it was when you opened it')}
        ${B('rv-save', 'Save &amp; compile', 'Compile with the Session tool’s own code, and save only if it compiles', 'go')}</div>
      <div class="tbar" id="rv-tbar">${B('tb-ra', '+ Row above', 'Insert a row above')}${B('tb-rb', '+ Row below', 'Insert a row below')}${B('tb-cl', '+ Column left', 'Insert a column on the left')}${B('tb-cr', '+ Column right', 'Insert a column on the right')}${B('tb-dr', '− Row', 'Delete the row')}${B('tb-dc', '− Column', 'Delete the column')}${B('tb-m', 'Merge', 'Merge the selected cells (Shift+click to select)')}${B('tb-u', 'Unmerge', 'Split a merged cell')}</div>
      <div class="lowbar" id="rv-low" hidden></div><div id="rv-choose"></div>
      <div class="stage"><div id="rv-area" class="blocks"></div><div class="pv"><div class="lbl">Compiled slide</div><img id="rv-pv" alt=""><div class="err" id="rv-err"></div></div></div>`);
    const q = s => ed.querySelector(s), msg = (t, bad) => { q('#rv-msg').textContent = here(t); q('#rv-msg').style.color = bad ? '#b91c1c' : ''; };
    q('#rv-restore').disabled = true;
    if (pc) { if (pc.page(slideId)) q('#rv-pv').src = pc.page(slideId); } else if (g.previewPngPath) q('#rv-pv').src = assetUrl(g.previewPngPath);
    // v1.33 Edit freely: the same blocks on the free canvas, where the Session tool's layout puts them, to arrange by hand
    q('#rv-free').onclick = async () => {
      if (tablePictures(st.widgets)) return msg('This slide has pictures inside a table: the free layout can\'t draw a table\'s pictures, so it stays in the Session tool\'s layout.', true);
      if (st.widgets.some(w => w.type !== 'text' && w.type !== 'image' && w.type !== 'table')) return msg('This slide has blocks the free layout can\'t draw (math, a diagram…): it stays in the Session tool\'s layout.', true);
      q('#rv-free').disabled = true; msg('Placing the blocks where the Session tool puts them…');
      let widgets;
      const now = JSON.parse(JSON.stringify({ layoutKind: st.layoutKind, layoutColumns: st.layoutColumns || [], layoutSections: st.layoutSections || [], columnVerticalAlign: st.columnVerticalAlign, widgets: st.widgets }));
      for (const w of now.widgets) if (w.type === 'image' && w.content.src) w.content.url = desk.url(w);
      try { widgets = await freeFromLayout(now); for (const w of widgets) delete w.content.url; }
      catch (e) { q('#rv-free').disabled = false; return msg(`Could not place the blocks: ${e.message}`, true); }
      const canvas = { version: 1, canvasAspect: '16:9', exportMode: 'absolute', layoutKind: 'free', widgets, manualTexOverride: FREE_MARK };
      editSlide(sid, slideId, listItem, meta, { g: { ...g, widgetCanvas: canvas }, backup, desk, converted: true, base: logBase });
    };
    const area = q('#rv-area');
    const sized = new Map(); // Change picture: widget id → { wd, shape: before it, set: the width it gave }
    let sel = null;      // the selected block's id
    let typing = null;   // the block being typed in: one undo step per visit
    const clean = el => { const c = el.cloneNode(true); c.querySelectorAll('[contenteditable]').forEach(x => x.removeAttribute('contenteditable')); c.querySelectorAll('.on').forEach(x => { x.classList.remove('on'); if (!x.className) x.removeAttribute('class'); }); return c.innerHTML; };
    const startTyping = id => { if (typing !== id) { st.pushHistorySnapshot(); typing = id; } };
    const setHtml = (w, html) => st.updateWidget(w.id, { content: { ...w.content, html } }, true);
    function lowBar() {
      const el = q('#rv-low'); if (!low) return;
      const n = st.widgets.filter(w => w.type === 'text' || w.type === 'table').reduce((a, w) => a + boldToBlue(w.content.html).n, 0);
      el.hidden = !n; if (!n) return;
      el.innerHTML = `Grade ${esc(String(meta.grade))}: the slide font for grades 1–3 has no bold, so bold text is coloured the Session tool’s Blue instead. This slide has ${n} bold part${n > 1 ? 's' : ''}. <button id="rv-blue">Make them blue</button>`;
      el.querySelector('#rv-blue').onclick = () => { st._pushHistory(); for (const w of st.widgets) if (w.type === 'text' || w.type === 'table') setHtml(w, boldToBlue(w.content.html).html); render(); msg('Bold changed to Blue. Save & compile to apply it.'); };
    }
    const tableSel = () => { const s = st.tableCellSelection; return s && s.widgetId === sel ? s : null; };
    function block(w) {
      const d = document.createElement('div'); d.className = 'blk' + (w.id === sel ? ' sel' : ''); d.dataset.id = w.id;
      const tools = document.createElement('div'); tools.className = 'tools';
      tools.innerHTML = `<button data-a="up" title="Move up">↑</button><button data-a="down" title="Move down">↓</button>${w.type === 'image' ? '' : '<button data-a="del" title="Delete this block">✕</button>'}`;
      d.appendChild(tools);
      tools.onmousedown = e => e.preventDefault();
      tools.onclick = e => {
        const a = e.target.dataset.a; if (!a) return;
        if (a === 'up' || a === 'down') {
          // the server numbers a slide's picture files by their order, and a save that changes it can put one picture in
          // place of another: a move that changes the order of two pictures is undone (text and tables may pass pictures)
          const pics = () => blockRows(st).flat().flatMap(c => c.list).filter(x => x.type === 'image').map(x => x.id).join();
          const before = pics(), n0 = st.past.length;
          if (a === 'up') st.moveStructuredWidgetUp(w.id); else st.moveStructuredWidgetDown(w.id);
          if (pics() !== before) { if (st.past.length > n0) { st.undo(); st.future.pop(); } msg('Two pictures can\'t change places here: the Session tool numbers picture files by their order, and the change could put one picture in place of another. Do that in the Session tool.', true); }
          typing = null; render(); return;
        }
        else if (a === 'del') { st.removeWidget(w.id); sel = null; }
        typing = null; render();
      };
      if (w.type === 'text') {
        const t = document.createElement('div'); t.className = 'tx'; t.setAttribute('contenteditable', 'true'); t.innerHTML = w.content.html;
        t.addEventListener('input', () => { startTyping(w.id); setHtml(st.widgets.find(x => x.id === w.id), t.innerHTML); });
        t.addEventListener('blur', () => { typing = null; lowBar(); });
        d.appendChild(t);
      } else if (w.type === 'table') {
        const box = document.createElement('div'); box.innerHTML = w.content.html; d.appendChild(box);
        const tbl = box.querySelector('table');
        if (tbl) {
          const at = cellCoords(tbl), s = tableSel();
          if (s) { const top = Math.min(s.anchor.row, s.focus.row), bot = Math.max(s.anchor.row, s.focus.row), lft = Math.min(s.anchor.column, s.focus.column), rgt = Math.max(s.anchor.column, s.focus.column);
            for (const [el, c] of at) if (c.row >= top && c.row <= bot && c.col >= lft && c.col <= rgt) el.classList.add('on'); }
          for (const [el, c] of at) {
            el.setAttribute('contenteditable', 'true');
            el.addEventListener('mousedown', e => {
              const cur = tableSel();
              if (e.shiftKey && cur) { e.preventDefault(); st.setTableCellSelection({ widgetId: w.id, anchor: { ...cur.anchor }, focus: { row: c.row, column: c.col }, active: { row: c.row, column: c.col }, mode: 'cell' }); sel = w.id; render(); return; }
              st.setSelectedTableCell({ widgetId: w.id, row: c.row, col: c.col });
              at.forEach((_, x) => x.classList.toggle('on', x === el));
            });
            el.addEventListener('input', () => { startTyping(w.id); setHtml(st.widgets.find(x => x.id === w.id), clean(box)); });
            el.addEventListener('blur', () => { typing = null; });
          }
        }
      } else if (w.type === 'image') {
        const m = w.content.metadata || {}, wv = m.widthValue || 60;
        d.insertAdjacentHTML('beforeend', w.content.src ? `<img src="${esc(desk.url(w))}" alt="" style="width:${wv}%">` : '<div class="other">[picture waiting for Graphic]</div>');
        const r = document.createElement('label'); r.className = 'other'; r.innerHTML = `Width <input type="number" min="5" max="100" step="5" value="${wv}" style="width:5em;padding:3px 6px"> %`;
        r.querySelector('input').onchange = e => { const v = Math.max(5, Math.min(100, +e.target.value || wv)); st.setWidgetImageFlowSettings(w.id, { widthPercent: v }); render(); };
        d.appendChild(r);
        if (desk.can(w) && !tablePictures(st.widgets)) {
          const b = document.createElement('button'); b.dataset.a = 'pic'; b.textContent = 'Change picture'; b.title = 'Put another library picture in its place'; b.style.marginInlineStart = '10px'; d.appendChild(b);
          b.onclick = () => pictureChooser(q('#rv-choose'), async x => {
            // the starting width and shape: the picture on the slide's, not those of one tried since (unless the width was set by hand)
            const at0 = st.widgets.find(z => z.id === w.id) || w, wd0 = (at0.content.metadata || {}).widthValue || 60, s0 = sized.get(w.id), tried = (at0.content.pick || '') !== desk.livePick(w.id), keep0 = tried && s0 && s0.set === wd0;
            const shapeOf = f => f.asset && f.asset.height > 0 ? f.asset.width / f.asset.height : f.previewUrl ? picShape(f.previewUrl) : 0;
            const [was, now] = await Promise.all([keep0 ? s0.shape : tried && at0.content.pick ? shapeOf(desk.found[at0.content.pick]) : picShape(desk.src ? desk.src(w.id) : desk.opened(w.id).src), shapeOf(x)]), cur = st.widgets.find(z => z.id === w.id); if (!cur || !d.isConnected && !area.isConnected) return;
            // the same width, unless the new picture would then stand taller than the old one
            const now0 = (cur.content.metadata || {}).widthValue || 60, wd = keep0 ? s0.wd : now0, v = was > 0 && now > 0 && now < was ? Math.max(5, Math.floor(wd * now / was)) : wd;
            desk.found[x.id] = x; sized.set(w.id, { wd, set: v, shape: was }); typing = null; st.pushHistorySnapshot();
            st.updateWidget(w.id, { content: { ...cur.content, pick: x.id, metadata: { ...cur.content.metadata, ...(v === now0 ? {} : { widthValue: v, widthUnit: '%' }) } } }, true);
            render(); msg('Save & compile puts this picture on the slide.' + (v === wd ? '' : ` Its width is ${v} % now, so it is no taller than the old one.`));
          });
        }
      } else { const o = document.createElement('div'); o.className = 'other'; o.textContent = here(`[${w.type}: edit it in the Session tool; it can be moved here]`); d.appendChild(o); }
      d.addEventListener('mousedown', e => { if (e.target.closest('.tools') || sel === w.id) return; sel = w.id; q('#rv-choose').innerHTML = ''; area.querySelectorAll('.blk').forEach(x => x.classList.toggle('sel', x.dataset.id === sel)); q('#rv-tbar').classList.toggle('on', w.type === 'table'); }, true);
      return d;
    }
    function addRow(insert, i) {
      const a = document.createElement('div'); a.className = 'add';
      a.innerHTML = '<button data-t="text" title="Add a text block here">+ Text</button><button data-t="table" title="Add a table here (2 rows × 2 columns)">+ Table</button>';
      a.onclick = e => { const t = e.target.dataset.t; if (!t) return; insert(i, t, t === 'table' ? S.newTable(2, 2) : { kind: 'text', html: '<p>New text</p>' }); sel = st.selectedWidgetIds[0] || sel; typing = null; render(); };
      return a;
    }
    function render() {
      area.innerHTML = ''; lowBar();
      for (const row of blockRows(st)) {
        const r = document.createElement('div'); r.className = 'brow';
        for (const c of row) {
          const col = document.createElement('div'); col.className = 'bcol';
          if (c.label) { const l = document.createElement('div'); l.className = 'lbl'; l.textContent = c.label; col.appendChild(l); }
          if (c.insert) col.appendChild(addRow(c.insert, 0));
          c.list.forEach((w, k) => { col.appendChild(block(w)); if (c.insert) col.appendChild(addRow(c.insert, k + 1)); });
          r.appendChild(col);
        }
        area.appendChild(r);
      }
      const w = st.widgets.find(x => x.id === sel); q('#rv-tbar').classList.toggle('on', !!w && w.type === 'table');
    }
    render();
    // text formatting: the selection in the text or cell being typed in
    const editing = () => { const a = ROOT.activeElement; return a && a.closest && a.closest('[contenteditable=true]'); };
    const fmt = (c, v) => { const t = editing(); if (!t) return msg('Click into a text or a table cell first, then select the words.'); document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); t.dispatchEvent(new Event('input')); };
    const bold = () => low ? fmt('foreColor', LOW_BLUE) : fmt('bold');
    q('#rv-b').onmousedown = e => { e.preventDefault(); bold(); };
    q('#rv-i').onmousedown = e => { e.preventDefault(); fmt('italic'); if (low) msg('Italic is kept in the text, but the grades 1–3 font has no italic, so it prints plain.'); };
    q('#rv-u').onmousedown = e => { e.preventDefault(); fmt('underline'); };
    ed.querySelectorAll('.swb').forEach(b => { b.onmousedown = e => { e.preventDefault(); fmt('foreColor', b.dataset.col); }; });
    for (const [id, c] of [['rv-al', 'justifyLeft'], ['rv-ac', 'justifyCenter'], ['rv-ar', 'justifyRight'], ['rv-aj', 'justifyFull']]) q('#' + id).onmousedown = e => { e.preventDefault(); fmt(c); };
    const undo = () => { typing = null; st.undo(); render(); }, redo = () => { typing = null; st.redo(); render(); };
    q('#rv-undo').onclick = undo; q('#rv-redo').onclick = redo;
    // table structure: the tool's own actions on the selected cell(s)
    const tact = (fn, need) => () => { if (!tableSel()) return msg('Click a table cell first.', true); typing = null; const r = fn(); if (r && r.ok === false) msg(r.message || 'The Session tool refused that change.', true); else msg(need || 'Done. Save & compile to apply it.'); render(); };
    q('#tb-ra').onmousedown = e => e.preventDefault(); q('#rv-tbar').onmousedown = e => e.preventDefault();
    q('#tb-ra').onclick = tact(() => st.insertTableRow(true)); q('#tb-rb').onclick = tact(() => st.insertTableRow(false));
    q('#tb-cl').onclick = tact(() => st.insertTableColumn(true)); q('#tb-cr').onclick = tact(() => st.insertTableColumn(false));
    q('#tb-dr').onclick = tact(() => st.deleteTableRow()); q('#tb-dc').onclick = tact(() => st.deleteTableColumn());
    q('#tb-m').onclick = tact(() => st.mergeSelectedTableCells()); q('#tb-u').onclick = tact(() => st.unmergeSelectedTableCell());
    ed.tabIndex = 0;
    ed.addEventListener('keydown', e => {
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (editing()) { if (mod && k === 'b') { e.preventDefault(); bold(); } return; }
      if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
      if (mod && k === 'y') { e.preventDefault(); return redo(); }
    });
    const logRows = changes => changes.map(c => [VERSION, String(sid), String(slideId), String(ref.slideTitle || ''), String((meta && meta.grade) || ''),
      String((meta && meta.subject) || ''), st.layoutKind, ...c].map(x => String(x).slice(0, 2000)));
    async function recordEdits(changes) {
      if (!changes.length) return '';
      if (pc) { const full = pc.changes(slideId, changes); pc.list0(); return full; }  // what to correct in the deck; the Edit log is for the Session tool's slides
      queueEdits(logRows(changes));
      const r = await sendEdits(), n = `${changes.length} change${changes.length > 1 ? 's' : ''}`;
      return r.waiting ? ` ${n} noted; ${r.waiting} waiting in this browser (${r.why}).` : ` ${n} recorded in the Edit log.`;
    }
    async function saveCanvas(canvas, tex, label, assets = [], files) {
      if (pc) return pcSave(pc, slideId, listItem, q('#rv-pv'), canvas, tex, label, files);
      const body = { sessionId: sid, slideId, sourceSlideId: ref.sourceSlideId || null, sourceSessionId: ref.sourceSessionId || null, widgetCanvas: canvas, tex, assets,
        slideTitle: ref.slideTitle || ref.title || 'Slide', slideType: ref.slideType || 'instructional', editorKind: 'widget' };
      const editor = REVIEW.el;
      editor.inert = true;
      let c;
      try {
        c = await api('/new-session/slide-widget/compile', { ...body, previewOnly: false });
        await api('/new-session/slide-widget/save', { ...body, addToSession: false });
      } finally { editor.inert = false; }
      const pv = c.previewPngPath || g.previewPngPath;
      q('#rv-pv').src = assetUrl(pv); if (listItem) listItem.querySelector('img').src = assetUrl(pv);
      log(`Slide ${esc(slideId)}: ${label}.`, 'ok');
    }
    q('#rv-save').onclick = async () => {
      ed.querySelectorAll('[contenteditable=true]').forEach(t => t.blur());
      q('#rv-save').disabled = true; q('#rv-err').textContent = ''; msg(compiling()); let stop = false;
      const write = c => { try { return satSlideTex(c, ref, meta, sid, g.tex); } catch (e) { e.say = `The Session tool's code writer refused this slide: ${e.message}`; throw e; } };
      try {
        const r = await desk.save({ ...JSON.parse(st.serializeCanvas()), widgets: JSON.parse(JSON.stringify(st.widgets)) }, write, saveCanvas, 'saved from the editing window (blocks)');
        q('#rv-restore').disabled = false;
        if (!r.ok) { stop = !!r.stop; for (const w of st.widgets) if (w.type === 'image' && desk.can(w) && (w.content.pick || '') !== desk.livePick(w.id)) {
          const s = sized.get(w.id), m = w.content.metadata || {}; st.updateWidget(w.id, { content: { ...w.content, pick: desk.livePick(w.id), metadata: s && m.widthValue === s.set ? { ...m, widthValue: s.wd } : m } }, true);
        } render(); return msg(r.msg, true); }
        const note = await recordEdits(editChanges(logBase, st.widgets)).catch(() => ''); logBase = JSON.parse(JSON.stringify(st.widgets));
        if (r.again) return msg(r.again, true);
        msg('Saved and compiled.' + note + r.note + savedNote());
      } catch (e) { q('#rv-err').textContent = `Not saved: ${e.message}${e.payload && e.payload.compileError ? `\n${e.payload.compileError}` : ''}`; msg(e.say || 'The slide did not compile, so nothing was saved. Fix it and save again, or press Undo.', true); }
      finally { q('#rv-save').disabled = stop; }
    };
    q('#rv-restore').onclick = async () => {
      q('#rv-restore').disabled = true; msg('Putting the slide back…');
      try {
        const r = await desk.restore(backup, saveCanvas); if (!r.ok) { q('#rv-restore').disabled = false; return msg(r.msg, true); }
        st.hydrateFromJson(JSON.stringify(backup.widgetCanvas || {})); sel = null; render(); q('#rv-save').disabled = false;
        const note = await recordEdits([['put back', 'slide', '', 'as it was when opened']]).catch(() => ''); logBase = JSON.parse(JSON.stringify(st.widgets)); msg('The slide is back as it was when you opened it.' + note);
      } catch (e) { q('#rv-restore').disabled = false; q('#rv-err').textContent = e.message; msg('Could not put it back.', true); }
    };
    if (pc) { REVIEW.unsaved = () => ed.contains(q('#rv-save')) && JSON.stringify(st.widgets) !== JSON.stringify(logBase); deckButton(pc, q, slideId, listItem, meta, saveCanvas, msg); }
    return { st, render, save: () => q('#rv-save').onclick() };
  }
  // preset (v1.33): a slide already in hand, e.g. one just turned free with “Edit freely” (not saved yet): { g, backup, converted }
  async function editSlide(sid, slideId, listItem, meta, preset) {
    const pc = REVIEW.pc;  // this window's slides, if they were made on this PC
    const ed = REVIEW.el.querySelector('#rv-ed');
    ed.innerHTML = '<div class="stage"><div class="hint">Loading the slide…</div></div>';
    let g;
    if (preset) g = preset.g;
    else {
      try { g = pc ? pc.load(slideId) : await api(`/new-session/slide-widget?session_id=${sid}&slide_id=${slideId}`); }
      catch (e) { ed.innerHTML = `<div class="stage"><div class="err">${esc(e.message)}</div></div>`; return; }
    }
    // the compiled slide shows tex's pictures: an override naming others (a picture change whose last step failed) takes tex's names
    const right = !preset && namesOfTex((g.widgetCanvas || {}).manualTexOverride, g.tex); if (right) g = { ...g, widgetCanvas: { ...g.widgetCanvas, manualTexOverride: right } };
    const wc = JSON.parse(JSON.stringify(g.widgetCanvas || {})), widgets = wc.widgets || [];
    if (wc.exportMode !== 'absolute' && STRUCTURED.includes(wc.layoutKind) && !(wc.manualTexOverride || '').trim()) {
      if (SATX()) return editBlocks({ sid, slideId, listItem, meta, g, ed });
      ed.innerHTML = '<div class="stage"><div class="err">The Session tool\'s code (sat-editor.js) is not loaded: reload Deck → MT (Update), then open the slide again.</div></div>'; return;
    }
    const absolute = wc.exportMode === 'absolute', low = gradeStyle(meta && meta.grade) === 'low';
    const backup = preset && preset.backup ? preset.backup : { widgetCanvas: g.widgetCanvas, tex: g.tex }; // the slide as it was when opened
    const desk = (preset && preset.desk) || (pc ? pcDesk(pc, slideId, g) : pictureDesk(sid, slideId, g)), canPick = absolute && !tablePictures(widgets);
    let logBase = JSON.parse(JSON.stringify(widgets)); // what the edit log compares the next save with
    if (preset && preset.desk) for (const w of logBase) if (w.type === 'image') w.content.pick = desk.livePick(w.id);  // a picture changed and not saved before “Edit freely” is still to be logged
    // typed in the blocks before “Edit freely” and not saved: still to be asked about and listed
    if (pc && preset && preset.base) for (const w of logBase) { const o = preset.base.find(x => x.id === w.id); if (o && o.content && w.content && 'html' in o.content) w.content.html = o.content.html; }
    const logRows = changes => changes.map(c => [VERSION, String(sid), String(slideId), String((g.slideRef || {}).slideTitle || ''), String((meta && meta.grade) || ''),
      String((meta && meta.subject) || ''), absolute ? 'cards' : 'one-column', ...c].map(x => String(x).slice(0, 2000)));
    async function recordEdits(changes) {
      if (!changes.length) return '';
      if (pc) { const full = pc.changes(slideId, changes); pc.list0(); return full; }  // what to correct in the deck; the Edit log is for the Session tool's slides
      queueEdits(logRows(changes));
      const r = await sendEdits(), n = `${changes.length} change${changes.length > 1 ? 's' : ''}`;
      return r.waiting ? ` ${n} noted; ${r.waiting} waiting in this browser (${r.why}).` : ` ${n} recorded in the Edit log.`;
    }
    const B = (id, label, title, cls) => `<button id="${id}" title="${title}"${cls ? ` class="${cls}"` : ''}>${label}</button>`;
    ed.innerHTML = here(`<div class="bar2">
        ${low ? B('rv-b', '<b style="color:#55A4E0">B</b>', 'Grades 1–3 have no bold: makes the text the Session tool’s Blue (Ctrl+B)') : B('rv-b', '<b>B</b>', 'Bold (Ctrl+B)')}
        ${B('rv-i', '<i>I</i>', 'Italic (Ctrl+I)')}${B('rv-u', '<u>U</u>', 'Underline (Ctrl+U)')}
        <span class="sw" title="Text colour (the Session tool’s colours)">${[['Black','000000'],...SAT_PALETTE].map(([n,h])=>`<button class="swb" data-col="#${h}" title="${n}" style="background:#${h}"></button>`).join('')}</span>
        ${B('rv-al', '⯇', 'Align left')}${B('rv-ac', '≡', 'Align center')}${B('rv-ar', '⯈', 'Align right')}${B('rv-aj', '☰', 'Justify')}
        ${absolute ? B('rv-add', '+ Text', 'Add a text box') + B('rv-dup', 'Duplicate', 'Duplicate (Ctrl+D)') + B('rv-front', 'Front', 'Bring to front') + B('rv-back', 'Back', 'Send to back') + B('rv-lock', 'Lock', 'Lock / unlock: a locked item does not move') + B('rv-del', 'Delete', 'Delete (Delete key)') + (canPick ? B('rv-pic', 'Change picture', 'Put another library picture in the picked picture’s place') : '') : ''}
        ${B('rv-undo', 'Undo', 'Undo (Ctrl+Z)')}${B('rv-redo', 'Redo', 'Redo (Ctrl+Shift+Z)')}
        <span class="msg" id="rv-msg">${absolute ? (preset && preset.converted ? 'Free layout, starting where the Session tool puts the blocks. Arrange them, then Save &amp; compile. Undo save puts the Session tool’s layout back.' : 'Drag to move · corner to resize · Shift+click or drag a box to pick several · lines show when edges or middles line up · arrows 1 % (Shift 5 %)') : 'One-column slide: click a text to edit it. Tables are edited in the Session tool.'}</span>
        ${B('rv-restore', 'Undo save', 'Put back the slide as it was when you opened it')}
        ${B('rv-save', 'Save &amp; compile', 'Compile, and save only if it compiles', 'go')}</div>
      ${absolute ? `<div class="bar2 arr" id="rv-arr"><span class="lbl">Arrange</span>
        ${B('ar-l', 'Left', 'Line up the left edges (one item: on the slide)')}${B('ar-c', 'Centre', 'Line up the middles, across')}${B('ar-r', 'Right', 'Line up the right edges')}
        ${B('ar-t', 'Top', 'Line up the top edges')}${B('ar-m', 'Middle', 'Line up the middles, down')}${B('ar-b', 'Bottom', 'Line up the bottom edges')}<span class="sep"></span>
        ${B('ar-sw', 'Same width', 'As wide as the first one picked (pictures keep their shape)')}${B('ar-sh', 'Same height', 'As tall as the first one picked (pictures keep their shape)')}${B('ar-ss', 'Same size', 'The size of the first one picked')}<span class="sep"></span>
        ${B('ar-da', 'Spread across', 'Equal gaps between them, left to right (3 or more)')}${B('ar-dd', 'Spread down', 'Equal gaps between them, top to bottom (3 or more)')}<span class="sep"></span>
        ${B('ar-tidy', 'Tidy', 'Pictures of about the same size made one size; rows levelled, columns lined up, gaps evened (the picked items, or the whole slide)', 'go')}</div>` : ''}
      <div class="lowbar" id="rv-low" hidden></div>
      <div id="rv-choose"></div><div class="stage"><div id="rv-area"></div><div class="pv"><div class="lbl">Compiled slide</div><img id="rv-pv" alt=""><div class="err" id="rv-err"></div></div></div>`);
    const q = s => ed.querySelector(s), msg = (t, bad) => { q('#rv-msg').textContent = here(t); q('#rv-msg').style.color = bad ? '#b91c1c' : ''; };
    q('#rv-restore').disabled = true;
    if (pc) { if (pc.page(slideId)) q('#rv-pv').src = pc.page(slideId); } else if (g.previewPngPath) q('#rv-pv').src = assetUrl(g.previewPngPath);
    // the window writes one-column and card slides only: a two-column, multi-column or sectioned slide saved here
    // would come out as one column (flowTex ignores widget columns), so those are not saved from the window
    // left for this view: free (absolute) slides, and flow slides with a TeX override or no block layout — those last
    // are not saved from here (their code is not written from the blocks)
    // v1.33 an override Deck → MT wrote (its code is what this window writes for these blocks: listen-and-repeat, word cards and
    // pictures beside a table drawn by v1.29–v1.32, or a slide turned free here) is ours to rewrite; only one written by hand is kept
    const ovBody = t => (/\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n([\s\S]*)\n\n {4}\}\n\\end\{document\}/.exec(t || '') || [])[1];
    const oursOv = () => { const o = (wc.manualTexOverride || '').trim(); return o === FREE_MARK || (absolute && ovBody(o) === absoluteTex(widgets)); };
    const ownOverride = absolute && (wc.manualTexOverride || '').trim() && !widgets.some(w => /data-d2m-frame/.test((w.content && w.content.html) || '')) && !oursOv();
    // v1.37.2 such a slide (a layout-template slide Deck → MT built, whose text is only in its code, or one with code written in the
    // Session tool) is edited as its code: the words change in place, nothing is redrawn, so the layout stays as it is
    const codeEdit = !!(ownOverride && ovBody(wc.manualTexOverride) != null);
    if (ownOverride && !codeEdit) { q('#rv-save').disabled = true; q('#rv-save').title = 'Edit this slide in the Session tool'; msg('This free slide has its own code (a TeX override) in a shape this window can\'t edit. Edit it in the Session tool.', true); }
    if (!absolute) { q('#rv-save').disabled = true; q('#rv-save').title = 'Edit this slide in the Session tool'; msg((wc.manualTexOverride || '').trim() ? 'This slide uses a TeX override in the Session tool, so its code is not written from the blocks: edit it in the Session tool.' : `This slide has no block layout the window knows (“${wc.layoutKind || 'none'}”): edit it in the Session tool.`, true); }
    const doc = html => new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html').body;
    const past = [], future = [];
    const snap = () => { past.push(JSON.stringify(widgets)); if (past.length > 60) past.shift(); future.length = 0; };
    const restoreFrom = (from, to) => { const h = from.pop(); if (!h) return msg('Nothing to ' + (from === past ? 'undo.' : 'redo.')); to.push(JSON.stringify(widgets)); widgets.splice(0, widgets.length, ...JSON.parse(h)); sel = null; group = []; render(); };
    let sel = null;
    const area = q('#rv-area');
    const isFrame = w => w.type === 'text' && (() => { const f = doc(w.content.html).querySelector('[data-frame="tcolorbox"]'); return !!f && !f.textContent.trim(); })();
    const clampPos = w => { const p = w.position; for (const k of ['width', 'height']) p[k] = +n3(Math.max(5, Math.min(100, p[k]))); p.x = +n3(Math.max(0, Math.min(100 - p.width, p.x))); p.y = +n3(Math.max(0, Math.min(100 - p.height, p.y))); };
    // v1.33 lining things up (Mohamed: pictures in a row or a column must come out the same size and level, as the Session
    // tool's own layouts make them, not a little up or down as a free drag leaves them). Units: % of the slide's width (x)
    // and of its height (y); the snap distances are about 6 px on an 820 px slide.
    const SNAP_X = 0.8, SNAP_Y = 1.4;
    const boxOf = ps => { const x = Math.min(...ps.map(p => p.x)), y = Math.min(...ps.map(p => p.y)); return { x, y, w: Math.max(...ps.map(p => p.x + p.width)) - x, h: Math.max(...ps.map(p => p.y + p.height)) - y }; };
    function snapMove(b, others) {
      const xs = [50, ...others.flatMap(o => { const p = o.position; return [p.x, p.x + p.width / 2, p.x + p.width]; })];
      const ys = [50, ...others.flatMap(o => { const p = o.position; return [p.y, p.y + p.height / 2, p.y + p.height]; })];
      const near = (vals, lines, lim) => { let r = null; for (const v of vals) for (const l of lines) { const d = l - v; if (Math.abs(d) <= lim && (!r || Math.abs(d) < Math.abs(r.d))) r = { d, l }; } return r; };
      const sx = near([b.x, b.x + b.w / 2, b.x + b.w], xs, SNAP_X), sy = near([b.y, b.y + b.h / 2, b.y + b.h], ys, SNAP_Y);
      return { x: b.x + (sx ? sx.d : 0), y: b.y + (sy ? sy.d : 0), lines: { x: sx ? sx.l : null, y: sy ? sy.l : null } };
    }
    function snapSize(w, wd, ht, k, others) { // k: the picture's shape kept (0 = free)
      const same = others.filter(o => o.type === w.type), p = w.position;
      const ow = same.find(o => Math.abs(o.position.width - wd) <= SNAP_X), oh = !ow && same.find(o => Math.abs(o.position.height - ht) <= SNAP_Y);
      if (ow) { wd = ow.position.width; if (k) ht = wd / 100 / k / 0.5625 * 100; }
      else if (oh) { ht = oh.position.height; if (k) wd = ht / 100 * 0.5625 * k * 100; }
      return { wd, ht, lines: { x: ow ? p.x + wd : null, y: oh ? p.y + ht : null } };
    }
    function guides(lines) {
      area.querySelectorAll('.guide').forEach(x => x.remove());
      if (!lines) return;
      for (const [k, v] of Object.entries(lines)) {
        if (v == null) continue;
        const gd = document.createElement('div'); gd.className = 'guide ' + k;
        Object.assign(gd.style, k === 'x' ? { left: v + '%' } : { top: v + '%' }); area.appendChild(gd);
      }
    }
    // grades 1–3: offer to turn the slide's bold into Blue (since v1.37.0 the build writes Blue; slides built before still have bold)
    function lowBar() {
      const el = q('#rv-low'); if (!low) return;
      const n = widgets.filter(w => w.type === 'text').reduce((a, w) => a + boldToBlue(w.content.html).n, 0);
      el.hidden = !n; if (!n) return;
      el.innerHTML = `Grade ${esc(String(meta.grade))}: the slide font for grades 1–3 has no bold, so bold text is coloured the Session tool’s Blue instead. This slide has ${n} bold part${n > 1 ? 's' : ''}. <button id="rv-blue">Make them blue</button>`;
      el.querySelector('#rv-blue').onclick = () => { snap(); for (const w of widgets) if (w.type === 'text') w.content.html = boldToBlue(w.content.html).html; render(); msg('Bold changed to Blue. Save & compile to apply it.'); };
    }
    // v1.33 several items can be picked (Shift+click, or a box dragged on the slide); the first picked is the one “Same …” matches
    let group = [];
    const mark = () => area.querySelectorAll('.w').forEach(x => x.classList.toggle('sel', group.some(w => w.id === x.dataset.id)));
    function select(w, add) {
      if (w !== sel) q('#rv-choose').innerHTML = '';
      if (add && w) group = group.includes(w) ? group.filter(x => x !== w) : [...group, w]; else group = w ? [w] : [];
      sel = group[group.length - 1] || null; mark();
      if (absolute) q('#rv-lock').textContent = sel && sel.locked ? 'Unlock' : 'Lock';
    }
    function render() {
      area.innerHTML = ''; lowBar();
      if (!absolute) {
        area.className = 'flow';
        for (const w of [...widgets].sort((a, b) => a.position.y - b.position.y)) {
          if (w.type !== 'text') { const d = document.createElement('div'); d.className = 'hint'; d.textContent = w.type === 'image' ? '[picture]' : here('[table: edit it in the Session tool]'); area.appendChild(d); continue; }
          const t = document.createElement('div'); t.className = 'tx'; t.contentEditable = 'true'; t.innerHTML = w.content.html;
          t.addEventListener('focus', () => snap()); t.addEventListener('input', () => { w.content.html = t.innerHTML; });
          area.appendChild(t);
        }
        return;
      }
      area.className = 'canvas';
      const W = area.clientWidth || 820, fs = W * 0.024;
      for (const w of widgets) {
        const d = document.createElement('div'); d.className = 'w' + (group.includes(w) ? ' sel' : '') + (w.locked ? ' locked' : ''); d.dataset.id = w.id;
        const p = w.position; Object.assign(d.style, { left: p.x + '%', top: p.y + '%', width: p.width + '%', height: p.height + '%', zIndex: w.zIndex || 1 });
        if (w.type === 'image') d.innerHTML = w.content.src ? `<img src="${esc(desk.url(w))}" alt="">` : '<div class="ph">waiting for Graphic</div>';
        else if (w.type === 'table') { d.innerHTML = w.content.html; d.style.fontSize = fs * 0.8 + 'px'; d.style.overflow = 'hidden'; }
        else if (isFrame(w)) {
          const f = doc(w.content.html).querySelector('[data-frame]'), a = k => f.getAttribute('data-d2m-' + k);
          const line = a('line') === null ? '595959' : a('line'), lw = a('linew') === null ? 0.75 : +a('linew'), arc = a('arc') === null ? 3 : +a('arc');
          Object.assign(d.style, { background: '#' + (a('fill') || 'FFFFFF'), border: line ? `${Math.max(1, lw * 1.33)}px solid #${line}` : '0', borderRadius: a('round') === '0' ? '0' : (arc / 100 * W) + 'px' });
        } else {
          const body = doc(w.content.html), first = body.querySelector('p, li');
          const ins = ((first && first.getAttribute('data-d2m-ins')) || '0.6,0.3,0.6,0.3').split(',').map(Number);
          const t = document.createElement('div'); t.className = 'tx'; t.innerHTML = w.content.html;
          Object.assign(t.style, { fontSize: fs + 'px', lineHeight: 1.2, padding: `${ins[1] / 100 * W}px ${ins[2] / 100 * W}px ${ins[3] / 100 * W}px ${ins[0] / 100 * W}px`,
            justifyContent: { c: 'center', b: 'flex-end' }[first && first.getAttribute('data-d2m-anchor')] || 'flex-start' });
          t.addEventListener('dblclick', () => { t.contentEditable = 'true'; t.focus(); snap(); });
          t.addEventListener('blur', () => { if (t.contentEditable === 'true') { t.contentEditable = 'false'; w.content.html = t.innerHTML; lowBar(); } });
          t.addEventListener('input', () => { w.content.html = t.innerHTML; });
          d.appendChild(t);
        }
        const h = document.createElement('i'); h.className = 'h'; d.appendChild(h);
        d.addEventListener('pointerdown', e => {
          if (e.target.closest('[contenteditable=true]')) return;
          ed.focus({ preventScroll: true }); e.stopPropagation();
          if (e.shiftKey) { select(w, true); e.preventDefault(); return; } // Shift+click: add to (or take out of) the picked items
          if (!group.includes(w)) select(w); else { if (w !== sel) q('#rv-choose').innerHTML = ''; sel = w; q('#rv-lock').textContent = w.locked ? 'Unlock' : 'Lock'; }
          if (w.locked) { msg('This item is locked. Press Unlock to move it.'); return; }
          const r = area.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, p0 = { ...w.position }, resize = e.target === h;
          const keepShape = w.type === 'image' && ((w.content.metadata || {}).lockAspect !== false) && p0.width > 0 && p0.height > 0;
          // a drag moves every picked item that isn't locked, as one block; the corner resizes only the item it belongs to
          const movers = resize ? [w] : group.filter(x => !x.locked), p0s = new Map(movers.map(x => [x, { ...x.position }]));
          const others = widgets.filter(x => !movers.includes(x) && x.visible !== false);
          let moved = false;
          const mv = ev => {
            const dx = (ev.clientX - sx) / r.width * 100, dy = (ev.clientY - sy) / r.height * 100;
            if (!moved) { if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 3) return; snap(); moved = true; }
            if (resize) {
              let wd = Math.max(5, Math.min(100 - p0.x, p0.width + dx)), ht = Math.max(5, Math.min(100 - p0.y, p0.height + dy));
              const k = keepShape ? (p0.width / 100) / (p0.height / 100 * 0.5625) : 0;
              if (keepShape) { // the tool's rule: the shape of the box is kept (in slide units: % of width vs % of height)
                if (Math.abs(dx) > Math.abs(dy) * 0.5625) ht = wd / 100 / k / 0.5625 * 100; else wd = ht / 100 * 0.5625 * k * 100;
                if (p0.x + wd > 100) { wd = 100 - p0.x; ht = wd / 100 / k / 0.5625 * 100; }
                if (p0.y + ht > 100) { ht = 100 - p0.y; wd = ht / 100 * 0.5625 * k * 100; }
              }
              // v1.33 the size snaps to an item of the same kind that is nearly as wide or as tall
              const s = snapSize(w, wd, ht, k, others); wd = s.wd; ht = s.ht; guides(s.lines);
              w.position.width = wd; w.position.height = ht;
              Object.assign(d.style, { width: wd + '%', height: ht + '%' });
            } else {
              // v1.33 the block's edges and middles snap to the other items' edges and middles and to the slide's middle
              const b0 = boxOf([...p0s.values()]);
              const s = snapMove({ x: Math.max(0, Math.min(100 - b0.w, b0.x + dx)), y: Math.max(0, Math.min(100 - b0.h, b0.y + dy)), w: b0.w, h: b0.h }, others);
              guides(s.lines);
              for (const [x, p] of p0s) {
                x.position.x = p.x + s.x - b0.x; x.position.y = p.y + s.y - b0.y;
                const el = area.querySelector(`.w[data-id="${x.id}"]`); if (el) Object.assign(el.style, { left: x.position.x + '%', top: x.position.y + '%' });
              }
            }
          };
          const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); guides(null); if (moved) movers.forEach(clampPos); };
          document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); e.preventDefault();
        });
        area.appendChild(d);
      }
    }
    render();
    // text formatting: applies to the selection in the text being edited
    const editing = () => { const a = ROOT.activeElement; return a && a.closest && a.closest('.tx[contenteditable=true]'); };
    const fmt = (c, v) => { const t = editing(); if (!t) return msg('Double-click a text first, then select the words.'); document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); t.dispatchEvent(new Event('input')); };
    const bold = () => low ? fmt('foreColor', LOW_BLUE) : fmt('bold');
    q('#rv-b').onmousedown = e => { e.preventDefault(); bold(); };
    q('#rv-i').onmousedown = e => { e.preventDefault(); fmt('italic'); if (low) msg('Italic is kept in the text, but the grades 1–3 font has no italic, so it prints plain.'); };
    q('#rv-u').onmousedown = e => { e.preventDefault(); fmt('underline'); };
    ed.querySelectorAll('.swb').forEach(b => { b.onmousedown = e => { e.preventDefault(); fmt('foreColor', b.dataset.col); }; });
    for (const [id, c] of [['rv-al', 'justifyLeft'], ['rv-ac', 'justifyCenter'], ['rv-ar', 'justifyRight'], ['rv-aj', 'justifyFull']]) q('#' + id).onmousedown = e => { e.preventDefault(); fmt(c); };
    q('#rv-undo').onclick = () => restoreFrom(past, future);
    q('#rv-redo').onclick = () => restoreFrom(future, past);
    const picNote = 'Pictures cannot be added, deleted or duplicated here: the Session tool numbers picture files by their order, and a change can put one picture in place of another. Do that in the Session tool. To put another picture in this one\'s place, use Change picture.';
    const actions = {
      duplicate() { if (!sel) return msg('Select an item first.'); if (sel.type === 'image') return msg(picNote, true); snap(); const c = JSON.parse(JSON.stringify(sel)); c.id = uuid(); c.position.x = Math.min(95, c.position.x + 2); c.position.y = Math.min(95, c.position.y + 2); c.zIndex = Math.max(0, ...widgets.map(x => x.zIndex || 0)) + 1; clampPos(c); widgets.push(c); group = [c]; sel = c; render(); },
      remove() {
        if (!group.length) return msg('Select an item first.'); if (group.some(x => x.type === 'image')) return msg(picNote, true);
        snap(); for (const x of group) widgets.splice(widgets.indexOf(x), 1); group = []; sel = null; render();
      },
      layer(step) { if (!sel) return; const order = [...widgets].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0)), i = order.indexOf(sel), o = order[i + step]; if (!o) return; snap(); [sel.zIndex, o.zIndex] = [o.zIndex, sel.zIndex]; render(); },
      edge(front) { if (!sel) return msg('Select an item first.'); snap(); const zs = widgets.map(x => x.zIndex || 0); sel.zIndex = front ? Math.max(...zs) + 1 : Math.min(...zs) - 1; const order = [...widgets].sort((a, b) => a.zIndex - b.zIndex); order.forEach((x, k) => { x.zIndex = k + 1; }); render(); },
      lock() { if (!sel) return msg('Select an item first.'); snap(); const to = !sel.locked; for (const x of group) x.locked = to; render(); q('#rv-lock').textContent = to ? 'Unlock' : 'Lock'; },
      nudge(dx, dy) {
        const ms = group.filter(x => !x.locked); if (!ms.length) return; snap();
        const b = boxOf(ms.map(x => x.position)), ddx = Math.max(-b.x, Math.min(100 - b.x - b.w, dx)), ddy = Math.max(-b.y, Math.min(100 - b.y - b.h, dy));
        for (const x of ms) { x.position.x += ddx; x.position.y += ddy; clampPos(x); } render();
      },
      // v1.33 Arrange: line up, one size, even gaps, tidy. One item picked: lined up on the slide itself.
      align(kind) {
        const ws = group.filter(x => !x.locked); if (!ws.length) return msg('Pick the items first: click one, Shift+click more, or drag a box around them.');
        const one = ws.length === 1, b = one ? { x: 0, y: 0, w: 100, h: 100 } : boxOf(ws.map(x => x.position));
        snap();
        for (const x of ws) {
          const p = x.position;
          if (kind === 'l') p.x = b.x; else if (kind === 'r') p.x = b.x + b.w - p.width; else if (kind === 'c') p.x = b.x + b.w / 2 - p.width / 2;
          else if (kind === 't') p.y = b.y; else if (kind === 'b') p.y = b.y + b.h - p.height; else if (kind === 'm') p.y = b.y + b.h / 2 - p.height / 2;
          clampPos(x);
        }
        render(); msg(`${ws.length} item${ws.length > 1 ? 's' : ''} lined up${one ? ' on the slide' : ''}.`);
      },
      same(kind) {
        const ws = group.filter(x => !x.locked); if (group.length < 2) return msg('Pick two or more: the first one picked gives the size.');
        const ref = group[0].position; snap();
        for (const x of ws) {
          if (x === group[0]) continue;
          const p = x.position, cx = p.x + p.width / 2, cy = p.y + p.height / 2, keep = x.type === 'image' && kind !== 'size' && p.width > 0 && p.height > 0, k = p.width / p.height;
          if (kind === 'width') { p.width = ref.width; if (keep) p.height = p.width / k; }
          else if (kind === 'height') { p.height = ref.height; if (keep) p.width = p.height * k; }
          else { p.width = ref.width; p.height = ref.height; } // a picture is drawn inside its box, keeping its shape
          p.x = cx - p.width / 2; p.y = cy - p.height / 2; clampPos(x);
        }
        render(); msg(`Made the ${kind === 'size' ? 'size' : kind} of the first one picked.`);
      },
      spread(across) {
        const ws = group.filter(x => !x.locked); if (ws.length < 3) return msg('Pick three or more to spread them evenly.');
        const a = across ? 'x' : 'y', s = across ? 'width' : 'height', o = ws.slice().sort((m, n) => m.position[a] - n.position[a]);
        const first = o[0].position[a], end = o[o.length - 1].position[a] + o[o.length - 1].position[s], gap = (end - first - o.reduce((t, x) => t + x.position[s], 0)) / (o.length - 1);
        snap(); let at = first; for (const x of o) { x.position[a] = at; at += x.position[s] + gap; clampPos(x); }
        render(); msg(`Spread evenly ${across ? 'across' : 'down'}.`);
      },
      tidy() {
        const ws = (group.length > 1 ? group : widgets).filter(x => !x.locked && x.visible !== false); if (ws.length < 2) return msg('Nothing to tidy.');
        snap(); const n = tidyItems(ws); render(); msg(n ? `Tidied: ${n}.` : 'Already tidy.');
      },
    };
    // Tidy: what a careful person does by hand. Pictures within 20 % of each other's size get one size (on their centres);
    // items side by side (middles within a third of the smaller height) get one middle; items one above another (middles
    // within a third of the smaller width) one middle across; rows and columns of 3 or more get even gaps.
    function tidyItems(ws) {
      const P = x => x.position, done = [];
      const pics = ws.filter(x => x.type === 'image'), sizes = [];
      for (const x of pics) { const gr = sizes.find(g => g.every(o => Math.abs(P(o).width - P(x).width) <= Math.max(P(o).width, P(x).width) * 0.2 && Math.abs(P(o).height - P(x).height) <= Math.max(P(o).height, P(x).height) * 0.2)); gr ? gr.push(x) : sizes.push([x]); }
      let resized = 0;
      for (const gr of sizes.filter(g => g.length > 1)) {
        const w = gr.reduce((a, x) => a + P(x).width, 0) / gr.length, h = gr.reduce((a, x) => a + P(x).height, 0) / gr.length;
        for (const x of gr) { const p = P(x), cx = p.x + p.width / 2, cy = p.y + p.height / 2; if (Math.abs(p.width - w) > 0.01 || Math.abs(p.height - h) > 0.01) resized++; p.width = w; p.height = h; p.x = cx - w / 2; p.y = cy - h / 2; }
      }
      if (resized) done.push(`${resized} picture${resized > 1 ? 's' : ''} made one size`);
      const lines = (key, size) => {
        const mid = x => P(x)[key] + P(x)[size] / 2, out = [], left = ws.slice();
        while (left.length) {
          const a = left.shift(), line = [a, ...left.filter(x => Math.abs(mid(x) - mid(a)) < Math.min(P(x)[size], P(a)[size]) / 3)];
          for (const x of line.slice(1)) left.splice(left.indexOf(x), 1);
          if (line.length > 1) out.push(line);
        }
        return out;
      };
      let lev = 0;
      for (const [key, size, other, osize] of [['y', 'height', 'x', 'width'], ['x', 'width', 'y', 'height']]) {
        for (const line of lines(key, size)) {
          const m = line.reduce((a, x) => a + P(x)[key] + P(x)[size] / 2, 0) / line.length;
          for (const x of line) { const v = m - P(x)[size] / 2; if (Math.abs(v - P(x)[key]) > 0.01) lev++; P(x)[key] = v; }
          if (line.length >= 3) { // even gaps along the line
            const o = line.slice().sort((a, b) => P(a)[other] - P(b)[other]), first = P(o[0])[other], end = P(o[o.length - 1])[other] + P(o[o.length - 1])[osize];
            const gap = (end - first - o.reduce((t, x) => t + P(x)[osize], 0)) / (o.length - 1);
            if (gap > 0) { let at = first; for (const x of o) { if (Math.abs(P(x)[other] - at) > 0.01) lev++; P(x)[other] = at; at += P(x)[osize] + gap; } }
          }
        }
      }
      if (lev) done.push('rows and columns lined up');
      ws.forEach(clampPos);
      return done.join(', ');
    }
    if (absolute) {
      q('#rv-add').onclick = () => { snap(); const w = { id: uuid(), type: 'text', position: { x: 30, y: 45, width: 40, height: 10 }, angle: 0, zIndex: Math.max(0, ...widgets.map(x => x.zIndex || 0)) + 1, locked: false, visible: true, style: {}, content: { kind: 'text', html: '<p style="text-align: center" data-d2m-anchor="c" data-d2m-ins="0.6,0.3,0.6,0.3">New text</p>' } }; widgets.push(w); group = [w]; sel = w; render(); };
      q('#rv-dup').onclick = () => actions.duplicate();
      if (canPick) q('#rv-pic').onclick = () => {
        if (!sel || !desk.can(sel)) return msg(sel && sel.type === 'image' ? 'This picture is waiting for Graphic.' : 'Pick a picture on the slide first.', true);
        const id = sel.id; pictureChooser(q('#rv-choose'), x => { const w = widgets.find(z => z.id === id); if (!w) return; snap(); desk.found[x.id] = x; w.content.pick = x.id; render(); msg('Save & compile puts this picture on the slide, in the same box.'); });
      };
      q('#rv-front').onclick = () => actions.edge(true); q('#rv-back').onclick = () => actions.edge(false);
      q('#rv-lock').onclick = () => actions.lock(); q('#rv-del').onclick = () => actions.remove();
      for (const k of ['l', 'c', 'r', 't', 'm', 'b']) q('#ar-' + k).onclick = () => actions.align(k);
      q('#ar-sw').onclick = () => actions.same('width'); q('#ar-sh').onclick = () => actions.same('height'); q('#ar-ss').onclick = () => actions.same('size');
      q('#ar-da').onclick = () => actions.spread(true); q('#ar-dd').onclick = () => actions.spread(false); q('#ar-tidy').onclick = () => actions.tidy();
      // a box dragged on the empty slide picks every item it touches (Shift: adds to the picked ones); a click there drops the pick
      area.addEventListener('pointerdown', e => {
        if (e.target !== area) return;
        const r = area.getBoundingClientRect(), at = ev => [(ev.clientX - r.left) / r.width * 100, (ev.clientY - r.top) / r.height * 100];
        const [x0, y0] = at(e), keep = e.shiftKey ? group.slice() : [], box = document.createElement('div'); box.className = 'marq';
        let dragged = false;
        const mv = ev => {
          const [x1, y1] = at(ev), L = Math.min(x0, x1), T = Math.min(y0, y1), R = Math.max(x0, x1), Bm = Math.max(y0, y1);
          if (!dragged) { if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 0.6) return; dragged = true; area.appendChild(box); }
          Object.assign(box.style, { left: L + '%', top: T + '%', width: (R - L) + '%', height: (Bm - T) + '%' });
          const hit = widgets.filter(w => w.visible !== false && w.position.x < R && w.position.x + w.position.width > L && w.position.y < Bm && w.position.y + w.position.height > T);
          group = [...keep, ...hit.filter(w => !keep.includes(w))]; sel = group[group.length - 1] || null; mark();
        };
        const up = () => {
          document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); box.remove();
          if (!dragged) { if (!e.shiftKey) select(null); return; }
          msg(group.length ? `${group.length} picked. Arrange them with the buttons, or drag one to move them all.` : 'Nothing picked.');
        };
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); e.preventDefault();
      });
    }
    ed.tabIndex = 0;
    ed.addEventListener('keydown', e => {
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (editing()) { // inside a text: Ctrl+B follows the grade rule; other keys are the browser's own
        if (mod && k === 'b') { e.preventDefault(); bold(); }
        if (e.key === 'Escape') editing().blur();
        return;
      }
      if (e.target.closest('select, input, textarea')) return;
      if (mod && k === 'z') { e.preventDefault(); return e.shiftKey ? restoreFrom(future, past) : restoreFrom(past, future); }
      if (mod && k === 'y') { e.preventDefault(); return restoreFrom(future, past); }
      if (!absolute) return;
      if (mod && k === 'd') { e.preventDefault(); return actions.duplicate(); }
      if (mod && e.key === ']') { e.preventDefault(); return actions.layer(1); }
      if (mod && e.key === '[') { e.preventDefault(); return actions.layer(-1); }
      if (e.key === 'Escape') return select(null);
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return actions.remove(); }
      if (e.key === 'Tab') { e.preventDefault(); const i = widgets.indexOf(sel); return select(widgets[(i + 1) % widgets.length]); }
      const st = e.shiftKey ? 5 : 1, dir = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
      if (dir) { e.preventDefault(); actions.nudge(dir[0], dir[1]); }
    });
    async function saveCanvas(canvas, tex, label, assets = [], files) {
      if (pc) return pcSave(pc, slideId, listItem, q('#rv-pv'), canvas, tex, label, files);
      const ref = g.slideRef || {};
      const body = { sessionId: sid, slideId, sourceSlideId: ref.sourceSlideId || null, sourceSessionId: ref.sourceSessionId || null, widgetCanvas: canvas, tex, assets,
        slideTitle: ref.slideTitle || ref.title || 'Slide', slideType: ref.slideType || 'instructional', editorKind: 'widget' };
      const editor = REVIEW.el;
      editor.inert = true;
      let c;
      try {
        c = await api('/new-session/slide-widget/compile', { ...body, previewOnly: false });
        await api('/new-session/slide-widget/save', { ...body, addToSession: false });
      } finally { editor.inert = false; }
      const pv = c.previewPngPath || g.previewPngPath;
      q('#rv-pv').src = assetUrl(pv); if (listItem) listItem.querySelector('img').src = assetUrl(pv);
      log(`Slide ${esc(slideId)}: ${label}.`, 'ok');
    }
    q('#rv-save').onclick = async () => {
      ed.querySelectorAll('[contenteditable=true]').forEach(t => t.blur());
      // Deck → MT card slides (v1.18) keep their drawn code as a TeX override; any other free slide gets the Session tool's own code
      const cards = absolute && widgets.some(w => /data-d2m-frame/.test((w.content && w.content.html) || '')) || !!(wc.manualTexOverride || '').trim();
      const write = c => {
        const no = (why, e = new Error(why)) => { e.say = why; throw e; };
        if (absolute && !cards && SATX()) { delete c.manualTexOverride; try { return satSlideTex(c, g.slideRef || {}, meta, sid, g.tex); } catch (e) { no(`The Session tool's code writer refused this slide: ${e.message}`, e); } }
        const tex = withBody(g.tex, absolute ? absoluteTex(c.widgets) : flowTex(c.widgets, g.tex));
        if (!tex) no('The slide\'s stored code has an unexpected shape; edit this one in the Session tool.');
        // a card slide keeps its drawing through the editor's TeX override; not while a picture waits for Graphic
        if (absolute && cards && !c.widgets.some(w => w.type === 'image' && !w.content.src)) c.manualTexOverride = tex; else delete c.manualTexOverride;
        return { tex };
      };
      q('#rv-save').disabled = true; q('#rv-err').textContent = ''; msg(compiling()); let stop = false;
      try {
        const r = await desk.save({ ...wc, widgets }, write, saveCanvas, 'saved from the editing window');
        q('#rv-restore').disabled = false;
        if (!r.ok) { stop = !!r.stop; for (const w of widgets) if (desk.can(w)) w.content.pick = desk.livePick(w.id); render(); return msg(r.msg, true); }
        const note = await recordEdits(editChanges(logBase, widgets)).catch(() => ''); logBase = JSON.parse(JSON.stringify(widgets));
        if (r.again) return msg(r.again, true);
        msg('Saved and compiled.' + note + r.note + savedNote());
      } catch (e) { q('#rv-err').textContent = `Not saved: ${e.message}${e.payload && e.payload.compileError ? `\n${e.payload.compileError}` : ''}`; msg(e.say || 'The slide did not compile, so nothing was saved. Fix it and save again, or press Undo.', true); }
      finally { q('#rv-save').disabled = stop; }
    };
    q('#rv-restore').onclick = async () => {
      q('#rv-restore').disabled = true; msg('Putting the slide back…');
      try {
        const r = await desk.restore(backup, saveCanvas); if (!r.ok) { q('#rv-restore').disabled = false; return msg(r.msg, true); }
        widgets.splice(0, widgets.length, ...JSON.parse(JSON.stringify(backup.widgetCanvas.widgets || []))); render(); q('#rv-save').disabled = false;
        const note = await recordEdits([['put back', 'slide', '', 'as it was when opened']]).catch(() => ''); logBase = JSON.parse(JSON.stringify(widgets)); msg('The slide is back as it was when you opened it.' + note);
      } catch (e) { q('#rv-restore').disabled = false; q('#rv-err').textContent = e.message; msg('Could not put it back.', true); }
    };
    if (pc) { REVIEW.unsaved = () => ed.contains(q('#rv-save')) && JSON.stringify(widgets) !== JSON.stringify(logBase); deckButton(pc, q, slideId, listItem, meta, saveCanvas, msg); }
    // v1.39.0 a layout slide opens as its texts and pictures (layout-parts.js reads its code); code it doesn't know, as code
    if (codeEdit) { const p = window.D2M_LAYOUT ? window.D2M_LAYOUT.parse(ovBody(wc.manualTexOverride)) : { ok: false, why: '' }; if (p.ok) layoutEditor(p); else codeEditor(p.why); }
    // v1.37.2 the slide's text edited in its code (see codeEdit): the body of its TeX override in a text box; Save & compile writes
    // it back as the override (the header is kept), and saves only if it compiles; Undo save puts the code back as it was
    function codeEditor(why) {
      const tpl = !widgets.some(w => w.type === 'text' || w.type === 'table');
      ed.querySelectorAll('.bar2 button').forEach(b => { if (b.id !== 'rv-save' && b.id !== 'rv-restore' && b.id !== 'rv-deck') b.disabled = true; });
      ed.querySelectorAll('.swb').forEach(b => { b.disabled = true; });
      if (q('#rv-arr')) q('#rv-arr').hidden = true;
      const area = q('#rv-area'); area.hidden = true;
      const box = document.createElement('div'); box.className = 'rv-code';
      box.innerHTML = `<div class="lbl">${tpl ? 'This slide was built from a layout template, so its text is in its code.' : 'This slide has its own code (a TeX override), so its text is edited there.'} Change the words; leave the \\commands, {braces} and numbers as they are. Then Save &amp; compile.${why ? ` (${esc(why)})` : ''}</div><textarea id="rv-code" spellcheck="false" aria-label="The slide's code"></textarea>`;
      area.parentNode.insertBefore(box, area);
      const ta = box.querySelector('#rv-code');
      ta.value = ovBody(wc.manualTexOverride);
      let saved = ta.value; if (pc) REVIEW.unsaved = () => ed.contains(ta) && ta.value.trimEnd() !== saved.trimEnd();
      msg('Edit the words in the code below, then Save & compile. Undo save puts the slide back as it was when you opened it.');
      const braces = t => { const x = t.replace(/\\[{}]/g, ''); return [(x.match(/\{/g) || []).length, (x.match(/\}/g) || []).length]; };
      q('#rv-save').onclick = async () => {
        const body = ta.value.replace(/\s+$/, ''), [o, c] = braces(body);
        if (o !== c) return msg(`The code has ${o} “{” and ${c} “}”: they must match. Check what you changed, or press Undo save.`, true);
        const tex = withBody(wc.manualTexOverride, body);
        if (!tex) return msg('The slide\'s code has an unexpected shape; edit this one in the Session tool.', true);
        const canvas = { ...wc, widgets, manualTexOverride: tex };
        q('#rv-save').disabled = true; q('#rv-err').textContent = ''; msg(compiling());
        try {
          await saveCanvas(canvas, tex, 'text changed in its code');
          wc.manualTexOverride = tex; q('#rv-restore').disabled = false;
          const a = saved.split('\n'), b = body.split('\n'), was = a.filter(l => !b.includes(l)).join('\n'), now = b.filter(l => !a.includes(l)).join('\n');
          const note = await recordEdits(was || now ? [['text', 'slide code', was, now]] : []).catch(() => ''); saved = body;
          msg('Saved and compiled.' + note + savedNote());
        } catch (e) { q('#rv-err').textContent = `Not saved: ${e.message}${e.payload && e.payload.compileError ? `\n${e.payload.compileError}` : ''}`; msg('The slide did not compile, so nothing was saved. Fix it and save again, or press Undo save.', true); }
        finally { q('#rv-save').disabled = false; }
      };
      const putBack = q('#rv-restore').onclick;
      q('#rv-restore').onclick = async () => {
        await putBack();
        if (!q('#rv-restore').disabled) return;  // not put back
        wc.manualTexOverride = (backup.widgetCanvas || {}).manualTexOverride || wc.manualTexOverride;
        ta.value = saved = ovBody(wc.manualTexOverride) || ta.value;
      };
    }
    // v1.39.0 (Mohamed) a layout slide as blocks: the texts typed in place, the pictures resized together. Every edit is kept against the
    // code the slide was opened with, and written into it part by part, so what isn't edited stays exactly as it was
    function layoutEditor(parsed) {
      const L = window.D2M_LAYOUT, base = { ov: wc.manualTexOverride, tex: g.tex }, texParsed = L.parse(ovBody(g.tex) || '');
      const pair = texParsed.ok && texParsed.regions.length === parsed.regions.length && texParsed.pics.length === parsed.pics.length ? texParsed : parsed;
      const { regions, pics } = parsed, one = pics.length === 1, html0 = Object.fromEntries(regions.map(r => [r.id, L.html(r)]));
      const fresh = () => ({ text: {}, size: {}, pic: {}, even: null });  // even (v1.40.0): the one box Same height gave every picture; sizes then count from it
      // pic: picture id → the library ID put in its place; size: picture id → [the picture whose opened size counts as 100%, %]
      let cur = fresh(), saved = JSON.stringify(cur), past = [], future = [], typing = null, picked = pics[0], only = false;
      const widgetId = {};  // each picture's widget, found by its file
      for (const [i, p] of pics.entries()) { const x = p.file && widgets.find(z => z.type === 'image' && z.content && fileName(z.content.src) === pair.pics[i].file && !Object.values(widgetId).includes(z.id)); if (x) widgetId[p.id] = x.id; }
      const widgetOf = p => widgets.find(z => z.id === widgetId[p.id]), oldId = Object.fromEntries(pics.map(p => { const x = widgetOf(p), m = (x && x.content.metadata) || {}; return [p.id, m.sourceId || p.file || '']; }));
      const keep = () => { past.push(JSON.stringify(cur)); if (past.length > 100) past.shift(); future = []; typing = null; };
      const from = (p, st = cur) => st.even ? { ...p, width: { ...p.width, k: st.even.k }, height: st.even.height } : p;  // the picture at 100%
      const boxNow = (p, st = cur) => { const s = st.size[p.id], f = from(p, st); return s ? L.boxAt(from(pics.find(x => x.id === s[0]), st), s[1]) : { k: f.width.k, height: f.height }; };
      const pctNow = (p, st = cur) => { const s = st.size[p.id]; return !s ? 100 : s[0] === p.id ? s[1] : Math.round(100 * boxNow(p, st).height / from(p, st).height); };
      const pctOpened = (p, st) => st.even ? Math.round(100 * boxNow(p, st).height / p.height) : pctNow(p, st);  // for the edit log
      const htmlNow = (r, st = cur) => st.text[r.id] === undefined ? html0[r.id] : st.text[r.id];
      ed.querySelectorAll('.bar2 button').forEach(b => { if (!/^rv-(b|i|u|undo|redo|save|restore|deck)$/.test(b.id) && !b.classList.contains('swb')) b.disabled = true; });
      if (q('#rv-arr')) q('#rv-arr').hidden = true;
      const area = q('#rv-area'); area.hidden = true;
      if (!ROOT.getElementById('d2m-lay-css')) { const st = document.createElement('style'); st.id = 'd2m-lay-css'; st.textContent = LAYOUT_CSS; ROOT.appendChild(st); }
      const free = q('#rv-pic'); if (free) free.remove();  // the free slide's button: this view has its own
      const wrap = document.createElement('div'); wrap.className = 'laywrap';
      wrap.innerHTML = `<div class="laybar"><span class="sz">Picture size ${B('rv-size-minus', '−', 'Smaller')}<b id="rv-size">100%</b>${B('rv-size-plus', '+', 'Larger')}${pics.length > 1 ? B('rv-even', 'Same height', 'Make the pictures equally tall, as large as the widest one allows') : ''}
          <label title="Off: all the slide's pictures keep one size"><input type="checkbox" id="rv-only"> Only this picture</label></span>${B('rv-pic', 'Change picture', 'Put another library picture in its place')}
          <span class="grow"></span>${B('rv-codeview', 'Edit code', 'Edit this slide as LaTeX code')}</div><div id="rv-lay"></div>`;
      area.parentNode.insertBefore(wrap, area);
      const lay = q('#rv-lay'); if (/directions\s*=\s*rtl/.test(base.ov)) lay.dir = 'rtl';
      wrap.querySelector('.sz').hidden = !pics.length; q('#rv-only').closest('label').hidden = pics.length < 2;
      const mk = (cls, ...kids) => { const d = document.createElement('div'); d.className = cls; d.append(...kids); return d; };
      const draw = n => {
        if (n.type === 'region') {
          const r = regions.find(x => x.id === n.id), d = mk('lt tx' + (r.centred ? ' mid' : '')); d.dataset.region = r.id; d.dir = 'auto';
          if (r.locked) { d.classList.add('locked'); d.title = `Edit code to change this (${r.locked})`; }
          else { d.contentEditable = 'true'; d.setAttribute('contenteditable', 'true'); d.tabIndex = 0; }
          d.addEventListener('input', () => { if (typing !== r.id) { keep(); typing = r.id; } cur.text[r.id] = d.innerHTML; });
          d.addEventListener('blur', () => { typing = null; });
          d.addEventListener('paste', e => { e.preventDefault(); const t = e.clipboardData.getData('text/plain'); document.execCommand('insertText', false, r.kind === 'flow' ? t : t.replace(/\s*\n\s*/g, ' ')); });
          d.addEventListener('drop', e => e.preventDefault());
          return d;
        }
        if (n.type === 'pic') {
          const p = pics.find(x => x.id === n.id), d = mk('lp'); d.dataset.pic = p.id; d.tabIndex = 0;
          if (p.placeholder) d.append(mk('ph', 'Waiting for Graphic')); else { const im = document.createElement('img'); im.alt = ''; d.append(im); }
          d.onclick = d.onfocus = () => { if (picked !== p) q('#rv-choose').innerHTML = ''; picked = p; show(); };
          return d;
        }
        if (n.type === 'row') { const d = mk('lr'); for (const c of n.cols) { const x = mk('lc', ...c.children.map(draw)); x.style.width = c.frac * 100 + '%'; x.style.alignSelf = c.valign === 'c' ? 'center' : 'flex-start'; d.append(x); } return d; }
        if (n.type === 'table') {
          const t = document.createElement('table'), all = n.widths.reduce((a, c) => a + c, 0);
          n.rows.forEach((row, i) => { const tr = t.insertRow(); row.forEach((id, j) => { const td = tr.insertCell(); if (!i) td.style.width = n.widths[j] / all * 100 + '%'; td.append(draw({ type: 'region', id })); }); });
          return t;
        }
        return mk(n.type === 'box' ? 'lb ' + n.style : 'lg ' + n.type, ...n.children.map(draw));
      };
      lay.append(...parsed.tree.map(draw));
      const marked = p => { const x = widgetOf(p); return { ...x, content: { ...x.content, pick: cur.pic[p.id] || '' } }; };
      const showPic = (p, im) => { const key = `${cur.pic[p.id] || ''}|${desk.saves}`; if (!widgetId[p.id] || im.dataset.key === key) return; im.dataset.key = key; im.src = desk.url(marked(p)); };
      function show(texts) {
        if (!wrap.isConnected) return;  // Edit code is open
        if (texts) for (const r of regions) { const d = lay.querySelector(`[data-region="${r.id}"]`), h = htmlNow(r); if (d.innerHTML !== h) d.innerHTML = h; }
        for (const p of pics) {
          const d = lay.querySelector(`[data-pic="${p.id}"]`), b = boxNow(p), box = d.firstChild;
          d.classList.toggle('sel', p === picked); if (!p.placeholder) showPic(p, box); box.style.maxWidth = box.className === 'ph' ? '' : b.k * 100 + '%'; box.style.width = box.className === 'ph' ? b.k * 100 + '%' : '';
          box.style[box.className === 'ph' ? 'height' : 'maxHeight'] = `calc(${b.height} / 700 * 100cqw)`;  // the slide's text is about 700pt wide
        }
        if (picked) q('#rv-size').textContent = pctNow(picked) + '%';
        q('#rv-pic').hidden = !picked || !!picked.placeholder || !widgetId[picked.id];
      }
      show(true);
      const setSize = pct => { keep(); for (const p of only ? [picked] : pics) cur.size[p.id] = [picked.id, pct]; show(); };
      const step = d => {
        const now = pctNow(picked), max = L.maxPct(from(picked), one), to = Math.max(30, Math.min(max, now + d));
        if (to === now) return msg(d > 0 ? (one ? 'The picture is as large as this slide allows.' : 'The picture fills its block: it can\'t be larger here.') : 'That is the smallest size.');
        setSize(to); msg(only && !one ? 'Only this picture changes size: it will no longer match the others.' : 'Save & compile to apply it.');
        if (to === max) msg(one ? 'The largest size this slide allows.' : 'The largest size: the picture fills its block.');
      };
      q('#rv-size-minus').onclick = () => step(-5); q('#rv-size-plus').onclick = () => step(5);
      q('#rv-only').onchange = () => { only = q('#rv-only').checked; if (!only && pics.some(p => { const a = boxNow(p), b = boxNow(picked); return a.k !== b.k || a.height !== b.height; })) { setSize(pctNow(picked)); msg('All the pictures have one size again. Save & compile to apply it.'); } };
      if (q('#rv-even')) q('#rv-even').onclick = () => {  // by the shapes of the pictures now shown, also a changed one
        const im = p => lay.querySelector(`[data-pic="${p.id}"] img`);
        if (pics.some(p => p.placeholder)) return msg('A picture is still waiting for Graphic: make them the same height when it is in.');
        if (pics.some(p => !(im(p) && im(p).complete && im(p).naturalHeight > 0))) return msg('The pictures are still loading. Press it again in a moment.');
        const shape = p => im(p).naturalWidth / im(p).naturalHeight, box = L.evenBox(parsed, shape) || { k: pics[0].width.k, height: pics[0].height };
        if (pics.every(p => { const b = boxNow(p); return b.k === box.k && b.height === box.height; })) return msg('The pictures are already as equal as they can be.');
        keep(); cur.even = box; cur.size = {}; show(); msg('The pictures are the same height. Save & compile to apply it.');
      };
      q('#rv-pic').onclick = () => { const p = picked; pictureChooser(q('#rv-choose'), x => { keep(); desk.found[x.id] = x; cur.pic[p.id] = x.id; show(); msg('Save & compile puts this picture on the slide, in the same box.'); }); };
      const back = (from, to, word) => { if (!from.length) return msg(`Nothing to ${word}.`); to.push(JSON.stringify(cur)); cur = JSON.parse(from.pop()); typing = null; show(true); };
      const undo = () => back(past, future, 'undo'), redo = () => back(future, past, 'redo');
      q('#rv-undo').onclick = undo; q('#rv-redo').onclick = redo;
      wrap.addEventListener('keydown', e => {
        e.stopPropagation();  // the free-slide keys (delete, arrows, duplicate) are not for this view
        const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), d = e.target.closest('[data-region]'), r = d && regions.find(x => x.id === d.dataset.region);
        if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); return k === 'y' || e.shiftKey ? redo() : undo(); }
        if (!r) return;
        if (mod && k === 'b') { e.preventDefault(); return bold(); }
        if (e.key === 'Escape') return d.blur();
        if (e.key === 'Enter' && r.kind !== 'flow') { e.preventDefault(); document.execCommand('insertLineBreak'); }
      });
      const editsOf = st => ({
        text: new Map(regions.filter(r => st.text[r.id] !== undefined && st.text[r.id] !== html0[r.id]).map(r => [r.id, st.text[r.id]])),
        box: new Map(pics.map(p => [p.id, boxNow(p, st)]).filter(([id, b]) => { const p = pics.find(x => x.id === id); return b.k !== p.width.k || b.height !== p.height; })),
      });
      const changesSince = was => {
        const fake = st => regions.map(r => ({ id: r.id, type: 'text', position: { x: 0, y: 0, width: 0, height: 0 }, content: { html: htmlNow(r, st) } }));
        const sized = pics.map((p, i) => [i, pctOpened(p, was) + '%', pctOpened(p, cur) + '%', JSON.stringify(boxNow(p, was)) !== JSON.stringify(boxNow(p))]).filter(x => x[3]);
        const together = sized.length > 1 && sized.length === pics.length && new Set(sized.map(x => x[1] + x[2])).size === 1;
        const swaps = pics.map((p, i) => ['picture', `picture ${i + 1}`, was.pic[p.id] || oldId[p.id], cur.pic[p.id] || oldId[p.id]]).filter(x => x[2] !== x[3]);
        return [...editChanges(fake(was), fake(cur)), ...swaps, ...(together ? [['resized', 'pictures', sized[0][1], sized[0][2]]] : sized.map(x => ['resized', `picture ${x[0] + 1}`, x[1], x[2]]))];
      };
      q('#rv-save').onclick = async () => {
        q('#rv-save').disabled = true; q('#rv-err').textContent = ''; msg(compiling()); let stop = false;
        const was = JSON.parse(saved), byId = new Map(pics.filter(p => widgetId[p.id]).map(p => [widgetId[p.id], p]));
        const write = c => {  // the edited texts and sizes, and each picture's file as its widget now has it
          const edits = editsOf(cur), name = i => { const x = c.widgets.find(z => z.id === widgetId[pics[i].id]); return x && fileName(x.content.src); };
          const code = (d, whole) => withBody(whole, L.write(d, { ...edits, file: new Map(d.pics.map((p, i) => [p.id, name(i), p.file]).filter(x => x[1] && x[2] && x[1] !== x[2])) }));
          c.manualTexOverride = code(parsed, base.ov); const tex = code(pair, base.tex);
          if (!c.manualTexOverride || !tex) { const e = new Error('unexpected code'); e.say = 'The slide\'s code has an unexpected shape; edit this one in the Session tool.'; throw e; }
          return { tex };
        };
        try {
          const r = await desk.save({ ...wc, widgets: widgets.map(w => byId.has(w.id) ? marked(byId.get(w.id)) : w) }, write, async (c, ...a) => { await saveCanvas(c, ...a); wc.manualTexOverride = c.manualTexOverride; widgets.splice(0, widgets.length, ...JSON.parse(JSON.stringify(c.widgets))); }, 'saved from the editing window');
          q('#rv-restore').disabled = false;
          for (const w of widgets) if (desk.can(w)) w.content = { ...desk.opened(w.id) };  // “Edit code” saves these, and opens this code
          wc.manualTexOverride = desk.override() || wc.manualTexOverride;
          if (!r.ok) { stop = !!r.stop; for (const [id, p] of byId) { const k = desk.livePick(id); if (k) cur.pic[p.id] = k; else delete cur.pic[p.id]; } show(); return msg(r.msg, true); }
          const note = await recordEdits(changesSince(was)).catch(() => ''); saved = JSON.stringify(cur); show();
          if (r.again) return msg(r.again, true);
          msg('Saved and compiled.' + note + ' Look at the compiled slide: check that nothing is cut off.' + r.note + savedNote());
        } catch (e) { q('#rv-err').textContent = `Not saved: ${e.message}${e.payload && e.payload.compileError ? `\n${e.payload.compileError}` : ''}`; msg(e.say || 'The slide did not compile, so nothing was saved. Fix it and save again, or press Undo.', true); }
        finally { q('#rv-save').disabled = stop; }
      };
      const putBack = q('#rv-restore').onclick;
      q('#rv-restore').onclick = async () => {
        await putBack(); if (!q('#rv-restore').disabled) return;  // not put back
        wc.manualTexOverride = (backup.widgetCanvas || {}).manualTexOverride || wc.manualTexOverride;
        cur = fresh(); saved = JSON.stringify(cur); past = []; future = []; show(true);
      };
      q('#rv-codeview').onclick = () => {
        if (JSON.stringify(cur) !== saved && !confirm('Your unsaved changes on this slide will be lost. Open its code?')) return;
        q('#rv-undo').onclick = q('#rv-redo').onclick = null; wrap.remove(); codeEditor();
      };
      if (pc) REVIEW.unsaved = () => ed.contains(wrap) && JSON.stringify(cur) !== saved;
      msg('Click a text to edit it. Click a picture, then change its size: all the pictures change together.');
    }
  }
  if (window.D2M_LAYOUT) window.D2M_LAYOUT.use({ inlineTex, TEX_PALETTE });  // v1.39.0 layout-parts.js reads and writes layout slides' code
  $('d2m-review').onclick = () => openReview().catch(e => log(esc(e.message), 'err'));

  /* ---------- Build on this PC ---------- */
  // The package made here instead of by the Session tool's server: the slides' LaTeX is ours already, the helper on this PC compiles it
  // (local-build.js), the XML comes from the quality team's builder (MMTValidate.buildXml), and package-build.js puts it together.
  // Nothing is written to the Session tool. Kept while the page is open: downloaded pictures, and the slides and drawn questions of the last session.
  const LOCAL = { pics: new Map(), made: new Map(), drawn: new Map(), sid: '' };
  function helperProblem(h) {
    if (!h.ok) return h.error || 'The helper is not running on this PC.';
    const none = [h.tex === null && 'TeX', h.classFiles === null && 'the Nagwa class files'].filter(Boolean);
    return none.length ? `The helper did not find ${none.join(' or ')} on this PC.` : '';
  }
  async function localHelper() {
    const h = await window.D2MLocal.status(), why = helperProblem(h);
    if (why) throw new Error(why);
    log(`Helper: ready ✓${h.classFiles ? ` (class files of ${esc(h.classFiles.date)})` : ''}`, 'ok');
    return h;
  }
  const localRefuse = why => log(`This session can't be built on this PC yet: it has ${why.map(esc).join('; ')}. Nothing was changed. ${BATCH_FRAME ? 'Build it in the Session tool.' : 'Press <b>Build</b> to build it in the Session tool.'}`, 'err');
  // What needs an ID, or null when the deck has something only the Session tool can build (said in the log)
  function localWants(slides, pl, meta) {
    const at = list => `slide${list.length > 1 ? 's' : ''} ${list.join(', ')}`;
    const exams = slides.filter(s => s.shapes.flat().some(p => /^\s*exam_(title|id)\s*:/im.test(p.text))).map(s => s.n), copied = pl.items.filter(i => i.reuse).map(i => i.n);
    // in the usual Build these are added in the Session tool afterwards; here the slide would go out without them
    const built = new Set(pl.items.filter(i => i.kind === 's').map(i => i.n)), lost = new Map(); for (const s of slides) if (built.has(s.n)) for (const k of new Set(s.lost)) lost.set(k, [...(lost.get(k) || []), s.n]);
    const why = [meta.language !== 'en' && `the language “${meta.language || '?'}” (only English sessions for now)`, exams.length && `a practice exam (${at(exams)})`, copied.length && `slides copied from another session (${at(copied)})`, ...[...lost].map(([k, l]) => `${k} (${at(l)}), which would be missing from the slide: ungroup it or make it a picture in the deck`)].filter(Boolean);
    if (why.length) { localRefuse(why); return null; }
    return window.D2MPackage.wanted(pl, slides);
  }

  /* the XML */
  const HOLD = /"(000001\d{6})"/g;  // stand-ins for the slides' and worksheets' IDs, until the real ones are asked for
  const localHolds = want => window.D2MPackage.match(window.D2MPackage.fill(null, want, Array.from({ length: want.slides.length + want.worksheets.length }, (_, i) => `000001${String(i + 1).padStart(6, '0')}`)), want).ids;
  // → { xml, errors }. going: question → the section it is being moved to
  async function localXml(r, names, going = new Map()) {
    mmtReset();
    const list = async a => { const j = await a.json(); for (const q of (Array.isArray(j) ? j : [j])) if (going.has(String(q.question_id))) q.section_id = going.get(String(q.question_id)); return mmtJson(200, j); };
    const fetchFn = async (url, init) => {
      const a = await mmtFetch(url, init); if (!a.ok || !going.size) return a;
      if (/\/v1\/questions\//.test(url)) return list(a);
      const m = /\/sections\/(\d{12})$/.exec(url); if (!m) return a;
      const d = await a.json(); if (d.question_ids && d.question_ids.length) d.question_ids = [...new Set([...d.question_ids, ...[...going].filter(([, sec]) => sec === m[1]).map(([id]) => id)])];
      return mmtJson(200, d);
    };
    const sk = await loadSkips();
    const x = await window.MMTValidate.buildXml(await deckForMmt(r.slides.pptx, { layouts: true, names }), { sessionId: r.sid, name: r.slides.title || '', fetchFn, permissionRows: sk.rows || null, ids: localHolds(r.want), log: (...a) => console.debug('[MMT]', ...a) });
    if (RUN.stop) throw stoppedHere();
    return x;
  }
  // before anything is sent: questions QMS doesn't have yet are answered from the deck, moves and updates as they will be
  async function localTrial(r) {
    const line = log('Making the package\'s XML with the quality team\'s builder (a trial, no IDs used)…'), later = [];
    for (const q of r.qs.filter(q => q.tmp)) if (!q.id || !await qmsSectionOf(q.id, parentQuestion).catch(() => '')) later.push(q);
    const names = new Map(r.qs.filter(q => q.tmp && q.id && !later.includes(q)).map(q => [q.tmp, q.id]));
    deckStandIns = new Map(later.map((q, k) => [q.id || String(k + 1).padStart(12, '0'), q]));
    deckUpdates = new Map(r.qs.filter(q => q.update && q.text && q.id).map(q => [q.id, q]));
    let x; try { x = await localXml(r, names, r.moving); } finally { deckStandIns = new Map(); deckUpdates = new Map(); line.remove(); }
    if (x.xml) { log('The package\'s XML can be made ✓', 'ok'); return x.xml; }
    log(`The quality team's builder refuses this deck, so no package can be made from it:<br>${x.errors.map(e => `• ${esc(e)}`).join('<br>')}<br>Nothing was changed.${BATCH_FRAME ? '' : ' Fix the deck, then press <b>Build on this PC</b> again.'}`, 'err');
    x.errors.forEach(e => wr(slideOf(e), e));
    return null;
  }
  // after the questions' steps: from what QMS has now
  const localFinal = r => attempt('Make the package\'s XML', async () => {
    keptQuestions = new Map(); await keepQuestions(r.qs);
    const x = await localXml(r, new Map(r.qs.filter(q => q.tmp && q.id).map(q => [q.tmp, q.id])));
    if (!x.xml) throw new Error(x.errors.join(' · '));
    return x.xml;
  }, 'Usually a question that is not published in QMS yet: publish it, wait a minute, then Retry.');
  function xmlWithIds(xml, holds, ids) {
    const to = new Map([...Object.entries(holds.slides).map(([n, h]) => [h, ids.slides[n]]), ...Object.entries(holds.worksheets).map(([sec, h]) => [h, ids.worksheets[sec]])]);
    return xml.replace(HOLD, (m, h) => { if (!to.get(h)) throw new Error('A slide or worksheet has no ID.'); return `"${to.get(h)}"`; });
  }

  // in a deck frame of the Batch page: what that page needs to know of this build ({ sid, need, from, note, zip, tutors, checked })
  const tellBatch = o => { if (BATCH_FRAME) Object.assign(window.__d2mLocal ||= {}, o); };
  const noteBatch = text => { if (BATCH_FRAME) ((window.__d2mLocal ||= {}).notes ||= []).push(text); };  // shown on the deck's row
  /* the IDs: this browser's for the same Google slides, else those of a package made earlier, else new ones */
  const packageUrl = sid => `${SAT}/session/download-mt?sessionId=${sid}&t=${Date.now()}`;
  async function packageAt(sid, ms, read) {  // Stop and the limit end it, as api() does
    const call = { ac: new AbortController(), critical: false }, t = setTimeout(() => call.ac.abort(), ms); inflight.add(call);
    try { return await read(await fetch(packageUrl(sid), { credentials: 'include', signal: call.ac.signal })); } finally { clearTimeout(t); inflight.delete(call); call.ac.abort(); }
  }
  async function packageThere(sid) {  // has the Session tool a package of this session? Only the answer's first line is read
    return packageAt(sid, 45000, a => a.status).catch(() => 0);
  }
  const pickZip = () => new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.zip';
    i.onchange = () => res(i.files[0] || null); i.addEventListener('cancel', () => res(null)); i.click();
  });
  const packageIds = (sid, want, ms) => packageAt(sid, ms, async a => {  // the IDs in the Session tool's package
    if (!a.ok) throw new Error(`the Session tool answered HTTP ${a.status}`);
    return window.D2MPackage.fromZip(new Uint8Array(await a.arrayBuffer()), want, sid);
  });
  async function localIds({ sid, deckId, want }) {
    const P = window.D2MPackage, all = want.slides.length + want.worksheets.length, stored = () => JSON.stringify(P.kept(sid, deckId));
    let kept = P.kept(sid, deckId), seen = stored(), clash = null;
    const save = k => { try { P.keep(sid, deckId, k); } catch (e) { log(`This browser could not keep the IDs (${esc(e.message)}): the next build of this deck will get other ones.`, 'warn'); noteBatch('This browser could not keep the IDs: the next build of this deck gets other ones, unless you take them from the saved zip in the single-deck panel.'); } seen = stored(); return k; };
    // another tab may have built this deck while this one waited: its IDs count, or its package's IDs would be forgotten
    const otherTab = () => { if (stored() === seen) return false; kept = P.kept(sid, deckId) || kept; seen = stored(); return true; };
    const there = await packageThere(sid); if (RUN.stop) throw stoppedHere();
    const inPanel = why => new Error(`${why} Build this deck in the single-deck panel, where you can choose the IDs. No IDs were used.`);
    tellBatch({ from: kept ? 'browser' : 'new' });
    // this browser's IDs, and a package in the Session tool that can't be read: said on the deck's row; but no new ID, the package may have it
    const unchecked = () => {
      if (!BATCH_FRAME) return;
      if (P.match(kept, want).missing) throw inPanel('Some slides have no ID in this browser, and the package in the Session tool could not be read to see whether they have one there.');
      noteBatch('Its IDs could not be compared with the package in the Session tool: check there whether that package has the same ones before you send this one.');
    };
    // a batch doesn't ask which IDs are right: it goes on only when that is clear
    if (BATCH_FRAME && !kept && there === 200) {
      log('The Session tool already has a package of this session: its IDs are used…');
      let z; try { z = await packageIds(sid, want, 300000); } catch (e) { if (RUN.stop) throw stoppedHere(); throw inPanel(`The Session tool already has a package of this session, and its IDs could not be read (${e.message}).`); }
      if (RUN.stop) throw stoppedHere();
      if (P.match(z.kept, want).missing === all) throw inPanel('The Session tool already has a package of this session, but none of this deck\'s slides were found in it.');
      if (!otherTab()) kept = save(z.kept);
      log(`IDs taken from the package in the Session tool.${z.unsure.length ? ` Slide(s) ${z.unsure.join(', ')}: not found in that package (new, or the words changed a lot), so they get new IDs.` : ''}`, z.unsure.length ? 'warn' : 'ok');
      tellBatch({ from: 'tool', unsure: z.unsure });
    } else if (BATCH_FRAME && !kept && there !== 404) throw inPanel('It could not be checked whether the Session tool already has a package of this session, and this browser has no IDs for this deck.');
    else if (kept && there === 200) {
      let unread = '';
      const line = log('Comparing this browser\'s IDs with the package in the Session tool…');
      try { const z = await packageIds(sid, want, 60000), differs = k => Object.entries(z.kept[k]).some(([key, id]) => kept[k][key] && kept[k][key] !== id); if (differs('slides') || differs('worksheets')) clash = z;
        // a slide without an ID here may have one in that package
        else { const more = P.merge(kept, z.kept, want); if (more.n) { kept = save(more.kept); log(`${more.n} ID(s) this browser didn't have taken from the package in the Session tool.`, 'ok'); } } }
      catch (e) { unread = e.message; log(`The Session tool has a package of this session, and its IDs could not be compared with this browser's (${esc(e.message)}). This browser's IDs are used.`, 'warn'); }
      line.remove(); if (RUN.stop) throw stoppedHere();
      if (unread) unchecked();
      if (clash && BATCH_FRAME) throw inPanel('The Session tool has a package of this session with other IDs than the ones this browser keeps for this deck.');
      if (clash) log('The Session tool has a package of this session with <b>other IDs</b> than the ones this browser keeps for this deck. Use the IDs of the package that is in use: with the other ones, the slides are new slides for whoever has it.', 'warn');
    } else if (there === 200) log('The Session tool already has a package of this session, and this browser has no IDs for this deck. If that package is in use, use its IDs: with new ones, the slides are new slides for whoever has the old package.', 'warn');
    else if (there !== 404) log(`It could not be checked whether the Session tool already has a package of this session. ${kept ? 'This browser\'s IDs are used.' : 'If there is one in use, choose its zip below, so its IDs are kept.'}`, 'warn');
    if (kept && there !== 200 && there !== 404) unchecked();
    for (;;) {
      const { ids, missing } = P.match(kept, want); tellBatch({ need: missing });
      if (!missing && !clash) return ids;
      let from = null;
      const go = () => { const b = $('d2m-actions').querySelector('.primary'); if (b) b.click(); };
      const others = kept && !clash ? [] : [there === 200 && btn('Use the IDs of the package in the Session tool', () => { from = 'tool'; go(); }), btn('Use the IDs of an earlier zip…', async () => { const f = await pickZip(); if (f) { from = f; go(); } })].filter(Boolean);
      if (!await checkpoint(`the deck is ready for the package: ${want.slides.length} slide(s) and ${want.worksheets.length} worksheet(s)${all > missing ? `, ${all - missing} with the ID ${clash ? 'this browser keeps' : 'they already have'}` : ''}.`,
        `${missing ? `take <b>${missing} new ID(s)</b> from the 12-digit service, then ` : ''}make the package on this PC${clash ? ' with this browser\'s IDs' : ''}.${kept ? '' : ' If this session was already built on another computer, choose its zip instead, or all its slides get new IDs.'}`, 'make the package', 'No IDs were used.', others)) return null;
      const old = clash; clash = null;
      if (from) {
        try {
          const z = from === 'tool' ? old || await packageIds(sid, want, 300000) : await P.fromZip(new Uint8Array(await from.arrayBuffer()), want, sid); kept = save(z.kept);
          log(`IDs taken from ${from === 'tool' ? 'the package in the Session tool' : esc(from.name)}.${z.unsure.length ? ` Slide(s) ${z.unsure.join(', ')}: not found in that package (new, or the words changed a lot), so they get new IDs.` : ''}`, z.unsure.length ? 'warn' : 'ok');
        } catch (e) { clash = old; log(`The IDs of that package can't be used: ${esc(e.message)}`, 'err'); }
        continue;
      }
      if (otherTab() || !missing) continue;
      let took = 0;
      await attempt('Get the new IDs', async () => {
        const fresh = [];
        while (fresh.length < missing) { const a = await critical(() => bridgeCall('new-ids', { count: Math.min(80, missing - fresh.length) })); if (!a.ok) throw new Error(a.error || 'no answer'); fresh.push(...a.ids); }
        otherTab(); took = P.match(kept, want).missing;
        kept = save(P.fill(kept, want, fresh.slice(0, took)));
      });
      if (took) log(`${took} new ID(s) taken and kept in this browser for this deck: building it again uses the same ones.`, 'ok');
    }
  }

  /* the slides */
  const picKind = b => b.resolved ? b.resolved.kind : b.source.kind;
  function localPicture(id, kind) {
    const key = `${kind}:${id}`;
    if (!LOCAL.pics.has(key)) {
      const get = async () => {
        const why = [];
        for (const k of kind === 'auto' ? ['pictogram', 'image'] : [kind]) {
          try {
            let bytes, ext = 'png';
            if (k === 'pictogram') bytes = new Uint8Array(await (await pictogramPng(id)).arrayBuffer());
            else { const p = await window.D2MLocal.photo(id); if (!p.ok) throw new Error(p.error); ({ bytes, ext } = p); }
            const url = URL.createObjectURL(new Blob([bytes])); try { return { bytes, ext, shape: await picShape(url) }; } finally { URL.revokeObjectURL(url); }
          } catch (e) { why.push(`${k}: ${e.message}`); }
        }
        throw new Error(`picture ${id} could not be read (${why.join('; ')})`);
      };
      const p = get(); LOCAL.pics.set(key, p); p.catch(() => LOCAL.pics.delete(key));
    }
    return LOCAL.pics.get(key);
  }
  const bySlide = failed => [...groupBy(failed.sort((a, b) => a.n - b.n), f => f.why)].map(([why, l]) => `Slide${l.length > 1 ? 's' : ''} ${[...new Set(l.map(f => f.n))].join(', ')}: ${why.replace(/\.$/, '')}.`);
  // every picture once, before any question is sent or any ID is asked for (they are kept for the slides)
  async function localPictures(sl) {
    const jobs = sl.flatMap(s => (s.blocks || []).filter(b => b.type === 'image' && b.source).map(b => ({ n: s.n, b }))), queue = [...jobs], failed = []; if (!jobs.length) return true;
    const line = log(`Getting ${jobs.length} picture(s) from the library…`);
    await Promise.all(Array.from({ length: 6 }, async () => { for (let j; !RUN.stop && (j = queue.shift());) try { await localPicture(j.b.source.id, picKind(j.b)); } catch (e) { failed.push({ n: j.n, why: e.message }); } }));
    line.remove(); if (RUN.stop) throw stoppedHere();
    if (!failed.length) return true;
    const list = bySlide(failed); log(`These pictures can't be read, so no package can be made:<br>${list.map(t => `• ${esc(t)}`).join('<br>')}<br>Nothing was changed. Correct the ID in the deck, or if it is right, press <b>Build on this PC</b> again in a minute.`, 'err');
    failed.forEach(f => wr(f.n, f.why, 'Check the picture\'s ID.'));
    return false;
  }
  // prepareImages without the Session tool: the same imgs for the slide writers, and the files, numbered as they stand on the slide
  async function localImages(item, slideId, build) {
    const imgs = new Map(), files = [];
    for (const b of slideOrder(item, build)) {
      if (!b.source || b.source.kind === 'link') throw new Error('a picture has no library ID');
      const p = await localPicture(b.source.id, picKind(b)), name = `${slideId}_fig${files.length + 1}.${p.ext}`;
      files.push({ name, bytes: p.bytes, pic: b.source.id, kind: picKind(b) }); imgs.set(b, { kind: 'asset', src: name, filename: name, metadata: {}, shape: p.shape });
    }
    return { imgs, files };
  }
  async function localCompile(n, slideId, tex, files) {
    const key = JSON.stringify([slideId, tex, LOCAL.cls, ...await Promise.all(files.map(async f => [f.name, await blobHash(new Blob([f.bytes]))]))]);
    if (LOCAL.made.has(key)) return LOCAL.made.get(key);
    if (RUN.stop) throw stoppedHere();
    const done = await compileChecked(slideId, tex, files, () => { RUN.last = Date.now(); if (RUN.stop) throw stoppedHere(); });
    LOCAL.made.set(key, done); return done;
  }
  // one slide made by the helper, and refused when something runs off its page
  async function compileChecked(slideId, tex, files, after = () => {}) {
    const c = await window.D2MLocal.compileSlide({ id: slideId, tex, files, png: true }); after();
    if (!c.ok) throw Object.assign(new Error(c.error || 'no answer from the helper'), { latex: !!c.log });  // with LaTeX's log: the slide's own fault
    const off = window.D2MLocal.offPage(c.boxes);
    if (off.letters || off.sides.length) throw new Error(`${off.letters ? `text runs off the slide: “${off.text}”` : `something runs off the slide (${off.sides.join(', ')})`}. Shorten the slide or split it in two`);
    return { tex, files, pdf: c.pdf, png: c.png || null, warnings: c.warnings || [] };
  }
  // one explanation slide, with the fallbacks of the usual Build: its template, the tool's own layouts, like the deck, one column
  async function localSlide(s, slideId, build) {
    const { imgs, files } = await localImages(s, slideId, b => build(s, b));
    for (;;) {
      const p = build(s, imgs);
      if (s.layoutTag && !p.template && s.layoutWhy && !s.layoutLogged) { s.layoutLogged = true; log(`Slide ${s.n}: layout ${esc(s.layoutTag)} not used (${esc(s.layoutWhy)}); built the usual way.`, 'warn'); }
      try { return { ...await localCompile(s.n, slideId, p.tex, files), canvas: p.widgetCanvas, title: p.slideTitle, type: p.slideType }; }
      catch (e) {
        const next = p.template ? ['noTemplate', `the ${esc(s.layoutTag)} template`, 'building it the usual way instead'] : p.structured ? ['noStruct', `the ${p.structured === 'cells' ? 'table' : 'column'} layout`, 'drawing it like the deck instead']
          : p.widgetCanvas.exportMode === 'absolute' ? ['flowOnly', 'the card layout', 'building it as one column instead'] : null;
        if (!e.latex || !next || s[next[0]]) throw e;
        s[next[0]] = true; log(`Slide ${s.n}: ${next[1]} did not compile (${esc(e.message)}); ${next[2]}.`, 'warn');
      }
    }
  }
  // jobs: [{ n, slideId, make: () → { tex, files, pdf } }], a few at a time. All are tried; what failed is thrown together at the end
  async function localSlides(jobs, atOnce) {
    const done = new Map(), failed = [], queue = [...jobs]; let stopped = null;
    ui.progress(0, jobs.length, 'Making slides');
    const work = async () => {
      for (let j; !stopped && (j = queue.shift());) {
        try { done.set(j.slideId, await j.make()); } catch (e) { if (e instanceof Stopped) stopped = e; else failed.push({ n: j.n, why: e.message }); }
        ui.progress(done.size, jobs.length, 'Making slides');
      }
    };
    await Promise.all(Array.from({ length: atOnce }, work));
    if (stopped) throw stopped;
    if (failed.length) throw new Error(bySlide(failed).join(' '));
    return done;
  }

  async function buildHere(r) {
    const { sid, slides, pl, sl, want } = r, P = window.D2MPackage;
    const ids = await localIds(r); if (!ids) return;
    const xml = xmlWithIds(r.xml, localHolds(want), ids), doc = new DOMParser().parseFromString(xml, 'application/xml'), root = doc.documentElement;
    // the slides say what the XML says: number, title and the sections' titles
    const textOf = (el, tag) => { const t = [...el.children].find(c => c.tagName === tag); return t ? t.textContent : el.getAttribute(tag) || ''; };
    const sections = [...root.children].filter(c => c.tagName === 'section'), titles = Object.fromEntries(sections.map(x => [x.getAttribute('section_id'), textOf(x, 'section_title')]));
    const info = { number: root.getAttribute('metasession_number'), title: textOf(root, 'metasession_title'), subject: root.getAttribute('subject'), sections: Object.values(titles) };
    const meta = { ...r.meta, subject: info.subject, grade: String(root.getAttribute('grade') || '').padStart(2, '0'), term: root.getAttribute('term'), title: `Session ${info.number}: ${info.title}` };
    if (!info.number || !info.title || sections.some(x => !titles[x.getAttribute('section_id')])) throw new Error('The session\'s number, its title or a section\'s title is missing in the package\'s XML.');
    if (LOCAL.sid !== sid) { LOCAL.sid = sid; LOCAL.made.clear(); LOCAL.drawn.clear(); }
    LOCAL.cls = (r.helper.classFiles || {}).sha256 || '';
    ui.stage('slides'); RUN.what = 'make the slides';
    const build = (s, imgs) => buildSlide(s, s.sec ? titles[s.sec.sectionId] : '', meta, imgs), bases = new Map(await Promise.all(sl.map(async s => [s.n, await deckHash(s)])));
    bringEdits(r, ids, bases);
    const jobs = [...pl.fixed.map(f => ({ n: f.n, make: () => localCompile(f.n, ids.slides[f.n], P.fixedTex(f.kind, slideDoc(meta, '', ''), info, texEsc), []) })), ...sl.map(s => ({ n: s.n, make: () => withEdit(r, s, ids.slides[s.n], bases.get(s.n), build) }))]
      .map(j => ({ ...j, slideId: ids.slides[j.n] })).sort((a, b) => a.n - b.n);
    log(`Making ${jobs.length} slide(s) on this PC…`, 'h');
    const t0 = Date.now(), made = await attempt('Make the slides', () => localSlides(jobs, Math.max(1, r.helper.slots || 4)), 'The slides that worked are kept: Retry makes only the ones listed. If a slide itself is wrong, stop, fix the deck and build again (the IDs stay the same).');
    ui.progress(0, 0); log(`Slides: ${made.size} of ${jobs.length} made ✓ (${Math.round((Date.now() - t0) / 1000)} s)`, 'ok');
    for (const j of jobs) for (const w of made.get(j.slideId).warnings) log(`Slide ${j.n}: ${esc(w)}`, 'warn');  // also for a slide kept from the last build
    LOCAL.run = { r, sid, xml, ids, meta, made, root, bases, edited: new Set(sl.filter(s => made.get(ids.slides[s.n]).edit).map(s => ids.slides[s.n])), dirty: false, pages: null, changed: new Set(), others: new Set(), at: keptAt };
    window.__d2mPc = pcSlides(LOCAL.run);
    await finishHere(LOCAL.run);
  }
  // from the slides to the files: at the end of a build, and again after slides were edited
  async function finishHere(run) {
    const { r, sid, ids, made } = run, P = window.D2MPackage; run.dirty = false;
    // a question edited here that is not published yet: no files, or they would have its old words
    const asked = Object.keys(pcFixes(sid)).filter(q => r.qs.some(x => String(x.id) === q)), was = pcFixes(sid);
    if (asked.length) {
      const left = await pcSettle(sid, asked); asked.filter(q => pcFixes(sid)[q].state === 'done' && was[q].state !== 'done').forEach(q => run.changed.add(q));
      if (RUN.stop) throw stoppedHere();
      if (left.length) {
        tellBatch({ waits: left }); log(`<b>The files are not made yet.</b> ${left.map(l => `Question ${l.qid}: ${esc(l.why)}`).join(' ')} Press <b>Edit slides</b> to send and publish the edit, or to drop it.`, 'warn'); RUN.outcome = 'stopped';
        $('d2m-actions').innerHTML = ''; $('d2m-actions').append(btn('Preview all slides', () => previewLocal(run)), btn('Edit slides', () => editLocal())); return;
      }
    }
    // the XML names every question's type: made again, with the same IDs, from what QMS has now
    // (an edit finished in another tab counts too)
    for (const q of asked) if (pcFixes(sid)[q] && pcFixes(sid)[q].at > run.at) run.others.add(q);
    run.mark = markOf(run);
    if (run.changed.size) tellBatch({ published: [...run.changed] });
    if (run.changed.size || run.others.size) { r.xml = await localFinal(r); run.xml = xmlWithIds(r.xml, localHolds(r.want), ids); run.root = new DOMParser().parseFromString(run.xml, 'application/xml').documentElement; run.changed.clear(); run.others.clear(); }
    const { xml, root } = run;
    const pack = await P.assemble({ sid, xml, slides: made });
    if (!pack.zip) throw new Error(`The package doesn't fit together: ${pack.problems.join(' ')}`);
    ui.stage('validate'); RUN.what = 'check the package';
    const v = await validatePackage(pack.zip, sid); if (RUN.stop) throw stoppedHere();
    const count = [...root.getElementsByTagName('worksheet')].reduce((a, w) => a + w.getElementsByTagName('question').length, 0);
    log(`Package: ${root.getElementsByTagName('slide').length} slides, ${count} worksheet questions.`, 'h');
    const url = (data, type) => URL.createObjectURL(new Blob([data], { type })), show = data => window.open(url(data, 'application/pdf'), '_blank'), valid = v && v.status === 'valid';
    const save = (data, type, name) => { if (!window.__d2mPc.fresh()) return window.__d2mPc.renew(); const l = document.createElement('a'), u = url(data, type); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
    // the package can be saved from here on, whatever happens with the tutors' PDF
    const zipButtons = () => [btn('Preview all slides', () => previewLocal(run)), btn('Edit slides', () => editLocal()), ...(valid ? [btn(v.notChecked ? 'Save anyway' : 'Save MT package', () => save(pack.zip, 'application/zip', `${sid}_mt.zip`))] : [])];
    const offer = (more = []) => { const all = [...zipButtons(), ...more], a = $('d2m-actions'); a.innerHTML = ''; if (valid && !v.notChecked) all[2].classList.add('primary'); a.append(...all); };
    offer(); window.__d2m = { pl: r.pl, meta: run.meta, validation: v };
    if (valid) tellBatch({ zip: { name: `${sid}_mt.zip`, bytes: pack.zip }, checked: v.notChecked ? 'VALID, API checks not run' : 'VALID' });
    if (!valid) { log('The package has errors (above), so it can\'t be saved. Fix them, then build again: the slides keep their IDs.', 'err'); RUN.outcome = 'error'; return; }
    if (v.notChecked) log('The package was <b>not fully checked</b> (see above): the checks that need QMS could not run. Build again later, or save it anyway and check it with “Validate MT zip…” before you send it.', 'warn');
    else log(`The package is ready and passed the check. Look through the slides, then save it. Nothing was changed in the Session tool, which doesn't have this package.`, 'ok');
    let tutors = null;
    try { tutors = await tutorsPdf(r, xml, ids, made, zipButtons, offer); }
    catch (e) {
      if (!(e instanceof Stopped)) console.error(e);
      log(`<b>The tutors' PDF was not made</b>: ${esc(e.message)}<br>The package is not affected: you can save it.${BATCH_FRAME ? '' : ' Press <b>Build on this PC</b> again for the PDF; the slides and questions already made are kept.'}`, 'warn');
      RUN.outcome = e instanceof Stopped ? 'stopped' : 'error'; offer(); return;
    }
    tellBatch({ tutors: { name: `${sid}_slides_and_questions.pdf`, bytes: tutors } });
    if (run.edited.size) log(`${run.edited.size} slide(s) were edited here, not in the deck: <b>correct the deck too</b> (Edit slides shows the list). Whoever builds this session from the deck on another computer gets it without these edits.`, 'warn');
    const qs = window.__d2mPc.questions.changes().map(x => x.id); if (qs.length) log(`Question(s) ${qs.join(', ')} were changed in QMS from here: correct the deck too if it has their text (Edit slides shows the list).`, 'warn');
    offer([btn('Preview tutors\' PDF', () => show(tutors)), btn('Save tutors\' PDF', () => save(tutors, 'application/pdf', `${sid}_slides_and_questions.pdf`))]);
    log('The teacher notes are in the tutors\' PDF, not in the package.');
  }

  /* ---------- slides of a build on this PC: edited in Check & edit slides (v1.45.0) ----------
     The window is the same. What the Session tool does for its own slides (load, compile, save, the picture files) is done here for
     the slides this page built: pcSlides is the place they are kept, pcDesk the pictures of the slide that is open. */
  // a slide as the deck has it: its texts, their format and place, its layout and pictures. Not its number, its notes or what a build adds to it
  // (a picture: which one, its place and size; not what a look-up said about it)
  const deckHash = s => blobHash(new Blob([JSON.stringify([s.shapes, s.blocks, s.frames, s.tables, s.layoutTag], (k, v) => ['resolved', 'n', 'notes'].includes(k) ? undefined
    : k === 'source' ? v && v.id : k === 'pic' ? v && [v.x, v.y, v.w, v.h, !!v.off] : v)]));
  // one list for each deck of a session, as for its slide IDs. key: { sid, deckId }
  const EDITS = k => `d2m-pc-edits:${k.sid}:${k.deckId}`, editsOf = k => { try { return JSON.parse(localStorage.getItem(EDITS(k)) || '{}') || {}; } catch (e) { return {}; } };
  // edit: { n, base, body, canvas, pics: [{ name, id, kind }], changes }, or null. False: this browser is full, and the slide has no kept edit any more
  function keepEdit(key, slideId, edit) {
    const all = editsOf(key), put = () => { if (Object.keys(all).length) localStorage.setItem(EDITS(key), JSON.stringify(all)); else localStorage.removeItem(EDITS(key)); };
    if (edit) all[slideId] = edit; else delete all[slideId];
    try { put(); return true; } catch (e) { delete all[slideId]; try { put(); } catch (e2) { localStorage.removeItem(EDITS(key)); } return false; }
  }
  // the slides got other IDs since (from a package): an edit goes with its slide when only one slide is like the one that was edited
  function bringEdits(r, ids, bases) {
    const all = editsOf(r), now = new Set(r.sl.map(s => ids.slides[s.n]));
    for (const [old, e] of Object.entries(all)) {
      if (now.has(old)) continue;
      const like = r.sl.filter(s => bases.get(s.n) === e.base), id = like.length === 1 && ids.slides[like[0].n]; keepEdit(r, old, null);
      if (id && !all[id]) { keepEdit(r, id, JSON.parse(JSON.stringify(e).split(old).join(id))); log(`Slide ${like[0].n} has another ID now: the edit made here on it is used.`, 'warn'); continue; }
      const why = `An edit made here on slide ${e.n} is not used: that slide was changed or taken out of the deck, or got another ID. The edit is gone.`; noteBatch(why); log(why, 'warn');
    }
  }
  const slideBody = t => (/\\slidestandalone\{(?:[^{}]|\{[^{}]*\})*\}\{\n\n([\s\S]*)\n\n {4}\}\n\\end\{document\}/.exec(t || '') || [])[1];
  // the deck's slide, or the one edited here when the deck's slide is still the one that was edited
  async function withEdit(key, s, slideId, base, build) {
    const deck = await localSlide(s, slideId, build), e = editsOf(key)[slideId]; if (!e) return deck;
    if (e.base !== base) {
      keepEdit(key, slideId, null); noteBatch(`Slide ${s.n} was changed in the deck after it was edited here: the deck's slide is used, the edit is gone.`);
      log(`Slide ${s.n} was changed in the deck after it was edited here: the deck's slide is used, and the edit is gone.`, 'warn'); return deck;
    }
    try {
      const files = await Promise.all(e.pics.map(async p => ({ name: p.name, bytes: (await localPicture(p.id, p.kind)).bytes, pic: p.id, kind: p.kind }))), tex = withBody(deck.tex, e.body);
      if (!tex) throw new Error('its code has an unexpected shape');
      const canvas = { ...e.canvas, ...(e.canvas.manualTexOverride ? { manualTexOverride: tex } : {}) };
      return { ...deck, ...await localCompile(s.n, slideId, tex, files), canvas, edit: true, deck };
    } catch (x) {
      if (x instanceof Stopped) throw x;
      const why = `Slide ${s.n}: the edit made here can't be used (${x.message}). The deck's slide is in the package. The edit is kept for the next build; if you edit this slide again, that takes its place.`;
      noteBatch(why); log(esc(why), 'warn'); return { ...deck, deck, unused: x.message };
    }
  }
  const OLD_HELPER = 'The pages can\'t be shown: the helper on this computer is an older one. Install the new one; the files are not affected.';
  const pngUrl = m => m.png ? m.pngUrl ||= URL.createObjectURL(new Blob([m.png], { type: 'image/png' })) : '';
  // a batch row follows its deck: what it does when slides are changed and when the files are made again (kept on the page: it outlives a build)
  const tellRow = (what, of) => { const on = window.__d2mPcOn; if (on && on[what]) on[what](of); };
  const markOf = run => JSON.stringify(Object.entries(pcFixes(run.sid)).filter(([q]) => run.r.qs.some(x => String(x.id) === q)).map(([q, f]) => [q, f.state, f.at]).sort());
  function pcSlides(run) {
    const { sid, made, ids, r } = run, items = r.sl.map(s => ({ n: s.n, id: ids.slides[s.n] })), opened = new Map(), changesOf = id => made.get(id).unused ? [] : (editsOf(r)[id] || {}).changes || [];
    const order = [...run.root.getElementsByTagName('slide')].map(x => x.getAttribute('slide_id')), urls = new Map();
    items.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    // the files made so far don't have the last edit: they can't be saved any more
    const stale = what => { run.dirty = true; const L = window.__d2mLocal; if (L) Object.assign(L, { zip: null, tutors: null, checked: null, waits: null }); $('d2m-actions').innerHTML = ''; tellRow('changed', what); };
    const qsIn = () => [...run.root.querySelectorAll('slide, question')].map(x => ({ x, qid: (x.getAttribute('question_id') || '').slice(0, 12) }));
    const refOf = ({ x, qid }) => ({ questionId: qid, partNumber: +(x.getAttribute('part_number') || 1), questionType: x.getAttribute('question_type') || '', role: x.getAttribute('slide_role') || 'practice', sourceSectionId: x.closest('section')?.getAttribute('section_id') || '' });
    const pc = {
      sid, meta: run.meta, said: '',
      questions: pcStore(run, () => stale('question')),
      // slides and questions where they are in the session; the parts of one question are one entry
      order: () => qsIn().reduce((out, e) => {
        if (!e.qid) { const id = e.x.getAttribute('slide_id'); if (items.some(i => i.id === id)) out.push({ kind: 's', id }); return out; }
        const f = refOf(e), last = out.at(-1); if (last && last.kind === 'q' && last.id === e.qid && last.role === f.role) { if (!last.types.includes(f.questionType)) last.types.push(f.questionType); } else out.push({ kind: 'q', id: e.qid, role: f.role, types: [f.questionType] });
        return out;
      }, []),
      refs: () => ({ questionRefs: Object.fromEntries(qsIn().filter(e => e.qid).map((e, i) => [i, refOf(e)])) }),
      // questions published since these files were made (from this window, or from another deck's)
      published: () => [...run.changed], readAt: () => run.at,
      outdated(qids) { const l = qids.filter(q => pc.questions.mine.has(q)); if (!l.length) return false; l.forEach(q => run.others.add(q)); stale('question'); log(`Question(s) ${l.join(', ')} were changed in QMS from another deck: if this deck has their text, correct it too.`, 'warn'); return true; },
      // the edits these files were made with are still the ones this browser has (another tab may have made one)
      fresh: () => run.mark === undefined || run.mark === markOf(run),
      renew() { if (RUN.active) return; stale('question'); log('A question of this session was edited in another tab since these files were made, so they are made again.', 'warn'); remake(run); },
      saving: () => !!run.saving || pcSaving(),
      slides: () => items.map(x => ({ ...x, title: made.get(x.id).title, png: pngUrl(made.get(x.id)), edited: run.edited.has(x.id), unused: made.get(x.id).unused })),
      load(id) { const m = made.get(id); opened.set(id, { changes: changesOf(id), names: new Map(m.files.map(f => [f.name, f.pic])) }); return { widgetCanvas: JSON.parse(JSON.stringify(m.canvas)), tex: m.tex, slideRef: { slideTitle: m.title, slideType: m.type } }; },
      page: id => pngUrl(made.get(id)), files: id => made.get(id).files,
      url(file) { if (!urls.has(file.bytes)) urls.set(file.bytes, URL.createObjectURL(new Blob([file.bytes]))); return urls.get(file.bytes); },
      picture: (id, kind) => localPicture(id, kind),
      // compiled first: a slide that doesn't compile, or runs off its page, leaves the last good one as it is
      async save(id, { canvas, tex, files }) {
        const mine = () => { if (LOCAL.run !== run) throw new Error('this deck was checked or built again since: close this window, then press Edit slides'); if (RUN.active) throw new Error('the files are being made: wait until they are ready'); }; mine();
        const was = made.get(id), names = new Set(picNames(tex)), used = files.filter(f => names.has(f.name));
        const lost = [...names].filter(n => !/^nagwa/i.test(n) && !used.some(f => f.name === n)); if (lost.length) throw new Error(`the picture ${lost.join(', ')} is not in this package`);
        let done; run.saving = true; try { done = await compileChecked(id, tex, used); } finally { run.saving = false; } mine();
        const deck = was.deck || was, n = items.find(x => x.id === id).n, changes = changesOf(id);
        // the deck's slide again: its LaTeX and its pictures (another picture of the same kind has the same file name)
        const back = tex === deck.tex && used.length === deck.files.length && used.every(f => deck.files.some(d => d.name === f.name && d.pic === f.pic));
        made.set(id, { ...was, ...done, pngUrl: '', canvas: JSON.parse(JSON.stringify(canvas)), edit: !back, deck, unused: undefined });
        if (back) run.edited.delete(id); else run.edited.add(id);
        const kept = keepEdit(r, id, back ? null : { n, base: run.bases.get(n), body: slideBody(tex), canvas, pics: used.map(f => ({ name: f.name, id: f.pic, kind: f.kind })), changes });
        stale('slide'); const L = window.__d2mLocal; if (L) { if (L.notes && !(L.notes = L.notes.filter(x => !x.startsWith(`Slide ${n}: the edit made here`))).length) delete L.notes; }
        return (done.warnings.length ? ` ${done.warnings.join(' ')}.` : '') + (kept ? '' : ' This browser is full: the edit is in these files, but the next build of this deck won\'t have it.');
      },
      // a picture is named by its library ID; Undo save takes back what was listed since the slide was opened
      changes(id, list) {
        const e = editsOf(r)[id], o = opened.get(id) || { changes: [], names: new Map() }; if (!e) return ''; const text = x => o.names.has(x) ? o.names.get(x) : String(x).slice(0, 600), words = x => { let t = String(x), was; do { was = t; t = t.replace(/\\(?:textcolor(?:\[\w+\])?\{[^{}]*\}|textbf|textit|emph|underline|uline)\{([^{}]*)\}/g, '$1'); } while (t !== was); return text(t.replace(/\\([%$&#_{}])/g, '$1')); };
        const kept = keepEdit(r, id, { ...e, changes: list[0][0] === 'put back' ? o.changes : [...(e.changes || []), ...list.map(c => c.map(c[0] === 'text' ? words : text))].slice(-60) }); if (kept) return '';
        keepEdit(r, id, e); return ' This browser is full: the list for the deck doesn\'t have this change.';  // the edit itself is what counts
      },
      deckSlide: id => { const m = made.get(id), d = m.deck; return d && { widgetCanvas: d.canvas, tex: d.tex, files: d.files }; },
      list: () => { const all = editsOf(r); return items.filter(x => run.edited.has(x.id) || made.get(x.id).unused).map(x => ({ n: x.n, title: made.get(x.id).title, unused: made.get(x.id).unused, changes: (all[x.id] || {}).changes || [] })); },
      dirty: () => run.dirty && LOCAL.run === run, remake: () => remake(run), preview: () => previewLocal(run),
    };
    return pc;
  }
  /* ---------- questions of a build on this PC (v1.46.0) ----------
     No draft in the Session tool is needed: the question's published package is sent back with other content, as the deck's updates are.
     One record per question and session in this browser: saved (not sent) → sending (no answer yet) → sent → live (published, but QMS
     still gives other tools the old words, or the Session tool's page doesn't have the question's new pictures or sounds) → done. */
  function pcFixes(sid, save) {
    const k = `d2m-pc-fixes:${sid}`;
    if (save) { if (Object.keys(save).length) localStorage.setItem(k, JSON.stringify(save)); else localStorage.removeItem(k); return save; }  // a full storage is an error here too
    try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; }
  }
  function setPcFix(sid, qid, rec) { const f = pcFixes(sid); if (rec) f[qid] = { ...rec, at: Math.max(Date.now(), ((f[qid] || {}).at || 0) + 1) }; else delete f[qid]; pcFixes(sid, f); return rec; }
  // the published question: its package's files, its JSON and its content
  async function questionPackage(qid) {
    const z = await window.JSZip.loadAsync(await (await jetFetch(`/questions/package/${qid}`, { cache: 'no-store' })).arrayBuffer()), names = Object.keys(z.files).filter(n => !z.files[n].dir), jn = names.find(n => n.split('/').pop() === `${qid}.json`);
    if (!jn) throw new Error(`the package of question ${qid} has no ${qid}.json.`);
    const data = JSON.parse(await z.file(jn).async('string')), first = Array.isArray(data) ? data[0] : data; if (String(first.question_id) !== String(qid)) throw new Error(`the package of question ${qid} holds question ${first.question_id}.`);
    return { z, names, jn, data, first };
  }
  // what the tutors' PDF reads and draws: QMS's answer, and the Session tool's preview of every part. '' when both have the published words
  async function behind(qid, content) {
    const a = await api(`/fetch-parent-question/${qid}`, undefined, QAT), now = (isObj(a && a.data) ? a.data : a || {}).content;
    if (!now || !window.D2M_QUESTION.same(now, content)) return 'QMS still gives the old words to other tools.';
    for (let i = 1; i <= now.parts.length; i++) {
      const got = await window.D2MLocal.shownQuestion(now.parts.length > 1 ? `${qid}.${String(i).padStart(2, '0')}` : qid, now, i);
      if (!got) return 'the Session tool\'s preview of it could not be read.'; if (!window.D2MTutors.sameQuestion(now, i, got)) return 'the Session tool\'s preview doesn\'t have its new pictures or sound yet.';
    }
    return '';
  }
  // Update jobs of this question that were sent from here and are not known to be published: [{ jobId, content }]. One of them can still be
  // published in QMS, also after a later edit
  const jobsOf = f => !f ? [] : [...new Map([...(f.olds || []), ...(['sent', 'sending'].includes(f.state) ? [{ jobId: f.jobId || '', content: f.content }] : []), ...jobsOf(f.prev)].map(o => [o.jobId + JSON.stringify(o.content), o])).values()];
  const withJobs = (rec, olds) => ({ ...rec, olds, oldJobs: [...new Set(olds.map(o => o.jobId).filter(Boolean))] });
  // the edit is given up, or typed back: the question is what QMS has now, and the jobs that are still out are remembered
  const calm = (f, now) => withJobs({ state: 'done', before: f.before, content: now, base: now }, jobsOf(f).filter(o => !window.D2M_QUESTION.same(o.content, now)));
  // is QMS's text one this browser knows: the one the edit was made on, or an edit sent from here?
  const ours = (f, now) => [f.base, f.content, f.prev && f.prev.content, ...jobsOf(f).map(o => o.content)].some(c => c && window.D2M_QUESTION.same(now, c));
  // QMS's state of these questions, asked once. → [{ qid, why }] for the ones that are not done
  async function pcSettle(sid, qids) {
    const left = [];
    await Promise.all(qids.map(async qid => {
      const f = pcFixes(sid)[qid], no = why => left.push({ qid, why }); if (!f || (f.state === 'done' && !(f.olds || []).length)) return;
      if (f.state === 'saved') return no('it was edited here, not sent to QMS yet.');
      const put = rec => { const n = pcFixes(sid)[qid]; if (n && n.at === f.at) { if (n.state !== rec.state) setPcFix(sid, qid, rec); return true; } no('it was edited again meanwhile.'); return false; };
      try {
        const now = (await questionPackage(qid)).first.content;
        if (f.state === 'done') {
          const old = f.olds.find(o => window.D2M_QUESTION.same(o.content, now)); if (!old) return;
          if (put(withJobs({ state: 'saved', content: f.content, before: f.before, base: now }, f.olds.filter(o => o !== old)))) no(`an older update job${old.jobId ? ` (${old.jobId})` : ''} was published after the last edit, so QMS has the older words again. Send the edit again, or drop it to keep what QMS has.`); return;
        }
        if (!await fixLive(qid, f.content, f.before)) return no(f.state === 'sending' ? 'QMS doesn\'t have the edit. Look in QMS → Update Published Questions.' : 'its edit was sent to QMS, but is not published yet.');
        const why = await behind(qid, now); if (put({ ...f, state: why ? 'live' : 'done' }) && why) no(`it is published, but ${why} Wait a minute, then check again.`);
      } catch (e) { no(`it could not be checked in QMS (${e.message}).`); }
    }));
    return left;
  }
  // the same question edited in another session of this browser: sent, not published yet (now: QMS's text; when it is that edit, somebody published it)
  function sentElsewhere(sid, qid, now) {
    for (let i = 0; i < localStorage.length; i++) { const m = /^d2m-pc-fixes:(\d{12})$/.exec(localStorage.key(i)); if (!m || m[1] === String(sid)) continue; const f = pcFixes(m[1])[qid]; if (f && ['sent', 'sending'].includes(f.state) && !window.D2M_QUESTION.same(f.content, now)) return { sid: m[1], jobId: f.jobId }; }
    return null;
  }
  const PC_LABEL = { saved: 'Edited, not sent', sending: 'No answer from QMS', sent: 'Not published yet', live: 'Published, still being updated', done: 'Edited here' };
  // stale(): the files made so far are not this session's any more. run.changed: the questions published from here since the files were made;
  // run.others: the ones changed elsewhere (another deck, another tab)
  function pcStore(run, stale) {
    const { sid } = run, Q = window.D2M_QUESTION, all = () => pcFixes(sid), set = (qid, rec) => setPcFix(sid, qid, rec), urls = new Map(), mine = new Set(run.r.qs.map(q => String(q.id)));
    const ready = () => { if (LOCAL.run !== run) throw new Error('this deck was checked or built again since: close this window, then press Edit slides.'); if (RUN.active) throw new Error('the files are being made: wait until they are ready.'); RUN.stop = false; };
    const LOOK = 'it was sent, but no answer came back, so it may or may not be in QMS. Look in QMS → Update Published Questions first, then press “I published it” or “It is not there” above.';
    const finish = async (ids, seconds) => {
      const was = all(); let left;
      for (let k = 0; ; k++) { left = await pcSettle(sid, ids); if (k * 5 >= seconds || !left.some(l => ['sending', 'sent', 'live'].includes((all()[l.qid] || {}).state))) break; await sleep(5000); }
      const done = ids.filter(q => (all()[q] || {}).state === 'done' && (was[q] || {}).state !== 'done'); if (done.length) { done.forEach(q => run.changed.add(q)); stale(); }
      return { done, left };
    };
    const store = {
      sid, deckList: true, mine,
      // “As QMS has it now”: the Session tool's page can still have the words of before
      page: async (qid, now) => now.parts.length === 1 ? window.D2MLocal.questionPage(qid, now) : '',
      elsewhereSent: (qid, now) => sentElsewhere(sid, qid, now), all: () => Object.fromEntries(Object.entries(all()).filter(([q]) => mine.has(q))), busy: () => RUN.active, label: f => f ? PC_LABEL[f.state] || '' : '', canPublish, others: async () => [],
      elsewhere: 'Correct it in QMS or in the Session tool, publish it, then build this deck again.',
      say: t => String(t).replace(/Export waits for (it|them)\./, (m, x) => `The package and the tutors' PDF can't be saved until ${x === 'it' ? 'it is' : 'they are'} published.`).replace('published, not in the session yet', 'published, but not everywhere yet').replace(/^Bring into the session$/, 'Check again')
        .replace(/Export no longer waits for this fix/, 'The files no longer wait for this edit').replace(/Export no longer waits for it\./, 'The files no longer wait for it.').replace(/ in QMS, but this session may not have it\./, ' in QMS, so the files will have it.')
        .replace(/^Checking QMS, then bringing the fix into the session\./, 'Checking QMS and the Session tool\'s preview.').replace(/ published and in the session\.$/, ' published. The files are made again when you close this window.').replace(/…$/, '… Keep this window open.'),
      src: (qid, n) => urls.get(`${qid}/${String(n).split('/').pop()}`) || '',
      async load(qid) {
        if (!RUN.active) RUN.stop = false; const p = await questionPackage(qid), now = p.first.content, f = all()[qid];
        for (const n of p.names) if (n !== p.jn && !urls.has(`${qid}/${n.split('/').pop()}`)) urls.set(`${qid}/${n.split('/').pop()}`, URL.createObjectURL(new Blob([await p.z.file(n).async('uint8array')])));
        return { content: f && f.state !== 'done' ? f.content : now, originalContent: now, baseSha: JSON.stringify(now), hasPending: !!f && f.state === 'saved', stale: !!f && !['done', 'live'].includes(f.state) && !ours(f, now), assets: p.names.map(n => n.split('/').pop()) };
      },
      async save(qid, content, sha) {
        ready(); const now = (await questionPackage(qid)).first.content; ready();
        if (!Q.same(now, JSON.parse(sha))) throw Object.assign(new Error('it changed in QMS.'), { payload: { code: 'QUESTION_CHANGED_IN_QMS' } });
        const old = all()[qid]; if (old && old.state === 'sending') throw new Error(LOOK);
        const going = !!old && old.state !== 'saved', prev = going ? { ...old, prev: undefined } : old && old.prev;
        // the published words again: nothing to send
        const rec = Q.same(content, now) ? (old ? calm(old, now) : null) : withJobs({ state: 'saved', content, before: (old && old.before) || now, base: now, prev }, jobsOf(old));
        if (rec || old) { set(qid, rec); stale(); } return rec;
      },
      discard: qid => store.drop(qid),
      // the question stays as QMS has it
      async drop(qid) {
        ready(); const f = all()[qid]; if (!f) return;
        if (f.state === 'saved' && !f.prev && !(f.olds || []).length) set(qid, null);
        else if (f.state === 'saved' && f.prev) set(qid, f.prev);
        else { const now = (await questionPackage(qid)).first.content; ready(); set(qid, calm(f, now)); (window.D2M_QUESTION.same(now, f.base) ? run.others : run.changed).add(qid); }  // it may be published already: the XML follows QMS, and so do the batch's other decks
        stale();
      },
      lost: qid => { const f = all()[qid]; if (f && f.state === 'sending') set(qid, { ...f, state: 'saved' }); },
      // One job for each question: a job is published whole. → { sent, failed }. An edit whose answer didn't come back stays "sending":
      // only the person, who can look in QMS, sends it again
      async send(ids) {
        ready(); const out = { sent: [], failed: [] }, recs = all(); let email = '';
        try {
          for (const qid of ids.filter(q => recs[q] && recs[q].state === 'saved')) {
            const f = recs[qid], p = await questionPackage(qid), x = sentElsewhere(sid, qid, p.first.content), no = error => out.failed.push({ qid, error });
            if (x) { no(`session ${x.sid} has an edit of it too, sent to QMS and not published yet${x.jobId ? ` (update job ${x.jobId})` : ''}. Publish or drop that one first.`); continue; }
            if (!ours({ ...f, content: null }, p.first.content)) { no('it changed in QMS after your edit. Open the question, check its text and save it again.'); continue; }
            const zip = new window.JSZip(), section = String(p.first.section_id); p.first.content = f.content; zip.folder(qid); zip.file(`${qid}/${qid}.json`, JSON.stringify(p.data, null, 2));
            for (const n of p.names) if (n !== p.jn) zip.file(`${qid}/${n.split('/').pop()}`, await p.z.file(n).async('uint8array'));
            email ||= await jetEmail(); const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }); ready();
            if ((all()[qid] || {}).at !== f.at) { no('it was edited in another tab meanwhile. Look at it, then send it again.'); continue; }
            set(qid, { ...f, state: 'sending', jobId: undefined, section });
            try { const jobId = await critical(() => qsaSend(blob, [qid], email, 'update')); set(qid, { ...all()[qid], state: 'sent', jobId }); out.sent.push(qid); }
            catch (e) {
              // the tool said no: nothing is in QMS. A server error (502, 504…) says nothing: the job may be there
              if (e.notPosted && !(e.status >= 500)) { set(qid, { ...all()[qid], state: 'saved' }); no(e.message.replace(/the move tool/g, 'the update tool').replace(/the move/g, 'the update')); continue; }
              throw new Error(`Question ${qid}: ${LOOK}`);
            }
          }
        } finally { if (LOCAL.run === run) stale(); }
        return out;
      },
      // just before a job is published: is QMS still as it was when the edit was sent? Else the job would put an old text over a newer one
      async beforePublish(ids) {
        ready();
        for (const qid of ids) {
          const f = all()[qid], p = await questionPackage(qid), now = p.first.content, moved = String(p.first.section_id) !== String(f.section); if (ours(f, now) && !moved) continue;
          set(qid, withJobs({ state: 'saved', content: f.content, before: f.before, base: moved && ours(f, now) ? now : f.base }, jobsOf(f))); stale();
          throw new Error(`Question ${qid} ${ours(f, now) ? 'was moved to another section' : 'changed in QMS'} after your edit was sent, so it was not published. ${ours(f, now) ? 'Send the edit again.' : 'Open the question, check its text and save it again.'}`);
        }
      },
      finish: () => { ready(); return finish(Object.keys(all()).filter(q => mine.has(q)), 180); },
      changes: () => Object.entries(all()).filter(([q, f]) => mine.has(q) && f.state !== 'saved' && f.before).map(([id, f]) => ({ id, changes: Q.changes(f.before, f.content) })).filter(x => x.changes.length),
    };
    return store;
  }
  // The pictures of the slide that is open: the same answers as pictureDesk's. A picture keeps its number; its file ending follows the new picture
  function pcDesk(pc, slideId, g) {
    const copy = v => JSON.parse(JSON.stringify(v)), live = new Map(), found = {}, first = pc.files(slideId), start = new Map();
    const real = w => w.type === 'image' && w.content && w.content.src, pickOf = w => (w.content && w.content.pick) || '', of = (files, w) => files.find(f => f.name === fileName(w.content.src));
    let server = { canvas: copy(g.widgetCanvas || {}), tex: g.tex }, files = first;
    for (const w of server.canvas.widgets || []) if (real(w)) { live.set(w.id, { pick: '', content: w.content }); start.set(w.id, { file: of(first, w), content: w.content }); }
    const strip = w => { if (w.content && 'pick' in w.content) delete w.content.pick; return w; };
    const held = async run => { const el = REVIEW.el; el.inert = true; try { return await run(); } finally { el.inert = false; } };
    const show = f => f ? pc.url(f) : '';
    const desk = {
      found, saves: 0, can: w => !!(w && live.has(w.id)), livePick: id => (live.get(id) || { pick: '' }).pick, opened: id => (live.get(id) || { content: {} }).content, override: () => server.canvas.manualTexOverride,
      src: id => show(of(files, live.get(id))),
      url(w) { const l = live.get(w.id), c = pickOf(w); if (!l) return show(of(files, w)); return c === l.pick ? show(of(files, l)) : c ? found[c].previewUrl : show(start.get(w.id).file); },
      save: (canvas0, write, save, label) => held(async () => {
        const canvas = copy(canvas0); let next = [...files]; const picks = new Map();
        canvas.widgets = await Promise.all(canvas.widgets.map(async w => {
          if (!real(w) || !live.has(w.id)) return strip(w);
          const l = live.get(w.id), pick = pickOf(w); let x = strip(l.content === w.content ? w : { ...withPicture(w, l.content), content: { ...withPicture(w, l.content).content, alt: l.content.alt } });
          if (pick === l.pick) return x;
          let file;
          try { file = pick ? { ...await pc.picture(pick, found[pick].kind), pic: pick, kind: found[pick].kind } : start.get(w.id).file; } catch (e) { e.say = 'The picture could not be read, so nothing was saved. Choose another one, or press Undo.'; throw e; }
          const old = fileName(l.content.src), shared = canvas0.widgets.some(o => o.id !== w.id && real(o) && fileName((live.get(o.id) || o).content.src) === old);
          const num = shared ? 1 + Math.max(0, ...next.map(f => +(/_fig(\d+)\./.exec(f.name) || [])[1] || 0)) : +(/_fig(\d+)\./.exec(old) || [])[1] || 1, name = `${slideId}_fig${num}.${pick ? file.ext : file.name.split('.').pop()}`;
          next = [...(shared ? next : next.filter(f => f.name !== old)), { name, bytes: file.bytes, pic: file.pic, kind: file.kind }]; picks.set(w.id, pick);
          return withPicture(x, { src: name, metadata: pick ? {} : start.get(w.id).content.metadata });
        }));
        const { tex, assets = [] } = write(canvas); if (assets.length) { const e = new Error('a picture pasted into the text'); e.say = 'This slide has a picture pasted into its text, which can\'t be made on this PC. Take it out, or add it as a picture in the deck.'; throw e; }
        await save(canvas, tex, label, [], next);
        server = { canvas, tex }; files = next; desk.saves++;
        for (const w of canvas.widgets) if (real(w) && live.has(w.id)) live.set(w.id, { pick: picks.has(w.id) ? picks.get(w.id) : live.get(w.id).pick, content: w.content });
        return { ok: true, note: picks.size ? ' Change the picture in the deck too.' : '' };
      }),
      restore: (backup, save) => held(async () => {
        await save(backup.widgetCanvas, backup.tex, 'put back as it was', [], backup.files || first); server = { canvas: copy(backup.widgetCanvas || {}), tex: backup.tex }; files = backup.files || first; desk.saves++;
        for (const [id, x] of start) live.set(id, { pick: '', content: x.content }); return { ok: true };
      }),
    };
    return desk;
  }
  // the package, its check and the tutors' PDF again, from the slides as they are now. No one is asked: a step that asks QMS
  // or draws gets one more try, then the reason is shown
  async function remake(run) {
    if (!run || LOCAL.run !== run || RUN.active) return;
    run.at = Date.now();
    Object.assign(RUN, { active: true, stop: false, critical: 0, what: 'make the files again', lastCall: '', last: Date.now(), outcome: '', dry: false, quiet: true });
    tellRow('started'); ui.busy(true); ui.stage('slides'); ui.status('running', 'Building'); log(`Making the files again${run.edited.size ? ` with ${run.edited.size} edited slide(s)` : ''}…`, 'h');
    try { await finishHere(run); }
    catch (e) { log(esc(e.message), e instanceof Stopped ? 'warn' : 'err'); RUN.outcome = e instanceof Stopped ? 'stopped' : 'error'; if (!(e instanceof Stopped)) console.error(e); run.dirty = true; $('d2m-actions').append(btn('Make the files again', () => remake(run)), btn('Edit slides', () => editLocal())); }
    finally {
      Object.assign(RUN, { active: false, quiet: false }); keptQuestions = null; ui.busy(false); ui.progress(0, 0);
      const o = RUN.outcome || 'done'; if (o === 'done') ui.stage('done'); ui.status(o, { done: 'Done', stopped: 'Stopped', error: 'Error' }[o] || o); tellRow('ended');
    }
  }
  const editLocal = (slide, question) => {
    const pc = window.__d2mPc; if (!pc) return;
    if (RUN.active) return log('Wait until the tutors\' PDF is made, or press Stop, then edit the slides.', 'warn');
    if (REVIEW.el && REVIEW.pc === pc) { if (slide || question) REVIEW.el.querySelector(`.item[data-id="${slide || question}"]`)?.click(); return; }
    openReview(pc.sid, () => { if (pc.dirty()) pc.remake(); }, { pc, slide, question }).catch(e => log(esc(e.message), 'err'));
  };
  // the whole session as it is in the files: slides from their pages, questions as drawn for the tutors' PDF
  function previewLocal(run) {
    const w = window.open('', '_blank'); if (!w) { log('The browser blocked the preview window. Allow pop-ups for this site, then press the button again.', 'warn'); return; }
    const { made, r } = run, qs = new Map((run.pages || []).filter(p => p.kind === 'question').map(p => [p.key, p])), num = new Map(r.sl.map(s => [run.ids.slides[s.n], s.n])), pages = [];
    const pic = b => URL.createObjectURL(new Blob([b], { type: 'image/png' }));
    for (const p of run.pages || [...run.root.getElementsByTagName('slide')].map(x => ({ kind: 'slide', id: x.getAttribute('slide_id') }))) {
      if (p.kind === 'question') { const d = LOCAL.drawn.get(p.key); pages.push({ img: d ? pic(d.png) : '', cap: `${(p.role || 'question').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())} · ${p.label}`, editq: p.id }); }
      else if (made.has(p.id)) pages.push({ img: pngUrl(made.get(p.id)), cap: num.has(p.id) ? `Deck slide ${num.get(p.id)}${run.edited.has(p.id) ? ' · edited here' : ''}` : 'Fixed slide', edit: num.has(p.id) ? p.id : '' });
    }
    const doc = w.document; doc.open();
    doc.write(`<!doctype html><meta charset="utf-8"><title>Preview · ${esc(run.meta.title)}</title><style>*{box-sizing:border-box}body{margin:0;background:#525659;font:14px/1.5 system-ui,sans-serif}.bar{position:sticky;top:0;padding:14px 18px;background:#323639;color:#f1f1f1;font-weight:600}.page{width:min(1100px,92vw);margin:22px auto}.page img{display:block;width:100%;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.45)}.none{background:#fff;padding:40px;text-align:center}.cap{color:#c9ccd0;font-size:12px;text-align:center;margin-top:6px}.cap button{margin-left:10px;border:0;border-radius:6px;padding:3px 12px;background:#4f46e5;color:#fff;font:600 12px system-ui;cursor:pointer}</style>
      <div class="bar">${esc(run.meta.title)} · ${pages.length} pages${qs.size ? '' : ' (the questions are shown once the tutors\' PDF is made)'}</div>${pages.map((p, i) => `<div class="page">${p.img ? `<img loading="lazy" alt="" src="${p.img}">` : `<div class="none">${p.edit || p.cap === 'Fixed slide' ? OLD_HELPER : 'Not drawn yet'}</div>`}<div class="cap">${i + 1} · ${esc(p.cap)}${p.edit ? `<button data-edit="${p.edit}">Edit</button>` : p.editq ? `<button data-editq="${p.editq}">Edit</button>` : ''}</div></div>`).join('')}`);
    doc.close();
    doc.addEventListener('click', e => { const b = e.target.closest('[data-edit], [data-editq]'); if (!b) return; const { edit, editq } = b.dataset; if (BATCH_FRAME) window.parent.postMessage({ __d2m: edit ? 'edit-slide' : 'edit-question', sid: run.sid, slide: edit, qid: editq }, location.origin); else editLocal(edit, editq); try { (BATCH_FRAME ? window.parent : window).focus(); } catch (e2) { /* the person switches tabs */ } });
  }
  /* the tutors' PDF: the package's own XML and slides, every question drawn by the helper, the notes and labels in one LaTeX job (tutors-pdf.js) */
  async function tutorsPdf(r, xml, ids, made, zipButtons, offer) {
    const T = window.D2MTutors, { slides, pl, sl } = r, qs = pl.items.filter(i => i.kind === 'q'), t0 = Date.now(), again = fn => async () => { offer(); return fn(); };  // offer: the wait for Retry took the buttons away
    RUN.what = 'make the tutors\' PDF'; if (RUN.stop) throw stoppedHere();
    const entries = [...pl.fixed.map(f => ({ id: ids.slides[f.n], notes: '', n: f.n })), ...sl.map(s => ({ id: ids.slides[s.n], notes: s.notes, n: s.n })), ...qs.flatMap(q => qEntries(q).map((e, i) => ({ id: e.questionId, role: e.role, notes: e.notes, n: (q.partList && q.slides[i]) || q.n })))];
    const printed = new Set([...sl.map(s => s.n), ...qs.flatMap(q => [q.n, ...(q.slides || [])])]), quiet = slides.filter(s => s.notes && !printed.has(s.n)).map(s => s.n);
    if (quiet.length) log(`Slide${quiet.length > 1 ? 's' : ''} ${quiet.join(', ')}: the teacher note is not printed: only teaching slides, the recap and questions have a page for one.`, 'warn');
    const contents = new Map(), stay = zipButtons, hint = 'The package above can be saved in the meantime.';
    const list = await attempt('Read the questions for the tutors\' PDF', again(async () => {
      for (const id of new Set(qs.map(q => String(q.id)))) { const j = await parentQuestion(id), q = isObj(j && j.data) ? j.data : j; contents.set(id, q && q.content); }
      return T.pages(xml, entries, contents);
    }), hint, stay);
    LOCAL.run.pages = list; const tex = T.notesTex(list); let notesPdf = null;
    if (tex) notesPdf = await attempt('Make the teacher notes', again(async () => {
      const c = await window.D2MLocal.compileSlide({ id: '000000000001', tex, files: [] }); if (RUN.stop) throw stoppedHere();
      if (!c.ok) throw new Error(c.error || 'no answer from the helper');
      const lost = T.missing(list, c.warnings); if (lost.length) throw new Error(`${lost.join(' ')} Change it in the deck (or, if it is in what a question's audio says, in QMS), then build again.`);
      return c.pdf;
    }), hint, stay);
    // a question is drawn again only when its words in QMS changed since
    const jobs = [...new Map(list.filter(p => p.kind === 'question').map(p => [p.key, p])).values()], words = p => JSON.stringify(contents.get(p.id)), done = p => { const d = LOCAL.drawn.get(p.key); return d && d.words === words(p); };
    const left = () => jobs.filter(p => !done(p)); if (left().length) log(`Drawing ${left().length} question(s) for the tutors' PDF…`);
    await attempt('Draw the questions', again(async () => {
      const queue = left(), failed = [], bar = () => ui.progress(jobs.length - left().length, jobs.length, 'Drawing questions'); bar();
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let p; !RUN.stop && (p = queue.shift());) {
          let d = await window.D2MLocal.drawQuestion(p.label); RUN.last = Date.now();
          // other words than this build read: either the Session tool still has the page of before (QMS answers the same as then: drawn with
          // those words), or the question was changed in QMS meanwhile (said below, nothing is mixed)
          if (d.ok && d.question && !T.sameQuestion(contents.get(p.id), p.part, d.question)) {
            const now = await questionPackage(p.id).then(x => x.first.content, () => null);
            if (now && window.D2M_QUESTION.same(now, contents.get(p.id))) d = await window.D2MLocal.drawQuestion(p.label, contents.get(p.id), p.part);
          }
          if (!d.ok) failed.push({ n: p.n, why: d.error }); else if (!d.question) failed.push({ n: p.n, why: `Question ${p.label}: its words could not be read from the Session tool` });
          else if (!T.sameQuestion(contents.get(p.id), p.part, d.question)) failed.push({ n: p.n, why: `Question ${p.label} was changed in QMS during this build, or the Session tool doesn't have its new pictures or sound yet. Wait a minute, then Retry; if that doesn't help, stop and build again` });
          else LOCAL.drawn.set(p.key, { words: words(p), png: d.png, width: d.width, height: d.height });
          bar();
        }
      }));
      if (RUN.stop) throw stoppedHere();
      if (failed.length) throw new Error(bySlide(failed).join(' '));
    }), `The questions that worked are kept: Retry draws only the ones listed. ${hint}`, stay);
    ui.progress(0, 0);
    const a = await T.assemble({ pages: list, slides: made, drawn: LOCAL.drawn, notesPdf }); if (RUN.stop) throw stoppedHere();
    if (!a.pdf) { LOCAL.drawn.clear(); throw new Error(a.problems.join(' ')); }  // one of them may be what is wrong: drawn again next time
    const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
    log(`Tutors' PDF: ${a.count.pages} pages: ${n(a.count.slides, 'slide')}, ${n(a.count.questions, 'question')}, ${n(a.count.notes, 'note')} (${Math.round((Date.now() - t0) / 1000)} s). Look through it, then save it.`, 'ok');
    return a.pdf;
  }

  /* ---------- main flow ---------- */
  // Dry run / Build: the same run; Dry run changes nothing. The status pill and steps follow the run; ■ Stop works any time.
  async function start(dry, local = false) {
    if (RUN.active) return;
    if (pcSaving() || LOCAL.run?.saving) return log(SAVING, 'warn');
    Object.assign(RUN, { active: true, stop: false, critical: 0, what: '', lastCall: '', last: Date.now(), outcome: '', sid: null, dry });
    if (!BATCH_FRAME) try { localStorage.setItem('d2m-last-url', $('d2m-url').value.trim()); } catch (e) {}  // D-21
    LOCAL.run = null; window.__d2mPc = null;  // the slides of the last build can't be edited any more
    if (BATCH_FRAME) window.__d2mLocal = local ? {} : null;  // the last build's files are not this one's
    ui.busy(true); ui.stage(null); ui.progress(0, 0); ui.status('running', dry ? 'Dry run' : 'Building');
    try { await run(dry, local); }
    catch (e) {
      if (e instanceof Stopped) { log(esc(e.message), 'warn'); RUN.outcome = 'stopped'; }
      else { log(esc(e.message), 'err'); console.error(e); RUN.outcome = 'error'; }
    } finally {
      RUN.active = false; keptQuestions = null; ui.busy(false); ui.progress(0, 0);
      const o = RUN.outcome || (RUN.stop ? 'stopped' : 'done');
      if (o === 'done') ui.stage('done');
      ui.status(o === 'done' ? 'done' : o === 'waiting for Graphic' ? 'stopped' : o, { done: dry ? 'Dry run done' : 'Done', stopped: 'Stopped', error: 'Error', 'waiting for Graphic': 'Waiting for Graphic' }[o] || o);
      if (RUN.sid && !dry) runSave(RUN.sid, { outcome: o });
    }
  }
  $('d2m-dryrun').onclick = () => start(true);
  $('d2m-build').onclick = () => start(false);
  $('d2m-local').onclick = () => start(false, true);
  const canLocal = () => !!(window.D2MLocal && window.D2MPackage);
  $('d2m-local').hidden = !canLocal();  // the helper is reached through the Tampermonkey script only
  $('d2m-stop').onclick = () => {
    RUN.stop = true; ui.status('stopped', RUN.critical ? 'Stopping after this step…' : 'Stopping…');
    if (!RUN.critical) for (const z of [...sleepers]) if (!z.critical) z.stop(stoppedHere());
    for (const c of [...inflight]) if (!c.critical) { c.stopped = true; c.ac.abort(); }  // v1.31.3: a call still waiting is cancelled too
    if (RUN.cancelAsk) RUN.cancelAsk();
  };

  /* ---------- Continue… and Clear draft… (v1.25) ---------- */
  const deckKey = u => { try { return deckIdOf(u); } catch (e) { return ''; } };
  // Continue: the sessions a Build in this browser worked on and didn't export. Picking one fills in its deck and runs Build,
  // which finds the part-built session, asks, and does only what is missing (each step checks the Session tool first).
  $('d2m-continue').onclick = () => {
    if (RUN.active) return;
    const a = $('d2m-actions'); a.innerHTML = '';
    const list = Object.entries(runsGet()).filter(([, r]) => r.deck && !r.exported && !r.cleared).sort((x, y) => y[1].at - x[1].at).slice(0, 6);
    if (!list.length) {
      log('No unfinished session was started in this browser. Paste the deck link and press <b>Build</b>: a session part-built from the same deck is continued (each step checks the Session tool first, so nothing is done twice).', 'warn');
      return;
    }
    log('<b>Continue a session</b> started in this browser and not exported yet. It goes on from where it stopped, with the same deck; you still OK every step that changes something.', 'h');
    for (const [sid, r] of list) {
      log(`${esc(r.title || '(no title)')} · ${sid} · stopped at <b>${esc(STAGE_NAME(r.stage))}</b>${r.outcome && !['running', 'done'].includes(r.outcome) ? ` (${esc(r.outcome)})` : ''} · ${ago(r.at)}`);
      a.appendChild(btn(`Continue ${sid}`, () => { a.innerHTML = ''; $('d2m-url').value = r.deck; start(false); }));
    }
    a.appendChild(btn('Cancel', () => { a.innerHTML = ''; }));
  };

  // Graphics status (v1.34): the session's rows in the Graphics sheets, by its tag (filled in from the last Build with this deck)
  $('d2m-gfx').onclick = () => {
    if (RUN.active) return;
    const a = $('d2m-actions'); a.innerHTML = '';
    const url = $('d2m-url').value.trim(), recent = Object.values(runsGet()).filter(r => r.deckName).sort((x, y) => y.at - x.at);
    const inp = document.createElement('input'); inp.placeholder = 'Session tag (the deck name, e.g. EG_G06_T2_English_S02_Regular)'; inp.id = 'd2m-gfx-tag';
    inp.value = ((url && recent.find(r => r.deck && deckKey(r.deck) === deckKey(url))) || recent[0] || {}).deckName || ''; inp.style.cssText = 'flex:1;min-width:220px';
    log('<b>Graphics status</b>: which session? (filled in from your last Build with this deck, if any)', 'h');
    const go = btn('Show', async () => { const t = inp.value.trim(); if (!t) return; go.disabled = true; try { await graphicsNote(t); } catch (e) { log(esc(e.message), 'err'); } finally { go.disabled = false; } });
    a.appendChild(inp); a.appendChild(btn('Cancel', () => { a.innerHTML = ''; })); a.appendChild(go);
  };

  // Clear draft: the Session tool's own Clear Draft (POST /new-session/delete, as its "Clear current draft?" does) for one
  // session, after a look-up and the last 4 digits typed. Never part of a run (a Dry run can't reach it). QMS questions,
  // exported packages and the remembered question IDs are not touched, so a rebuild reuses the same questions.
  $('d2m-clear').onclick = () => clearDraft().catch(e => { log(esc(e.message), 'err'); ui.busy(false); ui.status('error', 'Error'); });
  async function clearDraft() {
    if (RUN.active) return;
    const a = $('d2m-actions'); a.innerHTML = '';
    const runs = runsGet(), url = $('d2m-url').value.trim(), recent = Object.entries(runs).sort((x, y) => y[1].at - x[1].at);
    const guess = (recent.find(([, r]) => r.deck && url && deckKey(r.deck) === deckKey(url)) || recent[0] || [''])[0];
    const inp = document.createElement('input'); inp.placeholder = 'Metasession ID (12 digits)'; inp.value = guess; inp.id = 'd2m-clr-sid';
    inp.style.cssText = 'flex:1;min-width:150px';
    log('<b>Clear draft</b>: which session? (filled in from your last Build with this deck, if any)', 'h');
    a.appendChild(inp); a.appendChild(btn('Cancel', () => { a.innerHTML = ''; })); a.appendChild(btn('Look up', () => look().catch(e => log(esc(e.message), 'err'))));
    async function look() {
      const sid = inp.value.trim();
      if (!/^\d{12}$/.test(sid)) return log('Type the session’s 12-digit metasession ID.', 'warn');
      let s;
      try { s = await getSession(sid); }
      catch (e) { if (e.status === 404) return log(`Session ${sid} has no draft in the Session tool: nothing to clear.`, 'ok'); throw e; }
      const m = s.meta || {}, items = s.items || [], nSl = items.filter(x => x.kind === 'slide').length;
      // a merged English–Arabic workspace is cleared as a pair in the Session tool; Deck → MT works on English single sessions
      const pair = Object.entries(m).filter(([k, v]) => /pair|merged|arsession|ensession|linkedsession/i.test(k) && v && (typeof v !== 'object' || Object.keys(v).length));
      if (pair.length || (m.language && String(m.language).toLowerCase() !== 'en'))
        return log(`Session ${sid} is ${pair.length ? `part of a merged English–Arabic workspace (${esc(pair.map(p => p[0]).join(', '))})` : `not an English session (${esc(m.language)})`}. Clear it in the Session tool, which handles that case.`, 'err');
      let me = ''; try { me = ((await api('/auth/session')).user || {}).email || ''; } catch (e) {}
      const by = s.updatedBy || s.createdBy || '', when = s.updatedAt ? new Date(s.updatedAt).toLocaleString() : '';
      const warns = [];
      if (s.status === 'exported') warns.push('This draft was <b>exported</b>. The exported MT package stays as it is, but the draft it was made from is lost.');
      if (by && me && by.toLowerCase() !== me.toLowerCase()) warns.push(`It was last changed by <b>${esc(by)}</b>, not you.`);
      log(`<div class="d2m-cp"><b>Clear the draft of session ${sid}?</b>
        <div>${esc(m.sessionTitle || '(no title)')} · ${items.length} item(s): ${nSl} slide(s), ${items.length - nSl} question(s) · ${esc(s.status || '?')} · revision ${esc(s.revision ?? '?')}</div>
        <div>Last changed${by ? ` by ${esc(by)}` : ''}${when ? `, ${esc(when)}` : ''}.</div>
        ${warns.map(x => `<div>⚠ ${x}</div>`).join('')}
        <div>This deletes the session's draft in the Session tool, as its Clear Draft does. <b>It can't be undone.</b> Not touched: the questions in QMS, exported MT packages, and the question IDs this browser remembers (a rebuild reuses them, nothing is created twice).</div>
        <div>Type the last 4 digits of the ID to confirm.</div></div>`, warns.length ? 'warn' : undefined);
      a.innerHTML = '';
      const four = document.createElement('input'); four.placeholder = 'last 4 digits'; four.id = 'd2m-clr-four'; four.maxLength = 4; four.style.cssText = 'width:110px';
      const go = btn(`Clear draft of ${sid}`, () => doClear(sid, s).catch(e => { log(esc(e.message), 'err'); ui.busy(false); ui.status('error', 'Error'); }));
      go.disabled = true; go.style.background = '#fee2e2'; go.style.color = '#b91c1c';
      four.oninput = () => { go.disabled = four.value.trim() !== sid.slice(-4); };
      a.appendChild(four); a.appendChild(btn('Cancel', () => { a.innerHTML = ''; log('Nothing was cleared.'); })); a.appendChild(go);
    }
    async function doClear(sid, s) {
      a.innerHTML = ''; ui.busy(true); ui.status('running', 'Clearing draft');
      try {
        await api('/new-session/delete', { sessionId: sid });
        let gone = false;
        try { await getSession(sid); } catch (e) { if (e.status === 404) gone = true; else throw e; }
        if (!gone) throw new Error(`The Session tool still has a draft for ${sid} after Clear Draft. Open the session in the Session tool and check.`);
        const deck = (runs[sid] && runs[sid].deck) || (sid === guess && url) || '';
        runSave(sid, { cleared: true, exported: false, stage: null, outcome: 'cleared', graphicSent: null, graphicFetched: null, graphicSlides: null, ...(deck ? { deck } : {}) });
        try { localStorage.setItem('d2m-after-clear', JSON.stringify({ sid, deck, at: Date.now() })); } catch (e) {}
        log(`Draft of session ${sid} cleared ✓ (the Session tool has no draft for it now; it had ${(s.items || []).length} item(s)). The questions in QMS and the remembered question IDs are kept.`, 'ok');
        log('<b>Reload this tab before you build</b>: if the Session tool page still holds the old copy, it could save it back. After the reload, open Deck → MT again: it checks the draft is still gone and fills in the deck link, then press <b>Build</b>.', 'warn');
        $('d2m-actions').appendChild(btn('Reload the tab now', () => location.reload()));
        ui.status('done', 'Draft cleared');
      } finally { ui.busy(false); }
    }
  }
  // D-23: in a batch frame the buttons that change a session are hidden (CSS only: they stay in the DOM for Phase 3), and so is
  // Batch…. Check & edit slides… is hidden too because it saves and compiles a session. A normal tab is not changed.
  if (BATCH_FRAME) {
    $('d2m-batch').hidden = true;
    const st = document.createElement('style'); st.id = 'd2m-frame-css';
    st.textContent = '#d2m-build,#d2m-local,#d2m-continue,#d2m-clear,#d2m-review,#d2m-batch{display:none!important}';
    ROOT.appendChild(st);
  }
  // after a Clear draft and the reload: check the draft stayed gone, and fill in the deck for the rebuild
  // (not in a batch frame: the after-clear note belongs to the tab that was reloaded, Pitfall 2)
  if (!BATCH_FRAME) (() => {
    let ac = null; try { ac = JSON.parse(localStorage.getItem('d2m-after-clear') || 'null'); } catch (e) {}
    if (!ac || !/^\d{12}$/.test(String(ac.sid || '')) || Date.now() - (ac.at || 0) > 864e5) return;
    try { localStorage.removeItem('d2m-after-clear'); } catch (e) {}
    getSession(ac.sid).then(
      () => log(`Session ${ac.sid} has a draft again after Clear draft: the Session tool page probably saved its old copy back. Press “Clear draft…” again now (this tab has been reloaded).`, 'warn'),
      e => { if (e.status !== 404) return; if (ac.deck) $('d2m-url').value = ac.deck;
        log(`The draft of session ${ac.sid} is still cleared (checked after the reload). ${ac.deck ? 'Its deck link is filled in: press <b>Build</b> to build it again from the start.' : 'Paste its deck link and press <b>Build</b> to build it again.'}`, 'ok'); });
  })();

  releaseCheck().then(rm => { if (rm && !rm.same) log(RELEASE_HINT(rm), 'warn'); });

  /* ---------- batch page (Phase 2): read-only; nothing here builds, sends or clears ---------- */
  // Batch… (D-01): paste 2–5 deck links; the rows are read right after the paste (D-03), in this page, with GETs only (no frame):
  // deck name, session ID from the title slide, grade / term, slide and question counts, and flags. A flagged row is never
  // buildable (D-07). While the batch page is open the single-deck panel is hidden (D-04); Back to single deck shows it again as
  // it was. window.__d2mBatch.selection() hands the rows on (D-16).
  const BATCH_CSS = `
#d2m-bt{position:fixed;inset:0;background:rgba(15,23,42,.55);display:flex;align-items:stretch;justify-content:center;padding:18px;z-index:2;font:13px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--text)}
#d2m-bt .win{background:var(--bg);border-radius:16px;display:flex;flex-direction:column;width:min(1600px,100%);overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35)}
#d2m-bt .top{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--accent);color:#fff}
#d2m-bt .win[hidden]{display:none}
#d2m-bt .top b{flex:1;font-size:14px}
#d2m-bt .top .seg{min-width:190px}
#d2m-bt .main{padding:14px;display:flex;flex-direction:column;gap:10px;overflow:auto;flex:1;min-height:0}
#d2m-bt textarea{width:100%;min-height:110px;padding:10px 12px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;resize:vertical}
#d2m-bt #bt-report[hidden],#d2m-bt #bt-files[hidden]{display:none}
#d2m-bt .row{display:flex;gap:10px;align-items:center}
#d2m-bt .msg{font-size:12px;color:var(--muted)}
#d2m-bt table{border-collapse:collapse;width:100%;font-size:12.5px}
#d2m-bt th,#d2m-bt td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
#d2m-bt th{font-size:11px;color:var(--muted);font-weight:600}
#d2m-bt .bt-url{font-size:11px;color:var(--muted);overflow-wrap:anywhere}
#d2m-bt .bt-flag{display:block;color:var(--err);font-size:11.5px;font-weight:600}
#d2m-bt select{font:inherit;padding:4px 6px;border-radius:8px;border:1.5px solid var(--line);background:var(--soft);color:var(--text)}
#d2m-bt .cf{border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--soft);display:flex;flex-direction:column;gap:8px}
#d2m-bt #bt-gfx-actions[hidden],#d2m-bt #bt-gfx[hidden]{display:none}
#d2m-bt #bt-gfx{flex:none}
#d2m-bt #bt-gfx-links{min-height:48px}
#d2m-bt #bt-gfx input{width:auto}
#d2m-bt .bt-gfx-scroll{max-height:240px;overflow:auto}
#d2m-bt .bt-small,#d2m-bt #bt-gfx details{font-size:11px;overflow-wrap:anywhere;color:var(--muted)}
#d2m-bt .bt-green{color:var(--ok)}
#d2m-bt .bt-amber{color:var(--warn)}
#d2m-bt .cf .one{border-top:1px solid var(--line);padding-top:8px;display:flex;flex-direction:column;gap:4px}
#d2m-bt .cf .warn{color:var(--warn)}
#d2m-bt .cf input{width:130px}
#d2m-bt .cf .acts{display:flex;gap:8px;justify-content:flex-end}
#d2m-bt .bt-status{font-weight:600}#d2m-bt .bt-status.ready{color:var(--ok)}#d2m-bt .bt-status.issues{color:var(--err)}#d2m-bt .bt-status.busy{color:var(--muted)}
#d2m-bt .bt-issue{font-size:11.5px;color:var(--err)}#d2m-bt .bt-note{font-size:11.5px;color:var(--muted)}
#d2m-bt .bt-anyway-l{display:flex;gap:5px;align-items:center;font-size:11.5px;margin-top:3px}
#d2m-bt .bt-acts{display:flex;gap:8px;margin-top:4px}
#d2m-bt .bt-acts button,#d2m-bt .bt-stop{border:0;background:none;padding:0;font:inherit;font-size:11.5px;color:var(--accent);cursor:pointer;text-decoration:underline}
#d2m-bt .bt-stop{color:var(--err)}
#d2m-bt .bt-acts button:disabled{color:var(--muted);cursor:default;text-decoration:none}
#d2m-bt #bt-attn:not([hidden]){display:flex;flex-direction:column;gap:12px}
#d2m-bt :is(.bt-ok,.bt-wait){border-left:4px solid var(--warn)}
#d2m-bt .bt-okt{font-size:14px;font-weight:600;line-height:1.2}
#d2m-bt .bt-oknote{font-size:11px;color:var(--muted)}
#d2m-bt .bt-okline{font-size:13px;font-weight:400}
#d2m-bt .bt-keep{font-size:11px;color:var(--muted)}
#d2m-bt .bt-build .bt-bs{font-weight:600}
#d2m-bt .bt-build .run{color:var(--text)}#d2m-bt .bt-build .wait{color:var(--warn)}#d2m-bt .bt-build .done{color:var(--ok)}#d2m-bt .bt-build :is(.stopped,.invalid){color:var(--err)}#d2m-bt .bt-build .off{color:var(--muted)}
#d2m-bt .bt-build .bt-bd{font-size:11px;font-weight:400;color:var(--muted);margin-top:4px;overflow-wrap:anywhere}
#d2m-bt .bt-acts a.bt-dl{font-size:11.5px;color:var(--accent);text-decoration:underline}
#d2m-bt [hidden]{display:none!important}
#d2m-bt .main{font-size:14px}
#d2m-bt summary{cursor:pointer;font-weight:600;padding:4px 0}
#d2m-bt .bt-tools{flex-wrap:wrap}#d2m-bt #bt-msg{font-size:13.5px;color:var(--text)}
#d2m-bt #bt-attn{position:sticky;top:-14px;z-index:1;background:var(--bg);padding:4px 0}
#d2m-bt #bt-cols{display:grid;grid-template-columns:minmax(250px,340px) minmax(0,1fr);border:1px solid var(--line);border-radius:14px;flex:none}
#d2m-bt #bt-list{background:var(--soft);border-right:1px solid var(--line);border-radius:14px 0 0 14px;padding:10px;display:flex;flex-direction:column;gap:8px}
#d2m-bt #bt-list button{display:grid;gap:4px;width:100%;text-align:left;font:inherit;color:var(--text);background:var(--bg);border:1.5px solid transparent;border-radius:11px;padding:11px 12px;cursor:pointer}
#d2m-bt #bt-list button[aria-current]{border-color:var(--accent)}
#d2m-bt :is(button,summary,a,select,.bt-log):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
#d2m-bt .bt-ch{display:flex;justify-content:space-between;gap:10px}#d2m-bt .bt-cs{font-weight:600;text-align:right}
#d2m-bt .bt-cs.run{color:var(--link)}#d2m-bt .bt-cs.wait{color:var(--warn)}#d2m-bt .bt-cs.done{color:var(--ok)}#d2m-bt .bt-cs:is(.stopped,.invalid){color:var(--err)}#d2m-bt .bt-cs.off{color:var(--muted)}
#d2m-bt .bt-small{font-size:12px}
#d2m-bt .bt-pr{height:5px;border-radius:5px;background:var(--line);overflow:hidden}#d2m-bt .bt-pr i{display:block;height:100%;background:var(--accent)}
#d2m-bt #bt-table{padding:18px clamp(14px,2vw,28px);overflow-wrap:anywhere}
#d2m-bt #bt-table section{display:flex;flex-direction:column;gap:12px}
#d2m-bt #bt-table h2{margin:0;font-size:19px;line-height:1.25}#d2m-bt #bt-table h3{margin:14px 0 6px;font-size:15px}
#d2m-bt .bt-facts{display:flex;flex-wrap:wrap;gap:4px 18px;color:var(--muted)}#d2m-bt #bt-table a{color:var(--link)}
#d2m-bt .bt-steps{display:flex;flex-wrap:wrap;gap:4px;margin:0;padding:0;list-style:none}
#d2m-bt .bt-steps li{flex:1 1 70px;border-top:4px solid var(--line);padding-top:4px;font-size:12px;color:var(--muted)}
#d2m-bt .bt-steps .d{border-color:var(--ok);color:var(--text)}#d2m-bt .bt-steps .o{border-color:var(--accent);color:var(--link);font-weight:600}
#d2m-bt .bt-build:empty{display:none}#d2m-bt .bt-build .bt-bs{font-size:15px}#d2m-bt .bt-build .bt-bd{font-size:13.5px;color:var(--text);max-width:85ch}
#d2m-bt .bt-acts{flex-wrap:wrap;align-items:center;margin:8px 0}
#d2m-bt .bt-acts button,#d2m-bt .bt-stop{font-size:13px;font-weight:600;text-decoration:none;padding:7px 13px;border-radius:9px;background:var(--soft);border:1px solid var(--line);color:var(--link)}
#d2m-bt .bt-stop{color:var(--err);margin-top:8px}#d2m-bt .bt-acts .bt-join{background:#4f46e5;border-color:#4f46e5;color:#fff}
#d2m-bt .bt-anyway-l{font-size:13px;margin:0;white-space:nowrap}#d2m-bt .bt-anyway-l input{width:auto}#d2m-bt .bt-status{font-size:15px}
#d2m-bt .bt-issue{display:grid;grid-template-columns:92px minmax(0,1fr);gap:10px;font-size:14px;color:var(--text);border:1px solid var(--line);border-radius:10px;padding:10px 13px;margin-bottom:8px}
#d2m-bt .bt-issue>b{color:var(--warn)}#d2m-bt .bt-issue.err>b{color:var(--err)}#d2m-bt .bt-issue>span{max-width:85ch}#d2m-bt .bt-issue>span:only-child{grid-column:1/-1}
#d2m-bt .bt-fix{display:block;color:var(--muted)}
#d2m-bt #bt-table details{border-top:1px solid var(--line);padding:6px 0}#d2m-bt #bt-table li{margin-bottom:5px;max-width:95ch}
#d2m-bt .bt-log{max-height:340px;overflow:auto;background:var(--log);color:var(--logtext);border-radius:10px;padding:10px 12px;font-size:12.5px}
#d2m-bt .bt-log div{padding:2px 0}#d2m-bt .bt-log .err{color:var(--err)}#d2m-bt .bt-log .warn{color:var(--warn)}#d2m-bt .bt-log .ok{color:var(--ok)}
@media (max-width:900px){#d2m-bt{padding:6px}#d2m-bt #bt-cols{grid-template-columns:minmax(0,1fr)}#d2m-bt #bt-list{border-right:0;border-radius:14px 14px 0 0}#d2m-bt .bt-issue{grid-template-columns:minmax(0,1fr);gap:2px}}
@media (prefers-reduced-motion:no-preference){
#d2m-bt .win{animation:d2m-in .28s cubic-bezier(.2,.8,.2,1)}
#d2m-bt :is(.bt-ok,.bt-wait){animation:d2m-fade .3s ease-out}
#d2m-bt .bt-ok button.b.build:not(:disabled){animation:d2m-glow 1.8s ease-in-out infinite}
#d2m-bt .bt-build :is(.bt-bs.run,.bt-bs.wait)::before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;vertical-align:1px;background:currentColor;animation:blink 1.2s ease-in-out infinite}
#d2m-bt #bt-list button{transition:background-color .2s ease-out}
#d2m-bt .bt-pr i{transition:width .3s ease-out}
}`;
  const BATCH = { el: null, rows: [], text: '', lastList: null, reading: false, again: null, cancelConfirm: null, framesEl: null, shown: null, checking: 0, building: false, build: null };
  $('d2m-batch').onclick = () => { if (RUN.active) return; openBatch(); };
  // Waiting rows are independent of the decks selected for Build all.
  const isWaiting = rec => !!(rec?.deck && !rec.exported && !rec.cleared &&
    (rec.outcome === 'waiting for Graphic' || (rec.graphicSent && !rec.graphicFetched)));
  const waiting = () => (BATCH.gfx || []).filter(r => r.checked && !r.flags.length && r.state !== 'loading');
  const gfxOverride = state => ['none','part','error'].includes(state);
  function graphicStatus(g) {
    if (g.error) return {state:'error', label:"Couldn't read the Graphics sheets: " + g.error};
    const bad = Object.keys(g.errors || {}), open = g.items.filter(x => !x.done);
    const count = (g.items.length - open.length) + ' of ' + g.items.length;
    if (open.length) return {state:'open', label:'Waiting for Graphic: ' + count + ' done', open, count};
    if (bad.length) {
      const sheets = bad.map(key => key.replace(/^(slides|q)-(.)(.*)$/, (_,type,c,rest) =>
        (type === 'q' ? 'questions' : 'slides') + ' (' + c.toUpperCase() + rest + ')'));
      return {state:'part', label:"Some Graphics sheets couldn't be read: " + sheets.join(', '), count};
    }
    return g.items.length ? {state:'done', label:'Graphic done: ' + count, count} :
      {state:'none', label:'No rows for this deck in the Graphics sheets.'};
  }
  const gfxAttr = value => esc(value).replace(/"/g, '&quot;');
  function graphicItems(r) {
    const items = (r.open || []).map(x => {
      const link = /^https?:\/\//i.test(x.link) ? '<a target="_blank" rel="noopener" href="' + gfxAttr(x.link) + '">' +
        (x.kind === 'Slide picture' ? 'slide' : 'output') + '</a>' : '';
      return '<div class="bt-small">' + esc(x.kind + ' ' + x.id + ': ' + (x.status || 'not started')) + ' ' + link + '</div>';
    });
    const n = items.length - 3;
    return items.slice(0,3).join('') + (n > 0 ? '<details' + (r.expanded ? ' open' : '') + '><summary>' +
      n + ' more open item' + (n === 1 ? '' : 's') + '</summary>' + items.slice(3).join('') + '</details>' : '');
  }
  const CONT_TABLE = 'Press Read decks again first: the table shows a Continue batch.';
  function continueControls() {
    const button = BATCH.el.querySelector('#bt-cont'), busy = BATCH.checking || BATCH.reading || BATCH.building;
    const n = waiting().length;
    button.disabled = !!busy || !n || n > 5;
    button.title = busy ? 'Wait until the check ends.' : !n ? 'Tick 1 to 5 decks first.' : 'Finish the ticked decks, each on its own session.';
  }
  function continueSelected() {
    const selected = waiting();
    if (!selected.length || selected.length > 5 || BATCH.checking || BATCH.reading || BATCH.building || !dropFiles()) return;
    dropFrames();
    BATCH.contTable = true; BATCH.sel = 1;
    BATCH.rows = selected.map((r,i) => ({
      k:i+1, url:r.url, name:r.name, sid:r.sid, expected:r.sid, override:gfxOverride(r.state) ? r.state : '',
      flags:[], buildable:true, continuing:true, choice:null, status:'Checking Graphic…'
    }));
    for (const r of selected) r.checked = false;
    buildAll(true);
  }
  function continueRefusal(r) {
    const d = r.draft;
    if (r.flags.length) return r.flags.join('; ');
    if (r.sid !== r.expected) return 'the deck now names session …' + r.sid.slice(-4) + ', not …' + r.expected.slice(-4) + ': check the title slide.';
    if (BATCH.rows.some(x => x !== r && x.expected === r.sid)) return 'session ID used by another row';
    if (openSessionId() === r.sid) return 'this tab has session …' + r.sid.slice(-4) + ' open in the Session tool: open another session, reload, then Continue batch';
    if (d?.kind === 'unknown') return "couldn't look up the draft: " + d.error + '. Try Continue batch again.';
    if (d?.status === 'exported' || runsGet()[r.sid]?.exported) return 'the Session tool shows this session as exported already.';
    if (!d || d.kind === 'none') return 'this session has no draft any more: build it again with Build all.';
    if (!['built','part-built'].includes(d.kind)) return "the draft doesn't match this deck: check the session in the Session tool.";
    // v1.37.4 Continue batch only fetches Graphic's pictures and exports; a question added since is created with Continue… or Build all
    if (d.news) return 'the deck has ' + d.news + ' new question(s) or part(s) that are not in QMS yet: use Continue… for this deck, or its Continue choice in Build all.';
    return '';
  }
  // v1.37.4 The IDs this browser remembers for temporary IDs (new01 → …). One whose question already has its real ID in the deck is
  // left out: its new01 was written back, so a new01 in the deck now is another question, added since (EG G9 T2 S03 slide 27).
  function rememberedIds(saved, items) {
    const inDeck = new Set(items.filter(q => q.kind === 'q' && q.id).map(q => String(q.id)));
    return Object.fromEntries(Object.entries(saved || {}).filter(([, v]) => v && !inDeck.has(String(v.id))));
  }
  function continuationQuestions(r) {
    const all = JSON.parse(localStorage.getItem('d2m-ids:' + r.sid + ':' + deckIdOf(r.url)) || '{}'), saved = rememberedIds(all, r.pl.items);
    const jobs = new Map(Object.values(all).filter(x => x?.id).map(x => [String(x.id),String(x.jobId || '')]));
    const questions = new Map();
    for (const q of r.pl.items.filter(x => x.kind === 'q')) {
      const id = String(q.id || saved[q.tmp]?.id || '');
      if (!q.toGraphic && !jobs.has(id)) continue;
      if (!/^\d{12}$/.test(id)) throw Error('question on slide ' + q.n + ' has no sent ID');
      questions.set(id, jobs.get(id) || '');
    }
    return questions;
  }
  async function waitForQuestions(r) {
    const b = r.b;
    b.step = 'Publish in QMS';
    const pending = continuationQuestions(r);
    while (pending.size) {
      for (const id of pending.keys()) {
        if (!canStop(b)) return;
        try {
          const question = await api('/fetch-parent-question/' + id, undefined, QAT, 30000);
          if (question?.section_id) pending.delete(id);
        } catch (e) { if (e.status !== 404) throw e; }
      }
      if (!canStop(b) || !pending.size) return;
      const groups = new Map();
      for (const [id,job] of pending) {
        if (!groups.has(job)) groups.set(job, []);
        groups.get(job).push(id);
      }
      const wait = {k:r.k, name:shortName(r), groups:[...groups], again:!!b.retried};
      await new Promise(resolve => {
        b.resume = resolve;
        Object.assign(b, {state:'wait', wait, status:'Waiting for you to publish in QMS', cls:'wait', detail:'Questions ' + [...pending.keys()].join(', ')});
        barrier();
      });
      if (!canStop(b)) return;
      b.retried = true;
    }
  }
  function questionWaitLines(w) {
    return w.groups.map(([job,ids]) => '<div class="bt-okline">' + esc(w.name) + ': ' +
      (job ? 'QMS job ' + jobLink('QMS',job) + ', ' + ids.length + ' question' + (ids.length === 1 ? '' : 's') + ' with Graphic pictures' :
        'questions ' + esc(ids.join(', ')) + " (this browser doesn't have the job ID)") +
      (w.again ? '<div class="bt-oknote">QMS doesn’t show them published yet.</div>' : '') + '</div>').join('');
  }
  async function continueOne(r) {
    const b = r.b;
    const refuse = detail => endDeck(r,{end:'not-started',status:'Stopped: not started',cls:'stopped',detail});
    try {
      await readRow(r);
      if (!canStop(b)) return;
      r.waiting = false;
      const why = continueRefusal(r);
      if (why) return refuse(why);
      const g = r.name ? await loadGraphics(r.name) : {error:"this browser didn't keep the deck's name"};
      if (!canStop(b)) return;
      const status = graphicStatus(g);
      r.status = status.label;
      r.graphic = status;
      b.graphicDone = status.state === 'none' ? 'no rows' : status.state === 'error' ? 'could not be read' :
        status.count + (status.state === 'part' ? ' (some sheets could not be read)' : '');
      if (status.state === 'open' || (gfxOverride(status.state) && r.override !== status.state)) {
        const open = status.state === 'open';
        return endDeck(r,{end:'graphic',cls:'wait',status:open ? status.label : 'Waiting for Graphic',
          detail:open ? 'Nothing was changed.' : status.label + ' Nothing was changed. To go on, tick continue anyway in the list.'});
      }
      const rec = runsGet()[r.sid];
      if (rec?.deck && deckKey(rec.deck) !== deckKey(r.url)) return refuse("the draft doesn't match this deck: check the session in the Session tool.");
      const slidePictures = r.pl.items.some(i => i.kind === 's' && i.blocks?.some(x =>
        x.type === 'image' && x.source && (x.source.kind === 'link' || x.toGraphic)));
      if (!rec?.graphicSent && (slidePictures || g.items?.some(x => x.kind !== 'Question')))
        return refuse("this browser has no record of sending its pictures to Graphic, so it can't fetch them. Continue it in the browser that built it, or use “Graphic → Fetch images” in the Session tool.");
      b.noRecord = !rec && !!r.override;
      Object.assign(b,{status:'Checking QMS…',detail:''});
      barrier();
      b.preflight = true;
      await waitForQuestions(r);
      if (!canStop(b)) return;
      b.preflight = false;
      b.step = 'start';
      // Sheet reads and manual publishing may take minutes. Revalidate before opening a session.
      r.draft = await draftMatch(r.sid,r.pl,r.url);
      if (!canStop(b)) return;
      const changed = continueRefusal(r);
      if (changed) return refuse(changed);
      await driveDeck(r);
    } catch (e) {
      if (!canStop(b)) return;
      if (b.preflight) return endDeck(r,{end:'stopped',status:'Stopped at Publish in QMS',cls:'stopped',
        detail:"couldn't check the questions in QMS: " + e.message + '. Try Continue batch again.'});
      refuse(String(e.message || e));
    }
  }
  function renderWaiting() {
    const el = BATCH.el, rows = BATCH.gfx, full = waiting().length >= 5;
    if (!el || !rows) return;
    continueControls();
    el.querySelector('#bt-gfx-note').textContent = BATCH.gfxTooMany ? 'Paste up to 5 deck links, one per line.' :
      rows.filter(r => r.duplicate && !r.reading).map(r => (r.name || r.url) + ' is already in the list.').join(' ');
    el.querySelector('#bt-gfx-heading').textContent = rows.length ? 'Waiting for Graphic (' + rows.length + ')' : 'Waiting for Graphic';
    el.querySelector('#bt-gfx-actions').hidden = !rows.length;
    el.querySelector('#bt-gfx-empty').hidden = !!rows.length;
    el.querySelector('#bt-gfx-table').hidden = !rows.length;
    el.querySelector('#bt-gfx-table tbody').innerHTML = rows.map((r,i) => {
      const override = gfxOverride(r.state), capped = full && !r.checked;
      const tick = r.flags.length || r.reading ? '' : '<input type="checkbox" aria-label="' + gfxAttr((override ? 'Continue anyway ' : 'Continue ') + r.name) + '"' +
        (r.checked ? ' checked' : '') + (capped ? ' disabled title="Up to 5 decks at once."' : r.state === 'loading' ? ' disabled' : '') + '>';
      const tone = r.state === 'done' ? 'bt-green' : r.state === 'loading' ? 'bt-small' : 'bt-amber';
      return '<tr data-gfx="' + i + '"><td>' + (override ? '' : tick) + '</td><td>' + esc(r.reading ? 'Reading…' : r.name) +
        '<div class="bt-url mono">' + esc(r.url) + '</div>' + r.flags.map(f => '<div class="bt-flag">' + esc(f) + '</div>').join('') +
        '</td><td class="mono">' + esc(r.sid || '') + '</td><td>' + (r.at ? ago(r.at) : r.reading ? '' : 'not run in this browser') +
        '</td><td><div class="' + tone + '">' + esc(r.flags.length || r.reading ? '' : r.label || 'Checking Graphic…') + '</div>' +
        (r.state === 'part' ? '<div>' + r.count + ' done in the others.</div>' : '') + graphicItems(r) +
        (override ? '<label class="bt-anyway-l">' + tick + 'continue anyway</label>' : '') + '</td></tr>';
    }).join('');
  }
  function refreshWaiting(force = false) {
    const el = BATCH.el;
    if (!el || BATCH.building) return;
    const links = el.querySelector('#bt-gfx-links').value.split('\n').map(s => s.trim()).filter(Boolean);
    const list = links.join('\n');
    if (!force && list === BATCH.gfxList) return;
    BATCH.gfxList = list;
    BATCH.gfxTooMany = links.length > 5;
    if (BATCH.gfxTooMany && !force) {
      const rows = BATCH.gfx;
      const start = rows.findIndex(r => r.pasted);
      if (start >= 0) rows.splice(start);
      BATCH.gfxPool.queue = BATCH.gfxPool.queue.filter(r => !r.pasted);
      renderWaiting();
      return;
    }
    const records = runsGet(), previous = BATCH.gfx || [];
    const rows = BATCH.gfx = Object.entries(records).filter(([sid,rec]) => /^\d{12}$/.test(sid) && isWaiting(rec))
      .sort((a,b) => b[1].at - a[1].at).map(([sid,rec]) => ({
        sid, name:rec.deckName || '', url:rec.deck, at:rec.at, flags:[], state:'loading'
      }));
    const current = () => BATCH.el === el && BATCH.gfx === rows;
    if (!BATCH.gfxTooMany) for (const url of links) {
      const key = deckKey(url), same = rows.find(r => key ? deckKey(r.url) === key : r.url === url);
      if (same) { same.duplicate = true; continue; }
      rows.push({url, pasted:true, name:'', reading:true, flags:[], state:'loading'});
    }
    async function inspect(r) {
      if (r.reading) {
        try { await readRow(r); } catch (e) { r.flags.push("can't look up the draft: " + e.message); }
        if (!current() || !rows.includes(r)) return;
        r.reading = false;
        if (!r.flags.length) {
          const rec = Object.values(records).find(x => x?.deck && deckKey(x.deck) === deckKey(r.url)) || records[r.sid];
          r.at = rec?.at;
          if (r.draft?.kind === 'unknown') r.flags.push("couldn't look up the draft");
          else if (!['built','part-built'].includes(r.draft?.kind)) r.flags.push('nothing to continue: no draft from this deck');
        }
        renderWaiting();
        if (r.flags.length) return;
      }
      const g = r.name ? await loadGraphics(r.name) : {error:"this browser didn't keep the deck's name"};
      if (!current() || !rows.includes(r)) return;
      Object.assign(r, graphicStatus(g));
      const old = previous.find(x => x.sid === r.sid && x.url === r.url);
      r.expanded = old?.expanded;
      r.checked = !!(old?.checked && old.state === r.state && waiting().length < 5);
      renderWaiting();
    }
    renderWaiting();
    // Share three slots across refreshes. Old replies cannot replace a newer list.
    const pool = BATCH.gfxPool;
    pool.queue = rows.slice();
    function pump() {
      while (current() && pool.busy < 3 && pool.queue.length) {
        const row = pool.queue.shift();
        pool.busy++;
        inspect(row).catch(e => {
          if (current()) { Object.assign(row, graphicStatus({error:e.message})); renderWaiting(); }
        }).finally(() => { pool.busy--; pool.pump(); });
      }
    }
    pool.pump = pump;
    pump();
  }
  function setupWaiting(el) {
    BATCH.gfx = [];
    BATCH.gfxPool = {busy:0, queue:[]};
    const box = el.querySelector('#bt-gfx-links'), table = el.querySelector('#bt-gfx-table');
    el.querySelector('#bt-cont').onclick = continueSelected;
    box.onpaste = () => setTimeout(() => { if (el === BATCH.el) refreshWaiting(); }, 0);
    box.onchange = () => refreshWaiting();
    el.querySelector('#bt-gfx-read').onclick = () => refreshWaiting(true);
    table.addEventListener('toggle', e => {
      const tr = e.target.closest('tr[data-gfx]');
      if (tr && table.contains(tr)) BATCH.gfx[tr.dataset.gfx].expanded = e.target.open;
    }, true);
    table.onchange = e => {
      const r = BATCH.gfx[e.target.closest('tr').dataset.gfx];
      if (!e.target.disabled && (!e.target.checked || waiting().length < 5)) r.checked = e.target.checked;
      renderWaiting();
    };
    refreshWaiting(true);
  }
  function draftChoices(r) {
    const choices = CHOICES[r.draft?.kind];
    return r.waiting && choices ? choices.filter(c => c !== 'continue') : choices;
  }
  // Build all on this PC: the finished files live here, in the batch page, not in the deck's frame. They stay after a Save (a click
  // doesn't prove that Chrome saved the file); whatever would drop unsaved ones asks first.
  const notSaved = rows => rows.flatMap(r => Object.values(r.b?.files || {})).filter(f => !f.saved);
  const nFiles = n => `${n} file${n === 1 ? '' : 's'}`;
  const dropFiles = (rows = BATCH.rows) => { const n = notSaved(rows).length; return !n || confirm(`${nFiles(n)} made on this PC ${n === 1 ? 'is' : 'are'} not saved yet. Go on without saving?`); };
  const fileUrl = f => { const u = URL.createObjectURL(new Blob([f.bytes], { type: f.type })); setTimeout(() => URL.revokeObjectURL(u), 10 * 60000); return u; };
  function saveFile(f) {
    const r = BATCH.rows.find(x => Object.values(x.b?.files || {}).includes(f)), pc = r && pcOf(r.b); if (pc && !pc.fresh()) return pc.renew();
    const a = document.createElement('a'); a.href = fileUrl(f); a.download = f.name; a.click();
    f.saved = true; render();
  }
  async function saveAll() { for (const f of notSaved(BATCH.rows)) if (!f.unchecked && !f.saved && BATCH.rows.some(r => Object.values(r.b?.files || {}).includes(f))) { saveFile(f); await btWait(400); } }  // Chrome drops downloads that start at the same moment
  function renderFiles() {
    const bar = BATCH.el.querySelector('#bt-files'), list = notSaved(BATCH.rows), n = list.filter(f => !f.unchecked).length, un = list.length - n;
    const text = [n && `${nFiles(n)} made on this PC ${n === 1 ? 'is' : 'are'} not saved yet.`, un && `${un} package${un === 1 ? ' was' : 's were'} not fully checked: save ${un === 1 ? 'it' : 'them'} from the deck itself.`].filter(Boolean).join(' ');
    bar.hidden = !text; if (bar.dataset.text === text) return;
    bar.dataset.text = text; bar.textContent = text;
    if (n) { const go = document.createElement('button'); go.className = 'b build'; go.id = 'bt-save-all'; go.textContent = 'Save all'; go.title = 'If Chrome asks whether this page may download several files, allow it.'; go.onclick = saveAll; bar.append(' ', go); }
  }
  if (!BATCH_FRAME) window.addEventListener('beforeunload', e => { if (notSaved(BATCH.rows).length) { e.preventDefault(); e.returnValue = ''; } });
  function openBatch() {
    if (RUN.active) return;
    RUN.stop = false;  // a Stop pressed earlier in this tab would make every read below fail (api() refuses while RUN.stop is set)
    if (!ROOT.getElementById('d2m-bt-css')) { const st = document.createElement('style'); st.id = 'd2m-bt-css'; st.textContent = BATCH_CSS; ROOT.appendChild(st); }
    if (BATCH.cancelConfirm) BATCH.cancelConfirm();  // an open Clear confirm counts as Cancel (it would stay pending otherwise)
    if (BATCH.el) BATCH.el.remove();
    P.hidden = true;
    const el = document.createElement('div'); el.id = 'd2m-bt'; BATCH.el = el;
    el.innerHTML = `<div class="win"><div class="top"><b>Deck → MT</b><div class="seg" role="group" aria-label="Deck mode"><button class="sg" id="bt-back" aria-pressed="false">Single deck</button><button class="sg on" aria-pressed="true">Batch</button></div></div>
      <div class="main">
        <details id="bt-linkbox" open><summary>Deck links</summary><textarea id="bt-links" aria-label="Deck links" placeholder="Paste 2 to 5 deck links, one per line. They are read as soon as you paste."></textarea><div class="msg">Checking reads the decks without changing them.</div></details>
        <div class="row bt-tools"><button class="b dry" id="bt-check" title="Dry run every deck that can be built, all at once, each in its own hidden frame. Nothing is created, sent or changed.">Check all</button><button class="b build" id="bt-build" disabled>Build all</button><button class="b build" id="bt-build-local" disabled hidden>Build all on this PC</button><button class="b val" id="bt-read" title="Read the same links again (a deck changed since)">Read decks again</button><button class="b stop" id="bt-stopall" title="Stop every deck that is still building or waiting." hidden>Stop all</button><div class="msg" id="bt-msg" role="status"></div></div>
        <div class="bt-keep" id="bt-keep" hidden>Keep this tab visible while the batch runs (its own window is fine). Chrome slows down hidden tabs.</div>
        <div class="row" id="bt-report" role="status" hidden></div>
        <div class="row" id="bt-files" role="status" hidden></div>
        <div id="bt-cols" hidden><nav id="bt-list" aria-label="Decks"></nav><div id="bt-table"></div></div>
        <section id="bt-gfx" class="cf">
          <b id="bt-gfx-heading">Waiting for Graphic</b>
          <div id="bt-gfx-empty" class="msg">No deck is waiting for Graphic in this browser.</div>
          <div class="bt-gfx-scroll"><table id="bt-gfx-table"><thead><tr><th aria-label="Select"></th><th>Deck</th><th>Session</th><th>Last run</th><th>Graphic</th></tr></thead><tbody></tbody></table></div>
          <details><summary>Find a previous deck</summary><textarea aria-label="Previous deck links" id="bt-gfx-links" rows="2" placeholder="Deck not in the list? Paste its link, one per line."></textarea></details>
          <div id="bt-gfx-note" class="bt-small" role="status"></div>
          <div class="row" id="bt-gfx-actions"><button id="bt-cont" class="b build" disabled>Continue batch</button><button id="bt-gfx-read" class="b dry" title="Read the Graphics sheets again for every deck in this list">Check Graphic again</button><span class="bt-small">Fetches the pictures and recompiles their slides without asking again. Export still waits for your OK.</span></div>
        </section>
      </div></div>`;
    ROOT.appendChild(el);
    const q = s => el.querySelector(s);
    showBatchReport();
    q('#bt-links').value = BATCH.text; q('#bt-linkbox').open = !BATCH.rows.length;
    q('#bt-back').onclick = closeBatch;
    q('#bt-build').onclick = () => { buildAll(); };
    q('#bt-build-local').hidden = !canLocal(); q('#bt-build-local').onclick = buildAllLocal;
    q('#bt-stopall').onclick = () => {
      if (!BATCH.building) return;
      if (BATCH.cancelConfirm) BATCH.cancelConfirm();  // an open Clear confirm counts as Cancel: nothing is cleared
      // Discard all queues before stopping the first row. Ending a row can release the next one.
      BATCH.build.releasing = {};
      for (const r of BATCH.rows) if (canStop(r.b)) stopDeck(r, currentStep(r), 'stopped by you');
    };
    // the paste event comes before the box holds the pasted text, so the read waits one tick
    q('#bt-links').addEventListener('paste', () => setTimeout(() => readLinks(false), 0));
    q('#bt-links').addEventListener('change', () => readLinks(false));
    q('#bt-read').onclick = () => readLinks(true);
    q('#bt-read').disabled = BATCH.reading;
    q('#bt-check').onclick = () => { if (!BATCH.checking && !BATCH.reading && !BATCH.building) refreshRows(BATCH.rows); };  // D-09: every deck again
    q('#bt-list').addEventListener('click', e => {
      const c = e.target.closest('[data-pick]'); if (!c) return;
      BATCH.sel = Number(c.dataset.pick); render();
      if (q('#bt-cols').offsetTop && window.innerWidth < 900) q('#bt-table').scrollIntoView({ block: 'nearest' });
    });
    // what is folded open stays open when the pane is drawn again
    q('#bt-table').addEventListener('toggle', e => {
      const k = e.target.dataset?.fold, r = k && BATCH.rows.find(x => String(x.k) === e.target.closest('[data-k]').dataset.k);
      if (r) { (r.folds ||= {})[k] = e.target.open; if (k === 'log') fillLog(r); }
    }, true);
    q('#bt-table').addEventListener('change', e => {
      const tr = e.target.closest('[data-k]'), r = tr && BATCH.rows.find(x => String(x.k) === tr.dataset.k); if (!r) return;
      if (BATCH.building && !r.rechecked) { render(); return; }  // the choices are fixed while the batch builds, except for a stopped deck checked again
      if (e.target.matches('select.bt-choice')) r.choice = e.target.value;  // only marks the row: nothing is sent (D-13)
      if (e.target.matches('input.bt-anyway')) r.anyway = !!e.target.checked;  // D-07: only marks the row
      render();  // Build all follows the choices and ticks (D-15)
    });
    // WR-02: a row's Stop acts when the button is pressed (mousedown), so a re-render between press and release can't lose it
    q('#bt-table').addEventListener('mousedown', e => {
      const b = e.button === 0 && e.target.closest('button.bt-stop'), tr = b && b.closest('[data-k]'), r = tr && BATCH.rows.find(x => String(x.k) === tr.dataset.k);
      if (!r || b.disabled) return;
      if (r.b?.remaking) return r.b.R.querySelector('#d2m-stop').click();
      if (canStop(r.b)) stopDeck(r, currentStep(r), 'stopped by you');
    });
    const editRow = (r, question) => {
      r.b.editing = true;
      barrier();
      openReview(r.sid, () => { r.b.editing = false; barrier(); }, { question }).catch(e => {
        r.b.editing = false; barrier(); log(esc(e.message), 'err');
      });
    };
    // a finished deck built on this PC: its slides edited here, then its files made again in its frame
    const editPc = (r, slide, question) => {
      const pc = pcOf(r.b); if (!pc || r.b.remaking || REVIEW.el) return;
      openReview(r.sid, () => { pcFree(); const now = pc.published(); for (const q of now) tellQ(r, q); if (pc.dirty()) pc.remake(); if (now.length) BATCH.rows.forEach(followQs); }, { pc, slide, question }).catch(e => { log(esc(e.message), 'err'); render(); });
    };
    // v1.41.0 Edit on a question in a deck's preview (its frame asks): only while that deck waits at Export
    if (BATCH.onAsk) window.removeEventListener('message', BATCH.onAsk);
    if (BATCH.onFixes) window.removeEventListener('d2m-fixes', BATCH.onFixes);
    window.addEventListener('d2m-fixes', BATCH.onFixes = () => { if (BATCH.build) barrier(); });  // a fix finished after its window was closed
    window.addEventListener('message', BATCH.onAsk = e => {
      const d = e.data; if (!d || !['edit-question', 'edit-slide'].includes(d.__d2m) || e.origin !== location.origin) return;
      const r = BATCH.rows.find(x => x.frame && x.frame.contentWindow === e.source);
      if (d.__d2m === 'edit-slide') { if (r && String(r.sid) === String(d.sid) && /^\d{12}$/.test(d.slide)) { if (r.b && REVIEW.el && REVIEW.pc === pcOf(r.b)) REVIEW.el.querySelector(`.item[data-id="${d.slide}"]`)?.click(); else editPc(r, d.slide); } return; }
      if (!r || String(r.sid) !== String(d.sid) || !/^\d{12}$/.test(d.qid)) return;
      if (pcOf(r.b)) { if (REVIEW.el && REVIEW.pc === pcOf(r.b)) REVIEW.el.querySelector(`.item.q[data-id="${d.qid}"]`)?.click(); else editPc(r, null, d.qid); return; }
      if (REVIEW.el) { if (r.b?.editing) REVIEW.el.querySelector(`.item.q[data-id="${d.qid}"]`)?.click(); return; }
      if (r.b?.state === 'parked' && r.b.type === 'export') editRow(r, d.qid);
    });
    q('#bt-table').addEventListener('click', e => {
      const b = e.target.closest('button'), tr = e.target.closest('[data-k]'), r = tr && BATCH.rows.find(x => String(x.k) === tr.dataset.k);
      if (!b || !r || b.disabled) return;
      if (b.classList.contains('bt-stop') && canStop(r.b)) stopDeck(r, currentStep(r), 'stopped by you');
      if (b.classList.contains('bt-recheck')) recheck(r);
      if (b.classList.contains('bt-join')) joinBatch(r);
      if (b.classList.contains('bt-pcedit')) editPc(r);
      if (b.classList.contains('bt-pcpreview')) pcOf(r.b)?.preview();
      const file = b.dataset.file && r.b?.files?.[b.dataset.file];
      if (file) { if (b.dataset.do === 'show') window.open(fileUrl(file), '_blank'); else saveFile(file); }
      if (r.b?.state === 'parked' && r.b.type === 'export') {
        if (b.classList.contains('bt-edit') && !REVIEW.el) editRow(r);
        if (b.classList.contains('bt-preview')) {
          if (BATCH.shown !== r) showFrame(r);
          r.b.R.querySelector('[data-session-preview]')?.click();
        }
      }
      if (b.classList.contains('bt-show')) showFrame(r);
    });
    render();
    window.__d2mBatch = { selection, confirmClears, classify, PROMPTS, waiting };
    setupWaiting(el);
    if (!BATCH.rows.length) q('#bt-links').focus();
  }
  function closeBatch() {
    if (BATCH.checking || BATCH.reading || BATCH.building) return;  // Back is off while a deck is being checked or built, or the rows are read (WR-04)
    if (BATCH.cancelConfirm) BATCH.cancelConfirm();  // an open Clear confirm counts as Cancel
    if (BATCH.shown) { if (BATCH.shown.frame) BATCH.shown.frame.style.cssText = FRAME_OFF; BATCH.shown = null; }  // the frames stay (Re-check, Show)
    if (BATCH.el) BATCH.el.remove();
    BATCH.el = null; P.hidden = false;  // the single-deck panel comes back as it was (its deck link is not touched)
    $('d2m-batch').focus();
  }
  async function readLinks(force) {
    if (!BATCH.el) return;
    const box = BATCH.el.querySelector('#bt-links'), msg = BATCH.el.querySelector('#bt-msg');
    const links = box.value.split('\n').map(x => x.trim()).filter(Boolean), list = links.join('\n');
    if (!force && list === BATCH.lastList) return;  // the list read last time: nothing to do
    if (BATCH.checking) { msg.textContent = 'Wait until the check ends, then read the decks again.'; return; }
    if (BATCH.building) { msg.textContent = 'Wait until the build ends, then read the decks again.'; return; }
    if (BATCH.reading) { BATCH.again = { force: !!(force || (BATCH.again && BATCH.again.force)) }; return; }  // read again once this read ends
    if (pcBusy()) return;
    if (!dropFiles()) { box.value = BATCH.text; return; }
    showBatchReport();
    BATCH.contTable = false;
    dropFrames();  // the rows are replaced: their frames go too (frame numbers start again; a later Check all makes new ones, WR-01)
    BATCH.text = box.value; BATCH.lastList = list;
    if (links.length < 2 || links.length > 5) { BATCH.rows = []; msg.textContent = 'Paste 2 to 5 deck links, one per line.'; render(); return; }
    const rows = links.map((url, i) => ({ k: i + 1, url, flags: [], reading: true, draft: null, choice: null, buildable: false }));
    BATCH.el.querySelector('#bt-linkbox').open = false;
    BATCH.rows = rows; BATCH.reading = true; BATCH.sel = 1; BATCH.el.querySelector('#bt-read').disabled = true;
    msg.textContent = `Reading ${rows.length} decks…`; render();
    try {
      await Promise.all(rows.map(r => readRow(r).catch(e => { r.flags.push(`can't read the deck: ${e.message}`); }).finally(() => { r.reading = false; })));
      markDuplicates(rows);
      rows.forEach(r => { r.buildable = !r.flags.length && /^\d{12}$/.test(r.sid || ''); r.choice = r.buildable && r.draft && draftChoices(r) ? 'skip' : null; });
      const n = rows.filter(r => r.buildable).length;
      if (BATCH.el && BATCH.rows === rows) BATCH.el.querySelector('#bt-msg').textContent = `${n} of ${rows.length} decks can be built.${n < rows.length ? ' The others are flagged in red.' : ''}`;
    } finally {
      BATCH.reading = false;
      if (BATCH.el) { BATCH.el.querySelector('#bt-read').disabled = false; render(); }
      const again = BATCH.again; BATCH.again = null;
      if (again) readLinks(again.force);
    }
  }
  // one row: GETs only (the deck export, the session's details); the deck's plan is kept for the draft look-up and never changed
  async function readRow(row) {
    try { deckIdOf(row.url); } catch (e) { row.flags.push('not a Google Slides link'); return; }
    let slides;
    try { slides = await readDeck(row.url); } catch (e) { row.flags.push(`can't read the deck: ${e.message}`); return; }
    const pl = plan(slides);
    row.pl = pl; row.name = slides.title || ''; row.sid = String(pl.metasessionId || '').trim();
    row.slides = pl.items.filter(i => i.kind === 's').length; row.questions = questionCount(pl.items.filter(i => i.kind === 'q'));
    if (!/^\d{12}$/.test(row.sid)) { row.flags.push('no session ID on the title slide'); return; }
    // grade / term: a failed read shows "?" and does not flag the row (the deck's Dry run will show the problem)
    try { const a = (await api(`/session-metadata?session_id=${row.sid}`)).adminMetadata || {}; row.gradeTerm = a.grade != null && a.grade !== '' ? `${a.grade} / ${a.term ?? '?'}` : '?'; }
    catch (e) { row.gradeTerm = '?'; }
    row.draft = await draftMatch(row.sid, pl, row.url);
    row.waiting = ['built','part-built'].includes(row.draft?.kind) && isWaiting(runsGet()[row.sid]);
  }
  // every row that shares its session ID with another row is flagged (all of them, not only the later ones)
  function markDuplicates(rows) {
    const by = new Map();
    for (const r of rows) if (/^\d{12}$/.test(r.sid || '')) { if (!by.has(r.sid)) by.set(r.sid, []); by.get(r.sid).push(r); }
    for (const list of by.values()) if (list.length > 1) list.forEach(r => r.flags.push('session ID used by another row'));
  }
  // The session's draft and whether it was built from this deck (D-11), with the same rule as run() (read only; run() is not
  // changed): a question's ID is its deck ID, else the ID this browser remembers for its temporary ID, else its 12-digit
  // temporary ID if QMS already has it. From this deck = no new question left (or, v1.37.4, some of the deck's questions already in it), no more slides than the deck, no question that
  // isn't in the deck. Known difference: run() also leaves out questions it finds blocked during the run (not in QMS / wrong
  // subject), which only the run itself knows. Build checks again before it changes anything, so this is never unsafe.
  async function draftMatch(sid, pl, url) {
    let s;
    try { s = await getSession(sid); } catch (e) { return e.status === 404 ? { kind: 'none' } : { kind: 'unknown', error: e.message }; }
    const items = (s && s.items) || [];
    if (!items.length) return { kind: 'none' };  // run() treats an empty draft as a new one
    let mem = {}; try { mem = JSON.parse(localStorage.getItem(`d2m-ids:${sid}:${deckIdOf(url)}`) || '{}') || {}; } catch (e) { mem = {}; }
    mem = rememberedIds(mem, pl.items);
    const qs = pl.items.filter(i => i.kind === 'q'), sl = pl.items.filter(i => i.kind === 's');
    const ids = [];  // a copy: the plan's questions are never changed here
    for (const q of qs) {
      let id = q.id || (q.tmp && mem[q.tmp] && mem[q.tmp].id) || null;
      if (!id && q.tmp && /^\d{12}$/.test(q.tmp)) { const pq = await api(`/fetch-parent-question/${q.tmp}`, undefined, QAT).catch(() => null); if (pq && pq.section_id) id = q.tmp; }
      ids.push(...(id ? qEntries({ ...q, id }).map(e => normQ(e.questionId)) : [null]));
    }
    const newCount = ids.filter(x => !x).length, deckQs = ids.filter(Boolean), deckSet = new Set(deckQs);
    const inSess = new Set(items.filter(x => x.kind !== 'slide').map(x => normQ(x.questionId)));
    const slidesIn = items.filter(x => x.kind === 'slide').length, foreign = [...inSess].filter(id => id && !deckSet.has(id));
    const qIn = deckQs.filter(id => inSess.has(id)).length;
    const fromDeck = (newCount === 0 || qIn > 0) && slidesIn <= sl.length && !foreign.length;
    return { kind: fromDeck ? (!newCount && qIn === deckQs.length && slidesIn === sl.length ? 'built' : 'part-built') : 'other',
      slidesIn, slides: sl.length, qIn, qs: deckQs.length, news: newCount, items: items.length, status: s.status || '', by: s.updatedBy || s.createdBy || '', updatedAt: s.updatedAt || '' };
  }
  const draftText = d => !d ? '' : (d.kind === 'none' ? 'Draft: none' : d.kind === 'unknown' ? 'Draft: couldn\'t look it up'
    : d.kind === 'other' ? `Draft: from something else (${d.items} items)` : `Draft: ${d.kind} ${d.slidesIn}/${d.slides} slides, ${d.qIn}/${d.qs} questions${d.news ? `, ${d.news} new` : ''}`)
    + (d.status === 'exported' ? ' · exported' : '');
  // D-12: what can be done with each draft; Skip is always the first and the default
  const CHOICES = { 'part-built': ['skip', 'continue', 'clear'], built: ['skip', 'continue', 'clear'], other: ['skip', 'clear'], unknown: ['skip'] };
  const CHOICE_LABEL = { skip: 'Skip', continue: 'Continue', clear: 'Clear &amp; rebuild' };
  function render() {
    if (!BATCH.el) return;
    BATCH.el.querySelector('#bt-gfx').hidden = BATCH.building;
    const rows = BATCH.rows, sel = (rows.find(r => r.k === BATCH.sel) || rows[0] || {}).k;
    BATCH.el.querySelector('#bt-cols').hidden = !rows.length;
    // every deck's pane is drawn; only the picked one is shown
    BATCH.el.querySelector('#bt-table').innerHTML = rows.map(r => `<section data-k="${r.k}" aria-label="${gfxAttr(r.name || r.url)}"${r.k === sel ? '' : ' hidden'}>
      <div class="bt-name"><h2>${r.reading ? 'Reading…' : esc(r.name || 'Deck ' + r.k)}</h2>${r.flags.map(f => `<span class="bt-flag">${esc(f)}</span>`).join('')}</div>
      <div class="bt-facts">${r.sid ? `<span>Session <span class="bt-sid mono">${esc(r.sid)}</span></span>` : '<span class="bt-sid"></span>'}${r.gradeTerm ? `<span>Grade / term <span class="bt-gt">${esc(r.gradeTerm)}</span></span>` : ''}${r.slides != null ? `<span><span class="bt-slides">${r.slides}</span> slides</span>` : ''}${r.questions != null ? `<span><span class="bt-qs">${r.questions}</span> questions</span>` : ''}
        ${r.draft ? `<span class="bt-draft">${esc(draftText(r.draft))}</span>` : ''}${/^https:\/\/docs\.google\.com\//.test(r.url) ? `<a href="${gfxAttr(r.url)}" target="_blank" rel="noopener">Open deck</a>` : `<span class="mono">${esc(r.url)}</span>`}</div>
      ${r.waiting ? '<div class="bt-amber">Waiting for Graphic. Finish it with Continue batch below.</div>' : ''}
      ${stepsBar(r)}<div class="bt-build">${buildCell(r)}</div>
      ${r.choice ? `<label class="bt-choice-cell">${canLocal() ? 'Build all in the Session tool:' : 'When building:'} <select class="bt-choice"${BATCH.building && !r.rechecked ? ' disabled' : ''}>${draftChoices(r).map(c => `<option value="${c}"${c === r.choice ? ' selected' : ''}>${CHOICE_LABEL[c]}</option>`).join('')}</select></label>` : ''}
      <div class="bt-check">${checkCell(r)}</div></section>`).join('');
    for (const r of rows) if (r.folds?.log) fillLog(r);
    renderList();
    const any = BATCH.checking > 0, q = s => BATCH.el.querySelector(s);
    continueControls();
    q('#bt-check').title = BATCH.contTable ? CONT_TABLE : 'Dry run every deck that can be built, all at once. Nothing is changed.';
    q('#bt-check').disabled = BATCH.contTable || any || BATCH.reading || BATCH.building || !BATCH.rows.some(r => r.buildable);
    q('#bt-back').disabled = any || BATCH.reading || BATCH.building;
    q('#bt-back').title = BATCH.building ? 'Wait until the build ends.' : BACK_TIP;
    q('#bt-read').disabled = any || BATCH.reading || BATCH.building;
    const g = buildGate(); q('#bt-build').disabled = !g.ok; q('#bt-build').title = g.why;
    const gl = buildGate(true); q('#bt-build-local').disabled = !gl.ok; q('#bt-build-local').title = gl.why;
    renderFiles();
    q('#bt-stopall').hidden = !BATCH.building; q('#bt-keep').hidden = !BATCH.building;
    q('#bt-links').readOnly = BATCH.building;
    renderAttn();
  }
  // The deck list on the left: each deck's state in a few words, and how far its build is
  function cardState(r) {
    const b = r.b, checking = r.checking || r.reading;
    if (b && !checking && !(b.state === 'ended' && r.rechecked)) return [b.status || '', b.cls || 'off'];
    if (r.reading) return ['Reading…', 'off'];
    if (r.flags.length) return ["Can't be built", 'stopped'];
    const n = issueRows(r).length;  // the same count as the deck's own list
    return r.status === 'Issues' ? [n ? `${n} issue${n === 1 ? '' : 's'}` : 'Issues', 'wait'] : [r.status || 'Not checked', /^Ready/.test(r.status || '') ? 'done' : 'off'];
  }
  const stagesOf = r => r.b?.local ? STAGES.filter(([k]) => ['read', 'check', 'qms', 'slides', 'validate'].includes(k)) : STAGES;
  const stageAt = r => !r.b || ['done', 'local'].includes(r.b.end) ? (r.b ? stagesOf(r).length : 0) : stagesOf(r).findIndex(([k]) => k === r.b.stage);
  function renderList() {
    const nav = BATCH.el && BATCH.el.querySelector('#bt-list'); if (!nav) return;
    const rows = BATCH.rows, sel = (rows.find(r => r.k === BATCH.sel) || rows[0] || {}).k;
    // the buttons stay the same elements, so a click is not lost when a status changes under the pointer
    if (nav.children.length !== rows.length) nav.innerHTML = rows.map(r => `<button data-pick="${r.k}"></button>`).join('');
    rows.forEach((r, i) => {
      const [text, cls] = cardState(r), el = nav.children[i], at = stageAt(r), d = r.b && r.b.state !== 'ended' ? String(r.b.detail || '') : '';
      const html = `<span class="bt-ch"><b>${esc(shortName(r))}</b><span class="bt-cs ${cls}">${esc(text)}</span></span><span class="bt-small">${esc(r.name || r.url)}</span>${d ? `<span class="bt-small">${esc(d)}</span>` : ''}`
        + (r.b && r.b.facts && at > 0 ? `<span class="bt-pr"><i style="width:${Math.round(at / stagesOf(r).length * 100)}%"></i></span>` : '');
      if (el._html !== html) { el._html = html; el.innerHTML = html; }
      el.dataset.pick = r.k;
      if (r.k === sel) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
    });
  }
  function stepsBar(r) {
    const at = stageAt(r);
    return !r.b || !r.b.facts ? '' : `<ol class="bt-steps">${stagesOf(r).map(([, t], i) => `<li class="${i < at ? 'd' : i === at ? 'o' : ''}">${t}</li>`).join('')}</ol>`;
  }
  // the deck's own log, read from its frame while it is folded open
  function fillLog(r) {
    const box = BATCH.el && BATCH.el.querySelector(`#bt-table [data-k="${r.k}"] .bt-log`); if (!box || !r.folds?.log) return;
    let lines = []; try { const R = r.frame?.contentDocument?.getElementById('d2m-host')?.shadowRoot; if (R) lines = readResult(r, R).lines; } catch (e) {}
    if (!lines.length) lines = r.result?.lines || [];
    box.innerHTML = lines.map(l => `<div class="${l.kind}">${esc(l.text)}</div>`).join('') || 'Nothing yet.';
  }
  function checkCell(r) {
    if (r.reading) return '';
    if (r.continuing && !r.graphic && r.b?.state === 'ended') return '';
    const cls = /^Ready/.test(r.status || '') ? 'ready' : r.status === 'Issues' ? 'issues' : 'busy';
    const st = r.status ? `<div class="bt-status ${cls}">${esc(r.status)}</div>` : '';
    const shown = BATCH.shown === r, framed = !!(r.frame && r.frame.isConnected);
    const show = framed ? `<button class="bt-show" title="Show or hide this deck's own panel">${shown ? 'Hide' : 'Show'}</button>` : '';
    if (r.continuing) return st + (r.graphic ? graphicItems(r.graphic) : '') + (show ? `<div class="bt-acts">${show}</div>` : '') + logFold(r);
    const tick = r.status === 'Issues' && r.buildable ? `<label class="bt-anyway-l"><input type="checkbox" class="bt-anyway"${r.anyway ? ' checked' : ''}${BATCH.building && !r.rechecked ? ' disabled' : ''}> build anyway</label>` : '';
    const acts = `<div class="bt-acts"><button class="bt-recheck"${canRecheck(r) ? '' : ' disabled'} title="Read this deck again and Dry run only this deck">Re-check</button>${canJoin(r) ? '<button class="bt-join" title="Build this deck in the running batch. Its live steps wait for your OK as usual.">Build now</button>' : ''}${show}${tick}</div>`;
    return st + acts + issueList(r) + noteList(r) + (r.result ? logFold(r) : '');
  }
  // every issue in full, by slide, with what to do (the writer's report and the check's errors)
  function issueRows(r) {
    const rep = r.result?.report || [], errs = (r.result?.lines || []).filter(l => l.kind === 'err').map(l => l.text);
    const row = (slide, what, fix, kind) => `<div class="bt-issue ${kind}"><b>${slide ? `Slide ${esc(slide)}:` : 'Whole deck:'}</b> <span>${esc(what)}${fix ? `<span class="bt-fix">${esc(fix)}</span>` : ''}</span></div>`;
    const list = rep.slice().sort((a, b) => (parseInt(a.slide, 10) || 1e6) - (parseInt(b.slide, 10) || 1e6)).map(x => row(x.slide, x.what, x.fix, ''))
      .concat(errs.map(t => { const m = /^Slide (\d+):\s*(.*)$/is.exec(t); return row(m?.[1], m ? m[2] : t, '', 'err'); }));
    if (r.status === 'Issues' && r.result?.timedOut) list.push(row('', `Didn't finish in ${LIMIT_MIN} minutes`, '', 'err'));
    else if (r.status === 'Issues' && r.result && !r.result.finished) list.push(row('', "Didn't finish", '', 'err'));
    if (!list.length) list.push(...(r.issues || []).map(t => `<div class="bt-issue err"><span>${esc(t)}</span></div>`));
    return list;
  }
  function issueList(r) {
    const list = issueRows(r);
    return list.length ? `<h3>${list.length} issue${list.length === 1 ? '' : 's'}</h3>${list.join('')}` : '';
  }
  function noteList(r) {
    const notes = (r.result?.lines || []).filter(l => l.kind === 'warn' && !l.box).map(l => l.text)
      .filter(t => !(r.result.report || []).some(x => t.replace(/^Slide \d+:\s*/i, '').startsWith(x.what)));
    const passed = (r.result?.lines || []).filter(l => l.kind === 'ok').map(l => l.text), ul = a => `<ul>${a.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    return (notes.length ? `<details class="bt-notes" data-fold="notes"${r.folds?.notes === false ? '' : ' open'}><summary>Notes (${notes.length})</summary>${ul(notes)}</details>` : '')
      + (passed.length ? `<details data-fold="passed"${r.folds?.passed ? ' open' : ''}><summary>Passing checks (${passed.length})</summary>${ul(passed)}</details>` : '');
  }
  const logFold = r => `<details data-fold="log"${r.folds?.log ? ' open' : ''}><summary>Full log</summary><div class="bt-log" tabindex="0" aria-label="Full log"></div></details>`;
  // D-14/D-15: one confirm for every session to be cleared, each with its deck name and draft, and the last 4 digits of each.
  // Resolves true only when every box matches and the button is pressed; Cancel (or Back) resolves false. It never clears
  // anything itself: Phase 3 wires the true result to the real clear.
  async function confirmClears(entries) {
    const all = Array.isArray(entries) ? entries : [];
    const list = all.filter(e => e && /^\d{12}$/.test(String(e.sid || '')));
    const el = BATCH.el;
    if (!el || !list.length) return false;
    // true must mean every row given was shown and confirmed: a row with no 12-digit session ID, or a session twice, refuses all
    if (list.length !== all.length || new Set(list.map(e => String(e.sid))).size !== list.length) {
      const bad = all.length - list.length;
      el.querySelector('#bt-msg').textContent = bad ? `Nothing to confirm: ${bad} of the ${all.length} rows to clear ${bad > 1 ? 'have' : 'has'} no 12-digit session ID.` : 'Nothing to confirm: the same session ID is in more than one row to clear.';
      return false;
    }
    const old = el.querySelector('#bt-confirm'); if (old) { if (BATCH.cancelConfirm) BATCH.cancelConfirm(); else old.remove(); }
    let me = ''; try { me = ((await api('/auth/session')).user || {}).email || ''; } catch (e) {}
    if (BATCH.el !== el) return false;  // the batch page was closed or opened again meanwhile
    const box = document.createElement('div'); box.id = 'bt-confirm'; box.className = 'cf';
    box.innerHTML = `<b>Clear these drafts?</b><div>This would delete each session's draft in the Session tool, as its Clear Draft does. <b>It can't be undone.</b> Not touched: the questions in QMS, exported MT packages, and the question IDs this browser remembers.</div><div>Type the last 4 digits of each session ID to confirm.</div>`
      + (me ? '' : `<div class="warn">⚠ Couldn't check who you are signed in as, so a draft last changed by someone else is not pointed out below.</div>`);
    const fours = [];
    for (const e of list) {
      const sid = String(e.sid), d = e.draft || {}, nSl = d.slidesIn || 0, n = d.items || 0, by = d.by || '';
      const warns = [];
      if (d.status === 'exported') warns.push('This draft was <b>exported</b>. The exported MT package stays as it is, but the draft it was made from is lost.');
      if (by && me && by.toLowerCase() !== me.toLowerCase()) warns.push(`It was last changed by <b>${esc(by)}</b>, not you.`);
      const one = document.createElement('div'); one.className = 'one';
      one.innerHTML = `<div><b>${esc(e.name || '(no deck name)')}</b> · session <span class="mono">${esc(sid)}</span></div>
        <div>${n} item(s): ${nSl} slide(s), ${n - nSl} question(s) · ${esc(d.status || '?')}${by ? ` · last changed by ${esc(by)}` : ''}</div>
        ${warns.map(x => `<div class="warn">⚠ ${x}</div>`).join('')}`;
      const four = document.createElement('input'); four.className = 'bt-four'; four.placeholder = 'last 4 digits'; four.maxLength = 4; four.dataset.want = sid.slice(-4);
      one.appendChild(four); box.appendChild(one); fours.push(four);
    }
    const acts = document.createElement('div'); acts.className = 'acts';
    const cancel = btn('Cancel', null); cancel.id = 'bt-confirm-cancel';
    const go = btn(`Clear ${list.length} draft${list.length > 1 ? 's' : ''}`, null); go.id = 'bt-confirm-go';
    go.disabled = true; go.style.background = '#fee2e2'; go.style.color = '#b91c1c';
    const check = () => { go.disabled = !fours.every(f => f.value.trim() === f.dataset.want); };
    fours.forEach(f => { f.oninput = check; });
    acts.appendChild(cancel); acts.appendChild(go); box.appendChild(acts);
    const main = BATCH.el.querySelector('.main'); main.insertBefore(box, BATCH.el.querySelector('#bt-cols'));
    box.scrollIntoView({ block: 'nearest' });
    return new Promise(res => {
      const done = v => { box.remove(); BATCH.cancelConfirm = null; res(v); };
      BATCH.cancelConfirm = () => done(false);
      cancel.onclick = () => done(false);
      go.onclick = () => { if (!go.disabled) done(true); };
    });
  }
  function selection() {
    return BATCH.rows.map(r => ({ k: r.k, url: r.url, name: r.name || '', sid: r.sid || '', buildable: !!r.buildable, flags: [...r.flags], draft: r.draft ? { ...r.draft } : null, choice: r.choice ?? null,
      status: r.status || '', issues: [...(r.issues || [])], anyway: !!(r.anyway && r.status === 'Issues' && r.buildable) }));
  }

  /* ---------- Check all (D-10): each buildable deck dry-run at once by the unchanged engine in its own frame ---------- */
  // The frame address (gate result, 02-GATE-RESULT.md): a small JSON answer under the Session tool path, so the engine's host / path
  // check passes and no Session tool app starts in the frame (the app re-saves the last-active session every time it loads).
  const FRAME_SRC = '/session-authoring-tool/api/auth/session';
  // Pitfall 1: off-screen with a real size; a hidden frame must never get display none (Chrome stops laying it out)
  const FRAME_OFF = 'position:fixed;left:-3000px;top:0;width:1200px;height:900px;border:0';
  const FRAME_ON = 'position:fixed;left:0;right:0;bottom:0;width:100%;height:65vh;z-index:2147483647;border:2px solid #4f46e5;background:#fff';
  const btWait = ms => new Promise(r => setTimeout(r, ms));  // not sleep(): sleep() follows RUN.stop of this tab
  const FINISH_LINE = 'Dry run finished. Nothing was sent, published or added.';
  const LIMIT_MIN = 15;
  // The frames live in one box on the page body, outside the panel, so they outlive the batch page (Back, then Batch… again).
  // A frame is never moved after its src is set (moving reloads it).
  function dropFrames() {
    if (BATCH.framesEl) BATCH.framesEl.remove();
    BATCH.framesEl = null; BATCH.shown = null;
    for (const r of BATCH.rows) r.frame = null;
  }
  async function frameFor(row) {
    const old = row.frame;
    if (old && old.isConnected && old.contentDocument) return old;
    if (!BATCH.framesEl || !BATCH.framesEl.isConnected) { const box = document.createElement('div'); box.id = 'd2m-bt-frames'; document.body.appendChild(box); BATCH.framesEl = box; }
    const f = document.createElement('iframe');
    f.name = 'd2m-deck-' + row.k;  // before the src: the engine in the frame knows it is a batch frame by this name
    f.src = FRAME_SRC;
    f.style.cssText = FRAME_OFF;
    const loaded = new Promise(r => f.addEventListener('load', r, { once: true }));
    BATCH.framesEl.appendChild(f); row.frame = f; row.injectError = '';
    await Promise.race([loaded, btWait(60000)]);
    // The extension (plan 02-04): the background puts bridge.js and the engine into this frame only (by its name). Tampermonkey
    // starts the engine in a deck frame by itself, so nothing is asked then. A refusal is not thrown: waitEngine then gives up.
    if (!VIA_US && document.documentElement.dataset.d2mBridge) {
      try { const res = await bridgeCall('frame-inject', { name: f.name }, 30000); if (!res || !res.ok) row.injectError = String((res && res.error) || 'no answer'); }
      catch (e) { row.injectError = String((e && e.message) || e); }
    }
    return f;
  }
  // the frame's panel, once its engine has started (its Dry run button exists); null after 60 s
  async function waitEngine(f) {
    const t0 = Date.now();
    for (;;) {
      let R = null; try { const h = f.isConnected && f.contentDocument && f.contentDocument.getElementById('d2m-host'); R = h && h.shadowRoot; } catch (e) {}
      if (R && R.getElementById('d2m-dryrun')) return R;
      if (!f.isConnected || Date.now() - t0 > 60000) return null;
      await btWait(250);
    }
  }
  // the frame's own Dry run of the row's deck: the batch page clicks only Dry run (and Stop after the time limit)
  async function dryRunIn(row, R, limitMs = LIMIT_MIN * 60000) {
    const go = R.getElementById('d2m-dryrun'), stop = R.getElementById('d2m-stop');
    if (go.disabled) return { lines: [], report: [], finished: false, pill: '', refused: true };
    R.getElementById('d2m-url').value = row.url;
    go.click();
    const t0 = Date.now(); let timedOut = false;
    while (!stop.disabled && row.frame && row.frame.isConnected) {
      if (!timedOut && Date.now() - t0 > limitMs) { timedOut = true; stop.click(); }
      if (timedOut && Date.now() - t0 > limitMs + 60000) break;
      await btWait(500);
    }
    return { ...readResult(row, R), timedOut };
  }
  function readResult(row, R) {
    const lines = [...R.querySelectorAll('#d2m-log .d2m-line')].map(d => ({ kind: (/\b(err|warn|ok|h)\b/.exec(d.className) || [])[1] || '', text: d.textContent.replace(/\s+/g, ' ').trim(), box: !!d.querySelector('.d2m-cp') }));
    let report = [];
    try { const rep = row.frame.contentWindow.__d2mReport; report = Array.isArray(rep) ? rep.map(x => ({ slide: String(x.slide || ''), what: String(x.what || ''), fix: String(x.fix || '') })) : []; } catch (e) {}
    const pill = R.getElementById('d2m-ptxt') ? R.getElementById('d2m-ptxt').textContent : '';
    return { lines, report, finished: lines.some(l => l.text === FINISH_LINE), pill };
  }
  // D-05 / D-06: Issues = a report row, an error line, no finish line or a time-out; else Ready (warn lines are notes; the
  // writer's-report box is a warn line too and is not counted). The run's outcome and the status pill are not used.
  function verdict(res) {
    const errs = res.lines.filter(l => l.kind === 'err'), notes = res.lines.filter(l => l.kind === 'warn' && !l.box);
    const bad = res.report.length > 0 || errs.length > 0 || !res.finished || !!res.timedOut;
    return { status: bad ? 'Issues' : notes.length ? `Ready – ${notes.length} note${notes.length > 1 ? 's' : ''}` : 'Ready', errs, notes: notes.map(l => l.text) };
  }
  // D-08: one short line per problem with its slide numbers, from the frame's report rows
  const REASONS = [
    [/^A picture has no ID or link/i, () => 'picture with no ID or link'],
    [/^Picture IDs the Nagwa library lookup didn't find: (.*)$/i, m => `picture ID not found in the library (${m[1].slice(0, 40)})`],
    [/^New questions \(section (\d+)\): .*Preview found (\d+) of (\d+), (\d+) with errors/i, m => `Section ${m[1]}: Preview ${m[2]}/${m[3]}, ${m[4]} with errors`],
    [/^Updated questions \(section (\d+)\): .*Preview found (\d+) of (\d+), (\d+) with errors/i, m => `Section ${m[1]}: updated questions Preview ${m[2]}/${m[3]}, ${m[4]} with errors`],
    [/^Unknown tag (@\w+)/, m => `unknown tag ${m[1]}`],
    [/^Tag (\w+) written without its @/, m => `tag ${m[1]} written without its @`],
    [/^MMT check: (.*)$/i, m => `MMT check: ${m[1].replace(/^Slide \d+:\s*/i, '')}`],
    [/likely too long for one slide/i, () => 'text likely too long for one slide in the Session tool, the last lines may run off the bottom. Split or shorten it'],
    [/almost fills the slide/i, () => 'text almost fills the slide in the Session tool. Check the last line in preview'],
    [/audio_script/i, () => 'audio_script'],
    [/not found in QMS/i, () => 'question not found in QMS'],
    [/session will refuse it|blocked/i, () => 'question the session will refuse'],
  ];
  function summarise(report, errs, res) {
    const groups = new Map();
    for (const r of report) {
      let reason = '';
      for (const [re, f] of REASONS) { const m = re.exec(r.what); if (m) { reason = f(m); break; } }
      if (!reason) reason = r.what.replace(/^Slide \d+:\s*/i, '');  // in full: the cell wraps (v1.38.0)
      if (!groups.has(reason)) groups.set(reason, []);
      if (r.slide && !groups.get(reason).includes(r.slide)) groups.get(reason).push(r.slide);
    }
    const out = [...groups].map(([reason, sl]) => sl.length ? `${sl.length > 1 ? 'Slides' : 'Slide'} ${sl.sort((a, b) => a - b).join(', ')}: ${reason}`
      : /^Section \d+:/.test(reason) ? reason : `Whole deck: ${reason}`);
    if (errs.length) out.push(errs[0].text);
    if (res.timedOut) out.push(`Didn't finish in ${LIMIT_MIN} minutes`);
    else if (!res.finished) out.push('Didn\'t finish');
    return out;
  }
  // every buildable row at once (D-10); a flagged row is not checked (D-07)
  async function checkRows(list) {
    if (!BATCH.building) showBatchReport();
    for (const r of list) if (!r.buildable && !r.reading) { r.status = `Not checked${r.flags.length ? ': ' + r.flags.join('; ') : ''}`; r.issues = []; r.notes = []; r.anyway = false; }
    const todo = list.filter(r => r.buildable && !r.checking);
    for (const r of todo) Object.assign(r, { checking: true, status: 'Checking…', issues: [], notes: [], anyway: false, result: null, stale: false, rechecked: BATCH.building, b: BATCH.building ? r.b : null });  // a new check: Build all may build the row again (in a running batch its ended result stays until Build now)
    BATCH.checking += todo.length; render();
    await Promise.all(todo.map(r => checkOne(r)
      .catch(e => { r.status = 'Issues'; r.issues = [`The check failed: ${String(e && e.message || e).slice(0, 60)}`]; })
      .finally(() => { r.checking = false; BATCH.checking--; render(); })));
  }
  async function checkOne(r) {
    const f = await frameFor(r);
    const R = await waitEngine(f);
    if (!R) { r.status = 'Issues'; r.issues = [`the tool did not start in its frame${r.injectError ? ` (${r.injectError.slice(0, 60)})` : ''}`]; return; }
    const res = await dryRunIn(r, R);
    if (res.refused) { r.status = 'Issues'; r.issues = ['the frame was busy with another run']; return; }
    const v = verdict(res);
    r.result = res; r.status = v.status; r.notes = v.notes; r.issues = v.status === 'Issues' ? summarise(res.report, v.errs, res) : [];
  }
  // D-09: read that deck again, flag duplicates again over every row, then Dry run only that deck
  // v1.38.0: Check all does the same for every row. It used to run the Dry run only and keep the draft as first read, so a session
  // changed since then (built in the single-deck panel) was “not started” on every Build all (EG G9 T2 S03). The choice is kept.
  const canRecheck = r => !r.checking && !r.b?.remaking && !BATCH.reading && (!BATCH.building || (BATCH.build?.kind === 'build' && r.b?.state === 'ended' && !['done', 'local'].includes(r.b.end)));
  const recheck = r => refreshRows([r]);
  async function refreshRows(list) {
    if (pcBusy(list)) return;
    list = list.filter(canRecheck);
    if (!list.length || !dropFiles(list)) return;
    if (!BATCH.building) showBatchReport();
    for (const r of list) Object.assign(r, { flags: [], reading: true, draft: null, wanted: r.choice, choice: null, buildable: false, status: '', issues: [], notes: [], anyway: false, checking: true, rechecked: false });
    BATCH.checking += list.length; render();
    await Promise.all(list.map(r => readRow(r).catch(e => { r.flags.push(`can't read the deck: ${e.message}`); })
      .finally(() => { r.reading = false; r.checking = false; BATCH.checking--; })));
    for (const x of BATCH.rows) x.flags = x.flags.filter(f => f !== 'session ID used by another row');
    markDuplicates(BATCH.rows);
    for (const x of BATCH.rows) {
      x.buildable = !x.flags.length && /^\d{12}$/.test(x.sid || '');
      const ch = x.buildable && x.draft && draftChoices(x), was = x.choice || x.wanted;
      x.choice = ch ? (was && ch.includes(was) ? was : 'skip') : null;
      x.wanted = null;
    }
    render();
    await checkRows(list);
  }
  // D-02: one deck's own panel and full log on screen (one at a time); the frame only changes style, it is never moved
  function showFrame(r) {
    const f = r.frame; if (!f || !f.isConnected) return;
    if (BATCH.shown === r) { f.style.cssText = FRAME_OFF; BATCH.shown = null; }
    else { if (BATCH.shown && BATCH.shown.frame) BATCH.shown.frame.style.cssText = FRAME_OFF; f.style.cssText = FRAME_ON; BATCH.shown = r;
      const doc = f.contentDocument;
      if (doc?.body) {
        let back = doc.getElementById('d2m-frame-back');
        if (!back) {
          back = doc.createElement('button'); back.id = 'd2m-frame-back'; back.textContent = 'Back to batch';
          back.style.cssText = 'position:fixed;left:8px;top:8px;z-index:2147483647;padding:8px 12px;border:0;border-radius:8px;background:#4f46e5;color:white;font:600 14px system-ui;cursor:pointer';
          doc.body.appendChild(back);
        }
        back.onclick = () => { if (BATCH.shown === r) { showFrame(r); BATCH.el?.querySelector('[data-k="' + r.k + '"] .bt-show')?.focus(); } };
      } }
    render();
  }

  /* ---------- Build all (Phase 3) ---------- */
  // Every selected row (buildable, not on Skip) builds at once, each in its own deck frame running the unchanged engine
  // (BUILD-01). The batch page clicks the frame's hidden Build and answers its prompts from outside, by the label of the primary
  // button the frame shows (PROMPTS): the building steps are answered (D-01, D-11, D-12); each live step parks the deck until one
  // OK per step type releases every deck waiting there (BUILD-02, D-02, D-05); a Retry or a label it doesn't know Stops only that
  // deck (D-13, D-14). A deck's status is read from its frame (log lines, prompt, steps), never from the engine's run outcome.
  // One row per prompt label: [label, class, what]. auto = answered Continue; ok = waits for the OK of its type (send, publish,
  // graphic, export); wait = waits for Mohamed to publish in QMS; stop = Stops the deck (what = the reason); retry = an attempt()
  // failure. Anchored and case-sensitive: a label not in the table (a newer engine) Stops the deck (D-13).
  const PROMPTS = [
    [/^Continue: build anyway$/, 'auto', 'anyway'], [/^Continue: start$/, 'auto', 'start'], [/^Continue: continue this session$/, 'auto', 'continue'],
    [/^Continue: generate audio$/, 'auto'], [/^Continue: add sections$/, 'auto', 'sections'], [/^Continue: retry with session details$/, 'auto'],
    [/^Continue: build slides$/, 'auto'], [/^Continue: add questions$/, 'auto'], [/^Continue: save order & notes$/, 'auto'],
    [/^Continue: set the title$/, 'auto'], [/^Continue: write IDs into the deck$/, 'auto', 'needs:send'],
    [/^Continue: reserve IDs$/, 'ok', 'send'], [/^Continue: send \d+ to QMS$/, 'ok', 'send'],
    [/^Continue: move \d+ question\(s\)$/, 'ok', 'send'], [/^Continue: send \d+ update\(s\)$/, 'ok', 'send'],
    [/^Continue: publish it for me$/, 'ok', 'publish'], [/^Continue: send to Graphic$/, 'ok', 'graphic'], [/^Continue: export MT package$/, 'ok', 'export'],
    [/^Continue: make the package$/, 'ok', 'ids'],  // Build all on this PC
    [/^I published them, continue$/, 'wait', 'new'], [/^Check again$/, 'wait', 'new-again'],
    [/^I published the move, continue$/, 'wait', 'move'], [/^I published the updates, continue$/, 'wait', 'updates'],
    [/^Continue: fetch images$/, 'stop', 'sent to Graphic earlier: finish it with Continue batch.'],
    [/^Retry: (.+)$/, 'retry'],
  ];
  function classify(label) {
    for (const [re, cls, x] of PROMPTS) { const m = re.exec(label); if (m) return { cls, x, m, label }; }
    return { cls: 'unknown', label };
  }
  const OK_TYPES = ['send', 'publish', 'ids', 'graphic', 'export'];  // pipeline order
  const OK_NAME = { send: 'Send to QMS', publish: 'Publish', ids: 'New slide IDs', graphic: 'Send to Graphic', export: 'Export' };
  const OK_BTN = { send: 'Send to QMS', publish: 'Publish the jobs', ids: 'Take the IDs', graphic: 'Send to Graphic', export: 'Export MT packages' };
  const DONE_LINE = 'Export finished and published.';
  const GFX_LINE = /^Stopped before Export because some (images|questions) are waiting for Graphic\.$/;
  const BACK_TIP = 'Close the batch page and go back to the single-deck panel (the rows are kept)';
  // D-15: Build all needs every row to build to have a Check all / Re-check result: Ready, Ready – n notes, or Issues with build
  // anyway ticked. A row built in an earlier batch needs a new check first (its draft no longer matches its check).
  const checkedOk = r => !r.stale && (/^Ready/.test(r.status || '') || (r.status === 'Issues' && !!r.anyway));
  const builtHere = r => r.b?.end === 'local';  // built on this PC: it keeps its files until it is checked again
  function buildGate(local = false) {
    if (BATCH.contTable) return {ok:false, why:BATCH.building ? 'The batch is running.' : CONT_TABLE};
    if (BATCH.building) return { ok: false, why: 'The batch is building.' };
    if (BATCH.checking || BATCH.reading) return { ok: false, why: 'Wait until the check ends.' };
    const sel = selection().filter(e => e.buildable && (local ? !builtHere(BATCH.rows.find(r => r.k === e.k)) : e.choice !== 'skip'));
    if (!sel.length) return { ok: false, why: local ? BATCH.rows.some(builtHere) ? 'These decks are built. Re-check one to build it again.' : 'None of these decks can be built.' : 'No deck to build: every row is on Skip or can\'t be built.' };
    if (!sel.every(e => checkedOk(BATCH.rows.find(r => r.k === e.k)))) return { ok: false, why: local && sel.some(e => BATCH.rows.find(r => r.k === e.k).b) ? 'Re-check the deck(s) that stopped first.' : 'Check all first: every deck to build needs a Ready result, or Issues with build anyway ticked.' };
    if (local) return { ok: true, why: 'Make every deck\'s MT package and tutors\' PDF on this PC, all at once. No draft in the Session tool is opened, cleared or changed. Decks already built keep their files. To leave a deck out, stop it before you OK its IDs.' };
    return { ok: true, why: 'Build every deck that is not on Skip, all at once, each on its own session. Live steps wait for one OK per step type.' };
  }
  const nDecks = n => `${n} deck${n === 1 ? '' : 's'}`;
  // D-16 / D-18 / Pitfall 6 copy (UI-SPEC Row States, Copywriting)
  const DRIFT = 'draft changed since the check – Re-check';
  const CAME_BACK = 'draft came back after Clear. Clear it again with Clear draft…, then rebuild.';
  const CLEAR_SETTLE_MS = 5000;  // D-18: the short wait after the clears, before each cleared session is checked again
  const REPORT_KEY = 'd2m-batch-report';
  const REPORT_FIELDS = 'deck deck_link session_id grade_term status stopped_at reason graphic_done package_validation issues issue_text date_time'.split(' ');
  const REPORT_STATES = ['Exported', 'Built on this PC', 'Waiting for Graphic', 'Stopped', 'Skipped'], REPORT_MADE = ['Exported', 'Built on this PC'];
  function localMinute(time) {
    const d = new Date(time), pad = x => String(x).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function reportRow(r) {
    const b = r.b, grade = /^([^?]+) \/ ([^?]+)$/.exec(r.gradeTerm);
    const status = ({done:'Exported', local:'Built on this PC', graphic:'Waiting for Graphic', skipped:'Skipped'})[b.end] || 'Stopped';
    return {
      deck:r.name || '', deck_link:r.url, session_id:/^\d{12}$/.test(r.sid) ? r.sid : '',
      grade_term:grade ? 'Grade ' + grade[1] + ', Term ' + grade[2] : 'unknown', status,
      stopped_at:status === 'Stopped' ? b.status.replace(/^Stopped(?: at |: )/, '') : '',
      reason:b.reason || (REPORT_MADE.includes(status) ? '' : b.detail || ''), graphic_done:b.graphicDone || '',
      package_validation:b.validation || 'not exported', issues:b.count || '', issue_text:(b.issues || []).join(' | '),
      date_time:localMinute(b.endedAt)
    };
  }
  function readBatchReport() {
    try {
      const p = JSON.parse(localStorage.getItem(REPORT_KEY));
      if (p?.version !== 1 || !['build','continue'].includes(p.kind) || !Number.isSafeInteger(p.endedAt) ||
          !Number.isFinite(new Date(p.endedAt).getTime()) || !Array.isArray(p.rows) || !p.rows.length) return;
      if (p.rows.every(r => r && REPORT_FIELDS.every(k => typeof r[k] === 'string') && REPORT_STATES.includes(r.status) &&
          /^(\d{12})?$/.test(r.session_id) && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(r.date_time) &&
          (REPORT_MADE.includes(r.status) ? ['VALID','VALID, API checks not run','INVALID','not checked'].includes(r.package_validation) :
           r.package_validation === 'not exported') &&
          (r.package_validation === 'INVALID' ? /^\d+$/.test(r.issues) : r.issues === (r.package_validation.startsWith('VALID') ? '0' : '')))) return p;
    } catch (_) { /* Storage may be unavailable. */ }
  }
  function reportSummary(rows) {
    const notes = [['INVALID','package INVALID'],['not checked','package not checked'],['VALID, API checks not run','with API checks not run']]
      .map(([value,label]) => [rows.filter(r => r.package_validation === value).length,label])
      .filter(([n]) => n).map(([n,label]) => n + ' ' + label);
    return REPORT_STATES.map(status => {
      const n = rows.filter(r => r.status === status).length;
      const name = status[0].toLowerCase() + status.slice(1);
      return n ? n + ' ' + name + (REPORT_MADE.includes(status) && notes.length ? ' (' + notes.join(', ') + ')' : '') : '';
    }).filter(Boolean).join(', ') + '.';
  }
  function reportCsv(rows) {
    const quote = value => '"' + value.replace(/^(?=\s*[=+@-])/, "'").replace(/"/g,'""') + '"';
    return '\uFEFF' + [REPORT_FIELDS, ...rows.map(r => REPORT_FIELDS.map(k => r[k]))].map(row => row.map(quote).join(',')).join('\r\n');
  }
  function showBatchReport(current = false) {
    const bar = BATCH.el?.querySelector('#bt-report');
    if (!bar) return;
    if (!current && !BATCH.unsaved) BATCH.report = readBatchReport() || BATCH.report;
    const p = BATCH.report;
    if (!p) return;
    const date = new Date(p.endedAt), minute = localMinute(p.endedAt);
    const stamp = date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) + ' ' + minute.slice(-5);
    bar.hidden = false;
    bar.textContent = (current ? '' : 'Last batch report, ' + stamp + ': ') + reportSummary(p.rows)
      + (BATCH.unsaved ? " This report couldn't be kept in this browser. Download it now." : '');
    const link = document.createElement('a');
    link.download = 'batch_report_' + minute.replace(' ','_').replace(':','') + '.csv';
    link.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(reportCsv(p.rows));
    link.textContent = 'Download report (CSV)';
    bar.append(link);
  }
  function completeReport(kind, rows) {
    BATCH.report = {version:1, kind, endedAt:Date.now(), rows:rows.map(reportRow)};
    BATCH.unsaved = false;
    try { localStorage.setItem(REPORT_KEY, JSON.stringify(BATCH.report)); }
    catch (_) { BATCH.unsaved = true; }
    showBatchReport(true);
  }
  const notStarted = (r, detail) => { r.b = { state: 'ended', end: 'not-started', endedAt:Date.now(), status: 'Stopped: not started', cls: 'stopped', detail }; };
  // Press Build all (UI-SPEC Interaction Contract): D-15 gate → D-16 re-read of every selected draft → Pitfall 6 guard → the one
  // Clear confirm (Cancel: nothing starts) → the Clear rows cleared one after another (D-17) → a short wait and the 404 check of
  // every cleared session (D-18) → every remaining deck starts together. The page's only POST is the confirmed delete.
  // Build all on this PC: the helper is asked once, before any deck starts
  async function buildAllLocal() {
    if (BATCH.asking || !buildGate(true).ok || pcBusy()) return;
    BATCH.asking = true;
    const why = await window.D2MLocal.status().then(helperProblem, e => String((e && e.message) || e)).finally(() => { BATCH.asking = false; });
    if (!BATCH.el) return;
    if (why) BATCH.el.querySelector('#bt-msg').textContent = `${why} Nothing was started. Start the helper, then press the button again.`;
    else buildAll(false, true);
  }
  async function buildAll(continuing = false, local = false) {
    if (!BATCH.el || BATCH.building || (!continuing && !buildGate(local).ok) || pcBusy()) return;
    const stay = r => local && builtHere(r); if (!dropFiles(BATCH.rows.filter(r => !stay(r)))) return;
    RUN.stop = false;  // as openBatch: a Stop pressed earlier in this tab would make the page's reads fail
    const skip = r => !local && r.choice === 'skip', todo = BATCH.rows.filter(r => r.buildable && !skip(r) && !stay(r)), skipped = BATCH.rows.filter(r => r.buildable && skip(r));
    showBatchReport();
    BATCH.building = true; BATCH.build = { kind: continuing ? 'continue' : 'build', local, grants: new Map(), okd: {}, open: {}, releasing: {}, titleWas: document.title, alerts: [], waitList: [], joined: [] };
    const Audio = window.AudioContext || window.webkitAudioContext;
    try { if (Audio) BATCH.build.audio = new Audio(); } catch (_) { /* sound is optional */ }
    for (const r of BATCH.rows) if (!stay(r)) r.b = null;
    for (const r of skipped) r.b = { state: 'ended', end: 'skipped', endedAt:Date.now(), status: 'Skipped', cls: 'off', detail: '' };
    for (const r of todo) r.b = { local, facts: checkFacts(r), state: 'starting', status: 'Starting…', cls: 'run', detail: '' };
    BATCH.el.querySelector('#bt-msg').textContent = local ? 'Starting…' : 'Checking the drafts again…';
    render();
    let cancelled = false;
    try {
      if (continuing) {
        await Promise.all(todo.map(r => {
          const stopped = new Promise(resolve => { r.b.cancelCheck = resolve; });
          return Promise.race([continueOne(r), stopped]);
        }));
        return;
      }
      cancelled = !await startRows(todo);
      // a stopped deck checked again and put back with Build now belongs to this batch: it ends when that deck has ended too
      while (BATCH.build.joined.length) await BATCH.build.joined.shift();
    } catch (e) {
      for (const r of todo) if (canStop(r.b)) endDeck(r, { end: 'stopped', status: 'Stopped at start', cls: 'stopped', detail: String((e && e.message) || e) });
    } finally {
      BATCH.building = false;
      document.title = BATCH.build.titleWas;
      try { BATCH.build.audio?.close?.()?.catch?.(() => {}); } catch (_) { /* already closed */ }
      BATCH.build.audio = null;
      if (cancelled) {
        // Cancel: nothing was cleared or started. The Not started rows keep their reason; a drifted one needs a Re-check.
        for (const r of BATCH.rows) if (!(r.b && r.b.end === 'not-started')) r.b = null; else if (r.b.detail === DRIFT) r.stale = true;
        if (BATCH.el) BATCH.el.querySelector('#bt-msg').textContent = 'Nothing was cleared or started.';
        render();
      } else {
        for (const r of todo) if (!r.rechecked) r.stale = true;  // UI-SPEC Open Item 6: Build all again needs a new Check all / Re-check
        for (const r of BATCH.rows) if (!r.b) notStarted(r, "can't be built: " + r.flags.join('; '));
        completeReport(BATCH.build.kind, BATCH.rows);
        refreshWaiting(true);
        if (BATCH.el) BATCH.el.querySelector('#bt-msg').textContent = 'Batch ended.';
        barrier();
      }
    }
  }
  // Build all's start for the rows given (also one deck put back with Build now). False: the Clear confirm was cancelled.
  const driveAll = rows => Promise.all(rows.map(r => driveDeck(r).catch(e => endDeck(r, { end: 'stopped', status: `Stopped at ${r.b.step || 'start'}`, cls: 'stopped', detail: String((e && e.message) || e) }))));
  async function startRows(todo) {
      if (BATCH.build.local) { barrier(); await driveAll(todo); return true; }  // no draft is touched: nothing to compare or clear
      // D-16: GETs only; a row whose draft is not the one its check saw is not started (the others go ahead)
      await Promise.all(todo.map(async r => {
        const d = await draftMatch(r.sid, r.pl, r.url).catch(e => ({ kind: 'unknown', error: e.message }));
        if (!canStop(r.b)) return;
        const was = r.draft || {};
        if (d.kind === 'unknown' || ['kind', 'slidesIn', 'qIn', 'items'].some(k => d[k] !== was[k])) notStarted(r, DRIFT);
      }));
      // Pitfall 6: this tab's own Session tool app may save its copy of the session it has open
      const open = openSessionId();
      for (const r of todo) if (open && canStop(r.b) && r.sid === open)
        notStarted(r, `this tab has session …${r.sid.slice(-4)} open in the Session tool: open another session, reload, then Build all`);
      render();
      const clears = todo.filter(r => canStop(r.b) && r.choice === 'clear');
      if (clears.length) {
        const sel = selection();
        if (!await confirmClears(clears.map(r => sel.find(e => e.k === r.k)))) return false;
        // D-17: one after another, never at once; a failed clear Stops only its deck
        for (const r of clears) {
          if (!canStop(r.b)) continue;
          Object.assign(r.b, { state: 'clearing', status: 'Clearing…', cls: 'run', detail: '', step: 'Clear' });
          render();
          try { await clearOne(r); r.b.cleared = true; }
          catch (e) {
            if (r.b.state === 'clearing') endDeck(r, { end: 'stopped', status: 'Stopped at Clear', cls: 'stopped', detail: `${String((e && e.message) || e).replace(/[.\s]+$/, '')}. The other decks still start.` });
            continue;
          }
          if (r.b.state === 'clearing') Object.assign(r.b, { state: 'starting', status: 'Starting…', cls: 'run', step: null });
          render();
        }
        // D-18 (no reload): after a short wait every cleared session must still answer 404 before its deck starts
        const cleared = clears.filter(r => r.b.cleared && canStop(r.b));
        if (cleared.length) {
          await btWait(CLEAR_SETTLE_MS);
          for (const r of cleared) {
            if (!canStop(r.b)) continue;
            const gone = await goneNow(r.sid).catch(e => e);
            if (gone !== true && canStop(r.b)) endDeck(r, { end: 'stopped', status: 'Stopped at start', cls: 'stopped', detail: gone === false ? CAME_BACK : String((gone && gone.message) || gone) });
          }
        }
      }
      const go = todo.filter(r => canStop(r.b));
      barrier();
      await driveAll(go);
      return true;
  }
  const canJoin = r => BATCH.building && !!r.rechecked && !r.checking && r.b?.state === 'ended' && r.buildable && (BATCH.build.local || r.choice !== 'skip') && checkedOk(r);
  function joinBatch(r) {
    const B = BATCH.build;
    if (!canJoin(r)) return;
    const before = r.b;
    r.rechecked = false;
    B.grants.delete(r.k);  // an OK given before it stopped doesn't cover this run
    for (const t of OK_TYPES) B.okd[t]?.delete(r.k);
    r.b = { local: B.local, facts: checkFacts(r), state: 'starting', status: 'Starting…', cls: 'run', detail: '' };
    barrier();
    B.joined.push(startRows([r]).then(started => {
      if (!started && canStop(r.b)) { r.b = before; r.rechecked = true; barrier(); }  // Clear cancelled: nothing changed
    }).catch(e => endDeck(r, { end: 'stopped', status: 'Stopped at start', cls: 'stopped', detail: String((e && e.message) || e) })));
  }
  // D-17: the first half of single-deck Clear draft (doClear): delete, the 404 check, the cleared run record. Not the after-clear
  // note and not the reload (D-18); the question IDs this browser remembers are kept.
  async function clearOne(r) {
    await api('/new-session/delete', { sessionId: r.sid });
    if (!await goneNow(r.sid)) throw new Error(`the Session tool still has a draft for ${r.sid} after Clear`);
    runSave(r.sid, { cleared: true, exported: false, stage: null, outcome: 'cleared', graphicSent: null, graphicFetched: null, graphicSlides: null, deck: r.url });
  }
  async function goneNow(sid) {
    try { await getSession(sid); return false; } catch (e) { if (e.status === 404) return true; throw e; }
  }
  // D-18 in a deck cleared by this batch: before 'start' the session must still answer 404; before 'add sections' (run() has
  // opened it by then: RESEARCH Pitfall 4) it must hold no item and no section the deck doesn't add. Else the deck Stops.
  async function clearedCheck(r, x, p) {
    const b = r.b, step = x === 'start' ? 'start' : 'add sections';
    let fine = false, why = CAME_BACK;
    try {
      if (x === 'start') fine = await goneNow(r.sid);
      else {
        const s = await getSession(r.sid), mine = new Set(((r.pl && r.pl.sections) || []).map(t => String(t.sectionId)));
        fine = !((s && s.items) || []).length && ((s && s.sections) || []).every(t => mine.has(String(t.sectionId)));
      }
    } catch (e) { why = `couldn't check that the draft stayed cleared: ${String((e && e.message) || e).replace(/[.\s]+$/, '')}.`; }
    if (!canStop(b) || b.seen !== p) return;  // stopped meanwhile, or the frame moved on
    if (!fine) return stopDeck(r, step, why);
    if (primaryOf(b.R) === p) p.click();
  }
  const hasGrant = (r, t) => { const g = BATCH.build && BATCH.build.grants.get(r.k); return !!(g && g.has(t)); };
  const primaryOf = R => [...R.querySelectorAll('#d2m-actions .d2m-btn.primary')].filter(x => !/^Save /.test(x.textContent)).pop() || null;  // ask() appends it last; a Save button is no question
  const pcOf = b => { try { return (b?.local && b.state === 'ended' && b.f?.isConnected && b.f.contentWindow.__d2mPc) || null; } catch (e) { return null; } };  // the slides of a finished deck, to edit
  const localOf = b => { try { return b.f?.contentWindow?.__d2mLocal || null; } catch (e) { return null; } };  // what a build on this PC says of itself (tellBatch)
  const AGAIN = 'Fix the cause, then Re-check and build it again: the IDs it already has stay the same.';
  // one deck: its frame's Build, then every prompt answered, parked or stopped until the frame's run ends
  async function driveDeck(r) {
    const b = r.b;
    const f = await frameFor(r);
    if (!canStop(b)) return;
    const R = await waitEngine(f);
    if (!canStop(b)) return;
    if (!R) return endDeck(r, { end: 'stopped', status: 'Stopped at start', cls: 'stopped', detail: `the tool did not start in its frame${r.injectError ? ` (${r.injectError})` : ''}` });
    const go = R.getElementById(b.local ? 'd2m-local' : 'd2m-build'), stop = R.getElementById('d2m-stop');
    if (b.local && go.hidden) return endDeck(r, { end: 'stopped', status: 'Stopped at start', cls: 'stopped', detail: 'the helper can\'t be reached from this deck\'s frame: reload the page' });
    if (R.getElementById('d2m-build').disabled || !stop.disabled) return endDeck(r, { end: 'stopped', status: 'Stopped at start', cls: 'stopped', detail: 'the frame was busy with another run' });
    // UI-SPEC safety rule: while the batch drives the frame, its own action row is hidden, so Show is read-only
    const st = f.contentDocument.createElement('style'); st.id = 'd2m-batch-drive'; st.textContent = '#d2m-actions{display:none!important}'; R.appendChild(st);
    Object.assign(b, { f, R, stop, seen: null, at: null, ran: false });
    R.getElementById('d2m-url').value = r.url;
    b.previousValidation = f.contentWindow.__d2m?.validation;
    b.onStop = () => { b.frameStopped = true; snapshotStop(r); };
    stop.addEventListener('click', b.onStop, true);
    return new Promise(resolve => {
      b.resolve = resolve;
      const tick = () => driveTick(r);
      b.mo = new f.contentWindow.MutationObserver(tick);  // the frame's DOM changes drive the batch (timers are throttled in hidden tabs)
      b.mo.observe(R, { childList: true, subtree: true, characterData: true });
      b.poll = setInterval(tick, 2000);  // safety net only
      go.click();
      tick();
    });
  }
  function driveTick(r) {
    const b = r.b; if (!b || b.state === 'ended' || !b.R) return;
    const R = b.R;
    if (!b.f.isConnected) return finishDeck(r);
    if (!b.stop.disabled) b.ran = true; else if (b.ran) return finishDeck(r);  // the run has ended
    const p = primaryOf(R);
    if (b.stopping) { if (p && p !== b.seen) { b.seen = p; clickStop(R); } return; }
    // the deck may name another session since its check: known before any ID is taken or question sent
    const mine = b.local && localOf(b)?.sid;
    if (mine && mine !== r.sid) return stopDeck(r, 'start', otherSession(r, mine));
    const stage = R.querySelector('#d2m-steps .step.on')?.dataset.k;
    if (stage !== b.stage) { b.stage = stage; barrier(); }
    // the frame's current prompt decides the state: a prompt answered elsewhere un-parks the deck
    if ((b.state === 'parked' || b.state === 'wait') && p !== b.at) { Object.assign(b, { state: 'building', at: null, type: null }); barrier(); }
    if (p && p !== b.seen) { b.seen = p; onPrompt(r, classify(p.textContent.trim()), p); }  // once per prompt element, never per label
    if ((b.state === 'starting' || b.state === 'building') && b.ran) {
      const cap = `${R.getElementById('d2m-cap1').textContent} ${R.getElementById('d2m-cap2').textContent}`.trim(), on = R.querySelector('#d2m-steps .step.on');
      Object.assign(b, { state: 'building', status: 'Building', cls: 'run', detail: cap || (on ? STAGE_NAME(on.dataset.k) : '') });
    }
    showRow(r);
  }
  const otherSession = (r, sid) => `the deck now names session ${sid ? '…' + sid.slice(-4) : '?'}, not …${String(r.sid).slice(-4)} from the check – Re-check`;
  function onPrompt(r, c, p) {
    const b = r.b, name = c.cls === 'ok' ? OK_NAME[c.x] : c.label.replace(/^(Continue|Retry): /, '');
    if (r.continuing) {
      if (c.x === 'anyway') return stopDeck(r, 'build anyway', 'MMT issues found. Finish it with Continue…, where you can choose build anyway.');
      if (c.x === 'graphic') return stopDeck(r, 'send to Graphic', 'this browser has no record that it was sent to Graphic. Nothing was sent.');
      if (c.label === 'Continue: fetch images') { b.step = 'fetch images'; p.click(); return; }
      if (c.x === 'start' && openSessionId() === r.sid) return stopDeck(r, 'start', continueRefusal(r));
    }
    if (c.cls === 'auto') {
      // D-10: the MMT checkpoint goes on for a Ready row or an Issues row with build anyway ticked
      if (c.x === 'anyway' && !(/^Ready/.test(r.status || '') || (r.status === 'Issues' && r.anyway))) return stopDeck(r, 'build anyway', 'MMT issues found: Re-check and tick build anyway.');
      if (!b.local && (c.x === 'start' || c.x === 'continue')) {
        // WR-04: the frame reads the session from the deck at build time; it must be the row's session (the one Check all read,
        // cleared, checked for duplicates and D-18), else the deck Stops before it opens anything
        const box = [...b.R.querySelectorAll('#d2m-log .d2m-cp')].pop()?.textContent || '';
        const m = (c.x === 'start' ? /open session (\d{12})\b/ : /found session (\d{12})\b/).exec(box);
        if (!m || m[1] !== r.sid) return stopDeck(r, name, otherSession(r, m && m[1]));
      }
      if (b.cleared && (c.x === 'start' || c.x === 'sections')) { b.step = name; clearedCheck(r, c.x, p); return; }  // D-18
      if (c.x === 'continue' && b.cleared) return stopDeck(r, 'continue this session', CAME_BACK);
      if (c.x === 'continue' && !r.continuing && r.choice !== 'continue') return stopDeck(r, 'continue this session', DRIFT);
      if (c.x === 'needs:send' && !hasGrant(r, 'send')) return stopDeck(r, 'write IDs into the deck', 'the new IDs came back without a Send to QMS OK' + (b.local ? '.' : ': finish it with Continue….'));  // D-04
      b.step = name; p.click(); return;
    }
    if (c.cls === 'ok') {
      b.step = name;
      if (c.x === 'export') { if (b.askedExport) BATCH.build.grants.get(r.k)?.delete('export'); b.askedExport = true; }  // asked again: a question fix is not finished; wait for a new OK
      if (c.x === 'ids' && b.approvedIds !== localOf(b)?.need) BATCH.build.grants.get(r.k)?.delete('ids');  // an OK is for the number it showed
      if (c.x === 'send') {
        const live = sendPrompt(b, c.label);
        if (!live || !live.n) return stopDeck(r, name, 'Cannot verify the Send count. Re-check the deck.');
        // A later prompt means the previous job finished. Reservation alone is not a send.
        if (b.send && !b.send.reserve) (b.sent ||= new Set()).add(b.send.section || b.send.kind);
        b.send = live;
        if (live.section) b.sendSection = live.section;
        if (b.approvedSends?.get(live.section || live.kind) !== live.n) BATCH.build.grants.get(r.k)?.delete('send');
      }
      if (hasGrant(r, c.x)) {
        const q = BATCH.build.releasing[c.x];
        if (!serialOK(c.x) || q?.active === r) { p.click(); return; }
        const pending = q || (BATCH.build.releasing[c.x] = { rows: [], lines: new Map() });
        pending.rows.push(r);
        pending.lines.set(r.k, `${shortName(r)}: ${sendOffer(b).text}`);
      }
      Object.assign(b, { state: 'parked', type: c.x, at: p }); barrier(); return;
    }
    if (c.cls === 'wait') return publishWait(r, c.x, p);
    if (c.cls === 'stop') return stopDeck(r, name, c.x);
    if (c.cls === 'retry') {  // D-14: no Retry in a batch
      // attempt() places optional single-deck instructions after the first line break.
      const err = [...b.R.querySelectorAll('#d2m-log .d2m-line.err')].pop()?.cloneNode(true);
      if (err) {
        const br = err.querySelector('br');
        if (br) { while (br.nextSibling) br.nextSibling.remove(); br.remove(); }
      }
      const why = (err?.textContent.trim() || `${c.m[1]} failed`).replace(/[.:]$/, '');
      if (c.m[1].startsWith('Preview the new questions')) return stopDeck(r, 'Preview', `${why}. Fix the questions in the deck, then Re-check.`);
      return stopDeck(r, c.m[1], b.local ? why + '.' : `${why}. Finish it with Continue… after fixing the cause.`);
    }
    return stopDeck(r, 'an unknown checkpoint', `${c.label}. This version of the batch doesn't know this step${b.local ? ': build this deck in the single-deck panel' : '; finish the deck with Continue…'}.`, `stopped at an unknown checkpoint: ${c.label}`);  // D-13
  }
  const canStop = b => !!b && !['ended', 'stopping'].includes(b.state);
  const localStep = (b, stage) => stage === 'slides' ? 'Slides' : localOf(b)?.zip ? 'the tutors\' PDF' : 'the package check';
  function currentStep(r) {
    const b = r.b;
    if (b.state === 'wait') return 'Publish in QMS';
    if (b.type) return b.type === 'graphic' ? 'Graphic' : OK_NAME[b.type];
    if (b.local && ['slides', 'validate'].includes(b.stage)) return localStep(b, b.stage);
    if (b.stage === 'qms') {
      if (/^Preparing .*new question/.test(b.detail || '')) return 'Preview';
      return b.step === 'Publish' ? 'Publish' : 'Send to QMS';
    }
    return ({ sections: 'add sections', slides: 'build slides', questions: 'add questions',
      order: 'save order & notes', export: 'Export', validate: 'Export' })[b.stage] || b.step || 'start';
  }
  // RESEARCH Pattern 5: the frame's own Stop, then Stop on every prompt until its run ends (ask() doesn't follow a Stop, and
  // writing IDs into the deck goes on to the next prompt after one). Nothing but Stop is clicked in that frame from now on.
  function stopDeck(r, step, detail, reason) {
    const b = r.b; if (!b || b.state === 'ended' || b.stopping) return;
    snapshotStop(r);
    b.stopping = { step, detail, reason: reason || detail };
    for (const q of Object.values(BATCH.build.releasing)) {
      q.rows = q.rows.filter(x => x !== r);
      q.lines.delete(r.k);
    }
    Object.assign(b, { state: 'stopping', status: 'Stopping…', cls: 'stopped', detail, at: null, type: null });
    barrier();
    if (!b.stop || b.stop.disabled) return finishDeck(r);
    b.stop.click();
    clickStop(b.R);
  }
  function clickStop(R) {
    const s = [...R.querySelectorAll('#d2m-actions button.d2m-btn')].find(x => !x.classList.contains('primary') && x.textContent.trim() === 'Stop');
    if (s) s.click();
  }
  function packageVerdict(r, text) {
    return text.map(t => /^Validation of (\d{12}|package): (VALID|INVALID, (\d+) issue\(s\)) · PDF pages /.exec(t))
      .find(m => m && (m[1] === r.sid || m[1] === 'package'));
  }
  function packageIssues(r, result) {
    const V = r.b.f.contentWindow.MTValidate, rows = V ? V.issueRows(result) : result.errors.map(message => ({ message }));
    return rows.map(x => x.stage ? x.stage + ': ' + x.message : String(x.message));
  }
  function packageEvidence(r, lines) {
    const b = r.b, text = lines.map(l => l.text), start = text.lastIndexOf(DONE_LINE);
    if (start < 0) return null;
    const after = text.slice(start + 1);
    const verdict = packageVerdict(r, after);
    const offline = after.some(t => /^API checks not run \(/.test(t));
    let validation = 'not checked', count = '', issues = [], reason = '', detail = '', cls = 'wait';
    if (verdict && !b.interrupted) {
      if (verdict[2] === 'VALID') {
        validation = offline ? 'VALID, API checks not run' : 'VALID';
        count = '0';
        if (offline) detail = 'Only the offline checks ran. Details under Show.';
        else cls = 'done';
      } else {
        validation = 'INVALID'; count = verdict[3]; cls = 'invalid';
        const w = b.f.contentWindow, result = w?.__d2m?.validation;
        if (result && result !== b.previousValidation && result.status === 'invalid' && (!result.session_id || result.session_id === r.sid)) {
          issues = packageIssues(r, result);
        }
      }
    } else {
      const failure = after.map(t => /^Could not download the MT package to validate it \((.*)\)\. Download/.exec(t)).find(Boolean);
      reason = b.interrupted ? 'stopped before the check ended' : failure ? "the package couldn't be downloaded (" + failure[1] + ')' :
        after.some(t => /^The validator is not loaded\./.test(t)) ? 'the validator is not loaded' : 'no result from the check';
      detail = reason + '. Download the package and use “Validate an MT zip…”.';
    }
    if (b.stopping || b.frameStopped) {
      const note = 'Stopped after the Export: ' + (b.stopping?.detail || 'stopped by you');
      reason = [reason, note].filter(Boolean).join('. ');
      detail = [detail, note].filter(Boolean).join(' ');
    }
    const suffix = cls === 'invalid' ? ', ' + count + (count === '1' ? ' issue' : ' issues') : '';
    return { end:'done', status:'Exported – package ' + validation + suffix, cls, detail, validation, count, issues, reason };
  }
  function snapshotStop(r) {
    const b = r.b;
    if (!b.R || b.interrupted != null) return;
    const lines = readResult(r, b.R).lines, i = lines.findIndex(l => l.text === DONE_LINE);
    b.interrupted = i < 0 || !packageVerdict(r, lines.slice(i + 1).map(l => l.text));
  }
  function finishDeck(r) {
    const b = r.b; if (!b || b.state === 'ended') return;
    const lines = b.R ? readResult(r, b.R).lines : [], s = b.stopping;
    if (b.local) return finishLocal(r);
    const exported = packageEvidence(r, lines);
    if (exported) return endDeck(r, exported);
    if (lines.some(l => GFX_LINE.test(l.text))) return endDeck(r, { end:'graphic', status:'Waiting for Graphic', cls:'wait', detail:'Finish it later with Continue batch.' });
    const fetch = lines.find(l => /^Stopped before Export: /.test(l.text));
    if (fetch) {
      const why = fetch.text.slice('Stopped before Export: '.length).replace(/\. Press Continue again later\.$/, '');
      if (/picture\(s\) are still waiting for Graphic|template slides have no picture yet/.test(why))
        return endDeck(r, { end:'graphic', status:'Waiting for Graphic', cls:'wait', detail:why });
      return endDeck(r, { end:'stopped', status:'Stopped at fetch images', cls:'stopped', detail:why + '. Finish it with Continue… after fixing the cause.' });
    }
    if (lines.some(l => /^Exporting…/.test(l.text))) {
      const why = s?.detail || lines.filter(l => !l.box && /^(err|warn)$/.test(l.kind)).pop()?.text || 'Export did not finish';
      return endDeck(r, { end:'stopped', status:'Stopped at Export', cls:'stopped', detail:why.replace(/\.$/,'') + '. The Export had already started: look at the session in the Session tool before exporting again.' });
    }
    // WR-03: the run's last error or warning line (a Stopped error, e.g. “Send to QMS stopped: … may already be in QMS …”,
    // is logged as a warning); checkpoint boxes are not reasons
    const why = lines.filter(l => (l.kind === 'err' || l.kind === 'warn') && !l.box).pop(), on = b.R && b.R.querySelector('#d2m-steps .step.on');
    endDeck(r, { end: 'stopped', status: `Stopped at ${s ? s.step : b.step || (on ? STAGE_NAME(on.dataset.k) : 'start')}`, cls: 'stopped', detail: s ? s.detail : why ? why.text : 'the run ended before Export', reason: s ? s.reason : '' });
  }
  // a build on this PC has ended: its files if there is a package, else why not
  const finishLocal = r => { endDeck(r, localEnd(r)); watchPc(r); BATCH.rows.forEach(followQs); };
  // a question published from one deck of the batch: the files of another deck that has it, made before that, are made again
  // the time is the edit's own, so telling it twice (its window closed, then its files ready) counts once
  const tellQ = (r, q) => (BATCH.changedQs ||= new Map()).set(q, { at: pcFixes(r.sid)[q]?.at || Date.now(), r });
  function followQs(r) {
    const L = localOf(r.b); for (const q of L?.published || []) tellQ(r, q); if (L) L.published = null;
    const pc = !r.b?.remaking && pcOf(r.b), late = pc ? [...(BATCH.changedQs || [])].filter(([, x]) => x.r !== r && x.at > pc.readAt()).map(([q]) => q) : [];
    if (late.length && pc.outdated(late)) pc.remake();
  }
  // the row follows its deck's slides, wherever they are edited (from the row, or in the deck's own panel through Show)
  function watchPc(r) {
    const b = r.b, say = o => { if (r.b === b) { Object.assign(b, o); render(); } }; if (!pcOf(b)) return;
    const on = b.f.contentWindow.__d2mPcOn = {};
    on.changed = what => say({ files: null, issues: [], status: what === 'question' ? 'Question edited' : 'Slides edited', cls: 'wait', detail: 'Its files are made again when the editing window is closed.' });
    on.started = () => { b.previousValidation = b.f.contentWindow.__d2m?.validation; b.stopping = null; say({ files: null, issues: [], remaking: true, status: 'Making the files again', cls: 'run', detail: '' }); };
    on.ended = () => {
      if (r.b !== b) return;
      const o = localEnd(r), n = pcOf(b).slides().filter(x => x.edited).length; b.remaking = false;
      if (o.end === 'stopped') o.detail = o.detail.replace(AGAIN, 'The edits are kept: open Edit slides to correct them, or Re-check and build it again.');
      else if (n) o.detail = `${o.detail} ${n} slide${n === 1 ? ' was' : 's were'} edited here, not in the deck: correct the deck too (the list is in Edit slides).`.trim();
      say({ ...o, endedAt: Date.now() }); pcFree(); setTimeout(() => BATCH.rows.forEach(followQs), 0);
      const i = BATCH.building || !BATCH.report ? -1 : BATCH.report.rows.findIndex(x => x.session_id === r.sid && x.deck_link === r.url);
      if (i >= 0) { BATCH.report.rows[i] = reportRow(r); try { localStorage.setItem(REPORT_KEY, JSON.stringify(BATCH.report)); } catch (_) { BATCH.unsaved = true; } showBatchReport(true); }
    };
  }
  // what would take a deck's frame away waits while its slides are edited or its files are made again; says so
  const PC_BUSY = ['Close the editing window first, then press the button again.', 'Wait until the files are made again, then press the button again.'];
  function pcBusy(rows = BATCH.rows) {
    const why = REVIEW.pc || rows.some(r => pcOf(r.b)?.saving()) ? PC_BUSY[0] : rows.some(r => r.b?.remaking) ? PC_BUSY[1] : '', el = BATCH.el?.querySelector('#bt-msg');
    if (why && el) el.textContent = why; return !!why;
  }
  function pcFree() { const el = BATCH.el?.querySelector('#bt-msg'); if (el && PC_BUSY.includes(el.textContent)) el.textContent = ''; }
  function localEnd(r) {
    const b = r.b, s = b.stopping, L = localOf(b);
    // the last thing the run said is why; its line breaks become spaces
    const last = b.R && [...b.R.querySelectorAll('#d2m-log .d2m-line.err, #d2m-log .d2m-line.warn')].filter(x => !x.querySelector('.d2m-cp')).pop()?.cloneNode(true);
    if (last) last.querySelectorAll('br').forEach(x => x.replaceWith(' '));
    const why = (s ? s.detail : last ? last.textContent.replace(/\s+/g, ' ').trim() : 'the run ended before the package was made').replace(/[.\s]+$/, '') + '.';
    if (L?.zip && L.sid === r.sid) {
      const part = !L.tutors, full = L.checked === 'VALID', un = L.unsure || [], file = (f, type, unchecked) => ({ name: f.name, type, bytes: new Uint8Array(f.bytes), unchecked, saved: false });
      b.files = { zip: file(L.zip, 'application/zip', !full), ...(part ? {} : { tutors: file(L.tutors, 'application/pdf', false) }) };
      const notes = [part && (/^The tutors' PDF was not made/.test(why) ? why : `The tutors' PDF was not made: ${why}`), !full && 'The package was not fully checked: build it again later, or save it anyway and check it with “Validate an MT zip…” before you send it.',
        L.from === 'tool' && `Its slide IDs are those of the package in the Session tool${un.length ? `, but slide${un.length > 1 ? 's' : ''} ${un.join(', ')} ${un.length > 1 ? 'were not found there and got new IDs' : 'was not found there and got a new one'}` : ''}.`, ...(L.notes || [])].filter(Boolean).join(' ');
      return { end: 'local', status: part ? 'Package ready, tutors\' PDF missing' : `Built on this PC – package ${full ? 'VALID' : 'not fully checked'}`, cls: part || !full || L.notes ? 'wait' : 'done', detail: notes, validation: L.checked, count: '0', reason: notes };
    }
    if (!s && L?.waits?.length) return { end: 'stopped', status: 'Question edited, not published yet', cls: 'wait', detail: `${L.waits.map(w => `Question ${w.qid}: ${w.why}`).join(' ')} Its files are made once the edit is published or dropped: open Edit slides.`, reason: 'question edited, not published yet' };
    const on = b.R && b.R.querySelector('#d2m-steps .step.on')?.dataset.k, result = b.f?.contentWindow?.__d2m?.validation;
    const issues = !s && on === 'validate' && result && result !== b.previousValidation && result.status === 'invalid' ? packageIssues(r, result) : [];
    const next = /may (already|or may not) be in QMS/.test(why) ? 'Check that before you build this deck again.' : /can't be built on this PC yet|Re-check|single-deck panel/.test(why) ? '' : s?.detail === 'stopped by you' ? 'The IDs it already has stay the same.' : AGAIN;
    return { end: 'stopped', status: `Stopped at ${s ? s.step : ['slides', 'validate'].includes(on) ? localStep(b, on) : b.step || (on ? STAGE_NAME(on) : 'start')}`, cls: 'stopped', issues, detail: [why, next].filter(Boolean).join(' '), reason: s ? s.reason : why };
  }
  // the batch lets go of the frame: no more watching, and its own action row shows again
  function undrive(b) {
    if (b.onStop) b.stop.removeEventListener('click', b.onStop, true);
    if (b.mo) b.mo.disconnect();
    clearInterval(b.poll);
    const st = b.R && b.R.getElementById('d2m-batch-drive'); if (st) st.remove();
  }
  function endDeck(r, o) {
    const b = r.b; if (!b || b.state === 'ended') return;
    undrive(b);
    Object.assign(b, o, { endedAt: Date.now(), state: 'ended', at: null, type: null });
    barrier();
    if (b.resolve) b.resolve();
    if (b.resume) b.resume();
    if (b.cancelCheck) b.cancelCheck();
  }
  // A Send approval covers the counts on its line. Reserve and Send are two prompts for one section.
  function sendPrompt(b, label) {
    if (label === 'Continue: reserve IDs') {
      const box = [...b.R.querySelectorAll('#d2m-log .d2m-cp')].pop();
      const m = /previewed \d+ of (\d+) new question\(s\) for section (\d{12})\b/.exec(box?.textContent || '');
      if (m) return { kind: 'new', n: +m[1], section: m[2], reserve: true };
    }
    const m = /^Continue: (?:send (\d+) to QMS|move (\d+) question\(s\)|send (\d+) update\(s\))$/.exec(label);
    if (!m) return null;
    if (m[1]) return b.sendSection ? { kind: 'new', n: +m[1], section: b.sendSection } : null;
    return { kind: m[2] ? 'move' : 'update', n: +(m[2] || m[3]) };
  }
  function sendOffer(b) {
    const f = b.facts, live = b.send, counts = new Map(f.newBySection);
    counts.set('move', f.moves);
    counts.set('update', f.updates);
    const key = live.section || live.kind, checked = counts.get(key) || 0;
    for (const done of b.sent || []) counts.delete(done);
    counts.set(key, live.n);
    const part = (kind, text) => text + (f.hasCheck && live.kind === kind && live.n !== checked ? ` (the check counted ${checked})` : '');
    const parts = [];
    const sections = [...counts].filter(([k]) => /^\d{12}$/.test(k));
    const fresh = live.kind === 'new' ? live.n : sections.reduce((sum, [,n]) => sum + n, 0);
    if (fresh) {
      parts.push(part('new', `send ${fresh} new questions to QMS`));
      if (sections.length > 1) parts[0] += ` (${sections.length} sections: ${sections.length} jobs, ${sections.map(([id,n]) => `${id}: ${n}`).join(', ')})`;
    }
    if (counts.get('move')) parts.push(part('move', `move ${counts.get('move')}`));
    if (counts.get('update')) parts.push(part('update', `send ${counts.get('update')} updates`));
    return { counts, text: parts.join(' + ') };
  }
  function checkFacts(r) {
    const lines = (r.result?.lines || []).map(l => l.text);
    const count = re => Number(re.exec(lines.find(s => re.test(s)) || '')?.[1] || 0);
    const checked = lines.map(l => /^Section (\d{12}): Preview found \d+ of (\d+) question/.exec(l)).filter(Boolean);
    return {
      hasCheck: !!r.result,
      newBySection: new Map(checked.map(m => [m[1], +m[2]])),
      fresh: count(/(?:question\(s\):|QMS records:) (\d+) new,/),
      moves: count(/Full Curriculum session: (\d+) question\(s\) from other sections will be moved/),
      updates: count(/^(\d+) published question\(s\) will be updated/),
      sections: checked.length,
      graphic: lines.some(s => s.startsWith('This session must be sent to Graphic after building')),
      pending: lines.some(s => /new question\(s\) have pictures that need the graphics team/.test(s))
    };
  }
  function mayReach(r, t) {
    const b = r.b, i = STAGES.findIndex(([k]) => k === b.stage);
    // a deck with questions to send first doesn't hold up the others' IDs: it gets an OK of its own later
    if (t === 'ids') return b.local && !b.send && !['parked', 'wait'].includes(b.state) && !(b.facts.fresh || b.facts.moves || b.facts.updates) && i < STAGES.findIndex(([k]) => k === 'slides');
    if (b.local && (t === 'graphic' || t === 'export')) return false;
    if (b.preflight) return t === 'export';
    if (i < 0) return true;
    const f = b.facts;
    if (t === 'graphic') return f.graphic;
    if (t === 'export') return !f.graphic && !f.pending;
    if (i >= STAGES.findIndex(([k]) => k === 'sections')) return false;
    return t === 'send' ? !!(f.fresh || f.moves || f.updates) :
      !!(b.f.contentDocument.documentElement.dataset.d2mPublish && (f.moves || f.updates));
  }
  const serialOK = t => t === 'send' || t === 'publish';
  function blocksOK(r, t) {
    const b = r.b;
    if (hasGrant(r, t) || (t === 'publish' && b.publishReleased)) return false;
    // Send and Publish may occur in either order. Graphic and Export are terminal choices.
    if (b.state === 'parked' && (!serialOK(b.type) || serialOK(t))) return false;
    return mayReach(r, t);
  }
  function releasePrompt(r, t, manual = false) {
    const b = r.b, p = primaryOf(b.R);
    if (!p || p !== b.at || classify(p.textContent.trim()).x !== t) return false;
    const action = manual ? b.R.querySelector('#d2m-actions [data-publish-mode=manual]') : p;
    if (!action) return false;
    Object.assign(b, { state: 'building', at: null, type: null, status: 'Building', cls: 'run', detail: '' });
    action.click();
    return true;
  }
  // Keep the turn across automatic prompts. A later section can rejoin the queue on its existing Send grant.
  // CR-01: a Publish grant covers the one prompt its OK line listed (the job(s) in that checkpoint): it is spent when the deck
  // leaves the queue, so a later publish prompt of the same deck (e.g. its move job after its update job) parks it again and
  // needs a new Publish OK that names that job.
  function advanceQueue(B, t) {
    const q = B.releasing[t];
    if (!q) return;
    // Once add sections starts, the deck no longer uses either serial tool.
    if (q.active && ['building', 'stopping'].includes(q.active.b.state) &&
        STAGES.findIndex(([k]) => k === q.active.b.stage) < STAGES.findIndex(([k]) => k === 'sections')) return;
    while (q.rows.length) {
      const r = q.rows.shift();
      if (t === 'publish') B.grants.get(r.k)?.delete(t);
      if (r.b.state !== 'parked' || r.b.type !== t) continue;
      q.active = r;
      if (releasePrompt(r, t, q.manual)) {
        if (t === 'publish') r.b.publishReleased = true;  // Only affects blocking. The next Publish needs a fresh OK.
        return;
      }
    }
    delete B.releasing[t];
  }
  function barrier() {
    const B = BATCH.build;
    if (B) {
      const live = BATCH.rows.filter(r => canStop(r.b));
      if (BATCH.building && BATCH.el) {
        const skipped = BATCH.rows.filter(r => r.b?.end === 'skipped').length;
        const stopped = BATCH.rows.filter(r => r.b?.stopping || ['stopped','not-started'].includes(r.b?.end)).length;
        BATCH.el.querySelector('#bt-msg').textContent = (live.length ? `Building ${nDecks(live.length)}.` : 'Finishing…') +
          (skipped ? ` Skipped: ${skipped}.` : '') + (stopped ? ` Stopped: ${stopped}.` : '');
      }
      const open = {};
      for (const t of OK_TYPES) {
        advanceQueue(B, t);
        const ks = live.filter(r => r.b.state === 'parked' && r.b.type === t && !r.b.editing && !hasGrant(r, t) && !(t === 'export' && openFixes(r.sid).length)).map(r => r.k);
        if (ks.length && !B.releasing[t] && (t === 'export' || !live.some(r => blocksOK(r, t)))) open[t] = ks;
      }
      B.open = open;
      B.waitList = live.filter(r => r.b.state === 'wait').map(r => r.b.wait);
      for (const r of live) if (r.b.state === 'parked') {
        const t = r.b.type;
        Object.assign(r.b, { status: `Waiting at ${OK_NAME[t]}`, cls: 'wait',
          detail: r.b.editing ? 'Reviewing slides' : t === 'export' && openFixes(r.sid).length ? `Question fix not finished (${openFixes(r.sid).join(', ')}): press Edit slides` : hasGrant(r, t) ? 'Next in line' : open[t] ? 'Waiting for your OK' : 'Waiting for the other decks' });
      }
    }
    render();
  }
  function okClick(t, manual = false) {
    const B = BATCH.build; if (!B || !B.open[t] || B.releasing[t]) return;
    const rows = BATCH.rows.filter(r => B.open[t].includes(r.k) && r.b.state === 'parked' && r.b.type === t);
    for (const r of rows) {
      if (!B.grants.has(r.k)) B.grants.set(r.k, new Set());
      B.grants.get(r.k).add(t);
      if (t === 'send') r.b.approvedSends = sendOffer(r.b).counts;
      if (t === 'ids') r.b.approvedIds = localOf(r.b)?.need;
    }
    B.okd[t] = new Set([...(B.okd[t] || []), ...rows.map(r => r.k)]);
    if (serialOK(t)) B.releasing[t] = { rows, manual, lines: new Map(rows.map(r => [r.k, okLine(r)])) };
    else for (const r of rows) releasePrompt(r, t);
    barrier();
  }
  // the deck's short name for the OK lines: S + two digits from its name, else Deck <k> (also when two rows would share one)
  const SNUM = /(?:^|[^a-z0-9])S(\d{1,2})(?![a-z0-9])/i;
  function shortName(r) {
    const s = x => { const m = SNUM.exec(x.name || ''); return m ? 'S' + m[1].padStart(2, '0') : ''; };
    const mine = s(r);
    return !mine || BATCH.rows.some(x => x !== r && s(x) === mine) ? `Deck ${r.k}` : mine;
  }
  function okLine(r) {
    const t = r.b.type;
    let what = 'export MT package' + (r.b.noRecord ? ' (no Graphic record in this browser: check its pictures first)' : '');
    if (t === 'ids') {
      const L = localOf(r.b) || {};
      what = `${L.need} new ID${L.need === 1 ? '' : 's'}` + (L.from === 'new' ? '' : L.from === 'tool' ? (L.unsure?.length ? ` (slide${L.unsure.length > 1 ? 's' : ''} ${L.unsure.join(', ')}: not in the package in the Session tool; the others get its IDs)` : ' (the others are those of the package in the Session tool)') : ' (its other slides keep theirs)');
    } else if (t === 'send') {
      what = sendOffer(r.b).text;
    } else if (t === 'publish') {
      // The current checkpoint includes earlier pending jobs too. A send log only covers this run.
      const box = [...r.b.R.querySelectorAll('#d2m-log .d2m-cp')].pop();
      const done = box?.querySelector('div')?.textContent || '';
      const m = /^✔ Done: (move|update) jobs? (.+?) (?:is|are) in QMS\b/.exec(done);
      const ids = m ? m[2].split(', ') : [];
      what = ids.map(id => JOB_UUID.test(id) ? `publish ${m[1]} job ${id}` : 'publish in QMS (unrecognized job ID)').join(', ') || 'publish in QMS';
    } else if (t === 'graphic') {
      const n = readResult(r, r.b.R).lines.map(l => /^(\d+) Image Placeholder\(s\)/.exec(l.text)).find(Boolean);
      what = 'send to Graphic' + (n ? ` (${n[1]} placeholders)` : '');
    }
    return `${shortName(r)}: ${what}`;
  }
  const JOB_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function publishWait(r, kind, prompt) {
    const b = r.b, again = kind === 'new-again', fresh = again || kind === 'new';
    const label = fresh ? 'QMS' : kind === 'move' ? 'move' : 'update';
    const lines = readResult(r, b.R).lines.map(l => l.text);
    const jobs = new Set();
    if (fresh) {
      const last = lines.map(l => /^QMS job (.+): \d+ passed/.exec(l)).filter(Boolean).pop();
      if (last) jobs.add(last[1]);
      if (!again) b.round = (b.round || 0) + 1;
    } else {
      // Resumed sessions may have pending jobs from a previous run as well as a new send.
      for (const line of lines) {
        const sent = /^(Move|Update) job (.+?) sent to QMS\b/.exec(line);
        if (sent && sent[1].toLowerCase() === label) jobs.add(sent[2]);
        if (label === 'move' && line.startsWith('Full Curriculum session:'))
          for (const m of line.matchAll(/already sent, job (.+?): waiting to be published/g)) jobs.add(m[1]);
        if (label === 'update' && /^\d+ update\(s\) were already sent/.test(line))
          for (const m of line.matchAll(/\(job ([^)]+)\)/g)) jobs.add(m[1]);
        const done = /^(Move|Update) job (.+?) published in QMS\./.exec(line);
        if (done && done[1].toLowerCase() === label) jobs.delete(done[2]);
      }
    }
    const ids = [...jobs], sections = b.facts.sections;
    const suffix = !fresh || sections < 2 ? '' : b.round > 1 ? ` (section ${b.round} of ${sections})` : ` (${sections} sections: ${sections} jobs)`;
    const wait = { k: r.k, name: shortName(r), label, ids, suffix, again };
    Object.assign(b, { state: 'wait', type: null, at: prompt, step: 'Publish in QMS', wait,
      status: 'Waiting for you to publish in QMS', cls: 'wait', detail: `${label} job ${ids.join(', ') || 'ID unavailable'}` });
    barrier();
  }
  function publishedContinue(list) {
    // Take only the prompts represented by this click. A subsequent Check again needs another user gesture.
    for (const item of list) {
      const b = BATCH.rows.find(r => r.k === item.k)?.b;
      if (b?.state !== 'wait' || b.wait !== item) continue;
      if (item.groups) {
        const resume = b.resume;
        Object.assign(b,{state:'starting', wait:null, resume:null, status:'Checking QMS…', cls:'run', detail:''});
        resume();
        continue;
      }
      const p = primaryOf(b.R);
      if (!p || p !== b.at || classify(p.textContent.trim()).cls !== 'wait') continue;
      Object.assign(b, { state: 'building', at: null, wait: null, status: 'Building', cls: 'run', detail: '' });
      p.click();
    }
    barrier();
  }
  function jobLink(label, id) {
    const fresh = label === 'QMS';
    if (!JOB_UUID.test(id) && !(fresh && /^\d{12}$/.test(id))) return esc(id);
    const path = fresh ? 'questions' : 'questions/update/questions';
    return `<a target="_blank" rel="noopener" href="https://qms.nagwa.com/${path}/${id}">${esc(id)}</a>`;
  }
  function renderWait(at, list, sending) {
    const box = document.createElement('div'); box.className = 'cf bt-wait';
    box.innerHTML = `<div class="bt-okt">Publish in QMS</div>
      <div class="bt-okline">Open each job and publish them in QMS. Wait until QMS shows them published, then press Continue here.</div>
      ${list.map(w => w.groups ? questionWaitLines(w) : `<div class="bt-okline">${esc(w.name)}: ${esc(w.label)} job ${w.ids.map(id => jobLink(w.label, id)).join(', ') || 'ID unavailable'}${esc(w.suffix)}
        ${w.again ? '<div class="bt-oknote">QMS doesn\'t show them published yet.</div>' : ''}</div>`).join('')}
      ${sending.length ? `<div class="bt-oknote">Still sending: ${esc(sending.join(', '))}</div>` : ''}
      <div class="acts"><button class="b build">I published them, continue</button></div>`;
    box.querySelector('button').onclick = () => publishedContinue(list);
    at.appendChild(box);
  }
  function attention(B, names) {
    document.title = names.length ? `⏸ OK needed: ${names[0]} – Deck → MT` : B.titleWas;
    const gained = names.some(n => !B.alerts.includes(n));
    B.alerts = names;
    const a = B.audio;
    if (!gained || !a) return;
    try {
      const osc = a.createOscillator(), gain = a.createGain(), now = a.currentTime;
      osc.frequency.value = 880; gain.gain.value = 0.08;
      gain.gain.linearRampToValueAtTime(0, now + 0.2);
      osc.connect(gain); gain.connect(a.destination); osc.start(now); osc.stop(now + 0.2);
    } catch (_) { /* The title and controls still work without sound. */ }
  }
  // the attention area above the links box: one block per open OK type, in pipeline order
  function renderAttn() {
    const el = BATCH.el; if (!el) return;
    let at = el.querySelector('#bt-attn');
    if (!at) { at = document.createElement('div'); at.id = 'bt-attn'; at.hidden = true; el.querySelector('.main').insertBefore(at, el.querySelector('#bt-cols')); }
    const B = BATCH.build, open = B && BATCH.building ? B.open : {};
    const blocks = [];
    for (const t of OK_TYPES) {
      const q = BATCH.building && B?.releasing[t];
      if (q && q.rows.length) {
        const lines = [q.active, ...q.rows].filter(Boolean).map(r => q.lines.get(r.k)).filter(Boolean);
        blocks.push({ t, lines, releasing: true });
      }
      else if (open[t]) {
        // after an earlier OK of this type: “Another deck reached …”, or (CR-01) the deck(s) of that OK reached another one
        const again = B.okd[t] && open[t].every(k => B.okd[t].has(k));
        blocks.push({ t, note: t === 'ids' && open[t].some(k => localOf(BATCH.rows.find(x => x.k === k).b)?.from === 'new') ? 'This browser has no IDs yet for a deck that needs one for every slide. If it was already built on another computer, stop it here and build it in the single-deck panel, where you can choose its zip.' : '', lines: open[t].map(k => okLine(BATCH.rows.find(x => x.k === k))),
          late: !B.okd[t] || !B.okd[t].size ? '' : again ? `${open[t].map(k => shortName(BATCH.rows.find(x => x.k === k))).join(', ')} reached another ${OK_NAME[t]} after your last OK.` : `Another deck reached ${OK_NAME[t]} after your last OK.` });
      }
    }
    const list = BATCH.building ? B.waitList : [];
    const sending = list.length ? BATCH.rows.filter(r => r.b && ['starting', 'building', 'parked'].includes(r.b.state) &&
      !(r.b.state === 'parked' && !serialOK(r.b.type)) && mayReach(r, 'send')).map(shortName) : [];
    if (BATCH.building) {
      const names = OK_TYPES.filter(t => open[t]).map(t => OK_NAME[t]);
      if (list.length) names.push('Publish in QMS');
      attention(B, names);
    }
    const sig = JSON.stringify([blocks, list, sending]);
    if (at.dataset.sig === sig) return;
    at.dataset.sig = sig; at.innerHTML = '';
    for (const x of blocks) {
      const box = document.createElement('div'); box.className = 'cf bt-ok'; box.dataset.type = x.t;
      box.innerHTML = `<div class="bt-okt">OK needed: ${esc(OK_NAME[x.t])}</div>${serialOK(x.t) ? '<div class="bt-oknote">Released one deck at a time; the next starts when the previous one is past this step.</div>' : ''}${x.lines.map(l => `<div class="bt-okline">${esc(l)}</div>`).join('')}`;
      if (x.note) box.insertAdjacentHTML('beforeend', `<div class="bt-oknote">${esc(x.note)}</div>`);
      if (x.late) box.insertAdjacentHTML('beforeend', `<div class="bt-oknote">${esc(x.late)}</div>`);
      const acts = document.createElement('div'); acts.className = 'acts';
      const go = document.createElement('button'); go.className = 'b build'; go.id = 'bt-ok-' + x.t;
      go.textContent = x.releasing ? 'Releasing…' : x.t === 'export' ? 'Export ready decks (' + x.lines.length + ')' : OK_BTN[x.t]; go.disabled = x.releasing;
      go.onclick = () => { if (go.disabled) return; go.disabled = true; go.textContent = 'Releasing…'; okClick(x.t); };
      acts.appendChild(go);
      if (x.t === 'publish' && !x.releasing) {
        const manual = document.createElement('button');
        manual.className = 'b dry'; manual.id = 'bt-manual-publish';
        manual.textContent = 'I published these jobs in QMS';
        manual.onclick = () => okClick('publish', true);
        acts.appendChild(manual);
      }
      box.appendChild(acts); at.appendChild(box);
    }
    if (list.length) renderWait(at, list, sending);
    at.hidden = !blocks.length && !list.length;
  }
  // BUILD-07: the Build cell; deck-derived text goes through esc()
  const hasRowStop = b => !!b?.remaking || (canStop(b) && b.state !== 'clearing');
  function buildCell(r) {
    const b = r.b; if (!b) return '';
    const d = String(b.detail || '');
    const stop = hasRowStop(b) ? '<button class="bt-stop" title="Stop this deck. The others carry on.' + (b.local ? '' : ' Finish it later with Continue….') + '">Stop</button>' : '';
    const review = b.state === 'parked' && b.type === 'export' ?
      '<div class="bt-acts"><button class="bt-edit">Edit slides</button><button class="bt-preview">Preview all slides</button></div>' : '';
    const preview = (b.issues || []).map(t => '<div class="bt-bd" title="' + esc(t).replace(/"/g, '&quot;') + '">' + esc(t) + '</div>').join('');
    // v1.37.0: an exported deck's MT package, the same download as the single-deck panel gives after Export (v1.37.3: and its PDF)
    const dl = b.end === 'done' && /^\d{12}$/.test(r.sid || '') ?
      `<div class="bt-acts"><a class="bt-dl" href="${SAT}/session/download-mt?sessionId=${r.sid}&t=${b.endedAt || Date.now()}" download="${r.sid}_mt.zip" title="Download this deck's exported MT package">Download MT package</a> · <a class="bt-dl bt-pdf" href="${SAT}/session/download-pdf?sessionId=${r.sid}&t=${b.endedAt || Date.now()}" download="${r.sid}.pdf" title="Download this deck's exported session PDF">Download PDF</a></div>` : '';
    const file = (k, act, text) => `<button data-file="${k}" data-do="${act}">${text}${act === 'save' && b.files[k].saved ? ' ✓' : ''}</button>`;
    const pc = pcOf(b) && !b.remaking ? '<div class="bt-acts"><button class="bt-pcpreview">Preview all slides</button><button class="bt-pcedit">Edit slides</button></div>' : '';
    const files = !b.files ? '' : `<div class="bt-acts">${file('zip', 'save', b.files.zip.unchecked ? 'Save anyway' : 'Save MT package')}${b.files.tutors ? file('tutors', 'show', 'Preview tutors\' PDF') + file('tutors', 'save', 'Save tutors\' PDF') : ''}</div>`;
    return `<div class="bt-bs ${b.cls || 'off'}">${esc(b.status || '')}</div>${d ? `<div class="bt-bd" title="${esc(d).replace(/"/g, '&quot;')}">${esc(d)}</div>` : ''}${preview}${dl}${pc}${files}${review}${stop}`;
  }
  // WR-02: while a deck builds, its frame caption changes several times a second. A change of the detail only is written into
  // the row's Build cell in place, so the row's buttons (Stop, Show, Re-check) stay the same elements under the pointer; a
  // change of status, colour or the Stop button re-renders the table.
  function showRow(r) {
    const b = r.b; if (!b) return;
    if (r.folds?.log) fillLog(r);
    const sig = `${b.status}|${b.cls}|${b.detail}`;
    if (b.sig === sig) return;
    b.sig = sig;
    renderList();
    const td = BATCH.el && BATCH.el.querySelector(`#bt-table [data-k="${r.k}"] .bt-build`), bs = td && td.querySelector('.bt-bs');
    if (!bs || bs.textContent !== String(b.status || '') || bs.className !== `bt-bs ${b.cls || 'off'}` || !!td.querySelector('.bt-stop') !== hasRowStop(b)) return render();
    const d = String(b.detail || '');
    let bd = td.querySelector('.bt-bd');
    if (!d) { if (bd) bd.remove(); return; }
    if (!bd) { bd = document.createElement('div'); bd.className = 'bt-bd'; bs.after(bd); }
    bd.title = d; bd.textContent = d;
  }

  async function run(dry, local = false) {
    logEl.innerHTML = ''; $('d2m-actions').innerHTML = ''; stepNo = 0; REPORT.length = 0; window.__d2mReport = null;
    releaseCheck().then(rm => { if (rm) log(RELEASE_HINT(rm), rm.same ? undefined : 'warn'); });
    const url = $('d2m-url').value.trim();
    ui.stage('read');
    // both tools have their own sign-in; check before doing anything
    const signedIn = async (path) => (await fetch(path, { credentials: 'include' })).status !== 401;
    const satOk = await signedIn(`${SAT}/auth/session`), qatOk = await signedIn(`${QAT}/session-tags`);
    if (!satOk || !qatOk) {
      const which = [!satOk && '<a target="_blank" href="/session-authoring-tool/">Session Authoring Tool</a>', !qatOk && '<a target="_blank" href="/questions-authoring-tool/">Questions Authoring Tool</a>'].filter(Boolean).join(' and ');
      log(`You're not signed in to the ${which}. Open it, sign in with your Nagwa account, then press Read deck again.`, 'err');
      return;
    }
    const helper = local ? await localHelper() : null;
    log('Reading the deck…');
    const slides = await readDeck(url);
    // picture IDs: from alt text, else from the comment written on that picture (local: also each slide's own identity, for its ID)
    if (local || slides.some(s => s.pics.length)) {
      try {
        const rep = applyComments(slides, await fetchComments(url));
        if (rep.mismatch) log('The comments service saw a different number of slides than the PowerPoint export, so comments were not used. Read the deck again in a minute.', 'warn');
        else {
          log(`Picture IDs from alt text: ${rep.alt} picture(s); from comments (no ID in the alt text): ${rep.used} picture(s).` + (rep.unpaired ? ` ${rep.unpaired} picture(s) could not be matched to their comments.` : ''), rep.alt || rep.used ? 'ok' : undefined);
          if (rep.conflicts.length) log(`More than one different ID is written on pictures in ${rep.conflicts.join(', ')}. The first one was used; check them.`, 'warn');
          if (rep.stale || rep.removed) log(`Ignored ${rep.stale} “Graphics” comment(s) on pictures that were deleted or replaced, and ${rep.removed} comment(s) on slides no longer in the deck.`);
          if (rep.loose.length) log(`“Graphics” comment(s) on a slide but not on a picture, ignored: ${esc(rep.loose.slice(0, 5).join('; '))}${rep.loose.length > 5 ? '…' : ''}. Put the comment on the picture itself.`, 'warn');
        }
      } catch (e) { log(`Could not read the deck's comments (${esc(e.message)}). Pictures without an ID or link in their alt text will be missing.`, 'warn'); }
    }
    ui.stage('check');
    const pl = plan(slides);
    const sid = pl.metasessionId;
    if (!/^\d{12}$/.test(sid || '')) throw new Error('No 12-digit metasession_id found on the title slide.');
    if (local) tellBatch({ sid });
    const admin = (await api(`/session-metadata?session_id=${sid}`)).adminMetadata || {};
    const meta = { id: sid, country: admin.country, subject: admin.subject, language: admin.language, grade: admin.grade, term: admin.term ?? '', title: admin.metasession_title };
    const needIds = local ? localWants(slides, pl, meta) : null;
    if (local && !needIds) return;
    if (!dry && !local) { RUN.sid = sid; runSave(sid, { deck: url, title: String(admin.metasession_title || '').trim() || pl.title || '', deckName: slides.title || '', outcome: 'running', cleared: false }); watchGraphics(slides.title || '', sid).catch(() => {}); }  // alongside the run, never holding it up
    // the deck against the MMT tool's rules, before anything changes
    deckMoveSections = /full\s*curriculum/i.test(String(admin.course_type || admin.metasession_type || admin.session_type || '')) ? new Set(pl.sections.map(s => s.sectionId)) : null;
    deckUpdateSlides = new Set(pl.items.filter(i => i.kind === 'q' && i.update).flatMap(i => i.slides));
    deckUpdates = new Map(pl.items.filter(i => i.kind === 'q' && i.update && i.text).map(q => [q.id, q]));
    deckStandIns = new Map(pl.items.filter(i => i.kind === 'q' && i.tmp && !/^\d{12}$/.test(i.tmp)).map((q, k) => [String(k + 1).padStart(12, '0'), q]));
    deckNewSlides = new Set(pl.items.filter(i => i.kind === 'q' && i.tmp).flatMap(i => i.slides));
    { const asSlide = new Set(pl.items.filter(i => i.kind === 's').map(i => i.n));
      deckLayoutSlides = new Set(slides.filter(x => asSlide.has(x.n) && x.shapes.flat().some(p => /^\s*layout\s*:/im.test(p.text))).map(x => x.n)); }
    if (local) { keptAt = Date.now(); keptQuestions = new Map(); await keepQuestions(pl.items); }
    const deckCheck = await validateDeckMmt(slides, sid).catch(e => { log(`The MMT deck check could not run (${esc(e.message)}).`, 'warn'); console.error(e); return null; });
    deckStandIns = new Map(); deckUpdates = new Map();  // for the deck check only: the package after Export is checked against QMS itself
    if (deckCheck) for (const k of ['pptxErrors', 'csvErrors', 'sectionErrors', 'missingQuestionErrors', 'xmlOutputErrors']) for (const e of (deckCheck[k] || [])) if (!/could not (fetch|read|load)|not checked|\bAPI\b|HTTP \d/i.test(e)) wr(slideOf(e), `MMT check: ${e}`);
    if (deckCheck && !deckCheck.passed && !dry &&
      !await checkpoint('Deck checked with the MMT rules: issues found (above).', 'build anyway, or stop and fix the deck first', 'build anyway', 'Nothing was changed. Fix the deck, then press Read deck again.')) return;
    if (admin.language && admin.language !== 'en') pl.warnings.push(`Session language is “${admin.language}”. This version is built and tested for English sessions.`);
    const qs = pl.items.filter(i => i.kind === 'q'), sl = pl.items.filter(i => i.kind === 's');
    // Never create a question twice:
    // 1) questions this browser already sent to QMS for this deck + session reuse their real IDs;
    let remembered = {};
    try { remembered = JSON.parse(localStorage.getItem(`d2m-ids:${sid}:${deckIdOf(url)}`) || '{}'); } catch (e) { remembered = {}; }
    { const all = remembered; remembered = rememberedIds(all, qs);
      const again = qs.filter(q => !q.id && q.tmp && all[q.tmp] && !remembered[q.tmp]);
      if (again.length) log(`${again.map(q => `<span class="mono">${esc(q.tmp)}</span> (slide ${q.n}) was the name of question <b class="mono">${esc(all[q.tmp].id)}</b> in an earlier run, which is already in the deck with its real ID`).join('; ')}. So ${again.length > 1 ? 'these are new questions' : 'this is a new question'} and will be created in QMS.`, 'warn'); }
    for (const q of qs) if (!q.id && q.tmp && remembered[q.tmp]) { q.id = remembered[q.tmp].id; q.fromMemory = remembered[q.tmp]; }
    const reused = qs.filter(q => q.fromMemory);
    if (reused.length) log(`${reused.length} question(s) were already sent to QMS by an earlier run, so they are reused, not created again: ${reused.map(q => `<span class="mono">${esc(q.tmp)}</span> → <b class="mono">${q.id}</b>`).join(' · ')}.`, 'ok');
    // 2) a multi-part question whose 12-digit base already exists in QMS (e.g. after its ID was written back into the deck) is used as is.
    for (const q of qs) {
      if (q.id || !q.tmp || !/^\d{12}$/.test(q.tmp)) continue;
      const pq = await parentQuestion(q.tmp).catch(() => null);
      if (pq && pq.section_id) { q.id = q.tmp; q.tmp = null; log(`Slide ${q.n}: question ${q.id} has its full text in the deck but already exists in QMS, so it is used as is (not created again).`, 'warn'); }
    }
    const newQs = qs.filter(q => !q.id), oldQs = qs.filter(q => q.id);
    // Session type and term: the Session tool accepts Term 0 only for Grade 11, Grade 12 or Foundation sessions.
    const str = v => (v === null || v === undefined ? '' : String(v).trim());
    // a QMS section's term / grade (term_code is like "t1")
    const secTerm = d => { if (!d) return ''; let t = d.term_code ?? d.term_id ?? d.term; if (t && typeof t === 'object') t = t.id ?? t.code; return str(t).replace(/^t/i, ''); };
    const secGrade = d => { if (!d) return ''; let g = d.grade_id ?? d.grade; if (g && typeof g === 'object') g = g.id ?? g.name; return str(g); };
    const courseType = str(admin.course_type || admin.metasession_type || admin.session_type);
    const termS = str(admin.term), gradeN = parseInt(str(admin.grade).replace(/\D/g, ''), 10);
    const isFoundation = /foundation/i.test(courseType) || (pl.sections.length > 0 && pl.sections.every(s => s.type === 'foundation'));
    log(`${esc(admin.metasession_title || sid)} (${sid}) · ${esc(admin.subject || '')} · Grade ${esc(str(admin.grade))} · Term ${esc(termS || '?')} · ${esc(courseType || 'session type not given by the tool')}`, 'h');
    let termBlock = false;
    // Final Revision session: its sections are revision sections (the quality team's rule); untyped ones are added as revision
    if (/revision/i.test(courseType)) {
      const set = pl.sections.filter(s => !s.typeGiven);
      set.forEach(s => { s.type = 'revision'; });
      if (set.length) log(`Final Revision session: ${set.length} section(s) with no section_type will be added as revision.`, 'warn');
      const odd = pl.sections.filter(s => s.typeGiven && s.type !== 'revision');
      if (odd.length) log(`Final Revision session, but the deck marks section(s) ${odd.map(s => `${s.sectionId} as “${esc(s.type)}”`).join(', ')}. The MT validation expects revision sections in a revision session; check section_type on those slides.`, 'warn');
    }
    if (termS === '0' && gradeN !== 11 && gradeN !== 12) {
      if (isFoundation) {
        const set = pl.sections.filter(s => !s.typeGiven);
        set.forEach(s => { s.type = 'foundation'; });
        const wrong = pl.sections.filter(s => s.typeGiven && s.type !== 'foundation');
        if (set.length) log(`Foundation session (Term 0): ${set.length} section(s) with no section_type will be added as foundation.`, 'warn');
        if (wrong.length) { termBlock = true; log(`This is a Foundation session (Term 0, Grade ${esc(str(admin.grade))}), but the deck marks section(s) ${wrong.map(s => `${s.sectionId} as “${esc(s.type)}”`).join(', ')}. The Session tool only accepts foundation sections here. Fix section_type on those section slides, then read the deck again.`, 'err'); }
      } else {
        termBlock = true;
        log(`This session is Grade ${esc(str(admin.grade))} with Term 0${courseType ? ` and type “${esc(courseType)}”` : ''}. The Session tool accepts Term 0 only for Grade 11, Grade 12 or Foundation sessions, so it would refuse to add the sections. Nothing was changed.<br>• If this is a <b>Foundation</b> session: add <code>section_type: foundation</code> on each section slide of the deck, then read the deck again.<br>• If it is a <b>regular</b> session: its term is wrong in the session's details (it should be 1 or 2). Ask whoever manages the session details to correct it, then try again.`, 'err');
      }
    }
    log(`Sections: ${pl.sections.map(s => `${s.sectionId} “${esc(s.title)}” (${s.type})`).join(', ') || 'none'}`);
    log(`${slides.length} slides → ${sl.length} explanation slide(s) to build, ${questionCount(qs)} question(s), counting each part. QMS records: ${newQs.length} new, ${oldQs.length} existing. Teacher notes on ${pl.items.filter(i => i.notes).length} item(s).`);
    for (const slide of sl) for (const warning of textFitWarnings(slide, slides.size)) log(esc(warning), 'warn');
    const tooLong = sl.map(s => [s.n, satFitWarning(s, meta.grade)]).filter(x => x[1]);
    for (const [n, w] of tooLong) { const fix = /almost fills/.test(w) ? 'Check it in preview; shorten the text if the last line is cut.' : 'Split it into two slides or shorten the text, then check it in preview.'; log(`${esc(w)}. ${fix}`, 'warn'); wr(n, w, fix); }
    for (const [section, count] of worksheetCounts(qs)) log('Section ' + section + ': ' + count + ' worksheet questions, counting each practice or checkpoint part.');
    pl.skipped.forEach(s => log(esc(local ? s.replace('made by Export', 'made at the end') : s)));
    pl.warnings.forEach(w => { log(esc(w), 'warn'); wr(slideOf(w), w); });
    for (const q of qs) if (q.text) for (const t of tagIssues(q.text)) { log(`Slide ${q.n}: ${esc(t.what)}. ${esc(t.fix)}`, 'warn'); wr(q.n, t.what, t.fix); }
    if (!pl.sections.length) throw new Error('No section slide (section_id:) found.');

    // existing questions: where do they live?
    log('Checking existing questions in QMS…');
    const classIds = new Set(pl.sections.map(s => s.sectionId)); const temp = new Map(); const blocked = [];
    const fullCurr = /full\s*curriculum/i.test(courseType), moves = [], moving = new Map(); let movesDone = false; const crossUse = [];
    // moves this browser already sent for this session (sent but maybe not published yet): never sent twice
    const movesKey = `d2m-moves:${sid}`;
    let movesSent = {}; try { movesSent = JSON.parse(localStorage.getItem(movesKey) || '{}'); } catch (e) { movesSent = {}; }
    const secInfo = {};
    for (const s of pl.sections) { try { secInfo[s.sectionId] = (await api(`/fetch-section/${s.sectionId}`, undefined, QAT)).data; } catch (e) { throw new Error(`Section ${s.sectionId} could not be read from QMS (${e.message}).`); } }
    for (const q of oldQs) {
      if ((secInfo[q.sec.sectionId].question_ids || []).includes(q.id)) { q.source = q.sec.sectionId; if (q.update) q.updTo = q.updFrom = q.sec.sectionId; continue; }
      const pq = await parentQuestion(q.id).catch(() => null);
      if ((!pq || !pq.section_id) && q.fromMemory) { q.source = q.sec.sectionId; log(`${q.id} (slide ${q.n}) was sent to QMS earlier (job ${esc(q.fromMemory.jobId || '?')}) but is not visible yet. If it isn't published, publish it in QMS; adding it to the session will wait for that (with Retry).`, 'warn'); continue; }
      if (!pq || !pq.section_id) { blocked.push(`${q.id} (slide ${q.n}): not found in QMS.`); q.blocked = true; continue; }
      if (pq.subject_id && secInfo[q.sec.sectionId].subject_id && pq.subject_id !== secInfo[q.sec.sectionId].subject_id) { blocked.push(`${q.id} (slide ${q.n}): it is a ${pq.subject} Grade ${pq.grade} question, so the session will refuse it.`); q.blocked = true; continue; }
      q.source = pq.section_id;
      if (q.update) { q.updTo = String(pq.section_id); q.updFrom = String(pq.section_id); }  // an update keeps the question's section (unless it moves, below)
      const home = String(moving.get(q.id) || pq.section_id);  // where it is (or will be, after its move)
      // v1.37.3 any session type (was Full Curriculum only): a question on one section's slides that QMS keeps in another of its sections
      if (home !== q.sec.sectionId && (classIds.has(pq.section_id) || moving.has(q.id))) crossUse.push(`${q.id} (slide ${q.n}, section ${q.sec.sectionId}) is in section ${home}`);
      if (classIds.has(pq.section_id)) { if (movesSent[q.id] && movesSent[q.id].to === pq.section_id) { delete movesSent[q.id]; movesDone = true; } continue; }
      // Full Curriculum: a question from a section outside this session is moved into the section whose slides use it
      // (same ID; it leaves its old section). Other session types add its section as Temp.
      if (fullCurr) {
        if (moving.has(q.id)) { q.source = moving.get(q.id); continue; }  // used again in another section: it is in this session after the move
        moving.set(q.id, q.sec.sectionId); q.source = q.sec.sectionId;
        // updated AND moved: the update itself carries the new section (a separate move would bring back the old content)
        if (q.update) { q.updTo = q.sec.sectionId; continue; }
        const was = movesSent[q.id];
        moves.push({ q, id: q.id, from: pq.section_id, to: q.sec.sectionId, jobId: was && was.to === q.sec.sectionId ? was.jobId : null });
      } else temp.set(pq.section_id, true);
    }
    if (crossUse.length) log(`${fullCurr ? 'Full Curriculum session: q' : 'Q'}uestion(s) used on one section's slides but kept in another section of this session (not moved, so that section keeps them): ${crossUse.join('; ')}. The MT validation may report them as not in their section.`, 'warn');
    const saveMoves = () => { try { localStorage.setItem(movesKey, JSON.stringify(movesSent)); } catch (e) { /* storage blocked */ } };
    if (movesDone) saveMoves();  // moves published since the last run
    if (moves.length) {
      log(`Full Curriculum session: ${moves.length} question(s) from other sections will be <b>moved</b> into this session's sections with the move tool (same IDs; they leave their old sections; no Temp sections):<br>${moves.map(m => `• <b class="mono">${m.id}</b> (slide ${m.q.n}): ${m.from} → ${m.to}${m.jobId ? ` <i>(already sent, job ${esc(m.jobId)}: waiting to be published)</i>` : ''}`).join('<br>')}`, 'warn');
      const earlier = moves.filter(m => m.jobId);
      if (earlier.length) {
        const line = log(`${earlier.length} of these move(s) were sent by an earlier run and are waiting to be published, so they are not sent again. If that job was deleted or failed in QMS, press the button below, then start the run again: the move is then sent anew.`, 'warn');
        const fb = btn('Forget the earlier move job (deleted or failed in QMS)', () => { earlier.forEach(m => { delete movesSent[m.id]; }); saveMoves(); fb.disabled = true; log('Forgotten. Stop this run (if it is still going) and start it again: the move will be sent anew.', 'ok'); });
        line.appendChild(document.createElement('br')); line.appendChild(fb);
      }
      const others = Object.entries(movesSent).filter(([id, v]) => !moves.some(m => m.id === id) && v && v.jobId);
      if (others.length) log(`An earlier run sent move(s) that this deck no longer needs: ${others.map(([id, v]) => `${id} → ${v.to} (job ${esc(v.jobId)})`).join(', ')}. If they are still unpublished in QMS, delete them there.`, 'warn');
    }
    const updQs = oldQs.filter(q => q.update && q.text && !q.blocked);
    if (updQs.length) {
      log(`${updQs.length} published question(s) will be <b>updated</b> (question_status: update; same IDs, the slide's text replaces the question in QMS once the update is published):<br>${updQs.map(q => `• <b class="mono">${q.id}</b> (slide ${q.n})${q.updTo !== q.updFrom ? `, also moved ${q.updFrom} → ${q.updTo} by the update` : ''}`).join('<br>')}`, 'warn');
      const bad = updQs.filter(q => q.toGraphic || q.images);
      if (bad.length) { log(`Updates can't send a picture to Graphic: ${bad.map(q => `${q.id} (slide ${q.n})`).join(', ')} need a Pictogram ID or Image ID in their @GRAPHIC_NOTE (or the picture's @GRAPHIC_NOTE is missing). Fix the slides, then read the deck again.`, 'err'); blocked.push('update pictures'); }
    }
    // v1.37.3 each Temp section with the questions it brings (ID, slide), so the deck's questions from other sections are named
    if (temp.size) log(`${temp.size} other section(s) will be added as Temp (question sources): ${[...temp.keys()].map(t => `${t} (${oldQs.filter(q => q.source === t).map(q => `${q.id} on slide ${q.n}`).join(', ')})`).join('; ')}`);

    // Section terms: the Session tool refuses a Term 0 section in a session below Grade 11 unless the session is Foundation.
    for (const t of temp.keys()) if (!secInfo[t]) secInfo[t] = await api(`/fetch-section/${t}`, undefined, QAT).then(r => r.data).catch(() => null);
    const termIssues = [], termNotes = [];
    for (const [id, d] of Object.entries(secInfo)) {
      const st = secTerm(d); if (!st) continue;
      const isTemp = !pl.sections.some(s => s.sectionId === id);
      const what = isTemp ? `Temp section ${id} (source of question(s) ${oldQs.filter(q => q.source === id).map(q => `${q.id} on slide ${q.n}`).join(', ')})` : `Section ${id} “${esc(d.section_title || '')}”`;
      if (st === '0' && termS !== '0' && gradeN !== 11 && gradeN !== 12 && !isFoundation) termIssues.push(`${what} is <b>Term 0</b> in QMS (grade ${esc(secGrade(d) || '?')}).`);
      else if (termS && st !== termS) termNotes.push(`${what} is Term ${esc(st)} in QMS; the session is Term ${esc(termS)}.`);
    }
    termNotes.forEach(t => log(t, 'warn'));
    if (termIssues.length) {
      termIssues.forEach(t => log(t, 'err'));
      log(`The Session tool refuses Term 0 sections in a Grade ${esc(str(admin.grade))} Term ${esc(termS)} session (only Grade 11, Grade 12 or Foundation sessions take them), so the build would stop at “add sections”. Nothing was changed. Fix: use this term's section on the section slide, or for Temp sections use questions from this term's sections (or re-create those questions in this session's section).`, 'err');
      blocked.push('term 0 sections');
    }
    blocked.forEach(b => { log(esc(b), 'err'); if (b !== 'term 0 sections') wr((/\(slide (\d+)\)/.exec(b) || [])[1] || '', b, /not found in QMS/.test(b) ? 'Check the question ID on the slide.' : 'Re-create the question in this section, or use one from this subject.'); });
    if (blocked.length) log('Fix those questions in the deck (or re-create them in this section) and read the deck again. The script will not skip them silently.', 'err');
    if (newQs.some(q => q.images)) log('Add a @GRAPHIC_NOTE (Pictogram ID, Image ID or link) to the new questions above, then read the deck again.', 'err');

    // images: every slide image needs an ID or a link (from its alt text, or from the comment written on it)
    const slideImgs = sl.flatMap(s => (s.blocks || []).filter(b => b.type === 'image').map(b => ({ s, b })));
    if (slideImgs.length || qs.some(q => q.graphicNotes)) {
      log('Checking images…');
      const missing = [];
      for (const { s, b } of slideImgs) {
        if (!b.source || b.source.kind === 'link') continue;
        b.resolved = await resolveAsset(b.source);
        if (b.resolved) continue;
        if (b.source.kind !== 'image' && /pictogram: .*could not be decoded as an image/i.test(b.source.why)) {
          log(`Slide ${s.n}: the Session tool could not decode pictogram ${esc(b.source.id)}. ${local ? 'It is read directly here instead; if that fails, the run stops before anything is changed.' : 'Build will try direct placement, then PNG conversion. If both fail, it will send a placeholder to Graphic.'}`, 'warn');
        } else {
          missing.push(`slide ${s.n} (${b.source.id}${b.source.why ? `: ${esc(b.source.why)}` : ''})`);
        }
      }
      const byKind = k => slideImgs.filter(x => x.b.source && (k === 'link' ? x.b.source.kind === 'link' : x.b.source.kind !== 'link')).length;
      log(`Slide images: ${byKind('id')} by ID, ${byKind('link')} for Graphic (link or graphics_team note), ${pl.noSource.length} with no source. New questions with images: ${newQs.filter(q => q.idImages).length} by ID, ${newQs.filter(q => q.toGraphic).length} for Graphic.`);
      const gSlides = [...new Set(slideImgs.filter(x => x.b.source && x.b.source.kind === 'link').map(x => x.s.n))];
      if (gSlides.length) log(`This session must be sent to Graphic after building: ${gSlides.length} slide(s) have pictures that need the graphics team (slide${gSlides.length > 1 ? 's' : ''} ${gSlides.join(', ')}). The run sends it after building (it asks first) and stops before Export.`, 'warn');
      const gQs = newQs.filter(q => q.toGraphic);
      if (gQs.length) {
        log(`${gQs.length} new question(s) have pictures that need the graphics team (link or graphics_team note): ${gQs.map(q => `${esc(q.tmp || q.id)} (slide ${q.n})`).join(', ')}. “Existing assets” is left unticked for them; they wait in QMS as Pending Graphics.`, 'warn');
        // the Questions tool will ask for the session tag (the deck's name) and only accepts one from the sessions sheet
        const tags = await api('/session-tags', undefined, QAT).then(j => j.tags || null).catch(() => null);
        if (!tags) log(`Not checked: whether “${esc(slides.title || '')}” is in the sessions sheet (the Questions tool's tag list didn't load). Sending will ask for it.`, 'warn');
        else if (tags.includes(slides.title)) log(`Session tag for the Graphics sheet: “${esc(slides.title)}” (in the sessions sheet).`, 'ok');
        else { log(`The Questions tool will ask for this session's tag (the deck's name, “${esc(slides.title || '')}”), and it isn't in the sessions sheet (Sessions' Statuses). Rename the deck to the session's tag exactly, then read the deck again.`, 'err'); blocked.push('session tag not in the sessions sheet'); }
      }
      if (missing.length) wr('', `Picture IDs the Nagwa library lookup didn't find: ${missing.join(', ')}`, 'Check each ID (they are used anyway, but may come out wrong).');
      if (missing.length) log(`The library lookup didn't find these IDs: ${missing.join(', ')}. ${local ? 'They are tried directly now; if one can\'t be read, the run stops before anything is changed.' : 'They are used anyway: each is placed directly while building, or, if the Session tool refuses it, sent to Graphic as a placeholder linked to that picture (the log says which).'}`, 'warn');
      if (pl.noSource.length) {
        for (const n of new Set(pl.noSource)) wr(String(n).replace(/\D+/g, '') || n, 'A picture has no ID or link (not in its alt text, not in a comment on it)', 'Write the Pictogram ID, Image ID or link in the picture’s alt text.');
        log(`These slides have a picture with no ID or link, neither in its alt text nor in a comment on that picture: ${[...new Set(pl.noSource)].join(', ')}. Write “Graphics: &lt;ID or link&gt;” in each picture's alt text, then read the deck again.`, 'err');
        blocked.push('images without a source');
      }
    }
    if (local) {
      const gfx = [...new Set([...slideImgs.filter(x => x.b.source && x.b.source.kind === 'link').map(x => x.s.n), ...newQs.filter(q => q.toGraphic).map(q => q.n)])].sort((a, b) => a - b);
      const why = [gfx.length && `pictures for the graphics team (slide${gfx.length > 1 ? 's' : ''} ${gfx.join(', ')})`, temp.size && `questions from sections outside this session (${oldQs.filter(q => temp.has(q.source)).map(q => `${q.id} on slide ${q.n}`).join(', ')})`].filter(Boolean);
      if (why.length) { localRefuse(why); showReport(sid); return; }
    }
    if (dry) {
      if (moves.length) {
        try { const em = await jetEmail(); log(`Dry run: the move tool is reachable; the move job would be sent with your email ${esc(em)}. Nothing was moved.`, 'ok'); }
        catch (e) { log(`Dry run: the moves above need the move tool, which says: ${esc(e.message)} Open <a target="_blank" href="${JET_PAGE}">the move tool</a> and sign in before the real run.`, 'warn'); }
      }
      if (updQs.length) {
        log(`Dry run: checking the ${updQs.length} updated question(s) with the Questions tool's Preview (same IDs, no new IDs, nothing sent)…`, 'h');
        const fr = await qatFrame();
        try {
          for (const [secId, list] of groupBy(updQs, q => q.updTo)) {
            const pv = await qatPrepare(fr, secId, updText(list));
            if (pv.cards !== list.length || pv.errors) wr('', `Updated questions (section ${secId}): the Questions tool's Preview found ${pv.cards} of ${list.length}, ${pv.errors} with errors`, 'Check those questions’ text against the Questions tool’s format.');
            log(`Updates for section ${secId}: Preview found ${pv.cards} of ${list.length} question(s), ${pv.errors} with errors.`, pv.cards === list.length && !pv.errors ? 'ok' : 'err');
            const bad = await qatResolveIds(fr, list);
            if (list.some(q => q.idImages)) log(bad.length ? `Images by ID could not be fetched for: ${bad.map(q => q.id).join(', ')}.` : `Images by ID fetched for ${list.filter(q => q.idImages).length} updated question(s).`, bad.length ? 'err' : 'ok');
            oqLog(await qatOrderDirections(fr), list.map(q => q.id));
          }
        } finally { fr.f.remove(); }
        try { const em = await jetEmail(); log(`Dry run: the update tool is reachable; the update job would be sent with your email ${esc(em)}.`, 'ok'); }
        catch (e) { log(`Dry run: the updates need the update tool, which says: ${esc(e.message)} Open <a target="_blank" href="${JET_PAGE}">the tool</a> and sign in before the real run.`, 'warn'); }
      }
      const listening = [...newQs, ...updQs].filter(q => q.audios);
      if (listening.length) log(`Dry run: ${listening.length} listening question(s) have an audio_script: ${listening.map(q => `<span class="mono">${esc(q.tmp || q.id)}</span> (slide ${q.n}: ${(q.audios || []).map(a => (a.segments || []).filter((x, i, all) => all.findIndex(y => y.speaker === x.speaker) === i).map(x => `${esc(x.name || x.speaker)} ${x.voice}`).join(', ')).join('; ')})`).join(', ')}. The real run asks before generating their audio with the Questions tool; the Preview below is without it.`, 'ok');
      if (newQs.length) {
        log(`Dry run: checking the ${newQs.length} new question(s) with the Questions tool's Preview (no IDs reserved, nothing sent)…`, 'h');
        const fr = await qatFrame();
        try {
          const bySec = new Map(); newQs.forEach(q => { const k = q.sec.sectionId; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(q); });
          for (const [secId, list] of bySec) { const pv = await qatPrepare(fr, secId, list.map(q => q.text).join('\n---\n'));
            if (pv.cards !== list.length || pv.errors) wr('', `New questions (section ${secId}): the Questions tool's Preview found ${pv.cards} of ${list.length}, ${pv.errors} with errors`, 'Check those questions’ text against the Questions tool’s format.');
            log(`Section ${secId}: Preview found ${pv.cards} of ${list.length} question(s), ${pv.errors} with errors.`, pv.cards === list.length && !pv.errors ? 'ok' : 'err');
            const bad = await qatResolveIds(fr, list);
            if (list.some(q => q.idImages)) log(bad.length ? `Images by ID could not be fetched for: ${bad.map(q => q.tmp).join(', ')}.` : `Images by ID fetched for ${list.filter(q => q.idImages).length} question(s).`, bad.length ? 'err' : 'ok');
            oqLog(await qatOrderDirections(fr), list.map(q => q.tmp)); }
        } finally { fr.f.remove(); }
      }
      { const tagged = sl.filter(s => s.layoutTag), names = [...new Set(tagged.map(s => s.layoutTag))];
        log(tagged.length ? `Layouts tagged on ${tagged.length} of ${sl.length} slide(s): ${names.map(esc).join(', ')}. ${tagged.filter(s => !LAYOUT_TEMPLATES.includes(layoutBase(s.layoutTag))).length ? 'Slides whose layout has no template yet are built the usual way.' : ''}` : 'No slide has a layout tag (layout: …), so slides are laid out from what the deck shows.', tagged.length ? 'ok' : ''); }
      log('Dry run: building one slide preview to check the layout…', 'h');
      const s0 = sl.find(s => !s.reuse && s.tables.length) || sl.find(s => !s.reuse);
      if (s0) {
        // the server only compiles a slide whose section is already in the session; a dry run must not add it
        const cur = await getSession(sid).catch(() => null);
        const inSession = cur && (cur.sections || []).some(x => s0.sec && x.sectionId === s0.sec.sectionId);
        if (!inSession) log('Slide preview skipped: this session doesn\'t have its sections yet, and a dry run doesn\'t add them. The real run adds the sections first, then builds and previews every slide.', 'warn');
        else {
          try {
            const ew = await api('/new-session/slide-widget/ensure-workspace', { sessionId: sid, slideId: null });
            const p = buildSlide(s0, s0.sec ? s0.sec.title || secInfo[s0.sec.sectionId].section_title : '', meta);
            const c = await api('/new-session/slide-widget/compile', { sessionId: sid, slideId: ew.slideId, sourceSlideId: null, sourceSessionId: null, ...p, assets: [], previewOnly: true, editorKind: 'widget' });
            log(`Preview of slide ${s0.n}: <a target="_blank" href="${SAT}/asset?path=${encodeURIComponent(c.previewPngPath)}">open</a>`, 'ok');
          } catch (e) { log(`Slide preview could not be built (${esc(e.message)}). This doesn't block the real run.`, 'warn'); }
        }
      }
      showReport(sid);
      log('Dry run finished. Nothing was sent, published or added.', 'ok'); window.__d2m = { pl, meta }; return;
    }
    const badVoice = qs.filter(q => (q.audios || []).some(a => a.errors.length));
    if (badVoice.length) log(`A voice in the audio_script of ${badVoice.map(q => `${esc(q.tmp || q.id)} (slide ${q.n})`).join(', ')} is not one of the Questions tool's voices (see above). Fix it, then read the deck again.`, 'err');
    if (blocked.length || termBlock || newQs.some(q => q.images) || badVoice.length) { showReport(sid); return; }
    const localRun = local ? { helper, sid, deckId: deckIdOf(url), slides, pl, meta, want: needIds, qs, sl, moving } : null;
    if (local) {
      // the whole XML once, with stand-ins for the IDs: what the quality team's builder refuses is known before anything is sent
      if (!await localPictures(sl)) { showReport(sid); return; }
      localRun.xml = await localTrial(localRun);
      if (!localRun.xml) { showReport(sid); return; }
    }
    if (local ? (newQs.length + updQs.length + moves.length) && !await checkpoint('read the deck and checked the plan (nothing changed yet).',
      'the question steps in QMS (listed above), one at a time; then the package is made on this PC.', 'start', 'Nothing was changed.') : !await checkpoint('read the deck and checked the plan (nothing changed yet).',
      `open session ${sid} and check that it is empty, then ${newQs.length ? `prepare the ${newQs.length} new question(s) in the Questions tool` : 'build the session'}.`,
      'start', 'Nothing was changed.')) return;
    const pendingGraphics = new Set();

    // Open the draft WITH the session's details (an empty one made the tool assume Term 0 and leave the title blank).
    // The tool's own key names are not documented, so the title is sent under the likely names; unknown keys are ignored by the tool.
    const T = str(admin.metasession_title) || pl.title || '';
    const draftMeta = { ...admin, ...(T ? { metasession_title: T, title: T, sessionTitle: T, session_title: T } : {}) };
    let sess = null;
    if (!local) {
      await api('/new-session/open', { sessionId: sid, metadata: draftMeta });
      await fillDraftDetails('when opening');
      sess = await getSession(sid);
    }
    if (sess && (sess.items || []).length) {
      // Already built (e.g. an earlier run stopped before Export)? Then finish it instead of rebuilding.
      const inSess = new Set(sess.items.filter(x => x.kind !== 'slide').map(x => normQ(x.questionId)));
      const deckQs = qs.filter(q => q.id && !q.blocked).flatMap(q => qEntries(q).map(e => normQ(e.questionId)));
      const slidesIn = sess.items.filter(x => x.kind === 'slide').length;
      const slideItems = sess.items.filter(x => x.kind === 'slide');
      const deckSet = new Set(deckQs), foreign = [...inSess].filter(id => id && !deckSet.has(id));
      // Built (fully or part-way) from this deck by an earlier run: slides are built in deck order (their relative order
      // stays the same after the order save), so the session's slides are the deck's first N explanation slides.
      // Every later step checks first, so continuing does only what is missing (slides, questions, order & notes, title, Export).
      const qIn = deckQs.filter(id => inSess.has(id)).length;
      // v1.37.4 new questions are fine when the session is clearly this deck's (it has some of its questions, and none from elsewhere)
      if ((newQs.length && !qIn) || slidesIn > sl.length || foreign.length)
        throw new Error(`Session ${sid} already has ${sess.items.length} item(s), and they don't match this deck (${slidesIn} slide(s) for ${sl.length} in the deck${foreign.length ? `; questions not in this deck: ${foreign.slice(0, 5).join(', ')}` : ''}${newQs.length ? `; the deck still has ${newQs.length} new question(s)` : ''}). Press “Clear draft…” in this panel (or Clear Draft in the tool) first, or pick another session.`);
      if (!await checkpoint(`found session ${sid} already ${!newQs.length && qIn === deckQs.length && slidesIn === sl.length ? 'built' : 'part-built'} from this deck: ${slidesIn} of ${sl.length} slide(s), ${qIn} of ${deckQs.length} question(s).${newQs.length ? ` ${newQs.length} new question(s) in the deck are not in QMS yet: ${newQs.map(q => `<span class="mono">${esc(q.tmp)}</span> (slide ${q.n})`).join(', ')}.` : ''}`,
        (newQs.length ? 'prepare the new question(s) in the Questions tool (it asks before sending), then ' : '') + 'continue it: build only the missing slides, add only the missing questions, save the order and teacher notes, set the title, then Export. Nothing is done twice.',
        'continue this session', 'Nothing was changed.')) return;
      sl.slice(0, slidesIn).forEach((s, k) => { s.slideId = slideItems[k].slideId; });
    }

    // updates of published questions (question_status: update) go first, so they can be published while the session is built
    const updJobs = await sendUpdates(updQs);
    if (updJobs === null) return;

    // new questions → QMS
    const idMap = [];
    if (newQs.length) {
      ui.stage('qms');
      const bySec = new Map(); newQs.forEach(q => { const k = q.sec.sectionId; if (!bySec.has(k)) bySec.set(k, []); bySec.get(k).push(q); });
      const fr = await qatFrame();
      try {
        for (const [secId, list] of bySec) {
          log(`Preparing ${list.length} new question(s) for section ${secId}…`, 'h');
          const text = list.map(q => q.text).join('\n---\n');
          const auds = audioItems(list, q => `question ${q.tmp} (slide ${q.n})`);
          if (auds.length && !await checkpoint(`${auds.length} listening question(s) in section ${secId} have an audio_script: ${list.filter(q => q.audios).map(q => `<span class="mono">${esc(q.tmp)}</span>`).join(', ')}.`,
            `generate their audio with the Questions tool's Generate Audio (${voicesText(auds)}) and put it at the end of each question's stem, as its Insert Audio does. Nothing is sent to QMS yet.`,
            'generate audio', `No audio was generated and nothing was sent for section ${secId}.`)) return;
          const pv = await attempt(`Preview the new questions of section ${secId}`, async () => {
            const pv = await qatPrepare(fr, secId, text, auds.length ? auds : null);
            if (pv.cards !== list.length || pv.errors) throw new Error(`The Questions tool previewed ${pv.cards} of ${list.length} question(s) with ${pv.errors} error(s). Open the Questions tool, paste them in to see the problem.`);
            const badImg = await qatResolveIds(fr, list);
            if (badImg.length) throw new Error(`The Questions tool could not fetch the image by ID for: ${badImg.map(q => q.tmp).join(', ')}. Check the IDs in their @GRAPHIC_NOTE.`);
            oqLog(await qatOrderDirections(fr), list.map(q => q.tmp), true);
            return pv;
          }, 'If it is a sign-in or loading problem, sign in to the Questions tool in another tab, then Retry. If the question text itself is wrong, fix the deck and read it again.');
          if (list.some(q => q.toGraphic)) log(`${list.filter(q => q.toGraphic).length} of these question(s) have an image link, so they go to Graphic and will wait in QMS as Pending Graphics.`, 'warn');
          if (!await checkpoint(`the Questions tool previewed ${pv.cards} of ${list.length} new question(s) for section ${secId} with 0 errors.`,
            'Create JSON: this reserves real QMS IDs for these questions (nothing is sent to QMS yet).',
            'reserve IDs', `Nothing was sent to QMS and no IDs were reserved for section ${secId}.${idMap.length ? ' Questions of earlier sections are already in QMS.' : ''}`)) return;
          const ids = await attempt('Create JSON (reserve QMS IDs)', async () => {
            const ids = await qatCreateJson(fr);
            if (ids.length !== list.length) throw new Error(`Create JSON returned ${ids.length} ID(s) for ${list.length} question(s).`);
            return ids;
          });
          list.forEach((q, i) => { q.id = ids[i]; q.source = secId; idMap.push([q.tmp, ids[i], q.n]); });
          log(list.map((q, i) => `<span class="mono">${esc(q.tmp)}</span> → <b class="mono">${ids[i]}</b>`).join(' · '));
          if (!await checkpoint(`reserved QMS IDs for ${list.length} question(s) (listed above).`,
            `send ${list.length} question(s) to QMS. They arrive unpublished; you publish them yourself in QMS.`,
            `send ${list.length} to QMS`, 'Nothing was sent to QMS. The reserved IDs stay unused.')) return;
          // Sending is never repeated automatically (a second send could duplicate questions in QMS).
          // Retry is offered only when the job was never created (no job ID came back).
          const { jobId, job } = await attempt(`Send ${list.length} question(s) to QMS`, async () => {
            try { return await critical(() => qatSend(fr, list.some(q => q.toGraphic) ? slides.title || '' : '')); }
            catch (e) { if (e.notPosted) throw e; throw new Stopped(`Send to QMS stopped: ${e.message} The questions may already be in QMS, so Deck → MT will not send them again by itself. Reading the deck again is safe only after checking QMS.`); }
          }, 'The Send button did not send anything, so Retry cannot create duplicates.');
          const st = (job.job_status_payload || job.file_status_payload || {}).questions || [];
          if (new Set(st.map(x => String(x.id || x.question_id || '').split('.')[0])).size !== list.length) log(`QMS job ${jobId} holds ${st.length} question(s) for the ${list.length} sent. ⚠ Check the job in QMS.`, 'warn');
          const bad = st.filter(x => x.status !== 'passed' && x.status !== 'pending_graphics');
          if (bad.length) throw new Error(`QMS job ${jobId}: ${bad.length} question(s) did not pass: ${bad.map(b => b.id + ' ' + (b.status) + (b.error ? ' (' + b.error + ')' : '')).join('; ')}`);
          st.filter(x => x.status === 'pending_graphics').forEach(x => pendingGraphics.add(x.id));
          // remember them: a later run of this deck reuses these IDs instead of creating the questions again
          rememberIds(list.map(q => [q.tmp, q.id]), jobId);
          log(`QMS job ${jobId}: ${st.filter(x => x.status === 'passed').length} passed` + (pendingGraphics.size ? `, ${st.filter(x => x.status === 'pending_graphics').length} waiting for Graphic (they can be published once Graphic finishes).` : '.'), 'ok');
          // put the real IDs back into the deck, on the slides where the temporary IDs were
          await writeIdsToDeck(url, list.map(q => [q.tmp, q.id]));
          const open = btn('Open the QMS job', () => window.open(`https://qms.nagwa.com/questions/${jobId}`, '_blank'));
          log(`Publish now: open the QMS job, ${HOW} there (it ticks every question), press Publish, then come back and press Continue.`);
          if (!await ask('I published them, continue', [open])) { log('Stopped before building the session. The questions are in QMS, unpublished. Reading the deck again later reuses them (they are not created twice).', 'warn'); return; }
          // v1.33.5 check now that QMS really has them in their section (the session refuses them later otherwise, with “not part of the source QMS Section”)
          for (;;) {
            const missing = [];
            for (const q of list) if (!pendingGraphics.has(q.id) && await qmsSectionOf(q.id) !== String(secId)) missing.push(q);
            if (!missing.length) break;
            log(`QMS doesn't show ${missing.length} of these question(s) in section ${secId} yet: ${missing.map(q => `<b class="mono">${q.id}</b> (slide ${q.n}, ${esc(q.tmp)})`).join(', ')}. Usually the job isn't published yet (or QMS is still publishing): publish it, wait a minute, then check again.`, 'warn');
            if (!await ask('Check again', [open])) { log('Stopped before building the session. The questions are in QMS, unpublished. Reading the deck again later reuses them (they are not created twice).', 'warn'); return; }
          }
        }
      } finally { fr.f.remove(); }
      const csv = 'deck_placeholder,qms_id,slide\n' + idMap.map(r => r.join(',')).join('\n');
      log(`New IDs: <a download="${sid}_new_question_ids.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}">download the ID map (CSV)</a>.`, 'ok');
    }

    // Full Curriculum: move the questions from other sections into this session's sections (before the sections are added)
    if (moves.length) {
      ui.stage('qms');
      log(`Moving ${moves.length} question(s) into this session's sections…`, 'h');
      const email = await attempt('Check your sign-in to the move tool', jetEmail, 'The move tool is the JSON Editor Tool on this site; sign in there with your Nagwa account, then Retry.');
      const toSend = moves.filter(m => !m.jobId);
      if (toSend.length) {
        if (!await checkpoint(`${newQs.length ? 'the new questions are in QMS. ' : ''}${toSend.length} question(s) are in sections outside this session (listed above).`,
          `move them with the move tool: one update job to QMS with your email ${esc(email)}. Same IDs; each question leaves its old section once you publish the job in QMS.`,
          `move ${toSend.length} question(s)`, 'Nothing was moved and the session was not changed.')) return;
        const zip = await attempt('Prepare the move (read the questions and sections)', () => qsaZip(toSend));
        const jobId = await attempt('Send the move to QMS', async () => {
          try { return await critical(() => qsaSend(zip.blob, zip.ids, email)); }
          catch (e) { if (e.notPosted) throw e; throw new Stopped(`Move stopped: ${e.message}`); }
        }, 'The move tool refused it, so nothing was sent; Retry is safe.');
        toSend.forEach(m => { m.jobId = jobId; movesSent[m.id] = { to: m.to, from: m.from, jobId, at: new Date().toISOString() }; });
        saveMoves();
        log(`Move job ${esc(jobId)} sent to QMS (${toSend.length} question(s)).`, 'ok');
      }
      const jobs = [...new Set(moves.map(m => m.jobId))];
      const opens = jobs.map((j, k) => btn(jobs.length > 1 ? `Open move job ${k + 1} in QMS` : 'Open the move job in QMS', () => window.open(`https://qms.nagwa.com/questions/update/questions/${j}`, '_blank')));
      const stopMsg = 'Stopped before building the session. The move job is in QMS, unpublished; once it is published, reading the deck again goes on from there (it is not sent twice).';
      let published = false;
      if (canPublish()) {
        const how = await askPublish(`move job${jobs.length > 1 ? 's' : ''} ${jobs.map(esc).join(', ')} ${jobs.length > 1 ? 'are' : 'is'} in QMS (Update Published Questions), unpublished.`, `the move (${moves.length} question(s))`, stopMsg.replace('Stopped before building the session. ', ''), opens);
        if (!how) return;
        if (how === 'confirmed') published = true;  // section membership is verified below
        if (how === 'auto') {
          published = true;
          for (const j of jobs) {
            const ids = moves.filter(m => m.jobId === j).map(m => m.id);
            log(`Publishing move job ${esc(j)} in QMS (${ids.length} question(s))…`);
            const r = await critical(() => qmsPublish(j, ids));
            if (r.ok) log(`Move job ${esc(j)} published in QMS.`, 'ok');
            else { published = false; log(`Publishing move job ${esc(j)} did not work: ${esc(r.error)} Publish it yourself (button below).`, 'warn'); }
          }
        }
      }
      if (!published) {
        log(`Publish the move now: open the job in QMS (Update Published Questions; wait until it is no longer “Processing…”), press Publish on the question(s), then come back and press Continue.`);
        if (!await ask('I published the move, continue', opens)) { log(stopMsg, 'warn'); return; }
      }
      await attempt('Check the moved questions in QMS', async () => {
        let late = [];
        for (let k = 0; k < 6; k++) {  // QMS may take a moment to show a published move
          late = [];
          for (const m of moves) {
            const pq = await api(`/fetch-parent-question/${m.id}`, undefined, QAT).catch(() => null);
            const q = pq && (isObj(pq.data) ? pq.data : pq);
            if (!q || String(q.section_id) !== String(m.to)) late.push(`${m.id} (still in ${q ? q.section_id : '?'}, should be in ${m.to})`);
          }
          if (!late.length) break;
          await sleep(5000);
        }
        if (late.length) throw Object.assign(new Error(`not moved yet: ${late.join(', ')}.`), { openUrl: `https://qms.nagwa.com/questions/update/questions/${moves[0].jobId}`, openLabel: 'Open the move job in QMS' });
        moves.forEach(m => { delete movesSent[m.id]; }); saveMoves();
      }, 'Publish the move job in QMS (Update Published Questions), then Retry.');
      log(`${moves.length} question(s) moved: ${moves.map(m => `${m.id} → ${m.to}`).join(', ')}.`, 'ok');
    }

    if (local) {
      if (updQs.length && !await updatesPublished(updQs, updJobs)) return;
      if (newQs.length || updQs.length || moving.size || reused.length) localRun.xml = await localFinal(localRun);
      return buildHere(localRun);
    }

    // sections
    if (!await checkpoint(newQs.length ? `${newQs.length} new question(s) are in QMS and published.` : 'all questions already exist in QMS.',
      `add ${pl.sections.length} section(s) to the session${temp.size ? ` and ${temp.size} Temp section(s) for questions from other sections` : ''}.`,
      'add sections', `The session was not changed.${newQs.length ? ' The new questions stay in QMS.' : ''}`)) return;
    log('Building the session…', 'h');
    ui.stage('sections');
    sess = await getSession(sid);
    const have = new Set((sess.sections || []).map(s => s.sectionId));
    const secBefore = (sess.sections || []).length; let secAdded = 0;
    // say which section failed and what QMS says about it
    // the draft's own settings (everything except the big lists), for diagnosis
    function draftSettings(s) { return Object.fromEntries(Object.entries(s || {}).filter(([k]) => !/^(items|slideRefs|sections|slides|questions)$/.test(k))); }
    const addSection = async (id, sectionType) => {
      const body = () => ({ sessionId: sid, sectionId: id, expectedRevision: sess.revision, ...(sectionType ? { sectionType } : {}) });
      sess = await getSession(sid);
      const sent1 = body();
      try { await api('/new-session/sections/add-from-qms', sent1); return; }
      catch (e) {
        const d = secInfo[id] || {};
        const what = `Adding section ${id}${sectionType ? ` as ${sectionType}` : ''} failed: ${e.message} (QMS says: term ${secTerm(d) || '?'}, grade ${secGrade(d) || '?'}, type ${d.section_type || '?'}; session: Grade ${str(admin.grade)}, Term ${termS || '?'}, ${courseType || 'type ?'}). Sections added before it: ${[...have].join(', ') || 'none'}.`;
        if (!/term\s*0/i.test(e.message)) throw new Error(what);
        // Term 0 although neither the section nor the session is Term 0: look at what the session draft holds
        log(esc(what), 'err');
        const draft1 = draftSettings(await getSession(sid).catch(() => ({})));
        log(`What the session draft holds now (read only):<pre style="white-space:pre-wrap;font-size:11px;padding:6px;max-height:180px;overflow:auto">${esc(JSON.stringify(draft1, null, 1))}</pre>`);
        log(`The session's details from the tool (used to fill the draft):<pre style="white-space:pre-wrap;font-size:11px;padding:6px;max-height:140px;overflow:auto">${esc(JSON.stringify(admin, null, 1))}</pre>`);
        if (!await checkpoint(`found the cause to try: the draft was opened with empty details, so its term may be 0.`,
          `re-open the session draft with the session's own details (grade ${esc(str(admin.grade))}, term ${esc(termS)}, ${esc(courseType || 'type')}) and add section ${id} again, once.`,
          'retry with session details', `Section ${id} was not added. The draft settings above show what the Session tool holds.`)) throw new Stopped(`Stopped. Section ${id} was not added.`);
        let e2 = null;
        try {
          await api('/new-session/open', { sessionId: sid, metadata: admin });
          sess = await getSession(sid);
          await api('/new-session/sections/add-from-qms', body());
          log(`Section ${id} added after re-opening the draft with the session's details. (Remember for next version: open the draft with the details from the start.)`, 'ok');
          return;
        } catch (err) { e2 = err; }
        const draft2 = draftSettings(await getSession(sid).catch(() => ({})));
        const report = [
          `Session Authoring Tool: add-from-qms refuses a section with "Term 0" although neither the session nor the section is Term 0.`,
          `Session ${sid} (metasession): Grade ${str(admin.grade)}, Term ${termS}, ${courseType}.`,
          `Section ${id}: QMS term ${secTerm(d) || '?'}, section_type ${d.section_type || '(none)'}.`,
          `1) POST /new-session/open {sessionId, metadata:{}} then POST /new-session/sections/add-from-qms ${JSON.stringify(sent1)} -> ${e.message}`,
          `2) POST /new-session/open {sessionId, metadata: <adminMetadata from /session-metadata>} then add-from-qms again -> ${e2.message}`,
          `Draft settings after step 1: ${JSON.stringify(draft1)}`,
          `Draft settings after step 2: ${JSON.stringify(draft2)}`,
          `adminMetadata: ${JSON.stringify(admin)}`,
        ].join('\n');
        log(`The retry failed too (${esc(e2.message)}), so the cause is inside the Session tool or this session's stored settings, not in the deck. Copy this report for the Session tool's maintainers:<textarea readonly style="width:100%;box-sizing:border-box;height:150px;font:11px monospace;margin-top:4px">${esc(report)}</textarea>`, 'err');
        throw new Error(`Section ${id} could not be added (see the report above). Nothing else was changed.`);
      }
    };
    // each section is one retryable step; on Retry, a section that went in meanwhile is not added twice
    const sectionIn = async id => ((await getSession(sid)).sections || []).some(x => x.sectionId === id);
    const addOnce = (id, type) => attempt(`Add section ${id}`, async () => { if (await sectionIn(id)) return; await addSection(id, type); });
    for (const s of pl.sections) {
      if (!have.has(s.sectionId)) { await addOnce(s.sectionId, s.type && s.type !== 'regular' ? s.type : null); have.add(s.sectionId); secAdded++; }
      else await attempt(`Refresh section ${s.sectionId}`, async () => { sess = await refreshSection(sid, s.sectionId); });
    }
    for (const t of temp.keys()) if (!have.has(t)) { await addOnce(t, 'temp'); have.add(t); secAdded++; }
    log(`Sections ready (${have.size}).`, 'ok');
    countCheck('Sections in the session', secBefore, ((await getSession(sid)).sections || []).length, secAdded);

    // slides
    if (!await checkpoint(`${have.size} section(s) are in the session.`,
      `build and add ${sl.length} explanation slide(s)${sl.some(s => s.reuse) ? ` (${sl.filter(s => s.reuse).length} copied from other sessions)` : ''} (text, tables${sl.some(s => (s.blocks || []).some(b => b.type === 'image')) ? ', images' : ''}).`,
      'build slides', 'The sections are in the session; no slides were built.' + RESTART)) return;
    ui.stage('slides');
    sess = await getSession(sid);
    const titles = Object.fromEntries((sess.sections || []).map(s => [s.sectionId, s.title]));
    let placeholders = 0, phNew = 0; const phSlides = new Set(); // v1.28 slides with Graphic placeholders (recompiled after Fetch images)
    const slidesOf = x => (x.items || []).filter(i => i.kind === 'slide').length;
    const slBefore = slidesOf(sess); let slBuilt = 0;
    for (const [i, s] of sl.entries()) {
      if (s.slideId) { // built by an earlier run that stopped part-way
        const n0 = (s.blocks || []).filter(b => b.type === 'image' && b.source && (b.source.kind === 'link' || b.toGraphic)).length;
        placeholders += n0; if (n0) phSlides.add(s.slideId);
        log(`Slide ${s.n} (${i + 1}/${sl.length}): already built earlier as ${s.slideId}.`);
        continue;
      }
      ui.progress(i, sl.length, 'Building slides');
      if (s.reuse) { // v1.29 copy an existing slide (the tool's own add-slide, as its slide search does)
        const line = log(`Slide ${s.n} (${i + 1}/${sl.length}): copying slide ${s.reuse.slideId} from session ${s.reuse.sessionId}…`);
        let got = '';
        await attempt(`Copy slide ${s.n}`, async () => {
          if (got && ((await getSession(sid)).items || []).some(x => x.kind === 'slide' && x.slideId === got)) return;
          const res = await api('/new-session/add-slide', { sessionId: sid, sourceSlideId: s.reuse.slideId, sourceSessionId: s.reuse.sessionId, sectionId: s.sec ? s.sec.sectionId : null });
          got = String((res && res.slideId) || '').trim();
          if (!got) throw new Error(`The Session tool did not copy slide ${s.reuse.slideId} (check the slide ID and its source_session_id on slide ${s.n}).`);
        }, `Check slide ${s.n}: slide_id ${s.reuse.slideId} must be a slide of session ${s.reuse.sessionId}.`);
        s.slideId = got; slBuilt++; line.innerHTML = `Slide ${s.n} (${i + 1}/${sl.length}): copied ✓ from session ${s.reuse.sessionId} <span class="mono" style="opacity:.7">${got}</span>`;
        continue;
      }
      const line = log(`Slide ${s.n} (${i + 1}/${sl.length}): compiling…`);
      let ew = null, ph = 0; // kept across retries: a slide that was saved before the error is not built again
      const inSession = async () => !!ew && ((await getSession(sid)).items || []).some(x => x.kind === 'slide' && x.slideId === ew.slideId);
      await attempt(`Build slide ${s.n}`, async () => {
        if (await inSession()) return;
        ew = await apiPatient('/new-session/slide-widget/ensure-workspace', { sessionId: sid, slideId: null }, `Slide ${s.n}`);
        const prep = await prepareImages(s, sid, ew.slideId, b => buildSlide(s, s.sec ? titles[s.sec.sectionId] || s.sec.title : '', meta, b)); ph = prep.placeholders;
        let p = buildSlide(s, s.sec ? titles[s.sec.sectionId] || s.sec.title : '', meta, prep.imgs), c;
        const compile = () => apiPatient('/new-session/slide-widget/compile', { sessionId: sid, slideId: ew.slideId, sourceSlideId: null, sourceSessionId: null, ...p, assets: p.assets || [], previewOnly: false, editorKind: 'widget' }, `Slide ${s.n} compile`);
        // v1.32 a slide tagged with a layout is written from its template; if the template doesn't fit or doesn't compile, the usual way
        if (s.layoutTag && !p.template && s.layoutWhy && !s.layoutLogged) { s.layoutLogged = true; log(`Slide ${s.n}: layout ${esc(s.layoutTag)} not used (${esc(s.layoutWhy)}); built the usual way.`, 'warn'); }
        if (p.template) {
          try { c = await compile(); s.layout = 'template'; }
          catch (e) { if (BUSY(e.status)) throw e; log(`Slide ${s.n}: the ${esc(s.layoutTag)} template did not compile (${esc(e.message)}); building it the usual way instead.`, 'warn'); s.noTemplate = true; p = buildSlide(s, s.sec ? titles[s.sec.sectionId] || s.sec.title : '', meta, prep.imgs); }
        }
        if (!c && p.structured) {
          // v1.33 in the Session tool's own layouts (no override); if the tool will not compile that, drawn like the deck instead
          try { c = await compile(); s.layout = 'structured'; s.structured = p.structured; }
          catch (e) { if (BUSY(e.status)) throw e; log(`Slide ${s.n}: the Session tool's ${esc(p.structured === 'cells' ? 'table' : 'column')} layout did not compile (${esc(e.message)}); drawing it like the deck instead.`, 'warn'); s.noStruct = true; p = buildSlide(s, s.sec ? titles[s.sec.sectionId] || s.sec.title : '', meta, prep.imgs); }
        }
        if (!c && p.widgetCanvas.exportMode === 'absolute') {
          // drawn like the deck (cards); if the tool will not compile that, the slide is built the usual way instead
          try { c = await compile(); s.layout = 'cards'; }
          catch (e) { if (BUSY(e.status)) throw e; log(`Slide ${s.n}: the card layout did not compile (${esc(e.message)}); building it as one column instead.`, 'warn'); s.flowOnly = true; p = buildSlide(s, s.sec ? titles[s.sec.sectionId] || s.sec.title : '', meta, prep.imgs); c = await compile(); }
        } else if (!c) c = await compile();
        if (c && c.previewPngPath) s.preview = c.previewPngPath;
        await apiPatient('/new-session/slide-widget/save', { sessionId: sid, slideId: ew.slideId, sourceSlideId: null, sourceSessionId: null, ...p, assets: p.assets || [], addToSession: true, editorKind: 'widget' }, `Slide ${s.n} save`, inSession);
      });
      placeholders += ph; if (ph) { phSlides.add(ew.slideId); phNew += ph; }
      s.slideId = ew.slideId; slBuilt++; line.innerHTML = `Slide ${s.n} (${i + 1}/${sl.length}): built ✓${s.layout === 'structured' ? ({ listen: ' in the Session tool’s columns (pictures beside the words)', cards: ' in the Session tool’s columns (word cards)', cells: ' with the pictures inside the table' })[s.structured] : s.layout === 'cards' ? ' as cards, like the deck' : s.layout === 'template' ? ` from the ${esc(s.layoutTag)} template` : ''} <span class="mono" style="opacity:.7">${ew.slideId}</span>`;
    }

    ui.progress(0, 0);
    countCheck('Slides in the session', slBefore, slidesOf(await getSession(sid)), slBuilt);
    // questions, in deck order, anchored after the item before them
    const useQs = qs.filter(q => !q.blocked);
    if (!await checkpoint(`${sl.length} slide(s) built and added.`,
      `add ${questionCount(useQs)} question(s) to the session in deck order.`,
      'add questions', 'Sections and slides are in the session; no questions were added.' + RESTART)) return;
    let prev = null, run = null; const runs = [];
    for (const it of pl.items) {
      if (it.kind === 's') { prev = it.recap ? null : { kind: 'slide', slideId: it.slideId, sec: it.sec && it.sec.sectionId }; run = null; continue; }
      if (it.blocked) continue;
      const anchor = prev && prev.sec === it.sec.sectionId ? (prev.kind === 'slide' ? { kind: 'after', after: { kind: 'slide', slideId: prev.slideId } } : { kind: 'after', after: { kind: 'question', questionId: prev.questionId, role: prev.role } }) : { kind: 'start' };
      if (!run || run.sec !== it.sec.sectionId) { run = { sec: it.sec.sectionId, anchor, qs: [] }; runs.push(run); }
      run.qs.push(it); const last = qEntries(it).slice(-1)[0]; prev = { kind: 'q', questionId: last.questionId, role: last.role, sec: it.sec.sectionId };
    }
    ui.stage('questions');
    let qAdded = 0, runN = 0;
    const questionsInSession = async () => new Set(((await getSession(sid)).items || []).filter(x => x.kind !== 'slide').map(x => normQ(x.questionId)));
    const qBefore = (await questionsInSession()).size;
    for (const r of runs) {
      ui.progress(runN++, runs.length, 'Adding questions');
      // one retryable step per run; on Retry only the questions not yet in the session are added (the exact order is set later)
      await attempt(`Add ${questionCount(r.qs)} question(s) to section ${r.sec}`, async () => {
        const inS = new Set(((await getSession(sid)).items || []).filter(x => x.kind !== 'slide').map(x => normQ(x.questionId)));  // part by part (v1.33.2)
        let todo = r.qs.filter(q => !q.later && qEntries(q).some(e => !inS.has(e.questionId)));
        if (!todo.length) return;
        // v1.33.2: a multi-part question goes in part by part (BASE.01, BASE.02 …), each part with its own role, as the Session tool's own deck import does
        const entries = qsList => qsList.flatMap(q => qEntries(q).filter(e => !inS.has(e.questionId)).map(e => ({ ...e, source: q.source })));
        const body = qsList => ({ sessionId: sid, expectedRevision: sess.revision, operation: 'add_ordered', questions: entries(qsList).map((e, i) => ({ questionId: e.questionId, sectionId: r.sec, sourceSectionId: e.source || r.sec, role: e.role, sourceOrder: i })), insertBoundaryBySection: { [r.sec]: r.anchor } });
        sess = await getSession(sid);
        let res;
        try { res = await api('/new-session/questions/add-batch', body(todo)); }
        catch (e) {
          // v1.33.5 “This Question is not part of the source QMS Section”: the session keeps its own copy of each section's
          // question list, taken when the section was added. Refresh that copy from QMS and try once more; if it still fails,
          // say which questions QMS doesn't have in that section, and where they are
          if (/not part of the source QMS Section/i.test(e.message || '')) {
            const srcs = [...new Set(entries(todo).map(x => String(x.source || r.sec)))], inSessSecs = new Set(((await getSession(sid)).sections || []).map(x => String(x.sectionId)));
            for (const sc of srcs.filter(x => inSessSecs.has(x))) await refreshSection(sid, sc).catch(() => null);
            sess = await getSession(sid);
            try { res = await api('/new-session/questions/add-batch', body(todo)); log(`The session's copy of section${srcs.length > 1 ? 's' : ''} ${srcs.join(', ')} was older than QMS; refreshed it, and the questions went in.`, 'ok'); }
            catch (e2) {
              if (!/not part of the source QMS Section/i.test(e2.message || '')) throw e2;
              // v1.33.6 the question's own QMS record decides (the section's question list can lag behind it: Maria, G6, 7 questions
              // all named although QMS had 6 of them in the right section)
              const why = [], fine = [];
              for (const q of todo) {
                const src = String(q.source || r.sec), at = await qmsSectionOf(q.id);
                if (at === src) { fine.push(q.id); continue; }
                why.push(`${q.id} (slide ${q.n}${q.tmp ? `, ${q.tmp} in the deck` : ''}): ` +
                  (!at ? (q.tmp || q.fromMemory ? 'QMS doesn\'t show it yet: publish its job in QMS.' : 'QMS doesn\'t know this ID: check it in the deck.')
                    : moving.has(q.id) ? `still in section ${at}, not ${src}: publish its move job in QMS.`
                    : `QMS has it in section ${at}, not ${src}${inSessSecs.has(at) ? '' : ' (that section is not in this session)'}.`));
              }
              throw new Error(why.length ? `The session refused this batch of ${todo.length} question(s) because of ${why.length === 1 ? 'this one' : `these ${why.length}`}: ${why.join(' | ')}${fine.length ? ` (the other ${fine.length} are fine; they go in with it on Retry).` : ''}`
                : `The session refused these questions as “not part of the source QMS Section”, but QMS has each one in section ${[...new Set(todo.map(q => String(q.source || r.sec)))].join(', ')} (${todo.map(q => q.id).join(', ')}). The Session tool's copy of that section is out of date: open the section in the Session tool, refresh it from QMS, then Retry.`);
            }
          } else {
          if (!todo.some(q => pendingGraphics.has(q.id))) throw e;
          todo.filter(q => pendingGraphics.has(q.id)).forEach(q => { q.later = true; });
          log(`The session wouldn't take questions that are still waiting for Graphic (${todo.filter(q => q.later).map(q => q.id).join(', ')}). Add them after Graphic finishes.`, 'warn');
          todo = todo.filter(q => !q.later);
          if (!todo.length) return;
          sess = await getSession(sid);
          res = await api('/new-session/questions/add-batch', body(todo));
          }
        }
        const sent = entries(todo);
        if ((res.addedCount || 0) !== sent.length) throw new Error(`Only ${res.addedCount || 0} of ${sent.length} question(s) or part(s) were added (${sent.map(e => e.questionId).join(', ')}).`);
        qAdded += sent.length;
      }, newQs.length ? `If the new questions are not published in QMS yet, publish them now (open the QMS job, ${HOW} there, press Publish), then press Retry.` : '');
    }
    ui.progress(0, 0);
    log(`${questionCount(useQs.filter(q => !q.later))} question(s) placed.`, 'ok');
    countCheck('Questions in the session', qBefore, (await questionsInSession()).size, qAdded);

    // exact order + teacher notes in one save
    if (!await checkpoint(`${questionCount(useQs.filter(q => !q.later))} question(s) placed.`,
      `put every item in the exact deck order and save the teacher notes (${pl.items.filter(i => i.notes && !i.blocked).length} item(s) have notes).`,
      'save order & notes', 'Slides and questions are in the session, but the order may differ from the deck and teacher notes were not saved.' + RESTART)) return;
    ui.stage('order');
    const key = x => x.kind === 'slide' ? 's:' + x.slideId : 'q:' + normQ(x.questionId);
    const want = pl.items.filter(i => !i.blocked && !i.later).flatMap(i => i.kind === 's' ? ['s:' + i.slideId] : qEntries(i).map(e => 'q:' + e.questionId));
    const notes = {};
    await attempt('Save the order and teacher notes', async () => { // the same save every time: safe to repeat
      sess = await getSession(sid);
      const byKey = new Map(sess.items.map(x => [key(x), x]));
      const ordered = want.map(k => byKey.get(k)).filter(Boolean); const rest = sess.items.filter(x => !want.includes(key(x)));
      const recapIdx = ordered.findIndex(x => x.inRecapZone); // keep recap items after class items
      sess.items = recapIdx >= 0 ? [...ordered.filter(x => !x.inRecapZone), ...rest, ...ordered.filter(x => x.inRecapZone)] : [...ordered, ...rest];
      for (const it of pl.items) if (it.notes && !it.blocked) {
        if (it.kind === 's' && sess.slideRefs[it.slideId]) { sess.slideRefs[it.slideId].teacherNote = it.notes; notes[it.slideId] = it.notes; }
        if (it.kind === 'q' && !it.partList) { const ref = Object.values(sess.slideRefs || {}).find(r => r.questionId === it.id || String(r.questionId || '').startsWith(it.id)); if (ref) ref.teacherNote = it.notes; notes[it.id] = it.notes; }
      }
      // v1.33.2: each part of a multi-part question keeps the notes of its own slide (the export reads them by the part's ID)
      for (const it of pl.items) if (it.kind === 'q' && it.partList && !it.blocked) for (const e of qEntries(it)) if (e.notes) {
        const ref = Object.values(sess.slideRefs || {}).find(r => normQ(r.questionId) === e.questionId); if (ref) ref.teacherNote = e.notes; notes[e.questionId] = e.notes;
      }
      await api('/new-session/save', { sessionId: sid, session: sess });
    });
    sess = await getSession(sid);
    const got = sess.items.map(key).filter(k => want.includes(k));
    const okOrder = got.join() === want.filter(k => got.includes(k)).join() && got.length === want.length;
    log(okOrder ? `Order matches the deck (${got.length} items). Teacher notes saved: ${Object.keys(notes).length}.` : `Order check failed: ${got.length}/${want.length} items in place. Check the session in the tool before exporting.`, okOrder ? 'ok' : 'err');

    // Graphic. The first run sends the placeholders to Graphic and stops (Graphic takes time). A later run (Continue)
    // fetches the finished pictures, recompiles their slides, and goes on to Export once none is still waiting (v1.28).
    const later = pl.items.filter(i => i.later).length;
    const rec = runsGet()[sid] || {};
    if (!phNew && rec.graphicSent) {
      // on Continue, the slides this browser sent to Graphic count too: the deck alone can't tell that a library ID which
      // couldn't be placed became a placeholder
      const inSessNow = new Set(((await getSession(sid)).items || []).filter(x => x.kind === 'slide').map(x => x.slideId));
      for (const x of rec.graphicSlides || []) if (inSessNow.has(x)) phSlides.add(x);
      if (!placeholders) placeholders = phSlides.size;
    }
    if (placeholders && rec.graphicFetched && !phNew) log(`The pictures were fetched from Graphic ${ago(rec.graphicFetched)}.`, 'ok');
    else if (placeholders) {
      log(`${placeholders} Image Placeholder(s) were made from image links.`, 'h');
      // placeholders made in this run were never sent (e.g. the draft was cleared in the tool itself), so they are sent first
      const sent = phNew ? 0 : rec.graphicSent;
      if (!sent) {
        if (!await checkpoint('the session is built: order and teacher notes saved.',
          `send the session to Graphic for the ${placeholders} image placeholder(s). (If you already pressed “Graphic → Send to Graphic” in the Session tool for this session, stop here and press <b>Continue</b> later instead: it fetches the pictures.)`,
          'send to Graphic', 'The session is built but was not sent to Graphic. Use “Graphic” in the tool when you are ready, or run Deck → MT again.')) return;
        const g = await sendToGraphic(sid);
        runSave(sid, { graphicSent: Date.now(), graphicSlides: [...phSlides], graphicFetched: null });
        // v1.36.3 the Session tool can answer ok:false (e.g. “The PDF was uploaded but no matching Graphic sheet rows were updated.”, G3 T2 S01): say so, with its reasons
        const gFail = [...(g.registerFailed || []), ...(g.uploadFailed || [])].map(x => `slide ${x.slideId}: ${x.error}`);
        if (g.ok === false || gFail.length || Number(g.failed || 0)) {
          log(`Sent to Graphic, but the Session tool reports a problem: ${Number(g.registered || 0)} registered on the Graphic sheet, ${Number(g.uploaded || 0)} slide PDF(s) uploaded, ${Number(g.failed || 0)} failed${gFail.length ? ` (${esc(gFail.join('; '))})` : ''}.`, 'warn');
          await checkGraphicRows(sid, slides.title || '', [...phSlides], id => (sl.find(x => x.slideId === id) || {}).n);
        }
        else log(`Sent to Graphic. ${esc(g.message || JSON.stringify(g).slice(0, 200))}`, 'ok');
        log('Stopped before Export because some images are waiting for Graphic.', 'h');
        log(`When Graphic is done: ${pendingGraphics.size ? `publish the ${pendingGraphics.size} waiting question(s) in QMS` + (later ? ` and add ${later} of them to the session (they weren't accepted yet)` : '') + ', then ' : ''}press <b>Continue</b> in Deck → MT and pick this session: it fetches the pictures from Graphic, recompiles their slides and goes on to Export (with a checkpoint before each).`, 'ok');
        RUN.outcome = 'waiting for Graphic'; window.__d2m = { pl, meta, idMap }; await graphicsNote(slides.title); return;
      }
      log(`This session was sent to Graphic ${ago(sent)}.`);
      if (!await checkpoint('the session is built: order and teacher notes saved.',
        `fetch the pictures Graphic finished into the ${placeholders} placeholder(s) (the Session tool's “Graphic → Fetch images”), then recompile the slides they are on.`,
        'fetch images', 'Nothing was fetched. Press Continue again when Graphic is done, or use “Graphic → Fetch images” in the tool.')) return;
      const f = await attempt('Fetch images from Graphic', () => fetchFromGraphic(sid));
      const num = k => Number(f[k] || 0);
      log(`Fetch images: ${num('applied')} applied, ${num('skipped')} skipped, ${num('failed')} failed${num('pending') ? `, ${num('pending')} still waiting for Graphic` : ''}.`, num('failed') ? 'warn' : 'ok');
      // recompile the slides the fetch changed (if it names none but put pictures in, the slides this run gave placeholders)
      let ids = fetchedSlides(f); if (!ids.size && num('applied')) ids = phSlides;
      const inSess = new Set(((await getSession(sid)).items || []).filter(x => x.kind === 'slide').map(x => x.slideId));
      const toCompile = [...ids].filter(x => inSess.has(x)); let compiled = 0; const cfail = [], stillLogo = [];
      // v1.33.4 slides built from a layout template keep their layout in a TeX override, which the fetch doesn't touch:
      // swap each marked placeholder frame for the picture Graphic put in its widget, then compile and save the slide
      for (const slideId of [...new Set([...toCompile, ...phSlides])].filter(x => inSess.has(x))) {
        try {
          const g = await api(`/new-session/slide-widget?session_id=${sid}&slide_id=${slideId}`), wc = g.widgetCanvas || {};
          if (!/%d2m-ph:/.test(wc.manualTexOverride || '')) continue;
          const f2 = fillTemplatePictures(wc.manualTexOverride, wc.widgets);
          if (!f2) { stillLogo.push(slideId); const k = toCompile.indexOf(slideId); if (k >= 0) toCompile.splice(k, 1); continue; }
          if (!f2.left) f2.tex = await evenFilled(f2.tex, wc.widgets);
          const ref = g.slideRef || {}, canvas = { ...wc, manualTexOverride: f2.tex };
          const body = { sessionId: sid, slideId, sourceSlideId: ref.sourceSlideId || null, sourceSessionId: ref.sourceSessionId || null, widgetCanvas: canvas, tex: f2.tex, assets: [],
            slideTitle: ref.slideTitle || ref.title || 'Slide', slideType: ref.slideType || 'instructional', editorKind: 'widget' };
          await api('/new-session/slide-widget/compile', { ...body, previewOnly: false });
          await api('/new-session/slide-widget/save', { ...body, addToSession: false });
          log(`Slide ${esc(slideId)}: ${f2.filled} picture(s) from Graphic put into its layout template.` + (f2.left ? ` ${f2.left} still waiting.` : ''), 'ok');
          if (f2.left) stillLogo.push(slideId);
          const k = toCompile.indexOf(slideId); if (k >= 0) toCompile.splice(k, 1);
        } catch (e) { cfail.push(`${slideId} (${esc(e.message)})`); }
      }
      if (stillLogo.length) log(`${stillLogo.length} template slide(s) still show a Graphic placeholder (${stillLogo.join(', ')}): their picture isn't in the slide yet.`, 'warn');
      for (const slideId of toCompile) {
        try { const c = await api('/new-session/slide/compile-preview', { sessionId: sid, slideId }); if (c && c.ok === false) throw new Error(c.error || c.compileError || 'compile failed'); compiled++; }
        catch (e) { cfail.push(`${slideId} (${esc(e.message)})`); }
      }
      if (toCompile.length) log(`Recompiled ${compiled} of ${toCompile.length} slide(s) with fetched pictures.` + (cfail.length ? ` Failed: ${cfail.join('; ')}. Open those slides in the tool and press Compile.` : ''), cfail.length ? 'warn' : 'ok');
      if (num('pending') || num('failed') || cfail.length || stillLogo.length) {
        log(`Stopped before Export: ${num('pending') ? `${num('pending')} picture(s) are still waiting for Graphic` : ''}${num('pending') && (num('failed') || cfail.length) ? '; ' : ''}${num('failed') ? `${num('failed')} could not be fetched (see the tool's Graphic → Fetch images for which)` : ''}${cfail.length && !num('failed') ? 'some slides did not recompile' : ''}${stillLogo.length && !num('pending') ? 'some template slides have no picture yet' : ''}. Press <b>Continue</b> again later.`, 'h');
        RUN.outcome = 'waiting for Graphic'; window.__d2m = { pl, meta, idMap }; await graphicsNote(slides.title); return;
      }
      runSave(sid, { graphicFetched: Date.now() });
    }
    if (pendingGraphics.size || later) { // never Export without questions the session didn't take yet
      log('Stopped before Export because some questions are waiting for Graphic.', 'h');
      log(`When Graphic is done: publish the ${pendingGraphics.size || later} waiting question(s) in QMS` + (later ? ` and add ${later} of them to the session (they weren't accepted yet)` : '') + ', then press <b>Continue</b> (or Export from the tool).', 'ok');
      RUN.outcome = 'waiting for Graphic'; window.__d2m = { pl, meta, idMap }; await graphicsNote(slides.title); return;
    }

    if (updQs.length && !await updatesPublished(updQs, updJobs)) return;
    return exportAndValidate(notes, idMap);

    /* ----- session details (title, term, grade, type) in the tool's draft ----- */
    // The tool's key names are discovered from the draft itself: any title/term/grade/type field that is empty gets the session's value.
    function detailHomes(s) { return [s, s.metadata, s.sessionMetadata, s.meta, s.details, s.info, s.settings].filter(o => o && typeof o === 'object' && !Array.isArray(o)); }
    function findDetail(s, which) {
      const re = { title: /^(session_?title|title|metasession_?title|session_?name)$/i, term: /^(term|term_?id|term_?code|session_?term)$/i,
        grade: /^(grade|grade_?id|session_?grade)$/i, type: /^(course_?type|metasession_?type|session_?type)$/i }[which];
      for (const o of detailHomes(s)) for (const k of Object.keys(o)) if (re.test(k) && (o[k] === null || o[k] === undefined || typeof o[k] !== 'object')) return { o, k };
      return null;
    }
    async function fillDraftDetails(when) {
      // Only the title (when empty) and the term (when it reads 0 but the session isn't Term 0). Grade/type are left alone:
      // the tool may store them as IDs or codes, and a wrong value could break the build in a new way.
      const want = { title: T, term: termS };
      const s = await getSession(sid); const changed = [];
      for (const which of ['title', 'term']) {
        if (!want[which]) continue;
        const f = findDetail(s, which); if (!f) continue;
        const cur = str(f.o[f.k]);
        if (which === 'title' && cur) continue;
        if (which === 'term' && !(cur === '0' && want.term !== '0')) continue;
        f.o[f.k] = typeof f.o[f.k] === 'number' && /^\d+$/.test(want[which]) ? +want[which] : want[which];
        changed.push(`${which} “${want[which]}”`);
      }
      if (!changed.length) return 0;
      try { await api('/new-session/save', { sessionId: sid, session: s }); log(`Session details filled in ${when}: ${esc(changed.join(', '))}.`, 'ok'); }
      catch (e) { log(`Could not fill the session details ${when} (${esc(e.message)}); continuing.`, 'warn'); return 0; }
      return changed.length;
    }
    // export-readiness; a refusal (HTTP error) is returned as a problem instead of stopping the run
    function blockerText(b) { return b.message || (b.slideId ? `slide ${b.slideId}${b.title ? ` “${b.title}”` : ''}: ${(b.safeDiagnostics || []).join(' ') || b.readiness || ''}${b.recommendedAction ? ` (${b.recommendedAction})` : ''}` : JSON.stringify(b)); }
    async function readiness() {
      try { const rd = await api(`/new-session/export-readiness?session_id=${sid}`); return { rd, problem: (rd.blockers || []).map(blockerText).join(' ') }; }
      catch (e) {
        // "not ready" comes back as ok:false WITH the blockers: that is an answer, not a refusal (v1.17.1)
        if (e.payload && Array.isArray(e.payload.blockers) && e.payload.blockers.length) return { rd: e.payload, problem: e.payload.blockers.map(blockerText).join(' ') };
        return { rd: null, problem: e.message, payload: e.payload };
      }
    }
    // The tool says the title is missing: fill it, trying the ways the tool may store it, and check after each.
    async function ensureTitle(r) {
      if (!/title/i.test(r.problem || '')) return r;
      if (!T) { log('The session has no title in its details and the deck\'s first slide has no slide_title, so there is nothing to fill it with. Add “slide_title: …” on the title slide.', 'err'); return r; }
      if (!await checkpoint('the session is built.', `the Session tool says the session has no title. Set it to “${esc(T)}” (the session's title), then check again.`,
        'set the title', 'The session is built but has no title, so it can\'t be exported yet.')) return null;
      const attempts = [
        ['filling the draft\'s empty title field', () => fillDraftDetails('before Export')],
        ['re-opening the draft with the session\'s details', () => api('/new-session/open', { sessionId: sid, metadata: draftMeta })],
      ];
      // last resort: add the title under each likely key (top level and under metadata), one at a time, undoing it if it doesn't help
      for (const key of ['title', 'sessionTitle', 'session_title', 'metasession_title', 'name'])
        for (const where of ['metadata', 'top'])
          attempts.push([`saving the title as ${where === 'top' ? '' : 'metadata.'}${key}`, async () => {
            const s = await getSession(sid);
            const o = where === 'top' ? s : (s.metadata && typeof s.metadata === 'object' ? s.metadata : null);
            if (!o || str(o[key])) return 'skip';
            o[key] = T; await api('/new-session/save', { sessionId: sid, session: s });
            return async () => { const s2 = await getSession(sid); const o2 = where === 'top' ? s2 : s2.metadata; if (o2 && o2[key] === T) { delete o2[key]; await api('/new-session/save', { sessionId: sid, session: s2 }).catch(() => {}); } };
          }]);
      for (const [label, fn] of attempts) {
        let undo = null;
        try { const res = await fn(); if (res === 'skip') continue; if (typeof res === 'function') undo = res; }
        catch (e) { log(`Title: ${esc(label)} failed (${esc(e.message)}).`, 'warn'); continue; }
        const again = await readiness();
        if (!/title/i.test(again.problem || '')) { log(`Session title set to “${esc(T)}” (${esc(label)}).`, 'ok'); return again; }
        if (undo) await undo();
      }
      const s = await getSession(sid).catch(() => ({}));
      log(`The Session tool still says the title is missing after every way the script knows. Copy this for the Session tool's maintainers:<textarea readonly style="width:100%;box-sizing:border-box;height:120px;font:11px monospace;margin-top:4px">${esc(`export-readiness for ${sid}: ${r.problem}\nPayload: ${JSON.stringify(r.payload || null)}\nDraft settings: ${JSON.stringify(draftSettings(s))}`)}</textarea>`, 'err');
      return r;
    }

    /* ----- preview: the whole session as a PDF-style document ----- */
    // One page per slide, in session order, from the title slide to the Thank You slide.
    // Explanation slides: their compiled image. Questions: the rendered question from its QMS package when the
    // Questions update tool gives it, otherwise the question's text from the deck. Title / contents / thank-you:
    // drawn in the same page style (the tool makes the real ones at Export).
    async function questionPdfUrl(base) {
      // kept on the function: this part is below the run's `return`, so a const here is never set (v1.38.1; no question was ever shown rendered)
      const qPdfCache = questionPdfUrl.cache || (questionPdfUrl.cache = new Map());
      if (qPdfCache.has(base)) return qPdfCache.get(base);
      const p = (async () => {
        const blobOf = u8 => URL.createObjectURL(new Blob([u8], { type: 'application/pdf' }));
        const fromB64 = s => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
        const fromZip = async u8 => {
          if (!window.MTValidate) return null;
          const z = window.MTValidate._.openZip(u8);
          const pdfs = z.namelist().filter(n => /\.pdf$/i.test(n) && !/_fig\d*\.pdf$/i.test(n));
          const pick = pdfs.find(n => n.split('/').pop() === `${base}.pdf`) || pdfs[0];
          return pick ? blobOf(await z.read(pick)) : null;
        };
        const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 8000); // never hang the preview
        const r = await fetch(`/questions-update-clone-convert-tool/api/questions/package/${base}`, { credentials: 'include', signal: ctl.signal }).finally(() => clearTimeout(timer));
        if (!r.ok) return null;
        const u8 = new Uint8Array(await r.arrayBuffer());
        if (u8[0] === 0x25 && u8[1] === 0x50 && u8[2] === 0x44 && u8[3] === 0x46) return blobOf(u8);   // %PDF
        if (u8[0] === 0x50 && u8[1] === 0x4b) return fromZip(u8);                                       // a zip package
        let j; try { j = JSON.parse(new TextDecoder().decode(u8)); } catch (e) { return null; }
        let found = null;                                                                                // a PDF or zip inside JSON
        const walk = (v, depth) => {
          if (found || depth > 7 || v === null || v === undefined) return;
          if (typeof v === 'string') { if (v.startsWith('JVBER')) found = { pdf: v }; else if (v.startsWith('UEsDB') && v.length > 200) found = { zip: v }; return; }
          if (typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], depth + 1);
        };
        walk(j, 0);
        if (found && found.pdf) return blobOf(fromB64(found.pdf));
        if (found && found.zip) return fromZip(fromB64(found.zip));
        return null;
      })().catch(() => null);
      qPdfCache.set(base, p);
      return p;
    }
    // Deck question text → a readable question page: stem, lettered choices (correct one marked), answer, image notes.
    function questionTextHtml(text) {
      let out = '', tag = '', letter = 0;
      for (const raw of String(text || '').replace(/⟦D2M-AUDIO-\d+⟧/g, '🔊 (audio from audio_script)').split('\n')) {
        const l = raw.trim(); if (!l) continue;
        let m = l.match(/^type\s*:\s*(.*)$/i);
        if (m) { out += `<div class="qtype">${esc(m[1].toUpperCase())}</div>`; continue; }
        if (/^(question_id|question_role|slide_id|slide_title|language)\s*:/i.test(l)) continue;
        m = l.match(/^@([A-Z_]+)\s*:?\s*(.*)$/);
        if (m) {
          tag = m[1]; letter = 0;
          if (tag === 'ALTTEXT') continue;
          if (/GRAPHIC_NOTE/.test(tag)) { out += `<div class="qimg">Image: ${esc(m[2].replace(/\s*@ALTTEXT\b.*$/, ''))}</div>`; continue; }
          if (tag !== 'STEM') out += `<div class="qtag">${esc(tag.replace(/_/g, ' ').toLowerCase())}</div>`;
          if (m[2]) out += `<div class="qline">${esc(m[2])}</div>`;
          continue;
        }
        if (tag === 'ALTTEXT') continue;
        m = /CHOICE/.test(tag) && l.match(/^([*-])\s*(.*)$/);
        if (m) {
          const ok = m[1] === '*', L = String.fromCharCode(65 + letter++);
          out += `<div class="qch${ok ? ' ok' : ''}"><b>${L}</b><span>${esc(m[2])}</span>${ok ? '<em>correct</em>' : ''}</div>`;
          continue;
        }
        out += `<div class="qline${tag === 'ANSWER' ? ' ans' : ''}">${esc(l)}</div>`;
      }
      return out;
    }
    async function previewSession() {
      const w = window.open('', '_blank');
      if (!w) { log('The browser blocked the preview window. Allow pop-ups for this site, then press the button again.', 'warn'); return; }
      const doc = w.document;
      doc.open();
      doc.write(`<!doctype html><meta charset="utf-8"><title>Preview · ${esc(T || sid)}</title><style>
        *{box-sizing:border-box}
        body{margin:0;background:#525659;font:14px/1.5 system-ui,"Segoe UI",Roboto,sans-serif;color:#222}
        .bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:16px;height:52px;padding:0 18px;background:#323639;color:#f1f1f1;box-shadow:0 1px 4px rgba(0,0,0,.4)}
        .bar .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
        .bar .t span{font-weight:400;color:#b8bcc2;margin-left:8px}
        .bar .pg{color:#e8e8e8;font-variant-numeric:tabular-nums}
        .bar button{background:transparent;color:#f1f1f1;border:0;border-radius:50%;width:32px;height:32px;font-size:18px;cursor:pointer}
        .bar button.txt{width:auto;border-radius:6px;font-size:13px;padding:0 10px}
        .bar button:hover{background:#4a4e52}
        .bar .zv{min-width:48px;text-align:center;font-variant-numeric:tabular-nums}
        .status{color:#d9dbde;text-align:center;font-size:12.5px;padding:8px 0 0}
        main{--w:min(1100px,92vw);padding:18px 0 48px}
        .page{width:var(--w);margin:0 auto 22px}
        .sheet{position:relative;width:100%;aspect-ratio:16/9;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.45);overflow:hidden}
        .sheet img{width:100%;height:100%;object-fit:contain;display:block}
        .sheet iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
        .cap{color:#c9ccd0;font-size:12px;text-align:center;margin-top:6px}
        .cap button{margin-left:10px;border:0;border-radius:6px;padding:3px 12px;background:#4f46e5;color:#fff;font:600 12px system-ui;cursor:pointer}
        .cap .fx{margin-left:10px;color:#fcd34d;font-weight:600}
        .drawn{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:6%;text-align:center}
        .drawn h1{font-size:calc(var(--w) * .045);margin:0;color:#1d3557}
        .drawn h2{font-size:calc(var(--w) * .032);margin:0 0 3%;color:#1d3557}
        .drawn ol{font-size:calc(var(--w) * .022);text-align:left;margin:0}
        .qs{height:100%;display:flex;flex-direction:column}
        .qs .head{background:#1d3557;color:#fff;padding:1.6% 3%;font-weight:600;font-size:calc(var(--w) * .02);display:flex;justify-content:space-between}
        .qs .head span{font-weight:400;opacity:.8;font-family:ui-monospace,Consolas,monospace;font-size:.8em}
        .qs .body{flex:1;overflow:hidden;padding:2.2% 3.5%;font-size:calc(var(--w) * .0165);line-height:1.45}
        .qtag{font-size:.72em;text-transform:uppercase;letter-spacing:.06em;color:#7a8190;margin-top:.7em}
        .qtype{display:inline-block;font-size:.72em;background:#eef2f7;color:#1d3557;border-radius:4px;padding:0 .5em;margin-bottom:.3em}
        .qimg{margin:.4em 0;padding:.35em .6em;border:1px dashed #b9c2cf;border-radius:4px;color:#5a6474;font-size:.85em}
        .qline{white-space:pre-wrap}
        .qline.ans{color:#2f6b47}
        .qch{display:flex;gap:.6em;align-items:baseline;margin:.25em 0;padding:.25em .6em;border:1px solid #e3e6eb;border-radius:6px}
        .qch b{color:#1d3557;min-width:1.2em}
        .qch.ok{border-color:#9ccbb0;background:#f1f8f3}
        .qch em{margin-left:auto;font-style:normal;font-size:.7em;color:#2f6b47;text-transform:uppercase;letter-spacing:.05em}
        .loading{display:flex;align-items:center;justify-content:center;height:100%;color:#8a909a}
      </style>
      <div class="bar"><div class="t">${esc(T || 'Session')}<span>${sid}</span></div>
        <div class="pg">Page <span id="cur">1</span> / <span id="tot">…</span></div>
        <button id="zo" title="Zoom out">−</button><span class="zv" id="zv">100%</span><button id="zi" title="Zoom in">+</button>
        <button id="zf" class="txt" title="Fit to width">Fit</button></div>
      <div class="status" id="status">Loading the session…</div><main id="pages"></main>`);
      doc.close();
      const W = id => doc.getElementById(id);
      const s = await getSession(sid).catch(() => null);
      if (!s) { W('status').textContent = 'Could not read the session.'; return; }
      const bySlide = new Map(sl.filter(x => x.slideId).map(x => [x.slideId, x]));
      const imgOf = id => { const x = bySlide.get(id); const ref = s.slideRefs?.[id]; const p = ref?.previewPngPath || (x && x.preview) || `data/new_sessions/${sid}/slides/${id}/${id}_preview.png`; return assetUrl(p, ref?.sourceHash); };
      const sectionTitles = (s.sections || []).filter(x => !/temp/i.test(String(x.sectionType || x.type || ''))).map(x => x.title).filter(Boolean);
      const roleName = r => ({ example: 'Example', interactive_example: 'Interactive Example', practice: 'Practice' })[String(r || '').toLowerCase()] || 'Question';
      const pages = [];
      pages.push({ html: `<div class="drawn"><h1>${esc(T || 'Session title')}</h1></div>`, cap: 'Title slide (drawn by the tool at Export)' });
      pages.push({ html: `<div class="drawn"><h2>Table of Contents</h2><ol>${(sectionTitles.length ? sectionTitles : pl.sections.map(x => x.title)).map(t => `<li>${esc(t)}</li>`).join('')}</ol></div>`, cap: 'Contents (drawn by the tool at Export)' });
      const qPages = [];
      // a question page shows the deck's question text straight away; a rendered version replaces it if QMS provides one
      const qBody = (role, id, qi) => `<div class="qs"><div class="head">${esc(role)}<span>${esc(id)}</span></div><div class="body">${qi && qi.text ? questionTextHtml(qi.text) : '<div class="loading">The deck has no text for this question (it only gives its ID). Its rendered version is loaded from QMS if available; the exported PDF always shows it.</div>'}</div></div>`;
      const addQ = (id, role0, qi) => {
        const base = String(id).split('.')[0], role = roleName(role0 || (qi && qi.role));
        const pg = { html: qBody(role, id, qi), cap: `${role} · ${id}${qi ? ` · deck slide ${qi.n}` : ''}`, q: { base, id, role, qi } };
        pages.push(pg); qPages.push(pg);
      };
      // the session's own list, in session order (the question ID field name is not documented, so several are accepted)
      const qidOf = it => it.questionId ?? it.question_id ?? it.questionID ?? it.qid ?? (it.question && (it.question.id ?? it.question.questionId)) ?? it.id;
      const items = s.items || [];
      const sessionQs = items.filter(it => it.kind !== 'slide' && /^\d{12}/.test(String(qidOf(it) || '')));
      if (sessionQs.length) {
        for (const it of items) {
          if (it.kind === 'slide') {
            const x = bySlide.get(it.slideId);
            pages.push({ html: `<img loading="lazy" src="${imgOf(it.slideId)}" alt="">`, cap: `${it.inRecapZone ? 'Recap' : 'Explanation'}${x ? ` · deck slide ${x.n}` : ''}` });
          } else {
            const id = String(qidOf(it) || ''); if (!/^\d{12}/.test(id)) continue;
            addQ(id, it.role, qs.find(z => z.id === id.split('.')[0]));
          }
        }
      } else {
        // the session's list gave no questions: show the deck's order instead (explanation slides + questions)
        for (const it of pl.items) {
          if (it.blocked) continue;
          if (it.kind === 's') { if (it.slideId) pages.push({ html: `<img loading="lazy" src="${imgOf(it.slideId)}" alt="">`, cap: `${it.recap ? 'Recap' : 'Explanation'} · deck slide ${it.n}` }); }
          else addQ(it.id || it.tmp || '?', it.role, it);
        }
      }
      pages.push({ html: `<div class="drawn"><h1>Thank You!</h1></div>`, cap: 'Thank You slide (drawn by the tool at Export)' });
      W('tot').textContent = pages.length;
      W('pages').innerHTML = pages.map((p, i) => `<section class="page" data-n="${i + 1}"><div class="sheet" id="sheet-${i}">${p.html}</div><div class="cap">${i + 1} · ${esc(p.cap)}${p.q && /^\d{12}$/.test(p.q.base) ? `<button data-edit-q="${p.q.base}" title="Change its words or its type">Edit</button><span class="fx" id="fix-${i}"></span>` : ''}</div></section>`).join('');
      pages.forEach((p, i) => { p.el = W(`sheet-${i}`); if (p.q) p.fx = W(`fix-${i}`); });
      // v1.41.0 Edit: the question opens in Check & edit slides, in the Deck → MT tab (in a batch, the batch page opens it)
      doc.addEventListener('click', e => {
        const b = e.target.closest('[data-edit-q]'); if (!b) return;
        const qid = b.dataset.editQ;
        if (BATCH_FRAME) window.parent.postMessage({ __d2m: 'edit-question', sid, qid }, location.origin); else openReview(sid, null, { question: qid });
        W('status').textContent = `Question ${qid} opens in the Deck → MT tab, while the session waits before Export.`;
        try { (BATCH_FRAME ? window.parent : window).focus(); } catch (e2) { /* the person switches tabs */ }
      });
      const drawn = pg => `<iframe src="${SAT}/questions/${pg.q.id}/preview?t=${Date.now()}" title="${esc(pg.q.id)}"></iframe>`;
      const marks = () => { const f = fixes(sid); for (const pg of qPages) { const x = f[pg.q.base], now = x ? x.state : ''; if (pg.was !== undefined && pg.was !== now && pg.tool) pg.el.innerHTML = drawn(pg); pg.was = now; pg.fx.textContent = FIX_LABEL(x); } };
      marks();
      const onFix = e => { if (w.closed) return; if (!e || !e.key || e.key === `d2m-fixes:${sid}`) marks(); };
      window.addEventListener('d2m-fixes', onFix); window.addEventListener('storage', onFix);
      // page counter + zoom
      const io = new w.IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) W('cur').textContent = e.target.dataset.n; }), { threshold: 0.55 });
      doc.querySelectorAll('.page').forEach(el => io.observe(el));
      let zoom = 1; const setZoom = z => { zoom = Math.min(2, Math.max(0.4, z)); W('pages').style.setProperty('--w', `min(${Math.round(1100 * zoom)}px, ${Math.round(92 * zoom)}vw)`); W('zv').textContent = Math.round(zoom * 100) + '%'; };
      W('zi').onclick = () => setZoom(zoom + 0.15); W('zo').onclick = () => setZoom(zoom - 0.15);
      W('zf').onclick = () => { W('pages').style.setProperty('--w', '96vw'); W('zv').textContent = 'Fit'; };
      // upgrade question pages to the rendered question from QMS where available (each request gives up after 8 s)
      const withText = qPages.filter(p => p.q.qi && p.q.qi.text).length;
      let done = 0, rendered = 0;
      const status = () => { W('status').textContent = `${pages.length} pages · ${qPages.length} question(s)${sessionQs.length ? '' : ' (in deck order: the session list gave none)'}: ${withText} shown from the deck's text` + (done < qPages.length ? ` · looking for rendered versions ${done} / ${qPages.length}…` : ` · ${rendered} replaced by the rendered question from QMS.`); };
      status();
      const queue = qPages.slice();
      const worker = async () => {
        for (let pg; (pg = queue.shift());) {
          // v1.41.0 the Session tool's own rendering first: the packages of our questions hold no PDF
          const has = /^\d{12}$/.test(pg.q.base), tool = has && await fetch(`${SAT}/questions/${pg.q.id}/preview`, { credentials: 'include' }).then(r => r.ok, () => false);
          if (tool) { pg.tool = true; pg.el.innerHTML = drawn(pg); rendered++; done++; status(); continue; }
          const urlPdf = has ? await questionPdfUrl(pg.q.base) : null;
          if (urlPdf) { pg.el.innerHTML = `<iframe src="${urlPdf}#toolbar=0&navpanes=0&scrollbar=0&view=Fit" title="${esc(pg.q.id)}"></iframe>`; rendered++; }
          done++; status();
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      if (!rendered && qPages.length) console.info('[Deck → MT] no rendered questions from the Questions update tool; first item of the session list:', items.find(it => it.kind !== 'slide'));
    }
    async function openSessionPdf() {
      const w = window.open('', '_blank');
      if (!w) { log('The browser blocked the preview window. Allow pop-ups for this site, then press the button again.', 'warn'); return; }
      w.document.write('<p style="font:15px system-ui;padding:24px;color:#555">Loading the session PDF…</p>');
      try {
        const r = await fetch(`${SAT}/session/download-pdf?sessionId=${sid}&t=${Date.now()}`, { credentials: 'include' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        w.location.href = URL.createObjectURL(new Blob([await r.blob()], { type: 'application/pdf' }));
      } catch (e) { w.close(); log(`Could not open the session PDF (${esc(e.message)}). Use “Download PDF” above.`, 'warn'); }
    }

    /* ----- new question IDs: remembered, and written back into the deck ----- */
    function rememberIds(pairs, jobId) {
      try {
        const k = `d2m-ids:${sid}:${deckIdOf(url)}`, m = JSON.parse(localStorage.getItem(k) || '{}');
        for (const [tmp, id] of pairs) {
          if (m[tmp] && m[tmp].id !== id) m[`${tmp}#${m[tmp].id}`] = m[tmp];  // the name was used before: keep that question's ID and job too
          m[tmp] = { id, jobId, at: new Date().toISOString() };
        }
        localStorage.setItem(k, JSON.stringify(m));
      } catch (e) { /* storage blocked: the deck write-back and CSV still record them */ }
    }
    async function writeIdsToDeck(deckUrl, pairs) {
      const writer = deckWriterUrl();
      if (!writer) {
        log('The real question IDs were <b>not</b> written into the deck: the “Deck writer” is not set up in this browser yet (one-time step, see the extension README). The IDs are kept, and the CSV below lists them.', 'warn');
        const set = btn('Set up the Deck writer…', () => { const u = (prompt('Paste the Deck writer web app URL (…/exec):', '') || '').trim(); if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u)) { try { localStorage.setItem('d2m-writer-url', u); } catch (e) {} log('Deck writer saved. It will be used from the next questions on (or press Read deck again).', 'ok'); } else if (u) log('That is not an Apps Script web app URL (it must end with /exec).', 'err'); });
        log('', ''); $('d2m-log').lastChild.appendChild(set);
        return;
      }
      const deck = deckIdOf(deckUrl);
      try {
        const dry = await attempt('Check where the IDs go in the deck', () => callWriter(writer, { action: 'replace-question-ids', deck, pairs, dry: true }),
          'If a Google sign-in tab opened, allow the Deck writer there (once), then press Retry. You need edit access to the deck.');
        const found = pairs.map(([tmp, id]) => ({ tmp, id, slides: (dry.results[tmp] || {}).slides || [] }));
        const missing = found.filter(f => !f.slides.length);
        if (!await checkpoint(`checked the deck: ${found.filter(f => f.slides.length).map(f => `<span class="mono">${esc(f.tmp)}</span> on slide ${f.slides.join(', ')}`).join(' · ') || 'none found'}.${missing.length ? ` Not found: ${missing.map(f => esc(f.tmp)).join(', ')}.` : ''}`,
          `write the ${found.length - missing.length} real question ID(s) into the deck, replacing the temporary IDs on those slides (nothing else in the deck changes).`,
          'write IDs into the deck', 'The deck was not changed. The CSV lists the new IDs.')) return;
        const done = await attempt('Write the IDs into the deck', () => critical(() => callWriter(writer, { action: 'replace-question-ids', deck, pairs })), 'Check that you can edit the deck, then press Retry.');
        // check it really happened: read the deck again
        const slides = await readDeck(deckUrl);
        const text = new Map(slides.map(s => [s.n, s.shapes.flat().map(p => p.text).join('\n')]));
        const ok = [], bad = [];
        for (const f of found) for (const n of ((done.results[f.tmp] || {}).slides || [])) (new RegExp(`question_id\\s*:\\s*${f.id}(\\.\\d+)?\\b`, 'i').test(text.get(n) || '') ? ok : bad).push(`slide ${n}`);
        log(`Question IDs written into the deck: ${ok.length} slide(s) checked${bad.length ? `, but ${bad.join(', ')} still show(s) the old ID` : ''}.`, bad.length ? 'warn' : 'ok');
      } catch (e) {
        if (e instanceof Stopped) { log('The IDs were not written into the deck. The CSV lists them.', 'warn'); return; }
        log(`The IDs could not be written into the deck (${esc(e.message)}). The CSV lists them.`, 'warn');
      }
    }

    // ---- updates of published questions (v1.15) ----
    // Each update's text goes through the Questions tool with an “id:” line, so it keeps its ID (no new ID is reserved; checked
    // 2026-12-03), and its section (the question's own, or the one it moves to in a Full Curriculum session). The tool's ZIP is
    // caught in the page, the question folders are sent to the update tool as one QMS update job with the person's email.
    // Sent updates are remembered per session with a fingerprint of their text: the same text is never sent twice.
    function updMemo(save) {
      const k = `d2m-updates:${sid}`;
      if (save) { try { localStorage.setItem(k, JSON.stringify(save)); } catch (e) {} return save; }
      try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (e) { return {}; }
    }
    // the updates QMS doesn't show yet: its question still has the old stems (or the old section, when the update moves it)
    async function notPublished(list) {
      const out = [];
      for (const q of list) {
        const pq = await api(`/fetch-parent-question/${q.id}`, undefined, QAT).catch(() => null);
        const j = pq && (isObj(pq.data) ? pq.data : pq);
        // v1.41.0 the type and the answers count too, not only the text; a question fixed since in the preview is checked as that fix (openFixes)
        const shows = !!j && isObj(j.content) && Array.isArray(j.content.parts), fixed = shows && [fixes(sid)[q.id], pcFixes(sid)[q.id]].some(f => fixedSince(f, j.content));
        const old = !fixed && ((q.updStems && stemsOf(j) !== q.updStems) || (q.updContent && shows && !window.D2M_QUESTION.looksSame(j.content, q.updContent)));
        if (!j || old || (q.updSent && String(j.section_id) !== String(q.updSent))) out.push(q.id);
      }
      return out;
    }
    async function sendUpdates(list) {
      if (!list.length) return [];
      ui.stage('qms');
      const memo = updMemo();
      list.forEach(q => { const m = memo[q.id]; if (m && m.fp === fingerprint(q)) { q.updJob = m.jobId; q.updStems = m.stems; q.updContent = m.content; q.updSent = m.to; } });
      const earlier = list.filter(q => q.updJob);
      // v1.31.3 (Mohamed): updates sent by an earlier run that QMS already shows are not published (or asked about) again
      const earlierLeft = earlier.length ? new Set(await notPublished(earlier)) : new Set();
      const earlierDone = earlier.filter(q => !earlierLeft.has(q.id));
      if (earlierDone.length) log(`${earlierDone.length} update(s) were sent by an earlier run and are already published in QMS, so they are not sent or published again: ${earlierDone.map(q => q.id).join(', ')}.`, 'ok');
      if (earlierLeft.size) log(`${earlierLeft.size} update(s) were already sent by an earlier run with this same text, so they are not sent again: ${earlier.filter(q => earlierLeft.has(q.id)).map(q => `${q.id} (job ${esc(q.updJob)})`).join(', ')}.`, 'ok');
      const toSend = list.filter(q => !q.updJob);
      if (toSend.length) log(`Updating ${toSend.length} published question(s)…`, 'h');
      if (toSend.length) {
        const email = await attempt('Check your sign-in to the update tool', jetEmail, 'The update tool is the JSON Editor Tool on this site; sign in there with your Nagwa account, then Retry.');
        const files = {};
        const fr = await qatFrame();
        try {
          for (const [secId, part] of groupBy(toSend, q => q.updTo)) {
            const auds = audioItems(part, q => `question ${q.id} (slide ${q.n})`);
            if (auds.length && !await checkpoint(`${auds.length} updated listening question(s) have an audio_script: ${part.filter(q => q.audios).map(q => `<span class="mono">${q.id}</span>`).join(', ')}.`,
              `generate their audio with the Questions tool's Generate Audio (${voicesText(auds)}) and put it at the end of each question's stem. Nothing is sent yet.`,
              'generate audio', 'No audio was generated and no update was sent.')) return;
            await attempt(`Prepare the updated questions of section ${secId}`, async () => {
              const pv = await qatPrepare(fr, secId, updText(part), auds.length ? auds : null);
              if (pv.cards !== part.length || pv.errors) throw new Error(`The Questions tool previewed ${pv.cards} of ${part.length} updated question(s) with ${pv.errors} error(s). Paste them into the Questions tool to see the problem.`);
              const badImg = await qatResolveIds(fr, part);
              if (badImg.length) throw new Error(`The Questions tool could not fetch the image by ID for: ${badImg.map(q => q.id).join(', ')}.`);
              oqLog(await qatOrderDirections(fr), part.map(q => q.id), true);
              const ids = await qatCreateJson(fr);
              const want = part.map(q => q.id);
              if (ids.length !== want.length || !want.every(id => ids.includes(id))) throw new Error(`Create JSON gave the ID(s) ${ids.join(', ') || 'none'} instead of ${want.join(', ')}. Nothing was sent.`);
              const got = await qatOriginalFiles(fr);
              for (const q of part) {
                const f = got[q.id]; if (!f || !f[`${q.id}.json`]) throw new Error(`the Questions tool's ZIP has no ${q.id}/${q.id}.json.`);
                const j = JSON.parse(new TextDecoder().decode(f[`${q.id}.json`]));
                if (String(j.question_id) !== q.id || String(j.section_id) !== String(q.updTo)) throw new Error(`question ${q.id}: the JSON says question ${j.question_id}, section ${j.section_id}.`);
                const refs = [...new Set((JSON.stringify(j).match(new RegExp(`${q.id}_\\d+\\.[a-z0-9]+`, 'gi')) || []))].filter(n => !f[n]);
                if (refs.length) throw new Error(`question ${q.id}: picture file(s) ${refs.join(', ')} are not in the Questions tool's ZIP.`);
                if (q.audios && (!/data-node-type=\\?"audio\\?"/.test(JSON.stringify(j)) || !Object.keys(f).some(n => /\.(mp3|wav|ogg|m4a)$/i.test(n)))) throw new Error(`question ${q.id}: its audio is not in the Questions tool's JSON / ZIP, so the update was not sent.`);
                files[q.id] = f; q.updStems = stemsOf(j); q.updContent = j.content;
              }
            }, 'If it is a sign-in or loading problem, sign in to the Questions tool in another tab, then Retry. If the question text is wrong, fix the deck and read it again.');
          }
        } finally { fr.f.remove(); }
        if (!await checkpoint(`the Questions tool made the ${toSend.length} updated question(s) with their own IDs (no new IDs).`,
          `send ${toSend.length} update(s) to QMS with the update tool (one update job, your email ${esc(email)}). They replace the published questions once the job is published.`,
          `send ${toSend.length} update(s)`, 'Nothing was sent; the published questions are unchanged.')) return null;
        const zip = new window.JSZip();
        for (const q of toSend) { zip.folder(q.id); for (const [n, b] of Object.entries(files[q.id])) zip.file(`${q.id}/${n}`, b); }
        const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
        const jobId = await attempt('Send the updates to QMS', async () => {
          try { return await critical(() => qsaSend(blob, toSend.map(q => q.id), email, 'update')); }
          catch (e) { if (e.notPosted) throw e; throw new Stopped(`Update stopped: ${e.message.replace(/the move/g, 'the update')}`); }
        }, 'The update tool refused it, so nothing was sent; Retry is safe.');
        const m2 = updMemo();
        toSend.forEach(q => { q.updJob = jobId; q.updSent = q.updTo; m2[q.id] = { jobId, fp: fingerprint(q), stems: q.updStems, content: q.updContent, to: q.updTo, at: new Date().toISOString() }; });
        updMemo(m2);
        // the deck's new text replaces a fix made earlier in the preview
        const over = toSend.filter(q => (fixes(sid)[q.id] || {}).state && fixes(sid)[q.id].state !== 'saved').map(q => q.id);
        for (const { id } of toSend) {
          const f = pcFixes(sid)[id], out = [...new Set(jobsOf(f).map(o => o.jobId).filter(Boolean))]; if (!f) continue; setPcFix(sid, id, null);
          const why = `Question ${id}: the deck's text replaces the edit made in Build on this PC.${out.length ? ` Don’t publish update job ${out.join(', ')} in QMS: it has the older text.` : ''}`; noteBatch(why); log(esc(why), 'warn');
        }
        if (over.length) { over.forEach(id => setFix(sid, id, null)); log(`The deck's text replaces the fix made in the preview for: ${over.join(', ')}. Look at ${over.length > 1 ? 'them' : 'it'} in the preview before Export.`, 'warn'); }
        log(`Update job ${esc(jobId)} sent to QMS (${toSend.length} question(s)).`, 'ok');
      }
      const jobs = [...new Set(list.map(q => q.updJob))];
      const pending = list.filter(q => !earlierDone.includes(q)), pendingJobs = [...new Set(pending.map(q => q.updJob))];
      list.autoPublished = false;
      if (!pending.length) { list.autoPublished = true; return jobs; }  // all published already: nothing to publish or ask
      let confirmedByUser = false;
      if (canPublish()) {
        const opens = pendingJobs.map((j, k) => btn(pendingJobs.length > 1 ? `Open update job ${k + 1} in QMS` : 'Open the update job in QMS', () => window.open(`https://qms.nagwa.com/questions/update/questions/${j}`, '_blank')));
        const how = await askPublish(`update job${pendingJobs.length > 1 ? 's' : ''} ${pendingJobs.map(esc).join(', ')} ${pendingJobs.length > 1 ? 'are' : 'is'} in QMS (Update Published Questions), unpublished.`, `the update${pending.length > 1 ? 's' : ''} (${pending.length} question(s))`, 'The update job is in QMS, unpublished.', opens);
        if (!how) return null;
        confirmedByUser = how === 'confirmed';
        if (how === 'auto') {
          list.autoPublished = true;
          for (const j of pendingJobs) {
            const ids = pending.filter(q => q.updJob === j).map(q => q.id);
            log(`Publishing update job ${esc(j)} in QMS (${ids.length} question(s))…`);
            const r = await critical(() => qmsPublish(j, ids));
            if (r.ok) log(`Update job ${esc(j)} published in QMS.`, 'ok');
            else { list.autoPublished = false; log(`Publishing update job ${esc(j)} did not work: ${esc(r.error)} Publish it yourself before Export.`, 'warn'); }
          }
        }
      }
      if (confirmedByUser) log('Manual publication confirmed. The updated questions will be checked before Export.');
      else if (!list.autoPublished) log(`Publish the update job${pendingJobs.length > 1 ? 's' : ''} in QMS (Update Published Questions) while the session is built: the run will wait for ${pendingJobs.length > 1 ? 'them' : 'it'} before Export.`, 'warn');
      return jobs;
    }
    // before Export: every update must be published (QMS shows the new text, and the new section when it moved)
    async function updatesPublished(list, jobs) {
      const opens = () => (jobs || []).map((j, k) => btn((jobs.length > 1 ? `Open update job ${k + 1}` : 'Open the update job') + ' in QMS', () => window.open(`https://qms.nagwa.com/questions/update/questions/${j}`, '_blank')));
      const late = () => notPublished(list);
      let left = await late();
      for (let k = 0; k < 5 && left.length && list.autoPublished; k++) { await sleep(5000); left = await late(); }
      if (!left.length) { log(`The ${list.length} update(s) are published in QMS.`, 'ok'); return true; }
      log(`Before Export: QMS doesn't show these update(s) yet: ${left.join(', ')}. Publish the update job in QMS (Update Published Questions), then Continue.`, 'warn');
      if (!await ask('I published the updates, continue', opens())) { log('Stopped before Export. The session is built; the update job is in QMS, unpublished.', 'warn'); RUN.outcome = 'stopped'; return false; }
      await attempt('Check the updated questions in QMS', async () => {
        left = await late();
        if (left.length) throw Object.assign(new Error(`QMS doesn't show the update yet for: ${left.join(', ')}.`), jobs && jobs[0] ? { openUrl: `https://qms.nagwa.com/questions/update/questions/${jobs[0]}`, openLabel: 'Open the update job in QMS' } : {});
      }, 'Publish the update job in QMS (Update Published Questions), then Retry.');
      log(`The ${list.length} update(s) are published in QMS.`, 'ok');
      return true;
    }

    async function fixPartTypes() {
      const s = await getSession(sid), fixed = partTypeFixes(s);
      if (fixed.length) { await api('/new-session/save', { sessionId: sid, session: s }); log(`Question types corrected before Export (the Session tool had stored part 1's type on later parts): ${esc(fixed.join(', '))}.`, 'warn'); }
      return fixed.length;
    }
    // v1.41.0 questions fixed in the preview: published and in the session? → what Export still waits for ('' = nothing)
    async function fixesWait() {
      if (!Object.values(fixes(sid)).some(f => f.state !== 'done' || (f.oldJobs || []).length)) return '';
      try { const r = await finishFixes(sid, 10); return r.left.map(x => `question ${x.qid}: ${x.why}`).join(' '); }
      catch (e) { return `the question fixes could not be checked (${e.message}).`; }
    }
    async function exportAndValidate(notes, idMap) {
    const early = Object.keys(fixes(sid)).length ? await fixesWait() : '';  // the published ones into the session before the readiness check
    if (early) log(`Question fixes not finished: ${esc(early)}`, 'warn');
    const pcQs = Object.entries(pcFixes(sid)).filter(([, f]) => f.state !== 'saved').map(([q]) => q);
    if (pcQs.length) log(`Question(s) ${pcQs.join(', ')} were edited in Build on this PC. If they show their old words in “Preview all slides”, refresh their section from QMS in the Session tool before Export.`, 'warn');
    if (keptWorksheets(sid)) await attempt('Put the worksheet IDs back', () => putWorksheetsBack(sid));
    const state = () => JSON.stringify(Object.entries(fixes(sid)).map(([q, f]) => [q, f.state, f.at]));
    for (let approved = false; ;) {
    const checked = state();
    // export readiness (title fixed automatically; any blocker can be fixed in the tool, then Retry)
    const rd = await attempt('Check export readiness', async () => {
      let r0 = await readiness();
      // v1.40.0 the readiness check itself refuses part 1's type on later parts (seen live 2026-12-23): corrected here, then asked again
      if (r0.rd && (r0.rd.blockers || []).some(b => /type mismatch/i.test(blockerText(b))) && await critical(fixPartTypes)) r0 = await readiness();
      const r = await ensureTitle(r0);
      if (!r) throw new Stopped('Stopped before Export. The session is built.');
      if (!r.rd) throw new Error(`the Session tool refused: ${r.problem}${r.payload ? ` (details: ${JSON.stringify(r.payload).slice(0, 400)})` : ''}`);
      const ux = r.rd.uxSummary || {};
      log(`Ready to export: ${ux.compileSlides || 0} slide(s) to compile, ${ux.questionsReferenced || 0} question(s), ${(r.rd.blockers || []).length} blocker(s).`, 'h');
      (r.rd.validationWarnings || []).forEach(w => log('Session tool (warning, Export still allowed): ' + esc(w.message || JSON.stringify(w)), 'warn'));
      whiteGloveNote((r.rd.blockers || []).map(blockerText), sid, ' Then press Retry. The Session tool decides; if it still refuses, ask its maintainers.');
      if ((r.rd.blockers || []).length) throw new Error('Session tool blocker(s): ' + r.rd.blockers.map(blockerText).join(' · ').replace(/\.$/, '') +
        (r.rd.blockers.some(b => /asset is missing/i.test((b.safeDiagnostics || []).join(' '))) ? '. This is usually a Graphic placeholder still waiting for the graphics team: put the picture in it (or replace it) in the Session tool.' : ''));
      return r.rd;
    }, 'Fix it in the Session tool (another tab), then press Retry.');
    const pv = btn('Preview all slides', () => previewSession());
    pv.dataset.sessionPreview = '1';
    if (!approved && !await checkpoint('the session is built and ready to export (no blockers).',
      'Export and publish the final MT package, then download it and check it with the quality team\'s rules. Use “Preview all slides” first to look through the whole session; Edit on a question there changes its words or type.' +
        (tooLong.length ? ` <b>Look first at slide(s) ${tooLong.map(x => x[0]).join(', ')} of the deck: their text may not fit on one slide.</b>` : ''),
      'export MT package', 'The session is built but not exported. You can export it from the tool.', [pv])) return;
    const waits = await fixesWait();
    if (!waits && state() === checked) break;
    if (!waits) { approved = true; log('A question fix came into the session after the readiness check: checked again.'); continue; }
    approved = false;
    log(`Export waits: ${esc(waits)} Finish it in Check &amp; edit slides, then press Export again.`, 'warn');
    }
    const others = Object.keys(fixes(sid)).length ? await othersPending(sid).catch(() => []) : [];
    if (others.length) log(`Not made here and not in this package: question edits waiting in the Session tool for ${others.map(esc).join(', ')}.`, 'warn');
    const exportKey = `d2m-${sid}-${Date.now()}`; // the same key on every Retry, so the tool never starts a second export
    ui.stage('export');
    const ex = await attempt('Start Export', () => critical(async () => {
      await fixPartTypes();
      return api('/new-session/export', { sessionId: sid, idempotencyKey: exportKey, teacherNotes: notes });
    }));
    const line = log('Exporting…');
    const st = await attempt('Follow the Export', async () => {
      let st, busy = 0;
      for (let i = 0; i < 360; i++) {
        await sleep(5000);
        // v1.38.0: only a look at the progress, so a busy or restarting server (502/503/504) is asked again for up to 3 minutes
        try { st = await api(`/session/finalize-status?jobId=${ex.jobId}&operationId=${ex.operationId}`); busy = 0; }
        catch (e) { if (!BUSY(e.status) || ++busy > 36) throw e; line.textContent = `Exporting… the Session tool's server is not answering (HTTP ${e.status}), asking again`; continue; }
        line.textContent = `Exporting… ${st.phase || st.state} ${st.completed || 0}/${st.total || 0}`; if (st.done) break;
      }
      return st;
    });
    if (st && st.errorCode === 'export_interrupted_by_server_restart') throw new Error('The Session tool\'s server restarted before the Export finished, so nothing was published. The session is complete: press Continue to export it again.');
    if (!st || st.state !== 'completed') throw new Error(`Export ended as “${st && st.state}”${st && st.errorCode ? ' (' + st.errorCode + ')' : ''}. Open Export in the tool for details.`);
    line.textContent = 'Export finished and published.';
    runSave(sid, { exported: true });
    log(`<a href="${SAT}/session/download-mt?sessionId=${sid}&t=${Date.now()}" download="${sid}_mt.zip">Download MT package</a> · <a href="${SAT}/session/download-pdf?sessionId=${sid}&t=${Date.now()}" download>Download PDF</a>`, 'ok');
    log('The whole session, from the title slide to the Thank You slide, is in the exported PDF:', 'h');
    $('d2m-actions').innerHTML = '';
    $('d2m-actions').appendChild(btn('Preview the whole session (PDF)', () => openSessionPdf()));
    window.__d2m = { pl, meta, idMap };

    // validate the exported package
    ui.stage('validate');
    log('Checking the MT package with the quality team\'s rules…', 'h');
    try {
      const mr = await fetch(`${SAT}/session/download-mt?sessionId=${sid}&t=${Date.now()}`, { credentials: 'include' });
      if (!mr.ok) throw new Error('HTTP ' + mr.status);
      window.__d2m.validation = await validatePackage(new Uint8Array(await mr.arrayBuffer()), sid);
    } catch (e) { log(`Could not download the MT package to validate it (${esc(e.message)}). Download it and use “Validate an MT zip…”.`, 'warn'); }
    }
  }
})();
