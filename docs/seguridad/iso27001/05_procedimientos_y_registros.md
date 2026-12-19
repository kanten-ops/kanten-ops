# Procedimientos y registros modelo del sistema de gestión de OpskrOn

Versión 0.1, 19 de diciembre de 2026. Estado: **borrador de trabajo, pendiente de aprobación por la dirección**. Define once procedimientos (P-01 a P-11) y los registros que cada uno genera (R-xxx). Los procedimientos describen lo que el equipo ya hace en la práctica cuando existe evidencia en el repositorio, y proponen lo que falta cuando no la hay; la columna o línea correspondiente lo dice. Las plantillas de registro están **vacías a propósito**: ninguna fila de este documento es un registro real, y las filas de ejemplo van marcadas como ficticias.

**Marcas.** V: leído en el archivo citado el 19-12-2026. R: lo afirma un documento del repositorio. NV: propuesta sin verificar. Los plazos, las periodicidades y las metas son propuestas del equipo (NV) que decide el propietario. Los números de cláusula de la norma que se citan proceden de guías públicas (R); la norma no se ha leído.

**Dónde se guardan los registros.** Propuesta: `docs/seguridad/iso27001/registros/AAAA/`, un archivo por registro y año, con formato de texto, sin secretos y sin datos personales de clientes. El historial de Git da fecha e integridad. Cada registro lleva en el encabezado quién lo rellenó y el nivel de clasificación de POL-11. La carpeta no existe todavía y se crea al usar el primer registro.

---

## P-01. Gestión de cambios

**Objetivo.** Que ningún cambio llegue a un entorno sin decisión, prueba, revisión y registro. Controles: 8.32, 8.31, 8.9, 5.8.

**Quién.** El equipo propone y ejecuta; el propietario aprueba la publicación en producción.

**Pasos.**

1. **Decidir.** Se registra la decisión con su razón en `docs/REGISTRO_DE_DECISIONES.md` antes o junto con la implantación (V, `CLAUDE.md` sección 9). Un cambio de arquitectura o de seguridad sin decisión registrada no se fusiona.
2. **Descubrimiento.** Si construye algo nuevo, nota previa con lo que ya existe, su licencia y la decisión adoptar, adaptar o construir.
3. **Construir y probar.** En una rama de trabajo. Cada migración trae su prueba de aislamiento entre dos empresas (V, `CLAUDE.md` sección 4).
4. **Puertas automáticas.** La integración continua debe pasar completa: tipos, estilo, pruebas, licencias, compilación, secretos, vulnerabilidades, análisis estático, seguridad de los flujos de trabajo y base de datos con restauración y concurrencia (V, `.github/workflows/ci.yml`).
5. **Revisión según criticidad.** Los cambios en libro, criptografía, autenticación, cobro, migraciones e integración continua pasan por una revisión independiente (otro modelo, y persona técnica antes de datos reales). Los demás, por la revisión del equipo.
6. **Compilación limpia.** Antes de publicar algo que se despliega, se compila una copia limpia del repositorio con el mismo comando del servicio de despliegue (V, `docs/APRENDIZAJES.md` sección 3).
7. **Aprobación.** El propietario ordena por escrito la publicación. No se une nada a `main` ni se publica sin esa orden y nunca hay envío forzado (V, `CLAUDE.md` sección 9).
8. **Aplicar.** Migraciones una a una, atómicas, con prueba de humo contra el entorno (V, `scripts/ensayo/aplicar_con_humo.py`). Plan de corrección hacia delante o de reversa anotado antes de aplicar (NV: hoy no es obligatorio).
9. **Comprobar.** Verificación posterior en el entorno: respuesta de las funciones, estado de las tareas programadas y cadena del libro.
10. **Registrar.** Se completa R-CAM.

**Evidencia que se genera sola.** Resultados de CI de cada envío; historial de migraciones aplicadas y su prueba de humo; registro de decisiones.

### R-CAM. Registro de cambios de producción

| Campo | Contenido |
|---|---|
| Identificador | CAM-AAAA-NNN |
| Fecha y hora | |
| Entorno | Ensayo o producción |
| Qué cambia | Migración, función, configuración, dependencia, secreto |
| Decisión asociada | D-xxx |
| Riesgo y activos afectados | R-xx, A-xx |
| Pruebas | Enlace a la ejecución de CI y resultado |
| Revisión independiente | Sí o no, quién, fecha |
| Orden de publicación | Quién, cuándo |
| Plan de reversa o corrección | |
| Resultado | Correcto, con incidencia, revertido |
| Incidente asociado | R-INC o ninguno |

---

## P-02. Revisión de accesos

**Objetivo.** Comprobar que cada cuenta y cada privilegio siguen siendo necesarios. Controles: 5.15, 5.16, 5.18, 8.2.

**Quién.** El propietario revisa; el equipo prepara los listados. **Cuándo.** Cada trimestre, al cambiar un colaborador y antes de abrir a clientes reales.

**Pasos.**

1. **Listar cuentas de proveedores.** Supabase, Vercel, GitHub, Bluehost, Stripe, cuentas de desarrollador de Apple y Google, Sentry y proveedores de modelos: quién tiene acceso, con qué rol, con qué factor.
2. **Listar roles de plataforma.** Cuentas con rol de superadministrador y administradores de grupo (`core.rol_usuario` y las funciones de `grupo`), para comprobar que son las esperadas y que usan segundo factor (V, `docs/guias/ACCESOS_Y_ROLES.md`).
3. **Listar sesiones de soporte.** Las abiertas y cerradas en el periodo, con motivo, y que cada una la abrió el administrador de la empresa (V, D-100).
4. **Listar tokens y claves de servicio.** Tokens de gestión, claves de servicio, credenciales de roles `ops_borde` y `ops_cobro` y secretos de funciones: fecha de creación, caducidad y quién los usa.
5. **Listar equipos.** Equipos con acceso y su estado de cifrado, bloqueo y parches (POL-07).
6. **Decidir.** Retirar lo que sobra, reducir privilegios, rotar lo que ya no debería saberse.
7. **Registrar.** Se completa R-ACC.

**Evidencia que se genera sola.** `ledger.auditoria_admin` y sesiones de soporte en la cadena de cada empresa; resumen de roles de `api.mi_acceso`. El resto, a mano.

### R-ACC. Registro de revisión de accesos

| Campo | Contenido |
|---|---|
| Periodo y fecha | |
| Sistema revisado | |
| Cuentas revisadas | Número y lista sin contraseñas |
| Excepciones encontradas | |
| Cuentas retiradas o con privilegio reducido | |
| Secretos rotados | R-CLA |
| Quién revisó y quién aprobó | |
| Próxima revisión | |

---

## P-03. Altas y bajas

**Objetivo.** Dar y retirar accesos en el mismo día. Controles: 5.16, 5.11, 6.1, 6.2, 6.5, 6.6.

**Quién.** El propietario. **Cuándo.** Al incorporar o terminar a un colaborador, revisor, abogado o consultor con acceso.

**Altas.**

1. Identificar a la persona y el alcance de acceso mínimo (qué sistemas, con qué rol, por cuánto tiempo).
2. Firmar el acuerdo de confidencialidad y las cláusulas de seguridad (NV: modelo por redactar con el abogado).
3. Crear las cuentas personales con segundo factor. No se comparten cuentas.
4. Entregar la información mínima y la política de uso aceptable (POL-11).
5. Registrar en R-PER.

**Bajas.**

1. Retirar todos los accesos el mismo día, incluidos los de proveedores y el repositorio.
2. Rotar los secretos que la persona conoció o pudo conocer (POL-02).
3. Recuperar los activos y borrar las copias locales de información de OpskrOn.
4. Revisar los registros de acceso de los últimos 30 días.
5. Anotar la baja en R-PER.

**Cuentas de la plataforma.** Las altas de clientes, invitaciones y bajas de personas de los clientes usan las funciones del producto (invitaciones de un solo uso, baja que revoca tarjetas); no se hacen por modificación directa de la base (V, D-ALTA-05 y D-NFC-06). El primer superadministrador, que hoy se crea por una inserción manual sin auditoría, se registra a mano en R-PER con la fecha y la prueba de su identidad (V para la limitación, `docs/ESTADO_Y_PENDIENTES.md`).

### R-PER. Registro de altas y bajas

| Campo | Contenido |
|---|---|
| Persona y papel | |
| Fecha de alta | |
| Sistemas y roles concedidos | |
| Segundo factor activado | Sí o no |
| Acuerdo de confidencialidad firmado | Fecha |
| Fecha de baja | |
| Accesos retirados | Lista y fecha |
| Secretos rotados | R-CLA |
| Activos devueltos | |

---

## P-04. Gestión de incidentes

**Objetivo.** Contener, notificar a tiempo y aprender. Controles: 5.24 a 5.28, 6.8. Aplica POL-05.

**Quién.** El propietario como responsable de incidentes; el equipo contiene y recopila evidencia.

**Pasos.**

| Paso | Cuándo | Qué se hace |
|---|---|---|
| 1. Detectar | Hora 0 | Quien lo detecta avisa por el canal de seguridad. Se anota la hora en que se tiene constancia. |
| 2. Clasificar | Primera hora | Severidad S1 a S4 y si hay datos personales o una vulnerabilidad explotada. |
| 3. Contener | Primeras horas | Revocar dispositivos, cerrar sesiones, rotar secretos, apagar un módulo, revocar placas. En el producto, la revocación de un dispositivo es inmediata y el borrado llega al reconectarse (V, `dispositivos.revocar_dispositivo`). |
| 4. Preservar evidencia | Primeras horas | Exportar los registros pertinentes, copiar el estado de la cadena y no modificar el libro. La cadena y la auditoría son la evidencia primaria. |
| 5. Evaluar | Primeras 24 horas | Qué datos, qué empresas y qué personas están afectadas. Verificar la cadena de las empresas afectadas con `ledger.verificar_cadena`. |
| 6. Avisar a los clientes afectados | Objetivo de 24 horas | OpskrOn, como encargada, informa al cliente para que decida la notificación a la AEPD en 72 horas (V, art. 33 del RGPD; objetivo de 24 horas NV). |
| 7. Notificar a autoridades | Según la norma aplicable | RGPD: lo notifica el responsable. Reglamento de Ciberresiliencia, si OpskrOn es fabricante: alerta temprana a las 24 horas, notificación a las 72 horas e informe final a los 14 días o al mes, por la plataforma única de la ENISA (V para plazos; condicionado a la respuesta N101). |
| 8. Recuperar | Según el caso | Restaurar desde copia con P-07 si procede; reprovisionar placas si hubo compromiso de claves. |
| 9. Cerrar y aprender | Antes de 10 días laborables | Causa raíz, qué falló, acciones correctivas en R-NC, actualización del registro de riesgos. |

**Contactos que deben verificarse antes de abrir (NV).** AEPD, CSIRT competente y plataforma única de notificación del Reglamento de Ciberresiliencia, abogado, proveedor de base de datos, proveedor de alojamiento y cada cliente (por el contrato de encargo). Ningún contacto se ha verificado en este documento.

**Evidencia que se genera sola.** Rechazos del libro, alertas de dispositivos, auditoría de administración, informes de verificación de cadena.

### R-INC. Registro de incidentes

| Campo | Contenido |
|---|---|
| Identificador | INC-AAAA-NNN |
| Fecha y hora de constancia | |
| Fecha y hora de detección | |
| Severidad | S1, S2, S3 o S4 |
| Descripción | |
| Activos y empresas afectadas | |
| Datos personales implicados | Sí o no, categorías, número aproximado |
| Contención aplicada | |
| Evidencia preservada | Dónde |
| Notificación a clientes | Fecha y hora |
| Notificación a autoridades | Cuál, fecha y hora, número de registro |
| Causa raíz | |
| Acciones correctivas | R-NC |
| Cierre | Fecha y quién |

---

## P-05. Gestión de vulnerabilidades

**Objetivo.** Encontrar, valorar y corregir vulnerabilidades a tiempo, y notificarlas cuando la norma lo exija. Controles: 8.8, 5.7, 8.28, 8.29.

**Quién.** El equipo corrige; el propietario aprueba los plazos y las notificaciones.

**Fuentes.** OSV-Scanner sobre `package-lock.json`, Semgrep con las reglas propias, gitleaks, zizmor (V, `.github/workflows/ci.yml`); avisos de los proveedores; revisiones de IA y revisión humana; avisos recibidos por el canal de divulgación (`07_paquete_de_confianza/politica_de_divulgacion_de_vulnerabilidades.md`); pruebas de intrusión.

**Pasos.**

1. **Recibir y registrar.** Toda vulnerabilidad se anota en R-VUL con su origen.
2. **Valorar.** Gravedad con una escala común (propuesta: crítica, alta, media y baja con criterio de explotabilidad e impacto) y si se está explotando.
3. **Plazos propuestos (NV).** Crítica: mitigar en 72 horas y corregir en 7 días. Alta: 14 días. Media: 30 días. Baja: 90 días. Una vulnerabilidad explotada activamente es siempre S1.
4. **Corregir.** Con P-01. Toda corrección de una vulnerabilidad lleva una prueba que falla antes y pasa después (V como práctica, D-073).
5. **Comprobar** que la corrección funciona y que no hay variantes.
6. **Notificar.** Si la vulnerabilidad es explotada y OpskrOn es fabricante, aplica el reloj del Reglamento de Ciberresiliencia de P-04 paso 7. Si afecta a un cliente, se informa al cliente.
7. **Divulgar.** Con el investigador, si existe, tras la corrección.
8. **Cerrar** y actualizar el registro de riesgos.

**Evidencia que se genera sola.** Resultados de OSV-Scanner, Semgrep, gitleaks y zizmor en cada envío; el inventario de componentes CycloneDX.

### R-VUL. Registro de vulnerabilidades

| Campo | Contenido |
|---|---|
| Identificador | VUL-AAAA-NNN |
| Origen y fecha | Escáner, proveedor, investigador, revisión |
| Componente y versión | |
| Descripción y referencia pública | |
| Gravedad y explotada | |
| Plazo según la tabla | |
| Corrección y cambio asociado | CAM-AAAA-NNN |
| Prueba de la corrección | |
| Notificación necesaria | Sí o no, a quién, fecha |
| Divulgación | |
| Cierre | Fecha |

---

## P-06. Gestión de proveedores

**Objetivo.** Elegir, vigilar y poder dejar a los proveedores. Controles: 5.19 a 5.23, 5.21. Aplica POL-06.

**Quién.** El propietario, con el abogado para los acuerdos.

**Antes de contratar.**

| Pregunta | Fuente de la respuesta |
|---|---|
| ¿Qué datos trata y dónde? | Condiciones, acuerdo de tratamiento |
| ¿Qué certificaciones o informes tiene y están vigentes? | Página de confianza del proveedor; se archiva el documento con su fecha |
| ¿Con quién subcontrata? | Lista de subencargados del proveedor |
| ¿En cuánto tiempo avisa de una brecha? | Acuerdo |
| ¿Cómo se sale y se exportan los datos? | Documentación del proveedor |
| ¿Qué pasa si cambia sus condiciones? | Cláusula de modificación |
| ¿Cuánto cuesta y quién lo aprueba? | El propietario aprueba todo gasto |

**Cada año.** Revisar certificados, incidentes públicos del proveedor, cambios de precio o de condiciones y cambios de región. Anotar en R-PRO.

**Al terminar.** Exportar datos, revocar claves, borrar cuentas, comprobar que el proveedor confirma el borrado.

**Como encargada de sus clientes.** Mantener la lista de subencargados del anexo III del contrato de encargo y avisar a los clientes de cualquier cambio con antelación razonable (V, `docs/plantillas_rgpd/03_contrato_encargado_tratamiento.md`).

### R-PRO. Registro de evaluación de proveedores

| Campo | Contenido |
|---|---|
| Proveedor y servicio | |
| Criticidad | Alta, media o baja |
| Datos que trata y país | |
| Acuerdo de tratamiento | Fecha y archivo |
| Certificados e informes archivados | Cuáles y su vigencia |
| Subencargados | |
| Plazo de aviso de brecha | |
| Estrategia de salida | |
| Resultado de la evaluación | Aceptable, con condiciones o no aceptable |
| Próxima revisión | |

---

## P-07. Copias y pruebas de restauración

**Objetivo.** Poder recuperar datos y servicio. Controles: 8.13, 5.30, 5.29, 8.14. Aplica POL-04.

**Quién.** El equipo ejecuta; el propietario aprueba los objetivos.

**Copias.**

1. Copias automáticas del proveedor con recuperación a un punto en el tiempo (requiere plan de pago, NV).
2. Volcado cifrado con `pg_dump` fuera de la cuenta del proveedor con la frecuencia que fije el análisis de impacto.
3. Copia de las claves aparte (POL-02).

**Prueba de restauración trimestral.**

1. Restaurar la copia en un proyecto separado, sin datos reales fuera de lo previsto.
2. Ejecutar `ledger.verificar_cadena` en las empresas restauradas y comprobar que la cadena verifica y que la cabecera publicada antes de la copia coincide. El script `scripts/db-test-restauracion.sh` hace este recorrido con datos sintéticos y además quita un evento de la copia para comprobar que el verificador señala el que falta (V, el propio script).
3. Medir cuánto tarda y qué se pierde; compararlo con los objetivos de POL-04.
4. Probar la restauración de archivos de almacenamiento y de secretos de funciones.
5. Anotar el resultado en R-COP.

**Evidencia que se genera sola.** Cada ejecución de CI repite la restauración lógica con datos sintéticos y la concurrencia del libro (V, `.github/workflows/ci.yml`, trabajo `base-de-datos`). La restauración de la copia real es manual y trimestral.

### R-COP. Registro de copias y restauraciones

| Campo | Contenido |
|---|---|
| Fecha | |
| Tipo | Automática del proveedor, volcado propio o prueba de restauración |
| Origen y destino | |
| Datos incluidos | Base, archivos, secretos de funciones, configuración |
| Resultado de la verificación de la cadena | Correcta o discrepancias |
| Punto de recuperación logrado | |
| Tiempo de recuperación logrado | |
| Incidencias y acciones | R-NC |
| Quién lo hizo y quién lo revisó | |

---

## P-08. Auditoría interna

**Objetivo.** Comprobar cada año que el sistema cumple los requisitos propios y los de la norma, y que se aplica. Controles: 5.35, 5.36, 8.34. Cláusula 9.2.

**Quién.** Una persona independiente de quien implanta el sistema. Con un solo fundador, **la auditoría interna debe encargarse a una persona externa** (NV: consultor del sistema de gestión o profesional independiente). Es probable que una revisión por otro modelo de IA no cumpla la independencia que pide el control, y la entidad de certificación puede no aceptarla (NV).

**Cuándo.** Una vez al año y antes de la auditoría de etapa 2 de certificación.

**Pasos.**

1. **Programa.** Qué se audita, con qué criterios (norma, declaración de aplicabilidad y políticas), cuándo y quién. Cubre todos los controles aplicables en el ciclo de certificación.
2. **Preparar.** Lista de comprobación a partir de `04_declaracion_de_aplicabilidad.md`: por control, evidencia esperada y cómo se obtiene.
3. **Ejecutar.** Entrevista, revisión de registros y comprobación en el sistema. Las comprobaciones sobre producción se hacen de solo lectura, en una ventana acordada y sin acceso a datos personales; se prefiere un entorno con datos sintéticos (control 8.34; antecedente: las sesiones de soporte de solo lectura de D-100).
4. **Informar.** Hallazgos con su evidencia: conformidad, no conformidad mayor, no conformidad menor u observación.
5. **Corregir.** Cada no conformidad entra en R-NC con causa, acción, responsable y fecha.
6. **Verificar** la eficacia de las acciones.

### R-AUD. Registro de auditoría interna

| Campo | Contenido |
|---|---|
| Fecha, alcance y criterios | |
| Auditor y su independencia | |
| Controles o cláusulas revisados | |
| Evidencia revisada | |
| Hallazgos | Tipo, descripción, requisito |
| Acciones correctivas abiertas | R-NC |
| Conclusión | |
| Aprobación de la dirección | Fecha |

---

## P-09. Revisión por la dirección

**Objetivo.** Que el propietario revise el sistema, decida y asigne recursos. Cláusula 9.3, que la norma exige como mínimo en los intervalos planificados (NV: anual).

**Quién.** El propietario, con el responsable del SGSI. **Cuándo.** Una vez al año, antes de la auditoría de etapa 2 y tras un cambio importante.

**Entradas (propuestas a partir de la cláusula 9.3, R).**

* Estado de las acciones de revisiones anteriores.
* Cambios en el contexto, las partes interesadas, los requisitos legales y los riesgos.
* Resultado de los indicadores (P-11) y de las auditorías.
* No conformidades y acciones correctivas.
* Incidentes y vulnerabilidades.
* Estado del plan de tratamiento de riesgos y riesgos residuales pendientes de aceptar.
* Comentarios de clientes y otras partes interesadas.
* Oportunidades de mejora y necesidades de recursos.

**Salidas.** Decisiones sobre mejoras, cambios del sistema, recursos, aceptación de los riesgos residuales y objetivos del año siguiente. Quedan en R-REV.

### R-REV. Acta de revisión por la dirección

| Campo | Contenido |
|---|---|
| Fecha y asistentes | |
| Entradas revisadas | Lista con enlaces |
| Decisiones | |
| Riesgos residuales aceptados | Lista R-xx y firma |
| Cambios al alcance, la política o los objetivos | |
| Recursos asignados | |
| Acciones | R-NC, responsable y fecha |
| Próxima revisión | |

---

## P-10. Acciones correctivas y mejora

**Objetivo.** Tratar las no conformidades y los incidentes para que no se repitan. Cláusula 10.

**Quién.** El responsable del SGSI.

**Pasos.**

1. **Reaccionar.** Controlar la consecuencia inmediata.
2. **Analizar la causa.** Preguntar por qué hasta llegar a una causa que se pueda cambiar. Un error de una persona o de un agente no es una causa raíz: lo es el proceso o la prueba que no lo detectó.
3. **Decidir la acción.** Corregir el proceso, añadir una prueba o un control, o cambiar una política. En el producto, la acción correctora incluye una prueba que falla antes y pasa después y, en los bloques críticos, un mutante (V, práctica de D-071 y D-073).
4. **Aplicar** con P-01.
5. **Verificar la eficacia** en una fecha fijada y cerrar.
6. **Actualizar** el registro de riesgos y las políticas.

### R-NC. Registro de no conformidades y acciones correctivas

| Campo | Contenido |
|---|---|
| Identificador | NC-AAAA-NNN |
| Origen | Auditoría, incidente, indicador, revisión, cliente |
| Descripción y requisito incumplido | |
| Corrección inmediata | |
| Causa raíz | |
| Acción correctiva | |
| Responsable y fecha | |
| Verificación de eficacia | Fecha y resultado |
| Estado | Abierta, en curso, cerrada, ineficaz |

---

## P-11. Indicadores

**Objetivo.** Medir si los controles funcionan y si se alcanzan los objetivos de POL-00. Cláusula 9.1.

**Quién.** El equipo los obtiene; el propietario los revisa cada mes y los lleva a la revisión por la dirección. Las metas son propuestas (NV).

| N.º | Indicador | Definición | Fuente | Frecuencia | Meta | Automático |
|---|---|---|---|---|---|---|
| K1 | Tablas de negocio sin RLS o sin política | Número de tablas en `core`, `secure`, `ledger` y esquemas de módulos sin RLS o sin política | `supabase/tests/database/02_catalogo_y_hook.test.sql` y las pruebas de catálogo por módulo | Cada envío | 0 | Sí |
| K2 | Integración continua en verde | Porcentaje de ejecuciones completas correctas en la rama de trabajo | Historial de GitHub Actions | Mensual | 95 % o más | Sí |
| K3 | Pruebas de base de datos | Archivos y comprobaciones aprobadas y fallidas | `scripts/db-test.sh` | Cada envío | 0 fallos | Sí |
| K4 | Mutantes detectados | Mutantes detectados sobre mutantes lanzados | `scripts/db_mutantes_*.py` | Por bloque crítico | 100 % de los no equivalentes | Parcial |
| K5 | Vulnerabilidades abiertas | Número por gravedad y antigüedad máxima | OSV-Scanner y R-VUL | Mensual | 0 críticas o altas fuera de plazo | Parcial |
| K6 | Tiempo de corrección | Días desde el registro hasta el cierre por gravedad | R-VUL | Mensual | Según la tabla de P-05 | No |
| K7 | Restauración probada | Fecha de la última prueba correcta y tiempo medido | R-COP | Trimestral | Menos de 90 días | No |
| K8 | Cadenas que verifican | Empresas con la cadena del libro correcta sobre el total | `ledger.verificar_cadena` | Semanal | 100 % | Sí, cuando exista la tarea |
| K9 | Revisión de accesos | Hecha en el trimestre, sí o no, y cuentas retiradas | R-ACC | Trimestral | Sí | No |
| K10 | Segundo factor | Porcentaje de cuentas de administración con segundo factor (producto y proveedores) | `api.mi_acceso` y comprobación manual | Trimestral | 100 % | Parcial |
| K11 | Incidentes | Número por severidad, tiempo hasta contener y notificaciones en plazo | R-INC | Mensual | 100 % en plazo | No |
| K12 | Proveedores críticos revisados | Porcentaje revisado en los últimos 12 meses | R-PRO | Anual | 100 % | No |
| K13 | Acciones correctivas vencidas | Número abierto fuera de fecha | R-NC | Mensual | 0 | No |
| K14 | Secretos con rotación vencida | Número según el inventario de claves | R-CLA | Trimestral | 0 | No |
| K15 | Cambios con registro | Porcentaje de cambios de producción con R-CAM y cambios revertidos | R-CAM | Mensual | 100 % | No |

### R-IND. Registro de indicadores

| Campo | Contenido |
|---|---|
| Mes o trimestre | |
| Valor de cada indicador | K1 a K15 |
| Desviaciones y causa | |
| Acciones | R-NC |

---

## Registros auxiliares

### R-CLA. Inventario de claves y secretos (sin valores)

| Campo | Contenido |
|---|---|
| Identificador | CLA-NN |
| Nombre y clase | Clave de envoltura, clave de servicio, secreto JWT, credencial de rol, secreto de función, clave de firma |
| Entorno | Ensayo o producción |
| Dónde vive | Sistema y ruta, sin el valor |
| Quién la conoce y custodios | |
| Fecha de creación y de última rotación | |
| Próxima rotación | |
| Copia | Dónde y con qué acceso |

### R-SUP. Registro de supresiones

| Campo | Contenido |
|---|---|
| Fecha | |
| Empresa y alcance | Persona, módulo o empresa completa |
| Motivo | Solicitud de derechos, fin de contrato, vencimiento de retención |
| Qué se destruyó | Clave de persona, archivos, texto cifrado, copias |
| Verificación | Cadena del libro correcta tras la supresión |
| Quién lo ejecutó | |

### R-FOR. Registro de formación

| Campo | Contenido |
|---|---|
| Persona y fecha | |
| Tema | Correo fraudulento, gestión de claves, respuesta a incidentes, uso de IA |
| Evidencia | |

---

## Lo que este documento no pudo comprobar

* Ningún procedimiento se ha ejecutado. No hay un solo registro real.
* No se leyeron las cláusulas 9 y 10 de la norma. Su contenido es el que describen guías públicas.
* No se sabe si el plan de pago de Supabase ofrece recuperación a un punto en el tiempo ni con qué retención (NV).
* Los plazos de P-05 y las periodicidades son propuestas.
* La tarea que ejecuta `ledger.verificar_cadena` de forma periódica y el aviso por correo no existen todavía.
