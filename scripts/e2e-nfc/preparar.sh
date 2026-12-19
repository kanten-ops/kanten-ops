#!/usr/bin/env bash
# Base nfc_ops del recorrido del fichaje con NFC, en el PostgreSQL propio de este recorrido (puerto 55110): todas las migraciones, la empresa
# simulada de scripts/e2e/semilla.sql y lo propio de este bloque (módulos, claves maestras ficticias y una placa de la otra empresa).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-nfc_ops}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "${E2E_PG_PORT:-55110}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql"
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e-nfc/semilla.sql"
echo "Base $DB lista."
