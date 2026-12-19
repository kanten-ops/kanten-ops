# Inventario de compra: qué comprar para probar y para el primer despliegue

Versión 0.1, 19 de diciembre de 2026, borrador para aprobación del propietario. Es la lista exacta de lo que hay que comprar, en dos niveles: lo mínimo para probar todo en una mesa y el kit para una sede real. La compra la hace el propietario y OpskrOn no maneja datos de pago (D-016). Hasta que apruebes esta lista por escrito no se compra ni se pide presupuesto a nadie (D-024).

**Marcas.** V: precio o dato leído en la fuente del proveedor o del fabricante, con la fecha que indica el estudio de hardware del repositorio. R: precio de un revendedor o de un extracto de buscador, o dato del repositorio que no se pudo releer. NV: sin verificar o cifra de ejemplo del repositorio (D-106, plan de negocio) que no es un precio de tienda. No hay en este documento ningún precio inventado: donde el repositorio no trae cifra, la celda dice «sin precio, NV» y esa partida no entra en los totales.

**Cómo leer los precios.** Son de listado, sin IVA confirmado salvo que se diga y sin gastos de envío. ShopNFC anunció envío gratis a España en 6 a 10 días laborables y exprés desde 8,90 euros (V, 21-11-2026). Antes de pagar, comprobar en el carrito si el precio lleva IVA. Una empresa con NIF-IVA puede tener inversión del sujeto pasivo en compras intracomunitarias (NV, lo confirma la gestoría).

## 1. Lo que hay que saber antes de abrir la cartera

1. **Ningún lector de esta lista declara por escrito el NTAG 424 DNA con su autenticación**, salvo el software de D-Logic para su familia µFR (V, estudio del 28-11-2026). Por eso el primer día de pruebas decide si cada lector sirve, y por eso se compran dos lectores de fabricantes distintos en el nivel recomendado: si uno falla, el otro no bloquea el trabajo.
2. **La herramienta que graba las claves con un lector real todavía no existe.** Lo construido es la lógica de la provisión y una placa simulada (`supabase/functions/_shared/provision.ts`). El adaptador al lector se escribirá con `ntag424-pcsc` (MIT) y `pyscard` cuando haya lector y placas (NV). Comprar el lector es lo que permite escribirlo. La guía de instalación lo explica con detalle.
3. **Las claves las pone OpskrOn.** No se paga el servicio de carga de claves de 500 euros de ShopNFC (D-078). Se piden las etiquetas con claves de fábrica y sin bloquear la configuración.
4. **Dos preguntas por escrito al vendedor antes de pagar** (ficha 5 de `docs/estudios_sector/hardware_2026-11-27/FICHAS_PARA_APROBAR.md`, todavía sin enviar): con qué claves AES entrega los NTAG 424 DNA (si es la de fábrica con 16 bytes a cero) y si el pedido mínimo es de 10 unidades por referencia. Sin esa respuesta no se paga.
5. **Un lote de placas de prueba no es un lote de producción.** Los chips de prueba se destruyen en los ensayos de revocación y de corte de provisión. No se instalan en un cliente.
6. **El propietario ya tiene un iPhone 17 (R) y una tableta Apple.** El iPhone 17 cumple el mínimo de lectura en segundo plano. La tableta Apple no lee NFC (NV) y no sirve para la prueba de la placa. Por eso no entran en la compra, salvo el iPhone usado del nivel recomendado, que prueba el mínimo admitido y no el último modelo.

## 2. Nivel 1: mínimo para probar todo en una mesa

Objetivo: demostrar con aparatos reales la cadena completa. Una placa real se toca, el móvil lee la URL, el servidor verifica la firma y el contador, el fichaje entra en el libro, y las revocaciones y repeticiones se rechazan. Es la condición de paso de H0 a H1 de `docs/VISION_HARDWARE.md`.

| N.º | Artículo y modelo concreto | Proveedor y precio de listado | Cant. | Subtotal | Qué prueba cubre | Qué pasa si se omite |
|---|---|---|---|---|---|---|
| 1 | Lector USB de sobremesa **ACS ACR1552U** (no confundir con el ACR1252U, que es otro modelo) | ShopNFC 49,90 € (R); aio.lv 46,49 € con IVA (R). Ficha de ACS leída: ISO 14443 tipo A y B partes 1 a 4, USB-A o USB-C, PC/SC, ranura SAM, soporte de iOS y iPadOS 16 o superior (V, 28-11-2026) | 1 | 49,90 € | Provisión con el lector real: selección de la aplicación NDEF, autenticación AES, cambio de clave, activación de SDM (los cinco pasos de la sección 4 del área 1 del estudio) | No se puede grabar ninguna placa con claves propias. Solo queda el simulador, que prueba el servidor y no el chip |
| 2 | Disco antimetal NTAG 424 DNA ø22 mm, ref. SC-N424-22 | ShopNFC 1,35 € a 10 unidades; hasta 0,88 € en el tramo mayor; IP54, chip de -25 a +70 °C, mínimo 10 (V, 29-11-2026). D-016 leyó 1,22 € a 50 (V, 25-11-2026) | 10 | 13,50 € | Placa de pared sobre metal: entrada, salida, ronda; repuesto en reserva; placa para destruir en los ensayos | Sin placa antimetal no se prueba el caso de una puerta o un armario metálico |
| 3 | Pegatina NTAG 424 DNA ø22 mm Circus Pro, ref. 3007218 | ShopNFC 0,92 € a 10 unidades; 0,88 a 50; 0,79 a 100 (V, 29-11-2026). Mínimo 10 | 10 | 9,20 € | Placa sobre pared pintada o azulejo; prueba con funda y sin ella | Se pierde la comparación entre superficie normal y metal |
| 4 | Tarjeta PVC NTAG 424 DNA 85 × 54 mm, ref. 0501600702 | ShopNFC 1,59 € a 10 unidades; 1,49 a 50; 0,95 a 200; IP68 según su hoja (V, 29-11-2026). Mínimo 10 | 10 | 15,90 € | Tarjeta personal para la tableta o el terminal de la sede, y comparación con la placa | Sin tarjetas no se prueba el modo «tarjeta_terminal» ni el alta y sustitución de una tarjeta |
| 5 | Teléfono Android con NFC y Chrome | Ya lo tiene el propietario (D-016), con NFC por comprobar en Ajustes. Si no lo trae: Samsung Galaxy A16 5G 113 € (R, rango de 113 a 119 € según tienda; confirmar en la ficha oficial que la variante lleva NFC) | 0 o 1 | 0 € (o 113 €) | Lectura de la placa con Web NFC en Chrome para Android (desde la versión 89, V MDN 28-11-2026), instalación de la PWA y del APK | Sin Android con NFC no hay prueba de placa. Solo el QR de respaldo |
| 6 | Consumibles de mesa: alcohol isopropílico y paños sin pelusa, cinta de doble cara pequeña, bolsas y etiquetas para rotular cada placa con su número de inventario | Sin precio en el repositorio, NV | 1 juego | sin precio, NV | Poder identificar cada placa y pegarla sin dañar la mesa de ensayo | Placas sin rótulo: se pierde el hilo de cuál es cuál al revocar |

**Total del nivel 1 con precio leído: 88,50 € sin IVA ni envío** (49,90 + 13,50 + 9,20 + 15,90). Con el Android condicional: 201,50 €. El total no incluye la partida 6.

Cuánto cubre este nivel: la cadena completa del servidor y la consola con aparato real, un solo lector, un solo teléfono. Lo que no cubre: el iPhone, una tableta de quiosco, una PDA y un segundo lector.

## 3. Nivel 2: recomendado, mesa ampliada y una sede de ensayo propia

Añade lo necesario para probar los cinco modelos de captura, un segundo lector, los iPhone y Android que hay en el mercado de gama baja, la tableta de quiosco y una sede real propia (por ejemplo, la oficina del propietario o un local prestado, con acta de préstamo, D-007). Todo con datos ficticios hasta que el sistema esté garantizado (CLAUDE.md, sección 9).

### 3.1 Lectores, etiquetas y tarjetas

| N.º | Artículo y modelo concreto | Proveedor y precio de listado | Cant. | Subtotal | Qué prueba cubre | Qué pasa si se omite |
|---|---|---|---|---|---|---|
| 1 | Lector **ACS ACR1552U** (principal) | ShopNFC 49,90 € (R) | 1 | 49,90 € | Provisión por PC/SC, que es el protocolo que usa `ntag424-pcsc` (MIT) y por tanto el camino más corto para escribir la herramienta (NV, inferencia de OpskrOn) | Ver nivel 1 |
| 2 | Lector **D-Logic µFR Nano** (segundo, de otro fabricante) | Sin precio leído; la ficha 2 estima unos 50 € (NV). Es el único fabricante cuya página declara lectura SDM y SUN del NTAG 424 en su software NT4H (V, 28-11-2026). Pedir presupuesto, condiciones de devolución y licencia del SDK, que la página no declara (NV) | 1 | unos 50 €, NV | Segundo camino de provisión. Evita que un filtrado de órdenes del chip en un solo lector bloquee todo | Si el ACR1552U filtra las órdenes AES, no hay alternativa y la prueba se detiene hasta comprar otro lector |
| 3 | Disco antimetal ø22 mm, SC-N424-22 | ShopNFC 1,35 € a 10 unidades (V, 29-11-2026) | 20 | 27,00 € | Entrada, salida y ronda de la sede propia, repuestos y placas de ensayo destructivo (corte durante la provisión, revocación, sustitución) | Faltan unidades para repetir los ensayos que destruyen una placa |
| 4 | Pegatina ø22 mm, ref. 3007218 | ShopNFC 0,92 € a 10 unidades (V, 29-11-2026) | 20 | 18,40 € | Placas sobre pared y mesas, con funda y sin ella | Igual que arriba |
| 5 | Tarjeta PVC, ref. 0501600702 | ShopNFC 1,59 € a 10 unidades (V, 29-11-2026) | 20 | 31,80 € | Diez personas ficticias con tarjeta, más repuestos, sustitución y baja | Sin cantidad suficiente no se prueba la regla de una sola tarjeta viva por persona |

No se compran etiquetas antimanipulación. El TagTamper de NXP solo se ofrece en oblea y en muestreo a clientes seleccionados, y el tamper loop de GoToTags figura descatalogado (V, 29-11-2026). Tampoco se compra la codificación de ShopNFC (0,09 € por unidad, V) porque las claves las pone OpskrOn (D-078). Una alternativa fuera de la UE, el disco antimetal de 30 mm de Seritag (1,50 USD a 10 unidades, V, 28-11-2026), exige aduanas e IVA de importación tras el Brexit (NV) y no se recomienda para esta compra.

### 3.2 Teléfonos, tableta y PDA

| N.º | Artículo y modelo concreto | Proveedor y precio de listado | Cant. | Subtotal | Qué prueba cubre | Qué pasa si se omite |
|---|---|---|---|---|---|---|
| 6 | Android de gama baja con NFC: **Samsung Galaxy A16 5G** 4/128 GB | 113 € (R, rango 113 a 119 € según tienda). Confirmar NFC y variante 5G en la ficha oficial antes de pedir | 1 | 113,00 € | Fichar con placa en el móvil más habitual de una plantilla de limpieza; rendimiento de la cola cifrada en un móvil modesto (50 fichajes sin red) | Se prueba solo con el móvil del propietario, que no representa a los trabajadores |
| 7 | Android rugerizado económico: **Ulefone Armor X12 Pro** | 158,99 € en PcComponentes (R); unos 127 € en aio.lv (R). NFC declarado para pagos en aio.lv (R); la hoja del repositorio dice «NFC sin confirmar»: comprobar en la ficha oficial | 1 | 158,99 € | Modelo de gama baja rugerizada, que es el que CLAUDE.md prevé para PDA en modo kiosco | Sin él no se mide la compatibilidad de la marca china con Chrome y Web NFC |
| 8 | Android rugerizado de empresa: **Samsung Galaxy XCover7 Enterprise Edition** | Unos 217 € (R, gomibo.lu). Su ficha oficial dice NFC «Yes» y hasta siete años de actualizaciones de seguridad (V, 29-11-2026); Android de fábrica sin declarar (NV) | 1 | 217,00 € | Equipo de referencia con soporte largo, base de comparación para PDA y para el modo kiosco | Se prueba solo con rugerizados chinos sin política de actualizaciones clara |
| 9 | iPhone usado, XS o XR o 11 con iOS reciente | Sin precio en el repositorio, NV | 1 | sin precio, NV | Mínimo admitido para fichar con placa: lectura en segundo plano y apertura en Safari. El iPhone 17 del propietario prueba el caso cómodo, no el mínimo | La prueba de iPhone solo cubre el aparato más nuevo |
| 10 | Tableta Android con NFC para el quiosco | No hay un modelo con NFC y precio verificado en el repositorio. Cifra de ejemplo de D-106: 300 € de coste (NV). Candidatos por ficha: Sunmi V3 MIX, 10,1 pulgadas, NFC tipo A y B, SUNMI OS 4.0 sobre Android 13 (V), 532,40 € en ShopNFC (R) y Galaxy Tab Active5 (NFC no leído, R). Elegir por ficha oficial con NFC confirmada | 1 | 300,00 €, NV (ejemplo) | Quiosco con PIN y con tarjeta, modo kiosco, carga continua, lectura de tarjeta. Es el equipo que luego se vende o se alquila | Sin tableta no se prueba el modelo 2 (kiosco interior NFC) ni se mide la cuota de alquiler |
| 11 | PDA rugerizada con escáner (modelos D y H) | Sin precio, NV. Pedir cotización a un distribuidor de Zebra TC22 o TC27 (NFC y IP68 en su ficha, V) o de Chainway P100 BC. D-106 usa 400 € de coste como ejemplo (NV) | 0 en este nivel | sin precio, NV | Escáner y firma táctil para rondas | No se prueba el modelo 5. No hace falta para H0, y el estudio de hardware desaconseja comprar PDA ahora |

Candidatos que se descartan hoy: Datalogic Memor 12 (de 1.665 a 1.760 €, sin stock, V) y Wacom STU-430 o STU-540 (de 187 a 335 €, R) porque la firma táctil se prueba con la pantalla de la tableta.

### 3.3 Soportes, fundas, cargadores y material de instalación

Todos estos precios son los de ejemplo de D-106 o del paquete del modelo C (NV) o no existen en el repositorio.

| N.º | Artículo | Precio | Cant. | Subtotal | Uso y prueba que cubre | Qué pasa si se omite |
|---|---|---|---|---|---|---|
| 12 | Soporte o cubierta transparente de pared para placa | 2,50 € por unidad, ejemplo de D-106 (NV) | 6 | 15,00 € (NV) | Protege la placa instalada y permite probar lectura con cubierta puesta (prueba de aceptación 5) | Se instala sin cubierta y no se prueba el caso real |
| 13 | Etiqueta QR impresa de respaldo, una por placa | 0,40 € por unidad, ejemplo de D-106 (NV) | 6 | 2,40 € (NV) | Método de respaldo para iPhone sin lectura y para fallo de NFC | No se prueba el respaldo |
| 14 | Cinta VHB (espuma acrílica doble cara), rollo de 12 mm | Unos 120 € sin IVA en Bélgica, rango de 100 a 150 € (R, paquete modelo C). Es compra de rollo grande para varias sedes | 1 | 120,00 € (R) | Fijar placas en pared, azulejo y metal | Alternativa de menor coste: tiras precortadas, sin precio en el repositorio (NV) |
| 15 | Soporte de sobremesa o de pared para la tableta | Sin precio, NV | 1 | sin precio, NV | Tableta fija, a la altura de 0,80 a 1,20 m del suelo propuesta por la guía | La tableta queda suelta sobre una mesa y no se prueba el uso real |
| 16 | Cargador continuo USB-C de 20 W o más y cable de 2 m, uno por tableta o PDA | Sin precio, NV | 3 | sin precio, NV | Alimentación de quiosco las 24 horas y prueba de batería | La tableta se descarga en un turno y falla la prueba |
| 17 | Fundas para el Android, el XCover7 y la tableta | Sin precio, NV | 3 | sin precio, NV | Prueba de lectura con funda gruesa, que es la causa más probable de lectura fallida | No se detecta un fallo de lectura con funda |
| 18 | Precintos de seguridad numerados | Sin precio, NV | 20 | sin precio, NV | Antimanipulación mecánica y registro del número en el acta | No se prueba la rotura de precinto como incidencia |
| 19 | Etiquetas adhesivas de rotulación (ENTRADA, SALIDA, ZONA) y cartel de una página | Sin precio, NV | 1 juego | sin precio, NV | El trabajador sabe dónde tocar. Objetivo de formación de 10 minutos | Los usuarios de prueba no encuentran la placa |
| 20 | Alcohol isopropílico, paños, silicona o sellador, tornillería antivandálica y tacos | Sin precio, NV | 1 juego | sin precio, NV | Preparar superficie, sellar y fijar en zona de riesgo | La placa se despega en 24 horas |
| 21 | Detector de cables y tuberías | Sin precio, NV | 1 | sin precio, NV | Taladrar sin riesgo si se instala en una pared real | No se debe taladrar sin él |
| 22 | Cable de datos USB-C de buena calidad y alargador con regleta para la mesa | Sin precio, NV | 1 juego | sin precio, NV | Provisión sin cortes de alimentación | Una desconexión durante el cambio de claves puede dejar una placa a medias. La herramienta lo prevé y se reanuda, pero conviene no provocarlo |

### 3.4 Total estimado del nivel 2

| Concepto | Importe |
|---|---|
| Partidas con precio leído (V o R) | 616,09 € (49,90 + 27,00 + 18,40 + 31,80 + 113,00 + 158,99 + 217,00) |
| Partidas con cifra de ejemplo del repositorio (NV) | 487,40 € (µFR Nano 50 + tableta 300 + soportes 15 + QR 2,40 + VHB 120) |
| **Total estimado del nivel 2** | **1.103,49 € sin IVA ni envío** |
| Partidas sin precio en el repositorio (NV) | iPhone usado, PDA con escáner, soporte de tableta, cargadores y cables, fundas, precintos, rótulos, material de fijación, detector de cables |

## 4. Kit de una sede real de cliente

Valores por sede tipo: 15 personas, un acceso de personal, rondas por una zona. Es lo que el propietario compra para entregar después de la aprobación del cliente, no lo que se compra para probar. Los precios son los mismos de arriba. Con un volumen mayor bajan los tramos de ShopNFC (la tarjeta pasa de 1,59 a 0,95 € desde 200 unidades).

| Concepto | Cantidad por sede | Precio unitario | Subtotal | Marca |
|---|---|---|---|---|
| Disco antimetal con soporte y QR: entrada, salida, ronda y un repuesto | 4 | 1,35 + 2,50 + 0,40 = 4,25 € (D-106 usa 4,12 € con disco de 1,22 €) | 17,00 € | Disco V; soporte y QR NV |
| Pegatina adhesiva con QR: una de zona interior y un repuesto | 2 | 0,92 + 0,40 = 1,32 € | 2,64 € | Pegatina V; QR NV |
| Tarjeta personal: 15 personas más 2 de reserva | 17 | 1,59 € | 27,03 € | V |
| Tableta Android con NFC y soporte, solo si el cliente no trae la suya | 1 | 300 € de coste, ejemplo (NV) | 300,00 € | NV |
| Cargador y cable de la tableta | 1 | Sin precio, NV | sin precio | NV |
| Consumibles de instalación: alcohol, paños, adhesivo, silicona, precintos, rótulos | 1 juego | Sin precio, NV | sin precio | NV |
| **Total por sede con precio o ejemplo** | | | **346,67 €**, de los que 34,27 € son precios leídos y 312,40 € son ejemplos NV | |

El precio al que se vende a un cliente sale de `sitio/src/datos/hardware.json` (D-106): placa antimetal 10,50 €, placa adhesiva 3,50 €, tarjeta 2,50 €, tableta 390 € o alquiler de 26 € al mes a 24 meses. Ese margen es el que paga la grabación de claves, el envío, las reposiciones y la garantía.

**Orden de compra recomendado.** Primero el nivel 1 con el segundo lector del nivel 2 y el Android en caso necesario. Con el resultado de la prueba de los cinco pasos se confirma qué lector sirve y qué tableta y qué PDA conviene comprar. No se compran teléfonos de sede, PDA ni tabletas de cliente antes de probar al menos una unidad de cada modelo con una placa real, porque ningún modelo de tableta se ha probado con una placa real (D-024, D-106).

## 5. Recepción de un pedido, para no instalar una pieza equivocada

Al recibir cada lote, antes de usarlo:

1. Contar las unidades y comparar con el albarán. Guardar la factura y la hoja de envío.
2. Anotar el proveedor, la referencia, el lote y la fecha de entrega. Es el registro de garantía de la cadena (ver `NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`).
3. Pasar cada etiqueta por el lector de la herramienta para leer su UID y comprobar que responde y que sus claves son las de fábrica con todos los bytes a cero (NV: hasta ahora ningún proveedor lo confirma en su ficha).
4. Guardar la lista de UID en un fichero protegido. El UID no es secreto, pero asocia la etiqueta a la sede y a la persona.
5. Anotar y devolver al proveedor lo que no responde, dentro del plazo de reclamación que diga el pedido. Como el comprador es un profesional, rige el contrato y, si falta, el saneamiento por vicios ocultos del Código Civil, que se extingue a los seis meses desde la entrega (art. 1490, V).
6. Prueba de autenticidad del chip (NV): la lectura del UID y de GetVersion no prueban que el chip sea genuino; la firma de originalidad Read_Sig (ECDSA secp224r1) sí, según la nota AN12196 (R, paquete modelo C).

## 6. Lo que sigue sin respuesta del propietario

1. **Aprobar por escrito cada ficha del lote de prueba** (placas, lectores, tarjetas, teléfonos) o decir los cambios.
2. **Decidir si se envía la ficha 5 a los proveedores** (preguntas de claves y de mínimos) y con qué nombre se firma, porque la entidad jurídica no existe todavía.
3. **Confirmar si su Android propio tiene NFC y Chrome** (si no lo tiene, entra el Galaxy A16 5G condicional).
4. **Elegir la tableta de quiosco** entre los candidatos cuando haya una ficha oficial con NFC confirmada.
5. **Decidir si se compra la PDA con escáner** o se difiere hasta la prueba de la tableta.

Lo que no pude comprobar: precios de fabricante, licencias de SDK, certificaciones CE y RED de cada modelo, que los chips lleguen con las claves de fábrica, y la versión de Android de fábrica de varios terminales. Todos los precios de revendedor pueden haber cambiado desde su lectura.
