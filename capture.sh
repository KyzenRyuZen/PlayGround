#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the screenshot output directory}"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"

set +e
/usr/bin/time -p node "${RUNTIME_DIR:?}/scripts/default-capture.mjs"
status=$?
set -e

case "$status" in
  75) echo "Temporary browser/navigation infrastructure failure (exit 75)." >&2 ;;
  0) [[ -s "$CAPTURE_DIR/final-desktop.png" && -s "$CAPTURE_DIR/final-mobile.png" ]] || { echo "Capture completed without both final PNGs." >&2; exit 1; } ;;
  *) echo "Capture script or rendering defect (exit $status)." >&2; exit 1 ;;
esac
exit "$status"
