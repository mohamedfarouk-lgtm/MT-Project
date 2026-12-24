# Deck → MT: set up “Build on this PC” (Mac)

With this set up, your Mac makes the MT package and the tutors' PDF itself, without waiting for the Session tool's build or Export.

**You need:** a Mac with Google Chrome, the Deck → MT script in Tampermonkey, and 5 GB of free space (2.5 GB after you delete the download). You don't need an administrator password. Windows: not ready yet.

## Set it up (once)

1. **Update the script.** In the Deck → MT panel press **Update** (version 1.45.0 or later), then refresh the Session tool tab.
2. **Download the helper** from Nagwa's Drive: @@LINK@@
   Drive says it can't scan a file this big for viruses. Press **Download anyway**. The file is `deck-to-mt-helper-mac.tgz`, about 400 MB. Don't open it. If your Mac opened it by itself, that's fine: the line in step 4 works for both.
3. **Open Terminal:** press ⌘ + Space, type `Terminal`, press Enter.
4. **Copy this whole line, paste it in Terminal and press Enter:**

   ```
   cd ~/Downloads && { [ -d deck-to-mt-helper-mac ] || tar -xf deck-to-mt-helper-mac.t*; } && bash deck-to-mt-helper-mac/install.sh
   ```

   If your Mac asks whether Terminal may use the Downloads folder, press **Allow**. If it says that a background item was added, that is the helper: leave it on.
5. **Wait for DONE.** Under it is **your code**, 8 letters and numbers. The code is only for your Mac: don't share it.
6. **Connect the script.** In Chrome, on the Session tool page: click the Tampermonkey icon → **Deck → MT: connect the helper on this PC** → type the code → OK.

You can now delete the two `deck-to-mt-helper-mac` items in Downloads. The helper starts by itself whenever you sign in to your Mac.

## Before you build a session that already has a package

Each slide has an ID, and the IDs are kept in the browser of whoever built the session. If somebody else built it, **ask them for its `_mt.zip` first**. In the single-deck panel press **Build on this PC**, then **Use the IDs of an earlier zip…** and choose it. If you take new IDs instead, there are two different packages for the same session.

## Use it

- **One deck:** check the deck, then **Build on this PC**. Look through the slides and the tutors' PDF, then save both files.
- **2 to 5 decks:** **Batch** → paste the links → **Check all** → **Build all on this PC** → look through the PDFs → **Save all**.
- If it asks to take new IDs, check the number first. They can't be given back.
- **To correct a slide,** press **Edit slides** after the build, change it and press **Save & compile**. When you close the window, the package and the tutors' PDF are made again. Then correct the deck too: the window lists what you changed. Your edits are kept only in your browser, so a colleague who builds the same deck doesn't have them.
- **To correct a question,** pick it in the same window, change it and press **Save**. Sign in to QMS in the same Chrome. Then press **Send to QMS** and **Publish for me** on top. It changes the question in every session that uses it. The package and the tutors' PDF can't be saved until it is published, or until you press **Drop**.

## If something is wrong

| What you see | What to do |
|---|---|
| NOT INSTALLED: … | Do what the line says, then paste the line from step 4 again. |
| The helper is not running on this PC | Paste the **check** line below. If it says PROBLEM, paste the **restart** line. |
| The code is not right | Paste the **code** line below, then connect again (step 6). |
| Tampermonkey asks about 127.0.0.1 | That is your own Mac. Press **Always allow domain**. |
| Anything else | Send Mohamed a picture of the message. |

```
bash ~/Library/Application\ Support/deck-to-mt-helper/app/helper.sh check
bash ~/Library/Application\ Support/deck-to-mt-helper/app/helper.sh code
bash ~/Library/Application\ Support/deck-to-mt-helper/app/helper.sh restart
```

**A new version of the helper:** download it and do steps 3 to 5 again. Your code stays the same.

**Take it off your Mac:** `bash ~/Library/Application\ Support/deck-to-mt-helper/app/helper.sh remove`

The helper answers only programs on your own Mac that have your code, and nothing you build is sent anywhere else by it. The installer removes macOS's “from the internet” mark from the helper's own files, because they don't have Apple's paid stamp; it changes nothing else on your Mac.
