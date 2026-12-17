#!/usr/bin/env bash
# Reinicia el entorno del recorrido de ALTAS: recrea alta_e2e y arranca el servidor simulado (que
# imita Supabase, incluida la función de borde alta-invitacion) en el puerto 54510, con PostgREST
# real en el 54511. Necesita el binario de PostgREST (E2E_POSTGREST).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
export E2E_DB="${E2E_DB:-alta_e2e}" E2E_PG_PORT="${E2E_PG_PORT:-54500}" E2E_PUERTO="${E2E_PUERTO:-54510}" E2E_PUERTO_REST="${E2E_PUERTO_REST:-54511}"
export E2E_PSQL="${E2E_PSQL:-/usr/lib/postgresql/16/bin/psql}"
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}"
pkill -f servidor-altas.mjs 2>/dev/null || true
pkill -f "postgrest-$E2E_DB.conf" 2>/dev/null || true
sleep 1
"$REPO/scripts/e2e/altas/preparar.sh" | tail -1
(setsid nohup node "$REPO/scripts/e2e/altas/servidor-altas.mjs" > "${E2E_LOG:-/tmp/servidor-altas.log}" 2>&1 &)
for _ in $(seq 1 40); do curl -sf "localhost:$E2E_PUERTO/salud" >/dev/null && break; sleep 0.5; done
echo "Servidor simulado listo en $E2E_PUERTO."
