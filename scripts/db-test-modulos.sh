#!/usr/bin/env bash
# Módulos y alta de clientes (D-085 y D-086), en una base real y con sesiones reales.
#  Parte 1: migración sobre datos heredados. Aplica las migraciones anteriores a la de módulos,
#           siembra clientes con nombres de módulo de texto libre y con uso real de las funciones,
#           aplica la migración de módulos y comprueba que nadie pierde lo que tenía, que no queda
#           ninguna fila fuera del catálogo, que la clave foránea queda validada y que todo está
#           en la auditoría.
#  Parte 2: carreras. Dos altas a la vez con la misma referencia, dos altas a la vez con la misma
#           cuenta y un apagado en REPEATABLE READ tras un encendido concurrente.
# Uso: scripts/db-test-modulos.sh   (DB_TEST_MIGRACIONES apunta a otra copia, como en db-test.sh)
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
MIG="${DB_TEST_MIGRACIONES:-$REPO/supabase/migrations}"
MODULOS="20261216000100_modulos_y_alta_cliente.sql"
WORK="$(mktemp -d /tmp/kanten-mod.XXXXXX)"; PORT="${DB_TEST_PORT:-54334}"
if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$WORK"; chmod 755 "$WORK"; AS=(su postgres -s /bin/bash -c); else AS=(bash -c); fi
run_pg() { "${AS[@]}" "$1"; }
cleanup() { run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$WORK"; }
trap cleanup EXIT
run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"
P=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d c)
q() { "${P[@]}" -At -c "$1"; }
fallo() { echo "FALLO: $1" >&2; exit 1; }
esperar() { [ "$2" = "$3" ] && echo "ok - $1" || fallo "$1 (esperado '$3', obtenido '$2')"; }

"$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d postgres -c "create database c" >/dev/null
"${P[@]}" -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
# Solo las migraciones anteriores a la de módulos: las posteriores se apoyan en ella.
for f in "$MIG"/*.sql; do
  [[ "$(basename "$f")" < "$MODULOS" ]] || continue
  "${P[@]}" -f "$f" >/dev/null
done

# ---------------------------------------------------------------------------------------------
# Parte 1. Base anterior a la migración de módulos, con datos heredados y uso real.
# ---------------------------------------------------------------------------------------------
"${P[@]}" -1 -f "$REPO/supabase/tests/database/fixtures/nucleo.sql" >/dev/null
"${P[@]}" >/dev/null <<'SQL'
-- Tres clientes más, sin datos de ningún módulo.
insert into core.tenant (id, nombre) values (tests.id('tenant-c'), 'Empresa simulada C'),
  (tests.id('tenant-d'), 'Empresa simulada D'), (tests.id('tenant-e'), 'Empresa simulada E');
-- Los módulos como estaban antes del catálogo: texto libre, sin que ninguna función los mirase.
delete from core.modulo_tenant;
insert into core.modulo_tenant (tenant_id, modulo, activo) values
  (tests.id('tenant-a'), 'cuadrantes', true), (tests.id('tenant-a'), 'nfc_placas', true),
  (tests.id('tenant-a'), 'presencia', true), (tests.id('tenant-a'), 'pases_temporales', false),
  (tests.id('tenant-a'), 'inventado', true), (tests.id('tenant-a'), 'dispositivo_registrado_obligatorio', false),
  (tests.id('tenant-b'), 'turnos', true), (tests.id('tenant-b'), 'nfc_placas', false),
  (tests.id('tenant-b'), 'placas_nfc', false), (tests.id('tenant-b'), 'presencia', false),
  (tests.id('tenant-c'), 'presencia', true), (tests.id('tenant-c'), 'ausencias', false),
  (tests.id('tenant-e'), 'nfc_placas', true), (tests.id('tenant-e'), 'placas_nfc', false);
-- Uso real, por las funciones del producto, que entonces no tenían puerta.
begin;
select tests.actuar('supervisor', 'a');
select l4.crear_cuadrante(tests.id('sede-a1'), current_date, current_date + 20) as c \gset
select l4.poner_celda(:'c', (select worker_ref from core.trabajador where id = tests.id('tr-a1')),
  date_trunc('day', now()) + interval '5 days 8 hours', date_trunc('day', now()) + interval '5 days 16 hours') \g /dev/null
select l4.publicar_cuadrante(:'c') \g /dev/null
select tests.actuar('operario', 'a');
select l4.ofrecer_turno((select turno_ref from l4.turno_asignado limit 1), 'cesion') \g /dev/null
select tests.actuar('admin_tenant', 'a');
select l1.emitir_pase(tests.id('sede-a1'), 4, 'refuerzo') \g /dev/null
select tests.actuar('operario', 'b');
select l4.solicitar_ausencia((select worker_ref from core.trabajador where id = tests.id('tr-b1')), 'indisponibilidad',
  'no_disponible', current_date + 3, current_date + 3) \g /dev/null
commit;
SQL
esperar "antes de migrar, A crea cuadrantes sin que nadie mire sus módulos" "$(q "begin; select tests.actuar('supervisor','a'); select l4.crear_cuadrante(tests.id('sede-a1'), current_date + 30, current_date + 31) is not null; commit" | tail -1)" "t"

T0="$(q "select clock_timestamp()")"
"${P[@]}" -f "$MIG/$MODULOS" >/dev/null 2>"$WORK/mig.err" || { cat "$WORK/mig.err" >&2; fallo "la migración de módulos no se aplica sobre datos heredados"; }
grep -q 'Módulos heredados: {"clientes_cambiados": 4, "filas_dadas_de_baja": 8}' "$WORK/mig.err" \
  && echo "ok - la migración avisa de cuatro clientes cambiados y ocho filas con nombre heredado retiradas" \
  || { cat "$WORK/mig.err" >&2; fallo "aviso de la migración"; }

for f in "$MIG"/*.sql; do
  [[ "$(basename "$f")" > "$MODULOS" ]] || continue
  "${P[@]}" -f "$f" >/dev/null 2>&1 || fallo "la migración posterior $(basename "$f") no se aplica sobre la base migrada"
done
echo "ok - las migraciones posteriores se aplican sobre la base migrada"

mods() { q "select coalesce(string_agg(modulo || '=' || activo, ',' order by modulo), '') from core.modulo_tenant where tenant_id = tests.id('tenant-$1')"; }
esperar "A conserva cuadrantes y placas (nombre traducido), recibe ofertas, y sigue con los pases que usaba" "$(mods a)" \
  "cuadrantes=true,dispositivo_registrado_obligatorio=false,ofertas_turno=true,pases_temporales=true,placas_nfc=true"
esperar "B conserva los turnos como cuadrantes con sus ofertas, las ausencias que usaba, y las placas apagadas" "$(mods b)" \
  "ausencias=true,cuadrantes=true,ofertas_turno=true,placas_nfc=false"
esperar "C queda con su módulo apagado y sin la fila de presencia" "$(mods c)" "ausencias=false"
esperar "D, sin filas ni uso, no recibe nada" "$(mods d)" ""
esperar "E: dos filas del mismo módulo, la heredada encendida gana" "$(mods e)" "placas_nfc=true"
esperar "no queda ninguna fila fuera del catálogo" "$(q "select count(*) from core.modulo_tenant m where not exists (select 1 from core.modulo_catalogo c where c.modulo = m.modulo)")" "0"
esperar "la clave foránea queda validada" "$(q "select convalidated from pg_constraint where conname = 'modulo_tenant_modulo_fk'")" "t"
esperar "un nombre heredado ya no cuenta como módulo activo" "$(q "select app.modulo_activo_en(tests.id('tenant-a'), 'nfc_placas') or app.modulo_activo_en(tests.id('tenant-a'), 'presencia')")" "f"
esperar "ni se puede volver a insertar" "$(q "do \$\$ begin insert into core.modulo_tenant values (tests.id('tenant-d'), 'presencia', true); raise exception 'aceptado'; exception when foreign_key_violation then raise notice 'rechazado'; end \$\$; select 'rechazado'")" "rechazado"

# Auditoría: una anotación de migración por cliente cambiado, con el antes completo y los motivos.
esperar "una anotación de migración por cliente cambiado, y ninguna para D" \
  "$(q "select string_agg(right(t.nombre, 1), '' order by t.nombre) from ledger.auditoria_admin a join core.tenant t on t.id = a.tenant_id where a.accion = 'plataforma.migrar_modulos'")" "ABCE"
esperar "la de A guarda el estado anterior completo" \
  "$(q "select antes::jsonb = '{\"cuadrantes\": true, \"nfc_placas\": true, \"presencia\": true, \"pases_temporales\": false, \"inventado\": true, \"dispositivo_registrado_obligatorio\": false}'::jsonb from ledger.auditoria_admin where accion = 'plataforma.migrar_modulos' and tenant_id = tests.id('tenant-a')")" "t"
esperar "las bajas sin equivalente, con su estado" \
  "$(q "select despues::jsonb -> 'bajas_sin_equivalente' = '{\"presencia\": true, \"inventado\": true}'::jsonb from ledger.auditoria_admin where accion = 'plataforma.migrar_modulos' and tenant_id = tests.id('tenant-a')")" "t"
esperar "y el motivo de cada módulo" \
  "$(q "select despues::jsonb -> 'motivos' = '{\"cuadrantes\": \"declarado\", \"placas_nfc\": \"traducido_de:nfc_placas\", \"ofertas_turno\": \"en_uso\", \"pases_temporales\": \"declarado+en_uso\", \"dispositivo_registrado_obligatorio\": \"declarado\"}'::jsonb from ledger.auditoria_admin where accion = 'plataforma.migrar_modulos' and tenant_id = tests.id('tenant-a')")" "t"
esperar "en B las ofertas vienen del desdoble de cuadrantes y las ausencias del uso" \
  "$(q "select (despues::jsonb -> 'motivos' ->> 'ofertas_turno') || '|' || (despues::jsonb -> 'motivos' ->> 'ausencias') || '|' || (despues::jsonb -> 'motivos' ->> 'cuadrantes') from ledger.auditoria_admin where accion = 'plataforma.migrar_modulos' and tenant_id = tests.id('tenant-b')")" \
  "desdoble_de_cuadrantes|en_uso|traducido_de:turnos"
esperar "cada fila retirada está además anotada por el disparador: cuatro traducidas y cuatro sin equivalente" \
  "$(q "select string_agg(m || ':' || n, ',' order by m) from (select antes::jsonb ->> 'modulo' m, count(*) n from ledger.auditoria_admin where accion = 'delete' and objeto = 'core.modulo_tenant' and registrado_en > '$T0' group by 1) x")" \
  "inventado:1,nfc_placas:3,presencia:3,turnos:1"
esperar "las cadenas de auditoría de los cinco clientes verifican" \
  "$(q "select bool_and((ledger.verificar_auditoria(id)) ->> 'ok' = 'true') from core.tenant")" "t"
esperar "repetir la conversión no cambia nada" "$(q "select plataforma.migrar_modulos_heredados()::text")" '{"clientes_cambiados": 0, "filas_dadas_de_baja": 0}'
esperar "ni anota nada más" "$(q "select count(*) from ledger.auditoria_admin where accion = 'plataforma.migrar_modulos'")" "4"

# Nadie pierde lo que usaba, y lo que no tenía queda cerrado.
"${P[@]}" >/dev/null <<'SQL'
create function tests.intento(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate || ': ' || sqlerrm; end $$;
SQL
intento() { q "begin; select tests.actuar('$1', '$3'); select tests.intento(\$i\$select $2\$i\$); commit" | tail -1; }
esperar "después de migrar, A sigue creando cuadrantes" "$(intento supervisor "l4.crear_cuadrante(tests.id('sede-a1'), current_date + 40, current_date + 41)" a)" "ok"
esperar "A sigue emitiendo pases" "$(intento admin_tenant "l1.emitir_pase(tests.id('sede-a1'), 4, 'refuerzo')" a)" "ok"
esperar "A sigue decidiendo sus ofertas" "$(intento supervisor "l4.decidir_oferta((select id from l4.oferta limit 1), 'rechazada')" a)" "ok"
esperar "B sigue declarando ausencias" "$(intento operario "l4.solicitar_ausencia((select worker_ref from core.trabajador where id = tests.id('tr-b1')), 'indisponibilidad', 'no_disponible', current_date + 9, current_date + 9)" b)" "ok"
esperar "B sigue creando cuadrantes con el nombre antiguo traducido" "$(intento supervisor "l4.crear_cuadrante(tests.id('sede-b1'), current_date, current_date + 5)" b)" "ok"
esperar "B, que tenía los pases sin declarar y sin usar, los tiene cerrados" "$(intento admin_tenant "l1.emitir_pase(tests.id('sede-b1'), 4, 'refuerzo')" b)" "42501: Módulo no contratado: pases_temporales"

# Una fila traducida se apaga y se enciende como cualquier otra.
"${P[@]}" >/dev/null <<'SQL'
create function tests.sa() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', jsonb_build_object('sub', tests.id('user-superadmin'), 'role', 'authenticated',
    'aal', 'aal2', 'exp', extract(epoch from now())::bigint + 3600, 'kanten_rol', 'superadmin')::text, false);
end $$;
insert into auth.users (id, email) select tests.id('user-n' || i), 'n' || i || '@prueba.invalid' from generate_series(1, 4) i;
SQL
SA="select tests.sa() \\g /dev/null
set role authenticated;"
esperar "el superadministrador apaga la fila traducida de A" "$(printf '%s\nselect (plataforma.desactivar_modulo(tests.id($$tenant-a$$), $$placas_nfc$$, $$BAJA-1$$)) ->> $$estado$$;\n' "$SA" | "${P[@]}" -At)" "desactivado"

# ---------------------------------------------------------------------------------------------
# Parte 2. Carreras con dos sesiones.
# ---------------------------------------------------------------------------------------------
s() { "$BIN/psql" -X -q -At -h "$WORK" -p "$PORT" -U postgres -d c 2>&1 | grep -v '^$' | tr '\n' ' ' | sed 's/CONTEXT:.*//' > "$WORK/$1" || true; }
N0="$(q "select count(*) from core.tenant")"

# Misma referencia de contrato desde dos cuentas a la vez: la primera tarda en confirmar.
( printf '%s\nbegin;\nselect (api.plataforma_alta_empresa($$Gemela SL$$, tests.id($$user-n1$$), $$v1$$, $$CONTRATO-9$$, $$B70000001$$)) ->> $$estado$$;\nselect pg_sleep(2) \\g /dev/null\ncommit;\n' "$SA" | s r1 ) &
sleep 0.7
( printf '%s\nselect (api.plataforma_alta_empresa($$Gemela SL$$, tests.id($$user-n2$$), $$v1$$, $$contrato-9$$, $$B70000002$$)) ->> $$estado$$;\n' "$SA" | s r2 ) &
wait
esperar "dos altas a la vez con la misma referencia: la primera crea" "$(cat "$WORK/r1")" "creado "
esperar "y la segunda recibe el error de referencia repetida, no un 23505 crudo" "$(cat "$WORK/r2")" \
  "ERROR:  Ya hay un cliente dado de alta con la referencia contrato-9 DETAIL:  referencia_de_alta_repetida "
esperar "solo existe un cliente con ese nombre" "$(q "select count(*) from core.tenant where nombre = 'Gemela SL'")" "1"
esperar "repetirla después, con otra cuenta, da el mismo error" \
  "$(printf '%s\nselect (api.plataforma_alta_empresa($$Gemela SL$$, tests.id($$user-n2$$), $$v1$$, $$CONTRATO-9$$, $$B70000003$$)) ->> $$estado$$;\n' "$SA" | "$BIN/psql" -X -q -At -h "$WORK" -p "$PORT" -U postgres -d c 2>&1 | head -1)" \
  "ERROR:  Ya hay un cliente dado de alta con la referencia CONTRATO-9"

# Misma cuenta de administrador en dos altas a la vez, con referencias distintas.
( printf '%s\nbegin;\nselect (api.plataforma_alta_empresa($$Conc Uno$$, tests.id($$user-n3$$), $$v1$$, $$REF-1$$, $$B70000004$$)) ->> $$estado$$;\nselect pg_sleep(2) \\g /dev/null\ncommit;\n' "$SA" | s c1 ) &
sleep 0.7
( printf '%s\nselect (api.plataforma_alta_empresa($$Conc Dos$$, tests.id($$user-n3$$), $$v1$$, $$REF-2$$, $$B70000005$$)) ->> $$estado$$;\n' "$SA" | s c2 ) &
wait
esperar "dos altas a la vez con la misma cuenta: la primera crea" "$(cat "$WORK/c1")" "creado "
esperar "y la segunda recibe el error de cuenta con rol" "$(cat "$WORK/c2")" "ERROR:  La cuenta del administrador ya tiene un rol DETAIL:  cuenta_con_rol "
esperar "en total se crearon dos clientes, ninguno a medias" "$(q "select (count(*) - $N0) || '|' || count(*) filter (where nombre like 'Conc %' or nombre = 'Gemela SL') || '|' || (select count(*) from plataforma.alta) || '|' || (select count(*) from core.rol_usuario where user_id in (tests.id('user-n1'), tests.id('user-n2'), tests.id('user-n3'))) from core.tenant")" "2|2|2|2"

# Apagar en REPEATABLE READ con una instantánea anterior al encendido de otra sesión.
( printf '%s\nbegin;\nselect (plataforma.activar_modulo(tests.id($$tenant-d$$), $$ausencias$$, $$T-1$$)) ->> $$estado$$;\nselect pg_sleep(2) \\g /dev/null\ncommit;\n' "$SA" | s m1 ) &
sleep 0.7
( printf '%s\n\\set VERBOSITY sqlstate\nbegin isolation level repeatable read;\nselect count(*) from core.modulo_catalogo \\g /dev/null\nselect (plataforma.desactivar_modulo(tests.id($$tenant-d$$), $$ausencias$$, $$T-2$$)) ->> $$estado$$;\ncommit;\n' "$SA" | s m2 ) &
wait
esperar "encender mientras otra sesión apaga con una instantánea anterior: el encendido se confirma" "$(cat "$WORK/m1")" "activado "
esperar "y el apagado contesta 40001, reintentable, en vez de un 23505" "$(cat "$WORK/m2")" "ERROR:  40001 "
esperar "el reintento del apagado funciona" "$(printf '%s\nselect (plataforma.desactivar_modulo(tests.id($$tenant-d$$), $$ausencias$$, $$T-2$$)) ->> $$estado$$;\n' "$SA" | "${P[@]}" -At)" "desactivado"
esperar "y la auditoría de D verifica con sus anotaciones en orden" \
  "$(q "select (ledger.verificar_auditoria(tests.id('tenant-d'))) ->> 'ok' || '|' || (select string_agg(replace(accion, 'plataforma.', ''), ',' order by seq) from ledger.auditoria_admin where tenant_id = tests.id('tenant-d') and accion like 'plataforma.%')")" \
  "true|activar_modulo,desactivar_modulo"
echo "Módulos: todas las comprobaciones pasan."
