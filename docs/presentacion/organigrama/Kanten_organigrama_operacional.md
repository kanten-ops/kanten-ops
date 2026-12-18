# Organigrama operacional de OpskrOn

Versión 0.1, borrador para decisión, 24 de noviembre de 2026. OpskrOn no tiene clientes, ni código en producción, ni equipo humano más allá del propietario. Este documento diseña la organización que hace falta para implantar, gestionar, controlar y dar soporte al servicio, y la reparte en tres fases para que crezca sin fingir un tamaño que todavía no existe. No es asesoramiento jurídico ni laboral. Nómina, finanzas y contabilidad quedan fuera: la administración y la gestoría aparecen solo como frontera externa, sin importes ni sueldos.

## 0. Cómo leer este documento

Cada dato lleva una marca de confianza, con el mismo significado que en el resto del repositorio.

* **[V]** leído en la fuente oficial o primaria durante la preparación de este documento.
* **[R]** fuente secundaria o dato de otro documento del repositorio que no se ha releído aquí.
* **[NV]** no verificado o propuesta. Todos los tiempos, cadencias y umbrales organizativos de este documento son propuestas **[NV]** hasta que el piloto los mida.

En el organigrama, cada rol indica quién lo cubre: **P** una persona, **A** un agente de IA con revisión y **E** un especialista externo. Un rol puede combinar varias letras.

**Fuentes leídas.** CLAUDE.md, el plan de negocio y producto (sin lo financiero), el modelo de reporte de acceso seguro, el catálogo de reutilización y el inventario de recursos de la sesión, los documentos 03 y 04 de los seis paquetes de línea y la puerta de activación de L6, la guía de instalación y el documento de garantía, soporte y normativa del modelo C, y las auditorías A, B, C, D y F. Lo normativo que se cita sobre prevención de riesgos laborales, coordinación de actividades y subcontratación se ha leído en los textos consolidados del BOE el 24 de noviembre de 2026, y el texto del RGPD en su publicación en el Diario Oficial de la Unión Europea alojada en boe.es. El anexo A lista cada norma con su marca.

## Resumen

1. **La organización se diseña alrededor de una regla: el agente propone y la persona aprueba.** Los agentes de IA construyen y revisan con rapidez, pero ninguna decisión de seguridad, legal o de riesgo la toma un agente. Esa regla ordena todo lo demás.
2. **Hoy hay una persona y veinte funciones.** El propietario conoce el campo y decide el negocio, pero no es programador ni ingeniero. La Fase 0 se sostiene con agentes bajo revisión y especialistas externos, y el organigrama declara la carencia que eso crea: nadie con perfil técnico aprueba las piezas críticas.
3. **La Fase 1 necesita personas concretas, pocas y con nombre de rol.** Un responsable técnico con acceso a producción, una persona de producto y cliente, una persona de instalación y soporte de primer nivel, y asesores externos, que es el mínimo que recomienda la auditoría de operaciones **[R]**. Los roles de instalación, soporte y logística escalan con los centros activos, no con el número de clientes.
4. **Lo crítico lo firman dos personas.** Claves maestras, acceso a producción, revocaciones masivas, activación de módulos y notificación de brechas exigen una segunda persona, y la segunda persona no puede ser un agente.
5. **El mayor riesgo organizativo es el interno.** El modelo de presencia deja abierta la manipulación por alguien de OpskrOn en los grados bajos, y solo se cierra con procesos: doble control, registro de las acciones del SuperAdmin, entornos separados y reglas escritas para los agentes. Las secciones 7 y 9 las desarrollan.
6. **Lo que falta es más grave que lo que hay.** No existe entidad jurídica, ni contratos, ni seguro, ni procedimiento de brechas, ni política de claves, ni servicio de prevención. La sección 10 ordena las carencias y las decisiones abiertas.

## 1. Principios de diseño

**Separación de funciones.** Quien produce una pieza no la aprueba, y quien aprueba un acceso no se lo concede a sí mismo. El plan de pruebas y la puerta de activación de L6 ya lo exigen: una condición se marca como cumplida solo cuando la firma quien no produjo la evidencia. El organigrama extiende esa regla a toda la empresa. El desarrollo lo hacen agentes, la calidad la firma otra persona, la seguridad la revisa un tercer rol y la dirección aprueba lo que obliga a la empresa.

**Mínimo privilegio.** Cada persona y cada agente recibe solo el acceso que necesita para su tarea, con identidad propia y caducidad. El SuperAdmin de plataforma no tiene política de lectura sobre las tablas de negocio, y el soporte que necesita ver datos de un cliente abre un acceso con motivo, ticket y consentimiento del administrador, que queda en el libro. Los agentes no tocan producción ni secretos.

**Dos personas en lo crítico.** Se aplica a la custodia de claves maestras, al acceso a producción, a la activación de módulos con riesgo (L5 y L6 con doble aprobación del flag), a la aprobación de cambios en RLS, libro de eventos, criptografía y autenticación, y a la comunicación de una brecha. La segunda persona es siempre un humano. Con un equipo pequeño, la segunda persona puede ser el propietario o un especialista externo contratado para ello.

**La persona aprueba y el agente propone.** Un agente redacta, programa, prueba, analiza y sugiere, y su salida se revisa antes de usarla (CLAUDE.md, sección 9). Ningún agente aprueba su propio trabajo ni el de otro agente en lo crítico, ni cierra una puerta, ni activa un flag, ni notifica una brecha, ni firma un contrato. La revisión de un agente por otro agente es una señal útil y nunca sustituye a la aprobación humana.

**La decisión antes que la ejecución.** Una decisión de arquitectura o de operación se registra antes de implementarse y lleva el nombre de la persona que la aprueba, su fecha y su estado. Es la regla de CLAUDE.md, y la auditoría de coherencia la señala como el documento que más falta **[R]**.

**Crecer con los centros, no con los clientes.** El trabajo de instalar, atender y reponer depende de cuántos centros hay activos y de cuántas visitas exigen. Dimensionar por número de clientes engaña, porque un cliente de diez centros pequeños y uno de cuarenta cargan de forma muy distinta al equipo de campo. La auditoría de operaciones lo recomienda así **[R]**.

**Lo externo se nombra y se acota.** Abogado, protección de datos, propiedad industrial, pruebas de intrusión, instaladores, servicio de prevención y gestoría son especialistas externos con encargo escrito. OpskrOn no les delega la decisión, les pide dictamen. Un dictamen que no existe no se da por obtenido.

**Honestidad sobre el tamaño.** Un organigrama no sirve si describe una empresa mayor que la real. Cada rol de la sección 2 dice quién lo cubre hoy, y donde la cobertura es débil el documento lo marca como carencia en lugar de repartir una responsabilidad sobre quien no puede ejercerla.

## 2. Organigrama funcional en tres fases

### 2.1 Las fases

| Fase | Qué es | Quién trabaja | Puerta de entrada |
|---|---|---|---|
| **Fase 0, diseño (hoy)** | Sin clientes ni código en producción. Se decide, se documenta y se construye la base bajo revisión. | El propietario, agentes de IA especializados con revisión y especialistas externos contratados por encargo. | Esta es la situación de partida. |
| **Fase 1, piloto con clientes controlados** | De tres a cinco pilotos de diez a cuarenta centros durante ocho a doce semanas **[R, plan]**. Hay datos reales de trabajadores. | Se incorporan las primeras personas con rol propio: responsable técnico, producto y cliente, instalación y soporte, más asesores. | Los requisitos previos del primer cliente de pago convertidos en una lista comprobable: términos y encargo de tratamiento revisados, kit de cumplimiento, política de conservación, plan de brechas, alojamiento en la UE con lista de subencargados, seguro, facturación cerrada, biometría y visión desactivadas, L6 sin activar. Los firma una persona. |
| **Fase 2, operación estable** | Venta repetible. Hay un procedimiento que alguien distinto del fundador puede ejecutar en cada instalación. | Equipo ampliado en instalación, soporte y logística según los centros activos, con externos para canal y residuos. | Criterio de éxito del piloto: dos de tres pilotos con más del 80 % de adopción semanal y al menos uno dispuesto a pagar **[S, plan]**, más el procedimiento ejecutable sin el fundador **[R, auditoría C]**. |

### 2.2 Organigrama

![Organigrama funcional de OpskrOn por fases](diagramas/organigrama_funcional_por_fases.svg)

El organigrama es funcional, no jerárquico por personas: una misma persona puede cubrir varios roles en la Fase 1, siempre que no viole la separación de funciones. Lo que no puede hacer una misma persona es producir y aprobar la misma pieza crítica, ni custodiar sola una clave maestra.

### 2.3 Cobertura de cada rol por fase

| Código | Rol | Fase 0, diseño | Fase 1, piloto | Fase 2, operación estable |
|---|---|---|---|---|
| DIR | Dirección general (propietario) | persona | persona | persona |
| PRD | Producto | persona + agente | persona + agente | persona + agente |
| IMP | Implantación y éxito de cliente | sin rol | persona | persona |
| COM | Comercial y alianzas | persona | persona | persona + externo |
| ARQ | Arquitectura y responsable técnico | agente + externo | persona + agente | persona + agente |
| DAT | Datos y servidor | agente | agente | agente |
| WEB | Web y app instalable (PWA) | agente | agente | agente |
| MOV | Móvil, NFC y herramienta de provisión | agente | agente | agente |
| SEG | Seguridad de la información | persona + agente + externo | persona + agente + externo | persona + agente + externo |
| DPD | Protección de datos (DPD) | externo + agente | externo + agente | externo + agente |
| QA | Calidad y pruebas | agente | persona + agente | persona + agente |
| INS | Instalación en campo | sin rol | persona + externo | persona + externo |
| LOG | Logística y almacén de equipos | sin rol | persona | persona |
| CIC | Ciclo de vida y devoluciones | agente | persona + agente | persona + externo |
| N1 | Soporte N1 | sin rol | persona | persona |
| N2 | Soporte N2 | sin rol | persona + agente | persona + agente |
| N3 | Soporte N3 (ingeniería) | sin rol | persona + agente | persona + agente |
| GRD | Guardia (revocación, brechas, L6) | sin rol | persona | persona |
| PER | Gestión de personas y prevención | sin rol | persona + externo | persona + externo |
| LEG | Legal y cumplimiento externos | externo | externo | externo |

**Lectura de la tabla.** En la Fase 0 solo existen personas en dirección, producto, comercial y en la designación provisional de seguridad. Todo lo técnico lo hacen agentes. La Fase 1 es el salto: aparecen un responsable técnico humano, la persona de producto y cliente dedicada, la persona de instalación y soporte, la guardia y la gestión de personas con prevención. En la Fase 2 el soporte, la instalación y la logística crecen con los centros, y el canal comercial se abre a socios externos con contrato.

### 2.4 Qué cubre una persona, un agente y un externo

| Cubre una persona | Cubre un agente de IA con revisión | Es un especialista externo |
|---|---|---|
| Dirección, firma y riesgo. Producto y cliente. Responsable técnico con acceso a producción. Responsable de seguridad y su segunda persona. Instalación, soporte N1, guardia, logística. Firma de la aceptación de calidad. Gestión de personas. | Programación de datos y servidor, web y app instalable, móvil y NFC. Redacción de pruebas, análisis estáticos y rondas informativas. Borradores de documentos, notas de descubrimiento, kits de cumplimiento, propuestas de decisión. Diagnóstico de tickets con metadatos y propuesta de arreglo en N3. | Abogado mercantil, laboral y de datos. Delegado de protección de datos o consultor de datos. Agente de propiedad industrial. Pruebas de intrusión externas. Servicio de prevención ajeno. Corredor de seguros. Asesor fiscal y gestoría. Instaladores con contrato. Laboratorio si se marca hardware propio. |

Una función que hoy cubre solo un agente y que mañana exige persona lleva su nota en la ficha de rol.

### 2.5 Delegado de protección de datos

El RGPD obliga al responsable y al encargado a designar un delegado cuando su actividad principal consista en una observación habitual y sistemática de interesados a gran escala, o en el tratamiento a gran escala de categorías especiales de datos (art. 37.1, **[V]**). Con muchos trabajadores de clientes fichando cada día, OpskrOn puede quedar dentro del primer supuesto, y la valoración la debe hacer un abogado de datos **[NV]**. El organigrama lo trata como función externa desde la Fase 0: aunque no fuera obligatorio, el RGPD permite designarlo de forma voluntaria (art. 37.4, **[V]**), y el contrato de encargo, la evaluación de impacto propia y el registro de actividades del encargado necesitan una persona cualificada que los firme.

## 3. Fichas de rol

Cada ficha resume el propósito, las responsabilidades, lo que el rol decide y lo que no decide, las competencias, las herramientas, las relaciones y el reparto con los agentes de IA. Las herramientas son las del catálogo de reutilización y del inventario de recursos de la sesión. Donde la herramienta aún no se ha elegido, la ficha lo dice.

### 3.1 DIR, Dirección general (propietario)

| Campo | Contenido |
|---|---|
| Propósito | Conocer el campo, fijar el rumbo y responder de lo que obliga a la empresa. |
| Responsabilidades | Aprobar alcance, líneas, mercado inicial y puertas de módulo. Firmar contratos. Designar por escrito a los responsables de seguridad, protección de datos, soporte, instalación y guardia. Ser la segunda llave en claves y accesos críticos. Contratar y dirigir a los especialistas externos. Aprobar qué se comunica a un cliente o a una autoridad tras una brecha. |
| Decide | Riesgo aceptable, contratación de personas y externos, pausa o retirada de un módulo, precios como hipótesis, lo que se promete en público tras el dictamen del abogado. |
| No decide | No aprueba solo cambios en RLS, libro de eventos, criptografía, autenticación ni claves, que exigen al responsable técnico y al de seguridad. No opera con credenciales de producción. No salta el registro de decisiones. |
| Competencias | Conocimiento del sector de limpieza y facility, criterio de riesgo y capacidad de leer resúmenes técnicos con ayuda de externos. No se exige perfil técnico, y por eso depende de ARQ y SEG. |
| Herramientas | Registro de decisiones, documentos y firma (Google Workspace, DocuSign en conexión), tablero de tareas (Linear). |
| Relaciones | Con PRD a diario. Con SEG y ARQ en el comité de producto y riesgo. Con LEG, DPD y el corredor de seguros en cada puerta. |
| Agente de IA | Resumir informes, preparar paquetes de decisión con alternativas, vigilar plazos externos como VeriFactu y el calendario de reglamentos. |
| Exige persona | Toda aprobación, toda firma, la custodia de una llave de claves, la decisión de notificar una brecha. |

### 3.2 PRD, Producto

| Campo | Contenido |
|---|---|
| Propósito | Traducir el campo en producto y mantener el alcance, las promesas y la hoja de ruta bajo control. |
| Responsabilidades | Mantener las seis líneas y sus puertas. Vigilar que los mensajes comerciales hablen de evidencia con nivel de garantía y no de prueba absoluta. Llevar el registro de decisiones. Decidir pausa de tenant. Aprobar altas de cliente y bajas. Validar textos de interfaz con usuarios. |
| Decide | Prioridad y alcance dentro del plan aprobado, plantillas estándar de política, textos de producto, pausa de un tenant por causas previstas. |
| No decide | Activar L6, cambiar precios sin aprobación de DIR, prometer un tiempo de respuesta o un SLA, aceptar un cambio de arquitectura. |
| Competencias | Producto B2B con operaciones de campo, lenguaje llano, criterio de riesgo. |
| Herramientas | Linear, documentos del repositorio, registro de decisiones. |
| Relaciones | DIR, ARQ, IMP, COM, LEG. |
| Agente de IA | Redactar especificaciones, glosario, fichas, notas de descubrimiento y borradores de pruebas de aceptación. |
| Exige persona | Aceptar un alcance, cerrar una puerta de producto con evidencia firmada por otro, decidir una pausa. En la Fase 0 la ejerce el propietario. |

### 3.3 IMP, Implantación y éxito de cliente

| Campo | Contenido |
|---|---|
| Propósito | Llevar al cliente de la firma al primer fichaje válido de su última sede y mantenerlo activo. |
| Responsabilidades | Cualificar con el marco de dimensiones, preparar la oferta, coordinar contrato y kit de cumplimiento, acompañar el alta, la formación y la primera semana, hacer las revisiones de 30 y 90 días y medir el tiempo hasta activar. |
| Decide | La secuencia concreta de la implantación de un cliente y los ajustes de configuración dentro de la plantilla elegida. |
| No decide | Excepciones contractuales, cambios de alcance, activación de un módulo con riesgo, condiciones de garantía. |
| Competencias | Gestión de proyectos con clientes pequeños y multicentro, formación a supervisores, lenguaje llano. |
| Herramientas | Linear para el plan del cliente, herramienta de atención por elegir, correo con Resend, guías del paquete de línea. |
| Relaciones | PRD, CAM, SOP, DPD (kit del cliente), el administrador del cliente. |
| Agente de IA | Preparar el plan de implantación, el informe de la primera semana y el informe de 30 días a partir de métricas sin datos personales. |
| Exige persona | La relación con el cliente, la formación presencial, la verificación de que el cliente publicó el texto informativo y consultó a la representación. |

### 3.4 COM, Comercial y alianzas

| Campo | Contenido |
|---|---|
| Propósito | Encontrar clientes del segmento inicial y, tras los pilotos, abrir canal con socios que respeten los límites de promesa. |
| Responsabilidades | Venta directa los primeros seis meses **[R, plan]**, después gestorías y un integrador de seguridad. Mantener la lista de mensajes permitidos y prohibidos. Elegir con el asesor el modelo de canal. |
| Decide | A qué clientes del segmento se oferta y con qué paquete. |
| No decide | Precios fuera del plan, descuentos fuera del tope, promesas de cumplimiento legal o de prueba absoluta, contratos de canal sin revisión. |
| Competencias | Venta B2B al sector de limpieza y mantenimiento, conocimiento del convenio y del registro de jornada. |
| Herramientas | Documentación comercial por crear, correo, hojas de cálculo. |
| Relaciones | DIR, PRD, IMP, LEG. |
| Agente de IA | Preparar fichas, propuestas tipo y comprobar los textos frente a la lista de términos prohibidos. |
| Exige persona | Toda conversación de venta y toda negociación. El contrato de canal exige abogado. |

### 3.5 ARQ, Arquitectura y responsable técnico

| Campo | Contenido |
|---|---|
| Propósito | Decidir cómo se construye y se opera la plataforma, y responder de producción. |
| Responsabilidades | Aprobar la arquitectura y las decisiones técnicas abiertas. Aprobar los cambios que llegan a producción. Tener el acceso a producción con doble control. Llevar el motor de sincronización, la cadena del libro y el modelo de activos. Dirigir N3. |
| Decide | Arquitectura dentro del marco aprobado, fusión de cambios, versiones y despliegues, qué agente trabaja en qué módulo. |
| No decide | Seguridad de claves y accesos sin SEG, activación de módulos con riesgo, cualquier cambio de política de licencias, promesas de disponibilidad. |
| Competencias | Postgres con RLS, criptografía aplicada, PWA y sincronización sin red, integración continua, lectura crítica de código generado por agentes. Es el perfil que hoy falta. |
| Herramientas | Repositorio y revisiones (GitHub, sin acceso desde la sesión todavía), Supabase, Vercel, Sentry, Context7, revisión de código y de seguridad, Graphify cuando haya código. |
| Relaciones | DAT, WEB, MOV, QA, SEG, N3, PRD. |
| Agente de IA | Proponer arquitectura, redactar notas de descubrimiento, revisar diffs como señal adicional, dirigir en paralelo a los agentes de datos, web y móvil. |
| Exige persona | La aprobación de cambios en RLS, libro de eventos, criptografía y autenticación, junto con SEG. En la Fase 0 la cobertura es débil: agente más revisión externa de las piezas críticas. Se declara como carencia. |

### 3.6 DAT, Datos y servidor

| Campo | Contenido |
|---|---|
| Propósito | Construir y mantener el esquema multi tenant, las políticas RLS, el libro de eventos y las funciones del servidor. |
| Responsabilidades | Migraciones aditivas con política y prueba de aislamiento entre dos tenants, trigger que rechaza modificaciones del libro, cadena SHA-256 calculada en servidor, cola y tareas con pgmq y pg_cron, copias y exportación. |
| Decide | Detalles de implementación dentro de la decisión aprobada. |
| No decide | Estructura de la cadena, estrategia de borrado frente al libro, retención, claves. Todo ello lo aprueban personas. |
| Competencias | Lo que hace un agente especializado en Postgres con apoyo de las habilidades de Supabase y de buenas prácticas. |
| Herramientas | Supabase, pgTAP con `supabase test db`, Advisors, Context7. |
| Relaciones | ARQ, QA, SEG. |
| Agente de IA | Todo el trabajo de construcción, bajo revisión de ARQ. Nunca toca producción ni secretos. |
| Exige persona | Aprobar cada migración que llega a un entorno compartido y la puesta en producción. |

### 3.7 WEB, Web y app instalable (PWA)

| Campo | Contenido |
|---|---|
| Propósito | Construir la PWA de operario, supervisor, dispatcher y administración, y el panel. |
| Responsabilidades | Interfaz con componentes del catálogo (shadcn/ui, TanStack, Recharts, MapLibre), cola local cifrada, trabajo sin red, textos informativos, accesibilidad y objetivo de peso. |
| Decide | Composición de pantallas dentro del sistema de diseño aprobado. |
| No decide | Qué datos se capturan, qué se muestra al soporte, textos legales. |
| Competencias | Next.js, PWA, WebCrypto, WebAuthn, almacenamiento local. |
| Herramientas | Next.js, Serwist, Playwright, Lighthouse CI, v0 y 21st como inspiración con registro de licencias. |
| Relaciones | ARQ, QA, PRD. |
| Agente de IA | Todo el trabajo de construcción, bajo revisión. |
| Exige persona | Aprobar el contenido de textos de estados y de avisos con validación de usuarios, y toda pantalla que muestre datos personales. |

### 3.8 MOV, Móvil, NFC y herramienta de provisión

| Campo | Contenido |
|---|---|
| Propósito | Construir el verificador SDM del servidor, la herramienta de provisión de placas y, cuando se decida, el contenedor nativo. |
| Responsabilidades | Verificación CMAC y contador contra los vectores de NXP, herramienta de escritorio con lector USB PC/SC que registra cada placa, estados de las placas, plan de contingencia de Web NFC. |
| Decide | Detalles de implementación dentro del diseño aprobado. |
| No decide | Dominio grabado en la placa, política de claves, qué clave se diversifica. |
| Competencias | NTAG 424 DNA, AES-CMAC, PC/SC, Android. |
| Herramientas | Lector PC/SC, nfc-pcsc o ntag424-pcsc tras probarlas, vectores de las notas AN12196 y AN10922 de NXP. |
| Relaciones | ARQ, SEG, CAM, QA. |
| Agente de IA | Construcción bajo revisión. El agente nunca ve una clave maestra: trabaja con vectores de prueba y claves sintéticas. |
| Exige persona | Aprobar el código criptográfico junto con SEG y probar con placas y móviles reales antes del piloto. |

### 3.9 SEG, Seguridad de la información

| Campo | Contenido |
|---|---|
| Propósito | Garantizar que ni los atacantes ni el propio personal de OpskrOn pueden alterar la evidencia, y que los incidentes se gestionan. |
| Responsabilidades | Política de claves, custodia de las claves maestras con una segunda persona, revisión de accesos, plan de respuesta a incidentes y brechas, procedimiento de notificación de vulnerabilidades, reglas de los agentes, revisión de seguridad de los cambios críticos, contacto con la prueba de intrusión externa. |
| Decide | Qué se considera incidente de seguridad, clasificación y contención, revocación de accesos de personas y agentes, bloqueo de un despliegue por motivo de seguridad. |
| No decide | La comunicación a clientes o autoridades sin DIR, la aceptación de un riesgo residual sin DIR, cualquier cambio sobre su propio acceso. |
| Competencias | Seguridad aplicada a SaaS y cadena de suministro, gestión de claves, respuesta a incidentes. Si no hay perfil interno, se contrata como servicio externo con el propietario como segunda persona. |
| Herramientas | Análisis de CI (gitleaks, OSV-Scanner, Semgrep CE, zizmor), Strix informativo, almacén de claves por elegir, gestor de contraseñas y llaves físicas por elegir. |
| Relaciones | DIR, ARQ, DPD, LEG, SOP, GRD. |
| Agente de IA | Revisar diffs, correr análisis, redactar borradores de política y de informes de incidente, proponer clasificación. Su salida es señal, no aprobación. |
| Exige persona | La custodia de las claves, la aprobación de accesos, la clasificación final de un incidente y la contención. En la Fase 0 la ejerce el propietario con un externo, y se declara como carencia. |

### 3.10 DPD, Protección de datos

| Campo | Contenido |
|---|---|
| Propósito | Asegurar el cumplimiento de OpskrOn como encargado del tratamiento y apoyar al cliente como responsable. |
| Responsabilidades | Contrato de encargo con anexos de seguridad y subencargados, registro de actividades como encargado, evaluación de impacto propia y plantilla para el cliente, texto informativo versionado, inventario de transferencias, borrado frente al libro, aviso de brechas. |
| Decide | Su dictamen sobre cada punto. No ejecuta cambios en el producto. |
| No decide | Decisiones de negocio o de arquitectura. Es consultor y firma el dictamen. |
| Competencias | RGPD y LOPDGDD, protección de datos laboral, geolocalización, cadenas de bloques, borrado criptográfico. |
| Herramientas | Habilidades de apoyo (dpia, ropa, dpa-review, dsar-response), iubenda para textos del sitio. No sustituyen al especialista. |
| Relaciones | DIR, SEG, LEG, IMP. |
| Agente de IA | Borradores de plantillas y del registro de tratamientos, que el DPD revisa. |
| Exige persona | La firma del dictamen y la valoración de si la designación del delegado es obligatoria. |

### 3.11 QA, Calidad y pruebas

| Campo | Contenido |
|---|---|
| Propósito | Demostrar que el producto cumple sus criterios antes de que lo use un cliente. |
| Responsabilidades | Plan de pruebas por línea, pruebas de aislamiento con dos tenants y cinco roles, pruebas offline con red cortada, pruebas con dispositivos reales, hojas de aceptación del piloto, trazabilidad de requisitos. |
| Decide | Si una prueba cumple su criterio y si una puerta de calidad bloquea. |
| No decide | Aceptar un riesgo ni saltar una puerta. Quien produce no firma. |
| Competencias | Pruebas de sistemas con sincronización y NFC, pruebas de seguridad básicas, redacción de criterios medibles. |
| Herramientas | pgTAP, Playwright, Lighthouse CI, BrowserStack para dispositivos reales, hojas imprimibles de los paquetes. |
| Relaciones | ARQ, SEG, IMP, PRD. |
| Agente de IA | Escribir y ejecutar pruebas, generar el informe de resultados, proponer casos de abuso. |
| Exige persona | Firmar la hoja de aceptación y las pruebas en campo con dispositivos reales. La persona que firma no es quien produjo el cambio. |

### 3.12 INS, Instalación en campo

| Campo | Contenido |
|---|---|
| Propósito | Instalar, probar y entregar con acta las placas y los equipos en los centros del cliente. |
| Responsabilidades | Visita previa y plano, colocación según la guía del modelo C, antimanipulación, prueba de aceptación, acta de entrega con foto, sustitución y mantenimiento, coordinación de actividades con el titular del centro. |
| Decide | La ubicación concreta de cada placa dentro de las reglas de la guía y si una superficie exige separador. |
| No decide | Provisionar placas fuera de la herramienta de OpskrOn, modificar cuadros eléctricos o equipos de seguridad contra incendios, aceptar condiciones de riesgo no evaluadas. |
| Competencias | Instalación física con herramientas manuales, trabajo en escalera, formación acreditada en prevención, trato con el cliente. Empieza con instalación propia o un único subcontratista con contrato, no con una red abierta de autónomos **[R, auditoría C]**. |
| Herramientas | Kit de instalación por centro, herramienta de provisión, lista de comprobación imprimible, hoja de incidencias. |
| Relaciones | CAM, PER, IMP, SOP, el coordinador del cliente. |
| Agente de IA | Preparar el plano tipo, la lista de comprobación y el informe de visita a partir de las fotos. |
| Exige persona | Toda visita y toda instalación. Lo que un agente nunca hace es provisionar ni colocar una placa. |

### 3.13 LOG, Logística y almacén de equipos

| Campo | Contenido |
|---|---|
| Propósito | Tener las placas, tarjetas y terminales correctos en el sitio correcto y controlados por identificador. |
| Responsabilidades | Puesto controlado de provisión, inventario por UID, bolsas por centro con repuesto en reserva, recepción de lotes con comprobación del chip, recuento cíclico, devoluciones y destrucción de placas defectuosas, seguro de mercancía. |
| Decide | Qué se prepara y cuándo se envía dentro del pedido aprobado. |
| No decide | Elección de proveedor, compras fuera de la UE, grabado de dominio. |
| Competencias | Control de inventario con serie, manipulación de material electrónico, trazabilidad de lote. |
| Herramientas | Registro de activos con estados (por crear), herramienta de provisión, lector USB. |
| Relaciones | CAM, INS, CIC, SEG, ARQ. |
| Agente de IA | Generar etiquetas de inventario y listas de preparación, conciliar lotes con el registro. |
| Exige persona | La recepción física, la preparación y el envío, y la destrucción documentada. |

### 3.14 CIC, Ciclo de vida y devoluciones

| Campo | Contenido |
|---|---|
| Propósito | Controlar cada equipo desde que entra hasta que se retira, y gestionar reclamaciones, devoluciones y residuos. |
| Responsabilidades | Estados del activo (en stock, provisionado, en reserva, instalado, en reparación, retirado, perdido, destruido) como eventos del libro, RMA, reclamación al proveedor, cumplimiento de fin de vida de aparatos y pilas, política de renovación de móviles y tablets de empresa, hardware en alquiler y su recogida. |
| Decide | Si un equipo vuelve a stock, pasa a reparación o se destruye, dentro de las reglas aprobadas. |
| No decide | Quién figura como productor a efectos de residuos, plazos de garantía, tarifas de reposición. |
| Competencias | Gestión de activos, logística inversa, normativa de residuos de aparatos. |
| Herramientas | Registro de activos, formularios de acta, gestor de residuos y sistema de responsabilidad ampliada por elegir. |
| Relaciones | LOG, SOP, SEG, LEG. |
| Agente de IA | Diseñar el modelo de activos del esquema en la Fase 0 y llevar las transiciones como eventos. |
| Exige persona | Recepción física, borrado seguro y acta firmada de cada devolución. |

### 3.15 N1, Soporte inicial

| Campo | Contenido |
|---|---|
| Propósito | Resolver a los administradores designados del cliente las incidencias típicas. |
| Responsabilidades | Altas, revocaciones, dudas de configuración, incidencias de la tabla de incidencias típicas, apertura de tickets con severidad y tenant, derivación a N2. |
| Decide | La severidad inicial con la tabla aprobada y la derivación. |
| No decide | Cambiar un cuadrante o una regla del cliente, ver datos de negocio sin acceso autorizado, clasificar un incidente de seguridad, prometer plazos. |
| Competencias | Atención técnica a clientes no técnicos, lectura de diagnóstico en consola, lenguaje llano. |
| Herramientas | Herramienta de atención con base de conocimiento y estado del servicio (por elegir), formulario y correo, consola de plataforma cuando exista. |
| Relaciones | IMP, N2, SEG, CAM. |
| Agente de IA | Redactar borradores de respuesta y artículos de la base de conocimiento, resumir tickets. Nunca responde solo a un cliente en incidencias de seguridad. |
| Exige persona | La respuesta a un administrador y toda orden de revocación, con doble control si la ejecuta un SuperAdmin. |

### 3.16 N2, Soporte técnico

| Campo | Contenido |
|---|---|
| Propósito | Diagnosticar sincronización, placas, firma y verificación, y exportaciones. |
| Responsabilidades | Análisis de la cola, estado de dispositivos y claves, lectura de registros sin datos personales, derivación a N3, aviso de incidente a SEG. |
| Decide | La causa probable y el tratamiento dentro del procedimiento. |
| No decide | Edición de datos del cliente, cambios en el libro, cierre de un incidente de seguridad. |
| Competencias | Diagnóstico de PWA y sincronización, lectura de eventos y rechazos, NFC. |
| Herramientas | Sentry, registros de Supabase y Vercel, consola, cola interna. |
| Relaciones | N1, N3, SEG, CAM. |
| Agente de IA | Diagnosticar con metadatos y proponer causa y arreglo. |
| Exige persona | Cualquier acceso a datos de negocio, que pide motivo, ticket y consentimiento del administrador. |

### 3.17 N3, Soporte de ingeniería

| Campo | Contenido |
|---|---|
| Propósito | Corregir defectos del producto y atender brechas y fallos del libro. |
| Responsabilidades | Causa raíz, parche, prueba de regresión, informe posterior, soporte técnico a SEG en la contención. |
| Decide | La solución técnica propuesta, que ARQ aprueba. |
| No decide | Desbloquear a mano un manual cuya huella no coincide, corregir en silencio una cadena que no verifica, entrar en producción sin doble control. |
| Competencias | Las de ARQ, con agentes de datos, web y móvil como ejecutores. |
| Herramientas | Repositorio, integración continua, Sentry, Graphify. |
| Relaciones | N2, ARQ, SEG, QA. |
| Agente de IA | Analizar y proponer parches, redactar la revisión posterior. |
| Exige persona | Aprobar el parche y desplegarlo. |

### 3.18 GRD, Guardia

| Campo | Contenido |
|---|---|
| Propósito | Atender de madrugada y en fines de semana lo que no puede esperar: revocar, contener una brecha y, si L6 se activa, fallos de entrega. |
| Responsabilidades | Contacto de 24 horas que el plan exige antes del primer cliente **[R]**, orden de revocación y Kill Switch, aviso a SEG y DIR, aviso al cliente por un canal distinto del que falló. |
| Decide | Revocar un dispositivo o credencial ante sospecha y contener, dentro del procedimiento escrito. |
| No decide | Notificar a una autoridad, comunicar una brecha a clientes sin DIR, reactivar una zona. |
| Competencias | Disponibilidad, calma en incidentes, lectura de la consola y del procedimiento. |
| Herramientas | Teléfono de guardia, lista de contactos de clientes por tenant, procedimiento de brechas, SMS y correo con segundo proveedor. |
| Relaciones | SEG, DIR, N2, N3. |
| Agente de IA | Vigilar alertas y preparar el aviso, nunca decidir. Un agente no sustituye a una persona de guardia. |
| Exige persona | Siempre. La guardia necesita al menos dos personas que roten, o un servicio externo, porque una sola no sostiene un plazo que corre también en fines de semana. Si no se puede sostener, L6 no se activa (G-12). |

### 3.19 PER, Gestión de personas y prevención

| Campo | Contenido |
|---|---|
| Propósito | Seleccionar, formar y evaluar a instaladores y personal de soporte, y cumplir la prevención de riesgos laborales y la coordinación de actividades de OpskrOn. |
| Responsabilidades | Selección con criterios escritos, formación acreditada del instalador, evaluación periódica, altas y bajas con sus accesos, acuerdos de confidencialidad, organización de la prevención de OpskrOn, evaluación de riesgos de la tarea de taladrar y trabajar en escalera, coordinación con el titular del centro, contrato de instalador. |
| Decide | Quién entra al equipo de campo y soporte dentro del presupuesto aprobado, y la formación exigida. |
| No decide | La relación laboral o mercantil del instalador y la responsabilidad solidaria, que fija un abogado laboralista. |
| Competencias | Selección y formación de perfiles técnicos de campo, nociones de prevención, interlocución con el servicio de prevención. |
| Herramientas | Plantillas de acuerdo de confidencialidad y de contrato de instalador (por crear), registro de formación, lista de altas y bajas de acceso. |
| Relaciones | DIR, INS, SOP, LEG, SEG. |
| Agente de IA | Preparar perfiles de puesto, planes de formación y listas de comprobación. Nunca selecciona ni evalúa personas por su cuenta. |
| Exige persona | Cada decisión sobre una persona. La organización de la prevención la cubre un servicio de prevención ajeno u otra modalidad legal (anexo A). |

### 3.20 LEG, Legal y cumplimiento externos

| Campo | Contenido |
|---|---|
| Propósito | Dar dictamen y redactar lo que exige conocimiento jurídico, fiscal, de propiedad industrial y de seguros. |
| Responsabilidades | Abogado mercantil: sociedad, pacto de socios, contratos, términos, limitación de responsabilidad. Abogado laboral: instaladores, coordinación, convenio de L4. Abogado de datos: encargo, transferencias, borrado frente al libro. Agente de propiedad industrial: anterioridades y registro de marca. Asesor fiscal y gestoría: VeriFactu y factura electrónica, como frontera. Corredor de seguros: responsabilidad civil, producto y ciber. |
| Decide | Su dictamen. |
| No decide | La decisión de negocio, que sigue siendo de DIR. |
| Competencias | Las propias de cada especialidad, con experiencia en software, hardware y tratamiento de datos laborales en España. |
| Herramientas | Encargos escritos con alcance, dictámenes archivados en el repositorio de decisiones. |
| Relaciones | DIR, PRD, DPD, SEG, PER. |
| Agente de IA | Preparar el material para el dictamen y revisar borradores de contrato frente a la lista de temas. Las habilidades jurídicas de la sesión no sustituyen a un abogado. |
| Exige persona | Todo dictamen y toda firma. Una condición que depende de un dictamen no se da por cumplida hasta tenerlo archivado. |

## 4. Matriz RACI de los procesos clave

**Leyenda.** **A** quien rinde cuentas y aprueba, siempre una persona y siempre una sola por proceso. **R** quien hace. **C** a quien se consulta antes. **I** a quien se informa después. **AR** la misma persona rinde cuentas y hace. El punto significa que el rol no interviene. La columna DEV agrupa a DAT, WEB y MOV, que son agentes bajo revisión: nunca llevan A. CAM agrupa a INS, LOG y CIC. SOP agrupa a N1, N2, N3 y GRD.

| Proceso | DIR | PRD | ARQ | DEV | SEG | DPD | QA | CAM | SOP | IMP | COM | PER | LEG |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 Alta de un cliente | C | **A** | R | R | C | C | I | I | I | R | C | · | C |
| 2 Instalación | I | I | C | I | C | · | C | **AR** | C | C | · | C | C |
| 3 Soporte de incidencias | I | I | C | R | C | I | C | C | **AR** | C | · | · | · |
| 4 Gestión de claves | C | · | R | C | **AR** | I | C | C | · | · | · | · | · |
| 5 Respuesta a brechas | **A** | C | R | R | R | R | I | I | R | R | I | I | C |
| 6 Cambios y despliegues | I | C | **AR** | R | C | I | R | · | I | I | · | · | · |
| 7 Revisión de accesos | C | I | R | I | **AR** | I | · | C | C | · | · | C | · |
| 8 Baja de cliente | I | **A** | R | C | C | C | I | R | I | R | I | · | C |
| 9 Activación de un módulo | C | **A** | R | C | C | C | C | I | I | R | I | · | C |
| 10 Dispositivos perdidos o revocados | · | I | C | I | C | I | · | R | **AR** | I | · | · | · |
| 11 Comunicación de vulnerabilidades | C | I | R | R | **AR** | C | R | · | R | I | · | · | C |

**Reglas que acompañan a la matriz.**

1. **Alta de un cliente.** El alta no empieza sin contratos firmados y aceptación de los Términos registrada por tenant, que el servidor exige antes de activar el flag. El tenant se crea con doble control y administradores con autenticación fuerte, nunca con contraseña compartida. El tiempo hasta activar se mide desde la firma.
2. **Instalación.** La provisión de las placas se hace solo con la herramienta de OpskrOn, preferentemente en un puesto controlado y no en el centro del cliente. Antes de iniciar la visita se coordina con el titular del centro la información de riesgos (RD 171/2004, arts. 4 y 9, **[V]**). Sin foto de la instalación asociada al registro, el alta de la placa no se cierra.
3. **Soporte de incidencias.** El soporte se presta a administradores designados por el cliente. Un agente puede diagnosticar con metadatos y proponer, pero la respuesta al cliente la envía una persona. Una incidencia que parezca de seguridad sale del carril de soporte y pasa al proceso 5 o al 11.
4. **Gestión de claves.** La clave maestra de cada tenant, de la que se diversifican las claves de las placas, vive en un sistema de gestión de claves de OpskrOn con copia. La ceremonia de alta, rotación y recuperación exige dos personas, SEG y DIR, y deja registro. Ningún agente ve una clave real. Se prefiere revocar en el servidor antes que rotar en campo.
5. **Respuesta a brechas.** SEG lleva la respuesta técnica y DIR aprueba lo que obliga a la empresa: qué se comunica y a quién. El encargado notifica al responsable del tratamiento sin dilación indebida, y el responsable notifica a la autoridad en un máximo de 72 horas cuando procede (RGPD art. 33, **[V]**). Si OpskrOn vende hardware con firmware propio, también rige el procedimiento de notificación del Reglamento de Ciberresiliencia, aplicable desde el 11 de septiembre de 2026 **[R, auditoría D]**.
6. **Cambios y despliegues.** Ningún cambio llega a producción sin las puertas de la sección 7. En RLS, libro de eventos, criptografía y autenticación aprueban dos personas, ARQ y SEG, y el agente no cuenta como una de ellas.
7. **Revisión de accesos.** SEG revisa cada trimestre las cuentas de personas y agentes, las llaves físicas, el rol SuperAdmin y el acceso de emergencia. Los accesos del propio SEG los revisa DIR. Las altas y bajas de personal disparan la revisión fuera de calendario.
8. **Baja de cliente.** Exportación completa con verificador de hashes, revocación de todas las placas y dispositivos, recogida de hardware con acta, tenant en solo lectura hasta cumplir los cuatro años de conservación del registro de jornada o la entrega documentada, borrado criptográfico y constancia. La cláusula de salida la revisa un abogado a la luz del Reglamento de Datos **[R]**.
9. **Activación de un módulo.** Para los módulos ordinarios, A es PRD. Para L5 y L6, A es DIR, con seguridad, abogado y producto presentes y por escrito, y el flag exige doble aprobación con registro firmado. Ningún agente cierra una puerta.
10. **Dispositivos perdidos o revocados.** La revocación la ordena el administrador del cliente o un SuperAdmin de OpskrOn, con doble control. Con red el servidor rechaza al instante las peticiones del dispositivo y ordena el borrado local. El Kill Switch de una PWA borra los datos del sitio solo cuando el móvil vuelve a conectar, y así debe decirlo el producto. Una placa se revoca al abrir la incidencia si hay sospecha de manipulación y al activar el repuesto si es una avería, con un método de contingencia entre medias.
11. **Comunicación de vulnerabilidades.** OpskrOn publica una dirección de contacto de seguridad, clasifica cada aviso, parchea con las puertas habituales, avisa a los clientes afectados y, cuando proceda, notifica según el Reglamento de Ciberresiliencia **[R]**. DIR aprueba el texto de cualquier notificación externa.

## 5. Mapa del proceso de implantación de un cliente

![Mapa del proceso de implantación de un cliente](diagramas/mapa_proceso_implantacion.svg)

El recorrido sale del documento de puesta en marcha de L1, que fija responsables y entregables, y se completa con lo que añaden las demás líneas. El indicador que manda es el **tiempo hasta activar**: los días entre la firma y el primer fichaje válido de la última sede.

| Fase | Paso principal | Rol responsable | Entregable | Tiempo objetivo **[NV]** |
|---|---|---|---|---|
| Venta | Contacto, demostración y primera cualificación | COM y PRD | Interés confirmado | Sin dato |
| 0 Cualificación | Entender sedes, trabajadores, móviles, convenio y método actual. Responder las 17 preguntas del marco de dimensiones | PRD, luego IMP | Clasificación simple, compleja o combinada y paquete recomendado | Una reunión, oferta en 3 días |
| 1 Contrato | Términos de Servicio, contrato de encargo con anexos, política de uso aceptable, kit de cumplimiento del cliente | PRD y LEG, con DPD | Contratos firmados, aceptación registrada por tenant, kit entregado | Según el cliente, kit en 5 días |
| 2 Alta del tenant | Crear tenant, activar flags, elegir plantilla, designar administradores, cargar sedes y trabajadores | ARQ con agentes, administrador del cliente con IMP | Tenant cargado y validado | 1 día y de 1 a 3 días de carga |
| 3 Hardware e instalación | Pedido, provisión por lotes, visita previa, instalación, prueba de aceptación y acta | CAM | Lotes provisionados y acta de entrega por sede | De 6 a 10 días laborables de suministro, de 45 a 60 minutos por sede pequeña |
| 4 Dispositivos | Alta de cada dispositivo con código de un solo uso, aprobación y verificación del grado real. Alternativa para quien no use móvil propio | Trabajador con supervisor, N1 | Dispositivo activo y alternativa por sede | 10 minutos por trabajador |
| 5 Formación | Sesiones por rol con registro de asistencia | INS y N1 | Registro de asistencia | 1 semana |
| 6 Puesta en marcha | Primera semana supervisada con revisión diaria de alertas | N1 con supervisor del cliente | Informe de la primera semana | 1 semana |
| 7 Revisión a 30 días | Medir adopción, entradas sin salida, calidad de eventos y correcciones. Ajustar la política | IMP | Informe y plan de ajustes | A los 30 días |
| 8 Renovación | Revisión a los 90 días y al fin de la permanencia | PRD | Decisión de continuidad | 90 días y fin de permanencia |

**Lo que añade cada línea al recorrido.**

| Línea | Qué cambia |
|---|---|
| L1 Presencia y jornada | Es la línea de entrada. El texto informativo se publica y se consulta a la representación antes del primer fichaje. |
| L2 Rondas y puntos de control | Se diseña la ruta antes de colocar los puntos. Las etiquetas pasan por reserva, activa, revocada, retirada y destruida. No se vende como servicio de vigilancia. |
| L3 Órdenes y mantenimiento | Se cargan activos, plantillas y manuales con su huella, y se etiqueta cada activo. |
| L4 Turnos y cuadrantes | Se importan los cuadrantes existentes y se publican las reglas estándar con aviso orientativo. El conjunto de reglas lo revisa un abogado laboral. |
| L5 Visitantes y accesos | Sin aceptación vigente de los Términos no se activa el flag ni se emiten pases. Se define quién autoriza pases y su segundo responsable. |
| L6 Seguridad y emergencias | Desactivada por defecto. Exige la puerta de producto y la de cliente, medición de cobertura, formación, simulacro inicial y doble aprobación del flag. Solo F1 a F3 en la primera salida. |

**Qué se vigila antes de pasar de fase.** El flag de L1 no se enciende sin texto informativo publicado y sin aceptación registrada. La fase 4 no empieza si falta un entregable de las fases 1 a 3. En L6, ningún cliente entra sin las diez condiciones previas P-01 a P-10 verificadas con evidencia.

## 6. Modelo de soporte y escalado

![Modelo de soporte y escalado N1, N2 y N3](diagramas/modelo_soporte_escalado.svg)

### 6.1 Niveles

El soporte se presta solo a administradores designados por el cliente. A los trabajadores los atienden su supervisor y su administrador. Atender a los trabajadores desde OpskrOn arruinaría la viabilidad del soporte con un cliente de miles de personas **[R, auditoría C]**.

| Nivel | Quién | Qué cubre | Canal |
|---|---|---|---|
| N0 Autoservicio | El propio cliente | Base de conocimiento, guías, estado de la plataforma, diagnóstico de dispositivo en pantalla | Web |
| N1 Soporte inicial | Persona de instalación y soporte | Altas, revocaciones, dudas de configuración, incidencias típicas | Formulario y correo |
| N2 Soporte técnico | Responsable técnico con agentes de diagnóstico | Sincronización, placas, firma y verificación, exportaciones | Cola interna |
| N3 Ingeniería | Responsable técnico, con agentes que proponen el arreglo | Defectos del producto, brechas, libro de eventos | Cola interna |
| Instalación y reposición | Operaciones de campo o instalador con contrato | Visitas, sustitución de placas, retirada | Según contrato |

### 6.2 Severidades y tiempos propuestos **[NV]**

| Severidad | Ejemplo | Primera respuesta **[NV]** | Cobertura **[NV]** |
|---|---|---|---|
| S1 | Sin sincronización de todo un tenant, sospecha de brecha, orden de revocación o Kill Switch | 2 horas, y revocación en menos de 60 segundos con red | De 06:00 a 22:00 los días laborables, más guardia solo para revocación y brechas |
| S2 | Una sede sin poder fichar | 4 horas laborables | Horario laboral |
| S3 | Fallo de un dispositivo, alerta falsa, duda de configuración | 1 día laborable | Horario laboral |
| S4 | Mejora o formación | 3 días laborables | Horario laboral |

El horario ampliado responde a que los turnos de limpieza empiezan antes de las 6 de la mañana y terminan de noche **[R, auditoría C]**. Los tiempos son objetivos, no garantías: ningún compromiso de disponibilidad puede superar lo que sostienen los proveedores, y Supabase ofrece SLA del 99,9 % solo en su nivel Enterprise **[R, auditoría C]**. Hasta que OpskrOn contrate ese nivel, se habla de objetivos.

### 6.3 Camino de las incidencias de seguridad

Cualquier nivel puede abrir un incidente de seguridad, pero soporte no lo clasifica. Un fallo de verificación de la cadena, un manual cuya huella no coincide, una lectura de placa clonada, un acceso indebido de personal de OpskrOn o la sospecha de una brecha salen del carril normal.

1. Se abre un incidente de seguridad y se conservan los eventos. Se congela el borrado.
2. SEG clasifica: brecha, vulnerabilidad, abuso interno u otra causa. Contiene con apoyo de N3.
3. DIR aprueba qué se comunica. El abogado y el DPD asesoran.
4. Se avisa al cliente sin dilación por un canal distinto del que pudo fallar. Si hay datos personales, se sigue el procedimiento de brechas y el cliente valora la notificación a la autoridad en el plazo del RGPD (art. 33, **[V]**).
5. Se hace una revisión posterior sin culpables, con cronología desde el libro, causa, acción y fecha, y se registra la decisión.

Una placa perdida o robada se trata como incidente de seguridad del centro, no como garantía. Una alerta que no llegó y tuvo consecuencias para una persona es incidente grave, y su clasificación la deciden DIR, el abogado y el asegurador, no el equipo de soporte.

### 6.4 Camino de L6

L6 está desactivada por defecto. OpskrOn no es central receptora de alarmas ni atiende emergencias: el soporte de L6 es técnico y no sustituye al procedimiento del cliente.

| Nivel | Qué atiende | Respuesta |
|---|---|---|
| Soporte técnico | Configuración, contactos, dispositivos y estados de protección | Horario laboral, plazos por definir |
| Incidencia de entrega | Un canal falla, el canario falla o un cliente informa de una alerta no recibida | Prioridad alta durante todo el periodo en que L6 esté activa en algún cliente, con guardia |
| Incidente grave | Fallo generalizado de entrega o caída del motor | Aviso sin dilación a los clientes afectados por un canal distinto, procedimiento de brecha si hay datos personales, informe al asegurador, contacto de 24 horas |

La guardia de OpskrOn es un requisito de la puerta de activación (G-12). Si no se puede sostener, L6 no se activa. La puerta tiene además condiciones legales, de seguro y de pruebas que hoy están todas sin cumplir: la opinión jurídica sobre la Ley 5/2014, la póliza con cobertura confirmada, la prueba de penetración externa del flujo de SOS y la medición de entrega con 300 alertas por perfil y ninguna alerta completa perdida.

### 6.5 Qué no promete el modelo

No promete atender a los trabajadores, ni cubrir las 24 horas más allá de la guardia para revocación y brechas, ni disponibilidad superior a la de los proveedores, ni entrega garantizada de una alerta. Lo contractual de estas exclusiones debe revisarlo un abogado, porque una exclusión puede no cubrir lesiones ni dolo o negligencia grave **[NV, plan]**.

## 7. Gobierno y control

![Gobierno y control](diagramas/gobierno_y_control.svg)

El gobierno de OpskrOn es pequeño a propósito: pocas revisiones, cada una con un responsable humano, una entrada y una salida registrada. Todas las cadencias son propuestas **[NV]** que el piloto debe ajustar.

### 7.1 Revisiones periódicas y por evento

| Revisión | Cadencia **[NV]** | Quién | Qué examina | Qué deja |
|---|---|---|---|---|
| Reunión de operaciones | Semanal | CAM, SOP, IMP, con PRD | Tiempo hasta activar, tickets por centro, placas sin lectura, instalaciones pendientes, incidencias abiertas | Acciones con responsable y fecha |
| Comité de producto y riesgo | Mensual | DIR, ARQ, SEG, PRD, y abogado cuando toca | Decisiones abiertas, riesgos, cambios de alcance, puertas de módulo | Decisiones en el registro |
| Revisión de accesos y claves | Trimestral y tras cada alta o baja de personal | SEG con segunda persona | Cuentas de personas y agentes, llaves físicas, SuperAdmin, acceso de emergencia, claves maestras | Informe firmado, accesos retirados |
| Prueba de restauración | Trimestral | ARQ, verifica SEG | Restaurar la copia y verificar la cadena de hashes, comparar con los objetivos de recuperación escritos | Acta de la prueba |
| Auditoría interna | Semestral | Una persona distinta de quien produce, con agentes de apoyo | Contraste de procedimientos con registros: RLS, libro, accesos, soporte con motivo, simulacros | Informe de hallazgos con plazo |
| Revisión legal y de cumplimiento | Por puerta y ante cambios normativos | LEG, DPD, técnico de prevención | Contratos, brechas, coordinación de actividades, límites de promesa comercial | Dictamen archivado |
| Revisión posterior de incidentes | Tras cada incidente o simulacro fallido | SEG o SOP, sin culpables | Cronología desde el libro, causa, acción, fecha | Informe y decisión registrada |

### 7.2 Registro de decisiones

Es el documento que más falta **[R, auditoría F]**: hoy hay cuatro listas de decisiones sin estado. El registro es único y una decisión no se implementa si no figura en él, como exige CLAUDE.md.

| Campo | Contenido |
|---|---|
| Número y fecha | Correlativo. Fecha de la decisión. |
| Decisión | Una frase y el contexto mínimo. |
| Alternativas | Las opciones consideradas, con el descubrimiento previo cuando se construye algo (qué existe, licencia leída del archivo LICENSE, adoptar, adaptar o construir). |
| Quién aprueba | El nombre del rol humano que aprueba. Nunca un agente. |
| Estado | Propuesta, aprobada, rechazada, superada. |
| Evidencia | Dictamen, prueba o informe que la sostiene, firmado por quien no lo produjo. |
| Revisión | Fecha en que se vuelve a mirar y qué la dispararía antes. |

La primera carga del registro son las 22 decisiones abiertas que consolida la auditoría F, y las del apartado 10.2 de este documento.

### 7.3 Revisión de accesos

La revisión trimestral recorre cuatro listas: personas, agentes, proveedores y claves. Para cada cuenta comprueba que existe un motivo, que el acceso es el mínimo, que usa autenticación fuerte con llave física y que sus acciones quedan registradas. Revisa de forma específica las acciones del rol SuperAdmin, que son de solo inserción y con su propia cadena de hashes, las sesiones de soporte con motivo, ticket y consentimiento del administrador, y el acceso de emergencia, que solo se abre con una segunda persona. Un acceso sin dueño se retira. Los accesos de SEG los revisa DIR.

### 7.4 Auditorías internas

La auditoría semestral contrasta lo que dicen los procedimientos con lo que muestran los registros, y la hace una persona distinta de quien produjo cada cosa, con agentes de apoyo que preparan evidencias. Recorre al menos estos puntos: toda tabla de negocio tiene política RLS y prueba de aislamiento, el libro de eventos no admite UPDATE ni DELETE, la cadena verifica tras una restauración, no hay escrituras directas en la tabla de eventos, las sesiones de soporte tienen motivo y consentimiento, los simulacros se hicieron y se corrigieron, los dispositivos revocados dejaron de autenticar, y el inventario de dependencias no contiene licencias prohibidas. Las desviaciones se registran con responsable y plazo.

### 7.5 Gestión de cambios y puertas de despliegue

Las puertas bloqueantes son deterministas, es decir, dan el mismo resultado cada vez. Las herramientas con IA aportan señal pero al principio no bloquean solas **[R, informe D]**.

| # | Puerta de cada cambio | Bloquea |
|---|---|---|
| 1 | Compila, tipos y lint sin errores | Sí |
| 2 | Pruebas unitarias y de la cadena SHA-256 con vectores compartidos entre cliente y servidor | Sí |
| 3 | Toda tabla de negocio con RLS y política, aislamiento entre dos tenants y cinco roles, libro sin UPDATE ni DELETE | Sí |
| 4 | Advisors de seguridad de Supabase sin hallazgos nuevos | Sí |
| 5 | Sin secretos en el diff ni en el historial | Sí |
| 6 | Sin vulnerabilidades altas o críticas con arreglo disponible | Sí |
| 7 | Sin licencias prohibidas (AGPL, SSPL, GPL, sin licencia) | Sí |
| 8 | Análisis estático sin hallazgos nuevos de severidad alta | Sí |
| 9 | Workflows de integración continua analizados y acciones fijadas por huella | Sí |
| 10 | Pruebas de extremo a extremo críticas: fichaje con red, sin red y sincronización posterior, kill switch | Sí |
| 11 | Peso de la PWA y puntuaciones mínimas | Aviso al inicio |
| 12 | Revisión humana obligatoria en cambios de RLS, libro, criptografía y autenticación | Sí |
| 13 | Aprobación explícita del plan de la fase y registro de decisión antes de implementar | Sí |

Antes de producción o de un lanzamiento se añaden: análisis dinámico contra la vista previa, ronda nocturna informativa de Strix con presupuesto máximo, inventario de software archivado, prueba de restauración con verificación de la cadena, pruebas en iPhone y Android reales, carga con 500 tenants antes de abrir ventas, y prueba de penetración externa antes de vender el grado Crítico **[R, informe D]**.

**Tipos de cambio.** Un cambio estándar sigue las 13 puertas y lo aprueba ARQ. Un cambio crítico, que toca RLS, libro, criptografía, autenticación, claves o logs de administración, además lo aprueba SEG. Un cambio de emergencia, que corrige un incidente, puede saltarse el calendario pero no las puertas bloqueantes automáticas, y lo aprueban ARQ y SEG con el registro de decisión escrito en el plazo de un día laborable **[NV]**. La reversión está preparada antes de desplegar y las migraciones son solo aditivas. Cada despliegue queda en un registro de cambios que el cliente puede pedir.

**Puerta de activación de módulo.** Un módulo no se enciende para un tenant sin la puerta de producto, que se cierra una vez, y la puerta de cliente, que se cierra cliente por cliente. Cada condición lleva evidencia archivada y la firma quien no la produjo. La decisión final de L5 y L6 la toma DIR con el abogado, el responsable de seguridad y el de producto presentes y por escrito, y el flag exige doble aprobación. La puerta de L6 es el modelo: 26 condiciones de producto y 8 de cliente, más diez requisitos previos del cliente, todas sin cumplir hoy.

### 7.6 Indicadores de calidad de servicio

Son no financieros, se miden por tenant y nunca por trabajador, y se revisan en la reunión semanal y en el comité mensual. Las cifras objetivo se fijan con los primeros pilotos.

| Indicador | Qué mide | Quién lo revisa |
|---|---|---|
| Tiempo hasta activar | Días desde la firma al primer fichaje válido de la última sede | IMP, PRD |
| Instalaciones correctas a la primera | Sedes entregadas sin visita de corrección | CAM |
| Adopción semanal | Trabajadores activos frente a previstos por sede. Criterio de piloto: más del 80 % **[S, plan]** | IMP |
| Primera respuesta por severidad | Tiempo real frente al objetivo de la tabla 6.2 | SOP |
| Tickets por centro y mes | Carga de soporte normalizada por centros activos | SOP, PRD |
| Disponibilidad de la sincronización | Fracción de tiempo en que la API de sincronización admite eventos | ARQ |
| Latencia de sellado | Tiempo entre el cierre de un lote y su sello externo | ARQ, SEG |
| Verificación de la cadena | Resultado de la verificación periódica y tras restauración | SEG |
| Entradas sin salida | Entradas que no cierran, por sede | IMP |
| Placas sin lectura | Placas sin lecturas en el periodo esperado | CAM |
| Tasa de RMA | Devoluciones frente a equipos instalados | CIC |
| Tiempo de revocación | Segundos desde la orden hasta el rechazo en servidor con red. Objetivo propuesto: menos de 60 **[NV]** | SEG, SOP |
| Aviso al cliente en incidentes | Tiempo hasta el aviso por un canal alternativo | SEG |
| Accesos revisados a tiempo | Revisiones trimestrales hechas en fecha | SEG |
| Hallazgos abiertos por puerta | Condiciones pendientes y su antigüedad | PRD, SEG |
| L6, si se activa | Tasa de entrega por canal, alertas sin atender, resultados de canario, contactos caducados | SEG, SOP |

## 8. Recursos tecnológicos

![Pila tecnológica con propietarios](diagramas/pila_tecnologica_propietarios.svg)

Las herramientas salen del catálogo de reutilización y del inventario de recursos de la sesión. No se añade ninguna que esos documentos no nombren: donde la pieza hace falta y no hay candidato, se marca **por elegir**. El estado procede del inventario del 21 de noviembre de 2026 **[R]**. Se omiten los costes.

| Herramienta y función | Propietario | Criticidad | Si falla | Alternativa | Estado |
|---|---|---|---|---|---|
| **Supabase**: Postgres con RLS, Auth, Storage cifrado, Realtime, funciones de borde, pgmq y pg_cron | ARQ | Crítica | Sin altas, sin sincronización y sin libro nuevo. Los dispositivos siguen encolando eventos cifrados sin red y los envían al volver. | Copia propia cifrada en otro proveedor de la UE y esquema en Postgres estándar. Un segundo proveedor exige un plan de salida probado. | No existe proyecto de OpskrOn. Sin SLA a nivel Pro **[R]**. |
| **Vercel**: despliegue de la PWA en Next.js | ARQ | Alta | No se publican versiones nuevas. La PWA ya instalada sigue funcionando con la versión en caché **[NV]**. | Cloudflare o Railway, ya disponibles y sin decisión de uso. | Listo, falta proyecto y dominio. |
| **Repositorio y revisiones (GitHub)** con integración continua y las 13 puertas | ARQ | Crítica | No se fusiona ni se despliega, y se pierde la revisión. | Copia espejo del repositorio fuera del proveedor principal **[NV]**. | Sin acceso desde la sesión. Falta crearlo y proteger ramas. |
| **Análisis de seguridad en CI**: gitleaks, OSV-Scanner o Trivy, Semgrep CE, zizmor, license-report y CycloneDX | SEG | Alta | Las puertas 5 a 9 quedan sin cubrir y el cambio no se fusiona. | Ejecutarlas en local mientras se repara y registrar la excepción. | Por configurar con el repositorio. |
| **pgTAP, Supabase Advisors** y pruebas de aislamiento | QA | Crítica | Una tabla sin política podría llegar a producción. Por eso la puerta falla cerrada. | Consulta de CI propia que falla si una tabla no tiene política. | Por configurar. |
| **Playwright y Lighthouse CI**: pruebas de extremo a extremo y de peso | QA | Alta | Sin prueba offline automática. | Hojas de prueba manuales de los paquetes. | Por configurar. |
| **Strix**: ronda nocturna informativa con presupuesto máximo y datos sintéticos | SEG | Media | Menos señal sobre abuso entre tenants. No bloquea. | Prueba de penetración externa. | Aprobación del propietario pendiente. |
| **Sentry**: errores con filtros de privacidad | ARQ | Alta | Ceguera sobre errores en cliente. | Registros de Supabase y Vercel, o Datadog cuando se autorice. Sentry autoalojado necesita aval legal. | No conectado. Datadog sin autorizar. |
| **Linear**: tareas, fases e incidencias internas | PRD | Media | Se pierde el seguimiento ordenado. | Registro de decisiones y hoja de cálculo con los mismos campos. | Listo. |
| **Atención al cliente**: tickets, base de conocimiento y estado del servicio | SOP | Alta | Sin trazabilidad de incidencias ni punto único de contacto. | Formulario y correo, como define el nivel N1, con Resend. | Por elegir. No hay candidato en el catálogo. |
| **Resend y React Email**: correo a clientes y avisos | SOP | Alta | Los avisos de incidente no llegan. | Bird, para enviar por un canal distinto. | Listo, sin dominio de envío configurado. |
| **Bird**: SMS y mensajería, solo para alta, recuperación y L6 | ARQ | Media, crítica si L6 se activa | Sin segundo factor de alta y sin avisos de L6. | Segundo proveedor de SMS y de voz con conmutación probada (condición G-10 de L6). | Listo, segundo proveedor por elegir. |
| **Stripe**: cobro, con trabajador activo calculado en SQL propio | DIR | Media | Cobro manual. | Domiciliación SEPA B2B, por definir. | Sin cuenta de OpskrOn. |
| **Facturación electrónica y VeriFactu**: B2Brouter como primera candidata | DIR con gestoría | Crítica por plazo | Facturar con un sistema no conforme tras la fecha obligada. | Otro programa certificado, a decidir con la gestoría. | Decisión pendiente, fecha 1 de enero de 2027 para sociedades **[R]**. |
| **Sellado de tiempo**: FreeTSA al empezar, proveedor cualificado eIDAS como opción | SEG | Alta | Los lotes se acumulan sin sello externo y se sellan al volver el servicio. | Segunda autoridad de sellado antes del primer cliente de pago. | Decisión del propietario pendiente. |
| **Almacén de claves maestras** de cada tenant, con copia | SEG | Crítica | No se pueden provisionar placas ni diversificar claves. La pérdida de la clave obliga a visitar cada centro. | Ninguna barata: se evita con copia, segunda persona y procedimiento de recuperación. | Por elegir. La guía lo llama sistema de claves de OpskrOn y no consta en el catálogo. |
| **Gestor de contraseñas y llaves físicas** de autenticación fuerte | SEG | Crítica | Cuentas con contraseña débil o compartida. | Passkeys de plataforma como respaldo, nunca como sustituto de la llave física en producción. | Por elegir. |
| **Dominio de las etiquetas** | DIR, con ARQ | Crítica | Cambiarlo obliga a reescribir cada placa instalada. | No hay sustitución barata. Registro de varios años, bloqueo de transferencia, DNSSEC, segundo administrador. | Sin reservar. Debe cerrarse antes de grabar la primera URL. |
| **Copia propia cifrada** fuera del proveedor principal, con prueba de restauración | ARQ | Crítica | Si se borra el proyecto se pierde el registro que debe conservarse cuatro años. Las copias de Supabase duran siete días **[R]**. | Es en sí la alternativa. | Propuesta en L1, no existe. |
| **Registro de activos**: serie, UID, IMEI, MAC, ICCID, tenant, custodio y estados | CAM, con ARQ | Crítica | Sin trazabilidad de lotes, RMA ni revocación por activo. | Hoja de cálculo controlada solo como puente. | Por crear en el esquema de la Fase 0. |
| **Herramienta propia de provisión** con lector USB PC/SC y nfc-pcsc o ntag424-pcsc | CAM, con MOV | Crítica | No se pueden entregar placas provisionadas. | Ninguna de terceros: la regla prohíbe aplicaciones externas de escritura. | No existe. El lector concreto debe probarse. |
| **Placas NTAG 424 DNA y segunda fuente** | CAM | Alta | Sin placas, sin instalaciones. Un único fabricante de chip. | Evaluar NTAG 223 o 224 DNA y DESFire EV3 detrás de una interfaz común de método de presencia. Dos vendedores con inlays distintos. | Sin proveedor seleccionado ni contrato de suministro. |
| **Herramientas de los agentes**: Context7, habilidades de revisión de código y de seguridad, Graphify | ARQ | Media | Los agentes programan con menos contexto. | Documentación oficial leída a mano. | Listas, salvo Graphify, pendiente de que haya código indexado. |
| **Documentos y firma**: Google Workspace, DocuSign en conexión, iubenda para textos del sitio | DIR | Media | Firmas y borradores fuera de un sistema común. | Firma manuscrita escaneada hasta tener otro medio. | Listo o conectando. |

## 9. Requisitos de seguridad para el personal y los agentes

![Qué pueden tocar los agentes de IA](diagramas/reglas_agentes_ia.svg)

### 9.1 Custodia de las claves maestras

La clave maestra de cada tenant, de la que se derivan las claves diversificadas por UID de las placas, es el secreto más caro de recuperar. La política se escribe antes de comprar el primer lote **[R, auditoría B]**.

1. Vive en un sistema de gestión de claves con copia. No sale por pantalla, fichero, correo ni herramienta de terceros.
2. La ceremonia de creación, rotación y recuperación exige dos personas, SEG y DIR, y deja un registro con fecha, motivo y versión de clave.
3. Cada placa lleva una época de clave, de modo que un contador que vuelve a 1 tras reprovisionar no se confunde con una repetición.
4. Ante una fuga o pérdida se prefiere revocar en el servidor antes que rotar en campo, porque rotar obliga a visitar cada centro.
5. Ningún agente ve una clave real. Los agentes trabajan con vectores de prueba y claves sintéticas.
6. Hay un procedimiento de recuperación probado y una copia de la clave en otro lugar bajo control de dos personas. El procedimiento resiste la ausencia de cualquiera de los dos custodios.

### 9.2 Accesos de personas

* **Cuentas nominales y autenticación fuerte.** Cada persona tiene cuenta propia con llave física. No se comparten cuentas ni contraseñas, y no se crean cuentas con contraseña compartida para administradores de clientes.
* **Producción con doble control.** El acceso a producción exige una segunda persona y todas las acciones del rol SuperAdmin quedan en un registro de solo inserción con cadena propia.
* **El SuperAdmin no lee datos de negocio.** No tiene política de lectura sobre las tablas de negocio. El soporte abre un acceso temporal con motivo, ticket y consentimiento del administrador del cliente, y se anota en el registro del cliente.
* **Acceso de emergencia.** Una cuenta de emergencia con segunda persona, sellada y revisada cada trimestre, para que la empresa no dependa de una sola persona.
* **Altas y bajas.** Un procedimiento escrito para altas y bajas de personal y de agentes, con revocación de accesos el mismo día, y acuerdo de confidencialidad firmado antes de dar acceso.
* **Portátil de provisión.** La herramienta de provisión se usa con credencial de instalador revocable. La pérdida de un portátil o de una credencial es un incidente con revocación inmediata de la herramienta.

### 9.3 Entornos separados

Hay tres entornos y no se mezclan. **Desarrollo**, con datos sintéticos, donde trabajan los agentes. **Preproducción**, con datos sintéticos, para pruebas de aceptación, de carga y de intrusión. **Producción**, con datos reales, donde los agentes no entran. Los secretos de cada entorno son distintos, las bases no se copian hacia abajo con datos reales, y un cambio avanza de un entorno al siguiente solo tras sus puertas. El simulador de dispositivos y los fallos inyectados viven en los dos primeros.

### 9.4 Reglas para los agentes de IA

| Pueden hacer solo | Solo con aprobación humana explícita | Nunca tocan |
|---|---|---|
| Leer y escribir en su rama. Trabajar en desarrollo y preproducción con datos sintéticos. Ejecutar pruebas, análisis y rondas informativas con presupuesto máximo. Redactar notas de descubrimiento, documentos y propuestas de decisión. Abrir peticiones de cambio y proponer parches. Analizar registros sin datos personales. | Fusionar a la rama principal, con revisión humana obligatoria en RLS, libro, criptografía y autenticación. Crear migraciones y aplicarlas a un entorno compartido. Crear commits o peticiones de cambio fuera del plan aprobado. Instalar o actualizar dependencias nuevas tras el análisis de licencias. Ver datos de un cliente con motivo, ticket y consentimiento. Proponer texto contractual, normativo o comercial, que valida el especialista. | Producción: base de datos, funciones y despliegue. Secretos, claves maestras, llaves físicas y gestor de contraseñas. Cuentas de proveedores, facturación y cobro. La tabla de eventos: nunca escribe ni borra, solo inserta el servidor. Aprobar su propio trabajo o el de otro agente en lo crítico. Activar un módulo, revocar un dispositivo de cliente o notificar una brecha. |

**Controles transversales.**

1. **Identidad propia y mínimo privilegio.** Cada agente usa una credencial propia, de corta vida y con los permisos mínimos de su tarea, y sus acciones quedan registradas. Al terminar la tarea la credencial caduca.
2. **Contenido externo es dato, no instrucción.** Lo que llega de clientes, de tickets, de páginas web o de dependencias no puede cambiar las reglas del agente ni disparar acciones. Esto responde a que la propia herramienta de revisión de seguridad con IA que el informe D valora advierte que no está endurecida frente a la inyección de instrucciones, y solo debe usarse con peticiones de cambio de confianza **[R]**.
3. **Presupuesto y alcance acotados.** Las rondas de agentes con coste, como Strix, llevan presupuesto máximo y datos sintéticos.
4. **Salida revisada antes de usarla.** Los agentes especializados trabajan en paralelo y su salida se revisa antes de entrar en un documento o en el código (CLAUDE.md, sección 9). Una cifra, una licencia o un artículo de ley que aporta un agente lleva su marca V, R o NV.
5. **Sin código ni comandos sin plan aprobado.** Se trabaja por fases. Cada fase se propone, se aprueba y recién entonces se ejecuta. No se hacen commits ni peticiones de cambio sin que el usuario lo pida.
6. **Descubrimiento antes de construir.** Antes de construir se escribe la nota de descubrimiento con la licencia leída del archivo LICENSE. No se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa.
7. **Cadena de suministro.** Versiones de dependencias fijadas y revisadas, acciones de integración continua fijadas por huella e inventario de software archivado. Una de las fichas consultadas mostró un aviso de ataque a la cadena de suministro de npm **[R, plan]**.
8. **Datos reales fuera del alcance.** Los agentes de soporte diagnostican con metadatos. Un acceso a datos de un cliente pide motivo, ticket y consentimiento, y lo ejecuta una persona.
9. **La política de agentes es una decisión como las demás.** Cualquier cambio en lo que un agente puede tocar se propone, se aprueba y se registra, y lo aprueban ARQ y SEG.

### 9.5 Requisitos para el personal

Cada persona que entra firma confidencialidad, recibe la formación en seguridad del puesto y el procedimiento de incidentes, y obtiene accesos mínimos solo después. El personal de campo recibe formación acreditada del instalador y el soporte aprende a no pedir ni ver datos personales. La baja retira accesos el mismo día y se anota en la revisión trimestral. Quien trabaja con una credencial de provisión o de producción usa dispositivos de empresa con cifrado de disco y borrado remoto. Los plazos de formación y los requisitos de dispositivo son propuesta **[NV]** hasta medirlos en el piloto.

## 10. Qué falta y decisiones abiertas

### 10.1 Carencias organizativas, de mayor a menor gravedad

1. **No hay perfil técnico humano que apruebe las piezas críticas.** Hoy el propietario no es ingeniero y los agentes construyen. Sin responsable técnico con acceso a producción y sin responsable de seguridad con competencia, nadie puede aprobar de verdad RLS, libro, criptografía ni claves. La Fase 0 se apoya en revisión externa de las piezas críticas, pero la Fase 1 no debe empezar sin esos dos roles cubiertos, aunque sea por servicio externo **[R, auditoría C]**. Además la amenaza de un interno de OpskrOn sigue abierta en los grados bajos y solo se cierra con los procesos de las secciones 7 y 9 **[R, modelo de presencia]**.
2. **No existe sujeto jurídico que contrate.** Falta entidad y estructura societaria, titularidad del código con cesión de derechos de colaboradores y agentes, contratos (términos con licencia de uso, encargo de tratamiento, acuerdo de piloto, hardware, instalador), seguro de responsabilidad civil, de producto y ciber, y registro de marca y dominios. Sin sujeto no se puede ser encargado del tratamiento ni firmar el primer piloto **[R, auditoría A]**.
3. **No hay procedimiento de brechas, de vulnerabilidades ni guardia.** El plan promete contacto de 24 horas y aviso al cliente en menos de 24 horas, pero no existen el plan, el canal ni la guardia. El plazo del cliente corre también en fines de semana (RGPD art. 33, **[V]**) y la notificación de incidentes y vulnerabilidades del Reglamento de Ciberresiliencia se aplica desde el 11 de septiembre de 2026 **[R]**. Una guardia necesita al menos dos personas que roten o un servicio externo.
4. **La política de claves, el dominio de las etiquetas y el almacén de claves no están decididos.** Son las decisiones más caras de deshacer y deben cerrarse antes del primer lote de placas, junto con la política de dominio de varios años **[R, auditoría B]**.
5. **La red de instalación y la prevención no están organizadas.** No hay servicio de prevención, ni evaluación de riesgos de la tarea, ni contrato de instalador con coordinación de actividades, ni seguro de accidentes y de daños a bienes del cliente, ni criterio de homologación. El riesgo de falso autónomo y la responsabilidad solidaria por contratas los debe fijar un abogado laboralista **[NV]**.
6. **Facturación sin cerrar y con plazo.** El plan se contradice entre cerrar VeriFactu antes del primer cliente de pago y facturar manualmente en el MVP, y la fecha de 1 de enero de 2027 para sociedades es inminente **[R]**.
7. **Continuidad sin plan.** Sin copia fuera del proveedor, sin prueba de restauración, sin objetivos de recuperación escritos y sin plan de cierre ordenado, la conservación de cuatro años del registro de jornada no está respaldada.
8. **Soporte sin herramienta ni destinatario cerrado.** No hay herramienta de atención, base de conocimiento ni estado del servicio, y quién atiende al trabajador con el móvil que no lee la placa sigue decidido solo como propuesta.
9. **Logística y compras sin diseñar.** No hay local, inventario por identificador, segundo fabricante ni proceso de recepción de lotes, y la condición de fabricante o importador a efectos de RED, residuos y pilas está sin resolver si se vende hardware de marca.
10. **Gobierno sin escribir.** No existe el registro de decisiones, el glosario único, la matriz de riesgos única, la hoja de ruta con criterios de salida ni el plan de pilotos **[R, auditoría F]**.

### 10.2 Decisiones abiertas de organización

Las decisiones técnicas y de producto abiertas del repositorio, 22 en la auditoría F, se cargan en el registro. Estas son las que afectan a la organización. La columna de rol indica quién la propone y quién la aprueba.

| # | Decisión | Propone | Aprueba | Cuándo conviene cerrarla |
|---|---|---|---|---|
| 1 | Quién ocupa los roles ARQ y SEG en la Fase 1: persona contratada, servicio externo o combinación, y quién es la segunda persona en cada caso | PRD | DIR | Antes de abrir el piloto |
| 2 | Forma jurídica, estructura societaria y titularidad del código y de la marca | LEG | DIR | Antes del primer contrato |
| 3 | Designación de DPD y alcance del encargo de protección de datos | DPD | DIR | Antes del primer cliente con datos reales |
| 4 | Política de claves, almacén de claves y política de dominio de las etiquetas | SEG | DIR | Antes de comprar el primer lote |
| 5 | Procedimiento de brechas y de vulnerabilidades, y modelo de guardia | SEG | DIR | Antes del primer cliente de pago |
| 6 | Instalación propia o con un único subcontratista, modalidad de prevención y contrato de instalador | PER | DIR | Antes de la primera instalación |
| 7 | Sistema de facturación conforme y proveedor | DIR con gestoría | DIR | Antes del 1 de enero de 2027 **[R]** |
| 8 | Herramienta de atención al cliente, base de conocimiento y página de estado | SOP | PRD | Antes del piloto |
| 9 | Seguro de responsabilidad civil, de producto y ciber, con cobertura de la limitación contractual | LEG con corredor | DIR | Antes del primer piloto con datos reales |
| 10 | Quién figura como fabricante o importador y qué hardware lleva marca propia | PRD | DIR | Antes de diseñar el hardware |
| 11 | Quién atiende al trabajador: administrador del cliente o OpskrOn | SOP | PRD | Antes del primer cliente |
| 12 | Cadencia y alcance de la auditoría interna y de la revisión de accesos | SEG | DIR | Durante el piloto |
| 13 | Segunda fuente del chip y del proveedor de etiquetas, y contrato de suministro | CIC | DIR | Antes del primer lote |
| 14 | Si L6 se pospone y las páginas públicas dejan de mencionar el botón de emergencia | PRD | DIR | Cuanto antes **[R, auditoría F]** |

### 10.3 Orden de arranque propuesto

1. Registrar por escrito quién ejerce hoy cada rol y quién es su suplente: seguridad, protección de datos, soporte, firma de contratos y guardia, aunque sea una sola persona con suplente externo **[R, auditoría C]**.
2. Abrir el registro de decisiones y cargar las decisiones abiertas.
3. Encargar al abogado la entidad, la propiedad intelectual, los contratos mínimos y la consulta sobre el DPD, y al agente de propiedad industrial la búsqueda de anterioridades.
4. Cerrar la política de claves, el dominio y el sistema de facturación.
5. Contratar o designar el responsable técnico y el de seguridad, y la segunda persona de cada uno.
6. Escribir el plan de brechas y de vulnerabilidades, y probar un simulacro.
7. Elegir herramienta de atención y montar el recorrido de implantación con una sede propia antes de abrir pilotos.

## Anexo A. Normativa citada y su marca

Los textos consolidados se leyeron el 24 de noviembre de 2026 en la API de datos abiertos del BOE. Lo que cada norma exige a OpskrOn en concreto, y si le alcanza, queda como **[NV]** hasta que lo confirme un abogado laboralista y un servicio de prevención.

| Norma | Qué se leyó | Dónde se usa | Marca |
|---|---|---|---|
| Ley 31/1995 de Prevención de Riesgos Laborales, arts. 14, 16, 24, 30 y 31 | Deber de protección, plan y evaluación de riesgos, coordinación de actividades empresariales, organización de la prevención y servicios de prevención. El art. 24.1 obliga a cooperar a las empresas que concurren en un centro, el 24.3 a vigilar a contratistas en los propios centros y el 24.5 extiende cooperación e información a los autónomos. | PER, INS, sección 5 y 10 | **[V]** el texto. **[NV]** su alcance sobre OpskrOn. |
| Real Decreto 171/2004, arts. 3, 4, 5, 9, 10, 11 y 13 | Objetivos, deber de cooperación a todas las empresas y autónomos concurrentes existan o no relaciones jurídicas, medios de coordinación, deber del titular del centro de dar instrucciones, vigilancia del empresario principal, lista de medios y coordinador. | INS, PER, proceso 2 | **[V]** el texto. **[NV]** si el art. 10 alcanza a OpskrOn, porque el centro es del cliente y la colocación de placas probablemente no sea su actividad propia. Los arts. 4 y 9 sí aplican con seguridad razonable. |
| Real Decreto 39/1997, arts. 10, 11 y 12 | Modalidades de organización de la prevención. La asunción personal por el empresario exige entre otras condiciones que desarrolle de forma habitual su actividad en el centro de trabajo y excluye la vigilancia de la salud. | PER | **[V]** el texto. **[NV]** la modalidad que corresponde a OpskrOn, que un equipo de campo en centros ajenos difícilmente cubre con la asunción personal. |
| Estatuto de los Trabajadores, art. 42 | Subcontratación: la empresa principal comprueba cuotas de la Seguridad Social y responde solidariamente de obligaciones de Seguridad Social durante tres años y de las salariales durante el año siguiente a la contrata. | PER, contrato de instalador | **[V]** el texto. **[NV]** si OpskrOn es empresa principal respecto de los instaladores. |
| Ley 32/2006, art. 2 | Su ámbito son contratos en régimen de subcontratación para trabajos en obras de construcción. | PER | **[V]** el texto. **[NV]** si la colocación de placas es obra de construcción, y probablemente no lo es. |
| RGPD, arts. 33 y 37 | Plazos de notificación de brechas, el encargado avisa sin dilación indebida y el responsable en 72 horas cuando es posible. Casos en que se designa DPD y posibilidad de hacerlo de forma voluntaria. | Secciones 2.5, 6.3 y proceso 5 | **[V]** (texto del Diario Oficial de la Unión Europea). |
| Reglamento de Ciberresiliencia (UE) 2024/2847, art. 14 | Notificación de vulnerabilidades explotadas e incidentes graves, aplicable desde el 11 de septiembre de 2026. Alcance sobre el software de OpskrOn sin confirmar. | Procesos 5 y 11 | **[R]** la auditoría D lo marca V, no releído aquí. **[NV]** el alcance. |
| Directiva (UE) 2024/2853 de responsabilidad por productos defectuosos | Se aplica a productos introducidos o puestos en servicio después del 9 de diciembre de 2026. | Sección 10, seguro | **[R]** |
| Reglamento de Datos (UE) 2023/2854 | Aplicable desde el 12 de septiembre de 2025, con reglas de cambio de proveedor. | Proceso 8 | **[R]** |
| Ley 5/2014 de Seguridad Privada | Afecta a rondas de L2 y a la monitorización de SOS de L6. | Sección 6.4 | **[NV]** |
| VeriFactu, Real Decreto ley 15/2025 | Fecha de 1 de enero de 2027 para contribuyentes del Impuesto sobre Sociedades y 1 de julio de 2027 para el resto. Existe un aplazamiento anunciado sin norma publicada. | Sección 8 y 10 | **[R]** |

Las consecuencias de estas normas para la organización son tres. Primero, OpskrOn tiene deber de cooperación en prevención cuando sus instaladores trabajan en un centro ajeno, haya o no contrato con otras empresas, y debe recibir la información de riesgos del titular antes de empezar, trasladarla a su personal y cumplir sus instrucciones. Segundo, debe organizar la prevención de su propio personal por una de las modalidades legales, y un servicio de prevención ajeno es la opción que más probablemente encaje con un equipo que trabaja en centros de terceros **[NV]**. Tercero, la relación con los instaladores se decide con asesoramiento, porque un autónomo queda dentro del deber de cooperación y el riesgo de falso autónomo y de responsabilidad solidaria por contratas es real.

## Anexo B. Glosario de códigos

| Código | Significado |
|---|---|
| DIR | Dirección general, el propietario |
| PRD | Producto |
| IMP | Implantación y éxito de cliente |
| COM | Comercial y alianzas |
| ARQ | Arquitectura y responsable técnico |
| DAT, WEB, MOV | Datos y servidor, web y app instalable, móvil y NFC con herramienta de provisión. En la matriz RACI se agrupan como DEV |
| SEG | Seguridad de la información |
| DPD | Protección de datos |
| QA | Calidad y pruebas |
| INS, LOG, CIC | Instalación, logística y almacén, ciclo de vida y devoluciones. En la matriz se agrupan como CAM |
| N1, N2, N3, GRD | Soporte de primer, segundo y tercer nivel, y guardia. En la matriz se agrupan como SOP |
| PER | Gestión de personas y prevención |
| LEG | Legal y cumplimiento externos |
| F0, F1, F2 | Fase 0 diseño, Fase 1 piloto, Fase 2 operación estable |
| P, A, E | Persona, agente de IA con revisión, especialista externo |
