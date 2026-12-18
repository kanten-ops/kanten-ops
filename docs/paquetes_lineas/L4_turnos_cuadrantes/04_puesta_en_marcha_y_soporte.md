# L4, Turnos y cuadrantes: puesta en marcha y soporte

Versión 0.2, borrador del 24 de noviembre de 2026. Todos los plazos, tiempos y cifras son propuesta NV. OpskrOn no tiene clientes todavía, de modo que este recorrido se validará con el piloto. Para L4 no hay instalación de hardware propia: usa las placas, terminales y dispositivos de L1. Cuando una tarea dependa de ellos se remite a la guía de L1.

## 1. Requisitos previos antes del primer cliente de pago

Son los del plan, sección 7, aplicados a L4. Sin ellos no se activa el módulo para un cliente real.

1. Términos de Servicio y contrato de encargo de tratamiento revisados por un abogado, con el texto de que los avisos son orientativos y que la responsabilidad laboral es del cliente.
2. Kit del cliente con plantilla de evaluación de impacto, texto informativo versionado para trabajadores y guion de consulta a la representación (art. 64.5 f ET, ver `06_legal_y_datos.md`).
3. Conjunto de reglas estándar v1 revisado por un abogado laboral, con las dos interpretaciones abiertas (descanso semanal acumulable y promedio nocturno) resueltas o marcadas como parámetro sin valor por defecto.
4. Política de retención por tenant y plan de salida aprobados.
5. Pruebas de dos tenants, de cadena y de conflictos superadas (criterios en `05_plan_pruebas.md`).

## 2. Alta del cliente, paso a paso

| Paso | Qué ocurre | Responsable | Entregable |
|---|---|---|---|
| 1. Cualificación | Cuestionario de los 17 ejes del marco de dimensiones, con atención a turnos (E11), regulación (E07), subcontratación (E10) y madurez digital (E15). Clasificación simple, compleja o combinada | Comercial de OpskrOn con el cliente | Ficha de cliente |
| 2. Contrato y condiciones | Contrato marco, encargo de tratamiento, aceptación de Términos de Servicio registrada por tenant | OpskrOn y cliente | Aceptación registrada |
| 3. Alta del tenant y activación de L4 | Creación del tenant, flag de L4, rol del primer administrador | SuperAdmin de OpskrOn | Tenant activo, evento de activación en el libro |
| 4. Estructura | Alta de empresas, sedes con huso horario, zonas y trabajadores. Alta masiva por plantilla | Administrador del cliente con ayuda de OpskrOn | Estructura cargada |
| 5. Roles y alcance | Supervisores y dispatchers por sede, delegaciones, segundo administrador para la aprobación a cuatro ojos | Administrador | Matriz de roles firmada |
| 6. Elección de plantilla | Se adopta la versión estándar o se parte de ella. Cada ajuste lleva su fuente declarada. Vista previa de impacto | Administrador y, si procede, su asesor laboral | Conjunto de reglas del tenant aprobado |
| 7. Tipos de turno | Catálogo propio sobre el estándar, con comprobación visual de nocturnos y partidos | Supervisor y administrador | Catálogo aprobado |
| 8. Importación de cuadrantes existentes | Ver sección 3 | Supervisor | Cuadrante en borrador |
| 9. Información a trabajadores | Texto informativo entregado, consulta a la representación realizada por el cliente | Cliente | Acta del cliente |
| 10. Formación | Ver sección 4 | OpskrOn | Registro de asistencia |
| 11. Ejecución en paralelo | Dos a cuatro semanas con el sistema anterior y L4, sin publicar al trabajador al principio (NV) | Cliente y OpskrOn | Informe de diferencias |
| 12. Arranque | Primera publicación real. Revisión a los 7 y 30 días | Cliente y OpskrOn | Acta de arranque |

## 3. Importación de cuadrantes existentes

Formatos admitidos: hoja de cálculo y CSV con una fila por celda o una rejilla. Se ofrece una plantilla descargable.

| Columna | Contenido | Validación |
|---|---|---|
| Identificador interno del trabajador | El del cliente, correspondencia con el perfil | Debe existir en el tenant y en la sede del importador |
| Fecha | Día de inicio | Formato único, huso de la sede |
| Código de turno | Tipo de turno del catálogo | Debe existir en la versión vigente. Los códigos desconocidos se listan |
| Sede | Identificador | Dentro del alcance del importador |
| Observación | Texto breve | Longitud limitada y aviso de no incluir salud |

Proceso: carga, correspondencia de columnas, **vista previa**, informe de errores, importación a **borrador**. La importación no publica ni notifica. Se guarda la huella SHA-256 del archivo y el evento de importación con autor. Las celdas importadas se marcan con origen "importación". Un archivo con errores se importa a medias solo si el administrador lo elige. Los nombres de turno nuevos del archivo se proponen como tipos de turno del tenant, que debe aprobar un administrador. Para evitar la ejecución de fórmulas, el archivo se lee como datos y nunca se evalúa. Las exportaciones prefijan las celdas que empiezan por símbolos de fórmula.

Cuadrantes pasados: se pueden importar como histórico solo lectura para el cruce con L1, marcados "importados, sin verificación de origen". No se presentan como evidencia del cuadrante original.

## 4. Formación

| Público | Duración propuesta | Contenido | Material |
|---|---|---|---|
| Administradores | 2 horas | Activación, reglas, fuente declarada, versiones, aprobación, importación, auditoría, exportación | Guía y vídeo corto |
| Supervisores y dispatchers | 2 horas | Rejilla, plantillas de rotación, avisos, conflictos, publicación, solicitudes, sustituciones y pases, cruce, trabajo sin red | Guía, ejercicios con datos de ejemplo |
| Operarios | 15 a 20 minutos | Ver turno, pedir cambio, avisos, voz, qué hacer sin red | Tarjeta plastificada con tres pasos y vídeo |

Mensaje clave de la formación: los avisos son orientativos y no certifican nada. El planificador sigue siendo responsable de cumplir ley y convenio. Se enseña a leer un aviso: regla, versión, fuente y origen del valor.

## 5. Soporte

Se usan los cuatro niveles del modelo de garantía y soporte de OpskrOn (documento 04 del paquete del modelo C), con horarios, canales y tiempos aún por definir.

| Nivel | Qué cubre en L4 |
|---|---|
| 0. Autoservicio | Guías, base de conocimiento con ejemplos de reglas, estado de la sincronización, estado del servicio |
| 1. Remoto | Dudas de uso, ajustes de configuración, ayuda con la vista previa de impacto, desbloqueo de conflictos con el cliente, revocación de dispositivos |
| 2. Escalado técnico | Fallos de sincronización, de cadena, de importación, reevaluaciones masivas |
| 3. In situ | Formación presencial y acompañamiento en el arranque, si se ofrece (por definir) |

Severidades propuestas, sin tiempos (por definir): **S1** los trabajadores no ven su turno publicado o hay filtración entre tenants o sedes. **S2** no se puede publicar o la evaluación falla para todo el tenant. **S3** un aviso erróneo, una exportación incompleta o una notificación aislada no entregada. **S4** dudas de uso y mejoras.

El soporte **nunca modifica un cuadrante ni una regla del cliente**. Orienta. Si el cliente lo pide, un administrador del cliente hace el cambio. Cualquier acceso de soporte a datos exige aprobación y queda en el libro.

## 6. Incidencias típicas y respuesta

| Incidencia | Causa habitual | Respuesta |
|---|---|---|
| Una regla de plataforma publicada con un valor erróneo | Error de OpskrOn | Nueva versión que la sustituye desde una fecha, comunicado a los tenants que la adoptaron, informe de las celdas reevaluadas. Nunca se edita la versión errónea |
| El cliente cargó un ajuste con una fuente equivocada | Error del cliente | Nueva versión del tenant. OpskrOn no corrige fuentes |
| Conflictos acumulados tras días sin red | Sedes sin cobertura | Cola de conflictos con resolución guiada. Si es sistemático, cambiar el flujo a planificar con antelación |
| Dispositivo perdido con borradores sin sincronizar | Pérdida | Kill switch. Las operaciones en cola, si llegan, se ponen en cuarentena para revisión |
| Discrepancias masivas en el cruce | Placa NFC estropeada o zona de baja garantía | Remitir a soporte de L1 antes de culpar al cuadrante |

## 7. Plan de salida y exportación

Salida voluntaria o cierre del contrato. Responde también a la obligación de que el cliente pueda cambiar de proveedor y recuperar sus datos, que el Reglamento de Datos regula para servicios en la nube (aplicable desde el 12 de septiembre de 2025, V según auditoría D, alcance concreto sobre OpskrOn NV).

1. **Exportación completa.** El administrador solicita el paquete de salida: versiones de cuadrante, versiones de reglas con fuente y huella, tipos de turno, solicitudes, sustituciones, cruces, auditoría de L4 y un manifiesto con la huella SHA-256 de cada archivo. Formato CSV y JSON con descripción de campos, con cantidades y estados y nunca importes, y con las celdas de texto libre prefijadas contra fórmulas.
2. **Verificador.** Herramienta independiente, de código publicado por OpskrOn, que recalcula cadenas y hashes. El cliente puede conservarla con su paquete.
3. **Conservación en el cliente.** Los cuatro años de conservación del registro de jornada (art. 34.9 ET, V) son del cliente. El paquete le permite conservar los cuadrantes asociados durante el mismo plazo sin depender de OpskrOn.
4. **Periodo de gracia.** Tras el cierre, los datos quedan en solo lectura durante un plazo por definir (propuesta 90 días) y después se borran con certificado. El borrado criptográfico del perfil y la retención de hashes sin datos personales siguen la sección 7 de `03_datos_y_seguridad.md`.
5. **Costes.** Una exportación estándar desde la aplicación no tiene coste. El de una exportación asistida lo fijará el contrato (por definir).
6. **Continuidad.** Si OpskrOn dejara de operar, el cliente debe tener una copia reciente. Se recomienda una exportación mensual automática opcional, por el riesgo de conservación a largo plazo señalado en la auditoría C.

## 8. Medidas del piloto específicas de L4 (NV)

Porcentaje de cuadrantes publicados dentro de la aplicación, avisos de regla por cuadrante, avisos desestimados con y sin motivo, tiempo medio de resolución de un conflicto, discrepancias del cruce por cada cien turnos, solicitudes resueltas en plazo y disposición a pagar. El criterio de éxito del plan (dos de tres pilotos con más del 80 por ciento de adopción semanal y al menos uno dispuesto a pagar, S) se aplica a la adopción semanal del cuadrante por los supervisores.
