#!/usr/bin/env bash
# Copy the MMT tool's validation code into ./src, pinned to one commit, with every API key removed.
#   ./sync.sh            → the commit in MMT_COMMIT
#   ./sync.sh <commit>   → that commit (and MMT_COMMIT is updated)
# Then run ./build.sh. Review `git diff src/` before committing: it shows exactly which rules changed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
commit="${1:-$(cat "$here/MMT_COMMIT")}"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT

git clone -q https://github.com/farouknagwa/mmt "$tmp/mmt"
git -C "$tmp/mmt" checkout -q "$commit"
full="$(git -C "$tmp/mmt" rev-parse HEAD)"

# Only the files the validations import (found by bundling the entry once against the clone).
cd "$here"
[ -d node_modules ] || npm ci --silent
rm -rf "$tmp/stage"; mkdir -p "$tmp/stage"
mkdir -p "$tmp/stage/src" && cp -R "$tmp/mmt/js" "$tmp/mmt/config" "$tmp/stage/src/"
cp entry.js "$tmp/stage/entry.js"
ln -s "$here/node_modules" "$tmp/stage/node_modules"
npx --no-install esbuild "$tmp/stage/entry.js" --bundle --format=iife --platform=browser \
  --define:__MMT_COMMIT__='""' --metafile="$tmp/meta.json" --outfile="$tmp/out.js" --log-level=warning
files="$(node -e '
  const m = require(process.argv[1]); const p = require("path");
  for (const f of Object.keys(m.inputs)) { const i = f.indexOf("stage/src/"); if (i >= 0) console.log(f.slice(i + 10)); }
' "$tmp/meta.json" | sort -u)"

rm -rf "$here/src"; mkdir -p "$here/src"
while IFS= read -r f; do mkdir -p "$here/src/$(dirname "$f")"; cp "$tmp/mmt/$f" "$here/src/$f"; done <<< "$files"

# Remove API keys: any string literal assigned to a name ending in API_KEY becomes '' and key headers are dropped.
# The engine's fetchFn answers these calls from the person's signed-in tools instead.
find "$here/src" -name '*.js' -print0 | xargs -0 perl -0pi -e "
  s/((?:const|let|var)\s+[A-Z_]*API_KEY\s*=\s*)'[^']*'/\$1''/g;
  s/^\s*'x-api-key':\s*[A-Z_]+,\s*\n//gmi;
  s/^\s*'X-API-KEY':\s*[A-Za-z_]+,\s*\n//gm;
"
# Refuse to finish if anything that looks like a key is left (long random-looking string literals).
if grep -rnE "['\"][A-Za-z0-9_-]{32,}['\"]" "$here/src" --include='*.js' | grep -vE "spreadsheets?|SPREADSHEET_ID|https?://" ; then
  echo "sync.sh: something that looks like a key is still in src/ (above). Not finished." >&2; exit 1
fi
grep -rniE "x-api-key" "$here/src" --include='*.js' && { echo "sync.sh: an x-api-key header is still in src/." >&2; exit 1; }

echo "$full" > "$here/MMT_COMMIT"
echo "MMT $full → src/ ($(echo "$files" | wc -l | tr -d ' ') files, keys removed). Now run ./build.sh"
