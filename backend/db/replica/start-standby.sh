#!/bin/bash

set -euo pipefail

PGDATA="${PGDATA:-/var/lib/postgresql/18/docker}"

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  rm -rf "$PGDATA"
  mkdir -p "$(dirname "$PGDATA")"
  chown postgres:postgres "$(dirname "$PGDATA")"
  echo "Taking base backup from primary..."
  until gosu postgres pg_basebackup \
    -h postgres \
    -p 5432 \
    -U replicator \
    -D "$PGDATA" \
    -Fp -Xs -R -c fast
  do
    echo "primary is not ready for replication, retrying..."
    rm -rf "$PGDATA"
    sleep 2
  done
fi

exec gosu postgres postgres \
  -c shared_preload_libraries=pg_stat_statements,auto_explain \
  -c pg_stat_statements.track=all \
  -c track_activity_query_size=4096 \
  -c "log_line_prefix=%m:%r:%u@%d:[%p]:%l:%e:%s:%v:%x:%c:%q%a:" \
  -c auto_explain.log_format=json \
  -c auto_explain.log_min_duration=1000 \
  -c auto_explain.log_analyze=on \
  -c auto_explain.log_buffers=on \
  -c auto_explain.log_timing=off \
  -c auto_explain.log_triggers=on \
  -c auto_explain.log_verbose=on \
  -c auto_explain.log_nested_statements=on \
  -c auto_explain.sample_rate=1 \
  -c shared_buffers=128MB \
  -c max_connections=50 \
  -c work_mem=4MB \
  -c maintenance_work_mem=64MB \
  -c effective_cache_size=384MB \
  -c wal_level=replica \
  -c max_wal_senders=10 \
  -c max_replication_slots=10 \
  -c hot_standby=on
