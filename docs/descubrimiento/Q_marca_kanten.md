# Búsqueda de la marca Kanten en OEPM y EUIPO (1-12-2026)

La búsqueda pedida por el propietario no ha podido completarse desde esta sesión, y esta nota lo dice sin disimulo para que ningún vacío se lea como «la marca está libre». No hay ninguna conclusión sobre disponibilidad. Las marcas son V si se vio en la propia página, NV si no se pudo comprobar.

## 1. Qué se intentó y qué pasó

* **Acceso.** Para llegar a los buscadores hubo que añadir a la red de la sesión `consultas2.oepm.es`, `www.tmdn.org`, `tmdn.org` y `euipo.europa.eu`, con la autorización general del propietario para dominios oficiales. `euipo.europa.eu/eSearch` siguió sin responder (V, sin respuesta HTTP).
* **OEPM, Localizador de Marcas** (`https://consultas2.oepm.es/LocalizadorWeb/busquedaDenominacion`, consultado el 1-12-2026 entre las 7:11 y las 7:14, hora de Madrid). La página carga (V) y solo se escribió la consulta en el cuadro de denominación. Los nueve términos devolvieron una tabla vacía: Kanten, Kanten Ops, Kanten Flow, Kanten Pulse, Kanten Veritas, Kantan, Kantar, Canten y Kanthen.
* **Esos vacíos no valen como resultado.** Como control se buscó «Coca Cola» y «Telefónica», que sin duda existen como marcas, y también devolvieron una tabla vacía (V). La causa se observó en la red de la página: el script de reCAPTCHA invisible (`google.com/recaptcha/api.js`) no pudo cargarse porque el proxy de la sesión bloquea ese host (V, `ERR_TUNNEL_CONNECTION_FAILED`), de modo que la página nunca llegó a enviar la consulta al servidor. La página usa, pues, un control anti-bot que esta sesión no puede superar, y no se ha intentado sortearlo, por instrucción expresa del propietario.
* **EUIPO TMview** (`https://www.tmdn.org/tmview/`). La página responde (V, HTTP 200) pero tras ocho segundos no muestra ningún contenido ni cuadro de búsqueda en el navegador de la sesión (V). No se pudo escribir ninguna consulta. No se probó a forzar la carga de recursos.
* **Clases de Niza 9, 35, 42 y 45.** No se pudo filtrar por clase en ninguno de los dos buscadores.

## 2. Qué queda sin consultar (NV)

Todo: las cinco denominaciones, las variantes fonéticas y de grafía (Kantan, Kantar, Canten, Kanthen y las que se ocurran en k o c) y las cuatro clases de Niza, tanto en OEPM como en TMview, y también el buscador de marcas de la UE de EUIPO. Tampoco se ha buscado la marca en registros fuera de España y la UE, ni en dominios y redes sociales.

## 3. Cómo cerrarlo

1. **Lo más rápido es que el propietario escriba las consultas él mismo** en un navegador normal, sin cuenta y sin rellenar nada más que el cuadro de búsqueda: en `https://consultas2.oepm.es/LocalizadorWeb/busquedaDenominacion` con «Contenga» y cada denominación, y en `https://www.tmdn.org/tmview/` con las mismas denominaciones. Basta anotar, para cada resultado parecido, la denominación, el titular, el estado y las clases de Niza.
2. Si el propietario prefiere que lo haga el equipo, hace falta permitir `www.google.com` y `www.gstatic.com` en la red de la sesión para que el reCAPTCHA invisible cargue, y aun así la OEPM puede puntuar como robot al navegador sin interfaz y no devolver nada. En ese caso no se insistirá.
3. Una búsqueda de anterioridades con valor jurídico la entrega un agente de la propiedad industrial o un informe de anterioridades de pago. Esta consulta pública es orientativa y no sustituye ese informe. La pregunta sobre la marca está recogida en `docs/PREGUNTAS_PARA_ABOGADOS.md` y en el estudio de empresa (Q_empresa).

## 4. Efecto sobre las decisiones

Ninguno. El nombre Kanten, sus cuatro subnombres y la prohibición de usar «Fantasmas» en lo público siguen como estaban. No se registra nada ni se gasta dinero.

## 5. OMPI, Base Mundial de Marcas (1-12-2026, 7:40)

Se añadieron a la red de la sesión `branddb.wipo.int`, `www.wipo.int` y `www3.wipo.int`. La página `https://branddb.wipo.int/en/` responde (V, HTTP 200) pero no muestra ningún cuadro de búsqueda ni texto en el navegador de la sesión (V). La causa observada es que carga un control anti-bot de prueba de trabajo, Altcha, desde `cdn.jsdelivr.net`, que el proxy bloquea (V, `ERR_TUNNEL_CONNECTION_FAILED`). Es un control anti-bot, así que no se intentó superarlo ni sustituirlo, y no se escribió ninguna consulta. Resultado: **no consultada**, igual que OEPM y TMview. Tampoco se consultó el Madrid Monitor.

Para cerrarlo, el propietario puede buscar en `https://branddb.wipo.int/en/` en un navegador normal, con «Kanten» como denominación y mirando también las variantes de la sección 2. Esa base reúne las marcas internacionales de la OMPI (sistema de Madrid) y de muchas oficinas nacionales, de modo que complementa a la OEPM y a TMview sin sustituirlos. La nota completa de resultados se rellenará con lo que el propietario anote.

## 6. Resultados de la Base Mundial de Marcas de la OMPI, buscados por el propietario (1-12-2026)

El propietario hizo la búsqueda en un navegador normal y pegó tres resultados, que se recogen tal como los envió. Marca R: fuente primaria, la propia base de la OMPI, pero transcrita por el propietario y sin que el equipo haya podido abrirla, de modo que no se sabe cuántos resultados más había ni qué filtros se usaron. El texto llega traducido de forma automática: «EN LA CANTA» es casi seguro «PÅ KANTEN», el nombre noruego de la titular, y «Buena clase» es la clase de Niza.

| Denominación | Titular | Clases de Niza | Oficina y tipo | Estado | Número |
|---|---|---|---|---|---|
| PAPÁ KANTEN | Mariane, Indonesia | 29 (carne, pescado, conservas, lácteos) | Indonesia, registro nacional | Caducado el 6-9-2014 | IDM000071402 |
| PÅ KANTEN (aparece como «EN LA CANTA») | Stiftelsen På Kanten, Kragerø Filosofifestival, Noruega | 41 (educación, formación, actividades culturales) | Noruega, solicitud nacional | Finalizado | 200804014 |
| INA KANTEN | Ina Food Industry Co., Ltd., Japón | 1, 3 y 29 | Reino Unido, registro nacional | Registrado el 15-10-2021 | UK00003603730 |

**Lectura para Kanten, no es asesoramiento jurídico.** Ninguno de los tres está en las clases 9, 35, 42 ni 45, que son las de software, gestión y servicios tecnológicos que interesan a Kanten (R, clasificación de Niza). Uno está caducado hace doce años, otro finalizado y el tercero es de alimentación en el Reino Unido, un sector sin relación con el producto. Con estos tres, «Kanten» como palabra sola aparece en uso ajeno en otros sectores y países, pero no en los de Kanten. Eso es una buena señal y no una conclusión, porque faltan estos puntos:

* No se sabe si la búsqueda de la OMPI devolvió más resultados que estos tres, ni si cubría la UE, España y las marcas internacionales del sistema de Madrid (NV).
* Siguen sin consultarse la OEPM y TMview, que son las que cubren España y la UE, y la clase 45 y las variantes fonéticas (Kantan, Kantar, Canten, Kanthen) (NV).
* «Kanten» tiene además significado propio: es una palabra noruega («På kanten», al borde), y en japonés *kanten* es el agar, el gelificante, de ahí que una empresa de alimentación japonesa la use. No es un obstáculo de marca por sí mismo, pero conviene que el agente de la propiedad industrial lo valore, junto con el riesgo de confusión con marcas de clases afines a 9, 35, 42 y 45.

**Siguiente paso.** Cuando el propietario busque en OEPM y TMview, se añaden sus resultados aquí. Cuando haya presupuesto asignado a ello, el informe de anterioridades de un agente de la propiedad industrial es lo que da valor jurídico. No hay decisión que tomar todavía y no se registra nada.

## 7. Reintento de la OMPI con `www.google.com`, `www.gstatic.com` y `cdn.jsdelivr.net` permitidos (1-12-2026)

El propietario indica que su búsqueda de la OMPI devuelve unas 90 páginas de resultados. Tras permitir los tres dominios, la página de la Base Mundial de Marcas ya carga, pero muestra una casilla «No soy un robot» con el mensaje «Verificación fallida, inténtalo más tarde» (V), porque la petición de verificación a `api.branddb.wipo.int/captcha` sigue sin salir del proxy de la sesión. Es una verificación anti-bot que pide una persona: no se hace clic en ella ni se resuelve con un programa, y no se escribió ninguna consulta. Resultado: **la OMPI sigue sin poder consultarse desde esta sesión.**

Con unas 90 páginas, lo útil no es leerlas todas sino filtrar. En la propia base, el propietario puede limitar por clase de Niza (9, 35, 42 y 45) y por estado «Registrada» o «Pendiente», lo que reduce las 90 páginas a unas pocas. De lo que salga, solo importan las coincidencias o parecidos con «Kanten» en esas clases, con su titular, oficina y estado. Las demás, como las clases 1, 3, 29 o 41 de la sección 6, no afectan a Kanten salvo que un agente de la propiedad industrial diga lo contrario.
