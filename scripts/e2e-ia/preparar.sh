#!/usr/bin/env bash
# Base ia_app para el recorrido del asistente externo: esquema completo (todas las migraciones), la biblioteca de
# plataforma, las dos empresas simuladas de scripts/e2e/semilla.sql y la semilla de este bloque. Usa el PostgreSQL
# del recorrido (127.0.0.1:55000). Solo toca la base ia_app.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-ia_app}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "${E2E_PG_HOST:-127.0.0.1}" -p "${E2E_PG_PORT:-55000}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null 2>&1
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/seed/biblioteca_plataforma.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e-ia/semilla.sql"
echo "Base $DB lista."
