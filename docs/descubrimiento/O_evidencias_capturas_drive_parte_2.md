# Evidencias de competidores, segunda pasada: lote de 55 imágenes de Connecteam

Fecha de lectura: 29-11-2026. Fuente: líneas 239 a 293 del apéndice B de `O_evidencias_capturas_drive.md`, es decir, 55 ids de Drive leídos uno a uno con `read_file_content`. Drive entrega el texto que extrae de cada captura y no la imagen, así que cada pantalla se describe según ese texto y puede faltar algún elemento gráfico. Marcas: V significa visto en la captura, y solo prueba que la pantalla decía eso el día de la captura. NV significa una declaración de la empresa o una función cuyo funcionamiento no se ha comprobado.

Criterios de este documento. No se copia ninguna imagen al repositorio. No se reproducen códigos de empresa, PIN de kiosco, enlaces con token, direcciones, teléfonos ni nombres de personas que aparecen en las capturas. Cuando el dato sensible es el único contenido de una pantalla, se describe la pantalla sin el valor.

## 1. Resultado del lote

De las 55 entradas, 48 tienen texto útil y 7 salen vacías. Las 48 con texto pertenecen a Connecteam: la propia app muestra la marca, y aparecen sus ajustes, sus páginas legales y su texto promocional. La mayoría de pantallas son de la cuenta de prueba del propietario, así que sus datos de uso son V de pantalla real de la prueba. Las páginas legales y el texto de marketing son V solo en cuanto a lo que dicen.

Este lote aporta 13 funciones que no figuran entre las de la primera pasada (sección 4) y 9 patrones de interfaz para las pantallas de L1 (sección 5). Las funciones más relevantes para OpskrOn son la cuenta única con varias empresas, el panel de sincronización con contadores y el registro de actividad para el administrador.

## 2. Connecteam, pantalla por pantalla

### 2.1 Informes de horas y fichaje

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4576.PNG | Inicio de la app del empleado | «Total de horas de trabajo hoy», botón «Registrar entrada», «Mis solicitudes», «Informe laboral 1», «Nada programado para hoy», y una nota que remite a la pestaña Admin para gestionar tiempo y asistencia. Mapa de fondo | V |
| IMG_4577.PNG | Informe laboral mensual, 01/11 a 30/11 | Filas por día con Regular, Extra, Total y Ausencia, y totales semanales con la cifra «Más» | V |
| IMG_4578.PNG | Mismo informe con menú de acciones | «Exportar como PDF», «Añadir una nueva solicitud», «Enviar planilla de horas» | V |
| IMG_4579.PNG | Informe laboral de octubre, 01/10 a 31/10 | Misma estructura: Regular, Extra, Total, Ausencia | V |

### 2.2 Solicitudes y ausencias

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4581.PNG | Lista «Mis solicitudes», sin solicitudes | Pestañas Pendiente, Denegada y Aprobada. Botones «Añadir solicitud de turno» y «Añadir una solicitud de licencia». Mensaje «No hay solicitudes para mostrar» | V |
| IMG_4582.PNG | Formulario de solicitud de licencia | Tipo «Todo el día», fecha 29/11/2026, tiempo total, nota opcional, adjuntos y «Enviar para aprobación» | V |
| IMG_4614.PNG | Solicitud de licencia con aviso de conflicto | Mismos campos, más el aviso «Tienes 1 turno en estas fechas» y el botón «Revisar» antes de enviar | V |
| IMG_4615.PNG | Adjuntos de la solicitud | Origen del adjunto: cámara, biblioteca o archivos | V |
| IMG_4612.PNG | Inicio con el rol de gerente en la cuenta de prueba | Accesos a Time Off, Sick leave y Unpaid Leave. Atajos «Presentación de formularios», «Mis envíos», «Compartido conmigo», «Mi actividad» e «Información personal». Cinco pestañas: Inicio, Buscar, Chat, Perfil y Admin | V |

### 2.3 Cuadrante y turnos

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4584.PNG | Solicitud de turno | Campos Empieza y Termina, horas totales 8:00 para el 29/11/2026, de 9:00 a 17:00. Aviso «Todas las solicitudes se enviarán para su aprobación» | V |
| IMG_4585.PNG | Cuadrante semanal, vista del empleado | Semana del 23 al 29 de noviembre, «1 turnos abiertos», «Resumen de la semana: 0 turnos». Filtros Solo yo, Todos, Mi disponibilidad y Sustitutos. Asignación remitida a la pestaña Admin | V |
| IMG_4586.PNG | Selector de vista del cuadrante | Lista, Día, 3 días y Semana, con botón «Aplicar» | V |
| IMG_4588.PNG | Pantalla Buscar | Teclado en varios alfabetos sobre la pestaña Buscar. No hay resultados visibles en el texto | V, contenido escaso |
| IMG_4589.PNG | Turno abierto en el cuadrante | «Open shift sample», lugar «Work site A», «Puestos libres», de 14:00 a 17:00 (3 h) el 29/11 | V, dato de muestra |
| IMG_4590.PNG | Detalle de turno abierto | Fecha, horario, tipo Trabajo, lugar con dirección de muestra, adjuntos, botón «Reclamar turno». Texto que explica que los turnos abiertos ayudan a planificar más rápido | V |
| IMG_4591.PNG | Confirmación para reclamar turno | Campo de nota opcional, botones Cancelar y Reclamar turno | V |
| IMG_4594.PNG | Cuadrante con disponibilidad | Días marcados como «Disponible todo el día» y filtros Solo yo, Todos, Mi disponibilidad y Sustitutos | V |

### 2.4 Mensajería y avisos

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4595.PNG | Peticiones de sustitución | Pestañas «Recibidas» y «Enviadas por mí», ambas vacías | V |
| IMG_4604.PNG | Bienvenida y permiso de contactos | Notificación de bienvenida con el texto «you know Connecteam is absolutely free, right?». Diálogo de permiso de contactos: «Your contacts info may be used for things such as group chats and workflows» | V |
| IMG_4605.PNG | Nuevo mensaje | Opciones Grupo, Transmisión y «Mensaje según el estado laboral», con lista de contactos | V |
| IMG_4606.PNG | Mensaje según situación laboral | Segmentos «En el trabajo ahora», «Ingreso con retraso», «Programado para hoy» y «Programado para mañana», cada uno con su contador (0 en la captura) | V |
| IMG_4608.PNG | Transmisión a segmentos | «Transmitir a», con «Enviar un mensaje directo a varios usuarios a la vez», los mismos segmentos y botones Reiniciar y Aplicar | V |

### 2.5 Usuarios, alta y calendario

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4597.PNG | Sincronización con calendario personal | Enlace para copiar en Google Calendar, Microsoft Outlook o Calendario de Apple, con el texto «Vea fácilmente sus turnos» | V |
| IMG_4598.PNG | Lista de usuarios | Pestañas Usuarios y Admins, búsqueda, «Añadir usuarios desde contactos», «Añadir nuevo usuario», «Enviar enlaces de invitación». Usuarios de muestra | V |
| IMG_4599.PNG | Enlace general de acceso | Enlace compartible para pedir unirse a la app. «Todas las solicitudes deberán ser aprobadas». Botones Vista previa y Compartir link | V |
| IMG_4600.PNG | Formulario de alta por invitación | Nombre, apellido, teléfono móvil con prefijo +34, correo y «Enviar para aprobación». Página traducida al español | V |
| IMG_4602.PNG | Lugar de trabajo en mapa y lista de usuarios | Mapa con «Cómo llegar» y «Acerca de», lista de usuarios y enlace general | V |
| IMG_4616.PNG | Ficha de empleado | Campos Cumpleaños, Género, Dirección particular, Fecha de inicio, Cargo e Información de pago (nombre en la cuenta bancaria, número de cuenta y método de pago) | V |
| IMG_4636.PNG | Cambio de empresa | Lista de empresas con su código, y aviso «Ya has iniciado sesión con esta empresa». Botón Cambiar empresa en el menú | V, código omitido |
| IMG_4641.PNG | Alta de usuarios desde contactos del móvil | «Select contacts to add», botón «Add 3 contacts», texto «Algunas acciones serán más fáciles, como añadir nuevos usuarios directamente de tus contactos». Nombres de la lista no reproducidos | V |

### 2.6 Actividad y sincronización

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4617.PNG | Feed de actividad de la empresa | Eventos «changed their shift status to claimed», «to confirmed», primer inicio de sesión de un usuario, y publicaciones de Chat, Time Off, Schedule y Time Clock. Las horas de publicación aparecen como «Thu 1/01 01:00am» | V |
| IMG_4601.PNG | Panel de prueba técnica sobre la página de marketing | Botón «Reiniciar la prueba en este teléfono» y contadores de sincronización «pendientes: 0», «enviados: 50», «fallos: 0». Superpuesto, el texto promocional de la sección 2.9 | V |
| IMG_4622.PNG | Mismo panel de sincronización | Mismos contadores (pendientes 0, enviados 50, fallos 0), con las condiciones de servicio traducidas por debajo | V |

### 2.7 Pestaña Admin y roles

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4639.PNG | Bienvenida a la pestaña Admin | Consola con gráfico de usuarios activos entre el 8 y el 12 de julio, contadores de usuarios y admins (2), y accesos Activity, Smart groups, Company settings, Active assets, Time clock, Shift scheduling y Workflows. Texto «es una extensión de tu panel de control» | V |
| IMG_4640.PNG | Visibilidad de la pestaña Admin | Texto «Visible solo para los admins del sistema»: los empleados usan la misma app y solo los administradores ven la pestaña con corona | V |

### 2.8 Ajustes, notificaciones y guía

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4587.PNG | Ajustes del planificador | Notificaciones antes del inicio del turno (una hora antes), al empezar, al publicar un horario, al cambiar el estado de un turno y al recibir una oferta de turno. Correo al asignar, editar o eliminar un turno. Sincronización del calendario | V |
| IMG_4596.PNG | Notificaciones del administrador | Ajuste por tipo: Time Clock, Schedule, Time Off, con días de la semana y opción «Pulsa para todos los ajustes» | V |
| IMG_4618.PNG | Ajustes de la app | Versión de la app móvil 10.0.2 (2), código de empresa, PIN del kiosco, Términos de Uso, Política de Privacidad y enlace para eliminar la cuenta | V, valores omitidos |
| IMG_4619.PNG | Personalizar inicio | Bloques activables: Asistencia en directo, Turnos de hoy, Necesitan tu atención, No se ha conectado, Horas semanales, Turnos de esta semana, Acceso al salario ganado y Novedades | V |
| IMG_4620.PNG | Notificaciones del administrador | Idéntica a IMG_4596 | V |
| IMG_4626.PNG | Menú de perfil | Ver tutoriales, Contactar con soporte, Informe con registro, Información personal, Ajustes, Centro de asistencia, Cambiar empresa y Cerrar sesión | V |
| IMG_4628.PNG | Guía integrada, primera parte | Tutoriales de 1 a 2 minutos: «Cómo utilizar agentes de IA» (Company bot), Cómo iniciar sesión, Navegación, Cronograma, Reloj de fichar, Tiempo libre, Formularios, Cursos, Charlar, Documentos, Tareas rápidas y Directorio | V |
| IMG_4630.PNG | Guía con ausencias y fichaje | Tutorial «Start shift», «Paid time off» con «Hours remain» (5 de 12) y «Vacation Request Form» | V, contenido de muestra |
| IMG_4632.PNG | Mesa de ayuda interna | «Help Desks» con Opening a Query, Shift support, HR, Finance y Urgent support, aviso para rellenar un informe de seguridad y botón «Add Help Desk». Contenido de muestra sobre el cierre de caja | V, contenido de muestra |
| IMG_4634.PNG | Guía sobre formularios | Tutorial «How Do I Fill Out a Form?» con ejemplo de informe de incidencia, y sección «Día del empleado» | V |

### 2.9 Legal, privacidad y promoción

| Imagen | Pantalla | Datos concretos | Marca |
|---|---|---|---|
| IMG_4601.PNG (superposición) | Página de marketing de Connecteam | «La aplicación de gestión de empleados todo en uno número 1 del mundo», badge SOC 2, botones de App Store y Google Play, y problemas que la app resuelve: «Time theft», «Client complaints», «Expired licenses», «Missed critical updates», «Payroll errors» y «No proof of work» | V el texto; NV «número 1» y el badge SOC 2 |
| IMG_4621.PNG | Condiciones de servicio (inglés) | Mobilesson Ltd. d/b/a Connecteam presta una plataforma en la que cada cliente crea aplicaciones para gestionar y seguir el cumplimiento y el rendimiento de su personal, proveedores y contratistas | V el texto |
| IMG_4622.PNG (superposición) | Condiciones de servicio traducidas | Mismo texto en español, con el marketing de la sección 2.9 y la misma pantalla de sincronización | V el texto |
| IMG_4624.PNG | Aviso de privacidad traducido | Ámbito: sitio web, plataforma y aplicaciones, y remisión a las condiciones de servicio | V el texto |
| IMG_4635.PNG | Aviso de privacidad en español y pie de página | Texto de privacidad, pie con «Manuales de uso» y el mismo marketing superpuesto | V el texto |

## 3. Vacías o ilegibles

Sin texto extraíble, por lo que no se describen: IMG_4580.PNG, IMG_4592.PNG, IMG_4607.PNG, IMG_4611.PNG, IMG_4637.PNG, y dos archivos con el nombre IMG_4609.PNG y ids distintos (1dTN0VvGikANZ19LteyXOMNY_iblFAef8 y 1iYtBM4KjU90Xse_T15lSlfzourgDjmH9). Su marca es desconocida.

## 4. Funciones nuevas o no listadas en la primera pasada

Las funciones siguientes no aparecen entre las 22 de la sección 4 de la primera pasada. Cada una es una candidata, y requiere nota de descubrimiento y decisión del propietario.

1. **Acceso al salario ganado desde el inicio** (IMG_4619). V la opción visible; NV su funcionamiento. Toca pagos anticipados sobre horas trabajadas, así que necesita revisión legal antes de considerarla.
2. **Una cuenta en varias empresas con cambio de contexto** (IMG_4626, IMG_4636). Un mismo usuario entra en varias organizaciones y cambia entre ellas, y la app avisa si ya tiene sesión abierta en esa empresa. Para OpskrOn afecta al modelo multi-tenant: cambiar de tenant exige emitir un token con el claim correcto, no basta con cambiar una vista.
3. **Disponibilidad declarada por el trabajador, por días** (IMG_4594, IMG_4585). Filtro «Mi disponibilidad» y estados «Disponible todo el día». Conviene comprobar si L4 la prevé, porque no figura en la primera pasada.
4. **Segmentación de mensajes por situación laboral en vivo** (IMG_4605, IMG_4606, IMG_4608). Segmentos «En el trabajo ahora», «Ingreso con retraso», «Programado para hoy» y «Programado para mañana». Parcial con la mensajería de la función 1 de la primera pasada, pero la segmentación por presencia en vivo es nueva y debe revisarse frente a la política de «IA que no evalúa personas» y frente a la regla de no inferir estados.
5. **Enlace de suscripción al calendario personal** (IMG_4597). Un enlace para Google Calendar, Outlook o Apple Calendar que muestra los turnos del trabajador. Nueva.
6. **Alta por enlace general con aprobación previa** (IMG_4599, IMG_4600). El administrador comparte un enlace, cada solicitud se aprueba y el formulario pide nombre, apellido, móvil con prefijo y correo. Nueva. Un enlace de este tipo no debe sustituir la identidad verificada del alta.
7. **Panel de sincronización con contadores visibles** (IMG_4601, IMG_4622). Muestra pendientes, enviados y fallos, y permite reiniciar la prueba en el teléfono. Nueva como vista de diagnóstico. Sirve para la cola cifrada offline de la sección 8 del CLAUDE.md del proyecto, y debe ocultarse al operario.
8. **Registro de actividad para el administrador** (IMG_4617). Feed con cambios de estado de turnos, publicaciones y primeros inicios de sesión. Parcial con Veritas, que ya prevé el ledger; falta la vista de administración. La captura muestra además una marca temporal del dispositivo incoherente («1/01 01:00am»), lo que confirma que la fecha de cada evento debe salir del servidor.
9. **Mesa de ayuda por departamentos** (IMG_4632). Canales de consulta por área (turnos, RRHH, finanzas y soporte urgente) con aviso de formularios pendientes. Parcial con las incidencias de L3, pero como canal de consultas es nueva.
10. **Guía integrada con tutoriales cortos y bot de empresa** (IMG_4626, IMG_4628, IMG_4630, IMG_4634). Tutoriales de 1 a 2 minutos organizados por módulo y un bot de empresa con agentes de IA. Parcial con el asistente sobre manuales locales de la capa de IA; Connecteam usa vídeo, y OpskrOn respondería desde manuales cifrados.
11. **Recordatorios de turno configurables** (IMG_4587). Aviso una hora antes del turno, al empezar, al publicar un horario, al cambiar un estado y al recibir una oferta. Parcial con las notificaciones de OpskrOn, que no detallan los disparadores.
12. **Panel de actividad de usuarios por día en la pestaña admin** (IMG_4639). Gráfico semanal de usuarios activos. Parcial con Pulse; no es un tablero de operaciones.
13. **Ficha de empleado con datos bancarios** (IMG_4616). V de los campos. No es una función que OpskrOn deba copiar; se recoge en la sección 6 como advertencia de minimización de datos.

## 5. Patrones de interfaz útiles para las pantallas de L1

Se describen solo comportamientos. No se copia ningún diseño visual.

1. **Inicio por bloques configurables, con un bloque de prioridades** llamado «Necesitan tu atención», y otro de «Turnos de hoy» (IMG_4619). Pone lo urgente antes de todo lo demás.
2. **Informe de horas en tabla diaria** con columnas Regular, Extra, Total y Ausencia, y totales semanales (IMG_4577, IMG_4579). Sirve de base a la hoja de horas del trabajador.
3. **Aviso de conflicto antes de enviar una ausencia** si hay turno asignado en esas fechas, con botón «Revisar» (IMG_4614). Evita que el trabajador descubra el conflicto cuando el administrador lo rechaza.
4. **Explicar el permiso antes de pedirlo**. El diálogo de contactos explica para qué se usan (IMG_4604), y el alta desde contactos lo presenta como ahorro de trabajo (IMG_4641). Aplica a cualquier permiso de dispositivo, incluida la geolocalización del fichaje.
5. **Pestaña de administración visible solo a administradores**, con un icono distintivo (IMG_4640). Refina el patrón 13 de la primera pasada: el mismo acceso para todos, la vista extra solo para roles con permiso.
6. **Segmentos con contador en mensajes y transmisiones** (IMG_4606, IMG_4608), con botones Reiniciar y Aplicar. Permite enviar a grupos sin construir listas a mano.
7. **Selector de vista del cuadrante**: lista, día, tres días y semana (IMG_4586). Útil para la vista de planificación de L4.
8. **Reclamar un turno abierto con nota opcional y confirmación explícita** (IMG_4590, IMG_4591). El trabajador ve el puesto, el horario y el lugar antes de confirmar.
9. **Tutoriales con su duración en minutos** (IMG_4628). Indica cuánto cuesta cada ayuda antes de abrirla.

## 6. Privacidad, seguridad y cumplimiento observados

Los ajustes muestran en claro el código de empresa y el PIN del kiosco (IMG_4618). OpskrOn no debe copiar ese patrón: el registro de terminal usa claves propias por dispositivo (CLAUDE.md, sección 5), y un PIN de kiosco no debe mostrarse de nuevo una vez creado.

El enlace general de acceso lleva un token visible en el enlace (IMG_4599). Un alta por enlace en OpskrOn necesita tokens de un solo uso o de vida corta. Esto es una recomendación de diseño sin verificación de la implementación de Connecteam.

La ficha de empleado pide fecha de nacimiento, género, dirección particular y datos bancarios (IMG_4616). Son V de los campos. Para OpskrOn, cada campo debe justificarse por una finalidad antes de existir, y los datos bancarios quedan fuera del alcance del fichaje.

La marca temporal visible en el feed de actividad no es fiable (IMG_4617). Refuerza que el hash y la fecha de cada evento de la cadena se calculen en el servidor, como exige la sección 5 de CLAUDE.md.

Los textos legales describen una plataforma en la que el cliente es responsable del tratamiento de su personal y Connecteam actúa como proveedor de la herramienta (IMG_4621, IMG_4624). Es coherente con la posición de OpskrOn en la sección 6 de CLAUDE.md. V el texto; NV su aplicación en la práctica.

El badge «SOC 2» y la frase «número 1 del mundo» son NV (IMG_4601). El texto legal menciona además sus propios subencargados en la versión de 2026 que aparece en la primera pasada; no se vuelve a verificar aquí.

La notificación de bienvenida afirma que la app es «absolutamente gratis» (IMG_4604). NV como afirmación comercial, y la primera pasada ya registró el nivel gratuito de 10 usuarios.

## 7. Duplicados probables

- IMG_4596 e IMG_4620: mismas pantallas de notificaciones del administrador. Duplicado probable.
- IMG_4601, IMG_4622 e IMG_4635: el mismo texto de marketing superpuesto. Duplicado parcial, porque IMG_4601 y IMG_4622 incluyen además el panel de sincronización.
- IMG_4577 e IMG_4578: mismo informe de noviembre, en distinto estado (con y sin menú de acciones). Duplicado parcial.
- IMG_4585, IMG_4586 e IMG_4589: mismo cuadrante en distintos estados. No duplicados exactos.
- IMG_4606 e IMG_4608: misma lista de segmentos, una en la vista de mensaje y otra en la de transmisión. No duplicados exactos.
- IMG_4626, IMG_4636 y IMG_4612: mismo menú lateral de la cuenta, en estados distintos.
- IMG_4628, IMG_4630, IMG_4632 e IMG_4634: misma lista de guía, en desplazamientos distintos. Probables partes de un mismo recorrido.
- IMG_4609 (dos ids con el mismo nombre): ambas vacías, sin verificar si son la misma imagen.

## 8. Pendiente

Este lote cubre 55 imágenes del apéndice B. Quedan imágenes de ese apéndice fuera de esta pasada, según la asignación del propietario. Las cifras de Connecteam, como «1,8 M de usuarios» de la primera pasada o la certificación SOC 2, siguen sin verificar. No se visitó ninguna web. No se han hecho commits ni push, y no se ha actualizado `docs/ESTADO_Y_PENDIENTES.md`, porque el encargo pedía editar solo este archivo.
