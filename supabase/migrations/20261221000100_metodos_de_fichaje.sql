-- Bloque 7 de docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md: métodos de fichaje
-- (QR dinámico, PIN de tableta, foto de evidencia, llave del teléfono con WebAuthn y geocerca
-- calculada en el servidor) y política por cliente y por sede de qué métodos se aceptan y con qué
-- grado de garantía. Decisiones D-FICH-01 a D-FICH-12 de docs/REGISTRO_DE_DECISIONES.md.
--
-- Reglas de esta migración:
--  1. El libro no cambia. Su contrato de evento es cerrado: lo que el servidor comprueba de cada
--     método (QR canjeado, PIN, llave, foto, posición) va en tablas laterales de solo inserción
--     (fich.verificacion, fich.foto, fich.qr_canje...), enlazadas por event_id como plan.fichaje_turno.
--  2. api.fichar es la única puerta de fichajes de usuario. api.registrar_fichaje se redefine para
--     pasar por ella, de modo que ninguna ruta antigua se salte la política del cliente.
--  3. La posición llega solo dentro de la llamada de fichar, el servidor calcula dentro, fuera o
--     desconocida con la geocerca de la sede y NO la guarda: solo guarda el resultado y la
--     distancia al borde. Nunca hay seguimiento continuo.
--  4. Un fichaje que la política rechaza no entra en el libro: queda en la cadena de rechazos del
--     cliente (ledger.registrar_rechazo) y la respuesta es «rechazado», que la cola del teléfono
--     trata como definitivo. Un fichaje aceptado con avisos entra y el aviso queda en verificacion.
--  5. Las funciones de configuración llevan la puerta del módulo metodos_fichaje. El fichaje básico
--     (sesion_app) no la necesita: apagar el módulo no deja a nadie sin poder fichar.
--  6. La plantilla estándar de plataforma pasa a su versión 2: los métodos de esta migración son
--     opciones que el cliente enciende, y la biometría del teléfono deja de ser un suelo prohibido.

-- ---------------------------------------------------------------------------------------------
-- 0. Módulo y plantilla de política
-- ---------------------------------------------------------------------------------------------

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('metodos_fichaje', 'Métodos de fichaje',
   'QR dinámico, PIN en tableta, foto de evidencia, llave del teléfono y geocerca en el servidor.', 'funcional');

-- Versión 2 de «presencia_reforzada»: parte de la 1 y añade los parámetros de los métodos nuevos.
do $$
declare
  d jsonb;
  k text;
  v jsonb;
begin
  select documento into d from l1.politica_version
   where nivel = 'plataforma' and plantilla = 'presencia_reforzada' and version = 1;
  for k, v in select * from jsonb_each($j${
    "metodos_permitidos": {"tipo": "lista",
      "valor": ["sesion_app", "qr_dinamico", "nfc_sdm", "tarjeta_terminal", "pin_kiosco", "passkey"],
      "permitidos": ["sesion_app", "qr_fijo", "qr_dinamico", "nfc_sdm", "tarjeta_terminal", "pin_kiosco", "passkey", "puente_cuadrilla"],
      "prohibidos": [], "nivel_minimo": "sede", "marca": "NV",
      "fuente": "D-FICH-01: la biometría del teléfono y el PIN son opciones que el cliente enciende"},
    "g_minimo": {"tipo": "entero", "valor": 1, "min": 1, "max": 5, "nivel_minimo": "sede", "marca": "NV",
      "fuente": "D-FICH-02: por defecto basta una sesión; el cliente o la sede lo suben"},
    "biometria": {"tipo": "booleano", "valor": false, "nivel_minimo": "tenant", "marca": "NV",
      "fuente": "D-FICH-01: exige verificación de usuario del teléfono (huella o rostro) al usar la llave. El dato biométrico no sale del teléfono"},
    "qr_rotacion_s": {"tipo": "entero", "valor": 30, "min": 10, "max": 300, "nivel_minimo": "sede", "marca": "NV"},
    "qr_usos_max": {"tipo": "entero", "valor": 1, "min": 1, "max": 50, "nivel_minimo": "sede", "marca": "NV"},
    "foto_fichaje_pct": {"tipo": "entero", "valor": 0, "min": 0, "max": 100, "nivel_minimo": "sede", "marca": "NV",
      "fuente": "0 = sin foto, 100 = sistemática, entre medias = aleatoria"},
    "foto_exigir": {"tipo": "booleano", "valor": false, "nivel_minimo": "sede", "marca": "NV"},
    "foto_retencion_dias": {"tipo": "entero", "valor": 30, "min": 7, "max": 365, "nivel_minimo": "tenant", "marca": "NV"},
    "pin_longitud": {"tipo": "entero", "valor": 4, "min": 4, "max": 8, "nivel_minimo": "tenant", "marca": "NV"},
    "pin_intentos_max": {"tipo": "entero", "valor": 5, "min": 3, "max": 10, "nivel_minimo": "tenant", "marca": "NV"},
    "pin_bloqueo_min": {"tipo": "entero", "valor": 15, "min": 1, "max": 1440, "nivel_minimo": "tenant", "marca": "NV"},
    "geocerca_precision_max_m": {"tipo": "entero", "valor": 150, "min": 20, "max": 1000, "nivel_minimo": "sede", "marca": "NV"}
  }$j$::jsonb) loop
    d := jsonb_set(d, array['parametros', k], v, true);
  end loop;
  perform l1.publicar_plantilla('presencia_reforzada', d, now());
end $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Esquema y geometría
-- ---------------------------------------------------------------------------------------------

create schema fich;
revoke all on schema fich from public, anon;
grant usage on schema fich to authenticated;

-- Distancia en metros entre dos puntos (semiverseno con el radio medio de la Tierra de Turf,
-- 6371008.8 m: @turf/distance, MIT).
create function fich.dist_m(a_lat double precision, a_lon double precision, b_lat double precision, b_lon double precision)
returns double precision
language sql immutable parallel safe set search_path = pg_catalog, pg_temp
as $$
  select 2 * 6371008.8 * asin(least(1, sqrt(
           power(sin(radians(b_lat - a_lat) / 2), 2)
           + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lon - a_lon) / 2), 2))))
$$;

-- ¿Está el punto dentro del anillo (GeoJSON [lon, lat])? Pares e impares con el borde dentro, como
-- @turf/boolean-point-in-polygon (MIT, a su vez de la implementación de pnpoly).
create function fich.en_anillo(p_lat double precision, p_lon double precision, p_anillo jsonb)
returns boolean
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  n int := jsonb_array_length(p_anillo);
  i int;
  j int := n - 1;
  xi double precision; yi double precision; xj double precision; yj double precision;
  v_dentro boolean := false;
  cruce double precision;
begin
  for i in 0 .. n - 1 loop
    xi := (p_anillo -> i ->> 0)::double precision; yi := (p_anillo -> i ->> 1)::double precision;
    xj := (p_anillo -> j ->> 0)::double precision; yj := (p_anillo -> j ->> 1)::double precision;
    -- Sobre el borde: dentro (turf con ignoreBoundary falso).
    cruce := (p_lon - xi) * (yj - yi) - (p_lat - yi) * (xj - xi);
    if cruce = 0 and p_lon between least(xi, xj) and greatest(xi, xj) and p_lat between least(yi, yj) and greatest(yi, yj) then
      return true;
    end if;
    if ((yi > p_lat) <> (yj > p_lat)) and (p_lon < (xj - xi) * (p_lat - yi) / (yj - yi) + xi) then
      v_dentro := not v_dentro;
    end if;
    j := i;
  end loop;
  return v_dentro;
end
$$;

-- Distancia mínima en metros del punto al borde del anillo. Proyección plana local (equirectangular)
-- centrada en el punto: el error es despreciable a las distancias de una sede.
create function fich.dist_borde_m(p_lat double precision, p_lon double precision, p_anillo jsonb)
returns double precision
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  n int := jsonb_array_length(p_anillo);
  k double precision := 111194.92664455873; -- metros por grado de latitud con el radio de Turf
  kx double precision := 111194.92664455873 * cos(radians(p_lat));
  i int;
  ax double precision; ay double precision; qx double precision; qy double precision;
  dx double precision; dy double precision; t double precision; d double precision;
  v_min double precision := 1e18;
begin
  for i in 0 .. n - 2 loop
    ax := ((p_anillo -> i ->> 0)::double precision - p_lon) * kx;
    ay := ((p_anillo -> i ->> 1)::double precision - p_lat) * k;
    qx := ((p_anillo -> (i + 1) ->> 0)::double precision - p_lon) * kx;
    qy := ((p_anillo -> (i + 1) ->> 1)::double precision - p_lat) * k;
    dx := qx - ax; dy := qy - ay;
    if dx = 0 and dy = 0 then
      d := sqrt(ax * ax + ay * ay);
    else
      t := greatest(0, least(1, (-ax * dx - ay * dy) / (dx * dx + dy * dy)));
      d := sqrt(power(ax + t * dx, 2) + power(ay + t * dy, 2));
    end if;
    v_min := least(v_min, d);
  end loop;
  return v_min;
end
$$;

-- Anillo GeoJSON válido: cerrado, de 4 a 200 puntos, coordenadas en rango y extensión de hasta 5 km.
create function fich.anillo_valido(p_anillo jsonb) returns boolean
language plpgsql immutable set search_path = pg_catalog, pg_temp
as $$
declare
  n int;
  i int;
  v_lat double precision; v_lon double precision;
  v_min_lat double precision := 90; v_max_lat double precision := -90; v_min_lon double precision := 180; v_max_lon double precision := -180;
begin
  if jsonb_typeof(p_anillo) is distinct from 'array' then return false; end if;
  n := jsonb_array_length(p_anillo);
  if n < 4 or n > 200 then return false; end if;
  if p_anillo -> 0 is distinct from p_anillo -> (n - 1) then return false; end if;
  for i in 0 .. n - 1 loop
    if jsonb_typeof(p_anillo -> i) is distinct from 'array' or jsonb_array_length(p_anillo -> i) <> 2
       or jsonb_typeof(p_anillo -> i -> 0) is distinct from 'number' or jsonb_typeof(p_anillo -> i -> 1) is distinct from 'number' then
      return false;
    end if;
    v_lon := (p_anillo -> i ->> 0)::double precision; v_lat := (p_anillo -> i ->> 1)::double precision;
    if v_lat not between -90 and 90 or v_lon not between -180 and 180 then return false; end if;
    v_min_lat := least(v_min_lat, v_lat); v_max_lat := greatest(v_max_lat, v_lat);
    v_min_lon := least(v_min_lon, v_lon); v_max_lon := greatest(v_max_lon, v_lon);
  end loop;
  return fich.dist_m(v_min_lat, v_min_lon, v_max_lat, v_min_lon) <= 5000
     and fich.dist_m(v_min_lat, v_min_lon, v_min_lat, v_max_lon) <= 5000;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Tablas
-- ---------------------------------------------------------------------------------------------

-- Geocerca de la sede con versión. Sin fila vigente se usa el círculo de core.sede (centro y radio).
create table fich.geocerca_sede (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid not null,
  version int not null check (version >= 1),
  tipo text not null check (tipo in ('circulo', 'poligono')),
  anillo jsonb,
  centro_lat numeric(9, 6),
  centro_lon numeric(9, 6),
  radio_m int check (radio_m is null or radio_m between 20 and 5000),
  creada_por uuid not null,
  creada_en timestamptz not null default now(),
  primary key (tenant_id, sede_id, version),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  check ((tipo = 'poligono' and anillo is not null and fich.anillo_valido(anillo))
      or (tipo = 'circulo' and anillo is null and centro_lat is not null and centro_lon is not null and radio_m is not null))
);

-- Secreto de firma de los QR del cliente (HMAC). Nunca sale por la API.
create table fich.secreto (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  clave bytea not null,
  creado_en timestamptz not null default now()
);

create table fich.qr_emitido (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  sede_id uuid not null,
  emitido_en timestamptz not null default clock_timestamp(),
  caduca_en timestamptz not null,
  usos_max int not null check (usos_max between 1 and 50),
  usos int not null default 0 check (usos >= 0),
  emitido_por uuid not null,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on fich.qr_emitido (tenant_id, sede_id, caduca_en);

-- Cada canje de un QR por un trabajador. Un trabajador canjea un mismo código una sola vez.
create table fich.qr_canje (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  qr_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  canjeado_en timestamptz not null default clock_timestamp(),
  evento_id uuid,
  unique (tenant_id, qr_id, worker_ref),
  foreign key (tenant_id, qr_id) references fich.qr_emitido (tenant_id, id) on delete restrict
);

create table fich.pin_trabajador (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  trabajador_id uuid not null,
  resumen text not null,
  intentos int not null default 0 check (intentos >= 0),
  bloqueado_hasta timestamptz,
  cambiado_en timestamptz not null default now(),
  cambiado_por uuid not null,
  primary key (tenant_id, trabajador_id),
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade
);

-- Llaves (passkeys) del trabajador. Solo la clave pública y el contador: lo biométrico no sale del teléfono.
create table fich.passkey (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  trabajador_id uuid not null,
  credential_id text not null unique,
  clave_publica text not null,
  contador bigint not null default 0,
  transportes text[] not null default '{}',
  nombre text not null default 'Mi teléfono' check (length(btrim(nombre)) between 1 and 60),
  creada_en timestamptz not null default now(),
  ultimo_uso timestamptz,
  revocada_en timestamptz,
  foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete cascade,
  unique (tenant_id, id)
);

create table fich.passkey_reto (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  usuario uuid not null,
  tipo text not null check (tipo in ('registro', 'autenticacion')),
  challenge text not null,
  caduca_en timestamptz not null,
  usado boolean not null default false
);

-- Prueba de que una llave se usó hace un momento: la crea la función de borde tras verificar la
-- firma, y api.fichar la consume una sola vez.
create table fich.passkey_prueba (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  worker_ref uuid not null,
  sede_id uuid not null,
  passkey_id uuid not null,
  verificacion_usuario boolean not null,
  verificada_en timestamptz not null default clock_timestamp(),
  evento_id uuid,
  foreign key (tenant_id, passkey_id) references fich.passkey (tenant_id, id) on delete restrict
);

-- Foto de evidencia ligada al evento (de solo inserción). El objeto vive en Storage, en el cubo
-- fichaje-fotos, bajo <cliente>/<sede>/<evento>.jpg; aquí queda su huella SHA-256.
create table fich.foto (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  ruta text not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  bytes int not null check (bytes between 1 and 2000000),
  motivo text not null check (motivo in ('sistematica', 'aleatoria', 'tableta')),
  creada_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, event_id)
);
create table fich.foto_borrada (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  borrada_en timestamptz not null default clock_timestamp(),
  borrada_por uuid not null,
  primary key (tenant_id, event_id)
);

-- Lo que el servidor comprobó de cada fichaje. Un evento aceptado tiene siempre una fila.
create table fich.verificacion (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid not null,
  metodo text not null,
  g_declarado smallint not null,
  g_verificado smallint not null check (g_verificado between 0 and 5),
  refuerzo text,
  geocerca text check (geocerca in ('dentro', 'fuera', 'desconocida')),
  geocerca_modo text,
  distancia_m int,
  precision_m int,
  foto_requerida boolean not null default false,
  foto boolean not null default false,
  avisos text[] not null default '{}',
  politica_hash text,
  verificada_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, event_id)
);
create index on fich.verificacion (tenant_id, sede_id, verificada_en);

do $$
declare t text;
begin
  foreach t in array array['fich.foto', 'fich.foto_borrada', 'fich.verificacion', 'fich.geocerca_sede'] loop
    execute format('create trigger solo_insercion_fila before update or delete on %s for each row execute function ledger.rechazar_modificacion()', t);
    execute format('create trigger solo_insercion_vaciado before truncate on %s for each statement execute function ledger.rechazar_modificacion()', t);
  end loop;
end $$;

create trigger auditar after insert or update or delete on fich.pin_trabajador
  for each row execute function ledger.auditar_core('tenant_id', 'trabajador_id');
create trigger auditar after insert or update or delete on fich.passkey
  for each row execute function ledger.auditar_core('id', 'tenant_id', 'trabajador_id', 'revocada_en');

-- ---------------------------------------------------------------------------------------------
-- 3. RLS: solo lectura para la API; toda escritura pasa por funciones
-- ---------------------------------------------------------------------------------------------

revoke all on fich.geocerca_sede, fich.secreto, fich.qr_emitido, fich.qr_canje, fich.pin_trabajador, fich.passkey,
  fich.passkey_reto, fich.passkey_prueba, fich.foto, fich.foto_borrada, fich.verificacion
  from public, anon, authenticated, service_role;
alter table fich.geocerca_sede enable row level security;
alter table fich.secreto enable row level security;
alter table fich.qr_emitido enable row level security;
alter table fich.qr_canje enable row level security;
alter table fich.pin_trabajador enable row level security;
alter table fich.passkey enable row level security;
alter table fich.passkey_reto enable row level security;
alter table fich.passkey_prueba enable row level security;
alter table fich.foto enable row level security;
alter table fich.foto_borrada enable row level security;
alter table fich.verificacion enable row level security;

grant select on fich.geocerca_sede, fich.foto, fich.verificacion to authenticated;

create policy geocerca_leer on fich.geocerca_sede for select to authenticated
  using ((app.en_mi_tenant(tenant_id)
          and (app.current_rol() in ('admin_tenant', 'dispatcher') or sede_id = any (app.current_sedes())
               or exists (select 1 from core.trabajador w where w.tenant_id = geocerca_sede.tenant_id
                            and w.sede_id = geocerca_sede.sede_id and w.user_id = auth.uid())))
         or app.soporte_abierto(tenant_id));
create policy foto_leer on fich.foto for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or exists (select 1 from core.trabajador w where w.tenant_id = foto.tenant_id and w.worker_ref = foto.worker_ref
                            and w.user_id = auth.uid())));
create policy verificacion_leer on fich.verificacion for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or exists (select 1 from core.trabajador w where w.tenant_id = verificacion.tenant_id and w.worker_ref = verificacion.worker_ref
                            and w.user_id = auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- 4. Storage: cubo fichaje-fotos con política por cliente (solo si el proyecto tiene Storage)
-- ---------------------------------------------------------------------------------------------

-- Ruta <cliente>/<sede>/<evento>.jpg. Sube quien ficha en su cliente y su sede; lee el administrador,
-- el supervisor de la sede y la propia persona (la foto lleva su evento, no su nombre).
create function fich.ruta_foto_ok(p_nombre text, p_escribe boolean) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_partes text[] := string_to_array(p_nombre, '/');
  v_rol core.rol := app.current_rol();
begin
  if array_length(v_partes, 1) <> 3 or v_rol is null or v_rol = 'superadmin'
     or v_partes[1] <> app.current_tenant_id()::text or v_partes[3] !~ '^[0-9a-f-]{36}\.jpg$' or v_partes[2] !~ '^[0-9a-f-]{36}$' then
    return false;
  end if;
  if p_escribe then
    return v_rol in ('operario', 'supervisor', 'admin_tenant')
       and (v_rol = 'admin_tenant' or v_partes[2]::uuid = any (app.current_sedes())
            or exists (select 1 from core.trabajador w where w.tenant_id = app.current_tenant_id() and w.user_id = auth.uid()
                          and w.sede_id = v_partes[2]::uuid));
  end if;
  return v_rol = 'admin_tenant' or (v_rol = 'supervisor' and v_partes[2]::uuid = any (app.current_sedes()))
      or exists (select 1 from fich.foto f join core.trabajador w on w.tenant_id = f.tenant_id and w.worker_ref = f.worker_ref
                  where f.tenant_id = app.current_tenant_id() and f.ruta = p_nombre and w.user_id = auth.uid());
end
$$;

create function fich.instalar_politicas_storage() returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into storage.buckets (id, name, public) values ('fichaje-fotos', 'fichaje-fotos', false) on conflict (id) do nothing;
  execute 'drop policy if exists fichaje_fotos_subir on storage.objects';
  execute 'drop policy if exists fichaje_fotos_leer on storage.objects';
  execute $p$create policy fichaje_fotos_subir on storage.objects for insert to authenticated
    with check (bucket_id = 'fichaje-fotos' and fich.ruta_foto_ok(name, true))$p$;
  execute $p$create policy fichaje_fotos_leer on storage.objects for select to authenticated
    using (bucket_id = 'fichaje-fotos' and fich.ruta_foto_ok(name, false))$p$;
end
$$;
revoke all on function fich.ruta_foto_ok(text, boolean), fich.instalar_politicas_storage() from public, anon, authenticated, service_role;
grant execute on function fich.ruta_foto_ok(text, boolean) to authenticated;

do $$
begin
  if to_regclass('storage.objects') is not null and to_regclass('storage.buckets') is not null then
    perform fich.instalar_politicas_storage();
  end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- 5. Auxiliares de política y evaluación (internos)
-- ---------------------------------------------------------------------------------------------

-- Quien configura los métodos de una sede: administrador con segundo factor, o supervisor de la sede.
create function fich.exigir_sede_gestion(s l1.sesion, p_sede uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if not ((s.rol = 'admin_tenant' and s.mfa) or (s.rol = 'supervisor' and p_sede = any (s.sedes))) then
    raise exception 'Solo el administrador con segundo factor o el supervisor de la sede' using errcode = '42501';
  end if;
end
$$;

-- Geocerca vigente de la sede como jsonb: {fuente, tipo, anillo|centro, radio_m, modo, version}.
create function fich.geocerca_vigente(p_tenant uuid, p_sede uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  g fich.geocerca_sede;
  sd core.sede;
begin
  select * into sd from core.sede x where x.tenant_id = p_tenant and x.id = p_sede;
  if not found then return null; end if;
  select * into g from fich.geocerca_sede x where x.tenant_id = p_tenant and x.sede_id = p_sede order by x.version desc limit 1;
  if found and g.tipo = 'poligono' then
    return jsonb_build_object('fuente', 'poligono', 'tipo', 'poligono', 'anillo', g.anillo, 'modo', sd.geocerca_modo, 'version', g.version);
  elsif found then
    return jsonb_build_object('fuente', 'circulo', 'tipo', 'circulo', 'centro', jsonb_build_array(g.centro_lon, g.centro_lat),
                              'radio_m', g.radio_m, 'modo', sd.geocerca_modo, 'version', g.version);
  elsif sd.latitud is not null and sd.longitud is not null then
    return jsonb_build_object('fuente', 'sede', 'tipo', 'circulo', 'centro', jsonb_build_array(sd.longitud, sd.latitud),
                              'radio_m', sd.radio_geocerca_m, 'modo', sd.geocerca_modo, 'version', 0);
  end if;
  return jsonb_build_object('fuente', 'ninguna', 'tipo', null, 'modo', sd.geocerca_modo, 'version', 0);
end
$$;

-- Dentro, fuera o desconocida y distancia al borde (negativa dentro de la zona no se usa: se da valor absoluto).
-- Con precisión mayor que la admitida, o que no permite decidir, el resultado es «desconocida».
create function fich.evaluar_geocerca(p_geo jsonb, p_lat double precision, p_lon double precision, p_precision int, p_precision_max int)
returns jsonb
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  v_dentro boolean;
  v_d double precision;
  v_res text;
begin
  if p_lat is null or p_lon is null or p_geo is null or (p_geo ->> 'tipo') is null then
    return jsonb_build_object('resultado', 'desconocida', 'distancia_m', null);
  end if;
  if p_lat not between -90 and 90 or p_lon not between -180 and 180 then
    return jsonb_build_object('resultado', 'desconocida', 'distancia_m', null);
  end if;
  if p_geo ->> 'tipo' = 'circulo' then
    v_d := fich.dist_m(p_lat, p_lon, (p_geo -> 'centro' ->> 1)::double precision, (p_geo -> 'centro' ->> 0)::double precision);
    v_dentro := v_d <= (p_geo ->> 'radio_m')::double precision;
    v_d := abs(v_d - (p_geo ->> 'radio_m')::double precision);
  else
    v_dentro := fich.en_anillo(p_lat, p_lon, p_geo -> 'anillo');
    v_d := fich.dist_borde_m(p_lat, p_lon, p_geo -> 'anillo');
  end if;
  if p_precision is null or p_precision > p_precision_max then
    v_res := 'desconocida';
  elsif v_dentro and v_d >= p_precision then
    v_res := 'dentro';
  elsif not v_dentro and v_d > p_precision then
    v_res := 'fuera';
  else
    v_res := 'desconocida';
  end if;
  return jsonb_build_object('resultado', v_res, 'distancia_m', round(v_d));
end
$$;

-- Grado de garantía verificado (0 a 5). Base por método más refuerzos independientes, con tope en 5:
--   sesion_app 1, pin_kiosco 1, qr_dinamico 2, passkey 3 (4 con verificación de usuario del teléfono);
--   +1 si otra llave del teléfono refuerza al método principal; +1 si la geocerca está activa y dice «dentro».
-- La foto es evidencia, no identidad: no sube el grado (D-FICH-04).
create function fich.grado(p_metodo text, p_uv boolean, p_refuerzo boolean, p_dentro boolean) returns smallint
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select least(5, (case p_metodo
                     when 'sesion_app' then 1 when 'pin_kiosco' then 1 when 'qr_dinamico' then 2
                     when 'passkey' then case when p_uv then 4 else 3 end else 0 end)
                  + case when p_refuerzo then 1 else 0 end + case when p_dentro then 1 else 0 end)::smallint
$$;

create function fich.foto_requerida(p_event_id uuid, p_pct int) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select p_pct > 0 and (('x' || substr(encode(sha256(convert_to(p_event_id::text, 'UTF8')), 'hex'), 1, 8))::bit(32)::bigint % 100) < p_pct
$$;

-- Secreto de firma del cliente (se crea la primera vez que hace falta).
create function fich.secreto_de(p_tenant uuid) returns bytea
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v bytea;
begin
  select clave into v from fich.secreto where tenant_id = p_tenant;
  if v is null then
    insert into fich.secreto (tenant_id, clave) values (p_tenant, extensions.gen_random_bytes(32)) on conflict (tenant_id) do nothing;
    select clave into v from fich.secreto where tenant_id = p_tenant;
  end if;
  return v;
end
$$;

create function fich.firma_qr(p_tenant uuid, p_sede uuid, p_id uuid, p_exp bigint) returns text
language sql security definer set search_path = pg_catalog, pg_temp
as $$
  select encode(extensions.hmac(convert_to(format('qr|%s|%s|%s|%s', p_tenant, p_sede, p_id, p_exp), 'UTF8'),
                                fich.secreto_de(p_tenant), 'sha256'), 'hex')
$$;

create function fich.rechazar(p_tenant uuid, p_actor uuid, p_event uuid, p_worker uuid, p_metodo text, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform ledger.registrar_rechazo(p_tenant, 'fichaje_rechazado',
    jsonb_build_object('event_id', p_event, 'worker_ref', p_worker, 'metodo', p_metodo, 'motivo', p_motivo), p_actor);
  return jsonb_build_object('estado', 'rechazado', 'motivo', p_motivo);
end
$$;

revoke all on function fich.exigir_sede_gestion(l1.sesion, uuid), fich.geocerca_vigente(uuid, uuid),
  fich.evaluar_geocerca(jsonb, double precision, double precision, int, int), fich.grado(text, boolean, boolean, boolean),
  fich.foto_requerida(uuid, int), fich.secreto_de(uuid), fich.firma_qr(uuid, uuid, uuid, bigint),
  fich.rechazar(uuid, uuid, uuid, uuid, text, text), fich.dist_m(double precision, double precision, double precision, double precision),
  fich.en_anillo(double precision, double precision, jsonb), fich.dist_borde_m(double precision, double precision, jsonb),
  fich.anillo_valido(jsonb) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- 6. API: configuración y política
-- ---------------------------------------------------------------------------------------------

-- Parámetros de política que gobiernan los métodos de fichaje (para el formulario de la consola).
create function api.politica_fichaje(p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_pol jsonb;
  v_spec jsonb;
  v_tenant l1.politica_version;
  v_sede_v l1.politica_version;
  v_claves constant text[] := array['metodos_permitidos', 'g_minimo', 'biometria', 'qr_rotacion_s', 'qr_usos_max',
    'foto_fichaje_pct', 'foto_exigir', 'foto_retencion_dias', 'pin_longitud', 'pin_intentos_max', 'pin_bloqueo_min',
    'geocerca_precision_max_m', 'radio_geocerca_m'];
begin
  v_pol := l1.mi_politica(p_sede, null);
  select jsonb_object_agg(e.key, e.value) into v_spec
    from l1.politica_version p, jsonb_each(p.documento -> 'parametros') e
   where p.id = (v_pol -> 'versiones' ->> 'plataforma')::uuid and e.key = any (v_claves);
  select * into v_tenant from l1.politica_version p where p.id = (v_pol -> 'versiones' ->> 'tenant')::uuid;
  select * into v_sede_v from l1.politica_version p where p.id = (v_pol -> 'versiones' ->> 'sede')::uuid;
  return jsonb_build_object(
    'documento_tenant', v_tenant.documento, 'documento_sede', v_sede_v.documento,
    'valores', (select jsonb_object_agg(k, v_pol -> 'valores' -> k) from unnest(v_claves) k),
    'origen', (select jsonb_object_agg(k, v_pol -> 'origen' -> k) from unnest(v_claves) k),
    'parametros', v_spec,
    'delegables_sede', coalesce(v_tenant.documento -> 'delegables_sede', '[]'::jsonb),
    'hash', v_pol ->> 'hash');
end
$$;

-- Publica la política del cliente (sin sede) o de una sede. Envoltorio de l1.publicar_politica, que
-- exige administrador con segundo factor, valida contra la plantilla y deja rastro.
create function api.publicar_politica(p_documento jsonb, p_sede uuid default null) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select l1.publicar_politica(p_documento, p_sede) $$;

-- Todo lo que el teléfono o la tableta necesitan de la sede para fichar: métodos admitidos, foto,
-- geocerca (para avisar antes de fichar, sin enviar nada) y QR/PIN.
create function api.config_fichaje(p_sede uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_sede uuid := p_sede;
  v_pol jsonb;
  w core.trabajador;
begin
  if v_sede is null then
    select * into w from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario and t.estado <> 'baja' order by t.creado_en limit 1;
    v_sede := w.sede_id;
  end if;
  if v_sede is null or not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = v_sede) then
    raise exception 'Sede no válida' using errcode = '42501';
  end if;
  if s.rol = 'supervisor' and not v_sede = any (s.sedes) then
    raise exception 'Sede fuera del ámbito' using errcode = '42501';
  end if;
  if s.rol = 'operario' and not exists (select 1 from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario and t.sede_id = v_sede) then
    raise exception 'Sede fuera del ámbito' using errcode = '42501';
  end if;
  v_pol := l1.politica_vigente(s.tenant, v_sede, clock_timestamp());
  return jsonb_build_object(
    'sede_id', v_sede,
    'modulo', app.modulo_activo_en(s.tenant, 'metodos_fichaje'),
    'metodos', case when app.modulo_activo_en(s.tenant, 'metodos_fichaje') then v_pol -> 'valores' -> 'metodos_permitidos' else '["sesion_app"]'::jsonb end,
    'g_minimo', v_pol -> 'valores' -> 'g_minimo',
    'biometria', v_pol -> 'valores' -> 'biometria',
    'foto_pct', v_pol -> 'valores' -> 'foto_fichaje_pct',
    'foto_exigir', v_pol -> 'valores' -> 'foto_exigir',
    'pin_longitud', v_pol -> 'valores' -> 'pin_longitud',
    'qr_rotacion_s', v_pol -> 'valores' -> 'qr_rotacion_s',
    'geocerca', fich.geocerca_vigente(s.tenant, v_sede),
    'precision_max_m', v_pol -> 'valores' -> 'geocerca_precision_max_m',
    'politica_hash', v_pol ->> 'hash');
end
$$;

-- Geocerca de la sede: dibujo del administrador. Versiona; el modo (apagada, avisar, exigir) vive en la sede.
create function api.fijar_geocerca(p_sede uuid, p_tipo text, p_anillo jsonb, p_centro_lat numeric, p_centro_lon numeric,
                                   p_radio_m int, p_modo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_ver int;
  v_lat numeric; v_lon numeric;
begin
  perform core.exigir_admin_mfa(s);
  perform app.exigir_modulo('metodos_fichaje');
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_modo is null or p_modo not in ('off', 'avisar', 'exigir') then
    raise exception 'Modo de geocerca no válido' using errcode = '22023';
  end if;
  if p_tipo = 'poligono' then
    if not fich.anillo_valido(p_anillo) then
      raise exception 'El polígono no es válido (cerrado, de 4 a 200 puntos y de hasta 5 km)' using errcode = '22023';
    end if;
    select avg((p -> 1)::text::numeric), avg((p -> 0)::text::numeric) into v_lat, v_lon from jsonb_array_elements(p_anillo) p;
  elsif p_tipo = 'circulo' then
    if p_centro_lat not between -90 and 90 or p_centro_lon not between -180 and 180 or p_radio_m not between 20 and 5000 then
      raise exception 'Círculo no válido' using errcode = '22023';
    end if;
    v_lat := p_centro_lat; v_lon := p_centro_lon;
  else
    raise exception 'Tipo de geocerca no válido' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('geocerca:' || s.tenant || ':' || p_sede, 0));
  select coalesce(max(g.version), 0) + 1 into v_ver from fich.geocerca_sede g where g.tenant_id = s.tenant and g.sede_id = p_sede;
  insert into fich.geocerca_sede (tenant_id, sede_id, version, tipo, anillo, centro_lat, centro_lon, radio_m, creada_por)
  values (s.tenant, p_sede, v_ver, p_tipo, case when p_tipo = 'poligono' then p_anillo end,
          case when p_tipo = 'circulo' then p_centro_lat end, case when p_tipo = 'circulo' then p_centro_lon end,
          case when p_tipo = 'circulo' then p_radio_m end, s.actor);
  update core.sede set latitud = round(v_lat, 6), longitud = round(v_lon, 6), geocerca_modo = p_modo
   where tenant_id = s.tenant and id = p_sede;
  perform dispositivos.auditar(s.tenant, s.usuario, 'geocerca.fijar', 'core.sede:' || p_sede, null,
    jsonb_build_object('version', v_ver, 'tipo', p_tipo, 'modo', p_modo));
  return jsonb_build_object('estado', 'guardada', 'version', v_ver);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. API: QR dinámico
-- ---------------------------------------------------------------------------------------------

-- La tableta de la sede pide el código vigente. Mientras no caduque ni se agote devuelve el mismo;
-- si se agotó o está por caducar, emite otro. Formato K1.<id>.<expira>.<firma>.
create function api.emitir_qr(p_sede uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_pol jsonb;
  q fich.qr_emitido;
  v_rot int;
  v_max int;
  v_exp bigint;
begin
  perform app.exigir_modulo('metodos_fichaje');
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if not ((s.rol = 'admin_tenant' and s.mfa) or (s.rol = 'supervisor' and p_sede = any (s.sedes))) then
    raise exception 'Solo el supervisor de la sede o el administrador con segundo factor muestran el código' using errcode = '42501';
  end if;
  v_pol := l1.politica_vigente(s.tenant, p_sede, clock_timestamp());
  if not coalesce(v_pol -> 'valores' -> 'metodos_permitidos' ? 'qr_dinamico', false) then
    raise exception 'La sede no admite el QR dinámico' using errcode = '42501';
  end if;
  v_rot := (v_pol -> 'valores' ->> 'qr_rotacion_s')::int;
  v_max := (v_pol -> 'valores' ->> 'qr_usos_max')::int;
  perform pg_advisory_xact_lock(hashtextextended('qr:' || s.tenant || ':' || p_sede, 0));
  select * into q from fich.qr_emitido x
   where x.tenant_id = s.tenant and x.sede_id = p_sede and x.usos < x.usos_max
     and x.caduca_en > clock_timestamp() + make_interval(secs => greatest(2, v_rot / 5))
   order by x.emitido_en desc limit 1;
  if not found then
    insert into fich.qr_emitido (tenant_id, sede_id, caduca_en, usos_max, emitido_por)
    values (s.tenant, p_sede, clock_timestamp() + make_interval(secs => v_rot), v_max, s.actor)
    returning * into q;
  end if;
  v_exp := floor(extract(epoch from q.caduca_en))::bigint;
  return jsonb_build_object('token', format('K1.%s.%s.%s', q.id, v_exp, fich.firma_qr(s.tenant, p_sede, q.id, v_exp)),
                            'caduca_en', q.caduca_en, 'rotacion_s', v_rot, 'usos', q.usos, 'usos_max', q.usos_max,
                            'ahora', clock_timestamp());
end
$$;

-- El trabajador canjea el código que escaneó: firma, vigencia, sede, no reutilizable. Devuelve un
-- canje que api.fichar consume al registrar el evento (válido unos minutos).
create function api.canjear_qr(p_token text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_p text[];
  v_id uuid;
  v_exp bigint;
  q fich.qr_emitido;
  w core.trabajador;
  v_canje uuid;
  v_motivo text;
begin
  perform app.exigir_modulo('metodos_fichaje');
  if p_token is null or p_token !~ '^K1\.[0-9a-f-]{36}\.[0-9]{1,12}\.[0-9a-f]{64}$' then
    return fich.rechazar(s.tenant, s.actor, null, null, 'qr_dinamico', 'qr_ilegible');
  end if;
  v_p := string_to_array(p_token, '.');
  v_id := v_p[2]::uuid;
  v_exp := v_p[3]::bigint;
  select * into q from fich.qr_emitido x where x.tenant_id = s.tenant and x.id = v_id for update;
  if not found then
    return fich.rechazar(s.tenant, s.actor, null, null, 'qr_dinamico', 'qr_desconocido');
  end if;
  if v_p[4] <> fich.firma_qr(s.tenant, q.sede_id, q.id, v_exp) then
    return fich.rechazar(s.tenant, s.actor, null, null, 'qr_dinamico', 'qr_firma_no_valida');
  end if;
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.user_id = s.usuario and t.sede_id = q.sede_id and t.estado <> 'baja' limit 1;
  if not found then
    return fich.rechazar(s.tenant, s.actor, null, null, 'qr_dinamico', 'qr_de_otra_sede');
  end if;
  if clock_timestamp() > q.caduca_en or floor(extract(epoch from q.caduca_en))::bigint <> v_exp then
    v_motivo := 'qr_caducado';
  elsif q.usos >= q.usos_max then
    v_motivo := 'qr_agotado';
  elsif exists (select 1 from fich.qr_canje c where c.tenant_id = s.tenant and c.qr_id = q.id and c.worker_ref = w.worker_ref) then
    v_motivo := 'qr_ya_usado_por_ti';
  end if;
  if v_motivo is not null then
    return fich.rechazar(s.tenant, s.actor, null, w.worker_ref, 'qr_dinamico', v_motivo);
  end if;
  insert into fich.qr_canje (tenant_id, qr_id, worker_ref, sede_id) values (s.tenant, q.id, w.worker_ref, q.sede_id)
  returning id into v_canje;
  update fich.qr_emitido set usos = usos + 1 where id = q.id;
  return jsonb_build_object('estado', 'canjeado', 'canje_id', v_canje, 'sede_id', q.sede_id, 'worker_ref', w.worker_ref,
                            'valido_s', 600);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. API: PIN de tableta
-- ---------------------------------------------------------------------------------------------

create function fich.guardar_pin(p_tenant uuid, p_trabajador uuid, p_pin text, p_actor uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  insert into fich.pin_trabajador (tenant_id, trabajador_id, resumen, cambiado_por)
  values (p_tenant, p_trabajador, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)), p_actor)
  on conflict (tenant_id, trabajador_id) do update
    set resumen = excluded.resumen, intentos = 0, bloqueado_hasta = null, cambiado_en = now(), cambiado_por = excluded.cambiado_por;
end
$$;
revoke all on function fich.guardar_pin(uuid, uuid, text, uuid) from public, anon, authenticated, service_role;

-- Pone o cambia el PIN de un trabajador. Si no se da uno, se genera y se devuelve UNA vez: no se guarda en claro.
create function api.fijar_pin(p_worker_ref uuid, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_len int;
  v_pin text := p_pin;
begin
  perform app.exigir_modulo('metodos_fichaje');
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found then
    raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
  end if;
  perform fich.exigir_sede_gestion(s, w.sede_id);
  v_len := (l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp()) -> 'valores' ->> 'pin_longitud')::int;
  if v_pin is null then
    v_pin := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % (10::numeric ^ v_len)::bigint)::text, v_len, '0');
  end if;
  if v_pin !~ '^[0-9]+$' or length(v_pin) <> v_len then
    raise exception 'El PIN debe tener % cifras', v_len using errcode = '22023';
  end if;
  if v_pin ~ '^(.)\1+$' or v_pin in ('1234', '4321', '12345', '123456', '0123', '1234567', '12345678') then
    raise exception 'PIN demasiado fácil de adivinar' using errcode = '22023';
  end if;
  perform fich.guardar_pin(s.tenant, w.id, v_pin, s.actor);
  return jsonb_build_object('estado', 'guardado', 'pin', case when p_pin is null then v_pin end);
end
$$;

-- Tableta de la sede: plantilla de personas para elegirse en pantalla y política. No lleva PIN ni resumen.
create function api.kiosco_plantilla(p_sede uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('metodos_fichaje');
  perform fich.exigir_sede_gestion(s, p_sede);
  return jsonb_build_object(
    'sede', (select jsonb_build_object('id', x.id, 'nombre', x.nombre, 'zona_horaria', x.zona_horaria) from core.sede x where x.tenant_id = s.tenant and x.id = p_sede),
    'config', api.config_fichaje(p_sede),
    'personas', coalesce((select jsonb_agg(jsonb_build_object('worker_ref', w.worker_ref, 'nombre', core.nombre_de(w.id),
                    'con_pin', exists (select 1 from fich.pin_trabajador p where p.tenant_id = w.tenant_id and p.trabajador_id = w.id))
                    order by core.nombre_de(w.id))
                  from core.trabajador w where w.tenant_id = s.tenant and w.sede_id = p_sede and w.estado <> 'baja'), '[]'::jsonb));
end
$$;

-- Qué trabajadores de la sede tienen PIN (para la consola).
create function api.pines_de_sede(p_sede uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform fich.exigir_sede_gestion(s, p_sede);
  return coalesce((select jsonb_agg(jsonb_build_object('worker_ref', w.worker_ref, 'nombre', core.nombre_de(w.id),
            'con_pin', p.trabajador_id is not null, 'cambiado_en', p.cambiado_en, 'bloqueado_hasta', p.bloqueado_hasta,
            'passkeys', (select count(*) from fich.passkey k where k.tenant_id = w.tenant_id and k.trabajador_id = w.id and k.revocada_en is null))
            order by core.nombre_de(w.id))
     from core.trabajador w left join fich.pin_trabajador p on p.tenant_id = w.tenant_id and p.trabajador_id = w.id
    where w.tenant_id = s.tenant and w.sede_id = p_sede and w.estado <> 'baja'), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. API: llave del teléfono (passkey). Las funciones de servicio solo las ejecuta la función de borde.
-- ---------------------------------------------------------------------------------------------

create function api.passkey_contexto(p_usuario uuid, p_tipo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_id uuid;
  v_ch text := translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=' || chr(10), '-_');
  v_pol jsonb;
begin
  if p_tipo not in ('registro', 'autenticacion') then
    raise exception 'Tipo no válido' using errcode = '22023';
  end if;
  select * into w from core.trabajador t where t.user_id = p_usuario and t.estado <> 'baja' order by t.creado_en limit 1;
  if not found then
    raise exception 'El usuario no es un trabajador' using errcode = '42501';
  end if;
  perform app.exigir_modulo_en(w.tenant_id, 'metodos_fichaje');
  v_pol := l1.politica_vigente(w.tenant_id, w.sede_id, clock_timestamp());
  if not coalesce(v_pol -> 'valores' -> 'metodos_permitidos' ? 'passkey', false) then
    raise exception 'La sede no admite la llave del teléfono' using errcode = '42501';
  end if;
  insert into fich.passkey_reto (tenant_id, usuario, tipo, challenge, caduca_en)
  values (w.tenant_id, p_usuario, p_tipo, v_ch, clock_timestamp() + interval '5 minutes') returning id into v_id;
  return jsonb_build_object('reto_id', v_id, 'challenge', v_ch, 'worker_ref', w.worker_ref, 'trabajador_id', w.id,
    'sede_id', w.sede_id, 'biometria', coalesce((v_pol -> 'valores' ->> 'biometria')::boolean, false),
    'credenciales', coalesce((select jsonb_agg(jsonb_build_object('id', k.credential_id, 'transportes', k.transportes))
                               from fich.passkey k where k.tenant_id = w.tenant_id and k.trabajador_id = w.id and k.revocada_en is null), '[]'::jsonb));
end
$$;

-- Consume un reto (un solo uso, 5 minutos) y devuelve su challenge.
create function api.passkey_reto_consumir(p_reto uuid, p_usuario uuid, p_tipo text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r fich.passkey_reto;
begin
  update fich.passkey_reto set usado = true
   where id = p_reto and usuario = p_usuario and tipo = p_tipo and not usado and caduca_en > clock_timestamp()
  returning * into r;
  if not found then
    raise exception 'Reto desconocido, usado o caducado' using errcode = '22023';
  end if;
  return r.challenge;
end
$$;

create function api.passkey_guardar(p_usuario uuid, p_credential_id text, p_clave_publica text, p_contador bigint,
                                    p_transportes text[], p_nombre text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador;
  v_id uuid;
begin
  select * into w from core.trabajador t where t.user_id = p_usuario and t.estado <> 'baja' order by t.creado_en limit 1;
  if not found then
    raise exception 'El usuario no es un trabajador' using errcode = '42501';
  end if;
  insert into fich.passkey (tenant_id, trabajador_id, credential_id, clave_publica, contador, transportes, nombre)
  values (w.tenant_id, w.id, p_credential_id, p_clave_publica, coalesce(p_contador, 0), coalesce(p_transportes, '{}'),
          coalesce(nullif(btrim(p_nombre), ''), 'Mi teléfono'))
  returning id into v_id;
  return v_id;
end
$$;

create function api.passkey_credencial(p_usuario uuid, p_credential_id text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  k fich.passkey;
begin
  select p.* into k from fich.passkey p join core.trabajador t on t.tenant_id = p.tenant_id and t.id = p.trabajador_id
   where p.credential_id = p_credential_id and t.user_id = p_usuario and p.revocada_en is null;
  if not found then
    raise exception 'Llave desconocida o revocada' using errcode = '42501';
  end if;
  return jsonb_build_object('passkey_id', k.id, 'credential_id', k.credential_id, 'clave_publica', k.clave_publica,
                            'contador', k.contador, 'transportes', k.transportes);
end
$$;

create function api.passkey_prueba_crear(p_usuario uuid, p_passkey uuid, p_contador bigint, p_uv boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  k fich.passkey;
  w core.trabajador;
  v_id uuid;
begin
  select p.* into k from fich.passkey p join core.trabajador t on t.tenant_id = p.tenant_id and t.id = p.trabajador_id
   where p.id = p_passkey and t.user_id = p_usuario and p.revocada_en is null;
  if not found then
    raise exception 'Llave desconocida o revocada' using errcode = '42501';
  end if;
  select * into w from core.trabajador t where t.tenant_id = k.tenant_id and t.id = k.trabajador_id;
  update fich.passkey set contador = greatest(contador, coalesce(p_contador, 0)), ultimo_uso = clock_timestamp() where id = k.id;
  insert into fich.passkey_prueba (tenant_id, worker_ref, sede_id, passkey_id, verificacion_usuario)
  values (k.tenant_id, w.worker_ref, w.sede_id, k.id, coalesce(p_uv, false)) returning id into v_id;
  return jsonb_build_object('prueba_id', v_id, 'worker_ref', w.worker_ref, 'verificacion_usuario', coalesce(p_uv, false));
end
$$;

create function api.mis_passkeys() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nombre', k.nombre, 'creada_en', k.creada_en,
            'ultimo_uso', k.ultimo_uso, 'revocada_en', k.revocada_en) order by k.creada_en)
     from fich.passkey k join core.trabajador t on t.tenant_id = k.tenant_id and t.id = k.trabajador_id
    where k.tenant_id = s.tenant and t.user_id = s.usuario), '[]'::jsonb);
end
$$;

create function api.revocar_passkey(p_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_n int;
begin
  update fich.passkey k set revocada_en = now()
    from core.trabajador t
   where k.id = p_id and k.tenant_id = s.tenant and k.revocada_en is null and t.tenant_id = k.tenant_id and t.id = k.trabajador_id
     and (t.user_id = s.usuario or (s.rol = 'admin_tenant' and s.mfa) or (s.rol = 'supervisor' and t.sede_id = any (s.sedes)));
  get diagnostics v_n = row_count;
  return v_n > 0;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 10. API: fichar
-- ---------------------------------------------------------------------------------------------

-- Registra un fichaje con su evidencia. evidencia puede traer:
--   qr_canje (uuid)            canje de api.canjear_qr, con declared_metodo qr_dinamico
--   pin (texto)                con declared_metodo pin_kiosco (lo envía la tableta de la sede)
--   passkey_prueba (uuid)      con declared_metodo passkey, o como refuerzo de otro método
--   posicion {lat, lon, precision_m}   solo en el instante de fichar; no se guarda
--   foto {ruta, sha256, bytes} objeto ya subido a Storage
-- Un rechazo no lanza error: devuelve {estado: rechazado, motivo}, queda en la cadena de rechazos del
-- cliente y la cola del teléfono lo trata como definitivo.
create function api.fichar(p_contenido text, p_turno_ref uuid default null, p_evidencia jsonb default '{}'::jsonb) returns jsonb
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
  j jsonb;
  t l4.turno_asignado;
  v_vmot text;
  v_dup boolean;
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
    if to_regclass('storage.objects') is not null then
      execute 'select exists (select 1 from storage.objects where bucket_id = ''fichaje-fotos'' and name = $1)' into v_dup using v_ruta;
      if not v_dup then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_no_subida');
      end if;
    end if;
  elsif v_req then
    if coalesce((v_val ->> 'foto_exigir')::boolean, false) then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'foto_obligatoria');
    end if;
    v_avisos := array_append(v_avisos, 'falta_foto');
  end if;

  -- 5. Grado verificado frente al mínimo de la sede.
  v_g := fich.grado(v_metodo, v_uv, v_refuerzo is not null, coalesce(v_res = 'dentro', false));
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
                                   geocerca_modo, distancia_m, precision_m, foto_requerida, foto, avisos, politica_hash)
    values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_metodo, c.g_level_declarado, v_g, v_refuerzo, v_res, v_modo,
            (v_geo_res ->> 'distancia_m')::int, v_prec, v_req, v_foto is not null, v_avisos, v_pol ->> 'hash')
    on conflict (tenant_id, event_id) do nothing;
    if v_canje.id is not null then update fich.qr_canje set evento_id = c.event_id where id = v_canje.id; end if;
    if v_prueba.id is not null then update fich.passkey_prueba set evento_id = c.event_id where id = v_prueba.id; end if;
    if v_foto is not null then
      insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta, v_foto ->> 'sha256', (v_foto ->> 'bytes')::int,
              case when v_metodo = 'pin_kiosco' then 'tableta' when v_pct >= 100 then 'sistematica' else 'aleatoria' end)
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

-- Camino de eventos que no son entrada ni salida: igual que antes de esta migración.
create function api.registrar_fichaje_simple(p_contenido text, p_turno_ref uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return ledger.ingerir_evento(p_contenido);
end
$$;

-- La antigua puerta pasa por la nueva: sin evidencia, solo entra lo que la política admite sin ella.
create or replace function api.registrar_fichaje(p_contenido text, p_turno_ref uuid default null) returns jsonb
language sql security invoker set search_path = pg_catalog, pg_temp
as $$ select api.fichar(p_contenido, p_turno_ref, '{}'::jsonb) $$;

-- ---------------------------------------------------------------------------------------------
-- 11. API: lectura de fichajes con su evidencia y retención de fotos
-- ---------------------------------------------------------------------------------------------

create function api.fichajes_con_evidencia(p_desde timestamptz, p_hasta timestamptz, p_sede uuid default null, p_limite int default 200)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta - p_desde > interval '62 days' then
    raise exception 'Periodo no válido (máximo 62 días)' using errcode = '22023';
  end if;
  if s.rol = 'operario' then
    null;
  elsif s.rol = 'supervisor' and p_sede is not null and not p_sede = any (s.sedes) then
    raise exception 'Sede fuera del ámbito' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(r.fila order by r.t desc)
      from (
        select e.t_wall as t, jsonb_build_object(
                 'seq', e.seq, 'event_id', e.event_id, 'worker_ref', e.worker_ref, 'nombre', core.nombre_de(w.id),
                 'tipo', e.event_type, 't_wall', e.t_wall, 'metodo_declarado', e.metodo_declarado, 'g_declarado', e.g_level_declarado,
                 'sede_id', w.sede_id, 'metodo', v.metodo, 'g_verificado', v.g_verificado, 'refuerzo', v.refuerzo,
                 'geocerca', v.geocerca, 'geocerca_modo', v.geocerca_modo, 'distancia_m', v.distancia_m, 'avisos', coalesce(v.avisos, '{}'),
                 'foto_requerida', coalesce(v.foto_requerida, false),
                 'foto', case when f.event_id is null or fb.event_id is not null then null
                              else jsonb_build_object('ruta', f.ruta, 'sha256', f.sha256, 'bytes', f.bytes, 'motivo', f.motivo) end) as fila
          from ledger.evento e
          join core.trabajador w on w.tenant_id = e.tenant_id and w.worker_ref = e.worker_ref
          left join fich.verificacion v on v.tenant_id = e.tenant_id and v.event_id = e.event_id
          left join fich.foto f on f.tenant_id = e.tenant_id and f.event_id = e.event_id
          left join fich.foto_borrada fb on fb.tenant_id = e.tenant_id and fb.event_id = e.event_id
         where e.tenant_id = s.tenant and e.event_type in ('entrada', 'salida') and e.t_wall >= p_desde and e.t_wall < p_hasta
           and (p_sede is null or w.sede_id = p_sede)
           and (s.rol in ('admin_tenant', 'dispatcher')
                or (s.rol = 'supervisor' and w.sede_id = any (s.sedes))
                or (s.rol = 'operario' and w.user_id = s.usuario))
         order by e.t_wall desc
         limit least(greatest(coalesce(p_limite, 200), 1), 1000)) r), '[]'::jsonb);
end
$$;

-- Fotos pasadas del plazo de retención de la política: el administrador las borra de Storage y las marca.
create function api.fotos_vencidas() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  return coalesce((select jsonb_agg(jsonb_build_object('event_id', f.event_id, 'ruta', f.ruta) order by f.creada_en)
    from fich.foto f
   where f.tenant_id = s.tenant
     and not exists (select 1 from fich.foto_borrada b where b.tenant_id = f.tenant_id and b.event_id = f.event_id)
     and f.creada_en < now() - make_interval(days => (l1.politica_vigente(s.tenant, f.sede_id, clock_timestamp()) -> 'valores' ->> 'foto_retencion_dias')::int)),
    '[]'::jsonb);
end
$$;

create function api.marcar_foto_borrada(p_event_id uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform core.exigir_admin_mfa(s);
  if not exists (select 1 from fich.foto f where f.tenant_id = s.tenant and f.event_id = p_event_id) then
    return false;
  end if;
  insert into fich.foto_borrada (tenant_id, event_id, borrada_por) values (s.tenant, p_event_id, s.actor) on conflict do nothing;
  return true;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 12. Permisos
-- ---------------------------------------------------------------------------------------------

-- Solo las funciones de esta migración: las anteriores conservan sus permisos.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as f from pg_proc p
            where p.pronamespace = 'api'::regnamespace
              and p.proname in ('fichar', 'registrar_fichaje_simple', 'politica_fichaje', 'publicar_politica', 'config_fichaje',
                'fijar_geocerca', 'emitir_qr', 'canjear_qr', 'fijar_pin', 'kiosco_plantilla', 'pines_de_sede', 'mis_passkeys',
                'revocar_passkey', 'fichajes_con_evidencia', 'fotos_vencidas', 'marcar_foto_borrada', 'passkey_contexto',
                'passkey_reto_consumir', 'passkey_guardar', 'passkey_credencial', 'passkey_prueba_crear')
  loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', r.f);
  end loop;
end $$;
-- La puerta antigua y las nuevas de usuario.
grant execute on function
  api.registrar_fichaje(text, uuid), api.fichar(text, uuid, jsonb), api.registrar_fichaje_simple(text, uuid),
  api.politica_fichaje(uuid), api.publicar_politica(jsonb, uuid), api.config_fichaje(uuid),
  api.fijar_geocerca(uuid, text, jsonb, numeric, numeric, int, text),
  api.emitir_qr(uuid), api.canjear_qr(text),
  api.fijar_pin(uuid, text), api.kiosco_plantilla(uuid), api.pines_de_sede(uuid),
  api.mis_passkeys(), api.revocar_passkey(uuid),
  api.fichajes_con_evidencia(timestamptz, timestamptz, uuid, int), api.fotos_vencidas(), api.marcar_foto_borrada(uuid)
  to authenticated;
-- Solo la función de borde (rol de servicio) crea retos y pruebas de llave.
grant execute on function
  api.passkey_contexto(uuid, text), api.passkey_reto_consumir(uuid, uuid, text),
  api.passkey_guardar(uuid, text, text, bigint, text[], text), api.passkey_credencial(uuid, text),
  api.passkey_prueba_crear(uuid, uuid, bigint, boolean)
  to service_role;
revoke execute on function api.registrar_fichaje_simple(text, uuid) from authenticated;
grant usage on schema api to service_role;
