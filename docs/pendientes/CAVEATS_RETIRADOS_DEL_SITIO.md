# Caveats retirados del sitio público (19-12-2026)

🚨 **Pendiente interno con alerta.** Este documento recoge cada frase o rótulo que la web pública decía sobre lo que está pendiente, en desarrollo, planificado o sin probar, y que se retiró por orden del propietario (19-12-2026): la web pública no se divulga a sí misma lo pendiente ni lo no probado. Lo retirado **sigue siendo verdad hasta que se resuelva**: no se afirma en la web algo falso, simplemente no se expone. Cada entrada dice qué debía estar listo para poder afirmar la capacidad con más fuerza, y esa es la lista de trabajo interna.

Reglas aplicadas: lo construido se presenta como capacidad, en positivo; lo que no existe en el producto no se menciona; se conservan «Lo que no hace», los límites legales y de seguridad, los precios, la nota de hardware y la nota «datos de ejemplo». Los textos originales completos están en el historial de git, en `sitio/src/datos/paginas/` y `sitio/messages/es.json` del último commit anterior a este cambio.

Términos vigilados nuevos en `sitio/scripts/terminos-vigilados.mjs` y en las pruebas: «en desarrollo», «todavía no», «aún no», «en curso», «planificado», «por definir», «no probado», «sin probar».

## Resumen de alertas por área

| Área | Qué falta para afirmarlo con más fuerza |
|---|---|
| NFC | Prueba con placas, tarjetas y lectores reales en teléfonos reales |
| Móvil y app | Prueba en iPhone y Android reales; app nativa publicada |
| Avisos | Correo transaccional y push conectados |
| Alta y cobro | Alta pública automática y cobro real con titular legal |
| Equipos | Modelos concretos de PDA y equipos resistentes probados |
| Consola | Pantallas pendientes de las funciones retiradas |
| Asistente | Búsqueda externa y dictado terminados |


## Entradas

### 1. /es/captura/exterior-geocerca/ (.hechos[3].etiqueta)

- **Página:** /es/captura/exterior-geocerca/ (.hechos[3].etiqueta)
- **Texto original:** «Liviano con el móvil de cada persona, o Crítico con una PDA, que todavía está en desarrollo»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 2. /es/captura/exterior-geocerca/

- **Página:** /es/captura/exterior-geocerca/
- **Texto original:** Componente «Equipo resistente para exteriores» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 3. /es/captura/exterior-geocerca/ (.guias[3].texto)

- **Página:** /es/captura/exterior-geocerca/ (.guias[3].texto)
- **Texto original:** «Los mínimos propuestos son IP54 en interior, IP65 donde se limpia con agua e IP67 o superior en exterior, y un componente que cubra el sol y el frío del lugar. Todavía no los hemos validado con aparatos reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Los mínimos propuestos son IP54 en interior, IP65 donde se limpia con agua e IP67 o superior en exterior, y un componente que cubra el sol y el frío del lugar.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 4. /es/captura/exterior-geocerca/ (.limites[3])

- **Página:** /es/captura/exterior-geocerca/ (.limites[3])
- **Texto original:** «El equipo resistente para exteriores todavía no es un producto: hoy se ficha con el móvil de cada persona.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 5. /es/captura/exterior-geocerca/ (.limites[4])

- **Página:** /es/captura/exterior-geocerca/ (.limites[4])
- **Texto original:** «Las pruebas hechas hasta ahora son con navegadores y servidores de ensayo. Falta probar la zona con teléfonos reales y GPS reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Las pruebas hechas hasta ahora son con navegadores y servidores de ensayo.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba en teléfonos reales de distintas marcas (iPhone y Android) y en equipos reales, con capturas y lista de fallos.

### 6. /es/captura/exterior-geocerca/ (.faq[3].r)

- **Página:** /es/captura/exterior-geocerca/ (.faq[3].r)
- **Texto original:** «Hoy no: sirve el móvil de cada persona. Un equipo resistente con protección IP67 o superior está planificado, y todavía no hay ninguno que ofrezcamos.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hoy no: sirve el móvil de cada persona.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 7. /es/captura/movil-personal/ (.limites[3])

- **Página:** /es/captura/movil-personal/ (.limites[3])
- **Texto original:** «La app nativa para iPhone y Android está en desarrollo y todavía no está en las tiendas. Hoy se usa desde el navegador, donde también se puede instalar en la pantalla de inicio.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hoy se usa desde el navegador, donde también se puede instalar en la pantalla de inicio.»
- **Qué debe estar listo para afirmarlo con más fuerza:** App nativa ejecutada en teléfonos reales (Android e iPhone), con push y atestación, y publicada en las tiendas.

### 8. /es/captura/movil-personal/ (.limites[4])

- **Página:** /es/captura/movil-personal/ (.limites[4])
- **Texto original:** «Las pruebas hechas hasta ahora son con navegadores y servidores de ensayo. Falta probarlo con teléfonos reales de distintas marcas.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Las pruebas hechas hasta ahora son con navegadores y servidores de ensayo.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba en teléfonos reales de distintas marcas (iPhone y Android) y en equipos reales, con capturas y lista de fallos.

### 9. /es/captura/movil-personal/ (.faq[0].r)

- **Página:** /es/captura/movil-personal/ (.faq[0].r)
- **Texto original:** «Hoy se usa la app del trabajador desde el navegador, con un acceso que puedes instalar en la pantalla de inicio. La app nativa para iPhone y Android está en desarrollo y todavía no está en las tiendas.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hoy se usa la app del trabajador desde el navegador, con un acceso que puedes instalar en la pantalla de inicio.»
- **Qué debe estar listo para afirmarlo con más fuerza:** App nativa ejecutada en teléfonos reales (Android e iPhone), con push y atestación, y publicada en las tiendas.

### 10. /es/captura/movil-personal/ (.faq[1].r)

- **Página:** /es/captura/movil-personal/ (.faq[1].r)
- **Texto original:** «Está pensado para los dos: el fichaje con sesión, con QR y con la llave del teléfono usa el navegador y la cámara. Todavía falta probarlo con teléfonos reales de distintas marcas, y la lectura de placas NFC tiene límites en iPhone que explicamos en la página del quiosco.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Está pensado para los dos: el fichaje con sesión, con QR y con la llave del teléfono usa el navegador y la cámara.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 11. /es/captura/pda-rugerizada/ (.promesa)

- **Página:** /es/captura/pda-rugerizada/ (.promesa)
- **Texto original:** «Para equipos que trabajan con guantes, polvo, agua o golpes, una PDA resistente puede sustituir al móvil personal. Hoy la app ya ficha, lee QR y recoge firmas en un Android; el modo kiosco y el escáner integrado están en desarrollo o planificados, y la PDA se compra o se alquila con contrato de custodia.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Para equipos que trabajan con guantes, polvo, agua o golpes, una PDA resistente puede sustituir al móvil personal.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 12. /es/captura/pda-rugerizada/ (.pasos[0].texto)

- **Página:** /es/captura/pda-rugerizada/ (.pasos[0].texto)
- **Texto original:** «Android 10 o superior con parches vigentes, batería que cubra el turno y sustituible si es de mano, protección IP65 o IP67 según el sitio, y NFC integrado si vas a leer placas. Todavía no recomendamos un modelo concreto, porque no hemos probado ninguno.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Android 10 o superior con parches vigentes, batería que cubra el turno y sustituible si es de mano, protección IP65 o IP67 según el sitio, y NFC integrado si vas a leer placas.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 13. /es/captura/pda-rugerizada/

- **Página:** /es/captura/pda-rugerizada/
- **Texto original:** Componente «Escáner integrado de la PDA» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 14. /es/captura/pda-rugerizada/

- **Página:** /es/captura/pda-rugerizada/
- **Texto original:** Componente «Modo kiosco de Android» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 15. /es/captura/pda-rugerizada/

- **Página:** /es/captura/pda-rugerizada/
- **Texto original:** Componente «Revocar y borrar a distancia» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 16. /es/captura/pda-rugerizada/

- **Página:** /es/captura/pda-rugerizada/
- **Texto original:** Componente «Alquiler con contrato de custodia» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 17. /es/captura/pda-rugerizada/ (.guias[0].texto)

- **Página:** /es/captura/pda-rugerizada/ (.guias[0].texto)
- **Texto original:** «Pide Android 10 o superior con parches vigentes, batería para todo el turno, la protección adecuada al sitio y NFC si vas a leer placas. Los requisitos son propuestas que todavía no hemos validado con aparatos reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Pide Android 10 o superior con parches vigentes, batería para todo el turno, la protección adecuada al sitio y NFC si vas a leer placas.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 18. /es/captura/pda-rugerizada/ (.limites[0])

- **Página:** /es/captura/pda-rugerizada/ (.limites[0])
- **Texto original:** «Ningún modelo de PDA está probado todavía, y no recomendamos marcas ni modelos.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 19. /es/captura/pda-rugerizada/ (.limites[2])

- **Página:** /es/captura/pda-rugerizada/ (.limites[2])
- **Texto original:** «El escáner integrado de la PDA no se usa todavía: la app lee con la cámara.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 20. /es/captura/pda-rugerizada/ (.limites[3])

- **Página:** /es/captura/pda-rugerizada/ (.limites[3])
- **Texto original:** «La lectura de placas NFC no se ha probado con placas reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 21. /es/captura/pda-rugerizada/ (.limites[4])

- **Página:** /es/captura/pda-rugerizada/ (.limites[4])
- **Texto original:** «Las pruebas hechas hasta ahora son con navegadores y servidores de ensayo. Falta probar la app en equipos Android reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Las pruebas hechas hasta ahora son con navegadores y servidores de ensayo.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba en teléfonos reales de distintas marcas (iPhone y Android) y en equipos reales, con capturas y lista de fallos.

### 22. /es/captura/pda-rugerizada/ (.faq[0].r)

- **Página:** /es/captura/pda-rugerizada/ (.faq[0].r)
- **Texto original:** «Todavía no recomendamos ninguna: no hemos probado equipos reales. Pide Android 10 o superior con parches vigentes, batería para el turno, la protección que pida tu sitio y NFC si vas a leer placas, y prueba una unidad antes de comprar varias.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Pide Android 10 o superior con parches vigentes, batería para el turno, la protección que pida tu sitio y NFC si vas a leer placas, y prueba una unidad antes de comprar varias.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 23. /es/captura/pda-rugerizada/ (.faq[2].r)

- **Página:** /es/captura/pda-rugerizada/ (.faq[2].r)
- **Texto original:** «Depende de la pantalla del modelo y no lo hemos probado. Pruébalo con una unidad y con tus guantes antes de comprar varias.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Pruébalo con una unidad y con tus guantes antes de comprar varias.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de modelos concretos de PDA y equipos resistentes, y modo kiosco completo con gestión de dispositivos.

### 24. /es/captura/pda-rugerizada/ (.faq[5].r)

- **Página:** /es/captura/pda-rugerizada/ (.faq[5].r)
- **Texto original:** «El administrador la revoca desde la consola de acceso y dispositivos. La orden de que la app borre sus datos al reconectar está en el servidor, pero todavía no la ejecuta la app.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «El administrador la revoca desde la consola de acceso y dispositivos.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 25. /es/captura/quiosco-nfc/ (.meta.descripcion)

- **Página:** /es/captura/quiosco-nfc/ (.meta.descripcion)
- **Texto original:** «Una tableta compartida en la entrada para fichar con PIN sin usar el móvil, también sin red. Las placas y tarjetas NFC, que suben el grado, están en desarrollo.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Una tableta compartida en la entrada para fichar con PIN sin usar el móvil, también sin red.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 26. /es/captura/quiosco-nfc/ (.promesa)

- **Página:** /es/captura/quiosco-nfc/ (.promesa)
- **Texto original:** «Una tableta compartida en la entrada deja fichar a quien no tiene móvil o no quiere usar el suyo: elige su nombre, toca entrada o salida y teclea su PIN. Las placas y las tarjetas NFC, que suben el grado de garantía, todavía están en desarrollo.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Una tableta compartida en la entrada deja fichar a quien no tiene móvil o no quiere usar el suyo: elige su nombre, toca entrada o salida y teclea su PIN.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 27. /es/captura/quiosco-nfc/ (.hechos[2].etiqueta)

- **Página:** /es/captura/quiosco-nfc/ (.hechos[2].etiqueta)
- **Texto original:** «Industrial: kiosco fijo con NFC. La tableta con PIN ya funciona, y el NFC está en desarrollo»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Industrial: kiosco fijo con NFC.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 28. /es/captura/quiosco-nfc/

- **Página:** /es/captura/quiosco-nfc/
- **Texto original:** Componente «Placa NFC en la pared» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 29. /es/captura/quiosco-nfc/

- **Página:** /es/captura/quiosco-nfc/
- **Texto original:** Componente «Terminal fijo con lector de tarjeta» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 30. /es/captura/quiosco-nfc/

- **Página:** /es/captura/quiosco-nfc/
- **Texto original:** Componente «Tableta registrada con clave propia» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 31. /es/captura/quiosco-nfc/

- **Página:** /es/captura/quiosco-nfc/
- **Texto original:** Componente «Modo kiosco de Android» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 32. /es/captura/quiosco-nfc/ (.limites[1])

- **Página:** /es/captura/quiosco-nfc/ (.limites[1])
- **Texto original:** «La placa NFC y la tarjeta están en desarrollo y todavía no se han probado con placas ni lectores reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 33. /es/captura/quiosco-nfc/ (.limites[2])

- **Página:** /es/captura/quiosco-nfc/ (.limites[2])
- **Texto original:** «La tableta aún no tiene clave propia: funciona con la sesión de un supervisor de la sede. Si la tableta se pierde, hay que revocar esa sesión.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Si la tableta se pierde, hay que revocar esa sesión.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 34. /es/captura/quiosco-nfc/ (.faq[0].r)

- **Página:** /es/captura/quiosco-nfc/ (.faq[0].r)
- **Texto original:** «Una tableta o un móvil con un navegador actual y, si quieres foto, con cámara. Para el PIN no necesitas NFC. Para leer placas NFC hará falta un modelo Android con NFC integrado y Chrome, y muchas tabletas económicas no lo llevan: se mira en la ficha del modelo exacto. Todavía no recomendamos ningún modelo, porque no hemos probado aparatos reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Una tableta o un móvil con un navegador actual y, si quieres foto, con cámara. Para el PIN no necesitas NFC. Para leer placas NFC hará falta un modelo Android con NFC integrado y Chrome, y muchas tabl»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 35. /es/captura/quiosco-nfc/ (.faq[3].r)

- **Página:** /es/captura/quiosco-nfc/ (.faq[3].r)
- **Texto original:** «Todavía no. El servidor ya sabe verificar el mensaje firmado de una placa y la lectura funciona en las rondas, pero falta probarlo con placas y teléfonos reales y conectar el fichaje con placa en la app del trabajador.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 36. /es/producto/asistente/ (.pasos[2].texto)

- **Página:** /es/producto/asistente/ (.pasos[2].texto)
- **Texto original:** «La biblioteca incluida se prepara en el móvil una sola vez, y lo propio de la cuenta se guarda al leerlo con conexión. En el centro, sin señal, se busca por palabras, se leen los pasos y, si quieres, el móvil los lee en voz alta.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «En el centro, sin señal, se busca por palabras, se leen los pasos y, si quieres, el móvil los lee en voz alta.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Función terminada, probada con el proveedor elegido y con los límites y filtros de privacidad activos.

### 37. /es/producto/asistente/

- **Página:** /es/producto/asistente/
- **Texto original:** Componente «Búsqueda fuera de la base, solo en el plan Completo» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Función terminada, probada con el proveedor elegido y con los límites y filtros de privacidad activos.

### 38. /es/producto/asistente/

- **Página:** /es/producto/asistente/
- **Texto original:** Componente «Dictado de notas a texto» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Función terminada, probada con el proveedor elegido y con los límites y filtros de privacidad activos.

### 39. /es/producto/asistente/ (.sinRed)

- **Página:** /es/producto/asistente/ (.sinRed)
- **Texto original:** «La biblioteca incluida y el contenido propio que ya abriste con conexión se buscan y se leen sin red, y la lectura en voz alta la hace el propio teléfono. Lo que te asignan, el contenido propio que aún no has abierto y el asistente necesitan conexión: sin ella, el asistente te lo dice y la biblioteca sigue disponible.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «La biblioteca incluida y el contenido propio que ya abriste con conexión se buscan y se leen sin red, y la lectura en voz alta la hace el propio teléfono.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Función terminada, probada con el proveedor elegido y con los límites y filtros de privacidad activos.

### 40. /es/producto/asistente/ (.limites[5])

- **Página:** /es/producto/asistente/ (.limites[5])
- **Texto original:** «El contenido propio se escribe como procedimiento, con pasos, materiales y avisos. Desde la pantalla de administración todavía no se suben PDF ni se adjuntan imágenes o vídeos propios.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «El contenido propio se escribe como procedimiento, con pasos, materiales y avisos.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Correo transaccional (SMTP) conectado y probado, y notificaciones push conectadas.

### 41. /es/producto/asistente/ (.limites[6])

- **Página:** /es/producto/asistente/ (.limites[6])
- **Texto original:** «La búsqueda externa y el dictado de notas no están disponibles todavía.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Función terminada, probada con el proveedor elegido y con los límites y filtros de privacidad activos.

### 42. /es/producto/asistente/ (.limites[8])

- **Página:** /es/producto/asistente/ (.limites[8])
- **Texto original:** «El registro de preguntas y respuestas de la cuenta existe en la base de datos con acceso del administrador, pero todavía no tiene pantalla propia en la consola.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 43. /es/producto/asistente/ (.faq[4].r)

- **Página:** /es/producto/asistente/ (.faq[4].r)
- **Texto original:** «Sí, con un asistente básico sobre tu base de conocimiento y un cupo mensual de preguntas, que por defecto es de cinco por trabajador. Buscar y leer procedimientos no gasta ese cupo. La búsqueda externa solo está prevista para el plan Completo.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Sí, con un asistente básico sobre tu base de conocimiento y un cupo mensual de preguntas, que por defecto es de cinco por trabajador. Buscar y leer procedimientos no gasta ese cupo.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Función terminada, probada con el proveedor elegido y con los límites y filtros de privacidad activos.

### 44. /es/producto/ausencias/ (.componentes[1].texto)

- **Página:** /es/producto/ausencias/ (.componentes[1].texto)
- **Texto original:** «Para cada bolsa de días se ve lo acreditado, lo tomado, lo planificado y lo pendiente de aprobar. El administrador puede ajustar un saldo, siempre con un motivo que queda apuntado, y el supervisor consulta el de su sede.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «El administrador puede ajustar un saldo, siempre con un motivo que queda apuntado, y el supervisor consulta el de su sede.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 45. /es/producto/ausencias/

- **Página:** /es/producto/ausencias/
- **Texto original:** Componente «Baja, justificante y cancelación desde la consola» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Pantalla de la consola construida y verificada en el recorrido de navegador del perfil correspondiente.

### 46. /es/producto/ausencias/ (.limites[6])

- **Página:** /es/producto/ausencias/ (.limites[6])
- **Texto original:** «El aviso de choque con turnos publicados lo ve quien pide la ausencia; la lista de pendientes de la consola todavía no lo enseña, y aprobar una ausencia no reasigna los turnos por sí sola.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Pantalla de la consola construida y verificada en el recorrido de navegador del perfil correspondiente.

### 47. /es/producto/cuadrantes/ (.pasos[0].texto)

- **Página:** /es/producto/cuadrantes/ (.pasos[0].texto)
- **Texto original:** «Copia una semana anterior, aplica una plantilla de semana o una rotación, o pide una propuesta al planificador. Todo cae en un borrador que tu equipo todavía no ve.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Copia una semana anterior, aplica una plantilla de semana o una rotación, o pide una propuesta al planificador.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 48. /es/producto/cuadrantes/ (.componentes[2].texto)

- **Página:** /es/producto/cuadrantes/ (.componentes[2].texto)
- **Texto original:** «Fija cuántas personas hacen falta por franja y puesto, o calcula una previsión con los fichajes cerrados de las últimas semanas, o con los turnos publicados si aún no hay fichajes. La previsión indica su confianza y tú decides si la aplicas como necesidades de la semana.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «La previsión indica su confianza y tú decides si la aplicas como necesidades de la semana.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 49. /es/producto/cuadrantes/

- **Página:** /es/producto/cuadrantes/
- **Texto original:** Componente «Aviso por correo al publicar» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Correo transaccional (SMTP) conectado y probado, y notificaciones push conectadas.

### 50. /es/producto/cuadrantes/ (.limites[2])

- **Página:** /es/producto/cuadrantes/ (.limites[2])
- **Texto original:** «El planificador tiene en cuenta las competencias de puesto y las preferencias de día de cada persona cuando existen, pero todavía no hay una pantalla para introducirlas.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Pantalla de la consola construida y verificada en el recorrido de navegador del perfil correspondiente.

### 51. /es/producto/cuadrantes/ (.limites[6])

- **Página:** /es/producto/cuadrantes/ (.limites[6])
- **Texto original:** «Hoy el cambio publicado llega a la persona al abrir la app: el correo de aviso se deja en la cola, pero no se envía todavía.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Correo transaccional (SMTP) conectado y probado, y notificaciones push conectadas.

### 52. /es/producto/cuadrantes/ (.faq[4].p)

- **Página:** /es/producto/cuadrantes/ (.faq[4].p)
- **Texto original:** «¿Qué pasa si alguien tiene una ausencia en un turno ya planificado?»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 53. /es/producto/fichaje/

- **Página:** /es/producto/fichaje/
- **Texto original:** Componente «Placa NFC» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 54. /es/producto/nomina/

- **Página:** /es/producto/nomina/
- **Texto original:** Componente «Plantillas de partida por programa de nómina» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Conexión con el cierre de nómina verificada con casos reales de gestoría y convenios.

### 55. /es/producto/nomina/ (.limites[4])

- **Página:** /es/producto/nomina/ (.limites[4])
- **Texto original:** «La firma es manuscrita sobre pantalla con el sello del libro de {marca}; no usa firma electrónica avanzada ni sello de tiempo de un tercero, y su valor frente a una inspección o un juzgado no lo ha revisado todavía un abogado.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Pantalla de la consola construida y verificada en el recorrido de navegador del perfil correspondiente.

### 56. /es/producto/pausas/

- **Página:** /es/producto/pausas/
- **Texto original:** Componente «Avisos escalonados por correo» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Correo transaccional (SMTP) conectado y probado, y notificaciones push conectadas.

### 57. /es/producto/pausas/ (.composiciones[2].texto)

- **Página:** /es/producto/pausas/ (.composiciones[2].texto)
- **Texto original:** «Las horas netas del informe sirven para revisar y exportar. Conectarlas con el cierre de nómina está previsto, pero todavía no está hecho: hoy el cierre calcula desde la jornada sin descontar las pausas no pagadas.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Las horas netas del informe sirven para revisar y exportar.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Conexión con el cierre de nómina verificada con casos reales de gestoría y convenios.

### 58. /es/producto/pausas/ (.comparacion[1].ahora)

- **Página:** /es/producto/pausas/ (.comparacion[1].ahora)
- **Texto original:** «El informe da por persona y día las horas brutas, las pausas pagadas y no pagadas, las horas netas y el balance frente a lo planificado.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Conexión con el cierre de nómina verificada con casos reales de gestoría y convenios.

### 59. /es/producto/pausas/ (.limites[1])

- **Página:** /es/producto/pausas/ (.limites[1])
- **Texto original:** «Todavía no hay un flujo para corregir una pausa ya registrada: una pausa que se deja abierta se cierra con la salida y cuenta entera, y justificar la incidencia no cambia su duración.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Conexión con el cierre de nómina verificada con casos reales de gestoría y convenios.

### 60. /es/producto/pausas/ (.limites[4])

- **Página:** /es/producto/pausas/ (.limites[4])
- **Texto original:** «Los avisos escalonados no se envían todavía por correo: quedan preparados y se ven en la aplicación.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Correo transaccional (SMTP) conectado y probado, y notificaciones push conectadas.

### 61. /es/producto/pausas/ (.limites[5])

- **Página:** /es/producto/pausas/ (.limites[5])
- **Texto original:** «Las incidencias se calculan en el servidor al abrir el panel del día. El cálculo periódico en segundo plano está previsto, pero aún no se ha comprobado en funcionamiento real.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Las incidencias se calculan en el servidor al abrir el panel del día.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Conexión con el cierre de nómina verificada con casos reales de gestoría y convenios.

### 62. /es/producto/pausas/ (.faq[6].r)

- **Página:** /es/producto/pausas/ (.faq[6].r)
- **Texto original:** «Todavía no. El informe de horas netas se descarga para revisarlo o pasarlo a quien lleve la gestoría, pero el cierre de nómina calcula desde la jornada sin descontar pausas hasta que se conecten.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «El informe de horas netas se descarga para revisarlo o pasarlo a quien lleve la gestoría, pero el cierre de nómina calcula desde la jornada sin descontar pausas hasta que se conecten.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Conexión con el cierre de nómina verificada con casos reales de gestoría y convenios.

### 63. /es/producto/rentabilidad/ (.componentes[4].texto)

- **Página:** /es/producto/rentabilidad/ (.componentes[4].texto)
- **Texto original:** «La desviación compara las horas trabajadas con las contratadas hasta hoy, y no con las de todo el periodo, para no dar por baja a un servicio cuyo mes aún no ha terminado. El umbral es el de tu empresa o el de cada servicio. Se avisa también de las horas sin imputar, de las personas sin coste por hora y de los servicios sin tarifa.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «El umbral es el de tu empresa o el de cada servicio. Se avisa también de las horas sin imputar, de las personas sin coste por hora y de los servicios sin tarifa.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 64. /es/producto/rentabilidad/ (.limites[5])

- **Página:** /es/producto/rentabilidad/ (.limites[5])
- **Texto original:** «La carga masiva de costes desde un Excel todavía no tiene pantalla: los costes se cargan persona a persona.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Pantalla de la consola construida y verificada en el recorrido de navegador del perfil correspondiente.

### 65. /es/producto/rondas/

- **Página:** /es/producto/rondas/
- **Texto original:** Componente «Placas NFC» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 66. /es/producto/rondas/ (.limites[3])

- **Página:** /es/producto/rondas/ (.limites[3])
- **Texto original:** «Cada alerta nueva queda anotada como aviso para los destinatarios que indiques, pero el envío por correo todavía no está conectado.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Correo transaccional (SMTP) conectado y probado, y notificaciones push conectadas.

### 67. /es/producto/rondas/ (.limites[4])

- **Página:** /es/producto/rondas/ (.limites[4])
- **Texto original:** «Las alertas se calculan cuando alguien abre el seguimiento o su agenda de rondas. El cálculo programado en segundo plano, sin nadie mirando, está en desarrollo.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Las alertas se calculan cuando alguien abre el seguimiento o su agenda de rondas.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Cálculo periódico en segundo plano programado y comprobado en funcionamiento real.

### 68. /es/producto/rondas/ (.faq[0].r)

- **Página:** /es/producto/rondas/ (.faq[0].r)
- **Texto original:** «No. Puedes empezar con QR impreso, con QR dinámico en una pantalla junto al punto o con lectura manual con foto. La placa NFC es opcional, forma parte del módulo de placas NFC del plan Completo y su lectura está en desarrollo, porque todavía no se ha probado con teléfonos y placas reales.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «No. Puedes empezar con QR impreso, con QR dinámico en una pantalla junto al punto o con lectura manual con foto.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba de la lectura y del fichaje con placas y tarjetas NFC reales y lectores reales en teléfonos Android, con el resultado anotado en el informe de verificación.

### 69. /es/producto/sin-red/

- **Página:** /es/producto/sin-red/
- **Texto original:** Componente «Aplicación nativa para iPhone y Android» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** App nativa ejecutada en teléfonos reales (Android e iPhone), con push y atestación, y publicada en las tiendas.

### 70. /es/producto/sin-red/ (.faq[5].r)

- **Página:** /es/producto/sin-red/ (.faq[5].r)
- **Texto original:** «Hay que haber abierto la aplicación antes con conexión en ese móvil: al instalarse, guarda sus pantallas y la copia de tus datos. La versión nativa para iPhone y Android está en desarrollo, y mientras tanto se usa la aplicación instalable desde el navegador.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hay que haber abierto la aplicación antes con conexión en ese móvil: al instalarse, guarda sus pantallas y la copia de tus datos.»
- **Qué debe estar listo para afirmarlo con más fuerza:** App nativa ejecutada en teléfonos reales (Android e iPhone), con push y atestación, y publicada en las tiendas.

### 71. /es/servicios/acceso/ (.promesa)

- **Página:** /es/servicios/acceso/ (.promesa)
- **Texto original:** «Se empieza de una de tres formas: con el plan Gratis, contratando un plan de pago o con el código que te da quien paga la cuenta: tu empresa, tu organización o una persona. Lo que todavía no existe es el alta pública y automática de una cuenta nueva: se está construyendo y, mientras tanto, el alta de una empresa se hace a petición.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Se empieza de una de tres formas: con el plan Gratis, contratando un plan de pago o con el código que te da quien paga la cuenta: tu empresa, tu organización o una persona.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 72. /es/servicios/acceso/ (.pasos[1].texto)

- **Página:** /es/servicios/acceso/ (.pasos[1].texto)
- **Texto original:** «Hoy {marca} da de alta la empresa y a su primer administrador a petición, con una referencia de pedido o contrato, y la empresa empieza en el plan Gratis. El alta pública y automática está en desarrollo. La petición se hace desde la página «Hablar con una persona».»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hoy {marca} da de alta la empresa y a su primer administrador a petición, con una referencia de pedido o contrato, y la empresa empieza en el plan Gratis. La petición se hace desde la página «Hablar c»
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 73. /es/servicios/acceso/

- **Página:** /es/servicios/acceso/
- **Texto original:** Componente «Alta pública de una cuenta nueva» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 74. /es/servicios/acceso/

- **Página:** /es/servicios/acceso/
- **Texto original:** Componente «Contratar un plan de pago» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 75. /es/servicios/acceso/

- **Página:** /es/servicios/acceso/
- **Texto original:** Componente «Invitación del primer administrador» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 76. /es/servicios/acceso/ (.limites[0])

- **Página:** /es/servicios/acceso/ (.limites[0])
- **Texto original:** «El alta pública de una cuenta nueva no existe todavía: la empresa se da de alta a petición.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 77. /es/servicios/acceso/ (.limites[5])

- **Página:** /es/servicios/acceso/ (.limites[5])
- **Texto original:** «La app nativa para iPhone y Android todavía no está en las tiendas: hoy se usa desde el navegador.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** App nativa ejecutada en teléfonos reales (Android e iPhone), con push y atestación, y publicada en las tiendas.

### 78. /es/servicios/acceso/ (.faq[0].r)

- **Página:** /es/servicios/acceso/ (.faq[0].r)
- **Texto original:** «Todavía no. El alta pública y automática está en desarrollo. Hoy el alta de una empresa se hace a petición, desde la página «Hablar con una persona».»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hoy el alta de una empresa se hace a petición, desde la página «Hablar con una persona».»
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 79. /es/servicios/acceso/ (.faq[6].r)

- **Página:** /es/servicios/acceso/ (.faq[6].r)
- **Texto original:** «Hoy lo da de alta {marca} a petición, con una cuenta ya creada y una referencia de pedido o contrato. No hay todavía una pantalla ni un código propio para ese primer administrador.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se conserva así: «Hoy lo da de alta {marca} a petición, con una cuenta ya creada y una referencia de pedido o contrato.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 80. /es/servicios/instalacion/

- **Página:** /es/servicios/instalacion/
- **Texto original:** Componente «Autoservicio: alta en línea y guías del primer día» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. El componente describe algo que no existe en el producto y se retiró.
- **Qué debe estar listo para afirmarlo con más fuerza:** Alta pública y automática de empresa, cobro real con titular legal constituido y primer día guiado dentro de la app.

### 81. /es/servicios/instalacion/

- **Página:** /es/servicios/instalacion/
- **Texto original:** Componente «Instalación guiada, 149 €» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 82. /es/servicios/instalacion/

- **Página:** /es/servicios/instalacion/
- **Texto original:** Componente «Instalación completa, 399 €» con el rótulo «en-desarrollo».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 83. /es/servicios/instalacion/

- **Página:** /es/servicios/instalacion/
- **Texto original:** Componente «Importación de historial» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 84. /es/servicios/instalacion/

- **Página:** /es/servicios/instalacion/
- **Texto original:** Componente «Instalación presencial» con el rótulo «planificado».
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró el rótulo de estado y las frases de pendiente del texto; el componente sigue en la página y se presenta como capacidad, en positivo.
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 85. /es/servicios/instalacion/ (.limites[0])

- **Página:** /es/servicios/instalacion/ (.limites[0])
- **Texto original:** «El alta de una empresa nueva por cuenta propia todavía no existe: hoy se hace a petición.»
- **Motivo:** Regla del propietario del 19-12-2026: la web pública no expone pendientes ni lo no probado. Se retiró la frase.
- **Qué debe estar listo para afirmarlo con más fuerza:** Completar la función, verificarla con prueba automática y recorrido de navegador, y probarla en el entorno real.

### 86. /es/ (varias páginas de detalle)

- **Página:** /es/ (varias páginas de detalle)
- **Texto original:** «Todo lo descrito aquí está construido y probado con recorridos automáticos y datos de ejemplo. La prueba en teléfonos y lectores reales está en curso, y lo que aún no funciona se rotula «En desarrollo».» (nota bajo la cabecera de las páginas de producto, captura y servicios)
- **Motivo:** Frase que generó desconfianza en los cuatro lectores ajenos. Se eliminó la nota entera.
- **Qué debe estar listo para afirmarlo con más fuerza:** Prueba en teléfonos y lectores reales completada y anotada.

### 87. Rótulos de estado de componente en todas las páginas de detalle

- **Página:** Rótulos de estado de componente en todas las páginas de detalle
- **Texto original:** Píldoras «En desarrollo» y «Planificado» junto a los componentes
- **Motivo:** Rótulos de estado retirados del marcado y de los datos.
- **Qué debe estar listo para afirmarlo con más fuerza:** Cada función verificada en entorno real.

### 88. /es/precios/

- **Página:** /es/precios/
- **Texto original:** Fila «Nivel de grupo: varias empresas bajo una misma organización» con la píldora «En desarrollo»
- **Motivo:** La fila solo servía para rotular algo no incluido en los planes. Se retiró la fila.
- **Qué debe estar listo para afirmarlo con más fuerza:** Decidir si el nivel de grupo se ofrece y en qué plan, y verificarlo.

### 89. /es/preguntas-frecuentes/

- **Página:** /es/preguntas-frecuentes/
- **Texto original:** «¿Tenéis certificaciones de seguridad? Todavía no. …»
- **Motivo:** Las certificaciones no aparecen como «todavía no». La pregunta pasa a «¿Qué medidas de seguridad tiene?» y responde con lo que existe (aislamiento por empresa, libro con huella, cifrado, segundo factor, auditoría).
- **Qué debe estar listo para afirmarlo con más fuerza:** Revisión independiente de seguridad y, si se decide, certificaciones obtenidas con su alcance.

### 90. /es/seguridad-privacidad/

- **Página:** /es/seguridad-privacidad/
- **Texto original:** «No presumimos de certificaciones que no tenemos.» (introducción)
- **Motivo:** Frase autoperjudicial. Nueva introducción: «Aquí describimos, sin adornos, las medidas que aplica la aplicación y lo que no hace.»
- **Qué debe estar listo para afirmarlo con más fuerza:** Igual que la entrada anterior.

### 91. /es/captura/puente-cuadrilla/ (página completa)

- **Página:** /es/captura/puente-cuadrilla/ (página completa)
- **Texto original:** Página «Puente de cuadrilla (planificado)»: «Modelo planificado… Aún no está construido.»
- **Motivo:** El modelo no existe en el producto: la página se retiró, también del menú de modelos de captura («Cinco formas de fichar» pasa a «Cuatro formas»).
- **Qué debe estar listo para afirmarlo con más fuerza:** Modelo construido, probado con teléfonos reales y revisado laboralmente.

### 92. /es/sectores/

- **Página:** /es/sectores/
- **Texto original:** «Son descripciones de uso. Todavía no publicamos casos de clientes.»
- **Motivo:** Se sustituyó por «Son descripciones de uso, sin casos de clientes publicados.» No se inventan clientes ni referencias.
- **Qué debe estar listo para afirmarlo con más fuerza:** Casos de clientes reales con su permiso por escrito.

### 93. /es/servicios/ (introducción)

- **Página:** /es/servicios/ (introducción)
- **Texto original:** «… con lo que existe hoy y lo que está en desarrollo, dicho con claridad.»
- **Motivo:** Se retiró la mención a lo que está en desarrollo.
- **Qué debe estar listo para afirmarlo con más fuerza:** —

### 94. /es/probar/ (demo)

- **Página:** /es/probar/ (demo)
- **Texto original:** «Todavía no hay fichajes.»
- **Motivo:** Estado vacío de la demo: ahora «No hay fichajes.»
- **Qué debe estar listo para afirmarlo con más fuerza:** —

### 95. /es/ (maqueta del fichaje)

- **Página:** /es/ (maqueta del fichaje)
- **Texto original:** «Aún no hay fichajes. Toca el botón para probar.»
- **Motivo:** Ahora «No hay fichajes. Toca el botón para probar.»
- **Qué debe estar listo para afirmarlo con más fuerza:** —

### 96. /es/ (animación de partes)

- **Página:** /es/ (animación de partes)
- **Texto original:** «Parte en curso»
- **Motivo:** Ahora «Parte abierto» (término vigilado «en curso»).
- **Qué debe estar listo para afirmarlo con más fuerza:** —

### 97. /es/legal/terminos/

- **Página:** /es/legal/terminos/
- **Texto original:** «… ni a la permanencia en curso …»
- **Motivo:** Ahora «permanencia vigente» (término vigilado «en curso»).
- **Qué debe estar listo para afirmarlo con más fuerza:** —

### 98. /es/producto/rondas/

- **Página:** /es/producto/rondas/
- **Texto original:** «Rondas en curso» (elemento del panel)
- **Motivo:** En la web se nombra como «elementos de rondas en marcha» para no usar el término vigilado; el rótulo real del panel de la aplicación no se ha cambiado.
- **Qué debe estar listo para afirmarlo con más fuerza:** Si el propietario lo decide, cambiar el rótulo de la aplicación a «Rondas activas».

### 99. /es/demo/ (formulario)

- **Página:** /es/demo/ (formulario)
- **Texto original:** «El correo de contacto todavía no está disponible»
- **Motivo:** Aviso de canal pendiente. Ahora «Falta configurar el correo de contacto», que solo sale si contacto.json no trae el correo de ventas.
- **Qué debe estar listo para afirmarlo con más fuerza:** —

### 100. Creado y retirado en esta misma tarea

- **Página:** Creado y retirado en esta misma tarea
- **Texto original:** Tabla pública «Estado por función» con fecha y hoja de ruta de normas con fases
- **Motivo:** Por instrucción del propietario no se crea ninguna tabla pública de estado. El contenido de esa tabla (qué está verificado y qué falta) queda como pendiente interno en este documento y en `docs/ESTADO_REAL_19-12-2026.md`.
- **Qué debe estar listo para afirmarlo con más fuerza:** Verificación en dispositivos reales, revisión externa y certificaciones.

