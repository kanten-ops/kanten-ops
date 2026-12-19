#!/usr/bin/env bash
# Recorrido de punta a punta de las integraciones (API de lectura, webhooks firmados, exportaciones y conector de ejemplo) contra una base
# PostgreSQL real y propia: levanta un clúster temporal, aplica las migraciones y una empresa ficticia, y ejecuta recorrido.mjs, que arranca
# la API (la misma lógica compartida que la función de borde), un receptor de webhooks y el conector de ejemplo. Solo datos sintéticos.
# Uso: scripts/e2e-integraciones/recorrido.sh
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$BIN/initdb" ] || { echo "No encuentro PostgreSQL (initdb)." >&2; exit 2; }
WORK="$(mktemp -d /tmp/ops-int.XXXXXX)"
PORT="${E2E_INT_PG_PORT:-54337}"
if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$WORK"; chmod 755 "$WORK"; AS_PG=(su postgres -s /bin/bash -c); else AS_PG=(bash -c); fi
run_pg() { "${AS_PG[@]}" "$1"; }
cleanup() { run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$WORK"; }
trap cleanup EXIT
run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres)
"${PSQL[@]}" -d postgres -c "create database ops_int" >/dev/null
"${PSQL[@]}" -d ops_int -c "create extension pgtap" >/dev/null
"${PSQL[@]}" -d ops_int -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do "${PSQL[@]}" -d ops_int -f "$f" >/dev/null 2>&1 || { echo "Falla la migración $(basename "$f")" >&2; "${PSQL[@]}" -d ops_int -f "$f" >/dev/null; exit 1; }; done
# En la base de recorrido el rol de borde puede iniciar sesión (en un proyecto real su credencial la da el entorno, nunca una migración).
"${PSQL[@]}" -d ops_int -c "alter role ops_integracion login" -c "alter role ops_entrega login" >/dev/null
export E2E_INT_SOCKET="$WORK" E2E_INT_PORT="$PORT" E2E_INT_DB=ops_int E2E_INT_PSQL="$BIN/psql" E2E_INT_REPO="$REPO"
node "$REPO/scripts/e2e-integraciones/recorrido.mjs"
