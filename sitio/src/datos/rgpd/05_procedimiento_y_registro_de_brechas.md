# Procedimiento y registro de brechas de seguridad

> Este modelo es orientativo y no constituye asesoramiento legal; conviene que lo revise una persona profesional antes de usarlo.

| | |
|---|---|
| Finalidad | Saber qué hacer en las primeras horas de un incidente, cumplir el plazo de 72 horas del artículo 33 del RGPD y dejar documentada cada brecha, también las que no se notifican. |
| Quién lo rellena | La persona designada por la empresa cliente para gestionar incidentes, con la dirección y, si existe, el delegado de protección de datos. |
| Cuándo se usa | Se prepara antes de empezar a usar la herramienta, se ensaya al menos una vez al año y se aplica en cuanto alguien sospeche que se han perdido, alterado o expuesto datos personales. |
| Versión | 0.1, 19 de diciembre de 2026 |
| Marcas de fuente | V: leído en la fuente oficial el 19-12-2026. R: fuente secundaria o dato que afirma otro documento. NV: sin verificar. |

## Cómo usar este modelo

Una brecha de seguridad de datos personales es toda violación de la seguridad que ocasiona la destrucción, la pérdida o la alteración accidental o ilícita de datos personales, o la comunicación o el acceso no autorizados a ellos [V, art. 4.12 RGPD]. Cuando ocurre, el responsable notifica a la autoridad de control sin dilación indebida y, de ser posible, a más tardar 72 horas después de tener constancia, salvo que sea improbable que la brecha entrañe un riesgo para los derechos y las libertades de las personas. Si no llega a las 72 horas, la notificación indica los motivos del retraso [V, art. 33.1 RGPD]. La AEPD aclara que las 72 horas incluyen fines de semana y festivos y que se cuentan desde que el responsable tiene constancia de que el incidente afectó a datos personales [V, AEPD, guía de notificación de brechas].

El encargado notifica al responsable sin dilación indebida las brechas de las que tenga conocimiento [V, art. 33.2 RGPD]. El RGPD no fija un plazo en horas, y la AEPD recomienda concretarlo en el contrato de encargo, ajustarlo al riesgo y no superar las 72 horas [V, AEPD, guía de notificación de brechas, apdo. IV.B]. Si la brecha entraña un alto riesgo, además de a la autoridad hay que comunicarla a las personas afectadas sin dilación indebida [V, art. 34.1 RGPD]. El responsable documenta cualquier brecha, incluidos los hechos, los efectos y las medidas correctivas [V, art. 33.5 RGPD].

Los campos que debes completar van entre corchetes, por ejemplo [empresa_nombre]. Sustituye cada campo por tu dato. La tabla siguiente explica qué poner en cada uno y da un ejemplo con datos de ejemplo. Después del modelo encontrarás el mismo texto ya rellenado con esos ejemplos.

## Campos

| Campo | Qué poner | Ejemplo |
|---|---|---|
| [empresa_nombre] Razón social | Responsable que aprueba el procedimiento. | Limpiezas Aurora S.L. |
| [resp_brechas] Persona responsable de incidentes | Nombre, cargo y teléfono de quien coordina la respuesta, con una suplencia. | Marta Ejemplo, recursos humanos, 600 000 000; suplencia: Pedro Muestra, dirección |
| [dpd_contacto] Delegado de protección de datos | Contacto del DPD o «No hay delegado». | No hay delegado designado |
| [canal_interno] Canal interno de aviso | Dónde y cómo avisa cualquier persona de la empresa. | privacidad@limpiezasaurora.example y el teléfono de la persona responsable, las 24 horas |
| [contacto_proveedor] Contacto de brechas del proveedor | Dirección o teléfono que el proveedor te da para brechas. | privacidad@proveedor.example |
| [plazo_aviso_horas] Plazo contractual de aviso del proveedor | Horas máximas del contrato de encargo. Debe caber dentro de las 72 horas. | 24 |
| [fecha_aprobacion] Fecha de aprobación | Día en que la dirección aprueba el procedimiento. | 2027-01-10 |
| [fecha_prueba] Fecha del último simulacro | Día del último ensayo del procedimiento. | 2027-01-20 |
| [b_id] Registro: número | Identificador secuencial de la brecha. | B-2027-001 |
| [b_conocimiento] Registro: fecha y hora de conocimiento | Instante en que el responsable tiene constancia de que el incidente afecta a datos personales. Desde aquí corren las 72 horas. | 2027-03-02 09:15 |
| [b_descripcion] Registro: descripción | Qué ocurrió, cómo, cuándo y dónde, en pocas líneas. | Una tableta del centro 4 se extravió con la sesión abierta durante unas horas. Estaba registrada y la aplicación pedía código personal para fichar. |
| [b_datos] Registro: datos afectados | Categorías de datos y registros implicados. | Nombres de la plantilla del centro y fichajes de los últimos 7 días visibles en la pantalla de inicio |
| [b_personas] Registro: personas afectadas | Categoría y número aproximado. | Unas 8 personas trabajadoras del centro 4 |
| [b_causa] Registro: causa | Origen técnico u organizativo. | Pérdida física del dispositivo |
| [b_riesgo] Registro: valoración del riesgo | Resultado de valorar tipo de brecha, sensibilidad, volumen, facilidad de identificación, gravedad, número de personas y tus circunstancias. | Bajo: datos de bajo impacto, sin categorías especiales, dispositivo revocado a la media hora, sin evidencia de acceso por terceros |
| [b_contencion] Registro: contención | Medidas aplicadas para detener la brecha. | Revocación inmediata del dispositivo con borrado de los datos de la aplicación y cierre de sesión |
| [b_notif_aepd] Registro: notificación a la AEPD | Sí o No, fecha y número de registro. Si no, el motivo. | No: se considera improbable un riesgo para los derechos de las personas, por la revocación inmediata y la escasa sensibilidad de los datos. Motivo documentado. |
| [b_comun_personas] Registro: comunicación a las personas | Sí o No, fecha y motivo. | No: no hay alto riesgo. Se informó al comité de empresa por cortesía |
| [b_cierre] Registro: cierre y mejoras | Fecha de cierre y cambios acordados. | 2027-03-04. Se acorta el cierre automático de sesión de la tableta |

## Modelo

### Parte A. Quién hace qué

| Papel | Persona | Qué hace |
|---|---|---|
| Responsable del tratamiento | [empresa_nombre] | Decide si notifica a la AEPD y si comunica a las personas, y documenta la brecha |
| Coordinación de incidentes | [resp_brechas] | Recibe los avisos, activa el procedimiento, lleva el registro |
| Delegado de protección de datos | [dpd_contacto] | Asesora en la valoración y en las notificaciones |
| Proveedor de la herramienta (encargado) | [contacto_proveedor] | Avisa al responsable en un máximo de [plazo_aviso_horas] horas desde que conoce la brecha y aporta información |

### Parte B. Cómo se avisa

Cualquier persona de la empresa que detecte o sospeche una pérdida de dispositivo, un acceso indebido, un envío equivocado o un fallo del servicio que pueda afectar a datos personales avisa de inmediato por [canal_interno]. No hace falta tener certeza ni analizar la causa. Avisar tarde es peor que avisar de un incidente que resulte inocuo.

### Parte C. Procedimiento paso a paso

| Paso | Cuándo | Qué se hace |
|---|---|---|
| 1. Detectar y avisar | Hora 0 | Quien lo detecta avisa por el canal interno. La coordinación anota la fecha y hora en que tiene constancia de que el incidente afecta a datos personales, porque desde esa hora corren las 72 horas. |
| 2. Contener | Primeras horas | Se detiene la brecha: se revoca el dispositivo perdido, se cierran las sesiones, se cambian contraseñas y se retiran accesos. En {marca}, la administración puede revocar un dispositivo con efecto inmediato y, si procede, ordenar el borrado de los datos de la aplicación en él. |
| 3. Registrar | Desde el inicio | Se abre una ficha en el registro de brechas (parte D) con los hechos conocidos. Se guarda cada decisión y su motivo. |
| 4. Evaluar el riesgo | Primeras 24 horas | Se valora el riesgo para los derechos y libertades de las personas, no para la empresa. Factores de la AEPD: tipo de brecha, naturaleza, sensibilidad y volumen de los datos, facilidad de identificar a las personas, gravedad de las consecuencias, circunstancias del responsable y número de personas afectadas. |
| 5. Decidir si se notifica a la AEPD | Antes de las 72 horas | Se notifica salvo que sea improbable que la brecha entrañe riesgo. Si se decide no notificar, se documenta el motivo. |
| 6. Notificar a la AEPD | Como máximo 72 horas desde la constancia | Se usa el formulario de la sede electrónica de la AEPD. Si falta información, se hace una notificación inicial con lo disponible y se completa por modificación después. |
| 7. Comunicar a las personas | Sin dilación indebida | Se comunica si hay alto riesgo, en lenguaje claro y sencillo, con el contenido de la parte F. No hace falta si los datos eran ininteligibles para quien accedió por medidas de protección apropiadas, u otra excepción del artículo 34.3 RGPD. |
| 8. Documentar | Siempre | Se completa la ficha con hechos, efectos y medidas, incluso si no hubo notificación. La autoridad puede pedirla. |
| 9. Cerrar y mejorar | Tras la contención | Se registra el cierre, se aplican mejoras y, si cambian los datos tratados o los riesgos, se revisa el registro de actividades y la evaluación de impacto. |

Detalles de plazos y formulario según la guía de la AEPD: la notificación puede ser completa o inicial, y tras una inicial se admite una modificación dentro de un máximo de 30 días desde la notificación inicial. La guía precisa que los plazos expresados en días se entienden como días hábiles [V, AEPD, guía de notificación de brechas, apdo. IV.B y F].

### Parte D. Registro de brechas

Anota aquí todas las brechas, también las que no notificas. La autoridad puede pedir este documento para verificar el cumplimiento del artículo 33 [V, art. 33.5 RGPD].

| Campo | Contenido |
|---|---|
| Nº de registro | [b_id] |
| Fecha y hora de conocimiento | [b_conocimiento] |
| Descripción | [b_descripcion] |
| Datos afectados | [b_datos] |
| Personas afectadas | [b_personas] |
| Causa | [b_causa] |
| Valoración del riesgo | [b_riesgo] |
| Contención | [b_contencion] |
| Notificación a la AEPD | [b_notif_aepd] |
| Comunicación a las personas | [b_comun_personas] |
| Cierre y mejoras | [b_cierre] |

### Parte E. Contenido mínimo de la notificación a la AEPD

La notificación incluye, como mínimo y en la medida en que se conozca [V, art. 33.3 RGPD]:

- La naturaleza de la violación, con las categorías y el número aproximado de personas y de registros afectados.
- El nombre y los datos de contacto del delegado de protección de datos o de otro punto de contacto.
- Las posibles consecuencias.
- Las medidas adoptadas o propuestas para remediar la brecha y mitigar sus efectos.

Si no puedes facilitarlo todo a la vez, lo haces por fases y sin dilación indebida [V, art. 33.4 RGPD].

### Parte F. Texto modelo de comunicación a las personas afectadas

Asunto: Aviso sobre un incidente de seguridad que afecta a tus datos

Te escribimos para informarte de un incidente que ha afectado a datos personales tuyos en el sistema de fichaje de [empresa_nombre]. [Describe en lenguaje claro qué ocurrió, qué datos se vieron afectados y cuándo.] [Describe las posibles consecuencias para ti.] Hemos adoptado estas medidas: [medidas adoptadas o propuestas, incluidas las de mitigación]. Te recomendamos [pasos concretos si los hay, por ejemplo cambiar una contraseña]. Para cualquier duda puedes escribir a [canal_interno] o contactar con [dpd_contacto].

El contenido mínimo de esta comunicación es la naturaleza de la brecha en lenguaje claro y sencillo, el contacto, las posibles consecuencias y las medidas [V, art. 34.2 RGPD].

### Parte G. Control del procedimiento

Procedimiento aprobado por [empresa_nombre] el [fecha_aprobacion]. Último simulacro: [fecha_prueba]. Repite el simulacro al menos una vez al año y cada vez que cambie la herramienta, el proveedor o la persona responsable.

## Ejemplo rellenado

Datos de ejemplo para entender el modelo. No son una recomendación ni una conclusión para tu caso.

### Parte A. Quién hace qué

| Papel | Persona | Qué hace |
|---|---|---|
| Responsable del tratamiento | Limpiezas Aurora S.L. | Decide si notifica a la AEPD y si comunica a las personas, y documenta la brecha |
| Coordinación de incidentes | Marta Ejemplo, recursos humanos, 600 000 000; suplencia: Pedro Muestra, dirección | Recibe los avisos, activa el procedimiento, lleva el registro |
| Delegado de protección de datos | No hay delegado designado | Asesora en la valoración y en las notificaciones |
| Proveedor de la herramienta (encargado) | privacidad@proveedor.example | Avisa al responsable en un máximo de 24 horas desde que conoce la brecha y aporta información |

### Parte B. Cómo se avisa

Cualquier persona de la empresa que detecte o sospeche una pérdida de dispositivo, un acceso indebido, un envío equivocado o un fallo del servicio que pueda afectar a datos personales avisa de inmediato por privacidad@limpiezasaurora.example y el teléfono de la persona responsable, las 24 horas. No hace falta tener certeza ni analizar la causa. Avisar tarde es peor que avisar de un incidente que resulte inocuo.

### Parte C. Procedimiento paso a paso

| Paso | Cuándo | Qué se hace |
|---|---|---|
| 1. Detectar y avisar | Hora 0 | Quien lo detecta avisa por el canal interno. La coordinación anota la fecha y hora en que tiene constancia de que el incidente afecta a datos personales, porque desde esa hora corren las 72 horas. |
| 2. Contener | Primeras horas | Se detiene la brecha: se revoca el dispositivo perdido, se cierran las sesiones, se cambian contraseñas y se retiran accesos. En {marca}, la administración puede revocar un dispositivo con efecto inmediato y, si procede, ordenar el borrado de los datos de la aplicación en él. |
| 3. Registrar | Desde el inicio | Se abre una ficha en el registro de brechas (parte D) con los hechos conocidos. Se guarda cada decisión y su motivo. |
| 4. Evaluar el riesgo | Primeras 24 horas | Se valora el riesgo para los derechos y libertades de las personas, no para la empresa. Factores de la AEPD: tipo de brecha, naturaleza, sensibilidad y volumen de los datos, facilidad de identificar a las personas, gravedad de las consecuencias, circunstancias del responsable y número de personas afectadas. |
| 5. Decidir si se notifica a la AEPD | Antes de las 72 horas | Se notifica salvo que sea improbable que la brecha entrañe riesgo. Si se decide no notificar, se documenta el motivo. |
| 6. Notificar a la AEPD | Como máximo 72 horas desde la constancia | Se usa el formulario de la sede electrónica de la AEPD. Si falta información, se hace una notificación inicial con lo disponible y se completa por modificación después. |
| 7. Comunicar a las personas | Sin dilación indebida | Se comunica si hay alto riesgo, en lenguaje claro y sencillo, con el contenido de la parte F. No hace falta si los datos eran ininteligibles para quien accedió por medidas de protección apropiadas, u otra excepción del artículo 34.3 RGPD. |
| 8. Documentar | Siempre | Se completa la ficha con hechos, efectos y medidas, incluso si no hubo notificación. La autoridad puede pedirla. |
| 9. Cerrar y mejorar | Tras la contención | Se registra el cierre, se aplican mejoras y, si cambian los datos tratados o los riesgos, se revisa el registro de actividades y la evaluación de impacto. |

Detalles de plazos y formulario según la guía de la AEPD: la notificación puede ser completa o inicial, y tras una inicial se admite una modificación dentro de un máximo de 30 días desde la notificación inicial. La guía precisa que los plazos expresados en días se entienden como días hábiles [V, AEPD, guía de notificación de brechas, apdo. IV.B y F].

### Parte D. Registro de brechas

Anota aquí todas las brechas, también las que no notificas. La autoridad puede pedir este documento para verificar el cumplimiento del artículo 33 [V, art. 33.5 RGPD].

| Campo | Contenido |
|---|---|
| Nº de registro | B-2027-001 |
| Fecha y hora de conocimiento | 2027-03-02 09:15 |
| Descripción | Una tableta del centro 4 se extravió con la sesión abierta durante unas horas. Estaba registrada y la aplicación pedía código personal para fichar. |
| Datos afectados | Nombres de la plantilla del centro y fichajes de los últimos 7 días visibles en la pantalla de inicio |
| Personas afectadas | Unas 8 personas trabajadoras del centro 4 |
| Causa | Pérdida física del dispositivo |
| Valoración del riesgo | Bajo: datos de bajo impacto, sin categorías especiales, dispositivo revocado a la media hora, sin evidencia de acceso por terceros |
| Contención | Revocación inmediata del dispositivo con borrado de los datos de la aplicación y cierre de sesión |
| Notificación a la AEPD | No: se considera improbable un riesgo para los derechos de las personas, por la revocación inmediata y la escasa sensibilidad de los datos. Motivo documentado. |
| Comunicación a las personas | No: no hay alto riesgo. Se informó al comité de empresa por cortesía |
| Cierre y mejoras | 2027-03-04. Se acorta el cierre automático de sesión de la tableta |

### Parte E. Contenido mínimo de la notificación a la AEPD

La notificación incluye, como mínimo y en la medida en que se conozca [V, art. 33.3 RGPD]:

- La naturaleza de la violación, con las categorías y el número aproximado de personas y de registros afectados.
- El nombre y los datos de contacto del delegado de protección de datos o de otro punto de contacto.
- Las posibles consecuencias.
- Las medidas adoptadas o propuestas para remediar la brecha y mitigar sus efectos.

Si no puedes facilitarlo todo a la vez, lo haces por fases y sin dilación indebida [V, art. 33.4 RGPD].

### Parte F. Texto modelo de comunicación a las personas afectadas

Asunto: Aviso sobre un incidente de seguridad que afecta a tus datos

Te escribimos para informarte de un incidente que ha afectado a datos personales tuyos en el sistema de fichaje de Limpiezas Aurora S.L.. [Describe en lenguaje claro qué ocurrió, qué datos se vieron afectados y cuándo.] [Describe las posibles consecuencias para ti.] Hemos adoptado estas medidas: [medidas adoptadas o propuestas, incluidas las de mitigación]. Te recomendamos [pasos concretos si los hay, por ejemplo cambiar una contraseña]. Para cualquier duda puedes escribir a privacidad@limpiezasaurora.example y el teléfono de la persona responsable, las 24 horas o contactar con No hay delegado designado.

El contenido mínimo de esta comunicación es la naturaleza de la brecha en lenguaje claro y sencillo, el contacto, las posibles consecuencias y las medidas [V, art. 34.2 RGPD].

### Parte G. Control del procedimiento

Procedimiento aprobado por Limpiezas Aurora S.L. el 2027-01-10. Último simulacro: 2027-01-20. Repite el simulacro al menos una vez al año y cada vez que cambie la herramienta, el proveedor o la persona responsable.

## Qué hace {marca} por ti

> **Qué hace {marca} por ti**
>
> - Avisa al responsable en el plazo que fije el contrato de encargo, sin dilación indebida, y aporta la información para notificar [V, art. 33.2 RGPD].
> - Permite a la administración revocar un dispositivo con efecto inmediato y ordenar el borrado de los datos de la aplicación en cuanto se reconecte. En un móvil personal solo se borran los datos de la aplicación [V, CLAUDE.md, apartado 5, y migración 20261201].
> - Anota los cambios de dispositivo y las acciones de administración en un registro de solo inserción, lo que ayuda a reconstruir los hechos [V, migraciones 20261127 y 20261228].
> - Guarda los datos identificativos cifrados y el libro con huellas, lo que facilita demostrar que los datos no se alteraron y puede apoyar la excepción del artículo 34.3 sobre medidas de protección [V, migraciones].

## Qué sigue siendo tuyo

> **Qué sigue siendo tuyo.** {marca} es proveedor de herramientas de trazabilidad: la responsabilidad laboral y de protección de datos de cada empresa es de esa empresa.
>
> - Evaluar el riesgo y decidir si se notifica a la AEPD y si se comunica a las personas. Ni el proveedor ni la herramienta lo deciden por ti [V, art. 33.1 y 34.1 RGPD].
> - Cumplir el plazo de 72 horas desde que tengas constancia, fines de semana incluidos.
> - Mantener el registro de brechas, incluidas las no notificadas.
> - Designar una persona responsable con suplencia y ensayar el procedimiento.
> - Valorar otras obligaciones de aviso que puedan afectarte por tu sector, que este modelo no cubre [NV].

## Fuentes y marcas

| Fuente | Qué se leyó | Marca |
|---|---|---|
| Reglamento (UE) 2016/679 (RGPD) | Texto oficial del DOUE L 119, de 4.5.2016, alojado en boe.es (DOUE-L-2016-80807). Leídos, total o parcialmente: arts. 4.12, 5.1, 6.1, 9.1, 12 a 18, 20 a 22, 25, 28, 30, 32 a 35, 37, 44 y 46. No se comprobó la versión consolidada de EUR-Lex ni modificaciones posteriores. | V |
| AEPD, «Guía para la notificación de brechas de datos personales» (versión de junio de 2021) | Leída en aepd.es el 19-12-2026. Puede existir una versión posterior que no se ha comprobado. | V |
| Repositorio de {marca}: migraciones SQL de supabase/migrations, CLAUDE.md y documentos de docs/ | Lo que dicen los textos sobre el funcionamiento del producto se leyó en esas migraciones y documentos el 19-12-2026. Describe el diseño y el código, no un despliegue probado. Confírmalo con {marca} para la versión que contrates. | V |

## Dudas para tu abogado

Puntos que este modelo no resuelve y que conviene consultar con una persona profesional del derecho.

- Qué plazo contractual de aviso del proveedor es compatible con las 72 horas del responsable y cómo se unifica con otras notificaciones a las que el proveedor esté sujeto, por ejemplo la del Reglamento de Ciberresiliencia (UE) 2024/2847, art. 14 [NV, no leído].
- Cuándo una pérdida de un dispositivo revocado de inmediato supone riesgo improbable y qué evidencia técnica la respalda.
- Si la guía de notificación de brechas de la AEPD de junio de 2021 tiene una versión posterior que cambie los plazos o el formulario [NV].
