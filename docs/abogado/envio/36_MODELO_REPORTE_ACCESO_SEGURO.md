# Modelo de reporte de presencia y acceso seguro de OpskrOn

Estado: borrador de investigación, 20 de noviembre de 2026. Sintetiza el trabajo de once agentes de investigación de solo lectura y una pasada de verificación posterior. No es asesoramiento jurídico. Nada de lo descrito aquí está implementado todavía.

## 0. Cómo leer este documento

Cada afirmación lleva una de tres etiquetas de confianza:

* **[V]** verificada en esta sesión con una fuente consultada.
* **[R]** reportada por un agente con fuente citada, sin reverificar.
* **[NV]** no verificada: conocimiento general o inferencia que debe contrastarse antes de decidir.

### Resultado de la verificación

| Punto | Resultado |
|---|---|
| La Audiencia Nacional anuló la guía de la AEPD sobre biometría en el control de presencia | **[R]** Sí, según fuentes secundarias (la marca baja de V a R porque el texto de la sentencia no se leyó). Sentencia de 30 de junio de 2026 (recurso 84/2024), Sección Primera de lo Contencioso Administrativo, a instancia de la Asociación Española de Empresas de Seguridad. Anula la guía por razones formales, porque fijaba criterios obligatorios sin seguir el procedimiento de elaboración de normas. No valora el fondo. Los principios del RGPD siguen vigentes. Un informe daba la fecha del 22 de julio, que es errónea. Cuatrecasas e Iberley coinciden. Algunos medios afirman que "el fichaje biométrico vuelve a estar permitido", lectura más amplia que el fallo. No consta si la AEPD ha recurrido. La guía de noviembre de 2023 se cita con la redacción de su lectura directa (informe E del panorama competitivo, 24 de noviembre de 2026): exige justificar el uso de biometría, es decir, por qué no bastan tarjetas, claves o proximidad, y no admite el consentimiento como base. |
| Real decreto del registro horario digital | **[R]** y **[NV]** el estado. Sin confirmación de publicación en el BOE. El Consejo de Estado emitió un dictamen crítico el 23 de marzo de 2026, el Ministerio de Trabajo declaró a principios de octubre que esperaba llevarlo al Consejo de Ministros ese mes y las fuentes más recientes, hasta el 21 de octubre de 2026, no confirman su aprobación (informe A del panorama competitivo, 24 de noviembre de 2026). La aprobación y la fecha siguen sin verificar y falta leer el BOE y La Moncloa. Una sola fuente secundaria añade que el borrador haría que solo el trabajador registre con su identificación digital **[R, fuente única]**, lo que afectaría al fichaje asistido y al puente de cuadrilla (modelo G) y debe revisar un laboralista. |
| Web NFC en navegadores | **[R]** Solo Chrome en Android (y Samsung Internet desde la versión 15). Safari en iOS no lo soporta y WebKit mantiene posición contraria. La marca baja de V a R: el informe de hardware no lo verificó en su sesión y caniuse y MDN dan versiones distintas de Chrome. Se mantiene en R hasta releer ambas. La limitación del iPhone es del cliente web: un contenedor nativo la resuelve, y COREDINATE declara NFC en iOS con aplicación nativa **[V]**. |
| Brasil, REP P | **[V parcial]** Sistema por programa, que puede ser aplicación móvil, con registro del software en el INPI sin autorización previa del Ministerio. Los requisitos están en el Anexo IX de la Portaria 671/2021. Los detalles de firma (CAdES, certificado ICP Brasil) no los reverifiqué. |
| Chile, Resolución Exenta 38 | **[V parcial]** Exigible desde el 9 de mayo de 2024. La Dirección del Trabajo no certifica: autoriza sistemas certificados antes por un tercero independiente. Hay indicios de que el hash se usa como evidencia de integridad, pero no pude confirmar el requisito técnico exacto. Corrijo así mi mensaje anterior, que hablaba de autorización previa a secas. |

Quedan sin verificar los textos primarios del artículo 34.9 del Estatuto de los Trabajadores, los artículos 87 a 91 de la LOPDGDD, el Reglamento eIDAS consolidado, las sentencias citadas sobre geolocalización y la multa de 200.000 euros a un uso de móviles personales. Varios agentes trabajaron de memoria (identidad y amenazas) o con la búsqueda sin saldo (académico y sectorial), por lo que cuentan como [NV] salvo indicación.

## 1. Principios de diseño

1. **Evidencia, no prueba.** Ningún mecanismo prueba por sí solo que una persona concreta estuvo en un lugar a una hora. Cada capa encarece el fraude y deja rastro. El producto habla de "evidencia de presencia con un nivel de garantía" y muestra los motivos, nunca "prueba absoluta".
2. **Tres preguntas distintas.** Quién ficha, dónde y cuándo, y con qué dispositivo. Casi todos los mecanismos responden a una sola, así que los niveles combinan factores de categorías distintas.
3. **Hora y lugar son evidencias separadas.** Se registran por separado y ninguna se da por buena sin contraste.
4. **El ledger prueba integridad, no autenticidad.** La cadena SHA 256 demuestra que un dispositivo registrado emitió un evento en ese orden y que nadie lo alteró después. No demuestra quién lo sostenía ni dónde estaba.
5. **Registrar y marcar antes que bloquear.** Un bloqueo castiga el registro honesto (llegar pronto, suplencias, cuadrante desactualizado). Las anomalías bajan la confianza y abren revisión humana.
6. **Corregir añadiendo.** Una corrección es un evento nuevo con autor y motivo. Nada se edita ni se borra.
7. **Funcionar sin red.** La corroboración llega después y sube el nivel del evento. Su ausencia no lo anula.
8. **Mínimo de datos.** Posición solo en el instante del fichaje, sin seguimiento continuo. Biometría desactivada por defecto. De las fuentes externas se guarda hora, sitio y un identificador pseudonimizado.
9. **Configurable por tenant y por zona.** Cada cliente elige el nivel mínimo, los factores activos y los plazos de conservación.

## 2. Catálogo de mecanismos

Plataforma: PWA significa que funciona desde el navegador instalado. Nativo exige app o contenedor.

### 2.1 Quién ficha

| Mecanismo | Qué prueba | Seguridad | Plataforma | Coste orientativo | Encaje |
|---|---|---|---|---|---|
| Passkey WebAuthn con verificación de usuario | Persona y dispositivo (según sincronización) | Alta | PWA en Android e iOS | Cero con el móvil, 25 a 55 euros por llave física | **Mejor factor de persona en PWA** [R] |
| Clave asimétrica no exportable por dispositivo (WebCrypto o Keystore) | Dispositivo, no persona | Alta para dispositivo | PWA con límites (clave en el perfil del navegador, sin atestación) | Cero | Base de la firma de eventos |
| PIN o código | Conocimiento, compartible | Baja a media | PWA | Cero | Respaldo, nunca único |
| Tarjeta DESFire EV3 personal | Posesión de una clave diversificada | Alta con gestión de claves | Nativo en Android; iOS limitado | 1 a 4 euros por tarjeta, lector 80 a 300 | Kioscos y PDA |
| NTAG 424 DNA en tarjeta personal | Posesión, con contador y MAC de la etiqueta (CMAC) | Media a alta | Web NFC solo en Android | 0,5 a 1,5 euros | Como tarjeta, combinar con PIN |
| Credencial móvil (wallets, Aliro) | Posesión en elemento seguro | Alta | Solo nativo, hardware especializado | Licencias y lectores | Medio plazo, clientes grandes |
| Teléfono verificado por SMS | Línea telefónica | Baja a media (SIM swap) | PWA, necesita red | 0,03 a 0,10 euros por SMS | Solo alta inicial y recuperación |
| Huella, rostro, palma, iris | Persona | Variable | Terminal o móvil | Variable | **Desactivado por defecto**, ver sección 8 |
| RFID 125 kHz, MIFARE Classic | Nada fiable (clonables) | Nula o muy baja | Lector externo | Bajo | **Descartar** salvo compatibilidad heredada |

Observación de diseño: el Blueprint habla de HMAC ligado a hardware. Una clave simétrica no puede estar ligada a hardware en un navegador y obliga al servidor a guardar el secreto. Se recomienda una firma asimétrica por dispositivo (ECDSA P 256), con el servidor guardando solo la clave pública y una tabla de claves con tipo, de modo que pueda evolucionar a WebAuthn o a claves de hardware. Pendiente de tu aprobación.

### 2.2 Dónde y cuándo

| Mecanismo | Qué prueba | Cómo se ataca | Plataforma | Coste | Encaje |
|---|---|---|---|---|---|
| QR fijo impreso | Casi nada | Foto, reenvío | PWA | Cero | Solo G1, con riesgo declarado |
| GPS y geocerca | Que el móvil cree estar en un radio | Ubicación simulada, emuladores | PWA parcial: primer plano, sin indicador de simulación | Cero | Indicio, nunca prueba |
| IP pública del centro | Conexión desde la red del centro | VPN, datos móviles | PWA, el servidor la ve | Cero | Señal blanda |
| Nombre de red y BSSID | Asociación a la infraestructura | Punto de acceso clonado | **No accesible en PWA** | n/d | No construible en PWA |
| QR rotativo en pantalla (TOTP) | Que se vio la pantalla hace segundos | Reenvío en vivo | PWA en ambos lados | Una tablet por centro | **G3** |
| Placa NFC NTAG 424 DNA con SDM | Contacto físico con una etiqueta fija, con contador y MAC de la etiqueta (CMAC) | Etiqueta arrancada y recolocada, relé NFC en vivo | Web NFC solo Android; iOS nativo | 0,5 a 2 euros por etiqueta | **G4** |
| Ancla local que co firma por la LAN | Alcance a un nodo del centro | Túnel a la LAN, robo del nodo | PWA si hay HTTPS local válido | 50 a 150 euros por centro | **G5**, funciona offline |
| Balizas Bluetooth con identificador rotativo | Cercanía de metros | Reenvío en vivo | Nativo (sin Web Bluetooth en iOS) | 10 a 30 euros | Medio plazo |
| Channel Sounding, UWB, Wi Fi RTT | Distancia medida | Adelanto de señal (UWB) | Nativo y hardware reciente | Variable | Medio plazo o hardware especializado |
| GNSS autenticado (Galileo OSNMA) | Posición satelital auténtica | n/d | Nativo con chipset compatible | Variable | Largo plazo |
| Desafío aleatorio de reconfirmación | Presencia continua | Cómplice, reenvío | PWA parcial (push débil en iOS) | Bajo | Opcional desde G2, pocos por turno |
| Código del día tecleado | Conocimiento compartible | Se comparte por mensaje | PWA | Cero | Solo alternativa sin cámara ni NFC |
| Ultrasonido, huella de entorno | Coincidencia acústica o radioeléctrica | Medio común, emulación | PWA limitado | Bajo | Descartado como principal [R] |

### 2.3 Tiempo

| Mecanismo | Qué aporta | Límite |
|---|---|---|
| Hora del servidor al recibir | Cota superior fiable | No es la hora de captura offline |
| Contador monótono del dispositivo más identificador de arranque | Mide intervalos aunque cambien el reloj | En PWA no sobrevive a un reinicio sin red [R] |
| Ancla de tiempo firmada por el servidor | Estima la hora de eventos offline posteriores | Se rompe si el terminal reinicia sin red |
| Sello de tiempo externo del lote (RFC 3161 o cualificado eIDAS) | Prueba que el registro existía antes de esa hora | No prueba la hora de cada fichaje offline |
| Hora autenticada por NTS | Fuente de hora fiable | No aplicable en PWA, solo nativo [NV] |

### 2.4 Corroboración independiente del móvil

| Fuente | Qué corrobora | Integración | Riesgo legal |
|---|---|---|---|
| Desarmado de alarma con código personal | Persona en el sitio a una hora | Eventos SIA DC 09 vía central receptora, cobertura por fabricante sin verificar [R] | Medio bajo, informar y minimizar |
| Armario de llaves inteligente | Persona retiró o devolvió una llave | API REST del fabricante, webhooks sin confirmar [R] | Medio bajo |
| Control de acceso y tornos del cliente | Una credencial entró o salió | Exportación o API, varía [NV] | Medio, mayor con biometría |
| Sensores de limpieza (contadores, dispensadores) | Que se limpió, no quién | API sin confirmar [R] | Bajo |
| Telemática de vehículos y maquinaria | Un vehículo o máquina estuvo en el sitio | API del proveedor [NV] | Alto: geolocalización laboral |
| Fotos antes y después con firma de procedencia (C2PA) | Archivo, hora y dispositivo genuinos | App nativa o SDK, no PWA [R] | Medio, pueden captar personas |
| Vídeo del cliente | Presencia visual | Solo referencia de marca de tiempo | Alto |

### 2.5 Modelos iniciados por el sistema (notificación push)

El sistema envía un aviso al móvil del trabajador para pedirle una reconfirmación aleatoria, una confirmación de vuelta o para avisar de una salida no confirmada, y el trabajador responde con un gesto de presencia (tocar NFC, escanear QR). Estado de la verificación **[V parcial]**:

* En Android funciona con Web Push en Chrome.
* En iPhone solo funciona si la PWA está instalada en la pantalla de inicio (desde iOS 16.4), no admite imágenes ni botones de acción y hay reportes anecdóticos de caducidad de tokens. Una fuente habla de una excepción para la UE que no pude confirmar.
* Sin red el aviso no llega. El desafío debe programarse también de forma local y sellarse al sincronizar.
* Decisión: opcional desde G2 y nunca crítico. Ningún nivel de garantía depende de que llegue una notificación.

### 2.6 Terminal fijo con tarjeta personal (Modelo 2 del Blueprint)

Un terminal Android con NFC e internet, fijado en el acceso del centro, y una tarjeta personal por trabajador. El lugar lo aporta el propio terminal, que es propiedad de la empresa y está instalado físicamente, y la persona la aporta la tarjeta. No hace falta ningún servidor en el local: el terminal habla con la nube por wifi o por SIM y guarda los toques en una cola cifrada cuando no hay red. Además elimina la dependencia del móvil personal del trabajador.

* **Hardware:** tablet Android con NFC o PDA rugerizada en Modo Kiosco, con soporte antimanipulación, alimentación continua y conectividad.
* **Software:** aplicación nativa de OpskrOn en modo de tarea bloqueada, con clave asimétrica propia del terminal registrada en el servidor.
* **Tarjeta:** NTAG 424 DNA con validación en el servidor (las claves no están en el terminal, y un toque sin red queda pendiente de validar), o DESFire EV3 con módulo seguro en el terminal si se necesita validar al instante sin red.
* **Punto débil:** la tarjeta se puede prestar. Se mitiga con PIN en el terminal, reglas de anomalía y, si el cliente lo decide, otro factor.
* **Coste orientativo [NV]:** terminal de 100 a 450 euros según sea tablet o PDA, soporte de 20 a 60 euros, SIM de 5 a 10 euros al mes, tarjetas de 1 a 4 euros.
* **Nivel de garantía:** G4, o G5 si se añade corroboración independiente y sellado externo.

Equivalencia con el modelo de teléfono más placa: en uno va fijo el lugar y el trabajador lleva el dispositivo, en el otro va fijo el dispositivo y el trabajador lleva la tarjeta. El terminal es mejor donde hay un acceso fijo y plantilla estable. El teléfono con placa es más barato donde hay muchos centros pequeños con pocos trabajadores.

### 2.7 Modelo prioritario: móvil del trabajador con placa NFC en cada centro

Prioridad actual del proyecto: una empresa de limpieza con muchos centros pequeños, pocos trabajadores por centro y trabajadores que se desplazan entre centros.

* **Flujo:** el trabajador llega, toca la placa de entrada con su móvil y la aplicación abre las tareas de ese centro. Al terminar toca la placa de salida. Entrada y salida se emparejan, y una entrada sin salida genera alerta.
* **Offline:** el toque se lee sin red. La aplicación guarda el mensaje de la etiqueta (contador y MAC de la etiqueta, un CMAC simétrico sin no repudio) junto con su propia firma de dispositivo, y el servidor valida el MAC de la etiqueta y el contador al sincronizar.
* **Instalación por centro:** una o dos etiquetas colocadas dentro del local, no visibles desde fuera, con variante antimanipulación y cubierta transparente. La variante no se encontró a la venta en ShopNFC ni en rfid.it **[V]**; Identiv la declara en una ficha de abril de 2026 y Tageos ofrece sellos antimanipulación con un chip sin contrastar con SUN, sin distribución europea ni stock confirmados **[R]**, y falta pedir presupuesto. Una etiqueta por zona si hay rondas. Coste de material de etiquetas por centro de 2,4 a 3,2 euros sin IVA según la gama, con tres etiquetas (entrada, salida y repuesto) en el tramo de 100 unidades **[V]**, con precios de ShopNFC y rfid.it leídos el 2026-11-21 (ver `docs/paquetes/modelo_c`). Soportes y cubiertas no tienen precio **[NV]**.
* **Alta masiva:** lector USB y un guion propio de OpskrOn que configura las etiquetas por lotes, asocia cada identificador de etiqueta a su centro y zona en la base de datos, y deja etiquetas de repuesto y un procedimiento de sustitución.
* **Plataforma:** el NFC web solo funciona en Chrome para Android **[R]**. En iPhone, el toque abre el navegador con la dirección de la etiqueta y no la PWA instalada, con almacenamiento separado, y la clave del dispositivo no queda ligada al hardware. Es un nivel inferior **[NV]**. NXP solo garantiza el mecanismo SUN en Android sin aplicación y en iOS 11 con una aplicación **[V]** (hoja técnica NT4H2421Gx, p.1). Es una limitación del cliente web y no del chip. Opciones: móvil Android de empresa para quien no tenga Android, o contenedor nativo más adelante.
* **Móvil personal:** la jurisprudencia citada por un agente **[R]** desaconseja obligar al trabajador a usar su móvil personal. Debe haber alternativa: móvil de empresa, o fichar con el móvil de un supervisor o un terminal compartido en los centros mayores.
* **Amenaza residual conocida:** un trabajador en el centro toca la placa y envía el mensaje a un compañero que lo presenta desde otro sitio. Una PWA no puede autenticarse con la etiqueta de forma completa. Se mitiga con la geocerca reciente al enviar, la calidad del tiempo, la comparación del dispositivo que envía con el que leyó, y las reglas de anomalía. No se elimina.
* **Desplazamientos entre centros:** el tiempo entre centros puede contar como jornada según el caso. Debe ser configurable por tenant, sin seguimiento continuo de posición **[NV]**.
* **Nivel de garantía:** G4 en Android, inferior en iPhone.

## 3. Escalera de niveles de garantía de presencia

Se denominan G1 a G5 para no confundirlos con los niveles comerciales del Blueprint (Nivel 1 Liviano, Nivel 2 Industrial, Nivel 3 Crítico). Correspondencia aproximada: Nivel 1 abarca G1 a G3, Nivel 2 abarca G3 y G4, Nivel 3 abarca G4 y G5.

| Nivel | Composición | Cubre en gran medida | Deja abierto |
|---|---|---|---|
| **G1** | QR fijo, geocerca puntual, firma del dispositivo, hora del servidor | Integridad posterior, repetición simple, edición de eventos | Compartir o fotografiar el QR, GPS falso, préstamo del móvil |
| **G2** | G1 más reglas de anomalía, puntuación de confianza, cuadrante como contexto, reconfirmaciones opcionales, cola de revisión | Fraude casual por detección | Todo lo que exige presencia física |
| **G3** | QR rotativo en pantalla del centro con ventana corta, más firma y geocerca | QR fotografiado o compartido | Reenvío en vivo, préstamo del móvil |
| **G4** | Placa NFC NTAG 424 DNA con SDM, con variante antimanipulación (la variante depende de un presupuesto pendiente a Identiv y Tageos, sección 2.7), más firma de dispositivo | Clonado, repetición y fichar desde casa | Relé en vivo, préstamo del móvil, etiqueta recolocada |
| **G5** | G4 más ancla local que co firma, corroboración independiente, terminales gestionados con atestación y sello externo | Reenvío, GPS falso, emulador y root (en nativo), manipulación del proveedor | Cesión voluntaria de credenciales y colusión humana |

Persisten hasta G5 tres amenazas que la criptografía no resuelve: el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es detección, auditoría y separación de funciones. Recomendación de producto: ofrecer G2 como estándar, y G3 o G4 como "reforzado", con el nivel mínimo configurable por zona. Para el registro de jornada se recomienda exigir al menos G3 donde sea viable.

## 4. Modelo de datos del evento de presencia

Cada evento es una fila de solo inserción en el ledger, con estos grupos de campos:

* **Identidad del evento:** `event_id` generado por el cliente (clave de idempotencia), `tenant_id`, `device_id`, `user_id`, `zone_id`, `event_type` (entrada, salida, ronda, desafío, pase de lista, corrección), `schema_version`.
* **Tiempo:** `t_wall` (reloj del dispositivo), `t_mono` (contador monótono), `boot_id`, `time_anchor_id`, `t_received` (servidor), `time_quality` (anclada, no anclada, sospechosa). El servidor nunca corrige el dato original.
* **Lugar:** posición con precisión y edad del fix, resultado de la geocerca, IP de recepción como indicio. Solo en el instante del evento.
* **Anclaje:** `anchor_type` (qr fijo, qr rotativo, nfc, ancla local, ninguno) y `anchor_proof` (token con su ventana, contador y MAC de la etiqueta (CMAC), o co firma del nodo).
* **Señales externas:** lista versionada de corroboraciones, cada una con fuente, hora y estado.
* **Confianza:** `g_level` alcanzado, `trust_score`, `trust_reasons` legibles y versión de las reglas, para poder recalcular.
* **Integridad:** firma del dispositivo, hash anterior de la cadena del dispositivo, hash global calculado en el servidor, `hash_alg`.
* **Correcciones:** referencia al evento corregido, autor y motivo.

Cadena por dispositivo firmada en el cliente, más cadena global en el servidor que referencia la cabeza de cada una. Sobre la cadena global, árbol de Merkle por lote y sello externo periódico: una autoridad de sellado RFC 3161 estándar para todos los tenants y, como opción de pago, sello cualificado eIDAS. Esto resuelve la decisión abierta sobre el orden de la cadena con eventos offline.

## 5. Modelo de tiempo offline

1. Con red, el cliente pide al servidor un ancla firmada con hora y nonce, y guarda su contador monótono en ese instante.
2. La hora estimada de un evento offline es la hora del ancla más el intervalo monótono transcurrido. Si cambia el identificador de arranque sin red, el evento queda `no anclada`.
3. Si el reloj de pared avanza distinto del monótono entre dos eventos, o es anterior al último evento sincronizado, se marca `sospechosa`.
4. Cada tenant define una antigüedad máxima aceptada. Superada, el evento va a cuarentena en lugar de aceptarse en silencio.
5. En los informes se muestra siempre la calidad del tiempo.

## 6. Puntuación de confianza

Índice ordinal de 0 a 100 mostrado en tres bandas con motivos. No es una probabilidad calibrada y sus pesos deben ajustarse en un piloto. Una puntuación baja abre revisión y nunca declara fraude por sí sola.

* **Penalizaciones altas:** salto de ubicación imposible, hueco en el contador, desfase de reloj grande sin explicación, firma que no coincide con el dispositivo registrado, atestación fallida.
* **Penalizaciones medias:** precisión GPS idéntica entre fichajes, fuera de geocerca por poco, fuera de la franja del cuadrante, reconfirmación no respondida, mucha demora entre captura y sincronización.
* **Penalizaciones bajas:** cambio de red, primer uso de un dispositivo.
* **Bonificaciones:** QR rotativo válido, MAC de la etiqueta (CMAC) válido con contador correcto, co firma del ancla local, corroboración externa, coincidencia con la tarea de la orden.

Anomalías que generan alerta: salto de ubicación imposible, dos entradas sin salida, un mismo dispositivo con varios trabajadores en minutos, desfase de reloj sistemático, hueco o retroceso del contador, muchos fichajes desde coordenadas idénticas, un supervisor que concentra correcciones de las mismas personas, altas o pases fuera de horario, dispositivo sin eventos en un turno planificado.

Nota de la versión 0.4 sobre el contador. Un hueco hacia delante en el contador es normal, porque cualquier lectura sin autenticar suma, también la de terceros (hoja técnica NT4H2421Gx, p.34 y 35). Lo anómalo es un contador ya visto o recibido fuera de orden sin justificación temporal. La redacción anterior se mantiene sin cambios. La gradación de la penalización es una decisión abierta para el propietario: la alternativa es aplicar la penalización alta solo al contador ya visto o fuera de orden sin justificación y tratar el hueco hacia delante como dato informativo. La regla de aceptación de contadores fuera de orden es una excepción deliberada al mínimo de NXP (rechazar los contadores ya vistos o recibidos fuera de orden, p.34) y se describe en el plan de pruebas del modelo C, sección 5.1.

### Sobre las reglas propuestas por el usuario

* **Franja según el cuadrante:** no bloquear. Registrar y marcar "fuera de franja". El bloqueo solo en pases temporales de ventana fija.
* **Confirmación de salida o de vuelta:** como aviso. Si no hay red, cierre automático al acabar el cuadrante con estado "salida no confirmada", visible y corregible con motivo.
* **Reconfirmación aleatoria:** pocas por turno, con ventana de varios minutos, configurables por tenant, desde G2. No responder resta poco.
* **Código del día:** solo como alternativa sin cámara ni NFC, puntuada a la baja.

Frases de presentación sugeridas: "Evidencia de presencia con nivel de confianza alto, basada en: [señales]." "El registro es íntegro: no consta alteración posterior." "Limitación: la identidad de quien portaba el dispositivo no se verifica biométricamente."

## 7. Amenazas por nivel

C cubre en gran medida, P parcial o solo detecta, A abierta. Estimaciones de un agente, sin datos medidos [NV].

| Amenaza | G1 | G2 | G3 | G4 | G5 |
|---|---|---|---|---|---|
| Fichaje por compañero | A | P | P | P | P |
| QR compartido o fotografiado | A | A | C | C | C |
| GPS simulado | A | P | P | P | C |
| Manipulación del reloj | A | P | P | P | C |
| Préstamo del dispositivo | A | P | P | P | P |
| Clonación de dispositivo o sesión | P | P | P | P | C |
| Emulador o root | A | A | A | A | C (nativo) |
| Repetición de mensajes | C | C | C | C | C |
| Reenvío en vivo | A | A | P | P | C |
| Colusión con supervisor | A | P | P | P | P |
| Manipulación por el administrador del cliente | C | C | C | C | C |
| Manipulación por alguien interno de OpskrOn | A | A | A | A | C |
| Borrado de eventos | P | P | P | P | C |
| Fraude en el alta de trabajadores | A | P | P | P | P |

Una PWA no detecta root, emuladores ni ubicación simulada, y no tiene atestación de aplicación. Eso solo se cubre con app nativa o contenedor, y vuelve a la decisión abierta de PWA pura frente a contenedor.

## 8. Marco legal

### España y UE [R salvo indicación]

* **Registro de jornada:** obligatorio, con el horario de inicio y fin de cada persona, conservado cuatro años a disposición de los trabajadores, su representación y la Inspección. Debe ser fiable y no manipulable. El tribunal europeo exige un sistema "objetivo, fiable y accesible". Un proyecto de real decreto de registro digital sigue sin confirmarse: dictamen crítico del Consejo de Estado el 23 de marzo de 2026 y fuentes hasta el 21 de octubre de 2026 sin aprobación **[R]**, con la aprobación y la fecha **[NV]**.
* **Geolocalización:** el artículo 90 de la LOPDGDD exige informar de forma previa, expresa y clara a trabajadores y representantes. El Tribunal Supremo anuló en 2021 un sistema que obligaba a usar el móvil personal del repartidor **[R]**. De ahí: posición solo al fichar, información previa y alternativa a usar el móvil personal.
* **Biometría:** categoría especial del artículo 9 del RGPD. La guía de la AEPD de 2023 exige justificar el uso de biometría y no admite el consentimiento como base (lectura directa) y, según fuentes secundarias, fue anulada por la Audiencia Nacional por razones formales **[R, la nota de la sentencia]**. El criterio de fondo, necesidad y proporcionalidad con alternativas menos intrusivas y evaluación de impacto, sigue vigente. Decisión de producto: biometría desactivada por defecto, activable solo por el cliente con evaluación de impacto y base jurídica propias, y siempre con alternativa. La biometría del comportamiento y el reconocimiento de emociones en el trabajo se descartan por riesgo con el Reglamento de IA.
* **Representación de los trabajadores:** consulta previa si no hay convenio o acuerdo. El cliente es responsable del tratamiento y OpskrOn encargado, con contrato de encargo.
* **Conservación:** cuatro años para el registro. Datos auxiliares (posición, IP, hash de dispositivo) con plazos más cortos y justificados.
* **Convenios de limpieza:** muchos convenios provinciales. Pausas, descansos y si la pausa cuenta como trabajo deben ser configurables por convenio, centro y tenant, como datos versionados, y los avisos son orientativos.

### Configuración por tenant derivada

Método de fichaje permitido por centro, evidencia auxiliar activable, texto y versión de la información a trabajadores con aceptación registrada, plazos de conservación, reglas de descanso, exportación a la Inspección, acceso de cada trabajador y de su representación a su propio registro, y biometría apagada.

### Otros mercados

| Mercado | Hecho relevante | Nota |
|---|---|---|
| Brasil | Registro por programa admitido, con registro del software en el INPI **[V]**. Archivo firmado y comprobante **[R]** | Mercado grande, con competencia local fuerte. Offline no es obligatorio pero es diferencial |
| Chile | Resolución Exenta 38 en vigor desde mayo de 2024, con certificación por tercero independiente y autorización **[V parcial]**. Hash como evidencia **[R]** | Requisito técnico exacto por confirmar en el texto |
| Alemania | Obligación de registrar desde la sentencia del BAG de 2022 **[R]**, ley electrónica aún pendiente | La codeterminación del consejo de empresa interviene en la venta |
| Reino Unido, Italia, Francia | Biometría muy restringida, con sanción a Serco en 2024 **[R]** | Ventaja para una alternativa sin biometría |
| Estados Unidos | Retención de tres años (FLSA) y ley BIPA de Illinois **[R]** | El diferencial es probatorio |
| Golfo | El sistema estatal controla el pago, no la presencia **[R]** | Prioridad media |
| Resto | Colombia, México, Argentina, Canadá, China, Singapur, Sudáfrica, Portugal y Emiratos casi sin verificar | Prioridad menor |

Orden sugerido de mercados, con el mismo sesgo de la fuente: España, Chile, Brasil, Alemania, Reino Unido, Italia y Francia, Estados Unidos, Australia, Golfo, resto.

## 9. Patrones de otros sectores que se trasladan

* **Tacógrafo digital de la UE:** credencial personal más credencial de empresa con roles distintos, equipo sellado, posición satelital, y control remoto que da a la autoridad un resumen sin sancionar. Las anomalías se registran y decide una persona **[R]**.
* **Minería y plataformas marítimas:** "quién está dentro ahora", con entradas y salidas emparejadas y alerta de salida pendiente, y un modo de pase de lista de emergencia con vía manual **[R]**.
* **Construcción:** un pase se emite solo si el trabajador cumple requisitos, y queda registrado quién lo autoriza. Encaja con los pases temporales de 1 a 24 horas.
* **Aviación:** el registro se entrega también al trabajador y los límites acumulados son datos versionados.
* **Rondas de vigilancia:** puntos NFC con MAC de la etiqueta (CMAC) en cada toque y alerta de ronda tardía, con secuencia y ventanas de tiempo.
* **Estándares de proximidad:** solo la medición real de distancia (UWB, Channel Sounding, lector fijo cercano) resiste el reenvío en vivo. QR dinámico, geolocalización y Bluetooth por intensidad de señal son pruebas débiles frente a eso **[R]**.

## 10. Hoja de ruta por plazos

* **Primeros días (demo):** firma de dispositivo, geocerca, hora del servidor, QR fijo (G1), QR rotativo (G3), cola offline con ancla de tiempo, ledger con cadena por dispositivo y global, IP como indicio.
* **0 a 3 meses (MVP):** passkeys, puntuación de confianza y reglas de anomalía (G2), placa NFC con verificación en servidor en Android (G4), registro del nivel de garantía por evento, herramienta propia de configuración de etiquetas.
* **3 a 12 meses:** contenedor nativo para NFC en iOS, atestación de aplicación, ancla local (G5), corroboración externa con alarmas, llaves y control de acceso, sello cualificado como opción de pago, Channel Sounding cuando haya cobertura de móviles.
* **Solo con hardware especializado:** UWB y Aliro, integración OSDP con puertas, GNSS autenticado, acotación de distancia criptográfica.

## 11. Decisiones que requieren aprobación

1. Sustituir el HMAC del Blueprint por una firma asimétrica por dispositivo.
2. Adoptar los niveles de garantía G1 a G5 y registrar el nivel y la puntuación en cada evento.
3. Fijar un estándar y un reforzado por defecto (propuesta: G2 y G3 o G4).
4. PWA pura o contenedor nativo (afecta a NFC en iOS, atestación y detección de root).
5. Biometría desactivada por defecto.
6. Herramienta propia de OpskrOn para configurar etiquetas NFC, sin aplicaciones de terceros.
7. Qué corroboraciones externas se ofrecen primero.
8. Mercado inicial y calendario de cumplimiento por país.

## 12. Pendientes de verificación

1. Texto en el BOE del artículo 34.9 del ET, de los artículos 87 a 91 de la LOPDGDD y estado del real decreto del registro digital.
2. Sentencia de la Audiencia Nacional (recurso 84/2024) y si la AEPD recurre o emite nueva guía.
3. Portaria 671/2021 completa (Anexo IX) y Resolución Exenta 38 con sus anexos técnicos.
4. Sentencias y resoluciones citadas sobre geolocalización, y la multa de 200.000 euros.
5. Soporte real de Web NFC con etiquetas NTAG 424 DNA con SDM en Chrome Android (releer MDN y caniuse, que dan versiones distintas de Chrome), y comportamiento de la lectura nativa en iPhone. NXP solo garantiza SUN en Android sin aplicación y en iOS 11 con aplicación (hoja técnica NT4H2421Gx, p.1). Queda abierto el comportamiento de Chrome ante la lectura, que no depende de NXP.
6. Hoja de datos de NXP para el contador y el MAC de NTAG 424 DNA. Cerrado el 2026-11-21 con la hoja técnica NT4H2421Gx (p.34 a 41) y AN12196 (p.6 a 17); ver `docs/descubrimiento/FUENTES_NXP.md`.
7. Cobertura real de eventos con usuario en paneles de alarma, y API de Traka y de sensores de limpieza.
8. Texto consolidado de eIDAS y estado de la cartera europea de identidad.
9. Telemática, herramientas con registro de uso, hoteles, hospitales, agricultura y ferrocarril, sin investigar.
10. Un asesor jurídico local debe revisar cualquier decisión de producto antes de comercializar.
