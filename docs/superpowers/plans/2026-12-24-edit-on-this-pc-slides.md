# Edit on this PC, part 1 (slides) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (Native, Mohamed's choice). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** after a build on this PC, for one deck or a batch row, slides are previewed and edited in the tool's own window, and the files are made again from them.

**Architecture:** the window reaches slides through a *store* (`load`, `put`, `picture`, `url`, `show`). The Session tool's store is today's code, unchanged; `pcStore` keeps slides in the frame or page that built them and compiles with the helper. `buildHere` is split so that everything after the slides (`finishHere`) can run again.

**Spec:** `docs/superpowers/specs/2026-12-24-edit-on-this-pc-design.md`

## Global Constraints
- With the Session tool's store, every call is as in v1.44.0 (`compare-runs.js` identical; the review and picture tests unchanged).
- No `/new-session/…` POST from the PC store. No new ID is asked for by an edit.
- Files made before an edit can't be saved. Version 1.45.0.
- Not committed or pushed without Mohamed's OK.

## Review Focus
- The window closed in the middle of a compile; Stop during the remake; the helper stopped.
- An edit kept, then the deck's slide changed, moved, or its picture changed (the same file name, another picture).
- Two edits of one slide; Undo save after a rebuild; a template slide; a slide with a changed picture; Edit freely.
- Batch: editing one row while another still builds; Re-check or a new batch with edits; Save all while files are being made again.
- Browser storage full.

### Task 0: two facts first (no product code)
- [ ] The XML of a real package: does it hold slide words or picture names? If so, the remake updates them.
- [ ] **Round trip:** every teaching slide of the three real sessions opened and saved without a change, compiled and compared with the build by pixels: blocks, free, template, table. A kind that differs isn't offered for editing until it doesn't.

### Task 1: the end of a build can run again (refactor, same files)
**Files:** `engine.js`: `buildHere` → `finishHere(run)`; `compileChecked(n, slideId, tex, files)` out of `localCompile`, not reading `RUN`.
- [ ] `test-local-run.js` and `test-build-local.js` green, unchanged.

### Task 2: the window on slides of the PC
**Files:** `engine.js` (`openReview`, `editSlide`, `editBlocks`; `pcDesk` beside `pictureDesk`), new `extension-tests/test-edit-local.js`
**Produces:** `openReview(sid, onClose, { pc })`; `pc` = `{ slides(), load(id) → g, save(id, { canvas, tex, assets, files }) → { pdf }, meta }`; `pcDesk` with `pictureDesk`'s methods. A slide's page is shown from its PDF. No questions in the list, no session ID box, unsaved slide edits are asked about on closing.
- [ ] Tests: a word changed and saved → the helper gets it, no Session tool POST, the new page is shown; a compile error or text off the slide → not saved, the message is shown; Undo save; a JPG replaced by a PNG → the same number, the new ending, the LaTeX follows, the old file is gone; works after a stopped run; blocks, free, template and code slides open; the window says when it waits for other decks.
- [ ] See them fail; implement; see them pass, with the present review and picture tests.

### Task 3: the files again
**Produces:** `run.remake()` with its own `RUN` state. At the first saved edit the old zip, PDF and check result are gone, also on the batch row; `sid`, `from`, `unsure`, `notes` stay.
- [ ] Tests: the zip and the PDF have the edited page, the same IDs; no edit → nothing is made again; an invalid package can't be saved; a failed PDF → the package can be saved, not the old PDF.

### Task 4: edits are kept
**Produces:** `P.keepEdit`, `P.editFor(all, id, base) → { edit } | { dropped } | {}`. `base` = hash of the slide's own content in the deck (texts, formats, positions, layout tag, picture IDs), not of the LaTeX, without notes and fallback flags. Kept: canvas, LaTeX body, picture IDs, never picture bytes. The body goes into the freshly made header (`withBody`).
- [ ] Tests: used again after a rebuild, also with a corrected title or grade; the deck's slide changed → the deck wins, said with the slide number; **Use the deck's slide** gives it back; an edit that no longer compiles → the slide is named, the edit is kept, no silent change; browser full → the slide IDs are still kept, the row says the edits are not.
- [ ] An earlier package with an edited slide: its ID is still found (`fromZip`), or the slide is named as unsure.

### Task 5: preview and batch rows
- [ ] Preview: title, contents, slides, questions, thank you, in the package's order; Edit on a slide opens it.
- [ ] Batch: Edit slides on a finished row; Back to batch makes that row's files again **under the batch's own watching** (`driveTick`, then `finishLocal`), so a failure ends the row and never waits for a hidden Retry; Save all waits; other rows go on; an edit while the others fill the helper's queue; Re-check asks before unsaved files go.

### Task 6: the list for the deck, texts, version, checks
- [ ] “Correct the deck too”: the changes by slide number, with Copy; also shown when the files are saved (a colleague who builds from the deck gets the same IDs without the edits).
- [ ] `helper/install/GUIDE-MAC.md`: how to correct a slide.
- [ ] READMEs, PROCESS-LOG, CASE-CHECKLIST, `run-all.sh`, version 1.45.0, userscript; `run-all.sh` once; 7 comparison runs; one independent review; live try with Mohamed's OK.
