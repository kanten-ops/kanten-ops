# Cláusula 6. Geocerca y rechazo automático del fichaje

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Regular lo que ocurre cuando una empresa activa la comprobación de zona del fichaje: qué hace OpskrOn con la posición, quién decide que un fichaje fuera de zona se rechace, qué alternativa existe para que la persona pueda registrar su jornada y quién responde si el sistema rechaza por un fallo técnico del GPS. El modo «exigir» rechaza el fichaje en el servidor sin intervención humana previa, y eso toca a la vez la información previa del artículo 90 de la LOPDGDD, las decisiones automatizadas y el deber de registro diario de jornada.

## 2. Qué hace el producto hoy

* Hay tres modos por sede: apagada, avisar y exigir [V en D-FICH-07 y en `20270120000100_fichaje_nfc.sql`].
* **Posición.** El teléfono envía la posición una sola vez, en el instante del fichaje; el servidor calcula si está dentro, fuera o sin confirmar y solo guarda el resultado, la distancia al borde y la precisión. No hay seguimiento continuo [V en `CLAUDE.md` sección 2 y en la migración].
* **Avisar.** Si no es «dentro», el fichaje se guarda con un aviso que revisa una persona.
* **Exigir.** Con «fuera de zona» o «ubicación no confirmada», el servidor **rechaza** el fichaje, sin revisión humana previa. El rechazo se anota en el libro como un evento `fichaje_rechazado` con el identificador del evento, la referencia de trabajador, el método y el motivo (`fuera_de_geocerca` o `ubicacion_no_confirmada`) [V en `fich.rechazar`, migración `20261221000100_metodos_de_fichaje.sql`, líneas 560 a 567]. La tableta de la sede y la tarjeta personal NFC no pasan por la geocerca [V en `20270120000100_fichaje_nfc.sql`, línea 523].
* La pantalla previa al fichaje informa de la posición y la comprobación del lugar (sección «posicion» de `src/privacidad/textos.ts`) y registra que la persona la leyó, sin pedir consentimiento [V en el código].
* No se ha encontrado una vía de fichaje con motivo y revisión humana para quien queda rechazado (no se buscó en toda la interfaz, NV); la pregunta N86 pide al laboralista qué alternativa mínima debe existir [V en `PREGUNTAS_NUEVAS.md`]. El texto de la app para el rechazo existe: «Estás fuera de la zona de la sede» y «No se pudo confirmar tu ubicación» (`src/fichaje/tipos.ts`, línea 163) [V].
* El artículo 90 de la LOPDGDD exige información previa, expresa, clara e inequívoca a trabajadores y representantes sobre la existencia y características de estos dispositivos y sobre los derechos de acceso, rectificación, limitación y supresión [V, según `PAQUETE_PARA_EL_ABOGADO.md`, sección 7]. El artículo 22 del RGPD (decisiones automatizadas) y el artículo 34.9 del Estatuto de los Trabajadores (registro diario) son R.

## 3. Cómo lo hacen otros

| Proveedor | Qué hace | Fuente | Marca |
|---|---|---|---|
| Sesame | En el dosier de fichaje por WhatsApp, la geolocalización tiene una casilla opcional «Bloquear fichajes» que restringe los fichajes hechos fuera del radio establecido. El dosier se refiere a ese canal; no se pudo confirmar para la app. Los fichajes desde el navegador piden activar la geolocalización del navegador. La función de fichaje geolocalizado está en planes concretos | https://assets.sesamehr.com/hubfs/ES%20-%20Sesame%20HR%20-%20%20Owner%20-%20Sesame%20WhatsApp-1.pdf; https://help.sesamehr.com/en/how-does-geolocalized-clocking-in/out-work | R |
| Sesame (condiciones) | «El mero hecho de contratar los servicios no equivale ni garantiza el cumplimiento de la normativa de gestión de jornada» y los servicios son herramientas de uso por el cliente, que responde de cumplir (13, Regulatory Compliance) | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| Jibble | Permite restringir localizaciones con geovallas, configurable por la empresa | https://www.jibble.io/es/ayuda/restriccion-de-localizaciones-con-geovallas | R |
| AEPD, guía de control de presencia con sistemas biométricos | Según un extracto, limita los tratamientos de control de presencia con decisiones automatizadas sin intervención humana con efectos jurídicos o que afecten a la persona. Es biometría y no geolocalización: sirve de analogía para el artículo 22. Hay indicios de una revisión del criterio de 2023 que no se pudo confirmar | https://www.aepd.es/guias/guia-control-presencia-biometrico.pdf | R |
| Deputy | Distingue entre herramienta y responsabilidad del cliente por la legalidad de su uso y de sus resultados (3.5.c) | https://www.deputy.com/terms/subscription-agreement | V |

**Qué se aprende.** El bloqueo por radio es una opción de configuración que existe en el mercado y que ofrece el proveedor sin garantizar el cumplimiento normativo; la responsabilidad queda en el cliente. Lo que no consta en ningún proveedor leído es una regla de «alternativa mínima» para quien queda rechazado. Es un punto donde OpskrOn puede diferenciarse, pero también donde asume más riesgo si no lo construye bien.

## 4. Textos alternativos

El texto sirve para un anexo de configuración de la geocerca y para el texto informativo.

### Versión A. Protectora de OpskrOn

> **Configuración por la Empresa.** La geocerca es una función opcional que activa y configura la Empresa por sede, eligiendo entre desactivada, aviso y exigencia. Al elegir «exigir», la Empresa decide que el Servicio rechace los fichajes cuya ubicación quede fuera de la zona definida o no pueda confirmarse. La Empresa declara que ha informado a sus personas trabajadoras y a su representación, conforme a la normativa, antes de activar cualquier modo.
>
> **Responsabilidad.** La Empresa es la responsable de decidir y de justificar el uso de la geocerca, de los efectos laborales de cada rechazo y de ofrecer a su plantilla un medio alternativo para registrar la jornada cuando el Servicio rechace un fichaje. OpskrOn no garantiza la precisión de la posición del dispositivo, que depende del teléfono, de la cobertura y del entorno, y no responde de los rechazos causados por esas circunstancias.
>
> **Posición.** OpskrOn toma la posición una sola vez en el momento del fichaje, calcula la comprobación y conserva solo su resultado.

**Riesgo que cubre.** Es la redacción más cercana a los Términos actuales: herramienta, responsabilidad del cliente, aviso de precisión. **Riesgo que deja.** Deja el diseño en manos del cliente y el producto puede ser el responsable ante la persona trabajadora si el rechazo impide registrar la jornada (N86); una declaración del cliente de que informó no sustituye a la prueba. Tiene el defecto de ofrecer a todos los clientes el modo más delicado como si fuera una opción neutra.

### Versión B. Equilibrada

> Igual que A, con estos añadidos.
>
> **Condición de activación.** Para activar «exigir», la Empresa confirma en el Servicio, con su fecha y con el nombre de quien confirma, que ha entregado la información previa a su plantilla y a su representación y que mantiene un procedimiento alternativo.
>
> **Intento rechazado.** Cada fichaje rechazado se anota en el libro como un evento de rechazo, con su fecha y hora del servidor y su motivo (el producto ya lo hace), y la Empresa garantiza que queda visible para la persona y para el supervisor, lo que hoy no consta que esté construido. Ese rastro no constituye el registro de jornada, pero sirve para acreditar que la persona intentó fichar.
>
> **Fichaje con motivo.** Tras un rechazo, la persona puede registrar su entrada o salida con una justificación; esa solicitud queda pendiente de revisión humana por el supervisor en un plazo configurable que la Empresa fija y se resuelve por una persona distinta de quien la solicita.
>
> **Revisión periódica.** OpskrOn entrega a la Empresa un informe mensual del número de rechazos por sede y motivo, para detectar fallos del GPS o de la zona.

**Riesgo que cubre.** Introduce una alternativa mínima, evidencia del intento y revisión humana, que son las tres cosas que el abogado laboralista y la AEPD probablemente piden. **Riesgo que deja.** Exige construir el fichaje con motivo y que la persona y el supervisor vean el rechazo: hoy el rechazo solo se anota en el libro y no consta una pantalla ni una vía alternativa (NV; el equipo no buscó esa pantalla en el código). El evento de rechazo lleva la referencia de trabajador y el motivo `fuera_de_geocerca`; si el abogado entiende que eso es dato de localización, hay que ajustar la retención, que en el libro no admite borrado (cláusula 3).

### Versión C. Favorable al cliente (y a la persona trabajadora)

> **El Servicio nunca impide registrar la jornada.** Si la geocerca está activada en modo «exigir» y el fichaje cae fuera de la zona, el Servicio lo guarda como pendiente de revisión por una persona y lo marca con el motivo; no lo rechaza. Cualquier decisión sobre un fichaje pendiente la toma una persona designada por la Empresa, no el Servicio. OpskrOn no ofrece un modo de rechazo automático.

**Riesgo que cubre.** Elimina el riesgo de decisión automatizada y de imposibilidad de registrar la jornada. **Riesgo que deja.** En la práctica convierte «exigir» en «avisar» y es un cambio de producto, no de contrato; pierde un argumento comercial frente a competidores que sí ofrecen bloqueo (Sesame). Además, no resuelve por sí solo la información previa de la ubicación.

## 5. Orientación provisional del equipo

La decisión sobre si el producto ofrece «exigir» es del propietario y, antes de eso, del abogado. Si se mantiene, la versión B es la que el equipo puede construir: introduce la alternativa mínima y el rastro del intento. Ningún texto debe llamar «automático» a un rechazo al que no se ha añadido una vía de revisión humana. Hasta tener dictamen de N73 y N86, el valor por defecto debe ser «avisar» y «exigir» debe quedar fuera de la oferta estándar. Esta orientación es una propuesta del equipo y no cambia ninguna decisión de producto.

## 6. Preguntas para el abogado

1. **N73.** ¿El rechazo automático por geocerca es una decisión del artículo 22 del RGPD? ¿Qué revisión material debe ofrecerse y en qué plazo?
2. **N73.** ¿Cumple el texto «Posición y comprobación del lugar» el deber de información previa del artículo 90 de la LOPDGDD? ¿Basta una pantalla en la app o hace falta entrega individual y a la representación?
3. **N86.** ¿Es compatible el rechazo con el deber de registro diario de jornada del artículo 34.9 del Estatuto de los Trabajadores? ¿Qué alternativa mínima debe existir (fichaje con motivo y revisión humana)? ¿Qué efecto tiene el rechazo sobre pagos o régimen disciplinario?
4. **N88.** ¿Hay que informar o consultar a la representación de las personas trabajadoras antes de activar el modo «exigir» (artículo 64.5.f del Estatuto, R)?
5. ¿Quién responde si el GPS falla y la persona queda sin fichar: la empresa que activó «exigir», OpskrOn o ambos? ¿Cómo debe redactarse la renuncia a garantizar la precisión del dispositivo?
6. El «intento rechazado» que propone la versión B, ¿es dato de localización? ¿Qué retención admite?
7. La tableta de la sede y la tarjeta personal NFC no pasan por la geocerca: ¿afecta eso a la información previa y a la caracterización del fichaje asistido (N87)?

## 7. Lo que no se pudo comprobar

Ninguna comprobación de zona se probó en un teléfono real; el GPS real, la precisión y los fallos en interiores no se midieron. No se leyó la guía de la AEPD ni las condiciones de Jibble. No se pudo confirmar que la casilla «Bloquear fichajes» de Sesame esté disponible fuera del canal de WhatsApp. No consta una vía de fichaje con motivo tras un rechazo ni que la persona vea su rechazo en la app; el rechazo sí queda anotado en el libro. Esto último se leyó en el código de la función `fich.rechazar`, no en un entorno que lo ejecute.
