# Empaquetado modular y resolución de módulos (D-116)

Fecha: 20-12-2026. Origen: directiva de ingeniería y empaquetado del propietario (sin mutilación funcional, capacidad construida separada de capacidad expuesta, tres formas de entrega, oferta declarativa, descentralización y verificación real) y su diseño de referencia de tablas de módulos, planes, excepciones y banderas. Este documento la contrasta con lo que ya existe en el repositorio (leído en las migraciones y en el proyecto de ensayo el 20-12-2026) para no duplicar ni inventar.

## 1. Lo que ya existe (H, leído)

| Pieza de la directiva | Qué hay hoy | Dónde |
|---|---|---|
| Catálogo de módulos que nunca se borra | `core.modulo_catalogo`: 21 módulos funcionales y 1 de política, con precio mensual cuando es complemento | migración 20261216000100 |
| Qué módulos tiene cada cliente | `core.modulo_tenant (tenant_id, modulo, activo)`; 46 filas activas en el ensayo | misma migración |
| Puerta única en servidor | `app.modulo_activo_en(tenant, modulo)`, que usan las funciones del servidor | misma migración |
| Planes y qué módulos incluyen | `cobro.plan` con límites (`max_trabajadores`, `max_centros`, `fotos_dias`, `busqueda_externa`), `cobro.plan_modulo` con modo, `cobro.modalidad_plan`, `cobro.complemento_modulo` | migraciones de cobro y de precios |
| Suscripción del cliente | `cobro.suscripcion` con plan, modalidad, complementos y `modulos_aplicados` | migración 20261219000100 y siguientes |
| Descentralización | clientes, sedes, roles, delegación y nivel de grupo | migraciones del núcleo y 20270113000100 |
| Idempotencia y no repudio | libro con `event_id` único, cadena SHA-256 y correcciones como eventos | libro inmutable |
| Periodo de gracia con reloj del servidor | `gracia.estado_efectivo` | migración 20270126000100 |

Es decir, "mismo motor, distinta llave" ya existe en lo esencial.

## 2. Lo que falta (H, comprobado con búsqueda en el repositorio)

1. **Banderas técnicas por entorno con apagado de emergencia**, desacopladas del precio. No existe ninguna.
2. **Excepciones por cliente con motivo y caducidad** (pilotos de 30 días, pruebas). `core.modulo_tenant` no guarda origen, motivo ni vencimiento, y la sincronización de planes podría pisarlas.
3. **Modo de oferta por cliente** (demo, piloto, real).
4. **Resolución con razón**. La puerta devuelve solo verdadero o falso: no distingue plan, emergencia, entorno, dependencia ni cuota.
5. **Dependencias entre módulos** declaradas (`requiere`).
6. **Contratos de eventos entre módulos** con cabecera común y copia del derecho de uso (`entitlement_snapshot`).
7. **Módulos de almacenes y de facturación**.
8. **Pruebas de las tres formas de entrega** y de conmutación de banderas.

## 3. Orden de trabajo

| Paso | Qué | Estado |
|---|---|---|
| A | Capa de resolución: puntos 1 a 5 y 8 (migración, funciones de plataforma, lectura para el cliente y pruebas) | Construida y probada en local (D-120, migración `20270137000100`, pruebas `34_resolucion_de_modulos`); sin aplicar al ensayo |
| B | Contratos de eventos entre módulos y copia del derecho de uso (punto 6) | Siguiente, tras A |
| C | Módulo de productos y almacenes (stock por ubicación, lotes, mermas, movimientos idempotentes) | Autorizado por la directiva; empieza tras A y B, con nota de descubrimiento previa |
| D | Gestoría básica sin emisión de facturas (D-118): conceptos facturables, borradores, albaranes internos, exportación y registro de referencias de facturas externas | Autorizado; empieza tras A, B y C |

## 4. Dos puntos que chocaban con decisiones o normas vigentes

**Facturación (resuelto, D-118).** El propietario decidió que OpskrOn no emite facturas. La gestoría básica queda como borradores y exportación a un programa de facturación conforme. Así OpskrOn no es productor de un sistema informático de facturación.

**Permanencias.** La directiva pide no forzar permanencias artificiales. El sitio mostraba 6 y 12 meses, que podían chocar con el Reglamento de Datos desde el 12-1-2027 (pendiente 87). D-119 las pone a cero: las permanencias viven como configuración declarativa (`cobro.modalidad_plan.permanencia_meses`) y la migración `20270138000100` las deja en 0 sin tocar el código, que conserva el mecanismo como capacidad apagada. Los prepagos anual y trienal se conservan como forma de pago con descuento.

## 5. Verificación real exigida por la directiva

Una capacidad no se da por garantizable solo con pruebas unitarias. Para cada módulo se exige además: prueba de integración con la conmutación de banderas, colas y reintentos, restauración de copias y validación en hardware o entorno real cuando aplique. Hoy faltan la restauración de copias, el hardware real y la carga (ver pendientes 51, 64, 66 y 111).
