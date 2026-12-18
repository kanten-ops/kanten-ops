# Q. Estrategia, modelos de negocio y comercialización

Nota de descubrimiento. Fecha: 29-11-2026. Área: estrategia, modelos de negocio y comercialización. Autor: investigador de diseño y reutilización del proyecto. Esta nota no toca otros archivos del repositorio y no contiene código, así que no hay pieza que adoptar ni licencia de software que registrar.

**Marcas usadas.** V significa leído hoy en la fuente con URL. R significa fuente secundaria, sea un resultado de búsqueda, un agregador o un documento del repositorio que cita otra fuente. NV significa sin verificar. En la primera pasada ningún dato tenía V, porque las fuentes primarias (Red.es, BOE, acelerapyme y las webs de precios de los proveedores) no resolvieron. La lectura del 29-11-2026 de la sección 11 añade V a los datos de Kit Digital que vienen del BOE. Las webs de precios siguen sin leerse, y Red.es y la sede de Kit Digital siguen bloqueadas. Los datos que vienen de `docs/` conservan la marca original que les dio su documento, anotada como «marca heredada», y no se han releído.

**Recorrido de la búsqueda.** Antes de buscar se leyeron `docs/descubrimiento/CATALOGO_REUTILIZACION.md` y la cabecera de `docs/descubrimiento/N_plantillas_de_paneles.md`. El catálogo no cubre canales, precios ni modelos de propiedad, de modo que no hay pieza reutilizable que sustituya el estudio. N_plantillas trata paneles y no comercialización. Después se leyeron `PLAN_NEGOCIO_Y_PRODUCTO.md`, `ALCANCE_COMPLETO.md`, `VISION_HARDWARE.md`, `O_panorama_internacional.md`, `K_modelos_de_propiedad.md` (completo), `REGLAS_Y_CONSEJOS.md` y el estudio de canales `docs/estudios_sector/fuentes_panorama/E_ecosistema_canales_integraciones.md`. Firecrawl no se usó porque sus créditos están agotados hasta el 30-11-2026 a las 06:44 UTC. Las lecturas se hicieron con WebFetch y con WebSearch. WebFetch falló en todos los dominios primarios (`www.acelerapyme.gob.es`, `factorial.es`, `www.maintainx.com`, `www.boe.es`, `red.es`) porque la sesión no los resuelve, y no se insistió en ellos. Lo que sigue se apoya en resultados de búsqueda, que son fuentes secundarias.

## 0. Resumen

El mercado de fichaje y de gestión de personal para pymes ya tiene precios publicados en el tramo bajo, entre 1,50 y 9 euros por empleado y mes, y tiene planes gratuitos para microempresas. OpskrOn no puede ganar en precio ni en número de usuarios gratuitos, y el repositorio ya lo había dicho. Lo que sí encuentra hueco es la evidencia verificable, que casi nadie publica, como muestra el panorama internacional. Los modelos de hardware como servicio son caros de operar, y la búsqueda confirma que la garantía de los fabricantes suele ser intransferible al revendedor, lo que refuerza el consejo de no alquilar en el arranque. Los canales de gestoría tienen programas de socios con comisiones recurrentes (un ejemplo leído como R paga el 5 %, y el 10 % tras certificarse), mientras que Kit Digital no es hoy un canal fiable: no hay convocatoria de adhesión confirmada para 2026, y la lista de soluciones que hallé no incluye el control horario. Las cifras de financiación de los comparables son de rondas grandes en Factorial y Personio, y de rondas pequeñas o de deuda en Sesame y Woffu, lo que sugiere que el crecimiento de estos proveedores no depende de un único camino.

## 1. Modelos de empaquetado y precio de software

### 1.1 Precios de referencia del mercado

Los precios siguientes son mayoritariamente de `O_panorama_internacional.md` y de los estudios del repositorio, con su marca original. La tabla incluye además lo que la búsqueda añadió hoy, señalando los conflictos entre fuentes.

| Proveedor | Precio o plan | Marca | Observación |
|---|---|---|---|
| Sesame HR | 5,25 a 9,00 € por empleado y mes, mínimo 15 empleados, sin IVA | V (marca heredada, O_panorama) | Suite de recursos humanos. Por debajo de 15 empleados no atiende en ese formato |
| Woffu Lite | 1,5 € por usuario y mes hasta 10 empleados | V (marca heredada) | Tramo pequeño |
| Factorial | «Desde 5,50 €» según el repositorio. La búsqueda de hoy da desde 8 dólares por usuario y mes en la web oficial, y 5,75 dólares anuales en un agregador | R, con conflicto | Las fuentes discrepan sobre si hay plan gratuito |
| Personio | Sin precio publicado | V (marca heredada) | |
| Clockodo | 4 a 12 € por usuario, sin IVA | V (marca heredada) | |
| Shiftbase | Gratis hasta 15 empleados; 30 y 75 € por mes en pago | V (marca heredada) | Plan gratuito de captación |
| Connecteam | Gratis para siempre hasta 10 usuarios; plan de pago de precio plano para hasta 30 usuarios, con 29 o 35 dólares al mes según la ficha | R, con conflicto | Modelo de precio plano por tramo de usuarios |
| Clockify | Plan gratuito de hasta 5 usuarios desde abril de 2026, según una comparativa; el plan Basic cuesta 3,99 dólares por usuario | R, con conflicto | Una guía anterior hablaba de usuarios ilimitados |
| Buddy Punch | Sin plan gratuito. 19 dólares de base más 4,99 a 5,99 dólares por usuario | R | Competidor cercano en registro y modo sin conexión (V, O_panorama) |
| Jibble | Plan gratuito amplio según varias fuentes; una página propia dice hasta 10 usuarios | R, con conflicto | |
| MaintainX | Plan Basic gratuito | V (marca heredada) | Trabajo sin conexión solo en planes altos (V, O_panorama) |
| Jobber | Escalonado por tamaño de equipo; el núcleo parte de 27 a 49 dólares al mes según la fuente | R, con conflicto | Sin plan gratuito permanente según algunas fuentes |
| Mitti (antes SafetyCulture) | Plan gratuito con 10 miembros según Capterra, y con 5 plantillas activas según Hackceleration. Planes de pago desde 29 dólares australianos | R, con conflicto | Cambió de nombre en agosto de 2026 |
| OpskrOn (propuesta del plan) | Base de 39 a 79 € por tenant, más por sede y por trabajador activo. Suelo de 49 € | S (plan, sin respaldo de clientes) | Hipótesis a validar en pilotos |

Los datos de la tabla confirman lo que ya decía el repositorio: el fichaje genérico está cubierto a precio bajo, y los planes gratuitos abundan en microempresa. Los conflictos entre fuentes son importantes en Factorial, Clockify, Jibble, Jobber y Mitti, y antes de fijar un precio hay que leer cada página oficial.

### 1.2 Modelo por usuario, por empleado o por sede

La búsqueda sobre software de recursos humanos encontró que el término «por usuario» y el término «por empleado» no significan lo mismo. En el modelo por usuario se cuentan las cuentas, que pueden incluir solo a directivos y administradores. En el modelo por empleado se cuentan todas las personas activas en el mes. Un agregador de 310 herramientas dice que el 67 % de las de recursos humanos cobra por puesto, frente al 5 % de las de marketing (R). Esa cifra cuenta herramientas y no gasto, y el propio agregador define «por puesto» de forma tan amplia que su porcentaje no sirve como dato de mercado. Un informe de Capterra de diciembre de 2025 sitúa el presupuesto medio en 17 dólares por empleado y mes (R), y otro de G2 entre 15 y 22 (R). Son cifras de suites completas, no de un módulo de presencia.

Para OpskrOn el punto relevante es que el cliente compara por empleado. Un comprador de una pyme de limpieza que mire Sesame verá un precio por persona, y si OpskrOn cobra por sede y por base, el comprador no puede comparar sin hacer cuentas. Esto no obliga a cambiar el modelo, pero sí a publicar una equivalencia por empleado en la página de precios, como se hace en el ejemplo de la sección 1.4.

### 1.3 Planes gratuitos y conversión

La búsqueda sobre conversión de plan gratuito a pago dio cifras muy dispersas. ChartMogul sitúa la mediana en un 8 %, y en productos de autoservicio considera bueno el 3 a 5 % (R, leído en un resumen de búsqueda, no en el informe completo). Lenny Rachitsky, citado por Userpilot, sitúa el autoservicio entre el 6 y el 8 % (R). First Page Sage da un 3,7 % de media (R), y ProductLed un 9 % (R). Una cifra citada por Userpilot del informe 2026 de Kyle Poyar dice que el plan gratuito genera unas 90 altas por cada 1.000 visitas, frente a 45 de las pruebas gratuitas (R). Como el resultado depende del volumen de altas, un plan gratuito con poca conversión puede pagar si atrae mucho tráfico, aunque las cifras no bastan para decidirlo.

En OpskrOn el plan gratuito tiene un coste que los comparables no tienen: cada evento de presencia y cada aviso por SMS cuesta dinero (plan, sección 6, S), y el libro de evidencia se conserva durante cuatro años. Un plan gratuito permanente en L1 sería, además, el que más evidencia exige sin cobrar nada. El plan ya prevé una prueba de 30 días en hasta tres sedes, que es el equivalente que los comparables llaman trial. Esa diferencia importa para medir conversión: una prueba con tope de tiempo y de sedes produce una señal que se puede comparar con las cifras de arriba, y un plan gratuito permanente no.

### 1.4 Ejemplo aritmético con los supuestos del plan

Se toma una empresa de limpieza con 20 trabajadores activos y 2 sedes, usando solo la línea de presencia y los supuestos del plan (S). Los precios de Sesame son V del repositorio. El cálculo no es una previsión ni un precio.

| Concepto | Tramo bajo | Tramo alto | Marca |
|---|---|---|---|
| Base de plataforma | 49 € | 79 € | S (plan) |
| 2 sedes Esencial | 8 € (4 € por sede) | 12 € (6 € por sede) | S (plan) |
| 20 trabajadores activos | 30 € (1,50 €) | 50 € (2,50 €) | S (plan) |
| Total al mes | 87 € | 141 € | S |
| Por trabajador y mes | 4,35 € | 7,05 € | S |
| Sesame HR para 20 empleados | 105 € | 180 € | V (marca heredada) |

La comparación con Sesame no es de igual a igual, porque Sesame incluye ausencias, nómina y otros módulos, y OpskrOn solo presencia. Sirve para ver que el precio de la línea de presencia cae en el mismo tramo que las suites. Si la diferencia de valor es la evidencia, el argumento de precio debe apoyarse en ella y no en que sea más barato.

## 2. Hardware como servicio, alquiler y reventa en B2B

### 2.1 Economía y riesgo del modelo

El repositorio ya concluyó en `K_modelos_de_propiedad.md` que el alquiler inmoviliza caja, exige permanencia y recogida, y convierte a OpskrOn en responsable de residuos si pone su marca (marca heredada V en la sección 3.5 de K, que leyó los textos oficiales de la directiva y del real decreto). El plan calcula que una caja de 250 euros con una cuota de 25 euros al mes se recupera en unos 18 meses (S). La búsqueda confirma el marco general: el proveedor conserva la propiedad, cobra una cuota que cubre el equipo, el software y el reemplazo, y asume el riesgo de flota, es decir, el mantenimiento y el coste logístico de cada fallo (R, Zuora e IoT Business News). Un análisis de IoT Analytics sobre el «equipo como servicio» en 2024 sitúa la adopción de esta fórmula para equipo físico por debajo del 1 % (R, a través de un documento del propio analista, no releído). Las fuentes que mejor describen el modelo son de proveedores con interés comercial, de modo que el dato de adopción es el único que conviene tomar como orientación.

La búsqueda no encontró cifras de valor residual, tasas de devolución ni coste de reacondicionado para lectores o placas NFC. Ese dato sigue siendo NV, y sin él no se puede calcular si el alquiler se amortiza. El riesgo que el propio repositorio ya señala, el equipo no devuelto con datos dentro, sigue vigente.

### 2.2 Garantía y RMA: quién responde

La pregunta de quién asume la garantía y la devolución por avería tiene una respuesta común en los fabricantes leídos en búsqueda (R, páginas de garantía de Cisco, HID, Honeywell, ScanSource y HMS). Un año de garantía con sustitución anticipada es frecuente. El fabricante envía la pieza nueva antes de recibir la averiada, que hay que devolver en un plazo de diez días naturales en el caso de Cisco. En HID las peticiones de RMA pasan por el revendedor cuando el comprador compró a través de él, y no se emite RMA si la garantía ha vencido. Honeywell limita la garantía al primer usuario final y la declara intransferible, lo que significa que un revendedor que vende un lector no transmite la garantía a su cliente. ScanSource puede sustituir en origen las unidades defectuosas al llegar, y HMS exige una orden de compra antes de emitir una sustitución anticipada (R).

Para OpskrOn el consejo es separar tres cosas. La garantía del fabricante se conserva en la cadena de compra del distribuidor, y OpskrOn no puede prometer más de lo que el fabricante da. La garantía contractual de OpskrOn al cliente (K, sección 3.3) debe ser igual o menor que la del fabricante, como ya dice el repositorio. Y la sustitución en campo, que es lo que el cliente de limpieza necesita, depende de que haya stock de reserva, que el plan contempla con una pieza de repuesto por lote (K, sección 3.6). La búsqueda no encontró plazos de sustitución en campo para lectores NFC concretos, de modo que ese punto es NV.

### 2.3 Tabla de decisión para el hardware

| Modelo | Quién asume garantía y RMA | Riesgo principal | Estado en el repositorio | Lectura de la búsqueda |
|---|---|---|---|---|
| Venta de placas y tarjetas | Fabricante, vía distribuidor. OpskrOn con garantía contractual igual o menor | Expectativa del cliente sobre la dependencia del servicio | Recomendado (K) | Coherente con la garantía intransferible |
| Préstamo en piloto con acta | OpskrOn, con sustitución limitada | Piloto que se eterniza | Recomendado (K) | Sin dato externo |
| Alquiler con custodia | OpskrOn como propietaria | Equipo no devuelto y caja que tarda en recuperarse | Solo nivel Crítico, con permanencia | Adopción marginal en IoT (R) |
| Leasing con tercero | Financiera y OpskrOn con contratos distintos | Dos contratos que no coinciden | Fuera del arranque (K) | Sin dato externo |
| Marca propia | OpskrOn como fabricante | Obligaciones de fabricante, residuos y ciberresiliencia | Descartada en el arranque | Sin dato externo |

## 3. Canales de venta

### 3.1 Gestorías y asesorías

Los programas de socios de software de nómina tienen una estructura común: comisión recurrente sobre la suscripción de cada cliente referido, con una tasa que sube tras certificarse. Un ejemplo leído en búsqueda paga el 5 % recurrente y el 10 % tras certificación (R, Method). Gusto se reserva el derecho a cambiar o terminar el programa en cualquier momento (R, condiciones de Gusto). Factorial tiene programas separados de afiliados, de asesorías y de distribuidores, pero la búsqueda no encontró sus tasas de comisión ni su duración, y su página de afiliados solo dice que la comisión se paga después (R, la página no se pudo leer directamente). El repositorio ya recoge que Factorial, Holded y a3 tienen estos programas (R, E_ecosistema, fichas S01 a S04).

La gestoría tiene dos papeles distintos para OpskrOn. Primero, es quien recibe el paquete de exportación para la nómina del cliente, y el repositorio dice que la integración con la gestoría decide en el mercado español (R, `apps_gratuitas_de_fichaje.md`). Segundo, es un posible prescriptor. El plan prevé venta directa los primeros seis meses y gestorías después. El consejo es mantener ese orden, y no abrir un programa de comisiones antes de tener una tasa de conversión medida con clientes propios, porque sin ella no se sabe qué comisión se puede pagar.

### 3.2 Integradores y distribuidores de hardware

El repositorio contiene peticiones de presupuesto a fabricantes y distribuidores de etiquetas y lectores, con ShopNFC, Identiv, ACS, Wacom y Seritag como borradores de correo, y pendientes Beontag y Confidex (marca heredada de `ESTADO_Y_PENDIENTES.md`, sin envío confirmado). El distribuidor de hardware es también un canal de venta, porque puede revender la solución con la placa. La búsqueda no encontró condiciones de canal de distribuidores de placas NFC, de modo que ese punto es NV. El integrador de seguridad que el plan menciona como segundo canal tampoco tiene datos verificados en esta búsqueda.

### 3.3 Marketplaces de otras plataformas

El modelo de marketplace más documentado es el de Salesforce, que cobra una comisión sobre los ingresos de la aplicación que se vende en su tienda. La documentación de desarrollo indica un 15 % de reparto de ingresos en el pago con tarjeta, más una comisión de 0,30 dólares por transacción en esa pasarela (R, documentación de AppExchange Checkout). El paquete de inicio para socios técnicos menciona una tasa de revisión de seguridad de 999 dólares por intento para aplicaciones de pago (R, documento que puede estar desactualizado). No se encontraron tarifas actuales de Sage, a3 o Factorial para un marketplace de aplicaciones de terceros. Esas tarifas son NV.

### 3.4 Kit Digital y programas similares

El repositorio recogía en el estudio de canales que las dos últimas convocatorias de Kit Digital cerraron a finales de octubre de 2025, sin fecha de la siguiente, y que el control horario no figuraba en el catálogo hallado (R, `E_ecosistema_canales_integraciones.md`, ficha S06). La búsqueda de hoy confirma lo que se puede confirmar sin las fuentes oficiales.

| Asunto | Lo que dice la búsqueda | Marca |
|---|---|---|
| Convocatoria de 2026 | En una búsqueda restringida a boe.es del 29-11-2026 no aparece ninguna convocatoria de adhesión de agentes ni de ayudas de 2026. La Orden TDF/39/2026 actualiza las bases, pero no es una convocatoria (BOE-A-2026-2070) | V para la orden; búsqueda no exhaustiva |
| Balance del programa | Más de 860.000 ayudas a pymes y autónomos, según el Gobierno en noviembre de 2025. Un artículo de mayo de 2026 cifra las ayudas concedidas en el 127 % de la meta (R) | R |
| Control | El Tribunal de Cuentas aprobó un informe de fiscalización el 26 de febrero de 2026. En julio de 2026 se publicó una resolución en el BOE para reforzar el control de agentes digitalizadores y de sus vinculados (R) | R |
| Requisitos del agente | Facturación acumulada de al menos 100.000 euros en los dos años anteriores, o 50.000 euros en el año anterior, en proyectos similares, y estar al corriente con Hacienda y con la Seguridad Social (artículo 10 de la Orden ETD/1498/2021) | V (BOE, 29-11-2026) |
| Funcionamiento | El agente acuerda con la pyme la implantación de servicios del catálogo, la implanta en un máximo de tres meses desde el acuerdo, y el bono no comprometido pierde su validez a los seis meses de la notificación. El agente puede financiarse con préstamo ICO hasta el 100 % y amortizarlo al cobrar la ayuda (R) | R |
| Comisión del agente | No se encontró la cifra. El agente cobra por el bono, y la comisión que se pacta con la pyme no está en las fuentes leídas | NV |
| Categoría de control horario | No figura entre las diez categorías del Anexo IV de las bases (BOE-A-2021-21873). El catálogo vivo no se pudo leer (pendiente) | V para las bases; pendiente para el catálogo |

Lectura oficial del 29-11-2026 (sección 11): las bases leídas en el BOE confirman el requisito de facturación del agente, confirman que las diez categorías del Anexo IV no incluyen el control de presencia, y no muestran ninguna convocatoria de 2026 en una búsqueda restringida a boe.es. Mi lectura es que Kit Digital no puede contar como canal ni como financiación en el plan actual. No hay convocatoria abierta confirmada, las bases no contemplan la categoría de control de presencia, y el agente adherido tendría que financiar la implantación con deuda. Si OpskrOn quisiera ofrecerse como solución o como agente, el primer paso es confirmar en la sede de Red.es si la categoría existe y si hay plazo de adhesión, y no suponerlo. Si la categoría de gestión de procesos de las bases encajara con la solución, sería la candidata a revisar, como hipótesis que el catálogo vivo debe confirmar (NV). Hasta entonces la fuente que más pesa es una pregunta, y no un ingreso previsto.

## 4. Trayectoria de comparables

La tabla resume la financiación y el nicho inicial de los comparables que pidió el propietario. El nicho inicial de cada uno no se pudo verificar en esta búsqueda, y la columna correspondiente va marcada como NV.

| Proveedor | Financiación leída | Fecha y fuente | Nicho inicial | Canal | Marca |
|---|---|---|---|---|---|
| Factorial | Serie D de 150 millones de dólares liderada por General Catalyst, con valoración de 2.500 millones. Totales discrepantes: 420 millones en 9 rondas según CB Insights, y 299,9 millones según Clay a marzo de 2025 | Junio de 2026, tech.eu y otros | NV | Programas de afiliados, asesorías y distribuidores | R, con conflicto en totales |
| Personio | Serie E de 270 millones en 2021 con valoración de 6.300 millones. Total de 725 millones en 8 rondas según CB Insights. Una valoración de 8.500 millones de Clay es una estimación de tercero | TechCrunch, 2021, y CB Insights | NV | NV | R |
| Sesame HR | Serie A de 10 millones en 2022 liderada por PSG. Ronda de 23 millones en mayo de 2024 liderada por GP Bullhound. Hasta 50 millones de BBVA Spark en octubre de 2025, con modelo de financiación sin capital según un medio y como deuda según CB Insights | BusinessWire, FinSMEs, BBVA | Pymes a partir de 15 empleados (V, O_panorama) | NV | R |
| Woffu | Préstamo convertible de 300.000 euros y segunda ronda de 125.000 euros, sin fecha clara. Adquirida por Visma según varias fuentes, con fechas discrepantes entre 2022 y finales de 2025 | El Referente, Gómez-Acebo y Pombo, tech.eu | Microempresas y pymes con fichaje y ausencias (R) | Visma, como parte de su suite | R, con conflicto en la fecha |
| MaintainX | Serie C de 50 millones en diciembre de 2023 con valoración de 1.000 millones, liderada por Bain Capital Ventures. Ronda de 150 millones en julio de 2025 con valoración de 2.500 millones | BusinessWire y Bloomberg | Mantenimiento y trabajo de primera línea en industria (R) | NV | R |
| SafetyCulture, ahora Mitti | Sin datos de financiación. Cambio de nombre en agosto de 2026 con foco en IA y en seguros | ITBrief y Coverager | Inspecciones y auditorías de seguridad (R) | NV | NV en financiación |

Lo que se puede leer en la tabla es un patrón de financiación sin una ruta única. Factorial y Personio levantaron rondas grandes con valoraciones altas. Sesame combinó rondas pequeñas con financiación de deuda. Woffu creció con rondas de centenares de miles de euros y acabó en una suite. MaintainX pasó del nicho de mantenimiento a una valoración alta sin abandonar el de los trabajos de campo. La lección que el repositorio puede tomar es la de las rondas pequeñas y la deuda, porque el plan no supone ninguna ronda y su modelo no depende de una valoración grande. Esa conclusión es consejo y no un dato de mercado.

## 5. Estrategias frente a competidores con plan gratuito

Los comparables con plan gratuito lo usan como captación en microempresa. Shiftbase lo limita a 15 empleados, Connecteam a 10 usuarios, y Clockify a 5 usuarios según una comparativa de 2026 (R, con conflicto). Mitti ofrece un plan gratuito cuyos límites difieren entre fuentes (R). MaintainX tiene un plan Basic gratuito (V, O_panorama). Una prueba de ese tipo en OpskrOn no compite con esos planes, porque el cliente de microempresa no necesita evidencia verificable y el repositorio no tiene forma de ofrecer evidencia gratis sin coste.

Hay tres estrategias posibles frente a estos planes, y la búsqueda no encuentra un caso que demuestre cuál funciona. La primera es no competir en gratis y cobrar desde el primer día con prueba limitada, que es la del plan. La segunda es usar el plan gratuito de un competidor como puerta de entrada, importando sus datos de plantilla y de fichajes, como sugiere el estudio de presencia del repositorio (R, `A_presencia_jornada_turnos.md`). La tercera es ofrecer un nivel gratuito muy acotado solo para verificar la placa en una sede, que es un coste de prueba y no una captación. Mi consejo es combinar las dos primeras: prueba con tope de tiempo y sedes, e importación desde Excel y desde las suites para bajar la barrera de entrada. La tercera se parece a la prueba de protocolo del hardware (H0 en `VISION_HARDWARE.md`), y no hace falta publicarla.

## 6. Métricas de referencia para SaaS B2B de pymes

| Métrica | Valor de referencia | Fuente | Marca |
|---|---|---|---|
| Churn bruto anual en pymes de 1 a 50 empleados | Mediana de 11 a 13 %. Cuartil superior de 7 a 8 % | Resumen de ChartMogul 2025 en un agregador | R, sin verificar en el original |
| Churn en mediana empresa | 6 a 8 % | Mismo resumen | R |
| Churn en empresa grande | 4 a 6 % | Mismo resumen | R |
| Periodo de recuperación del CAC en B2B | Mediana de 16 meses (rango intercuartil de 10 a 24), con 198 empresas en 2025 | Benchmarkit 2026, en un resumen de Digital Applied | R |
| Periodo de recuperación con ticket anual menor de 5.000 dólares | Mediana de 11 meses | Mismo resumen | R |
| CAC en pymes con ticket de 1.000 a 10.000 dólares | De 1.100 a 1.400 dólares, con recuperación de 9 a 15 meses | Resumen atribuido a OpenView 2025 (n=519), no confirmado | R, no confirmado |
| Conversión de plan gratuito a pago | Entre el 3 y el 8 % según la fuente, con dispersión alta | ChartMogul, Lenny Rachitsky, First Page Sage, ProductLed (todos R) | R |
| Churn de OpskrOn en pymes de limpieza | No existe dato | El plan lo marca como el mayor riesgo | NV |

Con las cifras anteriores se puede hacer un ejercicio de sensibilidad. Tomo el ejemplo de la sección 1.4, con un ingreso de 87 euros al mes, o 1.044 euros al año, y un margen bruto del 93 % (S, plan). El CAC medio de 1.250 euros, que es el punto medio del rango de OpenView (R), se recupera en unos 15 meses con margen bruto. Eso queda dentro de la mediana de Benchmarkit. Si el churn anual fuera del 11 %, la vida media sería de unos 9 años y el valor de vida bruto de unos 8.800 euros, es decir, unas 7 veces el CAC. Si el churn fuera del 20 %, la vida media bajaría a 5 años y el valor de vida a unos 4.850 euros, unas 3,9 veces el CAC. Con un churn del 30 %, la relación bajaría a 2,6 veces. Esa diferencia muestra por qué el repositorio dice que la tasa de bajas es el mayor riesgo. El cálculo es aritmética con supuestos, no una previsión (S).

## 7. Cómo validar demanda antes de construir más

El repositorio ya tiene una definición de piloto con criterio de éxito propuesto: dos de tres pilotos con más del 80 % de adopción semanal y al menos uno dispuesto a pagar (S, plan). Antes de un piloto, la búsqueda sugiere un método de entrevistas. Las fuentes leídas son guías secundarias del método que describe Rob Fitzpatrick en *The Mom Test*, porque el libro no se pudo leer (R). Las recomendaciones que aparecen de forma consistente son estas. Preguntar por el pasado y por lo que ya ocurre, no por lo que la persona haría. Preguntar cómo resuelve hoy el problema y cuánto le cuesta. Evitar la pregunta «¿pagaría X?», porque la gente sobreestima su disposición a pagar. Hacer entre 10 y 20 entrevistas, con 5 a 10 preguntas cada una (R, guías de búsqueda).

El guion propuesto para empresas de servicios de campo, con su propia lectura, es este:

1. **Contexto de la empresa.** ¿Cuántos centros, cuántas personas en campo y cuántas personas en oficina? ¿Quién lleva el registro de jornada hoy y con qué herramienta? Este bloque sirve para saber si la empresa cabe en el tramo de clientes del plan.
2. **Último caso de prueba.** Cuéntame la última vez que alguien del cliente o de la inspección pidió demostrar que un trabajador estuvo en un centro en una hora concreta. ¿Qué pasó y cuánto tiempo tardasteis? Una respuesta con hechos y fechas es señal. Una respuesta hipotética es ruido.
3. **Gasto actual.** ¿Cuánto paga hoy por el fichaje, por la gestoría y por el papel o las hojas de cálculo que usa para justificar la presencia? ¿Quién lo paga y desde qué presupuesto? Si no hay gasto, no hay demanda pagada.
4. **Soluciones intentadas.** ¿Qué ha probado antes para tener evidencia y qué abandonó? ¿Por qué lo dejó? Un intento abandonado indica el umbral de dolor.
5. **Evidencia que pediría.** Si hubiera que entregar una prueba a un cliente o a un inspector, ¿qué necesitaría ver, en qué formato y quién la revisaría? Esta pregunta separa la presencia por placa de la presencia por QR, y revela si el cliente pide verificación independiente.
6. **Compromiso.** ¿Puede enseñarme un registro real con datos anonimizados, sin nombres de personas ni datos de trabajadores? ¿Puede presentarme a quien compra la herramienta o a la gestoría? El compromiso concreto vale más que la intención.

Hay tres límites que aplican a estas entrevistas. Las preguntas no deben pedir datos personales de trabajadores, porque el propietario fijó que no se usen datos reales de personas hasta que el sistema esté construido y probado. Las notas de la entrevista no deben identificar a ninguna persona, y la grabación exige consentimiento expreso. Y el resultado debe escribirse en una nota del repositorio con las marcas de confianza, para que no se mezcle con lo que el equipo quería oír.

## 8. Opciones y mi recomendación (consejo)

Esta sección es consejo del investigador y no una regla del proyecto. Lo que está escrito como regla en `REGLAS_Y_CONSEJOS.md` se mantiene aparte.

**Opción A. Precio por base, sede y trabajador activo, con equivalente por empleado publicado.** Es el modelo del plan. Tiene la ventaja de que se parece a la estructura de costes del producto, y la desventaja de que el comprador no lo compara a primera vista con los precios por empleado de Sesame o Factorial. Esta opción es la que mejor encaja con el deseo del propietario de que el cliente elija entre una base y módulos, porque cada módulo tiene su propio precio. Si se elige, hay que publicar la tabla de la sección 1.4 para que el cliente compare.

**Opción B. Precio plano por tramo de empleados, como Connecteam.** Es fácil de entender y de comparar, pero el repositorio tiene una razón para no adoptarlo: el precio debe reflejar el número de personas que generan evidencia, y un tramo plano castiga a la empresa grande o regala a la pequeña. Además, un tramo plano no permite cobrar el nivel de garantía, que es un multiplicador del plan.

**Opción C. Solo por sede.** Simplifica el precio para la pyme, pero deja fuera el coste real de las personas que fichan. No la recomiendo como precio único.

**Mi recomendación es la opción A, con tres ajustes.** Primero, publicar la equivalencia por empleado en la página de precios, con el ejemplo de la sección 1.4 o uno equivalente, para que el comprador compare sin tener que hacer cuentas. Segundo, mantener la base y los módulos como el propietario pidió, con cada módulo con su precio visible y sin paquetes cerrados en el arranque, y como máximo seis referencias de línea según el plan. Tercero, decidir antes del lanzamiento si el plan de presencia tiene tope de trabajadores activos por sede, para que una empresa con mucha rotación no pague por quien ya se fue, que es la preocupación que el plan recoge.

**Sobre el plan gratuito.** Recomiendo no tener plan gratuito permanente en L1. La prueba de 30 días en hasta tres sedes es suficiente para que el comprador verifique la placa y el móvil, y las cifras de conversión de la sección 1.3 indican que la mayoría de quienes usan un plan gratuito no paga nunca. La importación desde Excel y desde las suites es mejor palanca de entrada que un plan gratuito, porque baja la barrera sin coste recurrente.

**Sobre el hardware.** Recomiendo vender placas y tarjetas con la garantía del fabricante en la cadena de distribuidor, y no alquilar en el arranque. El alquiler con custodia queda para el nivel Crítico, como dice K. La garantía contractual de OpskrOn no debe superar la del fabricante. Antes de prometer una sustitución en campo, hay que leer las condiciones escritas del lector concreto, porque la garantía de los fabricantes suele ser intransferible.

**Sobre canales.** Recomiendo empezar con venta directa, como dice el plan, y preparar después un programa de gestorías con comisión recurrente. La tasa de comisión no debe fijarse hasta tener conversión medida, porque sin ella no se sabe qué margen queda. Un ejemplo leído (R) sitúa la comisión en el 5 %, y no conviene copiarla sin cálculo. Recomiendo no contar con Kit Digital en el plan comercial hasta que la sede de Red.es confirme una convocatoria de adhesión. Las bases no tienen categoría de control de presencia, y una empresa sin historial de facturación no cumple el requisito de 100.000 euros del agente (V, artículo 10 de la Orden ETD/1498/2021).

**Sobre métricas.** Recomiendo fijar desde el inicio un objetivo de periodo de recuperación del CAC inferior a 16 meses, que es la mediana de referencia (R), y medir el churn por segmento de tamaño, porque las cifras de churn son muy distintas entre pymes y empresas grandes (R). Sin churn medido, el modelo de la sección 6 no puede validarse.

**Sobre la validación.** Recomiendo hacer entre 10 y 20 entrevistas con el guion de la sección 7 antes de construir más allá de la línea de presencia. Si menos de la mitad de las empresas entrevistadas aporta un caso de prueba real en la pregunta 2, la señal de demanda es débil y conviene replantear el segmento antes de seguir.

**Decisión, esfuerzo y dudas.**

* Decisión sobre la estrategia de precio y canal: adaptar. Se adaptan la estructura de precios del plan y el modelo de canal de programas de socios que ya usan Factorial, Holded y Method. No se construye un modelo de precios desde cero, pero el precio final depende de la validación de demanda.
* Esfuerzo que evita, NV: en torno a dos o tres semanas de investigación de canales y de precios que el equipo no tendría que repetir, y que las entrevistas de la sección 7 cubren en un mes con 10 a 20 empresas. Es una estimación sin verificar.
* Dudas que quedan: la comisión real de los programas de Factorial y de a3, la convocatoria de Kit Digital de 2026, la fecha exacta de la compra de Woffu, la financiación de SafetyCulture, la tasa de sustitución en campo de los lectores NFC, el valor residual del hardware y el churn de empresas de limpieza en España.

## 9. Lo que queda por leer

Lo siguiente no se pudo leer desde esta sesión. Queda pendiente para el 30-11-2026, cuando se recuperan los créditos de Firecrawl a las 06:44 UTC, o cuando el propietario confirme que los dominios se permiten en la red de la sesión.

| Fuente | Qué falta | Motivo | Estado |
|---|---|---|---|
| `www.acelerapyme.gob.es`, `red.es`, `sede.red.gob.es`, `kitdigital.red.es` | Convocatorias 2026, requisitos del agente, comisión, catálogo y control horario | Dominio no resuelto en la sesión | Pendiente de lectura el 30-11-2026 |
| `www.boe.es` | Texto de la resolución de julio de 2026, de la orden TDF 39/2026 y del BOE de febrero de 2026 | Dominio no resuelto | Pendiente de lectura el 30-11-2026 |
| `factorial.es`, `factorialhr.com` | Precios oficiales, comisiones de afiliados y asesorías, condiciones de socios | Dominio no resuelto | Pendiente |
| `www.maintainx.com` y webs de Sesame, Personio, Connecteam, Clockify, Jibble, Buddy Punch, Mitti y Jobber | Precios y planes gratuitos oficiales | Dominios no resueltos o solo resultados de búsqueda | Pendiente |
| Informes originales de ChartMogul, Benchmarkit, OpenView y High Alpha | Cifras de churn y CAC de pymes en el documento original | Solo resúmenes de agregadores | Pendiente |
| Libro *The Mom Test* de Rob Fitzpatrick | Texto completo del método | Solo guías secundarias | Pendiente |
| IoT Analytics, informe sobre el equipo como servicio de 2024 | Cifra de adopción en contexto | Solo el resumen de búsqueda | Pendiente |
| Condiciones de canal de Sage, a3 y Holded | Tasas de comisión y requisitos de certificación | No encontradas | Pendiente |
| Condiciones de canal de distribuidores de placas NFC (ShopNFC, Identiv, ACS, Seritag) | Margen, garantía y RMA | Peticiones de presupuesto en borrador en el repositorio, sin envío confirmado | Pendiente |
| Personio y Woffu, fechas y cifras de adquisición y de rondas | Confirmar la fecha de compra de Woffu por Visma | Fuentes con fechas contradictorias | Pendiente |
| Mercados sin investigar del plan (Colombia, México, Argentina, Portugal) | Comparativa de precios y de canal | Fuera del alcance de esta búsqueda | Pendiente |

## 10. Reservas para futuras actualizaciones

Estas fuentes son útiles y no se usan todavía en el plan. Ninguna es código, así que no aplica registrar licencia de software. Cada una lleva su marca.

| Recurso | Enlace | Para qué sirve | Marca |
|---|---|---|---|
| Programa de socios de Factorial, afiliados | https://factorialhr.com/partners-affiliates | Modelo de canal de afiliados | R |
| Programa de distribuidores de Factorial | https://factorialhr.com/partners-distributors | Modelo de distribuidores | R |
| Programa de socios de Method (5 % recurrente y 10 % certificado) | https://www.method.me/partners2014/ | Referencia de comisión recurrente | R |
| Condiciones de canal de Gusto | https://gusto.com/legal/terms/channelterms | Cláusula de cambio unilateral del programa | R |
| Documentación de AppExchange Checkout | https://developer.salesforce.com/docs/atlas.en-us.248.0.packagingGuide.meta/packagingGuide/appexchange_checkout_rev_share.htm | Reparto de ingresos de marketplace (15 %) | R |
| Módulo de Trailhead sobre estrategia de precios para socios | https://trailhead.salesforce.com/content/learn/modules/appexchange-pricing-strategy-for-partners/know-your-contractual-model | Modelos contractuales de marketplace | R |
| Resumen de Benchmarkit 2026 | https://www.digitalapplied.com/blog/saas-marketing-statistics-2026-data-points-trends | Mediana de CAC y periodo de recuperación | R |
| Informe 2025 de benchmarks SaaS de Kyle Poyar | https://www.growthunhinged.com/p/2025-saas-benchmarks-report | Benchmarks de crecimiento y precios | R |
| Informe de conversión de ChartMogul | https://chartmogul.com/reports/saas-conversion-report/ | Conversión de plan gratuito | R |
| Resumen de High Alpha 2025 | https://www.highalpha.com/blog/webinar-recap-unpacking-the-saas-benchmarks-report-2025 | Benchmarks por tamaño de cliente | R |
| Guía de modelos de negocio IoT de Zuora | https://www.zuora.com/guides/iot-business-models/ | Modelo de equipo como servicio | R, de proveedor |
| Informe de IoT Analytics sobre equipo como servicio 2024 | https://iot-analytics.com/wp-content/uploads/2024/03/INSIGHTS-RELEASE-Equipment-as-a-Service-2024-Promises-vs.-reality-in-the-machine-outcome-economy-vff.pdf | Adopción del modelo | R |
| Garantía de Honeywell, productos de productividad | https://automation.honeywell.com/us/en/support/productivity-solutions/warranties | Garantía intransferible al revendedor | R |
| Garantía y RMA de HID | https://support.hidglobal.com/node/31 | RMA por revendedor y ventana de devolución de 30 días | R |
| Garantía y DOA de ScanSource | https://www.scansource.com/services/customer-service/manufacturer-warranty-and-doa | Sustitución en origen de unidades defectuosas | R |
| Presentación de Kit Digital del Gobierno de noviembre de 2025 | https://www.lamoncloa.gob.es/serviciosdeprensa/notasprensa/transformacion-digital-y-funcion-publica/Paginas/2025/171125-lopez-kit-digital.aspx | Balance del programa | R |
| Análisis de Law&Trends sobre la orden TDF 39/2026 | https://www.lawandtrends.com/noticias/derecho-de-las-tics/la-orden-tdf-39-2026-abre-la-puerta-a-nuevas-ayudas-del-kit-digital-1.html | Diferencia entre bases y convocatoria | R |
| Resumen de Sesame en BBVA Spark | https://www.bbva.com/en/innovation/sesame-signs-a-e50-million-agreement-with-bbva-spark-to-accelerate-its-growth/ | Financiación de deuda de Sesame | R |
| Ronda de Factorial de junio de 2026 | https://tech.eu/2026/06/03/factorial-raises-150m-series-d-at-25b-valuation-to-expand-across-europe/ | Serie D | R |
| Ronda de Personio de 2021 | https://techcrunch.com/2021/10/11/personio-an-hr-platform-for-smes-raises-270m-on-a-6-3b-valuation-expands-into-workflow-automation | Serie E | R |
| Ronda de MaintainX de julio de 2025 | https://www.bloomberg.com/news/articles/2025-07-09/maintainx-funding-values-manufacturing-startup-at-2-5-billion | Valoración de 2.500 millones | R |
| Cambio de nombre de SafetyCulture a Mitti | https://itbrief.com.au/story/safetyculture-rebrands-as-mitti-in-frontline-software-push | Contexto del cambio de nombre | R |
| Precios de Connecteam en Capterra | https://www.capterra.com/p/153140/Connecteam/pricing/ | Precio plano y plan gratuito | R, con conflicto |
| Precios de Buddy Punch en Capterra | https://www.capterra.com/p/134003/Buddy-Punch/pricing/ | Precio por usuario sin plan gratuito | R |

## 11. Lectura oficial del 29-11-2026: Kit Digital y ayudas

Esta sección se leyó hoy, 29 de noviembre de 2026, en el BOE, con curl desde la sesión y con búsquedas web restringidas a boe.es. Las bases de Kit Digital, su modificación y los extractos de convocatoria son textos oficiales. La sede de Red.es no fue accesible: red.es responde con un desafío anti-bot, y kitdigital.red.es y sede.red.gob.es devuelven 403 del proxy, que no se intentó sortear. Los datos de NEOTEC y de los préstamos de ENISA se leyeron en `Q_empresa_y_operaciones.md`, sección 12, y aquí solo se mencionan cuando afectan al plan. Nada se registró, no se suscribió ningún servicio y no se rellenó ningún formulario.

| Punto | Qué decía la nota | Qué dice la fuente | URL | Marca |
|---|---|---|---|---|
| Base reguladora de Kit Digital | Orden de bases (R) | Orden ETD/1498/2021. Segmentos por número de empleados: I, de 10 a menos de 50; II, de 3 a menos de 10; III, de 0 a menos de 3. Bono digital de 12.000, 6.000 y 2.000 euros (artículos 7.2 y 18.2) | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2021-21873 | V |
| Modificación de las bases (Orden TDF/39/2026) | Actualiza las bases, no es convocatoria (R) | Publicada el 28/01/2026. Modifica los artículos 4, 6 y 28. El artículo 4 aplica las bases a las ayudas que se convoquen hasta agotar los fondos. Red.es reinvierte el remanente no ejecutado en el programa, en la inversión 3 del componente 13, cuyo presupuesto de ayudas figura en 3.067 millones de euros | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-2070 | V |
| Convocatoria de adhesión de agentes en 2026 | No encontrada (R) | Una búsqueda web restringida a boe.es, hecha el 29-11-2026, no muestra convocatoria de adhesión ni de ayudas de 2026. La búsqueda no es exhaustiva, la consulta directa al buscador del BOE no devolvió resultados y la sede de Red.es no se pudo leer | Búsqueda restringida a boe.es (sin URL única) | NV para la ausencia |
| Última convocatoria de ayudas que se puede verificar | Los ciclos III y IV cerraron el 31-10-2025 (R) | Extracto de la resolución de 29/11/2024 para los segmentos IV (de 50 a menos de 100 empleados) y V (de 100 a menos de 250). Plazo de solicitudes del 12/12/2024 a las 11 horas al 30/06/2025 a las 11 horas. El cierre de octubre de 2025 no consta | https://www.boe.es/diario_boe/txt.php?id=BOE-B-2024-45269 | V para el extracto; R para el cierre de 2025 |
| Segmento de 10 a 49 empleados | No se confirmó | Es el Segmento I de las bases. Su última convocatoria verificada es la de 2022: plazo del 15/03/2022 a las 11 horas al 15/09/2022 a las 11 horas, publicada en el BOE núm. 49 del 26/02/2022. No aparece convocatoria de 2026 para este segmento | https://www.boe.es/diario_boe/txt.php?id=BOE-B-2022-6065 | V para 2022; NV para 2026 |
| Control de presencia o registro de jornada en el catálogo | No figura en el catálogo hallado (R) | Las bases establecen diez categorías en el Anexo IV: sitio web, comercio electrónico, redes sociales, gestión de clientes, Business Intelligence, gestión de procesos, factura electrónica, oficina virtual, comunicaciones seguras y ciberseguridad. Ninguna es control de presencia. El catálogo vivo no se pudo abrir | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2021-21873 | V para las bases; pendiente para el catálogo |
| Requisitos del agente adherido | Facturación de 100.000 euros en dos años (R, por verificar) | Facturación acumulada de al menos 100.000 euros en los dos años anteriores a la solicitud, o 50.000 euros en el año anterior, en proyectos similares. Para autónomos sin trabajadores, 70.000 y 35.000 euros. Estar al corriente con Hacienda y con la Seguridad Social. Red.es controla a los agentes (artículo 10) | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2021-21873 | V |
| Exclusión de beneficiarios | No se recogía | Un agente adherido, y quien contrate o subcontrate con él, no puede ser beneficiario de la ayuda (artículo 7.4) | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2021-21873 | V |
| Remanentes del programa | Obliga a reinvertir los remanentes en el propio programa (R) | Confirmado en el artículo 6 de las bases, según la Orden TDF/39/2026 | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-2070 | V |
| Resolución de Red.es de 24/07/2026 | Citada por la búsqueda como posible convocatoria | BOE-A-2026-17765 es un convenio con el Banco de España sobre cesión de información para evaluar la digitalización. No es una convocatoria | https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-17765 | V |
| Catálogo y sede de Red.es | Pendientes | No se leyeron: red.es con desafío anti-bot, kitdigital.red.es y sede.red.gob.es con 403 del proxy | https://kitdigital.red.es (bloqueada) | Pendiente |

Efecto en el plan. Kit Digital no puede ser canal ni ingreso del plan en el arranque, por tres motivos. Dos se verifican en el BOE: un agente adherido necesita una facturación previa que una empresa nueva no tiene, y las bases no contemplan el control de presencia entre sus categorías. El tercero, la ausencia de una convocatoria de 2026, es una lectura de búsqueda no exhaustiva. Si el propietario quiere explorar la vía de comprador, en la que una pyme cobra el bono y contrata una solución, la única categoría que merece revisión es la de gestión de procesos, como hipótesis que el catálogo vivo y Red.es deben confirmar (NV).

Pendientes de esta sección. Falta leer la sede de Red.es y el catálogo vivo, con las convocatorias de adhesión y las categorías actualizadas; falta confirmar si existe una convocatoria de 2026 para algún segmento, que la búsqueda del BOE no mostró; y falta leer el plazo de cierre de los ciclos de 2025, que solo consta como dato de la nota (R). Para todo ello el propietario puede permitir los dominios de Red.es en la red de la sesión, o hacer la lectura manual.

## Nota final sobre las marcas

Las cifras de este documento se apoyan en búsquedas y no en las páginas oficiales. Cuando un dato tenga conflicto entre fuentes, la nota lo dice. Ningún precio de esta nota es una oferta de OpskrOn, y ninguna comisión es una comisión pactada. Las cifras de OpskrOn (base, sede, trabajador activo y prueba) son hipótesis del plan (S) y se validarán con clientes.
