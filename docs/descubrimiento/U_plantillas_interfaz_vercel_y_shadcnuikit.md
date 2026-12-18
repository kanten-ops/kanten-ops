# Plantillas de interfaz: Vercel y Shadcn UI Kit (1-12-2026)

Nota de descubrimiento pedida por el propietario («además de bases de plantillas Vercel y o shadcnuikit.com»), conforme a la regla de CLAUDE.md sección 9 de buscar antes de construir. Marcas: V leído en la fuente, R fuente secundaria o extracto de buscador, NV sin verificar. Ninguna licencia se ha leído todavía en su archivo LICENSE, de modo que **no se incorpora ningún código** hasta hacerlo.

## 1. Punto de partida en el repositorio

OpskrOn ya tiene decidido usar shadcn/ui como base de los paneles: `docs/diseno_paneles/CATALOGO_COMPONENTES_Y_PLANTILLAS.md` cataloga 65 componentes base de shadcn con su nombre exacto, y la fase 1 pide 35 de ellos más 8 piezas a medida para los tres paneles de L1 (V, leído hoy). Next.js 16.4.6 ya está en la raíz y en `sitio/` (V). Ese catálogo reconoce que no se leyeron las licencias de los registros comunitarios de shadcn. Lo que se evalúa aquí es qué bloques y plantillas ya hechas encajan sobre esa base para no construir desde cero, que es justo el motivo de la regla de descubrimiento.

## 2. Shadcn UI Kit (shadcnuikit.com, de Bundui)

* **Qué es** (V, página leída hoy): colección de paneles de administración, plantillas de sitio, componentes, bloques, ejemplos y un archivo de Figma, hecha con Next.js 16, React 19, Tailwind CSS 4 y TypeScript, y con soporte Radix y Base UI. Anuncia 655 bloques, 1159 componentes gratuitos, 70 ejemplos y 660 plantillas (V, cifras de su portada).
* **Edición gratuita** (R, extracto del buscador de GitHub): el repositorio `github.com/bundui/shadcn-ui-kit` se presenta como «la edición gratuita y de código abierto» y declara la licencia **MIT**. Falta leer su archivo `LICENSE` para pasar de R a V.
* **Edición de pago** (V, tabla de precios de su web): Pro 79 dólares y Team 199 dólares, pago único, con IVA incluido, y uso comercial permitido en proyectos ilimitados, incluidos SaaS de pago. La licencia de pago prohíbe, según el extracto leído, ciertos usos como revender el kit como plantilla o producto parecido; el texto completo no se leyó.
* **Decisión: adaptar la edición gratuita MIT, tras leer el LICENSE.** Sirve para la estructura de paneles, tablas, tarjetas de indicadores y formularios. **No se compra la edición de pago.** CLAUDE.md prohíbe gastar dinero sin la aprobación del propietario, y lo que ofrece de más, como 655 bloques, el archivo de Figma y las plantillas de tienda y blog, no es necesario para L1. Si el propietario quiere comprarla más adelante, debe aprobarlo él y se leerá antes su licencia completa.
* **Riesgo anotado.** Muchos kits «gratuitos» mezclan activos con licencias distintas (imágenes, fuentes, iconos) dentro de un repositorio MIT. Antes de copiar nada hay que revisar los activos uno a uno y quedarse solo con código y estilos. Dependencias y paquetes pasan por `npm run licenses`.

## 3. Plantillas de Vercel (vercel.com/templates y repositorios `vercel/`)

* **Qué son** (R): catálogo de plantillas de Vercel y de la comunidad, muchas de ellas repositorios públicos en GitHub con panel, autenticación o suscripciones. La licencia **varía por plantilla**: unas son MIT y otras no declaran ninguna, y una plantilla sin licencia no se puede reutilizar aunque sea pública (NV, no se leyó ninguna concreta).
* **Decisión: estudiar caso por caso y reimplementar el patrón, y adaptar solo lo que tenga MIT leída en su LICENSE.** No hay una plantilla concreta elegida. Un candidato razonable que apareció en la búsqueda es un arranque de panel gratuito sobre shadcn con licencia MIT (R, extracto de una discusión de GitHub de shadcn/ui), que queda sin leer.
* **Lo que no se hace.** Una plantilla de Vercel que incluya Stripe, Supabase Auth con su propio esquema o su propia gestión de organizaciones no se adopta, porque chocaría con el aislamiento por `tenant_id` y las funciones de OpskrOn (CLAUDE.md, sección 4). Se estudia y se reimplementa.

## 4. Política de licencias aplicable

D-045: se admiten MIT, ISC, BSD, Apache-2.0, PostgreSQL License, Zlib y CC0. LGPL y MPL solo como dependencia sin modificar. AGPL, GPL y BSL no se incorporan. Una licencia comercial de pago exige la aprobación del propietario por la regla de no gastar sin su orden.

## 5. Siguiente paso, sin coste

1. Leer el `LICENSE` del repositorio `bundui/shadcn-ui-kit` y revisar sus activos.
2. Si la licencia es MIT y los activos son propios, adaptar solo la maqueta de panel de L1 y compararla con los 35 componentes de la fase 1 del catálogo.
3. Añadir las filas al catálogo de reutilización `CATALOGO_REUTILIZACION.md` con la licencia leída y la decisión.
4. Para Vercel, elegir como mucho dos plantillas candidatas, leer su `LICENSE` y decidir adaptar o reimplementar.

Hasta entonces el trabajo de interfaz sigue sobre el catálogo de shadcn ya existente, sin dependencias nuevas.
