# The Session tool's own editor code (v1.21)

`build.sh` makes `../extension/sat-editor.js` from the Session Authoring Tool's frontend release named in `SAT_RELEASE`. Asked by Farouk (2026-12-06): the editing window should edit and write slides exactly as the Session tool does.

What it takes from the tool's bundle (only these and the code they need; found with `extract.mjs`):

| Name in the bundle | What it is | Used for |
|---|---|---|
| `kN` | canvas → the slide's LaTeX (the code the tool sends to compile / save) | `D2M_SAT.slideTex` |
| `iB` | the widget-canvas store (Pinia; here a small stand-in `Uo`) | `D2M_SAT.newCanvas()`: insert / move / delete blocks, table rows, columns, merges, picture width, undo |
| `VR`, `Qb` | a new block's default content, a new table | `D2M_SAT.defaultContent`, `D2M_SAT.newTable` |
| `eC nC tC OC EC PC FC RC IC LC` | the block order per layout | `D2M_SAT.order` |
| `$R Kw Pw` | the table grid (merged cells) | `D2M_SAT.table` |
| `vb` | the writer's language argument | `D2M_SAT.lang` |

Update when the Session tool changes:

```
./build.sh --latest            # prints the release the tool loads now, e.g. "684.6a79d7ab index-DaA2P-ce.js"
echo '<release> <file>' > SAT_RELEASE
./build.sh                     # → ../extension/sat-editor.js
cd ../extension-tests && node test-sat.js && node test-blocks.js ../extension
cd ../userscript && node build.js
```

The panel warns only when a part we take has changed in the tool's current file, or it can't be read (v1.43.2: `build.mjs` puts a fingerprint of each part in the file, `D2M_SAT.changedIn(text)` compares). No warning = no rebuild needed, whatever the release number. A release that only renames the parts also gives the warning.

The minified names change with each release: the `N` table in `build.mjs` holds them (keys = 684's names, values = the pinned release's). `node rename.mjs <old bundle> <new bundle> <old names…>` finds the new names by matching each declaration's code with local names ignored; check by hand any it marks `exact ×2` or more (pick the one next to the other matched names). The release page needs a sign-in, so `./build.sh --latest` may get 403: then read the `main-*.js` address (`index-*.js` before 820) from the signed-in tab. Since v1.24 the pin is the **live** tool's release (833.bbf9f1cb since v1.43.1; 826.090e6e4a since v1.41.1; 799.09e36edd since v1.37.5; 794.181b3334 since v1.37.3; 791.9c859d75 since v1.37.1; 779.9cbee6cf since v1.35.2; 761.7f42c780 since v1.34.4; 726.ba917dba since v1.34.2; 721.de1cb8c0 since v1.34.1; 710.1686b001 since v1.33.3; 708.4b2da54d since v1.32.5; 707.7ff626cd before). If `extract.mjs` doesn't find one, search the new bundle for the same code (e.g. `\slidestandalone{` for the writer, `insertColumnWidgetAtIndex` for the store) and update the names in `build.mjs`.
