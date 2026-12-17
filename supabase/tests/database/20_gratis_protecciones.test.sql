-- Protecciones del plan Gratis (migración 20270106000100): empresas durmientes con aviso previo y reactivación, un identificador
-- fiscal por empresa Gratis activa, límite global de empresas Gratis con lista de espera o prueba, cupo de preguntas al asistente,
-- trabajos periódicos que se saltan a las durmientes, libro de fichajes intacto, medición de tamaño, alertas y panel de plataforma.
-- Todo sintético.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/cobro.sql

create function tests.gp_intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;
grant execute on function tests.gp_intento(text) to public;

-- Alta sintética de una empresa Gratis con su administrador. Como hace la plataforma: tenant, identificador fiscal, alta; el plan
-- inicial lo asigna el disparador diferido al cerrar la transacción (aquí se fuerza con set constraints).
create function tests.gp_empresa(p_n text, p_nif text default null, p_dias_atras int default 0) returns uuid language plpgsql as $$
declare
  v_t uuid := tests.id('gp-' || p_n);
begin
  insert into core.tenant (id, nombre) values (v_t, 'Empresa Gratis ' || p_n);
  if p_nif is not null then
    insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original) values (v_t, 'ES', cobro.normalizar_identificador('ES', p_nif), p_nif);
  end if;
  insert into plataforma.alta (tenant_id, referencia) values (v_t, 'gp-' || p_n);
  set constraints all immediate;
  insert into auth.users (id, email) values (tests.id('gp-admin-' || p_n), 'admin-' || p_n || '@prueba.invalid');
  insert into core.rol_usuario (user_id, tenant_id, rol) values (tests.id('gp-admin-' || p_n), v_t, 'admin_tenant');
  update core.tenant set creado_en = now() - make_interval(days => p_dias_atras) where id = v_t;
  return v_t;
end $$;
create function tests.gp_estado(p_n text) returns text language sql stable as $$
  select plan || '/' || estado_gratis || coalesce('/' || motivo, '') from cobro.plan_tenant where tenant_id = tests.id('gp-' || p_n) $$;
create function tests.gp_t(p_n text) returns uuid language sql immutable as $$ select tests.id('gp-' || p_n) $$;

-- ---------------------------------------------------------------------------------------------
-- 1. Política: datos editables con los valores acordados
-- ---------------------------------------------------------------------------------------------
select is((select count(*) from cobro.politica_gratis), 1::bigint, 'la política del plan Gratis es una sola fila de datos');
select is((select dias_inactividad || '/' || dias_aviso || '/' || limite_empresas || '/' || modo_limite || '/' || prueba_dias || '/' || preguntas_ia_trabajador_mes
                  || '/' || exigir_identificador_fiscal || '/' || alerta_db_pct || '/' || alerta_gratis_pct from cobro.politica_gratis),
  '60/14/200/lista_espera/30/5/true/70/80', 'por defecto: 60 días, aviso 14 días antes, 200 empresas, lista de espera, prueba de 30 días, 5 preguntas por trabajador, alertas 70 % y 80 %');
select alike(tests.gp_intento($$update cobro.politica_gratis set dias_aviso = 60$$), '23514:%', 'el aviso previo no puede ser igual o mayor que la inactividad');
select alike(tests.gp_intento($$insert into cobro.politica_gratis (id) values (false)$$), '23514:%', 'no hay una segunda política');

-- ---------------------------------------------------------------------------------------------
-- 2. Identificador fiscal: normalizado, obligatorio y único entre las empresas Gratis activas
-- ---------------------------------------------------------------------------------------------
select is(cobro.normalizar_identificador('ES', 'b-12.345 674'), 'B12345674', 'el identificador se normaliza: mayúsculas, sin espacios ni signos');
select is(cobro.normalizar_identificador('ES', 'ES B12345674'), 'B12345674', 'y sin el prefijo del país');
select is(cobro.normalizar_identificador('CO', '900.123.456-7'), '9001234567', 'vale para otros países: no se valida contra ningún registro');
select alike(tests.gp_intento($$select cobro.normalizar_identificador('ES', 'ab')$$), '22023:%', 'uno demasiado corto se rechaza');

-- Sin identificador no hay alta (la política lo exige).
select alike(tests.gp_intento($$
  insert into core.tenant (id, nombre) values (tests.id('gp-sinid'), 'Sin identificador');
  insert into plataforma.alta (tenant_id, referencia) values (tests.id('gp-sinid'), 'gp-sinid');
  set constraints all immediate$$), '23514:%identificador fiscal%', 'el alta sin identificador fiscal se rechaza');
select is((select count(*) from core.tenant where id = tests.id('gp-sinid')), 0::bigint, 'y no deja la empresa a medias');

select tests.gp_empresa('u1', 'B11111111');
select is(tests.gp_estado('u1'), 'gratis/activa', 'la primera empresa con ese identificador queda activa en Gratis');
select is((select gratis_activa from cobro.identificador_fiscal where tenant_id = tests.gp_t('u1')), true, 'y su identificador cuenta como Gratis activo');
-- La segunda con el mismo identificador (escrito de otra forma) no entra como Gratis activa.
select tests.gp_empresa('u2', 'b-11.111.111');
select is(tests.gp_estado('u2'), 'gratis/durmiente/identificador_duplicado', 'una segunda empresa Gratis con el mismo identificador queda durmiente, no activa');
select is((select count(*) from cobro.identificador_fiscal where gratis_activa and normalizado = 'B11111111'), 1::bigint, 'solo una empresa Gratis activa por identificador');
-- Otro país con el mismo texto es otro identificador.
select lives_ok($$insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original, gratis_activa) values (tests.gp_t('u2'), 'PT', 'B11111111', 'B11111111', true) on conflict (tenant_id) do update set pais = 'PT', gratis_activa = true$$,
  'el mismo texto en otro país es otro identificador');
update cobro.identificador_fiscal set pais = 'ES', gratis_activa = false where tenant_id = tests.gp_t('u2');
select alike(tests.gp_intento($$update cobro.identificador_fiscal set gratis_activa = true where tenant_id = tests.gp_t('u2')$$), '23505:%', 'el índice único lo impide también a nivel de tabla');
-- La unicidad solo cuenta a las Gratis no archivadas: al pasar a un plan de pago el identificador queda libre.
select ok(cobro.aplicar_plan(tests.gp_t('u1'), 'esencial', '{}', 'prueba', 'plataforma', 'mensual', null) is not null, 'u1 pasa a Esencial');
select is((select gratis_activa from cobro.identificador_fiscal where tenant_id = tests.gp_t('u1')), false, 'su identificador deja de contar');
select tests.gp_empresa('u3', 'B11111111');
select is(tests.gp_estado('u3'), 'gratis/activa', 'y otra empresa Gratis puede usarlo');
-- Vía de la plataforma con segundo factor: api.plataforma_alta_empresa.
insert into auth.users (id, email) values (tests.id('gp-admin-api1'), 'api1@prueba.invalid'), (tests.id('gp-admin-api2'), 'api2@prueba.invalid');
set constraints all deferred;   -- como en una transacción real: el plan se asigna al cerrar el alta
select tests.actuar('admin_tenant', 'a');
select alike(tests.gp_intento($$select api.plataforma_alta_empresa('Empresa API', tests.id('gp-admin-api1'), 'tos-2026-12', 'CONTRATO-API1', 'B22222222')$$), '42501:%', 'un administrador de empresa no da altas');
select tests.actuar('superadmin', 'a');
select is((api.plataforma_alta_empresa('Empresa API 1', tests.id('gp-admin-api1'), 'tos-2026-12', 'CONTRATO-API1', 'ES-B22222222') ->> 'identificador_fiscal'), 'B22222222',
  'la plataforma da el alta con su identificador fiscal');
reset role;
set constraints all immediate;   -- cierra el alta anterior: asigna su plan Gratis
set constraints all deferred;
select tests.actuar('superadmin', 'a');
select alike(tests.gp_intento($$select api.plataforma_alta_empresa('Empresa API 2', tests.id('gp-admin-api2'), 'tos-2026-12', 'CONTRATO-API2', 'b 22222222')$$), '23505:%Ya hay una empresa en el plan Gratis%',
  'y rechaza un identificador que ya tiene otra Gratis activa');
reset role;
select is((select count(*) from core.tenant where nombre = 'Empresa API 2'), 0::bigint, 'sin dejar la segunda empresa a medias');
set constraints all immediate;
select is((select plan || '/' || estado_gratis from cobro.plan_tenant p join core.tenant t on t.id = p.tenant_id where t.nombre = 'Empresa API 1'), 'gratis/activa', 'la empresa del alta por la API nace en Gratis activa');

-- ---------------------------------------------------------------------------------------------
-- 3. Límite global de empresas Gratis: lista de espera o prueba de 30 días
-- ---------------------------------------------------------------------------------------------
select is(cobro.gratis_activas(), (select count(*)::int from cobro.plan_tenant where plan = 'gratis' and estado_gratis in ('activa', 'prueba')), 'las empresas Gratis activas se cuentan en la base de datos');
update cobro.politica_gratis set limite_empresas = cobro.gratis_activas();
select tests.gp_empresa('l1', 'B33333331');
select is(tests.gp_estado('l1'), 'gratis/lista_espera/limite_global', 'con el cupo lleno el alta nueva va a la lista de espera');
select alike(tests.gp_intento(format($$insert into core.trabajador (tenant_id) values (%L)$$, tests.gp_t('l1'))), 'P0001:%lista de espera%', 'en lista de espera no se da de alta a trabajadores, con un mensaje claro');
select alike(tests.gp_intento(format($$insert into core.sede (tenant_id, nombre) values (%L, 'Sede')$$, tests.gp_t('l1'))), 'P0001:%lista de espera%', 'ni se crea un centro');
select is((select count(*) from cobro.plan_tenant where plan = 'gratis' and estado_gratis = 'lista_espera'), 1::bigint, 'hay una empresa en lista de espera');
select is((select gratis_activa from cobro.identificador_fiscal where tenant_id = tests.gp_t('l1')), false, 'y su identificador no bloquea a otras');
update cobro.politica_gratis set modo_limite = 'prueba', prueba_dias = 30;
select tests.gp_empresa('l2', 'B33333332');
select is(tests.gp_estado('l2'), 'gratis/prueba/limite_global', 'en modo prueba, el alta entra en una prueba');
select is((select round(extract(epoch from (prueba_hasta - now())) / 86400)::int from cobro.plan_tenant where tenant_id = tests.gp_t('l2')), 30, 'de 30 días (dato editable)');
select lives_ok(format($$insert into core.trabajador (tenant_id) values (%L)$$, tests.gp_t('l2')), 'durante la prueba usa el plan con sus límites');
-- Caduca la prueba: sin sitio pasa a la lista de espera; con sitio, a activa.
select is((cobro.evaluar_gratis(now() + interval '31 days') ->> 'pruebas_resueltas')::int, 1, 'la evaluación diaria resuelve las pruebas caducadas');
select is(tests.gp_estado('l2'), 'gratis/lista_espera/limite_global', 'sin plazas libres, la prueba caducada pasa a la lista de espera');
-- Se libera sitio (sube el límite) y entra primero la más antigua.
update cobro.politica_gratis set limite_empresas = limite_empresas + 1;
select is((cobro.evaluar_gratis() ->> 'promovidas')::int, 1, 'al haber sitio, se promociona una empresa de la lista de espera');
select is(tests.gp_estado('l1'), 'gratis/activa', 'la más antigua entra primero');
select is(tests.gp_estado('l2'), 'gratis/lista_espera/limite_global', 'y la siguiente espera');
update cobro.politica_gratis set limite_empresas = 200, modo_limite = 'lista_espera';
select is((cobro.evaluar_gratis() ->> 'promovidas')::int, 1, 'con el límite normal, entra la que quedaba');
select is(tests.gp_estado('l2'), 'gratis/activa', 'l2 ya está activa');
select lives_ok(format($$insert into core.trabajador (tenant_id) values (%L)$$, tests.gp_t('l1')), 'y puede dar de alta a trabajadores');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.gp_t('l1') and accion in ('cobro.gratis_alta', 'cobro.gratis_promovida')), 2::bigint, 'el alta y la promoción quedan en la auditoría');

-- ---------------------------------------------------------------------------------------------
-- 4. Durmientes: aviso 14 días antes, paso a durmiente, reactivación y libro intacto
-- ---------------------------------------------------------------------------------------------
select tests.gp_empresa('d1', 'B44444441', 100);   -- sin actividad desde hace 100 días
select tests.gp_empresa('d2', 'B44444442', 50);    -- a 10 días del límite: debe recibir el aviso
select tests.gp_empresa('d3', 'B44444443', 20);    -- activa
select tests.gp_empresa('d4', 'B44444444', 100);   -- con fichajes recientes en el libro
-- Un fichaje reciente de d4 (evento de servidor en el libro) la mantiene activa aunque el alta sea antigua.
insert into core.trabajador (id, tenant_id) values (tests.id('gp-w-d4'), tests.gp_t('d4'));
select ledger.ingerir(tests.gp_t('d4'), (jsonb_build_object('event_id', md5('gp-ev-d4')::uuid, 'origen', 'servidor',
  'worker_ref', (select worker_ref from core.trabajador where id = tests.id('gp-w-d4')), 'event_type', 'correccion', 'schema_version', 1,
  't_wall', now(), 'declared_time_quality', 'anclada', 'declared_metodo', 'servidor', 'declared_g_level', 0))::text, null, null, false, tests.id('gp-admin-d4'));
select is((select count(*) from ledger.evento where tenant_id = tests.gp_t('d4')), 1::bigint, 'd4 tiene un fichaje reciente en el libro');
create temp table gp_libro as
  select (select count(*) from ledger.evento where tenant_id = tests.gp_t('d1')) as eventos_d1,
         (select count(*) from ledger.evento where tenant_id = tests.gp_t('d4')) as eventos_d4,
         (select encode(hash, 'hex') from ledger.evento where tenant_id = tests.gp_t('d4') order by seq desc limit 1) as hash_d4,
         (ledger.verificar_cadena(tests.gp_t('d4')) ->> 'ok') as ok_d4;
select is(cobro.ultima_actividad(tests.gp_t('d4')) >= now() - interval '1 minute', true, 'el último fichaje cuenta como actividad');
select is(cobro.ultima_actividad(tests.gp_t('d1')) <= now() - interval '99 days', true, 'una empresa sin fichajes ni inicios de sesión tiene la actividad de su alta');

select is((cobro.evaluar_gratis() ->> 'durmientes_nuevas')::int, 1, 'la evaluación diaria duerme a la empresa con 100 días sin actividad');
select is(tests.gp_estado('d1'), 'gratis/durmiente/inactividad', 'd1 es durmiente por inactividad');
select is(tests.gp_estado('d2'), 'gratis/activa', 'd2 (50 días) sigue activa');
select is((select count(*) from avisos.cola where tenant_id = tests.gp_t('d2') and plantilla = 'gratis_inactividad' and estado = 'en_cola' and destinatario = 'admin-d2@prueba.invalid'), 1::bigint,
  'pero queda avisada: el aviso al administrador está en la cola (el correo no se envía todavía)');
select isnt((select aviso_inactividad_en from cobro.plan_tenant where tenant_id = tests.gp_t('d2')), null, 'se anota que ya se avisó');
select is((select count(*) from avisos.cola where tenant_id = tests.gp_t('d3') or tenant_id = tests.gp_t('d4')), 0::bigint, 'las empresas con actividad no reciben aviso');
select is(tests.gp_estado('d3'), 'gratis/activa', 'd3 sigue activa');
select is(tests.gp_estado('d4'), 'gratis/activa', 'd4 sigue activa gracias a su fichaje');
select is((cobro.evaluar_gratis() ->> 'avisadas')::int, 0, 'el aviso no se repite en la evaluación siguiente');
select is((select count(*) from avisos.cola where tenant_id = tests.gp_t('d2')), 1::bigint, 'ni se duplica en la cola');
select is((select gratis_activa from cobro.identificador_fiscal where tenant_id = tests.gp_t('d1')), false, 'una durmiente libera su identificador fiscal');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.gp_t('d1') and accion = 'cobro.gratis_durmiente'), 1::bigint, 'el paso a durmiente queda en la auditoría');
-- El libro no se toca nunca.
select is((select count(*) from ledger.evento where tenant_id = tests.gp_t('d4')), (select eventos_d4 from gp_libro), 'el libro de fichajes de d4 no cambia');
select is((select encode(hash, 'hex') from ledger.evento where tenant_id = tests.gp_t('d4') order by seq desc limit 1), (select hash_d4 from gp_libro), 'con el mismo último hash');
select is((ledger.verificar_cadena(tests.gp_t('d4')) ->> 'ok'), (select ok_d4 from gp_libro), 'y la cadena sigue verificando igual');
-- Una durmiente conserva sus datos y su acceso.
select is((select count(*) from core.tenant where id = tests.gp_t('d1')), 1::bigint, 'la empresa durmiente no se borra');
select is((select count(*) from core.rol_usuario where tenant_id = tests.gp_t('d1')), 1::bigint, 'ni sus usuarios');
-- Las que ya tenían aviso o durmientes no cambian de motivo ni se duermen dos veces.
select is((cobro.evaluar_gratis() ->> 'durmientes_nuevas')::int, 0, 'otra evaluación no vuelve a dormir a d1');

-- Reactivación al entrar el administrador (el disparador sobre auth.users).
update auth.users set last_sign_in_at = now() where id = tests.id('gp-admin-d1');
select is(tests.gp_estado('d1'), 'gratis/activa', 'al iniciar sesión su administrador, la empresa durmiente se reactiva');
select is((select gratis_activa from cobro.identificador_fiscal where tenant_id = tests.gp_t('d1')), true, 'y vuelve a ocupar su identificador fiscal');
select is((select count(*) from ledger.auditoria_admin where tenant_id = tests.gp_t('d1') and accion = 'cobro.gratis_reactivada'), 1::bigint, 'la reactivación queda en la auditoría');
select is((select durmiente_desde is null and aviso_inactividad_en is null and reactivada_en is not null from cobro.plan_tenant where tenant_id = tests.gp_t('d1')), true, 'se limpian las marcas de durmiente');
select is((cobro.evaluar_gratis() ->> 'durmientes_nuevas')::int, 0, 'tras reactivarse no se vuelve a dormir enseguida');
-- Si entre tanto otra empresa Gratis activa tomó su identificador, al volver queda durmiente por duplicado en lugar de fallar.
select tests.gp_empresa('d5', 'B44444445', 100);
select is((cobro.evaluar_gratis() ->> 'durmientes_nuevas')::int, 1, 'd5 se duerme');
select tests.gp_empresa('d6', 'B44444445', 0);
select is(tests.gp_estado('d6'), 'gratis/activa', 'otra empresa Gratis toma el identificador de d5 mientras duerme');
select lives_ok($$update auth.users set last_sign_in_at = now() where id = tests.id('gp-admin-d5')$$, 'el inicio de sesión de d5 no falla');
select is(tests.gp_estado('d5'), 'gratis/durmiente/identificador_duplicado', 'y d5 sigue durmiente con el motivo identificador duplicado');
-- Un plan de pago nunca es durmiente.
select ok(cobro.aplicar_plan(tests.gp_t('d5'), 'profesional', '{}', 'prueba', 'plataforma', 'mensual', null) is not null, 'd5 contrata Profesional');
select is(tests.gp_estado('d5'), 'profesional/activa', 'al pagar deja de ser durmiente');
select is(cobro.empresa_activa(tests.gp_t('d5')), true, 'y cuenta como activa para los trabajos periódicos');

-- ---------------------------------------------------------------------------------------------
-- 5. Los trabajos periódicos por empresa se saltan a las durmientes
-- ---------------------------------------------------------------------------------------------
select tests.gp_empresa('p1', 'B55555551');
select tests.gp_empresa('p2', 'B55555552');
insert into core.modulo_tenant (tenant_id, modulo, activo) values
  (tests.gp_t('p1'), 'rondas', true), (tests.gp_t('p2'), 'rondas', true), (tests.gp_t('p1'), 'pausas', true), (tests.gp_t('p2'), 'pausas', true)
  on conflict (tenant_id, modulo) do update set activo = true;
select is((ron.mantenimiento() ->> 'clientes')::int, (select count(*)::int from core.modulo_tenant m where m.modulo = 'rondas' and m.activo and cobro.empresa_activa(m.tenant_id)),
  'rondas: el mantenimiento recorre las empresas activas');
select is((pausas.mantenimiento() ->> 'clientes')::int, (select count(*)::int from core.modulo_tenant m where m.modulo = 'pausas' and m.activo and cobro.empresa_activa(m.tenant_id)),
  'pausas: el mantenimiento recorre las empresas activas');
create temp table gp_antes as select (ron.mantenimiento() ->> 'clientes')::int as ron, (pausas.mantenimiento() ->> 'clientes')::int as pausas;
-- p2 queda durmiente.
update cobro.plan_tenant set estado_gratis = 'durmiente', motivo = 'inactividad', durmiente_desde = now() where tenant_id = tests.gp_t('p2');
select is((ron.mantenimiento() ->> 'clientes')::int, (select ron - 1 from gp_antes), 'rondas se salta a la durmiente');
select is((pausas.mantenimiento() ->> 'clientes')::int, (select pausas - 1 from gp_antes), 'pausas se salta a la durmiente');
-- Series de tareas del equipo: la activa genera tareas y la durmiente no.
insert into equipo.serie (id, tenant_id, titulo, recurrencia, desde, activa) values
  (tests.id('gp-serie-p1'), tests.gp_t('p1'), 'Serie P1', 'diaria', current_date, true),
  (tests.id('gp-serie-p2'), tests.gp_t('p2'), 'Serie P2', 'diaria', current_date, true);
select cmp_ok(equipo.generar_series_todas(), '>', 0, 'equipo: se generan tareas de las series de empresas activas');
select is((select count(*) from equipo.tarea where tenant_id = tests.gp_t('p2')), 0::bigint, 'y ninguna de la empresa durmiente');
select cmp_ok((select count(*) from equipo.tarea where tenant_id = tests.gp_t('p1')), '>', 0::bigint, 'la empresa activa sí las tiene');
update cobro.plan_tenant set estado_gratis = 'activa', motivo = null, durmiente_desde = null where tenant_id = tests.gp_t('p2');
select cmp_ok(equipo.generar_series_todas(), '>', 0, 'al reactivarse, equipo vuelve a generar las series de p2');
select cmp_ok((select count(*) from equipo.tarea where tenant_id = tests.gp_t('p2')), '>', 0::bigint, 'y p2 recupera sus tareas');
update cobro.plan_tenant set estado_gratis = 'durmiente', motivo = 'inactividad', durmiente_desde = now() where tenant_id = tests.gp_t('p2');
-- Nómina: los recordatorios de firma y de documentos solo recorren a las activas.
select is(pg_get_functiondef('nomina.ejecutar_tareas(timestamptz)'::regprocedure) like '%cobro.empresa_activa%', true, 'nómina: el trabajo de recordatorios filtra por empresa activa');
select is((nomina.ejecutar_tareas() ->> 'documentos') is not null, true, 'y sigue devolviendo su resumen');
-- Los trabajos de retención y purga no se saltan a nadie: reducen datos.
select is(pg_get_functiondef('cobro.purgar_fotos_por_plan()'::regprocedure) like '%empresa_activa%', false, 'la purga de fotos del plan Gratis (90 días) alcanza también a las durmientes');
-- Una durmiente sigue pudiendo fichar y consultar: solo se pausa el trabajo periódico.
select lives_ok(format($$insert into core.trabajador (tenant_id) values (%L)$$, tests.gp_t('p2')), 'el acceso de una empresa durmiente sigue abierto');

-- ---------------------------------------------------------------------------------------------
-- 6. Cupo de preguntas al asistente en Gratis: 5 por trabajador y mes
-- ---------------------------------------------------------------------------------------------
select tests.gp_empresa('q1', 'B66666661');
insert into core.trabajador (tenant_id) select tests.gp_t('q1') from generate_series(1, 2);
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'limite')::int, 10, 'con 2 trabajadores el cupo del mes es de 10 preguntas');
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'ok')::boolean, true, 'al principio hay cupo');
insert into asistente.registro (conversacion_id, tenant_id, user_id, rol, pregunta, estado)
  select gen_random_uuid(), tests.gp_t('q1'), tests.id('gp-admin-q1'), 'admin_tenant', 'pregunta ' || n, 'respondida' from generate_series(1, 9) n;
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'usadas')::int, 9, 'se cuentan las preguntas respondidas del mes');
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'ok')::boolean, true, 'con 9 de 10 aún se puede preguntar');
insert into asistente.registro (conversacion_id, tenant_id, user_id, rol, pregunta, estado) values (gen_random_uuid(), tests.gp_t('q1'), tests.id('gp-admin-q1'), 'admin_tenant', 'décima', 'respondida');
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'ok')::boolean, false, 'con 10 de 10 se agota el cupo');
select matches(cobro.cupo_asistente(tests.gp_t('q1')) ->> 'mensaje', 'plan de pago', 'y el mensaje ofrece pasar a un plan de pago');
insert into asistente.registro (conversacion_id, tenant_id, user_id, rol, pregunta, estado, creado_en)
  values (gen_random_uuid(), tests.gp_t('q1'), tests.id('gp-admin-q1'), 'admin_tenant', 'de otro mes', 'respondida', now() - interval '40 days');
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'usadas')::int, 10, 'las preguntas de meses anteriores no cuentan');
insert into asistente.registro (conversacion_id, tenant_id, user_id, rol, pregunta, estado) values (gen_random_uuid(), tests.gp_t('q1'), tests.id('gp-admin-q1'), 'admin_tenant', 'fallida', 'error');
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'usadas')::int, 10, 'ni las que fallaron o se rechazaron');
-- El cupo es de cada empresa.
select tests.gp_empresa('q2', 'B66666662');
select is((cobro.cupo_asistente(tests.gp_t('q2')) ->> 'usadas')::int, 0, 'el cupo de otra empresa Gratis no se ve afectado');
-- Un plan de pago no tiene este cupo.
select is((cobro.cupo_asistente(tests.id('tenant-a')) ->> 'aplica')::boolean, false, 'un plan de pago no tiene el cupo del plan Gratis');
-- El cupo es editable.
update cobro.politica_gratis set preguntas_ia_trabajador_mes = 6;
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'limite')::int, 12, 'el cupo por trabajador es un dato editable (6 por trabajador: 12)');
select is((cobro.cupo_asistente(tests.gp_t('q1')) ->> 'ok')::boolean, true, 'y vuelve a haber hueco');
update cobro.politica_gratis set preguntas_ia_trabajador_mes = 5;
-- Solo la función de borde lo consulta.
select tests.actuar('admin_tenant', 'a');
select alike(tests.gp_intento(format($$select api.asistente_cupo(%L)$$, tests.id('tenant-a'))), '42501:%', 'un administrador de empresa no consulta el cupo por la API');
reset role;
set local role anon;
select alike(tests.gp_intento(format($$select api.asistente_cupo(%L)$$, tests.id('tenant-a'))), '42501:%', 'anon tampoco');
reset role;
grant usage on schema tests to service_role;
grant execute on function tests.gp_t(text) to service_role;
set local role service_role;
select is((api.asistente_cupo(tests.gp_t('q1')) ->> 'aplica')::boolean, true, 'la función de borde (service_role) sí');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 7. Tamaño por empresa, coste estimado y alertas de plataforma
-- ---------------------------------------------------------------------------------------------
select cmp_ok(cobro.medir_tamano(), '>=', (select count(*)::int from core.tenant), 'la medición diaria deja una fila por empresa');
select is((select count(*) from cobro.uso_tenant where dia = current_date and tenant_id = tests.gp_t('q1')), 1::bigint, 'q1 tiene su medición de hoy');
select is((select trabajadores from cobro.uso_tenant where dia = current_date and tenant_id = tests.gp_t('q1')), 2, 'con sus trabajadores activos');
select cmp_ok((select bytes_aprox from cobro.uso_tenant where dia = current_date and tenant_id = tests.gp_t('q1')), '>', 0::bigint, 'y un tamaño aproximado mayor que cero');
select lives_ok($$select cobro.medir_tamano()$$, 'medir dos veces el mismo día no falla');
select is((select count(*) from cobro.uso_tenant where dia = current_date and tenant_id = tests.gp_t('q1')), 1::bigint, 'y no duplica la fila');
-- Alertas configurables.
select is((select count(*) from cobro.alerta_plataforma), 0::bigint, 'sin alertas mientras no se superan los umbrales');
update cobro.politica_gratis set alerta_db_pct = 1, db_incluida_mb = 1;
select is((cobro.evaluar_alertas() ->> 'db_pct')::numeric >= 1, true, 'la base de datos supera el umbral configurado');
select is((select count(*) from cobro.alerta_plataforma where tipo = 'db_tamano' and atendida_en is null), 1::bigint, 'se encola la alerta de tamaño');
select lives_ok($$select cobro.evaluar_alertas()$$, 'evaluar otra vez no falla');
select is((select count(*) from cobro.alerta_plataforma where tipo = 'db_tamano' and atendida_en is null), 1::bigint, 'y no se repite mientras siga abierta');
update cobro.politica_gratis set limite_empresas = greatest(1, cobro.gratis_activas()), alerta_gratis_pct = 80;
select is((cobro.evaluar_alertas() ->> 'gratis_pct')::numeric >= 80, true, 'las empresas Gratis superan el 80 % del límite');
select is((select count(*) from cobro.alerta_plataforma where tipo = 'gratis_limite' and atendida_en is null), 1::bigint, 'se encola la alerta de empresas Gratis');
update cobro.politica_gratis set alerta_db_pct = 70, db_incluida_mb = 8192, limite_empresas = 200;

-- ---------------------------------------------------------------------------------------------
-- 8. Panel y política de plataforma: solo el superadministrador con segundo factor
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a');
select alike(tests.gp_intento($$select api.plataforma_gratis_panel()$$), '42501:%', 'un administrador de empresa no ve el panel de plataforma');
select alike(tests.gp_intento($$select api.plataforma_gratis_politica_guardar('{"limite_empresas": 5}')$$), '42501:%', 'ni cambia la política');
select alike(tests.gp_intento(format($$select api.plataforma_alerta_atender(%L)$$, gen_random_uuid())), '42501:%', 'ni atiende alertas');
select tests.actuar('operario', 'a');
select alike(tests.gp_intento($$select api.plataforma_gratis_panel()$$), '42501:%', 'un operario tampoco');
select tests.actuar('superadmin', 'a', 'aal1');
select alike(tests.gp_intento($$select api.plataforma_gratis_panel()$$), '42501:%', 'ni el superadministrador sin segundo factor');
reset role;
set local role anon;
select alike(tests.gp_intento($$select api.plataforma_gratis_panel()$$), '42501:%', 'anon no ve el panel');
reset role;
create temp table gp_cuentas as select
  (select count(*)::int from cobro.plan_tenant where plan = 'gratis' and estado_gratis = 'durmiente') as durmientes,
  (select count(*)::int from cobro.plan_tenant where plan = 'gratis' and estado_gratis = 'activa') as activas,
  (select count(*)::int from cobro.plan_tenant where plan <> 'gratis') as de_pago;
grant select on gp_cuentas to public;
select tests.actuar('superadmin', 'a');
select is((api.plataforma_gratis_panel() -> 'resumen' ->> 'limite')::int, 200, 'el superadministrador ve el panel con el límite vigente');
select is((api.plataforma_gratis_panel() -> 'resumen' ->> 'durmientes')::int, (select durmientes from gp_cuentas), 'con el recuento de durmientes');
select is((api.plataforma_gratis_panel() -> 'resumen' ->> 'activas')::int, (select activas from gp_cuentas), 'de activas');
select is((api.plataforma_gratis_panel() -> 'resumen' ->> 'de_pago')::int, (select de_pago from gp_cuentas), 'y de empresas de pago');
select is(jsonb_array_length(api.plataforma_gratis_panel() -> 'alertas'), 2, 'lista las dos alertas abiertas');
select is((api.plataforma_gratis_panel() -> 'empresas' -> 0 ? 'coste_estimado_eur_mes'), true, 'cada empresa trae su coste estimado');
select is((api.plataforma_gratis_panel() -> 'empresas' -> 0 ? 'bytes_aprox'), true, 'y su tamaño aproximado');
select is((api.plataforma_gratis_panel() -> 'conversion' -> 0 ? 'convertidas'), true, 'y la conversión de Gratis a pago por mes');
select cmp_ok((select sum((x ->> 'convertidas')::int) from jsonb_array_elements(api.plataforma_gratis_panel() -> 'conversion') x), '>=', 2::bigint, 'con las conversiones de u1 y d5');
select is(api.plataforma_alerta_atender((api.plataforma_gratis_panel() -> 'alertas' -> 0 ->> 'id')::uuid), true, 'se atiende una alerta');
select is(jsonb_array_length(api.plataforma_gratis_panel() -> 'alertas'), 1, 'y deja de salir como abierta');
select is((api.plataforma_gratis_politica_guardar('{"limite_empresas": 150, "dias_inactividad": 90, "dias_aviso": 20, "modo_limite": "prueba"}') ->> 'limite_empresas')::int, 150, 'la política se edita como datos');
reset role;
select is((select dias_inactividad || '/' || dias_aviso || '/' || modo_limite from cobro.politica_gratis), '90/20/prueba', 'con sus nuevos valores');
select tests.actuar('superadmin', 'a');
select alike(tests.gp_intento($$select api.plataforma_gratis_politica_guardar('{"dias_aviso": 95}')$$), '23514:%', 'y se rechazan valores incoherentes');
reset role;
update cobro.politica_gratis set limite_empresas = 200, dias_inactividad = 60, dias_aviso = 14, modo_limite = 'lista_espera';

-- ---------------------------------------------------------------------------------------------
-- 9. Aislamiento entre empresas de lo nuevo
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a');
select alike(tests.gp_intento($$select * from cobro.politica_gratis$$), '42501:%', 'un administrador no lee la política del plan Gratis');
select alike(tests.gp_intento($$select * from cobro.alerta_plataforma$$), '42501:%', 'ni las alertas de plataforma');
select is((select count(*) from cobro.identificador_fiscal where tenant_id <> tests.id('tenant-a')), 0::bigint, 'ni los identificadores fiscales de otras empresas');
select is((select count(*) from cobro.plan_historial where tenant_id <> tests.id('tenant-a')), 0::bigint, 'ni su historial de planes');
select is((select count(*) from cobro.uso_tenant where tenant_id <> tests.id('tenant-a')), 0::bigint, 'ni su uso de espacio');
select tests.actuar('admin_tenant', 'b');
select is((select count(*) from cobro.uso_tenant where tenant_id <> tests.id('tenant-b')), 0::bigint, 'B no ve el uso de espacio de otras empresas');
select is((select count(*) from cobro.uso_tenant), 1::bigint, 'solo el suyo');
select tests.actuar('operario', 'a');
select is((select count(*) from cobro.identificador_fiscal) + (select count(*) from cobro.plan_historial) + (select count(*) from cobro.uso_tenant), 0::bigint, 'un operario no ve nada de esto');
select tests.sin_sesion();
select is((select count(*) from cobro.identificador_fiscal) + (select count(*) from cobro.plan_historial) + (select count(*) from cobro.uso_tenant), 0::bigint, 'sin claims, nada');
select alike(tests.gp_intento($$insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original) values (gen_random_uuid(), 'ES', 'B99999999', 'B99999999')$$), '42501:%', 'una empresa no escribe identificadores fiscales');
select alike(tests.gp_intento($$update cobro.politica_gratis set limite_empresas = 0$$), '42501:%', 'ni cambia la política');
reset role;
set local role anon;
select alike(tests.gp_intento($$select * from cobro.politica_gratis$$), '42501:%', 'anon no lee la política');
select alike(tests.gp_intento($$select * from cobro.alerta_plataforma$$), '42501:%', 'ni las alertas');
reset role;
-- El administrador de A ve su propio identificador y el historial de su empresa.
insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original) values (tests.id('tenant-a'), 'ES', 'A00000001', 'A00000001'), (tests.id('tenant-b'), 'ES', 'A00000002', 'A00000002');
insert into cobro.plan_historial (tenant_id, desde, hasta, fuente) values (tests.id('tenant-a'), null, 'gratis', 'prueba'), (tests.id('tenant-b'), null, 'gratis', 'prueba');
select tests.actuar('admin_tenant', 'a');
select is((select string_agg(normalizado, ',') from cobro.identificador_fiscal), 'A00000001', 'el administrador de A ve solo su identificador fiscal');
select is((select count(*) from cobro.plan_historial), 1::bigint, 'y solo su historial');
select tests.actuar('admin_tenant', 'b');
select is((select string_agg(normalizado, ',') from cobro.identificador_fiscal), 'A00000002', 'el de B, el suyo');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 10. Lo que ve la pantalla de facturación
-- ---------------------------------------------------------------------------------------------
select is((cobro.borde_estado(tests.id('gp-admin-q1')) ->> 'estado_gratis'), 'activa', 'el estado del plan Gratis llega a la pantalla de facturación');
select is((cobro.borde_estado(tests.id('gp-admin-q1')) -> 'cupo_asistente' ->> 'limite')::int, 10, 'con el cupo del asistente');
select is((cobro.borde_estado(tests.id('gp-admin-q1')) ->> 'dias_inactividad')::int, 60, 'y los días de inactividad de la política');
select is((cobro.borde_estado(tests.id('gp-admin-p2')) ->> 'estado_gratis'), 'durmiente', 'una durmiente lo sabe');
select is((cobro.borde_estado(tests.id('user-admin_tenant-a')) ->> 'estado_gratis'), null, 'un plan de pago no tiene estado Gratis');
select is((cobro.borde_estado(tests.id('gp-admin-l1')) ->> 'plan'), 'gratis', 'y una empresa Gratis ve su plan');

select * from finish();
rollback;
