# Plan de la fase 1 de OpskrOn

Versión 0.1, borrador para aprobación del propietario, 24 de noviembre de 2026. La fase 1 corresponde a la etapa E1 del plan de verificación y escalamiento, la rebanada completa. Este documento propone y no ejecuta: según la sección 9 de `CLAUDE.md`, no se escribe código ni se crea ningún proyecto hasta que el propietario apruebe el plan. Marcas: [V] leído en la fuente, [R] fuente secundaria, [NV] sin verificar o propuesta de este plan, y [por definir] decisión pendiente. Todo lo que este plan propone es [NV] aunque la frase no lo repita. No incluye precios ni cifras de dinero, y no es asesoramiento legal.

## 1. Resumen de una página

**Qué se construye.** La primera planta del producto, terminada de punta a punta: un núcleo donde cada cliente ve solo sus datos, un libro de eventos que solo admite añadir y cuya integridad se puede comprobar, un registro de móviles con revocación inmediata, un verificador del mensaje que emite la placa NFC, y la línea L1 de presencia y jornada con la placa y un móvil Android (el modelo C). Funciona sin red, produce un informe de presencia con el nivel de garantía de cada fichaje y una exportación que el cliente lleva a su propia nómina. Incluye un panel mínimo para supervisor y dispatcher y la recogida de datos del piloto con consentimiento.

**Qué se consigue.** Un piloto con tres a cinco clientes controlados que pueden fichar de verdad, sin red, con evidencia que un tercero técnico verifica fuera de OpskrOn. La puerta de salida es medible: las 105 pruebas de L1 que entran en esta fase pasan o quedan documentadas como abiertas, el aislamiento entre clientes no deja ni una fila cruzada, el libro rechaza toda modificación y la cadena se verifica tras restaurar una copia.

**Qué NO se consigue.** No hay rondas, órdenes, turnos ni visitantes (L2 a L6), ni otros modelos de captura, ni capa de IA, ni otros sectores o países, ni cobro, ni nómina. El piloto no sustituye el registro legal de jornada del cliente: corre en paralelo a su método actual y con trabajadores voluntarios, porque la alternativa obligatoria al móvil personal se difiere a E2.

**Mi crítica.** El alcance pedido es grande para una primera fase. Propongo nueve recortes (sección 2.3), entre ellos construir la puntuación numérica de confianza del evento, nunca de personas, y revisar su texto con el abogado en paralelo sin que bloquee la construcción (D-044 y D-054), dibujar la geocerca como círculo y no como polígono, no usar tiempo real ni mapas, y aplazar 17 de las 122 pruebas. Propongo también dividir el trabajo en nueve subetapas (1.0 a 1.8) con una puerta medible cada una, y adelantar el experimento de sincronización sin red, porque es la mayor incógnita técnica y bloquea el resto.

**Lo que necesito de usted.** Catorce aprobaciones, numeradas en la sección 11 y pedidas una por una. Las más urgentes son aprobar este plan, contratar a una persona técnica que revise lo crítico (sin ella no se entra en E1), crear la organización del repositorio y, tras comprobar el coste, el proyecto de Supabase en la organización existente.

**Qué puede salir mal.** Que no aparezca el revisor técnico, que no exista entidad jurídica ni dominio antes de grabar placas, que el iPhone pese más de lo esperado entre los trabajadores, y que el motor de sincronización falle en Safari. La sección 10 dice cómo se mide cada uno.

Los términos técnicos se explican en el anexo B.

## 2. Alcance de la fase 1

### 2.1 Qué entra

| Bloque | Qué se construye | Por qué entra | Pruebas principales |
|---|---|---|---|
| Núcleo multi-tenant | Cliente (tenant), sedes, zonas, trabajadores, cuentas y cinco roles. El `tenant_id` sale solo del claim firmado de la sesión, leído por una única función auxiliar. RLS en cada tabla, con prueba de aislamiento entre dos tenants | Sin aislamiento no se puede tener datos reales de nadie (CLAUDE.md, sección 4) | L1-S-14 a S-18, S-29 |
| Libro inmutable | Cadena SHA-256 por tenant calculada en el servidor, solo inserción, UPDATE, DELETE y TRUNCATE revocados y rechazados por trigger, verificador de la cadena, lotes con árbol de Merkle | Es la promesa central del producto | L1-S-19 a S-22, O-04, R-05, R-09 |
| Sellado RFC 3161 básico | Cada lote envía su raíz a una autoridad de sellado externa. Se propone como adelanto de E1 y como subetapa separable (1.2b) | Sin un tercero que ancle el tiempo, la cadena solo prueba coherencia interna [R, panorama competitivo] | L1-S-36 |
| Dispositivos y kill switch | Alta con código de un solo uso, clave propia del dispositivo, estados pendiente, activo y revocado, revocación con rechazo inmediato en servidor y orden de borrado local | Es el control contra el móvil robado o prestado | L1-S-23 a S-25, F-31 |
| Verificador de la placa | Comprobación en el servidor del mensaje SDM de la NTAG 424 DNA, reimplementada desde las notas de NXP, sin copiar código AGPL ni GPL | Sin verificador la placa es una pegatina | L1-S-01 a S-06, S-08, S-39 |
| L1 con modelo C | Fichar entrada y salida con placa y móvil Android, emparejado de jornada, alertas, correcciones por adición, política de tres niveles como datos versionados, trabajadores temporales con caducidad, texto informativo | Es el caso de uso que se valida con clientes | L1-F, L1-O, L1-S restantes |
| Sin red | Cola local cifrada, envío idempotente, ancla de tiempo y calidad del tiempo. Experimento de tres días entre PowerSync y cola propia antes de elegir | Es el diferencial y la mayor incógnita técnica | L1-O-01 a O-14, experimento 1.4 |
| Informe y exportación | Informe de presencia con nivel de garantía y motivos, CSV del periodo, paquete verificable con verificador independiente. OpskrOn suma eventos y no calcula nómina | El cliente necesita llevarlo a su gestoría | L1-F-24, F-25, R-07 |
| Panel mínimo | Supervisor: quién está dentro, cola de revisión y correcciones. Dispatcher: cobertura de solo lectura. Administrador: dispositivos, trabajadores y exportación | Sin panel, el supervisor no puede resolver una entrada sin salida | L1-F-32, U-04, R-06 |
| Datos del piloto | Etiquetas y rasgos técnicos con consentimiento, sin contenido bruto (sección 2.5) | Conserva la opción de evaluar y mejorar más adelante | Revisión de registros, CA-L1-15 |

### 2.2 Qué queda fuera

Quedan fuera L2 a L6, los modelos de captura distintos del C, el hardware a medida, la capa de IA y su pasarela (la nota de diseño la sitúa después y solo se adelanta el registro de datos), otros sectores y países, el cobro y la facturación, la consola de superadministración, notificaciones por correo o push, y el contenedor nativo para iPhone. La lectura en voz alta y el dictado de voz tampoco entran: la nota de diseño sitúa el dictado en E2 y L1 no lee instrucciones al operario.

### 2.3 Críticas al alcance y recortes propuestos

**Nota del 29-11-2026 (D-064).** Estos recortes ordenaban el trabajo para llegar antes a un piloto. El propietario ordenó construir todo el alcance, de modo que dejan de ser un límite: lo que aquí se aplaza se construye en paralelo en cuanto lo permitan sus dependencias técnicas. El recorte 8 se levanta por completo, porque la guía de la AEPD leída hoy dice que es ilícito imponer el móvil personal para geolocalizar y la alternativa debe existir desde el primer piloto.

El alcance pedido cabe en una fase solo si se recorta lo que no sostiene la promesa de evidencia. Estos son los recortes que propongo, con su razón. Necesitan su aprobación (aprobación 8).

| N.º | Recorte | Razón | Efecto en las pruebas |
|---|---|---|---|
| 1 | **Sin puntuación numérica de confianza.** El evento lleva su nivel de garantía y una lista de motivos legibles, nunca un número ni un orden entre trabajadores. La tasa de revisiones se mide por zona y dispositivo | La nota de IA exige un dictamen jurídico antes del peldaño A0, porque una puntuación sobre personas puede acercarse al alto riesgo del anexo III del Reglamento de IA [V, nota de diseño de IA]. El propietario confirmó la política de IA que no evalúa personas | L1-F-14 pasa de «banda» a «nivel y motivos». L1-S-34 se mantiene |
| 2 | **Geocerca circular**, con centro y radio, y no polígono | Evita mapas, MapLibre y editor de polígonos en E1. El polígono se guarda en el modelo para E2 | Sin cambio: L1-O-12 funciona igual |
| 3 | **Sin Realtime ni mapas.** El panel se refresca por consulta periódica | Supabase Realtime con RLS y canal por tenant exige pruebas de carga que no aportan al piloto [R, informe A] | L1-R-06 se mide con consulta |
| 4 | **Editor de política mínimo.** Los tres niveles existen como datos, con un formulario simple. Sin vista previa de impacto ni UI por sede | L1-F-20 y F-21 son P1 y se cubren con el motor. La vista previa es comodidad | Se aplaza L1-F-19 |
| 5 | **Sin tabla `empresa`.** Un tenant por empresa responsable | Evita decidir la multiempresa, decisión abierta nº 9 de L1 | Ninguno |
| 6 | **Sin consola de superadministración ni cobro.** Las operaciones de plataforma van por funciones auditadas y guiones | Refine y Stripe son posteriores al MVP [R, informe E] | Ninguno |
| 7 | **Sin otros métodos de presencia en la práctica**, pero con la interfaz común y una segunda implementación mínima, el QR fijo (modelo A, nivel G1) | Una interfaz con una sola implementación no demuestra que sea intercambiable. Es barato y da una vía a quien tiene iPhone. **Es una adición que usted decide** | Si se aprueba, L1-S-10 entra como prueba documentada de riesgo abierto |
| 8 | **El piloto corre en paralelo al registro actual del cliente.** La alternativa obligatoria al móvil personal (decisión 6 de L1) y el modelo D se difieren a E2 | El estatuto exige alternativa si no se puede imponer el móvil personal [R, informe de L1]. Resolverlo en E1 duplica el alcance | Se aplazan L1-D-08 a D-11 y L1-O-17 |
| 9 | **Aplazar 17 de las 122 pruebas** y las funciones que las motivan (sección 5.3) | Dependen de modelos, terminales o funciones que quedan fuera | Se documentan en la tabla de la sección 5.3 |

Otras dos críticas no son recortes sino avisos. Primero, el panel de supervisor necesita un «esperado» para comparar con lo presente (L1-F-32), y los cuadrantes son L4. Propongo que en E1 el esperado sea una lista simple por sede y día de la semana, dentro de la política. Segundo, la verificación independiente del paquete para la Inspección (L1-F-25) exige publicar y probar un verificador que hoy no existe, y publicarlo con licencia permisiva o mantenerlo cerrado es una decisión pendiente de la nota K (verificador abierto o cerrado).

### 2.4 Qué es el piloto

Es una prueba controlada de tres a cinco clientes, con trabajadores voluntarios y consentimiento, con datos reales solo después de que el abogado revise el texto informativo y el contrato de encargo (aprobación 11, tarea paralela que no bloquea la construcción; D-044). El criterio comercial del plan de negocio, que dos de tres clientes superen el 80 por ciento de adopción semanal y que al menos uno pague, es [NV] y se mide aparte de los criterios técnicos. Antes de entrar en E1 siguen vigentes las puertas de la etapa E0: hipótesis V1 a V5 favorables, entidad y contratos mínimos, y plan de base de datos aprobado.

### 2.5 Datos del piloto

Se aplica la sección 8 de la nota de IA, reducida a lo que L1 produce. No se guarda contenido bruto de nadie fuera del libro.

| Señal | Origen | Para qué | Retención |
|---|---|---|---|
| Resultado de la revisión del supervisor (confirmado, falso positivo, motivo) | Cola de revisión | Evaluar reglas de integridad más adelante | Como el evento |
| Motivos, versión de reglas, calidad del tiempo, nivel de garantía, dispositivo y navegador | Libro | Reproducir y auditar | Como el evento |
| Tasa de lecturas fallidas por plataforma y marca de móvil | Registro técnico agregado | Decidir el contenedor nativo | [por definir] |
| Tiempos de confirmación y de sincronización | Registro técnico agregado | Calibrar umbrales de L1-R | [por definir] |

El consentimiento del trabajador es una base frágil por el desequilibrio laboral [V, AEPD según la nota de IA], de modo que la base principal es el tratamiento del cliente con información previa, y el uso adicional para evaluar o mejorar exige una cláusula del abogado. Al arranque no se entrena con datos de clientes (anexo A).

## 3. Nota de descubrimiento de la fase

Esta nota cumple la regla de descubrimiento antes de construir (CLAUDE.md, sección 9). Resume lo que ya existe, la licencia leída y la decisión. Los detalles y las fuentes están en los informes enlazados. Las licencias marcadas [V] se leyeron en el archivo LICENSE o en el registro del paquete durante el descubrimiento previo, no se han releído hoy, y toda fecha de actividad es [NV] porque la API de GitHub no estaba disponible.

| Capacidad | Qué existe | Licencia | Decisión | Informe |
|---|---|---|---|---|
| Pruebas de aislamiento | pgTAP y `supabase test db`, helpers de Basejump, Advisors de Supabase | PostgreSQL [V], MIT [V], MIT [V], PostgreSQL [V] | **Adoptar** las tres primeras, **adaptar** copiando los helpers de Basejump. **Construir** el generador de pruebas por tabla | [D](descubrimiento/D_seguridad_calidad_devops.md) |
| Autenticación y claims | Supabase Auth con el Custom Access Token Hook. Kits SaaS como Basejump, Makerkit Lite y BoxyHQ | Servicio de Supabase. MIT y Apache-2.0 [V] | **Adoptar** el hook. Los kits solo como referencia de esquema | [E](descubrimiento/E_plataforma_servicios_futuros.md) |
| Libro inmutable | Cadena SHA-256 en SQL con pgcrypto. immudb, Trillian, Tessera, Rekor | Sin dependencia. BSL 1.1 [V], Apache-2.0 [V] | **Construir** en SQL. **Descartar** immudb por BSL y el resto por encaje | [B](descubrimiento/B_offline_nfc_ledger.md) |
| Sellado de tiempo | RFC 3161 con FreeTSA, o un prestador cualificado eIDAS. pkijs para el cliente. OpenTimestamps | Servicio, cuyas condiciones no se leyeron [NV]. BSD-3-Clause [V]. LGPL-3.0 [V] | **Adoptar** FreeTSA solo para pruebas y piloto, con segunda autoridad. **Adaptar** pkijs. Prestador cualificado como opción de pago | [B](descubrimiento/B_offline_nfc_ledger.md) |
| Colas y tareas | pgmq y pg_cron, integrados en Supabase | Licencia PostgreSQL y permisiva [V] | **Adoptar** para sellado, verificación periódica y alertas | [B](descubrimiento/B_offline_nfc_ledger.md) |
| Verificador SDM | hamza-arshad/ntag424-dna-verify, nfc-developer/sdm-backend. Los paquetes `ntag424` de npm y Sphragis. Librería `aes-cmac` | Apache-2.0 [V], MIT [V]. AGPL-3.0 [V], GPL-3.0 [V]. MIT [V] | **Construir** la lógica desde AN12196 y AN10922. **Adaptar** las dos permisivas como referencia para contrastar resultados. **Descartar** las dos copyleft: ni se copian ni se abren durante la escritura. Revisar `aes-cmac` antes de adoptarla | [B](descubrimiento/B_offline_nfc_ledger.md), [fuentes NXP](descubrimiento/FUENTES_NXP.md) |
| Provisión de placas | ntag424-pcsc con pyscard. libnfc. nfc-pcsc | MIT [V] (beta, probada solo con simulador [V]), LGPL-2.1 [V]. LGPL-3.0 [V]. MIT [V] | **Adaptar** ntag424-pcsc tras probarlo con lector y placas reales. **Adoptar** pyscard como dependencia. **Descartar** libnfc. **Evitar** nfc-pcsc por abandono | [B](descubrimiento/B_offline_nfc_ledger.md) |
| Sincronización sin red | PowerSync, Dexie con cola propia, ElectricSQL, RxDB, WatermelonDB, Zero, Dexie Cloud | Apache-2.0 en repositorios [V] y FSL en páginas comerciales [R]. Apache-2.0 [V]. Apache-2.0 [V]. Núcleo Apache-2.0 [V]. MIT [V] | **Experimento** de tres días entre PowerSync y cola propia sobre Dexie. **Descartar** WatermelonDB para PWA, Zero, Replicache, Dexie Cloud y Automerge. **Vigilar** Electric y RxDB | [B](descubrimiento/B_offline_nfc_ledger.md) |
| PWA y criptografía local | Serwist, WebCrypto con claves no exportables, `navigator.storage.persist()` | MIT [V]. Estándar | **Adoptar** | [B](descubrimiento/B_offline_nfc_ledger.md) |
| Interfaz del panel | shadcn/ui con `dashboard-01`, TanStack Table, Recharts, next-intl, pdfmake | MIT [V] todas. Vigencia de pdfmake sin leer [NV] | **Adoptar**. Marca blanca y mapas **aplazar** | [A](descubrimiento/A_dashboards_ui.md) |
| Pruebas y seguridad | Playwright, Lighthouse CI, gitleaks, OSV-Scanner, Semgrep CE, zizmor, license-report, CycloneDX, ZAP, Strix | Apache-2.0, MIT y Apache-2.0 [V]. Motor de Semgrep LGPL-2.1 [V] y reglas con licencia propia a revisar [V] | **Adoptar**. Strix como ronda informativa con tope. Carga con pgbench y guiones propios, no k6 (AGPL) hasta consulta legal | [D](descubrimiento/D_seguridad_calidad_devops.md) |
| Errores y registros | Sentry con filtros de privacidad | SDK MIT [V]. Autoalojado FSL [V] | **Adoptar** el servicio en región UE, con revisión legal previa al piloto | [D](descubrimiento/D_seguridad_calidad_devops.md) |
| Propiedad del hardware y datos | Modelo mixto | No aplica | Se adopta como preferencia confirmada (anexo A) | [K](descubrimiento/K_modelos_de_propiedad.md) |
| Hardware de lectura | NTAG 424 DNA en pegatina y disco antimetal. Lectores uTrust 3700 F, ACR122U y ACR1252U | Chip verificado contra NXP [V]. Compatibilidad de lectores sin verificar [NV] | **Comprar** lote mínimo y probar dos lectores antes de pedir más | [Estudio de hardware](estudios_sector/hardware_estudio_exhaustivo.md) |

Qué hay que **construir** porque no existe hecho: el libro y su verificador, el generador de pruebas de aislamiento por tabla, el verificador SDM y la herramienta de provisión con claves diversificadas, el registro inmutable de acciones de administración, la tabla de módulos por tenant y la lógica de política versionada. El informe L (software libre para IA) no aporta nada a esta fase porque la pasarela de IA queda fuera.

**Límites de la nota.** La compatibilidad real de cada lector con NTAG 424 DNA, el soporte de Web NFC en Samsung Internet, el comportamiento de iPhone y la licencia exacta del servicio PowerSync no están respaldados por fuentes primarias. Se resuelven en 1.3 y 1.4.

## 4. Arquitectura de la base de datos

### 4.1 Un proyecto de Supabase en la organización existente

La organización de Supabase del propietario tiene plan Pro y ocho proyectos de otros usos, ninguno de OpskrOn [V, consulta de hoy con la herramienta de Supabase]. Siete están en `eu-west-1` y uno en `eu-west-2`. El proyecto de OpskrOn no existe. Crear uno cuesta dinero y exige aprobación expresa del propietario, y esa aprobación (la número 3) solo se pide después de comprobar el coste. La lista de herramientas de Supabase de esta sesión no incluye una consulta de coste [V], de modo que el coste se comprueba en el panel de la organización o en la página de precios de Supabase y el propietario lo confirma por escrito antes de crear nada.

**Propuesta.** Un solo proyecto ahora, que actúa como desarrollo e integración y contiene solo datos sintéticos. Las pruebas de cada cambio corren en una base local efímera (la CLI de Supabase en la integración continua), que no cuesta nada en la nube. El proyecto de producción es un segundo proyecto que se crea en la subetapa 1.8, con su propia aprobación (la número 12) y su comprobación de coste. La razón es crítica: el libro tiene retención legal de cuatro años [V, art. 34.9 ET], y datos reales de trabajadores no deben convivir con restauraciones, borrados y experimentos de desarrollo. Como las migraciones viven en git, recrear el esquema en producción es una operación repetible. La alternativa es usar Supabase Branching sobre un único proyecto, con ramas persistentes para desarrollo y producción. Existe en la documentación oficial [V], pero su coste por rama en el plan no se leyó [NV]. Si el propietario prefiere un solo proyecto, el plan sigue siendo válido con Branching, y la pérdida es aislamiento entre datos reales y de pruebas.

### 4.2 Región

La región debe estar en la UE. `eu-west-2` corresponde a Londres [R], que está fuera de la UE, de modo que no se usa. Entre las regiones de la UE, `eu-west-1` (Irlanda [R]) coincide con siete de los proyectos actuales y `eu-central-1` (Fráncfort [R]) es otra candidata. La elección final es del propietario junto con la comprobación de coste, y el alojamiento de la PWA y de las funciones de borde debe ir también en la UE. El plan de Vercel (uso comercial, región) no está verificado [NV].

### 4.3 Esquemas por capas

![Capas de la base de datos de la fase 1](diagramas_fase1/arquitectura_capas_bd.svg)

| Esquema | Contenido | Quién accede |
|---|---|---|
| `app` | Funciones auxiliares: `app.current_tenant_id()` y la lectura del rol y del ámbito. Es la única vía al claim | Todas las políticas |
| `core` | Cliente, sedes, zonas, trabajadores y sus datos personales, cuentas y roles, dispositivos, política, módulos, aceptación de condiciones | Lectura con RLS para los clientes autenticados |
| `ledger` | Evento, contadores vistos, ancla de tiempo, lote sellado, cabeceras externas, auditoría de administración, aceptación del texto informativo | Sin acceso directo desde la API: solo funciones |
| `l1` | Placas, pases temporales, posición del evento, correcciones, jornada derivada, alertas, exportaciones | Lectura con RLS. Escritura por funciones |
| `secure` | Claves maestras derivadas y material criptográfico de placas y de firma del servidor | Ningún rol de cliente. Solo funciones `SECURITY DEFINER` |

Los esquemas por línea siguen el patrón de `l1` (`l2`, `l3` y así), de modo que añadir una línea no toca `core` ni `ledger`. La capa a la que pertenece el motor inmutable, decisión abierta de CLAUDE.md, se resuelve en la sección 7.

### 4.4 Tablas principales

El vocabulario es neutro: sede, zona, trabajador, evento. Toda tabla de negocio lleva `tenant_id`. Se parte del modelo conceptual de `03_datos_y_seguridad.md` de L1 con el recorte de la tabla `empresa`.

| Esquema | Tablas | Notas |
|---|---|---|
| `core` | `tenant`, `sede`, `zona`, `trabajador`, `trabajador_pii`, `rol_usuario`, `dispositivo`, `clave_dispositivo`, `codigo_alta`, `politica_plantilla`, `politica_tenant`, `politica_sede`, `texto_informativo`, `modulo_tenant`, `aceptacion_tos`, `acceso_lectura`, `sesion_soporte`, `registro_seguridad` | `trabajador` solo lleva un seudónimo. Los datos personales viven cifrados en `trabajador_pii` con clave por trabajador |
| `ledger` | `evento` (particionada por mes, solo inserción), `contador_visto`, `ancla_tiempo`, `lote_sellado`, `cabecera_externa`, `auditoria_admin`, `aceptacion_texto` | Todas de solo inserción, con REVOKE y trigger |
| `l1` | `placa`, `pase_temporal`, `evento_posicion`, `solicitud_correccion`, `jornada`, `alerta`, `exportacion` | `evento_posicion` es borrable a los 90 días [NV]. `jornada` se deriva en el servidor |
| `secure` | `clave_maestra_tenant`, `clave_firma_servidor`, `clave_placa_derivada` | Sin permisos para roles de API |

### 4.5 Escritura por funciones del servidor

Ningún cliente inserta ni actualiza tablas directamente. Cada escritura pasa por una función con ruta de búsqueda fija que valida el esquema de entrada, comprueba el claim, el estado del dispositivo y la firma, y calcula el hash en el servidor. Las funciones de ingestión de eventos aplican límites de tamaño y ritmo por dispositivo (L1-S-32). El cliente envía un `event_id` como clave de idempotencia y nunca el `tenant_id` como dato de confianza. Una persona técnica revisa cada función `SECURITY DEFINER` (sección 8).

### 4.6 Migraciones, entornos y copias de seguridad

**Migraciones.** Cada cambio de esquema es un archivo versionado en git, con sus políticas RLS y su prueba pgTAP en el mismo cambio. Solo avanzan hacia delante. No se toca producción desde el panel de Supabase ni con SQL suelto: las herramientas de los agentes pueden aplicar migraciones en desarrollo, y producción recibe solo las que pasa la integración continua con aprobación humana (puertas 12 y 13).

**Entornos.**

| Entorno | Dónde | Datos | Para qué |
|---|---|---|---|
| Local | CLI de Supabase en el ordenador de desarrollo | Sintéticos | Desarrollo y pruebas rápidas |
| Integración continua | Base efímera por cambio | Sintéticos de dos tenants | Nivel A de pruebas |
| Desarrollo | Proyecto de Supabase de la aprobación 3 | Sintéticos | Pruebas completas del nivel B, previsualizaciones |
| Producción | Segundo proyecto, aprobación 12 | Reales con consentimiento | Piloto |

**Copias de seguridad.** Supabase hace copias diarias, con siete días de retención en el plan Pro [V, documentación de Supabase leída durante el descubrimiento]. No incluyen los objetos de Storage y eliminar el proyecto elimina también sus copias [V]. Como la retención legal es de cuatro años, se añade un volcado cifrado programado a otro proveedor y cuenta en la UE (destino [por definir]), con la clave de cifrado en poder de dos personas, y una copia externa de las cabeceras de la cadena. La recuperación a un instante (PITR) queda en observación hasta el primer cliente de pago [NV]. El ensayo de restauración con verificación del libro se hace al cerrar 1.2 y de nuevo en 1.8 (L1-S-22, L1-R-09).

## 5. Estrategia de pruebas en dos niveles

### 5.1 Nivel A: pruebas rápidas en cada cambio

Corren en la integración continua en cada cambio y deciden si se puede fusionar. Son deterministas: dan el mismo resultado cada vez. Las herramientas con IA, como Strix o la revisión asistida, aportan señal y no bloquean solas.

| Bloque | Qué comprueba | Herramienta | Bloquea |
|---|---|---|---|
| A1 | Formato, tipos y análisis de estilo | TypeScript, ESLint | Sí |
| A2 | Secretos en el cambio y en el historial | gitleaks | Sí |
| A3 | Vulnerabilidades altas o críticas con arreglo y licencias prohibidas (AGPL, SSPL, GPL, sin licencia) | OSV-Scanner, license-report con lista de permitidas | Sí |
| A4 | Análisis estático y seguridad de los propios workflows | Semgrep CE (severidad alta), zizmor, acciones fijadas por SHA | Sí |
| A5 | Pruebas unitarias: vectores del verificador SDM, serialización canónica, hash, emparejado de jornada, reglas de política | Ejecutor del proyecto | Sí |
| A6 | pgTAP de aislamiento: toda tabla de negocio con RLS y política, dos tenants, cinco roles, claim ausente, caducado o ajeno, `tenant_id` forjado. Advisors de Supabase sin hallazgos nuevos | `supabase test db`, Advisors | Sí |
| A7 | pgTAP del libro: UPDATE, DELETE y TRUNCATE rechazados para todos los roles, hash calculado en servidor, secuencia sin huecos | `supabase test db` | Sí |

La puerta para fusionar es: A1 a A7 en verde, revisión humana obligatoria en cambios de RLS, libro, criptografía y autenticación (`CODEOWNERS` y ramas protegidas), y plan aprobado más decisión registrada (puertas 12 y 13 del informe D). El **objetivo de duración** es [por definir]: se mide la primera ejecución completa en 1.0, y si resulta largo se paraleliza. No se acepta quitar una puerta para acortarlo.

### 5.2 Nivel B: pruebas completas antes de cada subetapa y de E1

Corren sobre el entorno de desarrollo con datos sintéticos, antes de cerrar cada subetapa y antes de proponer la entrada al piloto. Guardan evidencia en las hojas de resultados del plan de L1, sección 10.

| Bloque | Qué comprueba | Cómo |
|---|---|---|
| B1 | Extremo a extremo con red: fichar, corregir, revocar, exportar | Playwright |
| B2 | Extremo a extremo sin red: modo avión, reinicio, corte durante la subida, duplicados | Playwright con fallos de red inyectados y un simulador de dispositivos |
| B3 | Carga y rendimiento: 500 eventos tras una semana sin red, 500 tenants sintéticos, contención de la cadena, panel con 12 meses, peso de la PWA | pgbench y guiones propios, Lighthouse CI |
| B4 | Seguridad dinámica: ZAP contra la previsualización, ronda de Strix informativa con tope y datos sintéticos, y los ataques de L1-S | ZAP, Strix, guiones |
| B5 | Dispositivos reales y placas físicas | Móviles Android reales, un iPhone, lectores y placas |
| B6 | **Manipulación del libro y restauración de copia**: alterar una fila como propietario y comprobar que la verificación lo detecta, y restaurar una copia y comprobar la cadena | Guion propio y verificador |
| B7 | Usabilidad y accesibilidad con trabajadores de una sede piloto | Sesiones con consentimiento, sin grabar caras |
| B8 | Revisión técnica humana y legal de lo crítico | Lista de comprobación de la sección 8 |

### 5.3 Las 122 pruebas de L1 mapeadas

De las 122, **105 entran en la fase 1 y 17 se aplazan.** El mapa dice cuáles se automatizan, cuáles son manuales y quién responde. «Agentes» escriben y ejecutan lo automatizado. «Propietario» y «persona de confianza» ejecutan lo que exige manos y dispositivos. «Revisor» es la persona técnica de la aprobación 6.

| Bloque | En fase 1 | Automatizadas | Manuales con dispositivos o placas | Manuales con personas | Aplazadas | Responsable |
|---|---|---|---|---|---|---|
| F funcionales (34) | 30 | 28: F-01 a F-06, F-09 a F-18, F-20 a F-24, F-26 a F-28, F-31 a F-34 | F-29 | F-25 (el Revisor ejecuta el verificador fuera de OpskrOn) | F-07, F-08, F-19, F-30 | Agentes. Revisor en F-25 |
| O sin red (17) | 14 | 12: O-01, O-03, O-04, O-05, O-07 a O-14 | O-02, O-06 (reinicio real) | | O-15, O-16, O-17 | Agentes. Propietario en O-02 y O-06 |
| S seguridad (41) | 36 | 31: S-01 a S-06, S-08, S-09, S-13 a S-26, S-29 a S-34, S-36, S-37, S-39 | S-07, S-12, S-38, S-40, S-41 | | S-10, S-11, S-27, S-28, S-35 | Agentes. Revisor firma S-01 a S-06 y S-14 a S-22 |
| U usabilidad (10) | 9 | | | 9: U-01 a U-04, U-06 a U-10 (U-06 mezcla análisis automático y revisión) | U-05 | Propietario con el cliente piloto |
| D dispositivos (11) | 7 | | 7: D-01 a D-07 | | D-08 a D-11 | Propietario y persona de confianza |
| R rendimiento (9) | 9 | 7: R-03 a R-09 | 2: R-01, R-02 (medidos en móviles reales) | | | Agentes. Propietario en R-01 y R-02 |
| **Total (122)** | **105** | **78** | **17** | **10** | **17** | |

Se aplazan por depender de funciones recortadas (F-07 y F-08 de desplazamiento y pausas, F-19 vista previa, F-30 modelo G con reserva normativa), de otros modelos de captura (S-11, D-08 a D-11, O-17), de analíticas de comportamiento que esperan a E2 y al dictamen (S-27, S-28, S-35), de la copia local del portal y de la corrección sin red (O-15, O-16) y del asistente de arranque (U-05). **S-10** (QR fijo fotografiado) solo entra si se aprueba el recorte 7. Los resultados esperados «Detecta» y «Parcial» de S se miden como en el plan de L1: una prueba «Detecta» que no detecta es un fallo de producto.

### 5.4 Trazabilidad de bloques de prueba a subetapas

● el bloque se introduce en esa subetapa. ○ se repite.

| Bloque | 1.0 | 1.1 | 1.2 | 1.3 | 1.4 | 1.5 | 1.6 | 1.7 | 1.8 |
|---|---|---|---|---|---|---|---|---|---|
| A1 a A4 | ● | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| A5 unitarias | | | ● | ○ | | ○ | ○ | | ○ |
| A6 RLS | | ● | ○ | ○ | | ○ | ○ | ○ | ○ |
| A7 libro | | | ● | ○ | | ○ | ○ | | ○ |
| B1 E2E con red | | | | ● | | ○ | ○ | ○ | ○ |
| B2 E2E sin red | | | | | ● | ○ | | | ○ |
| B3 carga | | | ● | | | ○ | ○ | ○ | ● |
| B4 seguridad dinámica | | | | ● | | ○ | ○ | | ○ |
| B5 dispositivos reales | | | | ● | ○ | ○ | | | ○ |
| B6 libro y restauración | | | ● | | | | ○ | | ○ |
| B7 usabilidad | | | | | | ● | ○ | ○ | ○ |
| B8 revisión humana | | ● | ● | ● | | ○ | ○ | ○ | ● |

Asignación de las 105 pruebas a la subetapa donde deben pasar por primera vez:

| Subetapa | Pruebas |
|---|---|
| 1.0 | S-37 |
| 1.1 | S-14, S-15, S-16, S-17, S-18, S-29 |
| 1.2 | O-04, S-19, S-20, S-21, S-22, S-32, S-36 (si se aprueba 1.2b), R-05, R-09 |
| 1.3 | S-01 a S-06, S-08, S-23 a S-26, S-39, F-28, F-29, F-31 |
| 1.4 | Criterios propios del experimento (sección 6) |
| 1.5 | F-01 a F-06, F-09 a F-18, F-20 a F-22, F-27, F-33, F-34, O-01 a O-03, O-05 a O-14, S-07, S-09, S-12, S-13, S-31, S-33, S-34, S-38, S-40, S-41, D-01 a D-07, R-01 a R-03, U-01, U-02, U-03, U-09 |
| 1.6 | F-23 a F-26, S-30, R-07, U-08, U-10 |
| 1.7 | F-32, R-06, U-04, U-06, U-07 |
| 1.8 | R-04, R-08 y repetición completa de todo lo anterior |

## 6. Subetapas, entregables y puertas

![Subetapas de la fase 1 y sus puertas](diagramas_fase1/subetapas_y_puertas.svg)

Propongo nueve subetapas, no ocho, porque el flujo de L1 (1.5 y 1.6) y el experimento sin red (1.4) merecen puertas separadas. Los tamaños son relativos y [NV]: pequeña, mediana o grande. No doy fechas, porque el inicio depende de las aprobaciones, y la duración real se calibra con lo que mida 1.0 y 1.1. Ninguna subetapa empieza sin la puerta de la anterior, con la excepción de 1.4.

**1.0 Repositorio e integración continua. Tamaño: pequeño.**
Entregables: organización `kanten-ops` en GitHub (aprobación 2) y repositorio con ramas protegidas y `CODEOWNERS`, integración continua con los bloques A1 a A4, archivo de decisiones de arquitectura (hoy no hay un archivo de historial en el repositorio [V, búsqueda]), inventario de licencias y SBOM, esqueleto Next.js como PWA con Serwist y next-intl en castellano, y compra del hardware en curso.
Puerta: un cambio de prueba que introduce un secreto, una dependencia AGPL y un error de tipos falla en la integración continua con el mensaje esperado (L1-S-37), y se registra la duración del nivel A.

**1.1 Núcleo multi-tenant y RLS. Tamaño: mediano.**
Entregables: proyecto de desarrollo (aprobación 3), esquemas `app`, `core` y `secure`, hook de claims con `tenant_id`, rol y ámbito, cinco roles, MFA para administradores, sesión de soporte con motivo y consentimiento, y el generador de pruebas de aislamiento por tabla.
Puerta: cero filas cruzadas en cada tabla con los cinco roles y dos tenants (L1-S-14 a S-18, S-29), Advisors sin hallazgos nuevos, y el revisor ha leído hook, función auxiliar y políticas y firma.

**1.2 Libro inmutable. Tamaño: grande.**
Entregables: `ledger` completo, función de ingestión con bloqueo por tenant, cadena por tenant y cadena firmada por dispositivo, triggers y REVOKE, verificador de la cadena, lotes con árbol de Merkle, copia externa de cabeceras y registro inmutable de administración. **1.2b (opcional, aprobación 7):** cliente RFC 3161 y sellado por lote con una autoridad externa más una segunda de respaldo.
Puerta: cero modificaciones aceptadas, una alteración hecha como propietario en el entorno de pruebas se detecta, la restauración de una copia verifica la cadena (L1-S-19 a S-22), duplicados cero (L1-O-04), y la contención se mide (L1-R-05, R-09). El sellado cumple L1-S-36.

**1.3 Dispositivos, verificador y provisión. Tamaño: grande.**
Entregables: alta con código de un solo uso, clave ECDSA P-256 no exportable, revocación y modos del kill switch, verificador SDM en el servidor con vectores de NXP, derivación de claves por UID, estados y épocas de placa, y herramienta de provisión con lector USB que obtiene claves derivadas del servidor sin guardar la maestra.
Puerta: los vectores de AN12196 y AN10922 pasan, el verificador coincide con dos implementaciones de contraste fieles a NXP (sdm-backend, MIT, y un guion propio con `cryptography`; `ntag424-dna-verify` no sirve, ver D-039), las placas reales se provisionan y se verifican, al menos un lector ejecuta el flujo completo, y el revisor firma verificador y derivación (L1-S-01 a S-06, S-08, S-23 a S-26, S-39).

**1.4 Experimento sin red. Tamaño: pequeño, tres días.** Puede empezar al cerrar 1.1, en paralelo a 1.2 y 1.3, porque es la mayor incógnita y bloquea 1.5.
Protocolo (aprobación 4): en Android con Chrome, en iPhone con la PWA instalada y en iPhone sin instalar, crear 50 eventos sin red, recargar, cerrar y reabrir, y subir sin duplicados ni pérdidas. Además, dos pestañas, borrar datos del sitio, reinicio del móvil, cifrado de la cola con clave no exportable y su coste, y subida mediante la función de ingestión de 1.2. Se compara PowerSync con la cola propia sobre Dexie con el mismo protocolo.
Criterios de decisión: cero pérdidas y cero duplicados en las tres plataformas, recuperación tras recarga, coste de cifrado aceptable, licencia del servicio PowerSync confirmada por escrito con copia del LICENSE, y **carga operativa**: PowerSync exige un servicio adicional fuera de Supabase [R], algo que un equipo sin personal técnico debe valorar. Hipótesis [NV]: L1 baja poco (política, sedes, su propio registro) y sube eventos de solo inserción, de modo que la cola propia puede bastar en E1, y PowerSync ganaría valor con L2 a L4. Si Android pasa y iPhone falla, se adopta para Android y iPhone queda degradado hasta E2.
Puerta: informe del experimento con la decisión, registrada en el archivo de decisiones.

**1.5 Flujos de L1: fichaje y jornada. Tamaño: grande.**
Entregables: interfaz común de métodos de presencia con el modelo C (y el QR fijo si se aprueba), lectura de la placa, cola local cifrada, ancla de tiempo, emparejado de jornada en el servidor, alertas, correcciones por adición con segunda aprobación, política de tres niveles como datos versionados con suelos de plataforma, trabajadores temporales con caducidad y autorizante, texto informativo con aceptación, geocerca circular evaluada en local, y registro de rechazos.
Puerta: las 59 pruebas asignadas a 1.5 pasan, con las P1 sin excepción y las P2 pasadas o abiertas con su razón, cero pérdidas en 200 ciclos sin red, mediana de toque a confirmación de un segundo o menos (CA-L1-02, CA-L1-03, CA-L1-04).

**1.6 Informe, exportación, portal y texto. Tamaño: mediano.**
Entregables: informe de presencia con nivel de garantía y motivos, CSV del periodo con hash anotado en el libro, paquete verificable y verificador independiente, portal del trabajador (su registro y su copia), acceso de auditor temporal de solo lectura con caducidad, y enlaces de descarga con caducidad.
Puerta: el revisor valida un paquete con el verificador fuera de OpskrOn (CA-L1-11), L1-F-23 a F-26 y S-30 pasan, y la comprensión del texto informativo alcanza el 80 por ciento en las sesiones (L1-U-08).

**1.7 Panel mínimo. Tamaño: mediano.**
Entregables: supervisor (quién está dentro, cola de revisión, resolución de alertas), dispatcher (cobertura de solo lectura con «esperado» por sede y día) y administrador (dispositivos y revocación, trabajadores, CSV y temporales, exportaciones, plantilla de política limitada).
Puerta: L1-F-32, R-06, U-04, U-06 y U-07 pasan, un supervisor resuelve una alerta en menos de dos minutos en las sesiones, sin fallos graves de accesibilidad.

**1.8 Preparación del piloto y puerta de E1. Tamaño: mediano.**
Entregables: proyecto de producción (aprobación 12), copias externas y ensayo de restauración, ronda completa del nivel B, prueba de carga con 500 tenants, hojas de aceptación firmadas, kit del cliente (texto informativo, información a la representación, lista de subencargados), actas de préstamo del hardware, y recogida de datos configurada.
Puerta de E1: las 105 pruebas pasan o quedan documentadas como abiertas con su razón, los criterios CA-L1-01 a CA-L1-08 y CA-L1-11 cumplidos en banco, el revisor ha firmado todo lo crítico, el abogado ha revisado el texto y el encargo (aprobación 11, tarea paralela y solo para entrar con datos reales), y existen entidad, dominio y política de claves (aprobación 10). CA-L1-09, CA-L1-10 y CA-L1-12 a CA-L1-16 se miden durante el piloto.

## 7. Decisiones abiertas y propuestas

Cada fila es una propuesta [NV] con una puerta medible. Las que cambian el texto de `CLAUDE.md` o del Blueprint se registran en el archivo de decisiones y requieren la aprobación 9.

| Decisión | Propuesta | Puerta |
|---|---|---|
| **Orden de la cadena con eventos sin red en varios dispositivos** (CLAUDE.md, sección 12) | El orden del libro es el de recepción en el servidor, con secuencia sin huecos por tenant. La captura se refleja en `t_wall`, `t_mono`, `boot_id` y `time_quality`, y el informe ordena por hora estimada. Un evento antiguo ocupa la siguiente secuencia. Cada dispositivo firma además una cadena propia con su secuencia, que detecta huecos y reordenaciones en el dispositivo | Pruebas con vectores compartidos cliente y servidor y una prueba por propiedades con varios dispositivos simulados que entregan en orden aleatorio: la cadena del tenant se recalcula igual desde cero y los huecos del dispositivo se marcan. L1-O-13, L1-S-21 |
| **Cadena por tenant o por dispositivo** (decisión 4 de las transversales) | Ambas, con funciones distintas. La del tenant es la autoritativa y nunca es global entre tenants. La del dispositivo detecta pérdidas offline. Truncar la cola final no se detecta sin ancla externa, y por eso existe el sellado y la copia de cabeceras | Mismo que la fila anterior, más L1-S-36 si hay sellado |
| **PWA pura o contenedor nativo** (CLAUDE.md y decisión 2) | PWA pura en E1, con Android y Chrome como plataforma completa. Contenedor nativo para iPhone y atestación en E2, como ya dice el plan de verificación. WatermelonDB, que en PWA corre sobre LokiJS sin mantenimiento, se descarta del cliente. Esto enmienda la sección 3 de `CLAUDE.md` | Criterio numérico del piloto: proporción de iPhone entre los trabajadores y tasa de lecturas fallidas por plataforma (L1-D-01 a D-07). El umbral para activar el contenedor es [por definir] con los datos de V5 |
| **HMAC ligado a hardware en navegador** (CLAUDE.md, sección 12) | No es alcanzable en PWA, que no tiene atestación. Se sustituye por ECDSA P-256 con clave WebCrypto no exportable, registrada con código de un solo uso, con `attestation_level = ninguna` declarado. WebAuthn solo para el acceso de administradores. La clave ligada a hardware llega con el contenedor nativo. Sigue siendo MAC simétrico, y no firma, el mensaje de la placa (CMAC) | Pruebas de que la clave no se puede exportar, de alta, de revocación y de firma inválida tras revocación (L1-S-23 a S-25), y de detección de copia del perfil (L1-S-38, parcial) |
| **Capa del motor inmutable** (CLAUDE.md, sección 12) | El motor vive en un esquema propio, `ledger`, que por nombre de marca pertenece a Veritas, y Core solo lo llama por funciones. Así el código no depende de la discusión de marca | El propietario aprueba el nombre. Las pruebas A7 no cambian |
| **Contadores de la placa** (decisión 3) | Se rechazan los contadores ya vistos. Los no vistos y menores que el máximo se retienen y se revisan, porque dos móviles que tocan la misma placa sin red sincronizan en orden arbitrario y esto es normal. Los saltos hacia delante no penalizan. No se activa el límite de lecturas. Época de clave por placa. Si la tasa de revisiones resulta alta, se evalúa aceptar con marca cuando la hora anclada sea coherente con el orden del contador, tras el piloto | L1-S-01 a S-03, S-39 y O-13. La excepción al mínimo de NXP se registra con sus controles compensatorios y la firma el revisor |
| **Dominio grabado en la placa y custodia de claves** (decisión 6) | No se graba ningún lote de producción antes de que existan la entidad, un dominio dedicado registrado por varios años y la política de custodia escrita. Las placas del piloto usan un subdominio y una época de clave propios, reprovisionables, y se identifican como de piloto. La clave maestra por tenant se custodia en un almacén cifrado fuera de la base del libro (lugar [por definir]), con dos titulares y copia sellada | Aprobación 10. Prueba de reprovisión de una placa con cambio de época y de rechazo de la antigua |
| **Borrado de datos personales frente al libro** (decisión 1) | El libro lleva solo `worker_ref`. Los datos personales viven en `trabajador_pii` con clave por trabajador y se borran destruyendo la clave. La posición se guarda aparte con sal y solo su compromiso entra en el libro | Prueba en el entorno de desarrollo: destruir la clave de un trabajador y comprobar que la cadena sigue verificando. Dictamen del abogado antes de datos reales (aprobación 11) |
| **Motor de sincronización sin red** (decisión 7) | Se decide con el experimento 1.4 y sus criterios, incluida la carga operativa | Informe 1.4 |
| **Ley 5/2014 de Seguridad Privada** (decisión 5) | No afecta a L1. Se vigila al diseñar L2 y L6 | Ninguna en esta fase |

## 8. Seguridad por diseño

### 8.1 Amenazas principales y controles

El modelo completo de amenazas de L1 (T-L1-01 a T-L1-27) está en `03_datos_y_seguridad.md`. Esta tabla resume las que condicionan la fase y añade las de la propia construcción.

| Amenaza | Control de diseño | Prueba o puerta |
|---|---|---|
| Fuga entre clientes por RLS mal escrita o `tenant_id` forjado (T-L1-16, T-L1-17) | Claim emitido por el servidor, función única, RLS en toda tabla, pruebas generadas | L1-S-14 a S-18, puerta A6 |
| Alteración del libro por alguien interno (T-L1-15) | Sin permisos de escritura, trigger, doble control en producción, sello y copia externa de cabeceras, verificación periódica | L1-S-19 a S-22, B6 |
| Repetición, clonado o manipulación del mensaje de la placa (T-L1-02, 07, 09, 10) | MAC y contador verificados en servidor, claves diversificadas, época, sin límite de lecturas | L1-S-01 a S-06, S-39 |
| Móvil robado o prestado (T-L1-11, T-L1-18) | Clave no exportable, alta con código, revocación, retención de eventos previos | L1-S-23 a S-25, S-38 |
| Reloj manipulado sin red (T-L1-06) | Contador monótono, `boot_id`, ancla firmada, cuarentena por antigüedad | L1-O-05 a O-08, S-13 |
| Edición de horas por un supervisor (T-L1-13) | Corrección solo por adición con motivo, segunda aprobación, nadie revisa lo propio | L1-F-11 a F-13 |
| Vigilancia excesiva y puntuación injusta (T-L1-19, T-L1-23) | Posición solo al fichar, sin ranking ni puntuación numérica, revisión humana, política de IA que no evalúa personas | L1-F-34, S-31, S-34 |
| Dependencia comprometida (T-L1-26) | Versiones fijadas, análisis en cada cambio, SBOM | L1-S-37 |
| **Un agente de IA con credenciales de producción escribe donde no debe** | Los agentes no tienen acceso a producción. Las migraciones llegan por git y por integración continua con aprobación humana. El claim `service_role` nunca llega al cliente | Puerta 12, revisión de permisos de las herramientas |
| **Pérdida de las claves maestras de placas** | Custodia con dos titulares, copia sellada, ensayo de recuperación antes del primer lote | Aprobación 10 |
| **Cuenta del propietario o de la organización comprometida** | MFA en todas las cuentas de la organización de Supabase y de GitHub, ramas protegidas, secretos fuera del repositorio | Puerta A2 y lista de comprobación de 1.0 |
| **Abuso del kill switch por un administrador** | Registro inmutable con autor y motivo, dos modos definidos, derecho propio e independiente de OpskrOn a revocar y a revertir (modelo K) | L1-S-24 y revisión |
| **Persistentes hasta G5**: fichar por un compañero, préstamo voluntario del móvil, colusión con un supervisor | La criptografía no los resuelve. Defensa por detección, auditoría y separación de funciones | Documentadas como abiertas |

### 8.2 Qué revisa una persona técnica humana

Los agentes escriben, prueban y avisan, pero no pueden aprobar ni firmar sus propios cambios, y no hay forma de saber que una prueba escrita por el mismo agente que escribe el código mide lo correcto sin una persona. Hace falta una persona con perfil técnico, que sea independiente de los agentes y tenga criterio en Postgres, Supabase y criptografía web. Es **puerta de entrada a E1** según el plan de verificación. Su alcance propuesto:

1. Hook de claims, función `app.current_tenant_id()` y todas las políticas RLS.
2. Cada función `SECURITY DEFINER`, su ruta de búsqueda fija y sus permisos.
3. Función de ingestión del libro, triggers, REVOKE y verificador de la cadena.
4. Verificador SDM, derivación de claves, épocas, y la excepción de contadores.
5. Alta de dispositivos, verificación de firmas y revocación.
6. Exportación, paquete y verificador independiente.
7. Gestión de secretos, configuración de la integración continua y permisos de las herramientas de los agentes.
8. Resultado del experimento 1.4 y de cada ensayo de manipulación y restauración.

Cada revisión deja una nota escrita en el archivo de decisiones. La dedicación y el formato de contratación son [por definir] y se concretan con la aprobación 6. Una ronda de prueba de penetración externa se exige antes de vender el nivel Crítico, no en E1 [R, informe D].

## 9. Qué hacen los agentes y qué hacen las personas

| Quién | Hace | No hace |
|---|---|---|
| Agentes de desarrollo | Escriben el código, las migraciones y las pruebas automáticas, preparan guiones, informes y documentación, y revisan licencias | Aprobar planes, tocar producción, firmar riesgos, validar en campo, elegir umbrales con datos reales |
| Agentes de revisión | Segunda lectura de cada cambio y análisis de licencias y seguridad como señal adicional | Aprobar solos un cambio |
| **Propietario** | Aprueba cada fase y cada gasto, conoce el campo, ejecuta pruebas con dispositivos y con trabajadores, habla con los clientes piloto | Revisar criptografía ni RLS por sí solo |
| **Revisor técnico** | Aprueba lo crítico (sección 8.2), firma las pruebas S y la puerta de E1 | Escribir el producto |
| **Abogado** (datos y contratos) | Contrato de encargo, texto informativo, supresión frente al libro, cláusula de uso para mejora, propiedad, marca, titularidad del código escrito con agentes | |
| **Laboralista** | Registro de jornada, el real decreto de registro digital, el fichaje asistido y la validez de un informe con nivel de garantía | |
| Persona de confianza | Instala placas y prueba en un segundo centro | |
| Cliente piloto | Acepta el contrato, informa a sus trabajadores y a su representación, designa a sus administradores | |

Los agentes trabajan en paralelo y su salida se revisa antes de usarla (CLAUDE.md, sección 9). El agente que escribe el verificador SDM trabaja solo con las notas de NXP y los vectores, y no abre el código de los proyectos AGPL ni GPL.

## 10. Riesgos y cómo se miden

Probabilidad e impacto son estimaciones [NV].

| Riesgo | Prob. | Impacto | Cómo se mide | Respuesta |
|---|---|---|---|---|
| No se contrata revisor técnico | Media | Bloquea E1 | Aprobación 6 pendiente al cerrar 1.0 | No se abre 1.2. Se reduce el alcance a lo que no es crítico |
| Sin entidad jurídica, dominio ni custodia antes de grabar placas | Alta | Bloquea producción | Aprobación 10 pendiente al empezar 1.3 | Piloto con subdominio y época propios |
| Web NFC falla en marcas o versiones de móvil | Media | Alto | Lecturas al primer intento menores del 95 por ciento en D-01 a D-05 | Documentar móviles admitidos, QR como respaldo |
| El iPhone pesa más de lo esperado | Media | Alto | Proporción de iPhone en el piloto | Contenedor nativo en E2 |
| El motor de sincronización falla en Safari o añade demasiada carga operativa | Media | Alto | Criterios de 1.4 | Cola propia sobre Dexie, iPhone degradado |
| La contención de la cadena por tenant limita al tenant grande | Baja | Medio | L1-R-05 | Cola de inserción por lotes |
| El abogado exige cambiar el diseño de supresión | Media | Alto | Dictamen antes de datos reales | Más del diseño en `trabajador_pii` |
| Se amplía el alcance durante la obra | Alta | Alto | Pruebas P1 pasadas por subetapa frente a las previstas | Regla: no entra una función sin que salga otra |
| Los agentes pasan sus propias pruebas por escribirlas ellos | Media | Alto | Vectores de NXP y pruebas firmadas por el revisor | Conjunto de pruebas bloqueado |
| Lectores o placas incompatibles | Media | Medio | Prueba de aceptación de 1.3 | Probar dos lectores antes de comprar más |
| Licencia de PowerSync o de Semgrep distinta de la leída | Baja | Medio | Confirmación escrita en 1.4, revisión del inventario | Plan B |
| Coste de la nube mayor del previsto | Media | Medio | Comprobación previa y alertas de gasto en producción [por definir] | Reducir entornos |
| Adopción baja en el piloto | Media | Alto | CA-L1-14 por semana | Revisar la hipótesis en E0 |
| Cambia el real decreto de registro digital | Media | Medio | Seguimiento por el laboralista | Revisar L1 y el informe |
| Sobrecarga de aprobaciones para el propietario | Alta | Medio | Número de aprobaciones abiertas | Agrupar, con resumen por puerta |

Un riesgo fuera de esta fase pero urgente: la facturación certificada para el 1 de enero de 2027 [R, informe E] es una decisión con la gestoría, independiente del desarrollo, y no se resuelve aquí.

## 11. Aprobaciones que necesita el propietario

Se piden una por una, cada una con su momento. Ninguna se da por concedida por aprobar otra.

| N.º | Qué se aprueba | Cuándo |
|---|---|---|
| 1 | **Este plan** y la regla de que nada se construye fuera de él | Ahora |
| 2 | Crear la organización `kanten-ops` en GitHub, conceder acceso al repositorio y comprobar que el nombre está libre [NV] | Antes de 1.0 |
| 3 | **Crear el proyecto de Supabase** de desarrollo en la organización existente, en una región de la UE, **tras comprobar el coste** y confirmarlo por escrito | Antes de 1.1 |
| 4 | **El experimento de tres días** entre PowerSync y cola propia, con un Android con NFC, un iPhone y su cuenta de servicio | Al cerrar 1.1 |
| 5 | **Adquirir hardware de piloto**: lote mínimo de pegatinas y discos antimetal NTAG 424 DNA, dos lectores de provisión distintos, un Android con NFC de gama baja y otro de media, y un iPhone para pruebas. Sin comprar cubiertas ni soportes. Petición de presupuesto de etiqueta antimanipulación sin compromiso | Al empezar 1.2 |
| 6 | **Contratar la revisión técnica humana**, con perfil, alcance (sección 8.2) y dedicación | Antes de 1.1 |
| 7 | **El sellado de tiempo RFC 3161** como adelanto (subetapa 1.2b), con FreeTSA y una segunda autoridad solo para pruebas y piloto, y decisión posterior sobre un prestador cualificado | Al empezar 1.2 |
| 8 | Los nueve recortes de la sección 2.3, incluida la adición del QR fijo | Con el plan |
| 9 | Las enmiendas a `CLAUDE.md` y las decisiones de la sección 7: cadena doble, ECDSA en lugar de HMAC en navegador, no usar WatermelonDB, esquema `ledger`, contadores con excepción registrada | Antes de 1.2 |
| 10 | Entidad jurídica, dominio dedicado de las placas y política de custodia de claves, antes de grabar un lote de producción | Antes de 1.3 con placas finales, y obligatoria antes de producción |
| 11 | Encargo al abogado (contrato de encargo, texto informativo, supresión, cláusula de datos) y al laboralista, antes de datos reales | Antes de 1.6 |
| 12 | **Crear el proyecto de producción** de Supabase, tras comprobar el coste | En 1.8 |
| 13 | Elegir clientes piloto, firmar sus contratos y actas de préstamo, y abrir la recogida de datos con consentimiento | En 1.8 |
| 14 | Herramientas con coste: alojamiento de la PWA en la UE, Sentry, servicio de dispositivos reales, tope de gasto de Strix y destino de las copias externas | Antes de 1.0 en lo imprescindible, el resto cuando haga falta |

## 12. Anexo A. Decisiones del propietario del 24 de noviembre de 2026

El propietario decidió por delegación, con una preferencia expresa por un modelo mixto. Este plan las registra con el estado que les corresponde. Antes de implementar, se anotan en el archivo de decisiones (CLAUDE.md, sección 9).

| Decisión | Estado | Qué falta | Efecto en la fase 1 |
|---|---|---|---|
| Política de IA que no evalúa personas: puntuaciones sobre eventos, sin agregado por trabajador ni ordenación | **Confirmada por el propietario** | El dictamen del abogado sobre las reglas de integridad antes de cualquier función de puntuación | Recorte 1 de la sección 2.3 |
| Voz solo como dictado y en E2 (peldaño V1 de la nota de IA) | **Confirmada** | Elegir dónde corre el modelo y la pasarela, fuera de la fase 1 | Ninguno: no entra en la fase 1 |
| Recogida de datos del piloto con consentimiento | **Confirmada** | Cláusula del abogado para evaluar y mejorar. El consentimiento del trabajador es base frágil | Sección 2.5 y aprobación 13 |
| Modelo mixto de propiedad: placas, soportes y tarjetas se venden, terminales y PDAs en alquiler con contrato de custodia, piloto en préstamo con acta | **Confirmada como preferencia** por delegación | Redacción de contratos y régimen de garantía por el abogado | Actas de préstamo del piloto en 1.8 |
| Empezar revendiendo hardware certificado y pasar a marca propia por etapas, con revisión de un abogado | **Recomendación pendiente de abogado** | Obligaciones de fabricante, residuos, baterías y ciberresiliencia si se marca hardware | Ninguno en la fase 1, que revende |
| OpskrOn custodia las claves con revocación al salir el cliente | **Confirmada**, con redacción **pendiente de abogado** | Política de custodia y opción de transferencia o depósito | Aprobación 10 y sección 7 |
| Sin entrenar con datos de clientes al arranque | **Confirmada**, con cláusula futura **pendiente de abogado** | Anonimización demostrable si algún día se cambia | Sección 2.5 |
| Repositorio: se prefiere la organización `kanten-ops` frente a la cuenta personal | **Preferencia confirmada** | La creación es una aprobación aparte, y el nombre debe comprobarse | Aprobación 2 |

## Anexo B. Glosario para quien no programa

| Término | Qué significa |
|---|---|
| Tenant | Un cliente de OpskrOn, con sus datos separados de los demás |
| RLS | Reglas dentro de la base de datos que impiden que un cliente lea o escriba datos de otro, aunque la aplicación se equivoque |
| JWT y claim | El pase firmado que recibe cada sesión. El claim es el dato del pase que dice a qué cliente pertenece. Como lo firma el servidor, nadie puede cambiarlo |
| SHA-256 y cadena | Una huella de cada evento. Cada evento guarda la huella del anterior, de modo que cambiar uno rompe todos los siguientes |
| Trigger | Una regla automática de la base de datos. Aquí rechaza cualquier intento de modificar o borrar un evento |
| Árbol de Merkle | Un modo de resumir miles de huellas en una sola, que luego se sella |
| RFC 3161 | Un estándar para que un tercero firme que una huella existía en un momento dado |
| SDM, CMAC y contador | El mensaje que genera la placa NFC en cada toque. El CMAC es una firma con clave compartida y el contador sube con cada lectura |
| Migración | Un archivo versionado que cambia la estructura de la base de datos de forma repetible |
| PWA | Una aplicación web que se instala en el móvil sin tienda de aplicaciones |
| PowerSync y Dexie | Dos maneras de guardar datos en el móvil sin red y enviarlos al volver. PowerSync es un servicio, Dexie es una librería sobre la que se escribe una cola propia |
| pgTAP | Herramienta para escribir pruebas dentro de la base de datos |
| Integración continua | Un robot que ejecuta las pruebas rápidas en cada cambio |
| Playwright | Herramienta que maneja un navegador para probar la aplicación como lo haría una persona |
| Kill switch | Orden de revocar un móvil y borrar sus datos locales |
| Nivel de garantía (G1 a G5) | Cuánto respalda un fichaje su presencia real, de menos a más |
| Revisión humana obligatoria | Una persona con tiempo y autoridad revisa lo señalado, y ninguna consecuencia laboral sale solo de una regla automática |

## Límites de este plan

Es un diseño sin código ni datos reales. Los tamaños, umbrales y probabilidades son propuestas [NV]. Las licencias [V] proceden del descubrimiento previo y no se han releído hoy. La compatibilidad de lectores, el comportamiento de iPhone y las condiciones de FreeTSA no están verificados. La clasificación jurídica de la puntuación, la supresión frente al libro y la validez probatoria de un informe con nivel de garantía necesitan al abogado y al laboralista. El estado de la región, el plan y los proyectos de Supabase se consultó hoy con la herramienta de Supabase, y los nombres de región como Irlanda, Londres o Fráncfort son [R].
