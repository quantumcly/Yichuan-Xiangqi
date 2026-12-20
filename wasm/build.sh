#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Build only from the local Pikafish release. No upstream source is modified.
set -euo pipefail
export LC_ALL=C
here=$(cd "$(dirname "$0")" && pwd)
archive="$here/../engine/source/Pikafish-2026-09-06.tar.gz"
expected=5befd4715f84e775520f5374febc4ccd301b31705ec754d9dc8e82118a5cbc8b
if command -v sha256sum >/dev/null; then
    digest=$(sha256sum < "$archive")
else
    digest=$(shasum -a 256 < "$archive")
fi
[[ ${digest%% *} == "$expected" ]] || { echo 'Pikafish archive checksum mismatch' >&2; exit 1; }
em++ --version | head -n 1
build=$(mktemp -d "${TMPDIR:-/tmp}/yichuan-emscripten.XXXXXXXX")
trap 'rm -rf -- "$build"' EXIT
tar -xzf "$archive" --strip-components=1 -C "$build"
cd "$build"
patch -p1 -F0 < "$here/single-thread.patch"
cd src
em++ -fno-exceptions -std=c++17 -O3 -DNDEBUG -DARCH=wasm32 -DIS_64BIT \
    -msimd128 -msse4.1 -DUSE_SSE2 -DUSE_SSSE3 -DUSE_SSE41 -DUSE_POPCNT \
    -DUSE_SLOPPY_ATOMICS -DGIT_SHA=4c17cee -DGIT_DATE=20260906 \
    -DNO_PREFETCH -DZSTD_DISABLE_ASM --no-entry -sEXPORTED_FUNCTIONS=_yichuan_uci \
    -sEXPORTED_RUNTIME_METHODS=ccall,FS -sMODULARIZE=1 -sEXPORT_NAME=PikafishFactory \
    -sENVIRONMENT=worker -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=8388608 \
    -sINITIAL_MEMORY=167772160 -sFILESYSTEM=1 -sDYNAMIC_EXECUTION=0 -sSINGLE_FILE=1 \
    -o "$build/pikafish.js" *.cpp nnue/*.cpp nnue/features/*.cpp external/{common,decompress}/*.cpp
{
    echo '/*! Pikafish 2026-09-06, Copyright (C) 2004-2026 The Stockfish developers'
    echo ' * and Pikafish contributors. GPL-3.0-or-later, without warranty.'
    echo ' * Yichuan Web Worker adaptation 2026-12-20. See wasm/README.md and engine/Copying.txt.'
    cat "$here/Emscripten-LICENSE.txt"
    echo '*/'
    cat "$build/pikafish.js" "$here/worker.js"
} > "$build/pikafish-worker.js"
mv "$build/pikafish-worker.js" "$here/pikafish-worker.js"
