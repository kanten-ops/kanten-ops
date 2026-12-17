#!/usr/bin/env bash
# Levanta todo el entorno de demostración local, reproducible y desde cero:
#   1. recrea la base app_kanten (migraciones + biblioteca + semillas de recorrido y demostración),
#   2. arranca el servidor simulado (auth, PostgREST, asistente con doble del modelo, cobro con Stripe simulado),
#   3. arranca Next en desarrollo en el puerto 3100 apuntando a ese servidor.
# Necesita PostgreSQL en localhost:55432 y el binario de PostgREST (E2E_POSTGREST, por defecto «postgrest» en el PATH).
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export PATH="/usr/lib/postgresql/16/bin:$PATH"
LOG="${E2E_LOG:-/tmp/servidor-simulado.log}"
pkill -f "next dev --webpack -p 3100" 2>/dev/null || true
pkill -f "next-server" 2>/dev/null || true
E2E_LOG="$LOG" "$REPO/scripts/e2e/reiniciar.sh"
CLAVE="$(grep -m1 '^CLAVE_ANONIMA=' "$LOG" | cut -d= -f2)"
cd "$REPO"
(NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY="$CLAVE" nohup npx next dev --webpack -p 3100 > "${E2E_LOG_NEXT:-/tmp/next-demo.log}" 2>&1 &)
for _ in $(seq 1 120); do curl -sf -o /dev/null http://localhost:3100/acceso && break; sleep 1; done
echo "Aplicación lista en http://localhost:3100 (servidor simulado en :54321)."
