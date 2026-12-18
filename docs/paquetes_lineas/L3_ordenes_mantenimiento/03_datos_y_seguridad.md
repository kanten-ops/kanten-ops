# L3, datos y seguridad

Versión 0.2, 24 de noviembre de 2026. Modelo conceptual, aislamiento, libro de eventos, actas, cifrado, amenazas, datos personales, auditoría y retención. Nada está implementado y todo diseño lleva la marca **NV** hasta que lo confirme un piloto o una prueba. Las reglas de `CLAUDE.md` (secciones 4 y 5) son de obligado cumplimiento: `tenant_id` solo del claim firmado, eventos de solo inserción con hash calculado en el servidor, dispositivos registrados y revocables, y comportamiento definido sin red.

## 1. Modelo de datos conceptual

El vocabulario es neutro. Hay tres clases de datos: **maestros** (cambian por versiones o bajas, nunca por borrado), **eventos** (solo inserción) y **proyecciones** (calculadas por el servidor desde los eventos y reconstruibles).

* **Maestros de estructura:** tenant, empresa (ejecutora o propietaria dentro del tenant, decisión abierta 6), sede, zona con nivel mínimo de garantía, activo (padre, categoría, serie, estado de alta o baja) y etiqueta (QR o NFC, identificador opaco o UID, lote, estado activa, reserva o revocada).
* **Maestros con datos personales:** trabajador, usuario, rol, sedes asignadas, y dispositivo (clave pública, titular, estado, última sincronización).
* **Maestros versionados:** plantilla de trabajo y sus pasos (versión, publicada o retirada, clasificación de seguridad, foto exigida, nivel mínimo), producto y ficha (unidad de dosis, nominal, mínimo, máximo, documento de seguridad con huella), documento y versión (hash, tamaño, aprobaciones), regla y política de retención.
* **Maestros de cualificación:** tipo, cualificación del trabajador (vigencia, documento con huella, quién registró y quién verificó) y requisito por plantilla.
* **Planificación:** plan preventivo (plantilla, activo, recurrencia, ventana, tolerancia).
* **Proyecciones:** orden y participación (estado, tipo, prioridad, plantilla y versión, orden de origen, responsables), conflicto y propuesta de edición.
* **Eventos:** el evento del libro (sección 3), con los adjuntos (foto, capa de marcadores, documento: objeto, hash, tamaño, estado retenido o retirado), mediciones, dosificaciones, incidencias, firmas, actas, la auditoría de administración, los accesos de soporte y los lotes de sellado.

Los datos personales (nombre, correo, nombre y cargo del firmante, trazos) viven en tablas separadas de los eventos, que solo guardan identificadores internos y huellas. Así se puede anonimizar a una persona sin romper la cadena (sección 9).

## 2. Aislamiento por tenant (RLS) y pruebas

**Reglas.** Toda tabla de negocio lleva `tenant_id`, que se lee de un claim firmado del JWT mediante una función auxiliar única; ningún campo del cliente se usa como `tenant_id`. Una tabla sin política RLS no se fusiona y cada migración incluye sus políticas y su prueba de aislamiento entre dos tenants (`CLAUDE.md`, sección 4). Si se adopta un tenant con varias empresas, el alcance por empresa es una segunda condición de la política, nunca un sustituto de `tenant_id`.

**Cinco clases de política.** **T**, maestros del tenant: lectura por rol, escritura del administrador, sin DELETE (se usan bajas). **S**, órdenes, activos y adjuntos por sede: el operario ve lo asignado, el supervisor su ámbito y el dispatcher las sedes que se le den. **E**, eventos: el cliente no inserta directamente sino que llama a una función del servidor que fija el tenant, valida y encadena; UPDATE y DELETE revocados para todos los roles, incluido el propietario de la tabla, y rechazados además por un trigger. **P**, datos personales: tablas separadas con acceso por necesidad y vistas sin esas columnas para el cliente y el auditor. **X**, cliente final y auditor: solo lectura acotada a su empresa o sede y, para el auditor, a un periodo con caducidad.

**Almacén de objetos.** Fotos, manuales y actas están en cubos privados cuya ruta empieza por `tenant_id` y cuya política compara esa parte con el claim. No hay listado público ni URL permanente: se leen y escriben con URL firmadas de vida corta que genera una función tras comprobar rol y alcance.

**Pruebas obligatorias** (detalle en `05_plan_pruebas.md`), con dos tenants y todos los roles: consulta de integración continua que falla si una tabla no tiene política; lectura cruzada con cero filas; inserción con el `tenant_id` de otro, rechazada; modificación de filas ajenas, rechazada; UPDATE y DELETE sobre el libro rechazados incluso con el rol de servicio; operario que lee órdenes ajenas; cliente que lee datos personales; dispositivo revocado que inserta; y ruta de objeto de otro tenant.

## 3. Libro de eventos inmutable

Cada evento de L3 es una fila del mismo libro de L1 y L2. Sus campos siguen el modelo de presencia (secciones 4 y 5 de `docs/MODELO_REPORTE_ACCESO_SEGURO.md`).

* **Identidad:** `event_id` generado por el cliente (clave de idempotencia), `tenant_id` fijado por el servidor, dispositivo, usuario, orden, paso, tipo, versión de esquema, versión de regla y de plantilla.
* **Tiempo:** hora del dispositivo, contador monótono, identificador de arranque, ancla de tiempo, hora de recepción y calidad (anclada, no anclada, sospechosa). El servidor nunca corrige el dato original.
* **Lugar y anclaje:** posición solo si la plantilla la pide, por defecto al iniciar y finalizar, con su precisión. Tipo de ancla (QR, NFC, ancla local, ninguna), prueba de ancla y nivel de garantía alcanzado.
* **Contenido:** carga canónica propia del tipo y referencias a adjuntos con su huella.
* **Integridad:** firma del dispositivo, hash anterior de la cadena del dispositivo, hash calculado en el servidor, hash anterior de la cadena del tenant, número de secuencia y algoritmo.
* **Marcas:** fuera de secuencia, ejecutado tras reasignación, cualificación inválida, versión anterior, foto faltante, duplicado probable.
* **Correcciones:** referencia al evento corregido, autor y motivo.

**Tipos de L3.** Orden (`orden_solicitada`, `orden_validada`, `orden_asignada`, `orden_cerrada`, `orden_cancelada` y similares), ejecución (`ejecucion_iniciada`, `paso_completado`, `foto_adjuntada`, `foto_retirada`, `medicion_registrada`, `dosificacion_registrada`, `incidencia_creada`, pausas y `ejecucion_finalizada`), cierre (`firma_registrada`, `acta_generada`, `correccion_registrada`), conflictos (`conflicto_detectado`, `conflicto_resuelto`), documentos (`documento_publicado`, `documento_retirado`, `documento_verificacion_fallida`), cualificaciones (registrada, verificada, revocada), `regla_publicada` y `acceso_soporte`. Los tipos son inmutables y se versionan con adaptadores de lectura.

**Cadena.** Hay una cadena por dispositivo, firmada en el cliente, y una cadena por tenant, calculada y ordenada por el servidor. Es la hipótesis del plan (decisión 3 de su sección 11) y sigue pendiente de aprobación frente a lo que dice `CLAUDE.md` (sección 12). El hash es SHA-256 sobre una serialización canónica con orden de claves fijo, números como cadenas de formato fijo y codificación UTF-8; cliente y servidor comparten vectores de prueba. Una cadena global entre tenants queda descartada porque rompería el aislamiento.

**Raíz de orden y sellado.** Al generarse el acta, el servidor calcula un resumen de los hashes de todos los eventos de la orden en orden de servidor y lo registra en `acta_generada`. Por lotes, calcula la raíz de Merkle de los eventos nuevos y le pide un sello de tiempo RFC 3161. El sello prueba que el lote existía antes de esa hora, no cuándo ocurrió cada evento sin red.

**Máquina de estados.** El servidor mantiene la tabla de transiciones permitidas. Un evento posterior a `orden_cerrada` solo es admisible si es de tipo `correccion_registrada`, un comentario o un adjunto anexo, nunca uno que cambie lo ya cerrado.

**Verificación y copias.** La cadena se verifica en pantalla y tras restaurar cualquier copia. La tabla se particiona por mes desde el primer día. Las claves de firma de anclas y de actas se rotan conservando las antiguas para validar evidencias previas.

## 4. Actas firmadas

El acta se genera siempre en el servidor, desde la carga canónica reconstruida con los eventos, y nunca desde datos enviados por el cliente. Registra tres huellas: **D**, la de la carga canónica sobre la que firmó el cliente; **H**, la del PDF entregado, y la raíz de la orden. La firma manuscrita se guarda como trazos, solo forma, y su huella va en el evento de firma. El PDF es un objeto inmutable: la ruta incluye su huella y la política del cubo no permite sobrescribir. Rectificar crea la versión 2 y conserva la 1. El verificador recalcula H, D, la cadena y el sello y funciona sin acceso a OpskrOn (`diagramas/flujo_acta_firma.svg`). Lo que prueba es integridad y orden; no que la foto sea real, que el firmante sea quien dice ser ni que el trabajo estuviera bien hecho.

## 5. Cifrado y huella de manuales y fotos

* **Manual o ficha.** En el servidor, almacén cifrado en reposo por la plataforma, versión inmutable y ruta por tenant. En el dispositivo, cifrado con una clave no exportable. Su huella SHA-256 está en el registro y en un manifiesto firmado por el servidor. El dispositivo la comprueba al descargar y cada vez que abre el documento, y un trabajo periódico del servidor vuelve a calcularla.
* **Foto y capa de marcadores.** Igual, con una URL de subida de un solo uso ligada al evento y a la huella esperada. La cola local está cifrada. El servidor recalcula la huella tras subir, de forma asíncrona, y si no coincide manda el objeto a cuarentena.
* **Acta PDF.** Inmutable, con la huella en la ruta y H en el evento. No se guarda en el dispositivo; el resguardo provisional es local.
* **Cola de eventos.** Cifrada con la clave del dispositivo y encadenada con el hash previo de su cadena local.

El **manifiesto de manuales** lista documento, versión, hash, tamaño y aprobadores y lo firma una clave del servidor cuya parte pública está en la aplicación con su identificador. Sin manifiesto válido o con otra huella, el documento se bloquea y se registra `documento_verificacion_fallida`. Una versión nueva de un documento crítico exige la aprobación de dos administradores.

**Límite del dispositivo.** La clave de WebCrypto vive en el perfil del navegador y se pierde si el usuario borra los datos del sitio, con lo que se pierden los eventos y fotos aún no enviados. Se mitiga con `navigator.storage.persist()`, con la cola priorizada (eventos primero, fotos después), con un indicador permanente de pendientes y con la recomendación de sincronizar en cuanto haya red. En iPhone con la PWA sin instalar el sistema puede expulsar el almacenamiento tras un periodo de inactividad **[R]**, y el piloto lo mide (L3-D).

**Borrado criptográfico.** Cada foto puede cifrarse con una clave de datos envuelta por la del tenant; retirar la clave inutiliza el objeto y sus copias de seguridad. Es una opción **NV** frente a borrar el objeto y purgar las copias tras su ciclo.

## 6. Modelo de amenazas

Para cada abuso se indica prevención, detección, respuesta y residuo. Los controles del servidor valen más que los del dispositivo, que puede estar manipulado.

| N.º | Abuso concreto | Prevención | Detección | Respuesta y residuo |
|---|---|---|---|---|
| AM-L3-01 | **Falsear una foto**: fotografiar una pantalla, reutilizar la de otra orden, importar de la galería o generarla con IA | Cámara en directo sin galería, marca en el píxel con orden, hora de ancla y código corto, huella y firma de dispositivo al capturar, sin posición en metadatos | Huella exacta y similitud entre órdenes, foto importada marcada, hora incoherente con el paso, muestreo del supervisor | Marcar, retener el cierre, revisión humana. Una puesta en escena cuidada o una foto generada no se detectan, y una PWA no da firma de procedencia **[R]** |
| AM-L3-02 | **Reabrir una orden cerrada** para cambiar su resultado | Sin transición desde CERRADA; trigger que rechaza eventos posteriores salvo corrección anexa; seguimiento en orden nueva | Intentos rechazados en un registro de seguridad con límite de frecuencia; informe de correcciones por autor | Alerta al administrador y acta rectificada v2 que conserva la v1. Un administrador puede crear una orden de seguimiento, pero queda vinculada y visible |
| AM-L3-03 | **Saltarse la cualificación**: cuenta ajena, caché sin red, cualificación falsa registrada, administrador cómplice | Comprobación en asignación, inicio y dispositivo; caché con caducidad; registro y verificación por dos personas en tipos regulados; documento con huella; credencial personal | Al sincronizar se revalida todo inicio y se marca "cualificación inválida"; informe de altas recientes y de las no verificadas | Retener el cierre, avisar a supervisor y cliente, revisar las órdenes ejecutadas. OpskrOn no valida que el título sea auténtico y no evita compartir credenciales |
| AM-L3-04 | **Alterar un manual**: sustituirlo en el almacén, interceptarlo, cambiar la caché, servir una versión antigua peligrosa o subir uno falso | Versiones inmutables, manifiesto firmado, huella al descargar y abrir, aprobación doble en críticos, retirada con aviso | Fallo de huella en el dispositivo, trabajo periódico del servidor, versión usada anotada en cada orden | Bloquear la versión, volver a la última válida, abrir incidente. Un manual malicioso con aprobaciones válidas lo detectan las personas |
| AM-L3-05 | **Manipular el acta**: cambiar el contenido antes de firmar, editar el PDF, reutilizar una firma, suplantar al firmante o negar haberla hecho | Acta generada en el servidor desde la carga canónica, firma ligada a D, PDF inmutable con H, sello por lote | Verificador y comprobación de D contra los eventos | No generar el acta, avisar, retener la evidencia. La firma simple puede repudiarse: se refuerza con código al correo y, en Crítico, con firma cualificada |
| AM-L3-06 | **Manipular la dosificación**: subir la dosis alterando una ficha, inventar una dosis o saltarse el recálculo | Fichas versionadas editables solo por administrador, máximo duro, recálculo en servidor, excepción solo del supervisor | Diferencia cliente y servidor, historial de fichas, dosis atípicas | Retener la orden y avisar a prevención. Una ficha mal cargada de buena fe produce dosis erróneas: la valida el cliente |
| AM-L3-07 | **Acceso cruzado** entre tenants o empresas: enviar otro `tenant_id`, enumerar identificadores, compartir una URL firmada | `tenant_id` solo del claim, RLS en cada tabla y cubo, identificadores aleatorios, URL de vida corta ligadas a rol | Pruebas de dos tenants en cada migración y alertas de rechazos | Un solo acceso cruzado detiene el piloto. Una URL válida reenviada sigue funcionando durante su vida corta |
| AM-L3-08 | **Repetición y duplicados**: reenviar eventos o fabricar uno con el identificador de otro | `event_id` idempotente, firma de dispositivo, ventana de antigüedad, contador de la placa | Duplicados, huecos y retrocesos en la cadena del dispositivo | Cuarentena y revisión |
| AM-L3-09 | **Dispositivo robado o revocado** que sigue enviando | Dispositivo registrado y revocable, borrado local ordenado, caducidad de caché | Rechazo de firma, primer uso marcado | Revocar, borrar en remoto, revisar eventos previos. Los legítimos anteriores a la revocación siguen la regla de L1 |
| AM-L3-10 | **Borrar evidencia**: eliminar fotos, vaciar la cola o borrar datos del sitio | Fotos solo se retiran con evento, autor y motivo y conservan huella; sin permiso DELETE; copia local priorizada | Huella sin objeto, hueco en la secuencia del dispositivo | Registrar y conservar copias según política. Lo que no salió del dispositivo antes de borrarlo se pierde |
| AM-L3-11 | **Abusar de los conflictos**: reasignar para descartar trabajo o cerrar dos veces | Eventos siempre aceptados y marcados, propuestas pendientes, cuarentena visible | Informes de reasignaciones tardías y cierres duplicados | Revisión del supervisor. La colusión entre supervisor y dispatcher requiere auditoría humana |
| AM-L3-12 | **Escalada y abuso de soporte**: un operario edita plantillas, un empleado de OpskrOn lee fotos | Mínimo privilegio, funciones por rol, soporte con motivo en el libro y autorización del administrador para fotos y actas | Auditoría de administración e informe de accesos de soporte | Revocar y avisar al cliente. El abuso interno de OpskrOn solo se cubre del todo en G5 |
| AM-L3-13 | **Cierres sin firma sistemáticos** | Motivo obligatorio y aprobación del supervisor | Porcentaje de cierres sin firma por sede y persona | Revisión del administrador y del cliente |
| AM-L3-14 | **Inyección y fuga**: scripts o caracteres especiales en descripciones, nombres de archivo o acta; datos en la lectura en voz alta | Codificación de salida, límites de tamaño y tipo, plantilla de acta con escape, voces locales | Pruebas con entradas hostiles en cada versión y análisis estático | Corregir y revisar actas. Fijar y revisar las versiones de las dependencias |
| AM-L3-15 | **Colusión** entre operario y encargado: firmar un acta de trabajo no hecho | Ninguna criptografía lo evita | Anomalías (duraciones atípicas, fotos repetidas, actas en serie), muestreo y auditoría del cliente | **Abierto en todos los niveles**, igual que la colusión humana del modelo de presencia |

## 7. Datos personales

OpskrOn actúa como encargado y el cliente como responsable, con contrato de encargo y lista de subencargados (`06_legal_y_datos.md`). L3 aplica el mínimo de datos.

* **Identificación del trabajador y su dispositivo:** para asignar y atribuir eventos. Identificador interno en los eventos y nombre en tabla aparte. El cliente final solo lo ve si el tenant lo decide.
* **Posición:** solo en el evento y con su precisión, sin seguimiento continuo y sin posición en los metadatos de las fotos.
* **Fotos:** instrucción de no fotografiar personas ni objetos personales, zonas que las prohíben, JPEG sin metadatos y retención por categoría. Las personas que aparezcan son datos personales: el supervisor puede retirar la foto con evento y motivo, conservando la huella.
* **Firma manuscrita y datos del firmante:** solo la forma de los trazos, sin presión ni velocidad, porque la firma dinámica podría ser dato biométrico **[NV, abogado]**. Nombre y cargo; el documento de identidad es opcional.
* **Cualificaciones:** tipo, vigencia y documento con huella, sin datos de salud.
* **Voz:** solo salida, local, sin captura de audio. **Biometría:** no se usa.

Un hash asociado a un contexto puede ser seudónimo y debe tratarse así aunque no permita reconstruir la foto **[NV]**.

## 8. Auditoría

El registro de administración es de solo inserción y guarda: publicación y retirada de reglas y plantillas con su vista previa de impacto, cambios de roles, altas y verificaciones de cualificaciones, cambios de fichas de producto, publicación de manuales con sus aprobadores, altas y revocaciones de dispositivos, asignaciones masivas, exportaciones y todo acceso de soporte con su motivo. El administrador y el auditor temporal pueden consultarlo; el SuperAdmin solo en el ámbito de soporte autorizado. Un informe de anomalías de uso cubre cierres sin firma, correcciones por autor, altas de cualificación recientes, reasignaciones tardías y accesos de soporte.

## 9. Retención

La retención es del cliente como responsable. OpskrOn ofrece valores por defecto, que un abogado debe revisar y que el administrador puede acortar o ampliar dentro del marco legal. Como orientación, las acciones personales sin plazo especial prescriben a los cinco años desde que puede exigirse la obligación **[V, Código Civil, artículo 1964.2, texto de la Ley 42/2015]**; no es un mandato de conservación.

| Categoría | Propuesta por defecto **[NV]** | Tras el plazo |
|---|---|---|
| Eventos del libro y huellas | Duración del contrato más el plazo del tenant | Se conservan hash y metadatos sin datos personales |
| Actas PDF, paquetes de evidencia y trazos de firma | Cinco años desde el cierre | Borrado del objeto; quedan evento y huella |
| Fotos | Doce meses desde el cierre, o más si el contrato lo exige | Retirada con evento y motivo, huella conservada |
| Manuales y fichas | Mientras exista la versión en uso y las órdenes que la citan | Archivo de solo lectura |
| Documentos de cualificación | Mientras sean vigentes y hasta el plazo del cliente | Borrado con huella conservada |
| Auditoría y copias de seguridad | Igual que el libro; copias con ciclo corto y documentado | Purga al vencer; cadena verificada tras restaurar |

La ley exige además que, al suprimir o rectificar, el responsable bloquee los datos (reservarlos sin tratarlos ni visualizarlos) durante el plazo de prescripción de las responsabilidades y los destruya después **[V, LOPDGDD, artículo 32]**. Por eso el borrado de una persona pasa por un estado "bloqueado" con acceso restringido y no por una destrucción inmediata, algo que un abogado debe confirmar por categoría. Una retención legal del cliente suspende cualquier borrado de lo afectado. Los eventos solo contienen identificadores y huellas, de modo que anonimizar a una persona no rompe la cadena. En la baja del cliente se sigue `04_puesta_en_marcha_y_soporte.md`, sección 9.
