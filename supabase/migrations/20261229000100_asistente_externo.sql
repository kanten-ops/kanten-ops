-- Asistente externo (bloque IA-EXTERNA, D-IA-1 a D-IA-14). Parte del módulo asistente_ia: no hay módulo
-- nuevo ni cobro nuevo; cada empresa decide con interruptores si el asistente puede buscar fuera de su base
-- de conocimiento y con qué proveedor y clave.
--
--  ia_externa.config       configuración por empresa (proveedor, modelos, interruptores, límites, riesgo, advertencia)
--  ia_externa.clave        clave del proveedor CIFRADA por la función de borde (AES-256-GCM); nadie la lee desde la API
--  ia_externa.uso          una fila por consulta externa SIN el texto de la pregunta (empresa, hora, categoría, proveedor,
--                          caché, tokens estimados); sirve para los límites y para el contador del administrador
--  ia_externa.cache        respuestas externas por empresa, con la pregunta ya sin datos personales y caducidad
--  ia_externa.sugerencia   «Avisar a mi responsable»: temas que el administrador puede añadir a la base (sin datos personales)
--
-- Superficie: solo el esquema api. Lo que escribe la función de borde (clave, reserva de cuota, uso, caché,
-- sugerencias) son funciones api reservadas al rol de servicio, que comprueban el módulo del cliente.
-- Los límites se reservan de forma atómica con un bloqueo por empresa, de modo que dos consultas a la vez no
-- rebasan el tope.

create schema ia_externa;
revoke all on schema ia_externa from public;
grant usage on schema ia_externa to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------------------------

create table ia_externa.config (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  externa_activa boolean not null default false,
  automatica boolean not null default false,
  proveedor text check (proveedor is null or proveedor in ('anthropic', 'gemini', 'openai_compatible')),
  modelo_grande text check (modelo_grande is null or length(btrim(modelo_grande)) between 1 and 100),
  modelo_pequeno text check (modelo_pequeno is null or length(btrim(modelo_pequeno)) between 1 and 100),
  -- Solo para un servicio compatible con la API de OpenAI (propio o alojado en la UE). La función de borde
  -- exige https y rechaza redes internas; aquí solo se acota la forma.
  base_url text check (base_url is null or (base_url ~ '^https?://[^[:space:]]+$' and length(base_url) <= 300)),
  -- Buscador abierto compatible con SearXNG (JSON) para dar fuentes a un modelo sin búsqueda propia.
  busqueda_url text check (busqueda_url is null or (busqueda_url ~ '^https?://[^[:space:]]+$' and length(busqueda_url) <= 300)),
  sector text check (sector is null or sector in ('limpieza', 'mantenimiento', 'seguridad', 'piscinas', 'fincas', 'oficinas')),
  riesgo_desactivadas text[] not null default '{}'
    check (cardinality(riesgo_desactivadas) <= 20),
  riesgo_personalizadas jsonb not null default '[]'::jsonb
    check (jsonb_typeof(riesgo_personalizadas) = 'array' and pg_column_size(riesgo_personalizadas) < 16384),
  terminos_privados text[] not null default '{}'
    check (cardinality(terminos_privados) <= 50),
  advertencia text check (advertencia is null or length(advertencia) <= 4000),
  limite_dia_usuario int not null default 10 check (limite_dia_usuario between 0 and 10000),
  limite_dia_empresa int not null default 100 check (limite_dia_empresa between 0 and 100000),
  tope_mes int not null default 1000 check (tope_mes between 0 and 1000000),
  cache_dias int not null default 14 check (cache_dias between 0 and 365),
  clave_configurada boolean not null default false,
  clave_actualizada_en timestamptz,
  actualizado_por uuid,
  actualizado_en timestamptz not null default now(),
  check (not externa_activa or proveedor is not null)
);

create table ia_externa.clave (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  cifrada text not null check (length(cifrada) between 20 and 2000),
  kek_version int not null check (kek_version >= 1),
  actualizada_en timestamptz not null default now(),
  actualizada_por uuid
);

create table ia_externa.uso (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  creado_en timestamptz not null default now(),
  dia date not null default ((now() at time zone 'Europe/Madrid')::date),
  accion text not null check (accion in ('externa', 'cache', 'riesgo', 'sin_configurar', 'limite')),
  estado text not null check (estado in ('reservada', 'hecha', 'error', 'bloqueada_riesgo', 'anotada')),
  categoria text check (categoria is null or length(categoria) <= 120),
  proveedor text check (proveedor is null or length(proveedor) <= 40),
  modelo text check (modelo is null or length(modelo) <= 100),
  tokens_entrada int check (tokens_entrada is null or tokens_entrada >= 0),
  tokens_salida int check (tokens_salida is null or tokens_salida >= 0),
  clave_cache text check (clave_cache is null or clave_cache ~ '^[0-9a-f]{64}$'),
  valoracion boolean,
  conservar_hasta date not null default (current_date + 400)
);
create index on ia_externa.uso (tenant_id, dia, accion);
create index on ia_externa.uso (tenant_id, user_id, dia, accion);

create table ia_externa.cache (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  clave text not null check (clave ~ '^[0-9a-f]{64}$'),
  respuesta jsonb not null check (jsonb_typeof(respuesta) = 'object' and pg_column_size(respuesta) < 32768),
  proveedor text,
  modelo text,
  creado_en timestamptz not null default now(),
  caduca_en timestamptz not null,
  aciertos int not null default 0,
  primary key (tenant_id, clave)
);
create index on ia_externa.cache (caduca_en);

create table ia_externa.sugerencia (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  tema text not null check (length(btrim(tema)) between 5 and 300),
  tema_norm text not null,
  veces int not null default 1 check (veces >= 1),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'anadida', 'descartada')),
  nota text check (nota is null or length(nota) <= 1000),
  creada_en timestamptz not null default now(),
  actualizada_en timestamptz not null default now(),
  decidida_en timestamptz,
  decidida_por uuid,
  check ((estado = 'pendiente') = (decidida_en is null))
);
create unique index sugerencia_pendiente_unica on ia_externa.sugerencia (tenant_id, tema_norm) where estado = 'pendiente';
create index on ia_externa.sugerencia (tenant_id, estado, creada_en desc);

alter table ia_externa.config enable row level security;
alter table ia_externa.clave enable row level security;
alter table ia_externa.uso enable row level security;
alter table ia_externa.cache enable row level security;
alter table ia_externa.sugerencia enable row level security;

revoke all on all tables in schema ia_externa from public, anon, authenticated;

-- Lectura solo para el administrador con segundo factor de la propia empresa. Todo lo demás lo hacen las
-- funciones de api. La clave y la caché no tienen lectura: su política lo dice de forma explícita.
create policy config_leer on ia_externa.config for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy clave_solo_servicio on ia_externa.clave for select to authenticated using (false);
create policy cache_solo_servicio on ia_externa.cache for select to authenticated using (false);
create policy uso_leer on ia_externa.uso for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy sugerencia_leer on ia_externa.sugerencia for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

grant select on ia_externa.config to authenticated;
-- El administrador ve el uso, no quién preguntó ni el identificador de la caché.
grant select (id, tenant_id, creado_en, dia, accion, estado, categoria, proveedor, modelo, tokens_entrada, tokens_salida, valoracion)
  on ia_externa.uso to authenticated;
grant select (id, tenant_id, tema, veces, estado, nota, creada_en, actualizada_en, decidida_en)
  on ia_externa.sugerencia to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Ayudas internas
-- ---------------------------------------------------------------------------------------------

create function ia_externa.hoy() returns date
language sql stable set search_path = pg_catalog, pg_temp
as $$ select (now() at time zone 'Europe/Madrid')::date $$;

create function ia_externa.norm_tema(p text) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select btrim(regexp_replace(lower(extensions.unaccent(coalesce(p, ''))), '[^a-z0-9]+', ' ', 'g')) $$;

-- Fila de uso que cuenta para la cuota: una consulta hecha, o una reserva reciente que sigue en curso.
create function ia_externa.cuenta_cuota(u ia_externa.uso) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select u.accion = 'externa' and (u.estado = 'hecha' or (u.estado = 'reservada' and u.creado_en > now() - interval '10 minutes')) $$;

create function ia_externa.restantes(p_tenant uuid, p_user uuid) returns int
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c ia_externa.config;
  v_hoy date := ia_externa.hoy();
  n_user int;
  n_emp int;
begin
  select * into c from ia_externa.config where tenant_id = p_tenant;
  if not found then return 0; end if;
  select count(*) filter (where u.user_id = p_user), count(*) into n_user, n_emp
    from ia_externa.uso u where u.tenant_id = p_tenant and u.dia = v_hoy and ia_externa.cuenta_cuota(u);
  return greatest(0, least(c.limite_dia_usuario - n_user, c.limite_dia_empresa - n_emp));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Superficie para las personas (clave del claim: el cliente nunca viaja en un argumento)
-- ---------------------------------------------------------------------------------------------

create view api.ia_externa_config with (security_invoker = true) as
  select tenant_id, externa_activa, automatica, proveedor, modelo_grande, modelo_pequeno, base_url, busqueda_url, sector,
         riesgo_desactivadas, riesgo_personalizadas, terminos_privados, advertencia, limite_dia_usuario,
         limite_dia_empresa, tope_mes, cache_dias, clave_configurada, clave_actualizada_en, actualizado_en
    from ia_externa.config;

create view api.ia_externa_sugerencias with (security_invoker = true) as
  select id, tenant_id, tema, veces, estado, nota, creada_en, actualizada_en, decidida_en from ia_externa.sugerencia;

-- Qué ve cualquier persona de una empresa con el módulo: si puede buscar fuera, el texto de la advertencia
-- y cuántas consultas le quedan hoy. No devuelve proveedor, clave ni límites de la empresa.
create function api.ia_externa_estado() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  c ia_externa.config;
begin
  if v_tenant is null or auth.uid() is null then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  perform app.exigir_modulo('asistente_ia');
  select * into c from ia_externa.config where tenant_id = v_tenant;
  if not found then
    return jsonb_build_object('externa_activa', false, 'automatica', false, 'configurada', false, 'advertencia', null, 'restantes_hoy', 0);
  end if;
  return jsonb_build_object(
    'externa_activa', c.externa_activa, 'automatica', c.automatica,
    'configurada', c.proveedor is not null and c.clave_configurada,
    'advertencia', nullif(btrim(coalesce(c.advertencia, '')), ''),
    'restantes_hoy', ia_externa.restantes(v_tenant, auth.uid()));
end
$$;

-- El administrador con segundo factor comprueba que puede tocar la clave (la usa la función de borde con su JWT).
create function api.ia_externa_exigir_admin() returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if app.current_tenant_id() is null or not app.soy_admin_con_mfa() then
    raise exception 'Solo el administrador con segundo factor' using errcode = '42501';
  end if;
  perform app.exigir_modulo('asistente_ia');
  return true;
end
$$;

create function api.ia_externa_guardar_config(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_ant ia_externa.config;
  e jsonb;
  w text;
  v_prov text;
  v_pers jsonb;
begin
  if v_tenant is null or not app.soy_admin_con_mfa() then
    raise exception 'Solo el administrador con segundo factor' using errcode = '42501';
  end if;
  perform app.exigir_modulo('asistente_ia');
  if jsonb_typeof(p) is distinct from 'object' then
    raise exception 'Configuración no válida' using errcode = '22023';
  end if;
  select * into v_ant from ia_externa.config where tenant_id = v_tenant;
  v_prov := case when p ? 'proveedor' then nullif(p ->> 'proveedor', '') else v_ant.proveedor end;

  v_pers := case when p ? 'riesgo_personalizadas' then p -> 'riesgo_personalizadas' else coalesce(v_ant.riesgo_personalizadas, '[]'::jsonb) end;
  if jsonb_typeof(v_pers) is distinct from 'array' or jsonb_array_length(v_pers) > 20 then
    raise exception 'Las categorías propias son una lista de 20 como máximo' using errcode = '22023';
  end if;
  for e in select value from jsonb_array_elements(v_pers) loop
    if jsonb_typeof(e) is distinct from 'object' or coalesce(e ->> 'id', '') !~ '^[a-z][a-z0-9_]{1,40}$'
       or length(btrim(coalesce(e ->> 'nombre', ''))) not between 2 and 80
       or jsonb_typeof(e -> 'palabras') is distinct from 'array' or jsonb_array_length(e -> 'palabras') not between 1 and 60 then
      raise exception 'Categoría de riesgo no válida: id en minúsculas, nombre y entre 1 y 60 palabras' using errcode = '22023';
    end if;
    if (e ->> 'id') in ('electricidad', 'gas', 'altura', 'quimicos', 'atrapamiento', 'confinados', 'primeros_auxilios', 'general') then
      raise exception 'Ese identificador está reservado a las categorías de OpskrOn' using errcode = '22023';
    end if;
    for w in select jsonb_array_elements_text(e -> 'palabras') loop
      if length(btrim(w)) not between 3 and 60 then
        raise exception 'Cada palabra de riesgo tiene entre 3 y 60 caracteres' using errcode = '22023';
      end if;
    end loop;
  end loop;

  insert into ia_externa.config as c (tenant_id, externa_activa, automatica, proveedor, modelo_grande, modelo_pequeno, base_url,
      busqueda_url, sector, riesgo_desactivadas, riesgo_personalizadas, terminos_privados, advertencia, limite_dia_usuario,
      limite_dia_empresa, tope_mes, cache_dias, actualizado_por, actualizado_en)
  values (v_tenant,
    coalesce((p ->> 'externa_activa')::boolean, false), coalesce((p ->> 'automatica')::boolean, false), v_prov,
    nullif(btrim(p ->> 'modelo_grande'), ''), nullif(btrim(p ->> 'modelo_pequeno'), ''),
    nullif(btrim(p ->> 'base_url'), ''), nullif(btrim(p ->> 'busqueda_url'), ''), nullif(p ->> 'sector', ''),
    kb.a_texto_array(p -> 'riesgo_desactivadas'), v_pers, kb.a_texto_array(p -> 'terminos_privados'),
    nullif(btrim(coalesce(p ->> 'advertencia', '')), ''),
    coalesce((p ->> 'limite_dia_usuario')::int, 10), coalesce((p ->> 'limite_dia_empresa')::int, 100),
    coalesce((p ->> 'tope_mes')::int, 1000), coalesce((p ->> 'cache_dias')::int, 14), auth.uid(), now())
  on conflict (tenant_id) do update set
    externa_activa = case when p ? 'externa_activa' then (p ->> 'externa_activa')::boolean else c.externa_activa end,
    automatica = case when p ? 'automatica' then (p ->> 'automatica')::boolean else c.automatica end,
    proveedor = v_prov,
    modelo_grande = case when p ? 'modelo_grande' then nullif(btrim(p ->> 'modelo_grande'), '') else c.modelo_grande end,
    modelo_pequeno = case when p ? 'modelo_pequeno' then nullif(btrim(p ->> 'modelo_pequeno'), '') else c.modelo_pequeno end,
    base_url = case when p ? 'base_url' then nullif(btrim(p ->> 'base_url'), '') else c.base_url end,
    busqueda_url = case when p ? 'busqueda_url' then nullif(btrim(p ->> 'busqueda_url'), '') else c.busqueda_url end,
    sector = case when p ? 'sector' then nullif(p ->> 'sector', '') else c.sector end,
    riesgo_desactivadas = case when p ? 'riesgo_desactivadas' then kb.a_texto_array(p -> 'riesgo_desactivadas') else c.riesgo_desactivadas end,
    riesgo_personalizadas = v_pers,
    terminos_privados = case when p ? 'terminos_privados' then kb.a_texto_array(p -> 'terminos_privados') else c.terminos_privados end,
    advertencia = case when p ? 'advertencia' then nullif(btrim(coalesce(p ->> 'advertencia', '')), '') else c.advertencia end,
    limite_dia_usuario = case when p ? 'limite_dia_usuario' then (p ->> 'limite_dia_usuario')::int else c.limite_dia_usuario end,
    limite_dia_empresa = case when p ? 'limite_dia_empresa' then (p ->> 'limite_dia_empresa')::int else c.limite_dia_empresa end,
    tope_mes = case when p ? 'tope_mes' then (p ->> 'tope_mes')::int else c.tope_mes end,
    cache_dias = case when p ? 'cache_dias' then (p ->> 'cache_dias')::int else c.cache_dias end,
    actualizado_por = auth.uid(), actualizado_en = now();
  return to_jsonb((select x from api.ia_externa_config x where x.tenant_id = v_tenant));
end
$$;

create function api.ia_externa_consumo(p_mes date default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  c ia_externa.config;
  v_ini date := date_trunc('month', coalesce(p_mes, ia_externa.hoy()))::date;
  v_fin date := (date_trunc('month', coalesce(p_mes, ia_externa.hoy())) + interval '1 month')::date;
  v_res jsonb;
begin
  if v_tenant is null or not app.soy_admin_con_mfa() then
    raise exception 'Solo el administrador con segundo factor' using errcode = '42501';
  end if;
  select * into c from ia_externa.config where tenant_id = v_tenant;
  select jsonb_build_object(
    'mes', to_char(v_ini, 'YYYY-MM'),
    'consultas', count(*) filter (where accion = 'externa' and estado = 'hecha'),
    'cache', count(*) filter (where accion = 'cache'),
    'bloqueadas_riesgo', count(*) filter (where accion = 'riesgo' or estado = 'bloqueada_riesgo'),
    'limites_alcanzados', count(*) filter (where accion = 'limite'),
    'errores', count(*) filter (where accion = 'externa' and estado = 'error'),
    'sin_configurar', count(*) filter (where accion = 'sin_configurar'),
    'tokens_entrada', coalesce(sum(tokens_entrada), 0),
    'tokens_salida', coalesce(sum(tokens_salida), 0),
    'utiles', count(*) filter (where valoracion is true),
    'no_utiles', count(*) filter (where valoracion is false),
    'hoy_empresa', count(*) filter (where dia = ia_externa.hoy() and accion = 'externa' and estado in ('hecha', 'reservada')),
    'tope_mes', coalesce(c.tope_mes, 1000), 'limite_dia_empresa', coalesce(c.limite_dia_empresa, 100),
    'limite_dia_usuario', coalesce(c.limite_dia_usuario, 10),
    'por_dia', coalesce((select jsonb_agg(jsonb_build_object('dia', d.dia, 'consultas', d.n, 'cache', d.k, 'bloqueadas', d.b, 'tokens', d.t) order by d.dia)
        from (select u.dia, count(*) filter (where u.accion = 'externa' and u.estado = 'hecha') n,
                     count(*) filter (where u.accion = 'cache') k,
                     count(*) filter (where u.accion = 'riesgo' or u.estado = 'bloqueada_riesgo') b,
                     coalesce(sum(coalesce(u.tokens_entrada, 0) + coalesce(u.tokens_salida, 0)), 0) t
                from ia_externa.uso u where u.tenant_id = v_tenant and u.dia >= v_ini and u.dia < v_fin group by u.dia) d), '[]'::jsonb),
    'por_categoria_riesgo', coalesce((select jsonb_agg(jsonb_build_object('categoria', r.categoria, 'n', r.n) order by r.n desc)
        from (select categoria, count(*) n from ia_externa.uso u
               where u.tenant_id = v_tenant and u.dia >= v_ini and u.dia < v_fin and (u.accion = 'riesgo' or u.estado = 'bloqueada_riesgo') and categoria is not null
               group by categoria) r), '[]'::jsonb),
    'sugerencias_pendientes', (select count(*) from ia_externa.sugerencia s where s.tenant_id = v_tenant and s.estado = 'pendiente'))
   into v_res
   from ia_externa.uso where tenant_id = v_tenant and dia >= v_ini and dia < v_fin;
  return v_res;
end
$$;

create function api.ia_externa_decidir_sugerencia(p_id uuid, p_estado text, p_nota text default null) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if app.current_tenant_id() is null or not app.soy_admin_con_mfa() then
    raise exception 'Solo el administrador con segundo factor' using errcode = '42501';
  end if;
  if p_estado not in ('anadida', 'descartada') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;
  update ia_externa.sugerencia set estado = p_estado, nota = nullif(left(btrim(coalesce(p_nota, '')), 1000), ''),
         decidida_en = now(), decidida_por = auth.uid(), actualizada_en = now()
   where id = p_id and tenant_id = app.current_tenant_id() and estado = 'pendiente';
  return found;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Superficie para la función de borde (solo rol de servicio). El cliente y la persona salen del JWT que
-- la función ya verificó; cada función exige que el cliente tenga el módulo.
-- ---------------------------------------------------------------------------------------------

create function api.ia_externa_cfg_servicio(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c ia_externa.config;
begin
  perform app.exigir_modulo_en(p_tenant, 'asistente_ia');
  select * into c from ia_externa.config where tenant_id = p_tenant;
  if not found then return null; end if;
  return to_jsonb(c) - 'clave_actualizada_en' - 'actualizado_por' - 'actualizado_en';
end
$$;

create function api.ia_externa_clave_leer(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  k ia_externa.clave;
begin
  perform app.exigir_modulo_en(p_tenant, 'asistente_ia');
  select * into k from ia_externa.clave where tenant_id = p_tenant;
  if not found then return null; end if;
  return jsonb_build_object('cifrada', k.cifrada, 'kek_version', k.kek_version);
end
$$;

create function api.ia_externa_clave_guardar(p jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  insert into ia_externa.clave (tenant_id, cifrada, kek_version, actualizada_en, actualizada_por)
  values (v_tenant, p ->> 'cifrada', (p ->> 'kek_version')::int, now(), nullif(p ->> 'user_id', '')::uuid)
  on conflict (tenant_id) do update set cifrada = excluded.cifrada, kek_version = excluded.kek_version,
    actualizada_en = now(), actualizada_por = excluded.actualizada_por;
  insert into ia_externa.config (tenant_id, clave_configurada, clave_actualizada_en)
  values (v_tenant, true, now())
  on conflict (tenant_id) do update set clave_configurada = true, clave_actualizada_en = now();
  return true;
end
$$;

create function api.ia_externa_clave_borrar(p_tenant uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform app.exigir_modulo_en(p_tenant, 'asistente_ia');
  delete from ia_externa.clave where tenant_id = p_tenant;
  update ia_externa.config set clave_configurada = false, clave_actualizada_en = now(), externa_activa = false where tenant_id = p_tenant;
  return true;
end
$$;

create function api.ia_externa_restantes(p_tenant uuid, p_user uuid) returns int
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform app.exigir_modulo_en(p_tenant, 'asistente_ia');
  return ia_externa.restantes(p_tenant, p_user);
end
$$;

-- Reserva atómica de una consulta externa: o cabe en los tres límites o no se reserva nada.
create function api.ia_externa_reservar(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
  v_user uuid := (p ->> 'user_id')::uuid;
  c ia_externa.config;
  v_hoy date := ia_externa.hoy();
  v_ini date := date_trunc('month', ia_externa.hoy())::date;
  n_user int;
  n_emp int;
  n_mes int;
  v_id uuid;
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  perform pg_advisory_xact_lock(hashtextextended('ia_externa:' || v_tenant::text, 0));
  select * into c from ia_externa.config where tenant_id = v_tenant;
  if not found or not c.externa_activa then
    return jsonb_build_object('ok', false, 'motivo', 'desactivada', 'restantes_hoy', 0);
  end if;
  select count(*) filter (where u.user_id = v_user and u.dia = v_hoy), count(*) filter (where u.dia = v_hoy), count(*)
    into n_user, n_emp, n_mes
    from ia_externa.uso u where u.tenant_id = v_tenant and u.dia >= v_ini and ia_externa.cuenta_cuota(u);
  if n_user >= c.limite_dia_usuario then
    return jsonb_build_object('ok', false, 'motivo', 'dia_usuario', 'restantes_hoy', 0);
  elsif n_emp >= c.limite_dia_empresa then
    return jsonb_build_object('ok', false, 'motivo', 'dia_empresa', 'restantes_hoy', 0);
  elsif n_mes >= c.tope_mes then
    return jsonb_build_object('ok', false, 'motivo', 'mes', 'restantes_hoy', 0);
  end if;
  insert into ia_externa.uso (tenant_id, user_id, accion, estado, proveedor, modelo, clave_cache)
  values (v_tenant, v_user, 'externa', 'reservada', left(p ->> 'proveedor', 40), left(p ->> 'modelo', 100),
          nullif(p ->> 'clave_cache', ''))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id,
    'restantes_hoy', greatest(0, least(c.limite_dia_usuario - n_user - 1, c.limite_dia_empresa - n_emp - 1)));
end
$$;

create function api.ia_externa_cerrar(p jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  if (p ->> 'estado') not in ('hecha', 'error', 'bloqueada_riesgo') then
    raise exception 'Estado no válido' using errcode = '22023';
  end if;
  update ia_externa.uso set estado = p ->> 'estado', categoria = left(nullif(p ->> 'categoria', ''), 120),
         tokens_entrada = (p ->> 'tokens_entrada')::int, tokens_salida = (p ->> 'tokens_salida')::int
   where id = (p ->> 'id')::uuid and tenant_id = v_tenant and estado = 'reservada';
  return found;
end
$$;

create function api.ia_externa_anotar(p jsonb) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
  v_id uuid;
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  if (p ->> 'accion') not in ('cache', 'riesgo', 'sin_configurar', 'limite') then
    raise exception 'Acción no válida' using errcode = '22023';
  end if;
  insert into ia_externa.uso (tenant_id, user_id, accion, estado, categoria, proveedor, modelo, clave_cache)
  values (v_tenant, (p ->> 'user_id')::uuid, p ->> 'accion', 'anotada', left(nullif(p ->> 'categoria', ''), 120),
          left(nullif(p ->> 'proveedor', ''), 40), left(nullif(p ->> 'modelo', ''), 100), nullif(p ->> 'clave_cache', ''))
  returning id into v_id;
  return v_id;
end
$$;

create function api.ia_externa_cache_leer(p_tenant uuid, p_clave text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v jsonb;
begin
  perform app.exigir_modulo_en(p_tenant, 'asistente_ia');
  update ia_externa.cache set aciertos = aciertos + 1
   where tenant_id = p_tenant and clave = p_clave and caduca_en > now()
   returning respuesta into v;
  return v;
end
$$;

create function api.ia_externa_cache_escribir(p jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
  v_dias int := least(greatest(coalesce((p ->> 'dias')::int, 1), 1), 365);
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  insert into ia_externa.cache (tenant_id, clave, respuesta, proveedor, modelo, caduca_en)
  values (v_tenant, p ->> 'clave', p -> 'respuesta', left(p ->> 'proveedor', 40), left(p ->> 'modelo', 100), now() + make_interval(days => v_dias))
  on conflict (tenant_id, clave) do update set respuesta = excluded.respuesta, proveedor = excluded.proveedor,
    modelo = excluded.modelo, creado_en = now(), caduca_en = excluded.caduca_en, aciertos = 0;
  return true;
end
$$;

-- «Esto no me sirvió» o «me sirvió»: se anota en la fila de uso y, si no sirvió, se retira de la caché.
create function api.ia_externa_valorar(p jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
  v_util boolean := (p ->> 'util')::boolean;
  v_clave text;
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  update ia_externa.uso set valoracion = v_util
   where id = (p ->> 'uso_id')::uuid and tenant_id = v_tenant and user_id = (p ->> 'user_id')::uuid and accion in ('externa', 'cache')
   returning clave_cache into v_clave;
  if not found then return false; end if;
  if v_util is false and v_clave is not null then
    delete from ia_externa.cache where tenant_id = v_tenant and clave = v_clave;
  end if;
  return true;
end
$$;

-- «Avisar a mi responsable para añadirlo a la base»: un tema sin datos personales para el administrador.
-- El mismo tema pendiente suma un aviso en lugar de crear otra fila; cada persona avisa 5 veces al día como máximo.
create function api.ia_externa_sugerir(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := (p ->> 'tenant_id')::uuid;
  v_user uuid := (p ->> 'user_id')::uuid;
  v_tema text := btrim(p ->> 'tema');
  v_norm text := ia_externa.norm_tema(p ->> 'tema');
  v_id uuid;
begin
  perform app.exigir_modulo_en(v_tenant, 'asistente_ia');
  if v_norm = '' or length(v_tema) < 5 then
    raise exception 'Tema no válido' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('ia_sug:' || v_tenant::text, 0));
  if (select count(*) from ia_externa.sugerencia s where s.tenant_id = v_tenant and s.user_id = v_user
        and s.creada_en > now() - interval '1 day') >= 5 then
    return jsonb_build_object('ok', false, 'motivo', 'limite_sugerencias');
  end if;
  insert into ia_externa.sugerencia (tenant_id, user_id, tema, tema_norm)
  values (v_tenant, v_user, left(v_tema, 300), v_norm)
  on conflict (tenant_id, tema_norm) where estado = 'pendiente'
  do update set veces = ia_externa.sugerencia.veces + 1, actualizada_en = now()
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end
$$;

create function api.ia_externa_purgar() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  n_uso int;
  n_cache int;
begin
  delete from ia_externa.uso where conservar_hasta < current_date;
  get diagnostics n_uso = row_count;
  delete from ia_externa.cache where caduca_en < now();
  get diagnostics n_cache = row_count;
  return jsonb_build_object('uso', n_uso, 'cache', n_cache);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema ia_externa from public, anon, authenticated, service_role;
grant execute on function ia_externa.hoy(), ia_externa.cuenta_cuota(ia_externa.uso) to authenticated, service_role;

revoke all on function
  api.ia_externa_estado(), api.ia_externa_exigir_admin(), api.ia_externa_guardar_config(jsonb), api.ia_externa_consumo(date),
  api.ia_externa_decidir_sugerencia(uuid, text, text),
  api.ia_externa_cfg_servicio(uuid), api.ia_externa_clave_leer(uuid), api.ia_externa_clave_guardar(jsonb), api.ia_externa_clave_borrar(uuid),
  api.ia_externa_restantes(uuid, uuid), api.ia_externa_reservar(jsonb), api.ia_externa_cerrar(jsonb), api.ia_externa_anotar(jsonb),
  api.ia_externa_cache_leer(uuid, text), api.ia_externa_cache_escribir(jsonb), api.ia_externa_valorar(jsonb), api.ia_externa_sugerir(jsonb),
  api.ia_externa_purgar()
  from public, anon, authenticated, service_role;

grant select on api.ia_externa_config, api.ia_externa_sugerencias to authenticated;
grant execute on function
  api.ia_externa_estado(), api.ia_externa_exigir_admin(), api.ia_externa_guardar_config(jsonb), api.ia_externa_consumo(date),
  api.ia_externa_decidir_sugerencia(uuid, text, text)
  to authenticated;
grant execute on function
  api.ia_externa_exigir_admin(), api.ia_externa_cfg_servicio(uuid), api.ia_externa_clave_leer(uuid), api.ia_externa_clave_guardar(jsonb),
  api.ia_externa_clave_borrar(uuid), api.ia_externa_restantes(uuid, uuid), api.ia_externa_reservar(jsonb), api.ia_externa_cerrar(jsonb),
  api.ia_externa_anotar(jsonb), api.ia_externa_cache_leer(uuid, text), api.ia_externa_cache_escribir(jsonb), api.ia_externa_valorar(jsonb),
  api.ia_externa_sugerir(jsonb), api.ia_externa_purgar()
  to service_role;
-- exigir_admin se usa con el JWT de la persona, no con la clave de servicio.
revoke execute on function api.ia_externa_exigir_admin() from service_role;
