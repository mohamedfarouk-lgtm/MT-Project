# Build on this PC, part 3: the tutors' PDF — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After the zip, **Build on this PC** also makes `{sid}_slides_and_questions.pdf`: the slides with their teacher notes and every question with its answer, as in the Session tool's “Download pdf”.

**Architecture:** The page list comes from the same XML and the same compiled slides as the zip. The helper draws each question (`D2MLocal.drawQuestion`, part 1). All teacher notes and question labels are written in one LaTeX job through the existing `compileSlide`. A new page-free module puts the pages together with `pdf-lib`. The helper itself doesn't change.

**Tech Stack:** the panel's plain JavaScript, `pdf-lib` (already in `mmt-validate.js` as `window.PDFLib`), the helper from part 1, jsdom tests.

**Spec:** `docs/superpowers/specs/2026-12-23-build-on-this-pc-design.md`, step 4 of its order of work.

**Not in this plan:** Windows, installers and guide, batch, other languages.

## Measured on 24 December, so not in the tasks

| What | Result |
|---|---|
| Order of the pages in 6 real PDFs against their packages' XML (356 pages, full-page notes aside) | the same, every page: title, contents, each section's slides and questions, then its worksheet questions, recap, thank you |
| Page size | always 800 × 600 |
| Teacher notes in the 9 PDFs that can be read as text | 81 in a band under the page, 9 on a page of their own. Never anything else |
| Question labels, 494 pages | right and top edges are the picture's right and top edges; the picture is centred, at most 752 × 552; three roles only, each with its own colour |
| Audio questions | the Session tool adds what is said in the audio as a teacher note by itself (12 of 12 checked). The deck doesn't have it; the question has it (`data-transcript`) |
| All 55 question pages of 156170329539 drawn in Mohamed's Chrome | 28 s, no errors, 5.2 MB |
| 12 real notes, one very long note and one with odd letters, in one LaTeX job | 0.65 s; the server's own font (`Noto-Regular.ttf`, in the class folder); each real note on the same kind of page as in the server's PDF. ✓ and emoji are missing, Arabic comes out reversed |

## Global Constraints

- Commit and push only when Mohamed says so. Stage by exact path, never `git add -A`.
- Class files, fonts, decks, packages and tutors' PDFs never enter git.
- Nothing is written to the Session tool or QMS. Reading is allowed.
- The zip doesn't wait for the PDF and doesn't depend on it: **Save MT package** is there as soon as the package is valid.
- No page is left out silently. A question that can't be drawn, a note that didn't come out or a letter the font doesn't have: no tutors' PDF, with the slide number or question ID. Never a PDF with a hole.
- The PDF and the zip are from the same build: same XML, same slide PDFs, same questions.
- The present Build and Check deck make exactly the same calls as before (`compare-runs.js`).
- Same pages, order, notes, questions and answers as the server's. Labels and bands look alike but needn't be equal pixel by pixel.
- Texts people see: short, plain words, with the deck's slide number.
- Slow checks run side by side. Targeted tests per task; `run-all.sh` once, in the last task.

## Decisions to confirm

1. **A question with both a writer's note and a listening text prints both**, the writer's first. No real example was found, so what the server does isn't known. This way nothing is lost.
2. **One label size for all grades** (the one of G6 to G12). In G3 the server's label is taller and covers part of the word “Question”; ours won't.

## Review Focus

1. A multi-part listening question: the text of its shared audio is on the first part only, a part's own audio on that part. (Task 1)
2. A note of exactly 2 lines, of 3 lines, and one longer than a page. (Task 2)
3. Emoji, ✓, phonics signs (ʃ) or Arabic in a note: drawn correctly, or stopped with the slide number. (Task 2)
4. A question changed in QMS between the zip's check and the drawing: noticed, not mixed. (Task 4)
5. One question fails and is retried, or Stop is pressed in the middle: the zip can still be saved, and only what is missing is drawn again. (Task 4)

## Files

| File | Job |
|---|---|
| `tools/deck-to-mt/extension/tutors-pdf.js` (new) | `window.D2MTutors`: page list, notes, the LaTeX for notes and labels, the PDF and its check. No page, no network |
| `tools/deck-to-mt/extension/local-build.js` | `drawQuestion` also gives back the question it drew |
| `tools/deck-to-mt/extension/engine.js` | drawing the questions, the panel's lines and buttons |
| `tools/deck-to-mt/userscript/build.js` | the new file in the script |
| `tools/deck-to-mt/extension-tests/test-tutors-pdf.js` (new) | Tasks 1 to 3; also added to `run-all.sh` and the README |
| `tools/deck-to-mt/extension-tests/test-local-build.js`, `test-local-run.js` | Tasks 1 and 4 |
| `tools/deck-to-mt/helper/accept/tutors.js` (new) | Task 5: our PDF against a real one |

---

### Task 1: What goes on which page

**Files:** Create `extension/tutors-pdf.js`; modify `extension/local-build.js`. Test: `extension-tests/test-tutors-pdf.js`, `test-local-build.js`.

**Interfaces:**
- Produces: `D2MTutors.pages(xml, entries) → [{ key, kind: 'slide' | 'question', id, label, role, note, n }]`, in the XML's order. `entries`: `[{ id, role, notes, n }]`, slides by slide ID and question parts by the engine's `qEntries`. `key` is the slide ID or `questionId.NN`; `label` has `.NN` only when `number_of_parts` is over 1. The XML's worksheet rows have no role, so the role always comes from `entries`.
- Produces: `D2MTutors.transcripts(question, part) → string`, from the question's JSON.
- Produces: `D2MLocal.drawQuestion(id) → { ok, png, width, height, question }`, `question` = the `QUESTION` object of the preview it drew.

`transcripts` reads the statement and the part's stem with `DOMParser` and takes every `audio[data-transcript]` in order. The statement's audio belongs to part 1 only.

- [ ] **Step 1: Failing tests**
```js
ok('pages in the XML\'s order: title, contents, slides, questions, worksheet, recap, thank you', …)
ok('a question of one part: 978129818182; of several: 309104954080.02', …)
ok('a worksheet question has its role from the deck', role === 'practice')
ok('a page of the XML without an entry → an error with its ID', …)
ok('audio in the statement: a note on part 1, none on part 2', …)
ok('audio in part 2\'s stem: a note on part 2 only', …)
ok('a writer\'s note and a listening text: both, the writer\'s first', note === 'Ask first.\nslip')
ok('&quot; and &amp; in data-transcript are read as letters', …)
// test-local-build.js
ok('drawQuestion gives back the question it drew', r.question.question_id === '978129818182')
```
- [ ] **Step 2:** Run both → FAIL. **Step 3:** Implement. **Step 4:** Run both → PASS.
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 2: Notes and labels, in one LaTeX job

**Files:** Modify `extension/tutors-pdf.js`. Test: `test-tutors-pdf.js`; the real compile in `helper/accept/tutors.js --notes`.

**Interfaces:**
- Produces: `D2MTutors.notesTex(pages) → tex`, a document for `D2MLocal.compileSlide({ id: '000000000001', tex, files: [] })`. Every page carries its key in the PDF page attribute `/D2M`: `note:{key}`, or `label:{key}`.

| Part | Values (points, from the top left; from the server's PDFs) |
|---|---|
| band | page 800 × 120; background 1 .972549 .882353; bar 3 high, .85098 .466667 .0235294 |
| band: “Teacher note” | 13, at 10.8 / baseline 24.7, colour .572549 .25098 .054902 |
| band: text | 12, line 25.2, first baseline 52.6, width 778.4, colour .117647 .160784 .231373 |
| own page | 800 × 600, same colours; “Teacher note” 16 at 27.6 / 44.7; text 22, line 48, first baseline 85.1, width 744 |
| label | 55 high; ID box then role box, white role text on the role's colour; text 24, or 22 for an ID with `.NN` |
| Example | .909804 .952941 .988235 and .180392 .490196 .768627 |
| Interactive example | .94902 .917647 .988235 and .478431 .282353 .768627 |
| Practice, Checkpoint | .901961 .968627 .933333 and .117647 .568627 .360784, with the role's own word |

**The rule:** a note of at most 2 lines at the band's size goes in the band. Otherwise it gets its own page, and goes on to a second one if needed. LaTeX decides, because it knows the lines; the page's height tells the panel.

Letters: emoji from Noto Color Emoji, other letters the font lacks from the class folder's fonts, Arabic runs from right to left with `DroidArabicNaskhRegular.ttf`. What is still missing comes back in the helper's `warnings`; it stops the PDF and names the slides whose note has that letter. The first baselines are set explicitly: in the trial the band's text stood about 8 points too low and the own page's about 7 too high.

- [ ] **Step 1: Failing tests:** `\ { } $ & # % _ ^ ~` escaped; two paragraphs stay two; one `/D2M` key per note and label; no notes and no questions → no job.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5: Real compile.** The notes of the four decks at hand (after `teacherNotes`) and the 12 listening texts, through the helper's compiler. Expected: each on the same kind of page as in the server's PDF, the same line breaks, and baselines within 1 point. Also a note of 2 lines, 3 lines and 30 lines, and `ʃ → ✓ 🙂 مرحبا`: looked at.
- [ ] **Step 6:** Stage; commit when OK'd.

### Task 3: The PDF and its check

**Files:** Modify `extension/tutors-pdf.js`. Test: `test-tutors-pdf.js`.

**Interfaces:**
- Consumes: Task 1 `pages`; Task 2's compiled PDF; the zip's slides `Map(slideId → { pdf })`; `drawn: Map(key → { png, width, height })`.
- Produces: `D2MTutors.assemble({ pages, slides, drawn, notesPdf }) → { pdf: Uint8Array | null, problems: string[], count: { slides, questions, notes } }`.

Every page is first made at 800 × 600: the slide's PDF as it is, or the question's picture centred at the largest size inside 752 × 552 with its label on the picture's top right corner, scaled by picture width / 736. If the page has a note in a band, the whole page is scaled to 0.8 at (80, 120) and the band goes below it. A note on its own page follows its page at full size.

- [ ] **Step 1: Failing tests**
```js
ok('one page per slide and question part, plus one for each long note', …)
ok('a band: the page at 0.8, at 80 / 120', …)
ok('a tall question: 552 high, centred; a wide one: 752 wide', …)
ok('the same question twice in the session: two pages, one picture in the file', …)
ok('a slide without its PDF, a question without its picture, a note without its page, a page nobody asked for → each a problem, and no PDF', …)
ok('the text of the notes can be selected', …)
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with `embedPdf` and `embedPng`. **Step 4:** Run → PASS.
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 4: In the panel

**Files:** Modify `extension/engine.js`, `userscript/build.js`. Test: `test-local-run.js`, `test-userscript.js`.

**Interfaces:** Consumes everything above. In `buildHere(r)`, after **Save MT package** is offered: `tutorsPdf({ r, xml, ids, made }) → pdf | null`.

```
 Package     29 slides, 38 worksheet questions
 Check       passed
 Tutors' PDF 67 pages: 12 slides, 55 questions, 8 notes

 [Preview slides]  [Save MT package]  [Preview tutors' PDF]  [Save tutors' PDF]
```

- Questions are drawn 4 at a time, with progress. Stop is checked between them.
- Every question's text is read again at each build. An unchanged one isn't drawn again in the same tab: kept by a fingerprint of its content, like the slides.
- The drawn question's `content` must equal the one kept for this build's check (`keptQuestions`). If not: “Question 978129818182 was changed in QMS during this build. Build again.”
- A question that fails: its slide number and reason, and Retry for the failed ones only. The zip stays saveable the whole time.
- The line “The teacher notes and the tutors' PDF are not in this package” goes. Instead: “The notes are in the tutors' PDF, not in the package.”
- File name: `{sid}_slides_and_questions.pdf`.

- [ ] **Step 1: Failing tests:** the whole build gives both files; the zip can be saved before the first question is drawn; one question fails → no PDF, the zip still there, Retry draws only that one; Stop in the middle → the zip still there; a question changed meanwhile → said, no PDF; a missing letter → the slide named, no PDF; built again → no question drawn again; the helper stops → its message and Retry; no write to the Session tool or QMS.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; `test-local-build.js`, `test-userscript.js`, `test-build-all.js` → PASS.
- [ ] **Step 5:** The 7 comparison runs against `fe008a0` → identical.
- [ ] **Step 6:** Stage; commit when OK'd.

### Task 5: Against real PDFs, live

**Files:** Create `helper/accept/tutors.js <ours.pdf> <exported.pdf>`: page by page the kind, the ID and role, the note's words, and the picture (how much of the page looks different); a list of what differs, exit 1 if anything does.

- [ ] **Step 1:** A real PDF against itself → 0 differences; two different ones → differences listed.
- [ ] **Step 2: Offline:** 589108539046 (multi-part listening, 5 own-page notes), page list and notes only, from its package, its stored questions and its PDF → the same.
- [ ] **Step 3 (Mohamed installs the script):** 257102105405 (notes on questions, in bands) and 584173650143 (a note on its own page) with **Build on this PC**. Their IDs are already kept in his Chrome: **no new IDs**, nothing written.
- [ ] **Step 4:** Compare. Expected: same pages in the same order, same IDs and roles, same notes, same answers. Each difference is explained: the deck or question changed after the export, a slide edited in the Session tool, or our mistake (fixed with a test first).
- [ ] **Step 5:** Mohamed looks through 156170329539's PDF, the first one with no export to compare with.
- [ ] **Step 6:** `run-all.sh`, its parts side by side → all pass; one independent review of the whole change; its findings fixed; log, case list, spec (transcripts; the 2-line rule) and README updated; version 1.43.0, not released.

## If something doesn't work

- LaTeX can't draw a script we need in notes: that note's page is made as a picture by the panel instead; the rest stays text.
- The preview address changes or stops answering: Retry, and the zip is not affected.
