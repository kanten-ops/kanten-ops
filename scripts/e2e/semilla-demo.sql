-- Semilla de demostración: cuatro empresas FICTICIAS de sectores distintos, dadas de alta con
-- plataforma.alta_cliente (como las daría de alta la plataforma) y trabajadas después por las
-- funciones de la API con la sesión de su administrador, como lo haría una persona. Se carga tras
-- semilla.sql y tras todas las migraciones, como propietario de la base. Los datos de la semana
-- son relativos al día en que se carga: la semana planificada es la del lunes anterior o igual a hoy.
-- Nombres, correos (.test) y cuentas son inventados. Contraseña de todas: Prueba-2026!
--
--   Aurora Limpiezas (ficticia)            limpieza, 3 sedes, 25 personas
--   Talleres Norte Mantenimiento (ficticia) mantenimiento técnico, 2 sedes, 12 personas
--   Vigilancia Faro (ficticia)             seguridad, 3 sedes, 40 personas, turnos de noche
--   Despacho Brújula (ficticia)            oficina pequeña, 1 sede, 5 personas

create schema demo;
grant usage on schema demo to authenticated, anon;

create function demo.id(p text) returns uuid language sql immutable as $$ select md5('ops-demo:' || p)::uuid $$;

-- Simula la petición de una cuenta con su claim firmado por el servidor.
create function demo.actuar(p_user text, p_tenant uuid, p_rol text, p_sedes uuid[] default '{}') returns void
language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', demo.id(p_user), 'role', 'authenticated', 'aal', 'aal2',
    'exp', extract(epoch from now())::bigint + 3600,
    'ops_tenant_id', p_tenant, 'ops_rol', p_rol, 'ops_sedes', to_jsonb(p_sedes))::text, true);
  set local role authenticated;
end $$;

create function demo.actuar_plataforma() returns void
language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', jsonb_build_object(
    'sub', demo.id('u-plataforma'), 'role', 'authenticated', 'aal', 'aal2',
    'exp', extract(epoch from now())::bigint + 3600, 'ops_rol', 'superadmin')::text, true);
  set local role authenticated;
end $$;

grant execute on function demo.id(text), demo.actuar(text, uuid, text, uuid[]), demo.actuar_plataforma() to authenticated;

insert into auth.users (id, email) values (demo.id('u-plataforma'), 'plataforma@ops-demo.test') on conflict (id) do nothing;
insert into core.rol_usuario (user_id, tenant_id, rol) values (demo.id('u-plataforma'), null, 'superadmin');
-- Cuenta que solo administra un grupo: sin rol en ninguna empresa. La fila de grupo.administrador la crea el recorrido del grupo una vez
-- que existe la organización (en producción la crea la propia cuenta al aceptar una invitación).
insert into auth.users (id, email) values (demo.id('u-admin-grupo'), 'grupo@demo-grupo.test') on conflict (id) do nothing;
-- Cuenta sin rol de empresa cuya única relación con un grupo es una invitación de administrador pendiente: entra, ve la invitación y la
-- acepta o rechaza sin recibir ningún dato de ninguna empresa. La invitación la envía el recorrido del grupo desde su pantalla.
insert into auth.users (id, email) values (demo.id('u-invitado-grupo'), 'invitado@demo-grupo.test') on conflict (id) do nothing;

create function demo.nombre(i int) returns text language sql immutable as $$
  select (array['Lucía','Mateo','Carmen','Javier','Elena','Pablo','Marta','Sergio','Nuria','Álvaro','Irene','Hugo','Paula','Diego','Sara',
                'Raúl','Laura','Adrián','Cristina','Iván','Rocío','Óscar','Beatriz','Rubén','Alba','Marcos','Silvia','Daniel','Inés','Gonzalo'])[1 + i % 30]
  || ' ' ||
  (array['Moreno','Vidal','Serrano','Ortega','Prieto','Navarro','Campos','Iglesias','Rivas','Montes','Cano','Lozano','Ferrer','Bravo','Pastor',
         'Crespo','Gallardo','Santos','Rubio','Mora','Soto','Esteban','Marín','Blanco','Duarte'])[1 + (i * 7 + i / 30) % 25]
  || ' (ejemplo)'
$$;

grant execute on function demo.nombre(int) to authenticated;

create function demo.empresa(c jsonb) returns void
language plpgsql as $$
declare
  v_slug text := c ->> 'slug';
  v_tenant uuid;
  v_alta jsonb;
  v_sede jsonb;
  v_sede_id uuid;
  v_sedes uuid[] := '{}';
  v_t jsonb;
  v_pu jsonb;
  v_w jsonb;
  v_n int := 0;
  v_k int;
  v_i int;
  v_dia int;
  v_lunes date := date_trunc('week', (now() at time zone 'Europe/Madrid'))::date;
  v_cuad uuid;
  v_trab record;
  v_pat jsonb;
  v_puestos uuid[] := '{}';
  v_puesto uuid;
  v_ini timestamptz;
  v_zona text;
  v_mod text;
  v_sup int;
  v_ops int := 0;
  v_ref uuid;
  v_ausencia jsonb;
  v_aprobar uuid;
begin
  -- 1. La cuenta del administrador y el alta por la plataforma (con los módulos que el cliente contrata ya).
  insert into auth.users (id, email) values (demo.id(v_slug || '-admin'), 'admin@' || v_slug || '.test') on conflict (id) do nothing;
  perform demo.actuar_plataforma();
  v_alta := api.plataforma_alta_empresa(c ->> 'nombre', demo.id(v_slug || '-admin'), 'v1-demo', 'demo-' || v_slug,
              'DEMO' || upper(substr(md5(v_slug), 1, 8)), array(select jsonb_array_elements_text(c -> 'modulos')), 'ES');
  v_tenant := (v_alta ->> 'tenant_id')::uuid;

  -- 2. El administrador monta sedes, puestos y personas.
  perform demo.actuar(v_slug || '-admin', v_tenant, 'admin_tenant');
  for v_sede in select * from jsonb_array_elements(c -> 'sedes') loop
    v_sede_id := api.crear_sede(v_sede ->> 'nombre', 'Europe/Madrid', v_sede ->> 'direccion',
                                (v_sede ->> 'lat')::numeric, (v_sede ->> 'lon')::numeric, 150,
                                case when v_sede ? 'lat' then 'avisar' else 'off' end);
    v_sedes := v_sedes || v_sede_id;
    perform api.crear_zona(v_sede_id, z) from jsonb_array_elements_text(v_sede -> 'zonas') z;
  end loop;
  if c ? 'puestos' then
    for v_pu in select * from jsonb_array_elements(c -> 'puestos') loop
      v_puestos := v_puestos || api.crear_puesto(v_pu ->> 'nombre', v_pu ->> 'color', (v_pu ->> 'descanso')::int);
    end loop;
  end if;

  v_k := 0;
  for v_sede in select * from jsonb_array_elements(c -> 'sedes') loop
    v_k := v_k + 1;
    v_sede_id := v_sedes[v_k];
    for v_i in 1 .. (v_sede ->> 'n')::int loop
      v_n := v_n + 1;
      v_w := api.crear_trabajador(demo.nombre(v_n + (c ->> 'semilla')::int), v_sede_id);
      -- Las dos primeras personas de la primera sede tienen cuenta propia, para entrar en la app del trabajador.
      if v_ops < 2 and v_k = 1 then
        v_ops := v_ops + 1;
        reset role;
        insert into auth.users (id, email) values (demo.id(v_slug || '-op' || v_ops), 'operario' || v_ops || '@' || v_slug || '.test') on conflict (id) do nothing;
        insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values (demo.id(v_slug || '-op' || v_ops), v_tenant, 'operario', array[v_sede_id]);
        update core.trabajador set user_id = demo.id(v_slug || '-op' || v_ops) where id = (v_w ->> 'id')::uuid;
        perform demo.actuar(v_slug || '-admin', v_tenant, 'admin_tenant');
      end if;
    end loop;
  end loop;

  -- 3. Supervisores (uno por sede principal) y, si la empresa lo pide, un dispatcher. Los crea la plataforma
  --    al dar acceso, como filas de rol; no hay función de API para ello en esta etapa.
  reset role;
  v_sup := 0;
  for v_k in 1 .. least(array_length(v_sedes, 1), coalesce((c ->> 'supervisores')::int, 1)) loop
    v_sup := v_sup + 1;
    insert into auth.users (id, email) values (demo.id(v_slug || '-sup' || v_sup), 'supervisor' || case when v_sup = 1 then '' else v_sup::text end || '@' || v_slug || '.test') on conflict (id) do nothing;
    insert into core.rol_usuario (user_id, tenant_id, rol, sedes) values (demo.id(v_slug || '-sup' || v_sup), v_tenant, 'supervisor', array[v_sedes[v_k]]);
  end loop;
  if (c ->> 'dispatcher')::boolean then
    insert into auth.users (id, email) values (demo.id(v_slug || '-disp'), 'dispatcher@' || v_slug || '.test') on conflict (id) do nothing;
    insert into core.rol_usuario (user_id, tenant_id, rol) values (demo.id(v_slug || '-disp'), v_tenant, 'dispatcher');
  end if;

  -- 4. Saldos de vacaciones y fichajes sintéticos (los eventos entran al libro como los de un dispositivo).
  for v_trab in select t.id, t.worker_ref, t.sede_id, row_number() over (partition by t.sede_id order by t.creado_en, t.id) as n
                  from core.trabajador t where t.tenant_id = v_tenant loop
    perform l4.apuntar(v_tenant, v_trab.worker_ref, v_trab.sede_id, 'devengo', 'vacaciones', 22, null, null);
  end loop;

  -- 5. Equipos y semana planificada y publicada, con la sesión del administrador.
  perform demo.actuar(v_slug || '-admin', v_tenant, 'admin_tenant');
  v_k := 0;
  for v_sede in select * from jsonb_array_elements(c -> 'sedes') loop
    v_k := v_k + 1;
    v_sede_id := v_sedes[v_k];
    v_pat := v_sede -> 'turnos';
    -- Un equipo por franja, con sus miembros.
    for v_i in 0 .. jsonb_array_length(v_pat) - 1 loop
      perform api.crear_equipo(v_sede_id, (v_pat -> v_i) ->> 'equipo', (c ->> 'rotacion')::boolean,
        array(select x.id from (select t.id, row_number() over (order by t.creado_en, t.id) - 1 as r
                                  from core.trabajador t where t.tenant_id = v_tenant and t.sede_id = v_sede_id) x
               where x.r % jsonb_array_length(v_pat) = v_i));
    end loop;
    v_cuad := api.asegurar_cuadrante(v_sede_id, v_lunes, v_lunes + 6);
    for v_trab in select t.worker_ref, row_number() over (order by t.creado_en, t.id) - 1 as r
                    from core.trabajador t where t.tenant_id = v_tenant and t.sede_id = v_sede_id loop
      v_t := v_pat -> (v_trab.r % jsonb_array_length(v_pat))::int;
      v_puesto := case when array_length(v_puestos, 1) is null then null else v_puestos[1 + (v_trab.r % array_length(v_puestos, 1))::int] end;
      for v_dia in 0 .. 6 loop
        -- Cinco días de siete: los dos de descanso rotan por persona.
        continue when ((v_dia + v_trab.r) % 7) in (5, 6) and not (c ->> 'fin_de_semana')::boolean;
        continue when (c ->> 'fin_de_semana')::boolean and ((v_dia + v_trab.r) % 7) in (2, 3);
        v_ini := ((v_lunes + v_dia)::timestamp + (v_t ->> 'ini')::time) at time zone 'Europe/Madrid';
        perform api.poner_turno(v_cuad, v_trab.worker_ref, v_ini, v_ini + ((v_t ->> 'horas')::int * interval '1 hour'),
                                v_puesto, null, null);
      end loop;
    end loop;
    perform api.publicar(v_cuad);
  end loop;

  -- 6. Ausencias: unas pendientes y una aprobada, pedidas por el administrador en nombre de la persona.
  if (c -> 'modulos') ? 'ausencias' then
    for v_trab in select t.worker_ref, row_number() over (order by t.creado_en, t.id) as r
                    from core.trabajador t where t.tenant_id = v_tenant and t.sede_id = v_sedes[1] order by t.creado_en, t.id limit 3 loop
      v_ausencia := api.solicitar_ausencia(v_trab.worker_ref, 'solicitada', 'vacaciones',
                      v_lunes + 21 + v_trab.r::int * 2, v_lunes + 22 + v_trab.r::int * 2);
      if v_trab.r = 1 then v_aprobar := (v_ausencia ->> 'id')::uuid; end if;
    end loop;
    -- La aprueba un supervisor de la sede (el administrador que la pidió no puede aprobársela a sí mismo).
    if v_aprobar is not null and v_sup > 0 then
      perform demo.actuar(v_slug || '-sup1', v_tenant, 'supervisor', array[v_sedes[1]]);
      perform api.decidir_ausencia(v_aprobar, 'aprobada');
    end if;
  end if;
  reset role;
end $$;

grant execute on function demo.empresa(jsonb) to authenticated;

-- Fichajes del día y del anterior: entrada y salida de una de cada tres personas, como si hubieran fichado.
create function demo.fichajes(p_tenant uuid) returns int
language plpgsql as $$
declare
  w record;
  v_n int := 0;
  v_seq int;
  d int;
  v_dev uuid;
begin
  for w in select t.worker_ref, row_number() over (order by t.creado_en, t.id) as r from core.trabajador t where t.tenant_id = p_tenant loop
    continue when w.r % 3 <> 0;
    v_dev := md5('dev' || w.worker_ref::text)::uuid;
    v_seq := 0;
    foreach d in array array[1, 0] loop
      v_seq := v_seq + 1;
      perform ledger.ingerir(p_tenant, jsonb_build_object('event_id', gen_random_uuid(), 'origen', 'aparato', 'declared_metodo', 'nfc_sdm',
        'declared_g_level', 3, 'device_id', v_dev, 'device_seq', v_seq, 'device_prev_hash', repeat('0', 64), 'worker_ref', w.worker_ref,
        'event_type', 'entrada', 'schema_version', 1, 't_wall', to_char((now() - make_interval(days => d, hours => 8)) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        't_mono', v_seq * 2, 'boot_id', md5('boot')::uuid, 'declared_time_quality', 'anclada')::text, null, null, false);
      if d = 1 then
        v_seq := v_seq + 1;
        perform ledger.ingerir(p_tenant, jsonb_build_object('event_id', gen_random_uuid(), 'origen', 'aparato', 'declared_metodo', 'nfc_sdm',
          'declared_g_level', 3, 'device_id', v_dev, 'device_seq', v_seq, 'device_prev_hash', repeat('0', 64), 'worker_ref', w.worker_ref,
          'event_type', 'salida', 'schema_version', 1, 't_wall', to_char((now() - make_interval(days => d, hours => 0)) at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
          't_mono', v_seq * 2, 'boot_id', md5('boot')::uuid, 'declared_time_quality', 'anclada')::text, null, null, false);
        v_n := v_n + 1;
      end if;
      v_n := v_n + 1;
    end loop;
  end loop;
  return v_n;
end $$;

-- ------------------------------------------------------------------------------------------------
-- Las cuatro empresas
-- ------------------------------------------------------------------------------------------------

select demo.empresa($j$ {
  "slug": "aurora", "nombre": "Aurora Limpiezas (ficticia)", "semilla": 0, "supervisores": 3, "dispatcher": false, "rotacion": true, "fin_de_semana": true,
  "modulos": ["cuadrantes", "ofertas_turno", "ausencias", "base_conocimiento", "asistente_ia"],
  "puestos": [{"nombre": "Limpieza general", "color": "#0B7A6F", "descanso": 30}, {"nombre": "Cristales", "color": "#2455B8", "descanso": 30},
              {"nombre": "Zonas comunes", "color": "#B45309", "descanso": 30}],
  "sedes": [
    {"nombre": "Oficinas Plaza Mayor", "direccion": "Plaza Mayor 3, Madrid (ficticia)", "lat": 40.4155, "lon": -3.7074, "zonas": ["Planta 1", "Planta 2", "Aseos"], "n": 9,
     "turnos": [{"equipo": "Mañana", "ini": "06:00", "horas": 8}, {"equipo": "Tarde", "ini": "14:00", "horas": 8}]},
    {"nombre": "Hospital Ejemplo Sur", "direccion": "Avenida de la Salud 20, Madrid (ficticia)", "lat": 40.3600, "lon": -3.6900, "zonas": ["Urgencias", "Quirófanos", "Pasillos"], "n": 9,
     "turnos": [{"equipo": "Mañana", "ini": "07:00", "horas": 8}, {"equipo": "Tarde", "ini": "15:00", "horas": 8}]},
    {"nombre": "Centro Comercial Este", "direccion": "Calle del Comercio 8, Madrid (ficticia)", "zonas": ["Galería", "Aparcamiento"], "n": 7,
     "turnos": [{"equipo": "Apertura", "ini": "07:00", "horas": 8}, {"equipo": "Cierre", "ini": "14:00", "horas": 8}]}
  ] } $j$::jsonb);

select demo.empresa($j$ {
  "slug": "talleres", "nombre": "Talleres Norte Mantenimiento (ficticia)", "semilla": 40, "supervisores": 2, "dispatcher": true, "rotacion": false, "fin_de_semana": false,
  "modulos": ["cuadrantes", "ausencias", "placas_nfc", "base_conocimiento"],
  "puestos": [{"nombre": "Electricidad", "color": "#B45309", "descanso": 30}, {"nombre": "Climatización", "color": "#2455B8", "descanso": 30},
              {"nombre": "Mecánica", "color": "#0B7A6F", "descanso": 45}],
  "sedes": [
    {"nombre": "Taller Central", "direccion": "Polígono Norte, nave 4 (ficticia)", "lat": 40.5200, "lon": -3.6500, "zonas": ["Taller", "Almacén de repuestos"], "n": 8,
     "turnos": [{"equipo": "Jornada", "ini": "08:00", "horas": 8}]},
    {"nombre": "Parque Solar Ejemplo", "direccion": "Camino de la Dehesa s/n (ficticia)", "zonas": ["Campo 1", "Subestación"], "n": 4,
     "turnos": [{"equipo": "Guardia", "ini": "09:00", "horas": 8}]}
  ] } $j$::jsonb);

select demo.empresa($j$ {
  "slug": "faro", "nombre": "Vigilancia Faro (ficticia)", "semilla": 70, "supervisores": 3, "dispatcher": true, "rotacion": true, "fin_de_semana": true,
  "modulos": ["cuadrantes", "ofertas_turno", "ausencias", "pases_temporales", "asistente_ia"],
  "puestos": [{"nombre": "Control de accesos", "color": "#2455B8", "descanso": 30}, {"nombre": "Ronda", "color": "#0B7A6F", "descanso": 30},
              {"nombre": "Central de alarmas", "color": "#B45309", "descanso": 30}],
  "sedes": [
    {"nombre": "Centro Logístico Faro", "direccion": "Carretera de Ejemplo km 12 (ficticia)", "lat": 40.3000, "lon": -3.5500, "zonas": ["Muelles", "Perímetro"], "n": 16,
     "turnos": [{"equipo": "Mañana", "ini": "06:00", "horas": 8}, {"equipo": "Tarde", "ini": "14:00", "horas": 8}, {"equipo": "Noche", "ini": "22:00", "horas": 8}]},
    {"nombre": "Polígono Oeste", "direccion": "Calle del Hierro 5 (ficticia)", "zonas": ["Naves", "Entrada"], "n": 12,
     "turnos": [{"equipo": "Mañana", "ini": "06:00", "horas": 8}, {"equipo": "Tarde", "ini": "14:00", "horas": 8}, {"equipo": "Noche", "ini": "22:00", "horas": 8}]},
    {"nombre": "Edificio Corporativo Ejemplo", "direccion": "Paseo de la Castellana 100 (ficticia)", "zonas": ["Vestíbulo", "Garaje"], "n": 12,
     "turnos": [{"equipo": "Mañana", "ini": "07:00", "horas": 8}, {"equipo": "Tarde", "ini": "15:00", "horas": 8}, {"equipo": "Noche", "ini": "23:00", "horas": 8}]}
  ] } $j$::jsonb);

select demo.empresa($j$ {
  "slug": "brujula", "nombre": "Despacho Brújula (ficticia)", "semilla": 110, "supervisores": 0, "dispatcher": false, "rotacion": false, "fin_de_semana": false,
  "modulos": ["cuadrantes", "ausencias"],
  "puestos": [{"nombre": "Administración", "color": "#2455B8", "descanso": 30}, {"nombre": "Atención al cliente", "color": "#0B7A6F", "descanso": 30}],
  "sedes": [
    {"nombre": "Oficina Central Brújula", "direccion": "Calle de la Rosa 2, Madrid (ficticia)", "lat": 40.4200, "lon": -3.7000, "zonas": ["Recepción", "Despachos"], "n": 5,
     "turnos": [{"equipo": "Jornada", "ini": "09:00", "horas": 8}]}
  ] } $j$::jsonb);

-- Fichajes (antes de endurecer el cliente de seguridad con el módulo de dispositivo registrado).
reset role;
select demo.fichajes(t.id) from core.tenant t where t.nombre like '%(ficticia)';

-- Vigilancia Faro exige dispositivo registrado: lo enciende la plataforma, con su rastro de auditoría.
do $$
declare v_faro uuid := (select id from core.tenant where nombre = 'Vigilancia Faro (ficticia)');
begin
  perform demo.actuar_plataforma();
  perform plataforma.activar_modulo(v_faro, 'dispositivo_registrado_obligatorio', 'demo-faro-politica');
  reset role;
end $$;

-- La base de conocimiento propia de Aurora: un procedimiento propio, asignado a una tarea.
do $$
begin
  perform demo.actuar('aurora-admin', (select id from core.tenant where nombre = 'Aurora Limpiezas (ficticia)'), 'admin_tenant');
  perform api.kb_asignar(
    api.kb_guardar('{"slug":"aurora-protocolo-quirofanos","titulo":"Protocolo de limpieza de quirófanos de Aurora","resumen":"Pasos propios de Aurora (ficticia) para limpiar un quirófano entre intervenciones.","sectores":["limpieza"],"oficios":["limpieza hospitalaria"],"tareas":["limpieza de quirófano"],"estado":"publicado","pasos":["Retira el material usado con guantes.","Desinfecta superficies de arriba abajo.","Limpia el suelo desde el fondo hacia la puerta.","Registra la limpieza en el parte."]}'::jsonb),
    'tarea', null, null, 'limpieza de quirófano', true);
  reset role;
end $$;

drop schema demo cascade;

-- Las personas con cuenta ya han leído la información sobre datos (ver lectura-informacion.sql).
\ir lectura-informacion.sql
