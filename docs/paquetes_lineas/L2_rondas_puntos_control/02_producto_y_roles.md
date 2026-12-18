# L2 Rondas y puntos de control: producto, flujos por rol y reglas

Versión 0.2, 24 de noviembre de 2026. Marcas **[V]**, **[R]** y **[NV]** según CLAUDE.md. Todos los valores numéricos de configuración son valores de partida **[NV]**.

## 1. Conceptos

Un **punto de control** es un lugar físico con una etiqueta NFC asociada, dentro de una sede y de una zona. Una **ruta** es una lista ordenada de puntos, con reglas de orden, de tiempo y de evidencia. Una **plantilla de ronda** liga una ruta a un horario: días de la semana, ventanas de inicio y fin, tolerancias y destinatarios de alertas. El servidor materializa de la plantilla una **ronda programada** por cada ocurrencia, con las reglas que regían en ese momento. Cuando un trabajador la empieza se crea una **ejecución**, que genera **visitas a punto**, saltos justificados, pausas e incidencias. Cada una de estas acciones es un evento del libro. Las **alertas** las genera el servidor, no el móvil.

## 2. Ciclo de vida de una ronda

```
programada → abierta (ventana activa) → en curso ⇄ pausada → cerrada
                    ↓                        ↓
              no iniciada              abandonada
```

La ronda programada nace con estado «programada». Al llegar el inicio de la ventana pasa a «abierta» y el trabajador puede empezarla. Al tocar el primer punto, o al pulsar «Empezar ronda», pasa a «en curso». Un trabajador puede pausarla con un motivo y reanudarla. La ronda termina en uno de cuatro cierres: **completa** (todos los puntos obligatorios visitados dentro de las reglas), **completa con saltos** (algún punto saltado con justificación), **incompleta** (la ventana terminó con puntos obligatorios sin visitar ni justificar) y **abandonada** (el trabajador la dio por terminada antes de tiempo, con motivo, o la cancelaron). Si la ventana termina y nadie la empezó, el cierre es **no realizada**. Ningún cierre borra eventos. El cierre es un evento más y las correcciones posteriores son eventos nuevos con autor y motivo.

### 2.1 Reglas de tiempo

Cada ruta admite estas reglas, todas opcionales y configurables por punto o por ruta.

| Regla | Significado | Ejemplo de uso |
|---|---|---|
| Ventana de inicio | Intervalo en el que debe empezar la ronda | Entre 22:00 y 22:30 |
| Duración máxima de la ronda | Tiempo total desde el primer punto al último | 45 minutos |
| Tiempo mínimo desde el punto anterior | Tiempo de desplazamiento por debajo del cual la visita es sospechosa | 90 segundos entre planta 1 y planta 2 |
| Tiempo máximo desde el punto anterior | Por encima, parada prolongada | 10 minutos |
| Permanencia mínima en el punto | Tiempo entre el toque y la confirmación de la tarea del punto | 20 segundos para revisar un extintor |
| Orden | Estricto, flexible por grupos, o libre | Estricto en vigilancia, libre en limpieza |
| Obligatoriedad | Punto obligatorio u opcional | Cuartos técnicos obligatorios |
| Ventana por punto | Hora local entre la que el punto debe visitarse | Cierre de la cocina antes de las 23:00 |

La permanencia mínima tiene un alcance limitado que hay que decir con claridad. Una placa NFC prueba un contacto puntual con la etiqueta. No prueba que la persona se quedara. La permanencia mide tiempo entre el toque y la confirmación de la tarea. Es un freno al falseo en ráfaga y no una prueba de presencia continua **[NV]**.

### 2.2 Alertas, estados y quién las recibe

Las alertas las genera el evaluador del servidor con su reloj. Se clasifican en once tipos con dos severidades de partida, aviso y alerta, y una tercera, crítica, que el tenant puede asignar en zonas críticas.

| Código | Tipo | Cuándo se genera | Severidad de partida |
|---|---|---|---|
| A1 | Ronda por empezar | Opcional: pocos minutos antes de cerrar la ventana sin inicio | Aviso |
| A2 | Ronda no iniciada | Terminó la tolerancia de inicio sin evidencia recibida | Alerta |
| A3 | Ronda iniciada tarde | Empezó fuera de la ventana pero dentro de la tolerancia final | Aviso |
| A4 | Ronda incompleta | Terminó la ventana con puntos obligatorios pendientes | Alerta |
| A5 | Punto fuera de orden | Visita contraria al orden estricto | Aviso |
| A6 | Tiempo por debajo del mínimo | Visitas en ráfaga o sin tiempo de desplazamiento | Alerta, entra en cola de revisión |
| A7 | Tiempo por encima del máximo | Parada prolongada entre puntos | Aviso, o alerta en zonas críticas |
| A8 | Punto saltado con justificación | Revisión del supervisor | Aviso, entra en cola de revisión |
| A9 | Lectura rechazada | Mensaje inválido, contador repetido, etiqueta revocada o de otro tenant | Alerta |
| A10 | Etiqueta sin lecturas | Un punto activo sin lecturas durante varias rondas esperadas | Aviso, posible manipulación o daño |
| A11 | Incidencia declarada | El operario abre una incidencia, con o sin foto | Según la incidencia |

Dos señales adicionales no son alertas sobre el trabajador sino sobre el sistema: **sin señal del dispositivo** (el dispositivo no ha enviado datos durante la ronda, informativa) y **evaluador sin latido** (la plataforma dejó de evaluar, interna). Las alertas son registros de solo inserción con estados: abierta, entregada, reconocida, escalada, resuelta por evidencia tardía, cerrada con comentario y expirada. Una alerta nunca se borra. Cuando llega evidencia tardía por sincronización, la alerta pasa a «resuelta por evidencia tardía» y sigue visible con los dos instantes: el de la generación y el de la resolución.

El texto de A2 no acusa. Dice «no se ha recibido evidencia de inicio de la ronda de las 22:00», porque el servidor no puede distinguir entre un trabajador que no hizo la ronda y uno que la hizo sin red.

**Destinatarios y escalado.** Cada plantilla define una cadena de escalado por severidad. Una cadena típica es: nivel 1 supervisor de la sede, nivel 2 dispatcher, nivel 3 administrador o persona de guardia designada por el cliente. Cada nivel tiene un tiempo máximo de acuse. Si nadie reconoce la alerta en ese tiempo, pasa al siguiente. Los canales son notificación en la aplicación con tiempo real, Web Push, correo y, opcional por tenant, SMS solo para el escalado. Cada intento de aviso se registra con su estado: enviado, entregado si el proveedor lo informa, abierto o reconocido. El aviso por llamada telefónica automática no se ofrece **[NV]**.

**El riesgo de que una alerta no llegue.** Es el riesgo principal de la línea y la parte del diseño que más se detalla. Hay seis causas y seis contramedidas.

1. **El proveedor de correo o de push falla o retrasa.** Contramedida: dos canales como mínimo por severidad alta, registro de entrega y escalado por falta de acuse, que no depende de la entrega sino de la ausencia de respuesta.
2. **iPhone y Android recortan las notificaciones.** El modelo de presencia ya señala que en iPhone el push solo funciona con la PWA instalada y puede caducar, y que sin red el aviso no llega **[V parcial, MODELO_REPORTE_ACCESO_SEGURO.md sección 2.5]**. Contramedida: el push nunca es el único canal y ningún nivel de garantía depende de él.
3. **El destinatario tiene las notificaciones apagadas, o el receptor ha cambiado de puesto.** Contramedida: comprobación de destinatarios al guardar una regla, con prueba de entrega, y revisión periódica de que cada destinatario ha acusado alguna vez en 30 días **[NV]**.
4. **El evaluador de la plataforma se para.** Contramedida: el evaluador escribe un latido cada minuto. Un vigilante externo independiente del proveedor principal consulta el estado de ese latido y avisa a OpskrOn por otro canal si falta. El panel del tenant muestra «evaluación activa, última a las HH:MM» y se vuelve rojo si la edad supera un umbral. Los términos del servicio deben decir que se trata de un objetivo y no de una garantía **[NV]**.
5. **Silencio que parece normalidad.** Si no llega ninguna alerta, el administrador no sabe si todo fue bien o si el sistema falló. Contramedida: resumen de turno que se envía siempre, con rondas evaluadas, alertas generadas, avisos entregados y acusados. Un resumen que no llega es en sí mismo una señal.
6. **Alguien reduce los destinatarios o amplía las tolerancias.** Es un ataque interno y se trata en el documento 03: versionado, vista previa del impacto, notificación a otros administradores y, en el paquete Crítico, doble aprobación.

Aun con estas contramedidas el producto no promete entrega. La redacción de oferta, de ayuda en pantalla y de términos debe decir que L2 es un apoyo al control y que no sustituye a un servicio de respuesta.

## 3. Flujos por rol

### 3.1 Operario

**Qué necesita.** Saber qué ronda le toca y cuándo, recorrerla con el menor número de toques, no sentirse vigilado y no perder trabajo cuando falle la red.

**Dispositivos.** Móvil Android con Chrome, personal o de empresa, o PDA rugerizada. Con iPhone solo hay lectura por QR fijo de respaldo (G1), porque el navegador de iPhone no lee NFC, una limitación del cliente web que un contenedor nativo resolvería **[R, paquete modelo C: que Web NFC solo funcione en Chrome para Android baja de V a R hasta releer MDN y caniuse]**. La alternativa para quien no quiere usar su móvil personal es el móvil o la PDA de empresa o el móvil del supervisor.

**Flujo normal.**
1. Entrada a la sede con el toque de entrada de L1, si el tenant exige jornada abierta.
2. En «Mis rondas» ve la ronda abierta con su hora límite y el número de puntos.
3. Pulsa «Empezar» o toca el primer punto. La aplicación muestra el punto siguiente, con nombre, zona y una indicación breve del lugar.
4. Toca la placa. Si la lectura es válida, la aplicación vibra y muestra el estado. Si el punto pide tarea, se abre la lista de comprobación, la foto o la lectura numérica.
5. Repite hasta terminar. El cierre muestra el resumen con puntos visitados, saltos y estado de sincronización.

**Flujos alternativos.** Saltar un punto con motivo de una lista configurada. Pausar con motivo y reanudar. Pedir relevo a otro trabajador. Declarar una incidencia con foto en cualquier momento. Hacer la ronda sin red.

**Pantallas.**

| Pantalla | Contenido | Estados |
|---|---|---|
| O1 Mis rondas | Lista del día con hora, sede, ruta, número de puntos y tiempo restante | Programada, abierta ahora, en curso, pausada, vencida, completada, pendiente de validar |
| O2 Ronda en curso | Progreso, siguiente punto con indicación, tiempo transcurrido y límite, botones de saltar, pausar e incidencia, indicador de red | Con red, sin red guardando, N eventos pendientes, error de sincronización |
| O3 Lectura de punto | Instrucción «acerque el móvil a la placa», resultado de la lectura | Esperando toque, leyendo, guardado en el dispositivo, validado, rechazado con motivo, fuera de orden, fuera de ventana, NFC apagado o sin permiso |
| O4 Tarea del punto | Lista de comprobación, foto, lectura numérica, nota. Botones grandes y lectura en voz alta de pasos | Pendiente, completada, bloqueada por foto obligatoria |
| O5 Saltar punto | Motivo de la lista del tenant, texto libre opcional, foto opcional | Motivo obligatorio, advertencia de que se revisará |
| O6 Pausa y relevo | Motivo, tiempo máximo de pausa, aviso al supervisor, relevo a otro trabajador | Pausada, relevo propuesto, relevo aceptado |
| O7 Incidencia | Tipo, descripción, foto, ubicación del punto | Borrador local, enviada, convertida en orden de L3 |
| O8 Cierre de ronda | Resumen y comparación con lo planificado | Completa, con saltos, incompleta, pendiente de validar |
| O9 Estado de sincronización | Cola local, último envío, almacenamiento persistente | Sin pendientes, N pendientes, almacenamiento no persistente, aviso de no borrar datos del sitio |

**Sin red.** La aplicación descarga al empezar el día las rondas, los puntos (códigos, nombres, orden, reglas, formularios) y la política vigente. No descarga claves de etiquetas, porque no están en el móvil. Sin red, un toque queda guardado en la cola cifrada con el mensaje de la etiqueta, la hora del dispositivo, el contador monótono, el identificador de arranque y la firma del dispositivo. La pantalla dice «guardado en el dispositivo, pendiente de validar», nunca «validado». El orden y los tiempos se comprueban en el móvil solo como guía visual, y el servidor repite la comprobación al sincronizar. Las consecuencias de reiniciar el móvil sin red o de borrar los datos del sitio son las del plan de pruebas del modelo C, pruebas C-O-08 y C-O-13.

**Respeto al trabajador.** Sin ranking entre personas: los tiempos por punto son datos de la ronda para el operario y el supervisor, y el texto informativo explica qué se registra.

### 3.2 Supervisor

**Qué necesita.** Saber qué rondas van bien, atender las que no, decidir sobre los saltos y mantener a su cuadrilla.

**Pantallas.**

| Pantalla | Contenido | Estados |
|---|---|---|
| S1 Rondas en vivo | Tablero de sedes con rondas abiertas, en curso, tardías y completadas. Calidad del tiempo y de la lectura por ronda | Actualizado, datos con retraso, evaluador sin latido |
| S2 Alertas | Lista priorizada con tipo, sede, ronda, hora, estado y acciones: reconocer, comentar, escalar, cerrar | Abierta, reconocida, escalada, resuelta por evidencia tardía, cerrada |
| S3 Revisión | Cola de saltos y de lecturas de baja confianza con motivo, foto y confianza | Pendiente, aceptada, rechazada con comentario |
| S4 Detalle de ronda | Línea de tiempo de eventos con hora, nivel de garantía, calidad del tiempo y motivo de cada alerta | Con enlaces a evidencia y a correcciones |
| S5 Prórroga y cancelación | Ampliar una ventana o cancelar una ronda con motivo obligatorio | Pendiente de aprobación si el tenant exige segunda firma |
| S6 Puente de cuadrilla | Recolección de eventos de operarios sin red por Bluetooth o NFC local, modelo G | Disponible según el modelo de dispositivo, nivel G3 **[NV]** |

### 3.3 Dispatcher o call center

Cubre rondas no atendidas, reasigna y es habitualmente el nivel 2 de escalado. Pantallas: D1 cobertura de rondas del día por sede con huecos, D2 reasignación de una ronda a otro trabajador disponible con aviso y aceptación, D3 cola de alertas escaladas con teléfono y estado de contacto. El dispatcher no modifica reglas. Si el tenant lo permite, solo reasigna dentro de los trabajadores con acceso a esa sede.

### 3.4 Administrador del tenant

Configura rutas, reglas y destinatarios, y gestiona etiquetas.

| Pantalla | Contenido |
|---|---|
| A1 Rutas y puntos | Editor con croquis de la sede, puntos arrastrables, orden, tiempos y evidencia por punto. Importación masiva desde hoja de cálculo |
| A2 Plantillas y versiones | Plantillas estándar de OpskrOn, sus modificaciones del tenant, historial de versiones y vista previa del impacto antes de guardar. Vigencia futura, sin efecto retroactivo |
| A3 Destinatarios y escalado | Cadena por severidad, canales, tiempos de acuse y prueba de entrega |
| A4 Etiquetas | Inventario por sede: estado, última lectura, contador visto, precinto, repuestos, historial de sustituciones |
| A5 Informes de ronda | Informe por periodo, ruta o sede, con nivel de garantía y huella. Exportación para el cliente final |
| A6 Auditoría de cambios | Quién cambió qué regla, destinatario o ruta, cuándo, con la versión anterior |
| A7 Catálogos | Motivos de salto, tipos de incidencia, vocabulario del sector |

### 3.5 Superadministrador de plataforma

Opera el servicio. Pantallas: P1 estado del evaluador, cola de avisos, latidos y retrasos por tenant. P2 plantillas estándar de plataforma, versiones y límites duros. P3 flags de L2 por tenant, incluida la activación de la plantilla de vigilancia, que exige la declaración descrita en el documento 06. P4 revocación de etiquetas y dispositivos. P5 soporte registrado: cualquier acceso a datos de un tenant deja un evento en el libro. El superadministrador no tiene acceso a datos de negocio fuera de ese circuito.

## 4. Reglas configurables en tres niveles

Las reglas son datos versionados y no código, con tres niveles: **plataforma**, **tenant** y **centro**.

| Nivel | Qué fija | Quién lo cambia |
|---|---|---|
| Plataforma | Límites duros, plantillas estándar, tipos de alerta y severidades mínimas, catálogos base | OpskrOn |
| Tenant | Modificaciones de las plantillas dentro de los límites, catálogos de motivos, destinatarios, cadena de escalado, texto informativo | Administrador del tenant |
| Centro | Rutas y puntos concretos, horarios, excepciones, destinatarios locales | Administrador del tenant o supervisor con permiso delegado |

Un nivel inferior puede endurecer lo que el superior fija y solo puede relajarlo hasta el límite del nivel superior. Los límites duros de plataforma incluyen, por ejemplo, un máximo de tolerancia de inicio, un mínimo de destinatarios con acuse en zonas críticas y la imposibilidad de desactivar la generación de A9 y A10 **[NV, a calibrar]**. Cada cambio crea una versión nueva con autor, vigencia futura y comentario. Las rondas programadas guardan el identificador de la versión que rigió cuando se materializaron, de modo que una ronda pasada se evalúa con las reglas de su fecha. Antes de guardar, el administrador ve una vista previa de impacto: cuántas rondas, sedes y destinatarios cambian, y cuántas alertas se habrían generado con los datos de los últimos 30 días **[NV]**. Cada cambio en destinatarios, tolerancias o plantillas genera un evento de auditoría y un aviso a los demás administradores.

### 4.1 Plantillas estándar de partida

Las plantillas estándar son versionadas y las mantiene OpskrOn. Cada una lleva un número de versión, una fecha de vigencia y un registro de cambios. Todos los valores son de partida **[NV]**.

| Plantilla | Uso | Orden | Tiempos | Evidencia | Alertas |
|---|---|---|---|---|---|
| P-L2-01 Inspección de limpieza por zonas | Limpieza, conserjería | Libre | Ventana amplia, sin mínimos estrictos | Toque, foto opcional | A2, A4 al final del turno, resumen diario |
| P-L2-02 Ronda de vigilancia nocturna | Solo tenants con la declaración de empresa de seguridad privada autorizada | Estricto | Mínimos y máximos entre puntos, duración máxima | Toque, foto opcional, incidencia | A2 a A11 con escalado y acuse |
| P-L2-03 Mantenimiento preventivo con lista | Mantenimiento, activos | Flexible | Permanencia mínima por punto | Toque, lista de comprobación, lectura numérica | A4, A11, apertura de orden L3 |
| P-L2-04 Cierre de instalaciones | Hostelería, comercios | Flexible por grupos | Hora límite del último punto | Toque, foto de cierre | A2, A4 con aviso a la gerencia |
| P-L2-05 Verificación de zona crítica | Zonas que exigen G5 | Estricto | Mínimos y máximos, permanencia | Toque, ancla local o corroboración externa, doble aprobación de cambios | Todas, con escalado y segunda confirmación |

## 5. Modelos de captura y nivel de garantía

| Modelo | Uso en L2 | Nivel | Observación |
|---|---|---|---|
| A QR fijo | Respaldo para iPhone o puntos sin placa | G1 | Se puede fotografiar y reenviar. La regla de tiempo entre puntos y las reglas de anomalía compensan en parte. No se acepta en la plantilla P-L2-05 |
| B QR que cambia | Punto con pantalla, por ejemplo la tableta de un puesto | G3 | Solo para puntos con pantalla. No aplica en recorridos exteriores |
| C Placa NFC y móvil | Punto de control principal | G4 en Android | Nivel de la placa con SDM. En iPhone no hay lectura |
| D Terminal fijo con tarjeta | Inicio y cierre de ronda en un puesto fijo, con tarjeta personal | G4 | Útil para vigilancia con relevo en una garita |
| E Ancla local | Zonas críticas con red local sin internet | G5 | Aplazada según el catálogo. Co firma por la red local |
| F Señales independientes | Corroborar rondas con una fuente que no controla el trabajador, por ejemplo un armario de llaves o un desarmado de alarma | Suma al nivel | Aplazada. Con minimización y revisión jurídica |
| G Puente de cuadrilla | El supervisor recoge eventos de operarios sin cobertura | G3 | Los eventos llegan con la firma del dispositivo del operario y la del supervisor |
| H PDA rugerizada | Vigilancia, guantes, exterior | G4 | Lectura NFC nativa y modo kiosco. Permite validaciones locales más ricas con elemento seguro, a evaluar **[NV]** |

El nivel registrado es el de la lectura efectiva. Una ronda mixta informa el nivel por punto y el mínimo de la ronda. Una lectura de nivel inferior al exigido se acepta, se marca y se muestra en el informe, según el principio de registrar y marcar antes que bloquear.

## 6. Combinaciones con otras líneas

**Con L1, presencia y jornada.** Por defecto una ronda requiere una jornada abierta en la sede. Si no la hay, la visita se registra con la marca «sin jornada abierta» y no se bloquea. El tiempo de la ronda forma parte de la jornada y no se registra otra entrada. Las placas de ronda y las de entrada y salida son tipos distintos de etiqueta en el inventario, de modo que tocar una placa de punto no abre ni cierra la jornada.

**Con L3, órdenes y mantenimiento.** Un punto puede ligarse a un activo y a una lista de comprobación. Un resultado fuera de rango o una incidencia abre una orden de trabajo en L3 con el activo, la foto y el punto de origen. La ronda de mantenimiento preventivo de P-L2-03 es la forma de L2 de ejecutar un plan preventivo de L3.

**Con L4, turnos y cuadrantes.** El cuadrante es una fuente opcional del responsable de cada ronda. Una ronda sin cuadrante se asigna a un rol o a un grupo de la sede, y el primero que la empieza la reclama. L2 no depende de L4 para funcionar.

**Con L6.** L2 no incluye la lógica de trabajador solitario. Una ronda nocturna en solitario no cambia esa decisión: la alerta de ronda tardía no es un aviso de seguridad personal y el producto no debe presentarse así.

## 7. Casos

**Simple. Limpieza de oficinas, 12 centros pequeños** (caso X1, SIMPLE). Ruta de tres zonas por centro, orden libre, sin mínimos, una placa por zona y una de repuesto. Alertas A2 y A4 al supervisor por correo y aplicación, con resumen diario. Paquete Reforzado en Android y QR fijo para iPhone. Es la configuración con menos código nuevo y valida L2 en el primer segmento.

**Complejo. Empresa de seguridad privada con rondas en 25 sedes** (caso X3, COMPLEJA alta). Rondas nocturnas con orden estricto, mínimos y máximos, subcontratación de un nivel y cliente final que exige ver a la subcontrata. Requiere L1, L2 y L4 con G4, PDA en las sedes mayores, escalado con acuse a tres niveles y vigilante externo del evaluador. Es el caso en el que la frontera con la Ley 5/2014 pesa más: el tenant debe ser una empresa de seguridad privada autorizada y declararlo, y OpskrOn no atiende sus alertas (documento 06).

**Combinado. Polígono con limpieza, vigilancia y mantenimiento** (K2). Tres empresas en un mismo recinto, cada una con sus rutas. Placas IP68 en puntos exteriores con geocerca como apoyo sin red. Tres tenants federados o uno con tres empresas, decisión del cliente. La ronda de vigilancia no se vende como servicio de seguridad certificado.

