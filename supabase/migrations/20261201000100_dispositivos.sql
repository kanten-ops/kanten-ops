-- Subetapa 1.3: dispositivos, verificador SDM y provisión (pasos 1 a 6 de la nota de
-- descubrimiento docs/descubrimiento/1_3_dispositivos_y_verificador.md).
-- Fuentes: docs/PLAN_FASE_1.md (secciones 4, 6, 7 y 8), D-030, D-036, D-039, D-054 y el plan de
-- pruebas de L1 (L1-S-01 a S-06, S-08, S-23 a S-26, S-39, F-28, F-29, F-31).
--
-- Reglas que esta migración impone:
--  1. El verificador SDM/SUN (AN12196) y la derivación de claves por UID (AN10922) viven aquí, en
--     PL/pgSQL con pgcrypto, para que la decisión de contador y la escritura en el libro ocurran en
--     una sola transacción. Los vectores salen de un oráculo independiente (scripts/sdm_oraculo.py).
--  2. La clave maestra de placas de cada cliente nunca se guarda en claro: se guarda envuelta
--     (AES-256-CBC más HMAC-SHA256) con una clave de envoltura que la base no guarda y que solo
--     recibe, por transacción, el servicio de confianza (parámetro de sesión kanten.kek_sdm).
--  3. La firma ECDSA P-256 del dispositivo la verifica la función de borde con WebCrypto (la base no
--     tiene ECDSA). Por eso las funciones que marcan una firma como verificada solo las ejecuta el
--     rol kanten_borde, cuya credencial forma parte de la base de confianza y revisa el revisor.
--  4. Todas las tablas del esquema dispositivos llevan tenant_id, RLS y políticas solo de lectura.
--     Toda escritura pasa por funciones con search_path fijo. Las acciones de ciclo de vida van a
--     la cadena de auditoría inmutable (ledger.registrar_auditoria) con el actor seudonimizado.
--  5. Del núcleo del libro solo cambian dos funciones, sin tocar la fórmula del hash:
--     ledger.extraer admite la clave opcional "sdm" (el mensaje de la placa entra así en el
--     contenido firmado) y ledger.ingerir_evento rechaza los dispositivos registrados, el mensaje
--     de placa sin verificar y, si el cliente lo activa, todo evento de aparato sin firma.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'kanten_borde') then
    -- Sin login en la migración. En cada entorno se le da credencial fuera del repositorio.
    create role kanten_borde nologin noinherit;
  end if;
end $$;

create schema dispositivos;
revoke all on schema dispositivos from public;
grant usage on schema dispositivos to authenticated, kanten_borde;

-- ---------------------------------------------------------------------------
-- Criptografía de la placa (kanten-sdm-v1). Internas: ningún rol de la API las ejecuta.
-- ---------------------------------------------------------------------------

create function dispositivos.ceros(p_n int) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select decode(repeat('00', p_n), 'hex') $$;

create function dispositivos.aes_ecb(p_k bytea, p_b bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
begin
  if octet_length(p_k) <> 16 or octet_length(p_b) <> 16 then
    raise exception 'AES-128 necesita clave y bloque de 16 bytes' using errcode = '22023';
  end if;
  return extensions.encrypt(p_b, p_k, 'aes-ecb/pad:none');
end
$$;

create function dispositivos.aes_ecb_descifrar(p_k bytea, p_c bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
begin
  if octet_length(p_k) <> 16 or octet_length(p_c) <> 16 then
    raise exception 'AES-128 necesita clave y bloque de 16 bytes' using errcode = '22023';
  end if;
  return extensions.decrypt(p_c, p_k, 'aes-ecb/pad:none');
end
$$;

create function dispositivos.xor(p_a bytea, p_b bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
declare
  r bytea := p_a;
  i int;
begin
  if octet_length(p_a) <> octet_length(p_b) then
    raise exception 'XOR de longitudes distintas' using errcode = '22023';
  end if;
  for i in 0 .. octet_length(p_a) - 1 loop
    r := set_byte(r, i, get_byte(p_a, i) # get_byte(p_b, i));
  end loop;
  return r;
end
$$;

-- Duplicación en GF(2^128) para las subclaves de CMAC (RFC 4493, 2.3).
create function dispositivos.dbl(p bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
declare
  r bytea := p;
  i int;
  b int;
  acarreo int := 0;
begin
  for i in reverse 15 .. 0 loop
    b := get_byte(p, i);
    r := set_byte(r, i, ((b << 1) & 255) | acarreo);
    acarreo := b >> 7;
  end loop;
  if get_byte(p, 0) >= 128 then
    r := set_byte(r, 15, get_byte(r, 15) # 135);
  end if;
  return r;
end
$$;

-- AES-CMAC (RFC 4493).
create function dispositivos.cmac(p_k bytea, p_m bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
declare
  k1 bytea;
  k2 bytea;
  v_len int := octet_length(p_m);
  n int;
  completo boolean;
  ultimo bytea;
  x bytea := dispositivos.ceros(16);
  i int;
begin
  k1 := dispositivos.dbl(dispositivos.aes_ecb(p_k, dispositivos.ceros(16)));
  k2 := dispositivos.dbl(k1);
  n := (v_len + 15) / 16;
  if n = 0 then
    n := 1;
    completo := false;
  else
    completo := v_len % 16 = 0;
  end if;
  if completo then
    ultimo := dispositivos.xor(substr(p_m, (n - 1) * 16 + 1, 16), k1);
  else
    ultimo := substr(p_m, (n - 1) * 16 + 1) || '\x80'::bytea;
    ultimo := dispositivos.xor(ultimo || dispositivos.ceros(16 - octet_length(ultimo)), k2);
  end if;
  for i in 1 .. n - 1 loop
    x := dispositivos.aes_ecb(p_k, dispositivos.xor(x, substr(p_m, (i - 1) * 16 + 1, 16)));
  end loop;
  return dispositivos.aes_ecb(p_k, dispositivos.xor(x, ultimo));
end
$$;

-- Diversificación AES-128 de AN10922: D = 01 || M rellenado a 32 bytes, K2 si hubo relleno y K1 si
-- no, y CBC-MAC con IV cero. Coincide con CMAC solo cuando 16 < |D| <= 32, de modo que se escribe
-- aparte para no depender de esa coincidencia.
create function dispositivos.an10922(p_k bytea, p_m bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
declare
  d bytea := '\x01'::bytea || p_m;
  k1 bytea;
  sub bytea;
begin
  if octet_length(p_m) > 31 then
    raise exception 'AN10922: M admite como máximo 31 bytes' using errcode = '22023';
  end if;
  k1 := dispositivos.dbl(dispositivos.aes_ecb(p_k, dispositivos.ceros(16)));
  if octet_length(d) < 32 then
    d := d || '\x80'::bytea || dispositivos.ceros(31 - octet_length(d));
    sub := dispositivos.dbl(k1);
  else
    sub := k1;
  end if;
  return dispositivos.aes_ecb(p_k, dispositivos.xor(dispositivos.aes_ecb(p_k, substr(d, 1, 16)),
                                                    dispositivos.xor(substr(d, 17, 16), sub)));
end
$$;

-- MAC de SDM (AN12196): clave de sesión con SV2 = 3CC3 0001 0080 || UID || contador (LSB primero)
-- y CMAC de la entrada, truncado a los bytes de índice impar.
create function dispositivos.sdm_mac(p_kfile bytea, p_uid bytea, p_ctr_le bytea, p_entrada bytea) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
declare
  t bytea;
  r bytea := ''::bytea;
  i int;
begin
  if octet_length(p_uid) <> 7 or octet_length(p_ctr_le) <> 3 then
    raise exception 'SDM: UID de 7 bytes y contador de 3' using errcode = '22023';
  end if;
  t := dispositivos.cmac(dispositivos.cmac(p_kfile, '\x3cc300010080'::bytea || p_uid || p_ctr_le), p_entrada);
  for i in 0 .. 7 loop
    r := r || substr(t, 2 * i + 2, 1);
  end loop;
  return r;
end
$$;

-- Claves de Kanten. Metadatos (ranura 1): una por cliente y versión de maestra, porque PICCData se
-- descifra antes de conocer el UID. Resto de ranuras: por UID, época y número de clave.
create function dispositivos.k_meta(p_maestra bytea) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select dispositivos.an10922(p_maestra, convert_to('KANTEN-SDM-META1', 'UTF8')) $$;

create function dispositivos.k_placa(p_maestra bytea, p_uid bytea, p_epoca int, p_n int) returns bytea
language plpgsql immutable strict set search_path = pg_catalog, pg_temp
as $$
begin
  if p_n not between 0 and 4 or octet_length(p_uid) <> 7 or p_epoca < 1 then
    raise exception 'Derivación: ranura 0 a 4, UID de 7 bytes y época positiva' using errcode = '22023';
  end if;
  if p_n = 1 then
    return dispositivos.k_meta(p_maestra);
  end if;
  return dispositivos.an10922(p_maestra, p_uid || int4send(p_epoca) || set_byte('\x00'::bytea, 0, p_n)
                                         || convert_to('KANTEN-SDM', 'UTF8'));
end
$$;

-- Comparación sin atajo por prefijo: se comparan los resúmenes, no los bytes.
create function dispositivos.iguales(p_a bytea, p_b bytea) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select p_a is not null and p_b is not null and sha256(p_a) = sha256(p_b) $$;

-- ---------------------------------------------------------------------------
-- Clave maestra envuelta
-- ---------------------------------------------------------------------------

create table secure.clave_maestra_sdm (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  version int not null check (version >= 1),
  estado text not null default 'activa' check (estado in ('activa', 'retirada')),
  iv bytea not null check (octet_length(iv) = 16),
  cifrada bytea not null check (octet_length(cifrada) = 16),
  etiqueta bytea not null check (octet_length(etiqueta) = 32),
  creada_en timestamptz not null default now(),
  primary key (tenant_id, version)
);
alter table secure.clave_maestra_sdm enable row level security;
revoke all on secure.clave_maestra_sdm from public, anon, authenticated, service_role;

-- La clave de envoltura llega por transacción en kanten.kek_sdm (64 hexadecimales). La fija el
-- servicio de confianza con set_config(..., true) antes de llamar. La base no la guarda.
create function dispositivos.kek() returns bytea
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  v text := current_setting('kanten.kek_sdm', true);
begin
  if v is null or v !~ '^[0-9a-f]{64}$' then
    raise exception 'La clave de envoltura no está disponible en esta sesión' using errcode = '28000';
  end if;
  return decode(v, 'hex');
end
$$;

create function dispositivos.etiqueta_envoltura(p_kek bytea, p_tenant uuid, p_version int, p_iv bytea, p_cifrada bytea)
returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$
  select extensions.hmac(convert_to('KANTEN-MAESTRA-SDM-V1', 'UTF8') || ledger.uuid_bytes(p_tenant) || int4send(p_version)
                         || p_iv || p_cifrada,
                         sha256(convert_to('KANTEN-KEK-MAC-V1', 'UTF8') || p_kek), 'sha256')
$$;

create function dispositivos.guardar_maestra(p_tenant uuid, p_version int, p_clave bytea) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_kek bytea := dispositivos.kek();
  v_iv bytea := extensions.gen_random_bytes(16);
  v_c bytea;
begin
  if octet_length(p_clave) <> 16 then
    raise exception 'La clave maestra debe tener 16 bytes' using errcode = '22023';
  end if;
  v_c := extensions.encrypt_iv(p_clave, v_kek, v_iv, 'aes-cbc/pad:none');
  insert into secure.clave_maestra_sdm (tenant_id, version, iv, cifrada, etiqueta)
  values (p_tenant, p_version, v_iv, v_c, dispositivos.etiqueta_envoltura(v_kek, p_tenant, p_version, v_iv, v_c));
end
$$;

create function dispositivos.maestra(p_tenant uuid, p_version int) returns bytea
language plpgsql security definer stable set search_path = pg_catalog, pg_temp
as $$
declare
  v_kek bytea := dispositivos.kek();
  r secure.clave_maestra_sdm%rowtype;
begin
  select * into r from secure.clave_maestra_sdm k where k.tenant_id = p_tenant and k.version = p_version;
  if not found then
    raise exception 'No hay clave maestra de placas para esa versión' using errcode = '22023';
  end if;
  if not dispositivos.iguales(r.etiqueta, dispositivos.etiqueta_envoltura(v_kek, p_tenant, p_version, r.iv, r.cifrada)) then
    raise exception 'La clave de envoltura no corresponde a la clave maestra guardada' using errcode = '28000';
  end if;
  return extensions.decrypt_iv(r.cifrada, v_kek, r.iv, 'aes-cbc/pad:none');
end
$$;

-- Versión activa de la maestra del cliente. La primera se genera al azar dentro de la base y se
-- guarda solo envuelta. La custodia de la copia sellada fuera de la base es la aprobación 10.
create function dispositivos.asegurar_maestra(p_tenant uuid) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v int;
begin
  perform dispositivos.kek();
  select max(k.version) into v from secure.clave_maestra_sdm k where k.tenant_id = p_tenant and k.estado = 'activa';
  if v is null then
    select coalesce(max(k.version), 0) + 1 into v from secure.clave_maestra_sdm k where k.tenant_id = p_tenant;
    perform dispositivos.guardar_maestra(p_tenant, v, extensions.gen_random_bytes(16));
  end if;
  return v;
end
$$;

-- Para la ceremonia de custodia y para las pruebas con claves ficticias: solo el propietario.
create function dispositivos.importar_maestra(p_tenant uuid, p_version int, p_clave bytea) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform dispositivos.guardar_maestra(p_tenant, p_version, p_clave);
end
$$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------

-- Dispositivo registrado: su clave pública ECDSA P-256 (SPKI de 91 bytes). La privada nunca sale
-- del dispositivo (WebCrypto no exportable en la PWA, almacén de claves en la app nativa).
create table dispositivos.dispositivo (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  tipo text not null check (tipo in ('movil_personal', 'movil_empresa', 'kiosco', 'pda')),
  sede_id uuid,
  usuario_id uuid references auth.users (id) on delete set null,
  clave_publica bytea not null check (octet_length(clave_publica) = 91),
  huella bytea not null unique check (octet_length(huella) = 32),
  alg text not null default 'ecdsa-p256-sha256' check (alg = 'ecdsa-p256-sha256'),
  attestation_level text not null default 'ninguna' check (attestation_level in ('ninguna', 'plataforma', 'hardware')),
  estado text not null default 'activo' check (estado in ('activo', 'revocado')),
  alta_en timestamptz not null default now(),
  revocado_en timestamptz,
  modo_revocacion text check (modo_revocacion in ('revocar', 'revocar_y_borrar')),
  motivo_revocacion text check (motivo_revocacion in ('perdida', 'robo', 'baja_trabajador', 'sustitucion', 'compromiso', 'otro')),
  borrado_confirmado_en timestamptz,
  ultimo_contacto_en timestamptz,
  ventana_inicio timestamptz,
  ventana_n int not null default 0,
  check ((estado = 'revocado') = (revocado_en is not null)),
  check ((estado = 'revocado') = (modo_revocacion is not null)),
  check (tipo <> 'movil_personal' or usuario_id is not null or estado = 'revocado'),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);
create index on dispositivos.dispositivo (tenant_id, estado);
create index on dispositivos.dispositivo (usuario_id);

-- Código de alta de un solo uso. Se guarda el resumen del verificador, nunca el código. El
-- selector (4 caracteres) localiza la fila y permite limitar los intentos por código.
create table dispositivos.codigo_alta (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  selector text not null unique check (selector ~ '^[0-9A-HJKMNP-TV-Z]{4}$'),
  verificador_hash bytea not null check (octet_length(verificador_hash) = 32),
  tipo text not null check (tipo in ('movil_personal', 'movil_empresa', 'kiosco', 'pda')),
  sede_id uuid,
  usuario_id uuid references auth.users (id) on delete cascade,
  emitido_por uuid,
  emitido_en timestamptz not null default now(),
  caduca_en timestamptz not null,
  intentos_fallidos int not null default 0 check (intentos_fallidos >= 0),
  usado_en timestamptz,
  dispositivo_id uuid,
  check (caduca_en > emitido_en and caduca_en <= emitido_en + interval '15 minutes'),
  check (tipo <> 'movil_personal' or usuario_id is not null),
  check ((usado_en is null) = (dispositivo_id is null)),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, dispositivo_id) references dispositivos.dispositivo (tenant_id, id) on delete restrict
);
create index on dispositivos.codigo_alta (tenant_id, emitido_en);

-- Placa NTAG 424 DNA. El UID nunca se reasigna (F-29): es único para siempre y los estados
-- revocada y retirada son finales. La época cambia en cada reprovisión e invalida las claves
-- anteriores.
create table dispositivos.placa (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  uid bytea not null unique check (octet_length(uid) = 7),
  sede_id uuid,
  zona_id uuid,
  estado text not null default 'en_provision'
    check (estado in ('en_provision', 'activa', 'reserva', 'revocada', 'retirada')),
  estado_tras_provision text not null default 'activa' check (estado_tras_provision in ('activa', 'reserva')),
  epoca int not null default 1 check (epoca >= 1),
  version_maestra int not null check (version_maestra >= 1),
  contador_max int check (contador_max between 0 and 16777215),
  contador_max_en timestamptz,
  provision_iniciada_en timestamptz not null default now(),
  activada_en timestamptz,
  actualizada_en timestamptz not null default now(),
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict,
  foreign key (tenant_id, zona_id) references core.zona (tenant_id, id) on delete restrict,
  unique (tenant_id, id)
);

-- Contadores vistos (el ledger.contador_visto del plan). Solo inserción: un contador visto en una
-- época no se vuelve a aceptar nunca, y la unicidad lo garantiza también con carga concurrente.
create table dispositivos.lectura_placa (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  placa_id uuid not null,
  epoca int not null,
  contador int not null check (contador between 0 and 16777215),
  resultado text not null check (resultado in ('aceptada', 'aceptada_salto', 'retenida', 'provision')),
  marcas text[] not null default '{}',
  dispositivo_id uuid,
  event_id uuid,
  recibida_en timestamptz not null default clock_timestamp(),
  primary key (tenant_id, placa_id, epoca, contador),
  foreign key (tenant_id, placa_id) references dispositivos.placa (tenant_id, id) on delete restrict
);

-- Eventos retenidos para revisión humana: contador menor que el máximo (L1-S-03) y eventos de un
-- dispositivo revocado declarados anteriores a la revocación (L1-S-25). No entran en el libro
-- hasta que un administrador distinto del autor los admite.
create table dispositivos.evento_retenido (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  dispositivo_id uuid not null,
  event_id uuid not null,
  contenido text not null,
  firma bytea not null check (octet_length(firma) = 64),
  firma_alg text not null default 'ecdsa-p256-sha256' check (firma_alg = 'ecdsa-p256-sha256'),
  actor uuid,
  motivo text not null check (motivo in ('contador_menor', 'previo_a_revocacion')),
  placa_id uuid,
  epoca int,
  contador int,
  recibido_en timestamptz not null default clock_timestamp(),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'admitido', 'descartado')),
  revisado_por uuid,
  revisado_en timestamptz,
  resultado_ingesta jsonb,
  check ((estado = 'pendiente') = (revisado_en is null)),
  unique (tenant_id, event_id),
  foreign key (tenant_id, dispositivo_id) references dispositivos.dispositivo (tenant_id, id) on delete restrict
);
-- Para contar deprisa los retenidos pendientes de un dispositivo (tope de D-071).
create index on dispositivos.evento_retenido (tenant_id, dispositivo_id) where estado = 'pendiente';

-- Valores aleatorios ya usados en las consultas firmadas de estado y de borrado (D-071, M1). El
-- borde admite cinco minutos de desfase en el instante firmado; cada valor se guarda quince
-- minutos, de modo que una petición grabada no se puede repetir mientras su firma sigue en margen.
create table dispositivos.nonce_usado (
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  dispositivo_id uuid not null,
  accion text not null check (accion in ('estado', 'borrado')),
  nonce text not null check (nonce ~ '^[A-Za-z0-9_-]{16,64}$'),
  usado_en timestamptz not null default clock_timestamp(),
  primary key (dispositivo_id, accion, nonce),
  foreign key (tenant_id, dispositivo_id) references dispositivos.dispositivo (tenant_id, id) on delete restrict
);

create function dispositivos.rechazar_modificacion() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  raise exception 'La tabla % es de solo inserción', tg_table_name using errcode = '42501';
end
$$;
create trigger solo_insercion_fila before update or delete on dispositivos.lectura_placa
  for each row execute function dispositivos.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on dispositivos.lectura_placa
  for each statement execute function dispositivos.rechazar_modificacion();

-- Un dispositivo revocado no vuelve a activo, y su clave pública no cambia nunca.
create function dispositivos.proteger_dispositivo() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if old.estado = 'revocado' and new.estado <> 'revocado' then
    raise exception 'Un dispositivo revocado no se reactiva: se da de alta otro' using errcode = '42501';
  end if;
  if new.clave_publica is distinct from old.clave_publica or new.huella is distinct from old.huella
     or new.tenant_id is distinct from old.tenant_id or new.id is distinct from old.id then
    raise exception 'La identidad de un dispositivo no se modifica' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger_dispositivo before update on dispositivos.dispositivo
  for each row execute function dispositivos.proteger_dispositivo();

-- El UID, el cliente y la época hacia atrás de una placa no cambian; revocada y retirada son finales.
create function dispositivos.proteger_placa() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.uid is distinct from old.uid or new.tenant_id is distinct from old.tenant_id or new.epoca < old.epoca then
    raise exception 'El UID, el cliente y la época de una placa no retroceden' using errcode = '42501';
  end if;
  if old.estado = 'retirada' and new.estado <> 'retirada'
     or old.estado = 'revocada' and new.estado not in ('revocada', 'retirada') then
    raise exception 'Una placa revocada o retirada no vuelve a usarse' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger_placa before update on dispositivos.placa
  for each row execute function dispositivos.proteger_placa();

-- ---------------------------------------------------------------------------
-- Auxiliares internas
-- ---------------------------------------------------------------------------

-- Administrador del cliente con segundo factor, confirmado contra la tabla de roles.
create function dispositivos.exigir_admin(p_tenant uuid) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_tenant is null or not app.soy_admin_con_mfa() or app.current_tenant_id() is distinct from p_tenant
     or not exists (select 1 from core.rol_usuario r
                     where r.user_id = auth.uid() and r.tenant_id = p_tenant and r.rol = 'admin_tenant') then
    raise exception 'Solo un administrador del cliente con segundo factor' using errcode = '42501';
  end if;
end
$$;

create function dispositivos.auditar(p_tenant uuid, p_user uuid, p_accion text, p_objeto text, p_antes jsonb, p_despues jsonb)
returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, p_user), p_accion, p_objeto,
                                     p_antes::text, p_despues::text);
end
$$;

-- Formato SPKI de una clave pública P-256 sin comprimir: cabecera fija de 26 bytes y punto 04 || X || Y.
-- La validez del punto la comprueba WebCrypto en la función de borde al importarla.
create function dispositivos.spki_p256_valida(p bytea) returns boolean
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select p is not null and octet_length(p) = 91
     and substr(p, 1, 27) = '\x3059301306072a8648ce3d020106082a8648ce3d03010703420004'::bytea
$$;

create function dispositivos.alfabeto() returns text
language sql immutable set search_path = pg_catalog, pg_temp
as $$ select '0123456789ABCDEFGHJKMNPQRSTVWXYZ' $$;

create function dispositivos.hash_verificador(p_selector text, p_verificador text) returns bytea
language sql immutable strict set search_path = pg_catalog, pg_temp
as $$ select sha256(convert_to('KANTEN-ALTA-V1' || chr(10) || p_selector || chr(10) || p_verificador, 'UTF8')) $$;

-- ---------------------------------------------------------------------------
-- Verificador SDM/SUN
-- ---------------------------------------------------------------------------

-- Descifra PICCData con la clave de metadatos de cada versión activa de la maestra, localiza la
-- placa por UID y comprueba el MAC con la clave de fichero de su época. Bloquea la fila de la placa
-- para que la decisión de contador sea serial. Resultados: valido, formato, mac_invalido (incluye
-- UID desconocido y clave ajena, para no dar pistas), epoca_antigua, placa_en_provision,
-- placa_en_reserva, placa_revocada, placa_retirada.
create function dispositivos.verificar_sdm(p_tenant uuid, p_sdm text,
  out resultado text, out o_placa uuid, out o_uid bytea, out o_contador int, out o_epoca int)
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_picc bytea;
  v_mac bytea;
  v_ver int;
  v_m bytea;
  v_p bytea;
  v_uid bytea;
  v_ctr bytea;
  p dispositivos.placa%rowtype;
begin
  if p_sdm is null or p_sdm !~ '^[0-9a-f]{32}:[0-9a-f]{16}$' then
    resultado := 'formato';
    return;
  end if;
  v_picc := decode(substr(p_sdm, 1, 32), 'hex');
  v_mac := decode(substr(p_sdm, 34, 16), 'hex');
  for v_ver in select k.version from secure.clave_maestra_sdm k
                where k.tenant_id = p_tenant and k.estado = 'activa' order by k.version desc loop
    v_m := dispositivos.maestra(p_tenant, v_ver);
    v_p := dispositivos.aes_ecb_descifrar(dispositivos.k_meta(v_m), v_picc);
    -- C7: UID reflejado, contador reflejado y UID de 7 bytes.
    continue when get_byte(v_p, 0) <> 199;
    v_uid := substr(v_p, 2, 7);
    v_ctr := substr(v_p, 9, 3);
    select * into p from dispositivos.placa x where x.tenant_id = p_tenant and x.uid = v_uid for update;
    if not found or p.version_maestra <> v_ver then
      -- Cálculo de relleno para no distinguir por tiempo un UID desconocido.
      perform dispositivos.sdm_mac(dispositivos.k_placa(v_m, v_uid, 1, 2), v_uid, v_ctr, ''::bytea);
      continue;
    end if;
    if dispositivos.iguales(v_mac, dispositivos.sdm_mac(dispositivos.k_placa(v_m, v_uid, p.epoca, 2), v_uid, v_ctr, ''::bytea)) then
      o_placa := p.id;
      o_uid := v_uid;
      o_epoca := p.epoca;
      o_contador := get_byte(v_ctr, 0) + get_byte(v_ctr, 1) * 256 + get_byte(v_ctr, 2) * 65536;
      resultado := case p.estado when 'activa' then 'valido' when 'reserva' then 'placa_en_reserva'
                                 else 'placa_' || p.estado end;
      return;
    end if;
    if p.epoca > 1 and dispositivos.iguales(v_mac,
         dispositivos.sdm_mac(dispositivos.k_placa(v_m, v_uid, p.epoca - 1, 2), v_uid, v_ctr, ''::bytea)) then
      o_placa := p.id;
      o_uid := v_uid;
      o_epoca := p.epoca - 1;
      resultado := 'epoca_antigua';
      return;
    end if;
  end loop;
  resultado := 'mac_invalido';
end
$$;

-- ---------------------------------------------------------------------------
-- API (rol authenticated)
-- ---------------------------------------------------------------------------

-- Emite un código de alta de un solo uso que caduca a los 15 minutos (L1-F-31). Devuelve el código
-- en claro una sola vez. Para un móvil personal hay que nombrar la cuenta de la persona.
create function dispositivos.emitir_codigo_alta(p_tipo text, p_sede uuid default null, p_usuario uuid default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_alf text := dispositivos.alfabeto();
  v_rnd bytea := extensions.gen_random_bytes(16);
  v_txt text := '';
  v_sel text;
  v_ver text;
  v_id uuid;
  v_cad timestamptz := now() + interval '15 minutes';
  i int;
begin
  perform dispositivos.exigir_admin(v_tenant);
  if p_tipo is null or p_tipo not in ('movil_personal', 'movil_empresa', 'kiosco', 'pda') then
    raise exception 'Tipo de dispositivo no válido' using errcode = '22023';
  end if;
  if p_tipo = 'movil_personal' and p_usuario is null then
    raise exception 'Un móvil personal se da de alta a nombre de una cuenta' using errcode = '22023';
  end if;
  if p_sede is not null and not exists (select 1 from core.sede s where s.tenant_id = v_tenant and s.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_usuario is not null and not exists (select 1 from core.rol_usuario r where r.user_id = p_usuario and r.tenant_id = v_tenant) then
    raise exception 'La cuenta no tiene rol en el cliente' using errcode = '42501';
  end if;
  for i in 0 .. 15 loop
    v_txt := v_txt || substr(v_alf, (get_byte(v_rnd, i) & 31) + 1, 1);
  end loop;
  v_sel := substr(v_txt, 1, 4);
  v_ver := substr(v_txt, 5, 12);
  insert into dispositivos.codigo_alta (tenant_id, selector, verificador_hash, tipo, sede_id, usuario_id, emitido_por, caduca_en)
  values (v_tenant, v_sel, dispositivos.hash_verificador(v_sel, v_ver), p_tipo, p_sede, p_usuario,
          ledger.seudonimo_autor(v_tenant, auth.uid()), v_cad)
  returning id into v_id;
  perform dispositivos.auditar(v_tenant, auth.uid(), 'emitir_codigo_alta', 'dispositivos.codigo_alta', null,
    jsonb_build_object('id', v_id, 'tipo', p_tipo, 'sede_id', p_sede, 'cuenta', ledger.seudonimo_autor(v_tenant, p_usuario),
                       'caduca_en', v_cad));
  return jsonb_build_object('id', v_id, 'codigo', v_sel || '-' || substr(v_ver, 1, 4) || '-' || substr(v_ver, 5, 4)
                                                  || '-' || substr(v_ver, 9, 4), 'caduca_en', v_cad);
end
$$;

-- Kill switch (D-054): la revocación tiene efecto inmediato en el servidor, que rechaza desde ese
-- instante cualquier petición del dispositivo. En modo revocar_y_borrar además ordena borrar los
-- datos de la aplicación cuando el dispositivo vuelva a conectar (en un móvil personal, solo los de
-- la aplicación). La ejecuta el administrador del cliente con segundo factor o el superadministrador
-- con una sesión de soporte abierta. Repetirla solo puede endurecer el modo.
create function dispositivos.revocar_dispositivo(p_dispositivo uuid, p_modo text, p_motivo text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d dispositivos.dispositivo%rowtype;
  v_t timestamptz := clock_timestamp();
begin
  if p_modo is null or p_modo not in ('revocar', 'revocar_y_borrar') then
    raise exception 'Modo de revocación no válido' using errcode = '22023';
  end if;
  if p_motivo is null or p_motivo not in ('perdida', 'robo', 'baja_trabajador', 'sustitucion', 'compromiso', 'otro') then
    raise exception 'Motivo de revocación no válido' using errcode = '22023';
  end if;
  select * into d from dispositivos.dispositivo x where x.id = p_dispositivo for update;
  if not found or not (app.soporte_abierto(d.tenant_id)
                       or (app.soy_admin_con_mfa() and app.current_tenant_id() = d.tenant_id
                           and exists (select 1 from core.rol_usuario r where r.user_id = auth.uid()
                                        and r.tenant_id = d.tenant_id and r.rol = 'admin_tenant'))) then
    -- Mismo mensaje para un dispositivo ajeno y uno inexistente.
    raise exception 'Sin permiso sobre ese dispositivo' using errcode = '42501';
  end if;
  if d.estado = 'revocado' then
    if d.modo_revocacion = 'revocar' and p_modo = 'revocar_y_borrar' then
      update dispositivos.dispositivo set modo_revocacion = 'revocar_y_borrar' where id = d.id;
      perform dispositivos.auditar(d.tenant_id, auth.uid(), 'endurecer_revocacion', 'dispositivos.dispositivo',
        jsonb_build_object('id', d.id, 'modo', d.modo_revocacion), jsonb_build_object('id', d.id, 'modo', p_modo));
    end if;
    return jsonb_build_object('estado', 'revocado', 'revocado_en', d.revocado_en,
                              'modo', case when p_modo = 'revocar_y_borrar' then p_modo else d.modo_revocacion end);
  end if;
  update dispositivos.dispositivo
     set estado = 'revocado', revocado_en = v_t, modo_revocacion = p_modo, motivo_revocacion = p_motivo
   where id = d.id;
  -- Los códigos de alta pendientes a nombre de la misma cuenta no se ven afectados: la revocación
  -- es del aparato, no de la persona. La baja de la persona es core.rol_usuario.
  perform dispositivos.auditar(d.tenant_id, auth.uid(), 'revocar_dispositivo', 'dispositivos.dispositivo',
    jsonb_build_object('id', d.id, 'estado', d.estado),
    jsonb_build_object('id', d.id, 'estado', 'revocado', 'modo', p_modo, 'motivo', p_motivo,
                       'por_soporte', app.soporte_abierto(d.tenant_id)));
  return jsonb_build_object('estado', 'revocado', 'revocado_en', v_t, 'modo', p_modo);
end
$$;

-- Estados de placa (L1-F-28): activa <-> reserva, y revocada o retirada como estados finales.
create function dispositivos.cambiar_estado_placa(p_placa uuid, p_estado text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  p dispositivos.placa%rowtype;
begin
  select * into p from dispositivos.placa x where x.id = p_placa for update;
  if not found or app.current_tenant_id() is distinct from p.tenant_id then
    raise exception 'Sin permiso sobre esa placa' using errcode = '42501';
  end if;
  perform dispositivos.exigir_admin(p.tenant_id);
  if not (p_estado = 'activa' and p.estado = 'reserva'
          or p_estado = 'reserva' and p.estado = 'activa'
          or p_estado = 'revocada' and p.estado in ('en_provision', 'activa', 'reserva')
          or p_estado = 'retirada' and p.estado in ('en_provision', 'activa', 'reserva', 'revocada')) then
    raise exception 'Transición de estado de placa no permitida: % a %', p.estado, coalesce(p_estado, 'nulo') using errcode = '22023';
  end if;
  update dispositivos.placa set estado = p_estado, actualizada_en = now() where id = p.id;
  perform dispositivos.auditar(p.tenant_id, auth.uid(), 'estado_placa', 'dispositivos.placa',
    jsonb_build_object('id', p.id, 'estado', p.estado), jsonb_build_object('id', p.id, 'estado', p_estado));
  return jsonb_build_object('id', p.id, 'estado', p_estado);
end
$$;

-- Revisión de un evento retenido por un administrador que no es su autor. Admitir lo registra en
-- el libro con la firma ya verificada al recibirlo y con el autor original.
create function dispositivos.revisar_retenido(p_id uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r dispositivos.evento_retenido%rowtype;
  v_res jsonb;
begin
  select * into r from dispositivos.evento_retenido x where x.id = p_id for update;
  if not found or app.current_tenant_id() is distinct from r.tenant_id then
    raise exception 'Sin permiso sobre ese evento' using errcode = '42501';
  end if;
  perform dispositivos.exigir_admin(r.tenant_id);
  if p_decision is null or p_decision not in ('admitir', 'descartar') then
    raise exception 'Decisión no válida' using errcode = '22023';
  end if;
  if r.estado <> 'pendiente' then
    raise exception 'El evento ya fue revisado' using errcode = '22023';
  end if;
  if r.actor is not distinct from ledger.seudonimo_autor(r.tenant_id, auth.uid(), false) then
    raise exception 'Nadie revisa un evento propio' using errcode = '42501';
  end if;
  if p_decision = 'admitir' then
    v_res := ledger.ingerir(r.tenant_id, r.contenido, r.firma, r.firma_alg, true, r.actor);
  end if;
  update dispositivos.evento_retenido
     set estado = case p_decision when 'admitir' then 'admitido' else 'descartado' end,
         revisado_por = ledger.seudonimo_autor(r.tenant_id, auth.uid()), revisado_en = clock_timestamp(),
         resultado_ingesta = v_res
   where id = r.id;
  perform dispositivos.auditar(r.tenant_id, auth.uid(), 'revisar_retenido', 'dispositivos.evento_retenido',
    jsonb_build_object('id', r.id, 'event_id', r.event_id, 'motivo', r.motivo, 'estado', r.estado),
    jsonb_build_object('id', r.id, 'event_id', r.event_id, 'decision', p_decision, 'seq', v_res -> 'seq'));
  return jsonb_build_object('estado', case p_decision when 'admitir' then 'admitido' else 'descartado' end,
                            'ingesta', v_res);
end
$$;

-- ---------------------------------------------------------------------------
-- Funciones para la función de borde (rol kanten_borde)
-- ---------------------------------------------------------------------------
-- La función de borde verifica el token del usuario con Supabase Auth y la firma ECDSA del
-- dispositivo con WebCrypto, y solo entonces llama aquí pasando el usuario ya verificado, la huella
-- de la clave con la que verificó y, si hace falta derivar claves de placa, la clave de envoltura
-- en kanten.kek_sdm. La base confía en ese rol para el indicador de firma verificada.

create function dispositivos.borde_clave(p_dispositivo uuid)
returns table (tenant_id uuid, clave_publica bytea, estado text)
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select d.tenant_id, d.clave_publica, d.estado from dispositivos.dispositivo d where d.id = p_dispositivo $$;

-- Canje del código de alta. La función de borde ya comprobó que quien lo presenta posee la clave
-- privada (firma del mensaje de alta con esa clave). Los rechazos no lanzan excepción para que el
-- contador de intentos fallidos quede guardado.
create function dispositivos.borde_canjear_alta(p_codigo text, p_clave_publica bytea, p_usuario uuid default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_norm text := upper(regexp_replace(coalesce(p_codigo, ''), '[-[:space:]]', '', 'g'));
  c dispositivos.codigo_alta%rowtype;
  v_id uuid;
  v_huella bytea;
begin
  if v_norm !~ '^[0-9A-HJKMNP-TV-Z]{16}$' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'codigo_no_valido');
  end if;
  select * into c from dispositivos.codigo_alta x where x.selector = substr(v_norm, 1, 4) for update;
  if not found then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'codigo_no_valido');
  end if;
  if c.usado_en is not null or c.caduca_en <= clock_timestamp() or c.intentos_fallidos >= 5 then
    perform ledger.registrar_rechazo(c.tenant_id, 'alta_codigo_no_utilizable',
      jsonb_build_object('codigo_id', c.id, 'usado', c.usado_en is not null, 'caducado', c.caduca_en <= clock_timestamp(),
                         'bloqueado', c.intentos_fallidos >= 5), ledger.seudonimo_autor(c.tenant_id, p_usuario, false));
    return jsonb_build_object('estado', 'rechazado',
      'motivo', case when c.intentos_fallidos >= 5 then 'codigo_bloqueado' else 'codigo_no_valido' end);
  end if;
  if not dispositivos.iguales(c.verificador_hash, dispositivos.hash_verificador(substr(v_norm, 1, 4), substr(v_norm, 5, 12))) then
    update dispositivos.codigo_alta set intentos_fallidos = intentos_fallidos + 1 where id = c.id;
    perform ledger.registrar_rechazo(c.tenant_id, 'alta_codigo_fallido', jsonb_build_object('codigo_id', c.id),
                                     ledger.seudonimo_autor(c.tenant_id, p_usuario, false));
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'codigo_no_valido');
  end if;
  if c.usuario_id is not null and c.usuario_id is distinct from p_usuario then
    perform ledger.registrar_rechazo(c.tenant_id, 'alta_cuenta_distinta', jsonb_build_object('codigo_id', c.id),
                                     ledger.seudonimo_autor(c.tenant_id, p_usuario, false));
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'cuenta_distinta');
  end if;
  if p_usuario is not null and not exists (select 1 from core.rol_usuario r where r.user_id = p_usuario and r.tenant_id = c.tenant_id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'cuenta_distinta');
  end if;
  if not dispositivos.spki_p256_valida(p_clave_publica) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'clave_publica_no_valida');
  end if;
  v_huella := sha256(p_clave_publica);
  if exists (select 1 from dispositivos.dispositivo d where d.huella = v_huella) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'clave_ya_registrada');
  end if;
  insert into dispositivos.dispositivo (tenant_id, tipo, sede_id, usuario_id, clave_publica, huella)
  -- Solo queda ligado a una cuenta si el código la nombraba: un kiosco no es de quien lo instala.
  values (c.tenant_id, c.tipo, c.sede_id, c.usuario_id, p_clave_publica, v_huella)
  returning id into v_id;
  update dispositivos.codigo_alta set usado_en = clock_timestamp(), dispositivo_id = v_id where id = c.id;
  perform dispositivos.auditar(c.tenant_id, p_usuario, 'alta_dispositivo', 'dispositivos.dispositivo', null,
    jsonb_build_object('id', v_id, 'tipo', c.tipo, 'sede_id', c.sede_id, 'codigo_id', c.id,
                       'huella', encode(v_huella, 'hex'), 'attestation_level', 'ninguna'));
  return jsonb_build_object('estado', 'registrado', 'dispositivo_id', v_id, 'tipo', c.tipo,
                            'huella', encode(v_huella, 'hex'));
end
$$;

-- Interna (D-071, M1). Anota un valor aleatorio de un solo uso para una acción del dispositivo.
-- Devuelve 'ok', 'no_valido' o 'repetido'. Purga los de ese dispositivo con más de quince minutos.
create function dispositivos.usar_nonce(p_tenant uuid, p_dispositivo uuid, p_accion text, p_nonce text) returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  n int;
begin
  if p_nonce is null or p_nonce !~ '^[A-Za-z0-9_-]{16,64}$' then
    return 'no_valido';
  end if;
  delete from dispositivos.nonce_usado
   where dispositivo_id = p_dispositivo and usado_en < clock_timestamp() - interval '15 minutes';
  insert into dispositivos.nonce_usado (tenant_id, dispositivo_id, accion, nonce)
  values (p_tenant, p_dispositivo, p_accion, p_nonce)
  on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then
    perform ledger.registrar_rechazo(p_tenant, 'nonce_repetido',
      jsonb_build_object('device_id', p_dispositivo, 'accion', p_accion), null);
    return 'repetido';
  end if;
  return 'ok';
end
$$;

-- Estado del dispositivo al reconectar, con la orden de borrado si procede. El borde ya verificó
-- la firma sobre el identificador, el instante y el valor aleatorio; aquí se impide repetirlo.
create function dispositivos.borde_estado(p_dispositivo uuid, p_huella bytea, p_nonce text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d dispositivos.dispositivo%rowtype;
  v_n text;
begin
  select * into d from dispositivos.dispositivo x where x.id = p_dispositivo and x.huella = p_huella for update;
  if not found then
    return jsonb_build_object('estado', 'no_registrado', 'orden', 'ninguna');
  end if;
  v_n := dispositivos.usar_nonce(d.tenant_id, d.id, 'estado', p_nonce);
  if v_n <> 'ok' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'nonce_' || v_n);
  end if;
  update dispositivos.dispositivo set ultimo_contacto_en = clock_timestamp() where id = d.id;
  return jsonb_build_object('estado', d.estado,
    'orden', case when d.estado = 'revocado' and d.modo_revocacion = 'revocar_y_borrar' and d.borrado_confirmado_en is null
                  then 'borrar_datos_app' else 'ninguna' end,
    'alcance', case when d.tipo = 'movil_personal' then 'solo_datos_de_la_aplicacion' else 'datos_de_la_aplicacion' end);
end
$$;

create function dispositivos.borde_confirmar_borrado(p_dispositivo uuid, p_huella bytea, p_nonce text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  d dispositivos.dispositivo%rowtype;
  v_n text;
begin
  select * into d from dispositivos.dispositivo x where x.id = p_dispositivo and x.huella = p_huella for update;
  if not found or d.estado <> 'revocado' or d.modo_revocacion <> 'revocar_y_borrar' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_orden_de_borrado');
  end if;
  v_n := dispositivos.usar_nonce(d.tenant_id, d.id, 'borrado', p_nonce);
  if v_n <> 'ok' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'nonce_' || v_n);
  end if;
  if d.borrado_confirmado_en is null then
    update dispositivos.dispositivo set borrado_confirmado_en = clock_timestamp() where id = d.id;
    perform dispositivos.auditar(d.tenant_id, null, 'borrado_confirmado', 'dispositivos.dispositivo', null,
      jsonb_build_object('id', d.id));
  end if;
  return jsonb_build_object('estado', 'confirmado');
end
$$;

-- Registro de un evento firmado por un dispositivo registrado. Orden de las comprobaciones:
-- contrato, dispositivo y huella, cuenta y rol vigentes, idempotencia (también de retenidos),
-- revocación, ritmo, trabajador, ámbito y zona, placa (MAC, estado, sede y contador), tope de
-- retenidos y, por último, el libro con la firma marcada como verificada.
-- Los rechazos no lanzan excepción para que lo registrado (ritmo, alertas) se conserve, y los
-- errores definitivos del libro (22023, 42501) se devuelven como rechazo con motivo, no como
-- excepción, para que la función de borde no los convierta en un 500 que el teléfono reintentaría
-- sin fin (D-071, A3). Cuatro estados de respuesta: creado o duplicado (del libro), rechazado
-- (definitivo, con motivo), retenido (guardado para revisión humana, con motivo) y reintentar
-- (pasajero, con los segundos de espera; hoy solo por ritmo, D-071, A2).
create function dispositivos.borde_ingerir(p_usuario uuid, p_dispositivo uuid, p_huella bytea, p_contenido text, p_firma bytea)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c ledger.campos_evento;
  j jsonb;
  d dispositivos.dispositivo%rowtype;
  ru core.rol_usuario%rowtype;
  w core.trabajador%rowtype;
  v_actor uuid;
  v_ret dispositivos.evento_retenido%rowtype;
  v_sdm record;
  p dispositivos.placa%rowtype;
  v_sede_placa uuid;
  v_zona_ok boolean;
  v_epoca int;
  v_contador int;
  v_resultado text;
  v_marcas text[] := '{}';
  v_motivo_ret text;
  v_res jsonb;
  v_codigo text;
  v_mensaje text;
  v_ahora timestamptz := clock_timestamp();
  -- Tope de retenidos pendientes por dispositivo (D-071, M2). Fijo hasta la política de la 1.5.
  c_tope_retenidos constant int := 50;
begin
  begin
    c := ledger.extraer(p_contenido);
  exception when sqlstate '22023' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'contenido_no_valido');
  end;
  j := p_contenido::jsonb;
  if c.origen <> 'aparato' or c.device_id is distinct from p_dispositivo then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'dispositivo_del_contenido_distinto');
  end if;
  if p_firma is null or octet_length(p_firma) <> 64 then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'firma_no_valida');
  end if;

  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  select * into d from dispositivos.dispositivo x where x.id = p_dispositivo for update;
  if not found or d.huella <> p_huella or ru.tenant_id is distinct from d.tenant_id then
    -- L1-S-23: dispositivo no registrado (o de otro cliente, o con otra clave): se rechaza y se registra.
    if ru.tenant_id is not null then
      perform ledger.registrar_rechazo(ru.tenant_id, 'dispositivo_no_registrado',
        jsonb_build_object('device_id', p_dispositivo, 'event_id', c.event_id), ledger.seudonimo_autor(ru.tenant_id, p_usuario));
    end if;
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'dispositivo_no_registrado');
  end if;
  if ru.rol is null or ru.rol = 'superadmin' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if d.usuario_id is not null and d.usuario_id is distinct from p_usuario then
    perform ledger.registrar_rechazo(d.tenant_id, 'dispositivo_de_otra_cuenta',
      jsonb_build_object('device_id', d.id, 'event_id', c.event_id), ledger.seudonimo_autor(d.tenant_id, p_usuario));
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'dispositivo_de_otra_cuenta');
  end if;
  v_actor := ledger.seudonimo_autor(d.tenant_id, p_usuario);

  -- Idempotencia, antes de lo que depende de estado mutable (contador, revocación, ámbito).
  if exists (select 1 from ledger.evento_clave k where k.tenant_id = d.tenant_id and k.event_id = c.event_id) then
    return ledger.ingerir(d.tenant_id, p_contenido, p_firma, 'ecdsa-p256-sha256', true, v_actor);
  end if;
  -- Un retenido admitido ya está en el libro y contesta duplicado arriba. Uno pendiente contesta
  -- retenido otra vez; uno descartado contesta rechazado, para que el teléfono deje de esperar.
  select * into v_ret from dispositivos.evento_retenido x where x.tenant_id = d.tenant_id and x.event_id = c.event_id;
  if found then
    if v_ret.contenido::jsonb <> j then
      perform ledger.registrar_rechazo(d.tenant_id, 'evento_repetido_distinto', jsonb_build_object('event_id', c.event_id), v_actor);
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'evento_repetido_distinto');
    end if;
    if v_ret.estado = 'descartado' then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'retenido_descartado');
    end if;
    return jsonb_build_object('estado', 'retenido', 'motivo', v_ret.motivo, 'id', v_ret.id);
  end if;

  -- L1-S-24: revocado. Lo declarado anterior a la revocación se retiene (L1-S-25); lo demás se rechaza.
  -- Se compara con el segundo de la revocación: la hora declarada suele venir sin fracciones, y un
  -- evento del mismo segundo que la orden se trata como posterior (se rechaza, no se retiene).
  if d.estado = 'revocado' then
    if c.t_wall >= date_trunc('second', d.revocado_en) then
      perform ledger.registrar_rechazo(d.tenant_id, 'dispositivo_revocado',
        jsonb_build_object('device_id', d.id, 'event_id', c.event_id), v_actor);
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'dispositivo_revocado',
        'orden', case when d.modo_revocacion = 'revocar_y_borrar' and d.borrado_confirmado_en is null
                      then 'borrar_datos_app' else 'ninguna' end);
    end if;
    v_motivo_ret := 'previo_a_revocacion';
  end if;

  -- L1-S-32: ritmo por dispositivo, ventana de un minuto y 60 eventos. Superarlo es pasajero: el
  -- teléfono que sube lo acumulado sin red debe esperar y reintentar, no perder el evento (A2).
  if d.ventana_inicio is null or d.ventana_inicio <= v_ahora - interval '1 minute' then
    update dispositivos.dispositivo set ventana_inicio = v_ahora, ventana_n = 1, ultimo_contacto_en = v_ahora where id = d.id;
  elsif d.ventana_n >= 60 then
    perform ledger.registrar_rechazo(d.tenant_id, 'ritmo_excedido', jsonb_build_object('device_id', d.id), v_actor);
    return jsonb_build_object('estado', 'reintentar', 'motivo', 'ritmo_excedido',
      'espera_s', greatest(1, ceil(extract(epoch from (d.ventana_inicio + interval '1 minute' - v_ahora)))::int));
  else
    update dispositivos.dispositivo set ventana_n = ventana_n + 1, ultimo_contacto_en = v_ahora where id = d.id;
  end if;

  -- Trabajador, ámbito y zona, con las mismas reglas que ledger.ingerir pero como rechazo con
  -- motivo y antes de tocar la placa, para no consumir su contador ni retener lo que el libro no
  -- admitiría (A3).
  select * into w from core.trabajador t where t.tenant_id = d.tenant_id and t.worker_ref = c.worker_ref;
  if not found then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'trabajador_desconocido');
  end if;
  if ru.rol = 'operario' and w.user_id is distinct from p_usuario then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'fuera_de_ambito');
  elsif ru.rol = 'supervisor' and not coalesce(w.sede_id = any (ru.sedes), false) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'fuera_de_ambito');
  end if;
  -- Con placa, la zona se compara primero con la de la placa (más abajo); sin placa, aquí.
  v_zona_ok := c.zona_id is null or exists (
    select 1 from core.zona z where z.tenant_id = d.tenant_id and z.id = c.zona_id
       and (w.sede_id is null or z.sede_id = w.sede_id));
  if not v_zona_ok and not (j ? 'sdm') then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'zona_no_valida');
  end if;

  -- Placa: el método nfc_sdm y la clave sdm van siempre juntos.
  if (c.metodo_declarado = 'nfc_sdm') <> (j ? 'sdm') then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'metodo_y_mensaje_de_placa_no_coinciden');
  end if;

  -- Lo que sigue escribe (lectura de placa, retenido, libro). Si el libro lanza un error definitivo,
  -- el bloque se deshace entero y el evento vuelve rechazado con motivo, sin lectura consumida.
  begin
    if j ? 'sdm' then
      select * into v_sdm from dispositivos.verificar_sdm(d.tenant_id, j ->> 'sdm');
      if v_sdm.resultado <> 'valido' then
        -- L1-S-04 a S-06 (MAC), F-28 y S-26 (reserva), placa revocada o retirada, época antigua.
        perform ledger.registrar_rechazo(d.tenant_id,
          case when v_sdm.resultado like 'placa\_%' then v_sdm.resultado else 'placa_' || v_sdm.resultado end,
          jsonb_build_object('device_id', d.id, 'event_id', c.event_id, 'placa_id', v_sdm.o_placa), v_actor);
        return jsonb_build_object('estado', 'rechazado', 'motivo',
          case when v_sdm.resultado in ('mac_invalido', 'formato') then 'placa_no_valida' else v_sdm.resultado end);
      end if;
      select * into p from dispositivos.placa x where x.id = v_sdm.o_placa;
      v_epoca := v_sdm.o_epoca;
      v_contador := v_sdm.o_contador;
      if c.zona_id is not null and p.zona_id is not null and c.zona_id <> p.zona_id then
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'zona_distinta_de_la_placa');
      end if;
      if not v_zona_ok then
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'zona_no_valida');
      end if;
      -- M4: el teléfono no puede saber de qué placa es el mensaje (el UID va cifrado), de modo que
      -- un evento puede no declarar zona. La sede de la placa (la suya o la de su zona) tiene que
      -- ser la del trabajador; la zona exacta queda en la lectura de placa enlazada al evento.
      v_sede_placa := coalesce(p.sede_id, (select z.sede_id from core.zona z where z.tenant_id = p.tenant_id and z.id = p.zona_id));
      if v_sede_placa is not null and w.sede_id is not null and v_sede_placa <> w.sede_id then
        perform ledger.registrar_rechazo(d.tenant_id, 'placa_de_otra_sede',
          jsonb_build_object('device_id', d.id, 'event_id', c.event_id, 'placa_id', p.id), v_actor);
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'sede_distinta_de_la_placa');
      end if;
      -- L1-S-01 y S-02: contador ya visto en esta época, desde este u otro dispositivo.
      if exists (select 1 from dispositivos.lectura_placa l where l.tenant_id = d.tenant_id and l.placa_id = p.id
                    and l.epoca = v_sdm.o_epoca and l.contador = v_sdm.o_contador) then
        perform ledger.registrar_rechazo(d.tenant_id, 'placa_contador_repetido',
          jsonb_build_object('device_id', d.id, 'event_id', c.event_id, 'placa_id', p.id, 'contador', v_sdm.o_contador), v_actor);
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'contador_repetido');
      end if;
      -- L1-S-08: antigüedad declarada mayor de 12 horas, se marca.
      if v_ahora - c.t_wall > interval '12 hours' then
        v_marcas := v_marcas || 'antigua'::text;
      end if;
      if p.contador_max is not null and v_sdm.o_contador < p.contador_max then
        -- L1-S-03: menor que el máximo y nunca visto. Normal con dos móviles sin red, pero no se
        -- acepta en silencio: se retiene para revisión.
        v_resultado := 'retenida';
        v_marcas := v_marcas || 'contador_menor'::text;
        v_motivo_ret := coalesce(v_motivo_ret, 'contador_menor');
      elsif v_motivo_ret is not null then
        v_resultado := 'retenida';
        v_marcas := v_marcas || v_motivo_ret;
      elsif p.contador_max is not null and v_sdm.o_contador - p.contador_max > 50 then
        -- L1-S-39: salto grande sin eventos intermedios. No se deniega; se marca y se alerta.
        v_resultado := 'aceptada_salto';
        perform ledger.registrar_rechazo(d.tenant_id, 'placa_salto_contador',
          jsonb_build_object('placa_id', p.id, 'desde', p.contador_max, 'hasta', v_sdm.o_contador), v_actor);
      else
        v_resultado := 'aceptada';
      end if;
    end if;

    -- M2: tope de retenidos pendientes por dispositivo. Por encima se rechaza sin retener y sin
    -- consumir la lectura de la placa, para que un dispositivo (por ejemplo, uno robado que declara
    -- horas anteriores a su revocación) no llene la tabla ni la cola de revisión.
    if v_motivo_ret is not null and (select count(*) from dispositivos.evento_retenido x
          where x.tenant_id = d.tenant_id and x.dispositivo_id = d.id and x.estado = 'pendiente') >= c_tope_retenidos then
      perform ledger.registrar_rechazo(d.tenant_id, 'retenidos_tope_excedido',
        jsonb_build_object('device_id', d.id, 'event_id', c.event_id, 'tope', c_tope_retenidos), v_actor);
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'demasiados_retenidos');
    end if;

    if p.id is not null then
      insert into dispositivos.lectura_placa (tenant_id, placa_id, epoca, contador, resultado, marcas, dispositivo_id, event_id)
      values (d.tenant_id, p.id, v_sdm.o_epoca, v_sdm.o_contador, v_resultado, v_marcas, d.id, c.event_id);
      if p.contador_max is null or v_sdm.o_contador > p.contador_max then
        update dispositivos.placa set contador_max = v_sdm.o_contador, contador_max_en = v_ahora where id = p.id;
      end if;
    end if;

    if v_motivo_ret is not null then
      insert into dispositivos.evento_retenido (tenant_id, dispositivo_id, event_id, contenido, firma, actor, motivo,
                                                placa_id, epoca, contador)
      values (d.tenant_id, d.id, c.event_id, p_contenido, p_firma, v_actor, v_motivo_ret, p.id, v_epoca, v_contador)
      returning * into v_ret;
      perform ledger.registrar_rechazo(d.tenant_id, 'evento_retenido',
        jsonb_build_object('id', v_ret.id, 'motivo', v_motivo_ret, 'device_id', d.id), v_actor);
      return jsonb_build_object('estado', 'retenido', 'motivo', v_motivo_ret, 'id', v_ret.id);
    end if;

    v_res := ledger.ingerir(d.tenant_id, p_contenido, p_firma, 'ecdsa-p256-sha256', true, v_actor);
  exception when sqlstate '22023' or sqlstate '42501' then
    get stacked diagnostics v_codigo = returned_sqlstate, v_mensaje = message_text;
    perform ledger.registrar_rechazo(d.tenant_id, 'evento_no_admitido',
      jsonb_build_object('device_id', d.id, 'event_id', c.event_id, 'sqlstate', v_codigo, 'detalle', left(v_mensaje, 200)), v_actor);
    return jsonb_build_object('estado', 'rechazado',
      'motivo', case v_codigo when '22023' then 'contenido_no_valido' else 'sin_permiso' end);
  end;
  if p.id is not null then
    v_res := v_res || jsonb_build_object('placa', jsonb_build_object('resultado', v_resultado, 'marcas', to_jsonb(v_marcas)));
  end if;
  return v_res;
end
$$;

-- Provisión de una placa: la herramienta (con lector USB) pide las cinco claves derivadas para un
-- UID; el servidor las deriva de la maestra y las entrega una sola vez. Si el UID ya es de una
-- placa del cliente en uso, se reprovisiona con la época siguiente, que invalida las claves y los
-- mensajes anteriores. Un UID revocado o retirado no se reasigna nunca (L1-F-29).
create function dispositivos.borde_provision_claves(p_usuario uuid, p_mfa boolean, p_uid bytea,
  p_sede uuid default null, p_zona uuid default null, p_estado_final text default 'activa')
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  p dispositivos.placa%rowtype;
  v_ver int;
  v_m bytea;
  v_claves jsonb := '[]'::jsonb;
  v_anteriores jsonb := '[]'::jsonb;
  v_antes jsonb;
  i int;
begin
  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  if not found or ru.rol <> 'admin_tenant' or not coalesce(p_mfa, false) then
    raise exception 'Solo un administrador del cliente con segundo factor provisiona placas' using errcode = '42501';
  end if;
  if p_uid is null or octet_length(p_uid) <> 7 then
    raise exception 'El UID de una NTAG 424 DNA tiene 7 bytes' using errcode = '22023';
  end if;
  if p_estado_final not in ('activa', 'reserva') then
    raise exception 'Estado final no válido' using errcode = '22023';
  end if;
  if p_zona is not null and not exists (select 1 from core.zona z where z.tenant_id = ru.tenant_id and z.id = p_zona
                                          and (p_sede is null or z.sede_id = p_sede)) then
    raise exception 'La zona no pertenece al cliente o a la sede' using errcode = '42501';
  end if;
  v_ver := dispositivos.asegurar_maestra(ru.tenant_id);
  select * into p from dispositivos.placa x where x.uid = p_uid for update;
  if found then
    if p.tenant_id <> ru.tenant_id or p.estado in ('revocada', 'retirada') then
      raise exception 'Ese UID no se puede provisionar' using errcode = '42501';
    end if;
    v_antes := jsonb_build_object('id', p.id, 'estado', p.estado, 'epoca', p.epoca);
    -- Para cambiar una clave de la NTAG 424 DNA hay que autenticarse con la actual: la herramienta
    -- recibe también las de la época anterior (o las de fábrica). Una placa que sigue en provisión
    -- (un intento anterior se cortó) conserva su época, y la herramienta prueba en cada ranura la
    -- clave nueva y la anterior, de modo que reanuda sin dejarla inservible (C-B-13). Límite
    -- conocido: si entre el corte y la reanudación se rota la maestra, las anteriores se derivan
    -- con la versión nueva y la reanudación falla sin tocar la placa.
    if p.estado = 'en_provision' and p.epoca = 1 then
      select jsonb_agg(repeat('0', 32)) into v_anteriores from generate_series(0, 4);
    else
      v_m := dispositivos.maestra(ru.tenant_id, p.version_maestra);
      for i in 0 .. 4 loop
        v_anteriores := v_anteriores || to_jsonb(encode(dispositivos.k_placa(v_m, p_uid,
                          case when p.estado = 'en_provision' then p.epoca - 1 else p.epoca end, i), 'hex'));
      end loop;
    end if;
    update dispositivos.placa
       set epoca = case when p.estado = 'en_provision' then p.epoca else p.epoca + 1 end,
           version_maestra = v_ver, estado = 'en_provision', estado_tras_provision = p_estado_final,
           sede_id = coalesce(p_sede, p.sede_id), zona_id = coalesce(p_zona, p.zona_id),
           contador_max = null, contador_max_en = null, provision_iniciada_en = now(), actualizada_en = now()
     where id = p.id
     returning * into p;
  else
    -- Placa de fábrica: las cinco claves son cero.
    select jsonb_agg(repeat('0', 32)) into v_anteriores from generate_series(0, 4);
    insert into dispositivos.placa (tenant_id, uid, sede_id, zona_id, version_maestra, estado_tras_provision)
    values (ru.tenant_id, p_uid, p_sede, p_zona, v_ver, p_estado_final)
    returning * into p;
  end if;
  v_m := dispositivos.maestra(ru.tenant_id, v_ver);
  for i in 0 .. 4 loop
    v_claves := v_claves || to_jsonb(encode(dispositivos.k_placa(v_m, p_uid, p.epoca, i), 'hex'));
  end loop;
  perform dispositivos.auditar(ru.tenant_id, p_usuario, 'provision_placa', 'dispositivos.placa', v_antes,
    jsonb_build_object('id', p.id, 'uid', encode(p_uid, 'hex'), 'epoca', p.epoca, 'version_maestra', v_ver,
                       'sede_id', p.sede_id, 'zona_id', p.zona_id));
  return jsonb_build_object('placa_id', p.id, 'epoca', p.epoca, 'version_maestra', v_ver,
                            'claves', v_claves, 'claves_anteriores', v_anteriores, 'k_meta_ranura', 1, 'k_mac_ranura', 2);
end
$$;

-- Cierre de la provisión: la herramienta lee una vez la placa ya escrita y presenta el mensaje. Si
-- verifica con las claves nuevas, la placa pasa a su estado final y ese contador queda visto.
create function dispositivos.borde_provision_confirmar(p_usuario uuid, p_mfa boolean, p_placa uuid, p_sdm text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  p dispositivos.placa%rowtype;
  v_sdm record;
begin
  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  if not found or ru.rol <> 'admin_tenant' or not coalesce(p_mfa, false) then
    raise exception 'Solo un administrador del cliente con segundo factor provisiona placas' using errcode = '42501';
  end if;
  select * into p from dispositivos.placa x where x.id = p_placa and x.tenant_id = ru.tenant_id;
  if not found or p.estado <> 'en_provision' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'placa_no_esta_en_provision');
  end if;
  select * into v_sdm from dispositivos.verificar_sdm(ru.tenant_id, p_sdm);
  if v_sdm.resultado <> 'placa_en_provision' or v_sdm.o_placa <> p.id then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'la_placa_no_verifica_con_las_claves_nuevas');
  end if;
  insert into dispositivos.lectura_placa (tenant_id, placa_id, epoca, contador, resultado, marcas)
  values (ru.tenant_id, p.id, v_sdm.o_epoca, v_sdm.o_contador, 'provision', array['provision']);
  update dispositivos.placa
     set estado = p.estado_tras_provision, contador_max = v_sdm.o_contador, contador_max_en = clock_timestamp(),
         activada_en = clock_timestamp(), actualizada_en = clock_timestamp()
   where id = p.id;
  perform dispositivos.auditar(ru.tenant_id, p_usuario, 'provision_confirmada', 'dispositivos.placa',
    jsonb_build_object('id', p.id, 'estado', p.estado),
    jsonb_build_object('id', p.id, 'estado', p.estado_tras_provision, 'epoca', p.epoca, 'contador', v_sdm.o_contador));
  return jsonb_build_object('estado', p.estado_tras_provision, 'placa_id', p.id, 'epoca', p.epoca, 'contador', v_sdm.o_contador);
end
$$;

-- ---------------------------------------------------------------------------
-- Núcleo del libro: dos cambios mínimos (ver la cabecera, regla 5)
-- ---------------------------------------------------------------------------

-- Igual que en 20261127000100_libro_inmutable.sql, más la clave opcional "sdm": el mensaje SUN de
-- la placa (PICCData cifrado y MAC en hexadecimal) dentro del contenido que el dispositivo firma.
-- La fórmula del hash no cambia y los eventos ya guardados siguen siendo válidos.
create or replace function ledger.extraer(p_contenido text) returns ledger.campos_evento
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  j jsonb;
  r ledger.campos_evento;
  k text;
  v_origen text;
  v_permitidas constant text[] := array[
    'event_id', 'origen', 'device_id', 'device_seq', 'device_prev_hash', 'boot_id', 't_mono',
    'worker_ref', 'zona_id', 'event_type', 'schema_version', 't_wall', 'declared_time_quality',
    'declared_metodo', 'declared_g_level', 'declared_attestation_level', 'corrige_event_id', 'anchor_type', 'anchor_proof',
    'time_anchor_id', 'pos_commit', 'geocerca', 'precision_m', 'edad_s', 'trust_score',
    'trust_reasons', 'rules_version', 'sdm'];
  v_codigo constant text := '^[A-Za-z0-9_.:+/=-]{1,255}$';
begin
  if octet_length(convert_to(p_contenido, 'UTF8')) > 8192 then
    raise exception 'El contenido supera los 8192 bytes' using errcode = '22023';
  end if;
  begin
    j := p_contenido::jsonb;
  exception when others then
    raise exception 'El contenido no es JSON válido' using errcode = '22023';
  end;
  if jsonb_typeof(j) <> 'object' then
    raise exception 'El contenido debe ser un objeto JSON' using errcode = '22023';
  end if;
  -- Una clave repetida haría que las columnas y el texto guardado dijeran cosas distintas.
  if (select count(*) from json_object_keys(p_contenido::json)) <> (select count(*) from jsonb_object_keys(j)) then
    raise exception 'El contenido repite una clave' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(j) loop
    if k <> all (v_permitidas) then
      raise exception 'Clave no permitida en el contenido: %', left(k, 40) using errcode = '22023';
    end if;
  end loop;

  foreach k in array array['event_id', 'worker_ref'] loop
    if jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k) then
      raise exception 'Campo % ausente o no es un identificador en minúsculas', k using errcode = '22023';
    end if;
  end loop;
  foreach k in array array['zona_id', 'corrige_event_id'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k)) then
      raise exception 'Campo % no es un identificador en minúsculas', k using errcode = '22023';
    end if;
  end loop;
  if jsonb_typeof(j -> 'event_type') is distinct from 'string' or (j ->> 'event_type') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'event_type no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_metodo') is distinct from 'string' or (j ->> 'declared_metodo') !~ '^[a-z][a-z0-9_.]{1,63}$' then
    raise exception 'metodo ausente o no válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_g_level') is distinct from 'number' or (j ->> 'declared_g_level') !~ '^[0-5]$' then
    raise exception 'g_level debe ser un entero de 0 a 5' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'schema_version') is distinct from 'number' or (j ->> 'schema_version') !~ '^[1-9][0-9]{0,3}$' then
    raise exception 'schema_version debe ser un entero positivo' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 't_wall') is distinct from 'string'
     or (j ->> 't_wall') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$' then
    raise exception 't_wall debe ser una fecha ISO 8601 con zona' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'declared_time_quality') is distinct from 'string'
     or (j ->> 'declared_time_quality') not in ('anclada', 'no_anclada', 'sospechosa') then
    raise exception 'time_quality no es válido' using errcode = '22023';
  end if;
  if jsonb_typeof(j -> 'origen') is distinct from 'string' or (j ->> 'origen') not in ('aparato', 'servidor', 'tercero') then
    raise exception 'origen debe ser aparato, servidor o tercero' using errcode = '22023';
  end if;
  v_origen := j ->> 'origen';

  -- Los campos de aparato solo existen en eventos de aparato.
  if v_origen = 'aparato' then
    foreach k in array array['device_id', 'boot_id'] loop
      if jsonb_typeof(j -> k) is distinct from 'string' or not ledger.es_uuid(j ->> k) then
        raise exception 'Campo % ausente o no es un identificador en minúsculas', k using errcode = '22023';
      end if;
    end loop;
    if jsonb_typeof(j -> 'device_seq') is distinct from 'number' or (j ->> 'device_seq') !~ '^[1-9][0-9]{0,17}$' then
      raise exception 'device_seq debe ser un entero positivo' using errcode = '22023';
    end if;
    if jsonb_typeof(j -> 't_mono') is distinct from 'number' or (j ->> 't_mono') !~ '^[0-9]{1,18}$' then
      raise exception 't_mono debe ser un entero no negativo' using errcode = '22023';
    end if;
    if jsonb_typeof(j -> 'device_prev_hash') is distinct from 'string' or (j ->> 'device_prev_hash') !~ '^[0-9a-f]{64}$' then
      raise exception 'device_prev_hash debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
    end if;
  elsif j ?| array['device_id', 'device_seq', 'device_prev_hash', 'boot_id', 't_mono', 'sdm'] then
    raise exception 'Un evento que no es de aparato no lleva campos de aparato' using errcode = '22023';
  end if;

  if j ? 'declared_attestation_level' and (jsonb_typeof(j -> 'declared_attestation_level') is distinct from 'string'
       or (j ->> 'declared_attestation_level') not in ('ninguna', 'plataforma', 'hardware')) then
    raise exception 'attestation_level no es válido' using errcode = '22023';
  end if;
  foreach k in array array['anchor_type', 'anchor_proof', 'time_anchor_id'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'string' or (j ->> k) !~ v_codigo) then
      raise exception 'Campo % no es un código válido', k using errcode = '22023';
    end if;
  end loop;
  if j ? 'pos_commit' and (jsonb_typeof(j -> 'pos_commit') is distinct from 'string' or (j ->> 'pos_commit') !~ '^[0-9a-f]{64}$') then
    raise exception 'pos_commit debe ser un hash hexadecimal de 64 caracteres' using errcode = '22023';
  end if;
  -- Mensaje SUN de la placa: PICCData cifrado (16 bytes) y MAC truncado (8 bytes), en minúsculas.
  if j ? 'sdm' and (jsonb_typeof(j -> 'sdm') is distinct from 'string' or (j ->> 'sdm') !~ '^[0-9a-f]{32}:[0-9a-f]{16}$') then
    raise exception 'sdm debe ser PICCData y MAC en hexadecimal (32:16)' using errcode = '22023';
  end if;
  if j ? 'geocerca' and (jsonb_typeof(j -> 'geocerca') is distinct from 'string'
       or (j ->> 'geocerca') not in ('dentro', 'fuera', 'desconocida')) then
    raise exception 'geocerca no es válida' using errcode = '22023';
  end if;
  foreach k in array array['precision_m', 'edad_s', 'trust_score', 'rules_version'] loop
    if j ? k and (jsonb_typeof(j -> k) is distinct from 'number' or (j ->> k) !~ '^[0-9]{1,9}$') then
      raise exception 'Campo % debe ser un entero no negativo', k using errcode = '22023';
    end if;
  end loop;
  if j ? 'trust_reasons' and (jsonb_typeof(j -> 'trust_reasons') is distinct from 'array'
       or jsonb_array_length(j -> 'trust_reasons') > 20
       or exists (select 1 from jsonb_array_elements(j -> 'trust_reasons') x
                   where jsonb_typeof(x) is distinct from 'string' or (x #>> '{}') !~ '^[a-z0-9_.]{1,64}$')) then
    raise exception 'trust_reasons debe ser una lista de hasta 20 códigos' using errcode = '22023';
  end if;

  r.event_id := (j ->> 'event_id')::uuid;
  r.origen := v_origen;
  r.device_id := (j ->> 'device_id')::uuid;
  r.device_seq := (j ->> 'device_seq')::bigint;
  r.device_prev_hash := j ->> 'device_prev_hash';
  r.worker_ref := (j ->> 'worker_ref')::uuid;
  r.zona_id := (j ->> 'zona_id')::uuid;
  r.event_type := j ->> 'event_type';
  r.schema_version := (j ->> 'schema_version')::int;
  begin
    r.t_wall := (j ->> 't_wall')::timestamptz;
  exception when others then
    raise exception 't_wall no es una fecha válida' using errcode = '22023';
  end;
  -- Cota de cordura: el servidor no corrige la hora declarada, pero rechaza lo absurdo.
  if r.t_wall < timestamptz '2020-01-01 00:00:00+00' or r.t_wall >= timestamptz '2100-01-01 00:00:00+00' then
    raise exception 't_wall fuera del rango admitido (2020 a 2099)' using errcode = '22023';
  end if;
  r.t_mono := (j ->> 't_mono')::bigint;
  r.boot_id := (j ->> 'boot_id')::uuid;
  r.time_quality_declarado := j ->> 'declared_time_quality';
  r.metodo_declarado := j ->> 'declared_metodo';
  r.g_level_declarado := (j ->> 'declared_g_level')::smallint;
  r.attestation_declarado := j ->> 'declared_attestation_level';
  r.corrige_event_id := (j ->> 'corrige_event_id')::uuid;
  return r;
end
$$;

-- Igual que en la 1.2, más tres reglas que cierran el punto que D-035 dejó para la 1.3 (un
-- dispositivo sin autenticar podía escribir en la cadena de otro): esta vía sin firma ya no admite
-- el identificador de un dispositivo registrado, ni un mensaje de placa (que solo se verifica por la
-- vía firmada), ni ningún evento de aparato si el cliente activa el módulo
-- dispositivo_registrado_obligatorio. Los reintentos de eventos propios ya guardados siguen
-- contestando duplicado antes de estas reglas.
create or replace function ledger.ingerir_evento(p_contenido text, p_firma bytea default null, p_firma_alg text default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := app.current_tenant_id();
  v_rol core.rol := app.current_rol();
  c ledger.campos_evento;
  w core.trabajador%rowtype;
  v_sedes uuid[];
  v_dup bigint;
begin
  if v_tenant is null or v_rol is null or v_rol = 'superadmin' then
    raise exception 'Sin permiso para registrar eventos' using errcode = '42501';
  end if;
  -- El claim puede estar vigente después de perder el rol (dura lo que el token). Para escribir en
  -- el libro se confirma contra la tabla de roles, y las sedes del supervisor salen de ella.
  select r.sedes into v_sedes from core.rol_usuario r
   where r.user_id = auth.uid() and r.tenant_id = v_tenant and r.rol = v_rol;
  if not found then
    raise exception 'El rol del usuario ya no está vigente' using errcode = '42501';
  end if;
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  -- Reintento de un evento propio ya guardado: se contesta duplicado aunque el ámbito haya
  -- cambiado desde entonces. Solo a quien lo registró y con el mismo contenido.
  select k.seq into v_dup from ledger.evento_clave k
    join ledger.evento e on e.tenant_id = k.tenant_id and e.seq = k.seq and e.t_received = k.t_received
   where k.tenant_id = v_tenant and k.event_id = c.event_id and e.registrado_por = ledger.seudonimo_autor(v_tenant, auth.uid(), false)
     and (k.hash_dispositivo = ledger.hash_dispositivo(p_contenido) or e.contenido::jsonb = p_contenido::jsonb);
  if found then
    return jsonb_build_object('estado', 'duplicado', 'seq', v_dup);
  end if;
  -- 1.3: reglas de dispositivo.
  if exists (select 1 from core.modulo_tenant m where m.tenant_id = v_tenant
                and m.modulo = 'dispositivo_registrado_obligatorio' and m.activo) then
    raise exception 'Este cliente solo admite eventos firmados por un dispositivo registrado' using errcode = '42501';
  end if;
  if exists (select 1 from dispositivos.dispositivo d where d.tenant_id = v_tenant and d.id = c.device_id) then
    raise exception 'Un dispositivo registrado solo registra eventos firmados por su vía' using errcode = '42501';
  end if;
  if p_contenido::jsonb ? 'sdm' then
    raise exception 'El mensaje de placa solo se acepta por la vía firmada, que lo verifica' using errcode = '42501';
  end if;
  select * into w from core.trabajador t where t.tenant_id = v_tenant and t.worker_ref = c.worker_ref;
  if found then
    if v_rol = 'operario' and w.user_id is distinct from auth.uid() then
      raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
    elsif v_rol = 'supervisor' and not coalesce(w.sede_id = any (v_sedes), false) then
      raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
    end if;
  end if;
  return ledger.ingerir(v_tenant, p_contenido, p_firma, p_firma_alg, false, ledger.seudonimo_autor(v_tenant, auth.uid()));
end
$$;

-- ---------------------------------------------------------------------------
-- Permisos y RLS
-- ---------------------------------------------------------------------------

revoke all on all tables in schema dispositivos from public, anon, authenticated, service_role, kanten_borde;
revoke all on all functions in schema dispositivos from public, anon, authenticated, service_role, kanten_borde;

grant execute on function dispositivos.emitir_codigo_alta(text, uuid, uuid) to authenticated;
grant execute on function dispositivos.revocar_dispositivo(uuid, text, text) to authenticated;
grant execute on function dispositivos.cambiar_estado_placa(uuid, text) to authenticated;
grant execute on function dispositivos.revisar_retenido(uuid, text) to authenticated;

grant execute on function dispositivos.borde_clave(uuid) to kanten_borde;
grant execute on function dispositivos.borde_canjear_alta(text, bytea, uuid) to kanten_borde;
grant execute on function dispositivos.borde_estado(uuid, bytea, text) to kanten_borde;
grant execute on function dispositivos.borde_confirmar_borrado(uuid, bytea, text) to kanten_borde;
grant execute on function dispositivos.borde_ingerir(uuid, uuid, bytea, text, bytea) to kanten_borde;
grant execute on function dispositivos.borde_provision_claves(uuid, boolean, bytea, uuid, uuid, text) to kanten_borde;
grant execute on function dispositivos.borde_provision_confirmar(uuid, boolean, uuid, text) to kanten_borde;

-- Lectura con RLS. Sin escritura directa: todo cambio pasa por las funciones de arriba.
grant select (id, tenant_id, tipo, sede_id, usuario_id, huella, alg, attestation_level, estado, alta_en, revocado_en,
              modo_revocacion, motivo_revocacion, borrado_confirmado_en, ultimo_contacto_en)
  on dispositivos.dispositivo to authenticated;
-- Del código de alta nunca se lee el resumen del verificador.
grant select (id, tenant_id, selector, tipo, sede_id, usuario_id, emitido_en, caduca_en, intentos_fallidos, usado_en, dispositivo_id)
  on dispositivos.codigo_alta to authenticated;
grant select on dispositivos.placa, dispositivos.lectura_placa to authenticated;
grant select (id, tenant_id, dispositivo_id, event_id, motivo, placa_id, epoca, contador, recibido_en, estado, revisado_en)
  on dispositivos.evento_retenido to authenticated;

alter table dispositivos.dispositivo enable row level security;
alter table dispositivos.codigo_alta enable row level security;
alter table dispositivos.placa enable row level security;
alter table dispositivos.lectura_placa enable row level security;
alter table dispositivos.evento_retenido enable row level security;
alter table dispositivos.nonce_usado enable row level security;

-- Dispositivos: el administrador y el dispatcher ven todos los del cliente; el supervisor, los de
-- sus sedes; el operario, solo los suyos.
create policy dispositivo_leer on dispositivos.dispositivo for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or (app.current_rol() = 'operario' and usuario_id = auth.uid())));

create policy codigo_alta_leer on dispositivos.codigo_alta for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');

create policy placa_leer on dispositivos.placa for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))));

create policy lectura_placa_leer on dispositivos.lectura_placa for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() in ('admin_tenant', 'dispatcher')
              or (app.current_rol() = 'supervisor'
                  and exists (select 1 from dispositivos.placa p where p.id = lectura_placa.placa_id
                                 and p.sede_id = any (app.current_sedes())))));

create policy evento_retenido_leer on dispositivos.evento_retenido for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');

-- Valores aleatorios usados: sin permiso de lectura para la API (no hay GRANT). La política existe
-- para que la tabla cumpla la regla de RLS con política; solo la usan las funciones del borde.
create policy nonce_usado_leer on dispositivos.nonce_usado for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
