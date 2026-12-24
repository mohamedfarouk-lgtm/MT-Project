#!/bin/bash
# Deck → MT helper on a Mac: installs or updates it for this person only, without administrator rights.
# Everything goes into one folder of its own; a TeX already on the Mac isn't used or changed. "helper.sh remove" takes it all away.
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
DIR="$HOME/Library/Application Support/deck-to-mt-helper"
PORT="${D2M_HELPER_PORT:-47615}" LABEL="${D2M_HELPER_LABEL:-com.nagwa.deck-to-mt-helper}"  # other ones only in test-kit.sh
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
stop() { printf '\nNOT INSTALLED: %s\n' "$1" >&2; exit 1; }

[ "$(uname -s)" = Darwin ] || stop 'this kit is for a Mac.'
[ "$(id -u)" != 0 ] || stop 'run it without sudo.'
case "$(uname -m)" in arm64) NODE=node-arm64;; *) NODE=node-x64;; esac
for f in app/main.js app/kit.json "$NODE/bin/node" texlive/2026/bin classfiles/nagwa.cls; do [ -e "$KIT/$f" ] || stop "the kit isn't complete ($f is missing). Download it again."; done
[ -e '/Applications/Google Chrome.app' ] || [ -e "$HOME/Applications/Google Chrome.app" ] || stop 'Google Chrome is not in Applications. Install it first.'
[ "$(df -Pk "$HOME" | awk 'NR==2 {print $4}')" -gt 2500000 ] || stop 'this needs 2.5 GB of free space on the Mac.'

echo '1 of 4  Copying (about 1 GB)…'
mkdir -p "$DIR"; chmod 700 "$DIR"; NEW="$DIR/new"; rm -rf "$NEW"; mkdir "$NEW"
cp -Rpc "$KIT/app" "$KIT/texlive" "$KIT/classfiles" "$NEW/"; cp -Rpc "$KIT/$NODE" "$NEW/app/node"
# macOS marks what comes from the internet and then blocks programs without Apple's stamp: the mark is removed from these copies only
xattr -dr com.apple.quarantine "$NEW" 2>/dev/null || true
"$NEW/app/node/bin/node" --version >/dev/null 2>&1 || { rm -rf "$NEW"; stop 'this macOS is too old for the helper. Update macOS first.'; }

echo '2 of 4  Setting it up…'
launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
for _ in $(seq 40); do lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1 || break; sleep 0.5; done
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then rm -rf "$NEW"; stop 'another copy of the helper is running. Close it (or restart the Mac), then run this again.'; fi
for p in app texlive classfiles; do rm -rf "${DIR:?}/$p"; mv "$NEW/$p" "$DIR/$p"; done; rmdir "$NEW"
export D2M_HELPER_DIR="$DIR"; N="$DIR/app/node/bin/node"
"$N" "$DIR/app/main.js" code >/dev/null || stop 'the helper could not start.'  # makes the code the first time, keeps it afterwards
mkdir -p "$(dirname "$PLIST")"
"$N" -e '
  const fs = require("fs"), [dir, plist, label, port, tmp] = process.argv.slice(1), file = dir + "/config.json", bin = dir + "/texlive/2026/bin";
  const c = JSON.parse(fs.readFileSync(file, "utf8")); c.texBin = bin + "/" + fs.readdirSync(bin)[0]; delete c.clsDir; fs.writeFileSync(file, JSON.stringify(c, null, 2) + "\n");
  fs.writeFileSync(plist, JSON.stringify({ Label: label, ProgramArguments: [dir + "/app/node/bin/node", dir + "/app/main.js"], EnvironmentVariables: { D2M_HELPER_DIR: dir, D2M_HELPER_PORT: port, ...(tmp ? { TMPDIR: tmp } : {}) },
    RunAtLoad: true, KeepAlive: { SuccessfulExit: false }, ThrottleInterval: 30, StandardOutPath: dir + "/helper.log", StandardErrorPath: dir + "/helper.log" }));
' "$DIR" "$PLIST" "$LABEL" "$PORT" "${D2M_HELPER_TMP:-}"
plutil -convert xml1 "$PLIST"

echo '3 of 4  Starting it. The first time takes a few minutes…'
: > "$DIR/helper.log"
for i in 1 2 3 4 5; do launchctl bootstrap "gui/$UID" "$PLIST" 2>/dev/null && break; [ "$i" -lt 5 ] || stop 'macOS did not start the helper.'; sleep 2; done
for _ in $(seq 600); do grep -qE "Ready\.|can't be made" "$DIR/helper.log" && break; sleep 1; done
grep -q 'Ready\.' "$DIR/helper.log" || stop "the helper doesn't work yet. Send Mohamed this file: $DIR/helper.log"

echo '4 of 4  Checking it…'
"$N" "$DIR/app/check.js" || stop 'see the line above. Send it to Mohamed.'
printf '\nDONE. It starts by itself from now on.\n\nYour code:  %s\n\nNow in Chrome, on the Session tool page: Tampermonkey icon → "Deck → MT: connect the helper on this PC", and type the code.\n' "$("$N" "$DIR/app/main.js" code)"
