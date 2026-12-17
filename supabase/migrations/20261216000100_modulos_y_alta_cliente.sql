-- Catálogo de módulos, puertas por módulo y alta de clientes por la plataforma (D-081 a D-087).
-- Fuentes: docs/descubrimiento/modulos_y_alta_de_clientes.md, CLAUDE.md (secciones 2, 4 y 6) y
-- docs/descubrimiento/D_seguridad_calidad_devops.md (apartado 3.3: tabla propia con RLS y auditoría).
--
-- Reglas que esta migración impone:
--  1. core.modulo_catalogo es la lista cerrada de módulos que el código entiende. Es de plataforma
--     (sin tenant_id), con RLS y solo de lectura para la API. core.modulo_tenant queda atado a ella
--     por una clave foránea validada.
--  2. Una sola fórmula decide si un cliente tiene un módulo: app.modulo_activo_en. La API la
--     consulta con app.modulo_activo(text), que lee el cliente del claim como el resto de app.*.
--     Sin fila, o con activo = false, el módulo está apagado (se falla cerrado).
--  3. Los clientes que ya existen conservan lo que tenían (D-085). Antes de atar la tabla, la
--     migración traduce los nombres heredados conocidos (nfc_placas es placas_nfc, turnos es
--     cuadrantes), enciende cada módulo que el cliente ya usaba (tiene datos suyos), da
--     ofertas_turno a quien tenía cuadrantes, porque antes eran una sola cosa, y da de baja las
--     filas sin equivalente (presencia, que es la base y no un módulo, y cualquier nombre libre).
--     Todo queda en la cadena de auditoría del cliente con el estado anterior completo.
--  4. Las funciones de entrada de cada módulo se redefinen con CREATE OR REPLACE, copiadas
--     literalmente de 20261201000100_dispositivos.sql y 20261202000100_flujos_l1.sql, con la
--     puerta como único cambio. Conservan firma, SECURITY DEFINER, search_path y permisos. La
--     puerta va después de la comprobación de sesión que cada función ya hacía. El error es
--     siempre el mismo: SQLSTATE 42501, mensaje «Módulo no contratado: <módulo>» y detalle
--     «modulo_no_contratado». Aprobar una oferta publica un cuadrante y exige los dos módulos.
--  5. Apagar un módulo congela sus acciones nuevas y no toca lo ya guardado: las tablas se siguen
--     leyendo con sus políticas, y no llevan puerta l4.saldo_ausencia, l4.es_vigente (lecturas),
--     l4.borrar_adjunto (supresión de un dato de salud) ni pasar una placa a reserva, revocarla o
--     retirarla. La lectura de una placa ya activa dentro de un evento firmado
--     (dispositivos.borde_ingerir) tampoco lleva puerta, para no perder evidencia de presencia.
--  6. El alta de un cliente y el encendido o apagado de sus módulos son funciones del esquema
--     plataforma que solo ejecuta un superadministrador de plataforma con segundo factor,
--     confirmado contra core.rol_usuario. El identificador de cliente que reciben no viene nunca
--     de un usuario de cliente. Cada operación queda en la cadena de auditoría del cliente
--     (ledger.registrar_auditoria) con el actor seudonimizado, además de lo que ya anotan los
--     disparadores de core.rol_usuario y core.modulo_tenant. Una referencia de contrato da de
--     alta un solo cliente (plataforma.alta).

create schema plataforma;
revoke all on schema plataforma from public;
grant usage on schema plataforma to authenticated;

-- ---------------------------------------------------------------------------
-- Catálogo de módulos
-- ---------------------------------------------------------------------------

create table core.modulo_catalogo (
  modulo text primary key check (modulo ~ '^[a-z][a-z0-9_]{2,62}$'),
  nombre text not null check (length(btrim(nombre)) > 0),
  descripcion text not null check (length(btrim(descripcion)) > 0),
  -- funcional: abre funciones del producto. politica: endurece una regla del cliente.
  clase text not null check (clase in ('funcional', 'politica')),
  creado_en timestamptz not null default now()
);

insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('cuadrantes', 'Cuadrantes de turnos',
   'Borrador, celdas y publicación versionada de cuadrantes por sede.', 'funcional'),
  ('ofertas_turno', 'Ofertas e intercambios de turno',
   'Cesión e intercambio de turnos publicados, con aceptación y aprobación.', 'funcional'),
  ('ausencias', 'Ausencias y saldos',
   'Solicitud, decisión y registro de ausencias, saldos y adjuntos.', 'funcional'),
  ('pases_temporales', 'Pases temporales',
   'Pases de 1 a 24 horas para trabajadores temporales, con autorizante registrado.', 'funcional'),
  ('placas_nfc', 'Placas NFC',
   'Provisión y puesta en servicio de placas NTAG 424 DNA.', 'funcional'),
  ('dispositivo_registrado_obligatorio', 'Dispositivo registrado obligatorio',
   'El cliente solo admite eventos firmados por un dispositivo registrado.', 'politica');

revoke all on core.modulo_catalogo from public, anon, authenticated, service_role;
grant select on core.modulo_catalogo to authenticated;
alter table core.modulo_catalogo enable row level security;
-- Lista de producto, sin datos de ningún cliente: la lee cualquier sesión. Nadie la escribe por la API.
create policy modulo_catalogo_leer on core.modulo_catalogo for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Módulos de los clientes que ya existen (D-085)
-- ---------------------------------------------------------------------------

-- Interna y repetible: deja core.modulo_tenant solo con nombres del catálogo, sin quitar a ningún
-- cliente lo que ya tenía. La llama esta migración una vez, antes de crear la clave foránea. Un
-- módulo queda encendido si el cliente lo tenía encendido (con su nombre o con el heredado), si
-- ya lo usaba (tiene datos suyos: hasta hoy ninguna función miraba la tabla, de modo que el uso
-- es el único hecho de lo que tenía) o, para ofertas_turno, si queda con cuadrantes. Una fila
-- apagada de un módulo sin uso sigue apagada. Las filas sin equivalente se borran, y el estado
-- anterior completo queda en la auditoría del cliente junto con el motivo de cada módulo.
create function plataforma.migrar_modulos_heredados() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  t record;
  r record;
  v_antes jsonb;
  v_despues jsonb;
  v_motivos jsonb;
  v_bajas jsonb;
  v_clientes int := 0;
  v_filas_baja int := 0;
begin
  for t in select x.id from core.tenant x order by x.id loop
    select coalesce(jsonb_object_agg(m.modulo, m.activo), '{}') into v_antes from core.modulo_tenant m where m.tenant_id = t.id;
    select coalesce(jsonb_object_agg(m.modulo, m.activo), '{}') into v_bajas from core.modulo_tenant m
     where m.tenant_id = t.id and m.modulo not in ('nfc_placas', 'turnos')
       and not exists (select 1 from core.modulo_catalogo c where c.modulo = m.modulo);
    v_motivos := '{}';
    for r in
      with fila as (
        select case m.modulo when 'nfc_placas' then 'placas_nfc' when 'turnos' then 'cuadrantes' else m.modulo end as modulo,
               m.activo, m.modulo as original
          from core.modulo_tenant m where m.tenant_id = t.id),
      declarado as (
        select f.modulo, bool_or(f.activo) as activo,
               string_agg(f.original, ',' order by f.original) filter (where f.original <> f.modulo) as traducido_de
          from fila f join core.modulo_catalogo c on c.modulo = f.modulo group by f.modulo),
      uso as (
        select 'cuadrantes' as modulo where exists (select 1 from l4.cuadrante x where x.tenant_id = t.id)
        union all select 'ofertas_turno' where exists (select 1 from l4.oferta x where x.tenant_id = t.id)
        union all select 'ausencias' where exists (select 1 from l4.ausencia x where x.tenant_id = t.id)
                                        or exists (select 1 from l4.ausencia_apunte x where x.tenant_id = t.id)
        union all select 'pases_temporales' where exists (select 1 from l1.pase_temporal x where x.tenant_id = t.id)
        union all select 'placas_nfc' where exists (select 1 from dispositivos.placa x where x.tenant_id = t.id)),
      base as (
        select c.modulo, d.activo as declarado, d.traducido_de, (u.modulo is not null) as usado
          from core.modulo_catalogo c
          left join declarado d on d.modulo = c.modulo
          left join uso u on u.modulo = c.modulo)
      select b.modulo,
             (coalesce(b.declarado, false) or b.usado
              or (b.modulo = 'ofertas_turno' and b.declarado is null
                  and exists (select 1 from base q where q.modulo = 'cuadrantes' and (coalesce(q.declarado, false) or q.usado)))) as activo,
             concat_ws('+',
               case when b.declarado is not null and b.traducido_de is null then 'declarado' end,
               case when b.traducido_de is not null then 'traducido_de:' || b.traducido_de end,
               case when b.usado and not coalesce(b.declarado, false) then 'en_uso' end,
               case when b.modulo = 'ofertas_turno' and b.declarado is null and not b.usado
                         and exists (select 1 from base q where q.modulo = 'cuadrantes' and (coalesce(q.declarado, false) or q.usado))
                    then 'desdoble_de_cuadrantes' end) as motivo
        from base b
       where b.declarado is not null or b.usado
          or (b.modulo = 'ofertas_turno'
              and exists (select 1 from base q where q.modulo = 'cuadrantes' and (coalesce(q.declarado, false) or q.usado)))
       order by b.modulo
    loop
      v_motivos := v_motivos || jsonb_build_object(r.modulo, r.motivo);
      insert into core.modulo_tenant (tenant_id, modulo, activo) values (t.id, r.modulo, r.activo)
      on conflict (tenant_id, modulo) do update set activo = excluded.activo
        where core.modulo_tenant.activo is distinct from excluded.activo;
    end loop;
    with borradas as (
      delete from core.modulo_tenant m
       where m.tenant_id = t.id and not exists (select 1 from core.modulo_catalogo c where c.modulo = m.modulo)
      returning 1)
    select v_filas_baja + count(*) into v_filas_baja from borradas;
    select coalesce(jsonb_object_agg(m.modulo, m.activo), '{}') into v_despues from core.modulo_tenant m where m.tenant_id = t.id;
    if v_antes <> v_despues then
      v_clientes := v_clientes + 1;
      perform ledger.registrar_auditoria(t.id, null, 'plataforma.migrar_modulos', 'core.modulo_tenant', v_antes::text,
        jsonb_build_object('modulos', v_despues, 'motivos', v_motivos, 'bajas_sin_equivalente', v_bajas, 'decision', 'D-085')::text);
    end if;
  end loop;
  return jsonb_build_object('clientes_cambiados', v_clientes, 'filas_dadas_de_baja', v_filas_baja);
end
$$;

do $$
declare
  v jsonb := plataforma.migrar_modulos_heredados();
begin
  raise notice 'Módulos heredados: %', v;
end $$;

alter table core.modulo_tenant
  add constraint modulo_tenant_modulo_fk foreign key (modulo) references core.modulo_catalogo (modulo)
  on update restrict on delete restrict;

-- ---------------------------------------------------------------------------
-- Fórmula única del módulo activo y puerta
-- ---------------------------------------------------------------------------

-- Interna: recibe el cliente. Solo la llaman funciones del servidor que ya lo han resuelto.
create function app.modulo_activo_en(p_tenant uuid, p_modulo text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select p_tenant is not null and exists (
    select 1 from core.modulo_tenant m
     where m.tenant_id = p_tenant and m.modulo = p_modulo and m.activo)
$$;

-- Para la API y las políticas: el cliente sale del claim, nunca de un parámetro.
create function app.modulo_activo(p_modulo text) returns boolean
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$ select app.modulo_activo_en(app.current_tenant_id(), p_modulo) $$;

create function app.exigir_modulo_en(p_tenant uuid, p_modulo text) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if not app.modulo_activo_en(p_tenant, p_modulo) then
    raise exception 'Módulo no contratado: %', coalesce(p_modulo, 'nulo')
      using errcode = '42501', detail = 'modulo_no_contratado',
            hint = 'La plataforma activa los módulos del cliente. Lo ya registrado se sigue pudiendo leer.';
  end if;
end
$$;

create function app.exigir_modulo(p_modulo text) returns void
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform app.exigir_modulo_en(app.current_tenant_id(), p_modulo);
end
$$;

revoke all on function app.modulo_activo_en(uuid, text), app.modulo_activo(text),
                       app.exigir_modulo_en(uuid, text), app.exigir_modulo(text)
  from public, anon, authenticated, service_role;
grant execute on function app.modulo_activo(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Funciones de entrada con puerta. Copia literal de la definición vigente más la puerta.
-- CREATE OR REPLACE conserva el propietario y los permisos de ejecución ya concedidos.
-- ---------------------------------------------------------------------------

-- Módulo cuadrantes

create or replace function l4.crear_cuadrante(p_sede uuid, p_desde date, p_hasta date) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('cuadrantes');
  perform l4.exigir_sede(s, p_sede);
  if p_desde is null or p_hasta is null or p_hasta < p_desde or p_hasta > p_desde + 62 then
    raise exception 'Periodo no válido' using errcode = '22023';
  end if;
  insert into l4.cuadrante (id, tenant_id, sede_id, desde, hasta, creado_por) values (v_id, s.tenant, p_sede, p_desde, p_hasta, s.actor);
  return v_id;
end
$$;

create or replace function l4.poner_celda(p_cuadrante uuid, p_worker_ref uuid, p_inicio timestamptz, p_fin timestamptz) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  w core.trabajador;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
  if not found or w.sede_id is distinct from c.sede_id then
    raise exception 'El trabajador no es de la sede del cuadrante' using errcode = '42501';
  end if;
  if p_inicio is null or p_fin is null or p_fin <= p_inicio or p_fin > p_inicio + interval '24 hours'
     or p_inicio::date < c.desde - 1 or p_inicio::date > c.hasta + 1 then
    raise exception 'Turno fuera del periodo o mal formado' using errcode = '22023';
  end if;
  insert into l4.celda_borrador (id, tenant_id, cuadrante_id, sede_id, worker_ref, inicio, fin, creada_por)
  values (v_id, s.tenant, c.id, c.sede_id, p_worker_ref, p_inicio, p_fin, s.actor);
  return v_id;
end
$$;

create or replace function l4.quitar_celda(p_celda uuid) returns boolean
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  b l4.celda_borrador;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into b from l4.celda_borrador x where x.tenant_id = s.tenant and x.id = p_celda;
  if not found then
    raise exception 'La celda no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, b.sede_id);
  delete from l4.celda_borrador where id = b.id;
  return true;
end
$$;

create or replace function l4.publicar_cuadrante(p_cuadrante uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  c l4.cuadrante;
  v_turnos jsonb;
  v_res jsonb;
  v_avisos jsonb := '[]';
  w uuid;
  v_chk jsonb;
  a record;
begin
  perform app.exigir_modulo('cuadrantes');
  select * into c from l4.cuadrante x where x.tenant_id = s.tenant and x.id = p_cuadrante;
  if not found then
    raise exception 'El cuadrante no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, c.sede_id);
  select coalesce(jsonb_agg(jsonb_build_object('turno_ref', b.id, 'worker_ref', b.worker_ref, 'inicio', b.inicio, 'fin', b.fin)), '[]')
    into v_turnos from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id;
  v_res := l4.publicar_version(s.tenant, c.id, 'publicacion', s.actor, v_turnos);
  for w in select distinct b.worker_ref from l4.celda_borrador b where b.tenant_id = s.tenant and b.cuadrante_id = c.id loop
    v_chk := l4.comprobar_descanso(s.tenant, c.sede_id, w, '[]', '{}');
    if not (v_chk ->> 'ok')::boolean then
      v_avisos := v_avisos || jsonb_build_object('worker_ref', w, 'aviso', 'descanso', 'infracciones', v_chk -> 'infracciones');
    end if;
    for a in select x.id from l4.ausencia x
              where x.tenant_id = s.tenant and x.worker_ref = w
                and exists (select 1 from l4.ausencia_estado e where e.ausencia_id = x.id and e.estado in ('aprobada', 'declarada'))
                and not exists (select 1 from l4.ausencia_estado e where e.ausencia_id = x.id and e.estado = 'cancelada') loop
      v_chk := l4.choques(s.tenant, a.id);
      if jsonb_array_length(v_chk) > 0 then
        v_avisos := v_avisos || jsonb_build_object('worker_ref', w, 'aviso', 'ausencia', 'choques', v_chk);
      end if;
    end loop;
  end loop;
  return jsonb_build_object('estado', 'publicado') || v_res || jsonb_build_object('avisos', v_avisos);
end
$$;

-- Módulo ofertas_turno

create or replace function l4.ofrecer_turno(p_turno_ref uuid, p_tipo text, p_contraparte uuid default null,
                                 p_turno_contraparte uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  t l4.turno_asignado;
  tc l4.turno_asignado;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('ofertas_turno');
  select * into t from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_ref;
  if not found then
    raise exception 'El turno no está publicado en el cliente' using errcode = '42501';
  end if;
  perform l1.trabajador(s, t.worker_ref, true);
  if p_tipo is null or p_tipo not in ('cesion', 'intercambio') or (p_tipo = 'intercambio') <> (p_turno_contraparte is not null) then
    raise exception 'Oferta mal formada' using errcode = '22023';
  end if;
  if t.inicio <= now() then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'turno_pasado');
  end if;
  if p_tipo = 'intercambio' then
    select * into tc from l4.turnos_vigentes(s.tenant) x where x.turno_ref = p_turno_contraparte;
    if not found or tc.worker_ref is distinct from p_contraparte or tc.sede_id <> t.sede_id or tc.inicio <= now() then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'turno_contraparte_no_valido');
    end if;
  elsif p_contraparte is not null and not exists (select 1 from core.trabajador x where x.tenant_id = s.tenant
                                                    and x.worker_ref = p_contraparte and x.sede_id = t.sede_id) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'contraparte_no_valida');
  end if;
  if p_contraparte = t.worker_ref then
    raise exception 'La contraparte no puede ser quien ofrece' using errcode = '22023';
  end if;
  insert into l4.oferta (id, tenant_id, sede_id, cuadrante_id, turno_ref, ofrece, tipo, contraparte, turno_contraparte, creada_por)
  values (v_id, s.tenant, t.sede_id, t.cuadrante_id, t.turno_ref, t.worker_ref, p_tipo, p_contraparte, p_turno_contraparte, s.actor);
  return jsonb_build_object('estado', 'ofrecida', 'id', v_id);
end
$$;

create or replace function l4.aceptar_oferta(p_oferta uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  o l4.oferta;
  v_yo uuid;
  w core.trabajador;
  v_chk jsonb;
begin
  perform app.exigir_modulo('ofertas_turno');
  select * into o from l4.oferta x where x.tenant_id = s.tenant and x.id = p_oferta;
  if not found then
    raise exception 'La oferta no existe en el cliente' using errcode = '42501';
  end if;
  -- La ficha con la que acepta es la de la cuenta en la sede de la oferta (la contraparte, si la
  -- oferta la nombra), y nadie acepta una oferta propia aunque la haga con otra ficha.
  select t.worker_ref into v_yo from core.trabajador t
   where t.tenant_id = s.tenant and t.user_id = s.usuario and t.estado <> 'baja'
     and t.sede_id = o.sede_id
     and (o.contraparte is null or t.worker_ref = o.contraparte)
   order by t.creado_en, t.worker_ref
   limit 1;
  if v_yo is null then
    raise exception 'Solo acepta un trabajador de la sede al que va la oferta' using errcode = '42501';
  end if;
  w := l1.trabajador(s, v_yo, true);
  if l4.es_parte(s, array[o.ofrece]) or (o.contraparte is not null and v_yo <> o.contraparte)
     or w.sede_id is distinct from o.sede_id then
    raise exception 'Esta oferta no es para quien la acepta' using errcode = '42501';
  end if;
  if exists (select 1 from l4.oferta_estado e where e.oferta_id = o.id and e.estado in ('aceptada', 'aprobada', 'rechazada')) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'oferta_cerrada');
  end if;
  v_chk := l4.comprobar_oferta(s.tenant, o, v_yo);
  if not (v_chk ->> 'ok')::boolean then
    insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por, comprobacion)
    values (s.tenant, o.id, o.sede_id, 'no_valida', v_yo, s.actor, v_chk);
    perform ledger.registrar_rechazo(s.tenant, 'oferta_incumple_descanso', jsonb_build_object('oferta_id', o.id), s.actor);
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'descanso_insuficiente', 'comprobacion', v_chk);
  end if;
  insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por, comprobacion)
  values (s.tenant, o.id, o.sede_id, 'aceptada', v_yo, s.actor, v_chk);
  return jsonb_build_object('estado', 'aceptada', 'comprobacion', v_chk);
end
$$;

create or replace function l4.decidir_oferta(p_oferta uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  o l4.oferta;
  ac l4.oferta_estado;
  v_chk jsonb;
  v_turnos jsonb;
  v_res jsonb;
  v_cuad_otro uuid;
begin
  perform app.exigir_modulo('ofertas_turno');
  -- Aprobar publica una versión nueva del cuadrante: exige también ese módulo (D-087).
  if p_decision = 'aprobada' then
    perform app.exigir_modulo('cuadrantes');
  end if;
  select * into o from l4.oferta x where x.tenant_id = s.tenant and x.id = p_oferta;
  if not found then
    raise exception 'La oferta no existe en el cliente' using errcode = '42501';
  end if;
  perform l4.exigir_sede(s, o.sede_id);
  -- M8 (D-073): se bloquean primero las cabeceras de los cuadrantes afectados, en orden, para que
  -- dos decisiones simultáneas no lean la misma versión y una deshaga la otra al publicar.
  if o.tipo = 'intercambio' then
    select x.cuadrante_id into v_cuad_otro from l4.turno_asignado x
     where x.tenant_id = s.tenant and x.turno_ref = o.turno_contraparte limit 1;
  end if;
  perform 1 from l4.cuadrante c
   where c.tenant_id = s.tenant and c.id in (o.cuadrante_id, v_cuad_otro)
   order by c.id
     for update;
  if p_decision is null or p_decision not in ('aprobada', 'rechazada') then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  select * into ac from l4.oferta_estado e where e.oferta_id = o.id and e.estado = 'aceptada';
  if not found or exists (select 1 from l4.oferta_estado e where e.oferta_id = o.id and e.estado in ('aprobada', 'rechazada')) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'oferta_no_aceptada_o_cerrada');
  end if;
  if l4.es_parte(s, array[o.ofrece, ac.acepta]) then
    return l1.rechazo(s.tenant, 'oferta_autoaprobacion', jsonb_build_object('oferta_id', o.id), s.actor, 'autoaprobacion');
  end if;
  if p_decision = 'aprobada' then
    v_chk := l4.comprobar_oferta(s.tenant, o, ac.acepta);
    if not (v_chk ->> 'ok')::boolean then
      return jsonb_build_object('estado', 'rechazado', 'motivo', coalesce(v_chk ->> 'motivo', 'descanso_insuficiente'),
                                'comprobacion', v_chk);
    end if;
    select jsonb_agg(jsonb_build_object('turno_ref', t.turno_ref,
             'worker_ref', case when t.turno_ref = o.turno_ref then ac.acepta
                                when t.turno_ref = o.turno_contraparte then o.ofrece
                                else t.worker_ref end,
             'inicio', t.inicio, 'fin', t.fin))
      into v_turnos from l4.turnos_vigentes(s.tenant) t where t.cuadrante_id = o.cuadrante_id;
    v_res := l4.publicar_version(s.tenant, o.cuadrante_id, case o.tipo when 'cesion' then 'oferta' else 'intercambio' end,
                                 s.actor, v_turnos);
    -- Si otro cuadrante contiene el turno de la contraparte, también cambia.
    if o.tipo = 'intercambio' and not exists (select 1 from l4.turnos_vigentes(s.tenant) t
                                               where t.cuadrante_id = o.cuadrante_id and t.turno_ref = o.turno_contraparte) then
      select jsonb_agg(jsonb_build_object('turno_ref', t.turno_ref,
               'worker_ref', case when t.turno_ref = o.turno_contraparte then o.ofrece else t.worker_ref end,
               'inicio', t.inicio, 'fin', t.fin))
        into v_turnos from l4.turnos_vigentes(s.tenant) t
       where t.cuadrante_id = (select x.cuadrante_id from l4.turnos_vigentes(s.tenant) x where x.turno_ref = o.turno_contraparte);
      perform l4.publicar_version(s.tenant, (select x.cuadrante_id from l4.turnos_vigentes(s.tenant) x where x.turno_ref = o.turno_contraparte),
                                  'intercambio', s.actor, v_turnos);
    end if;
    -- El borrador sigue al publicado, para que la próxima publicación no deshaga el cambio.
    update l4.celda_borrador b set worker_ref = case when b.id = o.turno_ref then ac.acepta else o.ofrece end
     where b.tenant_id = s.tenant and b.id in (o.turno_ref, o.turno_contraparte);
  end if;
  insert into l4.oferta_estado (tenant_id, oferta_id, sede_id, estado, acepta, por, comprobacion)
  values (s.tenant, o.id, o.sede_id, p_decision, ac.acepta, s.actor, v_chk);
  return jsonb_build_object('estado', p_decision) || coalesce(v_res, '{}'::jsonb);
end
$$;

-- Módulo ausencias

create or replace function l4.asignar_saldo(p_worker_ref uuid, p_categoria text, p_dias numeric) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_pol jsonb;
begin
  perform app.exigir_modulo('ausencias');
  perform dispositivos.exigir_admin(s.tenant);
  w := l1.trabajador(s, p_worker_ref, true);
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  if not coalesce(v_pol -> 'valores' -> 'ausencia_categorias_con_saldo' ? p_categoria, false) then
    return jsonb_build_object('estado', 'rechazado', 'motivo', 'categoria_sin_saldo');
  end if;
  if p_dias is null or p_dias = 0 or abs(p_dias) > 366 then
    raise exception 'Cantidad no válida' using errcode = '22023';
  end if;
  perform l4.apuntar(s.tenant, p_worker_ref, w.sede_id, case when p_dias > 0 then 'devengo' else 'ajuste' end,
                     p_categoria, p_dias, null, s.actor);
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.asignar_saldo', 'l4.saldo:' || p_worker_ref, null,
    jsonb_build_object('categoria', p_categoria, 'dias', p_dias));
  return jsonb_build_object('estado', 'asignado', 'saldo', l4.saldo(s.tenant, p_worker_ref, p_categoria));
end
$$;

create or replace function l4.solicitar_ausencia(p_worker_ref uuid, p_clase text, p_categoria text, p_desde date, p_hasta date,
                                      p_dias numeric default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  w core.trabajador;
  v_pol jsonb;
  v_dias numeric;
  v_id uuid := gen_random_uuid();
  v_avisos jsonb := '[]';
begin
  perform app.exigir_modulo('ausencias');
  w := l1.trabajador(s, p_worker_ref, true);
  if p_clase is null or p_clase not in ('solicitada', 'indisponibilidad', 'registrada') or p_desde is null or p_hasta is null
     or p_hasta < p_desde or p_hasta > p_desde + 366 then
    raise exception 'Ausencia mal formada' using errcode = '22023';
  end if;
  if p_clase = 'registrada' and s.rol <> 'admin_tenant' then
    raise exception 'Solo el administrador registra bajas y ausencias justificadas' using errcode = '42501';
  end if;
  if p_clase in ('solicitada', 'indisponibilidad') and s.rol not in ('operario', 'admin_tenant') and w.user_id is distinct from s.usuario then
    raise exception 'La pide la propia persona o el administrador' using errcode = '42501';
  end if;
  -- M4 (D-073): con fechas pasadas solo registra el administrador, de modo que nadie se reserva a
  -- posteriori un día ya disfrutado sin que lo vea quien administra.
  if p_desde < current_date and s.rol <> 'admin_tenant' then
    return l1.rechazo(s.tenant, 'ausencia_fecha_pasada', jsonb_build_object('worker_ref', p_worker_ref, 'desde', p_desde),
                      s.actor, 'fecha_pasada_requiere_administrador');
  end if;
  -- M5 (D-073): los días de una ausencia solicitada van de medio día al número de días del rango.
  v_dias := coalesce(p_dias, (p_hasta - p_desde + 1)::numeric);
  if p_clase = 'solicitada' and (v_dias < 0.5 or v_dias > (p_hasta - p_desde + 1)) then
    raise exception 'Días no válidos: entre 0,5 y los días del rango' using errcode = '22023';
  end if;
  if p_clase = 'solicitada' then
    v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
    if not coalesce(v_pol -> 'valores' -> 'ausencia_categorias_con_saldo' ? p_categoria, false) then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'categoria_sin_saldo');
    end if;
  end if;
  insert into l4.ausencia (id, tenant_id, worker_ref, sede_id, clase, categoria, desde, hasta, dias, creada_por)
  values (v_id, s.tenant, p_worker_ref, w.sede_id, p_clase,
          case when p_clase = 'indisponibilidad' then 'no_disponible' else p_categoria end,
          p_desde, p_hasta, case when p_clase = 'solicitada' then v_dias else 0 end, s.actor);
  if p_clase <> 'solicitada' then
    insert into l4.ausencia_estado (tenant_id, ausencia_id, sede_id, worker_ref, estado, por)
    values (s.tenant, v_id, w.sede_id, p_worker_ref, 'declarada', s.actor);
    perform l4.apuntar(s.tenant, p_worker_ref, w.sede_id, case p_clase when 'indisponibilidad' then 'indisponibilidad' else 'registro' end,
                       case when p_clase = 'indisponibilidad' then 'no_disponible' else p_categoria end, 0, v_id, s.actor);
  end if;
  v_avisos := l4.choques(s.tenant, v_id);
  return jsonb_build_object('estado', case when p_clase = 'solicitada' then 'solicitada' else 'declarada' end, 'id', v_id,
    'avisos', v_avisos,
    'saldo', case when p_clase = 'solicitada' then l4.saldo(s.tenant, p_worker_ref, p_categoria) end);
end
$$;

create or replace function l4.decidir_ausencia(p_id uuid, p_decision text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a l4.ausencia;
  w core.trabajador;
  v_estado text;
  v_saldo numeric;
  v_avisos jsonb := '[]';
begin
  perform app.exigir_modulo('ausencias');
  select * into a from l4.ausencia x where x.tenant_id = s.tenant and x.id = p_id;
  if not found then
    raise exception 'La ausencia no existe en el cliente' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('aprobada', 'rechazada', 'cancelada') then
    raise exception 'Decisión mal formada' using errcode = '22023';
  end if;
  select e.estado into v_estado from l4.ausencia_estado e where e.ausencia_id = a.id order by e.id desc limit 1;
  if p_decision in ('aprobada', 'rechazada') then
    if s.rol not in ('supervisor', 'admin_tenant') then
      raise exception 'Solo el supervisor o el administrador deciden' using errcode = '42501';
    end if;
    w := l1.trabajador(s, a.worker_ref, true);
    if a.clase <> 'solicitada' or v_estado is not null then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'no_pendiente');
    end if;
    if a.creada_por = s.actor or w.user_id = s.usuario then
      return l1.rechazo(s.tenant, 'ausencia_autoaprobacion', jsonb_build_object('ausencia_id', a.id), s.actor, 'autoaprobacion');
    end if;
    if p_decision = 'aprobada' then
      perform ledger.bloquear_tenant(s.tenant);
      v_saldo := l4.saldo(s.tenant, a.worker_ref, a.categoria);
      if v_saldo < a.dias then
        return jsonb_build_object('estado', 'rechazado', 'motivo', 'saldo_insuficiente', 'saldo', v_saldo);
      end if;
      perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reserva', a.categoria, -a.dias, a.id, s.actor);
    end if;
  else
    w := l1.trabajador(s, a.worker_ref, true);
    if v_estado in ('rechazada', 'cancelada') then
      return jsonb_build_object('estado', 'rechazado', 'motivo', 'ya_cerrada');
    end if;
    -- M4 (D-073): una ausencia ya empezada o disfrutada solo la cancela otra persona, supervisor de
    -- la sede o administrador con segundo factor, porque cancelarla devuelve saldo. Antes de
    -- empezar la cancela la propia persona o el administrador.
    if a.desde <= current_date then
      if w.user_id is not distinct from s.usuario then
        return l1.rechazo(s.tenant, 'ausencia_cancelacion_propia', jsonb_build_object('ausencia_id', a.id), s.actor,
                          'cancelacion_requiere_segunda_persona');
      end if;
      if s.rol not in ('supervisor', 'admin_tenant') then
        raise exception 'Una ausencia ya empezada la cancela el supervisor o el administrador' using errcode = '42501';
      end if;
    elsif not (w.user_id = s.usuario or (s.rol = 'admin_tenant' and s.mfa)) then
      raise exception 'Cancela la propia persona o el administrador' using errcode = '42501';
    end if;
    perform l4.apuntar(s.tenant, a.worker_ref, a.sede_id, 'reversion', a.categoria,
                       case when v_estado = 'aprobada' and a.clase = 'solicitada' then a.dias else 0 end, a.id, s.actor);
  end if;
  insert into l4.ausencia_estado (tenant_id, ausencia_id, sede_id, worker_ref, estado, por)
  values (s.tenant, a.id, a.sede_id, a.worker_ref, p_decision, s.actor);
  if p_decision = 'aprobada' then
    v_avisos := l4.choques(s.tenant, a.id);
  end if;
  perform dispositivos.auditar(s.tenant, s.usuario, 'ausencia.' || p_decision, 'l4.ausencia:' || a.id, null,
    jsonb_build_object('clase', a.clase, 'categoria', a.categoria, 'dias', a.dias));
  return jsonb_build_object('estado', p_decision, 'saldo', l4.saldo(s.tenant, a.worker_ref, a.categoria), 'avisos', v_avisos);
end
$$;

create or replace function l4.registrar_adjunto(p_ausencia uuid, p_huella bytea, p_objeto text) returns uuid
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  a l4.ausencia;
  w core.trabajador;
  v_pol jsonb;
  v_id uuid := gen_random_uuid();
begin
  perform app.exigir_modulo('ausencias');
  select * into a from l4.ausencia x where x.tenant_id = s.tenant and x.id = p_ausencia;
  if not found then
    raise exception 'La ausencia no existe en el cliente' using errcode = '42501';
  end if;
  w := l1.trabajador(s, a.worker_ref, true);
  if not (w.user_id = s.usuario or (s.rol = 'admin_tenant' and s.mfa)) then
    raise exception 'Solo la propia persona o el administrador con segundo factor' using errcode = '42501';
  end if;
  -- M10 (D-073): la referencia va bajo el prefijo del cliente, sin «..», sin «//» ni ruta absoluta.
  if p_huella is null or octet_length(p_huella) <> 32 or coalesce(p_objeto, '') !~ '^[A-Za-z0-9_./-]{1,200}$'
     or left(p_objeto, 37) <> s.tenant::text || '/' or position('..' in p_objeto) > 0 or position('//' in p_objeto) > 0 then
    raise exception 'Adjunto mal formado' using errcode = '22023';
  end if;
  v_pol := l1.politica_vigente(s.tenant, w.sede_id, clock_timestamp());
  insert into l4.ausencia_adjunto (id, tenant_id, ausencia_id, worker_ref, huella, objeto, retener_hasta, subido_por)
  values (v_id, s.tenant, a.id, a.worker_ref, p_huella, p_objeto,
          (a.hasta + make_interval(years => l1.num(v_pol, 'retencion_ausencias_anios')::int))::date, s.actor);
  return v_id;
end
$$;

-- Módulo pases_temporales

create or replace function l1.emitir_pase(p_sede uuid, p_horas int, p_motivo text, p_inicio timestamptz default null,
                               p_worker_ref uuid default null, p_usuario uuid default null) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s l1.sesion := l1.sesion();
  v_inicio timestamptz := coalesce(p_inicio, clock_timestamp());
  v_fin timestamptz;
  w core.trabajador;
  v_id uuid := gen_random_uuid();
  v_hash bytea;
begin
  perform app.exigir_modulo('pases_temporales');
  perform dispositivos.exigir_admin(s.tenant);
  if not exists (select 1 from core.sede x where x.tenant_id = s.tenant and x.id = p_sede) then
    raise exception 'La sede no pertenece al cliente' using errcode = '42501';
  end if;
  if p_horas is null or p_horas < 1 or p_horas > 24 then
    return l1.rechazo(s.tenant, 'pase_rechazado', jsonb_build_object('horas', p_horas), s.actor, 'duracion_no_valida');
  end if;
  if p_motivo is null or p_motivo not in ('suplencia_urgente', 'refuerzo', 'otro') then
    raise exception 'Motivo no válido' using errcode = '22023';
  end if;
  if v_inicio < now() - interval '5 minutes' or v_inicio > now() + interval '7 days' then
    return l1.rechazo(s.tenant, 'pase_rechazado', jsonb_build_object('inicio', v_inicio), s.actor, 'inicio_no_valido');
  end if;
  v_fin := v_inicio + make_interval(hours => p_horas);
  if p_worker_ref is null then
    insert into core.trabajador (tenant_id, user_id, sede_id, estado, caduca_en)
    values (s.tenant, p_usuario, p_sede, 'temporal', v_fin) returning * into w;
  else
    select * into w from core.trabajador t where t.tenant_id = s.tenant and t.worker_ref = p_worker_ref;
    if not found then
      raise exception 'El trabajador no pertenece al cliente' using errcode = '42501';
    end if;
    if w.estado <> 'temporal' then
      return l1.rechazo(s.tenant, 'pase_rechazado', jsonb_build_object('worker_ref', p_worker_ref), s.actor, 'no_es_temporal');
    end if;
  end if;
  v_hash := sha256(convert_to('KANTEN-PASE-V1', 'UTF8') || '\x00'::bytea || ledger.uuid_bytes(s.tenant)
    || ledger.uuid_bytes(v_id) || ledger.uuid_bytes(w.worker_ref) || ledger.uuid_bytes(p_sede)
    || ledger.micros(v_inicio) || ledger.micros(v_fin) || ledger.campo(p_motivo) || ledger.opt_uuid(s.actor));
  insert into l1.pase_temporal (id, tenant_id, trabajador_id, worker_ref, sede_id, inicio, fin, motivo, autorizado_por, hash)
  values (v_id, s.tenant, w.id, w.worker_ref, p_sede, v_inicio, v_fin, p_motivo, s.actor, v_hash);
  if p_worker_ref is not null and (w.caduca_en is null or w.caduca_en < v_fin) then
    update core.trabajador set caduca_en = v_fin where id = w.id;
  end if;
  perform dispositivos.auditar(s.tenant, s.usuario, 'pase.emitir', 'l1.pase_temporal:' || v_id, null,
    jsonb_build_object('worker_ref', w.worker_ref, 'sede_id', p_sede, 'inicio', v_inicio, 'fin', v_fin,
                       'motivo', p_motivo, 'hash', encode(v_hash, 'hex')));
  return jsonb_build_object('estado', 'emitido', 'pase_id', v_id, 'worker_ref', w.worker_ref, 'fin', v_fin,
                            'hash', encode(v_hash, 'hex'));
end
$$;

-- Módulo placas_nfc

create or replace function dispositivos.cambiar_estado_placa(p_placa uuid, p_estado text) returns jsonb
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
  -- Puerta del módulo: solo poner una placa en servicio. Pasarla a reserva, revocarla o
  -- retirarla sigue permitido con el módulo apagado.
  if p_estado = 'activa' then
    perform app.exigir_modulo('placas_nfc');
  end if;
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

create or replace function dispositivos.borde_provision_claves(p_usuario uuid, p_mfa boolean, p_uid bytea,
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
  perform app.exigir_modulo_en(ru.tenant_id, 'placas_nfc');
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

create or replace function dispositivos.borde_provision_confirmar(p_usuario uuid, p_mfa boolean, p_placa uuid, p_sdm text)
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
  perform app.exigir_modulo_en(ru.tenant_id, 'placas_nfc');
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

-- Módulo de política dispositivo_registrado_obligatorio: la vía sin firma lo consulta ahora por la
-- fórmula única (D-087). Copia literal de 20261201000100_dispositivos.sql con ese único cambio.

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
  if app.modulo_activo_en(v_tenant, 'dispositivo_registrado_obligatorio') then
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
-- Operaciones de plataforma: alta de cliente y módulos
-- ---------------------------------------------------------------------------

-- Una referencia de contrato da de alta un solo cliente. Solo inserción; la escribe el alta.
create table plataforma.alta (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  referencia text not null check (length(referencia) between 3 and 200),
  creada_en timestamptz not null default now()
);
-- Sin distinguir mayúsculas: «Contrato-1» y «CONTRATO-1» son el mismo contrato.
create unique index alta_referencia_unica on plataforma.alta (lower(referencia));
create trigger solo_insercion_fila before update or delete on plataforma.alta
  for each row execute function ledger.rechazar_modificacion();
create trigger solo_insercion_vaciado before truncate on plataforma.alta
  for each statement execute function ledger.rechazar_modificacion();
revoke all on plataforma.alta from public, anon, authenticated, service_role;
grant select on plataforma.alta to authenticated;
alter table plataforma.alta enable row level security;
-- La lee el administrador de su propio cliente, y el soporte con sesión abierta.
create policy alta_leer on plataforma.alta for select to authenticated
  using ((app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant') or app.soporte_abierto(tenant_id));

-- Texto de una sola línea que va a quedar guardado: recortado, con un mínimo de caracteres y sin
-- caracteres de control, de formato o de dirección (tabuladores, saltos, U+202E, anchura cero) ni
-- espacios que no sean el espacio corriente. Devuelve el texto recortado o rechaza con 22023.
create function plataforma.texto_limpio(p_texto text, p_min int, p_max int, p_que text) returns text
language plpgsql immutable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v text := btrim(p_texto, ' ');
begin
  if v is null or length(v) < p_min or length(v) > p_max
     or v ~ '[\u0001-\u001F\u007F-\u00A0\u00AD\u061C\u1680\u180E\u2000-\u200F\u2028-\u202F\u205F-\u206F\u3000\uFEFF\uFFF9-\uFFFB]' then
    raise exception '%: texto no válido', p_que using errcode = '22023';
  end if;
  return v;
end
$$;

-- Superadministrador de plataforma con segundo factor, confirmado contra la tabla de roles (el
-- claim dura lo que el token). Devuelve su cuenta.
create function plataforma.exigir_superadmin() returns uuid
language plpgsql stable security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not coalesce(app.current_rol() = 'superadmin', false) or not app.tiene_mfa()
     or app.current_tenant_id() is not null or not app.es_superadmin(v_user) then
    raise exception 'Solo un superadministrador de plataforma con segundo factor' using errcode = '42501';
  end if;
  return v_user;
end
$$;

-- Alta de un cliente en una sola transacción: el cliente, su primer administrador (una cuenta
-- que ya existe y no tiene rol), la aceptación de las condiciones de servicio y sus módulos.
-- p_referencia identifica el contrato o pedido firmado que respalda el alta y la aceptación: la
-- aceptación queda a nombre del administrador del cliente, y la auditoría dice que la anotó la
-- plataforma y con qué referencia. Una referencia da de alta un solo cliente: repetirla, también
-- con otra cuenta o a la vez desde otra sesión, se rechaza con 23505 y no crea nada.
create function plataforma.alta_cliente(p_nombre text, p_admin uuid, p_version_tos text, p_referencia text,
                                        p_modulos text[] default '{}', p_pais text default 'ES') returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_nombre text := plataforma.texto_limpio(p_nombre, 1, 200, 'Nombre de cliente');
  v_tos text := plataforma.texto_limpio(p_version_tos, 1, 50, 'Versión de las condiciones de servicio');
  v_ref text := plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del alta');
  v_tenant uuid;
  v_modulos text[];
  v_fuera text[];
begin
  if p_pais is null or p_pais !~ '^[A-Z]{2}$' then
    raise exception 'País no válido' using errcode = '22023';
  end if;
  if p_admin is null or not exists (select 1 from auth.users u where u.id = p_admin) then
    raise exception 'La cuenta del administrador no existe' using errcode = '22023';
  end if;
  if coalesce(array_ndims(p_modulos), 1) <> 1 or array_position(p_modulos, null) is not null then
    raise exception 'Lista de módulos mal formada' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct m order by m), '{}') into v_modulos from unnest(coalesce(p_modulos, '{}')) m;
  select array_agg(m order by m) into v_fuera from unnest(v_modulos) m
   where not exists (select 1 from core.modulo_catalogo c where c.modulo = m);
  if v_fuera is not null then
    raise exception 'Módulos fuera del catálogo: %', array_to_string(v_fuera, ', ') using errcode = '22023';
  end if;
  if exists (select 1 from plataforma.alta a where lower(a.referencia) = lower(v_ref)) then
    raise exception 'Ya hay un cliente dado de alta con la referencia %', v_ref
      using errcode = '23505', detail = 'referencia_de_alta_repetida';
  end if;
  if exists (select 1 from core.rol_usuario r where r.user_id = p_admin) then
    raise exception 'La cuenta del administrador ya tiene un rol' using errcode = '23505', detail = 'cuenta_con_rol';
  end if;

  insert into core.tenant (nombre, pais) values (v_nombre, p_pais) returning id into v_tenant;
  -- Dos altas simultáneas no se ven entre sí en las comprobaciones de arriba: la segunda espera en
  -- el índice único y recibe aquí el mismo error que si hubiera llegado después.
  begin
    insert into plataforma.alta (tenant_id, referencia) values (v_tenant, v_ref);
  exception when unique_violation then
    raise exception 'Ya hay un cliente dado de alta con la referencia %', v_ref
      using errcode = '23505', detail = 'referencia_de_alta_repetida';
  end;
  perform ledger.registrar_auditoria(v_tenant, ledger.seudonimo_autor(v_tenant, v_actor),
    'plataforma.alta_cliente', 'core.tenant:' || v_tenant, null,
    jsonb_build_object('nombre', v_nombre, 'pais', p_pais,
                       'admin', ledger.seudonimo_autor(v_tenant, p_admin),
                       'tos_version', v_tos, 'tos_anotada_por', 'plataforma',
                       'referencia', v_ref, 'modulos', to_jsonb(v_modulos))::text);
  -- Los disparadores de auditoría de core.rol_usuario y core.modulo_tenant anotan cada fila.
  begin
    insert into core.rol_usuario (user_id, tenant_id, rol) values (p_admin, v_tenant, 'admin_tenant');
  exception when unique_violation then
    raise exception 'La cuenta del administrador ya tiene un rol' using errcode = '23505', detail = 'cuenta_con_rol';
  end;
  insert into core.aceptacion_tos (tenant_id, version, aceptada_por) values (v_tenant, v_tos, p_admin);
  insert into core.modulo_tenant (tenant_id, modulo, activo) select v_tenant, m, true from unnest(v_modulos) m;
  return jsonb_build_object('estado', 'creado', 'tenant_id', v_tenant, 'admin', p_admin,
                            'tos_version', v_tos, 'modulos', to_jsonb(v_modulos));
end
$$;

-- Interna: enciende o apaga un módulo del catálogo para un cliente y lo deja en la auditoría.
-- Una orden que no cambia nada también se anota. Si otra sesión cambió el mismo módulo mientras
-- esta trabajaba con una instantánea anterior (REPEATABLE READ), contesta 40001, que es el error
-- que un cliente de base de datos ya sabe reintentar.
create function plataforma.fijar_modulo(p_tenant uuid, p_modulo text, p_activo boolean, p_referencia text) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_actor uuid := plataforma.exigir_superadmin();
  v_ref text := plataforma.texto_limpio(p_referencia, 3, 200, 'Referencia del cambio');
  v_antes boolean;
begin
  if p_tenant is null then
    raise exception 'Falta el cliente' using errcode = '22023';
  end if;
  if p_modulo is null or not exists (select 1 from core.modulo_catalogo c where c.modulo = p_modulo) then
    raise exception 'Módulo fuera del catálogo: %', coalesce(p_modulo, 'nulo') using errcode = '22023';
  end if;
  -- Serializa con el resto de escrituras del cliente y rechaza un cliente que no existe (23503).
  perform ledger.bloquear_tenant(p_tenant);
  select m.activo into v_antes from core.modulo_tenant m where m.tenant_id = p_tenant and m.modulo = p_modulo;
  if v_antes is null then
    begin
      insert into core.modulo_tenant (tenant_id, modulo, activo) values (p_tenant, p_modulo, p_activo);
    exception when unique_violation then
      raise exception 'Otra sesión cambió ese módulo a la vez; repita la operación'
        using errcode = '40001', detail = 'cambio_concurrente_de_modulo';
    end;
  elsif v_antes <> p_activo then
    update core.modulo_tenant set activo = p_activo where tenant_id = p_tenant and modulo = p_modulo;
  end if;
  perform ledger.registrar_auditoria(p_tenant, ledger.seudonimo_autor(p_tenant, v_actor),
    case when p_activo then 'plataforma.activar_modulo' else 'plataforma.desactivar_modulo' end,
    'core.modulo_tenant:' || p_modulo,
    jsonb_build_object('activo', coalesce(v_antes, false))::text,
    jsonb_build_object('activo', p_activo, 'referencia', v_ref)::text);
  return jsonb_build_object('estado', case when coalesce(v_antes, false) = p_activo then 'sin_cambio'
                                           when p_activo then 'activado' else 'desactivado' end,
                            'tenant_id', p_tenant, 'modulo', p_modulo, 'activo', p_activo);
end
$$;

create function plataforma.activar_modulo(p_tenant uuid, p_modulo text, p_referencia text) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_modulo(p_tenant, p_modulo, true, p_referencia) $$;

create function plataforma.desactivar_modulo(p_tenant uuid, p_modulo text, p_referencia text) returns jsonb
language sql security definer set search_path = pg_catalog, pg_temp
as $$ select plataforma.fijar_modulo(p_tenant, p_modulo, false, p_referencia) $$;

revoke all on all functions in schema plataforma from public, anon, authenticated, service_role;
grant execute on function plataforma.alta_cliente(text, uuid, text, text, text[], text) to authenticated;
grant execute on function plataforma.activar_modulo(uuid, text, text) to authenticated;
grant execute on function plataforma.desactivar_modulo(uuid, text, text) to authenticated;
