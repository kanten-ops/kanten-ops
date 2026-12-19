# Arquitectura de seguridad de OpskrOn para clientes

> **Nota interna, retirar este bloque antes de enviar.** Este documento se envía a un cliente concreto, bajo petición y por escrito, y no se publica en el sitio. Se comprueba cada afirmación contra `base_interna_respuestas.md` el día del envío. No se envía hasta que estén cerrados los pendientes con alerta 1, 2, 8, 9, 16 y 26 de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`, salvo autorización escrita del propietario. No añade ni quita nada a la regla de `CLAUDE.md` sección 9: no afirma certificaciones que no existen.

Versión 0.1. Fecha de las afirmaciones: [fecha de envío, rellenar]. Versión del producto descrita: [commit, rellenar]. Documento para equipos de seguridad y de compras de empresas clientes.

**Qué dice este documento.** Describe cómo está construido OpskrOn para proteger los datos de su empresa y de sus personas trabajadoras. Cada apartado indica con qué tipo de comprobación cuenta, según tres etiquetas:

* **Prueba automática**: existe una prueba que se ejecuta con cada cambio del producto y que falla si el comportamiento se rompe.
* **Diseño documentado**: el comportamiento está en el diseño y en el código y no tiene una prueba independiente propia.
* **Proveedor**: lo proporciona un proveedor de OpskrOn y se apoya en su documentación pública.

**Qué no es.** No es una certificación ni una auditoría de tercero. OpskrOn no dispone hoy de certificaciones de seguridad de terceros (ISO/IEC 27001, ENS, SOC 2). Todo lo que sigue es una descripción técnica verificable por el cliente en una revisión o con las pruebas que se ofrecen en el apartado 14.

## 1. Resumen

OpskrOn registra fichajes, rondas, visitas, turnos y documentos de personas trabajadoras de empresas de servicios de campo. Su seguridad se apoya en cinco ideas.

1. **Aislamiento en la base de datos.** Cada empresa solo ve sus filas porque la base de datos lo impone, no porque lo cuide la aplicación.
2. **Un libro de eventos que no se puede modificar con el producto.** Cada evento enlaza con el anterior mediante un hash SHA-256 que calcula el servidor. Se puede comprobar que no se ha alterado.
3. **Dispositivos identificados y revocables.** Cada terminal tiene una clave propia, se rechaza lo que no está registrado y se puede revocar al instante.
4. **Datos personales mínimos y separables.** El libro guarda un seudónimo y los datos personales viven aparte, cifrados con una clave por persona.
5. **Trabajo sin red.** Los eventos se guardan cifrados en el dispositivo y se envían al recuperar conexión, sin duplicarse.

## 2. Componentes y dónde se alojan

| Componente | Función | Proveedor | Ubicación | Etiqueta |
|---|---|---|---|---|
| Aplicación web instalable y consola | Interfaz para operarios, supervisores y administradores | Vercel | Región de Fráncfort (`fra1`) | Diseño documentado |
| Aplicación nativa | La misma aplicación empaquetada para Android e iPhone | Tiendas de aplicaciones | No aplica | Diseño documentado |
| Base de datos, autenticación, almacenamiento y funciones de servidor | Todos los datos de la cuenta | Supabase | Unión Europea (región `eu-west-1`, Irlanda) | Proveedor |
| Cobro | Suscripciones y portal de cliente | Stripe | Según Stripe | Proveedor |
| Sitio informativo | Información pública, sin cuentas ni datos | Vercel | Región de Fráncfort | Diseño documentado |

Las regiones de producción se confirman por escrito en el contrato. El asistente opcional sobre manuales llama a un proveedor de modelos de lenguaje elegido por la empresa y no es parte del núcleo (apartado 13).

## 3. Aislamiento entre empresas

* **Seguridad a nivel de fila.** Toda tabla con datos de negocio lleva el identificador de la empresa y una política que solo permite leer y escribir las filas de la propia empresa. La identidad de la empresa se lee de un dato firmado en el token de sesión mediante una única función, y ningún cliente envía su propia empresa como dato de confianza. Etiqueta: **prueba automática**.
* **Prueba por cada cambio.** Cada migración que crea tablas añade sus políticas y una prueba que comprueba el aislamiento entre dos empresas. Una comprobación de catálogo falla si una tabla de negocio no tiene política. Etiqueta: **prueba automática**.
* **Esquema expuesto mínimo.** La interfaz de datos solo expone el esquema `api` y dos esquemas públicos de consulta con enlace de lectura. Las tablas internas y las claves no son accesibles por la interfaz. Etiqueta: **prueba automática**.
* **Funciones privilegiadas acotadas.** Las funciones con privilegios fijan su ruta de búsqueda y están limitadas a lo que necesitan; las de cobro y fichaje con NFC usan roles de base de datos propios que solo ejecutan funciones. Etiqueta: **prueba automática**.
* **Nivel de grupo.** Una organización que agrupa a varias empresas solo ve agregados por empresa, con un mínimo de tres personas activas, sin nombres ni datos personales. Cada empresa ve cuándo consulta el grupo. Etiqueta: **prueba automática**.
* **Paneles por rol.** El rol de coordinación recibe una referencia en lugar de nombres. Etiqueta: **diseño documentado**.

## 4. Identidades, acceso y soporte

* **Roles.** Operario, supervisor, coordinación, administrador de la empresa, administrador de grupo y administración de plataforma. El rol sale de la base de datos y se comprueba en cada llamada. Etiqueta: **prueba automática**.
* **Segundo factor.** Obligatorio para el administrador de empresa, el de grupo y el de plataforma, con aplicación de autenticación o llave del teléfono. Las operaciones sensibles (cerrar nómina, exportar datos personales, revocar el dispositivo de otra persona, cambiar la política) piden una autenticación reciente. Etiqueta: **prueba automática**.
* **Credenciales.** Contraseña de al menos 10 caracteres con limitación de intentos. Las invitaciones y los códigos de recuperación se usan una vez y la base solo guarda su huella; recuperar el acceso cierra las demás sesiones de la cuenta. Etiqueta: **prueba automática** para los códigos y el cierre de sesiones; **proveedor** para la limitación de intentos.
* **Soporte de OpskrOn.** OpskrOn solo puede ver datos de una empresa en una sesión de soporte que abre el administrador de esa empresa con segundo factor, con un motivo, de 1 a 8 horas y con un máximo diario. La administración de plataforma no puede abrirla. La apertura, el cierre y cada lectura quedan en el libro de la empresa y la empresa puede listar sus sesiones. Etiqueta: **prueba automática**.
* **Altas y bajas de personas del cliente.** Las altas son por invitación de un solo uso con caducidad; la baja de una persona revoca sus tarjetas. Etiqueta: **prueba automática**.
* **Inicio de sesión único corporativo.** No disponible.

## 5. El libro de eventos

* **Solo inserción.** La tabla de eventos rechaza la modificación, el borrado y el vaciado, tanto por fila como por sentencia. Etiqueta: **prueba automática**.
* **Hash en el servidor.** Cada evento guarda el hash del anterior de su cadena. El servidor lo calcula con una fórmula fija sobre el texto exacto recibido y con la hora de recepción dentro del hash; el cliente no calcula nada de confianza. Etiqueta: **prueba automática**.
* **Verificador independiente.** Una segunda implementación en otro lenguaje contrasta los hashes con vectores compartidos. Etiqueta: **prueba automática**.
* **Eventos sin red.** El orden de la cadena de la empresa es el de recepción; cada dispositivo mantiene además su propia cadena, que se recalcula al verificar. Un evento cuya posición ya está ocupada se guarda marcado como bifurcado y no se descarta. Etiqueta: **prueba automática**.
* **Administración encadenada.** Los cambios de administración se guardan en un registro de solo inserción verificable, sin datos personales en claro. Etiqueta: **prueba automática**.
* **Informes verificables.** Los informes de rondas y de visitas llevan una huella anclada en el libro y se verifican al abrirlos. El enlace de solo lectura para el cliente final es revocable. Etiqueta: **prueba automática**.
* **Correcciones.** Solo por adición, con motivo, aprobadas por una persona distinta, dentro de una ventana. Un evento reservado solo cuenta si lo generó el servidor. Etiqueta: **prueba automática**.

## 6. Dispositivos y placas NFC

* **Clave por dispositivo.** Cada terminal se registra con un par de claves generado en el propio dispositivo, no exportable. Se rechazan las peticiones de dispositivos no registrados o revocados. Etiqueta: **diseño documentado** para el almacén de claves del teléfono; **prueba automática** para el rechazo en el servidor.
* **Revocación y borrado.** El administrador revoca un dispositivo con efecto inmediato en el servidor. Cuando el dispositivo se reconecta, recibe la orden de borrar los datos de la aplicación; en un móvil personal solo se borran los datos de la aplicación. Un dispositivo que no vuelve a conectarse queda revocado en el servidor, que es la protección principal. Etiqueta: **prueba automática** para la revocación y la orden de borrado.
* **Vinculación.** Cada empresa elige entre no registrar, avisar o exigir un dispositivo aprobado. Etiqueta: **prueba automática**.
* **Placas NFC.** La lectura emite en cada toque un mensaje con contador y firma. El servidor comprueba la firma con una clave derivada de cada etiqueta y que el contador es nuevo. Una lectura con contador repetido no entra en el libro: queda retenida y la revisa otra persona administradora. Las claves se derivan de una clave maestra de cada empresa, que vive envuelta en la base de datos y nunca llega a un teléfono ni a una tableta. La verificación se ha contrastado a nivel de protocolo con una implementación independiente. Etiqueta: **prueba automática**.

## 7. Cifrado y claves

| Dato o función | Mecanismo | Etiqueta |
|---|---|---|
| Datos en tránsito | Conexiones https | Proveedor |
| Datos en reposo en la base y en el almacenamiento | Cifrado del proveedor | Proveedor |
| Datos personales de las personas trabajadoras (nombre, contacto) | Cifrado a nivel de aplicación con una clave por persona, guardada en un esquema sin acceso por la interfaz | Prueba automática |
| Claves de servicios externos de una empresa (asistente) | AES-256-GCM con la empresa como dato asociado y versión para rotarla | Prueba automática |
| Cola local de eventos en el dispositivo | Cifrado AES-GCM con clave no exportable | Diseño documentado |
| Firmas de dispositivo | ECDSA P-256 | Diseño documentado |
| Lecturas de placas | Esquema SDM con claves derivadas por etiqueta y época | Prueba automática |
| Códigos QR dinámicos | HMAC firmado, de un solo uso por defecto | Prueba automática |
| Cadena del libro | SHA-256 | Prueba automática |

Los secretos de servicio se guardan en los secretos de las funciones del proveedor y no se incluyen en el código, y una regla de análisis estático falla si la clave de servicio aparece en el código de la aplicación. Etiqueta: **prueba automática**.

## 8. Datos personales

* **Seudónimos.** El libro guarda una referencia de la persona y un autor seudonimizado con una clave por empresa y cuenta; los datos personales viven aparte. Etiqueta: **prueba automática**.
* **Supresión.** Destruir la clave de una persona deja los eventos sin enlace posible con ella sin tocar ningún hash. La empresa decide con su asesoría si esto equivale a una supresión. Etiqueta: **diseño documentado**.
* **Minimización.** La geocerca calcula en el servidor si la persona está dentro, fuera o sin confirmar en el instante de fichar y no guarda la posición; no hay seguimiento continuo. No hay reconocimiento facial: la foto es evidencia de trabajo y la firma es una imagen. Etiqueta: **prueba automática** para la geocerca; **diseño documentado** para el resto.
* **Retención configurable.** La empresa fija cuánto conserva las fotos, el chat y otros datos; un trabajo diario purga las fotos y firmas vencidas. Etiqueta: **prueba automática** para la lógica; **diseño documentado** para el trabajo programado.
* **Derechos.** La persona puede pedir acceso, rectificación, supresión, limitación, oposición o portabilidad desde la aplicación; la solicitud llega al administrador con un plazo de un mes calculado por el servidor. Etiqueta: **prueba automática**.
* **Información.** Antes de fichar, la aplicación muestra qué datos se usan y deja registro de que se leyó. Etiqueta: **prueba automática**.
* **Datos que no se piden.** Las ausencias usan categorías neutras sin diagnóstico ni justificante. Etiqueta: **diseño documentado**.

## 9. Trabajo sin red

Los eventos se encolan cifrados en el dispositivo y se envían al recuperar la conexión, con reintentos idempotentes, sin duplicar eventos. Un evento retenido por el servidor no se reintenta en bucle. La aplicación abre sin red con una sesión previa y el cierre de sesión borra el contenido propio del dispositivo. Etiqueta: **prueba automática**.

## 10. Desarrollo seguro y pruebas

* **Proceso.** Descubrimiento antes de construir con licencia leída, decisión de arquitectura registrada con su razón antes de implantar, informe por etapa con lo garantizado y lo no comprobado. Etiqueta: **diseño documentado**.
* **Pruebas automáticas.** 41 archivos de pruebas de base de datos y 88 archivos de pruebas de aplicación y funciones, con pruebas de que las pruebas fallan al romper el código (mutantes) en los bloques críticos. Etiqueta: **prueba automática**.
* **Cada cambio.** Tipos, estilo, pruebas, licencias de todo el árbol de dependencias, análisis estático con reglas propias, análisis de secretos en el historial, búsqueda de vulnerabilidades conocidas, análisis de seguridad de los flujos de trabajo, restauración de una copia con verificación del libro y concurrencia del libro. Etiqueta: **prueba automática**.
* **Inventario de componentes.** Cada compilación genera un inventario de componentes en formato CycloneDX. Etiqueta: **prueba automática**.
* **Revisión independiente.** El código crítico (libro, dispositivos, acceso, flujos de jornada) ha pasado por revisiones de seguridad independientes por otros modelos de IA que ejecutaron ataques, con informes y correcciones. No sustituyen una revisión humana externa ni una prueba de intrusión. Etiqueta: **diseño documentado**.
* **Datos de prueba.** Todas las pruebas usan datos sintéticos. Etiqueta: **diseño documentado**.
* **Construcción asistida por IA.** El código se escribe con asistencia de agentes de IA bajo reglas escritas: nada se une a la rama principal ni se publica sin orden del propietario, no hay envíos forzados y los secretos no pasan por las conversaciones. Etiqueta: **diseño documentado**.

## 11. Proveedores y subencargados

| Proveedor | Servicio | Datos |
|---|---|---|
| Supabase | Base de datos, autenticación, almacenamiento y funciones | Todos los datos de la cuenta |
| Vercel | Alojamiento de la aplicación y del sitio | Tráfico, sin datos de fichaje |
| Stripe | Cobro | Identificadores de cliente y de suscripción; la tarjeta no pasa por OpskrOn |
| Proveedor de correo | Correo de contacto y, cuando se active, correo transaccional | Direcciones de correo |
| Proveedor de modelos de lenguaje | Solo si la empresa activa el asistente externo | Consultas sin datos personales |

El contrato de encargo da autorización general con aviso previo de cambios de subencargados.

## 12. Continuidad

El producto sigue registrando sin red y envía al volver la conexión. El procedimiento de copia y restauración se prueba con cada cambio con datos sintéticos: se restaura una copia, se verifica la cadena del libro y se comprueba que el verificador señala un evento que falta. Los objetivos de recuperación y la disponibilidad se fijan en el contrato.

## 13. Uso de IA

OpskrOn no vende IA ni toma decisiones automatizadas sobre personas trabajadoras, y ninguna salida de IA altera la evidencia. No se entrena con datos de clientes. El asistente sobre manuales es un módulo opcional por empresa: antes de enviar una consulta fuera se retiran datos personales, se hace una búsqueda local primero y solo se sale con orden expresa; la empresa puede aportar su propia clave y el uso se registra sin el texto de la pregunta. Etiqueta: **prueba automática**.

## 14. Alcance y límites de las garantías técnicas

Describimos los límites del diseño para que se evalúe con realismo.

* **Inmutable no significa que impida el fraude.** El libro prueba que un registro no se ha alterado desde que se guardó; no prueba que el hecho registrado fuese cierto.
* **Una lectura prueba que una cuenta leyó un código, no quién sostenía el teléfono.** Esto aplica al fichaje y a las rondas.
* **Sustitución completa del libro.** Si se sustituye un libro entero junto con su punto de control, solo se detecta si se aportan cabeceras publicadas fuera de la base. Por eso las cabeceras se pueden publicar fuera.
* **Amenazas que la criptografía no resuelve.** Un compañero que ficha por otro con la placa, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es detectar, auditar y separar funciones.
* **Eventos de un dispositivo que no se reconecta.** No se borran de forma remota; la revocación en el servidor es la protección.
* **Cumplimiento legal.** Los avisos de convenio y de registro de jornada son orientativos. OpskrOn no certifica que el cliente cumpla su normativa laboral.
* **OpskrOn no es una central de alarmas** ni atiende avisos a fuerzas de seguridad.

## 15. Qué puede aportar OpskrOn para su evaluación

* Este documento y el cuestionario de seguridad contestado.
* El resumen de las políticas de seguridad y de gestión de claves.
* Salida de la ejecución de las pruebas de aislamiento sobre una copia con datos sintéticos, en una demostración guiada.
* Verificación de la cadena del libro de una empresa de demostración con la herramienta independiente.
* El inventario de componentes de software en formato CycloneDX.
* El contrato de encargo modelo y la lista de subencargados.
* Informes de las revisiones de seguridad independientes, previo acuerdo de confidencialidad.
* Respuesta a las auditorías del cliente, siguiendo la plantilla de `plantilla_respuesta_auditorias_de_proveedor.md`.
* Un canal para avisar de vulnerabilidades: `politica_de_divulgacion_de_vulnerabilidades.md`.

## 16. Cómo se mantiene

Este documento se revisa cada vez que cambia un proveedor, un mecanismo de seguridad o la norma aplicable, y como mínimo una vez al año. La versión que recibe el cliente lleva fecha y versión del producto.
