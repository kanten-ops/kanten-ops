# L5, producto, roles y pantallas

Todas las cifras, plazos y umbrales de este documento son propuesta de OpskrOn sin validar con clientes (**NV**), salvo los que citan una fuente. Los diagramas están en `diagramas/`.

## 1. Principios de producto

1. **Registrar y marcar antes que bloquear**, como en el resto de OpskrOn. L5 solo bloquea donde el cliente lo pide de forma expresa: pases de ventana fija y zonas con aprobación obligatoria del anfitrión.
2. **Mínimo de datos del tercero.** Un visitante no tiene relación laboral con el cliente. Se pide lo necesario para el fin de seguridad y control de acceso, y se conserva poco tiempo (apartado 7 de `03_datos_y_seguridad.md`).
3. **El servidor decide.** Quién emite, cuándo caduca, si un pase sigue vigente y qué tenant es el dueño del dato lo fija el servidor a partir del claim firmado del JWT. Nada de lo que envía la aplicación se toma como dato de confianza.
4. **Todo pase caduca.** El tope de 24 horas es de plataforma. El cliente puede acortarlo, nunca alargarlo. Prolongar una suplencia exige un pase nuevo con su propio autorizante.
5. **Sin red, comportamiento definido.** Cada pantalla y cada regla dice qué hace cuando no hay conexión (apartado 4).
6. **Evidencia con límite honesto.** L5 prueba que un punto de registro registrado emitió un evento y que nadie lo alteró después. No prueba que la persona que dice llamarse así lo sea, salvo que el cliente añada una comprobación de documento en recepción.
7. **Vocabulario neutro.** Sede, zona, trabajador, visitante, pase, evento. Sin términos de un solo sector.

## 2. Roles y permisos

Los roles de CLAUDE.md (Operario, Supervisor, Dispatcher o Call Center, Admin del Tenant, SuperAdmin de plataforma) se amplían con perfiles del cliente final que ya figuran en el marco de dimensiones (Encargado de centro, Prevención de riesgos, Auditor o inspector temporal). Recepción y Anfitrión no son roles nuevos: son permisos que el administrador asigna a un Operario o Supervisor y que se limitan a una sede o zona.

| Capacidad | Visitante | Anfitrión | Recepción | Encargado de centro | Prevención | Admin del tenant | Sustituto con pase | Auditor temporal | SuperAdmin plataforma |
|---|---|---|---|---|---|---|---|---|---|
| Registrarse por sí mismo | Sí | n/a | n/a | n/a | n/a | n/a | n/a | n/a | No |
| Crear preregistro e invitación | No | Sí, para sus visitas | Sí | Sí | No | Sí | No | No | No |
| Ver lista de presentes de la sede | No | Solo sus visitas | Sí | Sí | Sí, por zona | Sí | No | Solo lectura con periodo | No |
| Ver identificación completa de un visitante | No | Sus visitas | Sí, mientras está dentro | Sí | Sí, por zona | Sí | No | Según política del cliente | No |
| Cerrar o corregir una visita | No | Sus visitas | Sí, con motivo | Sí, con motivo | No | Sí, con motivo | No | No | No |
| Lanzar pase de lista de emergencia | No | No | Sí | Sí | Sí | Sí | No | No | No |
| Emitir un pase temporal | No | No | No | No, salvo delegación | No | Sí, con confirmación reforzada | No | No | No |
| Revocar un pase | No | No | Sí, de la sede | Sí, de la sede | Sí | Sí | No | No | Solo por kill switch de dispositivo |
| Ver quién autorizó un pase | No | No | Sí | Sí | Sí | Sí | No | Sí | Solo en soporte registrado |
| Cambiar política y plantillas | No | No | No | No | No | Sí | No | No | Solo la plantilla de plataforma |
| Exportar datos de un visitante por petición de derechos | No | No | No | No | No | Sí | No | No | No |

Reglas de diseño sobre esta matriz:

* **El permiso `emitir_pases` es nominativo.** Por defecto solo lo tiene el Admin del tenant. Delegarlo en un administrador de sede es una decisión del cliente que queda registrada como cambio de política. Es la decisión abierta 1 del resumen.
* **El SuperAdmin de plataforma no emite pases ni ve datos de negocio.** El soporte accede solo con una autorización temporal del cliente, registrada en el libro, siguiendo la regla de CLAUDE.md de que el SuperAdmin no accede a datos de negocio salvo soporte registrado (marco de dimensiones, **R** interno).
* **Un administrador no puede emitirse un pase a sí mismo.** El sistema compara el contacto del sustituto con el del emisor y rechaza el caso evidente. No lo resuelve del todo (amenaza T3 en `03_datos_y_seguridad.md`).

## 3. Flujos por rol

### 3.1 Visitante con preregistro

1. El anfitrión crea la visita: nombre del visitante, empresa opcional, fecha, ventana horaria, zona o zonas permitidas, motivo del catálogo y correo del visitante.
2. El sistema envía por correo la invitación, que contiene un código QR y un enlace de un solo uso con el aviso informativo de la primera capa (artículo 14 del RGPD, **V**: información dentro de un mes y a más tardar en la primera comunicación con el interesado).
3. El visitante llega. En el quiosco de recepción o en el móvil de la persona de recepción, escanea el QR. El punto de registro valida la firma del código, la ventana y que no se haya usado.
4. Se muestra la segunda capa de información, el visitante acepta la lectura del aviso y confirma que los datos son correctos. Si la política lo pide, la persona de recepción comprueba el documento sin copiarlo y marca «identificación comprobada».
5. El sistema avisa al anfitrión. Si la zona exige aprobación, la visita queda «pendiente de anfitrión» y el visitante espera.
6. Se entrega la credencial de visita: QR en pantalla o badge, y, en Reforzado, tarjeta NFC de visita que se devuelve a la salida.
7. A la salida, el visitante escanea el QR o la tarjeta, o la recepción lo cierra. Si no se registra salida, la visita se cierra de forma automática con el estado «salida no confirmada» al terminar la ventana más un margen.

### 3.2 Visitante en el momento, sin invitación

1. En la tablet de recepción, la pantalla ofrece «Soy visitante» y «Tengo invitación».
2. Pide nombre y apellidos, empresa opcional, motivo y anfitrión. El anfitrión se elige de una lista que muestra solo el nombre de pila y el departamento, y solo de la sede, para que la pantalla no sirva para recorrer la plantilla.
3. Se muestra el aviso en dos capas y se pide la confirmación.
4. Se notifica al anfitrión por la notificación de la aplicación y, si no la abre en el plazo que fije la política, por correo. SMS al anfitrión solo si el tenant lo activa.
5. A partir de aquí, igual que en el flujo anterior.

### 3.3 Anfitrión

El anfitrión ve «Mis visitas de hoy» con estado: esperada, llegada pendiente de confirmación, dentro, salida registrada, cerrada automáticamente. Puede confirmar o rechazar una llegada, cambiar la zona permitida dentro de lo que la política le deja, y cerrar la visita. No ve a los visitantes de otros anfitriones.

### 3.4 Recepción y encargado de centro

Recibe visitantes en la tablet o con su móvil, ve la lista de presentes, resuelve llegadas sin registro, cierra visitas con motivo y lanza el pase de lista de emergencia. Si el punto de registro no tiene red, sigue trabajando con la lista descargada (apartado 4).

### 3.5 Administrador del tenant

Configura la política, las plantillas y los avisos. Emite y revoca pases. Atiende peticiones de derechos de visitantes con la herramienta de exportación y borrado. Revisa la cola de excepciones (visitas sin salida, pases con eventos fuera de ventana, SMS fallidos) y el registro de acciones de administración.

### 3.6 Sustituto con pase

El sustituto es un trabajador de empresa que cubre un puesto. El flujo completo está en el diagrama `diagramas/flujo_pase_temporal.svg`.

1. **Emisión.** El administrador abre «Emitir pase temporal» y rellena: nombre del sustituto, contacto (correo o teléfono), sede, zonas, duración de 1 a 24 horas, motivo del catálogo (baja, vacaciones, refuerzo, otro), relación con el cliente (propio de otra sede, contratación directa, empresa de trabajo temporal, subcontrata, autónomo, **informativo y declarado por el cliente**) y las atestaciones del apartado 5.3. La aplicación pide confirmación reforzada con el passkey del administrador (verificación de usuario) antes de enviar.
2. **Entrega.** El sustituto recibe el pase por el canal elegido (apartado 5.2). Recibe un enlace de reclamación de un solo uso con caducidad corta.
3. **Reclamación.** Abre el enlace en su móvil. La aplicación crea una clave de dispositivo no exportable y la liga al pase. Si el tenant lo exige, también un passkey o un código de seis cifras que el administrador comunicó por otra vía. Desde ese momento el enlace ya no sirve.
4. **Requisitos previos.** Antes de activarse, el sustituto ve el aviso informativo de sus datos (artículo 14 del RGPD, **V**: sus datos los ha dado el cliente, no él) y, si el cliente lo configuró, la información de riesgos del puesto que el cliente cargó. Debe confirmar que la ha recibido. La confirmación se registra. Es una evidencia de entrega y no sustituye la formación (apartado 3 de `06_legal_y_datos.md`).
5. **Uso.** Con el pase activo, el sustituto ficha en L1 con el método que la sede tenga (A a H). Cada evento lleva la referencia al pase. Ve una sola pantalla: estado del pase, cuenta atrás hasta la caducidad, botón de entrada y salida y las tareas de la sede si L3 está activa. No ve otros trabajadores ni visitantes.
6. **Fin.** El pase caduca a la hora fijada por el servidor, o se revoca antes. Después solo se pueden registrar eventos pendientes anteriores a la caducidad que estaban en la cola.

### 3.7 Prevención de riesgos

Ve presentes por zona con el motivo de acceso, comprueba que un pase tiene los requisitos previos confirmados, y lanza o supervisa el pase de lista. En zonas de nivel alto puede exigirse que el pase del sustituto incluya la aprobación de Prevención antes de activarse (doble aprobación).

### 3.8 Auditor o inspector temporal

Recibe acceso de solo lectura con periodo, a través del propio cliente. Ve el registro de pases con su autorizante, los eventos y el verificador de hashes. Por defecto el nombre completo de los visitantes aparece enmascarado y solo se revela si la política del cliente lo permite.

## 4. Pantallas, contenido y estados

Cada pantalla se describe con su contenido, sus estados normales y su estado sin red. «Sin red» significa que el dispositivo no puede hablar con el servidor, no que haya fallado la tablet.

### P1. Inicio del quiosco de visitas (tablet de recepción, modo kiosco)

* **Contenido.** Logotipo del cliente, dos botones grandes («Soy visitante», «Tengo invitación»), aviso de privacidad abreviado con enlace a la segunda capa, indicador discreto de conexión y de hora de última sincronización, y acceso de recepción con PIN.
* **Estados.** Normal. Inactivo: vuelve al inicio a los 60 segundos y borra cualquier dato tecleado. Dispositivo revocado: pantalla bloqueada con el texto «Este terminal no está autorizado» y sin datos locales.
* **Sin red.** Funciona. Muestra «Modo sin conexión, los avisos se enviarán más tarde». Las invitaciones se validan con la lista del día descargada y con la firma del código. Los registros se guardan en la cola cifrada.

### P2. Formulario de visita

* **Contenido.** Nombre y apellidos, empresa opcional, motivo (catálogo del tenant), anfitrión (lista mínima de la sede), zona deseada si la política la pide, campo de identificación según política, casilla de lectura del aviso.
* **Estados.** Validación en el campo. Enviado. Error genérico sin datos del sistema.
* **Sin red.** Guarda la visita con estado «sin confirmar por servidor». Si la zona exige aprobación del anfitrión, la pantalla indica que recepción debe autorizar de forma manual con su PIN. Esa autorización manual queda como evento con el identificador de recepción.

### P3. Escáner de invitación o credencial

* **Contenido.** Visor de cámara, instrucciones y resultado en tres colores con texto (válida, caducada, ya usada).
* **Estados.** Válida. Fuera de ventana. Ya usada. Firma no reconocida. Revocada.
* **Sin red.** Valida firma y ventana en local y comprueba el conjunto de códigos usados guardado en el dispositivo. Los códigos usados en otro punto de registro durante la desconexión no se pueden ver: el servidor detectará la repetición al sincronizar y la marcará (amenaza T1).

### P4. Aviso al anfitrión

* **Contenido.** «Tu visita X ha llegado a la recepción de Y», botones Confirmar, Rechazar, Bajo a recibirla. Muestra solo nombre y empresa.
* **Estados.** Pendiente. Confirmada. Rechazada. Sin respuesta, con escalado a la recepción.
* **Sin red del anfitrión.** El aviso se entrega al recuperar la conexión. Recepción lo ve como «sin respuesta» y puede llamar por teléfono o autorizar con PIN.

### P5. Lista de presentes (recepción, encargado, prevención)

* **Contenido.** Filtros por sede y zona, tabla con persona, tipo (visitante, contratista, sustituto con pase, trabajador), anfitrión o responsable, hora de entrada, hora prevista de salida, estado y calidad del dato. Cabecera con el total y la hora de la última sincronización.
* **Estados.** En vivo. Dato con antigüedad, con aviso en color y texto cuando la última sincronización supera el umbral del tenant (propuesta 15 minutos). Lista vacía.
* **Sin red.** Muestra los datos del último estado descargado más los registros locales del propio dispositivo, con el aviso de antigüedad. Es la base del pase de lista (P7).

### P6. Emitir pase temporal (administrador)

* **Contenido.** Formulario del apartado 3.6 punto 1, resumen de la cuota de pases del mes, y vista previa de lo que se va a registrar («Autoriza: nombre del administrador, rol, hora, método de confirmación»).
* **Estados.** Borrador. Pendiente de segunda aprobación, si la política la exige. Enviado. Cuota agotada. Canal no disponible. Rechazado por la política, con motivo.
* **Sin red.** No se puede emitir. Emitir un pase es una acción de seguridad y exige el servidor. La pantalla ofrece, como alternativa, el flujo de suplente con cuadrilla (modelo G): el supervisor recoge el fichaje del sustituto como evento de supervisor con nota, y L5 genera el pase al recuperar la red, con la hora del evento original.

### P7. Pase de lista de emergencia

* **Contenido.** Lista de la sede agrupada por zona, con tres botones por persona (localizado, no localizado, ausente), totales y botón de imprimir hoja de evacuación. La hoja la genera el propio dispositivo y está disponible sin red.
* **Estados.** Activo. Cerrado, con resumen y quién lo cerró. Con avisos de personas con «salida no confirmada» reciente, que se marcan como «posible presente».
* **Sin red.** Imprescindible: funciona con la lista local, con el aviso de antigüedad, y guarda los marcados en la cola. Sincroniza al volver la red. El papel es la vía manual definitiva.

### P8. Pantalla única del sustituto

* **Contenido.** Nombre de la sede, estado del pase (vigente, caduca en 03:12), botón de entrada y salida, enlace a la información de riesgos recibida.
* **Estados.** Pendiente de reclamar. Pendiente de requisitos. Vigente. Caducando en menos de 15 minutos. Caducado. Revocado.
* **Sin red.** Comprueba la ventana con la firma del pase y la hora estimada con el ancla del servidor. Si el dispositivo lleva más de N minutos sin sincronizar (propuesta 120, configurable) el pase se pausa en local con el texto «Conecta para continuar». Los eventos registrados antes de la pausa se conservan y se envían al volver la red (apartado 5.5).

### P9. Cola de excepciones del administrador

Visitas sin salida, pases con eventos en cuarentena, entregas fallidas, intentos de reclamación repetidos y avisos de anomalía (apartado 5 de `03_datos_y_seguridad.md`). Cada fila ofrece una acción y exige un motivo.

### P10. Derechos de visitantes

Búsqueda por nombre y rango de fechas dentro de la sede y la retención vigente, vista del conjunto de datos del visitante, exportación y borrado. Exige que el administrador confirme que ha verificado la identidad del solicitante. Sin red no está disponible.

## 5. El pase temporal con detalle

### 5.1 Ciclo de vida

Estados: **borrador, emitido, entregado, reclamado, activo, caducado, revocado, sustituido.** Las transiciones son eventos del libro, nunca ediciones. «Caducado» se deriva de la hora de fin fijada en la emisión, y el servidor lo registra en una barrida periódica solo para auditoría. «Sustituido» ocurre cuando el administrador reemite por pérdida de teléfono: el pase anterior pasa a revocado y el nuevo lleva referencia al anterior.

### 5.2 Canales de entrega

| Canal | Cómo funciona | Fortaleza | Debilidad | Uso por defecto |
|---|---|---|---|---|
| QR entregado en persona | El administrador o el supervisor muestra un QR de reclamación en su pantalla y el sustituto lo escanea | No viaja por redes de terceros. Se puede ver quién lo reclama | Exige presencia del emisor | Preferido en la misma sede |
| Enlace por correo | Correo con el enlace de reclamación de un solo uso | Sin coste por mensaje significativo, trazable | Retraso o filtrado de correo. La cuenta de correo puede estar comprometida | Estándar |
| Passkey | El sustituto registra un passkey en la reclamación y lo usa para activar | Resiste reenvío y suplantación | Requiere compatibilidad. El comportamiento en iPhone sin la PWA instalada no está verificado (**NV**) | Opción Reforzado |
| SMS | Mensaje de texto con enlace | Llega a quien no usa correo. Rápido en general | Coste por mensaje, entrega no garantizada, SIM swap, previsualización de enlaces por el operador, fraude por tráfico inflado | Solo suplencias urgentes, con tope |
| Tarjeta NFC en terminal | El sustituto recibe una tarjeta del cliente emparejada al pase, sin móvil | Funciona sin móvil personal | Hardware y devolución | Reforzado, para quien no tenga móvil |

**Riesgo de coste y de fiabilidad del SMS.** El coste de referencia de 0,07 a 0,09 euros por mensaje es **R** interno y el plan advierte que L5 pasa a margen negativo si todos los visitantes van por SMS. Además del coste, el SMS tiene tres riesgos de fiabilidad que el diseño asume: no se garantiza que llegue en el minuto en que el cliente lo necesita (**NV**), un atacante puede provocar envíos masivos para encarecer la factura (tráfico inflado, amenaza T6), y el teléfono ligado a una línea sigue siendo suplantable por cambio de SIM (**R** interno, modelo de presencia, sección 2.1). Por eso L5 aplica estas reglas:

1. El SMS **no se usa con visitantes**. La invitación del visitante va por correo o se entrega al llegar.
2. En pases de sustitutos, el SMS solo se envía si el administrador lo elige, con un máximo de dos envíos por pase y un tope mensual por tenant que fija la plantilla (propuesta: el doble de la cuota de pases).
3. Al llegar al 80 % del tope el administrador recibe un aviso. Al 100 % el canal SMS se desactiva y la pantalla ofrece correo, QR en persona o tarjeta.
4. Se pide el teléfono con validación de formato y de país permitido por el tenant, y se limita la tasa por tenant y por destino para frenar el abuso.
5. El consumo de SMS se contabiliza por tenant para poder repercutirlo, como ya recoge el plan para controlar el coste.
6. El registro de entrega guarda el resultado del envío y el coste, sin guardar el texto con el enlace.

### 5.3 Atestaciones y requisitos previos

Para que OpskrOn no aparezca como instrumento para trabajar sin alta (hallazgo de la auditoría legal, **R** interno), la emisión exige que el administrador marque, con el texto de los Términos vigentes:

* **Atestación de alta.** «Confirmo que la relación laboral o mercantil de esta persona con mi empresa se ha formalizado conforme a la normativa aplicable antes de que empiece a trabajar.» Es una declaración del cliente. OpskrOn no la verifica y lo dice en pantalla.
* **Atestación de información preventiva.** «Confirmo que esta persona recibirá la información de riesgos de la sede antes de empezar.» El pase puede exigir que el sustituto confirme haberla recibido.
* **Referencia interna opcional.** Un texto libre breve para que el cliente enlace el pase con su propio expediente. No se piden contratos ni documentos.

Si el administrador no marca las casillas, el sistema no emite el pase. Lo que no puede hacer es comprobar que lo declarado sea cierto. La responsabilidad laboral y legal es del cliente, conforme a CLAUDE.md, sección 6, y la aceptación de los Términos por tenant es condición para activar L5 (apartado 1 de `04_puesta_en_marcha_y_soporte.md`).

### 5.4 Caducidad y revocación

* **Caducidad.** La hora de fin se calcula en el servidor como hora de emisión más duración, con tope de 24 horas. El token del pase lleva la ventana firmada. El servidor acepta eventos dentro de la ventana según la hora estimada del evento, nunca según el reloj del dispositivo (modelo de tiempo del modelo de presencia, sección 5).
* **Sin ampliación.** No existe «ampliar pase». Una suplencia que continúa necesita un pase nuevo y un nuevo autorizante.
* **Revocación.** El administrador, la recepción de la sede o Prevención revocan con un botón y motivo. Con red, el servidor rechaza cualquier evento posterior y envía una orden a los dispositivos conectados. Objetivo del piloto: efecto en menos de 60 segundos, alineado con el criterio del kill switch del plan de pruebas del modelo C (**NV**).
* **Sustitución por pérdida.** Revoca el pase anterior y emite otro, con referencia cruzada.

### 5.5 Comportamiento sin red del pase

La revocación no puede llegar a un dispositivo sin conexión. El diseño lo acepta y lo acota con cuatro medidas:

1. **Ventana corta.** El tope de 24 horas limita el daño.
2. **Pausa por silencio.** El pase se pausa en el dispositivo si no sincroniza durante el plazo configurado.
3. **Cuarentena, no borrado.** Al sincronizar, el servidor compara la hora estimada de cada evento con la hora de revocación o de fin. Si es posterior, el evento va a cuarentena visible al administrador, no se descarta ni se acepta en silencio (regla del modelo de presencia, sección 5, punto 4). Los eventos anteriores a la revocación se aceptan aunque lleguen tarde.
4. **Puntos de registro fijos con lista de revocados.** Los terminales de recepción descargan la lista de pases revocados y la actualizan en cada sincronización. Un terminal sin red usa la última lista y la muestra con su antigüedad.

El resultado esperable es que un pase revocado con el sustituto sin cobertura pueda generar eventos durante un tiempo, que quedarán marcados. La evidencia lo muestra, y el cliente decide.

### 5.6 Vínculo con L1

El fichaje del sustituto es un evento de L1 con tres campos propios: `pass_id`, `pass_issuance_id` y la marca `origen = pase`. El motor de política de L1 trata ese origen con reglas propias del tenant, por ejemplo exigir al menos el nivel G3 en la zona donde trabaja. El pase no da más permisos que los de su zona. Las horas del sustituto van al registro de jornada del cliente como cualquier otro evento, y el registro de jornada es obligación del cliente (artículo 34.9 del Estatuto de los Trabajadores, **R** interno). A efectos del plan comercial, un sustituto con pase de 24 horas o menos no cuenta como trabajador activo salvo que repita más de tres veces al mes (**NV**, plan de negocio).

## 6. Modelos de captura y garantía en L5

La escala G1 a G5 describe la fuerza de la evidencia de presencia de un trabajador. En L5 se aplica por analogía al evento de acceso (propuesta **NV**):

| Garantía | Visitante | Sustituto con pase |
|---|---|---|
| G1 | Autodeclaración en QR fijo de la sede, sin comprobación de anfitrión. Solo zonas públicas. | No se permite, el pase exige al menos G2. |
| G2 | Registro en tablet de la sede con aviso al anfitrión, reglas de anomalía y cola de revisión. | Pase con clave de dispositivo, geocerca puntual y reglas de anomalía. |
| G3 | QR de visita de un solo uso con ventana corta y firma, leído por un punto registrado (variante del modelo B). Es el nivel mínimo recomendado para zonas internas. | Pase con QR rotativo en la sede (modelo B) más clave de dispositivo. |
| G4 | Tarjeta NFC de visita en terminal registrado (modelo D o H, tarjeta NTAG 424 DNA con SDM). | Placa NFC y móvil Android (modelo C), o tarjeta del cliente en terminal (D o H). |
| G5 | G4 más ancla local y corroboración del control de accesos del cliente (modelos E y F) y sello de lote. | Idem. |

Las propiedades de la etiqueta NTAG 424 DNA que usa el nivel G4 se toman de la reverificación del informe G de la auditoría: el mensaje de la etiqueta lleva un código de autenticación simétrico (CMAC) y no una firma con no repudio, el contador es de 24 bits y su primer valor emitido es 1 (**V**, hoja técnica y nota de aplicación de NXP leídas por el verificador). Los paquetes de los modelos C, D y H detallan el hardware y la instalación y no se repiten aquí.

Limitación declarada para el cliente: ningún nivel prueba la identidad civil del visitante. G4 y G5 prueban que una credencial concreta se presentó en un punto concreto. Prestar la credencial sigue siendo posible y se mitiga con la comprobación visual de recepción.

## 7. Configuración en tres niveles

Las reglas son datos versionados, no código (CLAUDE.md, sección 11). Los tres niveles son plataforma, tenant y sede. Cada nivel hereda del anterior y solo puede endurecer lo que el nivel superior fije como mínimo de seguridad.

| Parámetro | Plantilla de plataforma (valor propuesto) | Quién lo cambia | Límite |
|---|---|---|---|
| Duración máxima del pase | 24 horas | Tenant puede bajarla | No supera 24 horas, tope de plataforma |
| Duración por defecto del pase | 8 horas | Tenant, sede | 1 a 24 horas |
| Confirmación reforzada de emisión | Passkey con verificación de usuario | Tenant puede añadir segunda aprobación | No puede quitarse |
| Segunda aprobación de pase | Desactivada en Esencial, opcional en Reforzado, activada por defecto en Crítico | Tenant | Por zona |
| Pausa por silencio del pase | 120 minutos | Tenant, sede | 15 a 480 minutos |
| Canal SMS | Desactivado | Tenant | Tope mensual obligatorio |
| Tope mensual de SMS | Doble de la cuota de pases | Tenant | Máximo fijado por plataforma |
| Identificación del visitante | Nombre y empresa declarados | Tenant, sede | Documento solo exhibido, no copiado. Número cifrado como opción |
| Fotografía del visitante | Desactivada | Plataforma activa el flag, tenant la activa | Exige declaración de evaluación de impacto |
| Reconocimiento facial | No existe en L5 | Nadie | n/a |
| Aprobación del anfitrión | Solo zonas marcadas como restringidas | Tenant, sede, zona | n/a |
| Cierre automático de visita | Fin de ventana más 60 minutos | Tenant, sede | 15 a 480 minutos |
| Retención de datos identificativos del visitante | 30 días tras la salida | Tenant | Ver apartado 7 de `03_datos_y_seguridad.md` |
| Retención del contacto de preregistro | 24 horas tras la visita | Tenant | Hasta el mínimo que fije la plantilla |
| Antigüedad máxima de dato en lista de presentes | 15 minutos | Tenant, sede | n/a |
| Texto informativo | Plantilla OpskrOn en castellano, versionada | Tenant, sede | La versión aceptada se registra |

Las plantillas se llaman «Oficina con recepción», «Obra o industria con contratistas», «Sede desatendida con suplencias» y «Zona restringida». Cada una es una versión de plataforma con número. Si OpskrOn publica una versión nueva, los tenants conservan la suya hasta aceptar la actualización tras ver la vista previa de impacto, con vigencia futura y sin efecto retroactivo (plan de negocio, sección 3, **R** interno). Cada cambio de política es un evento del libro con autor.

## 8. Evacuación y recuento

La lista de presentes se alimenta de entradas y salidas de visitantes, de pases activos y, si L1 está activa, de los fichajes de trabajadores. En una evacuación:

1. Recepción, encargado o Prevención pulsa «Iniciar pase de lista». Esto crea un evento de inicio con la hora.
2. El dispositivo congela una instantánea de la lista, con la hora y la antigüedad del dato, y ofrece marcar cada persona como localizada, no localizada o ausente.
3. Las personas con «salida no confirmada» en las últimas horas aparecen como «posibles presentes», porque un cierre automático puede ocultar a quien sigue dentro.
4. Se puede imprimir una hoja de evacuación desde el propio dispositivo, sin red.
5. Al cerrar, se registra el resultado y quién lo cerró.

**Límite declarado:** L5 ayuda al recuento. No es un sistema de alarma ni sustituye al plan de emergencia, a los puntos de reunión ni al procedimiento del cliente. L6 está aplazada y no se promete aquí ninguna respuesta ante emergencias (plan de negocio, sección 2). Si una persona entró sin pasar por un punto de registro, no figura en la lista. El texto de ayuda lo dice.

## 9. Casos

### Casos simples

* **S1. Oficina pequeña con recepción.** Plantilla «Oficina con recepción». Tablet, correo de invitación, aviso al anfitrión, retención de 30 días. Esencial, G2.
* **S2. Limpieza multicentro, suplencia de última hora.** Un solo administrador del tenant emite pases por QR o correo, con placa NFC en la sede (modelo C). Reforzado, G4 en Android. No hay visitantes en la mayoría de centros: L5 se usa solo para pases.
* **S3. Visita puntual en una sede desatendida.** El anfitrión recibe al visitante con su móvil y escanea la invitación. La sede no tiene tablet.

### Casos complejos

* **C1. Industria con contratistas diarios.** Más de cien entradas al día, requisitos previos por zona (formación e información de riesgos confirmada), lista de presentes por zona para Prevención, terminal fijo con tarjeta de pase (modelo D) y recepción en dos turnos. Reforzado a Crítico.
* **C2. Hospital o residencia.** Zonas con distinta sensibilidad (datos de salud de terceros, **NV** en el marco de dimensiones, eje E13 en nivel alto), horarios de visita, evaluación de impacto obligatoria del cliente antes de activar L5, sin fotografía y con retención corta. La lista de presentes se enmascara por zona.
* **C3. Sede con wifi inestable.** La recepción trabaja con la lista local y las invitaciones del día cargadas, y lanza el pase de lista con papel de respaldo.

### Casos combinados

* **X1. Obra con subcontratas y control de acceso** (el caso X5 del marco de dimensiones: bandera C1, C2 y C3). El contratista principal es el tenant. Cada subcontrata es una empresa dentro del tenant con su administrador de empresa y su cuota de pases. Cada empresa es responsable de sus datos. El contratista ve el agregado y cada empresa solo a su gente. Como hay dudas abiertas sobre tenants federados, el piloto usa un tenant con varias empresas y la decisión 9 del resumen se cierra antes de la fase de construcción.
* **X2. Limpieza en hospital con oficinas anexas.** Perfil A, oficinas con G3. Perfil B, zonas limpias con G4 y pase con requisitos. El pase del sustituto hereda el nivel mínimo de la zona más exigente donde trabaje. Los visitantes solo entran en oficinas.
* **X3. Hotel con proveedores y eventuales de temporada.** Los pases cortos para eventuales y las visitas de proveedores comparten el punto de registro. La política de cobro de pases se decide en comercial (**NV**, plan de negocio).

