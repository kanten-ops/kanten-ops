# Plan de implantación del sistema de gestión y camino a la certificación ISO/IEC 27001

Versión 0.1, 19 de diciembre de 2026. Estado: **propuesta del equipo para decisión del propietario**. Ningún plazo, coste ni gasto de este documento está aprobado. No es una oferta de certificación ni afirma que OpskrOn esté certificada: no lo está ni ha solicitado ninguna auditoría.

**Marcas.** V: leído en el archivo citado el 19-12-2026. R: lo afirma un documento del repositorio o una fuente secundaria. NV: sin verificar o estimación del equipo. Las fechas son un calendario de trabajo (NV) y se mueven con las decisiones del propietario. La norma no se ha leído.

## 1. La respuesta de trabajo a la pregunta del propietario

El propietario pregunta si se puede resolver que OpskrOn no gane cuentas medianas que piden ISO 27001. **Sí, por pasos y con una condición.** Se puede construir ya, sin auditor y con gasto casi nulo, todo el sistema de gestión y las evidencias que una entidad de certificación y un cliente mediano piden. Lo que no se puede construir sin terceros es la parte que da valor al certificado: una auditoría independiente, y para ella hacen falta una persona jurídica que sea la organización certificada, un entorno de producción en el que el sistema opere y cierta evidencia de funcionamiento durante unos meses. Con esas condiciones, un certificado en el último trimestre de 2027 es un objetivo razonable pero no una promesa (NV), y mientras tanto el paquete de confianza de `07_paquete_de_confianza/` permite responder a un cliente mediano con respuestas honestas.

Lo que esto **no** resuelve, para que no se mezcle: la integración de nómina verificada y la competencia con las suites completas de recursos humanos son otras carencias del producto (V, `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` sección 8.5). La ISO 27001 no las toca.

Lo que sí cambia: el producto ya tiene la parte más difícil de la norma, los controles técnicos de aislamiento, evidencia, cifrado, registro y desarrollo seguro. De los 93 controles, 15 están cubiertos con evidencia, 52 parciales, 16 sin cubrir y 10 no aplican o los hereda el proveedor (`04_declaracion_de_aplicabilidad.md`). La brecha es de gobierno, proveedores, personas y operación, es decir de trabajo y no de ingeniería.

## 2. Qué hay que cumplir antes: condiciones de entrada

| N.º | Condición | Por qué | Quién | Pendiente asociado |
|---|---|---|---|---|
| E1 | Una entidad que sea la organización certificada: la sociedad constituida con su titular y su domicilio | El certificado se emite a una organización identificable. Sin titular tampoco hay acuerdos de tratamiento ni cuenta de cobro | Propietario con el abogado | 1 |
| E2 | Un entorno de producción distinto del ensayo, con base de pago, copias y restauración probada | El sistema de gestión debe operar sobre el servicio que se certifica | Propietario contrata; equipo prueba | 9 |
| E3 | Correo operativo de `opskron.com` con SPF, DKIM y DMARC, y correo transaccional de Auth | Canal de seguridad, avisos y alta pública verificada | Propietario y equipo | 2 |
| E4 | Rotación de las claves del ensayo y claves de producción propias | No se abre con claves que pasaron por agentes | Equipo | 16 |
| E5 | Revisor humano técnico independiente | Revisión independiente del código crítico (D-037) | Propietario | 25 |
| E6 | Seguro de responsabilidad civil y de ciberriesgo | Lo piden clientes medianos y mitiga R-18 | Propietario | 8 |
| E7 | Persona sustituta con acceso a las cuentas críticas | R-07 es un riesgo crítico | Propietario | 27 |

## 3. Roles

| Papel | Quién | Qué hace en la implantación | Independencia |
|---|---|---|---|
| Dirección | El propietario | Aprueba el alcance, la política, los riesgos y los gastos; preside la revisión por la dirección | No aplica |
| Responsable del SGSI | El propietario, con una persona sustituta | Mantiene registros, indicadores y plan; coordina | No es independiente del sistema |
| Equipo de construcción | Agentes de IA con reglas de `CLAUDE.md` | Implanta controles, redacta documentos y produce evidencia | No es independiente del producto |
| Revisor técnico | Persona humana contratada (perfil en `docs/PERFIL_REVISOR_HUMANO.md`) | Revisa el esquema, el libro, la criptografía y las funciones con privilegios | Independiente |
| Auditor interno | Persona externa ajena al desarrollo | Audita el sistema una vez antes de la etapa 2 y después cada año | Independiente |
| Consultor del sistema de gestión | Opcional | Análisis de brechas y preparación | Independiente |
| Abogado | Por contratar | Confirma requisitos legales, contratos y la calificación frente al Reglamento de Ciberresiliencia | Independiente |
| Entidad de certificación | Entidad acreditada por ENAC para ISO/IEC 27001 | Auditorías de etapa 1 y 2, certificación y seguimiento | Independiente |

## 4. Fases y calendario

Cada fase termina con una puerta (G). No se pasa a la siguiente sin cumplirla, y cada paso que cuesta dinero necesita la aprobación del propietario.

| Fase | Ventana (NV) | Objetivo | Trabajo | Puerta de salida |
|---|---|---|---|---|
| **F0 Cimientos** | 21-12-2026 a 31-01-2027 | Aprobar el sistema y cerrar lo que bloquea abrir | Aprobar política, alcance, riesgos y declaración de aplicabilidad como versión 1.0; nombrar responsable y sustituto; rotar claves; segundo factor con llaves en todas las cuentas de proveedores; plan de pago y copias; crear el proyecto de producción; configurar el correo; redactar el procedimiento de incidentes con contactos; publicar la política de divulgación y el buzón; archivar los certificados de proveedores | **G0 (31-01-2027).** Versión 1.0 aprobada y fechada; pendientes técnicos de apertura cerrados (2, 9 y 16); segundo factor comprobado en todas las cuentas |
| **F1 Operar el sistema** | 01-02-2027 a 30-04-2027 | Generar tres meses de registros reales | Primera revisión de accesos; primera restauración probada en el servicio alojado; primer simulacro de incidente; evaluación de cada proveedor; formación del propietario; primer informe mensual de indicadores y tres en total; registro de cambios de producción; primera evaluación de riesgos ejecutada; pruebas con placas, lector y teléfonos reales; contratar el revisor humano; constituir la sociedad y archivar los acuerdos de tratamiento | **G1 (28-02-2027).** Sociedad y titular fijados, o decisión escrita del propietario sobre el titular provisional. **G2 (30-04-2027).** Registros completos del trimestre y cada procedimiento ejecutado al menos una vez |
| **F2 Verificación** | 03-05-2027 a 30-06-2027 | Detectar las brechas antes de que las detecte la entidad | Revisión humana del código crítico; prueba de intrusión externa con ataque al aislamiento entre dos empresas; análisis de brechas con un consultor o con la entidad; auditoría interna por una persona independiente; revisión por la dirección; cierre de no conformidades; seguro contratado | **G3 (30-06-2027).** Informe de auditoría interna, acta de revisión por la dirección, informes de revisión y de intrusión con acciones cerradas o aceptadas por la dirección |
| **F3 Certificación** | 01-07-2027 a 30-09-2027, con decisión hasta el 30-11-2027 | Superar las dos etapas de la auditoría | Pedir tres presupuestos y comprobar en el directorio de ENAC que la entidad está acreditada para ISO/IEC 27001; contratar; etapa 1 de revisión documental; corregir observaciones; etapa 2 de verificación de la implantación y de su eficacia; cerrar no conformidades; decisión de certificación | **G4 (15-07-2027)** contrato firmado, **G5 (31-08-2027)** etapa 1 superada, **G6 (30-09-2027)** etapa 2 realizada, **G7 (hasta 30-11-2027)** certificado emitido |
| **F4 Mantenimiento** | Desde la certificación | Mantener la certificación | Auditorías de seguimiento anuales y renovación a los tres años (NV, funcionamiento habitual de los esquemas ISO); revisión anual de riesgos, política y declaración de aplicabilidad | Cada auditoría de seguimiento |

**Por qué estas fechas.** Los tres meses de F1 buscan que, al llegar la etapa 2, el sistema tenga registros de funcionamiento de al menos un trimestre, una auditoría interna y una revisión por la dirección. Esta exigencia la repiten las guías públicas de certificación pero no se ha contrastado con ninguna entidad (R, NV). Un plazo total de 6 a 12 meses para una empresa pequeña es la estimación de `docs/negocio/CERTIFICACIONES_Y_NORMAS.md` (NV, de fuentes comerciales). Si un presupuesto de una entidad contradice estas fechas, mandan las de la entidad.

**Qué puede retrasarlo.** Que la sociedad no se constituya (E1), que el propietario no contrate la base de pago o el revisor humano (E2, E5), que la auditoría interna no encuentre una persona independiente, o que un cliente pida antes un cuestionario que obligue a adelantar trabajo.

## 5. Evidencias que se generan solas

Cada fila es una evidencia que ya produce el repositorio o que producirá sin trabajo manual. Es la base de los controles marcados como cubiertos en la declaración de aplicabilidad.

| Evidencia | Cómo se genera | Dónde queda | Frecuencia | Controles |
|---|---|---|---|---|
| Tipos, estilo y pruebas de aplicación | Trabajo `calidad` de `.github/workflows/ci.yml` | Historial de la integración continua | Cada envío | 8.25, 8.28, 8.29 |
| Licencias de todo el árbol de dependencias | `npm run licenses` con `scripts/check-licenses.mjs` | Historial de la integración continua | Cada envío | 5.21, 5.32 |
| Inventario de componentes CycloneDX | `npm run sbom` y artefacto `inventario-componentes` | Artefacto de la integración continua | Cada envío | 5.9, 5.21 |
| Secretos en el cambio y en el historial | gitleaks (trabajo `secretos`) | Historial de la integración continua | Cada envío | 8.4, 5.17 |
| Vulnerabilidades conocidas | OSV-Scanner (trabajo `vulnerabilidades`) | Historial de la integración continua | Cada envío | 8.8, 5.7 |
| Análisis estático y seguridad de los flujos | Semgrep con `.semgrep/ops.yml` y zizmor (trabajo `analisis`) | Historial de la integración continua | Cada envío | 8.28, 8.9 |
| Aislamiento entre empresas, RLS, `search_path`, funciones sin `where` | 41 archivos pgTAP de `supabase/tests/database/` (trabajo `base-de-datos`) | Historial de la integración continua | Cada envío | 8.3, 8.27, 8.29 |
| Restauración de una copia con verificación del libro | `scripts/db-test-restauracion.sh` | Historial de la integración continua | Cada envío | 8.13, 5.30 |
| Concurrencia del libro y de las ofertas | `scripts/db-bench-ledger.sh` y `scripts/db-test-concurrencia-ofertas.sh` | Historial de la integración continua | Cada envío | 8.6 |
| Oráculo SDM y dispositivos de punta a punta | `scripts/sdm_oraculo.py` y `scripts/db-test-dispositivos-e2e.sh` | Historial de la integración continua | Cada envío | 8.24, 8.1 |
| Migraciones aplicadas con su prueba de humo | `scripts/ensayo/aplicar_con_humo.py` y el registro de migraciones del servicio | Servicio alojado y salida del guion | Cada migración | 8.32 |
| Auditoría de administración encadenada | `ledger.auditoria_admin` y `ledger.verificar_auditoria` | Base de datos | Continua | 8.15, 8.2 |
| Aperturas y lecturas de soporte | Cadena de la empresa (D-100) | Base de datos | Continua | 8.2, 8.15 |
| Cadena del libro verificable por una tercera implementación | `ledger.verificar_cadena` y `scripts/ledger-ref.mjs` | Base de datos y vectores de `supabase/tests/vectors/` | Cada prueba | 5.28, 5.33 |
| Registro de decisiones con su razón | `docs/REGISTRO_DE_DECISIONES.md` en el historial de Git | Repositorio | Cada decisión | 8.32, 5.8 |
| Informes de subetapa y de seguridad | `docs/INFORME_*` | Repositorio | Cada subetapa | 5.8, 5.35 |
| Tareas programadas de purga, rondas, pausas y periodo de gracia | `pg_cron` según D-FICH-15, D-RON-22, D-PAU-16 y D-108 | Base de datos | Diaria o cada cinco minutos | 8.10, 8.16 |

**Retención de la evidencia automática.** Los historiales y artefactos de GitHub Actions caducan con el tiempo que fije el plan (NV: el plazo por defecto no se comprobó). Para que una auditoría de dentro de un año vea la evidencia de hoy hace falta archivarla. Propuesta para el equipo, **que no existe todavía y que implica tocar `scripts/`, que esta tarea no tocó**:

1. Un guion `scripts/evidencias-sgsi.sh` que, al cerrar cada mes, reúna el resultado de las puertas de CI, los recuentos de pruebas, los resultados de OSV-Scanner y el inventario CycloneDX en un archivo de `docs/seguridad/iso27001/registros/AAAA/`, sin secretos.
2. Una tarea programada que ejecute `ledger.verificar_cadena` y `ledger.verificar_auditoria` sobre todas las empresas y deje el resultado en un registro de solo inserción.
3. Un guion que calcule los indicadores K1 a K3, K5 y K8 de `05_procedimientos_y_registros.md`.
4. Una plantilla de informe mensual de indicadores (R-IND).

## 6. Hitos hasta la auditoría de etapa 1 y 2

| Hito | Fecha propuesta (NV) | Qué se hace | Quién | Gasto |
|---|---|---|---|---|
| H1 | 31-01-2027 | G0: versión 1.0 aprobada y cierre de los pendientes técnicos de apertura | Propietario aprueba | Plan de base de datos, llaves de seguridad |
| H2 | 28-02-2027 | G1: titular y sociedad | Propietario con abogado | Constitución y asesoría |
| H3 | Marzo 2027 | Primera revisión de accesos; primera restauración probada en el servicio alojado; evaluación de proveedores | Propietario y equipo | Ninguno adicional |
| H4 | Abril 2027 | Primer simulacro de incidente; formación; tercer informe de indicadores | Propietario | Ninguno |
| H5 | 30-04-2027 | G2: tres meses de registros | Propietario | Ninguno |
| H6 | Mayo 2027 | Revisión humana del código crítico y prueba de intrusión externa | Revisor y empresa de pruebas | Sí; cifras NV |
| H7 | Junio 2027 | Auditoría interna independiente y revisión por la dirección; análisis de brechas con consultor o con la entidad | Auditor interno, propietario | Sí |
| H8 | 30-06-2027 | G3: cierre de hallazgos y aceptación de riesgos residuales | Propietario | Ninguno |
| H9 | Hasta 15-07-2027 | G4: tres presupuestos, comprobación en el directorio de ENAC, firma del contrato | Propietario | Sí; auditoría inicial según presupuesto |
| H10 | Agosto 2027 | **Etapa 1**: revisión documental de la entidad (alcance, política, declaración de aplicabilidad, registro de riesgos, auditoría interna y revisión por la dirección ya hechas) | Entidad; responsable del SGSI | Incluido en el contrato |
| H11 | Septiembre 2027 | **Etapa 2**: verificación de la implantación y de la eficacia en el servicio de producción; entrevistas, revisión de registros y comprobaciones técnicas | Entidad | Incluido |
| H12 | Octubre a noviembre 2027 | Corrección de no conformidades y decisión de certificación | Propietario; entidad | Ninguno adicional |
| H13 | Hasta 30-11-2027 | **Certificado emitido** (NV) | Entidad | Incluido |

Hasta que exista el certificado no se afirma, ni se sugiere, en ningún texto público que OpskrOn esté en proceso o vaya a estar certificada (V, `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`, regla vigente, y `CLAUDE.md` sección 9). Lo que se dice a un cliente concreto, bajo petición y por escrito, es lo que recoge el paquete de confianza.

## 7. Decisiones y gasto del propietario

El equipo no decide ni gasta en esta lista. Las cifras vienen de fuentes comerciales y son NV como presupuesto.

| N.º | Decisión o gasto | Cuándo | Cifra orientativa (fuente) |
|---|---|---|---|
| D1 | Aprobar o cambiar la política, el alcance, los riesgos y la declaración de aplicabilidad | F0 | Ninguna |
| D2 | Nombrar al responsable del SGSI y a su sustituto | F0 | Ninguna |
| D3 | Plan de pago de la base de datos con copias y restauración, y proyecto de producción separado | F0 | No consta; consultar el precio vigente del proveedor (NV) |
| D4 | Llaves de seguridad físicas y gestor de contraseñas | F0 | NV |
| D5 | Proveedor de correo transaccional y buzones | F0 | NV |
| D6 | Constituir la sociedad, con abogado | F1 | NV |
| D7 | Revisor humano técnico | F1 | NV; no se han leído tarifas |
| D8 | Seguro de responsabilidad civil y de ciberriesgo | F1 | NV |
| D9 | Prueba de intrusión externa | F2 | De miles de euros (R, `docs/descubrimiento/D_seguridad_calidad_devops.md`) |
| D10 | Auditor interno independiente y, si se quiere, consultor de análisis de brechas | F2 | NV |
| D11 | Entidad de certificación: auditoría inicial, seguimiento y renovación | F3 | De 5.000 a 15.000 euros la auditoría inicial y de 10.000 a 20.000 euros en total el primer año, para una empresa pequeña (R, blogs comerciales citados en `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`) |
| D12 | Registrar el dominio a varios años y fijar su titularidad | F0 | NV |
| D13 | Aceptar formalmente los riesgos residuales que se proponen | F2 | Ninguna |
| D14 | Si algún cliente concreto lo exige antes, adelantar el cuestionario y la política de divulgación | Cuando se pida | Ninguna |

**Qué no se recomienda ahora.** SOC 2, ENS y las normas 27701, 22301, 9001 y 42001 siguen donde las deja `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`: solo si un cliente concreto las exige. La ISO/IEC 27701 puede adelantarse si los clientes preguntan por la gestión de la privacidad como encargada, pero es una decisión posterior.

## 8. Riesgos del plan

| Riesgo | Efecto | Mitigación |
|---|---|---|
| Una sola persona hace el trabajo de implantar y de operar | Cuello de botella y errores | Sustituto nombrado; documentación reproducible; priorizar controles con evidencia automática |
| El sistema se documenta y no se opera | La etapa 2 falla por falta de registros | F1 obliga a ejecutar cada procedimiento al menos una vez antes de F2 |
| El sistema de gestión queda desligado del producto | Burocracia sin seguridad | Los indicadores salen de las pruebas del producto |
| La entidad exige más evidencia de la que el equipo estima | Retraso y coste | Análisis de brechas en F2 y comparar tres presupuestos |
| Auditar un servicio con datos sintéticos | La entidad cuestiona la eficacia | Hay que certificar el servicio de producción con operación real, aunque sea con pocos clientes |
| Se divulga el estado de la certificación antes de tenerla | Afirmación falsa y daño a la marca | Regla de `CLAUDE.md` sección 9: nada se afirma sin certificado; solo bajo petición y por escrito a un cliente |

## 9. Lo que este documento no pudo comprobar

* Ningún plazo ni coste se contrastó con un presupuesto de una entidad de certificación. Vienen de blogs de empresas que venden la certificación (R, NV).
* No se verificó en el directorio de ENAC qué entidades están acreditadas hoy para ISO/IEC 27001. Una búsqueda del 19-12-2026 devolvió noticias de que AENOR (2023) y Cámara Certifica figuran como acreditadas para este esquema (R, resultados de buscador), lo que no sustituye la comprobación en el directorio oficial.
* No se leyó la norma ni la guía de ninguna entidad sobre cuántos meses de operación exigen antes de la etapa 2.
* No se sabe cuánto tiempo semanal puede dedicar el propietario a un sistema de gestión.
* No se sabe si la sociedad se constituirá antes del 28-02-2027.
