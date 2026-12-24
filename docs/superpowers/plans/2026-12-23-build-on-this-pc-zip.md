# Build on this PC, part 2: the zip — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A **Build on this PC** button that turns a deck into `{sid}_mt.zip` on the person's own computer: the same package as the Session tool's Export, without a session draft and without its server compiling anything.

**Architecture:** The panel reads and checks the deck and sends new questions, updates and moves exactly as today. Then, instead of building a session draft, it writes each slide's LaTeX with its present writer, gets PDFs from the helper (part 1), the XML from the quality team's builder, and puts the zip together in the page. New slide IDs come from the 12-digit service through Tampermonkey and are kept in the browser.

**Tech Stack:** the panel's plain JavaScript, `JSZip` and `pdf-lib` (already bundled in `mmt-validate.js`), the MMT tool's `runXmlBuilder`, `window.D2MLocal` and the helper from part 1, jsdom tests.

**Spec:** `docs/superpowers/specs/2026-12-23-build-on-this-pc-design.md`

**This plan covers** step 3 of the spec's order of work. Not in it: the tutors' PDF (step 4), Windows, installers, batch.

## Already proven, so not in the tasks

- The helper through Tampermonkey: slides identical to the server's, 12 slides in 15.6 s, library photos in 0.2 s, clear messages when it stops.
- The quality team's XML builder already runs in the panel: **Check deck** builds the XML to check it, then throws it away.
- An uploaded package made on this Mac was accepted by the Session tool unchanged (156170329539).
- The fixed slides follow one rule in all 14 Session tool exports since 2026-11-25 (Task 4 has it).
- Those 14 have no `{slideId}.txt`. Thirteen other packages have one per slide, from older exports or the quality team's own tool. Ours has none, like the present Export.

## Global Constraints

- Commit and push only when Mohamed says so. Commit steps stage the named files and wait for his OK. Stage by exact path, never `git add -A`.
- Class files, fonts, decks and exported packages never enter git.
- **Build on this PC writes nothing to the Session tool**: no `/new-session/open`, `save`, `compile`, `add-*` or `export`. Reading is allowed.
- Send to QMS, Publish, moves and updates keep the same OKs and the same calls as today.
- The present Build and Check deck make exactly the same calls as before (`compare-runs.js`).
- The 12-digit service is asked only when everything before has passed, once per build, with the exact count. Tests never call it. A live call for more than 0 IDs needs Mohamed's OK.
- Fewer, repeated or badly formed IDs: stop, never build with them.
- No zip until every slide compiled and nothing runs off a slide.
- Do not merge to `main` before Mohamed has used it for real sessions (spec, step 5).
- Texts people see: short, plain words, with the deck's slide number.
- Targeted tests per task; `run-all.sh` once, in the last task.

## What this version refuses

It says why, with slide numbers, and offers **Build in the Session tool**. Checked before any question is sent:

| Case | Text |
|---|---|
| a picture for Graphic (link, or `graphics_team` note), on a slide or in a new question | "2 pictures are waiting for Graphic: slides 7, 12" |
| a picture without an ID | today's message |
| a slide copied from another session (`slide_id` + `source_session_id`) | "Slide 9 is copied from another session" |
| session language other than English | "This session is in Arabic; only English is covered so far" |
| the helper missing, not connected or too old | the helper's own message and what to do |

## Review Focus

1. A slide is moved in the deck and the package rebuilt: it keeps its ID; a new slide gets a new one. (Task 2)
2. The same picture twice on one slide, and two pictures whose order on the slide differs from the deck: each shows its own file. (Task 3)
3. The build is stopped or the tab reloaded after the IDs were given: the next build uses the same IDs and asks for none. (Task 2)
4. A new question has its real ID only in this run (the deck still says `new01`): the XML has the real ID. (Task 5)
5. A deck changed after the zip was made: the old zip can no longer be saved. (Task 6)

## Files

| File | Job |
|---|---|
| `tools/deck-to-mt/mmt/entry.js` | new `MMTValidate.buildXml`; rebuilt into `extension/mmt-validate.js` with `build.sh` |
| `tools/deck-to-mt/extension/package-build.js` (new) | `window.D2MPackage`: IDs, fixed slides, zip and session PDF. No page, no panel: easy to test |
| `tools/deck-to-mt/extension/engine.js` | the button, the refusals, local pictures, the compile loop, Save |
| `tools/deck-to-mt/userscript/loader.js`, `build.js` | bridge call `new-ids`, `@connect 12digit.nagwa.com`, the new file |
| `tools/deck-to-mt/extension-tests/test-package-build.js` (new) | Tasks 1, 2, 4, 5 |
| `tools/deck-to-mt/extension-tests/test-local-run.js` (new) | Tasks 3, 6: the whole button in the simulated Session tool |
| `tools/deck-to-mt/helper/accept/package.js` (new) | Task 7: our zip against an exported one |

---

### Task 1: The XML, with IDs we give it

**Files:** Modify `mmt/entry.js`; rebuild `extension/mmt-validate.js`. Test: `extension-tests/test-package-build.js`.

**Interfaces:**
- Consumes: `extract…`, `runXmlBuilder(ctx)`, `loadSessionRows`, `writeSessionRows` from `mmt/src` (not changed: `sync.sh` overwrites it).
- Produces: `MMTValidate.buildXml(pptxBytes, { name, fetchFn, permissionRows, ids: { slides: { [deckSlideNo]: id }, worksheets: { [sectionId]: id } } }) → { xml, errors: string[] }`.

- [ ] **Step 1: Failing tests**, with `fixtures/deck.pptx` and the answers `test-run.js` already simulates:
```js
ok('every presentation slide has the ID given for its deck slide', …)
ok('each worksheet has its section\'s ID', …)
ok('a slide with no ID given → an error naming the slide, no XML', !r.xml && /slide 5/i.test(r.errors[0]))
ok('the 12-digit service is never asked', !asked.some(u => /12digit/.test(u)))
ok('a question missing in QMS → the builder\'s error, no XML', …)
ok('starts with <?xml version="1.0" encoding="utf-8"?>', …)
```
- [ ] **Step 2:** `node tools/deck-to-mt/extension-tests/test-package-build.js tools/deck-to-mt/extension` → FAIL, `buildXml is not a function`.
- [ ] **Step 3: Implement.** Extract the CSV as `validateDeck` does. Write the given IDs over the rows whose `slide_id` is `new` before calling `runXmlBuilder`. Its `fetchFn` is wrapped: a 12-digit address with a count equal to the number of sections returns the worksheet IDs in section order; any other 12-digit address throws. The builder adds an empty `<worksheet>` to a regular section without worksheet questions; it is removed from the result, because no export has an empty one.
- [ ] **Step 4:** `bash tools/deck-to-mt/mmt/build.sh`, run the test → PASS. `node tools/deck-to-mt/mmt/test-bundle.mjs` → PASS (the present check is unchanged).
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 2: IDs: asked once, kept, never mixed

**Files:** Create `extension/package-build.js`; modify `userscript/loader.js`, `userscript/build.js`. Test: `test-package-build.js`, `test-userscript.js`.

**Interfaces:**
- Produces, bridge: `new-ids {count}` (1–80, Session tool pages only) → `{ ok, ids } | { ok: false, error }`.
- Produces, `window.D2MPackage`:
  - `wanted(pl, slides) → { slides: [{ key, n }], worksheets: [sectionId] }`. `key` is the Google slide's own ID (`slides[i].pageId`, from the comments service; today that is asked only when the deck has pictures, a local build always asks it).
  - `match(kept, wanted) → { ids, missing }`, where `missing` counts the IDs to ask for.
  - `fromZip(zipBytes, wanted) → { ids, unsure: [n] }`
  - `keep(sid, deckId, ids)`, `kept(sid, deckId)`: `localStorage` key `d2m-pkg:{sid}:{deckId}`.

Title, contents, teaching slides, Recap and Thank You need an ID. A worksheet ID is needed for each section with at least one practice or checkpoint question.

- [ ] **Step 1: Failing tests:**
```js
ok('first build: one ID for every slide and worksheet', m.missing === 11)
ok('second build of the same deck: none missing, same IDs', …)
ok('two slides swapped: each keeps its ID', …)
ok('a slide added: exactly one missing; a slide removed: its ID is not given to another', …)
ok('from an earlier zip with the same number of slides: the IDs in order', …)
ok('from a zip with one slide more: slides with the same LaTeX matched, the others in unsure', …)
ok('no pageId (comments service down) → an error, not a guess', …)
// test-userscript.js
ok('new-ids: the exact count asked, no sign-in sent', …)
ok('new-ids: 2 for 3, a repeated one, 11 digits, not JSON, HTTP 500 → error each time', …)
ok('new-ids: 0, 81, "3; x" → refused, nothing sent', …)
```
- [ ] **Step 2:** Run both → FAIL.
- [ ] **Step 3: Implement.** The IDs are kept before anything uses them. `new-ids` is never repeated by itself. Add `@connect 12digit.nagwa.com`.
- [ ] **Step 4:** Run both → PASS.
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 3: Pictures without the Session tool

**Files:** Modify `extension/engine.js` (next to `prepareImages`). Test: `test-local-run.js`.

**Interfaces:**
- Consumes: `slideOrder`, `cleanSvg`, `svgToPng`, `picShape`, `D2MLocal.photo(id) → { ok, bytes, ext }`, bridge `picture-fetch`.
- Produces: `localImages(item, slideId, build) → { imgs: Map, files: [{ name, bytes }] }`. `imgs` has the same shape as `prepareImages` gives, so the slide writers don't change.

Files are named `{slideId}_fig1.png`, `_fig2.jpg` … in `slideOrder`. A pictogram is its SVG drawn as PNG; `uploadPictogramPng` is split so that both ways use one function. The library lookup of the deck check (`b.resolved.kind`) says which kind an ID is; without it, pictogram first, then photo.

- [ ] **Step 1: Failing tests:** names in `slideOrder`; every `\includegraphics` name in the LaTeX is in `files` and the other way round; the same picture twice → two files; ID that is neither → an error with the slide number; no call to `upload-image` or `add-from-content`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; `test-change-picture.js` → PASS.
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 4: The fixed slides and the compile loop

**Files:** Modify `package-build.js`, `engine.js`. Test: `test-package-build.js`, `test-local-run.js`.

**Interfaces:**
- Produces: `D2MPackage.fixedTex(kind, meta, { number, title, sections: [title] }) → tex`, `kind` = `title` | `toc` | `thanks`; `engine: localSlides(jobs, onProgress) → { done: Map<slideId, { tex, files, pdf }>, failed: [{ n, slideId, error }] }`.

The rule, exact in all 14 exports. The head is `slideDoc`'s (up to and with `\sessiontitle{Session {number}: {title}}`), then an empty line, then:

| Slide | Body |
|---|---|
| title | `\SessionNumber{N}`, `%`, `\SessionTitle{title}`, `%`, `\SessionSubject{subject}`, each on its own line, 4 spaces in |
| contents | `\slidestandalone{Table of Contents}{`, `\begin{slideToC}`, per section `\item {\bullet}  {section_title}` after a tab, `\end{slideToC}`, `}` |
| thank you | `\ThankYou{Thank You!}` |

`number`, `title` and the section titles are those of the XML (`metasession_number`, `metasession_title`, `section_title`), so the two can't differ.

- [ ] **Step 1: Failing tests:** the three texts for session 257102105405's title, compared with a saved copy of the wording; `&`, `%`, `“ ”` in a title; a template slide that fails to compile falls back as in the present Build (template → tool's layouts → like the deck → one column), and the log says so; text off the slide → failed with the lost words (`D2MLocal.offPage`); one failed slide → the others are kept and Retry compiles only that one; an unchanged slide isn't compiled again; helper stopped → "The helper stopped answering", Retry goes on with the slides not done.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement: all jobs sent together (the helper queues them), results kept in memory by a fingerprint of LaTeX and files. **Step 4:** Run → PASS.
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 5: The package and its check

**Files:** Modify `package-build.js`, `engine.js`. Test: `test-package-build.js`.

**Interfaces:**
- Consumes: Task 1 `buildXml`, Task 4 `done`, `validatePackage(bytes, sid)`.
- Produces: `D2MPackage.assemble({ sid, xml, slides: Map }) → { zip: Uint8Array, problems: string[] }`; `engine: deckForMmt` also takes real IDs for `new01`-style questions (its present `deckStandIns` map, filled with this run's real IDs).

Layout: `{sid}.xml`, `{sid}.pdf`, `{slideId}/{slideId}.tex`, `.pdf` and pictures; no outer folder. The session PDF joins the slides' PDFs in XML order.

- [ ] **Step 1: Failing tests:** names exactly as above; pages of `{sid}.pdf` = slides with a PDF, in XML order; a slide in the XML without a folder, a folder not in the XML, a picture named but missing, a slide PDF of two pages → each one a problem and no zip; `new01` in the deck, real ID known → the XML has the real ID; the finished zip passes `MMTValidate.validateMtZip` offline.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Stage; commit when OK'd.

### Task 6: The button

**Files:** Modify `engine.js`. Test: `test-local-run.js`.

**Interfaces:** Consumes everything above. `run(dry, local)`: the same reading, checks, questions, updates and moves; with `local`, `/new-session/open` and the part-built check are skipped, and after the moves (and `updatesPublished`) comes `buildHere(…)` instead of the sections.

What the person sees, in the panel's present style:

```
 [Check deck]  [Build on this PC]  [Build in the Session tool]
 Helper: ready ✓  (class files 2026-12-13)

 Slides      12 of 12 compiled
 Package     29 slides, 38 worksheet questions
 Check       passed
 [Preview slides]  [Save MT package]
```

- [ ] **Step 1: Failing tests:** the whole build of `deck.pptx` with a simulated helper gives a zip, and no POST to `/new-session/`; each refusal of the table above stops before any question is sent; helper off → the button explains and nothing starts; the online check can't run → "not fully checked" and only **Save anyway**; check errors → listed with slide numbers, no Save; an exported package already in the Session tool → asked before new IDs; the browser has no IDs for a session that was already built elsewhere → offers **Use the IDs of an earlier zip…**, or warns that the IDs will be new; deck read again → the old zip can't be saved; Stop during compiling → stops, IDs kept.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS; `test-preview.js`, `test-batch.js` → PASS.
- [ ] **Step 5:** `compare-old.sh 9cd99fd` → identical on its 7 runs.
- [ ] **Step 6:** Stage; commit when OK'd.

### Task 7: Against real packages, live

**Files:** Create `helper/accept/package.js <ours.zip> <exported.zip>`: the XML attribute by attribute, each slide's LaTeX, each slide's picture pixel by pixel; prints what differs, exit 1 if anything does.

- [ ] **Step 1:** `accept/package.js` on an exported zip and itself → 0 differences; on two different ones → differences listed.
- [ ] **Step 2 (Mohamed installs the script, about 2 minutes):** three G3 Term 2 English decks that were exported on 21 December (176181076318, 257102105405, 584173650143). Their IDs are taken from the exported zips, so **no new IDs are used** and nothing is written.
- [ ] **Step 3:** Compare. Expected: XML the same; every slide whose deck wasn't changed after the export looks the same. Each difference is explained: the deck changed, someone edited the slide in the Session tool, or our mistake (fixed with a test first). Where the quality team's builder and the export differ, the export is right.
- [ ] **Step 4:** One Connect Plus deck with an export, the same way.
- [ ] **Step 5 (needs Mohamed's OK, uses real IDs):** one session he is about to build, with **Build on this PC**. He looks through the zip before it goes anywhere.
- [ ] **Step 6:** `run-all.sh` → all pass; one independent review of the whole change; its findings fixed; log, case list and spec updated.

## If something doesn't work

- The quality team's builder gives another XML than the export in a way we can't set right from outside: stop after Task 7 Step 3 and ask Mohamed before writing our own.
- The 12-digit service can't be reached through Tampermonkey: the page may be allowed to ask it directly (their own web tool does); try that before anything else.
