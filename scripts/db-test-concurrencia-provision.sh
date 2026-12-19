#!/usr/bin/env bash
# B-6 de la revisión de seguridad del 19-12-2026: dos peticiones paralelas de la misma cuenta a dispositivos.borde_provision_solicitar, en dos sesiones
# reales de PostgreSQL, no pueden superar el tope de tres concesiones abiertas a la vez. La primera deja su transacción abierta unos segundos; la segunda
# empieza mientras tanto. Sin el candado de transacción por cuenta (pg_advisory_xact_lock) al comienzo de la puerta, la segunda ve solo dos concesiones
# abiertas, pasa el límite y deja cuatro; con el candado espera, ve tres y se rechaza. Igual con el tope por etiqueta: dos peticiones simultáneas sobre
# el mismo UID nuevo no dejan dos etiquetas ni dos concesiones abiertas.
# Uso: scripts/db-test-concurrencia-provision.sh   (DB_TEST_MIGRACIONES apunta a otra copia, como en db-test.sh)
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d /tmp/ops-conc-prov.XXXXXX)"; PORT="${DB_TEST_PORT:-54335}"
if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$WORK"; chmod 755 "$WORK"; AS=(su postgres -s /bin/bash -c); else AS=(bash -c); fi
run_pg() { "${AS[@]}" "$1"; }
cleanup() { run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$WORK"; }
trap cleanup EXIT
run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"
P=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d c)
fallo() { echo "FALLO: $1" >&2; exit 1; }
esperar() { [ "$2" = "$3" ] && echo "ok - $1" || fallo "$1 (esperado '$3', obtenido '$2')"; }

"$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d postgres -c "create database c" >/dev/null
"${P[@]}" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "${DB_TEST_MIGRACIONES:-$REPO/supabase/migrations}"/*.sql; do "${P[@]}" -f "$f" >/dev/null; done
"${P[@]}" -1 -f "$REPO/supabase/tests/database/fixtures/metodos_fichaje.sql" >/dev/null
"${P[@]}" -c "insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'placas_nfc', true)" >/dev/null

# Una sesión del administrador de A con segundo factor reciente, y la petición de una placa en la sede A1.
cat > "$WORK/sol.sql" <<'SQL'
create function tests.sol(p_uid text) returns text language plpgsql as $$
declare r jsonb;
begin
  perform set_config('ops.kek_sdm', repeat('00', 32), true);
  r := dispositivos.borde_provision_solicitar(tests.id('user-admin_tenant-a'),
    jsonb_build_object('aal', 'aal2', 'session_id', tests.id('s1'),
      'amr', jsonb_build_array(jsonb_build_object('method', 'totp', 'timestamp', extract(epoch from now())::bigint))),
    decode(p_uid, 'hex'), 'placa', null, tests.id('sede-a1'), null, null, null, 'activa', false);
  return (r ->> 'estado') || ':' || coalesce(r ->> 'motivo', '');
end $$;
SQL
"${P[@]}" -f "$WORK/sol.sql" >/dev/null

# Dos concesiones abiertas de la cuenta; el tope es tres.
esperar "primera concesión abierta" "$("${P[@]}" -At -c "begin; select tests.sol('04e90000000001'); commit;" | head -1)" "concedida:"
esperar "segunda concesión abierta" "$("${P[@]}" -At -c "begin; select tests.sol('04e90000000002'); commit;" | head -1)" "concedida:"

# Sesión 1: pide la tercera y mantiene la transacción abierta cuatro segundos.
"${P[@]}" -At > "$WORK/s1" 2>&1 <<'SQL' &
begin;
select 'res ' || tests.sol('04e90000000003');
select pg_sleep(4);
select 'fin_s1 ' || extract(epoch from clock_timestamp());
commit;
SQL
S1=$!
sleep 1.5
# Sesión 2: pide la cuarta mientras la sesión 1 sigue abierta.
"${P[@]}" -At > "$WORK/s2" 2>&1 <<'SQL'
select 'inicio_s2 ' || extract(epoch from clock_timestamp());
begin;
select 'res ' || tests.sol('04e90000000004');
commit;
SQL
wait "$S1" || fallo "la sesión 1 terminó con error: $(cat "$WORK/s1")"

FIN1="$(grep '^fin_s1' "$WORK/s1" | cut -d' ' -f2)"
INI2="$(grep '^inicio_s2' "$WORK/s2" | cut -d' ' -f2)"
esperar "la sesión 2 empezó antes de que la sesión 1 confirmara" "$(awk -v a="$INI2" -v b="$FIN1" 'BEGIN{print (a < b) ? "si" : "no"}')" "si"
esperar "la sesión 1 obtuvo la tercera concesión" "$(grep '^res' "$WORK/s1" | cut -d' ' -f2)" "concedida:"
esperar "la sesión 2 se rechazó por el tope de concesiones abiertas" "$(grep '^res' "$WORK/s2" | cut -d' ' -f2)" "rechazado:demasiadas_concesiones_abiertas"
esperar "la cuenta tiene exactamente tres concesiones abiertas" "$("${P[@]}" -At -c "select count(*) from dispositivos.concesion_provision where estado = 'emitida' and caduca_en > now()")" "3"
esperar "y la cuarta etiqueta no quedó registrada a medias" "$("${P[@]}" -At -c "select count(*) from dispositivos.placa where uid = '\x04e90000000004'")" "0"

# Dos peticiones simultáneas sobre el mismo UID nuevo (una retoma la otra): queda una etiqueta y una sola concesión abierta.
# Se dan por cerradas las tres abiertas (el tope por cuenta ya se comprobó) para que no estorben.
"${P[@]}" -c "update dispositivos.concesion_provision set estado = 'anulada', cerrada_en = now(), motivo_cierre = 'otro' where estado = 'emitida'" >/dev/null
"${P[@]}" -At > "$WORK/u1" 2>&1 <<'SQL' &
begin;
select 'res ' || tests.sol('04e90000000006');
select pg_sleep(3);
commit;
SQL
U1=$!
sleep 1
"${P[@]}" -At > "$WORK/u2" 2>&1 <<'SQL'
begin;
select 'res ' || tests.sol('04e90000000006');
commit;
SQL
wait "$U1" || fallo "la sesión 1 del UID repetido terminó con error: $(cat "$WORK/u1")"
esperar "dos peticiones sobre el mismo UID nuevo dejan una sola etiqueta" "$("${P[@]}" -At -c "select count(*) from dispositivos.placa where uid = '\x04e90000000006'")" "1"
esperar "y una sola concesión abierta" "$("${P[@]}" -At -c "select count(*) from dispositivos.concesion_provision where uid = '\x04e90000000006' and estado = 'emitida'")" "1"
echo "Concurrencia de la provisión: todas las comprobaciones pasan."
