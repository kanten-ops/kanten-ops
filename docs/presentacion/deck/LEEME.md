# Presentación ejecutiva de Kanten Ops

Versión 0.1, borrador para revisión, 24 de noviembre de 2026. Documento interno, no es asesoramiento legal.

La presentación tiene 28 diapositivas 16:9 y existe en tres formatos que salen del mismo contenido. Todo el texto procede de `docs/presentacion/descripcion/Kanten_descripcion_ampliada.md`, con sus marcas V, R y NV. Hoy todo Kanten está en diseño y documentación: la diapositiva 2 lo dice y ninguna otra sugiere lo contrario.

## Qué hay en cada archivo

| Archivo | Para qué sirve | Notas |
|---|---|---|
| `Kanten_presentacion_ejecutiva.pptx` | Versión editable | Texto y formas nativas, tablas nativas, imágenes incrustadas con texto alternativo y notas del orador en las 28 diapositivas. Tipografía real: Calibri. Space Grotesk e Inter, las de la identidad, quedan como referencia. |
| `Kanten_presentacion_ejecutiva.html` | Para proyectar y leer en pantalla | Un solo archivo sin recursos externos: CSS, JavaScript, logotipos SVG, fuente Inter (subconjunto) e imágenes en base64, reducidas a 1400 px de ancho como máximo y calidad 76. |
| `Kanten_presentacion_ejecutiva.pdf` | Para enviar o imprimir | Apaisado 1280 x 720 px, una diapositiva por página, generado desde el HTML con Playwright. |
| `fuentes/` | Scripts de montaje | Permiten regenerar los tres formatos. |

### Manejo del HTML

* Flechas, Re Pág y Av Pág cambian de diapositiva. Inicio y Fin saltan al principio y al final. En móvil se desliza.
* La tecla I abre el índice. La tecla P alterna la vista de impresión. El botón «Imprimir o guardar PDF» abre el diálogo de impresión con una diapositiva por página.
* La diapositiva escala a la pantalla manteniendo el 16:9. En pantallas de 820 px o menos pasa a modo lectura: todas las diapositivas se apilan a ancho completo y cada una muestra debajo sus notas del orador con texto legible.
* La dirección `#12` abre directamente la diapositiva 12.

## Cómo regenerar los tres formatos

Requisitos: Python 3 con `python-pptx`, `Pillow` y `fonttools`; Node con `playwright` y chromium; la fuente Inter en OTF (por defecto en `/usr/share/fonts/opentype/inter`, o la carpeta que indique `KANTEN_INTER_DIR`).

```bash
cd docs/presentacion/deck/fuentes
./regenerar.sh
```

El script ejecuta `build.py`, que escribe el PPTX y el HTML en la carpeta `deck/`, y después `make_pdf.js`, que genera el PDF con `page.pdf` (ancho 1280 px, alto 720 px, fondos impresos, sin márgenes). Si `NODE_PATH` no está definido, usa `npm root -g`. Los recortes de imagen se guardan en `KANTEN_WORK` (por defecto `/tmp/kanten_deck_work`). Los scripts no dejan `__pycache__` en el repositorio porque se ejecutan con `PYTHONDONTWRITEBYTECODE=1`.

Para editar el contenido, modifica `fuentes/deck_content.py`. Cada diapositiva es una lista de formas y textos sobre un lienzo de 1280 x 720 px que `render_pptx.py` y `render_html.py` dibujan igual. `deck_lib.py` comprueba al montar que ningún texto desborde su caja, con las métricas de Inter, que es más ancha que Calibri.

Para comprobar el PPTX: `soffice --headless --convert-to pdf Kanten_presentacion_ejecutiva.pptx` y renderizar las páginas con `pymupdf`.

## Estructura de la presentación

1 Portada. 2 Estado real del producto y nombre pendiente. 3 El problema en campo. 4 Qué es Kanten. 5 Propuesta de valor. 6 Recorrido de un evento. 7 Arquitectura de oferta, rotulada PROPUESTA. 8 Las seis líneas. 9 a 14 Una diapositiva por línea, L1 a L6, con L6 y su puerta de activación. 15 Los ocho modelos de captura. 16 Escalera de garantía G1 a G5. 17 Funcionamiento sin red. 18 Seguridad por capas. 19 Garantías en tres sentidos. 20 Protección de datos y marco legal. 21 Hardware y ciclo de vida. 22 Implantación. 23 Organización y soporte. 24 Hoja de ruta con criterios de salida y sin fechas. 25 Lo que Kanten no es ni promete. 26 Decisiones abiertas y siguientes pasos. 27 Anexo de identidad provisional. 28 Anexo de preguntas frecuentes.

Cada diapositiva lleva el pie «Documento interno, borrador para revisión, no es asesoramiento legal» y su número de página. Las notas del orador amplían el texto e indican la sección de la descripción de la que sale, con la cautela necesaria.

## Decisiones de diseño y límites

* **Imágenes.** Todas son ilustraciones de ejemplo creadas con IA y llevan el pie «Imagen de ejemplo creada con IA». Se descartaron `10_portada.jpg` (muestra un robot de Android en la PDA) y las fotos de los modelos A y B (llevan códigos QR generados por IA que no funcionan). La PDA del modelo H usa `06_pda.jpg` porque `modelo_h_pda.jpg` muestra un código de barras generado por IA. Los modelos A y B se muestran sin imagen y lo dicen en la propia diapositiva.
* **Alcance.** No hay diapositivas de ingresos, márgenes, precios ni financiación. Tampoco se muestran los precios de material de la descripción.
* **Lenguaje.** No aparecen las expresiones comerciales prohibidas por el encargo ni símbolos de marca registrada. Los textos no usan guiones parentéticos.
* **Identidad.** Paleta de `tokens.json` (modo claro) y logotipos de `assets/svg` y `assets/png`. La identidad y el nombre son provisionales.
* **Diagramas.** Las diapositivas 6 y 7 reconstruyen con formas nativas los diagramas `recorrido_evento` y `arquitectura_oferta` para que el texto sea legible y editable. Los diagramas SVG originales siguen en `docs/presentacion/descripcion/diagramas/` y en `docs/paquetes_lineas/*/diagramas/`.
* **Ancho de Calibri.** En el PPTX los cuerpos de texto se suben un 8 % respecto al HTML para compensar que Calibri es más estrecha que Inter.
