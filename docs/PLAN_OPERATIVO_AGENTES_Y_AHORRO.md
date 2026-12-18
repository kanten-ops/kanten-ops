# Plan operativo: agentes, memoria, ahorro y avance sin estancamientos

Versión 0.1, 27 de noviembre de 2026. Marcas: **V** comprobado en el repositorio o en una herramienta durante esta sesión, **R** conocimiento previo o fuente secundaria sin releer, **NV** propuesta sin verificar. Este documento ordena cómo se trabaja y no sustituye al plan técnico (`docs/PLAN_FASE_1.md`), al plan de negocio (`docs/PLAN_NEGOCIO_Y_PRODUCTO.md`) ni al alcance completo (`docs/ALCANCE_COMPLETO.md`).

## 1. Respuesta corta

Sí se puede, con tres precisiones que conviene tener claras desde el principio. Primero, un agente «en segundo plano» no es un proceso que vive solo: es una tarea que lanzo mientras sigo conversando contigo, que trabaja con su propio contexto y entrega un resumen cuando termina [V]. No vigila el proyecto por su cuenta ni recuerda nada de una conversación a otra. Segundo, todo lo que un agente consume sale del mismo límite de uso de tu plan que esta conversación, de modo que más agentes en paralelo significan más gasto en menos tiempo, no un gasto distinto [R]. Tercero, los revisores son modelos de IA, y la revisión de lo crítico en seguridad sigue necesitando a una persona técnica, que es la aprobación 6 del plan de verificación y todavía no existe.

## 2. Lo que ya existe y no se rehace

El repositorio contiene ya gran parte de lo que pides, y rehacerlo gastaría créditos sin aportar nada [V]. El catálogo de reutilización (`docs/descubrimiento/CATALOGO_REUTILIZACION.md`) decide qué se adopta, qué se estudia y reimplementa y qué se construye, con la licencia leída de cada pieza. El estudio de plantillas de paneles (`N_plantillas_de_paneles.md`) compara shadcn, plantillas de Vercel y 21st.dev, y descubrió que ninguna trae una rejilla de widgets reconfigurable, de modo que esa parte se construye. El inventario de pantallas por perfil (`docs/diseno_paneles/INTERFACES_POR_PERFIL.md`) fija qué interfaz tiene cada usuario y qué interruptor la apaga. El plan de negocio incluye mercado, precios, costes, riesgos y escenarios, y el plan de verificación explica por qué se construye por plantas y qué se comprueba antes. Lo que faltaba era una forma de trabajo con agentes y de ahorro, y este documento la define.

## 3. Equipo de agentes

Los agentes viven en `.claude/agents/` y cualquier conversación abierta en el repositorio los puede invocar. Cada uno tiene su modelo, sus herramientas y sus límites escritos en su archivo [V].

| Agente | Qué hace | Puede escribir | Modelo |
|---|---|---|---|
| `director-de-proyecto` | Lee el estado, propone el siguiente paso, vigila los límites, guarda el estado y avisa cuándo abrir otra conversación | Sí, en documentos de estado | sonnet |
| `investigador-de-diseno-y-reutilizacion` | Busca lo que existe, lee licencias, estudia ejemplos y propone adoptar, adaptar o construir | Solo notas de descubrimiento | haiku |
| `revisor-de-seguridad` | Revisa RLS, claves, cadena de hash, secretos, dependencias y licencias | No | sonnet |
| `comprobador-funcional` | Ejecuta las pruebas y redacta el informe de lo que garantiza, lo que no comprobó y el riesgo | No | sonnet |
| `revisor-de-logica-de-negocio` | Contrasta lo construido con el alcance y las decisiones y busca contradicciones | No | sonnet |

Los constructores no son agentes aparte: construyo yo en la conversación principal, y los cuatro revisores intervienen después y sin haber visto cómo se escribió el cambio, porque esa distancia es lo que da valor a una segunda lectura. La revisión de cada subetapa lanza en paralelo seguridad, comprobación y lógica de negocio, y solo entonces se cierra el informe. Se usa el modelo más barato que sirva: haiku para buscar y leer, sonnet para revisar y comprobar, y el más potente solo si una decisión de arquitectura lo exige y tú lo autorizas [NV].

## 4. Memoria y continuidad

La memoria del proyecto son archivos del repositorio, porque una conversación nueva solo conoce lo que está escrito allí [V]. Cada capa tiene una función y un tamaño distinto, y se mantienen cortas para que leerlas cueste poco.

| Capa | Archivo | Qué guarda | Cuándo se lee |
|---|---|---|---|
| Reglas | `CLAUDE.md` | Reglas estables y límites | Siempre, al abrir |
| Estado | `docs/ESTADO_Y_PENDIENTES.md` | Dónde estamos y qué espera al propietario, más el mensaje de arranque | Siempre, al abrir |
| Decisiones | `docs/REGISTRO_DE_DECISIONES.md` | Cada decisión con su razón | Cuando afecta a lo que se hace |
| Aprendizaje | Informes de subetapa y notas de descubrimiento | Qué se probó, qué falló y por qué | Solo la de la subetapa en curso |
| Referencia | Alcance, plan de negocio, catálogos | Visión y estudio | Bajo demanda y con búsqueda, nunca enteros |

La regla para no estancarse es que ninguna conclusión vive solo en una conversación. Si algo se decidió, se aprendió o se descartó, queda en el archivo que le corresponde antes de cerrar la tanda. Cuando el contexto pasa de la mitad o termina una subetapa, el director guarda el estado y te entrega el mensaje de arranque, y se abre una conversación limpia. Una conversación nueva con buenos archivos cuesta menos que una larga a la que cada respuesta le reenvía todo su historial [R].

## 5. Ahorro de créditos y recursos gratuitos

| Medida | Efecto | Marca |
|---|---|---|
| Delegar lecturas largas y búsquedas a agentes de modelo barato, que devuelven un resumen | La conversación principal no carga los archivos enteros | V |
| Leer por secciones con búsqueda y no abrir documentos de cientos de líneas | Menos contexto por respuesta | V |
| Abrir conversación nueva al terminar cada subetapa, con el mensaje de arranque | Se corta el reenvío del historial | R |
| Comprimir (`/compact`) o limpiar (`/clear`) entre tareas distintas | Lo mismo, sin salir de la conversación | R |
| Ejecutar las pruebas pesadas en GitHub Actions y no en la conversación | Las ejecuta un servidor gratuito: los repositorios privados de una cuenta gratuita incluyen una cuota mensual de minutos | R, confirmar la cifra vigente |
| Proyecto gratuito de Supabase como banco de pruebas (D-009), que se pausa por inactividad | Sin coste para datos sintéticos | V |
| Tope de gasto en Vercel (20 USD) y comprobar que el plan del equipo permite uso comercial, porque el plan gratuito de Vercel se limita a uso personal | Evita un cobro inesperado | R, confirmar en sus condiciones |
| Búsqueda con Firecrawl solo cuando la búsqueda web normal no basta, y una vez por tema | Los créditos de Firecrawl se acaban | V |

Lo que no ahorra y conviene no hacer: lanzar agentes por costumbre, repetir un estudio que ya está escrito o pedir una revisión completa por cambios de una línea. La revisión por tres agentes se reserva para el cierre de subetapa y para lo que toca seguridad o dinero.

## 6. Repositorio y carpetas locales

Sí conviene trabajar con un repositorio y una carpeta local, y el repositorio es la fuente de verdad. En el Mac se clona una sola vez el repositorio `kanten-ops/kanten-ops` en el disco interno, porque OrbStack, las bases de datos de prueba y Node trabajan más rápido y con menos fallos allí que en un disco externo que puede desconectarse [R]. El disco SSD externo se usa para copias de seguridad y para guardar descargas pesadas, no como carpeta de trabajo. Cada proyecto de VisualizaStudio tiene su propia carpeta, su propio `CLAUDE.md` y su propio estado, partiendo de `docs/PLANTILLA_DE_PROYECTO/`. Las sesiones en la nube arrancan con una copia nueva del repositorio y se pierde todo lo que no se haya subido a la rama, así que cualquier trabajo se guarda con commit y push antes de cerrar.

## 7. Cómo evitar estancamientos

1. **Una sola cosa abierta por subetapa.** Cada subetapa tiene una puerta medible; no se empieza la siguiente con la anterior sin informe.
2. **Si algo se atasca dos intentos, se para y se anota.** Se escribe qué se intentó y qué se supone, y se cambia de frente. Insistir una tercera vez gasta créditos sin avanzar.
3. **Lo que depende del propietario no bloquea lo demás.** Cada respuesta termina con la lista de esas dependencias, y mientras tanto avanza lo que no las necesita (hoy: la subetapa 1.2).
4. **Los experimentos con incógnita real se hacen primero y se acotan en días.** Es el caso de la sincronización sin conexión, que bloquea el resto.
5. **Revisión humana técnica.** El propietario dispone de un programador revisor y decidió (27-11-2026) usarlo cuando el desarrollo esté terminado. Hasta entonces la revisión la hacen los agentes, y los informes de subetapa declaran que no ha intervenido una persona técnica. Para que esa revisión final cueste poco, cada subetapa deja una lista de los puntos críticos que el revisor debe leer primero (RLS, libro inmutable, claves). El riesgo de este orden es que un fallo de base se descubra tarde y obligue a rehacer trabajo ya apoyado en él; se compensa con las revisiones cruzadas de los agentes y con las pruebas automáticas, no se elimina.

## 8. Diseño sin adivinar y reglas de copia

El diseño se hace estudiando ejemplos reales y reconstruyéndolos, nunca inventando una pantalla desde cero. El procedimiento es estudiar el ejemplo, describir qué problema resuelve, comprobar su licencia en el archivo LICENSE y decidir.

| Situación | Qué se hace |
|---|---|
| Licencia MIT, Apache 2.0 o BSD | Se puede adoptar o adaptar, conservando su aviso de licencia |
| Licencia AGPL, GPL o BSL | Se estudia y se reimplementa desde cero, sin copiar código (regla de CLAUDE.md) |
| Sin licencia, privado o de pago | No se copian código, textos, imágenes ni identidad visual; se describe lo que resuelve y se diseña uno propio |
| Producto comercial de un competidor | Se estudian sus flujos y funciones desde sus páginas públicas, sin reproducir su aspecto distintivo |
| Pieza útil que no se usa todavía | Se anota en la sección de reservas de la nota de descubrimiento, con licencia y enlace |

La base del diseño ya está elegida: shadcn/ui con sus bloques, TanStack Table, Recharts y MapLibre, más una rejilla de widgets propia con la disposición guardada como dato versionado en tres niveles (D-008). La métrica de facilidad de uso se mide con una tarea cronometrada por perfil, que se define con el inventario de pantallas, y se anota como objetivo antes de construir la pantalla, no después [NV].

## 9. Qué se construye, qué se compra y qué es hardware

| Parte | Decisión | Detalle |
|---|---|---|
| Libro de eventos inmutable, verificador SDM, herramienta de provisión de placas | **Construir** | Es el núcleo diferenciador y no existe hecho con licencia utilizable |
| Rejilla de widgets reconfigurable, tarjeta de acción única, cuadrantes de turnos | **Construir** | Ninguna plantilla estudiada lo trae |
| Aislamiento por RLS, roles, módulos por cliente | **Construir sobre Supabase** | Supabase da la base; las políticas y sus pruebas son propias |
| Componentes de interfaz, tablas, gráficas, mapas, PDF, passkeys, sincronización | **Adoptar** | Piezas abiertas con licencia permisiva, según el catálogo |
| Base de datos, autenticación, almacenamiento, alojamiento web, cobro, correo, errores | **Comprar como servicio** | Supabase, Vercel, Stripe, Resend y Sentry, con tope de gasto |
| Facturación electrónica y VeriFactu | **Comprar** | Obligatoria desde el 1 de enero de 2027 [R] |
| Etiquetas NFC NTAG 424 DNA, lectores, terminales, tabletas de firma | **Comprar hardware** | Siempre se compra; lo que se construye es el software que lo provisiona y lo verifica |
| Compra y configuración de hardware | **En pausa** | Hasta que apruebes las fichas del estudio (D-024) |

La frontera con el hardware es nítida: OpskrOn no fabrica ningún aparato, y toda la inteligencia de verificación vive en el servidor, de modo que cualquier lector o móvil con la capacidad mínima sirve (D-022).

## 10. Viabilidad del modelo de negocio

El plan de negocio ya contiene mercado en España, segmentos, competencia, precios, costes por trabajador y escenarios, con cada cifra marcada **R** o **S** (supuesto) [V]. Lo que esos números permiten decir con honestidad es que el techo de precio del fichaje ronda los 5 a 6 euros por empleado y mes [R] y que los márgenes del plan dependen de supuestos, no de clientes. Lo que no se puede afirmar todavía es que el negocio sea rentable, porque no hay ningún cliente de pago ni piloto que pruebe el precio, la retención o el coste de captación. Por eso la viabilidad se trata como una serie de hipótesis con una prueba cada una, no como una conclusión, y el piloto sigue siendo la etapa que las contrasta sin orientar el diseño (D-023). La competencia incluye productos maduros de fichaje y de mantenimiento; la ventaja que se defiende es la evidencia verificable con trabajo sin conexión, y esa ventaja solo se confirma con la implementación y con clientes.

## 11. Qué falta decidir

1. Resuelto el 27-11-2026: el programador revisor interviene al terminar el desarrollo. Queda por decidir si conviene una lectura corta anticipada de la subetapa 1.2, el libro inmutable, antes de seguir construyendo encima.
2. Resuelto el 27-11-2026: el plan de Vercel es Pro. El propietario pidió no volver a tratar el tope de 20 USD, y no se le recuerda.
3. Qué tarea cronometrada se usa como métrica de facilidad por perfil.
4. Las cinco decisiones del catálogo de reutilización (experimento de PowerSync, proveedor de VeriFactu, política de licencias, Strix y sellado de tiempo).
