# Imágenes de Magnific para el sitio de OpskrOn

Fecha: 18-12-2026. Decisión: D-MARCA-2.

## Qué hay y dónde está

Descargué del proyecto «Personal» de Magnific las 43 imágenes que tratan del producto y las dejé en `sitio/public/img/magnific/`, convertidas a WebP de 1600 px de ancho como máximo (2,9 MB en total, de 29 a 183 KB cada una). Los originales PNG, de 219 MB, no están en el repositorio. `manifiesto.json` guarda para cada archivo el identificador de Magnific, la fecha, el modelo (GPT 2.6), las medidas y el prompt exacto.

* **24 ilustraciones isométricas** (`ilus-…`): estilo plano, paleta verde azulado, azul marino y gris, sin personas y sin texto. Sirven como imagen principal de módulo: fichaje con placa NFC, rondas, órdenes de mantenimiento, cuadrantes de turnos, visitantes y accesos, modo sin red, ancla local, geocercas y portada comercial.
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
* **Vídeos**: Magnific genera vídeo desde una imagen o desde texto (herramienta de vídeo con modelos como Seedance, Veo o Kling). Conviene animar una ilustración isométrica con un movimiento corto de 4 a 8 segundos, por ejemplo el teléfono acercándose a la placa, y exportarlo en MP4 comprimido. Un vídeo pesa mucho más que las imágenes: se carga solo bajo demanda y nunca en la portada de datos móviles.
* Cada generación gasta créditos del plan de pago de Magnific. No generé nada nuevo en esta pasada; solo descargué lo ya creado.
