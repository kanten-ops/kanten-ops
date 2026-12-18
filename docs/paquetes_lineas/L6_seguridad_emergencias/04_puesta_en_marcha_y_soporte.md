# L6: puesta en marcha y soporte

Versión 0.2, 24 de noviembre de 2026. Todo lo que sigue es un protocolo propuesto **[NV]**, escrito sin cliente ni hardware delante. Se valida en el piloto controlado de la puerta de activación.

## 1. Requisitos previos del cliente

Un cliente solo entra en el proceso de alta de L6 si cumple estos requisitos, que se comprueban uno a uno y se registran en el registro de activación del tenant.

| Id | Requisito | Quién lo aporta |
|---|---|---|
| P-01 | Evaluación de riesgos actualizada en la que figura el trabajo en solitario de las tareas concretas, y de la que se deduce que el riesgo es medio. Con riesgo alto, L6 no se ofrece como medida preventiva | Técnico de prevención del cliente |
| P-02 | Plan de emergencia y procedimiento de respuesta del cliente que describa qué hace una persona cuando recibe una alerta (art. 20 de la Ley 31/1995 **[V]**) | Prevención del cliente |
| P-03 | Al menos tres responsables de respuesta con disponibilidad en las franjas de trabajo solitario, y un turno que cubra noches y fines de semana si hay trabajo en esas franjas | Dirección del cliente |
| P-04 | Dispositivos de empresa para los trabajadores incluidos, con la versión de sistema y de navegador exigida y datos de móvil a cargo de la empresa (art. 14.5 **[V]**) | Cliente |
| P-05 | Texto informativo a los trabajadores y a su representación, evaluación de impacto de protección de datos y registro del tratamiento | DPO o asesor del cliente |
| P-06 | Mapa de cobertura de las zonas de trabajo solitario, hecho con medición real y no con el mapa del operador | Cliente con apoyo de OpskrOn |
| P-07 | Decisión sobre código de coacción y sobre si el SOS se activa | Dirección y prevención |
| P-08 | Contrato específico de L6 firmado, aceptación de los Términos y de la política de uso aceptable | Cliente y abogado de OpskrOn |
| P-09 | Confirmación de que el cliente no pretende usar L6 en espacios confinados, trabajos en caliente, atmósferas peligrosas o alturas extremas como medida preventiva | Dirección del cliente |
| P-10 | Confirmación de que el cliente conoce que OpskrOn no es central receptora de alarmas, y de su papel como responsable de la respuesta | Dirección del cliente |

## 2. Alta del cliente, paso a paso

1. **Descubrimiento.** Entrevista con prevención y dirección usando las preguntas del marco (ejes E03 conectividad y E06 riesgo laboral) para clasificar la operación como simple, compleja o combinada. Si la operación es de riesgo alto, se declina la oferta de L6 con motivos escritos.
2. **Revisión legal del encargo.** El abogado confirma que el cliente cumple P-01 a P-10 y que el contrato L6 está firmado.
3. **Medición de cobertura.** Con dos o tres móviles de referencia, de operadores distintos si es posible, se recorren las zonas y se anota la calidad de la señal. Las zonas sin cobertura se marcan y se decide el medio alternativo. Nunca se asume cobertura.
4. **Configuración.** Se crea la política del tenant partiendo de la plantilla estándar (todo apagado), se definen cadena y contactos, y se verifica cada contacto con su código de un solo uso. La cadena no se publica con menos de dos canales y dos personas.
5. **Registro de dispositivos.** Alta de cada terminal con su clave. Prueba de revocación y Kill Switch sobre un dispositivo de prueba.
6. **Canario y pruebas de aceptación del tenant.** Se ejecutan las pruebas de sitio del plan (L6-F-10, L6-O-12 y L6-D-05 como mínimo) con los dispositivos y la cobertura reales del cliente. Se firma la hoja de aceptación.
7. **Formación** (sección 3) y **simulacro inicial** (sección 4) antes de que cualquier trabajador use L6 en producción.
8. **Activación** por doble aprobación del flag con el registro de activación firmado.
9. **Operación en paralelo.** Durante el piloto, el procedimiento existente del cliente sigue vigente. L6 no lo sustituye. Se mantiene hasta que el cliente, con su técnico de prevención, decida lo contrario por escrito.

## 3. Formación

La formación es obligatoria y se registra. Tiene tres públicos.

**Trabajadores** (45 minutos de partida, **NV**). Qué hace L6 y qué no. Cómo se inicia una sesión y qué comprueba la pantalla previa. Qué significa cada estado de protección. Cómo se confirma, cómo se prorroga, cómo se termina. Cuándo y cómo se pulsa el SOS y qué se hace si el estado es «NO ENVIADO». Cómo se llama al 112 y por qué el producto no lo hace. Qué pasa sin red. Práctica con una sesión real y con un simulacro de preaviso. Mensaje central: **no se confía en L6 como único medio**.

**Responsables de respuesta** (60 minutos, **NV**). Cómo llega una alerta por cada canal. Diferencia entre acusar y asumir. Qué hacer al recibir una alerta: llamar al trabajador, decidir si llamar al 112, escalar, cerrar con resultado. Qué significa «alerta sin atender». Práctica de al menos tres alertas simuladas, una de ellas de madrugada.

**Admins** (90 minutos, **NV**). Política y versiones, cadena y verificación de contactos, salud de canales, informes de simulacro, qué ocurre cuando cambia el personal, y la responsabilidad de mantener los datos al día. Los contactos caducados son la causa más previsible de un fallo real **[NV]**.

Cada trabajador y responsable firma que ha recibido formación y que entiende los límites. La firma se guarda en el libro.

## 4. Simulacros

* **Simulacro inicial** antes de la activación: una sesión simulada de inactividad y una de SOS, por cada zona tipo, con todos los responsables.
* **Simulacro periódico**: frecuencia por fijar con el cliente, con un mínimo propuesto de uno cada trimestre y tras cualquier cambio de cadena, de proveedor o de versión mayor **[NV]**. Incluye una prueba fuera de horario.
* **Ejecución.** Un facilitador marca la hora de arranque. Los responsables reciben alertas marcadas «SIMULACRO» en el texto, que siguen el mismo camino técnico que las reales. Se miden los tiempos de acuse y de asunción, se anotan los fallos y se revisan los datos de contacto.
* **Resultados.** Informe con tiempos, fallos y correcciones. Si un simulacro falla en la entrega, la zona queda en «Protección degradada» hasta corregir y repetir.
* **Marca de simulacro.** Las alertas de simulacro llevan una etiqueta en el evento y se separan de las reales en los informes. La etiqueta no cambia el camino de envío, para que el simulacro pruebe lo mismo que una alerta real.

## 5. Soporte

L6 no cambia la regla de que OpskrOn no responde a emergencias. Su soporte es técnico y se organiza en tres niveles.

| Nivel | Qué atiende | Respuesta objetivo |
|---|---|---|
| Soporte técnico | Dudas de configuración, contactos, dispositivos, estados de protección | Horario laboral. Plazos **por definir** |
| Incidencia de entrega | Un canal falla, el canario falla, un cliente informa de una alerta no recibida | Prioridad alta durante todo el periodo en que L6 está activa en algún cliente. Plazo y cobertura de guardia **por definir** |
| Incidente grave | Fallo generalizado de entrega o caída del motor | Aviso a los clientes afectados sin dilación. Procedimiento de brecha cuando hay datos personales. Contacto 24 horas, que el plan exige antes del primer cliente **[R]** |

**Qué se comunica al cliente y cómo.** Si el guardián externo detecta que el motor no late o que un canal falla de forma sostenida, la plataforma envía un aviso técnico a los administradores del cliente por un canal distinto del que falló, con texto «Las alertas de L6 no se están entregando por el canal X: use su procedimiento alternativo». OpskrOn no se ofrece a atender las alertas. La consecuencia contractual de no hacerlo se aborda con el abogado.

**Guardia.** La existencia de una guardia de OpskrOn es un requisito de la puerta de activación (G-12) porque un fallo de entrega durante una noche sin guardia puede durar horas. Si OpskrOn no puede sostenerla, L6 no se activa.

**Incidencias de seguridad.** Una alerta no entregada que además haya tenido consecuencias para una persona se trata como incidente grave: se conservan los eventos, se congela el borrado, se informa al asegurador y se activa la revisión posterior. Esta clasificación se decide con el abogado y el asegurador, y no por el equipo de soporte.

**Revisión posterior.** Después de cada incidente real o simulacro fallido, una revisión sin culpables con cronología a partir del libro, causa, acción y fecha. Un patrón de causas repetidas lleva a pausar L6 en el tenant.

## 6. Ciclo de vida de los equipos

L6 usa los dispositivos del cliente. Los equipos de L6 se tratan como parte de la cadena de seguridad y no como un móvil cualquiera.

| Fase | Regla |
|---|---|
| Alta | Registro con clave y comprobación previa. Prueba de canario |
| Actualización | Versión mínima de aplicación y de navegador. Un cambio de sistema operativo que afecte a notificaciones o a segundo plano exige repetir la prueba L6-D del plan en el dispositivo tipo antes de generalizar |
| Sustitución | Alta del nuevo con su clave y revocación del antiguo. Revocar con sesión abierta abre alerta (FM-24). Se repite la comprobación previa |
| Pérdida o robo | Kill Switch, borrado local y revocación inmediata. Aviso al responsable si había sesión activa |
| Fin de vida | Borrado seguro antes de devolver o reciclar. El procedimiento escrito es una carencia señalada por la auditoría B y se redacta antes de activar |
| Pulsador de tercero (si algún día se revende) | Alta con su identificador, relación con un trabajador y un registro de lote y versión de firmware, por la responsabilidad de producto. Baterías con calendario de sustitución. Sin hardware en la primera ola |

Las revisiones de funcionamiento, por ejemplo una prueba de canario semanal por dispositivo, forman parte del contrato de servicio.

## 7. Plan de salida

La baja de un cliente es uno de los procesos críticos que faltaban según la auditoría de ciclo de vida. Para L6:

1. **Aviso previo.** Cuando un cliente da de baja L6 o el contrato, se le informa por escrito de que la protección termina en una fecha. No se corta de forma abrupta ni con sesiones abiertas.
2. **Cierre ordenado.** Se impide abrir sesiones nuevas desde la fecha de baja, se esperan o cierran las abiertas y se retira el flag con doble aprobación.
3. **Retirada de los avisos.** El cliente debe retirar a sus trabajadores la dependencia de L6 en su procedimiento y confirmarlo por escrito.
4. **Exportación.** Entrega al cliente de sus eventos, políticas y cadenas verificables con hash y un verificador. La Directiva de datos (Reglamento 2023/2854) impone reglas de cambio de proveedor del SaaS **[V para fechas, alcance NV según la auditoría D]**.
5. **Borrado.** De los datos personales (contactos, posiciones, teléfonos) y conservación del hash pseudonimizado. El plazo de conservación de la evidencia de eventos se acuerda en el contrato (ver `03_datos_y_seguridad.md`, sección 9).
6. **Hardware.** Devolución o borrado de los terminales de OpskrOn si los hubiera, y desregistro de los de cliente.
7. **Pausa o retirada del producto por parte de OpskrOn.** Si OpskrOn decidiera dejar de ofrecer L6, avisa con antelación contractual y entrega a cada cliente la exportación. Es un riesgo que el cliente debe conocer porque su procedimiento de seguridad no debe depender de un único proveedor.

## 8. Indicadores de operación (propuesta)

Tasa de entrega por canal y percentil de acuse (canario), fallos de canario, alertas sin atender, tiempo hasta asunción, falsas alarmas por 1.000 sesiones, contactos caducados y sesiones bloqueadas por la comprobación previa. Se miden por tenant y nunca por trabajador.
