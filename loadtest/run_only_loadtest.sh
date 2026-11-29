#!/usr/bin/env bash

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/.." && pwd)"
cd "$ROOT"

mkdir -p "$DIR/results"
chmod -R a+rwX "$DIR/results" 2>/dev/null || true
docker rm -f gacha-station-k6 >/dev/null 2>&1 || true

docker run --rm --name gacha-station-k6 --network host \
  --cpus 1 \
  --memory 4g \
  -v "$DIR:/work" \
  -e "METRICS_PATH=/work/results/run-metrics.json" \
  -e "K6_WEB_DASHBOARD=false" \
  -w /work \
  grafana/k6:0.54.0 \
  run /work/k6/scenario.js

echo "k6 metrics: $DIR/results/run-metrics.json"
