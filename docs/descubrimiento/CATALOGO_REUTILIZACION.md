# Catálogo de reutilización de OpskrOn

Versión 0.1, borrador para aprobación, 21 de noviembre de 2026. Resume el descubrimiento hecho antes de programar: qué existe ya, con qué licencia y qué conviene adoptar, adaptar o construir. Los informes completos están en esta misma carpeta (A a F) y cada dato lleva su marca de confianza: **V** leído en la fuente, **R** fuente secundaria, **NV** sin verificar.

**Regla que nace de este trabajo.** Antes de cualquier fase que construya algo, se escribe una nota de descubrimiento con lo que ya existe, la licencia leída del archivo LICENSE y una decisión: adoptar, adaptar o construir. Ya figura en la sección 9 de `CLAUDE.md`.

## 1. Lo que no se construye y qué se usa en su lugar

| Capacidad | Decisión | Pieza | Licencia | Esfuerzo que evita [NV] |
|---|---|---|---|---|
| Sistema de diseño y componentes del panel | Adoptar | shadcn/ui con el bloque `dashboard-01` | MIT [V] | 2 a 3 semanas |
| Tablas con orden, filtro y virtualización | Adoptar | TanStack Table y TanStack Virtual | MIT [V] | 1 a 2 semanas |
| Gráficas | Adoptar | Recharts (las de shadcn) | MIT [V] | 3 a 5 días |
| Mapas y geocercas | Adoptar | MapLibre GL JS, mapcn y teselas de OpenFreeMap; terra-draw y Turf.js para dibujar polígonos | BSD-3 y MIT [V] | Meses |
| Tiempo real | Adoptar | Supabase Realtime, con un canal por tenant y datos agregados | Servicio de Supabase | 1 a 2 semanas |
| Actas en PDF | Adoptar | pdfmake | MIT [V] | 1 semana |
| Marca blanca por cliente | Adaptar | Variables CSS de shadcn leídas de la configuración del tenant, con comprobación de contraste | n/a | 3 a 5 días |
| Sincronización sin conexión | Adoptar tras prueba | PowerSync, con un experimento de 3 días. Plan B: cola propia sobre Dexie | Apache-2.0 en sus repositorios [V]; sus páginas aún citan otra licencia, por confirmar | 2 a 4 semanas |
| Almacén local de la cola sin red (navegador y contenedor, hasta el SQLite nativo) | Adoptado en el paso 2 de las apps | Dexie 4.4.7, detrás de `ProveedorAlmacen` (`src/plataforma/almacen-indexeddb.ts`) | Apache-2.0 [V], leída en `node_modules/dexie/LICENSE` el 01-12-2026 (Apache License, Version 2.0, January 2004) y en el campo `license` de su `package.json` | No estimado |
| IndexedDB en memoria para las pruebas de Node (solo desarrollo, no va en la app) | Adoptado en el paso 2 de las apps | fake-indexeddb 6.2.8, en `devDependencies` | Apache-2.0 [V], leída en `node_modules/fake-indexeddb/LICENSE` el 01-12-2026 (Apache License, Version 2.0, January 2004) y en el campo `license` de su `package.json` | No estimado |
| Service worker y PWA | Adoptar | Serwist, WebCrypto con claves no exportables, `navigator.storage.persist()` | MIT y estándar | Días |
| Passkeys y QR rotativo | Adoptar | SimpleWebAuthn y otpauth | MIT | Semanas |
| Colas y tareas del servidor | Adoptar | pgmq y pg_cron de Supabase | Servicio de Supabase | Semanas |
| Aislamiento entre clientes (RLS) | Adoptar | pgTAP, `supabase test db`, Advisors de Supabase y los ayudantes de Basejump | MIT [V] | Semanas |
| Análisis de seguridad y de dependencias | Adoptar | gitleaks, OSV-Scanner, Dependabot, Semgrep CE, zizmor, Playwright, Lighthouse CI | Permisivas | Semanas |
| Pruebas de penetración con IA | Adaptar | Strix 1.7.0, ronda nocturna informativa con presupuesto máximo | Apache-2.0 [V] | Semanas |
| Errores y observabilidad | Adoptar | Sentry con filtros de privacidad | Servicio de pago | Días |
| Cumplimiento de licencias | Adoptar | `license-report` y CycloneDX para el inventario de software | Permisivas | Días |
| Autenticación, roles y `tenant_id` | Adoptar | Supabase Auth con el Custom Access Token Hook | Servicio de Supabase | Semanas |
| Cobro | Adoptar | Stripe, con el cálculo de trabajador activo en SQL propio y la tabla `tenant_modules` | Servicio de pago | Semanas |
| Facturación electrónica y VeriFactu | Comprar | Programa certificado o API (B2Brouter como primera candidata); fecha obligada del 1 de enero de 2027 [R] | De pago | Meses |
| Correo y notificaciones | Adoptar | React Email y Resend; Web Push detrás de una interfaz tras el MVP | MIT y servicio | Días |
| Idiomas | Adoptar desde el día 1 | next-intl, con país e idioma en cliente y centro | MIT | Meses de retrabajo |
| Lectura en voz alta | Adoptar | Web Speech API del navegador. Piper queda descartado por su licencia | Estándar | Semanas |
| Asistente sobre manuales | Aplazar | pgvector en Supabase; probar embeddings en español antes de elegir modelo (el de Supabase solo es inglés) | PostgreSQL | Semanas |
| Consola de superadministración | Aplazar | Refine tras el MVP, con RLS como autoridad | MIT | Semanas |
| Sellado de tiempo | Adoptar | FreeTSA para empezar y un proveedor cualificado eIDAS como opción de pago | Servicio | Meses |

## 2. Lo que se estudia y se reimplementa, sin copiar código

Estas piezas tienen licencia copyleft (AGPL, GPL o similar) que obligaría a abrir el código de OpskrOn, así que solo se leen para aprender su modelo de datos.

| Proyecto | Licencia | Qué se toma como idea |
|---|---|---|
| Atlas CMMS | AGPL v3 [V] (el plan decía doble licencia, queda corregido) | Modelo de órdenes y activos |
| Frappe HRMS, ERPNext, OrangeHRM | GPLv3 | Tipo de turno, asignación, asistencia calculada, visita y calendario de mantenimiento |
| Odoo | LGPLv3 en la edición Community, leída en su archivo LICENSE durante el paquete de L5 [V]; la edición Enterprise es propietaria. Corrige la nota anterior de licencias propias | Kiosco como dispositivo con token |
| KoboToolbox | AGPL | Formulario versionado con envío idempotente (ODK Collect y Central son Apache y sí se pueden usar) |
| Kimai, Documenso, DocuSeal, OpenSign, Lago, mdiago/VeriFactu | AGPL | Funcionalidad de referencia |
| Metabase, Grafana, Unleash, k6, Renovate | AGPL [V] | Solo como herramienta externa y con aval legal |
| `ntag424` de npm | AGPL | Implementar el verificador SDM desde la nota técnica de NXP |
| Sphragis | GPL | Idem |
| immudb | BSL | Se descarta frente a la cadena SHA-256 en SQL |
| react-leaflet | Hippocratic | Se descarta en favor de MapLibre |
| Nango, n8n | Elastic y Sustainable Use | No se incorporan |

## 3. Lo que sí hay que construir, porque no existe hecho

1. La **tarjeta de acción única** con bloqueo hasta que se confirma la foto de seguridad, y la capa de marcadores SVG sobre la foto.
2. La **calculadora de dosificación** y las reglas de la rejilla del cuadrante con descansos.
3. El **libro de eventos inmutable en Postgres**: cadena SHA-256, bloqueo por tenant, rechazo de modificaciones, árbol de Merkle por lote y sello RFC 3161, más la verificación en pantalla y tras restaurar una copia.
4. El **verificador SDM** en el servidor, contrastado con los vectores de NXP y con las dos referencias permisivas (hamza-arshad, Apache-2.0, y sdm-backend, MIT), y la **herramienta de provisión** de placas con lector USB, partiendo de ntag424-pcsc (MIT, beta) tras probarla. Actualizado el 19-12-2026: construida en `scripts/nfc/provision/` sin ntag424-pcsc, que no se pudo leer; ver `NFC_FICHAJE_SDM.md`, sección 7.
5. El **generador de pruebas de aislamiento por tabla**, el registro inmutable de acciones de administración y la tabla de módulos por tenant.
6. Las **rondas y puntos de control** (línea 2): no existe un proyecto abierto maduro.
7. El **posicionamiento**: no se vende "fichaje", sino evidencia verificable, sin ordenador fijo y con trabajo sin conexión. El techo de precio del mercado de fichaje ronda los 5 a 6 euros por empleado y mes **[R]**, y el precio de la línea 1 del plan es defendible. El de la línea 3 queda por debajo de MaintainX, UpKeep y Limble **[R]**.

## 4. Puertas de calidad propuestas para fusionar un cambio

Los informes proponen 13 puertas, entre ellas pruebas de RLS entre dos clientes, análisis de secretos y de dependencias, inventario de licencias sin AGPL, pruebas de extremo a extremo y revisión de cada cambio. El detalle está en el informe D.

## 5. Orden sugerido de arranque

1. Repositorio con integración continua mínima y las puertas básicas.
2. Pruebas de RLS y Advisors antes de la primera migración real.
3. Experimento de 3 días con PowerSync en Android, en iPhone con la PWA instalada y en iPhone sin instalar.
4. Pruebas de extremo a extremo sin conexión cuando exista la cola local.
5. Strix, ZAP y dispositivos reales antes del primer piloto, y una prueba de penetración externa antes del nivel Crítico.
6. Pantallas: primero las del MVP de presencia (operario y dispatcher), luego las de administración.

## 6. Decisiones que necesita el propietario

1. Aprobar el experimento de 3 días con PowerSync y su plan B.
2. Decidir con la gestoría el proveedor de VeriFactu antes del 1 de enero de 2027.
3. Aprobar la política de licencias: solo permisivas en el producto, y AGPL únicamente como herramienta externa y con aval legal.
4. Aprobar Strix como ronda nocturna informativa, con límite de gasto y datos sintéticos.
5. Decidir si OpskrOn usa FreeTSA al empezar o contrata ya un sello cualificado.

## 7. Límites de este descubrimiento

* La API de GitHub no estuvo habilitada, por lo que faltan las fechas de actividad de los repositorios. Se usaron las de npm y PyPI.
* Los sitios comerciales estaban bloqueados: los precios y las marcas de referencia son **R** o **NV**.
* 21st.dev no tiene licencia única, sino una por autor. Se usa como inspiración, con registro de licencias.
* Los esfuerzos ahorrados son estimaciones **NV**.
* Algunas licencias necesitan confirmación legal antes de adoptarse (PowerSync, Sentry autoalojado, FSL).


## Criterio de licencias (D-045, 29-11-2026)

Permisivas de uso libre: MIT, ISC, BSD de 2 y 3 cláusulas, Apache-2.0, PostgreSQL License, Zlib y CC0. LGPL solo como dependencia sin modificar. AGPL, GPL y BSL: se estudia y se reimplementa, no se incorpora. CC BY y CC BY-SA en datos: no se copian sin registrar el origen. Se anota siempre la licencia leída del archivo LICENSE.

## Apps nativas (D-066, 29-11-2026)

Capacitor 8 (MIT): adaptar como contenedor. Plugins de NFC, App Attest y kiosco de Capgo (MPL-2.0): admitidos como dependencia sin modificar, igual que la LGPL. Descartados: Flutter, nativo puro, Tauri, el plugin de NFC de Capawesome (sponsorware) y flutter_blue_plus (licencia propia). Reserva: React Native con Expo. Detalle y licencias leídas en `T_apps_nativas.md`.

**Paso 3 de las apps nativas (17-12-2026), plugins instalados con la licencia leída de su LICENSE [V]:**

| Función | Paquete y versión | Licencia | Decisión |
|---|---|---|---|
| Base cifrada de la cola nativa | `@capacitor-community/sqlite` 8.1.1 | MIT (SQLCipher BSD) | Adoptado, detrás de `AlmacenSqlite` (`src/plataforma/almacen-sqlite-nativo.ts`) |
| Ubicación puntual | `@capacitor/geolocation` 8.2.6 | MIT | Adoptado (`src/plataforma/ubicacion.ts`) |
| Avisos locales y remotos | `@capacitor/local-notifications` 8.3.1, `@capacitor/push-notifications` 8.1.3 | MIT | Adoptados; los remotos, inertes hasta tener Firebase y APNs |
| Lectura NFC | `@capgo/capacitor-nfc` 8.3.12 | MPL-2.0 | Admitido sin modificar (D-066), anotado en AVISOS_DE_TERCEROS.md |
| Atestación | `@capgo/capacitor-app-attest` 8.2.21 | MPL-2.0 | Admitido sin modificar, inerte tras interruptor |
| Kiosco Android | `@capgo/capacitor-android-kiosk` 8.3.5 | MPL-2.0 | Admitido sin modificar, inerte tras interruptor |
| Lector de QR | `html5-qrcode` (ya adoptado, Apache-2.0) | Apache-2.0 | Se mantiene dentro del WebView: Capacitor concede la cámara al WebView (Android pide CAMERA; iPhone, NSCameraUsageDescription). Sin plugin de escáner nuevo |

## Consola de administración del cliente (D-074, 07-12-2026)

Studio Admin (`arhamkhnz/next-shadcn-admin-dashboard`), MIT leída en su LICENSE el 7-12-2026: adaptar el armazón (menú, cabecera, tablas, tema) tras revisar activos y dependencias, y sin su autenticación ni sus pantallas de demostración. Shadcn UI Kit edición gratuita (`bundui/shadcn-ui-kit`), MIT leída el 7-12-2026: reserva, sin comprar la edición de pago. Shadboard, Tailwind Admin, Horizon AI, shadcnspace.com y las plantillas de Vercel: sin licencia leída, no se incorporan. shadcn.io Pro (389, 789 y 1589 dólares al año): no se compra. Detalle en `W_consola_administracion_goodbarber_y_shadcn.md`.

## Planificación semanal y app del trabajador (D-PLAN-5, 17-12-2026)

| Pieza | Licencia (leída del archivo LICENSE) | Decisión |
|---|---|---|
| `@dnd-kit/core` 6.3.1 | MIT (Copyright 2021, Claudéric Demers), leída en `node_modules/@dnd-kit/core/LICENSE` | Adoptar para arrastrar turnos en la rejilla |
| `@supabase/supabase-js` 2.120.1 | MIT | Adoptar como cliente del navegador, solo con URL y clave anónima |
| PostgREST 12.2.8 | MIT | Solo para pruebas locales de extremo a extremo; no entra en el producto |
| Rejilla semanal, hora local de sede, geocerca, cola con vínculo de turno | Propios | Construir (el catálogo ya decía que no existe componente de calendario de turnos) |

## Métodos de fichaje (D-FICH, 17-12-2026)

| Proyecto | Licencia (leída del LICENSE) | Uso | Dónde |
|---|---|---|---|
| mebjas/html5-qrcode | Apache-2.0 | Adoptado como dependencia: lector de QR con la cámara | `src/componentes/fichaje/EscanerQr.tsx` |
| Turfjs/turf | MIT | Adoptado (`@turf/boolean-point-in-polygon`, `distance`, `point-to-line-distance`, `helpers`) en el cliente; algoritmos portados a PL/pgSQL y contrastados | `src/fichaje/geometria.ts`, `fich.en_anillo`, `fich.dist_borde_m`, `fich.dist_m`, `scripts/fichaje-geometria.test.mjs` |
| MasterKale/SimpleWebAuthn | MIT | Adoptado (`@simplewebauthn/server` y `browser`): registro y uso de llaves; estudiados sus flujos de reto | `supabase/functions/_shared/passkey.ts`, `src/fichaje/passkey.ts` |
| nfc-developer/sdm-backend | MIT | Solo contraste ya usado (SDM de placas); sin cambios en este bloque | |
| pokusew/node-pcsclite (`@pokusew/pcsclite` 0.6.0) | ISC, `LICENSE.md` leído | Adoptado como dependencia aparte (módulo nativo) para hablar con lectores PC/SC | `scripts/nfc/provision/lector-pcsc.mjs`, `scripts/nfc/provision/package.json` |
| pokusew/nfc-pcsc 0.8.1 | MIT, `LICENSE.md` leído | Solo estudiado (opciones de `connect`); no se adopta | |
| jannschu/ntag424 (crate de Rust 0.1.1) | `MIT OR Apache-2.0` declarada en `Cargo.toml` y en las cabeceras SPDX; sin archivo LICENSE en el paquete | Solo estudiado, sin copiar código: sus pruebas aportan los vectores publicados de AN12196 y capturas de hardware real | `scripts/nfc-provision.test.mjs` (vectores), `docs/descubrimiento/NFC_FICHAJE_SDM.md` sección 7 |
| morozj01/react-native-ntag-424 1.0.2 | MIT, `LICENSE` leído | Solo estudiado, sin copiar: confirma convenciones de ChangeKey | |
| ntag424-pcsc (GitHub, lucia-malickova) | MIT según los metadatos de GitHub, sin acceso al repositorio | No leído ni adoptado: corrige la entrada de la sección 3, que lo daba por punto de partida sin haberlo leído | |
| pyscard 2.3.2 | LGPL-2.1, `LICENSE` leído | Descartado: la herramienta es de Node | |
| vsmartcard (lector virtual de pcscd) | GPL-2.0 o posterior, copyright de Debian leído | Solo programa externo de prueba, opcional; no se incorpora ni se distribuye | `scripts/nfc/provision/puente-vpcd.mjs` (solo el protocolo, sin su código) |
| JamesLMilner/terra-draw (+ adaptador MapLibre) | MIT | Adoptado: dibujo y edición del polígono | `src/componentes/fichaje/Mapa.tsx` |
| maplibre/maplibre-gl-js | BSD-3-Clause | Adoptado: mapa | idem y `public/maplibre-gl-worker.mjs` |
| kazuhikoarase/qrcode-generator | MIT | Adoptado: dibujar el QR de la tableta | `src/fichaje/qr-imagen.ts` |
| szimek/signature_pad | MIT | Adoptado como dependencia: lienzo de la firma manuscrita al fichar | `src/componentes/fichaje/FirmaPad.tsx` |
| denoland/deno (paquete npm `deno`) | MIT | Solo herramienta de prueba: ejecuta las funciones de borde reales en el recorrido; no entra en el producto | `scripts/e2e-fichaje/deno-lanzador.ts`, `deno.json` |
| ever-co/gauzy | AGPL-3.0 | Solo estudiado (flujo de fichaje y quiosco del seguimiento de tiempo): no se copió código | |
| horilla-opensource/horilla | LGPL-2.1 | Solo estudiado (módulos `attendance`, `geofencing`, `facedetection`, `biometric`): no se copió código | |
## Activos y almacén, parte de visita con prueba (D-ACT-*, 17-12-2026)

Licencia leída del archivo LICENSE de cada copia en `/home/user/ref/`.

| Proyecto | Licencia | Qué se hizo | Dónde queda |
|---|---|---|---|
| `pdfmake` 0.3.16 | MIT (Copyright 2014-2015 bpampuch, 2016-2026 liborm85) | Adoptado como dependencia: informe de visita, hojas de entrada, salida, avería y combinada, inventario y etiquetas | `src/activos/pdf.ts`, `pdfmake.d.ts` |
| `qr.js` (dentro de pdfmake, `js/qrEnc.js`) | Dominio público / CC0 | Copiado con el envoltorio CommonJS quitado | `src/activos/qr/qrEnc.ts`, `src/activos/qr.ts` |
| `jsqr` 1.4.0 | Apache-2.0 | Adoptado como dependencia para leer el QR de la cámara | `src/componentes/activos/EscanerQr.tsx` |
| `inventree/InvenTree` | MIT | Adaptado en concepto, sin copiar código: lista de estados de existencias y tipos de historial de movimiento (alta, salida, devolución, avería, traslado, baja) | migración `20261224000100`, `act.movimiento`, `src/activos/tipos.ts` |
| `Shelf-nu/shelf.nu` | AGPL-3.0 | Solo estudiado: estados disponible, en custodia y fuera de servicio por separado, códigos secuenciales, QR por elemento, cantidad mínima. Reimplementado. Las reservas no se han construido | `act.activo`, `act.nuevo_codigo` |
| `snipe/snipe-it` | AGPL-3.0 | Solo estudiado: fecha prevista de devolución (`expected_checkin`), etiquetas de estado, mantenimiento. Reimplementado | `act.prestamo`, vencidos |
| `fleetbase/fleetbase` | AGPL-3.0 | Solo estudiado: órdenes de trabajo, prueba de entrega con firma y foto. Reimplementado | `act.visita`, `act.visita_foto` |
| `ever-co/gauzy` | AGPL-3.0 | Solo estudiado: `packages/route-planner` (vecino más cercano y distancia haversine). Reimplementado con mejora 2-opt | `src/visitas/ruta.ts` |
| `Hopding/pdf-lib`, `foliojs/pdfkit` | MIT | Evaluados y descartados a favor de pdfmake, que trae maquetación de tablas y columnas | ninguno |

Piezas propias: lector y escritor de XLSX (`src/activos/xlsx.ts`, con `DecompressionStream`), bandeja de salida
cifrada y sin red (`src/activos/bandeja.ts`), cadena de movimientos por elemento y huella del informe anclada en el
libro, página pública de solo lectura.
## Nómina, firma de hojas de horas y exportación a la gestoría (D-NOM-1, 17-12-2026)

Licencias leídas de los archivos LICENSE de los clones (`/home/user/ref` y `/home/user/ref2`) el 17-12-2026.

| Proyecto | Licencia | Qué se hizo | Dónde |
|---|---|---|---|
| `exceljs/exceljs` 4.4.0 | MIT (Guyon Roche) | Retirado: nómina y rejilla comparten ahora un único Excel propio, sin dependencias (D-REJ-12). | `src/lib/xlsx.ts` |
| `bpampuch/pdfmake` 0.3.16 | MIT | Adoptar como dependencia para el PDF de la hoja de horas, con carga diferida | `src/nomina/hoja-pdf.ts` |
| `szimek/signature_pad` 5.1.9 | MIT | Adoptar como dependencia para la firma manuscrita; se leyó `src/signature_pad.ts` (eventos `endStroke`, `toDataURL`, `fromData`) para conservar el trazo al girar el móvil | `src/componentes/nomina/LienzoFirma.tsx` |
| `bbalet/jorani` | MIT | Adaptar el modelo, sin código: `Dayoffs_model.php` (festivo de día, mañana o tarde, medio día = 0,5) pasa a `nomina.festivo`; `Overtime_model.php` (horas extra solicitadas, aceptadas o rechazadas) inspira la decisión pagar o recuperar de `nomina.compensacion`; `Entitleddays_model.php` (días con derecho por contrato o persona) confirma el modelo de saldo, que OpskrOn ya tenía en `l4` | `supabase/migrations/20261225000100_nomina_y_firma.sql` |
| `vbuch/node-signpdf` | MIT | Estudiado (`packages/signpdf/src/signpdf.js`: marcador `ByteRange` y `Contents` rellenados después de calcular el resumen). Firma PAdES con certificado: no se adopta, porque exige un certificado de la empresa que OpskrOn no custodia. El sello de las hojas es una entrada de la cadena SHA-256 de auditoría del cliente | `nomina.hoja_firma` |
| `MatthiasValvekens/pyHanko` | MIT | Estudiado (`pkgs/pyhanko/src/pyhanko/sign/timestamps/api.py`: solicitud RFC 3161 con resumen y nonce). Un sello de tiempo de una autoridad externa queda como mejora: el libro de OpskrOn ya ancla la hora, y la cabecera externa de `ledger` puede publicarse en una autoridad cuando exista contrato | pendiente |
| `documenso/documenso` | AGPL-3.0 | Solo estudiado: `packages/lib/constants/envelope-reminder.ts` (primer recordatorio tras N días, repetición cada M días, tope de ventana de 30 días y de número de recordatorios, por destinatario). OpskrOn reimplementa el esquema propio: cada N días hasta M veces, configurable por cliente | `nomina.recordatorio` |
| `docusealco/docuseal`, `LibreSign/libresign`, `opensignlabs/opensign` | AGPL-3.0 | Solo estudiados (estados del firmante, envío, reenvío). No se copia nada | |
| `frappe/hrms` | GPL-3.0 | Solo estudiado (`compensatory_leave_request`: horas extra que generan permiso compensatorio). No se copia nada | |

Formatos de importación de a3innuva Nómina, A3Nom, Sage Nóminas y ContaSol: NV. Las fuentes encontradas son artículos de terceros, no la documentación del fabricante. OpskrOn no los inventa: los deja como perfiles de exportación editables y marcados «sin verificar». Falta contrastar con la documentación de cada fabricante o con la gestoría cliente: columnas y orden, códigos de concepto, separador y decimal, codificación, formato de fecha y si la importación pide una fila por concepto.
## Planificación completa (bloque rejilla, D-REJ-1 a D-REJ-11, 17-12-2026)

Licencias leídas de los archivos LICENSE de los clones en `/home/user/ref/` el 17-12-2026.

| Proyecto | Licencia | Uso | Dónde |
|---|---|---|---|
| `timefold-solver` y `timefold-quickstarts` (ejemplo de turnos de empleados) | Apache-2.0 | Adaptado: el conjunto de restricciones de `use-cases/employee-scheduling/.../EmployeeScheduleConstraintProvider.java` se reimplementó en TypeScript. No se copió código | `src/planificacion/solver/` |
| `clauderic/dnd-kit` | MIT | Ya era dependencia (`@dnd-kit/core`); se sigue usando para arrastrar turnos en la rejilla, sin cambios | `src/componentes/planificacion/` |
| `namespace-ee/react-calendar-timeline` | MIT | Solo estudiado (vista de línea de tiempo por recurso); no se incorporó | n/a |
| `jorani/jorani` | MIT | Adaptado el modelo (tipos de permiso, derechos con vigencia y arrastre, media jornada, festivos y días de contrato, estados) escrito de nuevo en SQL; no se copió código PHP (`legacy/application/models/Leaves_model.php`, `Entitleddays_model.php`, `Types_model.php`, `Dayoffs_model.php`, `Contracts_model.php`) | `supabase/migrations/20261223000100_planificacion_completa.sql` |
| `PapaParse` | MIT | Estudiada la regla `escapeFormulae` del CSV; reescrita | `src/planificacion/exportar.ts` |
| `exceljs` | MIT | Probado y retirado: una dependencia transitiva (`buffers`) no declara licencia (D-REJ-10). Excel con escritor propio | `src/planificacion/xlsx.ts` |
| `horilla-opensource/horilla` | LGPL-2.1 | Solo estudiado (plantillas de turno, rotación, contadores): reimplementado sin copiar | n/a |
| `ever-co/gauzy` | AGPL-3.0 | Solo estudiado (partes de horas y planificación): reimplementado sin copiar | n/a |
| `solidtime-io/solidtime` | AGPL-3.0 | Solo estudiado (partes y proyectos): reimplementado sin copiar | n/a |
## Altas de trabajadores y funcionamiento sin red (D-ALTA-01, 17-12-2026)

| Pieza | Licencia (leída del archivo LICENSE) | Decisión y dónde se usa |
|---|---|---|
| PapaParse 5.5.3 | MIT, Copyright (c) 2015 Matthew Holt | Adoptada como dependencia: lectura de CSV (`src/altas/lector.ts`) y generación del informe de rechazadas con `escapeFormulae` (`src/altas/informe.ts`) |
| ExcelJS 4.4.0 | MIT, Copyright (c) 2014-2019 Guyon Roche | Usada y RETIRADA (D-ALTA-20): leía .xlsx y generaba el informe de rechazadas; ahora lo hace el motor propio `src/lib/xlsx.ts`, contrastado con ella en 160 filas × 28 columnas (0 diferencias). |
| qrcode-generator 2.0.4 | MIT, Kazuhiko Arase (campo `license` de su `package.json`) | Adoptada como dependencia: QR de las invitaciones en SVG (`src/altas/qr.ts`) |
| SheetJS (`SheetJS/sheetjs`) 0.18.12 | Apache-2.0, Copyright (C) 2012-present SheetJS LLC | Estudiada y no elegida: el paquete de npm quedó en 0.18.5 y las versiones nuevas no están en npm |
| RxDB (`pubkey/rxdb`) | Apache-2.0, Copyright 2016-2026 Daniel Meyer and contributors | Estudiado el protocolo de réplica (`src/replication-protocol/upstream.ts`, `conflicts.ts`, `checkpoint.ts`) y adaptado el modelo, sin copiar código, a `src/sinred/mutaciones.ts` |
| Electric (`electric-sql/electric`) | Apache-2.0 | Estudiado el modelo de formas con versión y reconsulta completa (`packages/typescript-client/src/shape-stream-state.ts`) y adaptado a `src/sinred/instantanea.ts`, sin copiar código |
| Gauzy (`ever-co/gauzy`) | AGPL-3.0 | Solo estudiado (importación y alta de empleados); código no copiado |
| Horilla (`horilla-opensource/horilla`) | LGPL-2.1 | Solo estudiado (`employee/views.py` `work_info_import`, `employee/methods/methods.py` `process_employee_records`); código no copiado |
| solidtime (`solidtime-io/solidtime`) | AGPL-3.0 | Solo estudiado (`app/Service/InvitationService.php`, `Import/`); código no copiado |

Segunda entrega (17-12-2026): sin código copiado nuevo. Las reservas (D-ACT-16) se reimplementan a partir de lo estudiado en Shelf.nu (AGPL-3.0: estados de reserva, y que el préstamo respete las reservas ajenas); la lógica de solapes por máximo simultáneo es propia. El lector de cámara sigue siendo jsQR (Apache-2.0) y el vídeo falso de pruebas usa `qrcode-generator` (MIT, ya del proyecto) por el generador del bloque de fichaje. La llave del teléfono reutiliza `@simplewebauthn` (MIT) y la tabla de pruebas del bloque de fichaje.

### Segunda entrega del bloque (D-NOM-10 a D-NOM-17, 17-12-2026)

| Proyecto o fuente | Licencia | Qué se hizo | Dónde |
|---|---|---|---|
| `Stuk/jszip` 3.10.1 | MIT o GPL-3.0 (se elige MIT) | Adoptar como dependencia directa para leer .docx y .odt | `src/nomina/extraer-texto.ts` |
| `mozilla/pdf.js` (`pdfjs-dist` 4.10.38) | Apache-2.0 | Adoptar como dependencia para el texto de un PDF con capa de texto; el trabajador se sirve como recurso estático (`build:app` lo emite). Sin OCR: un PDF escaneado se avisa | `src/nomina/extraer-texto.ts` |
| BOE: resoluciones de la Dirección General de Trabajo sobre fiestas laborales (BOE-A-2025-21667 para 2026 y BOE-A-2026-21254 para 2027) | Condiciones de reutilización del BOE (licencia tipo de 27-06-2024, leídas el 17-12-2026): uso comercial permitido; hay que citar la fuente, no desnaturalizar, no sugerir carácter oficial, mencionar la fecha de actualización y señalar las adaptaciones | Datos adoptados con script reproducible. No incluye fiestas locales (las publica cada comunidad en su boletín): quedan para introducir a mano | `scripts/calendario/generar-calendario-boe.mjs`, `src/nomina/calendarios/` |
| `docusealco/docuseal` | AGPL-3.0 | Solo estudiado: `lib/submitters.rb` (los firmantes se agrupan por `order`; el mismo orden firma en paralelo y solo firma quien tiene completados todos los grupos anteriores). Reimplementado en `nomina.documento_firmante.orden` | `api.documento_firmar` |
| `LibreSign/libresign` | AGPL-3.0 | Solo estudiado: `lib/Db/SignRequest.php` (`signing_order`, por defecto 1) y `lib/Service/File/SignersLoader.php` (comprueba que los de orden menor hayan firmado). Reimplementado, con la mejora de encadenar cada firma con el hash de la anterior | `nomina.hash_firma_doc` |
| `frappe/hrms` | GPL-3.0 | Solo estudiado: `full_and_final_statement` (tablas de importes a pagar y a cobrar, estado, validación de la fecha de baja, totales, bloqueo si quedan partidas sin liquidar) y `compensatory_leave_request` (horas trabajadas en festivo que generan saldo de descanso). Reimplementado sin código como finiquito con conceptos a favor y a cargo | `api.nomina_finiquito_*` |
| pg_cron | PostgreSQL License | Se usa si la extensión existe (Supabase la ofrece); no se instala aquí. pgmq no hace falta: la cola es `avisos.cola` | `nomina.programar_tareas` |

Documentación del fabricante leída el 17-12-2026 (ninguna publica el diseño de columnas de un archivo de importación; los cuatro perfiles siguen «no verificados» con la razón guardada en `nomina.perfil_export.verificacion`): a3asesor Nom (a3responde.wolterskluwer.com, «Incidencias Excel: cómo exportar/importar incidencias a Excel» y «cómo crear formatos Excel»: el Excel lo exporta la aplicación, solo versión PLUS, su estructura no se puede modificar); a3innuva Nómina (taasupportportal.wolterskluwer.com, «Cómo generar un listado con los conceptos variables»: solo explica la exportación; el tema «Entrada datos Excel» no se leyó); Sage Despachos Connected (es-kb.sage.com, «plantillas de conceptos»: la plantilla la genera un asistente de la aplicación); ContaSOL: sin documentación del fabricante localizada (solo guías de terceros, descartadas).
| `namespace-ee/react-calendar-timeline` | MIT (Marius Andra, Namespace OÜ) | Estudiado y reescrito, sin copiar código: `calculateXPositionForTime`/`calculateTimeForXPosition` (tiempo y píxeles), `collision` y `groupStack` (carriles), `iterateTimes` (escala) y `calculateInteractionNewTimes` (ajuste al arrastrar). No se adopta por exigir moment, interactjs y React anterior a 19 (D-REJ-20). | `src/planificacion/linea-tiempo.ts`, `src/componentes/planificacion/LineaTiempo.tsx` |
| `shadcn-ui/ui` | MIT (shadcn) | Solo estudiado, sin copiar código: `apps/v4/registry/new-york-v4/ui/sidebar.tsx` (menú que se convierte en hoja en móvil, atajo de teclado, estado activo por entrada, ancho por variable CSS). Se reescribió sin Radix ni Tailwind (D-REJ-21). | `src/lib/navegacion.ts`, `src/componentes/navegacion/` |
| `mantinedev/mantine` | MIT (Vitaly Rtishchev) | Solo estudiado: `NavLink` (grupos plegables con aria-expanded y aria-controls) y `AppShell` (barra lateral que se pliega y cajón en pantallas estrechas). | `src/componentes/navegacion/MenuConsola.tsx` |


### Asistente externo (IA-EXTERNA, D-IA-1 a D-IA-14, 17-12-2026)

| Proyecto o fuente | Licencia | Qué se hizo | Dónde |
|---|---|---|---|
| `vercel/ai` (`ai` 7.0.186 y los paquetes `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai-compatible`) | Apache-2.0, Copyright 2023 Vercel, Inc. (leído en `LICENSE` y en cada `package.json`) | Adoptado como dependencia de la función de borde: capa de proveedores intercambiable, búsqueda con fuentes citadas (Google y Anthropic) y servicio compatible con OpenAI | `supabase/functions/_shared/ia_externa_proveedores.ts`, `supabase/functions/asistente-externo/index.ts` |
| `ItzCrazyKns/Perplexica` | MIT, Copyright (c) 2026 ItzCrazyKns | Estudiado y reescrito, sin copiar código ni texto: clasificador pequeño, recuperación y redacción con citas [n] solo de fuentes existentes | `_shared/ia_externa_proveedores.ts` (instrucciones y recuperación con SearXNG), `_shared/ia_externa_riesgo.ts` (clasificador) |
| SearXNG | AGPL-3.0 | Solo se llama por HTTP si la empresa lo indica; no se incorpora código | `_shared/ia_externa_proveedores.ts` |
| Gemini de pago (Búsqueda de Google), Claude (búsqueda web), DeepSeek | Términos de servicio | Se admiten los dos primeros con clave de pago de la empresa; DeepSeek no se incluye (datos en China, investigaciones europeas). Investigación del coordinador, no repetida | D-IA-3 |

## Acceso escalonado y vinculación de dispositivo (D-ACC-*), 17-12-2026

| Proyecto | Licencia (archivo LICENSE leído) | Qué se hizo | Dónde |
|---|---|---|---|
| `keycloak/keycloak` (clon en `/home/user/ref/keycloak`, 875feff) | Apache-2.0 | Solo estudiado, sin copiar: `services/.../authenticators/conditional/ConditionalLoaAuthenticator.java` (nivel configurado, nivel pedido y `loa-max-age`: un nivel ya alcanzado vale dentro de su antigüedad) y `ConditionalRoleAuthenticator.java` (la exigencia depende del rol). De ahí salen el nivel mínimo por rol, la ventana de reautenticación y que un nivel superior cumpla uno inferior. | `acceso.politica`, `acceso.exigir_reciente` |
| `ory/kratos` (clon en `/home/user/ref/kratos`, b86338d) | Apache-2.0 | Solo estudiado, sin copiar: `session/session.go` (sesión con nivel AAL, métodos AMR con su momento y dispositivos de la sesión) y `session/manager_http.go` `IsPrivileged` junto a `privileged_session_max_age` (una sesión es privilegiada si el último factor es más reciente que la ventana). Se reimplementó con el claim `amr` de Supabase y la tabla de llaves comprobadas por sesión. | `acceso.factores_de`, `acceso.exigir_reciente`, `acceso.vinculo_sesion` |
| `MasterKale/SimpleWebAuthn` | MIT | Adoptado (ya era dependencia): `@simplewebauthn/server` en la función `acceso` y `@simplewebauthn/browser` en el cliente para registrar y comprobar la llave con verificación de usuario obligatoria. | `supabase/functions/_shared/acceso.ts`, `src/acceso/cliente-acceso.ts` |
| `hectorm/otpauth` (clon en `/home/user/ref/otpauth`, bfac4ef) | MIT | Adoptado como dependencia de desarrollo para generar y verificar TOTP en el simulador y el recorrido. No se usa en producción (lo hace Supabase Auth). | `scripts/e2e-acceso/servidor.mjs`, `scripts/e2e-acceso/recorrido.mjs` |
| Alta de dispositivo con código de un solo uso de 1.3 | propio | Reutilizado: `dispositivos.codigo_alta` y `dispositivos.borde_canjear_alta` emiten y canjean el código de un gestor. | `api.emitir_codigo_dispositivo`, `api.acceso_canjear_codigo` |


### Equipo: tareas, tablón, chat y formularios (D-EQ-1 a D-EQ-21, 17-12-2026)

Licencias leídas en los archivos LICENSE de `/home/user/ref/` el 17-12-2026.

| Proyecto o fuente | Licencia | Qué se hizo | Dónde |
|---|---|---|---|
| `kanboard/kanboard` | MIT, Copyright (c) Frédéric Guillot | Adaptado a SQL, sin copiar texto: repetición de tareas al completar (factor, unidad, base vencimiento o acción, estado pendiente o procesada, acotado a fin de mes) | `equipo.siguiente_vencimiento`, `equipo.repetir_tarea` en `20270101000100_equipo.sql` |
| `zulip/zulip` | Apache-2.0 | Estudiado y reescrito: petición idempotente, marcas de lectura por mensaje, clave canónica de conversación directa (`huddle_hash`), menciones | funciones `api.equipo_enviar_mensaje`, `api.equipo_marcar_leido`, `api.equipo_directo` |
| `RocketChat/Rocket.Chat` | MIT fuera de `ee/` y de `apps/meteor/ee/` | Estudiado: retención por sala que sustituye a la global, moderación con registro, estados del mensaje | `equipo.ajuste`, `equipo.purgar_canal`, `api.equipo_moderar` |
| `go-vikunja/vikunja` | AGPL-3.0 | Solo estudiado, sin copiar: tareas con repetición, prioridades, asignados y vistas | diseño de `equipo.tarea` |
| `plankanban/planka` | PLANKA Community License 1.1 | Solo estudiado, sin copiar: tarjetas con listas de comprobación y actividad | diseño de `equipo.tarea_item` y `equipo.tarea_evento` |
| `mattermost/focalboard` y `mattermost/mattermost` | AGPL y licencia comercial con algunos directorios Apache-2.0 | Solo estudiados, sin copiar: identificador de publicación pendiente, estado de entrega | diseño de la cola del móvil |
| Documentación de Supabase Realtime (canales privados, difusión, presencia) | Documentación pública | Consultada: políticas sobre `realtime.messages`, `realtime.send` | `equipo.instalar_politicas_realtime`, `src/componentes/equipo/ProveedorEquipo.tsx` |

## Rondas de vigilancia (D-RON-1 a D-RON-20, 17-12-2026)

No existe un proyecto abierto sólido de rondas de vigilancia con placa NFC firmada, orden, informes verificables y varias empresas: es un hueco, de modo que se construye. No se copió código de ningún proyecto; todo se reimplementó. Licencias leídas del archivo LICENSE.

| Proyecto | Licencia | Decisión | Qué se tomó |
|---|---|---|---|
| `danaikointa-maker/Smart-Guard-Tour` | GPL-3.0 | Estudiado, no incorporado | Ideas de producto: puntos con foto y marcas de calidad, SOS, incidencias, panel agregado público, lectura NFC con QR de respaldo |
| `Koh-01/K-Guard` (Flutter) | sin licencia | Estudiado, no incorporado | Reglas de orden entre puntos y categorías de incidencia |
| `hugginssd/Monitoring-App` | sin licencia | Estudiado, no incorporado | Estructura básica de ronda y punto |
| `jkbrzt/rrule` (rrule.js) | BSD-3-Clause | Estudiado | Semántica de recurrencia (días, intervalos, franjas) para `ron.generar_programacion`; no se usó la biblioteca |
| `traccar/traccar` | Apache-2.0 | Estudiado | Idea de geocerca con radio y evaluación en el servidor; se reutiliza `fich.evaluar_geocerca` ya existente |
| `GoogleChrome/samples` (web-nfc) | Apache-2.0 | Estudiado, reescrito | Uso de `NDEFReader.scan` y del evento `reading` en `src/rondas/nfc.ts` |
| `nfc-developer/sdm-backend` | MIT | Ya adoptado por el bloque de placas | Verificación SDM existente (`dispositivos.verificar_sdm`), sin cambios |
| `signature_pad`, `jsqr`, `qrcode-generator`, `pdfmake` | MIT, Apache-2.0 o similar (ya en el repositorio) | Reutilizados como dependencia | Firma táctil, lectura de QR con la cámara, QR de etiquetas y PDF de informes y etiquetas |
| Reutilizado del repositorio | propio | Adaptado | Bandeja cifrada de `ProveedorBandeja`, `fich.evaluar_geocerca`, patrón `pub_visitas`, motor `src/lib/xlsx.ts`, `ledger.ingerir` y `registrar_auditoria` |

## Horas por cliente y rentabilidad (D-HOR-1 a D-HOR-17, 17-12-2026)

Licencias leídas del archivo LICENSE de `/home/user/ref/` el 17-12-2026. No se copió código de ningún proyecto.

| Proyecto o fuente | Licencia | Qué se hizo | Dónde |
|---|---|---|---|
| `solidtime-io/solidtime` | AGPL-3.0 | Solo estudiado (`app/Service/BillableRateService.php`, `TimeEntryAggregationService.php`): tarifa por miembro, proyecto y organización, importe congelado y visibilidad de tarifas por rol (`employees_can_see_billable_rates`). Reimplementado sin código: versiones de tarifa con vigencia, y permiso por rol definido por la empresa | `horas.tarifa`, `horas.coste_hora`, `horas.ajuste` |
| `ever-co/gauzy` | AGPL-3.0 | Solo estudiado (partes de horas y proyectos con clientes): la jerarquía cliente, proyecto y entrada de horas | `horas.cliente`, `horas.servicio` |
| `frappe/hrms` | GPL-3.0 | Solo estudiado (hoja de horas con coste y facturación por actividad); nada copiado | informe de rentabilidad |
| `bpampuch/pdfmake` 0.3.16 | MIT | Reutilizado como dependencia ya presente (carga diferida) | `src/horas/exportar.ts` |
| Motor `src/lib/xlsx.ts` | propio | Reutilizado | `src/horas/exportar.ts` |
| Reutilizado del repositorio | propio | `l1.tramos`, `l4.turnos_vigentes`, `plan.fichaje_turno`, `horario.proyecto`, `act.cliente_final`, `ledger.auditar_core`, el patrón de funciones de api con `l1.sesion()` y de vistas `security_invoker` de nómina | `supabase/migrations/20270104000100_horas_por_cliente.sql` |

No hay en el catálogo un componente abierto de permisos de dinero por rol con RLS que sirva: se construyó con la tabla de ajustes y tres capas (RLS, función de permiso, informe sin dinero).
## Pausas e incidencias del día (D-PAU-1 a D-PAU-23, 17-12-2026)

No se copió código de ningún proyecto. Se estudiaron dos proyectos de recursos humanos para decidir qué reglas de tolerancia y qué registros separados convenía tener, y se reimplementó todo sobre el libro existente.

| Proyecto | Licencia | Decisión | Qué se tomó |
|---|---|---|---|
| `frappe/hrms` (`hr/doctype/shift_type`) | GPL-3.0 | Solo estudiado | Idea de periodos de gracia en la entrada y la salida y de margen antes de dar la ausencia: tolerancias de entrada y salida configurables |
| `horilla-opensource/horilla` (`attendance/models.py`) | LGPL-2.1 | Solo estudiado | Idea de tiempo de gracia y de registrar la entrada tardía o la salida anticipada como un registro aparte: incidencias separadas del libro |
| Reutilizado del repositorio | propio | Adaptado | `api.fichar`, `ledger.ingerir`, cola cifrada de la app, `avisos.cola`, `src/lib/xlsx.ts`, `planificacion/exportar`, patrón de versiones de `l1.politica_version` |

## Sitio público vivo (D-SIT-1 a D-SIT-10, 17-12-2026)

Licencias leídas de los archivos LICENSE de los clones en `/home/user` el 17-12-2026. Ningún proyecto de esta tabla aporta código al sitio: aportan criterio, listas de comprobación y herramientas de desarrollo.

| Proyecto | Licencia | Decisión | Uso |
|---|---|---|---|
| `blader/humanizer` | MIT | Aplicado a mano como criterio | Sus 26 patrones de escritura (palabras de relleno, tríadas, falsos rangos, elogios vacíos, guiones largos) se aplicaron al repasar todos los textos de `sitio/messages/es.json` y `sitio/src/lib/legal.ts`. Está pensado para inglés; no se ejecutó como habilidad. Cambios típicos: frases concretas con cifras reales, voz activa, sin «soluciones integrales» ni «potenciar» |
| `agricidaniel/claude-seo` | MIT | Aplicado como lista de comprobación | De `skills/seo-technical` y `seo-schema`: robots.txt y sitemap.xml coherentes con el modo, canónica y hreflang, un solo h1, título de 60 caracteres o menos y descripción de 60 a 165 en cada página (comprobado en `sitio/scripts/e2e.mjs`), datos estructurados Organization, WebSite, BreadcrumbList, FAQPage y Offer con precios reales, imágenes con alt, ancho y alto y carga diferida. No se ejecutaron sus scripts ni se usaron sus APIs de pago |
| `nutlope/hallmark` | MIT | Ya aplicado (rediseño del 16-12-2026) y mantenido | Guía de diseño (escala tipográfica corta, filetes antes que cajas, movimiento con propósito) que ya recogía `sitio/src/app/globals.css`; se siguió al añadir recorrido, hechos y comparativa. No se ejecutó su analizador |
| `heygen-com/hyperframes` | Apache-2.0 | Evaluado y descartado por ahora | Convierte HTML en MP4 con Chromium y FFmpeg. No se usó porque el recorrido animado de pantallas ya funciona en la página con las capturas reales (unos 60 KB por pantalla frente a más de 1 MB de un MP4), respeta `prefers-reduced-motion` y no añade peso al presupuesto de 200 KB. Queda como opción para un vídeo explicativo de 20 a 30 segundos cuando el propietario lo pida; habría que instalarlo desde npm, lo que hoy no se hizo |
| `szimek/signature_pad`, `pdfmake` y demás de bloques previos | MIT | Sin cambios | No se tocan |
| 21st.dev (`mcp__21st__check`) | servicio | Usado como revisión | Revisión de reglas de interfaz del código nuevo (ver informe); no se copió ningún componente |
| Magnific (plan del propietario) | servicio de pago del propietario | Usado | 4 ilustraciones de sector, 540 créditos; lista de prompts en `docs/presentacion/magnific.md` |
| Fontsource Inter, Space Grotesk y Space Mono | SIL OFL 1.1 | Sin cambios | Tipografías autoalojadas del sistema de marca |
| Listas públicas de precios de otros programas | información pública | Usado con cita | `sitio/messages/es.json` (`comparativa.filas`): precios publicados por cada proveedor, con enlace y fecha de consulta. No se usó la propuesta privada de ningún proveedor |

Descartado en el sitio: las maquetas SVG del panel (`docs/diseno_paneles/maquetas`), que sustituyeron las capturas reales, y el cuadrante animado de datos inventados de la portada.

## Base visual y panel de la consola (bloque UI, D-UI-1 a D-UI-8, 17-12-2026)

Licencias leídas de los archivos LICENSE. Este bloque cumple la fila «Sistema de diseño y componentes del panel» de la sección 1 de este catálogo, que estaba en «Adoptar» sin ejecutar.

| Proyecto | Licencia | Decisión | Uso |
|---|---|---|---|
| `shadcn-ui/ui` (`apps/v4/registry/new-york-v4/ui`) | MIT | Copiado | 44 componentes en `src/componentes/ui/shadcn/` (accordion, alert, alert-dialog, avatar, badge, breadcrumb, button, button-group, card, chart, checkbox, collapsible, context-menu, dialog, dropdown-menu, empty, field, hover-card, input, input-group, item, kbd, label, menubar, native-select, navigation-menu, pagination, popover, progress, radio-group, scroll-area, select, separator, sheet, skeleton, slider, spinner, switch, table, tabs, textarea, toggle, toggle-group, tooltip). Cada archivo conserva su origen en una línea de cabecera. |
| Tailwind CSS 4 | MIT | Adoptado sin «preflight» | `src/app/tailwind.css`: solo tema y utilidades, con `important`, para que las pantallas actuales no cambien. Se comprobó píxel a píxel en 28 capturas (D-UI-2). |
| TanStack Table 8.21.3 | MIT | Adoptado | `TablaDatos`: orden, búsqueda, paginación, columnas visibles y exportación. Se fija la versión 8 y no la 9 porque la 8 es la que documentan shadcn/ui y su guía de tablas (D-UI-3). |
| Recharts 3.11 | MIT | Adoptado a través del componente chart de shadcn/ui | `graficos.tsx`: barras, líneas, áreas y anillo con colores que cambian con el tema. |
| MapLibre GL JS | BSD-3-Clause | Reutilizado (ya estaba en el repositorio por el bloque de fichaje) | Mapa de sedes del panel. |
| `shadcn-ui/ui` bloque `dashboard-01` | MIT | Solo estudiado como referencia de composición | La composición de tarjetas de indicadores, gráfica y tabla del panel se inspira en él; el código del panel es propio. |
| Bizneo y Kronjop (capturas de `ESTUDIO_CAPTURAS_COMPETENCIA.md`) | Productos comerciales | Solo referencia funcional, sin copiar nada | Sirvieron para decidir qué piezas faltan (galería, sección «Piezas que aún no existen»). |

## Fichaje con placa y tarjeta NFC (D-NFC-01 a D-NFC-08, 19-12-2026)

Nota completa: `docs/descubrimiento/NFC_FICHAJE_SDM.md`.

| Proyecto | Licencia (leída del LICENSE) | Uso | Dónde |
|---|---|---|---|
| `nfc-developer/sdm-backend` | MIT | Solo contraste: sus vectores comprueban el verificador; no se copió código | `supabase/tests/vectors/sdm_v1.json` |
| NXP AN12196 y AN10922 | Documentación técnica | Construido desde la especificación: simulador de etiquetas y diversificación de claves; vector `sun1` incluido | `scripts/nfc/simulador.mjs`, `scripts/nfc/contraste.py`, `scripts/nfc-simulador.test.mjs` |
| `ntag424` de npm | AGPL | Descartado: ni se incorpora ni se estudia | |
| `ntag424-pcsc` | MIT | Candidato para la herramienta de provisión con lector USB del propietario; este bloque usa una placa simulada | |
| Plugin NFC de Capgo | MPL-2.0 | Sin modificar, para leer etiquetas y número de serie en la app nativa | `src/plataforma/nfc.ts` |
| `GoogleChrome/web-nfc` | Apache-2.0 | Solo estudiado: comportamiento de `NDEFReader` | `src/plataforma/nfc.ts`, doble de prueba del recorrido |
