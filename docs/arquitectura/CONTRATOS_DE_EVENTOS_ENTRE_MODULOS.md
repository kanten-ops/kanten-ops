# Contratos de eventos entre módulos (D-117)

Fecha: 20-12-2026. Origen: el propietario aportó un diseño de contratos de eventos de dominio (cabecera común, cuatro tipos de evento, validación con Zod y con JSON Schema, tabla de deduplicación idempotente con RLS y una función de ingesta transaccional). Este documento lo revisa contra las reglas del repositorio (CLAUDE.md, secciones 4, 5 y 8) y fija qué se adopta tal cual y qué se cambia, con su razón. Es el paso B de `EMPAQUETADO_MODULAR_Y_ENTITLEMENTS.md`: empieza cuando termine el paso A (resolución de módulos), porque el derecho de uso que viaja con cada evento sale de esa resolución.

## 1. Qué se adopta tal cual

La cabecera común (identificador, versión del esquema, clave de idempotencia, cliente, sede, reloj monotónico del cliente, hora del servidor, actor y copia del derecho de uso); los tipos `nfc.verification.recorded`, `ops.task.consumables_requested` y `ops.billable_line.proposed` (`billing.invoice.issued` se retira por D-118) con `additionalProperties: false`; la unicidad por cliente y clave de idempotencia con inserción atómica `on conflict do nothing`; la comparación del hash del contenido en los reintentos con tres resultados (`inserted`, `duplicate_idempotent`, `conflict_payload_mismatch`); y el estado de consumo (`received`, `processed`, `skipped_entitlement`, `failed`).

## 2. Qué se cambia y por qué

| Pieza del diseño | Cambio | Razón |
|---|---|---|
| El cliente envía `tenant_id`, `actor`, `received_at_server`, `entitlement_snapshot` y `payload_sha256` | El servidor los rellena: cliente desde el claim firmado `ops_tenant_id` con la función única (`app.claims()`), actor desde la sesión, hora desde el reloj del servidor, derecho de uso desde `app.resolver_modulo` y hash sobre el contenido canónico. El esquema de entrada no los incluye y el almacenado sí. | CLAUDE.md sección 4: ningún cliente aporta su propio `tenant_id` como dato de confianza. Un `offer_mode` o un actor enviados por el cliente se podrían falsificar. |
| `auth.jwt() ->> 'tenant_id'` | `ops_tenant_id` mediante la función única del repositorio | Es el claim real de OpskrOn. |
| Función `security invoker` con permiso a `authenticated` y política `for all` | Tabla en un esquema propio (`bus`), sin permisos directos para ningún rol de cliente. Solo inserta una función `security definer` con `search_path` fijo. Lectura por RLS de su cliente. Un disparador rechaza cambiar las columnas de identidad y borrar. | Con `for all` un cliente podría editar su propio estado y su hash. Es el patrón de solo inserción del libro. |
| `ingest_domain_event` llamable por el cliente | Solo la llaman funciones del servidor y de borde. Los clientes usan la API de cada módulo, que valida y emite el evento. | Un cliente que pudiera declarar `nfc.verification.recorded` con solo un UID daría por verificada una etiqueta clonada: la verificación real es la firma y el contador que comprueba el servidor. El evento se emite desde esa comprobación. |
| Identificadores `text` (`item_id`, `location_id`, `point_id`) | `uuid` | Coherencia con el resto del esquema. |
| Conflicto de contenido | Se devuelve 409 y se registra con `ledger.registrar_auditoria` | La clave repetida con otro contenido es un fallo de la cola o una manipulación. |
| Zod, JSON Schema y SQL como tres definiciones | **Una fuente**: el JSON Schema. Se valida con Ajv, que ya es dependencia (MIT, v8). No se añade Zod. Una prueba de conformidad pasa los mismos ejemplos por el esquema y por la comprobación de SQL. | Evitar tres copias que se desalinean. Reutilizar lo que ya está. |
| `billing.invoice.issued` | **Retirado** (D-118: OpskrOn no emite facturas). Si algún día un consumo debe salir de una factura de la gestoría, se define `billing.external_invoice.registered`, que solo registra la referencia de una factura emitida fuera. | El propietario decidió no emitir facturas. |
| Degradación por derecho de uso | El consumidor consulta `app.resolver_modulo`; módulo apagado deja `skipped_entitlement` y el evento de origen no falla | Directiva D-116. |

## 3. Pruebas exigidas (D-116, verificación real)

Reintento idempotente y conflicto de contenido; concurrencia con dos transacciones y la misma clave; aislamiento entre dos clientes; que un rol de cliente no pueda llamar a la función ni escribir la tabla; que el derecho de uso salga del servidor; que el apagado de emergencia deje `skipped_entitlement`; que no se pueda actualizar la identidad ni borrar un evento; conformidad entre el JSON Schema y la comprobación de SQL; y reintento tras caída de la cola.

## 4. Pendiente de decidir

Cuánto tiempo se conservan las claves de idempotencia. Debe cubrir la ventana máxima de reintentos sin red, y no más. Propuesta: 90 días, a confirmar con el abogado por el tratamiento de datos personales en los contenidos.
