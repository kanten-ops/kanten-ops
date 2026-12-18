# L4, Turnos y cuadrantes: producto, roles y pantallas

Versión 0.2, borrador del 24 de noviembre de 2026. Todo lo descrito es diseño propuesto y no está implementado. Los parámetros por defecto llevan marca NV. Las referencias al Estatuto de los Trabajadores (ET) y al Real Decreto 1561/1995 (RD 1561) se leyeron en el BOE el 21 de noviembre de 2026 y su detalle está en `06_legal_y_datos.md`.

## 1. Principios de producto

1. **El cuadrante es un plan, no el registro de jornada.** El registro con la hora concreta de inicio y fin lo garantiza la empresa (art. 34.9 ET, V) y su evidencia vive en L1. Cada hora planificada se muestra distinta de cada hora fichada.
2. **Aviso, nunca bloqueo.** Una regla incumplida genera un aviso con versión, fuente y gravedad, y el planificador decide. Una confirmación reforzada con motivo al publicar con avisos es una opción por tenant, por decidir.
3. **Las reglas son datos.** Cambiar un límite crea una versión nueva. Ninguna versión publicada se modifica.
4. **Sin red, el trabajo sigue.** Lo publicado se consulta descargado y lo preparado sin red queda como borrador local. Publicar, notificar y aprobar ocurren solo en el servidor.
5. **Mínimo dato.** El cuadrante guarda el identificador interno y el turno, sin motivos de baja, permiso o salud.
6. **El cruce informa, no puntúa.** Señala discrepancias a una persona y no ordena rankings de trabajadores.

## 2. Conceptos

* **Tipo de turno.** Uno o varios tramos de tiempo con hora de inicio, hora de fin y desplazamiento de día (el tramo termina el mismo día o al siguiente), pausa en minutos y si la pausa cuenta como trabajo efectivo según convenio (art. 34.4 ET delega esto en el convenio, V). Un turno nocturno de 22:00 a 06:00 tiene un tramo con fin en el día siguiente. Un turno partido tiene dos tramos.
* **Celda.** Cruce de un trabajador y un día de inicio. Contiene un turno, una ausencia o nada. El día de la celda es el día de inicio del primer tramo.
* **Cuadrante.** Conjunto de celdas de una sede y un periodo (semana, quincena o mes, a elección del tenant). Se trabaja como **borrador** y se **publica** como una versión numerada e inmutable. Una versión posterior la sustituye sin borrarla.
* **Plantilla de rotación.** Patrón repetible que rellena celdas hasta una fecha, por ejemplo seis días de tarde y uno libre. Genera celdas editables y guarda qué versión de plantilla usó.
* **Conjunto de reglas.** Lista de reglas con parámetros, versionada. Existe uno estándar de plataforma, otro del tenant y otro opcional por sede.
* **Aviso.** Resultado de evaluar una regla sobre una celda o una secuencia de celdas. Registra versión de regla, fecha de evaluación, gravedad y mensaje.
* **Cruce.** Comparación derivada entre el turno planificado y los eventos de L1 de ese trabajador y día.

### Estados

El cuadrante pasa por borrador, publicado, sustituido y archivado, y solo el servidor publica: un publicado nunca vuelve a borrador, se deriva uno nuevo. Una celda en borrador puede estar vacía, asignada, con aviso o en conflicto, y con conflicto no se publica. Una solicitud pasa por propuesta, aceptada por la otra parte, aprobada, rechazada, retirada o caducada, siempre con autor y hora del servidor. Una sustitución pasa por solicitada, cubierta, pase pendiente, pase emitido y cerrada. Un aviso al trabajador queda pendiente, enviado, visto o caducado, y visto no significa aceptado. Una versión de reglas es borrador, propuesta, aprobada, vigente o retirada, y retirada solo deja de aplicarse a fechas nuevas.

## 3. Configuración estándar de OpskrOn (plantilla versionada v1, NV)

Los valores son propuesta inicial. Los que citan el ET indican si el texto fija el valor o lo delega.

### 3.1 Tipos de turno estándar

Ejemplos iniciales que el tenant adapta (NV): M mañana 06:00 a 14:00, T tarde 14:00 a 22:00, N noche 22:00 a 06:00 del día siguiente con marca de franja nocturna, P partido 08:00 a 12:00 y 16:00 a 20:00, C continuo 08:00 a 16:00, L libre, y cuatro ausencias genéricas (vacaciones, permiso, formación, otra) sin motivo ni saldo. M, T, N y C llevan una pausa de 15 minutos que no computa como trabajo.

### 3.2 Reglas estándar

| Regla | Parámetro por defecto | Origen | Marca |
|---|---|---|---|
| Descanso mínimo entre jornadas | 12 horas | Art. 34.3 ET fija 12 horas | V el valor |
| Jornada ordinaria diaria máxima | 9 horas de trabajo efectivo | Art. 34.3 ET, salvo otra distribución por convenio o acuerdo | V el valor y la delegación |
| Pausa en jornada continuada | 15 minutos si la jornada continuada supera 6 horas | Art. 34.4 ET | V |
| Pausa de menores de 18 años | 30 minutos si supera 4,5 horas | Art. 34.4 ET | V |
| Jornada diaria máxima de menores | 8 horas | Art. 34.3 ET | V |
| Descanso semanal | 36 horas ininterrumpidas, acumulable en ventana de 14 días | Art. 37.1 ET habla de día y medio acumulable hasta 14 días. La conversión a 36 horas y la lectura de la acumulación son interpretación | V el texto, NV la implementación |
| Descanso semanal de menores | 2 días ininterrumpidos | Art. 37.1 ET | V |
| Franja nocturna | 22:00 a 06:00 | Art. 36.1 ET | V |
| Trabajador nocturno | Turno con al menos 3 horas en franja nocturna, y marca de frecuencia habitual | Art. 36.1 ET define la regla con "normalmente" y un tercio anual. Cómo medir "normalmente" es interpretación | V el umbral de 3 horas, NV la frecuencia |
| Promedio nocturno | 8 horas diarias de promedio en 15 días | Art. 36.1 ET. La base del promedio (días trabajados o naturales) es interpretación | V el valor, NV la base |
| Noches consecutivas en proceso continuo | No más de 14 noches consecutivas, salvo adscripción voluntaria | Art. 36.3 ET (dos semanas, procesos productivos continuos 24 horas) | V el texto, NV la aplicación a cada sede |
| Preaviso de cambios | 5 días | Art. 34.2 ET lo fija para la distribución irregular. Fuera de ese caso no es una exigencia general | V el valor para ese caso, NV su uso general |
| Jornada parcial con jornada partida | Una sola interrupción | Art. 12.4 b ET, salvo convenio | V |
| Solapamiento | Dos turnos del mismo trabajador con intersección horaria | Regla de integridad del producto | NV |
| Jornada anual | Acumulado planificado frente a jornada pactada del trabajador, informativo | Art. 34.1 ET: 40 horas semanales de promedio en cómputo anual | V el valor máximo, NV el parámetro pactado |

El producto **no** evalúa como regla un máximo semanal fijo, porque el ET lo expresa como promedio anual. Muestra horas planificadas por semana y acumuladas del año como información.

### 3.3 Regímenes alternativos como parámetros opcionales

El RD 1561 permite, para ciertos casos, reducir descansos con compensación. Se ofrecen como opciones desactivadas que el administrador puede activar citando su fuente.

| Opción | Contenido | Fuente leída |
|---|---|---|
| Cambio de turno | En el día del cambio de turno el descanso entre jornadas puede bajar a 7 horas, con compensación hasta las 12 en los días siguientes, y el medio día de descanso semanal puede acumularse hasta cuatro semanas | Art. 19 RD 1561 (V) |
| Jornada fraccionada | Descanso entre jornadas de hasta 9 horas si el trabajador disfruta de un descanso ininterrumpido de al menos 5 horas durante la jornada, en actividades de servicios que se extienden de forma discontinua más de 12 horas al día, por convenio o acuerdo | Art. 22 RD 1561 (V) |
| Empleados de fincas urbanas | 10 horas consecutivas de descanso entre jornadas, compensando la diferencia hasta 12 por periodos de hasta cuatro semanas | Art. 3 RD 1561 (V) |
| Guardas y vigilantes no ferroviarios | Tiempo de trabajo de hasta 12 horas diarias en las condiciones del art. 4 | Art. 4 RD 1561 (V) |

El RD 1561 se aplica a mayores de 18 años y exige compensar la reducción con descansos alternativos, no con dinero salvo excepciones (arts. 1 y 2, V). L4 muestra las horas pendientes de compensar como contador informativo por trabajador, sin importes.

## 4. Configuración en tres niveles

| Nivel | Quién lo edita | Qué contiene | Límite |
|---|---|---|---|
| Plataforma | SuperAdmin de OpskrOn, con aprobación de un segundo SuperAdmin | Tipos de turno y conjunto de reglas estándar, versionados | Nadie del tenant puede modificarlo. Se hereda |
| Tenant | Administrador del tenant | Ajustes de cualquier parámetro editable, tipos de turno propios, plantillas de rotación, política de avisos y notificaciones | Cada ajuste de regla exige una **fuente declarada** (texto libre y documento opcional con su huella) |
| Centro (sede) | Administrador de la sede, si el tenant lo delega | Parámetros que el tenant haya marcado como delegables, y tipos de turno propios de la sede | Dentro de los rangos que fije el tenant |

La herencia es de arriba abajo y por parámetro: cada valor efectivo sale del nivel más específico que lo defina. El producto muestra siempre el **origen** del valor (plataforma, tenant o centro), la versión y el autor. Un ajuste de tenant o de centro aparece rotulado como "ajuste del cliente" en cada aviso que lo use, para que quede claro quién fijó el límite.

Cada parámetro tiene metadatos: tipo, rango de cordura (por ejemplo descanso entre 0 y 24 horas), si se puede delegar, si exige fuente, gravedad del aviso (informativo, aviso, aviso fuerte). No existe gravedad de bloqueo.

### 4.1 Vista previa de impacto

Antes de aprobar una versión nueva, el administrador ve cuántas celdas ya planificadas del futuro generarían avisos nuevos o dejarían de generarlos, por sede. Un cambio con vigencia futura no altera lo ya evaluado. La versión nueva se evalúa por la **fecha del turno**: un turno del 28 de febrero se evalúa con la versión vigente el 28 de febrero, y el del 1 de marzo, con la que entra el 1 de marzo.

### 4.2 Plantillas y mejoras

OpskrOn ofrece la plantilla estándar y, más adelante, plantillas por sector. Ninguna incorpora contenido de convenios en la primera versión. El administrador puede pedir mejoras desde la propia aplicación. La petición queda registrada y no modifica nada hasta que OpskrOn publique una versión nueva de plataforma. Si OpskrOn publica una versión nueva, el tenant la ve como propuesta y decide cuándo adoptarla. Nunca se adopta sola.

## 5. Flujos y pantallas por rol

Estados comunes: **cargando**, **vacía** (con acción sugerida), **normal**, **con avisos**, **error** (mensaje y reintento) y **sin red** (banner con hora de descarga y versión).

### 5.1 Operario

Flujo: abre la aplicación, ve su próximo turno, consulta el mes, pide un cambio o ofrece una permuta, recibe avisos y los marca como vistos.

| Pantalla | Contenido | Estados específicos |
|---|---|---|
| Mi turno | Próximo turno con hora, sede y zona. Botón de lectura en voz alta. Indicador de versión | Sin red: muestra el último cuadrante descargado con "versión N, descargada el...". Si falta un turno por publicar: "Cuadrante de la semana próxima sin publicar" |
| Mi mes | Calendario con tipos de turno y ausencias propias, sin datos de otros | Sin red igual. Con cambio pendiente de confirmar: marca "pendiente" |
| Pedir cambio | Elegir turno, tipo (cambio, permuta con un compañero, ausencia imprevista, otra solicitud) y comentario corto. Aviso de no escribir datos de salud | Sin red: se guarda como solicitud local y se envía al volver la red, con la hora del dispositivo marcada como no fiable |
| Avisos | Lista de avisos con visto y fecha. Contenido mínimo en la notificación | Si hay ventana de silencio activa, se ven al abrir la aplicación |
| Voz | Opciones: activar o no, idioma, velocidad, qué se lee | Si el dispositivo no tiene voz instalada, se desactiva y se informa |

No hay pantalla para que el operario vea reglas ni avisos de descanso. Un trabajador no es destinatario de los avisos de planificación.

### 5.2 Supervisor

Flujo: abre el cuadrante de su sede, lo completa con una plantilla de rotación, resuelve avisos y conflictos, publica, atiende solicitudes, cubre ausencias y revisa las discrepancias del cruce.

| Pantalla | Contenido | Estados específicos |
|---|---|---|
| Cuadrante de sede | Rejilla trabajador por día con columnas de totales (horas planificadas, nocturnas). Celdas con color y símbolo de aviso. Panel lateral con los avisos de la celda | Sin red: modo borrador local con banner "cambios sin sincronizar: N". Publicar deshabilitado con motivo |
| Editor de celda | Elegir turno o ausencia, ver avisos con su regla, versión y fuente, motivo opcional | Si dos personas editan la misma celda: estado en conflicto |
| Conflictos | Lista de celdas donde dos ediciones chocaron, con ambas propuestas, autor y hora del servidor o del dispositivo marcada | Se resuelven con una acción que registra quién y por qué |
| Publicar | Resumen de cambios frente a la versión anterior, avisos pendientes, preaviso de cada cambio, lista de trabajadores que se notificarán | Con avisos: confirmación reforzada si el tenant la ha activado. Sin red: no disponible |
| Solicitudes | Cambios y permutas pendientes, con vista previa de los avisos que generaría | |
| Cruce del día | Discrepancias entre plan y fichajes de su sede, con nivel de garantía de cada evento | Se marcan como revisadas con comentario. Nunca modifican el cuadrante ni el fichaje |

### 5.3 Dispatcher

Flujo: ve vacantes y ausencias de varias sedes, propone sustitutos y pide pases a un administrador. La pantalla **Cobertura** muestra huecos por sede y turno con candidatos disponibles según descanso y jornada, sin datos personales de otras empresas, y trabaja en línea (sin conexión solo lee lo descargado). **Asignar sustituto** admite un candidato interno o un suplente externo, para el que solicita el pase al administrador, y mientras tanto la celda queda en estado provisional.

### 5.4 Administrador del tenant

Flujo: activa el módulo, elige la plantilla, ajusta reglas con fuente, delega por sede, aprueba versiones, importa cuadrantes, exporta, consulta la auditoría.

| Pantalla | Contenido | Estados específicos |
|---|---|---|
| Activación de L4 | Interruptor del módulo, aceptación de condiciones, recordatorio de que los avisos son orientativos y de las obligaciones del cliente | Desactivar conserva los datos y la lectura |
| Reglas | Valor efectivo por parámetro con su origen, historial de versiones, diferencias entre versiones, botón de nueva versión, vista previa de impacto | Con versión pendiente de aprobación: banner |
| Tipos de turno | Catálogo propio, con previsualización de la franja nocturna y del cruce de medianoche | |
| Importación | Carga de archivo, correspondencia de columnas, vista previa, informe de errores | Un archivo con errores no se importa a medias salvo que el administrador elija importar las filas válidas |
| Exportación | Cuadrantes, cruce, reglas y auditoría con verificador de hashes | |
| Auditoría | Eventos de reglas, publicaciones, cambios y accesos de soporte, con filtro y verificación de la cadena | |
| Delegación | Quién puede editar y publicar por sede | |

### 5.5 SuperAdmin de plataforma

Flujo: publica la versión estándar, revoca dispositivos si procede y atiende soporte sin ver datos de negocio. La pantalla **Plantilla de plataforma** muestra versiones, diferencias y la cola de mejoras pedidas, y una versión sin la aprobación de un segundo SuperAdmin no se publica. **Soporte** gestiona la solicitud de acceso al tenant con motivo, aprobación del administrador y duración limitada, todo registrado, y sin aprobación solo hay metadatos. **Dispositivos** lista y revoca (kill switch).

### 5.6 Otros lectores

El auditor temporal y la representación de los trabajadores tienen acceso de solo lectura y por tiempo limitado: el primero al cuadrante y la auditoría con verificador de hashes, la segunda a las versiones de reglas y a lo que el tenant decida mostrar.

## 6. Cambios de turno y sustituciones

**Cambio solicitado por el trabajador.** El operario propone y el supervisor aprueba o rechaza con motivo. Al aprobar, el servidor crea una versión nueva del cuadrante y notifica. La vista previa muestra los avisos que el cambio produciría.

**Permuta.** Un operario ofrece, el otro acepta desde su aplicación y el supervisor aprueba. Las dos celdas cambian en una sola operación atómica. Si alguna cambió entre medias, la operación falla y se informa a ambos.

**Ausencia imprevista.** La marca como etiqueta el supervisor o el propio operario. La celda queda en "cobertura necesaria" y entra en la pantalla del dispatcher.

**Suplencia con pase.** Para alguien sin cuenta en el tenant, el dispatcher solicita el pase y un administrador del cliente lo emite, con su autor registrado de forma inmutable (CLAUDE.md, sección 6) y de 1 a 24 horas. La celda enlaza el pase. L4 recuerda que el alta y las obligaciones laborales de la suplencia son responsabilidad de la empresa cliente (Términos de Servicio y alta en Seguridad Social antes de empezar a trabajar, NV).

**Cambio urgente sin red.** El supervisor lo registra en su dispositivo como operación firmada con la calidad de tiempo marcada. Surte efecto al sincronizar y no sustituye la comunicación al trabajador, que no lo verá hasta entonces.

**Cambios que tocan el horario.** El art. 41 ET incluye entre las modificaciones sustanciales las de jornada, horario y régimen de turnos (V el listado). L4 no decide si un cambio lo es: muestra un aviso informativo cuando supera un umbral configurable de horas o de preaviso. La calificación es del cliente.

## 7. Cruce con L1

Para cada turno publicado y trabajador, el servidor compara el turno planificado con los eventos de L1 (entrada, salida, correcciones) de la ventana del turno más márgenes configurables.

| Estado del cruce | Condición | Qué ve el supervisor |
|---|---|---|
| Coincide | Entrada y salida dentro de la tolerancia | Nada, salvo en informes |
| Llegada tarde y salida anticipada | Fuera de la tolerancia | Diferencia en minutos |
| Sin fichaje | Hay turno y ningún evento en la ventana | Discrepancia a revisar |
| Fichaje sin turno | Hay evento sin turno ni ausencia | Discrepancia a revisar |
| Fichaje en otra sede | Evento de otra sede en la ventana | Discrepancia a revisar |
| Ausencia con fichaje | Etiqueta de ausencia y evento | Discrepancia a revisar |
| Entrada sin salida | Heredado de L1 | Se muestra el estado de L1 |
| Evento de baja garantía | Nivel de garantía por debajo del mínimo de la sede | Se muestra el nivel, sin juicio |

Reglas del cruce:

1. **No bloquea ni condiciona L1.** L1 registra con o sin cuadrante. Si L4 no está activo o falla, L1 sigue igual.
2. **Es derivado y recalculable.** Se guarda con la versión del cuadrante y de las tolerancias usadas. Un fichaje corregido en L1 genera un nuevo cálculo, no una edición del anterior.
3. **Sin consecuencias automáticas.** Ninguna discrepancia genera descuento, sanción ni mensaje al trabajador. Una persona la revisa y la marca.
4. **Sin ranking de personas.** Los informes agregados son por sede y por periodo. El detalle individual solo lo ve quien tenga permiso sobre esa sede.
5. **Contexto para G2.** L4 ofrece a L1 una consulta de solo lectura con la ventana esperada del trabajador, para la puntuación de confianza. L1 la usa o no según su política.

## 8. Notificaciones al trabajador

| Evento | Canal | Contenido mínimo |
|---|---|---|
| Cuadrante publicado o cambiado | Aplicación y, si el tenant lo activa, push y correo | "Hay novedades en tu cuadrante" sin fecha ni sede en pantalla de bloqueo |
| Solicitud decidida | Aplicación | Resultado y motivo |
| Cobertura ofrecida | Aplicación | Ofrecimiento con caducidad |
| Recordatorio de turno | Push, desactivado por defecto | "Tu turno empieza pronto" |

Ningún proceso depende de que llegue una notificación (modelo de presencia, sección 2.5). Una **ventana de silencio** por tenant, por defecto de 22:00 a 07:00 hora local (NV), suspende el push y deja los avisos en la aplicación, en línea con el derecho a la desconexión digital del art. 88 LOPDGDD (V). No se usa SMS. El acuse "visto" registra que se mostró el aviso, no aceptación ni conformidad. Una discrepancia con un cambio se tramita fuera del producto.

## 9. Lectura en voz alta (solo lectura)

La voz solo **lee** turnos propios, en la lengua del dispositivo y con la síntesis del navegador, que funciona sin red si el dispositivo tiene voz local instalada (disponibilidad por dispositivo, NV). Plantilla de texto: "Mañana, martes 2 de febrero, turno de noche, de 22:00 a 06:00 del día siguiente, en la sede Norte." Se generan en el dispositivo desde el cuadrante descargado. No se envía texto a servicios externos. Queda descartado el reconocimiento de voz, la clonación de voces y cualquier orden hablada, conforme a CLAUDE.md, sección 11. No se leen avisos de reglas, nombres de compañeros ni datos de otras sedes. Cada trabajador activa y desactiva la función. El producto avisa de que en espacios públicos la lectura puede oírse.

## 10. Casos

**Simples.** Una oficina pequeña con dos turnos fijos y seis trabajadores usa la plantilla estándar sin ajustes, rotación semanal y sin cruce. Un conserje con jornada continua y un suplente de vacaciones con pase usa, si el administrador lo activa citando fuente, el régimen de fincas urbanas (art. 3 RD 1561).

**Complejos.** Una residencia de mayores con tres turnos 24 horas necesita avisos de noches consecutivas y promedio nocturno, revisión jurídica de parámetros y cruce con L1 en G3 o G4. Una empresa de seguridad con rondas de L2 recibe de L4 la ventana esperada de cada vigilante. El art. 4 RD 1561 puede aplicarse a algunos puestos y la regulación sectorial exige revisión (NV).

**Combinados.** En un hospital con cuatro empresas, cada una tiene su conjunto de reglas y el cliente final ve cobertura sin datos personales de otras empresas. Si son tenants federados o uno con varias empresas queda por definir, y L4 solo cruza trabajadores entre empresas con un indicador "ocupado". En un hotel con camareras, mantenimiento y recepción conviven tres perfiles de turno con eventuales y pases, y el tiempo por habitación no entra en L4. En un polígono, cada empresa planifica lo suyo y la comunidad ve cobertura agregada por franja.

## 11. Requisitos funcionales (para la trazabilidad)

| ID | Requisito |
|---|---|
| RQ-L4-01 | Rejilla persona por día con tipos de turno con tramos, cruce de medianoche y turnos partidos |
| RQ-L4-02 | Módulo activable por tenant mediante flag, con lectura conservada al desactivarlo |
| RQ-L4-03 | Configuración en tres niveles con herencia por parámetro y origen visible |
| RQ-L4-04 | Versiones de reglas inmutables, con vigencia por fecha de turno, hash, autor y aprobación |
| RQ-L4-05 | Avisos orientativos, con versión y fuente, que nunca bloquean la publicación |
| RQ-L4-06 | Publicación como versión inmutable numerada, con hash calculado en el servidor |
| RQ-L4-07 | Correcciones por adición e historial de cambios por celda |
| RQ-L4-08 | Solicitudes de cambio y permutas con aprobación y atomicidad |
| RQ-L4-09 | Sustituciones, incluidas las de suplentes con pase temporal |
| RQ-L4-10 | Notificación al trabajador con contenido mínimo, acuse y ventana de silencio |
| RQ-L4-11 | Cruce con L1 derivado, recalculable y sin bloqueo |
| RQ-L4-12 | Consulta sin red del cuadrante publicado, borradores locales y sincronización |
| RQ-L4-13 | Detección y resolución de conflictos de edición concurrente sin pérdida de datos |
| RQ-L4-14 | Aislamiento por tenant y por sede mediante RLS |
| RQ-L4-15 | Lectura en voz alta solo de turnos propios, sin reconocimiento ni clonación |
| RQ-L4-16 | Exportación de cantidades, nunca importes, con portabilidad completa |
| RQ-L4-17 | Auditoría de cambios de reglas y cuadrantes, con vista de auditor y verificador de hashes |
| RQ-L4-18 | Retención y borrado de datos personales compatibles con el libro inmutable |
| RQ-L4-19 | Importación de cuadrantes existentes con vista previa y sin importaciones a medias |
| RQ-L4-20 | Vista previa de impacto de un cambio de reglas |
| RQ-L4-21 | Evaluación correcta con huso horario y cambios de hora |
| RQ-L4-22 | Frontera con la nómina: sin salarios, pluses, horas extra pagadas ni vacaciones devengadas |
