# Deck → MT — Edit log (Apps Script)

Records what people change in the **Check & edit slides** window (v1.19), one row per change, in one shared Google
Sheet. The rows show where the script builds slides that people then fix, so the build can learn (step 4 suggests rules
from them, and nothing goes into the script without approval).

- Runs **as the Sheet's owner** ("Execute as: Me"), for **Anyone within Nagwa**. People using the window need no access to
  the Sheet, and the web app can do one thing only: add rows to the `Edits` tab of that Sheet.
- The **User** column comes from the person's Google sign-in, not from the request.
- Text that would start a formula (`=`, `+`, `-`, `@`) is stored as text.
- The extension and the Tampermonkey script send only rows of 11 short texts (at most 100 rows a call, 2000 characters a cell).

Columns: Time · User · Version · Session · Slide · Slide title · Grade · Subject · Layout (cards / one-column) ·
Change (moved, resized, layer, locked, unlocked, text, format, added, deleted, put back) · Item (e.g. `picture fig1.png`,
`card`, `text “the C___t”`) · Before · After. Text and format changes are shown as the slide code, so a colour or bold
change is visible (`\textcolor{Blue}{…}`).

## Set up (once for the team, ~5 minutes)
1. Make a Google Sheet for the log (for example "Deck → MT Edit log"). Share it with the people who will read it.
   Copy its ID (the long part of its link between `/d/` and `/edit`).
2. Go to https://script.google.com → **New project**, name it `Deck → MT Edit log`.
3. Paste `Code.gs`. Project Settings → tick **Show "appsscript.json"**, paste `appsscript.json`.
4. Project Settings → **Script properties** → add `SHEET_ID` = the Sheet's ID.
5. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone within Nagwa** → Deploy, and allow it.
6. Copy the web app URL (ends with `/exec`) and put it in `extension/engine.js` (`const EDIT_LOG_URL = '…'`), or set it
   per browser: `localStorage.setItem('d2m-log-url', '<url>')` in the Session tool tab.

Until it is set up, changes are kept in each browser (up to 2000 rows) and sent the next time a slide is saved once the
URL is there.

## Check
```
node tools/deck-to-mt/edit-log/test-log.js tools/deck-to-mt/edit-log/Code.gs
```
