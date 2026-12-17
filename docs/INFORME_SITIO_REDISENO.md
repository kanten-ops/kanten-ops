# Informe del rediseño del sitio (17-12-2026)

Rediseño visual de `sitio/`, pedido por el propietario después de rechazar la versión animada con tres objeciones: era básica, solo tenía texto y parecía otra web hecha con IA. No se hizo commit, push ni despliegue, y no se tocó nada fuera de `sitio/` y de este informe. Marcas: V comprobado en esta sesión con una prueba o mirando la captura, NV sin comprobar.

## 1. La dirección de diseño y por qué

El sitio anterior tenía los rasgos que hoy delatan una página generada: héroe oscuro con degradados y una red de nodos, rótulos en mayúsculas espaciadas sobre cada título, botones en píldora, tarjetas con un icono dentro de un recuadro de color y una barra de progreso en degradado. El rediseño los quita todos y parte de una idea que solo vale para este producto: **la página de inicio es el registro de un turno**. Una columna a la izquierda lleva la hora de cada tramo, un filete continuo los une y cada tramo enseña el producto en ese momento del día.

| Hora | Tramo | Qué se ve |
|---|---|---|
| 08:02 | Entrada | El móvil del fichaje, que se puede tocar, delante del panel del supervisor |
| 10:15 | Ronda | Tres lecturas hechas sin señal que pasan del móvil al servidor cuando vuelve la conexión |
| 13:30 | Cuadrante | Un turno que se mueve del viernes al jueves y la cobertura que se recalcula |
| 16:03 | Salida | La cadena de huellas del día, con un botón que altera un evento y enseña qué deja de encajar |

Después del turno, la página sigue con las seis líneas como índice, las tres capas, las tres preguntas, los límites y las cifras del propio proyecto. Todo el contenido prudente del sitio anterior se conserva: el estado del proyecto, los límites y los rótulos de datos ficticios.

El método es el de la guía Hallmark (`nutlope/hallmark`), aplicada a mano por la ruta de marca existente: se heredan los colores y las dos tipografías de `tokens.json` y se decide lo demás. Sus reglas de suelo se cumplen en lo que afecta al sitio: todo color y toda tipografía pasan por una variable de `:root`, no hay `transition: all` ni animaciones de anchura o posición, `overflow-x: clip` en `html` y `body`, foco visible en todo control, contenido completo sin JavaScript y con movimiento reducido, ningún rótulo en mayúsculas espaciadas, ninguna cifra, testimonio ni logotipo inventados. Los scripts de Hallmark, incluido su analizador, no se ejecutaron, de modo que no hay un resultado suyo que citar (NV). Hay una desviación consciente: Hallmark desaconseja dibujar marcos de dispositivo y el encargo los pedía, así que el móvil lleva un marco sobrio sin muesca ni botones dibujados.

Decisiones concretas:

* **Tipografía.** Space Grotesk en peso 500 para los títulos, grande y apretada, e Inter para el texto. Se añade Space Mono solo para horas, recibos y huellas, que es lo que da a la página su aire de registro. Las tres son SIL OFL 1.1 y van autoalojadas.
* **Color.** Fondo claro mineral y tinta de la marca. El color significa lo mismo que en el producto: verde es hecho o enviado, ámbar es pendiente, naranja es alerta y azul es aviso informativo. Por eso la banda de «producto en construcción» es ámbar.
* **Retícula.** Contenedor de 1280 px, filas separadas por filetes en lugar de cajas, un solo estilo de botón principal y radios de 10 px en controles y 14 px en imágenes.
* **Movimiento.** Tres demostraciones que explican el producto y corren una sola vez al entrar en pantalla, con un botón «Ver otra vez»: la sincronización, el turno que se mueve y la cadena. No hay bucles infinitos. El resto de la página tiene un único revelado discreto.
* **Texto.** Titular nuevo de siete palabras, «La prueba de que el trabajo se hizo», y una sola frase debajo. Se quitaron las cadenas unidas con punto medio y se revisó el texto nuevo con la guía de `blader/humanizer` y la sección 10 de `CLAUDE.md`.

## 2. Las imágenes y su origen

Las imágenes son las maquetas propias del repositorio, no fotos. `sitio/scripts/generar-capturas.mjs` dibuja en Chromium siete SVG de `docs/diseno_paneles/maquetas/`, recorta la franja de título y guarda cada vista en AVIF y WebP a 960 y 1920 px en `sitio/public/img/producto/`, con un `origen.json` que apunta al SVG de partida. Todas conservan su sello «Ejemplo, datos sintéticos» y llevan al pie «Maqueta de diseño con datos sintéticos. No es una captura de un servicio en funcionamiento» (V).

| Imagen | Maqueta de origen | Dónde se usa |
|---|---|---|
| `presencia-panel` | 02, L1 supervisor | Héroe del inicio, L1 en Producto y Cómo funciona |
| `presencia-movil` | 03, L1 móvil del operario | L1 en Producto |
| `rondas-panel`, `ordenes-panel`, `turnos-panel`, `visitantes-panel`, `seguridad-panel` | 04 a 08 | Su línea en Producto |

**No se usó ninguna foto.** Las de `docs/dosier/fotos` están descritas en el propio repositorio como «imagen de ejemplo creada con IA» (`docs/presentacion/descripcion/Kanten_descripcion_ampliada.md`) y ningún documento recoge su licencia (V, leído). Usarlas habría incumplido la condición del encargo y habría reforzado justo la objeción del propietario.

El móvil del héroe, la sincronización, el cuadrante y la cadena no son imágenes: son interfaz construida en HTML y CSS con datos ficticios rotulados. Las huellas de la cadena son SHA-256 reales, calculadas al compilar en `src/lib/cadena.ts` y recortadas a 8 caracteres; el texto dice que en el producto las calcula el servidor.

## 3. Qué cambió, por archivo

| Archivo | Cambio |
|---|---|
| `src/app/globals.css` | Reescrito entero: variables, tipografía, cabecera, botones, filas y filetes, páginas interiores, pie |
| `src/app/inicio.css` | Nuevo. Estilos solo de la página de inicio, cargados solo allí |
| `src/app/[locale]/page.tsx` | Reescrito: el turno en cuatro tramos y las secciones posteriores |
| `src/app/[locale]/producto/page.tsx` | Una maqueta de panel por línea y las tres pantallas del móvil en L1 |
| `src/app/[locale]/como-funciona/page.tsx` | El panel dibujado a mano, con su falsa barra de ventana, se sustituye por la maqueta real |
| `src/app/[locale]/layout.tsx` | Datos estructurados mínimos (`WebSite`) solo en modo público |
| `src/componentes/Captura.tsx` | Nuevo. Imagen con AVIF, WebP de reserva, dos anchos y dimensiones fijas |
| `src/componentes/CadenaDemo.tsx`, `src/lib/cadena.ts` | Nuevos. Demostración de la cadena y cálculo de huellas al compilar |
| `src/componentes/Repetir.tsx` | Nuevo. Botón «Ver otra vez» |
| `src/componentes/MaquetaFichaje.tsx` | Sin muesca dibujada, estado del turno en una tarjeta, rótulo sin punto medio |
| `src/componentes/Movimiento.tsx` | Simplificado: un solo revelado y el arranque de las demostraciones. Se quitan los contadores |
| `src/componentes/SeccionesInicio.tsx`, `FondoRed.tsx` | Eliminados |
| `messages/es.json` | Textos nuevos del inicio y de las figuras de Producto; se quitan las claves que ya no se usan |
| `scripts/generar-capturas.mjs` | Nuevo, con `npm run capturas` |
| `scripts/sincronizar-marca.mjs`, `comprobar-licencias.mjs` | Copia de Space Mono y motivo de la excepción OFL actualizado |
| `scripts/medir-peso.mjs` | Cuenta Space Mono en las tipografías e informa del peso de las imágenes, fuera del presupuesto |
| `scripts/servir.mjs` | Tipos MIME de AVIF y WebP |
| `scripts/sitio.test.mjs` | 14 pares de color nuevos en la prueba de contraste |
| `package.json`, `package-lock.json` | `@fontsource/space-mono` 5.3.1 (OFL-1.1) como dependencia de desarrollo |
| `public/img/producto/` | 28 imágenes y `origen.json`, 1,9 MB en total |

Las 13 páginas siguen existiendo con las mismas direcciones y la navegación no cambia (V, 23 enlaces internos comprobados).

## 4. Comprobado

| Comprobación | Resultado |
|---|---|
| `npm run typecheck`, `npm run lint` | Sin errores ni avisos (V) |
| `npm run licenses` | 350 paquetes, 8 con excepción escrita, ninguno AGPL, GPL ni BSL (V) |
| `npm run test:terminos` | 40 términos en 87 archivos, cero coincidencias (V) |
| `npm run test:peso` | Todas las páginas bajo 200 KB. Inicio 198,8 KB en privado y 199,4 KB en público (V) |
| `npm run test:e2e` | Las nueve comprobaciones superadas: 13 páginas, enlaces, maqueta del fichaje, formulario, 390 px sin desplazamiento horizontal, movimiento reducido, cero peticiones a terceros, sin cookies ni almacenamiento (V) |
| `npm run test:unit` | 14 de 15. Falla una prueba que ya fallaba antes de este trabajo: ver sección 5 |
| `npm run test:publico` y compilación pública | Pasan. Detalle en la sección 6 (V) |
| Contraste AA de los 24 pares de color nuevos | Todos por encima de 4,5:1; el más justo es el verde de marca sobre el fondo suave, 4,52:1 (V) |
| Capturas de inicio, producto y precios, escritorio y 390 px, claro y oscuro, a doble densidad | Tomadas y miradas (V). Rutas en la sección 7 |

**Peso.** La página de inicio pesa 198,8 KB comprimidos sin tipografías, frente a 198,8 KB antes, y el umbral de 200 KB no se tocó. El margen sigue siendo de 1,2 KB en el prototipo privado y baja a 0,6 KB en modo público. Se sostuvo sacando el CSS del inicio a su propia hoja, quitando la red de nodos y los contadores, y calculando las huellas al compilar en lugar de en el navegador. La prueba de peso no cuenta imágenes ni tipografías, y conviene decirlo: el inicio carga además una imagen con prioridad, de 31,7 KB a 960 px o 68,4 KB a 1920 px en AVIF, y las tipografías suman 88,7 KB con Space Mono (antes 72,5 KB). La página de Producto referencia siete imágenes, 224 KB a 960 px, de las que seis se cargan en diferido.

Al mirar las capturas se corrigieron cuatro defectos: las dos columnas de la sincronización no arrancaban a la misma altura, el rótulo «Cobertura de tarde» pisaba la primera cifra a 390 px, el símbolo del euro quedaba diminuto en la tipografía monoespaciada, y el panel del supervisor era ilegible reducido al ancho de un móvil, de modo que ahora se muestra a 720 px dentro de un marco que se desplaza de lado sin mover la página.

## 5. Una prueba que falla y no es de este trabajo

`npm test` se detiene en la prueba unitaria «vercel.publico.json es vercel.json sin X-Robots-Tag», que exige que `vercel.json` conserve la cabecera `X-Robots-Tag` del prototipo privado. El `vercel.json` del repositorio ya no la tiene, porque se cambió para publicar el sitio, y este trabajo no lo ha modificado (V, `git diff` vacío en ese archivo). La prueba quedó desfasada respecto a la decisión de publicar. No la he tocado ni he tocado `vercel.json`, porque arreglarla exige decidir cuál de los dos es correcto y uno de ellos gobierna el despliegue. Como `npm test` encadena sus pasos, los tres restantes se ejecutaron uno por uno y pasan.

## 6. Modo público

`npm run test:publico` pasa en las dos variantes, con contacto y sin él: términos vigilados, peso y las nueve comprobaciones de extremo a extremo en cada una, incluidos el sitemap de 13 páginas, la canónica, Open Graph y cero peticiones a terceros (V). La compilación pública `KANTEN_PUBLICO=1 KANTEN_CONTACTO=contacto@kantenops.com KANTEN_URL_SITIO=https://kantenops.com KANTEN_DESPLIEGUE=vercel npm run build` termina sin errores y deja la exportación en `sitio/out`, que el repositorio ignora (V). En modo público la página de inicio pesa 199,4 KB, porque sus metadatos son más largos, de modo que ahí el margen es de 0,6 KB.

## 7. Capturas

Están en `/tmp/claude-0/s/079110742797/scratchpad/sitio_nuevo/`, que es una carpeta temporal de la sesión. Los nombres siguen el patrón `<página>_<escritorio|movil>_<claro|oscuro>_<pliegue.png|completa.jpg>` para `inicio`, `producto` y `precios`, lo que da 24 archivos, más los recortes `zona_*.png` de las demostraciones. No se copiaron a `docs/negocio/capturas_sitio/`, cuyas capturas son ya de la versión anterior.

## 8. Sin comprobar y riesgo que queda

* No se probó en Safari, en Firefox ni en ningún iPhone o Android real, solo en Chromium (NV).
* No se comprobó el sitio publicado en `kanten-ops.vercel.app`: nada de esto está desplegado (NV).
* No se pasó axe, un lector de pantalla ni Lighthouse. La accesibilidad está cubierta por la prueba de extremo a extremo, el contraste calculado y la revisión del marcado (NV en lo demás).
* Las tres demostraciones se miraron en su estado final y, la cadena, también alterada. La animación en movimiento no se grabó ni se revisó fotograma a fotograma (NV).
* AVIF se sirve con WebP de reserva. No se comprobó un navegador sin ninguno de los dos (NV).
* Las maquetas de panel son las del diseño y muestran «[logo del cliente]» y avisos de fase. Son honestas como maquetas, pero cuando exista la consola real convendrá sustituirlas por capturas suyas, con el mismo script.
* El margen de peso del inicio es de 1,2 KB en privado y de 0,6 KB en público. La próxima sección que se añada allí obligará a recortar o a subir el umbral de forma explícita.
* Las cifras «1.123» y «66 de 66» vienen de `docs/INFORME_CORRECCIONES_SEGURIDAD_1_5A.md` y quedarán viejas al cerrar la siguiente subetapa.
* Las páginas interiores (seguridad, sectores, pilotos, preguntas, recursos y legales) heredan el estilo nuevo y pasan las pruebas, pero solo se miraron en captura inicio, producto y precios, y Cómo funciona de pasada (NV para el resto).

## 9. Pendiente del propietario

Decidir si este rediseño se publica, y qué hacer con la prueba desfasada de la sección 5: devolver `X-Robots-Tag` a `vercel.json` o actualizar la prueba para reflejar que el sitio ya es público.
