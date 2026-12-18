# L1 Presencia y jornada: datos y seguridad

Versión 0.2, 24 de noviembre de 2026. Diseño conceptual (**NV**) sobre las decisiones de `CLAUDE.md` y de los documentos de modelo y plan. Es seguro por defecto, con mínimo privilegio y sin confianza en ningún dato que envíe el cliente de la aplicación. Cada decisión responde primero a qué ocurre sin red.

## 1. Modelo de datos conceptual

El vocabulario es neutro. Toda tabla de negocio lleva `tenant_id`. Las tablas marcadas con asterisco son de solo inserción.

| Entidad | Qué es | Campos clave | Notas |
|---|---|---|---|
| `tenant` | Cliente responsable del tratamiento | id, nombre, país, módulos activos, versión de ToS aceptada | Sin `tenant_id` propio, es la raíz |
| `empresa` | Empresa dentro de un tenant, opcional | id, tenant_id, nombre | Para multiempresa (decisión abierta nº 9) |
| `sede` | Lugar físico de trabajo | id, tenant_id, nombre, zona horaria, geocerca (polígono), política efectiva | Lo que otros documentos llaman centro |
| `zona` | Parte de una sede con su propio grado mínimo | id, tenant_id, sede_id, grado mínimo, métodos permitidos | |
| `trabajador` | Persona que ficha | id, tenant_id, `worker_ref` seudónimo, empresa, estado, caducidad (temporales) | Sin datos personales en esta tabla |
| `trabajador_pii` | Datos personales del trabajador | worker_id, nombre, documento, contacto, clave de cifrado por trabajador | Borrable. Cifrada por columna |
| `rol_usuario` | Rol de una cuenta de usuario | user_id, tenant_id, rol, ámbito (sedes) | Fuente del claim |
| `dispositivo` | Móvil, tablet, terminal o PDA registrado | id, tenant_id, tipo, estado, `attestation_level`, versión de navegador | Estados: pendiente, activo, revocado |
| `clave_dispositivo` | Clave pública del dispositivo | device_id, tipo (ECDSA P-256, WebAuthn), clave pública, `created_at`, `revoked_at` | Tabla de claves con tipo para evolucionar |
| `placa` | Etiqueta o placa NFC | id, tenant_id, UID, zona, estado, versión de clave, época, último contador visto | Estados: stock, provisionada, reserva, instalada, revocada, destruida |
| `credencial` | Tarjeta personal | id, tenant_id, trabajador, UID, estado | Modelo D |
| `evento`* | Hecho de campo | ver sección 3 | Particionado por mes |
| `evento_posicion` | Posición del evento | event_id, tenant_id, coordenadas, precisión, edad, sal | Borrable a los 90 días. Hash comprometido en el evento |
| `contador_visto` | Contadores aceptados por placa | placa_id, contador, event_id | Para repetición y orden |
| `solicitud_correccion` | Petición del trabajador | id, tenant_id, trabajador, evento referido, texto, estado | |
| `politica_plantilla` | Plantilla de plataforma versionada | id, versión, contenido, `valid_from` | Solo la crea OpskrOn |
| `politica_tenant`, `politica_sede` | Reglas del cliente versionadas | id, tenant_id, versión, contenido, `valid_from`, `valid_to`, autor | Sin efecto retroactivo |
| `texto_informativo` | Texto a los trabajadores | id, tenant_id, versión, vigencia | |
| `aceptacion_texto`* | Aceptación por trabajador | trabajador, versión, fecha, dispositivo | |
| `ancla_tiempo` | Ancla firmada por el servidor | id, nonce, hora, firma | |
| `lote_sellado`* | Lote de eventos sellado | id, tenant_id, rango, raíz Merkle, sello RFC 3161 | |
| `exportacion` | Exportación emitida | id, tenant_id, quién, periodo, hash, formato | El hash entra en el libro |
| `acceso_lectura` | Auditor o representación temporal | id, tenant_id, rol, periodo, caducidad, autorizante | |
| `auditoria_admin`* | Acciones administrativas y de soporte | id, tenant_id, actor, acción, antes, después, hash | Cadena propia |
| `sesion_soporte`* | Acceso de soporte con motivo | id, tenant_id, agente, ticket, consentimiento, inicio, fin | |
| `modulo_tenant` | Módulos y flags por tenant | tenant_id, módulo, activo | |

## 2. Aislamiento entre clientes

### 2.1 Reglas

1. **Una sola función auxiliar** lee el `tenant_id` del claim firmado del JWT (`app.current_tenant_id()`). Ninguna política lo lee de otro sitio, y ninguna petición lo recibe como dato de confianza.
2. **El claim lo emite el servidor.** El Custom Access Token Hook de Supabase Auth consulta `rol_usuario` y escribe `tenant_id`, rol y ámbito. Los metadatos de usuario que el cliente puede modificar no entran nunca en el claim.
3. **RLS en toda tabla.** Una tabla sin política no se fusiona. Una prueba generada recorre el catálogo de tablas y falla si alguna tabla de negocio no tiene RLS activada y al menos una política.
4. **Mínimo privilegio por rol de base de datos.** El rol de la aplicación no tiene UPDATE ni DELETE sobre `evento`. La ingestión se hace por una función `SECURITY DEFINER` con ruta de búsqueda fija, que valida y calcula el hash, y es la única vía de INSERT.
5. **Las políticas son por rol y ámbito.** Operario, supervisor, dispatcher, administrador del tenant y superadministrador tienen políticas distintas. El operario solo lee lo suyo. El supervisor, su ámbito. El superadministrador no lee datos de negocio si no hay sesión de soporte abierta.
6. **Sin red:** el cliente trabaja con una copia local filtrada por la misma regla (solo lo suyo). La copia no amplía lo que el servidor deja ver, y al volver la red todo pasa de nuevo por RLS.

Forma de la política, a modo de ejemplo conceptual:

```
using (tenant_id = app.current_tenant_id())
with check (tenant_id = app.current_tenant_id())
```

### 2.2 Pruebas de aislamiento con dos tenants

Cada migración que crea tablas incluye sus políticas y una prueba pgTAP con dos tenants (A y B) y cinco roles. La prueba hace, para cada tabla: lectura cruzada (A lee fila de B), inserción cruzada con `tenant_id` ajeno, actualización y borrado cruzado, `tenant_id` forjado en el cuerpo de la petición, claim ausente, claim caducado y claim de otro tenant. El resultado esperado es siempre cero filas o error. En integración continua, una consulta falla si alguna tabla carece de política. Las pruebas concretas están en `05_plan_pruebas.md` (L1-S-14 a L1-S-18).

## 3. Libro de eventos inmutable

### 3.1 Estructura de un evento

Los grupos de campos siguen el modelo de presencia (sección 4 de `MODELO_REPORTE_ACCESO_SEGURO.md`):

* **Identidad:** `event_id` generado por el cliente (clave de idempotencia), `tenant_id` (puesto por el servidor), `device_id`, `worker_ref`, `zone_id`, `event_type`, `schema_version`.
* **Tiempo:** `t_wall` del dispositivo, `t_mono`, `boot_id`, `time_anchor_id`, `t_received` del servidor y `time_quality` (anclada, no anclada, sospechosa). El servidor nunca corrige el dato original.
* **Lugar:** compromiso criptográfico de la posición (ver sección 4), resultado de la geocerca, precisión y edad.
* **Anclaje:** `anchor_type` y `anchor_proof` (UID, contador, MAC y época de la placa, o token del QR con su ventana).
* **Confianza:** `g_level`, `trust_score`, `trust_reasons` legibles, versión de reglas.
* **Integridad:** firma del dispositivo, hash anterior de la cadena del dispositivo, número de secuencia del tenant, hash anterior del tenant, hash del evento, `hash_alg`.
* **Correcciones:** referencia al evento corregido, autor y motivo.

### 3.2 Cadenas y orden

Hay **dos cadenas**. La **cadena del dispositivo** la firma el cliente: cada evento incluye el hash del anterior del mismo dispositivo y su firma. Evita huecos y reordenaciones dentro de un dispositivo y funciona sin red. La **cadena del tenant** la calcula el servidor: asigna un número de secuencia sin huecos dentro del tenant, ordenado por recepción, y calcula `hash = SHA-256(hash_anterior_del_tenant || bytes_canónicos)`. Es una cadena por tenant, nunca una global entre tenants, para no romper el aislamiento (decisión del plan, auditoría F, C2).

El hash **se calcula siempre en el servidor**. El cliente no puede fijar el hash del tenant ni la secuencia. La serialización canónica es JSON canónico (RFC 8785, NV) con `hash_alg` explícito para poder migrar.

**Eventos offline y orden.** El orden de la cadena del tenant es el de recepción, no el de captura, y la captura se refleja en `t_wall`, `t_mono` y `time_quality`. Un evento antiguo que llega tarde ocupa la siguiente secuencia, y el informe lo ordena por hora estimada. Esto cierra la decisión abierta sobre el orden con eventos offline de varios dispositivos.

**Contención.** Un bloqueo asesor por tenant serializa la inserción. A la escala del plan (cientos de tenants) es aceptable, y a un tenant de miles de trabajadores se le puede dar una cola de inserción por lotes (NV, a medir en L1-R-05).

### 3.3 Inmutabilidad en la base de datos

* `REVOKE UPDATE, DELETE, TRUNCATE` sobre `evento` y demás tablas de solo inserción, también para el rol de servicio.
* Un disparador `BEFORE UPDATE OR DELETE OR TRUNCATE` que lanza excepción.
* Particiones por mes. Las particiones antiguas pasan a archivo frío sin modificar su contenido.
* Pruebas de manipulación deliberada (L1-S-19 a L1-S-22).

**Límite honesto.** El propietario de la tabla o un superusuario de la base de datos puede saltarse privilegios y disparadores. Contra eso no hay criptografía interna que valga. La defensa es doble: la cabeza de la cadena y la raíz de cada lote se publican fuera del proveedor principal (sello RFC 3161 y copia de las cabeceras en otro almacén bajo otra cuenta), y una **verificación periódica** recalcula la cadena y la compara con las cabeceras externas. Tras restaurar una copia, la misma verificación demuestra que no falta ni cambia nada. Esto cubre la amenaza de manipulación por alguien interno de OpskrOn en G5. En G1 a G4 la amenaza queda abierta según el modelo de presencia, y se mitiga con procesos (acceso a producción con doble control, registro de las acciones del superadministrador, custodia de claves).

### 3.4 Sellado por lotes

Cada hora (NV) un lote calcula un árbol de Merkle sobre los hashes nuevos y envía la raíz a una autoridad de sellado RFC 3161. El sello prueba que el lote existía antes de esa hora. No prueba la hora de cada fichaje offline. Sellar cada evento costaría más de la mitad del precio de L1 según el plan, de modo que se sella por lote.

## 4. Separación de datos personales y hash

El problema: el ET obliga a conservar el registro cuatro años y el RGPD reconoce derechos de supresión con excepciones, y un libro inmutable no se puede reescribir. La propuesta:

1. El libro solo contiene `worker_ref`, un identificador seudónimo aleatorio por trabajador y tenant, no nombre ni documento.
2. Los datos personales viven en `trabajador_pii`, cifrados con una clave por trabajador.
3. La posición se guarda aparte, en `evento_posicion`, con una sal por evento. En el libro entra solo el compromiso `SHA-256(posición || sal)`. Al borrar la posición y su sal, el compromiso deja de ser verificable y la cadena sigue intacta.
4. Al cumplirse la retención, o cuando una obligación legal lo exija, se destruye la clave del trabajador (borrado criptográfico). El libro conserva un seudónimo que ya no se puede ligar a una persona dentro del sistema.

Pendientes para un abogado: si un `worker_ref` seudónimo sigue siendo dato personal para el responsable que conserva la tabla de correspondencia, si una petición de supresión dentro de los cuatro años cede ante la obligación legal de conservar, y qué dicen las directrices del CEPD sobre cadenas de bloques. Estado: **NV**.

## 5. Firmas, claves y sellos

| Elemento | Mecanismo | Quién guarda qué | Notas |
|---|---|---|---|
| Firma del dispositivo | ECDSA P-256 con clave WebCrypto no exportable (o Keystore en nativo, o WebAuthn) | El dispositivo guarda la privada. El servidor, la pública y su tipo | Sustituye al HMAC del Blueprint (propuesta pendiente de aprobación). En PWA no hay atestación: `attestation_level = ninguna` |
| Mensaje de la placa | CMAC con AES-128 truncado a 8 bytes, con contador de 24 bits | La placa y el servidor comparten la clave. El móvil no la tiene | Es un MAC simétrico, no una firma digital: quien posea la clave puede producirlo y no hay no repudio (informe G, R49, **V**) |
| Claves de las placas | Clave maestra por tenant y claves diversificadas por UID (AN10922). Época o versión de clave por placa | Sistema de gestión de claves de OpskrOn | Si la clave SDMMetaRead no se diversifica por UID (modo cifrado), debe custodiarse con cuidado |
| Ancla de tiempo | Hora y nonce firmados por el servidor | Clave de firma del servidor, con rotación y claves antiguas conservadas para verificar | |
| Informes y exportaciones | Hash SHA-256 del archivo, registrado en el libro, y firma del manifiesto con clave del servidor | | La firma cualificada es un paso aparte, que se compra |
| Sello externo | RFC 3161 por lote | La autoridad | Decisión abierta nº 11 |

**Contador de la placa.** SDMReadCtr es de 24 bits y llega a 16.777.215 sin dar la vuelta. Se incrementa con cada primera lectura sin autenticar, incluidas las de terceros, así que **los saltos hacia delante son normales y no penalizan**. Lo anómalo es un contador ya visto o fuera de orden sin justificación temporal. El servidor guarda por placa el conjunto de contadores aceptados y el máximo, y una **época de clave**, porque un contador que vuelve a 1 tras reprovisionar no es una repetición. No se activa el límite de lecturas en producción, porque cualquiera podría agotarlo (informe G, R20 y R38, **V**).

## 6. Dispositivos y revocación

### 6.1 Alta

El administrador genera un código de alta de un solo uso, ligado a un trabajador y a un tenant, con caducidad corta (15 minutos, NV). El dispositivo genera su clave no exportable, envía la pública con el código, y el servidor la registra en estado pendiente. En un trabajador que ya tiene un dispositivo, el alta del segundo exige aprobación del supervisor. Una petición de un dispositivo no registrado o revocado se rechaza, y el rechazo se registra.

### 6.2 Estados y revocación

Estados: pendiente, activo, revocado. La revocación la ordena el administrador del tenant o el superadministrador, y lleva motivo y autor en el registro inmutable.

* **Con red:** el servidor rechaza al instante las peticiones del dispositivo y ordena el borrado local.
* **Sin red:** no surte efecto hasta que el dispositivo conecte. Los eventos creados antes de la revocación y sincronizados después se aceptan en estado **retenido** y se revisan, no se rechazan ni se aceptan en silencio.
* **Kill Switch en PWA:** borra los datos del sitio (cola incluida) solo cuando el móvil vuelve a conectar. Es un borrado de datos del sitio y no del dispositivo, y así debe decirlo el producto.
* **Dos modos:** "vaciar la cola y borrar" (conserva los eventos pendientes) y "borrar ya" (puede perderlos). Elige el administrador del tenant. Define qué significa "inmediato" la plataforma: tiempo máximo desde la orden hasta el rechazo en servidor con red (60 segundos propuestos, NV).
* **Terminales y PDA nativos:** borrado local completo si hay MDM, sin garantía si el equipo nunca vuelve a conectar, aunque la cola cifrada queda protegida por el cifrado.

## 7. Modelo de amenazas de L1

Cada abuso indica cómo se previene, se detecta y se responde. Las pruebas que lo cubren están en la tabla de trazabilidad de `05_plan_pruebas.md`. La columna de grado resume qué cubre el modelo de presencia (C cubre, P parcial o solo detecta, A abierta) y todo son estimaciones **NV**.

| ID | Abuso | Prevención | Detección | Respuesta |
|---|---|---|---|---|
| T-L1-01 | **Fichar por un compañero** con su móvil o tarjeta prestados (G1 a G5: P) | PIN en terminal, grado alto, alta de dispositivo con aprobación | Mismo dispositivo con varios trabajadores en minutos, patrones de coordenadas, comparación con el cuadrante | Revisión humana, no sanción automática. Cambio de credencial. Separación de funciones |
| T-L1-02 | **Reenvío del mensaje de la placa** a un compañero que lo presenta desde otro sitio (G4: P) | Geocerca reciente al enviar, comparación del dispositivo que envía con el que leyó | Geocerca fallida, tiempo entre lectura y envío, coordenadas lejanas | Evento a cola de revisión. Contador visto otra vez se rechaza |
| T-L1-03 | **QR fijo fotografiado o compartido** (G1: A) | QR rotativo (G3), tokens con revocación | Mismas coordenadas, mismo patrón horario en dispositivos distintos | Pasar la zona a B o C. Revocar el token |
| T-L1-04 | **Reenvío en vivo** de un QR rotativo (G3: P) | Ventana corta, geocerca | Dispositivo emisor distinto del habitual | Pasar a C o D |
| T-L1-05 | **Ubicación simulada o emulador** (A en PWA) | Grado G5 con aplicación nativa y atestación | Precisión GPS idéntica entre fichajes, salto imposible | Revisión. Plan de contenedor nativo |
| T-L1-06 | **Manipulación del reloj** del móvil offline | Contador monótono, `boot_id`, ancla firmada | Desfase de reloj, retroceso, evento anterior al último sincronizado | Calidad `sospechosa`, cuarentena por antigüedad |
| T-L1-07 | **Repetición de un evento o mensaje** | `event_id` único, contador visto, firma con hash previo | Contador ya aceptado, cadena de dispositivo rota | Rechazo y registro de seguridad |
| T-L1-08 | **Etiqueta arrancada y recolocada**, o etiqueta impostora con otra URL | Cubierta atornillada, ocultar el punto, precintos numerados, dominio propio y HTTPS | Placa sin lecturas, lecturas en una ubicación distinta, UID desconocido | Revocar la placa, sustituir, revisión mensual |
| T-L1-09 | **Clonado de UID** en otra etiqueta | Claves AES por placa, MAC dinámico | MAC inválido | Rechazo. Rotar claves del lote si hay sospecha |
| T-L1-10 | **Agotar el contador** leyendo la placa a propósito | No activar el límite de lecturas, época de clave | Salto grande de contador sin eventos | Reprovisionar con nueva época |
| T-L1-11 | **Dispositivo robado**, y eventos de un dispositivo revocado que llegan tarde | Clave no exportable, PIN, revocación | Primer uso de un dispositivo, firma inválida tras revocación | Revocar, Kill Switch, retener y revisar eventos previos |
| T-L1-12 | **Placa de repuesto robada** y presentada sin asignar | Estado "en reserva" que el servidor rechaza hasta la activación | Lectura de una placa en reserva | Revocar la placa y alertar |
| T-L1-13 | **Un supervisor o administrador del cliente edita o crea horas** a su conveniencia o por colusión | Corrección solo por adición con motivo, segunda aprobación, un supervisor no revisa sus eventos | Concentración de correcciones, altas o cambios fuera de horario | Alerta al administrador, auditoría. La colusión humana no se elimina |
| T-L1-14 | **Trabajador fantasma o suplente sin alta legal** (fraude en el alta) | Alta con autorizante registrado, caducidad, límites de duración, trabajador temporal con vigencia | Altas fuera de horario, suplentes repetidos | Registro inmutable de quién autorizó. Los ToS trasladan la responsabilidad laboral al cliente |
| T-L1-15 | **Alguien interno de OpskrOn altera el libro** | Sin permisos de escritura, doble control en producción, sellos y copia de cabeceras externas | Verificación periódica de cadena y comparación externa | Incidente grave, aviso al cliente y análisis |
| T-L1-16 | **Fuga entre tenants** por un error de RLS o `tenant_id` forjado | RLS en toda tabla, claim firmado, pruebas con dos tenants | Consulta de CI sin política, Advisors de Supabase | Corte y parche, aviso del incidente |
| T-L1-17 | **Falsificar el claim** o usar un token de otro tenant | Claim emitido por el servidor, caducidad corta, hook controlado | Token con firma inválida, peticiones con `tenant_id` en cuerpo | Rotar claves de firma, revocar sesiones |
| T-L1-18 | **Robo de la clave del dispositivo** o clonado de sesión | WebCrypto no exportable, sesión ligada a clave, detección de primer uso | Firma válida desde un dispositivo en dos lugares | Revocar. En PWA, no se puede bloquear la copia del perfil |
| T-L1-19 | **Vigilancia excesiva** por el cliente (rankings, posición continua) | Posición solo al fichar, suelos de plataforma, vistas agregadas por sede, política de uso aceptable | Consultas masivas por una persona, exportaciones inusuales | Derecho de suspensión del servicio y registro de la acción |
| T-L1-20 | **Fuga por una exportación** o enlace compartido | Enlace con caducidad, registro de quién exporta, acceso por rol | Descargas repetidas o desde sitios nuevos | Revocar enlace, auditoría |
| T-L1-21 | **Saturar la sincronización** o inyectar lotes enormes o malformados | Límites de tamaño y de ritmo por dispositivo, validación de esquema | Rechazos repetidos, picos | Bloqueo del dispositivo, alerta |
| T-L1-22 | **Regla de política hostil** que agota el servidor o decide mal | Límites de profundidad, operaciones y tiempo, fallo cerrado | Evaluación abortada, latencia | Versión anterior, aviso a la plataforma |
| T-L1-23 | **Puntuación injusta** que perjudica a un trabajador | Revisión humana obligatoria, motivos visibles, versión de reglas guardada | Tasa de revisiones por trabajador | Sin consecuencia automática. Corrección con motivo |
| T-L1-24 | **Cierre automático** que infla las horas o las contradice | Marca "salida no confirmada" visible, tope por política, revisión | Cierres sistemáticos de la misma persona | Corrección por adición, revisión de política |
| T-L1-25 | **Suplantar al servidor de sellado** o caída de la autoridad | Segunda autoridad, verificación del token, reintento | Lote sin sello a tiempo | Reintentar, avisar. No bloquear el fichaje |
| T-L1-26 | **Dependencia comprometida** (cadena de suministro) | Versiones fijadas, revisión, análisis en CI | Avisos de vulnerabilidad | Congelar el despliegue y evaluar. Notificación según CRA si aplica |
| T-L1-27 | **Phishing de trabajadores** con una URL de etiqueta falsa | Dominio propio, aviso de apertura solo en HTTPS, instrucciones de formación | Informes de trabajadores | Cambio de aviso, retirar etiqueta |

Persisten hasta G5 tres amenazas que la criptografía no resuelve: el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es detección, auditoría y separación de funciones.

## 8. Protección de datos personales

**Reparto de papeles (propuesta).** El cliente es responsable del tratamiento y OpskrOn es encargado, con contrato de encargo (art. 28 RGPD) y lista de subencargados con país y mecanismo de transferencia. OpskrOn puede ser responsable propio de datos de administradores, de analítica de producto y de las reglas de anomalía que defina. Esto exige un abogado (**NV**).

**Datos que trata L1:** identificación del trabajador, eventos de presencia, posición en el instante del fichaje, hora, dispositivo, versión de navegador, IP de recepción como indicio, motivos y puntuación de confianza, y datos de administradores. **No trata:** biometría (desactivada por defecto), imágenes, posición continua, datos de salud ni contenido de comunicaciones.

**Medidas:** minimización (posición solo en el evento, retención corta de posición e IP), cifrado en tránsito y en reposo, cola local cifrada, RLS, separación entre datos personales y hash, información previa y texto informativo con aceptación, kit de evaluación de impacto para el cliente, acceso del trabajador a su propio registro, registro de actividades de tratamiento como encargado, y plan de brechas con aviso al responsable sin dilación indebida.

**Puntuación y decisiones automatizadas.** Una puntuación sobre trabajadores que alimenta revisiones debe tener intervención humana y no producir por sí sola consecuencias laborales. La lógica y los pesos se documentan y se versionan. Su clasificación en el Reglamento de IA debe revisarse antes de diciembre de 2027 (ver `06_legal_y_datos.md`).

**Móvil personal.** No puede imponerse. Hay alternativa obligatoria y la aplicación lee de él solo lo necesario.

## 9. Registro de auditoría

Hay dos registros distintos. El **libro de eventos** guarda hechos de campo. El **registro de auditoría administrativa** guarda las acciones de personas con privilegios: cambios de política con antes y después, altas y bajas de trabajadores y dispositivos, revocaciones, Kill Switch, correcciones aprobadas, exportaciones, accesos de lectura y sesiones de soporte. Es de solo inserción, con su propia cadena de hashes, también por tenant. Las sesiones de soporte de OpskrOn requieren motivo, ticket y consentimiento del administrador, y se anotan en el registro del cliente. Los rechazos de seguridad (firma inválida, contador repetido, dispositivo revocado) van a un registro de seguridad con retención corta y sin datos personales innecesarios.

## 10. Qué se guarda, cuánto y cuándo se borra

Los plazos son propuestas **NV** salvo el de cuatro años del registro, que procede del art. 34.9 ET (**V**, leído el 21 de noviembre de 2026). Cada tenant puede acortar los plazos auxiliares pero no el del registro.

| Dato | Dónde | Retención propuesta | Borrado |
|---|---|---|---|
| Evento de presencia (seudónimo, hora, sede, grado, hash) | Libro | 4 años desde el evento | Archivo frío y destrucción al cumplir el plazo o entrega al cliente. El libro es de solo inserción, así que la eliminación es por partición completa tras el plazo y la entrega |
| Datos personales del trabajador | `trabajador_pii` | Mientras dure la relación más el plazo legal que el cliente fije | Borrado criptográfico por clave |
| Posición del evento | `evento_posicion` | 90 días | Borrado de fila y sal |
| IP de recepción | Registro de seguridad | 30 días | Borrado |
| Motivos y puntuación | Dentro del evento | Igual que el evento | Igual |
| Cola del dispositivo | Dispositivo | Hasta confirmación del servidor | Borrado tras el acuse. Kill Switch si se revoca |
| Solicitudes de corrección | Base | Igual que el evento al que remiten | Igual |
| Aceptaciones del texto informativo | Libro de solo inserción | Mientras dure la relación más el plazo del cliente | Igual |
| Registro de auditoría administrativa | Base | 4 años | Igual que el evento |
| Sesiones de soporte | Base | 4 años | Igual |
| Registro de seguridad (rechazos) | Registros | 90 días | Borrado |
| Exportaciones (archivos) | Almacenamiento cifrado | 30 días (enlace) | Borrado. El hash y el registro de quién exportó se conservan |
| Copias de seguridad | Proveedor y copia externa | Según política de recuperación. La retención diaria del plan Pro de Supabase es de 7 días (R, informe B). No cubre 4 años | Ver el plan de continuidad en `04_puesta_en_marcha_y_soporte.md` |
| Datos tras la baja del cliente | Todo | Exportación al cliente y custodia de solo lectura hasta cumplir el plazo o entrega documentada | Borrado criptográfico y destrucción de copias |
