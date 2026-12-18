# Descubrimiento C: software de operaciones de campo y competidores

Fecha: 21 de noviembre de 2026. Método: licencias leídas con curl sobre raw.githubusercontent.com y registros npm y PyPI; precios y funciones de productos comerciales por búsqueda web (sitios comerciales bloqueados, marcados [R]). La API de GitHub no estaba habilitada en esta sesión, de modo que no hay fechas de último commit ni estrellas; la actividad solo se infiere de la fecha de publicación en npm o PyPI cuando existe.

Etiquetas: **[V]** leído en la fuente ahora, **[R]** fuente secundaria, **[NV]** no verificado.
Recomendaciones: ADOPTAR (integrar o usar como servicio), ADAPTAR (reimplementar modelo de datos o ideas), VIGILAR, DESCARTAR. Las marcas **AGPL** señalan código que no se puede incorporar.

## Resolución de pendientes del plan

| Pendiente del plan (sección 12) | Resultado |
|---|---|
| Licencia real de Atlas CMMS | El archivo LICENSE de `Grashjs/cmms` (rama main) es **GNU AGPL v3** **[V]**. El README y varios listados dicen GPLv3 con licencia comercial para marca blanca, SSO y funciones avanzadas **[R]**. Prevalece el archivo: tratar como AGPL. No incorporar código. |
| Frappe Framework | LICENSE MIT **[V]**. |
| ERPNext y Frappe HRMS | `license.txt` GPL v3 **[V]**. Copyleft fuerte, solo estudiar. |
| KoboToolbox (kpi) | LICENSE AGPL v3 **[V]**. kobocat tiene licencia BSD de estilo antiguo (cabecera Modi Research Group) **[V parcial]**, pero depende del conjunto. No incorporar. |
| ODK Collect y ODK Central | Apache 2.0 **[V]**. |
| Odoo | COPYRIGHT/LICENSE: Community bajo LGPL v3 **[V]**; Enterprise propietario **[R]**. La rama master declara versión 20.1 alfa **[V]**. |

## Parte 1. Mantenimiento, órdenes y formularios

| # | Candidato | Qué resuelve | Licencia y cómo se verificó | Actividad | Precio | Encaje y riesgos | Recomendación |
|---|---|---|---|---|---|---|---|
| 1 | [Atlas CMMS](https://github.com/Grashjs/cmms) | CMMS de órdenes, activos, preventivo, piezas, app móvil | AGPL v3 en LICENSE **[V]**; licencia comercial aparte **[R]**; README y notas de versión discrepan (GPL frente a AGPL) | Releases recientes **[R]** | Autoalojado gratis; comercial desde unos 10 a 15 USD por usuario al mes, cifras inconsistentes entre Capterra y GetApp **[R]** | Cubre L3 casi entera, pero es monolito Java más Spring con modelo single tenant propio; no encaja con RLS ni con offline. AGPL impide copiar | ADAPTAR (solo ideas de modelo: orden, activo, ubicación, PM, piezas). No integrar |
| 2 | [openMAINT](https://www.openmaint.org) sobre CMDBuild | Gestión de activos, espacios y mantenimiento de instalaciones | AGPL con condición de mantener el logotipo (sección 7b) **[R]**; no leí LICENSE | Mantenido por Tecnoteca **[R]** | Código gratis; soporte y algunas funciones por suscripción **[R]** | Muy rico en modelo (CMDB, espacios, BIM) pero pesado y enfocado a gran organización; disputa sobre el titular del copyright | ADAPTAR solo el modelo de activos y espacios. No integrar |
| 3 | [ERPNext](https://github.com/frappe/erpnext) (módulos Maintenance, Assets, Projects) | ERP con visitas de mantenimiento, calendario de mantenimiento de activos, partes de horas | GPL v3 en license.txt **[V]** | Muy activo (v16 en README) **[V parcial]** | Gratis; Frappe Cloud de pago **[R]** | Útil como referencia de DocTypes. Es un ERP completo, no se integra por peso. GPL: no copiar | ADAPTAR (modelo de visita y calendario de mantenimiento) |
| 4 | [Frappe HRMS](https://github.com/frappe/hrms) | Tipos de turno, asignación de turnos, asistencia, ausencias, nómina | GPL v3 **[V]** | Activo **[R]** | Gratis | Mejor referencia abierta de "tipo de turno + asistencia calculada" y de solicitud de turno. Su app móvil y el check-in son ligeros | ADAPTAR (L1 y L4) |
| 5 | [Frappe Framework](https://github.com/frappe/frappe) | Framework low-code, DocTypes, permisos | MIT **[V]** | Activo **[R]** | Gratis | Solo útil si se adoptara Frappe como plataforma, lo que choca con Supabase y RLS | DESCARTAR como base; VIGILAR |
| 6 | [Odoo Community](https://github.com/odoo/odoo) (hr_attendance, maintenance, planning es Enterprise) | ERP con asistencia con kiosco, mantenimiento de equipos | LGPL v3 Community **[V]**; Enterprise propietario **[R]** | Muy activo (20.1 alfa) **[V]** | Community gratis; Enterprise de pago | Referencia de kiosco como dispositivo con token, mantenimiento básico. El módulo de planificación de turnos es solo Enterprise **[R]**. LGPL permite enlazar pero Odoo es Python/Postgres propio y no se integra | ADAPTAR (kiosco y modelo de equipos) |
| 7 | [MaintainX](https://www.getmaintainx.com) | CMMS con listas de comprobación, órdenes, chat, app móvil con offline | Propietario | n/a | Basic gratis; Essential unos 20 a 25 USD y Premium 65 a 75 USD por usuario al mes **[R]** | Referencia de producto líder: plantillas de procedimiento con fotos y firma, e informes. Su audiencia es industria anglosajona | VIGILAR (benchmark) |
| 8 | [Limble](https://limblecmms.com) | CMMS: órdenes, PM, inventario, informes | Propietario | n/a | Desde unos 28 USD por usuario al mes **[R]** | Benchmark | VIGILAR |
| 9 | [UpKeep](https://upkeep.com) | CMMS móvil, PM y checklists en Premium | Propietario | n/a | Essential 24 USD, Premium 55 USD por usuario al mes **[R]** | Benchmark. Los checklists y el tiempo/mano de obra están en el plan caro | VIGILAR |
| 10 | [Fiix](https://fiixsoftware.com) | CMMS (Rockwell): órdenes, activos, PM | Propietario | n/a | Gratis con 25 PM activos; Basic unos 45 USD por usuario al mes **[R]** | Referencia de plan gratuito con órdenes ilimitadas, que presiona precios | VIGILAR |
| 11 | [ODK Collect](https://github.com/getodk/collect) y [ODK Central](https://github.com/getodk/central) | Formularios XLSForm offline en Android, servidor con API y sincronización | Apache 2.0 en LICENSE.md de ambos **[V]** | Proyecto maduro **[R]** | Gratis | Ideas excelentes: formulario como dato versionado, borradores, envío idempotente. Collect es solo Android nativo, no sirve para PWA; Central es Node más Postgres y modelo de proyecto propio | ADAPTAR el modelo (XLSForm/ODK XForms) y VIGILAR. Collect solo como referencia |
| 12 | [KoboToolbox](https://github.com/kobotoolbox/kpi) | Plataforma de encuestas humanitaria sobre Enketo | AGPL v3 **[V]** | Activo **[R]** | Gratis, instancias de pago **[R]** | AGPL: no incorporar | DESCARTAR código; el modelo de formulario es el de XLSForm |
| 13 | [SurveyJS](https://github.com/surveyjs/survey-library) (`survey-core`) | Motor de formularios JSON con lógica, paneles, validación | MIT en LICENSE **[V]**; npm `survey-core` 3.2.7, 18 nov 2026, MIT **[V]** | Muy activo **[V]** | Biblioteca gratis; Creator (editor visual) y paneles de pago por desarrollador **[R]** | Candidato fuerte para ejecutar formularios y checklists como JSON versionado, pero el editor visual es de pago; las tarjetas de acción única del protocolo exigen interfaz propia sobre el esquema | ADOPTAR el runtime de formulario si el esquema propio resulta insuficiente; ADAPTAR si no |
| 14 | [Formbricks](https://github.com/formbricks/formbricks) | Encuestas y feedback | LICENSE mixto: AGPL en general, MIT solo en paquetes de SDK, directorio `ee` con licencia comercial **[V]** | Activo (npm `@formbricks/surveys` 1.99.0 es de marzo de 2024, desfasado) **[V]** | Gratis y nube | Producto de feedback, no de checklists de campo | DESCARTAR |
| 15 | [SafetyCulture](https://safetyculture.com) (iAuditor) | Inspecciones y checklists móviles, tareas, formación | Propietario | n/a | Gratis limitado; Premium unos 24 USD por puesto y mes anual **[R]**; offline no verificado **[NV]** | Competidor directo en protocolos guiados con fotos. Sin evidencia criptográfica ni cuadrantes **[NV]** | VIGILAR (benchmark principal de L3) |

## Parte 2. Rondas, visitantes, turnos, fichaje y firma

| # | Candidato | Qué resuelve | Licencia y cómo se verificó | Actividad | Precio | Encaje y riesgos | Recomendación |
|---|---|---|---|---|---|---|---|
| 16 | Guard tour abierto | Rondas de vigilancia con NFC | La búsqueda no encontró ningún proyecto abierto maduro; todos los resultados son comerciales **[R]** | n/a | n/a | Confirma el hueco que ya señalaba el plan: L2 es desarrollo propio, reutilizando la placa NFC y el motor de eventos | n/a (construir, con el modelo de ronda copiado de los comerciales) |
| 17 | Comerciales de guard tour: Silvertrac, Omnigo, Patrol Points, COREDINATE, FlexPatrol | Rondas con NFC, código de barras, baliza o GPS, incidencias, informes al cliente | Propietarios | n/a | No publicados en las fuentes consultadas **[NV]** | Son el benchmark de L2: ruta, ventanas, ronda tardía, informe al cliente, incidencias con foto. Ninguno mostró evidencia criptográfica **[R]** | VIGILAR (benchmark) |
| 18 | [Traccar](https://github.com/traccar/traccar) | Servidor de seguimiento GPS con geocercas y eventos | Apache 2.0 en LICENSE.txt **[V]** | Muy activo **[R]** | Gratis | Es un servidor Java para dispositivos GPS; OpskrOn prohíbe seguimiento continuo. Aporta la idea de separar ingestión de eventos y reglas | ADAPTAR (idea). No integrar |
| 19 | [tcedi-ovms](https://github.com/tcedi/tcedi-ovms) | Visitantes: registro, badge, impresión | Apache 2.0 **[V]** | Desconocida **[NV]** | Gratis | Aplicación interna de empresa, sin multi tenant ni offline | ADAPTAR (campos y flujo) |
| 20 | [visitas](https://github.com/djsincla/visitas) | Registro de visitantes ligero, Node más SQLite, API | Apache 2.0 **[V]** | Desconocida **[NV]** | Gratis | Proyecto pequeño, útil como referencia de flujo mínimo | VIGILAR |
| 21 | [EasyVisit](https://github.com/ozzi-/EasyVisit) | Visitantes recurrentes, avisos por correo y SMS, auditoría a syslog | No pude leer LICENSE en main ni master **[NV]** | Desconocida **[NV]** | Gratis | No usar mientras no se confirme la licencia | VIGILAR |
| 22 | Comerciales de visitantes (Envoy, Sign In App, The Receptionist, etc.) | Preregistro, QR, badges, anfitrión avisado, listas de evacuación | Propietarios | n/a | No verificados **[NV]** | Benchmark de L5: preregistro, QR, aviso al anfitrión, pase temporal, evacuación. Para obra y fábricas añaden documentación y formación previa **[NV]** | VIGILAR (benchmark) |
| 23 | [Timefold Solver](https://github.com/TimefoldAI/timefold-solver) y [quickstarts](https://github.com/TimefoldAI/timefold-quickstarts) | Optimización de cuadrantes (employee scheduling) con restricciones | Edición Community Apache 2.0 (LICENSE.txt) **[V]**; edición Enterprise propietaria con multihilo y Nearby Selection **[R]**; PyPI `timefold-solver` 1.10.0a0 Apache **[V]** | Activo **[V]** | Community gratis; Enterprise y Platform (Spark, Flow, Horizon) sin precio público **[R]** | Resuelve la asignación automática óptima, pero es JVM (o Python sobre JVM): no corre en Edge Functions de Supabase ni en el cliente. Exige un servicio aparte. Es un diferencial posterior, no del MVP de L4 | VIGILAR para fase 3; ADOPTAR Community como servicio aislado si se pide cuadrante automático |
| 24 | [OptaPlanner](https://github.com/apache/incubator-kie-optaplanner) | Antecesor de Timefold | Apache 2.0 **[V]** | El fork Timefold (2023) lo supera; el repositorio de Apache parece en retirada, README no accesible **[R/NV]** | Gratis | Sin ventaja sobre Timefold | DESCARTAR |
| 25 | [Google OR-Tools](https://pypi.org/project/ortools/) CP-SAT | Solver de restricciones, usado para turnos | Apache 2.0, PyPI 9.15 **[V]** | Activo **[V]** | Gratis | Alternativa menos pesada que Timefold si se hace un solver sencillo en Python; más trabajo de modelado | VIGILAR |
| 26 | [FullCalendar](https://github.com/fullcalendar/fullcalendar) | Vista calendario y cuadrante | Núcleo MIT **[V]**, npm 7.1.5 del 12 nov 2026; las vistas de recursos y línea de tiempo son del plan Premium de pago **[R]** | Muy activo **[V]** | Núcleo gratis; Premium de pago | Un cuadrante por trabajador y día necesita vista de recursos, que es de pago | ADOPTAR solo el núcleo si hay vista de mes; evaluar coste de Premium |
| 27 | [Schedule-X](https://github.com/schedule-x/schedule-x) | Calendario moderno | MIT **[V]**, npm 4.9.1 del 29 sep 2026 **[V]** | Activo **[V]** | Núcleo gratis; plugins de pago **[R]** | Opción ligera a FullCalendar; el cuadrante tipo rejilla trabajador por día probablemente requiera componente propio **[NV]** | VIGILAR |
| 28 | [holidays](https://pypi.org/project/holidays/) (Python) | Calendarios de festivos por país y región | MIT, PyPI 0.109 **[V]** | Activo **[V]** | Gratis | Útil para validar festivos autonómicos y locales en España en un servicio de validación; los festivos locales exactos deben seguir siendo datos del tenant | ADOPTAR (datos de partida) con revisión |
| 29 | [Kimai](https://github.com/kimai/kimai) | Registro de tiempo por proyecto con plugins | AGPL v3 **[V]** | Activo **[R]** | Gratis; nube de pago | Orientado a horas facturables, no a fichaje con evidencia. Plugins con contrato claro como idea | DESCARTAR código (AGPL); ADAPTAR la idea de plugins |
| 30 | [OrangeHRM](https://github.com/OrangeHRM/orangehrm) | RRHH abierto: asistencia, ausencias, evaluación | GPL v3 **[V]** | Activo **[R]** | Gratis; versión Advanced de pago | Monolito PHP; solo estudiar | ADAPTAR (modelo de ausencias) |
| 31 | Sesame HR | Fichaje, vacaciones, ausencias, turnos, más de 12 métodos de fichaje | Propietario | n/a | Essential desde 4,75 € por empleado y mes en anual, 5,25 € mensual, mínimo de 15 empleados **[R]** | Competidor español de referencia. Evidencia por GPS, IP o similares, sin ledger verificable ni NFC por placa **[R]** | VIGILAR (benchmark y posible integración de exportación) |
| 32 | Factorial | RRHH completo con control horario | Propietario | n/a | Desde 5,50 € por persona y mes **[R]** | Competidor de gama alta, suite modular | VIGILAR |
| 33 | Woffu | Control horario | Propietario | n/a | Desde 1,50 € por usuario y mes **[R]** | Presión de precio en el extremo bajo | VIGILAR |
| 34 | Jibble | Fichaje con GPS, geocercas, kiosco, plan gratis ilimitado | Propietario | n/a | Gratis ilimitado con 2 geocercas; Premium unos 4,49 USD y Ultimate 7,99 USD por usuario y mes anual desde marzo de 2026 (cifras discrepantes) **[R]** | Prueba que el fichaje básico es gratis. OpskrOn no puede competir en fichaje genérico, solo en evidencia verificable y centros sin PC | VIGILAR |
| 35 | [Documenso](https://github.com/documenso/documenso) | Firma electrónica abierta con API | **AGPL v3** en LICENSE y README **[V]**; plan Enterprise aparte | Activo; npm SDK 0.9.1 de sep 2026 sin campo de licencia **[V]** | Gratis autoalojado; nube de pago **[R]** | AGPL: no incorporar. Como servicio externo aislado (llamada por API) es discutible y requiere revisión jurídica. Su firma no es cualificada por sí misma **[NV]** | DESCARTAR incorporación; VIGILAR como servicio |
| 36 | [OpenSign](https://github.com/OpenSignLabs/OpenSign) | Firma electrónica abierta | AGPL v3 salvo directorio con licencia propia **[V]** | Activo **[R]** | Gratis y nube | Mismo problema que Documenso | DESCARTAR incorporación |
| 37 | [pdfmake](https://www.npmjs.com/package/pdfmake) y [@signpdf/signpdf](https://www.npmjs.com/package/@signpdf/signpdf) | Generación de actas PDF y firma PAdES de PDF con certificado | pdfmake MIT 0.3.15 del 20 nov 2026 **[V]**; signpdf MIT 4.0.0 del 19 oct 2026 **[V]**; pdf-lib MIT pero sin publicar desde 2021 **[V]** | Activos los dos primeros **[V]** | Gratis | Cubre acta con hash; la firma cualificada se compra a un prestador | ADOPTAR pdfmake; VIGILAR signpdf; descartar pdf-lib por abandono |

## Parte 3. Benchmark de funciones por línea

Clasificación: **I** imprescindible (su ausencia es una limitación obvia frente al mercado), **D** diferencial (OpskrOn puede destacar), **P** prescindible o posponible. La columna "Mercado" indica quién lo ofrece según fuentes **[R]** salvo que se diga otra cosa; no verifiqué cada función en la web oficial de cada producto.

### L1 Presencia y jornada

| Función | Clase | Mercado |
|---|---|---|
| Fichaje de entrada y salida con hora de servidor | I | Todos (Sesame, Factorial, Woffu, Jibble) |
| Fichaje desde móvil y web, con geolocalización opcional | I | Todos |
| Métodos múltiples (QR, NFC, kiosco, tablet compartida) | I | Sesame ofrece más de 12 métodos; Jibble kiosco |
| Funcionamiento sin red con envío posterior | I en campo | Jibble y varios lo anuncian **[NV]**; clave frente a sótanos y obras |
| Geocercas por centro | I | Jibble gratis con 2, ilimitadas en Premium |
| Pausas, pausas pagadas y no pagadas, descanso del bocadillo | I | Todos **[NV]** |
| Correcciones con motivo y aprobación del supervisor | I | Todos |
| Cálculo de horas, extras y bolsa de horas | I | Sesame, Factorial |
| Vacaciones, ausencias, bajas y permisos | I para el cliente, pero lo cubre su gestoría o su HR actual | Sesame, Factorial, OrangeHRM, Frappe HRMS |
| Informe exportable a Inspección y a nómina | I | Todos |
| Portal del trabajador para ver y descargar su registro | I (derecho de acceso del borrador de real decreto **[R]**) | Todos |
| Integración con nómina y con gestorías (A3, Sage, Holded) | I comercialmente, P para el MVP | Factorial, Sesame |
| Aviso de olvido de fichaje y de entrada sin salida | I | Casi todos |
| Evidencia con nivel de garantía y cadena verificable | D | Ninguno lo muestra **[R]** |
| Placa NFC por centro sin PC fijo | D | Rara **[NV]** |
| Reconocimiento facial | P y descartado por la AEPD y por el plan | Varios lo ofrecen **[R]** |
| Seguimiento continuo de ubicación | P y descartado por decisión de producto | Jibble y otros |

### L2 Rondas y puntos de control

| Función | Clase | Mercado |
|---|---|---|
| Puntos con NFC, QR o baliza | I | Silvertrac, Omnigo, COREDINATE, FlexPatrol **[R]** |
| Rutas con secuencia, ventanas horarias y ronda tardía | I | Todos los comerciales |
| Incidencias con foto y nota en el punto | I | Todos |
| Alerta de ronda incumplida al supervisor | I | Todos |
| Informe de ronda para el cliente final | I | Todos |
| Funcionamiento offline | I | Habitual en lectores NFC; verificar **[NV]** |
| Evidencia verificable con garantía por punto | D | Ninguno **[R]** |
| Rutas aleatorias para evitar rutinas | P | Algunos **[NV]** |
| Tiempo de permanencia entre puntos | P | Algunos **[NV]** |

### L3 Órdenes y mantenimiento

| Función | Clase | Mercado |
|---|---|---|
| Órdenes de trabajo con estado, prioridad, asignación y fechas | I | Todos los CMMS |
| Activos con QR o NFC y historial | I | MaintainX, Limble, UpKeep, Fiix, Atlas |
| Mantenimiento preventivo recurrente (calendario y contadores) | I | Todos; en UpKeep solo en el plan Premium **[R]** |
| Checklists y procedimientos con fotos, firma y obligatorios | I | MaintainX, SafetyCulture, UpKeep Premium |
| Peticiones de servicio y avisos de incidencia desde el cliente | I | Todos |
| Piezas y consumibles con stock | I (básico) | Todos; avanzado P |
| Tiempo y mano de obra por orden | I | Todos |
| Acta PDF firmada por el cliente | I | Habitual en field service **[NV]** |
| Manuales offline con huella | D | Parcial en MaintainX **[NV]** |
| Protocolos con tarjetas de acción única, hotspots sobre foto y bloqueo de seguridad con foto | D | No visto en los listados **[NV]** |
| Calculadoras deterministas de dosificación | D | No visto **[NV]** |
| Facturación y presupuestos | P (se integra) | Algunos FSM |
| Mantenimiento predictivo con sensores | P | MaintainX y otros en planes altos |
| Chat interno | P | MaintainX |

### L4 Turnos y cuadrantes

| Función | Clase | Mercado |
|---|---|---|
| Cuadrante visual semanal y mensual por centro y trabajador | I | Sesame, Factorial, Frappe HRMS |
| Tipos de turno, plantillas y copia de periodos | I | Todos; Frappe HRMS como modelo |
| Turnos nocturnos, partidos y rotativos | I | Todos |
| Avisos de descanso entre jornadas y de límites semanales | I (orientativo) | Varios españoles **[NV]** |
| Peticiones de cambio de turno y suplencias | I | Sesame, Factorial |
| Publicación y confirmación por el trabajador | I | Todos |
| Cruce de cuadrante con fichajes y desvíos | I | Sesame, Factorial |
| Festivos autonómicos y locales | I | Todos **[NV]** |
| Cobertura mínima por centro y alertas de hueco | D | Parcial **[NV]** |
| Asignación automática óptima | P para MVP, D más adelante | Timefold, solvers de Planday y similares **[NV]** |
| Convenio versionado como datos con avisos | D | Rara **[NV]** |

### L5 Visitantes y accesos

| Función | Clase | Mercado |
|---|---|---|
| Registro de entrada y salida del visitante | I | Todos |
| Preregistro con QR enviado al visitante | I | Envoy y similares **[NV]** |
| Aviso al anfitrión | I | Todos **[NV]** |
| Badge o pase impreso o digital | I | Todos **[NV]** |
| Pases temporales de contratas y suplentes con autorizante | D | Parcial (obra, contratistas) **[NV]** |
| Lista de presentes y evacuación | I | Habitual **[NV]** |
| Documentación y formación previa (obra, PRL) | I en obra, P en el resto | Específicos de obra **[NV]** |
| Protección de datos de terceros y borrado automático | I (RGPD) | Habitual **[NV]** |
| Integración con torniquetes | P | Descartado en el plan |

### L6 Seguridad y emergencias

Fuera de mi alcance de investigación en esta ronda y pospuesta en el plan. No hay evidencia nueva que añadir.

### Transversal

| Función | Clase | Mercado |
|---|---|---|
| Multi tenant, roles y registro de auditoría | I | Todos |
| API y webhooks | I para integradores | Todos los comerciales |
| Exportación e importación masiva (CSV) | I | Todos |
| Aplicación móvil instalable o PWA | I | Todos |
| Idiomas y zonas horarias | I (ambición internacional) | Todos |
| Informes y cuadros de mando | I (básicos) | Todos |
| Integración con contabilidad y nómina | P para MVP | Factorial, Sesame |
| Asistente de IA | P | Varios lo promocionan |

## Parte 4. Reglas de turnos y convenio en España (orientativas)

Solo se verificaron dos puntos con fuente: un convenio provincial publicado en el boletín de Melilla exige un mínimo de doce horas entre jornadas y el convenio de Gipuzkoa prorratea el descanso en jornadas reducidas y partidas **[R]**. El real decreto de registro digital de jornada no estaba publicado en el BOE a octubre de 2026 según la fuente más reciente; el borrador exige un registro digital objetivo, fiable y accesible, con acceso y copia para el trabajador, y entra en vigor 20 días después de su publicación **[R]**. El registro de jornada ya es obligatorio desde 2019, sin exigir soporte digital **[R]**.

Lo siguiente es de memoria y no está verificado **[NV]**: el Estatuto de los Trabajadores fija un máximo ordinario de 9 horas diarias salvo pacto, 12 horas de descanso entre jornadas (artículo 34.3), pausa de 15 minutos si la jornada continua supera 6 horas, y descanso semanal de día y medio ininterrumpido (artículo 37.1). La cifra de 35 horas que aparecía en una consulta inicial no la confirmo. Los convenios de limpieza, de seguridad, de hostelería y de construcción mejoran o modulan estos mínimos, y cambian por provincia. Conclusión de diseño: las reglas deben ser datos versionados por convenio y provincia, con avisos orientativos, y la revisión jurídica debe validar el conjunto estándar antes de ofrecerlo.

## Qué NO deberíamos construir

1. **Un CMMS completo con inventario avanzado, compras y mantenimiento predictivo.** Atlas, MaintainX, Limble, UpKeep y Fiix lo hacen y el plan ya limita L3 a órdenes, activos, protocolos y actas. Atlas CMMS es AGPL: ni copiar ni integrar su código.
2. **Un solver de optimización de cuadrantes propio.** Si algún día se pide asignación automática, usar Timefold Community (Apache 2.0) o OR-Tools como servicio aparte, sin reescribir un solver. En el MVP basta un cuadrante manual con validaciones.
3. **Un editor visual de formularios general ni un motor de encuestas.** Basta el esquema de protocolo propio; si hace falta un runtime de formulario, evaluar `survey-core` (MIT) antes de escribir uno. No usar KoboToolbox, Formbricks ni Documenso (AGPL).
4. **Una plataforma de firma electrónica.** Documenso y OpenSign son AGPL. Generar el acta con pdfmake y comprar la firma cualificada a un prestador.
5. **Fichaje genérico por GPS o reconocimiento facial.** Sesame, Factorial, Woffu y Jibble lo cubren y a menos de 6 € por empleado, con Jibble gratis. OpskrOn solo compite por evidencia con nivel de garantía.
6. **Un módulo de RRHH (vacaciones, nómina, evaluaciones, contratación).** Frappe HRMS, OrangeHRM, Factorial y Sesame lo hacen. Solo ausencias y bajas mínimas para cruzar con el cuadrante, o integrar.
7. **Seguimiento continuo por GPS al estilo Traccar.** Choca con la decisión de posición solo al fichar.
8. **Un servidor de formularios sincronizados tipo ODK.** Reimplementar la idea (formulario versionado, envío idempotente), no el producto.

## Decisiones recomendadas

1. **Atlas CMMS: registrar como AGPL v3** (archivo LICENSE verificado) con oferta comercial separada. Solo estudiar su modelo; actualizar el plan, que lo marcaba como "doble licencia" a revisar. Pendiente de verificación 1 del plan queda resuelto para Atlas, ODK Central, KoboToolbox y Frappe Framework.
2. **Modelo de datos:** ADAPTAR de Frappe HRMS (tipo de turno, asignación, asistencia calculada), de Odoo (kiosco como dispositivo con token), de ODK (formulario versionado con envío idempotente) y de ERPNext/openMAINT (visita y calendario de mantenimiento, activo y espacio). Todo reimplementado desde cero, sin copiar código GPL, AGPL ni LGPL.
3. **Piezas a adoptar ya (permisivas y activas):** pdfmake para actas, `holidays` como datos iniciales de festivos, FullCalendar núcleo si se acepta pagar la vista de recursos, o componente propio de rejilla. Decidir tras un prototipo.
4. **Formularios y protocolos:** el esquema propio de `engineering_protocols` es suficiente para el MVP; evaluar `survey-core` solo si aparecen condicionales y validaciones complejas.
5. **L2:** desarrollo propio (no hay proyecto abierto). Usar los comerciales como lista de funciones imprescindibles de la parte 3.
6. **L4:** cuadrante manual con avisos de descanso en el MVP; solver Timefold Community como servicio opcional en fase 3.
7. **Posicionamiento:** no vender "fichaje", competir contra Sesame, Factorial y Jibble en evidencia verificable, sin PC fijo y offline, y ofrecer exportación compatible con sus formatos para convivir con la herramienta de RRHH que el cliente ya tenga.
8. **Benchmark de precios:** el techo del mercado de fichaje está en unos 5 a 6 € por empleado y mes y el suelo es gratis; el precio de L1 del plan (1,50 a 2,50 € por trabajador activo más cuota por sede) es defendible, el de L3 (1 a 2 € más 10 a 15 € por gestor) queda bajo MaintainX, UpKeep y Limble (20 a 65 USD por usuario) **[R]**.

## Dudas por verificar

1. Fecha del último commit y estado de mantenimiento de cada repositorio: la API de GitHub no estaba habilitada. Hay que repetirlo con `add_repo` o desde otra sesión.
2. Licencia de EasyVisit (sin archivo LICENSE localizado), de kobocat y de los paquetes de Atlas CMMS que se citan como GPL en el README (confirmar con el titular si el README o el LICENSE prevalece).
3. Función y precio actuales en las webs oficiales de Sesame, Factorial, Woffu, Jibble, MaintainX, Limble, UpKeep, Fiix y SafetyCulture: las cifras son de agregadores y varias discrepan.
4. Si SafetyCulture, MaintainX y los guard tour comerciales funcionan sin red de verdad en móvil y con qué límites.
5. Reglas exactas del Estatuto de los Trabajadores y de los convenios de limpieza, seguridad, hostelería y construcción, texto del BOE, y si el real decreto de registro digital se ha publicado.
6. Si usar Documenso o similar como servicio externo por API evita la obligación AGPL sobre OpskrOn; consulta jurídica.
7. Coste real de FullCalendar Premium y de los plugins de Schedule-X, y si la rejilla de cuadrante propia es viable.
8. Condiciones y precios de Timefold Enterprise y Platform (no publicados).
9. L6 y la matriz sector por línea (esta última a cargo de otros tres agentes).
