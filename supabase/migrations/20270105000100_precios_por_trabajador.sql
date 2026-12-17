-- Precio por trabajador activo y mes en tres planes (más el plan Gratis), modalidades mensual, anual y
-- trienal, paquetes de instalación, complementos por empresa y listas de precios por mercado
-- (bloque PRECIOS, decisiones D-PRE-1 a D-PRE-20 de docs/REGISTRO_DE_DECISIONES.md).
--
-- Sustituye al modelo anterior de la migración 20261219000100 («base por centro más módulos por
-- centro»). Reglas que impone esta migración:
--  1. Las reglas y los precios son DATOS versionados (cobro.mercado, cobro.plan, cobro.plan_modulo,
--     cobro.modalidad, cobro.paquete_instalacion, cobro.complemento, cobro.lista_precios, cobro.precio).
--     La semilla está generada desde el único archivo de datos
--     supabase/functions/_shared/cobro/datos_cobro.json (scripts/cobro-semilla.mjs) y una prueba
--     comprueba que coincide. Una lista de precios vigente es de solo lectura: un precio nuevo es una
--     versión nueva. Solo «España y Europa» (EUR) lleva precios; Colombia, México y Estados Unidos
--     existen como mercados sin lista, para añadirlos sin tocar código.
--  2. La equivalencia plan a módulos vive en cobro.plan_modulo. «encendido» lo enciende el cobro al
--     aplicar el plan; «disponible» es un derecho que el cobro no enciende solo (los módulos de clase
--     política endurecen una regla del cliente y los decide la plataforma).
--  3. El plan de cada empresa está en cobro.plan_tenant. Los límites del plan Gratis (5 trabajadores
--     activos y 1 centro) y el tope de trabajadores de un prepago los impone la base de datos con
--     disparadores sobre core.trabajador y core.sede, no la interfaz. Un cliente sin fila en
--     plan_tenant no tiene límites (datos de pruebas y de plataforma); las altas nuevas de la plataforma
--     nacen en Gratis y las empresas que ya existían conservan todos sus módulos: la migración les asigna
--     el plan más bajo que cubre lo que tenían, con un mínimo de Esencial, y no apaga nada.
--  4. El estado de cobro lo cambia solo el webhook (cobro.aplicar_evento); la cantidad de asientos se
--     sincroniza con una cola (cobro.cola_asientos) que llenan las altas y bajas de trabajadores.
--  5. La búsqueda externa del asistente solo se enciende en planes que la incluyen (disparador sobre
--     ia_externa.config). La retención de fotos de fichaje del plan Gratis (90 días) la aplica
--     cobro.purgar_fotos_por_plan, sin tocar la purga del bloque de fichaje.

-- ---------------------------------------------------------------------------------------------
-- 0. Módulos de los complementos (sin funciones detrás todavía: son las puertas que abrirán)
-- ---------------------------------------------------------------------------------------------
insert into core.modulo_catalogo (modulo, nombre, descripcion, clase) values
  ('api_webhooks', 'API con claves y webhooks',
   'Complemento de pago: claves de acceso a la API y avisos por webhook a los sistemas de la empresa.', 'funcional'),
  ('conector_gestoria', 'Conector y exportaciones a gestoría',
   'Complemento de pago: perfiles de exportación editables para el programa de la gestoría.', 'funcional'),
  ('firma_avanzada', 'Firma electrónica avanzada de documentos',
   'Complemento de pago: firma avanzada de documentos con orden de firmantes y sello de tiempo.', 'funcional');

-- ---------------------------------------------------------------------------------------------
-- 1. Datos de plataforma (sin tenant_id: lista de producto, solo lectura para la API)
-- ---------------------------------------------------------------------------------------------
create table cobro.mercado (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,40}$'),
  nombre text not null check (length(btrim(nombre)) > 0),
  region text not null,
  paises text[] not null default '{}' check (cardinality(paises) = 0 or paises::text !~ '[^A-Z{},]'),
  por_defecto boolean not null default false,
  moneda text not null check (moneda ~ '^[a-z]{3}$'),
  impuesto_nombre text not null,
  impuesto_tratamiento text not null check (impuesto_tratamiento in ('excluido', 'incluido', 'por_definir')),
  impuesto_nota text not null default '',
  -- Sociedad que vende en este mercado; nula mientras el estudio del propietario no la fije.
  entidad_vendedora text,
  -- Alias de la cuenta de cobro de esa entidad; las claves de Stripe se buscan por alias en los secretos.
  cuenta_cobro text not null check (cuenta_cobro ~ '^[a-z][a-z0-9_]{1,40}$'),
  estado text not null check (estado in ('activo', 'sin_precios', 'pausado')),
  creado_en timestamptz not null default now()
);
create unique index mercado_unico_por_defecto on cobro.mercado ((true)) where por_defecto;

create table cobro.plan (
  id text primary key check (id ~ '^[a-z]+$'),
  nombre text not null,
  orden int not null unique,
  de_pago boolean not null,
  equivale_a text references cobro.plan (id),
  hereda text references cobro.plan (id),
  max_trabajadores int check (max_trabajadores is null or max_trabajadores >= 1),
  max_centros int check (max_centros is null or max_centros >= 1),
  busqueda_externa boolean not null default false,
  fotos_dias int check (fotos_dias is null or fotos_dias >= 1),
  resumen text not null default ''
);

create table cobro.plan_modulo (
  plan text not null references cobro.plan (id),
  modulo text not null references core.modulo_catalogo (modulo),
  modo text not null check (modo in ('encendido', 'disponible')),
  primary key (plan, modulo)
);

create table cobro.modalidad (
  id text primary key check (id ~ '^[a-z]+$'),
  nombre text not null,
  descripcion text not null,
  pago text not null check (pago in ('suscripcion', 'prepago')),
  intervalo text check (intervalo in ('month', 'year')),
  meses_cubiertos int not null check (meses_cubiertos >= 1),
  meses_pagados int not null check (meses_pagados >= 1 and meses_pagados <= meses_cubiertos),
  descuento_pct numeric check (descuento_pct is null or (descuento_pct >= 0 and descuento_pct < 100)),
  permanencia_meses int not null default 0 check (permanencia_meses >= 0),
  instalacion_permitida boolean not null
);
create table cobro.modalidad_plan (
  modalidad text not null references cobro.modalidad (id),
  plan text not null references cobro.plan (id),
  primary key (modalidad, plan)
);

create table cobro.paquete_instalacion (
  id text primary key check (id ~ '^[a-z]+$'),
  nombre text not null,
  descripcion text not null,
  trabajadores_incluidos int check (trabajadores_incluidos is null or trabajadores_incluidos >= 1),
  maximo_trabajadores int check (maximo_trabajadores is null or maximo_trabajadores >= 1),
  a_presupuesto boolean not null default false
);

create table cobro.complemento (
  id text primary key check (id ~ '^[a-z][a-z0-9_]+$'),
  nombre text not null,
  descripcion text not null
);
create table cobro.complemento_modulo (
  complemento text not null references cobro.complemento (id),
  modulo text not null references core.modulo_catalogo (modulo),
  modo text not null check (modo in ('encendido', 'disponible')),
  primary key (complemento, modulo)
);

create table cobro.lista_precios (
  mercado text not null references cobro.mercado (id),
  version int not null check (version >= 1),
  vigente_desde date not null,
  estado text not null default 'borrador' check (estado in ('borrador', 'vigente', 'retirada')),
  fuente text not null default '',
  primary key (mercado, version)
);
-- Una sola lista vigente por mercado.
create unique index lista_precios_una_vigente on cobro.lista_precios (mercado) where estado = 'vigente';

create table cobro.precio (
  mercado text not null,
  version int not null,
  concepto text not null check (concepto in ('trabajador_mes', 'minimo_mes', 'complemento_mes', 'instalacion_base', 'instalacion_extra')),
  referencia text not null check (length(btrim(referencia)) > 0),
  importe_centimos int not null check (importe_centimos >= 0),
  fuente text not null default 'propietario' check (fuente in ('propietario', 'provisional')),
  primary key (mercado, version, concepto, referencia),
  foreign key (mercado, version) references cobro.lista_precios (mercado, version)
);

-- Una lista vigente o retirada es de solo lectura; solo cambia su estado en el orden borrador,
-- vigente, retirada. Un precio nuevo es una versión nueva.
create function cobro.proteger_lista() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if old.estado <> 'borrador' then
      raise exception 'Una lista de precios % no se borra', old.estado using errcode = '23514';
    end if;
    return old;
  end if;
  if old.estado = 'retirada' and new.estado <> 'retirada' then
    raise exception 'Una lista retirada no vuelve a estar vigente' using errcode = '23514';
  end if;
  if old.estado = 'vigente' and new.estado = 'borrador' then
    raise exception 'Una lista vigente no vuelve a borrador' using errcode = '23514';
  end if;
  if (new.mercado, new.version, new.vigente_desde, new.fuente) is distinct from (old.mercado, old.version, old.vigente_desde, old.fuente)
     and old.estado <> 'borrador' then
    raise exception 'Una lista de precios vigente es de solo lectura: cree una versión nueva' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger proteger before update or delete on cobro.lista_precios for each row execute function cobro.proteger_lista();

create function cobro.proteger_precio() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp
as $$
declare
  v_estado text;
begin
  select l.estado into v_estado from cobro.lista_precios l
   where l.mercado = coalesce(new.mercado, old.mercado) and l.version = coalesce(new.version, old.version);
  if v_estado is distinct from 'borrador' then
    raise exception 'Los precios de una lista % son de solo lectura: cree una versión nueva', coalesce(v_estado, 'inexistente') using errcode = '23514';
  end if;
  return coalesce(new, old);
end
$$;
create trigger proteger before insert or update or delete on cobro.precio for each row execute function cobro.proteger_precio();

-- ---------------------------------------------------------------------------------------------
-- 2. Semilla (generada desde datos_cobro.json: no se edita a mano)
-- ---------------------------------------------------------------------------------------------
-- SEMILLA-COBRO-INICIO
insert into cobro.mercado (id, nombre, region, paises, por_defecto, moneda, impuesto_nombre, impuesto_tratamiento, impuesto_nota, entidad_vendedora, cuenta_cobro, estado) values
  ('es_europa', 'España y Europa', 'Europa', array['ES', 'AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK']::text[], true, 'eur', 'IVA', 'excluido', 'Los importes van sin IVA; el IVA se calcula aparte según el país y el tipo de cliente.', 'Entidad vendedora de España y Europa (por definir)', 'principal', 'activo'),
  ('colombia', 'Colombia', 'Latinoamérica', array['CO']::text[], false, 'cop', 'IVA', 'por_definir', 'Pendiente del estudio de mercado y de la sociedad vendedora.', null, 'colombia', 'sin_precios'),
  ('mexico', 'México', 'Latinoamérica', array['MX']::text[], false, 'mxn', 'IVA', 'por_definir', 'Pendiente del estudio de mercado y de la sociedad vendedora.', null, 'mexico', 'sin_precios'),
  ('estados_unidos', 'Estados Unidos', 'América del Norte', array['US']::text[], false, 'usd', 'Sales tax', 'por_definir', 'Pendiente del estudio de mercado y de la sociedad vendedora.', null, 'estados_unidos', 'sin_precios');
insert into cobro.plan (id, nombre, orden, de_pago, max_trabajadores, max_centros, busqueda_externa, fotos_dias, resumen) values
  ('gratis', 'Gratis', 0, false, 5, 1, false, 90, 'Para probar con un equipo pequeño, sin tarjeta.'),
  ('esencial', 'Esencial', 1, true, null, null, false, null, 'El fichaje y el registro de la jornada.'),
  ('profesional', 'Profesional', 2, true, null, null, false, null, 'Planificación, ausencias y nómina.'),
  ('completo', 'Completo', 3, true, null, null, true, null, 'Operaciones de campo y control reforzado.');
update cobro.plan set equivale_a = 'esencial', hereda = null where id = 'gratis';
update cobro.plan set equivale_a = null, hereda = 'esencial' where id = 'profesional';
update cobro.plan set equivale_a = null, hereda = 'profesional' where id = 'completo';
insert into cobro.plan_modulo (plan, modulo, modo) values
  ('esencial', 'metodos_fichaje', 'encendido'),
  ('esencial', 'base_conocimiento', 'encendido'),
  ('esencial', 'asistente_ia', 'encendido'),
  ('esencial', 'pausas', 'encendido'),
  ('profesional', 'ausencias', 'encendido'),
  ('profesional', 'cuadrantes', 'encendido'),
  ('profesional', 'ofertas_turno', 'encendido'),
  ('profesional', 'cierre_nomina', 'encendido'),
  ('profesional', 'firma_hojas', 'encendido'),
  ('profesional', 'documentos_empleado', 'encendido'),
  ('profesional', 'equipo', 'encendido'),
  ('completo', 'rondas', 'encendido'),
  ('completo', 'activos', 'encendido'),
  ('completo', 'visitas', 'encendido'),
  ('completo', 'rentabilidad', 'encendido'),
  ('completo', 'placas_nfc', 'encendido'),
  ('completo', 'pases_temporales', 'encendido'),
  ('completo', 'dispositivo_registrado_obligatorio', 'disponible');
insert into cobro.modalidad (id, nombre, descripcion, pago, intervalo, meses_cubiertos, meses_pagados, descuento_pct, permanencia_meses, instalacion_permitida) values
  ('mensual', 'Mensual', 'Autogestionada, sin instalación y con contrato mínimo de 6 meses. Solo para Esencial y Profesional.', 'suscripcion', 'month', 1, 1, 0, 6, false),
  ('anual', 'Anual prepagada', 'Se pagan 10 meses por 12, en una sola factura al año.', 'suscripcion', 'year', 12, 10, null, 0, true),
  ('trienal', 'Trienal prepagada', '25 % de descuento sobre doce meses por tres años, en un único pago. Cubre el número de trabajadores contratado.', 'prepago', null, 36, 27, 25, 0, true);
insert into cobro.modalidad_plan (modalidad, plan) values
  ('mensual', 'esencial'),
  ('mensual', 'profesional'),
  ('anual', 'esencial'),
  ('anual', 'profesional'),
  ('anual', 'completo'),
  ('trienal', 'esencial'),
  ('trienal', 'profesional'),
  ('trienal', 'completo');
insert into cobro.paquete_instalacion (id, nombre, descripcion, trabajadores_incluidos, maximo_trabajadores, a_presupuesto) values
  ('autoservicio', 'Autoservicio', 'Alta en línea, importación por Excel y guías.', null, null, false),
  ('guiada', 'Guiada', 'Configuración de sedes y turnos, carga de la plantilla y una hora de formación a distancia.', 20, null, false),
  ('completa', 'Completa', 'Todo lo de la guiada, con importación de historial, tres sesiones de formación y revisión a los 30 días.', 50, 50, false),
  ('presencial', 'Presencial', 'Visita en el centro, a presupuesto.', null, null, true);
insert into cobro.complemento (id, nombre, descripcion) values
  ('api_webhooks', 'API con claves y webhooks', 'Claves de acceso a la API y avisos por webhook a los sistemas de la empresa.'),
  ('conector_gestoria', 'Conector y exportaciones a gestoría', 'Perfiles de exportación editables para el programa de la gestoría.'),
  ('firma_avanzada', 'Firma electrónica avanzada de documentos', 'Firma avanzada de documentos de la empresa, con orden de firmantes y sello de tiempo.');
insert into cobro.complemento_modulo (complemento, modulo, modo) values
  ('api_webhooks', 'api_webhooks', 'encendido'),
  ('conector_gestoria', 'conector_gestoria', 'encendido'),
  ('firma_avanzada', 'firma_avanzada', 'encendido');
insert into cobro.lista_precios (mercado, version, vigente_desde, estado, fuente) values
  ('es_europa', 1, '2027-01-05', 'borrador', 'Decisión del propietario del 2026-12-17; los complementos son importes provisionales.');
insert into cobro.precio (mercado, version, concepto, referencia, importe_centimos, fuente) values
  ('es_europa', 1, 'trabajador_mes', 'esencial', 149, 'propietario'),
  ('es_europa', 1, 'trabajador_mes', 'profesional', 320, 'propietario'),
  ('es_europa', 1, 'trabajador_mes', 'completo', 520, 'propietario'),
  ('es_europa', 1, 'minimo_mes', 'esencial', 1500, 'propietario'),
  ('es_europa', 1, 'minimo_mes', 'profesional', 2900, 'propietario'),
  ('es_europa', 1, 'minimo_mes', 'completo', 2900, 'propietario'),
  ('es_europa', 1, 'complemento_mes', 'api_webhooks', 1900, 'provisional'),
  ('es_europa', 1, 'complemento_mes', 'conector_gestoria', 900, 'provisional'),
  ('es_europa', 1, 'complemento_mes', 'firma_avanzada', 900, 'provisional'),
  ('es_europa', 1, 'instalacion_base', 'guiada', 14900, 'propietario'),
  ('es_europa', 1, 'instalacion_extra', 'guiada', 200, 'propietario'),
  ('es_europa', 1, 'instalacion_base', 'completa', 39900, 'propietario');
update cobro.lista_precios set estado = 'vigente' where mercado = 'es_europa' and version = 1;
-- SEMILLA-COBRO-FIN


-- ---------------------------------------------------------------------------------------------
-- 3. Datos por empresa
-- ---------------------------------------------------------------------------------------------
create table cobro.plan_tenant (
  tenant_id uuid primary key references core.tenant (id) on delete restrict,
  plan text not null references cobro.plan (id),
  modalidad text references cobro.modalidad (id),
  mercado text not null references cobro.mercado (id),
  -- Tope de trabajadores activos distinto del del plan (un prepago cubre los que pagó). Nulo: el del plan.
  trabajadores_max int check (trabajadores_max is null or trabajadores_max >= 1),
  -- gratis: plan por defecto; suscripcion: lo fija el webhook; migracion: asignado al migrar una empresa
  -- que ya existía, sin suscripción; plataforma: lo fijó la plataforma a mano.
  fuente text not null check (fuente in ('gratis', 'suscripcion', 'migracion', 'plataforma')),
  -- Módulos que el cobro tiene encendidos por este plan: lo único que el cobro puede apagar.
  modulos_aplicados text[] not null default '{}',
  actualizado_en timestamptz not null default now()
);

create table cobro.cola_asientos (
  tenant_id uuid primary key references core.tenant (id) on delete cascade,
  pendiente boolean not null default true,
  marcada_en timestamptz not null default now(),
  sincronizada_en timestamptz,
  intentos int not null default 0,
  ultimo_error text
);

-- ---------------------------------------------------------------------------------------------
-- 4. Suscripción y sesión de Checkout con el modelo nuevo
-- ---------------------------------------------------------------------------------------------
alter table cobro.suscripcion drop constraint suscripcion_plan_check;
alter table cobro.suscripcion drop constraint suscripcion_centros_check;
alter table cobro.suscripcion drop constraint suscripcion_stripe_subscription_id_check;
alter table cobro.suscripcion alter column plan drop default;
alter table cobro.suscripcion alter column centros drop not null;
comment on column cobro.suscripcion.centros is 'Obsoleto: el modelo anterior cobraba por centro. Se conserva el dato antiguo.';
comment on column cobro.suscripcion.total_mensual_centimos is 'Total recurrente de un periodo de facturación (mensual, anual o trienal), con el ajuste a la mínima.';
alter table cobro.suscripcion
  add column trabajadores int check (trabajadores is null or trabajadores >= 1),
  add column modalidad text not null default 'mensual' references cobro.modalidad (id),
  add column complementos text[] not null default '{}',
  add column origen text not null default 'suscripcion' check (origen in ('suscripcion', 'prepago')),
  add column asientos_item_id text check (asientos_item_id is null or asientos_item_id ~ '^si_[A-Za-z0-9]+$'),
  add column permanencia_hasta timestamptz,
  add column mercado text not null default 'es_europa' references cobro.mercado (id);
alter table cobro.suscripcion add constraint suscripcion_referencia_check check (stripe_subscription_id ~ '^(sub|cs)_[A-Za-z0-9_]+$');

alter table cobro.sesion_checkout drop constraint sesion_checkout_plan_check;
alter table cobro.sesion_checkout drop constraint sesion_checkout_centros_check;
alter table cobro.sesion_checkout alter column plan drop default;
alter table cobro.sesion_checkout alter column centros drop not null;
alter table cobro.sesion_checkout
  add column trabajadores int check (trabajadores is null or trabajadores >= 1),
  add column modalidad text not null default 'mensual' references cobro.modalidad (id),
  add column instalacion text references cobro.paquete_instalacion (id),
  add column complementos text[] not null default '{}',
  add column modo text not null default 'subscription' check (modo in ('subscription', 'payment')),
  add column total_unico_centimos int not null default 0 check (total_unico_centimos >= 0),
  add column mercado text not null default 'es_europa' references cobro.mercado (id);

-- Las filas de antes del cambio (solo modo de prueba) pasan a un plan del modelo nuevo más abajo.
-- Una vez migradas, el plan es siempre uno de los de pago.
-- ---------------------------------------------------------------------------------------------
-- 5. Funciones de consulta del catálogo
-- ---------------------------------------------------------------------------------------------
-- Cadena de planes de la que hereda uno (el propio primero). Gratis equivale a Esencial.
create function cobro.cadena_plan(p_plan text) returns text[]
language sql stable set search_path = pg_catalog, pg_temp
as $$
  with recursive c (id, siguiente, n) as (
    select p.id, coalesce(p.equivale_a, p.hereda), 1 from cobro.plan p where p.id = p_plan
    union all
    select p.id, coalesce(p.equivale_a, p.hereda), c.n + 1 from cobro.plan p join c on p.id = c.siguiente where c.n < 10)
  select coalesce(array_agg(id order by n), '{}') from c
$$;

-- Módulos de un plan con lo heredado. p_modo: 'encendido', 'disponible' o nulo (todos).
create function cobro.modulos_plan(p_plan text, p_modo text default null) returns text[]
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array_agg(distinct m.modulo order by m.modulo), '{}')
    from cobro.plan_modulo m
   where m.plan = any (cobro.cadena_plan(p_plan))
     and (p_modo is null or m.modo = p_modo)
$$;

create function cobro.modulos_complementos(p_complementos text[]) returns text[]
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select coalesce(array_agg(distinct m.modulo order by m.modulo), '{}')
    from cobro.complemento_modulo m where m.complemento = any (coalesce(p_complementos, '{}')) and m.modo = 'encendido'
$$;

-- Plan de pago más bajo cuyos módulos cubren los dados; «completo» si alguno no está en ningún plan.
create function cobro.plan_minimo(p_modulos text[]) returns text
language plpgsql stable set search_path = pg_catalog, pg_temp
as $$
declare
  p record;
begin
  for p in select x.id from cobro.plan x where x.de_pago order by x.orden loop
    if not exists (select 1 from unnest(coalesce(p_modulos, '{}')) m where m <> all (cobro.modulos_plan(p.id))) then
      return p.id;
    end if;
  end loop;
  return (select x.id from cobro.plan x where x.de_pago order by x.orden desc limit 1);
end
$$;

create function cobro.mercado_de_pais(p_pais text) returns text
language sql stable set search_path = pg_catalog, pg_temp
as $$
  select coalesce((select m.id from cobro.mercado m where upper(p_pais) = any (m.paises) order by m.id limit 1),
                  (select m.id from cobro.mercado m where m.por_defecto))
$$;

create function cobro.trabajadores_activos(p_tenant uuid) returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select count(*)::int from core.trabajador t where t.tenant_id = p_tenant and t.estado = 'activo'
$$;

create function cobro.centros(p_tenant uuid) returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select count(*)::int from core.sede s where s.tenant_id = p_tenant
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Aplicar un plan a una empresa (encender y apagar módulos, dejar el plan)
-- ---------------------------------------------------------------------------------------------
-- Interna. Enciende los módulos «encendido» del plan y de los complementos y apaga solo los que el
-- propio cobro había encendido y ya no corresponden. Un módulo que la plataforma dio por contrato no
-- se registra como del cobro, de modo que nunca se apaga desde aquí.
create function cobro.aplicar_plan(p_tenant uuid, p_plan text, p_complementos text[], p_ref text, p_fuente text,
                                   p_modalidad text, p_max_trabajadores int) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_prev cobro.plan_tenant%rowtype;
  v_deben text[];
  v_aplicados text[];
  v_nuevos text[] := '{}';
  v_encendidos text[] := '{}';
  v_apagados text[] := '{}';
  v_m text;
  v_r text;
  v_mercado text;
begin
  if not exists (select 1 from cobro.plan p where p.id = p_plan) then
    raise exception 'Plan no válido: %', coalesce(p_plan, 'nulo') using errcode = '22023';
  end if;
  perform ledger.bloquear_tenant(p_tenant);
  select * into v_prev from cobro.plan_tenant where tenant_id = p_tenant;
  v_deben := (select coalesce(array_agg(distinct m order by m), '{}')
                from unnest(cobro.modulos_plan(p_plan, 'encendido') || cobro.modulos_complementos(p_complementos)) m);
  v_aplicados := coalesce(v_prev.modulos_aplicados, '{}');
  foreach v_m in array v_deben loop
    v_r := cobro.fijar_modulo_por_cobro(p_tenant, v_m, true, p_ref);
    if v_r = 'activado' then
      v_encendidos := v_encendidos || v_m;
      v_nuevos := v_nuevos || v_m;
    elsif v_m = any (v_aplicados) then
      v_nuevos := v_nuevos || v_m;
    end if;
  end loop;
  foreach v_m in array v_aplicados loop
    if v_m <> all (v_deben) then
      perform cobro.fijar_modulo_por_cobro(p_tenant, v_m, false, p_ref);
      v_apagados := v_apagados || v_m;
    end if;
  end loop;
  v_mercado := coalesce(v_prev.mercado, (select cobro.mercado_de_pais(t.pais) from core.tenant t where t.id = p_tenant));
  insert into cobro.plan_tenant (tenant_id, plan, modalidad, mercado, trabajadores_max, fuente, modulos_aplicados)
  values (p_tenant, p_plan, p_modalidad, v_mercado, p_max_trabajadores, p_fuente, (select coalesce(array_agg(distinct m order by m), '{}') from unnest(v_nuevos) m))
  on conflict (tenant_id) do update set plan = excluded.plan, modalidad = excluded.modalidad,
    trabajadores_max = excluded.trabajadores_max, fuente = excluded.fuente, modulos_aplicados = excluded.modulos_aplicados,
    actualizado_en = now();
  if v_prev.tenant_id is null or v_prev.plan is distinct from p_plan then
    perform ledger.registrar_auditoria(p_tenant, null, 'cobro.plan', 'cobro.plan_tenant:' || p_tenant,
      case when v_prev.tenant_id is null then null else jsonb_build_object('plan', v_prev.plan, 'modalidad', v_prev.modalidad)::text end,
      jsonb_build_object('plan', p_plan, 'modalidad', p_modalidad, 'fuente', p_fuente, 'referencia', p_ref)::text);
  end if;
  return jsonb_build_object('encendidos', to_jsonb(v_encendidos), 'apagados', to_jsonb(v_apagados));
end
$$;

-- Las empresas nuevas de la plataforma nacen en Gratis. Se ejecuta al cerrar la transacción del alta
-- (disparador diferido), cuando alta_cliente ya dio los módulos que pidió la plataforma.
create function cobro.asignar_plan_inicial(p_tenant uuid) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if exists (select 1 from cobro.plan_tenant where tenant_id = p_tenant) then return; end if;
  perform cobro.aplicar_plan(p_tenant, 'gratis', '{}', 'alta', 'gratis', null, null);
end
$$;

create function cobro.tg_alta_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  perform cobro.asignar_plan_inicial(new.tenant_id);
  return null;
end
$$;
create constraint trigger plan_inicial after insert on plataforma.alta
  deferrable initially deferred for each row execute function cobro.tg_alta_plan();

-- ---------------------------------------------------------------------------------------------
-- 7. Límites impuestos en la base de datos
-- ---------------------------------------------------------------------------------------------
-- Tope de trabajadores activos de una empresa, o nulo si no tiene.
create function cobro.tope_trabajadores(p_tenant uuid) returns int
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(t.trabajadores_max, p.max_trabajadores)
    from cobro.plan_tenant t join cobro.plan p on p.id = t.plan where t.tenant_id = p_tenant
$$;

create function cobro.limitar_trabajadores() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tope int;
  v_actuales int;
  v_plan cobro.plan%rowtype;
  v_fuente text;
begin
  if new.estado <> 'activo' or (tg_op = 'UPDATE' and old.estado = 'activo' and old.tenant_id = new.tenant_id) then
    return new;
  end if;
  v_tope := cobro.tope_trabajadores(new.tenant_id);
  if v_tope is null then return new; end if;
  -- Serializa las altas simultáneas de la misma empresa.
  perform 1 from cobro.plan_tenant where tenant_id = new.tenant_id for update;
  select count(*)::int into v_actuales from core.trabajador t
   where t.tenant_id = new.tenant_id and t.estado = 'activo' and t.id <> new.id;
  if v_actuales >= v_tope then
    select p.* into v_plan from cobro.plan p join cobro.plan_tenant t on t.plan = p.id where t.tenant_id = new.tenant_id;
    select t.modalidad into v_fuente from cobro.plan_tenant t where t.tenant_id = new.tenant_id;
    if v_plan.max_trabajadores is not null and v_tope = v_plan.max_trabajadores then
      raise exception 'El plan % admite hasta % trabajadores activos. Pase a un plan de pago desde Facturación para dar de alta a más.', v_plan.nombre, v_tope
        using errcode = 'P0001', detail = 'limite_plan_trabajadores', hint = 'Facturación: elija un plan de pago.';
    end if;
    raise exception 'El contrato prepagado cubre % trabajadores activos. Amplíe el contrato desde Facturación para dar de alta a más.', v_tope
      using errcode = 'P0001', detail = 'limite_contrato_trabajadores', hint = 'Facturación: amplíe el contrato.';
  end if;
  return new;
end
$$;
create trigger limite_plan before insert or update of estado on core.trabajador
  for each row execute function cobro.limitar_trabajadores();

create function cobro.limitar_centros() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_max int;
  v_nombre text;
begin
  select p.max_centros, p.nombre into v_max, v_nombre
    from cobro.plan_tenant t join cobro.plan p on p.id = t.plan where t.tenant_id = new.tenant_id;
  if v_max is null then return new; end if;
  perform 1 from cobro.plan_tenant where tenant_id = new.tenant_id for update;
  if (select count(*) from core.sede s where s.tenant_id = new.tenant_id) >= v_max then
    raise exception 'El plan % admite % centro. Pase a un plan de pago desde Facturación para añadir más.', v_nombre, v_max
      using errcode = 'P0001', detail = 'limite_plan_centros', hint = 'Facturación: elija un plan de pago.';
  end if;
  return new;
end
$$;
create trigger limite_plan before insert on core.sede for each row execute function cobro.limitar_centros();

-- Altas y bajas de trabajadores dejan la cantidad de asientos pendiente de sincronizar con Stripe.
create function cobro.marcar_asientos() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_tenant uuid := coalesce(new.tenant_id, old.tenant_id);
begin
  if tg_op = 'UPDATE' and old.estado = new.estado and old.tenant_id = new.tenant_id then return null; end if;
  if exists (select 1 from cobro.suscripcion s where s.tenant_id = v_tenant and s.origen = 'suscripcion'
              and s.estado in ('active', 'trialing', 'past_due')) then
    insert into cobro.cola_asientos (tenant_id) values (v_tenant)
    on conflict (tenant_id) do update set pendiente = true, marcada_en = now();
  end if;
  return null;
end
$$;
create trigger marcar_asientos after insert or delete or update of estado on core.trabajador
  for each row execute function cobro.marcar_asientos();

-- La búsqueda externa del asistente solo se enciende en un plan que la incluye. Quien ya la tenía
-- encendida no la pierde por tocar otros ajustes: solo se comprueba el paso de apagada a encendida.
create function cobro.exigir_busqueda_externa() returns trigger
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_plan cobro.plan%rowtype;
begin
  if not new.externa_activa or (tg_op = 'UPDATE' and old.externa_activa) then return new; end if;
  select p.* into v_plan from cobro.plan_tenant t join cobro.plan p on p.id = t.plan where t.tenant_id = new.tenant_id;
  if v_plan.id is not null and not v_plan.busqueda_externa then
    raise exception 'La búsqueda externa del asistente se incluye en el plan Completo. Su plan actual es %.', v_plan.nombre
      using errcode = 'P0001', detail = 'plan_sin_busqueda_externa', hint = 'Facturación: elija el plan Completo.';
  end if;
  return new;
end
$$;
create trigger plan_busqueda_externa before insert or update of externa_activa on ia_externa.config
  for each row execute function cobro.exigir_busqueda_externa();

-- ---------------------------------------------------------------------------------------------
-- 8. Tareas periódicas: retención de fotos por plan y fin de los prepagos
-- ---------------------------------------------------------------------------------------------
-- Marca como borradas las fotos que pasaron la retención de su plan (Gratis: 90 días). Usa las
-- mismas tablas y la misma cola de borrado que fich.purgar_fotos_vencidas, sin modificarla.
create function cobro.purgar_fotos_por_plan() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  f record;
  v_n int := 0;
begin
  for f in
    select x.tenant_id, x.event_id, x.ruta
      from fich.foto x
      join cobro.plan_tenant t on t.tenant_id = x.tenant_id
      join cobro.plan p on p.id = t.plan and p.fotos_dias is not null
     where not exists (select 1 from fich.foto_borrada b where b.tenant_id = x.tenant_id and b.event_id = x.event_id)
       and x.creada_en < now() - make_interval(days => p.fotos_dias)
     order by x.creada_en
     limit 5000
  loop
    insert into fich.foto_borrada (tenant_id, event_id, borrada_por) values (f.tenant_id, f.event_id, '00000000-0000-0000-0000-000000000000') on conflict do nothing;
    insert into fich.foto_purga (tenant_id, event_id, ruta) values (f.tenant_id, f.event_id, f.ruta) on conflict do nothing;
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

-- Un prepago que llegó a su fin deja a la empresa en Gratis; lo ya guardado no se toca.
create function cobro.caducar_prepagos() returns int
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  s record;
  v_n int := 0;
begin
  for s in select x.tenant_id, x.stripe_subscription_id from cobro.suscripcion x
            where x.origen = 'prepago' and x.estado = 'active' and x.periodo_fin is not null and x.periodo_fin < now() loop
    perform ledger.bloquear_tenant(s.tenant_id);
    update cobro.suscripcion set estado = 'canceled' where tenant_id = s.tenant_id;
    perform cobro.aplicar_plan(s.tenant_id, 'gratis', '{}', 'prepago_vencido:' || s.stripe_subscription_id, 'gratis', null, null);
    v_n := v_n + 1;
  end loop;
  return v_n;
end
$$;

create function cobro.programar_tareas() returns text
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if to_regnamespace('cron') is null then
    return 'sin_pg_cron';
  end if;
  execute $c$select cron.schedule('cobro-purga-fotos-plan', '47 3 * * *', 'select cobro.purgar_fotos_por_plan()')$c$;
  execute $c$select cron.schedule('cobro-caducar-prepagos', '12 4 * * *', 'select cobro.caducar_prepagos()')$c$;
  return 'programadas';
end
$$;
select cobro.programar_tareas();

-- ---------------------------------------------------------------------------------------------
-- 9. Empresas que ya existían
-- ---------------------------------------------------------------------------------------------
-- Cada empresa recibe el plan más bajo que cubre los módulos que tiene activos (y la búsqueda externa
-- si la usa), con un mínimo de Esencial, para que no pierda nada. No se enciende ni se apaga ningún módulo.
-- Las que tienen suscripción del modelo anterior la conservan con su plan equivalente; su precio en Stripe
-- sigue siendo el antiguo hasta que contraten de nuevo (solo hay datos del modo de prueba).
do $$
declare
  t record;
  v_modulos text[];
  v_plan text;
  v_sub cobro.suscripcion%rowtype;
  v_externa boolean;
begin
  for t in select x.id, x.pais from core.tenant x order by x.id loop
    select coalesce(array_agg(m.modulo order by m.modulo), '{}') into v_modulos
      from core.modulo_tenant m where m.tenant_id = t.id and m.activo;
    v_plan := cobro.plan_minimo(v_modulos);
    select coalesce(bool_or(c.externa_activa), false) into v_externa from ia_externa.config c where c.tenant_id = t.id;
    if v_externa and v_plan <> 'completo' then v_plan := 'completo'; end if;
    select * into v_sub from cobro.suscripcion s where s.tenant_id = t.id;
    insert into cobro.plan_tenant (tenant_id, plan, modalidad, mercado, fuente, modulos_aplicados)
    values (t.id, v_plan, case when v_sub.tenant_id is not null then 'mensual' end, cobro.mercado_de_pais(t.pais),
            case when v_sub.tenant_id is not null then 'suscripcion' else 'migracion' end,
            coalesce(v_sub.modulos_aplicados, '{}'));
    if v_sub.tenant_id is not null then
      update cobro.suscripcion
         set plan = v_plan, modalidad = 'mensual', trabajadores = greatest(1, cobro.trabajadores_activos(t.id)),
             mercado = cobro.mercado_de_pais(t.pais)
       where tenant_id = t.id;
    end if;
    perform ledger.registrar_auditoria(t.id, null, 'cobro.plan_migracion', 'cobro.plan_tenant:' || t.id, null,
      jsonb_build_object('plan', v_plan, 'modulos_activos', to_jsonb(v_modulos), 'busqueda_externa', v_externa,
                         'suscripcion_anterior', v_sub.tenant_id is not null)::text);
  end loop;
  -- Sesiones de Checkout del modelo anterior: ya no se pueden completar; se rematan como expiradas si estaban abiertas.
  update cobro.sesion_checkout set plan = 'esencial', estado = case when estado = 'abierta' then 'expirada' else estado end where plan = 'base';
end $$;
alter table cobro.suscripcion add constraint suscripcion_plan_check check (plan in ('esencial', 'profesional', 'completo'));
alter table cobro.sesion_checkout add constraint sesion_checkout_plan_check check (plan in ('esencial', 'profesional', 'completo'));

-- ---------------------------------------------------------------------------------------------
-- 10. Funciones de la función de borde (rol kanten_cobro), redefinidas para el modelo nuevo
-- ---------------------------------------------------------------------------------------------
drop function cobro.borde_registrar_sesion(uuid, uuid, text, text, integer, text[], integer);
drop function cobro.borde_contexto(uuid);
drop function cobro.borde_estado(uuid);

-- Todo lo que la función de borde necesita saber de una empresa para cobrar o sincronizar.
create function cobro.contexto_tenant(p_tenant uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
           'tenant_id', t.id, 'nombre', t.nombre, 'pais', t.pais,
           'cliente', c.stripe_customer_id, 'suscripcion_estado', s.estado,
           'mercado', coalesce(pt.mercado, cobro.mercado_de_pais(t.pais)),
           'plan', pt.plan, 'modalidad', coalesce(pt.modalidad, s.modalidad),
           'trabajadores_activos', cobro.trabajadores_activos(t.id), 'centros', cobro.centros(t.id),
           'tope_trabajadores', cobro.tope_trabajadores(t.id),
           'max_centros', (select p.max_centros from cobro.plan p where p.id = pt.plan),
           'suscripcion', case when s.tenant_id is null then null else jsonb_build_object(
              'referencia', s.stripe_subscription_id, 'origen', s.origen, 'estado', s.estado, 'plan', s.plan,
              'modalidad', s.modalidad, 'trabajadores', s.trabajadores, 'complementos', to_jsonb(s.complementos),
              'asientos_item_id', s.asientos_item_id, 'permanencia_hasta', s.permanencia_hasta,
              'periodo_fin', s.periodo_fin, 'cancelar_al_final', s.cancelar_al_final) end)
    from core.tenant t
    left join cobro.plan_tenant pt on pt.tenant_id = t.id
    left join cobro.cliente_stripe c on c.tenant_id = t.id
    left join cobro.suscripcion s on s.tenant_id = t.id
   where t.id = p_tenant
$$;

-- El administrador de cliente que pide cobrar, confirmado contra core.rol_usuario (no contra un claim
-- que pudo quedar viejo). Nulo si la cuenta no es administradora de ningún cliente.
create function cobro.borde_contexto(p_usuario uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select cobro.contexto_tenant(r.tenant_id) from core.rol_usuario r where r.user_id = p_usuario and r.rol = 'admin_tenant'
$$;

create function cobro.borde_contexto_tenant(p_tenant uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select cobro.contexto_tenant(p_tenant)
$$;

-- Idempotente: con la misma clave de idempotencia Stripe devuelve la misma sesión si el administrador
-- pulsa «Contratar» dos veces seguidas, y registrarla otra vez no es un error ni repite la anotación de
-- auditoría. Una sesión que ya es de otro cliente sí es un error.
create function cobro.borde_registrar_sesion(p_tenant uuid, p_usuario uuid, p_sesion text, p_plan text, p_modalidad text,
                                             p_trabajadores integer, p_instalacion text, p_complementos text[], p_modo text,
                                             p_total integer, p_total_unico integer, p_mercado text) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_autor uuid;
  v_ya uuid;
begin
  perform ledger.bloquear_tenant(p_tenant);
  select q.tenant_id into v_ya from cobro.sesion_checkout q where q.stripe_session_id = p_sesion;
  if v_ya is not null then
    if v_ya <> p_tenant then
      raise exception 'La sesión de Checkout pertenece a otro cliente' using errcode = '42501';
    end if;
    return;
  end if;
  v_autor := ledger.seudonimo_autor(p_tenant, p_usuario);
  insert into cobro.sesion_checkout (stripe_session_id, tenant_id, creada_por, plan, modalidad, trabajadores, instalacion, complementos,
                                     modo, total_mensual_centimos, total_unico_centimos, mercado)
  values (p_sesion, p_tenant, v_autor, p_plan, p_modalidad, p_trabajadores, nullif(p_instalacion, ''), coalesce(p_complementos, '{}'),
          p_modo, p_total, p_total_unico, p_mercado);
  perform ledger.registrar_auditoria(p_tenant, v_autor, 'cobro.iniciar_checkout', 'cobro.sesion_checkout:' || p_sesion, null,
    jsonb_build_object('plan', p_plan, 'modalidad', p_modalidad, 'trabajadores', p_trabajadores, 'instalacion', nullif(p_instalacion, ''),
                       'complementos', to_jsonb(coalesce(p_complementos, '{}')), 'total_recurrente_centimos', p_total,
                       'total_unico_centimos', p_total_unico)::text);
end
$$;

-- Estado de cobro de un administrador, para la pantalla de facturación.
create function cobro.borde_estado(p_usuario uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select jsonb_build_object(
    'tenant_id', r.tenant_id,
    'mercado', coalesce(pt.mercado, cobro.mercado_de_pais(t.pais)),
    'plan', coalesce(pt.plan, 'gratis'), 'plan_fuente', pt.fuente, 'modalidad', pt.modalidad,
    'trabajadores_activos', cobro.trabajadores_activos(r.tenant_id), 'centros', cobro.centros(r.tenant_id),
    'tope_trabajadores', cobro.tope_trabajadores(r.tenant_id),
    'max_centros', (select p.max_centros from cobro.plan p where p.id = pt.plan),
    'suscripcion', (select to_jsonb(x) from (
        select s.estado, s.plan, s.modalidad, s.origen, s.trabajadores, s.complementos, s.modulos, s.total_mensual_centimos, s.moneda,
               s.periodo_inicio, s.periodo_fin, s.cancelar_al_final, s.permanencia_hasta
          from cobro.suscripcion s where s.tenant_id = r.tenant_id) x),
    'tiene_cliente', exists (select 1 from cobro.cliente_stripe c where c.tenant_id = r.tenant_id),
    'ultima_sesion', (select to_jsonb(x) from (
        select q.estado, q.plan, q.modalidad, q.trabajadores, q.instalacion, q.complementos, q.total_mensual_centimos,
               q.total_unico_centimos, q.creada_en
          from cobro.sesion_checkout q where q.tenant_id = r.tenant_id order by q.creada_en desc limit 1) x),
    'asientos_pendientes', coalesce((select a.pendiente from cobro.cola_asientos a where a.tenant_id = r.tenant_id), false),
    'modulos_activos', coalesce((select jsonb_agg(m.modulo order by m.modulo)
                                   from core.modulo_tenant m where m.tenant_id = r.tenant_id and m.activo), '[]'::jsonb))
    from core.rol_usuario r
    join core.tenant t on t.id = r.tenant_id
    left join cobro.plan_tenant pt on pt.tenant_id = r.tenant_id
   where r.user_id = p_usuario and r.rol = 'admin_tenant'
$$;

-- Cola de asientos pendientes de sincronizar (para el planificador) y su resultado.
create function cobro.borde_pendientes(p_limite integer default 25) returns jsonb
language sql stable security definer set search_path = pg_catalog, pg_temp
as $$
  select coalesce(jsonb_agg(x.tenant_id), '[]'::jsonb)
    from (select a.tenant_id from cobro.cola_asientos a where a.pendiente order by a.marcada_en limit least(greatest(p_limite, 1), 100)) x
$$;

create function cobro.borde_asientos_hechos(p_tenant uuid, p_ok boolean, p_error text default null) returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
begin
  if p_ok then
    update cobro.cola_asientos set pendiente = false, sincronizada_en = now(), intentos = 0, ultimo_error = null where tenant_id = p_tenant;
  else
    update cobro.cola_asientos set intentos = intentos + 1, ultimo_error = left(p_error, 300) where tenant_id = p_tenant;
  end if;
end
$$;

-- Aplica un evento de Stripe ya verificado (firma comprobada en la función de borde) y traducido a:
--   {id, tipo, creado (segundos Unix), livemode, customer,
--    suscripcion: {id, estado, plan, modalidad, trabajadores, complementos[], total_centimos, moneda,
--                  periodo_inicio, periodo_fin (segundos Unix), cancelar_al_final, asientos_item_id, antigua},
--    sesion: {id, modo ('subscription'|'payment'), pagada}}
-- Todo ocurre en una transacción: el registro del evento y sus efectos entran o no entran juntos. El plan, la
-- modalidad y los complementos de una suscripción salen de las claves de precio de sus líneas; los de un
-- prepago, de la sesión de Checkout que registró nuestra función de borde, nunca de metadatos del evento.
create or replace function cobro.aplicar_evento(p_evento jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp
as $$
declare
  v_id text := p_evento ->> 'id';
  v_tipo text := p_evento ->> 'tipo';
  v_creado timestamptz;
  v_cliente text := p_evento ->> 'customer';
  v_tenant uuid;
  v_nuevo text;
  v_sub jsonb := p_evento -> 'suscripcion';
  v_actual cobro.suscripcion%rowtype;
  v_ses cobro.sesion_checkout%rowtype;
  v_estado text;
  v_derecho boolean;
  v_plan text;
  v_modalidad text;
  v_mod cobro.modalidad%rowtype;
  v_compl text[];
  v_modulos text[];
  v_trab int;
  v_ref text;
  v_res text;
  v_n integer;
  v_ap jsonb;
  v_ini timestamptz;
  v_fin timestamptz;
  v_perm timestamptz;
  v_item text;
  v_sid text;
begin
  if coalesce(p_evento ->> 'livemode', 'true') <> 'false' then
    raise exception 'Evento fuera del modo de prueba rechazado' using errcode = '22023', detail = 'livemode_no_permitido';
  end if;
  if v_id is null or v_id !~ '^evt_[A-Za-z0-9_]+$' or v_tipo is null or length(btrim(v_tipo)) = 0
     or (p_evento ->> 'creado') !~ '^[0-9]{1,12}$' then
    raise exception 'Evento mal formado' using errcode = '22023';
  end if;
  v_creado := to_timestamp((p_evento ->> 'creado')::bigint);
  v_ref := 'stripe:' || v_id;

  select c.tenant_id into v_tenant from cobro.cliente_stripe c where c.stripe_customer_id = v_cliente;

  insert into cobro.evento_webhook (stripe_event_id, tenant_id, tipo, stripe_creado)
  values (v_id, v_tenant, v_tipo, v_creado)
  on conflict (stripe_event_id) do nothing
  returning stripe_event_id into v_nuevo;
  if v_nuevo is null then
    return jsonb_build_object('resultado', 'duplicado', 'evento', v_id);
  end if;

  if v_tenant is null then
    update cobro.evento_webhook set resultado = 'cliente_desconocido' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'cliente_desconocido', 'evento', v_id);
  end if;
  perform ledger.bloquear_tenant(v_tenant);

  -- Sesiones de Checkout.
  if v_tipo in ('checkout.session.completed', 'checkout.session.expired', 'checkout.session.async_payment_succeeded') then
    v_sid := p_evento #>> '{sesion,id}';
    update cobro.sesion_checkout
       set estado = case when v_tipo = 'checkout.session.expired' then 'expirada' else 'completada' end,
           actualizada_en = now()
     where stripe_session_id = v_sid and tenant_id = v_tenant
       and not (estado = 'completada' and v_tipo = 'checkout.session.expired');
    get diagnostics v_n = row_count;
    v_res := case when v_n > 0 then 'sesion_actualizada' else 'sesion_desconocida' end;

    -- Un pago único pagado es un contrato prepagado.
    if v_n > 0 and v_tipo <> 'checkout.session.expired' and (p_evento #>> '{sesion,modo}') = 'payment'
       and coalesce((p_evento #>> '{sesion,pagada}')::boolean, false) then
      select q.* into v_ses from cobro.sesion_checkout q where q.stripe_session_id = v_sid and q.tenant_id = v_tenant and q.modo = 'payment';
      if found then
        select s.* into v_actual from cobro.suscripcion s where s.tenant_id = v_tenant for update;
        if found and v_actual.stripe_subscription_id <> v_sid and v_actual.estado in ('active', 'trialing', 'past_due') then
          v_res := 'segunda_suscripcion_ignorada';
        else
          select m.* into v_mod from cobro.modalidad m where m.id = v_ses.modalidad;
          v_compl := v_ses.complementos;
          v_modulos := (select coalesce(array_agg(distinct m order by m), '{}')
                          from unnest(cobro.modulos_plan(v_ses.plan, 'encendido') || cobro.modulos_complementos(v_compl)) m);
          v_ap := cobro.aplicar_plan(v_tenant, v_ses.plan, v_compl, v_ref, 'suscripcion', v_ses.modalidad, v_ses.trabajadores);
          insert into cobro.suscripcion as s (tenant_id, stripe_subscription_id, estado, plan, modalidad, origen, trabajadores, complementos,
                                              modulos, modulos_aplicados, total_mensual_centimos, moneda, periodo_inicio, periodo_fin,
                                              cancelar_al_final, mercado, ultimo_evento_id, ultimo_evento_creado)
          values (v_tenant, v_sid, 'active', v_ses.plan, v_ses.modalidad, 'prepago', v_ses.trabajadores, v_compl, v_modulos,
                  (select pt.modulos_aplicados from cobro.plan_tenant pt where pt.tenant_id = v_tenant),
                  v_ses.total_mensual_centimos, (select m.moneda from cobro.mercado m where m.id = v_ses.mercado),
                  v_creado, v_creado + make_interval(months => v_mod.meses_cubiertos), true, v_ses.mercado, v_id, v_creado)
          on conflict (tenant_id) do update set
            stripe_subscription_id = excluded.stripe_subscription_id, estado = excluded.estado, plan = excluded.plan,
            modalidad = excluded.modalidad, origen = excluded.origen, trabajadores = excluded.trabajadores,
            complementos = excluded.complementos, modulos = excluded.modulos, modulos_aplicados = excluded.modulos_aplicados,
            total_mensual_centimos = excluded.total_mensual_centimos, moneda = excluded.moneda,
            periodo_inicio = case when s.stripe_subscription_id = excluded.stripe_subscription_id then s.periodo_inicio else excluded.periodo_inicio end,
            periodo_fin = case when s.stripe_subscription_id = excluded.stripe_subscription_id then s.periodo_fin else excluded.periodo_fin end,
            cancelar_al_final = excluded.cancelar_al_final, mercado = excluded.mercado, asientos_item_id = null,
            permanencia_hasta = null, ultimo_evento_id = excluded.ultimo_evento_id, ultimo_evento_creado = excluded.ultimo_evento_creado;
          perform ledger.registrar_auditoria(v_tenant, null, 'cobro.suscripcion', 'cobro.suscripcion:' || v_sid, null,
            jsonb_build_object('origen', 'prepago', 'plan', v_ses.plan, 'modalidad', v_ses.modalidad, 'trabajadores', v_ses.trabajadores,
                               'complementos', to_jsonb(v_compl), 'evento', v_id, 'tipo', v_tipo)::text);
          v_res := 'aplicado';
        end if;
      end if;
    end if;
    update cobro.evento_webhook set resultado = v_res where stripe_event_id = v_id;
    return jsonb_build_object('resultado', v_res, 'evento', v_id, 'tenant_id', v_tenant,
                              'modulos_encendidos', coalesce(v_ap -> 'encendidos', '[]'::jsonb), 'modulos_apagados', coalesce(v_ap -> 'apagados', '[]'::jsonb));
  end if;

  if v_tipo not in ('customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted')
     or v_sub is null then
    update cobro.evento_webhook set resultado = 'ignorado' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'ignorado', 'evento', v_id, 'tenant_id', v_tenant);
  end if;

  -- Suscripción del modelo anterior (precios por centro): ya no se aplica.
  if coalesce((v_sub ->> 'antigua')::boolean, false) then
    update cobro.evento_webhook set resultado = 'suscripcion_antigua_ignorada' where stripe_event_id = v_id;
    return jsonb_build_object('resultado', 'suscripcion_antigua_ignorada', 'evento', v_id, 'tenant_id', v_tenant);
  end if;

  v_estado := case when v_tipo = 'customer.subscription.deleted' then 'canceled' else v_sub ->> 'estado' end;
  if v_estado not in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused') then
    raise exception 'Estado de suscripción no válido: %', coalesce(v_estado, 'nulo') using errcode = '22023';
  end if;
  if (v_sub ->> 'id') !~ '^sub_[A-Za-z0-9]+$' then
    raise exception 'Identificador de suscripción no válido' using errcode = '22023';
  end if;
  v_plan := v_sub ->> 'plan';
  v_modalidad := v_sub ->> 'modalidad';
  if not exists (select 1 from cobro.plan p where p.id = v_plan and p.de_pago) then
    raise exception 'Plan de la suscripción no válido: %', coalesce(v_plan, 'nulo') using errcode = '22023';
  end if;
  select m.* into v_mod from cobro.modalidad m where m.id = v_modalidad;
  if not found then
    raise exception 'Modalidad de la suscripción no válida: %', coalesce(v_modalidad, 'nulo') using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct c order by c), '{}') into v_compl
    from jsonb_array_elements_text(coalesce(v_sub -> 'complementos', '[]'::jsonb)) c;
  if exists (select 1 from unnest(v_compl) c where not exists (select 1 from cobro.complemento x where x.id = c)) then
    raise exception 'Complementos fuera del catálogo' using errcode = '22023';
  end if;
  v_trab := nullif(v_sub ->> 'trabajadores', '')::int;
  v_item := nullif(v_sub ->> 'asientos_item_id', '');

  select s.* into v_actual from cobro.suscripcion s where s.tenant_id = v_tenant for update;
  if found then
    if v_actual.stripe_subscription_id = v_sub ->> 'id' then
      if v_actual.ultimo_evento_creado > v_creado then
        update cobro.evento_webhook set resultado = 'obsoleto' where stripe_event_id = v_id;
        return jsonb_build_object('resultado', 'obsoleto', 'evento', v_id, 'tenant_id', v_tenant);
      end if;
    elsif v_actual.estado in ('active', 'trialing', 'past_due') then
      update cobro.evento_webhook set resultado = 'segunda_suscripcion_ignorada' where stripe_event_id = v_id;
      return jsonb_build_object('resultado', 'segunda_suscripcion_ignorada', 'evento', v_id, 'tenant_id', v_tenant);
    end if;
  end if;

  v_derecho := v_estado in ('active', 'trialing', 'past_due');
  if v_derecho then
    v_modulos := (select coalesce(array_agg(distinct m order by m), '{}')
                    from unnest(cobro.modulos_plan(v_plan, 'encendido') || cobro.modulos_complementos(v_compl)) m);
    v_ap := cobro.aplicar_plan(v_tenant, v_plan, v_compl, v_ref, 'suscripcion', v_modalidad, null);
  else
    v_modulos := '{}';
    v_ap := cobro.aplicar_plan(v_tenant, 'gratis', '{}', v_ref, 'gratis', null, null);
  end if;

  v_ini := case when (v_sub ->> 'periodo_inicio') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'periodo_inicio')::bigint) end;
  v_fin := case when (v_sub ->> 'periodo_fin') ~ '^[0-9]{1,12}$' then to_timestamp((v_sub ->> 'periodo_fin')::bigint) end;
  -- Permanencia: se fija al empezar la suscripción mensual y no se mueve al renovar.
  v_perm := case
    when v_mod.permanencia_meses = 0 then null
    when v_actual.tenant_id is not null and v_actual.stripe_subscription_id = v_sub ->> 'id' and v_actual.modalidad = v_modalidad
         and v_actual.permanencia_hasta is not null then v_actual.permanencia_hasta
    else coalesce(v_ini, v_creado) + make_interval(months => v_mod.permanencia_meses) end;

  insert into cobro.suscripcion as s (tenant_id, stripe_subscription_id, estado, plan, modalidad, origen, trabajadores, complementos,
                                      asientos_item_id, permanencia_hasta, modulos, modulos_aplicados, total_mensual_centimos, moneda,
                                      periodo_inicio, periodo_fin, cancelar_al_final, mercado, ultimo_evento_id, ultimo_evento_creado)
  values (v_tenant, v_sub ->> 'id', v_estado, v_plan, v_modalidad, 'suscripcion', v_trab, v_compl, v_item, v_perm, v_modulos,
          (select pt.modulos_aplicados from cobro.plan_tenant pt where pt.tenant_id = v_tenant),
          coalesce((v_sub ->> 'total_centimos')::integer, 0), coalesce(v_sub ->> 'moneda', 'eur'), v_ini, v_fin,
          coalesce((v_sub ->> 'cancelar_al_final')::boolean, false),
          coalesce((select pt.mercado from cobro.plan_tenant pt where pt.tenant_id = v_tenant), 'es_europa'), v_id, v_creado)
  on conflict (tenant_id) do update set
    stripe_subscription_id = excluded.stripe_subscription_id, estado = excluded.estado, plan = excluded.plan,
    modalidad = excluded.modalidad, origen = excluded.origen, trabajadores = excluded.trabajadores,
    complementos = excluded.complementos, asientos_item_id = excluded.asientos_item_id, permanencia_hasta = excluded.permanencia_hasta,
    modulos = excluded.modulos, modulos_aplicados = excluded.modulos_aplicados,
    total_mensual_centimos = excluded.total_mensual_centimos, moneda = excluded.moneda,
    periodo_inicio = excluded.periodo_inicio, periodo_fin = excluded.periodo_fin,
    cancelar_al_final = excluded.cancelar_al_final, mercado = excluded.mercado, ultimo_evento_id = excluded.ultimo_evento_id,
    ultimo_evento_creado = excluded.ultimo_evento_creado;

  perform ledger.registrar_auditoria(v_tenant, null, 'cobro.suscripcion', 'cobro.suscripcion:' || (v_sub ->> 'id'),
    case when v_actual.tenant_id is null then null
         else jsonb_build_object('estado', v_actual.estado, 'plan', v_actual.plan, 'modalidad', v_actual.modalidad,
                                 'trabajadores', v_actual.trabajadores)::text end,
    jsonb_build_object('estado', v_estado, 'plan', v_plan, 'modalidad', v_modalidad, 'trabajadores', v_trab,
                       'complementos', to_jsonb(v_compl), 'total_recurrente_centimos', (v_sub ->> 'total_centimos')::integer,
                       'evento', v_id, 'tipo', v_tipo)::text);

  update cobro.evento_webhook set resultado = 'aplicado' where stripe_event_id = v_id;
  return jsonb_build_object('resultado', 'aplicado', 'evento', v_id, 'tenant_id', v_tenant, 'estado', v_estado, 'plan', v_plan,
                            'modulos_encendidos', v_ap -> 'encendidos', 'modulos_apagados', v_ap -> 'apagados');
end
$$;

-- ---------------------------------------------------------------------------------------------
-- 11. RLS y permisos
-- ---------------------------------------------------------------------------------------------
revoke all on all tables in schema cobro from public, anon, authenticated, service_role;
grant select on cobro.cliente_stripe, cobro.suscripcion, cobro.sesion_checkout to authenticated;
grant select (stripe_event_id, tenant_id, tipo, stripe_creado, recibido_en, resultado) on cobro.evento_webhook to authenticated;
grant select on cobro.plan_tenant, cobro.cola_asientos to authenticated;
-- Listas de producto, sin datos de ningún cliente: las lee cualquier sesión. Nadie las escribe por la API.
grant select on cobro.mercado, cobro.plan, cobro.plan_modulo, cobro.modalidad, cobro.modalidad_plan, cobro.paquete_instalacion,
                cobro.complemento, cobro.complemento_modulo, cobro.lista_precios, cobro.precio to authenticated;

alter table cobro.plan_tenant enable row level security;
alter table cobro.cola_asientos enable row level security;
create policy plan_tenant_leer on cobro.plan_tenant for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
create policy cola_asientos_leer on cobro.cola_asientos for select to authenticated
  using (app.en_mi_tenant(tenant_id) and app.current_rol() = 'admin_tenant');
do $$
declare
  t text;
begin
  foreach t in array array['mercado', 'plan', 'plan_modulo', 'modalidad', 'modalidad_plan', 'paquete_instalacion', 'complemento',
                           'complemento_modulo', 'lista_precios', 'precio'] loop
    execute format('alter table cobro.%I enable row level security', t);
    execute format('create policy %I on cobro.%I for select to authenticated using (true)', t || '_leer', t);
  end loop;
end $$;

-- Ninguna función de cobro la llama la API; solo el rol de las funciones de borde.
revoke all on all functions in schema cobro from public, anon, authenticated, service_role, kanten_cobro;
grant execute on function cobro.borde_contexto(uuid) to kanten_cobro;
grant execute on function cobro.borde_contexto_tenant(uuid) to kanten_cobro;
grant execute on function cobro.borde_asegurar_cliente(uuid, text) to kanten_cobro;
grant execute on function cobro.borde_registrar_sesion(uuid, uuid, text, text, text, integer, text, text[], text, integer, integer, text) to kanten_cobro;
grant execute on function cobro.borde_estado(uuid) to kanten_cobro;
grant execute on function cobro.borde_pendientes(integer) to kanten_cobro;
grant execute on function cobro.borde_asientos_hechos(uuid, boolean, text) to kanten_cobro;
grant execute on function cobro.aplicar_evento(jsonb) to kanten_cobro;
