# Cláusula 11. Periodo de gracia de instalación y acta de aceptación

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Después de instalar una sede (placas, tabletas, terminales, configuración y alta de personas), la empresa necesita un periodo para comprobar que todo funciona antes de que empiece la permanencia, el cobro de cuotas o la responsabilidad por el uso. El propietario ha pedido un arranque con horas de gracia de funcionamiento y un temporizador automático que marque el vencimiento de ese periodo, y que el alta y la confirmación del lanzamiento queden por escrito en un acta. La cláusula decide cuánto dura la gracia, quién acepta, qué ocurre si la empresa no contesta y cómo se prueba cada paso. Es una cláusula **de diseño nuevo**: no existe aún en el producto ni en los Términos, y es una propuesta del equipo a partir de la petición del propietario.

## 2. Qué existe hoy y qué no

* La prueba del servicio dura 17 días con datos y resultados reales (D-088); al terminar sin pago se pasa al modo gratuito sin perder datos ni accesos [R, orden del propietario; NV la implantación]. Eso es una prueba comercial del software, no una aceptación de una instalación.
* El alquiler de equipos incluye un acta de entrega y la cuota empieza con el contrato (`MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.2); no hay hoy un periodo posterior a la instalación ni una aceptación formal [R].
* La implantación incluye «datos de partida, colocación de placas con 45 a 60 minutos por centro pequeño y hasta 24 horas de curado, alta de personas y prueba final (NV)» (`docs/negocio/CATALOGO_DE_PRODUCTOS.md`, sección 8) [R].
* La guía de baja de L5 menciona un «periodo de gracia» al fijar la fecha de baja (`docs/paquetes_lineas/L5_visitantes_accesos/04_puesta_en_marcha_y_soporte.md`, línea 106): es otro uso del término y no debe confundirse con este [V].
* Los hitos del libro (acta de servicio firmada, fecha del servidor, huella) se pueden usar para registrar el inicio y el fin de la gracia con la hora del servidor, lo que da una prueba mejor que un correo; la función concreta de acta de aceptación **no existe**.
* Los Términos dicen que la empresa acepta al dar de alta su cuenta y que la aceptación queda registrada con fecha y versión (`sitio/src/lib/legal.ts`, «Cambios en estos términos y aceptación») [V].

## 3. Cómo lo hacen otros

| Proveedor | Qué regula | Fuente | Marca |
|---|---|---|---|
| Kenjo | El cliente examina el estado general y las funciones durante un posible periodo de prueba y comunica por escrito, dentro de ese periodo y antes de que termine el contrato de pago, cualquier carencia que reduzca la aptitud para el uso contractual; si no lo hace, **reconoce la idoneidad** de los servicios, salvo defectos no reconocibles en la prueba (7.1) | https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V |
| Kenjo | Excluye la responsabilidad objetiva por defectos iniciales (11.2) y responde del retraso en el aviso del defecto (11.6) | mismo | V |
| Kisi | Devolución del hardware en 30 días desde el envío con autorización, con todos los componentes y en condiciones sustancialmente iguales; devolver no cancela la suscripción | https://getkisi.com/legal/hardware-policy | V |
| Samsara | Hardware de prueba que debe volver en 30 días tras el fin de la prueba o se desactiva y se cobra | https://www.samsara.com/hardware-warranty | R |
| Verkada | Devolución de cortesía de 30 días, a pedir por correo dentro del plazo | https://legal.verkada.com | R |
| Toggl | Desistimiento de 14 días para consumidores que acrediten su condición, con reducción proporcional por el uso (20) | https://toggl.com/legal/terms/ | V |
| Zendesk | Garantía de que el servicio funcionará sustancialmente según la documentación; remedio único corregir o resolver con reembolso (8.2) | https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V |
| Sesame | Autoriza el acceso del soporte previa petición del cliente para resolver incidencias (7); 98 por ciento de disponibilidad con esfuerzos razonables (7) | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |

**Qué se aprende.** Kenjo ofrece el modelo más cercano a lo que pide el propietario, con una **aceptación tácita por transcurso del periodo de prueba**: si el cliente no comunica defectos por escrito dentro del periodo, se entiende que acepta. Los plazos para devolver hardware que se leen en el mercado son de 30 días. Nadie de los leídos publica un temporizador de gracia automático visible para el cliente; es una diferencia de producto posible, que además genera evidencia con hora del servidor.

## 4. Textos alternativos

El mecanismo propuesto es el mismo en las tres versiones: **(1)** al terminar la instalación, el instalador y la empresa firman un acta de instalación que anota qué se instaló y su estado; **(2)** desde la firma empieza un periodo de gracia con un temporizador en la consola y avisos al administrador de la empresa; **(3)** durante el periodo la empresa comunica defectos por la consola o por escrito; **(4)** al vencer el temporizador sin defectos críticos abiertos, la instalación queda aceptada y empiezan permanencia y cobro, con un acta de aceptación que queda en el libro con la hora del servidor. Lo que cambia es la duración, el efecto de no contestar y las consecuencias de un defecto.

### Versión A. Protectora de OpskrOn

> **Acta de instalación.** Terminada la instalación, las partes firmarán un acta electrónica con el detalle de lo instalado. Con la firma comienza un periodo de gracia de [cuarenta y ocho] horas.
>
> **Aceptación tácita.** Si dentro del periodo de gracia la Empresa no comunica por escrito defectos concretos que impidan el uso del Servicio, la instalación se entenderá aceptada al vencer el temporizador del Servicio, que se computa con la hora del servidor, y desde ese momento empiezan la permanencia y el cobro. Las anomalías no comunicadas dentro del plazo no impiden la aceptación ni dan derecho a reclamar.
>
> **Defectos.** Si la Empresa comunica un defecto, OpskrOn lo corregirá en un plazo razonable y la aceptación se producirá al corregirlo, sin que ello suspenda el periodo de permanencia más de [diez] días.

**Riesgo que cubre.** Fija pronto el inicio del cobro y de la permanencia. **Riesgo que deja.** Una aceptación tácita en solo 48 horas puede considerarse desproporcionada, sobre todo si hay NFC que no se ha probado con el equipo del cliente (D-024) o placas que necesitan curado de hasta 24 horas (CATALOGO). La aceptación tácita frente a un autónomo o consumidor puede ser ineficaz (NV).

### Versión B. Equilibrada

> **Acta de instalación y gracia.** Igual que A, con un periodo de gracia de [siete] días naturales desde el acta de instalación. El Servicio muestra el temporizador al administrador de la Empresa, con avisos al 50 y al 90 por ciento del plazo y al vencimiento, enviados a la dirección designada.
>
> **Pruebas.** La lista de comprobaciones (lectura de cada placa, fichaje de prueba con cada método contratado, alta de personas, informe) forma parte del acta. La Empresa las marca en la consola; las pruebas superadas quedan registradas con la hora del servidor.
>
> **Aceptación.** La instalación se entiende aceptada: (a) cuando la Empresa lo declare en la consola, o (b) al vencer el periodo de gracia sin incidencias críticas abiertas, sin necesidad de más aviso que los enviados. Una incidencia crítica es la que impide registrar la jornada en una sede. Mientras haya una incidencia crítica abierta, el periodo se suspende y se reanuda cuando se resuelva.
>
> **Efectos.** Desde la aceptación empiezan la permanencia y las cuotas. Si no se acepta por defectos críticos no corregidos en [treinta] días por causa de OpskrOn, la Empresa podrá renunciar al pedido y OpskrOn recogerá los equipos y devolverá lo pagado por ellos.

**Riesgo que cubre.** Equilibra: el cliente tiene tiempo real para probar, el temporizador y los avisos dejan prueba de que se le informó y el cobro empieza cuando el sistema realmente funciona. **Riesgo que deja.** Es una función que hay que construir (acta, temporizador, lista de comprobaciones y avisos) y probar con teléfonos y lectores reales, que no se han probado. La definición de «incidencia crítica» debe afinarse.

### Versión C. Favorable al cliente

> **Aceptación expresa.** La instalación solo se acepta con la declaración expresa de la Empresa. El Servicio avisa al vencer el periodo de gracia de [catorce] días y a [siete] días más y, si la Empresa no responde, OpskrOn la contactará; si no responde en [treinta] días, el periodo de gracia se entiende prorrogado y no empiezan la permanencia ni las cuotas de alquiler. Durante la gracia la Empresa puede devolver los equipos sin coste ni penalización. Durante el periodo, el Servicio se factura según el plan elegido sin las cuotas de equipos alquilados.

**Riesgo que cubre.** Máxima confianza para el cliente. **Riesgo que deja.** Sin aceptación tácita, un cliente puede usar el sistema durante meses sin que empiece el cobro de los equipos; capital inmovilizado y flujo de caja en contra de OpskrOn (NV).

## 5. Orientación provisional del equipo

La versión B, con una duración de siete días y un temporizador que es el único árbitro de la hora (la del servidor). El temporizador y el acta son funciones nuevas a construir si el propietario las aprueba; mientras no existan, el texto no debe prometerlas. Se recomienda combinarlo con la prueba de 17 días del software (D-088): son dos periodos distintos, uno del software y otro de la instalación física, y el contrato debe decir cuál manda cuando coinciden.

## 6. Preguntas para el abogado

1. ¿Es válida la aceptación tácita por silencio en un contrato entre profesionales, y con autónomos o consumidores (N91)? ¿Qué debe hacer el producto para que se considere suficientemente informada (avisos, plazos, registro)?
2. ¿Qué valor probatorio tiene un acta electrónica con la hora del servidor y la firma electrónica simple de quien la acepta? ¿Hace falta firma avanzada (eIDAS, R)?
3. ¿Qué duración de la gracia es razonable para equipos físicos y para la configuración en un contrato entre profesionales?
4. **N94 y M5.** ¿Cómo interactúan el acta de entrega del alquiler (cláusula 9) y el acta de instalación? ¿Desde cuándo corre la permanencia?
5. ¿Qué es una incidencia crítica y quién la califica? ¿Puede OpskrOn fijar la definición unilateralmente?
6. ¿Puede la Empresa renunciar a la instalación en la gracia sin penalización incluso si el equipo ya está instalado y las placas pegadas en la pared?
7. ¿Debe el contrato diferenciar la gracia de la instalación de la prueba de 17 días del software y del desistimiento de consumidores?

## 7. Lo que no se pudo comprobar

El acta de aceptación, el temporizador y la lista de comprobaciones no existen como funciones. No se leyó el contrato de Verkada ni la política de Samsara, solo extractos de buscador. No se probó nada con equipos y placas reales (D-024). El mecanismo de la hora del servidor como prueba es una propiedad del libro leída en el código, no una propiedad verificada con un servicio alojado.
