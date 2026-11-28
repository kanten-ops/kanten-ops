#!/usr/bin/env bash
# Medición del libro (L1-R-05 contención de la cadena y L1-R-09 tiempo de verificación) sobre un
# PostgreSQL temporal. Los números son de ESTA máquina y no representan a Supabase: sirven para
# comparar cambios y para comprobar que la concurrencia no deja huecos ni repetidos.
# Uso: scripts/db-bench-ledger.sh [segundos=10] [clientes=8] [eventos_para_verificar=50000]
set -euo pipefail
SEG="${1:-10}"; CLI="${2:-8}"; N_VERIF="${3:-50000}"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d /tmp/kanten-bench.XXXXXX)"; PORT="${DB_TEST_PORT:-54331}"
if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$WORK"; chmod 755 "$WORK"; AS=(su postgres -s /bin/bash -c); else AS=(bash -c); fi
run_pg() { "${AS[@]}" "$1"; }
cleanup() { run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$WORK"; }
trap cleanup EXIT
run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"
P=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres)
"${P[@]}" -d postgres -c "create database b" >/dev/null
"${P[@]}" -d b -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
for f in "$REPO"/supabase/migrations/*.sql; do "${P[@]}" -d b -f "$f" >/dev/null; done
"${P[@]}" -d b >/dev/null <<'SQL'
insert into core.tenant (id, nombre) select md5('t' || k)::uuid, 'Simulado ' || k from generate_series(0, 7) k;
insert into core.sede (id, tenant_id, nombre) select md5('s' || k)::uuid, md5('t' || k)::uuid, 'Sede' from generate_series(0, 7) k;
insert into core.trabajador (tenant_id, worker_ref, sede_id) select md5('t' || k)::uuid, md5('w' || k)::uuid, md5('s' || k)::uuid from generate_series(0, 7) k;
SQL
cat > "$WORK/ing.sql" <<'SQL'
\set n :n + 1
\set k :client_id % :modulo
select ledger.ingerir(md5('t' || :k)::uuid, jsonb_build_object(
  'event_id', gen_random_uuid(), 'origen', 'aparato', 'declared_metodo', 'nfc_sdm', 'declared_g_level', 3, 'device_id', md5('d' || :client_id)::uuid, 'device_seq', :n,
  'device_prev_hash', repeat('0', 64), 'worker_ref', md5('w' || :k)::uuid, 'event_type', 'entrada',
  'schema_version', 1, 't_wall', '2026-11-27T08:00:00Z', 't_mono', :n, 'boot_id', md5('b')::uuid,
  'declared_time_quality', 'anclada')::text, null, null, false);
SQL
escenario() { # $1 nombre, $2 módulo de tenants
  "${P[@]}" -d b -c "truncate table core.registro_seguridad" >/dev/null 2>&1 || true
  echo "== $1: $CLI clientes, $SEG s"
  "$BIN/pgbench" -h "$WORK" -p "$PORT" -U postgres -n -c "$CLI" -j "$CLI" -T "$SEG" -D n=0 -D modulo="$2" -f "$WORK/ing.sql" b | grep -E 'tps|latency average|number of transactions actually'
}
escenario "Contención: todos los clientes sobre UN tenant" 1
echo "-- comprobación tras la carga concurrente"
R="$("${P[@]}" -d b -At -c "select (count(*) = max(seq) and count(distinct seq) = count(*))::text || ' ' || count(*) from ledger.evento where tenant_id = md5('t0')::uuid")"
echo "secuencia sin huecos ni repetidos: ${R%% *} (${R##* } eventos)"
[ "${R%% *}" = "true" ] || { echo "FALLO: la concurrencia dejó huecos o repetidos" >&2; exit 1; }
V="$("${P[@]}" -d b -At -c "select ledger.verificar_cadena(md5('t0')::uuid) ->> 'ok'")"
echo "verificador: ok=$V"
[ "$V" = "true" ] || { echo "FALLO: el verificador no acepta la cadena tras la carga" >&2; exit 1; }
escenario "Sin contención: clientes repartidos en 8 tenants" 8
T="$("${P[@]}" -d b -At -c "select count(*) filter (where ledger.verificar_cadena(md5('t' || k)::uuid) ->> 'ok' = 'true') from generate_series(0, 7) k")"
echo "tenants verificados ok: $T de 8"
[ "$T" = "8" ] || { echo "FALLO: algún tenant no verifica" >&2; exit 1; }
echo "== L1-R-09: tiempo de verificación con ~$N_VERIF eventos en un tenant"
"${P[@]}" -d b -At >/dev/null <<SQL
do \$\$ declare i int; begin
  for i in 1..$N_VERIF loop
    perform ledger.ingerir(md5('t3')::uuid, jsonb_build_object('event_id', gen_random_uuid(), 'origen', 'aparato', 'declared_metodo', 'nfc_sdm', 'declared_g_level', 3, 'device_id', md5('dv')::uuid,
      'device_seq', 1000000 + i, 'device_prev_hash', repeat('0', 64), 'worker_ref', md5('w3')::uuid, 'event_type', 'entrada',
      'schema_version', 1, 't_wall', '2026-11-27T08:00:00Z', 't_mono', i, 'boot_id', md5('b')::uuid, 'declared_time_quality', 'anclada')::text,
      null, null, false);
  end loop; end \$\$;
SQL
"${P[@]}" -d b -At -c "select 'eventos=' || (r ->> 'n_eventos') || ' ok=' || (r ->> 'ok') || ' duracion_ms=' || (r ->> 'duracion_ms') from (select ledger.verificar_cadena(md5('t3')::uuid) r) q"
