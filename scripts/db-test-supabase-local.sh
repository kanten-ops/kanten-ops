#!/usr/bin/env bash
# Ejecuta las pruebas pgTAP contra el Supabase LOCAL (el que arranca `supabase start`).
# Requisitos: Docker (Colima) encendido y `supabase start` ya ejecutado. Solo datos sintéticos.
# Antes de la primera vez y tras cada cambio de migraciones: `supabase db reset`.
# Uso: scripts/db-test-supabase-local.sh
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CT="$(docker ps --format '{{.Names}}' | grep -E '^supabase_db_' | head -1)"
[ -n "$CT" ] || { echo "No encuentro el contenedor de Supabase. ¿Ejecutó 'supabase start'?" >&2; exit 2; }
echo "# Contenedor: $CT"

docker exec "$CT" rm -rf /tmp/kt
docker cp "$REPO/supabase/tests" "$CT:/tmp/kt"
docker exec "$CT" psql -U postgres -d postgres -X -q -c "create extension if not exists pgtap with schema public" >/dev/null

TOTAL_OK=0; TOTAL_NOK=0; FALLOS=0
for f in "$REPO"/supabase/tests/database/*.test.sql; do
  n="$(basename "$f")"
  echo "# --- $n"
  OUT="$(docker exec -w /tmp/kt/database "$CT" psql -U postgres -d postgres -X -q -t -A -f "/tmp/kt/database/$n" 2>&1)"
  OK="$(printf '%s\n' "$OUT" | grep -c '^ok ')"
  NOK="$(printf '%s\n' "$OUT" | grep -c '^not ok ')"
  ERR="$(printf '%s\n' "$OUT" | grep -c 'ERROR:')"
  echo "ok=$OK  fallan=$NOK  errores_sql=$ERR"
  printf '%s\n' "$OUT" | grep -E '^not ok |ERROR:' | head -15
  TOTAL_OK=$((TOTAL_OK+OK)); TOTAL_NOK=$((TOTAL_NOK+NOK)); FALLOS=$((FALLOS+ERR))
done
echo "# TOTAL: ok=$TOTAL_OK fallan=$TOTAL_NOK errores_sql=$FALLOS"
[ "$TOTAL_NOK" -eq 0 ] && [ "$FALLOS" -eq 0 ]
