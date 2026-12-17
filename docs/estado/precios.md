# Estado del bloque PRECIOS (17-12-2026)

Hecho: modelo de planes por trabajador activo, modalidades, instalación, complementos y listas por mercado como datos versionados; migración `20270105000100`; límites del plan Gratis en la base de datos; migración de empresas existentes; funciones de borde `cobro` (checkout, cambiar, cancelar, sincronizar, sincronizar-pendientes, portal, estado) y `cobro-webhook`; guion `scripts/stripe-catalogo.mjs`; pantallas de facturación; sitio. Decisiones D-PRE-1 a D-PRE-18.

Pruebas: node (catálogo, eventos, manejadores, guion de Stripe contra Stripe simulado, sitio), pgTAP `08_cobro_stripe` y `18_precios_planes`, `scripts/db-test-precios.sh` (migración de empresas antiguas), `scripts/facturacion-ui.mjs` (navegador, con las funciones simuladas).

Sin probar: Stripe real y un webhook firmado por Stripe real (`scripts/cobro-e2e.mjs` está adaptado pero no se ejecutó), `billing_cycle_anchor` al cambiar de intervalo, Checkout en modo pago con factura, ejecución en Deno, llamada del planificador a `/sincronizar-pendientes` (hace falta un cron con la cabecera `x-kanten-cron` y la clave anónima como Bearer, porque la función verifica el JWT).

Para activar: poner los secretos en Supabase (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, KANTEN_APP_URL, KANTEN_COBRO_CRON_SECRET), ejecutar `node scripts/stripe-catalogo.mjs` con la clave de prueba y registrar en Stripe los eventos `customer.subscription.*`, `checkout.session.completed`, `checkout.session.expired` y `checkout.session.async_payment_succeeded`.
