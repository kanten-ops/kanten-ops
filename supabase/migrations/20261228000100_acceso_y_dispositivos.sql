-- Bloque ACCESO: acceso escalonado por nivel y vinculación de dispositivo. Decisiones D-ACC-1 a D-ACC-12
-- de docs/REGISTRO_DE_DECISIONES.md. Extiende el registro de dispositivos de la subetapa 1.3
-- (esquema dispositivos) y la llave del teléfono del bloque de fichaje; no crea un sistema paralelo.
--
-- Qué añade
--  1. Política de acceso por empresa (acceso.politica, acceso.ajustes): nivel mínimo por rol y, si se
--     quiere, por sede o por servicio; límite de dispositivos por perfil; qué hacer con un fichaje por QR
--     o PIN desde un dispositivo no vinculado; ventana de reautenticación. Es capacidad base: no hay
--     módulo de pago ni puerta de módulo.
--  2. Niveles: 1 sesión del dispositivo vinculado; 2 sesión más llave del teléfono (o TOTP como
--     alternativa); 3 sesión más TOTP; 4 llave más TOTP. El suelo de Kanten (el administrador del
--     cliente y la plataforma siempre con segundo factor) no se puede bajar y la llave del teléfono
--     cuenta como segundo factor en toda la base (app.tiene_mfa).
--  3. Vinculación: la clave del dispositivo (ECDSA P-256, privada no exportable) se presenta en cada
--     sesión; el servidor guarda solo la parte pública. Un dispositivo nuevo queda pendiente hasta que lo
--     aprueba el anterior, un gestor o un código de un solo uso. El límite revoca el más antiguo.
--     Cada alta, cambio y revocación va al libro inalterable (ledger.registrar_auditoria) y a una
--     lista de señales visible a supervisor y administrador. No se guarda posición ni IP ni hay
--     puntuación de la persona (D-ACC-7).
--  4. Aplicación en el servidor: el hook de Auth no emite tenant ni rol a una sesión que no cumple
--     (nadie lee ni escribe nada), l1.sesion() lo vuelve a comprobar en cada llamada (una revocación
--     corta la sesión al instante) y las operaciones sensibles exigen un segundo factor reciente.
--
-- Regla única de sesión de Auth (D-ACC-3): las comprobaciones de sesión solo se aplican cuando la
-- petición trae session_id, que Supabase Auth emite siempre. Una petición sin session_id no viene de
-- Auth (pruebas de base de datos, tareas internas) y no tiene sesión que comprobar.

-- ---------------------------------------------------------------------------------------------
-- 1. Esquemas
-- ---------------------------------------------------------------------------------------------

create schema acceso;
revoke all on schema acceso from public, anon;
grant usage on schema acceso to authenticated;

-- Funciones de otros bloques que esta migración envuelve para pedir un segundo factor reciente. Se
-- mueven aquí con su cuerpo intacto y api conserva el nombre y la firma con la puerta delante.
create schema acceso_base;
revoke all on schema acceso_base from public, anon;
grant usage on schema acceso_base to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------------------------------

-- Ajustes del cliente. Sin fila, el cliente no ha activado la vinculación (apagada) y rigen los
-- valores por defecto de la plataforma.
create table acceso.ajustes (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  -- apagada: no se registra nada. avisar: se registran dispositivos y señales, sin bloquear. exigir: sin
  -- dispositivo vinculado y aprobado no hay acceso.
  vinculacion text not null default 'avisar' check (vinculacion in ('apagada', 'avisar', 'exigir')),
  limite_operario smallint not null default 1 check (limite_operario between 1 and 10),
  limite_supervisor smallint not null default 3 check (limite_supervisor between 1 and 10),
  limite_dispatcher smallint not null default 3 check (limite_dispatcher between 1 and 10),
  limite_admin smallint not null default 3 check (limite_admin between 1 and 10),
  -- Fichaje por QR o PIN desde un dispositivo no vinculado: permitir sin más, marcar y bajar un grado, o rechazar.
  qr_no_vinculado text not null default 'marcar' check (qr_no_vinculado in ('permitir', 'marcar', 'rechazar')),
  -- Minutos que vale la confirmación del segundo factor para una operación sensible. Tope de 15: el suelo.
  reauth_minutos smallint not null default 5 check (reauth_minutos between 1 and 15),
  actualizado_en timestamptz not null default now()
);

-- Nivel mínimo por rol y, opcionalmente, por sede o por servicio. Una fila de sede o de servicio solo
-- puede subir el nivel que rige para el rol (D-ACC-2): para bajarlo se edita la fila general.
create table acceso.politica (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  rol core.rol not null check (rol in ('operario', 'supervisor', 'dispatcher', 'admin_tenant')),
  sede_id uuid,
  servicio_id uuid,
  nivel_minimo smallint not null check (nivel_minimo between 1 and 4),
  actualizado_en timestamptz not null default now(),
  check (sede_id is null or servicio_id is null),
  check (rol <> 'admin_tenant' or nivel_minimo >= 2),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete cascade,
  foreign key (tenant_id, servicio_id) references act.servicio (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);
create unique index politica_unica on acceso.politica
  (tenant_id, rol, coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid),
   coalesce(servicio_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- Qué dispositivo respalda cada sesión de Auth. Se escribe al presentar la firma del dispositivo y
-- se cruza con dispositivos.dispositivo en cada comprobación: revocar el dispositivo corta la sesión.
create table acceso.vinculo_sesion (
  session_id uuid primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario_id uuid not null,
  dispositivo_id uuid not null,
  vinculada_en timestamptz not null default now(),
  foreign key (tenant_id, dispositivo_id) references dispositivos.dispositivo (tenant_id, id) on delete restrict
);
create index on acceso.vinculo_sesion (usuario_id);
create index on acceso.vinculo_sesion (dispositivo_id);

-- Llave del teléfono (WebAuthn) de la persona para el acceso. Aparte de fich.passkey porque debe
-- funcionar sin el módulo de métodos de fichaje y sin ficha de trabajador (D-ACC-4).
create table acceso.llave (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  credential_id text not null unique,
  clave_publica text not null,
  contador bigint not null default 0,
  transportes text[] not null default '{}',
  nombre text not null default 'Mi teléfono' check (length(btrim(nombre)) between 1 and 60),
  creada_en timestamptz not null default now(),
  ultimo_uso timestamptz,
  revocada_en timestamptz,
  unique (tenant_id, id)
);
create index on acceso.llave (usuario_id);

create table acceso.llave_reto (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario_id uuid not null,
  tipo text not null check (tipo in ('registro', 'autenticacion')),
  challenge text not null,
  caduca_en timestamptz not null,
  usado boolean not null default false
);

-- Comprobación de la llave en una sesión: es el segundo factor de esa sesión de Auth.
create table acceso.verificacion_sesion (
  session_id uuid not null,
  metodo text not null check (metodo in ('llave')),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario_id uuid not null,
  llave_id uuid not null,
  uv boolean not null,
  verificada_en timestamptz not null default clock_timestamp(),
  primary key (session_id, metodo),
  foreign key (tenant_id, llave_id) references acceso.llave (tenant_id, id) on delete cascade
);
create index on acceso.verificacion_sesion (usuario_id);

-- Un dispositivo nuevo pide acceso: no existe como dispositivo hasta que se aprueba.
create table acceso.solicitud_dispositivo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario_id uuid not null,
  clave_publica bytea not null check (octet_length(clave_publica) = 91),
  huella bytea not null check (octet_length(huella) = 32),
  nombre text not null check (length(btrim(nombre)) between 1 and 60),
  plataforma text check (plataforma is null or length(plataforma) <= 60),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada', 'caducada')),
  creada_en timestamptz not null default now(),
  caduca_en timestamptz not null,
  resuelta_en timestamptz,
  via text check (via in ('primer_acceso', 'dispositivo_anterior', 'codigo_gestor', 'gestor', 'recuperacion')),
  con_codigo boolean,
  aprobada_por_dispositivo uuid,
  aprobada_por uuid,
  dispositivo_id uuid,
  recuperacion_id uuid,
  codigo_hash bytea check (codigo_hash is null or octet_length(codigo_hash) = 32),
  intentos_fallidos smallint not null default 0 check (intentos_fallidos >= 0),
  check ((estado = 'pendiente') = (resuelta_en is null)),
  unique (tenant_id, id)
);
create unique index solicitud_pendiente_unica on acceso.solicitud_dispositivo (usuario_id, huella) where estado = 'pendiente';
create unique index solicitud_recuperacion_unica on acceso.solicitud_dispositivo (recuperacion_id) where recuperacion_id is not null;
create index on acceso.solicitud_dispositivo (tenant_id, estado);

-- Señales de cambio de dispositivo. Solo inserción y anclada en el libro (libro_seq). No guarda
-- posición, dirección IP ni nada que permita puntuar a la persona (D-ACC-7).
create table acceso.senal (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario_id uuid not null,
  worker_ref uuid,
  sede_id uuid,
  tipo text not null check (tipo in ('alta', 'solicitud', 'aprobacion', 'rechazo', 'sustitucion', 'revocacion', 'intento_revocado', 'fichaje_sin_vincular')),
  dispositivo_id uuid,
  detalle jsonb not null default '{}'::jsonb,
  libro_seq bigint,
  creada_en timestamptz not null default clock_timestamp()
);
create index on acceso.senal (tenant_id, creada_en desc);

create trigger solo_insercion_fila before update or delete on acceso.senal
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on acceso.senal
  for each statement execute function ledger.rechazar_modificacion();

-- Cambios de política y de ajustes: a la cadena de auditoría del cliente.
create trigger auditar after insert or update or delete on acceso.ajustes
  for each row execute function ledger.auditar_core('tenant_id', 'vinculacion', 'limite_operario', 'limite_supervisor',
    'limite_dispatcher', 'limite_admin', 'qr_no_vinculado', 'reauth_minutos');
create trigger auditar after insert or update or delete on acceso.politica
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'rol', 'sede_id', 'servicio_id', 'nivel_minimo');
create trigger auditar after insert or update or delete on acceso.llave
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'nombre', 'revocada_en');

-- Datos de la persona y del aparato que se añaden al dispositivo registrado.
alter table dispositivos.dispositivo
  add column nombre text check (nombre is null or length(btrim(nombre)) between 1 and 60),
  add column plataforma text check (plataforma is null or length(plataforma) <= 60);

-- ---------------------------------------------------------------------------------------------
-- 3. Lectura de la sesión (internas, sin permiso para la API)
-- ---------------------------------------------------------------------------------------------

create function acceso.sesion_id(p_claims jsonb default null) returns uuid
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select case when coalesce(p_claims, app.claims()) ->> 'session_id'
                   ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then (coalesce(p_claims, app.claims()) ->> 'session_id')::uuid end
$$;

-- Instante de la última verificación TOTP de la sesión, según el claim amr que firma Auth.
create function acceso.totp_en(p_claims jsonb default null) returns timestamptz
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select max(to_timestamp((e ->> 'timestamp')::double precision))
    from jsonb_array_elements(case when jsonb_typeof(coalesce(p_claims, app.claims()) -> 'amr') = 'array'
                                   then coalesce(p_claims, app.claims()) -> 'amr' else '[]'::jsonb end) e
   where e ->> 'method' in ('totp', 'mfa/totp') and (e ->> 'timestamp') ~ '^[0-9]+(\.[0-9]+)?$'
$$;

-- Ajustes efectivos del cliente: la fila si existe, y si no los valores por defecto con la vinculación apagada.
create function acceso.ajustes_de(p_tenant uuid) returns acceso.ajustes
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce((select a from acceso.ajustes a where a.tenant_id = p_tenant),
                  row(p_tenant, 'apagada', 1, 3, 3, 3, 'marcar', 5, null)::acceso.ajustes)
$$;

create function acceso.limite_de(p_tenant uuid, p_rol core.rol) returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select case p_rol when 'operario' then a.limite_operario when 'supervisor' then a.limite_supervisor
                    when 'dispatcher' then a.limite_dispatcher else a.limite_admin end::int
    from acceso.ajustes_de(p_tenant) a
$$;

-- Nivel mínimo que fija la política del cliente: el mayor de las filas que aplican a la persona.
create function acceso.nivel_requerido(p_tenant uuid, p_rol core.rol, p_sedes uuid[], p_servicio uuid default null) returns smallint
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(max(p.nivel_minimo), 1)::smallint
    from acceso.politica p
   where p.tenant_id = p_tenant and p.rol = p_rol
     and ((p.servicio_id is null and (p.sede_id is null or p.sede_id = any (coalesce(p_sedes, '{}'))))
          or (p_servicio is not null and p.servicio_id = p_servicio))
$$;

create type acceso.factores as (dispositivo_id uuid, llave boolean, llave_en timestamptz, totp boolean, totp_en timestamptz);

-- Factores de una sesión de Auth: el dispositivo activo que la respalda, la llave comprobada y el TOTP.
create function acceso.factores_de(p_usuario uuid, p_session uuid, p_claims jsonb) returns acceso.factores
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  f acceso.factores;
begin
  f.llave := false;
  f.totp := coalesce(p_claims ->> 'aal', '') = 'aal2';
  f.totp_en := acceso.totp_en(p_claims);
  if p_session is not null then
    select v.dispositivo_id into f.dispositivo_id
      from acceso.vinculo_sesion v
      join dispositivos.dispositivo d on d.tenant_id = v.tenant_id and d.id = v.dispositivo_id and d.estado = 'activo'
     where v.session_id = p_session and v.usuario_id = p_usuario;
    select true, v.verificada_en into f.llave, f.llave_en
      from acceso.verificacion_sesion v
      join acceso.llave k on k.tenant_id = v.tenant_id and k.id = v.llave_id and k.revocada_en is null
     where v.session_id = p_session and v.usuario_id = p_usuario and v.uv;
    f.llave := coalesce(f.llave, false);
  end if;
  return f;
end
$$;

-- Nivel que alcanza la sesión. Sin dispositivo vinculado, con la vinculación exigida, es 0.
create function acceso.nivel_de(f acceso.factores, p_modo text) returns smallint
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select case when p_modo = 'exigir' and f.dispositivo_id is null then 0
              when f.llave and f.totp then 4
              when f.totp then 3
              when f.llave then 2
              else 1 end::smallint
$$;

-- Evaluación completa de una sesión: lo usan el hook, l1.sesion() y api.mi_acceso().
create function acceso.evaluar(p_usuario uuid, p_claims jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r core.rol_usuario;
  a acceso.ajustes;
  f acceso.factores;
  v_sid uuid := acceso.sesion_id(p_claims);
  v_req smallint;
  v_suelo smallint;
  v_nivel smallint;
  v_modo text;
begin
  select * into r from core.rol_usuario x where x.user_id = p_usuario;
  if not found then
    return jsonb_build_object('rol', null, 'cumple', true, 'sin_rol', true);
  end if;
  a := acceso.ajustes_de(r.tenant_id);
  f := acceso.factores_de(p_usuario, v_sid, p_claims);
  -- La plataforma no tiene cliente: sin política de dispositivo y con el segundo factor de siempre.
  v_modo := case when r.rol = 'superadmin' then 'apagada' else a.vinculacion end;
  v_req := case when r.rol = 'superadmin' then 1 else acceso.nivel_requerido(r.tenant_id, r.rol, r.sedes) end;
  v_suelo := case when r.rol in ('admin_tenant', 'superadmin') then 2 else 1 end;
  v_nivel := acceso.nivel_de(f, v_modo);
  return jsonb_build_object(
    'tenant_id', r.tenant_id, 'rol', r.rol, 'sedes', to_jsonb(r.sedes), 'modo', v_modo,
    'nivel_requerido', v_req, 'nivel_suelo', v_suelo, 'nivel_actual', v_nivel,
    'dispositivo_id', f.dispositivo_id, 'llave', f.llave, 'totp', f.totp,
    'cumple', v_sid is null or v_nivel >= v_req,
    'falta', case when v_sid is null or v_nivel >= v_req then null
                  when v_modo = 'exigir' and f.dispositivo_id is null then 'dispositivo' else 'segundo_factor' end);
end
$$;

-- Verdadero si la sesión cumple lo que la política del cliente exige a su rol.
create function acceso.sesion_cumple(p_usuario uuid, p_claims jsonb) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select coalesce((acceso.evaluar(p_usuario, p_claims) ->> 'cumple')::boolean, true) $$;

-- Puerta de toda función de la API (la llama l1.sesion()). Falla cerrada con el motivo.
create function acceso.exigir_sesion() returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
begin
  if acceso.sesion_id() is null or auth.uid() is null then
    return;
  end if;
  e := acceso.evaluar(auth.uid(), app.claims());
  if not coalesce((e ->> 'cumple')::boolean, true) then
    raise exception 'Falta un paso de acceso: %', case e ->> 'falta' when 'dispositivo'
        then 'este dispositivo no está vinculado a tu cuenta' else 'tu empresa pide un segundo factor para tu perfil' end
      using errcode = 'KA002', detail = e ->> 'falta',
            hint = 'Vuelve a la pantalla de acceso para completarlo';
  end if;
end
$$;

-- Segundo factor reciente (autenticación escalonada). Vale la llave comprobada o el TOTP dentro de la
-- ventana del cliente, aunque el rol no pida segundo factor (D-ACC-5).
create function acceso.exigir_reciente(p_operacion text) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  f acceso.factores;
  a acceso.ajustes;
  v_t timestamptz;
begin
  if acceso.sesion_id() is null or auth.uid() is null then
    return;
  end if;
  a := acceso.ajustes_de(app.current_tenant_id());
  f := acceso.factores_de(auth.uid(), acceso.sesion_id(), app.claims());
  v_t := greatest(f.llave_en, f.totp_en);
  if v_t is null or v_t < now() - make_interval(mins => a.reauth_minutos) then
    raise exception 'Esta operación pide confirmar con tu segundo factor' using errcode = 'KA001', detail = p_operacion,
      hint = 'reautenticacion_requerida';
  end if;
end
$$;

-- Verdadero si la sesión de Auth tiene una llave del teléfono comprobada con verificación de usuario.
create function acceso.llave_en_sesion() returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select acceso.sesion_id() is not null and auth.uid() is not null
     and exists (select 1 from acceso.verificacion_sesion v
                   join acceso.llave k on k.tenant_id = v.tenant_id and k.id = v.llave_id and k.revocada_en is null
                  where v.session_id = acceso.sesion_id() and v.usuario_id = auth.uid() and v.uv)
$$;

-- La llave del teléfono es segundo factor igual que el TOTP (D-ACC-4). Se define en plpgsql para que
-- el volcado de app no dependa del esquema acceso al restaurar.
create or replace function app.tiene_mfa() returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return coalesce(app.claims() ->> 'aal', '') = 'aal2' or acceso.llave_en_sesion();
end
$$;

-- Hook de Supabase Auth: igual que antes, y una sesión que no cumple lo que su rol exige no recibe
-- tenant, rol ni sedes: con el claim ausente la RLS y las funciones no le dan nada (D-ACC-3).
create or replace function app.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v record;
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
begin
  claims := claims - 'kanten_tenant_id' - 'kanten_rol' - 'kanten_sedes' - 'kanten_acceso_pendiente';
  select ru.tenant_id, ru.rol, ru.sedes into v
    from core.rol_usuario ru
   where ru.user_id = (event ->> 'user_id')::uuid;
  if found then
    if v.rol <> 'superadmin' and not acceso.sesion_cumple((event ->> 'user_id')::uuid, claims) then
      claims := claims || jsonb_build_object('kanten_acceso_pendiente', true);
    else
      claims := claims || jsonb_build_object(
        'kanten_tenant_id', v.tenant_id,
        'kanten_rol', v.rol,
        'kanten_sedes', to_jsonb(v.sedes));
    end if;
  end if;
  return jsonb_set(event, '{claims}', claims);
end
$$;

-- Copia literal de l1.sesion() con la puerta de acceso añadida (D-ACC-3).
create or replace function l1.sesion() returns l1.sesion
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion;
  v_sedes uuid[];
begin
  s.tenant := app.current_tenant_id();
  s.rol := app.current_rol();
  s.usuario := auth.uid();
  if s.tenant is null or s.rol is null or s.rol = 'superadmin' or s.usuario is null then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  -- El claim dura lo que el token: el rol se confirma contra la tabla, como en el libro.
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = s.usuario and r.tenant_id = s.tenant and r.rol = s.rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  -- Acceso escalonado: el dispositivo y el segundo factor que pide la política, comprobados ahora.
  perform acceso.exigir_sesion();
  s.sedes := coalesce(v_sedes, '{}');
  s.mfa := app.tiene_mfa();
  s.actor := ledger.seudonimo_autor(s.tenant, s.usuario);
  return s;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Señales y alta de dispositivos (internas)
-- ---------------------------------------------------------------------------------------------

-- Anota una señal y la ancla en el libro inalterable. Devuelve el número de la cadena de auditoría.
create function acceso.registrar_senal(p_tenant uuid, p_usuario uuid, p_actor uuid, p_tipo text, p_dispositivo uuid,
                                       p_detalle jsonb default '{}'::jsonb) returns bigint
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_seq bigint;
  w core.trabajador;
begin
  select * into w from core.trabajador t
   where t.tenant_id = p_tenant and t.user_id = p_usuario and t.estado <> 'baja' order by t.creado_en limit 1;
  v_seq := ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, coalesce(p_actor, p_usuario)),
    'acceso.' || p_tipo, 'acceso.senal', null,
    (coalesce(p_detalle, '{}'::jsonb) || jsonb_build_object('cuenta', ledger.seudonimo_autor(p_tenant, p_usuario),
                                                           'dispositivo', p_dispositivo))::text);
  insert into acceso.senal (tenant_id, usuario_id, worker_ref, sede_id, tipo, dispositivo_id, detalle, libro_seq)
  values (p_tenant, p_usuario, w.worker_ref, w.sede_id, p_tipo, p_dispositivo, coalesce(p_detalle, '{}'::jsonb), v_seq);
  return v_seq;
end
$$;

-- Bytes de una clave pública SPKI recibida en base64 o base64url.
create function acceso.de_base64(p text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select decode(q || repeat('=', (4 - length(q) % 4) % 4), 'base64') from (select translate(regexp_replace(p, '[[:space:]=]', '', 'g'), '-_', '+/') q) z $$;

-- Código corto que el dispositivo nuevo enseña para que el anterior lo apruebe. Seis caracteres del
-- alfabeto de los códigos de alta; se guarda solo su resumen y caduca con la solicitud.
create function acceso.codigo_corto() returns text
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  v_rnd bytea := extensions.gen_random_bytes(6);
  v_txt text := '';
  i int;
begin
  for i in 0 .. 5 loop
    v_txt := v_txt || substr(dispositivos.alfabeto(), (get_byte(v_rnd, i) & 31) + 1, 1);
  end loop;
  return v_txt;
end
$$;

create function acceso.hash_codigo_corto(p_solicitud uuid, p_codigo text) returns bytea
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('KANTEN-ACCESO-V1' || chr(10) || p_solicitud::text || chr(10) || upper(regexp_replace(coalesce(p_codigo, ''), '[-[:space:]]', '', 'g')), 'UTF8')) $$;

-- Revoca (por sustitución, por la persona o por un gestor). Idempotente.
create function acceso.revocar_interno(p_dispositivo uuid, p_motivo text, p_modo text, p_actor uuid, p_tipo_senal text,
                                       p_detalle jsonb default '{}'::jsonb) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d dispositivos.dispositivo;
begin
  select * into d from dispositivos.dispositivo x where x.id = p_dispositivo for update;
  if not found or d.estado = 'revocado' then
    return false;
  end if;
  update dispositivos.dispositivo
     set estado = 'revocado', revocado_en = clock_timestamp(), modo_revocacion = p_modo, motivo_revocacion = p_motivo
   where id = d.id;
  perform acceso.registrar_senal(d.tenant_id, d.usuario_id, p_actor, p_tipo_senal, d.id,
    p_detalle || jsonb_build_object('nombre', d.nombre, 'plataforma', d.plataforma, 'motivo', p_motivo, 'modo', p_modo));
  return true;
end
$$;

-- Da de alta el dispositivo de una solicitud y aplica el límite del perfil: si se supera, el más
-- antiguo pasa a revocado. Devuelve el dispositivo nuevo y los revocados.
create function acceso.activar_dispositivo(p_solicitud uuid, p_via text, p_con_codigo boolean, p_aprobador_dispositivo uuid,
                                           p_aprobador uuid, p_recuperacion uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  sol acceso.solicitud_dispositivo;
  r core.rol_usuario;
  d dispositivos.dispositivo;
  v_limite int;
  v_ids uuid[] := '{}';
  v_viejo uuid;
  v_previos int;
begin
  select * into sol from acceso.solicitud_dispositivo x where x.id = p_solicitud for update;
  if not found or sol.estado <> 'pendiente' then
    return jsonb_build_object('estado', coalesce(sol.estado, 'inexistente'));
  end if;
  select * into r from core.rol_usuario x where x.user_id = sol.usuario_id and x.tenant_id = sol.tenant_id;
  if not found then
    raise exception 'La cuenta ya no tiene rol en el cliente' using errcode = '42501';
  end if;
  select count(*) into v_previos from dispositivos.dispositivo x
   where x.usuario_id = sol.usuario_id and x.tipo = 'movil_personal' and x.estado = 'activo';
  insert into dispositivos.dispositivo (tenant_id, tipo, usuario_id, clave_publica, huella, nombre, plataforma, alta_en, ultimo_contacto_en)
  values (sol.tenant_id, 'movil_personal', sol.usuario_id, sol.clave_publica, sol.huella, sol.nombre, sol.plataforma, clock_timestamp(), clock_timestamp())
  returning * into d;
  update acceso.solicitud_dispositivo
     set estado = 'aprobada', resuelta_en = clock_timestamp(), via = p_via, con_codigo = p_con_codigo,
         aprobada_por_dispositivo = p_aprobador_dispositivo, aprobada_por = p_aprobador, dispositivo_id = d.id,
         recuperacion_id = p_recuperacion, codigo_hash = null
   where id = sol.id;
  perform acceso.registrar_senal(sol.tenant_id, sol.usuario_id, p_aprobador, case when v_previos = 0 then 'alta' else 'aprobacion' end, d.id,
    jsonb_build_object('nombre', d.nombre, 'plataforma', d.plataforma, 'via', p_via, 'con_codigo', p_con_codigo,
                       'cambio', v_previos > 0, 'solicitud', sol.id));
  -- Límite del perfil: el más antiguo se va, nunca el que acaba de entrar.
  v_limite := acceso.limite_de(sol.tenant_id, r.rol);
  loop
    select x.id into v_viejo from dispositivos.dispositivo x
     where x.usuario_id = sol.usuario_id and x.tipo = 'movil_personal' and x.estado = 'activo' and x.id <> d.id
     order by x.alta_en, x.id limit 1;
    exit when v_viejo is null or (select count(*) from dispositivos.dispositivo x
                                   where x.usuario_id = sol.usuario_id and x.tipo = 'movil_personal' and x.estado = 'activo') <= v_limite;
    perform acceso.revocar_interno(v_viejo, 'sustitucion', 'revocar', p_aprobador, 'sustitucion',
      jsonb_build_object('sustituido_por', d.id, 'limite', v_limite));
    v_ids := v_ids || v_viejo;
  end loop;
  return jsonb_build_object('estado', 'aprobada', 'dispositivo_id', d.id, 'revocados', to_jsonb(v_ids));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Funciones del servicio de acceso (solo las ejecuta el rol de servicio, desde la función de borde)
-- ---------------------------------------------------------------------------------------------

-- Presenta la clave del dispositivo en una sesión. La función de borde ya comprobó la firma del
-- dispositivo sobre la sesión y un valor de un solo uso (prueba de posesión de la clave privada).
create function api.acceso_vincular(p_usuario uuid, p_session uuid, p_spki text, p_nombre text, p_plataforma text,
                                    p_regenerar boolean default false) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_spki bytea;
  v_h bytea;
  r core.rol_usuario;
  a acceso.ajustes;
  d dispositivos.dispositivo;
  sol acceso.solicitud_dispositivo;
  rec altas.recuperacion;
  v_nombre text := coalesce(nullif(btrim(left(coalesce(p_nombre, ''), 60)), ''), 'Mi móvil');
  v_plat text := nullif(btrim(left(coalesce(p_plataforma, ''), 60)), '');
  v_activos int;
  v_pend int;
  v_cod text;
  v_res jsonb;
begin
  begin
    v_spki := acceso.de_base64(p_spki);
  exception when others then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'clave_publica_no_valida');
  end;
  if not dispositivos.spki_p256_valida(v_spki) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'clave_publica_no_valida');
  end if;
  v_h := sha256(v_spki);
  select * into r from core.rol_usuario x where x.user_id = p_usuario;
  if not found then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol');
  end if;
  if r.rol = 'superadmin' then
    return jsonb_build_object('estado', 'no_aplica');
  end if;
  a := acceso.ajustes_de(r.tenant_id);
  if a.vinculacion = 'apagada' then
    return jsonb_build_object('estado', 'apagada');
  end if;
  -- Limpieza: solicitudes caducadas y vínculos de sesiones viejas.
  update acceso.solicitud_dispositivo set estado = 'caducada', resuelta_en = clock_timestamp(), codigo_hash = null
   where usuario_id = p_usuario and estado = 'pendiente' and caduca_en <= clock_timestamp();
  delete from acceso.vinculo_sesion where vinculada_en < now() - interval '30 days';

  select * into d from dispositivos.dispositivo x where x.huella = v_h;
  if found then
    if d.tenant_id <> r.tenant_id or (d.tipo = 'movil_personal' and d.usuario_id is distinct from p_usuario) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'dispositivo_de_otra_cuenta');
    end if;
    if d.estado = 'revocado' then
      perform acceso.registrar_senal(r.tenant_id, p_usuario, p_usuario, 'intento_revocado', d.id,
        jsonb_build_object('nombre', d.nombre, 'plataforma', d.plataforma));
      return jsonb_build_object('estado', 'revocado');
    end if;
    insert into acceso.vinculo_sesion (session_id, tenant_id, usuario_id, dispositivo_id)
    values (p_session, d.tenant_id, p_usuario, d.id)
    on conflict (session_id) do update set dispositivo_id = excluded.dispositivo_id, vinculada_en = clock_timestamp()
      where acceso.vinculo_sesion.usuario_id = excluded.usuario_id;
    update dispositivos.dispositivo set ultimo_contacto_en = clock_timestamp() where id = d.id;
    return jsonb_build_object('estado', 'vinculada', 'dispositivo_id', d.id, 'nombre', d.nombre);
  end if;

  -- Clave desconocida para el cliente.
  select count(*) into v_activos from dispositivos.dispositivo x
   where x.usuario_id = p_usuario and x.tipo = 'movil_personal' and x.estado = 'activo';
  select * into sol from acceso.solicitud_dispositivo x where x.usuario_id = p_usuario and x.huella = v_h and x.estado = 'pendiente' for update;
  if not found then
    select count(*) into v_pend from acceso.solicitud_dispositivo x where x.usuario_id = p_usuario and x.estado = 'pendiente';
    if v_pend >= 5 then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'demasiadas_solicitudes');
    end if;
    insert into acceso.solicitud_dispositivo (tenant_id, usuario_id, clave_publica, huella, nombre, plataforma, caduca_en)
    values (r.tenant_id, p_usuario, v_spki, v_h, v_nombre, v_plat, clock_timestamp() + interval '24 hours')
    returning * into sol;
    -- Primer dispositivo de la cuenta: no hay a quién pedir aprobación; la persona acaba de autenticarse.
    if v_activos = 0 then
      v_res := acceso.activar_dispositivo(sol.id, 'primer_acceso', false, null, p_usuario);
    else
      -- Código de recuperación canjeado hace poco por esta cuenta y aún sin usar en un dispositivo.
      select * into rec from altas.recuperacion x
       where x.user_id = p_usuario and x.tenant_id = r.tenant_id and x.usada_en is not null and x.usada_en > now() - interval '2 hours'
         and x.revocada_en is null and not exists (select 1 from acceso.solicitud_dispositivo y where y.recuperacion_id = x.id)
       order by x.usada_en desc limit 1;
      if found then
        v_res := acceso.activar_dispositivo(sol.id, 'recuperacion', true, null, p_usuario, rec.id);
      else
        v_cod := acceso.codigo_corto();
        update acceso.solicitud_dispositivo set codigo_hash = acceso.hash_codigo_corto(sol.id, v_cod) where id = sol.id;
        perform acceso.registrar_senal(r.tenant_id, p_usuario, p_usuario, 'solicitud', null,
          jsonb_build_object('nombre', v_nombre, 'plataforma', v_plat, 'solicitud', sol.id));
        return jsonb_build_object('estado', 'pendiente', 'solicitud_id', sol.id, 'codigo', v_cod, 'caduca_en', sol.caduca_en);
      end if;
    end if;
    select * into d from dispositivos.dispositivo x where x.id = (v_res ->> 'dispositivo_id')::uuid;
    insert into acceso.vinculo_sesion (session_id, tenant_id, usuario_id, dispositivo_id)
    values (p_session, d.tenant_id, p_usuario, d.id)
    on conflict (session_id) do update set dispositivo_id = excluded.dispositivo_id, vinculada_en = clock_timestamp()
      where acceso.vinculo_sesion.usuario_id = excluded.usuario_id;
    return jsonb_build_object('estado', 'vinculada', 'dispositivo_id', d.id, 'nombre', d.nombre, 'primer_acceso', v_activos = 0);
  end if;

  -- Ya había una solicitud pendiente de esta clave: se devuelve su estado (y un código nuevo si se pide).
  if p_regenerar or sol.codigo_hash is null then
    v_cod := acceso.codigo_corto();
    update acceso.solicitud_dispositivo set codigo_hash = acceso.hash_codigo_corto(sol.id, v_cod), intentos_fallidos = 0 where id = sol.id;
    return jsonb_build_object('estado', 'pendiente', 'solicitud_id', sol.id, 'codigo', v_cod, 'caduca_en', sol.caduca_en);
  end if;
  return jsonb_build_object('estado', 'pendiente', 'solicitud_id', sol.id, 'caduca_en', sol.caduca_en);
end
$$;

-- Canje de un código de un solo uso emitido por un gestor (reutiliza el alta por código de 1.3).
create function api.acceso_canjear_codigo(p_usuario uuid, p_session uuid, p_codigo text, p_spki text, p_nombre text,
                                          p_plataforma text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_spki bytea;
  v_res jsonb;
  d dispositivos.dispositivo;
  r core.rol_usuario;
  sol acceso.solicitud_dispositivo;
  v_previos int;
  v_limite int;
  v_viejo uuid;
  v_ids uuid[] := '{}';
  v_nombre text := coalesce(nullif(btrim(left(coalesce(p_nombre, ''), 60)), ''), 'Mi móvil');
begin
  begin
    v_spki := acceso.de_base64(p_spki);
  exception when others then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'clave_publica_no_valida');
  end;
  select * into r from core.rol_usuario x where x.user_id = p_usuario;
  if not found then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol');
  end if;
  select count(*) into v_previos from dispositivos.dispositivo x
   where x.usuario_id = p_usuario and x.tipo = 'movil_personal' and x.estado = 'activo';
  v_res := dispositivos.borde_canjear_alta(p_codigo, v_spki, p_usuario);
  if v_res ->> 'estado' <> 'registrado' then
    return v_res;
  end if;
  select * into d from dispositivos.dispositivo x where x.id = (v_res ->> 'dispositivo_id')::uuid;
  update dispositivos.dispositivo set nombre = v_nombre, plataforma = nullif(btrim(left(coalesce(p_plataforma, ''), 60)), ''),
         alta_en = clock_timestamp(), ultimo_contacto_en = clock_timestamp() where id = d.id;
  -- Si la clave tenía una solicitud pendiente, queda aprobada por el código del gestor.
  update acceso.solicitud_dispositivo
     set estado = 'aprobada', resuelta_en = clock_timestamp(), via = 'codigo_gestor', con_codigo = true, dispositivo_id = d.id, codigo_hash = null
   where usuario_id = p_usuario and huella = d.huella and estado = 'pendiente';
  perform acceso.registrar_senal(d.tenant_id, p_usuario, p_usuario, case when v_previos = 0 then 'alta' else 'aprobacion' end, d.id,
    jsonb_build_object('nombre', v_nombre, 'via', 'codigo_gestor', 'con_codigo', true, 'cambio', v_previos > 0));
  v_limite := acceso.limite_de(d.tenant_id, r.rol);
  loop
    select x.id into v_viejo from dispositivos.dispositivo x
     where x.usuario_id = p_usuario and x.tipo = 'movil_personal' and x.estado = 'activo' and x.id <> d.id
     order by x.alta_en, x.id limit 1;
    exit when v_viejo is null or (select count(*) from dispositivos.dispositivo x
                                   where x.usuario_id = p_usuario and x.tipo = 'movil_personal' and x.estado = 'activo') <= v_limite;
    perform acceso.revocar_interno(v_viejo, 'sustitucion', 'revocar', p_usuario, 'sustitucion',
      jsonb_build_object('sustituido_por', d.id, 'limite', v_limite));
    v_ids := v_ids || v_viejo;
  end loop;
  insert into acceso.vinculo_sesion (session_id, tenant_id, usuario_id, dispositivo_id)
  values (p_session, d.tenant_id, p_usuario, d.id)
  on conflict (session_id) do update set dispositivo_id = excluded.dispositivo_id, vinculada_en = clock_timestamp()
    where acceso.vinculo_sesion.usuario_id = excluded.usuario_id;
  return jsonb_build_object('estado', 'vinculada', 'dispositivo_id', d.id, 'nombre', v_nombre, 'revocados', to_jsonb(v_ids));
end
$$;

-- Llave del teléfono para el acceso (funciones de la función de borde).
create function api.acceso_llave_contexto(p_usuario uuid, p_tipo text, p_session uuid default null, p_aal2 boolean default false) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r core.rol_usuario;
  v_id uuid;
  v_ch text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=' || chr(10), '-_');
begin
  if p_tipo not in ('registro', 'autenticacion') then
    raise exception 'Tipo no válido' using errcode = '22023';
  end if;
  select * into r from core.rol_usuario x where x.user_id = p_usuario;
  if not found then
    raise exception 'La cuenta no tiene rol en ningún cliente' using errcode = '42501';
  end if;
  -- Dar de alta una llave es dar de alta un segundo factor: solo desde un dispositivo vinculado y aprobado, o
  -- desde una sesión que ya tiene segundo factor. Con la contraseña sola, desde un móvil nuevo, no (D-ACC-4).
  if p_tipo = 'registro' and not coalesce(p_aal2, false)
     and not exists (select 1 from acceso.vinculo_sesion v join dispositivos.dispositivo d on d.tenant_id = v.tenant_id and d.id = v.dispositivo_id and d.estado = 'activo'
                      where v.session_id = p_session and v.usuario_id = p_usuario)
     and not exists (select 1 from acceso.verificacion_sesion v join acceso.llave k on k.tenant_id = v.tenant_id and k.id = v.llave_id and k.revocada_en is null
                      where v.session_id = p_session and v.usuario_id = p_usuario and v.uv) then
    raise exception 'Para dar de alta una llave hace falta un dispositivo vinculado o un segundo factor ya comprobado' using errcode = '42501';
  end if;
  delete from acceso.llave_reto where caduca_en < clock_timestamp() - interval '1 hour';
  insert into acceso.llave_reto (tenant_id, usuario_id, tipo, challenge, caduca_en)
  values (r.tenant_id, p_usuario, p_tipo, v_ch, clock_timestamp() + interval '5 minutes') returning id into v_id;
  return jsonb_build_object('reto_id', v_id, 'challenge', v_ch, 'usuario_ref', ledger.seudonimo_autor(r.tenant_id, p_usuario, true),
    'credenciales', coalesce((select jsonb_agg(jsonb_build_object('id', k.credential_id, 'transportes', k.transportes))
                               from acceso.llave k where k.usuario_id = p_usuario and k.revocada_en is null), '[]'::jsonb));
end
$$;

create function api.acceso_llave_reto_consumir(p_reto uuid, p_usuario uuid, p_tipo text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r acceso.llave_reto;
begin
  update acceso.llave_reto set usado = true
   where id = p_reto and usuario_id = p_usuario and tipo = p_tipo and not usado and caduca_en > clock_timestamp()
  returning * into r;
  if not found then
    raise exception 'Reto desconocido, usado o caducado' using errcode = '22023';
  end if;
  return r.challenge;
end
$$;

create function api.acceso_llave_guardar(p_usuario uuid, p_credential_id text, p_clave_publica text, p_contador bigint,
                                         p_transportes text[], p_nombre text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r core.rol_usuario;
  v_id uuid;
begin
  select * into r from core.rol_usuario x where x.user_id = p_usuario;
  if not found then
    raise exception 'La cuenta no tiene rol en ningún cliente' using errcode = '42501';
  end if;
  insert into acceso.llave (tenant_id, usuario_id, credential_id, clave_publica, contador, transportes, nombre)
  values (r.tenant_id, p_usuario, p_credential_id, p_clave_publica, coalesce(p_contador, 0), coalesce(p_transportes, '{}'),
          coalesce(nullif(btrim(left(coalesce(p_nombre, ''), 60)), ''), 'Mi teléfono'))
  returning id into v_id;
  perform ledger.registrar_auditoria(r.tenant_id, ledger.seudonimo_autor(r.tenant_id, p_usuario), 'acceso.alta_llave',
    'acceso.llave:' || v_id, null, null);
  return v_id;
end
$$;

create function api.acceso_llave_credencial(p_usuario uuid, p_credential_id text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  k acceso.llave;
begin
  select * into k from acceso.llave x where x.credential_id = p_credential_id and x.usuario_id = p_usuario and x.revocada_en is null;
  if not found then
    raise exception 'Llave desconocida o revocada' using errcode = '42501';
  end if;
  return jsonb_build_object('llave_id', k.id, 'credential_id', k.credential_id, 'clave_publica', k.clave_publica,
                            'contador', k.contador, 'transportes', k.transportes);
end
$$;

-- La llave se ha comprobado en esta sesión: es su segundo factor (y la confirmación reciente).
create function api.acceso_llave_verificada(p_usuario uuid, p_session uuid, p_llave uuid, p_contador bigint, p_uv boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  k acceso.llave;
begin
  select * into k from acceso.llave x where x.id = p_llave and x.usuario_id = p_usuario and x.revocada_en is null;
  if not found then
    raise exception 'Llave desconocida o revocada' using errcode = '42501';
  end if;
  update acceso.llave set contador = greatest(contador, coalesce(p_contador, 0)), ultimo_uso = clock_timestamp() where id = k.id;
  insert into acceso.verificacion_sesion (session_id, metodo, tenant_id, usuario_id, llave_id, uv)
  values (p_session, 'llave', k.tenant_id, p_usuario, k.id, coalesce(p_uv, false))
  on conflict (session_id, metodo) do update
    set llave_id = excluded.llave_id, uv = excluded.uv, verificada_en = clock_timestamp()
    where acceso.verificacion_sesion.usuario_id = excluded.usuario_id;
  return jsonb_build_object('verificada', true, 'uv', coalesce(p_uv, false));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. API de la persona
-- ---------------------------------------------------------------------------------------------

-- Estado de acceso de la sesión. Funciona aunque el token no lleve tenant ni rol: es lo que la
-- pantalla de acceso consulta para saber qué falta.
create function api.mi_acceso() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_u uuid := auth.uid();
  e jsonb;
  v_tenant uuid;
  a acceso.ajustes;
  sol acceso.solicitud_dispositivo;
  d dispositivos.dispositivo;
begin
  if v_u is null then
    raise exception 'Sin sesión' using errcode = '42501';
  end if;
  e := acceso.evaluar(v_u, app.claims());
  v_tenant := nullif(e ->> 'tenant_id', '')::uuid;
  if v_tenant is null then
    return jsonb_build_object('estado', 'sin_rol');
  end if;
  a := acceso.ajustes_de(v_tenant);
  if (e ->> 'dispositivo_id') is not null then
    select * into d from dispositivos.dispositivo x where x.id = (e ->> 'dispositivo_id')::uuid;
  end if;
  select * into sol from acceso.solicitud_dispositivo x
   where x.usuario_id = v_u and x.estado = 'pendiente' and x.caduca_en > clock_timestamp() order by x.creada_en desc limit 1;
  return jsonb_build_object(
    'estado', case when coalesce((e ->> 'cumple')::boolean, true) then 'listo'
                   when e ->> 'falta' = 'dispositivo' then 'dispositivo' else 'segundo_factor' end,
    'modo', e ->> 'modo', 'rol', e ->> 'rol', 'tenant_id', v_tenant,
    'nivel_requerido', (e ->> 'nivel_requerido')::int, 'nivel_suelo', (e ->> 'nivel_suelo')::int, 'nivel_actual', (e ->> 'nivel_actual')::int,
    'nivel_exigido', greatest((e ->> 'nivel_requerido')::int, (e ->> 'nivel_suelo')::int),
    'factores', jsonb_build_object('dispositivo', (e ->> 'dispositivo_id') is not null,
                                   'llave', (e ->> 'llave')::boolean, 'totp', (e ->> 'totp')::boolean),
    'llave_registrada', exists (select 1 from acceso.llave k where k.usuario_id = v_u and k.revocada_en is null),
    'reauth_minutos', a.reauth_minutos,
    'dispositivo', case when d.id is null then null else jsonb_build_object('id', d.id, 'nombre', d.nombre, 'tipo', d.tipo) end,
    'solicitud', case when sol.id is null then null
                      else jsonb_build_object('id', sol.id, 'nombre', sol.nombre, 'creada_en', sol.creada_en, 'caduca_en', sol.caduca_en) end,
    'hay_dispositivos', exists (select 1 from dispositivos.dispositivo x where x.usuario_id = v_u and x.tipo = 'movil_personal' and x.estado = 'activo'));
end
$$;

-- Mis dispositivos, mis llaves y lo que espera mi aprobación.
create function api.mis_dispositivos() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  f acceso.factores := acceso.factores_de(s.usuario, acceso.sesion_id(), app.claims());
begin
  update acceso.solicitud_dispositivo set estado = 'caducada', resuelta_en = clock_timestamp(), codigo_hash = null
   where tenant_id = s.tenant and usuario_id = s.usuario and estado = 'pendiente' and caduca_en <= clock_timestamp();
  return jsonb_build_object(
    'actual', f.dispositivo_id,
    'limite', acceso.limite_de(s.tenant, s.rol),
    'modo', (acceso.ajustes_de(s.tenant)).vinculacion,
    'dispositivos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', d.id, 'nombre', d.nombre, 'plataforma', d.plataforma, 'tipo', d.tipo, 'estado', d.estado, 'alta_en', d.alta_en,
        'ultimo_contacto_en', d.ultimo_contacto_en, 'revocado_en', d.revocado_en, 'motivo', d.motivo_revocacion,
        'actual', d.id = f.dispositivo_id) order by d.alta_en)
        from dispositivos.dispositivo d where d.tenant_id = s.tenant and d.usuario_id = s.usuario), '[]'::jsonb),
    'solicitudes', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'plataforma', x.plataforma,
        'creada_en', x.creada_en, 'caduca_en', x.caduca_en, 'con_codigo', x.codigo_hash is not null) order by x.creada_en)
        from acceso.solicitud_dispositivo x where x.tenant_id = s.tenant and x.usuario_id = s.usuario and x.estado = 'pendiente'), '[]'::jsonb),
    'llaves', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nombre', k.nombre, 'creada_en', k.creada_en,
        'ultimo_uso', k.ultimo_uso, 'revocada_en', k.revocada_en) order by k.creada_en)
        from acceso.llave k where k.tenant_id = s.tenant and k.usuario_id = s.usuario), '[]'::jsonb));
end
$$;

create function api.renombrar_dispositivo(p_dispositivo uuid, p_nombre text) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  if p_nombre is null or length(btrim(p_nombre)) not between 1 and 60 then
    raise exception 'El nombre tiene de 1 a 60 caracteres' using errcode = '22023';
  end if;
  update dispositivos.dispositivo set nombre = btrim(p_nombre)
   where id = p_dispositivo and tenant_id = s.tenant and usuario_id = s.usuario and estado = 'activo';
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;

-- Aprueba un dispositivo nuevo. La cuenta propia lo hace desde un dispositivo ya vinculado, con el
-- código corto que enseña el nuevo o confirmando en pantalla. Un gestor (administrador o supervisor de
-- la sede) lo hace con segundo factor reciente.
create function api.aprobar_dispositivo(p_solicitud uuid, p_codigo text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  sol acceso.solicitud_dispositivo;
  f acceso.factores;
  v_ok boolean;
  v_res jsonb;
begin
  select * into sol from acceso.solicitud_dispositivo x where x.id = p_solicitud and x.tenant_id = s.tenant for update;
  if not found then
    raise exception 'La solicitud no existe' using errcode = '42501';
  end if;
  if sol.estado = 'pendiente' and sol.caduca_en <= clock_timestamp() then
    update acceso.solicitud_dispositivo set estado = 'caducada', resuelta_en = clock_timestamp(), codigo_hash = null where id = sol.id;
    return jsonb_build_object('estado', 'caducada');
  end if;
  if sol.estado <> 'pendiente' then
    return jsonb_build_object('estado', sol.estado);
  end if;
  if sol.usuario_id = s.usuario then
    f := acceso.factores_de(s.usuario, acceso.sesion_id(), app.claims());
    if f.dispositivo_id is null then
      raise exception 'Solo un dispositivo ya vinculado puede aprobar uno nuevo' using errcode = '42501';
    end if;
    if p_codigo is not null and btrim(p_codigo) <> '' then
      if sol.intentos_fallidos >= 5 then
        raise exception 'Demasiados intentos con este código: el dispositivo nuevo debe pedir uno nuevo' using errcode = '42501';
      end if;
      v_ok := sol.codigo_hash is not null and sol.codigo_hash = acceso.hash_codigo_corto(sol.id, p_codigo);
      if not v_ok then
        update acceso.solicitud_dispositivo set intentos_fallidos = intentos_fallidos + 1 where id = sol.id;
        return jsonb_build_object('estado', 'codigo_incorrecto', 'intentos_restantes', greatest(0, 4 - sol.intentos_fallidos));
      end if;
    end if;
    v_res := acceso.activar_dispositivo(sol.id, 'dispositivo_anterior', p_codigo is not null and btrim(p_codigo) <> '', f.dispositivo_id, s.usuario);
  else
    perform l1.exigir_gestion(s);
    if s.rol = 'supervisor' and not exists (
         select 1 from core.trabajador t where t.tenant_id = s.tenant and t.user_id = sol.usuario_id and t.sede_id = any (s.sedes)) then
      raise exception 'La persona está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
    perform acceso.exigir_reciente('aprobar_dispositivo_ajeno');
    v_res := acceso.activar_dispositivo(sol.id, 'gestor', false, null, s.usuario);
  end if;
  return v_res;
end
$$;

create function api.rechazar_dispositivo(p_solicitud uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  sol acceso.solicitud_dispositivo;
begin
  select * into sol from acceso.solicitud_dispositivo x where x.id = p_solicitud and x.tenant_id = s.tenant for update;
  if not found then
    raise exception 'La solicitud no existe' using errcode = '42501';
  end if;
  if sol.estado <> 'pendiente' then
    return jsonb_build_object('estado', sol.estado);
  end if;
  if sol.usuario_id <> s.usuario then
    perform l1.exigir_gestion(s);
    if s.rol = 'supervisor' and not exists (
         select 1 from core.trabajador t where t.tenant_id = s.tenant and t.user_id = sol.usuario_id and t.sede_id = any (s.sedes)) then
      raise exception 'La persona está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
    perform acceso.exigir_reciente('aprobar_dispositivo_ajeno');
  end if;
  update acceso.solicitud_dispositivo set estado = 'rechazada', resuelta_en = clock_timestamp(), codigo_hash = null where id = sol.id;
  perform acceso.registrar_senal(s.tenant, sol.usuario_id, s.usuario, 'rechazo', null,
    jsonb_build_object('nombre', sol.nombre, 'plataforma', sol.plataforma, 'solicitud', sol.id));
  return jsonb_build_object('estado', 'rechazada');
end
$$;

-- Revoca un dispositivo. El propio, sin más; el de otra persona, un administrador o el supervisor de su
-- sede con segundo factor reciente (D-ACC-5).
create function api.revocar_dispositivo_persona(p_dispositivo uuid, p_motivo text default 'otro', p_borrar boolean default false) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  d dispositivos.dispositivo;
begin
  if p_motivo is null or p_motivo not in ('perdida', 'robo', 'baja_trabajador', 'sustitucion', 'compromiso', 'otro') then
    raise exception 'Motivo de revocación no válido' using errcode = '22023';
  end if;
  select * into d from dispositivos.dispositivo x where x.id = p_dispositivo and x.tenant_id = s.tenant;
  if not found or d.tipo <> 'movil_personal' then
    raise exception 'Sin permiso sobre ese dispositivo' using errcode = '42501';
  end if;
  if d.usuario_id is distinct from s.usuario then
    perform l1.exigir_gestion(s);
    if s.rol = 'supervisor' and not exists (
         select 1 from core.trabajador t where t.tenant_id = s.tenant and t.user_id = d.usuario_id and t.sede_id = any (s.sedes)) then
      raise exception 'Sin permiso sobre ese dispositivo' using errcode = '42501';
    end if;
    perform acceso.exigir_reciente('revocar_dispositivo_ajeno');
  end if;
  return acceso.revocar_interno(d.id, p_motivo, case when p_borrar then 'revocar_y_borrar' else 'revocar' end, s.usuario, 'revocacion',
    jsonb_build_object('por_gestor', d.usuario_id is distinct from s.usuario));
end
$$;

create function api.mis_llaves() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nombre', k.nombre, 'creada_en', k.creada_en,
            'ultimo_uso', k.ultimo_uso, 'revocada_en', k.revocada_en) order by k.creada_en)
     from acceso.llave k where k.tenant_id = s.tenant and k.usuario_id = s.usuario), '[]'::jsonb);
end
$$;

create function api.revocar_llave_acceso(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  update acceso.llave set revocada_en = clock_timestamp()
   where id = p_id and tenant_id = s.tenant and usuario_id = s.usuario and revocada_en is null;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. API de gestión (administrador y supervisor)
-- ---------------------------------------------------------------------------------------------

create function api.acceso_config() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a acceso.ajustes;
begin
  perform l1.exigir_admin_mfa(s);
  a := acceso.ajustes_de(s.tenant);
  return jsonb_build_object(
    'ajustes', jsonb_build_object('vinculacion', a.vinculacion, 'limite_operario', a.limite_operario,
      'limite_supervisor', a.limite_supervisor, 'limite_dispatcher', a.limite_dispatcher, 'limite_admin', a.limite_admin,
      'qr_no_vinculado', a.qr_no_vinculado, 'reauth_minutos', a.reauth_minutos,
      'guardados', exists (select 1 from acceso.ajustes x where x.tenant_id = s.tenant)),
    'politicas', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'rol', p.rol, 'sede_id', p.sede_id,
        'servicio_id', p.servicio_id, 'nivel_minimo', p.nivel_minimo) order by p.rol, p.sede_id nulls first, p.servicio_id nulls first)
        from acceso.politica p where p.tenant_id = s.tenant), '[]'::jsonb),
    'suelo', jsonb_build_object('admin_tenant', 2),
    'personas_sin_llave', (select count(*) from core.rol_usuario r where r.tenant_id = s.tenant and r.rol <> 'superadmin'
        and not exists (select 1 from acceso.llave k where k.usuario_id = r.user_id and k.revocada_en is null)),
    'servicios', case when to_regclass('act.servicio') is null then '[]'::jsonb
        else coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'nombre', v.nombre) order by v.nombre)
                         from act.servicio v where v.tenant_id = s.tenant and v.activo), '[]'::jsonb) end);
end
$$;

-- Ajustes del cliente. Cambiar la política exige segundo factor reciente (D-ACC-5) y no se puede
-- dejar a nadie fuera: pasar a «exigir» pide que la sesión de quien lo hace ya esté vinculada.
create function api.guardar_acceso_ajustes(p jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a acceso.ajustes;
  f acceso.factores := acceso.factores_de(s.usuario, acceso.sesion_id(), app.claims());
  v_modo text;
  v_k text;
begin
  perform l1.exigir_admin_mfa(s);
  perform acceso.exigir_reciente('cambiar_politica_acceso');
  if jsonb_typeof(p) is distinct from 'object' then
    raise exception 'Ajustes no válidos' using errcode = '22023';
  end if;
  for v_k in select jsonb_object_keys(p) loop
    if v_k not in ('vinculacion', 'limite_operario', 'limite_supervisor', 'limite_dispatcher', 'limite_admin', 'qr_no_vinculado', 'reauth_minutos') then
      raise exception 'Ajuste desconocido: %', v_k using errcode = '22023';
    end if;
  end loop;
  a := acceso.ajustes_de(s.tenant);
  v_modo := coalesce(p ->> 'vinculacion', a.vinculacion);
  if v_modo = 'exigir' and a.vinculacion <> 'exigir' and f.dispositivo_id is null and acceso.sesion_id() is not null then
    raise exception 'Antes de exigir la vinculación, vincula este dispositivo para no quedarte fuera' using errcode = '22023';
  end if;
  insert into acceso.ajustes (tenant_id, vinculacion, limite_operario, limite_supervisor, limite_dispatcher, limite_admin, qr_no_vinculado, reauth_minutos)
  values (s.tenant, v_modo,
          coalesce((p ->> 'limite_operario')::int, a.limite_operario), coalesce((p ->> 'limite_supervisor')::int, a.limite_supervisor),
          coalesce((p ->> 'limite_dispatcher')::int, a.limite_dispatcher), coalesce((p ->> 'limite_admin')::int, a.limite_admin),
          coalesce(p ->> 'qr_no_vinculado', a.qr_no_vinculado), coalesce((p ->> 'reauth_minutos')::int, a.reauth_minutos))
  on conflict (tenant_id) do update set
    vinculacion = excluded.vinculacion, limite_operario = excluded.limite_operario, limite_supervisor = excluded.limite_supervisor,
    limite_dispatcher = excluded.limite_dispatcher, limite_admin = excluded.limite_admin, qr_no_vinculado = excluded.qr_no_vinculado,
    reauth_minutos = excluded.reauth_minutos, actualizado_en = now();
  return api.acceso_config();
end
$$;

create function api.guardar_politica_acceso(p_rol text, p_nivel int, p_sede uuid default null, p_servicio uuid default null) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_rol core.rol;
  v_id uuid;
  v_actual smallint;
begin
  perform l1.exigir_admin_mfa(s);
  perform acceso.exigir_reciente('cambiar_politica_acceso');
  if p_rol is null or p_rol not in ('operario', 'supervisor', 'dispatcher', 'admin_tenant') then
    raise exception 'Rol no válido' using errcode = '22023';
  end if;
  v_rol := p_rol::core.rol;
  if p_nivel is null or p_nivel not between 1 and 4 then
    raise exception 'El nivel va de 1 a 4' using errcode = '22023';
  end if;
  if v_rol = 'admin_tenant' and p_nivel < 2 then
    raise exception 'El administrador del cliente siempre tiene segundo factor: el nivel mínimo es 2' using errcode = '22023';
  end if;
  if p_sede is not null and p_servicio is not null then
    raise exception 'Una fila es de una sede o de un servicio, no de los dos' using errcode = '22023';
  end if;
  if p_sede is not null and not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_servicio is not null and not exists (select 1 from act.servicio x where x.tenant_id = s.tenant and x.id = p_servicio) then
    raise exception 'El servicio no pertenece al cliente' using errcode = '42501';
  end if;
  -- Quien cambia la política no se deja fuera: no puede exigir a su propio rol más de lo que él alcanza.
  v_actual := (acceso.evaluar(s.usuario, app.claims()) ->> 'nivel_actual')::smallint;
  if v_rol = s.rol and acceso.sesion_id() is not null and p_nivel > v_actual then
    raise exception 'Con este acceso solo alcanzas el nivel %: no puedes exigir más a tu propio perfil', v_actual using errcode = '22023';
  end if;
  insert into acceso.politica (tenant_id, rol, sede_id, servicio_id, nivel_minimo)
  values (s.tenant, v_rol, p_sede, p_servicio, p_nivel)
  on conflict (tenant_id, rol, coalesce(sede_id, '00000000-0000-0000-0000-000000000000'::uuid),
               coalesce(servicio_id, '00000000-0000-0000-0000-000000000000'::uuid))
  do update set nivel_minimo = excluded.nivel_minimo, actualizado_en = now()
  returning id into v_id;
  return v_id;
end
$$;

create function api.borrar_politica_acceso(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  perform l1.exigir_admin_mfa(s);
  perform acceso.exigir_reciente('cambiar_politica_acceso');
  delete from acceso.politica where id = p_id and tenant_id = s.tenant;
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;

-- Personas con sus dispositivos y solicitudes, para el administrador (todas) y el supervisor (las de sus sedes).
create function api.dispositivos_empresa(p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_gestion(s);
  update acceso.solicitud_dispositivo set estado = 'caducada', resuelta_en = clock_timestamp(), codigo_hash = null
   where tenant_id = s.tenant and estado = 'pendiente' and caduca_en <= clock_timestamp();
  return coalesce((
    select jsonb_agg(j.fila order by j.nombre)
      from (
        select coalesce(core.nombre_de(w.id), case r.rol when 'admin_tenant' then 'Administración' when 'supervisor' then 'Supervisión'
                                                          when 'dispatcher' then 'Dispatcher' else 'Cuenta sin ficha' end) as nombre,
               jsonb_build_object(
                 'usuario_id', r.user_id, 'rol', r.rol, 'worker_ref', w.worker_ref, 'sede_id', w.sede_id,
                 'nombre', coalesce(core.nombre_de(w.id), case r.rol when 'admin_tenant' then 'Administración' when 'supervisor' then 'Supervisión'
                                                          when 'dispatcher' then 'Dispatcher' else 'Cuenta sin ficha' end),
                 'limite', acceso.limite_de(s.tenant, r.rol),
                 'llaves', (select count(*) from acceso.llave k where k.usuario_id = r.user_id and k.revocada_en is null),
                 'dispositivos', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'nombre', d.nombre, 'plataforma', d.plataforma,
                       'estado', d.estado, 'alta_en', d.alta_en, 'ultimo_contacto_en', d.ultimo_contacto_en, 'revocado_en', d.revocado_en,
                       'motivo', d.motivo_revocacion) order by d.alta_en)
                    from dispositivos.dispositivo d where d.tenant_id = s.tenant and d.usuario_id = r.user_id and d.tipo = 'movil_personal'), '[]'::jsonb),
                 'solicitudes', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'plataforma', x.plataforma,
                       'creada_en', x.creada_en, 'caduca_en', x.caduca_en) order by x.creada_en)
                    from acceso.solicitud_dispositivo x where x.tenant_id = s.tenant and x.usuario_id = r.user_id and x.estado = 'pendiente'), '[]'::jsonb)
               ) as fila
          from core.rol_usuario r
          left join lateral (select t.* from core.trabajador t where t.tenant_id = r.tenant_id and t.user_id = r.user_id
                              and t.estado <> 'baja' order by t.creado_en limit 1) w on true
         where r.tenant_id = s.tenant and r.rol <> 'superadmin'
           and (s.rol = 'admin_tenant' or w.sede_id = any (s.sedes))
           and (p_sede is null or w.sede_id = p_sede)
      ) j), '[]'::jsonb);
end
$$;

create function api.senales_dispositivo(p_limite int default 100, p_sede uuid default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_gestion(s);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', x.id, 'tipo', x.tipo, 'creada_en', x.creada_en, 'sede_id', x.sede_id, 'libro_seq', x.libro_seq,
             'persona', coalesce((select core.nombre_de(t.id) from core.trabajador t where t.tenant_id = x.tenant_id and t.worker_ref = x.worker_ref),
                                 'Cuenta de gestión'),
             'dispositivo', x.detalle ->> 'nombre', 'plataforma', x.detalle ->> 'plataforma', 'via', x.detalle ->> 'via',
             'cambio', coalesce((x.detalle ->> 'cambio')::boolean, false), 'detalle', x.detalle) order by x.creada_en desc)
      from (select * from acceso.senal z where z.tenant_id = s.tenant
               and (s.rol = 'admin_tenant' or z.sede_id = any (s.sedes))
               and (p_sede is null or z.sede_id = p_sede)
             order by z.creada_en desc limit least(greatest(coalesce(p_limite, 100), 1), 500)) x), '[]'::jsonb);
end
$$;

-- Código de un solo uso para vincular el dispositivo de otra persona (reutiliza codigo_alta de 1.3).
create function api.emitir_codigo_dispositivo(p_usuario uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_alf text := dispositivos.alfabeto();
  v_rnd bytea;
  v_txt text;
  v_sel text;
  v_ver text;
  v_id uuid;
  v_sede uuid;
  v_cad timestamptz := now() + interval '15 minutes';
  v_intento int := 0;
  i int;
begin
  perform l1.exigir_gestion(s);
  if not exists (select 1 from core.rol_usuario r where r.user_id = p_usuario and r.tenant_id = s.tenant and r.rol <> 'superadmin') then
    raise exception 'La cuenta no tiene rol en el cliente' using errcode = '42501';
  end if;
  select t.sede_id into v_sede from core.trabajador t where t.tenant_id = s.tenant and t.user_id = p_usuario and t.estado <> 'baja'
   order by t.creado_en limit 1;
  if s.rol = 'supervisor' and (v_sede is null or not v_sede = any (s.sedes)) then
    raise exception 'La persona está fuera del ámbito del supervisor' using errcode = '42501';
  end if;
  perform acceso.exigir_reciente('aprobar_dispositivo_ajeno');
  loop
    v_intento := v_intento + 1;
    v_rnd := extensions.gen_random_bytes(16);
    v_txt := '';
    for i in 0 .. 15 loop
      v_txt := v_txt || substr(v_alf, (get_byte(v_rnd, i) & 31) + 1, 1);
    end loop;
    v_sel := substr(v_txt, 1, 4);
    v_ver := substr(v_txt, 5, 12);
    begin
      insert into dispositivos.codigo_alta (tenant_id, selector, verificador_hash, tipo, sede_id, usuario_id, emitido_por, caduca_en)
      values (s.tenant, v_sel, dispositivos.hash_verificador(v_sel, v_ver), 'movil_personal', null, p_usuario, s.actor, v_cad)
      returning id into v_id;
      exit;
    exception when unique_violation then
      if v_intento >= 5 then raise; end if;
    end;
  end loop;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'acceso.emitir_codigo_dispositivo', 'dispositivos.codigo_alta:' || v_id, null,
    jsonb_build_object('cuenta', ledger.seudonimo_autor(s.tenant, p_usuario), 'caduca_en', v_cad)::text);
  return jsonb_build_object('id', v_id, 'codigo', v_sel || '-' || substr(v_ver, 1, 4) || '-' || substr(v_ver, 5, 4) || '-' || substr(v_ver, 9, 4),
                            'caduca_en', v_cad);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Fichaje por QR o PIN desde un dispositivo no vinculado
-- ---------------------------------------------------------------------------------------------

-- vinculado, no_vinculado o no_aplica (sin sesión de Auth, o vinculación apagada).
create function acceso.estado_dispositivo_fichaje() returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_t uuid := app.current_tenant_id();
  f acceso.factores;
begin
  if acceso.sesion_id() is null or auth.uid() is null or v_t is null
     or (acceso.ajustes_de(v_t)).vinculacion = 'apagada' then
    return 'no_aplica';
  end if;
  f := acceso.factores_de(auth.uid(), acceso.sesion_id(), app.claims());
  return case when f.dispositivo_id is null then 'no_vinculado' else 'vinculado' end;
end
$$;

create function acceso.politica_qr(p_tenant uuid) returns text
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select (acceso.ajustes_de(p_tenant)).qr_no_vinculado $$;

-- Copia literal de api.fichar (20261221000200) con el paso 1b y el grado bajado (D-ACC-6). Se redefine
-- aquí porque la señal y el grado se calculan dentro de su transacción.
create or replace function api.fichar(p_contenido text, p_turno_ref uuid default null, p_evidencia jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c ledger.campos_evento;
  w core.trabajador;
  v_ev jsonb := coalesce(p_evidencia, '{}'::jsonb);
  v_pol jsonb;
  v_val jsonb;
  v_metodo text;
  v_avisos text[] := '{}';
  v_refuerzo text;
  v_uv boolean := false;
  v_canje fich.qr_canje;
  v_prueba fich.passkey_prueba;
  v_geo jsonb;
  v_geo_res jsonb;
  v_modo text;
  v_lat double precision; v_lon double precision; v_prec int;
  v_res text;
  v_foto jsonb;
  v_pct int;
  v_req boolean;
  v_g smallint;
  v_pin fich.pin_trabajador;
  v_resp jsonb;
  v_motivo text;
  v_ruta text;
  v_firma jsonb;
  v_firma_req boolean;
  v_ruta_f text;
  j jsonb;
  t l4.turno_asignado;
  v_vmot text;
  v_dup boolean;
  v_baja smallint := 0;
  v_senal boolean := false;
begin
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  v_metodo := c.metodo_declarado;
  select * into w from core.trabajador x where x.tenant_id = s.tenant and x.worker_ref = c.worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  -- Un reintento de un evento ya guardado no vuelve a verificar nada (los códigos de un solo uso ya se gastaron).
  select exists (select 1 from ledger.evento_clave k where k.tenant_id = s.tenant and k.event_id = c.event_id) into v_dup;
  if v_dup then
    return ledger.ingerir_evento(p_contenido);
  end if;
  -- Ámbito de quien registra: el operario solo lo propio; el supervisor, sus sedes (ledger.ingerir_evento lo repite).
  if s.rol = 'operario' and w.user_id is distinct from s.usuario then
    raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
  elsif s.rol = 'supervisor' and not coalesce(w.sede_id = any (s.sedes), false) then
    raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
  end if;

  -- Los eventos que no son entrada o salida (correcciones, etc.) no llevan verificación de método.
  if c.event_type not in ('entrada', 'salida') then
    return api.registrar_fichaje_simple(p_contenido, p_turno_ref);
  end if;

  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  v_val := v_pol -> 'valores';

  -- 1. Método admitido por la política y por el módulo.
  if v_metodo <> 'sesion_app' and not app.modulo_activo_en(s.tenant, 'metodos_fichaje') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
  end if;
  if v_metodo in ('nfc_sdm', 'tarjeta_terminal', 'qr_fijo', 'puente_cuadrilla') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_por_esta_via');
  end if;
  if v_metodo not in ('sesion_app', 'qr_dinamico', 'pin_kiosco', 'passkey') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_desconocido');
  end if;
  if not coalesce(v_val -> 'metodos_permitidos' ? v_metodo, false) then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_en_la_sede');
  end if;

  -- 1b. Dispositivo vinculado (D-ACC-6). Un fichaje por QR o PIN desde un dispositivo que no está
  -- vinculado no se bloquea por defecto: baja un grado y queda marcado. La empresa elige permitir,
  -- marcar o rechazar. Sin sesión de Auth o con la vinculación apagada no hay nada que comprobar.
  if v_metodo in ('qr_dinamico', 'pin_kiosco') and acceso.estado_dispositivo_fichaje() = 'no_vinculado' then
    case acceso.politica_qr(s.tenant)
      when 'rechazar' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'dispositivo_no_vinculado');
      when 'marcar' then
        v_baja := 1;
        v_senal := true;
        v_avisos := array_append(v_avisos, 'dispositivo_no_vinculado');
      else
        null;
    end case;
  end if;

  -- 2. Prueba propia de cada método.
  if v_metodo = 'qr_dinamico' then
    select * into v_canje from fich.qr_canje q
     where q.tenant_id = s.tenant and q.id = nullif(v_ev ->> 'qr_canje', '')::uuid for update;
    if not found or v_canje.worker_ref <> c.worker_ref or v_canje.sede_id <> w.sede_id then
      v_motivo := 'qr_canje_no_valido';
    elsif v_canje.evento_id is not null then
      v_motivo := 'qr_canje_ya_usado';
    elsif abs(extract(epoch from c.t_wall - v_canje.canjeado_en)) > 600 then
      v_motivo := 'qr_canje_fuera_de_tiempo';
    end if;
  elsif v_metodo = 'pin_kiosco' then
    if s.rol not in ('supervisor', 'admin_tenant') then
      v_motivo := 'pin_solo_en_tableta_de_la_sede';
    else
      select * into v_pin from fich.pin_trabajador p where p.tenant_id = s.tenant and p.trabajador_id = w.id for update;
      if not found then
        v_motivo := 'sin_pin';
      elsif v_pin.bloqueado_hasta is not null and v_pin.bloqueado_hasta > clock_timestamp() then
        v_motivo := 'pin_bloqueado';
      elsif v_ev ->> 'pin' is null or v_pin.resumen <> extensions.crypt(v_ev ->> 'pin', v_pin.resumen) then
        update fich.pin_trabajador set intentos = intentos + 1,
               bloqueado_hasta = case when intentos + 1 >= (v_val ->> 'pin_intentos_max')::int
                                      then clock_timestamp() + make_interval(mins => (v_val ->> 'pin_bloqueo_min')::int) end
         where tenant_id = s.tenant and trabajador_id = w.id;
        v_motivo := 'pin_incorrecto';
      else
        update fich.pin_trabajador set intentos = 0, bloqueado_hasta = null where tenant_id = s.tenant and trabajador_id = w.id;
      end if;
    end if;
  end if;
  -- Llave del teléfono: método principal o refuerzo.
  if v_motivo is null and (v_metodo = 'passkey' or v_ev ? 'passkey_prueba') then
    select * into v_prueba from fich.passkey_prueba p
     where p.tenant_id = s.tenant and p.id = nullif(v_ev ->> 'passkey_prueba', '')::uuid for update;
    if not found or v_prueba.worker_ref <> c.worker_ref then
      v_motivo := 'passkey_prueba_no_valida';
    elsif v_prueba.evento_id is not null then
      v_motivo := 'passkey_prueba_ya_usada';
    elsif abs(extract(epoch from c.t_wall - v_prueba.verificada_en)) > 300 then
      v_motivo := 'passkey_prueba_fuera_de_tiempo';
    elsif coalesce((v_val ->> 'biometria')::boolean, false) and not v_prueba.verificacion_usuario then
      v_motivo := 'passkey_sin_verificacion_de_usuario';
    else
      v_uv := v_prueba.verificacion_usuario;
      if v_metodo <> 'passkey' then v_refuerzo := 'passkey'; end if;
    end if;
  end if;
  if v_motivo is not null then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, v_motivo);
  end if;

  -- 3. Geocerca en el servidor. La posición se usa y se descarta.
  v_geo := fich.geocerca_vigente(s.tenant, w.sede_id);
  v_modo := coalesce(v_geo ->> 'modo', 'off');
  -- La tableta de la sede está en la sede: la geocerca es para los métodos del teléfono personal (D-FICH-07).
  if v_modo <> 'off' and (v_geo ->> 'tipo') is not null and v_metodo <> 'pin_kiosco' then
    if v_ev ? 'posicion' and jsonb_typeof(v_ev -> 'posicion') = 'object' then
      begin
        v_lat := (v_ev -> 'posicion' ->> 'lat')::double precision;
        v_lon := (v_ev -> 'posicion' ->> 'lon')::double precision;
        v_prec := round((v_ev -> 'posicion' ->> 'precision_m')::numeric)::int;
      exception when others then
        v_lat := null; v_lon := null; v_prec := null;
      end;
    end if;
    -- El compromiso del evento ata la posición declarada al evento firmado por el teléfono.
    j := p_contenido::jsonb;
    if v_lat is not null and j ? 'pos_commit' and (j ->> 'pos_commit') is distinct from encode(sha256(convert_to(
         format('%s:%s:%s:%s', c.event_id, round(v_lat::numeric, 6), round(v_lon::numeric, 6), v_prec), 'UTF8')), 'hex') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'compromiso_de_posicion_no_coincide');
    end if;
    v_geo_res := fich.evaluar_geocerca(v_geo, v_lat, v_lon, v_prec, (v_val ->> 'geocerca_precision_max_m')::int);
    v_res := v_geo_res ->> 'resultado';
    if v_res <> 'dentro' then
      if v_modo = 'exigir' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo,
          case v_res when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end);
      end if;
      v_avisos := array_append(v_avisos, case v_res when 'fuera' then 'fuera_de_geocerca' else 'ubicacion_no_confirmada' end);
    end if;
  end if;

  -- 4. Foto de evidencia.
  v_pct := coalesce((v_val ->> 'foto_fichaje_pct')::int, 0);
  v_req := fich.foto_requerida(c.event_id, v_pct) or (v_metodo = 'pin_kiosco' and v_pct > 0);
  if v_ev ? 'foto' and jsonb_typeof(v_ev -> 'foto') = 'object' then
    v_ruta := format('%s/%s/%s.jpg', s.tenant, w.sede_id, c.event_id);
    if (v_ev -> 'foto' ->> 'ruta') is distinct from v_ruta or (v_ev -> 'foto' ->> 'sha256') !~ '^[0-9a-f]{64}$'
       or coalesce((v_ev -> 'foto' ->> 'bytes')::int, 0) not between 1 and 2000000 then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_valida');
    end if;
    v_foto := v_ev -> 'foto';
    -- El servidor ya calculó el SHA-256 de los bytes al recibirlos (función fichaje-foto): la huella declarada
    -- tiene que coincidir con la verificada (D-FICH-13).
    if not exists (select 1 from fich.foto_subida u where u.tenant_id = s.tenant and u.ruta = v_ruta
                    and u.sha256 = v_foto ->> 'sha256' and u.bytes = (v_foto ->> 'bytes')::int) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_verificada');
    end if;
  elsif v_req then
    if coalesce((v_val ->> 'foto_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_foto');
  end if;

  -- 4b. Firma manuscrita (tableta o móvil), con la misma verificación de huella que la foto.
  v_firma_req := coalesce((v_val ->> 'firma_fichaje')::boolean, false);
  if v_ev ? 'firma' and jsonb_typeof(v_ev -> 'firma') = 'object' then
    v_ruta_f := format('%s/%s/%s.firma.png', s.tenant, w.sede_id, c.event_id);
    if (v_ev -> 'firma' ->> 'ruta') is distinct from v_ruta_f or (v_ev -> 'firma' ->> 'sha256') !~ '^[0-9a-f]{64}$'
       or coalesce((v_ev -> 'firma' ->> 'bytes')::int, 0) not between 1 and 200000 then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_no_valida');
    end if;
    v_firma := v_ev -> 'firma';
    if not exists (select 1 from fich.foto_subida u where u.tenant_id = s.tenant and u.ruta = v_ruta_f
                    and u.sha256 = v_firma ->> 'sha256' and u.bytes = (v_firma ->> 'bytes')::int) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_no_verificada');
    end if;
  elsif v_firma_req then
    if coalesce((v_val ->> 'firma_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'firma_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_firma');
  end if;

  -- 5. Grado verificado frente al mínimo de la sede.
  v_g := fich.grado(v_metodo, v_uv, v_refuerzo is not null, coalesce(v_res = 'dentro', false));
  -- El grado baja uno (nunca por debajo de 1) cuando el dispositivo no está vinculado y la empresa lo marca.
  if v_baja > 0 then
    v_g := greatest(1, v_g - v_baja)::smallint;
  end if;
  if v_g < (v_val ->> 'g_minimo')::int then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'garantia_insuficiente');
  end if;
  if c.g_level_declarado > v_g then
    v_avisos := array_append(v_avisos, 'garantia_declarada_superior');
  end if;

  -- 6. Al libro, y después las tablas laterales (misma transacción: o todo o nada).
  v_resp := ledger.ingerir_evento(p_contenido);
  if v_resp ->> 'estado' not in ('creado', 'duplicado') then
    return v_resp;
  end if;
  if v_resp ->> 'estado' = 'creado' then
    insert into fich.verificacion (tenant_id, event_id, worker_ref, sede_id, metodo, g_declarado, g_verificado, refuerzo, geocerca,
                                   geocerca_modo, distancia_m, precision_m, foto_requerida, foto, firma_requerida, firma, avisos, politica_hash)
    values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_metodo, c.g_level_declarado, v_g, v_refuerzo, v_res, v_modo,
            (v_geo_res ->> 'distancia_m')::int, v_prec, v_req, v_foto is not null, v_firma_req, v_firma is not null, v_avisos, v_pol ->> 'hash')
    on conflict (tenant_id, event_id) do nothing;
    if v_senal then
      perform acceso.registrar_senal(s.tenant, s.usuario, s.usuario, 'fichaje_sin_vincular', null,
        jsonb_build_object('metodo', v_metodo, 'evento', c.event_id, 'g_verificado', v_g));
    end if;
    if v_canje.id is not null then update fich.qr_canje set evento_id = c.event_id where id = v_canje.id; end if;
    if v_prueba.id is not null then update fich.passkey_prueba set evento_id = c.event_id where id = v_prueba.id; end if;
    if v_foto is not null then
      insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta, v_foto ->> 'sha256', (v_foto ->> 'bytes')::int,
              case when v_metodo = 'pin_kiosco' then 'tableta' when v_pct >= 100 then 'sistematica' else 'aleatoria' end)
      on conflict (tenant_id, event_id) do nothing;
    end if;
    if v_firma is not null then
      insert into fich.firma (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta_f, v_firma ->> 'sha256', (v_firma ->> 'bytes')::int)
      on conflict (tenant_id, event_id) do nothing;
    end if;
  end if;

  -- 7. Vínculo con el turno (como api.registrar_fichaje: un vínculo inválido nunca pierde el evento).
  if p_turno_ref is not null then
    select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
    if not app.modulo_activo_en(s.tenant, 'cuadrantes') then
      v_vmot := 'modulo_no_contratado';
    elsif c.event_type not in ('entrada', 'salida') then
      v_vmot := 'tipo_no_ligable';
    elsif not found or t.worker_ref is distinct from w.worker_ref then
      v_vmot := 'turno_no_es_de_la_persona';
    end if;
    if v_vmot is not null then
      return v_resp || jsonb_build_object('vinculo', 'rechazado', 'vinculo_motivo', v_vmot, 'g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
    end if;
    insert into plan.fichaje_turno (tenant_id, event_id, turno_ref, worker_ref, sede_id)
    values (s.tenant, c.event_id, t.turno_ref, t.worker_ref, t.sede_id) on conflict (tenant_id, event_id) do nothing;
    return v_resp || jsonb_build_object('vinculo', 'ligado', 'g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
  end if;
  return v_resp || jsonb_build_object('g_verificado', v_g, 'avisos', to_jsonb(v_avisos));
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Operaciones sensibles: segundo factor reciente (D-ACC-5)
-- ---------------------------------------------------------------------------------------------

-- Cada función se mueve a acceso_base con su cuerpo intacto y api conserva nombre, argumentos,
-- valores por defecto y resultado con la confirmación delante. Los envoltorios son SECURITY INVOKER,
-- de modo que la función de fondo sigue ejecutándose con los privilegios que ya tenía.
do $envolver$
declare
  r record;
  v_oid oid;
  v_args text;
  v_llamada text;
  v_res text;
  v_total int := 0;
begin
  for r in select * from (values
      ('nomina_cerrar', 'cerrar_nomina'), ('nomina_reabrir', 'cerrar_nomina'), ('nomina_finiquito_cerrar', 'cerrar_nomina'),
      ('nomina_registrar_envio', 'exportar_datos_personales'), ('cerrar_periodo', 'cerrar_nomina'),
      ('dar_rol_adicional', 'dar_roles'), ('quitar_rol_adicional', 'dar_roles')) x (nombre, operacion)
  loop
    for v_oid in select p.oid from pg_proc p where p.pronamespace = 'api'::regnamespace and p.proname = r.nombre
    loop
      v_args := pg_get_function_arguments(v_oid);
      v_res := pg_get_function_result(v_oid);
      select string_agg(format('%I => %I', n, n), ', ' order by ord) into v_llamada
        from (select unnest(p.proargnames) n, generate_series(1, cardinality(p.proargnames)) ord from pg_proc p where p.oid = v_oid) z;
      execute format('alter function %s set schema acceso_base', v_oid::regprocedure);
      execute format($f$create function api.%I(%s) returns %s language plpgsql security invoker set search_path = pg_catalog, pg_temp
        as $b$ begin perform acceso.exigir_reciente(%L); return acceso_base.%I(%s); end $b$$f$,
        r.nombre, v_args, v_res, r.operacion, r.nombre, v_llamada);
      v_total := v_total + 1;
    end loop;
  end loop;
  if v_total <> 7 then
    raise exception 'Se esperaban 7 funciones sensibles envueltas y son %', v_total;
  end if;
end $envolver$;

-- Inicio de una visita: el nivel que el cliente fija para un servicio (D-ACC-2). Se mueve la función
-- de visitas y api conserva su firma con la comprobación delante.
create function acceso.exigir_nivel_servicio(p_visita uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  e jsonb;
  v_serv uuid;
  v_req smallint;
begin
  if acceso.sesion_id() is null or auth.uid() is null then
    return;
  end if;
  select v.servicio_id into v_serv from act.visita v where v.id = p_visita and v.tenant_id = app.current_tenant_id();
  if v_serv is null then
    return;
  end if;
  e := acceso.evaluar(auth.uid(), app.claims());
  v_req := acceso.nivel_requerido(app.current_tenant_id(), (e ->> 'rol')::core.rol, array(select jsonb_array_elements_text(e -> 'sedes'))::uuid[], v_serv);
  if (e ->> 'nivel_actual')::int < v_req then
    raise exception 'Este servicio pide el nivel de acceso % y tu sesión tiene el %', v_req, e ->> 'nivel_actual'
      using errcode = 'KA002', detail = 'segundo_factor', hint = 'Confirma con tu segundo factor y vuelve a intentarlo';
  end if;
end
$$;

do $envolver$
declare
  v_oid oid;
  v_args text;
  v_res text;
  v_llamada text;
begin
  if to_regclass('act.visita') is null then
    return;
  end if;
  for v_oid in select p.oid from pg_proc p where p.pronamespace = 'api'::regnamespace and p.proname = 'act_visita_llegar'
  loop
    v_args := pg_get_function_arguments(v_oid);
    v_res := pg_get_function_result(v_oid);
    select string_agg(format('%I => %I', n, n), ', ' order by ord) into v_llamada
      from (select unnest(p.proargnames) n, generate_series(1, cardinality(p.proargnames)) ord from pg_proc p where p.oid = v_oid) z;
    execute format('alter function %s set schema acceso_base', v_oid::regprocedure);
    execute format($f$create function api.act_visita_llegar(%s) returns %s language plpgsql security invoker set search_path = pg_catalog, pg_temp
      as $b$ begin perform acceso.exigir_nivel_servicio(p_visita); return acceso_base.act_visita_llegar(%s); end $b$$f$,
      v_args, v_res, v_llamada);
  end loop;
end $envolver$;

-- ---------------------------------------------------------------------------------------------
-- 10. Permisos y RLS
-- ---------------------------------------------------------------------------------------------

revoke all on all tables in schema acceso from public, anon, authenticated, service_role;
revoke all on all functions in schema acceso from public, anon, authenticated, service_role;
revoke all on all functions in schema acceso_base from public, anon, authenticated, service_role;

alter table acceso.ajustes enable row level security;
alter table acceso.politica enable row level security;
alter table acceso.vinculo_sesion enable row level security;
alter table acceso.llave enable row level security;
alter table acceso.llave_reto enable row level security;
alter table acceso.verificacion_sesion enable row level security;
alter table acceso.solicitud_dispositivo enable row level security;
alter table acceso.senal enable row level security;

-- Lecturas directas con RLS: la política y los ajustes los ve quien administra; las señales, el
-- administrador (todas) y el supervisor (las de sus sedes); las solicitudes y llaves, su dueño y los gestores.
grant select on acceso.ajustes, acceso.politica, acceso.senal to authenticated;
grant select (id, tenant_id, usuario_id, nombre, plataforma, estado, creada_en, caduca_en, resuelta_en, via, con_codigo, dispositivo_id)
  on acceso.solicitud_dispositivo to authenticated;
grant select (id, tenant_id, usuario_id, nombre, creada_en, ultimo_uso, revocada_en) on acceso.llave to authenticated;

create policy ajustes_leer on acceso.ajustes for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy politica_leer on acceso.politica for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy senal_leer on acceso.senal for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant' or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));
create policy solicitud_leer on acceso.solicitud_dispositivo for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (usuario_id = auth.uid() or app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and exists (
                    select 1 from core.trabajador t where t.tenant_id = solicitud_dispositivo.tenant_id
                       and t.user_id = solicitud_dispositivo.usuario_id and t.sede_id = any (app.current_sedes())))));
create policy llave_leer on acceso.llave for select to authenticated
  using (app.en_mi_tenant(tenant_id) and (usuario_id = auth.uid() or app.current_rol() = 'admin_tenant'));
-- Sin lectura para la API (no hay GRANT): la política existe para que la tabla tenga RLS con política.
create policy vinculo_leer on acceso.vinculo_sesion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy reto_leer on acceso.llave_reto for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy verificacion_leer on acceso.verificacion_sesion for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');

-- Funciones internas que ejecutan envoltorios o políticas con los privilegios de quien llama.
grant execute on function acceso.exigir_reciente(text), acceso.exigir_nivel_servicio(uuid) to authenticated;
grant execute on function acceso.estado_dispositivo_fichaje(), acceso.politica_qr(uuid) to authenticated;
-- Las funciones movidas conservan su permiso de ejecución anterior para quien las llama desde api.
grant execute on all functions in schema acceso_base to authenticated;

grant execute on function
  api.mi_acceso(), api.mis_dispositivos(), api.renombrar_dispositivo(uuid, text), api.aprobar_dispositivo(uuid, text),
  api.rechazar_dispositivo(uuid), api.revocar_dispositivo_persona(uuid, text, boolean), api.mis_llaves(), api.revocar_llave_acceso(uuid),
  api.acceso_config(), api.guardar_acceso_ajustes(jsonb), api.guardar_politica_acceso(text, int, uuid, uuid),
  api.borrar_politica_acceso(uuid), api.dispositivos_empresa(uuid), api.senales_dispositivo(int, uuid),
  api.emitir_codigo_dispositivo(uuid)
  to authenticated;
-- Solo la función de borde (rol de servicio) vincula dispositivos y comprueba llaves.
grant execute on function
  api.acceso_vincular(uuid, uuid, text, text, text, boolean), api.acceso_canjear_codigo(uuid, uuid, text, text, text, text),
  api.acceso_llave_contexto(uuid, text, uuid, boolean), api.acceso_llave_reto_consumir(uuid, uuid, text),
  api.acceso_llave_guardar(uuid, text, text, bigint, text[], text), api.acceso_llave_credencial(uuid, text),
  api.acceso_llave_verificada(uuid, uuid, uuid, bigint, boolean)
  to service_role;
-- api.fichar, los envoltorios y api.act_visita_llegar son funciones nuevas con el mismo nombre: se
-- repone el permiso de las que ya se ejecutaban.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p
            where p.pronamespace = 'api'::regnamespace
              and p.proname in ('fichar', 'nomina_cerrar', 'nomina_reabrir', 'nomina_finiquito_cerrar', 'nomina_registrar_envio',
                                'cerrar_periodo', 'dar_rol_adicional', 'quitar_rol_adicional', 'act_visita_llegar')
  loop
    execute format('revoke all on function %s from public, anon, service_role', r.f);
    execute format('grant execute on function %s to authenticated', r.f);
  end loop;
end $$;
grant usage on schema api to service_role;
