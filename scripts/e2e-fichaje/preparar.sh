#!/usr/bin/env bash
# Base fich_app para el recorrido de métodos de fichaje: esquema completo (todas las migraciones), la
# empresa simulada de scripts/e2e/semilla.sql, un Storage imitado y la semilla de este bloque.
# Usa el PostgreSQL local (localhost:55432). Solo toca bases con el prefijo fich_.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-fich_app}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h localhost -p "${E2E_PG_PORT:-55432}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
# Storage imitado (en Supabase ya existe): tablas mínimas y las políticas del cubo fichaje-fotos.
"${PSQL[@]}" -d "$DB" <<'SQL' >/dev/null
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean not null default false);
create table storage.objects (bucket_id text not null, name text not null, owner uuid, metadata jsonb, primary key (bucket_id, name));
alter table storage.objects enable row level security;
select fich.instalar_politicas_storage();
SQL
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e-fichaje/semilla.sql"
echo "Base $DB lista."
