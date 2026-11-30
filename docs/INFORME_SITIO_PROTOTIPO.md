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

## 8. Modo público

El propietario ordenó hacer pública la web (D-068). El código tiene ahora un segundo modo, que se activa al compilar con `KANTEN_PUBLICO=1`. El prototipo privado sigue siendo el predeterminado: sin esa variable, la compilación, el `noindex`, `vercel.json`, el formulario de maqueta y las pruebas de la sección 4 funcionan igual que antes. Marcas: [V] comprobado en esta sesión, [NV] sin comprobar.

### 8.1 Qué cambia en modo público

| Aspecto | Prototipo privado (predeterminado) | Modo público (`KANTEN_PUBLICO=1`) |
|---|---|---|
| Indexación | `noindex, nofollow` en cada página, `robots.txt` con `Disallow: /`, `X-Robots-Tag` en `vercel.json` | Ninguna etiqueta robots, `robots.txt` con `Allow: /` y `Sitemap:`, sin `X-Robots-Tag` (`vercel.publico.json`) |
| Sitemap | No hay | `sitemap.xml` con las 13 páginas, sus alternativas `hreflang` (`es` y `x-default`) y direcciones absolutas |
| Metadatos | Título y descripción propios por página | Lo mismo más canónica, alternativas de idioma, Open Graph y tarjeta social con la imagen propia `public/og.png` (1200 x 630, logotipo inverso de la identidad provisional; sin imágenes de terceros) |
| Banda superior y pie | «Prototipo privado. Producto en construcción…» y «Prototipo privado sin indexar…» | «Sitio en construcción: Kanten Ops está en desarrollo y buscamos las primeras empresas piloto.» (el nombre sale de la configuración de marca) |
| Formulario de pilotos | Valida y dice «En esta maqueta no se envía nada» | Valida y abre el programa de correo con un `mailto:` (asunto y cuerpo rellenados). Muestra el texto del mensaje y la dirección por si no se abre el correo, y un aviso de que el mensaje sale desde el correo del visitante y de que el sitio no guarda nada |
| Sin `KANTEN_CONTACTO` | No aplica | Aviso visible «Canal de contacto pendiente de configurar», botón desactivado, ningún `mailto:` en la página |
| Páginas legales | Borrador | Siguen en borrador, con la banda «BORRADOR SIN VALIDEZ» y, en el aviso legal, la banda «AVISO LEGAL PENDIENTE» y la primera sección «Aviso: datos del prestador pendientes». No hay denominación, domicilio, NIF ni correo del titular |
| Se conserva | Rótulo «Nombre provisional», rótulo «Maqueta ilustrativa» en las maquetas y «Precios de ejemplo de la maqueta, sin compromiso» | Igual |

Los textos propios del modo público están en `sitio/messages/es.publico.json`, que se superpone a `es.json` solo cuando `KANTEN_PUBLICO=1`. La lógica de modo, contacto y dirección está en `sitio/src/lib/modo.ts`, y los metadatos en `sitio/src/lib/seo.ts`.

### 8.2 Variables de entorno (se leen al compilar)

| Variable | Para qué | Si falta |
|---|---|---|
| `KANTEN_PUBLICO=1` | Activa el modo público | Prototipo privado |
| `KANTEN_URL_SITIO` | Dirección pública, por ejemplo `https://tu-dominio.es`, para canónicas, Open Graph y sitemap. En Vercel, si no está definida, se usa `VERCEL_PROJECT_PRODUCTION_URL` | El modo público no compila, con un mensaje que lo explica |
| `KANTEN_CONTACTO` | Correo que recibe las solicitudes del formulario. No tiene valor por defecto y un valor sin formato de correo cuenta como no definido | Aviso «Canal de contacto pendiente de configurar» y botón desactivado |
| `KANTEN_DESPLIEGUE` | Con cualquier valor, la exportación va a `sitio/out/` en lugar de a `node_modules/.cache` | Exportación en la caché |

### 8.3 Comandos exactos

Desde `sitio/` y con Node 22:

```
npm install

# Probar el modo público en local, con las dos variantes (con y sin contacto). No toca la exportación privada.
npm run test:publico

# Ver el modo público en local (la exportación va a node_modules/.cache/sitio-estatico-publico)
KANTEN_URL_SITIO=https://tu-dominio.es KANTEN_CONTACTO=correo@tu-dominio.es npm run build:publico-prueba
npm run serve:publico            # http://localhost:4321/es/

# Compilar para publicar (la exportación va a sitio/out/)
KANTEN_URL_SITIO=https://tu-dominio.es KANTEN_CONTACTO=correo@tu-dominio.es npm run build:publico

# Probar la carpeta out/ con las mismas pruebas
KANTEN_PUBLICO=1 KANTEN_DESPLIEGUE=vercel KANTEN_URL_SITIO=https://tu-dominio.es KANTEN_CONTACTO=correo@tu-dominio.es node scripts/e2e.mjs

# El prototipo privado, como siempre
npm run build && npm run serve   # http://localhost:4321/es/
npm test                         # unitarias, términos vigilados, peso y e2e en modo privado
npm run test:todo                # el anterior y el modo público
```

`npm run build:publico-prueba` usa `https://prueba.invalid` si no se define `KANTEN_URL_SITIO`. Esa dirección no existe, de modo que sirve solo para probar.

### 8.4 Cómo usar `vercel.publico.json`

`vercel.json` no admite condiciones, así que hay un segundo archivo, `sitio/vercel.publico.json`. Es igual que `vercel.json`, sin la cabecera `X-Robots-Tag` y con `KANTEN_PUBLICO=1` en el comando de compilación (una prueba unitaria comprueba que solo difieren en eso). Hay dos maneras de usarlo:

1. Con la CLI de Vercel, indicando el archivo: `cd sitio && npx vercel deploy --prod --local-config vercel.publico.json` [NV: no se ejecutó, no se desplegó nada]. Antes hay que definir `KANTEN_CONTACTO` y `KANTEN_URL_SITIO` como variables del proyecto en Vercel (o en el entorno de la CLI), porque el HTML se genera al compilar.
2. Cuando se decida publicar para siempre, copiar `vercel.publico.json` sobre `vercel.json` (`cp vercel.publico.json vercel.json`) y confirmar el cambio. Con las variables definidas en Vercel, el despliegue desde Git queda en modo público.

Cambiar `KANTEN_CONTACTO` o `KANTEN_URL_SITIO` obliga a volver a desplegar.

### 8.5 Qué se comprobó en esta sesión

| Comprobación | Resultado |
|---|---|
| `npm run lint`, `npm run typecheck` y `npm run build` de `sitio/` (modo privado) y `npm run build` con `KANTEN_PUBLICO=1` (con y sin contacto) y `npm run build:publico` | Sin errores [V]. Sin `KANTEN_URL_SITIO` el modo público falla a propósito [V] |
| `npm test` (modo privado): 15 pruebas unitarias, términos vigilados, peso y e2e | Superado [V] |
| `npm run test:publico`: compila, y pasa términos vigilados, peso y e2e, con contacto y sin contacto | Superado [V] |
| Términos vigilados, en los dos modos | Siguen prohibidos inmutable, infalsificable, a prueba de fraude, certificado, homologado, cumple el RGPD, ISO 27001 y los 17 competidores; cero coincidencias. En modo público, además, no puede quedar «prototipo privado», «sin indexar», `noindex` ni «En esta maqueta no se envía nada» en ninguna página ni en las cargas de React [V] |
| e2e privado | `noindex` en las 13 páginas, `robots.txt` que prohíbe, sin sitemap, formulario de maqueta, cero peticiones a terceros, 23 enlaces y anclas sin romper, sin desplazamiento a 390 px [V] |
| e2e público | Sin `noindex` ni `X-Robots-Tag`, banda con la frase exacta, «Nombre provisional», descripción propia y distinta por página, canónica, `hreflang`, Open Graph y tarjeta social con `og.png` propia (PNG de 1200 x 630 que carga), `robots.txt` con `Allow` y `Sitemap`, `sitemap.xml` con las 13 páginas y sus alternativas, `mailto:` con asunto y cuerpo y aviso de privacidad (con contacto), aviso de contacto pendiente y botón desactivado (sin contacto), cero peticiones a terceros, enlaces sin romper, sin desplazamiento a 390 px [V] |
| Contraste AA | Los pares de color de la sección 4 y, nuevo, el texto sobre la banda de aviso en claro y oscuro [V] |
| Peso por página, en los dos modos | 186 a 193 KB comprimidos, bajo el presupuesto de 200 KB [V] |
| `npm run lint`, `npm run typecheck` y `npm test` de la raíz | Siguen pasando, 17 pruebas [V]. Con `sitio/out/` presente el lint de la raíz falla, igual que con `sitio/.next` (sección 3): hay que borrar `sitio/out/` antes de pasarlo (`rm -rf sitio/out`), o añadir `sitio/out/**` a los ignorados de la raíz |

### 8.6 Límites y riesgos del modo público

* **El correo de contacto queda en el HTML.** El `mailto:` y la dirección visible van en la exportación, de modo que robots de correo basura pueden leerla. Es el coste de no tener servidor. La alternativa es la función de formulario del plan (E2, sección 8.4 de `PLAN_SITIO_WEB.md`).
* **No se guarda nada, pero el alojamiento registra conexiones.** El aviso de privacidad del formulario dice que el sitio no guarda nada; el borrador de la política de privacidad añade que el alojamiento puede registrar datos técnicos como la IP. Proveedor, plazo y base jurídica quedan [NV] y para el abogado.
* **Las páginas legales se indexan como borradores.** El sitemap incluye las cuatro, como se pidió. Si se prefiere que no salgan en buscadores mientras sean borradores, basta añadir `robots: { index: false }` a su `generateMetadata` y quitarlas de `scripts/paginas.mjs`.
* **El aviso legal sigue sin datos del prestador.** No se inventó denominación, domicilio, NIF, Registro Mercantil ni correo. El sitio no ofrece contratación en línea, pero el artículo 10 de la Ley 34/2002 pide esos datos [V, `PLAN_SITIO_WEB.md` 5.1]: es el pendiente principal antes de promocionar el sitio.
* **`og.png` lleva el nombre provisional dibujado.** Si el nombre cambia tras la búsqueda del 1-12-2026, hay que ejecutar `node scripts/generar-og.mjs` (necesita Playwright) y volver a desplegar.
* **La raíz `/` redirige con 307** (`permanent: false`), igual que antes; con un solo idioma no afecta a la indexación.
* **Sin comprobar** [NV]: el despliegue real, `--local-config` de la CLI de Vercel, que los buscadores y las redes sociales lean bien las etiquetas (no hay validador externo), el modo oscuro en capturas, Safari, Firefox y un móvil real, y que un cliente de correo concreto abra el `mailto:` (en Chromium sin cliente solo se comprobó el enlace y el texto).
* **Pendiente del propietario:** definir `KANTEN_CONTACTO` y `KANTEN_URL_SITIO`, decidir cómo usar `vercel.publico.json`, completar los datos del prestador, revisar las frases del modo público y confirmar que los borradores legales se indexen.
