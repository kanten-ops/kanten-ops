-- Fichaje con etiquetas NFC (NTAG 424 DNA con Secure Dynamic Messaging, SDM/SUN): placa fija de la sede leída por el teléfono del
-- trabajador (método nfc_sdm) y tarjeta personal leída por el terminal de la sede (método tarjeta_terminal). Decisiones D-NFC-01 a
-- D-NFC-08 de docs/REGISTRO_DE_DECISIONES.md; nota de descubrimiento docs/descubrimiento/NFC_FICHAJE_SDM.md.
--
-- Qué ya existía y se reutiliza sin cambios (migraciones 20261201000100 y 20261216000100): el verificador SDM/SUN en la base
-- (dispositivos.verificar_sdm, AES-CMAC de RFC 4493 y diversificación de AN10922), la clave maestra de cada cliente guardada envuelta, la
-- tabla de etiquetas dispositivos.placa con sus estados y épocas, y los contadores vistos (dispositivos.lectura_placa, solo inserción).
--
-- Reglas de esta migración:
--  1. El mensaje de la etiqueta (PICCData cifrado y MAC) solo lo verifica el servidor, con la clave maestra del cliente y la derivación por
--     UID y época. El teléfono y la tableta lo transportan sin descifrarlo. La clave de envoltura de las maestras solo la tiene el servicio
--     de confianza (rol ops_borde), de modo que el fichaje con etiqueta NO entra por api.fichar de PostgREST (la rechaza con
--     metodo_no_admitido_por_esta_via) sino por fich.borde_fichar_nfc, que llama la función de borde «fichaje-nfc».
--  2. La lógica de api.fichar pasa a fich.fichar_interno (sesión explícita) para que ambas puertas apliquen la misma política: método
--     admitido, geocerca, foto, firma, grado mínimo y vínculo con el turno. api.fichar queda como envoltorio sin cambios de comportamiento.
--  3. Contador monótono: un contador ya visto en la época de la etiqueta no se descarta ni se acepta: el evento queda RETENIDO en
--     fich.nfc_retenido (solo se admite o se descarta tras la revisión de otro administrador) y la lectura se anota en la cadena de
--     rechazos. Un contador menor que el máximo pero nunca visto es normal con varios móviles sin red: se acepta con el aviso
--     contador_fuera_de_orden. Un salto de más de 50 se acepta con el aviso salto_de_contador y una alerta.
--  4. Grado de garantía 3 para nfc_sdm y tarjeta_terminal (más que PIN y QR); la geocerca dentro suma 1 en el móvil personal.
--  5. Registro de etiquetas por sede (placa) o por trabajador (tarjeta): alta pendiente de provisión, revocación inmediata y sustitución en
--     una sola operación. Una tarjeta se revoca sola cuando el trabajador causa baja.

-- ---------------------------------------------------------------------------------------------
-- 1. Tipo de etiqueta, titular y revocación en dispositivos.placa
-- ---------------------------------------------------------------------------------------------

alter table dispositivos.placa
  add column tipo text not null default 'placa' check (tipo in ('placa', 'tarjeta')),
  add column trabajador_id uuid,
  add column nombre text check (nombre is null or length(btrim(nombre)) between 1 and 80),
  add column revocada_en timestamptz,
  add column motivo_revocacion text check (motivo_revocacion is null
    or motivo_revocacion in ('perdida', 'robo', 'baja_trabajador', 'sustitucion', 'deterioro', 'compromiso', 'otro')),
  add column sustituida_por uuid,
  add constraint placa_tarjeta_de_un_trabajador check ((tipo = 'tarjeta') = (trabajador_id is not null)),
  add constraint placa_trabajador_fk foreign key (tenant_id, trabajador_id) references core.trabajador (tenant_id, id) on delete restrict,
  add constraint placa_sustituida_por_fk foreign key (tenant_id, sustituida_por) references dispositivos.placa (tenant_id, id) on delete restrict;

-- Una persona tiene como mucho una tarjeta viva. Cambiarla es una sustitución: la anterior se revoca y la nueva ocupa su lugar.
create unique index placa_una_tarjeta_viva on dispositivos.placa (tenant_id, trabajador_id)
  where tipo = 'tarjeta' and estado in ('en_provision', 'activa', 'reserva');
create index placa_por_trabajador on dispositivos.placa (tenant_id, trabajador_id) where trabajador_id is not null;

-- La hora de la revocación la pone la base, no quien llama.
create function fich.marcar_revocacion_placa() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.estado = 'revocada' and old.estado is distinct from 'revocada' and new.revocada_en is null then
    new.revocada_en := clock_timestamp();
  end if;
  return new;
end
$$;
create trigger marcar_revocacion before update on dispositivos.placa
  for each row execute function fich.marcar_revocacion_placa();

-- Una tarjeta personal no sirve como placa de un punto de ronda (la placa de un punto es de la sede, no de una persona).
create function fich.exigir_placa_de_sede() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if new.placa_id is not null and exists (select 1 from dispositivos.placa p where p.id = new.placa_id and p.tipo <> 'placa') then
    raise exception 'Una tarjeta personal no puede ser la placa de un punto de ronda' using errcode = '22023';
  end if;
  return new;
end
$$;
create trigger placa_de_sede before insert or update of placa_id on ron.punto
  for each row when (new.placa_id is not null) execute function fich.exigir_placa_de_sede();

-- Las placas que ofrece la consola de rondas son solo las de sede (copia de api.ron_placas de 20261231000100 con ese filtro).
create or replace function api.ron_placas() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('rondas');
  perform ron.exigir_gestor(s);
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'uid_fin', right(encode(p.uid, 'hex'), 4), 'estado', p.estado, 'sede_id', p.sede_id,
            'zona_id', p.zona_id, 'punto_id', x.id, 'punto', x.nombre) order by p.activada_en nulls last, p.id)
     from dispositivos.placa p left join ron.punto x on x.tenant_id = p.tenant_id and x.placa_id = p.id
    where p.tenant_id = s.tenant and p.tipo = 'placa' and p.estado in ('activa', 'reserva')), '[]');
end $$;

-- Una tarjeta deja de valer en cuanto el trabajador causa baja.
create function fich.revocar_tarjetas_de_baja() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  r record;
begin
  for r in select p.id from dispositivos.placa p
            where p.tenant_id = new.tenant_id and p.trabajador_id = new.id and p.tipo = 'tarjeta'
              and p.estado in ('en_provision', 'activa', 'reserva') loop
    update dispositivos.placa set estado = 'revocada', motivo_revocacion = 'baja_trabajador', actualizada_en = clock_timestamp() where id = r.id;
    perform ledger.registrar_auditoria(new.tenant_id, null, 'revocar_etiqueta', 'dispositivos.placa:' || r.id,
      jsonb_build_object('estado', 'activa')::text, jsonb_build_object('estado', 'revocada', 'motivo', 'baja_trabajador')::text);
  end loop;
  return new;
end
$$;
create trigger revocar_tarjetas_de_baja after update of estado on core.trabajador
  for each row when (new.estado = 'baja' and old.estado is distinct from 'baja') execute function fich.revocar_tarjetas_de_baja();

-- ---------------------------------------------------------------------------------------------
-- 2. Eventos retenidos por contador repetido
-- ---------------------------------------------------------------------------------------------

create table fich.nfc_retenido (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  event_id uuid not null,
  worker_ref uuid not null,
  sede_id uuid,
  placa_id uuid not null,
  epoca int not null,
  contador int not null check (contador between 0 and 16777215),
  metodo text not null check (metodo in ('nfc_sdm', 'tarjeta_terminal')),
  motivo text not null check (motivo in ('contador_repetido')),
  contenido text not null,
  turno_ref uuid,
  actor uuid,
  evento_original uuid,
  recibido_en timestamptz not null default clock_timestamp(),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'admitido', 'descartado')),
  revisado_por uuid,
  revisado_en timestamptz,
  resultado jsonb,
  check ((estado = 'pendiente') = (revisado_en is null)),
  unique (tenant_id, event_id),
  unique (tenant_id, id),
  foreign key (tenant_id, placa_id) references dispositivos.placa (tenant_id, id) on delete restrict,
  foreign key (tenant_id, sede_id) references core.sede (tenant_id, id) on delete restrict
);
create index on fich.nfc_retenido (tenant_id, sede_id, recibido_en) where estado = 'pendiente';
create index on fich.nfc_retenido (tenant_id, placa_id);

-- Del evento retenido solo cambia su revisión: el contenido, la etiqueta y el contador quedan como llegaron, y no se borra.
create function fich.proteger_nfc_retenido() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' or tg_op = 'TRUNCATE' then
    raise exception 'Un evento retenido no se borra' using errcode = '42501';
  end if;
  if old.estado <> 'pendiente' then
    raise exception 'Un evento retenido ya revisado no cambia' using errcode = '42501';
  end if;
  if new.id is distinct from old.id or new.tenant_id is distinct from old.tenant_id or new.event_id is distinct from old.event_id
     or new.worker_ref is distinct from old.worker_ref or new.placa_id is distinct from old.placa_id or new.epoca is distinct from old.epoca
     or new.contador is distinct from old.contador or new.contenido is distinct from old.contenido or new.metodo is distinct from old.metodo
     or new.motivo is distinct from old.motivo or new.recibido_en is distinct from old.recibido_en or new.actor is distinct from old.actor then
    raise exception 'De un evento retenido solo cambia su revisión' using errcode = '42501';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on fich.nfc_retenido
  for each row execute function fich.proteger_nfc_retenido();
create trigger proteger_vaciado before truncate on fich.nfc_retenido
  for each statement execute function fich.proteger_nfc_retenido();

revoke all on fich.nfc_retenido from public, anon, authenticated, service_role;
alter table fich.nfc_retenido enable row level security;
grant select on fich.nfc_retenido to authenticated;
create policy nfc_retenido_leer on fich.nfc_retenido for select to authenticated
  using (app.en_mi_tenant(tenant_id)
         and (app.current_rol() = 'admin_tenant'
              or (app.current_rol() = 'supervisor' and sede_id = any (app.current_sedes()))
              or exists (select 1 from core.trabajador w where w.tenant_id = nfc_retenido.tenant_id and w.worker_ref = nfc_retenido.worker_ref
                            and w.user_id = (select auth.uid()))));
-- La sesión de soporte que abre el administrador de la empresa ve lo mismo que él (patrón de las demás tablas de fich).
create policy nfc_retenido_soporte on fich.nfc_retenido for select to authenticated using (app.soporte_abierto(tenant_id));

-- ---------------------------------------------------------------------------------------------
-- 3. Grado de garantía: las etiquetas NFC valen 3
-- ---------------------------------------------------------------------------------------------

-- Misma fórmula que 20261221000100 con dos métodos más. La etiqueta no sube con la llave del teléfono: es posesión física de la sede o
-- de la persona, no un factor del teléfono.
create or replace function fich.grado(p_metodo text, p_uv boolean, p_refuerzo boolean, p_dentro boolean) returns smallint
language sql immutable set search_path = pg_catalog, pg_temp
as $$
  select least(5, (case p_metodo
                     when 'sesion_app' then 1 when 'pin_kiosco' then 1 when 'qr_dinamico' then 2
                     when 'nfc_sdm' then 3 when 'tarjeta_terminal' then 3
                     when 'passkey' then case when p_uv then 4 else 3 end else 0 end)
                  + case when p_refuerzo then 1 else 0 end + case when p_dentro then 1 else 0 end)::smallint
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Al libro: por la puerta del usuario o por la del servicio de confianza
-- ---------------------------------------------------------------------------------------------

-- Por la vía del usuario es ledger.ingerir_evento (con su claim). Por la del servicio de confianza no hay claim: se repiten aquí las
-- reglas de ledger.ingerir_evento que no dependen de él (cliente solo con dispositivos registrados, dispositivo registrado) y se llama
-- a ledger.ingerir con el cliente y el actor ya resueltos. El ámbito de la persona lo comprueba fich.fichar_interno.
create function fich.ingerir_libro(s l1.sesion, p_contenido text, p_borde boolean) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  c ledger.campos_evento;
begin
  if not p_borde then
    return ledger.ingerir_evento(p_contenido);
  end if;
  c := ledger.extraer(p_contenido);
  if c.origen <> 'aparato' then
    raise exception 'Por esta vía solo se registran eventos de aparato' using errcode = '42501';
  end if;
  if app.modulo_activo_en(s.tenant, 'dispositivo_registrado_obligatorio') then
    raise exception 'Este cliente solo admite eventos firmados por un dispositivo registrado' using errcode = '42501';
  end if;
  if exists (select 1 from dispositivos.dispositivo d where d.tenant_id = s.tenant and d.id = c.device_id) then
    raise exception 'Un dispositivo registrado solo registra eventos firmados por su vía' using errcode = '42501';
  end if;
  return ledger.ingerir(s.tenant, p_contenido, null, null, false, s.actor);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. fich.fichar_interno: api.fichar con sesión explícita y la rama de etiquetas NFC
-- ---------------------------------------------------------------------------------------------

-- Copia de api.fichar (la última, en 20270103000100_pausas_e_incidencias.sql) con la sesión como parámetro y la rama de etiquetas NFC:
-- p_nfc es null por la vía de PostgREST y lleva el resultado de dispositivos.verificar_sdm por la del servicio de confianza.
create function fich.fichar_interno(s l1.sesion, p_contenido text, p_turno_ref uuid, p_evidencia jsonb, p_nfc jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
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
  v_pausa jsonb;
  v_esp boolean;
  -- Etiqueta NFC (solo con p_nfc, que fija el servicio de confianza tras verificar el mensaje).
  v_pl dispositivos.placa%rowtype;
  v_ret fich.nfc_retenido%rowtype;
  v_ret_id uuid;
  v_cont int;
  v_epoca int;
  v_max int;
  v_orig uuid;
  v_sede_pl uuid;
  v_nfc_motivo text;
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
    return fich.ingerir_libro(s, p_contenido, p_nfc is not null);
  end if;
  -- Un evento retenido por contador repetido tampoco está en el libro: el reintento contesta lo mismo, sin volver a consumir nada.
  if p_nfc is not null then
    select * into v_ret from fich.nfc_retenido x where x.tenant_id = s.tenant and x.event_id = c.event_id;
    if found then
      if v_ret.contenido::jsonb <> p_contenido::jsonb then
        perform ledger.registrar_rechazo(s.tenant, 'evento_repetido_distinto', jsonb_build_object('event_id', c.event_id), s.actor);
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'evento_repetido_distinto');
      end if;
      if v_ret.estado = 'descartado' then
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'retenido_descartado');
      end if;
      return jsonb_build_object('estado', 'retenido', 'motivo', v_ret.motivo, 'id', v_ret.id);
    end if;
  end if;
  -- Ámbito de quien registra: el operario solo lo propio; el supervisor, sus sedes (ledger.ingerir_evento lo repite).
  if s.rol = 'operario' and w.user_id is distinct from s.usuario then
    raise exception 'Un operario solo registra eventos propios' using errcode = '42501';
  elsif s.rol = 'supervisor' and not coalesce(w.sede_id = any (s.sedes), false) then
    raise exception 'El trabajador está fuera del ámbito del supervisor' using errcode = '42501';
  end if;

  -- La pausa y la reanudación llevan la misma verificación que la entrada y la salida (método, geocerca, grado), más el estado de
  -- la jornada: no se pausa fuera de jornada ni dos veces, y no se reanuda sin pausa (D-PAU-3). El resto de eventos que no son
  -- entrada o salida (correcciones, etc.) no llevan verificación de método.
  v_esp := c.event_type in ('pausa_inicio', 'pausa_fin');
  if v_esp then
    if not app.modulo_activo_en(s.tenant, 'pausas') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
    end if;
    v_pausa := pausas.validar_evento(s.tenant, w, c, v_ev);
    if not (v_pausa ->> 'ok')::boolean then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, v_pausa ->> 'motivo');
    end if;
  elsif c.event_type not in ('entrada', 'salida') then
    if p_nfc is not null then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'evento_no_ligado_a_la_etiqueta');
    end if;
    return api.registrar_fichaje_simple(p_contenido, p_turno_ref);
  end if;

  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  v_val := v_pol -> 'valores';

  -- 1. Método admitido por la política y por el módulo.
  if v_metodo <> 'sesion_app' and not app.modulo_activo_en(s.tenant, 'metodos_fichaje') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
  end if;
  -- La etiqueta NFC solo entra por la puerta del servicio de confianza (fich.borde_fichar_nfc), que es quien verifica su mensaje; por
  -- api.fichar se rechaza como siempre. El QR fijo y el puente de cuadrilla no tienen todavía puerta de fichaje.
  if v_metodo in ('qr_fijo', 'puente_cuadrilla') or (v_metodo in ('nfc_sdm', 'tarjeta_terminal') and p_nfc is null) then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_por_esta_via');
  end if;
  if p_nfc is not null and v_metodo not in ('nfc_sdm', 'tarjeta_terminal') then
    return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_no_admitido_por_esta_via');
  end if;
  if v_metodo not in ('sesion_app', 'qr_dinamico', 'pin_kiosco', 'passkey', 'nfc_sdm', 'tarjeta_terminal') then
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

  -- 1c. Etiqueta NFC. El mensaje (PICCData y MAC) lo verificó el servicio de confianza con la clave maestra del cliente, derivada por UID y
  -- época de la etiqueta; aquí se decide qué hacer con el resultado. La lectura se consume al final, solo si el evento entra en el libro.
  if p_nfc is not null then
    if not app.modulo_activo_en(s.tenant, 'placas_nfc') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'modulo_no_contratado');
    end if;
    if not ((p_contenido::jsonb) ? 'sdm') then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'metodo_y_mensaje_de_placa_no_coinciden');
    end if;
    if p_nfc ->> 'resultado' is distinct from 'valido' then
      v_nfc_motivo := case when p_nfc ->> 'resultado' in ('formato', 'mac_invalido') or p_nfc ->> 'resultado' is null
                           then 'placa_no_valida' else p_nfc ->> 'resultado' end;
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, v_nfc_motivo);
    end if;
    v_cont := (p_nfc ->> 'contador')::int;
    v_epoca := (p_nfc ->> 'epoca')::int;
    select * into v_pl from dispositivos.placa x where x.tenant_id = s.tenant and x.id = (p_nfc ->> 'placa')::uuid;
    if not found then
      return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'placa_no_valida');
    end if;
    if v_metodo = 'nfc_sdm' then
      if v_pl.tipo <> 'placa' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'etiqueta_no_es_una_placa_de_sede');
      end if;
      v_sede_pl := coalesce(v_pl.sede_id, (select z.sede_id from core.zona z where z.tenant_id = v_pl.tenant_id and z.id = v_pl.zona_id));
      if v_sede_pl is null then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'placa_sin_sede');
      end if;
      if w.sede_id is not null and v_sede_pl <> w.sede_id then
        perform ledger.registrar_rechazo(s.tenant, 'placa_de_otra_sede',
          jsonb_build_object('event_id', c.event_id, 'placa_id', v_pl.id, 'sede_placa', v_sede_pl, 'sede_trabajador', w.sede_id), s.actor);
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'sede_distinta_de_la_placa');
      end if;
      if c.zona_id is not null and v_pl.zona_id is not null and c.zona_id <> v_pl.zona_id then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'zona_distinta_de_la_placa');
      end if;
    else
      if v_pl.tipo <> 'tarjeta' then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'etiqueta_no_es_una_tarjeta');
      end if;
      -- La tarjeta se lee en el terminal de la sede (la tableta con sesión de supervisor o administrador), no en el móvil de quien la lleva.
      if s.rol not in ('supervisor', 'admin_tenant') then
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'tarjeta_solo_en_terminal_de_la_sede');
      end if;
      if v_pl.trabajador_id is distinct from w.id then
        perform ledger.registrar_rechazo(s.tenant, 'tarjeta_de_otra_persona',
          jsonb_build_object('event_id', c.event_id, 'placa_id', v_pl.id, 'worker_ref', c.worker_ref), s.actor);
        return fich.rechazar(s.tenant, s.actor, c.event_id, c.worker_ref, v_metodo, 'tarjeta_de_otra_persona');
      end if;
    end if;
    -- Contador monótono: uno ya visto en esta época no es una lectura nueva (repetición o etiqueta clonada). El evento no se borra ni se
    -- acepta: queda retenido para revisión, y la lectura original y esta quedan enlazadas en la cadena de rechazos.
    select l.event_id into v_orig from dispositivos.lectura_placa l
     where l.tenant_id = s.tenant and l.placa_id = v_pl.id and l.epoca = v_epoca and l.contador = v_cont;
    if found then
      insert into fich.nfc_retenido (tenant_id, event_id, worker_ref, sede_id, placa_id, epoca, contador, metodo, motivo, contenido, turno_ref,
                                     actor, evento_original)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_pl.id, v_epoca, v_cont, v_metodo, 'contador_repetido', p_contenido, p_turno_ref,
              s.actor, v_orig)
      returning id into v_ret_id;
      perform ledger.registrar_rechazo(s.tenant, 'fichaje_nfc_contador_repetido',
        jsonb_build_object('event_id', c.event_id, 'placa_id', v_pl.id, 'epoca', v_epoca, 'contador', v_cont, 'evento_original', v_orig), s.actor);
      return jsonb_build_object('estado', 'retenido', 'motivo', 'contador_repetido', 'id', v_ret_id);
    end if;
    select x.contador_max into v_max from dispositivos.placa x where x.id = v_pl.id;
    if v_max is not null and v_cont < v_max then
      v_avisos := array_append(v_avisos, 'contador_fuera_de_orden');
    elsif v_max is not null and v_cont - v_max > 50 then
      v_avisos := array_append(v_avisos, 'salto_de_contador');
      perform ledger.registrar_rechazo(s.tenant, 'placa_salto_contador',
        jsonb_build_object('placa_id', v_pl.id, 'desde', v_max, 'hasta', v_cont, 'event_id', c.event_id), s.actor);
    end if;
    if clock_timestamp() - c.t_wall > interval '12 hours' then
      v_avisos := array_append(v_avisos, 'lectura_antigua');
    end if;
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
  if v_modo <> 'off' and (v_geo ->> 'tipo') is not null and v_metodo not in ('pin_kiosco', 'tarjeta_terminal') then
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
  v_pct := case when v_esp then 0 else coalesce((v_val ->> 'foto_fichaje_pct')::int, 0) end;
  v_req := fich.foto_requerida(c.event_id, v_pct) or (v_metodo in ('pin_kiosco', 'tarjeta_terminal') and v_pct > 0);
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
  v_firma_req := coalesce((v_val ->> 'firma_fichaje')::boolean, false) and not v_esp;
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
  v_resp := fich.ingerir_libro(s, p_contenido, p_nfc is not null);
  if v_resp ->> 'estado' not in ('creado', 'duplicado') then
    return v_resp;
  end if;
  if v_resp ->> 'estado' = 'creado' then
    insert into fich.verificacion (tenant_id, event_id, worker_ref, sede_id, metodo, g_declarado, g_verificado, refuerzo, geocerca,
                                   geocerca_modo, distancia_m, precision_m, foto_requerida, foto, firma_requerida, firma, avisos, politica_hash)
    values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_metodo, c.g_level_declarado, v_g, v_refuerzo, v_res, v_modo,
            (v_geo_res ->> 'distancia_m')::int, v_prec, v_req, v_foto is not null, v_firma_req, v_firma is not null, v_avisos, v_pol ->> 'hash')
    on conflict (tenant_id, event_id) do nothing;
    -- La lectura de la etiqueta se consume solo ahora, con el evento ya en el libro: un fichaje rechazado por política (grado, foto, firma)
    -- no gasta el contador. La fila de la etiqueta sigue bloqueada desde la verificación, así que no hay carrera.
    if p_nfc is not null then
      insert into dispositivos.lectura_placa (tenant_id, placa_id, epoca, contador, resultado, marcas, dispositivo_id, event_id)
      values (s.tenant, v_pl.id, v_epoca, v_cont, case when 'salto_de_contador' = any (v_avisos) then 'aceptada_salto' else 'aceptada' end,
              array(select m from unnest(v_avisos) m where m in ('contador_fuera_de_orden', 'salto_de_contador', 'lectura_antigua')),
              null, c.event_id);
      if v_max is null or v_cont > v_max then
        update dispositivos.placa set contador_max = v_cont, contador_max_en = clock_timestamp() where id = v_pl.id;
      end if;
    end if;
    if c.event_type = 'pausa_inicio' then
      insert into pausas.pausa (tenant_id, event_id, worker_ref, sede_id, motivo, pagada, cuenta_descanso, max_min, config_hash)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_pausa ->> 'motivo_pausa', (v_pausa ->> 'pagada')::boolean,
              (v_pausa ->> 'cuenta_descanso')::boolean, (v_pausa ->> 'max_min')::int, v_pausa ->> 'config_hash')
      on conflict (tenant_id, event_id) do nothing;
    end if;
    if v_senal then
      perform acceso.registrar_senal(s.tenant, s.usuario, s.usuario, 'fichaje_sin_vincular', null,
        jsonb_build_object('metodo', v_metodo, 'evento', c.event_id, 'g_verificado', v_g));
    end if;
    if v_canje.id is not null then update fich.qr_canje set evento_id = c.event_id where id = v_canje.id; end if;
    if v_prueba.id is not null then update fich.passkey_prueba set evento_id = c.event_id where id = v_prueba.id; end if;
    if v_foto is not null then
      insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo)
      values (s.tenant, c.event_id, c.worker_ref, w.sede_id, v_ruta, v_foto ->> 'sha256', (v_foto ->> 'bytes')::int,
              case when v_metodo in ('pin_kiosco', 'tarjeta_terminal') then 'tableta' when v_pct >= 100 then 'sistematica' else 'aleatoria' end)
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

-- La puerta de PostgREST: la misma función de siempre, ahora un envoltorio. Conserva su firma y sus permisos.
create or replace function api.fichar(p_contenido text, p_turno_ref uuid default null, p_evidencia jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  return fich.fichar_interno(l1.sesion(), p_contenido, p_turno_ref, p_evidencia, null);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Puerta del servicio de confianza: fichaje con etiqueta NFC
-- ---------------------------------------------------------------------------------------------

-- La ejecuta solo ops_borde, con la clave de envoltura de las maestras en ops.kek_sdm (la función de borde «fichaje-nfc» la fija en la
-- transacción). El servicio ya verificó el token con Auth y entrega sus claims. Aquí se comprueba que la sesión cumple lo que la política de
-- acceso del cliente pide a su rol (lo que hace l1.sesion() por la otra vía), se verifica el mensaje de la etiqueta y se aplica la misma
-- política de fichaje.
create function fich.borde_fichar_nfc(p_usuario uuid, p_claims jsonb, p_contenido text, p_turno_ref uuid, p_evidencia jsonb)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  s l1.sesion;
  e jsonb;
  f acceso.factores;
  c ledger.campos_evento;
  j jsonb;
  v_sdm record;
  v_nfc jsonb;
begin
  begin
    c := ledger.extraer(p_contenido);
  exception when sqlstate '22023' then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'contenido_no_valido');
  end;
  select * into ru from core.rol_usuario r where r.user_id = p_usuario;
  if not found or ru.rol is null or ru.rol = 'superadmin' or ru.tenant_id is null then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'sin_rol_vigente');
  end if;
  e := acceso.evaluar(p_usuario, coalesce(p_claims, '{}'::jsonb));
  if not coalesce((e ->> 'cumple')::boolean, true) then
    -- Falta un paso de acceso (dispositivo o segundo factor): se reintenta cuando la persona lo complete.
    return jsonb_build_object('estado', 'reintentar', 'motivo', 'falta_paso_de_acceso', 'espera_s', 30);
  end if;
  f := acceso.factores_de(p_usuario, acceso.sesion_id(p_claims), coalesce(p_claims, '{}'::jsonb));
  s.tenant := ru.tenant_id;
  s.rol := ru.rol;
  s.usuario := p_usuario;
  s.sedes := coalesce(ru.sedes, '{}');
  s.mfa := coalesce(f.totp, false) or coalesce(f.llave, false);
  s.actor := ledger.seudonimo_autor(ru.tenant_id, p_usuario);
  if c.metodo_declarado not in ('nfc_sdm', 'tarjeta_terminal') then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'metodo_no_admitido_por_esta_via');
  end if;
  j := p_contenido::jsonb;
  if j ? 'sdm' then
    select * into v_sdm from dispositivos.verificar_sdm(s.tenant, j ->> 'sdm');
    v_nfc := jsonb_build_object('resultado', v_sdm.resultado, 'placa', v_sdm.o_placa, 'contador', v_sdm.o_contador, 'epoca', v_sdm.o_epoca);
  else
    v_nfc := jsonb_build_object('resultado', 'formato');
  end if;
  return fich.fichar_interno(s, p_contenido, p_turno_ref, coalesce(p_evidencia, '{}'::jsonb), v_nfc);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Registro de etiquetas: alta, sustitución y revocación
-- ---------------------------------------------------------------------------------------------

-- Alta de una etiqueta (placa de sede o tarjeta de persona). La ejecuta el servicio de confianza porque asegura la clave maestra del
-- cliente, que se guarda envuelta. La etiqueta queda «en_provision» y SIN claves: las claves las pide la herramienta de provisión con el
-- lector (dispositivos.borde_provision_claves, sin cambios), que reutiliza esta fila y la activa al confirmar. Con p_sustituye la etiqueta
-- anterior se revoca (motivo «sustitucion») en la misma operación y queda enlazada con la nueva.
create function fich.borde_registrar_etiqueta(p_usuario uuid, p_claims jsonb, p_uid bytea, p_tipo text, p_nombre text, p_sede uuid,
  p_zona uuid, p_worker_ref uuid, p_sustituye uuid default null)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  ru core.rol_usuario%rowtype;
  e jsonb;
  f acceso.factores;
  w core.trabajador%rowtype;
  v_sede uuid := p_sede;
  v_ant dispositivos.placa%rowtype;
  v_ver int;
  v_nueva dispositivos.placa%rowtype;
  v_nombre text := nullif(btrim(coalesce(p_nombre, '')), '');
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
    select * into w from core.trabajador t where t.tenant_id = ru.tenant_id and t.worker_ref = p_worker_ref;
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
    if v_sede is null or not exists (select 1 from core.sede x where x.tenant_id = ru.tenant_id and x.id = v_sede) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'sede_no_valida');
    end if;
    if p_zona is not null and not exists (select 1 from core.zona z where z.tenant_id = ru.tenant_id and z.id = p_zona and z.sede_id = v_sede) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'zona_no_valida');
    end if;
  end if;
  -- Mismo mensaje para un UID de otro cliente y para uno que ya es de este: no se dan pistas entre clientes.
  if exists (select 1 from dispositivos.placa x where x.uid = p_uid) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'uid_no_registrable');
  end if;
  if p_sustituye is not null then
    select * into v_ant from dispositivos.placa x where x.id = p_sustituye and x.tenant_id = ru.tenant_id for update;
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
  if p_tipo = 'tarjeta' and exists (select 1 from dispositivos.placa x where x.tenant_id = ru.tenant_id and x.trabajador_id = w.id and x.tipo = 'tarjeta'
                                      and x.estado in ('en_provision', 'activa', 'reserva') and x.id is distinct from v_ant.id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_tiene_tarjeta');
  end if;
  v_ver := dispositivos.asegurar_maestra(ru.tenant_id);
  if v_ant.id is not null and v_ant.estado <> 'revocada' then
    update dispositivos.placa set estado = 'revocada', motivo_revocacion = 'sustitucion', actualizada_en = clock_timestamp() where id = v_ant.id;
  end if;
  insert into dispositivos.placa (tenant_id, uid, tipo, nombre, sede_id, zona_id, trabajador_id, version_maestra, estado, estado_tras_provision)
  values (ru.tenant_id, p_uid, p_tipo, v_nombre, v_sede, case when p_tipo = 'placa' then p_zona end, w.id, v_ver, 'en_provision', 'activa')
  returning * into v_nueva;
  if v_ant.id is not null then
    update dispositivos.placa set sustituida_por = v_nueva.id, actualizada_en = clock_timestamp() where id = v_ant.id;
  end if;
  perform dispositivos.auditar(ru.tenant_id, p_usuario, case when v_ant.id is null then 'registrar_etiqueta' else 'sustituir_etiqueta' end,
    'dispositivos.placa:' || v_nueva.id,
    case when v_ant.id is null then null else jsonb_build_object('id', v_ant.id, 'estado', v_ant.estado) end,
    jsonb_build_object('id', v_nueva.id, 'tipo', p_tipo, 'estado', 'en_provision', 'sede_id', v_sede, 'zona_id', v_nueva.zona_id,
                       'titular', w.worker_ref, 'sustituye', v_ant.id));
  return jsonb_build_object('estado', 'registrada', 'placa_id', v_nueva.id, 'tipo', p_tipo, 'estado_placa', 'en_provision',
                            'uid_fin', right(encode(p_uid, 'hex'), 4), 'sustituye', v_ant.id);
end
$$;

-- Revocación inmediata: desde esta transacción el servidor rechaza cualquier lectura de la etiqueta (verificar_sdm devuelve
-- placa_revocada). Sin la puerta del módulo: revocar siempre se puede. La etiqueta revocada no vuelve a usarse.
create function api.etiqueta_revocar(p_id uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  p dispositivos.placa%rowtype;
begin
  perform l1.exigir_admin_mfa(s);
  if p_motivo is null or p_motivo not in ('perdida', 'robo', 'baja_trabajador', 'deterioro', 'compromiso', 'otro') then
    raise exception 'Motivo de revocación no válido' using errcode = '22023';
  end if;
  select * into p from dispositivos.placa x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'La etiqueta no existe en el cliente' using errcode = '42501';
  end if;
  if p.estado in ('revocada', 'retirada') then
    return jsonb_build_object('id', p.id, 'estado', p.estado, 'revocada_en', p.revocada_en, 'repetido', true);
  end if;
  update dispositivos.placa set estado = 'revocada', motivo_revocacion = p_motivo, actualizada_en = clock_timestamp() where id = p.id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'revocar_etiqueta', 'dispositivos.placa:' || p.id,
    jsonb_build_object('id', p.id, 'estado', p.estado)::text, jsonb_build_object('id', p.id, 'estado', 'revocada', 'motivo', p_motivo)::text);
  return jsonb_build_object('id', p.id, 'estado', 'revocada', 'revocada_en', (select x.revocada_en from dispositivos.placa x where x.id = p.id), 'repetido', false);
end
$$;

-- Etiquetas del cliente para la consola: el administrador las ve todas, el supervisor las de sus sedes.
create function api.etiquetas_nfc(p_sede uuid default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol = 'supervisor') then
    raise exception 'Solo el administrador con segundo factor o el supervisor' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'tipo', p.tipo, 'nombre', p.nombre, 'uid_fin', right(encode(p.uid, 'hex'), 4), 'estado', p.estado,
             'sede_id', coalesce(p.sede_id, z.sede_id), 'zona_id', p.zona_id, 'zona', z.nombre,
             'worker_ref', w.worker_ref, 'persona', case when w.id is not null then core.nombre_de(w.id) end,
             'epoca', p.epoca, 'contador_max', p.contador_max, 'activada_en', p.activada_en, 'creada_en', p.provision_iniciada_en,
             'ultima_lectura', (select max(l.recibida_en) from dispositivos.lectura_placa l where l.tenant_id = p.tenant_id and l.placa_id = p.id and l.resultado <> 'provision'),
             'lecturas', (select count(*) from dispositivos.lectura_placa l where l.tenant_id = p.tenant_id and l.placa_id = p.id and l.resultado <> 'provision'),
             'retenidos', (select count(*) from fich.nfc_retenido r where r.tenant_id = p.tenant_id and r.placa_id = p.id and r.estado = 'pendiente'),
             'revocada_en', p.revocada_en, 'motivo_revocacion', p.motivo_revocacion, 'sustituida_por', p.sustituida_por)
           order by (p.estado in ('revocada', 'retirada')), p.tipo, p.provision_iniciada_en desc)
      from dispositivos.placa p
      left join core.zona z on z.tenant_id = p.tenant_id and z.id = p.zona_id
      left join core.trabajador w on w.tenant_id = p.tenant_id and w.id = p.trabajador_id
     where p.tenant_id = s.tenant and p.estado <> 'retirada'
       and (p_sede is null or coalesce(p.sede_id, z.sede_id, w.sede_id) = p_sede)
       and (s.rol = 'admin_tenant' or coalesce(p.sede_id, z.sede_id, w.sede_id) = any (s.sedes))), '[]'::jsonb);
end
$$;

-- Tarjetas activas de una sede, para que la tableta sepa de quién es la que se acerca aunque no tenga red. Sin UID ni claves:
-- solo el identificador de la etiqueta, que va en claro en la URL de la tarjeta, y la persona.
create function api.kiosco_tarjetas(p_sede uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  perform app.exigir_modulo('metodos_fichaje');
  perform fich.exigir_sede_gestion(s, p_sede);
  return coalesce((select jsonb_agg(jsonb_build_object('placa_id', p.id, 'worker_ref', w.worker_ref) order by p.id)
                     from dispositivos.placa p join core.trabajador w on w.tenant_id = p.tenant_id and w.id = p.trabajador_id
                    where p.tenant_id = s.tenant and p.tipo = 'tarjeta' and p.estado = 'activa'
                      and w.sede_id = p_sede and w.estado <> 'baja'), '[]'::jsonb);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Eventos retenidos por contador repetido: revisión
-- ---------------------------------------------------------------------------------------------

create function api.nfc_retenidos(p_sede uuid default null) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
begin
  if not ((s.rol = 'admin_tenant' and s.mfa) or s.rol = 'supervisor') then
    raise exception 'Solo el administrador con segundo factor o el supervisor' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', r.id, 'event_id', r.event_id, 'worker_ref', r.worker_ref, 'nombre', core.nombre_de(w.id), 'sede_id', r.sede_id,
             'metodo', r.metodo, 'motivo', r.motivo, 'contador', r.contador, 'epoca', r.epoca, 'placa_id', r.placa_id, 'etiqueta', p.nombre,
             'uid_fin', right(encode(p.uid, 'hex'), 4), 'evento_original', r.evento_original,
             'tipo', (r.contenido::jsonb) ->> 'event_type', 't_wall', (r.contenido::jsonb) ->> 't_wall',
             'recibido_en', r.recibido_en, 'estado', r.estado, 'revisado_en', r.revisado_en)
           order by r.recibido_en desc)
      from fich.nfc_retenido r
      join dispositivos.placa p on p.tenant_id = r.tenant_id and p.id = r.placa_id
      left join core.trabajador w on w.tenant_id = r.tenant_id and w.worker_ref = r.worker_ref
     where r.tenant_id = s.tenant and (p_sede is null or r.sede_id = p_sede)
       and (s.rol = 'admin_tenant' or r.sede_id = any (s.sedes))
       and (r.estado = 'pendiente' or r.revisado_en > now() - interval '30 days')), '[]'::jsonb);
end
$$;

-- Admite o descarta un evento retenido. Lo revisa un administrador con segundo factor distinto de quien lo registró. Al admitirlo entra
-- en el libro con el autor original, con grado 1 (la etiqueta ya no es prueba: su toque se había usado) y los avisos contador_repetido y
-- admitido_tras_revision. Nada se borra: descartarlo deja el evento retenido tal cual, ya revisado.
create function api.nfc_revisar_retenido(p_id uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  r fich.nfc_retenido%rowtype;
  c ledger.campos_evento;
  w core.trabajador%rowtype;
  v_res jsonb;
  t l4.turno_asignado;
begin
  perform l1.exigir_admin_mfa(s);
  if p_decision is null or p_decision not in ('admitir', 'descartar') then
    raise exception 'Decisión no válida' using errcode = '22023';
  end if;
  select * into r from fich.nfc_retenido x where x.tenant_id = s.tenant and x.id = p_id for update;
  if not found then
    raise exception 'El evento retenido no existe en el cliente' using errcode = '42501';
  end if;
  if r.estado <> 'pendiente' then
    raise exception 'El evento ya fue revisado' using errcode = '22023';
  end if;
  if r.actor is not distinct from s.actor then
    raise exception 'Nadie revisa un evento propio' using errcode = '42501';
  end if;
  if p_decision = 'admitir' then
    c := ledger.extraer(r.contenido);
    select * into w from core.trabajador x where x.tenant_id = s.tenant and x.worker_ref = r.worker_ref;
    v_res := ledger.ingerir(s.tenant, r.contenido, null, null, false, r.actor);
    if v_res ->> 'estado' = 'creado' then
      insert into fich.verificacion (tenant_id, event_id, worker_ref, sede_id, metodo, g_declarado, g_verificado, geocerca, geocerca_modo,
                                     foto_requerida, foto, firma_requerida, firma, avisos, politica_hash)
      values (s.tenant, c.event_id, c.worker_ref, coalesce(w.sede_id, r.sede_id), r.metodo, c.g_level_declarado, 1, null, null,
              false, false, false, false, array['contador_repetido', 'admitido_tras_revision'], null)
      on conflict (tenant_id, event_id) do nothing;
      if r.turno_ref is not null and c.event_type in ('entrada', 'salida') and app.modulo_activo_en(s.tenant, 'cuadrantes') then
        select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = r.turno_ref;
        if found and t.worker_ref is not distinct from w.worker_ref then
          insert into plan.fichaje_turno (tenant_id, event_id, turno_ref, worker_ref, sede_id)
          values (s.tenant, c.event_id, t.turno_ref, t.worker_ref, t.sede_id) on conflict (tenant_id, event_id) do nothing;
        end if;
      end if;
    end if;
  end if;
  update fich.nfc_retenido
     set estado = case p_decision when 'admitir' then 'admitido' else 'descartado' end, revisado_por = s.actor, revisado_en = clock_timestamp(),
         resultado = v_res
   where id = r.id;
  perform ledger.registrar_auditoria(s.tenant, s.actor, 'revisar_nfc_retenido', 'fich.nfc_retenido:' || r.id,
    jsonb_build_object('estado', 'pendiente', 'event_id', r.event_id, 'contador', r.contador)::text,
    jsonb_build_object('estado', case p_decision when 'admitir' then 'admitido' else 'descartado' end, 'seq', v_res -> 'seq')::text);
  return jsonb_build_object('estado', case p_decision when 'admitir' then 'admitido' else 'descartado' end, 'ingesta', v_res);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 9. Permisos
-- ---------------------------------------------------------------------------------------------

grant usage on schema fich to ops_borde;
revoke all on function fich.marcar_revocacion_placa(), fich.exigir_placa_de_sede(), fich.revocar_tarjetas_de_baja(),
  fich.proteger_nfc_retenido(), fich.ingerir_libro(l1.sesion, text, boolean),
  fich.fichar_interno(l1.sesion, text, uuid, jsonb, jsonb),
  fich.borde_fichar_nfc(uuid, jsonb, text, uuid, jsonb),
  fich.borde_registrar_etiqueta(uuid, jsonb, bytea, text, text, uuid, uuid, uuid, uuid),
  api.etiqueta_revocar(uuid, text), api.etiquetas_nfc(uuid), api.kiosco_tarjetas(uuid), api.nfc_retenidos(uuid), api.nfc_revisar_retenido(uuid, text)
  from public, anon, authenticated, service_role, ops_borde;
-- Solo el servicio de confianza verifica mensajes de etiqueta y da de alta etiquetas.
grant execute on function fich.borde_fichar_nfc(uuid, jsonb, text, uuid, jsonb),
  fich.borde_registrar_etiqueta(uuid, jsonb, bytea, text, text, uuid, uuid, uuid, uuid) to ops_borde;
grant execute on function api.etiqueta_revocar(uuid, text), api.etiquetas_nfc(uuid), api.kiosco_tarjetas(uuid), api.nfc_retenidos(uuid),
  api.nfc_revisar_retenido(uuid, text) to authenticated;
