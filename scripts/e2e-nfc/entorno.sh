#!/usr/bin/env bash
# Entorno propio del recorrido del fichaje con NFC: PostgreSQL propio en el 55110, servidor simulado en el 54920 (PostgREST interno en
# 54931) y Next en el 3920. Uso: scripts/e2e-nfc/entorno.sh [arrancar|parar]. Solo para los procesos que este script arrancó: guarda sus pid
# en $DIR/*.pid y para exactamente esos; nunca mata por nombre, porque otros agentes comparten la máquina.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
DIR="${E2E_DIR:-/tmp/nfc-e2e}"
export E2E_DB=nfc_ops E2E_PG_PORT=55110 E2E_PUERTO=54920 E2E_PUERTO_REST=54931 E2E_ORIGEN_APP=http://localhost:3920
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/opskron-entorno/bin/postgrest}"
mkdir -p "$DIR"; chmod 755 "$DIR"
parar_pid() { if [ -f "$1" ]; then kill -- -"$(cat "$1")" 2>/dev/null || kill "$(cat "$1")" 2>/dev/null || true; rm -f "$1"; fi; }
parar() {
  parar_pid "$DIR/next.pid"; parar_pid "$DIR/servidor.pid"
  [ -d "$DIR/data" ] && su postgres -s /bin/bash -c "'$BIN/pg_ctl' -D '$DIR/data' -m immediate stop >/dev/null 2>&1 || true"
  return 0
}
[ "${1:-arrancar}" = "parar" ] && { parar; echo "Entorno de NFC parado."; exit 0; }
parar; sleep 1
rm -rf "$DIR/data"
chown postgres:postgres "$DIR"
su postgres -s /bin/bash -c "'$BIN/initdb' -D '$DIR/data' -U postgres -A trust --no-sync >/dev/null"
su postgres -s /bin/bash -c "'$BIN/pg_ctl' -D '$DIR/data' -w -o \"-p 55110 -c listen_addresses=127.0.0.1 -c unix_socket_directories=$DIR -c fsync=off\" -l '$DIR/pg.log' start >/dev/null"
"$REPO/scripts/e2e-nfc/preparar.sh" | tail -1
cd "$REPO"
setsid node "$REPO/scripts/e2e-nfc/servidor.mjs" > "$DIR/servidor.log" 2>&1 &
echo $! > "$DIR/servidor.pid"
for _ in $(seq 1 60); do curl -sf localhost:54920/salud >/dev/null && grep -q CLAVE_ANONIMA "$DIR/servidor.log" && break; sleep 0.5; done
KEY=$(grep CLAVE_ANONIMA "$DIR/servidor.log" | head -1 | cut -d= -f2)
# No se borra .next: otros recorridos comparten la máquina y Next en desarrollo trabaja en .next/dev.
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54920 NEXT_PUBLIC_SUPABASE_ANON_KEY="$KEY" setsid bash -c 'sleep infinity | node node_modules/next/dist/bin/next dev --webpack -p 3920' > "$DIR/next.log" 2>&1 &
echo $! > "$DIR/next.pid"
for _ in $(seq 1 120); do curl -sf -o /dev/null localhost:3920/acceso && break; sleep 1; done
echo "Entorno listo (app 3920, API simulada 54920, base 55110)."
