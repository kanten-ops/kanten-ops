# Descubrimiento: contratación y cobro con Stripe en modo de prueba

Fecha: 17-12-2026. Cumple la regla «Descubrimiento antes de construir» (`CLAUDE.md`, sección 9) para la migración `supabase/migrations/20261219000100_cobro_stripe.sql`, las funciones de borde `cobro` y `cobro-webhook`, el guion `scripts/stripe-catalogo.mjs` y las pantallas de `src/app/facturacion/`. Marcas: **V** leído o ejecutado en esta sesión, **R** tomado de un documento del repositorio, **NV** sin verificar.

## 1. Qué se pidió y qué ya existía

El propietario quiere que una empresa pueda contratar un plan con sus módulos y quede activada, con Stripe en modo de prueba, para una demostración en tres días. El repositorio ya tenía lo necesario por el lado de los módulos: el catálogo `core.modulo_catalogo`, la fórmula `app.modulo_activo` y las funciones `plataforma.activar_modulo` y `plataforma.desactivar_modulo` **[V, migración 20261216000100]**. La nota `modulos_y_alta_de_clientes.md` ya decía que, cuando llegara el cobro, «su webhook llamará a las mismas funciones de módulo o escribirá la misma tabla», y `E_plataforma_servicios_futuros.md` proponía que Stripe alimentara una tabla propia de módulos por webhook **[R]**. Esta incorporación cumple esa decisión. El modelo de precios sale del sitio: base de 9 € por centro y mes, módulos por centro y mes y una facturación mínima de ejemplo de 49 € **[V, `sitio/src/datos/precios.json`]**.

## 2. Software abierto y comercial considerado

| Opción | Licencia | Decisión | Razón |
|---|---|---|---|
| API REST de Stripe con `fetch` | Servicio comercial, API documentada **[V, documentación consultada hoy con Context7]** | **Adoptar** | Cuatro llamadas bastan: precios por clave de búsqueda, clientes, sesiones de Checkout y sesiones del portal. Una función de borde de Supabase no necesita un SDK |
| `stripe-node` (SDK oficial) | MIT **[R]**, la licencia no se releyó hoy en su archivo | **No se incorpora** | Añadiría una dependencia a Deno y a Node para hacer las mismas cuatro llamadas. La verificación de firma, que es lo único delicado, se escribió con WebCrypto siguiendo el esquema documentado (`t=`, `v1=`, HMAC-SHA256 de `t.cuerpo`) y se probó con vectores calculados aparte |
| Stripe Billing con Entitlements | Servicio comercial **[R]** | **Vigilar** | Resuelve «qué derechos tiene este cliente» dentro de Stripe, pero el catálogo de módulos de Kanten ya vive en la base de datos y decide en una transacción. Se mantiene la tabla propia, alimentada por el webhook |
| OpenMeter, Autumn | Apache-2.0 el primero; el segundo, sin leer **[R, NV]** | **Vigilar** | Miden uso. El cobro de ahora es por centro y módulo, sin medición |
| Ejemplos de Stripe y de Supabase para webhooks | No se leyeron sus licencias hoy **[NV]** | **Estudiados solo como referencia de forma, no copiados** | El código de este incremento es propio. Si más adelante se copia algo, hay que leer su LICENSE primero |

No se incorporó ningún código AGPL, GPL ni BSL, y no se añadió ninguna dependencia al proyecto.

## 3. Decisiones de diseño

El cliente de Kanten que corresponde a un evento se resuelve por el identificador de cliente de Stripe, que la base guarda cuando se abre el Checkout. Los metadatos del evento, donde viaja un `tenant_id`, se ignoran a propósito: lo que se pone en un metadato lo escribe quien crea la sesión, y la base no debe fiarse de él para saber a quién activar. El estado de la suscripción sale del objeto de suscripción del evento, con los centros y los módulos leídos de las líneas por la clave de búsqueda de su precio.

El pedido se calcula con una sola fórmula, `calcularPedido` en `supabase/functions/_shared/cobro/catalogo.ts`, que comparten el servidor, el guion de Stripe y la pantalla. El navegador envía plan, centros y módulos, nunca importes: el servidor resuelve los precios por clave de búsqueda en Stripe. Stripe no tiene facturación mínima por suscripción, así que cuando el total queda por debajo de 49 € se añade una línea con un precio de un céntimo y tantas unidades como céntimos faltan.

Los módulos quedan encendidos con las suscripciones `active`, `trialing` y `past_due`, este último como periodo de gracia mientras Stripe reintenta el cobro. Con `canceled`, `unpaid`, `incomplete_expired` y `paused` se apagan, y solo los que encendió el cobro: la tabla `cobro.suscripcion` guarda en `modulos_aplicados` lo que el cobro tiene encendido, de modo que un módulo dado por contrato por la plataforma no se apaga nunca desde Stripe.

Cada evento se registra en `cobro.evento_webhook` con su identificador como clave primaria, dentro de la misma transacción que sus efectos. Repetirlo no cambia nada y, si la aplicación falla, la fila se deshace y Stripe reintenta. Un evento más viejo que el último aplicado a la misma suscripción se descarta. Un evento con `livemode` distinto de `false` se rechaza en la función de borde y otra vez en la base.

`plataforma.fijar_modulo` exige un superadministrador con segundo factor y el webhook no tiene usuario. Por eso `cobro.fijar_modulo_por_cobro` repite su contrato (catálogo, bloqueo del cliente, auditoría con antes y después) con otro actor: el sistema de cobro, con el identificador del evento de Stripe como referencia. Queda pendiente unificarlas extrayendo una parte interna sin actor de `plataforma.fijar_modulo`; esa migración la corrige otro agente y no se tocó.

## 4. Catálogo creado en Stripe (modo de prueba)

Cuenta de prueba de España, moneda EUR. Se ejecutó `node scripts/stripe-catalogo.mjs` el 17-12-2026 **[V]**: creó ocho productos con identificador fijo, ocho precios con clave de búsqueda y una configuración del portal de cliente. Una segunda ejecución no cambió nada (idempotencia **[V]**). Todas las respuestas traían `livemode: false`. Los identificadores completos están en `docs/cobro/stripe_catalogo_creado.json`.

| Producto | Precio | Clave de búsqueda | Importe al mes | Origen del importe |
|---|---|---|---|---|
| `kanten_base_centro` | `price_1UnTNuL1rdC8mdBJBmeLBQZg` | `kanten_base_centro_mensual` | 9,00 € | sitio |
| `kanten_mod_cuadrantes` | `price_1UnTNuL1rdC8mdBJDWunZTbB` | `kanten_mod_cuadrantes_centro_mensual` | 5,00 € | sitio («L4 Turnos y cuadrantes») |
| `kanten_mod_ofertas_turno` | `price_1UnTNvL1rdC8mdBJRQDbXh9m` | `kanten_mod_ofertas_turno_centro_mensual` | 2,00 € | **provisional** |
| `kanten_mod_ausencias` | `price_1UnTNwL1rdC8mdBJexczX3Zx` | `kanten_mod_ausencias_centro_mensual` | 3,00 € | **provisional** |
| `kanten_mod_pases_temporales` | `price_1UnTNxL1rdC8mdBJpm0KVi0R` | `kanten_mod_pases_temporales_centro_mensual` | 3,00 € | **provisional** |
| `kanten_mod_placas_nfc` | `price_1UnTNxL1rdC8mdBJaM2oJCmM` | `kanten_mod_placas_nfc_centro_mensual` | 4,00 € | **provisional** |
| `kanten_mod_dispositivo_registrado_obligatorio` | `price_1UnTNyL1rdC8mdBJM4zhdb3H` | `kanten_mod_dispositivo_registrado_obligatorio_centro_mensual` | 6,00 € | sitio, por equivalencia asumida con «Nivel de garantía reforzado» **[NV la equivalencia]** |
| `kanten_ajuste_minimo` | `price_1UnTNzL1rdC8mdBJDHolqt5y` | `kanten_ajuste_minimo_centimo` | 0,01 € por unidad | sitio (mínimo de 49 €) |

Configuración del portal de cliente: `bpc_1UnTNzL1rdC8mdBJfJaFSHvx`, con facturas, método de pago, datos del cliente y cancelación al final del periodo; sin cambio de plan, porque los centros y los módulos los cambia Kanten.

Los importes marcados como provisionales los inventó este incremento para poder probar el cobro: el sitio no pone cifra a esos módulos porque su lista comercial (L2 a L5 y «reforzado») no coincide con el catálogo técnico de la base de datos. Están en un único archivo, `supabase/functions/_shared/cobro/catalogo.ts`. Para cambiar uno basta editarlo y volver a ejecutar el guion: crea un precio nuevo que se queda con la clave de búsqueda y archiva el anterior.

## 5. Cómo se pone en marcha en un Supabase real

Nada de esto se ha hecho; el propietario decide cuándo. Primero, aplicar la migración `20261219000100_cobro_stripe.sql`. Segundo, dar contraseña de acceso al rol `kanten_cobro` en el entorno, nunca en una migración, y guardar su cadena de conexión como secreto `KANTEN_COBRO_DB_URL`. Tercero, guardar en los secretos de las funciones `STRIPE_SECRET_KEY` (clave de prueba), `STRIPE_WEBHOOK_SECRET` (el `whsec_...` del endpoint) y `KANTEN_APP_URL` (origen público de la aplicación, sin barra final). Cuarto, desplegar `cobro` y `cobro-webhook` (el segundo sin verificación de JWT, ya declarado en `supabase/config.toml`) y dar de alta en Stripe un endpoint de webhook apuntando a la segunda con los eventos `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `checkout.session.completed` y `checkout.session.expired`. Sin los secretos de Stripe, ambas funciones contestan 503 con «Cobro sin configurar».

## 6. Lo que queda fuera

Cambiar centros o módulos de una suscripción ya contratada no está hecho: con suscripción vigente el Checkout contesta 409 y se dirige al portal, que solo gestiona facturas, método de pago y cancelación. Tampoco hay impuestos automáticos ni facturación a clientes fuera de España, ni pasarela en producción: una clave de producción se rechaza adrede.
