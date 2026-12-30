#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DIST_DIR="$ROOT_DIR/dist"
OUT_ZIP="$DIST_DIR/volt-link-playable.zip"

mkdir -p "$DIST_DIR"
rm -f "$OUT_ZIP"

(
  cd "$ROOT_DIR/docs"
  zip -r -9 "$OUT_ZIP" .
)

echo "Built $OUT_ZIP"
unzip -l "$OUT_ZIP"
