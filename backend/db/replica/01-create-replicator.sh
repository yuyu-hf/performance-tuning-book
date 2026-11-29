#!/bin/bash

set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD 'replicator';
SQL

line="host replication replicator all scram-sha-256"
if ! grep -qF "$line" "$PGDATA/pg_hba.conf"; then
  echo "$line" >> "$PGDATA/pg_hba.conf"
fi
pg_ctl reload -D "$PGDATA"
