# L1 Presencia y jornada: puesta en marcha y soporte

Versión 0.2, 24 de noviembre de 2026. Es un proceso propuesto (**NV**) escrito sin clientes ni equipo todavía. Los tiempos son objetivos que OpskrOn podría cumplir con el equipo real, no garantías. Donde se remite al paquete del modelo C, se cita su sección. Los paquetes de los modelos A, B, D, E, F, G y H están pendientes.

## 1. Alta del cliente de principio a fin

Responsables: **Producto y cliente (PC)**, quien lleva venta, contrato y seguimiento. **Instalación y soporte (IS)**, quien instala y atiende. **Técnico (TEC)**, responsable de la plataforma. **Asesor externo (ASE)**, fiscal, laboral y de protección de datos.

| Fase | Paso | Responsable | Entregable | Tiempo objetivo (NV) |
|---|---|---|---|---|
| 0 Cualificación | Entender sedes, trabajadores, móviles, convenio, método actual de registro. Rellenar las 17 preguntas del marco de dimensiones | PC | Clasificación simple, compleja o combinada y paquete recomendado | 1 reunión |
| 0 | Presupuesto con paquete, sedes y trabajadores previstos | PC | Oferta | 3 días |
| 1 Contrato | Términos de Servicio con la aclaración de que OpskrOn es herramienta de trazabilidad y la responsabilidad laboral es del cliente, contrato de encargo con anexos de seguridad y subencargados, política de uso aceptable | PC y ASE | Contratos firmados, aceptación de ToS registrada por tenant | Según el cliente |
| 1 | Kit de cumplimiento del cliente: plantilla de evaluación de impacto, registro de tratamientos, texto informativo versionado, guion de consulta a la representación | PC y ASE | Kit entregado | 5 días |
| 2 Alta del tenant | Crear tenant, activar L1 y flags, elegir plantilla, designar a los administradores del cliente con autenticación fuerte | TEC | Tenant en producción vacío | 1 día |
| 2 | Cargar sedes, zonas y geocercas, y trabajadores por CSV. Importar horarios si hay | Administrador del cliente con IS | Datos cargados y validados | 1 a 3 días |
| 2 | Publicar texto informativo y confirmar que se ha consultado a la representación | Cliente | Versión de texto activa | Antes del primer fichaje |
| 3 Hardware | Pedido de etiquetas, soportes y accesorios. Provisión por lotes y asociación de cada UID a su sede y zona | IS | Lotes provisionados con registro | 6 a 10 días laborables de suministro (R, tienda) más provisión |
| 3 | Visita previa de cada sede y plano de ubicación (guía del modelo C, sección 1) | IS | Plano por sede | Según calendario |
| 3 | Instalación de placas (modelo C, secciones 2 a 4), prueba de aceptación (sección 6) y entrega con acta (sección 7) | IS | Acta de entrega por sede | 45 a 60 minutos por sede pequeña (modelo C, sección 10, NV) |
| 4 Dispositivos | Alta de cada dispositivo con código de un solo uso, aprobación y verificación del grado real por móvil | Trabajador con apoyo del supervisor | Dispositivo activo | 10 minutos por trabajador |
| 4 | Plan de alternativa para quien no use móvil propio: móvil de empresa compartido, terminal D o fichaje asistido | Cliente con PC | Alternativa por sede | Antes del lanzamiento |
| 5 Formación | Sesiones por rol (sección 3) | IS | Registro de asistencia | 1 semana |
| 6 Puesta en marcha | Primera semana supervisada, con revisión diaria de alertas | IS y supervisor | Informe de la primera semana | 1 semana |
| 7 Revisión a los 30 días | Medir adopción, entradas sin salida, calidad de eventos, grado alcanzado, solicitudes de corrección. Ajustar política | PC | Informe y plan de ajustes | A los 30 días |
| 8 Renovación | Revisión a los 90 días y al fin de la permanencia | PC | Decisión | |

El indicador que más importa es el **tiempo hasta activar**: de la firma al primer fichaje válido de la última sede. Se mide en cada cliente.

## 2. Configuración inicial del tenant

1. **Plantilla.** Elegir Presencia estándar, reforzada o crítica según el paquete y las zonas. No se parte de una política en blanco.
2. **Grado mínimo por zona.** Zonas de riesgo bajo en G2 o G3 y zonas con evidencia contractual en G4.
3. **Método alternativo por sede.** Obligatorio si hay móvil personal.
4. **Reglas de cierre automático y tolerancia.** Ajustar al horario real de cada sede.
5. **Retención.** Aceptar el suelo de cuatro años para el registro y fijar plazos para posición e IP.
6. **Roles y ámbitos.** Un supervisor por zona, el administrador del tenant con doble factor, el acceso de lectura para auditor y representación solo bajo petición.
7. **Textos informativos.** Publicar la primera versión antes de activar el fichaje.
8. **Alertas.** Destinatarios y horarios de las alertas por entrada sin salida y por dispositivo nuevo.
9. **Prueba con una sede piloto.** Un día de fichajes de prueba con un grupo reducido antes del lanzamiento general.

## 3. Instalación del hardware asociado

| Modelo | Qué se instala | Referencia |
|---|---|---|
| C placa NFC y móvil | Placas de entrada y salida y una de repuesto por sede, con soporte, cubierta y precinto numerado | Paquete del modelo C: visita previa y plano (sección 1), ubicación (2), superficies y fijaciones (3), antimanipulación (4), provisión por lotes (5), prueba de aceptación (6), entrega (7), sustitución y mantenimiento (8), herramientas (9), tiempos (10), seguridad laboral durante la instalación (12) |
| A QR fijo | QR impreso con token revocable en un punto no visible desde fuera | Paquete del modelo A (pendiente) |
| B QR rotativo | Tablet con alimentación continua y reloj fiable, en un punto vigilado | Paquete del modelo B (pendiente) |
| D terminal con tarjeta | Terminal en Modo Kiosco con soporte antimanipulación, alimentación y conectividad, y tarjetas personales | Paquete del modelo D (pendiente). Sin investigación de hardware todavía |
| G puente de cuadrilla | Móvil del supervisor con la aplicación y la credencial de cada trabajador | Paquete del modelo G (pendiente) |
| H PDA | PDA rugerizada con aplicación de kiosco y firma táctil | Paquete del modelo H (pendiente) |
| E y F | Ancla local y señales externas, en el grado Crítico | Paquetes E y F (pendientes) |

**Decisiones que protege la instalación.** El dominio de las etiquetas debe estar reservado antes de grabar la primera URL, con titularidad clara, registro de varios años y segundo administrador. La política de claves (clave maestra por tenant en un sistema de gestión de claves con copia, claves diversificadas por UID, época visible y revocación en servidor antes que rotación en campo) debe estar escrita antes del primer lote. Las placas de repuesto en poder del cliente tienen estado "en reserva": el servidor las rechaza hasta que se activan. La instalación en el centro del cliente obliga a OpskrOn a coordinar actividades con el titular del centro (RD 171/2004, arts. 4 y 9, **V**, auditoría C). La red de instalación empieza con instalación propia o un subcontratista con contrato, no con una red abierta de autónomos.

## 4. Formación

| Rol | Duración (NV) | Contenido | Material |
|---|---|---|---|
| Operario | 10 minutos en la propia sede | Cómo tocar la placa, qué significa cada resultado, qué hacer sin red y sin NFC, cómo ver su registro y pedir una corrección, qué datos se tratan y quién los ve | Tarjeta de bolsillo, cartel junto a la placa, vídeo corto |
| Supervisor | 45 minutos | Quién está dentro, alertas, cola de revisión, correcciones y sus límites, fichaje asistido, qué hacer si una placa falla | Guía de una página y sesión práctica |
| Dispatcher | 30 minutos | Cobertura y avisos | Guía |
| Administrador | 90 minutos | Asistente de arranque, política y vista previa, dispositivos y revocación, exportaciones, auditor temporal, auditoría, retención | Guía y sesión práctica |
| Representación | A petición | Qué ven y cómo consultar el registro | Documento breve |

Los avisos se redactan en lenguaje llano, y la formación incluye el mensaje de que la puntuación abre revisión, nunca sanción automática.

## 5. Soporte por niveles y tiempos propuestos

El soporte se presta solo a administradores designados por el cliente, no a los trabajadores (decisión abierta nº 5). Con un cliente de miles de trabajadores, atenderlos desde OpskrOn arruinaría la viabilidad del soporte, y los trabajadores se atienden por su supervisor y administrador.

| Nivel | Quién | Qué cubre | Canal |
|---|---|---|---|
| N0 Autoservicio | El propio cliente | Base de conocimiento, guías, estado de la plataforma, diagnóstico de dispositivo en pantalla | Web |
| N1 Soporte inicial | OpskrOn | Altas, revocaciones, dudas de configuración, incidencias típicas | Formulario y correo |
| N2 Soporte técnico | OpskrOn | Sincronización, placas, firma y verificación, exportaciones | Cola interna |
| N3 Ingeniería | OpskrOn | Defectos del producto, brechas, libro | Cola interna |
| Instalación y reposición | OpskrOn o instalador con contrato | Visitas, sustitución de placas, retirada | Según contrato |

| Severidad | Ejemplo | Primera respuesta (NV) | Cobertura |
|---|---|---|---|
| S1 | Sin sincronización de todo un tenant, sospecha de brecha, orden de revocación o Kill Switch | 2 horas, y revocación en menos de 60 segundos con red | Horario ampliado de 06:00 a 22:00 los días laborables más guardia solo para revocación y brechas |
| S2 | Una sede sin poder fichar | 4 horas laborables | Horario laboral |
| S3 | Fallo de un dispositivo, alerta falsa, duda de configuración | 1 día laborable | Horario laboral |
| S4 | Mejora, formación | 3 días laborables | Horario laboral |

El horario ampliado tiene en cuenta que los turnos de limpieza empiezan antes de las 6 de la mañana y terminan de noche (auditoría C, A2). Son objetivos, no garantías: ningún SLA de disponibilidad puede superar lo que sostienen los proveedores (Supabase ofrece SLA del 99,9 por ciento solo en su nivel Enterprise, R, informe C). El aviso al cliente de una brecha se alinea con los plazos del RGPD (el encargado avisa sin dilación indebida, el responsable tiene 72 horas) y con los del CRA (R). Las garantías de hardware, la reposición por vandalismo y los precios del soporte in situ están **por definir** (paquete del modelo C, parte 4).

## 6. Incidencias típicas y resolución

| Incidencia | Causa probable | Resolución |
|---|---|---|
| El móvil no lee la placa | NFC apagado, funda gruesa, móvil sin Web NFC (iPhone), Chrome desactualizado, placa sobre metal sin separador | Revisar NFC, probar sin funda, comprobar el grado en "Mi dispositivo", usar el método alternativo. Si es la placa, modelo C sección 8 |
| "Ya registrado" al fichar | Doble toque o contador repetido | Es correcto. Comprobar en "Mi registro" |
| Entrada sin salida | Olvido o móvil sin batería | Solicitud de corrección con motivo y aprobación del supervisor |
| Evento "pendiente de envío" durante horas | Sin red o la sincronización falla | Esperar a recuperar red. Si persiste, abrir la aplicación en primer plano con red. N2 |
| Evento retenido o de confianza baja | Primer uso del dispositivo, geocerca fallida, tiempo dudoso | El supervisor revisa. No es una acusación |
| Reloj dudoso | Hora del móvil manual o cambiada | Activar hora automática. El evento queda marcado |
| Dispositivo no registrado | Móvil nuevo, borrado de datos del navegador (la clave se pierde) | Nuevo alta con código y aprobación. Los eventos pendientes de la clave antigua se pierden si no se enviaron: avisar |
| Dispositivo revocado | Pérdida, baja del trabajador o sospecha | Alta de un dispositivo nuevo. Eventos previos retenidos |
| Placa sin lecturas | Placa arrancada, tapada o rota | Revisión, sustitución con revocación del UID y alerta |
| Placa en reserva leída | Repuesto activado antes de tiempo o robado | Activar la placa si corresponde, o revocarla |
| Trabajador temporal caducado | Fin del pase | El administrador renueva con autorizante |
| Sede sin cobertura | Sótano o nave | El fichaje funciona sin red. Revisar el ancla de tiempo y la antigüedad máxima |
| No puede aceptar el texto informativo | Versión nueva | Mostrar y aceptar antes de fichar |
| Exportación vacía | Periodo o filtros erróneos | Revisar sedes y fechas |
| Cadena de verificación no coincide | Restauración o manipulación | N3 e incidente de seguridad. No se corrige en silencio |

## 7. Ciclo de vida y sustitución de los equipos que usa la línea

Fuente: auditoría B, que inventaría activos y procesos, y el paquete del modelo C. La vida útil de casi todos los equipos es **sin dato** y se mide en el piloto.

| Elemento | Fallo típico | Sustitución | Revocación y fin de vida |
|---|---|---|---|
| Placa NFC (F01) | Desprendimiento, arrancado, vandalismo, agua, metal | Revocar la antigua, activar repuesto o provisionar una nueva, foto y prueba (modelo C, 8.1) | El servidor rechaza el UID revocado. Orden de revocación: al abrir la incidencia si hay sospecha de manipulación, y al activar el repuesto si es avería, con método de contingencia mientras tanto. El UID nunca se reasigna. Las etiquetas RFID de asistencia son aparatos eléctricos y electrónicos según el Ministerio (FAQ 3.6, **V**, auditoría B), y una placa de pared queda en zona gris (NV) |
| Cubierta, soporte y precinto (F03, F04) | Rayado, precinto roto | Nuevos, anotados en el registro | Residuo plástico |
| Tarjeta personal (F02) | Pérdida, rotura, baja | Emitir nueva y revocar la antigua | Se considera aparato eléctrico y electrónico (V, auditoría B) |
| Móvil de empresa (F11) | Batería, fin de actualizaciones, navegador no compatible | Registrar el nuevo y revocar el antiguo | Kill Switch. Borrado seguro. Pilas |
| Móvil personal (F12) | Cambio, pérdida, borrado de datos del sitio | El trabajador registra el nuevo con aprobación del supervisor | El Kill Switch borra datos del sitio solo con conexión |
| Terminal D (F07) y PDA H (F08) | Batería, lector NFC, evasión del Modo Kiosco, robo | Alta del nuevo con clave propia y baja del antiguo. Las tarjetas no cambian | Kill Switch. Un equipo que nunca vuelve no se borra. Baterías selladas desde 18 de febrero de 2027: pedir declaración al fabricante (V, auditoría B) |
| Tablet del QR rotativo (F06) | Reloj, batería, robo | Registrar otra y revocar | Kill Switch |
| Lector USB de provisión (F13) y ordenador de provisión (F14) | Incompatibilidad, avería, pérdida del portátil con herramienta autenticada | Equipo de reemplazo y sesión nueva | Revocar la credencial del instalador |
| SIM y datos (F15) | Caducidad o falta de bono | Nueva SIM y registro del ICCID | Baja de la línea |
| Claves maestras y de dispositivo | Fuga o pérdida | Revocar en servidor, época nueva. Rotación en campo solo en último caso | Registro en el libro |
| Dominio de la URL de las etiquetas | Pérdida o impago | No hay sustitución barata: cambiar el dominio exige reescribir cada etiqueta | Política de dominio de varios años |

Procesos que L1 necesita y que hoy no están escritos del todo: registro de activos con serie y estados y transiciones en el libro, política de claves, política de dominio, plan de contingencia de Web NFC con telemetría de versión por evento y criterio numérico para el contenedor nativo, segunda fuente del chip y de las etiquetas, recepción de lotes con comprobación del chip, y gestión de pilas.

## 8. Continuidad y copias

Las copias diarias del plan Pro de Supabase duran 7 días, no incluyen el almacenamiento y desaparecen si se borra el proyecto (R, informe B), mientras el registro de jornada debe conservarse cuatro años. Por eso L1 propone un volcado propio y cifrado a otro proveedor de la UE, copia de las cabeceras de la cadena y del almacenamiento, prueba de restauración con verificación de la cadena cada trimestre, y objetivos de tiempo y de punto de recuperación por escrito. Mientras Supabase no ofrezca SLA a su nivel, se habla de objetivos y no de garantías.

## 9. Plan de salida del cliente

La baja de un cliente no existe como proceso en los documentos actuales (auditoría B, proceso 3). Se propone:

| Paso | Qué ocurre | Responsable |
|---|---|---|
| 1 Aviso de baja | El cliente comunica la baja y elige entre exportación con custodia o entrega documentada | Cliente |
| 2 Exportación completa | Registro de jornada, paquete verificable y manifiesto firmado, con el verificador de hashes. Se entrega al cliente con acuse | PC y TEC |
| 3 Revocación | Se revocan todas las placas, credenciales y dispositivos del tenant. Kill Switch en los dispositivos que conecten | IS y TEC |
| 4 Hardware | Recogida de equipos de OpskrOn con acta, borrado certificado y destino de las placas que queden en la pared (las placas revocadas no autentican) | IS |
| 5 Custodia | El tenant queda en solo lectura hasta cumplir el plazo de cuatro años o la entrega documentada. El cliente sigue siendo el responsable | TEC |
| 6 Borrado | Borrado criptográfico de las claves de trabajador, destrucción de la posición y de las copias, y eliminación de las particiones al cumplirse el plazo | TEC |
| 7 Constancia | Certificado de borrado y de devolución | PC |

Las cláusulas de salida y portabilidad, y las que limiten las tarifas de salida, deben revisarlas un abogado a la luz del Reglamento de Datos, aplicable desde el 12 de septiembre de 2025 (**V**, auditoría D).
