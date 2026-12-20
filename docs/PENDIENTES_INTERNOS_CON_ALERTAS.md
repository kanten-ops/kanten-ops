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
| 5 | Revisión del abogado del paquete completo (38 preguntas nuevas, 66 del dossier, 11 cláusulas, contrato de encargo, acta de aceptación) | Propietario | Paquete enviado al propietario | `docs/abogado/` |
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
| 58 | ~~🚨 Envolver con una clave externa el secreto de firma de cada webhook, hoy guardado en claro en una tabla sin política de lectura, antes de abrir el módulo a clientes reales~~ | Equipo | **Cerrado el 19-12-2026 (D-113).** `secreto` y `secreto_anterior` se guardan cifrados con `pgp_sym_encrypt`; la clave `OPS_WEBHOOK_KEK` no está en la base, la reciben como parámetro `integ.tomar_entregas`, `integ_webhook_guardar` e `integ_webhook_rotar_secreto` desde una función de borde y esta falla cerrada si falta. Pruebas: `30_integraciones_api_y_webhooks.test.sql` (sección 14) y el recorrido `scripts/e2e-integraciones/recorrido.sh` (comprobaciones 78 a 81). Queda el pendiente 104 (custodia y rotación de la clave) |
| 59 | 🚨 Ejecutar bajo Deno las funciones `api-publica`, `webhooks-entrega` y la nueva `webhooks-gestion`, desplegarlas al ensayo alojado `opskron-ensayo` (confirmar el nombre y la referencia del proyecto, porque desde esta sesión el conector de Supabase no lo listó), aplicar allí, en este orden, `20270127000200_provision_remota_correcciones.sql`, `20270135000100` y `20270135000200`, crear el inicio de sesión del rol `ops_entrega` (aparte del de `ops_integracion`, ambos nacen sin inicio de sesión) y fijar `OPS_INTEGRACION_DB_URL` (solo `api-publica`), `OPS_ENTREGA_DB_URL`, `OPS_ENTREGA_SECRETO` y `OPS_WEBHOOK_KEK` (64 caracteres hexadecimales; también en `webhooks-gestion`), sin pasarlos por el chat. Comprobar allí que `alter role ... set statement_timeout` está permitido | Equipo y propietario (secretos) | Sin hacer |
| 60 | 🔶 Programar la entrega de webhooks cada minuto (pg_cron con pg_net o planificador de la plataforma) y medir el retraso real de la bandeja de salida | Equipo | Sin hacer |
| 61 | 🔶 ~~Cerrar la ventana de reasignación DNS al enviar un webhook~~ **Parcial (D-113):** el envío resuelve el nombre dos veces seguidas y rechaza si el conjunto de direcciones cambia (`direccion_cambiante`), exige el puerto 443 y filtra las direcciones por bytes; queda la ventana de milisegundos entre la segunda resolución y la conexión, que solo se cierra conectando a la IP ya validada bajo Deno (`Deno.connect` más `Deno.startTls` con el nombre para SNI), sin ejecutar todavía. Sigue pendiente fijar la retención del registro de accesos `integ.acceso` (pendiente 103) | Equipo | Parcial |
| 62 | 🔶 Preguntas al abogado: acuerdo de tratamiento con las gestorías y suites que reciben datos por API o webhook, datos personales en las cargas (identificador de trabajador y horas), y si la categoría `baja` de ausencias puede viajar por la API o debe excluirse | Propietario con abogado | La categoría `baja` y los motivos, añadidos como N103 en `docs/abogado/PREGUNTAS_NUEVAS.md` (19-12-2026); el acuerdo de tratamiento y los datos de las cargas siguen sin añadir |
| 63 | ⚪ Ejercitar en un navegador el asistente de formato y la pantalla de Integraciones (solo se compilaron y se comprobaron los tipos), y construir el servidor MCP de solo lectura de D-048, que no existe en el código y que puede apoyarse en esta API | Equipo | Sin hacer |

## Pendientes de gasto, con la puerta que los activa, 19-12-2026

Presupuesto completo, fuentes y marcas en `docs/negocio/PRESUPUESTO_DE_INVERSIONES.md`; equipos, kits y stock en `docs/guias/INVENTARIO_COMPLETO_DE_IMPLANTACION.md`. **Ningún gasto se hace sin la aprobación del propietario.** Cifras en euros sin IVA, mínimo y recomendado, y casi todas son rangos de comparadores o estimaciones (R y NV), no presupuestos. Puertas: G1 abrir a personas ajenas con datos reales; G2 primer cobro; G3 primer envío de hardware; G4 primera cuenta mediana; G5 escalar o certificar; G6 primer cliente en Colombia. Los criterios verificables de cada puerta están en la sección 3 del presupuesto. El propietario reúne cada importe con la antelación que indica el presupuesto, no antes.

| N.º | Pendiente de gasto | Puerta que lo activa | Cifra, mínimo y recomendado |
|---|---|---|---|
| 64 | 🚨 Contratar al revisor humano técnico independiente del libro, la criptografía y las funciones con privilegios (es el pendiente 25 con su coste) | G1 | De 700 a 3.000 € más IVA |
| 65 | 🚨 Llaves FIDO2 (dos por persona, el propietario y su sustituto) y gestor de contraseñas, para cerrar los pendientes 26 y 27 | G1 | Llaves de 60 a 281 €; gestor de 0 a 65 € al año |
| 66 | 🚨 Proyecto de producción de Supabase en plan Pro con copias diarias y restauración probada (pendientes 9, 28 y 33); la recuperación a un punto en el tiempo se añade en G2 | G1; recuperación en G2 | De 22,50 a 27 € al mes; con recuperación, 117 € al mes |
| 67 | 🚨 Seguro de responsabilidad civil profesional, tecnológica y ciberriesgo (parte de seguro del pendiente 8). Pedir presupuesto unas tres semanas antes y con fecha de retroactividad desde la primera actividad real | G1 | De 300 a 1.800 € al año |
| 68 | 🚨 Abogado, olas 1 y 2 en las preguntas de mayor consecuencia (pendiente 5), y asesor fiscal para fijar el titular y el IVA. D19 bloquea abrir con ausencias y nóminas reales; T12 bloquea vender firma y nómina | G1 | Abogado de 2.600 a 8.250 €; asesor de 300 a 800 € |
| 69 | 🚨 Titular: alta de autónomo (tarifa plana, unos 88,64 € al mes durante 12 meses) o sociedad limitada (unos 1.500 € de trámites más 3.000 € de capital que no se gastan), con gestoría de 35 a 200 € al mes. Es el pendiente 1 con su coste | G1, o G2 si el abogado confirma que el piloto sin cobro no obliga al alta | De 0 a 1.500 € una vez; de 124 a 289 € al mes |
| 70 | 🚨 Prueba de intrusión humana externa con alcance congelado, producción separada y pendientes 16, 31 y 34 cerrados (parte de pentest del pendiente 8). Reservar fecha con seis a ocho semanas. Si el propietario decide abrir el piloto solo después de ella, pasa a G1 | G2 | De 3.500 a 7.500 € más IVA |
| 71 | 🚨 Redacción definitiva de Términos, contrato de encargo, cláusulas y actas por el abogado | G2 | De 800 a 2.250 € más IVA |
| 72 | 🔶 Planes de pago de Vercel, Sentry, correo transaccional y facturación compatible con la factura verificable, más comisiones de Stripe (de 2,3 a 3 % de lo cobrado) | G2 | De 18 a 100 € al mes, más Stripe |
| 73 | 🔶 Presentar la marca en la OEPM (clases 9, 35 y 42, 293,56 €, V) tras el dictamen de anterioridades (pendiente 46 y preguntas N98 y N99) y antes de imprimirla en lotes de placas | G2 | De 294 a 1.176 € |
| 74 | 🔶 Cuentas de las tiendas: Apple Developer, 99 $ al año, si el piloto incluye iPhone con placa; Google Play, 25 $ una vez, y su prueba cerrada de 12 testers durante 14 días, que puede coincidir con el piloto. Decidir si se abren como individual o esperan a la sociedad | G1 | 89 € al año y 22,50 € una vez |
| 75 | 🔶 Paquete 1 de hardware, «arrancar a probar con personas reales», con la aprobación escrita de IC (pendiente 3) | G0 y G1 | De 1.094 a 3.322 € de listado |
| 76 | 🔶 Abogado, ola 3 (residuos, marcado CE, ciberresiliencia), seguro de producto o responsabilidad civil general y multirriesgo del almacén (pendientes 44, 47 y 49), y un pedido real a proveedor para contrastar plazos y claves de fábrica | G3 | Abogado de 400 a 1.500 €; seguros de 0 a 850 € al año |
| 77 | ⚪ Hardware, paquetes 2 y 3 (primer cliente pequeño y primer cliente con varias sedes) | G2 y G3 | Paquete 2, de 153 a 498 €; paquete 3, de 654 a 2.724 € |
| 78 | ⚪ Certificación ISO/IEC 27001: tres presupuestos y comprobación de la acreditación de ENAC (pendientes 39 y 40). Se activa por una cuenta que la exija por escrito y cuyo valor cubra el coste del primer año, o por un ingreso anual recurrente de al menos cuatro veces ese coste (propuesta NV) | G5 | De 4.500 a 10.000 € el primer año; seguimiento de 1.000 a 3.000 € al año |
| 79 | ⚪ Repetición anual de la prueba de intrusión, marca en la Unión Europea y en Colombia, abogado de la ola 4, sociedad y contador en Colombia, soporte de segundo nivel y publicidad ampliada | G5 y G6 | Hasta 9.500 € una vez y 950 € al mes más sobre la fase B |
| 80 | ⚪ Revisor humano de la capa de IA y formación del artículo 4 del Reglamento de IA, antes de activar el asistente para usuarios reales | Antes de activar el asistente | De 0 a 1.200 € |
| 81 | ⚪ Corregir las cifras desfasadas listadas en las secciones «Correcciones propuestas» de los dos documentos nuevos (ISO, Stripe, precios de Supabase, tableta, PDA, exteriores IP68) | Equipo, sin gasto | No aplica |

## Requisitos de entrada que no estaban en la lista, 19-12-2026

Salen de `docs/negocio/REQUISITOS_DE_ENTRADA_Y_DEFINICION_DE_TERMINADO.md`, que inventaría 216 elementos por áreas, con su marca V, R o NV, y fija la definición de terminado y los bloqueos. Aquí solo van los que no tenían pendiente. 🚨 marca lo que bloquea cobrar o probar con personas reales; ningún pendiente frena construir. Los códigos A01 a P14 remiten a ese documento.

| N.º | Pendiente | Quién | Estado |
|---|---|---|---|
| 82 | 🚨 Elegir la figura del titular con abogado y gestoría y fijar por escrito, con el SEPE si hay prestación, el orden de los pasos (alta censal, IVA, Seguridad Social, capitalización, primera factura). Facturar o darse de alta antes de preguntar puede perder el pago único y el tipo reducido del 15 % (A01, A07, A12). Completa el pendiente 1 | Propietario | Sin hacer |
| 83 | 🚨 Alta fiscal y gestoría: alta censal, IVA, ROI y modelo 349 si hay ventas intracomunitarias, certificado electrónico y notificaciones electrónicas de la sociedad, calendario fiscal y cómo facturar a Canarias, a la UE y a consumidores (A04 a A13, B07, J01, J08) | Propietario con gestoría | Sin hacer |
| 84 | 🚨 Elegir un programa de facturación conforme a VERI*FACTU y a la factura electrónica. El Real Decreto-ley 43/2026 (BOE de 25-11-2026) lleva la fecha de VERI*FACTU a 6-10-2028 y la factura electrónica entre empresas obliga a emitir y recibir desde 6-10-2028 (V la norma y el calendario de la AEAT; R la fecha literal; NV la convalidación). Confirmar por escrito que ningún módulo de OpskrOn es un sistema de facturación y si las facturas de Stripe valen como oficiales (B03 a B07, J02) | Gestoría y equipo | Sin hacer |
| 85 | 🚨 Cuenta bancaria y Stripe en modo real a nombre del titular: catálogo, webhook y portal reales, levantar con una prueba el rechazo de `livemode`, decidir Stripe Tax y domiciliación SEPA y revisar el mínimo de 15 euros frente a una comisión cercana al 3,9 % (C01 a C05) | Propietario (cuentas y secretos) y equipo | Sin hacer |
| 86 | 🚨 Decidir a quién se vende, solo empresas y profesionales o también consumidores, e incluir la cláusula de exclusión o el régimen de consumidor (desistimiento, garantía y precios con IVA). Completa N91 y D-093 (D07) | Propietario con abogado | Sin hacer |
| 87 | 🚨 Reglamento de Datos 2023/2854: desde el 12-1-2027 no puede haber costes de cambio de proveedor y el preaviso de salida es de dos meses como máximo. **Decidido el 20-12-2026 (D-119) y EJECUTADO en lo comercial el 20-12-2026:** la permanencia de las modalidades de la suscripción está a 0 en todas las copias del dato (migración `20270138000100_sin_permanencias.sql`, `supabase/functions/_shared/cobro/datos_cobro.json` y `sitio/src/datos/precios.json`, con pruebas que exigen que coincidan y que valgan 0), y el sitio, el asistente, las preguntas frecuentes, los términos del servicio y la pantalla de facturación dicen que no hay permanencia y que se cancela cuando se quiera. El mecanismo que aplicaría una permanencia queda en el código como capacidad apagada. **Sigue abierto para el abogado, antes del 12-1-2027:** (a) redactar la cláusula de salida con preaviso de hasta dos meses, exportación de datos sin coste y devolución proporcional de lo no disfrutado en los prepagos anual y trienal (pregunta N104 de `docs/abogado/PREGUNTAS_NUEVAS.md`; la web no promete ninguna devolución); (b) subir la versión de los Términos cuando se publiquen, porque el texto cambió sin cambiar la versión 1.1; (c) regenerar el extracto `docs/abogado/envio/07` (ya actualizado) y el zip del paquete, que sigue con el texto anterior; (d) aplicar la migración al ensayo alojado cuando el propietario lo ordene, porque las suscripciones que ya existan allí conservan su fecha de permanencia hasta entonces. **Sigue a la espera de decisión del propietario:** el alquiler de equipos con 24 o 36 meses (precio sin permanencia o retirada de la oferta), que no se ha tocado | Equipo (hecho) y abogado | Cláusula antes del 12-1-2027 |
| 88 | 🚨 Directiva de productos defectuosos (el software es producto para lo introducido desde el 9-12-2026): llevarla al abogado y al corredor de seguros, y comprobar la ley española de transposición (D12, F02) | Abogado y corredor | Sin hacer |
| 89 | 🚨 Cuentas de las tiendas: individual u organización según el titular, qué dirección y teléfono se publican (Apple en las fichas de la UE; Google desde el 1-3-2027 en todo el mundo), declaración de comerciante de Google antes del 1-2-2027, D-U-N-S (hasta 30 días) y prueba cerrada de 12 testers durante 14 días en Android. Complementa el pendiente 74 (H01 a H04, O11) | Propietario | Sin hacer |
| 90 | 🚨 Reglas de las tiendas que cambian el diseño: compra dentro de la app para ventas a un solo usuario (Apple 3.1.1 y 3.1.3(c)) frente a D-093 y a las pantallas de facturación de la app nativa, borrado de cuenta dentro de la app frente al libro inmutable y cuenta de revisor con segundo factor (H05, H07, H09) | Propietario y equipo | Sin decidir |
| 91 | 🚨 Rótulo de inteligencia artificial en el asistente de la app, en la voz sintetizada y en las imágenes generadas (artículo 50 del Reglamento de IA, aplicable desde el 2-8-2026) antes de activar el asistente con personas reales (P02) | Equipo y abogado | Sin hacer |
| 92 | 🚨 Decidir el papel de OpskrOn en residuos de aparatos, pilas y envases y verificar el marcado CE de lo revendido antes de vender hardware: distribuidor o productor, registros o confirmación escrita de que no hacen falta (K08 a K11). Completa los pendientes 47 y 76 | Propietario con abogado | Sin hacer |
| 93 | 🔶 No enviar correo comercial a los 2.026 contactos sin consentimiento o relación previa (LSSI art. 21) y fijar la base y la información del tratamiento de prospectos (D15, E19) | Propietario | Sin hacer |
| 94 | 🔶 Declaración de titular real en el mes siguiente a constituir la sociedad y apoderamiento de la gestoría para las notificaciones electrónicas (A03, A13) | Propietario y gestoría | Sin hacer, depende de 82 |
| 95 | 🔶 Retirar de los textos legales el enlace de la plataforma europea de litigios (cerrada el 20-7-2025) y revisar hojas de reclamaciones y entidad de resolución alternativa si hay consumidores (D14) | Abogado y equipo | Sin hacer |
| 96 | 🔶 Prueba de accesibilidad WCAG 2.2 AA en la integración continua y revisión manual con lector de pantalla, y comprobar la exención de microempresa de la Ley 11/2023 y su umbral en el BOE (M01, M02) | Equipo y abogado | Sin hacer |
| 97 | 🔶 Poner las cuentas y facturas de proveedores a nombre del titular legal y separarlas de otros negocios del propietario (el plan de Vercel está en el equipo `VisualizaStudio`) (A17). Completa el pendiente 30 | Propietario | Sin hacer |
| 98 | 🔶 Aprobar los perfiles y condiciones del sustituto del fundador, el segundo custodio de claves y el auditor interno independiente que define el documento de requisitos (O01, O02, O04) y nombrar a las personas. Completa los pendientes 27 y 39 | Propietario | Perfiles definidos, sin personas |
| 99 | 🔶 Preguntas nuevas al abogado, sin añadir aún a `docs/abogado/PREGUNTAS_NUEVAS.md`: delegado de protección de datos (RGPD art. 37), Reglamento de Servicios Digitales, mediación obligatoria previa a demandar, si algún módulo es productor de un sistema de facturación, y transposición de productos defectuosos (E05, P09, P12, B05, D12) | Propietario con abogado | Sin añadir |
| 100 | ⚪ Vigilar en el BOE la convalidación del RDL 43/2026, la orden de factura electrónica, el real decreto de registro digital de jornada y las leyes españolas de NIS2 y de productos defectuosos (B04, E07, P03) | Equipo | Seguimiento |
| 101 | ⚪ Colombia, con abogado local y antes del primer cliente: Ley 1581 (autorización, política y contrato de encargado), transferencia a España y cláusulas modelo de la SIC, registro de bases de datos solo si los activos pasan de 100.000 UVT, IVA y retención de servicios digitales y cobro (E16, E17, P10, C09) | Propietario con abogado local | Sin hacer |
| 102 | ⚪ Piezas de operación: página de estado, manuales de despliegue y de caída de proveedor, guardia y calendario de vencimientos, y prueba de capacidad (I03, I04, I08, I17, I19) | Equipo y propietario | Sin hacer |
| 103 | 🔶 B-4 de la revisión del 19-12-2026: retención de `integ.acceso`. La tabla es de solo inserción y crece con cada petición a la API, sin tope temporal. Propuesta: particionarla por mes (`partition by range (creado_en)`), conservar 13 meses y retirar las particiones antiguas con `detach` y archivo (los disparadores de solo inserción impiden `delete` pero no separar una partición), con un agregado diario por clave y ruta que sobreviva a la retirada. Decidir el plazo con el abogado (ver N103) | Equipo | Sin hacer, aplazado a propósito (no frena construir ni el piloto de ensayo) |
| 104 | 🔶 B-11 de la revisión del 19-12-2026: minimización RGPD de `motivo` y `categoria` en la API de ausencias y en el webhook `ausencia.aprobada`, que hoy viajan tal como el cliente los escribió. Propuesta: no enviar `motivo` en ningún caso; enviar `categoria` solo si el administrador la marca como exportable en su configuración, y excluir `baja` (salud) por defecto con un interruptor explícito y registrado. Pregunta N103 al abogado. Además queda anotar la custodia y la rotación de `OPS_WEBHOOK_KEK` (quién la guarda y cada cuánto se rota, con la opción de volver a cifrar los secretos con la clave nueva) | Equipo, con la respuesta del abogado | Sin hacer, aplazado a propósito |

## Defectos de los paneles vistos con datos sintéticos, 19-12-2026

Los encontró la siembra de actividad del ensayo (`docs/guias/SEMILLA_DE_ACTIVIDAD_DEL_ENSAYO.md`). Se corrigieron el 19-12-2026 en la migración correctiva `20270136000100` con sus pruebas (D-114).

| N.º | Pendiente | Tipo | Estado |
|---|---|---|---|
| 105 | ~~🚨 «Presentes ahora» cuenta a quien dejó la salida sin fichar hace dos días: `l1.tramos` devuelve el último tramo abierto de la ventana ampliada de 2 días sin comprobar su inicio~~ | Defecto de cálculo | **Cerrado el 19-12-2026 (D-114, migración `20270136000100`).** `api.panel_resumen` solo cuenta una jornada abierta que empezó dentro de `jornada_max_abierta_h` de la empresa (14 h por defecto); `l1.tramos` no cambia y la jornada abandonada sigue visible como incidencia «sin salida». Prueba `33_correcciones_presentes_pausas_incidencias`: 4 de las comprobaciones fallaban antes y pasan; mutantes M1 y M2 detectados |
| 106 | ~~🚨 Tras una jornada sin salida no se puede cerrar una pausa al día siguiente: `pausas.tramos_pausa` asocia las pausas a la entrada vieja y el fin de pausa se rechaza con `sin_pausa_abierta`~~ | Defecto de cálculo | **Cerrado el 19-12-2026 (D-114).** Una entrada nueva fuera del doble toque empieza otra jornada y las pausas cuelgan de la jornada en la que ocurrieron; la pausa que la jornada vieja no cerró queda como `sin_cierre`. Prueba 33 (sección 106): el fin de pausa de la jornada nueva se acepta y las horas netas descuentan la pausa; mutantes M3 a M5 detectados |
| 107 | ~~🚨 Al volver a fichar entrada, la incidencia «sin salida» se cierra sola con el texto falso «la jornada ya tiene salida»; esas horas no computan y la administración ya no ve la incidencia~~ | Defecto de cálculo | **Cerrado el 19-12-2026 (D-114).** Una entrada nueva ya no resuelve nada: la incidencia solo se cierra sola con una salida de la propia jornada (fichada o de una corrección aprobada) o si la entrada ya no consta, y el texto dice cuál. Las incidencias que el texto falso cerró en el ensayo no se reabren solas (ver la nota de reaplicación en la guía de la semilla). Prueba 33 (sección 107); mutantes M6 a M9 detectados |
| 108 | ~~🔶 Reevaluar con `pausas.evaluar` una hora pasada cierra incidencias posteriores (solo con llamadas con horas pasadas)~~ | Defecto menor | **Cerrado el 19-12-2026 (D-114).** Solo se consideran incidencias con hora de referencia no posterior a la hora evaluada (y con la tolerancia del turno vencida en «sin entrada»). Prueba 33 (sección 108); mutantes M10 y M11 detectados |
| 109 | ⚪ La evaluación deja correos en `avisos.cola` dirigidos a cuentas de prueba; ningún proceso del repositorio los envía. Confirmar antes de abrir a personas reales que la cola no se vacía hacia un SMTP real con datos del ensayo | Comprobación | Sin hacer |
| 110 | 🔶 Error de hidratación de React #418 (HTML) en producción, intermitente (entre el 28 y el 55 % de las cargas en `next start` local y en app.opskron.com); no sale en desarrollo y la página se recupera sola renderizando en el cliente. **Descartado:** el registro del service worker (con registro propio tras la carga y con ningún registro la tasa no baja: 18 y 14 de 32). **Pista parcial:** con `htmlLimitedBots: /.*/` (metadatos bloqueantes) baja a 9 de 32, sin resultado concluyente. Siguiente paso: construir con la versión de desarrollo de React para obtener el mensaje completo | Defecto menor, sin efecto visible | Comparar el HTML del servidor con el del cliente en una carga fallida, o aislar por rutas (layout mínimo) hasta dar con el componente |
| 111 | 🚨 `api.panel_resumen` y `api.horas_informe` crecen de forma lineal con las personas por día de la ventana: `panel_resumen` a 30 días tarda 2,2 s con 12 personas y se estima que supere el límite de 8 s del rol `authenticated` hacia las 45 personas (extrapolación, sin medir con más personas). Medición en `docs/negocio/MEDICION_COSTO_POR_CLIENTE_20-12-2026.md` | Rendimiento, bloquea ofrecer paneles de 30 días a empresas medianas | Precalcular un resumen por día y persona, acortar la ventana por defecto, paginar y repetir la medición con una carga sintética mayor; después valorar una instancia mayor |
| 112 | 🔶 Ocho funciones leen `core.modulo_tenant.activo` por su cuenta (`api.mi_perfil`, `api.gracia_confirmar_acta`, `api.soporte_resumen`, `cobro.borde_estado`, `grupo.resumen_empresas` y los bucles de `nomina.ejecutar_tareas`, `pausas.mantenimiento` y `ron.mantenimiento`) y no reflejan banderas técnicas ni dependencias; la interfaz que muestre módulos debe usar `api.mis_modulos_resueltos()` | Coherencia | Sin hacer (D-120) |
| 113 | 🔶 Un apagado de emergencia o un entorno deshabilitado sobre el módulo de política `dispositivo_registrado_obligatorio` relaja la regla en lugar de endurecerla. Decidir si las banderas de módulos de clase política se excluyen de la resolución o si basta la regla de que solo el superadministrador con segundo factor las toca | Decisión de diseño | Sin hacer (D-120) |
| 114 | ⚪ La tarea `core.reconciliar_excepciones_vencidas` solo se programa si existe `pg_cron`; en el ensayo alojado hay que comprobarlo tras aplicar la migración `20270137000100` | Comprobación | Sin hacer (D-120) |
| 115 | ⚪ `scripts/db-test-modulos.sh` falla antes de la migración `20270137000100` por una expectativa vieja: tras migrar, el cliente A recibe también el módulo `grupo` (migración 20270113000100) y la prueba espera cinco módulos | Defecto de prueba | Sin hacer |

## Lo que se retiró de lo público

Las frases y rótulos de estado que el sitio mostraba («en desarrollo», «todavía no», «en curso», «planificado», «sin probar con placas reales», entre otros) se retiran del sitio y de la app y se anotan una por una en `docs/pendientes/CAVEATS_RETIRADOS_DEL_SITIO.md` con lo que debe estar listo para poder afirmarlo con más fuerza.

## Cómo se mantiene

- Cada informe de subetapa añade aquí lo que quedó sin comprobar, con alerta si bloquea abrir.
- Al cerrar un pendiente se tacha y se anota la fecha y la evidencia.
- Este archivo se revisa al abrir cada conversación y antes de cada publicación.
