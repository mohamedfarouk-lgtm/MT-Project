# Deck → MT — Graphics notify (Apps Script)

Posts in the team's **Google Chat space** when the Graphics team finishes items of a session someone built with Deck → MT
(v1.34). Example message:

> **Graphics: 2 item(s) done** for EG_G06_T2_English_S02_Regular (session 589108539046)
> • Slide picture image 903123130193: Done
> • Question 163126794746: Pictogram Done
> 5 of 7 done.
> Built by Mohamed Abdelaziz (mohamed.abdelaziz@nagwa.com)

When the last one is done the message says **All N done. Press Continue in Deck → MT to go on.** and the session is no
longer watched.

How it works:
- Each **Build** (or Continue) in Deck → MT registers its session here: the deck's name (= the Session Tag in the Graphics
  sheets) and the session ID. The person comes from their **Google sign-in**, not from the request. A later Build by someone
  else moves the session to them. What is already done when it is registered is not announced.
- Every **30 minutes** it reads the two Graphics sheets (**read only**): *MT Generation Session Figures* (Original, Edited)
  and *QMS Graphics Workflow* (Languages, Mathematics, Science, Business Administration, Social Sciences), and posts one
  message per session with rows that turned **Done** or **Pictogram Done** since the last look.
- Its permission is the full `spreadsheets` scope because Apps Script's `SpreadsheetApp.openById` refuses to run with the read-only one
  (“Specified permissions are not sufficient…”, seen 2026-12-17: no session was registered); the code still only reads.
  After changing `appsscript.json`: run **testMessage** once and allow, then Deploy → Manage deployments → edit → New version.
- Watches end after 60 days. It can do nothing else: no writing to any sheet, and the only thing the web app accepts is
  a session tag and a 12-digit session ID.
- The message names the person; it does not @mention them (a webhook can only @mention by a numeric user ID). Everyone in
  the space gets the space's usual notification.

## Set up (once for the team, ~10 minutes)
1. **Chat space**: create a space (e.g. "Deck → MT Graphics") and add the team. In the space: its name → **Apps &
   integrations** → **Add webhooks** → name `Graphics notify` → **Save** → copy the webhook URL. Keep it private: anyone
   with it can post in the space. Never put it in the project files.
2. Go to https://script.google.com → **New project**, name it `Deck → MT Graphics notify`. Do this with an account that can
   **open both Graphics sheets**: the script reads them as that account.
3. Paste `Code.gs`. Project Settings → tick **Show "appsscript.json"**, paste `appsscript.json`.
4. Project Settings → **Script properties** → add `CHAT_WEBHOOK` = the webhook URL.
5. In the editor pick **testMessage** → **Run** → allow it. "Deck → MT Graphics notify is connected to this space." should
   appear in the space.
6. Pick **setup** → **Run**: this makes the 30-minute timer (running it again doesn't make a second one).
7. **Deploy → New deployment → Web app**: Execute as **Me**, Who has access **Anyone within Nagwa** → Deploy.
8. Copy the web app URL (ends with `/exec`) and put it in `extension/engine.js` (`const GFX_NOTIFY_URL = '…'`) for the whole
   team, or set it per browser: `localStorage.setItem('d2m-gfx-notify-url', '<url>')` in the Session tool tab.

The first time each person builds, the panel may say **Graphics notify needs your permission once**: open the link, allow,
then Build or Continue again.

Test: `node test-notify.js Code.gs` (mocked sheets and webhook; also in `extension-tests/run-all.sh`).
