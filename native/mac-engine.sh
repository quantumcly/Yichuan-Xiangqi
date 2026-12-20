#!/bin/bash
# Build a compatible Intel slice from the bundled GPL source and combine it
# with the original arm64 slice. No toolchain or weights are downloaded.
set -euo pipefail
if [[ $# != 2 ]]; then
    echo "Usage: bash mac-engine.sh ENGINE_DIRECTORY OUTPUT_FILE" >&2
    exit 2
fi
input="$(cd "$1" && pwd)"
output="$2"
if [[ -e "$output" || -L "$output" ]]; then
    echo "Output already exists: $output" >&2
    exit 1
fi
src="$input/source/Pikafish-2026-09-06.tar.gz"
(
    cd "$input"
    shasum -a 256 -c <<'CHECKSUMS'
5befd4715f84e775520f5374febc4ccd301b31705ec754d9dc8e82118a5cbc8b  source/Pikafish-2026-09-06.tar.gz
7d13d73569a9b571ba0eb20cf1596247bc2a42738967e61afef6482b231e900e  pikafish.nnue
CHECKSUMS
)
tmp="$(mktemp -d "${TMPDIR:-/private/tmp}/yichuan-engine.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
tar -xzf "$src" -C "$tmp" --strip-components 1
ln -s "$input/pikafish.nnue" "$tmp/src/pikafish.nnue"
(
    cd "$tmp/src"
    # Preserve upstream source unchanged. Record the actual commit in the
    # UCI version instead of using the current date and "nogit".
    make -s -j4 build ARCH=x86-64-sse41-popcnt COMP=clang \
        GIT_SHA=4c17cee GIT_DATE=20260906 GIT_DIFFINDEX=
    xcrun strip -x pikafish
)
xcrun lipo "$input/pikafish" -thin arm64 -output "$tmp/pikafish-arm64"
xcrun lipo -create "$tmp/pikafish-arm64" "$tmp/src/pikafish" -output "$output"
chmod 755 "$output"
xcrun lipo "$output" -verify_arch arm64 x86_64
codesign --force --sign - --timestamp=none "$output"
codesign --verify --strict --all-architectures "$output"
