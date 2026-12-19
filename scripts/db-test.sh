#!/usr/bin/env bash
# Pruebas de base de datos: levanta un PostgreSQL temporal, carga el entorno simulado de
# Supabase, aplica las migraciones en orden y ejecuta las pruebas pgTAP con pg_prove.
# Uso: scripts/db-test.sh [archivo.test.sql ...]   (sin argumentos, ejecuta todas)
# DB_TEST_HORA="2026-12-18 23:30:00" fija la hora UTC del servidor con libfaketime (paquete faketime), para
# reproducir los casos en que la fecha de Madrid difiere de la UTC. Sin la variable se usa el reloj real.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$BIN/initdb" ] || { echo "No encuentro PostgreSQL (initdb). Instale postgresql y postgresql-NN-pgtap." >&2; exit 2; }
command -v pg_prove >/dev/null || { echo "Falta pg_prove (libtap-parser-sourcehandler-pgtap-perl)." >&2; exit 2; }

WORK="$(mktemp -d /tmp/ops-db.XXXXXX)"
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
FT=""
if [ -n "${DB_TEST_HORA:-}" ]; then
  LIBFT="$(ls /usr/lib/*/faketime/libfaketime.so.1 2>/dev/null | head -1)"
  [ -n "$LIBFT" ] || { echo "Falta libfaketime (paquete faketime) para DB_TEST_HORA." >&2; exit 2; }
  FT="LD_PRELOAD='$LIBFT' FAKETIME='@$DB_TEST_HORA' FAKETIME_DONT_RESET=1 TZ=UTC"
fi
run_pg "$FT '$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"

PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres)
"${PSQL[@]}" -d postgres -c "create database ops_test" >/dev/null
"${PSQL[@]}" -d ops_test -c "create extension pgtap" >/dev/null
"${PSQL[@]}" -d ops_test -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null

# DB_TEST_MIGRACIONES permite apuntar a una copia alterada (pruebas de mutantes).
for f in "${DB_TEST_MIGRACIONES:-$REPO/supabase/migrations}"/*.sql; do
  echo "# migración: $(basename "$f")"
  "${PSQL[@]}" -d ops_test -f "$f" >/dev/null
done

if [ "$#" -gt 0 ]; then FILES=("$@"); else FILES=("$REPO"/supabase/tests/database/*.test.sql); fi
pg_prove --verbose -h "$WORK" -p "$PORT" -U postgres -d ops_test "${FILES[@]}"
