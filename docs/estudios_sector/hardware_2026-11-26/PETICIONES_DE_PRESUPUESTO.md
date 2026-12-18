# Peticiones de presupuesto y de información técnica: borradores

26 de noviembre de 2026, borrador. **No se ha enviado nada.** Enviar es una acción externa y la decide el propietario, que también decide con qué nombre se firma, porque OpskrOn aún no tiene entidad jurídica (aprobación 10 del plan). Los datos entre corchetes se rellenan al enviar. Las peticiones piden presupuesto y muestras, no compran nada, y no incluyen datos personales de nadie. Están en español. Si el proveedor es extranjero, se traducen al enviarlas.

## Texto común

> Asunto: Petición de información técnica y presupuesto para etiquetas NFC NTAG 424 DNA con autenticación segura
>
> Buenos días. Somos [ENTIDAD], que desarrolla un servicio de registro de presencia con prueba criptográfica basado en etiquetas NFC NXP NTAG 424 DNA con mensaje dinámico (SDM/SUN). Verificamos en servidor el contador y el código de autenticación de cada lectura. Estamos evaluando proveedores y necesitamos información precisa antes de pedir lotes. Les rogamos respuesta por escrito a las preguntas siguientes.
>
> **Claves.** 1. ¿Entregan el producto con las claves de fábrica o pueden cargar claves propias de nuestra elección? 2. Si cargan claves nuestras, ¿cómo las recibimos y las reciben ustedes: se las enviamos cifradas, o ustedes generan un juego de claves de transporte que nosotros cambiamos al recibir? ¿Quedan almacenadas en sus sistemas, y por cuánto tiempo? 3. ¿Pueden configurar en la etiqueta el mensaje SDM, con la dirección web que indiquemos, la copia del identificador, el contador y el código de autenticación? 4. ¿Pueden bloquear la configuración?
>
> **Producto.** 5. Chip exacto y variantes disponibles. 6. Grado IP e IK, rango de temperatura de funcionamiento y de almacenamiento, resistencia a rayos UV, y comportamiento sobre metal. 7. ¿Hay versión con detección de apertura o de despegado (TagTamper)? 8. Formatos, diámetros y soportes disponibles, incluidos los de exterior y los antivandálicos.
>
> **Comercial y legal.** 9. Precio por unidad en tramos de 10, 100, 1.000 y 10.000 unidades, con y sin personalización. 10. Pedido mínimo y plazo de entrega, y plazo de reposición. 11. Declaración UE de conformidad y declaraciones RoHS y REACH, y si el producto es equipo radioeléctrico a efectos de la directiva 2014/53/UE. 12. Condiciones de garantía y de sustitución. 13. ¿Pueden enviar muestras para pruebas de compatibilidad con nuestros lectores y terminales? 14. Envío a la UE y gastos.
>
> Quedamos a su disposición para ampliar información. Gracias.

## Bloques específicos por destinatario

Se añaden al texto común o lo sustituyen en lo que corresponda.

| Destinatario | Qué pedir además | Por qué |
|---|---|---|
| ShopNFC (UE) | Codificación con claves propias, discos antimetal con NTAG 424 DNA, TagTamper, soportes y cubiertas IK07 o IK08, precio de lectores ACR1552U y ACR1555U | Ya vende lo más cercano en la UE, pero no declara quién guarda las claves |
| Identiv | Compatibilidad del lector uTrust 3700 F con NTAG 424 DNA y su autenticación, etiquetas ID-Safe con detección de apertura, versión IP68 a medida | La ficha del fabricante no se pudo leer y un distribuidor la anuncia compatible |
| Beontag y Confidex | Versiones IP68 o IP69K con NTAG 424 DNA, de rango extendido | Las IP68 halladas usan otros chips |
| Seritag (Reino Unido) | Disco antimetal NTAG 424 DNA con claves propias, y si exportan a la UE tras el Brexit con la documentación aduanera | Es el único antimetal con ese chip leído, pero está fuera de la UE |
| ACS | Compatibilidad del ACR1552U y ACR1555U con NTAG 424 DNA incluida su autenticación AES, SDK para iOS, Android y Linux, unidades de prueba | Ninguna ficha leída lo declara |
| Distribuidor de Zebra, Honeywell, Datalogic o Sunmi | Unidad de prueba, lectura de NTAG 424 DNA por NFC, servicios de Google y Chrome, años de actualizaciones, modo kiosco, precio por tramos | Faltan los precios de gama alta y la prueba del chip |
| Fabricante o distribuidor de tabletas de firma (Wacom STU u otro) | Modelos con pantalla, interfaz USB y soporte para navegador o SDK, certificación de la firma, precio por tramos | Véase la observación 1 de `ENTORNOS_Y_PUNTOS_DE_VERIFICACION.md` |

## Qué se hace con las respuestas

Cada respuesta se guarda sin editar y se contrasta con la ficha del fabricante. Las cifras entran al estudio con su marca de verificación. Ninguna respuesta compromete una compra: la decisión pasa por las fichas de qué, cómo, con qué, para qué y por qué, y por la aprobación del propietario (D-024).
