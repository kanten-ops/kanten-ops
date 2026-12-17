#!/usr/bin/env bash
# Crea la base local app_kanten con el esquema del producto y la empresa simulada del recorrido de
# navegador. Usa el PostgreSQL local (localhost:55432, usuario postgres). No toca ninguna otra base.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-app_kanten}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h localhost -p "${E2E_PG_PORT:-55432}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
# Todas las migraciones, en orden, y la biblioteca de plataforma de la base de conocimiento.
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/seed/biblioteca_plataforma.sql" >/dev/null || { echo "Falló la biblioteca"; exit 1; }
# Empresas del recorrido (A con módulos de conocimiento y asistente, B sin ellos) y las cuatro de demostración.
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql"
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla-demo.sql"
# El esquema api es el único que expone PostgREST: el rol de la API solo necesita lo ya concedido.
echo "Base $DB lista."
