#!/usr/bin/env bash
# Reinicia el entorno de navegador: para el servidor simulado, recrea la base app_kanten con la
# empresa simulada y vuelve a arrancar el servidor. Necesita el binario de PostgREST en el PATH.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
pkill -f servidor-simulado.mjs 2>/dev/null || true
pkill -x postgrest 2>/dev/null || true
sleep 1
"$REPO/scripts/e2e/preparar.sh" | tail -1
(nohup node "$REPO/scripts/e2e/servidor-simulado.mjs" > "${E2E_LOG:-/tmp/servidor-simulado.log}" 2>&1 &)
for _ in $(seq 1 30); do curl -sf localhost:54321/salud >/dev/null && break; sleep 0.5; done
echo "Servidor simulado listo."
