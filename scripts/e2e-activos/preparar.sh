#!/usr/bin/env bash
# Base local act_kanten del recorrido de activos y visitas: esquema completo (todas las migraciones) más la
# empresa simulada de scripts/e2e/semilla.sql y los módulos activos y visitas. Solo toca esa base.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-act_kanten}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h localhost -p "${E2E_PG_PORT:-55432}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
# Storage imitado (en Supabase ya existe): tablas mínimas y las políticas del cubo act-archivos.
"${PSQL[@]}" -d "$DB" <<'SQL' >/dev/null
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
create table storage.objects (bucket_id text not null, name text not null, owner uuid, metadata jsonb, primary key (bucket_id, name));
alter table storage.objects enable row level security;
select act.instalar_politicas_storage();
SQL
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql"
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e-activos/semilla.sql"
echo "Base $DB lista."
