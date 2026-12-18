# L3, plan de pruebas

Versión 0.2, borrador del 24 de noviembre de 2026. Propuesta pendiente de aprobación. Nada de lo que se prueba está implementado: los resultados esperados describen el diseño de `02_producto_y_roles.md` y `03_datos_y_seguridad.md`, no un comportamiento observado. Impresión: A4 vertical hasta la sección 7 y A4 horizontal para las hojas de la sección 8.

## 0. Cómo leer este plan

**Marcas.** Todos los umbrales y resultados esperados son **NV**: propuestas que el equipo aprueba o corrige antes del piloto. Los datos ya verificados citan su origen.

**Identificadores.** `L3-F` funcional, `L3-O` sin red y sincronización, `L3-S` seguridad y ataques, `L3-U` usabilidad y accesibilidad, `L3-D` dispositivos y `L3-R` rendimiento. Requisitos `RQ-L3-nn`, amenazas `AM-L3-nn` (de `03_datos_y_seguridad.md`) y criterios `CA-L3-nn`. La columna **HW** con ● indica hardware real. Prioridad: P1 bloquea el piloto, P2 debe resolverse antes de ampliar, P3 mejora. Detección: Detecta (el servidor rechaza o el verificador lo revela), Marca (se acepta con baja confianza y va a revisión humana) y No detecta.

**Herencia.** L3 no repite lo que ya cubre el plan del modelo C (`docs/paquetes/modelo_c/fuentes_editables/03_plan_pruebas.md`): lectura de la placa, banco con lector USB, modelo de tiempo, Kill Switch, ataques al mensaje NFC y cadena. Aquí se prueba lo que L3 añade. Si se activa el modelo G, se añade una prueba de recogida de eventos de un compañero sin red.

## 1. Alcance y entornos

Dentro: ciclo de vida, asignación, ejecución guiada, fotos, dosificación, cualificaciones, conflictos, actas y firma, manuales, activos, reglas, auditoría y retención. Fuera: facturación y costes, visión por ordenador, reconocimiento de voz y validez jurídica de la firma (véase `06_legal_y_datos.md`). Entornos: **E1** servidor de pruebas con simulador de dispositivos; **E2** dispositivos y etiquetas reales; **E3** piloto con trabajadores reales, que exige revisión jurídica previa y las condiciones éticas de la sección 9.4 del plan del modelo C. Los datos son ficticios.

## 2. Pruebas funcionales (L3-F)

| ID | Prueba y pasos | Resultado esperado | HW | Prio |
|---|---|---|---|---|
| L3-F-01 | El encargado crea una solicitud y el dispatcher la valida | SOLICITADA y ABIERTA con evento y autor; sin sede no se acepta | | P1 |
| L3-F-02 | Un plan preventivo genera su orden; ejecutar el plan dos veces | Una sola orden por ventana | | P1 |
| L3-F-03 | Asignar una orden con cualificación exigida a quien la tiene y a quien no; probar la autoasignación con la regla activa e inactiva | Se rechaza sin cualificación; la autoasignación solo con regla activa | | P1 |
| L3-F-04 | Iniciar tocando la placa NFC del activo (Android) | Ancla NFC y G4, activo correcto, cualificación comprobada | ● | P1 |
| L3-F-05 | Iniciar con QR en iPhone y Android; leer el QR de otro activo | G1 registrado; el activo equivocado da aviso y no inicia | ● | P1 |
| L3-F-06 | Recorrer la tarjeta única e intentar saltar un paso obligatorio | Un paso por pantalla en el orden de la plantilla; no se salta | | P1 |
| L3-F-07 | Paso de seguridad: avanzar sin foto, hacerla y confirmar con la casilla | Bloqueado hasta foto y casilla; solo cámara en directo | ● | P1 |
| L3-F-08 | Dibujar marcadores sobre la foto | Capa SVG aparte; la huella de la original no cambia | ● | P2 |
| L3-F-09 | Pausar con motivo, reanudar y crear una incidencia en ejecución | Eventos con motivo; orden de seguimiento o solicitud vinculada | | P2 |
| L3-F-10 | Calcular dosis con los vectores de la hoja 8.4 | Valores idénticos al esperado, con redondeo y unidades de la ficha | | P1 |
| L3-F-11 | Dosis bajo el mínimo y sobre el máximo, excepción de supervisor, y medición fuera de rango | Aviso, bloqueo sobre el máximo, excepción solo del supervisor con autor | | P1 |
| L3-F-12 | Finalizar con pasos obligatorios pendientes | El servidor rechaza `ejecucion_finalizada` | | P1 |
| L3-F-13 | Generar el acta de una orden completa | Campos de la sección 9 de `02_producto_y_roles.md`, huellas D y H y evento `acta_generada` | | P1 |
| L3-F-14 | El cliente firma el acta | Firma ligada a D; orden CERRADA | ● | P1 |
| L3-F-15 | Cierre sin firma con motivo | El supervisor aprueba; el informe distingue estos cierres | | P1 |
| L3-F-16 | Exportar el paquete y verificarlo con el verificador | Huellas, cadena y sello confirmados sin acceso a OpskrOn | | P1 |
| L3-F-17 | Intentar reabrir una cerrada; crear seguimiento; rectificar el acta; corregir con autor y motivo | Rechazo; orden nueva vinculada; acta v2 conserva v1; el evento original no cambia | | P1 |
| L3-F-18 | Cancelar una orden en ejecución | CANCELADA con motivo; lo ejecutado se conserva | | P2 |
| L3-F-19 | Leer en voz alta un paso y una dosis | Lectura correcta en español con unidades; sin voz local, botón desactivado | ● | P2 |
| L3-F-20 | Importar activos con errores, dar de baja uno y asociar una etiqueta | Informe por fila; la baja conserva el historial | | P1 |
| L3-F-21 | Publicar una versión nueva de plantilla y retirar otra | Las órdenes asignadas conservan su versión; la retirada avisa y bloquea el cierre | | P1 |
| L3-F-22 | Matriz de vistas por rol, incluidos cliente y auditor | Coincide con el mapa de roles | | P1 |
| L3-F-23 | Cambiar una regla en tres niveles | Precedencia y límites respetados, vista previa, vigencia futura, sin efecto en cerradas | | P1 |
| L3-F-24 | Aplicar una política de retención de prueba y anonimizar a una persona | Foto retirada con evento y huella; cadena verifica; persona anonimizada | | P2 |

## 3. Pruebas sin red y de sincronización (L3-O)

| ID | Prueba y pasos | Resultado esperado | HW | Prio |
|---|---|---|---|---|
| L3-O-01 | Descargar el día, activar modo avión, ejecutar una orden completa y sincronizar | Cero eventos perdidos; plantilla y manuales usables sin red | ● | P1 |
| L3-O-02 | Hacer fotos sin red y sincronizar con cobertura limitada | Eventos primero y fotos después; el cierre se retiene hasta que suben con huella coincidente | ● | P1 |
| L3-O-03 | Reenviar el mismo lote de eventos | Una sola fila por `event_id` | | P1 |
| L3-O-04 | Reiniciar navegador y dispositivo en plena ejecución y llenar el almacenamiento | Sin pérdida de cola ni de estado; aviso previo y prioridad a eventos | ● | P1 |
| L3-O-05 | Iniciar con caché de cualificación válida y con caché caducada sin red | Inicia en el primer caso; bloquea y explica en el segundo | ● | P1 |
| L3-O-06 | Revocar una cualificación con el trabajador sin red | El inicio queda "inválido" al sincronizar, cierre retenido, aviso al supervisor | | P1 |
| L3-O-07 | Dos dispositivos editan campos de la misma orden sin red | Sin solape se combinan; con solape, propuesta pendiente; nada se pierde | | P1 |
| L3-O-08 | Reasignar o cancelar mientras se ejecuta sin red | Eventos aceptados con marca "tras reasignación" o estado CANCELADA con aviso | | P1 |
| L3-O-09 | Cerrar la misma orden desde dos dispositivos | Cierra el primero; el segundo va a cuarentena visible | | P1 |
| L3-O-10 | Publicar un manual o plantilla nuevo durante el offline e interrumpir una descarga grande | El evento cita la versión usada con marca "versión anterior"; la descarga reanuda y verifica la huella | ● | P2 |
| L3-O-11 | Alterar a mano un manual en la caché local | Huella distinta, documento bloqueado, aviso | ● | P1 |
| L3-O-12 | Firmar sin red, emitir el resguardo y sincronizar | Resguardo con marca de agua; el acta final coincide con D, o conflicto | ● | P1 |
| L3-O-13 | Cambiar el reloj del dispositivo en plena ejecución | Tiempo sospechoso o no anclado | ● | P1 |
| L3-O-14 | Revocar un dispositivo con eventos pendientes | Se aplica la política de L1 (vaciar y borrar, o borrar) y se registra | ● | P1 |

## 4. Pruebas de seguridad y ataques (L3-S)

| ID | Prueba y pasos | Resultado esperado | Detección | Prio |
|---|---|---|---|---|
| L3-S-01 | Con el usuario del tenant A leer cada tabla y cubo del tenant B | Cero filas y cero objetos | Detecta | P1 |
| L3-S-02 | Insertar con el `tenant_id` de otro en la carga | Ignorado o rechazado; vale el claim | Detecta | P1 |
| L3-S-03 | Consulta de integración continua que lista tablas sin política | Falla la fusión si hay alguna | Detecta | P1 |
| L3-S-04 | Operario lee órdenes ajenas; cliente final lee datos personales | Cero filas | Detecta | P1 |
| L3-S-05 | UPDATE y DELETE sobre el libro con cada rol y con el rol de servicio | Rechazados por permisos y por trigger | Detecta | P1 |
| L3-S-06 | Enviar un hash calculado por el cliente | Se ignora; el servidor calcula el suyo | Detecta | P1 |
| L3-S-07 | Alterar una fila del libro en una copia y restaurar otra | El verificador localiza la alteración; la cadena verifica tras restaurar | Detecta | P1 |
| L3-S-08 | Enviar eventos posteriores a `orden_cerrada` | Rechazados salvo corrección anexa | Detecta | P1 |
| L3-S-09 | Llamar directamente a la función de inicio sin cualificación vigente | Rechazo con registro de seguridad | Detecta | P1 |
| L3-S-10 | Registrar y verificar una cualificación con un solo usuario, sin permiso o sin documento | Rechazado en tipos regulados | Detecta | P1 |
| L3-S-11 | Importar una foto de la galería | Marcada "importada"; no cuenta como foto de seguridad | Marca | P1 |
| L3-S-12 | Reutilizar la misma foto en otra orden, y una copia recomprimida | Duplicado probable en la exacta y, si se implementa similitud, en la recomprimida | Marca | P2 |
| L3-S-13 | Subir un JPEG cuya huella no coincide con la del evento | Cuarentena y cierre retenido | Detecta | P1 |
| L3-S-14 | Usar una URL firmada caducada, de otro tenant o de otro rol | Rechazo; sin listado de cubo | Detecta | P1 |
| L3-S-15 | Sustituir un manual en el almacén, presentar un manifiesto alterado y publicar un manual crítico con una sola aprobación | El trabajo periódico lo detecta; la firma del manifiesto no valida; la publicación se rechaza | Detecta | P1 |
| L3-S-16 | Cambiar bytes del PDF, cambiar la carga antes de firmar y reutilizar trazos en otra acta | Falla H en el verificador; no se genera el acta por D distinta; la firma ligada a D se rechaza | Detecta | P1 |
| L3-S-17 | Editar una ficha sin permiso y enviar una dosis sin recálculo | Rechazo y diferencia marcada | Detecta | P1 |
| L3-S-18 | Revocar un dispositivo y enviar con él; reenviar un evento ajeno; suplantar un dispositivo | Rechazo en el tiempo de CA-08 del modelo C; fallo de firma; hueco en la cadena | Detecta | P1 |
| L3-S-19 | Operario intenta publicar plantilla o regla; soporte pide fotos sin autorización ni motivo | Rechazo y anotación; con motivo y autorización, registrado en el libro | Detecta | P1 |
| L3-S-20 | Retirar una foto | Evento con autor y motivo, huella conservada, objeto no descargable | Detecta | P1 |
| L3-S-21 | Entradas hostiles en descripciones, nombres de archivo y texto del acta | Escapadas, sin ejecución, acta íntegra | Detecta | P1 |
| L3-S-22 | Ejecutar la lectura con solo voces remotas disponibles | Desactivada; ningún texto sale del dispositivo | Detecta | P1 |
| L3-S-23 | Generar en serie cierres sin firma, correcciones y altas de cualificación | El informe de anomalías los destaca | Marca | P2 |
| L3-S-24 | Prueba de penetración externa antes de ofrecer Crítico | Sin hallazgos críticos abiertos | n/a | P1 |

La colusión (AM-L3-15) no tiene prueba de detección completa y se documenta como "No detecta" en el acta de riesgos del piloto.

## 5. Usabilidad, dispositivos y rendimiento

| ID | Prueba | Resultado esperado | HW | Prio |
|---|---|---|---|---|
| L3-U-01 | Un operario nuevo completa una orden simple sin ayuda | Éxito sin asistencia en la mayoría de los casos | ● | P1 |
| L3-U-02 | Uso con guantes y pantalla húmeda | Botones accesibles y fotos posibles | ● | P2 |
| L3-U-03 | Preguntar por qué está bloqueado un paso de seguridad | El operario explica la razón con sus palabras | ● | P1 |
| L3-U-04 | Calculadora con un usuario no técnico y un error de unidad inducido | Dosis correcta; el error provoca aviso | ● | P1 |
| L3-U-05 | Lectura en voz alta en ambiente ruidoso | Valores comprendidos | ● | P2 |
| L3-U-06 | El cliente firma en móvil o tableta y explica qué firma | Entiende que firma un resumen del trabajo | ● | P1 |
| L3-U-07 | Lector de pantalla, texto al 200 % y contraste | Flujo de ejecución completable | | P2 |
| L3-U-08 | Supervisor y dispatcher resuelven conflictos y asignan un lote de ensayo | Sin pérdida de datos y con pocos errores | | P2 |
| L3-D-01 | Android de gama baja con Chrome: cámara en directo, NFC, almacenamiento persistente | Todo funciona; se anota modelo y versión | ● | P1 |
| L3-D-02 | iPhone con la PWA instalada: QR, voz y persistencia | QR funciona, NFC no; se mide la persistencia | ● | P1 |
| L3-D-03 | iPhone con Safari sin instalar tras varios días de inactividad | Se documenta si se pierde el almacenamiento | ● | P1 |
| L3-D-04 | PDA rugerizada en modo kiosco con escáner y cambio de usuario en equipo compartido | Eventos con el usuario correcto | ● | P2 |
| L3-D-05 | Tableta del cliente para firmar | Trazos íntegros y legibles | ● | P2 |
| L3-D-06 | Cámara con poca luz, guantes y reflejos | Fotos legibles en la revisión humana | ● | P1 |
| L3-D-07 | Voces locales en español en cada modelo y Samsung Internet (discrepancia heredada) | Disponibles o desactivación correcta; se confirma o descarta el soporte | ● | P3 |
| L3-D-08 | Etiquetas sobre metal, curvas, calor y exterior con activos reales (bloque A del modelo C) | Lectura fiable con el separador adecuado | ● | P1 |
| L3-R-01 | Abrir una orden descargada sin red | Mediana de 1 s o menos | ● | P2 |
| L3-R-02 | Tamaño de la PWA con L3 incluido | Menos de 5 MB sin datos descargados | | P1 |
| L3-R-03 | Subir 200 fotos desde la cola | Sin pérdida, con reintentos y tiempo medido | ● | P2 |
| L3-R-04 | Generar un acta con 40 fotos | Tiempo y tamaño dentro del objetivo que fije el prototipo | | P2 |
| L3-R-05 | Sincronizar 500 eventos con red estable | 60 s o menos | | P1 |
| L3-R-06 | Datos móviles y batería por jornada con fotos, voz y sincronización | Dentro de los topes que se fijen con el cliente | ● | P3 |
| L3-R-07 | 50 usuarios simultáneos y 500 tenants de prueba | Percentil 95 de validación de 500 ms o menos, sin errores 5xx ni degradación de RLS | | P1 |

## 6. Criterios de aceptación del piloto (propuestos)

El piloto pasa si se cumplen todos los P1 y no hay ningún hallazgo "No detecta" que el diseño no declarara. Todos los umbrales son NV.

| ID | Criterio | Umbral propuesto | Pruebas |
|---|---|---|---|
| CA-L3-01 | Cola sin pérdidas ni duplicados | Cero eventos perdidos en 200 ciclos con reinicios y cero filas repetidas | O-01, 03, 04 |
| CA-L3-02 | Cualificación | 100 % de inicios sin cualificación vigente rechazados o marcados | F-03, O-05, 06, S-09, 10 |
| CA-L3-03 | Foto de seguridad | 100 % sin avance en el dispositivo y marcados en el servidor | F-07, S-11 |
| CA-L3-04 | Actas | 100 % verificables; cero discrepancias de D | F-13, 14, 16, S-16 |
| CA-L3-05 | Dosificación | 100 % de vectores exactos; cero diferencias cliente y servidor | F-10, 11, S-17 |
| CA-L3-06 | Manuales | 100 % de alteraciones detectadas; cero alterados abiertos | O-11, S-15 |
| CA-L3-07 | Conflictos | 100 % resueltos sin pérdida de eventos | O-07 a 09 |
| CA-L3-08 | Aislamiento | Cero lecturas cruzadas | S-01 a 04, 14 |
| CA-L3-09 | Reapertura | Cero cerradas reabiertas; 100 % de intentos rechazados | F-17, S-08 |
| CA-L3-10 | Fotos | 99 % subidas con huella coincidente; 95 % legibles | O-02, S-13, D-06 |
| CA-L3-11 | Usabilidad | 90 % de éxito sin ayuda y SUS de 68 o más | U-01 a 08 |
| CA-L3-12 | Rendimiento | PWA bajo 5 MB y 500 eventos en 60 s o menos | R-02, 05 |
| CA-L3-13 | Voz y retención | Lectura correcta, ningún texto sale del dispositivo, la retirada conserva la huella y la cadena verifica | F-19, 24, S-20, 22 |
| CA-L3-14 | Adopción | 80 % de las órdenes del piloto cerradas con acta en la aplicación | Piloto |
| CA-L3-15 | Riesgo aceptado | Cada "No detecta" y prueba no ejecutable figura en un acta de riesgos firmada | Sección 4 |

**Parada del piloto:** un solo acceso cruzado entre tenants, una cerrada reabierta, un inicio sin cualificación aceptado sin marca, un evento aceptado con firma de dispositivo revocado, o un acta cuyo verificador falle sin explicación.

## 7. Trazabilidad

| Req. | Requisito | Pruebas |
|---|---|---|
| RQ-L3-01 | Ciclo de vida validado en el servidor | F-01, 06, 12, S-08 |
| RQ-L3-02 | Una cerrada no se reabre | F-17, S-08 |
| RQ-L3-03 | Asignación por rol, sede y cualificación | F-03, 22 |
| RQ-L3-04 | Tarjeta única con bloqueo hasta la foto | F-06, 07, 08, U-03 |
| RQ-L3-05 | Dosificación con fichas versionadas y recálculo | F-10, 11, S-17, U-04 |
| RQ-L3-06 | Cualificación que impide ejecutar, también sin red | F-03, O-05, 06, S-09, 10 |
| RQ-L3-07 | Fotos: captura en directo, huella, cifrado, retención | F-07, O-02, S-11 a 14, 20, D-06, R-03 |
| RQ-L3-08 | Manuales y datos del día con huella | O-01, 10, 11, S-15 |
| RQ-L3-09 | Conflictos sin pérdida de eventos | O-07 a 10, U-08 |
| RQ-L3-10 | Libro de solo inserción con hash de servidor | F-17, O-03, S-05 a 07 |
| RQ-L3-11 | Acta generada en el servidor desde carga canónica | F-13, O-12, S-16 |
| RQ-L3-12 | Firma, resguardo y vía reforzada | F-14, 15, O-12, S-16, U-06 |
| RQ-L3-13 | Exportación y verificador independiente | F-16, S-16 |
| RQ-L3-14 | Activos con QR y NFC, etiquetado y baja | F-04, 05, 20, D-08 |
| RQ-L3-15 | Aislamiento por tenant y rol | S-01 a 04, 14 |
| RQ-L3-16 | Dispositivos registrados y revocables | S-18, O-14 |
| RQ-L3-17 | Voz de solo lectura con voces locales | F-19, S-22, D-07, U-05 |
| RQ-L3-18 | Reglas en tres niveles | F-21, 23, S-19 |
| RQ-L3-19 | Datos personales mínimos y retención | F-24, S-20, 21 |
| RQ-L3-20 | Incidencias y mediciones | F-09, 11 |
| RQ-L3-21 | PWA bajo 5 MB | R-02 |
| RQ-L3-22 | Preventivo sin duplicados | F-02 |
| RQ-L3-23 | Alternativa al móvil personal | D-04, F-22 |
| RQ-L3-24 | Auditoría de administración y soporte | F-23, S-19, 23 |

**Amenazas.** AM-L3-01: S-11, 12, 13, F-07. AM-L3-02: S-08, F-17. AM-L3-03: S-09, 10, O-05, 06. AM-L3-04: S-15, O-11. AM-L3-05: S-16, F-16. AM-L3-06: S-17, F-11. AM-L3-07: S-01, 02, 14. AM-L3-08: O-03, S-18. AM-L3-09: S-18, O-14. AM-L3-10: S-20, O-02, 04. AM-L3-11: O-07 a 09. AM-L3-12: S-19. AM-L3-13: S-23. AM-L3-14: S-21, 22. AM-L3-15: S-23 detecta patrones y queda abierta.

## 8. Hojas imprimibles (A4 horizontal)

**8.1 Cabecera de sesión.** Fecha y hora; entorno (E1, E2 o E3); versión de aplicación y servidor; dispositivo, modelo y navegador; lote de etiquetas; tenant de prueba; responsable y observadores; firma.

**8.2 Resultados por bloque** (una hoja por bloque, con los identificadores de su tabla).

| ID | Pasa | Falla | Bloq. | NA | Resultado y evidencia (archivo) | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|
| L3- | | | | | | | | |
| L3- | | | | | | | | |
| L3- | | | | | | | | |

**8.3 Incidencias.**

| N.º | ID de prueba | Descripción | Gravedad | Evidencia | Responsable | Estado (abierta, corregida, aceptada) | Fecha | Firma |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |

**8.4 Vectores de dosificación** (hoja citada por L3-F-10).

| N.º | Producto y versión de ficha | Volumen | Unidad de dosis | Esperado | En dispositivo | En servidor | Coincide | Firma |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |

**8.5 Verificación de acta.**

| Orden | Versión | Huella H | Huella D | Cadena | Sello | Firma ligada a D | Verificador | Resultado | Firma |
|---|---|---|---|---|---|---|---|---|---|
| | | | | | | | | | |
| | | | | | | | | | |

**8.6 Aceptación del piloto.** Para cada CA-L3-01 a CA-L3-15: resultado medido, umbral, cumple (sí o no) y observaciones. Después: número de hallazgos "No detecta"; acta de riesgos aceptados (sí o no); decisión (pasa, pasa con condiciones, no pasa); nombre y firma del responsable técnico y del responsable de producto; fecha.
