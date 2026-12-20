-- Precio por trabajador y plan (migración 20270105000100): datos versionados por mercado, equivalencia plan a
-- módulos, límites del plan Gratis impuestos en la base de datos (5 trabajadores activos y 1 centro), prepago
-- trienal con tope, cola de asientos, búsqueda externa por plan, retención de fotos del plan Gratis, plan inicial
-- de las altas y aislamiento entre empresas. Todo sintético.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/cobro.sql

create function tests.pp_intento(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ': ' || sqlerrm;
end $$;
create function tests.pp_evento(p jsonb) returns jsonb language plpgsql as $$
declare r jsonb;
begin
  reset role;
  set local role ops_cobro;
  select cobro.aplicar_evento(p) into r;
  reset role;
  return r;
end $$;
grant usage on schema tests to ops_cobro;

-- ---------------------------------------------------------------------------------------------
-- 1. Datos: mercados, planes, precios y modalidades
-- ---------------------------------------------------------------------------------------------
select is((select count(*) from cobro.mercado), 4::bigint, 'hay cuatro mercados: España y Europa, Colombia, México y Estados Unidos');
select is((select moneda || '/' || impuesto_tratamiento || '/' || estado from cobro.mercado where id = 'es_europa'), 'eur/excluido/activo', 'España y Europa: euros, sin IVA, activo');
select is((select string_agg(id || ':' || moneda, ',' order by id) from cobro.mercado where estado = 'sin_precios'), 'colombia:cop,estados_unidos:usd,mexico:mxn',
  'los otros tres existen sin precios, con su moneda');
select is((select count(*) from cobro.lista_precios where mercado <> 'es_europa'), 0::bigint, 'no se inventan precios de otros mercados');
select is((select count(*) from cobro.lista_precios where mercado = 'es_europa' and estado = 'vigente'), 1::bigint, 'España y Europa tiene una lista vigente');
select is((select entidad_vendedora is null from cobro.mercado where id = 'mexico'), true, 'la entidad vendedora de México queda sin fijar (estudio pendiente)');
select is((select string_agg(id, ',' order by orden) from cobro.plan), 'gratis,esencial,profesional,completo', 'cuatro planes en orden');
select is((select string_agg(referencia || '=' || importe_centimos, ',' order by importe_centimos) from cobro.precio where concepto = 'trabajador_mes'),
  'esencial=149,profesional=320,completo=520', 'precios por trabajador y mes: 1,49 €, 3,20 € y 5,20 €');
select is((select string_agg(referencia || '=' || importe_centimos, ',' order by referencia) from cobro.precio where concepto = 'minimo_mes'),
  'completo=2900,esencial=1500,profesional=2900', 'facturación mínima: 15 € en Esencial y 29 € en Profesional y Completo');
select is((select string_agg(referencia || '=' || importe_centimos, ',' order by referencia) from cobro.precio where concepto = 'complemento_mes'),
  'api_webhooks=1900,conector_gestoria=900,firma_avanzada=900', 'complementos: 19 €, 9 € y 9 €');
select is((select string_agg(concepto || ':' || referencia || '=' || importe_centimos, ',' order by concepto, referencia) from cobro.precio where concepto like 'instalacion%'),
  'instalacion_base:completa=39900,instalacion_base:guiada=14900,instalacion_extra:guiada=200', 'instalación: guiada 149 € (+2 € por adicional) y completa 399 €');
select is((select string_agg(id || ':' || meses_cubiertos || '/' || meses_pagados || '/' || permanencia_meses, ',' order by meses_cubiertos) from cobro.modalidad),
  'mensual:1/1/0,anual:12/10/0,trienal:36/27/0', 'modalidades (D-119): mensual sin permanencia, anual 10 por 12, trienal 27 por 36');
select is((select 36 * (1 - descuento_pct / 100) = meses_pagados from cobro.modalidad where id = 'trienal'), true, 'el 25 % de la trienal cuadra con los meses pagados');
select is((select string_agg(plan || ':' || permanencia_meses, ',' order by plan) from cobro.modalidad_plan where modalidad = 'mensual'), 'completo:0,esencial:0,profesional:0',
  'la mensual existe en los tres planes y ninguno tiene permanencia (D-119)');
select is((select sum(permanencia_meses) from cobro.modalidad_plan), 0::bigint, 'ninguna modalidad de la suscripción tiene permanencia (D-119): para reactivarla hay que cambiar esta prueba a propósito');
select is((select sum(permanencia_meses) from cobro.modalidad), 0::bigint, 'la columna obsoleta de modalidad tampoco la contradice');
select is((select count(*) from cobro.suscripcion where permanencia_hasta is not null), 0::bigint, 'ninguna suscripción guarda una fecha de permanencia');
select is((select descripcion !~* 'contrato m[ií]nimo|permanencia de [0-9]' from cobro.modalidad where id = 'mensual'), true, 'y el texto de la modalidad mensual no habla de contrato mínimo');
select is((select string_agg(modalidad || ':' || paquete, ',' order by modalidad, paquete) from cobro.modalidad_instalacion_incluida), 'anual:guiada,trienal:completa,trienal:guiada',
  'la instalación va incluida con el pago anual (guiada) y con el trienal (guiada y completa): un dato por modalidad');
select is((select count(*) from cobro.modalidad_instalacion_incluida where modalidad = 'mensual'), 0::bigint, 'la mensual no bonifica ninguna instalación');
select is((select count(*) from cobro.modalidad_instalacion_incluida i join cobro.paquete_instalacion p on p.id = i.paquete where p.a_presupuesto or i.paquete = 'autoservicio'), 0::bigint, 'y no se bonifica el autoservicio ni lo presupuestado');
select is((select trabajadores_incluidos || '/' || coalesce(maximo_trabajadores::text, '-') from cobro.paquete_instalacion where id = 'guiada'), '20/-', 'instalación guiada: hasta 20 trabajadores');
select is((select maximo_trabajadores from cobro.paquete_instalacion where id = 'completa'), 50, 'instalación completa: hasta 50');
select is((select a_presupuesto from cobro.paquete_instalacion where id = 'presencial'), true, 'presencial: a presupuesto');
select is((select count(*) from cobro.precio where fuente = 'provisional'), 3::bigint, 'solo los complementos son importes provisionales');

-- Una lista vigente es de solo lectura.
select alike(tests.pp_intento($$update cobro.precio set importe_centimos = 1 where concepto = 'trabajador_mes'$$), '23514:%solo lectura%', 'no se edita un precio vigente');
select alike(tests.pp_intento($$delete from cobro.precio$$), '23514:%', 'ni se borra');
select alike(tests.pp_intento($$insert into cobro.precio (mercado, version, concepto, referencia, importe_centimos) values ('es_europa', 1, 'trabajador_mes', 'otro', 5)$$), '23514:%', 'ni se añade uno');
select alike(tests.pp_intento($$update cobro.lista_precios set vigente_desde = '2020-01-01'$$), '23514:%', 'ni se cambia la fecha de la lista');
select alike(tests.pp_intento($$delete from cobro.lista_precios$$), '23514:%', 'ni se borra la lista');
select alike(tests.pp_intento($$update cobro.lista_precios set estado = 'borrador'$$), '23514:%', 'ni vuelve a borrador');
select alike(tests.pp_intento($$insert into cobro.lista_precios (mercado, version, vigente_desde, estado) values ('es_europa', 2, '2027-06-01', 'vigente')$$), '23505:%', 'dos listas vigentes en el mismo mercado se rechazan');
-- Una versión nueva se prepara en borrador, se edita y pasa a vigente retirando la anterior.
select lives_ok($$insert into cobro.lista_precios (mercado, version, vigente_desde) values ('es_europa', 2, '2027-06-01')$$, 'una versión nueva nace en borrador');
select lives_ok($$insert into cobro.precio (mercado, version, concepto, referencia, importe_centimos) values ('es_europa', 2, 'trabajador_mes', 'esencial', 159)$$, 'sus precios se escriben en borrador');
select lives_ok($$update cobro.precio set importe_centimos = 169 where version = 2$$, 'y se editan mientras es borrador');
select lives_ok($$update cobro.lista_precios set estado = 'retirada' where mercado = 'es_europa' and version = 1$$, 'la anterior se retira');
select lives_ok($$update cobro.lista_precios set estado = 'vigente' where mercado = 'es_europa' and version = 2$$, 'y la nueva pasa a vigente');
select alike(tests.pp_intento($$update cobro.lista_precios set estado = 'vigente' where version = 1$$), '23514:%', 'la retirada no vuelve');
select is((select importe_centimos from cobro.precio where version = 1 and referencia = 'esencial' and concepto = 'trabajador_mes'), 149, 'y la versión 1 conserva sus cifras');

-- ---------------------------------------------------------------------------------------------
-- 2. Equivalencia plan a módulos
-- ---------------------------------------------------------------------------------------------
select is(cobro.modulos_plan('esencial', 'encendido'), '{asistente_ia,base_conocimiento,metodos_fichaje,pausas}'::text[], 'Esencial: fichaje, pausas, base de conocimiento y asistente') ;
select is(cobro.modulos_plan('gratis'), cobro.modulos_plan('esencial'), 'Gratis tiene las funciones de Esencial');
select is(cobro.modulos_plan('profesional', 'encendido') @> cobro.modulos_plan('esencial', 'encendido'), true, 'Profesional incluye todo lo de Esencial');
select is(cobro.modulos_plan('completo') @> cobro.modulos_plan('profesional'), true, 'Completo incluye todo lo de Profesional');
select is(cobro.modulos_plan('profesional', 'encendido') @> '{ausencias,cuadrantes,ofertas_turno,cierre_nomina,firma_hojas,documentos_empleado,equipo}'::text[], true,
  'Profesional: ausencias, cuadrantes, ofertas, nómina y equipo');
select is(cobro.modulos_plan('completo', 'encendido') @> '{rondas,activos,visitas,rentabilidad,placas_nfc,pases_temporales}'::text[], true,
  'Completo: rondas, activos, visitas, rentabilidad, placas NFC y pases temporales');
select is(cobro.modulos_plan('completo', 'disponible'), '{dispositivo_registrado_obligatorio}'::text[], 'el acceso reforzado es un derecho de Completo que no se enciende solo');
select is(cobro.modulos_plan('esencial') @> '{ausencias}'::text[], false, 'Esencial no tiene ausencias');
select is((select array_agg(c.modulo order by c.modulo) from core.modulo_catalogo c
            where c.modulo <> all (cobro.modulos_plan('completo') || cobro.modulos_complementos('{api_webhooks,conector_gestoria,firma_avanzada}'))), null,
  'todo módulo del catálogo pertenece a un plan o a un complemento');
select is(cobro.plan_minimo('{ausencias}'), 'profesional', 'el plan mínimo para ausencias es Profesional');
select is(cobro.plan_minimo('{}'), 'esencial', 'sin módulos, Esencial');
select is(cobro.plan_minimo('{placas_nfc,ausencias}'), 'completo', 'con placas NFC, Completo');
select is(cobro.plan_minimo('{dispositivo_registrado_obligatorio}'), 'completo', 'el acceso reforzado también');
select is(cobro.modulos_complementos('{api_webhooks}'), '{api_webhooks}'::text[], 'el complemento de la API abre su módulo');
select is(cobro.mercado_de_pais('es'), 'es_europa', 'España es del mercado España y Europa');
select is(cobro.mercado_de_pais('CO'), 'colombia', 'Colombia, de su mercado');
select is(cobro.mercado_de_pais('JP'), 'es_europa', 'un país sin mercado va al predeterminado');

-- ---------------------------------------------------------------------------------------------
-- 3. Límites del plan Gratis impuestos por la base de datos
-- ---------------------------------------------------------------------------------------------
insert into core.tenant (id, nombre) values (tests.id('tenant-d'), 'Empresa simulada D (Gratis)'), (tests.id('tenant-e'), 'Empresa simulada E (sin plan)');
insert into cobro.plan_tenant (tenant_id, plan, mercado, fuente) values (tests.id('tenant-d'), 'gratis', 'es_europa', 'gratis');
insert into core.sede (id, tenant_id, nombre) values (tests.id('sede-d1'), tests.id('tenant-d'), 'Sede D1');
insert into core.trabajador (id, tenant_id, sede_id) select tests.id('tr-d' || n), tests.id('tenant-d'), tests.id('sede-d1') from generate_series(1, 5) n;
select is(cobro.trabajadores_activos(tests.id('tenant-d')), 5, 'D llega a 5 trabajadores activos sin problema');
select alike(tests.pp_intento(format($$insert into core.trabajador (tenant_id, sede_id) values (%L, %L)$$, tests.id('tenant-d'), tests.id('sede-d1'))),
  'P0001: El plan Gratis admite hasta 5 trabajadores activos. Pase a un plan de pago%', 'el sexto trabajador se rechaza con un mensaje que ofrece pasar a un plan de pago');
select is(cobro.trabajadores_activos(tests.id('tenant-d')), 5, 'y no entra');
update core.trabajador set estado = 'baja' where id = tests.id('tr-d5');
select is(cobro.trabajadores_activos(tests.id('tenant-d')), 4, 'una baja libera una plaza');
select lives_ok(format($$insert into core.trabajador (id, tenant_id, sede_id) values (%L, %L, %L)$$, tests.id('tr-d6'), tests.id('tenant-d'), tests.id('sede-d1')), 'y entra otro');
select alike(tests.pp_intento(format($$update core.trabajador set estado = 'activo' where id = %L$$, tests.id('tr-d5'))), 'P0001:%trabajadores activos%', 'reactivar a quien causó baja también cuenta contra el límite');
select lives_ok(format($$update core.trabajador set user_id = null where id = %L$$, tests.id('tr-d1')), 'tocar a un trabajador activo que ya cuenta no falla');
select lives_ok(format($$insert into core.trabajador (tenant_id, sede_id, estado, caduca_en) values (%L, %L, 'temporal', now() + interval '2 hours')$$, tests.id('tenant-d'), tests.id('sede-d1')),
  'un pase temporal no es un trabajador activo');
select alike(tests.pp_intento(format($$insert into core.sede (tenant_id, nombre) values (%L, 'Sede D2')$$, tests.id('tenant-d'))),
  'P0001: El plan Gratis admite 1 centro. Pase a un plan de pago%', 'el segundo centro se rechaza con el mismo mensaje');
select is((select count(*) from core.sede where tenant_id = tests.id('tenant-d')), 1::bigint, 'y no se crea');
-- Una empresa sin plan asignado (datos de plataforma y de pruebas) no tiene límites.
select lives_ok(format($$insert into core.sede (tenant_id, nombre) select %L, 'S' || n from generate_series(1, 3) n$$, tests.id('tenant-e')), 'sin plan asignado no hay límite de centros');
select lives_ok(format($$insert into core.trabajador (tenant_id) select %L from generate_series(1, 8) n$$, tests.id('tenant-e')), 'ni de trabajadores');
-- Pasar a un plan de pago levanta el límite.
select ok((cobro.aplicar_plan(tests.id('tenant-d'), 'esencial', '{}', 'prueba', 'plataforma', 'mensual', null)) is not null, 'plan aplicado');
select lives_ok(format($$insert into core.trabajador (tenant_id, sede_id) values (%L, %L)$$, tests.id('tenant-d'), tests.id('sede-d1')), 'con Esencial entra el sexto');
select lives_ok(format($$insert into core.sede (tenant_id, nombre) values (%L, 'Sede D2')$$, tests.id('tenant-d')), 'y el segundo centro');
-- Volver a Gratis con más de lo permitido no echa a nadie: solo impide nuevas altas.
select ok((cobro.aplicar_plan(tests.id('tenant-d'), 'gratis', '{}', 'prueba', 'gratis', null, null)) is not null, 'plan aplicado');
select is(cobro.trabajadores_activos(tests.id('tenant-d')) > 5 or cobro.trabajadores_activos(tests.id('tenant-d')) = 5, true, 'bajar a Gratis conserva a los trabajadores que ya había');
select alike(tests.pp_intento(format($$insert into core.trabajador (tenant_id, sede_id) values (%L, %L)$$, tests.id('tenant-d'), tests.id('sede-d1'))), 'P0001:%', 'pero no admite más');

-- Los límites no cruzan entre empresas.
select lives_ok(format($$insert into core.trabajador (tenant_id) select %L from generate_series(1, 6) n$$, tests.id('tenant-b')), 'el límite de D no afecta a B (plan Completo)');

-- ---------------------------------------------------------------------------------------------
-- 4. Plan inicial de las altas nuevas y módulos de Gratis
-- ---------------------------------------------------------------------------------------------
insert into core.tenant (id, nombre) values (tests.id('tenant-f'), 'Empresa nueva F');
insert into cobro.identificador_fiscal (tenant_id, pais, normalizado, original) values (tests.id('tenant-f'), 'ES', 'B12345674', 'B-12345674');
insert into plataforma.alta (tenant_id, referencia) values (tests.id('tenant-f'), 'contrato-prueba-f');
-- Como hace alta_cliente: después del alta da los módulos que pidió la plataforma.
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-f'), 'base_conocimiento', true), (tests.id('tenant-f'), 'rondas', true);
select is((select count(*) from cobro.plan_tenant where tenant_id = tests.id('tenant-f')), 0::bigint, 'el plan se asigna al cerrar la transacción del alta');
set constraints all immediate;
select is((select plan || '/' || fuente from cobro.plan_tenant where tenant_id = tests.id('tenant-f')), 'gratis/gratis', 'una alta nueva nace en Gratis');
select is(app.modulo_activo_en(tests.id('tenant-f'), 'metodos_fichaje') and app.modulo_activo_en(tests.id('tenant-f'), 'asistente_ia'), true, 'con los módulos de Esencial');
select is(app.modulo_activo_en(tests.id('tenant-f'), 'rondas'), true, 'sin quitar el módulo que pidió la plataforma');
select is((select modulos_aplicados from cobro.plan_tenant where tenant_id = tests.id('tenant-f')), '{asistente_ia,metodos_fichaje,pausas}'::text[],
  'el cobro solo se anota los que encendió él (no el que ya estaba)');
select is(app.modulo_activo_en(tests.id('tenant-f'), 'ausencias'), false, 'y no tiene los de pago');

-- ---------------------------------------------------------------------------------------------
-- 5. Cola de asientos
-- ---------------------------------------------------------------------------------------------
select is((select count(*) from cobro.cola_asientos where tenant_id = tests.id('tenant-d')), 0::bigint, 'un cliente sin suscripción no genera cola de asientos');
insert into core.trabajador (id, tenant_id, sede_id) values (tests.id('tr-nuevo-a'), tests.id('tenant-a'), tests.id('sede-a1'));
select is((select pendiente from cobro.cola_asientos where tenant_id = tests.id('tenant-a')), true, 'dar de alta a un trabajador marca los asientos de A como pendientes');
select is((select count(*) from cobro.cola_asientos where tenant_id = tests.id('tenant-b')), 1::bigint, 'B ya tenía pendientes por sus altas de arriba');
set local role ops_cobro;
select is(cobro.borde_pendientes(10) @> to_jsonb(tests.id('tenant-a')::text), true, 'el planificador ve a A pendiente');
select lives_ok(format($$select cobro.borde_asientos_hechos(%L, false, 'Stripe no respondió')$$, tests.id('tenant-a')), 'un fallo se anota');
reset role;
select is((select intentos || '/' || pendiente from cobro.cola_asientos where tenant_id = tests.id('tenant-a')), '1/true', 'y sigue pendiente con un intento');
set local role ops_cobro;
select lives_ok(format($$select cobro.borde_asientos_hechos(%L, true)$$, tests.id('tenant-a')), 'sincronizar bien la marca hecha');
reset role;
select is((select pendiente || '/' || intentos from cobro.cola_asientos where tenant_id = tests.id('tenant-a')), 'false/0', 'sincronizar bien la deja al día');
update core.trabajador set estado = 'baja' where id = tests.id('tr-nuevo-a');
select is((select pendiente from cobro.cola_asientos where tenant_id = tests.id('tenant-a')), true, 'una baja la marca otra vez');

-- ---------------------------------------------------------------------------------------------
-- 6. Prepago trienal: un pago único con tope de trabajadores y fin de contrato
-- ---------------------------------------------------------------------------------------------
set local role ops_cobro;
select lives_ok($$select cobro.borde_registrar_sesion(tests.id('tenant-c'), tests.id('user-admin_tenant-c'), 'cs_test_TRIENAL1', 'profesional', 'trienal', 3, 'completa', '{firma_avanzada}', 'payment', 180000, 39900, 'es_europa')$$, 'registra la sesión de pago único');
reset role;
select is((tests.pp_evento(jsonb_build_object('id', 'evt_T0', 'tipo', 'checkout.session.completed', 'creado', 1800000000, 'livemode', false, 'customer', 'cus_PRUEBACCC',
  'sesion', jsonb_build_object('id', 'cs_test_TRIENAL1', 'modo', 'payment', 'pagada', false)))) ->> 'resultado', 'sesion_actualizada', 'un pago sin pagar marca la sesión pero no da el contrato');
select is((select count(*) from cobro.suscripcion where tenant_id = tests.id('tenant-c')), 0::bigint, 'no hay contrato todavía');
select is((tests.pp_evento(jsonb_build_object('id', 'evt_T1', 'tipo', 'checkout.session.async_payment_succeeded', 'creado', extract(epoch from now())::bigint, 'livemode', false, 'customer', 'cus_PRUEBACCC',
  'sesion', jsonb_build_object('id', 'cs_test_TRIENAL1', 'modo', 'payment', 'pagada', true)))) ->> 'resultado', 'aplicado', 'el pago confirmado crea el contrato prepagado');
select is((select origen || '/' || plan || '/' || modalidad || '/' || trabajadores || '/' || estado from cobro.suscripcion where tenant_id = tests.id('tenant-c')),
  'prepago/profesional/trienal/3/active', 'con plan, modalidad y trabajadores de la sesión registrada por OpskrOn');
select is((select periodo_fin between now() + interval '35 months 25 days' and now() + interval '36 months 1 day' from cobro.suscripcion where tenant_id = tests.id('tenant-c')), true, 'cubre 36 meses');
select is(app.modulo_activo_en(tests.id('tenant-c'), 'cuadrantes') and app.modulo_activo_en(tests.id('tenant-c'), 'firma_avanzada'), true, 'enciende los módulos del plan y del complemento');
select is((select trabajadores_max from cobro.plan_tenant where tenant_id = tests.id('tenant-c')), 3, 'el tope de trabajadores es el pagado');
insert into core.sede (id, tenant_id, nombre) values (tests.id('sede-c1'), tests.id('tenant-c'), 'Sede C1');
insert into core.trabajador (tenant_id, sede_id) select tests.id('tenant-c'), tests.id('sede-c1') from generate_series(1, 3);
select alike(tests.pp_intento(format($$insert into core.trabajador (tenant_id, sede_id) values (%L, %L)$$, tests.id('tenant-c'), tests.id('sede-c1'))),
  'P0001: El contrato prepagado cubre 3 trabajadores activos%', 'el cuarto trabajador se rechaza: el contrato cubre 3');
select is((select count(*) from cobro.cola_asientos where tenant_id = tests.id('tenant-c')), 0::bigint, 'un prepago no sincroniza asientos con Stripe');
-- Una sesión de pago sin registrar no da nada.
select is((tests.pp_evento(jsonb_build_object('id', 'evt_T2', 'tipo', 'checkout.session.completed', 'creado', 1800000100, 'livemode', false, 'customer', 'cus_PRUEBACCC',
  'sesion', jsonb_build_object('id', 'cs_test_INVENTADA', 'modo', 'payment', 'pagada', true)))) ->> 'resultado', 'sesion_desconocida', 'un pago de una sesión que OpskrOn no registró no crea contrato');
-- Fin del contrato.
update cobro.suscripcion set periodo_fin = now() - interval '1 day' where tenant_id = tests.id('tenant-c');
select is(cobro.caducar_prepagos(), 1, 'un prepago vencido se cierra');
select is((select plan from cobro.plan_tenant where tenant_id = tests.id('tenant-c')), 'gratis', 'y la empresa vuelve a Gratis');
select is(app.modulo_activo_en(tests.id('tenant-c'), 'cuadrantes') or app.modulo_activo_en(tests.id('tenant-c'), 'firma_avanzada'), false, 'sin los módulos de pago');
select is(cobro.caducar_prepagos(), 0, 'y no se repite');

-- ---------------------------------------------------------------------------------------------
-- 7. Búsqueda externa del asistente por plan
-- ---------------------------------------------------------------------------------------------
select ok((cobro.aplicar_plan(tests.id('tenant-e'), 'profesional', '{}', 'prueba', 'plataforma', 'anual', null)) is not null, 'plan aplicado');
select alike(tests.pp_intento(format($$insert into ia_externa.config (tenant_id, externa_activa, proveedor) values (%L, true, 'anthropic')$$, tests.id('tenant-e'))),
  'P0001: La búsqueda externa del asistente se incluye en el plan Completo%', 'Profesional no puede encender la búsqueda externa');
select lives_ok(format($$insert into ia_externa.config (tenant_id, externa_activa) values (%L, false)$$, tests.id('tenant-e')), 'sí puede tener la configuración apagada');
select ok((cobro.aplicar_plan(tests.id('tenant-e'), 'completo', '{}', 'prueba', 'plataforma', 'anual', null)) is not null, 'plan aplicado');
select lives_ok(format($$update ia_externa.config set externa_activa = true, proveedor = 'anthropic' where tenant_id = %L$$, tests.id('tenant-e')), 'Completo sí');
-- Quien ya la tenía encendida no la pierde por tocar otro ajuste tras bajar de plan.
select ok((cobro.aplicar_plan(tests.id('tenant-e'), 'profesional', '{}', 'prueba', 'plataforma', 'anual', null)) is not null, 'plan aplicado');
select lives_ok(format($$update ia_externa.config set limite_dia_usuario = 7 where tenant_id = %L$$, tests.id('tenant-e')), 'tocar otro ajuste con la búsqueda ya encendida no falla');
select lives_ok(format($$update ia_externa.config set externa_activa = false where tenant_id = %L$$, tests.id('tenant-e')), 'apagarla siempre se puede');
select alike(tests.pp_intento(format($$update ia_externa.config set externa_activa = true where tenant_id = %L$$, tests.id('tenant-e'))), 'P0001:%', 'pero volver a encenderla exige Completo');

-- ---------------------------------------------------------------------------------------------
-- 8. Retención de fotos del plan Gratis (90 días)
-- ---------------------------------------------------------------------------------------------
insert into fich.foto (tenant_id, event_id, worker_ref, sede_id, ruta, sha256, bytes, motivo, creada_en) values
  (tests.id('tenant-d'), tests.id('ev-d-vieja'), gen_random_uuid(), tests.id('sede-d1'), 'x/vieja.jpg', repeat('a', 64), 100, 'sistematica', now() - interval '91 days'),
  (tests.id('tenant-d'), tests.id('ev-d-nueva'), gen_random_uuid(), tests.id('sede-d1'), 'x/nueva.jpg', repeat('b', 64), 100, 'sistematica', now() - interval '89 days'),
  (tests.id('tenant-a'), tests.id('ev-a-vieja'), gen_random_uuid(), tests.id('sede-a1'), 'x/a.jpg', repeat('c', 64), 100, 'sistematica', now() - interval '200 days');
select is(cobro.purgar_fotos_por_plan(), 1, 'solo se marca la foto de Gratis con más de 90 días');
select is((select count(*) from fich.foto_purga where ruta = 'x/vieja.jpg'), 1::bigint, 'queda en la cola de borrado de objetos');
select is((select count(*) from fich.foto_purga where ruta in ('x/nueva.jpg', 'x/a.jpg')), 0::bigint, 'la de 89 días y la de un plan de pago no se tocan');
select is(cobro.purgar_fotos_por_plan(), 0, 'y no se repite');

-- ---------------------------------------------------------------------------------------------
-- 9. Aislamiento por RLS entre empresas
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a');
select is((select count(*) from cobro.plan_tenant), 1::bigint, 'el administrador de A ve un solo plan');
select is((select plan from cobro.plan_tenant), 'profesional', 'el suyo');
select is((select count(*) from cobro.cola_asientos), 1::bigint, 'y su cola de asientos');
select is((select count(*) from cobro.plan), 4::bigint, 'puede leer la lista de planes de la plataforma');
select is((select count(*) from cobro.precio), 13::bigint, 'y los precios (incluida la versión nueva de la prueba)');
select alike(tests.pp_intento($$insert into cobro.plan (id, nombre, orden, de_pago) values ('zz', 'Zz', 9, true)$$), '42501:%', 'pero no escribe planes');
select alike(tests.pp_intento($$update cobro.mercado set estado = 'activo'$$), '42501:%', 'ni mercados');
select alike(tests.pp_intento($$insert into cobro.modalidad_instalacion_incluida (modalidad, paquete) values ('mensual', 'guiada')$$), '42501:%', 'ni qué instalaciones bonifica cada modalidad');
select is((select count(*) from cobro.modalidad_instalacion_incluida), 3::bigint, 'pero sí las lee (es un dato de producto)');
select alike(tests.pp_intento($$insert into cobro.plan_modulo (plan, modulo, modo) values ('esencial', 'rondas', 'encendido')$$), '42501:%', 'ni la equivalencia plan a módulos');
select alike(tests.pp_intento($$select cobro.aplicar_plan(gen_random_uuid(), 'completo', '{}', 'x', 'plataforma', null, null)$$), '42501:%', 'ni aplica planes');
select tests.actuar('operario', 'a');
select is((select count(*) from cobro.plan_tenant) + (select count(*) from cobro.cola_asientos), 0::bigint, 'un operario no ve planes ni colas de empresa');
select tests.actuar('admin_tenant', 'b');
select is((select plan from cobro.plan_tenant), 'completo', 'el administrador de B ve el suyo');
select is((select count(*) from cobro.plan_tenant where tenant_id = tests.id('tenant-a')), 0::bigint, 'y no el de A');
select tests.sin_sesion();
select is((select count(*) from cobro.plan_tenant), 0::bigint, 'sin claims no se ve ningún plan');
reset role;
set local role anon;
select alike(tests.pp_intento($$select * from cobro.plan_tenant$$), '42501:%', 'anon no lee planes de empresa');
select alike(tests.pp_intento($$select * from cobro.plan$$), '42501:%', 'ni la lista de planes');
reset role;

-- ---------------------------------------------------------------------------------------------
-- 8. Baja programada con cancel_at: la suscripción la refleja
-- ---------------------------------------------------------------------------------------------
create function tests.pp_sub_cancel(p_id text, p_creado bigint, p_al_final boolean, p_cancela bigint) returns jsonb language sql immutable as $$
  select jsonb_build_object('id', p_id, 'tipo', 'customer.subscription.updated', 'creado', p_creado, 'livemode', false, 'customer', 'cus_PRUEBAAAA',
    'suscripcion', jsonb_build_object('id', 'sub_PRUEBAAAA', 'estado', 'active', 'plan', 'profesional', 'modalidad', 'mensual', 'trabajadores', 3,
      'complementos', '[]'::jsonb, 'asientos_item_id', 'si_PRUEBA1', 'total_centimos', 2900, 'moneda', 'eur',
      'periodo_inicio', 1800000000, 'periodo_fin', 1802592000, 'cancelar_al_final', p_al_final, 'cancela_en', p_cancela, 'antigua', false)) $$;
select is((select cancelar_al_final from cobro.suscripcion where tenant_id = tests.id('tenant-a')), false, 'la suscripción de A no tiene baja programada');
select is((tests.pp_evento(tests.pp_sub_cancel('evt_CANC1', extract(epoch from now())::bigint + 100, false, 1812000000)) ->> 'resultado'), 'aplicado', 'llega un evento con cancel_at (y sin cancel_at_period_end)');
select is((select cancelar_al_final from cobro.suscripcion where tenant_id = tests.id('tenant-a')), true, 'la suscripción refleja la baja programada');
select is((select extract(epoch from cancela_en)::bigint from cobro.suscripcion where tenant_id = tests.id('tenant-a')), 1812000000::bigint, 'con su fecha');
select is((cobro.borde_estado(tests.id('user-admin_tenant-a')) -> 'suscripcion' ->> 'cancelar_al_final')::boolean, true, 'y la pantalla de facturación la recibe');
select is((select (cobro.borde_estado(tests.id('user-admin_tenant-a')) -> 'suscripcion' ->> 'cancela_en') is not null), true, 'con la fecha de la baja');
select is((tests.pp_evento(tests.pp_sub_cancel('evt_CANC2', extract(epoch from now())::bigint + 200, false, null)) ->> 'resultado'), 'aplicado', 'al reanudar llega un evento sin baja programada');
select is((select cancelar_al_final || '/' || coalesce(cancela_en::text, '-') from cobro.suscripcion where tenant_id = tests.id('tenant-a')), 'false/-', 'y la baja programada desaparece');

select * from finish();
rollback;
