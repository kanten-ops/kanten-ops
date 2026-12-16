# Estado y pendientes de Kanten Ops

Versión 0.1, 9 de diciembre de 2026. Este documento resume en un solo lugar qué está hecho, qué está decidido, qué espera al propietario y qué espera a un especialista, a partir de lo que consta en el repositorio. No propone construir nada ni sustituye a los planes que resume. Las últimas decisiones registradas son del 25 de noviembre de 2026, de modo que cualquier cosa ocurrida fuera del repositorio desde esa fecha, como una compra o una respuesta de un tercero, no figura aquí y debe confirmarla el propietario. Marcas: [V] leído en un documento del repositorio, [R] fuente secundaria citada por ese documento, [NV] sin verificar. Lo que este resumen calcula por su cuenta lleva la marca [NV].

## 1. Dónde estamos en una página

El repositorio `kanten-ops/kanten-ops` contiene solo documentación y el archivo `CLAUDE.md`: no hay código de aplicación, ni migraciones, ni integración continua, ni proyecto de producción [V, listado del repositorio]. Eso es coherente con la regla de la sección 9 de `CLAUDE.md`, que prohíbe escribir código sin aprobación expresa de la fase correspondiente. El trabajo hecho hasta ahora es de descubrimiento, diseño y planificación, y ha producido cuatro bloques: el estudio de mercado y de sector, el diseño de producto por líneas, la nota de la capa de IA y el plan de la fase 1 con su dossier para abogados.

El propietario aprobó el plan de la fase 1 (D-004) y confirmó sus nueve recortes de alcance (D-010). Aprobó también el alojamiento en Vercel con funciones en la UE (D-012) y el plan Team de GitHub (D-013), y fijó el proyecto gratuito de Supabase llamado Rhema como banco de pruebas con datos sintéticos (D-009). La subetapa 1.0 tiene un borrador de plan (`docs/PLAN_SUBETAPA_1_0.md`) que espera la orden de empezar. Nada se ha construido todavía, y ninguna de las compras aprobadas consta como ejecutada.

## 2. Qué está decidido

| Decisión | Resumen | Fuente |
|---|---|---|
| D-001 a D-003 | IA que no evalúa personas, dictado de voz como peldaño V1 en E2, recogida de datos del piloto con consentimiento y sin entrenar con datos de clientes | `REGISTRO_DE_DECISIONES.md`, `CLAUDE.md` sección 11 |
| D-004 y D-010 | Plan de la fase 1 aprobado, con los nueve recortes y el QR fijo como segunda implementación de la interfaz de presencia | `PLAN_FASE_1.md` secciones 2.3 y 11 |
| D-005 y D-011 | Repositorio en la organización `kanten-ops`, y la sesión trabaja sobre `kanten-ops/kanten-ops` | `REGISTRO_DE_DECISIONES.md` |
| D-006 | Dominio `kantenops.com` registrado en Bluehost, sin asociar todavía a ningún proyecto de Vercel | `REGISTRO_DE_DECISIONES.md` |
| D-007 | Modelo mixto de propiedad del hardware, como preferencia delegada [R] | `descubrimiento/K_modelos_de_propiedad.md` |
| D-009 | Supabase Rhema como banco de desarrollo, solo con datos sintéticos y migraciones versionadas | `REGISTRO_DE_DECISIONES.md` |
| D-012 | PWA en Vercel Pro, región de funciones en la UE, tope de gasto de 20 USD sobre el crédito incluido, equipo `VisualizaStudio` | `REGISTRO_DE_DECISIONES.md` |
| D-013 | Plan Team de GitHub con un puesto, necesario para proteger `main` en un repositorio privado | `REGISTRO_DE_DECISIONES.md` |

## 3. Lo que espera al propietario

Estas son las acciones que solo el propietario puede hacer o autorizar, ordenadas por lo que desbloquean.

1. **Comprar el plan Team de GitHub** como dueño de la organización. Sin él no se puede proteger `main`, y el plan de la fase 1 exige ramas protegidas y revisión obligatoria. Al comprarlo, se comprueba en lectura que la protección ya está disponible.
2. **Elegir entre un subdominio de la aplicación y el dominio raíz.** Un subdominio exige un solo registro CNAME hacia `cname.vercel-dns.com`. El dominio raíz no debe tocarse sin más, porque `webmail`, `cpanel` y `ftp` dependen de él. Mientras tanto Vercel marca el dominio como mal configurado.
3. **Contratar el plan Pro de Vercel** en `VisualizaStudio` y fijar el tope de gasto, cuya mecánica exacta se comprueba en el panel [NV].
4. **Decidir si la previsualización en Vercel entra en la subetapa 1.0** y si el hardware del piloto se compra antes de la 1.2, porque el plan de la fase 1 se contradice entre la sección 6 y la tabla de aprobaciones. El borrador de 1.0 recomienda seguir la tabla y comprar al empezar 1.2.
5. **Autorizar los commits en la rama de trabajo** y decir si quiere una solicitud de fusión al terminar, porque `CLAUDE.md` exige que lo pida el propietario.
6. **Comprobar en el panel de Supabase** que Rhema está en una región de la UE y qué plan tiene. Esta sesión no ve ese proyecto con su conexión, de modo que su estado no está verificado.
7. **Comprobar en la organización de GitHub** que el doble factor es obligatorio, algo que la sesión no puede ver por el alcance de su acceso.
8. **Dar la orden de empezar la subetapa 1.0** cuando estén resueltos los puntos anteriores.

## 4. Aprobaciones de la fase 1

La sección 11 de `PLAN_FASE_1.md` numera catorce aprobaciones que se piden una por una, y ninguna se da por concedida por otra.

| N.º | Qué se aprueba | Estado |
|---|---|---|
| 1 | El plan de la fase 1 | Concedida (D-004) |
| 2 | Crear y comprobar la organización `kanten-ops`, conceder accesos | Pendiente según D-011, aunque el repositorio ya vive en ella |
| 3 | Proyecto de Supabase de desarrollo en la UE, tras comprobar el coste | Sustituida para desarrollo por D-009, con región y plan por comprobar |
| 4 | Experimento de tres días entre PowerSync y cola propia | Pendiente, se pide al cerrar 1.1 |
| 5 | Hardware del piloto | Pendiente, se pide al empezar 1.2 |
| 6 | Revisión técnica humana contratada | Pendiente, se pide antes de 1.1 |
| 7 | Sellado de tiempo RFC 3161 como subetapa 1.2b | Pendiente, se pide al empezar 1.2 |
| 8 | Los nueve recortes de alcance | Concedida (D-010) |
| 9 | Enmiendas a `CLAUDE.md` y decisiones de arquitectura de la sección 7 | Pendiente, se pide antes de 1.2 |
| 10 | Entidad jurídica, dominio de las placas y custodia de claves | Pendiente, antes de grabar placas de producción |
| 11 | Encargo al abogado y al laboralista | Pendiente, antes de 1.6 y antes de cualquier dato real |
| 12 | Proyecto de producción de Supabase | Pendiente, se pide en 1.8 |
| 13 | Clientes piloto, contratos y recogida de datos | Pendiente, se pide en 1.8 |
| 14 | Herramientas con coste | Parcial: Vercel (D-012) y GitHub (D-013) aprobados, quedan Sentry, dispositivos reales, Strix y destino de las copias externas |

El cuello de botella más serio es la aprobación 6, porque sin una persona técnica que revise lo crítico el plan no abre la subetapa 1.2, y no consta que se haya buscado a nadie [NV].

## 5. Decisiones técnicas abiertas

`CLAUDE.md`, sección 12, deja cuatro decisiones abiertas, y la sección 7 de `PLAN_FASE_1.md` propone una respuesta para cada una. Ninguna está aprobada, y todas esperan la aprobación 9 antes de la subetapa 1.2.

| Decisión abierta | Propuesta del plan [NV] |
|---|---|
| Capa del motor inmutable (Core o Veritas) | Esquema propio `ledger`, que Core llama solo por funciones, de modo que el código no depende de la discusión de marca |
| PWA pura o contenedor nativo, y WatermelonDB | PWA pura en E1, con Android y Chrome como plataforma completa, contenedor nativo para iPhone en E2 y WatermelonDB descartado |
| HMAC ligado a hardware en navegador | ECDSA P-256 con clave WebCrypto no exportable y nivel de atestación «ninguna» declarado, porque la PWA no tiene atestación |
| Orden de la cadena con eventos creados sin red | Orden de recepción en el servidor con secuencia sin huecos, más una cadena firmada por dispositivo que detecta huecos y reordenaciones |

Quedan además tres decisiones propias del diseño. La D-008 pide elegir entre ranuras fijas y rejilla libre para el panel de control. La elección del motor de sincronización depende del experimento 1.4. El verificador independiente del paquete para la Inspección puede publicarse con licencia permisiva o mantenerse cerrado, y esa decisión sigue pendiente de la nota K.

## 6. Lo que espera a un especialista

El dossier `docs/PREGUNTAS_PARA_ABOGADOS.md` ya está redactado, con preguntas por especialidad, criterios para elegir abogado y una ficha de respuesta. No consta que se haya contratado a nadie. Hasta que haya dictámenes por escrito, estos puntos quedan abiertos.

* **Protección de datos.** Supresión de datos personales frente a un libro que solo admite añadir, texto informativo, cláusula de uso de datos del piloto y valoración de la región de Vercel frente al RGPD, que la documentación del proveedor no afirma.
* **Derecho laboral.** Validez del fichaje asistido y del modelo G como estándar, a la vista de una única fuente secundaria que sugiere que solo el trabajador registraría con su identificación digital [R]. Estado del real decreto de registro digital, que sigue sin aprobación según fuentes hasta el 21 de octubre de 2026 y cuya lectura en el BOE no se ha hecho [NV].
* **Mercantil y contratos.** Contrato de encargo, régimen de garantía y contratos de custodia y alquiler del hardware.
* **Propiedad industrial.** Disponibilidad del nombre Kanten, con varias anterioridades ya detectadas y ningún registro consultado.
* **Producto y normativa de equipos.** Obligaciones de fabricante si algún día se marca hardware propio.
* **IA.** Dictamen sobre cualquier puntuación que se acerque a la evaluación de personas, antes de construirla.

Pendiente de contraste con fuentes primarias, según `CORRECCIONES_APLICADAS_2026-11-24.md`: pedir presupuesto de la etiqueta antimanipulación a Identiv y Tageos, releer MDN y caniuse sobre Web NFC, leer BOE y La Moncloa sobre el decreto, y decidir si G4 exige la variante antimanipulación. Quedan también por decidir la propuesta de adelantar el sellado básico de tiempo y el contenedor nativo (corrección 9) y si se suben de versión el deck y el plan de verificación.

## 7. Plazos que no dependen del desarrollo

La facturación certificada prevista para el 1 de enero de 2027 [R, informe E] depende de una decisión con la gestoría que el plan de la fase 1 deja fuera de su alcance. Faltan unas tres semanas desde la fecha de este documento, de modo que conviene decidir si Kanten debe hacer algo o si el asunto no le afecta [NV]. Ninguna otra fecha dura figura en los documentos.

## 8. Cómo es la subetapa siguiente

La subetapa 1.0 es la más pequeña y deja preparado el terreno: protección de `main`, integración continua con los bloques A1 a A4, inventario de licencias, SBOM, esqueleto Next.js con Serwist y next-intl, y previsualización en Vercel si el propietario la incluye. Su puerta consiste en que un cambio de prueba con un secreto falso, una dependencia AGPL y un error de tipos falle en la integración continua con los mensajes esperados (L1-S-37). Antes de escribir código, la regla de descubrimiento obliga a leer el LICENSE de Next.js y Vercel y a registrar la decisión de adoptar, porque no figuran en la tabla del plan. Se trabajaría en la rama `fase1/1-0-repositorio-e-integracion-continua` y no se tocaría `main` sin que lo pida el propietario.

## 9. Inconsistencias y lagunas detectadas

1. `CLAUDE.md` sigue diciendo que el cliente offline usa WatermelonDB sobre SQLite, mientras que el plan propone descartarlo. La enmienda no se aplica hasta la aprobación 9.
2. `CLAUDE.md` indica que `KANTEN_AI_ENGINEERING_PROTOCOL.md` no se había recibido y que la sección 9 es provisional. No hay constancia en el repositorio de que haya llegado.
3. `PLAN_FASE_1.md` sitúa la compra de hardware en los entregables de 1.0 y, a la vez, al empezar 1.2.
4. El plan de la fase 1 prevé el proyecto de Supabase en la organización existente, y D-009 usa un proyecto de otra organización. El registro lo acepta solo para desarrollo, con datos sintéticos, y exige un proyecto de pago propio de la empresa antes de cualquier dato real.
5. Ninguno de los precios de D-012 y D-013 lleva fecha ni impuestos, y los dos proceden de una lectura de agente. Conviene revalidarlos al contratar.
6. El borrador de 1.0 recuerda que el plan de verificación y el deck conservan la versión 0.1, y que `docs/REGISTRO_DE_DECISIONES.md` es hoy el único archivo de decisiones.

## 10. Qué propongo como siguiente paso

Recomiendo cerrar primero los puntos 1 a 5 de la sección 3, porque son los únicos que bloquean la subetapa 1.0, y buscar en paralelo a la persona técnica de la aprobación 6, que es lo que más tarda y lo que más daño hace si falta. Los dictámenes legales pueden encargarse en cuanto el propietario elija abogado, y deben llegar antes de cualquier dato real y antes de 1.6. Este documento no activa ninguna de esas acciones.
