-- Semilla extra del recorrido de ALTAS (datos sintéticos). Se carga después de scripts/e2e/semilla.sql.
-- Publica una planificación de dos semanas para Ana (sede Centro) llamando a las funciones reales de
-- api con el claim de la administradora, y da a la empresa A un par de sedes y puestos.
-- Superadministrador de plataforma (sin empresa). Su segundo factor lo da el servidor simulado.
insert into auth.users (id, email) values (md5('ops-e2e:u-plataforma')::uuid, 'plataforma@piloto.test');
insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values (md5('ops-e2e:u-plataforma')::uuid, null, 'superadmin', '{}');
-- La otra empresa (B) tiene una segunda sede, para repartir entre dos sedes de una misma empresa.
insert into core.sede (id, tenant_id, nombre, zona_horaria) values (md5('ops-e2e:sede-b2')::uuid, md5('ops-e2e:tenant-b')::uuid, 'Sede B Sur', 'Europe/Madrid');

select set_config('request.jwt.claims', jsonb_build_object(
    'sub', md5('ops-e2e:u-admin-a')::uuid, 'role', 'authenticated', 'aal', 'aal2', 'exp', extract(epoch from now())::bigint + 3600,
    'ops_tenant_id', md5('ops-e2e:tenant-a')::uuid, 'ops_rol', 'admin_tenant', 'ops_sedes', '[]'::jsonb)::text, false);
set role authenticated;
create temp table q (k text primary key, v text);
grant all on q to public;
insert into q select 'cuadrante', api.asegurar_cuadrante(md5('ops-e2e:sede-centro')::uuid, (now() at time zone 'Europe/Madrid')::date - 1, (now() at time zone 'Europe/Madrid')::date + 13)::text;
insert into q select 'puesto', api.crear_puesto('Limpieza de oficinas', '#0B7A6F', 30)::text;
do $$
declare
  v_cuad uuid := (select v::uuid from q where k = 'cuadrante');
  v_puesto uuid := (select v::uuid from q where k = 'puesto');
  v_ref uuid := (select worker_ref from core.trabajador where id = md5('ops-e2e:t-ana')::uuid);
  v_hoy date := (now() at time zone 'Europe/Madrid')::date;
  i int;
begin
  for i in 0..12 loop
    if extract(isodow from v_hoy + i) < 6 then
      perform api.poner_turno(v_cuad, v_ref, ((v_hoy + i)::timestamp + time '08:00') at time zone 'Europe/Madrid',
                              ((v_hoy + i)::timestamp + time '16:00') at time zone 'Europe/Madrid', v_puesto, 30,
                              case when i = 0 then 'Llave en recepción' end);
    end if;
  end loop;
  -- Un turno de hoy aunque sea fin de semana, para que siempre haya algo que fichar.
  if extract(isodow from v_hoy) >= 6 then
    perform api.poner_turno(v_cuad, v_ref, (v_hoy::timestamp + time '08:00') at time zone 'Europe/Madrid',
                            (v_hoy::timestamp + time '16:00') at time zone 'Europe/Madrid', v_puesto, 30, 'Llave en recepción');
  end if;
  perform api.publicar(v_cuad);
end $$;
reset role;

-- Las personas con cuenta ya han leído la información sobre datos (ver ../lectura-informacion.sql).
\ir ../lectura-informacion.sql
