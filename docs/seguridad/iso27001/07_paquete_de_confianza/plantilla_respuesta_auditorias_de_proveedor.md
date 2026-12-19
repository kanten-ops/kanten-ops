# Plantilla de respuesta a las auditorías de proveedor de un cliente

> **INTERNO. Nivel de clasificación: Confidencial.** Es el procedimiento y el material que usa OpskrOn cuando un cliente, o un cliente potencial, quiere auditar o evaluar a OpskrOn como proveedor. Solo los apartados 5 y 6 (carta modelo y condiciones) salen a un cliente. No se usa hasta que estén cerrados los pendientes con alerta 1 (titular), 2 (correo), 8 (seguro), 9 (base de pago con copias) y 26 (segundo factor en las cuentas de proveedores) de `docs/PENDIENTES_INTERNOS_CON_ALERTAS.md`, salvo autorización escrita del propietario.

Versión 0.1, 19 de diciembre de 2026. **Marcas.** V: leído en el archivo citado el 19-12-2026. R: lo afirma un documento del repositorio. NV: propuesta sin verificar. Los plazos, los costes y las condiciones son propuestas del equipo (NV) que decide el propietario con el abogado. Este documento no es asesoramiento legal.

## 1. Cuándo se usa

* El cliente ejerce un derecho de auditoría del contrato de encargo. El modelo de contrato de encargo prevé que el encargado ponga a disposición del responsable la información necesaria para demostrar el cumplimiento y permita auditorías razonables (R, art. 28.3.h del RGPD tal como lo recoge `docs/plantillas_rgpd/03_contrato_encargado_tratamiento.md`; el texto lo revisa el abogado).
* El departamento de compras o de seguridad de un cliente mediano pide un cuestionario, una visita remota o una revisión de documentación.
* Un cliente pide una prueba técnica sobre su propio entorno.

## 2. Principios

1. **Cooperación razonable y proporcional.** OpskrOn contesta, enseña y deja comprobar, dentro del alcance que el contrato permite.
2. **Confidencialidad.** Todo lo que no sea público se entrega bajo acuerdo de confidencialidad firmado.
3. **Aislamiento entre clientes.** Una auditoría nunca da acceso a datos de otro cliente. Las pruebas técnicas se hacen sobre una empresa de demostración con datos sintéticos o sobre la propia empresa del cliente, de solo lectura, en una ventana acordada y sin acceso a datos personales cuando se pueda (control 8.34 de la declaración de aplicabilidad).
4. **Sin pruebas intrusivas sobre producción** sin acuerdo previo por escrito, ventana, límites y contacto de emergencia. OpskrOn puede pedir que la prueba se haga en un entorno de ensayo.
5. **Los proveedores de OpskrOn tienen sus propios términos.** No se concede acceso físico a los centros de datos del proveedor de base de datos ni del de alojamiento; se facilitan sus certificados e informes públicos o los que ofrezcan a petición, cuando estén archivados (R-PRO).
6. **Veracidad.** Se responde con lo que existe. No se afirma una certificación, un cliente ni una prueba que no existan y no se mejora una respuesta No.

## 3. Procedimiento

| Paso | Plazo propuesto (NV) | Qué se hace |
|---|---|---|
| 1. Recepción | Día 0 | El propietario registra la solicitud en R-AEX con quién la pide, con qué base contractual y qué quiere ver. |
| 2. Verificar | 2 días laborables | Se comprueba que quien pide es el cliente o su representante autorizado, con su correo corporativo y el contrato. |
| 3. Acordar el alcance | 5 días laborables | Qué se va a revisar, cuánto dura, si es remoto o presencial y quién asiste por cada parte. Se firma el acuerdo de confidencialidad si no existe. |
| 4. Preparar el paquete | 5 días laborables | Se reúne la evidencia del apartado 4, se comprueba que sigue siendo cierta (`base_interna_respuestas.md`) y se retira lo que el cliente no debe ver. |
| 5. Sesión | Fecha acordada | Se hace por videollamada con pantalla compartida por defecto. Se contesta con evidencia y no de memoria. |
| 6. Preguntas y seguimiento | 10 días laborables | Se contestan por escrito las preguntas pendientes. |
| 7. Hallazgos del cliente | Según el cliente | Cada hallazgo entra en R-NC con causa, acción, responsable y fecha. Se comunica el plan al cliente. |
| 8. Cierre | | Se anota en R-AEX el resultado, el tiempo dedicado y lo aprendido. Lo que cambie en las respuestas se actualiza en el cuestionario. |

**Frecuencia.** Se propone una auditoría ordinaria al año por cliente, más las que exija un incidente o un requisito legal. Las condiciones exactas las fija el contrato.

**Quién paga.** El contrato debe decir si las auditorías adicionales se facturan. Decide el propietario con el abogado (NV).

## 4. Paquete estándar de evidencias

| Documento | Contenido | Confidencialidad | Acuerdo previo |
|---|---|---|---|
| `cuestionario_de_seguridad_contestado.md` | Respuestas por dominio | Confidencial | Sí |
| `arquitectura_de_seguridad_para_clientes.md` | Cómo está construido y qué no garantiza | Confidencial | Sí |
| Resumen de políticas de seguridad y gestión de claves | Reglas de `02_politica_y_politicas_tematicas.md`, sin la tabla de brechas | Confidencial | Sí |
| `politica_de_divulgacion_de_vulnerabilidades.md` | Texto público | Pública | No |
| Contrato de encargo modelo y lista de subencargados | Plantilla y anexo III | Confidencial | Sí |
| Inventario de componentes CycloneDX | Salida de `npm run sbom` | Confidencial | Sí |
| Resultado de las pruebas de aislamiento y de la verificación del libro | Demostración guiada con datos sintéticos | Confidencial | Sí |
| Informes de revisiones de seguridad independientes | `docs/REVISION_IA_3_LIBRO.md` y los informes de corrección | Confidencial | Sí; sin las partes que revelen una vulnerabilidad abierta |
| Registro de revisiones de acceso, de restauración y de incidentes del periodo | R-ACC, R-COP y R-INC, resumidos | Confidencial | Sí; solo existen cuando se hayan ejecutado |
| Certificados e informes de los proveedores | Los que estén archivados en R-PRO | Los que el proveedor permita compartir | Según el proveedor |

**Lo que no se entrega.** Código fuente completo, claves, secretos, registros de otros clientes, informes de vulnerabilidades abiertas ni la tabla interna de brechas del registro de riesgos.

## 5. Carta modelo de respuesta

> Asunto: Su solicitud de evaluación de proveedor, referencia [R-AEX]
>
> Estimado equipo de [cliente]:
>
> Hemos recibido su solicitud del [fecha] para evaluar a OpskrOn como proveedor, al amparo de [cláusula del contrato o motivo]. Queremos facilitarla y proponemos el siguiente cauce.
>
> Alcance. Revisaremos [lista] con la información que acompaña a esta carta y en una sesión de [duración] por videollamada. La información no pública se entrega bajo el acuerdo de confidencialidad que adjuntamos para su firma.
>
> Qué podemos aportar. El cuestionario de seguridad contestado, la descripción de la arquitectura de seguridad, el modelo de contrato de encargo con la lista de subencargados, el inventario de componentes de software, y una demostración guiada de las pruebas de aislamiento y de verificación del libro con datos sintéticos.
>
> Qué debemos precisar. OpskrOn no dispone de certificaciones de seguridad de terceros, y lo decimos desde el principio para que su evaluación parta de hechos. Los centros de datos son de nuestros proveedores, y los certificados e informes que ellos ofrecen los compartimos con su permiso. Una prueba técnica sobre nuestros sistemas la hacemos sobre un entorno de demostración, con una ventana y un contacto de emergencia acordados por escrito.
>
> Calendario. Le proponemos la sesión el [fecha] y la respuesta por escrito a sus preguntas pendientes en [10 días laborables].
>
> Un cordial saludo,
> [Nombre y cargo]. [Razón social]. [Contacto de seguridad].

## 6. Condiciones que se proponen al cliente

1. Confidencialidad mutua de todo lo intercambiado.
2. Una auditoría ordinaria al año, más las que justifique un incidente o la ley, con preaviso de [10 días laborables].
3. Alcance fijado por escrito. Sin acceso a datos de otros clientes.
4. Pruebas técnicas solo con acuerdo escrito, en un entorno de ensayo con datos sintéticos o de solo lectura en la propia empresa, con ventana acordada.
5. Las comprobaciones sobre los proveedores de OpskrOn se hacen con los informes que estos faciliten.
6. El cliente comunica a OpskrOn los hallazgos antes de divulgarlos a terceros y OpskrOn responde con un plan.
7. Quién cubre los costes de las auditorías adicionales: [a decidir].

## 7. Respuestas tipo a peticiones frecuentes

| Petición | Respuesta |
|---|---|
| «Envíennos su certificado ISO 27001» | OpskrOn no dispone de certificaciones de seguridad de terceros. Se ofrece el paquete del apartado 4. No se añade «en proceso». |
| «Queremos visitar el centro de datos» | El centro de datos es de nuestro proveedor y no podemos concederlo. Se facilitan los certificados e informes del proveedor que estén archivados. |
| «Queremos hacer una prueba de intrusión» | Se acepta en un entorno de ensayo con datos sintéticos, con ventana, límites y contacto de emergencia por escrito. Sobre producción, solo con acuerdo previo. |
| «¿Cuántos clientes tienen?» | Se responde con la verdad, sin inventar referencias ni clientes. |
| «¿Han tenido incidentes?» | Se responde con el registro R-INC. Si no hay incidentes porque no hay datos reales, se dice. |
| «Derecho de auditoría sin límite» | Se propone el régimen proporcional del apartado 6 y se remite al abogado. |
| «Necesitamos un seguro de ciberriesgo» | Se responde con el seguro contratado (pendiente 8). Si no está contratado, se dice que no lo está. |
| «Necesitamos un SLA» | No hay nivel de servicio comprometido hoy. Se negocia en el contrato. |

## 8. Registro de auditorías de clientes

### R-AEX. Registro de auditorías y evaluaciones de clientes

| Campo | Contenido |
|---|---|
| Identificador | AEX-AAAA-NNN |
| Cliente y persona de contacto | |
| Base de la solicitud | Contrato, RGPD, compras |
| Fecha de recepción | |
| Alcance acordado | |
| Acuerdo de confidencialidad | Fecha |
| Paquete entregado | Lista y versión |
| Sesión | Fecha, asistentes |
| Hallazgos del cliente | R-NC |
| Cambios en las respuestas | Cuestionario actualizado, sí o no |
| Tiempo dedicado | |
| Cierre | Fecha y quién |

## 9. Lo que este documento no pudo comprobar

* El contrato de encargo y su cláusula de auditoría están en borrador y no los ha revisado un abogado.
* Los plazos y la política de costes son propuestas.
* Ninguna auditoría de cliente se ha atendido todavía: el procedimiento no se ha ensayado.
* No se comprobó qué ofrecen los proveedores de OpskrOn a sus clientes para auditorías ni qué informes comparten.
