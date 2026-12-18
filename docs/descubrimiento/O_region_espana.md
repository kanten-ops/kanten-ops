# Estudio de la oferta en España

Fecha de lectura: 29-11-2026. Región: España. Archivo de la semilla de partida: `docs/descubrimiento/O_semillas_proveedores.md`.

**Estado del estudio: parcial tras la actualización del 30-11-2026 (sección 10).** La lectura inicial del 29-11-2026 quedó como histórico. Los créditos de Firecrawl se agotaron después de 15 consultas correctas (búsquedas y lecturas de página). Las cuatro búsquedas siguientes devolvieron error de créditos y no se ejecutaron, así que el estudio termina ahí, como indica la instrucción de parar ante un error de créditos. Los créditos diarios de MCP se renuevan el 30-11-2026 a las 06:44 UTC según la respuesta del servicio. Las familias de rondas y de nómina española quedan sin verificar, y varios proveedores de la semilla no se han comprobado.

## 1. Método y marcas

Para cada proveedor se buscaron las mismas doce columnas: país, tamaño, cliente objetivo, módulos, precio publicado, plan gratuito, evidencia verificable, trabajo sin conexión y hardware, integraciones, reseñas y marca. En la columna de tamaño, G significa gran empresa o filial de grupo grande, M mediana y P pequeña o local. La última columna, marca, indica si el dato de esa fila tiene verificación V, R o NV.

- **V**: leído hoy en la fuente primaria. Se indica la URL. Los datos de precio se leyeron en la página del proveedor salvo que se indique lo contrario.
- **R**: fuente secundaria o extracto de resultados de búsqueda que no es la página del proveedor.
- **NV**: no verificado. Donde la página no publica un dato se escribe «no publicado».

Las URL leídas el 29-11-2026 son: `woffu.com/es/precios-woffu/`, `sesamehr.es/precio/`, `factorial.es/plan-de-precios`, `infraspeak.com/es/planes`, `getmaintainx.com/pricing` y `signaturit.com/es/precios/`. Kenjo se consultó por extracto de búsqueda de `kenjo.io/es/tarifas`, porque la lectura completa devolvió un contenido demasiado grande para procesarse. Los datos de Kenjo se marcan V solo para el extracto.

## 2. Control horario y presencia

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Woffu | España (sitio en español; sede NV) | M (NV) | Micro (Lite, hasta 10 empleados); mediana y grande (Pro y Enterprise) | Fichajes, ausencias, documentos, comunicación; turnos y talento en Enterprise o como producto aparte | Lite desde 1,5 € por usuario y mes, mensual o anual. Pro y Enterprise a medida, facturación anual. IVA no publicado. | No. Solo prueba gratuita | No se publica registro inalterable ni firma de registros. Cita ISO/IEC 27001, 27018 y 27701. Restricción de fichaje por IP y geolocalización en todos los planes | Sin conexión: no publicado. Fichaje por app móvil, ordenador o tablet. Terminal biométrico y QR/PIN solo en Enterprise | API, ERP, biométricos, AD FS y Azure AD en Enterprise. WhatsApp, Slack y Teams bajo demanda | Dato propio: 4,8/5 de satisfacción. GetApp NV | V |
| Sesame HR | España (NV en la lectura) | P a M según semilla (NV). Desde 15 empleados según su precio | Pymes desde 15 empleados | Core, control horario, vacaciones y ausencias, turnos, tareas, reclutamiento, comunicación, cultura, desempeño, formación, nóminas, gastos, retribución flexible, adelanto de nómina, API y MCP, SSO, firma | Essential 5,25 €, Connect 6,00 €, Growth 6,75 €, Scale 9,00 € por empleado y mes, facturación mensual y sin IVA (tabla comparativa). Las tarjetas muestran 4,75 / 5,50 / 6,25 / 8,00 sin indicar periodo. Mínimo de 15 empleados | No. Prueba gratis | Figura «corrección de fichajes» en Business, lo que indica que el registro admite correcciones. No describe cadena de hashes ni firma del registro | Fichaje web, app, QR y terminal tablet con geolocalización. Sin conexión: no mencionado | A3innuva en Core Business. API y MCP a 0,50 € por empleado y mes. SSO SAML 2.0 a 0,50 €. Firma Signaturit | Capterra y GetApp: 4,7 con 10.432 valoraciones, según la web. Dato del proveedor | V |
| Factorial | España (sede NV) | M (NV) | Pymes y medianas. Página sin segmentación visible | Core, tiempo (ausencias, control horario, turnos), talento, finanzas (gastos, asesoría y nómina, proyectos, compras), IT | Desde 5,50 € por empleado y mes según Rankia (R). La página oficial titula «desde 5€ al mes» y en la lectura no aparecen cifras por plan | Prueba sin tarjeta (R). Plan gratuito no publicado | No se menciona registro inalterable. Aprobación de registro horario y geolocalización (V) | Sin conexión y hardware: no publicado | NV | Sin cifra verificada (R) | V para módulos. R para precio |
| Kenjo | Alemania y España. Fundada en Berlín por fundadores españoles (R, Tramitapp) | NV | Pymes | Control horario, RRHH, formación, desempeño | Starter 6,0 € y Growth 10,0 € por empleado y mes. Connect a consultar. IVA NV | No publicado en el extracto | No publicado en el extracto | Punto de fichaje: terminal instalable en el centro, fichaje por QR o PIN (V, extracto) | NV | NV | V, solo extracto |

Ausencias y vacaciones se cubren dentro de las mismas plataformas. Woffu tiene gestión de solicitudes por días u horas, anexo de justificantes y niveles de aprobación en todos sus planes, y calendario por departamentos y reglas de coincidencia desde Pro (V). Sesame incluye solicitud online, saldos, flujos de aprobación y bolsa de horas en Business, y bloqueo de periodos pico y restricciones por equipo en Enterprise (V). Factorial incluye políticas de ausencias y compensación de horas extra (V). Ninguna de las tres publica un mecanismo de evidencia verificable para las ausencias, de modo que la columna de evidencia de la tabla anterior vale también para ellas.

## 3. Variables de nómina

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Sesame HR (gestor de nóminas) | España | Ver tabla anterior | Pymes desde 15 empleados | Prenómina automática, variables de nómina (pluses, comisiones, dietas), histórico de incidencias, alertas, exportación, comunicación con la gestoría, distribución automática de nóminas | Módulo de un solo nivel dentro del precio del plan. No hay precio propio publicado | No | Histórico de incidencias, sin cadena inalterable publicada | No aplica | Exportación de datos. Portal de gestoría. A3innuva en Core | Ver tabla anterior | V |
| Factorial (asesoría y cálculo de nómina) | España | M (NV) | Pymes que externalizan la nómina | Cálculo de nómina de principio a fin, asistencia laboral y fiscal por socios certificados, datos en tiempo real | No publicado en la lectura | No | No publicado | No publicado | NV | Sin cifra verificada | V para módulos. NV para precio |
| Woffu (distribución de nómina) | España | M (NV) | Empresas con nómina propia que quieren distribuirla | Distribución de nóminas, división automatizada con IA en Enterprise, firma digital bajo demanda | Ver tabla de control horario | No | Firma digital bajo demanda (V) | No aplica | API y ERP en Enterprise | Ver tabla de control horario | V. No es un módulo de variables |
| A3innuva, Sage y otros de gestoría | España | G (NV) | Gestorías y empresas con nómina propia | NV | NV | NV | NV | NV | NV | NV | NV. Sin verificar |

La semilla citaba A3 y Sage como sistemas a los que exportar. No se han leído sus páginas, así que su tamaño y su cobertura siguen sin verificar. Sesame se integra con A3innuva en el plan Core Business (V), que es el único enlace verificado con un sistema de nómina español.

## 4. Mantenimiento y órdenes de trabajo

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Infraspeak | Portugal según semilla (NV en la lectura) | NV. Su web cita clientes como Siemens, Sotecnica y Vila Galé | Gestión de instalaciones y mantenimiento de empresas medianas y grandes | Órdenes de trabajo, activos, mantenimiento preventivo, inventario, compras, proveedores, solicitudes | No publicado. «Planes a medida» | No publicado | No publicado | App móvil y web para equipos de campo (V). Sin conexión: NV | Infraspeak Hub con ERP, CRM, BMS e IoT (V) | Dato propio: Capterra 4,8/5 (V, sitio) | V |
| MaintainX | Estados Unidos (NV en la lectura) | G según su web: más de 14.000 equipos (dato propio) | Equipos de mantenimiento en inglés; Basic para equipos pequeños; Premium y Enterprise para plantas con varios sitios | Órdenes de trabajo, procedimientos, activos, inventario, compras, tiempo y coste, mantenimiento preventivo, IA en Premium y Enterprise | Basic 0 USD. Essential 20 USD por usuario y mes con facturación anual (25 mensual). Premium 65 USD con facturación anual (75 mensual). Enterprise a medida. Impuestos según jurisdicción, sin cifra de IVA | Sí, Basic con límites: 2 órdenes con procedimientos al mes, 2 preventivas repetitivas activas, 5 órdenes con imágenes al mes (V) | SOC 2 Tipo 2, ISO 27001 y RGPD citados. Sin registro inalterable publicado | Modo sin conexión aparece en la tabla de funciones. Qué plan lo incluye no se puede asignar con seguridad en el extracto (NV). Códigos QR y de barras para activos (V) | API REST abierta en Premium. Integraciones ERP y de negocio, SSO y multisitio en Enterprise. Zapier (V) | G2 4,8/5 según la web. Capterra 4,8 con 1.080 valoraciones (R, extracto) | V |
| Fracttal One | NV | NV | Mantenimiento industrial | NV | Un plan según Capterra (R) | NV | NV | NV | NV | Capterra 4,6 con 1.785 valoraciones (R) | R |
| FreeMaint | NV | NV | Mantenimiento de pequeñas empresas | Mantenimiento preventivo, activos, inventario, app | Core con usuarios ilimitados a 0 USD según su blog (R) | Sí según su blog (R, es un competidor declarado) | NV | NV | NV | NV | R |

Otras referencias citadas en fuentes secundarias, sin leer su página oficial: Tractian como alternativa a Infraspeak (R), Connecteam desde 29 USD al mes con 4,6 en Capterra (R) y Jobber desde 39 USD al mes (R). La semilla cita UpKeep y Limble, Odoo, Planon y Praxedo sin verificar.

## 5. Rondas y visitantes

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Proxyclick (Eptura) | Origen NV en la semilla (Bélgica). Propiedad de Eptura (R) | M según semilla (NV) | Gestión de visitantes en empresas con recepción | Pases de visita, flujos de aprobación, listas de vigilancia, badges | Por presupuesto. Dos niveles de precio por cotización (R, Capterra y Softwareadvice). Una fuente secundaria cita desde 100 USD al mes por sede (R, sin verificar) | No | NV | Tabletas de recepción y badges (R) | API de Eptura y webhooks. Integración con control de accesos (R, Capterra) | Capterra y Softwareadvice con 4,4 (R) | R |
| Envoy | Estados Unidos (NV) | M según semilla (NV) | Recepción de oficinas | Visitantes y registro de entradas | Plan gratuito limitado y planes de pago desde 329 USD al mes (R, Entry2exit, sin verificar) | Sí, limitado (R) | NV | NV | NV | NV | R |
| Rondas (ningún proveedor verificado) | NV | NV | Seguridad privada y mantenimiento de instalaciones | Rondas con NFC o QR | No se pudo buscar | NV | NV | NV | NV | NV | NV. Sin verificar |

No se verificó ningún proveedor de rondas. La semilla cita Silvertrac, Patrol Points y Trackforce Valiant, todos sin verificar. Salto, Kisi, Brivo y SwipedOn tampoco se han leído.

## 6. Firma y sello con valor legal

Esta familia no estaba en el encargo, pero la semilla la vincula con la subetapa 1.2b, así que se verificó el proveedor principal.

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Signaturit Group (Namirial) | España. Prestador cualificado de servicios de confianza según la propia web (V) | G por pertenencia a Namirial (V en el banner, tamaño NV) | Profesionales, pymes y grandes empresas | Firma simple, avanzada con biometría, cualificada con certificados QSCD en IvSign desde Business+, plantillas, envío por lotes, burofax online, notificaciones, flujo secuencial | Business 35 € por usuario y mes con facturación anual (43 mensual). Business+ 57 € con facturación anual (72 mensual). Enterprise a medida. IVA NV | Solo prueba gratuita | Documento probatorio en PDF. Audit trail por firma (NV en el nivel). Firma cualificada en Business+ (V) | No aplica | Zapier en Business+. API en Enterprise. IvSign | Sin cifra verificada | V |
| Certifirm (alternativa) | NV | NV | Pymes con firma y entrega certificada | Firma y entrega certificada | Plan gratuito y planes desde 15 € al mes más IVA por cuenta (R, proveedor) | Sí (R) | NV | NV | NV | NV | R |

El sello cualificado de tiempo, que la semilla propone para OpskrOn, no aparece en la página de precios de Signaturit. Solo aparece en su blog, como concepto (R). Para confirmar que lo ofrece hay que leer la documentación del servicio de sellado.

## 7. Huecos por tamaño de cliente

**Microempresa (1 a 10 empleados).** Woffu Lite cubre este tamaño con 1,5 € por usuario y mes, y MaintainX Basic ofrece un plan gratuito con límites (V). Ningún proveedor verificado publica un registro inalterable en este tramo. El hueco es el que OpskrOn describe para el Nivel 1 Liviano: un fichaje sin hardware con evidencia que el cliente pueda comprobar. Woffu Lite comparte con OpskrOn la restricción por geolocalización (V), y Sesame comparte el fichaje por QR con terminal tablet (V), pero ninguno de los dos lo vende como registro verificable. Ninguna de las páginas leídas dice trabajar sin conexión en control horario, así que la resiliencia offline también queda sin competidor verificado en este tramo.

**Pyme (desde 15 empleados hasta unos cientos).** Sesame, Kenjo y Factorial publican precios por empleado, y Sesame cierra el mínimo en 15 empleados (V). Woffu no publica precio en Pro, y Factorial no publica cifras por plan en la lectura (V). El hueco está en la compra por módulos con turnos y nómina en un mismo contrato. Sesame lo ofrece con turnos y prenómina a nivel Business (V), y Factorial combina turnos, control horario y nómina (V). OpskrOn coincide con ambos en el modelo modular por niveles, pero ninguno dice que sus registros sean inalterables. Cuando una pyme necesite demostrar la jornada ante una inspección, la corrección de fichajes que vende Sesame sugiere que el registro original puede cambiar, y la página no explica cómo queda esa corrección en el historial.

**Gran empresa o filial de grupo.** Woffu Enterprise ofrece API, ERP, biométricos y AD FS (V). Sesame Scale ofrece SSO, API y servidor MCP (V). MaintainX Enterprise ofrece integraciones ERP, multisitio y SSO (V). Ninguna publica precio, y ninguna describe encadenamiento de eventos, firma de registros en servidor ni vinculación de terminales por clave de hardware, que son las tres piezas de la seguridad de OpskrOn. Las certificaciones ISO 27001 y 27701 de Woffu y el SOC 2 de MaintainX son lo más parecido a lo que dicen los proveedores (V). Hay una coincidencia: Woffu permite centros, calendarios y convenios ilimitados en Pro, y Sesame ofrece gestión multiempresa y entidades legales en Enterprise (V). Eso se parece a la configuración en tres niveles de OpskrOn (plataforma, tenant y centro), aunque sin la parte de reglas versionadas como datos.

**Rondas y visitantes.** No hay proveedores de rondas verificados, y los de visitantes solo se conocen por fuentes secundarias (R). Proxyclick y Envoy venden recepción y control de visitas, no rondas con verificación de paso. Ninguno dice que sus registros sean inalterables. Para este hueco falta leer al menos Silvertrac, Patrol Points y Salto antes de concluir nada.

**Mantenimiento.** Infraspeak y MaintainX cubren órdenes de trabajo con app móvil (V). Solo MaintainX publica un plan gratuito con límites (V). Ninguno de los dos publica un registro inalterable ni firma de actas. OpskrOn se diferencia por eso en la parte de evidencia. Los dos lo dicen con certificaciones de seguridad y no con cadenas de registros.

## 8. Correcciones a la semilla

- **Sesame HR**: confirmado. El tamaño P a M de la semilla no encaja con el mínimo de 15 empleados que publica la web. Es un producto de pyme.
- **Woffu**: confirmada la oferta Lite a 1,5 € para hasta 10 empleados. El tamaño M queda sin verificar.
- **Factorial**: confirmada la presencia en control horario y nómina. El precio por plan no aparece en la lectura y el tamaño queda sin verificar.
- **Kenjo**: confirmados los precios Starter y Growth en el extracto. Su origen es Berlín con fundadores españoles según fuente secundaria (R).
- **Infraspeak**: confirmada la oferta. El origen portugués y el tamaño M de la semilla siguen sin verificar.
- **MaintainX**: confirmado el plan Basic gratuito con límites. Su tamaño según su propia web es de 14.000 equipos o más.
- **Signaturit**: confirmado el país. La semilla lo describe como pequeño o mediano, pero la web lo presenta como parte del grupo Namirial, así que el tamaño cambia a G por pertenencia (V).
- **Proxyclick**: confirmado que pertenece a Eptura (R). El origen belga de la semilla no se ha verificado.
- **Envoy**: solo confirmado por fuente secundaria (R).
- **Sin verificar**: Personio, Planday, Quinyx, Clockodo, Papershift, Shiftbase, Zucchetti, dormakaba, Salto, Kisi, Brivo, SwipedOn, Silvertrac, Patrol Points, Trackforce, Lleida.net, Planon, Praxedo, Odoo, UpKeep, Limble, Jibble, Clockify, Buddy Punch, Deputy, Homebase y los proveedores de México.

## 9. Pendientes

Estado al 30-11-2026: Kenjo, Silvertrac, Patrol Points, Salto, Zucchetti, Personio, Planday, Skello, Fiix, A3innuva, Clockify, Buddy Punch, Jibble y Deputy se leyeron ese día y figuran en la sección 10. Silvertrac y Skello no resolvieron en su dominio .com (error de DNS), así que se usaron sus webs oficiales en trackforce.com y skello.es. Los puntos de esta lista se conservan como histórico.

- Repetir la lectura de Kenjo con una URL de página más pequeña, o con formato de enlaces, para confirmar el precio de Connect y los módulos.
- Leer Silvertrac, Patrol Points y Salto para cubrir rondas y accesos.
- Leer Zucchetti, Personio y Planday para la oferta europea de presencia.
- Leer las páginas de A3innuva y Sage para la integración de nómina española.
- Preguntar al proveedor, por escrito o en la documentación, cómo se conserva el historial de una corrección de fichaje en Sesame y Woffu. Este dato decide si su evidencia sirve para la inspección.
- Confirmar si Signaturit ofrece sello cualificado de tiempo en su servicio de sellado.
- Reanudar el estudio cuando se renueven los créditos, empezando por las familias sin verificar.

## Resumen

- Estudio de España con 29-11-2026 como fecha de lectura. Se verificaron cinco proveedores en página oficial (Woffu, Sesame HR, Infraspeak, MaintainX y Signaturit), Factorial solo en módulos, y Kenjo por extracto de búsqueda.
- Los créditos de Firecrawl se agotaron tras 15 consultas correctas. El estudio es parcial y se marca como tal.
- Rondas no tiene proveedores verificados. Visitantes solo tiene fuentes secundarias.
- Ningún proveedor verificado publica registros inalterables ni cadena de eventos en control horario, mantenimiento ni firma de jornada.
- Woffu Lite cubre microempresas hasta 10 empleados a 1,5 € por usuario y mes. MaintainX Basic es gratuito con límites. Ninguno publica evidencia verificable.
- Sesame HR publica precios por empleado y módulos, con mínimo de 15 empleados. Su corrección de fichajes sugiere que el registro se puede editar, y eso merece una pregunta directa.
- Woffu Enterprise, Sesame Scale y MaintainX Enterprise tienen API y ERP, pero no publican precios ni seguridad más allá de certificaciones.
- Signaturit ofrece firma cualificada en Business+ a 57 € por usuario y mes con facturación anual. El sello de tiempo no aparece en su página de precios.
- Se corrigieron cuatro datos de la semilla: tamaño de Sesame, tamaño de Signaturit, propietario de Proxyclick y alcance de las pruebas de Factorial.
- No se modificó `docs/ESTADO_Y_PENDIENTES.md` porque la instrucción limita la salida a este archivo.
- No se hizo commit ni push.

## 10. Actualización del 30-11-2026

Esta sección recoge lo leído con los créditos repuestos. Las URL leídas hoy con marca V son las de cada fila. Se usaron las páginas oficiales de cada proveedor y, donde había que contrastar, una fuente secundaria marcada R. Lo que la página no publica se escribe como no publicado, y lo que no se pudo leer queda como NV. Las lecturas fallidas no se repitieron.

### 10.1 Control horario, presencia y turnos

| Proveedor | País y tamaño | Cliente objetivo | Precio publicado | Plan gratuito | Fichaje y sin conexión | Evidencia y seguridad declaradas | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|
| Skello | España, sede en Barcelona (V). Declara 30.000 empresas y 700.000 empleados (declaración propia, V) | Equipos operativos: restauración, comercio, farmacia, construcción, industria y limpieza (V) | No publicado en la home ni en la página de control horario (V). Fuentes secundarias citan 59 € y 79 € al mes para planificación y 49 € y 69 € para fichaje, con cifras contradictorias entre ellas (R, NV) | No. Prueba de 14 días (V) | Fichaje con PIN en tablet, o desde la app con geolocalización solo en el momento del fichaje (V). La tablet sigue fichando sin conexión y sincroniza después (V). El móvil necesita cobertura (V) | Foto o firma opcional al fichar. Historial de fichajes para inspección y correcciones antes de validar (V). Conservación de cuatro años (V). La página de seguridad no devolvió contenido legible, así que el cifrado y las certificaciones quedan NV. No se describe encadenamiento de registros (V, por ausencia en lo leído) | Conexión con software de nómina, SIRH y variables de nómina (V). Página de integraciones no leída (NV) | Declaración propia: 4,5/5 en más de 2.000 reseñas de Trustpilot (V, texto de la página) | V |
| Kenjo | Berlín según Capterra, fundada en 2017 (R). Presente en España (R) | Pymes | Starter 6,0 € y Growth 10,0 € por empleado y mes (V, página de tarifas de Kenjo). Connect a consultar mediante calculadora (V). Capterra muestra un precio inicial de 2,60 € (R), que no coincide con la cifra del proveedor. Se usa la del proveedor | Prueba gratuita (R, Capterra) | Punto de fichaje instalable en el centro, con fichaje por QR o PIN (V). Registro en tiempo real con reloj de fichaje (V, Growth y Connect) | Planilla de horas en PDF firmada con certificado digital de Kenjo (V, Growth). Sin cadena criptográfica publicada (V, por ausencia) | APIs e integraciones en Connect (V). Plantillas de turnos y disponibilidad en Connect (V) | Capterra ES: 4,2 con 56 opiniones, 84 % positivas (R) | V para planes. R para ciudad y precio de Capterra |
| Zucchetti HR Gestión del Tiempo | España, división del grupo Zucchetti (V). Tamaño NV | Empresas con sedes descentralizadas y varias empresas en un mismo entorno (V) | No publicado. Formulario de demo (V). La metadata de la página indica prueba gratis (V) | No mencionado (NV) | Fichaje por navegador web, terminal y app ZClockIn. Registro de entradas y salidas (V). Sin conexión: NV | Control de accesos por grupo de personas y tipo de sección (V). Registro de quién inserta o modifica datos personales, con seguimiento de cambios (V). Sin cadena criptográfica (V, por ausencia) | HR Analytics, nóminas, costes y vacaciones (V) | Solo testimonios sin nota (V) | V |
| Personio | España con página propia (V). Declara empresas de 10 a 10.000 empleados (V) | Empresas medianas y grandes (V) | No publicado. Presupuesto a medida y cuota de alta según tamaño (V) | No publicado (NV) | App de registro de entrada, geolocalización y delimitación geográfica aparecen en la comparativa, pero la tabla aplanada no permite asignarlas a cada plan con seguridad (NV) | Documentos y firmas ilimitadas desde CorePro (V). Control de acceso por rol (V). Entorno de pruebas y SLA del 99,9 % solo en Enterprise (V) | Más de 200 integraciones y Marketplace (V). API en CorePro (V) | Sin nota propia. Insignias G2 de la categoría de control horario en España (V, texto de la imagen) | V |
| Planday | Origen NV. La página no lo declara y la moneda de sus precios no es clara (V, discrepancia). Tamaño NV | Equipos con turnos en hostelería, comercio y servicios (V, testimonios) | Starter 2,99 por usuario y mes con mínimo de 5 usuarios. Plus 4,49 por usuario y mes más una cuota mensual de 15 con mínimo de 10. Pro a medida (V). La tabla muestra el símbolo de dólar y el título habla de libras (V, discrepancia) | 30 días de prueba sin tarjeta (V) | Registro de tiempo y reglas de tiempo de trabajo con avisos de cumplimiento en Starter (V). Sin conexión: NV | No se describe cadena inalterable (V, por ausencia). Documentación de cumplimiento no leída (NV) | Integraciones y API en Plus (V). Xero en un testimonio (V) | Solo testimonios sin nota (V) | V |
| Buddy Punch | Estados Unidos, precios en dólares (V). Tamaño NV | Pymes con horarios y turnos (V) | Starter 4,99 USD por usuario y mes con facturación anual, y 5,99 mensual. Pro 6,99 y 7,99. Advanced 12,99 y 13,99. Cuota base de 19 USD al mes (V) | No. Prueba de 14 días sin tarjeta (V) | Fichaje por app móvil y GPS en cada fichaje (V). Modo sin conexión solo en Pro (V). Geovallas y QR solo en Pro (V). Seguimiento GPS en tiempo real como complemento de 2 USD por usuario (V) | Foto al fichar en Pro (V). Registro de actividad de cambios en Pro (V). SSO con Okta y SAML solo en Advanced (V) | Integraciones con nóminas y contabilidad (V). API y MCP desde Pro (V) | Testimonios sin nota (V) | V |
| Jibble | Estados Unidos (NV). Tamaño NV | Equipos de campo, construcción y empresas grandes (V) | Gratuito para usuarios ilimitados (V) | Sí, gratuito para siempre (V) | Fichaje sin conexión que sincroniza después (V). Kiosco compartido con PIN o NFC (V). Geovallas (V) | Verificación con reconocimiento facial y selfie al fichar (V). GPS en cada fichaje y seguimiento GPS (V). SSO y 2FA en Enterprise (V). Registro de auditoría declarado (V) | Slack, Microsoft Teams, QuickBooks, Xero y Deel (V) | Capterra 4,8 (R, Jibble la publica en su página). App Store 4,8 (R) | V |
| Deputy | Estados Unidos (V). Tamaño NV | Pymes de hostelería, comercio y servicios (V) | Lite 5 USD, Core 6,50 y Pro 9 por usuario y mes, sin IVA (V). Mínimo de gasto mensual de 30 USD (V) | No. Prueba de 30 días en los complementos (V) | Fichaje con app, tablet, reloj y geolocalización de fichaje (V). Biometría en Core (V). Sin conexión: NV | Pro con SSO y roles personalizados (V). Analytics+ con informes de auditoría (V) | Integraciones con nómina Paycor y RRHH (V). API (V) | Afirma más de 390.000 clientes (declaración propia, V) | V |
| Clockify | Estados Unidos (V). Tamaño NV | Equipos de cualquier tamaño (V) | Basic 5,49 USD y Standard 7,99 USD por usuario y mes con facturación anual, con 6,99 y 9,99 mensual (V). Resto de planes NV en la asignación | Sí, plan gratuito (V) | Fichaje desde móvil y escritorio, también sin conexión (V). Kiosco con QR, personalizable (V). GPS como función de un plan superior (V) | Foto al fichar en kiosco (V). SSO en un plan superior (V, asignación NV) | 100 integraciones (V). QuickBooks (V) | Sin nota en la página leída | V |

Los datos de precio de Buddy Punch, Jibble, Deputy y Clockify están en dólares. No se convierten a euros ni se añade IVA, porque las páginas no publican tipos para España. Jibble y Clockify publican planes gratuitos con límites de funciones, pero no un registro verificable.

### 10.2 Rondas y vigilancia

| Proveedor | País y tamaño | Cliente objetivo | Precio publicado | Plan gratuito | Fichaje y sin conexión | Evidencia y seguridad declaradas | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|
| Patrol Points (Condo Control) | Canadá y Estados Unidos, fundada en 2008 (R, Slashdot). Declara 11 países y 10.000 usuarios (declaración propia, V) | Empresas de seguridad y administradores de propiedades (V) | Planes Core y Premium sin cifra publicada, con petición de presupuesto (V). Cargo adicional por checkpoints NFC (V). Cargos de alta y hardware a 30 días (V) | No | Rondas con NFC desde el móvil, sin hardware específico (V). Modo sin conexión con sincronización (V). Geolocalización opcional al iniciar la patrulla (V) | Premium incluye registro de seguridad, control de llaves, entradas autorizadas y parking (V). Sin cadena criptográfica publicada (V, por ausencia) | Slashdot lista Gmail y Outlook (R). La lista de integraciones de la propia web no se leyó (NV) | Slashdot: 0 valoraciones (R) | V |
| Silvertrac (Trackforce) | Trackforce, 15 años de historia (V). Origen en Estados Unidos según fuente secundaria (R). Tamaño NV | Empresas de seguridad privada (V) | No publicado. Pagos mensuales sin contratos (V). Una fuente secundaria cita desde 500 USD al mes sin verificar (R, NV) | No publicado (NV) | Rondas con puntos de control ilimitados y GPS con geovallas en tiempo real (V). Alertas de desvío de la ruta (V). Sin conexión: NV | Notificación de incidentes con foto, audio y marca de tiempo (V). Informes diarios automáticos (V). Portal de cliente (V). Sin cadena ni firma declarada (V, por ausencia) | No se leyeron integraciones (NV) | Capterra 4,8 sobre 5 (declaración propia, V) | V |
| Salto (control de accesos, no de rondas) | Salto Systems, con página de España (V). Tamaño NV | Edificios con control de accesos. No es herramienta de rondas ni de presencia (V) | No publicado (NV) | No (NV) | Llave digital con PKI y cifrado asimétrico, PIN, etiquetas MIFARE DESFire EV2 y comandos con contraseña de un solo uso (V). Comunicación por túnel TLS con certificados x509 y autenticación multifactor en las apps (V). Auditorías de seguridad externas declaradas (V) | Exportación no leída (NV) | NV | V para seguridad. No se leyó su producto de presencia |

Silvertrac declara seguimiento GPS en tiempo real. Ese hecho contrasta con la regla de OpskrOn, que toma la posición solo en el instante del fichaje, y debe tenerse en cuenta al comparar.

### 10.3 Mantenimiento

| Proveedor | País y tamaño | Cliente objetivo | Precio publicado | Plan gratuito | Fichaje y sin conexión | Evidencia y seguridad declaradas | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|
| Fiix (Rockwell Automation) | Propiedad de Rockwell Automation (V). Tamaño G por pertenencia (V) | Equipos de mantenimiento, de pequeños a multisite (V). Clientes citados: Siemens, Magna y Ocado (V) | Free 0 USD. Basic 45 USD y Professional 75 USD por usuario y mes. Enterprise a medida. Complemento Lite License por contacto (V). IVA no publicado | Sí, con 25 PM activos, órdenes de trabajo y app móvil (V) | App móvil y web. Trabajo sin conexión declarado (V) | Autenticación multifactor, cifrado SSL de 256 bits, copias diarias (V). Registro de auditoría y firma electrónica solo en Enterprise (V). Política de seguridad no leída (NV) | Integration Hub, API abierta y apps prediseñadas (V). Integraciones ERP y API personalizadas con coste adicional en Enterprise (V) | Más de 900 reseñas en Capterra, Gartner, Software Advice y G2 (V, texto), sin nota leída | V |

### 10.4 Firma y nómina

**A3innuva Nómina (Wolters Kluwer).** Página oficial de la marca leída (V, wolterskluwer.com/es-es/solutions/a3innuva-nomina). Es un programa de nómina en la nube para asesorías y empresas, con cálculo de nóminas y seguros sociales, carga automática de más de 1.400 convenios (V) y presentación directa a TGSS, INSS y SEPE (V). Se integra con a3asesorGes, contabilidad y ERP (V). La firma electrónica cualificada se activa con a3doc cloud (V). El registro horario va por otro producto, a3HRgo, en web y app (V). El precio se pide a presupuesto (V). Tamaño de la marca dentro del grupo Wolters Kluwer (V, por la marca), sin cifra.

Este dato confirma el enlace de Sesame con A3innuva que ya figuraba en la sección 3, y añade que la nómina y el registro horario son productos separados en este proveedor.

**Firma y sello.** No se leyó la documentación del servicio de sellado de Signaturit. La pregunta sobre el sello cualificado de tiempo queda abierta.

### 10.5 Hallazgos

- Ningún proveedor leído hoy publica una cadena de registros criptográfica para el fichaje. Todos hablan de historial, auditoría o correcciones. Skello declara que se puede añadir o corregir un fichaje antes de validar las horas. Esa corrección sigue sin describirse en el historial, lo que mantiene abierta la pregunta de la sección 9 sobre si la evidencia sirve para inspección.
- El modo sin conexión aparece en Skello, Patrol Points, Jibble, Fiix y Buddy Punch (solo Pro). Con esto, la resiliencia offline ya no es un hueco exclusivo en el tramo de microempresa, pero sí lo sigue siendo la combinación con registro verificable.
- Buddy Punch y Clockify reservan el GPS a planes de pago o complementos, y Buddy Punch vende el seguimiento en tiempo real como complemento aparte. Jibble ofrece GPS con cada fichaje y seguimiento GPS (V), sin precisar en la página leída si es de pago. Silvertrac declara seguimiento en tiempo real. Estas funciones chocan con la regla de OpskrOn de tomar la posición solo en el fichaje, y eso puede servir como argumento de diseño.
- Los precios publicados por proveedores españoles siguen siendo escasos. Skello, Zucchetti y Personio no publican tarifas; solo Kenjo lo hace en euros.

### 10.6 Lo que sigue sin verificar

- Seguridad y certificaciones de Skello: la página de seguridad no devolvió contenido legible y no se reconstruye.
- Precio de Connect de Kenjo: solo está en calculadora.
- Asignación por plan de geolocalización, delimitación y SSO de Personio: la tabla aplanada no permite asignarlas con seguridad.
- Moneda de Planday: la página muestra el símbolo de dólar y su título habla de libras. Hasta resolverlo, los precios de Planday no tienen moneda cierta (V, discrepancia).
- Silvertrac: precio, sin conexión e integraciones.
- Salto: no se leyó su producto de rondas ni precios. Sus páginas de seguridad son de cerraduras y control de accesos, no de presencia.
- Clockify: asignación de funciones de los planes Pro y Enterprise (NV).
- Sin leer hoy de la semilla: Clockodo, Papershift, Shiftbase, Quinyx, dormakaba, Brivo, Kisi, SwipedOn, Trackforce Valiant, Lleida.net, Praxedo, Odoo, UpKeep, Limble, Tractian y Connecteam. Jibble y Deputy sí se leyeron, con sus páginas en inglés.
</content>
