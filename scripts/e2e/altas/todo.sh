#!/usr/bin/env bash
# Ejecuta todos los recorridos del bloque ALTAS en orden, cada uno sobre una base recién reiniciada.
# Necesita la app compilada y arrancada en 3300 (npm run build && npx next start -p 3300) y /tmp/anon.txt.
# Con E2E_DENO=<binario de deno> la función alta-invitacion se ejecuta de verdad bajo Deno.
set -uo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
fallos=0
for r in plataforma altas sinred ofertas sw; do
  "$REPO/scripts/e2e/altas/reiniciar.sh" >/dev/null 2>&1; sleep 5
  echo "=== recorrido-$r"
  node "$REPO/scripts/e2e/altas/recorrido-$r.mjs" 2>&1 | grep -E "^(FALLA|[0-9]+ de [0-9]+)" || true
done
