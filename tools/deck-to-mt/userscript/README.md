# Deck → MT for the team (Tampermonkey)

The same tool as the Chrome extension, installed once from a link. Updates come from GitHub: no files to download.

## Install (once, about 2 minutes)
1. In Chrome, add **Tampermonkey** from the Chrome Web Store: https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo
2. Let Tampermonkey run scripts: open `chrome://extensions`, find Tampermonkey → **Details** → turn on **Allow User Scripts**.
   (On older Chrome versions there is no such switch: turn on **Developer mode** at the top right of `chrome://extensions` instead.)
3. Open the install link and press **Install**:
   **https://raw.githubusercontent.com/mohamedfarouk-lgtm/MT-Project/main/tools/deck-to-mt/userscript/deck-to-mt.user.js**
4. If Tampermonkey ever asks to allow access to `docs.google.com`, `googleusercontent.com` or `script.google.com`, choose **Always allow domain** (these are the deck download and the Deck writer).

If you used the Deck → MT Chrome extension before, remove it or leave it alone: they don't clash, but use one of them.

## Use

For two to five decks, open **Batch**. Follow the [batch guide](../../../README.md#build-several-decks) to check drafts, build selected sessions, resume after Graphic and download the report.

- Open the **Session Authoring Tool** (content-tools.nagwa.com/session-authoring-tool/; since v1.24 the live tool, not beta: Sessions built on beta stay on beta (each site keeps its own drafts); build them again on live to have them there.) A **Deck → MT** button is at the bottom right: press it to open the panel.
- **Continue…** (v1.25) → the sessions you built in this browser and didn't export, with where each stopped → pick one: it goes on with the same deck and does only what is missing (you still OK every step). A session that stopped waiting for Graphic (v1.28): when Graphic is done, Continue fetches the pictures, recompiles their slides and goes on to Export. A Build of the same deck does the same on any computer.
- **Clear draft…** (v1.25) → type or keep the session ID → **Look up** shows the draft (items, state, who changed it last; warns if it was exported or someone else changed it) → type the last 4 digits → the draft is cleared, as the Session tool's Clear Draft does. It can't be undone. Questions in QMS, exported packages and the remembered question IDs are kept, so a rebuild creates nothing twice. **Reload the tab** before building again; Deck → MT then checks the draft stayed gone and fills in the deck link.
- On a **QMS job page** the button is **Deck → MT: tick all questions** (it ticks every question; you press Publish yourself).
- **Moves (Full Curriculum) and updates are published for you when you choose “publish it for me”**: a QMS tab opens in the background on that job, presses Publish only on the questions the tool sent, checks them and closes. Be signed in to QMS in Chrome. If anything goes wrong, the panel asks you to publish it yourself.
- The deck only needs to be shared inside Nagwa or with you: your own Google sign-in is used. With several Google accounts in Chrome, each one is tried.

## Updates
- When a newer version is on GitHub, a yellow **⬆ Update to vX** button appears (next to the Deck → MT button and in the panel header).
  Press it, press **Update** in the Tampermonkey tab that opens, then reload the Session tool tab.
- Tampermonkey also checks by itself about once a day.

## For Farouk: releasing a new version
The script is built from the extension's files (one source for both):
```
# 1. change the extension files, bump "version" in extension/manifest.json (e.g. 1.14 → 1.15)
node tools/deck-to-mt/userscript/build.js           # writes deck-to-mt.user.js + deck-to-mt.meta.js
node tools/deck-to-mt/extension-tests/test-userscript.js tools/deck-to-mt/userscript/deck-to-mt.user.js
node tools/deck-to-mt/extension-tests/test-run.js --userscript tools/deck-to-mt/userscript/deck-to-mt.user.js
# 2. commit and push to main: members see "Update" (GitHub may take up to 5 minutes to serve the new file)
```
Never edit `deck-to-mt.user.js` by hand: edit `loader.js` (the Tampermonkey part) or the extension files, then build.

## How it works
| File | What |
|---|---|
| `loader.js` | The Tampermonkey part: the button, the update check, what the extension's `background.js` + `bridge.js` do (deck download and Deck writer calls with your Google sign-in, same limits), and publishing a move/update job in a QMS tab when asked from the panel |
| `build.js` | Puts `loader.js` + the extension's `mmt-validate.js`, `mtvalidate.js`, `engine.js` into one file |
| `deck-to-mt.user.js` | The built script (what members install) |
| `deck-to-mt.meta.js` | Only its header, for update checks |

The engine runs in the page itself (as with the extension): pressing the button adds it to the page. It needs the page because it watches the Questions tool's requests.

**The GitHub repo is public**, which is why the install link works without signing in. The script has no keys or passwords, but anyone could read it.
