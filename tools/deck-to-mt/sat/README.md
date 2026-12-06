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

The minified names change with each release. If `extract.mjs` doesn't find one, search the new bundle for the same code (e.g. `\slidestandalone{` for the writer, `insertColumnWidgetAtIndex` for the store) and update the names in `build.mjs`.
