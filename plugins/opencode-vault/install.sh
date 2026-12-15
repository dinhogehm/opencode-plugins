#!/bin/bash
set -eu
umask 077
cd "$(dirname "$0")"
base="$HOME/.config/opencode"
dest="$base/plugins/opencode-vault"
mkdir -p "$base/plugins"
if [[ -e "$dest" || -L "$dest" || -e "$base/plugins/vault.ts" ]]; then
  echo "Já existe um plugin de cofre. Nenhum arquivo foi substituído." >&2
  exit 1
fi
stage=$(mktemp -d "$base/.vault-install.XXXXXXXX")
./build.sh "$stage"
install -m 600 package.json vault.ts tui.tsx gui.cjs "$stage"
mv "$stage" "$dest"
echo "Cofre instalado no OpenCode."
