# Catálogo de productos de Kanten Ops: identidad, líneas, especificaciones, requisitos, accesorios, herramientas y protocolos

Versión 0.1, 8 de diciembre de 2026, borrador para decisión del propietario. Reúne en un solo lugar lo que Kanten Ops ofrece y cómo se compone, a partir de lo que el repositorio ya decidió: `CLAUDE.md` (secciones 2, 3, 5, 6, 7 y 11), `docs/PLAN_NEGOCIO_Y_PRODUCTO.md`, `docs/ALCANCE_COMPLETO.md`, `docs/presentacion/descripcion/Kanten_descripcion_ampliada.md`, `docs/DISPOSITIVOS_Y_REQUISITOS.md` y `docs/VISION_HARDWARE.md`. No inventa funciones ni precios: donde un dato no existe, lo dice.

**Marcas de confianza.** V leído en un documento del repositorio o en una fuente primaria. R fuente secundaria. NV propuesta de este documento, sin verificar. Los precios son hipótesis de agente sin respaldo de clientes (S del plan de negocio) y nada aquí es una oferta.

**Aviso sobre nombres.** Los nombres de las capas (Flow, Pulse, Veritas) y el de la familia (Kanten Ops) vienen de `CLAUDE.md` (V), y el de la familia salió como el de menor riesgo de las búsquedas de la OMPI del 7-12-2026 (`Q_marca_kanten.md`, sección 10). Los nombres de línea, de módulo y de accesorio de este documento son **descriptivos y provisionales (NV)**: ninguno se ha buscado como marca, y no deben usarse en público como marca antes de la búsqueda en la EUIPO y la OEPM. Las palabras «Kiosk» y «Drop» quedan fuera por lo leído el 7-12-2026.

## 1. Identidad de la familia

| Campo | Contenido |
|---|---|
| Nombre | **Kanten Ops** (V). Corporativo y de ecosistema. |
| Qué es | Un SaaS B2B modular para operaciones de campo, que convierte cada presencia, ronda, orden y turno en evidencia verificable, también sin red (V, `CLAUDE.md`, sección 1). |
| A quién | Facility Services, mantenimiento técnico, control de activos y servicios profesionales. Primer caso de validación: limpieza multicentro. Quedan fuera la paquetería masiva y la logística de última milla (V). |
| Promesa | Evidencia con nivel de garantía visible, en lugar de «prueba» o «cumplimiento legal» (V, plan de negocio, sección 7). |
| Cuatro pilares | Trazabilidad inmutable, resiliencia sin red de origen, despliegue modular por niveles y seguridad criptográfica (V). |
| Lo que no promete | No es central de alarmas, no certifica cumplimiento legal, no calcula nómina, no usa biometría por defecto y no sigue la posición de forma continua (V, descripción ampliada, secciones 6 y 9). |
| Tono de marca | Sobrio, técnico y honesto con los límites. Sin cuenta atrás, cupones ni presión comercial (D-059). |

## 2. Tipos de producto

Kanten Ops se compone de seis tipos de producto que se combinan por cliente y por zona. Un cliente compra funciones, no niveles, y el nivel de garantía es un multiplicador aparte (V, plan de negocio, sección 2).

| Tipo | Qué es | Nombre | Se vende solo | Estado |
|---|---|---|---|---|
| 1. Plataforma | Núcleo común: aislamiento entre clientes, roles, dispositivos, libro inmutable, cola sin red, política y alertas | Kanten Ops, con las capas **Flow**, **Pulse** y **Veritas** | No, es la base que incluye la primera línea | Núcleo, libro, dispositivos y flujos de L1 construidos en base de datos (V, informes de las subetapas 1.1, 1.2, 1.3 y 1.5a) |
| 2. Líneas de servicio | Lo que el cliente activa y paga por separado: L1 a L6 | Presencia, Rondas, Órdenes, Turnos, Visitas y Aviso (aprobados por el propietario el 8-12-2026 para uso interno, sin búsqueda de marca) | Sí | L1 en construcción, L2 a L6 diseñadas |
| 3. Módulos transversales | Funciones activables por tenant con feature flag | Descriptivos (NV) | Sí, sobre una línea | Diseñados, casi todos sin construir |
| 4. Planes de garantía | Multiplicador de evidencia por zona | **Esencial**, **Reforzado** y **Crítico** (propuesta pendiente de aprobación) | No | Propuesta |
| 5. Hardware y accesorios | Placas, terminales, lectores, soportes y nodos | Por referencia de fabricante | Venta, alquiler o custodia | H0 aprobado, H1 a H3 por probar |
| 6. Servicios | Implantación, formación, soporte, kit de cumplimiento y exportación a la Inspección | Descriptivos (NV) | Sí | Por definir |

![Arquitectura de oferta](../presentacion/descripcion/diagramas/arquitectura_oferta.svg)

## 3. Tipo 1: la plataforma y sus tres capas

### 3.1 Kanten Flow, el núcleo operativo

| Campo | Contenido |
|---|---|
| Identidad | La capa donde el trabajo ocurre: órdenes de servicio, fichajes, recursos, asignación de tareas y sincronización de manuales y PDF (V, `CLAUDE.md`, sección 2). |
| Líneas que contiene | L1 a L5 como paquetes activables, y L6 con puerta de activación. |
| Funciones | Alta de sedes, zonas y trabajadores con importación masiva. Registro de eventos de campo. Emparejado de entrada y salida. Cola de revisión del supervisor. Correcciones por adición con segunda aprobación. Pases temporales de 1 a 24 horas. Cuadrantes versionados. Descarga de manuales y de la ruta del día al dispositivo. |
| Requisitos | Un dispositivo registrado por persona o por puesto, política de presencia publicada en tres niveles y texto informativo aceptado por cada trabajador antes de fichar. |
| Estado | Esquemas `core`, `l1` y `l4` con RLS y 1123 comprobaciones de base de datos pasadas (V, `ESTADO_Y_PENDIENTES.md`). |

### 3.2 Kanten Pulse, la monitorización

| Campo | Contenido |
|---|---|
| Identidad | La capa que se ve en vivo: dashboard, geocercas, alertas, rutas del día y estado de terminales (V). |
| Funciones | Quién está dentro y qué sedes están cubiertas. Alertas con destinatarios, escalado y acuse. Estado de cada terminal y de su sincronización. Rutas entendidas como lista de sedes y tareas planificadas del día, nunca como seguimiento (V). |
| Regla de posición | La posición se toma solo en el instante del fichaje, sin seguimiento continuo (V). |
| Requisitos | Conexión de los supervisores para las vistas en vivo, y Realtime acotado a supervisores y latidos agregados para controlar el coste (V, plan, sección 6). |
| Estado | Diseñada. Las pantallas son el trabajo de la subetapa 1.7, sobre la consola descrita en `docs/descubrimiento/W_consola_administracion_goodbarber_y_shadcn.md`. |

### 3.3 Kanten Veritas, la seguridad y la auditoría

| Campo | Contenido |
|---|---|
| Identidad | La capa que hace creíble el resto: libro inmutable con cadena SHA-256, autenticación ligada al dispositivo y actas de servicio firmadas (V). |
| Funciones | Libro de solo inserción con hash calculado en el servidor y cadena por tenant y por dispositivo. Verificador de la cadena. Revocación de dispositivos con efecto inmediato y borrado remoto de los datos de la aplicación. Huella SHA-256 de cada manual. Exportación con verificador externo. |
| Decisión abierta | Si el libro pertenece a Veritas o al Core: D-030 propone un esquema propio `ledger` que Core llama por funciones, y falta que el propietario apruebe el nombre de marca (V, `CLAUDE.md`, sección 12). |
| Estado | Libro, dispositivos y pseudonimización construidos y revisados (V, informes 1.2, 1.3 y de correcciones de seguridad). |

## 4. Tipo 2: las seis líneas de servicio

Cada línea declara qué hace, sus sublíneas, sus especificaciones funcionales, lo que exige, sus accesorios, sus herramientas, sus protocolos, sus límites y su orientación de precio. Los precios son hipótesis (S, plan de negocio, sección 5) y se suman a la plataforma base de 39 a 79 euros por cliente y mes, que incluye la primera línea.

### 4.1 L1, Presencia y jornada

| Campo | Contenido |
|---|---|
| Identidad | **Presencia**. Convierte cada entrada y salida en un evento verificable, con el nivel de garantía a la vista. Es la línea de entrada y define el plan. |
| Sublíneas | 1) Fichaje por método: QR fijo, QR rotativo, placa NFC, terminal con tarjeta, puente de cuadrilla y PDA. 2) Jornada: emparejado, pausas, desplazamiento entre sedes y entradas sin salida. 3) Revisión: puntuación de confianza con motivos y cola del supervisor. 4) Correcciones por adición con segunda aprobación. 5) Pases temporales. 6) Informes y exportación a la Inspección con verificador. 7) Portal del trabajador. |
| Especificaciones funcionales | Evento con firma de dispositivo, hora del servidor y hora local con calidad marcada. Política en tres niveles (plataforma, tenant y centro) con mínimos de plataforma que el administrador no puede bajar. Reglas de anomalía. Alertas de jornada sin cerrar y salida automática marcada. Ausencias declaradas con libro propio y saldo como suma. Texto informativo versionado con aceptación registrada. |
| Requisitos del cliente | Contrato de encargo de tratamiento, texto informativo y comunicación a la representación de los trabajadores antes de empezar, administradores con segundo factor, registro de jornada actual en paralelo durante el piloto, lista de sedes, zonas y trabajadores, y una alternativa al móvil personal para quien no pueda usarlo (V, `DISPOSITIVOS_Y_REQUISITOS.md`, sección 4). |
| Requisitos técnicos | Android 10 o superior con Chrome para leer la placa, iPhone XS o posterior con límites, NFC integrado en el modelo exacto, y alojamiento en la UE (V, mismo documento, sección 3). |
| Accesorios | Placa NTAG 424 DNA por sede o zona, en pegatina o en disco antimetal. QR impreso de respaldo. Móvil o tableta Android con NFC. Terminal fijo con soporte. Tarjeta personal para el modelo D. |
| Herramientas | Cola local cifrada con Dexie e IndexedDB, clave WebCrypto no exportable, Supabase con RLS, función de borde `dispositivos`, pgTAP y mutantes de prueba, verificador SDM propio. |
| Protocolos | NFC Forum con mensaje NDEF, SDM y SUN del NTAG 424 DNA (código CMAC con AES-128 y contador de 24 bits), ECDSA P-256 por dispositivo, SHA-256 encadenado, reintentos idempotentes con ritmo de 50 por minuto frente al límite de 60 del servidor (V, informe del paso 2). |
| Límites | No calcula salarios ni horas pagables. No usa biometría. No sigue la posición. Persisten el compañero que ficha por otro y el préstamo voluntario del móvil, que se detectan con reglas y no se eliminan (V). |
| Orientación de precio | Esencial: 4 a 6 euros por sede más 1,50 a 2,50 por trabajador activo. Reforzado: más 5 a 9 por sede y 0,80 a 1,20 por trabajador. Crítico: más 25 a 60 por sede, hardware aparte (S). |
| Estado | Base de datos construida y revisada (1.5a). Faltan pantallas y conexión con la cola de la aplicación (1.5b), informes y exportación (1.6) y consola (1.7). |

### 4.2 L2, Rondas y puntos de control

| Campo | Contenido |
|---|---|
| Identidad | **Rondas**. Rutas de puntos con orden y ventanas de tiempo para vigilantes, técnicos de preventivo y limpieza por zonas. |
| Sublíneas | Diseño de rutas, ejecución con placa en cada punto, evaluador de plazos en el servidor, informe de ronda para el cliente final, y comprobaciones por punto (foto, lista o lectura numérica). |
| Especificaciones funcionales | Orden y ventanas, tiempos mínimo y máximo entre puntos, aviso de ronda no iniciada, interrumpida, tardía o en ráfaga, destinatarios con escalado y acuse. |
| Requisitos | Placa por punto, L1 activa para identificar a la persona y política de avisos con destinatarios. La frontera con la Ley 5/2014 de Seguridad Privada exige revisión jurídica antes de ofrecer la plantilla de vigilancia (V). |
| Accesorios | La misma placa de L1, sin código nuevo en el aparato. PDA para vigilancia nocturna. |
| Herramientas y protocolos | Los de L1, más un evaluador de plazos en el servidor que abre el aviso aunque el móvil no conecte. |
| Límites | No es alarma, ni central receptora, ni servicio de vigilancia, y no garantiza respuesta. Sin ranking individual (V). |
| Orientación de precio | 1,50 a 3 euros por punto y mes, con mínimo de 10 puntos (S). |
| Estado | Diseñada, tras L1. |

### 4.3 L3, Órdenes y mantenimiento

| Campo | Contenido |
|---|---|
| Identidad | **Órdenes**. Gestión de trabajo correctivo, preventivo, de inspección y de seguimiento con ejecución guiada y acta firmada. |
| Sublíneas | Órdenes con nueve estados y puertas en el servidor. Activos con QR o placa. Manuales sin red con huella. Ejecución guiada con tarjeta de acción única, fotos con marcadores y calculadora de dosificación. Actas PDF firmadas por el trabajador y el cliente. Caducidad de certificaciones con aviso. No conformidad que abre acción correctiva. |
| Especificaciones funcionales | Asignación por sede y cualificación, cualificación obligatoria que impide iniciar el trabajo también sin red, conflictos de edición resueltos sin perder eventos, reapertura con rastro. |
| Requisitos | Manuales cargados por el cliente, cualificaciones definidas por persona, y firma del encargado del cliente. |
| Accesorios | Placa o QR por activo, tableta o PDA con firma táctil, impresora de etiquetas si el cliente la quiere. |
| Herramientas y protocolos | Almacenamiento cifrado en Supabase Storage con huella SHA-256 en base de datos, PDF firmado y, si el cliente lo exige, firma cualificada de un prestador externo (NV). |
| Límites | Todo lo que sea dinero queda fuera: nómina, costes y facturación de órdenes. Sin mantenimiento predictivo, visión por ordenador ni análisis por IA de cómo trabaja cada operario (V). |
| Orientación de precio | 4 a 8 euros por sede, 1 a 2 por trabajador activo y 10 a 15 por usuario de gestión (S). |
| Estado | Diseñada, tras L2. |

### 4.4 L4, Turnos y cuadrantes

| Campo | Contenido |
|---|---|
| Identidad | **Turnos**. Quién trabaja dónde y cuándo, con reglas como datos versionados. |
| Sublíneas | Rejilla de cuadrante, tipos de turno nocturnos y partidos, reglas de descanso y de jornada, ofertas y cambios de turno con comprobación de descanso, ausencias y vacaciones, disponibilidad declarada y variables de nómina exportables. |
| Especificaciones funcionales | Cada cuadrante publicado es una versión numerada e inmutable. Cada celda se evalúa con la regla vigente en su fecha, citando versión y fuente. Cruce con L1 que nunca bloquea un fichaje. Configuración estándar versionada que el administrador puede modificar. Parámetros iniciales sin verificar: pausa mínima de 60 minutos, jornada máxima de 12 horas y desplazamiento máximo de corrección de 12 horas (NV, `ESTADO_Y_PENDIENTES.md`). |
| Requisitos | Revisión del laboralista de las reglas de convenio antes de ofrecerlas, y L1 activa para el cruce. |
| Herramientas y protocolos | Reglas como filas versionadas, modo sombra para reglas nuevas, exportación de cantidades y nunca de importes. |
| Límites | Los avisos de convenio son orientativos y no certifican cumplimiento legal. Sin optimización automática de turnos, porque el Reglamento europeo de IA sitúa el empleo entre los usos de alto riesgo (V). El cálculo completo de nómina está en estudio y no decidido (D-041). |
| Orientación de precio | 1 a 2 euros por trabajador activo (S). |
| Estado | Esquema `l4` construido en base de datos (1.5a). Pantallas por hacer. |

### 4.5 L5, Visitas

| Campo | Contenido |
|---|---|
| Identidad | **Visitas**. Registro de quién entra, a quién visita y cuándo sale, más pases temporales de suplencia. |
| Sublíneas | Preregistro por el anfitrión, registro en tablet de recepción o en el móvil del visitante con QR, lista de presentes sin red, pase de lista de emergencia con vía manual, y pases temporales de 1 a 24 horas. |
| Especificaciones funcionales | Autorizante inmutable en cada pase, caducidad por diseño, nombre declarado por defecto con exhibición de documento sin copia como opción, foto desactivada por defecto. Una cuota de pases por sede igual al 15 % de sus trabajadores activos, con mínimo 5 (S). |
| Requisitos | Evaluación de impacto del cliente si activa la foto, información a los visitantes y minimización de datos de terceros. |
| Accesorios | Tablet de recepción, impresora de acreditaciones, soporte, y la placa o el QR para el visitante. |
| Límites | No abre puertas ni tornos: registra y valida, no acciona. Sin reconocimiento facial ni cribado frente a listas (V). |
| Orientación de precio | 15 a 40 euros por sede y mes, con cuota de pases incluida, y 0,30 a 0,60 euros por pase adicional (S). Los SMS pueden volver negativo el margen y se evitan con QR y passkey. |
| Estado | Pases temporales construidos en `l1`. El resto, diseñado, tras L4. |

### 4.6 L6, Aviso, desactivada por defecto

| Campo | Contenido |
|---|---|
| Identidad | **Aviso**. Apoyo al trabajador solitario. |
| Sublíneas | Aviso de inactividad con confirmación antes del vencimiento, check-in periódico, botón SOS con pulsación sostenida y ventana de cancelación. El aviso de caída queda reservado y sin implementar. |
| Especificaciones funcionales | Plazo vivo en el servidor por sesión, de modo que vence y abre alerta aunque el móvil no conecte. Cada alerta se intenta por más de un canal y a más de una persona, y ningún recibo de entrega sustituye al acuse de una persona. |
| Puerta de activación | Cuatro llaves a la vez: indicador de plataforma con segundo aprobador, registro de activación firmado, contrato específico aceptado y política de protección con al menos dos canales y dos personas verificadas (V). |
| Límites | No es central receptora ni sistema certificado y no llama al 112. La Ley 5/2014 reserva esa actividad a empresas de seguridad privada y Kanten no pretende serlo. No se vende por grado de garantía (V). |
| Orientación de precio | 3 a 7 euros por trabajador protegido, más 2 a 4 si hay central receptora externa (S). |
| Estado | Diseñada, al final del orden. El plan recomienda lanzar solo el aviso de inactividad hasta contar con póliza y diseño redundante (V). |

## 5. Tipo 3: módulos transversales

Se activan por tenant con feature flag y se apoyan en una línea. Los apagados por defecto llevan compuertas de cumplimiento (D-060).

| Módulo (nombre descriptivo, NV) | Qué hace | Se apoya en | Estado | Condición de entrada |
|---|---|---|---|---|
| Credenciales físicas NFC | Tarjetas y placas como identidad o lugar (V, `CLAUDE.md`, sección 2) | L1 | Verificador y provisión construidos sin hardware | Prueba con aparato real (D-024) |
| Asistente sobre manuales locales | Consulta en lenguaje natural de los manuales descargados al dispositivo. Kanten no vende IA, la usa como motor interno (V) | L3 | Diseñado por peldaños | Dictamen jurídico del peldaño |
| Dictado y lectura en voz alta | Dictado de notas a texto con confirmación y borrado del audio, y lectura de pasos al operario. Sin clonación de voces ni identificar por la voz (V) | L1 y L3 | Diseñado, peldaño V1 | Servidor propio en la UE |
| Ausencias y vacaciones | Libro de ausencias con solicitud, decisión de otra persona y saldo como suma | L4 | Construido en base de datos (D-072) | Revisión del laboralista |
| Variables de nómina | Horas, ausencias y pluses exportables a la nómina, sin calcularla | L4 | Propuesta (D-041) | Formatos de los sistemas de nómina |
| Portal del trabajador | Consulta del propio registro, corrección solicitada y aceptación de textos | L1 | Diseñado | L1 con exportación |
| Exportación a la Inspección y verificador público | Paquete firmado de eventos con verificador de hashes que corre sin Kanten | L1 y Veritas | Diseñado, en 1.6 | Regla `l1.evento_cuenta` aplicada al exportar |
| Revisión trimestral de accesos | Certificación periódica de roles, dispositivos y pases, e informe de separación de funciones | Plataforma | Propuesta (nota V de SAP) | Decisión en la 1.7 |
| Servidor MCP de solo lectura | Consulta de datos del tenant por agentes del cliente | Plataforma | Incluido sin diseño (D-048) | Nota con la licencia del SDK |
| Automatizaciones y avisos por WhatsApp | Disparadores y canal de aviso | Plataforma | Para después (D-058) | Motor de reglas estable |
| Marca blanca y editor de paneles | Marca del tenant y paneles propios | Plataforma | Diseñado | Interruptores estables |
| Pulso de ánimo voluntario y agregado | Sin identificar a la persona y con tamaño mínimo de grupo | L1 | Diseñado, opcional (D-059) | Información previa al trabajador |
| Módulos de monitorización avanzada | Biometría en el dispositivo, riesgo de salida, burnout, productividad con IA | L1 | Apagados por defecto con compuertas (D-060) | Decisión del propietario con el abogado |

## 6. Tipo 4: planes de garantía

Propuesta pendiente de aprobación (`descripcion ampliada`, sección 5). Se aplican por zona: una oficina puede estar en Esencial y una caja en Reforzado.

| Plan | Garantía | Modelos de captura | Qué evidencia produce | Orientación de hardware |
|---|---|---|---|---|
| **Esencial** | G1 a G2 | A QR fijo | Integridad del libro y detección por reglas | Móviles de los trabajadores, sin hardware de Kanten |
| **Reforzado** | G3 a G4 | B QR rotativo, C placa NFC, D terminal con tarjeta, G puente de cuadrilla, H PDA | Presencia física con contador y código de autenticación de la placa | Placas NFC por sede, tablet o terminal fijo |
| **Crítico** | G5 | E ancla local y F señales externas sumadas a C, D o H | G4 más ancla local, señales independientes y sello | Terminales gestionados, sello externo, PDA, custodia por contrato |

Tres amenazas persisten hasta G5 porque la criptografía no las resuelve: el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es la detección, la auditoría y la separación de funciones (V). Los precios del plan se muestran en cada línea.

## 7. Tipo 5: hardware y accesorios

Ningún aparato es una dependencia: cada uno es una modalidad de captura que entra por una interfaz común y declara su garantía (V, `VISION_HARDWARE.md`). Todo precio es de listado leído y no una oferta.

| Familia | Referencia o ejemplo | Para qué | Dato leído | Estado |
|---|---|---|---|---|
| Placa de pared NTAG 424 DNA | Pegatina económica o disco antimetal | Modelo C | 0,79 euros la pegatina y de 0,94 a 1,08 el disco, tramo de 100 unidades, sin stock el día de la consulta (V). Chip de -25 a 70 grados (V) | H0 aprobado, comprado para prueba |
| Lector de provisión | uTrust 3700 F, ACR1252U | Preparar placas, solo Kanten | Ninguna ficha leída nombra el NTAG 424 DNA (V) | Por probar |
| Lector Bluetooth y USB-C | ACR1555U | Leer placas con tableta Apple vía aplicación nativa | 95,00 euros, 83,60 desde 10 unidades (R) | Por probar |
| Móvil o tableta Android con NFC | Cualquiera con NFC y Chrome | Fichar y paneles | De 300 a 750 euros el terminal (V, estudio) | Por probar con placas reales |
| Terminal fijo o de recepción | Sunmi V3 MIX, L3, M3, CPad de 11 pulgadas | D y L5 | Sin precio en la ficha del V3 MIX (V) | H1, por probar |
| Terminal profesional | Samsung Galaxy XCover7 Enterprise Edition, Tab Active5 5G Enterprise Edition, Chainway P100 BC | H y exteriores | Solo referencia, no recomendación (V) | H1, por probar |
| PDA rugerizada de gama baja | Ulefone, Oukitel en modo kiosco (V, `CLAUDE.md`, sección 3) | H | Modelo H | H1 |
| Puesto duro con escáner | Datalogic Memor 12 | H | 1.665 euros, sin stock (V) | Caro frente a alternativas |
| Nodo de ancla local | Por definir | E | No se encontró ninguno como producto (V, estudio) | H2 |
| Aparato propio | Terminal con marca de Kanten | G5 con atestación | Asume obligaciones de fabricante (V) | H3 sin fecha |
| Soportes y carcasas | Soporte de pared, cubierta antivandálica | Acceso público y zonas de paso | IK07 en paso y IK08 en acceso público (propuesta NV) | Por definir |
| Alimentación | Cargador continuo certificado o PoE | Terminales fijos | Propuesta NV | Por definir |
| Impresión | Etiquetas QR y acreditaciones | A y L5 | Propuesta NV | Por definir |

**Requisitos físicos mínimos propuestos (NV):** Android 10 o superior con parches vigentes, batería que cubra el turno, IP54 en interior, IP65 donde se limpia con agua e IP67 en exterior, y en exterior un componente que cubra el sol y el frío del lugar. Reventa solo con marcado CE y declaración de conformidad (V, plan, sección 7). El hardware de alquiler exige permanencia de 24 meses y acta de entrega, y las etiquetas se venden y no se alquilan (S).

**Niveles comerciales de hardware.** Básico (BYOD, sin coste de hardware), Industrial (kiosco fijo NFC) y Gestionado (PDA, con opción de custodia por contrato), renombrados el 8-12-2026 desde Liviano, Industrial y Crítico para que «Crítico» designe solo el plan y el grado G5 (descripción ampliada, sección 5, NV).

## 8. Tipo 6: servicios

| Servicio | Qué incluye | Quién lo presta | Estado |
|---|---|---|---|
| Implantación | Datos de partida, colocación de placas con 45 a 60 minutos por centro pequeño y hasta 24 horas de curado, alta de personas y prueba final (NV) | Persona de instalación con apoyo externo | Sin rol hasta la fase 1 |
| Kit de cumplimiento | Contrato de encargo, texto informativo versionado, plantilla de evaluación de impacto, registro de tratamientos y guion de consulta a la representación | Documentos de Kanten revisados por el abogado | Por redactar tras construir, con hechos de lo probado |
| Formación y guías | Guía del operario, del supervisor y del administrador, y de la app en el móvil | Agentes con revisión | Guías de móvil y sitio existentes |
| Soporte | Primer nivel, segundo y tercero, con severidades y guardia | Personas y agentes | Diseñado en el organigrama operacional |
| Piloto | 30 días gratis hasta en 3 sedes y piloto de pago de 60 a 90 días para Reforzado o Crítico (S) | Equipo completo | Pendiente de entidad, contratos y seguro |
| Custodia de hardware | Contrato de custodia, acta de entrega, borrado remoto y seguro | Logística | Por definir |

## 9. Protocolos y estándares que usa el producto

| Ámbito | Protocolo o estándar | Uso | Estado |
|---|---|---|---|
| Lugar | NTAG 424 DNA con SDM y SUN, mensaje NDEF, código CMAC con AES-128, contador de 24 bits | Modelo C, rondas y activos | Verificador y provisión construidos, sin aparato real |
| Lectura | Web NFC en Chrome para Android, lectura en segundo plano de iPhone, lectura nativa en contenedor | Fichar | iPhone sin probar en aparato real |
| Lectores | PC/SC y USB CCID | Provisión | Por probar |
| Dispositivo | ECDSA P-256 con claves no exportables, HMAC ligado al dispositivo, WebAuthn o claves WebCrypto | Firma de eventos | El mecanismo exacto en navegador sigue abierto (V, `CLAUDE.md`, sección 12) |
| Libro | SHA-256 encadenado por tenant y por dispositivo, hash calculado en el servidor, solo inserción | Evidencia | Construido y revisado |
| Sello de tiempo | Sello externo por lotes, no por evento | Veritas | FreeTSA al empezar o sello cualificado: decisión abierta |
| Cola sin red | Cola cifrada con AES-GCM, reintentos idempotentes | Cliente | Construida, estados incluido `retenido` |
| Identidad | Supabase Auth con claim firmado del JWT y RLS en cada tabla | Aislamiento | Construido |
| Documentos | Cifrado en Storage y huella SHA-256 | Manuales y actas | Diseñado |
| Contenedor nativo | Capacitor 8 con plugins admitidos sin modificar (MPL-2.0) | iPhone, Android, tablets y PDA | Contenedor vacío (D-066) |
| Facturación | Factura electrónica y VeriFactu en 2027 | Cobro | Pendiente de gestoría |

## 10. Herramientas del producto

| Herramienta | Función | Licencia | Fuente |
|---|---|---|---|
| Next.js 16.4.6 y React 19.3.1 | Paneles, sitio y web ligera con objetivo menor de 5 MB | MIT | V, `package.json` |
| Supabase | Postgres, Auth, Storage cifrado y funciones de borde | Apache-2.0 y PostgreSQL | V, `CLAUDE.md` |
| Dexie 4.4.7 | Cola local en IndexedDB | Apache-2.0 | V, informe del paso 2 |
| Capacitor 8 | Contenedor nativo con una sola base de código | MIT | V, D-066 |
| shadcn/ui y Tailwind | Componentes y estilo, con 65 catalogados y 35 en la fase 1 | MIT | V, catálogo de paneles |
| Studio Admin | Armazón adaptado de la consola del administrador | MIT leída en su LICENSE el 7-12-2026 | V, D-074 |
| pgTAP y mutantes | Pruebas de aislamiento y de reglas | PostgreSQL y propia | V, informes |
| Playwright | Pruebas de extremo a extremo y capturas | Apache-2.0 | V, entorno |

Política de licencias (D-045): se admiten MIT, ISC, BSD, Apache-2.0, PostgreSQL, Zlib y CC0. LGPL y MPL solo sin modificar. AGPL, GPL y BSL se estudian y se reimplementan.

## 11. Requisitos transversales para ofrecer cualquier producto

**Del cliente:** contrato de encargo, texto informativo y comunicación a la representación, administradores con segundo factor, registro de jornada actual en paralelo en el piloto, acta de préstamo de hardware, datos de partida y una alternativa al móvil personal.

**De Kanten:** entidad jurídica, dominio dedicado a las placas y política de custodia de claves antes de grabar placas de producción; revisión técnica humana independiente de lo crítico; base de datos de pago antes de cualquier dato real; abogado mercantil, laboral y de datos; seguros de responsabilidad civil y ciberriesgo; plan de brechas con aviso al cliente en menos de 24 horas y notificación completa en 72; y la gestoría para VeriFactu y facturación (V, `DISPOSITIVOS_Y_REQUISITOS.md`, sección 4, y `Q_empresa_y_operaciones.md`, secciones 2 y 9).

## 12. Lo que este catálogo no resuelve

* **Precios.** Todos son hipótesis de agente. Los de ejemplo para el sitio siguen pendientes de tu decisión.
* **Nombres de línea y de módulo.** Provisionales y sin búsqueda de marca.
* **Aparato real.** Ninguna combinación de placa, lector y móvil se ha probado todavía.
* **Valor probatorio y marco laboral.** Es consulta para el abogado, que se prepara con hechos de lo construido y no bloquea la construcción.
* **L2 a L6 y los módulos de IA.** Siguen sin construir, cada uno con su condición de entrada en `docs/ALCANCE_COMPLETO.md`.
