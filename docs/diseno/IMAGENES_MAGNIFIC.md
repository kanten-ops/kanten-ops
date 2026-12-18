# Imágenes de Magnific para el sitio de OpskrOn

Fecha: 18-12-2026. Decisión: D-MARCA-2 (el sitio público se apoya en fotografía de aspecto real, capturas reales y vídeo; las ilustraciones isométricas son para manuales y documentos técnicos).

## Qué hay y dónde está

Descargué del proyecto «Personal» de Magnific las 43 imágenes que tratan del producto y las dejé en `sitio/public/img/magnific/`, convertidas a WebP de 1600 px de ancho como máximo (2,9 MB en total, de 29 a 183 KB cada una). Los originales PNG, de 219 MB, no están en el repositorio. `manifiesto.json` guarda para cada archivo el identificador de Magnific, la fecha, el modelo (GPT 2.6), las medidas y el prompt exacto.

* **24 ilustraciones isométricas** (`ilus-…`): estilo plano, paleta verde azulado, azul marino y gris, sin personas y sin texto. Su sitio natural son los manuales, las directrices internas, las fichas técnicas y el dossier comercial, no la portada del sitio: fichaje con placa NFC, rondas, órdenes de mantenimiento, cuadrantes de turnos, visitantes y accesos, modo sin red, ancla local, geocercas y portada comercial.
* **19 fotografías generadas** (`foto-…`): placas NFC en puertas y armarios, técnico instalando, mano con teléfono, kit de instalación, recepción, cuadrante en tableta, PDA robusta, QR en recepción.

## Cómo se usan (reglas)

1. Las pantallas del producto son siempre capturas reales de la app con datos ficticios. Las imágenes de Magnific son ambiente y explicación, nunca el producto en pantalla.
2. Toda imagen generada lleva al lado o en el pie de la página la etiqueta «Imagen ilustrativa generada con IA».
3. No se presentan como fotos de clientes ni de instalaciones reales, ni como casos de éxito.
4. Fuera de la selección pública, hasta confirmar que forman parte de la oferta: el terminal de pared con teclado y tarjeta (`79fjpcRJAL`, `MBJGTGMDCm`) y el teclado de alarma (`If3DSxotvE`).
5. Peso: la regla de cada página es menos de 200 KB en total. Una imagen de 180 KB agota casi todo el presupuesto, así que cada página usa una o dos imágenes y se reexporta a menos ancho si hace falta (800 px bastan para columnas de texto).

## Cómo crear más

* **Ilustraciones**: mismo estilo con el prompt base «Isometric flat vector illustration at 30 degrees with soft shadows, plain pale background, no nature, no people, no text. [escena]. Palette teal, navy and grey.» En Magnific, herramienta de texto a imagen con el modelo GPT 2.6 (el que se usó), 2k.
* **Fotografías**: «Photorealistic photograph of [escena], shallow depth of field, no readable text, no face». Evitar caras y texto legible, que es donde la IA falla más.
* **Vídeos**: se hacen desde las fotografías de aspecto real y también desde las isométricas. Regla del propietario: crear primero y revisar después, sin descartar de antemano; si un resultado se ve infantil o torpe, se rehace o se cambia, y solo entra en el sitio lo que alcance un acabado profesional. Escenas de 4 a 8 segundos con personal de aspecto real (de espaldas o sin rostro identificable): un técnico acercando el teléfono a una placa NFC, una supervisora revisando el cuadrante en la tableta, una ronda por un pasillo. Magnific genera vídeo desde imagen o desde texto con modelos como Seedance, Veo o Kling. Se exporta en MP4 comprimido, se carga solo bajo demanda y nunca en la portada con datos móviles. Antes de gastar créditos, se prueba con una escena y se ve el resultado.
* Cada generación gasta créditos del plan de pago de Magnific. No generé nada nuevo en esta pasada; solo descargué lo ya creado.

## Pruebas de vídeo del 18-12-2026 (V: revisadas fotograma a fotograma)

Se generaron dos clips de 6 segundos a 720p con Seedance 2.0 Mini, a 840 créditos cada uno (1.680 en total), partiendo de una imagen ya existente. Quedan en el proyecto «Personal» de Magnific; no se guardaron en el repositorio.

* **Fotografía → vídeo** (mano con teléfono sobre la placa NFC, partiendo de `gOmkTGDSXO`): realista y sobrio, sin defectos graves, pero casi no hay movimiento; la mano apenas se mueve y el teléfono queda pegado a la placa. Sirve de fondo, no cuenta la acción. Mejora: pedir el acercamiento desde el inicio y un gesto de confirmación.
* **Isométrica → vídeo** (teléfono y disco NFC junto a la puerta de cristal, partiendo de `kseE5ff16B`): cumple la secuencia pedida (el teléfono se acerca, dos arcos pulsan, el anillo del disco pasa a verde) y se ve limpio y técnico, sin efecto infantil. Defecto: al principio el teléfono solapa el disco en lugar de acercarse desde distancia. Mejora: otra toma con el teléfono más lejos al inicio y el cambio a verde un poco antes.

Conclusión provisional: la animación isométrica sobria es viable para el sitio y para presentaciones; el vídeo desde fotografía necesita más dirección de movimiento. Ninguno entra todavía en el sitio.
