# Edit Questions from the Preview (v1.41.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A question's wording or type can be fixed from "Preview all slides" or Check & edit slides, and Export waits until the fix is published in QMS and in the session.

**Architecture:** A new pure file, `question-parts.js`, reads a question's JSON into editable texts, writes them back, changes the type and compares contents. `engine.js` gets the calls (the Session tool's `question-updates`), a per-session record of fixes, the finish steps, a question form in the edit window and an Export stop.

**Tech Stack:** Vanilla JS (browser; tests with node + jsdom), the Session tool's API, Tampermonkey or the Chrome extension.

**Spec:** `docs/superpowers/specs/2026-12-23-edit-questions-design.md` (its v1.41.0 part; removing and adding questions are later plans).

## Global Constraints

- Version `1.41.0` in `extension/manifest.json`, `engine.js` (`VERSION` + header note), `extension/README.md`.
- The question's ID, section, subject, grade and number of parts never change. Texts not edited stay byte for byte the same.
- Send only the IDs edited here: always `POST …/send { questionIds: [...] }`, never an empty body.
- `poll` "completed" and `GET question-updates` are never taken as proof. Proof = the package's content (`/questions-update-clone-convert-tool/api/questions/package/{id}`) equals what was sent; wait up to 180 s, every 5 s.
- Order: publish → package live → refresh section → worksheet IDs put back → readiness.
- Types offered, each to each: `mcq`, `mrq`, `string`, `frq`, `gap`, `ordering`, `matching`. A new part has the shape of a published question of that type (the fixtures), not of the Session tool's “Add part” samples, which differ (`gaps`, `correct_answer.value`). Ordering: `direction: "horizontal"`. `ai_template_id`: string `810101820742`, frq `360195767417`. Guideline comment: `Correct answer.`
- Normal builds unchanged: `compare-old.sh` reports 0 runs differ.
- Live steps (send, publish, changing a real session, Export) only with Mohamed's OK at that moment.
- Commit and push only when Mohamed says so. Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Targeted tests per task; the full `run-all.sh` once, in Task 6.

## Review Focus

- The panel is closed or the page reloaded between "sent" and "published": the fix is still listed and Export still stops (Task 2).
- `<`, `&` or text pasted from Word typed in a question: shown as typed, no tags get in (Tasks 1, 3).
- The same question is in the session twice (two roles) or as parts `.01`–`.04`: one fix, every entry refreshed (Task 2).
- QMS refuses the update, or publishing fails: the reason is shown, the edit is kept, Send can be pressed again (Task 3).
- The same choice text appears twice after an edit ("some" / "Some "): refused before saving (Task 1).

## Files

| File | Responsibility |
|---|---|
| Create `extension/question-parts.js` | `window.D2M_QUESTION`: read, write, change type, check, compare. No network, no window UI |
| Modify `extension/engine.js` | Calls, fix record, finish steps, question form, preview, Export stop, safe refresh |
| Modify `extension/background.js:16,175`, `userscript/build.js` | Load `question-parts.js` after `layout-parts.js` |
| Create `extension-tests/test-question-parts.js`, `test-question-fix.js`, `test-question-edit.js` | Tests of Tasks 1, 2 + 5, 3 |
| Create `extension-tests/fixtures/questions.json` | One real question JSON per type, taken read-only from S05–S07 packages |

---

### Task 1: Read, write and compare a question

**Files:** create `extension/question-parts.js`, `extension-tests/test-question-parts.js`, `extension-tests/fixtures/questions.json`; modify `background.js`, `userscript/build.js`, `run-all.sh`, `README.md` (Checks).

**Interfaces, produces `window.D2M_QUESTION`:**
- `segments(html) → [{ i, text }]`: the text nodes, entities decoded, in order.
- `setSegments(html, Map(i → text)) → html`: only those text nodes change, escaped (`& < >`); `\u00a0` written as `&nbsp;`.
- `fields(part) → [{ key, label, html }]`: keys `stem`, `choice:0…`, `answer:0…`, `key:0…` (gap), `item:0…` (ordering), `a:0…`, `b:0…` (matching), `explanation`.
- `write(part, Map(key → html), correct?: number[]) → part`: a new part; copies of a text change with it.
- `changeType(part, type, answers, stem?) → part`: keeps `n`, `explanation` and, without `stem`, the stem. `answers` by type: `mcq` / `mrq` `{ texts, correct: number[] }`; `string` / `frq` `{ texts }`; `gap` `{ texts, extra: string[] }`; `ordering` `{ texts }` in the right order; `matching` `{ pairs: [left, right][] }`. Shuffled `display_order` / right side never equals the right order.
- `answersOf(part, type) → answers`: what can be carried over to that type (the correct choice → accepted answer; gap words → choices), else empty.
- `stemText(html) → string` and `stemHtml(text, oldHtml, type) → html`: `___` ↔ blank (`data-node-variation` `gap` for gap, else `space`), new line ↔ `<br>`, pictures and audio of `oldHtml` kept.
- `check(content) → string[]`: problems in plain words; `[]` = fine.
- `cannotEdit(content) → string`: `''`, or why ("it has a formula", "it has a table", "type counting is not supported here").
- `hasSound(content) → boolean`: an audio node or an `_introduction` / `_hint` / `_explanation` `.mp3`.
- `same(a, b, { anyChoiceOrder = false }) → boolean`: key order never matters.

- [ ] **Step 1:** Save the fixtures: one each of `mcq`, `mrq`, `string`, `frq`, `gap`, `ordering`, `matching`, a four-part reading question, and one with audio. Contents only, no names or emails.
- [ ] **Step 2: Failing tests**, including:

```js
const Q = w.D2M_QUESTION, m = FIX.mcq.parts[0];  // I drink ___ milk every day. an / a / some*
ok(Q.segments(m.stem).map(s => s.text).join('|') === 'Choose the correct answer.|I drink |\u00a0| milk every day.', 'texts in order');
const st = Q.setSegments(m.stem, new Map([[3, ' milk & <tea>.']]));
ok(st === m.stem.replace(' milk every day.', ' milk &amp; &lt;tea&gt;.'), 'only that text changes, escaped');
for (const [n, c] of Object.entries(FIX)) for (const p of c.parts) ok(JSON.stringify(Q.write(p, new Map())) === JSON.stringify(p), `${n}: no edit, same bytes`);
const e = Q.write(m, new Map([['choice:2', '<p><span>much</span></p>']]));
ok(e.correct_answer.value === '<p><span>much</span></p>' && e.correct_answer.label === 'C', 'the correct answer follows its choice');
const s = Q.changeType(m, 'string', { texts: ['some'], correct: [] });
ok(s.type === 'string' && s.ai_template_id === '810101820742' && s.acceptable_answers[0] === '<p><span>some</span></p>' && s.guidelines[0].student_answer === 'some' && s.guidelines[0].comment === 'Correct answer.' && !('choices' in s), 'MCQ → short answer');
ok(Q.check({ parts: [Q.write(m, new Map([['choice:0', '<p><span>Some </span></p>']]))] }).length === 1, 'two equal choices refused');
ok(Q.same({ parts: [m] }, { parts: [shuffled(m)] }, { anyChoiceOrder: true }) && !Q.same({ parts: [m] }, { parts: [shuffled(m)] }), 'choice order only ignored when asked');
ok(!Q.same({ parts: [m] }, { parts: [s] }) && !Q.same({ parts: [m] }, { parts: [otherCorrect(m)] }, { anyChoiceOrder: true }), 'a type or answer change is a difference');
```

  Every pair of the seven types (42): `check` of the result is `[]`, its keys and their kinds equal the fixture's of that type, `n` and the explanation are kept, and pictures and audio in the stem are still there. Refused: `mrq` with one correct, `gap` with 2 words for 3 blanks, `ordering` with 2 items, `matching` with 1 pair.
  Also one copy test per type: `mrq.correct_answer`, `string.guidelines[].student_answer`, `gap`, `ordering` and `matching` `correct_answer`.
- [ ] **Step 3:** `node tools/deck-to-mt/extension-tests/test-question-parts.js tools/deck-to-mt/extension` → FAIL, `D2M_QUESTION` missing.
- [ ] **Step 4:** Write `question-parts.js` (same IIFE form as `layout-parts.js`); add it to the three load lists, `run-all.sh` and the README Checks.
- [ ] **Step 5:** Run it again plus `test-background.js` and `test-userscript.js` → all pass.
- [ ] **Step 6:** Stop for the commit OK: `feat: read and write a question's texts and type`.

### Task 2: Save, send, publish and finish a fix

**Files:** modify `engine.js` (new block after `qsaSend`, before "validations from the MMT tool"; the two `refresh-from-qms` calls); create `extension-tests/test-question-fix.js`.

**Interfaces:**
- Consumes `D2M_QUESTION.same`.
- Produces (top level of `engine.js`, usable by the run and by the edit window):
  - `api(path, body, base, limit, method = 'POST')`: new last parameter, for `PUT` / `DELETE`.
  - `fixes(sid, save?) → { [qid]: { state: 'saved'|'sent'|'live'|'done', content, before, jobId, inTool?: true, at } }`, in `localStorage['d2m-fixes:' + sid]`. `qid` is always the 12-digit ID without its part.
  - `loadQuestion(sid, qid) → { content, baseSha, hasPending, stale, assets, context }`
  - `saveFix(sid, qid, content, baseSha)`, `discardFix(sid, qid)`
  - `sendFixes(sid, qids) → { sent: qid[], failed: [{ qid, error }] }`
  - `packageContent(qid) → content`
  - `waitLive(sid, qids) → qid[]` still not live after 180 s
  - `refreshSection(sid, sectionId)`: refresh with `apply: true`, worksheet ID kept
  - `finishFixes(sid) → { done: qid[], left: [{ qid, why }] }`
  - `othersPending(sid) → qid[]`: waiting in the Session tool, not in our record

`refreshSection`: read the draft; refresh; read again; if a section's `worksheet.worksheetId` is gone from `sections` or `meta.sections`, put it back with `/new-session/save` and read once more. Then item order, question IDs, roles, slide IDs, section IDs and worksheet IDs must equal the first reading, otherwise throw `Error` naming what changed. No save when nothing was lost.

- [ ] **Step 1:** In `test-question-fix.js` write a simulated tool with the behaviour seen live: `poll` "completed" while the package is old; the package turns new some polls after `publish`; refresh copies type and readiness copy from the package and drops `worksheetId`; a stale `baseSha` answers 409 with code `QUESTION_CHANGED_IN_QMS`. `sleep` is shortened.
- [ ] **Step 2: Failing tests** (names are the assertions): "completed but unpublished is not done"; "refresh only after the package is live"; "worksheet ID kept in both places"; "a refresh that reorders items throws"; "no extra save when the worksheet ID was not lost"; "another person's waiting edit is not sent, and is named"; "sent, then page reloaded: still listed"; "parts .01–.04 and two roles: one update, every entry has the new type"; "refused by QMS: state back to saved, error returned"; "readiness still names the question: not done".
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement; use `refreshSection` for both existing refresh calls. **Step 5:** Run → pass; also `test-run.js` default, `SRC_STALE=1` and `DECK=deck-parts.pptx PART_TYPES=1` → pass.
- [ ] **Step 6:** Stop for the commit OK: `feat: question fixes sent, published and brought into the session`.

### Task 3: The question form in Check & edit slides

**Files:** modify `engine.js` (`openReview`, new `questionEditor`, `REVIEW_CSS`); create `extension-tests/test-question-edit.js`.

**Interfaces:**
- Consumes Tasks 1 and 2, `qmsPublish`, `canPublish`.
- Produces `openReview(want, onClose, { question } = {})`: opens with that question picked; `questionEditor({ sid, qid, listItem })`.

What it shows (copy fixed here):
- List: slides and questions in session order; a question is one entry (parts together), caption `Question · <role>` and its ID. Badges: `Edited, not sent`, `Not published yet`, `In the session`.
- Form: type menu (`Multiple choice`, `Choose two`, `Short written answer`, `Open written answer`, `Gap fill`, `Ordering`, `Matching`). Picking another type shows that type's answer boxes, filled from `answersOf`, and the question text as plain text with `___` for a blank. Picking the first type again brings the question back as it was. Without a type change: each text drawn from its HTML with every text node a plain-text editable span, blanks and pictures fixed. Paste gives plain words.
- Lines: `This changes the question in every session that uses it.` With sound: `The audio is not changed and may no longer match.` After a type change: `Check that the instruction still fits the new type.` plus the section rules' answer (15–25 practice questions, two examples, share of multiple choice).
- `cannotEdit`: the reason and `Edit this one in the Session tool`, which records the ID with `inTool: true`.
- `stale`, or 409 on save: `This question changed in QMS after you opened it.` with `Start from the current text` / `Keep my edit`.
- Bar: `Send 2 fixes to QMS` → a confirm in the window (never the run's checkpoint, which may be waiting at Export) → `Publish for me` / `I'll publish it myself` with a link to the job → `Checking QMS…` → `In the session`.
- When done: slide number, ID, old text → new text, `Copy for the deck`, with `If the deck is not corrected, building it again can bring the old text back.`

- [ ] **Step 1: Failing tests:** list order with slides and questions; typing changes only that text in the `PUT` body; no edit → Save disabled; pasted `<b>` arrives as plain text; each of the seven types' boxes sends its Task 1 shape; back to the first type sends nothing; two correct answers in MCQ refused; a sound question shows its line; a formula question shows the Session tool button and is recorded; send posts exactly the edited IDs; refusal shows the reason and keeps the edit; the extension path (no auto-publish) finishes after `I published it`; closing with an unsaved edit asks first.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → pass; also `test-review.js`, `test-review-session.js`, `test-layout-edit.js`, `test-blocks.js` → pass.
- [ ] **Step 5:** Stop for the commit OK: `feat: questions edited in Check & edit slides`.

### Task 4: The preview shows the real question, with Edit

**Files:** modify `engine.js` (`previewSession`, the batch table's click handler); extend `test-preview.js`, `test-batch.js`.

**Interfaces:** consumes `openReview(…, { question })`, `fixes`. Produces the message `{ __d2m: 'edit-question', sid, qid }` from a batch frame to the batch page.

- [ ] **Step 1: Failing tests:** a question page is an iframe on `/session-authoring-tool/api/questions/{id}/preview`; when that call fails, the deck's text as today; a fix in state `sent` shows `Not published yet`, `saved` shows `Edited, not sent`; **Edit** calls `openReview` with that ID and focuses the main tab; in a batch the frame's message opens the window through the same path as **Edit slides** (`r.b.editing = true`, `barrier()`), only from the row's own frame, only when that row waits at Export; after a fix, the open preview's page reloads.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (PDF from the package stays the first choice when there is one and no fix is open). **Step 4:** Run both → pass.
- [ ] **Step 5:** Stop for the commit OK: `feat: edit a question from the preview`.

### Task 5: Export waits for fixes; updates compared in full

**Files:** modify `engine.js` (`exportAndValidate`, `notPublished`, `sendUpdates`, `continueOne`'s Export release); extend `test-question-fix.js`, `test-run.js` (`UPD_TYPE=1`), `run-all.sh`.

**Interfaces:** consumes `fixes`, `finishFixes`, `othersPending`, `D2M_QUESTION.same`. `updMemo` entries get `content` (the JSON sent) beside `stems`; entries without it are compared by `stems` as before.

- [ ] **Step 1: Failing tests:**
  - A fix in state `saved`, `sent` or `live` stops Export and names the question; checked after the person's Export OK too, since a fix can be made while it waits. The batch stops only that row.
  - `inTool: true`: Export stops until the Session tool's content equals the package.
  - Someone else's waiting edit: a warning line, Export goes on.
  - `UPD_TYPE=1`: an update that changes only the type or the correct answer is not "already published"; one with shuffled choices is.
  - A question from an update slide, then fixed: the fix is the expected content, and the older job is not published again on Continue.
- [ ] **Step 2:** Run → FAIL (and the `UPD_TYPE=1` one fails on v1.40.0). **Step 3:** Implement. **Step 4:** Run, plus `DECK=deck-update.pptx` and `test-build-all.js` → pass.
- [ ] **Step 5:** Stop for the commit OK: `feat: Export waits for question fixes; updates compared in full`.

### Task 6: Release and live check

- [ ] **Step 1:** Version `1.41.0`, README sentence, `PROCESS-LOG.md` (3.4 row with the live facts of 2026-12-23, Activity log), `CASE-CHECKLIST.md` (next free case), `node tools/deck-to-mt/userscript/build.js`.
- [ ] **Step 2:** At the same time: `JOBS=6 bash tools/deck-to-mt/extension-tests/run-all.sh` → all pass; `bash tools/deck-to-mt/extension-tests/compare-old.sh HEAD` → 0 runs differ. The new tests run against the v1.40.0 copy → fail there.
- [ ] **Step 3: Live, each with Mohamed's OK:** back up the question and the draft; (a) one real wording fix from the preview; (b) one question through all seven types and back to the original, each published and seen in the package, in the session and in readiness; (c) after Mohamed's own Export of that session, open the MT package and find the new wording. If (c) shows the old text, v1.41.0 is not released until the cause is found.
- [ ] **Step 4:** Report; ask for the commit, the push and the merge to `main` (the team's script updates from `main`).
