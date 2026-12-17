#!/usr/bin/env bash
# Base local eq_e2e del recorrido de EQUIPO: esquema completo (todas las migraciones, con un Realtime imitado creado ANTES
# para que la migración instale las políticas reales de realtime.messages) más la empresa simulada de scripts/e2e/semilla.sql
# y el módulo equipo. Solo toca esa base.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
DB="${E2E_DB:-eq_e2e}"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h localhost -p "${E2E_PG_PORT:-55200}" -U postgres)
"${PSQL[@]}" -d postgres -c "drop database if exists $DB" -c "create database $DB"
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
"${PSQL[@]}" -d "$DB" <<'SQL' >/dev/null
-- Realtime imitado: en Supabase existen realtime.messages, realtime.topic() y realtime.send(). Aquí send() deja la fila en messages
-- y el servidor de pruebas la lee y la reenvía por el WebSocket. NO es Supabase Realtime.
create schema realtime;
create table realtime.messages (id bigserial primary key, topic text not null, extension text not null default 'broadcast', event text, payload jsonb, private boolean default true, inserted_at timestamptz not null default now());
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql security definer
  as $$ insert into realtime.messages (topic, event, payload, private) values (topic, event, payload, private) $$;
grant usage on schema realtime to authenticated, anon, service_role;
SQL
for f in "$REPO"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null 2>&1 || { echo "Falló $f"; exit 1; }
done
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e/semilla.sql"
"${PSQL[@]}" -d "$DB" -f "$REPO/scripts/e2e-equipo/semilla.sql"
echo "Base $DB lista."
