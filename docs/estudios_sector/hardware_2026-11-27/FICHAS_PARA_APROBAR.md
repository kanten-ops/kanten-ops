# Fichas de compra del lote de prueba H0, para que las apruebe el propietario

29 de noviembre de 2026. Marcas: **V** leído hoy o el 28-11 en la fuente con su URL, **R** fuente secundaria, **NV** sin verificar. **No se compra nada hasta que el propietario apruebe cada ficha por escrito** (D-024). Los precios son los de tienda en el momento de la lectura, sin confirmar el IVA ni el envío, salvo que se diga. Todo esto prepara la prueba H0 de `VISION_HARDWARE.md`: comprobar que una placa real, un lector y un móvil funcionan juntos con el sistema de OpskrOn. No es una compra de producción.

## Resumen para decidir

El lote cabe en unos **150 a 170 euros** (tope aproximado, con precios de tienda a 10 unidades, sin envío ni IVA), por debajo de los 200 euros previstos. Se recomienda **no comprar móviles**, porque el propietario ya tiene un iPhone y un Android con los que probó la cola sin red. Se recomienda comprar placas, tarjetas y dos lectores distintos. Hay tres incógnitas que solo despeja la prueba física, y por eso el lote es pequeño: si el lector transmite sin alterar las órdenes del chip, con qué claves entrega cada tienda las placas, y cómo se comporta el iPhone con el mensaje firmado.

## Ficha 1. Placas antimetal y pegatinas NTAG 424 DNA

* **Qué.** Etiquetas con el chip NTAG 424 DNA, que genera un mensaje firmado distinto en cada toque.
* **Con qué.** ShopNFC: disco antimetal ø22 mm, referencia SC-N424-22, 1,35 € a 10 unidades y 0,88 € en el tramo mayor, IP54, chip de -25 a +70 °C (V, 29-11). Pegatina ø22 mm sin antimetal, referencia 3007218, 0,92 € a 10 unidades (V, 29-11). Alternativa en dólares: inlay ø25 mm de GoToTags a 0,94 USD a 10 unidades, sin antimetal (V, 29-11).
* **Cuánto.** Propuesta de cantidad: 20 discos antimetal y 20 pegatinas, unos **45 € como tope** a precio de 10 unidades (NV la cantidad, V los precios).
* **Para qué.** Montar la primera placa real contra el servidor de verificación de la subetapa 1.3 y probar toque, lectura sin aplicación en iPhone y Android, y contador creciente.
* **Por qué estos.** Son los únicos 424 con precio y existencias publicados que se leyeron. IP54 no es apto para exterior, de modo que esto no valida la intemperie. No declaran IK ni dicen con qué claves salen de fábrica (V de ausencia).
* **Qué no se compró y por qué.** El tamper loop de GoToTags figura descatalogado (V, 29-11). El TagTamper de NXP solo se muestra a clientes seleccionados (V, 28-11). Beontag no mostró un 424 antimetal (V de ausencia).
* **Antes de pagar.** Preguntar a ShopNFC por escrito con qué claves entrega los chips y si el pedido es de 10 unidades. Esa pregunta está preparada en la ficha 5, pero no se ha enviado.

## Ficha 2. Dos lectores de provisión distintos

* **Qué.** Lector USB para preparar las placas y para la prueba de aceptación de la 1.3.
* **Con qué.** Candidato A: **ACR1552U** de ACS, ISO 14443 tipo A y B partes 1 a 4, ranura SAM, soporte iOS y iPadOS 16 o superior (V, 28-11), de 46 a 50 € en tienda (R). Candidato B: **D-Logic µFR Nano**, el único fabricante leído que declara el modo SDM y SUN del NTAG 424 en su software NT4H (V, 28-11), con precio sin leer (NV).
* **Cuánto.** Unos **100 € como tope** entre los dos (50 € el A, 50 € estimados el B, NV).
* **Para qué.** Probar con una placa real que el lector transmite sin cambiar las órdenes de autenticación AES, que es lo que ninguna ficha confirma. Dos lectores de fabricantes distintos evitan que un fallo propio de uno bloquee el resultado.
* **Por qué no otros.** El uTrust 3700 F de Identiv, a 44,96 € en ShopNFC (V, 29-11), no declara el 424 en su hoja (V, 28-11). ShopNFC vende el **ACR1252U**, que es otro modelo (V, 29-11): no confundirlo con el ACR1552U.
* **Antes de pagar.** Pedir presupuesto y condiciones de devolución a D-Logic, y confirmar que el modelo del carrito dice exactamente 1552U.

## Ficha 3. Tarjetas

* **Qué.** Tarjetas PVC con NTAG 424 DNA, para el modelo con terminal y para comparar la experiencia con la placa.
* **Con qué.** ShopNFC, tarjeta PVC con IP68, 1,59 € a 10 unidades (V, 29-11). GoToTags da IP67 para la misma familia y precio en dólares (V, 29-11): la diferencia de IP no la respalda la hoja del chip.
* **Cuánto.** Propuesta: 10 tarjetas, unos **16 €**.
* **Para qué.** Tener credencial física con la misma seguridad que la placa, sin esperar a ninguna decisión de terminal.
* **Qué queda fuera de este lote.** Las tarjetas y pulseras **DESFire EV3** son otro camino con otro chip, sin IP, temperatura ni precio publicados en lo leído (V de ausencia). Se estudian después de que funcione el 424.

## Ficha 4. Teléfonos

* **Qué.** Un Android con NFC y un iPhone para las pruebas.
* **Decisión recomendada: no comprar ninguno ahora.** El propietario ya probó la cola sin red en un iPhone y un Android propios. Mientras no haya un cliente con teléfonos de empresa, se prueba con ellos.
* **Si más adelante hace falta uno rugerizado.** Samsung Galaxy XCover7: NFC «Yes» y hasta siete años de actualizaciones de seguridad (V, 29-11), unos 217 € en un revendedor (R). Su versión de Android de fábrica no figura (NV). Zebra TC22 y TC27 tienen NFC, IP68 e IP65 (V), pero su Android y su soporte no se pudieron leer (NV). Ninguno de los dos se recomienda comprar hoy.

## Ficha 5. Preguntas que enviar a los proveedores antes de pagar (no enviadas)

1. A ShopNFC: con qué claves AES entrega los NTAG 424 DNA, si es la clave de fábrica con todos los bytes en cero, y si ofrece codificación con las claves del cliente (el servicio de codificación cuesta 0,09 € por unidad, V, 29-11).
2. A GoToTags: plazo y mínimo para preconfigurar claves y mensaje firmado (declaran 500 unidades y unas tres semanas, V, 29-11).
3. A D-Logic: precio, licencia del SDK y soporte del modo SDM y SUN con el modelo µFR Nano.
4. A NXP: precio y mínimo del servicio de claves propias. Su página no los publica (V de ausencia), y la referencia de catálogo NT4H2421G0DA8 pide 28.000 unidades y 39 semanas (V, 29-11), así que no es una opción para el lote H0.

## Lo que no se recomienda comprar ahora

* PDAs y terminales de 300 a 1.760 € (Datalogic Memor 12 de 1.665 a 1.760 €, Sunmi V3 MIX, tabletas de firma Wacom): no hacen falta para H0.
* Balizas Bluetooth y nodos de ancla: no pasaron de corroboración y exigen decisión previa.
* TagTamper de NXP y los tamper loops: no hay venta abierta.
* Servicio de claves propias de NXP: mínimo y plazo fuera de alcance para una prueba.

## Cómo se sabrá que el lote sirvió

Se cumple la condición de paso de H0 a H1 de `VISION_HARDWARE.md`: **una placa real firma un toque, el servidor lo verifica, y el aparato lo hace sin aplicación** en el iPhone y en el Android del propietario. Además, en cada lector, el flujo completo de provisión funciona con una placa real. Con eso se redacta el informe del experimento, que firma el propietario o el revisor humano, y se cierran las fichas definitivas.

## Qué decide el propietario

Una respuesta por ficha: **aprobada**, **aprobada con cambios** (por ejemplo, otra cantidad) o **rechazada**. Hasta entonces no se compra, no se envía ningún correo a proveedores y no se pide ningún presupuesto.
