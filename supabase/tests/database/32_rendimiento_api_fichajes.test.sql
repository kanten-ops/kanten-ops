-- Rendimiento de la API de lectura de fichajes (revisión de seguridad 19-12-2026, A-2). La versión anterior de integ.api_fichajes concatenaba jsonb
-- dentro de un bucle y su coste crecía con el cuadrado del tamaño de la respuesta: 12.400 jornadas tardaban 56 s y bastaban unas pocas llamadas
-- paralelas para ocupar el pool de la API de todas las empresas. Esta prueba fabrica 200 personas con una jornada diaria durante 62 días (12.400
-- jornadas, 24.800 fichajes en el libro) y falla si leerlas todas, en las páginas de 50 personas que ahora impone la API, tarda más de 3 segundos.
-- Es lenta de preparar (el libro encadena cada fichaje) y por eso va en su propio archivo.
begin;
select no_plan();
\ir fixtures/planificacion.sql

create function tests.fichar(p_t text, p_worker uuid, p_tipo text, p_hora timestamptz, p_key text)
returns uuid language plpgsql security definer as $$
declare r jsonb; v_ev uuid := md5('evn:' || p_key)::uuid;
begin
  r := ledger.ingerir(tests.id('tenant-' || p_t), jsonb_build_object('event_id', v_ev, 'origen', 'aparato',
         'device_id', md5('devn:' || p_key)::uuid, 'device_seq', 1, 'device_prev_hash', repeat('0', 64),
         'worker_ref', p_worker, 'event_type', p_tipo, 'schema_version', 1,
         't_wall', to_char(p_hora at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), 't_mono', 1000,
         'boot_id', md5('bootn')::uuid, 'declared_time_quality', 'anclada', 'declared_metodo', 'qr_dinamico',
         'declared_g_level', 3)::text, null, null, false, null);
  if r ->> 'estado' <> 'creado' then raise exception 'fichaje fallido: %', r; end if;
  return v_ev;
end $$;

insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'api_webhooks', true);
select tests.actuar('admin_tenant', 'a');
insert into tests.k values ('tok', (api.integ_clave_crear('Rendimiento', array['fichajes'], 30, 120)) ->> 'clave');
reset role;
-- Lunes de hace nueve semanas: 62 días hacia delante caben en el pasado.
insert into tests.k values ('base', (date_trunc('week', current_date - 63))::date::text);

-- 200 personas de la empresa A (las del fixture y las que falten) y una jornada de ocho horas cada día, 62 días.
insert into core.trabajador (tenant_id, sede_id)
select tests.id('tenant-a'), tests.id('sede-a1') from generate_series(1, 200 - (select count(*)::int from core.trabajador where tenant_id = tests.id('tenant-a')));
do $$
declare
  w record;
  d int;
  v_base date := (select v::date from tests.k where n = 'base');
  v_i int := 0;
begin
  for w in select worker_ref from core.trabajador where tenant_id = tests.id('tenant-a') order by id loop
    v_i := v_i + 1;
    for d in 0 .. 61 loop
      perform tests.fichar('a', w.worker_ref, 'entrada', ((v_base + d)::text || ' 08:00')::timestamp at time zone 'Europe/Madrid', 'e' || v_i || '-' || d);
      perform tests.fichar('a', w.worker_ref, 'salida', ((v_base + d)::text || ' 16:00')::timestamp at time zone 'Europe/Madrid', 's' || v_i || '-' || d);
    end loop;
  end loop;
end $$;
select is((select count(*) from core.trabajador where tenant_id = tests.id('tenant-a')), 200::bigint, 'hay 200 personas en la empresa');

-- La API, como la ejecuta su función de borde: con el rol ops_integracion, páginas de 50 personas, y se mide todo el recorrido.
grant usage on schema tests to ops_integracion;
set local role ops_integracion;
create temp table medida (paginas int, filas int, ms numeric);
do $$
declare
  t0 timestamptz := clock_timestamp();
  r jsonb;
  cur text := null;
  v_pag int := 0;
  v_filas int := 0;
  v_base date := (select v::date from tests.k where n = 'base');
begin
  loop
    r := integ.api_fichajes((select v from tests.k where n = 'tok'), v_base, v_base + 61, null, false, 50, cur);
    if r ->> 'estado' <> '200' then raise exception 'respuesta inesperada: %', r; end if;
    v_pag := v_pag + 1;
    v_filas := v_filas + jsonb_array_length(r #> '{cuerpo,datos}');
    cur := r #>> '{cuerpo,siguiente}';
    exit when cur is null or v_pag > 20;
  end loop;
  insert into medida values (v_pag, v_filas, extract(milliseconds from clock_timestamp() - t0));
end $$;
select is((select paginas from medida), 4, '200 personas en páginas de 50 son cuatro páginas');
select is((select filas from medida), 12400, 'con las 12.400 jornadas, ni una de más ni de menos');
select is((select ms < 3000 from medida), true, 'y leerlas todas tarda menos de 3 s (medido: ' || (select round(ms)::text from medida) || ' ms)');
select is(integ.api_fichajes((select v from tests.k where n = 'tok'), (select v::date from tests.k where n = 'base'), (select v::date + 61 from tests.k where n = 'base'), null, false, 200) ->> 'estado', '400',
  'la página máxima son 50 personas: pedir 200 en una sola llamada se rechaza');
reset role;

select * from finish();
rollback;
