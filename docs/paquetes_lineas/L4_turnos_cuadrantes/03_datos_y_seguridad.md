# L4, Turnos y cuadrantes: datos y seguridad

Versión 0.2, borrador del 24 de noviembre de 2026. Describe el diseño que debe cumplir la línea. No hay código. Las marcas siguen la leyenda del resumen. Los nombres de tablas y campos son conceptuales y neutros: la implementación puede cambiarlos sin cambiar el diseño.

## 1. Requisitos de seguridad que rigen L4

1. **Seguro por defecto y mínimo privilegio.** Un rol nuevo no ve nada hasta que una política lo permita.
2. **Ningún dato del cliente de la aplicación es de confianza.** Ni `tenant_id`, ni rol, ni hora, ni hash, ni identificador de sede se aceptan tal como llegan.
3. **`tenant_id` solo sale del claim firmado del JWT**, leído por una única función auxiliar. Ningún cliente lo envía como dato de confianza (CLAUDE.md, sección 4).
4. **Eventos de solo inserción**, con UPDATE y DELETE revocados y un trigger que los rechaza, y con hash calculado en el servidor (CLAUDE.md, sección 5).
5. **Dispositivos registrados y revocables.** Una petición de un dispositivo no registrado o revocado se rechaza. Las operaciones de edición sin red las firma el dispositivo.
6. **Comportamiento definido sin red.** Cada pantalla y cada operación declara qué hace sin red (ver `02_producto_y_roles.md`).
7. **Los avisos de regla son orientativos.** Ningún fallo de la evaluación puede impedir publicar, fichar o consultar.

## 2. Modelo de datos conceptual

Todas las tablas de negocio llevan `tenant_id`. Las tablas marcadas con ◆ son de solo inserción.

| Entidad | Campos principales | Notas |
|---|---|---|
| Tenant | identificador, flag de L4, fecha de aceptación de condiciones | Ya existe en el núcleo |
| Empresa | identificador, tenant, nombre | Para tenants con varias empresas |
| Sede | identificador, tenant, empresa, huso horario, país | Huso horario obligatorio |
| Zona | identificador, sede | |
| Trabajador (perfil) | referencia seudónima, tenant, empresa, sedes asignadas, jornada parcial (sí o no), fecha de mayoría de edad, rol | Nombre y datos de contacto en una tabla aparte, borrable. El libro usa solo la referencia seudónima |
| Dispositivo | identificador, tenant, clave pública, estado (activo, revocado), fecha de registro | Del núcleo |
| Tipo de turno (versión) ◆ | identificador, versión, ámbito, tramos (inicio, fin, desplazamiento de día), pausa, pausa computable, marca nocturna, hash | Inmutable |
| Conjunto de reglas (versión) ◆ | identificador, ámbito (plataforma, tenant, sede), versión, reglas con parámetros, vigente desde, estado, hash del contenido, autor, aprobador, fuente declarada y su huella | Inmutable. El estado cambia por eventos |
| Asignación de conjunto | ámbito, conjunto y versión, vigente desde y hasta | Define qué versión rige en cada sede y fecha |
| Plantilla de rotación (versión) ◆ | identificador, versión, patrón | |
| Cuadrante | identificador, sede, periodo, estado | Cabecera. El estado lo cambia el servidor |
| Versión de cuadrante ◆ | cuadrante, número, hash, hash anterior, autor, hora del servidor, resumen de cambios | Cada publicación |
| Operación de celda ◆ | identificador de operación (clave de idempotencia), cuadrante, trabajador, día, turno o ausencia, versión base de la celda, dispositivo, hora del dispositivo, calidad de la hora, hora del servidor, resultado (aplicada, en conflicto, rechazada) | Todo cambio de celda, también el hecho sin red |
| Conflicto | operaciones implicadas, estado, resolución, quién y por qué | Resolución por adición |
| Solicitud de cambio ◆ | tipo, solicitante, turno, contraparte, estado | Estados como eventos |
| Sustitución | celda, suplente (cuenta o pase), pase, autorizante | El autorizante del pase es inmutable |
| Aviso de regla (derivado) | celda o secuencia, regla, versión de regla, fecha de evaluación, gravedad | Recalculable. Se conserva el resultado con su versión |
| Cruce (derivado) | turno, eventos de L1, estado, tolerancias y versiones usadas | Recalculable |
| Notificación ◆ | destinatario, tipo, canal, hora de envío, visto | Sin contenido personal en el texto |
| Evento de L4 ◆ | tipo, tenant, referencia seudónima del actor, carga, hash anterior de la cadena del tenant, hash | El libro de auditoría de L4 |
| Exportación | solicitante, alcance, huella del archivo | |

La tabla de eventos y la de operaciones se particionan por mes desde el primer día (plan técnico, R).

## 3. Aislamiento por tenant y por sede

**Política en cada tabla.** Ninguna tabla se fusiona sin política RLS. Cada tabla de L4 tiene al menos una política de lectura y otra de escritura que comparan `tenant_id` con la función auxiliar del claim. El `tenant_id` de una fila nueva se fija en el servidor desde ese claim. Si el cliente envía otro, la política lo rechaza.

**Alcance por sede.** Un supervisor o dispatcher solo opera sobre las sedes que figuren en su asignación. La asignación vive en el servidor, nunca en una cabecera o un parámetro. Un operario ve solo sus propias celdas publicadas. Una empresa de un tenant con varias empresas ve solo a sus trabajadores.

**Escritura mediante funciones del servidor.** Publicar, aprobar, resolver un conflicto, emitir un pase o crear una versión de reglas se hacen en funciones del servidor que comprueban rol y alcance, calculan el hash y escriben el evento en la misma transacción. Los clientes no insertan directamente en tablas de versiones ni de eventos.

**Soporte de plataforma.** El SuperAdmin ve metadatos y estado del módulo. No ve celdas ni nombres salvo que el administrador del tenant apruebe un acceso de soporte con motivo y duración, y todo queda en el libro (marco de dimensiones, sección de roles).

**Pruebas obligatorias de dos tenants.** Para cada tabla se prueban dos tenants (A y B) y los roles operario, supervisor, dispatcher, administrador del tenant y SuperAdmin:

| Prueba | Esperado |
|---|---|
| Un usuario de A lista, lee por identificador, actualiza y borra filas de B | Cero filas, cero cambios |
| Un usuario de A inserta una fila con el `tenant_id` de B | Rechazada |
| Un operario lee celdas de otro operario de su misma sede | Cero filas |
| Un supervisor de la sede 1 lee o escribe en la sede 2 | Rechazado |
| Un administrador de A cambia el conjunto de reglas de B | Rechazado |
| Un token con `tenant_id` manipulado | Firma inválida, rechazo |
| Una tabla nueva sin política | La integración continua falla |
| UPDATE y DELETE sobre tablas ◆ por cualquier rol, incluido el de servicio de la aplicación | Rechazados por privilegio y por trigger |

La integración continua tiene una consulta que lista las tablas del esquema sin RLS o sin políticas y falla si encuentra alguna (plan, sección 8).

## 4. Libro de eventos de L4 y versionado inmutable

### 4.1 Cadena

Cada evento de L4 guarda el hash del evento anterior de **la cadena de su tenant**, con bloqueo por tenant al calcular el siguiente, y el hash se calcula en el servidor con SHA-256 sobre una serialización canónica del contenido y del hash anterior. Las operaciones que firma un dispositivo guardan además la firma y el hash de la cadena de ese dispositivo (decisión del plan: una cadena por dispositivo y otra por tenant, ordenada por el servidor). La hora que ordena es la del servidor. La del dispositivo se guarda con su calidad (anclada, no anclada, sospechosa) como en L1. Periódicamente, un árbol de Merkle por lote y un sello de tiempo externo estándar cubren los eventos, con la misma infraestructura que el resto del producto. Una cadena global entre tenants queda descartada porque rompería el aislamiento.

Tipos de evento de L4: módulo activado o desactivado, versión de reglas propuesta, aprobada, publicada, retirada, asignada a un ámbito, cuadrante publicado, operación de celda aplicada o en conflicto, conflicto resuelto, solicitud creada o decidida, sustitución, pase vinculado, notificación enviada y vista, exportación generada, acceso de soporte abierto y cerrado, importación realizada.

### 4.2 Reglas versionadas

1. Una versión se crea en estado borrador y recibe su hash cuando se propone. El contenido no se puede modificar después. Si hay que cambiarlo, se crea otra versión.
2. La aprobación la hace un administrador distinto del autor cuando el tenant tiene al menos dos administradores. Para el conjunto de plataforma, la aprobación de un segundo SuperAdmin es obligatoria (aprobación a cuatro ojos, propuesta NV).
3. Cada versión indica **vigente desde** una fecha con huso de la sede. Se evalúa cada turno con la versión vigente en la **fecha del turno**. Esto impide que un cambio retroactivo reescriba lo ya evaluado.
4. La **fuente declarada** de un ajuste es obligatoria cuando el parámetro lo exige. Se guarda el texto y la huella SHA-256 del documento si se sube. OpskrOn no verifica que la fuente diga lo que el administrador afirma.
5. Retirar una versión no la borra. Un error de regla se corrige con una versión nueva que la sustituye desde una fecha. Las celdas ya evaluadas conservan su aviso con la versión usada.
6. **Cómo se audita un cambio de regla.** El evento de aprobación guarda: versión nueva y anterior, diferencias parámetro por parámetro, autor, aprobador, fuente declarada, vigencia, vista previa de impacto calculada en ese momento y hash del contenido. Cualquiera con permiso de auditoría puede verificar que el contenido de la versión coincide con su hash y que el evento está en la cadena.

### 4.3 Cuadrantes versionados

Publicar crea una **versión de cuadrante** con el contenido completo de las celdas de ese periodo y sede, su hash, el hash de la versión anterior y la lista de cambios. Una edición posterior crea otra versión. Cualquier versión puede reproducirse. El trabajador ve la última versión publicada y puede consultar su historial de turnos propios. Corregir un turno ya pasado, por ejemplo para reflejar un cambio verbal, es una **corrección por adición** con autor y motivo, no una edición.

## 5. Edición concurrente y sin red

Modelo: cada edición de celda es una **operación** con identificador único, celda, valor propuesto y **versión base de la celda** que vio el editor. El servidor aplica operaciones en el orden en que las recibe.

| Caso | Resultado |
|---|---|
| Dos operaciones sobre celdas distintas | Se aplican ambas |
| Misma celda, mismo valor | Se aplica una y la otra es idempotente |
| Misma celda, valores distintos, la versión base de la segunda ya no es la actual | **Conflicto**. La celda conserva el valor del servidor. Ambas propuestas, autores y calidad de hora quedan visibles en la cola de conflictos |
| Edición basada en una versión ya sustituida | Se intenta reubicar celda por celda. Las celdas sin cambios de otros se aplican. Las demás pasan a conflicto |
| Operación de un dispositivo revocado | Rechazada y puesta en cuarentena con aviso a un administrador. No se aplica ni se pierde |
| Operación duplicada por reintento | Misma clave de idempotencia, un solo efecto |
| Borrado frente a modificación | Conflicto, no se elige automáticamente |

No hay "gana el último". El conflicto lo resuelve una persona con permiso sobre la sede y la resolución es un evento. Si pasan más de N días sin resolver, se avisa al administrador (N por definir). **Publicar requiere red** y se hace desde un cuadrante sin conflictos, así que dos supervisores sin red no pueden publicar versiones contradictorias: las dos sincronizan, el servidor detecta el choque y un humano lo resuelve antes de publicar. Con el almacén local y la cola de operaciones que decida el experimento de sincronización, la lógica de L4 no cambia.

La hora del dispositivo no ordena nada. Sirve para que un humano interprete la intención y se marca como no fiable si el reloj no estuvo anclado. Esto hace inútil retrasar el reloj para adelantarse a otro editor.

## 6. Modelo de amenazas

Cada fila describe un abuso concreto y su respuesta en tres tiempos. Las pruebas que lo cubren están en `05_plan_pruebas.md`.

| ID | Abuso | Prevención | Detección | Respuesta |
|---|---|---|---|---|
| AM-L4-01 | **Alterar un cuadrante a posteriori**, por ejemplo cambiar un turno ya trabajado para tapar un incumplimiento de descanso o para justificar una discrepancia | Las versiones publicadas son de solo inserción con UPDATE y DELETE revocados y trigger. Un cambio crea otra versión. Las correcciones de turnos pasados son adiciones con motivo | Verificador de cadena: la alteración rompe el hash. Informe de correcciones sobre turnos pasados por autor. Comparación entre la versión que vio el trabajador y la actual | Se conserva la evidencia, se avisa al administrador, se revoca el acceso si hay uso indebido y se genera una versión de corrección visible |
| AM-L4-02 | **Borrar el rastro de un cambio**: purgar eventos, desactivar la auditoría, vaciar notificaciones | Libro de solo inserción. Ningún rol puede desactivar el registro. El borrado de datos personales se hace sobre la tabla de perfil, no sobre el libro | Verificación periódica de cadena y sello externo. Alarma si un lote sellado cambia de tamaño. Toda acción administrativa queda registrada | Restauración desde copia y comparación con el último sello. Incidente con aviso al cliente en menos de 24 horas (plan, NV) |
| AM-L4-03 | **Aplicar una regla desfasada**: evaluar con una versión antigua por caché, rollback malicioso o fecha de vigencia manipulada | Versiones inmutables. El servidor elige la versión por fecha del turno y asignación vigente. Caché invalidada por hash. Vigencia en el pasado solo con declaración expresa y motivo | Cada aviso guarda su versión y se comprueba contra la que correspondía. Alarma ante asignaciones con efecto retroactivo | Reevaluación con la versión correcta, guardada como evaluación nueva, e informe de celdas afectadas |
| AM-L4-04 | **Escalar privilegios**: un supervisor que se da rol de administrador, edita otra sede cambiando un identificador o envía un `tenant_id` ajeno, o un soporte que lee datos sin aprobación | Roles y alcances en el servidor. `tenant_id` solo del claim. Políticas por sede. Cambiar un rol exige un rol superior y queda en el libro. Accesos de soporte con aprobación y caducidad | Alertas por cambios de rol, intentos denegados repetidos y consultas fuera de alcance. Pruebas de dos tenants en cada versión | Revocar sesión y dispositivo, revisar los eventos del actor, informar al administrador y, si procede, notificar una brecha |
| AM-L4-05 | **Suplantar a un trabajador** al pedir un cambio, aceptar una permuta o dar el acuse | Solicitudes ligadas a sesión y dispositivo registrado. Reconfirmación de la permuta por la contraparte desde su sesión | El mismo dispositivo actúa como dos personas. Solicitudes desde un dispositivo nuevo sin alta | Anular la solicitud por adición, avisar a los afectados y al supervisor |
| AM-L4-06 | **Inyectar reglas o plantillas hostiles**: expresiones que consumen tiempo o memoria, valores fuera de rango, texto con código | Reglas como datos con un conjunto cerrado de operadores. Límites de profundidad y de tiempo de evaluación. Rangos de cordura por parámetro. Validación en el servidor antes de guardar y escapado en la salida | Métricas de tiempo de evaluación. Pruebas con entradas hostiles en cada versión | Evaluación abortada con aviso técnico y sin efecto sobre la publicación. Versión rechazada |
| AM-L4-07 | **Manipular el reloj** al editar sin red para adelantarse a otro editor o ocultar un cambio | La hora del servidor ordena. La hora del dispositivo se marca con su calidad. Una operación con reloj sospechoso no pierde datos pero se identifica | Marcas de calidad en la cola de conflictos. Informe de operaciones con reloj sospechoso | Resolución humana con la información visible |
| AM-L4-08 | **Filtrar cuadrantes a terceros**: exportar a quien no debe, mostrar turnos en la pantalla de bloqueo, leer en voz alta en público | Exportación solo para administrador y registrada. Notificaciones sin contenido. Voz solo de turnos propios y opt-in. La vista del cliente final no incluye datos personales ajenos | Alertas por volumen de exportación. Revisión periódica de permisos | Revocar permisos, rotar accesos, informar al administrador |
| AM-L4-09 | **Usar el cruce como vigilancia o sanción automática** | Sin consecuencias automáticas. Informes por sede sin ranking de personas. Texto informativo versionado y guion de consulta a la representación | Revisión de quién consulta el detalle individual y con qué frecuencia | Limitar el permiso, recordar la política de uso aceptable y el derecho del cliente a suspender |
| AM-L4-10 | **Repudio**: un trabajador niega haber recibido el aviso, o un supervisor niega haber publicado | Cada publicación y cada aviso son eventos del servidor con hora y autor. El acuse "visto" es evento con hora | Verificación de cadena y sello externo | Se muestra la evidencia. No se interpreta la intención |
| AM-L4-11 | **Dispositivo revocado que sigue editando sin red** | Revocación inmediata para peticiones nuevas y borrado local ordenado (kill switch). Operaciones en cola de un dispositivo revocado en cuarentena | Operaciones recibidas de un dispositivo revocado con aviso | Revisión manual de lo encolado antes de aplicar |
| AM-L4-12 | **Importación maliciosa**: archivo con fórmulas que se ejecutan al abrirlo, tamaño enorme, filas que tocan trabajadores ajenos | Límite de tamaño y de filas. Prefijado de celdas que empiezan por símbolos de fórmula al exportar. Validación de cada fila contra el tenant y la sede del administrador. Importación a borrador | Registro de la huella del archivo y de errores | Rechazo con informe. Sin efectos parciales salvo elección expresa |
| AM-L4-13 | **Inundación de notificaciones** o abuso del canal | Límites por usuario y por evento. Agrupación de avisos. Ventana de silencio | Contadores por tenant y alarmas de coste | Pausa del canal por tenant y revisión |
| AM-L4-14 | **Manipular la plantilla estándar de plataforma** desde dentro de OpskrOn | Aprobación a cuatro ojos. Versionado y hash. Registro del autor. Los tenants adoptan versiones nuevas de forma explícita | Verificación de la cadena de versiones de plataforma. Comparación con una copia publicada por OpskrOn | Retirada de la versión, comunicado a los tenants que la adoptaron y reevaluación de lo afectado |

Persisten tres amenazas que la tecnología no elimina: el supervisor que planifica mal a propósito, la colusión entre supervisor y trabajador y la presión del cliente para ajustar el cuadrante a la nómina. La defensa es detección, auditoría y separación de funciones.

## 7. Datos personales

Reparto propuesto, a revisar por un abogado: la empresa cliente es **responsable del tratamiento** y OpskrOn **encargado**. OpskrOn puede ser responsable de sus propios datos de administradores y analítica de producto (auditoría D, NV).

| Dato | Tratamiento en L4 |
|---|---|
| Referencia seudónima, nombre, sede | Nombre en tabla de perfil borrable. El libro usa solo la referencia |
| Turno planificado y ausencia | Necesarios. Ausencia genérica, sin motivo |
| Jornada parcial y fecha de mayoría de edad | Mínimos para evaluar reglas. Se guarda la fecha de mayoría, no la de nacimiento |
| Texto libre de solicitudes | Longitud limitada y aviso de no incluir salud. Retención corta |
| Adaptación de jornada y conciliación | Solo tipo y estado. El expediente se gestiona fuera de L4 |
| Cruce con L1 | Mismo régimen que L1. Sin posición continua |
| Aviso visto | Necesario para acreditar la notificación. Retención corta |

Las categorías especiales del art. 9 del RGPD aparecen mencionadas en el art. 28.2 c de la LOPDGDD, leída hoy (V). El texto del RGPD no se abrió en esta fase (NV).

**Supresión frente al libro inmutable.** El libro contiene referencias seudónimas, hashes y metadatos, no nombres. Para suprimir un dato personal se borra o cifra de forma irrecuperable la fila de perfil y sus claves (borrado criptográfico), de modo que el libro queda íntegro y deja de asociarse a una persona identificable. Que el hash seudonimizado no sea dato personal y su encaje con las directrices sobre cadenas de bloques requieren revisión jurídica (NV, auditoría D).

**Decisiones automatizadas.** L4 no toma decisiones con efectos sobre el trabajador: los avisos y el cruce los lee una persona, que decide (art. 22 RGPD, NV). El art. 64.4 d ET reconoce al comité el derecho a conocer los parámetros de algoritmos que afecten a las condiciones de trabajo (V). L4 documenta sus reglas como datos legibles. El kit del cliente incluye plantilla de evaluación de impacto, que firma el cliente.

**Subencargados previstos (por confirmar).** Plataforma de base de datos y funciones, proveedor de correo y servicios push del navegador. Sin servicios externos de voz ni de IA.

## 8. Auditoría

Todo lo que cambia reglas, cuadrantes, roles de L4, pases, exportaciones y accesos de soporte genera un evento. El administrador consulta la auditoría con filtros y puede ejecutar el **verificador de hashes** sobre un periodo. Un auditor temporal accede en solo lectura. La vista no permite exportar datos personales salvo permiso expreso. Los eventos de auditoría no incluyen contenido libre de los trabajadores.

## 9. Retención (propuesta NV, por tenant y con su asesor)

| Dato | Plazo | Motivo |
|---|---|---|
| Versiones de cuadrante publicadas | 4 años desde el periodo | Coincidir con el registro de jornada (art. 34.9 ET, V) y con el resumen mensual del parcial (art. 12.4 c, V) |
| Versiones de reglas | Mientras un cuadrante las use y 4 años más | Explicar cada aviso |
| Avisos derivados y cruces | 12 meses | Recalculables, minimizar |
| Notificaciones y acuses | 12 meses | Acreditar la comunicación |
| Texto libre de solicitudes | 6 meses desde la decisión | Dato de riesgo |
| Perfil con nombre | Duración de la relación y plazos laborales | Gobierno del cliente |
| Exportaciones | 30 días, huella indefinida | Menos copias |

El cliente puede ampliar o reducir cada plazo con su justificación. Tras el cierre del contrato rige el plan de salida de `04_puesta_en_marcha_y_soporte.md`.
