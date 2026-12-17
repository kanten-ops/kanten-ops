#!/usr/bin/env bash
# Recrea la base rej_app y reinicia el servidor simulado del bloque rejilla (puertos 54600 y 54601).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PID="${E2E_PID:-/tmp/claude-0/s/079110742797/scratchpad/rejilla/servidor.pid}"
LOG="${E2E_LOG:-/tmp/claude-0/s/079110742797/scratchpad/rejilla/servidor.log}"
if [[ -f "$PID" ]]; then
  kill "$(cat "$PID")" 2>/dev/null || true
  sleep 1
fi
"$REPO/scripts/e2e/rejilla/preparar.sh" | tail -1
(nohup node "$REPO/scripts/e2e/rejilla/servidor-simulado.mjs" > "$LOG" 2>&1 & echo $! > "$PID")
for _ in $(seq 1 40); do curl -sf localhost:54600/salud >/dev/null && break; sleep 0.5; done
echo "Servidor simulado listo."
