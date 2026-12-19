# Base interna del cuestionario de seguridad: evidencia, marca y condiciones

**INTERNO. No se envía a ningún cliente.** Nivel de clasificación: Confidencial. Versión 0.1, 19 de diciembre de 2026.

Este archivo acompaña a `cuestionario_de_seguridad_contestado.md`. Para cada respuesta da la evidencia con ruta del repositorio, su marca y la condición para mantenerla o cambiarla. Sirve para que ninguna respuesta se envíe sin comprobar y para que, si algo cambia, se corrija la respuesta y no el hecho.

**Marcas.** V: leído en el archivo o documento citado el 19-12-2026. R: lo afirma un documento del repositorio o una fuente secundaria que no se ha vuelto a leer. NV: sin verificar o propuesta del equipo. Una respuesta Sí con marca R o NV no se envía como Sí: se comprueba antes.

## Reglas de uso

1. **No se envía** mientras estén abiertos los pendientes con alerta 1 (titular y sociedad), 2 (correo y confirmación automática), 8 (seguro), 9 (base de pago con copias), 16 (rotación de claves y correo transaccional) y 26 (segundo factor en las cuentas de proveedores) de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`, salvo autorización escrita del propietario. Con esas alertas cerradas, varias respuestas Parcial o No de este cuestionario mejorarán y deberán reescribirse.
2. **Se repasa el día del envío.** Cada fila se verifica contra el repositorio y, si afecta al servicio alojado, contra el servicio. Se anota la fecha y quién.
3. **Nada se afirma por encima de la evidencia.** No se escribe «en proceso de certificación», «previsto», «en desarrollo» ni fechas futuras de certificación.
4. **Las respuestas No y Parcial se mantienen** aunque resten fuerza comercial. El propietario decide el negocio, no la veracidad.
5. **Los clientes con formato propio** (CAIQ, SIG Lite u otro) reciben estas respuestas trasladadas. Si el formato incluye preguntas sin fila aquí, se redactan con la misma regla y se añaden a este archivo.
6. **Pregunta de historial de incidentes.** Se contesta con el registro real R-INC. Hoy no existe ningún incidente registrado porque el servicio no ha tratado datos reales de clientes. Se contesta así si se pregunta, sin presentarlo como un historial limpio.
7. **Pregunta de clientes y referencias.** No se citan clientes ni referencias que no existan.

## Resumen

| Respuesta | Número |
|---|---|
| Sí | 44 |
| Parcial | 39 |
| No | 22 |
| Proveedor | 3 |
| **Total** | **108** |

Marcas de evidencia: V 98, R 3, NV 7.

## GOV. Gobierno y organización

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| GOV-01 | Parcial | `CLAUDE.md` sección 9; borrador `docs/seguridad/iso27001/02_politica_y_politicas_tematicas.md` | V | Pasa a Sí cuando el propietario apruebe la versión 1.0 (G0 de `06_plan_de_implantacion.md`); poner versión y fecha. |
| GOV-02 | Parcial | `docs/seguridad/iso27001/06_plan_de_implantacion.md` apartado 3 | V | Pasa a Sí cuando se nombren responsable y sustituto (D2). |
| GOV-03 | Parcial | `docs/seguridad/iso27001/03_activos_y_riesgos.md` | V | Pasa a Sí tras la primera revisión por la dirección (P-09). |
| GOV-04 | Parcial | `docs/REVISION_IA_3_LIBRO.md`; D-033, D-035, D-036, D-071, D-073 | V | No decir Sí sin revisión humana (D-037) y prueba de intrusión (R-01). |
| GOV-05 | Parcial | `.github/workflows/ci.yml`; `03_activos_y_riesgos.md` | V | Pasa a Sí con propietarios y clasificación aprobados. |
| GOV-06 | No | SoA 6.3 Sin cubrir | V | Pasa a Parcial al completar el primer plan de formación (R-FOR). |
| GOV-07 | Parcial | `supabase/migrations/20261202000100_flujos_l1.sql`; D-100; `.github/CODEOWNERS` | V | No decir Sí en la parte organizativa mientras haya un solo operador. |
| GOV-08 | Parcial | SoA 6.6 Sin cubrir; `docs/PERFIL_REVISOR_HUMANO.md` | V | Verificar que sigue siendo cierto que solo el propietario tiene acceso el día del envío. |

## CMP. Cumplimiento y certificaciones

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| CMP-01 | No | `docs/negocio/CERTIFICACIONES_Y_NORMAS.md` | V | Mantener No hasta que exista un certificado emitido. No añadir «en proceso», «previsto» ni fechas. |
| CMP-02 | Parcial | `docs/plantillas_rgpd/`; `docs/abogado/CAPACIDADES_A_REVISAR.md` | V | Pasa a Sí con la revisión del abogado (pendiente 5). No decir «cumple el RGPD». |
| CMP-03 | No | `docs/plantillas_rgpd/` (ejemplo de campo «No hay delegado designado») | NV | Confirmar con el abogado si procede designar uno; actualizar. |
| CMP-04 | Parcial | `docs/plantillas_rgpd/01_registro_actividades_tratamiento.md` | V | Pasa a Sí con el registro propio (N67 a N85). |
| CMP-05 | Parcial | `docs/plantillas_rgpd/04_evaluacion_de_impacto_lista_de_decision.md` | V | Mantener. |
| CMP-06 | Parcial | `sitio/src/datos/entidad.json` con campos vacíos | V | No enviar el cuestionario sin titular constituido (pendiente 1); completar y cambiar a Sí. |

## PRO. Proveedores y subencargados

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| PRO-01 | Sí | `03_activos_y_riesgos.md` apartado 4 | V | Actualizar la lista antes de cada envío. |
| PRO-02 | Sí | D-012; `vercel.json`; `docs/ESTADO_Y_PENDIENTES.md` (ensayo en `eu-west-1`) | V | Verificar la región del proyecto de producción el día del envío. |
| PRO-03 | No | SoA 5.20 Sin cubrir | V | Pasa a Sí con los acuerdos archivados (pendiente 1). |
| PRO-04 | No | SoA 5.22 Sin cubrir; P-06 | V | Pasa a Parcial tras la primera evaluación (R-PRO). |
| PRO-05 | Sí | `docs/plantillas_rgpd/03_contrato_encargado_tratamiento.md` cláusula 5 | V | El texto lo revisa el abogado. |
| PRO-06 | Parcial | D-IA-7; `03_activos_y_riesgos.md` | R | Verificar con los acuerdos de cada proveedor. |
| PRO-07 | Parcial | `docs/abogado/clausulas/07_suspension_baja_y_devolucion_de_datos.md` | R | Verificar el alcance de la exportación en el producto antes de enviar. |

## ACC. Control de acceso e identidad

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| ACC-01 | Sí | `supabase/config.toml`; D-ALTA-05 | V | Mantener. |
| ACC-02 | Sí | `src/lib/rutas.ts` (`exigeSegundoFactor`); D-ACC-4 | V | Mantener. |
| ACC-03 | Sí | `docs/guias/ACCESOS_Y_ROLES.md`; `supabase/migrations/20261125000100_nucleo_multitenant.sql` | V | Mantener. |
| ACC-04 | Sí | D-100; `supabase/migrations/20270117000100_funciones_grupo_y_soporte.sql` | V | Mantener. |
| ACC-05 | No | P-02 | V | Pasa a Sí tras la primera revisión (R-ACC). |
| ACC-06 | Sí | D-ALTA-05; D-NFC-06 | V | Mantener. |
| ACC-07 | Sí | D-ACC-5 | V | Mantener. |
| ACC-08 | Parcial | D-ALTA-17 | V | Verificar con la configuración de producción. |
| ACC-09 | No | Búsqueda en `src/` sin resultados | V | Mantener No hasta que exista. |
| ACC-10 | Parcial | D-084; POL-01 | NV | Comprobar el segundo factor en las cuentas de Supabase, Vercel, GitHub, Bluehost y Stripe antes de enviar. |
| ACC-11 | No | `docs/ESTADO_Y_PENDIENTES.md` (auth_leaked_password_protection) | V | Pasa a Sí al activarla con el plan de pago (pendiente 12 y 16). |

## CRY. Criptografía y gestión de claves

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| CRY-01 | Proveedor | NV | NV | Verificar con una comprobación de transporte en producción. |
| CRY-02 | Parcial | D-ALTA-03; `src/cola/cola-eventos.ts` | V | El cifrado del proveedor es R; verificar en su documentación. |
| CRY-03 | Sí | `docs/descubrimiento/NFC_FICHAJE_SDM.md`; `supabase/functions/_shared/ia_externa_cifrado.ts` | V | Mantener. |
| CRY-04 | Parcial | D-NFC-02; SoA 8.24 Parcial | V | Pasa a Sí con rotación ensayada y custodia doble (pendiente 16 y R-03). |
| CRY-05 | No | D-IA-6 | V | Mantener. |
| CRY-06 | Parcial | D-030; D-036 | V | Mantener la cautela hasta la respuesta del abogado (D1, D2). |
| CRY-07 | Sí | `src/acceso/clave-dispositivo.ts` | V | Mantener; probar en teléfono real antes de reforzar. |
| CRY-08 | Parcial | `scripts/ledger-ref.mjs`; `scripts/sdm_oraculo.py`; `docs/REVISION_IA_3_LIBRO.md` | V | Pasa a Sí con revisión humana (D-037). |

## DAT. Datos personales y privacidad

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| DAT-01 | Sí | `docs/abogado/CAPACIDADES_A_REVISAR.md` | V | Mantener. |
| DAT-02 | Sí | D-REJ-6; D-NOM-11 | V | El cliente es responsable de lo que carga como adjunto. |
| DAT-03 | Sí | D-FICH-07; `supabase/migrations/20270120000100_fichaje_nfc.sql` | V | Mantener. |
| DAT-04 | Sí | D-FICH-04; D-FICH-13; `src/privacidad/textos.ts` | V | El abogado debe confirmar la calificación de la firma (dossier D13). |
| DAT-05 | Sí | D-FICH-15; D-EQ-14 | V | El trabajo programado no se ha probado en el servicio alojado: verificar antes de afirmar. |
| DAT-06 | Sí | `supabase/migrations/20270125000100_privacidad_informacion_y_derechos.sql` | V | Mantener. |
| DAT-07 | Sí | `src/privacidad/textos.ts` | V | Mantener. |
| DAT-08 | Sí | `supabase/tests/database/01_aislamiento.test.sql` | V | Mantener. |
| DAT-09 | No | `CLAUDE.md` sección 11 | V | Mantener; si cambia, avisar y pedir consentimiento. |
| DAT-10 | Parcial | D-096; D-097 | V | El texto jurídico de la versión de consentimiento de grupo no está escrito (N68). |
| DAT-11 | Parcial | D-088; `docs/abogado/clausulas/07_suspension_baja_y_devolucion_de_datos.md` | V | El abogado debe revisar la conservación sin plazo. |
| DAT-12 | Sí | D-044; `docs/guias/ACCESOS_Y_ROLES.md` sección 6 | V | Mantener. |

## ARQ. Arquitectura y aislamiento

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| ARQ-01 | Sí | `supabase/tests/database/02_catalogo_y_hook.test.sql` | V | Mantener. |
| ARQ-02 | Parcial | SoA 8.31 Parcial | V | Cuando exista el proyecto de producción separado del ensayo (pendiente 9), añadir a la respuesta: «La producción con datos reales usa un proyecto distinto del ensayo» y pasar a Sí. |
| ARQ-03 | Sí | D-ACT-4; D-ACT-12 | V | La limitación depende de la cabecera de dirección del borde. |
| ARQ-04 | Sí | `supabase/config.toml` | V | Mantener. |
| ARQ-05 | Parcial | `scripts/db-bench-ledger.sh`; D-094 | V | No afirmar rendimiento con volumen. |
| ARQ-06 | Sí | `src/cola/cola-eventos.ts` | V | Probado en navegador y entorno simulado; no en teléfono real. |
| ARQ-07 | Sí | D-COBRO-4; D-NFC-01; `.semgrep/ops.yml` | V | Mantener. |

## DEV. Desarrollo seguro y cambios

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| DEV-01 | Sí | `CLAUDE.md` sección 9 | V | Mantener. |
| DEV-02 | Parcial | decisión del 17-12-2026 en `docs/ESTADO_Y_PENDIENTES.md`; D-037 | V | Pasa a Sí con revisor humano. |
| DEV-03 | Sí | `.github/workflows/ci.yml`; `.semgrep/ops.yml` | V | Verificar que la integración continua pasa el día del envío. |
| DEV-04 | Sí | `.github/workflows/ci.yml`; `scripts/check-licenses.mjs` | V | Mantener. |
| DEV-05 | Sí | `.github/workflows/ci.yml` | V | Mantener. |
| DEV-06 | Sí | `supabase/tests/database/`; `scripts/db_mutantes_*.py` | V | Actualizar las cifras el día del envío. |
| DEV-07 | No | SoA 5.35 Parcial | V | Pasa a Sí tras R-01 y D9. |
| DEV-08 | Parcial | `docs/REGISTRO_DE_DECISIONES.md`; P-01 | V | Pasa a Sí con R-CAM en uso. |
| DEV-09 | No | `.github/CODEOWNERS` | V | Mantener No. |
| DEV-10 | Sí | `package.json` (`sbom`) | V | Mantener. |
| DEV-11 | Sí | `CLAUDE.md` sección 9; POL-10 | V | Mantener. |

## VUL. Vulnerabilidades

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| VUL-01 | Parcial | `docs/seguridad/iso27001/07_paquete_de_confianza/politica_de_divulgacion_de_vulnerabilidades.md` | V | Pasa a Sí cuando el buzón y `security.txt` estén publicados (pendiente 2). |
| VUL-02 | Sí | `.github/workflows/ci.yml` | V | Mantener. |
| VUL-03 | Parcial | P-05 | NV | Pasa a Sí cuando el propietario los apruebe. |
| VUL-04 | Proveedor | NV | NV | Verificar condiciones de cada proveedor. |
| VUL-05 | Parcial | P-04 y P-05 | V | No decir Sí sin correo configurado (pendiente 2). |
| VUL-06 | Parcial | `docs/abogado/PREGUNTAS_NUEVAS.md` N101 | V | No decir Sí hasta la respuesta del abogado. |

## LOG. Registro y monitorización

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| LOG-01 | Sí | `supabase/migrations/20261127000100_libro_inmutable.sql` | V | Mantener. |
| LOG-02 | Sí | `ledger.verificar_auditoria` | V | Mantener. |
| LOG-03 | Sí | D-100; D-096 | V | Mantener. |
| LOG-04 | Parcial | D-PRE-27; D-RON-22; `docs/estado/` | V | No decir Sí sin correo y Sentry (pendientes 2, 7 y 16). |
| LOG-05 | Sí | D-030; D-101 | V | Mantener. |
| LOG-06 | Parcial | `docs/ESTADO_Y_PENDIENTES.md` | V | Actualizar al instalar Sentry. |

## INC. Gestión de incidentes

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| INC-01 | Parcial | P-04; POL-05 | V | Pasa a Sí tras el primer simulacro. |
| INC-02 | Parcial | `docs/plantillas_rgpd/05_procedimiento_y_registro_de_brechas.md`; POL-05 | NV | El objetivo de 24 horas es propuesta; fijar en el contrato. |
| INC-03 | No | `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` sección 3.2 | V | Mantener No hasta que exista. |
| INC-04 | No | SoA 5.24 | V | Pasa a Sí tras el primer simulacro (R-INC). |
| INC-05 | Sí | `dispositivos.revocar_dispositivo`; `api.cerrar_sesiones_cuenta` | V | Mantener. |
| INC-06 | Sí | `supabase/migrations/20261127000100_libro_inmutable.sql` | V | Mantener. |

## BCP. Continuidad y copias de seguridad

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| BCP-01 | No | SoA 5.30 Parcial | V | Pasa a Parcial o Sí con el plan aprobado (pendiente 9). |
| BCP-02 | Parcial | `scripts/db-test-restauracion.sh` | V | No enviar sin plan de pago con copias (pendiente 9). |
| BCP-03 | Parcial | `scripts/db-test-restauracion.sh`; P-07 | V | No afirmar la prueba sobre la copia real hasta ejecutarla (R-COP). |
| BCP-04 | No | POL-04 (propuesta) | NV | Mantener. |
| BCP-05 | No | `docs/negocio/ANALISIS_COMPLETO_DEL_NEGOCIO_19-12-2026.md` sección 3.2 | V | Mantener. |
| BCP-06 | No | `vercel.json` | V | Mantener. |
| BCP-07 | No | SoA 5.2 y R-07 | V | Pasa a Sí con el segundo administrador (D2). |

## DIS. Dispositivos y hardware

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| DIS-01 | Sí | `supabase/migrations/20261201000100_dispositivos.sql`; D-ACC-9 | V | Mantener. |
| DIS-02 | Sí | `dispositivos.revocar_dispositivo` | V | Mantener. |
| DIS-03 | Parcial | `CLAUDE.md` sección 5 | V | No probado en teléfono real: no mejorar la respuesta. |
| DIS-04 | Sí | `CLAUDE.md` sección 7 | V | Mantener. |
| DIS-05 | No | SoA 7.13 Sin cubrir | V | Pasa a Parcial con la política de dispositivos. |
| DIS-06 | No | `docs/ESTADO_REAL_19-12-2026.md` | V | Mantener. |
| DIS-07 | Sí | D-NFC-01 a D-NFC-04; `scripts/sdm_oraculo.py` | V | No afirmar pruebas con etiqueta y lector físicos hasta hacerlas (pendiente 3). |
| DIS-08 | Parcial | D-NFC-02; D-078; D-106 | V | Pasa a Sí con custodia doble. |

## IA. Inteligencia artificial

| N.º | Respuesta | Evidencia interna | Marca | Condición para mantener o cambiar |
|---|---|---|---|---|
| IA-01 | No | `CLAUDE.md` sección 11 | V | Mantener. |
| IA-02 | Parcial | D-IA-5; D-IA-7 | V | La retirada es una barrera heurística; no afirmar más. |
| IA-03 | Proveedor | D-IA-3 | R | Verificar con el proveedor. |
| IA-04 | Sí | D-IA-7 | V | Mantener. |
| IA-05 | Parcial | `docs/abogado/PREGUNTAS_NUEVAS.md` N82 | V | Pasa a Sí con la respuesta del abogado. |

## Lo que esta base no pudo comprobar

* Ninguna respuesta se verificó en un servicio alojado de producción, que no existe, ni en un teléfono real.
* Las respuestas con evidencia R o NV son las que más riesgo tienen de estar equivocadas: se comprueban antes de cualquier envío.
* No se leyó ningún cuestionario oficial CAIQ ni SIG Lite. Las preguntas son propias y la estructura es solo parecida.
