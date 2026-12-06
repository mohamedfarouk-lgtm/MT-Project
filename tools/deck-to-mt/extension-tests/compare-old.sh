#!/usr/bin/env bash
# Compares the working copy's Deck → MT run with an older commit's, on every test deck: the changes it sends to the
# Session tool / QMS (POSTs) and its checkpoints must be identical unless a version meant to change them.
#   bash tools/deck-to-mt/extension-tests/compare-old.sh <commit>      (e.g. 8cf82ec = v1.23)
# From the project root. Needs mmt/node_modules (npm ci) and tools/mt-validation/data/input (test packages).
set -u
ref="${1:?give a commit, e.g. 8cf82ec}"
cd "$(dirname "$0")/../../.." || exit 99
root="$(pwd)"; tmp="$(mktemp -d)"
# Windows junctions are removed first (rmdir removes only the link), so cleaning up never touches their targets
unlink_all() { for j in "$tmp/tools/deck-to-mt/mmt/node_modules" "$tmp/tools/mt-validation"; do if command -v cygpath >/dev/null; then cmd //c rmdir "$(cygpath -w "$j")" 2>/dev/null; else rm -f "$j"; fi; done; }
trap 'unlink_all; rm -rf "$tmp"' EXIT
git archive "$ref" tools/deck-to-mt | tar -x -C "$tmp"
# the old copy uses this copy's node_modules and test packages (links, not copies)
link() { if command -v cygpath >/dev/null; then powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$(cygpath -w "$1")' -Target '$(cygpath -w "$2")' | Out-Null"; else ln -s "$2" "$1"; fi; }
link "$tmp/tools/deck-to-mt/mmt/node_modules" "$root/tools/deck-to-mt/mmt/node_modules"
mkdir -p "$tmp/tools"; link "$tmp/tools/mt-validation" "$root/tools/mt-validation"
T=tools/deck-to-mt/extension-tests; diffs=0
for spec in ":" "deck-more.pptx:" "deck-unknown.pptx:" "deck-cards.pptx:" "deck-update.pptx:" "deck-audio.pptx:" ":--dry"; do
  d=${spec%%:*}; f=${spec#*:}; tag="${d:-deck.pptx}${f}"
  (cd "$tmp" && DECK=$d node $T/test-run.js tools/deck-to-mt/extension $f --out "$tmp/old.json" >/dev/null 2>&1)
  DECK=$d node $T/test-run.js tools/deck-to-mt/extension $f --out "$tmp/new.json" >/dev/null 2>&1
  r=$(node $T/compare-runs.js "$tmp/old.json" "$tmp/new.json" | grep -E "changes to|checkpoints:" | tr '\n' ' ')
  echo "$tag: $r"; echo "$r" | grep -q DIFFERENT && diffs=$((diffs+1))
done
echo "$diffs run(s) differ from $ref"
exit $diffs
