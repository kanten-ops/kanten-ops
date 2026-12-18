# Paneles de control por línea: panel base común y vistas de L1 a L6

Versión 0.1, borrador para revisión del propietario, 25 de noviembre de 2026. Es un documento de diseño: no contiene código de aplicación ni construye nada. Todo lo propuesto es **[NV]** o **[por definir]**. La marca **[V]** significa que el dato se leyó en el archivo del repositorio que se cita, y no valida el diseño que describe. **[R]** es una fuente secundaria o un documento interno que declara haber leído la norma o la biblioteca. Los datos de las maquetas son sintéticos y llevan la etiqueta de ejemplo. El nombre OpskrOn es provisional y se lee de `marca.config.json` **[V]**.

## 1. Resumen de una página

**Qué se propone.** Un solo panel base, igual para todos los clientes, y una vista añadida por cada línea que el cliente active. El panel base muestra siempre cuatro cosas que nadie puede quitar: qué exige acción ahora, si el libro de eventos sigue íntegro, si los terminales envían sus datos, y cuándo llegó el último dato. Encima de esa base se colocan los widgets de L1 a L6 solo si la línea está activada para ese cliente. L6 queda oculta hasta que se cumpla su puerta de activación.

**Para quién es cada pantalla.** El operario ve en el móvil pantallas fijas de una sola acción, sin reconfigurar. El supervisor ve su zona, con cada evento acompañado de su nivel de garantía (G1 a G5) y de los motivos en lenguaje llano. El dispatcher ve cobertura agregada. El administrador del tenant configura. El superadministrador de plataforma solo ve estados técnicos y nunca datos de negocio.

**Qué se prohíbe por diseño.** Ninguna puntuación de personas generada por IA, ningún ranking de trabajadores, ninguna biometría por defecto y ningún dato de más para cada rol. Las listas se ordenan por sede, hora o identificador, nunca por rendimiento.

**Qué pasa sin red.** Cada widget dice de cuándo es su dato. Una franja ámbar fija indica la última hora recibida. El panel nunca confunde "no hay nada" con "no sé".

**Cómo se cambia sin rehacer.** La disposición de los widgets es un dato versionado en tres niveles: estándar de plataforma, ajustes del tenant y ajustes por centro. Cada cambio crea una versión nueva con autor, motivo y vigencia, se previsualiza su impacto y se puede volver atrás publicando una copia de una versión anterior. La marca blanca usa variables CSS con control de contraste.

**Recomendación sobre la rejilla.** Ranuras fijas de tres tamaños en lugar de rejilla libre, porque son más fáciles de probar, de dar soporte, de usar con teclado y de ejecutar en tabletas baratas. El dato guardado es el mismo en ambos casos, de modo que se puede cambiar de opinión después.

**Fase 1.** Solo L1 con un panel mínimo para supervisor, dispatcher y administrador, con distribución fija y sin editor **[V, PLAN_FASE_1]**. El resto llega por etapas con puertas medibles por definir.

**Maquetas.** Nueve, en `maquetas/`, dibujadas en SVG y exportadas a PNG.

**Decisiones del propietario.** Rejilla libre o ranuras, qué widgets son suelo de plataforma, qué ve el dispatcher de personas concretas, qué ve el cliente final en subcontratas, alcance sin red del panel, orden de las líneas tras la fase 1 y si se construye L6. Están numeradas en la sección 8.

**Riesgos principales.** Que una alerta no llegue y el panel parezca tranquilo (L2 y L6, con la Ley 5/2014 en el horizonte), que un aviso orientativo de convenio se lea como certificación (L4), que la lista de visitantes exponga datos de terceros (L5) y que la configuración libre produzca paneles que nadie sabe mantener.

## 2. Principios de diseño

1. **Lo que exige acción va primero.** La bandeja de alertas ocupa la primera ranura en el orden de lectura y se ordena por urgencia y luego por antigüedad. Si no hay nada pendiente, dice "Nada exige acción ahora, última comprobación a las 09:41". El silencio nunca cuenta como normalidad, igual que en L2 y L6 **[V, docs 02 de L2 y L6]**.
2. **Cada evento muestra su nivel de garantía y sus motivos.** El nivel (G1 a G5) y la lista de motivos legibles acompañan a cada fila y a cada detalle. Nunca hay un sí o un no de presencia sin nivel **[V, doc 02 de L1]**. El panel no muestra una puntuación numérica de confianza, porque la fase 1 la retira hasta tener dictamen jurídico **[V, PLAN_FASE_1, recorte 1]**.
3. **Los estados vacíos y sin red son explícitos.** Hay tres estados distintos: vacío ("sin eventos hoy en esta zona"), con datos antiguos ("dato de hace 14 min") y sin conexión ("última copia recibida a las 09:12, hace 29 min"). Cada widget conserva su último valor con su antigüedad. Las acciones que necesitan servidor se desactivan con el motivo escrito.
4. **Accesibilidad como requisito.** Ningún estado depende solo del color: cada urgencia lleva icono y texto. Foco visible, uso completo con teclado, tablas alternativas para cada gráfica, respeto a la preferencia de movimiento reducido y contraste comprobado en modo claro y oscuro. En móvil, objetivos táctiles de 56 px o más para uso con guantes **[NV]**. El objetivo de conformidad es el nivel AA de WCAG **[NV]**, con 4,5 a 1 de contraste para texto normal **[R]**. La prueba L1-U-06 ya exige "sin fallos graves" en el panel **[V, doc 05 de L1]**.
5. **Español primero, preparado para otros idiomas.** Todo texto sale de claves de traducción, sin texto dentro de imágenes y con espacio para cadenas un 40 por ciento más largas **[NV]**. La fase 1 ya incluye next-intl en la pila **[V, PLAN_FASE_1]** y la prueba L1-U-07 pide castellano y una lengua cooficial **[V, doc 05 de L1]**.
6. **Sin puntuaciones ni clasificaciones de personas por IA.** La política de IA no evalúa personas: el nivel y la puntuación pertenecen al evento, no al trabajador, y la tasa de revisiones se mide por zona o dispositivo **[V, NOTA_DISENO_CAPA_IA]**. Ningún widget agrega por trabajador un indicador de rendimiento, tiempo o error.
7. **Sin rankings.** Las listas de personas se ordenan por sede y hora o por identificador, y la pantalla lo dice cuando ayuda ("orden por identificador, no por rendimiento"). No existen widgets de "los mejores" ni "los peores". Los contadores de uso de IA por trabajador no se muestran a supervisores **[V, NOTA_DISENO_CAPA_IA]**.
8. **Sin biometría por defecto.** No hay fotos de rostro ni avatares fotográficos en los paneles, y la firma táctil guarda solo la forma de los trazos **[V, doc 06 de L3]**.
9. **Privacidad del trabajador: cada rol ve el mínimo.** Cada widget del catálogo declara qué campos puede leer cada rol. Los nombres se enmascaran donde el rol no los necesita, y revelarlos deja registro **[NV]**. La posición existe solo en el instante del evento **[V, doc 01 de L1 y CLAUDE.md]**.
10. **Mensajes sobrios y no acusatorios.** "No se ha recibido evidencia de inicio de la ronda de las 22:00" y no "el trabajador no hizo la ronda", porque el servidor no distingue entre quien no la hizo y quien la hizo sin red **[V, doc 02 de L2]**.
11. **Nada se oculta de lo que importa al libro.** El panel solo lee. Ninguna pantalla edita ni borra eventos: toda corrección es un evento nuevo con autor y motivo **[V, CLAUDE.md sección 5]**.

## 3. Panel base común

### 3.1 Estructura

La maqueta 01 muestra el panel base con L1 y L2 activas. Las capas de marca ayudan a ordenar el contenido: la vista en vivo pertenece a Pulse, la integridad y la auditoría a Veritas, y las acciones operativas a Flow **[R, descripción ampliada]**.

| Zona | Contenido | Regla |
|---|---|---|
| Barra superior | Logotipo y marca del cliente, filtros de sede, zona y periodo, indicador de integridad del libro, estado de terminales y sincronización, campana de alertas con contador y botón Exportar | Siempre visible. No se puede quitar ninguno de sus indicadores |
| Barra lateral | Inicio, líneas activas, gestión según rol. Las líneas no activadas se muestran apagadas solo al administrador, con el motivo | Una línea desactivada no ofrece sus widgets a nadie. L6 aparece apagada hasta cumplir su puerta |
| Zona de widgets | Ranuras con los widgets del rol, comunes y de las líneas activas | La primera ranura es la bandeja de alertas |
| Pie de estado | Último dato recibido y hora, antigüedad del panel, modo sin red | Se vuelve ámbar y fijo cuando no hay conexión |

**Filtros.** Sede, zona y periodo (hoy, turno, semana, mes, rango) **[NV]**. Solo estrechan lo que el rol ya puede ver, porque el aislamiento lo impone el servidor con RLS y el `tenant_id` sale del claim firmado **[V, CLAUDE.md sección 4]**. Viajan en la dirección de la página, de modo que una vista se puede compartir con otra persona del mismo rol, patrón que usa el starter de Kiranism **[R, N_plantillas]**. Por defecto el supervisor ve su sede y su zona.

**Indicador de integridad.** Tres estados: íntegro con hora de verificación, verificación pendiente y fallo. El fallo se pinta de alerta, avisa al administrador y a OpskrOn y enlaza al verificador. El libro es de solo inserción y su hash se calcula en el servidor **[V, CLAUDE.md sección 5]**.

**Estado de dispositivos y sincronización.** Terminales activos de los registrados, cola local pendiente, terminales sin envío reciente y revocados. En la fase 1 la revocación y el borrado local se gestionan desde el panel del administrador **[V, PLAN_FASE_1]**.

**Bandeja de alertas.** La campana abre un panel lateral con las mismas alertas que el widget, filtrables por urgencia y línea. No las duplica: es otro acceso al mismo dato. La escala común de urgencia se define en 3.4.

**Exportación.** El botón abre las exportaciones que el rol puede hacer. Cada exportación queda registrada con quién y cuándo, y lleva la versión de política con la que se generó **[V, doc 02 de L1 sección 7]**.

### 3.2 Roles y qué ve cada uno

| Rol | Dónde trabaja | Qué ve | Qué no ve |
|---|---|---|---|
| Operario | Móvil, pantallas fijas de una sola acción | Su estado, su registro, el nivel real de su dispositivo y su cola local | Datos de otras personas, reglas de planificación, avisos de descanso y cualquier puntuación |
| Supervisor | Móvil y navegador | Su zona o cuadrilla: quién está dentro, alertas, cola de revisión, cruces de su sede, con nivel y motivos | Otras sedes, indicadores de rendimiento por persona, posición fuera del evento |
| Dispatcher o centro de llamadas | Navegador, en línea | Cobertura y huecos por sede, órdenes y asignación, escalados. Nombres solo para asignar o avisar | Edición de eventos, reglas, detalle de grado por persona más allá de su política |
| Administrador del tenant | Navegador | Todo su tenant: política, dispositivos, trabajadores, exportaciones, auditoría de cambios, distribución de paneles | Datos de otros tenants. No puede emitirse un pase a sí mismo **[V, doc 02 de L5]** |
| Superadministrador de plataforma | Consola, en línea | Estados técnicos agregados: evaluador, proveedores, versiones, flags | Datos de negocio y contenido de alertas de L6, salvo una sesión de soporte con motivo y consentimiento, registrada **[V, docs 02 de L1 y L6]** |
| Lectores de solo lectura | Navegador | Auditor temporal, representación de los trabajadores y encargado de centro ven los mismos widgets en modo lectura, con nombres enmascarados según la política **[V, docs 02 de L1, L4 y L5]** | Edición, exportación fuera de su alcance |

En la fase 1 no existe consola de superadministración: las operaciones de plataforma van por funciones auditadas **[V, PLAN_FASE_1]**.

**Supervisor en móvil.** La misma configuración se muestra como una lista vertical de widgets en el orden de la distribución, con el contador de alertas fijo arriba. La reordenación en edición usa dnd-kit, que ofrece teclado y avisos para lectores de pantalla **[R, N_plantillas]**.

### 3.3 Widgets obligatorios que no se pueden quitar

El candado de las maquetas marca el suelo de plataforma. Un nivel inferior puede moverlos y cambiar su tamaño dentro de los límites del catálogo, pero no retirarlos ni taparlos **[NV]**.

| Elemento | Quién lo tiene | Por qué es suelo |
|---|---|---|
| Barra de estado del dato (último dato recibido, hora, modo sin red) | Todos los paneles | Evita confundir "no hay nada" con "no sé" |
| Indicador de integridad del libro | Supervisor, administrador, lectores | Es la promesa central del producto |
| `core.alertas`, bandeja de alertas | Supervisor, dispatcher, administrador | Es lo primero que se lee |
| `core.dispositivos_sync`, dispositivos y envío | Supervisor (su zona), dispatcher, administrador | Un terminal sin envío es un riesgo de evidencia perdida |
| `core.auditoria`, auditoría de cambios | Administrador | Todo cambio de reglas y de paneles deja rastro |
| Aviso orientativo de convenio | Paneles de L4 | Evita que un aviso se lea como certificación |
| Aviso "complemento, no central de alarmas" | Paneles de L6 | La presentación y las instrucciones forman parte de la valoración del defecto **[R, doc 06 de L6]** |
| Contador de alertas críticas sin atender | Responsables de respuesta de L6 | Una alerta sin atender no puede quedar fuera de la pantalla |

La decisión final sobre esta lista es del propietario (sección 8, punto 3).

### 3.4 Escala común de urgencia

Cuatro niveles, cada uno con icono y texto, todos [NV]. L2 ya define aviso, alerta y crítica **[V, doc 02 de L2]** y L4 define informativo, aviso y aviso fuerte **[V, doc 02 de L4]**. El panel los unifica así.

| Nivel | Significado | Comportamiento |
|---|---|---|
| Info | Sin acción obligatoria | Se agrupa y no suena |
| Aviso | Revisar durante el turno | Contador, sin sonido |
| Alerta | Actuar hoy o en el turno | Contador resaltado, entra en la cola de resolución. El "aviso fuerte" de L4 ocupa este nivel con su propio rótulo |
| Crítica | Esperar causa daño o el sistema no vigila | Fija en pantalla, exige acuse humano, tiene cadena de escalado. Solo L6, fallos del evaluador de L2, zonas críticas elegidas por el tenant y fallo de integridad |

## 4. Vistas por línea

Cada línea aporta widgets a un catálogo común y un panel de inicio por defecto. Activar una línea crea un borrador de distribución que el administrador revisa y publica. Los identificadores de widget siguen la forma `línea.nombre` y su catálogo completo está en el anexo.

### 4.1 L1 Presencia y jornada

**Objetivo.** Que el supervisor sepa quién está dentro, qué falta frente a lo esperado y qué eventos de baja garantía necesitan una decisión humana, sin puntuaciones. Es la única línea de la fase 1.

| Widget | Pregunta y datos | Estados y acciones | Rol |
|---|---|---|---|
| `L1.cobertura` | ¿Hay presencia donde debe? Esperado, presente y diferencia por sede | Sin horario esperado, dato antiguo. Avisar al supervisor | Supervisor, dispatcher, administrador |
| `L1.sin_salida` | ¿Quién tiene una entrada sin salida? Fichajes abiertos pasado el fin de horario más la tolerancia | Alerta o por confirmar. Marcar atendida con nota | Supervisor |
| `L1.revision` | ¿Qué eventos exigen decisión? Eventos de baja garantía con motivos | Confirmar, pedir aclaración, corregir con motivo. No revisa los propios | Supervisor |
| `L1.correcciones` | ¿Qué correcciones esperan? Solicitudes del trabajador, con antigüedad | Aprobar o rechazar. Más de 7 días pide segunda aprobación | Supervisor, administrador |
| `L1.garantia_zona` | ¿Las zonas alcanzan su mínimo? Eventos por nivel frente al mínimo de la zona | Solo lectura. Rayado bajo el mínimo | Supervisor, administrador |

**Móvil del operario (maqueta 03).** Tres pantallas fijas: Hoy, con el botón "Fichar con la placa", el estado y la cola; Mi registro, con jornadas, nivel y estado de cada evento, y la antigüedad del dato; y Mi dispositivo, con el nivel que alcanza el móvil **[V, doc 02 de L1 sección 4.1]**. Sin red, el toque se guarda y la pantalla dice "guardado en el móvil, se enviará al volver la conexión", nunca un error ni "validado".

**Supervisor y dispatcher (maqueta 02).** El supervisor trabaja con el detalle de un evento a la derecha. El dispatcher ve solo `L1.cobertura` en lectura, con el esperado por sede y día de la semana en la fase 1, porque el cuadrante es L4 **[V, PLAN_FASE_1]**.

**Alertas.** Entrada sin salida: Alerta. Salida no confirmada, dispositivo nuevo, evento de baja confianza y calidad de tiempo sospechosa: Aviso. Corrección con más de 7 días: Info para el administrador **[V, RQ-L1-09 y doc 02 de L1; urgencias NV]**.

**Configurable.** Grado mínimo por zona, métodos permitidos, tolerancia de entrada sin salida, esperado por sede, columnas, filtros por defecto y umbral de antigüedad del dato. **No configurable.** Que el libro no se edita, que el nivel y los motivos están visibles, que nadie revisa lo propio y la ausencia de puntuación numérica.

**Riesgos legales visibles.** Las horas muestran la etiqueta "registradas, no computables" y el panel no calcula nómina. El fichaje asistido por un supervisor (modelo G) lleva la marca "pendiente de revisión laboral", porque una fuente secundaria única indica que el borrador del real decreto reserva el registro a la propia persona **[R, fuente única, doc 02 de L1]**. La posición se muestra solo al fichar, y su uso exige información previa a los trabajadores **[R, doc 06 de L2, artículo 90 de la LOPDGDD]**.

### 4.2 L2 Rondas y puntos de control

**Objetivo.** Mostrar qué rondas van bien, atender las que no y vigilar que el propio sistema evalúa. Es la línea donde más pesa que una alerta no llegue.

| Widget | Pregunta y datos | Estados y acciones | Rol |
|---|---|---|---|
| `L2.rondas_vivo` | ¿Cómo van las rondas del turno? Estado por sede, puntos y nivel de lectura | Abierta, en curso, tardía, completa, incompleta, no iniciada | Supervisor, dispatcher |
| `L2.alertas_ronda` | ¿Qué alerta de ronda está abierta? Alertas A1 a A11 con motivo y destinatario | Reconocer, comentar, escalar, cerrar. Resuelta por evidencia tardía | Supervisor, dispatcher |
| `L2.revision` | ¿Qué saltos y lecturas dudosas revisar? Saltos justificados y lecturas de baja confianza | Aceptar o rechazar con comentario | Supervisor |
| `L2.etiquetas` | ¿Hay placas sin lecturas? Puntos activos sin lecturas en varias rondas esperadas | Aviso de posible daño. Revisar en la sede | Supervisor, administrador |
| `L2.latido` | ¿El sistema está evaluando? Última evaluación y resumen de turno enviado | Verde con hora, o rojo si supera el umbral | Supervisor, administrador |

**Móvil del operario.** Mis rondas, ronda en curso con el siguiente punto, lectura del punto, tarea del punto, saltar, pausar, incidencia, cierre y estado de sincronización **[V, doc 02 de L2 sección 3.1]**. Sin red guarda en la cola y dice "pendiente de validar".

**Supervisor y dispatcher (maqueta 04).** El supervisor ve rondas en vivo, alertas, la línea de tiempo de una ronda y la salud del evaluador. El dispatcher ve la cobertura de rondas, reasigna y atiende la cola de alertas escaladas, y no modifica reglas.

**Alertas.** A2 no iniciada, A4 incompleta, A6 tiempo bajo el mínimo y A9 lectura rechazada: Alerta. A1, A3, A5, A8 y A10: Aviso. A7: Aviso, o Alerta en zonas críticas. A11: según la incidencia. Evaluador sin latido: Crítica en el panel del tenant **[V, doc 02 de L2; la urgencia crítica del latido es NV]**.

**Configurable.** Rutas, ventanas y tolerancias, destinatarios y cadena de escalado, catálogos de motivos y qué widgets se muestran. **No configurable.** La generación de A9 y A10, el resumen de turno y los límites duros de plataforma **[V, doc 02 de L2 sección 4]**.

**Riesgos legales visibles.** Los artículos 5.1.a, 5.2 y 41.1.e de la Ley 5/2014 sitúan las rondas de vigilancia en actividad reservada a empresas de seguridad privada, y el producto decide no vender L2 como vigilancia **[R, doc 06 de L2]**. En el panel eso significa tres cosas: el vocabulario es neutro (rondas, evidencia, control), la plantilla de vigilancia solo aparece en tenants con la declaración exigida y ningún widget dice "seguridad" ni "alarma". Un banner recuerda que L2 apoya el control y no sustituye a un servicio de respuesta. Los textos de alerta no acusan.

### 4.3 L3 Órdenes y mantenimiento

**Objetivo.** Que el dispatcher valide y asigne con las cualificaciones a la vista, que el supervisor cierre lo que está pendiente y que ninguna orden quede sin acta.

| Widget | Pregunta y datos | Estados y acciones | Rol |
|---|---|---|---|
| `L3.bandeja` | ¿Qué solicitudes esperan? Solicitudes con sede, activo y prioridad | Validar, rechazar, asignar. En línea | Dispatcher |
| `L3.abiertas_prioridad` | ¿Cuánto hay abierto? Órdenes abiertas por prioridad | Solo lectura. Avisos de plazo, sin penalizaciones | Dispatcher, supervisor, administrador |
| `L3.revision` | ¿Qué cierres y conflictos revisar? Cierres sin firma, conflictos, ejecutadas tras reasignación | Aprobar cierre, resolver propuesta | Supervisor, dispatcher |
| `L3.actas` | ¿Qué actas faltan? Ejecutadas sin firma, resguardos provisionales, actas v2 | Pedir firma, ver acta. Alerta si la firma no coincide con la huella | Supervisor, administrador |
| `L3.cualificaciones` | ¿Qué cualificaciones caducan? Vencimientos próximos en agregado | Aviso al administrador | Administrador, prevención |

**Móvil del operario.** Mis órdenes de hoy, identificar activo, tarjeta de acción única, foto, medición, incidencia, cierre y acta, con lectura en voz alta **[V, doc 02 de L3]**. Sin red todo va a la cola y el acta sale como resguardo provisional.

**Supervisor y dispatcher (maqueta 05).** El dispatcher asigna con una tabla de candidatos ordenada por identificador. Quien no tiene la cualificación vigente aparece como no seleccionable con su motivo. El cuadrante se muestra como contexto y no bloquea una urgencia.

**Alertas.** Versión de plantilla retirada por seguridad con cierre bloqueado, huella de manual distinta y acta que no coincide con la huella: Alerta. Retraso frente al objetivo, cierre sin firma y conflicto pendiente: Aviso. Cualificación próxima a caducar: Info o Aviso **[V, doc 02 de L3; urgencias NV]**.

**Configurable.** Plantillas, prioridades, objetivos de plazo, quién resuelve conflictos y los widgets visibles. **No configurable.** El bloqueo de paso de seguridad sin foto, el bloqueo sin cualificación vigente, la huella de manuales y que nadie reabre una orden cerrada.

**Riesgos legales visibles.** El acta lleva firma electrónica simple, que puede impugnarse, y nunca muestra precios ni totales **[V, docs 02 y 06 de L3]**. Las fichas de dosis las carga y valida el cliente, y OpskrOn no decide quién cumple una cualificación como la del riesgo eléctrico **[R, doc 06 de L3]**. Las fotos no deben incluir personas, y esa política va visible en la tarjeta de foto.

### 4.4 L4 Turnos y cuadrantes

**Objetivo.** Mostrar si los turnos están cubiertos, qué avisos orientativos de descanso hay y dónde difiere lo planificado de lo fichado, sin bloquear nunca al planificador. El cuadrante en sí es una pantalla propia, no un widget.

| Widget | Pregunta y datos | Estados y acciones | Rol |
|---|---|---|---|
| `L4.huecos` | ¿Hay turnos sin cubrir? Previstos y cubiertos por sede y turno | Cubierto, hueco, provisional (pase pendiente) | Supervisor, dispatcher |
| `L4.cruce` | ¿Qué difiere entre plan y fichajes? Discrepancias del día con nivel de cada evento | Coincide, llegada tarde, sin fichaje. Revisar con comentario | Supervisor |
| `L4.avisos` | ¿Qué avisos de cuadrante hay? Regla, versión, origen y gravedad | Informativo, aviso, aviso fuerte. Ver fuente | Supervisor, administrador |
| `L4.solicitudes` | ¿Qué cambios esperan? Cambios y permutas con vista previa de avisos | Aprobar, rechazar con motivo | Supervisor |
| `L4.sustituciones` | ¿Qué cobertura falta? Celdas con cobertura necesaria y pases pendientes | Pedir pase al administrador | Dispatcher |

**Móvil del operario.** Mi turno, Mi mes, Pedir cambio, Avisos y Voz. No hay pantalla de reglas ni de avisos de descanso para el operario, que no es destinatario de los avisos de planificación **[V, doc 02 de L4 sección 5.1]**.

**Supervisor y dispatcher (maqueta 06).** El supervisor ve avisos y cruce de su sede. El dispatcher ve huecos de varias sedes y pide pases, sin datos personales de otras empresas.

**Alertas.** Aviso de cuadrante: Info, Aviso o Aviso fuerte según la gravedad que fije la regla, nunca bloqueo **[V, doc 02 de L4 sección 4]**. Sin fichaje en el cruce: Alerta. Cobertura necesaria: Aviso, que sube a Alerta al acercarse el turno. Cuadrante de la semana próxima sin publicar: Aviso **[urgencias NV]**.

**Configurable.** Tipos de turno, parámetros de regla con fuente declarada, delegación por sede, plantillas de rotación y widgets visibles. **No configurable.** La gravedad máxima (no existe bloqueo), la separación entre plan y registro de jornada y la ausencia de datos de salud.

**Riesgos legales visibles.** Un banner fijo dice que los avisos son orientativos y no certifican cumplimiento de ley ni de convenio, y cada aviso muestra su origen: plataforma o "ajuste del cliente". Los valores de convenio son del cliente y llevan su fuente. El cruce informa y no puntúa. Las reglas deben ser legibles para la representación de los trabajadores, por los derechos de información sobre sistemas de organización del trabajo que cita el documento legal de L4 **[V el texto, NV el alcance, doc 06 de L4]**. La calificación de un cambio como sustancial no la hace el panel.

### 4.5 L5 Visitantes y accesos

**Objetivo.** Que recepción sepa quién está dentro con la antigüedad exacta del dato, que los pases temporales caduquen a la vista y que el pase de lista de emergencia funcione sin red.

| Widget | Pregunta y datos | Estados y acciones | Rol |
|---|---|---|---|
| `L5.presentes` | ¿Quién está dentro? Persona, tipo, anfitrión, entrada y salida prevista | En vivo, dato con antigüedad, vacío. Cerrar visita con motivo | Recepción, encargado, prevención |
| `L5.pases` | ¿Qué pases siguen vigentes? Pases activos y cuenta atrás | Vigente, caduca en menos de 15 min, revocado. Revocar | Recepción, administrador |
| `L5.pase_lista` | ¿Quién falta en una evacuación? Lista por zona | Localizado, no localizado, ausente. Imprimir hoja | Recepción, prevención |
| `L5.excepciones` | ¿Qué anomalías hay? Visitas sin salida, pases fuera de ventana, entregas fallidas | Resolver con motivo | Administrador, encargado |
| `L5.previstas` | ¿Quién llega hoy? Visitas preregistradas | Recibir | Recepción, anfitrión |

**Móvil.** El visitante usa el quiosco de recepción y no tiene panel. El sustituto con pase ve una sola pantalla: estado del pase, cuenta atrás y botón de entrada y salida. El anfitrión ve "Mis visitas de hoy" **[V, doc 02 de L5, pantallas P4 y P8]**.

**Recepción y encargado (maqueta 07).** Recepción trabaja en tableta con la lista local si se pierde la red.

**Alertas.** Visita sin salida y pase que caduca en menos de 15 minutos: Aviso. Pase con eventos fuera de ventana e intento de reclamación repetido: Alerta. Entrega fallida: Info. Lista antigua: Aviso, a partir de 15 minutos como propuesta **[V, doc 02 de L5; urgencias NV]**. Un pase de lista activo mantiene una Alerta fija hasta cerrarse.

**Configurable.** Catálogo de motivos, zonas con aprobación del anfitrión, umbral de antigüedad, plantillas de aviso y quién puede emitir pases. **No configurable.** El tope de 24 horas por pase, la caducidad obligatoria, el autor registrado de cada pase y que un administrador no se emite un pase a sí mismo.

**Riesgos legales visibles.** Los visitantes son terceros sin relación laboral, así que el panel minimiza: la selección de anfitrión muestra solo nombre de pila y departamento, el nombre completo se enmascara fuera de recepción y de la persona que está dentro, y el auditor lo ve enmascarado por defecto **[V, doc 02 de L5]**. La retención propuesta es de 30 días con borrado programado **[R, doc 06 de L5]**. El aviso informativo de dos capas, apoyado en el artículo 14 del RGPD, se muestra al visitante **[R, doc 06 de L5]**. El pase de un sustituto lleva la nota de que el alta laboral es del cliente.

### 4.6 L6 Seguridad y emergencias

**Objetivo.** Dar al responsable de respuesta una cola de alertas que no se puede ignorar, con la cadena de escalado a la vista y la salud de los canales. Está desactivada por defecto y sus widgets no existen en el catálogo visible hasta cumplir la puerta de activación.

| Widget | Pregunta y datos | Estados y acciones | Rol |
|---|---|---|---|
| `L6.cola` | ¿Qué alerta nadie ha asumido? Alertas con cadena, acuses y asunción | Abierta, acusada, asumida, escalada. Acusar, asumir, llamar, falsa alarma | Responsable de respuesta |
| `L6.canales` | ¿Los canales funcionan? Última prueba de cada canal | Correcto, degradado, no disponible | Responsable, administrador |
| `L6.sesiones` | ¿Cuántas sesiones hay activas? Agregado, sin contenido de alertas | Activas, con plazo próximo | Responsable, administrador |
| `L6.simulacros` | ¿Responde la cadena? Simulacros y falsas alarmas por zona | Solo lectura. Nunca por trabajador | Administrador, prevención |
| `L6.estados` | ¿Qué protección hay? Cuatro estados: activa, degradada, no disponible, inactiva | Texto, icono y color | Responsable, administrador |

**Móvil del trabajador solitario.** Comprobación previa, datos de la sesión, sesión activa con "Estoy bien" y SOS de pulsación sostenida, preaviso y cierre. Sin red no permite iniciar una sesión, y en sesión muestra "Sin conexión" con alternativas manuales mientras el servidor mantiene el plazo **[V, doc 02 de L6 sección 5.1]**.

**Responsable (maqueta 08).** La pantalla separa acusar de asumir: la cadena solo para al asumir. "Llamar" abre el marcador del teléfono del responsable.

**Alertas.** Inactividad vencida, SOS y alerta sin atender: Crítica. Protección no disponible: Alerta. Canal degradado y canario fallido: Aviso, que sube a Alerta si queda menos de dos canales sanos **[V, doc 02 de L6; urgencias NV]**.

**Configurable.** Modos activados, duraciones, intervalos, cadena de escalado y simulacros, dentro de límites que cada nivel solo puede endurecer. **No configurable.** El mínimo de dos canales y dos personas verificadas, el canario, el acuse humano y la ausencia de aviso de caída **[V, doc 02 de L6 sección 6]**.

**Riesgos legales visibles.** La Ley 5/2014, en sus artículos 5.1.g, 5.2 y 47, reserva a empresas de seguridad privada la recepción y verificación de señales de alarma, y el producto decide que OpskrOn nunca recibe, verifica ni transmite alertas ni avisa al 112 **[R, doc 06 de L6]**. El panel lo refleja con un banner fijo, con enlaces de marcación que el responsable ejecuta y con la prohibición de rótulos como "protegido" o "garantizado", porque la presentación y las instrucciones cuentan en la valoración del defecto del producto **[R, Directiva 2024/2853, doc 06 de L6]**. El superadministrador no ve contenido de alertas ni datos de trabajadores, ni siquiera por configuración. Nada de esto es asesoramiento legal: un abogado debe revisarlo antes de activar la línea.

## 5. Configuración y capacidad de cambio

### 5.1 Tres niveles

La regla de CLAUDE.md es configuración en tres niveles, plataforma, tenant y centro, guardada como datos versionados y no como código **[V, CLAUDE.md sección 11]**. Para los paneles significa lo siguiente.

| Nivel | Quién lo cambia | Qué contiene |
|---|---|---|
| Estándar de plataforma | OpskrOn, con aprobación de un segundo superadministrador **[V, doc 02 de L4]** | Catálogo de widgets, distribuciones por defecto por rol y línea, suelos (widgets bloqueados), tema por defecto, textos |
| Ajustes del tenant | Administrador del tenant | Distribución por rol, qué bloquea para los centros, tema de marca, qué delega, vistas compartibles |
| Ajustes por centro | Administrador del tenant o del centro si se le delega | Orden, visibilidad y tamaño dentro de lo no bloqueado, filtros por defecto, umbrales delegados |

### 5.2 Qué puede cambiar cada rol

| Cambio | Operario | Supervisor | Dispatcher | Admin tenant | Superadmin |
|---|---|---|---|---|---|
| Catálogo y suelos | No | No | No | No | Propone y publica con segunda aprobación |
| Distribución por rol del tenant | No | No | No | Sí | No |
| Distribución de su centro | No | No | No | Sí, y delega | No |
| Vista guardada propia | No | Sí | Sí | Sí | No |
| Compartir una vista con su mismo rol | No | Si el admin lo permite | Si el admin lo permite | Sí | No |
| Marca y tema | No | No | No | Sí, con control de contraste | Solo el tema por defecto |
| Idioma de su pantalla | Sí | Sí | Sí | Sí | Sí |

El panel del operario no se reconfigura: sus pantallas son estados cerrados con sus variantes sin red **[V, N_plantillas sección 7]**.

### 5.3 Vistas guardadas

Una vista guardada es un conjunto de filtros más, opcionalmente, una referencia a una distribución. Es personal y puede compartirse con el mismo rol del mismo tenant. Una vista nunca amplía el alcance de datos, porque los filtros solo estrechan lo que la política de acceso permite. Si una línea se desactiva, la vista conserva su referencia y muestra un marcador "widget no disponible" en lugar de romperse.

### 5.4 Widgets por línea activada

El catálogo marca la línea que cada widget requiere. El servidor filtra al leer los widgets de las líneas que el tenant no tiene activas, y la distribución conserva las instancias, de modo que desactivar y reactivar una línea no pierde la disposición **[R, N_plantillas sección 8]**. Al activar una línea se crea un borrador con los widgets sugeridos, que el administrador revisa y publica. L6 nunca se añade sola y exige la puerta de activación.

### 5.5 Marca blanca y contraste

El tema del cliente son variables CSS que se aplican en la raíz, igual que los tokens `--k-*` de la identidad provisional, que definen color primario, de alerta, de información, de aviso, de enfoque, superficies y tipografía en modo claro y oscuro **[V, tokens.css]**. El panel lee `--marca-nombre` y `--marca-sufijo` **[V]**.

* **Qué puede cambiar el cliente.** Logotipo, color primario y su texto sobre primario, y opcionalmente el color de información. Son los valores `tokens_light` y `tokens_dark` del tema.
* **Qué no puede cambiar.** Los colores y símbolos de urgencia (info, aviso, alerta, crítica) y de estado (íntegro, fallo), porque su significado debe ser el mismo en todos los tenants **[NV]**.
* **Control de contraste.** Antes de publicar el tema se calcula el contraste de texto sobre fondo, de iconos sobre superficie y del primario sobre su texto, en modo claro y oscuro. El mínimo es 4,5 a 1 para texto normal y 3 a 1 para texto grande y componentes de interfaz **[R, WCAG 2.x nivel AA]**. Si falla, no se publica y se propone el color válido más cercano. El informe de contraste se guarda con la versión del tema.
* **Gráficas.** Las series no se distinguen solo por color: llevan etiqueta, patrón o tabla alternativa **[NV]**.

### 5.6 La distribución como dato versionado

Es una propuesta de estructura **[NV]**, sin código ni SQL. Cada fila es inmutable una vez publicada y un cambio es una versión nueva. Sigue el modelo de N_plantillas sección 8 **[R]** y las convenciones de versiones con vigencia de L1, L4 y L5 **[V]**.

```json
{
  "schema_version": 1,
  "dashboard_key": "inicio",
  "role_key": "supervisor",
  "scope": "centro",
  "center_id": "sede-a",
  "version_no": 4,
  "based_on": { "scope": "tenant", "version_no": 3 },
  "valid_from": "2026-12-01",
  "status": "borrador",
  "reason": "Añadir rondas al panel del supervisor",
  "locked_widgets": ["a1", "d1"],
  "breakpoints": {
    "lg": [
      { "i": "a1", "widget_type": "core.alertas", "widget_version": 2,
        "x": 0, "y": 0, "w": 6, "h": 2, "static": false,
        "config": { "urgencias": ["critica", "alerta", "aviso"] } },
      { "i": "d1", "widget_type": "core.dispositivos_sync", "widget_version": 1,
        "x": 0, "y": 2, "w": 6, "h": 2, "static": false, "config": {} }
    ],
    "md": [],
    "sm": []
  },
  "content_hash": "calculado en el servidor"
}
```

El `tenant_id` no figura en el cuerpo: sale del claim firmado. El layout contiene solo referencias al catálogo, nunca consultas ni código, y cada widget obtiene sus datos de una vista del servidor con RLS. Un layout manipulado puede mostrar como mucho un widget que el rol no puede cargar, y el servidor lo rechaza **[R, N_plantillas sección 8]**.

Otras dos piezas, también [NV]:

```json
{ "tenant_theme": { "version_no": 2, "tokens_light": { "k-primary": "#0B7A6F" },
  "tokens_dark": { "k-primary": "#54A29A" }, "logo_ref": "logo-cliente",
  "contrast_report": { "estado": "correcto" }, "valid_from": "2026-12-01" } }
```

```json
{ "saved_view": { "dashboard_key": "inicio", "filters": { "sede": "A", "periodo": "turno" },
  "layout_ref": null, "shared_with_role": false } }
```

### 5.7 Reglas de herencia y reversión

1. La distribución efectiva se calcula de plataforma a tenant y a centro. Cada nivel parte de una copia con `based_on`, no de un parche sobre el superior.
2. Un nivel inferior solo puede mover, redimensionar o quitar lo que el superior no bloqueó. Un suelo de plataforma nunca se puede bajar.
3. Una versión nueva de plataforma llega al tenant como propuesta con comparación frente a su versión actual. Nunca se adopta sola **[V, doc 02 de L4 sección 4.2]**.
4. Antes de publicar se muestra un impacto: qué roles y cuántos usuarios cambian y qué widgets aparecen o desaparecen por rol.
5. La publicación tiene vigencia actual o futura, nunca retroactiva. Las pantallas ya abiertas no cambian hasta recargar.
6. Publicar es un evento del libro con autor y motivo. Para volver atrás se publica una copia de una versión anterior, y "Volver al estándar" crea un borrador igual a la versión vigente de plataforma.
7. Un widget retirado del catálogo se sustituye por un marcador, nunca por una página rota.
8. Editar es solo en línea. Sin red, el panel se abre con la última distribución resuelta y su `version_no`, guardada en el dispositivo con los datos en caché **[R, N_plantillas sección 8]**.

### 5.8 Rejilla libre o ranuras fijas

La decisión sigue abierta **[V, N_plantillas sección 7]**. Mi recomendación es **ranuras fijas** sobre 12 columnas, con tres anchos (un tercio, mitad y completo) y alturas en múltiplos fijos, más un modo de edición explícito con botones de mover, ancho y quitar **[NV]**. Los argumentos:

* **Soporte y pruebas.** Con ranuras hay pocas combinaciones y soporte puede reproducir un panel desde su JSON. Con una rejilla libre cada cliente produce un diseño distinto que nadie ha probado.
* **Accesibilidad.** Los botones de edición cubren teclado y lector de pantalla sin depender del arrastre. Los README de react-grid-layout y gridstack no mencionan teclado **[R, N_plantillas]**.
* **Seguridad de lectura.** Los tamaños mínimos del catálogo impiden que un widget bloqueado quede ilegible o escondido bajo otro.
* **Equipos modestos.** El diseño predecible rinde mejor en tabletas y PDAs baratas, que son el hardware objetivo.
* **Lo que se pide al propietario se cumple.** Espacio y posibilidades de cambio vienen del catálogo, de las distribuciones por rol y de las vistas guardadas, no de arrastrar píxeles.

Consecuencia sobre la pila: con ranuras puede bastar dnd-kit sobre CSS Grid y react-grid-layout deja de ser necesaria **[NV]**. El spike de dos días de N_plantillas se reduce a comprobar teclado, táctil y rendimiento de esa combinación, y react-grid-layout 2.3.0 (MIT) queda como plan B **[R]**. El dato guardado usa `x`, `y`, `w` y `h` en ambos casos, así que pasar a rejilla libre más adelante no obliga a migrar datos. La maqueta 09 muestra el modo de edición.

## 6. Maquetas

Las nueve maquetas están en `maquetas/` como SVG con su PNG. Los datos son sintéticos y cada una lleva la etiqueta "EJEMPLO, DATOS SINTÉTICOS". Los candados marcan suelo de plataforma, las líneas apagadas con borde discontinuo son líneas no activadas y cada urgencia lleva icono y texto. Se comprobó que no se solapan renderizándolas con Playwright a PNG.

![Maqueta 01: panel base común](maquetas/maqueta_01_panel_base.svg)

![Maqueta 02: L1, vista del supervisor](maquetas/maqueta_02_L1_supervisor.svg)

![Maqueta 03: L1, móvil del operario](maquetas/maqueta_03_L1_movil_operario.svg)

![Maqueta 04: L2, rondas](maquetas/maqueta_04_L2_rondas.svg)

![Maqueta 05: L3, órdenes y mantenimiento](maquetas/maqueta_05_L3_ordenes.svg)

![Maqueta 06: L4, turnos y cuadrantes](maquetas/maqueta_06_L4_turnos.svg)

![Maqueta 07: L5, visitantes y accesos](maquetas/maqueta_07_L5_visitantes.svg)

![Maqueta 08: L6, seguridad y emergencias](maquetas/maqueta_08_L6_seguridad.svg)

![Maqueta 09: modo de edición de la distribución](maquetas/maqueta_09_modo_edicion.svg)

Son baja fidelidad: fijan contenido, jerarquía y estados, no el diseño visual final.

## 7. Plan por etapas

### 7.1 Fase 1: solo L1 con panel mínimo

Entra lo que el plan de la fase 1 ya aprueba **[V, PLAN_FASE_1]**: supervisor con quién está dentro, cola de revisión y resolución de alertas; dispatcher con cobertura de solo lectura y esperado por sede y día; administrador con dispositivos y revocación, trabajadores, CSV y temporales, exportaciones y una plantilla de política limitada. El operario tiene Hoy, Mi registro y Mi dispositivo. Los widgets que entran son `core.alertas`, `core.presentes`, `core.dispositivos_sync`, `core.integridad`, `core.auditoria` y los cinco de L1.

La distribución es fija por rol y se declara con el formato de 5.6 como una única fila de plataforma, de modo que el editor posterior no obligue a migrar. Se refresca por consulta periódica, sin Realtime ni mapas. Quedan fuera el editor de distribución, la marca blanca, la consola de superadministración, las notificaciones por correo o push y las líneas L2 a L6 **[V, PLAN_FASE_1]**. Realtime se aplaza porque exige pruebas de carga que el piloto no necesita.

**Puerta de la fase 1.** L1-F-32, L1-R-06, L1-U-04, L1-U-06 y L1-U-07 pasan, un supervisor resuelve una alerta en menos de dos minutos en las sesiones y no hay fallos graves de accesibilidad **[V, PLAN_FASE_1 sección 1.7 y doc 05 de L1]**.

### 7.2 Etapas posteriores

El orden es propuesta **[NV]** y cada puerta es **[por definir]**, salvo la que cita una prueba existente.

| Etapa | Contenido | Puerta medible (por definir) |
|---|---|---|
| E2 | Editor de distribución con ranuras, vistas guardadas, marca blanca con control de contraste, actualización en vivo con presupuesto de canales | Un administrador cambia y publica una distribución en menos de [por definir] minutos. Contraste sin fallos en ambos modos |
| E3 | Paneles de L2 y L3, con widgets de latido y de huella de manuales | Alertas A2 y A4 entregadas y acusadas en [por definir]. Cero lecturas cruzadas entre tenants |
| E4 | Paneles de L4 y L5 | Revisión laboral y de protección de datos hecha. Pase de lista funciona sin red en terminal real |
| E5 | Panel de L6, solo si se aprueba la línea | Puerta de activación de L6 cumplida, revisión jurídica favorable y simulacro completo con cadena real |

### 7.3 Criterios de aceptación de diseño y pruebas

* **Accesibilidad.** Revisión con teclado y lector de pantalla de cada panel. Contraste verificado de forma automática en cada tema. Objetivos táctiles medidos en móvil con guantes. Tablas alternativas para cada gráfica. Cada urgencia con icono y texto.
* **Rendimiento con muchos eventos.** Tablas virtualizadas con TanStack Virtual y paginación **[R, N_plantillas]**. Prueba con 12 meses de eventos de una sede (L1-R-06) y con la subida de 500 eventos tras una semana sin red (L1-R-03) **[V, doc 05 de L1]**. Tiempo de primera pantalla en tableta de gama baja: **[por definir]**. Tamaño de la PWA menor de 5 MB como objetivo **[V, doc 05 de L1, L1-R-08]**.
* **Sin red.** El panel se abre con la última distribución y datos cacheados, cada widget muestra su antigüedad, las acciones de servidor se desactivan con motivo, y editar la distribución queda bloqueado. Se prueba con corte de red en mitad de una sesión y con reinicio sin red.
* **Aislamiento entre clientes en lo que ve cada rol.** Para cada widget y cada uno de los cinco roles, una consulta del tenant A devuelve cero filas del tenant B, y una distribución que referencia un widget no permitido al rol es rechazada y mostrada como marcador **[V, L1-S-14 a S-18 como base]**. El superadministrador no puede leer tablas de negocio. El dispatcher no puede obtener campos que su política no le concede.
* **Sin clasificación de personas.** Una revisión del catálogo rechaza cualquier widget que ordene o agregue por trabajador un indicador de rendimiento, tiempo, error o confianza **[NV]**.
* **Idioma.** Prueba de seudotraducción y de textos largos, sin cortes ni solapes.

## 8. Decisiones abiertas para el propietario

1. **Rejilla libre o ranuras fijas.** Recomendación: ranuras (5.8).
2. **Qué puede guardar un supervisor.** Recomendación: filtros y orden propio dentro de la distribución del tenant, sin crear distribuciones nuevas.
3. **Qué widgets son suelo de plataforma.** La lista de 3.3 es una propuesta. Hay que confirmarla, sobre todo el contador de L6 y el banner de L2.
4. **Si el panel del operario nunca se reconfigura.** Recomendación: nunca.
5. **Qué ve el dispatcher de personas concretas.** Nombre, nivel y posición de eventos: ¿solo para asignar o avisar, o siempre?
6. **Qué ve el cliente final en subcontratas y centros con varias empresas.** Depende de la decisión de tenants federados que L1 deja abierta **[V, doc 02 de L1, decisión 9]**.
7. **Alcance sin red del panel del supervisor.** Recomendación: abrir con la última copia y mostrar su edad.
8. **Tope de widgets por panel y presupuesto de tiempo real.** Cada widget en vivo consume parte del canal por tenant **[R, N_plantillas]**.
9. **Si el fallo del evaluador de L2 se muestra como Crítica al tenant** o solo a OpskrOn, que es lo que hoy describe el documento de L2 como señal interna.
10. **Orden de las líneas tras la fase 1** y si L6 se construye. Recomendación: L2 y L3, luego L4 y L5, L6 al final y condicionada.
11. **Qué parte del tema puede cambiar el cliente.** Recomendación: marca y primario sí, urgencias no.
12. **Si el nombre del producto aparece en el panel del cliente o solo su marca**, dado que el nombre sigue sin comprobar **[R, descripción ampliada]**.
13. **Idioma de arranque.** Castellano y una lengua cooficial, con otros idiomas después.

**Qué debe validar un diseñador humano.** Jerarquía visual y densidad, el sistema de urgencia y su accesibilidad real, la iconografía, el comportamiento en pantallas pequeñas y la coherencia con la identidad provisional. Las maquetas fijan contenido, no estética.

**Qué debe validar un usuario real del campo.** Se recomienda probar las maquetas con supervisores reales en la verificación, con tareas concretas: encontrar qué exige acción en cinco segundos, resolver una entrada sin salida, entender "G3" y sus motivos, leer el aviso sin red, y detectar cuándo un dato es antiguo. Con operarios, comprobar la comprensión de los estados (la prueba L1-U-02 pide 90 por ciento **[V, doc 05 de L1]**) y el uso con guantes. Un abogado debe revisar los textos de los avisos de L2, L4, L5 y L6 antes de mostrarlos a clientes.

## 9. Anexo: catálogo de widgets

La columna "Configurable" indica lo que cambian los niveles inferiores: posición y tamaño (P), filtros por defecto (F), umbrales (U) y columnas (C). "Suelo" significa que no se puede quitar.

| Id | Línea | Rol | Datos | Configurable |
|---|---|---|---|---|
| `core.alertas` | Núcleo | Supervisor, dispatcher, admin | Alertas abiertas por urgencia y antigüedad | P, F. Suelo |
| `core.presentes` | Núcleo | Supervisor, dispatcher (agregado), admin | Entradas y salidas de L1 y, si está activa, visitas de L5 | P, F, C |
| `core.dispositivos_sync` | Núcleo | Supervisor (zona), dispatcher, admin, superadmin (agregado) | Terminales, cola, última sincronización, revocados | P, U. Suelo |
| `core.integridad` | Núcleo | Supervisor, admin, lectores, superadmin (global) | Verificación de cadena, último sello | P. Suelo |
| `core.auditoria` | Núcleo | Admin | Cambios de política, dispositivos, trabajadores, paneles | P, F. Suelo |
| `L1.cobertura` | L1 | Supervisor, dispatcher, admin | Esperado, presente, diferencia por sede | P, F, U |
| `L1.sin_salida` | L1 | Supervisor | Entradas sin salida y tolerancia | P, U |
| `L1.revision` | L1 | Supervisor | Eventos de baja garantía, motivos | P, F |
| `L1.correcciones` | L1 | Supervisor, admin | Solicitudes de corrección y antigüedad | P, F, U |
| `L1.garantia_zona` | L1 | Supervisor, admin | Eventos por nivel frente al mínimo de zona | P, F |
| `L2.rondas_vivo` | L2 | Supervisor, dispatcher | Estado de rondas, puntos, nivel de lectura | P, F, C |
| `L2.alertas_ronda` | L2 | Supervisor, dispatcher | Alertas A1 a A11, destinatario, estado | P, F |
| `L2.revision` | L2 | Supervisor | Saltos y lecturas de baja confianza | P, F |
| `L2.etiquetas` | L2 | Supervisor, admin | Puntos sin lecturas | P, U |
| `L2.latido` | L2 | Supervisor, admin | Última evaluación, resumen de turno | P, U |
| `L3.bandeja` | L3 | Dispatcher | Solicitudes, sede, activo, prioridad | P, F |
| `L3.abiertas_prioridad` | L3 | Dispatcher, supervisor, admin | Órdenes abiertas por prioridad | P, F |
| `L3.revision` | L3 | Supervisor, dispatcher | Cierres sin firma, conflictos | P, F |
| `L3.actas` | L3 | Supervisor, admin | Actas pendientes, huellas | P, F |
| `L3.cualificaciones` | L3 | Admin, prevención | Vencimientos próximos en agregado | P, U |
| `L4.huecos` | L4 | Supervisor, dispatcher | Turnos previstos y cubiertos | P, F |
| `L4.cruce` | L4 | Supervisor | Plan frente a fichajes del día | P, F, U |
| `L4.avisos` | L4 | Supervisor, admin | Avisos con regla, versión y origen. Suelo del aviso orientativo | P, F |
| `L4.solicitudes` | L4 | Supervisor | Cambios y permutas | P, F |
| `L4.sustituciones` | L4 | Dispatcher | Celdas sin cubrir, pases pendientes | P, F |
| `L5.presentes` | L5 | Recepción, encargado, prevención | Presentes, tipo, anfitrión, antigüedad | P, F, U, C |
| `L5.pases` | L5 | Recepción, admin | Pases activos y caducidad | P, U |
| `L5.pase_lista` | L5 | Recepción, prevención | Lista por zona de evacuación | P |
| `L5.excepciones` | L5 | Admin, encargado | Visitas sin salida, pases fuera de ventana | P, F |
| `L5.previstas` | L5 | Recepción, anfitrión | Visitas preregistradas | P, F |
| `L6.cola` | L6 | Responsable de respuesta | Alertas, cadena, acuses, asunción. Suelo | P |
| `L6.canales` | L6 | Responsable, admin | Última prueba por canal | P, U |
| `L6.sesiones` | L6 | Responsable, admin | Sesiones activas (agregado) | P |
| `L6.simulacros` | L6 | Admin, prevención | Simulacros, falsas alarmas por zona | P, F |
| `L6.estados` | L6 | Responsable, admin | Cuatro estados de protección | P. Suelo |

El superadministrador no ve ningún widget de L6 y los widgets de cada línea solo existen para tenants que la tienen activa.
