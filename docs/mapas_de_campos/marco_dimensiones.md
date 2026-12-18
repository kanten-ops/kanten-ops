# Dimensiones de una operación de campo: ejes, rúbrica, casos combinados, roles, países y preguntas

Agente G4, 21 de noviembre de 2026. Es el marco común para describir cualquier operación de campo. Los otros tres agentes mapean los sectores uno a uno; este documento da las variables con las que se comparan. Los criterios de diseño (ejes, pesos, umbrales, casos) son **propuesta propia** y no están validados con clientes. Los datos legales llevan etiqueta **[V]** (leído en fuente oficial ahora), **[R]** (fuente secundaria) o **[NV]** (no verificado).

Leyenda de líneas: L1 Presencia y jornada, L2 Rondas y puntos de control, L3 Órdenes y mantenimiento, L4 Turnos y cuadrantes, L5 Visitantes y accesos, L6 Seguridad y emergencias (aplazada). Modelos de presencia: A QR fijo (G1), B QR que cambia (G3), C placa NFC y móvil (G4), D terminal fijo con tarjeta (G4), E ancla local (G5), F señales del cliente (se suma), G puente de cuadrilla (G3), H PDA rugerizada (G4).

## Cómo usar este documento (para el dueño del producto)

Una operación de campo se describe con 17 ejes. Cada eje tiene tres niveles (bajo, medio, alto) con un criterio medible. Con eso se calcula una puntuación y se clasifica la operación como SIMPLE, COMPLEJA o COMBINADA. La clasificación dice cuánto esfuerzo de configuración, de hardware y de acompañamiento exige, y las preguntas de la sección 6 sirven para obtener los niveles hablando con el cliente.

## 1. Ejes de variabilidad

| Eje | Qué mide | Peso | Bajo (0) | Medio (1) | Alto (2) |
|---|---|---|---|---|---|
| E01 Movilidad del trabajador | Cuántos sitios recorre una persona en su jornada. | 1 | Una sola sede por jornada y por persona (portería, recepción, planta fija). | De 2 a 4 sedes por jornada, con ruta fija conocida. | Más de 4 sedes por jornada o ruta variable decidida cada día (mantenimiento correctivo, técnicos de campo). |
| E02 Tamaño del equipo por sede | Personas presentes a la vez en una misma sede. | 1 | 1 a 3 personas por sede. | 4 a 20 personas por sede. | Más de 20 personas por sede o más de 5 por turno de entrada simultánea. |
| E03 Conectividad en el punto de trabajo | Disponibilidad de red en el sitio donde se registra la presencia. | 1 | Cobertura móvil o wifi estable en más del 95 % de los puntos de registro. | Cobertura intermitente (sótanos, naves, obras): cortes de minutos a horas. | Sin red habitual durante la jornada (túneles, exteriores remotos, plantas aisladas, barcos). |
| E04 Entorno físico | Condiciones donde se toca la placa o se usa el dispositivo. | 1 | Interior limpio y seco (oficinas, comercio, residencial). | Interior hostil: polvo, humedad, guantes, ruido, productos químicos. | Exterior, intemperie o atmósferas especiales (ATEX, frío, polvo extremo). |
| E05 Identidad y dispositivo del trabajador | Con qué dispositivo y credencial se identifica la persona. | 1 | Todos tienen móvil Android propio o de empresa con Chrome actualizado. | Mezcla de Android e iPhone, o parte de la plantilla sin móvil o sin datos. | Sin móvil, con equipos compartidos, guantes o turnos con suplencias diarias. |
| E06 Nivel de riesgo laboral | Probabilidad y gravedad del daño al trabajador en la tarea. | 2 | Sin riesgos específicos más allá del general (oficina, comercio). | Riesgos conocidos con medidas (altura, electricidad, químicos) y permisos de trabajo. | Trabajo solitario, espacios confinados, trabajo en caliente o alturas extremas. |
| E07 Regulación aplicable | Intensidad de la norma que gobierna la presencia, la jornada y el sector. | 2 | Solo la obligación general de registro de jornada del país. | Convenio sectorial detallado (descansos, pluses, nocturnidad) o normativa de prevención específica. | Sector con régimen propio (seguridad privada, sanidad, construcción con libro de subcontratación, transporte con tacógrafo) y sanciones específicas. |
| E08 Evidencia exigida por el cliente final | Qué debe poder demostrar el prestador a quien contrata el servicio. | 2 | Un informe mensual de horas o visitas. | Informe firmado con fotos, rondas y acta por visita. | Evidencia auditable por un tercero, con penalizaciones por incumplimiento de nivel de servicio (SLA). |
| E09 Rotación de personal | Frecuencia con que cambian las personas que trabajan en la sede. | 1 | Menos del 15 % anual de bajas y altas. | Del 15 al 50 % anual o sustituciones frecuentes en vacaciones y bajas. | Más del 50 % anual o personal que cambia cada día (eventos, hostelería, obra con jornaleros). |
| E10 Subcontratación en cadena | Número de empresas entre el cliente final y el trabajador. | 2 | El cliente contrata directamente al prestador y este emplea a sus trabajadores. | Un nivel de subcontrata con trabajadores de otra empresa en la misma sede. | Dos o más niveles, UTE o contratas con libro de subcontratación; el cliente final exige ver a todos. |
| E11 Turnos y horarios | Complejidad del horario que hay que registrar y planificar. | 2 | Jornada partida o continua fija, sin cambios frecuentes. | Turnos rotativos de mañana, tarde y noche con reglas de descanso. | 24 horas con noche, guardias, cambios de última hora y suplencias. |
| E12 Multiplicidad de sedes | Cuántas sedes gestiona el tenant. | 1 | Una sola sede. | De 2 a 10 sedes. | Más de 10 sedes o muchas sedes pequeñas. |
| E13 Sensibilidad de los datos | Qué tipo de datos personales de terceros y especiales se tratan además de los del trabajador. | 1 | Solo datos de identificación y presencia del trabajador. | Datos de visitantes, residentes o clientes del centro, pero no especiales. | Datos de salud, de menores, de pacientes o de seguridad física. |
| E14 Valor del fraude para cada parte | Cuánto dinero o responsabilidad gana alguien manipulando la presencia. | 1 | Pocas horas en juego; contratos con tarifa fija y baja penalización. | Facturación por horas presenciales o pluses por presencia. | Facturación y sanciones ligadas a presencia certificada, o seguridad de personas. |
| E15 Madurez digital del cliente | Capacidad del cliente para adoptar y mantener el sistema. | 0 | Papel, hojas de firma y WhatsApp. | Hojas de cálculo y un software de nóminas. | ERP, CRM o CAFM con APIs y equipo de TI. |
| E16 Presupuesto por centro | Capacidad de pago mensual por sede y por trabajador. | 0 | Menos de unos 15 euros al mes por sede (propuesta de umbral). | De 15 a 60 euros al mes por sede. | Más de 60 euros al mes por sede. |
| E17 Servicios distintos en el mismo sitio | Cuántos servicios con equipos y reglas diferentes conviven en una sede. | 1 | Un solo servicio (solo limpieza, solo vigilancia). | Dos servicios (limpieza y mantenimiento). | Tres o más servicios, con empresas distintas y regulaciones distintas. |

### Efecto de cada eje sobre modelos, líneas y configuración

**E01. Movilidad del trabajador**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | A o B suficientes; D si hay acceso fijo y plantilla estable. | L1; L2 solo si hay ronda interna. | Entrada y salida emparejadas, sin regla de desplazamiento. |
| Medio | C (placa NFC y móvil) o B; G si hay cuadrilla con supervisor. | L1 y L4 (cuadrante por ruta). | Regla de desplazamiento entre sedes configurable (cuenta o no como jornada); alerta de entrada sin salida. |
| Alto | C o H; QR rotativo (B) solo como respaldo; E es inviable. | L1 y L3 con orden de servicio como unidad de presencia. | Presencia por orden y no por sede; posición solo en el evento, nunca seguimiento continuo (decisión de producto del plan). |

**E02. Tamaño del equipo por sede**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | C (móvil personal o de empresa y placa) porque un terminal fijo no se amortiza. | L1. | Cuota por sede baja; sin figura de supervisor presencial. |
| Medio | C o D; G si hay supervisor presente. | L1, L2 y L4. | Supervisor de sede con vista de quién está dentro ahora. |
| Alto | D o H (terminal fijo o PDA) para evitar colas; E si hay LAN estable. | L1, L4 y L5; L2 si hay ronda. | Pase de lista de emergencia; roles de jefe de turno; cuellos de botella en el fichaje a la hora punta. |

**E03. Conectividad en el punto de trabajo**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera; la cola offline es respaldo. | Sin cambio. | Sincronización inmediata y alertas casi en tiempo real. |
| Medio | C, D y H con cola cifrada; QR rotativo B degrada si la pantalla no valida sin red. | Todas, con manuales y ruta descargados al inicio. | Ancla de tiempo firmada, alertas diferidas y política de revisión de eventos tardíos. |
| Alto | C o H con sincronización al salir; E (ancla local) si hay LAN sin internet; B no sirve. | L1, L2 y L3 offline; L5 con lista descargada. | Plazo máximo de sincronización por tenant; calidad de tiempo marcada por evento; sello de lote al conectar. |

**E04. Entorno físico**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Placa NFC estándar y móvil. | Sin cambio. | Etiquetas discretas, sin protección extra. |
| Medio | H o placa con cubierta robusta; descartar QR en pantalla pequeña. | L2 y L3. | Pantallas con botones grandes, voz de lectura de pasos, modo guantes. |
| Alto | Etiquetas IP68 antimanipulación (la NTAG 424 DNA con antimanipulación no se encontró en ShopNFC ni en rfid.it, y Identiv y Tageos la declaran [R], con presupuesto pendiente) y H con certificación del entorno; D de interior no sirve. | L2, L3 y L6 aplazada. | Geocerca offline como apoyo, mantenimiento de etiquetas, reposición y marcado de equipos certificados. |

**E05. Identidad y dispositivo del trabajador**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | C (G4) o B (G3). | Sin cambio. | Alta con passkey; alternativa documentada si alguien no quiere usar su móvil. |
| Medio | C en Android; iPhone a contenedor nativo o a G inferior (Web NFC no funciona en Safari, limitación del cliente web que un contenedor nativo resuelve; que solo funcione en Chrome para Android es [R]); D o G para quien no tiene móvil. | L1. | Marcar el nivel de garantía real por dispositivo; política de móvil personal con alternativa. |
| Alto | D (tarjeta personal en terminal) o H; F (señales del cliente) para completar. | L1 y L5 (pases temporales). | Tarjeta personal con PIN, gestión de altas y bajas por turno, pase de 1 a 24 horas con autorizante registrado. |

**E06. Nivel de riesgo laboral**  
Nota: OpskrOn no es sistema de alarma certificado; el eje decide cuándo hay que integrar un tercero.

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera. | L6 no necesaria. | Sin cambios. |
| Medio | C, D o H con registro de quién está dentro. | L1, L3 (permisos y checklists) y L5. | Lista de presentes por zona, pase de lista de emergencia y formación obligatoria como requisito del pase. |
| Alto | E o G5 con corroboración externa; H con SOS. | L6 (hoy aplazada) con diseño redundante; L3 con permiso de trabajo. | No prometer respuesta a emergencias en el producto actual: aviso de inactividad como apoyo, según el plan. Revisión jurídica previa. |

**E07. Regulación aplicable**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | A a C según el nivel de garantía acordado. | L1. | Plantilla estándar del país. |
| Medio | C o D (G3 a G4 recomendado). | L1 y L4 con reglas versionadas. | Reglas de convenio como datos versionados con aviso orientativo, nunca bloqueante. |
| Alto | D, H, E o G5 según el sector. | L1, L2, L4 y L5 con trazabilidad reforzada. | Texto informativo versionado con aceptación, kit de evaluación de impacto, exportación para la inspección y revisión jurídica por sector. |

**E08. Evidencia exigida por el cliente final**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | A o B. | L1. | Informe simple. |
| Medio | B o C (G3 a G4). | L1, L2 y L3. | Acta PDF con hash registrado; portal del cliente de solo lectura. |
| Alto | C, D o H con G4; G5 donde el contrato lo exija. | L1, L2, L3 y L5 con exportación verificable. | Vista de auditor temporal, verificador de hashes, sello externo de lote, política de retención por contrato. |

**E09. Rotación de personal**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera; la tarjeta o el móvil son estables. | Sin cambio. | Alta manual, sin plantillas de altas en lote. |
| Medio | C o D con tarjeta reasignable. | L1 y L4. | Alta masiva, importación y baja inmediata del dispositivo; cuota por trabajador activo en el mes. |
| Alto | D o H con tarjetas de pase; F; B para eventos. | L1, L4 y L5 con pases temporales. | Pases de 1 a 24 horas emitidos por un administrador del cliente, con autorizante inmutable y regla de cobro de pases. |

**E10. Subcontratación en cadena**  
Nota: Es el eje que más genera la categoría COMBINADA multiempresa.

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera. | Sin cambio. | Un tenant, una empresa. |
| Medio | C o D con tarjeta por empresa. | L1 y L5. | Jerarquía de empresas dentro del tenant o tenants federados; cada empresa ve solo a sus trabajadores; el cliente ve el agregado. |
| Alto | D o H en el acceso; G5 si el contrato lo exige. | L1, L5 y L3. | Cada empresa es responsable del tratamiento de sus datos; OpskrOn como encargado con contratos separados; evidencia compartida sin mezclar datos personales. |

**E11. Turnos y horarios**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera. | L1. | Plantilla de horario fijo. |
| Medio | C o D. | L1 y L4. | Tipos de turno y reglas de descanso versionados, cruce con fichajes sin bloquear. |
| Alto | D, H o C con pase de lista por turno. | L1, L4 y L5. | Cuadrante con notificaciones, validación de descansos, avisos de convenio orientativos y pases temporales para suplencias. |

**E12. Multiplicidad de sedes**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera. | Sin cambio. | Sin estructura de zonas más allá de lo local. |
| Medio | C. | L1 y L2. | Plantilla por sede con ajustes de centro. |
| Alto | C por coste; D en centros mayores. | L1, L2 y L4. | Configuración en tres niveles (plataforma, tenant, centro), alta masiva de placas y de sedes, panel consolidado. |

**E13. Sensibilidad de los datos**

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Cualquiera. | Sin cambio. | Retención estándar de 4 años en España para el registro de jornada. |
| Medio | Cualquiera con minimización. | L5 con minimización. | Retención corta por tipo de dato, aviso de privacidad por tercero, separación de datos personales y hash. |
| Alto | Sin biometría; D o H con control de acceso. | L1 y L5 con evaluación de impacto. | Evaluación de impacto obligatoria, retención por categoría, acceso por necesidad y cifrado reforzado; revisión jurídica antes de activar. |

**E14. Valor del fraude para cada parte**  
Nota: Hay tres partes: el trabajador (cobrar horas no hechas), el prestador (facturar horas no hechas) y el cliente final (negar horas hechas). El nivel es el más alto de los tres.

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | A o B con reglas de anomalía (G2). | L1. | Reglas de anomalía y cola de revisión. |
| Medio | C (G4). | L1 y L2. | Pares entrada y salida con tolerancia, informes de discrepancia. |
| Alto | D, H o E con G5 y corroboración externa. | L1, L2 y L5. | Sello externo, corroboración externa (F), separación de funciones y auditoría; la colusión humana no se elimina. |

**E15. Madurez digital del cliente**  
Nota: No suma puntos de complejidad: ajusta el esfuerzo de implantación y el soporte.

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | C con la menor fricción; formación presencial. | L1 primero, L2 después. | Despliegue acompañado, plantillas listas, soporte reforzado. |
| Medio | C o D. | L1 y L4. | Exportaciones a hoja y al software de nóminas; importación de plantillas. |
| Alto | Cualquiera. | Todas. | API y webhooks, SSO, importación automática. |

**E16. Presupuesto por centro**  
Nota: Los umbrales son una propuesta y salen de los precios orientativos del plan, que aún no están validados con clientes. No suma complejidad: acota qué paquete es viable.

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | A, B o C; sin hardware. | L1 solamente. | Nivel Liviano, sin hardware de alquiler. |
| Medio | C o D. | L1, L2 y L4. | Reforzado con placa; L3 por usuario de gestión. |
| Alto | D, H y E. | Todas las líneas. | Crítico con hardware; permanencia de 24 a 36 meses si hay alquiler. |

**E17. Servicios distintos en el mismo sitio**  
Nota: Genera la categoría COMBINADA de varios servicios.

| Nivel | Modelos de presencia | Líneas | Configuración |
|---|---|---|---|
| Bajo | Un modelo por sede. | Una línea principal. | Una plantilla de política. |
| Medio | Un modelo por servicio y zona. | Dos líneas y roles distintos. | Política de presencia por servicio, con zonas compartidas. |
| Alto | Un modelo por zona y por servicio; G5 en las zonas críticas. | L1 a L5. | Zonas con nivel mínimo de garantía propio; vistas separadas por empresa y vista de cliente consolidada. |

## 2. Rúbrica de complejidad (propuesta)

* 1. Puntuar cada eje de 0 (bajo), 1 (medio) o 2 (alto) con el criterio objetivo de su ficha.
* 2. Multiplicar por el peso del eje: peso 2 en riesgo laboral, regulación, evidencia exigida, subcontratación y turnos; peso 1 en los demás ejes puntuables; peso 0 en madurez digital y presupuesto, que no suman.
* 3. Sumar. El máximo posible es 40 puntos.
* 4. Clasificar la base: SIMPLE hasta 10 puntos; COMPLEJA de 11 a 23; COMPLEJA (alta) desde 24.
* 5. Reglas duras: si riesgo laboral, regulación de sector o sensibilidad de datos están en nivel alto (2), la base nunca baja de COMPLEJA, tenga los puntos que tenga.
* 6. Banderas de combinación: C1 si hay dos o más servicios en una sede; C2 si hay varias empresas con evidencia compartida; C3 si hay zonas o sedes que piden perfiles de presencia distintos; C4 si hay más de 10 sedes con más de un perfil.
* 7. Si hay dos o más banderas, la operación es COMBINADA. Una sola bandera no la convierte en combinada: se queda con su base y se anota la bandera.

### Cómo se compone una operación combinada

* Se descompone la operación en perfiles. Un perfil es un conjunto de zonas, servicios y trabajadores con el mismo tipo de presencia, el mismo nivel de garantía exigible y la misma empresa responsable.
* Cada perfil se puntúa por separado con la rúbrica y recibe su propia base (SIMPLE o COMPLEJA).
* La configuración de la operación combinada es la unión de las líneas de todos los perfiles, el modelo de presencia se asigna por zona y la garantía mínima de cada zona es la mayor que exija cualquiera de sus perfiles.
* Varios servicios en un mismo sitio: un perfil por servicio, zonas compartidas con la garantía del perfil más exigente, y roles separados por empresa.
* Varios sitios: un perfil por tipo de sitio, no por sitio. Cien oficinas iguales son un perfil; un hospital y diez oficinas son dos.
* Varias empresas: cada empresa es un perfil con su propia responsabilidad sobre los datos; se comparte la evidencia y no los datos personales. El índice de coordinación sube con cada empresa adicional.
* Índice de coordinación (propuesta): número de perfiles menos 1, más 1 si hay varias empresas, más 1 si algún perfil es COMPLEJA (alta). Con 0 la combinación es trivial; con 3 o más conviene un piloto por fases y un responsable de integración en el equipo del cliente.

### Ejemplos resueltos

Valores por eje en orden E01 a E17 (b bajo, m medio, a alto). Los puntos los calcula el mismo código que genera el JSON.

| Ejemplo | Valores | Puntos | Reglas duras | Banderas | Base | Clase |
|---|---|---|---|---|---|---|
| X1 Empresa de limpieza de oficinas, 12 centros pequeños | 01m 02b 03b 04b 05m 06b 07m 08b 09m 10b 11b 12a 13b 14m 15b 16m 17b | 8 de 40 | ninguna | ninguna | SIMPLE | **SIMPLE** |
| X2 Comunidad de vecinos con un conserje y una empresa de limpieza | 01b 02b 03b 04b 05b 06b 07b 08b 09b 10b 11b 12b 13b 14b 15b 16b 17b | 0 de 40 | ninguna | ninguna | SIMPLE | **SIMPLE** |
| X3 Empresa de seguridad privada con rondas en 25 sedes y vigilantes subcontratados | 01m 02m 03m 04m 05m 06m 07a 08a 09m 10m 11a 12a 13b 14a 15m 16m 17b | 26 de 40 | R2 regulación de sector alta | C2 varias empresas con evidencia compartida | COMPLEJA (alta) | **COMPLEJA (alta)** |
| X4 Facility integral en un hospital | 01m 02a 03m 04m 05a 06m 07a 08a 09a 10a 11a 12b 13a 14a 15m 16a 17a | 33 de 40 | R2 regulación de sector alta; R3 datos especiales o de menores | C1 varios servicios en una sede; C2 varias empresas con evidencia compartida; C3 zonas o sedes con perfiles de presencia distintos | COMPLEJA (alta) | **COMBINADA** |
| X5 Obra con subcontratas y control de acceso | 01m 02a 03a 04a 05a 06a 07a 08a 09a 10a 11m 12b 13m 14a 15b 16m 17a | 34 de 40 | R1 riesgo laboral alto; R2 regulación de sector alta | C1 varios servicios en una sede; C2 varias empresas con evidencia compartida; C3 zonas o sedes con perfiles de presencia distintos | COMPLEJA (alta) | **COMBINADA** |
| X6 Hotel de 120 habitaciones con camareras de piso, mantenimiento y recepción | 01m 02a 03b 04b 05m 06b 07m 08m 09a 10b 11m 12b 13m 14m 15m 16a 17a | 16 de 40 | ninguna | C1 varios servicios en una sede; C3 zonas o sedes con perfiles de presencia distintos | COMPLEJA | **COMBINADA** |

* **X1 Empresa de limpieza de oficinas, 12 centros pequeños.** Doce oficinas de 2 a 3 personas cada una, un servicio, convenio provincial, cliente que pide un informe mensual. Pocos puntos y ninguna regla dura. Línea L1 con modelo C en Android y alternativa para quien no use su móvil. Es el caso del primer segmento del plan.
* **X2 Comunidad de vecinos con un conserje y una empresa de limpieza.** Una sede, dos personas, un único servicio contratado directamente. Rúbrica en cero. Modelo A o B es suficiente; el reto es comercial (precio mínimo por sede), no técnico.
* **X3 Empresa de seguridad privada con rondas en 25 sedes y vigilantes subcontratados.** Rondas nocturnas, turnos 24 horas, regulación sectorial fuerte y subcontratación de un nivel en parte de las sedes. COMPLEJA (alta) por puntos y por regla dura R2. Salta una sola bandera (C2, porque el cliente final exige ver a la subcontrata), así que no es combinada: se anota la bandera. Requiere L1, L2 y L4, modelo C con puntos NFC por ronda y G4. L6 queda aplazada.
* **X4 Facility integral en un hospital.** Limpieza, mantenimiento técnico, seguridad y atención de residuos de tres empresas, turnos 24 horas y datos de pacientes en zonas. COMBINADA con banderas C1, C2 y C3, base COMPLEJA (alta) por puntos y reglas duras R2 y R3. Se descompone en perfiles por servicio y por zona (quirófano frente a oficinas).
* **X5 Obra con subcontratas y control de acceso.** Obra de edificación con contratista principal, tres niveles de subcontrata, jornaleros y exterior sin red estable. COMBINADA por C1, C2 y C3. Puntos altos por riesgo, subcontratación y rotación. El centro de gravedad es L5 con pases y L1 en modelo H o D en el acceso; la L6 de trabajo solitario queda aplazada aunque el riesgo la pediría.
* **X6 Hotel de 120 habitaciones con camareras de piso, mantenimiento y recepción.** Una sede con tres equipos de una misma empresa y turnos de mañana y tarde, con parte de camareras de eventual. COMBINADA por C1 y C3 (camareras con rutas por habitación, mantenimiento por orden, recepción fija). Es la combinación más liviana: una empresa, una sede, tres perfiles.

## 3. Casos combinados

### K1. Facility integral en un hospital

Un hospital contrata a una sola empresa de facility (o a varias) para limpieza, mantenimiento, seguridad y residuos, con actividad 24 horas.

* Empresas y actores: Gestor sanitario (cliente final); Empresa de facility; Subcontrata de residuos; Seguridad privada
* Servicios: Limpieza; Mantenimiento técnico; Vigilancia; Gestión de residuos
* Líneas: L1; L2 (rondas de seguridad y de limpieza por zona); L3 (mantenimiento preventivo, correctivo y actas); L4; L5
* Roles: Operario por servicio; Supervisor por servicio; Dispatcher del facility; Admin del tenant (empresa de facility); Encargado de centro (hospital); Prevención y calidad (hospital); Auditor temporal
* Ejes dominantes: E07, E08, E10, E13, E17
* Índice de coordinación: 4 perfiles, varias empresas y un perfil COMPLEJA (alta): índice 5 (3 + 1 + 1).

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Quirófanos y zonas limpias | C con placa antimanipulación y registro de quién entra | G4 | Sin biometría; datos de pacientes fuera del sistema. |
| Plantas de hospitalización | C o D por planta | G3 a G4 |  |
| Instalaciones técnicas, calderas y quirófano técnico | H con orden de servicio y permisos de trabajo | G4 | L6 aplazada para trabajo solitario. |
| Accesos y muelles de carga | D con tarjeta personal y L5 para visitas y proveedores | G4 a G5 |  |
| Oficinas y almacenes | A o B | G2 a G3 |  |

Cuidados: Los datos de pacientes quedan fuera: OpskrOn registra presencia y actas, no historias clínicas. Evaluación de impacto antes del piloto. Ruta de desinfección y quirófanos con actas firmadas y hash.

### K2. Limpieza más vigilancia más mantenimiento en un polígono industrial

Una comunidad de propietarios de un polígono contrata limpieza viaria, vigilancia con rondas y mantenimiento de instalaciones comunes.

* Empresas y actores: Comunidad del polígono (cliente final); Empresa de limpieza; Empresa de seguridad; Empresa de mantenimiento
* Servicios: Limpieza viaria; Vigilancia y rondas; Mantenimiento de alumbrado y viales
* Líneas: L1; L2; L3; L4
* Roles: Operario; Supervisor por empresa; Dispatcher de la comunidad; Admin del tenant por empresa; Encargado de centro (comunidad)
* Ejes dominantes: E01, E03, E04, E10, E17
* Índice de coordinación: 3 perfiles, 3 empresas y ninguna COMPLEJA (alta): índice 3.

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Calles y zonas comunes | C con placa IP68 en puntos de ronda | G4 | Etiquetas antimanipulación; geocerca como apoyo sin red. |
| Garita y caseta de seguridad | D o A | G3 |  |
| Cuartos técnicos | C con acta por orden | G4 |  |
| Exteriores sin cobertura | H o C con sincronización diferida | G3 a G4 |  |

Cuidados: Tres tenants federados o uno con tres empresas: decisión de la comunidad. La ronda de vigilancia no se vende como servicio de seguridad certificado (aviso del plan).

### K3. Obra con subcontratas y control de acceso

Obra de edificación con contratista principal y subcontratas encadenadas, jornaleros y trabajo en altura.

* Empresas y actores: Promotor; Contratista principal; Subcontratas de primer y segundo nivel; Coordinador de seguridad
* Servicios: Obra civil; Instalaciones; Control de acceso y pases
* Líneas: L1; L5 (pases de 1 a 24 horas con autorizante inmutable); L3 (permisos de trabajo y checklists); L4
* Roles: Operario y suplente con pase; Jefe de obra; Prevención (recurso preventivo); Admin del tenant (contratista); Dirección del promotor; Inspector
* Ejes dominantes: E05, E06, E09, E10, E17
* Índice de coordinación: 3 perfiles, varias empresas y perfil COMPLEJA (alta): índice 4 (2 + 1 + 1).

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Acceso a la obra | D o H con tarjeta personal y pase temporal | G4 |  |
| Zonas de altura o espacios confinados | H con lista de presentes y permiso de trabajo | G4 a G5 | L6 aplazada; el aviso de inactividad no sustituye al plan de emergencias. |
| Casetas y oficinas | B o A | G2 a G3 |  |

Cuidados: La responsabilidad laboral de cada empresa es suya: se refuerza en los Términos de Servicio (CLAUDE.md, sección 6). Libro de subcontratación: OpskrOn aporta evidencia, no sustituye el libro oficial.

### K4. Hotel con camareras, mantenimiento y recepción

Hotel de tamaño medio con camareras de piso, personal de mantenimiento y recepción en una misma empresa.

* Empresas y actores: Hotel (operador); Empresa externa de lavandería; Eventuales en temporada
* Servicios: Limpieza de habitaciones; Mantenimiento; Recepción y accesos
* Líneas: L1; L3 (órdenes de mantenimiento y activos); L4 (cuadrante por turnos); L5 (visitas y proveedores)
* Roles: Camarera de piso; Gobernanta (supervisor); Técnico de mantenimiento; Recepcionista; Admin del tenant; Dirección
* Ejes dominantes: E09, E11, E17
* Índice de coordinación: 3 perfiles, una empresa y ninguno COMPLEJA (alta): índice 2.

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Pisos y habitaciones | C con placa por planta | G3 a G4 | El tiempo por habitación es dato de gestión, no de vigilancia. |
| Sala de máquinas y cuartos técnicos | C o H por orden | G3 |  |
| Recepción | D o A | G2 a G3 |  |
| Lavandería externa | Entrada con QR rotativo o pase | G3 |  |

Cuidados: Una camarera no debe sentirse vigilada por el tiempo por habitación: informar y configurar solo agregados. Eventuales de temporada: pases cortos y regla de cobro.

### K5. Ayuntamiento con servicios municipales

Un ayuntamiento reúne jardinería, limpieza viaria, mantenimiento de edificios, conserjerías y polideportivos con personal propio y contratas.

* Empresas y actores: Ayuntamiento (cliente final y empleador); Contratas de limpieza y jardinería; Concesionario de instalaciones deportivas
* Servicios: Limpieza viaria; Parques y jardines; Mantenimiento de edificios; Conserjerías y polideportivos
* Líneas: L1; L2; L3; L4; L5
* Roles: Operario municipal y de contrata; Capataz (supervisor); Dispatcher de la central de servicios; Concejal o dirección de área; Calidad y control de contratos; Representación sindical con acceso al registro
* Ejes dominantes: E01, E03, E07, E10, E12
* Índice de coordinación: 4 perfiles, varias empresas y un perfil COMPLEJA: índice 4 (3 + 1).

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Calles y parques | C con placas IP68 y geocerca offline | G3 a G4 |  |
| Edificios municipales | C o D | G3 |  |
| Polideportivos y centros cívicos | B o D con L5 para visitantes | G3 |  |
| Almacén de cuadrillas | G (puente de cuadrilla) y H | G3 |  |

Cuidados: Si hay contratación pública, puede exigirse el Esquema Nacional de Seguridad (plan, sección 7). Tratamiento de datos de ciudadanos limitado al mínimo.

### K6. Centro comercial con limpieza, seguridad, mantenimiento y aparcamiento

Un centro comercial contrata a cuatro empresas que comparten zonas y exigen una visión común.

* Empresas y actores: Propiedad del centro; Cuatro empresas de servicios; Locales con empleados propios (fuera del alcance)
* Servicios: Limpieza; Seguridad; Mantenimiento; Aparcamiento y control de accesos
* Líneas: L1; L2; L3; L5; L4
* Roles: Operario por empresa; Supervisor por empresa; Dispatcher de la propiedad; Admin de cada tenant; Gerente del centro (encargado de centro); Calidad
* Ejes dominantes: E08, E10, E17
* Índice de coordinación: 4 perfiles y varias empresas: índice 4.

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Galerías y baños | C con placa y rondas | G3 a G4 |  |
| Cuartos de instalaciones | C o H por orden | G4 |  |
| Muelles de carga | D con tarjeta y L5 | G4 |  |
| Aparcamiento | C o B | G3 |  |

Cuidados: Una sola vista del cliente sin mezclar datos personales de empleados de empresas distintas. Facturación por zonas si el cliente lo pide.

### K7. Residencia de mayores con cuidados, limpieza, cocina y mantenimiento

Residencia con personal propio de cuidados y contratas de limpieza y cocina, con turnos 24 horas y residentes dependientes.

* Empresas y actores: Residencia (empleador y cliente); Contrata de limpieza; Contrata de cocina; Mantenimiento
* Servicios: Cuidados; Limpieza; Cocina; Mantenimiento
* Líneas: L1; L4; L2; L3; L5
* Roles: Gerocultor y operario; Supervisor de planta; Dirección asistencial; Prevención; Calidad; Admin del tenant
* Ejes dominantes: E07, E11, E13, E17
* Índice de coordinación: 4 perfiles, varias empresas y un perfil COMPLEJA: índice 4 (3 + 1).

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Plantas de residentes | C o D por planta | G3 a G4 | Sin biometría; datos de salud fuera del sistema. |
| Cocina | C con placa lavable o D | G3 |  |
| Cuartos técnicos y mantenimiento | C por orden | G3 |  |
| Recepción | D o A | G2 a G3 |  |

Cuidados: Datos de salud e imagen de personas dependientes: evaluación de impacto y retención por categoría. Turnos nocturnos con aviso de convenio orientativo.

### K8. Campus universitario con rutas de limpieza y mantenimiento por edificios

Campus con docenas de edificios, rutas de limpieza y mantenimiento, conserjerías y proveedores externos.

* Empresas y actores: Universidad; Contrata de limpieza; Contrata de mantenimiento; Personal de conserjería propio
* Servicios: Limpieza; Mantenimiento; Conserjerías; Proveedores y visitas
* Líneas: L1; L2; L3; L5
* Roles: Operario; Supervisor de edificio; Dispatcher del campus; Encargado de centro (decano o administrador); Prevención; Calidad
* Ejes dominantes: E01, E12, E17
* Índice de coordinación: 3 perfiles, varias empresas y ninguno COMPLEJA (alta): índice 3.

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Aulas y edificios docentes | C con placa por planta | G3 |  |
| Laboratorios | C o D con control de entrada y L5 | G4 | Datos especiales si hay animalarios o salud. |
| Residencias de estudiantes | D o C | G3 a G4 |  |
| Instalaciones deportivas | B o C | G3 |  |

Cuidados: Más de diez sedes con perfiles distintos (C4): configuración en tres niveles obligatoria. Placas por edificio con lotes de alta masiva.

### K9. Planta industrial con contratistas externos en una parada de mantenimiento

Una planta industrial recibe durante una parada programada a decenas de contratistas con trabajos en caliente y en espacios confinados.

* Empresas y actores: Planta (cliente final); Contratista principal de la parada; Contratistas especialistas; Prevención de la planta
* Servicios: Mantenimiento correctivo y preventivo; Control de accesos; Permisos de trabajo
* Líneas: L1; L3; L5; L4
* Roles: Operario contratista; Jefe de parada (supervisor); Prevención de la planta; Admin del tenant; Auditor; Dirección
* Ejes dominantes: E06, E07, E08, E10, E14
* Índice de coordinación: 3 perfiles, varias empresas y un perfil COMPLEJA (alta): índice 4 (2 + 1 + 1).

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Portería y control de acceso | D o H con pase temporal y requisitos previos | G4 a G5 |  |
| Zonas de trabajo en caliente | H con lista de presentes y permiso de trabajo | G5 | L6 aplazada; no sustituye a los planes de emergencia. |
| Espacios confinados | H con vigía y lista de presentes | G5 | Fuera del alcance actual de L6. |
| Oficinas | B o A | G2 |  |

Cuidados: El sistema registra presencia y permisos, no certifica la seguridad de la tarea. Pico temporal: modelo de cobro por pase y por periodo.

### K10. Red de oficinas de un banco con limpieza multicentro y mantenimiento

Un banco contrata limpieza para más de cien oficinas pequeñas y mantenimiento por avisos, con acceso a zonas de caja.

* Empresas y actores: Banco (cliente final); Empresa de limpieza multicentro; Empresa de mantenimiento; Seguridad del banco
* Servicios: Limpieza; Mantenimiento correctivo; Visitas técnicas
* Líneas: L1; L3; L5; L2
* Roles: Operario; Supervisor regional; Dispatcher o call center; Calidad del banco; Seguridad corporativa; Admin del tenant
* Ejes dominantes: E08, E12, E14
* Índice de coordinación: 2 perfiles, varias empresas: índice 2.

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Oficinas y sucursales | C con placa y móvil | G4 |  |
| Zonas restringidas de caja | L5 con pase y autorizante registrado | G4 a G5 |  |
| Servicios centrales | D o C | G3 |  |

Cuidados: Pueden pedir integración con la alarma (modelo F). Los datos del banco no se tratan: solo presencia y evidencia.

### K11. Parque solar o eólico con operación y mantenimiento

Parque renovable en zona rural con técnicos itinerantes, vigilancia remota y contratistas por campaña.

* Empresas y actores: Propietario del parque; Empresa de operación y mantenimiento; Contratistas de campaña
* Servicios: Mantenimiento preventivo y correctivo; Rondas de inspección; Accesos de contratistas
* Líneas: L1; L2; L3; L5
* Roles: Técnico de campo; Jefe de zona; Dispatcher del centro de control; Admin del tenant; Dirección del propietario
* Ejes dominantes: E01, E03, E04, E06
* Índice de coordinación: 3 perfiles y varias empresas: índice 3.

| Zona | Modelo de presencia | Garantía mínima | Nota |
|---|---|---|---|
| Acceso al parque | H o C con pase y firma de entrada | G4 |  |
| Subestación y aerogeneradores | C o H por orden y permiso de trabajo | G4 | Trabajo solitario: L6 aplazada, con aviso de inactividad como mucho. |
| Taller o contenedor de herramientas | C con QR de activos | G3 |  |

Cuidados: Exterior y sin red: etiquetas IP68, manuales descargados y sincronización diferida. Geolocalización solo al fichar.

## 4. Roles y actores

| Rol | Tipo | Qué necesita | Pantallas | Dispositivo | Offline |
|---|---|---|---|---|---|
| Operario | interno | Fichar, ver qué toca hacer en su sede, ejecutar y cerrar tareas con el mínimo de toques. | Toque de entrada y salida con estado claro; Tareas del día con pasos y fotos; Incidencias; Mi registro de jornada (portal del trabajador) | Móvil personal o de empresa, tarjeta en terminal o PDA según el modelo. | Sí: ruta y manuales descargados al inicio. |
| Supervisor | interno | Ver quién está dentro, resolver incidencias y corroborar el trabajo del equipo. | Quién está dentro ahora; Alertas (entrada sin salida, ronda tardía); Revisión de eventos con baja confianza; Aprobar sustituciones; Puente de cuadrilla | Móvil o tablet. | Sí: puede recoger eventos de su cuadrilla por Bluetooth o NFC local (modelo G). |
| Dispatcher o Call Center | interno | Asignar y reasignar trabajo y cubrir ausencias con rapidez. | Mapa o lista de órdenes abiertas; Asignación por habilidad y ubicación declarada; Cobertura de turnos; Chat o aviso al operario | Ordenador y móvil. | Parcial: la central trabaja en línea. |
| Admin del Tenant | interno | Configurar la política de presencia, usuarios, sedes y reglas sin escribir código. | Plantillas de política de presencia; Alta masiva de sedes y trabajadores; Pases temporales; Informes y exportación a la inspección; Auditoría de cambios con vista previa de impacto | Ordenador. | No. |
| SuperAdmin de plataforma | interno | Operar la plataforma, soporte de tenants y kill switch de dispositivos. | Consola de plataforma; Aprovisionamiento de tenants y flags; Revocación de dispositivos; Uso y facturación | Ordenador. | No. |
| Encargado de centro | cliente final | Saber si el servicio contratado se está cumpliendo hoy en su sede. | Resumen del día; Actas de visita; Incidencias abiertas; Quién está en el centro | Móvil o tablet. | No es necesario. |
| Prevención de riesgos | cliente final | Comprobar quién entra a zonas críticas con formación y permisos vigentes. | Lista de presentes por zona; Permisos de trabajo y caducidades; Pase de lista de emergencia; Incidencias de seguridad | Ordenador y móvil. | Pase de lista con vía manual. |
| Calidad | cliente final | Auditar el servicio con evidencia y medir cumplimiento. | Informe por servicio con nivel de garantía; Fotos y actas; Discrepancias y no conformidades; Exportación verificable | Ordenador. | No. |
| Dirección del cliente | cliente final | Visión agregada, coste y riesgo sin entrar en el detalle. | Cuadro de mando por sede; Cumplimiento de niveles de servicio; Alertas críticas; Coste por servicio | Ordenador o móvil. | No. |
| Auditor o inspector temporal | cliente final o autoridad | Verificar registros con acceso temporal y de solo lectura. | Vista de solo lectura por periodo; Verificador de hashes; Exportación de la cadena y del sello externo | Ordenador. | No. |
| Representación de los trabajadores | cliente final o interno | Acceder al registro y a las reglas de jornada que les afectan. | Consulta de políticas y versiones; Registro de jornada agregado; Aceptación del texto informativo | Ordenador. | No. |

### Variaciones por tipo de operación

* **Operario:** limpieza: Lista de zonas y tareas por sede, lectura en voz alta de pasos.; mantenimiento: Orden de servicio con activo, manual y acta.; vigilancia: Ruta de ronda con puntos y ventanas de tiempo.; hostelería: Lista de habitaciones y tiempos agregados, sin ranking individual.; recepción: Registro de visitas y pases.; suplente con pase: Pantalla única con pase de 1 a 24 horas y sin acceso a más datos que su sede.
* **Supervisor:** limpieza: Cuadrante y cobertura por sede.; mantenimiento: Asignación de órdenes y firma de actas.; vigilancia: Seguimiento de rondas y alertas de inactividad.; obra: Lista de presentes por zona y pases del día.
* **Dispatcher o Call Center:** mantenimiento: Tablero de correctivos con prioridad y SLA.; facility integral: Vista por servicio y por empresa.; limpieza: Cobertura de sustituciones, poca asignación dinámica.
* **Admin del Tenant:** multiempresa: Un administrador por empresa y un administrador del tenant principal.; gran cliente: Roles delegados por región o por servicio.
* **SuperAdmin de plataforma:** todos: Sin acceso a datos de negocio salvo soporte registrado en el ledger.
* **Encargado de centro:** hospital: Vista por zona y por servicio.; hotel: Estado de habitaciones y órdenes.; polígono: Rondas realizadas y puntos de control.
* **Prevención de riesgos:** obra: Recurso preventivo con permisos y pases.; industria: Control de parada con contratistas.; hospital: Control de zonas limpias y de riesgo.
* **Calidad:** facility: Cuadro por empresa, sin datos personales ajenos.
* **Dirección del cliente:** red de sedes: Ranking de sedes por cumplimiento, no de personas.
* **Auditor o inspector temporal:** Inspección de trabajo: Paquete de exportación del registro de jornada (4 años en España).; cliente final: Evidencia contractual sin datos personales ajenos.
* **Representación de los trabajadores:** España: Derecho de acceso al registro de jornada (art. 34.9 ET) y a la información previa (LOPDGDD art. 90).

## 5. Variantes por país

Cuadro de alto nivel, no exhaustivo. Cada celda lleva su etiqueta de confianza. Las celdas [NV] están pendientes de leer en fuente oficial.

### España (UE)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Registro diario de jornada obligatorio con hora concreta de inicio y fin, conservado cuatro años y disponible para trabajadores, representantes e Inspección (art. 34.9 ET). Un real decreto de registro digital no está confirmado como publicado: dictamen crítico del Consejo de Estado el 23 de marzo de 2026 y fuentes hasta el 21 de octubre de 2026 sin aprobación, con la aprobación y la fecha sin verificar (falta leer BOE y La Moncloa). | [V] el art. 34.9, [R] el estado del decreto | https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430 |
| Protección de datos de trabajadores | RGPD más LOPDGDD; el empleador es responsable del tratamiento y OpskrOn encargado. Biometría: la guía de la AEPD de 2023 exige justificar el uso de biometría y no admite el consentimiento como base (lectura directa del informe E del panorama competitivo); según fuentes secundarias fue anulada por la Audiencia Nacional el 30 de junio de 2026 por razones formales, y los principios siguen vigentes. | [R] la nota de la sentencia | https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673 (texto de la LOPDGDD leído; la sentencia sale del documento del modelo de presencia) |
| Móvil personal | El art. 87 LOPDGDD obliga a fijar criterios de uso de dispositivos digitales puestos a disposición por el empleador. La jurisprudencia citada en el documento del modelo desaconseja imponer el móvil personal. | [V] | https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673 |
| Geolocalización laboral | Art. 90 LOPDGDD: el empleador puede tratar datos de geolocalización para el control laboral con información previa, expresa, clara e inequívoca a trabajadores y representantes, y con los derechos de acceso, rectificación, limitación y supresión. | [V] | https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673 |
| Firma electrónica | Firma electrónica regulada por eIDAS y la normativa española; el valor probatorio depende del tipo (simple, avanzada, cualificada). | [NV] | Reglamento (UE) 910/2014 (eIDAS) y su revisión de 2024; texto no abierto en esta sesión |
| Idioma y moneda | Español (y lenguas cooficiales); euro. | [R] | sin enlace |
| Radio del hardware | Marcado CE por la directiva de equipos radioeléctricos si el hardware se comercializa con su marca; la etiqueta NFC pasiva no la activa por sí sola, pero un terminal propio sí. | [NV] | Directiva 2014/53/UE de equipos radioeléctricos con marcado CE; texto no abierto en esta sesión |

Falta: Estado del real decreto de registro digital. Texto actual del eIDAS y de la ley española de servicios de confianza. Convenios de limpieza por provincia.

### Francia (UE)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | El empleador debe poder justificar la duración del trabajo; en algunos casos hay que decomptar las horas con sistemas fiables e infalsificables (art. L3171-4 del Código de Trabajo según una fuente secundaria). No se leyó el texto. | [R] | https://cms.law/fr/fra/a-la-une/geolocalisation-et-controle-du-temps-de-travail-rien-n-est-permis-ou-presque |
| Protección de datos de trabajadores | RGPD con la CNIL como autoridad; la CNIL considera excesivas las checadoras con foto en cada fichaje y acepta las que solo guardan día y hora. | [R] | https://cnil.fr/fr/badgeuses-photo-mise-en-demeure-de-plusieurs-employeurs-pour-collecte-excessive-de-donnees |
| Móvil personal | Sin norma específica leída sobre el móvil personal; criterio general de la CNIL: proporcionalidad e información previa. | [NV] | https://cnil.fr/fr/controle-de-lactivite-des-personnes-employees |
| Geolocalización laboral | Conseil d'État (15 de diciembre de 2017) y Cour de cassation: controlar la jornada con geolocalización solo es lícito si no hay otro medio; no se recogen datos fuera del horario. | [R] | https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2017-12-15/403776 |
| Firma electrónica | eIDAS directo. | [NV] | Reglamento (UE) 910/2014 (eIDAS) y su revisión de 2024; texto no abierto en esta sesión |
| Idioma y moneda | Francés; euro. | [R] | sin enlace |
| Radio del hardware | Mismo régimen CE (directiva de equipos radioeléctricos). | [NV] | Directiva 2014/53/UE de equipos radioeléctricos con marcado CE; texto no abierto en esta sesión |

Falta: Texto de los artículos L3171-2 a L3171-4 y D3171-8 en Légifrance. Alcance del consejo social y económico (CSE) como consulta previa.

### Alemania (UE)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | El BAG exigió en 2022 registrar la jornada. La ley que lo concreta es un borrador del Ministerio de Trabajo (junio de 2026) que prevé registro electrónico con umbrales de tamaño; el estado actual no se verificó. | [R] | https://www.haufe.de/oeffentlicher-dienst/personal-tarifrecht/gesetz-zur-erfassung-der-arbeitszeit_144_592420.html |
| Protección de datos de trabajadores | RGPD y BDSG; la codeterminación del consejo de empresa interviene en sistemas de control (el documento del modelo lo recoge). | [NV] | sin enlace |
| Móvil personal | No verificado; práctica general de ofrecer terminal o dispositivo de empresa. | [NV] | sin enlace |
| Geolocalización laboral | Restringida por el RGPD y la codeterminación del consejo de empresa. | [NV] | sin enlace |
| Firma electrónica | eIDAS directo. | [NV] | Reglamento (UE) 910/2014 (eIDAS) y su revisión de 2024; texto no abierto en esta sesión |
| Idioma y moneda | Alemán; euro. | [R] | sin enlace |
| Radio del hardware | Marcado CE (directiva de equipos radioeléctricos). | [NV] | Directiva 2014/53/UE de equipos radioeléctricos con marcado CE; texto no abierto en esta sesión |

Falta: Estado del proyecto de ley de registro de jornada. BDSG y alcance de la codeterminación.

### Italia (UE)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Registro de jornada con obligaciones de la legislación laboral italiana; no se verificó el texto. | [NV] | sin enlace |
| Protección de datos de trabajadores | RGPD y el Garante para la protección de datos personales; el art. 4 del Statuto dei Lavoratori limita los controles a distancia. | [R] | https://www.agendadigitale.eu/sicurezza/privacy/controlli-a-distanza-sui-lavoratori-come-farli-legalmente/ |
| Móvil personal | Los instrumentos de registro de presencia entran en el apartado 2 del art. 4 sin acuerdo sindical; un móvil que controla de forma continua entra en el apartado 1, con acuerdo sindical o autorización de la inspección. | [R] | https://www.pmi.it/impresa/normativa/470228/geolocalizzazione-dipendenti-smart-working-timbratura.html |
| Geolocalización laboral | Geolocalización continua prohibida; una sentencia de primera instancia de julio de 2026 aceptó la geolocalización puntual al fichar. No hay doctrina de Casación en lo encontrado. | [R] | https://www.pmi.it/impresa/normativa/470228/geolocalizzazione-dipendenti-smart-working-timbratura.html |
| Firma electrónica | eIDAS directo. | [NV] | Reglamento (UE) 910/2014 (eIDAS) y su revisión de 2024; texto no abierto en esta sesión |
| Idioma y moneda | Italiano; euro. | [R] | sin enlace |
| Radio del hardware | Marcado CE (directiva de equipos radioeléctricos). | [NV] | Directiva 2014/53/UE de equipos radioeléctricos con marcado CE; texto no abierto en esta sesión |

Falta: Texto del art. 4 del Statuto leído en fuente oficial. Decisión del Garante de mayo de 2026 sobre geolocalización.

### Portugal (UE)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | El art. 202 del Código del Trabajo trata el registro del tiempo de trabajo; el texto no se leyó. | [NV] | sin enlace |
| Protección de datos de trabajadores | RGPD, Ley 58/2019 y la CNPD; el art. 20 del Código del Trabajo prohíbe la vigilancia a distancia para controlar el rendimiento profesional. | [R] | https://www.legiscope.com/blog/geolocalizacao-viaturas-trabalho-portugal.html |
| Móvil personal | No verificado. | [NV] | sin enlace |
| Geolocalización laboral | La CNPD considera excesiva la geolocalización de vehículos fuera del horario de trabajo (sentencia del Tribunal de la Relación de Lisboa de 2025). | [R] | https://diariodarepublica.pt/dr/detalhe/acordao/2286-2025-929768875 |
| Firma electrónica | eIDAS directo. | [NV] | Reglamento (UE) 910/2014 (eIDAS) y su revisión de 2024; texto no abierto en esta sesión |
| Idioma y moneda | Portugués; euro. | [R] | sin enlace |
| Radio del hardware | Marcado CE (directiva de equipos radioeléctricos). | [NV] | Directiva 2014/53/UE de equipos radioeléctricos con marcado CE; texto no abierto en esta sesión |

Falta: Texto del art. 202 y de la deliberación de la CNPD sobre control de asiduidad.

### Reino Unido (No UE)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Las Working Time Regulations exigen mantener registros suficientes para demostrar el cumplimiento de los límites; no se verificó el texto en esta sesión. | [NV] | https://www.legislation.gov.uk |
| Protección de datos de trabajadores | UK GDPR y la ICO; guía de monitorización de trabajadores de octubre de 2023. Orden a Serco Leisure en febrero de 2024 de dejar de usar reconocimiento facial y huella para el control de asistencia. | [R] | https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/employment/monitoring-workers/can-we-use-biometric-data-for-time-and-attendance-control-and-monitoring/ |
| Móvil personal | Sin norma específica; la ICO exige alternativa al sistema biométrico y transparencia. | [R] | https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/02/ico-orders-serco-leisure-to-stop-using-facial-recognition-technology/ |
| Geolocalización laboral | Monitorización proporcionada y comunicada; sin norma específica de geolocalización leída. | [R] | https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2023/10/ico-publishes-guidance-to-ensure-lawful-monitoring-in-the-workplace |
| Firma electrónica | Electronic Communications Act 2000 y UK eIDAS; no se verificó. | [NV] | sin enlace |
| Idioma y moneda | Inglés; libra esterlina. | [R] | sin enlace |
| Radio del hardware | Radio Equipment Regulations 2017 con marcado UKCA o CE según el periodo; no se verificó. | [NV] | sin enlace |

Falta: Working Time Regulations y registros. Marcado UKCA actual.

### México (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | La reforma laboral incorpora de forma gradual el registro electrónico de jornada según una fuente de proveedor; no se confirmó el texto ni las fechas. NOM-035 sobre riesgos psicosociales aplica a todos los centros. | [R] | https://www.cegid.com/lat/mx/nueva-reforma-laboral-mexico/registro-electronico-de-jornada-laboral/ |
| Protección de datos de trabajadores | LFPDPPP para particulares; no se confirmó si hubo una nueva ley en 2025. | [NV] | sin enlace |
| Móvil personal | Sin información verificada. | [NV] | sin enlace |
| Geolocalización laboral | Sin información verificada. | [NV] | sin enlace |
| Firma electrónica | Ley de Firma Electrónica Avanzada y Código de Comercio; no se verificó. | [NV] | sin enlace |
| Idioma y moneda | Español; peso mexicano. | [R] | sin enlace |
| Radio del hardware | Homologación del organismo regulador de telecomunicaciones; no se verificó el organismo vigente tras las reformas. | [NV] | sin enlace |

Falta: Estado actual del registro electrónico de jornada. Nueva ley de datos personales. Radio: organismo y trámite.

### Colombia (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Ley 2101 de 2021 reduce la jornada semanal de 48 a 42 horas de forma gradual (hitos de julio de 2023 y 2024 confirmados por fuente secundaria; meta de 42 horas hacia 2026). No se confirmó un registro de jornada digital obligatorio. | [R] | https://funcionpublica.gov.co/eva/gestornormativo/norma.php?i=166506 |
| Protección de datos de trabajadores | Ley 1581 de 2012 y la Superintendencia de Industria y Comercio; no se verificó en esta sesión. | [NV] | sin enlace |
| Móvil personal | Sin información verificada. | [NV] | sin enlace |
| Geolocalización laboral | Sin información verificada. | [NV] | sin enlace |
| Firma electrónica | Ley 527 de 1999 de mensajes de datos y firmas digitales; no se verificó. | [NV] | sin enlace |
| Idioma y moneda | Español; peso colombiano. | [R] | sin enlace |
| Radio del hardware | Homologación por el organismo regulador; no se verificó. | [NV] | sin enlace |

Falta: Registro de jornada digital. Datos personales, geolocalización y firma: leer la ley. Radio.

### Chile (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Resolución Exenta 38 de la Dirección del Trabajo, vigente desde el 9 de mayo de 2024: los sistemas electrónicos de registro deben estar autorizados tras certificación de un tercero independiente. No certifica la DT. | [R] | https://www.bcn.cl/leychile/navegar?i=1203415 |
| Protección de datos de trabajadores | Ley 19.628 y su reforma; no se verificó en esta sesión. | [NV] | sin enlace |
| Móvil personal | Sin información verificada. | [NV] | sin enlace |
| Geolocalización laboral | Sin información verificada. | [NV] | sin enlace |
| Firma electrónica | Ley 19.799 sobre documentos electrónicos y firma; no se verificó. | [NV] | sin enlace |
| Idioma y moneda | Español; peso chileno. | [R] | sin enlace |
| Radio del hardware | Subtel; no se verificó. | [NV] | sin enlace |

Falta: Requisitos técnicos exactos de la Resolución 38 (hash).

### Perú (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | El D.S. 004-2006-TR obliga a llevar registro de asistencia con hora de ingreso y salida, físico o digital; conservación de cinco años; SUNAFIL sanciona su falta (numeral 25.19 del RLGIT según fuente secundaria). | [R] | https://elperuano.pe/noticia/227861-sunafil-desarrollan-alcances-de-obligacion-de-contar-con-registro-de-asistencia |
| Protección de datos de trabajadores | Ley 29733 y la Autoridad Nacional de Protección de Datos Personales; no se confirmó una ley nueva. | [R] | https://www.geovictoria.com/pe/servicios/control-de-asistencia/ |
| Móvil personal | Sin información verificada. | [NV] | sin enlace |
| Geolocalización laboral | Sin información verificada; las fuentes encontradas son de proveedores. | [NV] | sin enlace |
| Firma electrónica | Ley 27269 de firmas y certificados digitales; no se verificó. | [NV] | sin enlace |
| Idioma y moneda | Español; sol peruano. | [R] | sin enlace |
| Radio del hardware | MTC; no se verificó. | [NV] | sin enlace |

Falta: Límites a la geolocalización. Radio: trámite en el MTC.

### Argentina (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Ley 11.544 de jornada; una fuente de despacho legal señala que la Ley de Modernización Laboral adecúa las formas de registro al entorno digital. No se leyó el texto. | [R] | https://www.marval.com/Publicacion/modernizacion-en-los-sistemas-de-registro-de-trabajadores-17552 |
| Protección de datos de trabajadores | Ley 25.326; la geolocalización en celulares personales con datos masivos sin necesidad funcional es problemática según una guía doctrinaria. | [R] | https://abogados.com.ar/geolocalizacion-de-trabajadores/30753 |
| Móvil personal | Un juez suspendió en mayo de 2026 el control de asistencia por geolocalización de empleados públicos porteños por exigir teléfonos personales sin norma que lo imponga. | [R] | https://www.diarioconstitucional.cl/2026/05/28/justicia-argentina-suspende-control-de-asistencia-de-funcionarios-publicos-mediante-geolocalizacion/ |
| Geolocalización laboral | Restringida por proporcionalidad y por la Ley 25.326. | [R] | https://abogados.com.ar/geolocalizacion-de-trabajadores/30753 |
| Firma electrónica | Ley 25.506 de firma digital; no se verificó. | [NV] | sin enlace |
| Idioma y moneda | Español; peso argentino. | [R] | sin enlace |
| Radio del hardware | ENACOM; no se verificó. | [NV] | sin enlace |

Falta: Texto vigente tras el Decreto 407/2026. Firma digital y radio.

### Brasil (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | Portaria MTP 671/2021: el REP-P es un programa que puede ser una aplicación; requiere registro de software en el INPI y cumplir el Anexo IX, sin autorización previa del ministerio. Las fuentes de prensa añaden identificación inequívoca, geolocalización y imposibilidad de alteración, sin confirmar en el anexo. | [V parcial] | https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/inspecao-do-trabalho/fiscalizacao-do-trabalho/Perguntas%20e%20Respostas%20REP |
| Protección de datos de trabajadores | LGPD y la ANPD; no se verificó en esta sesión. | [NV] | sin enlace |
| Móvil personal | Sin información verificada. | [NV] | sin enlace |
| Geolocalización laboral | La portaria exige geolocalización según fuentes de prensa; no se verificó en el anexo. | [R] | https://revistaoeste.com/variedades/bater-ponto-pelo-celular-e-permitido-o-detalhe-crucial/ |
| Firma electrónica | ICP-Brasil para firmas cualificadas; los detalles de firma del REP-P no se verificaron. | [NV] | sin enlace |
| Idioma y moneda | Portugués; real brasileño. | [R] | sin enlace |
| Radio del hardware | Homologación de la Anatel; no se verificó. | [NV] | https://www.gov.br/anatel |

Falta: Detalles de firma del REP-P (CAdES, ICP-Brasil). LGPD y Anatel.

### Estados Unidos (América)

| Aspecto | Hallazgo | Confianza | Fuente |
|---|---|---|---|
| Registro de jornada | FLSA: conservar tres años los registros de nómina; no se verificó el texto de 29 CFR 516 en esta sesión. Hay leyes estatales de jornada y descansos distintas por estado. | [NV] | https://www.dol.gov |
| Protección de datos de trabajadores | Sin ley federal general; BIPA de Illinois regula la biometría laboral con daños de 1.000 o 5.000 dólares por persona tras la enmienda de 2024, retroactiva según el Séptimo Circuito (abril de 2026). Cada estado tiene su ley. | [R] | https://www.faegredrinker.com/en/insights/publications/2024/8/illinois-governor-signs-law-that-limits-damages-recoverable-under-the-biometric-information-privacy-act |
| Móvil personal | Normas estatales variables; no verificado. | [NV] | sin enlace |
| Geolocalización laboral | Normas estatales variables; no verificado. | [NV] | sin enlace |
| Firma electrónica | ESIGN y UETA reconocen la firma electrónica; no verificado en esta sesión. | [NV] | sin enlace |
| Idioma y moneda | Inglés (y español en algunos estados); dólar. | [R] | sin enlace |
| Radio del hardware | Parte 15 de la FCC para dispositivos con radio; no se verificó. | [NV] | https://www.fcc.gov |

Falta: Registro de jornada por estado. Leyes estatales de datos personales y geolocalización. FCC y UETA.

### Fuentes consultadas y límites

* [V] BOE: Estatuto de los Trabajadores (RDLeg 2/2015), art. 34.9 (https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430). Leído con curl; texto del apartado 9 confirmado.
* [V] BOE: LOPDGDD (LO 3/2018), arts. 87, 90 y 91 (https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673). Leído con curl.
* [NV] EUR-Lex: eIDAS, RED, RGPD (https://eur-lex.europa.eu). Las tres URL consultadas devolvieron HTTP 202 sin contenido; no se pudo leer.
* [NV] AEPD: guía de relaciones laborales (https://www.aepd.es). La descarga devolvió HTTP 503.
* [R] WebSearch (secundario) . Búsquedas web para Alemania, Brasil, México, Colombia, Chile, Perú, Argentina, Francia, Italia, Portugal, Reino Unido y Estados Unidos. Solo resúmenes; no se abrieron los textos oficiales.

## 6. Preguntas de descubrimiento para el comercial

| N.º | Pregunta | Ejes | Qué decide | Señal de alerta |
|---|---|---|---|---|
| 1 | ¿Cuántas sedes atienden y cuántas personas hay a la vez en la más grande y en la más pequeña? | E02, E12 | Modelo por sede (C o D) y configuración en tres niveles. | Más de 20 personas en una sede: terminal o PDA. Más de 10 sedes: alta masiva. |
| 2 | ¿Una persona pasa por más de una sede en un día? ¿Cuántas y con qué ruta? | E01 | Presencia por sede o por orden y regla de desplazamiento. | Más de 4 sedes por jornada: presencia por orden de servicio. |
| 3 | ¿Qué servicios distintos conviven en una misma sede y quién los presta? | E17, E10 | Si es operación combinada y cuántos perfiles hay. | Dos o más empresas: pedir contratos y quién es responsable de los datos de cada una. |
| 4 | ¿Qué móvil usan hoy los trabajadores y estarían dispuestos a usar el suyo para fichar? ¿Hay quien no tenga? | E05 | Modelo C frente a D o H y alternativa al móvil personal. | Mezcla con iPhone: aclarar el nivel de garantía real en iPhone. |
| 5 | ¿Hay cobertura estable en los puntos donde se ficha o se hacen las tareas? ¿Hay sótanos, exteriores o naves? | E03, E04 | Peso de la cola offline, modelo E y etiquetas IP68. | Sin red habitual: no vender B (QR rotativo) como solución. |
| 6 | ¿Qué riesgos tiene la tarea y existe trabajo solitario, alturas o espacios confinados? | E06 | Si hace falta L6 (hoy aplazada) y si OpskrOn solo registra presencia. | Riesgo alto: aclarar por escrito que no es un sistema de alarma. |
| 7 | ¿Qué convenio o regulación sectorial aplica y qué sanciones han tenido por jornada o por prevención? | E07 | Reglas versionadas, avisos orientativos y revisión jurídica. | Sector regulado: pedir el convenio y la última inspección. |
| 8 | ¿Qué le exige su cliente final: informe mensual, actas con fotos o evidencia auditable con penalizaciones? | E08, E14 | Nivel de garantía (G2 a G5) y vista de auditor. | Penalizaciones por SLA: evidencia y sello externo. |
| 9 | ¿Qué porcentaje de plantilla cambia en un año y cuántas suplencias de último minuto hay a la semana? | E09, E11 | Pases temporales, alta masiva y cobro por trabajador activo. | Más del 50 %: tarjetas de pase y regla de cobro. |
| 10 | ¿Cuáles son sus turnos: fijos, rotativos o 24 horas con noche? | E11 | Si necesita L4 y reglas de descanso. | 24 horas con guardias: cuadrante con notificaciones. |
| 11 | ¿Se tratan datos de terceros (visitantes, residentes, pacientes, menores) o de salud? | E13 | Evaluación de impacto, retención y minimización. | Datos de salud o menores: aplazar la activación hasta tener revisión jurídica. |
| 12 | ¿Dónde hay más incentivo a manipular horas: en los trabajadores, en el prestador o en el cliente final? | E14 | Reglas de anomalía y corroboración externa. | Facturación por horas presenciales: G4 como mínimo. |
| 13 | ¿Qué sistemas usan hoy: papel, hojas de cálculo, nóminas, ERP o CAFM? ¿Quién los mantiene? | E15 | Acompañamiento de implantación e integraciones. | Papel y WhatsApp: formación presencial y soporte reforzado. |
| 14 | ¿Cuánto pagan hoy al mes por sede y por trabajador en sistemas de control de presencia? | E16 | Qué paquete es viable (Liviano, Reforzado o Crítico) y si hay hardware de alquiler. | Menos de unos 15 euros por sede: solo L1 sin hardware. |
| 15 | ¿Con quién tenemos que hablar en la empresa, la representación de los trabajadores y su cliente final antes de empezar? | E07, E08, E10 | Consulta previa a la representación, información a trabajadores y contratos de encargo. | No hay interlocutor para la representación: no arrancar el piloto. |

## 7. Dudas y pendientes

* Los umbrales de puntos (10 y 23), los pesos de los ejes y el índice de coordinación son propuesta de diseño propia y no están calibrados con casos reales. Conviene probarlos con tres o cuatro clientes del piloto y ajustarlos.
* Los umbrales de personas por sede, de recambio de plantilla y de presupuesto por sede son propuesta y salen de los precios orientativos del plan, aún sin validar con clientes.
* La asignación de modelos de presencia a zonas en los casos combinados es hipótesis de diseño. Los modelos E (ancla local) y F (señales del cliente) no están en la primera ronda del plan.
* La línea L6 está aplazada; donde un caso la pediría se anota el hueco y no se promete.
* Quedan sin verificar en fuente oficial todos los datos legales salvo el art. 34.9 del Estatuto de los Trabajadores y los arts. 87, 90 y 91 de la LOPDGDD. EUR-Lex devolvió respuesta vacía y la AEPD un error 503.
* Para Colombia, México, Perú, Argentina, Chile, Estados Unidos y Brasil casi toda la columna de protección de datos, firma y radio es [NV]. El plan ya listaba Colombia, México, Argentina y Portugal como mercados sin investigar a fondo.
* El estado del real decreto español de registro digital y del proyecto alemán de registro de jornada no se pudo confirmar a 21 de noviembre de 2026.
* Este documento no es asesoramiento jurídico: cada país necesita revisión de un abogado local antes de vender allí.
