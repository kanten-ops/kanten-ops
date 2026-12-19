# Modelo de venta directa de software y hardware, fuera de la oferta web

Versión 0.1, 19 de diciembre de 2026, borrador de trabajo para decisión del propietario y para la consulta al abogado y al asesor fiscal. **No es asesoramiento jurídico ni fiscal.** Responde a la petición del propietario de documentar un modelo de venta por contacto directo que no forma parte de la oferta web, porque meterlo en ella rompería el modelo actual de autoservicio por planes con precio por trabajador activo. Nada de lo que sigue se ha publicado, ofrecido ni construido: el propietario decide qué ofrece el negocio, a qué precio y cuándo (`docs/APRENDIZAJES.md`, sección 2). Los precios van sin IVA. Cualquier cifra nueva de este documento es una **propuesta (NV)** y las que proceden del repositorio llevan su fuente.

**Marcas.** V: leído en el repositorio o en una fuente el 19-12-2026. R: afirmado por un documento del repositorio o por una fuente secundaria que no se ha vuelto a leer. NV: propuesta o estimación de este documento, sin contrastar.

**Lo que no existe todavía y condiciona todo.** La sociedad no está constituida, así que nadie puede firmar con OpskrOn un contrato de licencia, de venta ni de alquiler (`docs/guias/LOGICA_VENTA_Y_ALQUILER.md`, sección 8, V). El titular provisional que contrata y cobra mientras no exista la sociedad es una decisión del propietario con el abogado (N89 y N99) y en este documento queda como **[TITULAR PROVISIONAL: por rellenar]**. Los cobros reales no se harán hasta que el propietario lo decida, y Stripe sigue en modo de prueba (`docs/APRENDIZAJES.md`, sección 2, V). El producto está construido al 68 % y verificado al 38 % según la estimación del equipo, sin pruebas en teléfono ni con lector NFC reales (`docs/negocio/VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, V). Por eso este modelo es un diseño para tenerlo listo, no una oferta que pueda cerrarse hoy.

## 1. Veredicto en una página

**¿El modelo actual es correcto?** Sí, como modelo de autoservicio, y no debe tocarse para meter casos a medida. Un plan con precio publicado por trabajador activo y mes (Gratis, Esencial a 1,49 €, Profesional a 3,20 € y Completo a 5,20 €, con modalidades mensual, anual y trienal, V en `sitio/src/datos/precios.json`) funciona porque cada cliente se da de alta, paga y se configura solo, y porque el coste de atenderlo es casi cero. Ese equilibrio se rompe si la web admite negociación, contratos con anexos, hardware con instalación variable o licencias distintas, porque cada caso exige una persona, un contrato y un riesgo que el precio por trabajador no cubre. El repositorio ya lo reconoce: la instalación presencial es «a presupuesto» (V, `precios.json`) y D-103 coloca «hablar con una persona» como acción secundaria frente a «empezar y probar».

**Tres reservas sobre el modelo actual, que este documento no resuelve pero señala.**

1. Hoy no hay ningún camino ordenado para quien no encaja en un plan. El formulario de «Hablar con una persona» prepara un correo en el navegador del visitante y no envía nada (V, `sitio/messages/es.json`, clave `demo`), y el correo de contacto del titular está vacío en `sitio/src/datos/entidad.json` (V), de modo que la página muestra «El correo de contacto todavía no está disponible». Un cliente grande que llega a la web no tiene a quién escribir.
2. El hardware con precio publicado y calculadora (D-106, V) es un puente entre el autoservicio y la venta directa. Es correcto mientras la web diga que los precios son de referencia y la venta se cierre con cotización (`docs/guias/NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`, sección 4.1, V), y deja de serlo si se añade un carrito de compra de hardware.
3. La licencia sin pagos recurrentes (prepago de 60 meses, D-106) no está publicada en el sitio (comprobado el 19-12-2026 en `es.json` y en `sitio/src/datos`, V) y es una propuesta del equipo. El documento de ventajas y desventajas recomienda no abrirla hasta que existan sociedad, seguro y un respaldo de la devolución (punto 10, V). Este modelo la sitúa donde corresponde: solo por contacto directo y solo cuando se cumplan esas condiciones.

**¿Conviene un aviso «¿Te interesa otro modelo? Contacta con nosotros» con agenda?** Sí, con tres condiciones. Primera: que el aviso no prometa precios, plazos ni funciones que la web no puede cumplir, y por eso su texto (sección 10) habla de «estudiar caso por caso». Segunda: que lleve a un canal que exista el día de publicarlo, es decir, a un buzón real y, si el propietario lo decide, a una agenda externa. Tercera: que la agenda no se incruste en el sitio, porque el sitio tiene reglas de cero almacenamiento del navegador y de ningún tercero en las páginas con herramientas (V, `docs/negocio/MODELO_HARDWARE_Y_LICENCIAS.md`, sección 9, y `docs/APRENDIZAJES.md`, sección 4), y un widget de agenda de un proveedor las rompería. Se enlaza a la página de la agenda en una pestaña nueva, con un aviso previo de que sale del sitio.

**Lo que el propietario debe decidir antes de abrir nada**: titular provisional, si se publica el aviso, qué herramienta de agenda se usa y con qué coste, y si se abre alguna de las ventas de la sección 5 antes de tener sociedad y seguro. Las preguntas están en la sección 12.

## 2. Qué es la oferta web y qué debe seguir siendo

La web vende por autoservicio y publica precios. Lo que la hace sostenible está en esta tabla, y es lo que la venta directa **no debe imitar ni socavar**.

| Rasgo de la web | Fuente | Por qué hay que protegerlo |
|---|---|---|
| Precio por trabajador activo y mes, publicado y fechado | `precios.json`, V | El cliente compara y decide solo. Un precio distinto en cada trato hace que el publicado deje de ser creíble |
| Tres modalidades de pago: mensual, anual (10 meses por 12) y trienal (27 por 36) | `precios.json`, V | Son el único descuento por compromiso que se ofrece en público |
| Instalación de autoservicio gratuita, guiada a 149 €, completa a 399 €, presencial a presupuesto | `precios.json`, V | La web ya reserva la visita en el centro para el presupuesto, que es la puerta natural a la venta directa |
| Hardware con precios de referencia, calculadora y cotización, sin carrito | D-106 y nota de precios, V | OpskrOn no tiene almacén ni stock: compra al proveedor tras el pedido |
| Camino gratuito: móvil personal, tableta propia y QR de respaldo | `CLAUDE.md`, sección 7, V | Evita parecer caro y permite empezar sin presupuesto |
| Cualquiera puede contratar, también autónomos y equipos pequeños | D-093, V | Obliga a que la web no contenga cláusulas que solo valen entre profesionales |
| Se vende lo que existe | D-040, V | La web no promete conectores ni funciones por construir |

## 3. A quién se dirige la venta directa

La venta directa se justifica cuando el cliente necesita algo que un plan publicado no puede dar. Cada segmento se define por esa necesidad, no por el tamaño, y la última columna dice lo que impide atenderlo hoy.

| Segmento | Qué necesita que la web no da | Qué existe en el repositorio | Qué falta para atenderlo |
|---|---|---|---|
| Grandes cuentas con muchas sedes | Contrato marco, anexos por sede, factura consolidada, condiciones de servicio escritas | Contrato marco con un anexo por sede (D-106, propuesta) y nivel de grupo con vista agregada y facturación consolidada (D-095 y D-096, V, construido en base de datos) | Sociedad, abogado (N95), seguro, referencias de clientes. La verificación en campo sigue sin hacerse |
| Grupos de empresas | Varias sociedades bajo una administración de grupo | Nivel de grupo en el plan Completo, rotulado «Planificado» en el sitio (D-095, V) | Redacción jurídica del consentimiento de grupo (N67 a N69) |
| Administraciones públicas | Procedimiento de contratación, facturación electrónica, esquema de seguridad | No hay certificación alguna. El ENS figura en la hoja de ruta como «si aparecen contratos públicos» (`docs/negocio/CERTIFICACIONES_Y_NORMAS.md`, V) | Certificaciones, que no se pueden afirmar mientras no se tengan (regla de `docs/PLAN_SITIO_WEB.md`, R). Las reglas de contratación pública, los plazos de pago y la factura electrónica a la administración no se han leído: NV |
| Instalaciones a medida | Visita, estudio del local, puntos de control especiales, equipos fuera del catálogo | Instalación presencial a 90 € por visita y 15 € por punto, con bonificación del 10 % desde 3 sedes y del 15 % desde 10 (V, `hardware.json`) | Ningún modelo de tableta se ha probado con una placa real (D-024) y no hay instalador definido |
| Licencia sin pago recurrente | Previsibilidad y propiedad percibida | Prepago de 60 meses a 42 mensualidades de lista (D-106, propuesta) | Sociedad, seguro, respaldo de la devolución y cláusula de continuidad (N93). No ofrecible hoy |
| Integraciones | Conectores con sistemas del cliente | Complementos provisionales de API con claves y webhooks (19 € al mes) y de conector a gestoría (9 € al mes) en la web (V, `precios.json`). D-040: los conectores se construyen para ofrecerlos, no se prometen | Lo que no esté construido se presupuesta aparte con fecha y precio, nunca como parte de la licencia (D-040, V) |
| Marca blanca | Marca del cliente sobre la plataforma | Módulo «marca blanca y editor de paneles»: diseñado, sin construir (`docs/ALCANCE_COMPLETO.md`, V) | Construirlo. No se vende hasta que exista |
| Revendedores e instaladores | Un canal que venda o instale por OpskrOn | El manual prevé una «persona de instalación o instalador con contrato» (V, `MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md`, sección 1.2). No hay programa de partners | Definirlo (sección 8), contrato, formación y seguro |

**A quién no se dirige.** A los clientes que caben en un plan. Si un cliente con 20 trabajadores pide un precio especial, se le atiende por la web, con la modalidad anual o trienal, y no se abre un contrato aparte. La regla práctica de umbral está en la sección 7.

## 4. Principios del modelo

1. **Se vende lo que existe.** El contrato describe lo que funciona el día de la firma, y lo que falte se escribe aparte con fecha y precio (D-040, V).
2. **La venta directa nunca es más barata que la web para quien cabe en un plan.** Hay un suelo de precio (sección 6) y un umbral de entrada (sección 7).
3. **Un solo producto.** No hay una versión «enterprise» distinta del producto. Lo que cambia es el contrato, la instalación, el hardware y el soporte.
4. **Venta a profesionales.** Se vende solo a empresas, administraciones y profesionales, con declaración escrita. Un consumidor tiene garantías que el contrato no puede reducir (`NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`, secciones 4.5 y 8.1, V).
5. **Quien contrata es responsable del tratamiento.** La empresa cliente es responsable de los datos de sus trabajadores y de su cumplimiento laboral, y OpskrOn es encargada (`CLAUDE.md`, sección 6, V). Ni un revendedor ni un instalador sustituyen ese reparto.
6. **Las claves las custodia OpskrOn.** También cuando el cliente compra las placas (D-007 y D-078, V). Se dice antes de la venta, porque cambia lo que el cliente cree adquirir (N100).
7. **OpskrOn no compra sin orden del propietario ni inmoviliza caja sin límite.** La compra de hardware la decide y la paga el propietario (D-016, V). El alquiler se limita a doce meses de ingreso recurrente de software (D-106) y se recomienda empezar por la venta (`VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, punto 7, V).

## 5. Qué se vende

| Línea de venta | Qué incluye | Régimen | Estado hoy | Condición para ofrecerla |
|---|---|---|---|---|
| **Licencia de software** | Plan y cupo de trabajadores por contrato marco, con anexo por sede o por empresa del grupo. Mensual, anual, trienal o prepago de 60 meses | Servicio alojado. Licencia de uso, no propiedad del software ni código fuente (D-106, V) | Mensual, anual y trienal existen en la web. El prepago de 60 meses es propuesta | Sociedad y seguro. Para el prepago, además, respaldo de la devolución |
| **Instalación** | Visita, colocación de placas, configuración, pruebas de aceptación, acta | Servicio por sede y punto de control | Precios de la web (V). Instalador por definir | Un modelo de tableta y de placa probados (D-024) |
| **Hardware** | Placas, tarjetas y soportes: venta. Tabletas, terminales y PDA: venta o alquiler con custodia | D-106 y `LOGICA_VENTA_Y_ALQUILER.md`, V | Fórmulas decididas como propuesta. Sin pedido real que contraste costes | Compra del propietario, proveedor homologado y garantía en cadena |
| **Formación** | Sesiones a administradores y supervisores | Servicio por hora o por paquete | La web incluye una hora en la instalación guiada y tres en la completa (V). Sin precio suelto | Definir precio. **[por definir]** |
| **Soporte** | Niveles N0 a N3, con severidades y tiempos objetivos. Guardia 24 horas solo por compromiso escrito | Incluido en el plan, con ampliación por contrato | Diseñado. No hay guardia ni segundo nivel (punto 2 de ventajas y desventajas, V) | Segunda persona técnica y plan de continuidad |
| **Desarrollo a medida** | Conectores e integraciones no construidos | Proyecto con alcance, fecha y precio cerrados | Sin tarifa en el repositorio. **[por definir]** | El alcance se escribe aparte (D-040). La propiedad intelectual queda en OpskrOn y el cliente recibe licencia de uso: pregunta para el abogado |
| **Gracia de arranque y acta de aceptación** | 72 horas por defecto, de 24 horas a 30 días, y acta con segundo factor | Parte de la instalación | **Especificación sin construir** (manual, capítulo 7, V) | Construirlo. Hasta entonces el acta es un documento firmado fuera del producto |

## 6. Cómo se precia

### 6.1 Tarifas de partida (V) y reglas propuestas (NV)

El precio de lista del software es el de `precios.json`. El descuento efectivo de cada modalidad se calcula con las mensualidades pagadas sobre las cubiertas.

| Modalidad | Mensualidades pagadas sobre cubiertas | Descuento efectivo sobre lista | Fuente |
|---|---|---|---|
| Mensual | 1 de 1 | 0 % | V |
| Anual | 10 de 12 | 16,7 % | V |
| Trienal | 27 de 36 | 25 % | V |
| Prepago de 60 meses | 42 de 60 | 30 % | D-106, propuesta |

**Suelo de precio (NV).** Ningún acuerdo directo baja de 0,70 veces el precio de lista por trabajador y mes, que es el del prepago de 60 meses, salvo aprobación escrita del propietario. Así la venta directa no puede ser más barata que la mejor modalidad que el sitio permite pagar por adelantado.

**Descuento por volumen (NV).** No se acumula con el de plazo: se aplica el mayor de los dos, con el suelo anterior.

| Trabajadores activos del contrato | Descuento por volumen sobre lista |
|---|---|
| Menos de 100 | 0 %, se atiende por la web |
| De 100 a 249 | 10 % |
| De 250 a 499 | 15 % |
| De 500 a 999 | 20 % |
| 1.000 o más | A cotización, con el suelo del 30 % |

**Ejemplo, no una oferta.** Un grupo con 300 trabajadores activos en Profesional, a 3,20 €, tiene un precio de lista de 960 € al mes. Pagando por meses con descuento por volumen del 15 %, son 816 € al mes y 9.792 € al año. Con trienal prepagada, 27 × 960 = 25.920 € por tres años, es decir 720 € al mes equivalentes (25 %). Con prepago de 60 meses, 42 × 960 = 40.320 € por cinco años, 672 € al mes (30 %), que es el suelo. El mínimo mensual del plan (29 € en Profesional, V) no condiciona a un contrato de este tamaño.

### 6.2 Instalación y hardware

* **Instalación.** Precio de la web: 90 € por visita y 15 € por punto instalado, con bonificación del 10 % desde 3 sedes y del 15 % desde 10 (V). Por encima de 25 sedes se cotiza con el coste real del instalador, que hoy se desconoce (NV).
* **Venta de placas, tarjetas y soportes.** Precio de referencia del sitio (margen del 150 % sobre coste, D-106). Descuento solo si el proveedor lo concede por volumen y se reparte con el cliente, con el suelo de coste más el margen de reventa que fije el propietario.
* **Equipos revendidos.** Margen del 30 % sobre coste (D-106). El margen bruto sobre el precio de venta es del 23 % y una garantía propia o una devolución pueden consumirlo (punto 19 de ventajas y desventajas, V). No se concede descuento por debajo del coste más ese margen.
* **Alquiler con custodia.** Fórmula de D-106: `1,25 × (C/N + 1 %·C + 0,83 %·C + 2,50 €)`, redondeada a 0,50 € (tableta de 300 € de coste: 26,00 € a 24 meses y 20,50 € a 36). Solo con permanencia de 24 o 36 meses, acta de entrega y valor de rescate. Para cuentas grandes se recomienda **depósito de dos cuotas por equipo y un tope de unidades en alquiler simultáneo** (por ejemplo, 20), como propone `VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, punto 7 (V el texto, NV las cifras).

### 6.3 Cotización por proyecto y contrato marco

1. **Cotización por proyecto.** Un documento numerado, con vigencia (propuesta de 15 días, NV), precios sin IVA, plazos, régimen de cada línea, garantías de cada línea y las condiciones generales anexas (`NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`, sección 5, paso 4, V).
2. **Contrato marco con anexos.** Un contrato único con anexos: A) software y cupo de trabajadores, B) sedes y puntos de control, C) hardware, con régimen por línea, D) instalación y aceptación, E) soporte y niveles de servicio, F) encargo de tratamiento de datos, G) plan de salida. Un anexo por sede o por sociedad del grupo (D-106 y N95).
3. **Mínimos.** Facturación mínima mensual del plan (15 € en Esencial, 29 € en Profesional y Completo, V). Para un contrato marco se propone un mínimo anual por contrato **[por definir]**, de modo que un cliente no pague menos que en la web.
4. **Prepago.** Un único pago por el plazo contratado, con plan, cupo y precio fijados. Lo que quede de la devolución si OpskrOn termina el servicio y la cláusula de continuidad los redacta el abogado (N93).
5. **Hitos de pago (NV).** Licencia: el prepago se factura al firmar. Instalación y hardware: 50 % al confirmar el pedido, antes de que OpskrOn compre al proveedor, porque no hay stock ni capital que inmovilizar, y 50 % a la entrega con acta. Desarrollo a medida: hitos por entregable, nunca el 100 % al final. La gracia de arranque no cambia el precio ni es una moratoria de pago (manual, sección 7.10, V).

## 7. Cómo conviven los dos modelos sin canibalizarse

| Riesgo | Mecanismo propuesto (NV) |
|---|---|
| Un cliente pequeño pide precio especial para pagar menos | Umbral de entrada: se atiende por contrato marco solo si hay 100 trabajadores activos o más, 5 sedes o más, o una necesidad que la web no cubre (administración pública, integración, marca blanca, hardware a medida). Por debajo, se le remite a la modalidad anual o trienal de la web |
| El cliente de la web ve que otros pagan menos | El suelo de 0,70 veces la lista y el descuento por volumen no acumulable con el de plazo mantienen la diferencia explicable. Los precios de la web no se rebajan por contacto directo |
| La venta directa mina el valor del plan publicado | No hay planes ni funciones exclusivas del contrato directo. Lo único exclusivo es el contrato, la instalación y el hardware a medida, y el prepago de 60 meses |
| Un revendedor vende por debajo de la web | Contrato de partner con precio mínimo de reventa igual al suelo. El cliente final contrata con OpskrOn la licencia y el encargo de tratamiento, y el revendedor no firma por él |
| El soporte se multiplica | Niveles de servicio por anexo. El soporte con acceso a datos sigue exigiendo una sesión que abre el administrador del cliente (D-100, V) |
| Se promete lo que no existe | Ningún anexo describe una función no construida. Lo pedido se presupuesta aparte (D-040) |

**Qué no se ofrece en la web y por qué.**

| No se ofrece en la web | Por qué |
|---|---|
| Prepago de 60 meses o cualquier «licencia sin pagos recurrentes» | Es un compromiso a cinco años que exige sociedad, seguro y respaldo de la devolución. Presentarlo como «sin pagos recurrentes» induce a error si no se aclara que es un pago único por cinco años de uso, con plan y cupo fijados (N93) |
| Alquiler de equipos con compra en línea | Exige contrato de custodia, acta y valor de rescate, que necesitan firma. Inmoviliza caja |
| Descuentos por volumen | Se negocian y se documentan por contrato. Publicarlos invita a fraccionar o a agrupar cuentas |
| Precios de integraciones o de marca blanca | No están construidas (D-040). Publicarlas sería prometer lo que no existe |
| Condiciones para administraciones públicas | Exigen procedimiento y certificaciones que no se tienen. No se afirma ni se sugiere ninguna certificación |
| Carrito y pago de hardware | La venta de hardware se cierra con cotización y verificación de existencias previas (nota de precios, sección 4.1, V) |
| Programa de partners | No existe. Se evalúa tras los primeros clientes (sección 8) |

## 8. Revendedores e instaladores

Tres figuras distintas, todas **por definir** y ninguna construida. Su contrato lo redacta el abogado.

1. **Instalador certificado.** Presta la visita y las pruebas bajo el procedimiento de OpskrOn y cobra una tarifa fija por instalación. OpskrOn da la garantía al cliente bajo su marca y la reclama al instalador por contrato, de modo que hacen falta seguro de responsabilidad civil y cláusula de repetición. El instalador no recibe claves ni accede a la provisión (D-078, V), y recibe las placas ya provisionadas. Si está en una relación de dependencia encubierta es una pregunta laboral para el abogado (NV).
2. **Revendedor.** Vende licencias con descuento sobre lista y precio mínimo de reventa. No es responsable de los datos del cliente final ni lo sustituye en el encargo de tratamiento.
3. **Referidor.** Presenta clientes y cobra una comisión por contrato firmado. Sin acceso a datos ni a precios internos.

La condición común es que el producto esté verificado en teléfono y NFC reales y que haya al menos un cliente de referencia, porque nadie instalará ni revenderá lo que no se ha probado.

## 9. Proceso comercial paso a paso

Los papeles son los del manual (V, sección 1.2): PC es producto y cliente, IS es instalación y soporte, TEC es el técnico y ASE es el asesor externo. Hoy todos los papeles internos los cubre una sola persona, el propietario, y el asesor externo aún no está contratado. Eso es un riesgo declarado, no un detalle (ventajas y desventajas, punto 2, V).

| N.º | Paso | Qué ocurre | Decide | Responde | Se documenta |
|---|---|---|---|---|---|
| 1 | **Primer contacto** | El cliente llega por el aviso de la web, por un correo a ventas, por el WhatsApp o por una recomendación | El cliente | OpskrOn, de responder en un día laborable (NV) | Fecha, canal y datos mínimos. Solo los necesarios, con información de privacidad |
| 2 | **Agenda y cualificación** | Llamada de 30 minutos: sedes, trabajadores, módulos, hardware, fechas, quién firma. Se comprueba el umbral de la sección 7 | PC | PC | Ficha de oportunidad y declaración de que contrata como empresa o profesional |
| 3 | **Descubrimiento técnico y de cumplimiento** | Sedes, puntos de control, conectividad, dispositivos, representación de los trabajadores, registro de jornada actual, cuestionario de seguridad | PC con TEC | PC | Hoja de requisitos y lo que el cliente debe aportar (contrato de encargo, texto informativo, administradores designados, `DISPOSITIVOS_Y_REQUISITOS.md`, sección 4, V) |
| 4 | **Piloto, si procede** | Piloto con hardware en préstamo con acta (D-007) o prueba con datos de ejemplo. Nunca con datos reales de personas hasta que el sistema esté probado y garantizado | Propietario | OpskrOn | Anexo de piloto firmado y acta de préstamo |
| 5 | **Propuesta** | Cotización según la plantilla de la sección 11. Verificación previa de precio y existencias del proveedor | Propietario aprueba precio y descuentos | OpskrOn, de lo que afirme | Cotización numerada, captura o correo del proveedor con fecha |
| 6 | **Negociación y revisión jurídica** | El cliente pide cambios. Solo se aceptan desvíos de la lista de la sección 12 con aprobación del abogado | Propietario con ASE | OpskrOn | Registro de desvíos aprobados |
| 7 | **Contrato marco y anexos** | Firma del contrato, anexos y encargo de tratamiento. Entrega previa de las condiciones generales (Ley 7/1998, arts. 5 y 7, V en la nota de precios) | Cliente y [TITULAR PROVISIONAL: por rellenar] | Ambos | Contrato firmado, versión de las condiciones, aceptación registrada |
| 8 | **Pedido y compra al proveedor** | Se confirma el pedido y se cobra el primer hito. Después compra el propietario al proveedor con claves de fábrica sin bloquear | Propietario | OpskrOn frente al proveedor | Pedido y factura del proveedor, condiciones de garantía y de devolución |
| 9 | **Recepción y provisión** | Recuento, lectura de UID, carga de claves propias en OpskrOn y pruebas de recepción | TEC | TEC | Albarán, lista de UID y series, registro de provisión |
| 10 | **Instalación y pruebas** | Visita (OpskrOn o instalador), colocación, configuración, pruebas de aceptación y formación | IS | IS | Hoja de registro de pruebas, fotos, lote y UID |
| 11 | **Acta y gracia** | Se abre la gracia de arranque. El administrador del cliente acepta el acta con segundo factor. Vencida la gracia sin acta, se detienen las altas y los cambios pero el fichaje sigue (manual, capítulo 7, **sin construir**) | Administrador del cliente | Ambos | Acta con huella SHA-256 y versión del texto |
| 12 | **Facturación y cobro** | Segundo hito de pago y facturación según contrato. No hay cobro real hasta que el propietario lo decida | Propietario | OpskrOn | Factura. Tratamiento fiscal por la gestoría (NV) |
| 13 | **Seguimiento** | Revisión a los 30 y 90 días, incidencias, uso real frente a cupo | PC | PC | Informe de seguimiento |
| 14 | **Renovación o salida** | Renovación, ampliación o salida con exportación de datos, revocación de claves, retirada de equipos alquilados con acta y borrado remoto, y destino de las placas, que quedan inertes | Cliente | Ambos | Acta de devolución o de retirada y certificado de exportación |

## 10. Aviso en la web, con agenda

**Veredicto.** Conviene, con el texto y los límites de abajo. El aviso no sustituye a la oferta web: es la salida honesta para quien no encaja, y evita que ese cliente se vaya sin que nadie lo sepa. No se pone en la navegación principal, que mantiene «Empezar y probar» como acción principal (D-103). Se propone en el pie de `/es/precios/`, en `/es/servicios/hardware/`, en la página de «Hablar con una persona» y en la de sectores. Todo cambio del sitio lo hace el equipo y el propietario lo aprueba antes. En este trabajo no se ha tocado `sitio/`.

**Texto propuesto del aviso (NV, para aprobar):**

> **¿Te interesa otro modelo?**
> Hay casos que no caben en un plan publicado: varias empresas bajo una misma administración, una administración pública, una instalación a medida o una integración con tus sistemas. Los estudiamos contigo, uno a uno, y te enviamos una propuesta por escrito. No publicamos precios para estos casos y no hay compromiso por hablar.
> **Contacta con nosotros**

**Texto de la llamada a la acción (NV):**

* Botón principal: «Reservar una llamada». Enlaza a la agenda, en pestaña nueva.
* Aviso previo junto al botón: «Se abre una página externa para elegir día y hora. Si prefieres no usarla, escríbenos a ventas@opskron.com.» La dirección solo se publica cuando el buzón exista (documento de correos).
* Enlace secundario: «Escríbenos» a la página de contacto, que hoy prepara un correo en el navegador del visitante.
* Línea de partners, si el propietario la quiere: «Si instalas o distribuyes sistemas de control de presencia y quieres colaborar, escríbenos.» Es solo una invitación a escribir, porque no existe programa de partners.

**Lo que el aviso no puede decir.** No nombra «licencia perpetua», «sin pagos recurrentes», «marca blanca» ni conectores concretos, porque no están ofrecidos ni construidos (D-040). No da precios, descuentos ni plazos. No habla de certificaciones. No dice «respondemos en 24 horas» mientras no haya quien lo garantice. No usa «oferta» ni «precio especial».

**Condiciones técnicas y de privacidad (NV).**

1. El sitio no usa terceros ni almacenamiento del navegador en las páginas con herramientas. La agenda debe ser un enlace saliente, no un widget incrustado.
2. La herramienta de agenda y el WhatsApp son tratamientos de datos con un tercero y deben figurar en la política de privacidad y, si procede, en la lista de subencargados. Es una pregunta para el abogado (grupo A de la sección 12).
3. La agenda debe recoger solo nombre, correo, empresa y motivo, con casilla de privacidad. No se almacena ningún dato en el sitio.
4. El aviso no puede publicarse mientras el correo de contacto siga vacío en `entidad.json` y mientras el titular no esté identificado, porque el artículo 10.1 de la Ley 34/2002 exige facilitar denominación, domicilio, correo y NIF (V según `PAQUETE_PARA_EL_ABOGADO.md`, sección 5, punto 11).
5. WhatsApp: enlace al número que facilitó el propietario, con la nota de que WhatsApp es un servicio de un tercero. No se trasladan datos sensibles por ese canal.
6. El coste de la herramienta de agenda lo aprueba el propietario. No se contrata ninguna desde este trabajo.

## 11. Plantillas

Los campos entre corchetes se rellenan en cada caso. **[TITULAR PROVISIONAL: por rellenar]** queda en blanco hasta que el propietario y el abogado decidan quién contrata y cobra.

### 11.1 Plantilla de propuesta

```
PROPUESTA N.º [número]                       Fecha: [fecha]   Vigencia: [15] días
Emisor: [TITULAR PROVISIONAL: por rellenar]  NIF: [por rellenar]
Cliente: [razón social]  NIF: [NIF]  Persona de contacto: [nombre y cargo]
Declaración del cliente: contrata para su actividad empresarial o profesional  [sí / no]

1. Contexto y objetivo
   [Qué necesita el cliente, en sus palabras, y qué se le propone]
2. Alcance por línea
   2.1 Licencia. Plan [plan], cupo de [N] trabajadores activos, modalidad [mensual / anual /
       trienal / prepago de 60 meses], precio [€ por trabajador y mes], total [€].
   2.2 Sedes y puntos de control. [N] sedes, [N] puntos, anexo B.
   2.3 Hardware. Línea a línea: referencia, cantidad, régimen (venta / alquiler con custodia
       / aporta el cliente), precio, garantía de cada línea.
   2.4 Instalación y formación. [visitas, puntos, horas de formación], precio.
   2.5 Soporte. Nivel [N0 a N3], horario, tiempos objetivo. Sin guardia 24 horas salvo
       compromiso escrito.
   2.6 Desarrollo a medida. Solo lo que se describa aquí, con alcance, fecha y precio cerrados.
3. Lo que existe hoy y lo que no
   Funciones incluidas, construidas y probadas a la fecha: [lista]. Lo no construido no forma
   parte de esta propuesta salvo que figure en 2.6.
4. Lo que aporta el cliente
   Red, alimentación y autorizaciones del local. Administradores designados por escrito.
   Contrato de encargo, texto informativo y comunicación a la representación de los
   trabajadores. Registro de jornada vigente en paralelo durante el arranque.
5. Precio y pagos
   Precios sin IVA. Hitos: [firma / pedido / entrega con acta]. Descuentos aplicados y su base.
6. Plazos
   [Fechas de pedido, recepción, instalación y arranque. Dependen de las existencias del
   proveedor, verificadas el [fecha] y sujetas a cambio hasta la confirmación del pedido.]
7. Propiedad y claves
   Las placas, tarjetas y soportes comprados son del cliente. Las claves las custodia OpskrOn
   y se revocan por defecto al terminar la relación, de modo que las placas dejan de servir.
   Los equipos alquilados son de OpskrOn, con custodia y acta.
8. Garantías
   Equipos de otros fabricantes: la garantía de su fabricante o proveedor. Placas y tarjetas
   programadas por OpskrOn, instalación, software y equipos en alquiler: las condiciones del
   anexo E.
9. Salida
   Exportación de datos, revocación de claves, retirada de equipos con acta.
10. Aceptación
    Esta propuesta no es un contrato. El contrato se perfecciona con la firma del contrato
    marco y la confirmación escrita del pedido.
Documentos anexos: condiciones generales [versión], anexos A a G.
```

### 11.2 Plantilla de pedido

```
PEDIDO N.º [número]   Referencia: Propuesta N.º [número] y contrato marco [referencia]
Fecha: [fecha]   Emisor: [TITULAR PROVISIONAL: por rellenar]
Cliente: [razón social], NIF [NIF], dirección de facturación [dirección]
Sede de entrega o instalación: [sede, dirección, persona de recepción, teléfono]

Línea | Referencia | Cantidad | Régimen (venta / alquiler / aporta el cliente) | Precio unitario | Total
[1]   | [ ]        | [ ]      | [ ]                                            | [ ]             | [ ]

Existencias del proveedor verificadas el [fecha] por [persona]  [sí / no]
Plazo estimado de entrega: [fecha]. Plazo de instalación: [fecha]
Hito de pago 1: [importe y fecha]. Hito de pago 2: [importe y fecha]
Cancelación sin coste hasta que OpskrOn haya pedido al proveedor: [fecha límite]
Aceptación del cliente (nombre, cargo, fecha, método): [ ]
Confirmación de OpskrOn: [ ]
```

## 12. Condiciones que deben ir al abogado

Son preguntas nuevas o ampliaciones de las ya numeradas en `docs/abogado/PREGUNTAS_NUEVAS.md`. Se identifican aquí con la letra del grupo y se numerarán cuando se incorporen al dossier. Todas son opinión de OpskrOn y requieren dictamen.

**Grupo A. Estructura de la venta directa.**

* A1. Con qué entidad se firma el contrato marco mientras no exista la sociedad, y si puede firmarse con una promesa de contrato (N89, N99).
* A2. Si el contrato marco con anexos por sede cumple la Ley 7/1998 de condiciones generales entre profesionales, y cómo se acredita la entrega y aceptación de las condiciones.
* A3. Si la agenda externa y el WhatsApp obligan a actualizar la política de privacidad, el aviso legal y la lista de subencargados, y con qué base se tratan los datos de quien reserva una llamada.
* A4. Si el aviso de la web cumple la regla de no inducir a error sobre características y disponibilidad (Ley 3/1991, arts. 5 y 7, V en la nota de precios).

**Grupo B. Licencia y prepago.**

* B1. Naturaleza del prepago de 60 meses, qué ocurre en concurso o cese de OpskrOn y qué respaldo de la devolución exige el cliente (N93).
* B2. Cómo se presenta «sin pagos recurrentes» sin inducir a error cuando es un pago único por cinco años de uso.
* B3. Propiedad intelectual en desarrollos a medida: cesión o licencia, y qué se entrega al cliente.

**Grupo C. Hardware y custodia.**

* C1. Naturaleza del alquiler con valor de rescate, y qué debe decir el acta de entrega (N94).
* C2. Información previa y reclamaciones cuando el cliente compra una placa cuyas claves custodia OpskrOn y que queda inerte al salir (N100).
* C3. Hasta dónde puede limitarse la garantía de un vendedor profesional, el plazo de aviso de 30 días frente a los seis meses del artículo 1490 del Código Civil, y la responsabilidad de OpskrOn como vendedora aunque el equipo sea de un tercero.
* C4. RAEE, pilas y marcado CE cuando OpskrOn vende o alquila equipos, y quién organiza la recogida al devolver el equipo.

**Grupo D. Canal.**

* D1. Contrato con instalador certificado: independencia frente a dependencia, seguro, cláusula de repetición y responsabilidad frente al cliente bajo la marca de OpskrOn.
* D2. Contrato con revendedor: precio mínimo de reventa, reparto de papeles en protección de datos y responsabilidad frente al cliente final.
* D3. Si el soporte o la instalación prestados por terceros en otro país constituyen transferencia internacional de datos (ver el análisis de logística).

**Grupo E. Sector público.**

* E1. Qué procedimientos, umbrales, plazos de pago y facturación electrónica se aplican a una venta a administraciones, y qué certificaciones se exigen. No se ha leído ninguna norma de contratación pública: NV.

**Grupo F. Fiscal y de entidad** (para el asesor fiscal, con el abogado). Está desarrollado en `docs/negocio/ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`: entidad que factura, IVA de venta de software y de hardware a clientes de otros Estados, y tratamiento de los hitos y del prepago.

## 13. Qué falta para empezar, por orden

1. Constituir la sociedad y fijar el titular provisional.
2. Cerrar con el abogado la ola 1 y los grupos A y B de esta lista.
3. Crear los buzones de contacto y decidir si hay agenda (documento de correos).
4. Contratar seguro de responsabilidad civil y de ciberriesgo.
5. Probar tabletas y placas reales y completar la verificación en teléfono real (D-024).
6. Hacer el primer piloto con una empresa (anexo de piloto).
7. Construir la gracia de arranque y el acta (manual, capítulo 7).
8. Solo entonces, abrir la venta directa a una primera cuenta, y más tarde el alquiler, el prepago de 60 meses y los partners.

Este orden sigue el de `VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, sección 4, y es una propuesta. Si el propietario aprueba el modelo, se propone registrarlo como decisión nueva en `docs/REGISTRO_DE_DECISIONES.md` con el siguiente número libre. El documento no la registra.

## Qué sigue sin respuesta del propietario

1. Titular provisional que contrata y cobra mientras no exista la sociedad. Queda para rellenar.
2. Si se aprueba este modelo y se registra como decisión.
3. Si se publica el aviso de «¿Te interesa otro modelo?», con qué texto, y si hay agenda o solo correo y WhatsApp.
4. Qué herramienta de agenda se usa y con qué gasto.
5. Umbral de entrada (100 trabajadores o 5 sedes), suelo de 0,70 y tramos de volumen: son propuestas.
6. Si se evalúa un programa de partners y cuándo.
7. Tarifas de formación, soporte ampliado y desarrollo a medida: no hay cifras en el repositorio.

## Lo que no se pudo comprobar

No se leyó ninguna norma de contratación pública ni el régimen laboral de un instalador. No se contrastó ningún precio de agenda ni de seguro. Los umbrales, los tramos de volumen, los hitos de pago, el mínimo anual de contrato y los plazos de respuesta son propuestas del equipo sin respaldo de clientes. Ningún modelo de tableta se ha probado con una placa real (D-024). La gracia de arranque y el acta no están construidas.
