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
