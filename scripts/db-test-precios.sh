#!/usr/bin/env bash
# Migración de empresas que ya existían al modelo de planes por trabajador (migración 20270105000100, D-PRE-9).
# Aplica todas las migraciones ANTERIORES, siembra empresas del modelo antiguo (suscripción por centro y módulos,
# módulos dados por contrato, búsqueda externa encendida, una sin nada), aplica la migración de precios y comprueba
# que nadie pierde ningún módulo ni ningún trabajador, que cada empresa recibe el plan más bajo que cubre lo que
# tenía, que lo que ya estaba por encima del límite del plan Gratis sigue ahí, que las sesiones de Checkout viejas
# quedan cerradas y que la auditoría de cada empresa sigue verificando.
# Uso: scripts/db-test-precios.sh   (DB_TEST_PORT elige el puerto; DB_TEST_MIGRACIONES apunta a otra copia)
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
MIG="${DB_TEST_MIGRACIONES:-$REPO/supabase/migrations}"
PRECIOS="20270105000100_precios_por_trabajador.sql"
WORK="$(mktemp -d /tmp/kanten-pre.XXXXXX)"; PORT="${DB_TEST_PORT:-54336}"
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
for f in "$MIG"/*.sql; do
  [[ "$(basename "$f")" < "$PRECIOS" ]] || continue
  "${P[@]}" -f "$f" >/dev/null 2>&1
done

# ---------------------------------------------------------------------------------------------
# Empresas del modelo antiguo
# ---------------------------------------------------------------------------------------------
"${P[@]}" >/dev/null <<'SQL'
create function pg_temp.id(p text) returns uuid language sql immutable as $$ select md5('precios-antiguo:' || p)::uuid $$;
insert into core.tenant (id, nombre, pais) values
  (pg_temp.id('a'), 'Antigua A (suscripción por centro)', 'ES'), (pg_temp.id('b'), 'Antigua B (sin módulos, con plantilla grande)', 'ES'),
  (pg_temp.id('c'), 'Antigua C (placas NFC por contrato)', 'ES'), (pg_temp.id('d'), 'Antigua D (búsqueda externa)', 'ES'),
  (pg_temp.id('e'), 'Antigua E (módulo por contrato y cobro)', 'ES');
-- A: tres centros, 8 trabajadores, suscripción antigua con cuadrantes y ausencias que encendió el cobro.
insert into core.sede (tenant_id, nombre) select pg_temp.id('a'), 'Sede ' || n from generate_series(1, 3) n;
insert into core.trabajador (tenant_id) select pg_temp.id('a') from generate_series(1, 8);
insert into core.modulo_tenant (tenant_id, modulo, activo) values (pg_temp.id('a'), 'cuadrantes', true), (pg_temp.id('a'), 'ausencias', true);
insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values (pg_temp.id('a'), 'cus_ANTIGUAA');
insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, plan, centros, modulos, modulos_aplicados, total_mensual_centimos, ultimo_evento_id, ultimo_evento_creado) values
  (pg_temp.id('a'), 'sub_ANTIGUAA', 'active', 'base', 3, '{cuadrantes,ausencias}', '{cuadrantes,ausencias}', 5100, 'evt_antiguoA', now());
insert into cobro.sesion_checkout (stripe_session_id, tenant_id, plan, centros, modulos, total_mensual_centimos, estado) values
  ('cs_test_ANTIGUAA', pg_temp.id('a'), 'base', 3, '{cuadrantes}', 5100, 'abierta'), ('cs_test_ANTIGUAB', pg_temp.id('a'), 'base', 3, '{cuadrantes}', 5100, 'completada');
-- B: 12 trabajadores y 2 centros, sin ningún módulo.
insert into core.sede (tenant_id, nombre) select pg_temp.id('b'), 'Sede ' || n from generate_series(1, 2) n;
insert into core.trabajador (tenant_id) select pg_temp.id('b') from generate_series(1, 12);
-- C: placas NFC y ausencias dadas por la plataforma (sin suscripción).
insert into core.modulo_tenant (tenant_id, modulo, activo) values (pg_temp.id('c'), 'placas_nfc', true), (pg_temp.id('c'), 'ausencias', true), (pg_temp.id('c'), 'rondas', false);
-- D: solo ausencias, pero con la búsqueda externa del asistente encendida.
insert into core.modulo_tenant (tenant_id, modulo, activo) values (pg_temp.id('d'), 'ausencias', true), (pg_temp.id('d'), 'asistente_ia', true);
insert into ia_externa.config (tenant_id, externa_activa, proveedor) values (pg_temp.id('d'), true, 'anthropic');
-- E: un módulo por contrato (ofertas) y otro del cobro (cuadrantes), con la suscripción cancelada.
insert into core.modulo_tenant (tenant_id, modulo, activo) values (pg_temp.id('e'), 'ofertas_turno', true), (pg_temp.id('e'), 'cuadrantes', false);
insert into cobro.cliente_stripe (tenant_id, stripe_customer_id) values (pg_temp.id('e'), 'cus_ANTIGUAE');
insert into cobro.suscripcion (tenant_id, stripe_subscription_id, estado, plan, centros, modulos, modulos_aplicados, total_mensual_centimos, ultimo_evento_id, ultimo_evento_creado) values
  (pg_temp.id('e'), 'sub_ANTIGUAE', 'canceled', 'base', 1, '{cuadrantes}', '{}', 4900, 'evt_antiguoE', now());
SQL
id() { echo "$(q "select md5('precios-antiguo:$1')::uuid")"; }
A="$(id a)"; B="$(id b)"; C="$(id c)"; D="$(id d)"; E="$(id e)"
MODULOS_ANTES="$(q "select string_agg(tenant_id || ':' || modulo || ':' || activo, ',' order by tenant_id, modulo) from core.modulo_tenant")"
TRAB_ANTES="$(q "select string_agg(tenant_id || ':' || count, ',' order by tenant_id) from (select tenant_id, count(*) from core.trabajador group by tenant_id) x")"
SEDES_ANTES="$(q "select count(*) from core.sede")"

# ---------------------------------------------------------------------------------------------
# Migración
# ---------------------------------------------------------------------------------------------
"${P[@]}" -f "$MIG/$PRECIOS" >/dev/null 2>&1 || { "${P[@]}" -f "$MIG/$PRECIOS" 2>&1 | tail -5 >&2; fallo "la migración falla sobre datos antiguos"; }
plan() { q "select plan || '/' || fuente || '/' || coalesce(modalidad, '-') from cobro.plan_tenant where tenant_id = '$1'"; }

esperar "A (cuadrantes y ausencias, suscripción) recibe Profesional con su suscripción" "$(plan "$A")" "profesional/suscripcion/mensual"
esperar "B (sin módulos) recibe Esencial, asignado por la migración" "$(plan "$B")" "esencial/migracion/-"
esperar "C (placas NFC) recibe Completo" "$(plan "$C")" "completo/migracion/-"
esperar "D (búsqueda externa encendida) recibe Completo aunque solo tenga ausencias" "$(plan "$D")" "completo/migracion/-"
esperar "E (ofertas de turno) recibe Profesional" "$(plan "$E")" "profesional/suscripcion/mensual"
esperar "cada empresa tiene su plan, ni más ni menos" "$(q "select (select count(*) from core.tenant) = (select count(*) from cobro.plan_tenant)")" "t"
esperar "ninguna empresa antigua queda en Gratis (los límites no se les imponen)" "$(q "select count(*) from cobro.plan_tenant where plan = 'gratis'")" "0"

esperar "los módulos de todas las empresas quedan exactamente como estaban" "$(q "select string_agg(tenant_id || ':' || modulo || ':' || activo, ',' order by tenant_id, modulo) from core.modulo_tenant")" "$MODULOS_ANTES"
esperar "los trabajadores de todas las empresas siguen ahí" "$(q "select string_agg(tenant_id || ':' || count, ',' order by tenant_id) from (select tenant_id, count(*) from core.trabajador group by tenant_id) x")" "$TRAB_ANTES"
esperar "y los centros" "$(q "select count(*) from core.sede")" "$SEDES_ANTES"

esperar "la suscripción antigua de A pasa a plan Profesional mensual con 8 trabajadores" "$(q "select plan || '/' || modalidad || '/' || trabajadores || '/' || origen || '/' || estado from cobro.suscripcion where tenant_id = '$A'")" "profesional/mensual/8/suscripcion/active"
esperar "con los módulos que el cobro tenía encendidos anotados, para poder apagarlos" "$(q "select string_agg(m, ',' order by m) from cobro.plan_tenant, unnest(modulos_aplicados) m where tenant_id = '$A'")" "ausencias,cuadrantes"
esperar "la suscripción cancelada de E conserva su estado" "$(q "select estado from cobro.suscripcion where tenant_id = '$E'")" "canceled"
esperar "la sesión de Checkout antigua abierta queda expirada" "$(q "select estado from cobro.sesion_checkout where stripe_session_id = 'cs_test_ANTIGUAA'")" "expirada"
esperar "la completada se conserva" "$(q "select estado from cobro.sesion_checkout where stripe_session_id = 'cs_test_ANTIGUAB'")" "completada"

# Cadena completa: las migraciones posteriores (segunda tanda de precios) se aplican encima sin cambiar lo asignado.
PLAN_ANTES="$(q "select string_agg(tenant_id || ':' || plan, ',' order by tenant_id) from cobro.plan_tenant")"
for f in "$MIG"/*.sql; do
  [[ "$(basename "$f")" > "$PRECIOS" ]] || continue
  "${P[@]}" -f "$f" >/dev/null 2>&1 || { "${P[@]}" -f "$f" 2>&1 | tail -5 >&2; fallo "la migración posterior $(basename "$f") falla sobre datos antiguos"; }
done
esperar "las migraciones posteriores no cambian el plan de ninguna empresa antigua" "$(q "select string_agg(tenant_id || ':' || plan, ',' order by tenant_id) from cobro.plan_tenant")" "$PLAN_ANTES"
esperar "ninguna empresa antigua es durmiente ni está en lista de espera" "$(q "select count(*) from cobro.plan_tenant where estado_gratis <> 'activa'")" "0"
esperar "y las evaluaciones diarias no duermen a quien no es Gratis, aunque lleve años sin actividad" "$(q "select (cobro.evaluar_gratis(now() + interval '400 days')) ->> 'durmientes_nuevas'")" "0"

# B tiene 12 trabajadores y 2 centros: más de lo que admite Gratis. Sigue pudiendo crecer porque su plan es Esencial.
"${P[@]}" -c "insert into core.trabajador (tenant_id) values ('$B'); insert into core.sede (tenant_id, nombre) values ('$B', 'Sede nueva')" >/dev/null
esperar "B puede dar de alta a un trabajador y un centro más: no se le impone el límite de Gratis" "$(q "select cobro.trabajadores_activos('$B') || '/' || cobro.centros('$B')")" "13/3"
# Una empresa nueva por la vía de la plataforma sí nace en Gratis y tiene los límites.
"${P[@]}" >/dev/null <<'SQL'
begin;
insert into core.tenant (id, nombre) values (md5('nueva')::uuid, 'Nueva');
insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original) values (md5('nueva')::uuid, 'ES', 'B76543210', 'B-76543210');
insert into plataforma.alta (tenant_id, referencia) values (md5('nueva')::uuid, 'contrato-nueva');
commit;
SQL
esperar "una alta nueva nace en Gratis al cerrar la transacción" "$(q "select plan || '/' || fuente from cobro.plan_tenant where tenant_id = md5('nueva')::uuid")" "gratis/gratis"
esperar "con los módulos de Esencial" "$(q "select string_agg(modulo, ',' order by modulo) from core.modulo_tenant where tenant_id = md5('nueva')::uuid and activo")" "asistente_ia,base_conocimiento,metodos_fichaje,pausas"
"${P[@]}" -c "insert into core.trabajador (tenant_id) select md5('nueva')::uuid from generate_series(1, 5)" >/dev/null
if "${P[@]}" -c "insert into core.trabajador (tenant_id) values (md5('nueva')::uuid)" >/dev/null 2>&1; then fallo "el sexto trabajador de una alta nueva debía rechazarse"; else echo "ok - el sexto trabajador de una alta nueva se rechaza en la base de datos"; fi

# Auditoría de las empresas migradas.
for t in "$A" "$B" "$C" "$D" "$E"; do
  esperar "la cadena de auditoría de ${t:0:8} verifica" "$(q "select (ledger.verificar_auditoria('$t')) ->> 'ok'")" "true"
  esperar "y deja constancia de la asignación de plan" "$(q "select count(*) from ledger.auditoria_admin where tenant_id = '$t' and accion = 'cobro.plan_migracion'")" "1"
done
echo "Migración de precios: todas las comprobaciones pasan."
