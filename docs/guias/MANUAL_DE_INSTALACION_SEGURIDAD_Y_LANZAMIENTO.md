# Manual de instalación, seguridad, verificación y lanzamiento

Versión 0.1, 19 de diciembre de 2026, borrador. Es el manual que sigue una persona de OpskrOn o un instalador con contrato para dejar una sede funcionando, desde la instalación física hasta la confirmación del alta, y el que lee el administrador del cliente para saber qué firma y qué ocurre si no firma. Se apoya en la guía paso a paso `GUIA_DE_INSTALACION_Y_PRUEBAS.md` y no la repite. Es un documento de trabajo, no asesoramiento jurídico. Las cláusulas del capítulo 9 son un modelo para que las revise un abogado.

**Marcas.** V: comprobado en el repositorio o en una fuente leída. R: fuente secundaria. NV: propuesta de OpskrOn sin comprobar. **Lo que dice el capítulo 7 sobre el periodo de gracia es una especificación de producto que todavía no existe en el código** (NV, por construir): no hay migración, función ni pantalla que la implemente. Comprobado en el repositorio el 19-12-2026: la única «gracia» construida es la del cobro `past_due` de Stripe, que es otra cosa y no se mezcla con esta.

## Capítulo 1. Alcance y reparto de papeles

### 1.1 Qué se instala y qué se confirma

Una sede queda instalada cuando tiene sus puntos de fichaje físicos (placas, tarjetas, tableta o quiosco) activos, su configuración publicada en la consola, sus personas dadas de alta y las pruebas de aceptación aprobadas. Queda **confirmada** cuando el administrador del cliente acepta el acta de aceptación (capítulo 9). Entre una y otra corre el **periodo de gracia de arranque** (capítulo 7).

### 1.2 Quién hace qué

| Papel | Quién | Qué hace |
|---|---|---|
| **Producto y cliente (PC)** | OpskrOn | Venta, contrato, seguimiento y lanzamiento. Abre el alta y la gracia. |
| **Instalación y soporte (IS)** | Persona de OpskrOn o instalador con contrato | Visita, instalación, provisión, pruebas, formación y soporte de la gracia. |
| **Técnico (TEC)** | OpskrOn | Plataforma, claves, módulos y revocaciones críticas. |
| **Administrador del cliente** | La empresa cliente | Se designa por escrito, entra con segundo factor, registra placas, decide la política y firma el acta. |
| **Supervisor del cliente** | La empresa cliente | Ve placas y fichajes de sus sedes, revisa la cola de revisión y aprueba dispositivos con segundo factor. |
| **Operario** | La empresa cliente | Ficha. No administra nada. |
| **Asesor externo (ASE)** | Abogado, laboralista, gestoría | Revisa contratos, texto informativo y acta (V, `L1/04_puesta_en_marcha_y_soporte.md`). |

OpskrOn es una herramienta de trazabilidad. La responsabilidad laboral y legal de las contrataciones, de las suplencias y de cumplir el registro de jornada es de la empresa cliente (CLAUDE.md, sección 6; Términos de Servicio aceptados por empresa).

### 1.3 Documentos que existen y se citan

* Guía paso a paso: `docs/guias/GUIA_DE_INSTALACION_Y_PRUEBAS.md`.
* Inventario: `docs/guias/INVENTARIO_DE_COMPRA.md`. Modelo de venta y alquiler: `docs/guias/LOGICA_VENTA_Y_ALQUILER.md`. Precios y garantías: `docs/guias/NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`.
* Paquete del modelo C (instalación física, plan de pruebas, garantía): `docs/paquetes/modelo_c/`.
* Puesta en marcha y soporte de L1: `docs/paquetes_lineas/L1_presencia_jornada/04_puesta_en_marcha_y_soporte.md`.
* Plantillas RGPD (contrato de encargo, texto informativo): `docs/plantillas_rgpd/`.

## Capítulo 2. Instalación física

El detalle de cada paso está en la guía, partes A y F, y en el modelo C. Aquí, lo que el manual exige.

1. **Visita previa y autorización escrita** antes de taladrar o pegar. Plano con puntos numerados y fotos con referencia de tamaño.
2. **Colocación.** Placa de entrada y de salida, dentro del local y no visible desde fuera, a 0,80 y 1,20 m del suelo, a 30 cm entre sí. Una sola placa por punto.
3. **Superficie y fijación.** Antimetal en metal, alcohol isopropílico, espuma acrílica de doble cara y silicona en el perímetro. Curado de hasta 24 horas antes de la prueba final (NV). Precinto numerado en el borde y su número anotado.
4. **Tableta de quiosco.** En soporte atornillado, a la altura de la franja anterior, con cargador continuo oculto y conexión de red estable. La tableta no es una pieza decorativa: guarda la cola cifrada de fichajes, y si se pierde hay que revocarla (capítulo 3).
5. **Placas de repuesto.** Una por tipo, ya provisionadas y en estado «En reserva». El servidor las rechaza hasta que se activan, y las guarda el responsable de la sede con precinto.
6. **Seguridad laboral de la instalación.** No hay una norma verificada en esta documentación: la coordinación de actividades empresariales (RD 171/2004, arts. 4 y 9, citado en L1) y las pautas de altura y herramientas las debe contrastar el servicio de prevención del instalador (NV).
7. **Fotos y registro.** Una foto final por punto, con el precinto visible. Lote, UID, sede, zona, tipo, fecha y operario van al registro de la herramienta, no a un papel suelto, salvo que no haya red.
8. **Qué no se instala:** ninguna placa con su UID o claves impresas, ninguna placa sin provisión, ninguna etiqueta del lote de prueba en un cliente.

## Capítulo 3. Seguridad

### 3.1 Qué se protege y con qué

| Qué | Cómo | Fuente |
|---|---|---|
| Que una placa no se pueda copiar ni repetir | El chip emite en cada toque un mensaje con contador y firma. El servidor comprueba la firma y que el contador es nuevo. | D-NFC-01 a D-NFC-04 |
| Que ningún teléfono ni tableta vea una clave | Una clave maestra por cliente, envuelta en la base y abierta solo por el servicio de confianza. De ella salen las claves de cada etiqueta, diferentes para cada UID y época. | D-NFC-02 |
| Que lo que llega al libro no se pueda cambiar | Cadena SHA-256 de solo inserción, hash calculado en el servidor, sin UPDATE ni DELETE. | CLAUDE.md, sección 5 |
| Que un aparato perdido no sirva | Cada dispositivo tiene clave propia. Revocarlo lo deja sin efecto al instante. | CLAUDE.md, sección 5 |
| Que un cliente no vea los datos de otro | RLS en cada tabla, `tenant_id` desde un claim firmado. | CLAUDE.md, sección 4 |

Tres amenazas siguen vivas aunque todo esto funcione, porque la criptografía no las resuelve: el compañero que ficha por otro tocando la placa, el préstamo voluntario del móvil y la colusión con un supervisor. La defensa es detectar, auditar y separar funciones (CLAUDE.md, catálogo, sección 6).

### 3.2 Claves y custodia

1. **Clave maestra del cliente.** Una por cliente. Vive cifrada en la tabla `secure.clave_maestra_sdm` y la abre solo `OPS_KEK_SDM`, una clave de envoltura del servicio de confianza. Ningún rol de aplicación puede leerla. Si se pierde `OPS_KEK_SDM`, **todas las placas de todos los clientes dejan de servir** y hay que reprovisionarlas. Por eso:
   * Hay una copia de `OPS_KEK_SDM` guardada fuera del servicio, cifrada, en un lugar con acceso de dos personas.
   * No se regenera por descuido. Ejecutar de nuevo el guion `scripts/ensayo/secretos.py` crea una nueva y rompe las anteriores (V, en el código). En producción esta operación exige procedimiento escrito y aprobación del propietario.
   * Nunca se pega en un chat, un correo ni un documento. Los secretos se generan y se guardan dentro del entorno (CLAUDE.md, sección 9).
2. **Épocas.** Cada etiqueta tiene una época. Cambiar la época invalida sus lecturas anteriores. Se usa para reprovisionar tras una sospecha de compromiso.
3. **Dominio de las placas.** La URL que escribe cada placa lleva el dominio de OpskrOn. Perder el dominio obliga a reescribir cada etiqueta, así que se registra a varios años, con titular claro y segundo administrador antes de grabar la primera placa de producción (V, L1, sección 3, decisión protegida por la instalación).
4. **Quién tiene qué.** El cliente tiene sus placas, tarjetas y soportes si los compró (D-106). OpskrOn tiene las claves y las custodia. Al terminar el servicio, las claves se revocan por defecto y las placas quedan inertes (D-007, D-078, D-106). Entregar las claves a un tercero, o depositarlas, exige una decisión escrita aparte (D-007).
5. **Ordenador de provisión.** Uso exclusivo, disco cifrado y sesión del administrador. No guarda claves. Si se pierde, se revoca la credencial del instalador y se rota la sesión (L1, sección 7, F13 y F14).

### 3.3 Quién puede qué

| Acción | Operario | Supervisor | Administrador del cliente | Superadministrador |
|---|---|---|---|---|
| Fichar, ver su registro, pedir corrección | Sí | Sí | Sí | No aplica |
| Ver las placas y tarjetas de sus sedes | No | Sí | Sí | No |
| Registrar, sustituir y revocar placas y tarjetas | No | **No** | **Sí, con segundo factor** | No |
| Admitir o descartar una lectura retenida | No | No | Sí, con una persona distinta de quien fichó | No |
| Aprobar o revocar el móvil de otra persona | No | Sí, con su segundo factor | Sí | No |
| Dibujar la geocerca, fijar política y PIN | No | No | Sí | No |
| Abrir una sesión de soporte | No | No | **Sí, con segundo factor** | **No** (D-100) |
| Activar módulos y prorrogar la gracia | No | No | No | Sí |
| Confirmar el acta de aceptación | No | No | Sí, con segundo factor | No |

Fuentes: `ConsolaEtiquetasNfc.tsx` (solo el administrador registra y revoca, D-NFC-06), `PaginaAcceso.tsx` (revocar o aprobar el móvil de otra persona pide el segundo factor), D-100 (el administrador de la empresa abre las sesiones de soporte; el superadministrador recibe 42501), D-107 (activar módulos es potestad de un superadministrador). La fila del acta y la de prórroga son propuestas del capítulo 7 (NV).

### 3.4 Qué hacer si se pierde una tableta, un móvil o una PDA

Plazos de respuesta: objetivo de revocar en menos de 60 segundos con red (L1, severidad S1, NV, no es una garantía).

1. **Avisar enseguida** al administrador del cliente y a OpskrOn, con la hora aproximada y el modelo. No esperar a «ver si aparece».
2. **Revocar el dispositivo.** El administrador entra con segundo factor y revoca el dispositivo desde la consola de acceso o «Mis dispositivos». El servidor rechaza sus peticiones desde ese instante.
3. **Kill switch.** En cuanto el aparato se reconecte, recibe la orden de borrar los datos de la aplicación. En un móvil personal solo se borran los datos de la aplicación, nunca el teléfono (CLAUDE.md, sección 5). **Un aparato que nunca vuelve a conectarse no se borra:** por eso la revocación en el servidor es lo que protege, no el borrado.
4. **Revisar la cola.** Los eventos que el aparato tuviera sin enviar se pierden si no se envían. Avisar a las personas afectadas para que corrijan la jornada con una solicitud de corrección.
5. **Dar de alta el aparato nuevo** con código de un solo uso y aprobación. Para una tableta, repetir la parte F de la guía.
6. **Registrar el incidente** con fecha, quién lo detectó y qué se hizo. Si pudo haber datos personales accesibles, aplicar el procedimiento de brechas: aviso al cliente en menos de 24 horas y notificación completa en 72 (V, catálogo, sección 11).

### 3.5 Qué hacer si se pierde, se rompe o se roba una tarjeta

1. La persona avisa a su supervisor o al administrador.
2. El administrador abre la consola, «Métodos de fichaje», «Placas y tarjetas NFC», y pulsa **«Revocar»** en esa tarjeta con motivo «Pérdida» o «Robo». Desde ese momento el servidor rechaza cualquier lectura (D-NFC-06).
3. Mientras llega la nueva, la persona ficha con otro método permitido: sesión de la app, PIN en la tableta o QR de la sede. Esto debe estar escrito en la formación para que nadie quede sin poder fichar.
4. El administrador emite la nueva tarjeta con **«Sustituir»**. La anterior queda revocada con motivo «Sustituida» en la misma operación. Una persona solo puede tener una tarjeta viva.
5. Si la tarjeta aparece después, no se reactiva: se destruye. La baja de una persona revoca sus tarjetas automáticamente con el motivo «Baja de la persona».
6. Una lectura de una tarjeta ya revocada queda registrada como rechazo en la cadena.

### 3.6 Placa arrancada, movida o manipulada

1. No tocar lo que queda. Foto del punto y de los restos.
2. Avisar a OpskrOn por el canal de incidencias.
3. Revocar la placa en la consola antes de poner otra.
4. Revisar las lecturas de esa placa en la ventana previa al incidente.
5. Instalar una placa nueva, nunca la dañada, con foto, precinto y prueba. El UID antiguo no se reasigna jamás.

### 3.7 Sospecha de clonado o repetición

Un contador ya usado no entra en el libro ni se borra: queda en «Lecturas en revisión» enlazado a la lectura original. Lo revisa una persona administradora distinta de quien fichó. Si la lectura no se puede explicar, se revoca la placa y se reprovisiona en una época nueva (D-NFC-04).

### 3.8 Datos personales

La placa no guarda datos personales. El cliente es responsable del tratamiento y OpskrOn es encargada (contrato de encargo antes de usar datos reales, subencargados listados). La posición se toma solo en el instante del fichaje. No se usa biometría por defecto. El texto informativo se publica y se acepta antes del primer fichaje, y la representación legal de las personas trabajadoras se informa antes de empezar (V, `DISPOSITIVOS_Y_REQUISITOS.md`, sección 4). Todo esto es del cliente con su asesor.

## Capítulo 4. Verificación

Se verifica en cuatro niveles. Ninguno sustituye al siguiente.

1. **Verificación de la pieza.** Recepción del lote: conteo, UID, respuesta del chip, claves de fábrica (guía de compra, capítulo 5). Prueba de originalidad Read_Sig cuando exista la herramienta (NV).
2. **Verificación de la instalación.** Las diez pruebas P-01 a P-10 de la guía, con la hoja de registro firmada. Ninguna placa se entrega sin pasar P-01, P-04, P-06 y P-07.
3. **Verificación de la cadena.** El libro inmutable tiene un verificador de hashes que corre sin OpskrOn y se entrega con la exportación (catálogo, módulo de exportación a la Inspección). Se comprueba que el paquete exportado verifica y que la cadena de la sede no tiene huecos. Si la cadena no coincide, es un incidente de seguridad y no se corrige en silencio (V, L1, sección 6).
4. **Verificación independiente.** Lo crítico de seguridad lo revisa una persona independiente de quien lo construyó (aprobación 6 del plan). Hoy esa revisión independiente contra el servicio alojado está en cero (V, `ESTADO_REAL_19-12-2026.md`). No se lanza un cliente real sin ella ni sin la rotación de la clave JWT del proyecto.

Lo que no se ha comprobado nunca y que esta campaña hace por primera vez: lectura con lector y placa reales, función de borde con una firma real, la app en un teléfono, Safari en iPhone con el mensaje dinámico.

## Capítulo 5. Confirmación de alta

El alta es el paso del cliente de «contratado» a «en uso con garantía de OpskrOn».

**Requisitos previos para abrir el alta** (V, `DISPOSITIVOS_Y_REQUISITOS.md`, sección 4, y L1, sección 1):

1. Términos de Servicio aceptados y su aceptación registrada por empresa.
2. Contrato de encargo de tratamiento firmado y lista de subencargados.
3. Texto informativo publicado y comunicación a la representación de las personas trabajadoras hecha.
4. Administradores designados por escrito, con segundo factor.
5. Registro de jornada actual en paralelo durante el arranque.
6. Datos de partida cargados: sedes, zonas, personas.
7. Alternativa al móvil personal por sede para quien no lo use.
8. Entidad jurídica de OpskrOn, dominio de las placas y política de custodia de claves escritos antes de grabar placas de producción (NV: la sociedad todavía no existe, `ESTADO_REAL`).
9. Base de datos de pago propia antes de cualquier dato real, y rotación de claves del ensayo.

**Confirmación.** El alta queda confirmada cuando el administrador del cliente acepta el acta de aceptación de instalación (capítulo 9), con segundo factor. Hasta ese momento el estado es «en gracia» o «gracia vencida» (capítulo 7).

## Capítulo 6. Puesta en marcha y lanzamiento

| Día | Qué ocurre | Responsable | Entregable |
|---|---|---|---|
| D-14 a D-7 | Contratos, kit de cumplimiento, texto informativo. Pedido de hardware. | PC, ASE | Documentos firmados |
| D-7 a D-3 | Visita previa por sede, plano, autorización. Alta del tenant y carga de datos. | IS, administrador | Plano, datos cargados |
| D-3 a D-1 | Provisión de placas y tarjetas. Alta en consola. Instalación y curado. | IS | Lotes registrados |
| **D0** | Pruebas de aceptación de la sede. Formación. **Inicio de la gracia.** Primer día supervisado. | IS, supervisor | Hoja de registro, inicio registrado |
| D+1 a D+3 | Revisión diaria de alertas, cola de revisión y placas sin lecturas. | IS, supervisor | Parte diario |
| Fin de gracia | Confirmación del acta. | Administrador | Acta firmada |
| D+7 | Informe de la primera semana. | IS | Informe |
| D+30 | Medir adopción, entradas sin salida, grado alcanzado y solicitudes de corrección. Ajustar política. | PC | Informe y plan |
| D+90 | Revisión y decisión de renovación. | PC | Decisión |

Formación mínima (NV): operario 10 minutos en la sede, supervisor 45 minutos, administrador 90 minutos. Contenido del operario: cómo tocar, qué significa cada mensaje, qué hacer sin red y sin NFC, dónde ver su registro y cómo pedir una corrección. El mensaje central de la formación es que el aviso o la puntuación abre una revisión y nunca una sanción automática (L1, sección 4).

**Criterio de lanzamiento.** Se lanza una sede cuando (a) la hoja de registro de pruebas está aprobada o con reservas aceptadas por escrito, (b) las personas saben qué hacer sin red y sin NFC, (c) el administrador sabe revocar una tarjeta y un dispositivo y (d) el soporte de la gracia tiene nombre y teléfono. La lista de comprobación del capítulo 10 resume esto.

## Capítulo 7. Periodo de gracia de arranque

**Estado: especificación de producto. No está construido.** Lo que sigue define qué debe hacer el sistema y qué debe probar el equipo. Lo decide el propietario y se registra en `docs/REGISTRO_DE_DECISIONES.md` con el siguiente número libre antes de implementarlo (CLAUDE.md, sección 9).

### 7.1 Para qué sirve

Cuando se instala una sede, el cliente no ha tenido tiempo de comprobarla. Obligarle a firmar antes de usarla frena el lanzamiento y obligar a OpskrOn a instalar sin que el cliente haya aceptado el resultado genera disputas. La gracia separa las dos cosas: durante un plazo todo lo contratado funciona; al terminar, si no hay acta aceptada, el sistema deja de crecer pero **sigue registrando todo**.

La razón de que el fichaje y la evidencia nunca se bloqueen es de fondo: son registros que el cliente necesita para cumplir su obligación de registro de jornada (art. 34.9 del Estatuto de los Trabajadores, citado como V en el modelo C, no releído aquí) y que no se pueden recuperar si se pierden. Bloquear el registro castigaría al trabajador y no al cliente.

### 7.2 Parámetros

| Parámetro | Valor | Quién lo fija |
|---|---|---|
| Duración por defecto | **72 horas** | Contrato |
| Duración mínima y máxima | 24 horas y 30 días (720 horas) | Contrato, dentro de ese rango |
| Inicio | Cuando la persona de IS marca «Puesta en marcha», con segundo factor. Queda anotado quién y cuándo | IS |
| Vencimiento | Inicio más duración, calculado en el servidor en UTC y mostrado en la hora de la sede (Europe/Madrid por defecto) | Sistema |
| Avisos automáticos | 24 horas, 6 horas y 1 hora antes del vencimiento | Sistema |
| Prórroga | Solo la plataforma, con motivo escrito de 10 a 500 caracteres y rastro | Superadministrador |

Regla de avisos cuando la duración es corta: si la duración es menor que un umbral, ese aviso se omite. Con 24 horas de duración no hay aviso de 24 horas, y el de 1 hora se envía siempre.

### 7.3 Estados y transiciones

| Estado | Significa | Pasa a |
|---|---|---|
| `sin_iniciar` | Alta abierta, gracia sin empezar. Todo el onboarding se puede hacer. | `en_gracia` al marcar la puesta en marcha |
| `en_gracia` | Cuenta atrás en marcha. Todo lo contratado funciona. | `confirmada` si el administrador acepta el acta; `gracia_vencida` si llega el vencimiento; `en_gracia` con nueva fecha si se prorroga |
| `gracia_vencida` | La fecha de vencimiento pasó sin acta aceptada. Fichaje y evidencia siguen. Se bloquean los crecimientos y los cambios (7.5). | `confirmada` al aceptar el acta; `en_gracia` si la plataforma prorroga |
| `confirmada` | Acta aceptada. Sin bloqueos. | Estado final del arranque |

### 7.4 Durante la gracia

1. **Todo lo contratado funciona**: fichaje, rondas, planificación, altas, cambios de política.
2. **La consola muestra la cuenta atrás** en una franja visible para el administrador, con el tiempo que queda, la hora exacta de vencimiento, el estado y el botón «Revisar y confirmar el acta». Texto propuesto: «Quedan 41 h 12 min para confirmar la instalación. Hasta entonces todo funciona. Si no se confirma, no podrás dar de alta más personas ni equipos ni cambiar la configuración. Los fichajes se seguirán registrando.»
3. **Avisos automáticos** a 24 horas, 6 horas y 1 hora del vencimiento, a los administradores designados, por la consola y por correo. El correo transaccional no está conectado hoy (`ESTADO_REAL`, operación): sin él, el aviso queda solo en la consola, y esa carencia se informa al propietario.
4. **El temporizador vive en el servidor.** La cuenta atrás de la pantalla es solo una imagen del tiempo del servidor, no un reloj local.

### 7.5 Al vencer: lo que se bloquea y lo que no

**Nunca se bloquea ni se borra:**

* El fichaje por cualquier método, también el enviado desde la cola sin red, y todo el registro de evidencia.
* La cadena, los eventos retenidos, la exportación de datos y las rondas en curso.
* La consulta de lo ya existente.
* **Revocar** una placa, una tarjeta o un dispositivo, el kill switch y los avisos de seguridad. Una revocación bloqueada por la gracia sería un fallo de seguridad.
* La baja de una persona.
* El acceso del soporte con consentimiento (D-100) y la aceptación del acta.

**Se bloquea hasta que el administrador confirme el acta:**

* Altas nuevas de personas.
* Altas nuevas de dispositivos: móviles, tabletas, PDA, placas y tarjetas.
* Cambios de configuración: política de métodos, geocerca, PIN, sedes, zonas, módulos y rutas de ronda.

Cada acción bloqueada devuelve el motivo `gracia_vencida` y un texto claro que dice qué falta y quién lo puede resolver. Se anota sin datos personales.

**No se borra nada.** La gracia vencida no pone el sistema en solo lectura, no purga datos y no desactiva módulos. Es una pausa del crecimiento y de los cambios.

**Decisiones abiertas para el propietario y el abogado (NV):**

1. **Alta de una persona nueva que ya trabaja.** Si el cliente contrata a alguien un día antes de confirmar el acta y no puede darla de alta, esa persona no podría registrar su jornada. Es el riesgo laboral más fuerte de la regla. Opciones: mantener el bloqueo y cubrir esos casos con un pase temporal de 1 a 24 horas (camino ya existente, que también es un alta y habría que decidir si queda exento), o permitir un cupo pequeño de altas durante la gracia vencida. Recomendación de OpskrOn: **permitir hasta 5 altas de personas con registro en la cadena y aviso**, porque el bloqueo total pone al cliente en incumplimiento de su deber de registrar. Debe aprobarlo el propietario con el abogado.
2. **Sustitución uno a uno de un aparato revocado** (una tarjeta perdida, una placa arrancada). No añade capacidad, solo restablece. Recomendación: **permitirla**.
3. **Lo que cuenta como configuración.** La lista de arriba es una propuesta que debe confirmar el equipo recorriendo cada pantalla.

### 7.6 Salir del estado de vencida

El administrador del cliente, con segundo factor, abre el acta, la revisa y la acepta. El sistema registra quién, cuándo, la versión del texto y su huella SHA-256, el estado pasa a `confirmada` y **todos los bloqueos se levantan al instante**. La aceptación se registra por empresa, igual que la de los Términos de Servicio.

### 7.7 Prórroga

La plataforma puede prorrogar una gracia en curso o vencida. Reglas propuestas (NV):

1. Motivo obligatorio, de 10 a 500 caracteres, que ve el administrador del cliente.
2. Duración añadida de 24 horas a 30 días.
3. Rastro inmutable: quién, cuándo, motivo, fecha de vencimiento anterior y nueva.
4. Segunda aprobación si la prórroga lleva el total acumulado por encima de 60 días desde el inicio, para que una gracia no se convierta en eterna sin que lo sepa nadie.
5. Reinicia los avisos de 24, 6 y 1 hora.
6. Prorrogar una gracia vencida la devuelve a `en_gracia` y levanta los bloqueos.

### 7.8 Qué se registra

Cada hecho del ciclo de vida entra en el libro inmutable de la empresa: inicio de gracia (quién la abrió), cada aviso enviado, el vencimiento, cada prórroga (con motivo), cada acción bloqueada y la aceptación del acta. Es lo que permite a OpskrOn y al cliente demostrar después qué se avisó y cuándo.

### 7.9 Cómo debe implementarse (para el equipo)

Principio del repositorio: la defensa va en la base de datos y no solo en la aplicación (APRENDIZAJES, sección 3).

1. Una tabla de estado de la gracia por empresa, con RLS y su prueba de aislamiento entre dos empresas, que guarde estado, inicio, vencimiento, duración y prórrogas.
2. La **comprobación de bloqueo se hace en cada función `api` que da de alta o cambia configuración**, comparando `now()` con el vencimiento en el momento de la llamada. No depende de que un trabajo programado haya corrido a tiempo. Un trabajo programado solo envía los avisos y refleja el estado a la pantalla.
3. Las funciones de fichaje, de revocación y de exportación **no** consultan la gracia.
4. La hora del vencimiento se calcula con la zona de la sede, no con la fecha UTC (D-101).
5. Pruebas de aceptación mínimas: tras vencer, fichar sigue funcionando; altas y cambios se rechazan con `gracia_vencida`; revocar sigue funcionando; prórroga sin motivo se rechaza; los avisos salen a 24, 6 y 1 hora; aislamiento entre empresas; reloj con las horas límite (23:00 a 24:00 UTC); mutantes que quiten la comprobación de cada función y las detecten.
6. Texto de pantalla en lenguaje llano, sin culpar al cliente, con el nombre de quien puede resolverlo.

### 7.10 Qué no es la gracia

No es un periodo de prueba comercial ni una moratoria de pago. No cambia el precio, el plan ni la facturación. El `past_due` de Stripe, que mantiene módulos mientras se reintenta un cobro, es otro mecanismo y se rige por el cobro (D-COBRO-1). Las dos cosas pueden coincidir y no se influyen.

## Capítulo 8. Soporte durante la gracia

### 8.1 Quién atiende y cómo

El soporte se presta a los administradores designados por el cliente, no a los trabajadores, que se atienden por su supervisor y administrador (L1, sección 5). Durante la gracia, además, hay **una persona de IS asignada por nombre** y un canal directo para el administrador.

| Nivel | Quién | Qué cubre |
|---|---|---|
| N0 | El propio cliente | Guías, estado del servicio, diagnóstico del aparato en pantalla |
| N1 | OpskrOn | Altas, revocaciones, dudas de configuración, incidencias típicas |
| N2 | OpskrOn | Sincronización, placas, firma y verificación, exportaciones |
| N3 | Ingeniería | Defectos del producto, brechas, libro |
| Instalación y reposición | OpskrOn o instalador con contrato | Visitas, sustitución de placas y retirada |

### 8.2 Severidades y tiempos (objetivos, NV, no garantías)

| Severidad | Ejemplo | Primera respuesta | Horario |
|---|---|---|---|
| S1 | Sin sincronización de todo el cliente, sospecha de brecha, orden de revocación o kill switch | 2 horas; revocación en menos de 60 segundos con red | 06:00 a 22:00 los días laborables y guardia solo para revocación y brechas |
| S2 | Una sede sin poder fichar | 4 horas laborables | Horario laboral |
| S3 | Un aparato falla, alerta falsa, duda de configuración | 1 día laborable | Horario laboral |
| S4 | Mejora o formación | 3 días laborables | Horario laboral |

El horario ampliado responde a que los turnos de limpieza empiezan antes de las 6 y terminan de noche. Ningún compromiso de disponibilidad puede superar lo que sostienen los proveedores de infraestructura. Mientras Supabase no ofrezca SLA en el nivel contratado, se habla de objetivos y no de garantías (L1, sección 5).

### 8.3 Protocolo de los primeros tres días

1. **D0, por la mañana.** IS presente en la sede en el primer turno. Comprueba que cada persona ficha y que el administrador ve los fichajes.
2. **D0, por la tarde.** Parte del día: fichajes, entradas sin salida, lecturas retenidas, placas sin lecturas.
3. **D+1 y D+2.** Revisión diaria por IS y supervisor. Cualquier fallo de placa se corrige en el día.
4. **Antes de cada aviso de vencimiento** (24, 6 y 1 hora), IS llama al administrador y le pregunta si hay algo que impida confirmar. Si hay reservas, se anotan en el acta y se corrigen. Si hay un defecto del producto sin resolver, se solicita la prórroga con motivo antes de que venza.
5. **Al cerrar la gracia**, parte final: qué se aceptó, qué reservas, qué queda abierto.

### 8.4 Incidencias típicas y resolución

| Incidencia | Causa probable | Resolución |
|---|---|---|
| El móvil no lee la placa | NFC apagado, funda gruesa, Chrome desactualizado, placa sobre metal sin separador | Revisar NFC, quitar la funda, usar el método alternativo. Si es la placa, sustituirla |
| El iPhone no ficha | Pantalla bloqueada o cámara en uso; iPhone anterior al XS | Desbloquear, usar la PWA y el QR |
| «Ya registrado» al fichar | Doble toque o contador repetido | Es correcto. Comprobar en el registro |
| Evento pendiente durante horas | Sin red o fallo de sincronización | Esperar, abrir la app con red. Si persiste, N2 |
| Evento retenido | Contador repetido | El administrador revisa. No es una acusación |
| Dispositivo no registrado | Móvil nuevo o datos del navegador borrados | Nueva alta con código y aprobación. Se pierden los eventos no enviados con la clave antigua |
| Dispositivo revocado | Pérdida o baja | Alta de un dispositivo nuevo |
| Placa sin lecturas | Arrancada, tapada o rota | Revisión y sustitución con revocación |
| Reloj dudoso | Hora del móvil cambiada a mano | Hora automática |
| Cadena que no verifica | Restauración o manipulación | N3 e incidente de seguridad. No se corrige en silencio |

Fuente: L1, sección 6.

### 8.5 Qué no hace el soporte

No abre sesiones por su cuenta: las abre el administrador de la empresa con segundo factor, por un motivo escrito y para un máximo de 1 a 8 horas, con tope de 20 al día (D-100). No pide contraseñas ni códigos de verificación. No lee datos personales más allá de los cinco campos del resumen de soporte.

## Capítulo 9. Acta de aceptación de instalación (modelo para revisión del abogado)

**Estado.** Modelo de trabajo sin revisión jurídica. Cada cláusula lleva un aviso `[REVISAR]` con la duda para el abogado. Los datos entre corchetes se rellenan en cada instalación. No es un documento definitivo ni asesoramiento, y la sociedad que lo firma todavía no existe (`ESTADO_REAL`, legal).

---

**ACTA DE ACEPTACIÓN DE INSTALACIÓN**

**Número de acta:** [ACTA-AAAA-NNN]. **Fecha:** [DD/MM/AAAA]. **Lugar:** [sede y dirección].

**1. Partes**

* **Proveedor:** [razón social, NIF y domicilio de OpskrOn], en adelante «OpskrOn».
* **Cliente:** [razón social, NIF y domicilio], en adelante «el Cliente», representado por [nombre y cargo del administrador designado].
* **Instalador** (si es un tercero): [razón social], que actúa por cuenta de OpskrOn.

`[REVISAR: quién firma por OpskrOn mientras no exista la sociedad; si el instalador firma como parte o como representante.]`

**2. Contrato de referencia**

Esta acta se refiere al contrato [número y fecha], a sus condiciones generales versión [versión] y al contrato de encargo de tratamiento de datos de fecha [fecha].

**3. Objeto**

La instalación y puesta en marcha en la sede [nombre] de los elementos relacionados en el apartado 4, y la verificación de su funcionamiento con las pruebas del apartado 5.

**4. Inventario instalado**

| N.º | Elemento | Código de sede o zona | Últimas 4 cifras del UID o número de serie | Régimen (venta, alquiler, préstamo de prueba) | Nº de precinto |
|---|---|---|---|---|---|
| 1 | [placa] | [ENTRADA] | [xxxx] | [venta] | [nnn] |
| 2 | [tarjeta] | [persona o lote] | [xxxx] | [venta] | n/a |
| 3 | [tableta] | [recepción] | [serie] | [alquiler] | [nnn] |

Se adjuntan el plano y las fotografías de cada punto.

**5. Pruebas de aceptación**

Se realizaron las pruebas de la hoja de registro número [n], con el resultado siguiente: [aprobada / aprobada con reservas / no aprobada]. Reservas: [texto]. La hoja firmada se adjunta como anexo.

`[REVISAR: valor de esta hoja como prueba; si debe incluirse un plazo para subsanar los defectos que figuren como reserva.]`

**6. Entrega y formación**

El Cliente recibe: el plano final, la lista de elementos instalados sin claves ni UID completo, las fotografías, las placas de repuesto en estado de reserva, las instrucciones de una página para el personal, el procedimiento de incidencias y la información de contacto del soporte. Se ha impartido la formación de [operarios, supervisor, administrador], con registro de asistencia anexo.

**7. Claves y propiedad**

7.1. OpskrOn genera, guarda y custodia las claves criptográficas de las placas y tarjetas. El Cliente no tiene acceso a ellas y no las necesita para usar el servicio.

7.2. Las placas, tarjetas y soportes **vendidos** son propiedad del Cliente. Las claves se revocan al terminar la relación, salvo decisión escrita en otro sentido, y las placas dejan entonces de poder fichar.

7.3. Los equipos **alquilados** o en **préstamo de prueba** son propiedad de OpskrOn, que los custodia. El Cliente los conserva con diligencia, no los manipula ni los cede y los devuelve al terminar. En caso de pérdida, robo o no devolución se aplica el valor de rescate pactado en el contrato.

`[REVISAR: el contrato de custodia, el valor de rescate, la inertización de las placas vendidas al terminar el servicio y la información que debe darse al Cliente sobre ello; D-007, D-106, preguntas M5, M6, N94 y N100 de PREGUNTAS_NUEVAS.]`

**8. Garantía y soporte**

8.1. Los equipos de otros fabricantes tienen la garantía, las actualizaciones y el soporte que declare su fabricante o proveedor. OpskrOn traslada al Cliente su documentación.

8.2. Las placas y tarjetas programadas por OpskrOn tienen la garantía de [24] meses desde la entrega, con reposición o abono de la pieza defectuosa, y no cubren vandalismo ni mal uso.

8.3. El soporte se presta según el anexo de niveles y tiempos del contrato.

`[REVISAR: coherencia entre la garantía de OpskrOn y la del fabricante, plazo de aviso de 30 días frente a los seis meses supletorios del artículo 1490 del Código Civil, límites de responsabilidad, exclusión de dolo imposible por el artículo 1102, y si el Cliente puede ser consumidor; ver NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md.]`

**9. Periodo de gracia de arranque**

9.1. Desde el [fecha y hora] y durante [72] horas, hasta el [fecha y hora] (hora de [Europe/Madrid]), todo lo contratado funciona mientras el Cliente revisa la instalación. La consola muestra la cuenta atrás y se avisará a los administradores 24 horas, 6 horas y 1 hora antes del vencimiento.

9.2. El Cliente puede aceptar esta acta antes del vencimiento.

9.3. Si el plazo vence sin aceptación, **el fichaje y la evidencia seguirán registrándose** y no se borrará ningún dato. Quedarán bloqueados hasta que el administrador acepte esta acta las altas nuevas de personas y de dispositivos y los cambios de configuración. Se mantendrán siempre la revocación de equipos, la baja de personas, la exportación de datos y el soporte con consentimiento.

9.4. OpskrOn puede prorrogar el plazo con un motivo escrito y con rastro.

`[REVISAR: validez de aceptar mediante clic con segundo factor y de conservar prueba con huella SHA-256; consecuencia de la inacción del Cliente; si el bloqueo de altas puede dejar al Cliente sin poder registrar la jornada de una persona nueva, art. 34.9 ET; que el bloqueo no se interprete como suspensión del servicio; propuesta de OpskrOn de permitir hasta 5 altas durante la gracia vencida.]`

**10. Responsabilidad laboral y de datos**

OpskrOn es una herramienta de trazabilidad. El Cliente es responsable de sus obligaciones laborales, incluida la de llevar el registro de jornada, y de las contrataciones y suplencias que registre en el sistema. El Cliente es responsable del tratamiento de datos personales y OpskrOn actúa como encargada según el contrato de encargo. El Cliente declara haber informado a las personas trabajadoras y, en su caso, a su representación legal.

`[REVISAR: ver PREGUNTAS_PARA_ABOGADOS y la plantilla 03 del paquete RGPD.]`

**11. Reservas del Cliente**

| N.º | Descripción | Plazo de corrección acordado |
|---|---|---|
| 1 | [texto o «sin reservas»] | [fecha] |

**12. Aceptación**

Con su firma, el Cliente acepta la instalación descrita, con las reservas del apartado 11, y OpskrOn acepta las reservas y se compromete a corregirlas en el plazo indicado. La aceptación por vía electrónica en la consola, con segundo factor del administrador, tiene el mismo efecto que la firma de esta acta.

| Por OpskrOn | Por el Cliente | Instalador |
|---|---|---|
| Nombre: | Nombre: | Nombre: |
| Cargo: | Cargo: | |
| Firma: | Firma: | Firma: |
| Fecha: | Fecha: | Fecha: |

**Anexos:** plano, fotografías, hoja de registro de pruebas, lista de elementos instalados, asistentes a la formación, anexo de soporte.

---

**Preguntas del modelo de acta para el abogado, resumidas:**

1. ¿Es válida y suficiente la aceptación electrónica por clic con segundo factor, y qué se debe conservar como prueba?
2. ¿Es válida la consecuencia automática de la inacción (bloqueo de altas y cambios sin borrar datos) y qué aviso previo hace falta?
3. ¿El bloqueo de altas puede dejar al Cliente en incumplimiento de su deber de registro de jornada, y qué salvaguarda mínima exige?
4. ¿El reparto de propiedad entre venta, alquiler y préstamo, con claves custodiadas por OpskrOn, es compatible con lo que el Cliente cree comprar?
5. ¿Qué cláusulas de garantía y de limitación de responsabilidad son incorporables y no abusivas en un contrato entre profesionales con condiciones generales (Ley 7/1998, arts. 5 y 7)?
6. ¿Quién firma por OpskrOn antes de que exista la sociedad?

## Capítulo 10. Lista de comprobación de lanzamiento (imprimible)

```
LISTA DE COMPROBACION DE LANZAMIENTO              Sede: ______________  Fecha: ________

ANTES DE LA INSTALACION
[ ] Terminos de Servicio aceptados y registrados por empresa
[ ] Contrato de encargo de tratamiento firmado y subencargados listados
[ ] Texto informativo publicado; representacion de los trabajadores informada
[ ] Administradores designados por escrito, con segundo factor activo
[ ] Registro de jornada actual en paralelo durante el arranque
[ ] Datos de partida cargados: sedes, zonas, personas
[ ] Alternativa al movil personal definida por sede
[ ] Modulo "Placas NFC" activo; politica de metodos publicada; PIN de tableta fijados
[ ] Autorizacion escrita del propietario del local para taladrar o pegar
[ ] Pedido recibido, contado y comprobado (chip responde, claves de fabrica)

INSTALACION FISICA
[ ] Placas colocadas a 0,80-1,20 m, dentro del local, no visibles desde la calle
[ ] Superficie limpia; antimetal en metal; sellado y precinto numerado anotado
[ ] Adhesivo curado (hasta 24 h) antes de la prueba final
[ ] Tableta fijada, con cargador continuo y red estable
[ ] Placas de repuesto en reserva, guardadas por el responsable con precinto
[ ] Foto final de cada punto con precinto visible

SEGURIDAD
[ ] Todas las etiquetas registradas y en estado Activa en la consola
[ ] Ninguna etiqueta del lote de prueba instalada
[ ] Copia de la clave de envoltura guardada fuera del servicio, con dos personas
[ ] Quien puede revocar una tarjeta y un dispositivo lo sabe hacer
[ ] Procedimiento de perdida de tableta, de tarjeta y de placa entregado

PRUEBAS DE ACEPTACION (hoja de registro firmada)
[ ] P-01 placa Android   [ ] P-02 placa iPhone   [ ] P-03 tarjeta
[ ] P-04 sin red         [ ] P-05 geocerca       [ ] P-06 contador repetido
[ ] P-07 revocacion      [ ] P-08 ronda          [ ] P-09 QR de respaldo
[ ] P-10 cubierta y funda
[ ] Resultado global: aprobada / con reservas / no aprobada

FORMACION Y ENTREGA
[ ] Formacion de operarios, supervisor y administrador con registro de asistencia
[ ] Cartel junto a la placa y tarjeta de bolsillo entregados
[ ] Plano final, lista de elementos, fotos y instrucciones de una pagina entregados
[ ] Soporte de la gracia: nombre y telefono de la persona de IS asignada

GRACIA DE ARRANQUE
[ ] Inicio de la gracia marcado; duracion pactada: ____ h; vencimiento: __/__ __:__
[ ] La consola muestra la cuenta atras al administrador
[ ] Avisos a 24 h, 6 h y 1 h configurados y destinatarios correctos
[ ] Llamada del soporte antes de cada aviso hecha: [ ] 24 h  [ ] 6 h  [ ] 1 h
[ ] Acta de aceptacion revisada con el administrador
[ ] Acta aceptada con segundo factor el __/__ __:__  -> estado Confirmada
[ ] Parte de la primera semana entregado (D+7)

Responsable de lanzamiento (OpskrOn): ______________   Administrador del cliente: ______________
```

## Qué sigue sin respuesta del propietario

1. **Aprobar la especificación del periodo de gracia** del capítulo 7 y decidir las tres cuestiones abiertas: el cupo de altas durante la gracia vencida, la sustitución uno a uno y la lista de lo que cuenta como configuración.
2. **Decidir el límite de prórrogas** (propuesta: segunda aprobación por encima de 60 días acumulados).
3. **Pedir la construcción** del periodo de gracia y registrar la decisión con el siguiente número libre.
4. **Enviar el modelo de acta al abogado** con las seis preguntas del capítulo 9.
5. **Conectar el correo transaccional**, sin el cual los avisos de 24, 6 y 1 hora solo aparecen en la consola.

Lo que no se pudo comprobar: que el periodo de gracia está sin implementar (comprobado por búsqueda en el repositorio, no por prueba), la redacción exacta del art. 34.9 del Estatuto de los Trabajadores en este documento, y todo lo que dependa de un aparato real.
