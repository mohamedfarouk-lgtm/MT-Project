# Build on this PC: design

Editing slides and questions after a build: see `2026-12-24-edit-on-this-pc-design.md`.

Date: 2026-12-23. Asked by Mohamed. Status: **approved by Mohamed 2026-12-23**. Built: the helper (part 1, live-tested) the zip (part 2, v1.42.0, live-tested 2026-12-24, with new IDs too) and the tutors' PDF (part 3, v1.43.0, live-tested 2026-12-24) and Batch (part 4, v1.44.0, live-tested 2026-12-24, decks side by side: Mohamed's choice for Batch). Not built: Windows, the installer and guide.

## Why

Building and exporting go through the Session Authoring Tool's server, which is sometimes slow. Mohamed wants Deck → MT to make the final MT package on the team's own computers. After Export he downloads two files and sends them himself: the MT package (zip), and the PDF from “Download pdf”, which goes to the tutors and has the slides with their teacher notes and the questions. The person who gets the zip runs it elsewhere and uses the slide IDs written in our XML (told 2026-12-23), so a zip made on the PC is complete by itself.

## Goals

1. From the same panel, turn a deck into **both files**, `{sid}_mt.zip` and `{sid}_slides_and_questions.pdf`, without using the Session tool's build, compile or Export.
2. Work on Mac and Windows (Mohamed: "we use both").
3. The slides look exactly like the Session tool's. The tutors' PDF has the same pages, in the same order, with the same notes, questions and answers.
4. The package passes the same quality check as today before it is offered for download.
5. The present Build keeps working, unchanged, as the way back.

**Not goals (first version):** decks with pictures waiting for the Graphics team; Arabic sessions; decks that copy slides from another session; exams, videos, activities and slide groups; replacing the Questions tool or QMS; editing a finished package; working without internet.

**Must never happen:**
- a package offered as ready when a slide failed to compile, text or a picture runs off the slide, a picture is missing, or the check found errors or could not run fully;
- new 12-digit IDs used up by a check or by a retry;
- a tutors' PDF with a question, an answer or a note missing, or made from a different build than the zip;
- two different packages for one session sent as if they were the same;
- Nagwa's class files or fonts in the GitHub project (the team installs from a public link there);
- other web pages able to use the helper.

## What was tested (2026-12-23)

| Fact | Consequence |
|---|---|
| 98 teaching slides from 9 sessions (English, G3, G6, G9), compiled on a Mac with TeX Live 2026 and the class folder, look identical to the server's, pixel by pixel | Local compiling is safe for English. Math and Windows still need the same test |
| 46 Connect Plus slides from 4 sessions, same test: all identical | Safe for Connect Plus too |
| 17 slides took 23 s with 4 at a time, 72 slides 75 s with 6 at a time (M1 Mac) | Expect well under a minute of compiling per session on a similar computer. The server was not timed |
| For session 156170329539 the LaTeX the panel wrote and the LaTeX the server stored differ only in `\grade{3}` / `\grade{03}`, 9 of 9 slides | The panel can write the slides itself. Grade has two digits in the package |
| A zip built locally was accepted by the Session tool's "Upload package": nothing missing, our 12 PDFs kept byte for byte | The layout below is right |
| When that zip is loaded into a session, the Session tool gives the slides new IDs | The zip and a session loaded from it don't match. The zip from the PC is the official one |
| Teacher notes are not in the zip. They are in the tutors' PDF | The PDF is a second result, not an extra |
| In a real tutors' PDF (343191013839, 59 pages) each question is a picture with its answer or model answer shown, its ID and its role. Notes are in a yellow band under the slide, or on their own page | That is the layout to follow |
| The question pages come from Nagwa's question engine, a web file, in its `session_tutor` mode. Two questions drawn on the Mac with a separate Chrome window had the same layout and answers as that PDF; the fonts differed because they were not copied for the try | The helper can draw the questions |
| 25 questions of all seven types, drawn by the helper and compared with real tutors' PDFs: 24 differ by at most 0.82% of the pixels and look the same. 543190157023 is wrong in the server's own PDF (only its picture) and complete in ours | The drawing is right. A font, picture or sound that is missing is an error |
| The same real questions made hard: 30 and 90 more lines come out whole; a table wider than the page, an empty question and a type the engine doesn't know give an error | A long question was first cut off without an error (found by the review) |
| The 23rd, 543190157023, has a picture. The server's PDF page shows only the picture: no question, no letters, no answer. Ours shows all of it | We draw the full question and don't copy this mistake |
| The Session tool also has a question-picture service with a `tutor` version, asked by section (`/session-question-images/jobs`). Not tried | A second way, but it is the server again |
| `https://images.nagwa.com/pictogram/{id}.svg` is open to download; `.png` is not | See Pictures |
| 15 photos (library images that aren't pictograms) downloaded from `https://images.nagwa.com/{id}.jpg` without a sign-in are the same files the Session tool uses, up to 20.5 MB | Photos don't need a session draft. A PNG photo has not been seen |
| The quality team's XML builder is in the project (`mmt/src/js/pipeline/xmlBuilder.js`), with `pdf-lib` and `JSZip`. The builder itself is not in the panel's bundle yet, and it stops on section errors that the Questions tool's empty question lists can cause falsely | Reuse it through a small wrapper with its own test |
| A slide with far too much text compiles without an error and stays one page: 1951 of its 2760 letters were below the page | Page count and LaTeX's errors don't catch it. The position of the text in the PDF does |
| The page drawn larger, to see what stands outside it, on 319 real slides: four run off the bottom, 279103034837 and 467186419152 (916182305369), 111111111281 (156138740270), 111111111283 (243137605843) | No false alarms: the heading's own shape (10 points over its corner) and hidden parts of a picture are not counted. Today's Export lets such slides through |
| A slide's code, run with `-no-shell-escape`, could not start programs or write outside its folder. It can read files | Enough: what it reads only goes into the PDF the person gets |
| The helper through Tampermonkey 5.5.1 in Mohamed's Chrome 159: the 9 slides of 156170329539 are identical to the stored PDFs, and 3 questions identical to the checked drawings. 12 slides together take 15.6 s | Usable. Tampermonkey sends one request at a time until its answer begins, so the helper begins every answer at once. It answers nothing over about 64 MB: at most 45 MB of pictures a slide (the largest of 101 real ones has 22 MB) |
| A library photo comes through Tampermonkey in 0.2 s; a missing one says so. The session's own pictures must be read with `cache: 'no-store'` (a copy kept by Chrome is refused) | Usable for the zip |
| Helper stopped in the middle: every waiting slide says "not running", nothing stays behind, and the same code works after a restart. Leaving the page stops its slides. A web page calling the helper itself is refused | As designed |
| The 12-digit service gave 3 IDs to this Mac without a sign-in | Usable. A count of 0 answers `[]`, so the connection can be tested without using up an ID. Still to try: through Tampermonkey (the address must be added to its allowed list) and from Windows |
| Session tool release 826: new questions can be written inside a session. Calls: `review-questions/create`, `/send`, `/jobs/{id}/poll`, which gives back the real IDs | See “New questions” |

## Approaches

1. **A small helper app on each PC, behind the present panel (recommended).** The panel does everything it can do in Chrome; the helper only does what Chrome's page can't: slides to PDF, and questions to pages. One install of about 1 GB per computer.
2. **A shared computer in the office that compiles for everyone.** Nothing to install per person, but it is again a server that can be slow or off, and it needs someone to look after it.
3. **A full desktop app.** No Chrome, but the deck, QMS, Questions tool and picture sign-ins would all have to be rebuilt, and every small fix would need a new install.

A Chrome tab alone is not possible: it cannot run LuaLaTeX.

Mohamed picked approach 1 by approving this document (2026-12-23).

## How it works

```
 Chrome: Deck → MT panel                         This PC: helper
 read deck, check it                              
 new questions / updates → Questions tool, QMS    
 get pictures                                     
 write each slide's LaTeX  ── LaTeX + pictures ─▶ LuaLaTeX, several at once
                           ◀──── PDFs or error ── 
 get each question's page  ── question page ────▶ the PC's own Chrome, hidden,
                           ◀── question picture ─  with an empty profile
 XML + PDFs + pictures → zip
 slides + notes + questions → tutors' PDF
 quality check → Downloads
```

The helper stays as small as possible on purpose: almost every fix is then a normal Tampermonkey update, and the helper is reinstalled rarely.

### What the person sees

```
 [Check deck]  [Build on this PC]  [Build in the Session tool]
 Helper: ready ✓  (class files 2026-12-13)

 Slides      12 of 12 compiled
 Package     29 slides, 38 worksheet questions
 Check       passed
 Tutors' PDF 67 pages: 12 slides, 55 questions, 8 notes

 [Preview]  [Save MT package]  [Save tutors' PDF]
```

- Helper not installed or not running: the button says so and links to the install page. Nothing else changes.
- A slide that fails: its deck slide number and LaTeX's own message in plain view, **Retry** for that slide only. No zip until all compile.
- A deck this version doesn't cover: the panel says why (for example "2 pictures are waiting for Graphic: slides 7, 12") and offers Build in the Session tool.
- The OKs before Send to QMS, Publish and moves stay exactly as they are.
- Batch: the same step for 2 to 5 decks side by side; the helper's own queue keeps the computer from being overloaded. One OK for all the new IDs. A deck whose IDs aren't clear stops and is built in the single-deck panel.

### Steps

1. Read and check the deck, as today.
2. New questions, updates and moves, as today, with the same OKs. The package needs the real, published question IDs.
   **New questions:** the first version keeps today's way (the Questions tool in a hidden frame). The Session tool's own calls could replace it later, as a separate change that would also help the present Build. They need a session draft, have no audio yet, and have not been tried by us.
3. **Pictures.** By their library ID, from `images.nagwa.com`: a photo as the file itself (`{id}.jpg`, then `.png`, `.jpeg`), a pictogram as its SVG, drawn as PNG with the panel's present code. A picture from another source, one that can't be downloaded, or none, stops the build with the slide number.
4. **IDs.** Ask the 12-digit service once, for all slides (title, contents, teaching, recap, thank you) and one worksheet per section that has one, only when everything before has passed. Keep them in this browser by session and Google slide, so a retry or rebuild uses the same IDs: a moved slide keeps its ID, a new slide gets a new one, a removed slide's ID is not used again. On another PC the panel asks for the earlier zip and takes the IDs from it; without it, it warns that the IDs will be new.
5. **LaTeX** for the teaching slides from the panel's writer (`slideDoc`, `structTex`, `buildSlide`), plus the title, contents and thank-you slides in the wording of the exported packages.
6. **Compile** through the helper.
7. **XML** from the quality team's builder, given the IDs from step 4 instead of asking for its own.
8. **Session PDF**: all slides that have a PDF (title, contents, teaching slides, recap, thank you) joined in order. Questions are not in it, as in exported packages.
9. **Check** with the same rules as after Export, plus: every slide's PDF has one page with all its text and pictures inside it, every picture named in a slide is in its folder, and the session PDF has one page for each slide of step 8. If the online part of the check can't run, the panel says “not fully checked” and the zip can only be saved with **Save anyway**.
10. **Tutors' PDF**, in session order: title, contents, slides, each question or question part, recap, thank you.
    - A note of at most two lines goes in the yellow band under its page (the page at 80 %), a longer one on its own page after it (90 of 90 notes in 9 real PDFs, measured 2026-12-24).
    - What is said in a question's audio is printed as a note too, as the Session tool does by itself; an audio shared by the parts of a question belongs to part 1. A writer's note on the same question comes first (Mohamed, 2026-12-24).
    - A letter the fonts don't have stops the PDF, with the slide number.
    - Question pages: the published question from the Session tool's preview address (one quick read per question), drawn by the helper, with the ID and role on top; its words must be the ones the package was checked with. If that address doesn't answer, Retry; no page is left out.
    - Check: every question part, slide and note of the session is in it, once.
11. **Save** both files to Downloads, and note in this browser when they were built and a fingerprint of each. If one can't be made, the other can be saved, but the panel says clearly which one is missing.

If the session also has a package exported from the Session tool, the panel says so before step 4 and asks which one is meant to be sent.

### The package

```
{sid}_mt.zip
  {sid}.xml   {sid}.pdf
  {slideId}/{slideId}.tex   {slideId}.pdf   {slideId}_fig1.png …
```

No outer folder. Question slides are only in the XML, with `.01`-style IDs.

### The helper

- Runs in the background after sign-in; a menu-bar or tray icon shows ready, busy or a problem, with Quit.
- Listens only on `127.0.0.1`, on a fixed port. Three calls: *status* (helper, TeX, class-file and Chrome versions), *compile* (one slide's LaTeX and pictures in, PDF or error text out) and *draw question* (a question page with its fonts and pictures in, a picture out, as in the real tutors' PDF).
- Draws questions with the Chrome already installed, hidden, with its own empty profile: never the person's Chrome profile or sign-ins. The panel sends the question engine and its fonts, and the helper keeps them while it runs; it never goes online itself.
- **Safety:** a pairing code is typed once into the panel and required on every call; requests from other web pages are refused; LaTeX runs without permission to start other programs, in a new empty folder per slide, with a time limit (60 s) and size limits; the folder is deleted afterwards.
- Compiles as many slides at once as half the computer's cores, at least 1 and at most 6.
- Contains its own TeX Live 2026 with only the needed parts, Noto Color Emoji, and the class folder. It never touches a TeX already on the computer.
- The panel reaches it through Tampermonkey (or the extension), not through a page request, because newer Chrome versions ask permission when a website calls the person's own computer. How Tampermonkey behaves here is the first thing to try.

### Keeping the class files the same as the server's

If the server's class changes and ours doesn't, slides will slowly look different and nobody will notice. So:
- class files are a separate part with a date and fingerprint; the panel knows which one it expects and says "update needed" when the helper has another;
- each new version of the class files is tested against exported packages before it goes to the team: all slides must be identical.

Today's folder is not fully the same as the server's: `nagwa.cls` has an extra block at the end and `Unicodes.tex` is 138 bytes bigger. The 98 slides were identical anyway.

## When something goes wrong

| What | What happens |
|---|---|
| Helper stops in the middle | "The helper stopped answering", Retry continues with the slides not yet done |
| 12-digit service doesn't answer | Stops before compiling; nothing used up |
| Fewer or repeated IDs come back | Stops; never builds with them |
| A question isn't published yet | Same stop as today |
| The check finds errors | The zip is not offered as ready; the errors are listed with slide numbers |
| A slide's text or picture runs off the page | Counts as an error for that slide |
| A slide compiles but looks wrong | Change the deck and build again: only changed slides are compiled. There is no slide editor in the first version; a slide that needs one goes through the present Build |

## Order of work

Mohamed's Mac first; colleagues after everything works, with a guide (his decision). Each step ends with something to show, and the next one starts only if it worked.

1. **Prove the unknowns** on the Mac (throwaway): the panel reaches a test helper and the 12-digit service through Tampermonkey; library pictures can be fetched; Connect Plus slides look identical; one question of each type is drawn like the tutors' PDF.
2. **Helper on Mohamed's Mac**, using the TeX already in `~/texlive`.
3. **The zip** for one deck, compared with the Session tool's export of the same deck: same XML apart from the IDs, same-looking slides.
4. **The tutors' PDF** for the same deck, compared page by page with the Session tool's.
5. **Mohamed uses it for real sessions**; what he finds is fixed.
6. **Windows:** the helper on one Windows PC, with the same slide and question comparisons.
7. **Installers for Mac and Windows, and the guide** with pictures, tried first by one colleague on each system.
8. **Batch.**

## Tests

- An overfull slide is refused.
- Helper: wrong or missing code refused, request from another website refused, broken LaTeX returns its error, endless LaTeX is stopped, two slides with the same picture name don't mix.
- Package: made from the test decks and compared with a saved expected package; a retry gives the same IDs; a failed slide gives no zip.
- Look: the 98 slides as a fixed comparison, run for every new class or TeX version, on both systems. They stay outside the GitHub project.
- Tutors' PDF: a deck with notes on slides and questions, a long note, and a multi-part question; every one is found in the PDF once.
- The present Build makes exactly the same calls as before (`compare-runs.js`).

## Needed before step 6 or 7, not before the start

- A Windows PC to test on.
- Where the team downloads the installer. It holds Nagwa's fonts, so not GitHub. Proposed: a Google Drive folder shared inside Nagwa.
- Who changes `nagwa.cls`, and how we hear about it.
- Whether colleagues can install programs themselves. Proposed: an installer that doesn't need administrator rights.

## Left to the builder

Language and packaging of the helper, the port, how the pairing code is shown, the exact list of TeX packages, and the texts, within the panel's present style.
