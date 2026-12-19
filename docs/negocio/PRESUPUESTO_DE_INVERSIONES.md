# Presupuesto de inversiones: cuánto cuesta cada cosa y cuándo hay que hacerla

Versión 0.1, 19 de diciembre de 2026. Propuesta del equipo para decisión del propietario. **No es asesoramiento legal, fiscal ni de seguros.** Nada de este documento está aprobado y nada se gasta sin la aprobación del propietario (CLAUDE.md, sección 9). Responde a las preguntas del propietario sobre cuánto cuestan y cuándo se hacen la prueba de intrusión y los seguros, y a su petición de conocer todas las inversiones necesarias para poder reunir cada importe cuando corresponda. El inventario físico (equipos, herramientas, kits, consumibles) está en `docs/guias/INVENTARIO_COMPLETO_DE_IMPLANTACION.md`, y aquí solo entra su coste por paquete.

## 1. Respuestas cortas

| Pregunta | Respuesta |
|---|---|
| ¿Cuándo se contrata el seguro de responsabilidad civil profesional, tecnológica y de ciberriesgo? | En el momento previo a la primera persona ajena con datos reales o a la firma del primer contrato, lo que ocurra antes (puerta G1). No antes: sin datos ni contratos de terceros no hay nada que asegurar, y la prima se paga por año. Hay que pedir presupuesto unas tres semanas antes porque la aseguradora hace un cuestionario (NV). Coste: de 300 a 1.800 euros al año (R y NV, sección 5.4). |
| ¿Cuándo se hace la prueba de intrusión humana externa? | Antes del primer cobro (puerta G2), con el entorno de producción ya separado y el alcance congelado, y antes de vender el nivel Crítico. Si el propietario prefiere abrir el piloto con personas ajenas solo después de ella, se adelanta a G1 y se suman de 3.500 a 7.500 euros a la fase A. Coste: de 3.500 a 7.500 euros más IVA (R y NV, sección 5.2). Hay que reservar el dinero y la fecha con seis a ocho semanas de antelación (NV). |
| ¿Qué es lo mínimo antes de abrir a personas reales? | Unos 4.660 euros una vez y unos 146 euros al mes, sin IVA (mezcla de V, R y NV; sección 6.1). Con la prueba de intrusión adelantada, unos 8.160 euros una vez. |
| ¿Y antes de cobrar? | Acumulado desde hoy, unos 8.960 euros una vez y unos 164 euros al mes, sin IVA (sección 6.2), más las comisiones de Stripe, que son un porcentaje de lo cobrado (sección 5.20). |
| ¿Y la versión recomendada? | Fase A: unos 19.130 euros y 407 euros al mes. Fase B: otros 15.350 euros y otros 531 euros al mes (acumulado 939 euros al mes). Fase C, solo si se escala: otros 22.200 euros y otros 950 euros al mes (acumulado 1.889 euros al mes). Detalle en la sección 6. |

La prueba de intrusión y el seguro no son lo más caro de la lista. Lo más caro de la versión recomendada es el abogado (unos 14.000 euros entre las cuatro olas y la redacción definitiva), la certificación ISO/IEC 27001 (de 4.500 a 10.000 euros, solo si se activa su puerta) y el revisor humano y la prueba de intrusión juntos (de 4.200 a 10.500 euros).

## 2. Reglas de lectura

**Marcas.** V: leído en la fuente oficial o del proveedor el 19-12-2026. R: fuente secundaria (blog, comparador, extracto de buscador, documento del repositorio que no se pudo releer). NV: estimación del equipo sin contrastar con presupuesto.

**Tres columnas de importes.** Mínimo es la versión más barata que cumple la puerta. Recomendado es la versión que el equipo aconseja si hay dinero. «Imprescindible» es el subconjunto del mínimo sin el cual no se debe abrir la puerta; lo demás se puede diferir.

**Moneda e IVA.** Euros sin IVA, salvo que la fila lo diga. Los servicios profesionales de proveedores españoles llevan IVA del 21 % (NV, tipo general), que se suma y es deducible si el titular está dado de alta con derecho a deducir. Los proveedores de Estados Unidos facturan en dólares; se convierte a 1 USD = 0,90 EUR (supuesto NV, cambiar si el tipo real difiere) y el comprador con NIF-IVA autoliquida el IVA (NV, lo confirma la gestoría). Las primas de seguro llevan impuestos propios incluidos en la prima (NV). Las tasas oficiales no llevan IVA. Para Colombia se da el importe en pesos y, solo como orientación, en euros a 1 EUR = 4.500 COP (supuesto NV).

**Qué cuenta como puntual, mensual y anual.** Puntual es un pago único. Mensual es una cuota que se repite cada mes. Anual es una cuota que se paga por año y, en los totales de fase, se incluye al principio como pago único. Coste de los primeros 12 meses es el puntual más doce veces el mensual.

**Lo que no entra.** El tiempo del propietario, el dinero de la sociedad (el capital social no es un gasto, queda en caja) y los impuestos sobre beneficios.

## 3. Puertas de gasto

Cada gasto se activa en una puerta, y cada puerta tiene criterios que se pueden comprobar con un documento, una captura o una prueba. El propietario dijo que reunirá cada importe cuando tenga claro cuándo corresponde: la regla es reservar el dinero con la antelación de la columna final y no antes.

| Puerta | Cuándo es | Criterios verificables para abrirla | Reservar el dinero con |
|---|---|---|---|
| **G0 Mesa** | Hoy. Datos de ejemplo, sin personas ajenas | No hay criterios. El gasto es el del nivel 1 de `INVENTARIO_DE_COMPRA.md` (88,50 euros V) | No aplica |
| **G1 Abrir a personas ajenas con datos reales** | Antes de que una persona que no sea del equipo use el servicio con sus datos reales, y antes de firmar el primer contrato | 1) Titular definido (alta de autónomo o sociedad) y datos de `entidad.json` rellenos (pendiente 1). 2) Informe del revisor humano entregado y hallazgos críticos cerrados (25). 3) Proyecto de producción separado, copias diarias activas y restauración probada con acta (9, 28, 33). 4) Claves del ensayo rotadas y claves nuevas de producción; tokens de agentes retirados (16, 31). 5) Llaves físicas en todas las cuentas críticas comprobadas y segundo custodio nombrado (26, 27). 6) Correo con SPF, DKIM y DMARC, SMTP de Auth y confirmación automática apagada (2). 7) Seguro de responsabilidad civil profesional y ciberriesgo en vigor (8). 8) Fichas firmadas del abogado de las olas 1 y 2 en las preguntas de mayor consecuencia (pendiente 5). 9) Prueba con placa, lector y teléfonos reales hecha (3, 51). 10) Contrato de piloto con límite de personas y de duración y con información previa a los trabajadores | De 4 a 8 semanas |
| **G2 Primer cobro** | Antes de la primera factura o del primer cobro en modo real de Stripe | 1) Informe de la prueba de intrusión externa con hallazgos críticos y altos cerrados. 2) Términos y contrato de encargo revisados por el abogado en su versión definitiva. 3) Cobro real de Stripe probado de punta a punta (4). 4) Planes de pago de Vercel y copias con recuperación a un punto en el tiempo. 5) Facturación verificable y alta fiscal confirmadas por la gestoría. 6) Marca presentada, o decisión escrita de no hacerlo todavía | 6 a 8 semanas |
| **G3 Primer envío de hardware** | Antes de enviar o instalar el primer aparato a un cliente | 1) Fichas del abogado de la ola 3 (residuos, marcado CE, ciberresiliencia). 2) Un pedido real a proveedor para contrastar plazos, claves de fábrica y mínimos. 3) Primera provisión remota con etiqueta y lector reales (51). 4) Acta de entrega y de aceptación redactadas. 5) Seguro con cobertura de producto. 6) Stock de seguridad según el inventario | De 4 a 6 semanas |
| **G4 Primera cuenta mediana** | Cuando una cuenta de unas 50 personas o más pide cuestionario de seguridad, informe de intrusión o certificado | 1) Cuestionario de seguridad respondido y revisado. 2) Informe de intrusión de menos de 12 meses. 3) Seguro con el límite que pida el cliente. 4) Si pide ISO/IEC 27001 por escrito, decisión sobre G5 | De 4 a 8 semanas |
| **G5 Escalar** | Al pasar de 10 clientes de pago, o cuando una cuenta concreta exija certificado por escrito y su valor anual cubra el coste del primer año, o cuando el ingreso anual recurrente sea al menos cuatro veces el coste del primer año de la certificación (propuesta NV) | Sociedad constituida, tres meses de registros de operación del sistema de gestión, auditoría interna hecha (plan de implantación, G2 y G3) | 3 meses antes de la auditoría |
| **G6 Colombia** | Antes del primer cliente colombiano con contrato | Respuestas del asesor fiscal y del abogado a las preguntas F1 a F6 de `ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`; abogado local; decisión sobre sociedad o venta directa desde España | De 6 a 8 semanas |

**Sobre el argumento de la certificación.** El propietario cuestionó que certificar antes del primer cliente abra la primera venta, y tiene razón: un comprador con fecha no suele esperar seis a doce meses (`CERTIFICACIONES_Y_NORMAS.md`, sección 8). Por eso este presupuesto no pone la certificación en la puerta de abrir, sino en G5, y mantiene gratis lo que sí se puede hacer ya: operar el sistema de gestión, responder cuestionarios y tener el informe de intrusión.

## 4. Tabla maestra de inversiones

Cada fila indica mínimo / recomendado. «Puntual» y «Anual» son pagos por adelantado; «Mensual» es cuota. Los detalles, las fuentes y qué pedir al proveedor están en la sección 5.

| N.º | Inversión | Puerta | Puntual | Mensual | Anual | Marca |
|---|---|---|---|---|---|---|
| 1 | Pruebas de seguridad automatizadas (ZAP, Strix, escáner de servicio) | G1 | 0 / 0 | 0 / 60 | | R, NV |
| 2 | Prueba de intrusión humana externa | G2 (G1 si se elige la opción prudente) | 3.500 / 7.500 | | repetición 0 / 4.000 desde el año 2 | R, NV |
| 3 | Política de divulgación y buzón de seguridad | G1 | 0 / 0 | | | V |
| 4 | Seguro de responsabilidad civil profesional, tecnológica y ciberriesgo | G1 | | | 300 / 1.800 | R, NV |
| 5 | Seguro de responsabilidad civil general y de producto (hardware con marca propia) | G3, nivel 3 | | | 0 / 600 | NV |
| 6 | Seguro multirriesgo de local o almacén | G3 o local propio | | | 0 / 250 | R, NV |
| 7 | Certificación ISO/IEC 27001 (primer año) | G5 | 4.500 / 10.000 | | seguimiento 1.000 / 3.000 desde el año 2 | V, NV |
| 8 | Titular autónomo: cuota de la Seguridad Social (tarifa plana, 12 meses) | G1 | 0 / 0 | 88,64 / 88,64 | | R |
| 9 | Sociedad limitada en España (trámites; el capital de 3.000 no se gasta) | G1 o G2 | 0 / 1.500 | | | R |
| 10 | Sociedad por acciones simplificada en Colombia | G6 | 0 / 1.200 | 0 / 150 | | R, NV |
| 11 | Gestoría y asesoría fiscal mensual | G1 | | 35 / 200 | | R |
| 12 | Asesor fiscal: consulta de las preguntas F1 a F6 | G1 | 300 / 800 | | | NV |
| 13 | Abogado, ola 1: datos, mercantil y marca | G1 | 2.000 / 6.000 | | | R, NV |
| 14 | Abogado, ola 2: laboralista | G1 | 600 / 2.250 | | | R, NV |
| 15 | Abogado, ola 3: producto y equipos | G3 | 400 / 1.500 | | | R, NV |
| 16 | Abogado, ola 4: seguridad privada y otros países | G5, G6 | 0 / 1.800 | | | R, NV |
| 17 | Abogado: redacción definitiva de contratos y actas | G2 | 800 / 2.250 | | | R, NV |
| 18 | Marca en España (OEPM, clases 9, 35 y 42; 4 clases en el recomendado, más agente) | G2 | 294 / 1.176 | | | V, NV |
| 19 | Marca en la Unión Europea y en Colombia | G5, G6 | 0 / 1.480 | | | R, NV |
| 20 | Dominios (renovación de `opskron.com`; defensivos tras el dictamen de marca) | G2 | | | 24 / 75 | R |
| 21 | Correo operativo | G1 | | 0 / 13,60 | | R |
| 22 | Correo transaccional (avisos y Auth) | G2 | | 0 / 18 | | V |
| 23 | Cuenta de Apple Developer | G1 | | | 89 / 89 | V |
| 24 | Cuenta de Google Play | G1 | 22,50 / 22,50 | | | V |
| 25 | Número D-U-N-S (solo para cuenta de organización) | cuando exista la sociedad | 0 / 0 | | | R |
| 26 | Supabase de producción | G1 | | 22,50 / 27 (con recuperación a un punto en el tiempo: 117) | | V |
| 27 | Vercel Pro | G2 | | 18 / 18 | | V |
| 28 | Monitorización de errores (Sentry) | G2 | | 0 / 23,40 | | V |
| 29 | Gestor de contraseñas | G1 | | | 0 / 65 | V, NV |
| 30 | Llaves de seguridad FIDO2 | G1 | 60 / 281 | | | V, NV |
| 31 | Comisiones de Stripe | G2 | variable, de 2,3 % a 3 % de lo cobrado | | | V |
| 32 | Revisor humano técnico independiente | G1 | 700 / 3.000 | | | NV |
| 33 | Revisor humano de la capa de IA | antes de activar el asistente | 0 / 1.200 | | | NV |
| 34 | Soporte: herramienta y, más adelante, segundo nivel | G2, G5 | | 0 / 60, y 0 / 300 desde G5 | | NV |
| 35 | Publicidad básica | G2, G5 | | 0 / 300, y hasta 800 desde G5 | | R, NV |
| 36 | Facturación y banca empresarial | G2 | | 0 / 40 | | NV |
| 37 | Formación (protección de datos, prevención de riesgos de instaladores, IA) | G3 | 0 / 300 | | | NV |
| 38 | Hardware: paquetes 1, 2 y 3 del inventario completo | G1, G2 y G3, G5 | 1.094 / 3.322; 153 / 498; 654 / 2.724 | | | V, R, NV |
| 39 | Ordenador y compilación para iOS | G1 | 0 / 0 (el propietario ya tiene Mac) | 0 / 0 a 26 | | R |

## 5. Detalle de cada inversión

### 5.1 Pruebas de seguridad baratas y automatizadas

**Qué son.** OWASP ZAP contra una vista previa, Strix en ronda nocturna (el catálogo `D_seguridad_calidad_devops.md` lo propone como capa informativa, nunca como puerta única, V) y, si se quiere, un escáner de servicio. Probely se anuncia desde 39 a 49 euros al mes y Detectify desde 70 a 90 dólares al mes por funcionalidad (R, agregadores). Strix consume una clave de modelo de lenguaje, de modo que su coste depende del uso: unos 20 euros por ejecución completa (NV).

**Cuándo.** Desde ya con las herramientas gratuitas. El escáner de pago, solo durante las seis semanas previas a la prueba de intrusión humana.

**Qué cubre y qué no.** Detecta fallos comunes (cabeceras, inyección evidente, configuración). No sustituye a una persona que intente saltar el aislamiento entre dos empresas o encadenar fallos, que es el riesgo principal de OpskrOn.

### 5.2 Prueba de intrusión humana externa

| Concepto | Mínimo | Recomendado | Marca |
|---|---|---|---|
| Alcance | Aplicación web, API y funciones de borde, con aislamiento entre dos empresas | Lo anterior más aplicación móvil híbrida en Android e iOS, cinco roles, endpoint de fichaje por NFC, almacenamiento y webhooks de pago, con repetición de las pruebas fallidas | NV |
| Precio, sin IVA | 3.500 euros (unos 5 días de trabajo, NV) | 7.500 euros (unos 10 a 12 días, NV) | R y NV |
| Repetición anual de cambios mayores (desde el año 2) | 0 | 4.000 | NV |

**Precios leídos en el mercado (R).** Hard2bit publica un pentest de web o API de alcance acotado desde 1.490 euros y, en otra página, API de 3.500 a 9.000 euros y web de empresa mediana de 12.000 a 22.000; la misma fuente sitúa una web o API media en España entre 5.000 y 15.000 euros y una web sencilla de 2.000 a 6.000. DeepStrike da de 7.000 a 35.000 dólares por plataforma móvil, cifra que no se aplica tal cual porque la aplicación de OpskrOn comparte código con la web (Capacitor, `T_apps_nativas.md`) y el alcance móvil se puede negociar como complemento. Startup Defense da de 5.000 a 30.000 dólares por web y por API, con ofertas desde unos 2.000 dólares para pruebas estándar. Las dos páginas de Hard2bit discrepan entre sí (1.490 frente a 3.500), de modo que ninguna cifra es un presupuesto: hay que pedirlos.

**Cuándo hacerla.** Es una puerta de G2 con estos criterios, todos verificables:
1. El proyecto de producción separado existe y tiene la configuración final (pendiente 28).
2. Los pendientes técnicos de seguridad 16, 31 y 34 están cerrados, para no pagar por hallazgos ya conocidos.
3. El informe del revisor humano está entregado y sus hallazgos críticos están cerrados, porque esa revisión encuentra lo mismo a menor precio.
4. El alcance está congelado: lista de rutas, funciones de borde y roles, sin cambios mayores previstos en las dos semanas siguientes.
5. Las pruebas automáticas (sección 5.1) no dejan críticos abiertos durante dos semanas.

No conviene hacerla antes de estos criterios, porque los hallazgos caducan con cada cambio de arquitectura y la repetición se cobra. Tampoco después del primer cobro: el nivel Crítico y las cuentas medianas la piden como condición (`D_seguridad_calidad_devops.md`, V el texto y R la cifra; `CERTIFICACIONES_Y_NORMAS.md`, sección 8).

**Qué pedir al proveedor.**
1. Precio cerrado por escrito, con los días de trabajo, la repetición de las pruebas de los hallazgos corregidos (30 a 60 días) y el informe en español.
2. Metodología nombrada (OWASP WSTG, ASVS, API Top 10 y MASVS para la aplicación móvil) y estimación del esfuerzo por componente.
3. Prueba con credenciales de dos empresas distintas y de los cinco roles, para atacar el aislamiento entre empresas por fila (RLS), el libro de solo inserción y las funciones con privilegios.
4. Entorno de ensayo idéntico al de producción con datos sintéticos; sin pruebas de denegación de servicio ni contra datos reales.
5. Informe con gravedad, evidencia reproducible y recomendación, más una carta de atestación apta para enviar a clientes.
6. Acuerdo de confidencialidad firmado antes de dar acceso, y confirmación de que respetan las políticas de pruebas de Supabase y Vercel (NV, comprobar en cada una).
7. Persona responsable y credenciales del equipo (NV, perfil de cada proveedor).

**Alternativas baratas.** Política de divulgación con buzón `seguridad@` y `security.txt` (gratis, pendiente 35). Open Bug Bounty es gratuito y solo cubre fallos de aplicación web, con divulgación pública (R). Los programas de recompensas de pago no se recomiendan antes de G5: Intigriti ronda unos 44.000 dólares al año de mediana según Vendr (R, de 37.000 a 57.500), HackerOne y YesWeHack son de pago por cotización, y YesWeHack tiene un paquete base gratuito con dos anuncios al mes y 499 euros por anuncio adicional (R).

### 5.3 Política de divulgación y buzón de seguridad

Gratis. Texto redactado, falta publicar con `seguridad@opskron.com`, clave pública y `security.txt`, y que el abogado revise el texto de puerto seguro (pendientes 35 y 38). Se activa en G1.

### 5.4 Seguros

No hay precios publicados para una empresa de software muy pequeña en España. Lo que sí se leyó, todo R:

| Dato | Importe | Fuente |
|---|---|---|
| Paquete de responsabilidad civil, accidentes y ciberseguridad para startups con Weecover y Qonto | de 199 a 295 euros (el periodo se cortó en el extracto y se asume anual) | Qonto, blog de comunidad |
| Ciberseguro básico de BBVA con 150.000 euros de responsabilidad civil | desde 864 euros al año | BBVA |
| Ciberseguro de Mapfre para pyme de hasta 500.000 euros de facturación | de 600 a 800 euros al año, con unos 300.000 euros asegurados; artículo probablemente de 2019 | Diario de León |
| Calculadora web para un paquete de responsabilidad civil, multirriesgo y ciberseguro de servicios con 5 a 15 empleados | media de 1.800 euros al año, horquilla de 800 a 3.000; responsabilidad civil básica de oficina, unos 300 | Cuantomecuesta |
| Multirriesgo de comercio pequeño (capitales de 3.000 euros) | 181,15 euros al año | Zurich |
| Responsabilidad civil profesional de tecnologías de la información con sublímite habitual de 300.000 euros, ámbito mundial salvo Estados Unidos y Canadá | prima no publicada; cotizable en plataforma de corredores si factura menos de 5 millones | Hiscox |

**Recomendación del equipo (NV).** Un solo paquete de responsabilidad civil profesional y tecnológica con ciberriesgo, por unos 300 euros al año como mínimo viable (el paquete de startup) y unos 1.800 euros como recomendado (límite de 300.000 a 500.000 euros y cobertura de respuesta a incidentes). Pedir presupuesto a Hiscox, Markel, Zurich y a un corredor especializado en tecnología, con el mismo cuestionario, y comparar límites, franquicias y exclusiones, no solo el precio.

| Póliza | Qué cubre | Cuándo | Coste anual, mínimo / recomendado |
|---|---|---|---|
| Responsabilidad civil profesional y tecnológica | Daños económicos a un cliente por errores u omisiones del servicio, defensa jurídica. Suele ser a reclamación hecha, con fecha de retroactividad (NV): contratarla a tiempo evita huecos | G1 | incluida en el paquete |
| Ciberriesgo | Gastos de respuesta, análisis forense, notificación a afectados, extorsión, pérdida de ingresos, responsabilidad por datos. Las sanciones administrativas suelen estar excluidas (NV) | G1 | 300 / 1.800 en conjunto con la anterior |
| Responsabilidad civil general y de producto | Daños personales o materiales a terceros por un aparato vendido o instalado. El distribuidor también puede responder (R, resultados de buscador de corredores y de la Comunidad de Madrid, sin releer). Si OpskrOn pone su marca en una placa, pasa a fabricante: pregunta 1 de `HARDWARE_PROPIO_Y_FABRICANTE.md`, sección 8 | G3, nivel 3 | 0 / 600 (NV, sin cifra en fuentes; de 300 a 1.200) |
| Multirriesgo de local, almacén y equipos electrónicos | Incendio, robo, daños eléctricos y equipos electrónicos, y existencias | Cuando haya local propio o stock de más de unos 2.000 euros (NV) | 0 / 250 (R: Zurich 181 y comparador 300) |

**Qué exigen las aseguradoras (NV, conocimiento general, por confirmar en cada cuestionario).** Actividad y facturación prevista, número y sector de clientes, categorías y volumen de datos personales tratados, medidas de seguridad (segundo factor, copias fuera del servicio y probadas, parches, control de accesos, formación), contratos con límites de responsabilidad, historial de siniestros y territorio. Mapfre dice que el precio varía con el tamaño, el sector, los datos sensibles y el nivel de protección (R). Por eso el seguro se contrata después de G1 técnico: las mismas medidas que exige el sistema de gestión bajan la prima.

**Qué pedir al corredor.** Fecha de retroactividad desde el primer día de actividad real; que el titular pueda cambiar de autónomo a sociedad sin perder la cobertura (endoso); cobertura de la aplicación distribuida en tiendas y de las salidas del asistente de IA; si cubre multas y sanciones; franquicia; y qué cuestionario de seguridad necesita para dar el precio.

**Qué pasa si se omite.** Un contrato con límite de responsabilidad por escrito y sin seguro deja el patrimonio personal del titular expuesto mientras sea persona física. Con sociedad limitada, la exposición se limita al patrimonio de la sociedad, pero un cliente mediano pedirá igualmente el certificado de seguro (NV).

### 5.5 Certificación ISO/IEC 27001

**Contraste con las cifras del plan de implantación.** `06_plan_de_implantacion.md`, D11, recoge de 5.000 a 15.000 euros la auditoría inicial y de 10.000 a 20.000 el primer año para una pequeña empresa (R, blogs). Leído hoy en Factorial (V): micropyme de 1 a 10 empleados, consultoría de 4.000 a 8.000 y auditoría inicial de 2.000 a 4.000, total de 6.000 a 12.000 euros; pyme pequeña de 10 a 25, total de 10.500 a 21.000; seguimiento entre el 15 y el 25 % del total del primer año (de 900 a 3.000 euros para una micropyme, cálculo del equipo), y ejemplo de 3.000, 3.000 y 4.500 euros en los años 2, 3 y 4 para un primer año de 15.000. Legiscope da de 15.000 a 40.000 euros para pyme (R). Las cifras del plan corresponden a la categoría de 10 a 25 empleados, no a la de una micropyme como OpskrOn. Como el sistema de gestión ya está redactado, la consultoría baja a un análisis de brechas (NV).

| Concepto | Mínimo | Recomendado | Marca |
|---|---|---|---|
| Entidad de certificación, etapas 1 y 2 | 2.000 | 4.000 | V (Factorial, micropyme) |
| Análisis de brechas con consultor o con la entidad | 1.000 | 3.000 | NV |
| Auditor interno independiente (plan, F2) | 1.000 | 2.000 | NV |
| Margen para no conformidades | 500 | 1.000 | NV |
| **Total primer año, sin IVA** | **4.500** | **10.000** | |
| Seguimiento anual, desde el año 2 | 1.000 | 3.000 | V (15 a 25 %) |
| Recertificación, año 4 | 3.000 | 4.500 | NV el mínimo; el recomendado es el ejemplo de Factorial (V) |

**Cuándo.** G5. No antes, porque exige sociedad (condición E1 del plan), un trimestre de registros de operación y auditoría interna, y porque ningún comprador espera. Hasta entonces se opera el sistema y se responde a cuestionarios sin gasto. Hay que comprobar en el directorio de ENAC que la entidad esté acreditada para la norma y pedir tres presupuestos (plan, G4).

### 5.6 Titular y sociedad en España

| Opción | Importe | Marca |
|---|---|---|
| Alta de autónomo | Sin coste de alta. Tarifa plana de 80 euros base, que en 2026 sale en unos 88,64 euros al mes, durante 12 meses para quien no ha sido autónomo en los dos años previos | R (Vodafone, Vivid y otros, de la Seguridad Social) |
| Sociedad limitada por la vía telemática con estatutos tipo | de 200 a 350 euros en total (notaría 60 y registro 40 de arancel fijo, más trámites) | R (Billeo) |
| Sociedad limitada con estatutos a medida y gestoría | de 700 a 1.100 euros (Holded) o de 1.500 a 3.000 (Quipu) | R |
| Certificación negativa de nombre | de 16 a 27 euros | R |
| Capital social | 1 euro es el mínimo legal; por debajo de 3.000 euros hay que reservar beneficios hasta llegar a esa cifra (Holded) | R |

**Recomendación (NV).** Mínimo: titular autónomo, sin gasto de alta, para G1. Recomendado: sociedad limitada con estatutos propios revisados por el abogado, 1.500 euros de trámites y 3.000 euros de capital desembolsado, que quedan en caja. La decisión sobre qué estructura es mejor es del asesor fiscal y del abogado con los hechos del propietario (preguntas F1 y F2 de `ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`), incluida la autorización de residencia y trabajo, si procede. La tarifa plana se consume mientras el piloto sea gratuito: si el abogado confirma que el piloto sin cobro no obliga al alta (NV), se puede retrasar el alta hasta G2 y ahorrar de 89 a 124 euros al mes durante el piloto.

**Cuándo.** G1 si el titular es autónomo; G1 o G2 si es sociedad. Sin titular no hay contratos, ni seguro, ni cuenta de desarrollador de organización, ni ISO.

### 5.7 Sociedad en Colombia

No se constituye hasta G6. Una sociedad colombiana administrada desde España puede acabar considerada residente en España por sede de dirección efectiva (`ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`, sección 4.3, NV): hay que preguntarlo antes de gastar. No se usa ningún nombre de sociedad hasta que exista.

| Concepto | Importe | Marca |
|---|---|---|
| Matrícula mercantil, libros y certificado de una SAS con activos mínimos | de 200.000 a 300.000 COP (unos 44 a 67 euros); con 20 millones de pesos de activos, unos 450.000 COP | R (colombiatramita.co) |
| No hay notaría ni capital mínimo para la SAS | 0 | R |
| Abogado local por la constitución y la revisión fiscal | de 600 a 1.200 euros | NV |
| Contador mensual | unos 150 euros al mes | NV |

### 5.8 Gestoría y asesoría fiscal

| Servicio | Mínimo | Recomendado | Marca |
|---|---|---|---|
| Gestoría online de autónomo (modelos trimestrales, IVA, contabilidad básica) | 35 euros al mes (una gestoría online cobra 34,90 más IVA); otras fuentes dan de 30 a 80, y de 65 a 130 de media | 80 euros al mes si hay ventas a otros Estados de la Unión | R |
| Gestoría de sociedad limitada | | 200 euros al mes (de 150 a 300 como mínimo según las fuentes) | R |
| Consulta del asesor fiscal con las preguntas F1 a F6, de 2 a 5 horas | 300 | 800 | NV, sobre las tarifas de abogado |

La declaración de la renta suele ir aparte, desde 40 euros (R). Hay que pedir a la gestoría que confirme VeriFactu y la facturación electrónica de 2027, que no se leyeron (`ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`, preguntas F3.5).

### 5.9 Abogado: consultas del dossier

**Tarifas.** De 100 a 300 euros por hora en 2026 según experiencia y ciudad, y de 100 a 250 en despachos medianos (R, Cuantomecuesta y asesor.legal). Los honorarios son libres y se pueden pactar por proyecto (R). El presupuesto usa 100 euros por hora como mínimo y 150 como recomendado (NV). Todos los importes de esta sección llevan IVA aparte.

**Preguntas y horas.** El paquete tiene 102 preguntas (66 del dossier y 36 nuevas; 50 son de prioridad P1, 43 de P2 y 9 de P3; `PAQUETE_PARA_EL_ABOGADO.md`). Las olas del paquete nombran 51 de ellas; las otras 51 no tienen ola asignada y no entran en este presupuesto. Las horas son una estimación del equipo (NV) de 1,5 horas por pregunta de P1 y 1 hora por pregunta de P2.

| Ola | Qué incluye | Cuándo | Horas | Mínimo (100 €/h) | Recomendado (150 €/h) |
|---|---|---|---|---|---|
| 1 Datos, mercantil y marca | 26 preguntas: D1, D2, D3, D4, D19, N67 a N71, N74 a N77, M1, N89 a N93, N95, N102, PI1, PI2, N98, N99 | G1 | mínimo 20 (las 16 de mayor consecuencia, entre ellas N67, N68, N74 a N77, N89 a N91, N102, D19, N98, N99, y N73, N86 y N101 de otras olas); recomendado 40 | 2.000 | 6.000 |
| 2 Laboralista | 10 preguntas: T1, T2, T3, T5, T6, T7, T12, N86, N87, N88 | G1 para T1, T6 y N86; el resto antes de vender firma y nómina | mínimo 6; recomendado 15 | 600 | 2.250 |
| 3 Producto y equipos | 7 preguntas: E1, E2, E3, N94, M6, N100, N101 | G3 | mínimo 4 (residuos y marcado CE); recomendado 10 | 400 | 1.500 |
| 4 Seguridad privada y otros países | 8 preguntas: S1 a S4 y X1 a X4 | G5 o G6, antes de vender rondas a seguridad privada o de operar en otro país | recomendado 12 | 0 | 1.800 |
| Redacción definitiva | Términos, contrato de encargo, 11 cláusulas, acta de entrega y de aceptación | G2 | mínimo 8; recomendado 15 | 800 | 2.250 |

**Ola 4 en Colombia.** El abogado local de F6 y de las preguntas de datos de la Superintendencia de Industria y Comercio se presupuesta aparte, de 600 a 1.500 euros (NV).

**D19 y T12.** Son las dos preguntas añadidas el 19-12-2026 y esperan respuesta. D19 (P1) sobre ausencias, bajas y nóminas está en la ola 1 y bloquea abrir con datos de ausencias y nóminas reales: si no hay respuesta, esos módulos se quedan apagados en G1. T12 (P2) sobre la firma y el acuse de lectura de hojas y nóminas está en la ola 2 y bloquea vender los módulos de firma y de nómina, no abrir el piloto. Con esas respuestas se decide qué módulos van activos.

**Antes de enviar nada**, el propietario firma un acuerdo de confidencialidad con cada abogado (`DOCUMENTOS_A_ENVIAR.md`). Se pide presupuesto cerrado por ola.

### 5.10 Marca

**España (OEPM).** Desde el 1 de abril de 2026, con trámite y pago electrónicos: primera clase 127,88 euros y cada clase siguiente 82,84 euros; en papel, 150,45 y 97,48 (V, tabla oficial de la OEPM). Tres clases (9, 35 y 42): 293,56 euros. Cuatro clases con la 45: 376,40 euros. Prioridad unionista: 17,55 euros por prioridad reivindicada (V). Honorarios del agente o abogado de marcas y del informe de anterioridades: de 500 a 1.200 euros según alcance (NV; criterios para elegir agente en `docs/marca/CRITERIOS_PARA_ELEGIR_AGENTE.md`).

**Unión Europea (EUIPO).** El anexo I del reglamento da 850 euros por una clase presentada por vía electrónica (R, Iberley). El importe de la segunda clase (50) y de cada una desde la tercera (150) es conocimiento del equipo (NV). Para tres clases, unos 1.050 euros (NV). Una reforma de tasas (Reglamento (UE) 2024/2822) podría haber cambiado las cifras y no se leyó (NV). El fondo de ayudas para pymes de la EUIPO de 2026 reembolsó el 75 % de las tasas de solicitud hasta 700 euros (R, OEPM); se convoca cada año hacia febrero.

**Colombia (SIC).** Tarifas de 2026, en pesos: primera clase 1.347.500 en línea y 1.638.500 en físico; cada clase adicional 673.500 y 777.500; solicitante mipyme acreditado, 970.000 y 485.000 en línea (R, texto de la Resolución 6167 de 2026 en un compendio normativo). Tres clases mipyme en línea: 1.940.000 COP (unos 430 euros, NV al cambio supuesto); tarifa general, 2.694.500 COP (unos 600). La Resolución 75972 de 2026 fija las tarifas de 2027 y deroga la anterior (R): hay que mirar las nuevas antes de presentar. Una persona extranjera no residente suele pagar la tarifa plena (R).

**Cuándo.** G2 para España: antes de la primera campaña o cobro, y siempre antes de imprimir la marca en lotes de placas (pendiente 46). Primero el dictamen de anterioridades del abogado (N98 y N99, ola 1). Con la presentación en España, hay seis meses para extender a la UE y a Colombia con prioridad (NV, regla general del Convenio de París), de modo que G5 y G6 se pueden diferir sin perder fecha. Si el nombre cambia a la alternativa preseleccionada, se repite el informe y no se compra ningún dominio defensivo hasta entonces (`ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`, 3.1).

### 5.11 Dominios y correo

| Concepto | Importe | Marca |
|---|---|---|
| `.com`, renovación | 10,64 euros en Dynadot; 23,99 en Bluehost, donde está hoy | R |
| `.co`, renovación | 28,58 euros en Dynadot; 37,99 en Bluehost | R |
| `.es` | de 8 a 15 euros, sin cifra leída | NV |
| Privacidad de registro | 15 dólares por dominio en Bluehost | R |
| Google Workspace Business Starter | 6,80 euros por usuario y mes con compromiso anual; 8,10 mensual | R |
| Buzones y alias en el hosting actual | incluidos; ver pasos de la sección 3.4 de `ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md` | V |
| Resend, correo transaccional | gratis hasta 3.000 correos al mes y 100 al día; Pro desde 20 dólares al mes con 50.000 | V |

**Recomendación.** Mínimo: seguir con los buzones del hosting y Resend gratis, y renovar `opskron.com` (24 euros). Recomendado: Google Workspace para dos usuarios (163 euros al año) cuando haya un segundo custodio, Resend Pro cuando el límite diario de 100 se quede corto, y los dominios `.es` y `.co` defensivos (unos 50 euros más al año) solo después del dictamen de marca. Ahorro posible: trasladar el dominio a un registrador más barato, de unos 13 euros al año, si compensa la molestia (NV).

### 5.12 Cuentas de las tiendas de aplicaciones

| Concepto | Importe | Marca |
|---|---|---|
| Apple Developer Program | 99 dólares por año de membresía (89 euros); el precio puede variar por región | V |
| Google Play, alta | 25 dólares una vez (22,50 euros) | V |
| Número D-U-N-S | gratuito, hasta cinco días laborables | R |

**Qué cambia siendo persona física.** Una persona o autónomo se inscribe como individual y no necesita D-U-N-S; una organización necesita ser una entidad legal con D-U-N-S y no se aceptan nombres comerciales (V, página de inscripción de Apple). Solo una cuenta de organización muestra el nombre de la empresa como vendedor, y una cuenta individual muestra el del titular (R). Apple acepta convertir una cuenta individual en organización, pero hay que aportar el D-U-N-S y es un trámite (R). Google exige a las cuentas personales creadas desde noviembre de 2023 una prueba cerrada con al menos 12 testers durante 14 días seguidos antes de pedir producción, requisito que no se aplica a las cuentas de organización (R, ayuda de Google). Que la dirección del titular aparezca públicamente en las tiendas por la normativa europea de servicios digitales es NV.

**Cuándo.** La cuenta de Apple de pago es necesaria para la lectura de placas en iPhone (`GUIA_APP_EN_TU_MOVIL.md`, V), de modo que se paga cuando se quiera probar el iPhone con placa o repartir una versión de prueba, y se necesita en G1 si el piloto incluye iPhone con placa; si no, el respaldo por QR sirve. La cuenta de Google se paga al empezar la prueba cerrada, que puede coincidir con el piloto. Si la sociedad va a existir en pocos meses, conviene esperar a G2 y registrarlas como organización, para no migrar y no publicar con el nombre personal. Esta decisión es del propietario.

### 5.13 Supabase, Vercel y herramientas de operación

| Servicio | Plan y precio leído | Marca |
|---|---|---|
| Supabase Pro | 25 dólares al mes con 10 de crédito de cómputo, que cubre una instancia Micro; Micro 10, Small 15, Medium 60; copias diarias de 7 días; recuperación a un punto en el tiempo, 100 dólares al mes por 7 días de retención; dominio propio, 10 dólares al mes. El plan gratuito permite 2 proyectos activos que se pausan tras una semana sin actividad | V |
| Vercel Pro | 20 dólares al mes por usuario con 20 dólares de crédito de uso | V |
| Sentry | Gratis: 1 usuario y 5.000 errores. Team: 26 dólares al mes con pago anual (29 mensual) y 50.000 errores | V |
| Stripe | ver 5.20 | V |
| Resend | ver 5.11 | V |

**Supabase de producción.** Mínimo (G1): un proyecto de producción en Pro, 25 dólares al mes, con copias diarias de 7 días y la restauración probada con acta; el ensayo queda en una organización gratuita (NV). Recomendado en G1: más cómputo Small, 30 dólares al mes. Recomendado desde G2: añadir recuperación a un punto en el tiempo de 7 días, 130 dólares al mes en total (117 euros). Un tercero afirma que ese complemento exige al menos Small (R). La recuperación a un punto en el tiempo es una decisión del propietario: protege contra la pérdida de las últimas horas del libro, que es la evidencia del producto.

**Vercel.** El plan gratuito sirve para el prototipo y la demostración. Que su uso comercial esté permitido en ese plan es NV (los términos no se leyeron): se pasa a Pro (18 euros al mes) en G2 y, por prudencia, en el piloto.

**Sentry.** El plan gratuito (V) sirve en G1 con un usuario; el plan de pago se activa en G2. La instalación sin datos personales es el pendiente 16.

**Cuándo.** Supabase de producción en G1 (pendientes 9, 28 y 33), porque no se abre con el plan gratuito. Vercel, Sentry y la recuperación a un punto en el tiempo en G2.

### 5.14 Gestor de contraseñas y llaves de seguridad

| Artículo | Importe | Marca |
|---|---|---|
| 1Password Individual | 2,99 dólares al mes con pago anual en la oferta del primer año (antes 3,99) | V |
| 1Password Familias (hasta 5 usuarios) | 4,49 dólares al mes en la oferta del primer año (antes 5,99); permite compartir con el segundo custodio | V |
| Bitwarden u otro gratuito | 0 | NV |
| YubiKey 5 NFC (USB-A) | 70,18 euros con IVA en la tienda española de Yubico; de 68 a 73 en otros países de la UE | R |
| Llave FIDO2 económica (Security Key) | unos 30 euros por unidad | NV |

**Cuántas.** Dos llaves por persona, una de uso y otra de reserva, y dos personas: el propietario y su sustituto (pendientes 26 y 27). Mínimo: dos llaves económicas (60 euros), para quien lo hace solo. Recomendado: cuatro YubiKey 5 NFC (281 euros). Familias de 1Password cuesta 54 a 72 dólares al año (49 a 65 euros). Se activa en G1.

### 5.15 Revisor humano técnico independiente

El perfil, el filtro de candidatos y el alcance están en `docs/PERFIL_REVISOR_HUMANO.md`, que estima una lectura de 4 a 8 horas (NV) y no da tarifas. Una revisión que cubra el libro, la criptografía, las políticas de aislamiento por fila y las funciones con privilegios, con informe escrito, necesita más horas que esa lectura inicial: el equipo estima de 8 a 40 horas (NV). Tarifa de un profesional independiente de PostgreSQL y seguridad: de 70 a 150 euros por hora (NV; las fuentes de búsqueda del perfil no dan cifras).

| | Mínimo | Recomendado |
|---|---|---|
| Horas | 8 | 24 |
| Tarifa | 80 | 110 a 125 |
| Importe, sin IVA | 700 | 3.000 |

**Cuándo.** G1. Es requisito de D-037 antes de datos reales (pendiente 25). Un segundo repaso antes de la certificación, si se hace, es de unos 1.000 euros (NV).

### 5.16 Revisor humano de la capa de IA

La política «IA que no evalúa personas» exige una revisión humana real, con tiempo, autoridad y registro de discrepancias, y personas competentes para evaluar el modelo y registrar la formación en IA (`NOTA_DISENO_CAPA_IA.md`, V). Esta partida cubre a una persona que revise el conjunto de evaluación bloqueado, las salidas del asistente y la política antes de activarlo. Estimación del equipo: de 8 a 12 horas a 100 o 120 euros, 1.200 euros (NV). El asistente cuesta además un coste variable por pregunta: unos 0,005 dólares con un modelo pequeño (`S_topes_por_plan_y_nivel_de_grupo.md`, NV). Mínimo: no se activa el asistente en G1 ni G2, y no hay gasto.

### 5.17 Soporte

Mínimo: el propietario atiende por correo y por WhatsApp, sin herramienta y sin guardia 24 horas (los Términos ya lo dicen, `VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, V). Recomendado en G2: una herramienta de incidencias o un buzón compartido, de 30 a 80 euros al mes (NV). Desde G5: una persona técnica de segundo nivel con un contrato de guardia por horas, de 300 euros al mes (NV), para vacaciones y baja del propietario (riesgo R-07). El sustituto con acceso a las cuentas críticas es el pendiente 27.

### 5.18 Publicidad básica

Los costes por clic de software B2B en España van de 7 a 20 euros por categoría (R, guía de Adstralis citada por Ecosistema Startup); a esos precios, 300 euros al mes son de 15 a 40 clics. Recomendado desde G2: 300 euros al mes para medir una conversión real; desde G5: de 600 a 1.000 euros al mes. Mínimo: ninguna, con trabajo orgánico (sitio, contenido y recomendación de las gestorías piloto). No se invierte antes de que el alta y el cobro estén probados.

### 5.19 Facturación, banca y formación

Programa de facturación y contabilidad compatible con la factura verificable, de 10 a 30 euros al mes (NV); a veces ya incluido por la gestoría. Cuenta bancaria de empresa, de 0 a 30 euros al mes (NV). Formación: protección de datos, prevención de riesgos de quien instale y formación en IA del artículo 4, de 0 a 300 euros (NV), porque existen cursos gratuitos. Se activan en G2 y G3.

### 5.20 Comisiones de Stripe

Leídas en la página de precios de España (V): tarjetas del Espacio Económico Europeo estándar, 1,5 % más 0,25 euros; tarjetas del Reino Unido, 2,5 % más 0,25; Stripe Billing, 0,7 % del volumen de suscripciones y 0,4 % por factura de Invoicing; Stripe Tax básico, 0,5 % por transacción; débito directo SEPA, 0,35 euros; Radar desde 0,05 euros por transacción revisada. Las tarjetas comerciales (premium) del Espacio Económico Europeo costaban 1,9 % más 0,25 euros en 2023 (R, ayuda de Stripe) y puede ser la tarifa de las tarjetas de empresa.

| Ejemplo, un cliente de 192 euros al mes (60 trabajadores en Profesional) | Comisión | Porcentaje |
|---|---|---|
| Tarjeta estándar del Espacio Económico Europeo con Billing | 4,47 euros | 2,3 % |
| Tarjeta premium con Billing | 5,24 euros | 2,7 % |
| Débito SEPA con Billing | 1,69 euros | 0,9 % |

Para presupuestar se usa de 2,3 a 3 % de lo cobrado (con disputas y Stripe Tax). Para un cliente de empresa, el débito SEPA ahorra casi dos tercios de la comisión; que Stripe lo admita en suscripciones con el producto actual no se comprobó (NV). Se activa en G2.

### 5.21 Ordenador y compilación para iOS

El propietario tiene un Mac y un iPhone 17 (R, `ESTADO_Y_PENDIENTES.md` y `INVENTARIO_DE_COMPRA.md`, sección 1). La aplicación nativa se compila con Capacitor y Xcode (`T_apps_nativas.md`, V), de modo que **no hace falta comprar un Mac**. Si el propietario ya no pudiera usar el suyo, las opciones son: un Mac mini M4 de 16 GB y 256 GB desde 719 euros nuevo o unos 700 a 745 reacondicionado (R); o compilar en la nube con Codemagic, que cobra 0,095 dólares por minuto en M2 (unos 0,09 euros) y regala 500 minutos al mes a las cuentas personales (R), de modo que 30 compilaciones de 10 minutos son unos 26 euros al mes. Expo EAS Build es de Expo y de React Native, no de Capacitor, así que no se contempla (NV: comprobar si acepta proyectos de Capacitor). Mínimo y recomendado: 0 euros mientras funcione el Mac actual.

### 5.22 Hardware

Los importes de equipos, kits y stock salen del inventario completo (`INVENTARIO_COMPLETO_DE_IMPLANTACION.md`, sección 8): paquete 1 «arrancar a probar con personas reales», de 1.094 a 3.322 euros de listado; paquete 2 «primer cliente pequeño completo», de 153 a 498 euros de compra; paquete 3 «primer cliente con varias sedes», de 654 a 2.724 euros de compra. Los totales de listado son sin envío y con el IVA por confirmar en el carrito.

## 6. Calendario de gasto por fases

Cada fase agrupa las puertas indicadas. Los importes puntuales incluyen los anuales pagados por adelantado. La columna «Imprescindible» es el mínimo sin el cual no se debe abrir la puerta; el resto del mínimo se puede diferir.

### 6.1 Fase A: probar con personas reales (puerta G1)

| Línea | Mínimo puntual | Recomendado puntual | Mínimo mensual | Recomendado mensual | Imprescindible |
|---|---|---|---|---|---|
| Revisor humano técnico | 700 | 3.000 | | | 700 |
| Llaves FIDO2 | 60 | 281 | | | 60 |
| Gestor de contraseñas | 0 | 65 | | | 0 |
| Abogado, ola 1 | 2.000 | 6.000 | | | 2.000 |
| Abogado, ola 2 | 600 | 2.250 | | | 600 |
| Asesor fiscal | 300 | 800 | | | 300 |
| Seguro de responsabilidad civil profesional y ciberriesgo | 300 | 1.800 | | | 300 |
| Apple Developer | 89 | 89 | | | 0, salvo iPhone con placa |
| Google Play | 22,50 | 22,50 | | | 0 |
| Constitución (autónomo, 0; sociedad, 1.500) | 0 | 1.500 | | | 0 |
| Hardware, paquete 1 | 1.094 | 3.322 | | | 697 |
| Supabase de producción | | | 22,50 | 27 | 22,50 mensual |
| Pruebas automatizadas | | | 0 | 60 | 0 |
| Correo operativo | | | 0 | 13,60 | 0 |
| Vercel | | | 0 | 18 | 0 |
| Gestoría | | | 35 | 200 | 35 mensual |
| Cuota de autónomo | | | 88,64 | 88,64 | 88,64 mensual |
| **Total fase A, sin IVA** | **5.166** | **19.130** | **146** | **407** | **4.657 y 146 al mes** |

El hardware imprescindible son 697 euros: el nivel 1 (88,50), un iPhone usado (177), un Android con NFC (113), las copias cifradas de las claves (40), el kit básico de instalador (193), consumibles (65) y material de entrega (20). Con IVA del 21 % sobre los servicios profesionales y el hardware, el imprescindible de A sube unos 900 euros, recuperables si el titular deduce el IVA (NV).

**Opción prudente.** Si el propietario decide abrir el piloto solo después de la prueba de intrusión, se suman 3.500 (mínimo) o 7.500 euros (recomendado) a esta fase, y el imprescindible de A pasa a 8.157 euros.

### 6.2 Fase B: cobrar (puertas G2 y G3)

| Línea | Mínimo puntual | Recomendado puntual | Mínimo mensual | Recomendado mensual | Imprescindible |
|---|---|---|---|---|---|
| Prueba de intrusión humana | 3.500 | 7.500 | | | 3.500 |
| Abogado, redacción definitiva | 800 | 2.250 | | | 800 |
| Abogado, ola 3 | 400 | 1.500 | | | solo si hay envío de hardware |
| Marca en España | 294 | 1.176 | | | 0, muy recomendada |
| Dominios | 24 | 75 | | | 0 |
| Revisor humano de la capa de IA | 0 | 1.200 | | | 0, el asistente sigue apagado |
| Seguro de producto | 0 | 600 | | | solo con marca propia |
| Seguro multirriesgo | 0 | 250 | | | solo con local |
| Formación | 0 | 300 | | | 0 |
| Hardware, paquete 2 (cliente aporta su tableta, o compra completa) | 153 | 498 | | | 0 |
| Vercel Pro | | | 18 | 0 (ya cuenta en A) | 18 mensual |
| Recuperación a un punto en el tiempo | | | 0 | 90 | 0 |
| Correo transaccional | | | 0 | 18 | 0 |
| Monitorización de errores | | | 0 | 23,40 | 0 |
| Facturación y banca | | | 0 | 40 | 0 |
| Soporte, herramienta | | | 0 | 60 | 0 |
| Publicidad | | | 0 | 300 | 0 |
| **Total fase B, sin IVA** | **5.170** | **15.349** | **+18** | **+531** | **4.300 y 18 al mes** |
| **Acumulado A y B** | **10.336** | **34.479** | **164** | **939** | **8.957 y 164 al mes** |

A estos importes se suman las comisiones de Stripe, de 2,3 a 3 % de lo cobrado.

### 6.3 Fase C: escalar (puertas G4, G5 y G6)

| Línea | Mínimo puntual | Recomendado puntual | Mínimo mensual | Recomendado mensual |
|---|---|---|---|---|
| ISO/IEC 27001, primer año | 4.500 | 10.000 | | |
| Repetición anual de la prueba de intrusión | 0 | 4.000 | | |
| Marca en la Unión Europea y en Colombia | 0 | 1.480 | | |
| Sociedad y contador en Colombia | 0 | 1.200 | | 150 |
| Abogado, ola 4 | 0 | 1.800 | | |
| Seguro con límite mayor | 0 | 1.000 | | |
| Hardware, paquete 3 (clientes aportan tabletas, o compra completa) | 654 | 2.724 | | |
| Soporte de segundo nivel | | | 0 | 300 |
| Publicidad ampliada | | | 0 | 500 |
| **Total fase C, sin IVA** | **5.154** | **22.204** | **+0** | **+950** |
| **Acumulado A, B y C** | **15.491** | **56.683** | **164** | **1.889** |

La fase C es opcional y cada línea tiene su propia puerta: nada de ella se gasta mientras no haya un cliente o un ingreso que lo justifique. El mínimo de C es, en la práctica, la certificación solo si una cuenta concreta la exige.

### 6.4 Coste de los primeros 12 meses desde G1 (referencia)

Suma de los puntuales de A y B más doce meses de las cuotas acumuladas de B: mínimo 12.306 euros, recomendado 45.743 euros, sin IVA, sin Stripe y sin la fase C. Los ingresos del piloto y de los primeros clientes no se descuentan: el equipo no tiene precios reales de venta contrastados con clientes.

## 7. Cómo reunir el dinero y en qué orden

**Orden de gasto (NV).**
1. Gratis primero: cuestionario, política de divulgación, sistema de gestión operando, pruebas automáticas y el nivel 1 de hardware.
2. Titular y asesoría: asesor fiscal y abogado de la ola 1 en los puntos P1, porque deciden quién contrata, quién asegura y quién factura.
3. Seguridad barata antes de la cara: llaves, producción separada, revisor humano, cierre de pendientes técnicos.
4. Seguro, tres semanas antes de G1.
5. Prueba de intrusión, con el alcance congelado y después de lo anterior.
6. Cobro, marca y contratos definitivos.
7. Certificación y ampliaciones, solo cuando su criterio de G5 se cumpla.

**Qué se puede hacer sin dinero y reduce la factura:** operar el sistema de gestión para que una certificadora vea registros (el equipo estimó 15 de 93 controles cubiertos con evidencia y 52 parciales); tener el cuestionario respondido (reduce el cuestionario de la aseguradora y el análisis de brechas); y llegar a la prueba de intrusión con las pruebas automáticas limpias.

**Ayudas y financiación leídas en el repositorio (`PLAN_FINANCIACION_PUBLICA.md`).** Los préstamos participativos de ENISA van de 25.000 a 1.500.000 euros con fondos propios iguales al importe y exigen sociedad; la certificación de empresa emergente es gratuita y solo para sociedades; NEOTEC cerró su convocatoria de 2026 el 14-05-2026; Kit Digital financia a clientes de OpskrOn, no a OpskrOn (todos V en el plan). Además, el fondo de ayudas para pymes de la EUIPO (R) y la tarifa plana de autónomos (R) reducen costes de marca y de cuota. Ninguna de estas ayudas se ha pedido ni está garantizada.

## 8. Correcciones propuestas

No se reescribe ningún documento existente. Lo que sigue es lo que el equipo propone corregir y que otro agente o el propietario decide.

| Documento | Qué dice | Qué se encontró | Propuesta |
|---|---|---|---|
| `docs/seguridad/iso27001/06_plan_de_implantacion.md`, D11, y `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`, 3.1 | De 5.000 a 15.000 euros la auditoría inicial y de 10.000 a 20.000 el primer año, para una pequeña empresa | Factorial (V) da de 6.000 a 12.000 para una micropyme de 1 a 10 personas y de 10.500 a 21.000 para una de 10 a 25. Las cifras del repositorio corresponden a la segunda categoría | Indicar que son de la categoría de 10 a 25 empleados y que para OpskrOn, micropyme con sistema de gestión ya redactado, el plan debe usar de 4.500 a 10.000 euros, con seguimiento de 900 a 3.000 |
| `06_plan_de_implantacion.md`, hito H6 y D9 | Prueba de intrusión en mayo de 2027, «de miles de euros (R)» | Si el primer cobro llega antes de mayo, el hito choca con `CERTIFICACIONES_Y_NORMAS.md`, sección 8, que la pide antes del primer cliente de pago. La cifra ahora tiene rango: de 3.500 a 7.500 euros | Ligar H6 a la puerta G2 y no a una fecha, y añadir el rango |
| `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`, 8 | Junta seguro y prueba de intrusión en un solo pendiente | Tienen puertas distintas: el seguro en G1, la prueba en G2 | Separarlos; se hace en la sección nueva de pendientes de gasto |
| `docs/negocio/HARDWARE_PROPIO_Y_FABRICANTE.md`, sección 7 | El nivel 3 espera a tener volumen | La propia sección 9 lo corrige: se proyecta ya | Marcar la sección 7 como superada por la 9 |
| `docs/descubrimiento/P_expansion_fiscal_dominios.md`, línea 15 | Stripe directo, alrededor del 2,9 % más cuota fija (NV) | La página de precios de España (V) da 1,5 % más 0,25 euros por tarjeta estándar del Espacio Económico Europeo, y 0,7 % de Billing | Sustituir la cifra por el 2,3 % de ejemplo de la sección 5.20 |
| `docs/PLAN_NEGOCIO_Y_PRODUCTO.md`, líneas 21 y 139 | Supabase Pro «V parcial» y cómputo y almacenamiento sin confirmar | Hoy se leyó: Micro 10, Small 15, Medium 60 dólares, crédito de 10, recuperación a un punto en el tiempo 100 dólares por 7 días; Vercel Pro 20 dólares por usuario | Actualizar con las cifras de la sección 5.13 |
| `docs/ESTADO_Y_PENDIENTES.md`, línea 60 | «Mientras no pueda pagar Supabase ni Vercel» | El coste mínimo de producción es de 22,50 euros al mes de Supabase y 18 de Vercel | Citar este presupuesto |
| `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`, 3.1 y 7 | La ISO 27701 y otras se presupuestan como «NV» | Siguen sin cifra; no se tocaron aquí | Sin cambio |
| `docs/negocio/ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`, 3.1 | «El precio de registro de cada dominio no se ha consultado» | Hoy se leyó: `.com` 10,64 a 23,99, `.co` 28,58 a 37,99 euros | Añadir las cifras de la sección 5.11 |

## 9. Lo que no pude comprobar

- Ningún precio de seguro, de prueba de intrusión ni de honorarios es una cotización: son rangos de comparadores y blogs de proveedores. Hace falta pedir presupuestos cerrados.
- Las horas de abogado, de revisor y de auditor interno son estimaciones del equipo. Las tarifas del revisor humano no tienen fuente.
- La tasa de la EUIPO para segunda y siguientes clases, y si una reforma reciente cambió el importe base.
- Las tarifas de la SIC de 2027 y si el propietario podría acreditarse como mipyme.
- Si Vercel permite el uso comercial en el plan gratuito, si la recuperación a un punto en el tiempo de Supabase exige al menos Small, si Stripe admite débito SEPA en las suscripciones actuales y si las políticas de Supabase y Vercel permiten pruebas de intrusión sin aviso.
- La VeriFactu, la facturación electrónica de 2027 y el tratamiento del IVA de los proveedores de Estados Unidos.
- La acreditación de ENAC de las entidades de certificación para la ISO/IEC 27001 y su presupuesto real.
- La nacionalidad del propietario y su situación de residencia y trabajo, de las que dependen el alta y la estructura.
- Los precios de Colombia se tomaron de blogs; no se consultó una cámara de comercio.
- Los tipos de cambio son supuestos.

## 10. Decisiones del propietario

1. Si el piloto con personas ajenas espera a la prueba de intrusión (opción prudente, +3.500 a +7.500 euros en la fase A) o se abre antes con alcance reducido (opción de este documento).
2. Si el titular durante el piloto es autónomo o una sociedad limitada, y si se retrasa el alta hasta el primer cobro (sección 5.6).
3. Qué importes de la columna «Recomendado» se asumen y cuáles quedan en «Mínimo».
4. Si se pide presupuesto cerrado ya a cinco proveedores de prueba de intrusión, a un corredor de seguros y a dos agentes de marca, sin comprometer gasto (la petición no cuesta, el contrato sí).
5. Si las cuentas de Apple y Google se abren como individual o esperan a la sociedad.
6. Si se activa la recuperación a un punto en el tiempo de Supabase desde el primer cliente.
7. El criterio de G5 para la certificación: una cuenta que lo exija por escrito, o un ingreso recurrente anual cuatro veces mayor que el coste del primer año (propuesta NV).
8. Si se compran dominios defensivos y cuándo, después del dictamen de marca.

## 11. Fuentes

| Dato | Fuente | Marca |
|---|---|---|
| Tasas OEPM de 2026 | `oepm.es`, tabla de tasas desde el 1-4-2026 | V |
| Tarifas SIC 2026 | texto de la Resolución 6167 de 2026 en `normograma.com`, con la derogación por la Resolución 75972 de 2026 | R |
| EUIPO, 850 euros | `iberley.es`, anexo I del reglamento de marca de la Unión Europea; fondo de ayudas, noticia de `oepm.es` | R |
| Precios de Supabase | `supabase.com/pricing.md` | V |
| Precios de Stripe en España | `stripe.com/es/pricing`; ayuda de precios del Espacio Económico Europeo | V; R |
| Precios de Vercel, Resend, Sentry y Expo | `vercel.com/pricing`, `resend.com/pricing`, `sentry.io/pricing`, `expo.dev/pricing` | V |
| Apple Developer, Google Play | `developer.apple.com/programs/enroll`, `support.google.com/googleplay/android-developer/answer/6112435` y `answer/14151465` | V; R para los 12 testers |
| ISO/IEC 27001, costes | `factorial.es/blog/cuanto-cuesta-certificarse-iso-27001/`; `legiscope.com` | V; R |
| Pruebas de intrusión | `hard2bit.com/blog/cuanto-cuesta-un-pentesting-en-espana/`; `deepstrike.io`; `startupdefense.io` | R |
| Programas de recompensas | `costbench.com`, Vendr, Capterra | R |
| Seguros | `qonto.com`, `bbva.com`, `zurich.es`, `hiscox.es`, Diario de León, `cuantomecuesta.com` | R |
| Constitución, autónomos y gestoría | `billeo.es`, `holded.com`, `getquipu.com`, páginas sobre la tarifa plana, `cuantomecuesta.com` | R |
| Abogado | `cuantomecuesta.com`, `asesor.legal` | R |
| Colombia, SAS | `colombiatramita.co`, `buk.co` | R |
| Dominios y correo | `dynadot.com`, `bluehost.com`, ayuda de Google Workspace | R |
| Llaves y contraseñas | `yubico.com/es`, `1password.com` | R; V |
| Compilación en la nube y Mac | `codemagic.io` y su documentación; `rossellimac.es`, `refurb.me` | R |
| Documentos del repositorio | los citados en cada sección | V |
