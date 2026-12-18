# L5, puesta en marcha, soporte y ciclo de vida

Protocolos propuestos, escritos sin hardware ni cliente delante (**NV**). Se validan con el piloto. Los datos de hardware y de instalación física de cada modelo están en sus paquetes y aquí solo se remite a ellos: el modelo C está en `docs/paquetes/modelo_c/`, y los paquetes de los modelos A, B, D, E, G y H se publicarán con el mismo formato (por definir).

## 1. Alta del cliente

### 1.1 Secuencia

1. **Cualificación.** Con las preguntas del marco de dimensiones (ejes E05 identidad, E09 rotación, E11 turnos, E13 sensibilidad de datos) se decide si el cliente es simple, complejo o combinado y qué plantilla de L5 le corresponde. Si E13 está en nivel alto (datos de salud, menores o seguridad física), se exige una evaluación de impacto del cliente antes de activar L5.
2. **Contrato.** Condiciones del servicio, contrato de encargo del tratamiento y política de uso aceptable. El texto lo redacta y revisa un abogado antes del primer cliente (plan de negocio, requisitos previos, **R** interno). Este paquete no redacta cláusulas.
3. **Aceptación de los Términos por tenant.** Un administrador del cliente con poder para obligar a su empresa acepta la versión vigente. El servidor registra quién, cuándo, desde qué sesión y qué versión, con un evento `tos_accepted`. **Sin aceptación vigente, el flag de L5 no se puede activar y no se pueden emitir pases.** Si se publica una versión nueva, la emisión de pases se bloquea hasta que se acepte, con un margen configurable de aviso.
4. **Aprovisionamiento.** El SuperAdmin crea el tenant, activa el flag de L5 y el plan comercial, y crea el primer Admin del tenant con passkey. No se crean cuentas con contraseña compartida.
5. **Configuración inicial.** Sedes y zonas, plantilla de política, versión del texto informativo, lista de motivos, canal de entrega de pases, tope de SMS (si se usa) y segundo responsable de avisos de emisión.
6. **Kit de cumplimiento del cliente.** Plantilla de evaluación de impacto, texto de cartel, texto del aviso del visitante, texto del aviso del sustituto, guion para la representación de los trabajadores y política de retención. Son plantillas, no asesoramiento.
7. **Prueba de humo en el cliente.** Se emite un pase de prueba a un miembro del cliente, se reclama, se ficha, se revoca y se comprueba que el evento posterior se rechaza.
8. **Alta de zona piloto.** Una sede antes de extender a todas.

### 1.2 Lo que el cliente debe aportar

Plano o croquis de accesos, lista de zonas restringidas, responsables por sede (anfitriones, recepción, Prevención), el nombre de quien autoriza pases y de su segundo responsable, el texto de información de riesgos que el sustituto debe recibir si usa requisitos previos, y la decisión sobre qué identificación se comprueba en recepción.

## 2. Puntos de registro y terminales

L5 no define hardware propio. Usa los puntos de registro de los modelos de captura, y la elección depende del cliente.

| Necesidad | Punto de registro | Paquete que lo detalla |
|---|---|---|
| Tablet de recepción con QR | Tablet Android o iPad en modo kiosco, modelo A o B | Paquetes de los modelos A y B (por definir) |
| Terminal fijo con tarjeta de visita o de pase | Modelo D o H, con tarjetas NTAG 424 DNA | Paquetes de los modelos D y H (por definir) |
| Sustituto con móvil y placa en sede | Modelo C | `docs/paquetes/modelo_c/` |
| Sede con red inestable | Ancla local, modelo E | Paquete del modelo E (por definir) |
| Recogida por supervisor de una cuadrilla | Modelo G | Paquete del modelo G (por definir) |
| Corroboración con control de accesos del cliente | Modelo F | Paquete del modelo F (por definir) |

**Reglas específicas de L5 para la instalación:**

* La tablet de recepción se coloca en el mostrador, orientada para que la pantalla no la vea quien espera detrás, y con el cable de alimentación asegurado. Se instala en modo kiosco, con bloqueo de salida de la aplicación y de ajustes, y se registra con su clave de dispositivo.
* No se colocan placas NFC de pase donde el público las pueda tocar sin estar dentro de la zona (regla heredada de la guía del modelo C).
* El texto del aviso se imprime en la entrada, al nivel de la vista, y lleva el QR de la segunda capa. Si el cliente usa cámaras de videovigilancia, su cartel es otro y no lo cubre esta línea.
* La tablet no muestra datos de visitantes anteriores, y el instalador lo comprueba en la prueba de aceptación.
* El instalador anota el número de serie, el identificador del dispositivo y la ubicación en el acta de entrega.

## 3. Formación

| Público | Contenido | Duración propuesta (NV) |
|---|---|---|
| Recepción y encargado | Recibir visitantes, comprobar identificación sin copiar, cerrar visitas, pase de lista, qué hacer sin red | 45 minutos y práctica |
| Anfitriones | Invitar, confirmar, cerrar | 15 minutos |
| Administradores | Emitir y revocar pases, atestaciones, segunda aprobación, cola de excepciones, derechos de visitantes, retención | 60 minutos |
| Prevención | Lista por zona, pase de lista, requisitos previos | 30 minutos |
| Sustitutos | Reclamar el pase y fichar, mediante una tarjeta o pantalla de ayuda de un minuto | Sin formación previa |

El material incluye hojas plastificadas para recepción: «Qué hago si no hay red», «Qué hago si el visitante no quiere dar sus datos», «Cómo inicio el pase de lista» y «Qué pasa si pierde el móvil un sustituto». La formación sobre prevención de riesgos laborales a los sustitutos es del cliente y L5 no la sustituye.

## 4. Soporte

Los niveles, horarios y tiempos de respuesta del soporte son decisiones del negocio todavía por definir (documento 04 del modelo C, decisión 2). Para L5 se proponen las siguientes categorías de incidencia, con la prioridad que el cliente espera:

| Incidencia | Prioridad propuesta (NV) | Primera respuesta |
|---|---|---|
| Pase que no se puede revocar | Crítica | Por definir, la más rápida |
| Sospecha de emisión no autorizada de pases | Crítica | Igual |
| Brecha o lectura indebida de datos de visitantes | Crítica, con plan de brechas | Aviso al cliente sin dilación |
| Quiosco de recepción caído | Alta | Alternativa en papel inmediata, hoja de evacuación |
| Invitaciones o pases que no llegan | Alta | Verificar canal, reenviar por otro canal |
| Retraso de sincronización | Media | |
| Dudas de uso | Baja | |

**Plan de brechas.** OpskrOn, como encargado, avisa al cliente sin dilación indebida, y el cliente valora la notificación a la autoridad de control en un máximo de 72 horas (artículo 33 del RGPD, **V**). La auditoría de operaciones señala que el plan, el canal y la guardia no existen todavía (hallazgo C3, **R** interno). L5 no puede prometer un aviso en 24 horas hasta que existan.

**Soporte con acceso a datos.** El técnico de soporte necesita autorización del cliente y deja un evento. No se le dan a ver nombres de visitantes salvo que el cliente lo autorice para ese caso.

**Qué se mide en soporte:** pases emitidos, reclamados, caducados sin uso, revocados, eventos en cuarentena, entregas fallidas, consumo de SMS, visitas sin salida, sincronización de terminales. Todo sin datos personales.

## 5. Incidencias operativas frecuentes y respuesta

| Situación | Respuesta |
|---|---|
| El sustituto perdió el móvil o lo cambió | Revocar el pase, reemitir uno nuevo con referencia cruzada, y comprobar el dispositivo antiguo |
| El enlace del pase no abre | Verificar que no caducó, reenviar por otro canal, o usar QR en persona |
| La tablet de recepción se queda sin red | Seguir con la lista local. Revisar la sincronización al volver. Papel de respaldo |
| Un visitante no quiere dar su nombre | Se informa de la finalidad, se ofrece la persona de contacto del cliente, y la decisión es del cliente. L5 no obliga |
| Un visitante pide ver o borrar sus datos | El administrador usa la pantalla de derechos y registra la verificación de identidad |
| Se reciben más SMS de los previstos | Cortar el canal, revisar la cola y el origen, ajustar el tope |
| Hay un pase de lista activo y la tablet falla | Usar la hoja impresa y reunir las marcas al volver |

## 6. Ciclo de vida de equipos y de credenciales

La auditoría del ciclo de vida señaló que los documentos cubren a fondo solo la sustitución de una placa NFC y que el móvil es el activo menos controlado (informe B, **R** interno). Para L5:

| Elemento | Riesgo | Control propuesto |
|---|---|---|
| Tablet de recepción | Robo, fin de vida de la batería, versión de sistema sin soporte | Inventario con fecha de alta, revisión anual, sustitución previa al fin de soporte, borrado remoto y revocación de su clave |
| Terminal fijo con tarjetas | Igual y desgaste de la tarjeta | Igual más control de existencias de tarjetas |
| Tarjeta de visita o de pase | Pérdida, no devuelta | Estado «no devuelta» en el libro, revocación inmediata, sustitución con identificador nuevo que nunca reutiliza el anterior |
| Móvil personal del sustituto | Pérdida o borrado de datos del sitio | Reemisión del pase. L5 no exige móvil personal: ofrece tarjeta o supervisor |
| Claves de firma de sede | Compromiso | Rotación periódica y procedimiento de revocación, definido en el motor común |
| Baterías de terminales | Reglas de baterías desde el 18 de febrero de 2027 (Reglamento 2023/1542, artículo 11, **V** informe B) | Elegir equipos con batería sustituible o justificar la excepción |

La sustitución de una placa o terminal sigue el procedimiento del modelo C, con la corrección que pide la auditoría: revocar al abrir la incidencia si hay sospecha de manipulación y al activar el repuesto si es una avería, con un método de contingencia en el intervalo (hallazgo del informe B, **R** interno). En L5 la contingencia es el papel y el supervisor con el modelo G.

## 7. Plan de salida y fin de contrato

La salida debe ser ordenada y no puede perder la evidencia del cliente. Además, el Reglamento de Datos (UE) 2023/2854 obliga a facilitar el cambio de proveedor de servicios de tratamiento de datos (capítulo VI, fechas **V** y alcance sobre OpskrOn **NV**, informe D). Pasos:

1. **Aviso y calendario.** El cliente comunica la baja. Se fija la fecha y el periodo de gracia.
2. **Revocación.** Se revocan todos los pases vivos y las credenciales de visita. Se desactivan los canales de entrega.
3. **Exportación.** El cliente recibe el registro de pases con sus autorizantes, los eventos de L5, la lista de visitas dentro de la retención y el paquete de verificación de hashes, en formato abierto.
4. **Borrado.** Tras la confirmación del cliente, se destruyen las claves de los datos personales de terceros y se borran las filas, con el evento correspondiente. El registro inmutable conserva solo referencias y compromisos sin datos personales.
5. **Dispositivos.** Se revocan las claves de los puntos de registro y se ordena el borrado local. El hardware en venta es del cliente. El hardware en alquiler se recoge según el contrato de custodia (por definir).
6. **Acta de cierre** firmada con fecha, qué se exportó, qué se borró y qué se conserva por obligación legal, a petición del cliente.

La conservación que el cliente deba mantener por su cuenta tras la baja, por ejemplo el registro de jornada, es responsabilidad suya. L5 le entrega los datos para ello.
