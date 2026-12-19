-- Correcciones de la revisión de seguridad del 19-12-2026 a la provisión remota de etiquetas NFC (20270127000100, ya aplicada al ensayo, de
-- modo que no se edita: esta migración la corrige con create or replace y cambios de políticas). Informe:
-- docs/seguridad/REVISION_SEGURIDAD_19-12-2026_PROVISION_API_NOMINA.md. Decisiones en docs/REGISTRO_DE_DECISIONES.md (D-113).
--
--  A-1. Solo la vía administrador (administrador con segundo factor) reprovisiona una etiqueta activa o en reserva, continúa una reprovisión
--       empezada y usa «sustituye». Un instalador habilitado ve el UID de cualquier etiqueta de su empresa; con la reprovisión pedía las claves
--       «anteriores» (las que están en servicio) y las «nuevas», y cerraba con un mensaje fabricado con ellas sin tener la etiqueta. La prueba de
--       posesión (un mensaje de la época vigente con contador nuevo) no se añade: queda explicada en la decisión D-113.
--  B-1. El destino (sede, zona, titular) se valida antes de mirar el UID, con el mismo orden y mensajes del núcleo del alta, de modo que un UID de
--       otra empresa y uno libre dan la misma respuesta ante un destino inválido. Función de plataforma para liberar un UID acaparado.
--  B-5. Un segundo factor sin marca de tiempo se rechaza (sin ella no se puede aplicar el límite de 4 horas), y un token sin identificador de sesión
--       también (la concesión se ata a la sesión).
--  B-6. Los límites se comprueban y se aplican con un candado por cuenta y por empresa durante la transacción, para que dos peticiones paralelas
--       no superen el tope.
--  B-7. Una concesión sustituida por la propia cuenta al reintentar no cuenta como «sin cerrar» ni para el tope diario de la etiqueta, y el
--       tiempo de espera que se devuelve es el real (cuándo sale de la ventana el elemento que hace falta que salga).
--  B-8. Las políticas de lectura de provisión piden segundo factor (app.soy_admin_con_mfa()), como las de integraciones.

-- ---------------------------------------------------------------------------------------------
-- 1. Segundo factor con marca de tiempo (B-5)
-- ---------------------------------------------------------------------------------------------

create or replace function dispositivos.provision_actor(p_usuario uuid, p_claims jsonb,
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
  -- Sin la marca de tiempo del segundo factor no se puede saber si es reciente: se rechaza en lugar de dejarlo pasar.
  if v_ult is null then
    o_motivo := 'segundo_factor_sin_fecha';
    return;
  end if;
  if v_ult < clock_timestamp() - make_interval(secs => (dispositivos.provision_limites() ->> 'segundo_factor_max_s')::int) then
    o_motivo := 'segundo_factor_antiguo';
    return;
  end if;
  -- La concesión se ata a la sesión: sin identificador de sesión en el token no habría a qué atarla, y cualquier otra petición sin él la usaría.
  if o_sesion is null then
    o_motivo := 'sesion_sin_identificador';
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

-- ---------------------------------------------------------------------------------------------
-- 2. Límites con espera real y sin contar los reintentos propios (B-7)
-- ---------------------------------------------------------------------------------------------

-- Segundos que faltan para que, de los instantes dados, deje de haber p_max dentro de la ventana: el instante número (n - p_max + 1) en orden
-- sale de la ventana a su hora más la ventana. Sin exceso devuelve 0. Mínimo 1 s y máximo un día.
create function dispositivos.provision_espera_ventana(p_tiempos timestamptz[], p_max int, p_ventana interval) returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v timestamptz[] := (select array_agg(t order by t) from unnest(p_tiempos) t);
  n int := coalesce(array_length(v, 1), 0);
begin
  if n < p_max then
    return 0;
  end if;
  return least(86400, greatest(1, ceil(extract(epoch from (v[n - p_max + 1] + p_ventana - clock_timestamp())))::int));
end
$$;

-- Como provision_limite, pero devuelve {motivo, espera_s}, o nulo si no se supera ningún límite.
create function dispositivos.provision_limite_espera(p_tenant uuid, p_actor uuid, p_uid bytea) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  l jsonb := dispositivos.provision_limites();
  v_ahora timestamptz := clock_timestamp();
  v_t timestamptz[];
  v_e int;
begin
  select array_agg(c.caduca_en) into v_t from dispositivos.concesion_provision c
   where c.tenant_id = p_tenant and c.actor = p_actor and c.estado = 'emitida' and c.caduca_en > v_ahora and c.uid <> p_uid;
  v_e := dispositivos.provision_espera_ventana(v_t, (l ->> 'abiertas_max')::int, interval '0');
  if v_e > 0 then
    return jsonb_build_object('motivo', 'demasiadas_concesiones_abiertas', 'espera_s', v_e);
  end if;
  select array_agg(c.emitida_en) into v_t from dispositivos.concesion_provision c
   where c.tenant_id = p_tenant and c.actor = p_actor and c.emitida_en > v_ahora - interval '1 hour';
  v_e := dispositivos.provision_espera_ventana(v_t, (l ->> 'por_hora_cuenta')::int, interval '1 hour');
  if v_e > 0 then
    return jsonb_build_object('motivo', 'exceso_de_ritmo', 'espera_s', v_e);
  end if;
  select array_agg(c.emitida_en) into v_t from dispositivos.concesion_provision c
   where c.tenant_id = p_tenant and c.emitida_en > v_ahora - interval '1 day';
  v_e := dispositivos.provision_espera_ventana(v_t, (l ->> 'por_dia_empresa')::int, interval '1 day');
  if v_e > 0 then
    return jsonb_build_object('motivo', 'exceso_de_ritmo', 'espera_s', v_e);
  end if;
  -- Sin cerrar: caducadas o anuladas sin confirmar. Las anuladas por «sustituida» (la propia cuenta retomando la misma etiqueta) no cuentan.
  select array_agg(c.emitida_en) into v_t from dispositivos.concesion_provision c
   where c.tenant_id = p_tenant and c.actor = p_actor and c.emitida_en > v_ahora - interval '1 hour' and c.estado <> 'confirmada'
     and ((c.estado = 'anulada' and c.motivo_cierre is distinct from 'sustituida') or (c.estado = 'emitida' and c.caduca_en <= v_ahora));
  v_e := dispositivos.provision_espera_ventana(v_t, (l ->> 'sin_cerrar_por_hora')::int, interval '1 hour');
  if v_e > 0 then
    return jsonb_build_object('motivo', 'demasiados_intentos_sin_cerrar', 'espera_s', v_e);
  end if;
  select array_agg(c.emitida_en) into v_t from dispositivos.concesion_provision c
   where c.tenant_id = p_tenant and c.uid = p_uid and c.emitida_en > v_ahora - interval '1 day'
     and not (c.estado = 'anulada' and c.motivo_cierre = 'sustituida');
  v_e := dispositivos.provision_espera_ventana(v_t, (l ->> 'por_dia_etiqueta')::int, interval '1 day');
  if v_e > 0 then
    return jsonb_build_object('motivo', 'exceso_de_ritmo_etiqueta', 'espera_s', v_e);
  end if;
  return null;
end
$$;

-- La función antigua se conserva con su firma (la usan las puertas anteriores y las pruebas) y delega en la nueva.
create or replace function dispositivos.provision_limite(p_tenant uuid, p_actor uuid, p_uid bytea) returns text
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select dispositivos.provision_limite_espera(p_tenant, p_actor, p_uid) ->> 'motivo' $$;

-- ---------------------------------------------------------------------------------------------
-- 3. Puerta de solicitud corregida (A-1, B-1, B-6, B-7)
-- ---------------------------------------------------------------------------------------------

create or replace function dispositivos.borde_provision_solicitar(p_usuario uuid, p_claims jsonb, p_uid bytea, p_tipo text, p_nombre text, p_sede uuid,
  p_zona uuid, p_worker_ref uuid, p_sustituye uuid default null, p_estado_final text default 'activa', p_reprovisionar boolean default false)
returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  a record;
  l jsonb := dispositivos.provision_limites();
  v_lim jsonb;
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
  -- B-6: dos peticiones paralelas de la misma cuenta o de la misma empresa se ponen en fila; el candado dura lo que la transacción. Siempre en el
  -- mismo orden (cuenta, empresa) para que no haya bloqueos cruzados.
  perform pg_advisory_xact_lock(hashtextextended('provision:cuenta:' || a.o_actor::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('provision:empresa:' || a.o_tenant::text, 0));
  if p_uid is null or octet_length(p_uid) <> 7 then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'uid_no_valido');
  end if;
  if p_tipo is null or p_tipo not in ('placa', 'tarjeta') then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'tipo_no_valido');
  end if;
  if v_final not in ('activa', 'reserva') then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'estado_final_no_valido');
  end if;
  -- A-1: reprovisionar y sustituir son del administrador con segundo factor. Un instalador ve el UID de cualquier etiqueta de su empresa y no debe
  -- poder obtener, por esta vía, las claves de una que está en servicio.
  if coalesce(p_reprovisionar, false) and a.o_via <> 'administrador' then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'reprovision_solo_administrador');
  end if;
  if p_sustituye is not null and a.o_via <> 'administrador' then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'sustituye_solo_administrador');
  end if;
  v_lim := dispositivos.provision_limite_espera(a.o_tenant, a.o_actor, p_uid);
  if v_lim is not null then
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', v_lim ->> 'motivo', jsonb_build_object('espera_s', (v_lim ->> 'espera_s')::int));
  end if;

  select * into p from dispositivos.placa x where x.uid = p_uid for update;
  if found and p.tenant_id <> a.o_tenant then
    -- B-1: un UID de otra empresa pasa por el mismo núcleo que un alta nueva, que valida primero el destino y solo después mira el UID: ante un
    -- destino inválido la respuesta es la de un UID libre, y con un destino válido, la misma que para cualquier UID no registrable.
    v_reg := fich.registrar_etiqueta_nucleo(a.o_tenant, p_usuario, p_uid, p_tipo, p_nombre, p_sede, p_zona, p_worker_ref, p_sustituye);
    return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar',
      case when v_reg ->> 'estado' = 'rechazado' then coalesce(v_reg ->> 'motivo', 'uid_no_registrable') else 'uid_no_registrable' end);
  end if;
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
    -- A-1: una etiqueta que ya estuvo en servicio y quedó en provisión (reprovisión empezada por el administrador) solo la continúa el administrador:
    -- retomarla daría las claves «anteriores», que son las de la etiqueta física.
    if p.estado = 'en_provision' and (p.activada_en is not null or p.epoca > 1) and a.o_via <> 'administrador' then
      return dispositivos.provision_rechazar(a.o_tenant, a.o_actor, 'solicitar', 'reprovision_solo_administrador');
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

-- ---------------------------------------------------------------------------------------------
-- 4. Liberar un UID acaparado (B-1): solo la plataforma, solo si la etiqueta nunca estuvo en servicio, y con rastro
-- ---------------------------------------------------------------------------------------------

-- Una empresa puede registrar el UID de una etiqueta que otra va a comprar y dejarlo en provisión: el UID es único para siempre (F-29) y la víctima
-- recibiría «uid_no_registrable». La plataforma, tras comprobarlo con ambas partes, retira esa fila y la aparta de su UID (que pasa a un valor que
-- ninguna etiqueta real puede tener) para que el dueño de la etiqueta física pueda registrarla. Nunca se hace con una etiqueta que estuvo activa,
-- que tiene lecturas o una concesión confirmada: esas son evidencia.
create table dispositivos.uid_liberado (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references core.tenant (id) on delete restrict,
  placa_id uuid not null,
  uid bytea not null check (octet_length(uid) = 7),
  uid_sustituto bytea not null check (octet_length(uid_sustituto) = 7),
  motivo text not null check (length(btrim(motivo)) between 10 and 300),
  liberado_por uuid not null,
  liberado_en timestamptz not null default clock_timestamp(),
  foreign key (tenant_id, placa_id) references dispositivos.placa (tenant_id, id) on delete restrict
);
create index on dispositivos.uid_liberado (tenant_id, liberado_en desc);
create trigger solo_insercion_fila before update or delete on dispositivos.uid_liberado
  for each row execute function dispositivos.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on dispositivos.uid_liberado
  for each statement execute function dispositivos.rechazar_modificacion();
alter table dispositivos.uid_liberado enable row level security;
revoke all on dispositivos.uid_liberado from public, anon, authenticated, service_role, ops_borde;
grant select on dispositivos.uid_liberado to authenticated;
-- La empresa que lo tenía ve que se liberó (con segundo factor); la plataforma lo lee por su función y por la cadena de auditoría de esa empresa.
create policy uid_liberado_leer on dispositivos.uid_liberado for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

-- El UID de una etiqueta no cambia, salvo en esta liberación: una etiqueta en provisión que pasa a retirada, con la marca de la transacción que
-- solo pone la función de abajo.
create or replace function dispositivos.proteger_placa() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if new.tenant_id is distinct from old.tenant_id or new.epoca < old.epoca
     or (new.uid is distinct from old.uid
         and not (coalesce(current_setting('ops.liberando_uid', true), '') = 'si' and old.estado = 'en_provision' and new.estado = 'retirada')) then
    raise exception 'El UID, el cliente y la época de una placa no retroceden' using errcode = '42501';
  end if;
  if old.estado = 'retirada' and new.estado <> 'retirada'
     or old.estado = 'revocada' and new.estado not in ('revocada', 'retirada') then
    raise exception 'Una placa revocada o retirada no vuelve a usarse' using errcode = '42501';
  end if;
  return new;
end
$$;

create function api.plataforma_liberar_uid(p_uid text, p_motivo text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_motivo text := plataforma.texto_limpio(p_motivo, 10, 300, 'Motivo de la liberación');
  v_uid bytea;
  v_sust bytea := '\xff'::bytea || extensions.gen_random_bytes(6);
  p dispositivos.placa%rowtype;
begin
  if p_uid is null or p_uid !~* '^[0-9a-f]{14}$' then
    raise exception 'El UID son 14 cifras hexadecimales' using errcode = '22023';
  end if;
  v_uid := decode(lower(p_uid), 'hex');
  select * into p from dispositivos.placa x where x.uid = v_uid for update;
  if not found then
    raise exception 'No hay ninguna etiqueta con ese UID' using errcode = '22023';
  end if;
  if p.estado <> 'en_provision' or p.activada_en is not null or p.epoca <> 1
     or exists (select 1 from dispositivos.lectura_placa l where l.tenant_id = p.tenant_id and l.placa_id = p.id)
     or exists (select 1 from dispositivos.concesion_provision c where c.tenant_id = p.tenant_id and c.placa_id = p.id and c.estado = 'confirmada')
     or exists (select 1 from ron.punto x where x.tenant_id = p.tenant_id and x.placa_id = p.id) then
    raise exception 'Solo se libera una etiqueta que nunca estuvo en servicio' using errcode = '22023', detail = 'etiqueta_con_historia';
  end if;
  perform set_config('ops.liberando_uid', 'si', true);
  update dispositivos.placa set uid = v_sust, estado = 'retirada', actualizada_en = clock_timestamp() where id = p.id;
  perform set_config('ops.liberando_uid', '', true);
  -- Las concesiones abiertas de esa etiqueta dejan de valer (conservan el UID original: son el rastro).
  update dispositivos.concesion_provision set estado = 'anulada', cerrada_en = clock_timestamp(), motivo_cierre = 'uid_liberado'
   where tenant_id = p.tenant_id and placa_id = p.id and estado = 'emitida';
  insert into dispositivos.uid_liberado (tenant_id, placa_id, uid, uid_sustituto, motivo, liberado_por)
  values (p.tenant_id, p.id, v_uid, v_sust, v_motivo, ledger.seudonimo_autor(p.tenant_id, v_actor));
  perform ledger.registrar_auditoria(p.tenant_id, ledger.seudonimo_autor(p.tenant_id, v_actor), 'plataforma.liberar_uid', 'dispositivos.placa:' || p.id,
    jsonb_build_object('estado', 'en_provision', 'uid_fin', right(encode(v_uid, 'hex'), 4))::text,
    jsonb_build_object('estado', 'retirada', 'motivo', v_motivo)::text);
  return jsonb_build_object('estado', 'liberado', 'placa_id', p.id, 'tenant_id', p.tenant_id);
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Políticas de lectura con segundo factor (B-8) y permisos
-- ---------------------------------------------------------------------------------------------

alter policy habilitacion_instalador_leer on dispositivos.habilitacion_instalador
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
alter policy concesion_provision_leer on dispositivos.concesion_provision
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());
alter policy provision_rechazo_leer on dispositivos.provision_rechazo
  using (app.en_mi_tenant(tenant_id) and app.soy_admin_con_mfa());

revoke all on function dispositivos.provision_espera_ventana(timestamptz[], int, interval),
  dispositivos.provision_limite_espera(uuid, uuid, bytea), dispositivos.provision_limite(uuid, uuid, bytea),
  dispositivos.provision_actor(uuid, jsonb), dispositivos.borde_provision_solicitar(uuid, jsonb, bytea, text, text, uuid, uuid, uuid, uuid, text, boolean),
  api.plataforma_liberar_uid(text, text)
  from public, anon, authenticated, service_role, ops_borde;
grant execute on function dispositivos.borde_provision_solicitar(uuid, jsonb, bytea, text, text, uuid, uuid, uuid, uuid, text, boolean) to ops_borde;
grant execute on function api.plataforma_liberar_uid(text, text) to authenticated;
