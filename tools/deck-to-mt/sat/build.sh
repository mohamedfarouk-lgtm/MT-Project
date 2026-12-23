#!/usr/bin/env bash
# Builds ../extension/sat-editor.js from the Session Authoring Tool's frontend release pinned in SAT_RELEASE:
# its slide-code writer (kN: canvas → slide LaTeX, the code the tool itself sends to compile/save) and its widget-canvas
# store (iB: insert / move / delete blocks, table rows, columns, merges, undo…), with only the code they need.
# Update: put the release the tool now loads in SAT_RELEASE (./build.sh --latest prints it), run ./build.sh, run the tests.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; cd "$here"
[ -d node_modules ] || npm ci --silent
CDN=https://session-authoring-tool-assets.nagwa.com/cdn/public/frontend/releases
if [ "${1:-}" = "--latest" ]; then
  # The tool's page needs a sign-in (403 to curl): if this fails, read the main-*.js (before 820: index-*.js) address from the signed-in tab's <script> tags.
  curl -fsS https://content-tools.nagwa.com/session-authoring-tool/ | grep -oE 'releases/[^/]+/assets/(index|main)-[A-Za-z0-9_-]+\.js' | head -1 | sed -E 's#releases/([^/]+)/assets/(.*)#\1 \2#'
  exit 0
fi
read -r release file < SAT_RELEASE
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
curl -fsS -o "$tmp/bundle.js" "$CDN/$release/assets/$file"
node build.mjs "$tmp/bundle.js" "$release" ../extension/sat-editor.js
