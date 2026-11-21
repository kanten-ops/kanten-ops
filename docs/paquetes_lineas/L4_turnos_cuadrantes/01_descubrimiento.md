# L4, Turnos y cuadrantes: nota de descubrimiento

Fecha de lectura: 21 de noviembre de 2026. Esta nota cumple la regla de `CLAUDE.md`, sección 9: antes de construir se anota qué existe, con qué licencia y qué se decide. Las licencias marcadas V se leyeron hoy en el archivo LICENSE del repositorio oficial, descargado con `curl` desde `raw.githubusercontent.com`. La API de GitHub no estaba habilitada, así que no hay fechas de actividad ni número de versiones. Las páginas comerciales no se pudieron abrir, de modo que lo que se dice de productos de pago procede de resultados de búsqueda y de blogs de proveedores, y lleva R o NV.

## 1. Código abierto

| Proyecto | Para qué sirve en L4 | Licencia | Marca | Decisión |
|---|---|---|---|---|
| Frappe HRMS (`frappe/hrms`, archivo `license.txt`) | Modelo de tipo de turno, asignación, solicitud y plantilla de rotación | GPL v3 | V | Estudiar su modelo de datos y reimplementar. No se incorpora código |
| ERPNext (`frappe/erpnext`, `license.txt`) | Mismo ecosistema, sin aporte distinto para turnos | GPL v3 | V | Solo estudio |
| OrangeHRM (`orangehrm/orangehrm`, rama `master`, `LICENSE`) | Gestión de turnos y de ausencias en su edición abierta | GPL v3 | V | Solo estudio. Su modelo no se leyó a fondo |
| Timefold Solver (`TimefoldAI/timefold-solver`, `LICENSE.txt`) | Optimización de cuadrantes con restricciones duras y blandas, en Java | Apache 2.0 | V para el archivo. Existencia de una edición de pago y de límites de la edición comunitaria: NV | No se adopta en la primera versión. Se estudia para un módulo posterior de propuesta automática, que exigiría revisión jurídica |
| FullCalendar (`fullcalendar/fullcalendar`, `LICENSE.md`) | Calendario de eventos | MIT para el núcleo | V. Que sus vistas de recursos o línea de tiempo sean de pago: R, no leído | No sirve para la rejilla persona por día sin pagar esas vistas, si se confirma. Se descarta |
| schedule-x (`schedule-x/schedule-x`, `LICENSE`) | Calendario de eventos | MIT | V | Vista de calendario personal del operario, junto con react-big-calendar (MIT, `LICENSE` leído, V). Se valora tras un prototipo |
| TanStack Table y Virtual | Rejilla con columnas fijas y virtualización | MIT (Table leído hoy, Virtual según el catálogo) | V y R | Adoptar como base de la rejilla propia |
| Dexie (`dexie/Dexie.js`, `LICENSE`) | Almacén local en el navegador | Apache 2.0 | V | Plan B de la cola de operaciones offline, según el catálogo |

Los proyectos de licencia GPL o AGPL no se tocan más que para leer su modelo de datos, según la política del catálogo. El hueco real es el mismo que ya detectó el plan para otras líneas: no hay un proyecto abierto maduro de cuadrantes con reglas de descanso configurables, con calendario por persona y día, y con aislamiento por tenant. Lo habitual es un calendario de eventos o un solucionador sin interfaz.

## 2. Lo que enseña el modelo de datos de Frappe HRMS

Se leyeron los archivos JSON de definición de `shift_type`, `shift_assignment`, `shift_request`, `shift_schedule` y `shift_schedule_assignment` (rama `develop`, 21 de noviembre de 2026, V). Es lectura para aprender, no para copiar.

| Concepto de Frappe | Campos relevantes leídos | Qué se toma como idea | Qué se evita |
|---|---|---|---|
| Tipo de turno | `start_time`, `end_time`, `holiday_list`, márgenes de entrada y salida, umbrales de media jornada y ausencia, `enable_auto_attendance`, `allow_overtime` | Un tipo de turno es un dato con tolerancias de fichaje configurables, que alimentan el cruce | La hora de fin sin día siguiente complica los nocturnos. No hay tramos para turnos partidos. Las columnas de horas extra son nómina, que L4 excluye |
| Asignación | `employee`, `shift_type`, `start_date`, `end_date`, `status`, `shift_location`, `shift_request` | Enlace trazable entre asignación, solicitud y plantilla | Una asignación por rango dificulta el historial por celda. L4 usa un evento por celda y el rango como atajo de entrada |
| Solicitud de turno | `from_date`, `to_date`, `status`, `approver` | Flujo solicitud, aprobador y estado | Que el aprobador sea un solo campo. L4 registra propuesta, decisión y motivo como eventos |
| Plantilla de turnos | `frequency`, `repeat_on_days`, `shift_type`, y su asignación con `create_shifts_after` | Rotaciones como patrón que genera celdas hasta una fecha | Generar filas definitivas sin versión de plantilla. L4 guarda la versión de la plantilla usada |
| Asistencia automática | `determine_check_in_and_check_out`, `working_hours_calculation_based_on` | Separar el fichaje bruto de la lectura que se hace de él | Escribir una asistencia definitiva a partir del fichaje. En L4 el cruce es derivado y recalculable |

## 3. Productos comerciales de referencia (R)

Lo siguiente sale de resultados de búsqueda del 21 de noviembre de 2026 y de blogs de proveedores, sin contrastar con su documentación. Skello anuncia alertas legales antes de publicar (descansos, jornada máxima, convenios), aunque una comparativa independiente duda de que conozca el convenio de cada cliente. Sesame HR y Factorial aparecen con cuadrantes y notificaciones, sin constancia de avisos de descanso. Woffu figura con información contradictoria sobre si incluye turnos. Quinyx describe avisos en tiempo real, comprobación en permutas y anulación por el gestor con advertencia. Deputy y When I Work describen reglas de descanso entre turnos y aprobación de permutas. Los precios que circulan discrepan entre fuentes y no se usan para fijar tarifas.

Conclusión de mercado (NV): el mercado cubre cuadrantes y avisos de descanso a precio bajo. En las búsquedas no apareció un cuadrante cuyas reglas sean datos versionados con fuente declarada, cada aviso trazable a una versión y una vigencia, cruce con fichajes de nivel de garantía conocido y edición sin red. Es una ausencia en las búsquedas, no una prueba. El mensaje comercial no es "mejor cuadrante" sino "cuadrante y fichaje que se explican entre sí, con historial verificable".

## 4. Decisiones

| Pieza | Decisión | Motivo |
|---|---|---|
| Rejilla persona por día con columnas fijas | Construir sobre TanStack Table y Virtual | No hay componente abierto y gratuito que cubra rejilla, tramos, cruce de medianoche y estados offline |
| Calendario personal del operario | Adoptar schedule-x o react-big-calendar tras un prototipo de peso y accesibilidad | Licencia MIT leída. Presupuesto de PWA menor de 5 MB (CLAUDE.md, sección 3) |
| Modelo de tipo de turno, solicitud y plantilla | Adaptar las ideas de Frappe, reimplementadas desde cero con vocabulario neutro | GPL v3 leída. No se incorpora código |
| Motor de reglas de descanso | Construir un evaluador propio de reglas declarativas, con parámetros y fuente. Para las expresiones, la candidata del plan es json-logic-engine (MIT, licencia no leída hoy) con límites de profundidad y de tiempo | Las reglas son datos. Hay que acotar el coste de evaluación y probar entradas hostiles |
| Zonas horarias y cambio de hora | Usar la base de datos de zonas horarias de la plataforma y probar cada regla en los dos cambios de hora anuales | Los nocturnos son el caso donde un error de huso produce un aviso falso |
| Optimización automática | Aplazar. Estudiar Timefold Community (Apache 2.0) en un módulo posterior | Riesgo regulatorio y de confianza en el producto. Alta carga técnica en Java |
| Cola de operaciones offline | Misma pieza que el resto del producto, decidida por el experimento con PowerSync y el plan B Dexie | Una sola solución de sincronización para todas las líneas |
| Lectura en voz alta | Adoptar la API de voz del navegador, solo síntesis | Decisión del catálogo. Piper queda descartado por licencia |
| Notificaciones | Aplicación, Web Push detrás de una interfaz y correo. Sin SMS | Plan sección 8 y modelo de presencia, sección 2.5: ningún nivel depende de una notificación |
| Exportación | Construir. CSV y JSON con verificador de hashes | Frontera con la nómina. Portabilidad |
| Importación | Construir plantillas de importación con vista previa. Ayuda de una biblioteca de lectura de hojas de cálculo, por elegir tras revisar su licencia | Sin leer licencia, no se decide |

## 5. Límites

No se leyó el código de Frappe más allá de las definiciones JSON citadas ni se estudió OrangeHRM a fondo. No se verificó si Timefold tiene edición de pago ni qué incluye. No se probó ningún producto comercial. Si se hace, los primeros casos son un cuadrante que incumpla las 12 horas de descanso y uno nocturno en el cambio de hora. No hay datos de convenios: una plantilla por convenio exigiría leer cada texto y queda fuera de este paquete.
