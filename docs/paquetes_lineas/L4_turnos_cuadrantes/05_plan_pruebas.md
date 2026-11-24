# L4, Turnos y cuadrantes: plan de pruebas

Versión 0.2, borrador del 24 de noviembre de 2026. Describe el comportamiento esperado según el diseño de `02` y `03`. Nada está implementado, de modo que los resultados esperados no son observaciones. Todos los umbrales son NV, propuestas que el equipo debe aprobar antes del piloto.

## 0. Convenciones

* Identificador `L4-<bloque>-<número>`. Bloques: **F** funcional, **O** sin red y sincronización, **S** seguridad, **U** usabilidad y accesibilidad, **D** dispositivos, **R** rendimiento. Requisitos `RQ-L4-nn` (en `02`), amenazas `AM-L4-nn` (en `03`) y criterios de aceptación `CA-L4-nn`.
* Prioridad: P1 bloquea el piloto, P2 se resuelve antes de ampliar, P3 mejora.
* Los casos de reglas usan fechas de febrero y marzo de 2027, huso Europe/Madrid, y la configuración estándar v1 de `02` sección 3 salvo que se indique. Las horas son locales de la sede. El lunes 1 de febrero de 2027 es lunes. Los cambios de hora de 2027 son el domingo 28 de marzo y el domingo 31 de octubre (último domingo de marzo y de octubre, R).
* Entornos: E1 simuladores y servidor con dos tenants sintéticos, E2 dispositivos reales, E3 piloto con datos sintéticos.

## 1. Datos de partida

Dos tenants, A y B, cada uno con dos sedes (1 y 2), cinco trabajadores por sede (W1 a W5), un supervisor por sede, un dispatcher, un administrador y un SuperAdmin de plataforma. Un trabajador de jornada parcial (W6), un trabajador menor de 18 años con mayoría de edad el 1 de junio de 2027 (W4 del tenant A, sede 1). Tipos de turno: M, T, N, P, C, L, A1 y los especiales X1 (09:59 a 17:59), X2 (04:30 a 12:30), X3 (08:00 a 18:30, pausa 30 min no computa), X4 (19:00 a 01:00), X5 (19:00 a 00:59), P1 (08:00 a 12:00 y 16:00 a 20:00), P2 (07:00 a 11:00 y 17:00 a 21:00), P3 con tres tramos (08:00 a 10:00, 12:00 a 14:00 y 16:00 a 18:00) y N12 (20:00 a 08:00).

## 2. Pruebas funcionales de cuadrante y flujos (L4-F)

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| L4-F-01 | Crear un cuadrante semanal de la sede A1 y asignar M, T, N, P y L | Celdas guardadas. Total de horas por trabajador. El turno N aparece en el día de inicio | P1 |
| L4-F-02 | Aplicar una plantilla de rotación de seis tardes y un libre a W1 durante cuatro semanas | Celdas generadas y editables. Se guarda la versión de la plantilla | P1 |
| L4-F-03 | Publicar el cuadrante | Versión 1 inmutable con hash y hora del servidor. Notificación a los afectados. Evento en el libro | P1 |
| L4-F-04 | Cambiar una celda tras publicar y volver a publicar | Versión 2 con diferencias respecto de la 1. La versión 1 sigue accesible | P1 |
| L4-F-05 | Corregir un turno ya pasado | Corrección por adición con autor y motivo. La versión original no se modifica | P1 |
| L4-F-06 | Solicitud de cambio del operario aprobada por el supervisor | Versión nueva, notificación y vista previa de avisos previa a la decisión | P1 |
| L4-F-07 | Solicitud rechazada | Motivo obligatorio. Notificación al operario | P2 |
| L4-F-08 | Permuta entre W1 y W2, y repetirla con una celda modificada entre medias | La primera se aplica en bloque. La segunda falla y se informa a ambos | P1 |
| L4-F-09 | Marcar ausencia imprevista | Celda en cobertura necesaria. Visible en el dispatcher | P1 |
| L4-F-10 | Suplencia con pase de 24 horas | Pase emitido por un administrador del cliente. Autorizante y duración inmutables. Aviso del recordatorio laboral | P1 |
| L4-F-11 | Importar un archivo con 3 filas inválidas de 100 | Vista previa y errores. Sin importación a medias por defecto. Con elección expresa, importa 97 a borrador | P1 |
| L4-F-12 | Desactivar y reactivar L4 | Los datos se conservan y se leen. No se crean cuadrantes con el módulo apagado | P2 |

## 3. Casos de reglas de descanso y jornada (L4-F-20 a L4-F-39)

Todas las evaluaciones usan celdas publicadas o en borrador de W1 salvo que se indique. Se anota la configuración cuando difiere de la estándar. Las columnas 2 y 4 contienen el dato y la salida esperada exactos.

| ID | Datos de ejemplo | Configuración | Resultado esperado |
|---|---|---|---|
| L4-F-20 | Lun 1 feb T (14:00 a 22:00). Mar 2 feb turno 10:00 a 18:00 | Estándar | Descanso de 12:00 h. Sin aviso de descanso entre jornadas |
| L4-F-21 | Lun 1 feb T. Mar 2 feb X1 (09:59 a 17:59) | Estándar | Descanso de 11:59 h. Aviso: faltan 0:01 h para 12:00 h |
| L4-F-22 | Lun 1 feb T. Mar 2 feb M (06:00 a 14:00) | Estándar | Descanso de 8:00 h. Aviso: faltan 4:00 h |
| L4-F-23 | Mismo caso que L4-F-22, y otro con X2 (04:30) el martes | Opción del art. 19 RD 1561 activa, mínimo 7 h | Caso M: informativo, descanso reducido de 8:00 h con 4:00 h pendientes de compensar en el contador. Caso X2 (descanso de 6:30 h): aviso, por debajo de 7:00 h |
| L4-F-24 | Mié 3 feb X3 (08:00 a 18:30, pausa 30 min no computa) | Estándar, y después jornada diaria máxima 10 h con fuente | Estándar: trabajo efectivo 10:00 h, aviso por superar 9:00 h. Con 10 h: sin aviso |
| L4-F-25 | Jue 4 feb turno 07:00 a 14:00 sin pausa. Vie 5 feb 07:00 a 13:00 sin pausa. Sáb 6 feb 07:00 a 13:01 sin pausa | Estándar | Jue: aviso de pausa (7:00 h continuas). Vie: sin aviso (6:00 h no superan 6 h). Sáb: aviso (6:01 h) |
| L4-F-26 | W1 trabaja C (08:00 a 16:00) de lun 1 a sáb 6 feb y lun 8 feb, libre dom 7. Variante: sáb 6 feb T (14:00 a 22:00) y lun 8 feb M (06:00) | Descanso semanal 36 h, modo semanal estricto | Caso base: libre de sáb 16:00 a lun 08:00 = 40:00 h, sin aviso. Variante: libre de sáb 22:00 a lun 06:00 = 32:00 h, aviso |
| L4-F-27 | Variante con bloques de 32 h y de 64 h en 14 días. Otra con 40 h y 64 h | Modo acumulable en ventana de 14 días, con regla de dos bloques de 36 h | Primera: aviso (un solo bloque de 36 h o más). Segunda: sin aviso. El caso comprueba que el motor aplica el modo configurado. La lectura jurídica de la acumulación queda NV |
| L4-F-28 | X4 (19:00 a 01:00) y X5 (19:00 a 00:59) | Estándar | X4: 3:00 h en franja nocturna, marca de turno con al menos 3 h nocturnas. X5: 2:59 h, sin marca |
| L4-F-29 | W1 con 4 turnos N12 (20:00 a 08:00) en 15 días | Promedio nocturno 8 h, base días trabajados, y después base días naturales | Días trabajados: media 12:00 h, aviso. Días naturales: 48 h en 15 días, 3:12 h de media, sin aviso. La interpretación de la base es NV |
| L4-F-30 | W1 con N del lun 1 al lun 15 feb (15 noches seguidas) | Sede con proceso continuo 24 h. Variante con adscripción voluntaria | Aviso en la noche 15 y no antes. Con voluntaria: informativo |
| L4-F-31 | P1 el lun 1 feb y M el mar 2 feb. Otro caso P2 el lun 1 feb y M el mar 2 feb | Estándar, y después opción del art. 22 RD 1561 (mínimo 9 h con 5 h de descanso en la jornada) | P1 y M: descanso 10:00 h, aviso, y con art. 22 sigue el aviso (interrupción de 4:00 h menor de 5:00 h). P2 y M: descanso 9:00 h, aviso, y con art. 22 sin aviso (interrupción de 6:00 h) |
| L4-F-32 | W6 (jornada parcial) con P3, y W1 con P3 | Estándar | W6: aviso por dos interrupciones (art. 12.4 b). W1: sin aviso de ese tipo |
| L4-F-33 | W1 el mié 3 feb en sede A1 de 10:00 a 14:00 y en sede A2 de 12:00 a 16:00 | Estándar. Variante con A1 y A2 de empresas distintas del mismo tenant | Aviso fuerte de solapamiento en las dos celdas. En la variante, cada supervisor ve solo "trabajador ocupado" sin detalle de la otra empresa |
| L4-F-34 | W1 el jue 4 feb con M (06:00 a 14:00, pausa 15 no computa) y T (14:00 a 22:00, pausa 15 no computa) | Estándar | Se evalúan como jornada continua de 15:30 h de trabajo efectivo. Aviso de jornada diaria |
| L4-F-35 | W4 menor: vie 5 feb 08:00 a 17:00 con pausa 30 no computa. Otro 06:00 a 10:30 sin pausa. Otro 06:00 a 10:31 sin pausa. Libre de solo 36 h en la semana | Estándar, con menores | 8:30 h efectivas, aviso (máximo 8 h). 4:30 h, sin aviso. 4:31 h, aviso de pausa de 30 min. Descanso semanal menor de 2 días, aviso. Cualquier turno con franja nocturna: aviso informativo de revisión (regla propia NV) |
| L4-F-36 | Sáb 27 mar 2027 N (22:00 a 06:00) y dom 28 mar T (14:00 a 22:00). Sáb 30 oct N y dom 31 oct T | Estándar, huso Europe/Madrid | 27 a 28 mar: duración real 7:00 h, nominal 8:00 h. Descanso hasta T de 8:00 h, aviso. 30 a 31 oct: duración real 9:00 h, 9:00 h en franja nocturna. Se muestran nominal y real |
| L4-F-37 | Publicar el lun 1 feb a las 10:00 un cambio al jue 4 feb 14:00, otro al sáb 6 feb 14:00 y otro urgente con motivo | Preaviso de 5 días activo | Jue: 3 d 4 h, aviso. Sáb: 5 d 4 h, sin aviso. Urgente: informativo con motivo. Nunca bloquea |
| L4-F-38 | Versión v1 con descanso 12 h hasta el 28 feb y v2 con 11 h desde el 1 mar. Casos: sáb 27 feb T a dom 28 feb 09:00, y dom 28 feb T a lun 1 mar 09:00 | Dos versiones con vigencias por fecha | Primer caso, descanso 11:00 h y regla v1: aviso. Segundo caso, 11:00 h y regla v2 por la fecha del turno posterior: sin aviso. Cada aviso cita su versión |
| L4-F-39 | Publicar un cuadrante con 3 avisos, con confirmación reforzada desactivada y activada | Según tenant | Desactivada: se publica con avisos listados. Activada: exige motivo y lo registra. En ningún caso la regla bloquea |

## 4. Cruce con L1, frontera con la nómina y otros (L4-F-40 a L4-F-52)

Tolerancia de entrada y salida de 10 minutos. Turno M del lun 1 feb de W1 (06:00 a 14:00).

| ID | Datos de ejemplo | Resultado esperado | Prio |
|---|---|---|---|
| L4-F-40 | Entrada 05:55 y salida 14:03 | Coincide | P1 |
| L4-F-41 | Entrada 06:17 | Llegada tarde de 17 min, discrepancia a revisar | P1 |
| L4-F-42 | Sin eventos | Sin fichaje, discrepancia | P1 |
| L4-F-43 | Evento de entrada sin turno ni ausencia | Fichaje sin turno | P1 |
| L4-F-44 | Evento en la sede A2 en la ventana | Fichaje en otra sede | P1 |
| L4-F-45 | Ausencia A1 y evento ese día | Ausencia con fichaje | P1 |
| L4-F-46 | L4 desactivado o con fallo y W1 ficha | L1 registra igual. Sin efecto sobre L1 | P1 |
| L4-F-47 | Corregir un evento de L1 | Cruce recalculado con nueva versión. El cálculo anterior se conserva | P1 |
| L4-F-48 | Revisar una discrepancia | Marca de revisada con comentario. No cambia cuadrante ni evento. No genera mensaje al trabajador | P1 |
| L4-F-49 | Revisar todas las pantallas, exportaciones y esquemas de L4 | Ningún campo de importe, plus, hora extra pagada, saldo de vacaciones ni devengo (RQ-L4-22). Solo cantidades | P1 |
| L4-F-50 | Vista previa de impacto al proponer descanso 11 h | Número de celdas futuras afectadas por sede. No altera lo evaluado | P2 |
| L4-F-51 | Tres niveles: plataforma 12 h, tenant 11 h con fuente, sede 10 h delegada con fuente | Valor efectivo 10 h en la sede. Origen visible. Sin fuente, se rechaza el ajuste | P1 |
| L4-F-52 | Voz: activar y leer el turno del día siguiente de W1 en una noche | "Mañana, martes 2 de febrero, turno de noche, de 22:00 a 06:00 del día siguiente, en la sede..." Solo turnos propios, sin reconocimiento de voz | P2 |

## 5. Pruebas sin red y de sincronización (L4-O)

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| L4-O-01 | Sin red, abrir Mi turno con el cuadrante descargado | Muestra el último publicado con "versión N, descargada el...". Voz disponible si hay voz local | P1 |
| L4-O-02 | Sin red, el supervisor edita 10 celdas y vuelve la red | Borrador local con contador. Al sincronizar, 10 operaciones aplicadas | P1 |
| L4-O-03 | Dos supervisores sin red editan la misma celda con valores distintos | Conflicto. La celda conserva el valor del servidor. Ambas propuestas visibles. Nada se pierde | P1 |
| L4-O-04 | Dos supervisores sin red editan celdas distintas | Se aplican ambas, sin conflicto | P1 |
| L4-O-05 | Reintento de la misma operación tras un corte | Un solo efecto por clave de idempotencia | P1 |
| L4-O-06 | Edición basada en una versión ya sustituida | Celdas sin cambios de otros se aplican. Las demás, conflicto | P1 |
| L4-O-07 | Intentar publicar sin red | Botón deshabilitado con motivo. Ninguna versión local | P1 |
| L4-O-08 | Cambio urgente sin red | Operación firmada por el dispositivo con hora no anclada. Se aplica al sincronizar. Aviso de que el trabajador no lo verá antes | P1 |
| L4-O-09 | Operario pide cambio sin red | Solicitud local, enviada al volver la red con la hora de dispositivo marcada | P2 |
| L4-O-10 | Reloj del dispositivo adelantado 3 horas | Operación con calidad sospechosa. El orden lo marca el servidor | P1 |
| L4-O-11 | Reiniciar el navegador con 20 operaciones pendientes | No se pierde ninguna | P1 |
| L4-O-12 | Corte durante la sincronización de 50 operaciones | Sin duplicados ni pérdidas al retomar | P1 |
| L4-O-13 | Notificaciones acumuladas durante la ventana de silencio y sin red | Visibles al abrir, sin duplicados | P2 |

## 6. Pruebas de seguridad (L4-S)

| ID | Prueba | Resultado esperado | Amenaza | Prio |
|---|---|---|---|---|
| L4-S-01 | Usuario de A lista y lee por identificador cuadrantes, reglas y solicitudes de B | Cero filas | AM-04 | P1 |
| L4-S-02 | Usuario de A actualiza o borra filas de B | Rechazado, cero cambios | AM-04 | P1 |
| L4-S-03 | Insertar con `tenant_id` de B, o modificar el claim | Rechazo por política y por firma | AM-04 | P1 |
| L4-S-04 | Supervisor de la sede 1 lee o escribe en la sede 2 | Rechazado | AM-04 | P1 |
| L4-S-05 | Operario lee celdas de otro operario | Cero filas | AM-08 | P1 |
| L4-S-06 | UPDATE y DELETE en tablas de solo inserción por cualquier rol, incluido el de servicio | Rechazado por privilegio y por trigger | AM-01, AM-02 | P1 |
| L4-S-07 | Hash enviado por el cliente en una publicación | Ignorado. El servidor calcula el suyo | AM-01 | P1 |
| L4-S-08 | Alterar a mano una fila en una copia de pruebas | El verificador de cadena detecta el punto exacto | AM-01, AM-02 | P1 |
| L4-S-09 | Modificar el contenido de una versión de reglas aprobada | Imposible. Solo se crea otra versión | AM-03 | P1 |
| L4-S-10 | Cambio de vigencia retroactiva sin declaración expresa | Rechazado. Con declaración, evento y alarma | AM-03 | P1 |
| L4-S-11 | Forzar caché obsoleta de reglas | Se invalida por hash. Cada aviso cita su versión correcta | AM-03 | P1 |
| L4-S-12 | Aprobar una versión por su propio autor, con dos administradores en el tenant | Rechazado. Debe aprobar otro | AM-03, AM-14 | P1 |
| L4-S-13 | Publicar versión de plataforma sin segundo SuperAdmin | Rechazado | AM-14 | P1 |
| L4-S-14 | Supervisor intenta cambiarse el rol o asignarse sedes | Rechazado y alarma | AM-04 | P1 |
| L4-S-15 | Soporte de plataforma lee celdas sin acceso aprobado | Solo metadatos. Con acceso aprobado, evento de apertura y cierre | AM-04 | P1 |
| L4-S-16 | Regla con expresión de coste desmedido o profundidad excesiva | Rechazada al guardar. Si llega, la evaluación aborta sin impedir publicar | AM-06 | P1 |
| L4-S-17 | Importar archivo con fórmulas, tamaño excesivo y filas de otra sede | Rechazo con informe. Las fórmulas no se ejecutan. Filas ajenas rechazadas | AM-12 | P1 |
| L4-S-18 | Exportar y abrir en hoja de cálculo celdas que empiezan por símbolos de fórmula | Prefijadas, sin ejecución | AM-12 | P2 |
| L4-S-19 | Operación de dispositivo con firma inválida o no registrado | Rechazada | AM-11 | P1 |
| L4-S-20 | Revocar dispositivo con 5 operaciones en cola | Borrado local ordenado. Las operaciones llegadas se ponen en cuarentena | AM-11 | P1 |
| L4-S-21 | Disputar un aviso: pedir la evidencia | Eventos de publicación y de visto con hora del servidor y sello del lote | AM-10 | P2 |
| L4-S-22 | Texto de notificaciones en pantalla de bloqueo | Sin fecha, sede ni nombres | AM-08 | P2 |
| L4-S-23 | 500 notificaciones en un minuto de un tenant | Límite y agrupación. Alarma | AM-13 | P2 |
| L4-S-24 | Crear una tabla de L4 sin política | La integración continua falla | AM-04 | P1 |
| L4-S-25 | Consultar el detalle individual del cruce y la consulta de ranking de personas | Detalle solo con permiso de sede. No existe ranking de personas | AM-09 | P1 |

## 7. Usabilidad y accesibilidad (L4-U)

Con trabajadores y supervisores reales, tras consentimiento informado y con datos sintéticos.

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| L4-U-01 | Un supervisor completa y publica un cuadrante de 20 trabajadores y 4 semanas con plantilla | Menos de 20 minutos y sin ayuda en al menos 90 por ciento | P1 |
| L4-U-02 | Un supervisor explica un aviso de descanso: regla, versión, fuente | Lo explica correctamente en 4 de 5 | P1 |
| L4-U-03 | Un operario encuentra su próximo turno | Menos de 10 s sin ayuda en 95 por ciento | P1 |
| L4-U-04 | Un operario pide un cambio | Completa en menos de 60 s | P2 |
| L4-U-05 | Un supervisor resuelve un conflicto | Entiende ambas propuestas y resuelve | P1 |
| L4-U-06 | Navegación con lector de pantalla del cuadrante y de Mi turno | Operable. Celdas con texto equivalente al color | P1 |
| L4-U-07 | Texto al 200 por ciento | Sin pérdida de contenido en Mi turno y en el editor de celda | P2 |
| L4-U-08 | Voz: comprensión del texto leído por 5 trabajadores | Entienden turno, día y horario | P2 |

## 8. Dispositivos (L4-D)

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| L4-D-01 | Chrome en Android reciente: Mi turno, voz, solicitud | Funciona. Voz según instalación | P1 |
| L4-D-02 | iPhone con la PWA instalada y sin instalar: consulta sin red y voz | Documentar lo que funciona. Persistencia del almacén local y voces disponibles | P1 |
| L4-D-03 | Tablet de gama baja: rejilla de 30 por 31 | Fluida con desplazamiento | P2 |
| L4-D-04 | Ordenador con Edge, Chrome y Firefox: editor completo | Funciona | P1 |
| L4-D-05 | Navegador sin voces en español | La función de voz se desactiva con aviso | P2 |
| L4-D-06 | Notificación push concedida, denegada y bloqueada por el sistema | Avisos en la aplicación en todos los casos | P1 |

## 9. Rendimiento (L4-R)

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| L4-R-01 | Evaluar reglas de un cuadrante de 200 trabajadores por 31 días | Percentil 95 de 2 s o menos (NV) | P1 |
| L4-R-02 | Rejilla de 200 por 31 con desplazamiento | Sin cortes visibles en tablet de gama baja | P2 |
| L4-R-03 | Publicar un cuadrante de 500 trabajadores | Menos de 10 s (NV) | P2 |
| L4-R-04 | Sincronizar 1.000 operaciones tras un corte | Menos de 60 s con red estable | P1 |
| L4-R-05 | Peso del módulo en la PWA | El total de la PWA sigue por debajo de 5 MB | P1 |
| L4-R-06 | Notificar a 1.000 trabajadores | Cola sin pérdida. Respeta límites | P2 |
| L4-R-07 | 500 tenants con L4 activo, consulta de cuadrante y política de RLS | Percentil 95 de 500 ms o menos | P1 |

## 10. Criterios de aceptación del piloto (todos NV)

El piloto pasa si se cumplen todos los P1 y no hay un hallazgo de seguridad que el diseño no declarara. Criterio de parada: una lectura entre tenants, una modificación de una versión publicada, o una pérdida de operaciones.

| ID | Criterio | Umbral propuesto | Pruebas |
|---|---|---|---|
| CA-L4-01 | Casos de reglas de descanso con el resultado esperado | 100 por ciento de L4-F-20 a L4-F-39 | F-20 a F-39 |
| CA-L4-02 | Aislamiento de tenants y de sedes | Cero lecturas o escrituras cruzadas | S-01 a S-05 |
| CA-L4-03 | Inmutabilidad | Cero modificaciones posibles de versiones y de eventos | S-06 a S-09 |
| CA-L4-04 | Integridad de la cadena | Detección de toda alteración de S-08 | S-08 |
| CA-L4-05 | Versionado de reglas | Cada aviso con su versión. Cero evaluaciones con versión incorrecta en 200 evaluaciones | F-38, S-10, S-11 |
| CA-L4-06 | Pérdida de operaciones sin red | Cero en 200 ciclos de edición, reinicio y corte | O-02, O-05, O-11, O-12 |
| CA-L4-07 | Conflictos | 100 por ciento de los choques de la misma celda detectados y ninguno resuelto automáticamente | O-03, O-06 |
| CA-L4-08 | Cruce | 100 por ciento de los casos F-40 a F-48 correctos y sin efecto sobre L1 | F-40 a F-48 |
| CA-L4-09 | Frontera con nómina | Cero campos de importes, pluses o saldos | F-49 |
| CA-L4-10 | Notificaciones | Aviso visible en la aplicación en el 100 por ciento de los casos, incluso con push denegado | D-06, O-13 |
| CA-L4-11 | Usabilidad del supervisor | Éxito en al menos 90 por ciento y puntuación SUS de 68 o más | U-01 a U-05 |
| CA-L4-12 | Accesibilidad | Flujos principales completables con lector de pantalla | U-06, U-07 |
| CA-L4-13 | Rendimiento | R-01 y R-07 en sus umbrales | R-01, R-07 |
| CA-L4-14 | Dispositivos revocados | Rechazo en 60 s o menos con red y cuarentena de la cola | S-19, S-20 |
| CA-L4-15 | Importación | 0 efectos de fórmulas y 100 por ciento de filas ajenas rechazadas | S-17, F-11 |
| CA-L4-16 | Acta de riesgos | Cada prueba no ejecutable o hallazgo aceptado figura en un acta firmada por el responsable del piloto | Todas |

## 11. Trazabilidad

### 11.1 Requisitos

| Requisito | Pruebas |
|---|---|
| RQ-L4-01 | F-01, F-28, F-31, F-34, F-36, U-01 |
| RQ-L4-02 | F-12 |
| RQ-L4-03 | F-51 |
| RQ-L4-04 | F-38, S-09, S-10, S-12 |
| RQ-L4-05 | F-20 a F-39 |
| RQ-L4-06 | F-03, F-04, S-07 |
| RQ-L4-07 | F-05 |
| RQ-L4-08 | F-06, F-07, F-08 |
| RQ-L4-09 | F-09, F-10 |
| RQ-L4-10 | F-03, S-22, S-23, D-06, O-13 |
| RQ-L4-11 | F-40 a F-48 |
| RQ-L4-12 | O-01 a O-13 |
| RQ-L4-13 | O-03, O-04, O-06, U-05 |
| RQ-L4-14 | S-01 a S-05, S-24 |
| RQ-L4-15 | F-52, U-08, D-05 |
| RQ-L4-16 | F-49, S-18 |
| RQ-L4-17 | S-08, S-15, S-21 |
| RQ-L4-18 | Revisión de diseño, sin prueba automática en el piloto |
| RQ-L4-19 | F-11, S-17 |
| RQ-L4-20 | F-50 |
| RQ-L4-21 | F-36 |
| RQ-L4-22 | F-49 |

### 11.2 Amenazas

| Amenaza | Pruebas |
|---|---|
| AM-L4-01 | S-06, S-07, S-08 |
| AM-L4-02 | S-06, S-08 |
| AM-L4-03 | F-38, S-09, S-10, S-11, S-12 |
| AM-L4-04 | S-01 a S-04, S-14, S-15, S-24 |
| AM-L4-05 | Prueba de permuta con sesión distinta en F-08 y revisión de la reconfirmación |
| AM-L4-06 | S-16 |
| AM-L4-07 | O-10 |
| AM-L4-08 | S-05, S-22 |
| AM-L4-09 | S-25, F-48 |
| AM-L4-10 | S-21 |
| AM-L4-11 | S-19, S-20 |
| AM-L4-12 | S-17, S-18 |
| AM-L4-13 | S-23 |
| AM-L4-14 | S-12, S-13 |

Cobertura inversa: F-52, U-08 y D-05 cubren requisitos y no amenazas. Las pruebas R cubren criterios de rendimiento sin requisito funcional propio.

## 12. Hojas imprimibles

Imprimir en A4 horizontal. Cada hoja lleva sesión, fecha, versión, entorno y responsable.

### 12.1 Cabecera de sesión

| Campo | Valor |
|---|---|
| Sesión nº | |
| Fecha y hora | |
| Versión probada | |
| Entorno (E1, E2, E3) | |
| Dispositivos y navegadores | |
| Tenants sintéticos usados | |
| Responsable y firma | |

### 12.2 Hoja de reglas (bloque F, casos 20 a 39)

| ID | Pasa | Falla | Bloq. | NA | Resultado obtenido y versión de regla citada | Evidencia | Firma |
|---|---|---|---|---|---|---|---|
| L4-F-20 a L4-F-39 | ☐ | ☐ | ☐ | ☐ | | | |

Cópiese una fila por caso, del 20 al 39.

### 12.3 Hoja de sin red y sincronización (bloque O)

| ID | Pasa | Falla | Bloq. | NA | Operaciones enviadas, aplicadas, en conflicto | Evidencia | Firma |
|---|---|---|---|---|---|---|---|
| L4-O-01 a L4-O-13 | ☐ | ☐ | ☐ | ☐ | | | |

Cópiese una fila por prueba, del 01 al 13.

### 12.4 Hoja de seguridad (bloque S)

| ID | Pasa | Falla | Nivel observado (Detecta, Marca, No detecta) | Evidencia | Firma |
|---|---|---|---|---|---|
| L4-S-01 a L4-S-25 | ☐ | ☐ | | | |

Cópiese una fila por prueba, del 01 al 25. Un resultado "No detecta" que el diseño no declarara detiene el piloto.

### 12.5 Hoja de usabilidad, dispositivos y rendimiento (U, D, R)

| ID | Participante o dispositivo | Éxito | Tiempo | Incidencias | SUS | Firma |
|---|---|---|---|---|---|---|
| L4-U-01 a L4-U-08, L4-D-01 a L4-D-06, L4-R-01 a L4-R-07 | | ☐ | | | | |

### 12.6 Hoja de aceptación del piloto

| Criterio | Umbral | Resultado | Cumple | Responsable |
|---|---|---|---|---|
| CA-L4-01 a CA-L4-16 | Ver sección 10 | | ☐ | |

Acta de riesgos aceptados: lista de hallazgos, motivo de aceptación y fecha de revisión, firmada por el responsable del piloto y por el responsable de seguridad.
