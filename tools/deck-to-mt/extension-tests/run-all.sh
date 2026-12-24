#!/usr/bin/env bash
# Runs every Deck → MT check (the list in the project README). From the project root:  bash tools/deck-to-mt/extension-tests/run-all.sh
# Prints only failures and a total; exit code = number of failures. Needs: cd tools/deck-to-mt/mmt && npm ci (once).
cd "$(dirname "$0")/../../.." || exit 99
E=tools/deck-to-mt/extension; T=tools/deck-to-mt/extension-tests; U=tools/deck-to-mt/userscript/deck-to-mt.user.js
# JOBS checks run at once (default 4; each is its own process with its own simulated tool). JOBS=1: one after another.
n=0; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
run() {
  n=$((n+1)); local i=$n
  while [ "$(jobs -rp | wc -l)" -ge "${JOBS:-4}" ]; do sleep 0.1; done
  ( out=$("$@" 2>&1); c=$?; if [ $c -ne 0 ] || echo "$out" | grep -q "^FAIL"; then { echo "FAIL: DECK=${DECK:-} GRADE=${GRADE:-} ONLY=${ONLY:-} $*"; echo "$out" | grep -E "FAIL|Error" | head -5; } > "$D/$i"; fi ) &
}
for t in preview question-text alt-text notes session-tag oq-direction readiness review audio; do run node $T/test-$t.js $E/engine.js; done
[ -f $T/test-report.js ] && run node $T/test-report.js $E/engine.js
run node tools/deck-to-mt/deck-writer/test-writer.js tools/deck-to-mt/deck-writer/Code.gs
run node tools/deck-to-mt/edit-log/test-log.js tools/deck-to-mt/edit-log/Code.gs
run node tools/deck-to-mt/graphics-notify/test-notify.js tools/deck-to-mt/graphics-notify/Code.gs   # v1.34: Chat message when Graphics finishes a session's items
run node $T/test-run.js $E
run node $T/test-run.js $E --dry
for d in deck-more deck-unknown deck-cards deck-update deck-audio; do DECK=$d.pptx run node $T/test-run.js $E; done
DECK=deck-new.pptx MMT_SHAPES=1 run node $T/test-run.js $E --dry
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 run node $T/test-run.js $E
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 PNG_UPLOAD=1 run node $T/test-run.js $E
DECK=deck-cards.pptx CARDS_FAIL=1 run node $T/test-run.js $E
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 GRAPHIC=1 run node $T/test-run.js $E
DECK=deck-graphic-layout.pptx ADD_NEEDS_HASH=1 GRAPHIC=1 run node $T/test-run.js $E
SRC_STALE=1 run node $T/test-run.js $E
SRC_STALE=missing run node $T/test-run.js $E
DECK=deck-grid.pptx run node $T/test-run.js $E
DECK=deck-reuse.pptx run node $T/test-run.js $E
DECK=deck-reuse.pptx run node $T/test-run.js $E --dry
DECK=deck-listen.pptx run node $T/test-run.js $E
DECK=deck-cells.pptx run node $T/test-run.js $E
DECK=deck-layouts.pptx run node $T/test-run.js $E
DECK=deck-blank-lines.pptx run node $T/test-run.js $E
DECK=deck-question-alt.pptx run node $T/test-run.js $E --dry
DECK=deck-parts.pptx PART_TYPES=1 run node $T/test-run.js $E
DECK=deck-numbers.pptx run node $T/test-run.js $E
DECK=deck-bold.pptx GRADE=G2 run node $T/test-run.js $E   # v1.37.0: grades 1–3 build bold as the Session tool's Blue
DECK=deck-bold.pptx run node $T/test-run.js $E   # v1.37.0: grade 4 keeps bold
DECK=deck-bold.pptx GRADE=G2 run node $T/test-run.js --userscript $U
COURSE_TYPE='Exam Models' run node $T/test-run.js $E   # v1.37.3: the Temp line names the question it brings
DECK=deck-two.pptx COURSE_TYPE='Exam Models' run node $T/test-run.js $E   # v1.37.3: a question kept in the session's other section is named
DECK=deck-long-text.pptx run node $T/test-run.js $E
DECK=deck-long-text.pptx run node $T/test-run.js $E --dry
DECK=deck-fit.pptx run node $T/test-run.js $E --dry   # v1.38.0: the grade 4+ text size
DECK=deck-fit.pptx GRADE=G2 run node $T/test-run.js $E --dry
EXPORT502=1 run node $T/test-run.js $E   # v1.38.0: a busy or restarted server while the Export runs
EXPORT502=restart run node $T/test-run.js $E
READ502=1 run node $T/test-run.js $E   # v1.38.0: a busy server on reading the session
DECK=deck-unknown.pptx ADD_NEEDS_HASH=1 GRAPHIC_FAIL=1 run node $T/test-run.js $E
for g in on off; do DECK=deck-unknown.pptx DECK_SLIDES=11 ADD_NEEDS_HASH=1 GRAPHIC_FAIL=$g run node $T/test-run.js $E; done   # v1.38.2: after a failed send, the pictures are looked up on MT Sessions Figures
DECK=deck-layouts.pptx run node $T/test-run.js $E --dry
DECK=deck-layouts.pptx MMT_SHAPES=real run node $T/test-run.js $E --dry   # v1.34.3: MMT's slide_id lines on layout-tagged slides not counted
DECK=deck-columns.pptx run node $T/test-run.js $E   # v1.32: pictures beside a table, tidied in the free layout
DECK=deck-beside.pptx run node $T/test-run.js $E   # v1.34: one picture beside the text → two columns (either side); 2–3 → free
DECK=deck-beside.pptx run node $T/test-run.js --userscript $U
DECK=deck-parts.pptx FIG_NAMES=1 run node $T/test-run.js $E   # v1.33.2: each part of a multi-part question with its own role and notes; v1.33.7: pictures added in slide order
CLEAR=1 run node $T/test-run.js $E
HANG=lost run node $T/test-run.js $E     # v1.31.3: a save that never answers → time limit, draft checked, retried
HANG=landed run node $T/test-run.js $E
HANG=stop run node $T/test-run.js $E
CLEAR=1 CLEAR_SID=999999999999 run node $T/test-run.js $E
TOOL_RELEASE=999.abcdef12 run node $T/test-run.js $E --dry
TOOL_FILE=main TOOL_RELEASE=999.abcdef12 run node $T/test-run.js $E --dry   # v1.41.1: since release 820 the tool's file is main-….js
for c in same changed none; do TOOL_CODE=$c TOOL_FILE=main TOOL_RELEASE=999.abcdef12 run node $T/test-run.js $E --dry; done   # v1.43.2: warned only when code we use changed, or it can't be checked
TOOL_RELEASE="$(grep -oE 'release: "[^"]+"' $E/sat-editor.js | cut -d'"' -f2)" run node $T/test-run.js $E --dry
DECK=deck-report.pptx EXPECT_REPORT='^9: Unknown tag @GUILDELINES → Did you mean @GUIDELINES|^9: Tag GRAPHIC_NOTE written without its @|^10: .*Bobby|^10: question new05: the audio_script is not inside @STEM|^10: question new05: write audio_script: \(not audi_script:\)|^11: A picture has no ID or link' run node $T/test-run.js $E --dry
DECK=deck.pptx EXPECT_REPORT=none run node $T/test-run.js $E --dry
DECK=deck-update.pptx CONTINUE=1 run node $T/test-run.js $E --stop-when '^Slide [0-9]+ \(1/'   # v1.31.3: published updates not published again
for d in deck-update deck-new deck-question-alt; do DECK=$d.pptx MMT_SHAPES=real run node $T/test-run.js $E --dry; done   # v1.37.4: the section rules run on decks with update tags / new questions, multi-part ones too
CONTINUE=1 DECK_LATER=deck-new.pptx run node $T/test-run.js $E --stop-when '^Questions in the session'   # v1.37.4: a question added after the build, its new01 used before
[ -n "$EXTRA_RUNS" ] && eval "$EXTRA_RUNS"
run node $T/test-background.js $E
run node $T/test-userscript.js $U
run node $T/test-run.js --userscript $U
SKIPS=none run node $T/test-run.js --userscript $U
CLEAR=1 run node $T/test-run.js --userscript $U
GFX=1 run node $T/test-run.js --userscript $U   # v1.34: Graphics status… lists the session's rows in the Graphics sheets
DECK=deck-columns.pptx run node $T/test-run.js --userscript $U
DECK=deck-parts.pptx FIG_NAMES=1 run node $T/test-run.js --userscript $U
DECK=deck-update.pptx CONTINUE=1 run node $T/test-run.js --userscript $U --stop-when '^Slide [0-9]+ \(1/'
run node $T/test-sections.js
run node $T/test-skips.js $E
run node $T/test-graphics.js $E/engine.js   # v1.34: the Graphics sheets' rows for a session tag
run node $T/test-sat.js
run node $T/test-blocks.js $E
run node $T/test-free-move.js $E
run node $T/test-arrange.js $E
run node $T/test-layout-parts.js $E   # v1.39.0: a layout slide's code read into parts and written back
run node $T/test-layout-edit.js $E
DECK=deck-update.pptx UPD_TYPE=1 run node $T/test-run.js $E   # v1.41.0: an update that changes only the type is not “already published”
FIX_OPEN=1 run node $T/test-run.js $E   # v1.41.0: Export waits for a question fixed in the preview
FIX_LATE=1 run node $T/test-run.js $E   # v1.41.0: a fix that comes into the session while Export is asked: the readiness check runs again
run node $T/test-question-parts.js $E   # v1.41.0: a question's texts and type read and written back
run node $T/test-local-build.js $E   # the panel's side of the helper on this PC
run node $T/test-package-build.js $E   # Build on this PC: the XML, the IDs, the fixed slides and the zip
run node $T/test-tutors-pdf.js $E   # Build on this PC: the tutors' PDF, its pages, notes and labels
for o in tutors IDs 'refused|pictures' '^(?!.*(tutors|IDs|refused|pictures))'; do run node $T/test-local-run.js $E "$o"; done   # Build on this PC, from the button to the saved files
for o in '^frame|^gate|^one' '^files|^a step|^after|^what' '^(?!frame|gate|one|files|a step|after|what)'; do run node $T/test-build-local.js $E "$o"; done   # v1.44.0: Build all on this PC (Batch): one OK for the IDs, the files, the report
for o in 'one word|^preview|after Stop' 'belongs|which edit' 'every view|full' '^batch' '^(?!.*(one word|^preview|after Stop|belongs|which edit|every view|full|^batch))'; do run node $T/test-edit-local.js $E "$o"; done   # v1.45.0: slides of a build on this PC edited
for o in 'a word' 'another type|waiting' 'someone|the send' 'is behind|one at' 'edited again|dropped' 'Edit$|several' '^batch: edited|from the' 'while another' 'review: (theirs|a server)' 'review: (drop|two)' 'review: (another|the XML)' 'batch: (three|published, then)' 'batch: the same|own panel|published by hand' '^undo'; do run node $T/test-question-local.js $E "$o"; done   # v1.46.0: questions of a build on this PC edited, sent, published; the files made again
DECK=deck-update.pptx CONTINUE=1 PC_FIX=1 run node $T/test-run.js $E --stop-when '^Slide [0-9]+ \(1/'   # v1.46.0: an update edited again on this PC is not published again
if [ -d tools/deck-to-mt/helper/node_modules ]; then run node --test tools/deck-to-mt/helper/test/server.test.js tools/deck-to-mt/helper/test/status.test.js tools/deck-to-mt/helper/test/not-in-git.test.js; else echo "skipped: the helper's tests (cd tools/deck-to-mt/helper && npm ci)"; fi   # the helper, without TeX and Chrome
run node $T/test-question-edit.js $E   # v1.41.0: questions in Check & edit slides
run node $T/test-question-fix.js $E   # v1.41.0: a question fix saved, sent, published, then brought into the session
run node $T/test-change-picture.js $E
run node $T/test-code-edit.js $E   # v1.37.2: a layout-template slide edited as its code in Check & edit slides
run node $T/test-review-session.js $E   # v1.31.3: Check & edit slides opens the session being built
run node $T/test-batch.js $E   # batch page (Phase 2): rows, missing/duplicate session ID, draft choice, Clear confirm clears nothing
# Build all (Phase 3): parallel decks, one OK per live step type, status column, label table. In parts; the last one runs what the others don't name
P1='CONT'; P2='SEND|WR-|D-26|CR-01|IN-0|ublish|wait list|Check again|job id|extension'; P3='Clear|clear|came back|d2m-runs|D-16|open in|refreshes|Build now|Re-check|Continue row|fetch images'
for o in "$P1" "$P2" "$P3" "^(?!.*($P1|$P2|$P3))"; do ONLY="$o" run node $T/test-build-all.js $E; done
wait; fails=$(ls "$D" | wc -l | tr -d " "); cat "$D"/* 2>/dev/null
echo "$((n-fails)) of $n checks passed"
exit "$fails"
