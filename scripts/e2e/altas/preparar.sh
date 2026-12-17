#!/usr/bin/env bash
# Crea la base alta_e2e en el clúster propio del bloque (puerto 54500) con el esquema del producto, la
# empresa simulada del recorrido y la planificación publicada de Ana. No toca ninguna otra base.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-alta_e2e}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "${E2E_PG_PORT:-54500}" -U postgres)
"$REPO/scripts/e2e/altas/cluster.sh" start >/dev/null
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null 2>&1
for f in "$REPO"/supabase/migrations/*.sql; do
  [[ "$(basename "$f")" > "20261227999999" ]] && continue
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql"
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/altas/semilla-altas.sql"
echo "Base $DB lista."
