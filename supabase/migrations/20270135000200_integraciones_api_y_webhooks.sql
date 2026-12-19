-- Bloque INTEGRACIONES, entrega 2 (19-12-2026): API de lectura con claves revocables y webhooks salientes firmados.
--
-- Para qué: OpskrOn no compite con las suites de recursos humanos ni con la gestoría: es la capa de evidencia de campo que se integra con ellas.
-- Una suite, un ERP o la gestoría leen los fichajes aprobados, las ausencias y las horas ya cerradas con una clave de API, y reciben avisos
-- firmados (HMAC-SHA256) cuando se cierra o se reabre un periodo, se aprueba o cancela una ausencia o se aprueba la corrección de un fichaje.
--
-- Diseño (D-INT-1 a D-INT-8 en docs/REGISTRO_DE_DECISIONES.md):
--  1. La clave de API pertenece a una empresa. El cliente de la clave sale de su huella SHA-256 dentro de la función, jamás de un parámetro.
--     La clave se muestra una vez; la base guarda solo su huella y un prefijo para reconocerla.
--  2. Las funciones de lectura (integ.api_*) las ejecuta solo el rol de borde ops_integracion, que es el de la función de borde «api-publica».
--     Son SECURITY DEFINER con search_path fijado y filtran por el cliente de la clave en cada consulta, como las del nivel de grupo (D-096).
--     Las tablas nuevas llevan tenant_id y RLS; el administrador con segundo factor lee las suyas y nadie escribe fuera de las funciones.
--  3. Cada llamada autenticada anota su resultado en integ.acceso (solo inserción) y cada alta, revocación o rotación, en la cadena de
--     auditoría del cliente. Los límites de ritmo son por clave y minuto.
--  4. Los webhooks salen de una bandeja de salida (integ.entrega) alimentada por disparadores. Un fallo al encolar nunca bloquea el cierre de
--     nómina ni la aprobación de una ausencia: avisa y sigue. El envío lo hace la función de borde «webhooks-entrega» con reintentos
--     espaciados; el secreto de firma se muestra una vez y puede rotarse con solape.
--  5. No hay nombres de personas en la API: solo worker_ref y el código de empleado de la ficha de nómina.

create schema integ;
revoke all on schema integ from public;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'ops_integracion') then
    -- La credencial de LOGIN se da en el entorno, nunca en una migración (como ops_borde y ops_cobro).
    create role ops_integracion nologin noinherit;
  end if;
end $$;
grant usage on schema integ to authenticated, ops_integracion;

-- ---------------------------------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------------------------------

create table integ.clave_api (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 60),
  prefijo text not null unique check (prefijo ~ '^opk_[0-9a-f]{8}$'),
  hash bytea not null unique check (octet_length(hash) = 32),
  alcances text[] not null check (cardinality(alcances) between 1 and 3 and alcances <@ array['fichajes', 'ausencias', 'horas']::text[]),
  limite_min int not null default 60 check (limite_min between 1 and 600),
  caduca_en timestamptz not null,
  creada_por uuid not null,
  creada_en timestamptz not null default clock_timestamp(),
  revocada_en timestamptz,
  revocada_por uuid,
  motivo_revocacion text check (motivo_revocacion is null or length(btrim(motivo_revocacion)) between 5 and 300),
  ultimo_uso timestamptz,
  usos bigint not null default 0 check (usos >= 0),
  check ((revocada_en is null) = (revocada_por is null) and (revocada_en is null) = (motivo_revocacion is null)),
  unique (tenant_id, id)
);
create index on integ.clave_api (tenant_id, creada_en desc);

create table integ.webhook (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  nombre text not null check (length(btrim(nombre)) between 1 and 60),
  url text not null check (length(url) <= 500 and url ~ '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{2,5})?(/[^[:space:]]*)?$'
                           and url !~* '^https://(localhost|[0-9]{1,3}(\.[0-9]{1,3}){3}|[^/:]*\.(local|internal|localhost|lan|home|corp)|[^/:.]+)(:[0-9]+)?(/|$)'),
  eventos text[] not null check (cardinality(eventos) between 1 and 8 and eventos <@ array['periodo.cerrado', 'periodo.reabierto', 'ausencia.aprobada',
                                                                                         'ausencia.cancelada', 'fichaje.corregido']::text[]),
  activo boolean not null default true,
  creado_por uuid not null,
  creado_en timestamptz not null default clock_timestamp(),
  unique (tenant_id, id),
  unique (tenant_id, nombre)
);

-- El secreto de firma. Sin política de lectura: ni el administrador lo vuelve a ver (se muestra una vez, al crear y al rotar). Lo lee solo
-- integ.tomar_entregas, para el rol de borde. Queda en claro dentro de la base; envolverlo con una clave externa es un pendiente (D-INT-5).
create table integ.webhook_secreto (
  webhook_id uuid primary key,
  tenant_id uuid not null,
  secreto text not null check (secreto ~ '^whsec_[0-9a-f]{64}$'),
  secreto_anterior text check (secreto_anterior is null or secreto_anterior ~ '^whsec_[0-9a-f]{64}$'),
  anterior_hasta timestamptz,
  rotado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, webhook_id) references integ.webhook (tenant_id, id) on delete restrict
);

create table integ.entrega (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  webhook_id uuid not null,
  evento text not null check (evento in ('periodo.cerrado', 'periodo.reabierto', 'ausencia.aprobada', 'ausencia.cancelada', 'fichaje.corregido', 'prueba')),
  objeto_id uuid not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 16000),
  creada_en timestamptz not null default clock_timestamp(),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'entregada', 'agotada')),
  intentos int not null default 0 check (intentos between 0 and 8),
  proximo_intento timestamptz not null default clock_timestamp(),
  ultimo_status int,
  ultimo_error text check (ultimo_error is null or length(ultimo_error) <= 200),
  entregada_en timestamptz,
  foreign key (tenant_id, webhook_id) references integ.webhook (tenant_id, id) on delete restrict,
  unique (webhook_id, evento, objeto_id),
  check ((estado = 'entregada') = (entregada_en is not null))
);
create index on integ.entrega (proximo_intento) where estado = 'pendiente';
create index on integ.entrega (tenant_id, creada_en desc);

create table integ.acceso (
  id bigint generated always as identity primary key,
  tenant_id uuid not null,
  clave_id uuid not null,
  en timestamptz not null default clock_timestamp(),
  ruta text not null check (length(ruta) <= 60),
  resultado text not null check (length(resultado) <= 40),
  n_filas int,
  foreign key (tenant_id, clave_id) references integ.clave_api (tenant_id, id) on delete restrict
);
create index on integ.acceso (tenant_id, en desc);

create table integ.ritmo (
  tenant_id uuid not null,
  clave_id uuid not null,
  ventana timestamptz not null,
  n int not null check (n >= 0),
  primary key (clave_id, ventana),
  foreign key (tenant_id, clave_id) references integ.clave_api (tenant_id, id) on delete restrict
);

-- ---------------------------------------------------------------------------------------------
-- 2. Protecciones de las tablas
-- ---------------------------------------------------------------------------------------------

create function integ.proteger_clave() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Una clave de API no se borra: se revoca' using errcode = '42501';
  end if;
  if (new.id, new.tenant_id, new.nombre, new.prefijo, new.hash, new.alcances, new.limite_min, new.caduca_en, new.creada_por, new.creada_en)
     is distinct from (old.id, old.tenant_id, old.nombre, old.prefijo, old.hash, old.alcances, old.limite_min, old.caduca_en, old.creada_por, old.creada_en) then
    raise exception 'Una clave de API no se modifica: se revoca y se crea otra' using errcode = '42501';
  end if;
  if old.revocada_en is not null
     and (new.revocada_en, new.revocada_por, new.motivo_revocacion) is distinct from (old.revocada_en, old.revocada_por, old.motivo_revocacion) then
    raise exception 'Una clave revocada no se reactiva' using errcode = '42501';
  end if;
  if new.usos < old.usos then
    raise exception 'El contador de usos no baja' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on integ.clave_api for each row execute function integ.proteger_clave();

create function integ.proteger_entrega() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Una entrega de webhook no se borra' using errcode = '42501';
  end if;
  if (new.id, new.tenant_id, new.webhook_id, new.evento, new.objeto_id, new.payload, new.creada_en)
     is distinct from (old.id, old.tenant_id, old.webhook_id, old.evento, old.objeto_id, old.payload, old.creada_en) then
    raise exception 'El contenido de una entrega no se modifica' using errcode = '42501';
  end if;
  if old.estado = 'entregada' and new.estado <> 'entregada' then
    raise exception 'Una entrega ya entregada no vuelve a enviarse' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on integ.entrega for each row execute function integ.proteger_entrega();

create function integ.proteger_webhook() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Un webhook no se borra: se desactiva' using errcode = '42501';
  end if;
  if (new.id, new.tenant_id, new.creado_por, new.creado_en) is distinct from (old.id, old.tenant_id, old.creado_por, old.creado_en) then
    raise exception 'Un webhook no cambia de empresa ni de autor' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on integ.webhook for each row execute function integ.proteger_webhook();

create trigger solo_insercion_fila before update or delete on integ.acceso for each row execute function core.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on integ.acceso for each statement execute function core.rechazar_modificacion();

-- ---------------------------------------------------------------------------------------------
-- 3. RLS y permisos: el administrador con segundo factor lee lo suyo; nadie escribe por la API
-- ---------------------------------------------------------------------------------------------

alter table integ.clave_api enable row level security;
alter table integ.webhook enable row level security;
alter table integ.webhook_secreto enable row level security;
alter table integ.entrega enable row level security;
alter table integ.acceso enable row level security;
alter table integ.ritmo enable row level security;

create policy clave_leer on integ.clave_api for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy webhook_leer on integ.webhook for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy secreto_ninguna on integ.webhook_secreto for select to authenticated using (false);
create policy entrega_leer on integ.entrega for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy acceso_leer on integ.acceso for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
create policy ritmo_leer on integ.ritmo for select to authenticated using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

revoke all on all tables in schema integ from public, anon, authenticated, service_role;
-- La huella de la clave no se lee por tabla, ni siquiera el administrador.
grant select (id, tenant_id, nombre, prefijo, alcances, limite_min, caduca_en, creada_por, creada_en, revocada_en, revocada_por, motivo_revocacion, ultimo_uso, usos)
  on integ.clave_api to authenticated;
grant select on integ.webhook, integ.entrega, integ.acceso, integ.ritmo to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. Autenticación, límite de ritmo y anotación de cada llamada (internas: nadie las ejecuta desde fuera)
-- ---------------------------------------------------------------------------------------------

create function integ.anotar(p_tenant uuid, p_clave uuid, p_ruta text, p_resultado text, p_filas int) returns void
language sql security definer set search_path = pg_catalog, pg_temp
as $$ insert into integ.acceso (tenant_id, clave_id, ruta, resultado, n_filas) values (p_tenant, p_clave, p_ruta, p_resultado, p_filas) $$;

-- Resuelve la clave, comprueba vigencia, módulo y alcance, cuenta la llamada en la ventana del minuto y devuelve el cliente de la clave.
-- No lanza errores (una excepción desharía el contador y la anotación): devuelve {ok: false, estado, codigo, mensaje}.
create function integ.autenticar(p_token text, p_alcance text, p_ruta text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c integ.clave_api;
  v_ventana timestamptz := date_trunc('minute', clock_timestamp());
  v_n int;
  v_reinicio int;
begin
  if p_token is null or p_token !~ '^opk_[0-9a-f]{8}_[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'estado', 401, 'codigo', 'clave_invalida', 'mensaje', 'La clave de API no es válida.');
  end if;
  select * into c from integ.clave_api x where x.hash = sha256(convert_to(p_token, 'UTF8'));
  if not found then
    return jsonb_build_object('ok', false, 'estado', 401, 'codigo', 'clave_invalida', 'mensaje', 'La clave de API no es válida.');
  end if;
  if c.revocada_en is not null then
    perform integ.anotar(c.tenant_id, c.id, p_ruta, 'clave_revocada', null);
    return jsonb_build_object('ok', false, 'estado', 401, 'codigo', 'clave_revocada', 'mensaje', 'La clave de API fue revocada.');
  end if;
  if c.caduca_en <= clock_timestamp() then
    perform integ.anotar(c.tenant_id, c.id, p_ruta, 'clave_caducada', null);
    return jsonb_build_object('ok', false, 'estado', 401, 'codigo', 'clave_caducada', 'mensaje', 'La clave de API caducó.');
  end if;
  if not app.modulo_activo_en(c.tenant_id, 'api_webhooks') then
    perform integ.anotar(c.tenant_id, c.id, p_ruta, 'modulo_no_contratado', null);
    return jsonb_build_object('ok', false, 'estado', 403, 'codigo', 'modulo_no_contratado', 'mensaje', 'La empresa no tiene contratado el módulo de API y webhooks.');
  end if;
  if p_alcance is not null and not (p_alcance = any (c.alcances)) then
    perform integ.anotar(c.tenant_id, c.id, p_ruta, 'sin_alcance', null);
    return jsonb_build_object('ok', false, 'estado', 403, 'codigo', 'sin_alcance', 'mensaje', format('La clave no tiene el alcance «%s».', p_alcance));
  end if;
  insert into integ.ritmo (tenant_id, clave_id, ventana, n) values (c.tenant_id, c.id, v_ventana, 1)
  on conflict (clave_id, ventana) do update set n = integ.ritmo.n + 1 returning n into v_n;
  delete from integ.ritmo where clave_id = c.id and ventana < v_ventana - interval '10 minutes';
  v_reinicio := greatest(1, ceil(extract(epoch from (v_ventana + interval '1 minute' - clock_timestamp())))::int);
  if v_n > c.limite_min then
    if v_n = c.limite_min + 1 then
      perform integ.anotar(c.tenant_id, c.id, p_ruta, 'ritmo_excedido', null);
    end if;
    return jsonb_build_object('ok', false, 'estado', 429, 'codigo', 'ritmo_excedido',
      'mensaje', format('Se superó el límite de %s llamadas por minuto.', c.limite_min),
      'ritmo', jsonb_build_object('limite', c.limite_min, 'restante', 0, 'reinicio_s', v_reinicio));
  end if;
  update integ.clave_api set ultimo_uso = clock_timestamp(), usos = usos + 1 where id = c.id;
  return jsonb_build_object('ok', true, 'clave_id', c.id, 'tenant_id', c.tenant_id, 'nombre', c.nombre, 'prefijo', c.prefijo, 'alcances', to_jsonb(c.alcances),
    'limite_min', c.limite_min, 'caduca_en', c.caduca_en,
    'ritmo', jsonb_build_object('limite', c.limite_min, 'restante', c.limite_min - v_n, 'reinicio_s', v_reinicio));
end
$$;

create function integ.error(p_estado int, p_codigo text, p_mensaje text, p_ritmo jsonb) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select jsonb_build_object('estado', p_estado, 'cuerpo', jsonb_build_object('error', jsonb_build_object('codigo', p_codigo, 'mensaje', p_mensaje)), 'ritmo', p_ritmo) $$;

create function integ.fallo_auth(a jsonb) returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select integ.error((a ->> 'estado')::int, a ->> 'codigo', a ->> 'mensaje', a -> 'ritmo') $$;

-- Cursor opaco: texto en base64 URL-safe sin relleno.
create function integ.cursor_a(p text) returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select translate(rtrim(encode(convert_to(p, 'UTF8'), 'base64'), '='), '+/', '-_') $$;
create function integ.cursor_de(p text) returns text
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
begin
  if p is null or p = '' then return null; end if;
  return convert_from(decode(rpad(translate(p, '-_', '+/'), ((length(p) + 3) / 4) * 4, '='), 'base64'), 'UTF8');
exception when others then
  return '!';
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Funciones de lectura de la API (las ejecuta solo ops_integracion)
-- ---------------------------------------------------------------------------------------------

create function integ.api_estado(p_token text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare a jsonb := integ.autenticar(p_token, null, '/v1/estado');
begin
  if not (a ->> 'ok')::boolean then return integ.fallo_auth(a); end if;
  perform integ.anotar((a ->> 'tenant_id')::uuid, (a ->> 'clave_id')::uuid, '/v1/estado', 'ok', 1);
  return jsonb_build_object('estado', 200, 'ritmo', a -> 'ritmo', 'cuerpo', jsonb_build_object('clave', jsonb_build_object(
    'nombre', a -> 'nombre', 'prefijo', a -> 'prefijo', 'alcances', a -> 'alcances', 'limite_por_minuto', a -> 'limite_min', 'caduca_en', a -> 'caduca_en')));
end
$$;

create function integ.api_periodos(p_token text, p_limite int default 50, p_cursor text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a jsonb := integ.autenticar(p_token, 'horas', '/v1/periodos');
  v_t uuid;
  v_cur text := integ.cursor_de(p_cursor);
  v_filas jsonb;
  v_n int;
  v_sig text;
begin
  p_limite := coalesce(p_limite, 50);
  if not (a ->> 'ok')::boolean then return integ.fallo_auth(a); end if;
  v_t := (a ->> 'tenant_id')::uuid;
  if p_limite not between 1 and 200 or v_cur = '!' or (v_cur is not null and v_cur !~ '^[0-9a-f-]{36}$') then
    perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/periodos', 'parametro_invalido', null);
    return integ.error(400, 'parametro_invalido', 'El límite debe estar entre 1 y 200 y el cursor debe ser el devuelto por la página anterior.', a -> 'ritmo');
  end if;
  select coalesce(jsonb_agg(x.f order by x.id), '[]'::jsonb), count(*), max(x.id::text) into v_filas, v_n, v_sig
    from (select p.id, jsonb_build_object('periodo_id', p.id, 'etiqueta', p.etiqueta, 'desde', p.desde, 'hasta', p.hasta, 'version', c.version,
                    'cierre_id', c.id, 'cerrado_en', c.cerrado_en, 'huella', encode(c.hash, 'hex'), 'lineas', c.n_lineas) as f
            from nomina.periodo p
            join lateral (select * from nomina.cierre k where k.periodo_id = p.id order by k.version desc limit 1) c on true
           where p.tenant_id = v_t and p.estado = 'cerrado' and (v_cur is null or p.id > v_cur::uuid)
           order by p.id limit p_limite + 1) x;
  if v_n > p_limite then
    v_filas := v_filas - (v_n - 1);
    v_sig := integ.cursor_a((v_filas -> (p_limite - 1) ->> 'periodo_id'));
    v_n := p_limite;
  else
    v_sig := null;
  end if;
  perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/periodos', 'ok', v_n);
  return jsonb_build_object('estado', 200, 'ritmo', a -> 'ritmo', 'cuerpo', jsonb_build_object('datos', v_filas, 'siguiente', v_sig));
end
$$;

-- Horas de periodos cerrados: lo congelado por el cierre, con la huella del cierre para contrastarlo.
create function integ.api_horas(p_token text, p_periodo uuid default null, p_desde date default null, p_hasta date default null,
                                p_worker uuid default null, p_limite int default 50, p_cursor text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a jsonb := integ.autenticar(p_token, 'horas', '/v1/horas');
  v_t uuid;
  v_cur text := integ.cursor_de(p_cursor);
  v_cp uuid;
  v_cw uuid;
  v_filas jsonb;
  v_n int;
  v_sig text;
begin
  p_limite := coalesce(p_limite, 50);
  if not (a ->> 'ok')::boolean then return integ.fallo_auth(a); end if;
  v_t := (a ->> 'tenant_id')::uuid;
  if p_limite is null or p_limite not between 1 and 200 or v_cur = '!' or (v_cur is not null and v_cur !~ '^[0-9a-f-]{36}:[0-9a-f-]{36}$')
     or (p_periodo is null and (p_desde is null or p_hasta is null)) or (p_desde is not null and p_hasta is not null and (p_hasta < p_desde or p_hasta - p_desde > 366)) then
    perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/horas', 'parametro_invalido', null);
    return integ.error(400, 'parametro_invalido', 'Indica periodo, o desde y hasta (máximo 366 días); el límite va de 1 a 200.', a -> 'ritmo');
  end if;
  if v_cur is not null then
    v_cp := split_part(v_cur, ':', 1)::uuid;
    v_cw := split_part(v_cur, ':', 2)::uuid;
  end if;
  select coalesce(jsonb_agg(x.f order by x.pid, x.w), '[]'::jsonb), count(*) into v_filas, v_n
    from (select p.id as pid, l.worker_ref as w, jsonb_build_object(
                   'periodo_id', p.id, 'desde', p.desde, 'hasta', p.hasta, 'version', c.version, 'cierre_id', c.id, 'huella_cierre', encode(c.hash, 'hex'),
                   'worker_ref', l.worker_ref, 'codigo_empleado', l.variables -> 'ficha' ->> 'codigo_empleado', 'sede_id', l.sede_id,
                   'unidades', 'minutos', 'minutos', l.variables -> 'minutos', 'dias_trabajados', l.variables -> 'dias_trabajados',
                   'retraso_min', l.variables -> 'retraso_min', 'descuento_retraso_min', l.variables -> 'descuento_retraso_min',
                   'salida_anticipada_min', l.variables -> 'salida_anticipada_min', 'descuento_salida_min', l.variables -> 'descuento_salida_min',
                   'turnos_sin_fichaje', l.variables -> 'turnos_sin_fichaje', 'ausencias_dias', l.variables -> 'ausencias',
                   'pluses', l.variables -> 'plus', 'recargos', l.variables -> 'recargos', 'huella_linea', encode(l.hash, 'hex')) as f
            from nomina.periodo p
            join lateral (select * from nomina.cierre k where k.periodo_id = p.id order by k.version desc limit 1) c on true
            join nomina.cierre_linea l on l.cierre_id = c.id and l.tenant_id = p.tenant_id
           where p.tenant_id = v_t and p.estado = 'cerrado'
             and (p_periodo is null or p.id = p_periodo)
             and (p_desde is null or p.hasta >= p_desde) and (p_hasta is null or p.desde <= p_hasta)
             and (p_worker is null or l.worker_ref = p_worker)
             and (v_cur is null or (p.id, l.worker_ref) > (v_cp, v_cw))
           order by p.id, l.worker_ref limit p_limite + 1) x;
  if v_n > p_limite then
    v_filas := v_filas - (v_n - 1);
    v_sig := integ.cursor_a((v_filas -> (p_limite - 1) ->> 'periodo_id') || ':' || (v_filas -> (p_limite - 1) ->> 'worker_ref'));
    v_n := p_limite;
  end if;
  perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/horas', 'ok', v_n);
  return jsonb_build_object('estado', 200, 'ritmo', a -> 'ritmo', 'cuerpo', jsonb_build_object('datos', v_filas, 'siguiente', v_sig));
end
$$;

-- Fichajes: las jornadas que el libro deduce con las correcciones aprobadas. Por defecto solo las válidas que computan; con p_todos, todas con su estado.
-- La página es de personas (p_limite personas), no de jornadas.
create function integ.api_fichajes(p_token text, p_desde date, p_hasta date, p_worker uuid default null, p_todos boolean default false,
                                   p_limite int default 50, p_cursor text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a jsonb := integ.autenticar(p_token, 'fichajes', '/v1/fichajes');
  v_t uuid;
  v_cur text := integ.cursor_de(p_cursor);
  w record;
  tr l1.tramo;
  v_tz text;
  v_ini timestamptz;
  v_fin timestamptz;
  v_codigo text;
  v_datos jsonb := '[]'::jsonb;
  v_n int := 0;
  v_pers int := 0;
  v_sig text;
  v_ultimo uuid;
begin
  p_limite := coalesce(p_limite, 50);
  if not (a ->> 'ok')::boolean then return integ.fallo_auth(a); end if;
  v_t := (a ->> 'tenant_id')::uuid;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 62 or p_limite is null or p_limite not between 1 and 200
     or v_cur = '!' or (v_cur is not null and v_cur !~ '^[0-9a-f-]{36}$') then
    perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/fichajes', 'parametro_invalido', null);
    return integ.error(400, 'parametro_invalido', 'Indica desde y hasta (máximo 62 días); el límite va de 1 a 200.', a -> 'ritmo');
  end if;
  for w in select t.id, t.worker_ref, t.sede_id from core.trabajador t
            where t.tenant_id = v_t and (p_worker is null or t.worker_ref = p_worker) and (v_cur is null or t.id > v_cur::uuid)
            order by t.id limit p_limite + 1 loop
    v_pers := v_pers + 1;
    if v_pers > p_limite then
      v_sig := integ.cursor_a(v_ultimo::text);
      exit;
    end if;
    v_ultimo := w.id;
    v_tz := coalesce((select s.zona_horaria from core.sede s where s.tenant_id = v_t and s.id = w.sede_id), 'Europe/Madrid');
    v_ini := p_desde::timestamp at time zone v_tz;
    v_fin := (p_hasta + 1)::timestamp at time zone v_tz;
    select f.codigo_empleado into v_codigo from nomina.ficha f where f.tenant_id = v_t and f.worker_ref = w.worker_ref;
    for tr in select * from l1.tramos(v_t, w.worker_ref, v_ini, v_fin) loop
      if tr.inicio is null or tr.fin is null then
        if not coalesce(p_todos, false) then continue; end if;
      elsif not coalesce(p_todos, false) and not (tr.estado = 'valida' and tr.computa) then
        continue;
      end if;
      v_datos := v_datos || jsonb_build_object('worker_ref', w.worker_ref, 'codigo_empleado', v_codigo, 'sede_id', w.sede_id,
        'entrada_event_id', tr.entrada_event_id, 'salida_event_id', tr.salida_event_id, 'inicio', tr.inicio, 'fin', tr.fin,
        'duracion_s', tr.duracion_s, 'estado', tr.estado, 'computa', tr.computa, 'marcas', to_jsonb(tr.marcas), 'zona_horaria', v_tz);
      v_n := v_n + 1;
    end loop;
  end loop;
  perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/fichajes', 'ok', v_n);
  return jsonb_build_object('estado', 200, 'ritmo', a -> 'ritmo', 'cuerpo', jsonb_build_object('datos', v_datos, 'siguiente', v_sig));
end
$$;

-- Ausencias vigentes (aprobadas, y las registradas por la empresa que no se cancelaron) o todas con su estado.
create function integ.api_ausencias(p_token text, p_desde date, p_hasta date, p_todas boolean default false, p_worker uuid default null,
                                    p_limite int default 50, p_cursor text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a jsonb := integ.autenticar(p_token, 'ausencias', '/v1/ausencias');
  v_t uuid;
  v_cur text := integ.cursor_de(p_cursor);
  v_filas jsonb;
  v_n int;
  v_sig text;
begin
  p_limite := coalesce(p_limite, 50);
  if not (a ->> 'ok')::boolean then return integ.fallo_auth(a); end if;
  v_t := (a ->> 'tenant_id')::uuid;
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > 366 or p_limite is null or p_limite not between 1 and 200
     or v_cur = '!' or (v_cur is not null and v_cur !~ '^[0-9a-f-]{36}$') then
    perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/ausencias', 'parametro_invalido', null);
    return integ.error(400, 'parametro_invalido', 'Indica desde y hasta (máximo 366 días); el límite va de 1 a 200.', a -> 'ritmo');
  end if;
  select coalesce(jsonb_agg(x.f order by x.id), '[]'::jsonb), count(*) into v_filas, v_n
    from (select au.id, jsonb_build_object('ausencia_id', au.id, 'worker_ref', au.worker_ref, 'codigo_empleado', f.codigo_empleado, 'sede_id', au.sede_id,
                   'categoria', au.categoria, 'tipo', ex.tipo_codigo, 'clase', au.clase, 'desde', au.desde, 'hasta', au.hasta, 'dias', au.dias,
                   'estado', e.estado, 'creada_en', au.creada_en) as f
            from l4.ausencia au
            join lateral (select s.estado from l4.ausencia_estado s where s.ausencia_id = au.id order by s.id desc limit 1) e on true
            left join nomina.ficha f on f.tenant_id = au.tenant_id and f.worker_ref = au.worker_ref
            left join horario.ausencia_extra ex on ex.tenant_id = au.tenant_id and ex.ausencia_id = au.id
           where au.tenant_id = v_t and au.clase <> 'indisponibilidad' and au.desde <= p_hasta and au.hasta >= p_desde
             and (p_worker is null or au.worker_ref = p_worker)
             and (coalesce(p_todas, false) or e.estado = 'aprobada' or (au.clase = 'registrada' and e.estado = 'declarada'))
             and (v_cur is null or au.id > v_cur::uuid)
           order by au.id limit p_limite + 1) x;
  if v_n > p_limite then
    v_filas := v_filas - (v_n - 1);
    v_sig := integ.cursor_a(v_filas -> (p_limite - 1) ->> 'ausencia_id');
    v_n := p_limite;
  end if;
  perform integ.anotar(v_t, (a ->> 'clave_id')::uuid, '/v1/ausencias', 'ok', v_n);
  return jsonb_build_object('estado', 200, 'ritmo', a -> 'ritmo', 'cuerpo', jsonb_build_object('datos', v_filas, 'siguiente', v_sig));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Bandeja de salida de los webhooks
-- ---------------------------------------------------------------------------------------------

-- Encola el evento para cada webhook activo de la empresa que lo pida. Si falla, avisa y no impide la operación que lo originó.
create function integ.emitir(p_tenant uuid, p_evento text, p_objeto uuid, p_payload jsonb) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare v_n int := 0;
begin
  if not app.modulo_activo_en(p_tenant, 'api_webhooks') then
    return 0;
  end if;
  begin
    insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload)
    select w.tenant_id, w.id, p_evento, p_objeto, p_payload from integ.webhook w
     where w.tenant_id = p_tenant and w.activo and p_evento = any (w.eventos)
    on conflict (webhook_id, evento, objeto_id) do nothing;
    get diagnostics v_n = row_count;
  exception when others then
    raise warning 'integ.emitir no pudo encolar % (%): %', p_evento, sqlstate, sqlerrm;
    return 0;
  end;
  return v_n;
end
$$;

create function integ.t_cierre() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare p nomina.periodo;
begin
  select * into p from nomina.periodo x where x.tenant_id = new.tenant_id and x.id = new.periodo_id;
  perform integ.emitir(new.tenant_id, 'periodo.cerrado', new.id, jsonb_build_object('periodo_id', new.periodo_id, 'cierre_id', new.id,
    'version', new.version, 'etiqueta', p.etiqueta, 'desde', p.desde, 'hasta', p.hasta, 'lineas', new.n_lineas, 'huella', encode(new.hash, 'hex'),
    'forzado', new.forzado, 'cerrado_en', new.cerrado_en));
  return null;
end
$$;
create trigger integ_emitir after insert on nomina.cierre for each row execute function integ.t_cierre();

create function integ.t_reapertura() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare p nomina.periodo;
begin
  select * into p from nomina.periodo x where x.tenant_id = new.tenant_id and x.id = new.periodo_id;
  perform integ.emitir(new.tenant_id, 'periodo.reabierto', new.id, jsonb_build_object('periodo_id', new.periodo_id, 'cierre_id', new.cierre_id,
    'etiqueta', p.etiqueta, 'desde', p.desde, 'hasta', p.hasta, 'reabierto_en', new.en));
  return null;
end
$$;
create trigger integ_emitir after insert on nomina.reapertura for each row execute function integ.t_reapertura();

create function integ.t_ausencia() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare au l4.ausencia;
begin
  if new.estado not in ('aprobada', 'cancelada') then
    return null;
  end if;
  select * into au from l4.ausencia x where x.tenant_id = new.tenant_id and x.id = new.ausencia_id;
  perform integ.emitir(new.tenant_id, case new.estado when 'aprobada' then 'ausencia.aprobada' else 'ausencia.cancelada' end, new.ausencia_id,
    jsonb_build_object('ausencia_id', new.ausencia_id, 'worker_ref', au.worker_ref, 'categoria', au.categoria, 'desde', au.desde, 'hasta', au.hasta,
                       'dias', au.dias, 'estado', new.estado, 'en', new.en));
  return null;
end
$$;
create trigger integ_emitir after insert on l4.ausencia_estado for each row execute function integ.t_ausencia();

create function integ.t_correccion() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare c l1.correccion;
begin
  if new.decision <> 'aprobada' then
    return null;
  end if;
  select * into c from l1.correccion x where x.tenant_id = new.tenant_id and x.id = new.correccion_id;
  perform integ.emitir(new.tenant_id, 'fichaje.corregido', new.correccion_id, jsonb_build_object('correccion_id', new.correccion_id,
    'worker_ref', c.worker_ref, 'tipo', c.tipo, 'motivo', c.motivo, 'aprobada_en', new.decidida_en));
  return null;
end
$$;
create trigger integ_emitir after insert on l1.correccion_decision for each row execute function integ.t_correccion();

-- Lo que el envío necesita: entregas vencidas, con su dirección y los secretos vigentes. Cada entrega tomada queda arrendada cinco minutos
-- (no se entrega dos veces a la vez ni si el envío se cae a medias). Solo para ops_integracion.
create function integ.tomar_entregas(p_max int default 25)
returns table (id uuid, url text, evento text, payload jsonb, creada_en timestamptz, intentos int, secretos text[])
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return query
  with c as (
    select e.id from integ.entrega e
      join integ.webhook w on w.tenant_id = e.tenant_id and w.id = e.webhook_id
     where e.estado = 'pendiente' and e.proximo_intento <= clock_timestamp() and w.activo and app.modulo_activo_en(e.tenant_id, 'api_webhooks')
     order by e.proximo_intento limit least(greatest(coalesce(p_max, 25), 1), 100)
       for update of e skip locked),
  u as (
    update integ.entrega e set proximo_intento = clock_timestamp() + interval '5 minutes' from c where e.id = c.id returning e.*)
  select u.id, w.url, u.evento, u.payload, u.creada_en, u.intentos,
         array_remove(array[s.secreto, case when s.anterior_hasta > clock_timestamp() then s.secreto_anterior end], null)
    from u join integ.webhook w on w.tenant_id = u.tenant_id and w.id = u.webhook_id
    join integ.webhook_secreto s on s.webhook_id = w.id;
end
$$;

-- Anota el resultado de un envío. 2xx: entregada. Otro: reintento espaciado (1 min, 5 min, 30 min, 2 h, 6 h y tres veces 24 h) y, al octavo fallo, agotada.
create function integ.registrar_entrega(p_id uuid, p_status int, p_error text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e integ.entrega;
  v_int int;
  v_esp interval[] := array[interval '1 minute', interval '5 minutes', interval '30 minutes', interval '2 hours', interval '6 hours',
                            interval '24 hours', interval '24 hours', interval '24 hours'];
begin
  select * into e from integ.entrega x where x.id = p_id for update;
  if not found or e.estado <> 'pendiente' then
    return 'ignorada';
  end if;
  if p_status between 200 and 299 then
    update integ.entrega set estado = 'entregada', entregada_en = clock_timestamp(), intentos = e.intentos + 1, ultimo_status = p_status, ultimo_error = null where id = e.id;
    return 'entregada';
  end if;
  v_int := e.intentos + 1;
  if v_int >= 8 then
    update integ.entrega set estado = 'agotada', intentos = v_int, ultimo_status = p_status, ultimo_error = left(p_error, 200) where id = e.id;
    return 'agotada';
  end if;
  update integ.entrega set intentos = v_int, ultimo_status = p_status, ultimo_error = left(p_error, 200),
         proximo_intento = clock_timestamp() + v_esp[v_int] where id = e.id;
  return 'pendiente';
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Gestión desde la consola: claves y webhooks (administrador con segundo factor, módulo api_webhooks)
-- ---------------------------------------------------------------------------------------------

create function api.integ_clave_crear(p_nombre text, p_alcances text[], p_dias int default 365, p_limite_min int default 60) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_pre text := 'opk_' || encode(extensions.gen_random_bytes(4), 'hex');
  v_token text;
  v_id uuid := gen_random_uuid();
  v_caduca timestamptz;
begin
  perform app.exigir_modulo('api_webhooks');
  perform l1.exigir_admin_mfa(s);
  if p_dias is null or p_dias not between 1 and 730 then
    raise exception 'La clave caduca entre 1 y 730 días' using errcode = '22023';
  end if;
  v_token := v_pre || '_' || encode(extensions.gen_random_bytes(32), 'hex');
  v_caduca := clock_timestamp() + make_interval(days => p_dias);
  insert into integ.clave_api (id, tenant_id, nombre, prefijo, hash, alcances, limite_min, caduca_en, creada_por)
  values (v_id, s.tenant, btrim(p_nombre), v_pre, sha256(convert_to(v_token, 'UTF8')), p_alcances, coalesce(p_limite_min, 60), v_caduca, s.actor);
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'integ.clave_crear', 'integ.clave/' || v_id::text, null,
    jsonb_build_object('nombre', btrim(p_nombre), 'prefijo', v_pre, 'alcances', to_jsonb(p_alcances), 'caduca_en', v_caduca, 'limite_min', coalesce(p_limite_min, 60))::text);
  return jsonb_build_object('id', v_id, 'prefijo', v_pre, 'clave', v_token, 'caduca_en', v_caduca,
                            'aviso', 'Guarda la clave ahora: no se vuelve a mostrar.');
end
$$;

create function api.integ_clave_revocar(p_id uuid, p_motivo text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c integ.clave_api;
begin
  perform app.exigir_modulo('api_webhooks');
  perform l1.exigir_admin_mfa(s);
  select * into c from integ.clave_api x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'La clave no existe en la empresa' using errcode = '42501';
  end if;
  if c.revocada_en is not null then
    return false;
  end if;
  update integ.clave_api set revocada_en = clock_timestamp(), revocada_por = s.actor, motivo_revocacion = btrim(p_motivo) where id = c.id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'integ.clave_revocar', 'integ.clave/' || c.id::text, c.prefijo, btrim(p_motivo));
  return true;
end
$$;

create function integ.url_publica(p_url text) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  -- Rechaza lo que el comprobar de la tabla ya excluye y, además, direcciones de enlace local y de metadatos de la nube por nombre.
  select p_url ~ '^https://' and p_url !~* '^https://([^/:]*\.)?(metadata\.google\.internal|metadata|instance-data)(:[0-9]+)?(/|$)'
$$;

create function api.integ_webhook_guardar(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_nombre text := btrim(p ->> 'nombre');
  v_url text := btrim(p ->> 'url');
  v_ev text[] := array(select jsonb_array_elements_text(coalesce(p -> 'eventos', '[]'::jsonb)));
  v_activo boolean := coalesce((p ->> 'activo')::boolean, true);
  v_sec text;
begin
  perform app.exigir_modulo('api_webhooks');
  perform l1.exigir_admin_mfa(s);
  if not integ.url_publica(v_url) then
    raise exception 'La dirección del webhook debe ser https y pública' using errcode = '22023';
  end if;
  if v_id is null then
    v_id := gen_random_uuid();
    v_sec := 'whsec_' || encode(extensions.gen_random_bytes(32), 'hex');
    insert into integ.webhook (id, tenant_id, nombre, url, eventos, activo, creado_por) values (v_id, s.tenant, v_nombre, v_url, v_ev, v_activo, s.actor);
    insert into integ.webhook_secreto (webhook_id, tenant_id, secreto) values (v_id, s.tenant, v_sec);
    perform ledger.registrar_auditoria(s.tenant, s.actor, 'integ.webhook_crear', 'integ.webhook/' || v_id::text, null,
      jsonb_build_object('nombre', v_nombre, 'url', v_url, 'eventos', to_jsonb(v_ev))::text);
    return jsonb_build_object('id', v_id, 'secreto', v_sec, 'aviso', 'Guarda el secreto ahora: no se vuelve a mostrar.');
  end if;
  update integ.webhook set nombre = v_nombre, url = v_url, eventos = v_ev, activo = v_activo where tenant_id = s.tenant and id = v_id;
  if not found then
    raise exception 'El webhook no existe en la empresa' using errcode = '42501';
  end if;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'integ.webhook_cambiar', 'integ.webhook/' || v_id::text, null,
    jsonb_build_object('nombre', v_nombre, 'url', v_url, 'eventos', to_jsonb(v_ev), 'activo', v_activo)::text);
  return jsonb_build_object('id', v_id);
end
$$;

create function api.integ_webhook_rotar_secreto(p_id uuid, p_solape_horas int default 24) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_nuevo text := 'whsec_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  perform app.exigir_modulo('api_webhooks');
  perform l1.exigir_admin_mfa(s);
  if p_solape_horas is null or p_solape_horas not between 0 and 168 then
    raise exception 'El solape va de 0 a 168 horas' using errcode = '22023';
  end if;
  update integ.webhook_secreto set secreto_anterior = secreto, anterior_hasta = clock_timestamp() + make_interval(hours => p_solape_horas),
         secreto = v_nuevo, rotado_en = clock_timestamp() where tenant_id = s.tenant and webhook_id = p_id;
  if not found then
    raise exception 'El webhook no existe en la empresa' using errcode = '42501';
  end if;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'integ.webhook_rotar', 'integ.webhook/' || p_id::text, null, jsonb_build_object('solape_horas', p_solape_horas)::text);
  return jsonb_build_object('id', p_id, 'secreto', v_nuevo, 'solape_horas', p_solape_horas, 'aviso', 'Guarda el secreto ahora: no se vuelve a mostrar.');
end
$$;

-- Envía un evento de prueba solo a este webhook.
create function api.integ_webhook_probar(p_id uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_obj uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('api_webhooks');
  perform l1.exigir_admin_mfa(s);
  if not exists (select 1 from integ.webhook w where w.tenant_id = s.tenant and w.id = p_id) then
    raise exception 'El webhook no existe en la empresa' using errcode = '42501';
  end if;
  insert into integ.entrega (tenant_id, webhook_id, evento, objeto_id, payload) values (s.tenant, p_id, 'prueba', v_obj,
    jsonb_build_object('mensaje', 'Evento de prueba de OpskrOn', 'webhook_id', p_id));
  return v_obj;
end
$$;

create function api.integ_entrega_reintentar(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('api_webhooks');
  perform l1.exigir_admin_mfa(s);
  update integ.entrega set estado = 'pendiente', intentos = 0, proximo_intento = clock_timestamp(), ultimo_error = null
   where tenant_id = s.tenant and id = p_id and estado = 'agotada';
  if not found then
    return false;
  end if;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'integ.entrega_reintentar', 'integ.entrega/' || p_id::text, null, null);
  return true;
end
$$;

create view api.integ_claves with (security_invoker = true) as
  select id, nombre, prefijo, alcances, limite_min, caduca_en, creada_en, revocada_en, motivo_revocacion, ultimo_uso, usos from integ.clave_api;
create view api.integ_webhooks with (security_invoker = true) as
  select id, nombre, url, eventos, activo, creado_en from integ.webhook;
create view api.integ_entregas with (security_invoker = true) as
  select id, webhook_id, evento, objeto_id, payload, estado, intentos, proximo_intento, ultimo_status, ultimo_error, creada_en, entregada_en from integ.entrega;
create view api.integ_accesos with (security_invoker = true) as
  select id, clave_id, en, ruta, resultado, n_filas from integ.acceso;

-- ---------------------------------------------------------------------------------------------
-- 8. Permisos de las funciones
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema integ from public, anon, authenticated, service_role;
revoke all on function api.integ_clave_crear(text, text[], int, int), api.integ_clave_revocar(uuid, text), api.integ_webhook_guardar(jsonb),
  api.integ_webhook_rotar_secreto(uuid, int), api.integ_webhook_probar(uuid), api.integ_entrega_reintentar(uuid) from public, anon, authenticated, service_role;
grant execute on function api.integ_clave_crear(text, text[], int, int), api.integ_clave_revocar(uuid, text), api.integ_webhook_guardar(jsonb),
  api.integ_webhook_rotar_secreto(uuid, int), api.integ_webhook_probar(uuid), api.integ_entrega_reintentar(uuid) to authenticated;
grant select on api.integ_claves, api.integ_webhooks, api.integ_entregas, api.integ_accesos to authenticated;

grant execute on function integ.api_estado(text), integ.api_periodos(text, int, text), integ.api_horas(text, uuid, date, date, uuid, int, text),
  integ.api_fichajes(text, date, date, uuid, boolean, int, text), integ.api_ausencias(text, date, date, boolean, uuid, int, text),
  integ.tomar_entregas(int), integ.registrar_entrega(uuid, int, text) to ops_integracion;
