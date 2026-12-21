#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PLUGINS_DIR="${ANTIGRAVITY_PLUGINS_DIR:-$HOME/.gemini/config/plugins}"
DEST="$PLUGINS_DIR/atomic-orca-cat"

if [[ "${1:-}" == "--uninstall" ]]; then
  rm -rf "$DEST"
  echo "Removed $DEST"
  exit 0
fi

rm -rf "$DEST"
mkdir -p "$DEST"

for f in plugin.json mcp_config.json hooks.json README.md LICENSE; do
  [[ -f "$REPO_ROOT/$f" ]] && cp "$REPO_ROOT/$f" "$DEST/$f"
done

for d in skills agents lib server scripts assets; do
  [[ -d "$REPO_ROOT/$d" ]] && cp -R "$REPO_ROOT/$d" "$DEST/$d"
done

if [[ -f "$REPO_ROOT/ui/stage.html" ]]; then
  mkdir -p "$DEST/ui"
  cp "$REPO_ROOT/ui/stage.html" "$DEST/ui/stage.html"
fi

mkdir -p "$DEST/docs"
for df in atomic-orca-cat.jpg cast.svg; do
  [[ -f "$REPO_ROOT/docs/$df" ]] && cp "$REPO_ROOT/docs/$df" "$DEST/docs/$df"
done
if [[ -d "$REPO_ROOT/docs/cast" ]]; then
  cp -R "$REPO_ROOT/docs/cast" "$DEST/docs/cast"
fi

chmod +x "$DEST/scripts/orca-hook.mjs" "$DEST/server/mcp-server.mjs" "$DEST/scripts/install-local.sh" 2>/dev/null || true
echo "Installed atomic-orca-cat to $DEST"
