# Interfaces de acceso, de dueño y de cada perfil, con interruptores

Versión 0.1, 25 de noviembre de 2026, borrador. Responde a la petición del propietario de partir de las plantillas de shadcn y de Vercel para tener interfaces completas, por perfil y desde el principio, de modo que no se diseñen a ciegas y que cada cliente apague lo que no use. Marcas: [V] comprobado en la fuente, [R] fuente secundaria o documento del repositorio, [NV] propuesta de OpskrOn sin comprobar. Este documento no repite lo que ya existe: reutiliza `docs/descubrimiento/N_plantillas_de_paneles.md`, `docs/diseno_paneles/CATALOGO_COMPONENTES_Y_PLANTILLAS.md` y `docs/diseno_paneles/PANELES_POR_LINEA.md`, y añade lo que faltaba: las pantallas de acceso, la consola del dueño y la de plataforma, y el sistema de interruptores.

## 1. Qué se estudió y qué se concluyó

El estudio de plantillas ya estaba hecho y leído de las fuentes: 11 plantillas de Vercel con su licencia y su pila, 97 bloques de shadcn y el inventario de componentes [V, informes N y del catálogo]. Hoy se volvió a consultar el registro vivo de shadcn y confirma 65 componentes de interfaz, entre ellos `input-otp` para el código del segundo factor, `command`, `combobox`, `kbd` y `resizable`, y ningún componente ni bloque de ajustes, de cuenta, de equipo, de paso a paso ni de tabla de datos [V, ui.shadcn.com/r/index.json, 25-11-2026]. Los bloques disponibles para esto son `login-01` a `login-05`, `sidebar-01` a `sidebar-16` y `dashboard-01` [V, catálogo sección 2.4].

La conclusión es doble. Primero, shadcn resuelve la carcasa, los formularios, las tablas y el código de verificación, pero no las pantallas de administración de una cuenta: esas se componen con sus piezas y siguen el patrón de equipos e invitaciones del starter oficial de Vercel (`nextjs/saas-starter`, MIT, con equipos y autenticación propia [V, informe N sección 4]), sin copiar su modelo de datos, que no usa RLS. Segundo, ninguna plantilla de Vercel se adopta: las que traen autenticación de terceros o carecen de licencia se descartan, y la de Studio Admin solo aporta la estructura de carpetas y el mecanismo de preferencias con persistencia declarada [V, informe N]. Todo lo demás se construye con piezas de shadcn y queda anotado en la sección 8.

## 2. Perfiles

| Perfil | Quién es | Dónde trabaja | Rol en la base de datos |
|---|---|---|---|
| Operario | Quien ficha, hace rondas u órdenes | Móvil y pantallas de una sola acción | `operario` |
| Supervisor | Responsable de una zona o sede | Móvil y navegador | `supervisor` |
| Dispatcher | Centro de coordinación | Navegador | `dispatcher` |
| Dueño de la cuenta | Administrador del cliente, con segundo factor | Navegador | `admin_tenant` |
| Plataforma | Personal de OpskrOn | Consola propia | `superadmin` |
| Lectores | Auditor temporal, representación de los trabajadores, encargado de centro | Navegador, solo lectura | Por definir en 1.6 |
| Visitante y sustituto | Persona con pase de 1 a 24 horas | Pantalla única | Sin cuenta |

«Dueño» se entiende aquí como el administrador del cliente, que es quien manda en su cuenta, y la consola de plataforma como la del propietario de OpskrOn. Si el propietario quiso decir otra cosa, el cambio es de nombre y no de estructura.

## 3. El sistema de interruptores

La petición de apagar lo que no se use exige tres capas distintas, porque la decisión de apagar pertenece a quien paga o a quien opera.

| Capa | Qué apaga | Quién la cambia | Dónde vive | Estado |
|---|---|---|---|---|
| A. Líneas y módulos | L1 a L6, NFC, asistente IA, accesos | Plataforma, según el contrato | `core.modulo_tenant`, solo escritura del servidor | Construida en 1.1 [V] |
| B. Pantallas y opciones | Pantallas, secciones y campos que el cliente no usa | Dueño de la cuenta | Dato versionado por tenant y por centro | Propuesta [NV], se construye en 1.7 |
| C. Widgets y distribución | Widgets del panel y su orden | Dueño, y supervisor en su vista | Distribución versionada de `PANELES_POR_LINEA.md` 5.6 | Diseñada, construcción en E2 |

Reglas comunes [NV]:

1. **Apagar es ocultar y bloquear.** Una pantalla apagada desaparece de la barra lateral y su ruta responde igual que una inexistente, y la función de servidor que la alimenta rechaza la operación. Ocultar solo en la interfaz no cuenta, porque el aislamiento lo impone la base de datos y no la pantalla.
2. **Apagar no borra.** Los datos y la configuración se conservan, y reactivar restaura la disposición, igual que ya se decidió para las líneas [R, PANELES 5.4].
3. **Cinco estados visibles al dueño:** activa, apagada por el cliente, apagada porque no está contratada, oculta para su rol y suelo. El suelo no se apaga nunca. Una pantalla apagada por falta de contrato muestra el motivo y cómo pedir su activación.
4. **Suelos.** Los de `PANELES_POR_LINEA.md` 3.3, más las pantallas de entrada y segundo factor, la de dispositivo revocado, la auditoría de cambios, las condiciones aceptadas y la lista de sesiones de soporte que el cliente siempre puede ver.
5. **Vista previa de impacto antes de apagar** (pieza K-17): qué roles, usuarios, alertas y exportaciones cambian. Apagar una opción de la que otra depende lo avisa y pide confirmación.
6. **Valor de partida:** las pantallas de la plantilla elegida van activas y el resto de lo contratado va apagado pero presente, de modo que un cliente completo ve todo disponible y uno pequeño ve solo lo que usa.
7. **Los interruptores se registran** en la auditoría con quién, cuándo y qué versión.

## 4. Interfaces de acceso, comunes a todos

| Id | Pantalla | Quién | Componentes shadcn | A medida | Interruptor | Fase |
|---|---|---|---|---|---|---|
| A1 | Entrada con correo y enlace o código | Todos con cuenta | `login-05` o `login-01`, `field`, `button` | Mensajes sin revelar si la cuenta existe | Suelo | 1 |
| A2 | Segundo factor con código | Administradores, obligatorio | `input-otp`, `card`, `alert` | Cuenta atrás y reintentos limitados | Suelo para `admin_tenant`; opcional para los demás | 1 |
| A3 | Alta de clave de dispositivo o passkey | Quien ficha con móvil | `dialog`, `field`, `alert` | Flujo WebAuthn; el mecanismo exacto sigue abierto [R, CLAUDE.md sección 12] | Capa B | 1 |
| A4 | Aceptar invitación y fijar acceso | Persona invitada | `card`, `field`, `button` | Enlace de un solo uso con caducidad | Suelo | 1 |
| A5 | Recuperar el acceso | Todos | `card`, `field` | Para roles altos exige aprobación de un administrador | Suelo | 1 |
| A6 | Sesión caducada | Todos | `alert`, `dialog` | Conserva el trabajo sin red | Suelo | 1 |
| A7 | Dispositivo no registrado, revocado o con borrado local ordenado | Quien usa un terminal | `alert`, `empty` | Texto claro sin pistas técnicas, y borrado local inmediato | Suelo | 1 |
| A8 | Elegir sede o ámbito | Supervisor o dispatcher con varias sedes | `command`, `select` | Solo ofrece sedes del claim | Capa B | 1 |
| A9 | Mi cuenta y seguridad: sesiones y dispositivos activos, idioma | Todos | `tabs`, `table`, `switch`, `alert-dialog` | Cierre remoto de una sesión | Suelo | 1 |
| A10 | Pase temporal con cuenta atrás | Sustituto, visitante | `card`, `progress`, `badge` | K-14 | Capa A (L5) | Con L5 |

Los bloques de alta (`signup-01` a `signup-05`) no se usan, porque OpskrOn da de alta por invitación o por código [R, catálogo 2.4].

## 5. Consola del dueño de la cuenta

La barra lateral es `sidebar-07` en escritorio, con `sidebar-08` para la navegación secundaria de Gestión y `sidebar-13` para el diálogo de ajustes [R, catálogo]. Los ajustes de la cuenta se agrupan en una sola entrada de menú con sus secciones.

| Id | Pantalla | Qué hace | Componentes shadcn | A medida | Interruptor | Fase |
|---|---|---|---|---|---|---|
| B1 | Inicio | Panel base del administrador con los widgets comunes y de las líneas activas | `card`, `chart`, `table`, `tabs` | K-02, K-03, K-07 | Capa C | 1 |
| B2 | Asistente de arranque | Cinco pasos hasta tener texto informativo y plantilla elegida | `card`, `field`, `progress` | Indicador de pasos, porque shadcn no trae `stepper` [V] | Suelo hasta completarlo | 1 |
| B3 | Sedes y zonas | Alta, edición y geocerca | `table`, `dialog`, `alert-dialog` | Mapa con MapLibre y terra-draw | Capa B | 1 |
| B4 | Personas y roles | Alta, baja, rol, ámbito por sede, caducidad de temporales, carga desde CSV | `table`, `dialog`, `select`, `input`, `badge` | K-09 para el origen de cada dato | Capa B | 1 |
| B5 | Placas, dispositivos y revocación | Registro, estado de envío y botón de revocar con borrado local | `table`, `alert-dialog`, `badge` | K-02 | Capa B | 1 |
| B6 | Política de presencia | Métodos, nivel mínimo, reglas, versiones y comparación | `tabs`, `field`, `calendar`, `textarea`, `select` | K-09, K-10, K-17 | Capa B por sección | 1 |
| B7 | Textos informativos y condiciones | Versiones del texto a los trabajadores y registro de aceptaciones de las condiciones de servicio | `tabs`, `textarea`, `table` | Comparación de versiones | Suelo | 1 |
| B8 | Exportaciones e informes | Lo que el rol puede exportar, con registro de cada exportación | `table`, `dialog`, `select` | Informe de presencia firmado | Capa B | 1 |
| B9 | Auditoría de cambios | Quién cambió qué y cuándo, incluidos los interruptores | `table`, `sheet`, `input-group` | Filtros guardables | Suelo | 1 |
| B10 | Seguridad de la cuenta | Exigir segundo factor, caducidad de sesión, claves de dispositivo | `field`, `switch`, `alert` | Solo permite endurecer, no relajar por debajo del suelo | Capa B | 1 |
| B11 | Soporte | Abrir o cerrar una sesión de soporte con motivo y plazo, y ver quién entró y por qué | `table`, `dialog`, `badge` | Cuenta atrás y cierre anticipado | Suelo | 1 |
| B12 | Interruptores | Árbol de pantallas y opciones con su estado y vista previa de impacto | `table`, `switch`, `badge`, `sheet` | K-17 y los cinco estados | Suelo | 1.7 |
| B13 | Líneas y módulos | Qué está contratado y activo, con petición de activación | `card`, `badge`, `button` | Solo lectura para el cliente | Capa A | 1 |
| B14 | Marca y tema | Logotipo, color primario y control de contraste | `field`, `card`, `tabs` | Informe de contraste | Capa B | E2 |
| B15 | Distribución de paneles y vistas compartidas | Orden, tamaño y bloqueo por rol y por centro | `sheet`, `button`, `select` | K-08, K-17, K-18 | Capa C | E2 |
| B16 | Plantillas y galería | Elegir plantilla de panel y de política por sector | `card`, `radio-group` | K-18 | Capa B | E2 |
| B17 | Facturación y plan | Fuera de la fase 1 | Por decidir | Stripe, posterior al producto mínimo [R, PLAN_FASE_1] | Capa A | Después |

## 6. Consola de plataforma

La fase 1 no incluye consola de plataforma: las operaciones van por funciones auditadas [V, PLAN_FASE_1, riesgo 6]. Se documenta ahora para que el esquema de datos y los interruptores la esperen, y se construye después, con Refine o shadcn-admin-kit como candidatas a vigilar [R, informe N].

| Id | Pantalla | Qué hace | Fase |
|---|---|---|---|
| C1 | Clientes | Alta, estado, región y condiciones aceptadas | Después |
| C2 | Módulos por cliente | Interruptores de la capa A, con motivo y registro | Después |
| C3 | Catálogo de widgets y plantillas | Publicar con la aprobación de un segundo superadministrador [R, PANELES 5.1] | Después |
| C4 | Sesiones de soporte | Ver las abiertas por los clientes y entrar solo en ese plazo, de solo lectura y sin datos personales [V, D-020] | Después |
| C5 | Versiones y flags | Despliegues, versiones de política y de plantillas | Después |
| C6 | Salud | Integridad del libro por cliente, proveedores, terminales agregados | Después |
| C7 | Dispositivos | Revocación de emergencia y kill switch global | Después |
| C8 | Auditoría de plataforma | Todo cambio de plataforma con su aprobador | Después |

## 7. Perfiles de trabajo

Las pantallas de operario, supervisor, dispatcher y lectores ya están descritas por línea en `CATALOGO_COMPONENTES_Y_PLANTILLAS.md` 3.2 y `PANELES_POR_LINEA.md` sección 4, con sus 14 maquetas. Aquí solo se añade lo que cambia con esta petición.

| Perfil | Lo que se añade |
|---|---|
| Operario | Las pantallas A1 a A9, y un menú de una sola acción cuyas opciones aparecen según lo que el cliente tenga activo. No se reconfigura, pero sí se apaga por pantalla desde la capa B [R, PANELES 5.2]. |
| Supervisor | A8 para elegir sede, vistas guardadas propias y las pantallas por línea cuando estén activas. No ve la consola B. |
| Dispatcher | Las mismas pantallas por línea que el supervisor, con alcance de cliente, y sin edición de eventos ni de reglas. |
| Lectores | Una vista de lectura con los mismos widgets, nombres enmascarados según la política y sin exportación fuera de su alcance. El detalle queda para 1.6, cuando se defina su rol. |

## 8. Qué se reutiliza y qué se construye

**Se usa tal cual.** Los 35 componentes base de la fase 1 del catálogo más `input-otp` y `command`, que este documento añade, con `sidebar-07`, `sidebar-08`, `sidebar-13`, `sidebar-16`, `login-01` o `login-05` y `dashboard-01` como referencia [R, catálogo 8]. Todos con licencia MIT leída [V].

**Se toma como referencia sin copiar.** El patrón de equipos, invitaciones y roles de `nextjs/saas-starter`, y la persistencia declarada de preferencias de Studio Admin, con su Google Tag retirado [V, informe N].

**Se construye a medida**, además de las 19 piezas del catálogo: indicador de pasos para el asistente, formulario de ajustes agrupado por secciones con estado de origen, árbol de interruptores con los cinco estados, vista previa de impacto de apagado, pantalla de dispositivo revocado, flujo de alta de passkey y selector de ámbito. Ninguna existe en el registro de shadcn [V, 25-11-2026].

**Se descarta.** Todo lo que el informe N descartó: plantillas con autenticación de terceros o sin licencia, y cualquier dependencia que envíe datos fuera de la UE.

## 9. Efecto sobre el plan de la fase 1

El plan aprobado limita la subetapa 1.7 a un panel mínimo para supervisor, dispatcher y administrador con distribución fija [V, PLAN_FASE_1 sección 1.7]. Con esta petición la subetapa pasa a construir la **carcasa completa**: todas las pantallas A y B de la tabla con fase 1, el sistema de interruptores de la capa B y los marcadores de las pantallas de líneas aún no construidas, que aparecen apagadas con el motivo «próximamente». El contenido de cada línea llega con su subetapa o etapa. La consola de plataforma sigue fuera de la fase 1. Esta ampliación aumenta el tamaño de 1.7, de mediano a grande [NV], y se registra en D-021.

## 10. Pruebas y validación

Se prueba con la misma simulación de empresa: dos clientes, los cinco roles y cada pantalla encendida y apagada, comprobando que apagar bloquea la función de servidor y no solo la ruta, que un suelo no se apaga y que reactivar restaura la configuración. La accesibilidad se prueba con teclado y lector de pantalla en cada pantalla de acceso. Lo que no se puede probar sin personas, y se marca como pendiente: la jerarquía visual y la densidad la valida un diseñador, y que un dueño encuentre y apague una opción en menos de un minuto lo valida un administrador real durante el piloto.
