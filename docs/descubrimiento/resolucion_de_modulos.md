# Descubrimiento: capa de resolución de módulos (capacidad construida frente a capacidad expuesta)

Fecha: 20-12-2026. Cumple la regla «Descubrimiento antes de construir» (`CLAUDE.md`, sección 9) para la migración `supabase/migrations/20270137000100_resolucion_de_modulos.sql`. Parte de la directiva del propietario (D-116, `docs/arquitectura/EMPAQUETADO_MODULAR_Y_ENTITLEMENTS.md`). Marcas: **V** leído en la fuente durante esta sesión, **R** tomado de un documento del repositorio sin releer su fuente original, **NV** sin verificar. No se consultó ninguna fuente externa hoy; las licencias de las herramientas de terceros son R y remiten a `docs/descubrimiento/D_seguridad_calidad_devops.md`, apartado 3.3.

## 1. Lo que ya existe en el repositorio

| Pieza | Qué hay | Fuente | Decisión |
|---|---|---|---|
| Catálogo de módulos | `core.modulo_catalogo`: 21 funcionales y 1 de política (`dispositivo_registrado_obligatorio`), con `precio_mensual_eur` y `precio_provisional` | migraciones 20261216000100 y siguientes **[V]** | **Adaptar**: se añaden `requiere` y `estado`. No se crea otro catálogo |
| Módulos por cliente | `core.modulo_tenant (tenant_id, modulo, activo)`, clave primaria (cliente, módulo), auditada con `ledger.auditar_core` solo en tres columnas | migración 20261125000100 y 20261127000100 **[V]** | **Adaptar**: se añaden `origen`, `motivo`, `expira_en`, `limites`, y el disparador de auditoría pasa a incluirlas |
| Puerta única | `app.modulo_activo_en(tenant, módulo)`, la fórmula que usan unas 290 funciones del servidor (conteo por nombre sobre las migraciones, redefiniciones incluidas), junto con `app.exigir_modulo` y `app.exigir_modulo_en` | migración 20261216000100 **[V]**, usos contados con grep en `supabase/migrations` | **Adaptar**: conserva firma y resultado booleano y pasa a delegar en la resolución nueva |
| Escritura única de módulos | `plataforma.fijar_modulo_interno`, a la que llaman `plataforma.fijar_modulo` (superadministrador) y `cobro.fijar_modulo_por_cobro` (webhook y planes) | migración 20261220000100 **[V]** | **Adaptar**: es el único punto por el que la sincronización de Stripe y de planes escribe; se protege ahí |
| Planes y derechos | `cobro.plan` (`max_trabajadores`, `max_centros`, `fotos_dias`), `cobro.plan_modulo` (`encendido` o `disponible`), `cobro.modalidad_plan`, `cobro.complemento_modulo`, `cobro.plan_tenant` (plan vigente y `modulos_aplicados`) | migraciones 20270105000100 y 20270106000100 **[V]** | **Adoptar**: no se duplican; la resolución los lee |
| Suscripción | `cobro.suscripcion` con `plan`, `modalidad`, `complementos`, `origen` (`suscripcion` o `prepago`) y `modulos_aplicados` | migraciones 20261219000100 y 20270105000100 **[V]** | **Adoptar**: se lee como segunda fuente del plan si no hay fila en `plan_tenant` |
| Periodo de gracia | `gracia.estado_efectivo`, puerta de altas y configuración con reloj del servidor | migración 20270126000100 **[V]** | **Adoptar sin tocar**: la gracia cierra altas y ajustes de configuración, no módulos; no se mezclan |
| Auditoría | `ledger.registrar_auditoria` por cliente, con cadena SHA-256 | migración 20261127000100 **[V]** | **Adoptar** |
| Alta y funciones de plataforma | `plataforma.exigir_superadmin`, `plataforma.texto_limpio`, patrón `api.plataforma_*` que envuelve a `plataforma.*` | migraciones 20261216000100 y 20270106000100 **[V]** | **Adoptar** |
| Planificación de tareas | `cron.schedule` condicionado a que exista `pg_cron`, como `cobro.programar_tareas` | migración 20270105000100 **[V]** | **Adoptar el patrón** |

## 2. Lo que no existe y se construye

Comprobado con búsqueda en el repositorio (`grep` de `bandera`, `entorno`, `requiere`, `expira_en`, `modo_oferta` en `supabase/`, `src/` y `scripts/`): no hay ninguna de estas piezas.

1. `app.configuracion_entorno` y `app.entorno()` (entorno técnico dev, demo o prod). **Construir**.
2. `core.bandera_funcion`, banderas técnicas por entorno con apagado de emergencia, desacopladas del precio. **Construir**.
3. `core.tenant.modo_oferta` (demo, piloto o real). **Construir**.
4. `app.resolver_modulo(cliente, módulo, uso)` con razón. **Construir**, sobre las tablas anteriores.
5. Funciones de plataforma `fijar_bandera`, `fijar_entorno`, `fijar_excepcion_modulo` y `fijar_modo_oferta`, y la lectura `api.mis_modulos_resueltos()`. **Construir**.
6. Reconciliación de excepciones vencidas (`core.reconciliar_excepciones_vencidas`). **Construir**.

## 3. Hallazgos que condicionan el diseño (todos V)

- **Quién escribe `core.modulo_tenant`.** Cuatro caminos: `plataforma.alta_cliente` (inserta), `plataforma.fijar_modulo_interno` (el que llaman la plataforma y el cobro), la conversión de módulos heredados de la migración 20261216000100 (una sola vez) y las inserciones de semilla de la migración 20261220000100. El cobro (`cobro.aplicar_plan`, `cobro.aplicar_evento` y `cobro.caducar_prepagos`) llama siempre a `cobro.fijar_modulo_por_cobro`, que llama a `fijar_modulo_interno`. Hoy esa función actualiza `activo` de cualquier fila, de modo que una excepción puesta a mano sería pisada por el siguiente evento de Stripe. Hay que cerrarlo ahí.
- **El cobro solo apaga lo que él encendió** (`modulos_aplicados`), pero sí puede encender un módulo que la plataforma apagó. Con excepciones protegidas esto cambia a propósito solo para filas de origen piloto, manual o demo.
- **Lecturas directas de `core.modulo_tenant`.** Hay ocho funciones vivas que leen `m.activo` por su cuenta: `api.mi_perfil` (los módulos que ve la interfaz), `api.gracia_confirmar_acta`, `api.soporte_resumen`, `cobro.borde_estado`, `grupo.resumen_empresas` y los bucles de las tareas periódicas de `nomina.ejecutar_tareas`, `pausas.mantenimiento` y `ron.mantenimiento`. No son puertas: no impiden ninguna escritura. La reconciliación de excepciones vencidas mantiene `activo` coherente con la caducidad para que estas lecturas no sigan contando una excepción caducada. Las banderas técnicas y las dependencias no se reflejan en ellas: la interfaz que quiera mostrar el motivo usa `api.mis_modulos_resueltos()`, y pasar `api.mi_perfil` a la resolución queda como pendiente.
- **Pruebas existentes que fijan el inventario de exposición** (`06_modulos_y_alta_cliente.test.sql`): solo `app.modulo_activo` y tres funciones de `plataforma` son ejecutables por la API, y ninguna función de `l1`, `l4`, `dispositivos`, `ledger` o `plataforma` fuera de cuatro nombres puede mencionar la tabla de módulos. Por eso las funciones nuevas de plataforma no se conceden a `authenticated` (la API solo expone el esquema `api`, D-PLAN-2): se exponen con envoltorios `api.plataforma_*`, igual que `api.plataforma_alta_empresa`, y la escritura de excepciones vive en `core`.
- **Dependencias entre módulos.** Se leyeron todas las puertas (`exigir_modulo`, `modulo_activo_en`, `puerta_modulo`). Ninguna exige un módulo para usar otro de forma incondicional. `l4.decidir_oferta` exige `cuadrantes` solo al aprobar, y D-087 rechazó declarar `ofertas_turno` dependiente de `cuadrantes` porque impediría apagar uno con ofertas abiertas; la prueba 06 lo comprueba. `api.ron_asignar_placa` y `ron.borde_leer_punto` piden `placas_nfc` solo para las etiquetas NFC, y `rondas` funciona con QR y geocerca. Sí hay una dependencia evidente: el complemento `conector_gestoria` (perfiles de exportación de variables de nómina) se guarda con `api.nomina_guardar_perfil`, que exige `cierre_nomina`. Es la única que se declara. No se inventa ninguna otra.

## 4. Alternativas de terceros y por qué no se adoptan

| Alternativa | Licencia | Decisión |
|---|---|---|
| Unleash (servidor) | AGPL-3.0-or-later **[R, D_seguridad_calidad_devops.md]** | Descartada por la regla AGPL |
| OpenFeature (interfaz) | Apache-2.0 **[R]** | No se adopta ahora: las banderas son una tabla con RLS dentro de la base, no un proveedor externo; la interfaz queda como salida futura (apartado 3.3 de ese documento) |
| GrowthBook | MIT fuera de `enterprise` **[R]** | No aplica: sirve para experimentos, no para derechos por cliente |
| Stripe Entitlements, Autumn, OpenMeter | comerciales o MIT/Apache **[R, E_plataforma_servicios_futuros.md]** | No aplican: la regla del propietario es que el derecho se resuelve en el servidor con la tabla de módulos y el plan, sin depender de un tercero para abrir una puerta |

Conclusión: se construye dentro de la base de datos con tablas, RLS y funciones `SECURITY DEFINER` con `search_path` fijo, como el resto del núcleo. No se incorpora código de terceros.

## 5. Decisiones del diseño

1. Una sola fila por (cliente, módulo) se mantiene. Una excepción vigente sustituye a la fila que había en esa posición, y la columna `estado_base` recuerda a qué estado vuelve el módulo cuando la excepción vence o se revoca: `cobro` si el cobro lo tenía aplicado (entonces vuelve a lo que el cobro tenga aplicado en ese momento, en `cobro.plan_tenant.modulos_aplicados`), `activo` si la plataforma lo había dado a mano, y `apagado` si no lo tenía. Así un bloqueo temporal de un módulo contratado no lo deja apagado para siempre, y un piloto de un módulo que no se contrató no lo deja encendido. La fila no se borra: queda con su motivo y su caducidad como histórico, y la cadena de auditoría del cliente guarda cada cambio.
2. El cobro no escribe sobre excepciones vigentes (origen piloto, manual o demo). Sobre una excepción vencida sí: la recupera como fila de plan o de complemento.
3. Las banderas con la misma clave que un módulo gobiernan ese módulo. Un módulo sin bandera no tiene restricción técnica. Los módulos nuevos del catálogo reciben su bandera con el valor por defecto de la tabla (apagada en producción) hasta que la plataforma la encienda.
4. La resolución es una sola función, `app.resolver_modulo`, que devuelve exactamente `{habilitado, razon, limites}`. Las dependencias y los límites se evalúan después de la bandera y de la excepción, en el orden de la directiva.
5. Los cambios globales (entorno y banderas) no tienen cliente: se guardan en un histórico de solo inserción (`plataforma.cambio_configuracion`) y se anotan en la cadena de auditoría de cada cliente al que pueden afectar.
