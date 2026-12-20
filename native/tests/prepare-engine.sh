#!/bin/bash
# Select exactly one CPU slice so an x86_64 test on Apple silicon cannot
# silently start an arm64 child process. Run from the project root.
set -euo pipefail
dest="$1"
cpu="$2"
input="$PWD/dist/universal/弈川.app/Contents/Resources/engine"
if [[ ! -x "$input/pikafish" ]]; then
    if [[ "$cpu" == x86_64 ]]; then
        echo "Run ./build.sh before testing the Intel engine." >&2
        exit 1
    fi
    input="$PWD/engine"
fi
mkdir -p "$dest"
xcrun lipo "$input/pikafish" -thin "$cpu" -output "$dest/pikafish"
codesign --verify --strict "$dest/pikafish"
ln -s "$input/pikafish.nnue" "$dest/pikafish.nnue"
file "$dest/pikafish"
