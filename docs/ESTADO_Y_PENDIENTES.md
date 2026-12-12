# Estado y pendientes

Este archivo se actualiza al final de cada tanda de trabajo y sirve para retomar el hilo en otra conversación sin perder nada. Última actualización: 1 de diciembre de 2026 (sección 24). Las decisiones están en `docs/REGISTRO_DE_DECISIONES.md` (D-001 a D-073), el alcance completo del producto en `docs/ALCANCE_COMPLETO.md` y el plan de la fase 1 en `docs/PLAN_FASE_1.md`.

## 1. Dónde estamos

La fase 1 trabaja en modo continuo (D-019). La rama de trabajo del propietario es `fase1/1-0-repositorio-e-integracion-continua`, que no se ha unido a `main`. La sesión del 27-11-2026 arrancó en `claude/eager-dijkstra-a4k5is`, que se avanzó a `d49e625` con fast-forward y recibió la subetapa 1.2, de modo que esa rama contiene todo lo de la rama del propietario más la 1.2. La subetapa 1.0 está cerrada. La 1.1 está cerrada con su informe (`docs/INFORME_SUBETAPA_1_1.md`). **La 1.2, el libro de eventos inmutable, está construida, probada y revisada por tres agentes** (`docs/INFORME_SUBETAPA_1_2.md`, D-030): 467 comprobaciones de base de datos, vectores contrastados con una implementación en Node, ensayo de restauración y medición de concurrencia. Ninguna persona técnica la ha revisado. Quedan sin comprobar el comportamiento sobre un proyecto real de Supabase, la verificación de firmas de dispositivo (1.3), la copia externa programada de cabeceras (1.8) y el sellado RFC 3161 (1.2b, aprobación 7). El bloque A6 de la integración continua incluye ya la restauración y una prueba corta de concurrencia, y no se ha visto pasar en GitHub. La siguiente subetapa es la 1.3 (dispositivos, verificador y provisión), y la 1.4 (experimento sin red) puede empezar en paralelo.

Además se escribieron, sin tocar código de aplicación: el inventario de interfaces por perfil con interruptores (D-021, `docs/diseno_paneles/INTERFACES_POR_PERFIL.md`), el alcance completo del producto (D-025), la visión de hardware por horizontes, los requisitos de dispositivos y la plantilla de proyecto (`docs/PLANTILLA_DE_PROYECTO/`). El aparato es una modalidad y no una dependencia (D-022), y el piloto es solo una etapa de prueba (D-023).

**Estudio de hardware sin tope de precio (D-024).** Hay cinco informes en `docs/estudios_sector/hardware_2026-11-27/`, repetidos el 28-11-2026 con Firecrawl y verificados en fuente primaria en 73 afirmaciones (léase su `LEEME.md`). **Siguen sin ser fichas de decisión.** Los créditos de Firecrawl se agotaron a mitad de la repetición y se reponen el **29-11-2026 a las 06:44 UTC** (no el 28), de modo que ShopNFC, GoToTags, Beontag, Confidex, el coste del servicio de claves de NXP y otras lecturas quedaron pendientes, y repetirlas es un gasto que decide el propietario. Lo que más desbloquea es probar una placa NTAG 424 DNA con los lectores prioritarios (D-Logic µFR y ACR1552U) y con un iPhone y un Android reales. No se compra ni se configura nada hasta que el propietario apruebe las fichas.

## 2. Acciones que dependen del propietario

1. **Instalación en el Mac.** Paso 1 hecho: las herramientas de Apple ya estaban instaladas. Falta confirmar `git --version`. Siguen Homebrew, Node 22, Claude Code, OrbStack y la herramienta de Supabase, uno por uno.
2. **Borrar dos ramas en GitHub desde el Mac**, cuando el terminal esté listo. Mientras existan, la comprobación de secretos falla en todas las ramas.
3. **Conectar el repositorio con Vercel.** Vercel no tiene hoy ningún proyecto de Kanten en el equipo `VisualizaStudio` [V, 26-11-2026]. El propietario pidió el 27-11-2026 no volver a mencionarle el tope de gasto de 20 USD: no se le recuerda más.
4. **Dominio.** Vercel ve `kantenops.com` mal configurado: usa los servidores de nombres de Bluehost y no hay registro A ni CNAME hacia Vercel [V, 26-11-2026].
5. **Enviar las siete peticiones de presupuesto.** Están como borradores en su Gmail. Cinco tienen destinatario puesto el 26-11-2026 (ShopNFC, Identiv, ACS, Wacom y Seritag) con direcciones de fuente secundaria, por confirmar. Faltan Beontag y Confidex (formulario web) y los terminales (distribuidor de Zebra, Honeywell o Datalogic, o ShopNFC para Sunmi).
6. **Equipo de agentes (D-029).** Los cinco agentes están en `.claude/agents/` y el plan en `docs/PLAN_OPERATIVO_AGENTES_Y_AHORRO.md`. El programador revisor del propietario interviene al terminar el desarrollo (27-11-2026); mientras tanto cada informe declara que no hubo revisión humana. El propietario confirmó el 27-11-2026 que el plan de Vercel es Pro, de modo que el uso comercial queda cubierto. Queda por decidir qué tarea cronometrada mide la facilidad de uso. Proyectos de Vercel renombrados el 26-11-2026: `viveplayer` y `viverelay`. Aviso: este archivo decía antes que faltaba quitar `conexiovive.como`, pero ese dominio no existe. Era un error de escritura de `conexiovive.com`, que figura bien en el proyecto `conexiovive-vista-previa`, de modo que no hay nada que quitar.
7. Dominios permitidos de la sesión: ampliados con catorce de fabricantes el 26-11-2026 (D-027). No queda nada pendiente.
8. Pendientes menores: cuándo se une la rama de trabajo a `main`, que se propone al cerrar la 1.2. El plan Team de GitHub no se paga (D-028): se mantiene la organización gratuita y `main` se protege con una regla escrita y un gancho local de Git.

## 3. Decisiones confirmadas el 26-11-2026 (D-027)

D-025 (puertas técnicas en lugar de puertas de demanda) y las condiciones de Vercel (regiones solo de la UE sin Londres, sin analítica de terceros, precio por escrito). Como se quiere vender en todo el mundo, el modelo de datos incorporará una región de datos por cliente, con Europa al inicio.

## 4. Reglas de continuidad

Al final de cada respuesta se dice qué preguntas y acciones del propietario siguen sin responder. Cuando conviene abrir otra conversación, el agente guarda este archivo y entrega el mensaje de arranque de la sección 5.

## 5. Mensaje de arranque para una conversación nueva

> Seguimos con Kanten Ops en el repositorio `kanten-ops/kanten-ops`, rama `claude/eager-dijkstra-a4k5is`. Lee `CLAUDE.md` (modo continuo, D-019 y D-064), `docs/ESTADO_Y_PENDIENTES.md` (secciones 25 a 28 y las preguntas sin responder), `docs/REGISTRO_DE_DECISIONES.md` (hasta D-078), `docs/negocio/CATALOGO_DE_PRODUCTOS.md` y `docs/descubrimiento/W_consola_administracion_goodbarber_y_shadcn.md`. Están cerradas las subetapas 1.0 a 1.3 y la 1.5a; siguen la 1.5b, la 1.6, la 1.7 (consola del administrador, primero política de presencia y dispositivos sobre datos sintéticos) y la 1.8. Los nombres de línea están aprobados (D-077) y las claves de las placas las carga Kanten (D-078). Límites: nunca push forzado, nada a `main` ni a producción sin orden del propietario, sin gasto sin su aprobación, sin secretos por el chat y sin datos reales de personas. Termina cada respuesta solo con lo que el propietario aún no ha respondido.

## 6. Estado del 27-11-2026 por la noche

La subetapa 1.3 queda en espera hasta que el programador revisor lea el libro (D-031, `docs/GUIA_PROGRAMADOR_REVISOR.md`). Avanzó la 1.4 sin tocar el libro: el banco de pruebas está en `experimentos/sin-red/` y sus seis pruebas pasan en Chromium. Falta lo que exige móviles reales y la comparación con PowerSync, que necesita un servicio y por tanto aprobación de gasto. La repetición del estudio de hardware quedó programada para las 07:05 UTC del 28-11-2026, dentro de esta misma sesión, y solo funciona si la sesión sigue viva. Si no, hay que pedirla en una conversación nueva.

La 1.4 se hace entre el propietario (móviles reales, protocolo en `experimentos/sin-red/README.md`) y el equipo. El propietario aprobó el gasto de PowerSync (D-032), pero el plan gratuito basta y no se gasta nada. Falta que el propietario cree la cuenta de PowerSync y ponga las claves solo en su panel. Mientras tanto se prepara el código sin ejecutarlo. La 1.3 sigue esperando la lectura del programador revisor.

## 7. Hallazgo del 28-11-2026 sobre el banco de pruebas de Supabase

Supabase limita a dos los proyectos gratuitos activos por persona sumando todas sus organizaciones, y la cuenta del propietario ya los usa (`casa-reino-app` y `rhema-studio`, de otros productos) [V, captura del propietario]. Por tanto la organización `kanten-ops`, aunque es gratuita y está vacía, no puede tener un proyecto de pruebas gratuito, y la decisión D-009 (proyecto gratuito como banco de pruebas) no se puede cumplir tal cual. No se pausa ni se borra ningún proyecto de otros productos. La comparación con PowerSync queda en espera. La recomendación de Kanten es subir `kanten-ops` a plan de pago y crear en ella un único proyecto de desarrollo cuando el revisor dé su visto bueno al libro, para probar a la vez las migraciones contra un Supabase real y el experimento, con el precio leído en la pantalla de Supabase y aprobado antes por el propietario. La cuenta de PowerSync y su conexión con `kanten-ops` se mantienen, porque no cuestan nada.

## 8. Respuestas del propietario del 28-11-2026 (mediodía)

El propietario respondió «sí» a preparar su Mac para las pruebas con Supabase local y con móviles reales, «sí» a pasar la guía al programador revisor, y «sí» a repetir las lecturas pendientes del estudio de hardware. Esta última se programó para las 07:05 UTC del 29-11-2026 dentro de la misma sesión, con dos agentes como máximo porque su uso semanal de Claude iba en el 85 %. La integración continua quedó toda en verde tras borrar las dos ramas desechables. Se pidió comprobar si Desktop Commander quedó activo: en la sesión de la nube corre en un servidor Linux y no en el Mac, y si el propietario llegó a pegar el comando de la página de Desktop Commander en su Mac es algo que solo él puede comprobar y deshacer (pasos en la conversación). La rama `fase1/…` no se borra hasta decidir la unión a `main`. No se compran créditos de uso de Claude ni se gasta dinero.

## 9. Revisión externa del libro y su resultado (28-11-2026)

Un agente revisor de IA independiente leyó el paquete de revisión y encontró cinco fallos de diseño reales que cambian esquema o semántica. Se corrigieron todos antes de tener datos (D-033, `docs/INFORME_SUBETAPA_1_2.md`), con 482 comprobaciones de base de datos, mutaciones que las detectan, restauración y concurrencia en verde. El propio revisor dijo que no firmaba el contrato hasta resolver esos puntos, de modo que hace falta que el propietario acepte o no, por escrito, que esa revisión de IA (que no es una persona técnica) cuente como visto bueno para empezar la 1.3. Si quiere una segunda lectura, bastaría con repetirla sobre las diferencias y no sobre el paquete entero. El Mac tiene ya Homebrew, `gh`, Colima y Docker instalados, y el proyecto clonado en `~/Proyectos/kanten-ops`. Falta arrancar Colima (`colima start --cpu 4 --memory 8 --disk 60`), comprobar Docker e instalar la herramienta de Supabase.

## 10. Segunda revisión de IA del libro (28-11-2026)

La segunda lectura, solo sobre los cambios de D-033, no halló regresiones y dejó cinco puntos. Se corrigieron cuatro con prueba y mutante, y la suite pasó a 489 comprobaciones; la restauración, el banco de concurrencia (unos 3.500 eventos por segundo en ocho clientes) y las pruebas de Node siguen en verde. El quinto, la manipulación del estado de la cadena de dispositivo por un dispositivo sin autenticar, espera a la 1.3. Los cuatro límites documentados están en D-035. Siguiente paso: nota de descubrimiento de la 1.3 y construcción de dispositivos, verificador de la placa y firma ECDSA, con otra revisión de IA al cerrarla.

## 11. Tercera revisión de IA y entorno local (28-11-2026)

La tercera revisión, con el modelo más capaz y ataques ejecutados, dejó cinco puntos que se corrigieron (D-036) y diez menores para las subetapas siguientes. La suite pasa con 505 comprobaciones y siguen en verde la restauración, el banco de concurrencia y las pruebas de Node. El propietario instaló Supabase CLI 3.4.0 en su Mac; `supabase/config.toml` ya está en el repositorio y queda por comprobar `supabase start` con Docker (Colima). Mientras no pueda pagar Supabase ni Vercel, todo se construye y prueba en local y en la nube de pruebas, sin coste. Siguiente paso: nota de descubrimiento de la 1.3.

## 12. Calendario del revisor humano (28-11-2026)

El propietario fijó que el revisor humano llega la semana siguiente, tras terminar y probar el sistema (D-037). Hasta entonces, la revisión de IA aceptada. Pendientes del propietario ese día: elegir al revisor con el perfil de `docs/PERFIL_REVISOR_HUMANO.md` y enviarle el paquete regenerado.

## 13. Supabase local real (28-11-2026)

Las dos migraciones se aplican sin errores y las 505 comprobaciones pasan en el Supabase local del Mac del propietario (D-038). Falta comprobar PostgREST por HTTP y un proyecto alojado, que esperan a poder pagar. En curso: nota de descubrimiento de la 1.3 y prueba de la cola sin red en teléfonos reales.

## 14. Motivos, preguntas cerradas e incidencias (propuesta del 28-11-2026, pendiente de confirmar)

El propietario preguntó si, además de la lista cerrada de motivos al marcar fuera de horario, se pueden poner preguntas cerradas ligadas a tareas y ofrecer enlaces para enviar mensajes en horarios concretos sobre eventos o incidencias. Propuesta de Kanten: un solo mecanismo de **catálogos versionados por cliente y por centro** (motivos, preguntas cerradas, tipos de incidencia), con respuestas que se guardan como eventos enlazados al original y sin texto libre en el libro. Los mensajes con texto libre irían a una tabla aparte, borrable y con retención definida, y el libro solo anotaría que existen (identificador y huella, nunca el contenido). Las notificaciones empezarían dentro de la aplicación; los envíos externos (WhatsApp, correo) cuestan dinero y mueven datos personales a terceros, de modo que esperan la aprobación del propietario y el dictamen jurídico. Nada de esto está en el plan de la fase 1: requiere nota de descubrimiento y una decisión registrada antes de construirlo, y entra después de la 1.7.

## 15. Salida de turno por eventualidad: lógica mínima (propuesta del 28-11-2026, pendiente de confirmar)

El propietario precisó que no quiere más carga para el trabajador ni para el sistema: solo cubrir la salida específica dentro de un turno (por ejemplo una cita) distinta de las pausas ordinarias. Propuesta de Kanten: el horario, incluido el turno partido, se define como datos con sus bloques y pausas ordinarias, y **solo si la marca de salida se desvía de lo previsto** se muestra una pregunta de un toque con dos opciones, «vuelvo» (salida temporal) o «no vuelvo» (salida definitiva). Un segundo toque opcional elige una categoría genérica de una lista corta y editable por el cliente. Nunca se bloquea ni se exige responder: la salida se registra al instante con su hora, y la respuesta se guarda como un registro enlazado, también después. Sin respuesta, el supervisor la ve marcada «sin motivo», sin penalización. Una salida temporal sin regreso en el plazo configurado genera una única alerta al supervisor. La lista estándar **no incluye motivos de salud**: un motivo como «cita médica» revela un dato de categoría especial (RGPD, artículo 9), de modo que se usa una categoría neutra como «ausencia personal justificada» y la justificación va por el canal de recursos humanos del cliente, fuera de Kanten. Pendiente de dictamen del laboralista. Se construye en la subetapa 1.5 con las reglas de jornada.

## 16. Relación con sistemas de contabilidad y recursos humanos (propuesta del 28-11-2026, pendiente de confirmar)

Pregunta del propietario: cómo ser favorable a esos sistemas sin ofrecer todo su alcance. Propuesta de Kanten: posicionarse como **capa de evidencia de presencia** que alimenta a recursos humanos, nómina y contabilidad, no como sustituto. Cuatro niveles, cada uno solo cuando el anterior está cerrado: (0) CSV del periodo y paquete verificable con verificador independiente, ya previstos en la subetapa 1.6; (1) exportaciones con el formato de importación de los sistemas más usados, cuyos formatos hay que comprobar uno por uno; (2) API pública y avisos por webhook, y conectores de baja programación como Zapier o Make para que el cliente conecte con miles de aplicaciones sin que Kanten construya cada una; (3) conectores nativos con los sistemas de recursos humanos, nómina y contabilidad más usados, **construidos por iniciativa de Kanten y ofrecidos de entrada**, no a la espera de que un cliente los pida (corrección del propietario, D-040). Se elige cuáles por el estudio de mercado y se diseña un marco común de conectores para abaratar su mantenimiento. Importar la lista de trabajadores y centros desde el sistema de recursos humanos evita doble alta. La gestoría del cliente es el actor clave: un verificador gratuito que pueda usar sin cuenta la convierte en aliada. Los datos que salen hacia un tercero los autoriza el cliente y exigen contrato de encargo. Se mantiene que Kanten suma eventos y no calcula nóminas.

## 17. Estudio internacional y fichas de hardware (29-11-2026)

Se repitieron las lecturas pendientes del estudio de hardware y se escribieron las fichas de compra del lote de prueba en `docs/estudios_sector/hardware_2026-11-27/FICHAS_PARA_APROBAR.md`, que **esperan la aprobación del propietario**; no se compró ni se pidió nada. Se lanzó el estudio de la oferta internacional con cuatro agentes (España, Europa, Latinoamérica, Estados Unidos); el cupo de lectura se agotó en las cuatro regiones y la síntesis es parcial (`docs/descubrimiento/O_panorama_internacional.md`). Continuación programada el 30-11-2026 a las 07:05 UTC. Pendientes del propietario: aprobar o rechazar cada ficha de hardware, subir las capturas de competidores a Drive y avisar, repetir la prueba en Android y con la página instalada, y elegir al revisor humano el 3-12-2026.

## 18. Diez estudios del 29-11-2026

Se entregaron cinco estudios de software (`docs/descubrimiento/P_software_*.md`) y cinco amplios (`Q_*.md`), reunidos en `docs/descubrimiento/SINTESIS_ESTUDIOS_2026-11-29.md`. Ninguno pudo leer fuentes oficiales: solo licencias de repositorios llevan marca V. La continuación programada del 30-11 relee las fuentes pendientes si hay créditos y la red lo permite.

Pendiente del propietario añadido: permitir en la red de la sesión los dominios oficiales o leerlos él; confirmar el estado real de Vercel y si el piloto puede depender de un Mac encendido; confirmar el titular de kantenops.com (D-006 dice Bluehost, el estado dice mal configurado en Vercel); resolver las diez contradicciones del estudio de propósito; decidir si ISC y PostgreSQL License cuentan como permisivas; elegir sistema de RR. HH. o nómina para el primer conector; decidir forma y capital de la sociedad con abogado mercantil, que no puede pagarse antes del 15-12-2026.

Pendiente del equipo: aplicar las correcciones de la sección 3 de la síntesis, integrar las preguntas nuevas en `PREGUNTAS_PARA_ABOGADOS.md` con numeración revisada y registrar las decisiones de software en el registro de decisiones tras la aprobación del propietario.

## 19. Cola de revisión de competidores y fuentes (29-11-2026)

Páginas que el propietario pidió revisar, a leer en cuanto haya acceso y créditos:

| Sitio | Estado |
|---|---|
| mycontrolhr.com | Leída la página principal el 29-11 (`O_competidor_mycontrolhr.md`); faltan precios, funcionalidades, ayuda y textos legales |
| click.es | No abre (certificado incompleto del servidor); solo hay una foto del propietario de una demo (`O_interfaz_click_es.md`) |
| jibble.io | Pendiente de lectura. Permitido en la red de la sesión el 29-11 |
| worky.mx | Pendiente de lectura. Permitido en la red de la sesión el 29-11. Ya estaba en la lista de Latinoamérica |
| trowelapp.com | Grafía corregida por el propietario; leída la portada (`O_competidores_fichap_trowel_trackingtime.md`); faltan precios y funciones de tiempo |
| kronjop.com | Existe (Madrid, HRIS con IA); ficha en `O_competidor_kronjop.md`; falta la versión en español, precios y textos legales |
| trackingtime.co | Grafía corregida; leída la portada (mismo archivo); faltan precios y control de asistencia |
| lapsowork.com, sesamehr.es | Capturas del propietario ya analizadas (`PLAN_FINANCIACION_PUBLICA.md`, `D-048`) |
| Capturas en Drive, carpeta «Evidencias Kanten» (id 1ufvj7DZSjp2doeTnGvqQakb3MiZjfFPM) | Un agente las cataloga en `O_evidencias_capturas_drive.md` |

Actualización del 29-11-2026: las 341 capturas de Drive están leídas (`descubrimiento/O_evidencias_capturas_drive*.md`) y resumidas en `descubrimiento/SINTESIS_CAPTURAS_COMPETENCIA.md`, con la recomendación de funciones por grupos. Pendiente del propietario: decidir qué funciones entran en el alcance y exportar el archivo .webp a PNG o JPG. Pendiente del equipo: reflejar las decisiones en `ALCANCE_COMPLETO.md`.

Actualización del 29-11-2026 (noche): fichad.com, trowelaap.com y trankinghtime.com se añadieron a la red tal como las escribió el propietario y no abren desde esta sesión (sin respuesta del servidor), de modo que pueden no existir o estar mal escritas. Pendiente que el propietario las confirme o envíe una captura.

Actualización del 29-11-2026 (noche): el propietario dio las grafías correctas fichap.com, trowelapp.com y trackingtime.co, ya leídas en su portada. fichad.com, trowelaap.com y trankinghtime.com no existían y se pueden retirar de la red permitida.

## 20. Apps nativas, paso 1: contenedor vacío (29-11-2026)

Construido el contenedor de Capacitor 8.6.3 (`capacitor.config.ts`, carpetas `android/` e `ios/`, compilación estática con `npm run build:app`, adaptadores mínimos en `src/plataforma/`). Lint, tipos, 17 pruebas, licencias y las dos compilaciones pasan en Linux. **No se probó en ningún teléfono.** Informe en `docs/INFORME_APP_PASO_1.md` y guía para el propietario en `docs/GUIA_APP_EN_TU_MOVIL.md`. Los cambios están en el árbol de trabajo de `claude/eager-dijkstra-a4k5is` sin commit.

Pendiente del propietario: ordenar el commit y la subida de la rama (la guía supone que `android/` e `ios/` ya están en GitHub); ejecutar la guía en el Mac con el iPhone y el Android y devolver las dos capturas («Con red» y «Sin red») de cada uno; confirmar si su cuenta de Apple es la de pago o la gratuita (D-065). Pendiente del equipo: afinar las firmas de `ProveedorAlmacen` en el paso 2, definir la política de seguridad del contenedor, y registrar el detalle de las dos compilaciones junto a D-066 y la fila de Capacitor en el catálogo de reutilización.

Actualización del 30-11-2026: se repusieron los créditos de lectura y se completaron los estudios de España, Europa, Latinoamérica y Estados Unidos, unidos en `descubrimiento/O_panorama_internacional.md` (sección «Actualización del 30-11-2026»). Hallazgo central: el funcionamiento sin conexión ya no es un diferenciador; el hueco que nadie anuncia es la evidencia verificable por un tercero. Pendiente del equipo: actualizar el mapa de decisiones publicado si el propietario lo pide, y reforzar en el sitio el mensaje del paquete verificable.

## 21. Subetapa 1.3 construida sin hardware (01-12-2026)

Los pasos 1 a 6 de la nota de descubrimiento de la 1.3 están construidos y probados en la rama `claude/eager-dijkstra-a4k5is`, sin commit (`docs/INFORME_SUBETAPA_1_3.md`, D-070): oráculo SDM propio con `cryptography`, verificador SDM y derivación de claves por UID en la base, esquema `dispositivos` con RLS, alta con código de un solo uso, revocación con los dos modos del kill switch, verificación de firmas ECDSA P-256 para la función de borde, estados, épocas y contadores de placa, y la herramienta de provisión como lógica probada contra una placa simulada. Pasan 725 comprobaciones de base de datos (220 nuevas), 95 pruebas de Node, 12 pasos de extremo a extremo y 23 de 23 mutantes. Coincide con sdm-backend en 217 mensajes válidos y 651 alterados. No se ha ejecutado la función de borde en Deno ni nada en un Supabase alojado, y nada con placas, lectores ni móviles reales. Ninguna persona técnica ni otro agente lo ha revisado. Dos pruebas de la 1.2 fallaban desde el 1 de diciembre por fijar la partición de noviembre y se corrigieron.

Pendiente del equipo: revisión de IA independiente de la 1.3; pasos 7 y 8 cuando haya placas y lectores; probar la función de borde en Deno y las migraciones en el Supabase local del Mac. Pendiente del propietario: aprobar las fichas de hardware (placas NTAG 424 DNA y lectores) y la aprobación 10 (dominio y custodia de claves) antes de cualquier lote de producción; decidir el commit de la rama.


## 22. Correcciones de la revisión de seguridad de la 1.3 (01-12-2026)

Una revisión de seguridad de IA de la 1.3 y del paso 2 de las apps dejó tres hallazgos altos, siete medios y ocho bajos. Están corregidos, con pruebas que fallaban antes y pasan después, los tres altos (el evento retenido bloqueaba la cola, el exceso de ritmo se daba por rechazado y los errores definitivos de la base salían como 500 y se reintentaban sin fin) y cuatro medios (tope de retenidos por dispositivo, placa de otra sede, el mensaje de placa en el contrato de la cola y la repetición de las consultas de estado y borrado). Al corregir el último apareció que la misma firma servía para consultar el estado y para confirmar un borrado, y también se corrigió. Los otros tres medios quedan documentados como supuestos y riesgos en `docs/INFORME_SUBETAPA_1_3.md`, y los ocho bajos quedan pendientes de redactar porque el encargo los nombró sin su texto. Detalle y resultados en `docs/INFORME_CORRECCIONES_SEGURIDAD_1_3.md` y en D-071. Pasan 756 comprobaciones de base de datos (31 nuevas), 107 pruebas de Node, 20 pasos de extremo a extremo, 31 de 31 mutantes y las 8 pruebas del experimento sin red en Chrome. Sigue sin commit y sin revisión de una persona técnica.

Pendiente del equipo: probar la función de borde en Deno, revisar la configuración de registros de Postgres del proyecto real por la clave de envoltura, y redactar B1 a B8 cuando se tenga el texto de la revisión. Pendiente del propietario: pasar el texto de los hallazgos bajos B1 a B8 si quiere que consten, y decidir el commit de la rama.

## 23. Subetapa 1.5a: flujos de L1 en la base de datos (01-12-2026)

Construida y probada en la rama `claude/eager-dijkstra-a4k5is`, sin commit, la parte de base de datos de la 1.5 (`docs/INFORME_SUBETAPA_1_5A.md`, D-072, nota de descubrimiento `docs/descubrimiento/1_5_flujos_l1.md`). Contiene la política de presencia en tres niveles con suelos de plataforma y versiones de solo inserción, el emparejado de jornada recalculable desde el libro con la salida por eventualidad de D-043, las correcciones por adición con segunda aprobación, los pases temporales de 1 a 24 horas con autorizante inmutable, el libro de ausencias como cadena propia con saldo por suma, y los cuadrantes con borrador, publicación versionada, ofertas e intercambios con comprobación de descanso. El libro de presencia no cambió. Pasan 1057 comprobaciones de base de datos (301 nuevas), 107 pruebas de Node, la restauración, el banco de concurrencia, el extremo a extremo de dispositivos, los 31 mutantes de la 1.3 y los 38 de la 1.5a. No hay cliente ni pantallas, nada se probó en un Supabase alojado y ninguna persona técnica lo ha revisado.

Pendiente del equipo: revisión de IA independiente de la 1.5a; conectar los umbrales fijos de `dispositivos.borde_ingerir` a la política versionada; el cliente y las pantallas de la 1.5 (lectura de placa, cola, texto informativo con aceptación, geocerca local); programar la revisión periódica con `pg_cron` en la 1.8; decidir si los mutantes entran en la integración continua. Pendiente del propietario: decidir el commit de la rama. Preguntas que se llevarán al laboralista con el sistema construido: si la salida automática computa horas antes de corregirse, y si «el servidor rechaza» de L1-F-15 debe ser un rechazo en la ingestión.

## 24. Correcciones de la revisión de seguridad de la 1.5a (01-12-2026)

Una revisión de seguridad de IA independiente de la 1.5a dejó un hallazgo alto, diez medios y siete bajos. Están corregidos en la misma migración, sin commit, con pruebas que fallaban antes y pasan después: el alto (un evento de aparato con tipo `correccion.*` o `salida_automatica` saltaba la segunda aprobación y podía anular evidencia ajena), los diez medios y los bajos B1 y B2. Al corregir el alto apareció un fallo que la revisión no citaba, los identificadores previsibles de los eventos de servidor, que permitían bloquear un cierre automático o la aprobación de una corrección, y también se corrigió. B3 a B7 quedan como riesgos en `docs/INFORME_SUBETAPA_1_5A.md`. Detalle y resultados en `docs/INFORME_CORRECCIONES_SEGURIDAD_1_5A.md` y en D-073. Pasan 1123 comprobaciones de base de datos (66 nuevas, de las que 45 fallaban con la migración anterior), 107 pruebas de Node, la restauración, el banco de concurrencia, el extremo a extremo de dispositivos, los 31 mutantes de la 1.3, los 66 de la 1.5a y una prueba nueva de concurrencia de ofertas con dos sesiones reales, que se añadió al bloque A6 de la integración continua. Sigue sin un Supabase alojado y sin revisión de una persona técnica.

Pendiente del equipo: comprobar en el Supabase local del Mac, con `supabase db reset`, que `l1.emitir_pase` sigue creando temporales (el disparador de `core.trabajador` distingue las funciones del servidor por el dueño de la tabla, y en Supabase ese dueño no se ha comprobado); aplicar en la 1.6 la misma regla de `l1.evento_cuenta` a las exportaciones y al verificador externo; conectar los umbrales de la 1.3 a la política; el cliente de la 1.5. Pendiente del propietario: decidir el commit de la rama. Preguntas para el laboralista con el sistema construido: las cifras de pausa mínima entre turnos de una jornada (60 minutos) y de tope de horas por jornada (12), además de las dos de la sección 23.

## 25. Consola de administración del cliente (07-12-2026)

Nota de descubrimiento `W_consola_administracion_goodbarber_y_shadcn.md` y decisión D-074. Se leyeron los LICENSE de Studio Admin y de Shadcn UI Kit, ambos MIT. Se adapta Studio Admin como armazón de la consola del administrador del tenant, sin su autenticación ni sus pantallas de otros sectores, y no se compra nada. Siguiente paso del equipo: clonar en un directorio aparte, revisar activos y dependencias, y esbozar las pantallas de política de presencia y de dispositivos sobre datos sintéticos y contra el esquema `l1`.

## 26. Catálogo de productos y organigramas (08-12-2026)

Carpeta nueva `docs/negocio/` con `CATALOGO_DE_PRODUCTOS.md` (seis tipos de producto, seis líneas con sublíneas, especificaciones, requisitos, accesorios, herramientas y protocolos), `ORGANIGRAMA_DEL_NEGOCIO.md`, `ORGANIGRAMA_DE_RECURSOS.md` y su versión visual `ORGANIGRAMAS.html` y `.pdf`. Decisión D-075. Son propuestas consolidadas de lo ya decidido: los nombres de línea y de módulo son provisionales y los precios siguen siendo hipótesis. El sitio animado lo construye otro proceso y su informe será `docs/INFORME_SITIO_ANIMADO.md`.

## 27. Respuestas del propietario y lista simple de nombres (08-12-2026)

Decisión D-076. Dominio y buzón están en Bluehost y el token de Vercel aún no se ha creado. El propietario dice que hizo las búsquedas de marca, pero ni gerencia ni el repositorio tienen los hallazgos: siguen pendientes de recibir. Precios, mensaje del sitio y «los dos frenos» esperan al final del proyecto. Qué edita el cliente primero lo decide el equipo según la factibilidad, y gerencia cierra seguridad, operatividad y lógica de acceso. Se creó `docs/negocio/LISTA_SIMPLE_PARA_APROBAR.md` con ocho puntos para que el propietario apruebe los nombres. Siguen sin respuesta: si existe un Supabase de pago y qué cuentas hay de Cloudflare, Bird y Resend, y la aprobación de los ocho nombres.

Nombres aprobados el 8-12-2026 (D-077): Presencia, Rondas, Órdenes, Turnos, Visitas y Aviso; planes Esencial, Reforzado y Crítico; hardware Básico, Industrial y Gestionado. Ya no queda pendiente la aprobación de los ocho nombres.

## 28. Respuesta de ShopNFC sobre etiquetas NTAG 424 DNA (09-12-2026)

ShopNFC contesta que las etiquetas NTAG 424 DNA llegan vacías, que pueden usar claves propias y que adaptar su programa a nuestra clave cuesta 500 euros, solo la primera vez. Lectura del equipo: no conviene pagar los 500 euros, porque nuestra herramienta de provisión (subetapa 1.3, `supabase/functions/_shared/provision.ts`) ya cambia las cinco claves de cada placa con claves derivadas del UID y la clave maestra no sale del servidor, algo que un programa de terceros con un solo juego de claves no reproduce. El lector ACR1552U cuesta 54,90 euros (49,90 desde 10 unidades), declara USB CCID y PC/SC y NTAG y DESFire, pero no nombra el NTAG 424 DNA, de modo que la compatibilidad sigue NV hasta probarla con una placa real (D-024). Pendiente de aprobación del propietario: compra de prueba de un lector y unas pocas placas.


## 29. Plan de Vercel confirmado (09-12-2026)

El propietario aportó una captura de la facturación del equipo VisualizaStudio: plan Pro activo, periodo del 17-11 al 17-12-2026, con el crédito incluido de 20 dólares agotado y 3,15 dólares de cargos bajo demanda. El plan Pro permite uso comercial, de modo que queda resuelto el punto de la conversación del 25-11 sobre si el plan sirve para publicar el sitio de Kanten. El propietario confirma además que `conexiovive.como` es un error de escritura sin uso real, y que `conexiovive.com` sí existe; quitar el primero del panel de Vercel sigue siendo una acción suya.

## 30. Buzón y cuenta de Supabase de Kanten (12-12-2026)

El propietario informa que el buzón `contacto@kantenops.com` ya está creado en Bluehost y que la cuenta de Supabase propia de Kanten Ops está creada con ese correo (D-079). Quiso entregar un token de la cuenta por el chat; no se recibe por esa vía y se pidió por el formulario seguro del entorno, para el host `api.supabase.com`. La primera comprobación devolvió 401 «JWT could not be decoded», que puede ser retraso en la recogida del token o un valor que no es el token de acceso personal de Supabase (empieza por `sbp_`). Hasta que una consulta de lectura funcione no se crea ni se toca ningún proyecto.

## 31. Base de datos de Kanten en Supabase propio (12-12-2026)

La segunda entrega del token por el formulario seguro funcionó. La cuenta es la organización `kantenops-software's Org`, de plan gratuito, con un único proyecto, `kantenops-software's Project` (referencia `dzpgjnicbxcvqwywfngt`, región `eu-west-1`, estado ACTIVE_HEALTHY), vacío al empezar. Se aplicaron las cuatro migraciones del repositorio en orden (`nucleo_multitenant`, `libro_inmutable`, `dispositivos` y `flujos_l1`) y todas respondieron con éxito y quedaron en el historial de migraciones del proyecto. Comprobación posterior sobre la base alojada: 41 tablas en los esquemas `core`, `ledger`, `dispositivos`, `l1` y `l4`, las 41 con aislamiento por filas activo, 51 políticas, y el aviso de seguridad de Supabase solo da 48 avisos informativos de que las tablas del libro tienen aislamiento sin política, que es intencionado porque el libro solo se toca mediante funciones. No hay avisos de nivel WARN ni ERROR. No se cargó ningún dato salvo la plantilla publicada por la propia migración. Quedan sin hacer: desplegar la función de borde `dispositivos`, y repetir en la base alojada las 1123 comprobaciones de pgTAP, que hoy solo corren en local. Advertencia: en el plan gratuito Supabase pausa el proyecto tras una semana sin actividad, lo que sirve para pruebas y no para producción.

