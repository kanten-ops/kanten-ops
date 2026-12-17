# Avisos de terceros

Componentes de código abierto que Kanten Ops incorpora, con su licencia y aviso de copyright. Cada entrada se
añade al incorporarse el componente (`docs/descubrimiento/CATALOGO_REUTILIZACION.md` explica la decisión).

## Métodos de fichaje (bloque fichaje)

- **html5-qrcode** (Apache License 2.0), Copyright Minhaz (mebjas). https://github.com/mebjas/html5-qrcode
- **Turf.js** (MIT), Copyright (c) 2019 Morgan Herlocker. https://github.com/Turfjs/turf
- **SimpleWebAuthn** (MIT), Copyright (c) 2020 Matthew Miller. https://github.com/MasterKale/SimpleWebAuthn
- **terra-draw** y **terra-draw-maplibre-gl-adapter** (MIT), James Milner. https://github.com/JamesLMilner/terra-draw
- **MapLibre GL JS** (BSD 3-Clause), MapLibre contributors. https://github.com/maplibre/maplibre-gl-js. El archivo `public/maplibre-gl-worker.mjs` es una copia sin cambios del que trae el paquete.
- **qrcode-generator** (MIT), Copyright (c) 2009 Kazuhiko Arase. https://github.com/kazuhikoarase/qrcode-generator
- **signature_pad** (MIT), Copyright (c) 2018 Szymon Nowak. https://github.com/szimek/signature_pad
- Datos de teselas de **OpenStreetMap** (ODbL), © OpenStreetMap contributors, mostrados en el mapa.
Código y paquetes de terceros que entran en Kanten Ops, con su licencia y su aviso de copyright. Cada bloque de
trabajo añade su sección.

## Activos y partes de visita (D-ACT-*)

| Componente | Licencia | Uso | Aviso |
|---|---|---|---|
| pdfmake 0.3.16 | MIT | Dependencia (`package.json`). Genera los PDF del informe de visita, las hojas de almacén, el inventario y las etiquetas QR (`src/activos/pdf.ts`). | Copyright (c) 2014-2015 bpampuch, 2016-2026 liborm85 |
| qr.js (Kang Seonghoon, revisión 2011-01-19) | Dominio público / CC0 | Código copiado de `js/qrEnc.js` de pdfmake a `src/activos/qr/qrEnc.ts`; solo se quitó el envoltorio CommonJS y se añadió `export`. Genera la matriz del QR. | Kang Seonghoon <public+qrjs@mearie.org>. Sin obligación de atribución; se conserva la cabecera. |
| jsQR 1.4.0 | Apache-2.0 | Dependencia (`package.json`). Lee el QR de la cámara cuando el navegador no trae `BarcodeDetector` (`src/componentes/activos/EscanerQr.tsx`). | Copyright (c) Cosmo Wolfe |
| InvenTree (inventree/InvenTree) | MIT | Sin código copiado. Los códigos de estado de existencias y los tipos de historial de movimiento sirvieron de modelo para `act.estado` y `act.movimiento.tipo`, reescritos desde cero en SQL. | Copyright (c) 2017 - InvenTree Developers |

Proyectos estudiados y reimplementados sin copiar código (licencia AGPL o equivalente): Shelf.nu, Snipe-IT,
Fleetbase y Gauzy. Ver `docs/descubrimiento/CATALOGO_REUTILIZACION.md`.
Kanten Ops usa las siguientes obras de terceros bajo licencias permisivas. Se conservan aquí sus avisos de copyright, como exigen esas licencias. El texto completo de cada licencia está en el archivo LICENSE del paquete (en `node_modules/<paquete>/LICENSE`) y en el inventario `sbom.cdx.json` que genera `npm run sbom`.

## Bloque de nómina y firma (17-12-2026)

| Obra | Licencia | Aviso de copyright | Uso en Kanten |
|---|---|---|---|
| pdfmake 0.3.16 (`bpampuch/pdfmake`) | MIT | Copyright (c) 2014-2015 bpampuch, 2016-2026 liborm85 | Dependencia: genera el PDF de la hoja de horas en el navegador (`src/nomina/hoja-pdf.ts`). Incluye las fuentes Roboto en su sistema de archivos virtual (Apache-2.0 según su distribución; licencia de las fuentes sin verificar en este repositorio). |
| signature_pad 5.1.9 (`szimek/signature_pad`) | MIT | Copyright (c) 2018 Szymon Nowak | Dependencia: captura de la firma manuscrita (`src/componentes/nomina/LienzoFirma.tsx`). |
| bbalet/jorani (`legacy/application/models/Dayoffs_model.php`, `Overtime_model.php`, `Entitleddays_model.php`) | MIT | Copyright (c) 2012-2026, Benjamin BALET | Solo se adaptó el modelo de datos de festivos (día completo, mañana o tarde, por contrato) a `nomina.festivo` y la idea de aceptar o rechazar horas extra a `nomina.compensacion`. No se copió código PHP. |

| jszip 3.10.1 (`Stuk/jszip`) | MIT (doble licencia MIT o GPL-3.0; se elige MIT) | Copyright (c) 2009-2016 Stuart Knightley, David Duponchel, Franz Buchinger, António Afonso | Dependencia directa (ya llegaba por exceljs): abre los .docx y .odt de un contrato subido para extraer su texto (`src/nomina/extraer-texto.ts`). |
| pdfjs-dist 4.10.38 (`mozilla/pdf.js`) | Apache-2.0 | Copyright (c) Mozilla Foundation y colaboradores de PDF.js | Dependencia: extrae el texto de un contrato en PDF con capa de texto (`src/nomina/extraer-texto.ts`), con carga diferida. Su opcional `@napi-rs/canvas` no se usa. |
| Relación de fiestas laborales (BOE-A-2025-21667 y BOE-A-2026-21254) | Reutilización de la información del BOE, licencia tipo de la Agencia Estatal BOE de 27-06-2024 (https://www.boe.es/informacion/aviso_legal/) | «Basado en datos de la Agencia Estatal Boletín Oficial del Estado» | Datos, no código: las fechas y nombres de las fiestas por comunidad (`src/nomina/calendarios/boe-2026.json`, `boe-2027.json`), reordenados por comunidad con `scripts/calendario/generar-calendario-boe.mjs`. Se cita la fuente y la fecha de actualización, no se altera el sentido y se avisa de la adaptación. |

`unzipper` (dependencia de exceljs) se sustituye por un paquete propio mínimo, `vendor/unzipper-stub`, porque solo lo usa el lector por flujos que Kanten no usa y arrastraba `buffers`, un paquete sin licencia declarada.
El Excel (inventario, nómina e informe de horas) lo escribe y lee un único módulo propio sin dependencias, `src/lib/xlsx.ts` (D-REJ-12).

## Estudiadas y no copiadas

`documenso/documenso`, `docusealco/docuseal`, `LibreSign/libresign` y `opensignlabs/opensign` (AGPL-3.0) y `frappe/hrms` (GPL-3.0): solo se leyeron para entender el flujo de firma, los recordatorios y la compensación de horas extra. No se ha copiado ni adaptado ningún código suyo. `vbuch/node-signpdf` (MIT) y `MatthiasValvekens/pyHanko` (MIT): estudiados como diseño de la firma PAdES y del sello de tiempo RFC 3161; no se ha incorporado código.
## Planificación completa (bloque rejilla)

- **shadcn/ui** (MIT), Copyright shadcn, y **Mantine** (MIT), Copyright Vitaly Rtishchev. https://github.com/shadcn-ui/ui y https://github.com/mantinedev/mantine. Se estudiaron el componente Sidebar (hoja en móvil, atajo, estado activo) y NavLink y AppShell (grupos plegables accesibles); `src/lib/navegacion.ts` y `src/componentes/navegacion/` son una reescritura sin código copiado.
- **react-calendar-timeline** (MIT), Copyright Marius Andra y Namespace OÜ. https://github.com/namespace-ee/react-calendar-timeline. De `src/lib/utility/calendar.tsx` se estudiaron la correspondencia tiempo-píxel, el apilado de elementos solapados en carriles, las marcas de escala y el ajuste al arrastrar; `src/planificacion/linea-tiempo.ts` es una reescritura sin código copiado.
- **Timefold Solver y Timefold Quickstarts** (Apache License 2.0), Copyright Timefold BV. https://github.com/TimefoldAI/timefold-quickstarts. Del ejemplo de turnos de empleados se tomó el conjunto de restricciones (duras y blandas) como modelo; `src/planificacion/solver/` es una reescritura en TypeScript, sin código copiado.
- **Jorani** (MIT), Copyright (c) Benjamin BALET. https://github.com/jorani/jorani. De su gestión de ausencias se tomó el modelo (tipos, derechos con arrastre, media jornada, festivos); está escrito de nuevo en SQL, sin código copiado.
- **@dnd-kit/core** (MIT), Copyright (c) 2021 Claudéric Demers. https://github.com/clauderic/dnd-kit. Dependencia ya existente que sigue usándose para arrastrar turnos.
- **PapaParse** (MIT), Copyright (c) 2015 Matthew Holt. Solo se estudió su regla para proteger fórmulas en CSV; reescrita.
Kanten Ops usa las piezas de software libre de abajo. Cada aviso conserva el titular que figura en el archivo LICENSE del proyecto. El inventario completo y automático está en `sbom.cdx.json` (`npm run sbom`) y la comprobación de licencias en `npm run licenses`.

## Bloque de altas y funcionamiento sin red

### PapaParse (papaparse 5.5.3), licencia MIT
Copyright (c) 2015 Matthew Holt. Usada para leer CSV y escribir el informe de filas rechazadas.

### ExcelJS (exceljs 4.4.0), licencia MIT: retirada
Copyright (c) 2014-2019 Guyon Roche. Se usó para leer archivos Excel y generar el informe de rechazadas; ya no es dependencia (D-ALTA-20): el lector y escritor actuales son propios (`src/lib/xlsx.ts`).

### qrcode-generator 2.0.4, licencia MIT
Copyright Kazuhiko Arase. Usada para dibujar los códigos QR de las invitaciones.

Texto de la licencia MIT, común a las tres: se concede permiso, sin cargo, para usar, copiar, modificar, fusionar, publicar, distribuir, sublicenciar o vender copias del software, siempre que se incluyan el aviso de copyright y este aviso de permiso en todas las copias o partes sustanciales. EL SOFTWARE SE ENTREGA «TAL CUAL», SIN GARANTÍA DE NINGÚN TIPO.

### Estudiados sin copiar código
RxDB (Apache-2.0) y Electric (Apache-2.0) sirvieron de modelo para la copia local y la cola de escrituras; Gauzy (AGPL-3.0), Horilla (LGPL-2.1) y solidtime (AGPL-3.0) para el diseño de la importación y de las invitaciones. No se incorporó ningún código de ellos.

## Asistente externo (bloque IA-EXTERNA)

- **Vercel AI SDK** (`ai` 7.0.186, `@ai-sdk/google` 4.0.129, `@ai-sdk/anthropic` 4.0.112, `@ai-sdk/openai-compatible` 3.0.97), licencia Apache-2.0, Copyright 2023 Vercel, Inc. https://github.com/vercel/ai. Dependencias de la función de borde `asistente-externo` (importadas con `npm:` bajo Deno, no incluidas en la aplicación web). Adoptadas sin modificar; de su repositorio se tomaron como forma de prueba las respuestas de ejemplo de `packages/anthropic/src/__fixtures__/anthropic-web-search-tool.1.json` (estructura de los bloques `server_tool_use`, `web_search_tool_result` y `citations`), reescritas con datos ficticios en `scripts/e2e-ia/proveedor-simulado.mjs`.
- **Perplexica** (MIT), Copyright (c) 2026 ItzCrazyKns. https://github.com/ItzCrazyKns/Perplexica. Solo se estudió el patrón de clasificador pequeño, recuperación y redacción con citas numeradas (`src/lib/prompts/search/classifier.ts` y `writer.ts`); los textos y el código están escritos de nuevo en español, sin copia.
- **SearXNG** (AGPL-3.0): no se incorpora código. La función de borde puede llamar por HTTP a una instancia que la empresa indique, como a cualquier servicio externo.

## Acceso y dispositivos (bloque acceso)

- **otpauth** (MIT), Copyright © Héctor Molinero Fernández. https://github.com/hectorm/otpauth. Dependencia de desarrollo: el servidor simulado y el recorrido de navegador generan y verifican códigos TOTP con ella.
- **SimpleWebAuthn** (MIT), Copyright (c) 2020 Matthew Miller. Ya incorporado por el bloque de fichaje; la función de borde `acceso` y `src/acceso/cliente-acceso.ts` lo usan para la llave del teléfono como segundo factor.
- Keycloak (Apache-2.0) y Ory Kratos (Apache-2.0) se estudiaron para el diseño de niveles de autenticación, política por rol y reautenticación; no se copió código.


## Equipo: tareas, tablón, chat y formularios (bloque EQUIPO)

- **Kanboard** (MIT), Copyright (c) Frédéric Guillot. https://github.com/kanboard/kanboard. Se adaptó a SQL la lógica de repetición de tareas al completar; no se copió código. Permiso MIT: se concede permiso, sin cargo, para usar, copiar, modificar y distribuir el software, siempre que se incluya el aviso de copyright y este permiso.
- **Zulip** (Apache-2.0). https://github.com/zulip/zulip. Solo se estudiaron y reescribieron el patrón de petición idempotente, las marcas de lectura y la clave de conversación directa; no se copió código.
- **Rocket.Chat** (MIT fuera de los directorios `ee/`), Copyright (c) 2015-2022 Rocket.Chat Technologies Corp. Solo se estudiaron la retención por sala y la moderación; no se copió código.
- **Vikunja** (AGPL-3.0), **Planka** (PLANKA Community License 1.1), **Focalboard** y **Mattermost** (AGPL y licencia comercial): no se incorpora código; solo se estudiaron.

## Horas por cliente y rentabilidad (bloque HORAS)

- **solidtime** (AGPL-3.0), **Gauzy** (AGPL-3.0) y **frappe/hrms** (GPL-3.0): no se incorpora código; solo se estudiaron el modelo de tarifas por rol y la jerarquía cliente, proyecto y horas, y se reimplementó. El bloque usa pdfmake (MIT, ya listado más arriba) y el motor propio de Excel.

## Sitio público (17-12-2026)

- **Capturas de la aplicación** de `sitio/public/img/*`: son del propio producto, con datos ficticios. Contienen un fragmento de la interfaz de cada pantalla y ningún dato de personas reales.
- **Ilustraciones de sector** (`sitio/public/img/sector-*`): generadas con Magnific con el plan del propietario (ver `docs/presentacion/magnific.md`). Se usan bajo las condiciones de ese plan.
- **blader/humanizer** (MIT), Copyright (c) 2025 Siqi Chen, **agricidaniel/claude-seo** (MIT), Copyright (c) 2026 agricidaniel, y **nutlope/hallmark** (MIT), Copyright (c) 2026 Hallmark contributors: solo se aplicaron como criterio y lista de comprobación; no se copió código ni texto.
- **heygen-com/hyperframes** (Apache-2.0): evaluado y no incorporado.
- **Comparativa de precios**: los nombres Kronjop, Sesame HR y Jibble pertenecen a sus titulares y se citan para informar, con enlace a la fuente pública y fecha de consulta.

## Base visual de la consola (bloque UI, 17-12-2026)

Licencias leídas de los archivos LICENSE de cada paquete en `node_modules` y del clon de shadcn/ui en `/home/user/ref/shadcn-ui` el 17-12-2026.

| Obra | Licencia | Aviso de copyright | Uso en Kanten |
|---|---|---|---|
| shadcn/ui (`shadcn-ui/ui`, registro `new-york-v4`) | MIT | Copyright (c) 2023 shadcn | Los componentes de `src/componentes/ui/shadcn/` son copias del repositorio de shadcn/ui, con tres cambios: la importación de `cn` apunta a `src/lib/utils.ts`, las importaciones entre componentes son relativas y cada archivo lleva una línea de atribución. `src/lib/utils.ts` repite su ayudante `cn`. |
| Tailwind CSS 4.3.5 y `@tailwindcss/postcss` | MIT | Copyright (c) Tailwind Labs, Inc. | Dependencia. Se carga solo el tema y las utilidades, sin la hoja de restablecimiento (`src/app/tailwind.css`). |
| tw-animate-css 1.5.0 | MIT | Copyright (c) 2025 Wombosvideo | Dependencia: animaciones de entrada y salida de los componentes de shadcn/ui. |
| Radix UI (`radix-ui` 1.9.0) | MIT | Copyright (c) 2022 WorkOS | Dependencia: primitivas accesibles (diálogo, menú, pestañas, selector, etc.) bajo los componentes de shadcn/ui. |
| class-variance-authority 0.7.1 | Apache-2.0 | Copyright (c) Joe Bell | Dependencia: variantes de los componentes. |
| clsx 2.1.1 | MIT | Copyright (c) Luke Edwards | Dependencia: une nombres de clase. |
| tailwind-merge 3.7.3 | MIT | Copyright (c) 2021 Dany Castillo | Dependencia: resuelve conflictos entre clases de Tailwind. |
| lucide-react 1.94.0 | ISC | Copyright (c) 2026 Lucide Icons and Contributors | Dependencia: iconos de los componentes nuevos. |
| TanStack Table 8.21.3 (`@tanstack/react-table`) | MIT | Copyright (c) 2016 Tanner Linsley | Dependencia: motor de la tabla de datos reutilizable (`src/componentes/ui/TablaDatos.tsx`). |
| Recharts 3.11.3 | MIT | Copyright (c) 2015-present recharts | Dependencia: gráficas de `src/componentes/ui/graficos.tsx` y de los widgets del panel. |
| PostCSS 8.5.35 | MIT | Copyright 2013 Andrey Sitnik | Dependencia de compilación de Tailwind. |
| Lightning CSS 1.33.0 (`lightningcss`) | MPL-2.0 | Copyright (c) Devon Govett y colaboradores | Herramienta de compilación que Tailwind 4 trae como dependencia. No se modifica ni se envía al navegador; la MPL-2.0 solo exige publicar cambios a sus propios archivos. Excepción escrita en `scripts/license-exceptions.json`. |

## App nativa de iPhone y Android: plugins de Capacitor (paso 3, 17-12-2026)

Todas las licencias se leyeron del archivo LICENSE de cada paquete instalado (versiones exactas de la línea 8, compatible con Capacitor 8.6.3).

- **Capacitor** `@capacitor/core`, `android`, `ios` y `cli` 8.6.3 (MIT), Copyright Ionic y colaboradores. Contenedor de la app.
- **@capacitor-community/sqlite** 8.1.1 (MIT), Copyright (c) 2020-2024 Quéau Jean Pierre. Base local de la app nativa; trae **SQLCipher** (BSD, Zetetic) y, en iPhone, **ZIPFoundation** (MIT). Aviso del propio plugin: SQLCipher puede exigir una autoclasificación anual de exportación de cifrado en EE. UU. al publicar; se anota para el momento de la publicación (D-065).
- **@capacitor/geolocation** 8.2.6, **@capacitor/local-notifications** 8.3.1 y **@capacitor/push-notifications** 8.1.3 (MIT), Copyright Ionic.
- **@capgo/capacitor-nfc** 8.3.12, **@capgo/capacitor-app-attest** 8.2.21 y **@capgo/capacitor-android-kiosk** 8.3.5 (**MPL-2.0**, Mozilla Public License 2.0), de Capgo. Se usan **sin modificar**, como dependencias de npm (D-066: la MPL-2.0 se trata como la LGPL de D-045). Obligación de la MPL-2.0: los archivos del propio plugin siguen bajo la MPL-2.0 y su código fuente está en https://github.com/Cap-go; el código de Kanten que los usa no queda sujeto a ella. Si algún día hubiera que cambiar un archivo del plugin, ese cambio se publicaría o se reimplementaría el plugin.
- **html5-qrcode** (Apache-2.0), ya listado: sigue siendo el lector de QR dentro del WebView. No se instaló el plugin de escáner de OutSystems ni el de ML Kit: no hacía falta y las condiciones de ML Kit de Google no se han leído.
