# Estado del bloque PRECIOS (17-12-2026)

Hecho: modelo de planes por trabajador activo, modalidades, instalación, complementos y listas por mercado como datos versionados; migración `20270105000100`; límites del plan Gratis en la base de datos; migración de empresas existentes; funciones de borde `cobro` (checkout, cambiar, cancelar, sincronizar, sincronizar-pendientes, portal, estado) y `cobro-webhook`; guion `scripts/stripe-catalogo.mjs`; pantallas de facturación; sitio. Decisiones D-PRE-1 a D-PRE-18. Segunda tanda (migración `20270106000100`, D-PRE-19 a D-PRE-29): Completo mensual (con permanencia de 12 meses entonces, a 0 desde D-119 y la migración `20270138000100`) y protecciones del plan Gratis (durmientes, identificador fiscal único, límite global, cupo del asistente, panel y alertas de plataforma, tarjeta de conversión).

Pruebas: node (catálogo, eventos, manejadores, guion de Stripe contra Stripe simulado, sitio), pgTAP `08_cobro_stripe`, `18_precios_planes`, `19_cobro_datos` y `20_gratis_protecciones`, `scripts/db-test-precios.sh` (migración de empresas antiguas), `scripts/facturacion-ui.mjs` (navegador, con las funciones simuladas).

Sin probar: Stripe real y un webhook firmado por Stripe real (`scripts/cobro-e2e.mjs` está adaptado pero no se ejecutó), `billing_cycle_anchor` al cambiar de intervalo, Checkout en modo pago con factura, ejecución en Deno, llamada del planificador a `/sincronizar-pendientes` (hace falta un cron con la cabecera `x-ops-cron` y la clave anónima como Bearer, porque la función verifica el JWT).

Para activar: poner los secretos en Supabase (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, OPS_APP_URL, OPS_COBRO_CRON_SECRET), ejecutar `node scripts/stripe-catalogo.mjs` con la clave de prueba y registrar en Stripe los eventos `customer.subscription.*`, `checkout.session.completed`, `checkout.session.expired` y `checkout.session.async_payment_succeeded`.

Sin probar de la segunda tanda: envío real de los avisos de inactividad (solo se encolan), pg_cron real, estimación de tamaño con datos reales, reactivación con un inicio de sesión real de Supabase Auth, el cupo del asistente en Deno y el panel contra la base real.

Correcciones de la tercera tanda (migración `20270107000100`, D-PRE-30): UPDATE y DELETE con WHERE para pg-safeupdate, usuario de plataforma sin empresa, formas vigentes de `billing_cycle_anchor` y de reanudar una baja, cancelación programada con `cancel_at` reflejada en la suscripción y en Facturación.

Nota sobre la moneda de Stripe Checkout: la sesión abierta en dólares se debe al Adaptive Pricing de la cuenta del propietario, que es un ajuste de la cuenta y no se ha cambiado. El código manda ya `currency: 'eur'` en la sesión de Checkout. Si, con eso, Checkout sigue mostrando dólares, hay que desactivar Adaptive Pricing en el panel de Stripe o enviar `adaptive_pricing[enabled]=false` en la sesión (cambio de código pendiente de decisión del propietario).

Sin probar de esta tanda: las dos llamadas de Stripe contra Stripe real (solo contra el Stripe simulado, que ahora rechaza las formas antiguas; que `cancel_at=''` quite una baja fijada con `cancel_at` es la convención de Stripe para vaciar un parámetro y no lo cita la documentación consultada), el servicio alojado con pg-safeupdate real (solo la vigilancia estática y la de funciones en la base), y el recorrido del usuario de plataforma sin empresa con la sesión real de Supabase.

Cuarta tanda (migración `20270108000100`, D-PRE-31): la instalación va incluida con el pago anual (guiada) y trienal (guiada y completa) como dato por modalidad; sin cobro único en Stripe. Sin probar: el Checkout real con una instalación bonificada (solo contra el Stripe simulado).
