#!/bin/bash
# Run on macOS from a GUI login. Optional JS file is an async function body
# with access to the real page, assert(condition, message), and await sleep(ms).
# E.g. YICHUAN_SIZE=1000x720 ./native/tests/web.sh /tmp/check.js /tmp/check.png
# A third argument runs another JS file after a cold restart with the same
# temporary state.json, preserving a clean separation from the user's library.
# ./native/tests/web.sh native/tests/seed.js "" native/tests/reopen.js
set -euo pipefail
module="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d "${TMPDIR:-/private/tmp}/Yichuan-web.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
app="$tmp/弈川验收.app"
resources="$app/Contents/Resources"
mkdir -p "$app/Contents/MacOS" "$resources/web"
if [[ -n "${1:-}" ]]; then cp -X "$1" "$resources/extra.js"; else : > "$resources/extra.js"; fi
if [[ -n "${2:-}" ]]; then export YICHUAN_CAPTURE=1; fi
(
    cd "$module"
    cp -X native/Info.plist "$app/Contents/"
    plutil -replace CFBundleIdentifier -string com.yichuan.xiangqi.webcheck "$app/Contents/Info.plist"
    cp -X native/bridge.js native/tests/web-smoke.js "$resources/"
    /usr/bin/rsync -rt --exclude='.*' web/ "$resources/web/"
    cpu="${YICHUAN_ARCH:-$(uname -m)}"
    bash native/tests/prepare-engine.sh "$resources/engine" "$cpu"
    xcrun swiftc -swift-version 5 -D YICHUAN_TEST -target "$cpu-apple-macosx13.0" \
        -module-cache-path "${TMPDIR:-/private/tmp}/yichuan-swift-cache" \
        native/App.swift native/Engine.swift native/tests/WebSmoke.swift -o "$app/Contents/MacOS/Yichuan"
)
"$app/Contents/MacOS/Yichuan"
if [[ -n "${3:-}" ]]; then
    cp -X "$3" "$resources/extra.js"
    "$app/Contents/MacOS/Yichuan"
fi
if [[ -n "${2:-}" ]]; then cp -X "$tmp/capture.png" "$2"; fi
