#!/usr/bin/env bash
# Entorno propio del recorrido de acceso: un PostgreSQL temporal en el puerto 54900 (base acceso_app), el servidor
# simulado en el 54910 (PostgREST en el 54911) y Next en el 3700. No toca ningún otro puerto ni base.
# Uso: scripts/e2e-acceso/entorno.sh [parar]
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
export PATH="$BIN:$PATH"
export E2E_DB=acceso_app E2E_PG_PORT=54900 E2E_PUERTO=54910 E2E_PUERTO_REST=54911
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}"
export E2E_APP=http://localhost:3700
PIDS=/tmp/entorno-acceso.pids
PGDIR=/tmp/acceso-pg
parar() {
  [ -f "$PIDS" ] && { while read -r p; do kill "$p" 2>/dev/null || true; done < "$PIDS"; rm -f "$PIDS"; }
  pkill -f "postgrest-acceso_app.conf" 2>/dev/null || true
  [ -d "$PGDIR/data" ] && su postgres -s /bin/bash -c "$BIN/pg_ctl -D $PGDIR/data -m immediate stop" >/dev/null 2>&1 || true
}
parar
[ "${1:-}" = "parar" ] && exit 0
rm -rf "$PGDIR"; mkdir -p "$PGDIR"; chown postgres:postgres "$PGDIR"
su postgres -s /bin/bash -c "$BIN/initdb -D $PGDIR/data -U postgres -A trust --no-sync >/dev/null"
su postgres -s /bin/bash -c "$BIN/pg_ctl -D $PGDIR/data -w -o '-p 54900 -c listen_addresses=127.0.0.1 -c fsync=off' -l $PGDIR/log start >/dev/null"
"$REPO/scripts/e2e-acceso/preparar.sh" | tail -1
(cd "$REPO" && nohup node scripts/e2e-acceso/servidor.mjs > /tmp/acceso-servidor.log 2>&1 & echo $! >> "$PIDS")
for _ in $(seq 1 40); do curl -sf localhost:54910/salud >/dev/null && break; sleep 0.5; done
CLAVE="$(grep -m1 '^CLAVE_ANONIMA=' /tmp/acceso-servidor.log | cut -d= -f2)"
cd "$REPO"
(NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54910 NEXT_PUBLIC_SUPABASE_ANON_KEY="$CLAVE" nohup npx next dev --webpack -p 3700 > /tmp/acceso-next.log 2>&1 & echo $! >> "$PIDS")
for _ in $(seq 1 120); do curl -sf -o /dev/null http://localhost:3700/acceso && break; sleep 1; done
echo "Listo: app en http://localhost:3700, servidor simulado en :54910, PostgreSQL en :54900, base acceso_app."
