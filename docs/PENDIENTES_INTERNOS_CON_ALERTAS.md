# Pendientes internos con alertas

Fecha de creación: 19-12-2026. Este es el lugar de lo que está sin terminar, sin verificar o por decidir. **No sale en el sitio ni en la app**: lo público no se divulga a sí mismo (CLAUDE.md, sección 9). Ningún pendiente de esta lista frena la construcción. Las alertas marcan lo que hay que cerrar antes de una fecha de apertura comercial o de un cambio de estado.

Cómo leerla: 🚨 es una alerta que bloquea abrir el producto a clientes reales, no construirlo. 🔶 es importante y tiene fecha cercana. ⚪ es mejora o seguimiento. «Quién» dice quién mueve la pieza.

## 🚨 Alertas antes de abrir a clientes reales

| N.º | Pendiente | Quién | Estado | Dónde está el detalle |
|---|---|---|---|---|
| 1 | Titular y sociedad: razón social, NIF, domicilio, registro y correo de privacidad en `sitio/src/datos/entidad.json` (el sitio ya los marca «por completar») | Propietario con abogado | Sin datos | `docs/abogado/PREGUNTAS_NUEVAS.md` N102 |
| 2 | Correo: buzones y alias de `opskron.com` en el hosting, servidor SMTP de Auth y apagar la confirmación automática de correos (`mailer_autoconfirm`) | Propietario (buzones) y equipo (Auth) | Sin hacer | `docs/negocio/ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md` |
| 3 | Pruebas con aparatos reales: etiqueta NTAG 424 DNA con lector USB, `NDEFReader` en Android, iPhone, tableta en quiosco | Propietario (compra), equipo (ejecución) | Verificado contra simulación a nivel de protocolo | `docs/guias/INVENTARIO_DE_COMPRA.md`, `scripts/nfc/provision/LEEME.md` |
| 4 | Pago con la tarjeta de prueba 4242 desde `app.opskron.com` en un navegador normal y llegada del evento al webhook alojado | Propietario | Sin ver | D-107 |
| 5 | Revisión del abogado del paquete completo (36 preguntas nuevas, 66 del dossier, 11 cláusulas, contrato de encargo, acta de aceptación) | Propietario | Paquete enviado al propietario | `docs/abogado/` |
| 6 | Publicar la app actual en `app.opskron.com` (logo, nombre de la PWA, alta con encargo) | Orden del propietario | Esperando orden | URLS_DE_ACCESO.md |
| 7 | Alertas automáticas de servicio sin cubrir por correo o push para vigilancia | Equipo | Sin construir | `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` |
| 8 | Seguro de responsabilidad civil y de ciberriesgo, y prueba de intrusión externa | Propietario | Sin hacer | análisis completo, hoja de ruta |
| 9 | Base de pago de Supabase con copias y restauración probada | Propietario (plan) y equipo (prueba) | Plan gratuito | análisis completo |

## 🔶 Importantes, con fecha

| N.º | Pendiente | Fecha | Estado |
|---|---|---|---|
| 10 | Pasar a fechas relativas las pruebas de base de datos con fechas fijas; la suite deja de valer el 15-01-2027 (las del grupo, hacia el 10-02-2027) | 15-01-2027 | Sin hacer |
| 11 | Corregir la regla «sin autoaprobación» de correcciones, que bloquea a una empresa de una sola persona (D-093 permite autónomos) | Antes de abrir | Sin hacer |
| 12 | Restablecer el segundo factor perdido de un administrador (pantalla y procedimiento) | Antes de abrir | Sin hacer |
| 13 | Periodo de gracia: que empiece solo con el alta, avisos por correo, que la puerta no cierre soporte ni cambios que endurecen la seguridad, cupo de altas y prórroga de 48 horas | Antes de abrir | Construido el núcleo; faltan estos ajustes |
| 14 | Aplicar en la base los topes por plan (D-094); hoy solo existe el de Gratis | Antes de abrir | Sin hacer |
| 15 | ~~Provisión remota de etiquetas: que la herramienta pida al servidor las claves derivadas de cada etiqueta, con sesión de instalador, para no enviar hardware ni entregar la clave maestra al ordenador de provisión (necesario para vender fuera de España)~~ | Antes del primer cliente fuera de España | ~~Diseño propuesto, sin construir~~ **Cerrado el 19-12-2026 en lo construible sin hardware** (D-109): migración `20270127000100`, ruta `/provision/*` de `fichaje-nfc`, opción `--remoto` de `scripts/nfc/provision/`, 275 comprobaciones pgTAP, 24 pruebas de la herramienta, 11 de la función y recorrido de 76 comprobaciones; aplicado al ensayo `opskron-ensayo`. Lo que queda va en los pendientes 50 a 55 |
| 16 | Sentry sin datos personales, notificaciones push, correo transaccional y rotación de la clave JWT | Antes de abrir | Sin hacer |
| 17 | Procedimiento de notificación de vulnerabilidades explotadas (Reglamento de Ciberresiliencia, desde el 11-09-2026) y avisos a la ENISA | Antes de abrir | Sin definir; pregunta N101 |
| 18 | Migrar a la base visual nueva las ~91 pantallas restantes y la pantalla de inicio por perfil | Continuo | En curso |

## ⚪ Seguimiento

| N.º | Pendiente | Estado |
|---|---|---|
| 19 | Recapturar las capturas del sitio con la marca nueva | Sin hacer |
| 20 | Hoja de economía unitaria y medición de coste real por cuenta en el primer piloto | Sin hacer |
| 21 | Certificaciones (ISO 27001 y 27701, SOC 2, ENS, ISO 42001) en fases | Hoja de ruta en `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`; sistema de gestión de ISO 27001 redactado en `docs/seguridad/iso27001/` (19-12-2026), con las lagunas en los pendientes 25 a 45 |
| 22 | Corregir el error de ESLint de `sitio/src/componentes/Asistente.tsx` | Sin hacer |
| 23 | Probar el sitio y la app en Safari, iPhone y Firefox | Sin hacer |
| 24 | Dominios `opskron.co` y `opskron.es`: se pueden comprar cuando el propietario quiera como redirecciones. Las placas llevan siempre el dominio `.com`, así que comprar otro dominio no las afecta | Decisión de gasto del propietario |

## 🔶 Capacidades que el sitio ya no lista y conviene construir o activar

El agente del sitio retiró de lo público lo que no existe o no está abierto. Son candidatas de construcción, en este orden de valor: modelo 4 Puente de cuadrilla (supervisor recolecta por Bluetooth o NFC local), escáner y modo kiosco de PDA, dictado de notas a texto (E2), búsqueda externa del asistente (línea del plan Completo en `precios.json`), correo de avisos (depende del SMTP), alta pública abierta al visitante, nivel de grupo en la matriz de precios y conexión de las horas netas con el cierre de nómina. Detalle en `docs/pendientes/CAVEATS_RETIRADOS_DEL_SITIO.md`.

## Sistema de gestión de seguridad (ISO/IEC 27001): lagunas reales, 19-12-2026

El sistema de gestión redactado está en `docs/seguridad/iso27001/`. Lo que sigue son las lagunas que ese trabajo encontró al contrastar los 93 controles con el repositorio: 15 cubiertos con evidencia, 52 parciales, 16 sin cubrir y 10 que no aplican o hereda el proveedor (`04_declaracion_de_aplicabilidad.md`). Nada de esto sale en el sitio ni en la app ni en el paquete de confianza, que solo describe lo que existe. Las fechas son las fases de `06_plan_de_implantacion.md` y son propuestas.

### 🚨 Bloquean abrir a clientes reales o enviar el paquete de confianza

| N.º | Pendiente | Quién | Estado | Dónde está el detalle |
|---|---|---|---|---|
| 25 | Revisor humano técnico independiente del libro, la criptografía y las funciones con privilegios. Es requisito de D-037 antes de datos reales y no se ha contratado | Propietario (contrata) | Sin contratar | `docs/PERFIL_REVISOR_HUMANO.md`; riesgo R-01 |
| 26 | Segundo factor en todas las cuentas de OpskrOn en los proveedores (GitHub, Supabase, Vercel, Bluehost, Stripe, cuentas de desarrollador de Apple y Google) con llaves físicas, y registro de su comprobación. No consta que esté activado | Propietario | Sin comprobar | `03_activos_y_riesgos.md` R-10 |
| 27 | Segundo custodio de la clave de envoltura `OPS_KEK_SDM` con copia cifrada fuera del servicio y acceso de dos personas, y una persona sustituta con acceso a las cuentas críticas. Hoy todo depende de una sola persona | Propietario | Sin hacer | R-03 y R-07; manual de instalación, apartado 3.2 |
| 28 | Proyecto de producción separado del de ensayo, y compilación de producción que falle si falta la URL de Supabase en lugar de caer en la del ensayo | Equipo y propietario (plan) | Sin hacer | R-25; `docs/ESTADO_Y_PENDIENTES.md`, pendiente del equipo |

### 🔶 Importantes, con fecha

| N.º | Pendiente | Fecha | Estado |
|---|---|---|---|
| 29 | Aprobar el sistema de gestión v1.0 (política, alcance, riesgos y declaración de aplicabilidad), nombrar responsable y sustituto y aceptar los riesgos residuales | 31-01-2027 | Borrador redactado, sin aprobar |
| 30 | Acuerdos de tratamiento de datos y certificados de cada proveedor archivados (Supabase, Vercel, Stripe, Bluehost, GitHub), a nombre del titular legal, que no existe | Después de 1 | Sin archivar |
| 31 | Sustituir los tokens de gestión de larga duración y privilegios amplios que usan los agentes por tokens acotados y con caducidad, y retirarlos al terminar el trabajo | Antes de datos reales | Sin hacer |
| 32 | Procedimiento propio de incidentes y de vulnerabilidades con contactos verificados (AEPD, CSIRT competente, plataforma única del Reglamento de Ciberresiliencia) y un simulacro. Ver también 17 | 31-01-2027 | Procedimiento redactado, sin verificar contactos ni ensayar |
| 33 | Copias del servicio alojado con restauración probada y objetivos de recuperación aprobados (ver 9) | 31-01-2027 | Plan gratuito |
| 34 | Cabecera de transporte estricto y política de seguridad de contenido: `next.config.ts` envía `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` y `Permissions-Policy`, y no envía política de seguridad de contenido; el transporte estricto no está verificado en producción | Antes de abrir | Sin hacer |
| 35 | Buzón `seguridad@opskron.com`, clave pública y `security.txt`, y texto de puerto seguro revisado por el abogado, para publicar la política de divulgación | Con 2 | Texto redactado, sin publicar |
| 36 | Guion de archivo de evidencias del sistema de gestión (`scripts/evidencias-sgsi.sh`), tarea periódica que ejecute `ledger.verificar_cadena` sobre todas las empresas e indicadores K1 a K3, K5 y K8. Esta tarea no tocó `scripts/` | 31-01-2027 | Sin construir |
| 37 | Retención de los historiales y artefactos de la integración continua (el plazo por defecto no se comprobó): exportarlos cada mes | Con 36 | Sin comprobar |
| 38 | Preguntas nuevas al abogado: Directiva NIS2 y su transposición, facturación electrónica, texto de puerto seguro de la política de divulgación, equivalencia del borrado de claves a la supresión de datos | Ola de preguntas siguiente | Sin añadir a `docs/abogado/PREGUNTAS_NUEVAS.md` |

### ⚪ Seguimiento

| N.º | Pendiente | Estado |
|---|---|---|
| 39 | Por definir: auditor interno independiente (perfil, condiciones y límites en `seguridad/iso27001/08_roles_y_requisitos_por_definir.md`, sección 3) y, si se quiere, consultor de análisis de brechas (F2 del plan, 30-06-2027) | Requisito pendiente; el gasto entra en el presupuesto de inversiones |
| 40 | Entidad de certificación: tres presupuestos y comprobación en el directorio de ENAC de su acreditación para ISO/IEC 27001 (F3) | Decisión de gasto del propietario |
| 41 | Modelo de acuerdo de confidencialidad y cláusulas de seguridad para colaboradores, plan de formación del propietario y lista de baja de accesos | Con el abogado |
| 42 | Política de dispositivos con requisitos mínimos de sistema y de parches para terminales y equipos propios | Sin hacer |
| 43 | Licencias de las fotografías de archivo de las tarjetas de sectores (D-092): sus términos no se verificaron | Sin comprobar |
| 44 | Por definir: oficina o almacén de placas (características, controles y alternativas en `seguridad/iso27001/08_roles_y_requisitos_por_definir.md`, sección 1; afecta a los controles 7.3 y 7.6) | Requisito pendiente, sin pregunta al propietario |
| 45 | Regla: el paquete de `docs/seguridad/iso27001/07_paquete_de_confianza/` no se envía mientras estén abiertos 1, 2, 8, 9, 16 y 26, salvo autorización escrita del propietario. Al cerrarlos, se reescriben las respuestas afectadas en `base_interna_respuestas.md` | Vigente |

## Hardware propio nivel 3 (placa o tarjeta con marca OpskrOn), 19-12-2026

Se proyecta y se construye desde ya con un lote piloto pequeño. Los puntos siguientes no frenan el diseño ni el pedido de presupuestos, y se resuelven antes de vender placas con marca propia a clientes reales.

| N.º | Pendiente | Tipo |
|---|---|---|
| 46 | 🔶 Búsqueda y registro de la marca OpskrOn antes de imprimirla en miles de placas (conflictos de nombre, clases de producto, países de venta) | Abogado de marcas |
| 47 | 🔶 Confirmar si una placa o tarjeta pasiva con etiqueta NTAG 424 DNA y marca propia entra en el Reglamento de Ciberresiliencia, en radiocomunicaciones y en residuos de aparatos, y qué seguro de producto exige | Abogado y organismo de ensayos (preguntas 1 y 5 de `negocio/HARDWARE_PROPIO_Y_FABRICANTE.md`) |
| 48 | ⚪ Pedir presupuestos de lotes de 50, 500 y 1.000 placas con marca, número de serie y QR grabados, y sustituir el coste NV de 2,50 euros del soporte por el real | Equipo, sin gasto |
| 49 | ⚪ Fijar la cláusula de garantía de placas y tarjetas (reposición por defecto de fabricación) y medir la tasa real de fallos en el lote piloto | Equipo y propietario |

## Provisión remota de etiquetas, 19-12-2026

Lo que dejó sin cerrar la construcción de D-109. Nada de esto frena construir ni probar con etiquetas simuladas.

| N.º | Pendiente | Quién | Estado |
|---|---|---|---|
| 50 | 🚨 Fijar el secreto `OPS_NFC_URL_BASE` de la función `fichaje-nfc` con la dirección definitiva (sobre `opskron.com`, que va grabada en la etiqueta) antes de preparar ninguna etiqueta que vaya a quedar instalada. Sin él el servidor graba la dirección de ensayo, que no abre ninguna página | Propietario decide la dirección exacta; el equipo fija el secreto | Sin hacer |
| 51 | 🚨 Primera provisión remota con una NTAG 424 DNA y un lector físicos, con la función ejecutada bajo Deno en un proyecto con Auth real y el módulo `placas_nfc` activo (hoy no lo está en el ensayo y no hay superadministrador). Complementa el pendiente 3 | Propietario (compra y activación), equipo (ejecución) | Verificado solo contra simulación |
| 52 | 🔶 Pantalla de la consola para habilitar y revocar instaladores, ver qué ha preparado cada uno y copiar los identificadores de sede y de persona que pide la herramienta. Hoy se hace con las funciones `instalador_habilitar`, `instalador_revocar`, `instaladores` y `provisiones` de la API | Equipo | API construida, pantalla sin construir |
| 53 | 🔶 Retirar o limitar la ruta anterior `dispositivos/provision/*` (entrega diez claves de una vez a un administrador, sin concesión ni límite de ritmo) cuando la remota esté validada con hardware | Equipo | Sin hacer, depende de 51 |
| 54 | ⚪ Probar la pregunta de contraseña y de código en una terminal interactiva real (con pty) y someter el protocolo a la revisión independiente del pendiente 25 | Equipo | Sin hacer |
| 55 | ⚪ Definir la retención de las tablas de solo inserción de rechazos y concesiones de provisión, y ajustar los límites de ritmo con volumen real del primer piloto. Valorar si el ordenador de provisión debe registrarse como dispositivo (hoy no se exige, a propósito) | Equipo | Sin definir |

## Integraciones con gestorías y suites de recursos humanos, 19-12-2026

Lo que dejó sin cerrar la construcción de D-110 a D-112. Nada de esto frena construir ni probar con datos sintéticos. Nada de esto se anuncia en el sitio ni en la app: lo público no afirma una integración con un programa concreto hasta que una gestoría real la haya validado.

| N.º | Pendiente | Quién | Estado |
|---|---|---|---|
| 56 | 🚨 Validar cada exportación específica de un programa con una gestoría real antes de afirmar compatibilidad con él: A3Nom, a3innuva Nómina, Sage Despachos y Sage Nómina, NominaSOL, ContaSol y Wolters Kluwer. Ningún fabricante publica el diseño de su archivo, así que hoy el diseño de cada uno es NV. La vía preferente es la plantilla desde una muestra del archivo que la gestoría ya importa | Propietario consigue la gestoría; el equipo prepara la prueba | Sin hacer |
| 57 | 🔶 Probar con credenciales reales de pruebas las APIs de Holded (fichaje de horas) y Sesame (cuerpo de `work-entries` aún NV) antes de ofrecer el envío directo, y decidir si Factorial se atiende solo por su exportación a a3nom | Equipo, con cuentas de prueba del propietario | Sin hacer |
| 58 | 🚨 Envolver con una clave externa (como `OPS_KEK_SDM`) el secreto de firma de cada webhook, hoy guardado en claro en una tabla sin política de lectura, antes de abrir el módulo a clientes reales | Equipo | Sin hacer |
| 59 | 🚨 Ejecutar bajo Deno las funciones `api-publica` y `webhooks-entrega`, desplegarlas al ensayo alojado `opskron-ensayo` (confirmar el nombre y la referencia del proyecto, porque desde esta sesión el conector de Supabase no lo listó), aplicar allí las migraciones `20270135000100` y `20270135000200` tras las de otros agentes y fijar `OPS_INTEGRACION_DB_URL` y `OPS_ENTREGA_SECRETO` (sin pasarlos por el chat) con credencial para el rol `ops_integracion` | Equipo y propietario (secretos) | Sin hacer |
| 60 | 🔶 Programar la entrega de webhooks cada minuto (pg_cron con pg_net o planificador de la plataforma) y medir el retraso real de la bandeja de salida | Equipo | Sin hacer |
| 61 | 🔶 Cerrar la ventana de reasignación DNS al enviar un webhook (resolver una vez y conectar a esa dirección) y fijar la retención del registro de accesos `integ.acceso` | Equipo | Sin hacer |
| 62 | 🔶 Preguntas al abogado: acuerdo de tratamiento con las gestorías y suites que reciben datos por API o webhook, datos personales en las cargas (identificador de trabajador y horas), y si la categoría `baja` de ausencias puede viajar por la API o debe excluirse | Propietario con abogado | Sin añadir a `docs/abogado/PREGUNTAS_NUEVAS.md` |
| 63 | ⚪ Ejercitar en un navegador el asistente de formato y la pantalla de Integraciones (solo se compilaron y se comprobaron los tipos), y construir el servidor MCP de solo lectura de D-048, que no existe en el código y que puede apoyarse en esta API | Equipo | Sin hacer |

## Lo que se retiró de lo público

Las frases y rótulos de estado que el sitio mostraba («en desarrollo», «todavía no», «en curso», «planificado», «sin probar con placas reales», entre otros) se retiran del sitio y de la app y se anotan una por una en `docs/pendientes/CAVEATS_RETIRADOS_DEL_SITIO.md` con lo que debe estar listo para poder afirmarlo con más fuerza.

## Cómo se mantiene

- Cada informe de subetapa añade aquí lo que quedó sin comprobar, con alerta si bloquea abrir.
- Al cerrar un pendiente se tacha y se anota la fecha y la evidencia.
- Este archivo se revisa al abrir cada conversación y antes de cada publicación.
