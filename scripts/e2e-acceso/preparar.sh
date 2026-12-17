#!/usr/bin/env bash
# Base acceso_app para el recorrido de acceso y dispositivos: esquema completo (todas las migraciones), la empresa
# simulada de scripts/e2e/semilla.sql y los módulos que necesita el recorrido. Usa el PostgreSQL local
# (localhost:54900) y solo toca bases con el prefijo acceso_.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-acceso_app}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h localhost -p "${E2E_PG_PORT:-54900}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql" >/dev/null
"${PSQL[@]}" -d "$DB" <<'SQL' >/dev/null
-- El recorrido ficha por QR y por PIN: A contrata los métodos de fichaje.
insert into core.modulo_tenant (tenant_id, modulo, activo)
select id, 'metodos_fichaje', true from core.tenant where nombre = 'Empresa Piloto Simulada';
SQL
echo "Base $DB lista."
