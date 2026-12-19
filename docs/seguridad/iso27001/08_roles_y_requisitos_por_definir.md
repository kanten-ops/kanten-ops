# Roles y requisitos por definir

Versión 0.1, 19 de diciembre de 2026. Estado: **por definir**. El propietario pidió que estos tres puntos no queden como preguntas sueltas sino como requisitos pendientes con sus características, condiciones y límites. No se nombra a nadie ni se contrata nada hasta que el propietario lo decida. Las exigencias que se atribuyen a la norma ISO/IEC 27001 son de conocimiento general del equipo (NV), porque el texto de la norma no es de acceso libre y no se leyó.

## 1. Oficina o almacén de placas

**Función.** Guardar y manipular el stock físico: placas y tarjetas sin programar, programadas pendientes de envío, devueltas o en cuarentena, lectores de provisión, soportes y repuestos. Enlaza con los controles 7.3 y 7.6 de la declaración de aplicabilidad.

**Características mínimas del espacio.**
- Cerrado con llave o cerradura electrónica, de uso exclusivo para este material y sin visitas ajenas sin acompañar.
- Seco y de temperatura estable (NV: entre 5 y 35 grados y sin humedad de condensación).
- Estantería y cajas rotuladas con tres zonas separadas: sin programar, programadas pendientes de envío, devueltas o en cuarentena.
- Un armario o caja con llave para las tarjetas personales ya programadas, y una caja fuerte pequeña o equivalente para soportes de copia y sobres sellados.
- Puesto de provisión con un ordenador dedicado, sin uso personal, con disco cifrado, bloqueo de pantalla y red separada de la doméstica o de invitados.
- Toma de corriente con SAI, iluminación suficiente, extintor y botiquín si es un local.
- Material antiestático y cinta de precintar para el embalaje con trazabilidad.

**Controles de operación.** Registro de entradas y salidas por lote y número de serie, cuadre de inventario al mes, lista de personas autorizadas a entrar y libro de visitas, precinto numerado en los envíos y revisión del seguro del contenido.

**Condiciones y límites.** Si fuese el domicilio del propietario, hay que comprobar que la póliza del hogar cubre mercancía de actividad (NV), no recibir público ni mensajeros con acceso al interior y valorar el epígrafe de actividad con la gestoría. Alternativas a estudiar: local o trastero propio, espacio de oficina compartida con armario con llave, o un proveedor logístico externo que prepare los envíos con las placas, que reduce la necesidad de almacén propio (ver `docs/negocio/ANALISIS_ESTRUCTURA_CORREOS_Y_LOGISTICA.md`). Con la provisión remota (D-109) el stock no contiene claves legibles, así que el riesgo físico es de pérdida o de suplantación de lote, no de fuga de claves.

**Para cerrar este requisito.** Elegir la modalidad, cotizarla (entra en el presupuesto de inversiones), documentar el procedimiento de entrada y salida y hacer el primer inventario cuadrado.

## 2. Segundo custodio de claves y sustituto del fundador

**Dos funciones distintas.** Pueden recaer en la misma persona solo si el propietario lo decide y asume el riesgo.

*Segundo custodio de claves.* Guarda una copia cifrada de la clave de envoltura de las placas `OPS_KEK_SDM` y participa en las recuperaciones, de modo que ninguna persona pueda recuperarla sola. Cubre los activos A-09 y A-12 de `03_activos_y_riesgos.md` y el riesgo R-03.

*Sustituto del fundador.* Persona o empresa capaz de mantener el servicio en marcha y de acceder a las cuentas críticas (A-11, A-23, A-24 y A-31) si el propietario no está disponible. Cubre el riesgo R-07 (una sola persona, criticidad 15).

**Perfil y requisitos.**
- Persona de máxima confianza del propietario, localizable y con disponibilidad de respuesta en un plazo acordado (NV: 24 horas).
- Independiente en lo operativo del propietario, sin conflicto de interés declarado.
- Compromiso de confidencialidad y acuerdo de custodia por escrito, con alcance, duración, causas de relevo y devolución.
- Capacidad de actuar si el propietario fallece o queda incapacitado: poder, testamento o mecanismo equivalente, que se consulta con el abogado o un notario (NV).
- No es a la vez el auditor interno ni el revisor humano de la capa de IA.
- Para el sustituto operativo, conocimientos técnicos suficientes o un acuerdo con una empresa técnica, y acceso a un manual de continuidad escrito.

**Condiciones de custodia.** Sobre sellado en caja fuerte bancaria o notarial, o un gestor de secretos con acceso compartido de dos personas, nunca la clave en claro junto a su contraseña. Ensayo de recuperación una vez al año con registro. Rotación del custodio si cambia su situación. Baja y relevo por procedimiento.

**Límites.** Nadie actúa solo sobre las claves. El sustituto accede a producción solo bajo el procedimiento de emergencia y con registro, y no ve datos de clientes salvo que el procedimiento lo exija.

**Para cerrar este requisito.** Definir quién (o qué entidad) cumple cada función, firmar el acuerdo, hacer el primer ensayo de recuperación y anotar la evidencia (pendientes 27 y 44 del tablero).

## 3. Auditoría interna independiente

**Función.** Auditar el sistema de gestión una vez antes de la etapa 2 de la certificación y cada año después, y emitir un informe con las no conformidades. Es una exigencia de cualquier sistema ISO/IEC 27001 (cláusula 9.2, NV).

**Perfil y requisitos.**
- Independencia e imparcialidad: no audita su propio trabajo, no ha diseñado ni operado lo auditado y no depende del propietario en esa tarea.
- Competencia: conocimiento de la ISO/IEC 27001, de seguridad en servicios en la nube y del reglamento de protección de datos. Lo ideal es una formación de auditor interno o de auditor jefe en 27001 y experiencia auditando servicios de software (NV).
- No puede ser la entidad de certificación ni la misma persona o consultora que redactó el sistema (NV, regla de imparcialidad de las entidades de certificación, la confirma el certificador).
- Forma de contratación: persona autónoma, consultora o intercambio con otra empresa pequeña con acuerdo recíproco.

**Condiciones.** Contrato con confidencialidad. Acceso de solo lectura a las evidencias y a la configuración, y a producción solo bajo supervisión. Plan de auditoría acordado, informe escrito, plazo para cerrar no conformidades y archivo del informe como evidencia.

**Límites.** No toma decisiones de gestión ni corrige: señala. El propietario decide qué se corrige y cuándo.

**Para cerrar este requisito.** Definir el perfil exacto con el certificador cuando se contrate, pedir presupuesto a tres candidatos (entra en el presupuesto de inversiones), y programar la auditoría antes de la etapa 2 del calendario del plan de implantación.
