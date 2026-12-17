#!/usr/bin/env bash
# Reinicia el entorno de recorrido de activos y visitas: servidor simulado (54700, que lleva su PostgREST en 54701),
# base act_kanten y app (3500). Solo para los procesos que este mismo script arrancó (archivos de pid en $LOG):
# nunca mata procesos por nombre, porque otros agentes comparten la máquina.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LOG="${E2E_LOG:-/tmp/claude-0/s/079110742797/scratchpad/activos}"
parar() { [ -f "$1" ] && kill "$(cat "$1")" 2>/dev/null || true; rm -f "$1"; }
parar "$LOG/servidor.pid"; parar "$LOG/next.pid"
sleep 2
"$REPO/scripts/e2e-activos/preparar.sh" | tail -1
E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}" nohup node "$REPO/scripts/e2e-activos/servidor.mjs" > "$LOG/servidor.log" 2>&1 &
echo $! > "$LOG/servidor.pid"
for _ in $(seq 1 30); do curl -sf localhost:54700/salud >/dev/null && break; sleep 0.5; done
KEY=$(grep CLAVE_ANONIMA "$LOG/servidor.log" | cut -d= -f2)
cd "$REPO"
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54700 NEXT_PUBLIC_SUPABASE_ANON_KEY="$KEY" nohup node node_modules/next/dist/bin/next dev --webpack -p 3500 > "$LOG/next.log" 2>&1 &
echo $! > "$LOG/next.pid"
for _ in $(seq 1 60); do curl -sf -o /dev/null localhost:3500/acceso && break; sleep 1; done
echo "Entorno listo (app 3500, API simulada 54700)."
