# MT Packages Creation

Builds Nagwa MT packages from a writer's Google Slides deck in the live Session Authoring Tool (content-tools.nagwa.com), then validates the exported package with the quality team's rules.

**Start here:** [`claude/PROCESS-LOG.md`](claude/PROCESS-LOG.md) (history, decisions, rules, next steps) and [`claude/CASE-CHECKLIST.md`](claude/CASE-CHECKLIST.md) (every package case and its status). Claude sessions: read both first, update them when you finish.

## Layout
| Folder | What |
|---|---|
| `tools/deck-to-mt/userscript/` | **Deck → MT for the team** (Tampermonkey script: install from a link, Update button; see its `README.md`) |
| `tools/deck-to-mt/extension/` | **Deck → MT Chrome extension** (install: its `README.md`); also the source the team's script is built from |
| `tools/deck-to-mt/extension-tests/` | Node tests: preview / question formatting, `test-run.js`, the whole run on a simulated Session tool (`compare-runs.js` compares two versions), and `test-background.js`, the deck download |
| `tools/deck-to-mt/deck-writer/` | Apps Script that writes real question IDs back into a deck (one-time deployment) |
| `tools/deck-to-mt/edit-log/` | Apps Script that records the changes made in the Check & edit slides window in one shared Sheet (one-time deployment) |
| `tools/deck-to-mt/graphics-notify/` | Apps Script that posts in the team's Google Chat space when the Graphics team finishes a built session's items (one-time deployment, v1.34) |
| `tools/deck-to-mt/comments-api/` | Read-only Apps Script that returns a deck's picture comments |
| `tools/deck-to-mt/mmt/` | The MMT tool's validations (copied, keys removed) → `extension/mmt-validate.js` (see its README) |
| `tools/deck-to-mt/mtvalidate-tests/` | Compares the extension's validator with the Python one |
| `tools/mt-validation/` | Quality team's Python MT validator (reference). Its rules run in the tool as `extension/mtvalidate.js` (same messages; `mtvalidate-tests` compares them), with its approved skips sheet read with the person's Google sign-in |
| `tools/deck-to-mt/deck2mt.js`, `Deck-to-MT-install-v*.html` | Old bookmark (v1.8, frozen) |

## Set up on a new PC
1. Install Git, Node.js, Chrome (and Python + `pip install pypdf requests` for the validator tests).
2. `git clone <this repository>` and open Claude Code in the folder.
3. Chrome → `chrome://extensions` → Developer mode → **Load unpacked** → `tools/deck-to-mt/extension`.
4. Turn on the shared commit check: `git config core.hooksPath .githooks`, and install gitleaks (`winget install Gitleaks.Gitleaks`, or `brew install gitleaks`). Every commit then refuses credential files and runs gitleaks on what is staged; a known false positive goes in `.gitleaksignore` with a note.
5. Optional, for the validator comparison: copy `212124826357_mt.zip` from Drive into `tools/mt-validation/data/input/` (too big for Git).

## Daily use of Git
- Before you start: `git pull`
- After a change: `git add -A`, `git commit -m "what changed"`, `git push`
- Never commit keys, tokens or `credentials.json` (`.gitignore` blocks the usual names; keys go in environment variables, OAuth files in `~/mt-secrets`).

## Build several decks

1. Open **Batch** and paste two to five Google Slides links under **Start a new batch** for distinct sessions. Use **Check all** to dry-run the eligible decks. Review the session ID, findings and existing draft on each row.
2. Select the decks to build and choose what to do with each draft. **Clear and rebuild** deletes the existing draft after confirmation. Use **Build all** when the selected rows are ready. Review the deck names and counts at each approval. Complete manual publication in QMS when prompted.
3. Read the result for each deck and its validation details after Export. **Download report (CSV)** saves the results. The last completed report is available when you reopen Batch in the same browser profile.
4. When Graphic finishes, reopen **Batch** in that profile. Select the waiting decks and use **Continue batch**. Review the fresh status checks and approve Export when prompted. Choose **Read decks again** to start another build.

## Checks

Run the full suite from the project root with `bash tools/deck-to-mt/extension-tests/run-all.sh`.

All of them: `bash tools/deck-to-mt/extension-tests/run-all.sh` (prints failures and a total). Old vs new on every test deck: `bash tools/deck-to-mt/extension-tests/compare-old.sh <commit>`.
```
node tools/deck-to-mt/extension-tests/test-preview.js tools/deck-to-mt/extension/engine.js
node tools/deck-to-mt/extension-tests/test-question-text.js tools/deck-to-mt/extension/engine.js
node tools/deck-to-mt/extension-tests/test-alt-text.js tools/deck-to-mt/extension/engine.js   # picture IDs: alt text wins over comments; graphics_team notes; a question picture's alt-text ID becomes its @GRAPHIC_NOTE (v1.36.1)
node tools/deck-to-mt/extension-tests/test-notes.js tools/deck-to-mt/extension/engine.js   # teacher notes: Engagement tag removed, Blanks line second
node tools/deck-to-mt/extension-tests/test-session-tag.js tools/deck-to-mt/extension/engine.js   # session tag for questions that need the graphics team
node tools/deck-to-mt/extension-tests/test-oq-direction.js tools/deck-to-mt/extension/engine.js  # ordering of letters/words horizontal, statements vertical
node tools/deck-to-mt/extension-tests/test-readiness.js tools/deck-to-mt/extension/engine.js   # export-readiness: "not ready" shows the blockers, not "refused"
node tools/deck-to-mt/extension-tests/test-review.js tools/deck-to-mt/extension/engine.js   # Check & edit slides (v1.19): code after a move or edit, one-column slides, stored header kept
node tools/deck-to-mt/deck-writer/test-writer.js tools/deck-to-mt/deck-writer/Code.gs
node tools/deck-to-mt/edit-log/test-log.js tools/deck-to-mt/edit-log/Code.gs   # Edit log (v1.19): only appends rows to its one sheet
node tools/deck-to-mt/graphics-notify/test-notify.js tools/deck-to-mt/graphics-notify/Code.gs   # Graphics notify (v1.34): one Chat message per session when its Graphics items turn Done
node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension          # whole run on a simulated Session tool (needs: cd tools/deck-to-mt/mmt && npm ci)
node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry
DECK=deck-more.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # + picture by Pictogram ID, two-part question
DECK=deck-new.pptx MMT_SHAPES=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # new question with a temporary ID: not counted by the MMT deck check
DECK=deck-unknown.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # alt-text ID the library lookup doesn't know: placed directly
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # … refused by the Session tool: sent to Graphic
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 PNG_UPLOAD=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # … old Illustrator SVG: cleaned, made a PNG, uploaded (also with --userscript)
DECK=deck-cards.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # flash cards (v1.18): drawn like the deck in absolute mode, TeX override kept
DECK=deck-cards.pptx CARDS_FAIL=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # … the tool refuses the card layout: built as one column instead
node tools/deck-to-mt/extension-tests/test-background.js tools/deck-to-mt/extension   # deck download (Nagwa-only decks: each signed-in Google account)
node tools/deck-to-mt/userscript/build.js                                                   # rebuild the team's script after any extension change
node tools/deck-to-mt/extension-tests/test-userscript.js tools/deck-to-mt/userscript/deck-to-mt.user.js
node tools/deck-to-mt/extension-tests/test-run.js --userscript tools/deck-to-mt/userscript/deck-to-mt.user.js
SKIPS=none node tools/deck-to-mt/extension-tests/test-run.js --userscript tools/deck-to-mt/userscript/deck-to-mt.user.js   # approved skips sheet without a row for this session
CLEAR=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # Clear draft… (v1.25) after a build: look-up, 4 digits, delete, draft gone, remembered IDs kept (CLEAR_SID=999999999999: unknown session → nothing sent)
DECK=deck-grid.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension    # word cards without boxes drawn like the deck (v1.29)
DECK=deck-reuse.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # slide_id + source_session_id copied with add-slide (v1.29); add --dry for the writer warning
DECK=deck-listen.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension  # listen and repeat: 3+2 and 4+4 pictures, red silent e kept; since v1.33 in the Session tool's 3 columns (left pictures / words / right pictures), no TeX override
DECK=deck-cells.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension  # pictures over table cells: put inside the cells, one size per column width (v1.33)
node tools/deck-to-mt/extension-tests/test-free-move.js tools/deck-to-mt/extension   # editing window: a picture dragged and resized on a free slide is saved and compiled where it now is (v1.32.5)
node tools/deck-to-mt/extension-tests/test-arrange.js tools/deck-to-mt/extension     # editing window: Arrange tools (align, same size, spread, tidy, snap, pick several) and Edit freely (v1.33)
node tools/deck-to-mt/extension-tests/test-code-edit.js tools/deck-to-mt/extension   # Check & edit slides: a layout-template slide opens as its code; words saved, layout and pictures kept; Undo save (v1.37.2)
node tools/deck-to-mt/extension-tests/test-layout-parts.js tools/deck-to-mt/extension   # layout slides' code read into texts and pictures, and only the edited parts written back (v1.39.0)
node tools/deck-to-mt/extension-tests/test-question-parts.js tools/deck-to-mt/extension   # a question's texts and type read and written back, all seven types to each other (v1.41.0)
node tools/deck-to-mt/extension-tests/test-question-fix.js tools/deck-to-mt/extension   # a question fix saved, sent, published and brought into the session; what is refused or not finished (v1.41.0)
node tools/deck-to-mt/extension-tests/test-question-edit.js tools/deck-to-mt/extension   # the question form in Check & edit slides (v1.41.0)
DECK=deck-update.pptx UPD_TYPE=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # an update that changes only the type is not taken as already published (v1.41.0)
FIX_OPEN=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # Export waits for a question fixed in the preview (v1.41.0)
FIX_LATE=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # a fix comes into the session while Export is asked: readiness is checked again (v1.41.0)
TOOL_FILE=main TOOL_RELEASE=999.abcdef12 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # the Session tool runs a newer release than the editing window's copy: the panel says so (v1.41.1)
TOOL_CODE=same TOOL_FILE=main TOOL_RELEASE=999.abcdef12 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # … but not when the code we use is the same (v1.43.2; also =changed, =none: can't be checked)
node tools/deck-to-mt/extension-tests/test-local-build.js tools/deck-to-mt/extension   # the panel's side of the helper on this PC: what runs off a slide, a question's files
node tools/deck-to-mt/extension-tests/test-package-build.js tools/deck-to-mt/extension   # Build on this PC: the XML, the IDs, the fixed slides and the zip
node tools/deck-to-mt/extension-tests/test-tutors-pdf.js tools/deck-to-mt/extension   # Build on this PC: the tutors' PDF: its pages, notes, labels and its check
node tools/deck-to-mt/extension-tests/test-local-run.js tools/deck-to-mt/extension   # Build on this PC, from the button to the saved package and tutors' PDF
node tools/deck-to-mt/extension-tests/test-build-local.js tools/deck-to-mt/extension   # Build all on this PC (Batch): one OK for the IDs, no draft touched, the files and the report
node tools/deck-to-mt/extension-tests/test-edit-local.js tools/deck-to-mt/extension   # slides of a build on this PC edited, one deck and in a Batch; the files made again
node tools/deck-to-mt/extension-tests/test-question-local.js tools/deck-to-mt/extension   # questions of a build on this PC edited, sent, published, and the files made again; one deck and in a Batch
node --test tools/deck-to-mt/helper/test/   # the helper itself (needs: cd tools/deck-to-mt/helper && npm ci; TeX, Nagwa's class files and Chrome on this computer)
node tools/deck-to-mt/extension-tests/test-layout-edit.js tools/deck-to-mt/extension   # Check & edit slides: a layout slide's texts typed in place, its pictures resized together (v1.39.0)
node tools/deck-to-mt/extension-tests/test-change-picture.js tools/deck-to-mt/extension   # Change picture on layout, block and free slides, against a server that renames files as the real one does (v1.39.0)
DECK=deck-blank-lines.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # empty lines between paragraphs kept as space, dropped at the start and end of a box (v1.34.5)
DECK=deck-question-alt.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # question pictures' alt-text IDs written as @GRAPHIC_NOTE, a later part without one reported (v1.36.1)
DECK=deck-parts.pptx PART_TYPES=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # Export after the Session tool stored part 1's type on every part: each part's type corrected first (v1.36.2)
DECK=deck-numbers.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # typed “1.” and “2.” kept across a plain line, template and untagged slides (v1.36.2)
DECK=deck-bold.pptx GRADE=G2 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # grades 1–3: bold built as the Session tool's Blue; without GRADE (grade 4) bold is kept (v1.37.0)
COURSE_TYPE='Exam Models' node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension; DECK=deck-two.pptx COURSE_TYPE='Exam Models' node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # questions from other sections named with their slides (v1.37.3)
DECK=deck-long-text.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # text too long for one slide at the Session tool's size: reported, named at Export; a short slide not (v1.36.3)
DECK=deck-long-text.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # … the same in the check and the writer's report (v1.36.3)
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 GRAPHIC_FAIL=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # Send to Graphic answered ok:false: reported with the reason (v1.36.3)
DECK=deck-layouts.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension # layout tags: 16 slides from their templates, a misfit and an unknown name built the usual way (v1.32.4); add --dry for the dry-run list
DECK=deck-columns.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension  # pictures beside a table: one size, lined up, clear of the table (v1.32.2)
DECK=deck-layouts.pptx MMT_SHAPES=real node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry  # MMT's slide_id lines on slides with a layout: line not counted (v1.34.3)
DECK=deck-beside.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension  # text with pictures beside it, either side: one picture → two columns, 2–3 → free, under the text → one column (v1.34)
DECK=deck-parts.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension  # each part of a multi-part question added with its own role and notes; a picture under seven lines of text fits the slide (v1.33.2); add FIG_NAMES=1 to check pictures are added in slide order and kept beside a wide text box (v1.33.7)
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 GRAPHIC=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # Continue after Graphic (v1.28): sent once; Continue → still pending, stops; Continue → fetched, recompiled, exported
DECK=deck-graphic-layout.pptx ADD_NEEDS_HASH=1 GRAPHIC=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # a template slide whose picture goes to Graphic keeps its layout (framed placeholder); Continue puts the picture in, exports (v1.33.4)
SRC_STALE=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # “not part of the source QMS Section”: the section is refreshed from QMS and the questions go in (v1.33.5); SRC_STALE=missing: refused again, the question named with its slide
CONTINUE=1 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --stop-when '^Slide [0-9]+ \(2/' --out c.json   # Continue… (v1.25): stop mid-way, continue; compare its POSTs with a full run (nothing twice)
node tools/deck-to-mt/extension-tests/test-sections.js   # Validate a real package when the Questions tool gives empty section question lists
node tools/deck-to-mt/extension-tests/test-skips.js tools/deck-to-mt/extension   # approved skips (skipping_validations sheet, v1.20): used by both validators
node tools/deck-to-mt/extension-tests/test-graphics.js tools/deck-to-mt/extension/engine.js   # Graphics status (v1.34): a session's rows in the Graphics sheets
node tools/deck-to-mt/extension-tests/test-batch.js tools/deck-to-mt/extension   # batch page (Phase 2): rows, missing/duplicate session ID, draft choice, Clear confirm clears nothing
node tools/deck-to-mt/extension-tests/test-build-all.js tools/deck-to-mt/extension   # Build all (Phase 3): parallel decks, one OK per live step type, status column, label table; v1.37.0: Download MT package per exported deck
GFX=1 node tools/deck-to-mt/extension-tests/test-run.js --userscript tools/deck-to-mt/userscript/deck-to-mt.user.js   # Graphics status… button end to end (v1.34)
DECK=deck-update.pptx MMT_SHAPES=real node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # section rules on a deck with update tags (v1.37.4); also DECK=deck-new.pptx, deck-question-alt.pptx
CONTINUE=1 DECK_LATER=deck-new.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --stop-when '^Questions in the session'   # a question added after the build (v1.37.4)
DECK=deck-fit.pptx node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry   # text that fits from grade 4 (v1.38.0); GRADE=G2: too long. READ502=1 (no DECK, no --dry): a 502 on reading the session is asked again; EXPORT502=1 / restart: the same while the Export runs
DECK=deck-unknown.pptx DECK_SLIDES=11 ADD_NEEDS_HASH=1 GRAPHIC_FAIL=on node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension   # a failed Send to Graphic: the pictures are looked up on MT Sessions Figures (v1.38.2); GRAPHIC_FAIL=off: missing ones named
powershell -File tools/deck-to-mt/mtvalidate-tests/run-tests.ps1   # needs Python
```
