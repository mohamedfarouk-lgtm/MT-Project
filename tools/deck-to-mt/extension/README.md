# Deck → MT — Chrome extension (v1.36.2)

Replaces the Deck → MT bookmark (v1.8). **For the team, use the Tampermonkey version** (`../userscript/README.md`: install from a link, Update button); it is built from these files. Same engine, same stops for your OK before every live step, same rule: it only uses **your own sign-in** to the Nagwa tools and Google — no API keys, nothing stored.

## Install (each person, once)
1. Chrome → `chrome://extensions` → turn on **Developer mode** (top right).
2. **Load unpacked** → choose this `extension` folder.
3. Pin it: puzzle icon → pin **Deck → MT**.

**Update to a new version:** replace the folder's files, then press the ↻ (reload) button on the extension's card in `chrome://extensions`, and reload the Session tool tab.
(Automatic updates need the extension published privately to the Nagwa Google Workspace through the Chrome Web Store — a Workspace admin can do that later.)

## Use
Since v1.24 the extension works on the **live** tools only: https://content-tools.nagwa.com/session-authoring-tool/ and https://content-tools.nagwa.com/questions-authoring-tool/ (sign in to both). Sessions built on beta stay on beta (each site keeps its own drafts); build them again on live to have them there. After updating, reload the extension (↻) in `chrome://extensions`: it now asks for the live site instead of beta.
- **Session Authoring Tool** tab → click the extension icon → the panel opens. Paste the deck link (shared inside Nagwa or with you is enough) → **Check deck** to check without changing anything, or **Build** to make the package (it stops for your OK before every step that changes something). **■ Stop** stops at any time.
- **Continue…** (v1.25) → the sessions you built in this browser and didn't export, with where each stopped → pick one: it goes on with the same deck and does only what is missing (you still OK every step). A session that stopped waiting for Graphic (v1.28): when Graphic is done, Continue fetches the pictures, recompiles their slides and goes on to Export. A Build of the same deck does the same on any computer.
- **Text with one picture beside it** (v1.34), on either side: built beside it in the Session tool's columns layout (still editable there), the two columns as wide as in the deck; no `layout:` tag needed. With 2 or more pictures beside the text the slide is drawn as in the deck (free layout); a picture under the text stays under it.
- **Graphics status…** (v1.34) → the session tag (the deck's name, filled in from your last Build with this deck) → **Show** lists the session's rows in the Graphics team's sheets (slide pictures from Original and Edited, questions from the subject tabs of the questions sheet) with each one's status and “N of M done” (Done and Pictogram Done count as done). Read with your own Google sign-in; only that tag's rows are asked for. A run that stops waiting for Graphic shows the same. Once the team's **Graphics notify** script is set up (`../graphics-notify/README.md`), each Build also registers its session there, and the team's Chat space gets a message, naming who built it, when the Graphics team finishes its items.
- **Clear draft…** (v1.25) → type or keep the session ID → **Look up** shows the draft (items, state, who changed it last; warns if it was exported or someone else changed it) → type the last 4 digits → the draft is cleared, as the Session tool's Clear Draft does. It can't be undone. Questions in QMS, exported packages and the remembered question IDs are kept, so a rebuild creates nothing twice. **Reload the tab** before building again; Deck → MT then checks the draft stayed gone and fills in the deck link.
- **QMS job page** → click the extension icon → it ticks every question; you press **Publish**.
- **Validate an MT zip…** (in the panel) → choose any exported `{id}_mt.zip` → shows the issues with the quality team's rules, marks the auto-fixable ones, and offers a CSV.
- Clicking the icon anywhere else opens the Session Authoring Tool.
- **“This Question is not part of the source QMS Section”** (v1.33.5): the session keeps its own copy of each section's question list. The run refreshes that copy from QMS and tries again by itself; if the question is still refused, the log names it (QMS ID, slide, deck ID) and says why: not published yet, its move not published yet, or which section QMS has it in. After you publish new questions, the run also checks that QMS lists them in their section before building, and waits (**Check again**) if not.

## Build several decks

1. Open **Batch** and paste two to five Google Slides links under **Start a new batch** for distinct sessions. Use **Check all** to dry-run the eligible decks. Review the session ID, findings and existing draft on each row.
2. Select the decks to build and choose what to do with each draft. **Clear and rebuild** deletes the existing draft after confirmation. Use **Build all** when the selected rows are ready. Review the deck names and counts at each approval. Complete manual publication in QMS when prompted.
3. Read the result for each deck and its validation details after Export. **Download report (CSV)** saves the results. The last completed report is available when you reopen Batch in the same browser profile.
4. When Graphic finishes, reopen **Batch** in that profile. Select the waiting decks and use **Continue batch**. Review the fresh status checks and approve Export when prompted. Choose **Read decks again** to start another build.

## Deck formats added in v1.33
- **Slides built in the Session tool's own layouts, with no TeX override**, so they can be changed in the Session tool's editor (blocks moved, swapped, resized) and those changes show after compiling:
  - **Listen and repeat** (pictures on both sides of a word list): 3 columns (left pictures / words / right pictures), words one per block, middles lined up, every picture one size.
  - **Word cards without drawn boxes** (2–4 pictures in a row, a word above and/or a sentence below each): the Session tool's sections, one column per card; rows stay level.
  - **A picture over each cell of a table**: the pictures go inside the cells, each sized from its cell's width.
- Still drawn freely, with the code kept as a TeX override: **card slides with drawn boxes**, and **pictures beside a table** (the Session tool's columns pair blocks row by row, so a table and a stack of pictures can't sit side by side there). Template slides (`layout:` tags) are unchanged.
- If the Session tool refuses to compile a structured slide, it is built the old way (drawn freely) and the log says so.

## Editing window, v1.33
- **Arrange bar** on every free slide: align left / centre / right / top / middle / bottom, same width / height / size (the first item picked is the model; pictures keep their shape), spread across / down (even gaps), and **Tidy** (nothing picked = the whole slide: pictures of nearly the same size made one size, rows levelled, columns lined up, even gaps).
- **Pick several items**: Shift+click, or drag a box on an empty part of the slide. Dragging moves all picked items; arrows nudge them.
- **Snap guides**: while dragging, edges and middles snap to other items and to the slide's middle; while resizing, to the size of an item of the same kind. Lines show where.
- **Edit freely** on a slide in the Session tool's columns: turns it into a free slide (blocks start where the Session tool puts them) so it can be arranged by hand; saved with a TeX override. **Undo save** puts the columns back. Not offered for tables with pictures inside.
- An override written by Deck → MT can be saved over again; one written by hand in the Session tool still can't.

## Deck formats added in v1.32
- **Layout tags.** A line `layout: <name>` in a slide's `slide_id` box (under `slide_id: new`) picks the slide's layout from the **layout registry** (`layouts/LAYOUT-REGISTRY.md` in the shared Claude project). The slide's LaTeX is then written from that layout's template, which follows the finished MT slides, instead of being guessed from where things sit in the deck. Add `_subtitle` to the name when the slide's first line is a subtitle (bold, centred under the banner), e.g. `layout: table_3col_subtitle`.
- **Layouts with a template:** `text_block`, `text_image_below`, `image_text_below`, `text_image_text`, `text_left_image_right`, `text_left_images_right` (2–4 pictures stacked on the right, v1.32.3), `text_image_bottom_right`, `writing_model_answer` (subtitle, task, model answer in a shaded box; the model answer is the last text box, or follows a `Model answer:` line; v1.32.4), `table_2col`, `table_3col`, `table_left_image_right`, `two_col_text`, `three_col_text`, `words_images_row`, `lines_images_right`, `word_image_card`. Since v1.32.1 also `recap`, `phonics_list` and `cards_grid` (untagged card and "Listen and repeat" slides are still drawn like the deck). `images_left_text_right`, `table_images`, `table_images_below` and `text_images_alternating` have no template yet.
- **When a tagged slide is built the usual way:** the layout has no template yet; the slide doesn't fit its layout (for example two pictures on `text_left_image_right`, or a picture with no word above it on `words_images_row`); or the template doesn't compile. (Since v1.33.4 a picture that goes to Graphic no longer stops the template: the slide keeps its layout with a framed placeholder where the picture goes, and **Continue** puts Graphic's picture into it after Fetch images. Fetch the pictures with Continue, not only with the tool's own Graphic → Fetch images, or the placeholder stays.) The log says which and why. A name that isn't in the registry goes in the writer's report. Slides without a tag are built as before.
- A template slide is kept as a TeX override in the Session tool: designers change it by editing its TeX there.

## Deck formats added in v1.31
- **Listening audio where the writer puts it:** inside `@STEM` (or `@STATEMENT`), the audio goes exactly where the `audio_script:` line is, e.g. `Listen and write the missing letter.` / `audio_script: cake` / `end_audio` / `c@BLANKke`. A line `end_audio` ends the script (without it, the script runs to the next tag line). A script outside the stem still goes to the end of the stem, and the writer's report says so. The tag is `audio_script:` (v1.31.2); the old spelling `audi_script:` still works and the report asks to change it.

## Deck formats added in v1.30
- **Listen-and-repeat slides** (a word list with pictures on both sides: 3+2, 3+3, 4+4 or any other count) are drawn like the deck.
- **Pictures beside a table or text box** (v1.32.2, e.g. a sentence table with a 2×2 grid of pictures and one more) are drawn like the deck and tidied: pictures of nearly the same size get one size, rows are level, columns lined up, kept clear of the table and centred on its height. A picture waiting for Graphic is drawn as big as the picture it stands for.
- **Coloured letters** (for example the silent e in red) keep their colour on the slide. Black, greys and theme colours stay plain.

## Deck formats added in v1.29
- **Reuse a slide from another session:** on the slide write `slide_id: <its 12-digit ID>` and, under it, `source_session_id: <the metasession ID it is in>`. The slide is copied into the session as it is (the Session tool's own add-slide). A 12-digit `slide_id` without its `source_session_id` is listed in the writer's report, and the slide is built from what the deck shows. (The session can't go on the `slide_id` line itself: the quality team's rules accept only 12 digits, 12 digits.N or `new` there.)
- **Word cards without boxes** (a word above each picture, a sentence below, 2 or more side by side) are drawn like the deck, as card slides are.

## What's new in v1.12
- **New panel** (same layout as the science team's Session Builder): Data source / Run / Progress / Log, a status pill (Ready · Building · Waiting for you · Done · Stopped · Error), a step tracker (Read → Check → QMS → Sections → Slides → Questions → Order → Export → Validate) with a progress bar, a dark log, and a header you can drag. The panel is in its own shadow root, so the page and the panel never affect each other.
- **Check deck** and **Build** are separate buttons (no tick box).
- **■ Stop at any time**, not only at checkpoints. Sending to QMS, starting the Export and writing IDs into the deck always finish first, so nothing is left half-sent.
- **"Still waiting…"** in the log when the tool hasn't answered for 90 s.
- **Before/after counts**: after adding sections, slides and questions the session is counted again (e.g. `Slides in the session: 0 → 12 ✓`, or `⚠ expected +12, got +11`); the QMS job's size is checked against what was sent.
- The last deck link is remembered.
- **Decks shared only inside Nagwa**: if Chrome has several Google accounts, the download tries each signed-in account until one can open the deck.

## What's new in v1.11
- **The MMT tool's validations** (https://farouknagwa.github.io/mmt/) run inside the extension:
  - **Deck check** right after Read deck, before anything changes: tags, slide rows, title and contents slides, deck name vs session, session details, sections vs QMS, questions missing in QMS, and the package XML as it would be built. If it finds issues, a checkpoint asks whether to build anyway.
  - **MT package check** after Export and with "Validate an MT zip…": MMT's copy of the quality team's validator, now **with the API checks** (season, sections, Rule 40/60, questions), answered from your signed-in tools. Checks with no signed-in route yet are listed as "not checked".
  - **Copy API samples** (after a check) copies the answers the tools gave, so the connection can be confirmed.

## What's new in v1.10
- **New look:** soft colours, follows your system's dark mode, collapsible (▾), calmer status messages.
- **Retry:** when a step fails, the panel shows the error with **Retry** and **Stop**. Fix the problem (for example publish the questions in QMS), press Retry, and the run continues from that step. Each step checks first, so nothing is added twice. Sending questions to QMS is never repeated automatically.
- **Full Curriculum sessions: questions from other sections are moved (v1.14).** An existing question that QMS has in a section outside the session is moved into the section whose slides use it, with the team's move tool (JSON Editor Tool → QSA Section Mover; same ID, it leaves its old section). You sign in to that tool once on this site. The run lists the moves, stops at a checkpoint, sends one move job to QMS with your own email, then asks: **publish it for me** (Tampermonkey script only: a QMS tab opens in the background, publishes only those questions and closes) or **I'll publish it myself** (open the job in QMS → **Update Published Questions**, Publish, Continue; always the case with the Chrome extension). The script checks each question's new section before adding the sections. Other session types keep adding those sections as Temp.
- **Updating published questions (v1.15).** On a question slide, put `question_id: <existing 12-digit ID>`, `question_role`, `question_status: update`, then the **complete updated question in the same format as a new question**. The updates go first: the Questions tool makes their JSON with the same IDs (no new IDs), the run stops at a checkpoint, sends one update job to QMS with your own email (update tool of the JSON Editor Tool; sign in there once), and asks **publish it for me** / **I'll publish it myself**, as for moves. The session is built meanwhile; before Export the run checks in QMS that the updated text is there and waits for you if not. Notes: the Questions tool shuffles MCQ choices; an update with a linked picture is refused (use a picture with `@GRAPHIC_NOTE`); since v1.36.1 a question picture whose alt text gives one Image ID, Pictogram ID or 12-digit ID is written into the question as its `@GRAPHIC_NOTE` when none is typed (on every part of a multi-part question), so the writer doesn't have to type it twice; v1.36.2 just before Export the tool gives each part of a multi-part question its own type back (the Session tool had started storing part 1's type on every part, and Export refused “type mismatch - XML 'mcq', API 'frq'”), and a number the writer typed on a slide (“2. …”) is kept even after a plain line, not counted again from 1; the MMT deck check doesn't know `question_status` yet, so its lines about it are not counted. Likewise its lines about new questions' temporary IDs (`new01`…), since MMT reads only 12-digit IDs, and its "Session duration is missing" line (not needed) (v1.15.1).
- **New question IDs go back into the deck:** after the questions are sent to QMS, the extension checks where each temporary ID is in the deck, shows it at a checkpoint, writes the real IDs, then re-reads the deck to confirm. Needs the **Deck writer** set up once (`../deck-writer/README.md`). The IDs are also remembered in the browser, so reading the deck again never creates the questions a second time.
- **Previews:** “Preview all slides” at the Export checkpoint opens the whole session like a PDF (pages, page counter, zoom), from the title slide to the Thank You slide. Questions show their content: the rendered question from QMS when the Questions update tool provides it, otherwise the question text from the deck (stem, lettered choices with the correct one marked, answer). The title, contents and thank-you pages are drawn in the same style (the tool makes the real ones at Export). After Export, “Preview the whole session (PDF)” opens the exported PDF.

## What's new in v1.9 (vs bookmark v1.8)
- Decks shared **only inside Nagwa** now work: the extension downloads the deck with the Google account signed in to Chrome (case 37). Public decks still work as before.
- After **Export**, the MT package is downloaded and **validated automatically** (`mtvalidate.js`, identical to the Python validator on 61 test packages).
- (v1.10.2 note; since v1.11 the API checks go through the signed-in tools, see "What's new in v1.11".) Picture alt text and comments are read through the comments API (the PowerPoint export has neither; since v1.15.2 the alt text wins, a comment is used only when the alt text has no ID or link). Since v1.15.3 a 12-digit ID is used even when the Session tool's library lookup doesn't find it: the picture is placed directly, or, if the Session tool refuses it, sent to Graphic as a placeholder linked to that picture; the log says which, and why. Since v1.16, an ID or link followed by `graphics_team: <the edits you want>` sends the picture to the graphics team with those edits; in a question's `@GRAPHIC_NOTE` it also leaves “Existing assets” unticked, and the session tag the Questions tool asks for is the deck's name, e.g. `EG_G02_T1_Connect Plus_S07_Final Revision` (the comments API runs as Farouk, so his account must be able to open the deck — any deck shared inside Nagwa is fine).
- Since v1.17, ordering questions of letters (to make a word) or of words (to make a sentence) are shown in a row (horizontal): the run sets the Questions tool's Display Direction before Create JSON, for new questions and updates. Ordering of statements stays one under the other (vertical, the tool's default). Letters/words = the stem says "letters" or "words", or every item is one word.
- Since v1.17, a pictogram whose SVG the Session tool can't read (old Adobe Illustrator files, e.g. S07's 564172629084, 917171484894, 865174687891: "The downloaded file could not be decoded as an image") is made into a PNG in Chrome and uploaded to the slide as `{id}.png`; if that fails it goes to Graphic as before, and the log gives the reason. The SVG comes from images.nagwa.com through the extension or Tampermonkey, so the update asks once for access to images.nagwa.com.

## Files
| File | Role |
|---|---|
| `manifest.json` | Extension definition (Manifest V3). Permissions: run on the toolbar click, Nagwa tools, Google Docs (deck export only) |
| `background.js` | Toolbar click → opens the panel; downloads the deck export with your Google sign-in (only `docs.google.com/presentation/d/<id>/export/pptx` is allowed) |
| `bridge.js` | Passes deck downloads from the background to the page |
| `engine.js` | The Deck → MT engine (was `deck2mt.js` v1.8), runs in the page |
| `mmt-validate.js` | The MMT tool's validations, bundled (built by `../mmt/build.sh`, do not edit) |
| `mtvalidate.js` | MT validator (JS port of `tools/mt-validation/`); tested by `../mtvalidate-tests/run-tests.ps1` |
