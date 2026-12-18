# Mercado C: órdenes de trabajo, GMAO, servicios de campo y software de limpieza

Versión 0.1, 24 de noviembre de 2026. Estudio de mercado para la línea L3 de OpskrOn y para el primer caso de validación, la limpieza con muchos centros pequeños. Amplía `docs/paquetes_lineas/L3_ordenes_mantenimiento/01_descubrimiento.md` y `docs/descubrimiento/C_operaciones_competidores.md` sin repetirlos: allí están las licencias y el catálogo de piezas abiertas, aquí está el mercado comercial y el hueco de la limpieza. No se citan precios, solo el tipo de cobro.

## 0. Método y límites

Se estudiaron 22 empresas o proyectos con búsquedas web. Ninguna marca es V. Los cuatro sitios oficiales que se intentaron abrir (infraspeak.com, praxedo.com, mobility-work.com y orangeqc.com) devolvieron un error de resolución de nombres, porque el proxy de la sesión no los permite. Tras ese fallo se dejó de intentar más sitios, de modo que todo dato de funciones, offline, integraciones y cobro procede del resumen de un buscador sobre páginas oficiales, fichas de tiendas de aplicaciones, directorios (Capterra, G2, GetApp, Software Advice) o páginas de competidores, y lleva la marca **R**. Un dato de un competidor sobre otro competidor se marca R con la advertencia de su origen. Lo que no apareció en ninguna fuente o procede de mi conocimiento previo lleva **NV**; en particular, el país de varias empresas es NV cuando los resultados no lo decían. La licencia AGPL de Atlas CMMS ya se leyó en el archivo LICENSE en el informe anterior (V, allí); en esta sesión solo se confirmó que los listados discrepan entre GPL y AGPL, y prevalece el archivo.

Una limitación de fondo condiciona todo el estudio: no se encontraron foros de trabajadoras ni de empresas de limpieza con quejas de software. Las quejas de la sección 3 salen de reseñas en directorios, de prensa jurídica y de la propia admisión de un proveedor, todas R.

## 1. Tabla de empresas

### 1.1 Identidad, alcance y fuente

| # | Empresa | País | Qué hace | Líneas de OpskrOn que solapa | Tamaño y sector al que apunta | Fuente |
|---|---|---|---|---|---|---|
| 1 | MaintainX | EE. UU. NV | GMAO móvil con órdenes, procedimientos, inspecciones y chat | L3 de lleno | Equipos de 2 a 30 técnicos hasta grandes industrias, mantenimiento e instalaciones | R (página de precios y directorios, getmaintainx.com vía buscador) |
| 2 | UpKeep | EE. UU. NV | GMAO móvil con órdenes, activos, preventivo y procedimientos | L3 | Pymes y medianas, mantenimiento, HVAC, instalaciones | R (upkeep.com vía buscador) |
| 3 | Limble | EE. UU. NV | GMAO con órdenes, preventivo, QR de solicitud, informes | L3 | Pymes y medianas de mantenimiento | R (Capterra, Software Advice) |
| 4 | Fracttal One | Origen latinoamericano, presencia en España NV | GMAO con activos, QR y NFC, sensores IoT propios, app móvil | L3, parte de L2 por NFC | Industria, facility y proveedores de mantenimiento; gran base de reseñas | R (Capterra, ayuda de Fracttal, páginas de Fracttal) |
| 5 | Infraspeak | Portugal NV | Plataforma de facility management con GMAO: activos, órdenes, equipos, proveedores, stock | L3 | Servicios de instalaciones, HVAC, retail, oficinas, sanidad, educación; no menciona limpieza de forma expresa | R (Capterra, G2) |
| 6 | Mobility Work | Francia R | GMAO móvil con QR, catálogo de proveedores y visualización 3D por BIM | L3 | Industria y mantenimiento, mercado francófono | R (directorios franceses, blog del editor vía buscador) |
| 7 | Atlas CMMS | NV | GMAO de código abierto con oferta comercial y aplicación móvil | L3 | Equipos pequeños y medianos de mantenimiento, autoalojados | R (GitHub, directorios); licencia AGPL v3 leída en LICENSE en el informe previo |
| 8 | Praxedo | Francia NV | Gestión de servicios de campo: planificación, partes con formulario, firma, foto con GPS | L3, parte de L1 | Servicios técnicos y de campo de pymes y medianas; informes de intervención | R (páginas de producto y ficha de la tienda de aplicaciones vía buscador) |
| 9 | Resco Field Service+ | Eslovaquia NV | Capa móvil sin red sobre Dynamics 365 y Salesforce | L3 para quien ya usa Dynamics | Despliegues grandes sobre Microsoft | R (páginas de Resco, documentación de Microsoft) |
| 10 | ServiceTitan | EE. UU. NV | Plataforma de servicios de campo con despacho avanzado, GPS, pagos | L3, dispatcher | Contratistas grandes de climatización, fontanería y limpieza comercial en EE. UU. | R (comparativas, de competidores incluidas) |
| 11 | Jobber | Canadá NV | Gestión de pequeñas empresas de servicios a domicilio, incluida limpieza residencial y comercial | L3 simple, L1 | Hasta unas 30 personas, servicios a domicilio | R (página de comparación del propio Jobber) |
| 12 | Odoo Field Service y módulos de limpieza | Bélgica NV | ERP con planificación de intervenciones, hojas de trabajo y partes de horas; aplicaciones de terceros para firma y modo sin red | L3, L1, L4 | Pymes con ERP completo; vertical de servicios de limpieza | R (odoo.com y apps.odoo.com vía buscador) |
| 13 | Planon | Países Bajos NV | CAFM e IWMS para grandes carteras inmobiliarias, con aplicaciones para usuarios y contratistas | L3 | Grandes organizaciones y facility managers corporativos | R (descrito por Facilio, que es competidor) |
| 14 | FacilityApps | Países Bajos R | Plataforma de operaciones para limpieza y facility: personal, seguimiento, control de calidad, tareas | L1, L2, L3 | Empresas de limpieza y servicios de edificios, en más de 20 países según su página | R (páginas de FacilityApps, de marketing) |
| 15 | OrangeQC | EE. UU. R | Inspecciones de limpieza con puntuación, atajos QR, visitas con GPS | L2, L3 | Empresas de limpieza comercial pequeñas y medianas de EE. UU. | R (ficha de la tienda, Capterra) |
| 16 | Swept | EE. UU. NV | Software para empresas de limpieza comercial: fichaje con geovalla, inspecciones con foto, pedidos de trabajo, suministros | L1, L3 | Empresas de limpieza comercial; más de 50.000 limpiadores según su página | R (Capterra, GetApp, páginas de Swept) |
| 17 | Optiqo INSTA | Suecia R | Control de calidad de limpieza conforme a la norma nórdica INSTA 800 y a la danesa DS 2451-10, con soporte de NFC y QR según su ficha | L2, L3 | Limpieza y facility en el norte de Europa | R (nota de prensa de Optiqo, ficha de la tienda) |
| 18 | Auditclean (Team Service Facility, S. L.) | España R | Aplicación gratuita para iPad de control de calidad de limpieza con puntuación de 0 a 5 por parámetro, incidencias e informe al cliente, basada en UNE-EN 13549 | L3 (inspección) | Empresas de limpieza en España que auditan ante licitaciones | R (ficha en español de la tienda de aplicaciones) |
| 19 | SERDATA y PROJECT Mobile (Project Informática) | España R | ERP sectorial para limpieza y mantenimiento con personal, CRM, calidad, nóminas y aplicación de control de presencia | L1, L3, L4 | Empresas de limpieza con muchas sedes y plantilla grande | R (softwaredoit.es, tienda de aplicaciones) |
| 20 | ISS (Pure Space App y sistema de inspección de calidad de ISS China) | Dinamarca NV | Herramientas propias de un gran operador: aplicación para planificadores, supervisores y operarios; inspección con tareas, escalado de excepciones y verificación | L3 | Uso interno de un gran operador de facility; no se vende | R (páginas de ISS vía buscador) |
| 21 | SafetyCulture (iAuditor) | Australia NV | Inspecciones y listas de comprobación móviles, tareas y formación; plantillas de limpieza | L3 (checklists), L2 | Muy amplio, de pymes a grandes empresas | R (directorios, páginas en español) |
| 22 | ODK Collect y ODK Central | Internacional NV | Formularios XLSForm sin red en Android con servidor propio; Apache 2.0 leído en el informe previo | L3 (modelo de formulario) | Trabajo de campo, sector humanitario y de investigación | R (documentación de ODK vía buscador); licencia V en el informe previo |

Otros nombres que aparecieron y no se cuentan entre las 22 porque son de fichaje o de ERP general: Holded, Factorial, Odoo en su vertical, Cleverfy, Ikelma (fichaje por aplicación, kiosco compartido y WhatsApp, con página específica para limpieza), Jibble, Clockify, Turnozo, Synchroteam (gestión de personal móvil con modo sin red, firma y foto; sin mención a limpieza ni a Europa en lo leído), Facilio (CAFM con captura sin red según su marketing), BICSc Audit, OCS QM Auditor, Visionclean Control, KleanApp, Mero QC y Smart Inspect (aplicaciones de inspección de limpieza en tiendas de aplicaciones, de las que solo se leyeron fichas, sin comprobar su disponibilidad real en España). Todos R.

### 1.2 Evidencia de la visita, funcionamiento sin red, integraciones, hardware y cobro

| # | Empresa | Evidencia de la visita | Sin red | Integraciones | Vende hardware | Tipo de cobro |
|---|---|---|---|---|---|---|
| 1 | MaintainX | Fotos adjuntas; firma e inspecciones en el plan superior; QR sin confirmar | Sí, en el plan superior, con limitaciones según reseñas | API y conectores; SSO e integraciones con IoT solo en el plan empresarial según un competidor | No consta | Por usuario con niveles y plan gratuito acotado |
| 2 | UpKeep | Procedimientos y QR de reporte de seguridad; NFC no confirmado | Sí, con caché limitada de órdenes según un listado; plan que lo incluye discutido | ERP (SAP, Oracle, NetSuite, Dynamics), Zapier y API; API solo en el plan empresarial según una reseña | No consta | Por usuario con niveles |
| 3 | Limble | Fotos adjuntas; QR de solicitud de trabajo | Sí, en planes de pago según un socio | Integraciones ERP y API REST en planes superiores; SAP | No consta | Por usuario con niveles y plan gratuito acotado |
| 4 | Fracttal One | QR y NFC para identificar activos; fotos en órdenes | Sí, con descarga previa y requisitos de conexión estable; la ayuda lista fallos de sincronización y datos duplicados | Conexión con otro software empresarial, sin lista de conectores en lo leído | Sensores IoT propios (Fracttal Sense); placas no confirmadas | Presupuesto a medida según un competidor; un directorio apunta a una versión gratuita, contradicción sin resolver |
| 5 | Infraspeak | Listas de comprobación, informes y datos de activos en campo | Sí, con quejas de usuarios sobre soporte en fallos del modo offline | No detallado en lo leído | No consta | Presupuesto, NV |
| 6 | Mobility Work | QR por activo; tareas creadas en campo | Sí según un artículo de 2021, solo planes superiores y Android al principio; vigencia actual sin confirmar | Catálogos de proveedores (Rexel, Fuchs) y BIM (Sitedesk); API pública no confirmada | No consta | Por usuario con niveles |
| 7 | Atlas CMMS | Código de barras e identificador NFC en el modelo, según el informe previo | Sin confirmar | API; ver licencia | No consta | Autoalojado gratis, licencia comercial aparte y nube gestionada |
| 8 | Praxedo | Formulario con firma en pantalla, cámara integrada y foto con etiqueta GPS | Sí, según la tienda de aplicaciones; un tercero lo matiza | Conectores y API abierta hacia ERP, CRM y contabilidad; Sage, Salesforce, QuickBooks, Business Central | No consta | Por usuario, presupuesto NV |
| 9 | Resco Field Service+ | Fotos y firmas sin conexión | Sí, es su razón de ser | Dynamics 365 y Salesforce; los datos viven en el tenant del cliente | No | Por usuario |
| 10 | ServiceTitan | Fotos, firmas, pagos en el sitio; GPS en tiempo real | Sin confirmar | Contabilidad y pagos | No consta | Presupuesto de ventas, NV |
| 11 | Jobber | Fotos, firma, control de tiempo; GPS en vivo | Sin confirmar | Contabilidad y pagos, NV | No consta | Suscripción por niveles con límite de usuarios |
| 12 | Odoo FSM | Hoja de trabajo; firma con módulo de la comunidad; fichaje por QR geolocalizado en el módulo de limpieza | Solo con aplicaciones de terceros según lo leído; la app oficial sin red no se confirmó | Todo el ecosistema Odoo, nóminas y facturación | No | Por usuario; Field Service solo en Enterprise según un listado |
| 13 | Planon | Tiempo de trabajo y cierre en aplicación de contratista | Sin confirmar | Ecosistema de edificios, NV | No consta | Venta empresarial por presupuesto |
| 14 | FacilityApps | Fichaje por NFC o QR y GPS; inspecciones con muestreo AQL; fotos | Sí para inspecciones, según su página; sin confirmación independiente | Sistemas de control de procesos neerlandeses citados; otras NV | No confirmado; su guía compara QR y NFC | NV |
| 15 | OrangeQC | Inspecciones con puntuación, fotos, visitas con sello GPS, atajos QR | Sí según su sitio | Integraciones limitadas según reseñas | No consta | NV; reseñas lo ven caro para pequeñas empresas |
| 16 | Swept | Fotos con sello de hora, notas, geovalla de fichaje | Sin confirmar | Nóminas y contabilidad, NV | No consta | Suscripción por niveles |
| 17 | Optiqo INSTA | Inspecciones según INSTA 800; NFC y QR según ficha | Inspecciones sin red según ficha | NV | No consta | NV |
| 18 | Auditclean | Puntuación 0 a 5, incidencias, informe al cliente | Sin confirmar; una nota de versión menciona correcciones de sincronización | NV | No | Aplicación gratuita, modelo de negocio NV |
| 19 | SERDATA | Control de presencia con aplicación, tiempo real y tiempo inactivo; fichaje Bluetooth en una ficha de la tienda sin relación clara | NV | Nóminas y gestión propias del ERP | NV | Licencia única o suscripción |
| 20 | ISS | Inspección con tareas automáticas, escalado y verificación de cierre | NV | NV | No aplica | No aplica |
| 21 | SafetyCulture | Fotos, firma digital, inspecciones | Sí pero limitado según reseñas; quejas de sincronización en uso intensivo | Muchas, NV | No consta | Plan gratuito acotado y puestos de pago; cifras contradictorias entre directorios |
| 22 | ODK | Formularios con foto, GPS y envío idempotente | Sí, es su diseño | API de Central | No | Gratuito |

### 1.3 Fortalezas y huecos

| # | Empresa | Fortalezas | Huecos |
|---|---|---|---|
| 1 | MaintainX | Producto líder y muy valorado; procedimientos con firma e imágenes; plan gratuito que atrae equipos | Offline, firma y procedimientos ilimitados reservados a niveles caros; jerarquía de activos plana en multi sede según un competidor; coste por usuario crece con la plantilla |
| 2 | UpKeep | Funciones sin red y ecosistema de integraciones amplio | Capacidad sin red limitada por plan; NFC sin confirmar |
| 3 | Limble | Plan gratuito con órdenes ilimitadas y QR de solicitud | Preventivo, procedimientos e integraciones acotados en el plan gratuito |
| 4 | Fracttal | NFC y QR, IoT, gran volumen de reseñas positivas | Soporte lento en peticiones complejas, modo sin red exigente y con duplicados al editar a la vez |
| 5 | Infraspeak | Foco en facility, buena valoración en España, listas de comprobación en campo | Quejas sobre soporte del modo offline; limpieza no es su foco explícito; críticas de un competidor sobre la aplicación, con cautela |
| 6 | Mobility Work | Sencillez, catálogos de proveedores, BIM | Offline limitado a planes y plataformas según 2021; foco francés e industrial |
| 7 | Atlas CMMS | Gratis y completo en papel, con móvil | Solo estudiable; monolito con modelo de un cliente; sin evidencia verificable |
| 8 | Praxedo | Formularios, firma y foto con GPS, conectores a ERP | Sin evidencia criptográfica; offline matizado por un tercero; orientado a técnico a domicilio |
| 9 | Resco | Offline serio y conservación de datos en Dataverse | Exige Dynamics o Salesforce; despliegue grande |
| 10 | ServiceTitan | Despacho y GPS avanzados | Pensado para contratistas grandes de EE. UU.; no encaja en España |
| 11 | Jobber | Simplicidad para pequeñas empresas | Tope por tamaño; no hace multicentro con cuadrantes |
| 12 | Odoo FSM | Integra órdenes, horas, nómina y facturación | Offline y firma dependen de módulos de terceros; implantación pesada |
| 13 | Planon | Gran cobertura de edificios | Fuera del alcance de una pyme de limpieza |
| 14 | FacilityApps | Específico de limpieza, con NFC o QR, inspecciones, muestreo AQL y premios del sector | Evidencia no verificable por terceros; el sistema neerlandés de calidad no es el español; presencia en España NV |
| 15 | OrangeQC | Sencillo y bien valorado por soporte | Solo inglés y EE. UU. según el directorio; caro para pequeñas empresas; móvil limitado |
| 16 | Swept | Fichaje con geovalla e inspecciones con foto, hecho para limpieza | Reseñas sobre geovalla inestable y soporte; no cubre normas europeas; presencia en España NV |
| 17 | Optiqo INSTA | Cumple INSTA 800, norma nórdica | Norma distinta de la española; sin datos de offline en lo leído |
| 18 | Auditclean | Nace en España, gratis, basada en UNE-EN 13549 | Solo iPad; sin órdenes, activos, firma ni offline confirmados |
| 19 | SERDATA | Español, multisede, con convenio y nóminas | ERP pesado; orientado a la gestión interna más que a la prueba ante el cliente; sin reseñas independientes |
| 20 | ISS | Escala y conocimiento operativo | No se vende; ejemplo de lo que los grandes ya tienen |
| 21 | SafetyCulture | Plantillas en español incluidas las de limpieza, ecosistema enorme | Offline limitado según reseñas; sin cuadrantes ni evidencia verificable; precio por puesto |
| 22 | ODK | Modelo de formulario maduro y gratuito | Android nativo, sin interfaz de negocio |

## 2. Conclusiones

### 2.1 Mapa de categorías y relación con OpskrOn

| Categoría | Quiénes | Relación con OpskrOn | Razón |
|---|---|---|---|
| GMAO o CMMS generalistas | MaintainX, UpKeep, Limble, Fracttal, Infraspeak, Mobility Work | Competidor indirecto en L3, y complementario donde el cliente ya tiene uno | Cubren órdenes, preventivo, piezas y tiempo de mano de obra, que OpskrOn excluye. Un cliente de facility puede tenerlos para el mantenimiento técnico y necesitar solo evidencia en limpieza |
| GMAO abierto | Atlas CMMS | Inspiración, solo estudio | AGPL leída en el archivo; no se incorpora código |
| Gestión de servicios de campo | Praxedo, Resco, ServiceTitan, Jobber, Odoo FSM, Synchroteam | Competidor directo en el parte con firma y foto para un cliente que presta servicios de campo, indirecto en limpieza | Cubren el parte, la firma y la foto con GPS; no la prueba verificable por terceros |
| CAFM e IWMS | Planon, Facilio | Posible socio de integración o destino de exportación | Los grandes clientes de facility los usan como sistema de registro |
| Software específico de limpieza y facility | FacilityApps, OrangeQC, Swept, Optiqo INSTA, Auditclean, SERDATA | Competidor directo en el primer caso de validación | Es donde OpskrOn se enfrenta a quien ya habla el idioma del sector |
| ERP y fichaje con módulo de limpieza | SERDATA, Holded, Odoo, Ikelma, Factorial, Jibble | Competidor directo en L1 y L4; posible socio de importación de datos | El cliente ya tiene su cuadrante y su nómina; OpskrOn debe convivir exportando |
| Herramientas internas de grandes operadores | ISS | Contexto: marca el listón que un cliente grande compara | No se vende; su existencia indica que los grandes digitalizan por su cuenta |
| Formularios y checklists sin red | SafetyCulture, ODK | SafetyCulture competidor directo en L3; ODK inspiración | SafetyCulture es el benchmark de protocolos guiados; ODK aporta el modelo de formulario versionado |

### 2.2 Mínimo de mercado para ser creíble en L3 y diferencial real

El mínimo se deduce de lo que todos ofrecen y se repite en los directorios, así que es R. Para que un comprador de facility o de limpieza tome en serio a OpskrOn en L3 hacen falta órdenes con estado, prioridad y asignación; activos con identificador por QR; recurrencia preventiva; listas de comprobación con foto, firma y pasos obligatorios; solicitudes de incidencia desde el cliente final; aplicación móvil que funcione sin red; informe PDF por visita; exportación e importación por CSV y una API; varios centros con roles por centro; e interfaz y plantillas en español. Hay un detalle comercial que conviene explotar: en MaintainX, Limble y UpKeep el modo sin red, la firma y los procedimientos ilimitados quedan en los niveles de pago superiores, de modo que un producto que los incluya en el plan base ya tiene un argumento fácil de entender y de comprobar.

Los diferenciales reales son los que ningún proveedor estudiado muestra, con la cautela de que la ausencia en un resumen de buscador no prueba la ausencia en el producto. Son la evidencia verificable por un tercero sin fiarse del proveedor, la placa NFC firmada con hardware de marca incluido, el trabajo sin red como diseño de base, el nivel de garantía por evento y la plantilla de inspección configurable por el tenant con muestreo comparable al de UNE-EN 13549. Hay otro diferencial que es de modelo de negocio: casi todos cobran al usuario completo, y una empresa de limpieza tiene decenas o cientos de operarios que usan la herramienta cinco minutos al día. El cobro por sede y por trabajador activo que plantea el paquete comercial encaja mejor con ese perfil, y las reseñas que califican de caro el precio por puesto de OrangeQC, Swept y MaintainX lo respaldan en lo cualitativo (R).

### 2.3 El hueco de la limpieza multicentro

**Qué usan hoy.** El mapa de campos de OpskrOn ya recoge para limpieza de oficinas y comercios cuadrantes en Excel, aplicaciones de fichaje sencillas, el ERP del sector, WhatsApp y GPS de fichaje móvil. Esta ronda lo completa con tres familias R. Primera, ERP sectoriales españoles como SERDATA, con módulos de personal, calidad y nóminas para empresas con muchas sedes. Segunda, fichaje con página propia para limpieza, como Ikelma, Jibble y Clockify, que ofrecen kiosco compartido o WhatsApp porque la plantilla de limpieza suele no tener correo de empresa ni querer usar su móvil personal. Tercera, aplicaciones de inspección de calidad: Auditclean en España, FacilityApps en los Países Bajos, Optiqo INSTA en el norte de Europa y OrangeQC o Swept en Estados Unidos. En los hospitales públicos de Madrid, además, las auditorías de limpieza las hace una consultora externa con muestreo según UNE 13549 y se publican como informes (R, informes de la Comunidad de Madrid), lo que sugiere que el comprador público mide la calidad con un método propio y no con la herramienta de la contrata.

**Qué quejas aparecen.** Todas son R y ninguna procede de foros de trabajadoras, que no se encontraron. En reseñas de Swept aparecen la geovalla que no siempre funciona, el soporte deficiente y el coste elevado para lo que ofrece. En las de OrangeQC, el precio para empresas pequeñas, la funcionalidad móvil limitada y las integraciones. En MaintainX, las restricciones del modo sin red, el coste por usuario con funciones en niveles caros y, según un competidor, una jerarquía de activos que se aplana en carteras multisede. En Infraspeak, quejas sobre soporte y errores del modo sin red. En Fracttal, la dependencia de una conexión estable para descargar el trabajo y duplicados cuando se edita a la vez con y sin red, según su propia ayuda. En el plano laboral, la prensa jurídica recuerda que la empresa no puede imponer que el trabajador use su móvil personal para fichar ni activar la geolocalización fuera de la jornada, y propone capturar un único punto por fichaje. Es la queja de privacidad que el mapa de campos ya anticipaba.

**Dónde está el hueco.** La limpieza multicentro tiene tres necesidades que se cruzan: demostrar al cliente final que el servicio se hizo en cada centro, medir la calidad con un método reconocido, y hacerlo con una plantilla rotativa que no quiere usar su móvil y con sedes sin cobertura. Cada herramienta resuelve una parte. Los ERP sectoriales gestionan personal y nómina pero no la prueba; las aplicaciones de inspección miden calidad pero parten de un supervisor con tableta; el fichaje resuelve la presencia pero no el trabajo. El hueco que OpskrOn puede ocupar es la prueba conjunta de presencia y trabajo por centro, con hardware compartido incluido, sin móvil personal y verificable por el cliente. Es una hipótesis que ningún dato de esta ronda contradice, aunque tampoco la confirma: hace falta hablar con empresas de limpieza.

### 2.4 Cómo se vende y se implanta en este sector

Lo siguiente es en su mayoría NV, porque la búsqueda sobre quién decide la compra, los plazos de implantación y las integraciones con A3 o Sage no devolvió fuentes. Lo que sí aparece es indicio. Quien exige el control de calidad suele ser el cliente del servicio: los pliegos públicos revisados en los resultados, de Madrid y de Zaragoza, establecen una auditoría externa de calidad con índices e indicadores mínimos, y un proveedor español de inspección afirma que la norma UNE-EN 13549 ya se pide en algunas licitaciones europeas aunque no sea obligatoria en España (R). De ahí se infiere, como NV, que la evidencia que la contrata pueda entregar sin esfuerzo es un argumento de licitación, y que el comprador interno es la dirección de operaciones de la contrata, con la dirección de la cuenta como prescriptor.

Sobre integraciones, lo único documentado es lo que las propias herramientas ofrecen: los ERP sectoriales incluyen nóminas y gestión, y los de servicios de campo conectan con ERP y contabilidad por conectores y API. Es razonable esperar la petición de exportar horas y presencias al sistema de nóminas y de fichaje del cliente, y la de importar la lista de centros, zonas y trabajadores desde su ERP, pero esa petición concreta es NV hasta que un cliente la formule. Respecto al ciclo de venta, el mapa de campos advierte para limpieza hospitalaria y multiservicio de contratos largos, licitación pública y pliegos rígidos, y para limpieza de oficinas de margen muy bajo y rotación alta. Eso apunta a un ciclo corto con empresas pequeñas y medianas que deciden rápido pero pagan poco por sede, y a un ciclo largo con grandes contratas y clientes públicos. Todo ello es NV sin entrevistas.

### 2.5 Oportunidades y riesgos para OpskrOn

Las oportunidades son cinco. La primera, el cobro por sede y trabajador activo frente al cobro por usuario completo de casi toda la competencia. La segunda, incluir sin red, firma y procedimientos en el plan base, donde los líderes los reservan a niveles caros. La tercera, la prueba conjunta de presencia y trabajo con placa NFC firmada y hardware incluido, que ningún proveedor estudiado presenta. La cuarta, el encaje con la norma de calidad de limpieza: una plantilla de inspección con puntuación y muestreo configurable por el tenant permite hablar el idioma de la licitación sin incrustar el texto de una norma de pago, que OpskrOn no puede copiar. La quinta, la convivencia: exportar a los ERP y fichajes que el cliente ya paga evita competir en fichaje genérico, donde Jibble es gratuito y Sesame, Factorial y Woffu presionan los precios, según el informe C anterior.

Los riesgos son siete. El más importante es que ya existen herramientas específicas de limpieza con inspección, NFC o QR y modo sin red (FacilityApps, Optiqo INSTA, OrangeQC, Swept), y una de ellas, Auditclean, es española y gratuita. Segundo, los planes gratuitos de MaintainX, Limble, Atlas, SafetyCulture y Jibble fijan el suelo de precio. Tercero, los grandes operadores como ISS desarrollan sus propias herramientas y difícilmente adoptarán una ajena. Cuarto, el comprador público puede imponer su método o su sistema, como indican el hospital y el pliego del mapa. Quinto, la diferenciación en evidencia solo vale si el cliente la pide: nada en esta ronda prueba que hoy la pida un comprador de limpieza, y la cadena SHA-256 demuestra que un registro no se alteró, no que la limpieza fuera buena. Sexto, las fotos en hospitales, residencias y colegios pueden captar datos de salud o imágenes de menores. Séptimo, el modo sin red lo anuncian casi todos, con calidades dispares; OpskrOn debe probarlo en gama baja antes de usarlo como argumento. Un riesgo adicional, ya documentado en el estudio de ascensores, es presentar el producto como cumplimiento de una norma: la conformidad la declara la empresa cliente.

### 2.6 Extensiones lógicas para ser más sin perder el foco

Todas son propuestas y, por tanto, NV hasta validarlas con clientes, y ninguna entra en mantenimiento técnico ni en dinero.

1. **Portal de evidencia del cliente final**, solo lectura: el cliente de la contrata ve las visitas, fotos y firmas por centro y descarga el paquete verificable. Convierte la prueba en un producto que se enseña en la licitación.
2. **Inspección de calidad con puntuación y muestreo configurables**, con plantillas estándar de OpskrOn que el administrador adapta, sin incrustar normas de pago. Es el equivalente de lo que hacen Auditclean y FacilityApps, con evidencia verificable.
3. **Solicitudes por QR del ocupante del centro**, sin descarga ni inicio de sesión, que generan una orden. UpKeep ofrece algo parecido para seguridad y Limble para solicitudes de trabajo, según lo leído (R).
4. **Importación de datos de centros, zonas, activos y trabajadores** desde CSV y desde los ERP y GMAO habituales, y exportación de presencias y partes a los sistemas de nómina y fichaje del cliente. Hace de OpskrOn un complemento y no un reemplazo.
5. **Capa de evidencia para GMAO de terceros**: una API y webhooks para que una orden de Infraspeak, Fracttal o MaintainX reciba el parte con fotos, firma y huella de OpskrOn. Es la forma de ser socio de quien ya tiene el mantenimiento técnico.
6. **Pase temporal del subcontratista y del suplente** con autorizante registrado, reutilizando L5, para cubrir las suplencias urgentes de la limpieza.
7. **Actas periódicas de tareas de limpieza a fondo** (cristales, moquetas, desinfecciones) como órdenes recurrentes con foto antes y después, sin llegar al registro sanitario regulado.

## 3. Hosts bloqueados que convendría habilitar

Los cuatro primeros se intentaron y fallaron con error de resolución de nombres. Los demás no se intentaron, porque tras los fallos se dejó de probar sitios, y se listan por haber aportado la información de esta ronda o por ser la fuente que habría que leer para pasar de R a V.

Intentados y bloqueados:

* infraspeak.com
* www.praxedo.com
* www.mobility-work.com
* www.orangeqc.com

No intentados, a habilitar para leer la fuente oficial:

* getmaintainx.com, upkeep.com, limblecmms.com
* fracttal.com y help.fracttal.com
* resco.net, learn.microsoft.com/dynamics365/field-service
* servicetitan.com, getjobber.com, odoo.com y apps.odoo.com
* facilityapps.com, sweptworks.com, safetyculture.com
* issworld.com y los subdominios por país de ISS
* atlas-cmms.com y github.com/Grashjs/cmms
* docs.getodk.org y github.com/getodk
* planon.com, facilio.com, ikelma.com
* softwaredoit.es (ficha de SERDATA) y el sitio de Project Informática
* apps.apple.com (fichas de Auditclean, Optiqo INSTA, Smart Inspect, KleanApp)
* capterra.es, capterra.com, g2.com, getapp.com y softwareadvice.com (reseñas)
* comunidad.madrid y los perfiles de contratante de pliegos de limpieza, para leer la exigencia real de UNE-EN 13549
* maldita.es, para el texto de la nota sobre fichaje con móvil personal

## 4. Pendientes para pasar de R y NV a V

1. Leer en sus sitios oficiales las funciones de sin red, firma, QR y NFC de MaintainX, UpKeep, Limble, Fracttal, Infraspeak y Praxedo, y qué plan las incluye.
2. Confirmar si FacilityApps, Swept y OrangeQC están disponibles en español y vendidos en España, y cuál es su base de clientes allí.
3. Comprobar en pliegos reales de limpieza si se exige UNE-EN 13549, un sistema propio de calidad o una herramienta concreta, y qué evidencia se pide al contratista.
4. Entrevistar a cinco o diez empresas de limpieza multicentro: qué usan, quién decide, qué integraciones piden, cuánto tarda la decisión y qué parte de la evidencia les pide hoy su cliente.
5. Probar en gama baja el modo sin red de los competidores más cercanos para saber si ese argumento es real.
6. Buscar en sindicatos y foros de limpieza las quejas de las trabajadoras sobre fichaje y aplicaciones, que esta ronda no encontró.
