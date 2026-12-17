#!/usr/bin/env bash
# Entorno propio de los recorridos de la interfaz (bloque ui): PostgreSQL propio en el 57210, servidor simulado en el 57211 (PostgREST interno en 57212) y
# Next en el 57213. Uso: scripts/e2e-ui/entorno.sh [arrancar|parar]. Solo para los procesos que este script arrancó: guarda sus
# pid en $DIR/*.pid y para exactamente esos; nunca mata por nombre, porque otros agentes comparten la máquina.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
DIR="${E2E_DIR:-/tmp/ui-e2e}"
export E2E_DB=ui_kanten E2E_APP=http://localhost:57213 E2E_PG_PORT=57210 E2E_PUERTO=57211 E2E_PUERTO_REST=57212 E2E_ORIGEN_APP=http://localhost:57213
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}"
mkdir -p "$DIR"; chmod 755 "$DIR"
parar_pid() { if [ -f "$1" ]; then kill -- -"$(cat "$1")" 2>/dev/null || kill "$(cat "$1")" 2>/dev/null || true; rm -f "$1"; fi; }
parar() {
  parar_pid "$DIR/next.pid"; parar_pid "$DIR/servidor.pid"
  [ -d "$DIR/data" ] && su postgres -s /bin/bash -c "'$BIN/pg_ctl' -D '$DIR/data' -m immediate stop >/dev/null 2>&1 || true"
  return 0
}
[ "${1:-arrancar}" = "parar" ] && { parar; echo "Entorno de pausas parado."; exit 0; }
parar; sleep 1
rm -rf "$DIR/data"
chown postgres:postgres "$DIR"
su postgres -s /bin/bash -c "'$BIN/initdb' -D '$DIR/data' -U postgres -A trust --no-sync >/dev/null"
su postgres -s /bin/bash -c "'$BIN/pg_ctl' -D '$DIR/data' -w -o \"-p 57210 -c listen_addresses=127.0.0.1 -c unix_socket_directories=$DIR -c fsync=off\" -l '$DIR/pg.log' start >/dev/null"
"$REPO/scripts/e2e-pausas/preparar.sh" | tail -1
cd "$REPO"
setsid node "$REPO/scripts/e2e/servidor-simulado.mjs" > "$DIR/servidor.log" 2>&1 &
echo $! > "$DIR/servidor.pid"
for _ in $(seq 1 60); do curl -sf localhost:57211/salud >/dev/null && grep -q CLAVE_ANONIMA "$DIR/servidor.log" && break; sleep 0.5; done
KEY=$(grep CLAVE_ANONIMA "$DIR/servidor.log" | head -1 | cut -d= -f2)
rm -rf "$REPO/.next"
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:57211 NEXT_PUBLIC_SUPABASE_ANON_KEY="$KEY" setsid bash -c 'sleep infinity | node node_modules/next/dist/bin/next dev --webpack -p 57213' > "$DIR/next.log" 2>&1 &
echo $! > "$DIR/next.pid"
for _ in $(seq 1 120); do curl -sf -o /dev/null localhost:57213/acceso && break; sleep 1; done
echo "Entorno listo (app 57213, API simulada 57211, base 57210)."
