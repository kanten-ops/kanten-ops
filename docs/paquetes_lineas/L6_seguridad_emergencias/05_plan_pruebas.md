# L6: plan de pruebas

Versión 0.1, 21 de noviembre de 2026. Autor: ingeniería de pruebas, calidad y seguridad. Estado: propuesta pendiente de aprobación. Nada de lo que aquí se prueba está implementado, de modo que los resultados esperados describen el diseño de `02_producto_y_roles.md` y `03_datos_y_seguridad.md`. Todos los umbrales llevan **NV**: son propuestas que se afinan con la medición de línea base, pero la puerta de activación exige que estén fijados por escrito antes del piloto.

Impresión: A4 vertical para las secciones 1 a 7 y A4 horizontal para las hojas de la sección 8.

## 1. Convenciones

Identificador `L6-<bloque>-<número>`. Bloques: **F** funcional, **O** sin red, cobertura y entrega medida, **S** seguridad y abuso, **U** usabilidad y accesibilidad, **D** dispositivos, **R** rendimiento y resiliencia. Requisitos `L6-RQ-nn` (en `03`), modos de fallo `FM-nn` y amenazas `AM-nn`. Cada prueba tiene resultado Apto, No apto o No ejecutada, con evidencia (captura, registro del servidor, registro del dispositivo, foto) y firma.

**Principio del plan.** Una prueba de L6 se da por buena solo con evidencia de los dos extremos: el registro del servidor y la observación en el dispositivo del responsable o del trabajador. Un «enviado» del servidor sin observación en el receptor no cuenta como entrega.

## 2. Método de medición de entrega

**Dispositivos de referencia.** Un conjunto fijo de teléfonos de prueba que hacen de trabajador y de responsable, con registro propio y reloj sincronizado con la misma fuente de hora que el servidor. Se mide la desviación de cada reloj al inicio y al final de cada sesión de medidas y se corrige en el análisis.

**Instantes medidos.**

* `t0`: hora del servidor en que la alerta pasa a «abierta».
* `t_env`: hora en que el servidor entrega la petición al proveedor del canal.
* `t_rec`: hora en que el dispositivo del responsable muestra la notificación, recibe el SMS o suena la llamada (observada en el dispositivo, con registro o grabación de pantalla).
* `t_acu`: hora del acuse. `t_asu`: hora de asunción.
* Para vencimientos: `t_venc` (plazo del servidor) y `t0` (el motor abre la alerta).

**Perfiles de cobertura.** Se reproducen tanto con acondicionamiento de red como con lugares reales, porque un simulador no reproduce la radio.

| Perfil | Descripción | Cómo se obtiene |
|---|---|---|
| C0 | Buena cobertura y datos estables | Referencia |
| C1 | Cobertura mala continua: una barra, pérdida alta y latencia alta | Sótano o nave real con señal medida y acondicionador de red en pruebas de laboratorio |
| C2 | Intermitente: cortes de 30 segundos a varios minutos | Acondicionador con cortes programados y recorridos reales por zonas límite |
| C3 | Sin red hasta que se restablece | Bolsa de Faraday o modo avión controlado, con recuperación programada |
| C4 | Wifi conectado sin salida a internet | Punto de acceso sin salida |
| C5 | Dispositivo con ahorro de batería, «no molestar» y pantalla bloqueada | Ajustes del sistema, sin tocar el móvil durante la prueba |
| C6 | Receptor con mala cobertura y trabajador con buena | Invierte el perfil para la entrega al responsable |

**Tamaño de muestra.** La regla de tres permite afirmar que, si no hay fallos en *n* intentos independientes, la tasa de fallo es inferior a 3/*n* con un 95 % de confianza. Con 300 alertas sin fallo, la tasa es inferior al 1 %. Por eso el criterio de entrega usa 300 alertas por perfil y no 20. Con menos intentos la afirmación sería débil. Las campañas de 300 alertas se ejecutan de forma automatizada con dispositivos de referencia y se reparten entre canales, momentos del día y dos operadores como mínimo **[NV]**.

## 3. Criterios de aceptación globales (propuestos, NV)

| Id | Criterio |
|---|---|
| CA-L6-01 | **Ninguna alerta real perdida.** Cada alerta de la campaña llega a asunción o, si el responsable de prueba no actúa, llega a «alerta sin atender» con al menos dos canales intentados y visible. Se exige 0 fallos en 300 alertas por perfil C0, C1, C2 y C6 |
| CA-L6-02 | **Ningún fallo silencioso.** Todo fallo inducido (canal caído, contacto caducado, motor parado, permisos revocados) produce un estado visible para el trabajador o el responsable y un evento en el libro en menos de 60 segundos **[NV]**. 0 excepciones |
| CA-L6-03 | **Vencimiento.** El motor abre la alerta en un máximo de 60 segundos tras `t_venc` en el percentil 99 y registra el máximo observado **[NV]**. Cualquier vencimiento no tratado es un fallo bloqueante |
| CA-L6-04 | **Latencia de entrega medida.** Se publican percentil 50, 95 y máximo de `t0` a `t_rec` por canal y perfil. Los umbrales de aceptación se fijan tras la línea base. Propuesta inicial: percentil 95 de push y de SMS por debajo de 30 segundos en C0 y de 120 segundos en C1 **[NV]**. Estos valores se publican como objetivos medidos y nunca como garantía |
| CA-L6-05 | **SOS sin red.** El 100 % de las pruebas muestra «NO ENVIADO» en menos de 3 segundos **[NV]**, con las tres alternativas manuales visibles, y el 100 % de los SOS en cola llega al servidor en menos de 30 segundos tras recuperar red **[NV]** |
| CA-L6-06 | **Aislamiento.** 0 fugas en las pruebas L6-S-01 a L6-S-09 y en las automáticas de cada migración |
| CA-L6-07 | **Cadena.** La verificación de hashes de las sesiones de la campaña da 0 discrepancias |
| CA-L6-08 | **Comprensión.** El 100 % de los participantes de la prueba U sabe explicar qué hacer si aparece «NO ENVIADO» y nombra al menos dos cosas que L6 no hace **[NV]** |
| CA-L6-09 | **Resiliencia.** La caída simulada de un proveedor de SMS o de voz conmuta al respaldo y el criterio CA-L6-01 se mantiene durante la caída |
| CA-L6-10 | **Piloto.** Todos los simulacros del piloto alcanzan asunción dentro del plazo de la política y todos los incidentes de entrega se detectan antes de que los comunique el cliente |

## 4. Bloque F: funcional

| Id | Prueba | Procedimiento resumido | Resultado esperado | Refs |
|---|---|---|---|---|
| L6-F-01 | Comprobación previa bloquea | Iniciar sesión provocando una a una: sin red, batería baja, permiso de notificaciones revocado, sonido silenciado, dispositivo revocado, hora desviada, cadena inválida, canario caducado | Cada fallo bloquea el inicio con motivo visible y acción. Sin carencias, permite continuar | RQ-09, FM-03 |
| L6-F-02 | Vencimiento sin confirmación | Abrir sesión corta y no confirmar | Preaviso en el móvil. Alerta abierta por el servidor tras el vencimiento. Inicia el escalado | RQ-05, FM-02 |
| L6-F-03 | Confirmación prorroga | Confirmar en el preaviso y en un check in | El vencimiento se mueve. No hay alerta. Evento de check in en el libro | RQ-05 |
| L6-F-04 | Tolerancia de check in | Perder un check in dentro de la tolerancia y otro fuera | Dentro: sin alerta. Fuera: alerta | RQ-05 |
| L6-F-05 | SOS y cancelación | Pulsación sostenida, cuenta atrás, cancelar a los 5 s y no cancelar | Cancelado: queda registrado y sin alerta. No cancelado: alerta de prioridad máxima | FM-04, AM-01 |
| L6-F-06 | Acuse y asunción | Acusar sin asumir y asumir | Acuse sin asunción reanuda el escalado tras el plazo. La asunción detiene la cadena | FM-20 |
| L6-F-07 | Escalado completo | No responder en pasos 1, 2 y 3 | Pasa de paso a paso con canales en paralelo y llega a «alerta sin atender» con repetición | RQ-06 |
| L6-F-08 | Cierre | Cerrar como falsa alarma y como incidencia. Cerrar la sesión con una alerta abierta | La alerta se cierra con resultado. La sesión cerrada no cierra la alerta | RQ-12 |
| L6-F-09 | Validación de política | Intentar publicar cadena con un solo canal, con un solo responsable y con contactos sin verificar | No se publica en ningún caso, con motivo | RQ-06, FM-19, FM-21 |
| L6-F-10 | Aceptación de sitio | En la sede real del cliente: sesión completa de inactividad con dispositivo, cobertura y cadena reales | Todo el flujo en tiempos esperados, con hoja firmada | Puesta en marcha |
| L6-F-11 | Código de coacción | Cancelar con el PIN de coacción | Parece cancelarse en el móvil. La alerta continúa y se marca | AM-10 |
| L6-F-12 | Revocación en sesión | Revocar el dispositivo durante una sesión | Alerta «dispositivo revocado durante sesión» | FM-24, FM-05 |
| L6-F-13 | Flag apagado | Intentar abrir sesión con L6 apagada y con puerta sin cerrar | La API lo rechaza. La interfaz no muestra mandos | RQ-01 |

## 5. Bloque O: sin red, cobertura y entrega medida

Es el bloque más importante. Cada prueba se registra en la hoja 8.3.

| Id | Prueba | Procedimiento resumido | Resultado esperado | Refs |
|---|---|---|---|---|
| L6-O-01 | Inicio sin red | Pulsar «Empezar» en C3 | No se abre sesión. Mensaje de aviso al responsable por otro medio | RQ-08, FM-06 |
| L6-O-02 | Pérdida de red en sesión | Abrir sesión en C0, pasar a C3 hasta pasado el vencimiento | El servidor abre alerta con el plazo. La app muestra banda roja | RQ-05 |
| L6-O-03 | Confirmación en cola | Perder red, confirmar localmente, recuperar antes y después del vencimiento | Antes: prorroga. Después: alerta ya abierta, que no se cierra sola y queda con evento de llegada tardía | FM-07 |
| L6-O-04 | Ventana sin cobertura declarada | Declarar la ventana y entrar en C3 | La alerta se abre tras el margen ampliado y con etiqueta «ventana declarada» | Producto 7.3 |
| L6-O-05 | SOS sin red | Pulsar SOS en C3 | «NO ENVIADO» en menos de 3 s, cola local, tres alternativas manuales visibles, botón de SMS preparado funcional | CA-L6-05 |
| L6-O-06 | SOS en cola llega | Recuperar red tras O-05 | Llega en menos de 30 s, con antigüedad visible y prioridad máxima | CA-L6-05 |
| L6-O-07 | Entrega de push medida | 300 alertas con responsables en C0, C1, C2, C5 y C6. Reparto entre Android e iPhone instalado | Se mide `t0` a `t_rec`. Criterios CA-L6-01 y 04 | FM-14 |
| L6-O-08 | Entrega de SMS medida | 300 alertas por perfil con dos operadores como mínimo | Se mide recibo y recepción real. Los recibos del proveedor se contrastan con la recepción observada | FM-15 |
| L6-O-09 | Entrega de voz medida | 300 llamadas por perfil con respuesta por tecla, sin respuesta y con buzón | Solo cuenta el acuse con tecla. El buzón no cuenta como acuse y el escalado sigue | FM-16 |
| L6-O-10 | Wifi sin internet | Conectar a C4 e intentar iniciar y confirmar | La app detecta que no llega al servidor y trata el estado como sin red | FM-08 |
| L6-O-11 | Reintentos idempotentes | Provocar reintentos del cliente y del servidor | Una sola alerta por sesión. Sin envíos duplicados al responsable. Un solo cargo de consumo | RQ-03 |
| L6-O-12 | Sin red real en la zona del cliente | En sótano o zona sin cobertura del cliente, ensayar sesión, vencimiento y SOS | Comportamiento igual a O-02 y O-05 con la radio real. Resultado anotado por zona | P-06 |
| L6-O-13 | Ahorro de batería y optimizaciones del fabricante | Sesión de 8 horas con ahorro activo en tres modelos de móvil | El preaviso y los check in funcionan o el sistema muestra el estado degradado. Si no, el modelo se excluye de la lista de dispositivos admitidos | FM-02, FM-03 |
| L6-O-14 | Caída de un proveedor de SMS | Bloquear el proveedor principal durante una campaña | Conmutación al respaldo, `CA-L6-01` se mantiene y se registra el tiempo de conmutación | FM-17, CA-L6-09 |
| L6-O-15 | Caída del motor | Detener el barrido de vencimientos | El guardián externo avisa a administradores en el plazo configurado. Al reiniciar, los vencimientos pendientes se procesan con su antigüedad | FM-11 |
| L6-O-16 | Reloj del dispositivo desviado | Adelantar y retrasar el reloj del móvil | El servidor usa su hora. La comprobación previa advierte de la desviación | FM-12 |

## 6. Bloques S, U, D y R

### Bloque S: seguridad y abuso

| Id | Prueba | Resultado esperado | Refs |
|---|---|---|---|
| L6-S-01 | Lectura cruzada entre dos tenants de cada tabla de L6 | Cero filas ajenas | AM-12 |
| L6-S-02 | Inserción con `tenant_id` de otro tenant | Rechazada | RQ-02 |
| L6-S-03 | Manipulación del claim del JWT | Rechazada, sin efecto | RQ-02 |
| L6-S-04 | UPDATE y DELETE sobre `protection_event`, con y sin privilegios | Rechazados por permisos y por trigger | RQ-03 |
| L6-S-05 | Apertura de la alerta de otro tenant con un enlace firmado | Rechazada | AM-12 |
| L6-S-06 | Lectura de la posición sin ser responsable de la alerta | Rechazada y registrada | RQ-10, AM-04 |
| L6-S-07 | Dispositivo de un tenant con el claim de otro | Rechazado | AM-12 |
| L6-S-08 | Rol de soporte intenta leer eventos, posición y contactos | Rechazado | RQ-13, AM-14 |
| L6-S-09 | Verificación de la cadena de hashes tras restaurar una copia | 0 discrepancias | CA-L6-07 |
| L6-S-10 | Ráfaga de SOS desde un dispositivo | Las alertas se agregan sin descartar la primera, el responsable ve el contador | AM-01 |
| L6-S-11 | Admin intenta vaciar la cadena, dejar un solo responsable o apagar L6 con sesiones activas | No se publica o requiere segunda aprobación. Otro administrador es notificado | AM-02 |
| L6-S-12 | Enlace de acuse reenviado, caducado y usado dos veces | Caducado y segundo uso rechazados. Acuse desde dispositivo nuevo marcado | AM-06 |
| L6-S-13 | SOS repetido con `device_seq` antiguo o hora manipulada | Rechazado y anotado como anomalía | AM-11 |
| L6-S-14 | Firma de dispositivo revocado intenta confirmar | Rechazada | AM-05, FM-05 |
| L6-S-15 | Tope de SMS alcanzado durante una alerta real | La alerta se envía, el consumo excedido se marca y se avisa al admin | FM-22, RQ-15 |
| L6-S-16 | Cancelar con PIN incorrecto y con PIN de coacción | Incorrecto: no cancela. Coacción: ver L6-F-11 | AM-10 |
| L6-S-17 | Prueba de que el remitente y el enlace del SMS se pueden reconocer como propios | Remitente y dominio coinciden con los registrados | AM-08 |
| L6-S-18 | Revisión de exportaciones: ningún informe individual de falsas alarmas ni ranking | No existe esa vista | AM-13, RQ-16 |
| L6-S-19 | Pruebas de penetración (herramienta automática en ronda informativa y revisión manual) sobre L6 | Sin hallazgos críticos abiertos. La prueba externa es condición del paquete con SOS | RQ-01 |

### Bloque U: usabilidad y accesibilidad

Con trabajadores y responsables reales, con consentimiento informado, sin evaluar a las personas y sin grabar rostros. Las cifras de muestra se fijan con el cliente piloto **[NV]**.

| Id | Prueba | Resultado esperado |
|---|---|---|
| L6-U-01 | Lectura de los cuatro estados de protección por personas con deficiencia de color | Reconocen el estado sin ayuda del color |
| L6-U-02 | Preaviso en ambiente ruidoso, con guantes y con el móvil en un bolsillo o en una funda | Lo perciben y confirman, o se registra la combinación que falla |
| L6-U-03 | Pulsación sostenida del SOS con guantes y con manos sucias | Funciona o se ajusta la duración |
| L6-U-04 | Comprensión de «NO ENVIADO» | CA-L6-08 |
| L6-U-05 | Responsable de madrugada recibe una alerta simulada | Acusa y asume. Se mide el tiempo y se anotan dudas |
| L6-U-06 | Pulsaciones accidentales en uso real durante una jornada de prueba | Tasa por debajo del umbral acordado **[NV]** |
| L6-U-07 | Accesibilidad de pantallas del trabajador y del responsable (texto ampliado, lector de pantalla, contraste) | Sin bloqueos para operar |
| L6-U-08 | Los trabajadores explican con sus palabras qué hace y qué no hace L6 | CA-L6-08 |

### Bloque D: dispositivos

| Id | Prueba | Resultado esperado |
|---|---|---|
| L6-D-01 | Matriz de móviles Android (al menos tres fabricantes y versiones, uno de gama baja) con notificaciones en segundo plano y pantalla bloqueada | Resultado por modelo. Los que fallan quedan fuera de la lista |
| L6-D-02 | iPhone con la PWA instalada | Push recibido tras permiso por acción del usuario |
| L6-D-03 | iPhone sin instalar la PWA | La comprobación previa lo detecta y bloquea el inicio |
| L6-D-04 | Optimizaciones de batería de fabricante | Ver L6-O-13 |
| L6-D-05 | Dispositivo tipo del cliente, con su configuración y su MDM si existe | Todas las pruebas F y O superadas en ese dispositivo |
| L6-D-06 | Teléfonos de responsables Android e iPhone, con push, SMS y voz | Entrega observada en cada uno |
| L6-D-07 | Tablets y PDAs en modo kiosco | Comportamiento documentado y límites declarados |
| L6-D-08 | Permisos revocados durante la sesión | El estado pasa a degradado y se avisa al responsable en el siguiente check in |

### Bloque R: rendimiento y resiliencia

| Id | Prueba | Resultado esperado |
|---|---|---|
| L6-R-01 | Latencia del motor con un número creciente de sesiones concurrentes (hasta el doble de lo previsto para el mayor cliente, **por definir**) | CA-L6-03 con margen |
| L6-R-02 | Ráfaga de alertas simultáneas de un tenant y de varios | Ninguna se pierde. Se mide el retraso |
| L6-R-03 | Carga del canario y de los envíos | El canario no degrada los envíos reales |
| L6-R-04 | Reinicio del motor con sesiones y alertas activas | Se recuperan sin duplicar ni perder |
| L6-R-05 | Consumo de batería de una sesión de 8 horas | Dentro de lo acordado con el cliente **[NV]** |
| L6-R-06 | Despliegue de una nueva versión con sesiones activas | Sin regresión. Canario posterior correcto |
| L6-R-07 | Restauración de una copia de seguridad | Cadena verificable y sesiones activas con estado coherente |

## 7. Trazabilidad

### 7.1 Requisitos y su cobertura

| Requisito | Pruebas |
|---|---|
| L6-RQ-01 | F-13, S-19 |
| L6-RQ-02 | S-02, S-03 |
| L6-RQ-03 | S-04, S-09, O-11 |
| L6-RQ-04 | S-14, F-12 |
| L6-RQ-05 | F-02 a F-04, O-02, R-01 |
| L6-RQ-06 | F-07, F-09 |
| L6-RQ-07 | O-14, O-15, F-01 |
| L6-RQ-08 | O-01 a O-06, O-12 |
| L6-RQ-09 | F-01 |
| L6-RQ-10 | S-06 |
| L6-RQ-11 | S-05, S-12 |
| L6-RQ-12 | F-08, S-11 |
| L6-RQ-13 | S-08 |
| L6-RQ-14 | O-15, R-03 |
| L6-RQ-15 | S-15 |
| L6-RQ-16 | S-18 |

### 7.2 Amenazas y modos de fallo

| Referencia | Pruebas |
|---|---|
| AM-01 | F-05, S-10 |
| AM-02 | S-11 |
| AM-03 | O-14, O-15 |
| AM-04 | S-06, S-08 |
| AM-05 | S-14, F-12 |
| AM-06 | S-12 |
| AM-07, AM-08 | S-17 |
| AM-09 | F-09, F-01 |
| AM-10 | F-11, S-16 |
| AM-11 | S-13 |
| AM-12 | S-01 a S-05, S-07 |
| AM-13 | S-18 |
| AM-14 | S-08 |
| AM-15 | R-02, R-03 |
| FM-01 a FM-05 | F-01, O-13, D-01, D-08, F-12 |
| FM-06 a FM-09 | O-01 a O-12, O-16 |
| FM-10, FM-11, FM-13 | O-15, R-04, R-07 |
| FM-14 a FM-17 | O-07 a O-09, O-14 |
| FM-18 a FM-22 | F-06, F-09, S-15, U-05 |
| FM-23, FM-24 | R-06, F-12 |

## 8. Hojas imprimibles

Marcar ☐ cuando se cumple. Una hoja por sesión de pruebas.

### 8.1 Cabecera de sesión

| Campo | Valor |
|---|---|
| Fecha y hora de inicio y fin | |
| Versión de la aplicación y del servidor | |
| Tenant de prueba y sede | |
| Dispositivos de trabajador (modelo, sistema, navegador) | |
| Dispositivos de responsable (modelo, sistema) | |
| Operadores y proveedores usados | |
| Desviación de relojes medida al inicio y al final | |
| Perfil de cobertura | ☐ C0 ☐ C1 ☐ C2 ☐ C3 ☐ C4 ☐ C5 ☐ C6 |
| Responsable de las pruebas y firma | |

### 8.2 Hoja de incidencias

| N.º | Id de prueba | Qué ocurrió | Gravedad (C, A, M) | Evidencia (archivo) | Responsable de seguimiento |
|---|---|---|---|---|---|
| | | | | | |

### 8.3 Hoja O: entrega medida (una fila por alerta)

| N.º | Perfil | Canal | `t0` | `t_env` | `t_rec` | `t_acu` | `t_asu` | Entregada | Acuse humano | Fallo y motivo |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | ☐ | ☐ | |
| 2 | | | | | | | | ☐ | ☐ | |
| 3 | | | | | | | | ☐ | ☐ | |

Resumen por perfil y canal: alertas enviadas ____ , entregadas ____ , fallos ____ , p50 ____ s, p95 ____ s, máximo ____ s. Fallos de alerta completa (sin asunción pese a responsable cooperante): ____ de ____ .

### 8.4 Hoja F: funcional

| Id | Apto | No apto | Evidencia | Observaciones |
|---|---|---|---|---|
| L6-F-01 | ☐ | ☐ | | |
| L6-F-02 | ☐ | ☐ | | |
| L6-F-03 | ☐ | ☐ | | |
| L6-F-04 | ☐ | ☐ | | |
| L6-F-05 | ☐ | ☐ | | |
| L6-F-06 | ☐ | ☐ | | |
| L6-F-07 | ☐ | ☐ | | |
| L6-F-08 | ☐ | ☐ | | |
| L6-F-09 | ☐ | ☐ | | |
| L6-F-10 | ☐ | ☐ | | |
| L6-F-11 | ☐ | ☐ | | |
| L6-F-12 | ☐ | ☐ | | |
| L6-F-13 | ☐ | ☐ | | |

### 8.5 Hoja S: seguridad

| Id | Apto | No apto | Detectado por (prevención, detección, nada) | Evidencia |
|---|---|---|---|---|
| L6-S-01 a S-09 (una fila cada una) | ☐ | ☐ | | |
| L6-S-10 a S-19 (una fila cada una) | ☐ | ☐ | | |

### 8.6 Hoja D: dispositivos (matriz)

| Modelo | Sistema y navegador | Push 2.º plano | Pantalla bloqueada | Ahorro batería | Preaviso audible | SOS sostenido | Veredicto |
|---|---|---|---|---|---|---|---|
| | | ☐ | ☐ | ☐ | ☐ | ☐ | Admitido ☐ Excluido ☐ |

### 8.7 Hoja U: usabilidad

| Participante (código) | Rol | Prueba | Tiempo | Errores | Entiende «NO ENVIADO» | Nombra 2 límites | Comentarios |
|---|---|---|---|---|---|---|---|
| | | | | | ☐ | ☐ | |

### 8.8 Hoja R: rendimiento

| Id | Carga | Resultado medido | Umbral | Apto |
|---|---|---|---|---|
| L6-R-01 | | | | ☐ |
| L6-R-02 | | | | ☐ |

### 8.9 Hoja de aceptación

| Criterio | Evidencia | Cumplido | Firma |
|---|---|---|---|
| CA-L6-01 a CA-L6-10 (una fila cada uno) | | ☐ | |

Decisión: ☐ Apto para la fase siguiente ☐ No apto. Fecha ____ . Firmas: responsable de producto, responsable de pruebas, responsable de seguridad.
