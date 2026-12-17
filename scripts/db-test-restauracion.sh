#!/usr/bin/env bash
# L1-S-22: restaurar una copia y verificar el libro. Crea un libro con datos sintéticos, lo vuelca
# con pg_dump, lo restaura en otra base y comprueba que la cadena verifica y que la cabecera
# publicada antes de la copia coincide. Después quita un evento de la copia restaurada y
# comprueba que el verificador señala exactamente cuál falta.
# La restauración usa --disable-triggers: sin ello, los disparadores de core reescribirían
# instantes y duplicarían filas de auditoría al cargar los datos.
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d /tmp/kanten-rest.XXXXXX)"; PORT="${DB_TEST_PORT:-54332}"
if [ "$(id -u)" -eq 0 ]; then chown postgres:postgres "$WORK"; chmod 755 "$WORK"; AS=(su postgres -s /bin/bash -c); else AS=(bash -c); fi
run_pg() { "${AS[@]}" "$1"; }
cleanup() { run_pg "'$BIN/pg_ctl' -D '$WORK/data' -m immediate stop >/dev/null 2>&1 || true"; rm -rf "$WORK"; }
trap cleanup EXIT
run_pg "'$BIN/initdb' -D '$WORK/data' -U postgres -A trust --no-sync >/dev/null"
run_pg "'$BIN/pg_ctl' -D '$WORK/data' -w -o \"-k $WORK -p $PORT -c listen_addresses='' -c fsync=off\" -l '$WORK/log' start >/dev/null"
P=("$BIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres)
fallo() { echo "FALLO: $1" >&2; exit 1; }
esperar() { [ "$2" = "$3" ] && echo "ok - $1" || fallo "$1 (esperado '$3', obtenido '$2')"; }

for db in origen copia; do
  "${P[@]}" -d postgres -c "create database $db" >/dev/null
  "${P[@]}" -d $db -f "$REPO/supabase/tests/support/supabase_stub.sql" >/dev/null
done
for f in "$REPO"/supabase/migrations/*.sql; do "${P[@]}" -d origen -f "$f" >/dev/null; done
"${P[@]}" -d origen >/dev/null <<'SQL'
insert into core.tenant (id, nombre) select md5('t' || k)::uuid, 'Simulado ' || k from generate_series(0, 1) k;
insert into core.sede (id, tenant_id, nombre) select md5('s' || k)::uuid, md5('t' || k)::uuid, 'Sede' from generate_series(0, 1) k;
insert into core.trabajador (tenant_id, worker_ref, sede_id) select md5('t' || k)::uuid, md5('w' || k)::uuid, md5('s' || k)::uuid from generate_series(0, 1) k;
do $$ declare i int; k int; begin
  for k in 0..1 loop for i in 1..200 loop
    perform ledger.ingerir(md5('t' || k)::uuid, jsonb_build_object('event_id', gen_random_uuid(), 'origen', 'aparato', 'declared_metodo', 'nfc_sdm', 'declared_g_level', 3, 'device_id', md5('d' || k)::uuid,
      'device_seq', i, 'device_prev_hash', repeat('0', 64), 'worker_ref', md5('w' || k)::uuid, 'event_type', 'entrada',
      'schema_version', 1, 't_wall', '2026-11-27T08:00:00Z', 't_mono', i, 'boot_id', md5('b')::uuid, 'declared_time_quality', 'anclada')::text,
      null, null, false);
    if i % 70 = 0 then perform ledger.sellar_lote(md5('t' || k)::uuid); end if;
  end loop; end loop; end $$;
SQL
CAB="$("${P[@]}" -d origen -At -c "select (ledger.publicar_cabecera(md5('t0')::uuid, 'copia-externa') - 'tenant_id')::text")"
ORIGEN_OK="$("${P[@]}" -d origen -At -c "select ledger.verificar_cadena(md5('t0')::uuid) ->> 'ultimo_hash'")"
"$BIN/pg_dump" -h "$WORK" -p "$PORT" -U postgres -Fc -n app -n core -n secure -n ledger -n altas -n cobro -d origen -f "$WORK/copia.dump"
"$BIN/pg_restore" -h "$WORK" -p "$PORT" -U postgres --no-owner --disable-triggers -d copia "$WORK/copia.dump" 2>"$WORK/rest.err" || true
grep -i -E 'error' "$WORK/rest.err" | grep -v -E 'already exists|schema "public"' && fallo "la restauración dio errores" || true

R="$("${P[@]}" -d copia -At -c "select ledger.verificar_cadena(md5('t0')::uuid, jsonb_build_array('$CAB'::jsonb)) ->> 'ok'")"
esperar "la copia restaurada verifica, con la cabecera guardada fuera" "$R" "true"
esperar "la cabeza restaurada es la del origen" "$("${P[@]}" -d copia -At -c "select ledger.verificar_cadena(md5('t0')::uuid) ->> 'ultimo_hash'")" "$ORIGEN_OK"
esperar "400 eventos restaurados" "$("${P[@]}" -d copia -At -c "select count(*) from ledger.evento")" "400"
esperar "el otro cliente también verifica" "$("${P[@]}" -d copia -At -c "select ledger.verificar_cadena(md5('t1')::uuid) ->> 'ok'")" "true"
esperar "la auditoría restaurada verifica" "$("${P[@]}" -d copia -At -c "select ledger.verificar_auditoria(md5('t0')::uuid) ->> 'ok'")" "true"

# Copia incompleta: falta un evento.
"${P[@]}" -d copia -c "set session_replication_role = replica; delete from ledger.evento where tenant_id = md5('t0')::uuid and seq = 50" >/dev/null
esperar "la copia incompleta no verifica" "$("${P[@]}" -d copia -At -c "select ledger.verificar_cadena(md5('t0')::uuid) ->> 'ok'")" "false"
esperar "y señala el hueco: esperaba la 50 y encontró la 51" \
  "$("${P[@]}" -d copia -At -c "select (d ->> 'esperada') || '/' || (d ->> 'seq') from jsonb_array_elements(ledger.verificar_cadena(md5('t0')::uuid) -> 'detalle') d where d ->> 'motivo' = 'hueco_o_repeticion_de_secuencia' limit 1")" "50/51"
echo "Restauración: todas las comprobaciones pasan."
