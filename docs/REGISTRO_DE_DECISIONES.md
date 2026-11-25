# Registro de decisiones de Kanten Ops

Versión 0.1, 25 de noviembre de 2026. Este archivo recoge las decisiones del propietario y las de arquitectura, con su fecha y su estado, para cumplir la regla de `CLAUDE.md` de registrar cada decisión nueva antes de implementarla. Cada entrada dice quién decidió, qué se decidió y qué queda pendiente de un especialista. Las marcas son [V] confirmado por el propietario en la conversación, [R] recomendación de Kanten pendiente de revisión, [NV] propuesta sin verificar.

## Decisiones confirmadas por el propietario

**D-001. Política de IA que no evalúa personas** (24-11-2026) [V]. Kanten no vende IA: la usa como motor interno de sus productos y servicios. Ninguna decisión automatizada recae sobre trabajadores y ninguna salida de IA altera la evidencia. Fuente: `docs/NOTA_DISENO_CAPA_IA.md`. Recogida en `CLAUDE.md`, sección 11.

**D-002. Voz: dictado de notas como peldaño V1 en E2** (24-11-2026) [V]. Con confirmación de la persona, borrado del audio tras transcribir y servidor propio en la UE. No se identifica a nadie por la voz ni se infieren estados. Las órdenes de voz abiertas quedan para más adelante. Recogida en `CLAUDE.md`, sección 11.

**D-003. Recogida de datos del piloto con consentimiento** (24-11-2026) [V]. Con retención definida y cláusula de uso para mejora revisada por un abogado antes del primer piloto. Sin entrenar con datos de clientes en el arranque.

**D-004. Aprobación del plan de la fase 1** (25-11-2026) [V]. El propietario aprobó el plan (aprobación número 1 de la sección 11 de `docs/PLAN_FASE_1.md`). Las demás aprobaciones se piden una por una, cada una en su momento, y ninguna se da por concedida por esta. Quedan por confirmar expresamente los nueve recortes de alcance de la sección 2.3, que el plan numera como aprobación 8.

**D-005. Repositorio y organización de GitHub** (24-11-2026) [V]. El propietario delegó la elección en Kanten y se prefiere la organización `kanten-ops` frente a la cuenta personal, porque la titular debe ser la empresa y permite dar acceso a terceros sin compartir la cuenta personal. Pendiente: abrir una sesión con `kanten-ops/kanten-ops` como fuente, porque la sesión actual está atada a `Universostudio/Kanten-Ops` y no admite dos repositorios con el mismo nombre.

**D-006. Dominio kantenops.com** (25-11-2026) [V, dato del propietario]. El propietario lo registró en Bluehost por dos años y su DNS apunta a Vercel. La sesión no pudo consultar el sitio, y el proyecto de Kanten no figura entre los diecinueve proyectos de Vercel que ve esta sesión. Pendiente: comprobar en el panel de Vercel si el dominio está asignado a un proyecto, para que no quede apuntando a un destino sin dueño, y confirmar con el agente de propiedad industrial que el nombre Kanten es utilizable.

## Decisiones delegadas con recomendación pendiente de especialista

**D-007. Modelo de propiedad del hardware** (24-11-2026) [R]. Decidido por delegación, con preferencia por un modelo mixto: placas, soportes y tarjetas se venden, terminales y PDAs se ofrecen en alquiler con contrato de custodia, y el piloto va en préstamo con acta. Se empieza revendiendo hardware certificado y se pasa a marca propia por etapas, con revisión de un abogado. Kanten custodia las claves y las revoca por defecto al salir el cliente. Fuente: `docs/descubrimiento/K_modelos_de_propiedad.md`.

## Decisiones de arquitectura propuestas, aún sin aprobar

Las siguientes decisiones están en la sección 7 del plan de la fase 1 y se aprueban antes de la subetapa 1.2, según la aprobación 9: cadena doble del libro, ECDSA en lugar de HMAC en el navegador, no usar WatermelonDB, esquema `ledger` y contadores de placa con excepción registrada [NV].

**D-008. Panel de control: combinación de piezas** [NV]. El estudio de plantillas recomienda una carcasa con shadcn/ui, Recharts y TanStack, un catálogo propio de widgets con la disposición guardada como dato versionado en tres niveles, y dnd-kit para móvil y teclado. Pendiente de decisión del propietario: ranuras fijas o rejilla libre. Fuente: `docs/descubrimiento/N_plantillas_de_paneles.md` y `docs/diseno_paneles/PANELES_POR_LINEA.md`.

## Permisos de red concedidos a la sesión (24 y 25-11-2026)

Se ampliaron, por petición aprobada del propietario, los servidores de bancos de datos abiertos, Wikipedia y Wikimedia, la enciclopedia de la OIT y el INSST, fuentes de seguridad laboral de Estados Unidos, Colombia y Chile, Mapfre e ICONTEC, plantillas de Vercel y shadcn, pliegos de contratación, ESCO y fabricantes de terminales. La lista exacta está en la configuración del entorno.
