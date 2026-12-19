# Estudio a fondo de dos demos de plantillas: Rewire y Cosmic

Fecha: 19-12-2026. Marcas: V leído en la demo o en su hoja de estilo, R fuente secundaria o conversión propia de un valor leído, NV sin verificar. Regla aplicada: descubrimiento antes de construir y reutilizar sin inventar (CLAUDE.md, sección 9). Este estudio amplía `S_plantillas_sitio_publico.md`, que ya recogió la licencia de Cosmic y los patrones generales de su portada, y añade la lectura de Rewire y las medidas de ambas.

Método. Cada página se descargó con curl y se abrió con Chromium a 1440x900 y a 390x844, con factor de escala 1 y captura completa tras recorrer la página para disparar lo que depende del desplazamiento. Las capturas se miraron una a una (en troceados de 1100 a 1300 px de alto para el escritorio y en montajes de columnas para el móvil). Después se leyeron las variables de las hojas de estilo, los fotogramas clave, los estilos calculados de los elementos principales y las animaciones activas con `document.getAnimations()`. Todo el material se guardó solo en `/tmp/claude-0/s/642604647086/scratchpad/estudio/` y no se ha copiado ningún HTML, CSS, texto, imagen ni SVG ajeno al repositorio. Este documento contiene estructura, principios y valores de diseño, y describe los textos con palabras propias.

## 1. Qué es cada demo y qué condiciones comerciales se leyeron

**Rewire** es una plantilla HTML comercial de Unifato, construida con Tailwind 4, que simula el sitio de un producto de reaprovechamiento de contenido con inteligencia artificial [V, meta de la página: título, autor Unifato, descripción de plantilla de software como servicio]. Las doce páginas pedidas respondieron con código 200 y ninguna dio 404 [V]. La página 404 es una página estática más, no una respuesta de error del servidor [V]. La licencia y el precio de Rewire no se pudieron leer: no hay archivo de licencia ni de léame (probados `LICENSE`, `license.txt`, `license.html` y `README.md`, todos 404), `unifato.com/license`, `/terms` y `/pricing` devuelven 404, y la portada de Unifato presenta un paquete multiusos de 27 plantillas sin texto de licencia [V que no existe en las rutas probadas, NV el contenido de la licencia]. Hasta leer unos términos reales, Rewire se trata como código de pago y de uso restringido: se estudia, no se copia. El pie de la plantilla firma como diseñada por Unifato y el cuerpo de varias páginas conserva el nombre de otro producto de la misma plantilla de origen, señal de que el contenido es de relleno [V].

**Cosmic** son dos cosas distintas en dos direcciones. La dirección dada, `shadcnuikit.com/template/cosmic-landing-page-template`, es la ficha de venta de la plantilla: galería de seis capturas en claro y oscuro, tarjeta de compra con precio de 49 dólares, enlace a la vista previa, tabla de datos, lista de secciones y preguntas frecuentes [V]. La demo pública viva está en `cosmic.shadcnuikit.com`, enlazada desde el botón de vista previa de esa ficha [V], y es la que se estudió en profundidad junto con su ruta `/login` [V; `/auth/login` da 404 en ese host]. La licencia se leyó en `shadcnuikit.com/license` (actualizada el 12-10-2026): licencia vitalicia de pago único, de Bundui; Pro para un usuario y un proyecto, Plus hasta diez usuarios, Max sin límite; permite uso comercial y modificar; prohíbe revender o redistribuir el código, publicar elementos de pago en repositorios públicos y construir editores de sitios con ellos; las imágenes, avatares, logotipos y textos de las demos son de relleno [V]. La ficha declara Next.js 16, React 19, TypeScript, Tailwind 4, shadcn/ui e iconos Lucide, versión 1.5.0, actualización del 8-10-2026 [V]. Conclusión: no se compra ni se copia su código sin aprobación del propietario (D-090); solo se aprenden composición y valores.

## 2. Anatomía página por página

### 2.1 Rewire

**Marco común a las doce páginas** [V]. Cabecera fija en forma de píldora de 800 px de ancho a 1440 px, con un anillo exterior de 2 px de gris casi negro y un borde interior de 2 px de gris medio; contiene logotipo, cuatro enlaces centrados (el enlace de la página actual aparece subrayado) y un botón blanco. Al bajar de 100 px de desplazamiento la cabecera pasa de 20 a 12 px de relleno vertical, con una transición de 300 ms. En móvil queda una píldora con el logotipo y un botón de menú circular. Todas las páginas cierran con el mismo pie: un panel oscuro inset con un anillo degradado de 4 px de grosor y esquinas de 16 px, un nombre de marca gigante en degradado con máscara que lo funde hacia el negro, el logotipo con una frase, dos columnas con los doce enlaces del sitio, un crédito y tres iconos sociales. Las páginas de contenido comercial terminan antes con el mismo bloque de llamada final: una línea de confianza con estrellas, un titular de dos líneas con la primera palabra en degradado amarillo a verde y un botón grande con resplandor.

**Inicio** (10 983 px de alto en escritorio, 13 173 px en móvil) [V]. Orden de secciones:

1. Héroe centrado con una insignia de novedad, titular de dos líneas en el que las últimas palabras van sobre una píldora negra con borde degradado, un subtítulo corto, dos botones (uno con anillo degradado y otro blanco con sombra suave) y una tira de iconos de plataformas que se desplaza lateralmente con los bordes difuminados y una leyenda debajo. El titular se reparte entre un `h1` y un `h2` contiguos, lo que es un defecto de estructura para lectores de pantalla [V].
2. Panel oscuro con textura de estrellas y borde degradado que contiene tres tarjetas blancas que cuentan el flujo en tres pasos: entrada del contenido, selección de formatos y resultados listos. Son maquetas hechas en HTML, no capturas [V].
3. Planteamiento del problema: tres líneas de texto grande centradas, un medallón circular oscuro con halo verde y una marca de aviso, y frases que pasan por detrás en una marquesina con bordes difuminados.
4. Cabecera de funciones y cuatro tarjetas en rejilla de cuatro columnas que alternan fondo gris claro y fondo negro; cada una lleva una mini interfaz (anillo de progreso, onda de audio, resaltado de texto, vista previa de red social), un título y una frase.
5. Para quién es: titular corto y una marquesina de fichas de público (iconos en degradado sobre fondo oscuro con textura) con bordes difuminados.
6. Resultados: dos paneles, uno oscuro con una cifra de mejora y un botón, y otro con un vídeo de fondo en bucle y tres cifras grandes superpuestas.
7. Bloque dividido: ilustración orbital a la izquierda y, a la derecha, título, tres líneas con marca de verificación, botón y una nota breve.
8. Prueba social: una cifra enorme con la primera parte en degradado, rodeada de avatares y logotipos de redes que flotan en posiciones dispersas.
9. Tres vídeos verticales de testimonios con botón de reproducir y, debajo, seis tarjetas de reseña en rejilla de tres por dos con origen de la valoración, nota, cita, avatar, nombre y cargo.
10. Precios: título, conmutador mensual y anual, tres tarjetas de las que la central es oscura y con anillo degradado de 3 px y etiqueta de destacada, una línea de confianza, un carrusel de avatares con descripción y una marquesina de logotipos de clientes.
11. Preguntas frecuentes: título a la izquierda con un botón, y a la derecha seis acordeones sobre fondo gris con la primera abierta.
12. Llamada final y pie.

**Acerca de** (4166 px) [V]. Cabecera partida: titular enorme a la izquierda y párrafo a la derecha; una fila con una fotografía de equipo en tarjeta redondeada y, a su lado, una tarjeta con la maqueta de la interfaz; dos párrafos de historia; misión y valores en dos columnas con marcas de verificación; banda oscura con textura de cuatro cifras grandes; equipo de cinco retratos con marco degradado fino, nombre y cargo; llamada final y pie.

**Funciones** (6149 px) [V]. Héroe centrado con una ficha de categoría, titular de dos líneas, subtítulo y dos botones; título de sección y una cuadrícula de cuatro tarjetas que alternan claro y oscuro con una mini interfaz en cada una (puntuación por plataforma, forma de onda, etiquetas de plataformas, cuatro cifras en recuadros); banda oscura de cuatro cifras; tres filas alternas: texto con marcas de verificación junto a una maqueta sobre panel gris redondeado, un panel negro con lista de archivos exportados con estado, y una vista previa de una publicación en tarjeta oscura; un teaser de integraciones con ocho tarjetas en dos filas (icono en círculo negro, nombre y categorías en una línea); llamada final y pie.

**Integraciones** (3331 px) [V]. Título centrado, subtítulo, seis fichas negras de categoría, y doce tarjetas oscuras con textura y anillo degradado en tres columnas: logotipo arriba a la izquierda y, abajo, nombre y una frase. Dos tarjetas de color pastel, una verde con botón de comienzo y otra turquesa con tres iconos sociales, y el pie. Las alturas de los títulos no coinciden entre tarjetas de una misma fila, defecto menor de alineación [V]. Los nombres son genéricos y de relleno con logotipos de terceros reales, algo que no debe imitarse [V]. Si las fichas de categoría filtran la rejilla no se probó [NV].

**Precios** (4586 px) [V]. Título, conmutador, tres tarjetas, banda oscura «Comparar planes» con una cabecera blanca de tres columnas y seis filas con sombreado alterno (iconos de sí o no y palabras como básico, avanzado o completo), seis preguntas en una columna de 672 px, llamada final y pie. El conmutador funciona: con la casilla marcada se muestran las tres cifras más bajas y al desmarcarla pasan a ser las tres altas [V, probado]. El discurso de ahorro del conmutador no coincide con sus cifras, porque la rebaja que se deduce de ellas es de entre el 34 y el 38 por ciento mientras la etiqueta dice el 20 [V, cálculo propio sobre cifras visibles]. En móvil la matriz se mantiene en cuatro columnas legibles a 390 px [V].

**Pedir una demostración** (2577 px) [V]. Título centrado, subtítulo de dos líneas, una sola tarjeta gris con esquinas de 24 px que contiene seis campos en dos columnas (nombre, correo, empresa, cargo, tamaño de empresa, teléfono), un área de mensaje y un botón negro de ancho completo; debajo una línea de confianza y una marquesina de logotipos; en móvil siguen las dos tarjetas pastel de cierre. Solo el teléfono y el mensaje son opcionales.

**Blog** (2070 px) [V]. Título y seis tarjetas en rejilla de tres por dos: imagen con esquinas de 16 px, ficha de categoría y fecha en una línea, título de dos líneas; la primera lleva una etiqueta amarilla de destacada. En móvil esta página tiene un defecto: el cuerpo mide 1167 px de ancho frente a 390 px de ventana, de modo que las imágenes y los títulos quedan cortados [V, medido: `body.scrollWidth` 1167]. Las otras once páginas miden 390 px exactos [V].

**Contacto** (3560 px) [V]. Panel oscuro con textura y anillo degradado: a la izquierda titular, tres compromisos con marca de verificación y los datos de contacto (de relleno); a la derecha una tarjeta blanca con nombre, apellidos, correo, mensaje, botón negro y una línea de plazo de respuesta. Debajo, preguntas frecuentes, llamada final y pie. En móvil el formulario pasa por encima del titular.

**Preguntas frecuentes** (2246 px) [V]. Título centrado, ocho acordeones en una columna de 768 px con la primera abierta, un botón negro de «seguir preguntando» con una flecha circular al lado, llamada final y pie.

**Lista de espera** (1650 px) [V]. Titular de dos líneas, subtítulo, una tarjeta oscura con anillo degradado y un solo campo de correo sobre botón crema; el fondo lleva un patrón de puntos muy tenue y un brillo verde detrás del titular.

**Política de privacidad** (3999 px) [V]. Título centrado, fecha de última actualización y una columna de texto de unos 770 px con títulos de 30 px y listas con viñetas. El texto menciona otro nombre de producto distinto del de la cabecera.

**Error 404** (1531 px) [V]. Una tarjeta oscura de 770 px con borde degradado fino y un brillo verde radial desde la esquina superior derecha, número grande, título, frase y botón fantasma con anillo degradado; después el pie.

**Fondo común** [V]. Las páginas con titular grande (inicio, funciones, demostración y lista de espera) llevan un patrón de puntos muy tenue en el fondo de la cabecera. Las zonas oscuras se pintan con una imagen repetida de estrellas (24 usos de la misma imagen de decoración) y cinco vídeos con reproducción automática y en bucle en la portada, que por el nombre de sus archivos son uno de proyecto, uno de fondo de estadísticas y tres de reseñas [V que existen y se reproducen solos, NV a qué elemento exacto sirve cada uno].

### 2.2 Cosmic

**Ficha de venta** (`shadcnuikit.com/template/cosmic-landing-page-template`, 8934 px) [V]. Barra superior de oferta, navegación del catálogo, migas, titular y descripción; galería de seis capturas en claro y oscuro; a la derecha, una tarjeta de compra pegajosa con botón de vista previa, botón de compra, nota de IVA, tres ventajas y una lista de datos técnicos, más fichas con la pila. Debajo, cinco bloques de texto: qué incluye (siete puntos), secciones de la plantilla (dieciséis tarjetas en dos columnas, cada una con nombre y una descripción de una línea), para quién es (tres perfiles), personalización con herramientas de inteligencia artificial y diez preguntas.

**Demo viva** (`cosmic.shadcnuikit.com`, 12 644 px en escritorio, 15 753 px en móvil) [V]. Todas las secciones llevan un ancla y comparten un mismo relleno inferior, sin relleno superior. Orden:

1. Cabecera flotante de 66 px de alto en una caja de 1216 px con borde y esquinas de 16 px, 20 px por debajo del borde superior de la ventana, con fondo semitransparente y desenfoque; contiene logotipo, cinco enlaces (uno con desplegable), conmutador de tema, acceso y botón de color de marca.
2. Héroe centrado: insignia con etiqueta de novedad, titular a dos líneas en serifa con la última frase en cursiva y degradado de marca, subtítulo, dos botones, tres garantías con marca de verificación, avatares con estrellas y una línea de prueba social, y una captura del panel dentro de un marco semitransparente que se desvanece hacia abajo con una máscara.
3. Tira de logotipos que se desplaza, con una leyenda encima y los extremos difuminados.
4. Beneficios: el título con su etiqueta queda fijo a la izquierda mientras cuatro tarjetas con contador «01 / 04» se apilan una a una en la derecha (en móvil, simple lista).
5. Cómo funciona: tres pasos con icono en círculo de borde punteado unidos por conectores curvos discontinuos.
6. Funciones: seis tarjetas de tres columnas con chip de icono, título en serifa y descripción; debajo, una banda de cuatro cifras en serifa dentro de un solo recuadro con divisores.
7. Servicios: seis tarjetas con la misma forma, tres de ellas con una etiqueta de plan de pago.
8. Integraciones: texto y botón a la izquierda y dos columnas de azulejos de aplicaciones que corren en sentidos opuestos, con los extremos difuminados.
9. Testimonios: tres tarjetas con estrellas, cita, avatar, nombre y cargo, y flechas de carrusel.
10. Equipo: cuatro tarjetas con foto en gris que se funde hacia la tarjeta, nombre con el apellido en color de marca, cargo y enlaces sociales.
11. Precios: conmutador segmentado mensual y anual con una etiqueta de ahorro, tres tarjetas de las que la central lleva borde de marca, fondo cálido y etiqueta de destacada.
12. Banda de llamada partida con texto, dos botones y una captura recortada.
13. Comunidad: icono de Discord, titular con palabra en cursiva y un botón.
14. Contacto: cuatro tarjetas de datos a la izquierda y un formulario con nombre, apellidos, correo, asunto desplegable y mensaje a la derecha.
15. Preguntas frecuentes: título y botón de soporte a la izquierda y seis acordeones a la derecha.
16. Boletín: correo y botón dentro de un panel con retícula de puntos, y pie en panel redondeado con descripción, cuatro columnas de enlaces, copyright y redes.

**Inicio de sesión** (`/login`, 900 px) [V]. Pantalla partida: a la izquierda un panel con degradado cálido, una cita grande en serifa con autor y una captura del producto; a la derecha el formulario con correo, contraseña, recordar, enlace de olvido, botón de marca, tres botones de acceso social y enlace a la prueba gratuita.

**Modo oscuro** [V]. La demo sigue la preferencia del sistema y tiene un conmutador; en oscuro cambia el fondo a casi negro, las tarjetas a un gris muy oscuro y los bordes a blanco al 10 por ciento, y el color de marca se mantiene idéntico. Solo se capturó la cabecera del héroe en oscuro [V], el resto del recorrido en oscuro no se miró [NV].

## 3. Patrones transferibles a OpskrOn y decisión

La columna de decisión usa adoptar patrón, adaptar o descartar. Adoptar significa tomar la idea tal cual con código propio; adaptar, cambiar algo por una regla del proyecto; descartar, no usarla.

| Patrón observado | Dónde | Decisión | Razón |
|---|---|---|---|
| Matriz de funciones por plan con fila por función y columna por plan | Rewire, precios [V] | Adoptar, con texto además de icono | Es el modo más rápido de explicar a un comprador qué cambia entre niveles de un producto modular. Los iconos solos no bastan para lectores de pantalla ni al imprimir. |
| Etiqueta de plan sobre cada servicio incluido | Cosmic, servicios [V] | Adoptar | El sitio ya lo usa en módulos (`enPlan`); falta llevarlo a la tabla de precios y al resumen del producto. |
| Tarjeta de plan destacada con anillo degradado y etiqueta | Rewire y Cosmic, precios [V] | Adaptar | La técnica del anillo ya existe en `.btn-primario`. La etiqueta debe ser un hecho de la oferta, no «la más elegida», porque no hay datos de elección. |
| Conmutador mensual y anual con etiqueta de ahorro | Ambas, precios [V] | Descartar por ahora | El precio es por trabajador y mes; no hay descuento anual publicado. El caso de Rewire muestra el riesgo de una etiqueta que no cuadra con las cifras. |
| Preguntas frecuentes dentro de las páginas de precios y contacto | Rewire, precios y contacto [V] | Adoptar | Responde la objeción en el punto de decisión. El sitio ya tiene `faqLd` para los datos estructurados. |
| Página de integraciones con fichas de categoría y tarjetas con logotipo | Rewire [V] | Adaptar | Solo con conectores existentes, con estado explícito, por D-040 (no se promete nada no construido). Los nombres de relleno de la plantilla no se imitan. |
| Marquesina de integraciones en dos columnas opuestas | Cosmic [V] | Descartar | Es decorativa y no informa; sin integraciones reales no hay qué mostrar. |
| Cabecera flotante en píldora que se encoge al desplazarse | Rewire (umbral 100 px) y Cosmic (caja con borde y desenfoque) [V] | Adaptar | Mejora la presencia sin coste, pero la cabecera actual ya cambia a cristal con comprobaciones de contraste y de transparencia reducida que hay que conservar. |
| Pila de tarjetas con título fijo y contador 01 / 04 | Cosmic, beneficios [V] | Adoptar, con CSS puro y solo en escritorio | Funciona con `position: sticky` sin JavaScript ni movimiento, de modo que no depende de la preferencia de movimiento reducido. |
| Tres pasos unidos por línea discontinua | Cosmic [V] | Ya adoptado | Está en la portada (`.pasos`). |
| Insignia con novedad, titular con frase de acento y captura que se funde | Cosmic [V] | Ya adoptado | Está en la portada. |
| Cifras grandes en bandas oscuras y en recuadros | Ambas [V] | Adaptar | Solo con cifras verificables y con su fuente. Las de las plantillas son de relleno y chocan con la regla de no inventar resultados. |
| Reseñas, avatares, estrellas, logotipos de clientes y equipo con retratos | Ambas [V] | Descartar | No hay clientes citables ni reseñas reales; el sitio declara que no muestra valoraciones. |
| Rodillo de etiqueta en el botón principal al pasar el ratón | Rewire [V, 300 ms, ease-out, desplazamiento de 150 %] | Adaptar | Detalle de acabado barato; solo con puntero fino y sin movimiento reducido. |
| Marquesina continua de elementos | Rewire (80 s, lineal, infinita) y Cosmic [V] | Adaptar | En ninguna de las dos se vio un control de pausa y Rewire no tiene ninguna regla de movimiento reducido [V, ausencia observada, no se probó el efecto de pasar el ratón]. Con un control de pausa y una versión estática sería válida para los métodos de presencia. |
| Fondo de puntos tenue y brillo en la cabecera de página | Rewire (cuatro páginas) y Cosmic [V] | Adoptar | Une las páginas interiores con la portada y está pendiente desde `ESTADO_Y_PENDIENTES.md`. |
| Ficha técnica y secciones descritas en una línea cada una | Cosmic, ficha de venta [V] | Adoptar | Es el patrón que mejor explica un producto con muchas piezas: lista corta y ordenada de qué hay, para quién y con qué pila. |
| Formulario de demostración en una sola tarjeta, campos en dos columnas, botón de ancho completo y línea de respuesta bajo el botón | Rewire [V] y Cosmic [V] | Ya adoptado en lo esencial | `FormularioDemo` ya pide sector y número de trabajadores, que son los dos campos que cualifican. |
| Pantalla partida de acceso con cita y captura | Cosmic, `/login` [V] | Descartar | No hay cita ni clientes que citar, y el acceso vive en otra aplicación. |
| Página 404 con tarjeta oscura y botón de vuelta | Rewire [V] | Adoptar | El sitio ya tiene 404; se puede igualar su tratamiento visual a la banda oscura. |
| Fotografías de personas, vídeos de fondo en bucle | Rewire [V] | Descartar | Peso y regla de privacidad y de datos reales. Cinco vídeos de reproducción automática contradicen el objetivo de peso del sitio. |
| Titular repartido entre `h1` y `h2` y marcas de otro producto en el texto | Rewire [V] | Descartar | Son defectos de plantilla, no patrones. |

## 4. Valores de diseño observados

### 4.1 Paleta

Rewire no tiene modo oscuro: no hay `prefers-color-scheme` ni clase `.dark` en su hoja de estilo [V]. Cosmic sí, con la clase `dark` sobre `html` [V].

| Uso | Rewire | Cosmic claro | Cosmic oscuro |
|---|---|---|---|
| Marca principal | `#39d260` (verde) [V] | `#aa7649` (cobre) [V] | `#aa7649` [V] |
| Marca secundaria | `#35fff1` (turquesa) y `#ffff4a` (amarillo) [V] | no tiene | no tiene |
| Pasteles de apoyo | `#d4f4d9`, `#c7efeb`, `#f9edce` [V] | no tiene | no tiene |
| Texto principal | gris casi negro, `oklch(20,5 %)`, cerca de `#171717` [R] | `#0a0a0a` [V] | `#fafafa` [V] |
| Texto secundario | `oklch(55,6 %)`, cerca de `#737373` [R] | `#737373` [V] | `#a1a1a1` [V] |
| Fondo | blanco; zonas oscuras `#000` y `oklch(14,5 %)`, cerca de `#0a0a0a` [V, R] | blanco con degradado a la marca al 5 por ciento [V] | `#0a0a0a` [V] |
| Superficie de tarjeta | gris `oklch(97 %)`, cerca de `#f5f5f5` [R] | `#fff` y fondos `#f5f5f5` [V] | `#171717` [V] |
| Borde | `oklch(92,2 %)`, cerca de `#e5e5e5` [R] | `#e5e5e5` [V] | `#ffffff1a` [V] |
| Cabecera | oscuro `oklch(26,9 %)`, cerca de `#262626`, borde interior `oklch(43,9 %)`, cerca de `#525252` [R] | fondo al 70 por ciento con desenfoque medio [V] | igual con el fondo oscuro [V] |
| Estados | verde de marca para marcas de verificación [V] | `#e40014` destructivo, serie de gráficos `#f05100 #009588 #104e64 #fcbb00 #f99c00` [V] | `#ff6568`; gráficos `#1447e6 #00bb7f #f99c00 #ac4bff #ff2357` [V] |
| Degradado de acento | de `#ffff4a` a `#39d260` y a `#35fff1`, de izquierda a derecha; el pie de `#39d260` a `#ffff4a` en diagonal [V] | de cobre al 60 por ciento a cobre pleno, para el texto de acento y las etiquetas [V] | igual [V] |

Las conversiones de los grises de Rewire a hexadecimal usan la escala neutra estándar de Tailwind y son aproximadas [R]. Lectura útil para OpskrOn: las dos plantillas son casi monocromas con un único acento, y ambas usan gris muy claro sobre blanco para las tarjetas. OpskrOn ya tiene el degradado lima a verde en el botón principal, que es la misma idea que el anillo amarillo, verde y turquesa de Rewire, con una paleta propia [V, `globals.css`].

### 4.2 Tipografía

| Elemento | Rewire | Cosmic |
|---|---|---|
| Titulares | Stack Sans Headline, peso 400; con respaldo monoespaciado [V] | Instrument Serif, peso 400 con cursiva para el acento [V] |
| Cuerpo | Inter, peso 500 como base (el `body` entero va en 500) [V] | Geist, peso 400, 16 px y 24 px de interlineado [V] |
| Titular de página | 34 px en móvil, 56 px en tableta, 70 px en escritorio; interlineado 1,25; seguimiento de menos 0,025 em (menos 1,75 px a 70 px) [V] | 48 px en móvil, 72 px en tableta, 88 px en escritorio; interlineado 1; seguimiento de menos 0,01 em [V] |
| Titular de sección | 30 px, 48 px y 60 px según ancho; seguimiento de menos 0,025 em [V] | 36 px, 48 px y 56 px; interlineado 1,05; seguimiento de menos 0,01 em [V] |
| Título de tarjeta | 20 px, peso 500, seguimiento de menos 0,025 em [V] | 24 px en serifa, interlineado 32 px [V] |
| Subtítulo del héroe | 20 px, peso 500, color gris medio, ancho máximo de 24 rem [V] | 20 px aproximados en gris medio, centrado [NV, no se midió] |
| Etiqueta de sección | no tiene [V] | Geist 12 px, peso 600, mayúsculas con seguimiento de 0,14 em, con un punto delante y degradado de marca [V] |
| Botones | 16 px y 14 px, peso 500 y 600 [V] | 14 px y 16 px, peso 500 [V] |

OpskrOn usa Space Grotesk 500 en titulares y Inter 400 y 600 en cuerpo, con escala fluida `clamp` hasta 4,5 rem en el titular de portada [V, `globals.css`]. La diferencia principal con las plantillas es el peso: ambas usan el peso regular en titulares grandes y compensan con un seguimiento más cerrado, mientras OpskrOn usa 500. No es una carencia, es una elección.

### 4.3 Espaciados, rejillas, radios y sombras

| Aspecto | Rewire | Cosmic |
|---|---|---|
| Ancho de contenido a 1440 px | 1300 px con unos 70 px de margen lateral en el desarrollo medido [V]; la cabecera mide 800 px [V] | 1216 px de contenido en un contenedor de 1264 px con 24 px de relleno [V] |
| Relleno vertical de sección | 200 px en escritorio, 100 px en tableta, 80 px en móvil, arriba y abajo [V] | 0 arriba y 144 px (móvil y tableta) o 176 px (escritorio) abajo [V] |
| Separación en rejillas | 30 px [V] | 16 a 24 px aproximados [NV] |
| Radios | píldora completa en botones y fichas; 24 px en tarjetas de plan y formularios; 16 y 12 px en paneles, acordeones y pie; 6 a 8 px en campos [V, recuento de clases: 148 usos de píldora, 50 de 16 px, 35 de 12 px, 9 de 24 px] | 10 px de base; 14 px en tarjetas y capturas; 16 px en cabecera y marcos; 8 px en botones de 40 px; 10 px en botones de héroe [V] |
| Sombras | halos verdes `0 0 20px rgba(57,210,96,.15)`, `0 0 30px rgba(57,210,96,.3)` y `0 0 40px rgba(215,245,115,.4)`; sombras suaves `0 15px 40px -10px rgba(0,0,0,.08)` y `0 10px 30px -5px rgba(0,0,0,.08)` [V] | botón de héroe con luz interior `inset 0 2px 0 rgba(255,255,255,.25)`, sombra interior `inset 0 -1px 0 rgba(0,0,0,.15)` y caída `0 2px 6px rgba(0,0,0,.1)`; el resto casi sin sombra, con bordes [V] |
| Bordes con degradado | anillos de 2 a 4 px hechos con un contenedor degradado y relleno, y un interior sólido [V] | borde plano de 1 px; el realce de marca es un borde `primary` y un fondo cálido en la tarjeta destacada [V] |
| Cabecera | píldora de 800 px de ancho, relleno vertical de 20 px que baja a 12 px a partir de 100 px, sin desenfoque propio [V] | caja de 1216 px, 20 px bajo el borde, fondo al 70 por ciento, desenfoque medio, relleno de 12 px, borde de 1 px [V] |
| Pie | panel inset de 16 px de radio con anillo de 4 px, margen lateral de 16 y 20 px y margen inferior de 20 px [V] | panel redondeado con descripción y cuatro columnas, y una línea de derechos debajo [V] |

OpskrOn usa una retícula de 1280 px con relleno de 20 y 40 px, una sección de `clamp(72px, 9vw, 136px)`, radios de 6 a 20 px y una sola sombra definida [V, `globals.css`]. Rewire llega a 200 px de relleno de sección y OpskrOn a 136 px como máximo, lo que ayuda a ver por qué las plantillas se sienten más aireadas; no significa que haya que subirlo, porque ocupa altura de página [R, opinión propia sobre la medida].

### 4.4 Movimiento

| Qué se anima | Disparador | Duración y curva | Movimiento reducido | Fuente |
|---|---|---|---|---|
| Cabecera de Rewire: relleno vertical de 20 a 12 px | desplazamiento a partir de 100 px | 300 ms, `cubic-bezier(.4, 0, .2, 1)` | no lo respeta, pues no existe ninguna regla `prefers-reduced-motion` en su hoja de estilo | V |
| Rodillo de etiqueta en el botón principal de Rewire: dos capas de texto desplazadas 150 por ciento en vertical | pasar el ratón | 300 ms, `cubic-bezier(0, 0, .2, 1)`; sombra del botón con transición de 300 ms | no | V |
| Marquesinas de Rewire (plataformas, frases, públicos, avatares y logotipos) | carga de página | 80 s, lineal, infinita, dirección alternada; sin pausa | no | V |
| Punto de estado de Rewire | carga de página | 2 s, pulso de opacidad a 50 por ciento, infinito | no | V |
| Acordeón de Rewire: altura del contenido | clic | 300 ms, `cubic-bezier(.4, 0, .2, 1)`; el icono más gira 135 grados en 400 ms | no | V |
| Conmutador de Rewire | clic | 300 ms para color y desplazamiento de la bola | no | V |
| Vídeos de fondo de Rewire | carga | cinco vídeos con reproducción automática y bucle, sin control visible | no | V |
| Aparición al entrar en pantalla de Rewire | no existe: los elementos bajo el pliegue ya están en opacidad 1 al cargar | no aplica | no aplica | V |
| Aparición al entrar en pantalla de Cosmic: titulares y tarjetas suben 20 px mientras pasan de opacidad 0 a 1 | entrar en la ventana | unos 600 ms con curva de salida suave: 23 por ciento de opacidad a los 64 ms, 71 por ciento a los 182 ms y 100 por ciento hacia los 620 ms | con movimiento reducido se mantiene el fundido, que baja a unos 250 ms, y se elimina el desplazamiento de 20 px | V, medido en fotogramas |
| Cabecera de Cosmic | desplazamiento y cambio de tema | 300 ms, `cubic-bezier(.4, 0, .2, 1)` | no se probó | V (transición), NV (reducido) |
| Botones de Cosmic | pasar el ratón | 150 ms, `cubic-bezier(.4, 0, .2, 1)` | no se probó | V |
| Acordeón de Cosmic | clic | 200 ms, salida suave | no se probó | V |
| Chispas del botón de héroe de Cosmic, 60 partículas con duraciones de 0,5 a 2 s | carga y bucle | 0,5 a 2 s, salida suave, una vez cada una | siguen funcionando con movimiento reducido; el número de animaciones activas sube de 29 a 59 [V] | V |
| Tarjetas apiladas del bloque de beneficios de Cosmic | desplazamiento | `position: sticky` escalonado con arranque a 352 px más 16 px por tarjeta, sin JavaScript visible | no depende de la preferencia | V |
| Marquesinas de azulejos de Cosmic | carga | movida por la biblioteca Motion, duración no leída | no se probó | NV |

OpskrOn tiene ya un revelado único de 10 px y 460 ms con curva de salida suave, una demostración sin red cronometrada, un recorrido con barra de 6 s y una regla global que anula animaciones con movimiento reducido [V, `globals.css`, `inicio.css`, `Movimiento.tsx`]. Frente a lo observado, el revelado de OpskrOn es más sobrio que el de Cosmic y respeta la preferencia de forma más estricta que Cosmic y que Rewire.

## 5. Diez mejoras concretas, en orden de prioridad

Ninguna se ha implementado. Se ordenan por el valor que aportan al comprador de un producto modular, el riesgo y el coste. Todas parten de lo que existe en `sitio/` y respetan las reglas vigentes: sin cifras ni clientes inventados, sin prometer conectores no construidos (D-040), con movimiento reducido y con lectura a 390 px.

1. **Matriz de funciones por plan en `/precios`.** Añadir, bajo las tarjetas de plan de `sitio/src/app/[locale]/precios/page.tsx`, una tabla de una fila por función y una columna por plan (Gratis, Esencial, Profesional y Completo) con tres estados en texto: incluido, complemento y no incluido. Derivarla de los datos de `sitio/src/datos/precios.json`, para que no se desalinee con las tarjetas, y reutilizar `.tabla-envoltura` con la primera columna fija en móvil. Origen: la banda «comparar planes» de Rewire [V] y las etiquetas de plan de Cosmic [V]. Es la mejora de mayor valor porque hoy el comprador tiene que leer cuatro listas largas para ver qué cambia.
2. **Preguntas de compra en `/precios` y `/demo`.** Cinco o seis preguntas con el acordeón existente `.faq` al final de cada página, con `faqLd` ya disponible en `DatosEstructurados.tsx`. Temas: qué es un trabajador activo, qué pasa al superar el mínimo mensual, cómo se factura el IVA, qué datos se piden en la demostración y qué ocurre después de enviarla. Origen: las preguntas en las páginas de precios y contacto de Rewire [V].
3. **Tarjeta de plan destacada con anillo degradado.** Aplicar a una sola tarjeta de `.precio-base` el tratamiento de tarjeta (fondo oscuro de `--banda`, anillo de 3 px de lima a verde con la misma técnica de `.btn-primario`) y una etiqueta que exprese un hecho de la oferta, por ejemplo qué incorpora, no popularidad. Origen: Rewire [V, relleno de 3 px con degradado] y Cosmic [V, borde y fondo de marca]. Hay que comprobar el contraste del texto claro sobre `--banda` en los dos modos.
4. **Cabecera de página interior con fondo punteado y brillo.** Trasladar el fondo de `.portada-fondo` (puntos y radiales de lima y verde con máscara) a `.pagina-cabeza`, con menos intensidad y centrando el titular en precios y demostración. Origen: el fondo tenue de Rewire en cuatro de sus páginas [V] y el de Cosmic [V]. Cierra la tarea pendiente de `ESTADO_Y_PENDIENTES.md` de aplicar el tratamiento al resto de páginas. Solo CSS.
5. **Cabecera flotante en píldora.** Conservar el menú, los desplegables de ancho completo y la lógica `data-desplazada`, pero separar la barra del borde con 12 a 20 px, darle radio de 16 px o píldora, anillo fino y encogerla al pasar de 100 px, con la transición de 300 ms y `cubic-bezier(.4, 0, .2, 1)`. Origen: Rewire [V] y Cosmic [V]. Mantener la regla de transparencia reducida y el contraste mínimo de 9,5 a 1 ya documentado en `globals.css`, y probar el desplegable bajo la nueva barra.
6. **Página de integraciones y exportaciones, solo con lo construido.** Una página o una sección de `/producto` con fichas de categoría como enlaces a anclas y tarjetas con nombre, una línea y un estado explícito (disponible, en preparación, a medida). Su contenido sale de `docs/descubrimiento/P_software_integraciones.md` y del estado real del código, sin ningún nombre de relleno. Origen: la página de integraciones de Rewire [V], cuyos nombres inventados no se imitan. Si hoy no hay ningún conector terminado, se limita a API, avisos firmados y exportación de nómina y se omite lo demás.
7. **Ficha técnica y lista de piezas en `/producto`.** Al principio de `sitio/src/app/[locale]/producto/page.tsx`, un bloque con tres partes: qué incluye (cinco o siete líneas), para quién es (los cuatro sectores ya definidos) y una tabla de datos (alojamiento en la Unión Europea, funcionamiento sin red, métodos de fichaje, idiomas), con cada dato tomado de `docs/` y marcado como hecho comprobado. Origen: la ficha de venta de Cosmic y su lista de dieciséis secciones con una descripción de una línea cada una [V].
8. **Pila de tarjetas con título fijo y contador 01 / 04.** En escritorio y solo con CSS, un título con etiqueta que queda fijo a la izquierda mientras cuatro tarjetas de principios (evidencia inmutable, funcionamiento sin red, módulos por niveles, seguridad) se apilan a la derecha; en móvil una lista simple. Colocarla en `/seguridad-privacidad`. Origen: el bloque de beneficios de Cosmic [V], con los topes de arranque de 352 px más 16 px por tarjeta como referencia de valores.
9. **Tira de métodos de presencia en la portada.** Una banda bajo el titular con los métodos intercambiables que ya define CLAUDE.md, sección 11 (QR, placa NFC, tarjeta, passkey, GPS, PIN), con bordes difuminados, un botón de pausa visible y una versión estática y envolvente con movimiento reducido. Origen: las tiras de plataformas de Rewire y de logotipos de Cosmic [V], corrigiendo lo que ninguna mostró, que es un control de pausa y el respeto a la preferencia de movimiento [V, ausencia observada]. Sustituye la prueba social con logotipos, que no existe.
10. **Rodillo de etiqueta en el botón principal.** En `.btn-primario`, dos capas de texto que se desplazan 150 por ciento en vertical durante 300 ms con salida suave, solo dentro de `@media (hover: hover) and (prefers-reduced-motion: no-preference)`, con el texto duplicado oculto a las tecnologías de apoyo para no leerlo dos veces. Origen: el botón de Rewire [V]. Es una mejora de acabado, la más barata y la menos importante.

Quedan fuera por decisión, y no por olvido: el conmutador de pago anual, las reseñas, las cifras de relleno, los retratos de equipo, los vídeos de fondo y la pantalla partida de acceso, por los motivos de la tabla de la sección 3.

## 6. Límites: lo que no se pudo leer o comprobar

- **Licencia de Rewire.** No existe un archivo ni una página de licencia en las rutas probadas, ni la portada de Unifato la muestra. No se sabe si es de pago ni con qué términos, y por eso se trata como de uso restringido [NV el contenido, V la ausencia en esas rutas].
- **Código de ambas plantillas.** Solo se leyó lo que el navegador entrega: HTML renderizado, la hoja de estilo compilada de Rewire y la de Cosmic. No se leyó el código fuente de Cosmic, que es de pago, y no se leyeron los componentes de Rewire más allá de la búsqueda de palabras clave en su paquete de JavaScript.
- **Cosmic: dirección dada y demo.** La dirección indicada es la ficha de venta, no la demo; la demo se encontró por su botón de vista previa. Las capturas de la ficha en claro y en oscuro son imágenes prerenderizadas de la plantilla, no páginas vivas, y no se midieron.
- **Estados no probados.** No se probaron los efectos de pasar el ratón de las tarjetas de Rewire ni sus valores de sombra al pasar, el filtro de las fichas de categoría de la página de integraciones, el menú móvil abierto de Rewire, el carrusel de testimonios de Cosmic, ni el estado de foco con teclado de ninguna de las dos. Tampoco se probó el envío de ningún formulario.
- **Modo oscuro de Cosmic.** Solo se capturó la parte superior del héroe; el resto del recorrido oscuro no se miró.
- **Movimiento de Cosmic.** Se midió el fundido y desplazamiento de un titular y se contaron las animaciones activas; no se leyó la configuración de la biblioteca Motion, así que la curva exacta de las marquesinas y de las tarjetas pegajosas es desconocida. Las duraciones de revelado que se dan salen de muestrear fotogramas y son aproximadas.
- **Contrastes y rendimiento.** No se calcularon proporciones de contraste ni se midió el peso, el tiempo de carga ni el puntaje de rendimiento de ninguna página, y tampoco el tamaño de los cinco vídeos de Rewire.
- **Conversión de colores.** Los grises de Rewire se leen como valores `oklch` y su equivalente hexadecimal es una conversión estándar de Tailwind, no un valor leído [R].
- **Tamaños intermedios.** Solo se miraron 1440 y 390 px; no se probaron tabletas ni anchos mayores de 1440 px, y el defecto de la página de blog de Rewire a 390 px se midió pero no se diagnosticó en la causa.
- **Cosmic en móvil.** Se capturó y se hojeó la demo viva a 390 px; no se midió su desborde horizontal por página.
