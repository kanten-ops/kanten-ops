#!/usr/bin/env bash
# Entorno propio del recorrido de horas por cliente: base horas_app en el PostgreSQL local (puerto 55460 por defecto), servidor simulado en el puerto 54721
# (PostgREST en 54722) y Next en el 3721. No toca los puertos de otros recorridos. Uso: scripts/e2e/horas/entorno.sh [parar]
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
export PATH="/usr/lib/postgresql/16/bin:$PATH"
export E2E_PG_PORT="${E2E_PG_PORT:-55460}" E2E_DB=horas_app E2E_PUERTO=54721 E2E_PUERTO_REST=54722
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}"
export E2E_APP=http://localhost:3721
PIDS=/tmp/entorno-horas.pids
parar() {
  [ -f "$PIDS" ] && { while read -r p; do kill "$p" 2>/dev/null || true; done < "$PIDS"; rm -f "$PIDS"; }
  pkill -f "postgrest-horas_app.conf" 2>/dev/null || true
}
parar
[ "${1:-}" = "parar" ] && exit 0
"$REPO/scripts/e2e/preparar.sh" | tail -1
for s in semilla-nomina.sql horas/semilla.sql; do
  psql -X -q -v ON_ERROR_STOP=1 -h localhost -p ${E2E_PG_PORT:-55432} -U postgres -d horas_app -f "$REPO/scripts/e2e/$s" >/dev/null
done
(nohup node "$REPO/scripts/e2e/servidor-simulado.mjs" > /tmp/horas-servidor.log 2>&1 & echo $! >> "$PIDS")
for _ in $(seq 1 40); do curl -sf localhost:54721/salud >/dev/null && break; sleep 0.5; done
CLAVE="$(grep -m1 '^CLAVE_ANONIMA=' /tmp/horas-servidor.log | cut -d= -f2)"
cd "$REPO"
(NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54721 NEXT_PUBLIC_SUPABASE_ANON_KEY="$CLAVE" nohup npx next dev --webpack -p 3721 > /tmp/horas-next.log 2>&1 & echo $! >> "$PIDS")
for _ in $(seq 1 120); do curl -sf -o /dev/null http://localhost:3721/acceso && break; sleep 1; done
echo "Listo: app en http://localhost:3721, servidor simulado en :54721, base horas_app."
