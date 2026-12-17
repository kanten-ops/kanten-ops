#!/usr/bin/env bash
# Clúster PostgreSQL propio del bloque ALTAS (puerto 54500, confianza local, datos en /tmp/alta-pg).
# Evita depender del servidor compartido. Uso: cluster.sh start|stop
set -euo pipefail
BIN=/usr/lib/postgresql/16/bin; W=${ALTA_PG_DIR:-/tmp/alta-pg}; PORT=${ALTA_PG_PORT:-54500}
as_pg() { su postgres -s /bin/bash -c "$1"; }
case "${1:-start}" in
  start)
    if [ ! -d "$W/data" ]; then mkdir -p "$W"; chown postgres:postgres "$W"; as_pg "'$BIN/initdb' -D '$W/data' -U postgres -A trust --no-sync >/dev/null"; fi
    as_pg "'$BIN/pg_ctl' -D '$W/data' status >/dev/null 2>&1 || '$BIN/pg_ctl' -D '$W/data' -w -o \"-k $W -p $PORT -c listen_addresses=127.0.0.1 -c fsync=off\" -l '$W/log' start >/dev/null"
    echo "alta-pg en 127.0.0.1:$PORT" ;;
  stop) as_pg "'$BIN/pg_ctl' -D '$W/data' -m fast stop" ;;
esac
