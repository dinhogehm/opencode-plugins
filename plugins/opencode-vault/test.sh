#!/bin/bash
set -eu
cd "$(dirname "$0")"
out=$(mktemp -d "$PWD/.vault-test.XXXXXXXX")
trap 'rm -r -- "$out"' EXIT
swiftc -whole-module-optimization Sources/{Store,Bridge,Manage}.swift Tests/StoreTests.swift -o "$out/store-tests"
"$out/store-tests"
node --check gui.cjs
node Tests/plugin.mjs

# Use a disposable configuration directory. Never install over a developer's copy.
export HOME="$out/home"
mkdir -p "$HOME"
./install.sh
dest="$HOME/.config/opencode/plugins/opencode-vault"
codesign --verify --strict "$dest/keychain"
for name in package.json gui.cjs vault.ts tui.tsx; do
  cmp "$name" "$dest/$name"
done
echo "sentinel" >> "$dest/vault.ts"
if ./install.sh 2>/dev/null; then
  echo "O instalador deveria recusar a substituição." >&2
  exit 1
fi
test "$(tail -n 1 "$dest/vault.ts")" = "sentinel"
echo "OK: instalação isolada, assinatura e proteção contra sobrescrita"
