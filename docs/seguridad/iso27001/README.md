# Sistema de gestión de seguridad de la información de OpskrOn (ISO/IEC 27001)

Versión 0.1, 19 de diciembre de 2026. Estado: **borrador de trabajo, pendiente de aprobación por la dirección**. Este directorio responde a la pregunta del propietario sobre si se puede resolver que OpskrOn no gane cuentas medianas que piden ISO 27001. La respuesta de trabajo es que **sí, por pasos**: lo que se puede construir sin auditor se construye ya, y lo que exige a un tercero (la auditoría independiente) se planifica con sus condiciones y su gasto.

**OpskrOn no tiene ninguna certificación, no ha solicitado ninguna auditoría y no tiene clientes de pago.** Nada de este directorio lo afirma ni lo sugiere. Sigue vigente la regla de `CLAUDE.md` sección 9 y de `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`: hasta que exista un certificado emitido no se escribe «certificado», «ISO 27001» ni «en proceso de» en ningún texto público. Los documentos numerados de este directorio son internos. En `07_paquete_de_confianza/`, la arquitectura de seguridad y el cuestionario se entregan a un cliente concreto, bajo petición y por escrito, tras retirar su bloque de nota interna y repasar la base interna de respuestas; el texto de la política de divulgación se publicará cuando se cierren las condiciones de su cabecera. Ninguno de los cuatro se publica en el sitio sin orden del propietario.

**Marcas.** V: leído en el archivo del repositorio o en la fuente indicada el 19-12-2026. R: lo afirma un documento del repositorio o una fuente secundaria que no se ha vuelto a leer. NV: sin verificar o propuesta del equipo. **La norma ISO/IEC 27001 no es de acceso libre y no se ha leído.** Los números y los títulos de los 93 controles proceden de una guía pública de un proveedor de herramientas de gestión (https://www.isms.online/iso-27001/annex-a-2022/, leída el 19-12-2026; R) y los títulos de la declaración de aplicabilidad son paráfrasis. Cada afirmación sobre el producto procede de un archivo del repositorio citado con su ruta. No se ejecutó ninguna prueba para redactar estos documentos.

## Qué contiene

| Archivo | Qué es | Cláusulas y controles |
|---|---|---|
| `01_alcance_y_contexto.md` | Contexto, partes interesadas, requisitos legales y contractuales, alcance y exclusiones | 4.1, 4.2, 4.3 y control 5.31 |
| `02_politica_y_politicas_tematicas.md` | Política general y doce políticas: acceso, criptografía y claves, desarrollo seguro, copias y continuidad, incidentes y notificación (con el Reglamento de Ciberresiliencia), proveedores, trabajo remoto, dispositivos, retención y borrado, IA en el desarrollo, clasificación y uso aceptable, registro y monitorización | 5.2 y controles 5.1, 5.10, 5.12, 8.15 y otros |
| `03_activos_y_riesgos.md` | Método de riesgos con criterios, registro de 34 activos, registro de proveedores, 28 riesgos y plan de tratamiento | 6.1.2, 6.1.3, 8.2, 8.3 y control 5.9 |
| `04_declaracion_de_aplicabilidad.md` | Los 93 controles del Anexo A: si aplica, estado, evidencia con ruta del repositorio y qué falta | 6.1.3 d |
| `05_procedimientos_y_registros.md` | Once procedimientos y sus registros modelo: cambios, accesos, altas y bajas, incidentes, vulnerabilidades, proveedores, copias, auditoría interna, revisión por la dirección, acciones correctivas e indicadores | 7.5, 8.1, 9.1, 9.2, 9.3, 10 |
| `06_plan_de_implantacion.md` | Fases con calendario, roles, evidencias que se generan solas, hitos hasta las auditorías de etapa 1 y 2 y gasto | Camino a la certificación |
| `07_paquete_de_confianza/` | Para clientes medianos mientras no haya certificado: cuestionario contestado, arquitectura de seguridad, política de divulgación de vulnerabilidades, plantilla de respuesta a auditorías de proveedor y la base interna de las respuestas | Evidencia comercial |

## Resultado del recuento de controles

| Estado | Número | Qué significa |
|---|---|---|
| Cubierto con evidencia | 15 | Opera y se comprueba en el repositorio sin intervención humana o por inspección |
| Parcial | 52 | Una parte opera o hay un procedimiento aplicable, pero queda una brecha material |
| Sin cubrir | 16 | Solo existe como regla escrita en el borrador, o ni eso |
| No aplica | 4 | Exclusión justificada |
| Heredado del proveedor | 6 | Controles físicos de centros de datos, que OpskrOn solo puede afirmar con la evidencia del proveedor |
| **Total** | **93** | |

Los 15 controles cubiertos son 5.8, 5.15, 5.21, 5.33, 8.3, 8.11, 8.15, 8.17, 8.25, 8.26, 8.27, 8.28, 8.29, 8.32 y 8.33. Todos son del tipo «diseño y desarrollo seguro, aislamiento, registro y pruebas», que es donde el producto está más trabajado. Los 16 sin cubrir son sobre todo de gobierno, proveedores, personas y soportes físicos. **Que un control figure como cubierto significa que su evidencia está en el repositorio y en el entorno de ensayo con datos sintéticos; no que se haya comprobado en un servicio de producción, en un teléfono real ni con una auditoría externa**, porque nada de eso existe todavía.

## Cómo se usa

1. **El propietario** lee `06_plan_de_implantacion.md`, decide lo que le toca (apartado 7) y aprueba o corrige las políticas y el alcance.
2. **El equipo** mantiene los registros del apartado de procedimientos, genera la evidencia de la tabla de evidencias automáticas y actualiza la declaración de aplicabilidad cuando un control cambia de estado. Cada cambio de estado se anota con fecha y con la ruta de su evidencia.
3. **Cuando un cliente mediano pregunte**, se parte del paquete de `07_paquete_de_confianza/`, se repasa `base_interna_respuestas.md` y solo se envía lo que sigue siendo cierto.
4. **Las lagunas reales** están en `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`, sección «Sistema de gestión de seguridad (ISO/IEC 27001)», y no se redactan para lo público.

## Qué requiere decisión o gasto del propietario

Ver `06_plan_de_implantacion.md`, apartado 7. En resumen: aprobar el sistema, nombrar responsable y sustituto, contratar el plan de pago de la base de datos con copias, constituir la sociedad, contratar al revisor humano, comprar llaves de seguridad físicas, contratar el seguro, encargar una prueba de intrusión externa, una auditoría interna independiente y la entidad de certificación acreditada por ENAC.

## Lo que este conjunto no pudo comprobar

* No se leyó la norma ni la ISO/IEC 27002. El enunciado de las cláusulas y de los controles es el de guías públicas.
* No se ejecutó ninguna prueba ni se repitió ninguna verificación; las cifras de archivos son recuentos de ficheros del repositorio (41 migraciones, 41 archivos de pruebas de base de datos y 88 archivos de prueba de aplicación y funciones).
* Ningún abogado ha leído los requisitos legales ni los textos.
* No se leyeron certificados ni informes de los proveedores.
* Ninguna parte de este sistema ha sido aprobada, ejecutada o auditada. No hay un solo registro real.
* No se comprobó en el directorio de ENAC qué entidades están acreditadas hoy para ISO/IEC 27001.
