# Política de seguridad de la información y políticas temáticas de OpskrOn

Versión 0.1, 19 de diciembre de 2026. Estado: **borrador de trabajo, pendiente de aprobación por la dirección**. Hasta que el propietario lo apruebe y lo fije con fecha, este documento no obliga a nadie ni es evidencia del control 5.1. Redacta la política general (cláusula 5.2 de la norma) y doce políticas temáticas. Cada regla parte de algo que el producto o el proceso ya hacen según el repositorio; las reglas que todavía no se cumplen se señalan en el apartado 14.

**Marcas.** V: leído en el archivo citado el 19-12-2026. R: lo afirma un documento del repositorio. NV: propuesta del equipo sin verificar. Los plazos, las periodicidades y los objetivos de recuperación de este documento son **propuestas del equipo (NV)**: los aprueba o los cambia el propietario. La redacción de la norma no se ha leído (NV).

**Cómo se lee cada política.** Todas tienen el mismo orden: objetivo, alcance, reglas numeradas, responsable y evidencia. «El propietario» designa a la dirección mientras no haya otra persona. «El equipo» designa al equipo de construcción, formado por agentes de IA bajo las reglas de `CLAUDE.md`.

---

## 1. POL-00. Política de seguridad de la información

**Objetivo.** OpskrOn guarda evidencia de lo que ocurre en el trabajo de campo de otras empresas y los datos personales de sus personas trabajadoras. Su valor es que esa evidencia no se mezcla entre empresas, no se altera sin que se note y se puede recuperar. Esta política fija cómo se protege.

**Alcance.** El servicio descrito en `01_alcance_y_contexto.md`, las personas, los procesos y los proveedores que intervienen.

**Compromisos de la dirección.**

1. Proteger la confidencialidad, la integridad y la disponibilidad de los datos de los clientes y de OpskrOn, y cumplir los requisitos legales y contractuales del registro de `01_alcance_y_contexto.md`.
2. Evaluar los riesgos con el método de `03_activos_y_riesgos.md`, tratarlos y no abrir el servicio a clientes reales con un riesgo crítico sin tratar.
3. Dotar de recursos al sistema de gestión y decidir cada gasto de seguridad por escrito.
4. Mejorar de forma continua el sistema de gestión.
5. No afirmar en lo público ninguna certificación, garantía o estado de seguridad que no exista ni se pueda demostrar (`CLAUDE.md` sección 9, regla del 19-12-2026).

**Objetivos de seguridad medibles.** Se miden con los indicadores del apartado de indicadores de `05_procedimientos_y_registros.md`.

| Objetivo | Meta propuesta (NV) |
|---|---|
| O1. Aislamiento entre empresas | Cero tablas de negocio sin RLS ni prueba de aislamiento; cero fugas entre empresas |
| O2. Integridad de la evidencia | La cadena del libro verifica en el 100 % de las empresas en cada comprobación |
| O3. Notificación en plazo | 100 % de brechas y vulnerabilidades explotadas notificadas dentro de los plazos legales |
| O4. Recuperación | Restauración probada al menos cada trimestre; tiempo y punto de recuperación dentro de POL-04 |
| O5. Vulnerabilidades | Cero vulnerabilidades críticas abiertas fuera de plazo |
| O6. Mejora | Todo hallazgo de auditoría y todo incidente con acción correctiva cerrada en su fecha |

**Roles.**

| Papel | Quién | Responsabilidad |
|---|---|---|
| Dirección | El propietario | Aprobar políticas, aceptar riesgos, dotar recursos, presidir la revisión por la dirección |
| Responsable del SGSI | El propietario hasta que designe a otra persona, con un sustituto nombrado | Mantener el sistema, los registros y los indicadores |
| Equipo de construcción | Agentes de IA bajo las reglas de `CLAUDE.md` | Aplicar los controles y producir la evidencia |
| Revisor técnico independiente | Persona humana por contratar (D-037) | Revisar el código crítico y firmar el informe |
| Auditor interno | Persona ajena al desarrollo, por contratar | Auditar el sistema una vez al año |
| Asesor legal | Abogado por contratar | Confirmar los requisitos legales |

**Excepciones.** Toda excepción a una política se pide por escrito, indica el riesgo y la fecha de fin, y la aprueba el propietario. Se anota en el registro de acciones correctivas (R-NC).

**Revisión.** Cada año, al cambiar el alcance, tras un incidente grave y al cambiar un requisito legal.

---

## 2. POL-01. Control de acceso

**Objetivo.** Que cada persona y cada sistema acceda solo a lo que necesita.

**Alcance.** Cuentas de las empresas clientes en el producto, cuentas de OpskrOn y de sus proveedores, credenciales de sistemas y agentes.

**Reglas.**

1. **Mínimo privilegio.** El rol sale de la base de datos y no del navegador (`core.rol_usuario`). Se asigna el rol más bajo que cubra la tarea. Los roles del producto son operario, supervisor, dispatcher, administrador de la empresa, administrador de grupo y superadministrador (V, `docs/guias/ACCESOS_Y_ROLES.md`).
2. **Segundo factor.** Obligatorio para el administrador de empresa, el superadministrador y el administrador de grupo en el producto. Obligatorio para todas las cuentas de OpskrOn en los proveedores del registro, con preferencia por llaves de seguridad físicas.
3. **Cuentas personales.** Una cuenta por persona. No se comparten cuentas ni contraseñas. Las cuentas de prueba existen solo en el ensayo y no se reutilizan en producción (V, `docs/guias/ACCESOS_Y_ROLES.md` sección 6).
4. **Acceso privilegiado a producción.** Solo con tokens acotados y con caducidad. Las claves de servicio no llegan al navegador ni al código de la aplicación (V, regla `ops-clave-de-servicio-en-codigo` de `.semgrep/ops.yml`). Cada uso de herramientas de gestión se anota con motivo y fecha.
5. **Soporte a clientes.** OpskrOn solo accede a los datos de una empresa en una sesión de soporte que abre el administrador de esa empresa con segundo factor, con motivo, de 1 a 8 horas y con tope diario. El superadministrador no puede abrirla (V, D-100). Cada lectura queda en la cadena de la empresa.
6. **Altas y bajas.** Toda alta de un colaborador con acceso lleva acuerdo de confidencialidad firmado y lista de accesos concedidos. Toda baja retira todos los accesos el mismo día y rota los secretos que conocía (P-03).
7. **Revisión.** Los accesos de las cuentas de proveedores, los roles de plataforma y las sesiones de soporte se revisan cada trimestre (P-02).
8. **Contraseñas.** En el producto, mínimo de 10 caracteres y limitación de intentos (V, `supabase/config.toml`). En las cuentas de OpskrOn, gestor de contraseñas con contraseñas únicas de al menos 16 caracteres. Las contraseñas y los códigos de recuperación no se envían por correo ni por chat.
9. **Dispositivos.** Una persona solo usa un dispositivo vinculado y aprobado cuando la empresa lo exige; la vinculación y la revocación siguen POL-08.

**Responsable.** Propietario. **Evidencia.** Pruebas de base de datos de aislamiento y de acceso, registro de revisiones R-ACC, auditoría de administración.

---

## 3. POL-02. Criptografía y gestión de claves

**Objetivo.** Usar criptografía comprobada, con claves que solo conocen quienes deben y que se pueden rotar o destruir.

**Alcance.** Claves de OpskrOn, de las empresas y de los dispositivos.

**Reglas.**

1. **Algoritmos.** Cadena del libro con SHA-256 (`sha256-v1`); cifrado simétrico de secretos con AES-256-GCM y dato asociado; lecturas de placas NFC con el esquema SDM (AES-128 y CMAC) con claves derivadas por etiqueta y época; firmas de dispositivo con ECDSA P-256 y claves no exportables; códigos QR con HMAC firmado; llaves del teléfono con WebAuthn (V, `docs/descubrimiento/NFC_FICHAJE_SDM.md`, `supabase/functions/_shared/ia_externa_cifrado.ts`, `src/acceso/clave-dispositivo.ts`, `supabase/functions/_shared/passkey.ts`). No se inventan algoritmos propios ni se rebajan estos sin una decisión registrada.
2. **Transporte.** Solo https. La versión mínima de TLS y la cabecera de transporte estricto se verifican en producción (NV: no comprobadas).
3. **Generación.** Las claves y los secretos se generan dentro del entorno donde se usan y no pasan por el chat, el correo ni un documento (V, `CLAUDE.md` sección 9 y `docs/guias/MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md` apartado 3.2).
4. **Custodia.** La clave de envoltura de placas `OPS_KEK_SDM` tiene una copia cifrada fuera del servicio con acceso de dos personas. La pérdida de esa clave inutiliza todas las placas, de modo que su copia y su recuperación se ensayan una vez al año.
5. **Rotación.** Clave de servicio, secreto JWT y credenciales de roles de base de datos: al menos una vez al año, ante sospecha y al terminar la colaboración de una persona que las conoció. Claves de envoltura con versión para rotarlas (V, D-IA-6). Cambiar la época de una etiqueta invalida sus lecturas anteriores (V, D-NFC-02).
6. **Separación.** Las claves de producción y de ensayo son distintas y no se reutilizan.
7. **Destrucción.** La clave de cada persona y la de cada autor del libro se destruyen al suprimir sus datos; el libro conserva los hashes y deja de poder enlazar con la persona (V, D-030 y D-036). La destrucción se anota en el registro de supresiones.
8. **Inventario.** Todas las claves y secretos figuran en un inventario con propietario, ubicación, fecha de creación y fecha de rotación, sin guardar su valor.
9. **Compromiso.** Ante una sospecha de compromiso se aplica P-04: se revoca, se rota, se reprovisionan las etiquetas si procede y se revisa el libro.

**Responsable.** Propietario. **Evidencia.** Inventario de claves, registro de rotaciones, pruebas de vectores y del oráculo SDM (`scripts/ledger-ref.mjs`, `scripts/sdm_oraculo.py`).

---

## 4. POL-03. Desarrollo seguro y gestión de cambios

**Objetivo.** Que cada cambio llegue a producción con seguridad comprobada y trazable.

**Alcance.** Código, migraciones, funciones de borde, configuración y despliegue.

**Reglas.**

1. **Descubrimiento antes de construir.** Toda pieza nueva parte de una nota con lo que ya existe, su licencia leída del archivo `LICENSE` y la decisión adoptar, adaptar o construir. No se incorpora código AGPL, GPL ni BSL (V, `CLAUDE.md` sección 9).
2. **Decisión registrada.** Toda decisión de arquitectura se registra con su razón antes o junto con la implantación en `docs/REGISTRO_DE_DECISIONES.md`.
3. **Aislamiento.** Toda tabla con datos de negocio lleva `tenant_id`, RLS y una prueba de aislamiento entre dos empresas. Una tabla sin política no se fusiona (V, `CLAUDE.md` sección 4).
4. **Servidor decide.** El hash del libro, el grado de garantía y la geocerca los calcula el servidor y nunca el cliente (V, `CLAUDE.md` sección 5).
5. **Funciones privilegiadas.** Toda función con privilegios fija `search_path` y se limita a los esquemas que necesita. Solo el esquema `api` y los esquemas públicos declarados se exponen (V, D-PLAN-2 y `supabase/config.toml`).
6. **Puertas automáticas.** Ningún cambio se da por bueno si falla alguna: tipos, estilo, pruebas, licencias, compilación, secretos, vulnerabilidades de dependencias, análisis estático con las reglas propias, seguridad de los flujos de trabajo, pruebas de base de datos, restauración, concurrencia del libro y verificación de dispositivos (V, `.github/workflows/ci.yml`).
7. **Revisión independiente.** Los cambios en el libro, la criptografía, la autenticación, el cobro, las migraciones y la integración continua pasan por una revisión de otro modelo y, antes de cualquier dato real, por una persona técnica independiente (V, D-037 y `.github/CODEOWNERS`).
8. **Pruebas que fallan.** Una prueba que no falla cuando se rompe el código no cuenta: los bloques críticos llevan mutantes (V, `scripts/db_mutantes_*.py`).
9. **Compilación limpia.** Antes de publicar algo que se despliega se compila una copia limpia del repositorio con el mismo comando del servicio de despliegue (V, `docs/APRENDIZAJES.md` sección 3).
10. **Publicar.** Nada se une a `main` ni se publica en producción sin orden del propietario; nunca se hace un envío forzado (V, `CLAUDE.md` sección 9).
11. **Migraciones.** Cada migración es atómica, lleva su prueba de humo contra el entorno donde se aplica y su plan de reversa o de corrección hacia delante (V para la prueba de humo, `scripts/ensayo/aplicar_con_humo.py`; NV el plan de reversa).
12. **Entornos.** Desarrollo local, ensayo y producción están separados. Producción no recibe datos de prueba y los entornos de prueba no reciben datos reales (V, D-044 y D-080).
13. **Registro del cambio.** Cada cambio de producción queda en el registro de cambios R-CAM (P-01).
14. **Vulnerabilidades.** Se tratan con P-05.

**Responsable.** Propietario; el equipo ejecuta. **Evidencia.** Resultados de la integración continua, registro de decisiones, informes de subetapa, R-CAM.

---

## 5. POL-04. Copias de seguridad y continuidad

**Objetivo.** Poder recuperar el servicio y los datos tras un fallo, un error o un ataque.

**Alcance.** Base de datos, almacenamiento, claves, código y configuración.

**Reglas.**

1. **Objetivos propuestos (NV).** Punto de recuperación de 24 horas como máximo para los datos de las empresas y tiempo de recuperación de 24 horas, hasta que un análisis de impacto los confirme o los cambie. Los fija el propietario.
2. **Copias.** La base de producción usa copias automáticas del proveedor con recuperación a un punto en el tiempo, que exigen un plan de pago. El plan gratuito no cubre este requisito y no se usa con datos reales.
3. **Copias fuera del proveedor.** Un volcado cifrado de la base y de los metadatos de almacenamiento, fuera de la cuenta del proveedor, con la frecuencia que fije el análisis de impacto.
4. **Claves.** Las copias de las claves van aparte de las copias de datos y con acceso de dos personas (POL-02).
5. **Restauración probada.** Cada trimestre se restaura una copia en un entorno aparte y se comprueba que la cadena del libro verifica y que la cabecera publicada antes de la copia coincide. La prueba automática de CI hace este recorrido con datos sintéticos (V, `scripts/db-test-restauracion.sh`); la prueba trimestral lo hace sobre la copia del proveedor (R-COP).
6. **Continuidad.** Hay un plan escrito de qué hacer si cae el proveedor de base de datos o de alojamiento: comunicar al cliente, seguir trabajando sin red con la cola cifrada de la aplicación y restablecer. Las aplicaciones de campo siguen registrando sin red y envían al volver la conexión con reintentos idempotentes (V, D-ALTA-08).
7. **Persona sustituta.** Existe una segunda persona con acceso a las cuentas críticas y a las instrucciones para operar el servicio en una ausencia larga del propietario.
8. **Análisis de impacto.** Se hace una vez antes de abrir a clientes reales y cada año.

**Responsable.** Propietario. **Evidencia.** Registros de restauración R-COP, plan de continuidad, informe del análisis de impacto.

---

## 6. POL-05. Gestión de incidentes y notificación

**Objetivo.** Detectar, contener y notificar a tiempo, y aprender de cada incidente.

**Alcance.** Cualquier evento que afecte o pueda afectar a la confidencialidad, la integridad o la disponibilidad de datos o servicios de OpskrOn o de sus clientes.

**Definiciones.** Un **evento** es una observación sin valoración. Un **incidente** es un evento que daña o puede dañar. Una **brecha de datos personales** es toda violación de la seguridad que ocasiona la destrucción, la pérdida o la alteración accidental o ilícita de datos personales, o la comunicación o el acceso no autorizados a ellos (V, art. 4.12 del RGPD, tal como lo cita `docs/plantillas_rgpd/05_procedimiento_y_registro_de_brechas.md`).

**Reglas.**

1. **Aviso.** Cualquier persona que sospeche un incidente avisa de inmediato a la persona responsable por el canal de seguridad. No hace falta certeza.
2. **Severidad.** S1 afecta a datos personales de varias empresas o a la integridad del libro; S2 afecta a una empresa o a la disponibilidad prolongada; S3 es un fallo contenido sin datos; S4 es un evento sin impacto.
3. **Contención.** Se contiene primero: revocar dispositivos, cerrar sesiones, rotar secretos, apagar un módulo, revocar placas (V, `docs/guias/MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md` apartados 3.4 a 3.7).
4. **Evidencia.** Se conservan los registros del incidente antes de limpiar nada. El libro y la auditoría de administración son la evidencia primaria.
5. **Como encargada del tratamiento.** OpskrOn avisa al cliente sin dilación indebida, y como objetivo interno en menos de 24 horas desde que lo conoce, para que el cliente cumpla las 72 horas del RGPD (V, art. 33.2 del RGPD y la recomendación de la AEPD en `docs/plantillas_rgpd/05_procedimiento_y_registro_de_brechas.md`; el objetivo de 24 horas es una propuesta del catálogo, NV).
6. **Como posible fabricante.** Si el abogado confirma que OpskrOn es fabricante de un producto con elementos digitales, una vulnerabilidad activamente explotada o un incidente grave se notifican con alerta temprana a las 24 horas, notificación a las 72 horas e informe final a los 14 días de disponer de una corrección o al mes en caso de incidente, por la plataforma única que opera la ENISA (V, fechas y plazos en las páginas de la Comisión Europea; NV los números de artículo; V desde el 11-09-2026, `docs/abogado/PREGUNTAS_NUEVAS.md` N101). Mientras no haya respuesta, **se opera como si lo fuera**, por precaución.
7. **Comunicación.** Las comunicaciones a clientes, autoridades y público las aprueba el propietario con el abogado cuando sea posible. No se divulgan detalles técnicos que faciliten un ataque antes de corregirlo.
8. **Registro y cierre.** Todo incidente se registra (R-INC), con cronología, decisiones, notificaciones y causa raíz. Se revisa en un plazo de 10 días laborables desde el cierre y genera acciones correctivas si procede.
9. **Simulacro.** Al menos una vez al año se ensaya un incidente con un caso ficticio.

**Responsable.** Propietario. **Evidencia.** Registro R-INC, informes posteriores, registro de simulacros.

---

## 7. POL-06. Proveedores y encargados

**Objetivo.** Que los proveedores de los que depende OpskrOn y los subencargados mantengan un nivel de seguridad adecuado.

**Alcance.** Todo proveedor que presta servicios o trata datos para OpskrOn (registro de `03_activos_y_riesgos.md`).

**Reglas.**

1. **Antes de contratar.** Se evalúa el proveedor con la lista de P-06: qué datos trata, dónde, qué certificaciones o informes tiene, con quién subcontrata, qué plazo da para avisar de una brecha y cómo se sale del servicio. Si trata datos personales, firma un acuerdo de tratamiento. Los acuerdos se firman a nombre del titular legal.
2. **Criterios de elección.** Preferencia por proveedores que alojen datos en la Unión Europea y que puedan entregar un informe de seguridad. Un proveedor de IA se admite con los criterios de D-IA-3.
3. **Registro.** Los proveedores y sus acuerdos se inscriben en el registro de proveedores con su criticidad.
4. **Revisión anual.** Se revisan certificados, incidentes y cambios de condiciones de cada proveedor crítico.
5. **Cambios.** Los cambios de plan, de región o de condiciones se anotan como cambios (P-01).
6. **Salida.** Cada proveedor crítico tiene una estrategia de salida escrita: dónde se exportan los datos, en qué formato y cuánto tarda.
7. **Como encargada del tratamiento de sus clientes.** OpskrOn solo trata datos según las instrucciones del cliente, informa a los clientes de cualquier incorporación o sustitución de subencargado con antelación razonable, impone a cada subencargado las mismas obligaciones y permite auditorías razonables mediante la plantilla de `07_paquete_de_confianza/plantilla_respuesta_auditorias_de_proveedor.md` (V para la estructura del contrato, `docs/plantillas_rgpd/03_contrato_encargado_tratamiento.md`; el texto lo revisa el abogado).

**Responsable.** Propietario. **Evidencia.** Registro de proveedores, evaluaciones R-PRO y acuerdos archivados.

---

## 8. POL-07. Trabajo remoto

**Objetivo.** Proteger la información cuando se trabaja fuera de un puesto gestionado.

**Alcance.** Equipos y lugares desde los que el propietario y los colaboradores acceden al servicio.

**Reglas.**

1. **Equipos.** Disco cifrado, bloqueo de pantalla automático en cinco minutos como máximo, sistema y navegador actualizados con parches críticos en 14 días y cortafuegos y protección contra malware del sistema activos.
2. **Cuentas.** Acceso a los sistemas con el segundo factor y gestor de contraseñas (POL-01). No se guardan secretos en notas sin cifrar ni en el escritorio.
3. **Redes.** No se administran sistemas de producción desde redes públicas sin una conexión protegida.
4. **Equipo dedicado.** El ordenador de provisión de placas es de uso exclusivo, con disco cifrado y sesión del administrador, y no guarda claves (V, `docs/guias/MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md` apartado 3.2 punto 5).
5. **Lugares.** No se tratan datos restringidos donde otras personas puedan verlos o escucharlos.
6. **Pérdida o robo.** Se avisa en menos de una hora, se revocan las sesiones y los tokens de ese equipo y se aplica POL-05.
7. **Comprobación.** Cada año se comprueban y se registran los puntos 1, 2 y 4.

**Responsable.** Propietario. **Evidencia.** Lista de comprobación anual de equipos (R-ACC).

---

## 9. POL-08. Dispositivos

**Objetivo.** Controlar los dispositivos que registran evidencia y los que administran el servicio.

**Alcance.** Equipos de OpskrOn y terminales de campo: móviles personales, tabletas, PDAs, placas y tarjetas NFC.

**Reglas.**

1. **Clave propia.** Cada dispositivo de campo se registra con una clave propia que no se puede exportar. Las peticiones de dispositivos no registrados o revocados se rechazan (V, `CLAUDE.md` sección 5, `src/acceso/clave-dispositivo.ts`).
2. **Vinculación.** La empresa elige entre tres modos: apagada, avisar o exigir. Con «exigir», solo fichan los dispositivos aprobados (V, D-ACC-9).
3. **Revocación.** El administrador o el superadministrador revoca un dispositivo con efecto inmediato en el servidor. En cuanto el dispositivo se reconecta, se borran los datos de la aplicación; en un móvil personal solo esos datos, nunca el teléfono (V, `CLAUDE.md` sección 5 y `dispositivos.revocar_dispositivo` en `supabase/migrations/20261201000100_dispositivos.sql`). Un dispositivo que nunca vuelve a conectarse no se borra, por eso la revocación en el servidor es el control principal.
4. **Placas y tarjetas.** Una persona solo tiene una tarjeta viva; las placas perdidas, movidas o manipuladas se revocan antes de instalar otra; el UID antiguo no se reasigna (V, `docs/guias/MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md` apartados 3.5 a 3.7).
5. **Requisitos mínimos.** Las terminales de campo corren un sistema operativo con soporte de parches y sin modificaciones de privilegio (NV: requisito propuesto, sin mecanismo de comprobación hoy). La aplicación nativa añadirá atestación cuando esté disponible.
6. **Hardware de OpskrOn.** Se inventaría con número de serie y estado. El hardware que se alquile o se preste lleva contrato revisado por el abogado y se borra al devolverse.
7. **Fin de vida.** Los dispositivos retirados se borran de los datos de la aplicación y se revocan en el servidor.

**Responsable.** Propietario. **Evidencia.** Pruebas de dispositivos, registro de revocaciones, inventario de hardware.

---

## 10. POL-09. Retención y borrado

**Objetivo.** Conservar los datos solo el tiempo necesario y destruirlos con garantías.

**Alcance.** Datos de clientes tratados por OpskrOn como encargada y datos propios.

**Reglas.**

1. **El cliente decide.** El cliente fija los plazos de cada tipo de dato dentro de lo que la herramienta admite: foto de 7 a 365 días, chat de 1 a 3650 días por canal, ausencias con mínimo propuesto de cuatro años, registro de jornada cuatro años (V, `docs/plantillas_rgpd/06_politica_de_conservacion_por_tipo_de_dato.md`; el plazo del registro es del art. 34.9 del Estatuto, R).
2. **Valores de partida.** El estándar de plataforma ofrece valores por defecto versionados, que el cliente puede cambiar.
3. **Borrado automático.** Las fotos y firmas vencidas se purgan cada día según la retención de la empresa; el chat vence según su plazo (V, D-FICH-15 y D-EQ-14).
4. **Supresión de personas.** La supresión destruye la clave de la persona y deja los hashes sin enlace posible (V, D-030 y D-036). El texto cifrado de los datos de contacto se borra.
5. **Fin de contrato.** Al terminar el servicio, OpskrOn devuelve los datos al cliente en formato exportable y los borra en el plazo del contrato de encargo. Las claves de las placas se revocan por defecto (V, D-007, D-078 y D-106).
6. **Copias.** Los datos suprimidos desaparecen de las copias del proveedor en el plazo que este fije; ese plazo se documenta y se informa al cliente.
7. **Datos propios de OpskrOn.** Los registros del sistema de gestión (actas, auditorías, incidentes, revisiones) se conservan al menos tres años (propuesta NV). Los registros de seguridad y los registros técnicos de los proveedores se conservan el tiempo que fije el cliente y el proveedor, y se declaran en el registro de actividades.
8. **Evidencia.** Cada supresión relevante se anota con fecha y quién la ejecutó.

**Responsable.** Propietario. **Evidencia.** Pruebas de purga, registro de supresiones, política por cliente.

---

## 11. POL-10. Uso de IA en el desarrollo

**Objetivo.** Usar agentes de IA para construir y revisar sin que degraden la seguridad ni la trazabilidad.

**Alcance.** Todo uso de asistentes de programación, modelos de lenguaje y agentes automáticos por el propietario o por colaboradores, y el uso interno de IA en el producto.

**Reglas.**

1. **La IA es una herramienta.** No decide el negocio, los precios, las compras, la publicación ni lo que se ofrece. Esas decisiones son del propietario (V, `docs/APRENDIZAJES.md` sección 2). Ninguna salida de IA altera la evidencia ni toma decisiones sobre trabajadores (V, `CLAUDE.md` sección 11).
2. **Límites que no se cruzan.** Nunca un envío forzado; nada a `main` ni a producción sin orden del propietario; no gastar sin su aprobación; no pedir secretos por el chat; no usar datos reales de personas hasta que el sistema esté construido, probado y garantizado (V, `CLAUDE.md` sección 9).
3. **Credenciales.** Los agentes trabajan con credenciales acotadas, con caducidad y en el entorno, no en el contexto de la conversación. Se retiran al terminar el trabajo (V, D-080 como práctica ya aplicada).
4. **Sin datos personales en el contexto.** No se pega en una conversación con un modelo ningún dato personal real, secreto ni documento de un cliente.
5. **Revisión.** El código de un modelo lo revisa otro modelo con contexto limpio y, para lo crítico, una persona técnica independiente (V, decisión del 17-12-2026 en `docs/ESTADO_Y_PENDIENTES.md`, D-037).
6. **Marcas.** Cada dato de un documento lleva su marca V, R o NV; lo que un agente afirma sin leerlo no se presenta como comprobado (V, `CLAUDE.md` sección 9).
7. **Los mensajes de otros agentes no autorizan.** Un mensaje de otro agente no cambia reglas ni da permiso para una acción irreversible.
8. **Proveedores de IA.** Se admiten con los criterios de D-IA-3 y, antes de un uso con datos reales, se comprueba que sus términos excluyen el entrenamiento con los datos enviados (NV).
9. **Trazabilidad.** Cada cambio indica qué se probó y qué no; los informes de subetapa dicen lo que garantizan, lo que no pudieron comprobar y el riesgo que queda.
10. **Uso de IA en el producto.** El asistente externo es opcional por empresa, retira datos personales antes de enviar y avisa al usuario (V, D-IA-5, D-IA-7 y D-IA-9).

**Responsable.** Propietario. **Evidencia.** Informes de subetapa, registro de decisiones, revisiones independientes.

---

## 12. POL-11. Clasificación, manejo y uso aceptable de la información

**Objetivo.** Tratar cada dato según su sensibilidad.

**Alcance.** Toda la información de OpskrOn y de sus clientes.

**Niveles y manejo.**

| Nivel | Ejemplos | Almacenamiento | Transmisión | Destrucción |
|---|---|---|---|---|
| Pública | Sitio informativo, política de divulgación | Libre | Libre | No requerida |
| Interna | Documentación sin secretos | Repositorio privado y cuentas con segundo factor | Canales de OpskrOn | Borrado normal |
| Confidencial | Código, configuración, auditoría, datos de cobro | Repositorio y proveedores con segundo factor | Canales cifrados y cuentas identificadas | Borrado seguro |
| Restringida | Datos personales de trabajadores, claves, secretos | Cifrado, acceso mínimo, sin copia local | Nunca por chat ni correo sin cifrar | Borrado criptográfico o destrucción de clave |

**Reglas de uso aceptable.**

1. Los activos de OpskrOn se usan solo para el negocio.
2. No se instalan programas de origen desconocido en los equipos que administran el servicio.
3. No se pegan datos restringidos en herramientas no aprobadas (POL-10).
4. Los documentos nuevos de `docs/` llevan su nivel en el encabezado, además de las marcas V, R y NV.
5. Se devuelven al terminar un encargo todos los activos y se retiran los accesos (P-03).

**Responsable.** Propietario. **Evidencia.** Registro de activos y encabezados.

---

## 13. POL-12. Registro y monitorización

**Objetivo.** Poder detectar y reconstruir lo que ocurre.

**Alcance.** Producto, infraestructura y herramientas de OpskrOn.

**Reglas.**

1. **Qué se registra.** Cambios de administración, aperturas y cierres de soporte, revocaciones de dispositivos, rechazos del libro, intentos fallidos, ejecuciones de tareas programadas y cambios de configuración. El libro de administración es de solo inserción y se verifica con `ledger.verificar_auditoria` (V, `supabase/migrations/20261127000100_libro_inmutable.sql`).
2. **Qué no se registra.** El contenido de mensajes, el texto de las preguntas al asistente ni datos personales en los registros de errores (V, D-EQ-15 y D-IA-7). Los registros de errores se envían sin datos personales.
3. **Hora.** Los registros usan la hora del servidor; el día de la sede sigue la zona de la sede (V, D-030 y D-101).
4. **Alertas.** Un fallo de tarea programada, un pico de rechazos, una verificación de cadena fallida o un cambio de privilegios avisan al propietario por correo o notificación. El aviso solo existirá cuando se construya y se conecte el correo (NV).
5. **Revisión.** Se revisan los registros de seguridad cada mes.
6. **Retención.** Los registros de seguridad se conservan el tiempo de POL-09, sin superar lo que justifica su finalidad.

**Responsable.** Propietario. **Evidencia.** Verificaciones del libro, revisiones mensuales.

---

## 14. Reglas con brecha hoy

Estas reglas ya están escritas pero no se cumplen todavía. Las lagunas reales están en `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md` y no se redactan para lo público.

| Regla | Brecha | Pendiente |
|---|---|---|
| POL-01 punto 2: segundo factor en todas las cuentas de proveedores | No consta que esté activado en todas (NV) | 26 |
| POL-01 punto 4: tokens acotados y con caducidad | Los agentes usan tokens de gestión con privilegios amplios | 31 |
| POL-02 puntos 4 y 5: copia de la clave de envoltura con dos custodios y rotación anual | Sin segundo custodio; claves del ensayo sin rotar | 16 y 27 |
| POL-04 puntos 2 y 5: copias de pago y restauración trimestral probada | Plan gratuito; sin restauración en el servicio alojado | 9 |
| POL-05 puntos 5 a 9: procedimiento propio, contactos y simulacro | Sin definir | 17 |
| POL-07 punto 7: comprobación anual de equipos | Sin comprobar | 42 |
| POL-12 punto 4: alertas por correo o notificación | Sin correo ni notificaciones | 2 y 7 |
| POL-03 punto 12: entornos separados | Falta el proyecto de producción | 28 |
| POL-06 punto 1: acuerdos de tratamiento archivados | Sin archivar; no existe el titular | 1 |

## 15. Lo que este documento no pudo comprobar

* Ninguna regla se ha aprobado ni se ha probado en operación.
* No se leyó la norma ni ninguna guía de la entidad de certificación sobre el contenido mínimo de cada política.
* Los plazos y los objetivos de recuperación son propuestas del equipo sin contraste.
* No se comprobó qué ocurre con la versión mínima de TLS ni con la cabecera de transporte estricto en el alojamiento.
