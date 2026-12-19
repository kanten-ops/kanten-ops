# L1 Presencia y jornada: producto, roles y pantallas

Versión 0.2, 24 de noviembre de 2026. Todo es diseño propuesto (**NV**) salvo indicación. Cada decisión responde primero a la pregunta de qué ocurre sin red, y la sección 8 reúne las respuestas.

## 1. Principios de producto de L1

1. **Registrar y marcar antes que bloquear.** Un fichaje anómalo se acepta con baja confianza y abre una revisión. Solo se bloquea cuando el dispositivo no está registrado o está revocado, cuando la firma o el mensaje de la etiqueta no son válidos, o cuando el trabajador temporal ha caducado.
2. **Corregir añadiendo.** Nada se edita ni se borra. Una corrección es un evento nuevo con autor, motivo y referencia al original.
3. **Grado visible.** Cada evento muestra su grado G1 a G5 y los motivos. El informe nunca resume la presencia en un "sí" sin grado.
4. **Posición solo al fichar.** Una lectura en el instante del evento. Sin seguimiento continuo.
5. **El producto no decide por personas.** La puntuación abre revisión. Ninguna consecuencia laboral depende solo de ella.

## 2. Vocabulario y estados del evento

Un **evento** es una fila del libro. Una **jornada** es una vista calculada que empareja eventos de entrada y salida de un trabajador. Los tipos de evento de L1 son entrada, salida, inicio de pausa, fin de pausa (si la política las registra), cierre automático (generado por el sistema), corrección y respuesta a reconfirmación (opcional).

Estados visibles de un evento para el trabajador y el supervisor: **registrado** (aceptado en el servidor), **pendiente de envío** (en la cola del dispositivo), **retenido** (aceptado en cuarentena, espera revisión), **rechazado** (no entra en el libro, con motivo, por ejemplo firma inválida), y **corregido** (otro evento lo rectifica). Un evento rechazado se anota en el registro de auditoría de seguridad, no en el libro de jornada.

## 3. Flujos por rol

### 3.1 Operario

Llega a la sede. Abre la aplicación (PWA instalada, o el enlace de la placa en el navegador), acerca el móvil a la placa de entrada, ve la confirmación y empieza el trabajo. Al terminar toca la placa de salida. Si cambia de sede en la jornada, toca la salida de una y la entrada de la siguiente, y la política decide si el trayecto cuenta como jornada. Si no tiene Android con NFC, usa el método alternativo que el tenant haya definido para su sede: escaneo de QR rotativo, tarjeta en un terminal, o fichaje asistido por su supervisor. Si olvida fichar, pide una corrección desde su registro.

Reglas del flujo:
* El trabajador nunca introduce el `tenant_id`, la sede ni la hora. La sede la determina la placa, el tenant el claim y la hora el sistema.
* Un doble toque en pocos segundos no crea dos eventos. El servidor rechaza el contador repetido y el cliente usa el mismo `event_id` en los reintentos.
* El trabajador puede ver siempre su propio registro y el nivel de garantía real de su dispositivo.

### 3.2 Supervisor

Ve quién está dentro ahora en su zona o cuadrilla, atiende alertas (entrada sin salida, salida no confirmada, evento de baja confianza, dispositivo nuevo), revisa la cola, aprueba o rechaza solicitudes de corrección y, si el tenant lo activa, registra presencia de su cuadrilla con el fichaje asistido (modelo G, sujeto a una reserva normativa que recoge la sección 5). No puede revisar sus propios eventos ni corregir sin motivo. Una concentración de correcciones del mismo supervisor sobre las mismas personas genera una alerta para el administrador.

### 3.3 Dispatcher

Consulta la cobertura del día: qué sedes tienen presencia y cuáles faltan frente al horario esperado (si el tenant usa L4, el esperado sale del cuadrante, y si no, de un horario simple asignado a la sede). Puede avisar a un supervisor o a un trabajador, sabiendo que el aviso es de apoyo y que ningún grado depende de que llegue. No edita eventos ni ve la puntuación de personas concretas más allá de lo que su política le conceda.

### 3.4 Administrador del tenant

Prepara la política (sección 6), crea sedes y zonas, importa trabajadores y asigna las placas a zonas, registra dispositivos, gestiona textos informativos y aceptaciones, emite exportaciones, abre accesos temporales de auditor o de representación, y revisa el registro de auditoría de sus cambios. Cada cambio de política muestra una **vista previa de impacto** (a cuántos trabajadores y sedes afecta, qué eventos recientes habrían cambiado de grado) y entra con vigencia futura, nunca con efecto retroactivo.

### 3.5 Superadministrador de plataforma

Opera la plataforma: crea tenants y activa flags, publica versiones de plantillas estándar, gestiona la revocación global de dispositivos y de lotes de placas, verifica la cadena y el sellado, y presta soporte. No tiene acceso a datos de negocio salvo una **sesión de soporte** abierta con motivo, ticket y consentimiento del administrador del tenant, que se registra de forma inmutable. No puede escribir en la tabla de eventos.

### 3.6 Roles de solo lectura

El **auditor o inspector temporal** recibe un acceso con caducidad, de solo lectura, sobre un periodo y unas sedes, con el verificador de hashes. La **representación de los trabajadores** accede al registro de jornada y a las versiones de política que les afectan, según el tenant. El **encargado de centro** y la **dirección del cliente final** ven evidencia agregada por sede sin datos personales ajenos (decisión abierta nº 9).

## 4. Pantallas

Las pantallas se describen por contenido y estados. El estado **sin red** se detalla en cada una.

### 4.1 Operario (PWA)

**Hoy.** Muestra: nombre y sede asignada, estado (fuera, dentro desde las 07:58, en pausa), el botón grande "Fichar con la placa", la franja horaria esperada si existe, y una franja pequeña con el estado de la cola ("todo enviado" o "2 eventos pendientes de envío"). Estados: sin sesión, sesión caducada, dispositivo no registrado (muestra el flujo de alta), dispositivo revocado (mensaje neutro y contacto del administrador), sin NFC (muestra el método alternativo), permiso de NFC o de posición denegado (explica cómo concederlo). **Sin red:** funciona igual. Pone "sin conexión" y no ofrece nada que dependa del servidor, como el historial completo.

**Toque de la placa.** Pantalla de espera con instrucción "Acerque la parte trasera del móvil a la placa". Resultados: registrado y enviado, guardado en el móvil pendiente de envío, ya registrado (contador repetido), placa no reconocida, placa en reserva o revocada, fuera de zona (la geocerca falló, se permite continuar y marca la confianza), reloj dudoso, y error de lectura con reintento. Cada resultado dice en una frase qué ocurrió y qué debe hacer el trabajador. **Sin red:** el resultado normal es "guardado en el móvil, se enviará al volver la conexión". Nunca aparece un error por falta de red.

**Mi registro.** Lista de jornadas con sus eventos, cada uno con su grado y su estado, total de horas registradas del periodo, botón "Pedir corrección" y "Descargar mi copia". Muestra el texto informativo vigente y su aceptación. Estados: vacío, cargando, datos de hace N minutos. **Sin red:** muestra la copia local de los últimos 14 días (NV) con la etiqueta de antigüedad, y deshabilita la solicitud de corrección que necesita servidor, guardándola en la cola como solicitud pendiente.

**Mi dispositivo.** Muestra el nivel de garantía que alcanza este móvil (por ejemplo "G4 con placa NFC" o "G3, este móvil no lee placas"), la versión de navegador, el estado de la clave y el botón de cerrar sesión. **Sin red:** de solo lectura.

### 4.2 Supervisor (móvil y navegador)

**Quién está dentro.** Lista por sede y zona con hora de entrada, grado y marca de antigüedad del dato ("actualizado hace 3 minutos"). Estados: sin eventos, datos antiguos, error de sincronización. **Sin red:** ofrece la última copia con su hora y avisa de que puede estar desactualizada. Si el supervisor está en un puente de cuadrilla (modelo G), muestra además los eventos recogidos por él que aún no ha subido.

**Alertas.** Entradas sin salida, salidas no confirmadas, dispositivo nuevo, evento de baja confianza, calidad de tiempo sospechosa. Cada alerta enlaza al evento y permite marcarla como atendida con una nota. **Sin red:** muestra las alertas ya descargadas y no permite resolverlas.

**Cola de revisión.** Detalle de un evento: trabajador, sede, grado, banda de confianza, motivos en lenguaje llano ("fuera de la geocerca por poco", "primera vez con este dispositivo"), calidad de tiempo y señales recibidas. Acciones: confirmar, pedir aclaración, corregir con motivo. No puede borrar ni editar. Estados: pendiente, en curso, resuelto. **Sin red:** no disponible, solo lectura de lo cacheado.

**Solicitudes de corrección.** El trabajador pide añadir una entrada o una salida que olvidó o rectificar una hora. El supervisor aprueba o rechaza con motivo. Si la solicitud tiene más antigüedad que el umbral de la política, requiere segunda aprobación del administrador (cuatro ojos).

### 4.3 Dispatcher (navegador)

**Cobertura.** Tabla de sedes con esperado, presente y diferencia, filtrable por zona y empresa, con atajos para avisar al supervisor. Estados: sin horario esperado, datos antiguos. La central trabaja en línea, así que sin red muestra solo la última carga con aviso.

### 4.4 Administrador del tenant (navegador)

**Asistente de arranque.** Cinco pasos: datos del tenant, sedes y zonas, plantilla de política, trabajadores y placas, texto informativo. No permite activar el fichaje hasta que existe una versión de texto informativo y una plantilla elegida.

**Sedes y zonas.** Alta individual y masiva por CSV, polígono de la geocerca en un mapa, zona con su grado mínimo y su método permitido. **Placas y credenciales.** Lista de placas por zona con estado (en stock, provisionada, en reserva, instalada, revocada, destruida), fecha de la última lectura y alerta de "placa sin lecturas". Acciones: activar repuesto, revocar, registrar sustitución. **Dispositivos.** Lista de dispositivos por trabajador con grado, versión de navegador, última actividad y estado. Acciones: aprobar un alta, revocar, y Kill Switch con la elección "vaciar la cola y borrar" o "borrar ya".

**Trabajadores.** Alta individual, importación masiva por CSV, baja inmediata, trabajador temporal con fecha de fin y autorizante, y asignación a sedes. **Política.** Editor por plantillas, con tres pestañas (plataforma en solo lectura, tenant, sede), vista previa de impacto, vigencia futura y comparación entre versiones. **Textos informativos.** Versiones con fecha de vigencia, aceptaciones por trabajador y pendientes. **Exportaciones.** Selección de periodo, sedes y formato, con registro de quién exportó y cuándo. **Accesos de solo lectura.** Alta de auditor temporal y de representación con caducidad. **Auditoría.** Registro de cambios con autor, hora, antes y después.

### 4.5 Superadministrador (consola)

**Tenants y flags.** Alta, suspensión, módulos activos, plan. **Plantillas de plataforma.** Publicar una versión nueva (las anteriores se conservan). **Dispositivos y lotes.** Revocación global de un lote de placas o de un dispositivo, con motivo. **Integridad.** Estado de la verificación periódica de la cadena, último sello, lotes pendientes. **Soporte.** Lista de sesiones de soporte abiertas y cerradas. **Sin red** no aplica: la consola es solo en línea.

## 5. Modelos de captura que usa L1 y su grado

La tabla usa la nomenclatura A a H del encargo y los grados G1 a G5 del modelo de presencia. Los paquetes de los modelos A, B, D, E, F, G y H están pendientes. El del modelo C está en `docs/paquetes/modelo_c/`.

| Modelo | Uso en L1 | Grado | Notas |
|---|---|---|---|
| A QR fijo | Esencial, oficinas sin riesgo de fraude relevante | G1 | Con reglas de anomalía y cola de revisión se lee como G2. El QR fijo se puede fotografiar y compartir. Se declara en el informe |
| B QR que cambia | Respaldo cuando el trabajador no tiene NFC, y Esencial reforzado | G3 | Una tablet por sede muestra un TOTP con ventana corta. Exige reloj fiable en la tablet. Sin red, la tablet sigue generando el código y el servidor valida al sincronizar (a confirmar en el spike) |
| C placa NFC y móvil | Modelo prioritario de Reforzado | G4 en Android con Chrome, inferior en iPhone | Paquete del modelo C. Sin red, el mensaje de la etiqueta se guarda y el servidor valida al sincronizar |
| D terminal fijo con tarjeta | Sedes con acceso fijo y plantilla estable, o trabajadores sin móvil | G4 | Terminal propio con clave registrada. Sin red, cola cifrada. Un terminal que muere con eventos sin enviar los pierde: mitigar con envío frecuente y latido |
| E ancla local | Crítico, zonas críticas | G5 | Segunda fase. Co-firma por la red local, funciona sin internet |
| F señales independientes | Crítico, corroboración por alarma o llaves | Suma al grado | Segunda fase. Sin red de la sede, la señal llega por el tercero |
| G puente de cuadrilla | Fichaje asistido por un supervisor para trabajadores sin dispositivo propio | G3 | Web Bluetooth no existe en iOS, así que el puente por NFC o por lectura de la credencial del trabajador es el camino. Paquete pendiente |
| H PDA rugerizada | Exteriores, guantes, zonas hostiles | G4 | Modo Kiosco, firma táctil. Gama baja con baterías sellados: ver ciclo de vida |

**Reserva normativa sobre el modelo G.** Una sola fuente secundaria (Genbeta) dice que, según el borrador del real decreto de registro digital, solo la persona trabajadora registraría su jornada con su identificación digital **[R, fuente única]**. Si se confirma tal cual, el fichaje asistido por un supervisor y el puente de cuadrilla necesitarían otra base jurídica o quedarían como excepción documentada. Por eso el modelo G no debe venderse como modelo estándar hasta que lo revise un laboralista, y esta propuesta queda pendiente de esa revisión.

**Correspondencia con los paquetes comerciales.** Esencial usa A, B y G con reglas de anomalía (G1 a G2, con B en G3). Reforzado usa C, D y H (G3 a G4). Crítico añade E, F y sello cualificado (G5). El grado mínimo se configura por zona, no por tenant.

**Recomendación de producto.** Para registro de jornada se recomienda exigir al menos G3 donde sea viable, y mostrar en el informe todos los eventos por debajo de G3. Es la decisión abierta nº 1.

## 6. Reglas configurables en tres niveles

### 6.1 Cómo funciona

* **Plataforma.** Plantillas estándar versionadas, publicadas por OpskrOn, de solo lectura para el cliente. Tienen suelos que ningún nivel inferior puede bajar: libro inmutable, biometría desactivada, posición solo en el evento, y retención mínima por obligación legal.
* **Tenant.** Una copia de la plantilla elegida, con ajustes dentro de los límites. El administrador puede modificarla o solicitar mejoras a OpskrOn.
* **Sede.** Ajustes puntuales sobre la política del tenant, solo en los parámetros que el tenant haya marcado como delegables.

La resolución va de la sede al tenant y a la plataforma, con los suelos de plataforma por encima de todo. Las reglas son **datos versionados** (filas con `valid_from` y `valid_to`), no código. Cada versión se guarda, y un evento queda ligado a la versión de reglas con la que se evaluó, para poder recalcular. Los avisos de convenio son orientativos y no certifican cumplimiento.

### 6.2 Plantillas estándar de la plataforma (v1, NV)

| Plantilla | Para quién | Grado mínimo | Métodos | Reconfirmación |
|---|---|---|---|---|
| Presencia estándar v1 | Oficinas y comercios, bajo riesgo de fraude | G2 (G1 con reglas) | A, B, G | Desactivada |
| Presencia reforzada v1 | Multicentro con registro como evidencia | G3, objetivo G4 | B, C, D, H | Opcional |
| Presencia crítica v1 | Zonas con evidencia contractual o riesgo alto | G4, objetivo G5 | C, D, H, E, F | Activada, pocas por turno |

### 6.3 Parámetros principales y valores por defecto de Presencia reforzada v1

| Parámetro | Valor por defecto (NV) | Nivel donde se cambia | Sin red |
|---|---|---|---|
| Grado mínimo por zona | G3 | Tenant y sede | Se evalúa al sincronizar, el evento se acepta con marca |
| Métodos permitidos por sede | B, C, D | Tenant y sede | Se leen de la política descargada al inicio |
| Antigüedad máxima de un evento offline | 72 horas | Tenant | Pasado el plazo, cuarentena y no aceptación en silencio |
| Radio de geocerca | 100 metros | Sede | Cálculo local con Turf y la geocerca descargada |
| Posición obligatoria | Sí, con alternativa si falla | Tenant | Si no hay posición, el evento se acepta con baja confianza |
| Tolerancia de entrada sin salida | Fin del horario esperado más 60 minutos | Tenant | Cierre automático al sincronizar, con estado "salida no confirmada" |
| Cierre automático | Activado | Tenant | Lo genera el servidor, no el móvil |
| Pausas | Registradas por toque, no computadas | Tenant y sede | Evento local, igual que la entrada |
| Cuenta el desplazamiento entre sedes | No | Tenant | Sin posición continua. Solo hay el par salida y entrada |
| Reconfirmaciones por turno | 0 | Tenant y sede | Si están activas, se programan también en local |
| Ventana de solicitud de corrección del trabajador | 14 días | Tenant | La solicitud se encola |
| Segunda aprobación de corrección | Más de 7 días de antigüedad | Tenant | Requiere servidor |
| Bandas de confianza | Alta desde 80, media desde 50 | Plataforma y tenant | Se calcula en el servidor, el móvil solo muestra el resultado previo |
| Retención del evento | 4 años desde el evento | Suelo de plataforma | n/a |
| Retención de la posición | 90 días | Tenant | n/a |
| Retención de la IP de recepción | 30 días | Tenant | n/a |
| Móvil personal permitido | Sí, con alternativa obligatoria | Tenant | n/a |
| Aviso de convenio | Orientativo, sin bloqueo | Tenant | n/a |
| Texto informativo obligatorio antes de fichar | Sí | Suelo de plataforma | El estado de aceptación va en el claim o se cachea |

Los umbrales de confianza (80 y 50) proceden del simulador de las páginas publicadas y no están calibrados (auditoría F, M5). Se ajustan en el piloto.

### 6.4 Seguridad de las reglas

El motor de reglas usa json-logic-engine con límites de profundidad, de número de operaciones y de tiempo de evaluación, y esquemas validados con Ajv. Una regla se evalúa en el servidor. El cliente solo evalúa lo mínimo necesario sin red (geocerca y ventana de tiempo). Una regla hostil debe fallar cerrada: la evaluación se aborta, el evento se acepta con la marca "evaluación fallida" y se avisa a la plataforma.

## 7. Exportaciones al sistema de nómina del cliente

L1 no calcula nómina. Entrega registros y sumas aritméticas que el cliente lleva a su sistema.

| Exportación | Contenido | Formato | Quién |
|---|---|---|---|
| Registro de jornada | Por trabajador y día: entradas, salidas, pausas, horas registradas, grado de cada evento, estado, correcciones con autor y motivo | CSV UTF-8 con punto y coma, XLSX (biblioteca pendiente) y PDF | Administrador, supervisor (su ámbito), trabajador (su copia) |
| Resumen por periodo | Horas registradas por trabajador y sede, eventos por debajo del grado mínimo, entradas sin salida | CSV y PDF | Administrador |
| Paquete para la Inspección | Registro del periodo, tramo del libro con hashes, pruebas de lote, sellos externos, verificador de hashes y manifiesto firmado | Carpeta comprimida con JSON verificable y PDF | Administrador, auditor temporal |
| Plantilla para el sistema de nómina | Columnas neutras (identificador, fecha, entrada, salida, horas registradas, incidencias) y plantillas por sistema | CSV | Administrador |
| Interfaz de programación y webhooks | Lectura de eventos y jornadas, para clientes con madurez digital alta | JSON | Fase posterior |

Las "horas registradas" no son horas computables: la regla de convenio, la pausa que cuenta como trabajo y las horas extra las decide el cliente. Cada exportación lleva la versión de política con la que se generó, el nivel de grado y el hash del archivo, que se anota en el libro. Las plantillas por sistema de nómina se definirán con la gestoría de cada cliente piloto (formatos NV).

## 8. Qué ocurre sin red, decisión por decisión

| Decisión de diseño | Comportamiento sin red |
|---|---|
| Fichar | Se guarda en la cola cifrada con `event_id`, firma del dispositivo y mensaje de la etiqueta. Confirmación local en menos de un segundo |
| Hora | Hora estimada por el último ancla firmada y el contador monótono. Si cambia el identificador de arranque sin red, `no anclada` |
| Geocerca | Se evalúa en el cliente con el polígono descargado |
| Política | Se usa la versión descargada. Una política nueva no se aplica hasta sincronizar |
| Validar la etiqueta | Lo hace el servidor al sincronizar. Sin red, el toque queda pendiente de validar |
| Revocar un dispositivo | Solo surte efecto al volver la red. Los eventos creados antes de la revocación y sincronizados después se aceptan retenidos y se revisan |
| Kill Switch en PWA | Borra los datos del sitio solo cuando el móvil vuelve a conectar. No es un borrado del dispositivo |
| Corrección | Una solicitud se encola. La aprobación requiere servidor |
| Cierre automático | Lo genera el servidor cuando ve la salida pendiente. Nunca el móvil |
| Cola llena | Aviso al trabajador a los 80 por ciento de la cuota de almacenamiento (NV). No se descartan eventos |
| Exportar | Solo en línea |
| Reconfirmación aleatoria | Se programa en local. Si no llega a tiempo, se anota "no respondida" con poco peso |

## 9. Casos

### 9.1 Caso simple: limpieza de oficinas con 12 sedes pequeñas (X1)

Doce oficinas de dos o tres personas, convenio provincial, un cliente que pide un informe mensual. Complejidad baja en el marco de dimensiones (8 de 40 puntos, sin reglas duras). Paquete Reforzado con modelo C: dos placas por sede (entrada y salida) más una de repuesto, móviles Android propios o de empresa y alternativa para quien no quiera usar el suyo, y Presencia reforzada v1 con grado mínimo G3. El trabajador que se desplaza fichará salida y entrada en cada sede. El administrador carga las sedes y los trabajadores por CSV, y el supervisor revisa pocas alertas a la semana. Esfuerzo previsto: alto en la instalación (45 a 60 minutos por sede, NV) y bajo en la configuración.

### 9.2 Caso simple mínimo: comunidad de vecinos con conserje (X2)

Una sede y dos personas. Paquete Esencial con modelo A o B, plantilla Estándar. El reto es comercial (precio mínimo por sede), no técnico.

### 9.3 Caso complejo: seguridad privada con 25 sedes y subcontrata (X3)

Turnos de 24 horas, regulación sectorial fuerte y un nivel de subcontratación. Puntuación 26 sobre 40 y regla dura de regulación alta. L1 con modelo C y grado mínimo G4 en las zonas de puesto, más L2 y L4 para rondas y cuadrante. Un solo tenant para la empresa y una segunda empresa subcontratada con su propio tenant, con evidencia compartida y sin datos personales ajenos. Se anota la bandera de varias empresas. L6 queda aplazada.

### 9.4 Caso combinado: centro comercial con cuatro empresas (K6)

Limpieza, seguridad, mantenimiento y aparcamiento en zonas compartidas. Cuatro perfiles. L1 por empresa con tenant propio, modelo C con placa y rondas en galerías (G3 a G4), modelo D con tarjeta en muelles (G4) y modelo B en el aparcamiento (G3). La propiedad del centro obtiene una vista de evidencia sin mezclar datos personales de empleados de empresas distintas. La decisión abierta de tenants federados (nº 9) condiciona este caso. Se recomienda piloto por fases con un responsable de integración en el cliente.

### 9.5 Caso combinado: obra con subcontratas (K3)

Acceso de obra con modelo D o H y tarjeta personal, trabajadores temporales con caducidad y autorizante registrado, zona de altura con lista de presentes. L1 aporta el registro. L5 aporta pases y L3 permisos. La responsabilidad laboral de cada empresa es suya, y OpskrOn aporta evidencia, no sustituye el libro oficial de subcontratación.

## 10. Requisitos de producto de L1

Los identificadores RQ-L1 se enlazan con las pruebas en `05_plan_pruebas.md`.

| ID | Requisito |
|---|---|
| RQ-L1-01 | Fichaje de entrada y salida emparejado por trabajador y sede |
| RQ-L1-02 | Aislamiento por tenant con RLS y `tenant_id` solo desde el claim firmado |
| RQ-L1-03 | Libro de solo inserción con hash en servidor, cadena por dispositivo y por tenant |
| RQ-L1-04 | Firma de dispositivo, registro y revocación |
| RQ-L1-05 | Verificación del mensaje de etiqueta: MAC, contador, UID, estado y época de clave |
| RQ-L1-06 | Funcionamiento sin red: cola cifrada, idempotencia, ancla de tiempo y cuarentena |
| RQ-L1-07 | Grado y confianza por evento con motivos, y grado mínimo por zona |
| RQ-L1-08 | Correcciones por adición con autor y motivo, y flujo de solicitud |
| RQ-L1-09 | Alertas de entrada sin salida, salida no confirmada, dispositivo nuevo y baja confianza |
| RQ-L1-10 | Política en tres niveles, versionada, con vigencia futura y vista previa |
| RQ-L1-11 | Alta masiva, baja inmediata y trabajador temporal con autorizante |
| RQ-L1-12 | Portal del trabajador y texto informativo con aceptación |
| RQ-L1-13 | Exportación del registro y paquete para la Inspección con verificador |
| RQ-L1-14 | Vistas de solo lectura de auditor temporal y de representación |
| RQ-L1-15 | Retención de cuatro años, separación de datos personales y baja de cliente |
| RQ-L1-16 | Registro inmutable de acciones administrativas y de soporte |
| RQ-L1-17 | Revocación y Kill Switch con semántica definida por plataforma |
| RQ-L1-18 | Posición solo al fichar, sin seguimiento continuo, y biometría desactivada |
| RQ-L1-19 | Estados de placa (stock, provisionada, reserva, instalada, revocada, destruida) |
| RQ-L1-20 | Confirmación del toque en un segundo de mediana |
| RQ-L1-21 | Usabilidad y accesibilidad, con idioma e información claros |
| RQ-L1-22 | Compatibilidad de dispositivos y degradación declarada por plataforma |
| RQ-L1-23 | Sustitución de placa con método de contingencia durante el intervalo |
| RQ-L1-24 | Sello externo del lote con verificación periódica |
| RQ-L1-25 | Revisión humana obligatoria de la puntuación, sin consecuencia automática |
| RQ-L1-26 | Reglas configurables con límites y fallo cerrado |
| RQ-L1-27 | Cierre automático de salida no confirmada con marca visible |
| RQ-L1-28 | Regla de desplazamiento entre sedes configurable |
| RQ-L1-29 | Alta del dispositivo con código de un solo uso ligado a trabajador y tenant |
| RQ-L1-30 | Registros de la aplicación sin datos personales innecesarios |
