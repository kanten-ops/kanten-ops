#!/usr/bin/env bash
# Reinicia el entorno del recorrido de fichaje: para SOLO los procesos que arrancó antes este mismo
# script (sus PID quedan en $LOG/pids), recrea fich_app y arranca el servidor (54400) y la app de
# Next (3200). Necesita el binario de PostgREST en E2E_POSTGREST. No toca procesos de otros.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
LOG="${E2E_LOG:-/tmp/claude-0/s/079110742797/scratchpad/fichaje}"
mkdir -p "$LOG"
if [ -f "$LOG/pids" ]; then
  while read -r p; do kill -- -"$p" 2>/dev/null || kill "$p" 2>/dev/null || true; done < "$LOG/pids"
  rm -f "$LOG/pids"; sleep 1
fi
"$REPO/scripts/e2e-fichaje/preparar.sh" | tail -1
cd "$REPO"
E2E_POSTGREST="${E2E_POSTGREST:-/tmp/claude-0/s/079110742797/scratchpad/pgrst/postgrest}" setsid node scripts/e2e-fichaje/servidor.mjs > "$LOG/servidor.log" 2>&1 &
echo $! >> "$LOG/pids"
for _ in $(seq 1 40); do curl -sf localhost:54410/salud >/dev/null && break; sleep 0.5; done
CLAVE=$(node -e 'const c=require("crypto");const b=(x)=>Buffer.from(x).toString("base64url");const S="secreto-de-prueba-local-no-usar-fuera-de-esta-maquina-0123456789abcdef";const t=Math.floor(Date.now()/1000);const x=b(JSON.stringify({alg:"HS256",typ:"JWT"}))+"."+b(JSON.stringify({iss:"supabase-local-simulado",role:"anon",iat:t,exp:t+315360000}));console.log(x+"."+c.createHmac("sha256",S).update(x).digest("base64url"))')
if [ -z "${SIN_NEXT:-}" ]; then
  NEXT_PUBLIC_SUPABASE_URL=http://localhost:54400 NEXT_PUBLIC_SUPABASE_ANON_KEY="$CLAVE" NEXT_PUBLIC_TILES_URL="http://localhost:54400/tiles/{z}/{x}/{y}.png" setsid bash -c 'sleep infinity | npx next dev --webpack -p 3200' > "$LOG/next.log" 2>&1 &
  echo $! >> "$LOG/pids"
fi
echo "Entorno de fichaje listo (servidor 54400, app 3200)."
