#!/usr/bin/env bash
# Pruebas de base de datos: levanta un PostgreSQL temporal, carga el entorno simulado de
# Supabase, aplica las migraciones en orden y ejecuta las pruebas pgTAP con pg_prove.
# Uso: scripts/db-test.sh [archivo.test.sql ...]   (sin argumentos, ejecuta todas)
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$BIN/initdb" ] || { echo "No encuentro PostgreSQL (initdb). Instale postgresql y postgresql-NN-pgtap." >&2; exit 2; }
command -v pg_prove >/dev/null || { echo "Falta pg_prove (libtap-parser-sourcehandler-pgtap-perl)." >&2; exit 2; }

WORK="$(mktemp -d /tmp/kanten-db.XXXXXX)"
PORT="${DB_TEST_PORT:-54329}"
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
"${PSQL[@]}" -d kanten_test -c "create extension pgtap" >/dev/null
"${PSQL[@]}" -d kanten_test -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null

# DB_TEST_MIGRACIONES permite apuntar a una copia alterada (pruebas de mutantes).
for f in "${DB_TEST_MIGRACIONES:-$REPO/supabase/migrations}"/*.sql; do
  echo "# migración: $(basename "$f")"
  "${PSQL[@]}" -d kanten_test -f "$f" >/dev/null
done

if [ "$#" -gt 0 ]; then FILES=("$@"); else FILES=("$REPO"/supabase/tests/database/*.test.sql); fi
pg_prove --verbose -h "$WORK" -p "$PORT" -U postgres -d kanten_test "${FILES[@]}"
