#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="$1"
mkdir -p "$out"
# Compile from a stable snapshot when the source folder is synchronized.
snapshot=$(mktemp -d "$out/.swift.XXXXXXXX")
cp Sources/*.swift "$snapshot/"
swiftc -target "$(uname -m)-apple-macosx14.0" -whole-module-optimization "$snapshot"/*.swift -o "$out/keychain"
codesign --force --sign - --options runtime -i local.opencode.vault.helper "$out/keychain"
codesign --verify --strict "$out/keychain"
for f in "$snapshot"/*.swift; do unlink "$f"; done
rmdir "$snapshot"
