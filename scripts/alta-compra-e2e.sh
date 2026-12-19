#!/usr/bin/env bash
# Alta pública y compra de punta a punta contra la API de PRUEBAS de Stripe (nunca cobros reales).
# Levanta un PostgreSQL temporal (puerto ALTA_E2E_PUERTO, 55433 por defecto) y ejecuta scripts/alta-compra-e2e.mjs.
# Requisitos: PostgreSQL con initdb, el catálogo ya creado en Stripe (node scripts/stripe-catalogo.mjs) y, en este entorno, el
# proxy de salida. La clave de Stripe la inyecta la plataforma; sin ella se usa una de relleno que Stripe rechaza.
# Opcional: STRIPE_PORTAL_CONFIG=bpc_... (configuración del portal que dejó stripe-catalogo.mjs).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d /tmp/ops-ac-e2e.XXXXXX)"
PORT="${ALTA_E2E_PUERTO:-55433}"
if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$WORK"; chmod 755 "$WORK"; AS_PG=(su postgres -s /bin/bash -c); else AS_PG=(bash -c); fi
run_pg() { "${AS_PG[@]}" "$1"; }
cleanup() { run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$WORK"; }
trap cleanup EXIT
run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='127.0.0.1' -c fsync=off\" -l '$WORK/log' start >/dev/null"
PGHOST=127.0.0.1 PGPORT="$PORT" PGUSER=postgres NODE_USE_ENV_PROXY=1 node "$REPO/scripts/alta-compra-e2e.mjs"
