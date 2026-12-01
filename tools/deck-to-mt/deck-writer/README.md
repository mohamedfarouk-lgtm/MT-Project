# Deck → MT — Deck writer (Apps Script)

Lets the extension put the **real QMS question IDs back into the deck** after the new questions are sent to QMS
(`question_id: new3` → `question_id: 123456789012`; multi-part `new3.1` → `123456789012.1`).

- Runs **as the person using it** ("Execute as: User accessing the web app"), so it can only edit decks that person can edit.
- Changes **only** `question_id:` lines whose value is exactly one of the temporary IDs it is given. Nothing else in the deck.
- The extension first asks it for a **dry check** (where each ID is), shows that at a checkpoint, and only writes after Continue; then it re-reads the deck to confirm.

## Set up (once for the team, ~5 minutes)
1. Go to https://script.google.com → **New project**, name it `Deck → MT Deck writer`.
2. Paste `Code.gs` into the editor. Project Settings → tick **Show "appsscript.json"**, paste `appsscript.json`.
3. **Deploy → New deployment → Web app**: Execute as **User accessing the web app**, Who has access **Anyone within Nagwa** → Deploy.
4. Copy the web app URL (ends with `/exec`).
5. Either put it in `extension/engine.js` (`const DECK_WRITER_URL = '…'`) so everyone gets it, or each person presses **Set up the Deck writer…** in the panel once and pastes it.

## First use (each person, once)
The first time, the extension opens the URL in a tab: choose your Nagwa account and press **Allow**, close the tab, press **Retry** in the panel.
