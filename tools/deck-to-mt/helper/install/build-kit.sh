#!/bin/bash
# Makes the Mac kit from this Mac's own TeX and class files:  bash build-kit.sh <folder with the two official Node .tar.gz> <new folder for the kit>
# The kit holds Nagwa's class files and fonts: it goes to Nagwa's Drive, never to GitHub.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)" NODES="$(cd "$1" && pwd)" OUT="$2" TEX="$HOME/texlive" CLS="$HOME/Library/Application Support/deck-to-mt-helper/classfiles"
mkdir "$OUT"; OUT="$(cd "$OUT" && pwd)"
! git -C "$OUT" rev-parse --git-dir >/dev/null 2>&1 || { echo 'Make the kit outside the project.' >&2; exit 1; }
K="$OUT/deck-to-mt-helper-mac"; mkdir -p "$K/app" "$K/texlive"; export COPYFILE_DISABLE=1
cp "$HERE"/{main,config,server,compile,draw,status,boxes}.js "$HERE/package.json" "$HERE/install/check.js" "$HERE/install/helper.sh" "$K/app/"; cp -Rp "$HERE/node_modules" "$K/app/"; cp "$HERE/install/install.sh" "$K/"
for a in arm64 x64; do mkdir -p "$K/node-$a"; tar -xzf "$NODES"/node-v*-darwin-$a.tar.gz -C "$K/node-$a" --strip-components 1 --include '*/bin/node' --include '*/LICENSE'; done
# only what LuaLaTeX needs; user-var and user-config are this person's own
tar -C "$TEX" -cf - --exclude '*.log' --exclude '2026/tlpkg' --exclude '2026/install-tl' --exclude '2026/texmf-var/luatex-cache' --exclude '.DS_Store' 2026 texmf-local | tar -C "$K/texlive" -xf -
for v in TEXMFHOME=texmf-home TEXMFVAR=user-var TEXMFCONFIG=user-config; do echo "${v%%=*} = \$TEXMFROOT/../${v#*=}"; done > "$K/texlive/2026/texmf.cnf"
echo 'return { content = { variables = { TEXMFHOME = "selfautoparent:/../texmf-home", TEXMFVAR = "selfautoparent:/../user-var", TEXMFCONFIG = "selfautoparent:/../user-config" } } }' > "$K/texlive/2026/texmfcnf.lua"
# the font lists name the folder they were made in, in comments only
grep -rlI "$HOME" "$K/texlive/2026/texmf-var/fonts/map" | while read -r f; do sed -i '' "/^[%#]/s|$HOME|~|g" "$f"; done
mkdir "$K/classfiles"; tar -C "$CLS" -cf - --exclude '.DS_Store' . | tar -C "$K/classfiles" -xf -
node --input-type=module -e '
  import fs from "node:fs"; const [here, k] = process.argv.slice(1), { createStatus } = await import(here + "/status.js");
  const s = await createStatus({ clsDir: k + "/classfiles" }, { slots: 1, busy: () => 0 })(); if (!s.classFiles) throw new Error("no class files");
  fs.writeFileSync(k + "/app/kit.json", JSON.stringify({ date: new Date().toISOString().slice(0, 10), helper: s.helper, classFiles: s.classFiles.sha256 }) + "\n");' "$HERE" "$K"
if found=$(grep -rlI --exclude-dir=node_modules "$HOME" "$K"); then echo "The kit names this person's folder:" >&2; echo "$found" >&2; exit 1; fi
[ -z "$(find "$K" -name config.json -path '*app/config.json' -o -name reference -maxdepth 2)" ] || { echo "The kit has this person's own files." >&2; exit 1; }
tar -C "$OUT" -czf "$OUT/deck-to-mt-helper-mac.tgz" deck-to-mt-helper-mac
ls -lh "$OUT/deck-to-mt-helper-mac.tgz" | awk '{print $5, $9}'; shasum -a 256 "$OUT/deck-to-mt-helper-mac.tgz" | cut -c1-16
