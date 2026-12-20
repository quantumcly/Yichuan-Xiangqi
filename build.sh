#!/bin/bash
# Build a Universal 2 app for Intel and Apple silicon in a separate directory.
set -euo pipefail
cd "$(dirname "$0")"
dest="$PWD/dist/universal"
app="$dest/弈川.app"
mkdir -p "$dest"
stage="$(mktemp -d "$dest/.build.XXXXXXXX")"
trap 'rm -rf "$stage"' EXIT
bundle="$stage/弈川.app"
resources="$bundle/Contents/Resources"
mkdir -p "$bundle/Contents/MacOS" "$resources/engine" "$resources/web"

for path in web/index.html native/bridge.js art/AppIcon.icns engine/{pikafish,pikafish.nnue,source,Copying.txt,NNUE-License.md,AUTHORS,README.md}; do
    if [[ ! -e "$path" ]]; then
        printf '缺少构建文件 %s\n' "$path" >&2
        exit 1
    fi
done

for cpu in arm64 x86_64; do
    xcrun swiftc -target "$cpu-apple-macosx13.0" -swift-version 5 -O -whole-module-optimization \
        -module-cache-path "${TMPDIR:-/private/tmp}/yichuan-swift-cache" \
        native/App.swift native/Engine.swift -o "$stage/Yichuan-$cpu"
done
xcrun lipo -create "$stage/Yichuan-arm64" "$stage/Yichuan-x86_64" -output "$bundle/Contents/MacOS/Yichuan"
xcrun lipo "$bundle/Contents/MacOS/Yichuan" -verify_arch arm64 x86_64
cp -X native/Info.plist "$bundle/Contents/"
cp -X native/bridge.js art/AppIcon.icns "$resources/"
cp -X engine/{pikafish.nnue,Copying.txt,NNUE-License.md,AUTHORS,README.md} "$resources/engine/"
mkdir -p "$resources/engine/source"
cp -X engine/source/Pikafish-2026-09-06.tar.gz native/{mac-engine.sh,MAC_ENGINE.md} "$resources/engine/source/"
bash native/mac-engine.sh engine "$resources/engine/pikafish"
# Include the local board and assets, excluding temporary files and Finder metadata.
/usr/bin/rsync -rt --exclude='.*' web/ "$resources/web/"
plutil -lint "$bundle/Contents/Info.plist"
codesign --force --sign - --timestamp=none "$bundle"
codesign --verify --deep --strict --all-architectures --verbose=2 "$bundle"

# Replace only a previous build of this app, once the new bundle verifies.
if [[ -e "$app" ]]; then
    if [[ -L "$app" || "$(plutil -extract CFBundleIdentifier raw -o - "$app/Contents/Info.plist")" != com.yichuan.xiangqi ]]; then
        echo "目标路径已被其他文件占用：$app" >&2
        exit 1
    fi
    mv "$app" "$stage/previous.app"
fi
if ! mv "$bundle" "$app"; then
    if [[ -d "$stage/previous.app" ]]; then mv "$stage/previous.app" "$app"; fi
    exit 1
fi
printf '已生成 %s\n' "$app"
