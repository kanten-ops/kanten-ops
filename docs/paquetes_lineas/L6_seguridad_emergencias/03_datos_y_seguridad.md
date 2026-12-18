# L6: datos y seguridad

Versión 0.2, 24 de noviembre de 2026. Marcas: **V** leído en fuente, **R** secundaria, **NV** propuesta o sin verificar. Describe el modelo conceptual, el aislamiento entre tenants, los eventos inmutables, el análisis de modos de fallo de la cadena de alerta, el modelo de amenazas, los datos personales y la retención. No contiene código ni migraciones: son requisitos para la fase de construcción.

## 1. Requisitos de seguridad de producto

| Id | Requisito |
|---|---|
| L6-RQ-01 | Seguro por defecto: L6 apagada, mínimo privilegio, nada de confianza en datos del cliente de la aplicación |
| L6-RQ-02 | `tenant_id` solo del claim firmado del JWT, leído mediante la función auxiliar única del proyecto. Ningún cliente lo envía como dato de confianza |
| L6-RQ-03 | Eventos de alerta de solo inserción, con hash SHA-256 encadenado calculado en el servidor. UPDATE y DELETE revocados y rechazados por trigger |
| L6-RQ-04 | Solo dispositivos registrados, no revocados, firman peticiones de sesión, confirmación y SOS (HMAC o clave WebCrypto no exportable, mecanismo por fijar según decisión abierta de `CLAUDE.md`) |
| L6-RQ-05 | El plazo de cada sesión se guarda y se evalúa en el servidor con hora del servidor |
| L6-RQ-06 | Cada alerta recorre al menos dos canales distintos y dos personas verificadas, con acuse y asunción |
| L6-RQ-07 | Ningún fallo de canal, de coste o de configuración es silencioso: todo fallo genera un estado visible y un evento |
| L6-RQ-08 | Comportamiento sin red definido (ver `02_producto_y_roles.md`, sección 7) |
| L6-RQ-09 | Una sesión no se inicia sin comprobación previa correcta |
| L6-RQ-10 | La posición se captura solo al iniciar sesión y en un SOS, con acceso limitado, registrado y temporal |
| L6-RQ-11 | Las alertas se atienden con enlaces firmados de un solo uso y con caducidad |
| L6-RQ-12 | Los cambios de política, de cadena, de contactos y del flag quedan en un registro inmutable y notifican a otro administrador |
| L6-RQ-13 | El SuperAdmin de plataforma no accede a contenido de alertas ni a datos de trabajadores |
| L6-RQ-14 | Existe un canario de extremo a extremo por canal y un guardián externo independiente del motor |
| L6-RQ-15 | Las cuotas y topes de coste nunca descartan una alerta real |
| L6-RQ-16 | Las alertas y la posición no se usan para evaluar el rendimiento de las personas, y la política lo impide por diseño |

## 2. Modelo de datos conceptual (neutro)

Cada tabla de negocio lleva `tenant_id`. Los nombres son neutros (sede, zona, trabajador, evento). El esquema real lo definirá la fase de construcción.

| Entidad | Contenido conceptual | Notas |
|---|---|---|
| `protection_policy` | Versión inmutable de la política: modos, duraciones, intervalos, tolerancias, tiempos de escalado, código de coacción. Ámbito (plataforma, tenant, sede o zona), vigencia | Reglas como datos versionados, no como código |
| `escalation_chain` y `escalation_step` | Pasos, personas, canales y plazos, ligados a una versión de política | Validada al publicar: mínimo dos canales y dos personas verificadas |
| `responder_contact` | Persona, teléfono, correo, canales permitidos, estado de verificación, fecha de última verificación, ámbito de zonas | Dato personal. Se verifica por código de un solo uso y caduca |
| `protection_session` | Trabajador, sede, zona, dispositivo, modo, inicio, vencimiento en el servidor, versión de política, estado | El vencimiento lo escribe el servidor, no el cliente |
| `protection_event` | Evento inmutable encadenado: sesión abierta, check in recibido, preaviso mostrado o cancelado, SOS emitido o en cola, alerta abierta, intento de notificación, recibo, acuse, asunción, escalado, cierre, canal caído, resultado de canario, cambio de política, cambio de flag | Solo inserción, hash del anterior de su cadena, calculado en servidor. Lleva `device_seq`, hora del dispositivo, contador monótono y `t_received` del servidor |
| `alert` | Proyección del estado de una alerta (abierta, acusada, asumida, escalada, cerrada con resultado) | Es derivada de los eventos y se puede reconstruir |
| `notification_attempt` | Canal, proveedor, identificador del proveedor, hora de envío, recibo, error | Un recibo no es un acuse |
| `device` | Identidad registrada, clave, estado, última vez visto, versión de la aplicación | Reutiliza el registro de dispositivos y el Kill Switch de OpskrOn |
| `canary_run` | Prueba de extremo a extremo por canal: hora de emisión, hora de recepción en el dispositivo de prueba, resultado | Alimenta el estado de protección |
| `position_snapshot` | Posición, precisión y hora, solo al inicio de sesión o en SOS, enlazada a la alerta | Datos personales. Acceso restringido y retención corta |
| `activation_record` | Estado de la puerta del tenant, condiciones y firmantes, contrato aceptado | Condición del flag |
| `notice_acceptance` | Texto informativo versionado y su aceptación por tenant | Ya previsto en `CLAUDE.md`, sección 6 |

Los datos personales (nombre, teléfono, posición) viven en tablas separables. El libro de eventos guarda identificadores pseudonimizados y hashes. Así se puede borrar la identidad sin romper la cadena, que es la solución general de OpskrOn para la tensión entre supresión e inmutabilidad **[NV, por validar con DPO]**.

## 3. Aislamiento y pruebas de dos tenants

Una tabla sin política de RLS no se fusiona. Para L6:

* Todas las tablas anteriores tienen RLS con la condición `tenant_id` igual al claim firmado.
* El trabajador inserta solo mediante una Edge Function que valida la firma del dispositivo, comprueba que el dispositivo pertenece al tenant del claim y calcula en el servidor el hash. El trabajador no tiene INSERT directo.
* Un responsable lee solo alertas de las zonas para las que está designado, y mientras la alerta está abierta o en el plazo definido tras su cierre.
* La posición solo es visible para los responsables de esa alerta mientras está abierta y para el administrador con motivo registrado.
* El rol de soporte de OpskrOn no tiene lectura de `protection_event`, `position_snapshot` ni `responder_contact`. Ve solo agregados técnicos (conteos de entregas fallidas por proveedor, sin contenido).
* Las funciones `SECURITY DEFINER` fijan `search_path` y no devuelven datos de otro tenant.

Pruebas mínimas entre dos tenants (se ejecutan con pgTAP y `supabase test db`, como fija el catálogo, y se repiten a mano en el piloto): lectura cruzada de cada tabla, inserción con `tenant_id` de otro, intento de UPDATE y DELETE en `protection_event`, apertura de una alerta de otro tenant con un enlace firmado, lectura de posición sin ser responsable, uso de un dispositivo de un tenant con el claim de otro, y manipulación del claim. Están en el plan como L6-S-01 a L6-S-09.

## 4. Eventos inmutables y orden con eventos sin red

El libro de L6 sigue las reglas generales de OpskrOn: solo inserción, hash del evento anterior de su cadena, hash en el servidor, trigger que rechaza UPDATE y DELETE, y particionado mensual de la tabla de eventos desde el inicio **[R, plan]**. La cadena es **por sesión de protección** y no por tenant, de modo que una sesión larga puede verificarse sola. Cada sesión empieza con un evento que referencia el último hash de la cadena del trabajador.

La decisión abierta de `CLAUDE.md` sobre el orden con eventos creados sin red en varios dispositivos afecta aquí a un único dispositivo por sesión, lo que simplifica el caso: el orden de la cadena es el orden de llegada al servidor, y cada evento conserva `device_seq` y la hora del dispositivo, con indicador de «llegó tarde». Un SOS que llega tras una espera se muestra con su antigüedad. El servidor no corrige el dato original.

## 5. Análisis de modos de fallo y efectos de la cadena de alerta

La cadena es: **trabajador y dispositivo → red → cliente (PWA) → API y libro → motor de vencimientos → cola de envíos → proveedor de canal (push, SMS, voz) → red del responsable → dispositivo del responsable → persona → acuse → escalado**, más el contenido de datos (contactos, política) y la configuración. Cada fila tiene un identificador FM que se referencia en el plan de pruebas. Las severidades son propuestas **NV** en una escala cualitativa: **C** crítica (puede dejar sin aviso una emergencia real), **A** alta (retrasa el aviso), **M** media (genera falsa alarma o ruido).

| Id | Componente | Modo de fallo | Efecto | Sev | Detección | Mitigación | Residual |
|---|---|---|---|---|---|---|---|
| FM-01 | Dispositivo del trabajador | Batería agotada o apagado | El móvil no confirma | A | El plazo del servidor vence | Plazo en el servidor. Comprobación previa de batería | Alerta tardía hasta el vencimiento, no inmediata |
| FM-02 | Dispositivo del trabajador | El sistema operativo suspende la PWA o la mata en segundo plano | No suena el preaviso ni se envía el check in | A | Plazo en el servidor | Preaviso solo como cortesía. Contenedor nativo evaluado | Falsa alarma, no falso silencio |
| FM-03 | Dispositivo del trabajador | Modo silencio, «no molestar» o permisos de notificación revocados | El preaviso no se percibe | A | Comprobación previa y canario local | Bloquear el inicio si faltan. Mostrar el estado | Cambio de ajuste durante la sesión: aviso en el siguiente check in |
| FM-04 | Dispositivo del trabajador | Pulsación accidental de SOS | Alerta innecesaria | M | Cuenta atrás y pulsación sostenida | Doble confirmación configurable. Registro de falsas alarmas | Ruido residual aceptado |
| FM-05 | Dispositivo del trabajador | Dispositivo perdido, robado o en manos de otro | Confirmaciones falsas, SOS ajeno | A | Firma de dispositivo, passkey o PIN local | Kill Switch con alerta de revocación en sesión | Suplantación breve hasta revocar |
| FM-06 | Red | Sin cobertura | Confirmaciones y SOS no llegan | C para SOS, A para inactividad | Cola local y plazo del servidor | Plazo en servidor. SOS en cola con «NO ENVIADO» y alternativas manuales. Ventana declarada | **SOS sin red no llega. No se promete** |
| FM-07 | Red | Cobertura intermitente o muy lenta | Envíos tardíos, duplicados | A | Tiempos en canario y eventos `llegó tarde` | Reintento idempotente. Margen configurable | Falsas alarmas |
| FM-08 | Red | Wifi sin salida a internet (portal cautivo) | El móvil cree estar conectado | A | La aplicación verifica llegada real al servidor, no el indicador del sistema | Comprobar con petición a la API | Falsa alarma |
| FM-09 | Cliente (PWA) | Service worker obsoleto o errores de versión | Comportamiento inesperado | A | Versión en cada evento. Canario | Control de versión mínima, bloqueo de inicio con versión antigua | Ventana de despliegue |
| FM-10 | API y base de datos | Indisponibilidad | No se abren sesiones ni se registran confirmaciones | C | Latido externo, canario | Región, copias. No se inicia sesión si falla, y las ya iniciadas conservan plazo | Si la base cae, el motor tampoco corre. Ver FM-11 |
| FM-11 | Motor de vencimientos | `pg_cron` parado, retraso del barrido o cola acumulada | Alerta tardía o ninguna | C | Guardián externo por latido del motor | Guardián independiente de otro proveedor que avisa a administradores si el motor no late | El guardián es otro componente que puede fallar |
| FM-12 | Motor de vencimientos | Reloj del servidor desviado | Vencimientos erróneos | A | Comparación con una fuente externa | Hora del servidor de base de datos y monitorización de deriva | Bajo |
| FM-13 | Cola de envíos | Mensajes atrapados o perdidos | Notificación no enviada | C | Cada intento tiene estado. Un intento sin recibo en plazo se reintenta por otro canal | Visibilidad con reintento, cola de mensajes muertos con alerta | Pérdida si cola y base fallan a la vez |
| FM-14 | Push | Suscripción caducada, permiso revocado, iPhone sin aplicación instalada | No hay aviso push | A | Fallo de envío y canario | Push nunca es el único canal **[R para iOS]** | Aceptado por diseño |
| FM-15 | SMS | Retraso del operador, filtrado, número mal escrito, sin cobertura del receptor | SMS tarde o perdido | C | Recibos de entrega y ausencia de acuse | Segundo proveedor, llamada en paralelo. Recibo no es acuse | Recibo falso o tardío posible |
| FM-16 | Voz | Buzón de voz que contesta, llamada rechazada, número bloqueado | Llamada sin persona | C | La llamada exige tecla para acusar. Sin tecla no hay acuse | Reintento y siguiente paso. Segundo número | Receptor sin cobertura |
| FM-17 | Proveedor de canales | Caída global de un proveedor | Un canal entero no entrega | C | Canario y estado del proveedor | Dos proveedores de SMS y de voz, requisito de puerta | Caída de ambos |
| FM-18 | Dispositivo del responsable | Silencio, sin batería, sin cobertura, dormido | Nadie ve la alerta | C | Falta de acuse | Escalado paralelo a más de una persona y por varios canales | Todos los responsables fuera de alcance |
| FM-19 | Dato de contacto | Teléfono caducado o mal verificado | Aviso a nadie | C | Verificación periódica con código | Caducidad forzada. Cadena no publicable con contactos no verificados | Cambio de número sin avisar |
| FM-20 | Persona | El responsable acusa y no actúa | Alerta parada | C | Asunción obligatoria | Acuse sin asunción reanuda el escalado | Mala fe o desmayo del responsable |
| FM-21 | Configuración | Cadena vacía, un solo responsable o sede sin política | Sin aviso | C | Validación al publicar y en la comprobación previa | No se publica una cadena inválida. Zona sin política queda en «Protección inactiva» con aviso explícito | Cambio de personal sin actualizar |
| FM-22 | Coste | Tope de SMS alcanzado o cuota agotada | Alerta sin envío | C | Contador de cuota y evento | El tope nunca bloquea una alerta real: envía y marca consumo excedido | Disputa de facturación |
| FM-23 | Despliegue | Nueva versión con regresión durante sesiones activas | Fallo generalizado | C | Canario posterior al despliegue, pruebas de humo | Prohibido desplegar con alertas activas sin prueba. Reversión | Ventana corta |
| FM-24 | Seguridad | Revocación de dispositivo o cambio de política con sesión activa | Vigilancia perdida sin saberlo | A | Evento de revocación en sesión | Una revocación en sesión abre alerta. La política nueva no afecta a sesiones en curso | Bajo |
| FM-25 | Proveedor de ubicación del dispositivo | GPS impreciso o ausente en interior | Posición errónea en la alerta | M | La alerta muestra precisión y antigüedad | Mostrar «sin posición» antes que una posición falsa | La posición nunca es una promesa |

**Lectura de la tabla.** Las filas FM-06, FM-11, FM-15, FM-16, FM-17 y FM-18 concentran el riesgo real: cobertura, motor, SMS, voz, proveedores y personas. Las mitigaciones comparten una estructura: plazo en el servidor, varias vías en paralelo, acuse humano y un guardián externo. Aun así queda un riesgo residual que ningún diseño elimina, y la comunicación comercial y el contrato deben reconocerlo.

## 6. Modelo de amenazas

Amenazas de abuso o ataque sobre L6. Cada una tiene prevención, detección y respuesta. Los identificadores AM se usan en la trazabilidad del plan.

| Id | Amenaza | Prevención | Detección | Respuesta |
|---|---|---|---|---|
| AM-01 | **Alertas falsas masivas** para agotar a los responsables o el presupuesto de SMS (por un atacante, por un trabajador descontento o por un fallo de aplicación) | Dispositivo registrado y firma. Límite de pulsaciones por dispositivo que degrada a agregación y no descarta. Cuenta atrás. Desduplicación de alertas de la misma sesión | Pico anómalo de alertas por tenant o dispositivo | Agregar las alertas en una con contador, mantener la primera y marcar el resto. Revisión del dispositivo. Nunca ignorar |
| AM-02 | **Supresión de alertas** por un insider del cliente o un atacante con credenciales de admin: vaciar la cadena, silenciar canales, revocar dispositivos, desactivar L6 | Validación de cadena mínima. Cambios de política que notifican a otro administrador y no afectan a sesiones activas. Doble aprobación para apagar L6 con sesiones activas | Evento de cambio en el libro. Diferencia entre política y último canario | Revertir a la versión anterior desde el libro. Aviso a los demás administradores. Auditoría |
| AM-03 | **Supresión por el atacante de la plataforma** (proveedor, motor, cola) | Guardián externo. Doble canal. Segundo proveedor | Canario y latido | Conmutación a proveedor de respaldo. Comunicado al cliente del fallo de entrega, sin que OpskrOn asuma respuesta |
| AM-04 | **Rastreo del trabajador** por el empleador o por un tercero usando L6 como vigilancia | No hay seguimiento continuo. La posición solo se captura al inicio de sesión y en SOS. Acceso a la posición limitado a responsables de la alerta abierta. Agregados sin ranking de personas | Registro de cada lectura de posición. Informe de accesos al trabajador y a la representación | Suspender el acceso, aviso a DPO del cliente, derecho de suspensión de OpskrOn en la política de uso aceptable |
| AM-05 | **Suplantación del trabajador**: SOS, check in o cancelación en nombre de otro | Firma de dispositivo. Passkey o PIN local para cancelar. Revocación | Dispositivo y hora incoherentes. Cancelaciones sin factor | Alerta a responsables, revocación y revisión |
| AM-06 | **Suplantación del responsable**: acuse o asunción por un tercero (enlace reenviado, SMS reenviado) | Enlaces firmados de un solo uso y caducidad. Verificación del contacto. En llamada, tecla de acuse desde el número verificado | Acuse desde dispositivo o IP no habitual | Reabrir la alerta y escalar. Aviso al responsable legítimo |
| AM-07 | **SIM swap o desvío de llamadas** del responsable | Segundo canal (push y correo) y otro responsable. Aviso de cambios de contacto | Cambio de contacto reciente | Verificación reforzada tras un cambio |
| AM-08 | **Falsificación de SMS** que se hacen pasar por la plataforma | Remitente alfanumérico registrado cuando el proveedor lo permita. Enlaces con dominio propio y firma | Quejas de responsables | Procedimiento de comunicado al cliente |
| AM-09 | **Fallo silencioso** causado por la configuración (contactos obsoletos, zonas sin política) | Verificación periódica, validación al publicar, comprobación previa, canario | Estado de protección en cabecera. Informe semanal de contactos caducados | Bloquear el inicio de sesiones y avisar al admin |
| AM-10 | **Coerción del trabajador**: alguien le obliga a cancelar | Código de coacción opcional que parece cancelar pero mantiene la alerta | Evento de cancelación bajo coacción | Escalado silencioso a responsables. Solo con decisión del cliente |
| AM-11 | **Repetición de un SOS antiguo** o inyección de eventos con hora manipulada | Hora del servidor. Contador `device_seq` creciente. Firma del evento | Contadores repetidos o fuera de orden | Rechazar y registrar como anomalía |
| AM-12 | **Fuga entre tenants** de alertas o de posición | RLS en cada tabla. Pruebas de dos tenants. Enlaces firmados por tenant | Pruebas automáticas y Advisors de Supabase | Corte, informe de brecha, plan de brechas (aviso al cliente en menos de 24 horas según el plan **[R]**) |
| AM-13 | **Uso de L6 como indicador de productividad** o sanción disciplinaria | La política de uso aceptable lo prohíbe. Los datos de L6 no alimentan informes de rendimiento. Retención separada | Auditoría de exportaciones | Cláusula de suspensión y registro |
| AM-14 | **Abuso interno de OpskrOn** (SuperAdmin lee alertas o desactiva guardianes) | Sin lectura de contenido. Doble control en producción. Acciones registradas en el libro | Revisión del registro | Procedimiento de incidente interno. Ver auditoría C |
| AM-15 | **Denegación de servicio** de la plataforma durante una emergencia | Límites de tasa que no descartan alertas. Capacidad reservada para el motor. Canario | Latencia del motor | Degradar funciones secundarias y mantener plazos y envíos |

Dos amenazas merecen comentario aparte. AM-02 y AM-13 son abusos del cliente y no del atacante externo, y la defensa es de diseño: no ofrecer informes individuales de falsas alarmas, no permitir que un solo administrador apague L6 con sesiones activas y separar la retención. AM-10 introduce una función que alguien podría considerar peligrosa (un cancelar «falso») y por eso se deja en manos del cliente y se prueba.

## 7. Geolocalización y datos personales

* **Posición.** Solo al iniciar sesión y en un SOS, con precisión y antigüedad visibles, y no de forma continua. Es coherente con la decisión del plan de descartar el seguimiento continuo y con el art. 90 de la LOPDGDD, que permite la geolocalización laboral con información previa, expresa, clara e inequívoca a trabajadores y representantes **[V según el marco, lectura del documento 04]**. El texto informativo debe versionarse y aceptarse por tenant.
* **Datos del responsable.** Nombre y teléfono son datos personales de otra persona, tratados para esta función. El cliente informa a sus responsables.
* **Datos de salud.** L6 no recoge datos de salud. Un SOS puede revelar una situación de riesgo pero no su naturaleza. El campo de texto libre queda limitado en longitud y la guía de uso pide no escribir datos de salud. Que un patrón de inactividad pueda inferir estados de salud es una cuestión de evaluación de impacto **[NV]**.
* **Rol de OpskrOn.** Encargado del tratamiento. Si define fines propios, como analítica de falsas alarmas para mejorar el producto, deja de ser solo encargado en esa parte. La analítica de producto usa agregados anonimizados y se declara.
* **Evaluación de impacto.** La plantilla de OpskrOn incluye L6 como tratamiento con geolocalización y posible monitorización de trabajadores. La realiza el cliente, con la plantilla **[R]**.
* **Decisiones automatizadas.** L6 no decide consecuencias laborales. Un aviso de inactividad abre una alerta para una persona, que decide. No se usa una puntuación de confianza sobre trabajadores en L6.

## 8. Auditoría

Cada acción de L6 queda en el libro: política, cadena, contacto, flag, apertura y cierre de alertas, lectura de posición, resultados de canario y de simulacro. El auditor temporal de solo lectura puede verificar los hashes. Los informes de acceso a posición se ponen a disposición del trabajador afectado y de la representación según la política. El SuperAdmin de plataforma queda sujeto al mismo registro.

## 9. Retención

La retención es una decisión legal, no técnica, y queda abierta. Propuesta de estructura **[NV]**:

| Dato | Criterio propuesto |
|---|---|
| Posición | Borrado a corto plazo tras el cierre de la alerta, salvo incidente real que la requiera. Plazo por fijar con el DPO |
| Datos personales de responsables y trabajadores | Mientras dure el contrato. Al terminar, borrado de la tabla personal y conservación del hash pseudonimizado |
| Eventos de alertas (cadena) | Conservados más tiempo que la posición para atender reclamaciones. La Directiva 2024/2853 fija plazo de prescripción de tres años desde el conocimiento y de caducidad de diez años desde la puesta en servicio, ampliable a veinticinco por lesiones latentes **[V, arts. 16 y 17]**. Eso empuja a conservar la evidencia del propio comportamiento del producto, pero choca con la minimización. El abogado decide el plazo y el contenido mínimo |
| Resultados de canario y simulacro | Mientras dure la relación y el periodo de reclamaciones |
| Registro de jornada (L1) | Cuatro años, separado de L6 **[V, art. 34.9 ET según el documento 04]** |

El diseño admite cualquier plazo por tenant con política versionada. La conservación de lo necesario para defenderse de una reclamación debe equilibrarse con la minimización, y esa decisión es de un abogado.
