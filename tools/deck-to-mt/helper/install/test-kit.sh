#!/bin/bash
# Tries a kit as on a new Mac, beside the helper that is in use:  bash test-kit.sh <kit.tgz> <exported package.zip>…
# Its own home folder, port and temp folder. The real TeX, class files, project and Homebrew are out of reach where the kit's own programs run.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"; TGZ="$1"; shift
T="$(cd "$(mktemp -d "${TMPDIR:-/tmp}/d2mkit.XXXXXX")" && pwd -P)"; REAL="$HOME"; mkdir -p "$T/home/Library" "$T/tmp" "$T/dl"
export D2M_HELPER_PORT=47993 D2M_HELPER_LABEL="d2m-kit-test-$$" D2M_HELPER_TMP="$T/tmp"
DIR="$T/home/Library/Application Support/deck-to-mt-helper"; fail=0; ok() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; fail=1; fi; }
end() { launchctl bootout "gui/$UID/$D2M_HELPER_LABEL" 2>/dev/null || true; sleep 1; rm -rf "$T"; }; trap end EXIT
as() { env -i HOME="$T/home" PATH=/usr/bin:/bin:/usr/sbin:/sbin USER="$USER" TMPDIR="$T/tmp" D2M_HELPER_PORT="$D2M_HELPER_PORT" D2M_HELPER_LABEL="$D2M_HELPER_LABEL" D2M_HELPER_TMP="$D2M_HELPER_TMP" "$@"; }
cp "$TGZ" "$T/dl/kit.tgz"; xattr -w com.apple.quarantine '0081;00000000;Chrome;' "$T/dl/kit.tgz"
(cd "$T/dl" && tar -xzf kit.tgz); K="$T/dl/deck-to-mt-helper-mac"; xattr -w com.apple.quarantine '0081;00000000;Chrome;' "$K/texlive/2026/bin/universal-darwin/luahbtex"
t0=$SECONDS; as bash "$K/install.sh" > "$T/one.txt" 2>&1 || { sed -E 's/(code: +).*/\1(hidden)/' "$T/one.txt"; cat "$DIR/helper.log" 2>/dev/null; exit 1; }; echo "installed in $((SECONDS-t0)) s"
code=$(as bash "$DIR/app/helper.sh" code)
ok 'ends with DONE and the code' "grep -q '^DONE' '$T/one.txt' && grep -q 'code:  $code' '$T/one.txt'"
ok 'its log does not have the code' "! grep -q '$code' '$DIR/helper.log'"
ok 'check says it is running' "as bash '$DIR/app/helper.sh' check | grep -q 'is running'"
ok 'nothing is marked as from the internet any more' "! xattr -r '$DIR/texlive/2026/bin' '$DIR/app/node' | grep -q quarantine"
ok 'only this person can read the code' "[ \"\$(stat -f %Lp '$DIR/config.json')\" = 600 ]"
t0=$SECONDS; as bash "$K/install.sh" > "$T/two.txt" 2>&1 || true; echo "again in $((SECONDS-t0)) s"
ok 'again (an update) → works and keeps the code' "grep -q 'code:  $code' '$T/two.txt'"
launchctl kill SIGKILL "gui/$UID/$D2M_HELPER_LABEL"; for _ in $(seq 60); do sleep 1; as bash "$DIR/app/helper.sh" check >/dev/null 2>&1 && break; done
ok 'a helper that crashed starts again by itself' "as bash '$DIR/app/helper.sh' check >/dev/null"
launchctl bootout "gui/$UID/$D2M_HELPER_LABEL"; sleep 2; rm -rf "$DIR/texlive/user-var"
cat > "$T/no.sb" <<S
(version 1)(allow default)
(deny file-read* (subpath "$REAL/texlive") (subpath "$REAL/Library/Application Support/deck-to-mt-helper") (subpath "/opt/homebrew") (subpath "/usr/local/texlive") (subpath "/Library/TeX") (subpath "$(git -C "$HERE" rev-parse --show-toplevel)"))
S
ok 'the block works' "! sandbox-exec -f '$T/no.sb' ls '$REAL/texlive' >/dev/null 2>&1"
(as D2M_HELPER_DIR="$DIR" sandbox-exec -f "$T/no.sb" "$DIR/app/node/bin/node" "$DIR/app/main.js" > "$T/alone.txt" 2>&1 & echo $! > "$T/pid"); for _ in $(seq 300); do grep -qE "Ready\.|can't be made" "$T/alone.txt" && break; sleep 1; done
ok 'without this Mac'"'"'s own TeX, class files, Node and project → Ready' "grep -q 'Ready\.' '$T/alone.txt'"; grep -q 'Ready\.' "$T/alone.txt" || cat "$T/alone.txt"
pkill -TERM -P "$(cat "$T/pid")" 2>/dev/null || kill "$(cat "$T/pid")" 2>/dev/null || true
for f in compile config boxes draw server status main; do cmp "$HERE/$f.js" "$DIR/app/$f.js"; done
cat > "$T/tex.sb" <<S
(version 1)(allow default)(deny file-read* (subpath "$REAL/texlive") (subpath "$REAL/Library/Application Support/deck-to-mt-helper") (subpath "/usr/local/texlive") (subpath "/Library/TeX"))
S
as sandbox-exec -f "$T/tex.sb" "$DIR/app/node/bin/node" "$HERE/accept/slides.js" "$@" > "$T/slides.txt" 2>&1 && s=0 || s=1; tail -4 "$T/slides.txt" | cut -c1-300; ok 'real slides made with the installed TeX and class files are the same' "[ $s = 0 ]"
as "$DIR/app/node/bin/node" --test "$HERE/test/draw.test.js" "$HERE/test/server.test.js" "$HERE/test/compile.test.js" > "$T/tests.txt" 2>&1 && s=0 || s=1; grep -E "^. (pass|fail) " "$T/tests.txt"; ok 'the helper'"'"'s own tests, with the kit'"'"'s Node' "[ $s = 0 ]"; [ $s = 0 ] || grep -A12 "^✖" "$T/tests.txt" | head -40
as bash "$DIR/app/helper.sh" remove; ok 'remove → nothing is left' "[ ! -e '$DIR' ] && [ ! -e '$T/home/Library/LaunchAgents/$D2M_HELPER_LABEL.plist' ]"
exit $fail
