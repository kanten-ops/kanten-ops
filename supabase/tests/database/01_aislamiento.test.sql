-- L1-S-14 a S-18 y S-29: aislamiento entre clientes en todas las tablas, con los cinco roles.
-- La matriz recorre cada tabla de core con cada rol, de A hacia B y de B hacia A:
--   lectura cruzada, update cruzado, delete cruzado e insert forjado con el tenant del otro.
begin;
select no_plan();
\ir fixtures/nucleo.sql

-- Inserción forjada por tabla, con el tenant del otro cliente. Debe fallar siempre por 42501
-- (política de RLS o falta de privilegio). Cualquier otro error indica una prueba mal armada.
create function tests.forjar(p_tabla text, p_otro uuid) returns text
language plpgsql as $$
declare
  v_sql text;
begin
  v_sql := case p_tabla
    when 'tenant' then format($f$insert into core.tenant (nombre) values ('forjado %s')$f$, p_otro)
    when 'sede' then format($f$insert into core.sede (tenant_id, nombre) values (%L, 'forjada')$f$, p_otro)
    when 'zona' then format($f$insert into core.zona (tenant_id, sede_id, nombre)
        values (%L, (select id from core.sede where tenant_id = %L limit 1), 'forjada')$f$, p_otro, p_otro)
    when 'trabajador' then format($f$insert into core.trabajador (tenant_id) values (%L)$f$, p_otro)
    when 'trabajador_pii' then format($f$insert into core.trabajador_pii (trabajador_id, tenant_id)
        values (%L, %L)$f$, tests.id('tr-libre-' || p_otro), p_otro)
    when 'rol_usuario' then format($f$insert into core.rol_usuario (user_id, tenant_id, rol)
        values (%L, %L, 'operario')$f$, tests.id('user-huerfano'), p_otro)
    when 'modulo_tenant' then format($f$insert into core.modulo_tenant (tenant_id, modulo) values (%L, 'forjado')$f$, p_otro)
    when 'aceptacion_tos' then format($f$insert into core.aceptacion_tos (tenant_id, version, aceptada_por)
        values (%L, 'forjada', %L)$f$, p_otro, auth.uid())
    when 'sesion_soporte' then format($f$insert into core.sesion_soporte
        (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
        values (%L, %L, 'T-999', 'Motivo forjado para la prueba', %L, now() + interval '1 hour')$f$,
        p_otro, tests.id('user-superadmin'), auth.uid())
    when 'sesion_soporte_cierre' then format($f$insert into core.sesion_soporte_cierre
        (sesion_id, tenant_id, cerrada_por) values (%L, %L, %L)$f$,
        tests.id('sesion-b-vieja'), p_otro, auth.uid())
    when 'registro_seguridad' then format($f$insert into core.registro_seguridad (tenant_id, tipo)
        values (%L, 'forjado')$f$, p_otro)
  end;
  execute v_sql;
  return 'el insert forjado fue aceptado';
exception when others then
  if sqlstate = '42501' then return ''; end if;
  return format('error inesperado %s: %s', sqlstate, sqlerrm);
end $$;
grant execute on function tests.forjar(text, uuid) to authenticated;

-- Lectura, update y delete contra las filas del otro cliente. Devuelve vacío si no se toca nada.
create function tests.cruzado(p_tabla text, p_otro uuid) returns text
language plpgsql as $$
declare
  v_col text := case p_tabla when 'tenant' then 'id' else 'tenant_id' end;
  -- Decisión de diseño: el agente de soporte ve sus propias sesiones, incluso de otro cliente,
  -- porque necesita saber cuáles tiene abiertas. Solo ve su registro de autorización, no datos.
  v_extra text := case when p_tabla = 'sesion_soporte' then ' and agente is distinct from auth.uid()' else '' end;
  v_n bigint;
  v_msg text := '';
begin
  execute format('select count(*) from core.%I where %I = $1%s', p_tabla, v_col, v_extra) into v_n using p_otro;
  if v_n <> 0 then v_msg := v_msg || format('lee %s filas ajenas; ', v_n); end if;
  begin
    execute format('update core.%I set %I = %I where %I = $1', p_tabla, v_col, v_col, v_col) using p_otro;
    get diagnostics v_n = row_count;
    if v_n <> 0 then v_msg := v_msg || format('actualiza %s filas ajenas; ', v_n); end if;
  exception when others then
    if sqlstate not in ('42501') then v_msg := v_msg || format('update: error %s %s; ', sqlstate, sqlerrm); end if;
  end;
  begin
    execute format('delete from core.%I where %I = $1', p_tabla, v_col) using p_otro;
    get diagnostics v_n = row_count;
    if v_n <> 0 then v_msg := v_msg || format('borra %s filas ajenas; ', v_n); end if;
  exception when others then
    if sqlstate not in ('42501') then v_msg := v_msg || format('delete: error %s %s; ', sqlstate, sqlerrm); end if;
  end;
  return v_msg;
end $$;
grant execute on function tests.cruzado(text, uuid) to authenticated;

create function tests.matriz() returns setof text
language plpgsql as $$
declare
  v_rol text;
  v_propio text;
  v_ajeno text;
  v_t text;
begin
  foreach v_propio in array array['a', 'b'] loop
    v_ajeno := case v_propio when 'a' then 'b' else 'a' end;
    foreach v_rol in array array['operario', 'supervisor', 'dispatcher', 'admin_tenant', 'superadmin'] loop
      perform tests.actuar(v_rol, v_propio);
      foreach v_t in array tests.tablas() loop
        return next is(tests.cruzado(v_t, tests.id('tenant-' || v_ajeno)), '',
          format('%s (%s) no toca core.%s del cliente %s', v_rol, upper(v_propio), v_t, upper(v_ajeno)));
        return next is(tests.forjar(v_t, tests.id('tenant-' || v_ajeno)), '',
          format('%s (%s) no inserta en core.%s con el tenant de %s', v_rol, upper(v_propio), v_t, upper(v_ajeno)));
      end loop;
    end loop;
  end loop;
  reset role;
end $$;

select * from tests.matriz();

-- Sin claim y con claim caducado no se ve nada.
select tests.sin_sesion();
select is((select count(*) from core.sede), 0::bigint, 'sin claim no se lee core.sede');
select is((select count(*) from core.trabajador), 0::bigint, 'sin claim no se lee core.trabajador');
select tests.actuar('admin_tenant', 'a', 'aal2', extract(epoch from now())::bigint - 60);
select is((select count(*) from core.sede), 0::bigint, 'con claim caducado no se lee core.sede');
select is((select count(*) from core.trabajador_pii), 0::bigint, 'con claim caducado no se leen datos personales');

-- Un identificador de cliente que no es un UUID válido se trata como ausente.
select tests.actuar('admin_tenant', 'a');
select set_config('request.jwt.claims',
  (auth.jwt() || '{"kanten_tenant_id": "no-es-un-uuid"}'::jsonb)::text, true);
select is(app.current_tenant_id(), null::uuid, 'un tenant_id mal formado no se acepta');

-- Alcance dentro del propio cliente.
select tests.actuar('operario', 'a');
select is((select count(*) from core.sede), 1::bigint, 'operario ve solo su sede');
select is((select count(*) from core.trabajador), 1::bigint, 'operario ve solo su ficha');
select is((select count(*) from core.trabajador_pii), 1::bigint, 'operario ve solo sus datos personales');
select is((select count(*) from core.rol_usuario), 1::bigint, 'operario ve solo su propio rol');
select is((select count(*) from core.aceptacion_tos), 0::bigint, 'operario no ve las aceptaciones de condiciones');

select tests.actuar('supervisor', 'a');
select is((select count(*) from core.sede), 1::bigint, 'supervisor ve solo las sedes de su ámbito');
select is((select count(*) from core.trabajador), 2::bigint, 'supervisor ve los trabajadores de su ámbito');
select is((select count(*) from core.trabajador_pii), 0::bigint, 'supervisor no ve datos personales');

select tests.actuar('dispatcher', 'a');
select is((select count(*) from core.sede), 2::bigint, 'dispatcher ve todas las sedes del cliente');
select is((select count(*) from core.trabajador), 3::bigint, 'dispatcher ve todos los trabajadores del cliente');
select is((select count(*) from core.trabajador_pii), 0::bigint, 'dispatcher no ve datos personales');
select is((select count(*) from core.rol_usuario), 1::bigint, 'dispatcher ve solo su propio rol');

select tests.actuar('admin_tenant', 'a');
select is((select count(*) from core.trabajador_pii), 2::bigint, 'administrador con segundo factor ve los datos personales del cliente');
select is((select count(*) from core.rol_usuario), 4::bigint, 'administrador ve los roles de su cliente');
select is((select count(*) from core.aceptacion_tos), 1::bigint, 'administrador ve las aceptaciones de su cliente');

-- Segundo factor: sin aal2 el administrador lee pero no escribe ni ve datos personales.
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*) from core.sede), 2::bigint, 'administrador sin segundo factor sigue leyendo sedes');
select is((select count(*) from core.trabajador_pii), 0::bigint, 'administrador sin segundo factor no ve datos personales');
select throws_ok($$insert into core.sede (tenant_id, nombre) values (tests.id('tenant-a'), 'sin mfa')$$,
  '42501', null, 'administrador sin segundo factor no puede crear sedes');

select tests.actuar('admin_tenant', 'a');
select lives_ok($$insert into core.sede (tenant_id, nombre) values (tests.id('tenant-a'), 'con mfa')$$,
  'administrador con segundo factor crea sedes en su cliente');
select throws_ok($$insert into core.rol_usuario (user_id, tenant_id, rol)
  values (tests.id('user-huerfano'), tests.id('tenant-a'), 'superadmin')$$, '42501', null,
  'un administrador no crea superadministradores');
select throws_ok($$delete from core.aceptacion_tos$$, '42501', null,
  'las aceptaciones de condiciones no se borran ni por el administrador');

-- Los demás roles no escriben datos de configuración de su propio cliente.
select tests.actuar('supervisor', 'a');
select throws_ok($$insert into core.sede (tenant_id, nombre) values (tests.id('tenant-a'), 'intrusa')$$,
  '42501', null, 'el supervisor no crea sedes');
select tests.actuar('dispatcher', 'a');
select throws_ok($$insert into core.trabajador (tenant_id) values (tests.id('tenant-a'))$$,
  '42501', null, 'el dispatcher no crea trabajadores');
select tests.actuar('operario', 'a');
select throws_ok($$insert into core.modulo_tenant (tenant_id, modulo) values (tests.id('tenant-a'), 'x')$$,
  '42501', null, 'el operario no activa módulos');

-- Hallazgos de la revisión independiente (25-11-2026).
select tests.actuar('admin_tenant', 'a');
select throws_ok($$insert into core.sesion_soporte_cierre (sesion_id, tenant_id, cerrada_por)
  values (tests.id('sesion-b-vieja'), tests.id('tenant-a'), auth.uid())$$, '23503', null,
  'un administrador no cierra la sesión de soporte de otro cliente');
select throws_ok($$update core.modulo_tenant set activo = true$$, '42501', null,
  'el administrador no activa módulos por sí mismo');
select throws_ok($$insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'ia', true)$$,
  '42501', null, 'el administrador no da de alta módulos');
select throws_ok($$update core.trabajador set user_id = tests.id('user-operario-b') where id = tests.id('tr-a2')$$,
  '23514', null, 'un trabajador no se enlaza con un usuario de otro cliente');
select throws_ok($$select app.es_superadmin(tests.id('user-superadmin'))$$, '42501', null,
  'la API no ejecuta es_superadmin directamente');
select lives_ok($$insert into core.aceptacion_tos (tenant_id, version, aceptada_por, aceptada_en)
  values (tests.id('tenant-a'), 'v9', auth.uid(), '2000-01-01')$$, 'alta de aceptación con fecha forjada');
select ok((select aceptada_en > now() - interval '1 minute' from core.aceptacion_tos where version = 'v9'),
  'la fecha de aceptación la fija el servidor');
-- exp mal formado falla cerrado.
select tests.actuar('admin_tenant', 'a', 'aal2', 1);
select set_config('request.jwt.claims', (auth.jwt() || '{"exp": "1000.5"}'::jsonb)::text, true);
select is((select count(*) from core.sede), 0::bigint, 'un exp no entero se trata como caducado');
select set_config('request.jwt.claims', (auth.jwt() || '{"exp": "99999999999999999999"}'::jsonb)::text, true);
select is((select count(*) from core.sede), 0::bigint, 'un exp desmesurado se trata como caducado');
reset role;

-- Superadministrador: sin sesión de soporte no lee datos de negocio de ningún cliente.
select tests.actuar('superadmin', 'a');
select is((select count(*) from core.sede), 0::bigint, 'superadmin sin sesión no lee sedes');
select is((select count(*) from core.trabajador), 0::bigint, 'superadmin sin sesión no lee trabajadores');
select is((select count(*) from core.tenant), 0::bigint, 'superadmin sin sesión no lee clientes');
select throws_ok($$insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
  values (tests.id('tenant-b'), tests.id('user-superadmin'), 'T-1', 'Intento de abrirse una sesión sin permiso',
          tests.id('user-superadmin'), now() + interval '1 hour')$$, '42501', null,
  'el superadmin no se abre sesiones de soporte a sí mismo');

-- El administrador del cliente B abre una sesión de soporte con motivo y consentimiento.
select tests.actuar('admin_tenant', 'b');
select throws_ok($$insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
  values (tests.id('tenant-b'), tests.id('user-operario-b'), 'T-2', 'Agente que no es superadministrador',
          auth.uid(), now() + interval '1 hour')$$, '42501', null,
  'solo un superadministrador puede ser agente de una sesión de soporte');
select throws_ok($$insert into core.sesion_soporte (tenant_id, agente, ticket, motivo, consentimiento_por, fin)
  values (tests.id('tenant-b'), tests.id('user-superadmin'), 'T-3', 'Sesión demasiado larga para la política',
          auth.uid(), now() + interval '9 hours')$$, '23514', null,
  'una sesión de soporte no dura más de 8 horas');
select lives_ok($$insert into core.sesion_soporte (id, tenant_id, agente, ticket, motivo, consentimiento_por, fin)
  values (tests.id('sesion-b-nueva'), tests.id('tenant-b'), tests.id('user-superadmin'), 'T-4',
          'Revisar una incidencia de sincronización', auth.uid(), now() + interval '1 hour')$$,
  'el administrador abre una sesión de soporte con motivo y consentimiento');

select tests.actuar('superadmin', 'a');
select is((select count(*) from core.sede), 1::bigint, 'con sesión abierta el superadmin lee las sedes de B');
select is((select count(*) from core.trabajador), 2::bigint, 'con sesión abierta el superadmin lee los trabajadores de B');
select is((select count(*) from core.trabajador_pii), 0::bigint, 'ni con sesión abierta el superadmin lee datos personales');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-a')), 0::bigint,
  'la sesión de B no da acceso a A');
select throws_ok($$insert into core.sede (tenant_id, nombre) values (tests.id('tenant-b'), 'escritura de soporte')$$,
  '42501', null, 'la sesión de soporte es solo de lectura');

-- Cierre anticipado por el cliente: el acceso termina al instante.
select tests.actuar('admin_tenant', 'b');
select lives_ok($$insert into core.sesion_soporte_cierre (sesion_id, tenant_id, cerrada_por)
  values (tests.id('sesion-b-nueva'), tests.id('tenant-b'), auth.uid())$$,
  'el administrador cierra la sesión de soporte antes de tiempo');
select tests.actuar('superadmin', 'a');
select is((select count(*) from core.sede), 0::bigint, 'cerrada la sesión el superadmin vuelve a no ver nada');

-- Solo inserción: ni el propietario modifica, borra ni vacía estas tablas.
reset role;
select throws_ok($$update core.aceptacion_tos set version = 'x'$$, '42501', null, 'aceptacion_tos rechaza update');
select throws_ok($$delete from core.aceptacion_tos$$, '42501', null, 'aceptacion_tos rechaza delete');
select throws_ok($$truncate core.aceptacion_tos$$, '42501', null, 'aceptacion_tos rechaza truncate');
select throws_ok($$update core.sesion_soporte set ticket = 'x'$$, '42501', null, 'sesion_soporte rechaza update');
select throws_ok($$delete from core.sesion_soporte$$, '42501', null, 'sesion_soporte rechaza delete');
select throws_ok($$truncate core.sesion_soporte cascade$$, '42501', null, 'sesion_soporte rechaza truncate');
select throws_ok($$update core.sesion_soporte_cierre set cerrada_por = cerrada_por$$, '42501', null, 'cierre rechaza update');
select throws_ok($$delete from core.sesion_soporte_cierre$$, '42501', null, 'cierre rechaza delete');

-- Integridad entre clientes aunque se escriba con privilegios altos.
select throws_ok($$insert into core.zona (tenant_id, sede_id, nombre)
  values (tests.id('tenant-a'), tests.id('sede-b1'), 'cruzada')$$, '23503', null,
  'una zona no puede colgar de la sede de otro cliente');
select throws_ok($$insert into core.trabajador_pii (trabajador_id, tenant_id)
  values (tests.id('tr-a3'), tests.id('tenant-b'))$$, '23503', null,
  'los datos personales no pueden apuntar a un trabajador de otro cliente');
select throws_ok($$insert into core.rol_usuario (user_id, tenant_id, rol, sedes)
  values (tests.id('user-huerfano'), tests.id('tenant-a'), 'supervisor', array[tests.id('sede-b1')])$$,
  '23514', null, 'el ámbito de un usuario no puede incluir sedes de otro cliente');
select throws_ok($$insert into core.rol_usuario (user_id, tenant_id, rol)
  values (tests.id('user-huerfano'), null, 'operario')$$, '23514', null,
  'solo el superadministrador carece de cliente');

-- Claves de trabajador: ningún rol de la API llega al esquema secure.
select tests.actuar('admin_tenant', 'a');
select throws_ok($$select * from secure.clave_trabajador$$, '42501', null, 'el administrador no lee secure.clave_trabajador');
select tests.actuar('superadmin', 'a');
select throws_ok($$select * from secure.clave_trabajador$$, '42501', null, 'el superadmin no lee secure.clave_trabajador');
reset role;
set local role anon;
select throws_ok($$select * from core.sede$$, '42501', null, 'el rol anónimo no lee core.sede');
select throws_ok($$select app.current_tenant_id()$$, '42501', null, 'el rol anónimo no ejecuta funciones de app');
reset role;

-- Instantes de la sesión fijados por el servidor (al final: esta sesión queda abierta sobre A).
select tests.actuar('admin_tenant', 'a');
select lives_ok($$insert into core.sesion_soporte (id, tenant_id, agente, ticket, motivo, consentimiento_por, inicio, consentimiento_en, fin)
  values (tests.id('sesion-a-futura'), tests.id('tenant-a'), tests.id('user-superadmin'), 'T-8',
          'Intento de sesión con fechas forjadas', auth.uid(), now() + interval '1 year', '2000-01-01', now() + interval '1 hour')$$,
  'alta de sesión con fechas forjadas');
select ok((select inicio <= now() and consentimiento_en > now() - interval '1 minute'
             from core.sesion_soporte where id = tests.id('sesion-a-futura')),
  'inicio y consentimiento de la sesión los fija el servidor');

reset role;

select * from finish();
rollback;
