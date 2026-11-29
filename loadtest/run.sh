#!/usr/bin/env bash

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/.." && pwd)"
cd "$ROOT"

wait_pg() {
  local url="$1"
  for _ in $(seq 1 60); do
    if psql "$url" -c "SELECT 1" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "postgres が起動しません: $url" >&2
  return 1
}

stop_stack() {
  docker compose -f compose.yaml down --remove-orphans 2>/dev/null || true
}

start_stack() {
  stop_stack
  docker compose -f compose.yaml up -d --wait postgres
  wait_pg "postgres://app:app@127.0.0.1:5432/app?sslmode=disable"
  echo "Applying backend/db/ch04/datadog.sql..."
  psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -v ON_ERROR_STOP=1 -f "$ROOT/backend/db/ch04/datadog.sql"
  echo "Starting postgres-replica..."
  docker compose -f compose.yaml up -d --wait postgres-replica
  echo "Starting datadog-agent..."
  docker compose -f compose.yaml up -d --wait datadog-agent
  echo "Starting redis..."
  docker compose -f compose.yaml up -d --wait redis
  echo "Building backend..."
  docker compose -f compose.yaml build backend
  docker compose -f compose.yaml up -d --no-deps --wait backend
  for _ in $(seq 1 90); do
    if curl -sf "http://127.0.0.1:8080/health" >/dev/null; then
      return 0
    fi
    sleep 1
  done
  echo "backend health check failed: http://127.0.0.1:8080/health" >&2
  return 1
}

trap stop_stack EXIT

echo "Cleaning previous loadtest data..."
"$DIR/cleanup.sh"

echo "Starting load test stack..."
start_stack

echo "Creating loadtest/seed.sql..."
python3 "$DIR/generate_loadtest_seed.py"
echo "Seeding from loadtest/seed.sql..."
psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -v ON_ERROR_STOP=1 -f "$DIR/seed.sql"

echo "Applying backend/db/ch04/create_index_for_gacha_results.sql..."
psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -v ON_ERROR_STOP=1 -f "$ROOT/backend/db/ch04/create_index_for_gacha_results.sql"

echo "Applying backend/db/ch04/create_user_coins.sql..."
psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -v ON_ERROR_STOP=1 -f "$ROOT/backend/db/ch04/create_user_coins.sql"

echo "Applying backend/db/ch04/add_coin_histories_user_id.sql..."
psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -v ON_ERROR_STOP=1 -f "$ROOT/backend/db/ch04/add_coin_histories_user_id.sql"

echo "Waiting for replica to catch up..."
caught_up=0
for _ in $(seq 1 120); do
  primary_lsn="$(psql "postgres://app:app@127.0.0.1:5432/app?sslmode=disable" -Atc "SELECT pg_current_wal_lsn()")"
  replay_lsn="$(psql "postgres://app:app@127.0.0.1:5435/app?sslmode=disable" -Atc "SELECT pg_last_wal_replay_lsn()")"
  if [[ -n "$primary_lsn" && "$primary_lsn" == "$replay_lsn" ]]; then
    caught_up=1
    break
  fi
  sleep 1
done
if [[ "$caught_up" -ne 1 ]]; then
  echo "replica did not catch up" >&2
  exit 1
fi

echo "Running k6..."
"$DIR/run_only_loadtest.sh"

echo "Stopping load test stack..."
stop_stack
trap - EXIT
