#!/usr/bin/env bash
# Extremo a extremo de la subetapa 1.3 sin hardware: PostgreSQL temporal con las migraciones y
# scripts/dispositivos-e2e.ts (WebCrypto, función de borde y herramienta de provisión simulada).
# Uso: scripts/db-test-dispositivos-e2e.sh
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$BIN/initdb" ] || { echo "No encuentro PostgreSQL (initdb)." >&2; exit 2; }

WORK="$(mktemp -d /tmp/kanten-e2e.XXXXXX)"
PORT="${DB_TEST_PORT:-54331}"
if [ "$(id -u)" -eq 0 ]; then
  chown postgres:postgres "$WORK"; chmod 755 "$WORK"
  AS_PG=(su postgres -s /bin/bash -c)
else
  AS_PG=(bash -c)
fi
run_pg() { "${AS_PG[@]}" "$1"; }
cleanup() {
  run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"
  rm -rf "$WORK"
}
trap cleanup EXIT

run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres)
"${PSQL[@]}" -d postgres -c "create database kanten_test" >/dev/null
"${PSQL[@]}" -d kanten_test -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d kanten_test -f "$f" >/dev/null
done

PGHOST="$WORK" PGPORT="$PORT" PSQL="$BIN/psql" node "$REPO/scripts/dispositivos-e2e.ts"
