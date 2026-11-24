# Plan de negocio y producto de Kanten Ops

Estado: borrador de planificación, 20 de noviembre de 2026. Sintetiza nueve informes de agentes de investigación de solo lectura y una pasada de verificación. Nada de lo descrito está implementado. Es un plan para decidir, no una previsión ni asesoramiento jurídico o financiero.

## 0. Cómo leer este documento

Cada dato lleva una etiqueta de confianza:

* **[V]** verificado en esta sesión con una fuente consultada.
* **[R]** reportado por un agente con fuente, sin reverificar.
* **[S]** supuesto o estimación de un agente.
* **[NV]** no verificado.

### Verificación realizada

| Dato | Resultado |
|---|---|
| Reglamento (UE) 2026/1744 (ómnibus de IA) | **[V]** Publicado el 24 de julio de 2026 y en vigor desde el 27 de julio. Los sistemas de alto riesgo del anexo III, que incluye empleo, se aplican desde el 2 de diciembre de 2027, y los del anexo I desde el 2 de agosto de 2028. Las fuentes son comentarios jurídicos, no el texto oficial. |
| Calendario de VeriFactu | **[V parcial]** El Real Decreto ley 15/2025 lo fija en el 1 de enero de 2027 para contribuyentes del Impuesto sobre Sociedades y el 1 de julio de 2027 para el resto. Las fuentes son de diciembre de 2025, sin comprobar cambios posteriores. |
| Licencia de Atlas CMMS | **[V parcial]** Doble licencia, con claves comerciales para marca blanca y SSO. La documentación del repositorio dice GPLv3 y las notas de la versión 1.6.0 dicen AGPLv3, que parece lo más reciente. Hay que leer el archivo LICENSE. |
| Precios de Supabase Pro | **[V parcial]** 25 dólares al mes por organización, con 8 GB de base de datos, 250 GB de salida de datos, 100 GB de almacenamiento y 100.000 usuarios activos, más cómputo aparte. Las fuentes discrepan sobre si los límites son por proyecto o por organización. |
| Guía de la AEPD sobre biometría | **[R]** Anulada por la Audiencia Nacional por razones formales, según fuentes secundarias (sentencia de 30 de junio de 2026), sin lectura del texto de la sentencia; la marca baja de V a R. La guía de noviembre de 2023 se cita con la redacción de su lectura directa: exige justificar el uso de biometría y no admite el consentimiento como base. Ver el documento del modelo de presencia. |

## 1. Resumen ejecutivo

1. Kanten Ops no inventa una tecnología nueva. Compone piezas conocidas (MAC por toque NFC con CMAC, passkeys, cadena de hashes, sello de tiempo, cola offline) en un producto vertical con un motor común y seis líneas activables.
2. El diferencial defendible no es una función, es el conjunto: evidencia de presencia con nivel de garantía visible, funcionamiento sin red, placa NFC por centro y configuración por línea. Los agentes no encontraron un producto que lo combine, pero eso es una ausencia en sus búsquedas y no una prueba **[R]**. El estudio del panorama competitivo (24 de noviembre de 2026) precisa que las piezas sueltas ya se anuncian (FacilityApps, TimeTac y Kronjop), que trabajar sin red y leer NFC no diferencian por sí solos, y que lo que puede diferenciar es la calidad del tiempo, el ancla firmada y un verificador exterior del libro **[R]**.
3. El primer segmento es limpieza multicentro, con 40.400 empresas, el 95 % con menos de 20 empleados, y unos 500.000 trabajadores **[R]**. La línea de entrada es presencia y jornada.
4. El software tiene márgenes brutos altos (en torno al 90 % en las líneas de presencia) **[S]**. El resultado depende de la nómina, de la adquisición y del soporte, no de la infraestructura. Ningún escenario modelado es rentable el primer año con la adquisición incluida **[S]**.
5. Los riesgos mayores son legales y de promesa: valor probatorio, datos personales con un ledger inmutable, y la línea de trabajador solitario, que debe posponerse.
6. El plan técnico más prudente estima unos 10 a 12 días para un MVP de la línea de presencia y unas 8 semanas para las líneas 1 a 4 con 4 a 6 agentes en paralelo **[S]**. Esto corrige mis estimaciones anteriores de dos y cuatro días, que eran demasiado optimistas para el alcance completo.

## 2. Las seis líneas de servicio

### Propuestas de los agentes

Los agentes propusieron agrupaciones distintas. Seis coinciden en un núcleo común y difieren en cómo cortar el resto.

| Fuente | Líneas propuestas |
|---|---|
| Mercado, plan técnico, precios, costes y riesgos | Presencia y jornada, rondas y puntos de control, órdenes y mantenimiento, turnos y cuadrantes, visitantes y accesos, trabajador solitario y emergencias |
| Catálogo de software | Presencia verificada, turnos, rondas e inspecciones, limpieza y facility, mantenimiento y activos, seguridad de personas y accesos |
| Capacidades | Presencia, turnos, órdenes y mantenimiento, rondas y seguridad del trabajador, accesos y visitantes, conocimiento y activos |

### Estructura recomendada

* **Eje funcional, seis líneas.** L1 Presencia y jornada, L2 Rondas y puntos de control, L3 Órdenes y mantenimiento, L4 Turnos y cuadrantes, L5 Visitantes y accesos, L6 Seguridad y emergencias (trabajador solitario y SOS).
* **Eje de garantía, tres grados** que se aplican por zona a las líneas que producen evidencia de presencia: Esencial (G1 a G2), Reforzado (G3 a G4) y Crítico (G5). No son líneas. Son un multiplicador de precio y de hardware.
* **Módulos transversales:** conocimiento y manuales offline, voz pregrabada, recetas y calculadoras, inventario con QR o NFC, sello cualificado, integraciones de corroboración externa, SSO y API.

Razonamiento: un cliente compra funciones, no niveles, y separar los dos ejes evita que "Reforzado" y "Terminal" compitan entre sí, ya que ambos caen en G3 a G4. Los niveles comerciales del Blueprint (Liviano, Industrial, Crítico) pasan a ser el paquete de hardware.

### Orden de construcción

L1, L2 (reutiliza la placa NFC, casi sin código nuevo), L3, L4, L5 y L6 al final, porque depende de notificaciones y mensajes en condiciones malas y un fallo cuesta más. El agente de riesgos recomienda lanzar L6 solo como aviso de inactividad sin promesa de respuesta, hasta tener póliza y diseño redundante.

## 3. Capacidades

Una base común (siempre incluida) y módulos por línea. Resumen de lo que el catálogo marca como indispensable (Must):

* **Base:** multi tenant con RLS, roles configurables, registro de dispositivos con firma asimétrica y revocación, alta de trabajadores, ledger de solo inserción con cadena por dispositivo y cola offline con ancla de tiempo, correcciones por adición, configuración en tres niveles con plantillas, auditoría de cambios de política, centros y zonas con etiquetas por lotes, importación masiva, consola de plataforma, retención y borrado compatibles con el ledger, planes y flags por tenant, alertas y escalado.
* **L1:** fichaje con entrada y salida emparejadas, métodos QR fijo, QR rotativo y geocerca, placa NFC en Android, motor de política, puntuación de confianza y cola de revisión, informe de presencia con nivel y motivos, paquete de exportación a la Inspección y portal del trabajador.
* **L2:** rondas con secuencia, ventanas y alerta de ronda tardía.
* **L3:** órdenes, ejecución guiada con fotos, incidencias, actas PDF firmadas, activos con QR o NFC y manuales offline con huella.
* **L4:** cuadrante, reglas de descanso y convenio como datos versionados con avisos orientativos, y cruce con fichajes sin bloquear.
* **L5:** check in de visitantes y pases temporales de 1 a 24 horas con autorizante inmutable.
* **L6:** trabajador solitario y botón SOS, como apoyo y no como sistema de alarma certificado.

**Descartado por ahora (Won't):** biometría, hombre caído por sensores, insignias y pasaporte de habilidades, alta de activos por foto con visión, seguimiento continuo de rutas, integración con tornos, y ancla local y corroboración externa en la primera ronda.

**Capacidades que faltaban en los documentos** y se añaden: portal del trabajador, exportación a la Inspección con verificador de hashes, vista temporal de auditor o inspector, auditoría de cambios de configuración, importación masiva, borrado compatible con el ledger, consola de plataforma, sello externo, medición de uso y cobro, SSO, API y webhooks.

**Personas:** trabajador, supervisor, despachador, administrador del tenant, administrador de plataforma y auditor o inspector. El administrador ve una vista previa del impacto de cada cambio de política, con vigencia futura y sin efecto retroactivo.

## 4. Mercado y segmentos

### Tamaño en España **[R]**

| Sector | Cifras |
|---|---|
| Limpieza | 40.400 empresas, 95 % con menos de 20 empleados, unos 500.000 trabajadores, 13.700 millones de euros de facturación |
| Mantenimiento y facility | 9.650 millones de euros de facturación en 2023 |
| Seguridad privada | 1.549 empresas autorizadas y 6.440 millones de euros en 2024 |
| Construcción | 389.146 empresas |
| Todas las empresas | 3.310.824 a 1 de enero de 2025 |

Las cifras tienen perímetros distintos y no se suman. Una estimación de ingresos recurrentes alcanzables solo en limpieza, de 0,7 a 2,7 millones de euros al año, es un cálculo con supuestos explícitos, no una previsión **[S]**.

### Presión regulatoria

El registro de jornada es obligatorio desde 2019, con multas de 751 a 7.500 euros por infracción grave **[R]**. El real decreto del registro digital no se ha confirmado publicado: el Consejo de Estado emitió un dictamen crítico el 23 de marzo de 2026, Trabajo declaró a principios de octubre que esperaba llevarlo al Consejo de Ministros ese mes y las fuentes llegan al 21 de octubre de 2026 sin aprobación **[R]**; la aprobación y la fecha siguen **[NV]**.

### Segmentos por orden de atractivo **[S]**

1. Limpieza multicentro, con la línea de presencia como puerta de entrada.
2. Seguridad privada con rondas.
3. Mantenimiento y facility.
4. Construcción, mejor como complemento de accesos.
5. Servicios profesionales con trabajo en cliente.
6. Hostelería y eventos, de baja capacidad de pago.

### Competencia

El fichaje genérico (Sesame, Factorial, Woffu, Kenjo) está bien cubierto y a precio bajo, entre 1,50 y 6 euros por empleado al mes. Casi todos usan GPS, IP o reconocimiento facial, y las quejas más repetidas son que la geolocalización falla **[R]**. En rondas, limpieza y mantenimiento no se encontraron precios en euros ni evidencia criptográfica. Por eso el mensaje no es "fichaje", es evidencia con nivel de garantía y centros sin PC fijo. Los mensajes evitan términos como "prueba absoluta", "elimina el fraude" o "cumplimiento garantizado".

### Canales y pilotos

Venta directa los primeros seis meses, luego gestorías y un integrador de seguridad. Pilotos con 3 a 5 clientes de 10 a 40 centros durante 8 a 12 semanas, midiendo adopción semanal, calidad de eventos, entradas sin salida, falsos positivos, fallos de sincronización y disposición a pagar. Criterio de éxito propuesto: dos de tres pilotos con más del 80 % de adopción semanal y al menos uno dispuesto a pagar **[S]**.

## 5. Modelo de precios (hipótesis a validar en pilotos)

Todos los precios son de un agente, sin IVA y sin respaldo de clientes **[S]**.

* **Estructura híbrida:** base por tenant, cuota pequeña por sede y cuota por trabajador activo en el mes (persona con al menos un evento). Con alta rotación, lo que el cliente teme es pagar por quien ya se fue.
* **No por evento:** castiga el registro honesto y choca con el principio de registrar y marcar.

| Línea | Orientación de precio |
|---|---|
| Plataforma base | 39 a 79 € por tenant al mes, con la primera línea incluida |
| L1 Presencia | Esencial: 4 a 6 € por sede más 1,50 a 2,50 € por trabajador activo. Reforzado: más 5 a 9 € por sede y 0,80 a 1,20 € por trabajador. Crítico: más 25 a 60 € por sede, hardware aparte |
| L2 Rondas | 1,50 a 3 € por punto al mes, mínimo 10 puntos |
| L3 Órdenes y mantenimiento | 4 a 8 € por sede, 1 a 2 € por trabajador activo y 10 a 15 € por usuario de gestión |
| L4 Turnos | 1 a 2 € por trabajador activo |
| L5 Visitantes y accesos | 15 a 40 € por sede al mes, con cuota de pases incluida |
| L6 Seguridad y emergencias | 3 a 7 € por trabajador protegido, más 2 a 4 € si hay central receptora |

**Descuentos:** varias líneas del 8 al 15 %, volumen del 10 al 25 %, compromiso anual del 10 %, con tope acumulado del 30 % y un suelo de facturación de 49 € por tenant **[S]**.

**Pases temporales y suplencias:** cada sede incluye una cuota de pases igual al 15 % de sus trabajadores activos, con mínimo 5, y después de 0,30 a 0,60 € por pase. Un suplente con pase de 24 horas o menos no cuenta como activo, salvo que repita más de tres veces al mes. Los Términos de Servicio mantienen que la responsabilidad laboral de la suplencia es del cliente.

**Pruebas y hardware:** 30 días gratis en hasta 3 sedes, piloto de pago de 60 a 90 días para Reforzado o Crítico, y permanencias de 12 meses en Reforzado y de 24 a 36 meses en Crítico o alquiler. Etiquetas de pared NTAG 424 DNA de 0,79 a 1,08 € por unidad en el tramo de 100 unidades **[V]** (pegatina económica 0,79 €, disco antimetal de 0,94 a 1,08 €, sin stock el día de la consulta), con descuentos por volumen que bajan la pegatina a 0,49 € con 8.000 unidades. La tarjeta PVC del modelo D cuesta 0,95 € en el tramo de 200 unidades y 0,49 € con 6.000, y no es una placa de pared. Fuente de los precios: ShopNFC y rfid.it, leídos el 2026-11-21. Terminales de 100 a 450 € **[S]**.

**Riesgos de empaquetado:** canibalización entre grados, soporte con una matriz amplia (limitar a seis SKUs de línea, tres grados y dos formatos de hardware), disputas sobre quién cuenta como activo (panel visible y prorrateo), y no vender el grado Reforzado a flotas con iPhone antes de tener contenedor nativo.

## 6. Costes y rentabilidad

### Costes unitarios de referencia **[R]**

Supabase Pro 25 dólares al mes **[V parcial]**, Vercel Pro 20 dólares al mes, SMS en España de 0,07 a 0,09 euros por mensaje, sellos de tiempo cualificados desde 0,03 euros, voz sintética de 0,05 a 0,10 dólares por 1.000 caracteres, y un modelo de lenguaje con visión de 1 a 3 dólares de entrada por millón de tokens. Hay precios sin confirmar, entre ellos el cómputo de producción de Supabase, las funciones y el almacenamiento.

### Coste variable por trabajador y mes **[S]**

Entre 0,06 y 0,20 euros en L1 a L4, unos 0,20 a 0,70 en L6 según los SMS, y de 0,15 a 4,5 euros en el complemento de IA según el modelo y el número de consultas. El coste de un evento lo domina el reparto de la infraestructura base, no la inserción.

### Márgenes brutos **[S]**

Entre el 93 y el 95 % en L1 a L4, el 83 al 94 % en L6, y el 80 % en L5 con un 10 % de SMS. Dos riesgos reales de margen: el **SMS en visitantes y trabajador solitario** (con todos los visitantes por SMS, el margen de L5 pasa a negativo) y la **IA sin tope** (con 300 consultas por usuario, el margen de IA pasa a negativo). Estos márgenes suponen un precio simple por trabajador. Con la estructura híbrida de la sección 5 hay que recalcularlos.

### Escenarios **[S]**

| | 10 clientes | 100 clientes | 1.000 clientes |
|---|---|---|---|
| Trabajadores totales | 400 | 2.500 | 15.000 |
| Ingresos anuales | 35.500 € | 222.000 € | 1.332.000 € |
| Resultado antes de adquisición | −13.000 € | −42.000 € | +240.000 € |
| Resultado con adquisición | −38.000 € | −192.000 € | −660.000 € |

Los costes fijos no salariales del primer año se estiman en 42.000 euros, y un equipo de tres personas añade 180.000 **[S]**. El punto de equilibrio sin adquisición está en unos 15 clientes de 40 trabajadores con costes fijos de 42.000 euros, y entre 76 y 206 clientes con 222.000 **[S]**. El modelo no incluye la tasa de bajas, que es el mayor riesgo.

### Hardware en alquiler

Con un terminal de 250 euros y una cuota de 25 euros al mes, la caja se recupera en unos 18 meses **[S]**, por lo que exige permanencia de 24 meses y recogida del equipo. Las etiquetas conviene venderlas, no alquilarlas.

### Costes que crecen mal y cómo controlarlos

Fotos (compresión en el cliente, retención por línea y huella conservada), IA (tope por trabajador, modelo barato por defecto, caché), Realtime (solo conexiones de supervisores y latidos agregados), SMS (passkey y QR en lugar de SMS, repercutir el consumo), sellado (por lote, no por evento: sellar cada evento con sello cualificado costaría más de la mitad del precio de L1) y soporte humano.

## 7. Riesgos y cumplimiento

### Riesgos principales **[R]**

| Riesgo | Mitigación |
|---|---|
| Contrato de encargo de tratamiento ausente o incompleto | Plantilla con anexos de seguridad, subencargados y plazos de brecha, revisada por abogado local |
| Términos que prometen "prueba" o cumplimiento legal | Lenguaje de "evidencia con nivel de garantía", avisos de convenio orientativos y exclusión del valor probatorio |
| Retención y borrado frente a un ledger inmutable | Separar los datos personales (tabla borrable) del hash pseudonimizado, borrado criptográfico, cuatro años para el registro de jornada |
| Cliente sin evaluación de impacto ni información a trabajadores | Kit con plantilla de evaluación, registro de tratamientos, texto informativo versionado con aceptación y guion de consulta a la representación |
| Brecha de seguridad con aviso tardío | Plan de respuesta, contacto 24 horas y aviso al cliente en menos de 24 horas |
| Visión o IA que entra en alto riesgo o prohibido | Sin visión en el alcance inicial y revisión jurídica previa |
| Terminales sin marcado CE o sin requisitos de ciberseguridad | Revender solo con CE y declaración, evaluar la directiva de equipos radioeléctricos si se marca propio |
| Alquiler sin cláusulas de daño, pérdida o robo | Contrato de custodia, acta de entrega, borrado remoto y seguro |
| Vigilancia excesiva por el cliente | Posición solo al fichar, política de uso aceptable y derecho de suspensión |

### Por línea

La mayor exposición es **L6**: una alerta no entregada puede causar daño personal, y una exclusión contractual puede no cubrir lesiones ni dolo o negligencia grave **[NV]**. **L5** trata datos de terceros sin relación laboral, así que debe minimizarse. **L4** puede inducir incumplimientos si un aviso de convenio es erróneo. **L2** no debe venderse como servicio de vigilancia.

### Requisitos antes del primer cliente de pago

Términos de servicio y contrato de encargo revisados, kit de evaluación para el cliente, política de conservación por tenant y diseño que permita borrar sin romper el ledger, plan de brechas, alojamiento en la UE con lista de subencargados, biometría y visión desactivadas, seguro de responsabilidad civil y ciberriesgo, política de uso aceptable, marcado CE de los terminales revendidos, facturación e IVA cerrados (factura electrónica y VeriFactu), reglas de convenio versionadas con aviso orientativo, y L6 no activada o limitada a aviso de inactividad.

### Después

Sello cualificado como opción de pago, ISO 27001, SOC 2, Esquema Nacional de Seguridad si hay contratos públicos, y evaluación de ciberresiliencia antes de diciembre de 2027 si se marca hardware propio.

## 8. Plan técnico

### Principios

Un motor común sin lógica de sector, y líneas como paquetes de módulos activables por flag y tenant. Vocabulario neutro (sede, zona, trabajador, evento). Migraciones solo aditivas, tipos de evento inmutables con versiones y adaptadores de lectura, políticas como filas versionadas, y tabla de eventos particionada por mes desde el primer día **[R]**.

### Monorepo propuesto **[R]**

Paquetes de contratos, núcleo del ledger (con vectores de prueba), criptografía del dispositivo, motor de política, métodos de presencia, cliente de sincronización y líneas con manifiesto. Aplicaciones PWA, administración, soporte y contenedor nativo. Herramientas de aprovisionamiento de etiquetas NFC, alta masiva y simulador de dispositivos.

### Construir o integrar **[R]**

| Área | Recomendación |
|---|---|
| Autenticación | Integrar Supabase Auth, con passkeys como factor opcional |
| Sincronización local | Cola propia de solo inserción con almacén intercambiable, tras un spike de tres días. WatermelonDB no se adopta como núcleo |
| Notificaciones push | Construir sobre Web Push detrás de una interfaz, nunca crítico |
| Correo y SMS | Comprar. SMS solo para alta, recuperación y L6 |
| Actas PDF | Construir la generación, comprar la firma cualificada más adelante |
| Sellado de tiempo | Integrar por lotes de raíz Merkle, con una autoridad gratuita o una cualificada de pago |
| Pagos y facturación | Diferir. MVP con facturación manual |
| Mapas | Geocerca propia y teselas de proveedor |

### Fases y estimaciones **[S]**

| Fase | Contenido | Estimación |
|---|---|---|
| 0 | Monorepo, contratos, ledger con vectores de prueba, esquema con RLS, registro de dispositivos | 4 a 5 días |
| 1 | L1 en G1 y G3: PWA con QR fijo y rotativo, geocerca, firma de dispositivo, cola offline, ancla de tiempo, panel mínimo | 5 a 7 días más |
| 2 | L1 completa con política, anomalías y NFC en Android, passkeys, pases y herramienta de etiquetas, más L2 | semanas 2 a 4 |
| 3 | L3 con actas y manuales offline, y L4 con turnos | semanas 5 a 8 |
| 4 | L5, L6, sellado, contenedor nativo para iPhone y atestación | semanas 9 a 12 |

**Propuesta pendiente de aprobación del propietario.** El estudio del panorama competitivo (24 de noviembre de 2026) señala que el diferencial del libro depende del sellado y que el plan de verificación ya sitúa el iPhone con contenedor nativo en E2. Se propone adelantar un sellado básico de tiempo a E1 o E2 y llevar el contenedor nativo para iPhone a E2, en lugar de la fase 4 de esta tabla. No es una decisión tomada y esta hoja de ruta no cambia hasta que el propietario la apruebe.

Es decir, unos 10 a 12 días para el MVP de L1 y unas 8 semanas para las líneas 1 a 4 con 4 a 6 agentes en paralelo. No es paralelizable la definición de contratos y la serialización del ledger, el esquema base y la numeración de migraciones, el primer protocolo de sincronización y la semántica del motor de política.

### Pruebas

Pruebas de RLS generadas por tabla con dos tenants y cinco roles, y una consulta de integración continua que falla si una tabla no tiene política. Pruebas de la cadena con vectores compartidos entre cliente y servidor y manipulaciones deliberadas. Pruebas offline con red cortada y fallos inyectados desde el simulador de dispositivos. Carga con 500 tenants antes de abrir ventas. Pruebas en dispositivos reales, incluyendo un iPhone con y sin la PWA instalada.

### Riesgos técnicos

Sincronización offline (idempotencia, cuarentena y ancla de tiempo), límites de la PWA en iPhone (NFC solo en Chrome para Android y clave sin hardware), rendimiento de RLS con muchos tenants, contención de la cadena (una por tenant, no una global entre tenants), crecimiento del ledger (particiones y archivo en frío), y configuración de etiquetas NFC, que no se puede hacer desde el navegador y exige lector USB o app nativa **[NV]**.

### Piezas técnicas abiertas **[R]**

Las licencias y la madurez salen de búsquedas web y no de leer cada archivo LICENSE ni cada repositorio. Hay que contrastarlas antes de adoptar nada.

| Área | Recomendación |
|---|---|
| Almacén local y sincronización | WatermelonDB no encaja en una PWA pura, porque en web usa LokiJS, que según una fuente interesada está sin mantenimiento desde 2022. Opciones reales: cola propia de solo inserción sobre Dexie (Apache 2.0), PowerSync (clientes abiertos, servidor con licencia FSL que pasa a Apache a los dos años) o RxDB (núcleo Apache, almacenamiento OPFS de pago). ElectricSQL sirve de inspiración para descargar manuales y rutas, pero no resuelve la cola de escritura offline |
| NTAG 424 DNA | No hay una biblioteca madura y auditada. Hay piezas pequeñas de poca tracción (pylibsdm, un crate de Rust, schnee, ntag424 para Node). La verificación es corta (claves AES diversificadas, CMAC y contador), así que se recomienda implementarla en Kanten con pruebas contra los vectores de las notas de aplicación AN12196 y AN10922 de NXP (la hoja técnica NT4H2421Gx no los incluye). En Deno no hay AES-CMAC nativo, por lo que hará falta una implementación auditada |
| Configuración de etiquetas | Herramienta de escritorio propia sobre nfc-pcsc (MIT) con lector USB, tras probar que el lector concreto admite los comandos de NTAG 424 DNA |
| Registro a prueba de manipulación | Cadena SHA-256 en Postgres con árbol de Merkle por lote y sello RFC 3161. Tessera y Rekor v2 sirven de inspiración para pruebas de inclusión. Trillian está en mantenimiento, e immudb duplicaría el almacén y rompería el aislamiento por RLS |
| WebAuthn | SimpleWebAuthn (MIT). Las passkeys de Supabase Auth siguen en beta y están pensadas para iniciar sesión, no para cada fichaje |
| QR rotativo | otpauth (MIT). Descartar speakeasy por abandono |
| Política configurable | json-logic-engine (MIT) para reglas versionadas, con límites de profundidad y de tiempo y pruebas con entradas hostiles. Cedar para permisos por rol. OPA, descartado por pesado |
| Postgres | pgTAP con los helpers de Basejump, pgmq, pg_cron y PostGIS para geocercas. PostGIS es GPLv2 y conviene que lo revise un abogado, aunque se use como servicio de base de datos |
| Cliente | Turf.js para geocerca offline, pdfmake para actas con el hash registrado en el ledger y la firma como paso aparte, Playwright con Chromium para pruebas offline |
| Plantillas multi tenant | Basejump como inspiración del esquema, sin adoptarlo, porque usa `account_id` y Kanten exige `tenant_id` en un claim firmado |

Stack recomendado para los primeros tres meses: Next.js PWA con Dexie como capa local y cola cifrada, Supabase con RLS y pgTAP, funciones de borde con SimpleWebAuthn y verificador SDM propio, pgmq y pg_cron, json-logic-engine para la política, y pdfmake para las actas. Alternativas: PowerSync en lugar de la cola propia si se acepta su licencia y se valida Safari en el piloto, y WatermelonDB solo si se decide contenedor nativo.

Riesgos de dependencias: fijar versiones y revisar cada dependencia, porque una de las fichas consultadas mostraba un aviso de ataque a la cadena de suministro de npm. La clave no exportable de WebCrypto vive en el perfil del navegador y se pierde si el usuario borra los datos del sitio.

## 9. Código abierto y licencias

Las licencias no se comprobaron leyendo el archivo LICENSE en ningún caso. Regla práctica para Kanten **[R]**: leer cualquier código copyleft para aprender y reimplementar desde cero, y reutilizar solo bibliotecas permisivas. Esto lo debe confirmar un abogado.

| Categoría | Proyectos |
|---|---|
| Reutilizables con cautela, licencia Apache | Traccar (rastreo y geocercas), ODK Collect (formularios offline), Timefold Community (cuadrantes) |
| Solo inspiración | Frappe HR y ERPNext, OrangeHRM, Odoo Community, Paperless-ngx y Mayan |
| Evitar incorporar código | Snipe-IT, Kimai, Solidtime y openMAINT (AGPL), Atlas CMMS (doble licencia) |

Hueco: no hay proyecto abierto maduro de rondas de vigilancia ni de field service, así que serán desarrollo propio.

Ideas que merecen copiarse: tipos de turno con asistencia calculada (Frappe HR), kiosco como dispositivo registrado con token propio (Odoo), formularios como datos versionados con envío idempotente (ODK), separar la ingestión de eventos del motor de reglas (Traccar), y plugins con contrato claro (Kimai). Errores a evitar: aislar tenants solo en la aplicación, dejar funciones esenciales tras una licencia comercial, el seguimiento continuo por defecto y fiarse de directorios de licencias, que a veces están obsoletos.

Repositorios candidatos a una revisión de código más profunda, que habría que solicitar aparte: `traccar/traccar`, `getodk/collect`, `TimefoldAI/timefold-solver`, y en solo lectura `frappe/hrms` y `odoo/odoo` (solo `hr_attendance`).

## 10. Contradicciones entre informes y cómo se resuelven

1. **Líneas:** cinco agrupaciones distintas. Se adopta la mayoritaria como propuesta y se pide tu decisión.
2. **Márgenes frente a precios:** el informe de costes calculó márgenes con un precio simple por trabajador, y el de precios propone una estructura híbrida. Hay que recalcular los márgenes.
3. **Plazos:** mis estimaciones anteriores de dos y cuatro días frente a los 10 a 12 días del plan técnico. Prevalece el plan técnico.
4. **Cadena del ledger:** se habló de cadena global y el plan técnico propone una cadena por tenant, más una por dispositivo. Se adopta la del plan técnico.
5. **Conocimiento e inventario:** el catálogo de capacidades los pone como una línea, los demás como módulos. Se adopta como módulos transversales.
6. **Seguimiento de rutas en Pulse (Blueprint):** choca con posición solo al fichar, así que se descarta.
7. **Ideas de la conversación** (dictado por voz, insignias, análisis por IA de cómo ejecuta el trabajo cada operario, reconocimiento de la máquina por IA para calcular mezclas): quedan fuera por decisión previa o por riesgo laboral y de seguridad.

## 11. Decisiones que requieren tu aprobación

1. La lista definitiva de las seis líneas (sección 2).
2. Firma asimétrica por dispositivo en lugar de HMAC.
3. Una cadena por dispositivo y otra por tenant ordenada por el servidor, y separar los datos personales de los hashes para poder borrar sin romper el ledger.
4. PWA primero y contenedor nativo en la fase 4.
5. Cola propia de sincronización tras un spike de tres días.
6. Precio híbrido de base, sede y trabajador activo como hipótesis para validar.
7. Posponer L6 o lanzarla solo como aviso de inactividad.
8. Mercado inicial en España y limpieza como primer segmento.
9. Regla de no incorporar código AGPL y de reimplementar desde cero lo que sea copyleft.
10. Presupuesto de revisión jurídica local antes de cualquier primer cliente.

## 12. Pendientes de verificación

1. Archivo LICENSE real de Atlas CMMS, Teedy, ODK Central, KoboToolbox y Frappe Framework.
2. Estado actual del real decreto del registro digital (leer BOE y La Moncloa) y texto en el BOE del artículo 34.9 del Estatuto de los Trabajadores.
3. Cifras de precio de Supabase (cómputo, funciones, almacenamiento) y de la tarifa de SMS por operador.
4. Precio de los sellos cualificados con volumen real.
5. Normas de seguridad privada y prevención de riesgos aplicables a L6.
6. Cobertura de eventos con usuario en paneles de alarma y APIs de llaves y de sensores.
7. Mercados sin investigar a fondo: Colombia, México, Argentina, Canadá, China, Singapur, Sudáfrica, Portugal y Emiratos.
8. Cualquier cifra de tamaño de mercado frente a la fuente oficial.
9. Licencia, versión y avisos de seguridad de cada pieza técnica abierta, leyendo el archivo LICENSE y el repositorio, y revisión jurídica de PostGIS, de la licencia FSL de PowerSync y de Sentry.
