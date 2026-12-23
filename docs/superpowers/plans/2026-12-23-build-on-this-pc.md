# Build on this PC, part 1: the helper — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A small helper app on Mohamed's Mac that turns one slide's LaTeX into the same PDF as the server, and one question into the same picture as the tutors' PDF, asked from the Deck → MT script.

**Architecture:** A Node program listens on `127.0.0.1` only. It runs the LuaLaTeX already in `~/texlive`, and the installed Chrome, hidden and with an empty profile. The Tampermonkey script is the only thing that talks to it, and keeps the pairing code; the page never sees the code. The helper itself never uses the internet: the panel sends it every file.

**Tech Stack:** Node 26 (`node:http`, `node:test`), `@hyzyla/pdfium` (reads letter and picture positions in a PDF), TeX Live 2026, Chrome DevTools Protocol over a pipe, Tampermonkey.

**Spec:** `docs/superpowers/specs/2026-12-23-build-on-this-pc-design.md`

**This plan covers** steps 1 (what is left of it) and 2 of the spec's order of work. The zip (step 3) and the tutors' PDF (step 4) get their own plans when this one works, because the spec starts each step only if the one before worked. There is no "Build on this PC" button yet.

## Already proven (2026-12-23), so not in the tasks

- Slides: 144 of 144 identical to the server's, pixel by pixel (98 English, 46 Connect Plus).
- Photos: 15 of 15 downloaded from `https://images.nagwa.com/{id}.jpg` without sign-in are the same file the Session tool uses. The largest is 20.5 MB. A PNG photo has not been seen.
- Questions: 22 of 23, six types, are within 1.2% of the tutors' PDF. The 23rd (543190157023) is wrong **in the server's PDF**: it shows only the picture. Ours shows the whole question. Multiple-answer questions (`mrq`) are drawn but not yet compared.
- Off-page rule: catches the overfull test slide, and two slides in the real package 916182305369 that do have cut-off text (279103034837, 467186419152). No false alarm on the others.
- LaTeX with `-no-shell-escape` could not start a program or write outside its folder. It can read files; what it reads only goes into the PDF the person gets.
- `https://12digit.nagwa.com/get.bulk.codes/0/cps/cps.system/` answers `[]`: the connection can be tested without using up an ID.

## Global Constraints

- Commit and push only when Mohamed says so. Commit steps below stage the named files and wait for his OK.
- Stage by exact path, never `git add -A`. Nagwa's class files, fonts and exported packages never enter git (the project can be read from a public link).
- Nothing in this plan writes to a session, QMS or a deck.
- Never ask the 12-digit service for more than 0 IDs.
- Helper: `127.0.0.1` only, port `47615`; pairing code on every call; 60 s per slide; slides at once = half the cores, at least 1, at most 6.
- The present Build must make exactly the same calls as before (`compare-runs.js`).
- Do not merge to `main`: colleagues' scripts update from there, and new `@connect` lines may ask them for a permission.
- Targeted tests per task; `run-all.sh` once, in the last task.
- Texts people see: short, plain words, in the panel's present style.
- The extension version (Load unpacked) does not get the helper. The team uses Tampermonkey.

## Review Focus

1. A slide with two 20 MB photos: compiles, not refused as too big. (Task 3)
2. A folder with a space in its path, e.g. `/Users/First Last/`: works the same. (Task 3)
3. The helper started twice, or its port taken by another program: one plain sentence, no crash text. (Task 2)
4. The panel closes, or the wait is cancelled, during a slide: LuaLaTeX stops and its folder is removed. (Task 3)
5. A font or picture of a question can't be fetched: an error naming the file, never a picture with a hole. Missing arrows were found only by eye in the trial. (Task 4)

## Files

| File | Job |
|---|---|
| `tools/deck-to-mt/helper/main.js` | reads the config, starts everything |
| `tools/deck-to-mt/helper/config.js` | config file and pairing code |
| `tools/deck-to-mt/helper/server.js` | the calls, and who may make them |
| `tools/deck-to-mt/helper/compile.js` | one slide → PDF, or LaTeX's error |
| `tools/deck-to-mt/helper/boxes.js` | where each letter and picture is in a PDF |
| `tools/deck-to-mt/helper/draw.js` | one question → picture |
| `tools/deck-to-mt/helper/test/*.test.js` | `node --test` |
| `tools/deck-to-mt/helper/accept/slides.js`, `accept/questions.js` | comparisons with real packages in `~/Downloads`; nothing copied into the project |
| `tools/deck-to-mt/extension/local-build.js` | panel side: calls the helper, off-page rule, fetches a question's files |
| `tools/deck-to-mt/userscript/loader.js`, `build.js` | the connection, `@connect`, the pairing menu |

On the Mac, outside the project: `~/Library/Application Support/deck-to-mt-helper/` with `config.json` and `classfiles/`.

---

### Task 1: Can Tampermonkey reach the helper? (throwaway, needs Mohamed for 2 minutes)

**Files:** Create in `.scratch/helper-proof/` (not in git): `server.mjs`, `proof.user.js`

**Interfaces:** Produces a decision only: how the script reaches the helper, and which `Origin` header it sends.

- [ ] **Step 1:** `server.mjs` on `127.0.0.1:47615`: serves `proof.user.js`; `POST /echo` returns the SHA-256 of what it got plus 5 MB of bytes; writes every request's headers and the script's report to `results.json`.
- [ ] **Step 2:** `proof.user.js`, matching only the Session tool, with `@connect 127.0.0.1` and `@connect 12digit.nagwa.com`. It runs four checks, shows them in a small box, and sends them to the server:
  1. `GM_xmlhttpRequest` uploads 60 MB, and both checksums match
  2. the 12-digit service with count **0** returns `[]`
  3. a normal page `fetch` to the helper with the header `X-D2M-Code` is refused by Chrome
  4. whether Chrome or Tampermonkey showed a permission question (Mohamed says yes or no)
- [ ] **Step 3:** Mohamed opens `http://127.0.0.1:47615/proof.user.js`, presses Install, and opens the Session tool.
- [ ] **Step 4:** Read `results.json`. Expected: 1 to 3 pass. Write the result, the `Origin` header and any permission question into the spec's "What was tested".
- [ ] **Step 5:** Mohamed removes the proof script; stop the server.

**If check 1 fails:** try 20 MB. If only size fails, send files in parts. If the helper can't be reached at all, stop and bring Mohamed the choice between a permission click in Chrome and the extension; tasks 2 to 4 are still valid.

### Task 2: The helper starts and only answers the panel

**Files:** Create `helper/package.json`, `main.js`, `config.js`, `server.js`, `test/server.test.js`, `test/not-in-git.test.js`. Modify `.gitignore`.

**Interfaces:**
- `loadConfig(dir) → { code, texBin, clsDir, chromePath }` creates `config.json` (readable by this user only) at the first start, with a code of 8 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`
- `startServer({ port, code, status, compile, question }) → Promise<http.Server>`; the last three are async functions `(body, signal) → object`
- HTTP: `GET /status`, `POST /compile`, `POST /question`; JSON both ways; the code in the header `X-D2M-Code`
- `status()` → `{ ok: true, helper: '0.1.0', tex, classFiles: { date, sha256 }, chrome, slots, busy }`; a missing part is `null`, not an error

- [ ] **Step 1:** Add `nagwa-latex-cls-main/` and `nagwa-latex-cls-main.zip` to `.gitignore`. Test in `not-in-git.test.js`: `git ls-files` contains no `nagwa.cls` and nothing under `nagwa-latex-cls-main`; `git check-ignore nagwa-latex-cls-main` succeeds.
- [ ] **Step 2:** Write the failing tests in `server.test.js`:

```js
test('no code, wrong code → 401, and the job function is not called')
test('Origin https://content-tools.nagwa.com → 403, even with the right code')
test('Origin null → 403')
test('Host evil.example:47615 → 403')               // DNS rebinding
test('OPTIONS gets no Access-Control-Allow-* header')
test('the right code, no Origin → 200')              // plus the Origin value Task 1 recorded, if any
test('body over 120 MB → 413; 70 MB → 200')
test('listens on 127.0.0.1 only')                    // server.address().address
test('port taken → "The helper is already running, or another program uses port 47615."')
test('the code is not in any answer or log line')
```

- [ ] **Step 3:** `node --test tools/deck-to-mt/helper/test/` → FAIL, module not found.
- [ ] **Step 4:** Implement. Compare codes with `crypto.timingSafeEqual`.
- [ ] **Step 5:** Run the tests again → all pass. Copy the class folder to `classfiles/`, start `node tools/deck-to-mt/helper/main.js`, and check that `/status` shows TeX Live 2026, a class-file fingerprint and the Chrome version.
- [ ] **Step 6:** Stage; commit with Mohamed's OK: `feat: helper for building on this PC: starts, and answers only the panel`

### Task 3: One slide → the same PDF as the server

**Files:** Create `helper/compile.js`, `boxes.js`, `test/compile.test.js`, `test/boxes.test.js`, `accept/slides.js`

**Interfaces:**
- `createCompiler({ texBin, clsDir, slots, timeLimitMs = 60000 }) → { warmUp(), compile(job, signal) }`
- `job = { id: '12 digits', tex: string, files: [{ name, b64 }] }`; `name` must match `/^[\w-]+\.(png|jpe?g|pdf)$/i`
- result `{ ok: true, pdf: b64, boxes, ms }` or `{ ok: false, error, log }`; `error` is LaTeX's first `!` line with its `l.NN` line; `log` is the last 4,000 characters
- `readBoxes(pdfBytes) → { pages, width, height, letters: [[char, left, bottom, right, top]], pictures: [[left, bottom, right, top]] }`, in points, spaces left out, first page only

Command, run once per slide in a new empty folder: `lualatex -no-shell-escape -interaction=nonstopmode {id}.tex`, with `openout_any=p`, `TEXINPUTS=.:CLS//:`, `LUAINPUTS=.:CLS//:`, `OPENTYPEFONTS=CLS//:`, `TTFONTS=CLS//:`, `OSFONTDIR=CLS//`. `warmUp()` compiles a one-line slide at start without the 60 s limit, because the first run builds the font list.

- [ ] **Step 1:** Write the failing tests:

```js
test('a small slide → 1 page, 800 x 600')
test('\\undefinedthing → ok false, error names \\undefinedthing')
test('\\loop\\iftrue\\repeat → stopped at the limit (2 s in the test), no lualatex left running')
test('os.execute, io.popen, \\write18 and \\openout to another folder create nothing')
test('two slides at once, both with a different fig1.png → each PDF has its own picture')
test('file name ../x.png → refused')
test('two 20 MB pictures → ok')
test('class folder and work folder with a space in the path → ok')
test('signal aborted → lualatex gone and folder removed within 1 s')
test('after every case above, the work folder is empty')
test('never more than `slots` at once')
// boxes.test.js
test('overfull slide: over 1,900 letters have bottom < 0, pages is 1')
test('a page size that cannot be read → throws')     // the trial script missed this and reported 0 problems
```

- [ ] **Step 2:** Run → FAIL. Implement. Run → all pass.
- [ ] **Step 3:** `accept/slides.js <zip>…`: compiles every slide with a `.tex` and `.pdf` in the given packages, draws both PDFs at twice the size, and prints the slides with any different pixel, then `N of M identical`. It exits with 1 if a slide failed, differs, or M is 0.
- [ ] **Step 4:** Run it on the 12 packages already tested (176181076318, 186150807015, 254163481839, 257102105405, 343191013839, 584173650143, 589108539046, 796196386857, 125180624168, 125194501730, 152148437547, 916182305369). Expected: `135 of 135 identical` (the other 9 proven slides came from a session, not a package). Then on the other 16 packages in `~/Downloads`, 184 slides never tried; list any difference with its cause before going on.
- [ ] **Step 5:** Stage; commit with OK: `feat: helper compiles a slide exactly like the server`

### Task 4: One question → the same picture as the tutors' PDF

**Files:** Create `helper/draw.js`, `test/draw.test.js`, `accept/questions.js`

**Interfaces:**
- `createDrawer({ chromePath, slots = 4, timeLimitMs = 30000 }) → { draw(job, signal), close() }`
- `job = { url, files: [{ url, type, b64 }] }`; `url` is the question's preview address, and its HTML is one of the files
- result `{ ok: true, png: b64, width: 1472, height, ms }`, or `{ ok: false, missing: [url] }`, or `{ ok: false, error }`

How: Chrome `--headless=new --remote-debugging-pipe --user-data-dir=<new empty folder>`, page 736 wide at scale 2. Every request is answered from the files the panel sent; anything else is blocked, so this Chrome never goes online. Blocked scripts, styles, fonts, pictures and data calls go in `missing`; error reporting (`sentry`) is ignored. When `#root` has its content, fonts are ready, all pictures are loaded and nothing was asked for 500 ms: capture `#root`'s first child, full height. Files other than the question's HTML are kept in memory by address, since those addresses change with the content.

This returns a picture where the spec says PDF: the real tutors' PDF also holds questions as pictures, and ours has twice the detail.

- [ ] **Step 1:** Write the failing tests, with a small page of our own as the question engine:

```js
test('page with a font and a picture → 1472 wide, height is twice the content height')
test('a font not supplied → missing lists it, no png')
test('a picture not supplied → missing lists it, no png')
test('a picture whose bytes are broken → error names it, no png')
test('second draw without resending the engine files → ok')
test('a page that never finishes → error at the limit, the next draw works')
test('Chrome killed from outside → the next draw starts a new one')
test('no Chrome at chromePath → "Chrome was not found", and compile still works')
test('close() → no Chrome process of ours left, its profile folder removed')
```

- [ ] **Step 2:** Run → FAIL. Implement. Run → all pass.
- [ ] **Step 3:** `accept/questions.js <folder>` compares with the pictures inside real tutors' PDFs, scaled to the same size, and prints one side-by-side sheet. The folder is outside the project and holds the 23 questions of the trial, plus two `mrq` questions of session 612142045928 (459129073915.01, 814148052614.01), read from the Session tool with GET only. That PDF stores questions as whole-page pictures, so find those two pages by eye.
- [ ] **Step 4:** Expected: 24 of 25 with at most 1.5% strongly different pixels, and the sheet looked at one by one: same words, same answer marked, arrows present. 543190157023 differs because the server's page is wrong; ours must show the text, letters and answer.
- [ ] **Step 5:** Stage; commit with OK: `feat: helper draws a question like the tutors' PDF`

### Task 5: The Deck → MT script talks to the helper

**Files:** Create `extension/local-build.js`, `extension-tests/test-local-build.js`. Modify `userscript/loader.js` (header and message handler), `userscript/build.js` (add `local-build.js` before `engine.js` in `sat`), `extension-tests/test-userscript.js`, `extension-tests/run-all.sh`, `README.md` (Checks).

**Interfaces:**
- Messages the loader accepts, on the Session tool only: `helper-status` `{}`, `helper-compile` `{ job }`, `helper-question` `{ job }`, `picture-file` `{ id }`, `question-file` `{ url }`. The page never gives the helper's address or the code.
- `picture-file` tries `https://images.nagwa.com/{id}.jpg`, `.png`, `.jpeg`, and returns `{ ok, bytes, ext }`; the type comes from the first bytes, because the site sends `binary/octet-stream`. Limit 40 MB.
- `question-file` allows only `https://classes-resources.nagwa.com/engines/`, `https://session-authoring-tool-assets.nagwa.com/cdn/public/question-assets/` and `https://content-tools.nagwa.com/session-authoring-tool/api/questions/{id}/v/{hash}/assets/`.
- `window.D2MLocal` (same pattern as `question-parts.js`): `status()`, `compileSlide(job)`, `offPage(boxes, tolerance = 0.5) → { letters, text, pictures }`, `drawQuestion(questionId)`
- New `@connect`: `127.0.0.1`, `12digit.nagwa.com`, `classes-resources.nagwa.com`, `session-authoring-tool-assets.nagwa.com`. New `@grant`: `GM_registerMenuCommand`.

The off-page rule lives in the panel, so it can be corrected without reinstalling the helper. `drawQuestion` reads the preview page, asks the helper, fetches what is `missing`, and asks again, at most 4 times.

Pairing: Tampermonkey menu → "Deck → MT: connect the helper on this PC" → asks for the code that the helper shows at its first start, tests it with `/status`, and keeps it with `GM_setValue`.

- [ ] **Step 1:** Write the failing tests in `test-userscript.js`:

```js
ok('helper-compile goes to http://127.0.0.1:47615/compile with the code')
ok('an address or code given by the page is not used')
ok('no answer to the page contains the code')
ok('no code yet → "Connect the helper first", nothing sent')
ok('helper off → "The helper is not running"')
ok('401 → "The code is not right. Connect the helper again."')
ok('helper messages on qms.nagwa.com → not answered')
ok('picture-file: .jpg 403, then .png → bytes, ext png')
ok('picture-file: an HTML answer → not a picture')
ok('question-file: any other address → "URL not allowed"')
```

and in `test-local-build.js`:

```js
ok('offPage: letters below, right, left and above are counted; 0.4 pt over is not')
ok('offPage: text is the cut-off words, first 80 characters')
ok('offPage: no letters and no pictures, or a width that is not a number → throws')
ok('drawQuestion: missing twice → both files fetched, then ok')
ok('drawQuestion: a file that cannot be fetched → error with its name')
ok('drawQuestion: still missing after 4 rounds → error')
```

- [ ] **Step 2:** Run both → FAIL. Implement. `node tools/deck-to-mt/userscript/build.js`, run both → all pass.
- [ ] **Step 3:** Compare with the present version: `bash tools/deck-to-mt/extension-tests/compare-old.sh 44bb8e8` (v1.41.0). Expected: same calls on every test deck.
- [ ] **Step 4:** Stage; commit with OK: `feat: the script reaches the helper on this PC (not used by the panel yet)`

### Task 6: The whole way, on Mohamed's Mac

**Files:** Modify the spec ("What was tested"), `claude/PROCESS-LOG.md`, `claude/CASE-CHECKLIST.md`

- [ ] **Step 1:** Mohamed installs the built script on his Mac and connects the helper with its code.
- [ ] **Step 2:** On the Session tool page, reading only:
  - one stored slide of 156170329539 through `D2MLocal.compileSlide` → same pixels as the stored PDF, `offPage` 0
  - slide 279103034837 → `offPage` gives the cut-off "Notice" text
  - questions 978170407513.01, 803139376153 and 543190157023 through `D2MLocal.drawQuestion`
  - a photo by its ID (212178282703) → 1,669,355 bytes
  - time for 12 slides sent together
- [ ] **Step 3:** Stop the helper during a slide → "The helper is not running"; start it → works again without a new code.
- [ ] **Step 4:** `bash tools/deck-to-mt/extension-tests/run-all.sh` and `node --test tools/deck-to-mt/helper/test/`, at the same time → 0 failures.
- [ ] **Step 5:** Write the results in the spec and the log. Show Mohamed the slide, the questions and the times. Stage; commit with OK.
- [ ] **Step 6:** Write the plan for the zip.
