-- Información sobre el uso de los datos y ejercicio de derechos, para la PWA y las apps (RGPD en el acceso).
--
-- Reglas que esta migración impone:
--  1. La empresa cliente es la responsable del tratamiento de los datos de sus personas trabajadoras y OpskrOn es su encargada. La
--     base jurídica la fija el cliente, no esta herramienta: por eso lo que se registra aquí es la LECTURA de la información (que la
--     persona ha visto la pantalla «Cómo se usan tus datos» de una versión concreta), nunca un consentimiento. Ninguna función
--     de este archivo pide, guarda ni interpreta un consentimiento.
--  2. La confirmación de lectura es una fila por persona, empresa y versión del texto. Solo inserción: no se edita ni se borra. Una
--     versión nueva del texto vuelve a pedir la lectura. La fila dice por qué canal se leyó (app o pwa).
--  3. El ejercicio de derechos (acceso, rectificación, supresión, limitación, oposición y portabilidad) llega a la EMPRESA responsable: la
--     persona lo pide desde su cuenta y quien administra la empresa, con segundo factor, lo ve, lo tramita y lo resuelve con una nota
--     que la persona puede leer. El plazo de un mes del artículo 12.3 del RGPD (ampliable a tres con aviso motivado dentro del primer
--     mes) lo calcula el servidor. Cada recepción y cada decisión queda además en el registro de auditoría de la empresa.
--  4. Solicitud y estados son de solo inserción; el estado vigente es la última fila de estado. Nadie de la API escribe en las tablas:
--     toda escritura pasa por funciones SECURITY DEFINER de api (prefijo privacidad_). Todo lleva tenant_id y RLS.
--  5. Contra el abuso: como máximo cinco solicitudes por persona en 24 horas y veinte sin resolver.

create schema privacidad;
revoke all on schema privacidad from public, anon;
grant usage on schema privacidad to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------------------------

create table privacidad.lectura_informacion (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  version text not null check (length(btrim(version)) between 1 and 50),
  canal text not null check (canal in ('app', 'pwa')),
  leida_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, user_id, version)
);

create table privacidad.solicitud (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  worker_ref uuid,
  derecho text not null check (derecho in ('acceso', 'rectificacion', 'supresion', 'limitacion', 'oposicion', 'portabilidad')),
  detalle text check (detalle is null or length(detalle) between 1 and 2000),
  recibida_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id)
);
create index on privacidad.solicitud (tenant_id, recibida_en desc);
create index on privacidad.solicitud (tenant_id, user_id, recibida_en desc);

create table privacidad.solicitud_estado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  solicitud_id uuid not null,
  estado text not null check (estado in ('recibida', 'en_tramite', 'prorrogada', 'resuelta', 'denegada')),
  nota text check (nota is null or length(nota) between 1 and 1000),
  por uuid,
  en timestamptz not null default clock_timestamp(),
  check (estado in ('recibida', 'en_tramite') or length(btrim(coalesce(nota, ''))) >= 5),
  foreign key (tenant_id, solicitud_id) references privacidad.solicitud (tenant_id, id) on delete restrict
);
create index on privacidad.solicitud_estado (tenant_id, solicitud_id, id desc);

do $$
declare t text;
begin
  foreach t in array array['lectura_informacion', 'solicitud', 'solicitud_estado'] loop
    execute format('create trigger solo_insercion_fila before update or delete on privacidad.%I
                    for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on privacidad.%I
                    for each statement execute function ledger.rechazar_modificacion()', t);
    execute format('revoke all on privacidad.%I from public, anon, authenticated, service_role', t);
    execute format('alter table privacidad.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 2. RLS: solo lectura para la API. La persona ve lo suyo; quien administra la empresa, con segundo factor, ve lo de su empresa.
-- ---------------------------------------------------------------------------------------------

grant select on privacidad.lectura_informacion, privacidad.solicitud, privacidad.solicitud_estado to authenticated;

create policy leer on privacidad.lectura_informacion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (user_id = (select auth.uid()) or app.soy_admin_con_mfa()));
create policy leer on privacidad.solicitud for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (user_id = (select auth.uid()) or app.soy_admin_con_mfa()));
create policy leer on privacidad.solicitud_estado for select to authenticated
  using (exists (select 1 from privacidad.solicitud s where s.tenant_id = solicitud_estado.tenant_id and s.id = solicitud_estado.solicitud_id));

-- ---------------------------------------------------------------------------------------------
-- 3. Apoyos internos
-- ---------------------------------------------------------------------------------------------

-- Texto libre de la persona: sin caracteres de control (salvo el salto de línea) ni de dirección. Nulo si queda vacío.
create function privacidad.texto_libre(p_texto text, p_max int) returns text
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  v text := btrim(regexp_replace(coalesce(p_texto, ''), '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F\u202A-\u202E\u2066-\u2069]', '', 'g'));
begin
  if v = '' then
    return null;
  end if;
  if length(v) > p_max then
    raise exception 'El texto es demasiado largo (máximo % caracteres)', p_max using errcode = '22023';
  end if;
  return v;
end
$$;

-- Fecha límite de respuesta: un mes desde la recepción, tres si se avisó de la prórroga dentro del primer mes.
create function privacidad.vencimiento(p_recibida timestamptz, p_prorrogada boolean) returns timestamptz
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select p_recibida + case when p_prorrogada then interval '3 months' else interval '1 month' end $$;

-- Estado vigente de una solicitud: la última fila de estado.
create function privacidad.estado_de(p_tenant uuid, p_solicitud uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select e.estado from privacidad.solicitud_estado e
   where e.tenant_id = p_tenant and e.solicitud_id = p_solicitud order by e.id desc limit 1
$$;

revoke all on function privacidad.texto_libre(text, int), privacidad.vencimiento(timestamptz, boolean),
  privacidad.estado_de(uuid, uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 4. API de la persona: lectura de la información
-- ---------------------------------------------------------------------------------------------

-- ¿Ha leído esta persona esta versión de la información? No usa ningún consentimiento: solo dice si la pantalla se mostró y se confirmó.
create function api.privacidad_lectura(p_version text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_en timestamptz;
begin
  select l.leida_en into v_en from privacidad.lectura_informacion l
   where l.tenant_id = s.tenant and l.user_id = s.usuario and l.version = btrim(coalesce(p_version, ''));
  return jsonb_build_object('leida', v_en is not null, 'leida_en', v_en);
end
$$;

create function api.privacidad_confirmar_lectura(p_version text, p_canal text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_version text := btrim(coalesce(p_version, ''));
  v_en timestamptz;
begin
  if length(v_version) not between 1 and 50 then
    raise exception 'Versión de la información no válida' using errcode = '22023';
  end if;
  if p_canal is null or p_canal not in ('app', 'pwa') then
    raise exception 'Canal no válido' using errcode = '22023';
  end if;
  insert into privacidad.lectura_informacion (tenant_id, user_id, version, canal)
  values (s.tenant, s.usuario, v_version, p_canal)
  on conflict (tenant_id, user_id, version) do nothing;
  select l.leida_en into v_en from privacidad.lectura_informacion l
   where l.tenant_id = s.tenant and l.user_id = s.usuario and l.version = v_version;
  return jsonb_build_object('leida', true, 'leida_en', v_en);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. API de la persona: derechos
-- ---------------------------------------------------------------------------------------------

create function api.privacidad_solicitar(p_derecho text, p_detalle text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_detalle text := privacidad.texto_libre(p_detalle, 2000);
  v_ref uuid;
  v_id uuid := gen_random_uuid();
  v_ahora timestamptz := clock_timestamp();
  v_vence timestamptz := privacidad.vencimiento(v_ahora, false);
begin
  if p_derecho is null or p_derecho not in ('acceso', 'rectificacion', 'supresion', 'limitacion', 'oposicion', 'portabilidad') then
    raise exception 'Derecho no válido' using errcode = '22023';
  end if;
  if (select count(*) from privacidad.solicitud x where x.tenant_id = s.tenant and x.user_id = s.usuario
         and x.recibida_en > v_ahora - interval '24 hours') >= 5 then
    raise exception 'Has enviado muchas solicitudes hoy. Espera a que tu empresa responda o vuelve a intentarlo mañana' using errcode = '54000';
  end if;
  if (select count(*) from privacidad.solicitud x where x.tenant_id = s.tenant and x.user_id = s.usuario
         and privacidad.estado_de(x.tenant_id, x.id) in ('recibida', 'en_tramite', 'prorrogada')) >= 20 then
    raise exception 'Tienes demasiadas solicitudes sin resolver' using errcode = '54000';
  end if;
  select t.worker_ref into v_ref from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario order by t.creado_en limit 1;
  insert into privacidad.solicitud (id, tenant_id, user_id, worker_ref, derecho, detalle, recibida_en)
  values (v_id, s.tenant, s.usuario, v_ref, p_derecho, v_detalle, v_ahora);
  insert into privacidad.solicitud_estado (tenant_id, solicitud_id, estado, por, en) values (s.tenant, v_id, 'recibida', null, v_ahora);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'privacidad.solicitud_recibida', 'privacidad.solicitud:' || v_id, null,
    jsonb_build_object('derecho', p_derecho, 'vence_en', v_vence)::text);
  return jsonb_build_object('id', v_id, 'derecho', p_derecho, 'estado', 'recibida', 'recibida_en', v_ahora, 'vence_en', v_vence);
end
$$;

-- Las solicitudes de la propia persona con su estado y la respuesta de la empresa.
create function api.privacidad_mis_solicitudes() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', x.id, 'derecho', x.derecho, 'detalle', x.detalle, 'recibida_en', x.recibida_en,
      'vence_en', privacidad.vencimiento(x.recibida_en, exists (select 1 from privacidad.solicitud_estado p
                    where p.tenant_id = x.tenant_id and p.solicitud_id = x.id and p.estado = 'prorrogada')),
      'estado', privacidad.estado_de(x.tenant_id, x.id),
      'nota', (select e.nota from privacidad.solicitud_estado e where e.tenant_id = x.tenant_id and e.solicitud_id = x.id order by e.id desc limit 1)
    ) order by x.recibida_en desc)
    from (select * from privacidad.solicitud y where y.tenant_id = s.tenant and y.user_id = s.usuario order by y.recibida_en desc limit 50) x
  ), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. API de la empresa: ver y resolver
-- ---------------------------------------------------------------------------------------------

create function privacidad.exigir_admin(s l1.sesion) returns void
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
begin
  if s.rol is distinct from 'admin_tenant' or not s.mfa then
    raise exception 'Solo quien administra la empresa, con segundo factor, atiende las solicitudes de derechos' using errcode = '42501';
  end if;
end
$$;
revoke all on function privacidad.exigir_admin(l1.sesion) from public, anon, authenticated, service_role;

-- Lista de la empresa: pendientes primero y por fecha límite. El nombre solo lo ve quien tiene derecho a verlo (horario.nombre_para).
-- La fecha límite no se guarda: se calcula (un mes, o tres si consta la prórroga), de modo que no puede quedar desfasada.
create function api.privacidad_solicitudes() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ahora timestamptz := clock_timestamp();
begin
  perform privacidad.exigir_admin(s);
  return coalesce((
    select jsonb_agg(f.fila order by f.final, f.vence, f.recibida_en desc) from (
      select (x.estado in ('resuelta', 'denegada')) as final, x.vence, x.recibida_en,
        jsonb_build_object('id', x.id, 'derecho', x.derecho, 'detalle', x.detalle, 'recibida_en', x.recibida_en, 'vence_en', x.vence,
          'estado', x.estado, 'nota', x.nota, 'prorrogada', x.prorrogada,
          'vencida', x.estado not in ('resuelta', 'denegada') and x.vence < v_ahora,
          'persona', case when x.worker_ref is null then null else horario.nombre_para(s, x.worker_ref) end,
          'con_ficha', x.worker_ref is not null) as fila
      from (
        select w.*, privacidad.vencimiento(w.recibida_en, w.prorrogada) as vence
          from (
            select y.*, privacidad.estado_de(y.tenant_id, y.id) as estado,
                   (select e.nota from privacidad.solicitud_estado e where e.tenant_id = y.tenant_id and e.solicitud_id = y.id order by e.id desc limit 1) as nota,
                   exists (select 1 from privacidad.solicitud_estado p where p.tenant_id = y.tenant_id and p.solicitud_id = y.id and p.estado = 'prorrogada') as prorrogada
              from (select * from privacidad.solicitud z where z.tenant_id = s.tenant order by z.recibida_en desc limit 200) y
          ) w
      ) x
    ) f
  ), '[]'::jsonb);
end
$$;

create function api.privacidad_resolver(p_solicitud uuid, p_estado text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sol privacidad.solicitud;
  v_actual text;
  v_nota text := privacidad.texto_libre(p_nota, 1000);
  v_ahora timestamptz := clock_timestamp();
  v_prorrogada boolean;
begin
  perform privacidad.exigir_admin(s);
  if p_estado is null or p_estado not in ('en_tramite', 'prorrogada', 'resuelta', 'denegada') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;
  select * into v_sol from privacidad.solicitud x where x.tenant_id = s.tenant and x.id = p_solicitud;
  if not found then
    raise exception 'Solicitud no encontrada' using errcode = '22023';
  end if;
  v_actual := privacidad.estado_de(s.tenant, v_sol.id);
  if v_actual in ('resuelta', 'denegada') then
    raise exception 'La solicitud ya está cerrada' using errcode = '22023';
  end if;
  if p_estado <> 'en_tramite' and length(coalesce(v_nota, '')) < 5 then
    raise exception 'Explica la decisión en la nota: la persona la leerá' using errcode = '22023';
  end if;
  v_prorrogada := exists (select 1 from privacidad.solicitud_estado p where p.tenant_id = s.tenant and p.solicitud_id = v_sol.id and p.estado = 'prorrogada');
  if p_estado = 'prorrogada' then
    if v_prorrogada then
      raise exception 'La solicitud ya tiene la prórroga' using errcode = '22023';
    end if;
    -- La prórroga se avisa dentro del primer mes (artículo 12.3 del RGPD).
    if v_ahora > privacidad.vencimiento(v_sol.recibida_en, false) then
      raise exception 'La prórroga debe comunicarse dentro del primer mes' using errcode = '22023';
    end if;
  end if;
  insert into privacidad.solicitud_estado (tenant_id, solicitud_id, estado, nota, por, en) values (s.tenant, v_sol.id, p_estado, v_nota, s.actor, v_ahora);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'privacidad.solicitud_' || p_estado, 'privacidad.solicitud:' || v_sol.id, v_actual,
    jsonb_build_object('derecho', v_sol.derecho)::text);
  return jsonb_build_object('id', v_sol.id, 'estado', p_estado,
    'vence_en', privacidad.vencimiento(v_sol.recibida_en, v_prorrogada or p_estado = 'prorrogada'));
end
$$;

-- Resumen para la empresa: cuántas personas con cuenta han leído la versión vigente y cuántas solicitudes esperan respuesta.
create function api.privacidad_resumen(p_version text) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_version text := btrim(coalesce(p_version, ''));
begin
  perform privacidad.exigir_admin(s);
  return jsonb_build_object(
    'personas_con_cuenta', (select count(*) from core.trabajador t where t.tenant_id = s.tenant and t.user_id is not null and t.estado <> 'baja'),
    'han_leido', (select count(*) from core.trabajador t where t.tenant_id = s.tenant and t.user_id is not null and t.estado <> 'baja'
                    and exists (select 1 from privacidad.lectura_informacion l where l.tenant_id = s.tenant and l.user_id = t.user_id and l.version = v_version)),
    'solicitudes_abiertas', (select count(*) from privacidad.solicitud x where x.tenant_id = s.tenant
                               and privacidad.estado_de(x.tenant_id, x.id) in ('recibida', 'en_tramite', 'prorrogada')));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Permisos
-- ---------------------------------------------------------------------------------------------

do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'privacidad\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
end $$;

grant execute on function
  api.privacidad_lectura(text), api.privacidad_confirmar_lectura(text, text), api.privacidad_solicitar(text, text),
  api.privacidad_mis_solicitudes(), api.privacidad_solicitudes(), api.privacidad_resolver(uuid, text, text), api.privacidad_resumen(text)
  to authenticated;
