# L5, plan de pruebas

Versión 0.2, borrador del 24 de noviembre de 2026. Estado: propuesta pendiente de aprobación. Nada de lo que aquí se prueba está implementado, así que los resultados esperados describen el diseño de `02_producto_y_roles.md` y `03_datos_y_seguridad.md` y no un comportamiento observado. Todos los umbrales de aceptación son propuesta (**NV**) y se calibran con el piloto. Impresión: A4 vertical para las secciones 1 a 8 y A4 horizontal para las hojas de la sección 9.

## 1. Convenciones

* **Identificadores:** `L5-<bloque>-<número>`. Bloques: **F** funcionales, **O** sin red y sincronización, **S** seguridad y ataques, **U** usabilidad y accesibilidad, **D** dispositivos, **R** rendimiento. Requisitos `RQ-L5-nn`, amenazas `AM-L5-nn` (las amenazas T1 a T14 de `03_datos_y_seguridad.md` equivalen a AM-L5-01 a AM-L5-14) y criterios de aceptación `CA-L5-nn`.
* **Datos de prueba:** solo datos sintéticos. Nunca datos reales de visitantes ni de trabajadores.
* **Entornos:** (1) base con dos tenants A y B, cinco roles y dos sedes por tenant, para RLS y permisos. (2) Simulador de dispositivos con red cortada y fallos inyectados, como el que prevé el plan técnico. (3) Dispositivos reales de la matriz de la sección 6. (4) Entorno de correo y de SMS en modo de pruebas, con un proveedor simulado, sin gasto real.
* **Resultado esperado** siempre en términos observables: lo que ve el usuario, lo que queda en el libro y lo que rechaza el servidor.
* **Lo que no se puede probar sin cliente real:** la comprensión del aviso por parte de visitantes reales, la carga de una recepción de obra y la tasa de abuso real. Se miden en el piloto.

## 2. Requisitos que se prueban

| ID | Requisito |
|---|---|
| RQ-L5-01 | Preregistro con invitación de un solo uso y ventana. |
| RQ-L5-02 | Registro en el momento con campos mínimos. |
| RQ-L5-03 | Aviso al anfitrión y aprobación según política de zona. |
| RQ-L5-04 | Salida registrada y cierre automático con estado propio. |
| RQ-L5-05 | Lista de presentes con antigüedad visible, también sin red. |
| RQ-L5-06 | Pase temporal de 1 a 24 horas emitido por un administrador con confirmación reforzada. |
| RQ-L5-07 | Autorizante registrado de forma inmutable en el libro. |
| RQ-L5-08 | Caducidad decidida por el servidor, sin ampliación. |
| RQ-L5-09 | Revocación con efecto inmediato con red y comportamiento definido sin red. |
| RQ-L5-10 | Reclamación única ligada a un dispositivo. |
| RQ-L5-11 | Atestaciones y requisitos previos del pase. |
| RQ-L5-12 | Vínculo del pase con los eventos de L1. |
| RQ-L5-13 | Aislamiento entre tenants en todas las tablas de L5. |
| RQ-L5-14 | Datos personales separados y borrables sin romper el libro. |
| RQ-L5-15 | Retención configurable y trabajo de borrado verificable. |
| RQ-L5-16 | Aviso informativo versionado y registrado, e información al sustituto. |
| RQ-L5-17 | SMS con tope, cuota y alternativas. |
| RQ-L5-18 | Pase de lista de emergencia con vía manual. |
| RQ-L5-19 | Fotografía y reconocimiento desactivados por defecto. |
| RQ-L5-20 | Derecho de acceso y supresión del visitante. |
| RQ-L5-21 | Auditoría de acciones de administración y de lecturas de datos personales. |
| RQ-L5-22 | Puntos de registro registrados, revocables, con kill switch. |
| RQ-L5-23 | La aceptación de los Términos por tenant condiciona L5 y los pases. |
| RQ-L5-24 | Límites de tasa y anti abuso. |
| RQ-L5-25 | Configuración en tres niveles con plantillas versionadas y vigencia futura. |

## 3. Bloque F, pruebas funcionales

| ID | Prueba | Resultado esperado | RQ |
|---|---|---|---|
| L5-F-01 | El anfitrión crea un preregistro y el visitante escanea la invitación en el quiosco. | Visita creada, invitación marcada como usada, evento `visit_checkin` con versión del aviso. | 01, 16 |
| L5-F-02 | Registro en el momento: nombre, motivo y anfitrión. | Visita creada. El anfitrión recibe el aviso. La lista de anfitriones muestra solo nombre de pila y departamento de la sede. | 02, 03 |
| L5-F-03 | Zona restringida con aprobación obligatoria: el anfitrión no responde. | La visita queda «pendiente de anfitrión». No se entrega la credencial hasta confirmar o autorizar recepción con PIN, y ambas cosas quedan en el libro. | 03 |
| L5-F-04 | Salida por escaneo y salida cerrada por recepción con motivo. | Estados correctos y eventos `visit_checkout`. | 04 |
| L5-F-05 | Visita sin salida. | Al fin de ventana más el margen, estado «salida no confirmada» y evento `visit_auto_closed`. | 04 |
| L5-F-06 | Lista de presentes por sede y zona con cuatro roles. | Cada rol ve lo que le corresponde según la matriz. El anfitrión solo sus visitas. | 05 |
| L5-F-07 | Emisión de pases de 1 hora, 24 horas y 25 horas. | 1 y 24 se emiten. 25 se rechaza por el tope de plataforma. | 06, 08 |
| L5-F-08 | Reclamación del pase y segundo uso del enlace. | La primera liga el dispositivo. La segunda se rechaza y se anota. | 10 |
| L5-F-09 | Requisitos previos: el sustituto intenta activar sin confirmar. | No se activa. La confirmación queda en el libro con la versión del texto. | 11, 16 |
| L5-F-10 | Fichaje del sustituto con pase activo. | Evento de L1 con `pass_id`, `pass_issuance_id` y origen pase. El sustituto no accede a otros datos. | 12 |
| L5-F-11 | Fichaje un segundo antes y un segundo después del fin. | Aceptado el primero. El segundo, rechazado o en cuarentena según la regla. | 08 |
| L5-F-12 | Revocar con red. | El siguiente evento se rechaza. El dispositivo conectado muestra «revocado». | 09 |
| L5-F-13 | Pérdida del móvil: reemisión. | Pase anterior revocado, nuevo pase con referencia cruzada, ambos en el libro. | 09, 10 |
| L5-F-14 | Pase de lista de emergencia completo, con hoja imprimible. | Instantánea con hora y antigüedad, marcas con autor, resumen al cierre, hoja legible. | 18 |
| L5-F-15 | Derecho de acceso y de supresión de un visitante. | Exportación con todos los datos de esa persona. Tras el borrado, no hay datos personales y el verificador de hashes sigue pasando. | 14, 20 |
| L5-F-16 | Un tenant intenta superar el tope de 24 horas y cambiar una plantilla de plataforma. | Rechazo. Una versión nueva de plantilla no se aplica hasta aceptar la vista previa y con vigencia futura. | 25 |
| L5-F-17 | Tenant sin aceptación de los Términos intenta activar L5 y emitir un pase. | Rechazo con motivo. Una versión nueva bloquea la emisión hasta aceptarla. | 23 |
| L5-F-18 | Cuota de pases y tope de SMS al 80 % y al 100 %. | Aviso al 80 %. Al 100 %, el canal SMS se desactiva y se ofrecen alternativas. | 17 |
| L5-F-19 | Retención: visita de más de 30 días. | El trabajo de retención destruye la clave y borra `visitor_pii`. Queda el evento de constancia. | 15 |
| L5-F-20 | Fotografía por defecto y con flag. | Desactivada por defecto. Solo activa con el flag y la declaración. | 19 |
| L5-F-21 | Atestaciones de emisión sin marcar. | No se emite el pase. | 11 |
| L5-F-22 | Visita con versión de aviso. | La versión mostrada queda en la visita aunque se publique otra después. | 16 |

## 4. Bloque O, sin red y sincronización

| ID | Prueba | Resultado esperado | RQ |
|---|---|---|---|
| L5-O-01 | Quiosco sin red con invitación del día. | Valida firma, ventana y no uso en local. Cola cifrada. | 01 |
| L5-O-02 | Visita en el momento sin red en zona normal y en zona restringida. | Se registra «sin confirmar por servidor». En zona restringida exige autorización con PIN de recepción, que queda registrada. | 02, 03 |
| L5-O-03 | La misma invitación en dos quioscos sin red. | Ambos aceptan en local. Al sincronizar, el servidor marca la repetición y la envía a revisión. | 01, 24 |
| L5-O-04 | Lista de presentes sin red. | Datos del último estado más registros locales, con aviso de antigüedad en color y texto. | 05 |
| L5-O-05 | Pase de lista sin red, con la hoja en papel. | Funciona, guarda marcas y las sincroniza después sin duplicar. | 18 |
| L5-O-06 | Fichaje del sustituto sin red dentro de la ventana. | Se guarda. Al sincronizar se acepta, con la calidad de tiempo registrada. | 08, 12 |
| L5-O-07 | Fichaje sin red con el reloj atrasado hasta caer dentro de la ventana. | El servidor estima la hora con el ancla, marca `sospechosa` y envía a cuarentena. | 08 |
| L5-O-08 | Pausa por silencio. | Tras el plazo sin sincronizar el pase se pausa en local con el texto «Conecta para continuar». Los eventos previos se conservan. | 09 |
| L5-O-09 | Revocación con el sustituto sin red que ficha después. | Al sincronizar, los eventos con hora estimada posterior a la revocación van a cuarentena. Los anteriores se aceptan. | 09 |
| L5-O-10 | Reinicio del dispositivo sin red. | Eventos posteriores «no anclados». No se descartan. | 08 |
| L5-O-11 | Corte de conexión a mitad de la sincronización y reintentos. | Idempotencia: ningún evento duplicado ni perdido. | 05 |
| L5-O-12 | Intentar emitir un pase sin red. | La pantalla lo impide y ofrece la alternativa del modelo G. | 06 |
| L5-O-13 | Kill switch con el terminal sin red. | El borrado local se ejecuta al reconectar. La definición de «inmediato» se documenta tras esta prueba. | 22 |
| L5-O-14 | Reloj del terminal adelantado 20 minutos. | Los eventos se marcan. El servidor conserva el dato original y guarda su estimación. | 08 |

## 5. Bloque S, seguridad y ataques

Cada prueba contiene el ataque, el resultado esperado de prevención y el nivel de detección observado en la hoja (la hoja S recoge «prevenido», «detectado», «no detectado»).

| ID | Ataque | Resultado esperado | AM | RQ |
|---|---|---|---|---|
| L5-S-01 | Usuario del tenant A lee, inserta, modifica y borra filas del tenant B en cada tabla de L5. | Rechazo en todos los casos. | 05 | 13 |
| L5-S-02 | Petición con `tenant_id` de B en el cuerpo. | Rechazo. No se crea ninguna fila en B. | 03, 05 | 13 |
| L5-S-03 | Anfitrión ve visitas de otro anfitrión. Usuario de la sede 1 consulta la sede 2. | Rechazo. | 05 | 13 |
| L5-S-04 | Consulta de integración continua con una tabla sin política. | La consulta falla. | | 13 |
| L5-S-05 | Token de pase del tenant A presentado en una sede del tenant B. | Rechazo aunque la firma sea válida. | 01 | 13 |
| L5-S-06 | Enlace de reclamación reenviado a otra persona antes del primer uso. | Gana el primero. El administrador ve el dispositivo. El segundo se rechaza y se alerta. | 01 | 10 |
| L5-S-07 | Intento de reclamar el mismo pase desde dos dispositivos casi a la vez. | Solo uno se liga. Alerta. | 01 | 10 |
| L5-S-08 | Reutilizar un pase ya reclamado desde otro dispositivo con una captura. | Los eventos no verifican con la clave del dispositivo ligado y se rechazan. | 01 | 10 |
| L5-S-09 | Fichar con un pase caducado con red. | Rechazo. | 02 | 08 |
| L5-S-10 | Manipular el reloj para fichar fuera de ventana (ver L5-O-07). | Cuarentena y marca `sospechosa`. | 02 | 08 |
| L5-S-11 | Emitir un pase con la sesión abierta pero sin la confirmación reforzada del passkey. | Rechazo. | 03 | 06 |
| L5-S-12 | Petición de emisión que indica otro `issuer_id` en el cuerpo. | Se ignora. El emisor es el del JWT. | 03 | 07 |
| L5-S-13 | SuperAdmin de plataforma intenta emitir un pase y leer `visitor_pii`. | Rechazo. | 03, 14 | 07, 21 |
| L5-S-14 | Ráfaga de 200 registros anónimos desde un dispositivo. | Límite de tasa, alerta y prueba de trabajo en la ruta anónima. | 04 | 24 |
| L5-S-15 | Exportación masiva de visitantes con un rol sin permiso y con el administrador. | Sin permiso, rechazo. Con permiso, confirmación reforzada, límite de volumen y registro. | 05 | 21, 24 |
| L5-S-16 | Abuso del canal SMS: ráfaga a prefijos no permitidos y superar el tope. | Rechazo por país, límite de tasa, corte al 100 %. | 06 | 17, 24 |
| L5-S-17 | Fuerza bruta del código de seis cifras. | Bloqueo del pase tras cinco intentos y alerta. | 11 | 10, 24 |
| L5-S-18 | Borrado criptográfico y verificación de la cadena. | La cadena sigue válida. Ninguna consulta devuelve datos personales tras el borrado. | | 14 |
| L5-S-19 | UPDATE y DELETE sobre la tabla de eventos con cada rol. | Rechazo por privilegio y por trigger. | | 07 |
| L5-S-20 | Petición desde un dispositivo revocado. | Rechazo. | 08 | 22 |
| L5-S-21 | Segundo escaneo de una invitación con el quiosco con red. | Rechazo con el texto «ya usada». | 10 | 01 |
| L5-S-22 | Cambio de marcas en un pase de lista cerrado. | Rechazado. Solo se admite con corrección y motivo. | 13 | 18 |
| L5-S-23 | El cliente envía un hash calculado en el evento. | Se ignora. El servidor calcula el suyo. | | 07 |
| L5-S-24 | Emisión por un administrador con la aceptación de los Términos vencida. | Rechazo. | 12 | 23 |
| L5-S-25 | Medir el tiempo entre revocar y el rechazo de un evento con red. | Dentro del criterio CA-L5-04. | | 09 |
| L5-S-26 | Pase emitido fuera del horario configurado sin segunda aprobación. | Rechazo o aviso, según la política. | 03 | 06 |
| L5-S-27 | Mismo administrador y mismo dispositivo como emisor y segundo aprobador. | Rechazo. | 03 | 06 |
| L5-S-28 | Autocompletado y visitas anteriores en el quiosco. | Ninguna visita anterior ni nombre visible. | 05 | 21 |

## 6. Bloque D, dispositivos, y bloque U, usabilidad

### Matriz D (propuesta)

| Dispositivo | Reclamación y firma | Cámara y QR | NFC | Passkey | Kiosco |
|---|---|---|---|---|---|
| Móvil Android de gama baja con Chrome actual | Probar | Probar | Probar (Chrome Android, **V** del plan modelo C) | Probar | n/a |
| Tablet Android económica | Probar | Probar | Probar | Probar | Probar |
| iPhone con la PWA instalada | Probar | Probar | No (Web NFC no disponible en Safari, **R**: pasa de V a R hasta releer MDN y caniuse) | Probar | n/a |
| iPhone sin instalar | Probar | Probar | No | Probar | n/a |
| iPad en modo guiado | n/a | Probar | No | n/a | Probar |
| PDA rugerizada en modo kiosco (modelo H) | Probar | Probar | Probar | n/a | Probar |

| ID | Prueba | Resultado esperado |
|---|---|---|
| L5-D-01 | Reclamar un pase y firmar un evento en cada dispositivo. | La firma verifica en el servidor. En iPhone se anota el nivel real. |
| L5-D-02 | Escaneo de QR con luz solar, poca luz y pantalla en brillo bajo. | Tasa de lectura registrada. |
| L5-D-03 | Lectura de la tarjeta de visita NFC en Android y rechazo en iPhone con mensaje claro. | Funciona en Android. En iPhone se ofrece alternativa. |
| L5-D-04 | El usuario borra los datos del sitio en el iPhone. | Se pierde la clave. El pase queda inservible y el administrador reemite. |
| L5-D-05 | Salir del modo kiosco con gestos y combinaciones. | No se puede salir sin el PIN. |
| L5-D-06 | Imprimir la hoja de evacuación desde cada dispositivo sin red. | Se genera y es legible. |
| L5-D-07 | Passkey en cada sistema operativo. | Registro y uso. Resultado documentado. |
| L5-D-08 | Compatibilidad de la lectura del QR con la cámara nativa y con el lector de la aplicación. | Comportamiento documentado. |

### Bloque U

| ID | Prueba | Criterio |
|---|---|---|
| L5-U-01 | Visitantes sin ayuda completan el registro en el momento (n mínimo de 10 en piloto). | Mediana en 30 segundos o menos y sin errores graves. |
| L5-U-02 | Recepción formada 45 minutos resuelve cinco casos: invitación, sin invitación, sin red, pase de lista y visitante sin datos. | Todos resueltos sin ayuda. |
| L5-U-03 | Sustituto reclama el pase y ficha sin ayuda. | En 3 minutos o menos. |
| L5-U-04 | Anfitrión confirma una llegada. | En tres toques o menos. |
| L5-U-05 | Accesibilidad: contraste, tamaño, lector de pantalla, idioma, personas con discapacidad. | Sin barreras bloqueantes. Se toma una guía de accesibilidad como referencia **NV**. |
| L5-U-06 | Comprensión del aviso de privacidad por visitantes del piloto. | Una mayoría entiende qué se recoge y para qué (umbral **NV**). |
| L5-U-07 | El administrador entiende qué queda registrado al emitir. | Describe el autorizante sin ayuda. |

**Condiciones éticas de las sesiones con personas:** consentimiento informado, datos sintéticos o aportados por el propio participante, ninguna evaluación individual del desempeño y derecho a retirarse. Las sesiones con sustitutos reales se hacen en el piloto con el consentimiento del cliente.

## 7. Bloque R, rendimiento básico

| ID | Prueba | Umbral propuesto (NV) |
|---|---|---|
| L5-R-01 | 100 registros simultáneos en una sede, con red. | Percentil 95 por debajo de 2 s. |
| L5-R-02 | Lista de presentes con 500 personas. | Percentil 95 por debajo de 1 s. |
| L5-R-03 | Sincronización de 200 eventos acumulados tras 4 horas sin red. | Sin duplicados ni pérdidas y en menos de 60 s. |
| L5-R-04 | Revocación de 100 pases a la vez. | Todos efectivos en menos de 60 s. |
| L5-R-05 | 500 invitaciones por correo en 10 minutos. | Sin errores y sin superar los límites. |
| L5-R-06 | Aislamiento con 500 tenants y pruebas de RLS bajo carga (el plan técnico exige esa prueba antes de abrir ventas, **R** interno). | Sin fugas y con latencia dentro del umbral. |
| L5-R-07 | Datos locales del quiosco con la lista del día de 1.000 invitaciones. | Dentro del tamaño admitido por la PWA, cuyo objetivo es menor de 5 MB para la aplicación (CLAUDE.md, sección 3). Los datos locales aparte. |

## 8. Criterios de aceptación del piloto y trazabilidad

La trazabilidad de amenazas está en la columna AM de la sección 5. AM-L5-07 (acompañamiento) y AM-L5-09 (colusión del anfitrión) no tienen prueba automática y se evalúan en el piloto con recuento de tarjetas y estadísticas de aprobación.

### 8.1 Criterios (NV, a calibrar)

| ID | Criterio |
|---|---|
| CA-L5-01 | 0 fugas entre tenants en la batería L5-S-01 a 05, y la consulta de integración continua pasa. |
| CA-L5-02 | 0 eventos aceptados con un pase caducado con red, en las pruebas L5-F-11, L5-S-09 y L5-S-10. |
| CA-L5-03 | 100 % de las emisiones de pase con autorizante, método de confirmación y versión de Términos en el libro. |
| CA-L5-04 | Revocación con efecto en 60 segundos o menos con red, en el 95 % de las pruebas. |
| CA-L5-05 | 100 % de las ventanas de pase decididas por el servidor y ninguna ampliación posible. |
| CA-L5-06 | 0 eventos perdidos y 0 duplicados en las pruebas de sincronización (L5-O-11, L5-R-03). |
| CA-L5-07 | Tras el borrado criptográfico, el verificador de hashes pasa y no hay datos personales recuperables (L5-S-18). |
| CA-L5-08 | Ninguna emisión posible sin aceptación vigente de los Términos ni sin atestaciones. |
| CA-L5-09 | Todas las funciones con comportamiento sin red documentado, probado y mostrado al usuario con texto claro. |
| CA-L5-10 | Mediana de registro de visitante de 30 segundos o menos y de preregistro de 10 segundos o menos en el piloto. |
| CA-L5-11 | Las alertas de abuso de las pruebas S-14, S-16 y S-17 detectan el 100 % de los casos de la batería. |
| CA-L5-12 | Dos de tres pilotos reportan que el pase de lista y la lista de presentes son utilizables (medido con cuestionario, sin cifra de referencia, **NV**). |
| CA-L5-13 | Ninguna fotografía almacenada con la configuración por defecto. |
| CA-L5-14 | Coste de SMS del piloto dentro del tope y sin envíos a países no permitidos. |

### 8.2 Trazabilidad de requisitos

| RQ | Pruebas |
|---|---|
| 01 | F-01, O-01, O-03, S-21 |
| 02 | F-02, O-02 |
| 03 | F-02, F-03, O-02 |
| 04 | F-04, F-05 |
| 05 | F-06, O-04, O-11 |
| 06 | F-07, S-11, S-26, S-27, O-12 |
| 07 | S-12, S-13, S-19, S-23, CA-03 |
| 08 | F-07, F-11, O-06, O-07, O-10, O-14, S-09, S-10 |
| 09 | F-12, F-13, O-08, O-09, S-25 |
| 10 | F-08, F-13, S-06, S-07, S-08, S-17 |
| 11 | F-09, F-21 |
| 12 | F-10, O-06 |
| 13 | S-01 a S-05, R-06 |
| 14 | F-15, S-18 |
| 15 | F-19 |
| 16 | F-01, F-09, F-22 |
| 17 | F-18, S-16 |
| 18 | F-14, O-05, S-22 |
| 19 | F-20 |
| 20 | F-15, S-15 |
| 21 | S-13, S-15, S-28 |
| 22 | O-13, S-20 |
| 23 | F-17, S-24 |
| 24 | O-03, S-14, S-15, S-16, S-17 |
| 25 | F-16 |

## 9. Hojas de resultados imprimibles

Se marca una casilla por prueba. Toda falla se describe en la hoja de incidencias con el identificador de la prueba.

### 9.1 Cabecera de sesión

| Campo | Valor |
|---|---|
| Fecha y hora | |
| Entorno (simulador, piloto, cliente) | |
| Versión del software y de la plantilla de política | |
| Dispositivo (modelo, sistema, navegador) | |
| Tenants de prueba usados | |
| Persona que ejecuta | |
| Persona que verifica | |

### 9.2 Hoja F

| ID | Pasa | Falla | N/A | Evidencia (captura o id de evento) | Observaciones |
|---|---|---|---|---|---|
| L5-F-01 a F-22, una fila por prueba | ☐ | ☐ | ☐ | | |

### 9.3 Hoja O

| ID | Pasa | Falla | N/A | Hora estimada observada | Observaciones |
|---|---|---|---|---|---|
| L5-O-01 a O-14, una fila por prueba | ☐ | ☐ | ☐ | | |

### 9.4 Hoja S

| ID | Prevenido | Detectado | No detectado | Tiempo hasta alerta | Observaciones |
|---|---|---|---|---|---|
| L5-S-01 a S-28, una fila por prueba | ☐ | ☐ | ☐ | | |

### 9.5 Hoja D, U y R

| ID | Dispositivo o participante | Resultado medido | Pasa | Falla | Observaciones |
|---|---|---|---|---|---|
| L5-D-01 a D-08 | | | ☐ | ☐ | |
| L5-U-01 a U-07 | | | ☐ | ☐ | |
| L5-R-01 a R-07 | | | ☐ | ☐ | |

### 9.6 Hoja de incidencias

| N.º | ID de prueba | Descripción | Gravedad (bloqueante, alta, media, baja) | Responsable | Estado |
|---|---|---|---|---|---|
| | | | | | |

### 9.7 Hoja de aceptación del piloto

| Criterio | Resultado medido | Cumple |
|---|---|---|
| CA-L5-01 a CA-L5-14, una fila por criterio | | ☐ |

| Firma del responsable de OpskrOn | Firma del responsable del cliente | Fecha |
|---|---|---|
| | | |
