# Descubrimiento: catálogo de módulos, puertas por módulo y alta de clientes

Fecha: 16-12-2026. Cumple la regla «Descubrimiento antes de construir» (`CLAUDE.md`, sección 9) para la migración `supabase/migrations/20261216000100_modulos_y_alta_cliente.sql`. Marcas: **V** leído en la fuente durante esta sesión, **R** tomado de un documento del repositorio sin releer su fuente original, **NV** sin verificar. En esta sesión no se consultó ninguna fuente externa: todo lo que se dice de programas de terceros es R y remite al documento del repositorio que lo estudió, y las licencias no se releyeron hoy en su archivo LICENSE.

## 1. Por qué ahora

Sembrar cuatro empresas de ensayo dejó a la vista dos huecos que bloquean vender el producto por opciones contratadas. El primero es que no hay función de alta: crear un cliente, su primer administrador, su aceptación de las condiciones de servicio y sus módulos exige inserciones directas como propietario de la base, porque `core.tenant` es de solo lectura para la API **[V, migración 1.1, líneas 370 y 398]**. El segundo es que `core.modulo_tenant.modulo` es texto libre **[V, migración 1.1, línea 159]** y el código solo lee un nombre, `dispositivo_registrado_obligatorio`, dentro de `ledger.ingerir_evento` **[V, migración 1.3, líneas 1492 y 1493]**. Cuadrantes, ausencias, ofertas de turno, pases temporales y placas funcionan tenga o no el cliente el módulo.

## 2. Lo que ya existe en el repositorio y se reutiliza

| Pieza existente | Dónde | Cómo se reutiliza |
|---|---|---|
| Tabla de módulos por cliente con RLS de solo lectura | `core.modulo_tenant` y su política `modulo_leer` (1.1) **[V]** | Sigue siendo la única fuente de qué tiene cada cliente. Se le añade la clave foránea al catálogo |
| Disparador de auditoría de la tabla de módulos y de la de roles | `ledger.auditar_core` sobre `core.modulo_tenant` y `core.rol_usuario` (1.2) **[V]** | Cada fila que el alta o un cambio de módulo escribe queda anotada sin código nuevo |
| Cadena de auditoría inmutable por cliente | `ledger.registrar_auditoria` y `ledger.seudonimo_autor` (1.2, D-036) **[V]** | El alta y cada encendido o apagado dejan además una anotación propia con la referencia del contrato, con el actor seudonimizado |
| Función única del claim y ayudas de rol | `app.current_tenant_id()`, `app.current_rol()`, `app.tiene_mfa()`, `app.es_superadmin()` (1.1) **[V]** | La puerta lee el cliente de ahí. El superadministrador se confirma contra `core.rol_usuario`, como hace `app.soporte_abierto` |
| Sesión confirmada contra la tabla de roles | `l1.sesion()` (1.5a) **[V]** | La puerta va después de esa comprobación, de modo que quien no tiene sesión de cliente sigue recibiendo «Sin permiso» |
| Bloqueo por cliente | `ledger.bloquear_tenant` (1.2) **[V]** | Serializa los cambios de módulo y rechaza un cliente que no existe |
| Aceptación de condiciones de solo inserción | `core.aceptacion_tos` y su disparador de instante (1.1) **[V]** | El alta inserta ahí la aceptación; no hay tabla nueva |
| Decisión previa sobre banderas por cliente | `docs/descubrimiento/D_seguridad_calidad_devops.md`, apartado 3.3 y recomendación 4 **[V, leído hoy en el repositorio]** | Ya recomendaba «tabla propia con RLS, versionada y con auditoría» como solución principal. Esta migración la completa; no cambia de rumbo |
| Regla de plataforma del plan | `docs/PLAN_FASE_1.md`, sección 2 («Alcance de la fase 1»), fila 6 de su tabla: «Sin consola de superadministración ni cobro. Las operaciones de plataforma van por funciones auditadas y guiones» **[V, leído hoy]** | El alta y los módulos son exactamente eso: funciones auditadas, sin pantalla |

## 3. Código abierto y comercial ya estudiado

No se abrió ninguna fuente externa hoy. Lo que sigue resume lo que el repositorio ya tiene escrito, con la marca de aquel estudio rebajada a R.

| Programa | Qué es | Licencia según el estudio del repositorio | Decisión vigente | Dónde está estudiado |
|---|---|---|---|---|
| OpenFeature (SDK de JavaScript) | Interfaz común para leer banderas sin atarse a un proveedor | Apache-2.0 **[R]** | Vigilar: no aporta mientras el proveedor sea una tabla propia | `D_seguridad_calidad_devops.md` 3.3 y `P_software_reglas_como_datos.md` |
| GrowthBook | Banderas y experimentos A/B | MIT fuera de las carpetas `enterprise` **[R]** | Vigilar para experimentos; excesivo para encender módulos | Los mismos dos documentos |
| Flagsmith | Banderas y segmentos por entorno | BSD-3-Clause el repositorio; el servidor quedó sin leer **[R, y NV el servidor]** | Descartado para la configuración del cliente | `P_software_reglas_como_datos.md` |
| Unleash | Banderas con servidor propio | Servidor AGPL-3.0, SDK Apache-2.0 **[R]** | Descartado: la regla del proyecto excluye AGPL | `D_seguridad_calidad_devops.md` 3.3 y `CATALOGO_REUTILIZACION.md` |
| Stripe Billing con Entitlements | Derechos por funcionalidad ligados a productos de cobro | Servicio comercial; SDK MIT **[R]** | Posterior al MVP; el estudio propone que alimente una tabla propia de módulos por webhook | `E_plataforma_servicios_futuros.md` |
| OpenMeter, Autumn | Medición de uso y derechos sobre Stripe | Apache-2.0 el primero; licencia del servidor del segundo sin leer **[R, y NV]** | Vigilar | `E_plataforma_servicios_futuros.md` |

Sobre el alta de clientes no hay ningún estudio en el repositorio: una búsqueda de «onboarding», «alta de cliente» y «aprovision» en `docs/` no devuelve ninguna comparación de programas **[V, búsqueda de hoy]**. Qué ofrecen para esto Supabase u otros proveedores queda **NV**; no se afirma nada de ellos aquí.

## 4. Decisión por pieza

| Pieza | Decisión | Razón |
|---|---|---|
| Catálogo de módulos | **Construir**, una tabla y seis filas | Es la lista de nombres que el propio código entiende. Ningún programa externo la conoce, y atarla por clave foránea es lo que impide que un nombre mal escrito active nada |
| Módulo activo y puerta | **Adaptar** lo que ya había: la misma tabla y una fórmula única, como `app.current_tenant_id()` es la única vía al claim | Un servicio de banderas externo pondría una llamada de red, o un segundo almacén que sincronizar, dentro de funciones que hoy deciden en una sola transacción. La recomendación de `D_seguridad_calidad_devops.md` ya era la tabla propia |
| Puertas en las funciones de entrada | **Construir** con `CREATE OR REPLACE`, copiando el cuerpo vigente | Las cuatro migraciones anteriores ya están aplicadas en la base alojada (D-080) y no se editan |
| Alta de cliente y cambio de módulos | **Construir** como funciones auditadas | Lo manda el plan (sección 2, fila 6). Reutiliza la auditoría, el seudónimo y las tablas existentes; no hay tabla nueva |
| Cobro y derechos comerciales | **No se construye** | Fuera de alcance. Cuando llegue el cobro, su webhook llamará a las mismas funciones de módulo o escribirá la misma tabla |

## 5. Lo que no se construye aquí y por qué

No hay pantalla, función de borde, flujo de acceso ni cobro. Tampoco se cifra la ficha personal, no se permite más de un rol por cuenta (`core.rol_usuario` tiene la cuenta como clave primaria **[V]**), y no hay dependencias declaradas entre módulos: `ofertas_turno` se puede encender sin `cuadrantes`, aunque sin turnos publicados no sirva de nada, y aprobar una oferta exige los dos porque publica un cuadrante (D-087). La puerta no se pone en la lectura de una placa dentro de un evento firmado (`dispositivos.borde_ingerir`), porque rechazar ese evento perdería evidencia de presencia; la razón y el riesgo están en D-082.

## 6. Dudas que quedan

1. Si el alta de dispositivos debe ser también un módulo. Hoy no lleva puerta: registrar un aparato forma parte de la base de presencia.
2. Si la aceptación de las condiciones que anota la plataforma al dar de alta basta ante un abogado, o si hace falta además la aceptación del propio administrador en su primer acceso. La política `tos_insertar` ya permite esa segunda aceptación **[V]**.
3. Cómo se da de alta al primer superadministrador: sigue siendo una inserción del propietario de la base, sin cadena de auditoría de cliente, hueco que la migración 1.2 ya declaraba **[V, comentario de `ledger.auditar_core`]**.

## 7. Correcciones tras la verificación independiente (17-12-2026)

Una verificación independiente encontró seis defectos funcionales, corregidos en la misma migración porque no se había aplicado en ninguna base alojada **[R, lo afirma el encargo]**. Los clientes que ya existen conservan lo que tenían (D-085, que sustituye a D-083), una referencia de contrato da de alta un solo cliente y el texto que se guarda se valida (D-086), y aprobar una oferta exige también `cuadrantes` (D-087). Para la conversión de nombres heredados no se buscó ningún programa: es una regla de datos propia de esta tabla y se construye. Los nombres heredados que se traducen salen de lo que hay en el repositorio y en la base de ensayo local: `nfc_placas` y `presencia` en la siembra de ensayo **[V, leído en el `LEEME.md` de esa base el 16-12-2026]** y `turnos` en la simulación de pruebas anterior **[V, historial de `fixtures/nucleo.sql`]**. Si alguna base tuviera otros nombres, quedan dados de baja con su estado anotado en la auditoría, no traducidos.
