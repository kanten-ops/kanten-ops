#!/usr/bin/env bash
# Empaqueta cada función de supabase/functions en un solo archivo con esbuild y la despliega por la API de gestión.
# Las importaciones npm: se dejan externas. Se fija ws@8.18.3 en el código fuente porque el registro de npm anunció
# la 8.23.4 sin su archivo (404) y el empaquetador del servidor fallaba al resolverla.
# Uso: scripts/ensayo/desplegar-funciones.sh [función ...]   (sin argumentos, todas)
set -euo pipefail
cd "$(dirname "$0")/../.."
REF="${OPS_ENSAYO_REF:-dzpgjnicbxcvqwywfngt}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
declare -A JWT=( [acceso]=true [alta-invitacion]=false [asistente]=true [asistente-externo]=true [cobro]=true
  [cobro-webhook]=false [dispositivos]=false [fichaje-foto]=true [fichaje-passkey]=true [publico-visita-archivo]=false [ronda-lectura]=true
  [alta-publica]=true [fichaje-nfc]=true [api-publica]=false [webhooks-entrega]=false [webhooks-gestion]=true )
AUTH=(); [ -n "${SUPABASE_ACCESS_TOKEN:-}" ] && AUTH=(-H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN")
LISTA=("$@"); [ ${#LISTA[@]} -eq 0 ] && LISTA=("${!JWT[@]}")
for f in "${LISTA[@]}"; do
  npx --yes esbuild@0.25.0 "supabase/functions/$f/index.ts" --bundle --format=esm --platform=neutral --target=esnext \
    --external:'npm:*' --external:'jsr:*' --external:'node:*' --outfile="$TMP/$f.ts" --log-level=warning
  r=$(curl -s -m 150 -w "|%{http_code}" -X POST "https://api.supabase.com/v1/projects/$REF/functions/deploy?slug=$f" "${AUTH[@]}" \
    -F "metadata={\"entrypoint_path\":\"index.ts\",\"name\":\"$f\",\"verify_jwt\":${JWT[$f]}};type=application/json" -F "file=@$TMP/$f.ts;filename=index.ts")
  echo "$f -> ${r: -4} $(echo "$r" | grep -o '"status":"[A-Z]*"' | head -1)"
done
