#!/usr/bin/env bash
# Verificación completa del bloque de métodos de fichaje en UN comando:
#   typecheck -> lint -> npm test -> pruebas de base (pgTAP) -> entorno del recorrido -> recorrido en navegador.
# Uso: npm run verifica:fichaje        (o scripts/verifica-fichaje.sh)
# Variables: SALTAR="lint,pgtap,test,tipos,recorrido" omite pasos; DB_TEST_PORT (pgTAP, por defecto 54402);
#   E2E_DENO=<binario de deno> ejecuta las funciones de borde reales bajo Deno (si no se define, se busca
#   `deno` en el PATH y en /home/user/ref/deno-bin; sin Deno se usa la misma lógica compartida bajo Node);
#   E2E_POSTGREST=<binario de PostgREST>. Solo para y limpia los procesos que arranca este mismo script.
set -uo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO"
SALTAR=",${SALTAR:-},"
LOG="${E2E_LOG:-/tmp/claude-0/s/079110742797/scratchpad/fichaje}"
mkdir -p "$LOG"
export DB_TEST_PORT="${DB_TEST_PORT:-54402}"
if [ -z "${E2E_DENO:-}" ]; then
  for c in "$(command -v deno || true)" /home/user/ref/deno-bin/node_modules/.bin/deno; do
    [ -n "$c" ] && [ -x "$c" ] && { export E2E_DENO="$c"; break; }
  done
fi
RESUMEN=(); FALLOS=0
paso() { # nombre, clave, comando...
  local nombre="$1" clave="$2"; shift 2
  if [[ "$SALTAR" == *",$clave,"* ]]; then RESUMEN+=("OMITIDO  $nombre"); return; fi
  echo; echo "=== $nombre ==="
  if "$@"; then RESUMEN+=("PASA     $nombre"); else RESUMEN+=("FALLA    $nombre"); FALLOS=$((FALLOS + 1)); fi
}
parar_entorno() {
  if [ -f "$LOG/pids" ]; then
    while read -r p; do kill -- -"$p" 2>/dev/null || kill "$p" 2>/dev/null || true; done < "$LOG/pids"
    rm -f "$LOG/pids"
  fi
  rm -f "$REPO/AGENTS.md" 2>/dev/null || true
}
trap parar_entorno EXIT
recorrido() {
  [ -n "${E2E_DENO:-}" ] && echo "Funciones de borde bajo Deno: $E2E_DENO ($("$E2E_DENO" --version | head -1))" || echo "Sin Deno: funciones de borde con la lógica compartida bajo Node."
  "$REPO/scripts/e2e-fichaje/reiniciar.sh" > "$LOG/reiniciar.log" 2>&1 || { tail -20 "$LOG/reiniciar.log"; return 1; }
  for _ in $(seq 1 120); do curl -s -o /dev/null -m 5 http://localhost:3200/acceso && break; sleep 1; done
  # Next compila las rutas la primera vez que se visitan: se calientan antes de medir nada.
  for r in /app/fichaje /quiosco /quiosco/qr /consola/fichaje; do curl -s -o /dev/null -m 120 "http://localhost:3200$r" || true; done
  node "$REPO/scripts/e2e-fichaje/recorrido.mjs"
}
paso "Tipos (tsc --noEmit)" tipos npx tsc --noEmit
paso "Lint (eslint .)" lint npx eslint .
paso "Pruebas (npm test)" test npm test --silent
paso "Licencias de dependencias" licencias node scripts/check-licenses.mjs
paso "Base de datos (pgTAP, scripts/db-test.sh)" pgtap scripts/db-test.sh
paso "Recorrido en navegador (QR, PIN, foto, firma, llave, geocerca, purga)" recorrido recorrido
echo; echo "=== Resumen ==="; printf '%s\n' "${RESUMEN[@]}"
[ "$FALLOS" -eq 0 ] && echo "Todo en verde." || echo "$FALLOS paso(s) con fallos."
exit "$FALLOS"
