# L1 Presencia y jornada: nota de descubrimiento

Versión 0.2, 24 de noviembre de 2026. Cumple la regla de la sección 9 de `CLAUDE.md`: antes de construir, qué existe ya, con qué licencia leída del archivo LICENSE y una decisión de adoptar, adaptar o construir. No se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa.

## 1. Método y límites

Partí del catálogo de reutilización y de los informes A a F de `docs/descubrimiento/`. Después leí hoy, directamente en `raw.githubusercontent.com`, el archivo LICENSE de los candidatos que importan a esta línea, y marco **V** solo lo que leí así. Leí la rama principal de cada repositorio, no una etiqueta fija. Antes de adoptar una pieza, el inventario de licencias debe guardar el commit y la copia del LICENSE de la versión desplegada. No pude leer el LICENSE de TimeTrex, de pgTAP ni de Gauzy desde esta sesión (la ruta probada devolvió 404), así que quedan **NV** o con la marca de los informes anteriores. Los precios de la competencia son **R** de los agregadores citados en el informe C y no los he reverificado. No pude abrir las webs comerciales, de modo que no he comprobado funciones actuales.

## 2. Qué existe: proyectos abiertos de asistencia, tiempo y fichaje

| Proyecto | Qué hace | Licencia leída hoy | Marca | Qué se toma |
|---|---|---|---|---|
| Frappe HRMS | Tipos de turno, asignación, registro de entradas y salidas, asistencia calculada | GPL v3 (`license.txt`) | V | Solo estudiar. Idea: asistencia como resultado calculado de eventos y tipo de turno |
| Odoo Community, módulo de asistencia | Asistencia con kiosco y credencial | LGPL (`LICENSE` de la raíz, primera línea leída) | V | Solo estudiar. Idea: el kiosco como dispositivo registrado con token propio |
| OrangeHRM | RRHH con asistencia y ausencias | GPL v3 en la rama principal y GPL v2 en la rama 5.0 | V | Solo estudiar. Idea: modelo de ausencias |
| Kimai | Registro de tiempo por proyecto con plugins | AGPL v3 | V | Descartado como código. Idea: plugins con contrato claro |
| Solidtime | Registro de tiempo y facturación de horas | AGPL v3 | V | Descartado como código |
| Horilla | RRHH abierto con asistencia | LGPL v2.1 | V | No evaluada en funciones. Queda como referencia si hace falta |
| TimeTrex | Asistencia y nómina de código abierto | Sin leer | NV | Fuera del alcance (incluye nómina) |
| ODK Collect | Formularios offline con envío idempotente | Apache 2.0 | V | Idea: el envío con identificador del cliente. Podría usarse, pero OpskrOn no necesita formularios en L1 |
| Traccar | Seguimiento GPS con geocercas | Apache 2.0 (informe C) | R | No se usa: el seguimiento continuo está descartado. Idea: separar la ingestión del motor de reglas |

Conclusión. No existe un proyecto abierto maduro que combine fichaje con nivel de garantía, evidencia verificable y cola offline cifrada. Los proyectos abiertos de RRHH son monolitos con copyleft fuerte (GPL, AGPL) que obligarían a abrir el código de OpskrOn, y los de tiempo (Kimai, Solidtime) miden horas facturables, no presencia. Esto es una ausencia en mis búsquedas y no una prueba de que no exista, así que la marca es **NV**.

## 3. Qué existe: productos comerciales

| Producto | Qué cubre | Precio publicado por agregadores | Marca | Lectura para OpskrOn |
|---|---|---|---|---|
| Sesame HR | Fichaje con más de doce métodos, vacaciones, turnos | Desde 4,75 euros por empleado y mes en anual, mínimo de 15 empleados | R | Competidor español de referencia. Evidencia por GPS, IP o similar, sin ledger verificable |
| Factorial | RRHH completo con control horario | Desde 5,50 euros por persona y mes | R | Gama alta, suite modular |
| Woffu | Control horario | Desde 1,50 euros por usuario y mes | R | Presión de precio en el extremo bajo |
| Kenjo | Control horario y RRHH | Sin cifra leída | NV | Mencionado en el plan, sin análisis |
| Jibble | Fichaje con kiosco | Plan gratuito según agregadores | R | Techo de precio del fichaje genérico |

El plan señala que casi todos usan GPS, IP o reconocimiento facial y que la queja más repetida es que la geolocalización falla (R). El estudio del panorama competitivo (24 de noviembre de 2026) matiza que ya se anuncian piezas sueltas de lo que OpskrOn propone: FacilityApps junta NFC, QR, GPS, terminal, trabajo sin red y listas de control (R), TimeTac junta NFC, trabajo sin red, ISO 27001 y DATEV (V) y Kronjop declara hash encadenado y sello RFC 3161 (R). La ausencia de un producto con la combinación completa sigue siendo una ausencia de búsqueda y no una prueba (NV). OpskrOn no compite en "fichaje", compite en evidencia con grado visible, sin ordenador fijo y con trabajo sin red, y debe convivir con la herramienta de RRHH que el cliente ya tenga mediante exportación.

No he investigado los relojes de fichaje físicos con terminal propietario ni las integraciones concretas con programas de gestoría. Son huecos de descubrimiento, no decisiones.

## 4. Qué existe: piezas técnicas para construir L1

| Capacidad de L1 | Pieza candidata | Licencia leída hoy | Marca | Decisión |
|---|---|---|---|---|
| Sincronización offline | PowerSync (cliente y servicio) | Apache 2.0 en los LICENSE de `powersync-js` y `powersync-service`. Las páginas del producto citan otra licencia (FSL) según el informe B | V para el repositorio, R para el producto | Adoptar tras el spike de tres días en Android y dos modos de iPhone. Pedir confirmación escrita de la licencia del servicio |
| Plan B de sincronización | Dexie | Apache 2.0 | V | Cola propia de solo inserción sobre Dexie si el spike falla (esfuerzo propio de 5 a 8 días, NV, informe B) |
| Passkeys por evento y alta | SimpleWebAuthn | MIT | V | Adoptar. Falta confirmar su uso en el runtime de las funciones de borde |
| QR rotativo (modelo B) | otpauth | MIT | V | Adoptar. Speakeasy descartada por abandono (informe B) |
| Reglas de política configurables | json-logic-engine | MIT | V | Adoptar con límites de profundidad y de tiempo y pruebas con entradas hostiles |
| Validación de esquemas de política y de evento | Ajv | MIT | V | Adoptar |
| Geocerca en el cliente | Turf.js | MIT | V | Adoptar |
| Mapas de sedes y zonas | MapLibre GL JS | BSD, texto de tres cláusulas | V | Adoptar |
| Panel: componentes y tablas | shadcn/ui y TanStack Table | MIT ambos | V | Adoptar |
| Service worker y PWA | Serwist (Workbox como alternativa) | MIT ambos | V | Adoptar. Compatibilidad con la versión de Next por probar |
| PDF del informe | pdfmake | MIT | V | Adoptar. El hash del informe se registra en el ledger y la firma es un paso aparte |
| Pruebas de aislamiento | pgTAP con `supabase test db`, helpers de Basejump | PostgreSQL (informe D), Basejump MIT leído hoy | R para pgTAP, V para Basejump | Adoptar. Basejump solo como inspiración del esquema, porque usa `account_id` |
| Pruebas offline | Playwright con Chromium | Permisiva (informe D) | R | Adoptar |
| Verificador del mensaje SDM | `ntag424-dna-verify` (Node, sin dependencias) | Apache 2.0 | V | Referencia de contraste. La implementación es propia sobre AN12196 |
| Biblioteca npm `ntag424` | nikeee/node-ntag424 | AGPL v3 (informe B) | V (informe B) | Descartada. Prohibido copiar o enlazar |
| Herramienta de provisión | `ntag424-pcsc` | MIT, versión 0.1 beta (informe B) | V (informe B) | Adaptar tras prueba de banco con el lector real |
| Pruebas de inclusión de lote | Tessera (Apache 2.0) y OpenTimestamps server (LGPL) | Leídas hoy | V | Solo inspiración. OpskrOn usa un árbol de Merkle propio sobre Postgres y sello RFC 3161 |
| Sello de tiempo | Autoridad RFC 3161 gratuita o cualificada eIDAS | Servicio | NV | Decisión abierta (nº 11 del resumen) |
| Autenticación y claims | Supabase Auth con el Custom Access Token Hook | Servicio | R | Adoptar. `tenant_id` y rol salen de tablas del servidor, nunca de metadatos que escriba el cliente |
| Almacén append-only inmutable | immudb | BSL (informe B) | R | Descartada |

## 5. Decisión por componente de L1

| Componente | Decisión | Razón |
|---|---|---|
| Modelo de jornada (emparejado, pausas, desplazamiento, cierre automático, correcciones) | Construir | No hay base permisiva. Se reimplementa lo aprendido de Frappe HRMS y Odoo |
| Libro de eventos inmutable (cadena por dispositivo y por tenant, lote Merkle, sello) | Construir | No existe hecho. Se apoya en Postgres, pgcrypto y el sello externo |
| Verificador de etiqueta NTAG 424 DNA | Construir | AN12196 y los vectores de NXP. La referencia Apache sirve para contrastar, no para copiar sin revisión |
| Motor de política en tres niveles con versiones | Construir sobre json-logic-engine | La combinación de herencia, vigencia futura y vista previa de impacto no existe hecha |
| Puntuación de confianza y cola de revisión | Construir | Es el diferencial. Pesos sin calibrar hasta el piloto |
| Métodos de presencia | Adaptar y construir detrás de una interfaz común | QR rotativo con otpauth, passkeys con SimpleWebAuthn, NFC propio |
| Sincronización | Adoptar tras spike, con plan B | PowerSync resuelve lo más frágil. Si falla en Safari, cola propia |
| Panel y portal | Adoptar componentes | shadcn y TanStack ahorran semanas |
| Exportación del registro | Construir con CSV propio, PDF con pdfmake | La librería de XLSX no se ha evaluado todavía |
| Cobro, facturación, nómina | Fuera del alcance de este paquete | Ver sección 5 de `00_resumen.md` |

## 6. Lo que falta por verificar

1. LICENSE de pgTAP, TimeTrex y Gauzy leído en el archivo. Fijar commit y copia en el inventario de licencias de cada pieza adoptada.
2. Confirmación escrita de la licencia del servicio de PowerSync, su comportamiento en Safari con la PWA instalada y sin instalar, y el cifrado de la cola con clave propia.
3. Si las tablas de solo inserción de PowerSync cubren el caso, o si la subida debe pasar por una RPC de ingestión propia (es la opción de este diseño).
4. Compatibilidad real de los lectores ACR122U, ACR1252U y uTrust 3700 F con los comandos de NTAG 424 DNA, y funcionamiento de `ntag424-pcsc` con etiquetas reales.
5. SimpleWebAuthn en el runtime de las funciones de borde de Supabase.
6. Funciones y precios actuales de Sesame, Factorial, Woffu, Kenjo y Jibble en sus webs oficiales.
7. Formatos de importación que aceptan los programas de gestoría y nómina de los primeros clientes. Sin esos formatos, la plantilla de exportación es genérica.
8. Biblioteca de XLSX con licencia permisiva y mantenimiento activo.
9. Autoridad RFC 3161 gratuita: condiciones de disponibilidad y responsabilidad. Proveedor cualificado y precio con volumen real.
10. Competidores no cubiertos: relojes de fichaje físicos, y soluciones de fichaje por NFC de pequeños proveedores.

## 7. Lo que se aprende de los errores ajenos

* No fiarse de directorios de licencias, que a veces están obsoletos. Esta nota lee el archivo.
* No aislar tenants solo en la aplicación (CLAUDE.md sección 4).
* No dejar funciones esenciales tras una licencia comercial. Por eso las piezas de servicio con doble licencia (por ejemplo PowerSync) llevan plan B.
* No activar seguimiento continuo por defecto.
