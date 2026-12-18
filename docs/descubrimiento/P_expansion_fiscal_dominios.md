# Nota de descubrimiento: expansión regional, dominios y cobro internacional

Fecha: 18-12-2026. Fuente: investigación entregada por el propietario (texto de otra IA, con 11 referencias de blogs de proveedores). Marcas: V leído en este repositorio, R fuente secundaria, NV sin verificar.

## Lo que la investigación acierta

* Un único dominio con subcarpetas por idioma y etiquetas hreflang concentra la autoridad de búsqueda mejor que varios dominios por país. El sitio ya funciona así (`/es/`), y la aplicación vive en un subdominio (`app.`). No conviene comprar `.es`, `.mx` ni `.co` para replicar la plataforma [R].
* El dominio no decide el régimen fiscal: lo deciden la sede de la sociedad y el lugar del cliente [R].
* Un Merchant of Record (Paddle, Lemon Squeezy y similares) cobra y declara los impuestos en nombre del vendedor a cambio de una comisión más alta [R].

## Lo que no encaja con OpskrOn tal como está

1. **La sede no es europea.** La investigación parte de una sociedad en Europa. La razón social del sitio es Kanten Ops Colombia SAS [V, `sitio/src/datos/entidad.json`], mientras que el mercado de precios es España y Europa, en euros [V, `precios.json`]. Cambia el IVA de los servicios a empresas de la UE, la retención y la exportación de servicios en Colombia. Es una pregunta para un contador con estos hechos, no una conclusión de este documento.
2. **El cliente es una empresa.** El valor principal del Merchant of Record está en las ventas a consumidores. En servicios a empresas de la UE suele aplicarse la inversión del sujeto pasivo, con validación del número de IVA del cliente [R, NV en el caso colombiano].
3. **El ticket es pequeño.** Una cuota mínima de 15 € al mes con una comisión del 5 % más 0,50 USD por operación, cifras que cita la investigación y que no verifiqué en la fuente [NV], deja un coste efectivo cercano al 8 % por factura. Con el cobro directo de Stripe, alrededor del 2,9 % más una cuota fija [NV], el margen es mayor, pero el impuesto y las facturas son responsabilidad de la sociedad.
4. **Las fuentes tienen interés.** Casi todas las referencias son blogs de empresas que venden Merchant of Record o servicios de impuestos. El propio texto reconoce que no verificó casos concretos (PayU, TeamViewer). No tomo sus umbrales (por ejemplo los 100.000 USD anuales) como regla.
5. **Precios por país.** Los precios regionales por paridad de poder adquisitivo y los países de alcance (D-051: todos los países entran por paquetes de datos [V]) son decisiones distintas. Hoy los precios solo están en euros y sin IVA, y el cobro es con Stripe directo [V, `docs/ESTADO_Y_PENDIENTES.md`].

## Decisión provisional del equipo (D-019)

Mantener Stripe directo, precios en euros sin IVA y un solo dominio (`opskron.com`) con `/es/` y la aplicación en `app.`, durante el piloto. Antes de cobrar a clientes reales: consulta a un contador sobre la sede, el IVA de servicios a empresas de la UE y la facturación (incluida la obligación española de facturación verificable si aplica), con los hechos de cómo cobra la aplicación. Reevaluar un Merchant of Record solo si se vende a consumidores o a microempresas fuera de la UE.

## No verificado

Las comisiones de Paddle y Stripe citadas, la existencia y condiciones de «Stripe Managed Payments», cualquier umbral fiscal por país y el tratamiento tributario concreto de una sociedad colombiana que factura a empresas de la UE.
