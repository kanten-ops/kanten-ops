-- Base de conocimiento, asistente de IA y correo por empresa (migración 20261218).
-- Cubre: RLS en todas las tablas nuevas, biblioteca de plataforma de solo lectura para las
-- empresas, contenido propio editable solo por su administrador con segundo factor, aislamiento
-- entre las empresas A y B, versiones, asignación, búsqueda en español, registro de solo
-- inserción del asistente, propuestas que solo decide quien preguntó y configuración de correo
-- sin contraseña. Todo es sintético salvo la biblioteca, que es la siembra real.
begin;
select no_plan();
\ir fixtures/nucleo.sql
\ir fixtures/conocimiento.sql

-- ---------------------------------------------------------------------------------------------
-- 1. RLS y política en toda tabla nueva
-- ---------------------------------------------------------------------------------------------
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('kb', 'asistente', 'avisos') and c.relkind = 'r' and not c.relrowsecurity),
  0, 'toda tabla de kb, asistente y avisos tiene RLS activada');
select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('kb', 'asistente', 'avisos') and c.relkind = 'r'
      and not exists (select 1 from pg_policy p where p.polrelid = c.oid)),
  0, 'toda tabla de kb, asistente y avisos tiene al menos una política');
select is(
  (select count(*)::int from information_schema.role_table_grants
    where table_schema in ('kb', 'asistente', 'avisos') and grantee in ('anon', 'public')),
  0, 'anon y public no tienen privilegios sobre las tablas nuevas');

-- ---------------------------------------------------------------------------------------------
-- 2. Biblioteca de plataforma: siembra real
-- ---------------------------------------------------------------------------------------------
select cmp_ok((select count(*)::int from kb.procedimiento where tenant_id is null), '>=', 60,
  'la biblioteca de plataforma tiene al menos 60 procedimientos');
select is(
  (select count(distinct s)::int from kb.procedimiento p, unnest(p.sectores) s
    where p.tenant_id is null and s in ('limpieza', 'mantenimiento', 'seguridad', 'piscinas', 'fincas', 'oficinas')),
  6, 'los seis sectores tienen contenido');
select is(
  (select count(*)::int from kb.procedimiento
    where tenant_id is null and (fuente_url is null or organismo is null or licencia is null
          or licencia_url is null or fecha_consulta is null or jsonb_array_length(pasos) < 5)),
  0, 'cada procedimiento de plataforma tiene fuente, organismo, licencia, fecha de consulta y al menos 5 pasos');
select is(
  (select count(*)::int from kb.medio m where m.tenant_id is null and m.generada
     and (m.herramienta is null or m.creditos_generacion is null)),
  0, 'toda ilustración generada anota herramienta y créditos');
select cmp_ok((select count(*)::int from kb.medio where tenant_id is null and generada), '<=', 30,
  'no hay más de 30 ilustraciones generadas');
select is(
  (select count(*)::int from kb.medio where tipo = 'video' and url !~ '^https://'),
  0, 'los vídeos solo se enlazan');

-- ---------------------------------------------------------------------------------------------
-- 3. Lectura: la biblioteca es común y lo propio no cruza entre empresas
-- ---------------------------------------------------------------------------------------------
select tests.actuar('operario', 'a');
select cmp_ok((select count(*)::int from kb.procedimiento where tenant_id is null), '>=', 60,
  'el operario de A lee la biblioteca de plataforma');
select is((select count(*)::int from kb.procedimiento where slug = 'a-calibrar-maquina-azul'), 1,
  'el operario de A lee el contenido propio publicado de A');
select is((select count(*)::int from kb.procedimiento where slug = 'a-borrador-secreto'), 0,
  'el operario de A no ve los borradores de A');
select is((select count(*)::int from kb.procedimiento where slug = 'b-protocolo-verde'), 0,
  'el operario de A no ve el contenido de B');
select is((select count(*)::int from kb.medio m where m.tenant_id = tests.id('tenant-b')), 0,
  'el operario de A no ve medios de B');

select tests.actuar('admin_tenant', 'a');
select is((select count(*)::int from kb.procedimiento where slug = 'a-borrador-secreto'), 1,
  'el administrador de A ve sus borradores');
select is((select count(*)::int from kb.procedimiento where tenant_id = tests.id('tenant-b')), 0,
  'el administrador de A no ve nada de B');

select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from kb.procedimiento where tenant_id = tests.id('tenant-a')), 0,
  'el administrador de B no ve nada de A');
select is((select count(*)::int from kb.procedimiento where slug = 'b-protocolo-verde'), 1,
  'el administrador de B ve lo suyo');

select tests.sin_sesion();
select is((select count(*)::int from kb.procedimiento), 0, 'sin sesión no se lee ningún procedimiento');

select tests.actuar('superadmin', 'a');
select is((select count(*)::int from kb.procedimiento where tenant_id = tests.id('tenant-a')), 0,
  'el superadministrador sin sesión de soporte no ve contenido propio de una empresa');

-- ---------------------------------------------------------------------------------------------
-- 4. Escritura: solo el administrador con segundo factor y solo lo propio
-- ---------------------------------------------------------------------------------------------
select tests.actuar('operario', 'a');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen)
  values (tests.id('tenant-a'), 'op-intenta', 'Intento de operario', 'Un operario no puede crear contenido.',
          array['limpieza'], '["x"]'::jsonb, 'propio')$q$), '42501', 'el operario no crea contenido propio');
select is(tests.kb_intento($q$update kb.procedimiento set titulo = 'manipulado' where tenant_id is null$q$), 'ok',
  'el operario no actualiza la biblioteca (la sentencia no falla pero no toca filas)');
select is((select count(*)::int from kb.procedimiento where titulo = 'manipulado'), 0,
  'ninguna fila de la biblioteca cambió');

select tests.actuar('supervisor', 'a');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen)
  values (tests.id('tenant-a'), 'sup-intenta', 'Intento de supervisor', 'Un supervisor no puede crear contenido.',
          array['limpieza'], '["x"]'::jsonb, 'propio')$q$), '42501', 'el supervisor no crea contenido propio');

select tests.actuar('admin_tenant', 'a', 'aal1');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen)
  values (tests.id('tenant-a'), 'sin-mfa', 'Sin segundo factor', 'El administrador sin segundo factor no crea.',
          array['limpieza'], '["x"]'::jsonb, 'propio')$q$), '42501', 'el administrador sin segundo factor no crea contenido');

select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen, estado)
  values (tests.id('tenant-a'), 'a-nuevo', 'Nuevo procedimiento de A', 'Procedimiento creado por el administrador de A.',
          array['limpieza', 'oficinas'], '["Primer paso.", "Segundo paso."]'::jsonb, 'propio', 'publicado')$q$),
  'ok', 'el administrador de A con segundo factor crea contenido propio');
select is((select version from kb.procedimiento where slug = 'a-nuevo'), 1, 'la versión inicial es 1');
select is(tests.kb_intento($q$update kb.procedimiento set resumen = 'Resumen corregido por el administrador de A.'
  where slug = 'a-nuevo'$q$), 'ok', 'el administrador edita su contenido');
select is((select version from kb.procedimiento where slug = 'a-nuevo'), 2, 'editar el contenido sube la versión');
select is((select count(*)::int from kb.procedimiento_version where procedimiento_id = tests.pid('a-nuevo', 'a')), 2,
  'el historial guarda las dos versiones');
select is(tests.kb_intento($q$update kb.procedimiento set estado = 'archivado' where slug = 'a-nuevo'$q$), 'ok',
  'archivar no falla');
select is((select version from kb.procedimiento where slug = 'a-nuevo'), 2, 'archivar no cambia la versión');
select is(tests.kb_intento($q$update kb.procedimiento_version set titulo = 'x' where true$q$), '42501',
  'el historial no se reescribe desde la API');
select is(tests.kb_intento($q$delete from kb.procedimiento_version where true$q$), '42501',
  'el historial no se borra desde la API');

select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen)
  values (tests.id('tenant-b'), 'forjado-en-b', 'Forjado en B', 'El administrador de A no escribe en B.',
          array['limpieza'], '["x"]'::jsonb, 'propio')$q$), '42501', 'no se crea contenido con el tenant de otra empresa');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen,
  fuente_url, organismo, licencia, licencia_url, fecha_consulta)
  values (null, 'forjado-plataforma', 'Forjado en plataforma', 'Un administrador no escribe en la biblioteca.',
          array['limpieza'], '["x"]'::jsonb, 'plataforma', 'https://x.invalid', 'o', 'l', 'https://x.invalid', current_date)$q$),
  '42501', 'un administrador no escribe en la biblioteca de plataforma');
select is(tests.kb_intento($q$update kb.procedimiento set tenant_id = tests.id('tenant-b') where slug = 'a-nuevo'$q$), '42501',
  'no se mueve contenido a otra empresa');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen)
  values (tests.id('tenant-a'), 'mal-formado', 'Procedimiento mal formado', 'Los pasos deben ser textos.',
          array['limpieza'], '[1, 2]'::jsonb, 'propio')$q$), '23514', 'los pasos deben ser textos');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen, avisos)
  values (tests.id('tenant-a'), 'aviso-malo', 'Aviso con nivel inventado', 'El nivel del aviso debe ser conocido.',
          array['limpieza'], '["x"]'::jsonb, 'propio', '[{"nivel": "rojo", "texto": "x"}]'::jsonb)$q$), '23514',
  'el nivel de un aviso es crítico, atención o info');
select is(tests.kb_intento($q$insert into kb.procedimiento (tenant_id, slug, titulo, resumen, sectores, pasos, origen)
  values (tests.id('tenant-a'), 'sin-pasos', 'Publicado sin pasos', 'Un publicado necesita pasos que seguir.',
          array['limpieza'], '[]'::jsonb, 'propio')$q$), '23514', 'un procedimiento publicado necesita pasos');
select is(tests.kb_intento($q$delete from kb.procedimiento where tenant_id is null$q$), 'ok', 'borrar la biblioteca no falla');
select cmp_ok((select count(*)::int from kb.procedimiento where tenant_id is null), '>=', 60,
  'pero no borra ninguna fila de la biblioteca');

-- Medios: solo de procedimientos de la misma empresa.
select is(tests.kb_intento(format($q$insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo)
  values (%L, %L, 'imagen', 'https://ejemplo.invalid/b.png', 'Intento')$q$, tests.id('tenant-a'), tests.pid('b-protocolo-verde', 'b'))),
  '23514', 'no se cuelga un medio de A de un procedimiento de B');
select is(tests.kb_intento(format($q$insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo)
  values (%L, %L, 'imagen', 'https://ejemplo.invalid/b.png', 'Intento')$q$, tests.id('tenant-b'), tests.pid('b-protocolo-verde', 'b'))),
  '42501', 'no se escribe un medio con el tenant de B');
select is(tests.kb_intento(format($q$insert into kb.medio (tenant_id, procedimiento_id, tipo, url, titulo, generada)
  values (%L, %L, 'imagen', 'https://ejemplo.invalid/c.png', 'Generada sin créditos', true)$q$, tests.id('tenant-a'), tests.pid('a-nuevo', 'a'))),
  '23514', 'una imagen generada debe anotar herramienta y créditos');

select tests.actuar('admin_tenant', 'b');
select is(tests.kb_intento($q$update kb.procedimiento set titulo = 'manipulado por B' where slug = 'a-nuevo'$q$), 'ok',
  'B actualiza a ciegas el contenido de A sin error');
select tests.como_servicio();
select is((select titulo from kb.procedimiento where slug = 'a-nuevo' and tenant_id = tests.id('tenant-a')),
  'Nuevo procedimiento de A', 'pero no toca ninguna fila de A');
select tests.actuar('admin_tenant', 'b');
select is(tests.kb_intento($q$delete from kb.procedimiento where tenant_id = tests.id('tenant-a')$q$), 'ok', 'B borra a ciegas');
select tests.como_servicio();
select cmp_ok((select count(*)::int from kb.procedimiento where tenant_id = tests.id('tenant-a')), '>=', 3,
  'y no borra ninguna fila de A');

-- ---------------------------------------------------------------------------------------------
-- 5. Asignación a sede, puesto, tarea o toda la empresa
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, obligatorio)
  values (%L, %L, 'todos', true)$q$, tests.id('tenant-a'), tests.pid('seguridad-trabajo-en-solitario'))),
  'ok', 'el administrador asigna a toda la empresa un procedimiento de la biblioteca');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id)
  values (%L, %L, 'sede', %L)$q$, tests.id('tenant-a'), tests.pid('a-calibrar-maquina-azul', 'a'), tests.id('sede-a1'))),
  'ok', 'asigna contenido propio a la sede A1');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id)
  values (%L, %L, 'sede', %L)$q$, tests.id('tenant-a'), tests.pid('a-calibrar-maquina-azul', 'a'), tests.id('sede-a2'))),
  'ok', 'asigna contenido propio a la sede A2');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, puesto)
  values (%L, %L, 'puesto', 'Socorrista')$q$, tests.id('tenant-a'), tests.pid('piscinas-fases-del-tratamiento-del-agua'))),
  'ok', 'asigna a un puesto');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, tarea)
  values (%L, %L, 'tarea', 'Fregado de suelos')$q$, tests.id('tenant-a'), tests.pid('limpieza-suelos-mojados-sin-riesgo-de-resbalon'))),
  'ok', 'asigna a una tarea');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id)
  values (%L, %L, 'sede', %L)$q$, tests.id('tenant-a'), tests.pid('seguridad-trabajo-en-solitario'), tests.id('sede-a1'))),
  'ok', 'una misma pieza puede asignarse a varios destinos');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id)
  values (%L, %L, 'sede', %L)$q$, tests.id('tenant-a'), tests.pid('seguridad-trabajo-en-solitario'), tests.id('sede-a1'))),
  '23505', 'no se repite una asignación');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, sede_id)
  values (%L, %L, 'sede', %L)$q$, tests.id('tenant-a'), tests.pid('seguridad-trabajo-en-solitario'), tests.id('sede-b1'))),
  '23503', 'no se asigna a una sede de otra empresa');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino)
  values (%L, %L, 'todos')$q$, tests.id('tenant-a'), tests.pid('b-protocolo-verde', 'b'))),
  '23514', 'no se asigna contenido propio de otra empresa');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino, puesto, sede_id)
  values (%L, %L, 'todos', 'X1', null)$q$, tests.id('tenant-a'), tests.pid('seguridad-trabajo-en-solitario'))),
  '23514', 'un destino «todos» no lleva puesto');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino)
  values (%L, %L, 'todos')$q$, tests.id('tenant-b'), tests.pid('seguridad-trabajo-en-solitario'))),
  '42501', 'no se asigna con el tenant de B');

select tests.actuar('operario', 'a');
select is(tests.kb_intento(format($q$insert into kb.asignacion (tenant_id, procedimiento_id, destino)
  values (%L, %L, 'todos')$q$, tests.id('tenant-a'), tests.pid('seguridad-vias-y-salidas-de-evacuacion'))),
  '42501', 'el operario no asigna');
select is((select count(*)::int from kb.asignados()), 3,
  'el operario de A (sede A1) recibe lo asignado a la empresa y a su sede, sin puesto ni tarea');
select is((select count(*)::int from kb.asignados('socorrista', null)), 4,
  'con su puesto recibe también lo del puesto, sin distinguir mayúsculas');
select is((select count(*)::int from kb.asignados('Socorrista', 'Fregado de suelos')), 5, 'y con su tarea, lo de la tarea');
select is((select obligatorio from kb.asignados() where slug = 'seguridad-trabajo-en-solitario' limit 1), true,
  'una asignación obligatoria se marca como tal');

select tests.actuar('operario', 'b');
select is((select count(*)::int from kb.asignados('Socorrista', 'Fregado de suelos')), 0,
  'el operario de B no recibe lo asignado en A');
select is((select count(*)::int from kb.asignacion), 0, 'el operario de B no lee asignaciones de A');

-- ---------------------------------------------------------------------------------------------
-- 6. Búsqueda de texto completo en español
-- ---------------------------------------------------------------------------------------------
select tests.actuar('operario', 'a');
select cmp_ok((select count(*)::int from kb.buscar('limpiar suelos mojados')), '>=', 1, 'busca con otra forma de la palabra (limpiar, mojados)');
select is((select slug from kb.buscar('limpiar suelos mojados') order by rango desc limit 1),
  'limpieza-suelos-mojados-sin-riesgo-de-resbalon', 'el mejor resultado es el procedimiento de suelos mojados');
select cmp_ok((select count(*)::int from kb.buscar('electrico')), '>=', 1, 'busca sin acentos (eléctrico)');
select cmp_ok((select count(*)::int from kb.buscar('resbalón')), '>=', 1, 'busca con acentos');
select cmp_ok((select count(*)::int from kb.buscar('legionela', 'piscinas')), '>=', 1, 'filtra por sector');
select is((select count(*)::int from kb.buscar('legionela', 'oficinas')), 0, 'el filtro por sector excluye otros sectores');
select cmp_ok((select count(*)::int from kb.buscar(null, 'fincas')), '>=', 10, 'sin texto lista el sector');
select is((select count(*)::int from kb.buscar('xyzzyplugh')), 0, 'sin coincidencias no devuelve nada');
select is((select count(*)::int from kb.buscar('maquina azul')), 1, 'encuentra el contenido propio de su empresa');
select tests.actuar('operario', 'b');
select is((select count(*)::int from kb.buscar('maquina azul')), 0, 'no encuentra el contenido propio de otra empresa');
select is((select count(*)::int from kb.buscar('protocolo verde')), 1, 'encuentra el propio');
select is((select count(*)::int from kb.buscar('x', null, 1000)), (select count(*)::int from kb.buscar('x', null, 100)),
  'el límite máximo es 100');

-- ---------------------------------------------------------------------------------------------
-- 7. Copiar a mi empresa
-- ---------------------------------------------------------------------------------------------
select tests.actuar('operario', 'a');
select is(tests.kb_intento(format($q$select kb.copiar_a_mi_empresa(%L)$q$, tests.pid('limpieza-suelos-mojados-sin-riesgo-de-resbalon'))),
  '42501', 'el operario no copia procedimientos');
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento(format($q$select kb.copiar_a_mi_empresa(%L)$q$, tests.pid('limpieza-suelos-mojados-sin-riesgo-de-resbalon'))),
  'ok', 'el administrador copia un procedimiento de la biblioteca');
select is((select origen from kb.procedimiento where slug = 'limpieza-suelos-mojados-sin-riesgo-de-resbalon-propio'),
  'adaptado', 'la copia es contenido adaptado');
select is((select estado from kb.procedimiento where slug = 'limpieza-suelos-mojados-sin-riesgo-de-resbalon-propio'),
  'borrador', 'y nace en borrador');
select is((select tenant_id from kb.procedimiento where slug = 'limpieza-suelos-mojados-sin-riesgo-de-resbalon-propio'),
  tests.id('tenant-a'), 'con el tenant del administrador');
select cmp_ok((select count(*)::int from kb.medio m join kb.procedimiento p on p.id = m.procedimiento_id
                where p.slug = 'limpieza-suelos-mojados-sin-riesgo-de-resbalon-propio'), '>=', 2,
  'la copia conserva los medios enlazados');
select is((select basado_en from kb.procedimiento where slug = 'limpieza-suelos-mojados-sin-riesgo-de-resbalon-propio'),
  tests.pid('limpieza-suelos-mojados-sin-riesgo-de-resbalon'), 'y recuerda de dónde viene');
select is(tests.kb_intento(format($q$select kb.copiar_a_mi_empresa(%L)$q$, tests.pid('limpieza-suelos-mojados-sin-riesgo-de-resbalon'))),
  'ok', 'copiar dos veces no choca: el segundo nombre se numera');
select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from kb.procedimiento where slug like 'limpieza-suelos-mojados%propio%'), 0,
  'B no ve las copias de A');

-- ---------------------------------------------------------------------------------------------
-- 8. Registro del asistente: solo inserción, por empresa, escrito por el servicio
-- ---------------------------------------------------------------------------------------------
select tests.actuar('operario', 'a');
select is(tests.kb_intento(format($q$insert into asistente.registro (conversacion_id, tenant_id, user_id, rol, pregunta, estado)
  values (%L, %L, %L, 'operario', 'forjada', 'respondida')$q$, tests.id('conv-0'), tests.id('tenant-a'), tests.id('user-operario-a'))),
  '42501', 'ningún usuario de la API inserta en el registro del asistente');

select tests.como_servicio();
insert into asistente.registro (id, conversacion_id, tenant_id, user_id, rol, pregunta, respuesta, fuentes, modelo, estado) values
  (tests.id('reg-a-op'), tests.id('conv-1'), tests.id('tenant-a'), tests.id('user-operario-a'), 'operario',
   '¿Cómo levanto una caja?', 'Con la espalda recta [P:limpieza-levantar-una-carga-con-buena-tecnica].',
   '[{"tipo":"procedimiento","ref":"limpieza-levantar-una-carga-con-buena-tecnica","etiqueta":"Levantar una carga"}]'::jsonb,
   'claude-sonnet-5-5', 'respondida'),
  (tests.id('reg-a-sup'), tests.id('conv-2'), tests.id('tenant-a'), tests.id('user-supervisor-a'), 'supervisor',
   '¿Qué turnos tengo?', 'Sin datos.', '[]'::jsonb, 'claude-sonnet-5-5', 'respondida'),
  (tests.id('reg-b-op'), tests.id('conv-3'), tests.id('tenant-b'), tests.id('user-operario-b'), 'operario',
   'Pregunta de B', 'Respuesta de B', '[]'::jsonb, 'claude-sonnet-5-5', 'respondida');

select tests.actuar('operario', 'a');
select is((select count(*)::int from asistente.registro), 1, 'el operario de A lee solo su propio registro');
select tests.actuar('admin_tenant', 'a');
select is((select count(*)::int from asistente.registro), 2, 'el administrador de A con segundo factor lee el de toda A y nada de B');
select tests.actuar('admin_tenant', 'a', 'aal1');
select is((select count(*)::int from asistente.registro), 0, 'el administrador de A sin segundo factor no lee el de otros');
select tests.actuar('supervisor', 'a');
select is((select count(*)::int from asistente.registro), 1, 'el supervisor lee solo el suyo');
select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from asistente.registro), 1, 'el administrador de B lee solo el de B');
select tests.actuar('superadmin', 'a');
select is((select count(*)::int from asistente.registro), 0, 'el superadministrador sin soporte no lee el registro');

select tests.como_servicio();
select is(tests.kb_intento($q$update asistente.registro set respuesta = 'alterada' where true$q$), '42501', 'el registro no se modifica ni con la clave de servicio');
select is(tests.kb_intento($q$delete from asistente.registro where true$q$), '42501', 'el registro no se borra ni con la clave de servicio');
select is(tests.kb_intento($q$truncate asistente.registro$q$), '42501', 'ni se vacía');
select is(tests.kb_intento(format($q$insert into asistente.registro (conversacion_id, tenant_id, user_id, rol, pregunta, estado)
  values (%L, %L, %L, 'operario', 'p', 'inventado')$q$, tests.id('conv-9'), tests.id('tenant-a'), tests.id('user-operario-a'))),
  '23514', 'el estado del registro es de un conjunto cerrado');

-- Retención: la purga borra solo lo vencido.
insert into asistente.registro (id, conversacion_id, tenant_id, user_id, rol, pregunta, estado, conservar_hasta)
values (tests.id('reg-vencido'), tests.id('conv-4'), tests.id('tenant-a'), tests.id('user-operario-a'), 'operario',
        'Pregunta vencida', 'respondida', current_date - 1);
select is((select asistente.purgar_vencidos()), 1, 'la purga borra solo el registro vencido');
select is((select count(*)::int from asistente.registro), 3, 'y deja los vigentes');
select is(tests.kb_intento($q$delete from asistente.registro where true$q$), '42501', 'tras la purga el registro vuelve a estar cerrado');
select tests.actuar('operario', 'a');
select is(tests.kb_intento($q$select asistente.purgar_vencidos()$q$), '42501', 'la purga no la ejecuta un usuario de la API');

-- ---------------------------------------------------------------------------------------------
-- 9. Propuestas: el asistente propone, la persona decide
-- ---------------------------------------------------------------------------------------------
select tests.como_servicio();
insert into asistente.propuesta (id, tenant_id, user_id, registro_id, tipo, descripcion, parametros, expira_en) values
  (tests.id('prop-1'), tests.id('tenant-a'), tests.id('user-operario-a'), tests.id('reg-a-op'), 'solicitar_ausencia',
   'Solicitar un día de asuntos propios el lunes', '{"categoria": "asuntos_propios", "desde": "2026-12-21"}'::jsonb, now() + interval '1 day'),
  (tests.id('prop-2'), tests.id('tenant-a'), tests.id('user-operario-a'), null, 'ofrecer_turno',
   'Ofrecer el turno del martes', '{}'::jsonb, now() + interval '1 day'),
  (tests.id('prop-caducada'), tests.id('tenant-a'), tests.id('user-operario-a'), null, 'ofrecer_turno',
   'Propuesta vieja', '{}'::jsonb, now() - interval '1 minute');
select is(tests.kb_intento($q$insert into asistente.propuesta (tenant_id, user_id, tipo, descripcion)
  values (tests.id('tenant-a'), tests.id('user-operario-a'), 'evaluar_trabajador', 'Valorar el rendimiento')$q$), '23514',
  'el asistente no puede proponer acciones fuera de la lista cerrada (nada de evaluar a trabajadores)');
select is(tests.kb_intento($q$insert into asistente.propuesta (tenant_id, user_id, tipo, descripcion)
  values (tests.id('tenant-a'), tests.id('user-operario-a'), 'ofrecer_turno', 'abc')$q$), '23514', 'una propuesta lleva una descripción real');

select tests.actuar('operario', 'a');
select is(tests.kb_intento($q$insert into asistente.propuesta (tenant_id, user_id, tipo, descripcion)
  values (tests.id('tenant-a'), tests.id('user-operario-a'), 'ofrecer_turno', 'Propuesta forjada por el usuario')$q$),
  '42501', 'un usuario de la API no crea propuestas');
select is((select count(*)::int from asistente.propuesta), 3, 'el operario lee sus propuestas');
select is(tests.kb_intento(format($q$select asistente.decidir_propuesta(%L, 'ejecutada')$q$, tests.id('prop-1'))), '22023', 'la decisión es confirmar o rechazar');
select is((select estado from asistente.decidir_propuesta(tests.id('prop-1'), 'confirmada')), 'confirmada', 'el operario confirma su propuesta');
select isnt((select decidida_en from asistente.propuesta where id = tests.id('prop-1')), null, 'queda la fecha de decisión');
select is(tests.kb_intento(format($q$select asistente.decidir_propuesta(%L, 'rechazada')$q$, tests.id('prop-1'))), '23514', 'no se decide dos veces');
select is((select estado from asistente.decidir_propuesta(tests.id('prop-2'), 'rechazada')), 'rechazada', 'el operario rechaza otra');
select is((select estado from asistente.decidir_propuesta(tests.id('prop-caducada'), 'confirmada')), 'caducada', 'una propuesta caducada no se confirma');
select is(tests.kb_intento(format($q$select asistente.marcar_ejecutada(%L)$q$, tests.id('prop-2'))), 'P0002', 'solo se marca ejecutada una propuesta confirmada');
select is(tests.kb_intento(format($q$select asistente.marcar_ejecutada(%L)$q$, tests.id('prop-1'))), 'ok', 'la persona marca ejecutada la confirmada');
select is(tests.kb_intento(format($q$select asistente.marcar_ejecutada(%L)$q$, tests.id('prop-1'))), 'P0002', 'y solo una vez');
select is(tests.kb_intento($q$update asistente.propuesta set estado = 'confirmada' where true$q$), '42501', 'no se cambia el estado sin pasar por la función');

select tests.como_servicio();
insert into asistente.propuesta (id, tenant_id, user_id, tipo, descripcion)
values (tests.id('prop-3'), tests.id('tenant-a'), tests.id('user-operario-a'), 'ofrecer_turno', 'Otra propuesta del operario');
select tests.actuar('operario', 'b');
select is(tests.kb_intento(format($q$select asistente.decidir_propuesta(%L, 'confirmada')$q$, tests.id('prop-3'))), 'P0002',
  'un operario de B no decide una propuesta de A');
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento(format($q$select asistente.decidir_propuesta(%L, 'confirmada')$q$, tests.id('prop-3'))), 'P0002',
  'ni siquiera el administrador de A decide la propuesta de otra persona');
select is((select count(*)::int from asistente.propuesta), 4, 'pero el administrador con segundo factor las lee');
select tests.actuar('supervisor', 'a');
select is((select count(*)::int from asistente.propuesta), 0, 'el supervisor no lee las propuestas de otros');

-- ---------------------------------------------------------------------------------------------
-- 10. Correo: configuración por empresa, sin contraseña, y cola
-- ---------------------------------------------------------------------------------------------
select tests.actuar('admin_tenant', 'a', 'aal1');
select is(tests.kb_intento(format($q$insert into avisos.config_correo (tenant_id, host, puerto, usuario, remitente_email, secreto_ref)
  values (%L, 'smtp.empresa-a.invalid', 587, 'avisos', 'avisos@empresa-a.invalid', 'correo_smtp_a')$q$, tests.id('tenant-a'))),
  '42501', 'sin segundo factor el administrador no configura el correo');
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento(format($q$insert into avisos.config_correo (tenant_id, host, puerto, usuario, remitente_email, secreto_ref)
  values (%L, 'smtp.empresa-a.invalid', 587, 'avisos', 'avisos@empresa-a.invalid', 'correo_smtp_a')$q$, tests.id('tenant-a'))),
  'ok', 'el administrador de A guarda los datos de su servidor');
select is((select activo from avisos.config_correo), false, 'la configuración nace inactiva');
select is((select actualizado_por from avisos.config_correo), tests.id('user-admin_tenant-a'), 'se anota quién la cambió');
select is(tests.kb_intento(format($q$update avisos.config_correo set secreto_ref = 'mi contraseña es 1234' where tenant_id = %L$q$, tests.id('tenant-a'))),
  '23514', 'la referencia al secreto no admite una contraseña con espacios');
select is(tests.kb_intento(format($q$update avisos.config_correo set secreto_ref = 'clave@dominio.com' where tenant_id = %L$q$, tests.id('tenant-a'))),
  '23514', 'ni una dirección de correo');
select is(tests.kb_intento(format($q$update avisos.config_correo set host = 'host con espacios' where tenant_id = %L$q$, tests.id('tenant-a'))),
  '23514', 'el host es un nombre de host');
select is(tests.kb_intento(format($q$update avisos.config_correo set puerto = 70000 where tenant_id = %L$q$, tests.id('tenant-a'))),
  '23514', 'el puerto está entre 1 y 65535');
select is(tests.kb_intento(format($q$update avisos.config_correo set remitente_email = 'no-es-correo' where tenant_id = %L$q$, tests.id('tenant-a'))),
  '23514', 'el remitente es una dirección de correo');
select is(tests.kb_intento(format($q$update avisos.config_correo set activo = true where tenant_id = %L$q$, tests.id('tenant-a'))), 'ok', 'puede activarla');
select is(tests.kb_intento(format($q$insert into avisos.config_correo (tenant_id, host, puerto, usuario, remitente_email, secreto_ref)
  values (%L, 'smtp.b.invalid', 587, 'x', 'x@b.invalid', 'correo_b')$q$, tests.id('tenant-b'))), '42501', 'no configura el correo de B');
select is((select count(*)::int from information_schema.columns
            where table_schema = 'avisos' and table_name = 'config_correo' and column_name ~ 'contrase|password|pass'),
  0, 'la tabla no tiene ninguna columna para una contraseña');

select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from avisos.config_correo), 0, 'el administrador de B no ve la configuración de A');
select tests.actuar('supervisor', 'a');
select is((select count(*)::int from avisos.config_correo), 0, 'el supervisor no lee la configuración de correo');
select is(tests.kb_intento(format($q$update avisos.config_correo set host = 'otro.invalid' where tenant_id = %L$q$, tests.id('tenant-a'))), 'ok', 'ni la actualiza (0 filas)');
select tests.como_servicio();
select is((select host from avisos.config_correo), 'smtp.empresa-a.invalid', 'el host no cambió');
select tests.actuar('superadmin', 'a');
select is((select count(*)::int from avisos.config_correo), 0, 'el superadministrador sin soporte no la lee');

select tests.actuar('dispatcher', 'a');
select is(tests.kb_intento($q$select avisos.encolar('persona@ejemplo.invalid', 'Aviso de prueba', 'Cuerpo del aviso')$q$), 'ok', 'el dispatcher encola un aviso');
select tests.actuar('operario', 'a');
select is(tests.kb_intento($q$select avisos.encolar('persona@ejemplo.invalid', 'Aviso del operario', 'No debería')$q$), '42501', 'el operario no encola');
select is(tests.kb_intento($q$select avisos.encolar('no-es-correo', 'Asunto', 'Cuerpo')$q$), '42501', 'ni siquiera con datos erróneos');
select tests.actuar('supervisor', 'a');
select is(tests.kb_intento($q$select avisos.encolar('no-es-correo', 'Asunto', 'Cuerpo')$q$), '23514', 'un destinatario mal formado se rechaza');
select is(tests.kb_intento($q$insert into avisos.cola (tenant_id, creado_por, destinatario, asunto, cuerpo)
  values (tests.id('tenant-a'), tests.id('user-supervisor-a'), 'a@b.invalid', 'x', 'y')$q$), '42501', 'la cola no se escribe directamente');
select tests.actuar('admin_tenant', 'a');
select is((select count(*)::int from avisos.cola), 1, 'el administrador de A lee la cola');
select is((select estado from avisos.cola), 'en_cola', 'el aviso queda en cola, sin enviar');
select is((select tenant_id from avisos.cola), tests.id('tenant-a'), 'con el cliente del claim');
select is((select creado_por from avisos.cola), tests.id('user-dispatcher-a'), 'y el autor del claim');
select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from avisos.cola), 0, 'B no ve la cola de A');
select tests.actuar('dispatcher', 'a');
select is((select count(*)::int from avisos.cola), 0, 'el dispatcher no lee la cola');


-- ---------------------------------------------------------------------------------------------
-- 11. Capa api: lo único que alcanza la API pública
-- ---------------------------------------------------------------------------------------------
select tests.sin_sesion();
select is(tests.kb_intento($q$select api.kb_guardar('{"slug":"api-anonimo","titulo":"Anónimo","resumen":"Sin sesión no se guarda.","sectores":["limpieza"],"pasos":["x"]}'::jsonb)$q$),
  '42501', 'sin sesión no se guarda contenido');
select tests.actuar('operario', 'a');
select is(tests.kb_intento($q$select api.kb_guardar('{"slug":"api-operario","titulo":"Operario","resumen":"El operario no guarda.","sectores":["limpieza"],"pasos":["x"]}'::jsonb)$q$),
  '42501', 'el operario no guarda contenido por la API');
select cmp_ok((select count(*)::int from api.kb_buscar('legionela')), '>=', 1, 'el operario busca por la API');
select cmp_ok((select count(*)::int from api.kb_procedimientos where tenant_id is null), '>=', 60, 'y lee la biblioteca por la vista');
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento($q$select api.kb_guardar('{"slug":"api-nuevo","titulo":"Creado por la API","resumen":"Resumen creado por la API de A.","sectores":["limpieza"],"pasos":["Un paso."],"estado":"publicado"}'::jsonb)$q$),
  'ok', 'el administrador guarda contenido por la API');
select is((select tenant_id from api.kb_procedimientos where slug = 'api-nuevo'), tests.id('tenant-a'), 'con el cliente del claim, no del argumento');
select is(tests.kb_intento(format($q$select api.kb_guardar(jsonb_build_object('id', %L, 'titulo', 'Título editado por la API'))$q$, tests.pid('api-nuevo', 'a'))),
  'ok', 'lo edita');
select is((select version from api.kb_procedimientos where slug = 'api-nuevo'), 2, 'y sube la versión');
select is(tests.kb_intento(format($q$select api.kb_asignar(%L, 'todos')$q$, tests.pid('api-nuevo', 'a'))), 'ok', 'lo asigna por la API');
select is(tests.kb_intento(format($q$select api.kb_guardar_medio(jsonb_build_object('procedimiento_id', %L, 'tipo', 'imagen', 'url', 'https://ejemplo.invalid/x.png', 'titulo', 'Foto'))$q$, tests.pid('api-nuevo', 'a'))),
  'ok', 'cuelga un medio por la API');
select is((select count(*)::int from api.kb_medios where procedimiento_id = tests.pid('api-nuevo', 'a')), 1, 'y se ve en la vista de medios');
select tests.actuar('admin_tenant', 'b');
select is((select count(*)::int from api.kb_procedimientos where slug = 'api-nuevo'), 0, 'B no ve el contenido de A por la vista');
select is(tests.kb_intento(format($q$select api.kb_guardar(jsonb_build_object('id', %L, 'titulo', 'Robado'))$q$, tests.pid('api-nuevo', 'a'))),
  'P0002', 'B no edita el contenido de A por la API');
select is(tests.kb_intento(format($q$select api.kb_borrar(%L)$q$, tests.pid('api-nuevo', 'a'))), 'ok', 'B intenta borrar el de A');
select tests.actuar('admin_tenant', 'a');
select is((select count(*)::int from api.kb_procedimientos where slug = 'api-nuevo'), 1, 'y no lo consigue');
select is((select count(*)::int from api.kb_asignaciones), 7, 'las asignaciones de A se ven por la vista');
select tests.actuar('operario', 'a');
select is((select count(*)::int from api.kb_asignados()), 4, 'el operario recibe también lo que el administrador asignó por la API');
select tests.actuar('operario', 'b');
select is((select count(*)::int from api.kb_asignaciones), 0, 'B no ve asignaciones de A por la vista');

-- Funciones que solo puede ejecutar el servicio.
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento(format($q$select api.asistente_registrar(jsonb_build_object('conversacion_id', %L, 'tenant_id', %L, 'user_id', %L, 'rol', 'operario', 'pregunta', 'forjada', 'estado', 'respondida'))$q$,
  tests.id('conv-x'), tests.id('tenant-a'), tests.id('user-operario-a'))), '42501', 'un usuario no ejecuta api.asistente_registrar');
select is(tests.kb_intento($q$select api.asistente_proponer('{}'::jsonb)$q$), '42501', 'ni api.asistente_proponer');
select is(tests.kb_intento($q$select api.asistente_purgar()$q$), '42501', 'ni la purga');
select tests.como_servicio();
select is(tests.kb_intento(format($q$select api.asistente_registrar(jsonb_build_object('id', %L, 'conversacion_id', %L, 'tenant_id', %L, 'user_id', %L, 'rol', 'operario', 'pregunta', 'Pregunta por la API', 'respuesta', 'Respuesta', 'estado', 'respondida', 'modelo', 'claude-sonnet-5-5', 'tokens_entrada', 10, 'tokens_salida', 5, 'duracion_ms', 123))$q$,
  tests.id('reg-api'), tests.id('conv-api'), tests.id('tenant-a'), tests.id('user-operario-a'))), 'ok', 'el servicio registra por la API');
select is(tests.kb_intento(format($q$select api.asistente_proponer(jsonb_build_object('tenant_id', %L, 'user_id', %L, 'registro_id', %L, 'tipo', 'ofrecer_turno', 'descripcion', 'Ofrecer el turno del jueves'))$q$,
  tests.id('tenant-a'), tests.id('user-operario-a'), tests.id('reg-api'))), 'ok', 'y registra la propuesta');
select is(tests.kb_intento(format($q$select api.asistente_proponer(jsonb_build_object('tenant_id', %L, 'user_id', %L, 'tipo', 'borrar_fichajes', 'descripcion', 'Borrar fichajes antiguos'))$q$,
  tests.id('tenant-a'), tests.id('user-operario-a'))), '23514', 'el servicio tampoco puede registrar una acción fuera de la lista');
select tests.actuar('operario', 'a');
select is((select count(*)::int from api.asistente_registro where id = tests.id('reg-api')), 1, 'el operario ve su registro por la vista');
select is((select estado from api.asistente_propuestas where descripcion = 'Ofrecer el turno del jueves'), 'propuesta', 'y su propuesta pendiente');
select is((select (api.asistente_decidir(
  (select id from api.asistente_propuestas where descripcion = 'Ofrecer el turno del jueves'), 'confirmada')) ->> 'estado'),
  'confirmada', 'la confirma por la API');
select is(tests.kb_intento(format($q$select api.asistente_ejecutada(%L)$q$,
  (select id from api.asistente_propuestas where descripcion = 'Ofrecer el turno del jueves'))), 'ok', 'y la marca ejecutada');
select tests.actuar('operario', 'b');
select is((select count(*)::int from api.asistente_registro), 1, 'el operario de B ve solo su registro por la vista');

-- Correo por la API.
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento($q$select api.guardar_correo('{"host":"smtp.nuevo.invalid","puerto":465,"seguridad":"tls","usuario":"u","remitente_email":"r@nuevo.invalid","secreto_ref":"secreto_nuevo"}'::jsonb)$q$),
  'ok', 'el administrador actualiza su configuración de correo por la API');
select is((select host from api.correo_config), 'smtp.nuevo.invalid', 'y la vista lo muestra');
select is(tests.kb_intento($q$select api.guardar_correo('{"host":"smtp.nuevo.invalid","puerto":465,"usuario":"u","remitente_email":"r@nuevo.invalid","secreto_ref":"mi clave 1234"}'::jsonb)$q$),
  '23514', 'sin contraseñas en la referencia al secreto');
select tests.actuar('supervisor', 'a');
select is(tests.kb_intento($q$select api.guardar_correo('{"host":"x.invalid","puerto":25,"usuario":"u","remitente_email":"r@x.invalid","secreto_ref":"secreto_x"}'::jsonb)$q$),
  '42501', 'el supervisor no configura el correo');
select is(tests.kb_intento($q$select api.encolar_aviso('persona@ejemplo.invalid', 'Aviso por la API', 'Cuerpo')$q$), 'ok', 'el supervisor encola un aviso por la API');
select tests.actuar('admin_tenant', 'a');
select is((select count(*)::int from api.avisos_cola), 2, 'el administrador ve los dos avisos en cola');

-- Los esquemas internos no son alcanzables por la API: su única puerta es api.
select is(
  (select count(*)::int from information_schema.routines r
    where r.routine_schema = 'api' and r.routine_name like 'asistente_%'
      and has_function_privilege('authenticated', format('api.%I(%s)', r.routine_name,
          (select string_agg(format_type(t, null), ',') from unnest((select proargtypes::oid[] from pg_proc pp where pp.oid = (r.specific_name::regproc)::oid)) t))::regprocedure, 'execute')
      and r.routine_name in ('asistente_registrar', 'asistente_proponer', 'asistente_purgar')),
  0, 'ninguna función de escritura del asistente es ejecutable por authenticated');

-- ---------------------------------------------------------------------------------------------
-- 9. Puertas de módulo (D-092): sin el módulo contratado no se escribe, y lo ya registrado se lee
-- ---------------------------------------------------------------------------------------------
reset role;
delete from core.modulo_tenant where tenant_id = tests.id('tenant-a') and modulo in ('base_conocimiento', 'asistente_ia');
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento($q$select api.kb_guardar('{"slug":"sin-modulo","titulo":"Sin módulo","resumen":"x"}'::jsonb)$q$), '42501',
  'sin base_conocimiento el administrador no crea contenido propio');
select is(tests.kb_intento(format($q$select api.kb_copiar(%L)$q$, tests.pid('a-calibrar-maquina-azul', 'a'))), '42501', 'ni copia de la biblioteca');
select is(tests.kb_intento(format($q$select api.kb_borrar(%L)$q$, tests.pid('a-calibrar-maquina-azul', 'a'))), '42501', 'ni borra');
select is(tests.kb_intento(format($q$select api.kb_asignar(%L, 'todos')$q$, tests.pid('a-calibrar-maquina-azul', 'a'))), '42501', 'ni asigna');
select is(tests.kb_intento($q$select api.kb_quitar_asignacion(gen_random_uuid())$q$), '42501', 'ni quita asignaciones');
select is(tests.kb_intento(format($q$select api.kb_guardar_medio(jsonb_build_object('procedimiento_id', %L, 'tipo', 'imagen', 'url', 'https://x.invalid/a.png', 'titulo', 't', 'autor', 'a', 'licencia', 'CC0'))$q$,
  tests.pid('a-calibrar-maquina-azul', 'a'))), '42501', 'ni cuelga medios');
select is(tests.kb_intento($q$select api.kb_borrar_medio(gen_random_uuid())$q$), '42501', 'ni los quita');
select is((select count(*)::int from api.kb_procedimientos where slug = 'a-calibrar-maquina-azul'), 1, 'pero lo que ya tenía se sigue leyendo');
select cmp_ok((select count(*)::int from api.kb_procedimientos where tenant_id is null), '>', 0, 'y la biblioteca de plataforma se lee sin módulo');
select cmp_ok((select count(*)::int from api.kb_buscar('mascarilla')), '>=', 0, 'y se busca sin módulo');
select is(tests.kb_intento($q$select api.guardar_correo('{"host":"x.invalid","puerto":25,"usuario":"u","remitente_email":"r@x.invalid","secreto_ref":"secreto_x"}'::jsonb)$q$), '42501',
  'sin asistente_ia no se configura el correo');
select is(tests.kb_intento($q$select api.encolar_aviso('persona@ejemplo.invalid', 'Aviso', 'Cuerpo')$q$), '42501', 'ni se encolan avisos');
select is(tests.kb_intento($q$select api.asistente_decidir(gen_random_uuid(), 'confirmada')$q$), '42501', 'ni se deciden propuestas del asistente');
select is(tests.kb_intento($q$select api.asistente_ejecutada(gen_random_uuid())$q$), '42501', 'ni se marcan ejecutadas');
select is((select count(*)::int from api.asistente_registro) >= 0, true, 'el registro anterior del asistente se sigue leyendo');
select tests.como_servicio();
select is(tests.kb_intento(format($q$select api.asistente_registrar(jsonb_build_object('conversacion_id', %L, 'tenant_id', %L, 'user_id', %L, 'rol', 'operario', 'pregunta', 'sin módulo', 'estado', 'respondida'))$q$,
  tests.id('conv-sm'), tests.id('tenant-a'), tests.id('user-operario-a'))), '42501', 'el servicio no registra preguntas de un cliente sin asistente_ia');
select is(tests.kb_intento(format($q$select api.asistente_proponer(jsonb_build_object('tenant_id', %L, 'user_id', %L, 'tipo', 'ofrecer_turno', 'descripcion', 'Sin módulo'))$q$,
  tests.id('tenant-a'), tests.id('user-operario-a'))), '42501', 'ni crea propuestas');
select is(tests.kb_intento(format($q$select api.asistente_registrar(jsonb_build_object('conversacion_id', %L, 'tenant_id', %L, 'user_id', %L, 'rol', 'operario', 'pregunta', 'con módulo', 'estado', 'respondida'))$q$,
  tests.id('conv-cm'), tests.id('tenant-b'), tests.id('user-operario-b'))), 'ok', 'y el de otro cliente que sí lo tiene sigue registrando');
reset role;
insert into core.modulo_tenant (tenant_id, modulo, activo) values (tests.id('tenant-a'), 'base_conocimiento', true);
select tests.actuar('admin_tenant', 'a');
select is(tests.kb_intento($q$select api.kb_guardar('{"slug":"con-modulo","titulo":"Con módulo","resumen":"Resumen con módulo.","sectores":["limpieza"],"pasos":["Un paso."]}'::jsonb)$q$), 'ok',
  'al contratar el módulo vuelve a poder escribir');
select is(tests.kb_intento(format($q$select api.kb_borrar(%L)$q$, tests.pid('con-modulo', 'a'))), 'ok',
  'con solo base_conocimiento también borra: cada puerta mira su módulo');
select is(tests.kb_intento($q$select api.guardar_correo('{"host":"x.invalid","puerto":25,"usuario":"u","remitente_email":"r@x.invalid","secreto_ref":"secreto_x"}'::jsonb)$q$), '42501',
  'y el asistente sigue apagado aparte');
select is((select has_function_privilege('anon', 'kb.puerta_modulo(text)', 'execute') or has_function_privilege('public', 'kb.puerta_modulo(text)', 'execute')), false,
  'la puerta de módulo de la API no la ejecutan anon ni public');
select is(has_function_privilege('authenticated', 'kb.puerta_modulo(text)', 'execute'), true, 'y la ejecuta authenticated, como las funciones de api que la llaman');

select * from finish();
rollback;
