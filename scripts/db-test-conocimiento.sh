#!/usr/bin/env bash
# Pruebas de base de datos de la base de conocimiento, el asistente y el correo (migración 20261218).
# Usa el PostgreSQL local indicado por KB_PG (por defecto localhost:55432, usuario postgres) y una
# base propia que crea y borra, con prefijo kb_. Aplica el entorno simulado de Supabase y todas las
# migraciones hasta la 20261218 incluida, y ejecuta la prueba 07 con pg_prove.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
HOST="${KB_PG_HOST:-localhost}"; PORT="${KB_PG_PORT:-55432}"; USR="${KB_PG_USER:-postgres}"
DB="kb_test_$$"
PSQL=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$HOST" -p "$PORT" -U "$USR")
cleanup() { "${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT
"${PSQL[@]}" -d postgres -c "create database $DB" >/dev/null
"${PSQL[@]}" -d "$DB" -c "create extension pgtap" >/dev/null
"${PSQL[@]}" -d "$DB" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do
  n="$(basename "$f")"
  # Solo lo anterior a la migración de cobro y esta: otras migraciones en curso no deben bloquear la prueba.
  [[ "$n" > "20261218999999" ]] && continue
  "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null
done
FILES=("$REPO"/supabase/tests/database/07_conocimiento_y_asistente.test.sql)
[ "$#" -gt 0 ] && FILES=("$@")
pg_prove --verbose -h "$HOST" -p "$PORT" -U "$USR" -d "$DB" "${FILES[@]}"
