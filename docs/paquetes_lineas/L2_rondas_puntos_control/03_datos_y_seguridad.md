# L2 Rondas y puntos de control: datos, seguridad y amenazas

Versión 0.2, 24 de noviembre de 2026. Marcas **[V]**, **[R]**, **[NV]**. Las decisiones de arquitectura que aquí se repiten (firma asimétrica por dispositivo, cadena por dispositivo y por tenant, PWA primero) son propuestas del plan y del modelo de presencia pendientes de aprobación. Este documento las usa como base y lo señala donde importa.

## 1. Principios de seguridad que aplican a L2

Seguro por defecto y mínimo privilegio. El `tenant_id` sale solo del claim firmado del JWT mediante una función auxiliar única, y ningún cliente lo envía como dato de confianza. Las tablas de eventos son de solo inserción, con UPDATE y DELETE revocados y un trigger que los rechaza, y el hash se calcula en el servidor. Los dispositivos están registrados y son revocables, y la petición de uno no registrado o revocado se rechaza. Sin red, el comportamiento está definido: el móvil guarda, no decide. Estos principios son los de CLAUDE.md secciones 4 y 5, ajustados a la firma asimétrica propuesta por el modelo de presencia. Añade L2 tres principios propios. **Las alertas las produce el servidor**, porque un dispositivo sin red no puede avisar de que no ha hecho la ronda. **Las alertas son registros de solo inserción**, para que no se pueda borrar la huella de un fallo. **Las reglas que afectan a las alertas son datos versionados con auditoría**, porque quien las cambia puede silenciar el sistema.

## 2. Modelo de datos conceptual

Vocabulario neutro. Todos los registros de negocio llevan `tenant_id`. Los nombres son conceptuales y no fijan el esquema físico.

| Entidad | Qué guarda | Relaciones y notas |
|---|---|---|
| Tenant | Empresa cliente de OpskrOn | Raíz del aislamiento |
| Sede y zona | Lugar físico y su subdivisión | Zona pertenece a sede. Huso IANA y país en la sede |
| Trabajador | Persona que recorre rondas | Alta por el administrador. Sin dato biométrico |
| Dispositivo | Móvil o PDA registrado con su clave pública | Revocable. Tipo de clave y atestación si existe |
| Etiqueta | UID, tipo (entrada, salida, punto), estado (reserva, activa, revocada, retirada), época de clave, lote, precinto | Sin claves en el esquema de negocio. Las claves viven en el sistema de claves de OpskrOn |
| Asignación de etiqueta | Historial de qué etiqueta estuvo en qué punto, con fechas y autor | Una etiqueta activa por punto. Nunca se reutiliza el UID de una retirada |
| Punto de control | Código, nombre, zona, ubicación en texto y en croquis, activo L3 opcional, nivel mínimo de garantía, sensibilidad | Versionado |
| Ruta | Lista ordenada de puntos con reglas | Versionada. Cada versión es inmutable |
| Punto de ruta | Orden, obligatoriedad, mínimo y máximo desde el anterior, permanencia, evidencia requerida, lista de comprobación | Parte de la versión de la ruta |
| Plantilla de ronda | Ruta, días, ventanas, tolerancias, asignación, destinatarios y escalado | Versionada, con vigencia futura |
| Política | Reglas en tres niveles | Versionada. Es el mismo motor de L1 |
| Ronda programada | Ocurrencia materializada por el servidor, con el identificador de la versión de reglas que rigió | Generada con antelación y regenerable sin tocar las ya ejecutadas |
| Ejecución de ronda | Estado, trabajador, dispositivo, instantes | Derivada de eventos |
| Evento | Fila del libro de solo inserción | Ver sección 3 |
| Alerta | Registro de solo inserción, con estados como eventos | Estado actual en una vista derivada |
| Aviso | Intento de notificación: destinatario, canal, instante, estado | Insertar solo. Estado de entrega y acuse |
| Evidencia | Referencia a archivo cifrado en Storage y su huella SHA-256 | La huella va en el evento. Fotos con retención propia |
| Incidencia | Tipo, descripción, evidencia, enlace a orden de L3 | Evento más estado |
| Latido del evaluador | Instante de cada ciclo y cuántas rondas evaluó | Tabla operativa, fuera del libro de negocio, con lectura del vigilante externo |

## 3. Libro de eventos de L2

### 3.1 Tipos de evento

| Tipo | Origen | Contenido relevante |
|---|---|---|
| `ronda_materializada` | Servidor | Ronda programada, versión de reglas |
| `ronda_iniciada` | Dispositivo | Trabajador, ronda, instantes del dispositivo |
| `punto_visitado` | Dispositivo | Punto, mensaje de la etiqueta (UID, contador, MAC), resultado de la validación, geocerca, nivel de garantía, calidad del tiempo |
| `punto_saltado` | Dispositivo | Punto, motivo, texto, evidencia opcional |
| `tarea_punto_completada` | Dispositivo | Respuestas de la lista, lectura numérica, huella de foto |
| `ronda_pausada`, `ronda_reanudada` | Dispositivo | Motivo, tiempo |
| `relevo_propuesto`, `relevo_aceptado` | Dispositivo | Trabajador saliente y entrante |
| `ronda_cerrada` | Dispositivo o servidor | Cierre y causa. El servidor cierra por vencimiento de ventana |
| `incidencia_declarada` | Dispositivo | Tipo, descripción, evidencia |
| `alerta_generada` | Servidor | Código A1 a A11, regla y versión que la produjo, tiempos |
| `alerta_reconocida`, `alerta_escalada`, `alerta_cerrada` | Servidor, a petición de un usuario | Autor y comentario |
| `aviso_enviado`, `aviso_entregado` | Servidor | Canal, destinatario, resultado |
| `prorroga_concedida`, `ronda_cancelada` | Supervisor | Autor, motivo, tiempo concedido |
| `correccion` | Supervisor o administrador | Referencia al evento corregido, autor, motivo |
| `salto_revisado` | Supervisor | Aceptado o rechazado, comentario |
| `regla_cambiada` | Administrador | Versión anterior y nueva, vigencia, autor, destinatarios afectados |
| `etiqueta_alta`, `etiqueta_baja`, `etiqueta_sustitucion` | Herramienta de provisión o soporte | Lote, UID, punto, foto, precinto |

### 3.2 Cadena y orden

Se aplica la propuesta del plan: una cadena firmada por dispositivo, que ordena sus propios eventos, y una cadena por tenant ordenada por el servidor, que referencia la cabeza de cada una y calcula el hash de cada fila con el hash anterior de la cadena del tenant. Los eventos generados por el servidor, como `alerta_generada`, entran en la cadena del tenant con la identidad del evaluador como emisor. La cadena no es global entre tenants, pues eso rompería el aislamiento por RLS **[R, auditoría F, contradicción C2]**. Sobre la cadena del tenant, un árbol de Merkle por lote y un sello externo periódico, según el modelo de presencia sección 4. El hash se calcula siempre en el servidor y nunca se acepta uno enviado por el cliente.

### 3.3 Verificación del punto

Para cada `punto_visitado`, el servidor ejecuta en este orden. Primero comprueba el dispositivo: registrado, no revocado, tenant coincidente, firma válida sobre el payload. Después la etiqueta: UID conocido, activa, del tenant del dispositivo, asignada al punto que declara el evento. Después el mensaje: en modo de datos cifrados descifra con la clave de metadatos y comprueba etiqueta y longitud, calcula la clave de sesión y el CMAC, trunca el MAC a los bytes de índice impar y lo compara, y interpreta el contador con el orden de bytes correcto **[V, informe G de la auditoría, filas R29, R33, R48]**. Después el contador: rechaza un contador ya aceptado para esa etiqueta, acepta uno mayor que el máximo y trata uno menor no visto según la regla C-O-15 del modelo C **[NV, regla propuesta y aún abierta]**. Por último, el tiempo: calcula la hora estimada y la calidad, y evalúa la geocerca. NXP indica que un verificador debe rechazar contadores ya vistos o recibidos fuera de orden **[V, hoja NT4H2421Gx p.34 según el informe G]**. La excepción de aceptar un contador menor no visto es una decisión deliberada de OpskrOn, con controles compensatorios, y en L2 pesa más que en L1 porque varios operarios pueden leer el mismo punto sin red. Lo que NXP deja claro es que el contador prueba que la etiqueta generó el mensaje y no la frescura. El MAC es simétrico y no una firma digital: quien tiene la clave puede producirlo **[V, informe G fila R49]**. La clave de metadatos común a un lote o tenant, necesaria en modo cifrado, exige una custodia especial **[V, informe G sección 4]**.

## 4. Aislamiento por tenant con RLS

Toda tabla de L2 activa RLS con políticas que filtran por la función única que lee el `tenant_id` del claim. Políticas por rol: el operario ve sus propias ejecuciones y las rutas asignadas, el supervisor las de sus sedes, el dispatcher las de las sedes asignadas, el administrador todas las del tenant y el superadministrador solo la consola, sin lectura de eventos de negocio. Las tablas de eventos, alertas y avisos tienen política de inserción y lectura, no de actualización ni de borrado.

**Pruebas obligatorias** para cada tabla de L2, en pgTAP con dos tenants T1 y T2 y los cinco roles, como exige el plan:

1. Un usuario de T2 lee cero filas de T1 en cada tabla, para cada uno de los cinco roles.
2. Un usuario de T2 no puede insertar una fila con el `tenant_id` de T1, ni cambiando el identificador en el cuerpo de la petición, ni con un claim manipulado.
3. Un dispositivo de T2 no puede enviar un evento sobre una etiqueta o un punto de T1.
4. Una etiqueta de T1 leída por un dispositivo de T2 se rechaza como A9, sin escribir evento de negocio en T1 y sin revelar si la etiqueta existe.
5. UPDATE y DELETE sobre eventos, alertas y avisos fallan para todos los roles, incluido el servicio privilegiado de la aplicación, por el trigger.
6. Un operario no lee la cola de revisión ni las ejecuciones de otros operarios.
7. Una consulta de integración continua falla si alguna tabla de L2 no tiene política.
8. Una vista de informe para el cliente final no expone datos personales de empresas distintas.

Estas pruebas se reflejan en el plan L2-S (documento 05).

## 5. Dispositivos y etiquetas

**Dispositivo.** Cada móvil o PDA se registra con su clave pública y es revocable. La revocación ordena el borrado local y rechaza eventos posteriores. Los anteriores siguen la regla C-O-19 del modelo C: retenidos si la hora estaba anclada, en cuarentena si no **[NV]**. En una ronda interrumpida por revocación, los puntos visitados se conservan y el dispatcher la reasigna.

**Etiqueta.** Una etiqueta se provisiona solo con la herramienta propia de OpskrOn y su lector, con clave diversificada por UID según AN10922 como recomendación y no como requisito de NXP **[V, informe G fila R30]**. El estado de la etiqueta y su asignación a un punto son eventos. Retirar una etiqueta la revoca en el servidor antes de colocar la sustitución. Una lectura posterior de una etiqueta revocada genera A9 con la marca de posible clonado o instalación errónea, como pide el paquete del modelo C. No se activa el límite de lecturas del contador en producción, porque cualquiera puede leer la etiqueta y agotarlo, lo que sería una denegación de servicio **[V, informe G sección 4]**. En una etiqueta agotada o reprovisionada, el servidor guarda una época de clave, porque un contador que vuelve a 1 no es una repetición si hubo reprovisión **[V, informe G sección 4, inferencia que se prueba en banco]**.

## 6. Tiempo y trabajo sin red

Se aplica el modelo de tiempo del modelo de presencia sección 5 sin cambios: ancla firmada con hora y nonce, contador monótono y identificador de arranque, calidad anclada, no anclada o sospechosa, y antigüedad máxima por tenant con cuarentena. La hora de una visita offline es la del ancla más el intervalo monótono. Si el dispositivo reinicia sin red, la visita se marca no anclada y esa calidad aparece en el informe de ronda. La calidad del tiempo condiciona la evaluación: los mínimos entre puntos solo se calculan con eventos de la misma calidad y del mismo arranque, y entre eventos de calidad distinta se marca «tiempo no comparable» en lugar de dar por válida una comparación.

El evaluador no usa nunca el reloj de un dispositivo para decidir un vencimiento: usa la hora de recepción como cota superior fiable. Si llega más tarde un evento con hora anterior, las alertas ya emitidas se resuelven por evidencia tardía y no se retiran.

## 7. Modelo de amenazas de L2

Las amenazas generales del modelo de presencia sección 7 siguen vigentes: compañero que ficha por otro, préstamo del móvil, colusión con un supervisor, relé en vivo, GPS simulado y manipulación del reloj. Aquí se concretan las propias de una ronda. Un principio por encima de todos: OpskrOn no elimina la colusión humana ni el relé en vivo. Los reduce, los hace visibles y deja huella.

### 7.1 Tabla de abusos

Estado de detección esperado según el diseño, sin datos medidos **[NV]**. D significa detecta, M marca a revisión, N no detecta.

| Id | Abuso | Prevención | Detección | Respuesta | Esperado |
|---|---|---|---|---|---|
| AM-01 | Fotografiar la etiqueta de un punto | Mensaje dinámico: una foto no contiene el MAC de una lectura futura. Etiqueta en punto interior no visible desde fuera | Lectura rechazada si el contador es repetido o la etiqueta no coincide | A9 al supervisor | D |
| AM-02 | Clonar la etiqueta con otra NTAG o tarjeta programable | Claves diversificadas y secretas. El servidor valida el MAC. Un clon sin la clave no produce MAC válido | Rechazo por MAC inválido. UID duplicado con claves distintas | A9, inspección del punto, revocación y sustitución | D |
| AM-03 | Leer con otro móvil o lector el mensaje de una etiqueta y reproducirlo después | Contador monótono. Ventana de antigüedad. Un mensaje solo vale para la ronda abierta. Firma del dispositivo sobre el payload | Rechazo de repetición. Contador menor no visto con calidad de tiempo mala o muy tardío va a revisión. Incoherencia entre contador y ritmo de lecturas esperado | Revisión del supervisor. Inspección del punto | M |
| AM-04 | Modificar la PWA para enviar mensajes recogidos con la firma del propio dispositivo | Es el residual conocido del nivel G4 en PWA, porque la PWA no se autentica con la etiqueta. Mitigación: geocerca reciente, tiempos entre puntos, reglas de anomalía | Combinación de mínimos entre puntos, geocerca y contadores desordenados | Revisión. Pasar la zona a PDA con aplicación nativa y atestación (G5) | M, parcial |
| AM-05 | Hacer la ronda de una vez y fichar después, o leer todas las etiquetas en ráfaga | Mínimo entre puntos, permanencia mínima, una lectura vale para una sola ronda, ventanas por punto | A6 por mínimo. Retraso entre captura y sincronización. Todos los puntos con una distancia temporal sospechosa | Revisión, conversación con el trabajador, posible corrección con evidencia | D, M |
| AM-06 | Hacer la ronda una sola vez y presentarla como varias | Una lectura sirve a una sola ronda programada. Cada ronda exige sus lecturas | Reutilización de contador. Ronda sin lecturas propias | A2 o A4 | D |
| AM-07 | Hacer la ronda en solitario y declarar que no había red | Calidad del tiempo. Latidos del dispositivo. Eventos sin ancla | Patrón repetido de rondas «sin red» en el mismo trabajador o la misma sede. El informe muestra la calidad del tiempo | Revisión de patrón por el supervisor | M |
| AM-08 | Desactivar alertas o reducir destinatarios | Cambio de regla como evento versionado con autor, vigencia futura, vista previa de impacto, aviso a los demás administradores, límites duros de plataforma y, en el paquete Crítico, doble aprobación | Informe de cambios. Anomalía: cero alertas durante N días en una sede que las tenía. Comparación de alertas configuradas frente a efectivas | Restitución de la versión anterior como versión nueva, revisión del autor | D |
| AM-09 | Ampliar tolerancias para que nada se considere tardío | Misma prevención que AM-08, con tope de plataforma | Comparación con la plantilla estándar. Alerta de desvío de plantilla | Misma que AM-08 | D |
| AM-10 | Apagar notificaciones o dejar un destinatario inexistente | Prueba de entrega al guardar. Revisión periódica de acuses | Falta de acuse en un destinatario. Resumen de turno no recibido | Escalado a otro nivel, sustitución de destinatario | M |
| AM-11 | Cambiar la etiqueta de sitio, o pegar la de un punto en otro | Asignación de etiqueta registrada con foto y precinto. Revisión periódica con foto de verificación | Secuencias imposibles entre puntos, tiempos incompatibles con la ruta. Precinto roto en la inspección | Inspección, sustitución con revocación | M |
| AM-12 | Arrancar, tapar o destruir una etiqueta | Cubierta atornillada, ocultación del punto, precinto | A10 etiqueta sin lecturas. Incidencia declarada | Revocar, sustituir según el paquete del modelo C | D |
| AM-13 | Un supervisor acepta saltos sin revisar o aprueba prórrogas a su gusto | Motivo obligatorio. Revisión cruzada. Doble aprobación opcional | Señal de concentración de aceptaciones sobre las mismas personas o puntos | Revisión por el administrador | M |
| AM-14 | Compartir el móvil: un trabajador hace la ronda con el móvil de otro | Alta del dispositivo ligada al trabajador. Passkey como factor de persona cuando esté disponible | Un dispositivo que hace rondas de varios trabajadores en minutos. Reglas de anomalía de L1 | Revisión, reasignación | M |
| AM-15 | Relé en vivo: un cómplice presenta la lectura desde otro sitio | Sin defensa criptográfica en G4. Geocerca reciente y tiempos | Posible por geocerca y secuencia | Aceptado como riesgo declarado en G4. Reforzar con ancla local o PDA | N |
| AM-16 | Falsificar la hora para que una ronda parezca a tiempo | Hora del servidor como cota superior. Reloj monótono. Cuarentena por antigüedad máxima | Calidad de tiempo sospechosa | Revisión | M |
| AM-17 | Manipulación por un administrador del cliente de datos de ronda | Libro de solo inserción. Correcciones por adición | Verificación de la cadena. Sello externo | Evidencia de lo ocurrido. No impide la colusión | D |
| AM-18 | Acceso de soporte de OpskrOn a datos de un tenant | Acceso solo por circuito registrado en el libro. Mínimo privilegio | Revisión de los accesos de soporte | Corte de acceso y revisión | M |

### 7.2 Detalle de los tres abusos que más preocupan

**Fotografiar o clonar la etiqueta.** Quien ve una etiqueta copia todo lo visible, incluido el UID, por lo que el UID no es una credencial. La credencial es el MAC de cada lectura, que solo el chip y el servidor producen con una clave que no sale del chip ni llega al móvil. Una foto no sirve, un clon sin la clave genera mensajes rechazados y un mensaje copiado trae un contador ya aceptado **[V para el mecanismo, informe G]**. El hueco es la **lectura ajena**: SDM permite lectura libre y cualquiera puede guardar un mensaje **[V, hoja p.34]**. Uno guardado con un contador mayor que el último aceptado es válido cuando se presente, y los controles de AM-03 lo acotan: solo vale para la ronda abierta y dentro de la ventana de antigüedad, lleva la firma del dispositivo, y se marca la incoherencia con el ritmo de lecturas. En un punto muy leído, cada lectura legítima posterior invalida los mensajes guardados anteriores. Es un razonamiento de diseño que debe medirse en el piloto **[NV]**.

**Hacer la ronda de una vez y fichar después.** Tiene dos variantes. En la primera se recorren todos los puntos en pocos minutos sin inspeccionar: la barrera es el tiempo mínimo entre puntos, calibrado con la ruta real (documento 04), y la permanencia mínima en puntos con tarea. En la segunda se registra tarde o se registra una ronda no hecha: una corrección manual es un evento con autor, motivo y confianza menor, toda lectura lleva su calidad de tiempo, y se marcan las lecturas muy posteriores a su captura o con una regularidad temporal sospechosa. La plantilla P-L2-02 admite reconfirmaciones aleatorias desde G2.

**Desactivar alertas.** No deja una ronda mal hecha sino ausencia de avisos. Las reglas son datos versionados, cada cambio es un evento con vigencia futura y vista previa de impacto que avisa a los demás administradores, la plataforma impone límites duros, y existe vigilancia de la vigilancia: resumen de turno, comparación entre alertas configuradas y efectivas y alerta por silencio anómalo. En el paquete Crítico se exige doble aprobación. Un administrador legítimo con autoridad puede aun así decidir bajar el control, y el producto solo puede dejarlo registrado.

## 8. Datos personales y geolocalización

**Qué datos tiene L2.** Una ronda es un itinerario en puntos fijos: quién, cuándo y dónde, con una frecuencia mayor que la de una entrada y una salida. Aunque cada punto sea un toque voluntario, un registro denso de puntos permite reconstruir el recorrido de una persona durante su trabajo. El principio del proyecto es posición solo en el instante del evento y sin seguimiento continuo, y L2 lo respeta: no hay ubicación entre puntos. Aun así hay que tratar la ruta como dato laboral de control y no solo como evidencia de servicio.

**Minimización.** Se guarda el resultado de la geocerca en cada toque y las coordenadas solo si el tenant lo activa **[NV, propuesta]**. Las fotos son opcionales, no se hacen de personas por diseño y no se analizan. No hay ranking individual: los cuadros de mando por encima de supervisor agregan por sede y por ruta.

**Información previa y evaluación de impacto.** El texto informativo versionado, con aceptación por tenant, explica qué se registra, para qué, cuánto se conserva y a quién se muestra. El artículo 90 de la LOPDGDD exige información previa, expresa y clara cuando se usa geolocalización para el control laboral **[R, marco de dimensiones]**. Si la geocerca de un toque cuenta como geolocalización en ese sentido lo decide el abogado **[NV]**. El cliente es responsable y OpskrOn encargado, y el kit incluye una plantilla de evaluación de impacto de rondas. La puntuación de confianza y las anomalías no producen consecuencia laboral automática, para no entrar en el artículo 22 del RGPD **[NV, auditoría D]**, y su clasificación frente al Reglamento de IA, aplicable al empleo desde diciembre de 2027, la hace el abogado **[V para la fecha, NV para la clasificación]**.

## 9. Auditoría

Quedan en el libro, sin posibilidad de edición, la creación y modificación de rutas, plantillas, reglas y destinatarios, los cambios de etiquetas, las decisiones sobre saltos, prórrogas y cancelaciones, el reconocimiento y cierre de alertas, las correcciones y los accesos de soporte. Cada entrada tiene autor, instante del servidor, motivo y versión anterior cuando procede. La vista de auditor temporal permite consultar un periodo con verificador de hashes y exportar la cadena con el sello externo. Una verificación de la cadena del tenant se ejecuta periódicamente y tras restaurar una copia, y su resultado se registra como evento.

## 10. Retención **[NV]**

Los eventos de ronda que computen como jornada se alinean con los cuatro años de L1 **[R, artículo 34.9 del Estatuto de los Trabajadores según el documento 04 del modelo C]**. La evidencia de servicio para el cliente final se rige por contrato, con plazo por tenant y por tipo de dato **por definir**: más corto para fotos, coordenadas y avisos que para el evento. El borrado de datos personales se hace en la tabla borrable y deja el hash pseudonimizado, según la decisión 3 del plan.
