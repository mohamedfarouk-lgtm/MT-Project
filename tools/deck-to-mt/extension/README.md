# Deck → MT — Chrome extension (v1.9)

Replaces the Deck → MT bookmark (v1.8). Same engine, same stops for your OK before every live step, same rule: it only uses **your own sign-in** to the Nagwa tools and Google — no API keys, nothing stored.

## Install (each person, once)
1. Chrome → `chrome://extensions` → turn on **Developer mode** (top right).
2. **Load unpacked** → choose this `extension` folder.
3. Pin it: puzzle icon → pin **Deck → MT**.

**Update to a new version:** replace the folder's files, then press the ↻ (reload) button on the extension's card in `chrome://extensions`, and reload the Session tool tab.
(Automatic updates need the extension published privately to the Nagwa Google Workspace through the Chrome Web Store — a Workspace admin can do that later.)

## Use
Since v1.9.6 the extension works on the **beta** tools: https://beta-content-tools.nagwa.com/session-authoring-tool/ (sign in there; the beta Questions tool is used for new questions).
- **Session Authoring Tool** (beta) tab → click the extension icon → the panel opens (same as the bookmark). Paste the deck link → **Read deck** (tick **Dry run** first to check without changing anything).
- **QMS job page** → click the extension icon → it ticks every question; you press **Publish**.
- **Validate an MT zip…** (in the panel) → choose any exported `{id}_mt.zip` → shows the issues with the quality team's rules, marks the auto-fixable ones, and offers a CSV.
- Clicking the icon anywhere else opens the Session Authoring Tool.

## What's new in v1.10
- **New look:** soft colours, follows your system's dark mode, collapsible (▾), calmer status messages.
- **Retry:** when a step fails, the panel shows the error with **Retry** and **Stop**. Fix the problem (for example publish the questions in QMS), press Retry, and the run continues from that step. Each step checks first, so nothing is added twice. Sending questions to QMS is never repeated automatically.
- **New question IDs go back into the deck:** after the questions are sent to QMS, the extension checks where each temporary ID is in the deck, shows it at a checkpoint, writes the real IDs, then re-reads the deck to confirm. Needs the **Deck writer** set up once (`../deck-writer/README.md`). The IDs are also remembered in the browser, so reading the deck again never creates the questions a second time.
- **Previews:** “Preview all slides” at the Export checkpoint opens the whole session like a PDF (pages, page counter, zoom), from the title slide to the Thank You slide. Questions show their content: the rendered question from QMS when the Questions update tool provides it, otherwise the question text from the deck (stem, lettered choices with the correct one marked, answer). The title, contents and thank-you pages are drawn in the same style (the tool makes the real ones at Export). After Export, “Preview the whole session (PDF)” opens the exported PDF.

## What's new in v1.9 (vs bookmark v1.8)
- Decks shared **only inside Nagwa** now work: the extension downloads the deck with the Google account signed in to Chrome (case 37). Public decks still work as before.
- After **Export**, the MT package is downloaded and **validated automatically** (`mtvalidate.js`, identical to the Python validator on 61 test packages).
- Not yet: the API checks (season, section API, Rule 40/60, question API) show as "not checked" until the adapter to the signed-in tools is written; picture comments are still read through the comments API (runs as Farouk, so his account must be able to open the deck — any deck shared inside Nagwa is fine).

## Files
| File | Role |
|---|---|
| `manifest.json` | Extension definition (Manifest V3). Permissions: run on the toolbar click, Nagwa tools, Google Docs (deck export only) |
| `background.js` | Toolbar click → opens the panel; downloads the deck export with your Google sign-in (only `docs.google.com/presentation/d/<id>/export/pptx` is allowed) |
| `bridge.js` | Passes deck downloads from the background to the page |
| `engine.js` | The Deck → MT engine (was `deck2mt.js` v1.8), runs in the page |
| `mtvalidate.js` | MT validator (JS port of `tools/mt-validation/`); tested by `../mtvalidate-tests/run-tests.ps1` |
