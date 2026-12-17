#!/usr/bin/env bash
# Base de datos del recorrido del bloque rejilla: esquema del producto hasta la migración de planificación
# completa y datos sintéticos. No toca ninguna otra base. Variables: E2E_DB (rej_app), E2E_PG_PORT (55432).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-rej_app}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h localhost -p "${E2E_PG_PORT:-55432}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  n="$(basename "$f")"
  [[ "$n" > "20261217999999" && "$n" != 20261223000100_* ]] && continue
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/rejilla/semilla.sql"
echo "Base $DB lista."
