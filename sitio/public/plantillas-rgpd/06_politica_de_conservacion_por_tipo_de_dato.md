# Política de conservación por tipo de dato

> Este modelo es orientativo y no constituye asesoramiento legal; conviene que lo revise una persona profesional antes de usarlo.

| | |
|---|---|
| Finalidad | Fijar por escrito cuánto tiempo conservas cada tipo de dato y qué haces cuando vence el plazo, para cumplir el principio de limitación del plazo de conservación y poder informar de él a las personas. |
| Quién lo rellena | La persona que gestiona la protección de datos en la empresa cliente, con la dirección y la asesoría laboral. Quien administre la cuenta configura después los plazos en la herramienta. |
| Cuándo se usa | Antes de cargar datos reales, al activar un módulo nuevo y al menos una vez al año. |
| Versión | 0.1, 19 de diciembre de 2026 |
| Marcas de fuente | V: leído en la fuente oficial el 19-12-2026. R: fuente secundaria o dato que afirma otro documento. NV: sin verificar. |

## Cómo usar este modelo

Los datos personales se conservan de forma que se permita identificar a las personas solo durante el tiempo necesario para los fines del tratamiento [V, art. 5.1.e RGPD]. Tienes que decir el plazo, o los criterios para fijarlo, a las personas a las que informas [V, art. 13.2.a RGPD] y, cuando sea posible, anotarlo en tu registro de actividades [V, art. 30.1.f RGPD]. Solo el registro de jornada tiene un plazo fijado por ley: cuatro años, a disposición de las personas trabajadoras, de sus representantes y de la Inspección de Trabajo y Seguridad Social [V, art. 34.9 ET]. Para el resto de los datos decide tu empresa y debe poder justificarlo.

Al vencer un plazo no se borra a ciegas. Primero se bloquean los datos: se identifican y se reservan con medidas técnicas y organizativas que impiden su tratamiento, incluida su visualización, salvo para ponerlos a disposición de jueces, tribunales, Ministerio Fiscal, administraciones competentes y autoridades de protección de datos, y solo durante el plazo de prescripción de las responsabilidades. Pasado ese plazo se destruyen [V, art. 32.1 a 32.3 LOPDGDD]. Si el sistema no permite bloquear o exige un esfuerzo desproporcionado, se hace una copia segura con evidencia de su autenticidad, de la fecha del bloqueo y de la ausencia de manipulación [V, art. 32.4 LOPDGDD].

Los plazos de la tabla marcados con «propuesta» son valores de partida que la herramienta ofrece por defecto o que son habituales. No son una exigencia legal y deben validarse en tu caso. El plazo de prescripción de las responsabilidades que se usa en el bloqueo no se ha verificado y debe confirmarlo tu asesoría.

Los campos que debes completar van entre corchetes, por ejemplo [empresa_nombre]. Sustituye cada campo por tu dato. La tabla siguiente explica qué poner en cada uno y da un ejemplo con datos de ejemplo. Después del modelo encontrarás el mismo texto ya rellenado con esos ejemplos.

## Campos

| Campo | Qué poner | Ejemplo |
|---|---|---|
| [empresa_nombre] Razón social | Responsable de la política. | Limpiezas Aurora S.L. |
| [fecha_aprobacion] Fecha de aprobación | Día en que la dirección aprueba la política. | 2027-01-10 |
| [ret_jornada] Registro de jornada | Plazo de los fichajes de inicio y fin, pausas y correcciones. No lo bajes de cuatro años. | 4 años desde cada fichaje |
| [ret_geo] Resultado de la comprobación de lugar | Plazo del resultado (dentro, fuera o sin confirmar), la distancia y la precisión. Va con el fichaje; si lo separas, justifica un plazo menor. | El mismo que el registro de jornada |
| [ret_foto] Foto de evidencia | Días que conservas la foto. La herramienta admite de 7 a 365 días. En el plan Gratis el tope es de 90 días. | 30 días |
| [ret_firma] Firma manuscrita | La firma forma parte de la evidencia del fichaje. Su plazo es el del fichaje al que acompaña. | El mismo que el registro de jornada |
| [ret_ausencias] Ausencias y solicitudes | Plazo de los registros de ausencias. La herramienta propone cuatro años como mínimo. | 4 años desde el fin de la ausencia |
| [ret_justificantes] Justificantes de ausencia | Documentos adjuntos a una ausencia, por ejemplo un parte médico. Conserva lo mínimo y decídelo con tu asesoría. | Hasta el fin de la ausencia y 1 año, y después se borran |
| [ret_partes] Partes de trabajo y planificación | Plazo de las órdenes, partes y turnos. Decide el que justifique tu relación con la clienta final y con la nómina. | 4 años desde el cierre del parte |
| [ret_chat] Chat de equipo y mensajes | Si usas el chat, días por canal o mensajes directos. La herramienta admite de 1 a 3650 días por canal. | 90 días en canales y 30 días en mensajes directos |
| [ret_visitas] Visitas y control de accesos | Si usas el módulo de visitas. La herramienta no fija el plazo: lo decides tú. | 30 días desde la visita (propuesta) |
| [ret_cuenta] Cuentas de acceso | Correo y datos de acceso de cada persona. Tras la baja, un plazo breve para cerrar altas y bajas. | Mientras dure la relación y 30 días después |
| [ret_logs] Registros técnicos | Direcciones IP y registros de los proveedores. Pide el plazo al proveedor y anótalo. | Según proveedor, por confirmar |
| [ret_copias] Copias de seguridad | Plazo en que los datos borrados desaparecen de las copias. Pide el plazo al proveedor. | 90 días tras el borrado (propuesta) |
| [prescripcion] Plazo de bloqueo | Años de bloqueo antes de destruir, según el plazo de prescripción de las responsabilidades que tu asesoría confirme. | 3 años (por confirmar con la asesoría) |
| [resp_ejecucion] Persona que ejecuta | Quién controla y registra las supresiones. | Marta Ejemplo, recursos humanos |

## Modelo

### Parte A. Tabla de conservación

| Tipo de dato | Para qué | Plazo | Base o motivo del plazo | Al vencer |
|---|---|---|---|---|
| Registro de jornada: inicio, fin, pausas, correcciones | Cumplir el registro diario de jornada | [ret_jornada] | Artículo 34.9 ET [V] | Bloqueo y después destrucción |
| Resultado de la comprobación de lugar (si la usas) | Comprobar que el fichaje se hace en el centro | [ret_geo] | Forma parte de la evidencia del fichaje [R] | Igual que el fichaje |
| Posición bruta recibida al fichar | Evaluar la zona en el instante del fichaje | No se conserva: el servidor la usa y la descarta | Minimización de datos [V, migración 20261221000200] | No aplica |
| Foto de evidencia (si la activas) | Acreditar el fichaje con una imagen | [ret_foto] | Decisión del responsable, proporcionalidad [NV] | Borrado automático diario del archivo |
| Firma manuscrita al fichar (si la activas) | Acreditar el fichaje con firma | [ret_firma] | La herramienta no la purga aparte: es parte de la evidencia [V, migración 20261221000200] | Igual que el fichaje |
| Ausencias y solicitudes | Gestionar saldos y turnos | [ret_ausencias] | Política de la herramienta, valor mínimo de 4 años [V, migración 20261202000100] | Bloqueo y destrucción |
| Justificantes de ausencia | Acreditar una ausencia | [ret_justificantes] | Minimización: puede contener datos de salud [V, art. 9.1 RGPD] | Borrado del adjunto |
| Partes de trabajo y planificación | Organizar y acreditar el servicio | [ret_partes] | Decisión del responsable [NV] | Bloqueo y destrucción |
| Chat de equipo y mensajes (si lo usas) | Comunicación interna | [ret_chat] | Decisión del responsable [V, migración 20270101000100] | Borrado automático diario |
| Visitas y control de accesos (si lo usas) | Control de visitas | [ret_visitas] | Decisión del responsable [NV] | Borrado |
| Cuentas de acceso | Identificar a la persona en la herramienta | [ret_cuenta] | Duración de la relación [NV] | Baja de la cuenta |
| Registros técnicos y de seguridad | Seguridad del servicio | [ret_logs] | Plazo del proveedor [NV] | Según proveedor |
| Copias de seguridad | Recuperar tras un incidente | [ret_copias] | Plazo del proveedor [NV] | Rotación de copias |

### Parte B. Bloqueo y destrucción

1. Al terminar un plazo, quien ejecuta ([resp_ejecucion]) marca el dato como bloqueado: solo accesible para atender requerimientos de jueces, tribunales, Fiscalía, administraciones y autoridades de protección de datos [V, art. 32.2 LOPDGDD].
2. Los datos permanecen bloqueados [prescripcion], que es el plazo de prescripción de las responsabilidades que tu asesoría haya confirmado. Después se destruyen [V, art. 32.2 LOPDGDD].
3. Los datos bloqueados no se usan para ninguna otra finalidad [V, art. 32.3 LOPDGDD].
4. Si el sistema no puede bloquear o hacerlo exige un esfuerzo desproporcionado, haz una copia segura con evidencia de autenticidad, fecha del bloqueo y ausencia de manipulación [V, art. 32.4 LOPDGDD].
5. Cuando una persona pide la supresión y el dato forma parte del registro de jornada, la obligación legal de conservarlo prevalece sobre la supresión durante el plazo legal [V, art. 17.3.b RGPD], y se le explica así (documento 7).
6. Si dejas de usar la herramienta, pide la copia completa antes de la baja y comprueba que conservas el registro de jornada el plazo que exige la ley (anexo IV del contrato de encargo).

### Parte C. Control de ejecución

| Fecha | Categoría | Acción (bloqueo, borrado, copia segura) | Cuántos registros | Persona | Comprobación |
|---|---|---|---|---|---|
| (fecha) | (categoría) | (acción) | (cantidad) | [resp_ejecucion] | (cómo se verificó) |

Aprobada por [empresa_nombre] el [fecha_aprobacion]. Revisión anual.

## Ejemplo rellenado

Datos de ejemplo para entender el modelo. No son una recomendación ni una conclusión para tu caso.

### Parte A. Tabla de conservación

| Tipo de dato | Para qué | Plazo | Base o motivo del plazo | Al vencer |
|---|---|---|---|---|
| Registro de jornada: inicio, fin, pausas, correcciones | Cumplir el registro diario de jornada | 4 años desde cada fichaje | Artículo 34.9 ET [V] | Bloqueo y después destrucción |
| Resultado de la comprobación de lugar (si la usas) | Comprobar que el fichaje se hace en el centro | El mismo que el registro de jornada | Forma parte de la evidencia del fichaje [R] | Igual que el fichaje |
| Posición bruta recibida al fichar | Evaluar la zona en el instante del fichaje | No se conserva: el servidor la usa y la descarta | Minimización de datos [V, migración 20261221000200] | No aplica |
| Foto de evidencia (si la activas) | Acreditar el fichaje con una imagen | 30 días | Decisión del responsable, proporcionalidad [NV] | Borrado automático diario del archivo |
| Firma manuscrita al fichar (si la activas) | Acreditar el fichaje con firma | El mismo que el registro de jornada | La herramienta no la purga aparte: es parte de la evidencia [V, migración 20261221000200] | Igual que el fichaje |
| Ausencias y solicitudes | Gestionar saldos y turnos | 4 años desde el fin de la ausencia | Política de la herramienta, valor mínimo de 4 años [V, migración 20261202000100] | Bloqueo y destrucción |
| Justificantes de ausencia | Acreditar una ausencia | Hasta el fin de la ausencia y 1 año, y después se borran | Minimización: puede contener datos de salud [V, art. 9.1 RGPD] | Borrado del adjunto |
| Partes de trabajo y planificación | Organizar y acreditar el servicio | 4 años desde el cierre del parte | Decisión del responsable [NV] | Bloqueo y destrucción |
| Chat de equipo y mensajes (si lo usas) | Comunicación interna | 90 días en canales y 30 días en mensajes directos | Decisión del responsable [V, migración 20270101000100] | Borrado automático diario |
| Visitas y control de accesos (si lo usas) | Control de visitas | 30 días desde la visita (propuesta) | Decisión del responsable [NV] | Borrado |
| Cuentas de acceso | Identificar a la persona en la herramienta | Mientras dure la relación y 30 días después | Duración de la relación [NV] | Baja de la cuenta |
| Registros técnicos y de seguridad | Seguridad del servicio | Según proveedor, por confirmar | Plazo del proveedor [NV] | Según proveedor |
| Copias de seguridad | Recuperar tras un incidente | 90 días tras el borrado (propuesta) | Plazo del proveedor [NV] | Rotación de copias |

### Parte B. Bloqueo y destrucción

1. Al terminar un plazo, quien ejecuta (Marta Ejemplo, recursos humanos) marca el dato como bloqueado: solo accesible para atender requerimientos de jueces, tribunales, Fiscalía, administraciones y autoridades de protección de datos [V, art. 32.2 LOPDGDD].
2. Los datos permanecen bloqueados 3 años (por confirmar con la asesoría), que es el plazo de prescripción de las responsabilidades que tu asesoría haya confirmado. Después se destruyen [V, art. 32.2 LOPDGDD].
3. Los datos bloqueados no se usan para ninguna otra finalidad [V, art. 32.3 LOPDGDD].
4. Si el sistema no puede bloquear o hacerlo exige un esfuerzo desproporcionado, haz una copia segura con evidencia de autenticidad, fecha del bloqueo y ausencia de manipulación [V, art. 32.4 LOPDGDD].
5. Cuando una persona pide la supresión y el dato forma parte del registro de jornada, la obligación legal de conservarlo prevalece sobre la supresión durante el plazo legal [V, art. 17.3.b RGPD], y se le explica así (documento 7).
6. Si dejas de usar la herramienta, pide la copia completa antes de la baja y comprueba que conservas el registro de jornada el plazo que exige la ley (anexo IV del contrato de encargo).

### Parte C. Control de ejecución

| Fecha | Categoría | Acción (bloqueo, borrado, copia segura) | Cuántos registros | Persona | Comprobación |
|---|---|---|---|---|---|
| (fecha) | (categoría) | (acción) | (cantidad) | Marta Ejemplo, recursos humanos | (cómo se verificó) |

Aprobada por Limpiezas Aurora S.L. el 2027-01-10. Revisión anual.

## Qué hace OpskrOn por ti

> **Qué hace OpskrOn por ti**
>
> - Permite configurar la retención de la foto de evidencia por cliente y por centro, de 7 a 365 días. El plan Gratis aplica un tope de 90 días, y una tarea diaria borra las fotos vencidas [V, migraciones 20261221000100, 20261221000200 y 20270105].
> - Guarda el resultado de la comprobación de lugar (dentro, fuera o sin confirmar), la distancia y la precisión, pero no la posición bruta [V, migración 20261221000200].
> - Mantiene una política de ausencias con un mínimo de cuatro años y una retención configurable del chat de equipo por canal [V, migraciones 20261202000100 y 20270101000100].
> - El libro de eventos admite retirar eventos antiguos de un cliente con un punto de control verificable, sin romper la verificación del resto [V, migración 20261127000100 e informe de la subetapa 1.2].
> - Guarda tus datos identificativos cifrados con una clave por persona, de modo que destruir la clave de una persona deja los eventos sin enlace con ella [V, migración 20261127000100].

## Qué sigue siendo tuyo

> **Qué sigue siendo tuyo.** OpskrOn es proveedor de herramientas de trazabilidad: la responsabilidad laboral y de protección de datos de cada empresa es de esa empresa.
>
> - Decidir cada plazo y justificarlo. Solo el del registro de jornada viene de la ley [V, art. 34.9 ET].
> - Configurar los plazos en la herramienta y comprobar que se aplican.
> - Confirmar con tu asesoría el plazo de prescripción de las responsabilidades que usas para el bloqueo.
> - Atender las solicitudes de supresión de las personas dentro del marco de esta política.
> - Pedir al proveedor el plazo de los registros técnicos y de las copias de seguridad y anotarlo.
> - Antes de dejar la herramienta, exportar y conservar el registro de jornada.

## Fuentes y marcas

| Fuente | Qué se leyó | Marca |
|---|---|---|
| Reglamento (UE) 2016/679 (RGPD) | Texto oficial del DOUE L 119, de 4.5.2016, alojado en boe.es (DOUE-L-2016-80807). Leídos, total o parcialmente: arts. 4.12, 5.1, 6.1, 9.1, 12 a 18, 20 a 22, 25, 28, 30, 32 a 35, 37, 44 y 46. No se comprobó la versión consolidada de EUR-Lex ni modificaciones posteriores. | V |
| Ley Orgánica 3/2018 (LOPDGDD), BOE-A-2018-16673 | Texto consolidado leído en la API de datos abiertos del BOE el 19-12-2026: arts. 11, 12, 13, 28, 29, 31, 32, 33, 87, 88, 89, 90 y 91. | V |
| Estatuto de los Trabajadores, BOE-A-2015-11430 | Texto consolidado, actualizado el 18-12-2026 según los metadatos del BOE, leído el 19-12-2026: arts. 20, 20 bis, 34.9, 64.4.d y 64.5.f. | V |
| Repositorio de OpskrOn: migraciones SQL de supabase/migrations, CLAUDE.md y documentos de docs/ | Lo que dicen los textos sobre el funcionamiento del producto se leyó en esas migraciones y documentos el 19-12-2026. Describe el diseño y el código, no un despliegue probado. Confírmalo con OpskrOn para la versión que contrates. | V |

## Dudas para tu abogado

Puntos que este modelo no resuelve y que conviene consultar con una persona profesional del derecho.

- Si el identificador seudónimo del libro de solo inserción sigue siendo dato personal después de destruir la clave de la persona, y si el borrado criptográfico basta como supresión.
- Qué plazos son defendibles para la posición, la dirección IP, el dispositivo y el navegador, distintos de los cuatro años del registro, y para el registro técnico agregado.
- Cuál es el plazo de prescripción que debe usarse para el bloqueo de cada categoría.
- Si el procedimiento de retirada de eventos antiguos del libro, aún sin ejecutar en la herramienta según el informe de noviembre de 2026, cumple el bloqueo del artículo 32 de la LOPDGDD.
