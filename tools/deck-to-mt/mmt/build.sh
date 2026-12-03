#!/usr/bin/env bash
# Bundle entry.js + src/ (MMT validations) + jszip + pdf-lib into ../extension/mmt-validate.js (sets window.MMTValidate).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
[ -d node_modules ] || npm ci --silent
commit="$(cat MMT_COMMIT)"
npx --no-install esbuild entry.js --bundle --format=iife --platform=browser --target=chrome110 \
  --define:__MMT_COMMIT__="\"$commit\"" --charset=utf8 \
  --banner:js="/* Deck → MT: MMT validations (github.com/farouknagwa/mmt @ $commit, API keys removed). Built by tools/deck-to-mt/mmt/build.sh — do not edit. */" \
  --outfile=../extension/mmt-validate.js --log-level=warning
# Chrome refuses extension files that contain Unicode non-characters (U+FFFE/U+FFFF etc.)
node -e '
  const s = require("fs").readFileSync(process.argv[1], "utf8");
  const bad = [...s].filter(c => { const p = c.codePointAt(0); return (p >= 0xFDD0 && p <= 0xFDEF) || (p & 0xFFFE) === 0xFFFE; }).length;
  if (bad) { console.error(`build.sh: ${bad} Unicode non-character(s) in the bundle; Chrome will refuse it.`); process.exit(1); }
' ../extension/mmt-validate.js
grep -qiE "x-api-key" ../extension/mmt-validate.js && { echo "build.sh: x-api-key found in the bundle." >&2; exit 1; }
echo "extension/mmt-validate.js built ($(wc -c < ../extension/mmt-validate.js | tr -d ' ') bytes) from MMT $commit"
