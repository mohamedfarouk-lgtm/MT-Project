# MT Packages Creation — Process log

Shared log for the work on building MT packages for English sessions automatically.
**Read this first. Update it when you finish a piece of work** (see "How to keep this log updated" at the end).

Last updated: 2026-12-03 · by Farouk (with Claude Code)

---

## 1. Goal

Go from the session content a writer prepares to a published, **validated** MT package, with as few manual steps as possible:

1. Create any **new questions** in QMS and publish them; send **updated questions** through the update tool and publish them.
2. Build the session in the **Session Authoring Tool**: sections, teaching slides (text, tables, images), questions in order, recap, teacher notes.
3. Send to **Graphic** when images come from links, then **Export** the MT package (+ PDF).
4. **Validate the exported MT package** with the quality team's rules; fix what can be fixed and re-export.

Two input formats:

| Input | Status |
|---|---|
| **Google Slides deck** (Term 1 style) | Working: bookmark **Deck → MT v1.8** |
| **Drive folder with a "Design review" Sheet + storyboard** (Term 2 style) | Designed, not built yet: planned as **v2.0** |

Both modes stay in the same script: **Deck → MT** and **Drive link → MT**. Deck → MT comes first.

### The tool: Deck → MT Chrome extension (decided 2026-12-01)
The bookmark becomes a **Chrome extension** (`tools/deck-to-mt/extension/`, install in its README). It keeps the bookmark's way of working (runs in the signed-in page, no keys, stops for OK before live steps) and covers the whole workflow, built in phases:
1. **v1.9 (built, not yet tried in Chrome):** extension shell around the v1.8 engine; decks shared inside Nagwa; validation after Export + "Validate an MT zip…".
2. **v1.10:** API adapter for the validator from the signed-in tools (season, sections, Rule 40/60, questions); auto-fix the fixable issues (season, titles, slide_id ≠ question_id, type mismatch, section title) and **ask before re-export**.
3. **v1.11–1.13 (built 2026-12-03, not yet run in Chrome):** v1.13 = also a Tampermonkey script for the team (install from a link, Update button; `tools/deck-to-mt/userscript/README.md`). v1.12 = new panel (Session Builder layout), Stop any time, before/after counts. v1.11: the **MMT tool's validations** in the extension (deck check before building + MT package check), API calls answered from the signed-in tools (section 3.6).
4. **v1.12:** missing Deck cases: reuse slides by `slide_id` (32), word-card grid (38), listen-and-repeat (39).
5. **v2.0:** Drive folder → MT (section 4).
6. **v2.1:** update existing questions through the update tool → QMS Update tab (case 21).
The bookmark (`deck2mt.js`, v1.8) is frozen; new work goes into `extension/engine.js`.

### Working method (agreed 2026-12-01)
- Claude creates each MT package in its browser pane **by running the script itself**, so every package also tests the script.
- When the script meets something new (e.g. a new kind of image or layout), Claude finishes that step by hand, then adds the case to the script.
- **One new version per fix** (1.6, 1.7, …): uploaded to `tools/deck-to-mt/`, listed in section 3.4, and recorded in the Activity log. Everyone re-drags the bookmark from the new install page.
- Every case is tracked in **`claude/CASE-CHECKLIST.md`** (Handled / Tested / Manual / Not seen, with the session where it was seen).
- The script is handed over for unaided use once the checklist cases are **Handled + Tested** and Farouk decides it's ready.

---

## 2. The tools (all need your own Nagwa sign-in)

| Tool | URL | What we use it for |
|---|---|---|
| Session Authoring Tool | https://content-tools.nagwa.com/session-authoring-tool/ | Build session, slides, questions, Graphic, Export |
| Questions Authoring Tool | https://content-tools.nagwa.com/questions-authoring-tool/ | Turn question text into QMS questions (Preview → Create JSON → Send to QMS). **Separate sign-in.** |
| Questions update tool | https://content-tools.nagwa.com/questions-update-clone-convert-tool/update | Update existing questions (same ID); its Send to QMS goes to QMS's *Update Published Questions* tab |
| QMS | https://qms.nagwa.com | Publish new questions (job page `qms.nagwa.com/questions/{jobId}`) and updates (`qms.nagwa.com/questions/update`) |
| MT validation (quality team, Python) | `tools/mt-validation/` in this project | Validates an exported `{id}_mt.zip` against the MT Session XML Validation Rules (steps 1–13) |

Full API notes: the doc **"Nagwa Content Tools — API Reference"** (Claude Docs artifact, link: https://claude.ai/artifact/Trt7ig3B7z4Tft8Ka74k4R).

Key facts learned (details in the API reference):
- Session tool API base `/session-authoring-tool/api`. Slides are "widget" slides: a `widgetCanvas` (blocks) **plus** the slide's LaTeX. Images must be copied into the slide with `new-session/slides/assets/add-from-content` before they can be used.
- Questions from another section can be used via a **Temp section** (`sections/add-from-qms` with `sectionType: 'temp'`).
- The Questions tool editor starts **RTL**; English questions must be switched to **LTR** before pasting.
- Questions tool "Existing assets (ID)" checkbox fetches images from a Pictogram/Image ID in `@GRAPHIC_NOTE` (skips Graphic). A link in `@GRAPHIC_NOTE` sends the question to Graphic → it lands in QMS as `pending_graphics`.
- Update tool API: `GET …/api/questions/package/{id}` (current question package) and `POST …/api/qms/jobs/update` (multipart: `zipFile`, `jobType`, `tool`, `questionIds`).
- QMS front end embeds a static API key. **Do not copy or use it.** Publishing is always done by a person in the QMS UI.
- Teacher notes are stored per slide/question (`slideRefs[id].teacherNote`) and are passed to Export. We remove the "Engagement:" tag from them.
- The heading bar of a slide always shows the section title (or "Recap").
- **Google comments (learned 2026-12-01):** the deck's PowerPoint export contains **no comments**, and the Slides API has **no comment fields**. Comments come only from the **Drive API** `comments.list`; each comment's `anchor` is JSON: `{"type":"shape","page":"<slideId>","targets":["<objectId>"]}` for a comment on a picture/shape, `{"type":"page","pages":["<slideId>"]}` for a slide comment. Comments stay in the file after their slide or picture is deleted (stale), so the script must ignore ones whose slide/picture no longer exists.
- A picture in the PowerPoint export pairs with the same picture in the Slides API by position and size (x, y, width, height in EMU; slide size 9144000 × 5143500 in both). Tested: 59 of 59 pictures pair uniquely.
- **Existing-question slides (learned 2026-12-01):** a slide for a question already in QMS has **no slide type**, only `question_id` (12 digits) and `question_role`. A new question has a temporary ID and the full text starting with `type:`.

---

## 3. What's done

### 3.1 Session 7 (pilot, done by hand through the API)
- Session **275149080632** "Session 7: The Old Man And The Sea" (English, Grade 10, Term 1) built from its Google Slides deck, new questions created and published, exported with teacher notes (Engagement tag removed). MT package + PDF downloaded by Farouk.
- One question (160171647929) was from another subject; it was re-created as **727126219503** and published (approved by Farouk).

### 3.2 Deck → MT bookmark (v1.8, 2026-12-01)
A one-click Chrome bookmark that runs in your signed-in browser. Files in this project: `tools/deck-to-mt/`.
- **Install:** open `tools/deck-to-mt/Deck-to-MT-install-v1.8.html` in Chrome, drag the button to the bookmarks bar. (`deck2mt.js` is the readable source; the install page holds the minified build.)
- **What it does:** reads the deck (must be shared "Anyone with the link"), plans sections / slides / questions, creates new questions (Questions tool in a hidden frame), builds slides (text, bullets, tables, images), adds questions in order, saves teacher notes, sends to Graphic if needed, exports.
- **Stops for your OK before every live step:** Send to QMS, Publish (you press Publish in QMS; clicking the bookmark on the QMS job page ticks all questions), Send to Graphic, Export.
- **Dry run** option: checks everything without changing anything.
- **Question slides (v1.7):** a slide with a 12-digit `question_id` and no `type:` line is an **existing question** (only `question_id` + `question_role` needed). A temporary ID with no `type:` line is reported as a new question missing its text and skipped.
- **Multi-part questions (v1.8):** one slide per part, ids `BASE.1` … `BASE.n`. The parts become **one** question: part 1 holds `@STATEMENT` (the passage) and `@PART` + `type:`; each later part's text is added after an `@PART` line. Existing multi-part IDs (no text) are added once. Line breaks inside a paragraph are now kept (they were dropped before).
- **Images (v1.6):** a slide image needs a source, written as a comment **on the picture** like `Graphics: 563108023125` (Pictogram or Image ID) or a Shutterstock/Drive link, or typed in its alt text (alt text wins). The script reads the comments **by itself** from a small read-only Google service, the **comments API** (`tools/deck-to-mt/comments-api/`, deployed by Farouk, runs as him, open to anyone with the link, never writes) and pairs each comment with its picture by position. Comments on deleted/replaced pictures and on removed slides are ignored and counted in the log; a "Graphics" comment on the slide but not on a picture is reported. IDs are placed directly; links become Image Placeholders and the session is sent to Graphic, then the script stops before Export.
- The old **comments page** (v1.5: copied comments into alt text, `tools/deck-to-mt/comments-page/`) is no longer needed. It is deployed in Farouk's account but unused; it writes to decks, so it is not made public.
- Question images: `@GRAPHIC_NOTE: Pictogram ID: … @ALTTEXT: …` in the question text.
- Limits: English single sessions; builds only into an **empty** session; grouped drawings not rebuilt; decks must be readable by Farouk's account for the comments API (shared "Anyone with the link" is enough).

### 3.3 Tested
- v1.5 on deck "1KOsSr…": deck read, image sources found, pictogram 563108023125 resolves, question images (slides 21, 49) detected.
- v1.6 on deck S21 "1reM69…" (EG_G04_T1_English_S21_Regular, 65 slides, 59 pictures): comments API returns 127 comments; **31 pictures got their ID** from comments, 0 pictures failed to pair, 19 "Graphics" comments on deleted pictures and 72 comments on removed slides ignored.
- **v1.7 full dry run on S21 (session 856158375305), 2026-12-01:** 65 slides → 12 explanation slides, 48 questions (**7 new, 41 existing**), teacher notes on 12 items, Preview found 7 of 7 new questions with 0 errors. Images: 29 from the library, 1 link for Graphic, 3 with no source, 3 IDs missing from the library. Nothing was sent or changed.
- **v1.8 dry run on S21:** 43 questions (**2 new multi-part** with 4 parts each, **41 existing**); Preview found 2 of 2 with 0 errors.
- **Not tested yet:** full live run with images; slide compile and layout preview (the dry run can't preview because the session has no sections yet).

#### S21 findings to give the writers
- Image IDs not found in Nagwa's library: slide 5 (564172629084), slide 6 (797104971072), slide 28 (494143231650).
- Pictures with no ID or link (no alt text, no comment): slides 4, 19, 27.
- Slide 20 holds part 1 of a multi-part question (`715163687670.1`, then `.2`–`.4` on slides 21–23; also `969168274871.1`–`.4` on slides 44–47). v1.7 skipped it; **v1.8 merges the parts** into one new question each.

### 3.4 Version history
| Version | Date | Change |
|---|---|---|
| 1.0–1.1 | 2026-11-30 | Deck → session, new questions, publish checkpoint, export |
| 1.2 | 2026-11-30 | Checks sign-in to both tools (was a vague "section could not be read" error) |
| 1.3 | 2026-11-30 | Questions pasted LTR |
| 1.4 | 2026-11-30 | Dry run skips slide preview when the session has no sections yet |
| 1.5 | 2026-12-01 | Slide & question images (IDs placed, links → Graphic); comments page |
| 1.6 | 2026-12-01 | Picture IDs read from the deck's comments by the script itself (comments API); no comments page step; reports stale/loose comments |
| 1.7 | 2026-12-01 | A slide with only `question_id` (12 digits) + `question_role` is an existing question (v1.6 skipped 26 of them) |
| 1.8 | 2026-12-01 | Multi-part questions (`ID.1`…`ID.n`, one slide per part) become one question; line breaks inside a paragraph are kept |
| 1.9 | 2026-12-01 | **Chrome extension** (`tools/deck-to-mt/extension/`) replaces the bookmark: decks shared only inside Nagwa are read with the person's Google sign-in (case 37); MT package validated automatically after Export; "Validate an MT zip…" button. Engine otherwise identical to v1.8. **Not yet tested in Chrome** |
| 1.10.2 | 2026-12-01 | Mohamed: questions still didn't show in the preview. Likely causes (not confirmed, can't see the tool): the Questions update tool request hung/was slow (text waited for it), or the session list names the question ID field differently. Now: deck text shown at once; rendered version only replaces it (8 s timeout per question); ID read from `questionId`/`question_id`/`qid`/…; if the session list yields no questions, pages follow the deck order. The console logs the first session item when nothing is rendered. Tested with a simulated window/session (`tools/deck-to-mt/extension-tests/test-preview.js`, 6/6) |
| 1.10.1 | 2026-12-01 | Asked by Mohamed: the slides preview should **look like a PDF** and **show the questions**, not just role + ID. "Preview all slides" is now a PDF-viewer-style page (grey background, white 16:9 pages, page counter, zoom −/+/Fit). Questions: tries the question's package from the **Questions update tool** (`/questions-update-clone-convert-tool/api/questions/package/{id}`; accepts a PDF, a zip with `{id}.pdf`, or base64 PDF/zip in JSON — the response format is **unconfirmed**) and shows the rendered question; otherwise renders the deck's question text (stem, lettered choices with the correct `*` one marked, answer, image notes). Formatter tested on the G9 deck's real text (6/6). Viewer not run in Chrome |
| 1.10 | 2026-12-01 | Asked by Mohamed: (1) **real question IDs written back into the deck** after Send to QMS, through the new **Deck writer** Apps Script (`tools/deck-to-mt/deck-writer/`, runs as the person, only rewrites `question_id:` values that exactly match a temporary ID; dry check → checkpoint → write → re-read deck to confirm). **Needs a one-time deployment** (README there); until then the panel says so and offers "Set up the Deck writer…" + CSV. Matching tested on a mock deck (12/12, `test-writer.js`); the extension→Apps Script call (cookies, first-time Allow) is **unproven**. New IDs are also remembered per deck+session in localStorage, and a multi-part question whose 12-digit base exists in QMS is used as is, so a re-run never creates questions twice. (2) Per-slide preview links removed; **"Preview all slides"** page at the Export checkpoint (title → Thank You, in session order; tool-made slides as cards) and the **exported PDF** opens after Export. (3) **Retry** on every live step (state kept; each step checks first so nothing is done twice; Send to QMS only retried when no job was created; export uses one idempotency key). (4) **New interface**: scoped stylesheet, soft palette, dark mode, collapsible. Review fixes: a session already built (fully or part-way) from the deck now goes through every step (each does only what's missing) instead of jumping to Export (which skipped order & notes); the Deck writer "Allow" tab opens from a button (pop-up blockers); Send to QMS is retried only if the button sent nothing (a `posted` flag is set before the request). Only syntax-checked; not run in Chrome |
| 1.9.1 | 2026-12-01 | **Checkpoint after every live step** (asked by Mohamed): numbered box "Done / Next" with Continue / Stop before start, reserve IDs (Create JSON), Send to QMS, publish, add sections, build slides, add questions, save order & notes, Graphic, Export. Stop says what state the session is left in (and to Clear Draft before rebuilding). Dry run unchanged (it changes nothing) |
| 1.9.2 | 2026-12-01 | **Term 0 check** before anything changes. A Grade 9 session failed at "add sections": `sections/add-from-qms: Term 0 is valid only for Grade 11, Grade 12, or Foundation Sessions`. Now: Foundation session → sections with no `section_type` are added as foundation; otherwise the run stops (dry run shows it too) and says to add `section_type: foundation` or correct the session's term. Header shows the session type; term 0 no longer shows as blank (also in slide LaTeX `\term{}`) |
| 1.9.3 | 2026-12-01 | The failing session was **Grade 9, Term 1, Final Revision** (so the session itself is not Term 0; 1.9.2's check doesn't catch it). Likely cause: a **section** in the build (deck section or a Temp question-source section) is Term 0 in QMS. Now: every section's QMS term is checked before anything changes (stops and names the section and the questions that need it); Final Revision → untyped sections added as `revision`; a failed add names the section and shows its QMS term/grade. Cause **not yet confirmed** |
| 1.9.4 | 2026-12-01 | Ran on deck `1u90fMq…` (session **708102731948**, one section **293107849045** `section_type: revision`, 52 existing questions): `Adding section 293107849045 as revision failed: … Term 0 is valid only for Grade 11, Grade 12, or Foundation Sessions (QMS says: term 1 …; session: Grade 9, Term 1, Final Revision)`. So **neither the section nor the session is Term 0**. Suspect: the draft is opened with `metadata: {}`, so the tool's draft term defaults to 0 (Session 7 never hit it: its section was regular, added without sectionType). v1.9.4: on this error the panel shows the draft's settings, then at a checkpoint re-opens the draft with the session's `adminMetadata` and retries once; if that fails it produces a report for the Session tool's maintainers. Cause still **not confirmed** (the tool's pages need the person's sign-in; Claude Code can't reach them) |
| — | 2026-12-01 | v1.9.4 on session 708102731948 got **past add sections** (build finished: slides, questions, order & notes), then stopped at `export-readiness: Session title is required before Export.` Consistent with the theory: the draft's own settings (title, term, …) are never filled because `open` is sent `metadata: {}` (and the retry passes raw `adminMetadata`, whose title key `metasession_title` is likely not the tool's key). **Next fix (needs the draft's real field names first, no more guessing):** fill the draft's title/grade/term/type on the first `open` with explicit mapping; read the draft before Export and fill an empty title at a checkpoint; log the error payload on export-readiness failures. Workaround now: set the title in the Session tool UI, export from the tool, run "Validate an MT zip…" |
| 1.9.5 | 2026-12-01 | Mohamed: the script must do everything, title included, no manual steps. Without the tool's field names, the extension now **discovers them from the draft**: opens the draft with the session's details (`adminMetadata` + title under likely keys; title = `metasession_title` or the deck's title-slide `slide_title`), fills the draft's title field if empty and its term field only if it reads 0 (grade/type deliberately not touched: they may be IDs or codes), and before Export, if export-readiness says the title is missing, sets it at a checkpoint, trying each way (fill the field, re-open with details, save under each likely key — undone if it doesn't help) and re-checking readiness after each. If all fail it writes a report for the tool's maintainers. (1.9.6, same day: the extension now runs on the **beta** tools, `https://beta-content-tools.nagwa.com/session-authoring-tool/`, as asked by Mohamed; Session/Questions tool calls are relative, so they go to beta; QMS stays `qms.nagwa.com`.) (1.9.7: on beta the build stopped at `/new-session/slide-widget/compile: HTTP 504` (server timeout). Now slide workspace/compile/save calls are retried on 502/503/504 with 10/20/40/60 s waits; after a timed-out save the session is checked first so a slide is never added twice; a session part-built from this deck (some slides, no questions) **continues from the next slide** instead of needing Clear Draft.) **Resume:** a session already built from this deck (all questions + slides present) is finished (title → Export → validation) instead of refused. Not run yet |
| 1.11 | 2026-12-03 | **MMT validations** (asked by Farouk: the script must run all the validations). The MMT tool (`farouknagwa/mmt`) is copied into `tools/deck-to-mt/mmt/src/` (pinned commit, keys removed) and bundled as `extension/mmt-validate.js`. The deck is checked with MMT's rules right after Read deck (checkpoint before building if issues); the exported MT package is checked with MMT's validate_mt.py clone, plus our `mtvalidate.js` offline (catches the empty-mp4 case MMT misses). MMT's API calls go through `mmtFetch` (session details, QMS section, QMS question from the signed-in tools); unmapped calls are listed as "not checked". Bundle tested in Node on 60 packages. **Not run in Chrome; API answer shapes unconfirmed** |
| 1.12 | 2026-12-03 | Asked by Farouk: the panel laid out like Moaz's Session Builder (science team): own shadow root, Data source / Run / Progress / Log, status pill, step tracker + progress bar, dark log, draggable; Dry run / Build / Validate / ■ Stop buttons. **Stop any time** (Send to QMS, Start Export, writing IDs into the deck finish first). "Still waiting" after 90 s. **Before/after counts** for sections, slides, questions, QMS job. Last deck link remembered. **Nagwa-only decks**: download tries each Google account signed in to Chrome; `*.googleusercontent.com` added (export redirect). Fixed two v1.11 display bugs: deck check said PASSED when the session details couldn't be used (now NOT CHECKED); an unopenable MT zip showed "0 issue(s)". **Proof the flow is unchanged:** new `extension-tests/test-run.js` runs the whole engine on a simulated Session tool; vs the pushed v1.10.2, the 17 calls that change the session/QMS and the 6 checkpoints are identical and in the same order (only extra reads: counts, MMT); same on a second test deck with a Pictogram-ID picture and an existing two-part question (23 calls identical). Stop tested during slides and at a checkpoint (nothing sent after). Nagwa-only download tested with `test-background.js` (2nd Google account, 9 MB in chunks, file name, 404 → "deck not found", no access, 500); `/presentation/u/1/d/…` links now accepted. With `MMT_SHAPES=1` (session details in MMT's shape) the deck check really runs: 9 issues on the test deck → **one new stop before building ("build anyway")**, every other stop and all 17 changes identical. Not run in Chrome |
| 1.13 | 2026-12-03 | Asked by Farouk: share the tool with the team **as a link, with an Update button**, no files to download again. A plain web page can't do it (the Session/Questions tools and Google only accept the requests from the Session tool page with the person's sign-in), so it is now also a **Tampermonkey script** (`tools/deck-to-mt/userscript/`, built from the extension's files by `build.js`): install once from a GitHub link; a **Deck → MT** button on the Session tool (and "tick all questions" on QMS job pages); deck download and Deck writer through Tampermonkey with the person's Google sign-in (each signed-in account tried); **⬆ Update to vX** button when `deck-to-mt.meta.js` on GitHub has a newer version (Tampermonkey also checks daily). Engine: Update button in the panel header, hints worded for both. Tests: `test-userscript.js` (18/18) and `test-run.js --userscript`: same 17 changes and 6 stops as v1.10.2 (also dry run, and the picture + two-part deck: 23/23). Not run in Chrome/Tampermonkey yet; the GitHub repo is public (the install link needs that) |
| 1.13.1 | 2026-12-03 | First Chrome run (Tampermonkey, installed from the link). "Copy API samples" showed the Session tool's session details are **flat** (`grade: "3"`, `term: "1"`, `language: "en"`, `subject: "English"`, `country: "eg"`, `season: "2"`), so the MMT deck check said NOT CHECKED. Now translated into MMT's layout (grade.title, term.id, language.iso_code, subject.name, country.iso_code); grade/subject IDs left out on purpose (Session-tool IDs may differ from QMS's; MMT skips a comparison with an empty side). Test with that exact layout: deck check runs, season check passes; changes to the session/QMS still identical to v1.10.2 (17/17, 23/23); one extra stop only when the deck has issues. Note: the API has no session duration, so MMT asks for `session_duration: <minutes>` on slide 1 (MMT's own rule). Section and question answers: not seen yet |
| 1.13.2 | 2026-12-03 | Second API sample: the Questions tool's question has the type of each part in `content.parts[].type` (no `type` list), and `language: "English"` + `language_code: "en"`, `country: "Egypt"` + `country_code: "eg"`. Translated for MMT (type list, language/country as codes, as in the package XML). Test with that exact layout: deck check and package check run (no "not checked"); changes to the session/QMS identical to v1.10.2 (17/17, 23/23, dry 0/0). Section answer: not seen yet (that run didn't reach it) |
| 1.13.3 | 2026-12-03 | All four API answers now seen in Chrome. Section (Questions tool `fetch-section`): same layout as QMS (`subject_id`, `subject_name`, `subject_language_iso_code`, `term_code: "t1"`, `grade_id`, `grade_url_text: "8"`, `country_iso_code`, `country_localization_key: "Egypt"`, `language_name`, `question_ids`). The Session tool's `subject_id` / `grade_id` are QMS's IDs (a Grade 3 session's IDs are on its QMS questions), so they and `grade.url_text` (the grade number) are now passed to MMT: sections are compared with the session on subject, grade and term. A real package validated in Chrome (723174832304) gave VALID, 14/14 PDF pages, no "not checked". To confirm after the update: the same zip must still be VALID |
| 1.13.4 | 2026-12-03 | Validating a Full Curriculum package in Chrome (726140967935) gave 2 false issues: every used question "NOT in section.question_ids" (16/16, 19/19). The Questions tool's `fetch-section` gives `question_ids: []` (QMS gives the full list). Now, for sections with an empty list, each listed question is checked against QMS on its own (the question's `section_id`): false ones removed, real ones kept ("NOT in this section in QMS"). The other direction (section questions the session doesn't use) is reported as not checked. Session 723174832304 (Final Revision) stayed VALID: revision sections skip this check. Test `test-sections.js` on a real English package (46 questions): v1.13.3 shows the false issues, v1.13.4 doesn't and still reports a question placed in the wrong section. API samples now reset each run |

### 3.5 MT validation after Export (in progress, 2026-12-01)
- The quality team's Python validator is in `tools/mt-validation/` (from Farouk's `MT_Validation 2` folder). **The QMS and metasession API keys were removed** from the project copy (`qms_api.py` reads them from environment variables); `credentials.json` / `token_sheet.json` and the MT zips were not uploaded. Never put keys in this project.
- Decision: the validator is **rewritten in JavaScript inside the script** (`tools/deck-to-mt/mtvalidate.js`), same rules and the same messages. API checks will use the person's own sign-in to the Session/Questions tools instead of keys; the skipping_validations sheet will be read through the Apps Script page (Farouk's account can open it).
- **Offline checks verified:** on 3 real MT zips plus 35 deliberately broken copies, the JS port gives exactly the same results as `validate_mt.py --no-api`, message for message (only the wording of an XML syntax error differs, because it comes from the parser).
- **Rebuilt 2026-12-01 (Claude Code, local copy):** `mtvalidate.js` was missing from the downloaded project, so it was rewritten from the Python files. It now holds **all** steps, including 5b / 5c Rule 40-60 / 12 / season, behind a pluggable `api` object (`fetchQuestion`, `fetchSection`, `fetchMetasession`) — no keys; the bookmark will fill it from the signed-in tools. Its own ZIP reader, XML parser and PDF page counter: no libraries, runs in the browser and in Node (`node mtvalidate.js <zip> [--json]`).
- **Verified against the Python validator, message for message:** 3 real MTs + **58 broken copies** (every rule, malformed XML incl. syntax-error position, ZIP/PDF/video problems) → **61/61 identical** offline; and **61/61 identical with the API steps**, both fed the same mock API data (404s, failures, language/grade/type/number_of_parts mismatches, section title/metadata/membership, season, MCQ share). Not exercised by the mock yet: the "0% non-MCQ" message and "part N requested but API has M parts". Re-run any time: `tools/deck-to-mt/mtvalidate-tests/run-tests.ps1` (needs Python with `pypdf` + `requests`; no network, no keys).
- Note: the Python CLI asks for the skipping_validations Google sign-in **even with `--no-api`** (`load_permissions_or_exit`); the test kit calls `run_validation` directly to avoid that.
- **Still to do (next session):** write the `api` adapter: map the signed-in Session/Questions tool endpoints to the shapes above (QMS question/section, admin metasession) and compare with the official validator on real sessions; wire validation into the bookmark after Export (download the MT zip → validate → show issues); for auto-fixable issues (season, slide titles, slide_id ≠ question_id, type mismatch, section title) offer to fix them in the session and **ask before re-exporting**.

### 3.6 MMT tool validations (v1.11, 2026-12-03)
- The **MMT tool** (https://farouknagwa.github.io/mmt/, source https://github.com/farouknagwa/mmt) is the team's full validation: **deck** ("Validate only": tags, slide rows, title/TOC slides, deck name vs session, metasession, sections vs QMS, missing QMS questions, the XML it would build) and **MT package** (clone of `validate_mt.py all`, added to MMT on 2026-12-02).
- Decision: **reuse MMT's code, don't re-port it.** `tools/deck-to-mt/mmt/sync.sh` copies the 25 files the validations need, pinned to a commit (`MMT_COMMIT`), and strips the API keys; `build.sh` bundles them into `extension/mmt-validate.js`. To take MMT's rule changes: `./sync.sh <commit>`, read `git diff src/`, `./build.sh`. Details: `tools/deck-to-mt/mmt/README.md`.
- **API access (decided by Farouk 2026-12-03): through the signed-in tools, no keys.** Mapped: metasession → Session tool `/session-metadata`; QMS section → Questions tool `/fetch-section/{id}`; QMS question → `/fetch-parent-question/{id}`. QMS question metadata (POST, used by the deck check) → `/fetch-parent-question` per ID. Not needed for English: `questions/translations` (Arabic subjects only). Never answered: `12digit.nagwa.com` (mints IDs). Not loaded yet: the skipping_validations sheet. Answers are shape-checked; one that doesn't fit makes that check "not checked" (never a false issue). **Real shapes unconfirmed** → first Chrome run: press "Copy API samples" and compare with what MMT reads (metasession: nested `grade.url_text`, `language`, `subject`, `metasession_type`, `season`…; question: `language`, `country`, `grade`, `subject`, `type`, `number_of_parts`).
- Comparison on 60 test packages, offline (Python = reference): our `mtvalidate.js` 60/60; MMT 55/60 (3 XML-parser wording, `null` vs `None`, and **MMT misses an empty .mp4** because its size check reads a JSZip internal that is empty for loaded zips → tell Farouk). The extension adds our offline findings MMT missed.
- ⚠️ **Security, for Farouk:** `farouknagwa/mmt` is a **public** repo with the QMS and metasession API keys in its source (`js/shared/constants.js`, `js/mtzip/mtZipApis.js`, `js/shared/metasessionApi.js`, `js/pipeline/videoSlide.js`), and its README suggests committing Google tokens. Make it private and rotate the keys. Our copy has none.
- Learned: by MMT's season rule (`expectedSeason`), Grade 1–10 Term 1 Full Curriculum = season **2** (Final Revision = 3; Term 2: 4/5; Foundation or Term 0 = 1), so case 36 is correct, not an error. MMT also requires `session_duration` (from the API, or `session_duration: <minutes>` on slide 1 as a workaround).
- Still to do: run in Chrome on a real deck (does MMT's deck check accept our decks? new questions with temporary IDs will likely show under "missing in QMS"); confirm/adjust the API mapping; map metadata/translations; load the skipping_validations sheet through Apps Script.

---

## 4. Next: v2.0 — build from a Drive folder (Term 2)

Example folder: https://drive.google.com/drive/folders/1Zs31GqAfb_sevaTG8_AjJtS5Mz5Evj9o (G06 T2 English S01)
- Sheet **"G06 T2 English S01 · Design review"**: tabs *Overview* (metadata, Section ID, Metasession ID), *Sequence* (one row per slide or question part), *QMS jobs*.
- **Storyboard** (linked from Overview) draws the slides from the Sheet. It is a view; **the Sheet is the source**.
- `images/` folder: image files named by their 12-digit Nagwa **Image ID** (all five S01 images resolve in the library).

### Decisions agreed (2026-12-01)
| Topic | Decision |
|---|---|
| Input | Paste the **folder link**; the script finds the one "Design review" sheet |
| Reading the private sheet | Through the user's own **Apps Script web page** (same one as the comments page), not by sharing the sheet |
| Approval | **Refuse to build** until every used row's Status is **Approved** |
| Worksheet rows | Added to the session as **practice** questions |
| Teacher notes | From a column named exactly **"Teacher notes"** in Sequence (empty/missing → no notes) |
| Metasession ID | Must be a real 12-digit ID in the Overview tab, else refuse |
| Placeholders like `[TRANSCRIPT NEEDED…]` | Refuse and name the rows |
| New multi-part questions | Rows numbered `new1.1`, `new1.2`, … (existing: `ID.01`, `ID.02`, … = one question, one slide per part) |
| Action **new** | Questions tool → QMS Jobs tab → you publish |
| Action **update** | Update tool (same ID) → QMS *Update Published Questions* tab (`https://qms.nagwa.com/questions/update`) → you publish. Update = make the question match the sheet: edit text; remove media only if the update removes it |
| Order | Updates first; build the session meanwhile; **wait for your OK that updates are published before Export** |
| Layout | **Match the storyboard exactly** |
| Validation | Runs after every Export, both modes (see 3.5) |

### Layout facts (learned 2026-12-01 by building a test slide in Session 7, then undoing it)
- Storyboard layouts today: `text_left_images_right` / `text_images_right` = text 62% left, **all images stacked** in the right 38%; anything else = text, then images centred below.
- Session tool two-column slides: `widgetCanvas.layoutKind = 'two-columns'`, each block has `layout: {column: 'left'|'right'}` (+ optional `columnWidthPct`). LaTeX = `\noindent\begin{minipage}[t]{0.4800\textwidth}…\end{minipage}\hfill\begin{minipage}…` (default 48% each).
- The tool pairs the two columns **row by row**: a 2nd image on the right starts a new row **below** the left text. So "images stacked beside text" can't be done with normal blocks → plan: the script writes the slide LaTeX itself (the canvas supports `manualTexOverride`). Trade-off: designers adjust those slides via TeX, not drag-and-drop.
- Three columns: tool has `layoutKind = 'multi-columns'` with `layoutColumns: [{id, widthPct}]` and blocks tagged `layout.columnId`. **The storyboard has no three-column layout yet**; when the team adds one, copy its proportions exactly.
- The storyboard code mentions `mtpkg/layouts.py` (line-fit estimate). Unknown owner — if it exists, reuse its rules.

### Open questions
1. **Anthropic API key** for the "Send error to Claude" step (proposed design: the bookmark sends the error + step + sheet row to Claude through the Apps Script page, which keeps the key; Claude replies with a fix in words and, where possible, a rule the user can **Accept** into a rules file in the session folder; real code fixes still go to a Claude session). Does Nagwa have a key that can be used?
2. Three-column format in the Sheet/storyboard (to be defined by the team that maintains them).
3. S01 sheet issues to tell writers: rows 17–20 say "New in QMS" but Action is keep with ID 525125402818 (check it exists); Overview mentions a "QMS to do" tab but the tab is "QMS jobs"; Metasession ID not assigned; row 52 transcript missing; all rows Draft.
4. The comments API runs as Farouk with access "Anyone with the link" (read-only, decks Farouk can open). Decided by Farouk 2026-12-01. If Nagwa wants it owned by a shared account, redeploy it from that account and change `COMMENTS_API` in `deck2mt.js`.
5. Clean-up done 2026-12-01: the temporary `?test=script` endpoint was removed from the comments API and the Drive test builds (`d2m-*-test-build.js`) were trashed.

---

## 5. Rules for anyone (person or Claude) working on this

- Never type passwords; each person signs in themselves.
- **Live steps need an explicit OK from the person:** Send to QMS, Publish, Send to Graphic, Export, re-export after validation fixes, creating/publishing extra questions, changing a real session. From v1.9.1 the tool asks at a checkpoint before **every** step that changes something; new steps must get a checkpoint too.
- Do not copy or use the QMS API key from the QMS front end. **Never store API keys, OAuth tokens or credentials files in this project.**
- When testing, use draft slides that are **not added** to a session, and undo test changes. Sessions 275149080632 (Session 7) and 152148437547 (Session 15, empty test workspace) were used for tests; don't build into them without asking.
- Known side effect: opening a session in the tool's UI bumps its revision and sets status "editing" (content unchanged).
- Do not write into a writer's deck (alt text, comments) without the person's OK.

---

## 6. Files in this project
- `claude/PROCESS-LOG.md` — this log
- `claude/CASE-CHECKLIST.md` — every package case and whether the script handles it
- `tools/deck-to-mt/Deck-to-MT-install-v1.8.html` — install page (drag the button to the bookmarks bar); `…-v1.7.html`, `…-v1.6.html`, `…-v1.5.html` are earlier versions
- `tools/deck-to-mt/deck2mt.js` — readable source of the bookmark (build: `npx terser deck2mt.js -c -m --comments false`, then paste into the install page's `<script type="text/plain" id="src">`)
- `tools/deck-to-mt/extension/` — **the Deck → MT Chrome extension** (v1.9): `manifest.json`, `background.js`, `bridge.js`, `engine.js` (the engine, continued from `deck2mt.js`), `mtvalidate.js` (JavaScript port of the MT validator), `README.md` (install + use)
- `tools/deck-to-mt/deck-writer/` — Apps Script that writes real question IDs back into a deck, run as the person (`Code.gs`, `appsscript.json`, `README.md` with the one-time deployment, `test-writer.js` = mock-deck test: `node test-writer.js Code.gs`)
- `tools/deck-to-mt/mmt/` — the MMT tool's validations: `src/` (copied by `sync.sh`, pinned in `MMT_COMMIT`, keys removed), `entry.js`, `build.sh` (→ `extension/mmt-validate.js`), `test-bundle.mjs`, `README.md`
- `tools/deck-to-mt/userscript/` — the Tampermonkey version for the team: `loader.js` (button, update check, deck download / Deck writer through Tampermonkey), `build.js` (→ `deck-to-mt.user.js` + `deck-to-mt.meta.js`), install and release steps in its README
- `tools/deck-to-mt/extension-tests/` — `test-preview.js`, `test-question-text.js`; `test-run.js` (whole run on a simulated Session tool, `--dry`, `--stop-when <regex>`; deck in `fixtures/deck.pptx`, or `DECK=deck-more.pptx` (adds a Pictogram-ID picture and a two-part question), made by `fixtures/make_deck.py`), `compare-runs.js` (old vs new: changes to the session/QMS and checkpoints must be identical) and `test-background.js` (deck download through background.js + bridge.js: tries each signed-in Google account, chunks, file name, errors)
- `tools/deck-to-mt/mtvalidate-tests/` — compares `extension/mtvalidate.js` with the Python validator (`run-tests.ps1`; makes broken copies + mock API data in a temp folder)
- `tools/deck-to-mt/comments-api/` — read-only Apps Script web app the bookmark calls (`Code.gs`, `appsscript.json`, `README.md`). `appsscript.json` was rebuilt from the README on 2026-12-01 (the live project's manifest is the reference if they differ)
- `tools/deck-to-mt/comments-page/` — v1.5 Apps Script page that wrote comments into alt text (no longer needed)
- `tools/mt-validation/` — the quality team's Python validator (reference; keys removed): `validate_mt.py`, `section_validation.py`, `session_content_rules.py`, `session_permissions.py`, `qms_api.py`, `process_mt_not_found_drop.py`, `README.md`, `requirements.txt`, `data/input/` (the 3 real test MTs). Keys come from env vars `QMS_API_KEY` / `METASESSION_API_KEY`; the Google OAuth files from `MT_SECRETS_DIR` (default `~/mt-secrets`), **never** from this project

---

## 7. How to keep this log updated
- After any work session, **add a dated line to the Activity log below** (who, what, result), and update the sections above if something changed (new version → section 3.4 and the files; a decision → section 4; a rule → section 5; a new or proven case → `claude/CASE-CHECKLIST.md`).
- Upload new versions of tool files under `tools/…` and bump the version in the file name.
- Claude sessions in this project: read this log before starting; when you finish, update it the same way.

## Activity log
| Date | Who | What |
|---|---|---|
| 2026-11-30 | Farouk + Claude | Learned the Session, Questions and QMS tools; built and exported Session 7 (275149080632); wrote the API Reference doc |
| 2026-11-30 | Farouk + Claude | Deck → MT bookmark v1.0–1.4 |
| 2026-12-01 | Farouk + Claude | v1.5 (images) + comments page; designed v2.0 (Drive/Sheet input); learned two-column/multi-column slide format; created this log |
| 2026-12-01 | Farouk + Claude | Agreed working method (script-first, one version per fix, both input modes kept); created the case checklist |
| 2026-12-01 | Farouk + Claude | Added the quality team's MT validator (keys removed); ported it to JavaScript; offline checks match the Python validator on 38 test packages; API checks to be connected on the next session |
| 2026-12-01 | Farouk + Claude | Test deck S21 (EG_G04_T1_English_S21_Regular): picture IDs are in comments. Found that the export has no comments and the Slides API has none either; built the read-only comments API (Drive comments + anchors, deployed as Farouk) and **v1.6**, which fetches picture IDs by itself (31 of 59 pictures matched on S21) |
| 2026-12-01 | Farouk + Claude | Full dry run of S21 on v1.6 found 26 existing-question slides skipped (slides carry only question_id + question_role). Built **v1.7**; dry run now gives 7 new + 41 existing questions, 0 Preview errors. Findings for writers in 3.3. Live build of S21 still to do (reused slides ignored for now) |
| 2026-12-01 | Farouk + Claude | Found multi-part questions (`ID.1`…`ID.4`) were not handled. Built **v1.8** (parts merged into one question; Questions tool Preview accepts them, 0 errors). Dry run on S21: 2 new + 41 existing questions. Cleaned up the temporary test endpoint and test files. Live build of S21 still to do |
| 2026-12-01 | Mohamed + Claude Code | Local copy set up from the downloaded project. The original `MT_Validation 2` had been unzipped into the project root with keys in `qms_api.py` and `credentials.json` / `token_sheet.json`: moved the validator to `tools/mt-validation/`, keys → env vars, OAuth files moved **out** of the project (`~/mt-secrets`), Mac/cache junk removed. Rebuilt the missing `mtvalidate.js` (all steps, API behind a key-free adapter) and `comments-api/appsscript.json`; added the test kit. JS = Python on 61/61 packages offline and 61/61 with mock API data |
| 2026-12-01 | Mohamed + Claude Code | Decided to turn the bookmark into a Chrome extension covering the whole workflow (phases in section 1). Built **v1.9**: extension shell (engine runs in the page like the bookmark; background downloads domain-shared decks with the person's Google sign-in), validation after Export, "Validate an MT zip…". `mtvalidate.js` moved into `extension/`; tests still 61/61. Next: install and try it in Chrome (dry run on S21, then a domain-only deck) |
| 2026-12-01 | Mohamed + Claude Code | First load in Chrome failed: "Could not load file 'mtvalidate.js'. It isn't UTF-8 encoded." Cause: two raw U+FFFF characters in the XML-name regex (Chrome rejects Unicode non-characters in extension files). Fixed by building those patterns from character codes; all extension files checked (0 non-characters); validator tests still 61/61 |
| 2026-12-03 | Farouk + Claude Code | Connected the local folder to GitHub (`mohamedfarouk-lgtm/MT-Project`). Examined the MMT tool; built **v1.11**: MMT's deck + MT package validations inside the extension (copied + bundled, keys removed, API through the signed-in tools). Found MMT's repo is public with live API keys (for Farouk). Next: run in Chrome, confirm the API answer shapes |
| 2026-12-03 | Farouk + Claude Code | Examined Moaz's Session Builder (science team) for ideas; built **v1.12** (its panel layout, Stop any time, still-waiting note, before/after counts, remembered link; Nagwa-only deck download hardened). Added `test-run.js`: the whole run on a simulated Session tool; v1.12 makes the same changes in the same order as v1.10.2. Ideas kept for later from Moaz's script: Insert old Session (case 32), Session Exam, section refresh that refuses to lower the question count |
| 2026-12-03 | Farouk + Claude Code | v1.12 checks finished (download test, picture + two-part deck, MMT deck check really run: one new "build anyway" stop only when the deck has issues, `/u/1/d/` links). Built **v1.13**: the Tampermonkey version so the team installs from a link and updates with a button. Nothing committed yet. Next: install in Chrome + Tampermonkey, one dry run on a Nagwa-only deck, "Copy API samples"; then push so the link works |
| 2026-12-03 | Farouk + Claude Code | Pushed v1.13 (commit 762a0b8); installed Tampermonkey + the script in Chrome from the link: the button shows (a tab loaded before "Allow User Scripts" needs a reload). First API sample → v1.13.1 (session details layout for MMT). Next: dry run again after Update, send the new API samples (sections, questions) |
| 2026-12-03 | Farouk + Claude Code | API samples from Chrome (session details, questions, section, question) → v1.13.1–1.13.3; every MMT API check now reads the real answers. Package 723174832304 validated VALID in Chrome. Still open: approved skips sheet, translations (Arabic only), a full build in Chrome |
| 2026-12-03 | Farouk + Claude Code | **Confirmed in Chrome with v1.13.4:** package 726140967935 (Full Curriculum, Grade 9) now VALID (was 2 false section-list issues); 723174832304 (Final Revision) VALID. Session / section / question IDs match across the three sessions seen (G3, G8, G9). All MMT API checks run on real answers except: section questions not used by the session (no list from the signed-in tools), approved skips sheet, translations (Arabic only). Next: one full Build in Chrome on a test session (with OK), then send the team message |
