# Informe B: rondas y control de guardias, visitantes y accesos, trabajador solitario y SOS

Fecha: 24 de noviembre de 2026. Alcance: competidores y vecinos de L2, L5 y L6 de OpskrOn. Este informe amplía los descubrimientos 01 de cada línea y no repite sus tablas de código abierto, licencias ni piezas de plataforma.

## 0. Método, marcas y límites

Se hicieron 33 búsquedas web. Las cuatro páginas de proveedor que se intentó abrir con WebFetch (Trackforce, Omnigo, Envoy y TimeTec) fallaron porque el host no resuelve desde esta red, de modo que ninguna ficha de fabricante se leyó directamente. Por esa razón **ninguna fila lleva la marca V**: todo es **R** (resumen de buscador, ficha de directorio o página del propio proveedor citada por el buscador) o **NV** (sin confirmar). Una afirmación de un proveedor sobre sí mismo, aunque el buscador la cite desde su web, sigue siendo marketing y no una prueba. No se citan precios; solo el tipo de cobro y la existencia de plan gratuito. Los hosts bloqueados están al final.

## 1. Tabla de empresas (20)

Leyenda de líneas: L1 presencia, L2 rondas, L5 visitantes, L6 seguridad y emergencias. Todas las filas son **R** salvo que se indique otra cosa.

### 1.1 Rondas y control de guardias, incluida limpieza y mantenimiento

| # | Empresa y producto | País | Qué hace | Solapa | Tamaño y sector | Captura del punto | Evidencia e integridad | Sin red | Integraciones | Hardware | Cobro | Fortalezas | Huecos |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Trackforce (TrackTik, antes Valiant) | Estados Unidos y Canadá (**NV** el país exacto de la sede) | Plataforma de gestión de empresas de vigilancia con módulo de rondas, partes, turnos y nómina. Valiant fue retirado en favor de TrackTik según reseñas | L2, L1, L4, L6 parcial (alerta de trabajador solitario aparte) | Empresas de seguridad privada medianas y grandes | NFC, QR, código de barras y GPS | Aviso en tiempo real de progreso y puntos omitidos. Nada visible sobre firma de la etiqueta ni libro inmutable | Su blog lo marca como «auto-sync» para TrackTik. Alcance real **NV** | Nómina y otros sistemas, con quejas de integración | Vende software; etiquetas y lectores **NV** | Suscripción con precio bajo petición | Catálogo completo para una empresa de vigilancia | Complejidad y lentitud en reseñas. Nómina manual en un caso. Producto pensado para quien factura vigilancia |
| 2 | TimeTec Patrol (FingerTec) | Malasia | Rondas con móvil Android NFC en lugar de lector dedicado, con portal en la nube | L2, L1 parcial | Pyme y empresas de vigilancia, también residencial | NFC en Android, con GPS | Registro de identidad, hora y posición. Aviso si se llega pronto o tarde a un punto | Sí, modo sin conexión con sincronización posterior. Límites y conflictos **NV** | Terminales de fichaje de la misma casa | Vende etiquetas NFC y terminales de la casa | Suscripción. App gratuita con funciones limitadas | Móvil sin lector dedicado, avisos de pronto y tarde | Solo Android para NFC. Sin evidencia criptográfica visible |
| 3 | Omnigo Guard Tour | Estados Unidos | Rondas dentro de una suite de seguridad corporativa (incidentes, despacho, custodia de objetos) | L2, L5 parcial por la suite | Hostelería, corporativo, deporte, campus | Código de barras, baliza y NFC | Avisa a supervisores de inicio tardío o fin anticipado. Listas de comprobación dinámicas por punto | Sí, anunciado para Android e iOS | Módulos propios y terceros, lista **NV**. Un agregador dice que requiere trabajo de ingeniería para mapear campos | **NV** | Suscripción, precio bajo petición | Suite integrada con incidentes y despacho | Producto de un mercado ajeno a España. Evidencia sin libro inmutable visible |
| 4 | SoftGuard VigiControl | Argentina, con presencia comercial en España según prensa | Módulo de rondas y vigilantes dentro de la plataforma de centrales receptoras SoftGuard | L2, L6 (SOS) | Centrales receptoras y empresas de seguridad | GPS, QR, NFC y Bluetooth | Validación de ronda y botón aleatorio de presencia. SOS con multimedia por TCP/IP o SMS | **NV** | Se integra con su propia plataforma de monitoreo | **NV** | Licencia ligada a su plataforma, precio no público | Une rondas y central en un solo producto | Solo tiene sentido si ya se usa su central. Etiquetas tipo 2, sin garantía criptográfica visible |
| 5 | PatrolTech (Ingenieros Web SL) | España (**R**, según listados) | Rondas de vigilancia en la nube con puntos QR o NFC y foto de incidencia | L2 | Pequeñas empresas y vigilantes autónomos | QR dinámico, NFC cifrado y GPS | Validación por GPS e informes con foto | Sí, rondas sin conexión con sincronización posterior | **NV** | Etiquetas **NV** | Por número de puntos de control, con **plan gratuito** (límites contradictorios entre listados) | Entrada muy barata, producto español, vocabulario del sector | Escala y profundidad **NV**. Sin evidencia inmutable visible |
| 6 | Patrol Points (Condo Control) y QR-Patrol (Terracom) | Estados Unidos (Patrol Points). Terracom **NV** | Rondas con NFC, QR y balizas desde móvil o tableta | L2 | Pequeña empresa, comunidades de propietarios | NFC, QR y balizas | Escaneo enviado a un servicio web. Pocas reseñas independientes | Sin confirmar. Un listado sugiere QR sin conexión pero puede referirse a otro producto | Calendario y nómina (Patrol Points) | **NV** | Suscripción | Sencillez y bajo coste | Madurez y reseñas escasas |
| 7 | COREDINATE | Alemania | Rondas, libro digital, turnos, fichaje, alarma de trabajador solitario e informes automáticos para el cliente final | L2, L1, L4, L6 parcial | Servicios de vigilancia y otros servicios de campo en Europa | NFC en cualquier móvil, también GPS y balizas | Informe automático al cliente. Sin libro inmutable visible | Guarda escaneos hasta cinco días, pero su ayuda indica que **solo los puntos NFC** se leen sin red; rondas completas, GPS, balizas y tareas no | **NV** | Etiquetas NFC en kit de prueba | Suscripción con prueba de 14 días con etiquetas incluidas | Es el vecino europeo más parecido: NFC, informes, alarma de solitario, prueba con etiquetas | El modo sin red está limitado y la propia ayuda lo admite |
| 8 | FacilityApps | Países Bajos (**NV** la sede exacta; mercado neerlandés según su web) | Plataforma para empresas de limpieza: fichaje por NFC, QR, GPS o terminal, listas de control, inspecciones de calidad | L1, L2 (limpieza), L3 | Empresas de limpieza y facility | NFC y QR, GPS, terminal fijo y pantalla de tinta electrónica | Paneles en tiempo real, sustituye papel | Sí en el fichaje, con sincronización posterior | **NV** | Terminales e identificadores físicos | Suscripción modular | Producto de limpieza europeo, modular, con hardware | Evidencia sin firma visible. Presencia en España **NV** |
| 9 | ES Servicios Limpieza (módulo Odoo de Pokutsoft) | España | Kit de operaciones para empresas de limpieza españolas: contratos por centro, planificación, fichaje QR geolocalizado, incidencias, SLA | L1, L2 parcial, L3 | Pyme de limpieza | QR por centro | Registro dentro de Odoo | **NV** | Dependencia de Odoo | No | Pago único o por módulo de Odoo | Hecho para el cliente español, barato | QR, no NFC. Evidencia sin garantía |

### 1.2 Visitantes y accesos

| # | Empresa y producto | País | Qué hace | Solapa | Tamaño y sector | Captura | Evidencia e integridad | Sin red | Integraciones | Hardware | Cobro | Fortalezas | Huecos |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 10 | Envoy Visitors | Estados Unidos | Registro de visitantes, firma de documentos, aviso al anfitrión, entregas, y suite de espacio de trabajo | L5 | Oficinas, de pyme a gran empresa | Tablet de recepción, preregistro | Registro en la nube. Sin libro inmutable visible | **NV** (ninguna fuente lo confirma) | Directorios, mensajería y control de acceso | Vende o recomienda tablet e impresora **NV** | Por ubicación, con **plan gratuito** limitado (Basic) | Ecosistema y valoración alta en directorios | Precio por sede alto para varias oficinas, poca personalización según reseñas. Datos en EE. UU. **NV** |
| 11 | Eptura Visitor (antes Proxyclick) | Bélgica de origen, hoy grupo Eptura (Estados Unidos) | Preregistro, QR de acceso condicionado, lectura de documento, listas de vigilancia, integración con control de accesos | L5, L6 parcial (evacuación **NV**) | Corporativo y sedes múltiples | QR, tablet, preregistro | Registro en la nube. Retención configurable según su ficha | **NV** | Control de acceso y herramientas corporativas | Tablet e impresora **NV** | Por usuario o por sede, listados contradictorios. Sin plan gratuito confirmado | Marca consolidada, enfoque en privacidad europea | Reseñas citan subidas de precio, opciones que pasaron a coste extra tras el cambio de marca y soporte irregular. Alojamiento en la UE **NV** |
| 12 | Sine (Honeywell Forge Visitor Management) | Reino Unido y Australia de origen, hoy Honeywell | Registro de visitantes, empleados y contratistas con inducciones, impresión de acreditación e informes | L5, L1 parcial | Obra, industria, oficinas, centros educativos | App y tablet, geovalla en niveles altos | Registro en la nube | **NV** | Honeywell y terceros | Tablet, impresora **NV** | Por sede, sin plan gratuito (prueba y app móvil gratuita para registro) | Foco en contratistas e inducciones, cercano al pase temporal | Precio por sede. Presencia en España **NV** |
| 13 | Vizito | Bélgica | Preregistro, registro y salida, acreditación, firmas, aviso al anfitrión y evacuación con SMS al punto de reunión | L5 | Hospitales, administraciones, empresas europeas | Tablet y preregistro | Consentimiento, retención automática, informe para el delegado de protección de datos. Dice tener ISO 27001 | **NV** | Teams, SSO, API | **NV** | Por ubicación, con prueba de 14 días | Alojamiento en la UE, RGPD y evacuación como mensaje central | Integraciones poco documentadas. Sin vínculo con presencia de trabajadores |
| 14 | Sign In App | Reino Unido y Australia (**NV** la sede exacta) | Registro por código, cuestionarios de salud, aforo, evacuaciones, entregas | L5 | Pequeñas sedes, escuelas, oficinas | Móvil del visitante y tablet | Registro en la nube | **NV** | **NV** | Paquete con hardware según un directorio | Suscripción anual por sede, con prueba de 15 días sin plan gratuito permanente | Entrada barata y sencilla | Sin confirmar sin red, sin evidencia inmutable |

### 1.3 Trabajador solitario y SOS

| # | Empresa y producto | País | Qué hace | Solapa | Tamaño y sector | Captura | Evidencia e integridad | Sin red | Integraciones | Hardware | Cobro | Fortalezas | Huecos |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 15 | Blackline Safety (G7, Loner) | Canadá | Dispositivo dedicado con red celular y satélite opcional, caída, falta de movimiento, check-in perdido, SOS con pestillo y texto bidireccional | L6 | Industria, energía, utilities | Dispositivo propio | Alertas en nube. Sin evidencia inmutable declarada | Cobertura celular con satélite opcional. Disponibilidad por región limitada | Plataforma propia | **Sí**, el dispositivo es el producto | Suscripción por dispositivo con contrato de plazo largo. Monitorización 24 horas como complemento | Detección real y cobertura | Coste por trabajador, regiones **NV** para Europa. No resuelve evidencia ni presencia |
| 16 | SoloProtect | Reino Unido | Servicios de trabajador solitario con dispositivo o app y central propia | L6 | Sanidad, servicios a domicilio, inmobiliarias | Dispositivo o app que llama a la central | Dice central certificada EN 50518 y cumplimiento de BS 9518, ISO 27001. Aprobación NSI de 2016, situación actual **NV** | **NV** | **NV** | Sí, dispositivos | Suscripción por usuario con servicio de central | Central acreditada propia | Producto ligado al Reino Unido. Estado de BS 8484:2022 sin confirmar |
| 17 | Peoplesafe | Reino Unido | App y dispositivos con alertas rojas y ámbar, audio bidireccional, posición y central propia con acceso directo a policía | L6 | Empresas con trabajadores móviles | App y dispositivo | Dice certificación BS 8484:2022, BS 9518:2021 y EN 50518:2019 categoría 1, y tiempos medios de escucha de segundos (cifras propias) | **NV** | **NV** | Sí | App gratuita y servicio de central de pago | Combina app, central y policía | Dependencia de la infraestructura policial británica. No replicable fuera del Reino Unido |
| 18 | OK Alone | Reino Unido y Estados Unidos (**NV** la sede) | App de check-in con temporizadores según el riesgo, alertas a monitores por correo, llamada o SMS y escalado por trabajador | L6 | Pequeñas y medianas empresas | Móvil, también llamada o SMS para teléfonos antiguos | GPS al alertar. Sin evidencia inmutable declarada | **NV** (acepta llamada o SMS en teléfonos sin datos) | **NV** | No necesario | Suscripción por trabajador, app gratuita, prueba gratuita. Monitorización 24 horas como complemento | Modelo de plazo corto y acortable, difusión multicanal, escalado por persona | Tras un check-in fallido no hay acuse inmutable ni vínculo con presencia |
| 19 | Tracmi | España | Reloj de hombre muerto con GPS, SOS de un botón y aplicación para vigilar los dispositivos activos | L6 | Empresas con trabajo en solitario | Reloj propio | **NV** | **NV** | **NV** | **Sí** | **NV** | Oferta española con hardware | Datos escasos, central o respuesta **NV** |
| 20 | SafetyCulture (flujo de trabajador solitario) | Australia | Plataforma de inspecciones con módulo de check-in, ubicación y escalado automático | L6, L3 | Cualquier sector | App | Registro de actividad | **NV** | Su ecosistema | No | Por puesto, plan gratuito con límites (1 tipo de trabajo y 1 escalado según su ayuda) | Plataforma amplia con inspecciones | Funciones de caída y modo sin red **NV** |

Notas sobre vecinos que no entran en el recuento. CheckingPlan de Vodafone aparece como plataforma de planificación y seguimiento de servicios y fichaje por tablet, terminal biométrico o QR; no se confirmó que haga rondas con NFC **R**. WinPLUS Visitas es una app de preacreditación de visitas en español, sin datos suficientes **NV**. Teltonika GH5200 es un localizador personal con alarma de caída que se usa con plataformas de terceros **R**. Securitas y Prosegur declaran centros de operaciones y centrales receptoras en España, pero la búsqueda no encontró un servicio concreto de trabajador aislado **NV**. Vigilant Cloud y otro «Vigicontrol» de la feria SICUR proceden de noticias de 2016 y 2017 y no se sabe si siguen activos **NV**.

## 2. Mapa de categorías y relación con OpskrOn

| Categoría | Ejemplos | Relación con OpskrOn | Razón |
|---|---|---|---|
| A. Suites de gestión de empresas de vigilancia con rondas | Trackforce, Omnigo, SoftGuard | Competidor indirecto en L2, y posible destino de la evidencia | Venden a quien factura vigilancia. OpskrOn apunta a limpieza, mantenimiento y servicios con rondas internas, donde esas suites sobran |
| B. Apps de rondas ligeras con NFC o QR | TimeTec Patrol, PatrolTech, Patrol Points, QR-Patrol, COREDINATE | **Competidor directo de L2** | Mismo flujo, entrada barata y planes gratuitos. COREDINATE y PatrolTech son los dos más próximos al mercado español |
| C. Plataformas de limpieza con fichaje y checklists | FacilityApps, ES Servicios Limpieza, SafetyCulture | **Competidor directo de L1, L2 y L3 en limpieza** | Es el primer caso de validación de OpskrOn, y ya hay oferta europea y española |
| D. Visitantes en la nube para oficinas | Envoy, Eptura Visitor, Sine, Sign In App | Competidor directo de L5 en oficina. Indirecto en obra e industria | Cubren el mínimo de mercado. Ninguno ofrece pase de suplente con autorizante inmutable (ausencia de búsqueda, no prueba) |
| E. Visitantes europeos con enfoque RGPD | Vizito | Competidor directo en L5 y **inspiración** en alojamiento UE y evacuación por SMS | Su argumento comercial es el que OpskrOn necesita contra los operadores de EE. UU. |
| F. Trabajador solitario con app | OK Alone, SafetyCulture | Competidor directo de L6 parcial, **inspiración** de diseño | Plazo corto, difusión multicanal y escalado por persona son el patrón que OpskrOn ya describe |
| G. Trabajador solitario con dispositivo y central acreditada | Blackline, SoloProtect, Peoplesafe, Tracmi | **Complementario y posible socio**, no competidor | Resuelven detección y respuesta humana, que OpskrOn ha decidido no construir. OpskrOn podría recibir su señal como evento |
| H. Centrales receptoras y empresas de seguridad privada | Securitas, Prosegur, empresas inscritas en el registro de Interior | **Posible socio** y **fuente de riesgo regulatorio** | Son quienes pueden legalmente verificar alarmas y prestar vigilancia. Son también clientes potenciales de L2 y de la evidencia |
| I. Sistemas de control de acceso físico | Cerraduras, tornos, plataformas de acceso | Complementario | OpskrOn registra y valida, no acciona. La integración es una extensión, no un competidor |

## 3. Qué es mínimo de mercado y qué sería diferencial

**Mínimo de mercado, que OpskrOn debe tener para ser creíble.**

* Rondas: ruta con orden y ventanas, lectura por NFC y QR, aviso de ronda tardía o incompleta, incidencia con foto, lista de comprobación por punto, informe para el cliente final, modo sin red al menos para la lectura de puntos y alerta a supervisores por correo o push.
* Visitantes: preregistro por el anfitrión, registro en tablet o móvil, aviso al anfitrión, salida, firma de condiciones, impresión o pase digital, integración con calendario o mensajería, retención configurable y alojamiento declarado.
* Solitario: temporizador de check-in, aviso al faltar, difusión a varias personas por varios canales, escalado, SOS desde el móvil y posición al alertar.

**Posibles diferenciales reales**, todos hipótesis hasta que un piloto los pruebe.

1. **Evidencia con nivel de garantía visible y verificable por un tercero.** Ninguna ficha leída muestra mensaje firmado por lectura, libro inmutable ni verificador independiente. Es una ausencia de búsqueda **NV**, pero coincide con lo que los propios proveedores admiten: sus blogs defienden NFC por la proximidad y no hablan de integridad criptográfica.
2. **Pase temporal con autorizante inmutable y vínculo con presencia.** Ninguno de los cuatro visitantes lo declara. Es el diferencial más defendible porque une L1 y L5, que los productos de visitantes no pueden hacer.
3. **Modo sin red honesto y completo.** COREDINATE admite que solo las lecturas NFC funcionan sin red, y para el resto de productos no se encontró confirmación. Declarar con precisión qué funciona sin red ya distingue.
4. **Una sola plataforma configurable para presencia, rondas, visitantes y órdenes.** Las suites de vigilancia no lo cubren en limpieza y mantenimiento, y las plataformas de limpieza no cubren visitantes.
5. **Estado de protección visible y canario de extremo a extremo en L6.** Las quejas de falsas alarmas apuntan a que la fiabilidad de la cadena es el problema real y casi nadie la muestra al usuario **NV**.

Lo que no es diferencial: NFC por sí solo, los avisos por correo, la app y el panel. Cualquier competidor de la categoría B los tiene a precio muy bajo o gratuito.

## 4. L6 y rondas de vigilancia: certificación, central receptora, responsabilidad y límite legal

**Qué ofrecen los proveedores de solitario.** La separación es nítida. Los proveedores británicos con servicio completo (Peoplesafe y SoloProtect) explotan su propia central receptora y declaran certificaciones: BS 8484:2022 para el servicio, BS 9518 para el tratamiento de señales y EN 50518 para el centro **R**. Con la edición de 2022, la norma BS 8484 sacó de su ámbito los requisitos de monitorización, que pasaron a BS 9518, y exige que el centro cumpla una norma de centro receptora como EN 50518 o BS 5979 **R, resúmenes de NSI y BSI**. Todas las cifras de tiempo de escucha son declaraciones de cada proveedor **R**. Blackline ofrece monitorización 24 horas como servicio opcional de su centro. OK Alone y SafetyCulture entregan la alerta a los monitores que designa el cliente y venden la central como complemento o no la venden **R**.

**Cómo plantean el límite.** Ninguna página leída enumera una cláusula de exención en texto completo, y esto queda **NV**. Lo que sí se observa es el reparto de papeles. En el Reino Unido, la guía de la HSE dice que el empresario debe evaluar los riesgos del trabajo en solitario y proporcionar formación, supervisión y apoyo, y que esa responsabilidad no se puede transferir a otra persona **R**. En Francia, el INRS advierte que el término «PTI» se usa de forma abusiva por algunos fabricantes de dispositivos de alarma, y que el dispositivo solo facilita el socorro y no protege por sí solo **R**. Ese es el mismo límite que OpskrOn ya escribe en su documentación: una herramienta no sustituye la evaluación de riesgos ni el plan de emergencia del cliente.

**Qué dice el marco español, según lo hallado.** Interior recoge que la Ley 5/2014 enumera entre las actividades de las empresas de seguridad la vigilancia y protección de bienes, establecimientos y personas, y la instalación y mantenimiento de sistemas conectados a centrales receptoras **R, interior.gob.es**. Los operadores de una central se consideran personal de seguridad privada, y cuando una central subcontrata la respuesta la empresa de alarmas sigue siendo responsable ante el cliente **R, artículo de opinión de Interempresas**. La búsqueda no devolvió nada sobre si una ronda interna de una empresa de limpieza sobre sus propios centros es o no actividad reservada, ni sobre el trabajador aislado en la normativa española. Eso sigue como pendiente jurídico, igual que dice el descubrimiento previo de L2 y L6.

**Rondas de vigilancia.** Trackforce, Omnigo y SoftGuard venden software a empresas que ya tienen la autorización de vigilancia, de modo que el límite legal lo soporta el cliente y no el proveedor **NV, inferencia sin cláusula leída**. Las apps ligeras (PatrolTech, TimeTec, COREDINATE) también aparecen como herramientas de control y no como servicio. Para OpskrOn la consecuencia práctica es vender L2 como evidencia de ronda y trazabilidad, con plantilla de vigilancia solo si el cliente es una empresa de seguridad autorizada, que es lo que su documentación ya contempla.

## 5. Quejas repetidas de clientes (todas **R**, muestras pequeñas)

| Queja | Ejemplo | Producto o categoría |
|---|---|---|
| Complejidad, lentitud y errores | Reseñas de TrackTik hablan de producto «convoluto» y lento, con fallos puntuales | Trackforce |
| Integración con nómina | Un revisor dice que debe hacer la nómina a mano porque no se comunica con su sistema | Trackforce |
| Producto retirado | Usuarios de Valiant lamentan que se retirara en favor de TrackTik | Trackforce |
| Precio por sede y limitaciones de la gama gratuita | «Algo caro para varias oficinas remotas» y funciones limitadas | Envoy |
| Subidas de precio y funciones movidas a pago | Un cliente cuenta un aumento del 30 % y luego del 60 % en dos años, y otro que opciones antiguas pasaron a coste extra | Eptura Visitor |
| Soporte irregular | Unos hablan de respuesta en minutos y otros de que «los ignoran» | Eptura Visitor |
| Retraso de la tablet | La tablet de recepción tarda en actualizar y hay que reiniciarla | Eptura Visitor |
| Falsas alarmas por check-in no registrado | Trabajadores que habían confirmado activaron emergencias porque el sistema no registró la confirmación, y fallos de mantenimiento que causaron check-ins perdidos | SafetyLine (categoría F) |
| Temporizador sin aviso previo | Un análisis de un competidor dice que las sesiones expiran sin avisar, lo que genera falsas alarmas | StaySafe (categoría F) |
| Consumo de batería | Resumen automático de reseñas lo cita como queja principal, con apagados forzados que impiden el check-in. Baja confianza | StaySafe |
| Falsificación de rondas con QR | QR fotografiados y compartidos entre vigilantes. GPS simulable | Categoría B (afirmación de proveedores de NFC, interesada) |

Observación: la mayor parte de los casos de falsa alarma se explican por la fiabilidad de la cadena y por la configuración, justo donde el diseño de L6 de OpskrOn pone el canario y la comprobación previa. Lo que no se encontró son reseñas de clientes españoles; el mercado español queda sin voz propia en estas fuentes.

## 6. Conclusiones numeradas

1. **L2 compite con ofertas muy baratas, y algunas gratuitas.** PatrolTech es español, tiene plan gratuito y modo sin red, y COREDINATE da una prueba con etiquetas incluidas. OpskrOn no puede competir por precio ni por el flujo básico. Debe competir por evidencia, configuración y combinación con L1 y L3 **R**.
2. **El diferencial de integridad es real pero sigue siendo hipótesis.** Ninguna ficha leída muestra mensaje firmado, contador, libro encadenado o verificador. Ese hueco coincide con el diseño de OpskrOn, pero la ausencia viene de búsquedas con fuentes de marketing, no de pruebas **NV**.
3. **L5 tiene un hueco claro en el pase de suplente.** Los visitantes comerciales cubren preregistro, QR, aviso al anfitrión, firma y retención. Ninguno declara pase de 1 a 24 horas con autorizante inmutable ni vínculo con la fichada. Vizito marca el estándar europeo en privacidad y evacuación, y OpskrOn debe igualarlo en esos puntos.
4. **L6 se queda bien como está: desactivada y tras la puerta.** Las ofertas con detección y central vienen con hardware, central certificada y contrato, y los servicios solo de app son baratos y abundantes. OpskrOn no tiene ventaja en ninguno y su riesgo de daño es el mayor. La coherencia con los límites legales hallados (la central es actividad de seguridad privada, la responsabilidad del empresario no se transfiere) respalda la decisión.
5. **OpskrOn puede ser sólido y completo en alcance, pero no en madurez comercial.** Cubre cuatro categorías de competidores a la vez sin un solo cliente, y cada categoría ya tiene incumbentes con años de reseñas. Su camino de crecimiento es empezar por limpieza y mantenimiento con L1 y L2, añadir L5 por el pase temporal y dejar L6 para cuando la puerta se cumpla.

## 7. Oportunidades y riesgos

**Oportunidades.**

* Un segmento intermedio entre las apps ligeras y las suites de vigilancia: servicios de limpieza, mantenimiento y facility con rondas, fichaje y visitas en una sola plataforma. FacilityApps y ES Servicios Limpieza cubren partes, pero no la evidencia firmada ni los visitantes.
* Alojamiento en la UE y RGPD como argumento frente a Envoy y Sine, siguiendo el ejemplo de Vizito. Falta confirmar dónde alojan datos Eptura y Envoy **NV**.
* Vender evidencia de ronda a empresas de seguridad privada españolas, que necesitan informes verificables para sus clientes. Ninguna de las suites leídas habla de verificación independiente.
* Las empresas con central (Securitas, Prosegur, SoftGuard) pueden ser socios o clientes de la evidencia, sin que OpskrOn deba ser central.
* Integrar la señal de dispositivos de terceros (Blackline, Tracmi, Teltonika) como evento en el libro, para L6, sin construir hardware.

**Riesgos.**

* Precios y planes gratuitos de la categoría B dejan poco margen para el módulo básico de rondas. El hardware NFC con marca puede ser un coste de entrada alto frente a etiquetas genéricas incluidas en pruebas gratuitas.
* El plazo de servicio y la fiabilidad de avisos son el origen de las quejas de la categoría F. Una sola alerta perdida en L6 sería un daño real y reputacional.
* El límite de la Ley 5/2014 para rondas de vigilancia y para cualquier central sigue sin dictamen jurídico. Una plantilla de vigilancia mal ofrecida puede ser actividad reservada.
* La confianza de reseñas favorece a los incumbentes. Sin clientes, OpskrOn no tiene prueba social, y el alcance de seis líneas puede diluir el foco.
* Competidores grandes pueden añadir NFC firmado o libro de eventos si el diferencial se demuestra valioso.

## 8. Extensiones lógicas para ser «más» sin perder el foco

1. **Informe de ronda y de visita verificable por un tercero.** Un paquete exportable con verificador independiente, que vende la evidencia sin entrar en el terreno de la vigilancia.
2. **Pase de contratista con documentación previa (obra e industria).** Sine y Vizito apuntan a inducciones y cuestionarios; OpskrOn puede añadirlos sobre el pase con autorizante, sin verificar altas de la Seguridad Social, como ya dice su límite.
3. **Evacuación con lista de presentes que incluya visitantes y trabajadores.** Es un punto fuerte de Vizito y solo OpskrOn puede unir presencia y visitas en el mismo recuento.
4. **Rondas de limpieza y mantenimiento con checklist compartido con L3.** Cierra el hueco entre plataformas de limpieza y rondas de vigilancia.
5. **Receptor de señal externa para L6.** Aceptar un SOS de un dispositivo de tercero como evento firmado, sin ser central.
6. **Conector con control de accesos.** Eptura y Envoy ya integran cerraduras. Una integración con marcas europeas, sin accionar nada propio, mantiene el foco en registrar y validar.
7. **Panel de salud de la cadena de avisos para el cliente.** Convierte el canario de L6 en un argumento comercial también para L2.

## 9. Hosts bloqueados que conviene habilitar

Comprobados como bloqueados con WebFetch (el host no resuelve desde esta sesión):

* `www.trackforce.com`
* `www.omnigo.com`
* `envoy.com`
* `timeteccloud.com`

No comprobados porque se dejó de probar tras los cuatro fallos, pero a priori fuera de la lista permitida (cualquier ficha oficial de proveedor lo estaba en las sesiones previas). Se recomienda habilitarlos para pasar de **R** a **V**:

* Rondas: `coredinate.de`, `patroltech.online`, `softguard.com`, `www.facilityapps.com`, `fingertec.com`, `www.timeteccloud.com`.
* Visitantes: `eptura.com`, `www.proxyclick.com`, `vizito.eu`, `www.sine.co`, `signinapp.com`.
* Solitario y normas: `peoplesafe.co.uk`, `soloprotect.com`, `blacklinesafety.com`, `www.okaloneworker.com`, `knowledge.bsigroup.com`, `members.nsi.org.uk`, `www.hse.gov.uk`, `www.inrs.fr`, `safetyculture.com`.
* España: `www.interior.gob.es`, `sede.policia.gob.es`, `www.interempresas.net`, `www.ifema.es`, `www.vodafone.es`.
* Reseñas: `www.capterra.com`, `www.g2.com`, `www.softwareadvice.com`.
