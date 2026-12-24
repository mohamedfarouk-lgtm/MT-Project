# Build on this PC, part 6: a question edited, or its type changed – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Native). Steps use checkbox (`- [ ]`) syntax.

**Goal:** after a build on this PC, alone or in a batch, a question's words, answers and type can be changed in the same window, published in QMS, and the package and tutors' PDF made again with it.

**Architecture:** the question form and its bar of today get a *store* object; today's functions are the default one, so the usual Build doesn't change. The PC store reads the question's published package, sends that package back with only `content` replaced as a QMS update job (the road of the deck's updates), and waits until QMS and the Session tool's preview both show it. Then the XML is made again with the same IDs, and the files with it.

**Tech stack:** `extension/engine.js`, `question-parts.js` (`D2M_QUESTION`), JSZip, the simulated Session tool in `extension-tests`. No helper change.

**Spec:** `docs/superpowers/specs/2026-12-24-edit-on-this-pc-design.md`, item 2. Version 1.46.0.

## Facts read (2026-12-24, reads only)
- `GET {JET}/questions/package/{id}`: one `{id}.json` (an object) and its files. Outside `content`: `question_id, parent_id, language…, section_id, source, number_of_parts`. No type there. Same `content` as `fetch-parent-question`.
- The package's XML names every part's `question_type`, so a new type needs a new XML.
- Questions are drawn from the Session tool's `/questions/{id}/preview`, which can be behind QMS.

## Global Constraints
- The usual Build, its window, its Export and its calls stay the same: comparison runs against v1.45.0 are identical.
- Nothing goes to `/new-session/...` for a question edited here, even when the session has a draft.
- Send and Publish each ask first, as today: “Once published, it replaces the question in every session that uses it.”
- A sent job is never sent again by itself. When no answer came back, the person looks in QMS.
- The deck isn't changed. Edits stay in this browser: `localStorage['d2m-pc-fixes:{sid}']`, never `d2m-fixes:{sid}` (Export reads that one).
- No Save button and no file for the batch while a question edit is unfinished; the panel and the row name the question.
- A question with pictures or audio keeps them: its files are sent back as they are.

## Review Focus
1. A deck with `question_status: update` built again after an edit here: the older update job isn't sent or offered for publishing again.
2. The page is reloaded between Send and Publish: the edit, its job and the block on Save are still there.
3. QMS shows the new text and the Session tool's preview still the old one: wait, don't stop with an error.
4. Someone changed the question in QMS after it was opened here: nothing is sent; the person chooses the current text or their own.
5. The same question in two decks of a batch: the other row's files are marked old and made again.

---

### Task 1: The PC store of question edits
**Files:** `extension/engine.js` (after section 4c); test `extension-tests/test-question-local.js` (new), `sim-local.js` (question packages, update jobs, publish, a preview that lags).

**Interfaces – produces:** `sessionStore(sid)` (today's functions) and `pcStore(run)`, both `{ list(), load(qid), save(qid, content, base), drop(qid), send(qids), finish(seconds), src(qid, name), others(), mix }`. `load` → `{ content, originalContent, baseSha, hasPending }`; `send` → `{ sent, failed }`; `finish` → `{ done, left }`. Record: `{ state: 'saved' | 'sending' | 'sent' | 'done', content, before, jobId, oldJobs, at }`.

- [ ] Test `save, send, publish`: the job's zip has `{id}/{id}.json` equal to the published one except `content`, and every other file byte for byte; form fields `jobType=update`, `tool=update`; one POST.
- [ ] Test `changed in QMS meanwhile`: `send` posts nothing → `failed: [{ qid, error: /changed in QMS/ }]`.
- [ ] Test `no answer to the send`: state stays `sending`, a second `send` posts nothing, the text says to look at QMS → Update Published Questions.
- [ ] Test `refused by the update tool` (`notPosted`): state back to `saved`.
- [ ] Test `finish waits for all three`: package, `fetch-parent-question` and preview. With the preview behind, `left` names the question; when it follows, `done`.
- [ ] Run: `node test-question-local.js ../extension` → FAIL (`pcStore` missing). Implement. Run → PASS.

### Task 2: The form and the bar on a store
**Files:** `engine.js` `questionEditor(ctx)`, `fixBar(sid, bar, changed)` → `fixBar(store, bar, changed)`; `openReview` passes the store.

- [ ] Existing question tests (`run-all.sh`, v1.41 lines) stay green with `sessionStore`: run them before and after.
- [ ] Test `a word`, `a type` (mcq → string, gap → ordering) on a PC build: the form opens without a session draft, pictures shown from the package, no call to `/new-session/`.
- [ ] Test `mix`: the multiple-choice share in the warning is counted from the package's XML.
- [ ] Implement; PASS.

### Task 3: Questions in the window of a PC build
**Files:** `engine.js` `pcSlides`, `openReview`, `previewLocal`, `pcList`.

**Interfaces – produces:** `pc.questions()` → `[{ id, role, sec, type, title }]`, one per parent ID, in the XML's order (not from `run.pages`, which is empty when the PDF failed). Preview: **Edit** on question pages too (`edit-question` message for a batch row).

- [ ] Tests: the list shows slides and questions in the session's order; a question of four parts is one item; it opens from the preview, alone and from a batch row; the list for the deck has the question's changes in words.
- [ ] Implement; PASS.

### Task 4: The files follow the question
**Files:** `engine.js` `finishHere`, `remake`, `buildHere`, `notPublished`, `sendUpdates`.

- [ ] Test `not finished → not saved`: after Save of an edit there are no Save buttons and no files for the batch, also after a reload and a new build; the log names the question; **Drop** brings the files back.
- [ ] Test `finished`: the XML is made again (`localFinal` + `xmlWithIds` with `run.ids`), the new type is in it, slide and worksheet IDs are the same, only that question is drawn again, no slide is compiled.
- [ ] Test `the XML refuses the new type`: the reason is shown, nothing can be saved, the edit is kept.
- [ ] Test `deck update built again after an edit` (Review Focus 1): no update POST, no publish question. `notPublished` and the `over` clean-up look at both stores.
- [ ] Test `locks`: no send while files are being made; no remake while sending or publishing.
- [ ] Implement; PASS.

### Task 5: Batch
**Files:** `engine.js` (batch rows: `changed`, `started`, `ended`; `Save all`).

- [ ] Tests: the row says “Question 123… edited, not published yet” and has no files; after publishing it makes them again; **Save all** leaves the row out and says why; another row with the same question is marked and made again; two rows can't publish at the same time.
- [ ] Implement; PASS.

### Task 6: Prove and record
- [ ] `run-all.sh`, helper tests, 7 comparison runs with v1.45.0 (identical session/QMS changes and checkpoints), new tests against v1.45.0 (must fail).
- [ ] Independent review of the whole change, its important points fixed test-first.
- [ ] Version 1.46.0, userscript, READMEs, case 94, PROCESS-LOG. Commit and push only with Mohamed's OK.
- [ ] Live, reads first: open the form on a PC build of 257102105405 and close it without saving. Then, **only with an OK that names the question ID**: one word changed, sent, published, checked in the package and the tutors' PDF, and put back with a second update.
