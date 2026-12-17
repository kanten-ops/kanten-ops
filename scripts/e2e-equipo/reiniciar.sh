#!/usr/bin/env bash
# Reinicia el entorno de recorrido de EQUIPO: servidor simulado con Realtime imitado (4001, PostgREST interno en 4011-4012),
# base eq_e2e (clúster propio en 55200) y app (4000). Solo para los procesos que este mismo script arrancó (archivos de pid en $LOG):
# nunca mata procesos por nombre, porque otros agentes comparten la máquina.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LOG="${E2E_LOG:-/tmp/claude-0/s/079110742797/scratchpad/equipo/e2e}"
mkdir -p "$LOG"
parar() { if [ -f "$1" ]; then kill -- -"$(cat "$1")" 2>/dev/null || kill "$(cat "$1")" 2>/dev/null || true; rm -f "$1"; fi; }
parar "$LOG/servidor.pid"; parar "$LOG/next.pid"
sleep 2
"$REPO/scripts/e2e-equipo/preparar.sh" | tail -1
E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}" setsid node "$REPO/scripts/e2e-equipo/servidor.mjs" > "$LOG/servidor.log" 2>&1 &
echo $! > "$LOG/servidor.pid"
for _ in $(seq 1 40); do curl -sf localhost:4001/salud >/dev/null && grep -q CLAVE_ANONIMA "$LOG/servidor.log" && break; sleep 0.5; done
KEY=$(grep CLAVE_ANONIMA "$LOG/servidor.log" | head -1 | cut -d= -f2)
cd "$REPO"
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4001 NEXT_PUBLIC_SUPABASE_ANON_KEY="$KEY" setsid bash -c 'sleep infinity | node node_modules/next/dist/bin/next dev --webpack -p 4000' > "$LOG/next.log" 2>&1 &
echo $! > "$LOG/next.pid"
for _ in $(seq 1 60); do curl -sf -o /dev/null localhost:4000/acceso && break; sleep 1; done
echo "Entorno listo (app 4000, API simulada 4001)."
