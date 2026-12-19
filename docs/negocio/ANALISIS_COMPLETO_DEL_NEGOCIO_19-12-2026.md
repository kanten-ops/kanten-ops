# Análisis completo del negocio de OpskrOn: producto, web, mercado y modelo

Versión 0.1, 19 de diciembre de 2026. Encargo del propietario: un análisis completo, sin complacencia, bajo estricto régimen de responsabilidad, transparencia y competitividad. Lo redacta el equipo de construcción para decisión del propietario. **No es asesoramiento legal ni financiero**: lo que toca a contratos, consumidores o datos va marcado para el abogado. Las propuestas no están aprobadas por aparecer aquí; publicar, gastar, comprar hardware y decidir qué ofrece el negocio sigue siendo del propietario.

**Marcas.** V: leído en la fuente indicada (código, migración o documento del repositorio, o página pública de un tercero leída el 19-12-2026). R: lo afirma un documento del repositorio o un resultado de buscador que no se abrió en la fuente. NV: estimación, hipótesis o dato que no se pudo comprobar. Una marca V sobre un competidor solo prueba que su página decía eso ese día; las páginas externas se leyeron con una herramienta que resume el texto, no con capturas, y los precios cambian.

**Qué se ha hecho y qué no.** Se leyeron los documentos de estado, el registro de decisiones, la migración del periodo de gracia, los textos del sitio (`sitio/messages/es.json`, las diecinueve páginas de `sitio/src/datos/paginas`, `precios.json`), los dossiers legales y la prueba con lectores ajenos del 19-12-2026. Se consultaron páginas públicas de competidores. No se ejecutó ninguna prueba, no se tocó código y no se midió ningún coste real. Las cifras de pruebas (723 de aplicación, 6.794 comprobaciones de base de datos, 109 del sitio) son las que declaran los informes del equipo (R).

## 0. Resumen de una página para el propietario

**Lo que OpskrOn es hoy.** Un producto técnicamente serio y muy amplio (once módulos, 41 migraciones, unas 48.000 líneas de aplicación y 44.500 de SQL según recuento propio sobre el repositorio, V) cuya parte fuerte es el núcleo de evidencia: libro de solo inserción con cadena SHA-256, aislamiento entre empresas en la base de datos y trabajo sin red. Todo está probado contra entornos simulados o contra un servidor de ensayo con datos ficticios. Nada se ha probado en un teléfono real, con una placa NFC real ni con un cliente real. La estimación del propio equipo es 68 % construido y 38 % verificado (R).

**Veredicto del modelo de negocio.** Correcto en su estructura y no listo para cobrar. Precio por trabajador activo con plan gratuito de entrada, módulos por plan y hardware aparte es coherente con el mercado leído y es el más barato de los comparables públicos. Pero tiene cuatro fallos que hoy impiden venderlo con responsabilidad: no hay titular legal ni sociedad, no hay seguro, no hay verificación real del producto y no hay un coste por cuenta medido. Además mezcla cuatro segmentos (limpieza, vigilancia, mantenimiento y autónomos) sin una referencia de cliente en ninguno. La oferta de prepago de 60 meses y el alquiler de equipos deben esperar.

**Lo más grave, por orden.**
1. Sin titular legal ni sociedad no se puede cobrar, contratar ni cumplir el artículo 10 de la LSSI (V, `docs/abogado/CAPACIDADES_A_REVISAR.md`, fila 31).
2. Los avisos no salen: no hay servidor de correo. Eso rompe tres cosas a la vez: las alertas de vigilancia (el cliente de rondas necesita un aviso, no un panel que mirar), el periodo de gracia (su aviso de 24 horas solo se ve dentro de la aplicación) y el alta pública (el correo de Auth está en autoconfirmación, V).
3. Cuatro lectores ajenos leyeron la web y los cuatro dijeron «parcial» (V, `PRUEBA_DE_USUARIO_AJENO_19-12-2026.md`). Entendieron qué es, ninguno contrató. La web mezcla lo verificado con «en desarrollo», no enseña qué plan incluye cada caso de uso y el formulario de contacto no envía nada.
4. El módulo estrella de evidencia presencial, la placa NFC, aparece en la portada entre «seis formas de fichar» y solo existe verificado contra simulación.
5. El periodo de gracia es útil como mecanismo de aceptación de instalación asistida, pero hoy no empieza solo, sus avisos no salen por correo y el bloqueo cierra también a soporte y a cambios de seguridad.

**Dónde puede ganar.** Vigilancia y mantenimiento pequeños y medianos en España que necesitan fichaje, rondas y parte con prueba verificable a un precio por persona inferior al de los programas de recursos humanos; y microequipos que empiezan gratis. **Dónde no puede ganar hoy:** cuentas medianas que piden ISO 27001 o integración de nómina verificada, suites de recursos humanos completas, vigilancia de gran cuenta con central y facturación.

**Qué haría ya.** Cerrar titular y sociedad con el abogado; conectar el correo; probar con teléfonos y placas reales (compra a decisión del propietario); activar la base de pago con copias y restauración probada; hacer funcionar el contacto (correo, WhatsApp, agenda); reescribir la portada con una tabla neutra de estado y ejemplos de precio; y solo entonces un piloto con una o dos empresas.

---

## 1. Fortalezas reales

Solo se listan las que se pueden demostrar en el código o en las pruebas. Las que dependen de un entorno real van al apartado 3.

| N.º | Fortaleza | Evidencia | Marca | Límite |
|---|---|---|---|---|
| 1 | Libro de eventos de solo inserción con cadena SHA-256 calculada en el servidor; la tabla rechaza UPDATE, DELETE y TRUNCATE por disparador | `supabase/migrations/20261127000100_libro_inmutable.sql` (función `ledger.rechazar_modificacion` enlazada a fila y a sentencia); decisiones D-030, D-033, D-036 con tres revisiones independientes de agentes de IA que ejecutaron ataques | V | No hay revisión humana externa ni prueba de intrusión; inmutable no es «impide el fraude»: el producto lo dice |
| 2 | Aislamiento por empresa en la base, no en la aplicación | 282 `create table` y política RLS en cada tabla de negocio; pruebas pgTAP con dos empresas; el ensayo alojado reporta 311 tablas propias, todas con RLS y 277 políticas | V (migraciones), R (ensayo alojado) | Sin pentest; un fallo de configuración fuera de la base no lo cubre |
| 3 | Defensa de las reglas en SQL, con mutantes | Cada bloque cita mutantes detectados (32 y 4 en D-100 y D-104; 13 de 14 en D-108); 6.794 comprobaciones de base de datos en 41 archivos | R | Los mutantes los diseña el mismo equipo |
| 4 | Honestidad sobre los límites en la propia web | Páginas «Lo que no hace»; «no sustituye a tu asesoría»; «sin reconocimiento facial»; «no hay seguimiento continuo»; rótulos «en desarrollo» y «planificado» por componente | V (`sitio/messages/es.json`, `paginas/*`) | Es una fortaleza de confianza y a la vez causa parte del «parcial» de los lectores |
| 5 | Trabajo sin red de extremo a extremo en el diseño | Cola cifrada con Dexie y reintentos idempotentes; recibo con estado «pendiente de envío» que no dice «validado» hasta el servidor; recorridos de navegador de fichaje, rondas, activos y visitas | V (pruebas locales) | Nunca se probó en teléfono ni con el reloj cambiado ni con varios dispositivos (`CLAUDE.md` sección 12) |
| 6 | Un solo registro para varios módulos: fichaje, pausas, cuadrantes, ausencias, nómina, rondas, activos, partes y rentabilidad comparten empresa, sede y persona | Esquemas `l1`, `l4`, `pausas`, `ron`, `nomina`, y 41 archivos de prueba de base de datos, además de pruebas de Node y recorridos de navegador | V | Amplitud sin profundidad de uso real: ningún módulo tiene un cliente |
| 7 | Precio público, por persona y el más bajo de los comparables públicos leídos | `sitio/src/datos/precios.json`: Gratis 0 hasta 5, Esencial 1,49, Profesional 3,20, Completo 5,20 € por trabajador y mes sin IVA | V | Los comparables no son equivalentes; el precio no está contrastado con un coste por cuenta (NV) |
| 8 | Camino sin hardware obligatorio | Móvil personal, quiosco con PIN en tableta propia, QR; las placas NFC y las tarjetas son opcionales | V | NFC sin probar con placa real |
| 9 | Soporte con acceso autorizado por la empresa y con rastro | D-100 y D-104: el administrador con segundo factor abre la sesión, motivo, 1 a 8 horas, 20 al día; el superadministrador no puede abrirla | V | Más lento que el acceso general de otros (ventajas y desventajas, punto 11) |
| 10 | Informe verificable y enlace de solo lectura para el cliente final | Rondas y partes de visita: huella anclada en el libro, verificación al abrir, enlace revocable con límite de frecuencia (429 tras 20 fallos) | V (pruebas locales) | El informe prueba que una cuenta leyó el punto, no quién sostenía el teléfono |
| 11 | Disciplina de proceso | Descubrimiento antes de construir, marcas V, R y NV, decisiones con razón, licencias leídas, compilación limpia antes de publicar | V (`docs/APRENDIZAJES.md`) | Es proceso de un equipo muy pequeño |
| 12 | Plantillas RGPD y textos legales propios con fuentes marcadas | Siete plantillas, políticas completas, pantalla «Cómo se usan tus datos», solicitud de derechos con plazo calculado en servidor | V | Ningún abogado ha leído los textos (`CAPACIDADES_A_REVISAR.md`, final) |

**Lectura honesta.** Las fortalezas 1, 2, 3 y 5 son del tipo «diseño correcto y bien probado en simulación». Son más raras en un producto de este tamaño que la media, pero no son todavía una ventaja de mercado: un cliente compra cuando alguien en su sector le dice que funciona.

---

## 2. Deficiencias

Defectos del producto o del negocio que existen hoy y se pueden corregir sin cambiar el modelo.

| N.º | Deficiencia | Evidencia | Marca | Gravedad |
|---|---|---|---|---|
| 1 | Sin titular, sin sociedad y sin cobro real: todos los campos del titular de `sitio/src/datos/entidad.json` están vacíos y el sitio ya está publicado | `CAPACIDADES_A_REVISAR.md` fila 31 | V | Alta |
| 2 | Sin servidor de correo: los parámetros SMTP de Auth están vacíos, `mailer_autoconfirm` está a `true` y los avisos solo se encolan en `avisos.cola` | `docs/ESTADO_Y_PENDIENTES.md`, sección D-107; D-108 punto 2 | V | Alta |
| 3 | Formulario de contacto que no envía nada: prepara un mensaje y abre el programa de correo del visitante; si no hay dirección configurada muestra «El correo de contacto todavía no está disponible» | `demo.proceso` y `demo.correo.pendienteTitulo` en `es.json` | V | Alta para ventas |
| 4 | Ningún canal directo adicional (WhatsApp, buzones de ventas y soporte, agenda). El propietario pidió correo de información, de soporte y de ventas y un número de WhatsApp | Petición del propietario; el sitio solo ofrece el formulario | V | Alta para ventas |
| 5 | Nada probado en dispositivo real: ni teléfonos, ni iPhone, ni lector NFC, ni función de borde bajo Deno, ni navegadores distintos de Chromium | `ESTADO_REAL_19-12-2026.md` (verificado 38 %) | R | Alta |
| 6 | Servicio alojado de ensayo, no de producción: la propia nota avisa de que el plan gratuito de Supabase se pausa tras una semana sin actividad y que hace falta base de pago antes de datos reales; no consta que se haya cambiado | `ESTADO_Y_PENDIENTES.md` línea 178; `CATALOGO_DE_PRODUCTOS.md` sección 11 | V que lo dice, NV el plan actual | Alta |
| 7 | Copias de seguridad y restauración sin comprobar; Sentry sin instalar; sin notificaciones push; sin estado del servicio | `ESTADO_REAL` (operación 25 % construida, 10 % verificada) | R | Alta |
| 8 | Claves del ensayo sin rotar (servicio, secreta, JWT) y protección contra contraseñas filtradas desactivada | `ESTADO_Y_PENDIENTES.md` D-107 | V | Media, alta antes de datos reales |
| 9 | Pantallas sin migrar a la base visual nueva: unas 91 de 95; sin pantalla de inicio por perfil ni consola propia de dispatcher | `INFORME_A_GERENCIA` punto 10 | R | Media |
| 10 | Aplicación nativa solo en depuración (APK de 20,3 MB que no arrancó nunca en un teléfono) y sin tiendas | `INFORME_A_GERENCIA` sección 1 y 4; página de fichaje: «no está en las tiendas» | R | Media a alta (el canal principal declarado es la app nativa) |
| 11 | Topes por plan solo en el sitio: en la base solo existe el valor 5 de Gratis | D-094; `ESTADO_Y_PENDIENTES` | V | Media |
| 12 | Checkout de Stripe que muestra dólares por una opción de la cuenta (Adaptive Pricing); no resuelto | `docs/estado/precios.md` | V | Media (confunde al cliente español) |
| 13 | Pruebas de base de datos con fechas fijas: la suite deja de ser válida desde el 15-01-2027 | `INFORME_A_GERENCIA` punto 8 | R | Media (deuda con fecha) |
| 14 | Pérdida del segundo factor de un administrador sin pantalla de recuperación | `ESTADO_Y_PENDIENTES.md` sección D-108, pendiente del equipo | V | Media a alta |
| 15 | Contenido de la web desfasado: capturas anteriores al logotipo nuevo, página de nivel de línea con la etiqueta «Liviano» que el propio catálogo renombró a «Básico» | Informe a gerencia punto 14; `paginas/producto/fichaje.json` hecho 3; `LISTA_SIMPLE_PARA_APROBAR.md` | V | Baja a media |
| 16 | Nombre y marca sin dictamen: la raíz KRON aparece en control horario (KRONJOP en la OEPM, KRONOS en la UE) | `docs/marca/COMPROBACION_OPSKRON_19-12-2026.md` según `VENTAJAS_Y_DESVENTAJAS` punto 18 | R | Media |
| 17 | Un solo fundador y ninguna revisión humana técnica documentada | `VENTAJAS_Y_DESVENTAJAS` punto 2 | R | Alta |
| 18 | La IA se anuncia como módulo y plan («Asistente», «Búsqueda externa del asistente») mientras `CLAUDE.md` dice que OpskrOn no vende IA y la usa como motor interno | `precios.json` plan Completo frente a `CLAUDE.md` sección 11 | V | Media (coherencia de mensaje) |

---

## 3. Incapacidades: lo que el producto NO puede hacer hoy y lo que no puede prometer

Se separan dos cosas. **Lo que no puede hacer** es una carencia técnica o de proceso. **Lo que no puede prometer** es una afirmación pública que hoy sería indefendible.

### 3.1 Lo que el producto no puede hacer hoy

| Incapacidad | Detalle | Marca |
|---|---|---|
| Avisar a una persona fuera de la consola | Ninguna alerta (de ronda, de pausa, de periodo de gracia, de préstamo vencido) sale por correo ni por push. Se registran como avisos dentro de la aplicación y en una cola sin envío | V |
| **Cubrir en vigilancia las alertas automáticas de servicio sin nadie mirando** | Para el segmento de vigilancia es el hallazgo de producto más importante: la web dice que las alertas «se calculan cuando alguien abre el seguimiento» y que el cálculo programado «está en desarrollo» (`paginas/producto/rondas.json`, límites). El código es algo distinto: la migración `20270102000100_rondas_mantenimiento_y_alertas.sql` programa con pg_cron una tarea cada 5 minutos que evalúa todas las rondas aunque nadie mire (D-RON-21). Lo que está sin comprobar es que esa tarea corra en el servicio alojado (solo se verificó en el ensayo la tarea del periodo de gracia, no la de rondas) y, sobre todo, que el aviso **llegue**: sin SMTP ni push, un jefe de vigilancia no se entera de una ronda no iniciada salvo que tenga la consola abierta. Es una incapacidad real y una mejora prioritaria (apartado 4, mejora 3) | V (código y web), NV (tarea en alojado) |
| Probar quién sostenía el teléfono | Ni en rondas ni en fichaje: una lectura prueba que una cuenta leyó el código, no quién era. El producto lo dice (`limites[1]` de rondas) y el cliente de vigilancia lo preguntará | V |
| Corregir un error de una empresa de una sola persona | La corrección exige aprobación por una persona distinta y sin autoaprobación (`20261202000100_flujos_l1.sql`, líneas 1619 a 1695). Una microempresa o un autónomo puede quedar bloqueado | V |
| Fichar con placa NFC en un teléfono real | El servidor verifica el MAC y el contador, pero ninguna placa se leyó nunca con un lector ni con Web NFC en un Android real. En iPhone, Web NFC no existe | V (la propia web lo dice) |
| Usar el escáner integrado de una PDA | Hoy la aplicación lee con la cámara; el escáner está «planificado» | V |
| Fichaje asistido por puente de cuadrilla | No está construido; el servidor rechaza el método (`captura/puente-cuadrilla.json`) | V |
| Calcular la nómina | Solo variables, hojas firmables, finiquito parcial y exportación. Formatos reales de a3innuva, A3Nom, Sage y ContaSol sin verificar; sin firma PAdES ni sello de tiempo RFC 3161 | V |
| Facturar o conectar con facturación | Rentabilidad usa el facturado que carga el usuario; no hay VeriFactu ni factura electrónica propia (pendiente de gestoría) | V |
| Funcionar en iPhone como app nativa | Solo desde el navegador; la lectura NFC de placas queda limitada | V |
| Compartir la rentabilidad con el cliente final | Es un informe interno de consola que necesita conexión | V |
| Atender o responder a alarmas | No es central de alarmas, no llama a nadie, no pretende serlo (Ley 5/2014, reserva a seguridad privada) | V |
| Garantizar rendimiento con volumen | Ninguna prueba de carga; informes con topes explícitos (pausas: 62 días y 400 personas) | V |
| Operar en otro idioma o país | Solo español y euros; sin región de datos por cliente | V |

### 3.2 Lo que no puede prometer

| Promesa que hoy sería indefendible | Por qué |
|---|---|
| «Cumple la normativa de registro de jornada» | El producto dice que no certifica cumplimiento; el contenido exacto del registro obligatorio sigue en discusión (Real Decreto 723/2026 art. 3.2.k solo con fuente secundaria, R) y ningún laboralista lo ha revisado |
| «Prueba válida ante la Inspección o un tribunal» | La web ya lo niega; la palabra «prueba» hay que evitarla en titulares |
| «Registro inalterable» sin matiz | La propia nota de ventajas recomienda «no se puede modificar con el producto y se puede comprobar que no se ha alterado». La portada conserva la ceja «Registro inalterable» (`inicio.cadenaCeja`) |
| «Placa NFC con garantía 4» | Sin placa ni teléfono real |
| «Datos en la Unión Europea» de forma general | El proyecto de ensayo está en `eu-west-1` (V) y Sentry en Alemania (V), pero el asistente llama a un modelo de lenguaje de un tercero cuyo alojamiento no consta (R), y Stripe es un tercero. La frase conviene limitarla a «la base de datos» |
| «Seguridad certificada» o «cumple ENS o ISO 27001» | No hay certificación, y la web ya dice «todavía no» |
| «Disponibilidad 24 horas» o nivel de servicio | Un solo fundador, sin guardia, sin estado del servicio ni copias probadas |
| «Rondas con aviso inmediato al jefe» | Sin correo ni push (ver 3.1) |
| «Pago único para siempre» o «sin cuotas» | El prepago de 60 meses no es perpetuo, la custodia de claves de placas puede implicar un coste y el modelo de hardware es una propuesta |
| «Alta y cobro en línea listos» | El pago con tarjeta de prueba en el Checkout alojado no se completó desde un navegador sin interfaz, y no hay titular para cobrar |
| «Funciona en teléfonos de cualquier marca» | Ninguna prueba en teléfono real |

---

## 4. Mejoras necesarias, priorizadas por impacto y esfuerzo

Impacto: A bloquea ventas o expone a responsabilidad, M reduce ventas o margen, B molestia. Esfuerzo: B días, M semanas, A meses o depende de terceros. «Decide» indica quién mueve la pieza.

| Prioridad | N.º | Mejora | Impacto | Esfuerzo | Decide |
|---|---|---|---|---|---|
| P0 | 1 | Titular provisional y calendario de sociedad con el abogado; rellenar `entidad.json` y publicar la página de contrato de encargo que el alta ya enlaza | A | M (externo) | Propietario y abogado |
| P0 | 2 | Correo transaccional: buzón remitente, SPF, DKIM y DMARC, plantillas en español y SMTP de Auth; después `mailer_autoconfirm` a `false` | A | B a M | Propietario (buzón y proveedor) |
| P0 | 3 | **Alertas de servicio automáticas para vigilancia**: confirmar que la tarea `ron-mantenimiento` corre en el alojado, entregar cada alerta nueva por correo y por push a los destinatarios con acuse y escalado, y corregir el texto de la web. Es la mejora prioritaria del segmento de vigilancia. Depende del punto 2 y de las notificaciones push | A | M | Equipo |
| P0 | 4 | Contacto que funcione: envío real del formulario (no `mailto`), buzones `info`, `soporte` y `ventas` con alias en el mismo dominio, botón de WhatsApp y agenda de citas (apartado 11.4) | A | B | Propietario (número y buzones), equipo |
| P0 | 5 | Base de pago, copias diarias con restauración ensayada una vez, rotación de claves y activar la protección de contraseñas filtradas antes de cualquier dato real | A | B a M | Propietario (gasto) |
| P0 | 6 | Reescribir la portada: tabla neutra de estado por función con fecha (apartado 6.5), qué módulo va en qué plan y ejemplos de precio con cifras (25 personas, IVA, anual; un autónomo en el mínimo de 29 €) | A | B | Equipo |
| P1 | 7 | Prueba en teléfonos reales (Android de varias marcas, iPhone) y con placas y lector NFC; compra de un lote pequeño decidida por el propietario | A | M | Propietario (compra) |
| P1 | 8 | Corrección guiada de horas y regla de empresa de una persona (corrección con motivo, aviso al afectado y espera, sujeta al dictamen laboral) | A | M | Equipo y abogado |
| P1 | 9 | Pasar `gracia` por la lista de mejoras del apartado 10 (avisos por correo, aviso suave previo, cupo, prórroga autoservicio, no cerrar cambios de seguridad) | M | B a M | Equipo |
| P1 | 10 | Página de cumplimiento del registro de jornada en España (qué guarda, cuánto tiempo, quién responde, convenio) y página «Quién responde de qué» | M | B | Equipo y abogado |
| P1 | 11 | Certificaciones de coste bajo: página de confianza, cuestionario de seguridad prerrellenado, prueba de intrusión externa, política de divulgación de vulnerabilidades; ISO 27001 y ENS solo si hay clientes que lo pidan | M a A | M | Propietario (gasto) |
| P1 | 12 | Tienda de aplicaciones: ejecutar el contenedor nativo en teléfono real y publicar (cuentas de tienda a decisión del propietario) | M | M a A | Propietario |
| P1 | 13 | Aplicar topes por plan en la base de datos y avisos al 70, 90 y 100 % antes de cobrar | M | M | Equipo |
| P1 | 14 | Resolver el Checkout en euros (desactivar Adaptive Pricing o enviar el parámetro) y completar un pago de prueba y su webhook alojado | M | B | Propietario y equipo |
| P1 | 15 | Verificar los formatos de exportación de nómina con una gestoría real (a3innuva, Sage, ContaSol) | M | M | Propietario (contacto con gestoría) |
| P2 | 16 | Sello de tiempo RFC 3161 (subetapa 1.2b ya aprobada) y guardar hora declarada y hora de recepción de los eventos sin red | M | M | Equipo |
| P2 | 17 | Migrar las pantallas restantes a la base visual nueva, pantalla de inicio por perfil y consola de dispatcher | M | A | Equipo |
| P2 | 18 | Hacer relativas las fechas de la suite de base de datos antes del 15-01-2027 | B (técnico) | B | Equipo |
| P2 | 19 | Sentry, estado del servicio, coste por cuenta medido en un piloto simulado y hoja de economía unitaria | M | M | Equipo |
| P2 | 20 | Segundo proveedor de placas, prueba y catálogo de modelos de tableta y PDA homologados | M | M | Propietario |
| P3 | 21 | Inglés, segundo país y región de datos por cliente | B ahora | A | Propietario |

**Mejoras que salen de la prueba con lectores ajenos** (V; límites en 6.4): precio visible por caso de uso en portada (mejora 6), ejemplo de autónomo y de empresa de limpieza de 25 personas (6), FAQ con título corregido y dos respuestas nuevas, «¿un autónomo cuenta como trabajador?» y «¿cómo se sale de una permanencia?» (6), enlace a la calculadora de hardware desde precios y portada (6), página de cumplimiento (10), compromiso de respuesta de soporte y hoja de ruta de certificaciones (11) y alertas automáticas (3).

---

## 5. Análisis módulo por módulo

**Escala de madurez.** C: construido (hay migración y código). L: probado en local o en simulación (pgTAP, pruebas de Node, recorridos de Chromium con servidor simulado). A: verificado en el servicio alojado de ensayo con datos ficticios. D: verificado en dispositivo o con un cliente real. Hoy ningún módulo llega a D y solo unos pocos tienen algo de A (alta pública, periodo de gracia, funciones de privacidad, grupo, NFC, creación de Checkout).

Fuentes de cada fila: los documentos `docs/estado/*.md`, `docs/REGISTRO_DE_DECISIONES.md` y las páginas del sitio. Las comparaciones usan la sección 8.

### 5.1 Tabla de madurez

| Módulo | Plan | Construido | Probado en local | Alojado | Dispositivo real | Usuarios principales | Marca |
|---|---|---|---|---|---|---|---|
| Fichaje y métodos de presencia | Esencial (NFC desde Completo) | C | L: 174 comprobaciones pgTAP, 42 de navegador, bloque NFC `27_fichaje_nfc` | A parcial: funciones `fichaje-nfc` y NFC invocadas con cuenta de prueba; placa NO registrada | No | Operario, supervisor, administrador | V |
| Pausas e incidencias | Esencial | C | L: 297 comprobaciones, recorrido de 4 minutos | NV | No | Operario, supervisor | V |
| Cuadrantes | Profesional | C | L: 387 pgTAP y 59 de navegador | NV (política de Storage no ejecutada contra el servicio real) | No | Administrador, supervisor, operario | V |
| Ausencias | Profesional | C | L (dentro de planificación y `14_planificacion_ampliada`) | NV | No | Operario, administrador | V |
| Nómina y variables | Profesional | C | L: 299 + 237 pgTAP, 51 de navegador | NV | No | Administrador, gestoría | V |
| Rondas | Completo | C | L: 208 pgTAP, 79 de navegador | NV (función de borde no ejecutada bajo Deno) | No | Vigilante, supervisor, cliente final | V |
| Activos | Completo | C | L: 145 + pgTAP, recorrido «todo en verde» | NV | No | Operario, responsable | V |
| Partes de visita | Completo | C | L: mismo bloque | NV | No | Técnico, cliente final | V |
| Rentabilidad por cliente | Completo | C | L (`17_horas`) | NV | No | Dueño, administrador | V |
| Asistente | Esencial básico, Completo con búsqueda externa | C | L: pgTAP 07 y 15 (116 comprobaciones), recorrido de 43 | Probado «una vez en vivo»; sin clave de producción | No | Todos | V y R |
| Trabajo sin red | Todos | C | L: cola cifrada, recorridos | NV | No | Operario | V |
| Nivel de grupo | Futuro (marcado «en desarrollo» en la matriz) | C | L: `23`, `25`, `26` | NV | No | Administrador de grupo, empresas | V |
| Soporte de plataforma | Plataforma | C | L: D-100 y D-104, 32 mutantes | NV | No | Administrador, agente de soporte | V |
| NFC | Completo | C | L: servidor y provisión; solo lector simulado | A parcial | No (sin chip real) | Operario, administrador | V |
| Periodo de gracia | Plataforma | C | L: `29_periodo_de_gracia` 246 comprobaciones, 13 de 14 mutantes, recorrido de 58 | **A**: marcar, aviso, vencimiento, bloqueo 403, reapertura, acta, cron activo | No | Administrador, plataforma | V |
| Alta pública y cobro | Todos | C | L: pgTAP 24, 57 comprobaciones de `alta-compra-e2e.sh` | A parcial: alta, claims, MFA y creación de Checkout `cs_test`; pago con 4242 no completado | No | Dueño, administrador | V |

### 5.2 Ficha de cada módulo

Cada ficha dice qué problema resuelve, quién lo usa, riesgo y comparación con alternativas. «Alternativa» es lo que el cliente haría hoy.

**Fichaje y métodos de presencia.**
* Problema: dejar constancia de entrada, salida y lugar, con una garantía visible por método (PIN grado 1, QR, llave del teléfono grado 3, placa NFC prevista grado 3 o 4).
* Usuarios: el operario ficha; el supervisor revisa una cola; el administrador define la política por sede.
* Madurez: es el módulo más completo y más probado en simulación, y el que más afirmaciones públicas soporta. El método NFC y la tarjeta están sin probar con aparato real.
* Riesgos: geocerca en modo «exigir» sin vía alternativa y sin dictamen (`CAPACIDADES_A_REVISAR` fila 8); fichaje sin red con la hora de recepción como hora del servidor; compañero que ficha por otro, que se detecta y no se elimina; consideración de grado de garantía como elaboración de perfiles (fila 3).
* Comparación: Sesame ofrece fichaje por web, app, QR y terminal con geolocalización, pausas, corrección e informes para Inspección (V, página de precios de Sesame). Skello vende «Fichaje» en tableta o móvil con geolocalización desde 49 €/mes (V). Jibble ofrece quiosco, geovalla, modo sin conexión y reconocimiento facial, y plan gratuito con usuarios ilimitados (V). OpskrOn añade la cadena verificable y el nivel de garantía visible; los competidores superan a OpskrOn en madurez de uso, soporte y, en el caso de Jibble, en precio base (gratis ilimitado) y en reconocimiento facial, que OpskrOn descarta por decisión.

**Pausas e incidencias del día.**
* Problema: descontar descansos y gestionar incidencias del día (salida olvidada, entrada sin fichar).
* Usuarios: operario y supervisor.
* Riesgos: la nómina todavía no descuenta pausas hasta que adopte `pausas.neto`; una pausa olvidada hasta la salida cuenta entera y no hay flujo de corrección de pausas (`docs/estado/PAUSAS.md`) (V).
* Comparación: Sesame y otros incluyen registro de pausas (V). No es un diferencial, es un requisito.

**Cuadrantes.**
* Problema: planificar turnos por persona y puesto, con huecos visibles y reglas de descanso orientativas.
* Usuarios: administrador y supervisor planifican; el operario ve su turno en el móvil.
* Madurez: amplitud notable (plantillas, rotaciones, intercambios, contadores, anualización, planificador propio en el navegador). El planificador no se ejecuta en servidor.
* Riesgos: avisos de convenio no contrastados con ningún convenio real; sin optimización automática por decisión (Reglamento europeo de IA, V según catálogo).
* Comparación: Skello es la referencia en planificación (planes Planificación 59 y 79 €/mes, con Smart Planner; V página de planes, unidad no indicada). El análisis de capturas del propio repositorio concluye que Skello enseña un producto de planificación completo y que no muestra rondas, visitas, NFC ni prueba de integridad (R, `R_alcance_funcional_para_superar_a_skello.md`). OpskrOn tiene menos experiencia de uso y ningún cliente; gana solo si el cliente quiere cuadrante y evidencia en el mismo registro.

**Ausencias.**
* Problema: solicitudes, saldos, acumulación y arrastre, medio día y horas.
* Riesgos: reglas de convenio sin revisión del laboralista (condición de entrada del propio plan).
* Comparación: Sesame, Factorial y Kenjo incluyen vacaciones y ausencias como módulo estándar (V Sesame; R Factorial y Kenjo). Requisito, no diferencial.

**Nómina y variables.**
* Problema: cerrar el mes, preparar variables, hojas firmables, exportación a la gestoría.
* Riesgos: formatos de gestoría sin verificar (NV), firma PAdES y sello externo ausentes, el texto de la web «Nómina: cierre mensual, hojas firmables…» puede leerse como más de lo que es (FAQ lo aclara: no calcula la nómina legal).
* Comparación: Factorial anuncia «cálculo de nómina» y Skello un servicio de nómina a 20 €/mes por empleado con socios (V). OpskrOn no compite en nómina; compite en variables, y su promesa debe llamarse «variables» y no «nómina».

**Rondas.**
* Problema: demostrar al cliente que un vigilante o técnico pasó por una lista de puntos, en orden y en plazo.
* Usuarios: vigilante, supervisor, dispatcher, administrador y cliente final con enlace de solo lectura.
* Madurez: muy completo en simulación (cuatro métodos de lectura, 13 tipos de alerta, informe con huella, enlace revocable, trabajo sin red). Sin placa real ni Deno.
* Riesgos: frontera con la Ley 5/2014 de Seguridad Privada, pendiente de la ola 4 del abogado (S1 a S4); alertas sin entrega por correo ni push (3.1); lectura que prueba la cuenta y no la persona.
* Comparación: TrackTik, hoy en Trackforce, soporta NFC, código de barras, QR y registro manual en cada punto, con notificaciones en tiempo real de rondas o puntos omitidos y seguimiento en mapa (R, páginas de producto vía resultados de buscador; la página no se pudo abrir, 403). Un informe de terceros recoge que las rondas pueden empezar sin conexión pero hay que reconectar para finalizar el informe (R, un solo informe secundario). OpskrOn cierra el recorrido sin red y tiene precio público; TrackTik gana en madurez, alertas, mapa, escala y base instalada.

**Activos.**
* Problema: inventario, préstamos, devoluciones con estado, partes de avería y seguimiento mensual con firma.
* Riesgos: huella de cada archivo declarada por quien lo sube; fotos y firmas en filas de la base (crecimiento de la base); la llegada sin red es «declarada».
* Comparación: Fieldwire cubre tareas, planos y listas de comprobación para obra con plan gratuito de 5 usuarios y desde 39 € por usuario (V); el módulo de OpskrOn es de almacén y herramientas, no de planos. Comparativas con aplicaciones de inventario no se leyeron (NV).

**Partes de visita.**
* Problema: agenda recurrente por cliente e inmueble, ruta del día, informe con fotos y firma del cliente.
* Madurez: completo en local; página pública `/v/` con huella verificable.
* Comparación: ServiceTitan es la referencia de campo de oficios en EE. UU. (despacho, facturación, listas de precios), sin precios publicados y orientado a contratistas de oficios (V página de precios). OpskrOn no factura ni gestiona presupuestos. FieldPulse y otros no se leyeron (NV).

**Rentabilidad por cliente.**
* Problema: cuánto cuesta y cuánto factura cada cliente o servicio.
* Límites propios: no aplica recargos de convenio al coste; no valida el parte de horas; costes cargados persona a persona; el facturado lo carga el usuario (V `rentabilidad.json`).
* Riesgo: un margen calculado sin recargos puede inducir a error; la pantalla debe decirlo junto al número.
* Comparación: no se leyó un competidor directo (NV). Es un diferencial funcional probable en el segmento de limpieza y mantenimiento, pendiente de validar con un usuario real.

**Asistente.**
* Problema: consultar manuales y procedimientos de la base de conocimiento, y, en Completo, búsqueda externa con límite diario.
* Riesgos: transferencia a un tercero (capítulo V del RGPD), clasificación bajo el Reglamento de IA, tensión de mensaje con «OpskrOn no vende IA»; sin clave de producción.
* Comparación: Skello anuncia un asistente de IA ilimitado en los planes Max (V); Sesame anuncia análisis de patrones con IA en Enterprise (V). OpskrOn lo limita por cuotas (5 a 120 preguntas por trabajador y mes según plan) y por decisión no evalúa personas.

**Trabajo sin red.**
* Problema: fichar y registrar rondas o partes en sótanos, naves y obras.
* Madurez: es el núcleo conceptual, probado en navegadores; no en teléfonos ni con varios dispositivos ni con relojes alterados.
* Comparación: Jibble anuncia modo sin conexión (V). Kronjop y FacilityApps también lo declaran según el estudio propio (R). El diferencial no es tenerlo, es el recibo «pendiente de envío» sin dar por validado y la cadena posterior.

**Nivel de grupo.**
* Problema: una organización con varias empresas ve agregados por empresa con umbral de tres personas.
* Riesgos: inferencia por diferencias en empresas pequeñas; texto jurídico de `grupo-v1` sin escribir; la matriz de precios lo marca «En desarrollo».
* Comparación: no se leyó ninguna alternativa (NV). Es una función de nicho (franquicias, grupos); su demanda no está contrastada.

**Soporte de plataforma.**
* Problema: que quien da soporte acceda a datos solo con autorización.
* Riesgo: lentitud percibida de noche o en fin de semana y bloqueo si el administrador no está.
* Comparación: Deputy y otros acceden con autorización general (R en `VENTAJAS_Y_DESVENTAJAS`). Es una ventaja de confianza y un coste de servicio. Mitigación: paquete de diagnóstico sin datos personales.

**NFC.**
* Problema: presencia física con contador antirrepetición en placas fijas y tarjetas personales.
* Madurez: verificación del MAC y del contador en Postgres, claves derivadas por etiqueta, retenidas las lecturas con contador repetido, registro, revocación y sustitución; nada de esto con un chip real.
* Riesgos: clave maestra custodiada por OpskrOn con un único fundador; cada competidor que vende hardware cubre la garantía; la lectura en iPhone queda en Safari.
* Comparación: Sesame no suministra tarjetas NFC y la tableta debe llevar NFC (R, ayuda de Sesame leída por el equipo); la página de precios de Sesame no menciona NFC ni rondas (V). Kelio (Bodet) y Zucchetti venden terminales propios (R, sin precios). OpskrOn podría diferenciarse con NTAG 424 DNA firmado, pero hoy no lo puede afirmar.

**Periodo de gracia.** Ver apartado 10.

**Alta y cobro.**
* Problema: que una empresa componga su plan, pague y reciba la cuenta sin hablar con nadie.
* Madurez: alta pública con correo verificado, aceptación de Términos y encargo, creación de empresa y Checkout de pruebas; el pago final no se completó en alojado.
* Riesgos: sin titular, sin cobro real, correo en autoconfirmación, moneda del Checkout, facturación y VeriFactu pendientes de gestoría, consumidores y autónomos (N91).
* Comparación: Sesame exige un mínimo de 15 empleados y atención comercial por debajo (V); Connecteam, Jibble y Clockify permiten empezar solos y gratis (V). El alta autoservicio es una ventaja competitiva si funciona de punta a punta.

---

## 6. Coherencia de las propuestas de la web

Se leyó la portada, producto, precios, comparativa, seguridad, preguntas frecuentes, contacto y las diecinueve fichas de producto, captura y servicio (V). Se incorporan los resultados de la prueba con lectores ajenos (`PRUEBA_DE_USUARIO_AJENO_19-12-2026.md`).

### 6.1 Promesas que el producto no cumple o cumple a medias

| N.º | Dónde | Qué dice | Qué ocurre | Gravedad |
|---|---|---|---|---|
| 1 | Portada, cifras: «6 formas de fichar: app, QR, PIN, llave del teléfono, placa NFC y tarjeta» | Presenta la placa y la tarjeta NFC al mismo nivel que las demás | La ficha del quiosco dice «Todavía no» puede fichar con placa NFC, que está «en desarrollo» y sin probar con placas ni lectores reales; y que desde el plan Completo. En el plan Esencial que anuncia el precio de 1,49 no hay NFC | Alta |
| 2 | Rondas, promesa y descripción: «alertas en vivo», «tú ves el avance y las alertas mientras ocurren» | Seguimiento en vivo | La propia ficha admite que se actualiza cada 15 segundos «mientras la tienes abierta» y que el envío por correo no está conectado. Y que el cálculo en segundo plano está «en desarrollo», cuando el código lo programa cada 5 minutos | Alta para vigilancia |
| 3 | Portada: ceja «Registro inalterable» y «Registro que no se reescribe sin que se note» | Garantía de integridad | La segunda frase es defendible; la primera contradice a la propia nota de ventajas y desventajas, que pide evitar «inalterable» a secas | Media |
| 4 | Portada y producto: «Datos en la Unión Europea» como garantía | Alojamiento UE | V para la base (`eu-west-1`) y Sentry (Alemania); sin comprobar para el asistente y Stripe | Media |
| 5 | Portada, recorrido: «Son capturas reales de la consola y del móvil» | Capturas reales | Son capturas de un entorno de ejemplo y están desfasadas respecto al logotipo nuevo (recaptura pendiente, informe a gerencia) | Baja a media |
| 6 | Seguridad: «Aquí describimos medidas que la aplicación aplica hoy» | Aplicación en uso | Ninguna medida se ha probado en servicio de producción ni con un revisor humano externo; la ficha de fichaje sí advierte «pruebas con navegadores y servidores de ensayo» | Media |
| 7 | Precios: plan Completo incluye «Placas NFC, acceso reforzado y pases temporales» y la matriz los marca «En desarrollo» en otros puntos | Funciones del plan | El cliente paga 5,20 por una lista donde varios elementos están en desarrollo | Alta |
| 8 | Asistente en Esencial y Completo | Módulo y plan de IA | `CLAUDE.md`: «OpskrOn no vende IA, la usa como motor interno». Mensaje a unificar | Media |
| 9 | FAQ: «¿Calcula la nómina?» frente a la ficha «Nómina: cierre mensual, hojas firmables, documentos y exportación a la gestoría» en el plan Profesional | Nómina | La FAQ la aclara; el plan y las capturas dicen «Nómina» sin matiz | Media |
| 10 | Contacto: «Responde una persona» | Canal humano | El formulario no envía nada: abre el programa de correo del visitante y, si falta la dirección, muestra «todavía no está disponible» | Alta |

### 6.2 Mensajes contradictorios y de vocabulario

* **Dos escalas con el mismo nombre.** Los planes comerciales se llaman Esencial, Profesional y Completo; los planes de garantía del catálogo se llaman Esencial, Reforzado y Crítico (`CATALOGO_DE_PRODUCTOS.md` sección 6). «Esencial» significa dos cosas. El catálogo ya renombró los niveles de hardware «Liviano, Industrial, Crítico» a «Básico, Industrial y Gestionado», pero la ficha de fichaje sigue diciendo «Liviano» y la de quiosco «Industrial». Un visitante que lea ambas se pierde.
* **«Gratis» frente a «Esencial».** El plan Gratis tiene «las funciones del plan Esencial» hasta 5 trabajadores y 1 centro. Lo que se compra con 1,49 € es capacidad y más conservación de fotos, no funciones. Es limpio, pero la portada resalta «1,49 €» como si fuera otra cosa.
* **«Permanencia».** En mensual hay contrato mínimo de 6 meses (Esencial y Profesional) o 12 (Completo). La comparativa pública cita a Kronjop «sin permanencia según su web». La permanencia de Completo, que es el plan con las funciones de campo, está lejos de lo que la portada transmite («Gratis, sin tarjeta»).
* **Precio con complementos «orientativos».** La página dice que los precios de los complementos y de lista de la instalación «pueden cambiar antes de contratarse». Para un comprador es una incertidumbre explícita.
* **Hardware con precios aún no aprobados.** La ficha del quiosco publica «tableta 390 € o alquiler desde 20,50 €» y la placa antimetal 10,50 €. `MODELO_HARDWARE_Y_LICENCIAS.md` y D-106 dicen que son propuesta del equipo pendiente de decisión del propietario, y que el trabajo de hardware está comiteado pero no publicado. Hay que decidir antes de publicar.

### 6.3 Vacíos y precios y planes confusos

| Asunto | Problema | Marca |
|---|---|---|
| Mínimos | 15 € en Esencial y 29 € en Profesional y Completo. Con 5 trabajadores en Gratis se paga 0; con 6 en Esencial se paga 15 (8,94 por cálculo). El salto de 0 a 15 y la regla «mínimo» solo se entienden con la calculadora | V |
| Autónomo | Un autónomo con un único trabajador que necesite partes o rondas paga 29 € al mes y 12 meses de permanencia (348 €) frente a Connecteam, que da todo gratis hasta 10 usuarios (V). Los lectores ajenos no lo encontraron | V |
| Escalera de prepago | Anual: 10 meses por 12, un 16,7 % de descuento. Trienal: 27 meses por 36, un 25 %. Propuesta de 60 meses: 42 por 60, un 30 % (aritmética de `precios.json` y del modelo de hardware). Pasar de 36 a 60 meses añade 5 puntos de descuento a cambio de 24 meses más de riesgo para el cliente; no es un buen trato para él ni para OpskrOn | V (aritmética) |
| Definición de «trabajador activo» | «Persona dada de alta que no está de baja». Quien da de alta y no ficha paga igual. Los competidores leídos cobran proporcional o con mínimo | V |
| FAQ | Su título de página (`faq.tituloMeta`) es «Preguntas frecuentes sobre el plan gratis» y responde sobre todo el producto; no responde si un autónomo cuenta como trabajador ni cómo se sale de una permanencia | V |
| Comparativa | Solo cita Kronjop, Sesame y Jibble («solo usamos listas publicadas»). Se leyeron hoy listas públicas que no están en la tabla: Skello (Fichaje desde 49 €/mes), Factorial («desde 5 €» por persona), Clockify y Connecteam. Omitirlas parece selección conveniente aunque no lo sea | V |
| Cumplimiento España | No hay una página que diga qué registro guarda, cuánto tiempo, quién responde ni qué ocurre con el convenio | V (lector de limpieza) |
| Referencias y soporte | Sin clientes citables (`sectores.aviso`: «Todavía no publicamos casos de clientes»), sin compromiso de respuesta ni nivel de servicio, sin certificaciones | V |
| Contacto | Solo formulario que abre el correo; sin WhatsApp, sin buzones diferenciados, sin agenda de citas | V |

### 6.4 Lo que un visitante no entendería: la prueba con cuatro lectores ajenos

Cuatro agentes sin acceso al repositorio recibieron solo la dirección del sitio: dueña de una empresa de limpieza de 25 operarias y 6 centros, jefe de operaciones de vigilancia con 40 vigilantes, gerente de mantenimiento con 12 técnicos y electricista autónomo. Los cuatro respondieron «parcial»: entendieron qué es (control horario, cuadrantes, rondas y partes para equipos de campo), ninguno se fue y ninguno contrató, y los cuatro habrían pedido hablar con una persona (V, `PRUEBA_DE_USUARIO_AJENO_19-12-2026.md`).

| Hallazgo | Quién | Efecto en el análisis |
|---|---|---|
| La portada destaca «Gratis» y «1,49 €», pero partes, rondas, activos y rentabilidad solo están en Completo (5,20 €) | Los cuatro | Confirma 6.1 n.º 7 y 6.3; el precio real del caso de uso no está visible |
| Frases que generan desconfianza: «La prueba en teléfonos y lectores reales está en curso», «En desarrollo», «Todavía no» (certificaciones), «solo con datos de ejemplo» | Los cuatro | Coherencia entre honestidad y venta. Hay que sustituirlas por una tabla neutra de estado, redactar en positivo lo verificado y mantener lo que la web no hace |
| Falta un ejemplo de precio con cifras reales | Limpieza, autónomo, mantenimiento | Mejora 6 |
| FAQ con título equivocado y sin las dos respuestas pedidas | Mantenimiento, autónomo | Mejora 6 |
| Sin precio de hardware ni de instalación junto a la calculadora; el de vigilancia sí vio el de la placa NFC | Mantenimiento, autónomo | Enlazar la calculadora desde precios y portada |
| Falta una página de cumplimiento del registro de jornada y del convenio | Limpieza | Mejora 10 |
| Sin referencias de clientes, SLA ni certificaciones | Vigilancia, mantenimiento | No inventar referencias; publicar el compromiso que decida el propietario |
| Lo que convence: precios públicos con calculadora, «Lo que no hace», sin reconocimiento facial, sin seguimiento continuo, informe verificable, móvil personal no obligatorio | Todos | Conservar |

**Hallazgos de producto, no de texto, de esa prueba:** (1) alertas de servicio sin cubrir con aviso automático, que se desarrolla en 3.1 y en la mejora 3; (2) el autónomo de un solo trabajador entra en el mínimo de 29 € con permanencia de 12 meses, y la regla de «sin autoaprobación» puede bloquear una empresa de una persona; (3) la evidencia de rondas prueba que una cuenta leyó el código, no quién sostenía el teléfono, y el cliente de vigilancia lo preguntará.

**Límites de esa prueba.** No son clientes reales. Los lectores leyeron entre 5 y 8 páginas con una herramienta de lectura web que limita los enlaces seguidos. Casi ninguno abrió `/es/probar/`, el alta ni la comparativa. No mide si la web convence en móvil ni tras ver la demo. Sirve para detectar fricción, no para estimar conversión.

### 6.5 Propuesta para sustituir las frases de desconfianza

Una sola tabla en la portada y en cada ficha, con fecha, en lugar de párrafos de aviso:

| Función | Estado | Fecha | Cómo se ha comprobado |
|---|---|---|---|
| Fichaje con QR, PIN y llave del teléfono | Comprobado con recorridos automáticos | 19-12-2026 | Navegador y servidor de ensayo |
| Fichaje con placa NFC | En pruebas de laboratorio | 19-12-2026 | Servidor verificado con simulador; sin placa física |
| Rondas con QR | Comprobado con recorridos automáticos | 19-12-2026 | Navegador y servidor de ensayo |
| Teléfonos reales | En curso | 19-12-2026 | Pendiente |

El texto honesto se mantiene; cambia el tono (tabla con estado) para que no se lea como disculpa.

---

## 7. Percepciones por tipo de usuario y de cliente

Los lectores ajenos aportan evidencia para cuatro perfiles de comprador. Los demás son hipótesis del equipo (NV) a contrastar con entrevistas.

| Perfil | Qué valora | Qué teme | Marca |
|---|---|---|---|
| **Dueño de empresa de servicios** (limpieza, mantenimiento) | Precio por persona visible y barato; empezar gratis; saber cuánto gana por cliente; cierre de mes sin papel; móvil personal sin comprar equipos | Pagar por algo que no funciona en el móvil de su equipo; permanencia de 12 meses; que le digan «en desarrollo»; que su gestoría no acepte los ficheros; quedar atrapado si el proveedor desaparece; quién responde si hay una inspección | V (lectores de limpieza y mantenimiento), NV el resto |
| **Supervisor** | Ver quién está en cada centro, qué huecos quedan, cola de revisión clara; correcciones guiadas | Una cola infinita de avisos; no poder corregir un error sin aprobación ajena; alertas que nadie ve porque están en una consola abierta | NV |
| **Operario** | Fichar con un toque, también sin cobertura; ver su turno y su saldo; no ser vigilado de forma continua; que no le obliguen a usar su móvil | Que la geocerca «exigir» le impida fichar si el GPS falla; que el sistema acuse un fichaje por un fallo; que la empresa lo use para sancionar; el PIN prestado | NV; la web trata varios de estos miedos (sin seguimiento continuo, sin biometría) |
| **Administrador** | Política configurable por sede, informes exportables, segundo factor, soporte que solo entra con su permiso | Perder el segundo factor (no hay pantalla de recuperación, V); que el periodo de gracia le cierre altas un viernes; carga de configurar once módulos; que le pidan documentos RGPD que no sabe rellenar | V para MFA y gracia, NV el resto |
| **Cliente final del servicio** (el que contrata a la empresa de limpieza o vigilancia) | Informe que puede verificar sin cuenta; enlace de solo lectura; saber que el servicio se cumplió | Que el informe sea una formalidad; que no se vea el nombre de quien actuó; que el enlace caduque; no entender qué significa «grado de garantía» | V para el diseño del enlace, NV para la percepción |
| **Asesor laboral** (gestoría) | Variables de nómina listas en su formato, fichajes con motivo y aprobación, sin editar horas a mano | Un formato de exportación que no entiende; que el registro no cumpla el convenio; que se le prometa que «cumple»; correcciones sin rastro | NV; los formatos de a3innuva y Sage son NV |
| **Inspector de trabajo** | Registro con fecha y hora fiables, exportación íntegra de los registros, historial de correcciones | Hora declarada por un dispositivo sin red; correcciones por quien no debe; registro en un programa que no conoce. El peso probatorio concreto es consulta del abogado | NV; peso probatorio sin dictamen |
| **Comprador de gran cuenta o de la administración** | Certificaciones, cuestionario de seguridad, seguro, SLA, referencias, continuidad, cláusula de depósito de código o datos, tratamiento de datos y subencargados | Un proveedor con un solo fundador y sin sociedad; sin ISO 27001 ni ENS; sin seguro; sin revisión humana independiente; prepago largo sin respaldo; sin soporte 24 horas | R (`CERTIFICACIONES_Y_NORMAS.md`, `VENTAJAS_Y_DESVENTAJAS`); hoy lo descarta |

**Perceptibilidad del producto frente a la del mensaje.** Un visitante percibe una web honesta y seria con demasiados avisos de «aún no». La percepción más probable de un comprador pequeño es «parece bien pensado y no sé si está listo». La percepción de un comprador grande es «proveedor demasiado pequeño». Ninguna se corrige con texto; las dos se corrigen con prueba en entorno real, un cliente citable y respaldo (seguro, copias, soporte).

---

## 8. Evaluación frente a la competencia, sin complacencia

### 8.1 Metodología y límites

Se leyó la página de precios o producto de cada competidor el 19-12-2026 con una herramienta de lectura que resume. Se marcó V cuando la página lo decía; R cuando solo lo decía un resultado de buscador o un comparador (muchos son de competidores y pueden estar sesgados); NV cuando no se pudo leer. No se probó ningún producto de competidor. Los planes no son equivalentes. No se inventan cuotas de mercado, clientes ni reseñas. No se pudo abrir Homebase (503), TrackTik y Trackforce (403), Kenjo y Personio (404 y 429); «Tempos» no se pudo identificar con la información disponible (NV).

### 8.2 Tabla por competidor

| Competidor | Lo que se leyó | Marca |
|---|---|---|
| **Sesame HR** | Essential 4,75 €, Connect 5,50 €, Growth 6,25 €, Scale 8,00 € por empleado y mes sin IVA; mínimos mensuales de 71,25, 82,50, 93,75 y 120 €; Control horario Business incluye web, app, QR, terminal tablet, geolocalización, panel «Who's in», pausas, corrección, informes para la Inspección y bolsa de horas; prueba gratuita; mínimo de contratación de 15 empleados; NFC y rondas no se mencionan en la página; la página no explica la diferencia entre precios de bloques y de la tabla | V |
| **Factorial** | «Desde 5 € al mes por persona», presupuesto personalizado; módulos de control horario, turnos y nómina sin precio por módulo; en la página aparecen insignias de «AICPA SOC» y «ENS seguridad»; otras dos sin texto cuyo nombre de archivo sugiere ISO 27001 y VERIFACTU (inferido) | V parcial, NV la ISO 27001 |
| **Kenjo** | Precios de terceros contradictorios, de 2,70 a 6 € por empleado; no se leyó su página (404) | R |
| **Personio** | Sin precio publicado; un comparador de Factorial estima de 5 a 12 € por empleado | R (fuente competidora) |
| **Skello** | Planificación Estándar 59 € y Max 79 €; Fichaje Estándar 49 € y Max 69 €; Duo 79 € y 99 € al mes (unidad no indicada); servicio de nómina a 20 € por empleado y mes; oferta a medida de 200 a 10.000 empleados; asistente de IA ilimitado en planes Max | V |
| **Deputy** | Lite 5, Core 6,50 y Pro 9 dólares por usuario y mes; mínimo mensual de 30 dólares; reloj biométrico con quiosco y desbloqueo facial en Core; integraciones de nómina | V |
| **Homebase** | No se pudo leer | NV |
| **Connecteam** | Gratis para siempre hasta 10 usuarios con todos los hubs; Operations Basic 29 dólares al mes por los primeros 30 usuarios (35 mensual), incluye reloj con GPS, planificación, formularios, listas; prueba de 14 días | V |
| **Jibble** | Gratis con usuarios ilimitados para siempre: reloj web y móvil, hojas de horas básicas; funciones de quiosco, geovalla, modo sin conexión y reconocimiento facial descritas en la página (sin plan indicado); precios de pago contradictorios entre fuentes (de 1,99 a 3,99 dólares por usuario, Premium) | V para el plan gratuito y las funciones, R para precios de pago |
| **Clockify** | Gratis hasta 5 usuarios (la FAQ dice 4 invitados); Basic 3,99 dólares anual incluye quiosco; Standard añade aprobación; Pro 7,99 dólares añade GPS y planificación | V |
| **Tanda** | Todo en uno «desde 12,80 dólares» por usuario y mes más GST (impuesto australiano); la página no menciona terminal de fichaje ni modo sin conexión | V |
| **Kelio (Bodet Software)** | Un distribuidor ofrece el terminal Bodet TB X1 con tarjetas RFID e integración con Kelio Timebox para pequeñas empresas; sin precio | R |
| **Zucchetti** | Software HR Infinity con control de presencia, terminales propios de presencia y control de acceso; flujos de justificantes y horas extra; sin precio | R |
| **Tempos** | No identificado | NV |
| **TrackTik / Trackforce** | Guard tour con NFC, código de barras, QR y manual; notificaciones en tiempo real de rondas omitidas o puntos no leídos y seguimiento en mapa; un informe secundario recoge que se puede empezar la ronda sin conexión pero hay que reconectar para finalizar; sin precio | R |
| **ServiceTitan** | Sin precios publicados; para contratistas de oficios; despacho, facturación, libro de precios, informes; paquetes Core, Demand AI, Field AI y MAX | V |
| **Fieldwire** | Basic gratis (5 usuarios, 3 proyectos); Pro 39, Business 64 y Business Plus 89 dólares por usuario y mes anual; tareas, planos, formularios, listas; offline no mencionado en la página | V |
| **Kronjop (estudio propio)** | Desde 2,40 € por empleado y mes; hash encadenado y sello RFC 3161 según el estudio del repositorio | V para precio (leído por el equipo el 17-12-2026), R para hash y sello |

### 8.3 Tabla honesta por dimensión

Leyenda: **Mejor** OpskrOn mejor, **Igual** comparable o no distinguible, **Peor** OpskrOn peor, **?** no se pudo comprobar.

| Dimensión | Suites de RR. HH. (Factorial, Sesame, Kenjo, Personio) | Skello | Fuerza de campo y tiempo (Deputy, Homebase, Tanda, Connecteam) | Tiempo gratuito (Jibble, Clockify) | Fichaje con hardware (Kelio, Zucchetti, Tempos) | Vigilancia (TrackTik, Trackforce) | Campo y obra (ServiceTitan, Fieldwire) |
|---|---|---|---|---|---|---|---|
| Producto: amplitud | Peor (suite completa de RR. HH.) | Peor en planificación; mejor en rondas, partes y evidencia | Igual en tiempo y turnos; mejor en rondas y partes verificables | Mejor (rondas, activos, partes) | Peor (suite) | Peor (producto especializado y maduro) | Peor en facturación y presupuestos; mejor en fichaje y evidencia |
| Precio | Mejor frente a Sesame (4,75) y Factorial (desde 5) en Esencial; Sesame exige mínimo de 15 empleados | Mejor frente a 49 a 99 €/mes (unidad dudosa) en plantillas pequeñas; ? en grandes | Igual a peor frente a Connecteam gratis (10 usuarios) | Peor frente a Jibble gratis ilimitado y Clockify gratis 5 | Mejor (hardware es aparte para todos) | ? (sin precio publicado, NV) | ? (ServiceTitan sin precio; Fieldwire desde 39 dólares por usuario) |
| Madurez y base instalada | Peor (años de uso y reseñas) | Peor | Peor | Peor | Peor | Peor | Peor |
| Soporte | Peor (equipos de soporte; OpskrOn un fundador y sin SLA) | Peor | Peor | Peor | Peor | Peor | Peor |
| Integraciones | Peor (a3innuva, API, MCP, Sage) | Peor | Peor (Slack, Teams, QuickBooks, nómina) | Peor | Peor | Peor | Peor |
| Cumplimiento y certificaciones | Peor (Factorial muestra SOC y ENS; Sesame y TimeTac ISO 27001, R) | Peor (sin lectura) | Peor | Peor | Peor | Peor | Peor |
| Hardware | Igual (Sesame no suministra tarjetas) | Igual | Igual | Igual | Peor (venden y mantienen terminales; OpskrOn sin una placa probada) | Peor | Igual |
| Trabajo sin red | Igual (Jibble lo anuncia) | ? | ? | Igual | ? | Igual a mejor (recibo «pendiente de envío») | Peor o ? |
| Evidencia verificable | Mejor (cadena SHA-256, informe verificable, enlace público) frente a lo no declarado en las páginas leídas | Mejor | Mejor | Mejor | ? | Igual (guard tour tiene informes; sin cadena declarada) | Mejor |
| Confianza de marca | Peor (marca nueva, sin clientes ni reseñas, sin titular) | Peor | Peor | Peor | Peor | Peor | Peor |

**Lectura.** OpskrOn gana en cuatro casillas: precio por persona frente a los programas de recursos humanos, evidencia verificable, rondas y partes dentro del mismo registro que el fichaje, y trabajo sin red con recibo honesto. Pierde en siete: madurez, soporte, integraciones, cumplimiento y certificaciones, confianza de marca, hardware probado y, frente a los gratuitos, precio de entrada. Lo que gana es técnico y se explica en una página; lo que pierde se mide en años y en clientes.

### 8.4 Comparación competidor a competidor

Para cada uno: qué hace mejor que OpskrOn, qué hace OpskrOn que no consta en la página leída del competidor, y fuente.

| Competidor | Qué hace mejor | Qué hace OpskrOn que no consta en su página | Fuente |
|---|---|---|---|
| Sesame HR | Suite de RR. HH. con fichaje, vacaciones, turnos, nómina integrada con a3innuva; terminal y QR (WhatsApp solo en Enterprise); ISO 27001 según terceros; prueba gratuita | Placa NTAG 424 DNA con contador; rondas; activos; partes de visita con firma del cliente; evidencia con cadena; plan gratuito; no exige un mínimo de 15 empleados | V (página de precios) |
| Factorial | Suite RR. HH. completa, certificaciones visibles (SOC, ENS), nómina y asesoría; presencia comercial | Precio público por persona; rondas, activos y partes; evidencia verificable | V parcial |
| Kenjo | Suite RR. HH. con planes anuales y plazos largos con descuento | Precio público estable y gratis hasta 5 | R |
| Personio | RR. HH. para medianas; reputación | Precio público; módulos de campo | R |
| Skello | Planificación de turnos más madura, contadores y anualización, asistente de IA, informe de nómina con bloqueo de días; ficha demostrada en 47 capturas del propio repositorio | Rondas, activos, partes con firma, pruebas de integridad, trabajo sin red, NFC | V (planes), R (capturas) |
| Deputy | Planificación y tiempo con integración de nómina, quiosco facial, madurez global | Rondas, activos, partes, normativa y euros, evidencia verificable | V |
| Homebase | NV | NV | NV |
| Connecteam | Todo en uno gratis hasta 10 usuarios; formularios, listas y comunicación | Registro verificable, normativa española, rondas con informe, cadena | V |
| Jibble | Gratis ilimitado; quiosco, geovalla, modo sin conexión y reconocimiento facial | Cadena verificable, rondas, activos, partes, NFC firmado, planificación | V |
| Clockify | Gratis, quiosco desde Basic, aprobaciones, GPS en Pro | Registro verificable, rondas, partes, nómina de variables | V |
| Tanda | Todo en uno de nómina y turnos (Australia) | Mercado español y evidencia | V |
| Kelio y Zucchetti | Terminales propios, instalación, integradores, años de clientes grandes | Precio por persona sin hardware obligatorio, trabajo sin red, evidencia | R |
| TrackTik y Trackforce | Guard tour maduro, mapa, alertas en tiempo real, escala | Precio público, informe verificable con huella, enlace revocable, trabajo sin red completo | R |
| ServiceTitan | Despacho, facturación y presupuestos para oficios | Fichaje y evidencia en el mismo registro; sin facturación | V |
| Fieldwire | Planos, tareas y formularios para obra, plan gratuito | Fichaje, rondas, evidencia | V |

### 8.5 Qué no puede ganar hoy y dónde puede ganar

**No puede ganar hoy.**
1. A las suites de RR. HH. (Factorial, Sesame, Personio) como sistema de personas completo: no hay selección, desempeño, nómina calculada ni integraciones verificadas (V).
2. A cualquier comprador que exija ISO 27001, ENS o cuestionario de seguridad aprobado (R).
3. A TrackTik y compañía en vigilancia de gran cuenta con central de alarmas, mapa en vivo y escala (R).
4. A Jibble o Clockify en el micronegocio que solo quiere fichar gratis sin límite de personas (V).
5. A ServiceTitan en oficios con facturación y presupuestos (V).
6. Al comprador de más de 200 empleados con requisitos de proveedor (Skello oferta a medida, Sesame Enterprise, Factorial).
7. En cualquier mercado donde el hardware instalado se compra a un integrador con soporte presencial (Kelio, Zucchetti).

**Dónde puede ganar.**
1. **Servicios de campo en España de 10 a 150 personas con varios centros** (limpieza, mantenimiento, vigilancia pequeña), que hoy usan una hoja de cálculo o un fichaje genérico y necesitan fichaje, cuadrante, parte con firma e informe al cliente en el mismo registro. El precio por persona sin permanencia en el plan Esencial y la ausencia de mínimo alto son defendibles, siempre que el producto esté verificado en móvil real.
2. **Vigilancia pequeña y mediana** si cierran las alertas con aviso real y se prueba la placa: el informe verificable con enlace al cliente final y el trabajo sin red son un argumento que el comprador entiende.
3. **Microequipos y autónomos de campo** con el plan Gratis, si el camino del mínimo de 29 € se explica y se ofrece un escalón intermedio.
4. **Empresas que ya tienen un fichaje y quieren evidencia añadida** (informe verificable, nivel de garantía) sin sustituir su suite.

---

## 9. Capacidad real del software

### 9.1 Arquitectura

* Cliente: aplicación web instalable de Next.js 16 y React 19, con cola local cifrada en IndexedDB mediante Dexie, y contenedor nativo de Capacitor 8 (V, `CATALOGO_DE_PRODUCTOS.md`, `package.json`).
* Servidor: Supabase (Postgres, Auth, Storage, funciones de borde en Deno). Hay 41 migraciones, 13 funciones de borde, 282 `create table`, 477 funciones de `api` en el ensayo alojado (R) y 41 archivos de prueba de base de datos, además de pruebas de Node y recorridos de navegador.
* Aislamiento: RLS por empresa con `tenant_id` leído del JWT mediante una función auxiliar única; cada tabla nueva lleva política y prueba de aislamiento (V `CLAUDE.md`, sección 4).
* Evidencia: libro de solo inserción por empresa y por dispositivo, hash calculado en servidor, auditoría de administración encadenada, informes con huella anclada.
* Tareas programadas: pg_cron para rondas (cada 5 minutos), pausas, gracia (cada 5 minutos), nómina, equipo, cobro, purgas de fotos.
* Cobro: Stripe con webhook firmado, `livemode` verdadero rechazado.

### 9.2 Límites de escala conocidos

| Límite | Detalle | Marca |
|---|---|---|
| Informes con tope | Pausas: 62 días y 400 personas; informe de rondas: 93 días; chat con retención | V |
| Fotos y firmas en filas de la base | Decisión D-ACT-3 y D-RON-13: mantiene la verificación pero engorda la base y obliga a cuidar el tamaño y las copias | V |
| Adjuntos del equipo en `bytea` y no en Storage | Pendiente de migrar | V |
| Planificador de cuadrantes solo en el navegador | Equipos grandes y semanas largas dependen del dispositivo del administrador | V |
| Evaluación periódica en cada empresa | `ron.mantenimiento` y `gracia.mantenimiento` recorren todas las empresas cada 5 minutos: el coste crece con el número de empresas | V (diseño), NV (efecto) |
| Límite de peticiones por dirección en enlaces públicos | Depende de la cabecera de dirección del borde de la plataforma | V |
| Servicio de ensayo alojado | Región `eu-west-1`, plan gratuito en la nota de diciembre: se pausa tras una semana sin actividad | V que lo dice, NV el plan actual |

### 9.3 Límites desconocidos

No existe prueba de carga, ni de concurrencia con muchos dispositivos sincronizando a la vez, ni medición del tamaño real de la base por empresa, ni del coste por cuenta, ni del rendimiento del libro con millones de eventos, ni de la restauración de una copia, ni de Realtime alojado (solo con un simulador propio), ni de la política de Storage contra Supabase real. Todo ello es NV y debe medirse en un piloto simulado antes de prometer capacidad.

### 9.4 Seguridad

Fuerte en diseño: RLS en cada tabla, libro inmutable, segundo factor de administrador, dispositivos registrados con revocación inmediata y borrado de datos de la aplicación, clave maestra de placas solo en servidor, claves derivadas por etiqueta, soporte autorizado y limitado, informes públicos con límite de frecuencia, tres revisiones de IA con ataques ejecutados (D-033, D-036) y revisión de seguridad de la 1.5a (D-073). Pendiente: revisión humana externa, prueba de intrusión, rotación de claves del ensayo y de la clave JWT, protección de contraseñas filtradas, Sentry sin instalar, política de divulgación de vulnerabilidades y plan de brechas con aviso en 24 horas y notificación en 72 (propuesta del catálogo).

### 9.5 Qué falta para operar con clientes reales

| Requisito | Estado | Quién |
|---|---|---|
| Sociedad, titular, cuenta bancaria y de cobro de Stripe a nombre de la sociedad | No existe | Propietario y abogado |
| Contrato de encargo y términos revisados por abogado | Borradores sin revisión | Abogado |
| SMTP y correo transaccional con SPF, DKIM y DMARC | No existe | Propietario y equipo |
| Base de pago, copias con restauración probada y plan de continuidad con un segundo custodio de claves | No | Propietario y equipo |
| Monitorización: Sentry, estado del servicio, alertas de la propia plataforma | Sentry sin instalar | Equipo |
| Soporte: horario declarado, canal, nivel de servicio solo si hay compromiso | Un fundador y sin SLA | Propietario |
| Seguros de responsabilidad civil profesional y de ciberriesgo | No hay | Propietario |
| Certificaciones y pentest | No hay; hoja de ruta propuesta | Propietario |
| Prueba en dispositivo real | Nada | Propietario (compra) y equipo |
| Cliente piloto con anexo firmado y registro paralelo | Ninguno | Propietario |
| Facturación electrónica y VeriFactu | Gestoría pendiente | Propietario |

---

## 10. Periodo de gracia de arranque (D-108)

### 10.1 Qué es, con datos del código

Fuente: `supabase/migrations/20270126000100_periodo_de_gracia.sql`, D-108 en `docs/REGISTRO_DE_DECISIONES.md`, `src/gracia/logica.ts` y el informe de estado del 19-12-2026 (V).

* Cuando el administrador (con segundo factor) o la plataforma marca una empresa como «instalada», corre una gracia de 72 horas por defecto, configurable por la plataforma de 24 horas a 30 días según la modalidad de instalación (autoservicio, guiada, completa, presencial), con histórico de solo inserción y motivo.
* El estado efectivo (`sin_iniciar`, `en_gracia`, `vencida`, `aceptada`) se calcula con el reloj del servidor en cada consulta; la tarea de pg_cron cada 5 minutos solo materializa el paso y lanza avisos a 24 h, 6 h, 1 h y al vencer.
* La puerta es un disparador BEFORE en trece tablas. Con la gracia vencida cierra: altas de personas (`core.trabajador`, `core.rol_usuario`, `altas.invitacion`), altas de dispositivos (`dispositivos.dispositivo`, `placa`, `codigo_alta`, `acceso.solicitud_dispositivo`) y cambios de configuración (`core.sede`, `core.zona`, `l1.politica_version`, `acceso.ajustes`, `acceso.politica`, `fich.geocerca_sede`).
* La salida es que el administrador confirme el acta de aceptación con segundo factor, una vez por empresa y para siempre, o que la plataforma reabra o prorrogue con motivo de 10 a 500 caracteres. Prorrogar no pasa de 30 días por delante.
* El texto del acta es un borrador que no ha leído ningún abogado.

### 10.2 ¿Es práctica?

**Sí, como mecanismo de aceptación de una instalación asistida; no, como mecanismo general de arranque.** Razones:

1. **Resuelve un problema real y tiene un diseño prudente.** En una instalación guiada o presencial OpskrOn trabaja (importa personas, configura sedes y políticas) y necesita que el cliente dé por buena la entrega. La gracia da un plazo para comprobar y una acción clara (confirmar el acta). Protege lo importante: nunca bloquea fichaje ni evidencia, no borra datos y no toca bajas ni lecturas (V, migración, reglas 1 y 2).
2. **No empieza sola.** Ni el alta pública ni el pago en Stripe la inician. Solo la inicia quien «marca la instalación». Sin esa marca el estado es `sin_iniciar` y no hay puerta. Por tanto, un cliente de autoservicio que nunca marca no conoce la puerta; la herramienta es una palanca de aceptación de instalaciones, no una regla universal de arranque (V, código del alta pública sin referencias a la gracia, y `PanelGracia`: «Al marcarla empieza el periodo de gracia de tu modalidad»).
3. **La modalidad la elige a mano quien marca**, no la contratada en Stripe; el propio D-108 lo declara como límite (V).
4. **La puerta es amplia.** Cierra también a la plataforma y a las sesiones de soporte (decisión técnica del propio D-108), así que nadie de OpskrOn puede ayudar a un cliente bloqueado salvo reabrir o prorrogar.

### 10.3 A qué se aplica y a qué no se aplica

| Se aplica | No se aplica |
|---|---|
| Altas de personas: ficha de trabajador, cuenta con rol, invitación | Fichaje y evidencia: ninguna tabla del libro lleva puerta; un evento se registra en gracia, vencida y con acta aceptada |
| Altas de dispositivos: terminal, etiqueta o placa, código de alta, solicitud de dispositivo | Bajas y ediciones de una persona, y todas las lecturas e informes |
| Cambios de configuración: sede, zona, versión de política de presencia, ajustes y política de acceso, geocerca | Ningún dato se borra por no confirmar el acta |
| Solo después del vencimiento y hasta que el administrador confirme el acta o la plataforma reabra | No es la gracia de cobro de Stripe (el estado `past_due`, que mantiene los módulos encendidos mientras Stripe reintenta el cobro, es otro mecanismo: `docs/descubrimiento/cobro_stripe.md`) |
| Empresas con la instalación marcada | No sustituye al contrato, ni al desistimiento, ni a las condiciones de servicio (el texto del acta lo dice) |
| También a la plataforma y a una sesión de soporte (decisión de D-108) | Una empresa con la gracia sin iniciar o con el acta aceptada no lo nota |

### 10.4 Ventajas

* **Cierra el ciclo de entrega:** una prueba fechada de que el cliente comprobó el arranque, con quién, cuándo, versión del texto y su huella, y un resumen de lo que había (sedes, personas, dispositivos, placas, módulos).
* **No arriesga el servicio ni la evidencia**, que es lo que el cliente de cumplimiento más teme.
* **Cuenta atrás honesta**: parte de la hora del servidor, se muestra en la hora de cada sede y no guarda nada en el navegador, de modo que un reloj mal puesto no la altera.
* **Aviso escalonado y sin duplicados** (una vez por tramo y ciclo).
* **Verificado más allá de la simulación**: es el único módulo con prueba en el servicio alojado, con una empresa creada por la ruta real de alta (V).

### 10.5 Riesgos de fricción, con ejemplos

| Riesgo | Ejemplo | Marca |
|---|---|---|
| El aviso de 24 horas no llega por correo: no hay SMTP y solo hay aviso dentro de la aplicación | Un administrador que no abre la consola en 72 horas se encuentra la puerta cerrada sin haber visto ningún aviso | V |
| Rotación de personal | Una empresa de limpieza con rotación necesita dar de alta a una persona el día 4, el viernes por la tarde. Las altas se rechazan con 403 `gracia_vencida`. El administrador puede confirmar el acta con segundo factor, pero si lo hace para salir del paso acepta un acta que quizá no ha leído; si no tiene segundo factor a mano, queda bloqueado hasta que la plataforma reabra | V |
| Pérdida del segundo factor | El administrador con el segundo factor perdido no puede confirmar el acta ni marcar nada; no hay pantalla que lo restablezca (pendiente del equipo) | V |
| Cambios de seguridad bloqueados | `acceso.politica` y `acceso.ajustes` cierran en insert, update y delete; una empresa vencida no puede endurecer su política de acceso, por ejemplo apagar un método, hasta confirmar el acta. Es un riesgo de respuesta a incidentes | V (disparadores en la migración) |
| Edición de una sede | `core.sede` cierra incluso para modificar o borrar; no se puede corregir el nombre o la zona horaria de una sede | V |
| Presión por acta | El acta funciona como una confirmación forzada para recuperar funciones ya contratadas. Es el punto que más puede interesar al abogado (consumidores y autónomos, cláusulas abusivas, aceptación viciada). El texto dice «no sustituye al contrato», pero la puerta es real | NV jurídico |
| Soporte cerrado | La plataforma y las sesiones de soporte también quedan bloqueadas; un fallo de configuración inicial no lo puede corregir OpskrOn salvo reabriendo | V |
| Sin modalidad real | La modalidad no viene del pago contratado; puede marcarse una incorrecta | V |
| Reabrir y prorrogar son manuales | Solo la plataforma (superadministrador) con motivo; sin autoservicio, un fundador es el cuello de botella | V |
| Vacío de reglas para autoservicio | Un cliente que nunca marca no tiene gracia ni acta; OpskrOn no tiene prueba de aceptación en la modalidad gratuita | V |
| Tarea sin comprobar con volumen | `gracia-mantenimiento` recorre todas las empresas cada 5 minutos | NV |

### 10.6 Recomendaciones concretas

1. **Aviso suave antes de bloquear.** Modo «solo avisar» durante un periodo corto tras el vencimiento (por ejemplo, 24 horas de cortesía en las que las altas pasan pero se anotan y se muestra una banda roja), configurable por la plataforma. Los avisos de la aplicación se complementan con correo en cuanto exista SMTP; hasta entonces, ponerlo en la pantalla de entrada del administrador y en la banda de la consola, no solo en una pantalla dedicada.
2. **Cupo de altas tras el vencimiento.** Permitir un número pequeño de altas de personas (por ejemplo, un 10 % de la plantilla o 3 personas, lo que sea mayor) y de dispositivos tras vencer, con motivo obligatorio y marca en el informe, para que una contratación urgente no obligue a firmar el acta. El cupo se registra en el histórico y no abre un ciclo nuevo.
3. **Prórroga automática autoservicio de 48 horas**, una vez por ciclo, solicitada por el administrador con segundo factor, con motivo breve, sin intervención de la plataforma. Las siguientes prórrogas siguen siendo de la plataforma.
4. **Gracia distinta por modalidad.** La duración ya es configurable por modalidad; fijar valores distintos con criterio (autoservicio no necesita puerta; guiada, 72 horas a 7 días; completa, 14 días; presencial, 30 días) y obtener la modalidad del pago contratado en Stripe, no de la elección manual.
5. **No cerrar cambios restrictivos de seguridad.** Excluir de la puerta los cambios que endurecen (apagar métodos, revocar dispositivos, bajar accesos) y mantener la puerta para los que amplían. Permitir a la plataforma y a soporte autorizado corregir una configuración errónea.
6. **Iniciar la gracia con un hecho verificable.** Que el marcado lo haga el instalador al terminar su trabajo o que la plataforma lo marque al registrar la entrega, y que el alta de autoservicio no la inicie si no hay instalación asistida.
7. **Pantalla de recuperación del segundo factor** y mensaje de bloqueo con el siguiente paso explícito (acta o solicitud de prórroga).
8. **Texto del acta con el abogado** antes del primer contrato, incluida la consecuencia de bloquear altas y cambios, y la situación de autónomos y consumidores (N91).
9. **Correo transaccional.** Sin él, la gracia no cumple su propósito de aviso.

### 10.7 Cómo medir si funciona

Definidas antes de usarla con clientes (propuesta; hoy hay cero clientes):

| Métrica | Objetivo orientativo | Qué indicaría |
|---|---|---|
| Porcentaje de empresas que confirman el acta antes del vencimiento | Más del 70 % | La gracia es útil y el aviso llega |
| Porcentaje que confirma el acta después del primer rechazo 403 | Menos del 20 % | Si es alto, la puerta actúa como presión y el aviso falla |
| Número de rechazos `gracia_vencida` por empresa y semana | Cercano a 0 | Alto indica fricción |
| Tiempo desde el primer rechazo hasta confirmar o pedir prórroga | Menos de 24 horas | Alto indica bloqueo operativo |
| Número de prórrogas y reaperturas pedidas por empresa | Menos de 1 de media | Alto indica plazo insuficiente |
| Solicitudes de soporte etiquetadas «gracia» | Pocas y decreciente | Alto indica mensaje confuso |
| Tasa de baja o de rechazo del acta con motivo | Registrar todas | Detecta si el acta es el problema |

Revisar a los 30 y 90 días de los primeros clientes de instalación asistida.

---

## 11. ¿El modelo de negocio actual es correcto?

### 11.1 Qué modelo es

* Software como servicio por trabajador activo y mes, con plan gratuito de hasta 5 trabajadores y 1 centro, tres planes de pago acumulativos (Esencial 1,49, Profesional 3,20, Completo 5,20 €, sin IVA) y mínimos de facturación de 15 y 29 €.
* Modalidades: mensual con permanencia de 6 o 12 meses; anual prepagada (10 meses por 12); trienal prepagada (27 por 36), con instalación incluida en las prepagadas.
* Complementos por empresa: API y webhooks, conector a gestoría, firma avanzada (provisionales).
* Hardware aparte: placas y tarjetas a la venta; tabletas, terminales y PDA a la venta o en alquiler con permanencia (propuesta); prepago de 60 meses a 42 de precio (propuesta).
* Servicios: instalación guiada (149 €), completa (399 €), presencial a presupuesto; piloto.
* Mercado: España y Europa, en euros, en español; producto genérico con la limpieza como primer caso.
* Origen del dinero actual: ninguno; no hay cobros reales.

### 11.2 Veredicto razonado

**Correcto en estructura, incompleto en ejecución y no listo para cobrar.** El equipo lo valora así:

**A favor (verificable).**
1. Precio por persona, público y barato frente a lo leído (Sesame 4,75 y mínimo 15 empleados, Factorial desde 5, Skello Fichaje 49 €/mes, Deputy 5 a 9 dólares; V). Ningún competidor leído da rondas, partes y evidencia verificable en el mismo plan, y los que dan módulos de campo tienen precios altos o no publicados (R, V).
2. Plan gratuito que filtra y capta a microequipos, con protecciones contra abuso (identificador fiscal único, límite global, durmientes; D-PRE-19 a D-PRE-29).
3. Hardware separado del software, como hace el mercado (Sesame no suministra tarjetas; R).
4. Escalera de planes acumulativos y matriz módulo por módulo transparente.

**En contra.**
1. **No hay coste por cuenta medido.** El precio de 1,49 € solo se sostiene con un coste de infraestructura, soporte y fotografía por trabajador que nadie ha medido (NV; `ESTADO_Y_PENDIENTES` lo declara pendiente del primer piloto). Aritmética de lista, no previsión: 100 empresas de 25 personas en Profesional facturarían 8.000 € al mes sin IVA; con Esencial, 3.725. Sin el coste real no se sabe cuántas hacen falta.
2. **Cuatro segmentos mezclados.** Limpieza, vigilancia, mantenimiento y autónomos tienen compradores, miedos y regulación distintos (la vigilancia entra en la Ley 5/2014). La web los llama a todos en la portada.
3. **El valor más defendible está en el plan más caro y más lento de verificar.** Rondas, activos, partes y rentabilidad solo están en Completo (5,20 € y permanencia de 12 meses), pero la portada vende 1,49 y «Gratis». Los lectores ajenos lo confirmaron.
4. **Escalera de prepago mal calibrada.** 36 meses con 25 % y 60 meses con 30 % no es una escalera, y el prepago de 60 meses expone al cliente a un riesgo de continuidad que OpskrOn no puede respaldar hoy (`VENTAJAS_Y_DESVENTAJAS` punto 10).
5. **Alquiler de equipos que inmoviliza caja** con un fundador sin capital (punto 7 de ese documento).
6. **Dependencia de pocos proveedores** de infraestructura y de hardware.
7. **Competidores gratuitos** (Jibble, Clockify, Connecteam hasta 10 usuarios) fijan un suelo de precio que el plan de pago más barato debe justificar con funciones y cumplimiento en España.
8. **El diferencial de evidencia no está en la decisión de compra de un comprador pequeño.** Un jefe de limpieza compra «que mi gente fiche y yo cierre el mes»; la evidencia verificable es un argumento secundario salvo en vigilancia y en clientes con auditorías.

### 11.3 Alternativas

| Alternativa | Idea | Ventaja | Riesgo | Cuándo |
|---|---|---|---|---|
| A. Mantener el modelo y apretar la ejecución | Corregir portada, correo, pruebas reales y pilotos antes de cobrar | Menor cambio; encaja con las decisiones del propietario | Retrasa ingresos | Ahora |
| B. Enfocar en un segmento | Empezar solo con vigilancia pequeña y mantenimiento, con rondas y partes como producto principal, y el fichaje como acompañante | Mensaje claro, regulación conocida, competidores con precios altos | La vigilancia exige las alertas con aviso y el dictamen de la ola 4 | Tras el piloto |
| C. Precio por sede o paquete de módulos para empresas con varios centros | Cuota base por sede más un precio reducido por persona | Más previsible para quien tiene centros fijos | Complica el mensaje; Skello cobra por establecimiento (V, unidad dudosa) | Si el piloto lo pide |
| D. Añadir un escalón intermedio para microequipos y autónomos | Plan de entre 1,5 y 15 € para quien necesita partes o rondas con una o dos personas | Evita saltar de 0 a 29 € con 12 meses | Cuesta margen | Pronto |
| E. Venta directa de hardware y servicios para grandes cuentas con contacto comercial | Oferta fuera de la web: placas, tabletas, instalaciones, formación y contratos marco, con agenda de citas | No rompe el modelo web; permite precios por proyecto | Distrae a un fundador; exige seguro y contrato | Tras el piloto |
| F. Distribución con gestorías y asesorías | Que las asesorías laborales recomienden e instalen | Canal natural en España; entra el asesor laboral como prescriptor | Requiere formato de exportación verificado y margen | A los 90 a 180 días |
| G. Cobrar el hardware por proyecto, sin alquiler propio, con renting de un tercero | El cliente financia el equipo con un tercero | Evita inmovilizar caja | Menos control del equipo y de las claves | Cuando haya pedidos |

**Recomendación del equipo (decide el propietario).** Mantener A, añadir D y preparar B con E fuera de la web como canal de ventas especiales. No ofrecer el alquiler propio ni el prepago de 60 meses hasta que existan sociedad, seguro y un pedido real.

### 11.4 Canal de contacto directo para software y hardware fuera de la oferta web

El propietario pregunta si se puede crear una opción o aviso de este tipo de negocio por contacto directo desde la web. Sí, y es coherente con la alternativa E, sin tocar el modelo web:

* Un bloque «¿Necesitas hardware, varias sedes o un contrato marco?» en precios, hardware y contacto, con tres vías: agendar una cita, escribir por WhatsApp o por correo. El número de WhatsApp y los buzones los decide el propietario.
* Buzones diferenciados en el dominio actual: `info`, `soporte` y `ventas`. No hace falta un dominio `.es` solo para el correo: el servicio es en español y un solo dominio simplifica el DNS, el proveedor y la confianza (NV: el estado actual de DNS y buzones no se comprobó). Los alias en inglés solo valen si hay oferta en inglés, que hoy no existe (FAQ: «solo en español»).
* Sustituir el envío por `mailto` por un envío real desde el servidor con correo transaccional, y conservar la solicitud como dato, no solo como mensaje del visitante. Eso exige base legal e información RGPD en el formulario (revisión del abogado).
* Una agenda de citas (enlace a un calendario) evita el correo de ida y vuelta.
* Presupuesto por proyecto para instalaciones físicas, con subcontratación por visita; el propietario ya tiene propuestas de logística (3PL, técnicos locales) que son NV hasta que haya un pedido.

---

## 12. Hoja de ruta «si vamos bien»: 30, 90 y 180 días

Propuesta del equipo. El propietario decide calendario, gasto y compra de hardware. El criterio «si vamos bien» se define por criterios medibles, no por fechas: si no se cumplen, no se avanza al siguiente tramo.

### 12.1 Primeros 30 días: poder hablar con una persona y poder contestar

| Entregable | Criterio de avance medible | Riesgo |
|---|---|---|
| Titular provisional y calendario de sociedad con el abogado; `entidad.json` rellenado; página del contrato de encargo publicada | Artículo 10 LSSI cubierto; el alta ya no enlaza una página inexistente | Dependencia del abogado |
| Correo transaccional y buzones; formulario con envío real; botón de WhatsApp y agenda | Un visitante de prueba recibe respuesta en menos de 1 día hábil en el 100 % de 10 solicitudes de prueba | SPF, DKIM y DMARC mal configurados |
| Portada reescrita con tabla de estado, ejemplos de precio y FAQ corregida | Nueva prueba con cuatro lectores ajenos: al menos tres «sí encontré lo que buscaba» o «parcial leve» | Cambios de tono sin cambiar el producto |
| Base de pago, copias diarias y una restauración ensayada | Restauración completa con comprobación del libro en menos de 4 horas | Gasto no aprobado |
| Rotación de claves y protección de contraseñas | Lista de comprobación cerrada | Olvidar claves en scripts |
| Alertas de vigilancia: confirmar la tarea en alojado y entregar por correo | Una ronda no iniciada de prueba genera correo en menos de 10 minutos con la consola cerrada | Depende de SMTP |
| Gracia: aviso por correo, aviso suave y recuperación del segundo factor | Ninguna empresa de prueba queda bloqueada sin haber recibido un aviso | Alcance |

### 12.2 Días 31 a 90: probar de verdad y entrar con un piloto

| Entregable | Criterio de avance medible | Riesgo |
|---|---|---|
| Compra de un lote pequeño de hardware (decide el propietario) y prueba en Android de varias marcas, iPhone, lector y placas | 20 fichajes NFC reales por modelo con contador, sin falsos rechazos; informe con lo que falla | Resultado negativo con iPhone y NFC |
| Primeros pasos de la app en tiendas (cuentas a decisión del propietario) | Aplicación nativa arrancada en cinco teléfonos reales | Plazos de revisión |
| Piloto con una o dos empresas reales de servicios de campo, con anexo, registro paralelo y consentimiento | Cuatro semanas de uso con fichajes diarios; incidencias críticas resueltas en menos de 2 días; porcentaje de personas que ficha sin ayuda por encima del 90 % | Un fundador atendiendo soporte |
| Dictamen del abogado en la ola 1 y calendario de la ola 2 | Respuestas a las preguntas de mayor consecuencia (N67, N68, N73, N74 a N77, N89 a N91, N98, N99) | Plazos externos |
| Coste real por cuenta medido en el piloto | Hoja de economía unitaria con coste por trabajador y mes | Piloto pequeño |
| Corrección guiada y regla de una persona, sujeta al dictamen laboral | Una empresa de una persona corrige un fichaje sin ayuda | Dictamen negativo |
| Seguro de responsabilidad civil y ciberriesgo | Póliza vigente | Prima no conocida (NV) |
| Escalón intermedio de precio y revisión de la escalera de prepago | Decisión tomada y publicada | Mensaje de precios |

### 12.3 Días 91 a 180: abrir al público con garantías

| Entregable | Criterio de avance medible | Riesgo |
|---|---|---|
| Sociedad constituida, Stripe a nombre de la sociedad y primer cobro real con el cliente piloto | Primera factura emitida y pagada con VeriFactu resuelto con la gestoría | Calendario de la gestoría |
| Alta pública abierta con correo verificado | Cien altas de prueba con tasa de finalización superior al 60 % | Abuso del plan gratuito |
| Certificaciones de coste bajo: página de confianza, cuestionario prerrellenado, pentest externo | Informe de pentest sin hallazgos críticos abiertos | Hallazgos graves |
| Integración de nómina verificada con una gestoría | Importación real de a3innuva o Sage con un fichero de prueba de la gestoría | Formatos propietarios |
| Primer caso de cliente citable con consentimiento | Un testimonio publicado | El cliente no acepta |
| Decisión sobre alquiler, prepago de 60 meses, nivel de grupo y segundo país con datos del piloto | Decisión escrita del propietario con cifras | Precipitarse |
| Estado del servicio, Sentry y notificaciones push | Panel público con histórico | Alcance |

### 12.4 Criterios de «si vamos bien» globales

1. Al menos un cliente real pagando y satisfecho en la modalidad de pago.
2. Prueba en dispositivos reales sin fallos críticos.
3. Respuesta del abogado a la ola 1 y calendario de la ola 2.
4. Coste por cuenta medido y margen positivo en el plan Esencial y Profesional.
5. Alertas de vigilancia entregadas fuera de la consola.
6. Una segunda prueba con lectores ajenos con veredicto «sí» o «parcial leve» en al menos tres de cuatro.

### 12.5 Riesgos transversales

* Un solo fundador: continuidad, guardia, claves (procedimiento sellado con un segundo custodio; contrato de apoyo técnico externo por horas).
* Nombre y marca con la raíz KRON (dictamen de anterioridades antes de grabar dominios en placas).
* Dictamen laboral que invalide la geocerca «exigir» o el fichaje asistido.
* Frontera con la Ley 5/2014 si se vende «alarma» sin querer.
* Dependencia de Supabase, Vercel, Stripe y de un proveedor de modelo de lenguaje.
* Comparativa pública con nombres de competidores (publicidad comparativa, N96): mantener fecha y fuente visibles y revisar si no se actualiza.

---

## Anexo A. Lo que quedó NV

* Páginas no leídas: Homebase (503), TrackTik y Trackforce (403), Kenjo y Personio (404 y 429); Kelio y Zucchetti solo por resultados de buscador y sin precios; «Tempos» no identificado.
* Factorial: ISO 27001 y VERIFACTU inferidos de nombres de archivo de imagen.
* Skello: unidad de precio de los planes no indicada.
* Jibble: precios de pago contradictorios entre fuentes.
* Coste por cuenta, coste de seguros, prima, coste de certificaciones y margen real: ninguno medido.
* Plan actual del servicio alojado, estado de copias y restauración, tarea de rondas en el alojado y comportamiento con volumen.
* Fichaje con placa NFC y lectura en teléfonos reales; función de borde bajo Deno; iPhone y navegadores distintos de Chromium.
* Valor probatorio y marco laboral: consulta del abogado.
* Estado actual del DNS y de los buzones del dominio.
* Percepciones de supervisor, operario, asesor laboral, inspector y comprador de gran cuenta: hipótesis del equipo, sin entrevistas.
* Las cifras de pruebas (723, 6.794, 109) son las declaradas por los informes del equipo; este análisis no ejecutó las suites.
* Las capturas del sitio y el contenido de la web publicada pueden diferir del contenido de la rama de trabajo; el último commit publicado según el informe a gerencia es `4fddefb`.

## Anexo B. Fuentes externas consultadas el 19-12-2026

* Sesame HR, precios: https://www.sesamehr.es/precios/ (V)
* Factorial, precios: https://factorial.es/plan-de-precios (V parcial)
* Skello, planes: https://www.skello.io/es/planes (V)
* Deputy, precios: https://www.deputy.com/pricing (V)
* Connecteam, precios: https://www.connecteam.com/pricing/ (V)
* Jibble, planes: https://www.jibble.io/upgrade-plans (V para plan gratuito y funciones)
* Clockify, precios: https://clockify.me/pricing (V)
* Tanda, precios: https://www.tanda.com/pricing (V)
* ServiceTitan, precios: https://www.servicetitan.com/pricing (V)
* Fieldwire, precios: https://www.fieldwire.com/pricing/ (V)
* TrackTik y Trackforce, guard tour: resultados de buscador de las páginas de producto de https://www.trackforce.com y https://www.tracktik.com (R)
* Kenjo, Personio, Woffu y Kelio: resultados de buscador y comparadores de terceros (R)
* Zucchetti España: https://www.zucchetti.es (R, resultados de buscador)

## Anexo C. Documentos internos citados

`docs/INFORME_A_GERENCIA_19-12-2026.md`, `docs/ESTADO_REAL_19-12-2026.md`, `docs/ESTADO_Y_PENDIENTES.md`, `docs/APRENDIZAJES.md`, `docs/ALCANCE_COMPLETO.md`, `docs/REGISTRO_DE_DECISIONES.md`, `docs/abogado/PAQUETE_PARA_EL_ABOGADO.md`, `docs/abogado/CAPACIDADES_A_REVISAR.md`, `docs/negocio/VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, `docs/negocio/CATALOGO_DE_PRODUCTOS.md`, `docs/negocio/MODELO_HARDWARE_Y_LICENCIAS.md`, `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`, `docs/negocio/PRUEBA_DE_USUARIO_AJENO_19-12-2026.md`, `docs/estado/*.md`, `docs/descubrimiento/R_alcance_funcional_para_superar_a_skello.md`, `docs/descubrimiento/cobro_stripe.md`, `supabase/migrations/20270126000100_periodo_de_gracia.sql`, `supabase/migrations/20270102000100_rondas_mantenimiento_y_alertas.sql`, `sitio/src/datos/precios.json`, `sitio/messages/es.json`, `sitio/src/datos/paginas/*`.
