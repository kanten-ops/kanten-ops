# L5, datos y seguridad

Diseño conceptual, sin código. Todo lo dicho es propuesta de OpskrOn (**NV**) salvo que se cite una fuente. Se apoya en las reglas de seguridad de `CLAUDE.md` (secciones 4 y 5) y en el modelo de presencia (`docs/MODELO_REPORTE_ACCESO_SEGURO.md`).

## 1. Requisitos de seguridad que rigen toda la línea

1. **Seguro por defecto.** Fotografía, SMS, número de documento y delegación de emisión de pases están desactivados hasta que se activen de forma expresa.
2. **Mínimo privilegio.** Cada rol ve solo su sede y zona. El SuperAdmin de plataforma no ve datos de negocio.
3. **Ningún dato del cliente de la aplicación es de confianza.** El `tenant_id`, el emisor de un pase, la hora de emisión, la duración máxima y la caducidad los fija el servidor. La aplicación envía intenciones («emitir un pase para este nombre»), y el servidor decide.
4. **`tenant_id` solo del claim firmado del JWT**, leído mediante una función auxiliar única. Ninguna petición lleva su propio `tenant_id` como dato de confianza.
5. **Eventos de solo inserción**, con UPDATE y DELETE revocados y un trigger que los rechaza. El hash se calcula en el servidor.
6. **Dispositivos registrados y revocables.** Las peticiones de un punto de registro no registrado o revocado se rechazan. El kill switch de CLAUDE.md, sección 5, ordena el borrado local.
7. **Comportamiento definido sin red** para cada función (apartado 4 de `02_producto_y_roles.md`).

## 2. Modelo de datos conceptual

Vocabulario neutro. Todas las tablas de negocio llevan `tenant_id`. Se marca con **P** lo que contiene datos personales y con **B** lo que va al libro como hash o referencia.

| Entidad | Contenido principal | Datos personales | Observaciones |
|---|---|---|---|
| `tenant` y `tenant_terms_acceptance` | Cliente, versión de los Términos aceptada, quién aceptó y cuándo | Contacto de quien acepta (P, usuario del cliente) | La aceptación se registra por tenant (CLAUDE.md, sección 6). Sin aceptación vigente, L5 y los pases no se activan. |
| `site` y `zone` | Sede, zona, nivel mínimo de garantía, marca de restringida | No | Neutral. |
| `member` | Usuario del cliente con rol, permisos y alcance | P | El mismo del resto de líneas. |
| `device` y `registration_point` | Dispositivo, clave pública, estado, sede, tipo (tablet, terminal, placa) | No | Registrables y revocables. |
| `visitor` | Identificador interno | Ninguno en esta tabla | Separa la identidad de la persona de sus datos. |
| `visitor_pii` | Nombre, empresa, contacto de preregistro, identificación según política, clave por registro | **P** | Tabla borrable. Cifrado de campo con clave propia de cada registro (apartado 7). |
| `visit` | Visitante, anfitrión, sede, zona, motivo, ventana prevista, estado, método de identificación comprobada, versión del aviso mostrado | Referencias, sin texto personal | Estado derivado de eventos. |
| `invitation` | Hash del token, ventana, zona, usos, estado | Referencia | El token en claro solo existe en el correo o el QR. |
| `pass` | Persona sustituta (referencia), sede, zonas, ventana firmada, estado, relación declarada, atestaciones | Referencia | La persona sustituta es un trabajador del cliente: su dato identificativo vive en `member` o en `substitute_pii` con la misma política de borrado. |
| `pass_issuance` | Emisor, rol y alcance en ese momento, método de confirmación, motivo, versión de Términos y de política, atestaciones, hash del contenido | Referencia al emisor | **Inmutable.** Es el registro del autorizante. Va al libro. |
| `pass_delivery` | Canal, resultado, coste, hora, intentos | Destinatario cifrado, con retención corta | Para el control de coste y de fallos. |
| `claim_attempt` | Intentos de reclamación, dispositivo, resultado | Dispositivo | Alimenta la detección de abuso. |
| `ledger_event` | Evento del libro: tipo, versión, tenant, dispositivo, referencias, tiempos, hashes | Solo compromisos y referencias (apartado 7) | Solo inserción. |
| `evacuation_roll` | Instantánea de presentes y marcas de localización | Referencias | Hoja imprimible como derivado. |
| `policy` y `policy_version` | Reglas versionadas con vigencia futura | No | Cambios en el libro con autor. |
| `privacy_notice_version` | Texto informativo versionado | No | La versión mostrada se registra en la visita. |
| `rights_request` | Solicitud de acceso o supresión, quién la atendió, fecha, resultado | Datos de contacto de quien pide | Retención propia. |
| `retention_job` | Ejecuciones de borrado y su resultado | No | Evidencia de que se aplicó la política. |

**Relación con L1.** Los eventos de fichaje del sustituto son eventos de L1 que referencian `pass_id` y `pass_issuance_id`. L5 no duplica L1: añade el contexto del pase.

## 3. Aislamiento entre clientes: RLS y pruebas

### 3.1 Reglas

* Cada tabla de la sección 2 tiene RLS activada. Una tabla sin política no se fusiona (CLAUDE.md, sección 4).
* La política base compara `tenant_id` de la fila con el resultado de la función auxiliar que lee el claim firmado. No existe ninguna ruta que reciba el `tenant_id` del cuerpo de la petición.
* Las políticas por rol limitan por sede y zona del miembro. El anfitrión solo ve las visitas donde es anfitrión. Recepción ve las de su sede. Prevención ve por zona.
* `visitor_pii` solo se lee mediante funciones del servidor que registran cada lectura (apartado 8). Los clientes de la aplicación nunca la consultan de forma directa.
* El SuperAdmin de plataforma no tiene política de lectura sobre tablas de negocio. El soporte usa una función de acceso temporal que exige autorización del cliente y deja un evento.

### 3.2 Pruebas de aislamiento con dos tenants

Cada migración que cree tablas de L5 incluye una prueba generada por tabla con dos tenants (A y B) y los roles de la matriz. El objetivo se resume en cinco comprobaciones, que son los identificadores L5-S-01 a L5-S-05 del plan de pruebas:

1. Un usuario de A no puede leer, insertar, modificar ni borrar filas de B en ninguna tabla.
2. Un usuario de A que envía un `tenant_id` de B en el cuerpo obtiene rechazo, y la fila no se crea en B.
3. Un anfitrión de A no ve las visitas de otro anfitrión de A, y un usuario de la sede 1 no ve la sede 2.
4. Una consulta de integración continua falla si alguna tabla de L5 no tiene política.
5. Un token de pase de A no sirve en una sede de B aunque la firma sea válida.

Se usan pgTAP, `supabase test db` y los Advisors, como indica el catálogo de reutilización (**R** interno).

## 4. Registro inmutable de autorizantes

### 4.1 Qué se registra

Cada emisión de pase crea un registro `pass_issuance` y un evento de libro `pass_issued`. El contenido, todo calculado o validado por el servidor:

* Identificador del tenant, de la sede y de las zonas.
* Identificador del miembro autorizante, su rol y alcance en ese instante (instantánea, para que un cambio posterior de rol no reescriba la historia).
* Método de confirmación usado, con el resultado de la verificación de usuario del passkey y el identificador del dispositivo del emisor.
* Segundo aprobador, si la política lo exigía, con los mismos datos.
* Motivo del catálogo, relación declarada, duración y ventana de inicio y fin en hora del servidor.
* Hash de contenido de las atestaciones y versión de los Términos aceptados por el tenant.
* Compromiso de los datos personales del sustituto (apartado 7) y no el texto.
* Hora de recepción en el servidor y orden en la cadena.

### 4.2 Qué impide reescribirlo

* La tabla es de solo inserción: se revocan UPDATE y DELETE al rol de la aplicación y un trigger los rechaza para cualquier rol (CLAUDE.md, sección 5).
* El hash de cada evento se calcula en el servidor sobre una forma canónica del evento y el hash del evento anterior de su cadena. La cadena por dispositivo y la cadena por tenant ordenada por el servidor siguen la decisión 3 del plan de negocio, todavía pendiente de aprobación (**R** interno). Esta nota depende de esa decisión.
* Los lotes se resumen en un árbol de Merkle y se sellan con una autoridad de tiempo RFC 3161, sin sellar cada evento (catálogo, **R** interno).
* Las correcciones son eventos nuevos con autor y motivo. Nada se edita.
* El verificador de hashes del auditor recorre la cadena y avisa de cualquier ruptura.

### 4.3 Lo que no resuelve

El libro prueba integridad, no veracidad. Si el administrador legítimo autoriza un pase a una persona que no debía trabajar, el libro lo registra con su nombre y hora, que es justo lo que hace valer el aviso de la responsabilidad del cliente en los Términos. Si el administrador entrega sus credenciales a otra persona, el libro no lo detecta. Eso se aborda en T3.

## 5. Eventos de libro de L5

| Tipo | Quién lo genera | Referencias | Observaciones |
|---|---|---|---|
| `visit_preregistered` | Servidor, a petición del anfitrión | visita, anfitrión | Sin datos personales en el evento. |
| `visit_checkin` | Punto de registro | visita, invitación o recepción, versión de aviso, método de identificación | Con hora estimada y calidad del tiempo. |
| `visit_host_response` | Anfitrión o recepción con PIN | visita | Confirma, rechaza o autoriza de forma manual. |
| `visit_checkout` | Punto de registro, anfitrión o recepción | visita | |
| `visit_auto_closed` | Servidor | visita | Estado «salida no confirmada». |
| `pass_issued` | Servidor | emisión | Autorizante inmutable. |
| `pass_second_approval` | Servidor | emisión | Si la política lo exige. |
| `pass_claimed` | Servidor | pase, dispositivo | Liga la clave del dispositivo. |
| `pass_prereq_ack` | Dispositivo del sustituto | pase, versión del texto | Evidencia de entrega, no de formación. |
| `pass_revoked` | Servidor | pase, autor, motivo | Efecto inmediato con red. |
| `pass_replaced` | Servidor | pase anterior y nuevo | |
| `pass_expired_sweep` | Servidor | pase | Solo por auditoría. |
| `evac_roll_started`, `evac_mark`, `evac_roll_closed` | Dispositivo y servidor | instantánea | |
| `policy_changed` | Servidor | política, versión | Con autor y vista previa del impacto. |
| `tos_accepted` | Servidor | tenant, versión | |
| `subject_erasure_applied` | Servidor | referencia opaca | Constata el borrado sin datos personales. |

## 6. Modelo de amenazas

Para cada abuso se describe cómo se previene, cómo se detecta y cómo se responde. Las probabilidades y los impactos son juicio de OpskrOn, sin datos medidos (**NV**). El nivel residual dice qué queda abierto aunque se apliquen las medidas.

### T1. Compartir o reenviar un pase

* **Antes de reclamarlo.** Quien recibe el enlace de reclamación puede reenviarlo.
  * **Prevención:** el enlace es de un solo uso, con caducidad corta (propuesta 30 minutos) y se liga a un dispositivo con clave no exportable en el primer uso. La reclamación puede exigir un código de seis cifras entregado por otra vía. El token tiene al menos 128 bits de aleatoriedad, se guarda como hash y no se registra en los logs.
  * **Detección:** el administrador ve «reclamado por dispositivo X a las HH:MM». Dos intentos de reclamación de un mismo pase desde dispositivos distintos generan una alerta. Un intento después del primer uso se rechaza y se anota.
  * **Respuesta:** revocar y reemitir. El evento muestra qué dispositivo ganó la reclamación.
* **Después de reclamarlo.** El pase vive ligado a la clave del dispositivo, y cada evento se firma con ella. Reenviar el enlace o hacer una captura no sirve.
  * **Residual:** entregar el móvil desbloqueado a otra persona. Es el préstamo voluntario del dispositivo, que el modelo de presencia ya señala como abierto hasta G5 (sección 3). Se mitiga con la geocerca, G3 o superior en la sede, comprobación visual y reglas de anomalía, como el mismo dispositivo con dos personas.

### T2. Usar un pase caducado

* **Prevención:** el servidor decide la caducidad con su hora, no con la del dispositivo. Un dispositivo sin red valida la ventana firmada y la hora estimada con el ancla, y pausa el pase por silencio. Un reloj atrasado en el móvil no extiende el pase porque el servidor estima la hora del evento a partir del ancla y el contador monótono, y marca `sospechosa` si el reloj de pared no concuerda.
* **Detección:** eventos con hora estimada posterior al fin van a cuarentena y aparecen en la cola de excepciones. Un patrón de eventos repetidos tras la caducidad por el mismo dispositivo genera alerta.
* **Respuesta:** el administrador revisa la cuarentena, acepta o rechaza con motivo. Se avisa al responsable del cliente. Si hay manipulación del reloj, el dispositivo pasa a revisión y puede revocarse.
* **Residual:** sin ancla de tiempo y sin red, la hora de un evento no se puede estimar con precisión. El evento queda «no anclado» y el cliente decide.

### T3. Suplantar a un administrador para emitir pases

Es la amenaza más grave de L5: con un administrador suplantado, el atacante crea acceso legítimo.

* **Prevención:**
  1. La cuenta de administrador exige passkey. No se acepta contraseña ni SMS como único factor para emitir.
  2. Cada emisión exige una confirmación reforzada con el passkey (verificación de usuario), aunque la sesión esté abierta, para frenar el secuestro de sesión.
  3. La emisión nunca se puede hacer desde un enlace. Siempre desde la sesión del administrador.
  4. Cada emisión envía un aviso por correo a un segundo responsable del tenant, configurable y obligatorio en Crítico, con botón de revocar.
  5. Segunda aprobación opcional por zona, hecha por otra persona.
  6. Límites diarios de pases por administrador y por sede, y no se emite fuera del horario configurado sin segunda aprobación.
  7. El emisor se toma del JWT. Ninguna petición puede indicar un emisor diferente.
  8. El SuperAdmin de plataforma no puede emitir pases.
* **Detección:** alertas por emisión fuera de horario, ráfagas de pases, nuevo dispositivo del administrador, emisión de un pase para un contacto ya usado en otro tenant (con precaución de privacidad, solo patrón y no dato), y aprobador y emisor con el mismo dispositivo.
* **Respuesta:** revocar los pases emitidos por esa cuenta en un rango de tiempo con una sola acción, bloquear la cuenta, revocar sus dispositivos y avisar a los otros administradores. El registro de autorizantes permite listar todos los pases afectados.
* **Residual:** un administrador legítimo que actúa de mala fe, o un atacante con su passkey y su dispositivo desbloqueado. El libro lo atribuye, no lo evita. La segunda aprobación reduce el riesgo.

### T4. Registrar visitantes ficticios

Dos variantes: llenar el sistema de visitas falsas para ocultar una real o para generar coste (correos y SMS), y crear a mano visitas ficticias para justificar una presencia.

* **Prevención:** el registro anónimo en el móvil solo se admite desde un QR de sede con ventana y límite de tasa por dispositivo y por red. El preregistro exige que lo cree un miembro autenticado. Cuotas de invitaciones por anfitrión y por día. La tablet de recepción es un dispositivo registrado. Un CAPTCHA o una prueba de trabajo solo se aplica a la ruta anónima, tras superar el límite de tasa, para no perjudicar el flujo normal.
* **Detección:** muchas visitas del mismo dispositivo en minutos, nombres con patrón repetido, visitas sin salida en masa, anfitriones con porcentaje alto de visitas que nunca llegan.
* **Respuesta:** marcar la visita como «anulada por abuso» con evento y motivo, sin borrar. Bloquear el origen. Alertar al administrador.
* **Residual:** un visitante que da un nombre falso en una recepción desatendida. La política «identificación comprobada» y el control de recepción son la defensa, y no se pueden sustituir con tecnología.

### T5. Extraer la lista de visitantes

* **Prevención:** RLS con alcance por sede y por rol. El quiosco no muestra visitas previas ni autocompleta nombres. La búsqueda de anfitrión muestra nombre de pila y departamento solo de la sede. Los resultados de la tablet de recepción se limitan a los presentes. La exportación masiva está disponible solo para el administrador, exige confirmación reforzada, queda registrada y pasa por límites de volumen. Los datos personales están cifrados en reposo, la lectura de `visitor_pii` pasa por funciones auditadas y el cifrado de campo impide que una copia de la base lleve nombres en claro sin las claves.
* **Detección:** alerta por lecturas de `visitor_pii` por encima de la media del rol, exportaciones fuera de horario y consultas de un rol sin necesidad aparente.
* **Respuesta:** suspender el acceso del miembro, revocar sesiones, revisar el registro de lectura, informar al responsable del tratamiento (el cliente) para que valore la notificación de la violación a la autoridad de control en 72 horas (artículo 33 del RGPD, **V**: sin dilación indebida y, de ser posible, en un máximo de 72 horas). OpskrOn, como encargado, avisa al cliente sin dilación y en un plazo contractual más corto (propuesta de 24 horas, **R** interno, que la auditoría legal pide alinear con el artículo 33).
* **Residual:** captura de pantalla de la lista de presentes por quien ya tiene permiso legítimo. Se mitiga con la marca de agua del usuario y con la retención corta.

### T6. Fraude de tráfico de SMS y abuso de envíos

* **Prevención:** SMS desactivado por defecto, tope mensual por tenant, tope por pase (dos envíos), límite de tasa por administrador, por destino y por prefijo, y lista de países permitidos por el tenant. Alerta al 80 % y corte al 100 %.
* **Detección:** consumo anómalo por tenant, concentración en prefijos poco habituales, ráfagas.
* **Respuesta:** corte automático del canal, aviso al administrador, revisión de la entrega y repercusión del coste según contrato.
* **Residual:** un administrador comprometido puede agotar el tope. El daño económico queda acotado por el tope.

### T7. Entrar acompañando a otra persona o con una credencial prestada

* **Prevención y detección:** L5 no controla puertas, de modo que no puede impedir que alguien pase detrás de otro. La tarjeta de visita de G4 se asocia a la visita y se devuelve a la salida. Un recuento de tarjetas no devueltas ayuda a detectar pérdidas.
* **Respuesta:** revocar la credencial. El libro muestra el último punto de registro donde se usó.
* **Residual:** abierto. Es una amenaza física, no del sistema.

### T8. Robo o manipulación de un punto de registro

* **Prevención:** modo kiosco, dispositivo registrado con clave propia, datos locales cifrados y limitados a la ventana de operación (lista del día, no la lista completa), borrado local por orden remota. Instalación física según los paquetes de los modelos D y H.
* **Detección:** dispositivo sin latidos, sincronización de una ubicación inesperada, intentos de PIN de recepción fallidos.
* **Respuesta:** kill switch por el Admin del tenant o el SuperAdmin. La definición de «inmediato» y la orden de vaciar la cola frente a borrar de inmediato siguen abiertas en la auditoría de coherencia (hallazgo A5, **R** interno).

### T9. Colusión del anfitrión con el visitante o con recepción

* **Prevención:** aprobación obligatoria por zona, y doble aprobación del pase.
* **Detección:** anfitriones que aprueban visitas fuera de horario, proporciones anómalas, visitas siempre del mismo visitante sin motivo.
* **Respuesta:** revisión humana. L5 marca, no decide.

### T10. Fotografiar o reenviar un QR de visita

* **Prevención:** el QR de la invitación es de un solo uso y con ventana. Se invalida en el primer escaneo válido. Con G3 el QR de credencial rota en pantalla.
* **Detección:** segundo uso detectado al sincronizar.
* **Respuesta:** la visita duplicada se marca y recepción comprueba a la persona.
* **Residual:** si el primer escaneo es del atacante, el visitante legítimo encuentra «ya usada». Recepción lo resuelve.

### T11. Enumeración y fuerza bruta de tokens y códigos

* **Prevención:** tokens de 128 bits o más, códigos de seis cifras solo como segundo factor con límite de cinco intentos y bloqueo del pase, y respuestas idénticas ante token inexistente o caducado.
* **Detección y respuesta:** alerta por intentos fallidos y revocación automática del pase tras el límite.

### T12. Uso de los pases para trabajo irregular

El riesgo es legal más que técnico: que se emitan pases a personas que trabajan sin alta (auditoría legal, **R** interno).

* **Prevención:** atestaciones obligatorias en la emisión, texto de uso aceptable en los Términos, y tope de 24 horas.
* **Detección:** patrón de la misma persona con muchos pases repetidos, informe al administrador y al responsable designado por el cliente. No se informa a terceros ni a autoridades por iniciativa de OpskrOn.
* **Respuesta:** OpskrOn se atiene al contrato. Un abogado debe definir qué hace OpskrOn ante un uso abusivo de los Términos (derecho de suspensión, conservación de la prueba). Ver `06_legal_y_datos.md`.

### T13. Manipular el recuento de evacuación

* **Prevención:** marcas con autor y hora, instantánea congelada al iniciar, un único pase de lista activo por sede.
* **Detección:** cambios de marca posteriores con motivo, discrepancias con la hoja en papel.
* **Residual:** quien no pasó por un punto de registro no está en la lista.

### T14. Acceso indebido de personal de OpskrOn

* **Prevención:** el SuperAdmin no tiene política de lectura sobre tablas de negocio, el soporte pide autorización del cliente, el acceso a producción exige doble control, y las acciones del rol quedan en el libro. Es el punto abierto de seguridad operativa de la auditoría C (hallazgo C4, **R** interno).
* **Detección:** revisión periódica del registro de soporte.
* **Residual:** abierto en G1 a G4 según el modelo de amenazas general, que solo lo cierra en G5.

## 7. Protección de datos de terceros: diseño

### 7.1 Datos por finalidad

| Dato | Finalidad | Cuándo se recoge | Retención propuesta (NV) |
|---|---|---|---|
| Nombre y apellidos del visitante | Control de acceso, seguridad y recuento | Preregistro o llegada | 30 días tras la salida |
| Empresa del visitante | Identificar el motivo | Opcional | 30 días tras la salida |
| Contacto de preregistro | Entregar la invitación | Preregistro | 24 horas tras la visita |
| Documento exhibido | Comprobación visual | Recepción | No se guarda, solo la marca «comprobada» |
| Número de documento | Opcional si el cliente lo exige | Recepción | Cifrado, igual retención que el nombre |
| Hora de entrada y salida, zona, anfitrión | Seguridad y recuento | Automático | 30 días, o la que fije el cliente |
| Marca de aceptación del aviso | Evidencia de información | Automático | Igual que la visita |
| Fotografía | Solo si el cliente la activa | Recepción | Mínima, hasta la salida más un margen corto |

No hay un plazo legal general localizado para los registros de visitas. El único dato encontrado es un registro de una administración autonómica que fija 30 días desde la recogida para los visitantes de su propio edificio (resultado de búsqueda, **R**). Por analogía, el artículo 22.3 de la LOPDGDD fija un máximo de un mes para las imágenes de videovigilancia, salvo conservación para acreditar actos contra personas, bienes o instalaciones (**V**). Ni lo uno ni lo otro es una norma para registros de visitas. El plazo por defecto de 30 días es una propuesta que el abogado debe confirmar (decisión abierta 3).

### 7.2 Medidas

* **Aviso en dos capas**, con la primera en el quiosco y en el cartel de la entrada y la segunda accesible desde el enlace o un código QR (artículo 11 de la LOPDGDD, **V**, permite dar la información básica y remitir al resto).
* **Cifrado** de campo para los datos personales, y cifrado del almacenamiento local de los puntos de registro.
* **Pseudonimización** en el libro (apartado 8).
* **Pantallas que no exponen** datos de otros visitantes.
* **Información al sustituto** con el aviso del artículo 14 del RGPD, porque sus datos los dio el cliente.
* **Derecho de acceso** del visitante (artículo 15, **V**): L5 ofrece la exportación de los datos de una persona al administrador del cliente, que verifica la identidad de forma manual, porque los visitantes no tienen cuenta.
* **Evaluación de impacto**: OpskrOn aporta una plantilla por línea. La decide el cliente, que es el responsable (artículo 35, **V**, se exige cuando hay alto riesgo, y la lista de la AEPD no se ha leído, **NV**).
* **Registro de lecturas** de datos personales y revisión periódica.

## 8. Retención y borrado sin romper el libro inmutable

El conflicto es real: el libro es de solo inserción y el derecho de supresión y el principio de limitación del plazo (artículos 17 y 5.1.e del RGPD, **V**) obligan a poder borrar. La solución propuesta, que debe validar un DPO o abogado (decisión abierta 4), separa lo que se borra de lo que no.

1. **El libro solo guarda referencias opacas y un compromiso.** El evento contiene el identificador de la visita, tipos y tiempos, y un compromiso del tipo `HMAC(clave_registro, forma_canónica_de_los_datos_personales)`. El hash de la cadena se calcula sobre el evento con ese compromiso.
2. **Los datos personales viven en `visitor_pii`**, cifrados con una clave propia de cada registro, guardada en una tabla de claves que sí se puede borrar.
3. **Borrado criptográfico.** Al vencer la retención o atender una supresión, un trabajo del servidor destruye la clave del registro y elimina la fila de `visitor_pii`. El compromiso del libro queda sin clave y no puede relacionarse con una persona. La cadena de hashes sigue válida porque el evento no cambió.
4. **Constancia.** Se inserta un evento `subject_erasure_applied` con una referencia opaca y se actualiza el registro del trabajo de retención.
5. **Verificación.** Una prueba de aceptación comprueba que, tras el borrado, el verificador de hashes sigue pasando y que ninguna consulta devuelve datos personales (L5-S-18).

**Cosas que el borrado criptográfico no cubre y que se dejan abiertas:** si un compromiso con la clave destruida sigue considerándose dato personal según la interpretación de la autoridad (**NV**, auditoría legal), copias de seguridad que contengan la clave antes del borrado, y el plazo en que las copias dejan de contenerla. La política de copias debe rotar a un plazo que no exceda al de la retención más un margen.

**Excepciones de conservación.** El artículo 17.3 permite no suprimir cuando el tratamiento sea necesario para cumplir una obligación legal (**V**, letra b del texto leído). Si una visita se vincula a un accidente o a una reclamación, el cliente puede ordenar la «retención por incidencia» de ese registro con motivo y autor, que suspende el borrado de esa visita y queda en el libro. El bloqueo de datos del artículo 32 de la LOPDGDD se menciona en el artículo 22 de la misma ley (**V** para la mención, **NV** para su alcance aquí). El abogado decide cómo se aplica.

**Datos del sustituto y del autorizante.** La persona sustituta es un trabajador del cliente y su fichaje sigue la retención del registro de jornada de L1, que el plan de negocio sitúa en cuatro años (**R** interno). La identidad del autorizante es un dato laboral del propio cliente. Si ese usuario se da de baja, su nombre visible puede seudonimizarse y su identificador interno permanece, porque es la base de la responsabilidad.

## 9. Auditoría

* **Libro de acciones de administración**: emisión, revocación, cambios de política y plantillas, delegaciones de permiso, exportaciones, derechos de visitantes, activaciones de flags, accesos de soporte.
* **Registro de lecturas** de datos personales de terceros, con quién, cuándo y para qué.
* **Vista del auditor temporal**: solo lectura, con periodo, nombres enmascarados por defecto, y verificador de hashes.
* **Exportación verificable** del registro de pases con sus autorizantes, que el cliente puede entregar a quien se lo requiera.
* **Alertas** del apartado 6, con cola de excepciones y revisión humana. L5 marca y nunca sanciona: ninguna consecuencia laboral depende solo de una alerta de L5, en línea con la cautela sobre decisiones automatizadas que señala la auditoría legal (artículo 22 del RGPD, **R** interno).

## 10. Fotografía y reconocimiento: postura por defecto

La fotografía de un visitante es una práctica sensible. Sirve para imprimir un badge o para que el anfitrión lo reconozca, pero amplía el volumen de datos, puede captar a terceros y abre la puerta a usos distintos de la finalidad inicial.

* **Postura por defecto:** la fotografía está desactivada. La plantilla de plataforma no la ofrece.
* **Activación excepcional:** solo con el flag de plataforma, con la declaración del cliente de que ha hecho su evaluación de impacto y con un aviso específico en el quiosco. Se toma al llegar, se muestra en el badge, se borra al salir más un margen corto y no se conserva en el libro.
* **Reconocimiento facial o comparación con foto de documento:** no se ofrece en L5. El artículo 9.1 del RGPD prohíbe el tratamiento de datos biométricos para identificar de forma unívoca, y el criterio del modelo de presencia es biometría desactivada por defecto y siempre con alternativa. Si un cliente lo pidiera, requiere una decisión de producto propia, evaluación de impacto, base jurídica y revisión jurídica previa, y no entra en este paquete.
* **Qué es dato biométrico** depende del tratamiento técnico y no de la imagen en sí. Esa distinción no se ha leído en fuente oficial y es **NV**.

## 11. Dispositivos y claves

* Cada punto de registro y cada dispositivo de sustituto se registran con clave propia. El servidor guarda solo la clave pública. El mecanismo concreto (WebCrypto no exportable o WebAuthn) sigue abierto en CLAUDE.md, sección 12, y L5 lo hereda. En iPhone, la clave WebCrypto se pierde si el usuario borra los datos del sitio (plan de negocio, **R** interno), y el pase prevé la reemisión.
* La clave que firma la invitación y el pase es del servidor y diversificada por sede. Cada sede tiene una clave pública para validar sin red. La rotación de claves y el procedimiento de revocación de una clave de firma se definen en el diseño del motor común.
* Los tokens de reclamación y las invitaciones se guardan como hash. Nunca se registran en claro en logs ni en el sistema de errores.

