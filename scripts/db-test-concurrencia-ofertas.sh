#!/usr/bin/env bash
# M8 de la revisión de seguridad de la 1.5a (D-073): dos supervisores aprueban a la vez dos ofertas
# del mismo cuadrante en dos sesiones reales de PostgreSQL. La primera decisión deja su transacción
# abierta unos segundos; la segunda empieza mientras tanto. Sin el bloqueo de la cabecera del
# cuadrante al comienzo de l4.decidir_oferta, la segunda lee la versión anterior y, al publicar,
# deshace el cambio de la primera. Con el bloqueo, la segunda espera y la versión final contiene
# las dos cesiones.
# Uso: scripts/db-test-concurrencia-ofertas.sh   (DB_TEST_MIGRACIONES apunta a otra copia, como en db-test.sh)
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d /tmp/kanten-conc.XXXXXX)"; PORT="${DB_TEST_PORT:-54333}"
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
"${P[@]}" -1 -f "$REPO/supabase/tests/database/fixtures/nucleo.sql" >/dev/null

# Claims de una cuenta concreta, dentro de una transacción.
cat > "$WORK/claims.sql" <<'SQL'
create function tests.cuenta(p_user text, p_rol text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', tests.id('user-' || p_user), 'role', 'authenticated',
    'aal', 'aal2', 'exp', extract(epoch from now())::bigint + 3600, 'kanten_tenant_id', tests.id('tenant-a'),
    'kanten_rol', p_rol, 'kanten_sedes', jsonb_build_array(tests.id('sede-a1')))::text, true);
  set local role authenticated;
end $$;
insert into auth.users (id, email) values (tests.id('user-operario2-a'), 'operario2-a@prueba.invalid');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-operario2-a'), tests.id('tenant-a'), 'operario', array[tests.id('sede-a1')]);
update core.trabajador set user_id = tests.id('user-operario2-a') where id = tests.id('tr-a3');
SQL
"${P[@]}" -1 -f "$WORK/claims.sql" >/dev/null

# Cuadrante con dos turnos, publicado; dos ofertas aceptadas, cada una por la otra persona.
"${P[@]}" -At > "$WORK/datos" <<'SQL'
select worker_ref from core.trabajador where id = tests.id('tr-a1') \gset w1_
select worker_ref from core.trabajador where id = tests.id('tr-a3') \gset w3_
begin;
select tests.cuenta('supervisor-a', 'supervisor');
select l4.crear_cuadrante(tests.id('sede-a1'), current_date, current_date + 20) as c \gset
select l4.poner_celda(:'c', :'w1_worker_ref', date_trunc('day', now()) + interval '5 days 8 hours',
                      date_trunc('day', now()) + interval '5 days 16 hours') as t1 \gset
select l4.poner_celda(:'c', :'w3_worker_ref', date_trunc('day', now()) + interval '8 days 8 hours',
                      date_trunc('day', now()) + interval '8 days 16 hours') as t3 \gset
select l4.publicar_cuadrante(:'c') ->> 'numero' as n1 \gset
commit;
begin;
select tests.cuenta('operario-a', 'operario');
select l4.ofrecer_turno(:'t1', 'cesion') ->> 'id' as ox \gset
commit;
begin;
select tests.cuenta('operario2-a', 'operario');
select l4.ofrecer_turno(:'t3', 'cesion') ->> 'id' as oy \gset
select l4.aceptar_oferta(:'ox') ->> 'estado' as ax \gset
commit;
begin;
select tests.cuenta('operario-a', 'operario');
select l4.aceptar_oferta(:'oy') ->> 'estado' as ay \gset
commit;
\echo :c :t1 :t3 :ox :oy :w1_worker_ref :w3_worker_ref :n1 :ax :ay
SQL
read -r C T1 T3 OX OY W1 W3 N1 AX AY < <(tail -n1 "$WORK/datos")
esperar "el cuadrante se publica como versión 1" "$N1" "1"
esperar "las dos ofertas están aceptadas" "$AX/$AY" "aceptada/aceptada"

# Sesión 1: aprueba la oferta X y mantiene la transacción abierta cuatro segundos.
"${P[@]}" -At -v ox="$OX" > "$WORK/s1" 2>&1 <<'SQL' &
begin;
select tests.cuenta('supervisor-a', 'supervisor');
select 'num ' || (l4.decidir_oferta(:'ox', 'aprobada') ->> 'numero');
select pg_sleep(4);
select 'fin_s1 ' || extract(epoch from clock_timestamp());
commit;
SQL
S1=$!
sleep 1.5
# Sesión 2: aprueba la oferta Y del mismo cuadrante mientras la sesión 1 sigue abierta.
"${P[@]}" -At -v oy="$OY" > "$WORK/s2" 2>&1 <<'SQL'
select 'inicio_s2 ' || extract(epoch from clock_timestamp());
begin;
select tests.cuenta('supervisor-a', 'supervisor');
select 'num ' || (l4.decidir_oferta(:'oy', 'aprobada') ->> 'numero');
commit;
SQL
wait "$S1" || fallo "la sesión 1 terminó con error: $(cat "$WORK/s1")"

FIN1="$(grep '^fin_s1' "$WORK/s1" | cut -d' ' -f2)"
INI2="$(grep '^inicio_s2' "$WORK/s2" | cut -d' ' -f2)"
esperar "la sesión 2 empezó antes de que la sesión 1 confirmara" "$(awk -v a="$INI2" -v b="$FIN1" 'BEGIN{print (a < b) ? "si" : "no"}')" "si"
esperar "la sesión 1 publicó la versión 2" "$(grep '^num' "$WORK/s1" | cut -d' ' -f2)" "2"
esperar "la sesión 2 publicó la versión 3" "$(grep '^num' "$WORK/s2" | cut -d' ' -f2)" "3"
FINAL="$("${P[@]}" -At -c "select string_agg(case worker_ref when '$W1' then 'w1' when '$W3' then 'w3' end, ',' order by inicio)
  from l4.turnos_vigentes(tests.id('tenant-a')) where cuadrante_id = '$C'")"
esperar "la versión final contiene las dos cesiones (el turno 1 es de w3 y el turno 3 de w1)" "$FINAL" "w3,w1"
esperar "la cadena de versiones del cuadrante no tiene huecos" "$("${P[@]}" -At -c "select count(*) from l4.cuadrante_version v
  where v.cuadrante_id = '$C' and v.numero > 1 and v.prev_hash <> (select w.hash from l4.cuadrante_version w
  where w.cuadrante_id = v.cuadrante_id and w.numero = v.numero - 1)")" "0"
echo "Concurrencia de ofertas: todas las comprobaciones pasan."
