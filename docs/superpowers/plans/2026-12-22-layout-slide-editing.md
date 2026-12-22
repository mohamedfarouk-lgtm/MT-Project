# Layout Slide Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Check & edit slides, layout-tagged slides open as editable blocks, pictures resize together inside their blocks, and any slide's picture can be changed by library ID.

**Architecture:** A new pure file, `layout-parts.js`, parses the slide's saved LaTeX body into regions and pictures with source positions, and writes edits back into the original string. A new `layoutEditor()` in `engine.js` draws them and saves through the existing compile-then-save calls. One shared set of picture functions adds, saves, checks and undoes a changed picture for layout, block and free slides.

**Tech Stack:** Vanilla JS (browser + jsdom tests run with node), the Session tool's API, LaTeX.

**Spec:** `docs/superpowers/specs/2026-12-22-layout-slide-editing-design.md`

## Global Constraints

- Version 1.39.0 in `extension/manifest.json`, `engine.js` (`VERSION` + header line) and `extension/README.md`.
- Parts not edited stay byte for byte the same; a slide with no edit saves the same code.
- Nothing is saved unless it compiled. Builds (Deck → session) must not change: `compare-old.sh` identical.
- Every one of the 26 real slides opens as blocks with every text editable.
- Grades 1–3: Bold gives the Session tool's Blue.
- Picture size: 30% up to the width that fills the block; one-picture slides may grow in height to 300 pt.
- Library IDs only (12 digits). A refused ID changes nothing and never becomes a Graphic placeholder.
- No real session is touched. Live checks only in test session 999999000001 ("TEST – picture change"), which Mohamed approved.
- Commit only when Mohamed says so: each task's last step is "stop for the commit OK" unless they gave one for the whole plan. Push only on their word.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Targeted tests per task; the full `run-all.sh` once, in Task 7.

## Review Focus

- `%`, `&`, `_`, `#`, `{` or `\` typed in a text: shown as typed on the slide, never breaks the code (Task 2).
- Arabic slides and text: letters and order survive an edit, and the block reads right to left (Tasks 2, 4).
- The second of the two saves after a picture change fails: the slide still opens and saves with the right picture (Task 5).
- Text pasted from Word or Slides: only its plain words arrive (Task 4).
- Two pictures with the same library ID on one slide: changing one leaves the other (Task 5).

## Files

| File | Responsibility |
|---|---|
| Create `extension/layout-parts.js` | `window.D2M_LAYOUT`: parse, HTML ↔ TeX, sizes, write. No network, no window UI |
| Modify `extension/engine.js` | `layoutEditor()`, the picture functions, Change picture in the block and free editors |
| Modify `extension/background.js:16,190`, `userscript/build.js:9` | load `layout-parts.js` between `sat-editor.js` and `engine.js` |
| Create `extension-tests/test-layout-parts.js`, `test-layout-edit.js`, `test-change-picture.js` | tests |
| Create `extension-tests/fixtures/layout-bodies.json` | the 26 real bodies; IDs in file names replaced by `S01`…`S26` |

All paths below are under `tools/deck-to-mt/`.

---

### Task 1: Parse a layout slide's code, and write it back unchanged

**Files:** Create `extension/layout-parts.js`, `extension-tests/test-layout-parts.js`, `extension-tests/fixtures/layout-bodies.json`. Modify `background.js:16,190`, `userscript/build.js:9`, the `FILES` list in `test-background.js:115`, and the file lists in `test-run.js:258`, `test-batch.js:110,433`, `test-build-all.js:29`, `test-code-edit.js:37`, `test-review-session.js:26`, `test-blocks.js:44`, `test-free-move.js:40`, `test-arrange.js:58`.

**Interfaces — produces:**
- `D2M_LAYOUT.parse(body: string) → { ok: true, body, tree: Node[], regions: Region[], pics: Pic[] } | { ok: false, why: string }`
- `Node` = `{type:'row', cols:[{frac:number, valign:'t'|'c', align:'left'|'center', children:Node[]}]}` | `{type:'box', style:'answer'|'card'|'word', children}` | `{type:'center'|'right', children}` | `{type:'table', rows: string[][] (region ids), widths:number[]}` | `{type:'region', id}` | `{type:'pic', id}`
- `Region` = `{id:'r1'…, kind:'flow'|'line'|'cell', start, end, centred:boolean, paras: Para[], locked?: string}`
- `Para` = `{type:'p'|'ul'|'ol', num?:number, start, end, tex, gap:number, sep:string}`; `sep` = the source between the previous para and this one; `gap` = its extra `\baselineskip` lines
- `Pic` = `{id:'p1'…, start, end, file:string|null, placeholder:string|null, width:{k:number, unit:'\\linewidth'|'\\textwidth'}, height:number}` in code order
- `D2M_LAYOUT.write(parsed, edits) → string`, `edits = {text?:Map<regionId,html>, box?:Map<picId,{k,height}>, file?:Map<picId,string>}`

A region is one run of `tplParas` output. `line` = a one-paragraph region above or below a picture, in a card head, a subtitle or a phonics head; `cell` = a table cell; all else is `flow`. `body` is what `ovBody()` in `engine.js` returns.

- [ ] **Step 1: Make the fixture** from the read-only copies of sessions 832128901893 and 715147432592 (`GET /new-session/slide-widget`). Keep `{name, body}` only.
- [ ] **Step 2: Write the failing tests** in `test-layout-parts.js`:

```js
for (const s of BODIES) { const p = L.parse(s.body);
  ok(p.ok && !p.regions.some(r => r.locked), `${s.name}: opens, nothing locked`, p.why);
  ok(L.write(p, {}) === s.body, `${s.name}: written back the same`); }
const egg = L.parse(body('egg-bread'));                 // the Egg / Bread slide
ok(egg.regions.length === 4 && egg.pics.length === 2, 'word cards: 4 texts, 2 pictures');
ok(egg.pics[0].height === 240 && egg.pics[0].width.k === 0.85, 'picture box read');
ok(egg.pics[0].file.endsWith('_fig2.png'), 'pictures in code order, not number order');
ok(L.parse('\\begin{tikzpicture}\\end{tikzpicture}').ok === false, 'unknown structure refused, with a reason');
const odd = L.parse('\\raggedright\nA \\strange{x}\\par\\vspace{6pt}\nB');
ok(odd.ok && !!odd.regions[0].locked, 'an unknown command locks its text only');
```

  Then the same open + write-back checks on the code the builder makes for `fixtures/deck-layouts.pptx`, taken from the saves `test-run.js` records (`--out`), and on hand-made bodies for each `LAYOUT_TEMPLATES` name not in that deck, with and without `_subtitle`, 1 / 2 / 6 pictures, an empty line inside a list, and a Graphic placeholder. Assert by name that all 19 layouts open.
- [ ] **Step 3: Run** `node extension-tests/test-layout-parts.js` → fails: `D2M_LAYOUT` undefined.
- [ ] **Step 4: Implement** `parse` and `write` (empty edits) as a recursive descent over the constructs `templateBody`, `tplParas`, `tplTable`, `tplCol` and `tplImg` write. `write` splices edits in from the last position to the first.
- [ ] **Step 5: Add the file to every loading list above, then run** `test-layout-parts.js`, `test-background.js`, `test-code-edit.js`, `node userscript/build.js`, `test-userscript.js` → all pass.
- [ ] **Step 6: Commit** `feat: read layout slides' code into parts`

### Task 2: Edit the text of a region

**Files:** Modify `extension/layout-parts.js`; test in `test-layout-parts.js`.

**Interfaces — produces:**
- `D2M_LAYOUT.html(region) → string`: `<p data-k="0">…</p>`, `<ul>` / `<ol>` with `<li data-k="n">`; `line` and `cell` regions are one `<p>` with `<br>`. Colours as `<span style="color:#rrggbb">`, bold / italic / underline as `<strong>` `<em>` `<u>`.
- `D2M_LAYOUT.inlineTex(node) → string`: moved here from `engine.js:1572` with its helpers (`TEX_PALETTE`, `cssHex`, `texEsc`); `engine.js` calls it, output unchanged.
- `write(parsed, {text})` honours text edits.

Rules: an element whose `data-k` and HTML are unchanged keeps its source TeX. Separators between paragraphs that were neighbours are kept; a new paragraph copies the `sep` before it, without extra `\baselineskip`, else `\par\vspace{6pt}\n`. New `ol` items continue the numbers. Removing a paragraph removes its `sep`. An emptied region is written `\mbox{}`. `<br>` → `\newline ` in `flow` and `cell`, `\\ ` in centred `line` regions.

- [ ] **Step 1: Write the failing tests** (`edit(name, i, fn)` parses a body, runs `fn` on region i's HTML, writes):

```js
ok(edit('milk-cheese', 1, h => h.replace('Milk', 'Yogurt')) === body('milk-cheese').replace('{Milk} (noun)', '{Yogurt} (noun)'), 'one word changed, every other byte the same');
ok(/5\\% of A \\& B \\#1 \\_x \\\{y\\\}/.test(edit('recap', 0, h => h.replace('</p>', ' 5% of A &amp; B #1 _x {y}</p>'))), 'special characters escaped');
ok(edit('sounds', 1, h => h.replace(/^<p[^>]*>.*?<\/p>/, '<p>مرحبا بكم</p>')).includes('مرحبا بكم'), 'Arabic kept');
ok(/\\item\[3\.\] New line/.test(edit('talk-about', 0, h => h.replace('</ol>', '<li>New line</li></ol>'))), 'new list item numbered');
ok(/Egg \(noun\)\\\\ two/.test(edit('egg-plain', 0, h => h.replace('(noun)', '(noun)<br>two'))), 'line break in a centred line');
ok(edit('recap', 0, h => '').includes('\\mbox{}'), 'emptied region keeps its place');
ok(L.html(L.parse('\\raggedright\n\\textcolor{Red}{{a}}\\newline b').regions[0]).includes('<br>'), "the build's own forms are read");
```
- [ ] **Step 2: Run** → the new checks fail.
- [ ] **Step 3: Implement**, then for every fixture region assert `L.html(parse(write(html edited and restored)))` equals the first HTML.
- [ ] **Step 4: Run** `test-layout-parts.js`, `test-review.js`, `test-blocks.js` → pass.
- [ ] **Step 5: Commit** `feat: edit layout texts in place`

### Task 3: Picture sizes

**Files:** Modify `extension/layout-parts.js`; test in `test-layout-parts.js`.

**Interfaces — produces:**
- `D2M_LAYOUT.boxAt(pic, pct, onlyPicture: boolean) → {k, height}` from the size when opened; `k` to 3 decimals, `height` a whole number of pt
- `D2M_LAYOUT.maxPct(pic, onlyPicture) → number`: `floor(100 * kMax / k)`, `kMax` = 1 for `\linewidth`, 0.96 for `\textwidth`; with one picture on the slide, `floor(100 * 300 / height)` if larger (`k` stops at `kMax`)

- [ ] **Step 1: Write the failing tests:**

```js
ok(same(L.boxAt(egg.pics[0], 50, false), { k: 0.425, height: 120 }), '50% scales width and height');
ok(L.maxPct(egg.pics[0], false) === 117 && L.maxPct(ree.pics[0], false) === 100, 'several pictures stop at the block width');
ok(L.maxPct(one.pics[0], true) === 136 && L.boxAt(one.pics[0], 136, true).k === 1, 'one picture (220pt) may grow to about 300pt');
const all = L.write(egg, { box: new Map(egg.pics.map(p => [p.id, { k: 0.5, height: 141 }])) });
ok((all.match(/width=0\.5\\linewidth,height=141pt/g) || []).length === 2, 'both pictures get one box');
ok(/%d2m-ph:imgq_1:width=0\.5\\linewidth,height=141pt\n/.test(phWritten) && />141pt\\dtmph=141pt/.test(phWritten), "a Graphic placeholder's marker and frame both change");
```
- [ ] **Step 2: Run** → fail. **Step 3: Implement.** `k === 1` is written `\linewidth`, as the build does.
- [ ] **Step 4: Run** → pass, plus `test-graphics.js` (Continue still fills the resized placeholder).
- [ ] **Step 5: Commit** `feat: resize layout pictures together`

### Task 4: The window

**Files:** Modify `engine.js`: new `layoutEditor(ctx)` after `editBlocks`; routing in `editSlide` at `if (codeEdit) codeEditor()`; CSS beside `BLOCK_CSS`. Create `extension-tests/test-layout-edit.js` (set-up copied from `test-code-edit.js`). Modify `test-code-edit.js`: click `#rv-codeview` first.

**Interfaces:**
- Consumes: Tasks 1–3; `saveCanvas`, `withBody`, `recordEdits`, `ovBody`, `codeEditor` in `editSlide`.
- Produces: element IDs `rv-lay` (the slide area), `rv-size`, `rv-size-minus`, `rv-size-plus`, `rv-only`, `rv-pic` (Change picture, hidden until Task 5), `rv-codeview`; regions `[data-region]`, pictures `[data-pic]`. `state = {parsed, edits, history}`.

Behaviour: routing is `parse(ovBody(override))`; `ok` → `layoutEditor`, else `codeEditor` with `why` in its label. Regions are `contenteditable`, `dir="auto"`; locked ones are not, and carry "Edit code to change this". Enter, Shift+Enter and Backspace follow the spec's Text rules; paste inserts `text/plain`. `tex` and the override are written each from its own original: parse both, apply the same edits. Save, message, Undo save and the edit log work as in `codeEditor`, with rows `['text', <first words>, before, after]` and `['resized', 'pictures' | 'picture n', 'NN%', 'NN%']`. The saved message adds: "Look at the compiled slide: check that nothing is cut off."

- [ ] **Step 1: Write the failing tests**, one check each: the slide opens with `[data-region]` and no `#rv-code`; typing then Save posts compile then save; the posted override and `tex` differ from the originals only in the word, and keep `\grade{3}` and `\grade{03}`; Save with no edit posts identical code; size − changes both boxes, and only one with `rv-only` ticked; unticking makes them equal again; bold in grade 3 gives `\textcolor{Blue}`; pasted `<b>x</b>` arrives as plain `x`; a failed compile sends no save; Undo save posts the original canvas and `tex`; Edit code with unsaved edits asks first; an unknown body opens the code editor with the reason; Undo / Redo cover text and size.
- [ ] **Step 2: Run** `node extension-tests/test-layout-edit.js extension` → fail. **Step 3: Implement.**
- [ ] **Step 4: Run** it with `test-code-edit.js`, `test-review.js`, `test-arrange.js`, `test-free-move.js`, `test-blocks.js` → pass.
- [ ] **Step 5: Commit** `feat: layout slides open as blocks in Check & edit slides`

### Task 5: Change picture on layout slides

**Files:** Modify `engine.js`: picture functions after `prepareImages`, the dialog in `layoutEditor`. Create `extension-tests/test-change-picture.js`; its fake server renames as the real one does (new file `_figN+1`; on save `widgets` and `tex` get `_fig<widget place>`, the override doesn't, the file at that place is overwritten).

**Interfaces — produces (Task 6 uses them):**
- `pictureId(text) → string|null`: 12 digits, alone or in an `images.nagwa.com` / `content.nagwa.com` link
- `findPicture(id) → Promise<{id, kind, asset, previewUrl}>`; throws with the tool's reason (uses `resolveAsset`)
- `addPicture(found, sid, slideId) → Promise<{src, filename, metadata}>`: `add-from-content`, else `uploadPictogramPng`; throws, never a placeholder
- `pictureBytes(src) → Promise<Blob>`: `assetUrl(src)`, `credentials: 'same-origin'`
- `swapPicture(canvas, tex, widgetId, added) → {canvas, tex}`: same id and place in the list, same width settings; file name replaced at that picture's position in `tex` and the override
- `settlePictures(sid, slideId, save) → Promise<g>`: reads back, puts `tex`'s file names into the override by position, and saves again only if they differed
- `pictureChooser(host, onPick)`: input, preview, Use this picture / Cancel

Order on Save: bytes of every picture being replaced → `addPicture` (kept for a retry) → compile + save → `settlePictures` → SHA-256 of each changed file against the added one → message "Changed in this session only: change it in the deck too, or a rebuild brings the old picture back." Undo save: upload the kept bytes (`slide-canvas/upload-image`), `swapPicture` into the backup, save, `settlePictures`. When a slide opens with override names that differ from `tex`'s, use `tex`'s.

- [ ] **Step 1: Write the failing tests:** a valid ID shows its preview and posts nothing; Cancel posts nothing; Save on the middle of three pictures (code order 2, 1, 3) ends with the new bytes in that widget's file, the other two unchanged, and the same names in override and `tex`; unknown ID → reason shown, nothing posted; `add-from-content` refused → nothing saved, no `image_placeholder`; failed compile then Save again → one `add-from-content` call in all; Undo save ends with the original bytes in all three files; second save fails → reopening shows and saves the right picture; two pictures from one ID → only the chosen one changes; wrong bytes after the save → put back, message says so; a picture waiting for Graphic has no Change picture; the log row holds the old and new ID.
- [ ] **Step 2: Run** `node extension-tests/test-change-picture.js extension` → fail. **Step 3: Implement.**
- [ ] **Step 4: Run** with `test-layout-edit.js` → pass.
- [ ] **Step 5: Commit** `feat: change a picture on a layout slide`

### Task 6: Change picture on block and free slides

**Files:** Modify `editBlocks` and `editSlide` in `engine.js`; extend `test-change-picture.js`. Update the two notes that say pictures can't be changed (`engine.js:2739`, `picNote`): adding, deleting and reordering stay blocked.

**Interfaces — consumes:** all of Task 5; `picShape(src)`.

Block slides: keep `widthValue`; if the new picture would stand taller than the old, `widthValue = floor(old * newShape / oldShape)` (shape = width / height). Free slides: the box stays. After the save the canvas is loaded again from the server, so file names are current. Pictures inside table cells: no button.

- [ ] **Step 1: Write the failing tests:** block slide, old shape 2, new shape 1, width 60 → 30; new shape 3 → stays 60; free slide keeps x, y, width, height; both end with the right bytes in the right widget; Undo save restores them; a table-cell picture has no button.
- [ ] **Step 2: Run** → fail. **Step 3: Implement.**
- [ ] **Step 4: Run** `test-change-picture.js`, `test-blocks.js`, `test-arrange.js`, `test-free-move.js`, `test-review.js` → pass.
- [ ] **Step 5: Commit** `feat: change a picture on block and free slides`

### Task 7: Live check and release

- [ ] **Step 1:** Versions, `extension/README.md` text, the three new tests in `run-all.sh` and the README "Checks" block, `node userscript/build.js`.
- [ ] **Step 2:** `bash tools/deck-to-mt/extension-tests/run-all.sh` → 0 failures; `compare-old.sh` → builds identical.
- [ ] **Step 3: Live, in test session 999999000001 only:** change a word, resize, change the middle picture, Undo save. After each, look at the compiled slide; after the undo it must match the first one.
- [ ] **Step 4:** PROCESS-LOG 3.4 row and Activity line, CASE-CHECKLIST row: what was asked, the picture test's findings, what wasn't checked.
- [ ] **Step 5:** Ask Mohamed for the commit / push OK, and whether to delete the test session.
