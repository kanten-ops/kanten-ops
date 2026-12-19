-- Provisión remota de etiquetas NFC (NTAG 424 DNA): el instalador, en cualquier país, compra las etiquetas donde esté, las prepara con un
-- lector PC/SC en su ordenador y la herramienta pide al servidor, por etiqueta y con el UID leído, las cinco claves derivadas del esquema
-- ops-sdm-v1. La clave maestra del cliente no sale nunca de la base: ni se envía hardware al extranjero ni se entrega la maestra a un
-- ordenador de provisión. Decisión D-109 de docs/REGISTRO_DE_DECISIONES.md; nota de descubrimiento en docs/descubrimiento/NFC_FICHAJE_SDM.md,
-- sección 8.
--
-- Qué ya existía y se reutiliza (migraciones 20261201000100 y 20270120000100): la maestra envuelta de cada cliente y la derivación
-- dispositivos.k_placa, la tabla dispositivos.placa (la que lista la consola como «etiquetas NFC»), el verificador dispositivos.verificar_sdm,
-- el alta con sus validaciones (fich.borde_registrar_etiqueta, ahora con su núcleo extraído) y la cadena de auditoría. Las rutas
-- dispositivos.borde_provision_claves y borde_provision_confirmar quedan como estaban: entregan las diez claves de golpe a un administrador con
-- segundo factor y no limitan el ritmo; la ruta nueva las sustituye para quien instala y es la que usa la herramienta con --remoto.
--
-- Reglas que esta migración impone:
--  1. Quién provisiona. Un administrador de la empresa con segundo factor, o una cuenta de la empresa a la que el administrador ha dado una
--     habilitación de instalador con caducidad (de 1 hora a 30 días, una vigente por cuenta, revocable al instante). No se crea un rol nuevo:
--     el rol decide qué datos ve una persona en toda la aplicación, y un instalador no ve ninguno; lo que necesita es poder obtener claves de
--     etiquetas de su empresa durante unos días, y eso es un permiso con fecha, no un rol. La plataforma (superadministrador) no provisiona
--     etiquetas de un cliente, como no abre sus sesiones de soporte (D-100). La sesión exige segundo factor verificado hace menos de 4 horas.
--  2. Una concesión por etiqueta. El instalador pide con el UID que leyó; el servidor registra la etiqueta (alta en dispositivos.placa con su
--     sede o su persona, o la retoma si quedó a medias, o la reprovisiona con la época siguiente si se pide expresamente) y emite una
--     concesión de 10 minutos, ligada a la cuenta, a la sesión y al UID. Las claves no van en la concesión: se piden por etapa («anteriores»,
--     solo al reprovisionar, y «nuevas»), una sola vez por etapa y solo para ese UID. Un corte a mitad se reanuda con una concesión nueva.
--  3. La respuesta de claves solo existe en el resultado de la función: no se guarda en ninguna tabla, ni en la auditoría, ni en el rechazo.
--  4. Límite de ritmo por cuenta y por empresa (tres concesiones abiertas a la vez, 150 por hora y cuenta, 1.000 al día y empresa, 20 sin cerrar
--     por hora y 8 por etiqueta al día) y tope de rechazos registrados. Todo lo que cambia algo queda en la cadena de auditoría de la empresa
--     con el autor seudonimizado; todo rechazo queda en una tabla de solo inserción y el primero de cada ráfaga, también en la cadena.
--  5. La dirección que se graba en la etiqueta y los ajustes SDM los fija el servidor (ops.nfc_url_base de la función de borde y el descriptor
--     ops-sdm-v1), de modo que quien instala no puede grabar una dirección propia y una herramienta antigua se detiene si el descriptor cambia.
--  6. Toda tabla lleva RLS y política; la API solo lee y escriben las funciones; todo UPDATE y DELETE lleva WHERE.

-- ---------------------------------------------------------------------------------------------
-- 1. Núcleo del alta de etiquetas, extraído de fich.borde_registrar_etiqueta
-- ---------------------------------------------------------------------------------------------

-- Misma lógica que tenía borde_registrar_etiqueta después de sus comprobaciones de rol, segundo factor y módulo, que se quedan en ella. La
-- usan ahora el alta por la consola y la provisión remota, de modo que las dos aplican las mismas reglas.
create function fich.registrar_etiqueta_nucleo(p_tenant uuid, p_usuario uuid, p_uid bytea, p_tipo text, p_nombre text, p_sede uuid,
  p_zona uuid, p_worker_ref uuid, p_sustituye uuid default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  w core.trabajador%rowtype;
  v_sede uuid := p_sede;
  v_ant dispositivos.placa%rowtype;
  v_ver int;
  v_nueva dispositivos.placa%rowtype;
  v_nombre text := nullif(btrim(coalesce(p_nombre, '')), '');
begin
  if p_uid is null or octet_length(p_uid) <> 7 then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'uid_no_valido');
  end if;
  if p_tipo is null or p_tipo not in ('placa', 'tarjeta') then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'tipo_no_valido');
  end if;
  if v_nombre is not null and length(v_nombre) > 80 then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'nombre_demasiado_largo');
  end if;
  if p_tipo = 'tarjeta' then
    select * into w from core.trabajador t where t.tenant_id = p_tenant and t.worker_ref = p_worker_ref;
    if not found then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'trabajador_desconocido');
    end if;
    if w.estado = 'baja' then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'trabajador_de_baja');
    end if;
    v_sede := w.sede_id;
  else
    if p_worker_ref is not null then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'una_placa_no_tiene_titular');
    end if;
    if v_sede is null or not exists (select 1 from core.sede x where x.tenant_id = p_tenant and x.id = v_sede) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'sede_no_valida');
    end if;
    if p_zona is not null and not exists (select 1 from core.zona z where z.tenant_id = p_tenant and z.id = p_zona and z.sede_id = v_sede) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'zona_no_valida');
    end if;
  end if;
  -- Mismo mensaje para un UID de otro cliente y para uno que ya es de este: no se dan pistas entre clientes.
  if exists (select 1 from dispositivos.placa x where x.uid = p_uid) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'uid_no_registrable');
  end if;
  if p_sustituye is not null then
    select * into v_ant from dispositivos.placa x where x.id = p_sustituye and x.tenant_id = p_tenant for update;
    if not found then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'etiqueta_a_sustituir_desconocida');
    end if;
    if v_ant.tipo <> p_tipo or v_ant.estado = 'retirada' or v_ant.sustituida_por is not null
       or (p_tipo = 'tarjeta' and v_ant.trabajador_id is distinct from w.id)
       or (p_tipo = 'placa' and (coalesce(v_ant.sede_id, (select z.sede_id from core.zona z where z.id = v_ant.zona_id)) is distinct from v_sede)) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'sustitucion_no_valida');
    end if;
  end if;
  -- Una persona tiene una sola tarjeta viva: para darle otra hay que sustituir la que tiene.
  if p_tipo = 'tarjeta' and exists (select 1 from dispositivos.placa x where x.tenant_id = p_tenant and x.trabajador_id = w.id and x.tipo = 'tarjeta'
                                      and x.estado in ('en_provision', 'activa', 'reserva') and x.id is distinct from v_ant.id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_tiene_tarjeta');
  end if;
  v_ver := dispositivos.asegurar_maestra(p_tenant);
  if v_ant.id is not null and v_ant.estado <> 'revocada' then
    update dispositivos.placa set estado = 'revocada', motivo_revocacion = 'sustitucion', actualizada_en = clock_timestamp() where id = v_ant.id;
  end if;
  insert into dispositivos.placa (tenant_id, uid, tipo, nombre, sede_id, zona_id, trabajador_id, version_maestra, estado, estado_tras_provision)
  values (p_tenant, p_uid, p_tipo, v_nombre, v_sede, case when p_tipo = 'placa' then p_zona end, w.id, v_ver, 'en_provision', 'activa')
  returning * into v_nueva;
  if v_ant.id is not null then
    update dispositivos.placa set sustituida_por = v_nueva.id, actualizada_en = clock_timestamp() where id = v_ant.id;
  end if;
  perform dispositivos.auditar(p_tenant, p_usuario, case when v_ant.id is null then 'registrar_etiqueta' else 'sustituir_etiqueta' end,
    'dispositivos.placa:' || v_nueva.id,
    case when v_ant.id is null then null else jsonb_build_object('id', v_ant.id, 'estado', v_ant.estado) end,
    jsonb_build_object('id', v_nueva.id, 'tipo', p_tipo, 'estado', 'en_provision', 'sede_id', v_sede, 'zona_id', v_nueva.zona_id,
                       'titular', w.worker_ref, 'sustituye', v_ant.id));
  return jsonb_build_object('estado', 'registrada', 'placa_id', v_nueva.id, 'tipo', p_tipo, 'estado_placa', 'en_provision',
                            'uid_fin', right(encode(p_uid, 'hex'), 4), 'sustituye', v_ant.id);
end
$$;

-- La puerta del alta por la consola conserva sus tres comprobaciones y su orden; el resto lo hace el núcleo.
create or replace function fich.borde_registrar_etiqueta(p_usuario uuid, p_claims jsonb, p_uid bytea, p_tipo text, p_nombre text, p_sede uuid,
  p_zona uuid, p_worker_ref uuid, p_sustituye uuid default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  e jsonb;
  f acceso.factores;
begin
  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  if not found or ru.rol <> 'admin_tenant' or ru.tenant_id is null then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'solo_el_administrador');
  end if;
  e := acceso.evaluar(p_usuario, coalesce(p_claims, '{}'::jsonb));
  f := acceso.factores_de(p_usuario, acceso.sesion_id(p_claims), coalesce(p_claims, '{}'::jsonb));
  if not coalesce((e ->> 'cumple')::boolean, true) or not (coalesce(f.totp, false) or coalesce(f.llave, false)) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'pide_segundo_factor');
  end if;
  if not app.modulo_activo_en(ru.tenant_id, 'placas_nfc') then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'modulo_no_contratado');
  end if;
  return fich.registrar_etiqueta_nucleo(ru.tenant_id, p_usuario, p_uid, p_tipo, p_nombre, p_sede, p_zona, p_worker_ref, p_sustituye);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Habilitación de instalador, concesión de provisión y registro de rechazos
-- ---------------------------------------------------------------------------------------------

-- Permiso con fecha que el administrador de la empresa da a una cuenta de su empresa para provisionar etiquetas. No lleva datos de la persona
-- más que la cuenta; el administrador ve su correo por api.instaladores.
create table dispositivos.habilitacion_instalador (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  user_id uuid not null,
  estado text not null default 'activa' check (estado in ('activa', 'revocada')),
  motivo text not null check (length(btrim(motivo)) between 5 and 300),
  concedida_por uuid not null,
  concedida_en timestamptz not null default clock_timestamp(),
  caduca_en timestamptz not null,
  revocada_en timestamptz,
  revocada_por uuid,
  motivo_revocacion text check (motivo_revocacion is null or length(btrim(motivo_revocacion)) between 3 and 300),
  unique (tenant_id, id),
  check ((estado = 'activa') = (revocada_en is null)),
  check (caduca_en > concedida_en and caduca_en <= concedida_en + interval '30 days')
);
-- Una vigente por cuenta. Renovar es revocar la anterior («sustituida») y conceder otra.
create unique index habilitacion_una_activa on dispositivos.habilitacion_instalador (tenant_id, user_id) where estado = 'activa';
create index on dispositivos.habilitacion_instalador (tenant_id, concedida_en desc);

-- Una concesión por etiqueta y por intento. No guarda claves: guarda cuándo se entregó cada etapa. El autor es el seudónimo de la cuenta.
create table dispositivos.concesion_provision (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  placa_id uuid not null,
  uid bytea not null check (octet_length(uid) = 7),
  actor uuid not null,
  via text not null check (via in ('administrador', 'instalador')),
  habilitacion_id uuid,
  sesion_id uuid,
  epoca int not null check (epoca between 1 and 255),
  epoca_anterior int check (epoca_anterior between 1 and 255),
  version_maestra int not null check (version_maestra >= 1),
  version_maestra_anterior int check (version_maestra_anterior >= 1),
  reprovision boolean not null default false,
  emitida_en timestamptz not null default clock_timestamp(),
  caduca_en timestamptz not null,
  anteriores_entregadas_en timestamptz,
  nuevas_entregadas_en timestamptz,
  verificaciones int not null default 0 check (verificaciones between 0 and 5),
  estado text not null default 'emitida' check (estado in ('emitida', 'confirmada', 'anulada')),
  cerrada_en timestamptz,
  motivo_cierre text check (motivo_cierre is null or length(motivo_cierre) <= 60),
  contador_cierre int check (contador_cierre between 0 and 16777215),
  unique (tenant_id, id),
  foreign key (tenant_id, placa_id) references dispositivos.placa (tenant_id, id) on delete restrict,
  foreign key (tenant_id, habilitacion_id) references dispositivos.habilitacion_instalador (tenant_id, id) on delete restrict,
  check ((estado = 'emitida') = (cerrada_en is null)),
  check (epoca_anterior is null or epoca_anterior < epoca),
  check ((epoca_anterior is null) = (version_maestra_anterior is null)),
  check (caduca_en > emitida_en and caduca_en <= emitida_en + interval '15 minutes')
);
create index on dispositivos.concesion_provision (tenant_id, actor, emitida_en desc);
create index on dispositivos.concesion_provision (tenant_id, uid, emitida_en desc);
create index on dispositivos.concesion_provision (tenant_id, emitida_en desc);

-- Todo rechazo de la ruta remota, con la cuenta (seudónimo), la acción y el motivo. Sirve de rastro y de tope: sin claves ni mensajes de etiqueta.
create table dispositivos.provision_rechazo (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  actor uuid not null,
  accion text not null check (accion in ('solicitar', 'claves', 'verificar', 'cerrar', 'anular', 'comprobar')),
  motivo text not null check (length(motivo) between 3 and 60),
  momento timestamptz not null default clock_timestamp()
);
create index on dispositivos.provision_rechazo (tenant_id, actor, momento desc);

-- Del permiso solo cambia su revocación; la concesión solo avanza (entregas, verificaciones, cierre); el rechazo no cambia. Nada se borra.
create function dispositivos.proteger_provision_remota() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op in ('DELETE', 'TRUNCATE') then
    raise exception 'El rastro de la provisión remota no se borra' using errcode = '42501';
  end if;
  if tg_table_name = 'provision_rechazo' then
    raise exception 'Un rechazo registrado no cambia' using errcode = '42501';
  end if;
  if tg_table_name = 'habilitacion_instalador' then
    if old.estado <> 'activa' or new.estado <> 'revocada'
       or (to_jsonb(new) - 'estado' - 'revocada_en' - 'revocada_por' - 'motivo_revocacion') is distinct from
          (to_jsonb(old) - 'estado' - 'revocada_en' - 'revocada_por' - 'motivo_revocacion') then
      raise exception 'De una habilitación solo cambia su revocación' using errcode = '42501';
    end if;
    return new;
  end if;
  -- concesion_provision
  if old.estado <> 'emitida' then
    raise exception 'Una concesión cerrada no cambia' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'anteriores_entregadas_en' - 'nuevas_entregadas_en' - 'verificaciones' - 'estado' - 'cerrada_en' - 'motivo_cierre' - 'contador_cierre')
       is distinct from
     (to_jsonb(old) - 'anteriores_entregadas_en' - 'nuevas_entregadas_en' - 'verificaciones' - 'estado' - 'cerrada_en' - 'motivo_cierre' - 'contador_cierre')
     or (old.anteriores_entregadas_en is not null and new.anteriores_entregadas_en is distinct from old.anteriores_entregadas_en)
     or (old.nuevas_entregadas_en is not null and new.nuevas_entregadas_en is distinct from old.nuevas_entregadas_en)
     or new.verificaciones < old.verificaciones then
    raise exception 'De una concesión solo avanzan las entregas, las verificaciones y el cierre' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on dispositivos.habilitacion_instalador
  for each row execute function dispositivos.proteger_provision_remota();
create trigger proteger before update or delete on dispositivos.concesion_provision
  for each row execute function dispositivos.proteger_provision_remota();
create trigger proteger before update or delete on dispositivos.provision_rechazo
  for each row execute function dispositivos.proteger_provision_remota();
create trigger proteger_vaciado before truncate on dispositivos.habilitacion_instalador
  for each statement execute function dispositivos.proteger_provision_remota();
create trigger proteger_vaciado before truncate on dispositivos.concesion_provision
  for each statement execute function dispositivos.proteger_provision_remota();
create trigger proteger_vaciado before truncate on dispositivos.provision_rechazo
  for each statement execute function dispositivos.proteger_provision_remota();

-- ---------------------------------------------------------------------------------------------
-- 3. Constantes y auxiliares internas
-- ---------------------------------------------------------------------------------------------

create function dispositivos.provision_limites() returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'caducidad_s', 600,              -- vida de una concesión
    'abiertas_max', 3,               -- concesiones vigentes a la vez por cuenta
    'por_hora_cuenta', 150,          -- concesiones emitidas por cuenta y hora
    'por_dia_empresa', 1000,         -- concesiones emitidas por empresa y día
    'sin_cerrar_por_hora', 20,       -- concesiones caducadas o anuladas sin confirmar, por cuenta y hora
    'por_dia_etiqueta', 8,           -- concesiones por UID y día
    'verificaciones_max', 5,         -- comprobaciones previas al cierre por concesión
    'rechazos_por_10_min', 30,       -- rechazos que se registran por cuenta en 10 minutos
    'segundo_factor_max_s', 14400,   -- antigüedad máxima del segundo factor de la sesión
    'habilitacion_max_horas', 720)   -- duración máxima de una habilitación de instalador
$$;

-- Dirección base de las etiquetas: la fija la función de borde en la transacción (ops.nfc_url_base, desde su secreto OPS_NFC_URL_BASE). Si falta
-- o no es una dirección https sin barra final, se usa la de ensayo, que no abre ninguna página, y la respuesta lo avisa.
create function dispositivos.provision_url_base() returns text
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  v text := nullif(btrim(coalesce(current_setting('ops.nfc_url_base', true), '')), '');
begin
  if v is null or length(v) > 120 or v !~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~-]+)*$' then
    return 'https://placa.opskron.invalid/n';
  end if;
  return v;
end
$$;

-- Descriptor de los ajustes SDM que la herramienta debe aplicar (esquema ops-sdm-v1). La herramienta compara el descriptor con lo que sabe
-- aplicar y se detiene si no coincide: así una versión antigua no graba una configuración que el servidor ya no verifica.
create function dispositivos.provision_ajustes() returns jsonb
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'esquema', 'ops-sdm-v1', 'fichero_ndef', 2, 'comunicacion', 'claro',
    'lectura', 'libre', 'escritura', 'clave_0', 'cambio', 'clave_0',
    'picc', jsonb_build_object('clave', 1, 'cifrado', true, 'uid', true, 'contador', true, 'ascii', true),
    'mac', jsonb_build_object('clave', 2, 'entrada', 'vacia'),
    'contador_de_lectura', 'sin_acceso',
    'claves', 5, 'version_de_clave', 'epoca')
$$;

-- Quién llama y con qué derecho. Devuelve el motivo del rechazo, o nulo si puede provisionar. No distingue entre «no existe» y «no es tuyo».
create function dispositivos.provision_actor(p_usuario uuid, p_claims jsonb,
  out o_motivo text, out o_tenant uuid, out o_via text, out o_actor uuid, out o_sesion uuid, out o_habilitacion uuid)
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  f acceso.factores;
  v_ult timestamptz;
begin
  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  if not found or ru.tenant_id is null or ru.rol = 'superadmin' then
    o_motivo := 'sin_rol_vigente';
    return;
  end if;
  o_tenant := ru.tenant_id;
  o_actor := ledger.seudonimo_autor(ru.tenant_id, p_usuario);
  o_sesion := acceso.sesion_id(coalesce(p_claims, '{}'::jsonb));
  f := acceso.factores_de(p_usuario, o_sesion, coalesce(p_claims, '{}'::jsonb));
  if not (coalesce(f.totp, false) or coalesce(f.llave, false)) then
    o_motivo := 'pide_segundo_factor';
    return;
  end if;
  v_ult := greatest(f.totp_en, f.llave_en);
  if v_ult is not null and v_ult < clock_timestamp() - make_interval(secs => (dispositivos.provision_limites() ->> 'segundo_factor_max_s')::int) then
    o_motivo := 'segundo_factor_antiguo';
    return;
  end if;
  if ru.rol = 'admin_tenant' then
    o_via := 'administrador';
  else
    select h.id into o_habilitacion from dispositivos.habilitacion_instalador h
     where h.tenant_id = ru.tenant_id and h.user_id = p_usuario and h.estado = 'activa' and h.caduca_en > clock_timestamp();
    if not found then
      o_motivo := 'sin_permiso';
      return;
    end if;
    o_via := 'instalador';
  end if;
  if not app.modulo_activo_en(ru.tenant_id, 'placas_nfc') then
    o_motivo := 'modulo_no_contratado';
  end if;
end
$$;

-- Registra un rechazo con tope y devuelve la respuesta. El primero de cada ráfaga de diez minutos entra también en la cadena de auditoría.
create function dispositivos.provision_rechazar(p_tenant uuid, p_actor uuid, p_accion text, p_motivo text, p_extra jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_n int;
begin
  select count(*) into v_n from dispositivos.provision_rechazo r
   where r.tenant_id = p_tenant and r.actor = p_actor and r.momento > clock_timestamp() - interval '10 minutes';
  if v_n >= (dispositivos.provision_limites() ->> 'rechazos_por_10_min')::int then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'exceso_de_ritmo', 'espera_s', 600);
  end if;
  insert into dispositivos.provision_rechazo (tenant_id, actor, accion, motivo) values (p_tenant, p_actor, p_accion, left(p_motivo, 60));
  if v_n = 0 then
    perform ledger.registrar_auditoria(p_tenant, p_actor, 'provision_remota_rechazada', 'dispositivos.provision:' || p_accion, null,
      jsonb_build_object('accion', p_accion, 'motivo', p_motivo)::text);
  end if;
  return jsonb_build_object('estado', 'rechazado', 'motivo', p_motivo) || coalesce(p_extra, '{}'::jsonb);
end
$$;

-- Límite de ritmo de una concesión nueva. Devuelve el motivo si se supera alguno, o nulo.
create function dispositivos.provision_limite(p_tenant uuid, p_actor uuid, p_uid bytea) returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  l jsonb := dispositivos.provision_limites();
  v_ahora timestamptz := clock_timestamp();
begin
  if (select count(*) from dispositivos.concesion_provision c
       where c.tenant_id = p_tenant and c.actor = p_actor and c.estado = 'emitida' and c.caduca_en > v_ahora and c.uid <> p_uid) >= (l ->> 'abiertas_max')::int then
    return 'demasiadas_concesiones_abiertas';
  end if;
  if (select count(*) from dispositivos.concesion_provision c
       where c.tenant_id = p_tenant and c.actor = p_actor and c.emitida_en > v_ahora - interval '1 hour') >= (l ->> 'por_hora_cuenta')::int then
    return 'exceso_de_ritmo';
  end if;
  if (select count(*) from dispositivos.concesion_provision c
       where c.tenant_id = p_tenant and c.emitida_en > v_ahora - interval '1 day') >= (l ->> 'por_dia_empresa')::int then
    return 'exceso_de_ritmo';
  end if;
  if (select count(*) from dispositivos.concesion_provision c
       where c.tenant_id = p_tenant and c.actor = p_actor and c.emitida_en > v_ahora - interval '1 hour' and c.estado <> 'confirmada'
         and (c.estado = 'anulada' or c.caduca_en <= v_ahora)) >= (l ->> 'sin_cerrar_por_hora')::int then
    return 'demasiados_intentos_sin_cerrar';
  end if;
  if (select count(*) from dispositivos.concesion_provision c
       where c.tenant_id = p_tenant and c.uid = p_uid and c.emitida_en > v_ahora - interval '1 day') >= (l ->> 'por_dia_etiqueta')::int then
    return 'exceso_de_ritmo_etiqueta';
  end if;
  return null;
end
$$;

-- Claves de una etiqueta para una época y una versión de maestra, como lista de cinco cadenas hexadecimales (ranuras 0 a 4).
create function dispositivos.provision_claves_de(p_tenant uuid, p_version int, p_uid bytea, p_epoca int) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_m bytea := dispositivos.maestra(p_tenant, p_version);
  v_r jsonb := '[]'::jsonb;
  i int;
begin
  for i in 0 .. 4 loop
    v_r := v_r || to_jsonb(encode(dispositivos.k_placa(v_m, p_uid, p_epoca, i), 'hex'));
  end loop;
  return v_r;
end
$$;

-- Comprobación de la concesión que comparten las etapas, la verificación previa y el cierre. Devuelve el motivo del rechazo o nulo.
create function dispositivos.provision_concesion_valida(c dispositivos.concesion_provision, p_tenant uuid, p_actor uuid, p_sesion uuid, p_uid bytea)
returns text
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if c.id is null or c.tenant_id is distinct from p_tenant then
    return 'concesion_desconocida';
  end if;
  if c.actor is distinct from p_actor or c.sesion_id is distinct from p_sesion then
    return 'concesion_desconocida';
  end if;
  if c.estado <> 'emitida' then
    return 'concesion_cerrada';
  end if;
  if c.caduca_en <= clock_timestamp() then
    return 'concesion_caducada';
  end if;
  if p_uid is null or octet_length(p_uid) <> 7 or not dispositivos.iguales(p_uid, c.uid) then
    return 'uid_no_coincide';
  end if;
  return null;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Puerta del servicio de confianza: la provisión remota
-- ---------------------------------------------------------------------------------------------

-- Pide la concesión de una etiqueta. Registra la etiqueta si es nueva, retoma la que quedó en provisión o, con p_reprovisionar, abre la época
-- siguiente de una ya activa. No devuelve claves.
create function dispositivos.borde_provision_solicitar(p_usuario uuid, p_claims jsonb, p_uid bytea, p_tipo text, p_nombre text, p_sede uuid,
  p_zona uuid, p_worker_ref uuid, p_sustituye uuid default null, p_estado_final text default 'activa', p_reprovisionar boolean default false)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  l jsonb := dispositivos.provision_limites();
  v_lim text;
  p dispositivos.placa%rowtype;
  v_final text := coalesce(p_estado_final, 'activa');
  v_ver int;
  v_ver_ant int;
  v_ant int;
  v_reprov boolean := false;
  v_reg jsonb;
  v_det text;
  v_c dispositivos.concesion_provision%rowtype;
  v_base text := dispositivos.provision_url_base();
begin
  select * into a from dispositivos.provision_actor(p_usuario, p_claims);
  if a.o_motivo = 'sin_rol_vigente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if a.o_motivo is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', a.o_motivo);
  end if;
  if p_uid is null or octet_length(p_uid) <> 7 then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'uid_no_valido');
  end if;
  if p_tipo is null or p_tipo not in ('placa', 'tarjeta') then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'tipo_no_valido');
  end if;
  if v_final not in ('activa', 'reserva') then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'estado_final_no_valido');
  end if;
  v_lim := dispositivos.provision_limite(a.o_tenant, a.o_actor, p_uid);
  if v_lim is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', v_lim, jsonb_build_object('espera_s', 300));
  end if;

  select * into p from dispositivos.placa x where x.uid = p_uid for update;
  if not found then
    -- Etiqueta nueva: se registra con las mismas reglas que el alta de la consola.
    begin
      v_reg := fich.registrar_etiqueta_nucleo(a.o_tenant, p_usuario, p_uid, p_tipo, p_nombre, p_sede, p_zona, p_worker_ref, p_sustituye);
    exception when sqlstate '42501' then
      get stacked diagnostics v_det = pg_exception_detail;
      if v_det = 'gracia_vencida' then
        return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'gracia_vencida');
      end if;
      raise;
    end;
    if v_reg ->> 'estado' <> 'registrada' then
      return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', coalesce(v_reg ->> 'motivo', 'registro_rechazado'));
    end if;
    select * into p from dispositivos.placa x where x.id = (v_reg ->> 'placa_id')::uuid for update;
    if v_final <> 'activa' then
      update dispositivos.placa set estado_tras_provision = v_final, actualizada_en = clock_timestamp() where id = p.id returning * into p;
    end if;
    v_ver := p.version_maestra;
  else
    -- Mismo mensaje para el UID de otra empresa que para uno que no se puede provisionar: no se dan pistas entre empresas.
    if p.tenant_id <> a.o_tenant then
      return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'uid_no_registrable');
    end if;
    if p.estado in ('revocada', 'retirada') then
      return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'etiqueta_revocada');
    end if;
    if p_sustituye is not null then
      return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'sustitucion_solo_en_alta_nueva');
    end if;
    if p.tipo <> p_tipo
       or (p_tipo = 'placa' and p_sede is not null and p_sede is distinct from coalesce(p.sede_id, (select z.sede_id from core.zona z where z.id = p.zona_id)))
       or (p_tipo = 'placa' and p_zona is not null and p_zona is distinct from p.zona_id)
       or (p_tipo = 'tarjeta' and p_worker_ref is not null
           and p_worker_ref is distinct from (select t.worker_ref from core.trabajador t where t.tenant_id = p.tenant_id and t.id = p.trabajador_id)) then
      return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'destino_no_coincide');
    end if;
    if p.estado in ('activa', 'reserva') then
      if not coalesce(p_reprovisionar, false) then
        return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'etiqueta_ya_registrada');
      end if;
      if p.epoca >= 255 then
        return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'epoca_agotada');
      end if;
      v_reprov := true;
    end if;
    v_ver := dispositivos.asegurar_maestra(p.tenant_id);
    v_ver_ant := p.version_maestra;
    -- Una etiqueta que sigue en provisión conserva su época; una activa pasa a la siguiente, que invalida las lecturas anteriores.
    update dispositivos.placa
       set epoca = case when v_reprov then p.epoca + 1 else p.epoca end, version_maestra = v_ver, estado = 'en_provision',
           estado_tras_provision = v_final, contador_max = null, contador_max_en = null, provision_iniciada_en = now(), actualizada_en = now()
     where id = p.id
     returning * into p;
  end if;

  -- Época de partida: de fábrica si es la primera, o la anterior si la etiqueta ya pasó por una provisión.
  v_ant := case when p.epoca > 1 then p.epoca - 1 end;
  -- Una etiqueta tiene una sola concesión viva: la nueva sustituye a las que siguieran abiertas (un intento anterior cortado).
  update dispositivos.concesion_provision
     set estado = 'anulada', cerrada_en = clock_timestamp(), motivo_cierre = 'sustituida'
   where tenant_id = p.tenant_id and placa_id = p.id and estado = 'emitida';
  insert into dispositivos.concesion_provision (tenant_id, placa_id, uid, actor, via, habilitacion_id, sesion_id, epoca, epoca_anterior, version_maestra,
                                                 version_maestra_anterior, reprovision, caduca_en)
  values (p.tenant_id, p.id, p.uid, a.o_actor, a.o_via, a.o_habilitacion, a.o_sesion, p.epoca, v_ant, v_ver,
          case when v_ant is not null then coalesce(v_ver_ant, p.version_maestra) end, v_reprov,
          clock_timestamp() + make_interval(secs => (l ->> 'caducidad_s')::int))
  returning * into v_c;
  perform dispositivos.auditar(p.tenant_id, p_usuario, case when v_reprov then 'provision_remota_reprovision' else 'provision_remota_concedida' end,
    'dispositivos.placa:' || p.id,
    case when v_reprov then jsonb_build_object('id', p.id, 'estado', 'activa', 'epoca', p.epoca - 1) end,
    jsonb_build_object('id', p.id, 'tipo', p.tipo, 'uid_fin', right(encode(p.uid, 'hex'), 4), 'epoca', p.epoca, 'concesion', v_c.id, 'via', a.o_via,
                       'estado_final', v_final));
  return jsonb_build_object(
    'estado', 'concedida', 'concesion_id', v_c.id, 'placa_id', p.id, 'uid', encode(p.uid, 'hex'), 'tipo', p.tipo,
    'epoca', p.epoca, 'epoca_anterior', v_c.epoca_anterior, 'reprovision', v_reprov, 'estado_final', v_final,
    'etapas', case when v_c.epoca_anterior is null then jsonb_build_array('nuevas') else jsonb_build_array('anteriores', 'nuevas') end,
    'caduca_en', v_c.caduca_en, 'caduca_en_s', (l ->> 'caducidad_s')::int,
    'url', jsonb_build_object('base', v_base, 'ref', p.id, 'de_ensayo', v_base = 'https://placa.opskron.invalid/n'),
    'ajustes_sdm', dispositivos.provision_ajustes());
end
$$;

-- Entrega las cinco claves de una etapa, una sola vez, para el UID de la concesión.
create function dispositivos.borde_provision_claves_etapa(p_usuario uuid, p_claims jsonb, p_concesion uuid, p_uid bytea, p_etapa text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  c dispositivos.concesion_provision%rowtype;
  p dispositivos.placa%rowtype;
  v_m text;
  v_claves jsonb;
begin
  select * into a from dispositivos.provision_actor(p_usuario, p_claims);
  if a.o_motivo = 'sin_rol_vigente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if a.o_motivo is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'claves', a.o_motivo);
  end if;
  select * into c from dispositivos.concesion_provision x where x.id = p_concesion and x.tenant_id = a.o_tenant for update;
  v_m := dispositivos.provision_concesion_valida(c, a.o_tenant, a.o_actor, a.o_sesion, p_uid);
  if v_m is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'claves', v_m);
  end if;
  if p_etapa is null or p_etapa not in ('anteriores', 'nuevas') then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'claves', 'etapa_no_valida');
  end if;
  if p_etapa = 'anteriores' and c.epoca_anterior is null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'claves', 'etapa_no_necesaria');
  end if;
  if (p_etapa = 'anteriores' and c.anteriores_entregadas_en is not null) or (p_etapa = 'nuevas' and c.nuevas_entregadas_en is not null) then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'claves', 'etapa_ya_entregada');
  end if;
  select * into p from dispositivos.placa x where x.id = c.placa_id and x.tenant_id = c.tenant_id for update;
  if p.estado <> 'en_provision' or p.epoca <> c.epoca then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'claves', 'etiqueta_no_provisionable');
  end if;
  -- Se marca la entrega antes de derivar: si algo falla después, la transacción entera se deshace y la etapa sigue sin entregar.
  if p_etapa = 'anteriores' then
    update dispositivos.concesion_provision set anteriores_entregadas_en = clock_timestamp() where id = c.id;
    v_claves := dispositivos.provision_claves_de(c.tenant_id, c.version_maestra_anterior, c.uid, c.epoca_anterior);
  else
    update dispositivos.concesion_provision set nuevas_entregadas_en = clock_timestamp() where id = c.id;
    v_claves := dispositivos.provision_claves_de(c.tenant_id, c.version_maestra, c.uid, c.epoca);
  end if;
  perform dispositivos.auditar(c.tenant_id, p_usuario, 'provision_remota_claves', 'dispositivos.concesion:' || c.id, null,
    jsonb_build_object('etapa', p_etapa, 'placa', c.placa_id, 'uid_fin', right(encode(c.uid, 'hex'), 4),
                       'epoca', case when p_etapa = 'nuevas' then c.epoca else c.epoca_anterior end));
  return jsonb_build_object('estado', 'entregadas', 'etapa', p_etapa, 'epoca', case when p_etapa = 'nuevas' then c.epoca else c.epoca_anterior end,
                            'version_clave', case when p_etapa = 'nuevas' then c.epoca else c.epoca_anterior end, 'claves', v_claves);
end
$$;

-- Verifica el mensaje de la etiqueta recién provisionada con las claves nuevas, sin activarla ni consumir el contador. La herramienta lo usa
-- antes de dar la etiqueta por buena; el servidor decide.
create function dispositivos.borde_provision_verificar(p_usuario uuid, p_claims jsonb, p_concesion uuid, p_uid bytea, p_sdm text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  c dispositivos.concesion_provision%rowtype;
  v_m text;
  v record;
  v_ok boolean;
begin
  select * into a from dispositivos.provision_actor(p_usuario, p_claims);
  if a.o_motivo = 'sin_rol_vigente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if a.o_motivo is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'verificar', a.o_motivo);
  end if;
  select * into c from dispositivos.concesion_provision x where x.id = p_concesion and x.tenant_id = a.o_tenant for update;
  v_m := dispositivos.provision_concesion_valida(c, a.o_tenant, a.o_actor, a.o_sesion, p_uid);
  if v_m is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'verificar', v_m);
  end if;
  if c.nuevas_entregadas_en is null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'verificar', 'faltan_las_claves_nuevas');
  end if;
  if c.verificaciones >= (dispositivos.provision_limites() ->> 'verificaciones_max')::int then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'verificar', 'demasiadas_verificaciones');
  end if;
  update dispositivos.concesion_provision set verificaciones = verificaciones + 1 where id = c.id;
  select * into v from dispositivos.verificar_sdm(c.tenant_id, p_sdm);
  v_ok := v.resultado = 'placa_en_provision' and v.o_placa = c.placa_id and v.o_epoca = c.epoca and dispositivos.iguales(v.o_uid, c.uid);
  if not v_ok then
    return jsonb_build_object('estado', 'ok', 'valido', false,
      'motivo', case when v.resultado in ('formato', 'mac_invalido', 'epoca_antigua') then v.resultado else 'otra_etiqueta' end);
  end if;
  return jsonb_build_object('estado', 'ok', 'valido', true, 'uid', encode(v.o_uid, 'hex'), 'contador', v.o_contador, 'epoca', v.o_epoca);
end
$$;

-- Cierra la concesión: el mensaje de la etiqueta debe verificar con las claves nuevas; entonces la etiqueta pasa a su estado final y ese
-- contador queda visto, como en borde_provision_confirmar.
create function dispositivos.borde_provision_cerrar(p_usuario uuid, p_claims jsonb, p_concesion uuid, p_uid bytea, p_sdm text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  c dispositivos.concesion_provision%rowtype;
  p dispositivos.placa%rowtype;
  v_m text;
  v record;
begin
  select * into a from dispositivos.provision_actor(p_usuario, p_claims);
  if a.o_motivo = 'sin_rol_vigente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if a.o_motivo is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'cerrar', a.o_motivo);
  end if;
  select * into c from dispositivos.concesion_provision x where x.id = p_concesion and x.tenant_id = a.o_tenant for update;
  v_m := dispositivos.provision_concesion_valida(c, a.o_tenant, a.o_actor, a.o_sesion, p_uid);
  if v_m is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'cerrar', v_m);
  end if;
  if c.nuevas_entregadas_en is null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'cerrar', 'faltan_las_claves_nuevas');
  end if;
  select * into p from dispositivos.placa x where x.id = c.placa_id and x.tenant_id = c.tenant_id for update;
  if p.estado <> 'en_provision' or p.epoca <> c.epoca then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'cerrar', 'etiqueta_no_provisionable');
  end if;
  select * into v from dispositivos.verificar_sdm(c.tenant_id, p_sdm);
  if v.resultado is distinct from 'placa_en_provision' or v.o_placa is distinct from p.id or v.o_epoca is distinct from c.epoca
     or not dispositivos.iguales(v.o_uid, c.uid) then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'cerrar', 'la_placa_no_verifica_con_las_claves_nuevas');
  end if;
  if exists (select 1 from dispositivos.lectura_placa l where l.tenant_id = p.tenant_id and l.placa_id = p.id and l.epoca = v.o_epoca and l.contador = v.o_contador) then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'cerrar', 'contador_ya_visto');
  end if;
  insert into dispositivos.lectura_placa (tenant_id, placa_id, epoca, contador, resultado, marcas)
  values (p.tenant_id, p.id, v.o_epoca, v.o_contador, 'provision', array['provision', 'remota']);
  update dispositivos.placa
     set estado = p.estado_tras_provision, contador_max = v.o_contador, contador_max_en = clock_timestamp(),
         activada_en = clock_timestamp(), actualizada_en = clock_timestamp()
   where id = p.id;
  update dispositivos.concesion_provision
     set estado = 'confirmada', cerrada_en = clock_timestamp(), motivo_cierre = 'confirmada', contador_cierre = v.o_contador
   where id = c.id;
  perform dispositivos.auditar(p.tenant_id, p_usuario, 'provision_remota_confirmada', 'dispositivos.placa:' || p.id,
    jsonb_build_object('id', p.id, 'estado', 'en_provision'),
    jsonb_build_object('id', p.id, 'estado', p.estado_tras_provision, 'epoca', p.epoca, 'contador', v.o_contador, 'concesion', c.id,
                       'uid_fin', right(encode(p.uid, 'hex'), 4), 'via', c.via));
  return jsonb_build_object('estado', p.estado_tras_provision, 'placa_id', p.id, 'epoca', p.epoca, 'contador', v.o_contador);
end
$$;

-- Anula una concesión abierta (la herramienta se interrumpe o se aparta la etiqueta). La etiqueta queda en provisión: se retoma con otra concesión.
create function dispositivos.borde_provision_anular(p_usuario uuid, p_claims jsonb, p_concesion uuid, p_motivo text default 'abandono')
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  c dispositivos.concesion_provision%rowtype;
  v_motivo text := coalesce(p_motivo, 'abandono');
begin
  select * into a from dispositivos.provision_actor(p_usuario, p_claims);
  if a.o_motivo = 'sin_rol_vigente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if a.o_motivo is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'anular', a.o_motivo);
  end if;
  if v_motivo not in ('abandono', 'error_herramienta', 'etiqueta_equivocada', 'otro') then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'anular', 'motivo_no_valido');
  end if;
  select * into c from dispositivos.concesion_provision x where x.id = p_concesion and x.tenant_id = a.o_tenant for update;
  if not found or c.actor is distinct from a.o_actor then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'anular', 'concesion_desconocida');
  end if;
  if c.estado <> 'emitida' then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'anular', 'concesion_cerrada');
  end if;
  update dispositivos.concesion_provision set estado = 'anulada', cerrada_en = clock_timestamp(), motivo_cierre = v_motivo where id = c.id;
  perform dispositivos.auditar(c.tenant_id, p_usuario, 'provision_remota_anulada', 'dispositivos.concesion:' || c.id, null,
    jsonb_build_object('placa', c.placa_id, 'uid_fin', right(encode(c.uid, 'hex'), 4), 'motivo', v_motivo));
  return jsonb_build_object('estado', 'anulada', 'concesion_id', c.id);
end
$$;

-- Comprueba el mensaje de una etiqueta cualquiera de la empresa, como lo haría el servidor al fichar, sin tocar nada. Para la orden «verificar» de
-- la herramienta con --remoto: sirve a quien puede provisionar y solo ve etiquetas de su empresa.
create function dispositivos.borde_provision_comprobar(p_usuario uuid, p_claims jsonb, p_sdm text)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  v record;
begin
  select * into a from dispositivos.provision_actor(p_usuario, p_claims);
  if a.o_motivo = 'sin_rol_vigente' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  if a.o_motivo is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'comprobar', a.o_motivo);
  end if;
  select * into v from dispositivos.verificar_sdm(a.o_tenant, p_sdm);
  return jsonb_build_object('estado', 'ok', 'resultado', v.resultado, 'placa_id', v.o_placa, 'uid', encode(v.o_uid, 'hex'),
                            'contador', v.o_contador, 'epoca', v.o_epoca);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. API de la consola: habilitar instaladores y ver quién provisionó qué
-- ---------------------------------------------------------------------------------------------

create function api.instalador_habilitar(p_user uuid, p_horas int, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r core.rol_usuario%rowtype;
  v_h dispositivos.habilitacion_instalador%rowtype;
  v_max int := (dispositivos.provision_limites() ->> 'habilitacion_max_horas')::int;
  v_ahora timestamptz := clock_timestamp();
begin
  perform l1.exigir_admin_mfa(s);
  if p_horas is null or p_horas < 1 or p_horas > v_max then
    raise exception 'La habilitación dura de 1 hora a 30 días' using errcode = '22023';
  end if;
  if p_motivo is null or length(btrim(p_motivo)) not between 5 and 300 then
    raise exception 'El motivo lleva de 5 a 300 caracteres' using errcode = '22023';
  end if;
  select * into r from core.rol_usuario x where x.user_id = p_user and x.tenant_id = s.tenant;
  if not found or r.rol = 'superadmin' then
    raise exception 'La cuenta no pertenece a la empresa' using errcode = '42501';
  end if;
  if r.rol = 'admin_tenant' then
    raise exception 'Un administrador ya puede provisionar etiquetas' using errcode = '22023';
  end if;
  update dispositivos.habilitacion_instalador
     set estado = 'revocada', revocada_en = clock_timestamp(), revocada_por = s.actor, motivo_revocacion = 'sustituida'
   where tenant_id = s.tenant and user_id = p_user and estado = 'activa';
  -- Un solo instante para la concesión y la caducidad: la habilitación dura exactamente lo que se pidió.
  insert into dispositivos.habilitacion_instalador (tenant_id, user_id, motivo, concedida_por, concedida_en, caduca_en)
  values (s.tenant, p_user, btrim(p_motivo), s.actor, v_ahora, v_ahora + make_interval(hours => p_horas))
  returning * into v_h;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'habilitar_instalador', 'dispositivos.habilitacion:' || v_h.id, null,
    jsonb_build_object('id', v_h.id, 'cuenta', ledger.seudonimo_autor(s.tenant, p_user), 'horas', p_horas, 'caduca_en', v_h.caduca_en)::text);
  return jsonb_build_object('id', v_h.id, 'user_id', p_user, 'estado', 'activa', 'caduca_en', v_h.caduca_en);
end
$$;

create function api.instalador_revocar(p_id uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  h dispositivos.habilitacion_instalador%rowtype;
  v_n int;
begin
  perform l1.exigir_admin_mfa(s);
  if p_motivo is null or length(btrim(p_motivo)) not between 3 and 300 then
    raise exception 'El motivo lleva de 3 a 300 caracteres' using errcode = '22023';
  end if;
  select * into h from dispositivos.habilitacion_instalador x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'La habilitación no existe en la empresa' using errcode = '42501';
  end if;
  if h.estado = 'revocada' then
    return jsonb_build_object('id', h.id, 'estado', 'revocada', 'repetido', true);
  end if;
  update dispositivos.habilitacion_instalador
     set estado = 'revocada', revocada_en = clock_timestamp(), revocada_por = s.actor, motivo_revocacion = btrim(p_motivo)
   where id = h.id;
  -- Las concesiones abiertas de esa cuenta dejan de valer en el mismo instante.
  update dispositivos.concesion_provision
     set estado = 'anulada', cerrada_en = clock_timestamp(), motivo_cierre = 'habilitacion_revocada'
   where tenant_id = s.tenant and habilitacion_id = h.id and estado = 'emitida';
  get diagnostics v_n = row_count;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'revocar_instalador', 'dispositivos.habilitacion:' || h.id,
    jsonb_build_object('id', h.id, 'estado', 'activa')::text,
    jsonb_build_object('id', h.id, 'estado', 'revocada', 'concesiones_anuladas', v_n)::text);
  return jsonb_build_object('id', h.id, 'estado', 'revocada', 'repetido', false, 'concesiones_anuladas', v_n);
end
$$;

create function api.instaladores() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', h.id, 'user_id', h.user_id, 'correo', u.email,
             'estado', case when h.estado = 'revocada' then 'revocada' when h.caduca_en <= clock_timestamp() then 'caducada' else 'activa' end,
             'motivo', h.motivo, 'concedida_en', h.concedida_en, 'caduca_en', h.caduca_en, 'revocada_en', h.revocada_en,
             'motivo_revocacion', h.motivo_revocacion,
             'etiquetas_confirmadas', (select count(*) from dispositivos.concesion_provision c where c.tenant_id = h.tenant_id and c.habilitacion_id = h.id and c.estado = 'confirmada'),
             'ultima_concesion', (select max(c.emitida_en) from dispositivos.concesion_provision c where c.tenant_id = h.tenant_id and c.habilitacion_id = h.id))
           order by h.concedida_en desc)
      from dispositivos.habilitacion_instalador h
      left join auth.users u on u.id = h.user_id
     where h.tenant_id = s.tenant), '[]'::jsonb);
end
$$;

-- Quién provisionó qué y cuándo, para la consola del administrador: las últimas concesiones de la empresa.
create function api.provisiones(p_limite int default 50) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform l1.exigir_admin_mfa(s);
  if p_limite is null or p_limite < 1 or p_limite > 200 then
    raise exception 'El límite va de 1 a 200' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(f.fila order by f.emitida_en desc) from (
      select c.emitida_en,
             jsonb_build_object(
               'id', c.id, 'placa_id', c.placa_id, 'tipo', p.tipo, 'nombre', p.nombre, 'uid_fin', right(encode(c.uid, 'hex'), 4),
               'epoca', c.epoca, 'reprovision', c.reprovision, 'via', c.via,
               'quien', case when c.via = 'administrador' then 'Administrador' else coalesce(u.email, 'Instalador') end,
               'estado', case when c.estado = 'emitida' and c.caduca_en <= clock_timestamp() then 'caducada' else c.estado end,
               'emitida_en', c.emitida_en, 'cerrada_en', c.cerrada_en, 'motivo_cierre', c.motivo_cierre,
               'claves_entregadas', jsonb_build_object('anteriores', c.anteriores_entregadas_en is not null, 'nuevas', c.nuevas_entregadas_en is not null)) as fila
        from dispositivos.concesion_provision c
        join dispositivos.placa p on p.tenant_id = c.tenant_id and p.id = c.placa_id
        left join dispositivos.habilitacion_instalador h on h.tenant_id = c.tenant_id and h.id = c.habilitacion_id
        left join auth.users u on u.id = h.user_id
       where c.tenant_id = s.tenant
       order by c.emitida_en desc
       limit p_limite) f), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Permisos y RLS
-- ---------------------------------------------------------------------------------------------

revoke all on function
  fich.registrar_etiqueta_nucleo(uuid, uuid, bytea, text, text, uuid, uuid, uuid, uuid),
  dispositivos.proteger_provision_remota(), dispositivos.provision_limites(), dispositivos.provision_url_base(), dispositivos.provision_ajustes(),
  dispositivos.provision_actor(uuid, jsonb), dispositivos.provision_rechazar(uuid, uuid, text, text, jsonb),
  dispositivos.provision_limite(uuid, uuid, bytea), dispositivos.provision_claves_de(uuid, int, bytea, int),
  dispositivos.provision_concesion_valida(dispositivos.concesion_provision, uuid, uuid, uuid, bytea),
  dispositivos.borde_provision_solicitar(uuid, jsonb, bytea, text, text, uuid, uuid, uuid, uuid, text, boolean),
  dispositivos.borde_provision_claves_etapa(uuid, jsonb, uuid, bytea, text),
  dispositivos.borde_provision_verificar(uuid, jsonb, uuid, bytea, text),
  dispositivos.borde_provision_cerrar(uuid, jsonb, uuid, bytea, text),
  dispositivos.borde_provision_anular(uuid, jsonb, uuid, text),
  dispositivos.borde_provision_comprobar(uuid, jsonb, text),
  api.instalador_habilitar(uuid, int, text), api.instalador_revocar(uuid, text), api.instaladores(), api.provisiones(int)
  from public, anon, authenticated, service_role, ops_borde;

-- Solo el servicio de confianza entrega claves.
grant execute on function
  dispositivos.borde_provision_solicitar(uuid, jsonb, bytea, text, text, uuid, uuid, uuid, uuid, text, boolean),
  dispositivos.borde_provision_claves_etapa(uuid, jsonb, uuid, bytea, text),
  dispositivos.borde_provision_verificar(uuid, jsonb, uuid, bytea, text),
  dispositivos.borde_provision_cerrar(uuid, jsonb, uuid, bytea, text),
  dispositivos.borde_provision_anular(uuid, jsonb, uuid, text),
  dispositivos.borde_provision_comprobar(uuid, jsonb, text)
  to ops_borde;
grant execute on function api.instalador_habilitar(uuid, int, text), api.instalador_revocar(uuid, text), api.instaladores(), api.provisiones(int)
  to authenticated;

revoke all on dispositivos.habilitacion_instalador, dispositivos.concesion_provision, dispositivos.provision_rechazo
  from public, anon, authenticated, service_role, ops_borde;
alter table dispositivos.habilitacion_instalador enable row level security;
alter table dispositivos.concesion_provision enable row level security;
alter table dispositivos.provision_rechazo enable row level security;

-- Lectura solo para el administrador de la empresa y sin escritura directa: todo cambio pasa por las funciones de arriba.
grant select on dispositivos.habilitacion_instalador, dispositivos.concesion_provision, dispositivos.provision_rechazo to authenticated;
create policy habilitacion_instalador_leer on dispositivos.habilitacion_instalador for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy concesion_provision_leer on dispositivos.concesion_provision for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy provision_rechazo_leer on dispositivos.provision_rechazo for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
