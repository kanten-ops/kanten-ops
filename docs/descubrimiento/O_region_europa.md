# Oferta internacional: resto de Europa (sin España)

Fecha de las lecturas: 29-11-2026. Estado: **parcial**. El estudio se detuvo porque la cuenta de Firecrawl se quedó sin créditos después de seis lecturas. Las seis lecturas siguientes (Infraspeak, Odoo, Proxyclick, PayFit, Quinyx y Lucca) devolvieron «créditos insuficientes» y no se leyeron. No se hicieron búsquedas ni se añadieron proveedores nuevos.

**Actualización 30-11-2026:** con créditos repuestos se leyeron Odoo, Proxyclick, PayFit y Quinyx, y la página de precios de Infraspeak más dos búsquedas de reseñas (Infraspeak y PayFit y Quinyx). Lucca no pudo leerse tras dos intentos. Ver la sección 2.5. El estudio sigue parcial. Las celdas sin dato están marcadas como «no leído» o «NV».

Marcas: **V** = leído hoy en la fuente primaria (URL indicada), **R** = fuente secundaria, **NV** = no verificado. Los precios se anotan tal como aparecen en la página, sin convertir monedas ni suponer IVA.

## 1. Correcciones a la lista de semillas

La lista de semillas de 28-11-2026 venía de memoria. Estas son las comprobaciones hechas hoy.

| Semilla (lista de partida) | Resultado de la comprobación |
|---|---|
| Personio (M, Alemania) | Existe y su página de precios está en https://www.personio.com/pricing/ (V). La página indica que atiende empresas de 10 a 10.000 empleados (V). País de sede: NV. |
| Skello (M, Francia) | La URL que probé de la sección de tarifas (`/tarifs`) devuelve 404 (V). El pie de página de esa página indica sede en París (V). Precios: no leídos. Tamaño: NV. |
| Planday (M, Dinamarca) | Existe; precios en https://www.planday.com/pricing (V). Dinamarca como sede: NV. Ver la nota de moneda en la tabla. |
| Papershift (P, Alemania) | Existe; precios en https://www.papershift.com/en/book-a-plan (V). Alemania como sede: NV. El tamaño «P» no aparece en la página: NV. |
| Clockodo (P, Alemania) | Existe; precios en https://www.clockodo.com/en/pricing/ (V). La página dice «desde Alemania» (V) y «más de 15.000 empresas» (V). Tamaño «P»: se corrige a «P a M» por la cifra de clientes (V). |
| Shiftbase (P, Países Bajos) | Existe; precios en https://www.shiftbase.com/pricing (V). Dirigido a restauración, comercio, cuidado y recreación. La página afirma más de 9.000 clientes (V). Tamaño: se corrige a «P a M» (las cifras de plan van de 15 empleados gratis a 48 incluidos en Enterprise). |
| Quinyx, Infraspeak, Odoo, Proxyclick, PayFit | Leídos el 30-11-2026; ver 2.5. Quedan NV las cifras que no se pudieron confirmar. |
| Lucca | No leído: dos intentos con error de túnel de proxy (ERR_TUNNEL_CONNECTION_FAILED). Se mantiene NV. |
| Praxedo, Planon, Dynamics 365 Field Service, dormakaba, Envoy, Kisi, SwipedOn, Signaturit, Lleida.net, Docusign | No leídos. Como están fuera del alcance (Estados Unidos, Nueva Zelanda, España) o no se tocaron, se dejan como NV y no se usan en conclusiones. |

Las semillas de Estados Unidos, México y España quedan fuera de este archivo, como pide el encargo.

## 2. Tablas por familia de producto

### 2.1 Control horario, presencia, planning y ausencias

Columnas: proveedor, país, tamaño (marca), cliente objetivo, módulos, precio publicado, plan gratuito, evidencia verificable, sin conexión y hardware, integraciones, reseñas, marca.

| Proveedor | País | Tamaño (marca) | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Personio | Alemania (NV) | G (V: clientes de 10 a 10.000 empleados) | Pyme y gran empresa (V) | Core, CorePro y CoreEnterprise: perfiles, tiempo, ausencias, documentos, workflows; CorePro suma planificación de plantilla y API (V) | No publicado: presupuesto por demo; cuota de alta variable (V) | No (V) | NV: la página no menciona firma de registros ni registro inalterable | Entrada con app móvil y geolocalización; sin conexión: NV | API en CorePro; más de 200 integraciones en el marketplace (V) | NV (no leído) | Personio (V) |
| Clockodo | Alemania (V) | P a M (V: más de 15.000 empresas) | Autónomos y pymes; tarifa de tiempo de trabajo sin proyectos (V) | Tiempo de trabajo (Basic, Basic Plus) y tiempo de proyecto (Pro, Pro Plus): fichaje, ausencias, cuotas de vacaciones, aprobaciones, presupuestos por proyecto (V) | Basic 4 €, Basic Plus 6 €, Pro 10 €, Pro Plus 12 € por usuario y mes; precios sin IVA alemán; también en USD (V). Anual con 5 % de descuento (V) | Sí, para 1 usuario, sin ausencias, sin equipos y sin bloqueo de entradas (V) | Bloqueo de entradas de tiempo en Pro (V); copia de seguridad manual en Pro y automática en Pro Plus (V); firma digital listada, plan NV | App móvil con modo sin conexión (V, columna de la tabla); terminal de fichaje en Pro (V, plan NV) | API abierta y webhooks: 1 webhook con 3 eventos en Pro, ilimitados en Pro Plus (V); servidor MCP (V); exportación a Lexware Office, sevdesk y easybill (V) | Sellos de Capterra y OMR (V); reseñas no leídas | Clockodo (V) |
| Planday | Dinamarca (NV) | M (NV) | Hostelería, comercio, cuidado y servicios con turnos; los testimonios son de Reino Unido y Dinamarca (V) | Planning, tiempo y asistencia, preparación de nómina, app de empleados, comunicación, reporting (V) | Starter 2,99 por usuario y mes con mínimo de 5 usuarios; Plus 4,49 por usuario y mes más cuota mensual de 15 con mínimo de 10 usuarios; Pro a medida (V). La moneda es contradictoria: el texto muestra $ y el metadato de la página indica £. Queda NV | No; prueba de 30 días (V) | Testimonios publicados (no verificables por mí) | Fichaje con app; sin conexión: NV | Acceso a API en Plus y Pro (V); integración con Xero citada en testimonio (V) | NV (no leído) | Planday (V) |
| Papershift | Alemania (NV) | P a M (NV) | Pymes con turnos; testimonios de comercio y alimentación (V) | Core, Premium y Pro: fichaje, planificación de turnos, reglas de descanso, nómina con exportación DATEV y LODAS, historial de cambios en Pro (V) | 4 $ Core, 6 $ Premium y 9 $ Pro por empleado y mes, facturados mensualmente; la página también cita una cuota base de 39 € (V). Moneda mixta: NV | No; prueba de 14 días (V) | Historial de cambios «audit-proof» en Pro (V); alojamiento en la UE (V); firma: NV | Fichaje en navegador, tableta o móvil (V); sin conexión: NV | Marketplace con nómina, Oneteam, EasySecure y bookingkit (V); API en Enterprise (R, no visible en la tabla) | Capterra, OMR y ProvenExpert como sellos (V); puntuaciones no leídas | Papershift (V) |
| Shiftbase | Países Bajos (V: clientes y precios en NL y EUR; sede NV) | P a M (V: 9.000 clientes; plan gratis hasta 15 empleados) | Restauración, comercio, cuidado y recreación (V) | Planning con arrastrar y soltar, fichaje, ausencias, costes laborales, nómina, cumplimiento (V) | Free 0 €; Basic 30 €/mes (6 empleados incluidos, +4 € cada uno); Premium 75 €/mes (12 incluidos, +5,25 € cada uno); Enterprise a medida; descuento anual 10 % (V). IVA no indicado: NV | Sí: hasta 15 empleados, 1 departamento y 5 equipos (V) | Registros de tiempo «listos para auditoría» y certificado ISO/IEC 27001 citados en la tabla de cumplimiento (V; columna por plan NV) | Quiosco con tableta: 1 dispositivo en Basic, ilimitado en Premium (V); app iOS y Android (V); sin conexión: NV | API y conectores de App Center+ por 20 €/mes (V); nómina tipo DATEV o AFAS y Personio citados (V) | Capterra 4,4/5; App Store 4,5; Google Play 3,9; Google 4,2 (V) | Shiftbase (V) |
| Skello | Francia (V: sede en París según pie de página) | M (NV) | Restauración, comercio, salud, construcción, industria y servicios (V, menú de sectores) | Planificación, seguimiento de tiempos, ausencias, nómina, administración de RR. HH., app de equipos de campo (V, menú) | No leído (la URL `/tarifs` da 404; la página de tarifas no se pudo abrir) | NV | Firma electrónica de hojas de horas y badgeuse de tableta y móvil (V, menú) | NV | Página de integraciones y socios (V, menú) | NV | Skello (V) |

Nota sobre Quinyx, Infraspeak y Planday: Quinyx no se leyó. Infraspeak no se leyó. Planday tiene una contradicción de moneda que no resolví.

### 2.2 Variables de nómina

Solo tengo datos sobre nómina de cuatro proveedores ya listados en 2.1 (Planday, Papershift, Shiftbase, Skello), y de los cuatro solo verifiqué las exportaciones, no los cálculos de convenio. PayFit, el proveedor europeo más claro en nómina, no se leyó. Por eso no hay tabla propia de nómina. Lo verificado: Papershift exporta a DATEV y LODAS, con cálculo automático de tipos de pago y recargos en Pro (V); Shiftbase exporta a Excel o CSV y tiene recargos básicos y avanzados (V); Planday ofrece preparación de nómina en Starter y reporting de nómina en Plus (V).

### 2.3 Mantenimiento y órdenes de trabajo

Parcial. Infraspeak (Portugal) y Odoo (Bélgica) se leyeron solo en precios, planes y reseñas (ver 2.5). Sus módulos de mantenimiento y órdenes de trabajo no se leyeron. Praxedo, Planon y Dynamics 365 Field Service no se abrieron. Las semillas los citan, pero sin verificación no los presento como datos.

### 2.4 Rondas y visitantes

Parcial. Proxyclick (Bélgica) se leyó el 30-11-2026: hoy forma parte de Eptura Visitor y su página no publica precios (ver 2.5). Tampoco hice una búsqueda de proveedores europeos de rondas. Las semillas de rondas eran de Estados Unidos y quedan fuera.

### 2.5 Lecturas del 30-11-2026

Todas las lecturas de esta sección se hicieron hoy con Firecrawl y la URL indicada. Las afirmaciones de seguridad, cumplimiento, tiempos de implantación o cuotas de satisfacción que publica el propio proveedor se marcan NV, aunque la página las declare. Las reseñas se leyeron como extracto de búsqueda y se marcan R.

| Proveedor | URL leída | Precios y planes | Fichaje, hardware y módulos | Integraciones | Seguridad y cumplimiento declarados | Tamaño declarado | Reseñas |
|---|---|---|---|---|---|---|---|
| Odoo | https://www.odoo.com/pricing (V; la URL pedida redirige aquí) | Plan «One App Free» con una app y usuarios ilimitados (V). Plan Standard con todas las apps: US$ 31,10 y US$ 38,90 por usuario y mes (V; en el texto leído no es inequívoco cuál cifra es la anual y cuál la mensual). Plan Custom: US$ 61,00 y US$ 76,20 (V). Usuario ligero: US$ 8,90 (V). La página no incluye el coste de Odoo.sh ni de implantación. | Asistencias («My Attendances») y planificación de campo como capacidades de usuario ligero (V). Fichaje con terminal: no leído. | API externa JSON-RPC y XML-RPC solo en Custom (V). Pagos, transportistas y banca dentro del plan estándar (V). | Alojamiento en Odoo Online, Odoo.sh o on-premise en Custom (V). Copias diarias incrementales en dos continentes y «seguridad de primer nivel» (NV, afirmación propia). | Las categorías de cita van de 1 a 5, de 6 a 50, de 51 a 250 y de más de 250 empleados (V). | No leídas. |
| Infraspeak | https://infraspeak.com/en/pricing (V; la página solo tiene un formulario de contacto y ninguna cifra) | No publicado (V). | App para técnicos en móvil (V). Tarjetas NFC: mencionadas por un usuario en Capterra como motivo de elección (R). Fichaje detallado: no leído. | Conexión con ERP, CRM, BMS e IoT (V como texto de la página; NV como funcionamiento). | Implantación en dos semanas, 65 % menos llamadas y 4,8 de 5 en Capterra frente a otros CMMS: cifras propias (NV). Empresa portuguesa (R). | Clientes de logotipo como Siemens y Mitsubishi (V como logotipos; NV como volumen). | G2: 4,6 de 5 con 38 reseñas (R, extracto). Capterra: reseñas de 2020 a 2026 con quejas sobre el idioma y sobre el cambio de fechas de incidencias (R). |
| Proxyclick | https://www.proxyclick.com/pricing/ redirige a https://eptura.com/proxyclick/ (V) | No hay cifras en la página (V). | Gestión de visitantes con acceso a un portal de empresa en app.proxyclick.com (V). Control de empleados por fichaje: no es su función según la página (V). | Página de integraciones de Eptura enlazada (V; contenido no leído). | Desde 2025 el producto se llama Eptura Visitor (V). Seguridad de edificio como argumento comercial (NV). | Sin cifra publicada en la página (V). | No leídas. |
| PayFit | https://payfit.com/pricing/ redirige a https://payfit.com/ (V). La página es de Reino Unido. | Sin cifras: cuota mensual por empleado, sin cargos adicionales (V, afirmación de la página). Oferta del primer mes gratis para altas hasta el 30-11-2026 (V). | Gestión de ausencias, gastos y evaluaciones (V). Fichaje: no aparece en la página leída (V). | Xero, QuickBooks, Kota, Spendesk, BambooHR, HiBob y NEST (V). | Nómina con cálculo de cotizaciones, envío RTI a HMRC y responsabilidad legal sobre la nómina procesada (V como afirmación; NV en cumplimiento real). | «20, 300 o 1.000 empleados» y «más de 22.000 negocios» (V). | G2: 4,0 de 5 con 24 reseñas (R, extracto). Capterra: 51 reseñas (R). Un extracto de G2 dice «solo disponible en Francia» (R), lo que contradice la página británica. Conflicto sin resolver. |
| Quinyx | https://www.quinyx.com/pricing (V) | Sin cifras: presupuesto a medida (V). | Programación de turnos, control de horas y asistencia, tareas de campo, app para empleados (V, lista del formulario). Geolocalización de fichaje: no leída. | Necesidad de conexión con nómina y RR. HH. citada en el formulario (V). Integraciones concretas: no leídas. | Declara ser líder en el Gartner Magic Quadrant 2026 de gestión de la fuerza laboral (NV, banner del proveedor). | Formulario con tramos desde menos de 150 empleados hasta 5.000 o más (V). Sectores: comercio, hostelería, logística, sanidad, instalaciones y fitness (V). | G2: 547 reseñas (R, extracto). Un usuario destaca la falta de integraciones fluidas con nómina y RR. HH. (R). Capterra: quejas sobre el control de horas para managers y sobre el orden de empleados en turnos (R). |
| Lucca (Timmi) | https://www.lucca.eu/ | No leído: dos intentos con error ERR_TUNNEL_CONNECTION_FAILED del proxy de Firecrawl. | No leído. | No leído. | No leído. | No leído. | No leídas. |

Lectura de conjunto de las seis páginas. Odoo es el único que publica precios por usuario con un plan gratuito y un plan con API externa, aunque es un ERP completo y no un sistema de fichaje. Infraspeak, Proxyclick, PayFit y Quinyx solo ofrecen cotización. Ninguna de las páginas leídas hoy menciona cadena SHA-256, firma por dispositivo ni acta firmada. Esa ausencia se refiere a las páginas comerciales. Falta leer la documentación técnica de Odoo, Infraspeak y Quinyx para confirmar si existe algo parecido.

## 3. Huecos por tamaño de cliente

**Microempresa.** Los planes gratuitos verificados son Shiftbase (hasta 15 empleados, con fichaje manual y sin quiosco) y Clockodo (un usuario, sin ausencias ni equipos). Ninguno de los dos declara un registro con firma ni cadena verificable. Shiftbase menciona registros listos para auditoría, pero no explica cómo se garantiza que no se alteran. El hueco para OpskrOn está en el trabajo sin conexión y en una evidencia que el cliente pueda comprobar sin confiar en el proveedor. Ningún proveedor leído lo describe así. Clockodo y Papershift hablan de historial de cambios o bloqueo de entradas, que es lo más cercano, pero es un bloqueo de edición y no una cadena de hashes. Quien mejor encaja con lo que dice OpskrOn en microempresa es Clockodo con su bloqueo de entradas en Pro, aunque no lo ofrece en su plan gratuito.

**Pyme.** En este segmento hay más oferta verificada: Papershift (de 4 a 9 por empleado), Shiftbase (de 30 a 75 euros por mes más usuarios) y Planday (de 2,99 a 4,49 por usuario y mes). Los tres prometen planificación, fichaje y exportación a nómina. Ninguno de los tres muestra en la página pública un hardware NFC para fichaje, ni un mecanismo de presencia por QR o geocerca con evidencia firmada. Shiftbase tiene quiosco con tableta, y Clockodo tiene integración de terminal en sus planes Pro, pero ninguno lo describe como identidad ligada a dispositivo. La coincidencia con OpskrOn es parcial: ven el fichaje como registro de tiempos, no como evidencia de presencia.

**Gran empresa.** Personio (planes con API en CorePro y Enterprise a medida), Shiftbase (Enterprise a medida con API y conectores) y Planday (Pro a medida con API) son los que muestran acceso programático. Ninguno publica precio para este segmento, así que no hay comparación de coste. No leí ningún proveedor de gran empresa de mantenimiento ni de rondas, y el hueco de esa familia en este informe es total.

**Lo que dicen los proveedores leídos que coincide con OpskrOn.** Ninguno de los proveedores leídos afirma encadenamiento SHA-256, firma por dispositivo ni acta firmada. Los que se acercan son Papershift (historial de cambios a prueba de auditoría en Pro), Clockodo (bloqueo de entradas en Pro) y Shiftbase (registros listos para auditoría y certificado ISO/IEC 27001, sin detalle del mecanismo). Ese es el punto en el que OpskrOn puede diferenciarse con evidencia, y está por verificar con lecturas de documentación técnica que no hice.

## 4. Proveedores no leídos (pendientes cuando haya créditos)

Lucca (Timmi): no leído, con error de túnel en el proxy de Firecrawl en dos intentos. Infraspeak: sin cifras de planes en su página de precios; faltan la documentación de API y las páginas de módulos. Odoo: faltan la documentación de API, los módulos de mantenimiento y reseñas en detalle. Proxyclick: faltan la página de integraciones y el precio, que no aparece. PayFit: falta confirmar si la oferta de Francia incluye fichaje y cuál es su precio. Quinyx: faltan integraciones y reseñas en detalle. Las lecturas de Planday y Skello también están incompletas: la moneda de Planday y los precios de Skello (la URL de tarifas da 404).

## 5. Resumen

- Seis lecturas verificadas de Personio, Skello, Planday, Papershift, Clockodo y Shiftbase. Seis lecturas fallidas por créditos agotados.
- Correcciones: Shiftbase confirmado en Países Bajos. Skello confirmado en París, pero su URL de tarifas da 404. Clockodo pasa de P a P a M por la cifra de clientes.
- Planes gratuitos verificados: Shiftbase (15 empleados) y Clockodo (1 usuario). Ningún otro proveedor leído tiene plan gratuito.
- Precios verificados: Clockodo, Shiftbase, Papershift y Planday. Personio y Skello no publican precio.
- Evidencia verificable (firma, registro inalterable): ningún proveedor leído afirma cadena hash. Papershift y Clockodo citan historial de cambios o bloqueo de entradas. Shiftbase cita ISO/IEC 27001.
- Sin conexión y hardware: Shiftbase (quiosco), Clockodo (terminal en Pro). Sin conexión: NV en casi todos.
- Mantenimiento, nómina especializada, rondas y visitantes: sin lectura suficiente. Esta parte del estudio queda pendiente.
- Actualización 30-11-2026: leídos Odoo, Proxyclick, PayFit y Quinyx; Infraspeak en su página de precios, sin cifras, y con reseñas por extracto. Lucca no leído por error de proxy. Las lecturas con créditos repuestos funcionaron.
- Para cerrar el estudio faltan Lucca, la página de tarifas de Skello, y la documentación técnica de Odoo, Infraspeak y Quinyx sobre API y seguridad.
- Sin commits ni push.
