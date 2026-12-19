# Lógica de venta y alquiler en la instalación: qué se vende, qué se alquila y qué pone el cliente

Versión 0.1, 19 de diciembre de 2026, recordatorio y recomendaciones para el propietario. Reúne en un solo sitio lo que ya decidió el repositorio (D-007, D-016, D-078, D-106 y `docs/negocio/MODELO_HARDWARE_Y_LICENCIAS.md`) y le añade las diferencias que importan al decidir, con una tabla comparativa y recomendaciones. **No decide el negocio:** los márgenes, el descuento, la permanencia y el valor de rescate son propuestas del equipo y los decide el propietario (D-106). Los precios van sin IVA.

**Marcas.** V: dato leído en el repositorio o en una fuente. R: fuente secundaria. NV: propuesta o estimación sin comprobar. **Ejemplo:** cifra calculada con la fórmula de D-106 sobre un coste de ejemplo, que ilustra el modelo y no es una oferta ni un precio de tienda.

## 1. La lógica en una página

1. **El software se cobra por trabajador activo y por mes.** Es independiente del hardware. No hay cargo por sede (D-106, sección 5).
2. **Lo barato, pasivo y sin claves propias se vende** (placas, tarjetas, soportes). Cuesta de 1 a 5 euros, no se devuelve y pierde su valor si cambia de manos.
3. **Lo caro, con claves de dispositivo y borrado remoto se alquila con custodia** (terminales, tabletas de sede, PDA). Tiene valor, se puede perder o robar y OpskrOn lo gestiona.
4. **Lo que el cliente ya tiene no se cobra.** El móvil personal y la tableta propia con NFC son gratuitos y son la vía por defecto (nivel Básico).
5. **La instalación y la formación son servicios aparte.** Se cobran por visita y por punto de control.
6. **Un solo producto y una sola web para varias sedes** del mismo cliente: contrato marco con un anexo por sede (D-106).
7. **Las claves las pone y las custodia OpskrOn**, siempre, también cuando el cliente es dueño de la placa (D-078, D-007). Por eso la placa comprada deja de servir si el servicio se acaba.

## 2. Qué se vende, qué se alquila, qué pone el cliente

| Elemento | Régimen por defecto | Quién lo paga | Por qué |
|---|---|---|---|
| Placa NFC antimetal con soporte y QR de respaldo | **Venta** | Cliente | Cuesta unos 4 € y no vuelve. Un margen alto sobre un coste bajo sigue dando un precio de pocos euros |
| Placa NFC adhesiva con QR de respaldo | **Venta** | Cliente | Igual |
| Tarjeta personal NFC | **Venta** | Cliente | Se entrega a una persona y no se recupera |
| Soportes, cubiertas, precintos | **Venta** | Cliente | Consumibles |
| Tableta Android con NFC para la sede | **Alquiler con custodia**, o venta si el cliente lo pide | OpskrOn o cliente | Valor 300 € de coste de ejemplo, claves de dispositivo, borrado remoto |
| Terminal fijo con lector de tarjeta | **Alquiler con custodia**, o venta | OpskrOn o cliente | Valor 350 € de coste de ejemplo |
| PDA rugerizada con escáner y firma | **Alquiler con custodia** | OpskrOn | Valor 400 € de coste de ejemplo (NV, el plan da de 100 a 450 €), más riesgo de pérdida y de golpe. Es la que más justifica el alquiler |
| Móvil del trabajador | **El cliente o el trabajador** | Nadie | Nivel Básico. Sin coste de hardware |
| Tableta propia del cliente con NFC | **El cliente** | Nadie | Si ya trae una con NFC, no hace falta otra |
| Instalación presencial en la sede | Servicio | Cliente | 90 € por visita y 15 € por punto instalado (V, `hardware.json`) |
| Envío | Servicio | Cliente | 8 € por sede (V, `hardware.json`) |
| Formación | Servicio | Cliente | Sin precio en el repositorio, NV |
| Red, alimentación, espacio y autorizaciones del local | **El cliente** | Cliente | La red de la sede, enchufe y permiso para taladrar o pegar |
| Administradores designados, texto informativo, contrato de encargo | **El cliente** | Cliente | Obligaciones previas (V, `DISPOSITIVOS_Y_REQUISITOS.md`, sección 4) |
| Piloto con hardware | **Préstamo con acta** | OpskrOn | El piloto va en préstamo con acta (D-007) |

## 3. Diferencias entre venta, alquiler y préstamo

| Dimensión | Venta | Alquiler con custodia | Préstamo de prueba | Del cliente (Básico) |
|---|---|---|---|---|
| **Propiedad** | Del cliente desde la entrega | De OpskrOn, que lo custodia (D-007) | De OpskrOn | Del cliente |
| **Claves de la placa o del equipo** | De OpskrOn, siempre. Se revocan por defecto al salir el cliente | De OpskrOn | De OpskrOn | No aplica |
| **Riesgo de pérdida, robo y avería** | Del cliente tras la entrega. OpskrOn responde de defectos de la pieza por garantía | De OpskrOn por avería normal; del cliente por pérdida, robo o daño por mal uso, con valor de rescate | De OpskrOn mientras dure, con acta | Del cliente |
| **Garantía** | La del fabricante o proveedor para equipos de otras marcas. Placas y tarjetas programadas por OpskrOn: propuesta de 24 meses (por definir, NV) | Reposición por avería incluida en la cuota | Por acta | La del fabricante del aparato |
| **Soporte** | Según contrato. El software tiene soporte por niveles | Soporte del equipo incluido en la cuota (2,50 € al mes en la fórmula, D-106) | Durante el piloto | El del software |
| **Actualizaciones de firmware y del sistema** | Del cliente, con las versiones mínimas que fije OpskrOn | De OpskrOn | De OpskrOn | Del propietario del aparato |
| **Permanencia** | Ninguna | 24 o 36 meses | La del piloto | Ninguna |
| **Capital** | Lo paga el cliente. OpskrOn cobra y no inmoviliza | **OpskrOn lo inmoviliza.** Cien tabletas de 300 € son 30.000 € que no están en caja | OpskrOn | Ninguno |
| **Devolución** | No se devuelve. Se pueden aceptar devoluciones por defecto dentro de garantía | Se devuelve al terminar, con acta y borrado remoto | Al terminar el piloto | No aplica |
| **Daños** | Del cliente | Se cobra el valor de rescate si no se devuelve o llega dañado por mal uso | Según el acta | Del cliente |
| **Fiscalidad básica (NV)** | Ingreso en la entrega, IVA en la factura, un solo cobro | Ingreso periodificado por cuotas y equipo en el inmovilizado de OpskrOn. Tratamiento del IVA y de la amortización lo decide la gestoría | Sin factura salvo daños | No aplica |
| **Qué ve el cliente en la factura** | Una línea con IVA | Una cuota mensual | Nada | Nada |

Sobre la fiscalidad: ninguna fuente leída da el tratamiento del IVA ni de la amortización de un equipo alquilado, ni cuándo se reconoce el ingreso. Los precios son sin IVA (`hardware.json`). La factura electrónica y VeriFactu entran en 2027 y están pendientes de gestoría (catálogo, sección 9). Todo lo de esta fila es NV hasta que lo diga la gestoría.

## 4. Fórmulas de D-106 y ejemplos numéricos

### 4.1 Venta (V, fórmula)

`precio de venta = coste × (1 + margen)`, redondeado hacia arriba a 0,50 € en consumibles y a 5 € en equipos. Margen del 150 % en placas, tarjetas y soportes, y del 30 % en equipos revendidos.

**Ejemplo con los costes de D-106** (cifras de ejemplo, no precios de tienda):

| Artículo | Coste | Precio de venta (V, `hardware.json`) |
|---|---|---|
| Placa antimetal con soporte y QR | 4,12 € | 10,50 € |
| Placa adhesiva con QR | 1,28 € | 3,50 € |
| Tarjeta personal | 0,95 € | 2,50 € |
| Tableta Android con NFC | 300 € | 390 € |
| Terminal fijo con lector de tarjeta | 350 € | 455 € |
| PDA rugerizada con escáner | 400 € | 520 € |

Margen bruto sobre el precio: del 61 al 63 % en consumibles y el 23 % en equipos.

### 4.2 Alquiler con permanencia (V, fórmula)

`cuota mensual = 1,25 × ( C / N + C × 12 % / 12 + C × 10 % / 12 + 2,50 )`, redondeada hacia arriba a 0,50 €. `C` es el coste, `N` los meses de permanencia, el 12 % es el coste de financiar, el 10 % la reserva por avería, pérdida o robo, 2,50 € el soporte mensual y 1,25 el margen del 25 %.

**Ejemplo, tableta de 300 € de coste a 24 meses.** 300 ÷ 24 = 12,50. Financiación: 300 × 0,12 ÷ 12 = 3,00. Reserva: 300 × 0,10 ÷ 12 = 2,50. Soporte 2,50. Suma 20,50. Por 1,25 = 25,625, que se redondea a **26,00 €**. A 36 meses: 8,33 + 3,00 + 2,50 + 2,50 = 16,33; por 1,25 = 20,42, que da **20,50 €**.

| Equipo | Coste de ejemplo | Cuota a 24 meses | Cuota a 36 meses | % mensual del coste (24 y 36) |
|---|---|---|---|---|
| Tableta | 300 € | 26,00 € | 20,50 € | 8,7 % y 6,8 % |
| Terminal fijo | 350 € | 29,50 € | 23,50 € | 8,4 % y 6,7 % |
| PDA | 400 € | 33,50 € | 26,50 € | 8,4 % y 6,6 % |

El alquiler de relojes del mercado ronda el 4 o el 5 % mensual del precio de compra con contratos de cinco años, con montaje y mantenimiento incluidos (cifras de un blog competidor, V para lo que dice la página y NV para las cifras). La cuota de OpskrOn es mayor en porcentaje porque el equipo cuesta menos y los costes fijos de soporte, envío y gestión no bajan. Con 60 meses la misma fórmula daría un 5,4 % mensual para la tableta, pero conviene mantener 24 y 36 meses para acotar el riesgo de OpskrOn.

### 4.3 Valor de rescate (V, fórmula)

Si el equipo no se devuelve: `precio de venta × máx(25 %, 1 − meses cumplidos / 36)`.

**Ejemplo, tableta de 390 € de precio de venta:** 260,00 € al mes 12, 130,00 € al mes 24 y 97,50 € desde el mes 36. Terminal de 455 €: 303,33 €, 151,67 € y 113,75 €. PDA de 520 €: 346,67 €, 173,33 € y 130,00 €. Cubre la pérdida o el robo sin penalizar al cliente que cumple.

### 4.4 Economía del alquiler para OpskrOn (V, fórmula; NV, resultado)

Una tableta de 300 € a 26 € al mes durante 24 meses factura 624 €. Los costes son 300 de compra, 72 de financiación, 60 de reserva y 60 de soporte, es decir 492 €, y el resultado bruto es de 132 € por equipo, el 21 % de la facturación. Recupera la inversión hacia el mes 12 si cobra a tiempo. El riesgo es el capital inmovilizado: se propone limitarlo a doce meses de la facturación recurrente de software y financiar el resto con renting bancario (NV).

### 4.5 Varias sedes (V, fórmula; ejemplo de D-106)

Empresa de limpieza con 5 sedes, 4 puntos de control por sede con placa antimetal, 60 tarjetas y una tableta por sede, con instalación presencial. **Ejemplo, no una oferta.**

| Concepto | Compra | Alquiler a 24 meses |
|---|---|---|
| 20 placas antimetal a 10,50 € | 210,00 € | 210,00 € |
| 60 tarjetas a 2,50 € | 150,00 € | 150,00 € |
| 5 tabletas | 1.950,00 € | 130,00 € al mes |
| Instalación: 5 visitas de 90 € y 20 puntos de 15 €, con 10 % de bonificación | 675,00 € | 675,00 € |
| Envío: 5 sedes a 8 € | 40,00 € | 40,00 € |
| **Total puntual** | **3.025,00 €** | **1.075,00 €** |
| **Cuota mensual del hardware** | 0 € | **130,00 €** |
| Coste a 36 meses | 3.025,00 € | 5.755,00 € |

Con 60 trabajadores en Profesional, el software de ese cliente es de 192 € al mes a precio de lista, de modo que la compra del hardware equivale a unos 16 meses de esa cuota. El alquiler ahorra 1.950 € de caja al inicio y cuesta unos 2.700 € más en 36 meses (5.755 − 3.025 = 2.730 €), que pagan la reposición, el soporte y el borrado remoto.

Descuento de instalación por sedes: 10 % desde 3 sedes y 15 % desde 10 (V, `hardware.json`).

## 5. Qué ve el cliente y qué dice el contrato

1. **Una tabla de lo que compra y de lo que alquila** en el pedido, con la propiedad en cada línea.
2. **Quién custodia las claves.** El cliente compra la placa, no las claves. La placa funciona mientras el servicio la reconoce y deja de fichar si el servicio termina o se revoca. Esto debe decirse al cliente **antes de comprar**, porque cambia lo que cree adquirir (pregunta N100 del dossier del abogado).
3. **Qué pasa al terminar.** Exportación completa de datos, revocación de claves, retirada de los equipos alquilados con acta y borrado remoto, y destino de las placas que queden en la pared (inertes). Plan de salida en `L1/04`, sección 9.
4. **Qué se devuelve y cuándo.** Los equipos alquilados, al fin de la permanencia o de la relación, con acta de devolución firmada. Si no se devuelven, el valor de rescate.

## 6. Recomendaciones para que el cliente conserve la propiedad sin regalar ni encarecer en exceso

Todas son propuestas de OpskrOn (NV) para decisión del propietario.

1. **Mantener la venta de lo pequeño con margen y no regalarlo.** Un precio de pocos euros sigue dando margen, y regalar placas desvaloriza la reposición. No se regala software con el hardware ni hardware con el software (D-106, sección 8).
2. **Si el cliente quiere ser dueño de una tableta, que la compre.** El alquiler no es una forma de comprar a plazos: a 24 meses, 26 € × 24 = 624 € por una tableta que vale 390 € de venta, porque la cuota paga también reposición, soporte y borrado remoto. Pretender que el alquiler termine en propiedad sin coste extra obligaría a encarecer la cuota. Es más honesto ofrecer las dos cosas por separado.
3. **Opción de compra al valor de rescate, solo si el propietario la quiere ofrecer.** D-106 dice que la fórmula natural es vender el equipo por el valor de rescate de ese mes. Para la tableta serían 260 € al mes 12 y 130 € al mes 24. Quien alquila 24 meses y compra paga 624 + 130 = 754 € frente a 390 € de compra directa: la diferencia es el precio del servicio recibido. Debe verse en la oferta.
4. **Compra con plan de servicio opcional para quien quiera ser dueño.** El cliente compra la tableta a 390 € y contrata solo la parte de custodia y soporte. Con la misma fórmula, 2,50 € de soporte mensual por 1,25 son 3,13 €, que redondea a **3,50 € al mes** por equipo (ejemplo, cifra derivada de D-106, NV). Da propiedad con borrado remoto y reposición, sin inmovilizar el capital de OpskrOn.
5. **Alquilar solo lo que OpskrOn gestiona.** Si el cliente rechaza la custodia, la tableta se vende o la trae el propio cliente. Sin custodia no hay borrado remoto ni control de las claves del dispositivo (D-007).
6. **Mostrar el coste a 36 meses al cliente**, como hace la calculadora del sitio, para que compare compra y alquiler con las mismas cifras en lugar de la cuota aislada.
7. **Dar la elección entre 24 y 36 meses.** La de 36 baja la cuota del 8,7 % al 6,8 % mensual del coste y reduce la distancia con el mercado, a cambio de un compromiso más largo del cliente y de más capital inmovilizado por OpskrOn.
8. **No tocar el nivel Básico.** El móvil personal y la tableta propia siguen siendo gratuitos. Es lo que evita parecer caro y lo que permite empezar sin aprobar un presupuesto.
9. **Garantía alineada con la del proveedor.** La garantía de OpskrOn al cliente no debe ser más larga ni más amplia que la que OpskrOn obtiene de su proveedor, o la diferencia la asume OpskrOn (modelo C, A.2). Ver `NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`.
10. **Un certificado de propiedad y una lista de las placas compradas**, sin claves, para que el cliente demuestre lo que posee, y una cláusula de qué hace OpskrOn si el cliente vuelve a contratar: reprovisión de las placas ya compradas a coste de grabación (sin precio en el repositorio, NV).
11. **Cláusula de continuidad del prepago.** Si OpskrOn termina el servicio por su iniciativa, devuelve el prorrateo de los meses no consumidos y entrega los datos con un plazo de aviso (D-106). La redacta el abogado antes del primer contrato.
12. **Límite del capital inmovilizado** de doce meses de ingreso recurrente de software, y renting bancario por encima (D-106). Evita que el crecimiento del alquiler asfixie la caja.

## 7. Diferencias con la licencia sin pagos recurrentes

El hardware y la licencia son cosas distintas. Aunque el cliente pague el software de una vez, **el prepago de 60 meses no incluye hardware** y no cambia la propiedad de las placas. El prepago es `42 × precio mensual de lista × trabajadores del cupo` (30 % de descuento por 60 meses) con el plan, el cupo y el precio congelados (V, fórmula). Ejemplo: 60 trabajadores en Profesional, 42 × 3,20 × 60 = 8.064 € una sola vez, frente a 11.520 € en 60 meses de mensualidades. La licencia es de uso, no de propiedad del software, y el servicio sigue siendo alojado. Se descarta la licencia perpetua con mantenimiento obligatorio porque en un servicio alojado es una cuota recurrente con otro nombre: el mercado cobra del 10 al 25 % anual (V, artículo de CIO de 2008, antiguo y de software tradicional).

## 8. Lo que no resuelve este documento

* **Fiscal.** El tratamiento del IVA de la venta y del alquiler, la activación y amortización del equipo de alquiler, el reconocimiento del ingreso del prepago y la factura electrónica de 2027 los decide la gestoría. NV.
* **Jurídico.** El contrato de custodia, el acta de entrega, el valor de rescate (si es una cláusula penal o una compraventa), la inertización de las placas al terminar y la cláusula de continuidad. Preguntas N93, N94, N95 y N100 de `docs/abogado/PREGUNTAS_NUEVAS.md`.
* **Costes de ejemplo.** Soporte, QR, soporte de pared y reserva por avería son estimaciones (NV). Hace falta un pedido real para contrastarlas.
* **Compatibilidad.** Ningún modelo de tableta se ha probado con una placa real (D-024). Hasta entonces, el cliente trae la suya y OpskrOn no la revende, o la vende con la comprobación hecha en una unidad de cada modelo.
* **Entidad jurídica.** No existe todavía. Nadie puede firmar un contrato de venta ni de alquiler con OpskrOn hasta que exista.

## 9. Regla de propuesta dual (decisión del propietario, 19-12-2026)

OpskrOn ofrece las dos cosas, venta y alquiler, y en cada negociación propone primero la opción que deja más valor ajustado al riesgo y después la otra como alternativa. El propietario aclara que no se decide solo por ganancia: pesan también la seguridad de la empresa, la logística y las finanzas. Esta sección fija cómo se decide. Los porcentajes de riesgo son supuestos (NV) hasta tener historial propio.

**Valor ajustado de una opción a 36 meses.** `contribución neta − pérdida esperada por impago − coste del capital inmovilizado − coste logístico esperado`. La contribución neta es lo que ingresa OpskrOn menos lo que cuesta la compra, el soporte, el envío y la reserva de avería (las fórmulas de la sección 4). La pérdida esperada por impago es la probabilidad de impago por la exposición pendiente. El coste del capital ya va dentro de la cuota del alquiler, así que solo se resta en la venta financiada.

**Ejemplo con una tableta (NV en probabilidades).** Venta al contado: 390 menos 300 de coste son 90 euros, sin capital inmovilizado y sin riesgo de cobro. Alquiler a 24 meses: la cuota de 26 euros deja 132 euros después de financiación, reserva y soporte; con una probabilidad supuesta del 4 % de impago sobre una exposición media de 150 euros, la pérdida esperada es de 6 euros y el valor ajustado queda en 126. Con esos supuestos el alquiler va primero y la venta se ofrece como alternativa. Si el cliente es más arriesgado, por ejemplo un 15 % de probabilidad, la pérdida esperada sube a 22,50 y el valor ajustado a 109,50; sigue por encima de la venta, pero con menos margen, y el límite de capital decide.

**Puertas que mandan sobre el valor.** Si alguna se cumple, la opción afectada no se propone primero aunque rinda más:
1. El capital inmovilizado en equipos alquilados ya llegó al límite de doce meses de ingreso recurrente (sección 4.4): se propone primero la venta o la compra con plan de servicio.
2. No hay solvencia comprobable del cliente, o es una persona sin actividad acreditada: se propone venta al contado o prepago, no alquiler.
3. No existe la entidad jurídica o el contrato de alquiler y custodia revisado por el abogado: no se ofrece alquiler.
4. El modelo de equipo no se probó con una placa real: no se vende ni se alquila ese modelo, el cliente trae el suyo (sección 8).
5. El destino exige envío al extranjero (por ejemplo Colombia): no se envía hardware, se usa la provisión remota y el cliente compra el equipo en su país.
6. El cliente es consumidor: se aplican las normas de consumo (información completa, desistimiento y garantía legal) y el orden de la propuesta no puede ocultar la opción más barata. Ambas opciones se muestran en la misma oferta con el coste total a 36 meses de cada una, como en el ejemplo de 5 sedes de la sección 4.5 (NV, lo confirma el abogado).

**Seguridad empresarial.** El alquiler mantiene el equipo, las claves y la revocación bajo control de OpskrOn, retiene al cliente por la permanencia y concentra el riesgo de pérdida y de impago. La venta transfiere el riesgo y el equipo, y libera capital, pero no deja control sobre el aparato. Por eso, a igual valor ajustado, se propone primero el alquiler si el límite de capital lo permite y la venta si el cliente no ofrece garantías.

**Qué hace falta para aplicarla.** Un historial propio de impagos y averías para sustituir los supuestos, una política de crédito (qué documentos se piden al cliente), el contrato de alquiler revisado y la hoja de cálculo de oferta con las dos opciones. La calculadora del sitio ya muestra compra y alquiler; falta añadirle el orden de propuesta y las puertas, y eso es trabajo interno, no un texto público.

## Qué sigue sin respuesta del propietario

1. Confirmar márgenes (150 % y 30 %), permanencias (24 y 36 meses), el 25 % de margen del alquiler y el valor de rescate, o cambiarlos en `sitio/src/datos/hardware.json`.
2. Decidir si se ofrece la opción de compra al valor de rescate y la compra con plan de servicio (recomendaciones 3 y 4). Resuelto en parte el 19-12-2026: se ofrecen venta y alquiler en toda negociación, con la regla de la sección 9.
3. Decidir el límite de capital en alquiler y la vía de financiación (renting bancario).
4. Decidir si se vende o no la tableta mientras no se haya probado un modelo con una placa real.
5. Elegir gestoría y confirmar el tratamiento fiscal de la venta, del alquiler y del prepago.
