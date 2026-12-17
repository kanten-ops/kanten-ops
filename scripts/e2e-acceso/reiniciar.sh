#!/usr/bin/env bash
# Deja el entorno de acceso como nuevo sin tocar Next ni el clúster: recrea la base acceso_app y reinicia el servidor simulado.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export PATH="/usr/lib/postgresql/16/bin:$PATH"
export E2E_DB=acceso_app E2E_PG_PORT=54900 E2E_PUERTO=54910 E2E_PUERTO_REST=54911 E2E_APP=http://localhost:3700
export E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}"
pkill -f "scripts/e2e-acceso/servidor.mjs" 2>/dev/null || true
pkill -f "postgrest-acceso_app.conf" 2>/dev/null || true
sleep 1
"$REPO/scripts/e2e-acceso/preparar.sh" | tail -1
(cd "$REPO" && nohup node scripts/e2e-acceso/servidor.mjs > /tmp/acceso-servidor.log 2>&1 &)
for _ in $(seq 1 40); do curl -sf localhost:54910/salud >/dev/null && break; sleep 0.5; done
echo "Servidor listo."
