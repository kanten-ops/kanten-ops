# Informe del prototipo privado del sitio web de venta (etapa E1)

Versión 0.1, 30 de noviembre de 2026. Cierra la etapa E1 de `docs/PLAN_SITIO_WEB.md` en modo continuo (D-019, D-064). No se ha publicado, desplegado, comprado ni contratado nada, no se han hecho commits y no se usa ningún dato real de personas. Marcas: [V] comprobado en esta sesión con una prueba o una lectura, [NV] sin comprobar.

## 1. Qué se construyó

Una carpeta nueva, `sitio/`, con su propio `package.json`, que genera un sitio estático en español con Next.js 16.4.6 y React 19.3.1, las mismas versiones que la raíz [V]. No se tocó el `package.json` ni el código de la raíz.

**Páginas (13, todas bajo `/es/`, sin la marca en la ruta):** Inicio, Producto, Cómo funciona, Seguridad y privacidad, Soluciones por sector, Precios, Programa de pilotos, Preguntas frecuentes, Recursos (glosario) y cuatro páginas legales en borrador (aviso legal, privacidad, cookies y condiciones del piloto). La raíz `/` redirige a `/es/` con una página estática.

**Inicio.** Héroe con una maqueta interactiva del fichaje de un toque dentro de un teléfono dibujado en CSS: botón grande que pasa de «Fichar entrada» a «Fichar salida», temporizador del turno, conmutador «Simular sin red» y recibo «Guardado en tu móvil, enviado a las HH:MM» con un código corto, o «pendiente de envío» mientras no hay red, que pasa a enviado al volver la conexión. Lleva el rótulo «Maqueta ilustrativa · datos ficticios», una trabajadora ficticia y ninguna petición de red. Siguen la banda de estado del proyecto, las seis líneas, cómo funciona en tres pasos, para quién, los límites honestos y la llamada al programa de pilotos.

**Resto del contenido.** Producto describe L1 a L6 con módulos y un ejemplo de campo, L6 como nota desactivada por defecto que no es central de alarmas ni llama al 112, la app nativa como canal principal y la web ligera para lo puntual (D-063), el hardware NFC opcional y los módulos de monitorización como «apagados por defecto con compuertas de cumplimiento» (D-060). Cómo funciona explica los seis pasos de la evidencia hasta el verificador independiente, los niveles esencial, reforzado y crítico con lo que cubren y lo que dejan abierto, una tabla de qué pasa sin red y una maqueta estática del panel del supervisor. Seguridad y privacidad recoge los suelos de D-054 y lo que no se puede garantizar. Precios muestra cifras orientativas marcadas «Precios de ejemplo de la maqueta, sin compromiso» (D-058), leídas de `sitio/src/datos/precios.json`, con base por centro, módulos, hardware aparte, un ejemplo por trabajador y una calculadora que funciona en el navegador. Pilotos lleva un formulario que valida en el navegador y responde «En esta maqueta no se envía nada».

**Marca desde configuración.** `sitio/scripts/sincronizar-marca.mjs` lee `docs/presentacion/identidad/assets/build/marca.config.json` y `tokens.json` antes de cada compilación y genera el nombre, los colores claro y oscuro, la escala y las tipografías. Los textos usan `{marca}` y `{nombre}`, y una prueba falla si el nombre aparece escrito a mano en el código o en los mensajes [V]. Cambiar el nombre tras la búsqueda del 1-12-2026 es editar `marca.config.json` y recompilar.

**Técnica.** Exportación estática, textos en `sitio/messages/es.json` preparados para otros idiomas, tipografías Inter y Space Grotesk autoalojadas (subconjunto latino), iconos propios en SVG, `noindex, nofollow` en cada página y `robots.txt` que prohíbe todo, modo oscuro automático según el sistema, sin cookies ni almacenamiento en el navegador y sin enlaces precargados.

## 2. Patrones de las referencias: qué se tomó y qué se evitó

Las dos portadas se leyeron con curl el 29-11-2026 solo para entender su organización. El sitio no copia textos, imágenes, logotipos, nombres de producto ni diseño, y no nombra a ningún competidor, cosa que comprueba una prueba [V].

| Se tomó | Se evitó |
|---|---|
| Menú de escritorio con desplegables por producto, soluciones por sector y recursos, y precios como enlace directo | Cifras de clientes, valoraciones, testimonios con nombre y logotipos de clientes |
| Héroe con una maqueta viva del producto (botón de fichaje con hora) junto al mensaje | Sellos de certificaciones y afirmaciones de cumplimiento |
| Bloques de funciones por línea con su ejemplo, y bloque «por perfil» con la pregunta de cada persona | Promoción de IA, predicción del riesgo de salida y pulso nominal |
| Preguntas frecuentes en acordeón con respuestas directas que reconocen lo que no se hace | Banner de cookies, porque no hay cookies, y analítica |
| Precios por tramo con módulos que se suman, y una llamada final a la acción | Cuenta atrás, cupones y presión comercial |
| Pie con columnas por producto, sectores, recursos y legal | La prueba social se sustituye por la banda de estado y los límites honestos |

## 3. Cómo se ejecuta en local en un Mac

Con Node 22 instalado (`node -v` debe dar 22 o superior):

```
cd ~/ruta/a/kanten-ops/sitio
npm install
npm run build
npm run serve
```

Se abre `http://localhost:4321/es/` en el navegador. Para desarrollo con recarga en caliente: `npm run dev` y abrir `http://localhost:3000/es/`. Las comprobaciones son `npm run lint`, `npm run typecheck`, `npm run licenses` y `npm test`. La prueba de extremo a extremo (`npm run test:e2e`, incluida en `npm test`) necesita Playwright con Chromium en el equipo, que no es dependencia del sitio; si no está, se puede instalar con `npm install -g playwright` y `npx playwright install chromium`, decisión del propietario. Las capturas van a `CAPTURAS_DIR` si se define, y si no a la carpeta de la sesión.

La exportación queda en `sitio/node_modules/.cache/sitio-estatico/` y no en `sitio/out/`. El motivo es que el ESLint y el TypeScript de la raíz recorren todo el repositorio, analizaban el código generado y fallaban, y la regla era no tocar su configuración: esa carpeta ya la ignoran. Al terminar la compilación se borra `sitio/.next`. Mientras corre `npm run dev`, `sitio/.next` existe y el `npm run lint` de la raíz lo analizaría; conviene pararlo antes. La alternativa limpia es añadir `sitio/**` a los ignorados de `eslint.config.mjs` y `sitio` a la exclusión de `tsconfig.json` de la raíz, un cambio de dos líneas que este trabajo no hizo porque se denegó el permiso; queda para que el propietario lo decida.

## 4. Qué garantiza (comprobado en esta sesión)

| Comprobación | Resultado |
|---|---|
| `npm run lint`, `npm run typecheck` y `npm run build` de `sitio/` | Sin errores [V] |
| `npm run lint`, `npm run typecheck` y `npm test` de la raíz | Siguen pasando, 17 pruebas [V] |
| Términos vigilados: 40 términos (inmutable, infalsificable, a prueba de fraude, certificado, homologado, cumple el RGPD, ISO 27001, ®, ™ y 17 competidores, entre ellos Fichap, Bizneo, Sesame, Factorial, Connecteam, Skello, Woffu y MyControlHR) en todo el HTML y las cargas exportadas | Cero coincidencias [V] |
| Playwright, 13 páginas a 1280 y a 390 px: cero peticiones a dominios de terceros, ningún enlace interno ni ancla rotos (23 destinos), `lang="es"`, un solo h1, `noindex`, título propio, sin cookies ni almacenamiento, campos con etiqueta y sin desplazamiento horizontal a 390 px | Superado, tres ejecuciones seguidas [V] |
| Formulario: enviar vacío marca los campos con `aria-invalid`, muestra un resumen enlazado y le pasa el foco; rechaza correos de servicios gratuitos; uno válido muestra «En esta maqueta no se envía nada»; cero peticiones al enviar y sin cambio de dirección | Superado [V] |
| Maqueta: entrada a salida, sin red queda pendiente, al volver la red pasa a enviado con hora, código corto y rótulo | Superado [V] |
| Menú de escritorio y menú móvil con teclado (Enter y Escape) y foco visible; `prefers-reduced-motion` anula transiciones | Superado [V] |
| Contraste AA (4,5:1) de 22 pares de color en claro y oscuro y de los colores fijos de la maqueta y el héroe | Superado [V] |
| Licencias: 345 paquetes permisivos o con excepción escrita (tipografías OFL-1.1, sharp LGPL opcional de servidor, axe-core MPL-2.0 de desarrollo, caniuse-lite CC-BY-4.0 de compilación) | Superado [V] |
| Peso por página comprimido con gzip, sin tipografías | 186 a 193 KB, bajo el presupuesto propuesto de 200 KB; tipografías 72,5 KB en total [V] |

Se revisaron a ojo las capturas de inicio, precios, cómo funciona, pilotos y menú móvil, y se corrigieron tres defectos: los desplegables aparecían abiertos porque el CSS anulaba el atributo `hidden`, el héroe no tenía margen lateral en móvil y el aviso de estado desbordaba 27 px a 390 px.

## 5. Qué no se pudo comprobar

* El modo oscuro no se revisó en capturas; solo se comprobó el contraste de sus colores [NV].
* No se pasó axe ni un lector de pantalla, ni se midió con Lighthouse; los criterios de accesibilidad están cubiertos solo por las comprobaciones de la sección 4 [NV].
* No se probó en Safari, Firefox ni en un móvil real, solo con Chromium [NV].
* No se validó el HTML con un validador externo [NV].
* Ningún texto ha pasado por la revisión del propietario ni del abogado. Las páginas legales son borradores con los datos de la sociedad entre corchetes.
* La frase sobre datos en la UE describe el diseño previsto, no un alojamiento contratado.

## 6. Riesgos que quedan

* **Peso ajustado.** El JavaScript de Next y React ocupa unos 179 KB comprimidos de los 200 KB del presupuesto. Si se añaden funciones interactivas, conviene medir otra vez y, si se supera, aplicar el plan B del plan del sitio (Astro), que reutiliza los textos.
* **Precios de ejemplo.** Las cifras son una hipótesis tomada del rango de `PLAN_NEGOCIO_Y_PRODUCTO.md` y pueden leerse como una oferta pese al rótulo. Se cambian en un archivo.
* **Módulos de monitorización.** Mostrarlos, aun apagados por defecto y con compuertas, puede chocar con el mensaje «no puntúa a personas». Por eso el sitio solo nombra la biometría en el teléfono, el pulso agregado y el tiempo por tarea, y no nombra el riesgo de salida ni el burnout.
* **Ubicación de la exportación.** Vive dentro de `node_modules/.cache`, que `npm ci` o una limpieza borran; basta con recompilar.
* **Nombre provisional.** El nombre provisional aparece en todo el sitio hasta la búsqueda de marca del 1-12-2026.

## 7. Pendiente del propietario

1. Decidir si se añaden dos líneas a la configuración de ESLint y TypeScript de la raíz para aislar `sitio/` (sección 3).
2. Revisar los textos página a página, la frase de alcance (D2) y la nota de L6 (D3).
3. Confirmar las cifras orientativas de precios o pedir otras.
4. Las aprobaciones A2 a A5 del plan del sitio siguen abiertas, y nada se publica hasta cumplir las puertas P1 a P10.
