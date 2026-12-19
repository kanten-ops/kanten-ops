# Nota de precios, garantías y responsabilidades del hardware: análisis y proceso

Versión 0.1, 19 de diciembre de 2026, análisis de trabajo para el propietario y para la consulta al abogado. **No es asesoramiento jurídico.** Responde a la pregunta del propietario sobre publicar los precios del hardware con una nota de verificación, y propone el proceso completo de cotización, pedido, entrega, garantía, devolución, actualización y soporte, con quién decide, quién responde y qué se documenta en cada paso.

**Marcas.** V: texto leído el 19-12-2026 en el BOE, por la API de datos abiertos de legislación consolidada, con el identificador de la norma. R: fuente secundaria o dato del repositorio no releído en la fuente. NV: opinión de OpskrOn, no verificada, que corresponde al abogado. Lo que va marcado **[ABOGADO]** es opinión o duda que no debe tomarse como conclusión.

## 1. Respuesta corta

**La nota es correcta en la intención y hay que ajustarla en cinco puntos antes de dejarla como definitiva.** Publicar un precio de referencia con aviso de verificación, cambios y existencias es una práctica normal y, además, necesaria: OpskrOn no tiene almacén y compra al proveedor tras el pedido, de modo que no puede prometer un precio ni una existencia que no controla. Pero la nota actual del sitio, tal como está, tiene cinco huecos:

1. **«Intermediaria» no cuadra con vender o alquilar.** Si OpskrOn factura la venta con su margen (D-106) o alquila el equipo con custodia, es vendedora o arrendadora y no intermediaria. El vendedor responde por los defectos ocultos aunque los ignore (Código Civil, art. 1485, V). Llamarse intermediaria no traslada esa responsabilidad al fabricante y puede inducir a error al cliente (Ley 3/1991, art. 5.1, V). [ABOGADO]
2. **«Garantía del fabricante o proveedor» vale para los equipos de terceros, no para todo.** Las placas y tarjetas que programa OpskrOn, la instalación, el software y los equipos alquilados tienen garantías y soporte que presta OpskrOn. La nota debe separar las dos cosas.
3. **«Disponibilidad en almacén» habla de un almacén que no existe.** Debe decir «existencias del proveedor en el momento del pedido». La disponibilidad es una de las características sobre las que no se puede inducir a error (Ley 3/1991, art. 5.1.b, V).
4. **Falta la vigencia de la cotización y el momento en que el precio se vuelve vinculante.** Un precio publicado en una web con botón de compra puede entenderse como una oferta cuya aceptación cierra el contrato (Código Civil, arts. 1262 y 1450, V). La nota ya dice que el presupuesto o pedido confirmado fija el precio, lo cual es correcto, pero la web no debe permitir comprar sin pasar por cotización.
5. **Falta decir a quién se vende.** La nota funciona entre profesionales. Si el comprador es una persona física que actúa fuera de su actividad, o una entidad sin ánimo de lucro, es consumidor (TRLGDCU, art. 3, V) y la garantía legal de tres años no se puede reducir por contrato (art. 120, V). Hay que restringir la venta a empresas y profesionales y decirlo.

## 2. Qué dice hoy el sitio

Texto vigente en `sitio/messages/es.json`, clave `hardware.notaPrecios` (V, leído en el repositorio): «Precios de referencia a fecha {fecha}, sujetos a verificación, a cambios y a la disponibilidad en almacén. Las condiciones de actualización, soporte y garantía de cada equipo son las del fabricante o proveedor, y {marca} las gestiona como intermediaria. El presupuesto o pedido confirmado fija el precio y la disponibilidad vigentes.» Se muestra con el componente `NotaHardware` en cada página con precios. La página `/es/servicios/hardware/` además dice que «los equipos son de terceros, con la garantía de su fabricante» y que «no se venden aparatos con marca propia», lo cual es coherente con evitar obligaciones de fabricante. Los precios van sin IVA.

No se ha tocado `sitio/` en este trabajo. Los cambios que siguen son para el equipo.

## 3. Redacción propuesta

**Nota corta, junto a cada precio** (para decisión del propietario y revisión del abogado):

> Precios de referencia en euros, sin IVA, para empresas y profesionales, a fecha [fecha]. No son una oferta. Se confirman por escrito en una cotización con vigencia de [15] días, previa verificación del precio y de las existencias del proveedor. Los equipos de otros fabricantes se rigen por la garantía, las actualizaciones y el soporte de su fabricante o proveedor. Las placas y tarjetas programadas por {marca}, la instalación, el software y los equipos en alquiler se rigen por las condiciones de {marca}. Venta solo a empresas y profesionales.

**Texto largo, en las condiciones de venta y alquiler**, que se entregan con la cotización y se aceptan por escrito (para que se incorporen al contrato, Ley 7/1998, arts. 5 y 7, V):

1. Qué es una cotización y qué no es (no hay contrato hasta la confirmación del pedido).
2. Vigencia de la cotización y qué pasa si el precio o las existencias cambian antes de confirmarla.
3. Reparto de papeles: quién es el vendedor, quién es el fabricante y quién presta cada garantía.
4. Procedimiento de reclamación y plazo de aviso.
5. Propiedad y claves (venta frente a alquiler).
6. Devolución, desistimiento y cancelación del pedido antes de que OpskrOn lo pida al proveedor.
7. Límite de responsabilidad, sin excluir dolo.

## 4. Análisis de cada pieza de la nota

### 4.1 «Sujetos a verificación y a cambios»

Correcto como práctica, con matices.

* **Oferta y aceptación.** El consentimiento nace de la oferta y de la aceptación sobre la cosa y la causa (art. 1262, V). La venta se perfecciona entre comprador y vendedor, y obliga a ambos, si convienen en la cosa y en el precio, aunque ni la una ni el otro se hayan entregado (art. 1450, V). Un precio publicado con un botón de «comprar» deja una duda razonable de que sea una oferta aceptada con el clic. [ABOGADO]
* **Qué debe hacer la web.** Mostrar el precio como referencia, sin carrito de compra ni pago inmediato de hardware, y llevar a «Pedir cotización». El pago o la confirmación llegan después. (La web ya sigue este esquema: la calculadora muestra un total estimado, no cobra.)
* **Prácticas engañosas.** Es desleal la información que, por su contenido o presentación, induzca a error sobre las características principales del bien, su disponibilidad, el precio o el modo de fijarlo, y también la omisión de información necesaria (Ley 3/1991, arts. 5 y 7, V). Un precio de referencia con su fecha y su aviso visible no engaña. Un aviso enterrado al pie, sí podría.
* **Si el comprador fuera consumidor.** El precio final completo, impuestos incluidos, debe constar en la oferta (TRLGDCU, art. 20.1.c, V). Los precios sin IVA solo son apropiados entre profesionales. Por eso hay que declarar que la venta es solo a empresas.

### 4.2 «Disponibilidad»

OpskrOn no mantiene stock (hoy). La disponibilidad es la del proveedor (ShopNFC anuncia stock y envío en 6 a 10 días laborables, V, 21-11-2026; el plazo de reposición de Seritag no figura en su ficha, V, 28-11-2026). Se verifica **antes de confirmar** el pedido y se deja constancia (captura o correo del proveedor, con fecha). Si la existencia desaparece entre cotización y pedido, el cliente decide entre esperar, cambiar de modelo equivalente o cancelar sin coste, antes de que OpskrOn lo haya pedido.

### 4.3 «Actualización, soporte y garantía los del fabricante o proveedor»

* **Para equipos de terceros revendidos** (tabletas, PDA, terminales): es la regla razonable. OpskrOn no puede prometer más garantía que la que obtiene del fabricante, o la diferencia la asume ella (modelo C, A.2).
* **Pero OpskrOn sigue siendo vendedora.** El vendedor responde de los vicios ocultos aunque los ignore, salvo pacto en contrario (art. 1485, V), y el comprador puede desistir con reembolso de gastos o rebajar el precio (art. 1486, V), con acciones que se extinguen a los seis meses desde la entrega (art. 1490, V). Los pactos son libres si no contravienen ley, moral u orden público (art. 1255, V), pero la responsabilidad por dolo es exigible siempre y su renuncia es nula (art. 1102, V). Una cláusula «la garantía es solo la del fabricante» tiene que respetar ese suelo, y un abogado debe valorar hasta dónde puede limitarse. [ABOGADO]
* **La garantía comercial vincula a quien la ofrece.** Toda garantía comercial es vinculante para el garante en las condiciones de su declaración y de la publicidad asociada (TRLGDCU, art. 127, V). Si el fabricante ofrece siete años de seguridad (Samsung, V, 29-11-2026), esa promesa es suya, no de OpskrOn, siempre que OpskrOn la traslade con exactitud. Lo contrario, prometer en la web más de lo que el fabricante da, la convierte en promesa de OpskrOn.
* **Para lo que programa OpskrOn.** La placa y la tarjeta se compran a un proveedor, se les cargan claves propias y se revenden. La garantía comercial propuesta es de 24 meses, alineada con el proveedor (modelo C, A.4, por definir). La parte de claves y software no es del fabricante y es de OpskrOn.
* **Para el alquiler.** La reposición por avería, el soporte y el borrado remoto son de OpskrOn y van en la cuota (D-106). La nota actual no los menciona. [ABOGADO]

### 4.4 «Intermediaria»

El texto actual dice que OpskrOn gestiona las condiciones del fabricante «como intermediaria». Es una descripción del servicio de gestión de la garantía, no del contrato de compraventa. Para evitar una lectura equivocada, la redacción propuesta (sección 3) deja de usar «intermediaria» y habla de papeles: vendedor, fabricante, quien presta cada garantía.

### 4.5 Quién es consumidor

El perfil de OpskrOn son empresas de servicios, que no son consumidoras. Pero un autónomo que compre a título personal sin vínculo con su actividad, o una asociación sin ánimo de lucro fuera de una actividad empresarial, sí lo son (TRLGDCU, art. 3, V). En ese caso se aplica la responsabilidad del empresario por faltas de conformidad que se manifiesten en tres años desde la entrega de bienes (art. 120, V), la presunción de que ya existían si aparecen en los dos primeros años (art. 121, V), la prescripción de cinco años (art. 124, V) y la acción directa contra el productor (art. 125, V). Decisión necesaria: **restringir la venta a empresas con alta fiscal en actividad económica** y declararlo en las condiciones.

## 5. Proceso completo, paso a paso

La tabla recoge, en cada paso, quién decide, quién responde y qué se documenta.

| N.º | Paso | Qué ocurre | Decide | Responde | Se documenta |
|---|---|---|---|---|---|
| 1 | **Precio de referencia publicado** | La web muestra precios de lista con fecha, sin IVA, con la nota corta y «Pedir cotización». | Propietario (qué ofrece y a qué precio) | OpskrOn, de que lo publicado sea veraz y esté fechado | Versión de `hardware.json` y fecha del precio |
| 2 | **Solicitud del cliente** | El cliente describe sedes, puntos de control, tarjetas, equipos y modalidad (compra o alquiler). Declara ser empresa o profesional. | Cliente | Cliente, de sus datos | Solicitud recibida, datos fiscales, declaración de empresa |
| 3 | **Verificación previa** | OpskrOn consulta al proveedor precio y existencias de cada referencia y comprueba que el modelo de tableta o de PDA trae NFC, Chrome y la versión de sistema exigida. | OpskrOn | OpskrOn, de lo que afirme en la cotización | Captura o correo del proveedor con fecha; ficha del modelo; lista de versiones mínimas |
| 4 | **Cotización con vigencia** | Documento con líneas, precios sin IVA, plazos, régimen (venta o alquiler), garantía de cada línea y vigencia de [15] días (NV). Se acompaña de las condiciones generales. | OpskrOn | OpskrOn | Cotización numerada, versión de las condiciones, fecha de envío |
| 5 | **Aceptación y pedido confirmado** | El cliente acepta por escrito la cotización y las condiciones. Si el precio o la existencia cambiaron, OpskrOn avisa **antes** de confirmar y el cliente elige. Se emite el pedido. | Cliente acepta, OpskrOn confirma | Ambos, desde la confirmación | Aceptación escrita, copia de las condiciones entregadas (Ley 7/1998, art. 5, V), pedido |
| 6 | **Compra al proveedor** | OpskrOn pide al proveedor con las claves de fábrica y sin bloquear la configuración (D-078). | **Propietario** (la compra y el gasto son suyos, D-016) | OpskrOn frente al proveedor | Pedido y factura del proveedor, condiciones de garantía y de devolución del proveedor |
| 7 | **Recepción** | Conteo, comprobación del chip y de las claves de fábrica, lectura de UID, lote y serie. | OpskrOn | OpskrOn | Albarán, lista de UID y de series, resultado de la prueba de recepción (NV) |
| 8 | **Provisión e instalación** | Se cargan claves propias y se instala. Pruebas de aceptación. | OpskrOn | OpskrOn, de la instalación y de la provisión | Hoja de registro de pruebas, fotos, precintos, lote y UID |
| 9 | **Entrega y acta** | Acta de aceptación de instalación con inventario, régimen, garantías y reservas (manual, capítulo 9). | Cliente acepta | Ambos | Acta firmada o aceptada con segundo factor |
| 10 | **Garantía en cadena** | Se registra por unidad el lote, el UID o serie, la fecha de entrega, el proveedor y su plazo. Si falla, se reclama aguas arriba. | OpskrOn | OpskrOn frente al cliente y frente al proveedor | Registro de garantía por unidad |
| 11 | **Devolución o reposición (RMA)** | Apertura del caso, triaje en 2 días laborables (NV), dictamen, reposición con claves ya provisionadas, baja de la pieza antigua con revocación. | OpskrOn dictamina | OpskrOn | Caso, fotos, UID, dictamen, revocación en el libro |
| 12 | **Actualizaciones** | Firmware y sistema operativo de los equipos. Versiones mínimas admitidas y fecha de fin de soporte. | Fabricante publica; OpskrOn fija el mínimo; **cliente instala en lo suyo, OpskrOn en lo alquilado** | Según la tabla de la sección 7 | Matriz de versiones, aviso al cliente, registro de equipos fuera de versión |
| 13 | **Soporte** | Niveles N0 a N3, con severidades y tiempos objetivos (NV). | OpskrOn | OpskrOn | Casos y tiempos |
| 14 | **Fin de vida y residuos** | Retirada del equipo, borrado, tratamiento como RAEE y pilas, destino de las placas que queden en pared. | OpskrOn en alquiler; cliente en venta | Quien figure como productor o distribuidor (sección 8) | Acta de devolución o de retirada, certificado de gestión |

## 6. Garantía en cadena

```
Fabricante del chip o del equipo
   garantía comercial del fabricante (art. 127 TRLGDCU, V, vincula a quien la ofrece)
      |
Proveedor o distribuidor (ShopNFC, un mayorista)
   garantía contractual con OpskrOn: plazo, reposición, reclamación, devolución
      |
OpskrOn (vendedora o arrendadora)
   garantía propuesta de 24 meses para placas y tarjetas (NV), reposición por avería en alquiler
   no debe ser mayor ni más amplia que la del proveedor, o la diferencia la asume OpskrOn
      |
Cliente (empresa o profesional)
   plazo de aviso de 30 días desde que descubre el defecto (propuesta, NV)
   acciones supletorias del Código Civil: seis meses desde la entrega (art. 1490, V)
```

1. **Registro por unidad**, desde la recepción: lote, UID o serie, fecha de entrega, plazo de garantía del proveedor y destino (cliente y sede). El registro técnico de provisión sirve también de registro de garantía (modelo C, A.2).
2. **Acción de repetición.** En consumo, quien ha respondido puede repetir contra el responsable en un año desde que ejecutó la medida correctora (TRLGDCU, art. 125, V). En el comercio entre empresas, el plazo y la acción dependen del contrato con el proveedor, y conviene pactarlo por escrito. [ABOGADO]
3. **Plazo de aviso del cliente.** El plazo de treinta días propuesto es más corto que los seis meses del art. 1490. Entre profesionales cabe pactar plazos distintos (art. 1255, V), pero su incorporación exige que las condiciones se entreguen y se acepten y sean legibles y claras (Ley 7/1998, arts. 5 y 7, V). [ABOGADO]
4. **Exclusiones razonables:** vandalismo, mal uso o instalación fuera de las instrucciones, desgaste normal, manipulación del chip o de las claves, fuerza mayor y daños consecuentes con tope. No pueden excluir el dolo (art. 1102, V). La exclusión de la negligencia grave debe revisarla el abogado. [ABOGADO]

## 7. Actualizaciones de firmware y de sistema operativo

| Aparato | Quién actualiza | Quién fija el mínimo | Qué se informa |
|---|---|---|---|
| Móvil o tableta **propios** del cliente | El cliente o el trabajador | OpskrOn: Android 10 o superior con parches vigentes y Chrome actualizado (propuesta, NV); iPhone XS o posterior (R) | Requisitos mínimos antes de la contratación. Si el aparato queda por debajo, se declara no soportado para esa modalidad y se usa el QR |
| Equipo **vendido** (tableta, terminal, PDA) | El cliente. OpskrOn avisa de versiones mínimas y de vulnerabilidades graves de las que tenga noticia | OpskrOn, en su matriz de versiones | La fecha de fin de soporte de seguridad del fabricante, cuando la ficha la declara (Samsung XCover7: hasta siete años, V, 29-11-2026) |
| Equipo **alquilado** o en préstamo | OpskrOn, que lo gestiona | OpskrOn | Calendario de actualizaciones y ventana de mantenimiento |
| Chip de la placa (NTAG 424 DNA) | No se actualiza: es un chip pasivo sin firmware actualizable | No aplica | Si el chip se declara obsoleto, se reprovisiona o se sustituye (NV) |
| Aplicación de OpskrOn (PWA y app nativa) | OpskrOn | OpskrOn | Versión mínima admitida |

Reglas:

1. **Un equipo fuera de versión no lleva la responsabilidad del fabricante.** Si el cliente mantiene una tableta vendida con un sistema sin parches, el riesgo es suyo. OpskrOn avisa por escrito y puede dejar de dar de alta equipos por debajo del mínimo.
2. **Sin soporte del fabricante, no hay garantía de OpskrOn sobre lo que el fabricante ya no sostiene.**
3. **Reglamento de Ciberresiliencia (R).** Las obligaciones de notificación de vulnerabilidades y de incidentes se aplican desde el 11 de septiembre de 2026 y el resto desde el 11 de diciembre de 2027. Si OpskrOn revende hardware sin marca propia, el impacto directo es menor, pero conviene pedir al fabricante su plan de cumplimiento (modelo C, D.3). Si pone su marca, asume obligaciones de fabricante (RD 188/2016, art. 13, V el 21-11-2026 en el modelo C).
4. **Software, ¿producto?** La nueva Directiva (UE) 2024/2853 trata el software, incluido el servido, como producto a efectos de responsabilidad por daños y se aplica a los productos puestos en el mercado después del 9 de diciembre de 2026 (R, modelo C). Su alcance entre empresas debe revisarlo el abogado. [ABOGADO]

## 8. Normas que parecen aplicables, con marca

### 8.1 Garantías de bienes y compraventa

| Norma | Qué dice, en lo que importa | Aplica a | Marca |
|---|---|---|---|
| **Código Civil, arts. 1262, 1445, 1450** (BOE-A-1889-4763) | Consentimiento por oferta y aceptación. Compraventa: entrega de cosa determinada por precio cierto. Perfección con acuerdo en cosa y precio | Toda venta, también entre empresas | V |
| **Código Civil, arts. 1484, 1485, 1486 y 1490** | Saneamiento por defectos ocultos, aunque el vendedor los ignore salvo pacto; desistir o rebajar el precio; acciones que se extinguen a los seis meses desde la entrega | Comprador que usa el bien en su actividad (marco supletorio B2B) | V |
| **Código Civil, arts. 1101, 1102, 1124, 1255** | Daños por dolo, negligencia o morosidad; el dolo es exigible siempre y su renuncia es nula; resolución por incumplimiento; libertad de pactos con límites | Todo contrato | V |
| **Código de Comercio, arts. 325, 336 y 342** | Compraventa mercantil solo si se compra para revender; reclamación de defectos de calidad en cuatro días y de vicios internos en treinta | Instaladores o distribuidores que revendan, no el cliente final | V el 21-11-2026 (modelo C), no releído hoy |
| **TRLGDCU (RDLeg 1/2007), art. 3** (BOE-A-2007-20555) | Consumidor: persona física con propósito ajeno a su actividad, y entidades sin ánimo de lucro fuera de una actividad empresarial | Define cuándo no vale la nota B2B | V |
| **TRLGDCU, arts. 114, 115, 118, 119, 120, 121, 124, 125** | Garantía legal de bienes al consumidor: conformidad, reparación o sustitución, rebaja o resolución, tres años desde la entrega, presunción de dos años, prescripción de cinco años, acción contra el productor | Solo ventas a consumidores. Texto vigente desde el 1-1-2022 (RDL 7/2021) | V |
| **TRLGDCU, art. 127** | Garantías comerciales vinculantes para el garante en sus condiciones y publicidad | Garantía del fabricante o de OpskrOn, si es comercial | V |
| **TRLGDCU, arts. 20 y 60** | Información en ofertas comerciales y previa al contrato, incluido el precio final completo con impuestos | Ofertas a consumidores | V |
| **Ley 7/1998 de Condiciones Generales (BOE-A-1998-8789), arts. 5, 7 y 8** | Las condiciones generales se incorporan si se aceptan y se entregan; no se incorporan las ilegibles o ambiguas; nulidad de las que contradigan una norma imperativa. Las cláusulas abusivas se relacionan con consumidores | Condiciones predispuestas de OpskrOn, también entre empresas | V |
| **Ley 3/1991 de Competencia Desleal (BOE-A-1991-628), arts. 5, 7 y 20** | Actos de engaño sobre precio, disponibilidad y características; omisiones engañosas | Publicidad y notas de precio | V |
| **Directiva (UE) 2019/771** | Garantía de bienes a consumidores, transpuesta al TRLGDCU por el RDL 7/2021 | Solo consumo | R (la modificación del TRLGDCU por el RDL 7/2021 sí es V, por la nota del art. 115) |

### 8.2 Consumidores frente a empresas, y productos defectuosos

| Norma | Qué dice | Aplica a | Marca |
|---|---|---|---|
| **TRLGDCU, libro III, arts. 129 a 146** | Responsabilidad del productor por daños personales y por daños materiales a bienes de uso privado, causados por productos defectuosos; prueba del defecto, daño y causalidad a cargo del perjudicado; franquicia de 500 € en daños materiales; prescripción de tres años; extinción a los diez años de la puesta en circulación; el proveedor responde como productor si suministró a sabiendas del defecto | Daños a personas o a bienes de uso privado. Una empresa que usa un equipo profesional queda en su mayor parte fuera (art. 129.1, V), aunque un trabajador dañado sí podría estar dentro | V |
| **Directiva (UE) 2024/2853** | Nueva responsabilidad por productos defectuosos, que incluye el software. Aplicable a productos puestos en el mercado desde el 9-12-2026 | Hardware y software de OpskrOn. Estado de transposición en España no comprobado | R, NV su transposición |

### 8.3 Residuos de aparatos eléctricos y electrónicos (RAEE)

| Norma | Qué dice | Aplica a | Marca |
|---|---|---|---|
| **RD 110/2015** (BOE-A-2015-1762), **art. 3.a** | AEE: aparatos que para funcionar necesitan corriente eléctrica o campos electromagnéticos, con tensión nominal no superior a 1.000 V CA o 1.500 V CC | Lectores, tabletas y PDA son AEE. Una placa NFC pasiva, que se alimenta del campo del lector, no se puede descartar [ABOGADO] | V |
| **RD 110/2015, art. 3.h** | Productor: quien esté establecido en España y fabrique AEE con su marca, o los **revenda bajo su propia marca**, o se dedique profesionalmente a **introducir en el mercado español AEE de terceros países o de otro Estado miembro**, o venda a distancia desde el extranjero a España. No es productor quien solo presta financiación, incluido el alquiler, salvo que sea productor en alguno de esos supuestos | OpskrOn sería productor si pone su marca o si importa o introduce profesionalmente equipos de otro Estado miembro o de un tercer país (por ejemplo, de Seritag o de GoToTags). Su aplicación al caso concreto es opinión [ABOGADO] | V el texto, NV la aplicación |
| **RD 110/2015, art. 3.k y 3.l** | Distribuidor: quien comercializa un AEE. Un AEE que puede usarse en hogares y en otros ámbitos se considera RAEE doméstico al hacerse residuo | OpskrOn como distribuidor; los lectores y tabletas de uso mixto | V |
| **RD 110/2015, art. 7** | El productor marca los AEE con el símbolo del contenedor tachado, de forma visible, indeleble y legible, y con una marca de puesta en el mercado posterior a agosto de 2005 | Si OpskrOn es productor | V |
| **RD 110/2015, art. 11** | El distribuidor solo comercializa AEE de productores con número del Registro Integrado Industrial y difunde la información de recogida de RAEE, también en la web de venta a distancia | OpskrOn como distribuidor | V |
| **RD 110/2015, art. 22** | Al vender un nuevo AEE doméstico, el distribuidor acepta gratis la entrega de un RAEE equivalente | Ventas de AEE domésticos | V |
| **RD 110/2015, art. 26** | Los productores organizan la recogida separada de los RAEE profesionales, y productores y usuarios profesionales pueden pactar otra organización | Equipos vendidos a empresas. El pacto puede constar en las condiciones | V |

### 8.4 Pilas y baterías

| Norma | Qué dice | Aplica a | Marca |
|---|---|---|---|
| **RD 106/2008** (BOE-A-2008-2387), **arts. 1, 2 y 5** | Se aplica a todo tipo de pilas, acumuladores y baterías, independientemente de su forma, volumen, peso, composición o uso. El productor se hace cargo de la recogida y gestión de las que ponga en el mercado, por sistemas individuales o colectivos de responsabilidad ampliada (arts. 7 a 9). Vigente, sin derogación según los metadatos del BOE | Tabletas, móviles, PDA y lectores con batería | V |
| **RD 106/2008, art. 17** | Los fabricantes de aparatos con pilas o acumuladores los diseñan para que puedan extraerse con facilidad, salvo razones de seguridad, rendimiento, orden médico o integridad de datos; incluyen instrucciones claras de extracción | Equipos con batería | V |
| **Reglamento (UE) 2023/1542 de baterías** | Sustituye el régimen de baterías de la UE, con extraibilidad de las baterías portátiles incorporadas en aparatos y obligaciones de información y de diligencia. El repositorio anota baterías selladas desde el 18-02-2027 | Equipos con batería comercializados en la UE | R, no releído hoy: EUR-Lex devolvió un reto de acceso que impidió descargarlo. NV el alcance a un revendedor |
| **Ley 22/2011 de residuos y suelos contaminados** | El RD 106/2008 se apoya en ella para la responsabilidad ampliada del productor | Marco general | V como remisión del RD 106/2008. Si fue sustituida por una ley posterior, NV |

### 8.5 Equipos radioeléctricos, ciberseguridad y datos

| Norma | Qué dice | Aplica a | Marca |
|---|---|---|---|
| **Directiva 2014/53/UE y RD 188/2016** | Comercialización de equipos radioeléctricos: marcado CE, declaración de conformidad, obligaciones de fabricante, importador y distribuidor. Una etiqueta pasiva puede o no ser equipo radioeléctrico según la posición que se adopte | Lectores NFC alimentados y terminales: sí. Placa pasiva: discutido | V el 21-11-2026 (texto en el modelo C), R las posiciones sobre la placa pasiva. Se pide al fabricante su declaración |
| **Reglamento (UE) 2024/2847 de ciberresiliencia** | Obligaciones para productos con elementos digitales | Hardware con firmware o software que lo acompañe | R |
| **RGPD y LOPDGDD** | Responsable el cliente; OpskrOn encargada | Datos de personas trabajadoras | R, fuera del alcance de esta nota |

## 9. Reparto de responsabilidades y decisiones, en una tabla

| Cuestión | Decide | Responde | Nota |
|---|---|---|---|
| Qué se ofrece, a qué precio y con qué margen | Propietario | OpskrOn | D-106 y D-016 |
| Comprar el hardware y gastar | Propietario | OpskrOn | `docs/APRENDIZAJES.md`: el equipo no compra |
| Texto de la nota y de las condiciones | Propietario con el abogado | OpskrOn | Entre profesionales, incorporación por entrega y aceptación |
| Verificar precio y existencias antes de confirmar | OpskrOn | OpskrOn | Con constancia del proveedor |
| Elegir modelo de tableta o PDA | Cliente, con la recomendación de OpskrOn | OpskrOn, de lo que recomienda; fabricante, de su ficha | Solo modelos probados con una placa real (D-024) |
| Instalar y probar | OpskrOn | OpskrOn | Acta de aceptación |
| Aceptar la instalación | Cliente | Cliente | Gracia de arranque (manual, capítulo 7) |
| Garantía de equipos de terceros | Fabricante o proveedor | Fabricante en su garantía comercial; OpskrOn como vendedora, con el suelo del Código Civil | Registro de garantía por unidad |
| Garantía de placas y tarjetas programadas | OpskrOn (propuesta de 24 meses) | OpskrOn | Alineada con el proveedor |
| Reposición en alquiler | OpskrOn | OpskrOn | Incluida en la cuota |
| Vandalismo, pérdida y robo | Cliente en venta; contrato en alquiler (valor de rescate) | Cliente | Fuera de garantía |
| Actualizaciones de lo vendido | Cliente | Cliente | OpskrOn avisa de mínimos |
| Actualizaciones de lo alquilado | OpskrOn | OpskrOn | |
| Claves criptográficas | OpskrOn | OpskrOn | D-007, D-078 |
| Cumplimiento laboral del cliente | Cliente | Cliente | OpskrOn es una herramienta de trazabilidad |
| Protección de datos | Cliente es responsable; OpskrOn encargada | Cada uno en su papel | Contrato de encargo |
| RAEE, pilas y marcado | Quien figure como productor o distribuidor | Esa persona | Evitar la marca propia y las importaciones directas, hasta que haya asesor |
| Marcado CE y declaración UE de conformidad | Fabricante | Fabricante; OpskrOn, que verifica y conserva copia como distribuidor | RD 188/2016 |

## 10. Lo que es opinión del abogado y lo que no

**Solo opinión de OpskrOn, para el abogado [ABOGADO]:**

1. Si «intermediaria» puede mantenerse en alguna forma o debe retirarse, y cómo se redacta el papel de OpskrOn de vendedora y arrendadora.
2. Hasta dónde puede limitarse la garantía de un vendedor profesional con condiciones generales, qué se entiende por «comprador perito» (art. 1484), y si el plazo de aviso de 30 días es admisible frente a los seis meses del art. 1490.
3. Si el precio publicado con la calculadora es una invitación a ofertar y no una oferta, y qué hace falta para que lo sea.
4. Si hay que restringir la venta a profesionales y cómo se acredita, y qué se hace con un autónomo o una entidad sin ánimo de lucro.
5. Si una placa NFC pasiva es AEE y equipo radioeléctrico, y cuándo OpskrOn sería productor de AEE o de pilas: por poner su marca, por importar o por la introducción profesional desde otro Estado miembro.
6. Cómo trata el RAEE y las baterías el alquiler con custodia, y quién organiza la recogida al devolver el equipo.
7. Si el Reglamento de baterías y la Directiva 2024/2853 llegan a un revendedor de equipos sin marca propia, y si España ha transpuesto la segunda.
8. El tratamiento fiscal de venta y alquiler, que corresponde a la gestoría.

**Lo que conviene hacer ya, sin esperar al abogado:** retirar la palabra «intermediaria» de la redacción pública cuando el propietario lo decida, separar en la nota lo de terceros de lo propio, cambiar «almacén» por «existencias del proveedor», fijar el proceso de cotización con verificación antes de confirmar y llevar el registro de garantía por unidad.

## 11. Fechas con efecto próximo (R)

* **11-09-2026:** empezaron a aplicarse las obligaciones de notificación del Reglamento de Ciberresiliencia.
* **09-12-2026:** la Directiva (UE) 2024/2853 se aplica a los productos puestos en el mercado desde esa fecha. Ya ha pasado.
* **18-02-2027:** baterías selladas, según el repositorio. NV hasta leer el Reglamento.
* **11-12-2027:** régimen principal del Reglamento de Ciberresiliencia.
* **2027:** factura electrónica y VeriFactu, pendientes de gestoría.

## Qué sigue sin respuesta del propietario

1. Aprobar la redacción de la nota corta y larga de la sección 3 para que el equipo cambie `sitio/messages/es.json` y las condiciones.
2. Decidir si se vende solo a empresas y profesionales, y cómo se acredita.
3. Decidir el plazo de vigencia de la cotización (propuesta de 15 días), el plazo de aviso de defectos (30 días) y la garantía propia de placas y tarjetas (24 meses).
4. Decidir si se evita la marca propia y las importaciones directas de equipos mientras no haya asesor de producto y de residuos.
5. Enviar al abogado las preguntas de la sección 10 junto con `docs/abogado/PREGUNTAS_NUEVAS.md`.

Lo que no se pudo comprobar: el texto del Reglamento (UE) 2023/1542 y de la Directiva (UE) 2024/2853 (EUR-Lex no respondió), el estado de su transposición, el texto vigente del Código de Comercio y de la Directiva de equipos radioeléctricos más allá de lo leído el 21-11-2026 por otro documento, el tratamiento fiscal, y la herramienta de consulta jurídica (Jurisprudenciator) pidió autenticación personal que no se puede dar desde esta sesión, de modo que la lectura se hizo directamente del BOE.
