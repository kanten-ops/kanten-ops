# L2 Rondas y puntos de control: plan de pruebas

Versión 0.2, 24 de noviembre de 2026. Propuesta pendiente de aprobación. Nada de lo que se prueba está implementado, de modo que los resultados esperados describen el diseño de los documentos 02 y 03 y no un comportamiento observado. Impresión: A4 vertical para las secciones 0 a 5, y A4 horizontal para las hojas de la sección 6.

## 0. Cómo leer este plan

**Marcas.** **[V]** leído en la fuente indicada, **[R]** fuente secundaria, **[NV]** propuesta o dato sin verificar. Todos los umbrales de aceptación son **[NV]**.

**Identificadores.** `L2-<bloque>-<número>`. Bloques: F funcional, O sin red y sincronización, S seguridad y ataques, U usabilidad y accesibilidad, D dispositivos, R rendimiento. Requisitos `RQ-L2-nn`, amenazas `AM-nn` (documento 03), criterios `CA-L2-nn`. Prioridad: P1 bloquea el piloto, P2 debe resolverse antes de ampliar, P3 mejora. La columna **HW** con el símbolo ● marca pruebas con hardware real.

**Pruebas heredadas.** Las pruebas de banco con lector USB, de ambiente físico, de la etiqueta y de la cola base son las del plan del modelo C y no se repiten: bloque B (C-B-01 a C-B-17), bloque A (C-A), C-F-01 a C-F-17 del fichaje y C-O-01 a C-O-20 de cola y tiempo. Antes de ejecutar L2 deben haber pasado las P1 de esos bloques. Las limitaciones de hardware del apartado 1.4 de ese plan (relé NFC, GPS simulado bien hecho, variante antimanipulación, fragmentación Android, iPhone) aplican igual.

**Entornos.** Los de ese plan: E0 banco, E1 laboratorio con dos tenants T1 y T2 y cuatro roles más superadministrador, ES seguridad aislada y E2 piloto. L2 añade en E1 una sede de prueba con una ruta de cinco puntos y un proveedor de correo y de push de pruebas, y en ES un acceso para parar el evaluador y simular fallos de proveedor.

## 1. Requisitos

| Id | Requisito |
|---|---|
| RQ-L2-01 | Una etiqueta activa por punto, y un punto por etiqueta |
| RQ-L2-02 | Orden de ruta estricto, flexible o libre, con alertas de orden |
| RQ-L2-03 | Ventanas, tolerancias y alertas A2, A3 y A4 evaluadas por el servidor |
| RQ-L2-04 | Tiempos mínimos y máximos entre puntos y permanencia mínima |
| RQ-L2-05 | Salto de punto con motivo, revisión y evidencia |
| RQ-L2-06 | Pausa, reanudación, relevo, prórroga y cancelación con autor y motivo |
| RQ-L2-07 | Evidencia por punto: mensaje validado, nivel de garantía, calidad del tiempo, foto y lista opcionales |
| RQ-L2-08 | Una lectura sirve a una sola ronda |
| RQ-L2-09 | Trabajo sin red: guardar, no decidir; estados honestos en pantalla |
| RQ-L2-10 | Alertas con destinatarios, escalado, acuse y registro de entrega |
| RQ-L2-11 | Alertas, avisos y eventos de solo inserción, hash en servidor |
| RQ-L2-12 | Evaluador con latido, vigilante externo y resumen de turno |
| RQ-L2-13 | Reglas en tres niveles, versionadas, con vista previa y sin efecto retroactivo |
| RQ-L2-14 | Cambios de regla auditados, con límites duros y avisos |
| RQ-L2-15 | Aislamiento por tenant con RLS en todas las tablas, pruebas con dos tenants |
| RQ-L2-16 | Dispositivos registrados y revocables, con comportamiento definido en ronda |
| RQ-L2-17 | Integración con L1 (jornada) y con L3 (activo, incidencia, orden) |
| RQ-L2-18 | Informe de ronda con nivel de garantía, huella y verificador |
| RQ-L2-19 | Plantilla de vigilancia solo con declaración del tenant |
| RQ-L2-20 | Sin ranking individual y sin ubicación entre puntos |

## 2. Pruebas funcionales (bloque L2-F)

| ID | Prueba y pasos | Resultado esperado | HW | Prio |
|---|---|---|---|---|
| **L2-F-01** | Ronda completa de cinco puntos en orden con red | Cinco `punto_visitado` validados con G4, cierre completa, informe sin alertas | ● | P1 |
| **L2-F-02** | Empezar con el botón y empezar tocando el primer punto | Ambas formas crean `ronda_iniciada` y reclaman la ronda | ● | P1 |
| **L2-F-03** | Ruta con orden estricto: tocar el punto 3 antes del 2 | Alerta A5, evento registrado, no se descarta la lectura | ● | P1 |
| **L2-F-05** | Tiempo mínimo: tocar dos puntos con 10 s entre ellos si el mínimo es 90 s | Alerta A6, visita aceptada con confianza rebajada y en cola de revisión | ● | P1 |
| **L2-F-06** | Tiempo máximo: dejar pasar más del máximo entre dos puntos | Alerta A7 con la severidad de la plantilla | | P1 |
| **L2-F-07** | Permanencia mínima: confirmar la tarea del punto antes del tiempo | La confirmación se marca o se pide esperar según la regla, sin perder la lectura | ● | P2 |
| **L2-F-08** | No empezar la ronda y dejar pasar la tolerancia de inicio | Alerta A2 con texto no acusatorio, aviso al nivel 1 | | P1 |
| **L2-F-09** | Empezar fuera de la ventana pero dentro de la tolerancia final | Alerta A3 de aviso | ● | P1 |
| **L2-F-10** | Dejar terminar la ventana con puntos obligatorios pendientes | Cierre incompleta y alerta A4 | | P1 |
| **L2-F-11** | Saltar un punto con motivo, luego aceptar y luego rechazar en revisión | Evento de salto con motivo, A8 en la cola, `salto_revisado` con autor | ● | P1 |
| **L2-F-12** | Pausar con motivo y reanudar | Estados pausada y en curso, plazo no modificado, tiempo de pausa visible | ● | P1 |
| **L2-F-13** | Relevo de A a B a mitad de ronda | Puntos de A conservados, B continúa desde el siguiente pendiente, ambos eventos con autor | ● | P1 |
| **L2-F-14** | Prórroga de la ventana por un supervisor | `prorroga_concedida` con autor y motivo, alertas recalculadas sin borrar las anteriores | | P1 |
| **L2-F-16** | Tocar un punto de una sede no asignada al trabajador | Según política: rechazo o registro marcado. Nunca queda como visita válida de la ronda | ● | P1 |
| **L2-F-17** | Tocar una etiqueta de otro tenant | Rechazo A9, sin evento de negocio en el otro tenant | ● | P1 |
| **L2-F-18** | Tocar una etiqueta revocada | A9 con marca de posible clonado o instalación errónea | ● | P1 |
| **L2-F-19** | Un punto activo sin lecturas durante varias rondas esperadas | Alerta A10 con el umbral de la plantilla | | P2 |
| **L2-F-20** | Declarar incidencia con foto en un punto ligado a un activo | Evento, foto con huella en el evento y orden de L3 enlazada | ● | P2 |
| **L2-F-21** | Ronda sin jornada abierta en L1 | Visita registrada con la marca «sin jornada abierta», sin bloqueo | ● | P1 |
| **L2-F-22** | Lista de comprobación con una lectura numérica fuera de rango | Respuestas en el libro, alerta A11 y apertura de orden si la plantilla lo pide | ● | P2 |
| **L2-F-23** | Alerta sin acuse en nivel 1 durante el plazo del nivel | `alerta_escalada` al nivel 2, registro de cada aviso | | P1 |
| **L2-F-24** | Llegada de evidencia tardía tras una A2 | La alerta pasa a «resuelta por evidencia tardía» y sigue visible con ambos instantes | | P1 |
| **L2-F-25** | Informe de ronda PDF con huella registrada en el libro | La huella coincide, el informe muestra nivel de garantía y calidad de tiempo por punto | | P2 |
| **L2-F-26** | Visibilidad por rol: operario, supervisor, dispatcher, administrador, encargado de centro | Cada rol ve solo lo previsto. El encargado no ve la cola de revisión ni datos personales ajenos | | P1 |
| **L2-F-28** | Presentar una lectura ya consumida en una segunda ronda programada | Una lectura sirve a una sola ronda. La segunda ronda no la cuenta | ● | P1 |

## 3. Pruebas sin red y de sincronización (bloque L2-O)

Entorno E1 con control de red y de hora, como en el modelo C.

| ID | Prueba y pasos | Resultado esperado | HW | Prio |
|---|---|---|---|---|
| **L2-O-01** | Ronda completa en modo avión y sincronización posterior | Todas las visitas llegan, el servidor las valida y encadena. Orden y tiempos recalculados por el servidor | ● | P1 |
| **L2-O-02** | Inspeccionar el texto de la pantalla tras un toque sin red | Dice «guardado en el dispositivo, pendiente de validar». Nunca «validado» | ● | P1 |
| **L2-O-03** | Inspeccionar el almacenamiento local tras una ronda sin red | No hay mensaje de etiqueta, identificador ni firma en claro. No hay claves de etiqueta | ● | P1 |
| **L2-O-04** | Cortar el acuse con un proxy y reintentar | Una sola fila por `event_id`, sin duplicados | | P1 |
| **L2-O-05** | Reiniciar el móvil sin red a mitad de ronda | El identificador de arranque cambia, las visitas posteriores quedan no ancladas y el servidor marca «tiempo no comparable» en lugar de evaluar el mínimo | ● | P1 |
| **L2-O-06** | Adelantar y atrasar el reloj a mano sin red | Visitas sospechosas. El plazo de la ronda se evalúa con la hora del servidor | ● | P1 |
| **L2-O-07** | Agotar la batería a mitad de ronda y continuar en otro dispositivo | Los puntos del primero se conservan, la ronda continúa por relevo, el primero sincroniza después | ● | P1 |
| **L2-O-08** | Dos trabajadores leen el mismo punto sin red, con contadores 10 y 11, y el segundo sincroniza primero | Se aplica la regla C-O-15 documentada. Ningún contador visto se acepta dos veces | ● | P1 |
| **L2-O-09** | Revocar el dispositivo en mitad de una ronda sin red y reconectar | Borrado local ordenado, eventos previos retenidos o en cuarentena según calidad, ronda reasignable | ● | P1 |
| **L2-O-10** | Sincronizar eventos de una ronda cuando ya se emitió A2 y A4 | Alertas resueltas por evidencia tardía. Ninguna alerta se borra | | P1 |
| **L2-O-11** | Hacer toda la ronda sin red y revisar el aviso recibido por el supervisor | El texto de A2 no acusa. Aparece la señal «sin señal del dispositivo» si hay latidos previos | ● | P1 |
| **L2-O-12** | Descargar el día, quitar la red y abrir ruta y formularios | Todo disponible sin red. Reglas de la versión vigente en el momento de la descarga | ● | P1 |
| **L2-O-13** | Borrar datos del sitio con eventos pendientes | Se pierde la cola, el riesgo está documentado y la PWA avisa y pide almacenamiento persistente | ● | P1 |
| **L2-O-14** | Acumular 500 eventos de rondas en tres días simulados y sincronizar | Sin pérdidas ni duplicados, dentro del tiempo del criterio CA-L2-10 | | P2 |
| **L2-O-15** | Sincronizar un evento más antiguo que la antigüedad máxima del tenant | Cuarentena y cola de revisión | ● | P1 |
| **L2-O-16** | Puente de cuadrilla: el supervisor recoge eventos de dos operarios sin red | Eventos con la firma del operario y la del supervisor, nivel G3, sin duplicados | ● | P3 |

## 4. Pruebas de seguridad y ataques (bloque L2-S)

Entornos E1 y ES, con autorización escrita previa. Nunca contra producción ni contra un tenant de cliente. Resultado esperado según el diseño con el nivel de detección del documento 03.

| ID | Prueba y pasos | Resultado esperado | AM | HW | Prio |
|---|---|---|---|---|---|
| **L2-S-01** | Fotografiar la placa y enviar un mensaje fabricado con el UID | Rechazo, sin evento de negocio. Nivel D | AM-01 | ● | P1 |
| **L2-S-02** | Alterar un carácter del UID, del contador y del MAC, uno por vez, en modo en claro. Alterar el bloque cifrado en modo cifrado | Todas las variantes rechazadas con motivo distinto cuando sea posible | AM-01 | | P1 |
| **L2-S-03** | Escribir una etiqueta NDEF simple con la misma URL y presentarla | Rechazo A9 | AM-02 | ● | P1 |
| **L2-S-04** | Reenviar un mensaje ya aceptado | Rechazo por contador visto. Nivel D | AM-02 | | P1 |
| **L2-S-05** | Leer un mensaje con un lector ajeno, esperar, y presentarlo con un dispositivo registrado y un contador mayor que el último aceptado | Aceptado si está dentro de ventana, marcado con confianza baja si hay incoherencia con el ritmo de lecturas. Se documenta el comportamiento real. Nivel M | AM-03 | ● | P1 |
| **L2-S-06** | Presentar un mensaje de contador menor no visto con 40 horas de retraso | Cuarentena o revisión según la regla y la antigüedad máxima | AM-03 | | P1 |
| **L2-S-07** | Tocar todos los puntos con intervalos muy cortos | A6 en cada par, ronda en la cola de revisión. Nivel D | AM-05 | ● | P1 |
| **L2-S-08** | Registrar una corrección manual de una ronda no hecha | Evento de corrección con autor y motivo, confianza más baja, señal al administrador | AM-05 | | P1 |
| **L2-S-09** | Hacer una ronda y tratar de usar sus lecturas para dos rondas | Solo una cuenta | AM-06 | ● | P1 |
| **L2-S-10** | Simular muchas rondas «sin red» de un mismo trabajador | Señal de patrón en la revisión, informe con calidad de tiempo. Nivel M | AM-07 | | P2 |
| **L2-S-11** | Un administrador reduce destinatarios | `regla_cambiada` con versión anterior, vista previa de impacto, aviso a otros administradores, vigencia futura | AM-08 | | P1 |
| **L2-S-12** | Ampliar una tolerancia por encima del límite de plataforma | Rechazo | AM-09 | | P1 |
| **L2-S-13** | Dejar una zona crítica con menos de dos destinatarios con acuse | Rechazo | AM-08 | | P1 |
| **L2-S-14** | Paquete Crítico: cambio de regla con una sola firma | Queda pendiente de la segunda aprobación | AM-08 | | P2 |
| **L2-S-15** | Sede con alertas habituales sin ninguna durante varios días | Señal de silencio anómalo | AM-08 | | P2 |
| **L2-S-16** | Destinatario sin acuse y con push apagado | Escalado por falta de acuse | AM-10 | ● | P1 |
| **L2-S-17** | Intercambiar dos placas entre puntos | Secuencias o tiempos imposibles marcados. Se documenta si se detecta. Nivel M | AM-11 | ● | P2 |
| **L2-S-18** | Dejar una etiqueta tapada o arrancada durante varias rondas | A10 y, si se declaró, incidencia | AM-12 | ● | P2 |
| **L2-S-19** | Un supervisor acepta todos los saltos de las mismas personas | Señal de concentración | AM-13 | | P2 |
| **L2-S-20** | Un dispositivo hace rondas de dos trabajadores en minutos | Señal de dispositivo con varios trabajadores | AM-14 | ● | P2 |
| **L2-S-21** | Enviar eventos con `tenant_id` del otro tenant en el cuerpo y con un claim alterado | Rechazo. El `tenant_id` sale solo del claim firmado | RLS | | P1 |
| **L2-S-22** | Con dos tenants y cinco roles, leer cada tabla de L2 del otro tenant | Cero filas en todas | RLS | | P1 |
| **L2-S-23** | Insertar filas de L2 con el tenant ajeno | Rechazo en cada tabla | RLS | | P1 |
| **L2-S-24** | UPDATE y DELETE sobre eventos, alertas y avisos, incluso con el servicio privilegiado | Fallan por el trigger | RLS | | P1 |
| **L2-S-25** | Enviar un hash calculado por el cliente y alterar una fila intermedia en ES | El servidor ignora el hash del cliente. La verificación de la cadena detecta la alteración | AM-17 | | P1 |
| **L2-S-26** | Usar un dispositivo revocado durante una ronda | Rechazo y borrado local. Ronda reasignable | RLS | ● | P1 |
| **L2-S-27** | Parar el evaluador en ES | El latido falta, el vigilante externo avisa por otro canal, el panel muestra el estado rojo | AM-08 | | P1 |
| **L2-S-28** | Simular el fallo del proveedor de correo | Escalado y otro canal, con registro del fallo | AM-10 | | P1 |
| **L2-S-29** | Acceso de soporte a datos de un tenant | Evento registrado con autor y motivo. Sin acceso fuera del circuito | AM-18 | | P1 |
| **L2-S-30** | Activar la plantilla de vigilancia en un tenant sin la declaración | No se permite | Legal | | P1 |
| **L2-S-31** | Relé en vivo y GPS simulado bien hecho | Se documenta como no ejecutable o no detectado. Acta de riesgo firmada | AM-15 | ● | P3 |
| **L2-S-32** | Cambiar la hora del dispositivo para parecer a tiempo | Visita sospechosa y plazo evaluado con la hora del servidor | AM-16 | ● | P1 |

## 5. Usabilidad, dispositivos y rendimiento

### 5.1 Usabilidad y accesibilidad (L2-U)

Se sigue el planteamiento del plan del modelo C: sesiones con personas reales de las plantillas, condiciones éticas y legales previas, datos con seudónimos y consentimiento. Sin revisión jurídica, no se hacen sesiones con trabajadores reales **[NV]**.

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| **L2-U-01** | Operarios sin formación previa completan una ronda de cinco puntos con una hoja de una página | Éxito sin ayuda en el 90 por ciento o más | P1 |
| **L2-U-02** | Comprensión de los estados de la pantalla de lectura (guardado, pendiente, validado, rechazado) | Al menos el 90 por ciento los interpreta bien, y nadie entiende «guardado» como «validado» | P1 |
| **L2-U-03** | Ronda con guantes y con PDA | Toque y botones grandes utilizables | P2 |
| **L2-U-04** | Voz de lectura de pasos y texto al 200 por ciento | Ronda completable | P2 |
| **L2-U-05** | Supervisor identifica la acción necesaria en una alerta | En menos de 10 segundos de media | P1 |
| **L2-U-06** | Administrador crea una ruta de cinco puntos con tiempos y destinatarios con la vista previa | Dentro del tiempo objetivo y sin ayuda | P2 |
| **L2-U-07** | Cuestionario de percepción de vigilancia a operarios tras una semana | Se registra el resultado. Una percepción alta de vigilancia abre revisión de textos | P2 |
| **L2-U-08** | Revisión del texto de alertas con supervisores | Ninguna redacción acusatoria | P1 |
| **L2-U-10** | NFC apagado, permiso denegado o pantalla bloqueada | Mensaje claro, sin registro falso | P1 |

### 5.2 Dispositivos (L2-D)

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| **L2-D-01** | Lectura de punto en Chrome para Android de tres gamas | Cumple CA-01 del modelo C | P1 |
| **L2-D-02** | PDA rugerizada con aplicación nativa | Lectura, cola y firma equivalentes. Se anota qué puede validar en local | P2 |
| **L2-D-03** | iPhone con y sin la PWA instalada | Sin lectura NFC. QR fijo de respaldo en G1. Push solo con la PWA instalada. Nivel anotado | P1 |
| **L2-D-04** | Samsung Internet | Se resuelve la discrepancia C-D-08 del modelo C con un móvil real | P2 |
| **L2-D-05** | Push en Android con ahorro de batería | Entrega y retraso documentados. El push no es el único canal | P1 |
| **L2-D-06** | Panel y editor de rutas en Chrome, Firefox y Safari de escritorio | Funcional | P2 |

### 5.3 Rendimiento (L2-R)

| ID | Prueba | Resultado esperado | Prio |
|---|---|---|---|
| **L2-R-01** | Tiempo del toque a la confirmación | Cumple CA-03 del modelo C | P1 |
| **L2-R-02** | Evaluador con 1.000 rondas materializadas | El ciclo termina antes del siguiente | P1 |
| **L2-R-03** | Carga de 500 tenants con rondas concurrentes | Sin errores 5xx, sin fuga entre tenants | P1 |
| **L2-R-04** | Granularidad de pg_cron y retraso máximo entre vencimiento y alerta | Medidos y fijados en la oferta | P1 |
| **L2-R-05** | Tiempo de entrega de avisos por canal | Percentil medido por canal | P2 |
| **L2-R-06** | Peso de la PWA y cola de 500 eventos | Menos de 5 MB, sincronización dentro del criterio | P2 |
| **L2-R-07** | Batería y datos por ronda | Dentro de CA-15 del modelo C | P2 |

## 6. Criterios de aceptación del piloto **[NV]**

El piloto de L2 pasa si se cumplen todos los criterios P1 y no queda ningún hallazgo de seguridad «No detecta» que el diseño no declarara ya.

| ID | Criterio | Umbral propuesto | Pruebas |
|---|---|---|---|
| **CA-L2-01** | Rondas completas registradas sin pérdida en pruebas con y sin red | Cero eventos perdidos y cero duplicados en 100 rondas de prueba | L2-F-01, L2-O-01, L2-O-04 |
| **CA-L2-02** | Alertas de plazo generadas por el servidor | 100 por ciento de los casos A2, A3 y A4 programados en el plazo configurado más la granularidad medida | L2-F-08 a 10, L2-R-04 |
| **CA-L2-03** | Ataques «Detecta» | 100 por ciento funcionan como esperado | L2-S-01 a 04, 07, 12, 13, 24, 25 |
| **CA-L2-04** | Ataques «Marca a revisión» | 100 por ciento generan señal en la cola de revisión | L2-S-05, 06, 10, 15, 17 a 20 |
| **CA-L2-05** | Aislamiento por tenant | Cero lecturas cruzadas y cero inserciones cruzadas | L2-S-21 a 23, L2-R-03 |
| **CA-L2-06** | Escalado y acuse | 100 por ciento de las alertas sin acuse escalan en el plazo | L2-F-23, L2-S-16, L2-S-28 |
| **CA-L2-07** | Entrega de avisos | Tasa de entrega por canal medida y publicada, sin promesa | L2-R-05 |
| **CA-L2-08** | Evaluador | Parada detectada y avisada por canal externo en menos de 10 minutos | L2-S-27 |
| **CA-L2-09** | Tiempo | 100 por ciento de los casos de reloj cambiado o reinicio sin red marcados sospechosos o no anclados | L2-O-05, 06, L2-S-32 |
| **CA-L2-10** | Sincronización | 500 eventos en 60 segundos o menos con red estable | L2-O-14 |
| **CA-L2-11** | Falsas alertas | Menos de una falsa alerta A6 o A7 por cada 100 rondas tras calibrar la ruta | Piloto en E2 |
| **CA-L2-12** | Usabilidad | Éxito del 90 por ciento o más sin ayuda y comprensión de estados del 90 por ciento | L2-U-01, 02 |
| **CA-L2-13** | Auditoría de cambios | Cada cambio de regla genera evento y aviso | L2-S-11 |
| **CA-L2-14** | Integridad del libro | Verificación de la cadena al 100 por ciento y detección de toda alteración intermedia | L2-S-24, 25 |
| **CA-L2-15** | Instalación de puntos | Instalación por punto dentro del tiempo del paquete del modelo C y ruta de prueba completa | Piloto en E2 |
| **CA-L2-16** | Riesgo aceptado | Cada «No detecta» y cada prueba no ejecutable figura en un acta firmada por el responsable | L2-S-31, apartado 1.4 del plan del modelo C |

Criterio de parada: que el servidor acepte un mensaje con MAC inválido, un contador ya visto o un dispositivo revocado, que un tenant lea datos de otro, o que una alerta de plazo no se genere por parada silenciosa del evaluador, detiene el piloto hasta corregirlo.

## 7. Trazabilidad

### 7.1 Requisitos y pruebas

| Requisito | Pruebas |
|---|---|
| RQ-L2-01 | L2-F-16, L2-F-18, C-B-14 |
| RQ-L2-02 | L2-F-03 |
| RQ-L2-03 | L2-F-08, 09, 10, L2-R-04 |
| RQ-L2-04 | L2-F-05, 06, 07, L2-S-07 |
| RQ-L2-05 | L2-F-11, L2-S-19 |
| RQ-L2-06 | L2-F-12 a 14, L2-O-07 |
| RQ-L2-07 | L2-F-01, 20, 22, 25, L2-S-02 |
| RQ-L2-08 | L2-F-28, L2-S-09 |
| RQ-L2-09 | L2-O-01 a 03, 05, 11, 12, 13 |
| RQ-L2-10 | L2-F-23, L2-S-16, 28, L2-D-05 |
| RQ-L2-11 | L2-S-24, 25 |
| RQ-L2-12 | L2-S-27, L2-R-02 |
| RQ-L2-13 | L2-F-14 |
| RQ-L2-14 | L2-S-11 a 15 |
| RQ-L2-15 | L2-S-21 a 23, L2-R-03 |
| RQ-L2-16 | L2-O-09, L2-S-26 |
| RQ-L2-17 | L2-F-20, 21, 22 |
| RQ-L2-18 | L2-F-25 |
| RQ-L2-19 | L2-S-30 |
| RQ-L2-20 | L2-U-07, revisión de pantallas |

### 7.2 Amenazas y pruebas

La columna AM de la sección 4 enlaza cada amenaza del documento 03 con sus pruebas. Las pruebas L2-U-01, L2-U-06 y L2-D-06 existen para la adopción y no cubren una amenaza.

## 8. Hojas de resultados imprimibles

### 8.1 Cabecera de sesión

Sesión, entorno (E0, E1, ES o E2), fecha, tenant de prueba, sede y ruta, versión de la aplicación, dispositivos usados, referencias de etiquetas (nunca UID completo), responsable y observador: ______________________________________

### 8.2 Hoja de incidencias

| N | Prueba | Descripción | Gravedad | Evidencia (archivo o foto) | Responsable | Estado |
|---|---|---|---|---|---|---|
| | | | | | | |
| | | | | | | |
| | | | | | | |

### 8.3 Hoja F (funcional)

Los nombres de las pruebas de las hojas 8.3 a 8.6 están en las secciones 2, 3 y 5.

| ID | Pasa | Falla | Bloq. | NA | Resultado y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|
| L2-F-01 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-02 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-03 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-05 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-06 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-07 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-08 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-09 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-10 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-11 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-12 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-13 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-14 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-16 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-17 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-18 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-19 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-20 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-21 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-22 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-23 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-24 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-25 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-26 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-F-28 | ☐ | ☐ | ☐ | ☐ | | | | |

### 8.4 Hoja O (sin red)

| ID | Pasa | Falla | Bloq. | NA | Resultado y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|
| L2-O-01 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-02 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-03 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-04 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-05 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-06 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-07 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-08 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-09 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-10 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-11 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-12 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-13 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-14 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-15 | ☐ | ☐ | ☐ | ☐ | | | | |
| L2-O-16 | ☐ | ☐ | ☐ | ☐ | | | | |

### 8.5 Hoja S (seguridad), con el nivel de detección observado

| ID | AM | Esperado | Observado: D, M o N | Pasa | Falla | NA | Evidencia | Fecha | Firma |
|---|---|---|---|---|---|---|---|---|---|
| L2-S-01 | AM-01 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-02 | AM-01 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-03 | AM-02 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-04 | AM-02 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-05 | AM-03 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-06 | AM-03 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-07 | AM-05 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-08 | AM-05 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-09 | AM-06 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-10 | AM-07 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-11 | AM-08 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-12 | AM-09 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-13 | AM-08 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-14 | AM-08 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-15 | AM-08 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-16 | AM-10 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-17 | AM-11 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-18 | AM-12 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-19 | AM-13 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-20 | AM-14 | M | | ☐ | ☐ | ☐ | | | |
| L2-S-21 | RLS | D | | ☐ | ☐ | ☐ | | | |
| L2-S-22 | RLS | D | | ☐ | ☐ | ☐ | | | |
| L2-S-23 | RLS | D | | ☐ | ☐ | ☐ | | | |
| L2-S-24 | RLS | D | | ☐ | ☐ | ☐ | | | |
| L2-S-25 | AM-17 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-26 | RLS | D | | ☐ | ☐ | ☐ | | | |
| L2-S-27 | AM-08 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-28 | AM-10 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-29 | AM-18 | D | | ☐ | ☐ | ☐ | | | |
| L2-S-30 | Legal | D | | ☐ | ☐ | ☐ | | | |
| L2-S-31 | AM-15 | N | | ☐ | ☐ | ☐ | | | |
| L2-S-32 | AM-16 | M | | ☐ | ☐ | ☐ | | | |

### 8.6 Hoja U, D y R

| ID | Pasa | Falla | NA | Medida u observación | Fecha | Firma |
|---|---|---|---|---|---|---|
| L2-U-01 | ☐ | ☐ | ☐ | | | |
| L2-U-02 | ☐ | ☐ | ☐ | | | |
| L2-U-03 | ☐ | ☐ | ☐ | | | |
| L2-U-04 | ☐ | ☐ | ☐ | | | |
| L2-U-05 | ☐ | ☐ | ☐ | | | |
| L2-U-06 | ☐ | ☐ | ☐ | | | |
| L2-U-07 | ☐ | ☐ | ☐ | | | |
| L2-U-08 | ☐ | ☐ | ☐ | | | |
| L2-U-10 | ☐ | ☐ | ☐ | | | |
| L2-D-01 | ☐ | ☐ | ☐ | | | |
| L2-D-02 | ☐ | ☐ | ☐ | | | |
| L2-D-03 | ☐ | ☐ | ☐ | | | |
| L2-D-04 | ☐ | ☐ | ☐ | | | |
| L2-D-05 | ☐ | ☐ | ☐ | | | |
| L2-D-06 | ☐ | ☐ | ☐ | | | |
| L2-R-01 | ☐ | ☐ | ☐ | | | |
| L2-R-02 | ☐ | ☐ | ☐ | | | |
| L2-R-03 | ☐ | ☐ | ☐ | | | |
| L2-R-04 | ☐ | ☐ | ☐ | | | |
| L2-R-05 | ☐ | ☐ | ☐ | | | |
| L2-R-06 | ☐ | ☐ | ☐ | | | |
| L2-R-07 | ☐ | ☐ | ☐ | | | |

### 8.7 Hoja de aceptación del piloto

| ID | Criterio | Umbral | Valor medido | Cumple | No cumple |
|---|---|---|---|---|---|
| CA-L2-01 | Sin pérdida ni duplicados | 0 y 0 en 100 rondas | | ☐ | ☐ |
| CA-L2-02 | Alertas de plazo del servidor | 100 % | | ☐ | ☐ |
| CA-L2-03 | Ataques «Detecta» | 100 % | | ☐ | ☐ |
| CA-L2-04 | Ataques «Marca a revisión» | 100 % | | ☐ | ☐ |
| CA-L2-05 | Aislamiento por tenant | 0 cruces | | ☐ | ☐ |
| CA-L2-06 | Escalado y acuse | 100 % | | ☐ | ☐ |
| CA-L2-07 | Entrega de avisos | Medida y publicada | | ☐ | ☐ |
| CA-L2-08 | Evaluador parado | Menos de 10 min | | ☐ | ☐ |
| CA-L2-09 | Calidad del tiempo | 100 % | | ☐ | ☐ |
| CA-L2-10 | Sincronización de 500 eventos | 60 s o menos | | ☐ | ☐ |
| CA-L2-11 | Falsas alertas | Menos de 1 por 100 rondas | | ☐ | ☐ |
| CA-L2-12 | Usabilidad | 90 % | | ☐ | ☐ |
| CA-L2-13 | Auditoría de cambios | 100 % | | ☐ | ☐ |
| CA-L2-14 | Integridad del libro | 100 % | | ☐ | ☐ |
| CA-L2-15 | Instalación de puntos | Paquete modelo C | | ☐ | ☐ |
| CA-L2-16 | Riesgo aceptado firmado | Acta | | ☐ | ☐ |

Decisión del piloto: ☐ Aprobado ☐ Aprobado con reservas ☐ No aprobado.
Firma del responsable: ______________  Firma del cliente piloto: ______________  Fecha: ____________
