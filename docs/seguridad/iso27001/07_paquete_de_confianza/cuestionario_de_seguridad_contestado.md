# Cuestionario de seguridad de OpskrOn contestado

> **Nota interna, retirar este bloque antes de enviar.** Este cuestionario se envía a un cliente concreto, bajo petición y por escrito. No se publica en el sitio ni se registra en ningún directorio público. Las respuestas son ciertas a 19-12-2026 con el producto y el repositorio de ese día. Antes de enviar, se repasan una por una con `base_interna_respuestas.md`: cada fila indica la evidencia, su marca V, R o NV y la condición para mantenerla. No se envía hasta que estén cerrados los pendientes con alerta 1, 2, 8, 9, 16 y 26 de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`, o el propietario lo autorice por escrito. Si una respuesta ya no es cierta, se cambia; no se suaviza.

Versión 0.1. Fecha de las respuestas: [fecha de envío, rellenar]. Versión del producto: [commit, rellenar]. Contacto: [correo de seguridad, rellenar].

**Cómo está hecho.** El formato sigue una estructura por dominios parecida a la del cuestionario CAIQ de la Cloud Security Alliance y a los cuestionarios de evaluación de proveedores del tipo SIG Lite, pero **no es ninguno de los dos y no reproduce sus preguntas**. Si su proceso de compras exige el formato oficial, OpskrOn traslada estas respuestas a ese formato y mantiene su contenido.

**Respuestas posibles.** Sí: el control existe y se puede comprobar. Parcial: existe en parte y la columna de detalle dice qué parte. No: no existe hoy. No aplica. Proveedor: lo presta un proveedor de OpskrOn.

**Alcance de las respuestas.** Se refieren al diseño y a las pruebas del producto OpskrOn tal como se describe en la arquitectura de seguridad que acompaña a este cuestionario. Describen cómo funciona el producto y no un resultado de auditoría de tercero. OpskrOn no dispone de certificaciones de seguridad de terceros. Las condiciones de producción que no dependen del producto (plan del proveedor de base de datos, copias, regiones y correo) se confirman por escrito antes de la firma del contrato.

## Resumen

| Respuesta | Número |
|---|---|
| Sí | 44 |
| Parcial | 39 |
| No | 22 |
| Proveedor | 3 |
| **Total** | **108** |

## GOV. Gobierno y organización

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| GOV-01 | ¿Existe una política de seguridad de la información aprobada por la dirección? | Parcial | Hay reglas de seguridad escritas y aplicadas a diario (desarrollo, secretos, datos de prueba, límites de publicación). Todavía no hay una política formal aprobada y fechada. |
| GOV-02 | ¿Hay una persona responsable de la seguridad de la información? | Parcial | La responsabilidad recae en el propietario. No hay un cargo separado ni una persona sustituta designada formalmente. |
| GOV-03 | ¿Se evalúan los riesgos de seguridad de forma documentada? | Parcial | Existe un registro de riesgos con método, criterios y plan de tratamiento. La dirección todavía no ha aceptado formalmente los riesgos residuales. |
| GOV-04 | ¿Se han realizado auditorías o evaluaciones independientes de seguridad? | Parcial | Se han hecho revisiones de seguridad independientes asistidas por IA, con ataques ejecutados y correcciones documentadas. No se ha realizado una auditoría humana externa ni una prueba de intrusión. |
| GOV-05 | ¿Mantienen un inventario de activos de información? | Parcial | Hay un inventario de componentes de software en formato CycloneDX generado en cada compilación y un registro inicial de activos. |
| GOV-06 | ¿Reciben formación de seguridad las personas con acceso? | No | No hay un plan de formación formal. |
| GOV-07 | ¿Existe separación de funciones? | Parcial | En el producto sí: las correcciones las aprueba una persona distinta y OpskrOn no puede abrir una sesión de soporte sin el consentimiento del administrador del cliente. En la organización la operación depende hoy de una persona, y se compensa con pruebas automáticas y revisión independiente. |
| GOV-08 | ¿Firman acuerdos de confidencialidad quienes acceden a los sistemas? | Parcial | El acuerdo se exige antes de dar acceso a cualquier colaborador. Hoy el acceso lo tiene solo el propietario, y no hay un modelo de acuerdo firmado. |

## CMP. Cumplimiento y certificaciones

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| CMP-01 | ¿Dispone de certificaciones de seguridad (ISO/IEC 27001, ENS, SOC 2)? | No | OpskrOn no dispone de certificaciones de seguridad de terceros. Las garantías descritas son técnicas y verificables con las pruebas que se ofrecen. |
| CMP-02 | ¿Está alineado con el RGPD y actúa como encargado del tratamiento? | Parcial | OpskrOn actúa como encargada del tratamiento de sus clientes. Dispone de contrato de encargo modelo y de siete plantillas RGPD. Estos textos todavía no los ha revisado un abogado externo. |
| CMP-03 | ¿Hay delegado de protección de datos? | No | No hay delegado designado. |
| CMP-04 | ¿Mantienen un registro de actividades de tratamiento? | Parcial | Ofrece una plantilla y la información técnica para que cada cliente complete el suyo. No hay un registro propio de OpskrOn como encargada todavía. |
| CMP-05 | ¿Facilitan evaluaciones de impacto de protección de datos? | Parcial | Ofrece una lista de decisión y la descripción técnica de las funciones. Las evaluaciones reales las hace el cliente con su asesoría. |
| CMP-06 | ¿Qué información legal del titular del servicio puede aportar? | Parcial | Los datos del titular del servicio (razón social, NIF, domicilio y registro mercantil) se incluyen en el contrato de encargo. |

## PRO. Proveedores y subencargados

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| PRO-01 | ¿Qué subencargados participan en el servicio? | Sí | Supabase (base de datos, autenticación, almacenamiento y funciones), Vercel (alojamiento), Stripe (cobro) y un proveedor de correo. Un proveedor de modelos de lenguaje solo si la empresa activa el asistente externo. |
| PRO-02 | ¿Dónde se alojan los datos? | Sí | La base de datos, el almacenamiento y las funciones de servidor están en la Unión Europea (región `eu-west-1`, Irlanda). La aplicación se sirve desde la región de Fráncfort. La región de producción se confirma en el contrato. |
| PRO-03 | ¿Hay acuerdos de tratamiento de datos con los subencargados? | No | Los acuerdos de tratamiento de los proveedores se archivan a nombre del titular del servicio y no están archivados todavía. |
| PRO-04 | ¿Evalúan a sus proveedores de forma periódica? | No | No hay un ciclo de evaluación completado. Hay criterios de elección y un procedimiento definido. |
| PRO-05 | ¿Avisan de cambios de subencargados? | Sí | El contrato de encargo modelo prevé autorización general con aviso previo y posibilidad de oponerse. |
| PRO-06 | ¿Hay transferencias de datos fuera del Espacio Económico Europeo? | Parcial | La base de datos y el almacenamiento están en la UE. Stripe y el proveedor de modelos pueden implicar transferencias; el asistente envía consultas sin datos personales. |
| PRO-07 | ¿Pueden devolver y exportar los datos al terminar? | Parcial | El producto permite exportar los registros de cada persona y los informes. El contrato modelo prevé la devolución y el borrado al terminar; no hay una exportación completa de toda la empresa automatizada. |

## ACC. Control de acceso e identidad

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| ACC-01 | ¿Cómo se autentican los usuarios? | Sí | Con correo y contraseña de al menos 10 caracteres y limitación de intentos. Las invitaciones y los códigos de recuperación son de un solo uso. |
| ACC-02 | ¿Hay autenticación multifactor? | Sí | Es obligatoria para el administrador de la empresa, el de grupo y el de plataforma, con aplicación de autenticación o llave del teléfono. Es opcional para el resto de roles. |
| ACC-03 | ¿Se aplica el mínimo privilegio con roles? | Sí | Seis roles con permisos distintos, comprobados en el servidor en cada llamada y no en el navegador. |
| ACC-04 | ¿Cómo accede OpskrOn a los datos de un cliente para dar soporte? | Sí | Solo en una sesión que abre el administrador de la empresa con segundo factor, con motivo, de 1 a 8 horas y con un tope diario. La administración de plataforma no puede abrirla. Cada lectura queda en el libro de la empresa. |
| ACC-05 | ¿Revisan periódicamente los accesos? | No | Hay un procedimiento trimestral definido y todavía no se ha ejecutado una revisión. |
| ACC-06 | ¿Qué pasa con las altas y bajas de personas? | Sí | Las altas son por invitación de un solo uso con caducidad y la baja de una persona revoca sus tarjetas. Las personas de la empresa las gestiona su administrador. |
| ACC-07 | ¿Hay autenticación reciente para operaciones sensibles? | Sí | Cerrar nómina, exportar datos personales, revocar el dispositivo de otra persona o cambiar la política piden una verificación reciente. |
| ACC-08 | ¿Cómo se gestionan las sesiones? | Parcial | Los tokens de acceso duran como máximo una hora y se renuevan. Recuperar el acceso cierra las demás sesiones de la cuenta. No hay un cierre configurable por inactividad. |
| ACC-09 | ¿Admite inicio de sesión único (SAML u OIDC)? | No | No hay inicio de sesión único corporativo. |
| ACC-10 | ¿Cómo se protegen las cuentas privilegiadas de OpskrOn? | Parcial | Las funciones de plataforma exigen segundo factor y quedan auditadas. Para las cuentas de OpskrOn en los proveedores se exige segundo factor como regla, sin un registro de su comprobación todavía. |
| ACC-11 | ¿Protegen las contraseñas filtradas? | No | La comprobación contra contraseñas filtradas no está activada. |

## CRY. Criptografía y gestión de claves

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| CRY-01 | ¿Se cifran los datos en tránsito? | Proveedor | Las conexiones usan https. La versión mínima de TLS la fija el proveedor. |
| CRY-02 | ¿Se cifran los datos en reposo? | Parcial | La base y el almacenamiento los cifra el proveedor. Además, los datos personales de contacto de cada persona se cifran a nivel de aplicación con una clave por persona, y la cola local del dispositivo se cifra con una clave no exportable. |
| CRY-03 | ¿Qué algoritmos se usan? | Sí | SHA-256 para la cadena, AES-256-GCM para secretos, ECDSA P-256 para firmas de dispositivo, HMAC para códigos QR, WebAuthn para llaves del teléfono y el esquema SDM con AES para las placas NFC. |
| CRY-04 | ¿Cómo se gestionan las claves? | Parcial | Las claves de cada empresa y de cada persona viven en un esquema sin acceso por la interfaz; la clave maestra de las placas se guarda envuelta y no llega a los dispositivos. No hay una rotación automatizada ni un segundo custodio formal de la clave de envoltura. |
| CRY-05 | ¿Puede el cliente aportar sus propias claves de cifrado (BYOK)? | No | Solo para el asistente externo, donde cada empresa aporta la clave de su proveedor de IA. |
| CRY-06 | ¿Cómo se destruyen los datos de una persona? | Parcial | Destruir la clave de la persona deja los eventos sin enlace posible con ella sin alterar la cadena. La equivalencia a una supresión la valora cada cliente con su asesoría. |
| CRY-07 | ¿Las claves de los dispositivos se pueden extraer? | Sí | El par de claves se genera en el dispositivo y no es exportable. |
| CRY-08 | ¿Hay verificación independiente de la criptografía? | Parcial | La fórmula del hash y el esquema SDM se contrastan con una implementación independiente en otro lenguaje con vectores compartidos. No hay revisión criptográfica externa humana. |

## DAT. Datos personales y privacidad

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| DAT-01 | ¿Qué datos personales trata? | Sí | Identificación de la persona trabajadora, fichajes, horario, pausas, ausencias, documentos de nómina y, si la empresa lo activa, foto de evidencia, firma y resultado de la comprobación de lugar. |
| DAT-02 | ¿Trata datos de categorías especiales? | Sí | El producto no pide diagnósticos ni justificantes de salud: las ausencias usan categorías neutras. El cliente decide si carga adjuntos. |
| DAT-03 | ¿Se guarda la ubicación de las personas? | Sí | No se guarda la posición. En el instante del fichaje el servidor calcula si la persona está dentro, fuera o sin confirmar, y solo se guarda el resultado, la distancia al borde y la precisión. No hay seguimiento continuo. |
| DAT-04 | ¿Se usa biometría? | Sí | No hay reconocimiento facial. La llave del teléfono usa la huella o el rostro que comprueba el propio teléfono, no la aplicación. La firma manuscrita es una imagen. |
| DAT-05 | ¿Se puede configurar la retención? | Sí | La empresa fija los plazos de la foto, el chat y otros datos. Un trabajo diario purga las fotos y firmas vencidas. |
| DAT-06 | ¿Pueden las personas ejercer sus derechos? | Sí | Desde la aplicación pueden pedir acceso, rectificación, supresión, limitación, oposición o portabilidad; la solicitud llega al administrador con un plazo de un mes calculado por el servidor. |
| DAT-07 | ¿Se informa a las personas antes de fichar? | Sí | La aplicación muestra qué datos se usan y deja registro de que se leyó. No es un consentimiento. |
| DAT-08 | ¿Se separan los datos de cada cliente? | Sí | El aislamiento lo impone la base de datos con seguridad a nivel de fila y una prueba por cada cambio. |
| DAT-09 | ¿Se usan datos de clientes para entrenar modelos de IA? | No | No se entrena con datos de clientes. |
| DAT-10 | ¿Se emiten datos agregados a terceros? | Parcial | Solo el nivel de grupo, con la aceptación de cada empresa, muestra agregados por empresa, con un mínimo de tres personas activas y sin nombres. Cada empresa ve cuándo consulta el grupo. |
| DAT-11 | ¿Se borran los datos al terminar el contrato? | Parcial | El contrato modelo prevé la devolución y el borrado. En el modo gratuito los datos se conservan sin borrarse y sin límite de tiempo salvo que la empresa lo pida. |
| DAT-12 | ¿Qué datos hay en los entornos de prueba? | Sí | Solo datos sintéticos. |

## ARQ. Arquitectura y aislamiento

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| ARQ-01 | ¿Cómo se aísla a cada cliente? | Sí | Seguridad a nivel de fila en toda tabla de negocio, empresa leída de un dato firmado en el token y prueba de aislamiento entre dos empresas por cada migración. |
| ARQ-02 | ¿Se separan los entornos de desarrollo, prueba y producción? | Parcial | Hay un entorno local y un entorno de ensayo, ambos con datos sintéticos. |
| ARQ-03 | ¿Qué superficies son públicas? | Sí | Los enlaces de solo lectura de informes de visitas y de rondas, con token de 144 bits revocable y limitación de frecuencia por dirección, y el sitio informativo. |
| ARQ-04 | ¿Qué esquemas expone la interfaz de datos? | Sí | Solo el esquema `api` y dos esquemas públicos de consulta; las tablas internas no son accesibles. |
| ARQ-05 | ¿Se limita el abuso y la carga? | Parcial | Hay límites de ritmo en la ingestión de eventos, topes por plan, topes de informes y límites de autenticación. No se ha hecho una prueba de carga con volumen real. |
| ARQ-06 | ¿Funciona sin red? | Sí | Los eventos se cifran en el dispositivo y se envían al recuperar la conexión, sin duplicarse. |
| ARQ-07 | ¿Las funciones privilegiadas están acotadas? | Sí | Las funciones de cobro y de fichaje con NFC usan roles de base de datos que solo ejecutan funciones, sin acceso a tablas; la clave de servicio no está en el código de la aplicación. |

## DEV. Desarrollo seguro y cambios

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| DEV-01 | ¿Hay un ciclo de desarrollo seguro documentado? | Sí | Descubrimiento antes de construir, decisión registrada con su razón, pruebas y verificación en cada cambio, informe por etapa con lo garantizado y lo no comprobado. |
| DEV-02 | ¿Se revisa el código? | Parcial | Cada cambio crítico lo revisa otro modelo de IA con contexto limpio y se corrige lo que encuentra. No hay revisión humana externa todavía. |
| DEV-03 | ¿Hay análisis estático de seguridad? | Sí | Semgrep con reglas propias y zizmor sobre los flujos de trabajo en cada cambio. |
| DEV-04 | ¿Se controlan las dependencias? | Sí | Búsqueda de vulnerabilidades conocidas, comprobación de licencias de todo el árbol, versiones fijadas y acciones de automatización fijadas por hash. |
| DEV-05 | ¿Se buscan secretos en el código? | Sí | gitleaks sobre el cambio y todo el historial. |
| DEV-06 | ¿Hay pruebas de seguridad automatizadas? | Sí | 41 archivos de pruebas de base de datos, entre ellos de aislamiento, libro, dispositivos, acceso y nivel de grupo, y 88 archivos de pruebas de aplicación y funciones. Los bloques críticos tienen pruebas de mutantes. |
| DEV-07 | ¿Se hacen pruebas de intrusión externas? | No | No se ha realizado una prueba de intrusión externa. |
| DEV-08 | ¿Cómo se gestionan los cambios? | Parcial | Toda decisión de arquitectura se registra antes de implantarse, cada cambio pasa por la integración continua y se compila una copia limpia antes de publicar. El registro formal de cambios de producción está definido y sin uso. |
| DEV-09 | ¿Se exige la aprobación de una segunda persona para publicar? | No | Publicar exige la orden del propietario. No hay una segunda persona que apruebe. |
| DEV-10 | ¿Pueden aportar un inventario de componentes (SBOM)? | Sí | En formato CycloneDX generado en cada compilación. |
| DEV-11 | ¿Se usa IA en el desarrollo? | Sí | Sí, bajo reglas escritas: nada se une a la rama principal ni se publica sin orden del propietario, no hay envíos forzados, los secretos no pasan por las conversaciones y se pide revisión por otro modelo. |

## VUL. Vulnerabilidades

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| VUL-01 | ¿Hay una política de divulgación de vulnerabilidades? | Parcial | Existe el texto de la política. El buzón de seguridad y el archivo `security.txt` no están publicados todavía. |
| VUL-02 | ¿Se buscan vulnerabilidades con regularidad? | Sí | En cada cambio, en dependencias, código y flujos de trabajo. |
| VUL-03 | ¿Qué plazos de corrección tienen? | Parcial | Hay plazos propuestos por gravedad y no están aprobados como compromiso. |
| VUL-04 | ¿Quién aplica los parches de infraestructura? | Proveedor | Los proveedores gestionan el sistema de las plataformas. OpskrOn actualiza las dependencias de la aplicación. |
| VUL-05 | ¿Avisan a los clientes de vulnerabilidades que les afecten? | Parcial | Existe un procedimiento definido. Los avisos por correo dependen del correo transaccional, que no está configurado. |
| VUL-06 | ¿Cumplen las obligaciones de notificación del Reglamento de Ciberresiliencia? | Parcial | El procedimiento interno aplica por precaución los plazos de 24 horas, 72 horas e informe final. La calificación jurídica de OpskrOn como fabricante no está confirmada. |

## LOG. Registro y monitorización

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| LOG-01 | ¿Se registran los eventos de seguridad? | Sí | Cambios de administración, sesiones de soporte, revocaciones de dispositivos y rechazos del libro quedan en registros de solo inserción verificables. |
| LOG-02 | ¿Se protegen los registros contra alteración? | Sí | Los registros de administración y el libro son de solo inserción, encadenados con hash y verificables con una herramienta independiente. |
| LOG-03 | ¿Puede el cliente consultar los registros de acceso a sus datos? | Sí | La empresa lista sus sesiones de soporte y ve cuándo consulta el grupo. |
| LOG-04 | ¿Hay monitorización y alertas? | Parcial | Hay un panel de plataforma con alertas y tareas programadas que evalúan rondas, pausas y avisos. No hay todavía alertas por correo ni por notificación. |
| LOG-05 | ¿Se sincronizan los relojes? | Sí | La hora de recepción del servidor entra en el hash y el día de la sede sigue la zona de la sede. |
| LOG-06 | ¿Qué datos se envían a las herramientas de errores? | Parcial | Los registros de errores no incluyen contenido ni datos personales. La herramienta de monitorización de errores no está instalada todavía. |

## INC. Gestión de incidentes

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| INC-01 | ¿Existe un plan de respuesta a incidentes? | Parcial | Existe un procedimiento definido con clasificación, contención, notificación y revisión posterior. No se ha ensayado. |
| INC-02 | ¿En qué plazo avisan al cliente de una brecha? | Parcial | El objetivo es avisar sin dilación indebida y en menos de 24 horas desde que OpskrOn lo conoce, para que el cliente cumpla su plazo de 72 horas. El plazo contractual lo fija el contrato de encargo. |
| INC-03 | ¿Hay atención 24 horas? | No | No hay un servicio de guardia 24 horas ni nivel de servicio contratado. |
| INC-04 | ¿Hacen simulacros de incidentes? | No | No se ha realizado un simulacro. |
| INC-05 | ¿Pueden aislar rápidamente un dispositivo o una cuenta? | Sí | La revocación de un dispositivo es inmediata en el servidor y el cierre de las sesiones de una cuenta también. |
| INC-06 | ¿Se conserva la evidencia de un incidente? | Sí | El libro y los registros de administración son de solo inserción y no se pueden alterar con el producto. |

## BCP. Continuidad y copias de seguridad

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| BCP-01 | ¿Hay un plan de continuidad del servicio? | No | El producto sigue registrando eventos sin red, pero no hay un plan de continuidad del servicio aprobado. |
| BCP-02 | ¿Hacen copias de seguridad? | Parcial | Las copias de la base las gestiona el proveedor según el plan contratado, que se confirma en el contrato. El procedimiento de copia y restauración se comprueba con cada cambio con datos sintéticos. |
| BCP-03 | ¿Prueban la restauración? | Parcial | Se restaura una copia con datos sintéticos en cada cambio y se verifica la cadena del libro, y se comprueba que el verificador señala un evento que falta. Todavía no se ha probado la restauración de una copia del servicio de producción. |
| BCP-04 | ¿Qué objetivos de recuperación ofrecen? | No | No hay objetivos de tiempo ni de punto de recuperación comprometidos; se fijan en el contrato. |
| BCP-05 | ¿Ofrecen un acuerdo de nivel de servicio? | No | No hay un nivel de servicio comprometido. |
| BCP-06 | ¿Hay redundancia geográfica? | No | El servicio opera en una región. |
| BCP-07 | ¿Hay una segunda persona con acceso a los sistemas críticos? | No | No hay una persona sustituta con acceso formal. |

## DIS. Dispositivos y hardware

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| DIS-01 | ¿Cómo se registran los dispositivos de campo? | Sí | Cada dispositivo se registra con una clave propia y se rechazan los no registrados o revocados. La empresa elige entre no registrar, avisar o exigir aprobación. |
| DIS-02 | ¿Se puede revocar un dispositivo? | Sí | El administrador lo revoca con efecto inmediato en el servidor. |
| DIS-03 | ¿Hay borrado remoto? | Parcial | Al reconectarse un dispositivo revocado, recibe la orden de borrar los datos de la aplicación y, en un móvil personal, solo esos datos. Un dispositivo que no se reconecta queda revocado en el servidor y no se borra. |
| DIS-04 | ¿Se admiten dispositivos personales? | Sí | Sí, con la aplicación instalada y con borrado solo de los datos de la aplicación. |
| DIS-05 | ¿Qué requisitos mínimos tienen los terminales? | No | No hay un requisito mínimo de versión de sistema comprobado por la aplicación. |
| DIS-06 | ¿Usan atestación de la aplicación? | No | La atestación de la aplicación nativa no está activa. |
| DIS-07 | ¿Qué protección tienen las placas NFC? | Sí | Cada lectura lleva contador y firma verificados por el servidor con claves derivadas de cada etiqueta. Una lectura repetida se retiene y no entra en el libro. La verificación se ha contrastado a nivel de protocolo con una implementación independiente. |
| DIS-08 | ¿Quién custodia las claves de las placas? | Parcial | OpskrOn deriva las claves de cada etiqueta de una clave maestra que se guarda envuelta en la base y nunca llega a un dispositivo. Al terminar el servicio las claves se revocan por defecto. No hay un segundo custodio formal. |

## IA. Inteligencia artificial

| N.º | Pregunta | Respuesta | Detalle |
|---|---|---|---|
| IA-01 | ¿Toma decisiones automatizadas sobre las personas trabajadoras? | No | No. Ninguna salida de IA altera la evidencia ni decide sobre personas. |
| IA-02 | ¿Usa IA con datos de clientes? | Parcial | Solo el asistente opcional sobre manuales: antes de enviar una consulta fuera se retiran datos personales y la empresa decide si lo activa. |
| IA-03 | ¿Dónde se procesan las consultas del asistente? | Proveedor | En el proveedor de modelos que elige la empresa; la ubicación depende del proveedor. |
| IA-04 | ¿Se registran las consultas? | Sí | Se registra el uso (empresa, hora, categoría, proveedor y tamaño), sin el texto de la pregunta. |
| IA-05 | ¿Se clasifica el uso de IA frente al Reglamento de IA? | Parcial | La política es que la IA no evalúa personas. La clasificación jurídica formal está pendiente de asesoría. |

## Documentos que se pueden aportar

Arquitectura de seguridad para clientes; política de divulgación de vulnerabilidades; modelo de contrato de encargo y lista de subencargados; inventario de componentes en formato CycloneDX; demostración guiada de las pruebas de aislamiento y de la verificación del libro con datos sintéticos; informes de las revisiones de seguridad independientes, previo acuerdo de confidencialidad.
