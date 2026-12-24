# Build on this PC, part 4: Batch — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Batch page builds 2 to 5 decks on this PC at the same time: a zip and a tutors' PDF for each, without the Session tool's build or Export.

**Architecture:** As in the usual Build all, each deck runs in its own hidden frame with the unchanged engine, and the batch page answers its prompts by their labels. The frame's **Build on this PC** button is pressed instead of **Build**. The one new prompt, taking slide IDs, becomes an OK type of its own. The finished files are handed to the batch page, so they don't depend on the frame. The helper already shares its work between callers (slides and questions wait in one queue), so it doesn't change.

**Tech Stack:** the panel's plain JavaScript (`engine.js`), jsdom tests.

**Spec:** `docs/superpowers/specs/2026-12-23-build-on-this-pc-design.md`, step 8 of its order of work. One change to it: the decks run side by side, not one after another (Mohamed's standing choice for Batch); the helper's queue keeps the computer from being overloaded.

**Not in this plan:** Windows, installers and guide, continuing decks that wait for Graphic (those use the usual Build).

**Changed while building:** the Skip / Continue / Clear choice doesn't apply to a local batch at all (Skip is the default of every session with a draft); a deck that failed is built again alone after Re-check; IDs that can't be compared with the Session tool's package are said on the row, and then no new ones are taken.

## Global Constraints

- Commit and push only when Mohamed says so. Stage by exact path, never `git add -A`.
- IDs are taken from the 12-digit service only after one OK that names each deck and its exact number. Tests never call the service.
- A local batch never clears, opens, writes or exports a draft: no POST to the Session tool. Questions are sent to QMS and published only through the OKs that exist today.
- The usual Build all, Continue batch and the single-deck buttons make exactly the same calls as before (`compare-runs.js`, `test-build-all.js`).
- One deck that stops never stops the others.
- A finished package is never lost silently.
- Texts people see: short, plain words, with the deck's name.
- Slow checks run side by side; `run-all.sh` once, in the last task.

## Decisions to confirm

1. **A session that already has a package in the Session tool, and no IDs kept in this browser:** the batch uses that package's IDs by itself and says so in the OK line. If the browser's IDs and the package's IDs differ, that deck stops and says to build it in the single-deck panel, where you choose.
2. **Files are saved with a button, not by themselves:** each deck has *Save MT package* and *Save tutors' PDF*, and there is one **Save all** at the end. You can look through each PDF first.

## Review Focus

1. Two decks reach the ID prompt at different times, or one stops before it: the OK lists only the decks that wait, with the right numbers, and covers nothing asked for later.
2. The deck was changed to name another session after Check all: it stops before any ID is taken.
3. The tutors' PDF fails, or Stop is pressed after the package is ready: the package can still be saved, and the row says the PDF is missing.
4. The helper stops in the middle, or was never running: every deck says so in plain words, and nothing waits forever.
5. **Build all**, **Read decks again** or leaving the page while files are not saved: asked first.

---

### Task 1: The local build works inside a deck frame

**Files:** Modify `extension/engine.js` (`localIds`, `buildHere`, `run`); Test `extension-tests/test-local-run.js` (new part `batch frame`).

**Interfaces — Produces:** in the frame, `window.__d2mLocal = { sid, need, from, clash, zip, tutors, checked }`, set to `null` when a run starts:
- `sid` the session read from the deck; `need` the number of new IDs asked for now; `from` = `'browser' | 'tool' | 'new'`; `clash` = true when the two sets of IDs differ. All set before the ID prompt is shown.
- `zip`, `tutors` = `{ name, bytes }` or null; `checked` = `'VALID'` or `'VALID, API checks not run'`. `zip` is set as soon as the package can be saved.

- [x] **Step 1: Look once, live, reading only:** in Mohamed's tab, that a deck frame has `D2MLocal` and `D2MPackage`, and that `D2MLocal.status()` answers there. If not, the loader is fixed first, with a test in `test-userscript.js`.
- [x] **Step 2: Failing tests:** `the ID prompt tells how many IDs and for which session`; `kept IDs → no prompt, need 0`; `the package is handed over before the PDF is made`; `the PDF fails → zip there, tutors null`; `a new run forgets the last run's files`; `not fully checked → checked says so`.
- [x] **Step 3: Implement**, no change in what the single-deck panel shows. In a batch frame, a session with a package in the Session tool and no kept IDs uses that package's IDs without asking (decision 1); what is still missing is then asked for.
- [x] **Step 4:** the same tests pass; all parts of `test-local-run.js` pass.

### Task 2: Build all on this PC

**Files:** Modify `extension/engine.js` (`PROMPTS`, `OK_TYPES`, `buildAll`, `startRows`, `driveDeck`, `onPrompt`, `okLine`, `buildGate`, `openBatch`); Test: Create `extension-tests/test-build-local.js`, using the simulated Session tool of `test-build-all.js` and the simulated helper of `test-local-run.js` (moved to a shared `sim-local.js` if both need it).

**Interfaces — Produces:** `buildAll(continuing, local)`; `BATCH.build.local`; OK type `ids` (`OK_NAME.ids = 'New slide IDs'`, `OK_BTN.ids = 'Take the IDs'`), placed between `publish` and `graphic`; label `Continue: make the package` → `['ok', 'ids']`.

- [x] **Step 1: Failing tests:**
  - `the button is there only with the helper's part of the script` and `it opens after Check all, as Build all does`
  - `the helper isn't running → said once, no deck starts`
  - `two decks: both build at once, one OK names each deck and its number, no ID asked for before it`
  - `the OK covers only the decks that waited`: a third deck that gets there later waits for its own OK
  - `a deck with kept IDs needs no OK`
  - `the deck names another session now → stopped before IDs`
  - `different IDs in the browser and the package → stopped, with what to do`
  - `a deck that can't be built here → its reason with slide numbers, the others go on`
  - `new questions: Send to QMS and Publish wait for their OKs as today`
  - `no draft is cleared, opened, written or exported`: no POST to the Session tool in the whole run, also with “Clear and rebuild” chosen
- [x] **Step 2: Implement.** With `local`, `startRows` skips the draft comparison, the “open in this tab” guard and the clears, since no draft is touched. On the Batch page the choice about drafts is ignored except **Skip**; the button's tip says so. `Continue: build anyway` follows the row's tick, as today.
- [x] **Step 3:** the tests pass; `test-build-all.js` passes unchanged except for its list of labels.

### Task 3: How a deck ends, its files and the report

**Files:** Modify `extension/engine.js` (`finishDeck`, `buildCell`, `onPrompt` for Retry, `closeBatch`, `readLinks`, `reportRow`, `REPORT_STATES`); Test `extension-tests/test-build-local.js`.

**Interfaces — Consumes:** `__d2mLocal`. **Produces:** `r.b.files = { zip, tutors, saved }`, copied to the batch page when the deck ends; report status `Built on this PC`.

- [x] **Step 1: Failing tests:**
  - `done → “Built on this PC – package VALID”, with Save MT package, Preview and Save tutors' PDF`; the names are `{sid}_mt.zip` and `{sid}_slides_and_questions.pdf`, the bytes the frame's own
  - `the PDF failed → “Package ready, tutors' PDF missing”, why, and the package can be saved`
  - `Stop after the package is ready → the package can be saved`
  - `not fully checked → “Save anyway”`
  - `Save all saves every file once, and only what isn't saved yet`
  - `a step failed → its reason, and “build it again in the single-deck panel; the IDs stay the same”`, never “Finish it with Continue…”
  - `files not saved: Build all, Read decks again and leaving the page ask first`
  - `the report has a row per deck; an older report is still read`
- [x] **Step 2: Implement.** No Retry in a batch, as today; while the package is there, a failed PDF step ends the deck with the package.
- [x] **Step 3:** the tests pass.

### Task 4: Review, release number, live check, documents

- [x] **Step 1:** version 1.44.0; rebuild the script; one independent review of the whole change; findings fixed test-first in one pass.
- [x] **Step 2:** `run-all.sh` with `test-build-local.js` added; the 7 comparison runs and a comparison of the usual Build all.
- [x] **Step 3: Live in Mohamed's Chrome**, with their OK: 257102105405, 584173650143 and 156170329539 in one batch. Their IDs are already kept, so no new IDs and nothing written. Expected: the same zips and PDFs as the single-deck builds of 24 December (XML identical, same pages). Note the time against one after another (107 + 68 + 58 s).
- [x] **Step 4:** PROCESS-LOG, CASE-CHECKLIST 93, both READMEs, the spec's status and its line about batch, memory. Then ask for the OK to commit.
