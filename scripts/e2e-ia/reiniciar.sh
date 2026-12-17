#!/usr/bin/env bash
# Reinicia el entorno del recorrido del asistente externo: para SOLO los procesos que arrancó antes este mismo script
# (sus PID quedan en $LOG/pids), recrea ia_app y arranca el proveedor simulado (55030), el servidor (55001, con la
# función de borde REAL bajo Deno en 55021) y la app de Next (3800). No toca procesos de otros.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LOG="${E2E_LOG:-/tmp/claude-0/s/079110742797/scratchpad/ia-externa}"
mkdir -p "$LOG"
if [ -f "$LOG/pids" ]; then
  while read -r p; do kill -- -"$p" 2>/dev/null || kill "$p" 2>/dev/null || true; done < "$LOG/pids"
  rm -f "$LOG/pids"; sleep 1
fi
"$REPO/scripts/e2e-ia/preparar.sh" | tail -1
cd "$REPO"
E2E_IA_PUERTO=55030 setsid node scripts/e2e-ia/proveedor-simulado.mjs > "$LOG/proveedor.log" 2>&1 &
echo $! >> "$LOG/pids"
E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}" E2E_DENO="${E2E_DENO:-/home/user/ref/deno-bin/node_modules/.bin/deno}" \
  setsid node scripts/e2e-ia/servidor.mjs > "$LOG/servidor.log" 2>&1 &
echo $! >> "$LOG/pids"
for _ in $(seq 1 60); do curl -sf localhost:55001/salud >/dev/null && curl -sf localhost:55030/salud >/dev/null && break; sleep 0.5; done
CLAVE=$(grep -m1 '^CLAVE_ANONIMA=' "$LOG/servidor.log" | cut -d= -f2)
if [ -z "${SIN_NEXT:-}" ]; then
  if [ -f "$LOG/pid-next" ]; then kill -- -"$(cat "$LOG/pid-next")" 2>/dev/null || kill "$(cat "$LOG/pid-next")" 2>/dev/null || true; sleep 1; fi
  NEXT_PUBLIC_SUPABASE_URL=http://localhost:55001 NEXT_PUBLIC_SUPABASE_ANON_KEY="$CLAVE" setsid bash -c 'sleep infinity | npx next dev --webpack -p 3800' > "$LOG/next.log" 2>&1 &
  echo $! > "$LOG/pid-next"
fi
echo "Entorno del asistente externo listo (servidor 55001, proveedor 55030, app 3800)."
