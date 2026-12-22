# Edit layout slides as blocks, and change pictures, in Check & edit slides

Status: approved by Mohamed, 2026-12-22; picture test done the same day (results below). Target version: 1.39.0. All code is in `tools/deck-to-mt/extension/engine.js` unless said.

## Why

A slide built from a layout tag opens in **Check & edit slides** as LaTeX, because its words exist only in the code. Mohamed wants
to edit the slide itself, the way the Session tool does (blocks, picture size inside its block), and to change a picture they
don't like. What matters most to them: everything stays lined up, and no picture ends up slightly bigger than another.

## Goals

1. A layout slide opens as blocks placed as on the slide. No LaTeX in sight.
2. Click a text and type. Bold / italic / underline / colour as in the window today (grades 1–3: Bold gives Blue).
3. Resize a picture inside its block. By default all the slide's pictures resize together; "Only this picture" turns that off.
4. **Change picture**: enter a library ID; the new picture takes the old one's box. On layout, block and free slides alike.
5. Works on slides already built, with no rebuild.

## Non-goals

- Editing these slides in the Session tool's own editor (it still shows its own view of them).
- Moving blocks between columns, adding or removing a picture, table rows or columns, changing a slide's layout.
- Changing the deck. A rebuild uses the deck's picture and words again; the window says so after a picture change.
- Changing pictures inside table cells or still waiting for Graphic, and pictures from a file or Drive: not in this version.
  (Pictures waiting for Graphic are still resized with the others, see 4.)

## Must not happen

- A part the person didn't touch changes. A slide is saved that didn't compile. One picture shows in another's place.

## Approaches

| | How | Trade-off |
|---|---|---|
| **A. Keep our layout, edit it as blocks (chosen by Mohamed, 2026-12-22)** | The saved code stays; the window shows its parts as blocks and rewrites only the edited parts | Exact look, every picture in the same width × height box; editable only in our window |
| B. Turn it into Session tool blocks | Rebuild with the Session tool's writer (custom sections) | Editable in both; pictures sized by width only, so a tall one comes out bigger; spacing shifts |
| C. Turn it into a free slide | As "Edit freely" | Everything movable, nothing keeps it lined up |

Inside A: regenerate from the template, or patch the saved code? **Patch.** The saved slide doesn't hold its layout's name, and
picture heights depend on the slide (225, 240 pt for the same layout), so regenerating could shift untouched parts.

## What was checked (read-only, 2026-12-22)

- All 26 slides in sessions 832128901893 (S06) and 715147432592 (S07) are layout slides: `exportMode: 'absolute'`,
  `layoutKind: 'free'`, picture widgets only, words in `manualTexOverride`. `tex` differs from it only in `\grade{03}` / `\grade{3}`.
- They use: `minipage` columns, `center`, `itemize`, paragraphs joined by `\par\vspace{…}`, the shaded `\fcolorbox`, and
  `\includegraphics[width=…,height=…pt,keepaspectratio]{file}`. `templateBody` adds `tabular`, `flushright`, `\framebox`,
  `tcolorbox`, `\makebox`, `\mbox{}` and the Graphic placeholder (`%d2m-ph:` … `%/d2m-ph`).
- On every layout, all the pictures of a slide are written with the same box, so "resize together" = all of them.
- File order in the code can differ from widget order (674120809202: fig2 left, fig1 right) and the compiled slide is right.
- The Session tool (release 807) has its own "Replace image": it calls `/content-assets/resolve`, then
  `/new-session/slides/assets/add-from-content`, and swaps `src` and metadata in place. Our build uses the same two calls.
- **Picture test** (test session 999999000001, slide 650146967241):
  - A save renames a new file (`_fig4`) to its widget's place (`_fig2`) in the widgets and in `tex`, but **not in the override**, and the old
    file is overwritten. The compiled slide is right (the server compiles `tex`), but the override then names the wrong file.
  - Saving once more with the override's names taken from the `tex` read back makes the two agree.
  - Putting the old code back does **not** bring the old picture back. Adding it again first does, by ID or by uploading the file's own
    bytes: the compiled slide was then identical to the original. The bytes must be fetched with `credentials: 'same-origin'`.
  - A failed compile keeps the added file; using it on the next try works.
  - In centred text `\newline` puts the lines off-centre; `\\` keeps them centred.

## Design

### 1. Reading the code
A parser turns the override's body into a tree: columns, boxes, lists, tables, texts and pictures, each with its start and end in
the original string. Text goes TeX → HTML. It must read what the build writes (`paraOf`, `tplParas`, `tplTable`) as well as what `inlineTex`
writes: bold, italic, underline, both `\textcolor` forms, doubled braces (`\textcolor{Red}{{…}}`), `\newline ` and `\newline{}`,
`\item[\bullet]` and `\item[1.]`, `\textbullet`, the `texEsc` escapes.

- Structure the parser doesn't know, or an override written by hand → today's code editor, unchanged, with one line saying why.
- A text with a command it doesn't know → that block is shown locked ("Edit code to change this"); the rest stays editable. TeX that
  would be written differently but means the same (reading it again gives the same HTML) is not locked: it is only rewritten if edited.
- All 26 real slides must open with every text editable.
- An **Edit code** button always opens today's code editor. With unsaved block edits it asks first.

### 2. The window
Columns and rows are drawn at the widths in the code, pictures inside a box with the code's width : height limit. Beside it, the
compiled slide, as now. Click a block to select it; the toolbar acts on it. Undo / Redo cover text, size and picture.

    ┌ Milk (noun) ┐  ┌ Cheese (noun) ┐
    ┌─────────────┐  ┌───────────────┐
    │  [picture]  │  │   [picture]   │   Size  − 100% +   ☐ Only this picture   [Change picture]
    └─────────────┘  └───────────────┘
    ┌ Milk is good… ┐ ┌ Cheese is…    ┐

### 3. Text rules
- Enter in a paragraph: a new paragraph with the same gap as its neighbour. In a list: a new item (numbers follow on).
- Enter in a one-line part (word above a picture, subtitle, table cell): a line break, written `\\` in centred parts and
  `\newline ` in table cells.
- Emptying a paragraph or list item removes it with its gap; the last text of a part can't be removed, it stays as an empty line.
- Pasting is plain text.

### 4. Picture size
- Size scales the width and the height limit by the same factor. 100% = the size when the slide was opened; from 30%
  up to where the width fills its block. With several pictures it stops there, because raising only the height limit would enlarge tall
  pictures and not wide ones. With one picture the height limit may go on growing, to 300 pt.
- Pictures waiting for Graphic are included: the marker's options and the frame's sizes are both rewritten, so the picture arrives at
  the new size.
- Resized together: every picture gets the same box as the selected one. Turning "Only this picture" off again makes them equal again.
- Same box, not same outline: a wide and a tall picture still look different, and so does white space inside a file.

### 5. Change picture
- Layout and free slides have a width × height box, which the new picture takes. Block slides only have a width: it is kept, and made
  smaller if the new picture would otherwise stand taller than the old one.
- Enter a 12-digit ID (or an images.nagwa.com link holding one). It is looked up as image, then pictogram (`resolveAsset`), and
  previewed. Nothing reaches the session until **Save & compile**.
- On save: `add-from-content` (old pictograms: `uploadPictogramPng`), then the widget's `src` and metadata are replaced in place (same
  id, same position in the list) and the file name in the code at that picture's place. An ID that can't be added refuses the
  change with the reason; it never becomes a Graphic placeholder here.
- If the compile fails after the picture was added, nothing is saved and the next try reuses the added file instead of adding it again.
- After the save the slide is read back and saved once more with the override's file names taken from `tex` (see the picture test). Then each
  changed picture's file must hold the new picture (SHA-256 of its bytes). If not, the slide is put back and the window says so.
- **Undo save** uploads the old files' bytes (kept from before the save) as new files, puts them in the old code, and saves the same way.

### 6. Saving
- Only edited parts are written into the original string; everything else is byte for byte the same. No edit → the same code.
- `tex` and the override are each patched from their own original, so both headers stay as they are (`\grade` differs between them).
- `withBody` keeps the header; `saveCanvas` compiles first and saves only if that worked; **Undo save** puts back code, widgets
  and pictures.
- Compiling doesn't prove it fits: after each save the message asks to look at the compiled slide for anything cut off.
- The edit log gets one row per changed text (words before / after), size, and picture (old ID / new ID), made from the parts.

## Order of work

1. Picture test: done, 2026-12-22.
2. Parser and writer. 3. Window, text, size. 4. Change picture on layout, then block and free slides. 5. Release steps.

## Tests

- `templateBody` output for every layout, with `_subtitle`, 1–6 pictures, empty lines, Graphic placeholders, and the 26 real bodies
  (read-only copies from the two sessions, kept as fixtures without session or slide IDs): parse → write gives the same bytes, and which open as blocks is asserted by name.
- One edit changes only its own part. Resize keeps all boxes equal. Failed compile saves nothing. Unknown code opens the code editor.
- Change picture: in place, order kept, refused ID, cancelled change sends nothing, Undo save.
- `test-code-edit.js` gets one added click on **Edit code**; its other checks stay as they are. Then the README checks, and `compare-old.sh`: builds are identical.

## Left to the builder

Names, CSS, parser style, how the size control looks, exact messages.
