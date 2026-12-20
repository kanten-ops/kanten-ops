# CLAUDE.md: Memoria persistente de OpskrOn

Este archivo resume las reglas del proyecto para cualquier agente que trabaje en el repositorio. Si una instrucción puntual lo contradice, se pregunta antes de actuar.

Estado de las fuentes: sintetizado a partir del Blueprint Maestro v1.4, el documento de Arquitectura de Marca y los dos historiales de decisiones. El documento `OPS_AI_ENGINEERING_PROTOCOL.md` no se ha recibido todavía, de modo que la sección 9 es provisional y debe reemplazarse cuando exista.

## 1. Producto y alcance

OpskrOn es un SaaS B2B modular (Agile ERP para operaciones de campo) dirigido a Facility Services, Mantenimiento Técnico, Control de Activos y Servicios Profesionales. Queda excluida la paquetería masiva y la logística de última milla. La propuesta de valor se apoya en trazabilidad inmutable, resiliencia offline nativa, despliegue modular por niveles y seguridad criptográfica.

## 2. Arquitectura de marca y capas

* **OpskrOn**: nombre corporativo y ecosistema.
* **OpskrOn Flow** (Core): órdenes de servicio, fichajes, recursos, asignación de tareas y sincronización offline de manuales y PDFs.
* **OpskrOn Pulse** (Monitorización): dashboard en vivo, geocercas (la posición se toma solo en el instante del fichaje, sin seguimiento continuo), alertas, rutas entendidas como la lista de sedes y tareas planificadas del día, y estado de terminales.
* **OpskrOn Veritas** (Seguridad y Auditoría): ledger inmutable SHA-256, autenticación HMAC ligada a hardware y actas de servicio firmadas.

Los módulos adicionales se activan por feature flag por tenant: NFC y credenciales físicas, Asistente IA sobre manuales locales, Check-in de accesos y visitantes.

## 3. Stack técnico

* Cliente: la **app nativa es el canal principal para todos** (iPhone, Android, tablets y PDAs, con una sola base de código) y la PWA ligera de Next.js (objetivo menor de 5 MB) se usa solo cuando es necesaria y útil, por ejemplo el primer acceso sin instalar, un visitante con QR, el portal en un ordenador o el verificador público (D-062 y D-063).
* Backend: Supabase (Postgres, Auth, Storage cifrado, Edge Functions).
* Cliente offline: cola local cifrada de eventos en IndexedDB con Dexie, probada en iPhone y Android (WatermelonDB se descartó para la PWA). El almacenamiento queda detrás de una interfaz para pasar a SQLite en el contenedor nativo.
* Hardware de entrada: smartphones personales, tablets Android económicas, PDAs rugerizadas de gama baja (Ulefone, Oukitel) en Modo Kiosco, tags NTAG 424 DNA.

## 4. Multi-tenant y RLS

* Todo registro de negocio lleva `tenant_id`. El aislamiento es estricto y se impone con Row Level Security en cada tabla, nunca solo en la aplicación.
* El `tenant_id` se lee desde un claim firmado del JWT mediante una función auxiliar única. Ningún cliente envía su propio `tenant_id` como dato de confianza.
* Roles: Operario, Supervisor, Dispatcher o Call Center, Admin del Tenant y SuperAdmin de plataforma.
* Una tabla sin política RLS no se fusiona. Cada migración que crea tablas incluye sus políticas y una prueba de aislamiento entre dos tenants.

## 5. Seguridad inmutable

* **Encadenamiento SHA-256**: cada evento de campo guarda el hash del evento anterior de su cadena. La tabla de eventos es solo de inserción: se revocan UPDATE y DELETE y un trigger los rechaza. El hash se calcula en el servidor, no en el cliente.
* **HMAC ligado a hardware**: cada terminal se registra con una clave propia y las peticiones de dispositivos no registrados o revocados se rechazan.
* **Kill Switch remoto**: el SuperAdmin o el Admin del Tenant revoca un dispositivo con efecto inmediato en el servidor, que rechaza sus peticiones, y ordena el borrado de los datos de la aplicación en cuanto el dispositivo se reconecta; en un móvil personal solo se borran los datos de la aplicación.
* **Documentos**: los manuales se guardan cifrados en Supabase Storage y su huella SHA-256 se registra en la base de datos para detectar alteraciones.

## 6. Pases temporales (antes «Fantasmas»; ese nombre no se usa en nada público) y marco legal

* Pases de 1 a 24 horas para suplencias urgentes, emitidos por un administrador del cliente.
* Se registra de forma inmutable quién autorizó cada pase.
* Los Términos de Servicio establecen que OpskrOn es un proveedor de herramientas de trazabilidad y que la responsabilidad laboral y legal de contrataciones y suplencias recae en la empresa cliente. La aceptación de los ToS se registra por tenant.

## 7. Modelos de captura y niveles de operación

Modelos: 1 Móvil Personal (BYOD/PWA con QR dinámico o geocerca), 2 Kiosco Interior NFC/RFID, 3 Exteriores IP68 con geocerca offline, 4 Puente de Cuadrilla (supervisor recolecta por Bluetooth o NFC local), 5 PDA rugerizada con escáner y firma táctil.

Niveles comerciales: Nivel 1 Liviano (BYOD, sin coste de hardware), Nivel 2 Industrial (kiosco fijo NFC), Nivel 3 Crítico (PDA, con opción HaaS bajo contrato de custodia).

## 8. Offline y sincronización

* Los manuales y datos de la ruta del día se descargan a la base local del dispositivo.
* Los eventos se encolan cifrados y se envían al recuperar conexión, con reintentos idempotentes.
* Toda decisión de diseño debe preguntar primero qué ocurre sin red.

## 9. Flujo de trabajo de agentes (provisional)

Pendiente de sustituir por el contenido de `OPS_AI_ENGINEERING_PROTOCOL.md`. Mientras tanto rigen estas reglas, derivadas de las instrucciones del usuario:

* No se escribe código de aplicación ni se ejecutan comandos sin aprobación explícita del plan correspondiente. Excepción vigente desde el 25-11-2026: el modo continuo descrito al final de esta sección.
* Se trabaja por fases, que ordenan la construcción y no limitan el alcance. Fuera del modo continuo, cada fase se propone, se aprueba y recién entonces se ejecuta.
* No se crean pull requests ni commits sin que el usuario lo pida.
* Las decisiones de arquitectura nuevas se registran en el historial de decisiones antes de implementarse.
* **Descubrimiento antes de construir.** Antes de cualquier fase que construya algo, se escribe una nota de descubrimiento con lo que ya existe (código abierto y comercial), la licencia leída del archivo LICENSE y una decisión: adoptar, adaptar o construir. No se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa. El catálogo vigente está en `docs/descubrimiento/CATALOGO_REUTILIZACION.md`. Esta regla la pidió el propietario porque un desarrollo anterior perdió muchas horas construyendo desde cero lo que ya existía.
* **Verificación.** Cada dato de un documento lleva su marca: V leído en la fuente, R fuente secundaria, NV sin verificar. Los agentes especializados trabajan en paralelo y su salida se revisa antes de usarla.
* **Continuidad.** Al final de cada respuesta el agente dice qué preguntas y acciones del propietario siguen sin responder, y mantiene al día `docs/ESTADO_Y_PENDIENTES.md`. Lo pidió el propietario el 25-11-2026.
* **Cambio de conversación.** El agente avisa al propietario cuando conviene abrir otra conversación para no perder el hilo, deja el estado guardado en el repositorio y le da un mensaje de arranque, que está en `docs/ESTADO_Y_PENDIENTES.md`.
* **Modo continuo (D-019, 25-11-2026).** El propietario ordenó construir de forma continua y asistida hasta terminar. Todas las subetapas y todas las fases del alcance se construyen en la rama de trabajo sin pedir aprobación de cada plan (ampliado en D-064; antes solo cubría las subetapas 1.1 a 1.7). Las decisiones técnicas las toma y registra el equipo de construcción con su razón, y no se trasladan al propietario ni a terceros. Los límites que se mantienen, por ser irreversibles o ajenos al repositorio, son: nunca push forzado, no unir nada a `main` ni publicar en producción sin orden del propietario, no gastar dinero sin su aprobación, no pedir secretos por el chat, y no usar datos reales de personas hasta que el sistema esté construido, probado y garantizado.
* **Pruebas y garantías.** Las pruebas las hace el equipo con una simulación de empresa real. Ningún producto sale en vivo sin estar desarrollado, programado, probado y garantizado, y el piloto con empresas reales se hace con realidades garantizadas, no para probar. Cada subetapa cierra con un informe de lo que garantiza, lo que no pudo comprobar y el riesgo que queda. Las consultas a abogados se preparan después de construir, con hechos de lo que funciona y se probó.
* **Reutilizar y no inventar.** Antes de construir algo se usa lo que el repositorio ya contiene (paquetes L1 a L6, catálogo de componentes y plantillas de paneles, catálogo de reutilización, estudios). No se descarta por una idea o una interpretación mínima, y no se inventan plantillas, programas, evaluaciones, experiencia ni resultados.
* **Lo público no se divulga a sí mismo; los pendientes van dentro (19-12-2026).** Lo que está sin terminar, sin verificar o por decidir se anota en pendientes internos con alerta (`docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`), no en el sitio ni en la app, que no exponen estados como «en desarrollo», «todavía no» o «sin probar» ni debilitan la marca. Lo que no existe no se lista en lo público, y nunca se afirma algo falso ni se inventan clientes, referencias o certificaciones. Las dudas legales, fiscales, de sociedad o de dominios no frenan ni retrasan la construcción: se anotan como pendientes con alerta y se preparan para el abogado. El propietario decide el negocio, los precios y las compras, y el equipo construye y verifica.

* **Directiva de ingeniería y empaquetado (D-116, 20-12-2026).** Prohibido mutilar módulos, tablas, flujos o cálculos para simular un alcance reducido: se construye el sistema completo, coherente y verificable de extremo a extremo. Se separa siempre la capacidad construida de la capacidad expuesta (banderas por entorno, derechos de uso por cliente, modo de oferta): apagar o no ofertar un módulo no lo borra ni lo deja roto, y el código de negocio pregunta por la capacidad (`app.modulo_activo_en` o su resolución con razón), nunca por el nombre del plan. Todo debe poder entregarse y probarse como producto único, como suite y como catálogo modular desglosado. Precios, descuentos por volumen y complementos son configuración declarativa y auditable, sin paquetes ni permanencias forzados en el código y respetando la normativa del mercado. Las sedes, roles y delegaciones dan autonomía al cliente sin degradar aislamiento (RLS), idempotencia ni auditoría. Un módulo no se da por garantizable solo con pruebas unitarias: exige integración, conmutación de banderas, colas y reintentos, restauración de copias y validación en hardware real cuando aplique. Los módulos se comunican por identificadores, eventos idempotentes y contratos, no por escrituras cruzadas. Detalle y estado en `docs/arquitectura/EMPAQUETADO_MODULAR_Y_ENTITLEMENTS.md`.

## 10. Estilo de redacción de documentación

Español, párrafos cohesionados, voz activa, sin retórica inflada ni guiones parentéticos, y con los argumentos desarrollados hasta su conclusión.

## 11. Decisiones de producto confirmadas

* **Cuadrantes de turnos**: entran en el alcance como módulo de OpskrOn Flow, activable por feature flag. El administrador del tenant decide si lo usa. OpskrOn ofrece una configuración estándar (tipos de turno y reglas de descanso por defecto, versionadas) y el administrador puede modificarla o solicitar mejoras. Los avisos de convenio son orientativos y no certifican cumplimiento legal.
* **Configuración en tres niveles**: estándar de plataforma, ajustes del tenant y ajustes por centro. Las reglas se guardan como datos versionados, no como código.
* **Voz**: se usa para leer en voz alta descripciones, pasos y valores al operario. Queda descartada la clonación de voces. El dictado de notas a texto entra como peldaño V1 de la nota de diseño de la capa de IA (etapa E2), con confirmación de la persona, borrado del audio tras transcribir y servidor propio en la UE. No se identifica a nadie por la voz ni se infieren estados. Las órdenes de voz abiertas quedan para más adelante, sujetas a las puertas de la nota.
* **Capa de IA** (decidido por el propietario el 24 de noviembre de 2026, según `docs/NOTA_DISENO_CAPA_IA.md`): OpskrOn no vende IA, la usa como motor interno de sus productos y servicios. Política de «IA que no evalúa personas»: ninguna decisión automatizada sobre trabajadores y ninguna salida de IA altera la evidencia. Los datos de los pilotos se recogen con consentimiento, retención definida y cláusula de uso para mejora, revisada por un abogado antes del primer piloto. No se entrena con datos de clientes en el arranque.

* **Sin emisión de facturas (D-118, 20-12-2026)**: ningún módulo de OpskrOn emite facturas ni presupuestos con valor fiscal. La gestoría básica solo propone borradores, exporta a un programa de facturación conforme y registra la referencia de las facturas que ese programa emita. Así OpskrOn no es productor de un sistema informático de facturación.

* **Sin permanencias (D-119, 20-12-2026)**: ningún contrato, acuerdo ni cláusula de OpskrOn lleva permanencia, siempre dentro de la ley (Reglamento de Datos 2023/2854 desde el 12-1-2027: sin costes de cambio de proveedor y preaviso de salida de dos meses como máximo). Los prepagos son una forma de pago con descuento, no una permanencia, y su salida con devolución proporcional la redacta el abogado.

* **Producto genérico y configurable**: OpskrOn no se limita a un sector. La limpieza es el primer caso de validación, no el alcance. El operador del tenant configura su política de presencia (métodos aceptados, nivel mínimo de garantía, reglas de turno y de emparejamiento) partiendo de plantillas estándar de OpskrOn que puede modificar. Los métodos de presencia (QR, placa NFC, tarjeta con terminal, passkey, corroboraciones externas) se implementan como módulos intercambiables detrás de una interfaz común, y el vocabulario del esquema es neutro (sede, zona, trabajador, evento), sin términos de un solo sector.

## 12. Decisiones abiertas

* Capa a la que pertenece el motor inmutable: propuesta resuelta en D-030 (esquema propio `ledger`, que Core llama por funciones). Falta que el propietario apruebe el nombre de marca.
* Cliente: PWA y apps nativas en paralelo desde ahora, resuelto en D-062 (la elección de la herramienta nativa sale de `docs/descubrimiento/T_apps_nativas.md`).
* "HMAC ligado a hardware" en navegador exige WebAuthn o claves WebCrypto no exportables. Hay que fijar el mecanismo exacto.
* Orden de la cadena SHA-256 con eventos creados offline en varios dispositivos: resuelto en D-030 (orden de recepción, con cadena de dispositivo marcada y recalculada por el verificador). Falta probarlo con dispositivos reales en la 1.4.
