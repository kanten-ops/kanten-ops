#!/usr/bin/env bash
# Entorno propio del recorrido de nómina y firma: base nomina_app en el PostgreSQL local (55432), servidor
# simulado en el puerto 54800 (PostgREST en 54801) y Next en el 3600. No toca los puertos 3100 y 54321 de
# otros recorridos. Uso: scripts/e2e/entorno-nomina.sh [parar]
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export PATH="/usr/lib/postgresql/16/bin:$PATH"
export E2E_DB=nomina_app E2E_PUERTO=54800 E2E_PUERTO_REST=54801
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}"
export E2E_APP=http://localhost:3600
PIDS=/tmp/entorno-nomina.pids
parar() {
  [ -f "$PIDS" ] && { while read -r p; do kill "$p" 2>/dev/null || true; done < "$PIDS"; rm -f "$PIDS"; }
  # PostgREST del servidor simulado: solo el que usa nuestro archivo de configuración.
  pkill -f "postgrest-nomina_app.conf" 2>/dev/null || true
}
parar
[ "${1:-}" = "parar" ] && exit 0
"$REPO/scripts/e2e/preparar.sh" | tail -1
psql -X -q -v ON_ERROR_STOP=1 -h localhost -p 55432 -U postgres -d nomina_app -f "$REPO/scripts/e2e/semilla-nomina.sql" >/dev/null
(nohup node "$REPO/scripts/e2e/servidor-simulado.mjs" > /tmp/nomina-servidor.log 2>&1 & echo $! >> "$PIDS")
for _ in $(seq 1 40); do curl -sf localhost:54800/salud >/dev/null && break; sleep 0.5; done
CLAVE="$(grep -m1 '^CLAVE_ANONIMA=' /tmp/nomina-servidor.log | cut -d= -f2)"
cd "$REPO"
(NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54800 NEXT_PUBLIC_SUPABASE_ANON_KEY="$CLAVE" nohup npx next dev --webpack -p 3600 > /tmp/nomina-next.log 2>&1 & echo $! >> "$PIDS")
for _ in $(seq 1 120); do curl -sf -o /dev/null http://localhost:3600/acceso && break; sleep 1; done
echo "Listo: app en http://localhost:3600, servidor simulado en :54800, base nomina_app."
