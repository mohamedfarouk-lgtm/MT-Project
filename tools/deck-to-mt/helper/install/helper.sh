#!/bin/bash
# The installed helper:  bash helper.sh check | code | restart | remove
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)" LABEL="${D2M_HELPER_LABEL:-com.nagwa.deck-to-mt-helper}"
export D2M_HELPER_DIR="$DIR"; N="$DIR/app/node/bin/node"
case "${1:-check}" in
  check) "$N" "$DIR/app/check.js" ;;
  code) "$N" "$DIR/app/main.js" code ;;
  restart) launchctl kickstart -k "gui/$UID/$LABEL"; echo 'Restarted. Wait a few seconds, then use it.' ;;
  remove)
    [ "$(basename "$DIR")" = deck-to-mt-helper ] && [ -f "$DIR/config.json" ] || { echo "Not the helper's folder: $DIR" >&2; exit 1; }
    launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
    rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"; rm -rf "${DIR:?}"; echo 'The helper was removed.' ;;
  *) echo 'Use: check, code, restart or remove' >&2; exit 1 ;;
esac
