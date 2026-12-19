# Alcance y contexto del sistema de gestión de seguridad de la información de OpskrOn

Versión 0.1, 19 de diciembre de 2026. Estado: **borrador de trabajo, pendiente de aprobación por la dirección**. Cubre las cláusulas 4.1 (contexto), 4.2 (partes interesadas), 4.3 (alcance) de la norma ISO/IEC 27001:2022 y el registro de requisitos legales y contractuales que exige el control 5.31. Esta redacción parte de lo que el repositorio dice que el producto y el proceso hacen, sin ejecutar nada.

**Marcas.** V: leído en el archivo del repositorio o en la fuente oficial indicada el 19-12-2026. R: lo afirma un documento del repositorio o una fuente secundaria que no se ha vuelto a leer. NV: sin verificar. La norma ISO/IEC 27001 no es de acceso libre y no se ha leído: el enunciado de cada cláusula procede de guías públicas y del documento previo `docs/negocio/CERTIFICACIONES_Y_NORMAS.md` (R). No se afirma ninguna certificación, que OpskrOn no tiene, ni se cita ningún cliente, porque OpskrOn no tiene clientes de pago.

## 1. La organización hoy

OpskrOn es un servicio B2B de operaciones de campo: fichaje con evidencia, planificación, rondas, activos y visitas, ausencias y nómina, cobro por trabajador activo y un asistente opcional sobre manuales (V, `CLAUDE.md` sección 1 y `docs/negocio/CATALOGO_DE_PRODUCTOS.md`). La parte fuerte es un libro de eventos de solo inserción con cadena SHA-256, el aislamiento entre empresas en la base de datos y el trabajo sin red (V, `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md`, sección 1).

Los hechos que condicionan un sistema de gestión son estos:

* **No existe sociedad ni titular legal.** Todo lo creado pertenece al propietario como persona física hasta que se constituya la empresa (V, D-MARCA-3 y `sitio/src/datos/entidad.json`, con los campos del titular vacíos). La entidad certificada tendrá que ser una persona jurídica o una persona física identificable.
* **Hay una sola persona con capacidad de decisión y de administración.** El propietario decide el negocio, los precios, las compras y la publicación; el equipo de construcción son agentes de IA que trabajan bajo reglas escritas y con revisión por otro modelo (V, `CLAUDE.md` sección 9 y `docs/APRENDIZAJES.md`). No hay revisor humano técnico todavía (V, D-037 y `docs/PERFIL_REVISOR_HUMANO.md`).
* **No hay clientes de pago ni datos reales de personas.** Todas las pruebas usan una empresa simulada, el servicio alojado es un proyecto de ensayo en la región `eu-west-1` con datos ficticios y los 2.026 contactos reales siguen sin cargarse (V, `docs/APRENDIZAJES.md` sección 2 y D-107).
* **Estado de verificación.** El equipo estima 68 % construido y 38 % verificado, con estimación propia y no medición (R, `docs/ESTADO_REAL_19-12-2026.md`). Nada se probó en teléfono real, con placa NFC real, contra un servicio de producción ni con revisión externa.
* **Proveedores principales.** Supabase para base de datos, autenticación, almacenamiento y funciones; Vercel para alojamiento (región `fra1`, V `vercel.json`); Stripe para cobro en modo de prueba; Bluehost para dominio y correo; GitHub para el repositorio y la integración continua; Sentry sin instalar; un proveedor de modelos de lenguaje para el asistente opcional (V, `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` y D-IA-3).

## 2. Contexto interno y externo (cláusula 4.1)

La tabla recoge las cuestiones que pueden afectar a la capacidad del sistema de gestión de lograr sus resultados, con su fuente.

| Tipo | Cuestión | Efecto en la seguridad de la información | Fuente |
|---|---|---|---|
| Interna | Fundador único y sin sustituto con acceso a las cuentas críticas | Riesgo de continuidad y de pérdida de acceso (R-07, R-08) | R, `docs/negocio/VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md` |
| Interna | Desarrollo asistido por IA con revisión por otro modelo | Riesgo de código con defecto plausible y de fuga hacia el proveedor del modelo (R-13) | V, `CLAUDE.md` sección 9 |
| Interna | Producto amplio con once módulos, 41 migraciones y 282 sentencias `create table` | Superficie grande para el aislamiento entre empresas (R-01) | V, `supabase/migrations/`; el recuento de tablas es R, `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` |
| Interna | Procesos de calidad ya maduros: descubrimiento antes de construir, marcas V, R y NV, decisiones con su razón, mutantes | Facilita la evidencia continua del sistema de gestión | V, `docs/APRENDIZAJES.md` |
| Interna | Operación inmadura: copias, correo, monitorización y rotación de claves pendientes | Riesgo de disponibilidad, de pérdida de datos y de detección tardía (R-05, R-20) | V, `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md` |
| Interna | Ordenador de provisión y claves de placas custodiadas por OpskrOn | Riesgo de compromiso de la clave de envoltura (R-03, R-21) | V, `docs/guias/MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md` apartado 3.2 |
| Externa | Las cuentas medianas piden ISO 27001, ENS o un cuestionario aprobado | Es la razón de este sistema de gestión | R, `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` sección 8.5 |
| Externa | Competidores anuncian ISO 27001 (Sesame, Factorial, TimeTac) según comparativas de terceros | Presión comercial; no se ha leído ningún certificado | R, `docs/negocio/CERTIFICACIONES_Y_NORMAS.md` ficha 3.1 |
| Externa | Obligación de notificar vulnerabilidades explotadas e incidentes graves del Reglamento de Ciberresiliencia desde el 11-09-2026 | Procedimiento de notificación en 24 horas, 72 horas y informe final (R-17) | V, páginas de la Comisión Europea leídas el 19-12-2026, citadas en `docs/abogado/PREGUNTAS_NUEVAS.md` N101 |
| Externa | Dependencia de plataformas (Supabase, Vercel, Stripe, tiendas de aplicaciones) y de sus cambios de condiciones | Riesgo de disponibilidad y de cambio de precio (R-06) | R, `docs/negocio/CATALOGO_DE_PRODUCTOS.md` |
| Externa | El dominio `opskron.com` está grabado en las placas NFC | Su pérdida deja las placas inservibles (R-08) | V, `docs/guias/MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md` apartado 3.2 punto 3 |
| Externa | Marca sin solicitud; la raíz KRON figura en control horario | Riesgo de conflicto de nombre; no es un riesgo de seguridad de la información en sentido estricto | R, `docs/marca/COMPROBACION_OPSKRON_19-12-2026.md` |

## 3. Partes interesadas y sus requisitos (cláusula 4.2)

| Parte interesada | Qué espera en seguridad de la información | Cómo se atiende hoy | Marca |
|---|---|---|---|
| Propietario y dirección | Decidir qué se publica, qué se gasta y qué riesgo acepta; recibir el estado real | Informes por subetapa, pendientes con alerta, límites de `CLAUDE.md` | V |
| Empresas clientes (administradores) | Que sus datos no se mezclen con los de otras, que el registro no se altere y poder revocar un dispositivo al instante | RLS por empresa, libro inmutable, revocación y borrado remoto | V |
| Personas trabajadoras de los clientes (titulares de datos) | Información clara de qué se registra, derechos de acceso y supresión, minimización | Pantalla «Cómo se usan tus datos», solicitudes de derechos con plazo, geocerca sin guardar la posición | V, `docs/abogado/CAPACIDADES_A_REVISAR.md` filas 7, 15 y 16 |
| Clientes medianos con proceso de compras | Certificado ISO 27001, cuestionario de seguridad, resumen de arquitectura, política de vulnerabilidades, derecho de auditoría | `07_paquete_de_confianza/` mientras no haya certificado | R |
| Representantes legales de las personas trabajadoras | Que el producto no permita vigilancia continua ni decisiones automáticas sobre las personas | Política «IA que no evalúa personas», sin seguimiento continuo, paneles sin nombres | V, `CLAUDE.md` sección 11 |
| Autoridades: AEPD, Inspección de Trabajo, CSIRT competente y ENISA | Notificación de brechas, registro de jornada disponible, notificación de vulnerabilidades explotadas | Plantilla de brechas para clientes; procedimiento propio por redactar y aprobar (P-04) | R |
| Proveedores: Supabase, Vercel, Stripe, Bluehost, GitHub, proveedor de modelos | Uso conforme a sus condiciones, pago y cuenta a nombre de un titular | Cuentas del propietario; sin acuerdos archivados | V |
| Revisor humano técnico, abogado y consultor del sistema de gestión | Acceso a la documentación y a un entorno de prueba con datos sintéticos | Paquete de revisión del libro y paquete para el abogado | V, `docs/PAQUETE_REVISION_LIBRO.md`, `docs/abogado/` |
| Entidad de certificación acreditada por ENAC | Alcance definido, sistema documentado y operado, auditoría interna y revisión por la dirección hechas | Este paquete | R |
| Investigadores de seguridad | Un canal para avisar de un fallo y una respuesta ordenada | Política de divulgación en `07_paquete_de_confianza/` | NV |
| Proveedor del asistente de programación y de los modelos de IA | Cumplimiento de sus condiciones de uso | Política de uso de IA en el desarrollo | R |

## 4. Requisitos legales, reglamentarios y contractuales

El abogado no ha revisado esta tabla ni los textos del producto. Los números de artículo de las fuentes secundarias son R. Las dudas legales no frenan la construcción: se anotan como pendientes y se preparan para el abogado (`CLAUDE.md` sección 9).

| Requisito | Qué exige a OpskrOn | Fuente y marca | Control o evidencia | Estado |
|---|---|---|---|---|
| Reglamento (UE) 2016/679 (RGPD), arts. 5, 24, 25, 28, 32, 33, 34 y 35 | Minimización, seguridad adecuada, contrato de encargo, notificación de brechas en 72 horas, evaluación de impacto | R; el art. 33 con su plazo es V según la AEPD en `docs/plantillas_rgpd/05_procedimiento_y_registro_de_brechas.md` | Seudónimos, cifrado por trabajador, libro inmutable, plantillas RGPD | Parcial; ningún abogado ha leído los textos |
| Ley Orgánica 3/2018 (LOPDGDD), arts. 32, 87, 89 y 90 | Bloqueo de datos, dispositivos digitales, videovigilancia y geolocalización laboral | V para los arts. 89 y 90 (`docs/abogado/CAPACIDADES_A_REVISAR.md`); R para los demás | Geocerca calculada en el servidor sin guardar la posición; información antes de fichar | Parcial |
| Estatuto de los Trabajadores, art. 34.9 | Registro diario de jornada conservado cuatro años | R | Libro inmutable; correcciones solo por adición | Parcial; el real decreto de registro digital no está confirmado (R) |
| Ley 34/2002 (LSSI), arts. 10 y 22.2 | Datos del titular del sitio; información sobre almacenamiento en el equipo | V el art. 10.1; R el 22.2 | `sitio/src/datos/entidad.json`; sin cookies de seguimiento | Los datos del titular están vacíos |
| Texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios, art. 3 | Condiciones de contratación; el cliente puede ser consumidor | V | Términos y condiciones del sitio | Parcial |
| Reglamento (UE) 2024/2847 (Reglamento de Ciberresiliencia) | Notificación de vulnerabilidades activamente explotadas e incidentes graves desde el 11-09-2026; resto de obligaciones desde el 11-12-2027 | V las fechas y plazos (24 horas, 72 horas, 14 días o un mes) en las páginas de la Comisión Europea; NV los números de artículo | P-04 y P-05; pregunta N101 sobre si OpskrOn es fabricante | Sin definir hasta la respuesta del abogado |
| Reglamento (UE) 2024/1689 (Reglamento de IA) | Clasificación del asistente y de cualquier función de IA | R, dossier del abogado | `docs/NOTA_DISENO_CAPA_IA.md`; política «IA que no evalúa personas» | Pregunta N82 abierta |
| Ley 5/2014 de Seguridad Privada, arts. 5, 7 y 41 | La vigilancia es actividad reservada a empresas autorizadas | V según `docs/paquetes_lineas/L2_rondas_puntos_control/06_legal_y_datos.md`, leída el 21-11-2026 | OpskrOn registra rondas y no atiende alarmas ni avisa a fuerzas de seguridad | Pendiente de las preguntas S1 a S4 |
| Directiva NIS2 y su transposición en España | No evaluada | NV | Ninguna | Se añade a las preguntas del abogado (`docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`) |
| Reglamento (UE) 2023/2854 (Reglamento de Datos), art. 25 | Cambio de proveedor de servicios de tratamiento de datos | R, `docs/abogado/CAPACIDADES_A_REVISAR.md` fila 29 | Cláusula de devolución de datos en `docs/abogado/clausulas/07_suspension_baja_y_devolucion_de_datos.md` | Pendiente del abogado |
| Reglamento eIDAS y Ley de Enjuiciamiento Civil, art. 326 | Valor probatorio de firmas simples y de documentos electrónicos | NV | Firma simple con sello del libro (D-NOM-7) | Pendiente del abogado |
| Condiciones de los proveedores (Supabase, Vercel, Stripe, Bluehost, GitHub, tiendas de aplicaciones, proveedor de modelos) | Cumplir sus términos y su política de uso aceptable | NV, no se han leído para este documento | `AVISOS_DE_TERCEROS.md` solo cubre las licencias de código | Pendiente |
| Licencias de software libre | No incorporar AGPL, GPL ni BSL; conservar avisos | V | `scripts/check-licenses.mjs`; `AVISOS_DE_TERCEROS.md` | Cubierto |
| Contratos con clientes (términos, encargo, limitación de responsabilidad) | Reparto de papeles y garantías | R | Borradores en `docs/abogado/clausulas/` | Sin revisar ni firmar |

## 5. Alcance del sistema de gestión (cláusula 4.3)

**Declaración de alcance propuesta.** El sistema de gestión de seguridad de la información de OpskrOn cubre el diseño, el desarrollo, la operación y el soporte del servicio de operaciones de campo OpskrOn (consola de administración, aplicación del trabajador instalable, aplicación nativa y funciones de servidor), incluida la gestión de las claves y de la provisión de las placas NFC, la gestión de proveedores y la respuesta a incidentes y vulnerabilidades. Se ajusta a la declaración de aplicabilidad de `04_declaracion_de_aplicabilidad.md`. La redacción definitiva la fija la dirección con la entidad de certificación.

**Qué está dentro.**

| Elemento | Detalle | Fuente |
|---|---|---|
| Servicio alojado | Base de datos, autenticación, almacenamiento y funciones de borde en Supabase; PWA en Vercel; cobro por Stripe | V, `docs/estado/` y D-012, D-080 |
| Clientes de la plataforma | Aplicación web instalable, aplicación nativa de Android e iPhone con una sola base de código y quiosco en tableta | V, `CLAUDE.md` sección 3 |
| Sitio informativo | `opskron.com`: sitio estático sin cuentas ni cookies | V, `docs/guias/ACCESOS_Y_ROLES.md` sección 3 |
| Procesos | Desarrollo, pruebas y despliegue; operación y soporte con acceso autorizado por la empresa; gestión de claves y provisión de placas; gestión de proveedores; respuesta a incidentes y vulnerabilidades | V, `docs/GUIA_ENTORNO_LOCAL.md`, `docs/guias/`, `scripts/ensayo/` |
| Entornos | Entorno local, entorno de ensayo con datos sintéticos y, cuando exista, producción | V, D-080 y D-ENSAYO-1 |
| Sistemas de apoyo | Repositorio, integración continua, cuentas de los proveedores, ordenador de provisión y copias de claves | V, `.github/workflows/ci.yml` |
| Personas | El propietario, colaboradores con acceso (revisor humano, abogado, consultor) y los agentes de IA que operan con credenciales de OpskrOn | V |

**Qué queda fuera, con su razón.**

| Elemento | Razón |
|---|---|
| Datos y decisiones de las empresas clientes sobre sus propias personas trabajadoras | El cliente es el responsable del tratamiento y OpskrOn su encargada. OpskrOn ofrece herramientas y el cliente decide cómo usarlas. |
| Teléfonos personales, tabletas y PDAs de terceros más allá de la aplicación, de su clave de dispositivo y de la revocación | OpskrOn no los gestiona ni los vende en el alcance actual; solo la aplicación que instala y la clave de dispositivo entran. |
| Fabricación de hardware | OpskrOn no fabrica un terminal propio. Si lo hiciera, el alcance y los requisitos de equipos radioeléctricos y de ciberresiliencia cambiarían (`docs/negocio/CERTIFICACIONES_Y_NORMAS.md` ficha 3.11). |
| Los centros de datos de los proveedores | Se gestionan como controles heredados y como proveedores críticos (5.19 a 5.23). |
| Procesos de negocio ajenos a la seguridad: marketing, contabilidad, ventas | No tratan datos de clientes ni afectan a la seguridad del servicio, salvo el correo corporativo, que entra como sistema de apoyo. |

**Ubicaciones.** No hay oficina declarada. El trabajo se hace en remoto y los datos se alojan en centros de datos de los proveedores en la Unión Europea (R, D-012; `eu-west-1` para el ensayo, V `docs/ESTADO_Y_PENDIENTES.md`; `fra1` para el alojamiento, V `vercel.json`). La ubicación del trabajo del propietario es NV.

**Interfaces y dependencias.** El servicio depende de los proveedores del apartado 1, de las tiendas de aplicaciones de Apple y Google (cuentas de desarrollador existentes, D-065), del registrador del dominio y de las condiciones de cada uno. El alcance exige un registro de proveedores y de sus acuerdos (control 5.19 a 5.22).

**Producción.** La producción con datos reales de personas no existe. El alcance describe el servicio objetivo y el sistema de gestión debe operar sobre producción antes de la auditoría de etapa 2. Ver `06_plan_de_implantacion.md`.

## 6. Lo que este documento no pudo comprobar

* No se leyó la norma. Las cláusulas 4.1 a 4.3 se reproducen por su contenido general y no por su texto.
* La tabla de requisitos legales no la ha revisado ningún abogado. Faltan por evaluar la Directiva NIS2 y la normativa de facturación electrónica.
* No se leyeron los términos de los proveedores.
* La ubicación y las condiciones de trabajo del propietario no constan en el repositorio.
* No se ha comprobado que el alcance propuesto sea el que prefiere la entidad de certificación. Un blog español observa que las empresas de software suelen certificar el servicio y no toda la organización, lo que reduce el alcance y el coste (R, `docs/negocio/CERTIFICACIONES_Y_NORMAS.md` ficha 3.1).
