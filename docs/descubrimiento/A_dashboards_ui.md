# A. Dashboards, paneles de cliente y componentes de interfaz

Fecha del estudio: 2026-11-21. Área: interfaz de paneles para OpskrOn (Next.js PWA, Supabase, Tailwind, offline-first).

Leyenda de confianza: **[V]** leído en la fuente durante este estudio, **[R]** fuente secundaria o conocimiento previo sin releer, **[NV]** no verificado. Esfuerzo ahorrado marcado [NV] porque es estimación mía.

## 0. Cómo se verificó y qué falló

- Licencias de repositorios: leí el archivo LICENSE en `raw.githubusercontent.com` [V]. Licencia y fecha de última publicación de paquetes: `registry.npmjs.org` (campos `license` y `time` de la versión `latest`) [V].
- `api.github.com` devolvió 403 en esta sesión ("GitHub access not enabled"), de modo que **no pude leer fechas de último commit ni estrellas** de los repositorios. Uso la fecha de publicación en npm como señal de actividad cuando existe.
- Hosts que fallaron (sin respuesta): metabase.com, superset.apache.org, carto.com, openfreemap.org, docs.protomaps.com, operations.osmfoundation.org. Lo que digo de Metabase, Superset y CARTO sale de LICENSE del repositorio [V] o de conocimiento previo [R].
- 21st.dev: usé las herramientas MCP `search` y `get_component` (gasté 1 de las 2 recuperaciones gratuitas del día; quedan 0 recuperaciones hoy [V]) y leí https://21st.dev/terms y https://21st.dev/pricing [V].

## 1. Hallazgo principal sobre 21st.dev (licencia)

| Dato | Valor | Confianza |
|---|---|---|
| Qué es | Marketplace de componentes React/shadcn publicados por terceros; se instalan con `npx shadcn@latest add "https://21st.dev/r/<autor>/<componente>"` o por MCP | [V] |
| Licencia de los componentes | **No hay una licencia única.** Los términos dicen que el código "es propiedad de sus respectivos autores y de 21st Labs" y que el código original de un tercero "permanece separadamente propiedad o licenciado por ese autor". La respuesta de `get_component` no trae campo de licencia | [V] |
| Qué prohíben los términos | Copiar y redistribuir componentes sin enlace visible, reutilizar vistas previas, vídeos y metadatos, scraping | [V] |
| Coste | Gratis: 2 copias de componentes al día (web, MCP y CLI). Plan Builder 6 USD al mes en pago anual (8 USD mensual); Builder + AI 15 USD al mes anual | [V] |
| Riesgo para OpskrOn | Usar un componente en un SaaS comercial sin saber su licencia es un riesgo legal. Algunos autores declaran MIT en la descripción (ejemplo: el panel Illos, "Code is MIT") y mapcn lo publica con MIT en GitHub [V], pero otros no declaran nada | [V] |
| Regla recomendada | Usar 21st.dev como **catálogo de inspiración y de piezas pequeñas**, y antes de incorporar cualquier componente anotar autor, URL y licencia en un registro de dependencias. Si el autor no declara licencia, no se incorpora: se reimplementa con shadcn/ui | recomendación |

## 2. Candidatos: componentes de interfaz y plantillas

| # | Candidato | Qué resuelve | Licencia (cómo se verificó) | Última publicación | Encaje | Coste | Riesgos | Recomendación y ahorro |
|---|---|---|---|---|---|---|---|---|
| 1 | [shadcn/ui](https://ui.shadcn.com) (`shadcn-ui/ui`) | Base de componentes (tablas, tarjetas, sidebar, drawer, charts) copiados al repo. El bloque `dashboard-01` trae sidebar, gráficas y tabla con TanStack Table y dnd-kit | MIT. LICENSE.md en main [V]; npm `shadcn` MIT [V] | CLI 4.23.0, 2026-10-27 [V] | Muy alto: es el sistema que ya prevé el stack | Gratis | Los componentes se copian y pasan a ser mantenimiento propio; la API de bloques cambia a menudo | **ADOPTAR** como sistema de diseño único. Ahorra semanas de componentes base [NV] |
| 2 | [Supabase UI Library](https://supabase.com/ui) (`supabase/supabase`, app `ui-library`) | Registro shadcn con 19 bloques de Supabase: auth para Next.js, subida a Storage, chat en tiempo real, cursores y presencia en tiempo real, starters | Repositorio Apache-2.0 (LICENSE raíz en rama master) [V]. Lista de 19 bloques leída en supabase.com/ui [V]. No comprobé si `apps/ui-library` tiene LICENSE propia | Sin fecha de commit (API de GitHub bloqueada) [NV] | Alto: mismo proveedor que la base de datos | Gratis | Los bloques de auth usan sesión por cookies y no el claim `tenant_id` de OpskrOn, hay que adaptarlos | **ADAPTAR**: sacar los bloques de Realtime, Storage y auth. Ahorra 3 a 5 días [NV] |
| 3 | [Tremor](https://github.com/tremorlabs/tremor) | Componentes de gráficas y KPIs sobre Tailwind y Radix | Apache 2.0. LICENSE en main [V] y README [V] | `@tremor/react` 3.18.7 publicado 2025-01-13, casi 2 años sin publicar [V] | Medio: solapa con los charts de shadcn | Gratis | Paquete npm parado; el repo ahora ofrece "copy and paste" y el estado de mantenimiento tras la adquisición por Vercel no lo verifiqué [NV] | **VIGILAR**. Solo copiar bloques sueltos (KPI, tarjetas) si faltan en shadcn. No instalar `@tremor/react` |
| 4 | [Refine](https://github.com/refinedev/refine) | Marco para paneles de administración sobre CRUD: tablas, filtros, autenticación y proveedor de datos de Supabase | MIT. LICENSE en main [V]; npm `@refinedev/core` MIT [V] | 5.0.12, 2026-04-02 (7 meses) [V] | Medio: abstrae el acceso a datos; OpskrOn ya tiene claims y RLS propios | Gratis (edición Enterprise de pago) [R] | Capa extra que compite con TanStack Query y con el cliente de Supabase; menos control del offline | **VIGILAR**. Útil solo si el panel de Admin tiene decenas de pantallas CRUD. Para el MVP, no |
| 5 | [next-shadcn-dashboard-starter](https://github.com/Kiranism/next-shadcn-dashboard-starter) | Plantilla de panel con Next.js, shadcn, tablas, formularios y tema | MIT. LICENSE en main [V] | Sin fecha [NV] | Alto como punto de partida de estructura (layouts, navegación, tablas) | Gratis | Trae dependencias propias (autenticación de terceros) que habría que retirar | **ADAPTAR** solo como referencia de estructura de carpetas y layouts. Ahorra 1 a 2 días [NV] |
| 6 | [next-shadcn-admin-dashboard](https://github.com/arhamkhnz/next-shadcn-admin-dashboard) | Plantilla de admin con Next.js y shadcn | MIT. LICENSE en main [V] | Sin fecha [NV] | Alto, igual que la anterior | Gratis | Igual que la anterior | **VIGILAR** como segunda referencia |
| 7 | [shadcn-admin](https://github.com/satnaing/shadcn-admin) | Plantilla de admin con shadcn | MIT [V] | Sin fecha [NV] | Bajo: está hecha con Vite, no con Next.js [R] | Gratis | Otro framework | **DESCARTAR** |
| 8 | [21st.dev](https://21st.dev) (catálogo) | Componentes sueltos: mapa de visitantes, tablas con filtros, bandeja de aprobación, log de auditoría, líneas de tiempo, steppers | Ver sección 1: licencia por autor, sin campo de licencia en la API [V] | Catálogo vivo | Medio: todo es shadcn y Tailwind, pero con calidad desigual | 2 copias gratis al día; Builder 6 USD al mes [V] | Licencia incierta por componente; dependencia de librerías de animación | **ADAPTAR** como inspiración; ver la lista concreta en la sección 5 |
| 9 | [mapcn](https://github.com/AnmolSaini16/mapcn) | Componentes de mapa para React sobre MapLibre con estilo shadcn: mapa, marcadores, tooltips | MIT. LICENSE en main [V] | Sin fecha [NV] | Alto para el mapa en vivo | Gratis | El código que bajé usa por defecto estilos de **CARTO** (`basemaps.cartocdn.com`) [V]. Las condiciones de CARTO para uso comercial no las pude verificar [NV]; hay que cambiar el estilo por uno propio o de OpenFreeMap | **ADOPTAR** el código, **sustituyendo el estilo de teselas**. Ahorra 2 a 3 días [NV] |

## 3. Candidatos: gráficos, tablas, calendarios, hotspots

| # | Candidato | Qué resuelve | Licencia (verificación) | Última publicación | Encaje | Coste | Riesgos | Recomendación y ahorro |
|---|---|---|---|---|---|---|---|---|
| 10 | [Recharts](https://recharts.github.io) | Gráficas de barras, líneas y áreas. Los charts de shadcn se apoyan en ella [R] | MIT. LICENSE en main [V]; npm MIT [V] | 3.11.0, 2026-11-17 [V] | Muy alto | Gratis | Rendimiento con miles de puntos | **ADOPTAR**. Ahorra 2 a 3 días [NV] |
| 11 | [TanStack Table](https://tanstack.com/table) y [TanStack Virtual](https://tanstack.com/virtual) | Tablas con orden, filtro, paginación y virtualización para fichajes y libro de eventos | MIT. LICENSE [V]; npm MIT [V] | Table 9.3.1 (2026-10-12), Virtual 3.14.26 (2026-11-03) [V] | Muy alto; ya va dentro de `dashboard-01` [V] | Gratis | Versión 9 reciente: comprobar compatibilidad con los bloques de shadcn | **ADOPTAR**. Ahorra 1 a 2 semanas de tablas [NV] |
| 12 | [Apache ECharts](https://echarts.apache.org) | Gráficos complejos, mapas de calor, grandes volúmenes | Apache 2.0. LICENSE en master [V]; npm Apache-2.0 [V] | 6.1.0, 2026-05-19 [V] | Medio: pesado para una PWA de menos de 5 MB | Gratis | Tamaño del paquete | **VIGILAR** para analítica avanzada futura |
| 13 | [visx](https://airbnb.io/visx) (Airbnb) | Primitivas de gráficos a bajo nivel | MIT. LICENSE en master [V]; `@visx/xychart` MIT [V] | 4.0.0, 2026-06-11 [V] | Bajo: demasiado a medida para un equipo no técnico | Gratis | Más código propio | **DESCARTAR** frente a Recharts |
| 14 | [FullCalendar](https://github.com/fullcalendar/fullcalendar) núcleo | Calendario mensual, semanal y diario | MIT. LICENSE.md en main [V]; `@fullcalendar/react` MIT [V] | 7.1.5, 2026-11-12 [V] | Medio | Gratis | La **vista de recursos y línea de tiempo** (la que sirve de cuadrante por trabajador) está en paquetes con "SEE LICENSE IN LICENSE.md" distinto de MIT (`@fullcalendar/resource-timeline` 6.1.22) [V]. Que sea de pago lo conozco por documentación previa [R] | **DESCARTAR** el paquete de recursos salvo que se compre licencia. Usar el núcleo solo si hace falta un calendario simple |
| 15 | [react-big-calendar](https://github.com/jquense/react-big-calendar) | Calendario de eventos con arrastrar y soltar | MIT. LICENSE en master [V]; npm MIT [V] | 1.20.0, 2026-06-01 [V] | Medio: sirve para vista por día y semana de un trabajador, no para cuadrante por filas de trabajadores | Gratis | Sin vista de recursos nativa | **VIGILAR** |
| 16 | [Schedule-X](https://github.com/schedule-x/schedule-x) | Calendario moderno con React | MIT. LICENSE en main [V]; npm MIT [V] | 4.1.0, 2026-01-21 [V] | Medio | Gratis (hay plugins premium [NV]) | Sin vista de recursos comprobada [NV] | **VIGILAR** |
| 17 | Cuadrante de turnos: composición propia con `abui/timeline` o rejilla propia sobre TanStack Table + dnd-kit | Rejilla trabajador por día con turnos arrastrables. En 21st.dev hay una "línea de tiempo tipo Gantt con huecos arrastrables que se ajustan a un intervalo y validación al soltar" (`abui/timeline`, licencia no verificada) [V]. `@dnd-kit/react` MIT 0.5.3 (2026-10-31) y `@dnd-kit/core` MIT 6.3.1 (2024-12) [V] | Tabla: según componente | ver fila | Alto | Gratis | `@dnd-kit/core` sin publicar desde dic. 2024; `@dnd-kit/react` es aún 0.x | **ADAPTAR / construir la rejilla**, porque ninguna biblioteca gratuita cubre bien el cuadrante con reglas de descanso. Las reglas van en el motor de política, no en el calendario |
| 18 | [react-zoom-pan-pinch](https://github.com/BetterTyped/react-zoom-pan-pinch) | Zoom y arrastre táctil sobre planos SVG y fotos con hotspots | MIT. npm MIT [V]; LICENSE del repo no leído | 4.4.0, 2026-11-19 [V] | Alto para los hotspots del protocolo (sección 3.2 del Engineering Protocol) | Gratis | Ninguno notable | **ADOPTAR**. Los hotspots (círculos numerados con `[x, y]` en porcentaje) son un `<svg>` simple, no necesitan biblioteca |
| 19 | Tarjetas de acción única: Embla Carousel y Vaul | Deslizar entre pasos y hojas inferiores táctiles | MIT: `embla-carousel-react` 8.6.0 (2025-04) y `vaul` 1.1.2 (2024-12) [V] | Ver licencia | Alto | Gratis | Vaul sin publicar desde dic. 2024 (viene dentro del drawer de shadcn) | **ADOPTAR Embla solo si hace falta deslizar**; la tarjeta de acción única es una pantalla completa con botón inferior, se construye con shadcn. En 21st.dev hay steppers (por ejemplo `sean0205/c-stepper-1`, `shadcnspace/stepper-01`) que sirven de referencia visual, licencia no verificada [V] |

## 4. Candidatos: mapas, tiempo real, analítica embebida, marca blanca y PDF

| # | Candidato | Qué resuelve | Licencia (verificación) | Última publicación | Encaje | Coste | Riesgos | Recomendación y ahorro |
|---|---|---|---|---|---|---|---|---|
| 20 | [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | Mapa vectorial en WebGL para el panel de centros en vivo | BSD-3-Clause. LICENSE.txt en main [V]; npm BSD-3-Clause [V] | 6.19.0, 2026-11-17 [V] | Muy alto | Gratis | Necesita WebGL; en terminales rugerizadas de gama baja puede ir justo [NV] | **ADOPTAR** como motor de mapa |
| 21 | [react-map-gl](https://github.com/visgl/react-map-gl) | Envoltorio React para MapLibre (marcadores, popups, capas) | MIT. LICENSE en master [V]; npm MIT [V] | 8.1.3, 2026-09-02 [V] | Alto; alternativa a mapcn (fila 9) | Gratis | Dos opciones solapadas | **VIGILAR**. Elegir una: mapcn si se quiere estilo shadcn, react-map-gl si se quiere más control |
| 22 | [Leaflet](https://github.com/Leaflet/Leaflet) y [react-leaflet](https://github.com/PaulLeCam/react-leaflet) | Mapa raster ligero | Leaflet BSD-2-Clause [V]. **react-leaflet usa la licencia Hippocratic 2.1** (LICENSE.md y npm) [V], que no es de código abierto según OSI porque restringe usos por motivos éticos [R] | Leaflet 1.9.4 (2023-05; la rama sigue activa) y react-leaflet 5.0.0 (2024-12) [V] | Medio | Gratis | La licencia Hippocratic puede chocar con las condiciones de los clientes y exige revisión legal | **DESCARTAR react-leaflet**. Leaflet solo como respaldo si WebGL falla |
| 23 | [OpenFreeMap](https://github.com/hyperknot/openfreemap) | Teselas vectoriales y estilos con instancia pública gratuita | README: "completamente gratis, sin límites de vistas ni peticiones, sin registro ni claves", financiado con donaciones [V]. Licencia del código no leída; datos de OpenStreetMap (ODbL) [R] | Sin fecha de commit [NV] | Alto para el panel en línea | Gratis | Servicio mantenido por una sola persona y sin SLA; el panel solo funciona con red | **ADOPTAR para el MVP**, con plan B de alojar un archivo PMTiles propio |
| 24 | [PMTiles](https://github.com/protomaps/PMTiles) (Protomaps) | Un solo archivo de teselas servible desde Supabase Storage o un CDN; sirve para mapas offline en la PWA | Implementación BSD-3 y la especificación en dominio público (LICENSE) [V]; npm `pmtiles` BSD-3-Clause [V] | 4.5.0, 2026-08-10 [V] | Alto para geocercas offline de los modelos 3 y 5 | Coste de almacenamiento y ancho de banda propio | El archivo mundial pesa mucho; hay que recortar por región [R] | **ADAPTAR** en fase posterior. Ahorra la dependencia de un proveedor de teselas [NV] |
| 25 | Dibujo de geocercas: [terra-draw](https://github.com/JamesLMilner/terra-draw) y [Turf.js](https://turfjs.org) | Dibujar polígonos en el mapa (alta de zonas) y comprobar "dentro de la zona" en el cliente | `terra-draw` MIT [V], `@turf/turf` MIT [V], `@mapbox/mapbox-gl-draw` ISC [V]. LICENSE de terra-draw no encontrada en GitHub con mis rutas (npm sí) | terra-draw 1.40.0 (2026-11-15), Turf 7.4.0 (2026-08-03), mapbox-gl-draw 1.5.2 (2026-09-14) [V] | Alto | Gratis | Comprobar con MapLibre 6.x antes de fijar | **ADOPTAR terra-draw + Turf** (ya previsto Turf en el plan) |
| 26 | [Supabase Realtime](https://github.com/supabase/realtime) | Cambios de Postgres, difusión y presencia para el panel en vivo | Apache 2.0. LICENSE en main [V]; `@supabase/realtime-js` MIT [V] | 2.119.2, 2026-11-19 [V] | Muy alto | Plan gratuito: 200 conexiones simultáneas máximas, 2 millones de mensajes al mes, mensaje de 256 KB máx. Pro: 500 conexiones incluidas y luego 10 USD por 1000; 5 millones de mensajes y luego 2,50 USD por millón [V] (supabase.com/pricing) | Las políticas RLS se evalúan al recibir cambios y cuestan CPU con muchos tenants [R]. Cada panel abierto es una conexión: 500 supervisores simultáneos agotan el cupo Pro | **ADOPTAR** con canales por tenant y datos agregados; no suscribirse a la tabla de eventos completa |
| 27 | [Metabase](https://github.com/metabase/metabase) | BI y paneles embebidos para clientes | **AGPL v3** salvo la carpeta `enterprise`, que es de licencia comercial. LICENSE.txt [V] | Activo [R] | Bajo | Embeber en un SaaS multi-tenant sin licenciar exige la edición de pago [R, no verificado porque metabase.com no respondió] | AGPL: incorporar o enlazar código propio crearía obligaciones de publicar el código | **DESCARTAR**. Sin código AGPL en OpskrOn |
| 28 | [Grafana](https://github.com/grafana/grafana) | Paneles de métricas | **AGPL v3** por defecto; solo algunas carpetas (por ejemplo `grafana-ui`, `grafana-data`) son Apache-2.0. LICENSING.md [V] | Activo [R] | Bajo: pensado para métricas técnicas | Gratis o de pago | AGPL | **DESCARTAR** para clientes. Útil solo como herramienta interna de operación de OpskrOn, sin integrarlo |
| 29 | [Apache Superset](https://github.com/apache/superset) y `@superset-ui/embedded-sdk` | BI con paneles embebidos mediante token de invitado | Apache 2.0. LICENSE.txt [V]; SDK Apache-2.0 [V] | SDK 0.4.0, 2026-06-18 [V] | Bajo a medio: servicio pesado (Python, Redis, base de metadatos) y gestión de filas por tenant compleja | Gratis, pero un servidor más que operar | Coste operativo y seguridad multi-tenant difícil de probar [R] | **VIGILAR**. No para el MVP; reconsiderar si los clientes piden informes a medida |
| 30 | [Cube](https://github.com/cube-js/cube) | Capa semántica de métricas con API para paneles | Apache 2.0 por defecto, con partes MIT (LICENSE) [V]; `@cubejs-client/core` MIT 1.8.31, 2026-11-20 [V] | Activo [V] | Bajo en el MVP | Gratis autoalojado | Otro servicio y duplicación del modelo de datos | **DESCARTAR** por ahora; vistas SQL con RLS cubren el MVP |
| 31 | [Evidence](https://github.com/evidence-dev/evidence) | Informes con SQL y Markdown | MIT. LICENSE en main [V] | Activo (copyright 2026) [V] | Bajo: orientado a informes estáticos, no a RLS por usuario [NV] | Gratis | No resuelve el aislamiento multi-tenant | **DESCARTAR** |
| 32 | Marca blanca: variables CSS de shadcn y [next-themes](https://github.com/pacocoursey/next-themes) | Colores, radios y logotipo por tenant leídos de una fila de configuración versionada y aplicados como variables CSS en la raíz | shadcn MIT [V]; `next-themes` MIT [V] | next-themes 0.4.6, 2025-03-11, sin publicar en 8 meses [V] | Muy alto: shadcn ya usa variables CSS para el tema [R] | Gratis | Contraste: validar el color del cliente con una regla de contraste mínimo antes de guardarlo | **ADOPTAR** variables CSS; `next-themes` es opcional (el modo oscuro se hace con una clase). Ahorra 3 a 5 días frente a un sistema propio [NV] |
| 33 | PDF de actas e informes: [pdfmake](https://github.com/bpampuch/pdfmake) | Generar PDF desde un documento JSON, en el servidor o en el navegador | MIT. LICENSE en master [V]; npm MIT [V] | 0.3.15, 2026-11-20 (publicado ayer) [V] | Muy alto: ya elegido en el plan técnico para las actas | Gratis | Diseño menos flexible que HTML | **ADOPTAR** para actas y para el hash que se registra en el ledger |
| 34 | [@react-pdf/renderer](https://github.com/diegomura/react-pdf) | PDF con componentes React | MIT. LICENSE en master [V]; npm MIT [V] | 4.9.0, 2026-08-27 [V] | Medio | Gratis | Dos motores de PDF serían una duplicación | **VIGILAR** solo si el diseño de informes de cliente se vuelve complejo |
| 35 | [Playwright](https://github.com/microsoft/playwright) (PDF desde HTML) | Imprimir paneles e informes con el aspecto de la web | Apache-2.0 (npm) [V] | 1.65.1, 2026-11-13 [V] | Medio: necesita navegador en servidor, no en funciones de borde de Supabase | Gratis, más coste de servidor | El PDF no es determinista byte a byte; un acta firmada debe ir con pdfmake | **ADAPTAR** solo para informes de panel (no para actas). CSS `@media print` cubre la impresión simple |

Resumen de licencias problemáticas: **react-leaflet** (Hippocratic 2.1), **Metabase** y **Grafana** (AGPL, con parte comercial en Metabase), **@fullcalendar/resource-timeline** (licencia no MIT) y **estilos de CARTO** dentro del código de mapcn (condiciones sin verificar).

## 5. Componentes concretos de 21st.dev para las pantallas pedidas

Búsquedas hechas con la herramienta `search` [V]. Ninguno se incorpora sin comprobar la licencia del autor (sección 1). Solo recuperé el código de uno (`mapcn/MarkerContent`, MIT en GitHub).

| Necesidad | Componente (autor, id) | Qué es | Licencia | Veredicto |
|---|---|---|---|---|
| Panel de centros con mapa | `mapcn/mapcn-marker-content` (id 13980) | Marcadores con contenido propio sobre MapLibre. Código leído: mapa, marcador, tooltip y etiqueta, con estilos CARTO por defecto | MIT (repositorio `AnmolSaini16/mapcn`) [V] | ADOPTAR cambiando el estilo de teselas |
| Panel de centros | `wensity/marker` (id 27580) | Marcador de estado con variantes punto, pulso, número, icono y estado | No verificada | Inspiración; se hace con 20 líneas de Tailwind |
| Panel de centros | `lumesec/geo-visitors` (45742), `lovesickfromthe6ix/interactive-map` (3898) | Mapa decorativo de visitas, mapa GPS interactivo | No verificada | DESCARTAR: son de marketing o usan otro motor de mapa |
| Tabla de fichajes | `wensity/data-table` (31861), `olewandowski1/team-members-data-table` (25151), `shadcnstore/datatable-1` (25159), `laziekiki/advanced-data-table-filter-builder` (27325) | Tablas con búsqueda, orden, filtros, paginación, selección y acciones; las dos últimas sobre TanStack Table | No verificada (shadcnstore publica plantillas MIT en GitHub [V], pero el componente concreto no se comprobó) | ADAPTAR: la tabla de `dashboard-01` de shadcn cubre lo mismo con licencia MIT verificada; usar estas solo como inspiración del constructor de filtros |
| Cola de revisión | `aadixc0de/approval-inbox` (45538), `uvain/access-request-inbox` (28857), `flohoeller/decision-inbox` (43819) | Bandejas con aprobar o denegar por fila y en bloque, atajos de teclado, orden por antigüedad | No verificada | ADAPTAR como referencia de interacción (atajos A, D y X, acciones en bloque). Se construye con tabla y botones de shadcn |
| Libro de eventos con verificación | `corr/audit-log` (25163), `arihantcodes_1f7b8c4d/audit-log-table` (29266), `navedux/illos-audit-log-panel` (44498) | Registro de actividad con actor, tipo, estado, filtros, filas expandibles y exportación CSV | El panel Illos declara "código MIT" y la ilustración con licencia aparte [V]; el resto no verificada | ADAPTAR el Illos o construir sobre tabla. **La verificación de la cadena SHA-256 no existe en ningún componente**; es lógica propia |
| Cuadrante de turnos | `abui/timeline` (28289) | Línea de tiempo tipo Gantt con huecos arrastrables que se ajustan a un intervalo, validación al soltar y marca de hora actual | No verificada | ADAPTAR como base de la vista por día; la vista semanal por trabajador es rejilla propia |
| Tarjetas de acción única (móvil) | `adit-firdaus/steps` (43788), `sean0205/c-stepper-1` (29925), `shadcnspace/stepper-01` (28546) | Indicadores de pasos numerados | No verificada | Solo la barra de progreso. La tarjeta de pantalla completa con botón inferior "COMPLETADO" y bloqueo por foto es propia |
| Notificaciones | `uvain/notification-panel` (27135) | Panel de campana con distinción entre visto y resuelto | No verificada | ADAPTAR como referencia para alertas de Pulse |

## 6. Mapa de pantallas mínimo por rol

Convenciones: PWA para Operario y Supervisor en móvil; panel web de escritorio para Dispatcher, Admin y SuperAdmin. Todas las pantallas leen `tenant_id` del claim firmado; en las de Operario la lectura sale de la base local. Los nombres de pantalla usan vocabulario neutro (sede, zona, trabajador, evento).

### Operario (móvil, offline-first)

| Pantalla | Qué muestra | Componente existente que la cubre | Qué hay que construir |
|---|---|---|---|
| O1 Mi turno de hoy | Cuadrante diario, sedes, botón de fichar | shadcn (Card, Button, Badge) | Lectura desde la base local y estado de la cola de envío |
| O2 Fichar | Escaneo QR o NFC, comprobación de geocerca | Turf.js para geocerca; la lectura QR y NFC la cubren otros informes del descubrimiento | Pantalla propia con estados: aceptado, pendiente de envío, rechazado |
| O3 Plano de la sede | Plano SVG con zonas tocables | react-zoom-pan-pinch + `<svg>` | Capa de zonas y marcadores desde `svg_layout_data` |
| O4 Tarjeta de acción única | Un paso por pantalla, máximo 12 a 15 palabras, botón inferior ancho | shadcn + Embla (si se desliza) + Progress | Componente propio; bloqueo de seguridad hasta capturar foto |
| O5 Calculadora de dosificación | Litros o galones a ml y cm³ | Ninguno: es una fórmula pura | Calculadora propia a partir de `formula_config` |
| O6 Foto de evidencia | Captura y cola de subida | API de cámara del navegador | Cola de subida diferida (Dexie, otro informe) |
| O7 Mis envíos | Cola pendiente y errores | shadcn Table/List | Estado de sincronización |

### Supervisor (móvil y tablet)

| Pantalla | Qué muestra | Componente existente | Qué construir |
|---|---|---|---|
| S1 Mi cuadrilla ahora | Quién está presente y quién falta en cada sede | shadcn Card + Badge + Supabase Realtime (presencia) | Consulta agregada por sede con canal por tenant |
| S2 Cola de revisión | Fichajes con anomalía y evidencias para aprobar o rechazar | TanStack Table + patrón de bandeja de 21st.dev (referencia) | Acciones que insertan eventos nuevos, nunca modifican los antiguos |
| S3 Revisión de evidencias | Fotos por paso, ampliables | react-zoom-pan-pinch + shadcn Dialog | Comparación con foto de referencia |
| S4 Puente de cuadrilla | Recolección local por Bluetooth o NFC (modelo 4) | Ninguno | Pantalla propia, depende de otros informes |

### Dispatcher o Call Center (escritorio)

| Pantalla | Qué muestra | Componente existente | Qué construir |
|---|---|---|---|
| D1 Mapa de sedes en vivo | Sedes con estado, trabajadores presentes, alertas | MapLibre + mapcn + Realtime + OpenFreeMap | Capas de estado, agrupación con `supercluster` (ISC, 9.1.0, 2026-09-03 [V]) |
| D2 Tabla de fichajes en vivo | Eventos recientes filtrables | TanStack Table + Virtual (`dashboard-01`) | Filtros guardados por usuario |
| D3 Cola de incidencias y asignación | Órdenes sin asignar, sustituciones urgentes | Tabla + Dialog de shadcn | Lógica de asignación y pases temporales (otros informes) |
| D4 Estado de terminales | Dispositivos, última señal, revocar | Tabla de shadcn | Botón de Kill Switch conectado al servidor |

### Admin del Tenant (escritorio)

| Pantalla | Qué muestra | Componente existente | Qué construir |
|---|---|---|---|
| A1 Resumen | KPI de presencia, incidencias, cumplimiento | Bloque `dashboard-01` + Recharts | Consultas agregadas con RLS |
| A2 Sedes y zonas | Alta de sedes, dibujo de geocercas, planos | MapLibre + terra-draw + Turf | Importar planos SVG |
| A3 Trabajadores y roles | Alta, baja, pases temporales | Tabla + Form de shadcn | Reglas de roles |
| A4 Política de presencia | Métodos aceptados, nivel mínimo, plantillas estándar | Formularios de shadcn | Editor de reglas versionadas (json-logic, otro informe) |
| A5 Cuadrante de turnos | Rejilla trabajador por día, avisos de convenio orientativos | `abui/timeline` como referencia + dnd-kit | Rejilla propia y reglas de descanso |
| A6 Libro de eventos | Registro inmutable con botón "verificar cadena" | Tabla + referencias de 21st.dev | Verificación del hash en el servidor y raíz Merkle |
| A7 Informes y actas | Descarga de PDF, impresión | pdfmake (actas), `@media print` (paneles) | Plantillas y hash registrado en el ledger |
| A8 Marca y ajustes | Logotipo y colores del tenant, activación de módulos | Variables CSS de shadcn | Fila de configuración y comprobación de contraste |

### SuperAdmin de plataforma (escritorio, uso interno)

| Pantalla | Qué muestra | Componente existente | Qué construir |
|---|---|---|---|
| P1 Lista de tenants | Estado, plan, módulos activos | Tabla de shadcn | Acciones de plataforma protegidas |
| P2 Interruptores de módulos | Feature flags por tenant | Formularios de shadcn | Tabla de flags versionada |
| P3 Salud de la plataforma | Uso de Realtime, errores, cola de sincronización | Panel de Supabase y registros [R]; Grafana como herramienta interna sin integrar | Enlaces; no se reconstruye |
| P4 Dispositivos y Kill Switch globales | Revocación por terminal | Tabla de shadcn | Orden de borrado local |
| P5 Plantillas estándar | Tipos de turno y políticas por defecto versionadas | Formularios de shadcn | Versionado y publicación |

## 7. Qué NO deberíamos construir

| No construir | Usar en su lugar | Esfuerzo que se evita [NV] |
|---|---|---|
| Un sistema de componentes propio (botones, tablas, diálogos, sidebar) | shadcn/ui con el bloque `dashboard-01` | 2 a 3 semanas |
| Un motor de tablas con orden, filtro y virtualización | TanStack Table y TanStack Virtual | 1 a 2 semanas |
| Gráficas a medida | Recharts (charts de shadcn) | 3 a 5 días |
| Un motor de mapas o un servidor de teselas | MapLibre + OpenFreeMap en el MVP, PMTiles después | Meses |
| Dibujo de polígonos de geocerca | terra-draw + Turf.js | 3 a 5 días |
| Un sistema de tiempo real | Supabase Realtime con canales por tenant | 1 a 2 semanas |
| Un generador de PDF desde cero | pdfmake (actas) | 1 semana |
| Un BI embebido para clientes | Vistas SQL con RLS y gráficas propias; reconsiderar Superset más adelante | Semanas |
| Temas por cliente con un sistema paralelo | Variables CSS de shadcn leídas de la fila de configuración del tenant | 3 a 5 días |
| Bandeja de aprobación, log de auditoría y stepper desde cero en visual | Tabla y botones de shadcn, con los componentes de 21st.dev como referencia visual | 3 a 5 días |

Sí hay que construir, porque no existe nada reutilizable: la tarjeta de acción única con bloqueo por foto, la calculadora de dosificación, la rejilla del cuadrante con reglas de descanso, la verificación de la cadena SHA-256 en pantalla y la capa de hotspots SVG sobre foto.

## 8. Decisiones recomendadas

1. **Adoptar shadcn/ui (MIT) como único sistema de diseño**, con `dashboard-01`, Recharts y TanStack Table. Todo verificado con licencia MIT.
2. **Mapa: MapLibre GL JS (BSD-3) con mapcn (MIT) y teselas de OpenFreeMap en el MVP.** Sustituir los estilos CARTO que trae mapcn por defecto. Plan posterior: PMTiles propio para geocercas offline.
3. **Prohibir código AGPL** en OpskrOn: Metabase y Grafana no se integran ni se incorporan. Superset (Apache 2.0) queda en observación si algún cliente pide informes a medida.
4. **Descartar react-leaflet** por la licencia Hippocratic 2.1, y no comprar la vista de recursos de FullCalendar.
5. **21st.dev solo como inspiración y con registro de licencias.** Antes de copiar un componente, anotar autor, URL y licencia declarada; sin licencia declarada, no se copia.
6. **Marca blanca con variables CSS por tenant** guardadas como datos versionados, con comprobación automática de contraste.
7. **Actas con pdfmake y paneles con `@media print`**; Playwright solo para informes de panel si hace falta.
8. **Tiempo real con presupuesto**: un canal por tenant, datos agregados, sin suscribirse a la tabla de eventos completa. Tener presente el cupo de 200 conexiones (gratis) y 500 (Pro) [V].
9. **Orden de construcción de pantallas**: O1, O2, O4 y D1/D2 primero (MVP de presencia), luego A1, A2, A6 y S2.

## 9. Dudas por verificar

| Duda | Cómo resolverla |
|---|---|
| Condiciones de uso comercial de los estilos de CARTO que usa mapcn por defecto | Leer las condiciones en carto.com (host bloqueado hoy) o evitarlos usando OpenFreeMap |
| Licencia de cada componente de 21st.dev que se quiera copiar (no hay campo en la API) | Mirar la página del componente y el repositorio del autor; guardar el resultado en un registro |
| Estado de mantenimiento de Tremor tras 2 años sin publicar en npm, y de `@dnd-kit/core` y `vaul` | Leer el historial de commits (la API de GitHub estaba bloqueada) |
| Fecha de último commit y estrellas de todas las plantillas y repositorios | Activar `add_repo` para GitHub o consultar manualmente |
| Licencia exacta del código de OpenFreeMap y de la parte `apps/ui-library` del repositorio de Supabase | Leer los archivos LICENSE de cada subcarpeta |
| Precio y condiciones de la licencia de FullCalendar Scheduler y de la edición de pago de Metabase | Consultar fullcalendar.io y metabase.com (metabase.com no respondió) |
| Rendimiento de MapLibre (WebGL) en las PDAs de gama baja (Ulefone, Oukitel) | Prueba en un terminal real durante el piloto |
| Coste de RLS sobre Realtime con 500 tenants | Prueba de carga antes de abrir ventas (ya prevista en el plan técnico) |
| Compatibilidad de TanStack Table 9 con los bloques de shadcn que usan la 8 | Instalar `dashboard-01` en un proyecto de prueba |
| Si el cliente será PWA pura (afecta a mapas offline y a WebGL) | Decisión abierta en CLAUDE.md sección 12 |
