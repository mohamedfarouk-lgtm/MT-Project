# MT package cases — checklist

Every kind of content or situation met while creating MT packages, and whether the script handles it.
Goal: every case **Handled + Tested**, so the script can run on its own.

Status: **Handled** = the script does it · **Tested** = done by the script on a real package without help · **Manual** = done by hand so far · **Not seen** = known to exist, not met yet.

Two input modes are kept in the script: **Deck → MT** (Google Slides) and **Drive link → MT** (folder + Design review sheet). Columns show each.

| # | Case | Deck → MT | Drive → MT | First seen / tested on | Notes |
|---|---|---|---|---|---|
| 1 | Sections from QMS (regular) | Handled + Tested | Not built | S7 275149080632 | |
| 2 | Revision session: questions from other sections (Temp sections) | Handled + Tested | Not built | S7 | |
| 3 | Existing question from another subject | Handled (stops and names it) | Not built | S7 | Fix = re-create in this section |
| 4 | New questions (text only) → QMS → publish | Handled + Tested | Not built | S7 | Publish done by the person in QMS |
| 5 | Questions written LTR in the Questions tool | Handled | Not built | v1.3 | |
| 6 | Teaching slide: text, bold/italic, bullets, numbered list | Handled + Tested | Not built | S7 | |
| 7 | Teaching slide: table | Handled + Tested | Not built | S7 | |
| 8 | Subtitle line (bold, first line) | Handled + Tested | Not built | S7 | |
| 9 | Recap slide | Handled + Tested | Not built | S7 | |
| 10 | Teacher notes (without "Engagement:") | Handled + Tested | Not built | S7 | Drive: "Teacher notes" column |
| 11 | Exact item order (slides + questions) | Handled + Tested | Not built | S7 | |
| 12 | Slide image by Pictogram / Image ID (alt text or comment on the picture) | Handled (v1.6 reads comments by itself); dry run OK: 29 resolve in the library; live placement not tested | Not built | S21 dry run (v1.7) | 3 IDs not found in the library on S21 (slides 5, 6, 28): the script stops and names them |
| 13 | Slide image from a link (Shutterstock/Drive) → placeholder → Graphic | Handled, dry run OK (1 link on S21), not tested live | Not built | deck "1KOsSr…", S21 | Script stops before Export |
| 14 | New question with image by ID (`@GRAPHIC_NOTE`) | Handled, not tested live | Not built | deck "16aeA…" slide 19 | |
| 15 | New question with image link → pending graphics | Handled, not tested live | Not built | | |
| 16 | Image text-left / images-right (stacked) | Not built | Not built | G06 T2 S01 sheet rows 3, 7 | Plan: script writes LaTeX (manualTexOverride) to match storyboard |
| 17 | Three-column slide | Not built | Not built | — | Waiting for storyboard format |
| 18 | Grouped drawings on a slide | Warns only | — | | Add in tool by hand |
| 19 | Multi-part question (one slide per part) | **Handled (v1.8)**: parts merged into one question; new ones go to the Questions tool as one `@STATEMENT` + `@PART` question, existing ones are added once. Dry run OK (Preview 0 errors); not built live | Not built | EG G03 T1 S08 deck (`948121743541.1`–`.4`, …); **S21** (`715163687670.1`–`.4`, `969168274871.1`–`.4`) | New multi-part (Drive): `new1.1, new1.2…` |
| 20 | Audio (listening) question | Existing IDs only, not tested | Not built | G06 T2 S01 | |
| 21 | Update existing question (same ID) via update tool → publish in QMS Update tab | Not built | Not built | G06 T2 S01 row 12, 48, 52 | |
| 22 | Worksheet questions as practice | Handled (role practice) | Not built | EG G03 T1 S08 deck (~25 practice) | |
| 23 | Session not empty at start | Stops, **unless it was already built from this deck (v1.9.5): then it finishes it** (title, Export, validation) | Stops | session 708102731948 | Otherwise Clear Draft first |
| 24 | English–Arabic pair sessions | Not built | Not built | — | |
| 25 | Placeholder text like `[TRANSCRIPT NEEDED]` | — | Not built (refuse) | S01 row 52 | |
| 26 | Rows not Approved | — | Not built (refuse) | S01 | |
| 27 | **MT validation after Export — offline checks** (XML structure, slides, sections, worksheets, essay, exam, thank-you/well-done, question IDs, tex/pdf pairs, video mp4, PDF page count) | Ported (`mtvalidate.js`, rebuilt 2026-12-01), **identical to the official validator on 61 test packages**; **wired into the extension (v1.9)**: runs after Export + "Validate an MT zip…" button; not tried in Chrome yet | same | 3 real MTs (212124826357, 132175607851, 356173580860) + 58 mutated copies | Re-run: `tools/deck-to-mt/mtvalidate-tests/run-tests.ps1` |
| 28 | **MT validation — API checks** (season vs course type, section API 5b, MCQ 40/60 rule, question API step 12) | Ported behind a key-free `api` adapter; **identical to the official validator with mock API data** (61/61). Adapter to the signed-in tools **not written yet** | same | mock data from the 61 test packages | Next: map Session/Questions tool endpoints to the adapter; compare on real sessions |
| 29 | Skipping-validations permissions sheet | Ported (rules), reading the sheet via Apps Script page not built | same | — | Farouk's account can open the sheet |
| 30 | Validation failed → fix auto-fixable issues (season, titles, slide_id=question_id, type mismatch, section title) → re-export | Not built | Not built | — | Ask before re-export |
| 31 | **Teaching slide that is only a screenshot (no image ID/link, alt text = file name)** | Refuses ("images without a source"). Not built | — | EG G03 T1 S08 deck `1UyNZv5…` slides 4, 5, 6, 21, 25; S21 slides 4, 19, 27 (picture with no ID or link) | Decision 2026-12-01: reuse existing slides. See case 32. On S21 the writers must add a `Graphics:` comment on those pictures |
| 32 | **Teaching slide with a real 12-digit `slide_id`** (reuse an existing slide instead of rebuilding) | Not built | — | same deck: slide_ids 719152417849, 518103125085, 797178401315 | Session tool endpoint is `new-session/add-slide` with `sourceSlideId` + `sourceSessionId` (needs the session the slide lives in). These 3 IDs are **not in the tool's slide library** (`slide_manifest.json`, 1158 sessions) → need the source session from the writer, or treat as new. S21: reused slides ignored for now |
| 33 | **Existing-question slides carry only `question_id` + `question_role`** (no `type:` line; often a screenshot of the question) | **Handled + Tested (dry run, v1.7)**: 41 existing questions recognised on S21 (v1.6 skipped 26) | — | S21 (session 856158375305), EG G03 T1 S08 deck (~35 slides) | The screenshot is ignored. Only new questions need `@GRAPHIC_NOTE` |
| 34 | **`@GRAPHIC_NOTE` without the colon in matching pairs** (`GRAPHIC_NOTE: Pictogram ID: … \| Museum`, missing `@`) | Only matters for new questions | — | same deck, slides 11–12 | Writer typo: 4 pairs lack the `@`. Fix in the deck or the script normalises it |
| 35 | **Section in deck but session has 0 questions in the section's own list** (questions all exist, `question_ids` empty) | Handled (falls back to `fetch-parent-question`) | — | section 418138362543 | Worked in checks: all 41 base IDs resolve to this section, English G3 |
| 36 | **Metasession `season` = 2 while term = 1** | Not checked by script; validator step 1–2 will test it | — | metasession 676175920402 | Watch when validation runs |
| 37 | **Deck shared only inside the Nagwa domain** (not "Anyone with the link") | **Handled (v1.9 extension)**: the deck is downloaded with the person's Google sign-in through the extension; not tested in Chrome yet. (Bookmark v1.8: fails with "Failed to fetch", CORS) | — | S21 deck `1reM697…` was first "domain", then shared as anyone with the link | Writer sets "Anyone with the link", or the script reads the deck through the Apps Script service |
| 38 | **Vocabulary "word card" slides**: several separate text boxes (word + part of speech, example sentence) with 4 pictures placed in a grid | Not built: blocks are sorted top to bottom, so all text then all pictures, losing the word–picture–sentence pairing | — | S21 slides 5–8, 11 (`slide_id: new`) | Same family as case 16/17; the storyboard layout for a 2×2 or 4-card grid is needed |
| 39 | **"Listen and repeat" slide**: 8 words, each with its own picture, letters split into separate text runs (silent-e letters coloured) | Not built | — | S21 slide 30 | Text runs must be merged (`C`,`u`,`b`,`e` → `Cube`); coloured letters are lost unless formatting is kept |
| 40 | **Slide images with no alt text, only comments** | **Handled (v1.6)**: IDs read from the comment on each picture; tested on S21 (31 pictures) | — | S21 | Alt text still wins over a comment |
| 41 | **Typos in tag names**: `Slide_title`, `Question_id` (capital first letter), `@GUILDELINES` (should be `@GUIDELINES`), `Audio:` line inside question | Capitals handled (keys lower-cased). `@GUILDELINES` / `Audio:` only matter for new questions | — | S21 deck | Script could warn about unknown `@TAGS` |
| 42 | **Multi-part question where part 1 slide also holds the reading text**, some slides also carry `slide_id: new` | Question id is read first, so `slide_id: new` is ignored. Existing IDs only | — | S21 deck | Handled by v1.8 (case 19) |
| 43 | **Image comments are a bare 12-digit ID** (no "Pictogram"/"Image" label), a Shutterstock / Drive link, or mixed with reviewer notes ("Assigned to …", "Done") | **Handled (v1.6)**: bare ID looked up as image then pictogram; only a comment that looks like a source (ID or link) counts | — | S21: 31 pictures got an ID, 1 link | |
| 44 | **Stale comments** (on pictures deleted/replaced, and on removed slides) | **Handled + Tested (v1.6)**: ignored and counted in the log | — | S21: 19 on deleted pictures, 72 on removed slides | |
| 45 | **Several different IDs on one picture**; "Graphics" comment on a slide but not on a picture | Handled (first ID used + warning; loose comments reported) | — | not met | |
| 47 | **"Term 0 is valid only for Grade 11, Grade 12, or Foundation Sessions"** at add sections | **v1.9.2–1.9.3**: session Term 0 → Foundation handling / stop; **each section's QMS term checked** (deck + Temp sections) and Term 0 sections in a Grade < 11 non-Foundation session stop the run before any change; failed add names the section. Not tested yet; cause not confirmed; `sectionType: 'foundation'`/`'revision'` on add-from-qms not yet proven | — | Grade 9, Term 1, Final Revision session (ID not recorded), 2026-12-01 | The session type field name in the tool's metadata is a guess (`course_type` / `metasession_type`); the header shows "session type not given by the tool" if it's missing |
| 49 | **Draft opened with empty metadata → tool's draft has no term/title** ("Term 0 is valid only…" at add sections; "Session title is required before Export" at export-readiness) | v1.9.4 retry (re-open with session details) got past add sections; title still missing. **v1.9.5**: draft opened with the session's details from the start; empty title/term/grade/type filled from the draft's own fields; missing title set automatically before Export (several methods, readiness re-checked); already-built sessions are finished. Not run yet | — | session 708102731948 (Grade 9 T1 Final Revision), 2026-12-01 | Unconfirmed cause; Session 7 didn't hit it (regular section, perhaps opened in the UI first) |
| 50 | **Server timeout (HTTP 504) while compiling a slide** (beta tool) | **Handled (v1.9.7)**: retried up to 4 times (10–60 s); save checked before re-sending; a part-built session continues from the next slide. Not run yet | — | session 708102731948 on beta, 2026-12-01 | If it keeps timing out on the same slide, that slide's content may be what's slow to compile |
| 52 | **Forgot to publish the new questions** → adding them to the session fails | **Handled (v1.10)**: Retry on the step; publish in QMS, press Retry; only missing questions are added. Not run yet | — | reported by Mohamed, 2026-12-01 | Before v1.10 the whole session had to be redone |
| 53 | **Write the real question IDs back into the deck** | **Built (v1.10)** via Deck writer (needs one-time deployment); matching tested on a mock deck; live call unproven | — | asked by Mohamed, 2026-12-01 | CSV still offered |
| 54 | **Re-run after IDs were sent/written** must not create questions twice | **Handled (v1.10)**: remembered IDs (localStorage, per deck+session) + multi-part 12-digit base looked up in QMS. Not run yet | — | | |
| 51 | **Beta Session tool warning "Could not read skipping_validations sheet: credentials are not configured."** (export-readiness `validationWarnings`) | Not ours: the beta server lacks the Google credentials for the permissions sheet. Warning only, Export allowed. Shown labelled as "Session tool (warning…)" since v1.9.7 | — | session 708102731948 on beta, 2026-12-01 | Tell the beta tool's maintainers. Approved skips are not applied by the tool's pre-export checks (nor by mtvalidate.js until case 29 is built) |
| 48 | **Final Revision session, section slides without `section_type`** | **Handled (v1.9.3)**: added as `revision`; explicit non-revision types warned. Not tested | — | same Grade 9 Final Revision session | |
| 46 | **Question IDs not found in QMS / not in the same subject** | Handled (stops, names them) | — | S21 dry run: none | |

## How to update
When a package meets a case not in the list, add a row. When the script gains or proves a case, change its status, write the session ID, and bump the script version (see `claude/PROCESS-LOG.md`).
