# L6: nota de descubrimiento

Versión 0.2, 24 de noviembre de 2026. Cumple la regla de descubrimiento de `CLAUDE.md` (sección 9): antes de definir nada se averigua qué existe, con qué licencia y qué conviene hacer. Marcas: **V** leído en la fuente, **R** fuente secundaria, **NV** sin verificar.

## 1. Límites de esta búsqueda

La red de la sesión permite hosts limitados. Pude leer directamente el BOE, los repositorios de GitHub mediante `raw.githubusercontent.com` y el registro de npm. No pude abrir los sitios de los fabricantes, los de BSI y NSI, ni EUR-Lex por la vía web, aunque disponía de una copia de la Directiva 2024/2853 descargada en la auditoría previa. En consecuencia:

* Las licencias de código abierto son **V**, porque leí el archivo `LICENSE`.
* Las funciones de los productos comerciales son **R**, extraídas de resultados de búsqueda y fichas de terceros. Ninguna página de fabricante se abrió.
* Ninguna norma técnica (BS 8484, BS 9518, EN 50518) se leyó en fuente oficial. Todo lo que se dice de ellas es **R** y ninguna cifra de esas normas se adopta como criterio de aceptación.
* Los precios de productos comerciales no se encontraron y no se citan.

## 2. Productos comerciales de referencia

Todos los datos de esta tabla son **R**. Sirven para saber qué espera un cliente que ya conoce el mercado, no para copiar nada.

| Referencia | Tipo | Funciones que se observan | Lo que enseña a OpskrOn |
|---|---|---|---|
| Blackline Safety, familia G7 y Loner | Dispositivo dedicado con red celular y opción de satélite, monitorización en nube | Caída, falta de movimiento, check in perdido, SOS con pestillo, texto bidireccional. Temporizador de check in configurable de 30 a 180 minutos según una ficha de distribuidor | Un dispositivo dedicado resuelve la detección y el fallo de cobertura de un modo que una PWA no puede. También vende una aplicación móvil para riesgo menor, lo que sugiere dos niveles de producto |
| OK Alone | Aplicación móvil de check in | Permite acortar el siguiente check in; avisa de check in perdidos por correo, llamada y SMS, solos o combinados | El patrón de «acortar el próximo plazo» es útil cuando el trabajo cambia de riesgo durante la jornada |
| StaySafe, SafetyCulture (flujo de check in), MangoApps Lone Worker | Aplicaciones y módulos de plataforma | MangoApps describe un interruptor de hombre muerto con difusión a administradores por push, correo, SMS y voz | La difusión multicanal a varios responsables es el estándar mínimo de las aplicaciones |
| Teltonika GH5200, Motorola TLK110, brochures de Securitas | Hardware y servicios de PTI (protección de trabajador aislado) | Pulsadores, sensores de caída, alarma local previa a la alarma remota, integración con centro de control | La alarma local previa, que da al trabajador la ocasión de cancelar, es práctica común. Un proveedor sostiene que no se puede asegurar la fiabilidad de una aplicación en un teléfono desconocido, lo que es una opinión comercial y no un criterio normativo |
| Wheere (léxico PTI y DATI) | Documentación sectorial francesa | Define PTI como medida técnica y regulatoria para quien trabaja fuera de la vista de colegas | Confirma que en otros países la figura está tipificada. No se ha leído su base legal |
| Tracmi (hombre muerto para trabajadores solitarios, prensa española) | Dispositivo comercial en España | Funciones de hombre muerto | Existe oferta española. Sin más datos |
| Peoplesafe y SoloProtect | Proveedores británicos de servicios de trabajador solitario | Aparecen en explicaciones de BS 8484. No se pudo leer qué ofrecen | **NV**: no se describen sus funciones |

La conclusión de mercado es doble. Un producto que solo vigila inactividad con una app está bien cubierto y a precios bajos por varias empresas. Un producto con detección de caída o central de monitorización viene casi siempre con dispositivo dedicado y con una central acreditada detrás. OpskrOn no tiene ventaja en ninguno de los dos. Su diferencia posible es la **evidencia inmutable de lo que ocurrió** y el encaje con presencia, órdenes y turnos del mismo tenant. Eso explica por qué L6 se documenta pero no se empuja.

## 3. Normas de referencia

| Norma | Qué es | Estado de lectura | Uso en OpskrOn |
|---|---|---|---|
| BS 8484:2022, código de práctica para servicios de dispositivos de trabajador solitario | Norma británica. La edición de 2022 saca de su ámbito los requisitos de monitorización de centrales, que pasan a BS 9518 **[R, resúmenes de NSI y BSI]** | No leída. Hosts bloqueados | Referencia conceptual de qué significa «servicio de trabajador solitario». No se afirma conformidad con ella ni se adopta. Es una norma del Reino Unido |
| BS 9518, procesamiento de señales de alarma por una central | Complementa a EN 50518 **[R]** | No leída | Solo para el diseño de requisitos si algún día hay central de terceros |
| EN 50518:2019+A1:2023, centros de monitorización y recepción de alarmas | Define dos categorías de centro receptor **[R]** | No leída | Criterio para elegir una central de terceros, no para OpskrOn |
| Cifra de «30 segundos» para conectar con una central | Atribuida a BS 8484 por un proveedor **[R, no confirmada en la norma]** | No verificable | **NV**. No se usa como objetivo |
| BS 7858, selección de personal | Citada por un proveedor para el personal de servicio **[R]** | No leída | Se anota como pregunta para una central de terceros |

No encontré una norma española equivalente leída en fuente oficial. La búsqueda sobre Notas Técnicas de Prevención del INSST sobre trabajo en solitario no devolvió resultados utilizables, de modo que el análisis laboral descansa en el texto de la Ley 31/1995 **[V]** y queda como encargo para un técnico de prevención y un abogado. El texto consolidado de esa ley, descargado del BOE, **no contiene** las palabras «solitario» ni «aislado» **[V, búsqueda de texto sobre el consolidado]**. La obligación del empresario se deduce de los preceptos generales de evaluación de riesgos y de medidas de emergencia, que se citan en `06_legal_y_datos.md`.

## 4. Código abierto

| Proyecto | Qué es | Licencia leída | Decisión |
|---|---|---|---|
| `adamdecaf/deadcheck` | Interruptor de hombre muerto automático que usa servicios externos para el disparo final, de modo que la alerta sale aunque caiga la infraestructura propia **[R, descripción del resultado de búsqueda]** | Apache-2.0 **[V, `LICENSE` en la rama principal]** | **Estudiar y reimplementar la idea.** El principio de que el vigilante no puede depender de la disponibilidad del sistema vigilado se aplica al guardián externo de L6. No se incorpora su código porque es una herramienta general de un solo mantenedor y no entiende de tenants, RLS ni libro de eventos |
| `circa10a/dead-mans-switch` | Aplicación autoalojada con interfaz, API y CLI que envía mensajes por varios proveedores si no se reinicia un temporizador **[R]** | MIT **[V, `LICENSE`, 2026]** | **Estudiar.** Es el modelo de datos más cercano (temporizadores, reinicio, proveedores). No se adopta como núcleo: OpskrOn necesita plazos dentro de Postgres con aislamiento por tenant y eventos encadenados |
| Traccar (servidor) | Plataforma abierta de seguimiento GPS con soporte de más de 200 protocolos **[V, README]** | Apache-2.0 **[V, `LICENSE.txt`]** | **Descartar para L6.** Es seguimiento continuo, que el plan descarta como decisión de producto, y añade un servicio Java más que operar. Podría reconsiderarse solo si se integra un pulsador de tercero que ya hable uno de sus protocolos |
| LastSignal, Gone Man's Switch | Interruptores de hombre muerto de uso personal **[R]** | **NV** | No se usan |
| Aplicaciones de trabajador solitario abiertas | No se encontró ninguna madura con cadena de escalado **[R]** | n/a | Confirma que hay que construir la cadena |

No se incorpora código AGPL, GPL ni BSL. Ninguno de los proyectos revisados lo es.

## 5. Piezas de plataforma que ya están decididas o disponibles

| Pieza | Papel en L6 | Estado | Licencia o condición | Decisión |
|---|---|---|---|---|
| Supabase Postgres con RLS, `pg_cron` y `pgmq` | Plazos de sesión, motor de vencimientos y cola de envíos | Decidido en el catálogo | Servicio de Supabase; PostgreSQL para pgmq **[V]** | **Adoptar.** La granularidad mínima de `pg_cron` y el rendimiento de un barrido por minuto son **NV** y se miden en L6-R |
| `web-push` (npm) | Notificación push al navegador | 4.0.0 en el registro **[V]** | MPL-2.0 **[V]**: se usa como dependencia sin modificar | **Adoptar como canal no crítico**, como ya fija el plan |
| Web Push en iPhone | Entrega de push a responsables y trabajadores con iPhone | Disponible desde iOS y iPadOS 16.4 solo para aplicaciones web añadidas a la pantalla de inicio, con permiso pedido tras una acción del usuario **[R, blog de WebKit citado por buscadores]** | Estándar | Es la razón principal de que el push no pueda ser el único canal |
| SMS y voz mediante un agregador | Canales críticos de alerta | El conector de Bird expone envío de SMS, llamadas de voz y recibos de entrega **[R, lista de herramientas de la sesión]** | Servicio comercial; el plan estima 0,07 a 0,09 euros por SMS en España **[R]** | **Comprar**, con proveedor por decidir y un segundo proveedor de respaldo como requisito de la puerta (G-10) |
| Resend o equivalente | Correo | Candidata del catálogo | Servicio | Adoptar **solo como canal informativo**, nunca como canal de emergencia |
| Realtime de Supabase | Actualización de la pantalla del responsable | Catálogo | Servicio | Adoptar con canal por tenant; nunca como único aviso |
| Monitorización externa de latidos | Guardián independiente que vigila al motor de L6 | Sin candidata verificada | **NV** | **Por decidir.** Requisito: proveedor distinto del que aloja el motor |
| `ntag424`, immudb y otros | No aplican a L6 | n/a | AGPL o BSL | Se mantienen descartados por el catálogo |

## 6. Qué no existe y hay que construir

1. **El plazo vivo en el servidor** como mecanismo central (sesión, vencimiento, prórroga por confirmación), integrado con el libro de eventos de OpskrOn.
2. **La cadena de escalado versionada y configurable en tres niveles** con acuse por persona y no por entrega.
3. **El canario de extremo a extremo** que prueba periódicamente cada canal hasta un dispositivo propio y alimenta el estado de protección que ve el trabajador.
4. **La comprobación previa** que impide iniciar una sesión si el dispositivo, los permisos o la cadena no están sanos.
5. **El comportamiento sin red declarado** (estados, ventanas sin cobertura, SOS en cola con alternativas manuales visibles).
6. **El libro de eventos de alertas** con hash encadenado en el servidor y las reglas de retención y de acceso a la posición.

## 7. Decisión resumida

| Capacidad | Decisión |
|---|---|
| Aviso de inactividad y check in | **Construir** sobre Postgres, con la idea del guardián externo tomada de deadcheck |
| Botón SOS en PWA | **Construir**, con alternativas manuales siempre visibles |
| Aviso de caída | **Descartar** para el producto. Reservar como señal F de un dispositivo de tercero |
| Notificación push | **Adoptar** con `web-push`, como canal no crítico |
| SMS y voz | **Comprar**, con proveedor principal y de respaldo |
| Central receptora de alarmas | **Descartar construir.** Solo integración con un tercero autorizado tras opinión jurídica |
| Hardware de pulsador | **Descartar por ahora.** Posible reventa sin marca más adelante |
| Seguimiento GPS continuo | **Descartar** (decisión de producto del plan) |
| Seguridad de la cadena en cuanto a normas técnicas | **Estudiar BS 8484 y EN 50518 en fuente oficial** antes de cualquier oferta con central. Hasta entonces, **NV** |

## 8. Pendiente de leer en fuente oficial

BS 8484:2022, BS 9518 y EN 50518 (precio y lectura de las normas); la web de cada fabricante de la tabla 2; el RD 171/2004 de coordinación; las Notas Técnicas de Prevención del INSST sobre trabajo en solitario; la guía de la Comisión sobre el ámbito de la Directiva de equipos radioeléctricos; el texto de transposición de la Directiva 2024/2853 en España.
