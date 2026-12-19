#!/usr/bin/env bash
# Entorno local reproducible con un solo comando: PostgreSQL propio, migraciones y datos de prueba, el servidor que imita a Supabase
# (autenticación, PostgREST real, asistente con doble del modelo y cobro con Stripe simulado) y la aplicación en modo desarrollo.
# Reutiliza lo que ya hacen scripts/e2e/preparar.sh (base y semillas) y scripts/e2e/servidor-simulado.mjs (API simulada); este guion solo
# los orquesta, guarda el pid de cada proceso y para exactamente esos, sin matar nada por nombre (otras personas y agentes comparten máquina).
#
# Uso: scripts/entorno-local.sh arriba [--conservar]   levanta todo (por defecto recrea la base desde cero; --conservar la deja si existe)
#      scripts/entorno-local.sh abajo [--borrar]        para todo (--borrar elimina también los datos de PostgreSQL)
#      scripts/entorno-local.sh estado                  dice qué está en marcha; sale con 0 solo si todo responde
#
# Variables (todas opcionales): ENTORNO_DIR (/tmp/opskron-entorno), ENTORNO_PG_PORT (55432), ENTORNO_API_PORT (54321), ENTORNO_REST_PORT (54331),
# ENTORNO_APP_PORT (3100), ENTORNO_DB (app_ops), PG_BIN, E2E_POSTGREST (ruta del binario; si no existe se descarga la versión PGRST_VERSION).
# Solo datos sintéticos: las claves y contraseñas de estos guiones no protegen nada y no deben usarse fuera de una máquina de pruebas.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIR="${ENTORNO_DIR:-/tmp/opskron-entorno}"
PG_PORT="${ENTORNO_PG_PORT:-55432}"
API_PORT="${ENTORNO_API_PORT:-54321}"
REST_PORT="${ENTORNO_REST_PORT:-54331}"
APP_PORT="${ENTORNO_APP_PORT:-3100}"
DB="${ENTORNO_DB:-app_ops}"
PGRST_VERSION="${PGRST_VERSION:-12.2.3}"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
POSTGREST="${E2E_POSTGREST:-$DIR/bin/postgrest}"

# Las variables que usan los guiones de recorrido y el servidor simulado.
export E2E_DB="$DB" E2E_PG_PORT="$PG_PORT" E2E_PUERTO="$API_PORT" E2E_PUERTO_REST="$REST_PORT" E2E_POSTGREST="$POSTGREST"
export E2E_APP="http://localhost:$APP_PORT" E2E_ORIGEN_APP="http://localhost:$APP_PORT" PG_BIN="$BIN"

if [ "$(id -u)" -eq 0 ]; then AS_PG=(su postgres -s /bin/bash -c); else AS_PG=(bash -c); fi
run_pg() { "${AS_PG[@]}" "$1"; }
msg() { echo "[entorno] $*"; }
fallo() { echo "[entorno] ERROR: $*" >&2; exit 1; }

pg_en_marcha() { [ -d "$DIR/data" ] && run_pg "'$BIN/pg_ctl' -D '$DIR/data' status" >/dev/null 2>&1; }
vivo() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
parar_pid() { # para el grupo de procesos guardado en el archivo de pid
  if [ -f "$1" ]; then kill -- -"$(cat "$1")" 2>/dev/null || kill "$(cat "$1")" 2>/dev/null || true; rm -f "$1"; fi
}
http_ok() { curl -sf -o /dev/null -m 5 "$1"; }

comprobar_requisitos() {
  [ -x "$BIN/initdb" ] || fallo "no encuentro PostgreSQL (initdb en $BIN). Instale postgresql-16 (apt install postgresql)."
  command -v node >/dev/null || fallo "falta node (versión 22 o posterior)."
  command -v curl >/dev/null || fallo "falta curl."
  [ -d "$REPO/node_modules/next" ] || fallo "faltan las dependencias: ejecute «npm ci» en $REPO."
}

obtener_postgrest() {
  [ -x "$POSTGREST" ] && return 0
  [ "$POSTGREST" = "$DIR/bin/postgrest" ] || fallo "E2E_POSTGREST apunta a $POSTGREST y no es ejecutable."
  msg "Descargando PostgREST $PGRST_VERSION (una sola vez, a $DIR/bin)."
  mkdir -p "$DIR/bin"
  local url="https://github.com/PostgREST/postgrest/releases/download/v${PGRST_VERSION}/postgrest-v${PGRST_VERSION}-linux-static-x64.tar.xz"
  curl -fsSL -m 180 -o "$DIR/bin/postgrest.tar.xz" "$url" || fallo "no pude descargar $url. Descargue el binario a mano y fije E2E_POSTGREST."
  tar -xJf "$DIR/bin/postgrest.tar.xz" -C "$DIR/bin" postgrest && rm -f "$DIR/bin/postgrest.tar.xz"
  chmod 755 "$DIR/bin/postgrest"
  "$POSTGREST" --version >/dev/null || fallo "el binario de PostgREST descargado no arranca."
}

arrancar_postgres() {
  if pg_en_marcha; then msg "PostgreSQL ya está en marcha (puerto $PG_PORT)."; return 0; fi
  if [ -d "$DIR/data" ] && [ -f "$DIR/data/postmaster.pid" ]; then rm -f "$DIR/data/postmaster.pid"; fi
  if [ ! -f "$DIR/data/PG_VERSION" ]; then
    rm -rf "$DIR/data"
    run_pg "'$BIN/initdb' -D '$DIR/data' -U postgres -A trust --no-sync >/dev/null"
  fi
  run_pg "'$BIN/pg_ctl' -D '$DIR/data' -w -t 60 -o \"-p $PG_PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$DIR -c fsync=off\" -l '$DIR/postgres.log' start >/dev/null" \
    || { tail -5 "$DIR/postgres.log" >&2; fallo "PostgreSQL no arrancó (¿puerto $PG_PORT ocupado? use ENTORNO_PG_PORT)."; }
  msg "PostgreSQL en marcha (puerto $PG_PORT)."
}

psql_db() { "$BIN/psql" -X -q -At -h localhost -p "$PG_PORT" -U postgres -d "$1" -c "$2"; }

preparar_base() {
  if [ "${CONSERVAR:-0}" = 1 ] && [ "$(psql_db postgres "select 1 from pg_database where datname='$DB'" 2>/dev/null)" = 1 ]; then
    msg "Se conserva la base $DB."; return 0
  fi
  msg "Creando la base $DB: migraciones, biblioteca y datos de prueba."
  "$REPO/scripts/e2e/preparar.sh" | tail -1
}

arrancar_servidor() {
  if vivo "$DIR/servidor.pid" && http_ok "http://localhost:$API_PORT/salud"; then msg "El servidor simulado ya está en marcha."; return 0; fi
  parar_pid "$DIR/servidor.pid"
  # exec setsid: el pid guardado es el del propio proceso, que pasa a ser líder de su grupo, y así «abajo» lo para entero.
  (cd "$REPO" && exec setsid node scripts/e2e/servidor-simulado.mjs > "$DIR/servidor.log" 2>&1) &
  echo $! > "$DIR/servidor.pid"
  for _ in $(seq 1 60); do
    http_ok "http://localhost:$API_PORT/salud" && grep -q '^CLAVE_ANONIMA=' "$DIR/servidor.log" 2>/dev/null && break
    sleep 0.5
  done
  http_ok "http://localhost:$API_PORT/salud" || { tail -8 "$DIR/servidor.log" >&2; fallo "el servidor simulado no respondió en :$API_PORT."; }
  msg "Servidor simulado en marcha (API :$API_PORT, PostgREST interno :$REST_PORT)."
}

arrancar_app() {
  if vivo "$DIR/next.pid" && http_ok "http://localhost:$APP_PORT/acceso"; then msg "La aplicación ya está en marcha."; return 0; fi
  parar_pid "$DIR/next.pid"
  local clave; clave="$(grep -m1 '^CLAVE_ANONIMA=' "$DIR/servidor.log" | cut -d= -f2)"
  [ -n "$clave" ] || fallo "no encuentro la clave anónima en $DIR/servidor.log."
  # «sleep infinity |» mantiene abierta la entrada estándar: sin ella, next dev termina al no tener terminal.
  (cd "$REPO" && NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:$API_PORT" NEXT_PUBLIC_SUPABASE_ANON_KEY="$clave" \
     exec setsid bash -c "sleep infinity | node node_modules/next/dist/bin/next dev --webpack -p $APP_PORT" > "$DIR/next.log" 2>&1) &
  echo $! > "$DIR/next.pid"
  msg "Compilando la aplicación (la primera vez tarda uno o dos minutos)."
  for _ in $(seq 1 240); do http_ok "http://localhost:$APP_PORT/acceso" && break; sleep 1; done
  http_ok "http://localhost:$APP_PORT/acceso" || { tail -10 "$DIR/next.log" >&2; fallo "la aplicación no respondió en :$APP_PORT (¿puerto ocupado? use ENTORNO_APP_PORT)."; }
  msg "Aplicación en marcha."
}

resumen() {
  cat <<EOF

Entorno listo. Todo es sintético.
  Aplicación        http://localhost:$APP_PORT   (acceso en /acceso)
  API simulada      http://127.0.0.1:$API_PORT  (Supabase simulado: auth, PostgREST, asistente, cobro)
  Base de datos     postgres://postgres@localhost:$PG_PORT/$DB
  Administradora    admin@piloto.test  contraseña Prueba-2026!  (segundo factor TOTP: scripts/e2e/totp.mjs)
  Registros         $DIR/{postgres,servidor,next}.log
Recorrido de navegador (necesita Playwright y Chromium; en esta máquina ya están):
  NODE_PATH=\${NODE_PATH:-/opt/node-tools/node_modules} PLAYWRIGHT_BROWSERS_PATH=\${PLAYWRIGHT_BROWSERS_PATH:-/opt/pw-browsers} \\
    E2E_APP=http://localhost:$APP_PORT E2E_CAPTURAS=$DIR/capturas node scripts/e2e/recorrido.mjs
Para parar: scripts/entorno-local.sh abajo
EOF
}

cmd_arriba() {
  comprobar_requisitos
  mkdir -p "$DIR"; chmod 755 "$DIR"
  [ "$(id -u)" -eq 0 ] && chown postgres:postgres "$DIR" 2>/dev/null || true
  [ "$(id -u)" -eq 0 ] && { mkdir -p "$DIR/bin"; chmod 755 "$DIR/bin"; }
  obtener_postgrest
  arrancar_postgres
  # La base se recrea con el servidor simulado parado: PostgREST mantiene conexiones abiertas y impediría borrarla.
  if [ "${CONSERVAR:-0}" != 1 ]; then parar_pid "$DIR/next.pid"; parar_pid "$DIR/servidor.pid"; sleep 1; fi
  preparar_base
  arrancar_servidor
  arrancar_app
  resumen
}

cmd_abajo() {
  parar_pid "$DIR/next.pid"; parar_pid "$DIR/servidor.pid"
  if [ -d "$DIR/data" ] && pg_en_marcha; then run_pg "'$BIN/pg_ctl' -D '$DIR/data' -m fast -w stop >/dev/null" || true; fi
  [ "${BORRAR:-0}" = 1 ] && rm -rf "$DIR/data" && msg "Datos de PostgreSQL eliminados."
  msg "Entorno parado."
}

cmd_estado() {
  local mal=0
  if pg_en_marcha; then echo "postgresql      EN MARCHA  puerto $PG_PORT, base $DB $( [ "$(psql_db postgres "select 1 from pg_database where datname='$DB'" 2>/dev/null)" = 1 ] && echo '(existe)' || echo '(NO existe)')"; else echo "postgresql      PARADO"; mal=1; fi
  if vivo "$DIR/servidor.pid" && http_ok "http://localhost:$API_PORT/salud"; then echo "servidor        EN MARCHA  http://127.0.0.1:$API_PORT"; else echo "servidor        PARADO"; mal=1; fi
  if [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:$REST_PORT/" || true)" != 000 ]; then echo "postgrest       EN MARCHA  http://127.0.0.1:$REST_PORT"; else echo "postgrest       PARADO (lo arranca el servidor simulado)"; mal=1; fi
  if vivo "$DIR/next.pid" && http_ok "http://localhost:$APP_PORT/acceso"; then echo "aplicación      EN MARCHA  http://localhost:$APP_PORT"; else echo "aplicación      PARADA"; mal=1; fi
  return "$mal"
}

CONSERVAR=0; BORRAR=0
sub="${1:-}"; shift || true
for a in "$@"; do case "$a" in --conservar) CONSERVAR=1;; --borrar) BORRAR=1;; *) fallo "opción desconocida: $a";; esac; done
case "$sub" in
  arriba) cmd_arriba ;;
  abajo) cmd_abajo ;;
  estado) cmd_estado ;;
  *) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; [ -z "$sub" ] || exit 2 ;;
esac
