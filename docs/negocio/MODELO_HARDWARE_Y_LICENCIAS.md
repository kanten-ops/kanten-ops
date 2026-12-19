# Modelo comercial de hardware y licencias de OpskrOn

Versión 0.1, 19 de diciembre de 2026, propuesta para decisión del propietario. Responde a las preguntas del propietario sobre varias sedes de una misma empresa, venta y alquiler de hardware, el kiosco dentro del modelo y la licencia sin pagos recurrentes. El propietario decide el negocio: este documento propone fórmulas, las calcula con las fuentes leídas y deja construido en el sitio todo lo que se puede construir sin esperar a esa decisión. Las cifras del sitio salen de `sitio/src/datos/hardware.json` y se cambian en ese archivo.

**Marcas.** V: leído en la fuente el 19-12-2026. R: dato de un extracto de buscador o de un documento del repositorio que no se pudo abrir en la fuente. NV: propuesta o estimación de OpskrOn sin contrastar. Los costes de compra son los del repositorio (D-016, `docs/VISION_HARDWARE.md`, `docs/PLAN_NEGOCIO_Y_PRODUCTO.md`) y los precios que salen de ellos son propuestas.

## 1. Recomendación en una página

1. **Varias sedes: un solo producto y un solo sitio.** La empresa firma un contrato marco con un anexo por sede. El software se cobra por trabajador activo, como hoy. El hardware y la instalación se cobran por sede y por punto de control. No hace falta otro producto ni otra web. El sitio ya incluye el bloque «Instalación en varias sedes» con una calculadora en `/es/servicios/hardware/`, enlazada desde `/es/probar/` y `/es/precios/`.
2. **Qué se vende, qué se alquila y qué trae el cliente.** Se venden placas NFC, tarjetas y soportes, porque cuestan entre 1 y 5 euros, no se devuelven y pierden su valor si cambian de manos. Se alquilan terminales, tabletas de sede y PDA, porque tienen valor, claves de dispositivo y borrado remoto, y OpskrOn los custodia por contrato. El móvil personal y la tableta propia son gratuitos y siguen siendo la vía por defecto.
3. **Licencia sin pagos recurrentes: prepago plurianual con precio congelado.** Una licencia de uso de 60 meses que se paga una vez, a 42 meses de precio de lista (30 % de descuento), con el plan y el número de trabajadores fijados por contrato. No se recomienda la licencia perpetua con mantenimiento: en un servicio alojado, el mantenimiento obligatorio es una cuota recurrente con otro nombre.
4. **Alquiler de equipos con permanencia de 24 o 36 meses.** La cuota sale de una fórmula que cubre amortización, financiación, reposición, soporte y un margen del 25 %. Con una tableta de 300 euros de coste sale a 26 euros al mes a 24 meses y a 20,50 euros a 36 meses.
5. **Quién es dueño de qué.** El cliente es dueño de sus datos, de las placas, las tarjetas y los soportes que compró. OpskrOn es dueña del software, de los equipos alquilados y de las claves criptográficas de las placas, que custodia y revoca por defecto al terminar la relación (D-007 y D-078).

## 2. Qué dice el mercado

Se leyeron las fuentes públicas que dan precios. Ninguna es un proveedor español de fichaje con lista pública de hardware, de modo que sirven para fijar órdenes de magnitud y no precios a copiar.

| Dato | Fuente | Marca |
|---|---|---|
| Terminal RFID o de tarjeta: de 100 a 400 euros; huella o facial: de 200 a 1.500. Instalación física: de 80 a 250 euros. Mantenimiento del hardware: de 40 a 120 euros al año. Suscripción: de 0 a 2 euros por empleado con terminal RFID. | Guía de precios de combohr.com, leída el 19-12-2026 | V |
| Ejemplo de una pyme de 25 empleados en 3 locales: unos 1.200 euros de hardware más 60 euros al mes con biométricos, frente a 0 euros de hardware y unos 75 euros al mes con una aplicación en la nube. Punto de equilibrio en torno a 18 meses. | Misma guía | V |
| Alquiler de relojes de UKG (Kronos) por revendedores locales: de 100 a 140 dólares al mes por equipo. Alquiler de relojes biométricos de ADP: de 240 a 260 dólares al mes, con un precio de compra de más de 5.000 dólares por unidad. Contrato de cinco años, con soporte y montaje incluidos en la cuota. Casi nunca hay opción de compra y el equipo se devuelve al terminar. | Blog de TimeTrex, leído el 19-12-2026. Es un competidor que vende la alternativa y las cifras no citan fuente primaria | V para lo que dice la página, NV para las cifras |
| Reloj de pared a la venta por 2.475 dólares más 200 al año de mantenimiento, o en alquiler a 99 dólares al mes. | Extracto de buscador de la página de relojes de Netchex. Al abrir la página no mostraba precios | R |
| Reloj de 995 dólares alquilado a 40 dólares al mes, con parte de las cuotas del primer año acreditada a la compra. | Extracto de buscador de una política de relojes de un cliente del sector hotelero. La página dio 403 al abrirla | R |
| Sesame HR no suministra tarjetas NFC: el cliente las compra aparte, y la tableta debe llevar NFC. Algunos iPad no lo llevan. | Ayuda de Sesame, leída el 19-12-2026 | V |
| Mantenimiento de licencias perpetuas: «usualmente del 20 al 25 por ciento del precio neto de licencia al año». SAP pasó del 17 al 22 %. | Artículo de CIO de abril de 2008, leído el 19-12-2026. Es antiguo y es de software de empresa tradicional | V |
| Otras referencias de mantenimiento: 15 % (Aquaveo), 10 % (cláusula modelo de la contratación pública de Virginia), 25 % (RealityCapture). | Extractos de buscador | R |
| Software de fichaje: de 2 a 28 dólares por usuario y mes (Capterra). Factorial desde 5,5 euros por persona, Woffu Lite desde 1,5 y Sesame desde 4,75. | Extractos de buscador | R |

Tres conclusiones salen de esa tabla. La primera: el alquiler de relojes cuesta entre el 4 y el 5 % del precio de compra por mes, con contratos de cinco años, porque el equipo es caro y la cuota incluye montaje y mantenimiento. La segunda: el mercado separa el software, que se cobra por empleado, del hardware, que se compra o se alquila aparte, y a menudo el cliente paga las tarjetas por su cuenta. La tercera: la «licencia perpetua» del mercado trae siempre un mantenimiento anual del 10 al 25 %, es decir, un pago recurrente.

## 3. Costes de compra de partida

| Artículo | Coste de ejemplo | Origen | Marca |
|---|---|---|---|
| Pegatina NTAG 424 DNA de 22 mm | 0,88 € (50 unidades) | D-016, ShopNFC leído el 25-11-2026 | V |
| Disco antimetal NTAG 424 DNA de 22 mm | 1,22 € (50 unidades) | D-016 | V |
| Tarjeta PVC personal | 0,95 € (tramo de 200 unidades) | Plan de negocio, sección 5 | V |
| Soporte o cubierta de pared | 2,50 € | Estimación | NV |
| Etiqueta QR impresa de respaldo | 0,40 € | Estimación | NV |
| Móvil o tableta Android con NFC | De 300 a 750 € | `VISION_HARDWARE.md`, estudio de hardware | V |
| Terminal fijo con lector de tarjeta | De 299 a 743 € | Mismo estudio | V |
| PDA rugerizada de gama baja | 400 € en el ejemplo, de 100 a 450 € en el plan | Plan de negocio, sección 5 | S del plan, NV aquí |
| Lector de provisión (interno) | 44,96 y 48,30 € | D-016 | V |
| Carga de claves por el proveedor | 500 € una vez, que no se paga (D-078) | D-078 | V |

Los ejemplos de coste que usan las fórmulas son: kit de placa antimetal 4,12 euros (disco, soporte y QR), placa adhesiva 1,28 (pegatina y QR), tarjeta 0,95, tableta con NFC 300, terminal fijo 350 y PDA 400.

## 4. Fórmulas de precio

### 4.1 Venta

`precio de venta = coste × (1 + margen)`, redondeado hacia arriba a 0,50 € en consumibles y a 5 € en equipos.

| Familia | Margen sobre coste | Razón |
|---|---|---|
| Placas, tarjetas y soportes | 150 % | El coste unitario es de 1 a 4 euros y el precio debe cubrir la grabación de claves por OpskrOn, el envío, la reposición de errores y la garantía. Un margen alto sobre un coste bajo sigue dando precios de pocos euros. |
| Terminales, tabletas y PDA vendidos | 30 % | Es reventa de un aparato de terceros con garantía del fabricante. Es el margen de un distribuidor sin valor añadido propio. |

Resultado con los costes de ejemplo:

| Artículo | Coste | Precio de venta | Margen bruto sobre precio |
|---|---|---|---|
| Placa NFC antimetal con soporte y QR | 4,12 € | 10,50 € | 61 % |
| Placa NFC adhesiva con QR | 1,28 € | 3,50 € | 63 % |
| Tarjeta personal NFC | 0,95 € | 2,50 € | 62 % |
| Tableta Android con NFC | 300 € | 390 € | 23 % |
| Terminal fijo con lector de tarjeta | 350 € | 455 € | 23 % |
| PDA rugerizada con escáner | 400 € | 520 € | 23 % |

### 4.2 Alquiler con permanencia

`cuota mensual = 1,25 × ( C / N + C × 12 % / 12 + C × 10 % / 12 + 2,50 )`, redondeada hacia arriba a 0,50 €, donde `C` es el coste de compra, `N` los meses de permanencia, el 12 % anual es el coste de financiar el equipo, el 10 % anual es la reserva por avería, pérdida o robo, 2,50 euros mensuales son el soporte y la gestión del equipo, y el factor 1,25 es un margen del 25 % sobre esos costes.

| Equipo | Coste | Cuota a 24 meses | Cuota a 36 meses | Porcentaje mensual sobre el coste (24 y 36) |
|---|---|---|---|---|
| Tableta Android con NFC | 300 € | 26,00 € | 20,50 € | 8,7 % y 6,8 % |
| Terminal fijo con lector de tarjeta | 350 € | 29,50 € | 23,50 € | 8,4 % y 6,7 % |
| PDA rugerizada con escáner | 400 € | 33,50 € | 26,50 € | 8,4 % y 6,6 % |

La cuota de OpskrOn es mayor en porcentaje que la del mercado, que ronda el 4 o el 5 % (sección 2), por una razón de escala: los relojes del mercado cuestan más de mil dólares y la cuota carga con los mismos costes fijos de soporte, envío y gestión. Con una permanencia de 60 meses como la del mercado, la misma fórmula daría un 5,4 % mensual para la tableta. Por eso conviene mantener 24 y 36 meses y no alargarlos para parecerse al mercado: el cliente pequeño prefiere un compromiso corto y el riesgo de OpskrOn queda acotado.

**Lo que incluye la cuota.** Custodia y propiedad de OpskrOn, acta de entrega, reposición por avería, revocación y borrado remoto de los datos de la aplicación y soporte del equipo. No incluye la instalación, que se cobra aparte, ni el software.

**Valor de rescate.** Si el equipo no se devuelve, se cobra `precio de venta × máx(25 %, 1 − meses cumplidos / 36)`. Una tableta de 390 euros vale 260 euros al mes 12, 130 al mes 24 y 97,50 desde el mes 36. Es la cifra que cubre la pérdida o el robo sin penalizar al cliente que cumple.

**Propiedad.** No hay opción de compra por defecto, en línea con D-007 y con el mercado leído en la sección 2: la custodia es lo que protege las claves y el borrado remoto. Si el propietario quiere ofrecerla, la fórmula natural es vender el equipo por el valor de rescate de ese mes.

### 4.3 Economía del alquiler para OpskrOn

Con una tableta de 300 euros a 26 euros al mes y 24 meses de permanencia, OpskrOn ingresa 624 euros. Los costes son 300 de compra, 72 de financiación, 60 de reserva y 60 de soporte, es decir, 492 euros, y el resultado bruto es de 132 euros por equipo, un 21 % de la facturación. Recupera la inversión al mes 12 si cobra a tiempo. El riesgo está en el capital inmovilizado: 100 tabletas son 30.000 euros que no están en caja. Se propone limitar el capital en equipos alquilados a un máximo equivalente a doce meses de la facturación recurrente de software, y financiar lo que exceda con un renting bancario. NV.

## 5. Varias sedes de una misma empresa

La respuesta es una estructura, no un producto nuevo.

| Dimensión | Qué se cobra | Cómo |
|---|---|---|
| Trabajadores activos | Software | Precio por trabajador y mes de `precios.json`, con la facturación mínima del plan. Sin cargo por sede. |
| Sedes | Instalación y envío | 90 € por visita presencial y 8 € de envío por sede. A partir de 3 sedes se bonifica el 10 % de la instalación y desde 10 sedes el 15 %. |
| Puntos de control | Placas e instalación | Precio de la placa elegida y 15 € por punto instalado en la visita. |
| Tarjetas | Venta | 2,50 € por tarjeta personal. |
| Equipos | Venta o alquiler | Precios de la sección 4, por unidad y sede. |

La empresa firma un contrato marco único con un anexo por sede. Si las sedes son sociedades distintas de un mismo grupo, el nivel de grupo ya diseñado (D-095 a D-098) aporta la vista agregada y la facturación consolidada. El sitio no necesita otra web: el bloque «Instalación en varias sedes» de `/es/servicios/hardware/` calcula el total puntual y la cuota mensual con sedes, puntos de control, tarjetas, equipos, modalidad de compra o alquiler e instalación.

**Ejemplo.** Empresa de limpieza con 5 sedes, 4 puntos de control por sede con placa antimetal, 60 tarjetas y una tableta por sede, con instalación presencial. Las cifras son un ejemplo de la fórmula y no una oferta.

| Concepto | Compra | Alquiler a 24 meses |
|---|---|---|
| 20 placas antimetal a 10,50 € | 210,00 € | 210,00 € |
| 60 tarjetas a 2,50 € | 150,00 € | 150,00 € |
| 5 tabletas | 1.950,00 € | 130,00 € al mes |
| Instalación: 5 visitas de 90 € y 20 puntos de 15 €, con un 10 % de bonificación | 675,00 € | 675,00 € |
| Envío: 5 sedes a 8 € | 40,00 € | 40,00 € |
| **Total puntual** | **3.025,00 €** | **1.075,00 €** |
| **Cuota mensual del hardware** | 0 € | **130,00 €** |
| Coste a 36 meses | 3.025,00 € | 5.755,00 € |

Con 60 trabajadores en Profesional, el software de ese cliente es de 192 euros al mes a precio de lista. La compra del hardware equivale a unos 16 meses de esa cuota. El alquiler ahorra 1.950 euros de caja al inicio y a cambio cuesta unos 2.700 euros más en 36 meses, que pagan la reposición, el soporte y el borrado remoto. Es la comparación que se le enseña al cliente.

## 6. Kiosco y dispositivos fijos dentro del modelo

El kiosco interior con NFC es el modelo de captura 2 y el nivel comercial Industrial (`CLAUDE.md`, sección 7), y sigue dentro del modelo. Cabe en las tres formas: el cliente aporta su tableta Android con NFC, que no cuesta nada; OpskrOn vende la tableta o el terminal fijo con soporte; o los alquila con custodia. La instalación en sede se cobra como instalación presencial, con la fórmula de la sección 5. La PDA rugerizada del nivel Gestionado sigue el mismo criterio y es la que más justifica el alquiler, por su precio y su riesgo de pérdida. El terminal propio con marca de OpskrOn y el nodo de ancla local siguen como horizontes H2 y H3 de `VISION_HARDWARE.md`, sin precio.

## 7. Licencia sin pagos recurrentes

El cliente que pide «pagar una vez» quiere previsibilidad y propiedad. OpskrOn necesita cubrir un coste que no se detiene: alojamiento, base de datos, soporte y las actualizaciones de convenio y de normativa. El plan de negocio estima un coste variable de entre 0,06 y 0,20 euros por trabajador y mes, y un margen bruto del 93 al 95 % en las líneas L1 a L4 (plan, sección 6, S). Se comparan tres fórmulas.

| Fórmula | Cómo funciona | Pagos recurrentes | Riesgo para OpskrOn | Veredicto |
|---|---|---|---|---|
| Licencia perpetua con mantenimiento obligatorio | Pago único más del 15 al 25 % anual (sección 2) | Sí, aunque se llame mantenimiento | Bajo, pero engaña al cliente | No recomendada |
| Prepago plurianual con precio congelado | Un único pago por 60 meses de uso del plan y del cupo de trabajadores contratados | No durante el plazo | Obligación de servir cinco años con coste que puede subir | Recomendada |
| Suscripción anual o trienal actual | Pago por adelantado de 12 o 36 meses con descuento | Cada año o cada tres años | Mínimo | Se mantiene como camino principal |

**Fórmula recomendada.** `pago único = 42 × precio mensual de lista × trabajadores del cupo`, para un plazo de 60 meses, con un 30 % de descuento sobre el precio de lista (en la trienal es el 25 %). El cupo de trabajadores y el plan quedan fijados en el contrato; los trabajadores adicionales se cobran al precio de lista vigente, prorrateado; el precio por trabajador queda congelado durante los 60 meses. El descuento tiene una justificación financiera: pagar 60 mensualidades de una cuota con un 8 % anual de descuento equivale a unas 49 mensualidades en valor de hoy, y se concede un tramo adicional de 7 mensualidades por el compromiso y por evitar la baja. El resultado deja un ingreso equivalente de 0,70 veces el precio de lista, que sigue muy por encima del coste variable estimado. NV: el descuento es una propuesta y el coste variable procede de estimaciones del plan.

**Ejemplo.** Una empresa con 60 trabajadores en Profesional paga 42 × 3,20 × 60 = 8.064 euros una sola vez por cinco años. La suscripción mensual a precio de lista costaría 11.520 euros en el mismo plazo. El equivalente mensual es de 134,40 euros frente a 192.

**Qué conserva el cliente.**

1. **Sus datos.** Pueden exportarse en cualquier momento con las funciones de exportación, y al terminar el servicio se conservan el plazo que fije la ley o el contrato y después se borran. Es lo que dicen los términos del servicio.
2. **Su hardware.** Placas, tarjetas y soportes comprados son suyos. Funcionan mientras el servicio las reconoce, y las claves se revocan por defecto al salir el cliente. Transferirlas a otra persona o depositarlas con un tercero exige una decisión escrita aparte (D-007).
3. **Garantías del prepago.** Si OpskrOn termina el servicio por su iniciativa, devuelve el prorrateo de los meses no consumidos. Se propone una cláusula de continuidad, que incluya la entrega de los datos y un plazo de aviso. Ambas cosas se redactan con el abogado antes del primer contrato y se suman a su lista de preguntas.

**Qué no se promete.** Una licencia de uso no es la propiedad del software. No hay código fuente ni instalación propia: el servicio es alojado. El plazo de 60 meses incluye todas las actualizaciones, también las legales, que son un coste de OpskrOn.

## 8. Qué es mejor para el cliente y para OpskrOn

| Interés | Compra de placas y tarjetas | Alquiler de equipos | Prepago de 60 meses |
|---|---|---|---|
| Cliente | Poca inversión, es suyo | No inmoviliza caja y no se ocupa de averías | Una sola factura y un precio fijo |
| OpskrOn | Margen alto sobre cifras pequeñas | Ingreso mensual, control del equipo y de las claves | Caja por adelantado y menos bajas |
| Riesgo | Placa sin servicio queda inerte | Capital inmovilizado y pérdida de equipos | Coste futuro por encima del previsto |
| Regalo que se evita | Ninguno: se cobra con margen | La reposición y el soporte van en la cuota | El descuento se limita al valor del dinero adelantado más un incentivo acotado |

La recomendación evita tanto el regalo como el exceso de precio. No se regala software con el hardware ni hardware con el software: cada pieza tiene su precio, y la modalidad plurianual es el único descuento por compromiso. Para que no resulte caro al cliente, se mantiene el camino gratuito: móvil personal, tableta propia y QR de respaldo.

## 9. Lo que se construyó en el sitio

* `/es/servicios/hardware/`, reconstruida con el modelo anterior, con el bloque «Instalación en varias sedes» y su calculadora.
* `sitio/src/datos/hardware.json`, con los precios públicos de lista, y `sitio/src/lib/hardware.ts`, con el cálculo. No guardan nada en el navegador ni usan terceros.
* Pruebas en `sitio/scripts/hardware.test.mjs`: precios coherentes con las fórmulas de este documento, cálculo del ejemplo de la sección 5 y entradas límite.
* Enlaces desde `/es/probar/`, `/es/precios/` y el pie, además de la página de servicios.

## 10. Lo que no resuelve este documento

* **El propietario decide.** Los márgenes, el descuento de 60 meses, la permanencia y el valor de rescate son propuestas. Cambiarlos es editar `hardware.json` y, para el prepago, `precios.json`.
* **Costes de ejemplo.** Soporte, QR y reserva por avería son estimaciones (NV). Hace falta un pedido real para contrastarlas.
* **Compatibilidad.** Ningún modelo de tableta se ha probado todavía con una placa real (D-024). Hasta entonces el cliente trae su tableta y OpskrOn no la revende, o la vende con la comprobación hecha en una unidad de cada modelo.
* **Jurídico.** El contrato de custodia, el acta de entrega, el valor de rescate, la cláusula de continuidad del prepago y el papel de OpskrOn en la propiedad de las claves los revisa un abogado antes del primer contrato.
* **Fiscal.** Los precios van sin IVA. El alquiler, la venta y la licencia tienen tratamientos distintos de factura y de imputación del ingreso del prepago, que decide la gestoría.
