# Descubrimiento E: plataforma SaaS y servicios para más adelante

Fecha: 21 de noviembre de 2026. Investigador "reuse-first" para OpskrOn. Solo lectura: no se ha escrito código ni ejecutado git.

Leyenda de confianza: **[V]** leído en la fuente ahora (archivo LICENSE en raw.githubusercontent.com, registro npm o PyPI); **[R]** fuente secundaria (búsqueda web, sitios comerciales bloqueados); **[NV]** no verificado. Limitación de esta sesión: la API de GitHub quedó bloqueada, así que la fecha del último commit de los repositorios **no** se ha podido leer. Donde indico "última publicación" uso la fecha de la última versión en npm o PyPI, que sí es verificable. Donde no hay paquete, queda [NV].

Esfuerzo ahorrado: estimaciones en días de un desarrollador, siempre [NV] porque son mías.

## 0. Hallazgos que cambian decisiones (leer primero)

1. **Lago (facturación por uso) es AGPLv3 [V]** y **Documenso y DocuSeal (firma) también [V]**. No se incorpora su código. Flexprice parece también GNU (copyright SQUIRRELLY, cabecera "GN…") [V parcial, falta leer la versión]. Nango usa Elastic License 2.0 [V]: no es código abierto y prohíbe ofrecerlo como servicio gestionado.
2. **VeriFactu no es lo mismo que Stripe.** OpskrOn emite facturas a sus clientes en España, así que necesita un programa de facturación que cumpla VeriFactu [R]. Calendario: 1 de enero de 2027 para sociedades y 1 de julio de 2027 para el resto, según las FAQ de la AEAT para desarrolladores vía búsqueda [R]. Hoy es 21 de noviembre de 2026: faltan semanas para la primera fecha. La biblioteca más adulta en JavaScript no existe: la lista de Eseperio muestra la fila de Node vacía [V]. La opción prudente es **comprar** (B2Brouter, Fiskaly, Quaderno y otros ofrecen API VeriFactu [R]) o usar un software de facturación ya certificado, no construir.
3. **Piper cambió de casa y de licencia.** El repositorio rhasspy/piper (MIT [V]) dice "el desarrollo se ha movido" a OHF-Voice/piper1-gpl, cuyo archivo COPYING es **GPLv3 [V]**. Además, las voces tienen licencias propias y muchas son de uso no comercial [R]. Para lectura en voz alta sin conexión, la primera opción es la Web Speech API del navegador y la segunda un motor con licencia clara (Kokoro, Apache 2.0 [R]).
4. **Supabase Auth ya resuelve casi todo el RBAC**: el "Custom Access Token Hook" mete claims en el JWT y está disponible en Free y Pro [R, docs de Supabase]. Es exactamente el mecanismo que pide CLAUDE.md para `tenant_id`.
5. **Ningún kit trae `tenant_id` en un claim firmado de serie.** Los kits modelan "cuenta" o "organización". Sirven de inspiración de esquema, como ya decía el plan, no como base.

## 1. Puntos de partida multi-tenant

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [Basejump](https://github.com/usebasejump/basejump) | Esquema Supabase para cuentas de equipo, roles, invitaciones, helpers de pruebas pgTAP | MIT, texto en LICENSE.md [V] | Repo sin paquete npm; actividad [NV] | Gratis | Muy bueno como referencia SQL de invitaciones y roles | Usa `account_id`, no `tenant_id` en claim; mantenimiento incierto [NV] | **ADAPTAR** (copiar ideas y helpers de pruebas, no adoptar el esquema) | 3 a 5 días |
| [Makerkit Lite](https://github.com/makerkit/next-supabase-saas-kit-lite) | Next.js + Supabase: auth, organizaciones, ajustes, Stripe básico | MIT, copyright 2024 [V] | [NV] | Lite gratis; kit completo de pago (unos 299 dólares, pago único) [R] | Bueno para estructura de carpetas y flujo de invitaciones | Lite recortado; el kit completo es de pago y su licencia limita la reventa del código fuente [NV] | **VIGILAR** (leer Lite; valorar el completo solo si el equipo es pequeño) | 5 a 10 días |
| Supastarter (comercial) | Kit Next.js con organizaciones, roles, facturación, i18n | Comercial, licencia por desarrollador [R] | [NV] | Entre 249 y 1.499 dólares según licencia, pago único [R, vendor de la competencia] | Cubre i18n y facturación de un golpe | Código cerrado, dependencia del autor; sin lectura posible hoy | **VIGILAR** | 8 a 15 días |
| [Nextbase starter](https://github.com/imbhargav5/nextbase-nextjs-supabase-starter) | Next.js + Supabase con auth y paneles | MIT, copyright 2023 [V] | [NV] | Gratis (hay versión de pago) [NV] | Referencia de patrones Supabase + Next | Copyright de 2023: puede estar anticuado | **VIGILAR** | 2 a 4 días |
| [Plantilla Vercel de suscripciones](https://github.com/vercel/nextjs-subscription-payments) | Next.js + Supabase + Stripe Checkout y webhooks | MIT, copyright 2024 [V] | [NV] | Gratis | Buen ejemplo mínimo de webhook de Stripe a Supabase | Un solo usuario por cuenta, sin organizaciones | **ADAPTAR** (solo el patrón de webhooks e idempotencia) | 1 a 2 días |
| [Vercel saas-starter](https://github.com/nextjs/saas-starter) | Plantilla SaaS oficial de Next.js con equipos y Stripe | MIT, copyright 2025 [V] | [NV] | Gratis | Referencia de equipos e invitaciones | Parece usar Postgres con Drizzle y no Supabase Auth [NV] | **VIGILAR** | 2 a 3 días |
| [BoxyHQ SaaS Starter Kit](https://github.com/boxyhq/saas-starter-kit) | Equipos, roles, SSO SAML, auditoría, webhooks, API keys, Stripe | Apache 2.0 [V] | [NV] | Gratis | Es el kit abierto que más piezas de "empresa" trae | Usa Prisma y NextAuth, no Supabase [NV]; es un sistema aparte | **ADAPTAR** (referencia de diseño de auditoría, webhooks y SSO) | 5 a 8 días |

Lo que nos falta frente a cualquier kit: claim `tenant_id` firmado, múltiples centros por tenant, dispositivos registrados, planes y flags por tenant, y todo lo offline. Eso es propio de OpskrOn y no está en ningún kit.

**Recomendación de bloque:** no adoptar ningún kit completo. Copiar ideas de Basejump (invitaciones, roles, helpers pgTAP) y de BoxyHQ (auditoría y SSO), y construir el esquema de OpskrOn con `tenant_id` y el hook de claims.

## 2. Autenticación, roles, permisos y SSO

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [Supabase Auth + Custom Access Token Hook](https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook) | Login, JWT con claims propios (`tenant_id`, rol) para RLS | Servicio gestionado; el repo supabase/supabase es Apache 2.0 [V] | supabase-js 2.119.2, 19-nov-2026 [V npm] | Hook en Free y Pro [R] | Exacto para CLAUDE.md sección 4 | El hook solo modifica el token de acceso, no la respuesta; el cliente decodifica el JWT [R] | **ADOPTAR** (día 1) | 5 a 10 días |
| Supabase SSO SAML | SAML por proyecto, con mapeo de atributos a claims | Servicio gestionado [R] | n/a | Los documentos dicen Pro o superior para proyectos y Team/Enterprise para el panel de la organización [R]: **discrepan** | Suficiente para clientes grandes con Entra ID u Okta | Hay que confirmar el plan exacto con Supabase | **VIGILAR** (no día 1) | 5 a 10 días |
| [WorkOS](https://workos.com) | SSO empresarial, SCIM, portal de administración del cliente | SDK MIT (@workos-inc/node 12.4.0, 19-nov-2026) [V npm]; servicio comercial | 19-nov-2026 [V] | Cobra por conexión SSO [R, sitio bloqueado, NV importe] | Cómodo si llegan clientes con SSO exigido | Coste por conexión que pasa al cliente; dependencia | **VIGILAR** | 8 a 15 días |
| [Ory Polis (antes BoxyHQ Jackson)](https://github.com/ory/polis) | Puente SAML/OIDC autoalojable (SSO sin pagar por conexión) | Apache 2.0 [V]; @boxyhq/saml-jackson 26.2.0, 20-mar-2026 [V npm] | mar-2026 [V] | Gratis, autoalojado | Alternativa abierta a WorkOS | Autoalojar es operar otro servicio | **VIGILAR** | 8 a 15 días |
| [SimpleWebAuthn](https://www.npmjs.com/package/@simplewebauthn/server) | Passkeys y claves de dispositivo (WebAuthn) | MIT, 14.1.0, 6-nov-2026 [V npm] | 6-nov-2026 [V] | Gratis | Ya elegido en el plan para claves de dispositivo | Claves no exportables viven en el perfil del navegador | **ADOPTAR** (fase de dispositivos) | 4 a 6 días |
| Supabase MFA (TOTP) | Segundo factor para administradores | Servicio gestionado [R] | n/a | Incluido [NV] | Útil para SuperAdmin y Admin del tenant | La verificación por hooks de MFA es de Team/Enterprise [R] | **ADOPTAR** (TOTP básico) | 1 a 2 días |

**Día 1:** Supabase Auth con hook de claims, roles como datos, MFA para administradores. **Después:** SSO cuando un cliente lo exija.

## 3. Facturación, medición de uso y derechos por módulo

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [Stripe Billing + Entitlements](https://docs.stripe.com/billing/entitlements) | Suscripciones, precios por cantidad, derechos por funcionalidad vinculados a productos, portal del cliente | SDK stripe MIT, 23.2.0, 19-nov-2026 [V npm]; servicio comercial | 19-nov-2026 [V] | Comisión por cobro y por factura de Billing [NV importe] | Base más sede más trabajador: dos productos (base y cantidad variable), documentado [R] | No hay documentación que ligue una medida de uso a un derecho; la lógica "activo del mes" es nuestra [R]. El producto de uso avanzado es privado y Stripe empuja Metronome [R] | **ADOPTAR** para cobro y portal; los derechos se guardan **también** en Supabase (feature flags por tenant), Stripe solo los alimenta | 10 a 20 días |
| [Polar](https://github.com/polarsource/polar) | Facturación y medición con enfoque de producto digital | Apache 2.0 [V]; @polar-sh/sdk MIT 1.3.2, 20-nov-2026 [V npm] | 20-nov-2026 [V] | Comisión sobre ingresos [R] | Actúa como comerciante de registro, lo que complica IVA y VeriFactu con clientes B2B españoles [NV] | Pensado para vendedores de software y donaciones, no para B2B con facturas fiscales españolas | **DESCARTAR** por ahora | n/a |
| [OpenMeter](https://github.com/openmeterio/openmeter) | Medición de uso, derechos y facturación por uso | Apache 2.0 [V]; @openmeter/sdk 1.0.0-beta.238, 20-nov-2026 [V npm] | 20-nov-2026 [V] | Autoalojado gratis o nube [R] | Entitlements y medición abiertos si Stripe se queda corto | SDK aún en beta; operar el servicio es trabajo | **VIGILAR** | 8 a 12 días |
| [Lago](https://github.com/getlago/lago) | Facturación por uso autoalojable | **AGPLv3 [V]** | n/a | n/a | n/a | **No incorporar código AGPL** | **DESCARTAR** | n/a |
| [Autumn](https://github.com/useautumn/autumn) | Capa de derechos y uso sobre Stripe (feature flags de planes) | autumn-js MIT, 1.6.35, 21-nov-2026 [V npm]; LICENSE del repo no encontrado [NV] | 21-nov-2026 [V] | [NV] | Encaja con "módulos por plan" sobre Stripe | Licencia del servidor sin leer; dependencia de un proveedor joven | **VIGILAR** | 5 a 8 días |
| Flexprice | Facturación por uso abierta | GNU (cabecera "GN…" truncada) [V parcial] | n/a | n/a | n/a | Licencia copyleft probable | **DESCARTAR** hasta leerla entera | n/a |

**Cálculo de "trabajador activo del mes"** (persona con al menos un evento): consulta SQL propia sobre el ledger, ejecutada al cierre del mes, que envía la cantidad a Stripe. No hace falta Lago ni OpenMeter para un volumen de decenas de clientes. **Entitlements:** tabla `tenant_modules` en Supabase, alimentada por el webhook de Stripe, leída por RLS y por la interfaz.

### Facturación electrónica y VeriFactu en España

| Candidato | Qué resuelve | Licencia / modelo | Madurez | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|
| [B2Brouter API VeriFactu](https://www.b2brouter.net/es/api-verifactu/) | API VeriFactu con sandbox, SDK PHP, punto de acceso Peppol, ISO 27001 [R] | Comercial; WooCommerce desde 15 €/mes con 50 transacciones [R] | Producto establecido [R] | Emitir facturas de OpskrOn a clientes sin construir nada | Sitio bloqueado, precios para volumen [NV] | **ADOPTAR** (candidato principal) | 20 a 40 días |
| [Fiskaly VeriFactu](https://fiskaly.com/signes/verifactu) | API REST para desarrolladores de software de facturación | Comercial, prueba gratuita [R] | Alemán, bien establecido en fiscalidad de caja [R] | Alternativa si OpskrOn ofreciera facturación a sus clientes | Importe [NV] | **VIGILAR** | 20 a 40 días |
| Quaderno | API VeriFactu para desarrolladores y cálculo de impuestos internacional [R] | Comercial | [R] | Útil si se vende fuera de España (IVA, ventanilla única) | Importe [NV] | **VIGILAR** | 10 a 20 días |
| [Verifactu-PHP (josemmo)](https://github.com/josemmo/Verifactu-PHP) | Biblioteca para generar y enviar registros VeriFactu | MIT [V]; v0.3.4, 102 estrellas [R] | Joven, v0.x | Solo referencia: es PHP, el stack es Next.js | Versión 0.x; cumplimiento sin garantía | **ADAPTAR** solo como lectura de la especificación | 5 a 10 días |
| [VeriFactu (mdiago)](https://github.com/mdiago/VeriFactu) | Biblioteca .NET completa con declaración responsable | **AGPLv3 [V]** | n/a | n/a | **No incorporar código AGPL** | **DESCARTAR** (leer para entender, no copiar) | n/a |
| verifactu-validator (PyPI) | CLI que valida XML, calcula el hash encadenado y genera el QR | MIT, 0.1.0 [V PyPI] | Muy joven | Útil como verificador de pruebas | Versión 0.1.0 | **VIGILAR** | 2 a 3 días |

**Conclusión de facturación:** empezar con **facturación manual a través de un programa ya certificado** (el plan decía "diferir"), y contratar una API VeriFactu solo si el volumen lo justifica. Una cosa es VeriFactu (los registros de facturación del emisor) y otra la factura electrónica B2B obligatoria, que depende de una orden ministerial aparte [R]. Preguntar a la gestoría antes de elegir.

## 4. Comunicaciones

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [React Email](https://github.com/resend/react-email) | Plantillas de correo en React | MIT, LICENSE.md [V]; @react-email/components 1.0.12, 9-abr-2026 [V npm] | 9-abr-2026 [V] | Gratis | Plantillas versionadas y traducibles | Ritmo de publicación lento en 2026 | **ADOPTAR** (día 1) | 3 a 5 días |
| Resend | Envío de correo transaccional; hay conector disponible en esta sesión | Servicio comercial [R] | n/a | Plan gratuito y de pago [NV importe] | Alta, recuperación, avisos | Dependencia de un proveedor; hay que configurar SPF, DKIM y DMARC | **ADOPTAR** (día 1) | 5 a 8 días |
| [web-push](https://www.npmjs.com/package/web-push) | Envío de notificaciones Web Push con claves VAPID | **MPL-2.0** [V npm y LICENSE]; 4.0.0, 6-nov-2026 [V npm] | 6-nov-2026 [V] | Gratis | El plan ya dice "Web Push detrás de una interfaz, nunca crítico" | MPL-2.0 es copyleft de archivo: usar como dependencia sin modificarla es normal; no copiar su código | **ADOPTAR** (tras el MVP) | 3 a 5 días |
| [Novu](https://github.com/novuhq/novu) | Orquestación de notificaciones multicanal con preferencias | MIT en el LICENSE raíz [V]; las carpetas `ee` son comerciales [R]; paquete `novu` ISC 2.21.3, 28-sep-2026 [V npm] | 28-sep-2026 [V] | Autoalojado gratis; nube de pago [NV] | Útil cuando haya muchos canales y preferencias por usuario | Funciones de RBAC y SSO en la edición comercial [R]; es otro servicio que operar. Compatibilidad con Web Push sin confirmar [NV] | **VIGILAR** (no día 1: una tabla de preferencias y una cola `pgmq` bastan al principio) | 10 a 15 días |
| [Svix](https://github.com/svix/svix-webhooks) | Webhooks salientes con reintentos, firma y portal para el cliente | MIT [V]; paquete svix 2.11.0, 20-nov-2026 [V npm] | 20-nov-2026 [V] | Autoalojado gratis o nube de pago [R] | Directo para la API y webhooks del plan (sección 3 del plan, "API y webhooks") | Operar el servidor propio si se autoaloja | **VIGILAR** hasta tener el primer cliente con integración; firmar con HMAC en una función de borde basta al inicio | 8 a 12 días |
| Bird (SMS, WhatsApp, voz) | API unificada de SMS y WhatsApp; hay conector en esta sesión | Comercial [R] | n/a | Por mensaje; WhatsApp cobra por mensaje desde el 1 de julio de 2025 con categorías marketing, utilidad y autenticación [R, docs de Meta]. Las tarifas europeas de octubre de 2026 difieren entre fuentes [NV] | SMS solo para alta, recuperación y L6, como dice el plan | Coste de SMS (el plan avisa del margen de L5) | **VIGILAR** (SMS y WhatsApp no día 1) | 5 a 10 días |

Firebase Cloud Messaging queda como respaldo si Web Push falla en algún navegador; no hay que decidirlo ahora [NV].

## 5. Internacionalización y localización

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [next-intl](https://github.com/amannn/next-intl) | Traducciones, formatos de fecha, número, divisa y huso en Next.js (App Router) | MIT [V]; 4.15.3, 19-nov-2026 [V npm] | 19-nov-2026 [V] | Gratis | Estándar de hecho para Next.js | Hay que preparar los textos como claves desde el primer día | **ADOPTAR** (día 1) | 5 a 8 días |
| i18next / FormatJS | Alternativas generales de i18n | MIT [V npm]; i18next 27.2.2, 19-nov-2026; @formatjs/intl 6.2.0, 18-nov-2026 | Reciente [V] | Gratis | Cubren lo mismo con más configuración | n/a | **DESCARTAR** frente a next-intl salvo que se use contenedor nativo | n/a |
| Variantes por país (propio) | Reglas de descanso, convenio, impuestos, formatos | Propio | n/a | n/a | El plan ya guarda reglas como datos versionados con tres niveles (plataforma, tenant, centro) | Mercados sin investigar (México, Colombia, Argentina, Canadá, etc.) [plan, sección 12] | **ADAPTAR**: añadir `country` y `locale` a la plantilla estándar, sin tablas por país | n/a |

**Preparación:** (1) todo texto visible como clave de traducción; (2) fechas y horas guardadas en UTC con el huso IANA del centro, mostradas en el huso del centro; (3) importes en céntimos más código de divisa ISO 4217; (4) `country` y `locale` por tenant y por centro; (5) separar "plantilla estándar por país" de "ajustes del tenant". Idiomas iniciales: español y, si hace falta, inglés; catalán y portugués después [NV].

## 6. Back-office de superadministración, auditoría, ayuda y estado

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [Refine](https://github.com/refinedev/refine) | Marco para paneles de administración, con proveedor Supabase | MIT [V]; @refinedev/core 5.0.12, 2-abr-2026 [V npm]; @refinedev/supabase 6.0.2, 5-feb-2026 [V npm] | 2-abr-2026 [V] | Gratis (hay edición de empresa de pago [NV]) | Consola de plataforma: tenants, flags, planes, dispositivos | El proveedor Supabase se actualizó por última vez en febrero; las políticas RLS deben seguir mandando | **ADOPTAR** (después del MVP) | 10 a 20 días |
| [react-admin](https://github.com/marmelab/react-admin) | Alternativa madura de paneles | MIT, LICENSE.md [V]; 5.15.7, 13-nov-2026 [V npm] | 13-nov-2026 [V] | Gratis; módulos de pago aparte [NV] | Más activo que Refine según npm | Equivale a Refine; elegir uno | **VIGILAR** (alternativa si Refine decepciona) | 10 a 20 días |
| [supa_audit](https://github.com/supabase/supa_audit) | Registro de cambios por tabla en Postgres (extensión) | Apache 2.0 [V] | [NV] | Gratis | Auditoría de cambios de configuración y de políticas, pedida por el plan | No sustituye al ledger de eventos de campo; Supabase la marca como extensión experimental [NV] | **ADAPTAR** (ideas del disparador; escribir uno propio es una página de SQL) | 2 a 4 días |
| [Uptime Kuma](https://github.com/louislam/uptime-kuma) | Monitor y página de estado autoalojable | MIT [V] | [NV] | Gratis, requiere servidor | Página de estado pública | Hay que alojarla aparte de Supabase y Vercel para que informe si caen | **VIGILAR** (primer cliente de pago) | 3 a 5 días |
| [Chatwoot](https://github.com/chatwoot/chatwoot) | Bandeja de soporte y centro de ayuda | MIT con partes `enterprise` bajo otra licencia [V parcial] | [NV] | Autoalojado gratis | Soporte a clientes | Operación pesada (Rails, Redis) | **DESCARTAR** por ahora; un correo de soporte y una carpeta de ayuda bastan | n/a |

El **centro de ayuda** del inicio puede ser Markdown dentro de la propia web con next-intl [NV]; no hace falta producto. La **página de estado** externa gestionada (Instatus y similares) no pudo verificarse [NV].

## 7. Cumplimiento: RGPD, contratos y términos

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| [CookieConsent (orestbida)](https://github.com/orestbida/cookieconsent) | Banner y registro de consentimiento de cookies de la web de marketing | MIT [V] | [NV] | Gratis | Web pública. La PWA operativa casi no necesita cookies no esenciales | No cubre acceso ni supresión de datos | **ADOPTAR** si la web de marketing lleva analítica | 1 a 2 días |
| iubenda (conector disponible) | Política de privacidad, cookies, términos generados y gestionados | Comercial [R] | n/a | De pago [NV importe] | Cubre la web y textos básicos; no sustituye al contrato de encargo de tratamiento redactado por un abogado | Textos genéricos | **VIGILAR** | 3 a 5 días |
| [Fides (Ethyca)](https://github.com/ethyca/fides) | Gestión de privacidad: solicitudes de acceso, supresión, mapa de datos | Apache 2.0 [V] | [NV] | Gratis; nube de pago [R] | Orientado a empresas con muchos sistemas | Excesivo para el inicio | **DESCARTAR** por ahora | n/a |
| Registro de aceptación de ToS por tenant (propio) | Quién aceptó qué versión y cuándo | Propio | n/a | n/a | Exigido por CLAUDE.md sección 6; es una tabla con versión, hash del texto, usuario, fecha y dirección IP, insertable solo | n/a | **CONSTRUIR** (pequeño, día 1) | n/a |
| Acceso y supresión de datos (propio) | Exportar y borrar datos personales de un trabajador sin romper el ledger | Propio | n/a | n/a | El plan ya separa datos personales (tabla borrable) del hash pseudonimizado | Requiere diseño cuidadoso | **CONSTRUIR** (día 1 el diseño; la interfaz puede esperar) | n/a |

Lo jurídico (contrato de encargo, evaluación de impacto, texto a trabajadores) no lo resuelve ninguna herramienta abierta: es un entregable de abogado local, como dice el plan.

## 8. Servicios para más adelante

Ninguno es del día 1. Todos van detrás de feature flag por tenant.

| Candidato | Qué resuelve | Licencia (cómo) | Última publicación | Precio | Encaje | Riesgos | Recomendación | Ahorro [NV] |
|---|---|---|---|---|---|---|---|---|
| Web Speech API (`speechSynthesis`) | Lectura en voz alta con las voces del dispositivo, sin servidor | Estándar del navegador [R] | n/a | Gratis | Cumple la decisión "solo leer en voz alta, sin reconocimiento ni clonación" | Calidad y voces dependen del móvil; en Android económico a veces solo hay voces básicas; sin red depende de voces instaladas [NV] | **ADOPTAR** como primera opción | 3 a 5 días |
| Kokoro (síntesis local) | Voz neuronal local en el navegador, Apache 2.0 [R] | Apache 2.0 [R, no leído en el repo] | [NV] | Gratis | Segunda opción si la voz del sistema no basta | La compatibilidad con español sin red debe probarse [R, fuentes discrepan] | **VIGILAR** | 5 a 8 días |
| [Piper](https://github.com/rhasspy/piper) / piper1-gpl | Síntesis local rápida | rhasspy/piper MIT [V], **pero movido a piper1-gpl con GPLv3 [V]**; las voces tienen licencias propias y muchas son no comerciales [R] | [NV] | Gratis | Calidad alta | GPL y licencias de voces: riesgo para uso comercial | **DESCARTAR** salvo que un abogado y las licencias de cada voz lo permitan | n/a |
| [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | Motor de voz local multiplataforma (síntesis y reconocimiento) | Apache 2.0 [V] | [NV] | Gratis | Alternativa a Piper con licencia de código limpia | Los modelos tienen licencia aparte; el reconocimiento queda fuera de alcance | **VIGILAR** | 5 a 8 días |
| [pgvector](https://github.com/pgvector/pgvector) + embeddings de Supabase | Búsqueda semántica en Postgres sobre manuales (RAG) | Licencia PostgreSQL, "Portions Copyright… 1996-2026" [V] | Activa en 2026 [V] | Incluido en Supabase [R] | Base del asistente sobre manuales con RLS por tenant | El modelo gte-small integrado es **solo inglés** [R]: para manuales en español hay que usar otro modelo o una API de embeddings multilingüe | **ADOPTAR** pgvector; el modelo de embeddings se decide con una prueba en español | 8 a 12 días |
| [Transformers.js](https://github.com/huggingface/transformers.js) | Modelos de IA en el navegador (embeddings, OCR, clasificación) | Apache 2.0 [V]; @huggingface/transformers 4.3.2, 27-oct-2026 [V npm] | 27-oct-2026 [V] | Gratis | Embeddings y búsqueda sin conexión en el dispositivo | Pesa y consume batería; el objetivo de la PWA es menos de 5 MB, así que los modelos se descargan opcionalmente | **VIGILAR** | 5 a 10 días |
| Modelo de lenguaje para el asistente | Responder sobre manuales con citas | API comercial (Claude y otros) o local (Ollama) [R] | n/a | Por token; el plan avisa de márgenes negativos sin tope | Límite por trabajador, modelo barato por defecto, caché (plan, sección 6) | Privacidad, coste, alucinaciones: siempre mostrar el fragmento fuente | **VIGILAR** | n/a |
| [Tesseract.js](https://github.com/naptha/tesseract.js) | OCR en el navegador | Apache 2.0, LICENSE.md [V]; 7.0.0, 15-dic-2025 [V npm] | 15-dic-2025 [V] | Gratis | Leer números de serie, placas, albaranes | Precisión baja en foto de calle; datos de idioma descargables | **ADOPTAR** cuando se pida OCR | 4 a 6 días |
| Reconocimiento de imágenes para evidencia | Clasificar o verificar fotos (limpieza hecha, equipo correcto) | Varias | n/a | n/a | El plan lo deja fuera del alcance inicial por privacidad y por el reglamento de IA (alto riesgo en empleo desde el 2 de diciembre de 2027 [plan, V parcial]) | Datos personales en fotos; riesgo laboral | **DESCARTAR** por ahora; guardar la foto con huella, sin análisis | n/a |
| [signature_pad](https://www.npmjs.com/package/signature_pad) | Firma manuscrita táctil en el móvil | MIT, 5.1.5, 20-nov-2026 [V npm] | 20-nov-2026 [V] | Gratis | Firma en actas (modelo 5, PDA con firma táctil) | Firma manuscrita simple no es firma cualificada | **ADOPTAR** | 2 a 3 días |
| pdf-lib | Generar y sellar PDF | MIT [V npm] | **2021, sin publicaciones desde nov-2021 [V npm]** | Gratis | Útil, pero sin mantenimiento | Riesgo de abandono | **VIGILAR**; el plan ya propone pdfmake (no verificado aquí) | n/a |
| [Documenso](https://github.com/documenso/documenso) y [DocuSeal](https://github.com/docusealco/docuseal) | Firma electrónica autoalojable | **AGPLv3 [V]** ambos | n/a | n/a | n/a | **No incorporar código AGPL** | **DESCARTAR** | n/a |
| OpenSign | Firma electrónica abierta | Licencia compuesta: parte del código bajo otra licencia [V parcial: la cabecera habla de una carpeta con licencia distinta]; no leída entera | [NV] | [NV] | n/a | Licencia por aclarar | **DESCARTAR** hasta leerla | n/a |
| Firma cualificada comercial (Signaturit, ValidatedID u otras) | Firma con valor legal reforzado vía API | Comercial [NV, sitios bloqueados] | n/a | [NV] | El plan dice "comprar la firma cualificada más adelante" | Sin datos de precio | **VIGILAR** | 15 a 30 días |
| [Turf.js](https://www.npmjs.com/package/@turf/turf) | Geocercas en el cliente | MIT, 7.4.0, 3-ago-2026 [V npm] | 3-ago-2026 [V] | Gratis | Ya elegido por el plan; PostGIS en servidor | Ninguno relevante | **ADOPTAR** (fase de geocerca) | 3 a 5 días |
| Alarmas SIA DC-09 | Enviar o recibir eventos de centrales receptoras de alarmas | SIA publicó en agosto de 2025 una biblioteca abierta en Java para DC-09 [R]; licencia no leída [NV]. pysiaalarm es MIT [V] (receptor Python, 3.2.2) | [NV] | Gratis | Solo para L6 y un integrador de seguridad | La integración con paneles y centrales es regulada; aún sin investigar a fondo [plan, sección 12] | **VIGILAR** | 15 a 30 días |
| [Seam](https://www.npmjs.com/package/seam) | API unificada de cerraduras y llaves inteligentes | SDK MIT, 1.267.0, 20-nov-2026 [V npm]; servicio comercial | 20-nov-2026 [V] | De pago [NV] | Atajo para accesos con muchas marcas (L5) | Cobertura de marcas europeas por comprobar [NV] | **VIGILAR** | 10 a 20 días |
| Tornos y control de accesos | Integración con tornos y lectores | Sin candidato verificado | n/a | n/a | El plan lo marca "Won't" por ahora | Protocolos propietarios | **DESCARTAR** por ahora | n/a |

**Conectores con nómina, ERP y herramientas de automatización**

| Candidato | Qué resuelve | Licencia (cómo) | Recomendación y motivo |
|---|---|---|---|
| API propia + Svix | El cliente integra su nómina o ERP leyendo la API y suscribiéndose a webhooks | MIT (Svix) [V] | **ADOPTAR** como puerta principal de integración (después del MVP). Es lo que permite que Zapier, Make y n8n se conecten solos |
| Zapier y Make | Automatización comercial sin código | Comercial [R] | **VIGILAR**: publicar una app solo cuando haya demanda; mientras tanto el cliente usa webhooks |
| [n8n](https://github.com/n8n-io/n8n) | Automatización autoalojada | Sustainable Use License, no es código abierto; las partes `.ee.` son de pago [V] | **DESCARTAR** como componente propio; el cliente puede usarlo por su cuenta |
| [Activepieces](https://github.com/activepieces/activepieces) | Automatización con licencia más abierta | MIT con partes en otra licencia ("Portions of this software are licensed as follows") [V parcial] | **VIGILAR** |
| [Nango](https://github.com/NangoHQ/nango) | Conectores OAuth a muchas APIs | **Elastic License 2.0** [V] | **DESCARTAR**: no es código abierto y limita el uso como servicio |
| Nóminas españolas (A3, Sage, Holded, Factorial) | Exportación del registro de jornada | Comerciales [NV] | **VIGILAR**: empezar por exportación CSV y PDF firmado, sin conectores; hacer uno solo cuando un piloto lo pida |

## 9. Marcas de referencia para inspirar, sin copiar

Las marcas no se han podido inspeccionar a fondo (sitios comerciales bloqueados). Lo siguiente es lo que cada una se suele citar como buen ejemplo; confianza **[NV]** salvo indicación. No copiar elementos de marca, texto ni iconografía propios.

| Referencia | Qué mirar | Para qué sirve a OpskrOn |
|---|---|---|
| Jobber [R: una reseña de 2024 la nombra mejor para jardinería y limpieza pequeñas] | Vista del día del operario, tarjetas de trabajo, estados claros | Pantalla de ruta y trabajos del día (L3) |
| Housecall Pro [R: reseña de 2024, para fontanería y climatización pequeñas] | Flujo móvil de la visita: llegada, trabajo, cobro | Flujo de orden de servicio |
| ServiceTitan | Despacho y panel de supervisión con muchos datos | Panel de supervisor (no el aspecto, sino la jerarquía de información) |
| Connecteam | App para equipos sin escritorio: tareas, formularios, reloj | Primera pantalla del trabajador con 3 botones grandes |
| Fieldwire | Planos, fotos y tareas en obra | Evidencia fotográfica con contexto |
| Deputy, Tanda, Sesame HR, Woffu, Factorial | Fichaje y cuadrantes; las quejas más frecuentes sobre la geolocalización (plan, sección 4) | Tono de "evidencia" frente a "control" |
| Stripe Dashboard y Linear (interfaz) | Tablas densas, filtros guardados, vacíos bien resueltos | Consola de administración |

**Orientación de interfaz:** móvil con objetivos táctiles grandes, un solo trabajo por pantalla, estado de red visible (en línea, pendiente de sincronizar, sincronizado), contraste alto para exteriores, y una vista previa del impacto antes de guardar cada cambio de política (plan, sección 3).

## 10. Qué conviene tener desde el día 1 y qué puede esperar

**Día 1 (adoptar o construir):** Supabase Auth con hook de claims (`tenant_id`, rol); esquema inspirado en Basejump con `tenant_id`; pruebas pgTAP de aislamiento; MFA de administradores; Stripe con cobro y portal; tabla `tenant_modules` como fuente de derechos; React Email y Resend; next-intl con claves de texto; registro de aceptación de ToS; diseño de supresión compatible con el ledger; un programa certificado de facturación para el IVA y VeriFactu.

**Después del MVP:** Web Push con `web-push`; consola de plataforma con Refine; auditoría de cambios con disparador propio; SimpleWebAuthn para claves de dispositivo; webhooks salientes y API pública; signature_pad; Turf.js; Tesseract.js.

**Más adelante y bajo demanda:** SSO (Supabase SAML, WorkOS o Polis); orquestación (Novu); medición con OpenMeter; SMS y WhatsApp; voz sintética; asistente RAG; firma cualificada; SIA DC-09; llaves inteligentes.

## Qué NO deberíamos construir

1. **Un kit SaaS multi-tenant completo.** Se copian ideas de Basejump y BoxyHQ; el esquema con `tenant_id` es propio y pequeño.
2. **Un motor de facturación por uso ni un sistema de facturas fiscales con VeriFactu.** Stripe cobra; un programa certificado o una API (B2Brouter, Fiskaly, Quaderno) emite la factura.
3. **Un proveedor de SSO.** Se compra o se autoaloja un puente cuando llegue el primer cliente que lo exija.
4. **Orquestación de notificaciones, entrega de webhooks ni página de estado propias.** Svix y Uptime Kuma existen; al inicio basta una cola y un HMAC.
5. **Un motor de firma electrónica.** Documenso y DocuSeal son AGPL; para firma con valor legal se compra una cualificada.
6. **Un motor de voz, un OCR o un modelo de visión.** Web Speech API, Tesseract.js y pgvector cubren lo previsto; la visión queda descartada.
7. **Conectores a cada nómina o ERP.** API más webhooks más exportaciones CSV y PDF; conectores solo por demanda de un piloto.
8. **Un centro de ayuda o soporte propios.** Páginas Markdown y un buzón.

## Decisiones recomendadas

1. Usar **Supabase Auth con el Custom Access Token Hook** como único origen de `tenant_id` y rol en el JWT, y no adoptar ningún kit completo.
2. **Stripe** para el cobro (base por cliente, cuota por sede y cantidad por trabajador activo), con el cálculo de "activo del mes" en SQL propio y la tabla `tenant_modules` como fuente de derechos.
3. **Resolver VeriFactu ya, comprando:** decidir con la gestoría en las próximas semanas entre un programa certificado y una API (B2Brouter como primera candidata). Primera fecha obligada: 1 de enero de 2027 (sociedades) [R].
4. **No incorporar código AGPL** (Lago, Documenso, DocuSeal, mdiago/VeriFactu), ni Elastic (Nango), ni Sustainable Use (n8n); confirma la regla de la decisión 9 del plan.
5. **next-intl y claves de texto desde el primer día**, con `country` y `locale` en tenant y centro.
6. **React Email y Resend** para correo; Web Push detrás de una interfaz tras el MVP.
7. **Lectura en voz alta con Web Speech API**; descartar Piper/GPL hasta revisión legal.
8. **Asistente RAG sobre pgvector**, con prueba de embeddings en español antes de elegir modelo.
9. **Refine** para la consola de plataforma tras el MVP, con las políticas RLS como autoridad.
10. Registrar en el historial de decisiones (CLAUDE.md sección 9) estas decisiones antes de implementar.

## Dudas por verificar

1. Actividad real (último commit, incidencias abiertas) de Basejump, Makerkit Lite, Nextbase, saas-starter, BoxyHQ, OpenMeter, Polar, Autumn, Svix, Novu y Uptime Kuma: la API de GitHub estaba bloqueada.
2. Si Stripe (o el programa de facturación elegido) cumple VeriFactu para las facturas de OpskrOn; consultar a la gestoría y a la AEAT. Confirmar que el calendario no ha cambiado desde diciembre de 2025.
3. Plan exacto de Supabase necesario para SSO SAML (la documentación se contradice) y precio de WorkOS por conexión.
4. Licencia del servidor de Autumn, versión completa de Flexprice y licencia de OpenSign.
5. Tarifa oficial de WhatsApp en Europa desde octubre de 2026 (las fuentes difieren); tarifa de SMS por operador.
6. Si hay un modelo de embeddings multilingüe (español) adecuado en Supabase o por API; gte-small es solo inglés [R].
7. Licencias de las voces de Kokoro y Piper para uso comercial, y calidad de la voz del sistema en Android económico.
8. Licencia y mantenimiento de la biblioteca Java de SIA para DC-09, y requisitos regulatorios para integrar con centrales receptoras.
9. Precios y cobertura de Seam en Europa, y de firma cualificada (Signaturit, ValidatedID).
10. Si pdfmake está vigente (pdf-lib no publica desde 2021 [V]).
11. Qué marcas de referencia se pueden inspeccionar en directo (sitios bloqueados en esta sesión).
12. Licencia de MPL-2.0 de `web-push` con abogado, si se desea modificarla (usarla como dependencia no lo requiere).
