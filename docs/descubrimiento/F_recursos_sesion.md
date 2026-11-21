# Recursos que ya existen en esta sesión y sirven para Kanten Ops

Inventario hecho el 21 de noviembre de 2026 a partir de las herramientas, habilidades y conectores visibles en esta sesión. Estado: **listo** es que se puede usar ya; **a medias** es que está conectado, pero no a la cuenta o proyecto de Kanten; **bloqueado** es que falta autorización, créditos o permiso.

## Conectores y herramientas

| Recurso | Para qué sirve en Kanten Ops | Estado |
|---|---|---|
| Supabase (herramientas de proyecto, migraciones, SQL, consejos, registros, documentación) | Base de datos, autenticación, RLS, funciones de borde, ramas. Es el eje del backend | A medias: ve otras organizaciones, no la de Kanten, y falta crear el proyecto |
| Vercel | Despliegue de la PWA en Next.js, dominios, registros, analítica | Listo, falta decidir proyecto y dominio |
| Cloudflare, Railway | Alternativas de alojamiento, almacenamiento, colas y trabajadores | Listo, sin decisión de uso |
| Context7 | Documentación al día de bibliotecas (Next.js, Supabase, shadcn y otras) para no programar de memoria | Listo |
| 21st (búsqueda de componentes) y habilidad 21st-ui | Encontrar componentes de interfaz ya hechos para paneles y pantallas | Listo |
| v0 | Generar pantallas con IA a partir de descripciones, sobre shadcn | Listo |
| Figma, Canva, Magnific | Diseño de pantallas, marca, imágenes realistas y vídeo | Listo (Magnific con créditos de pago) |
| Mapbox, Felt Maps | Geocercas, rutas, isócronas y mapas de demostración | Listo para demos; en producción se evalúa una opción abierta |
| Stripe, PayPal, QuickBooks | Cobros, suscripciones y contabilidad | Listo, sin cuenta de Kanten configurada |
| Resend, Bird (correo, SMS, WhatsApp) | Notificaciones, alertas y avisos a supervisores | Listo, sin dominio de envío |
| Linear | Gestión de tareas y fases del proyecto | Listo |
| Postman | Pruebas y documentación de la API | Listo |
| Bitrise | Compilación y pruebas de la aplicación móvil nativa más adelante | Listo, sin proyecto |
| ElevenLabs | Lectura en voz alta de pasos al operario (sin clonación, según la decisión del proyecto) | Listo, valorar una opción sin conexión |
| iubenda, DocuSign (conectando), Google Workspace | Políticas de privacidad, firma de contratos, documentos y hojas | Listo o conectando |
| Legal Data Hunter | Consulta de legislación (BOE y otras fuentes) | A medias: límite diario gratuito agotado |
| Firecrawl | Investigación web estructurada | Bloqueado: sin créditos |
| Graphify | Mapa del código del repositorio una vez que exista código | Pendiente de que haya código indexado |
| Datadog, BigQuery | Observabilidad y análisis | Bloqueado: falta autorización |
| GitHub | Repositorio, integración continua, revisiones | Bloqueado: sin acceso desde esta sesión |
| Ordenador del usuario con lector USB y móvil Android | Provisión de placas NFC y pruebas reales | Falta conectar un ordenador a la sesión |

## Habilidades y plugins útiles

| Recurso | Uso |
|---|---|
| supabase, supabase-postgres-best-practices | Esquema, RLS, rendimiento y seguridad en Postgres |
| software-framework: ddd, event-sourcing-cqrs, modular-monolith, hexagonal, resilience-patterns, observability, owasp-security, api-design, twelve-factor, cicd-basics | Patrones ya establecidos para el libro de eventos, los módulos por tenant y la seguridad |
| engineering: architecture, system-design, testing-strategy, code-review, deploy-checklist, tech-debt, incident-response | Decisiones de arquitectura, revisión y puesta en producción |
| mattpocock-skills: domain-modeling, grilling, tdd, codebase-design | Modelar el dominio y cuestionar decisiones antes de programar |
| code-review, security-review, simplify | Revisión de cada cambio |
| design: accessibility-review, design-system, design-critique, ux-copy | Accesibilidad, sistema de diseño de Kanten y textos de interfaz |
| gdprgard-compliance: dpia, ropa, dsar-response, privacy-policy-review, dpa-review | Evaluación de impacto, registro de tratamientos y derechos de los trabajadores |
| litigacion-laboral-espana, legal, verification-foundation | Apoyo de contexto laboral y legal para la revisión (no sustituyen a un abogado) |
| product-management | Hoja de ruta, especificaciones y actualización a interesados |
| artifact-design, artifact-capabilities | Páginas, simuladores y paneles de demostración publicables |

## Lo que no existe en esta sesión

* Ninguna habilidad o conector específico para NFC, Android nativo o Capacitor. Se cubre con documentación vía Context7 y con las bibliotecas que el descubrimiento recomiende.
* Sentry u otra herramienta de errores conectada (hay Datadog, sin autorizar).
* Un proyecto de Supabase de Kanten y el acceso a GitHub, que son decisiones y acciones del propietario.
