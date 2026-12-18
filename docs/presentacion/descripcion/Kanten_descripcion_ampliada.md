# OpskrOn: descripción ampliada

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Documento para presentación ejecutiva dirigido a directivos, inversores, clientes grandes y asesores jurídicos.

> **Aviso de estado.** Hoy todo lo que describe este documento está en diseño y documentación. No existe código ni producto construido, ni hay clientes de pago. Cada vez que el texto dice «diseñado» significa que está escrito y revisado en papel, y cada vez que dice «implementado» significa que funciona en un sistema real, algo que todavía no ocurre con ninguna pieza.

> **Nota sobre el nombre.** El nombre OpskrOn, y los de las capas Flow, Pulse y Veritas, están pendientes de comprobación. No se ha podido consultar ningún registro oficial de marcas, y la búsqueda preliminar encontró nombres cercanos en el mismo sector de software (Kantan, Kantata) y un dominio idéntico con un titular desconocido. Fuentes secundarias del estudio del panorama competitivo añaden una marca de ropa de París, Chengdu OpskrOn Technology, marcas japonesas de agar, y el hecho de que «OpskrOn» es una palabra común en alemán y neerlandés, además de agar en japonés [R]. Por eso el documento no usa símbolos de marca registrada y no debe leerse como una afirmación de que el nombre está libre. Antes de cualquier solicitud se encargará un informe profesional de anterioridades, que cubrirá también los territorios candidatos fuera de España.

**Cómo leer la confianza de los datos.** [V] significa leído en una fuente oficial o primaria durante la preparación. [R] significa fuente secundaria. [NV] significa sin verificar o propuesta propia. [por definir] marca una decisión pendiente. Los datos sin etiqueta describen el diseño de OpskrOn y no un hecho del mundo.

## 1. Resumen ejecutivo

**Qué es.** OpskrOn será un servicio de evidencia verificable de presencia y de trabajo de campo. Combina software en la nube (SaaS para empresas), hardware (placas NFC, terminales, tarjetas, PDAs rugerizadas), instalación y soporte. Es un producto genérico y configurable: la limpieza multicentro es el primer caso de validación, no el límite del alcance.

**Qué problema resuelve.** Una empresa de servicios debe demostrar a sus trabajadores, a su cliente final y a la Inspección que alguien estuvo en un sitio y cumplió una tarea. El papel se pierde y el fichaje genérico se apoya en señales débiles. OpskrOn registra cada evento con un nivel de garantía visible, de G1 a G5, y con los motivos de ese nivel.

**Cómo funciona.**

* El trabajador toca una placa NFC, escanea un código QR o pasa una tarjeta por un terminal.
* El dispositivo firma el evento y, si no hay red, lo guarda en una cola cifrada.
* El servidor valida el evento, calcula el hash y lo añade a un libro donde solo se puede añadir. El cliente exporta el registro a su sistema de nómina.

**Qué ofrece.** Seis líneas activables por cliente (presencia, rondas, órdenes y mantenimiento, turnos, visitantes y pases, y seguridad y emergencias, esta última desactivada por defecto), ocho modelos de captura (A a H), cinco niveles de garantía y tres planes (Esencial, Reforzado y Crítico). Las reglas son datos versionados que el cliente configura a partir de plantillas.

**Estado real.**

| Elemento | Diseñado | Implementado |
|---|---|---|
| Plan de negocio, modelo de seguridad, catálogo de reutilización | Sí | No aplica |
| Seis paquetes de línea con 563 pruebas escritas | Sí | Ninguna prueba ejecutada |
| Software, base de datos y aplicaciones | Sí, en papel | No |
| Hardware: placas, terminales, PDAs | Referencias y guía de instalación | Nada fabricado ni probado en campo |
| Clientes y pilotos | Plan de piloto escrito | Ninguno |

**Qué no es.** No es un sistema de nómina, finanzas ni contabilidad. No es una central de alarmas. No usa biometría por defecto ni sigue la posición de forma continua. No garantiza el valor probatorio ante un tribunal ni el cumplimiento laboral del cliente.

**Qué falta decidir.** La aprobación de la tabla de equivalencias de la oferta, el mecanismo de firma del dispositivo, PWA o contenedor nativo, el motor de sincronización, la revisión jurídica local, la comprobación del nombre y las condiciones de garantía y soporte.

## 2. Qué es OpskrOn y qué problema resuelve

### 2.1 La idea en una frase

OpskrOn convierte cada entrada, salida, ronda, orden de trabajo o visita en un **evento verificable**: un registro con hora, lugar, dispositivo, persona y un nivel de garantía que dice cuánto respalda ese evento y por qué. Los eventos entran en un libro de solo inserción, de modo que cualquier alteración posterior se puede detectar. OpskrOn no declara que una persona estuvo en un sitio. Presenta **evidencia de presencia** con un grado y unos motivos, y una persona decide qué hacer con ella.

### 2.2 El problema, con ejemplos de campo

El problema aparece donde el trabajo ocurre fuera de una oficina con ordenador fijo y alguien necesita fiarse de lo que ocurrió.

* **Limpieza multicentro.** Una empresa tiene muchos centros pequeños, con pocos trabajadores cada uno, y la gente se desplaza de uno a otro durante la jornada. En el centro no hay ordenador, y el sótano o la nave puede no tener cobertura. La empresa debe llevar un registro de jornada fiable y enseñar a su cliente que el servicio se prestó en cada centro.
* **Vigilancia y rondas.** El cliente final exige saber que un vigilante pasó por cada punto, en orden y dentro de una ventana horaria. Un papel firmado a posteriori no convence a nadie.
* **Mantenimiento reglamentario, por ejemplo ascensores y puertas automáticas.** Cada revisión debe quedar registrada y quien la hace debe tener la habilitación exigida. En este sector OpskrOn es una hipótesis por validar con empresas reales: aporta una capa de evidencia, con parte, fotos y firma, trabajo sin red y un registro íntegro, y no sustituye el software técnico de la empresa conservadora ni certifica el cumplimiento de la norma [NV].
* **Suplencias urgentes.** Una residencia necesita cubrir un turno en pocas horas con una persona que no está dada de alta en el sistema. Quién la autorizó y hasta cuándo puede entrar debe quedar registrado.
* **Obra con subcontratas.** Varias empresas comparten un recinto y el contratista principal debe saber quién está dentro y con qué permiso.

Los clientes potenciales han pedido algo parecido, sobre todo para el registro de jornada y para las suplencias. Todavía no hay un piloto, de modo que esa demanda es una señal cualitativa y no una medida.

### 2.3 Qué hace OpskrOn frente a cada problema

Registra cada evento con grado, funciona sin red, no exige un ordenador por centro (basta una o dos placas NFC en la pared), marca las anomalías en lugar de bloquear, deja rastro de cada corrección y entrega evidencia, no nómina. La sección 4 desarrolla estos rasgos.

![Una mano acerca un móvil a una placa NFC fijada junto a la puerta de un centro. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_c_placa_nfc.jpg)

### 2.4 Qué entiende OpskrOn por evidencia

El libro demuestra **integridad**: que un dispositivo registrado emitió un evento en ese orden y que nadie lo modificó después. No demuestra por sí solo **autenticidad**: quién sostenía el dispositivo ni dónde estaba. Por eso OpskrOn combina factores de categorías distintas, que responden a tres preguntas separadas: quién ficha, dónde y cuándo, y con qué dispositivo. La hora y el lugar se guardan como evidencias distintas y ninguna se da por buena sin contraste.

## 3. A quién sirve

### 3.1 Sectores: el mapa de campos

El proyecto mantiene un **mapa de campos** que clasifica 55 sectores en tres bloques: 19 de edificios e instalaciones, 16 de salud y servicios a personas y 20 de industria y exteriores. Se apoya en los códigos oficiales de actividad NACE y CNAE. Es una propuesta de trabajo, con pesos y umbrales propios sin calibrar con clientes, y cada sector lleva su grado de confianza (media o baja en casi todos). Sirve para ordenar la conversación comercial, no como estudio de mercado.

| Bloque | Ejemplos de sectores | Qué suele pedir |
|---|---|---|
| Edificios e instalaciones (19) | Limpieza de oficinas y comercios, limpieza hospitalaria, mantenimiento técnico, climatización, ascensores, protección contra incendios, control de plagas, jardinería, vigilancia, conserjería, multiservicio, legionela | Presencia por sede, rondas por zona, órdenes con evidencia y actas |
| Salud y servicios a personas (16) | Hospitales, residencias, ayuda a domicilio, centros educativos, guarderías, hoteles, apartamentos turísticos, catering, lavandería, gimnasios, eventos, transporte sanitario | Presencia con turnos 24 horas, visitantes y suplencias, datos sensibles de terceros |
| Industria y exteriores (20) | Construcción, reformas, fábricas, almacenes, energía, telecomunicaciones, agricultura, forestal, minería, puertos y estaciones, transporte urbano, ferrocarril, servicios municipales, inspección técnica | Presencia sin red, exteriores, contratistas, accesos y pases |

### 3.2 Simple, compleja y combinada

Una operación se describe con **17 ejes de variación**: movilidad del trabajador, tamaño del equipo por sede, conectividad, entorno físico, dispositivo del trabajador, riesgo laboral, regulación, evidencia exigida por el cliente final, rotación, subcontratación, turnos, número de sedes, sensibilidad de los datos, valor del fraude, madurez digital, presupuesto y servicios distintos en el mismo sitio. Una rúbrica puntúa cada eje, y de ahí salen tres clases:

* **Simple.** Una sola necesidad y pocas reglas. Una comunidad de vecinos con un conserje y una empresa de limpieza puntúa cero, y el reto es comercial (el precio mínimo por sede) y no técnico. Basta un QR fijo o rotativo.
* **Compleja.** Una necesidad con mucha regulación, riesgo o evidencia. Una empresa de seguridad privada con rondas en muchas sedes y vigilantes subcontratados entra aquí por la regulación del sector, y pide placas NFC por punto de ronda y grado G4.
* **Combinada.** Varios servicios, empresas o perfiles de presencia en un mismo sitio o en la misma operación. Se descompone en **perfiles** (un perfil por tipo de zona o de servicio), se asigna un modelo de captura por zona y la garantía mínima de cada zona es la mayor que exija cualquiera de sus perfiles.

Del reparto de los 55 sectores en la hoja de resumen salen 6 simples, 13 complejas y 36 combinadas. Esa clasificación es del sector y no del cliente: un cliente concreto puede ser más simple que su sector. Un ejemplo es una empresa de limpieza de oficinas con doce centros pequeños, que la rúbrica puntúa como simple, aunque el sector entero figure como combinado. El mapa pide aclarar esa diferencia antes de usarlo en una oferta.

### 3.3 Casos combinados que el mapa ya describe

El marco recoge once casos combinados. Tres sirven de muestra.

* **Facility integral en un hospital.** Limpieza, mantenimiento, seguridad y residuos de varias empresas, actividad 24 horas y datos de pacientes en algunas zonas. Un quirófano pide placa antimanipulación y grado G4, una planta de hospitalización G3 o G4, una oficina G2 o G3 y un muelle de carga tarjeta personal con control de visitas. OpskrOn registra presencia y actas, no historias clínicas.
* **Obra con subcontratas.** Contratista principal, varios niveles de subcontrata, jornaleros y exterior sin red estable. El centro de gravedad son los pases temporales (L5) y el fichaje en el acceso con terminal o PDA. El trabajo en solitario queda fuera mientras L6 siga desactivada, aunque el riesgo lo pediría.
* **Hotel con camareras, mantenimiento y recepción.** Una empresa, una sede y tres perfiles, es la combinación más ligera.

![Un edificio de oficinas, otro de ladrillo con zona de juegos y un pequeño centro con cruz azul al anochecer, ejemplos de sedes donde trabajan equipos de servicios. Imagen de ejemplo creada con IA.](../../dosier/fotos/dosier_portada.jpg)

### 3.4 Primer segmento y orden de atractivo

El primer segmento es la limpieza multicentro. Las fuentes secundarias hablan de unas 40.400 empresas del sector en España, el 95 % con menos de 20 empleados [R], con muchas sedes pequeñas y movimiento entre ellas. El registro de jornada es obligatorio desde 2019, con el texto vigente del artículo 34.9 del Estatuto de los Trabajadores leído en el BOE [V].. El orden de atractivo comercial del plan (seguridad con rondas, mantenimiento y facility, construcción, servicios profesionales y hostelería) es una hipótesis sin respaldo de clientes [NV].

## 4. Propuesta de valor y diferenciación

### 4.1 Lo que OpskrOn ofrece

La propuesta no es «un fichaje más». Es **evidencia con nivel de garantía visible, sin ordenador fijo en cada sede y con trabajo sin conexión**, en un único producto con seis líneas y ocho formas de capturar la presencia. Se apoya en siete rasgos.

1. **Nivel de garantía por evento.** Cada evento declara el nivel alcanzado (G1 a G5), la puntuación de confianza, los motivos y la versión de las reglas, de modo que se puede recalcular.
2. **Sin depender solo del móvil.** Hay alternativas con terminal fijo y tarjeta, PDA rugerizada, puente de cuadrilla y fichaje asistido por un supervisor, de modo que ningún trabajador está obligado a usar su teléfono personal. El fichaje asistido lleva una reserva normativa que recoge la sección 7.2.
3. **Calidad del tiempo sin red.** Trabajar sin red y leer NFC ya lo ofrecen otros productos [R], de modo que ninguna de las dos cosas diferencia por sí sola. Lo que se propone como diferencia es la calidad del tiempo marcada en cada informe, el ancla de hora firmada por el servidor y la cola cifrada con reintentos idempotentes.
4. **Registrar y marcar antes que bloquear.** Las anomalías abren revisión humana y nunca declaran un fraude por sí solas.
5. **Verificador exterior del libro.** La cadena de hashes calculada en el servidor y el sellado externo ya los declara algún competidor (Kronjop declara hash encadenado y sello RFC 3161 [R]), de modo que el libro inmutable no es por sí solo un diferencial. Lo que se propone como diferencia es un verificador independiente que el cliente, su representación o la Inspección puedan ejecutar sobre un paquete exportado, con sellado externo por lotes. Está por publicar y por probar.
6. **Configurable sin código.** Tres niveles de configuración (plataforma, cliente y sede), con plantillas estándar versionadas que el cliente modifica. Las reglas de turnos, descansos y convenios son datos, no programa.
7. **Producto genérico.** El vocabulario del sistema es neutro (sede, zona, trabajador, evento). Los métodos de presencia son módulos intercambiables detrás de una interfaz común.

### 4.2 Frente al fichaje genérico

Los productos de fichaje genérico están bien cubiertos y a precio bajo. Según las fuentes secundarias consultadas, casi todos se apoyan en GPS, dirección IP o reconocimiento facial, y la queja más repetida es que la geolocalización falla [R]. El plan no encontró, en las búsquedas hechas, un producto que combine nivel de garantía, trabajo sin red, placa por centro y configuración por línea, pero eso es una ausencia en esas búsquedas y no una prueba de que no exista [NV], y las piezas sueltas ya se anuncian: FacilityApps junta NFC, QR, GPS, terminal, trabajo sin red y listas de control [R], TimeTac junta NFC, trabajo sin red, ISO 27001 y DATEV [V], y Kronjop declara hash encadenado y sello RFC 3161 [R]. Por eso OpskrOn no presenta una tabla comparativa de competidores que no puede sostener, y los tres nombres anteriores solo documentan que las piezas sueltas ya existen.

La diferencia que sí puede sostener es de método:

* El fichaje genérico responde sobre todo a «quién» con una credencial de usuario y a «dónde» con una posición del móvil. OpskrOn separa quién, dónde y cuándo, y pide factores distintos para cada uno.
* La posición del móvil es un indicio y no una medida. OpskrOn la toma solo en el instante del evento y la trata como una señal más, nunca como la prueba.

### 4.3 Lenguaje comercial permitido

OpskrOn promete lo que el diseño puede sostener y lo dice así: «evidencia de presencia con un nivel de garantía», «el registro es íntegro, no consta alteración posterior», «objetivos de entrega medidos y publicados» y «complemento de su evaluación de riesgos». No presenta ninguna capa como definitiva, no ofrece que el fraude desaparezca y no asegura el cumplimiento legal del cliente. La sección 15 completa lo que no promete.

## 5. Arquitectura de oferta: una propuesta de equivalencias

Hoy conviven cuatro vocabularios en la documentación: las **capas** Flow, Pulse y Veritas (de la arquitectura de marca), las **líneas** L1 a L6 (lo que se vende), los **niveles de garantía** G1 a G5 (lo que respalda cada evento) y los **planes** Esencial, Reforzado y Crítico (cómo se empaqueta el grado). A eso se suman los niveles comerciales de hardware del Blueprint (Liviano, Industrial y Crítico), que usan la palabra «Crítico» con otro significado. Una auditoría de coherencia detectó que ningún documento los cruza.

> **PROPUESTA pendiente de aprobación.** La tabla siguiente es una propuesta de trabajo. Ningún documento del repositorio la ha aprobado, y su adopción exige la decisión del propietario, la actualización de las instrucciones del proyecto y la revisión de los textos públicos.

![Arquitectura de oferta propuesta: capas, líneas, modelos de captura, niveles de garantía y planes. Propuesta pendiente de aprobación.](diagramas/arquitectura_oferta.svg)

| Plan (propuesto) | Garantía | Modelos de captura | Paquete de hardware | Qué evidencia produce |
|---|---|---|---|---|
| **Esencial** | G1 a G2 | A QR fijo. Con excepción reconocida: B QR rotativo, que es G3 | Sin hardware de OpskrOn, móviles de los trabajadores | Presencia con integridad del libro y detección por reglas |
| **Reforzado** | G3 a G4 | B QR rotativo, C placa NFC y móvil, D terminal con tarjeta, G puente de cuadrilla (G3), H PDA | Placas NFC por sede, tablet o terminal fijo (hoy llamado Industrial) | Presencia física con contador y código de autenticación de la placa |
| **Crítico** | G5 | E ancla local y F corroboración externa sumados a C, D o H | Terminales gestionados, sello externo, PDAs, opción de custodia por contrato (hoy llamado Crítico o HaaS) | G4 más ancla local, señales independientes y sello |

| Línea | Capa principal | Se vende por grado | Notas de equivalencia |
|---|---|---|---|
| L1 Presencia y jornada | Flow, con vistas en vivo en Pulse | Sí, por zona | Es la línea que produce evidencia de presencia y define el plan |
| L2 Rondas y puntos de control | Flow, alertas en Pulse | Sí, por punto | Reutiliza la misma placa que L1 |
| L3 Órdenes y mantenimiento | Flow, actas firmadas en Veritas | Hereda el de L1 | Los activos usan QR o placa NFC |
| L4 Turnos y cuadrantes | Flow | Hereda el de L1 | El cruce con fichajes nunca bloquea |
| L5 Visitantes y accesos | Flow | Hereda el de L1 | Incluye pases temporales de 1 a 24 horas |
| L6 Seguridad y emergencias | Flow y Pulse | **No** | Desactivada por defecto. Los grados miden presencia, no la fiabilidad de una alerta |

**Reglas de lectura de la tabla.**

* Las **capas** ordenan producto y marca: Flow para lo operativo, Pulse para lo que se ve en vivo y Veritas para la seguridad y la auditoría. El libro inmutable pertenece a Veritas según el documento de marca y al Core según el Blueprint, una decisión abierta que esta propuesta no resuelve.
* Los **planes** agrupan niveles de garantía y se aplican por zona, no por cliente: una oficina puede estar en Esencial y una zona de caja en Reforzado.
* Los **niveles comerciales de hardware** del Blueprint pasan a ser el paquete físico del plan y se propone renombrarlos (por ejemplo Básico, Industrial y Gestionado) para que «Crítico» designe solo el plan y el grado G5.
* Los cinco modelos numerados de las instrucciones del proyecto corresponden aproximadamente a A o B (móvil personal), D (kiosco con NFC), G (puente de cuadrilla) y H (PDA). Los exteriores con protección IP68 son una variante del modelo C.
* Los precios del plan de negocio (base por cliente, cuota por sede y por trabajador activo) son hipótesis sin respaldo de clientes y no figuran aquí [por definir].

## 6. Las seis líneas de servicio

Una línea es un servicio que se vende y se activa por separado. Todas comparten el mismo motor: aislamiento entre clientes, dispositivos registrados, libro de eventos de solo inserción, cola sin red, motor de política y alertas. Cada línea tiene un paquete de documentación (resumen, descubrimiento, producto y roles, datos y seguridad, puesta en marcha, plan de pruebas, legal, imágenes propuestas) y ninguna está construida. Los 563 casos de prueba escritos para las seis líneas son diseño de pruebas, no resultados.

### 6.1 L1 Presencia y jornada

![Ilustración isométrica de un terminal de pared que lee una tarjeta personal. Imagen de ejemplo creada con IA.](../../dosier/02_presencia.jpg)

**Qué hace.** Convierte cada entrada y salida en un evento verificable. Empareja entradas y salidas, admite pausas configurables y una regla de desplazamiento entre sedes, y avisa de las entradas sin salida. Incluye puntuación de confianza con motivos y cola de revisión, correcciones por adición con autor y motivo, portal del trabajador, texto informativo versionado con aceptación, exportación del registro y paquete verificable para la Inspección, y gestión de dispositivos con revocación. Incluye también el alta de trabajadores temporales con caducidad y autorizante registrado, que es la pieza mínima de las suplencias.

**Quién la usa.** El operario ficha y consulta su propio registro. El supervisor ve quién está dentro y resuelve las entradas sin salida. El dispatcher ve qué sedes están cubiertas. El administrador configura sedes, política y altas sin escribir código. Representación de los trabajadores y auditor temporal tienen vistas de solo lectura.

**Qué la hace segura.** Firma de dispositivo en cada evento, validación en el servidor del código de autenticación de la placa y de su contador, hash calculado en el servidor, hora con calidad marcada, reglas de anomalía y revisión humana de lo dudoso.

**Sus límites.** No calcula salarios, pluses, horas extra pagables ni cotizaciones. Entrega horas registradas como suma de eventos, con sus marcas. No usa biometría, no sigue la posición de forma continua y no toma foto ni vídeo en cada fichaje. Una amenaza persiste hasta el grado más alto: el compañero que ficha por otro. El producto la detecta con reglas y no la elimina. En iPhone el nivel es inferior mientras no exista un contenedor nativo.

![Flujo principal de L1, del toque a la exportación, con y sin red.](../../paquetes_lineas/L1_presencia_jornada/diagramas/diagrama_flujo.svg)

### 6.2 L2 Rondas y puntos de control

![Una mano acerca el móvil a una placa NFC en la pared de un pasillo, como en un punto de control. Imagen de ejemplo creada con IA.](../../dosier/fotos/dosier_rondas.jpg)

**Qué hace.** Define rutas de puntos de control con orden, ventanas de tiempo y tiempos mínimos y máximos entre puntos. El trabajador toca una placa en cada punto, el sistema compara lo ocurrido con lo planificado y avisa cuando una ronda no empieza, se interrumpe, se hace tarde o en ráfaga. Cada punto puede pedir foto, lista de comprobación o lectura numérica. El informe de ronda para el cliente final lleva una huella verificable.

**Quién la usa.** Vigilantes, técnicos de mantenimiento preventivo, personal de limpieza con rondas por zona y operadores de facility. El supervisor ve las rondas en vivo, el dispatcher reasigna las rondas no atendidas y el administrador diseña rutas, reglas y destinatarios.

**Qué la hace segura.** Reutiliza la placa del modelo C con mensaje con contador y código de autenticación, validado en el servidor. El evaluador de plazos corre en el servidor, de modo que una ronda no iniciada abre un aviso aunque el móvil no conecte. Los avisos tienen destinatarios, escalado y acuse de recibo.

**Sus límites.** No es un sistema de alarma, ni una central receptora, ni un servicio de vigilancia, y no garantiza que alguien responda a tiempo. La Ley 5/2014 de Seguridad Privada puede afectar a las rondas de vigilancia, y la frontera sobre quién puede activar la plantilla de vigilancia exige revisión jurídica antes de ofrecerla. No hay seguimiento continuo ni ranking individual de trabajadores. Una ruta con puntos frecuentes reconstruye el itinerario de una persona, por lo que la retención de la evidencia de ronda está [por definir].

![Flujo de una ronda en L2.](../../paquetes_lineas/L2_rondas_puntos_control/diagramas/diagrama_flujo_ronda.svg)

### 6.3 L3 Órdenes y mantenimiento

![Un técnico con guantes consulta una tableta junto a un equipo de climatización que lleva una placa NFC. Imagen de ejemplo creada con IA.](../../dosier/fotos/dosier_mantenimiento.jpg)

**Qué hace.** Gestiona órdenes correctivas, preventivas, de inspección y de seguimiento, sin costes. Una orden recorre nueve estados con puertas validadas en el servidor, y la asignación depende de la sede y de la cualificación. La ejecución se guía con una tarjeta de acción única, fotos con marcadores, mediciones y una calculadora de dosificación. Los activos se identifican con QR o placa NFC, y los manuales se descargan cifrados con su huella SHA-256 comprobada. Los pasos se leen en voz alta, solo lectura. Al cerrar se genera un acta PDF firmada, con resguardo provisional sin red y un verificador independiente.

**Quién la usa.** Operarios y técnicos, supervisores y dispatchers. Firma el encargado del cliente. El primer interés está en mantenimiento técnico y facility, donde el cliente final exige evidencia.

**Qué la hace segura.** Una cualificación obligatoria impide iniciar el trabajo, también sin red. La tarjeta de acción única bloquea el avance hasta que se confirma la foto de seguridad. Los manuales alterados se detectan por su huella. Los conflictos de edición sin red se resuelven sin perder eventos, y una orden cerrada solo se reabre dejando rastro.

**Sus límites.** Queda fuera todo lo que sea dinero: nómina, costes y facturación de las órdenes. No incluye inventario avanzado, mantenimiento predictivo, visión por ordenador, análisis por IA de cómo ejecuta el trabajo cada operario ni reconocimiento de voz. La firma cualificada se compraría a un prestador si el cliente la exige. No certifica el cumplimiento de ninguna norma.

![Ciclo de vida de una orden de servicio en L3, con estados y puertas de control.](../../paquetes_lineas/L3_ordenes_mantenimiento/diagramas/ciclo_vida_orden.svg)

### 6.4 L4 Turnos y cuadrantes

![Una tableta muestra un cuadrante de turnos por colores sobre una mesa de trabajo. Imagen de ejemplo creada con IA.](../../dosier/fotos/dosier_turnos.jpg)

**Qué hace.** Planifica quién trabaja dónde y cuándo con una rejilla de una fila por trabajador y una columna por día. Admite tipos de turno nocturnos y partidos, reglas de descanso y de jornada que avisan al planificador, y un cruce con los fichajes de L1 que muestra entradas tarde, salidas anticipadas y diferencias. Cada cuadrante publicado es una versión numerada e inmutable que solo otra versión sustituye. Se puede editar sin red, y la publicación se hace siempre en el servidor.

**Quién la usa.** Supervisores, planificadores, dispatcher y el administrador, que activa el módulo por cliente. OpskrOn ofrece una configuración estándar versionada de tipos de turno y reglas de descanso que el administrador puede modificar. Las reglas son datos versionados, y cada celda se evalúa con la regla vigente en la fecha del turno, citando versión y fuente. El historial dice quién propuso, quién aprobó y cuándo se notificó.

**Sus límites.** Los avisos son orientativos y no certifican cumplimiento legal ni bloquean la publicación. El cruce con L1 nunca bloquea un fichaje. La exportación entrega cantidades y nunca importes, y las ausencias son etiquetas sin saldo ni devengo. No hay optimización automática de turnos: el Reglamento europeo de IA sitúa el empleo entre los usos de alto riesgo, aplicables desde el 2 de diciembre de 2027 según el plan [R], y la representación de los trabajadores tiene derecho a conocer los parámetros de algoritmos que afecten a sus condiciones. La primera versión no incluye contenidos de convenios, solo plantillas de parámetros que el cliente rellena con su fuente. Un cuadrante es evidencia de lo planificado, no del trabajo realizado.

![Flujo del cuadrante de L4, del borrador a la publicación y el cruce con L1.](../../paquetes_lineas/L4_turnos_cuadrantes/diagramas/diagrama_flujo_cuadrante.svg)

### 6.5 L5 Visitantes y accesos

![Una tableta de recepción y una acreditación sobre un mostrador, junto a unos tornos. Imagen de ejemplo creada con IA.](../../dosier/fotos/dosier_visitantes.jpg)

**Qué hace.** Registra quién entra a una sede, a quién visita, cuándo y cuándo sale. Admite preregistro por el anfitrión, registro en el momento en una tablet de recepción o en el móvil del visitante, lista de presentes consultable sin red en su último estado y pase de lista de emergencia con vía manual. Emite **pases temporales de 1 a 24 horas** para suplencias urgentes, con autorizante inmutable, caducidad y revocación inmediata cuando hay red.

**Quién la usa.** Recepción, anfitriones, el administrador del cliente que autoriza los pases y el supervisor. Tiene más peso en obra con subcontratas, industria con contratistas, hospitales, centros sociosanitarios, hoteles y oficinas con zonas restringidas.

**Qué la hace segura.** Cada pase deja en el libro quién lo autorizó. El pase caduca por diseño. La identificación sigue la política del cliente, con el nombre declarado por defecto y exhibición de documento sin copia como opción. La foto del visitante está desactivada por defecto y solo se activa con una marca de plataforma y una declaración del cliente de que ha hecho su evaluación de impacto.

**Sus límites.** No abre puertas, tornos ni cerraduras: registra y valida, no acciona. No verifica altas en la Seguridad Social, contratos ni formación, solo registra la declaración del cliente y la aceptación del sustituto. No ofrece reconocimiento facial ni biometría, ni cribado frente a listas externas. Trata datos de personas sin relación laboral con el cliente, por lo que la minimización es parte del diseño. Apoya el recuento en una evacuación sin sustituir el plan de emergencia del cliente.

![Flujo del pase temporal en L5.](../../paquetes_lineas/L5_visitantes_accesos/diagramas/flujo_pase_temporal.svg)

### 6.6 L6 Seguridad y emergencias: desactivada por defecto

**Qué hace.** Es el apoyo al trabajador solitario. Combina cuatro mecanismos que el cliente puede mezclar: un aviso de inactividad (el trabajador abre una sesión con duración prevista y debe confirmar que está bien antes de que venza), un check in periódico, un botón SOS con pulsación sostenida y ventana de cancelación, y un aviso de caída que queda definido como modo reservado y no se implementa. Detrás hay una cadena de alerta: sesión, plazo en el servidor, notificación por varios canales, acuse de una persona y escalado a la siguiente si nadie responde. La cadena es la parte difícil del producto.

**Quién la usa.** El trabajador solitario con un móvil de empresa o un terminal, un responsable de respuesta designado por el cliente que recibe y acusa las alertas, el administrador que mantiene los contactos y la dirección o prevención de riesgos, que decide el perfil de riesgo.

**Qué la hace segura.** El servidor mantiene un plazo vivo por sesión, de modo que si vence abre una alerta aunque el móvil no vuelva a conectar (falla avisando y no en silencio). Cada alerta se intenta por más de un canal y a más de una persona, y ningún recibo de entrega sustituye al acuse de una persona. El estado de la protección se muestra con claridad, incluida su degradación, y no se inicia una sesión si la comprobación previa falla. Cada sesión, confirmación, notificación, acuse y cierre queda en el libro.

**Sus límites.** No es una central receptora de alarmas, no es un sistema de alarma certificado, no llama a los servicios de emergencia y no verifica nada por sí misma. La Ley 5/2014 reserva esa actividad a empresas de seguridad privada [V], y OpskrOn no pretende serlo. No promete que una alerta llegue, que alguien responda, que no haya falsas alarmas ni que detecte caídas. Posición solo al iniciar la sesión y al activar un SOS. No sustituye la evaluación de riesgos del cliente ni su plan de emergencia, y el recurso a servicios externos no exime al empresario de su deber de protección [V].

**Puerta de activación.** L6 se enciende solo con cuatro llaves a la vez, ninguna al alcance del cliente por sí sola: el indicador de plataforma, que solo cambia el superadministrador con un segundo aprobador, el registro de activación firmado, el contrato específico de L6 aceptado además de los Términos, y una política de protección publicada con al menos dos canales y dos personas verificadas. Sin cualquiera de las cuatro, la interfaz no muestra los mandos de L6 y la API rechaza abrir sesiones. La puerta del producto reúne 26 condiciones verificables, entre ellas dictámenes jurídicos, una póliza con cobertura confirmada, pruebas de entrega medidas, una prueba de penetración externa y la retirada de textos públicos que prometan más de lo permitido. **Hoy las 26 condiciones están sin cumplir.** El plan admite como primera salida solo el aviso de inactividad, tras una fase interna y un piloto en paralelo con el procedimiento del cliente.

L6 no se vende por grado de garantía. Esos grados miden evidencia de presencia, no la fiabilidad de una alerta.

![Cadena de alerta de L6 con modos de fallo.](../../paquetes_lineas/L6_seguridad_emergencias/diagramas/cadena_alerta_modos_fallo.svg)

## 7. Los ocho modelos de captura

### 7.1 Qué son y la idea de no depender solo del móvil

Un **modelo de captura** es la forma física de obtener la evidencia de presencia. Hay ocho, de la A a la H, cada uno con un nivel de garantía asociado. La línea decide qué se registra y el modelo decide cómo se capta. Un cliente combina modelos por zona, con una garantía mínima configurable por zona.

El diseño parte de una idea: **el móvil personal no puede ser el único camino**. Un iPhone no lee placas NFC desde el navegador: según las fuentes consultadas la lectura web solo funciona en Chrome para Android y, según algunas, en Samsung Internet [R], y caniuse y MDN dan versiones distintas de Chrome. Es una limitación del cliente web y no de la placa: un contenedor nativo la resuelve, y COREDINATE declara NFC en iOS con su aplicación nativa [V] y CleanManager lo ofrece nativo [R]. Obligar a usar el móvil personal es una práctica que la jurisprudencia citada por un agente desaconseja [R]. Y un dispositivo de la empresa, instalado en un sitio, aporta lugar con más fiabilidad que un teléfono que viaja. Por eso la oferta incluye terminal fijo con tarjeta, PDA, puente de cuadrilla y fichaje asistido, y el cliente debe documentar una alternativa real sin coste para el trabajador.

| Modelo | Qué es | Garantía | Cuándo se elige |
|---|---|---|---|
| **A** QR fijo | Código impreso en la pared que el móvil escanea | G1, con riesgo declarado | Respaldo, iPhone, puntos sin placa, riesgo bajo |
| **B** QR que cambia | Código rotativo que muestra una pantalla del centro | G3 | Centros con tablet, donde el QR fijo se queda corto |
| **C** Placa NFC y móvil | Placa en la pared que el móvil toca | G4 en Android con Chrome, inferior en iPhone | Muchos centros pequeños y desplazamientos, es el modelo prioritario |
| **D** Terminal con tarjeta | Terminal fijo con NFC y tarjeta personal | G4, G5 con corroboración | Acceso fijo y plantilla estable, evitar el móvil personal |
| **E** Ancla local | Nodo del centro que co firma por la red local | G5 | Centros con red local estable y exigencia máxima, funciona sin internet |
| **F** Señales del cliente | Alarmas, armarios de llaves, control de accesos, sensores | Se suma y sube el nivel | Cuando el cliente ya tiene esos sistemas y se quiere corroborar |
| **G** Puente de cuadrilla | El supervisor recoge los toques por Bluetooth o NFC local | G3 | Cuadrillas con supervisor presente y mala cobertura |
| **H** PDA rugerizada | PDA con escáner, NFC nativo y firma táctil | G4 | Vigilancia nocturna, guantes, entornos hostiles, sin móvil |

### 7.2 Los modelos, uno a uno

**A, QR fijo.** Es el más barato y el más débil: casi no prueba nada porque se puede fotografiar y reenviar. Se reserva para el grado G1 con el riesgo declarado, como respaldo para quien tiene un iPhone o donde no se puede colocar una placa. Cubre la integridad posterior y la repetición simple, y deja abiertos el QR fotografiado, el GPS falso y el préstamo del móvil.

![Modelo A: un código QR impreso y pegado junto a una puerta, con un carro de limpieza al fondo. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_a_qr_fijo.jpg)

**B, QR que cambia.** Una pantalla del centro muestra un código que caduca en segundos, de modo que haber visto la pantalla hace poco es lo que se demuestra. Resuelve el QR fotografiado, aunque no el reenvío en vivo. Necesita una tablet por centro y se degrada si la pantalla no valida sin red.

![Modelo B: una tableta sobre un mostrador muestra un código QR que cambia. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_b_qr_cambia.jpg)

**C, placa NFC y móvil.** La pieza principal. La placa lleva un chip NTAG 424 DNA que genera un mensaje único en cada toque, con un contador de 24 bits que llega a 16.777.215 sin dar la vuelta y un código de autenticación que solo produce quien tiene la clave. Es un código simétrico, no una firma digital, y por tanto no ofrece no repudio. La aplicación añade posición, hora y la firma de su propio dispositivo, y el servidor valida todo y rechaza contadores repetidos. El coste de material por centro se detalla en la sección 12. No se encontró una etiqueta de este chip con antimanipulación en ShopNFC ni en rfid.it [V]. Identiv la declara en una ficha de abril de 2026 y Tageos ofrece sellos antimanipulación con un chip que no se contrastó con SUN, sin distribución europea ni stock confirmados [R], y falta pedirles presupuesto. Mientras tanto la protección física se resuelve con cubierta atornillada, ocultación del punto y reglas de anomalía. La amenaza residual es el relé en vivo, en el que un trabajador toca la placa y envía el mensaje a un compañero que lo presenta desde otro sitio.

![Modelo C: una mano acerca el móvil a una placa NFC junto al tirador de una puerta. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_c_placa_nfc.jpg)

**D, terminal fijo con tarjeta personal.** Una tablet con NFC o una PDA en modo kiosco queda fijada en el acceso del centro, y cada trabajador lleva una tarjeta. El lugar lo aporta el terminal, que es de la empresa, y la persona la aporta la tarjeta. No hace falta ningún servidor en el local: el terminal habla con la nube y guarda los toques en una cola cifrada si no hay red. Elimina la dependencia del móvil personal. Su punto débil es que la tarjeta se puede prestar, y se mitiga con un PIN en el terminal y con reglas de anomalía.

![Modelo D: un terminal fijo de pared con pantalla y teclado lee una tarjeta. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_d_terminal_tarjeta.jpg)

**E, ancla local.** Un pequeño nodo en el centro co firma el evento por la red local y demuestra el alcance a un nodo físico, también sin internet. Es el grado más alto, exige un certificado HTTPS local válido y entra en la segunda fase del plan.

![Modelo E: un pequeño nodo con antenas conectado a un conmutador de red en un cuarto técnico. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_e_ancla_local.jpg)

**F, señales independientes del cliente.** Corrobora sin depender del móvil: el desarmado de una alarma con código personal, la retirada de una llave de un armario inteligente, una credencial en un control de accesos o un sensor. No es un método principal: se suma a otro y sube el nivel. La cobertura real de cada fabricante está sin verificar [R], y la telemática de vehículos o el vídeo se descartan por su riesgo laboral.

![Modelo F: el teclado de una alarma y un armario de llaves con indicadores luminosos, sistemas del cliente que aportan señales independientes. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_f_senales_cliente.jpg)

**G, puente de cuadrilla.** El supervisor recoge los toques de su cuadrilla por Bluetooth o NFC local y los sube cuando hay red. Sirve donde no hay cobertura y no se lleva móvil. El navegador de iPhone no admite Bluetooth web. Reserva normativa: una sola fuente secundaria (Genbeta) dice que, según el borrador del real decreto de registro digital, solo la persona trabajadora registraría su jornada con su identificación digital [R, fuente única]. Si se confirma tal cual, el fichaje asistido y el puente de cuadrilla necesitarían otra base jurídica o quedarían como excepción documentada, y por eso este modelo no debe venderse como estándar hasta que lo revise un laboralista.

![Modelo G: una cuadrilla de limpieza uniformada y una supervisora con chaleco y móvil en la mano. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_g_puente_cuadrilla.jpg)

**H, PDA rugerizada.** Para vigilancia nocturna, guantes y entornos hostiles. La lectura de NFC es nativa, lo que permite validaciones más ricas que en el navegador. Es el modelo de las zonas críticas donde un móvil no es viable.

![Modelo H: una PDA rugerizada que escanea una etiqueta en un pasillo industrial. Imagen de ejemplo creada con IA.](../../dosier/fotos/modelo_h_pda.jpg)

### 7.3 Los niveles de garantía G1 a G5

| Nivel | Composición | Cubre en gran medida | Deja abierto |
|---|---|---|---|
| **G1** | QR fijo, geocerca puntual, firma de dispositivo, hora del servidor | Integridad posterior, repetición simple, edición de eventos | Compartir o fotografiar el QR, GPS falso, préstamo del móvil |
| **G2** | G1 más reglas de anomalía, puntuación de confianza, cuadrante como contexto, cola de revisión | Fraude casual por detección | Todo lo que exige presencia física |
| **G3** | QR rotativo con ventana corta, firma y geocerca | QR fotografiado o compartido | Reenvío en vivo, préstamo del móvil |
| **G4** | Placa NFC con mensaje dinámico, con variante antimanipulación (pendiente de presupuesto), más firma de dispositivo | Clonado, repetición y fichar desde casa | Relé en vivo, préstamo del móvil, etiqueta recolocada |
| **G5** | G4 más ancla local, corroboración independiente, terminales gestionados con atestación y sello externo | Reenvío, GPS falso, emulador y root (en nativo) | Cesión voluntaria de credenciales y colusión humana |

Tres amenazas persisten hasta G5 porque la criptografía no las resuelve: el compañero que ficha por otro, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es la detección, la auditoría y la separación de funciones. El nivel mínimo se configura por zona. El diseño propone G2 como estándar, y G3 o G4 como reforzado, y recomienda exigir al menos G3 para el registro de jornada donde sea viable. Esas cifras de cobertura por nivel son estimaciones sin datos medidos [NV].

### 7.4 El recorrido de un evento de presencia

El diagrama muestra cómo un toque de placa se convierte en evidencia, con y sin red.

![Recorrido de un evento de presencia: toque, firma, cola, validación, libro y sello.](diagramas/recorrido_evento.svg)

## 8. Funcionalidades por rol y funcionamiento sin red

### 8.1 Por rol

| Rol | Qué hace | Qué ve | Qué no puede hacer |
|---|---|---|---|
| **Operario** | Ficha, recorre rondas, ejecuta órdenes, consulta su cuadrante y su propio registro, pide correcciones | Su registro, sus tareas y manuales descargados | Editar eventos ni ver los de otros |
| **Supervisor** | Ve quién está dentro, resuelve entradas sin salida, revisa eventos dudosos, atiende alertas, corrige con motivo, ficha en asistencia, recoge toques de una cuadrilla | Su zona o cuadrilla, la cola de revisión | Borrar ni editar: toda corrección es un evento nuevo |
| **Dispatcher o call center** | Ve qué sedes están cubiertas ahora, reasigna rondas y órdenes no atendidas | Cobertura y avisos de todo el cliente | Configurar política ni dar de alta personas |
| **Administrador del cliente** | Configura sedes, zonas, política, plantillas y cuadrantes, da de alta trabajadores y dispositivos, emite pases, revoca dispositivos y ordena el borrado local, exporta el registro, abre el acceso de un auditor temporal | Todo su cliente y la auditoría de sus cambios, con vista previa del impacto de cada cambio de política, con vigencia futura y sin efecto retroactivo | Cambiar el pasado ni ver otros clientes |
| **Superadministrador de plataforma** | Opera el servicio, mantiene las plantillas estándar, activa módulos por cliente, revoca dispositivos | Salud de la plataforma y de los canales | Responder emergencias de un cliente ni acceder a sus datos de negocio. L6 exige un segundo aprobador |

Además hay dos vistas de solo lectura: el **auditor o inspector temporal**, con acceso limitado en el tiempo y verificador de hashes, y la **representación de los trabajadores**. Un cliente final con alcance restringido, como un hospital que ve el informe de limpieza, se resuelve con un usuario de alcance limitado, y el modelo exacto de clientes federados está abierto.

### 8.2 Funcionamiento sin red

Toda decisión de diseño se plantea primero con la pregunta de qué ocurre sin red.

* **Qué sigue funcionando.** Fichar, tocar una placa, recorrer una ronda, ejecutar una orden con sus manuales descargados, ver la lista de presentes en su último estado y editar un cuadrante. El evento se guarda en una cola cifrada y se envía al volver la conexión, con reintentos idempotentes.
* **La hora.** Con red, el dispositivo pide al servidor un ancla firmada con hora y valor único y guarda su contador monótono. La hora de un evento sin red es la del ancla más el intervalo monótono. Si el dispositivo se reinicia sin red, el evento queda «no anclada», y si el reloj es incoherente, «sospechosa». Cada cliente define una antigüedad máxima aceptada y, superada, el evento va a cuarentena. Los informes muestran siempre la calidad del tiempo.
* **Qué espera.** La validación del código de la placa y de la firma se hace en el servidor al sincronizar. La corroboración externa llega después y sube el nivel, pero su ausencia no lo anula.
* **Qué no puede hacerse sin red.** Una revocación no surte efecto hasta que el dispositivo conecte, y los eventos anteriores a ella se aceptan como «retenidos» y se revisan. Un cuadrante nunca se publica sin red, y los avisos no llegan. L6 degrada de forma declarada y no inventa protección.

![Ilustración isométrica de un móvil, una cola cifrada, una nube y un servidor: el evento espera hasta recuperar la red. Imagen de ejemplo creada con IA.](../../dosier/05_offline.jpg)

![Un trabajador mira un móvil con poca cobertura en un pasillo técnico. Imagen de ejemplo creada con IA.](../../dosier/fotos/dosier_sin_internet.jpg)

## 9. Seguridad, explicada por capas

La seguridad de OpskrOn no descansa en una sola pieza. Son capas que se complementan, de modo que si una falla las demás limitan el daño o dejan rastro. Todo lo que sigue es diseño, escrito y revisado, pero sin código que lo implemente.

![Capas de seguridad de OpskrOn, de la separación entre clientes al sellado externo.](diagramas/capas_seguridad.svg)

### 9.1 Las capas

1. **Aislamiento entre clientes.** Todo registro lleva el identificador de su cliente y el aislamiento lo impone la propia base de datos, no solo la aplicación. El identificador se lee de un dato firmado de la sesión, y ningún dispositivo envía el suyo como dato de confianza. Una tabla sin política de aislamiento no se incorpora, y cada migración incluye una prueba con dos clientes. *Protege contra que un cliente vea los datos de otro.*
2. **Libro de eventos inmutable con el hash en el servidor.** Cada evento guarda el hash del anterior. La tabla es de solo inserción: se retiran los permisos de modificar y borrar y un disparador rechaza esas operaciones. El hash lo calcula el servidor, hay una cadena por dispositivo y otra por cliente, y cada cierto tiempo la raíz de un árbol de hashes se envía a una autoridad de sellado externa. Una verificación periódica recalcula la cadena y la compara con cabeceras guardadas fuera del proveedor principal. *Protege contra la alteración o el borrado posterior.* Un límite honesto: quien administre la base de datos con permisos totales puede saltarse esas barreras, y por eso existe la copia externa.
3. **Firmas y claves.** Cada dispositivo firma sus eventos con una clave que no se puede exportar. Se propone una firma asimétrica por dispositivo y no el código simétrico del Blueprint, porque una clave simétrica no puede ligarse a un hardware en un navegador, a la espera de aprobación. Cada placa NFC tiene claves propias derivadas de una maestra. *Protege contra la suplantación de un dispositivo y la clonación de una placa.* Límites: el código de la placa es simétrico y no prueba quién lo produjo, y la política de custodia de la clave maestra está sin escribir.
4. **Dispositivos registrados y revocables.** Un dispositivo se da de alta con un código de un solo uso, queda pendiente hasta su aprobación y puede pasar a revocado con motivo y autor. Se rechaza y se registra toda petición de un dispositivo no registrado o revocado. *Protege contra el uso de equipos no autorizados.*
5. **Kill switch.** El administrador del cliente o el superadministrador revoca un dispositivo y ordena el borrado local. Puede elegir entre «vaciar la cola y borrar», que conserva los eventos pendientes, y «borrar ya». *Protege contra la pérdida o el robo de un equipo.* Límite que el producto debe decir con claridad: en una aplicación web borra los datos del sitio, no todo el dispositivo, y no surte efecto hasta que el equipo se reconecte. El plazo máximo del «inmediato» está [por definir].
6. **Auditoría.** Las acciones administrativas (cambios de política, altas, revocaciones, pases, activaciones) quedan en un registro inmutable con autor y motivo. El cliente puede dar a un auditor un acceso temporal de solo lectura y un paquete exportado con un verificador independiente. *Protege contra abusos internos y facilita la verificación por un tercero.*
7. **Protección de datos.** La posición se toma solo en el instante del evento. La biometría está desactivada por defecto. El libro contiene un seudónimo y no el nombre del trabajador, y sus datos personales viven en una tabla separada y cifrada que se puede borrar al terminar el plazo de conservación. Es una propuesta [NV] que debe validar un abogado. *Protege la intimidad y permite suprimir sin romper el libro.*
8. **Cifrado de documentos y manuales.** Los manuales se guardan cifrados, su huella SHA-256 se registra en la base de datos y el dispositivo la comprueba al descargarlos. La cola local de eventos también está cifrada. *Protege contra la manipulación de documentos y la lectura de datos de un equipo perdido.*

Las comprobaciones antes de aceptar cambios de código (pruebas de aislamiento, análisis de secretos y dependencias, inventario de licencias y una prueba de penetración externa antes del plan Crítico) están propuestas en el catálogo de reutilización y no se han ejecutado.

### 9.2 Lo que OpskrOn NO puede garantizar

* **Quién sostenía el dispositivo.** El libro prueba integridad, no autenticidad. El compañero que ficha por otro, el préstamo voluntario de un móvil o de una tarjeta y la colusión con un supervisor persisten hasta el grado más alto.
* **Un relé en vivo.** Quien toca una placa y reenvía el mensaje a un cómplice no se detecta de forma concluyente con un navegador.
* **El equipo del trabajador.** Una aplicación web no detecta si el móvil tiene permisos de administrador, si es un emulador o si la ubicación es simulada, y no tiene atestación. Eso solo se cubre con una aplicación nativa o un contenedor, que es una decisión abierta.
* **La hora de cada fichaje sin red.** El sello externo prueba que el libro existía antes de cierta hora, no la hora de cada toque.
* **La entrega de avisos.** Las redes móviles, los operadores de mensajes y los servicios de notificación del sistema no están bajo control de OpskrOn.
* **El valor probatorio.** Lo que valga un registro ante un tribunal o la Inspección lo decide quien juzga.

| Amenaza | G1 | G2 | G3 | G4 | G5 |
|---|---|---|---|---|---|
| Fichaje por compañero | Abierta | Parcial | Parcial | Parcial | Parcial |
| QR compartido o fotografiado | Abierta | Abierta | Cubierta | Cubierta | Cubierta |
| GPS simulado | Abierta | Parcial | Parcial | Parcial | Cubierta |
| Préstamo del dispositivo | Abierta | Parcial | Parcial | Parcial | Parcial |
| Reenvío en vivo | Abierta | Abierta | Parcial | Parcial | Cubierta |
| Emulador o root | Abierta | Abierta | Abierta | Abierta | Cubierta (solo nativo) |
| Repetición de mensajes | Cubierta | Cubierta | Cubierta | Cubierta | Cubierta |

Estas valoraciones son estimaciones de un agente de investigación, sin datos medidos [NV]. «Parcial» significa que el sistema lo detecta o lo dificulta, no que lo impide.

## 10. Garantías: tres sentidos que no deben confundirse

La palabra «garantía» tiene en OpskrOn tres significados distintos, con responsables y marcos diferentes. Mezclarlos es una fuente de malentendidos comerciales y jurídicos, por lo que este documento los separa siempre.

| Sentido | Qué responde | Quién decide | Estado |
|---|---|---|---|
| **Garantía de la evidencia** (niveles G1 a G5) | Cuánto respalda un evento concreto su presencia | El diseño técnico y la política del cliente por zona | Diseñada, sin implementar |
| **Garantía de hardware** | Qué ocurre si una placa, un terminal o una tarjeta sale defectuosa | Contrato de OpskrOn con el cliente y de OpskrOn con el fabricante | Propuesta, plazos [por definir] |
| **Garantía y soporte del servicio** | Disponibilidad del software, tiempos de respuesta y asistencia | Contrato de servicio y niveles de soporte | Propuesta, cifras [por definir] |

### 10.1 Garantía de la evidencia

Los niveles G1 a G5 de la sección 7.3 no son una garantía legal ni una promesa de resultado. Son una **etiqueta técnica** que acompaña a cada evento y dice con qué factores se obtuvo. Cada evento lleva además una **puntuación de confianza** de 0 a 100 en tres bandas, con motivos legibles. Es un índice ordinal y no una probabilidad calibrada, y sus pesos deben ajustarse en un piloto. Una puntuación baja abre una revisión humana y nunca declara fraude por sí sola. La baja un salto de ubicación imposible, una firma que no coincide con el dispositivo registrado o un contador de placa ya visto sin justificación. La sube un QR rotativo válido, un código de placa correcto, la co firma de un ancla local o una corroboración externa.

Lo que garantiza este sentido: que el cliente sabe qué respaldo tiene cada registro y por qué. Lo que no garantiza: que el registro sea veraz, que se acepte ante un tribunal o ante la Inspección, ni que el cliente cumpla la ley.

### 10.2 Garantía de hardware

**Marco aplicable.** La garantía legal de consumo del texto refundido de la ley de consumidores protege a personas físicas que actúan fuera de su actividad y a ciertas entidades sin ánimo de lucro [V]. Una empresa de limpieza que compra placas para sus centros no es consumidora. Entre empresas rige el contrato y, de forma supletoria, el Código Civil, con la responsabilidad del vendedor por vicios ocultos que se extingue a los seis meses desde la entrega [V]. Si el comprador compra para revender, como un instalador, el Código de Comercio añade plazos mucho más cortos para reclamar [V]. Por eso OpskrOn necesita una garantía contractual propia, escrita y con procedimiento. Una excepción que debe controlarse: un autónomo que compre a título personal o una entidad sin ánimo de lucro podrían quedar protegidos por la garantía de consumo, que no se puede reducir por contrato. Si se vende solo a empresas con actividad económica es una decisión [por definir].

**Propuesta de estructura.** Todo lo siguiente se propone para discusión con el negocio y con abogados.

| Elemento | Propuesta |
|---|---|
| Naturaleza | Garantía contractual de OpskrOn al cliente empresa, sin pretender sustituir la de consumo cuando esta sea aplicable |
| Plazo de placas NFC pasivas | [por definir]. No debe superar la garantía que OpskrOn obtenga de su fabricante |
| Plazo de lectores o terminales revendidos | El del fabricante, trasladado y documentado, con un mínimo [por definir] |
| Remedio | Reposición o reparación sin coste de la pieza defectuosa. Si no hay existencias, abono del precio de la pieza. Sin indemnización más allá del tope contractual [por definir] |
| Aviso de defectos | Carga contractual de avisar tras descubrir el defecto, con plazo [por definir] y revisión jurídica de si es admisible |
| Reposición por vandalismo o pérdida | Fuera de garantía, con tarifa publicada [por definir] |
| Envío | Coste y cobertura geográfica [por definir] |

**Exclusiones previstas.** Vandalismo, instalación distinta de la indicada, desgaste normal, manipulación del chip o apertura de la placa (que además dispara la revocación en el sistema) y fuerza mayor. Los daños consecuentes (pérdida de datos, sanciones, horas no registradas) se limitan por importe. La limitación no puede excluir el dolo [V], y la exclusión de la negligencia grave debe revisarla un abogado [NV].

**Reposición.** El cliente abre un caso con el identificador de la placa, el sistema asocia chip, lote y fecha de entrega, se hace un triaje, se provisionan las claves de la pieza nueva antes del envío y, al instalarla, se revoca la antigua con el autor registrado en el libro.

### 10.3 Garantía y soporte del servicio

**Disponibilidad.** No existe un estándar obligatorio. Lo que OpskrOn prometa debe depender de lo que pueda sostener, incluidos los compromisos de sus proveedores de infraestructura, que no se han verificado [NV]. Por eso este documento no fija ningún porcentaje. Dado que la captura no depende de la red, la disponibilidad que importa al cliente es la de la sincronización, el sellado en el libro y la consola. Se propone separar tres medidas: disponibilidad de la API de sincronización, latencia máxima de sellado de un evento tras recibirlo y disponibilidad de la consola de administración [por definir]. Un retraso por falta de cobertura del cliente se excluye de la medición, pero se informa con transparencia.

**Severidades.** Se proponen cuatro: crítica (nadie puede sincronizar o el libro rechaza eventos válidos), alta (un centro o un cliente degradado), media (función no esencial) y baja (consulta). Los tiempos de respuesta y de resolución son [por definir]. Los créditos de servicio, su escala, su tope y si son el remedio exclusivo también están [por definir], y la cláusula debe decir que no cubren el riesgo legal del cliente por no tener un registro de jornada.

**Niveles de soporte.**

| Nivel | Qué incluye | Estado |
|---|---|---|
| 0 Autoservicio | Base de conocimiento, guías de instalación con fotos, diagnóstico guiado en la consola | Propuesto |
| 1 Remoto | Correo o chat en la ventana contratada, revisión de configuración, rotación de claves, revocación de dispositivos | Horario y tiempos [por definir] |
| 2 Escalado técnico | Análisis de incidencias de sincronización, libro e integraciones | Cuándo se factura [por definir] |
| 3 In situ | Instalación, sustitución o inspección de placas, por OpskrOn o por instalador homologado | Cobertura y tarifa [por definir] |

Los trabajadores no son clientes de soporte de OpskrOn: con miles de trabajadores no es viable atenderlos desde OpskrOn, así que el soporte se presta a los administradores designados por el cliente. La directiva europea de responsabilidad por productos defectuosos, que incluye el software y se aplica a productos puestos en el mercado después del 9 de diciembre de 2026 [R], exige además una revisión jurídica de su alcance.

## 11. Protección de datos y marco legal

Esta sección solo marca y resume. **No es asesoramiento jurídico.** Todo el marco lo debe revisar un abogado en España antes de comercializar nada, y esa revisión es un requisito previo al primer cliente de pago. Los textos de las leyes se leyeron en el BOE en los casos marcados [V]. El resto procede de fuentes secundarias o está sin verificar.

| Tema | Resumen | Marca | Cautela |
|---|---|---|---|
| Registro de jornada | El artículo 34.9 del Estatuto de los Trabajadores exige un registro diario con la hora de inicio y fin de cada persona, conservado cuatro años y a disposición de las personas trabajadoras, su representación y la Inspección | [V] | Sin modificaciones posteriores a 2019 en el texto consolidado leído |
| Real decreto de registro digital | Un proyecto de sistema digital, verificable e inalterable. El Consejo de Estado emitió un dictamen crítico el 23 de marzo de 2026, Trabajo declaró a principios de octubre que esperaba llevarlo al Consejo de Ministros ese mes y las fuentes llegan al 21 de octubre sin aprobación | [R], y [NV] la aprobación | Falta leer el BOE y La Moncloa. Una sola fuente dice que solo el trabajador registraría, lo que afectaría al modelo G |
| Reparto de papeles | El cliente es responsable del tratamiento y OpskrOn encargado, con contrato de encargo conforme al artículo 28 del RGPD | [NV] | Contrato con anexos de seguridad, subencargados y plazos de brecha |
| Base jurídica y finalidad | La base es la obligación legal y no el consentimiento. Los datos del registro no pueden usarse para comprobar la ubicación en cada momento | [V] | Guía de la AEPD de diciembre 2025, que no es norma vinculante |
| Geolocalización | La LOPDGDD exige informar de forma previa, expresa y clara a trabajadores y representantes | [V] | Posición solo al fichar, con texto informativo versionado |
| Móvil personal | El artículo 87 regula solo los dispositivos facilitados por el empleador | [V] | Uso del móvil propio en zona gris. Alternativa obligatoria sin coste para el trabajador |
| Biometría | Categoría especial del RGPD. La guía de la AEPD de noviembre de 2023 exige justificar el uso de biometría, es decir, por qué no bastan tarjetas, claves o proximidad, y no admite el consentimiento como base. Según fuentes secundarias, una sentencia de la Audiencia Nacional de 30 de junio de 2026 la anuló por razones formales | [V] la guía, [R] la nota de la sentencia | La sentencia no valora el fondo. Biometría desactivada por defecto |
| Evaluación de impacto | La geolocalización sistemática figura en las listas de la AEPD | [R] | OpskrOn ofrece una plantilla, el cliente decide |
| Seguridad privada y prevención | La ley reserva a empresas autorizadas las centrales de alarmas, y la ley de prevención mantiene el deber del empresario | [V] | Afecta a L2 y a L6 |
| Normativa de producto | Marcado CE y equipos radioeléctricos, residuos de aparatos, ciberresiliencia, responsabilidad por productos | [R] | Si una placa pasiva cuenta como equipo radioeléctrico o como aparato eléctrico no está resuelto |
| Otros países | España primero. Brasil, Chile, Alemania y otros mercados con fuentes parciales | [R] y [NV] | Abogados locales antes de cualquier venta |

**Qué debe aceptar el cliente en los Términos de Servicio (propuesta).** Que es responsable del tratamiento, de la información previa a los trabajadores y de la consulta a su representación. Que activa geolocalización o cualquier método de presencia solo tras cumplirlo y no activa biometría sin evaluación propia y alternativa. Que ofrece una alternativa real al móvil personal y no sanciona su rechazo. Que la responsabilidad laboral, de contratación y de suplencias es suya, y que OpskrOn es un proveedor de herramientas de trazabilidad. Que los avisos de convenio son orientativos. Que OpskrOn no garantiza el valor probatorio, solo ofrece evidencia con un nivel declarado. Que acepta la política de uso aceptable, que prohíbe la vigilancia desproporcionada, con derecho de OpskrOn a suspender. La aceptación de los Términos se registra por cliente, con versión, fecha y persona.

## 12. Hardware, ecosistema de dispositivos y ciclo de vida

### 12.1 El ecosistema

OpskrOn prevé ofrecer hardware junto al software, con instalación y soporte. Hoy es un catálogo de referencias y una guía, no una línea de producto.

| Elemento | Para qué sirve | Notas |
|---|---|---|
| Placas y etiquetas NFC con chip NTAG 424 DNA | Modelos C, G y H, puntos de ronda y activos | Pegatina y disco antimetal. El disco estaba sin stock el día de la consulta [V]. Sobre metal hace falta un separador de ferrita [R] |
| Tarjetas personales | Modelo D y H | Tarjeta de PVC con el mismo chip, o tarjeta de gama superior con módulo seguro en el terminal |
| Terminales fijos | Modelo D | Tablet Android con NFC en modo kiosco, con soporte antimanipulación, alimentación continua y conectividad |
| PDAs rugerizadas | Modelo H y vigilancia | Gama baja en modo kiosco, con escáner y firma táctil |
| Ancla local | Modelo E | Nodo de red local que co firma |
| Móviles y tablets de empresa | Supervisores, puente de cuadrilla, alternativa al móvil personal | Del cliente |
| Lectores USB y ordenadores de provisión | Herramienta propia de OpskrOn para configurar placas | No se pueden configurar las claves desde el navegador del trabajador |
| Soportes, cubiertas y precintos | Fijación y protección física | Cubierta transparente atornillada. Sin presupuesto aún |

**Costes verificados.** Una etiqueta de pared con este chip cuesta entre 0,79 y 1,08 euros en el tramo de cien unidades, y las tres etiquetas de un centro entre 2,4 y 3,2 euros sin IVA [V], con precios de dos tiendas leídos el 21 de noviembre de 2026. Una tarjeta de PVC cuesta 0,95 euros en el tramo de 200 unidades [V]. Los precios de terminales, PDAs y de soportes son estimaciones o no tienen cifra, y no se incluyen aquí.

**Marca propia o reventa.** Si OpskrOn revende hardware de otras marcas con su marcado CE, sus obligaciones son las de un distribuidor. Si lo comercializa con su marca, asume las de fabricante, entre ellas conservar la declaración de conformidad diez años [V], y la inscripción como productor a efectos de residuos de aparatos. La decisión es [por definir] y condiciona todo lo demás.

![Ilustración isométrica de un móvil que se acerca a una placa NFC redonda junto a una puerta de cristal. Imagen de ejemplo creada con IA.](../../dosier/01_placa_nfc.jpg)

### 12.2 Ciclo de vida

Una auditoría inventarió 32 activos (19 físicos y 13 digitales). Según ese criterio ninguno estaba cubierto del todo por la documentación, 18 lo estaban en parte y 14 no figuraban. Estas son las etapas del diseño y lo que falta.

| Etapa | Qué prevé el diseño | Qué falta |
|---|---|---|
| Compra y recepción | Prueba de lectura del chip y comprobación de su firma de originalidad. La identificación del chip por sí sola no basta | Procedimiento de recepción y cuarentena de lotes. Plan ante un proveedor único del chip y segunda fuente |
| Provisión | Herramienta propia con lector USB que configura las placas por lotes, con claves distintas por placa derivadas de una maestra, y que asocia cada identificador a su sede y zona | Política de custodia de la clave maestra, que decide si una fuga se arregla con un clic o con una visita a cada centro |
| Instalación | Plano de la visita, altura de colocación como criterio por analogía con la accesibilidad (80 a 120 centímetros [V], no obligatoria), cubierta atornillada y acta de entrega con foto, registrada como evento de alta | Decisión sobre el dominio grabado en cada placa, que queda fijado en el plástico durante toda su vida, y su continuidad a muchos años |
| Sustitución | Revocar la antigua, dar de alta la nueva con claves nuevas, registrar autor y fecha en el libro y alertar ante cualquier lectura posterior de la antigua | Plan ante cambios en la lectura web de NFC, hoy experimental y sin soporte en iPhone desde el cliente web |
| Baja de un cliente | Exportación completa, revocación de todo, recogida de hardware, custodia en solo lectura hasta cumplir el plazo y borrado criptográfico (ver 13.3) | Cláusulas contractuales y certificados |

## 13. Cómo se implanta

### 13.1 Del contrato a la puesta en marcha

La implantación sigue ocho fases. Los tiempos concretos se fijarán tras el piloto [por definir]. El indicador que más importa es el **tiempo hasta activar**: de la firma al primer fichaje válido de la última sede.

| Fase | Qué ocurre | Quién |
|---|---|---|
| 0 Cualificación | Reunión para entender sedes, trabajadores, móviles, convenio y método actual. Se contestan las preguntas del marco de dimensiones, se clasifica la operación y se recomienda un plan | Producto y cliente |
| 1 Contrato | Términos de Servicio, contrato de encargo con anexos y política de uso aceptable. Kit de cumplimiento para el cliente: plantilla de evaluación de impacto, registro de tratamientos, texto informativo versionado y guion de consulta a la representación | Producto, cliente y asesor |
| 2 Alta del cliente | Crear el cliente, activar líneas, elegir plantilla, designar administradores con autenticación fuerte. Cargar sedes, zonas y trabajadores por CSV. Publicar el texto informativo antes del primer fichaje | Plataforma y administrador |
| 3 Hardware | Pedido, provisión por lotes, visita previa y plano por sede, instalación, prueba de aceptación y acta de entrega | Instalación y soporte |
| 4 Dispositivos | Alta de cada dispositivo con código de un solo uso y comprobación del nivel de garantía real por móvil. Plan de alternativa para quien no use móvil propio | Trabajador con el supervisor |
| 5 Formación | Sesiones por rol | Instalación y soporte |
| 6 Puesta en marcha | Primera semana supervisada, con revisión diaria de alertas | Instalación y supervisor |
| 7 Revisión a los 30 días | Adopción, entradas sin salida, calidad de eventos, nivel alcanzado y correcciones. Ajuste de la política | Producto |
| 8 Renovación | Revisión a los 90 días y al fin de la permanencia | Producto |

### 13.2 Formación y soporte

La formación es breve y práctica, por rol. El operario aprende en su sede a tocar la placa, qué significa cada resultado, qué hacer sin red y sin NFC, cómo ver su registro y pedir una corrección, y qué datos se tratan, con una tarjeta de bolsillo, un cartel junto a la placa y un vídeo corto. El supervisor trabaja la cola de revisión, las correcciones y el fichaje asistido. El administrador aprende la política con su vista previa, los dispositivos, las exportaciones y la retención. La representación recibe un documento breve sobre qué ve y cómo consultar. Se insiste en que la puntuación abre revisión y nunca una sanción automática. El soporte sigue los niveles de la sección 10.3, y L6 exige además su puerta de cliente.

### 13.3 Plan de salida

La baja de un cliente es un proceso propuesto. El cliente recibe la exportación completa (registro de jornada y paquete verificable con manifiesto firmado y verificador de hashes), se revocan todas las placas, credenciales y dispositivos, y se recoge el hardware de OpskrOn con acta y borrado certificado. El cliente queda en solo lectura hasta cumplir el plazo de cuatro años, y es él quien conserva la responsabilidad. Después se hace el borrado criptográfico de las claves de trabajador y se destruyen posición y copias, con certificado. Las cláusulas de salida y portabilidad las revisa un abogado.

## 14. Estado real del producto y hoja de ruta

### 14.1 Dónde estamos

OpskrOn está en la fase de diseño y documentación. No hay código, ni base de datos, ni aplicación, ni hardware probado en campo. Esto es lo que existe hoy.

| Pieza | Qué existe | Qué no existe |
|---|---|---|
| Plan de negocio y producto | Seis líneas, capacidades, mercado, hipótesis de precios, riesgos y plan técnico | Validación con clientes. Las cifras son hipótesis |
| Modelo de presencia y acceso seguro | Catálogo de mecanismos, niveles G1 a G5, modelo de evento, tiempo sin red, puntuación, amenazas, marco legal | Implementación y datos medidos |
| Catálogo de reutilización | Qué se adopta, adapta o construye, con licencias leídas en la mayoría de los casos | Confirmación jurídica de algunas licencias y el experimento de sincronización |
| Mapa de campos | 55 sectores, 17 ejes, rúbrica y once casos combinados | Calibración con clientes |
| Paquete del modelo C | Referencias de hardware con precios fechados, guía de instalación, plan con 128 pruebas y 20 criterios, garantía, soporte y normativa | Prueba de banco con un lector real y piloto |
| Paquetes de las seis líneas | Documentación completa y 563 pruebas escritas, con hojas imprimibles y diagramas | Ninguna prueba ejecutada |
| Dosier visual | Imágenes de ejemplo creadas con IA | Fotografías de un producto real |

El comportamiento del chip NTAG 424 DNA se contrastó contra la hoja técnica del fabricante y su nota de aplicación [V]. Siguen sin respaldo el comportamiento del navegador ante un contador agotado, la compatibilidad de algunos lectores USB y el de iPhone ante la placa.

### 14.2 Hoja de ruta por fases con criterios de salida

El plan técnico propone cinco fases. Las estimaciones de plazo que contienen los documentos son internas, divergen entre sí y no están validadas, por lo que este documento no las presenta como compromiso. Cada fase se propone, se aprueba y solo entonces se ejecuta, y antes de construir se escribe una nota de descubrimiento con lo que ya existe. Los criterios de salida son los que se derivan de los planes de prueba.

| Fase | Contenido | Criterio de salida |
|---|---|---|
| 0 Fundamentos | Contratos de datos, libro con vectores de prueba, esquema con aislamiento entre clientes, registro de dispositivos | Pruebas de aislamiento entre dos clientes en cada tabla y comprobación automática de que ninguna tabla carece de política. Cadena con vectores compartidos entre dispositivo y servidor, con manipulaciones deliberadas detectadas |
| 1 L1 en G1 y G3 | Aplicación web con QR fijo y rotativo, geocerca, firma de dispositivo, cola sin red, ancla de hora y panel mínimo | Pruebas sin red con corte de conexión y fallos inyectados. Pruebas en dispositivos reales, incluido un iPhone con y sin la aplicación instalada |
| 2 L1 completa y L2 | Política, anomalías, placa NFC en Android, passkeys, pases y herramienta de provisión de placas | Verificador de la placa contrastado con los vectores del fabricante y prueba de banco con un lector real. Piloto con criterios de adopción |
| 3 L3 y L4 | Órdenes con actas y manuales sin red, y turnos | Pruebas de cada línea superadas, incluida la que vigila la frontera con nómina en L4 |
| 4 L5, L6, sellado, contenedor nativo | Visitantes y pases, sellado externo, iPhone y atestación, y L6 solo tras su puerta | Las 26 condiciones de la puerta de L6 cumplidas y firmadas por quien no las produjo. Criterio numérico para el paso a contenedor nativo [por definir] |

**Propuesta pendiente de aprobación del propietario.** El libro verificable por terceros depende del sellado externo, y el plan de verificación ya sitúa el iPhone con contenedor nativo en la etapa E2. Se propone adelantar un sellado básico de tiempo a la etapa E1 o E2 y llevar el contenedor nativo para iPhone a E2, y armonizar con ello esta hoja de ruta y la de `docs/PLAN_VERIFICACION_Y_ESCALAMIENTO.md`. No es una decisión tomada: la tabla anterior sigue siendo el plan técnico vigente hasta que el propietario lo apruebe.

**Experimento previo.** Antes de elegir el motor de sincronización sin red se propone un experimento de tres días entre PowerSync y una cola propia sobre Dexie, en Android, en iPhone con la aplicación instalada y en iPhone sin instalar.

**Piloto.** El plan propone tres a cinco clientes de diez a cuarenta centros durante ocho a doce semanas, con medidas de adopción semanal, calidad de eventos, entradas sin salida, falsos positivos, fallos de sincronización y disposición a pagar [NV]. Un criterio de éxito propuesto es que dos de tres pilotos superen el 80 % de adopción semanal y al menos uno esté dispuesto a pagar [NV]. Antes de abrir ventas se propone una prueba de carga con 500 clientes simulados.

**Antes del primer cliente de pago.** Términos y contrato de encargo revisados, kit de evaluación para el cliente, política de conservación que permita borrar sin romper el libro, plan de brechas, alojamiento en la UE con lista de subencargados, biometría y visión desactivadas, seguro de responsabilidad civil y de ciberriesgo, marcado CE de los terminales revendidos y L6 desactivada o limitada a aviso de inactividad.

## 15. Lo que OpskrOn no es ni promete

**No es** un sistema de nómina, ni de finanzas ni de contabilidad, ni para el cliente ni como servicio a terceros. Entrega evidencia y cantidades registradas que el cliente exporta a su sistema.

**No es** una central receptora de alarmas, un sistema de alarma certificado ni un servicio de vigilancia. No llama al 112.

**No es** un servicio de vigilancia de personas. No hace seguimiento continuo de la posición, no usa biometría por defecto, no hace foto ni vídeo en cada fichaje, no hace análisis por IA de cómo ejecuta el trabajo cada operario y no hace ranking individual.

**No es** un asesor jurídico. Los avisos de convenio y los de reglas de descanso son orientativos y no certifican cumplimiento legal.

**No promete**:

* Que el registro sea aceptado como prueba por un tribunal o por la Inspección. Lo decide quien juzga.
* Que nadie pueda ficharse de forma fraudulenta. Persisten el compañero que ficha por otro, el préstamo voluntario del dispositivo y la colusión, y el producto los detecta pero no los elimina.
* Que una alerta llegue o que alguien responda a tiempo. La respuesta es humana y es del cliente.
* Que haya cobertura o funcionamiento en zonas sin red más allá de lo declarado.
* Que el cliente cumpla la ley por usar el producto. El cumplimiento laboral y de protección de datos es del cliente.
* Un iPhone con el mismo nivel de garantía que un Android con Chrome, mientras no exista contenedor nativo.
* Hardware ni precios definitivos. Ni los plazos de garantía ni los niveles de servicio están fijados.
* Que el nombre OpskrOn esté disponible o sea registrable.

## 16. Preguntas frecuentes y objeciones

**1. ¿Existe ya el producto?**
No. Existe diseño y documentación. No hay código, ni hardware probado en campo, ni clientes. Ninguna de las 563 pruebas escritas se ha ejecutado. Cualquier demostración que se enseñe hoy es una maqueta ilustrativa.

**2. ¿En qué se diferencia de un fichaje con GPS?**
El GPS es un indicio y no una medida: se puede simular y falla en interiores. OpskrOn registra el nivel de respaldo de cada evento, combina factores que responden a quién, dónde y cuándo, y añade una placa por sede, trabajo sin red y un libro que detecta alteraciones. Esa combinación es la apuesta, y no se ha encontrado en las búsquedas hechas, aunque eso no prueba que no exista.

**3. ¿Tiene valor probatorio ante un juez o la Inspección?**
OpskrOn no lo garantiza. Ofrece evidencia con un nivel declarado, un registro íntegro y un paquete verificable con un verificador independiente, y los Términos excluyen expresamente el valor probatorio. Lo que valga ante un tribunal lo decide el tribunal.

**4. ¿Qué pasa si no hay cobertura?**
El evento se guarda en una cola cifrada del dispositivo y se envía al volver la red. Su hora se estima con un ancla firmada y se marca su calidad. La validación del código de la placa se hace al sincronizar. Lo que no funciona sin red es la revocación inmediata de un dispositivo y la entrega de avisos.

**5. ¿Funciona con iPhone?**
Con limitaciones. Según las fuentes consultadas, la lectura web de NFC solo existe en Chrome para Android [R]. Es una limitación del cliente web: en iPhone el toque abre el navegador y no la aplicación instalada, y el nivel es inferior hasta que exista un contenedor nativo, que la resolvería y es una decisión pendiente. Mientras tanto, para quien tenga iPhone hay un QR, un terminal con tarjeta o un fichaje asistido.

**6. ¿Puede un trabajador fichar por otro?**
Puede intentarlo, y es una amenaza que ningún grado elimina. OpskrOn la dificulta con la firma del dispositivo, la geocerca reciente y las reglas de anomalía, la detecta y abre una revisión humana. No presenta ese riesgo como resuelto.

**7. ¿Obliga al trabajador a usar su móvil personal?**
No debe. El diseño exige una alternativa real y sin coste (móvil o tablet de centro, terminal con tarjeta o fichaje asistido) y que el cliente no sancione su rechazo. Las dudas jurídicas sobre el móvil propio están marcadas para revisión de un abogado.

**8. ¿Usa reconocimiento facial o huella?**
No. La biometría está desactivada por defecto y fuera del alcance inicial. Solo podría activarla el cliente con su evaluación de impacto, su base jurídica y siempre con una alternativa.

**9. Si el libro es inmutable, ¿cómo se ejerce el derecho de supresión?**
El libro guarda un seudónimo y no el nombre, y los datos personales viven en una tabla separada y cifrada que se puede borrar, con un borrado criptográfico al terminar el plazo de conservación. Si un seudónimo sigue siendo dato personal en ese contexto y qué ocurre con una supresión dentro de los cuatro años es una pregunta abierta para un abogado [NV].

**10. ¿Quién responde de una infracción laboral o de un error?**
La responsabilidad laboral, de contratación y de suplencias es del cliente, y OpskrOn es proveedor de herramientas de trazabilidad. La responsabilidad contractual de OpskrOn tendrá un tope y exclusiones que debe revisar un abogado, y no puede excluir el dolo.

**11. ¿Qué ocurre si se pierde o roban una placa o un móvil?**
Se revoca. Una placa perdida o robada se trata como incidente de seguridad del centro y no como garantía: se da de baja, se instala otra con claves nuevas y cualquier lectura posterior de la antigua genera una alerta. Un móvil se revoca con el kill switch, que en una aplicación web borra los datos del sitio al reconectar.

**12. ¿Qué pasa con mis datos si me doy de baja?**
Hay un plan de salida propuesto: exportación completa con verificador, revocación de todo, recogida del hardware, custodia en solo lectura hasta cumplir el plazo legal de conservación y borrado criptográfico con certificado.

**13. ¿Cuánto cuesta?**
Aún no hay precios. El plan contempla una estructura de base por cliente, cuota por sede y cuota por trabajador activo en el mes, y todos los importes son hipótesis sin respaldo de clientes que se validarán en los pilotos [por definir]. Las garantías y los niveles de servicio tampoco tienen cifras.

**14. ¿Está registrado el nombre OpskrOn?**
No se sabe. No se pudo consultar ningún registro oficial de marcas, y se encontraron nombres cercanos en el mismo sector de software. El nombre está pendiente de comprobación por un agente de la propiedad industrial.

## 17. Glosario

* **Ancla de tiempo.** Hora y valor único firmados por el servidor, que permiten estimar la hora de un evento creado sin red.
* **Ancla local.** Nodo en el centro que co firma el evento por la red local. Modelo E, grado G5.
* **CMAC.** Código de autenticación simétrico que genera la placa NFC en cada lectura. No es una firma digital y no ofrece no repudio.
* **Evidencia de presencia.** Registro de un evento con un nivel de garantía y unos motivos. No equivale a una prueba definitiva de nada.
* **Flow, Pulse y Veritas.** Capas de la arquitectura de marca: lo operativo, lo que se ve en vivo y la seguridad y auditoría.
* **Garantía (G1 a G5).** Escala del respaldo técnico de un evento de presencia.
* **Kill switch.** Orden remota que revoca un dispositivo y manda borrar sus datos locales.
* **Libro de eventos.** Tabla de solo inserción donde queda cada evento, con su hash calculado en el servidor.
* **Línea (L1 a L6).** Servicio que se vende y se activa por separado.
* **Modelo de captura (A a H).** Forma física de obtener la evidencia de presencia.
* **NTAG 424 DNA.** Chip de las placas, con mensaje dinámico, contador y código de autenticación.
* **Pase temporal.** Autorización de 1 a 24 horas para una suplencia, con autorizante registrado.
* **Plan (Esencial, Reforzado, Crítico).** Agrupación comercial de niveles de garantía, propuesta.
* **PWA.** Aplicación web instalable desde el navegador, sin tienda de aplicaciones.
* **RLS.** Seguridad por filas de la base de datos, que impone el aislamiento entre clientes.
* **Sello de tiempo.** Sello de una autoridad externa que prueba que un lote de registros existía antes de cierta hora.

## 18. Decisiones abiertas y siguientes pasos

### 18.1 Decisiones abiertas

Ninguna de las decisiones propuestas en los documentos del proyecto tiene hoy un estado de aprobada o rechazada. Las más importantes son:

| Decisión | Por qué importa |
|---|---|
| Aprobar la tabla de equivalencias de la sección 5 y renombrar los niveles de hardware | Unifica los cuatro vocabularios y evita que «Crítico» tenga dos significados |
| Capa a la que pertenece el libro inmutable (Core o Veritas) | Condiciona la arquitectura de marca |
| Mecanismo de firma del dispositivo (firma asimétrica frente al código simétrico) | Afecta a la seguridad en navegador |
| Aplicación web pura o contenedor nativo | Condiciona iPhone, segundo plano, atestación y detección de root |
| Adelantar un sellado básico de tiempo a E1 o E2 y el contenedor nativo para iPhone a E2 (propuesta) | Sostiene el verificador del libro y armoniza las dos hojas de ruta |
| Motor de sincronización sin red | Tres candidatos y un experimento pendiente |
| Estructura de la cadena del libro y orden de los eventos creados sin red | Tres documentos la describen de forma distinta |
| Móvil personal o de empresa, y alternativa | Condiciona la adopción y el riesgo jurídico |
| Marca propia o reventa de hardware | Cambia las obligaciones normativas |
| Plazos de garantía, niveles de servicio y créditos | Hoy están [por definir] |
| Aplazar L6 y retirar los textos públicos que la anuncien | Evita promesas que el plan no permite |
| Dominio grabado en las placas y custodia de claves maestras | Se cierran antes del primer lote |
| Entidad que vende, firma contratos, contrata seguros y es titular de la marca y del código | Ningún documento la nombra |

### 18.2 Siguientes pasos propuestos

1. Unificar las decisiones en un registro con estado y responsable, y aprobar o rechazar cada una antes de implementar.
2. Aprobar la tabla de equivalencias y actualizar las instrucciones del proyecto y los textos públicos que mencionan L6.
3. Comprobar el nombre: repetir a mano la búsqueda en los registros españoles y europeos y encargar a un agente de la propiedad industrial un informe de anterioridades con atención a los nombres más cercanos, antes de presentar ninguna solicitud.
4. Presupuestar la revisión jurídica local de protección de datos, laboral y contratos, antes del primer piloto.
5. Definir la entidad jurídica y la titularidad de la marca y del código.
6. Hacer el experimento de tres días sobre sincronización y la prueba de banco del verificador de placas con un lector real.
7. Escribir la política de custodia de claves, la política del dominio de las placas y el registro de activos con estados.
8. Fijar las condiciones de garantía y soporte con un abogado y con el fabricante elegido.
9. Preparar el piloto con tres a cinco clientes, con criterios de éxito acordados de antemano.
10. Mantener L6 desactivada hasta cumplir su puerta.
