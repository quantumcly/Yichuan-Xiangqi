#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
tmp="$(mktemp -d "${TMPDIR:-/private/tmp}/Yichuan-check.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
cpu="${YICHUAN_ARCH:-$(uname -m)}"
bash native/tests/prepare-engine.sh "$tmp/engine" "$cpu"
xcrun swiftc -swift-version 5 -target "$cpu-apple-macosx13.0" \
    -module-cache-path "${TMPDIR:-/private/tmp}/yichuan-swift-cache" \
    native/Engine.swift native/tests/EngineSmoke.swift -o "$tmp/engine-test"
"$tmp/engine-test" "$tmp/engine"
