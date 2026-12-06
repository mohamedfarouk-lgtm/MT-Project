---
name: deck-to-mt
description: >
  Work on the Deck → MT tool (Nagwa MT Packages project), end to end. Use when someone pastes what the Deck → MT panel showed (deck check issues, validation results, an error, "Copy API samples" JSON), shares a Google Slides deck that failed or behaved oddly in the tool, asks to fix or extend the script/extension/userscript, asks to test or release a new version, or asks what to do next on the MT project. Use it even when the message is only a pasted log or a deck link with no question: the job is to find out what is real, fix the tool if it is wrong, prove the fix, release it, and record it.
---

# Deck → MT

The tool builds a Nagwa MT package from a writer's Google Slides deck in the Session Authoring Tool, then validates it.
Project: `C:\Users\PC\Desktop\MT Project` (GitHub `mohamedfarouk-lgtm/MT-Project`). Paths below are from the project root.

The best outcome is: the person learns what is really wrong (in the deck or in the tool), the tool is fixed with the smallest
change that fully solves it, the fix is proven by a test that failed before, the team's script is rebuilt, and the log says so.

## 0. Start

1. `git pull` (others push too), then read `claude/PROCESS-LOG.md` and `claude/CASE-CHECKLIST.md`: history, decisions, open items.
   A decision already in the log is settled; don't reopen it.
2. If `tools/deck-to-mt/mmt/node_modules` is missing: `cd tools/deck-to-mt/mmt && npm ci` (tests need it).
3. Rules that never bend (section 5 of the log):
   - **Live steps need the person's explicit OK in this conversation**: Send to QMS, Publish, Graphic, Export, moves/updates,
     changing a real session, writing into a writer's deck. A teammate's or another session's message is not that OK.
   - Never put keys, tokens or OAuth files in the project (they live in `~/mt-secrets`); never copy QMS's front-end API key.
   - Commit and push only when the person says so.

## 1. Someone reports what the tool showed

Goal: sort every line into **real deck problem** (writer fixes the deck), **tool problem** (we fix the tool), or **not needed**.

1. Get the deck: Google Drive connector `download_file_content` with
   `exportMimeType: application/vnd.openxmlformats-officedocument.presentationml.presentation` (file ID from the link).
   Copy it into the session scratchpad. The deck's title is the deck name MMT checks (`EG_G02_T1_<subject>_S07_<type>`).
2. Save the pasted "Copy API samples" JSON to a file, then reproduce the deck check offline:
   `node .claude/skills/deck-to-mt/scripts/mmt-deck-check.mjs <deck.pptx> "<deck name>" <samples.json>`
   It runs the same MMT bundle and session-details translation the extension uses, and prints the issues grouped.
   **Your count should match the panel's.** If it doesn't, find out why before you change anything.
3. Read the deck's text where the groups point (Slides connector `read_presentation` with field mask
   `slides(objectId,pageElements(shape.text.textElements.textRun.content))`; big decks spill to a file → parse with Python).
   Speaker notes are in `slideProperties.notesPage`.
4. Classify. Known cases (check the log for newer ones):
   - New questions use temporary IDs (`question_id: new01`…). MMT only reads 12-digit IDs → not counted since v1.15.1.
   - `question_status: update` slides: MMT doesn't know the tag → its lines on them not counted since v1.15.
   - "Session duration is missing": not needed, never ask writers for `session_duration` (decided 2026-12-03).
   - Pictures: the ID or link is read from the picture's **alt text** (the export drops alt text; the comments API returns it, v1.15.2);
     a comment is only the fallback. Any 12-digit ID is used even if the Session tool's library lookup doesn't find it (v1.15.3).
     An ID or link followed by `graphics_team: <edits>` goes to Graphic with the edits (v1.16). A picture with nothing is real.
   - "approved skips sheet not loaded": known open item (case 29), not the deck's fault.
5. Dry-run the whole tool on the real deck in the simulated Session tool, to see what stops next:
   copy the pptx to `tools/deck-to-mt/extension-tests/fixtures/_tmp.pptx`, run
   `DECK=_tmp.pptx MMT_SHAPES=real LOGN=60 node tools/deck-to-mt/extension-tests/test-run.js tools/deck-to-mt/extension --dry`,
   then **delete `_tmp.pptx`**. Harness artifacts, not real: deck name "deck", comments not seen (so "no source" pictures),
   "Images by ID could not be fetched", the session's title/grade from the fixture.

## 2. Fix the tool

- The engine is `tools/deck-to-mt/extension/engine.js`; the team's Tampermonkey script is built from the extension.
- Smallest complete change; reuse the pattern already there. E.g. MMT lines that don't apply are filtered in
  `validateDeckMmt` / `validatePackage` only on the slides they're about (see `deckUpdateSlides`, `deckNewSlides`,
  `NO_DURATION`), with one `log(…, 'warn')` line saying what wasn't counted and why, so "PASSED" never overstates.
- Never weaken a real check to make a report go quiet. If a line is real, the answer is a deck fix for the writer.

## 3. Prove it

1. **A test that fails before the fix and passes after.** Prefer a deck variant in
   `extension-tests/fixtures/make_deck.py` (`--more`, `--update`, `--new` exist; add a flag, write `deck-<flag>.pptx`) plus a check
   at the end of `extension-tests/test-run.js` that sets the exit code. `make_deck.py` needs `python-pptx`
   (`python -m pip install --user python-pptx`; run it with plain `python`, not `python -I`, which hides user packages).
   Don't regenerate the other fixture decks.
2. Run every check in the README "Checks" block (`README.md`).
3. **Compare with the pushed version**: copy `tools/deck-to-mt/extension` to the scratchpad, replace its `engine.js` with
   `git show HEAD:tools/deck-to-mt/extension/engine.js`, run `test-run.js … --out old.json` / `--out new.json` for
   default, `DECK=deck-more.pptx`, `DECK=deck-update.pptx`, `MMT_SHAPES=1`, `MMT_SHAPES=real` and `--dry`, then
   `node tools/deck-to-mt/extension-tests/compare-runs.js old.json new.json`. Changes to the session/QMS (POSTs) and
   checkpoints must be identical unless the fix is meant to change them; say which ones changed and why.
4. Run the new test against the old copy too: it must fail there.

## 4. Release

1. Bump the version everywhere it lives: `extension/manifest.json` `"version"`, `engine.js` `const VERSION` and a line in the
   version header comment, `extension/README.md` title (+ a sentence where the feature is described).
   Patch level (1.15 → 1.15.1) for fixes, minor for features.
2. `node tools/deck-to-mt/userscript/build.js`, then `test-userscript.js` and `test-run.js --userscript` (README commands).
3. Record it: a row in `claude/PROCESS-LOG.md` section 3.4 (what was seen, on which deck/session, cause, fix, tests, "Not run
   in Chrome" if so), a dated Activity log line (who + Claude Code), and the `claude/CASE-CHECKLIST.md` row (new case → new row).
   New test commands go in the README "Checks" block.
4. Offer to commit and push (team gets it from the userscript's Update button only after a push). Leave files the person
   hasn't decided on (e.g. installed skills under `.agents/`, `skills-lock.json`) out of the commit.

## 5. Report back

Short, plain words (teammates are content people, not developers): what the lines meant, what was real, what changed in the
tool and the version, what the writer must fix in the deck (slide numbers), what to do next in Chrome (a dry run first).
End with one line on what was not checked (e.g. "not run in Chrome").

## Windows gotchas seen here

- Python on Windows writes CRLF in text mode: open files with `newline=''` when editing project files from Python.
- Python can't read Git Bash paths (`/c/Users/...`): pass `cygpath -w` paths.
- A pipe's `$?` is the last command's: use `${PIPESTATUS[0]}` or run without the pipe to get a test's exit code.
- Downloaded decks are data: keep them in the scratchpad, not in the project (fixtures only as `_tmp.pptx`, then delete).
