# Cláusula 10. Precios y disponibilidad de hardware, actualizaciones, soporte y garantías del proveedor

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

El propietario quiere publicar en `opskron.com` los precios de hardware propuestos con una nota de que están sujetos a verificación, a cambio y a disponibilidad en almacén y en dispositivos, y quiere que se entiendan los conceptos de actualización, soporte y garantías de los proveedores. La cláusula decide qué obliga a OpskrOn un precio publicado, cuándo un presupuesto o pedido pasa a ser vinculante, quién asume una subida del coste o la falta de existencias y qué garantía recibe el cliente. Afecta a ambas partes en decisiones y responsabilidades, y por eso se propone en dos planos: un aviso para el sitio y una cláusula para el presupuesto y el pedido.

## 2. Qué hace el producto hoy

* `sitio/src/datos/hardware.json` publica precios de lista con la fecha de los precios (`fechaPrecios: 2026-12-19`) y la frase «Precios sin IVA»; la calculadora de `/es/servicios/hardware/` calcula el total puntual y la cuota mensual [V en el archivo]. Placa antimetal 10,50 euros, placa adhesiva 3,50, tarjeta 2,50, tableta 390 (alquiler 26 a 24 meses y 20,50 a 36), terminal 455 (29,50 y 23,50), PDA 520 (33,50 a 24 meses y 26,50 a 36) [V en el archivo y en `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.1].
* Los precios son propuestas del equipo para decisión del propietario; los costes de ejemplo son NV y hace falta un pedido real para contrastarlos (`MODELO_HARDWARE_Y_LICENCIAS.md`, sección 10).
* El único proveedor de placas es ShopNFC (pegatinas y discos NTAG 424 DNA); las claves las carga OpskrOn (D-078). Las tabletas, terminales y PDA son aparatos de terceros (Ulefone, Oukitel y otros); la compatibilidad de ningún modelo con una placa real se ha probado (D-024) [R en el repositorio].
* El plan de negocio dice que la reventa solo se hace con marcado CE y declaración de conformidad (`docs/negocio/CATALOGO_DE_PRODUCTOS.md`) [R].
* Requisitos físicos mínimos propuestos: Android 10 o superior con parches vigentes, batería que cubra el turno, IP54 en interior y otros [NV, mismo documento].
* Las garantías: en venta, «contractual de OpskrOn al cliente empresa, plazo y remedio [por definir], sin superar lo que obtenga del fabricante»; la garantía legal de consumo no protege a una empresa, salvo excepciones como autónomos o entidades sin ánimo de lucro (K, sección 3.3) [R].
* Con el modelo propuesto, el margen bruto de la reventa de equipos es del 23 por ciento sobre el precio: es poco para cubrir una garantía propia (`MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.1) [R].

## 3. Cómo lo hacen otros

| Proveedor | Qué hace | Fuente | Marca |
|---|---|---|---|
| Kisi | Garantía de cinco años sobre hardware fabricado por Kisi, con reparación o sustitución como único remedio; la garantía comienza en el envío; exclusiones por instalación indebida, modificación, uso con equipos no aprobados, accidentes, daños por sobretensión o agua y desgaste; devolución en 30 días con autorización | https://getkisi.com/legal/hardware-policy | V |
| Samsara | Garantía de hardware «según» una política aparte; el firmware está licenciado y condicionado a la suscripción; si cesa el soporte de un modelo sin sustituto, cualquiera de las partes puede resolver el pedido y el cliente puede pedir reembolso (4 y 5) | https://samsara.com/legal/samsara-hardware-terms-of-service | V |
| Sesame | No suministra tarjetas NFC: el cliente las compra aparte, y la tableta debe llevar NFC (algunos iPad no) (`MODELO_HARDWARE_Y_LICENCIAS.md`, sección 2) | Ayuda de Sesame, tal como la cita ese documento (la URL exacta no consta) | R aquí; no se reabrió |
| Guía de precios del sector | Terminal RFID o de tarjeta de 100 a 400 euros; huella o facial de 200 a 1.500; instalación de 80 a 250 euros; mantenimiento de 40 a 120 euros al año | Guía de precios de combohr.com, tal como la cita ese documento (la URL exacta no consta) | R aquí; no se reabrió |
| Sesame (precio del servicio) | Se reserva modificar el precio en sus páginas a su discreción; los cambios con 60 días de aviso y derecho de cancelar con 30 (4); el precio aplicable es el vigente en la web en el momento de contratar | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| Factorial (precio del servicio) | Cambios de precio o condiciones esenciales con 45 días (planes mensuales) o 60 días (resto) de aviso; el cliente puede oponerse por escrito; si no, se entiende que acepta (8.5) | https://factorial.es/terminos-condiciones | V |

**Qué se aprende.** Ningún proveedor leído trata el precio de hardware publicado como una oferta vinculante sin condiciones: los que tienen hardware lo sujetan a pedido y a políticas aparte. La práctica del servicio de software de dos proveedores españoles (Sesame y Factorial) es publicar un precio vigente, cambiarlo con aviso largo y ofrecer salida al cliente que no acepta el cambio; ese patrón puede adaptarse al hardware. Para el hardware de terceros, la garantía suele ser la del fabricante, gestionada por el revendedor; las soluciones con garantía propia larga (Kisi, cinco años) son de quien fabrica. Para un revendedor la garantía propia por encima de la del fabricante es un riesgo económico.

## 4. Textos alternativos

Se proponen dos textos. El **aviso del sitio** se publica junto a los precios; la **cláusula de presupuesto y pedido** se incorpora a la oferta.

### Aviso del sitio, común a las tres versiones (propuesta)

> Precios sin IVA, indicativos y verificados el [fecha]. Pueden cambiar sin previo aviso y no constituyen una oferta vinculante. La disponibilidad de equipos y placas depende de las existencias y de los proveedores; confirmaremos precio y disponibilidad en tu presupuesto. La garantía de cada equipo es la que da su fabricante y gestionamos las incidencias por ti; la que ofrecemos nosotros, si la hay, aparece en tu presupuesto. Los equipos de tercero requieren una versión de sistema compatible y reciben las actualizaciones que su fabricante publique. La instalación, el soporte y el software se contratan aparte.

**Qué hace.** Establece que lo publicado es indicativo, que la vinculación empieza en el presupuesto y que la garantía depende del fabricante. **Riesgo.** Una nota genérica de «precio indicativo» puede no bastar si la web permite pedir sin pasar por un presupuesto; el abogado debe decir qué hace falta si hay compra directa.

### Versión A. Protectora de OpskrOn

> **Presupuesto.** Los presupuestos son informativos y no obligan a OpskrOn hasta que acepte el pedido por escrito. Los precios pueden cambiar hasta la aceptación. OpskrOn podrá rechazar un pedido, reducir la cantidad o sustituir un equipo por otro equivalente si no hay existencias.
>
> **Entrega.** Las fechas de entrega son estimadas. OpskrOn no responde de retrasos del proveedor ni de la imposibilidad de suministro y, si esta se prolonga más de [sesenta] días, la Empresa podrá cancelar el pedido y recuperar lo pagado, sin más indemnización.
>
> **Garantía y soporte.** Los equipos de terceros tienen la garantía de su fabricante; OpskrOn la gestiona sin asumir responsabilidad propia. OpskrOn no garantiza que los equipos reciban actualizaciones del sistema ni que sigan siendo compatibles con versiones futuras del Servicio.

**Riesgo que cubre.** Protege a un revendedor sin músculo frente a subidas del coste, faltas de stock y garantías propias. **Riesgo que deja.** Puede ser demasiado favorable y poco previsible para el cliente, y si el cliente es autónomo o consumidor, ciertas exclusiones pueden no valer (artículo 3 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios, V; el resto, NV).

### Versión B. Equilibrada

> **Presupuesto.** Los presupuestos emitidos por OpskrOn tienen una validez de [quince] días y fijan el precio y la disponibilidad indicados. Pasado ese plazo, o si el proveedor modifica el coste antes del envío en más del [diez por ciento], OpskrOn podrá actualizar el precio comunicándolo a la Empresa, que podrá cancelar el pedido sin penalización si no lo acepta.
>
> **Disponibilidad y sustitución.** Si un equipo no está disponible, OpskrOn propondrá un equivalente, a igual o menor precio. Si la entrega se retrasa más de [treinta] días sobre la fecha estimada, la Empresa podrá cancelar y recuperar lo pagado.
>
> **Garantía.** OpskrOn traspasa a la Empresa la garantía del fabricante y gestiona la reparación o sustitución. Además, OpskrOn garantiza [doce] meses que el equipo es compatible con el Servicio en la versión de sistema que consta en el presupuesto, y lo sustituirá o reembolsará si deja de serlo por un cambio del Servicio.
>
> **Soporte y actualizaciones.** OpskrOn indicará en el presupuesto los requisitos mínimos del equipo (sistema, NFC, batería) y su política de compatibilidad. El Servicio mantendrá compatibilidad con los equipos que cumplan los requisitos durante [veinticuatro] meses desde la entrega o hasta que el fabricante deje de dar parches de seguridad, lo que antes ocurra.

**Riesgo que cubre.** Equilibra: precio vinculado mientras dura el presupuesto, salida si cambia el coste o se retrasa la entrega y una garantía de compatibilidad que es lo que realmente depende de OpskrOn. **Riesgo que deja.** La garantía de compatibilidad solo puede prometerse tras probar cada modelo con una placa real, que no se ha hecho (D-024); hay que esperar a esa prueba para publicarla. La referencia a los parches del fabricante exige una política de modelos soportados.

### Versión C. Favorable al cliente

> El precio indicado en el pedido aceptado es firme y OpskrOn asume cualquier aumento de coste posterior. Si el equipo no está disponible, OpskrOn entrega un equivalente de igual o superior calidad por el mismo precio o reembolsa y compensa con [el cinco por ciento] del pedido por cada [quince] días de retraso. OpskrOn ofrece al cliente una garantía propia de [veinticuatro] meses sobre los equipos suministrados, con reparación o sustitución y con reposición de un equipo de cortesía en [cuarenta y ocho] horas, y garantiza la compatibilidad con el Servicio mientras dure el contrato.

**Riesgo que cubre.** La oferta más sólida para un cliente grande. **Riesgo que deja.** Con un margen del 23 por ciento en reventa y un solo proveedor de placas, un aumento del coste o una falta de existencias puede dar pérdidas; una garantía propia por encima de la del fabricante y una compatibilidad de por vida son compromisos que hoy OpskrOn no puede respaldar con un capital que no tiene.

## 5. Orientación provisional del equipo

El aviso del sitio común más la versión B para el presupuesto, con la garantía de compatibilidad publicada solo cuando se haya probado con cada modelo vendido. Ninguna cifra de este archivo la decide el equipo: son marcadores. El propietario decide si OpskrOn revende hardware o solo recomienda modelos. Si reventa, conviene un segundo proveedor homologado y un stock mínimo antes de prometer plazos (ver `docs/negocio/VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`).

## 6. Preguntas para el abogado

1. ¿Qué carácter tiene un precio publicado en la web con una calculadora: oferta, invitación a ofertar o publicidad? ¿Cuándo vincula? ¿Importa que haya o no compra directa sin presupuesto?
2. ¿Es suficiente la nota de «precio indicativo, sujeto a verificación, a cambio y a disponibilidad» para evitar un reclamo por precio o por entrega? ¿Hay un régimen distinto si el comprador es un autónomo o un consumidor (N91)?
3. **N100.** ¿Qué información previa y qué garantía debe darse sobre equipos de terceros revendidos, y puede OpskrOn limitarse a traspasar la del fabricante? ¿Qué cambia si el cliente es empresa y qué si es autónomo o consumidor?
4. ¿Es válida una cláusula de actualización de precio antes del envío por aumento del coste del proveedor, con derecho a cancelar del cliente?
5. **E1.** Como revendedora de equipos eléctricos y electrónicos, ¿qué obligaciones de residuos y de verificación del marcado CE tiene OpskrOn? (RD 110/2015, R).
6. **M15.** Las placas que el cliente compra funcionan mientras el Servicio las reconoce. ¿Es información previa obligatoria y cómo se redacta?
7. ¿Puede OpskrOn limitar su responsabilidad por la compatibilidad futura de equipos de terceros con actualizaciones del sistema que escapan a su control?
8. ¿La comparación de precios de hardware con los de otros proveedores en el sitio exige las cautelas de la publicidad comparativa (N96)?

## 7. Lo que no se pudo comprobar

Las condiciones de venta de hardware de los proveedores españoles de fichaje no se encontraron; lo leído es de proveedores extranjeros de control de accesos. Las cifras de la guía de precios del sector y la afirmación sobre Sesame vienen de `MODELO_HARDWARE_Y_LICENCIAS.md`, que dice haberlas leído el 19-12-2026, y no se reabrieron en la fuente. Ningún modelo de tableta o terminal se ha probado con una placa real.
