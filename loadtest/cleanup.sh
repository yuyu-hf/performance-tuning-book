#!/usr/bin/env bash

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/.." && pwd)"
cd "$ROOT"

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "Docker Compose が必要です" >&2
  exit 1
fi

echo "Stopping compose project and removing volumes..."
docker compose -f compose.yaml down --remove-orphans --volumes

if [[ -d "$DIR/results" ]]; then
  find "$DIR/results" -mindepth 1 ! -name '.gitkeep' -exec rm -rf {} +
fi

echo "Cleanup complete."
