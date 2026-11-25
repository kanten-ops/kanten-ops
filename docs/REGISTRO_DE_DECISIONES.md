# Registro de decisiones de Kanten Ops

Versión 0.1, 25 de noviembre de 2026. Este archivo recoge las decisiones del propietario y las de arquitectura, con su fecha y su estado, para cumplir la regla de `CLAUDE.md` de registrar cada decisión nueva antes de implementarla. Cada entrada dice quién decidió, qué se decidió y qué queda pendiente de un especialista. Las marcas son [V] confirmado por el propietario en la conversación, [R] recomendación de Kanten pendiente de revisión, [NV] propuesta sin verificar.

## Decisiones confirmadas por el propietario

**D-001. Política de IA que no evalúa personas** (24-11-2026) [V]. Kanten no vende IA: la usa como motor interno de sus productos y servicios. Ninguna decisión automatizada recae sobre trabajadores y ninguna salida de IA altera la evidencia. Fuente: `docs/NOTA_DISENO_CAPA_IA.md`. Recogida en `CLAUDE.md`, sección 11.

**D-002. Voz: dictado de notas como peldaño V1 en E2** (24-11-2026) [V]. Con confirmación de la persona, borrado del audio tras transcribir y servidor propio en la UE. No se identifica a nadie por la voz ni se infieren estados. Las órdenes de voz abiertas quedan para más adelante. Recogida en `CLAUDE.md`, sección 11.

**D-003. Recogida de datos del piloto con consentimiento** (24-11-2026) [V]. Con retención definida y cláusula de uso para mejora revisada por un abogado antes del primer piloto. Sin entrenar con datos de clientes en el arranque.

**D-004. Aprobación del plan de la fase 1** (25-11-2026) [V]. El propietario aprobó el plan (aprobación número 1 de la sección 11 de `docs/PLAN_FASE_1.md`). Las demás aprobaciones se piden una por una, cada una en su momento, y ninguna se da por concedida por esta. Quedan por confirmar expresamente los nueve recortes de alcance de la sección 2.3, que el plan numera como aprobación 8.

**D-005. Repositorio y organización de GitHub** (24-11-2026) [V]. El propietario delegó la elección en Kanten y se prefiere la organización `kanten-ops` frente a la cuenta personal, porque la titular debe ser la empresa y permite dar acceso a terceros sin compartir la cuenta personal. Pendiente: abrir una sesión con `kanten-ops/kanten-ops` como fuente, porque la sesión actual está atada a `Universostudio/Kanten-Ops` y no admite dos repositorios con el mismo nombre.

**D-006. Dominio kantenops.com** (25-11-2026) [V, dato del propietario]. El propietario lo registró en Bluehost por dos años y su DNS apunta a Vercel. La sesión no pudo consultar el sitio, y el proyecto de Kanten no figura entre los diecinueve proyectos de Vercel que ve esta sesión. Pendiente: comprobar en el panel de Vercel si el dominio está asignado a un proyecto, para que no quede apuntando a un destino sin dueño, y confirmar con el agente de propiedad industrial que el nombre Kanten es utilizable.

**D-009. Los nueve recortes de alcance de la fase 1** (25-11-2026) [V]. El propietario confirmó expresamente los nueve recortes de la sección 2.3 de `docs/PLAN_FASE_1.md`, que el plan numera como aprobación 8. Entre ellos no se construye la puntuación numérica de confianza, la geocerca se dibuja como círculo y se aplazan 17 de las 122 pruebas. Confirmó también la adición del recorte 7: el QR fijo (modelo A, nivel G1) entra como segunda implementación de la interfaz común de métodos de presencia, porque estratégicamente permite ofrecer al cliente el método que prefiera y variarlo según su caso. Efecto: la prueba L1-S-10 entra como prueba documentada de riesgo abierto.

**D-010. Repositorio de la sesión de trabajo** (25-11-2026) [V]. El propietario confirmó que esta sesión trabaja sobre `kanten-ops/kanten-ops`, con lo que queda resuelta la parte pendiente de D-005. Ese mismo día `main` avanzó sin push forzado hasta el commit `307cdc5`, que contenía la carpeta `docs` completa en la rama `claude/brave-davinci-9xujpz`. Queda pendiente la aprobación 2 del plan, que cubre crear y comprobar la organización y conceder accesos, y no se da por concedida por esta.

**D-011. Alojamiento de la PWA en la UE** (25-11-2026) [V]. El propietario aprobó alojar la PWA en Vercel con la parte de servidor en una región de la UE, y es una parte de la aprobación 14 del plan. Las demás herramientas con coste de esa aprobación siguen pendientes. No hay condiciones previas acordadas con ningún tercero: las fija Kanten y, si más adelante hiciera falta, se negocian entonces. Que Vercel permita fijar la región de las funciones es [NV] hasta leerlo en su documentación. Estado del dominio al 25-11-2026 [V, leído en Vercel]: `kantenops.com` conserva los servidores de nombres de Bluehost, apunta a un servidor de Bluehost, Vercel lo marca como mal configurado y no está asociado a ningún proyecto. Pendiente del propietario: añadir en Bluehost el registro A `76.76.21.21` y el CNAME de `www` hacia `cname.vercel-dns.com`, y decidir si Kanten tendrá un equipo propio en Vercel, porque el único equipo visible es `VisualizaStudio`.

## Decisiones delegadas con recomendación pendiente de especialista

**D-007. Modelo de propiedad del hardware** (24-11-2026) [R]. Decidido por delegación, con preferencia por un modelo mixto: placas, soportes y tarjetas se venden, terminales y PDAs se ofrecen en alquiler con contrato de custodia, y el piloto va en préstamo con acta. Se empieza revendiendo hardware certificado y se pasa a marca propia por etapas, con revisión de un abogado. Kanten custodia las claves y las revoca por defecto al salir el cliente. Fuente: `docs/descubrimiento/K_modelos_de_propiedad.md`.

## Decisiones de arquitectura propuestas, aún sin aprobar

Las siguientes decisiones están en la sección 7 del plan de la fase 1 y se aprueban antes de la subetapa 1.2, según la aprobación 9: cadena doble del libro, ECDSA en lugar de HMAC en el navegador, no usar WatermelonDB, esquema `ledger` y contadores de placa con excepción registrada [NV].

**D-008. Panel de control: combinación de piezas** [NV]. El estudio de plantillas recomienda una carcasa con shadcn/ui, Recharts y TanStack, un catálogo propio de widgets con la disposición guardada como dato versionado en tres niveles, y dnd-kit para móvil y teclado. Pendiente de decisión del propietario: ranuras fijas o rejilla libre. Fuente: `docs/descubrimiento/N_plantillas_de_paneles.md` y `docs/diseno_paneles/PANELES_POR_LINEA.md`.

## Permisos de red concedidos a la sesión (24 y 25-11-2026)

Se ampliaron, por petición aprobada del propietario, los servidores de bancos de datos abiertos, Wikipedia y Wikimedia, la enciclopedia de la OIT y el INSST, fuentes de seguridad laboral de Estados Unidos, Colombia y Chile, Mapfre e ICONTEC, plantillas de Vercel y shadcn, pliegos de contratación, ESCO y fabricantes de terminales. La lista exacta está en la configuración del entorno.
