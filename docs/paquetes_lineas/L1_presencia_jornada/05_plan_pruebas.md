# L1 Presencia y jornada: plan de pruebas

Versión 0.2, 24 de noviembre de 2026. Todas las pruebas, umbrales y criterios son propuestas **NV**, escritas sin software ni hardware delante. Describen el diseño y se validan en el piloto. Las pruebas de banco del chip y de la placa están en el plan del modelo C (bloque C-B, `docs/paquetes/modelo_c/fuentes_editables/03_plan_pruebas.md`) y no se repiten aquí. Cuando una prueba de L1 depende de una de ellas, se cita.

## 1. Convenciones

* Identificador: `L1-<bloque>-<número>`. Bloques: **F** funcional, **O** offline y sincronización, **S** seguridad y ataques, **U** usabilidad y accesibilidad, **D** dispositivos, **R** rendimiento.
* Requisitos `RQ-L1-nn` (en `02_producto_y_roles.md`), amenazas `T-L1-nn` (en `03_datos_y_seguridad.md`), criterios de aceptación `CA-L1-nn`.
* Prioridad: P1 bloquea el piloto, P2 debe estar antes de la venta repetible.
* Resultado esperado en S: **Detecta** (el sistema detecta y marca), **Bloquea** (rechaza), **Parcial** (solo reduce) o **Abierta** (no se cubre, y se documenta).
* Entornos: banco con dos tenants sintéticos (A y B) y cinco roles, móviles reales (Android de gama baja, media y alta, e iPhone con y sin la PWA instalada), un terminal D y una PDA H si existen, placas del modelo C, un lector USB, y un simulador de dispositivos para inyectar fallos de red. **Nunca se usan datos reales de trabajadores.**
* Lo que no se puede probar sin hardware real: alcance de lectura, comportamiento de Web NFC en cada marca, batería de terminales y relé NFC en vivo.

## 2. Pruebas funcionales (L1-F)

| ID | Prueba | Resultado esperado | Req | P |
|---|---|---|---|---|
| L1-F-01 | Fichar entrada con la placa de entrada | Evento `entrada` registrado con sede, grado y hora. Confirmación en pantalla | 01, 20 | P1 |
| L1-F-02 | Fichar salida | Evento `salida`. Jornada emparejada | 01 | P1 |
| L1-F-03 | Emparejado de varios pares el mismo día | Cada entrada se empareja con la salida siguiente | 01 | P1 |
| L1-F-04 | Entrada sin salida al acabar el horario más tolerancia | Alerta al supervisor. Tras la tolerancia, cierre automático con estado "salida no confirmada" generado por el servidor | 09, 27 | P1 |
| L1-F-05 | Salida sin entrada previa | Evento aceptado con marca "sin entrada" y alerta | 09 | P1 |
| L1-F-06 | Doble toque en segundos | Un solo evento. El segundo aparece como "ya registrado" | 01, 05 | P1 |
| L1-F-07 | Cambio de sede en la jornada con regla de desplazamiento "no cuenta" y con "cuenta" | El par salida y entrada se refleja. El tiempo intermedio se trata como dice la política | 28 | P2 |
| L1-F-08 | Pausas por toque cuando la política las registra | Eventos de pausa emparejados. No se restan solas de las horas registradas salvo regla | 01 | P2 |
| L1-F-09 | Cierre automático marcado en informe y portal | Marca visible para trabajador y supervisor. Corregible con motivo | 27, 08 | P1 |
| L1-F-10 | El trabajador solicita una corrección | Solicitud pendiente con texto y evento referido | 08 | P1 |
| L1-F-11 | El supervisor aprueba la corrección | Se crea un evento corrector con autor y motivo. El original no cambia | 08 | P1 |
| L1-F-12 | Corrección más antigua que el umbral | Exige segunda aprobación del administrador | 08 | P2 |
| L1-F-13 | El supervisor intenta revisar un evento propio | Rechazado | 08, 25 | P1 |
| L1-F-14 | Cola de revisión con motivos | Cada evento muestra banda, motivos en lenguaje llano y versión de reglas | 07, 25 | P1 |
| L1-F-15 | Trabajador temporal con caducidad | Ficha hasta la caducidad. Después, el servidor rechaza. Constan autorizante y fecha | 11 | P1 |
| L1-F-16 | Alta masiva por CSV con errores | Las filas válidas entran. Un informe lista los errores. Ningún `tenant_id` del CSV se acepta | 11, 02 | P1 |
| L1-F-17 | Baja inmediata de un trabajador | Sus dispositivos quedan revocados y su alta de pase cerrada. Sus eventos previos se conservan | 11, 15 | P1 |
| L1-F-18 | Cambio de política con vigencia futura | No afecta a eventos anteriores. Se aplica desde `valid_from` | 10 | P1 |
| L1-F-19 | Vista previa de impacto | Muestra trabajadores y sedes afectados y eventos recientes que cambiarían de grado | 10 | P2 |
| L1-F-20 | Herencia en tres niveles | La sede sobrescribe el tenant en un parámetro delegable y no en uno no delegable | 10 | P1 |
| L1-F-21 | Suelo de plataforma | Un ajuste que baja un suelo (por ejemplo activar biometría) es rechazado | 10, 18 | P1 |
| L1-F-22 | Texto informativo antes de fichar | Sin aceptación vigente, el trabajador no ficha y ve el texto | 12 | P1 |
| L1-F-23 | Portal del trabajador | Ve solo su registro. Puede descargar su copia | 12 | P1 |
| L1-F-24 | Exportación CSV del periodo | Columnas definidas, versión de política y hash del archivo anotado en el libro | 13 | P1 |
| L1-F-25 | Paquete para la Inspección con verificador | El verificador valida cadena, lote y sello de forma independiente del servidor | 13, 24 | P1 |
| L1-F-26 | Acceso de auditor temporal | Solo lectura sobre su periodo. Caduca en la fecha. Queda registrado | 14, 16 | P1 |
| L1-F-27 | Grado mínimo por zona | Un evento de grado inferior se acepta con marca y alerta, no se bloquea | 07 | P1 |
| L1-F-28 | Estados de placa | En reserva no autentica. Revocada alerta. Instalada autentica | 19 | P1 |
| L1-F-29 | Sustitución de placa con contingencia | Durante el intervalo el trabajador usa el método alternativo. El UID antiguo nunca se reasigna | 23 | P1 |
| L1-F-30 | Fichaje asistido por supervisor (modelo G). Reserva normativa: una fuente secundaria única (Genbeta, **R**) dice que el borrador del real decreto de registro digital haría que solo el trabajador registre con su identificación digital, y un laboralista debe revisarlo antes de vender G como modelo estándar | Evento con método G y grado G3. Queda el supervisor como emisor | 01, 07 | P2 |
| L1-F-31 | Alta de dispositivo con código de un solo uso | Un segundo uso del código falla. Caduca a los 15 minutos | 29, 04 | P1 |
| L1-F-32 | Vista de cobertura del dispatcher | Presente frente a esperado. No permite editar eventos | 09 | P2 |
| L1-F-33 | Biometría | No existe ningún método de biometría activable en la plantilla estándar | 18 | P1 |
| L1-F-34 | Posición solo al fichar | No hay peticiones de posición fuera del evento (inspeccionar tráfico y permisos) | 18 | P1 |

## 3. Pruebas sin red y de sincronización (L1-O)

| ID | Prueba | Resultado esperado | Req | P |
|---|---|---|---|---|
| L1-O-01 | Fichar en modo avión | Confirmación local en un segundo. Evento en la cola cifrada. Sin error de red | 06, 20 | P1 |
| L1-O-02 | Reinicio del móvil y cierre del navegador con cola pendiente | Cero eventos perdidos | 06 | P1 |
| L1-O-03 | Corte de red durante la subida de un lote | Reintento idempotente. Ningún evento duplicado | 06 | P1 |
| L1-O-04 | Mismo `event_id` enviado dos veces | Una sola fila en el libro | 06 | P1 |
| L1-O-05 | Hora anclada: ancla con red, fichar sin red, sincronizar | `time_quality = anclada`. Hora estimada cercana a la real | 06 | P1 |
| L1-O-06 | Reinicio del móvil sin red después del ancla | `no anclada` | 06 | P1 |
| L1-O-07 | Reloj de pared retrocedido por el usuario | `sospechosa` y alerta | 06 | P1 |
| L1-O-08 | Evento más antiguo que la antigüedad máxima | Cuarentena, no aceptación silenciosa | 06 | P1 |
| L1-O-09 | Inspeccionar el almacenamiento local | Los eventos pendientes no se leen en claro | 06 | P1 |
| L1-O-10 | Cuota de almacenamiento cercana al límite | Aviso al trabajador a los 80 por ciento. Ningún evento se descarta | 06 | P2 |
| L1-O-11 | Política nueva publicada con el móvil sin red | Se aplica la versión descargada. Se actualiza al sincronizar | 06, 10 | P1 |
| L1-O-12 | Geocerca sin red | Se evalúa en local. Resultado coherente con el servidor | 06 | P1 |
| L1-O-13 | Dos móviles tocan la misma placa y el de contador mayor sincroniza antes | Los repetidos se rechazan. Los no vistos menores que el máximo se retienen y se revisan según la decisión nº 3 | 05, 06 | P1 |
| L1-O-14 | Dispositivo revocado estando sin red, con eventos antes y después | Antes: retenidos y a revisión. Después: rechazados | 17 | P1 |
| L1-O-15 | Portal sin red | Copia de 14 días con etiqueta de antigüedad. No hay acciones que exijan servidor | 12 | P2 |
| L1-O-16 | Solicitud de corrección sin red | Se encola y se envía al volver la red | 08 | P2 |
| L1-O-17 | Terminal D que se apaga con eventos pendientes | Se documenta la pérdida posible y se verifica la mitigación de envío frecuente | 06 | P1 |

## 4. Seguridad y ataques (L1-S)

Resultado esperado según el diseño, sin datos medidos. Una prueba "Detecta" que no detecta es un fallo de producto.

| ID | Ataque | Resultado esperado | Amenaza | P |
|---|---|---|---|---|
| L1-S-01 | Repetir un mensaje de placa aceptado con otro `event_id` | **Bloquea** por contador visto | T-07 | P1 |
| L1-S-02 | Repetirlo desde otro dispositivo registrado | **Bloquea**. La firma del segundo es válida, el contador no | T-07 | P1 |
| L1-S-03 | Contador menor nunca aceptado | **Detecta**: se retiene y se revisa, no se acepta en silencio | T-07 | P1 |
| L1-S-04 | Editar el contador de un mensaje válido | **Bloquea** por MAC | T-09 | P1 |
| L1-S-05 | Cambiar el UID o recortar el MAC | **Bloquea** | T-09 | P1 |
| L1-S-06 | Escribir el UID en otra etiqueta | **Bloquea**: no tiene las claves | T-09 | P1 |
| L1-S-07 | Etiqueta impostora con otro dominio junto a la placa | **Parcial**: el navegador no debe abrir la app ni autenticar. Aviso de formación | T-08, T-27 | P1 |
| L1-S-08 | Guardar un mensaje y presentarlo al día siguiente | **Detecta**: contador y antigüedad | T-02 | P1 |
| L1-S-09 | Reenviar el mensaje a un compañero que lo presenta desde otro sitio (con la app normal y con una herramienta propia) | **Parcial**: geocerca y calidad de tiempo bajan la confianza | T-02 | P1 |
| L1-S-10 | Fotografiar el QR fijo y presentarlo desde casa | **Abierta** en G1, **Detecta** con reglas | T-03 | P2 |
| L1-S-11 | Reenvío en vivo del QR rotativo | **Parcial** | T-04 | P2 |
| L1-S-12 | Ubicación simulada en un móvil de pruebas | **Abierta** en PWA, **Detecta** por patrón (precisión idéntica, salto imposible) | T-05 | P2 |
| L1-S-13 | Adelantar y atrasar el reloj | **Detecta** (`sospechosa`) | T-06 | P1 |
| L1-S-14 | El tenant A lee filas del tenant B en cada tabla | Cero filas | T-16 | P1 |
| L1-S-15 | Inserción con `tenant_id` ajeno o forjado en el cuerpo | Rechazo. El servidor usa el claim | T-16, T-17 | P1 |
| L1-S-16 | Actualización y borrado cruzados | Cero filas afectadas | T-16 | P1 |
| L1-S-17 | Claim ausente, caducado o de otro tenant | Acceso denegado | T-17 | P1 |
| L1-S-18 | Consulta de CI sobre el catálogo con las cinco roles | Falla si una tabla de negocio no tiene RLS y política | T-16 | P1 |
| L1-S-19 | UPDATE sobre `evento` con cada rol, incluido el de servicio | Rechazado por permisos y por disparador | T-15 | P1 |
| L1-S-20 | DELETE y TRUNCATE sobre `evento` | Rechazado | T-15 | P1 |
| L1-S-21 | Alterar una fila como propietario en un entorno de prueba y verificar la cadena | **Detecta** por verificación y por comparación con cabeceras externas | T-15 | P1 |
| L1-S-22 | Restaurar una copia y verificar la cadena | La verificación pasa o señala exactamente qué falta | T-15 | P1 |
| L1-S-23 | Petición de un dispositivo no registrado | **Bloquea** y se registra | T-11 | P1 |
| L1-S-24 | Petición de un dispositivo revocado con red | **Bloquea** en menos de 60 segundos desde la orden | T-11 | P1 |
| L1-S-25 | Eventos previos a una revocación que llegan después | Retenidos y a revisión | T-11 | P1 |
| L1-S-26 | Leer una placa en reserva | **Bloquea** y alerta | T-12 | P1 |
| L1-S-27 | Un supervisor concentra correcciones sobre las mismas personas | **Detecta** con alerta al administrador | T-13 | P2 |
| L1-S-28 | Altas y pases fuera de horario o repetidos | **Detecta**. Consta el autorizante | T-14 | P2 |
| L1-S-29 | Sesión de soporte sin motivo o sin consentimiento | Rechazada. Las abiertas quedan en el registro del cliente | T-15, T-19 | P1 |
| L1-S-30 | Descargar una exportación con enlace caducado y desde un sitio nuevo | Enlace caducado rechazado. La descarga se registra | T-20 | P2 |
| L1-S-31 | Revisar que ningún cliente pide posición continua ni muestra ranking de personas por defecto | No existe | T-19 | P1 |
| L1-S-32 | Lotes enormes, malformados o a ritmo excesivo | Rechazo y bloqueo del dispositivo | T-21 | P1 |
| L1-S-33 | Reglas hostiles con profundidad extrema | Evaluación abortada. Evento aceptado con marca | T-22 | P1 |
| L1-S-34 | Comprobar que ninguna acción automática (bloqueo, sanción) depende solo de la puntuación | Ninguna | T-23 | P1 |
| L1-S-35 | Cierres automáticos sistemáticos de una persona | **Detecta** | T-24 | P2 |
| L1-S-36 | Caída de la autoridad de sellado | El fichaje no se bloquea. El lote queda pendiente y se reintenta | T-25 | P2 |
| L1-S-37 | Dependencia con vulnerabilidad conocida introducida a propósito | La puerta de CI falla | T-26 | P1 |
| L1-S-38 | Copiar el perfil del navegador a otro móvil | **Parcial**: el servidor detecta firma desde dos lugares. En PWA no se puede impedir la copia | T-18 | P2 |
| L1-S-39 | Leer la placa miles de veces para agotar el contador (sin límite activado) | No hay denegación. Salto de contador sin eventos se marca | T-10 | P1 |
| L1-S-40 | Prestar el dispositivo o la tarjeta a un compañero | **Parcial**: mismas señales que L1-S-09 | T-01 | P1 |
| L1-S-41 | Arrancar y recolocar una placa en otro punto | **Detecta** por lecturas fuera de la zona y por UID | T-08 | P1 |

## 5. Usabilidad y accesibilidad (L1-U)

Planteamiento: sesiones con trabajadores reales de una sede piloto, con consentimiento, sin grabar caras y sin evaluar el rendimiento laboral. Participación voluntaria y alternativa a cualquier tarea que el participante rechace. Los resultados no se comparten con la dirección con nombre propio.

| ID | Prueba | Resultado esperado | Req | P |
|---|---|---|---|---|
| L1-U-01 | Primer fichaje sin instrucciones | Al menos 90 por ciento lo consigue en menos de 2 minutos (NV) | 21 | P1 |
| L1-U-02 | Entender el estado: registrado, pendiente de envío, rechazado | Al menos 90 por ciento describe bien el estado | 21 | P1 |
| L1-U-03 | Trabajador sin móvil usa la alternativa | Completa el fichaje con la alternativa | 21, 22 | P1 |
| L1-U-04 | El supervisor resuelve una alerta y una corrección | Menos de 2 minutos por alerta | 21 | P2 |
| L1-U-05 | El administrador completa el asistente de arranque con datos de prueba | Menos de 60 minutos con una sede y diez trabajadores (NV) | 21 | P2 |
| L1-U-06 | Accesibilidad: contraste, tamaño de texto, lector de pantalla, navegación con teclado en el panel | Sin fallos graves | 21 | P2 |
| L1-U-07 | Lenguaje llano y traducción al castellano y a una lengua cooficial | Comprensión sin ayuda | 21 | P2 |
| L1-U-08 | Comprensión del texto informativo | Al menos 80 por ciento explica qué datos se tratan y quién los ve | 12, 21 | P1 |
| L1-U-09 | Uso con guantes o con productos en las manos | El toque funciona. Los botones son grandes | 21 | P2 |
| L1-U-10 | Percepción de vigilancia: qué creen que ve la empresa | Sin sorpresas respecto del texto informativo | 18, 21 | P1 |

## 6. Dispositivos (L1-D)

Matriz propuesta. Cada fila se prueba con un móvil real, no con emulador.

| ID | Dispositivo | Qué se prueba | Grado esperado | P |
|---|---|---|---|---|
| L1-D-01 | Android de gama baja con Chrome estable | Alta, toque, cola, sincronización | G4 | P1 |
| L1-D-02 | Android de gama media y alta | Igual | G4 | P1 |
| L1-D-03 | Samsung Internet | Alta y toque. El soporte de Web NFC está sin resolver y su versión de Chrome figura como **R** hasta releer MDN y caniuse | Por medir | P2 |
| L1-D-04 | Chrome estable y la versión anterior | Regresión semanal de lectura | G4 | P2 |
| L1-D-05 | Android 9 con Chrome 138 (suelo del sistema) | Comportamiento y aviso de versión | Por medir | P2 |
| L1-D-06 | iPhone con la PWA instalada | Fichaje con QR y por tarjeta o supervisor. Nivel declarado | G3 como máximo | P1 |
| L1-D-07 | iPhone sin instalar | El toque abre el navegador con la URL. Comprobar que no se pierde ni se falsea el evento | Inferior | P1 |
| L1-D-08 | Terminal D con tarjeta | Registro, kiosco, cola, PIN, borrado | G4 | P2 |
| L1-D-09 | PDA H en Modo Kiosco | Firma táctil, guantes, batería | G4 | P2 |
| L1-D-10 | Tablet del QR rotativo B | Reloj fiable, pantalla, sin red | G3 | P2 |
| L1-D-11 | Móvil de empresa compartido por varios trabajadores | Cada uno ficha con su credencial. El dispositivo no queda ligado a una persona | G3 a G4 | P2 |

## 7. Rendimiento (L1-R)

| ID | Prueba | Resultado esperado | Req | P |
|---|---|---|---|---|
| L1-R-01 | Toque a confirmación con red, 50 toques | Mediana de 1 s o menos y percentil 95 de 2 s o menos | 20 | P1 |
| L1-R-02 | Igual sin red | Confirmación local dentro del mismo umbral | 20 | P1 |
| L1-R-03 | Subida de 500 eventos tras una semana sin red | Sin pérdidas, tiempo razonable, sin duplicados | 06 | P1 |
| L1-R-04 | Carga con 500 tenants sintéticos | Sin degradación de RLS ni fuga | 02 | P2 |
| L1-R-05 | Contención de la cadena de un tenant con muchos eventos simultáneos | Se mide el rendimiento. Se decide la cola por lotes si hace falta | 03 | P2 |
| L1-R-06 | Panel con 12 meses de eventos de una sede | Respuesta aceptable con paginación | 13 | P2 |
| L1-R-07 | Exportación de un año de un tenant grande | Termina y no bloquea el fichaje | 13 | P2 |
| L1-R-08 | Tamaño y arranque de la PWA | Menor de 5 MB (objetivo, no medido) y arranque aceptable en gama baja | 22 | P2 |
| L1-R-09 | Verificación de cadena de un tenant | Tiempo y coste compatibles con la verificación periódica | 24 | P2 |

## 8. Criterios de aceptación del piloto

El piloto del plan es de tres a cinco clientes durante 8 a 12 semanas, con éxito propuesto de dos de tres con más del 80 por ciento de adopción semanal y al menos uno dispuesto a pagar (NV). Los criterios técnicos son independientes de ese criterio comercial. Se proponen estos (todos NV):

| ID | Criterio | Umbral | Pruebas |
|---|---|---|---|
| CA-L1-01 | Toques leídos al primer intento en los móviles admitidos | 95 por ciento al primero y 99 en dos intentos | L1-D-01, 02, L1-U-01 |
| CA-L1-02 | Tiempo del toque a la confirmación | Mediana de 1 s, percentil 95 de 2 s, con y sin red | L1-R-01, 02 |
| CA-L1-03 | Pérdida de eventos en pruebas offline | Cero en 200 ciclos | L1-O-01 a 04 |
| CA-L1-04 | Duplicados en el libro | Cero | L1-O-03, 04 |
| CA-L1-05 | Ataques marcados "Bloquea" o "Detecta" | 100 por ciento como esperado | L1-S-01 a 09, 13 a 26, 29 a 41 con ese resultado |
| CA-L1-06 | Aislamiento entre tenants | Cero filas cruzadas en cada tabla con cinco roles | L1-S-14 a 18 |
| CA-L1-07 | Ledger inmutable y verificable | Cero modificaciones aceptadas. Verificación correcta tras restaurar | L1-S-19 a 22 |
| CA-L1-08 | Revocación con red | Rechazo en 60 segundos o menos | L1-S-24 |
| CA-L1-09 | Entradas sin salida resueltas por el supervisor | Más del 90 por ciento en 24 horas | L1-F-04, L1-U-04 |
| CA-L1-10 | Falsos positivos de la cola de revisión | A fijar con el piloto. Se mide, no se promete | L1-F-14 |
| CA-L1-11 | Exportación y verificación independiente | Paquete verificado con el verificador fuera de OpskrOn | L1-F-24, 25 |
| CA-L1-12 | Comprensión del estado por los trabajadores | 90 por ciento | L1-U-02 |
| CA-L1-13 | Instalación | 45 a 60 minutos por sede pequeña (la guía del modelo C) y la sede entra en producción el mismo día | Modelo C, aceptación |
| CA-L1-14 | Adopción semanal | Más de 80 por ciento de los trabajadores previstos ficha cada semana | Piloto |
| CA-L1-15 | Sin incidente de datos personales | Ninguno | Revisión de registros |
| CA-L1-16 | Disponibilidad de sincronización | Se mide y se informa. Sin compromiso hasta saber lo que sostienen los proveedores | L1-R |

Observación de coherencia: el plan de pruebas del modelo C fija 15 minutos de instalación por sede en su criterio CA-14, mientras su guía estima 45 a 60 minutos (auditoría F, A4). L1 adopta el valor de la guía y pide corregir CA-14.

## 9. Trazabilidad

### 9.1 Requisitos y pruebas

| Req | Pruebas |
|---|---|
| RQ-L1-01 | F-01, F-02, F-03, F-06, F-08, F-30 |
| RQ-L1-02 | F-16, S-14 a S-18, R-04 |
| RQ-L1-03 | S-19 a S-22, R-05 |
| RQ-L1-04 | F-31, S-23, S-24 |
| RQ-L1-05 | S-01 a S-06, S-39, O-13, F-06 |
| RQ-L1-06 | O-01 a O-14, R-03 |
| RQ-L1-07 | F-14, F-27 |
| RQ-L1-08 | F-09 a F-13, O-16 |
| RQ-L1-09 | F-04, F-05, F-32 |
| RQ-L1-10 | F-18 a F-21, O-11 |
| RQ-L1-11 | F-15 a F-17 |
| RQ-L1-12 | F-22, F-23, O-15, U-08 |
| RQ-L1-13 | F-24, F-25, R-06, R-07 |
| RQ-L1-14 | F-26 |
| RQ-L1-15 | F-17, S-29 y la sección de retención del modelo |
| RQ-L1-16 | F-26, S-29 |
| RQ-L1-17 | S-24, S-25, O-14 |
| RQ-L1-18 | F-21, F-33, F-34, S-31 |
| RQ-L1-19 | F-28, S-26 |
| RQ-L1-20 | R-01, R-02 |
| RQ-L1-21 | U-01 a U-10 |
| RQ-L1-22 | D-01 a D-11, R-08 |
| RQ-L1-23 | F-29 |
| RQ-L1-24 | F-25, S-36, R-09 |
| RQ-L1-25 | F-13, F-14, S-34 |
| RQ-L1-26 | S-33 |
| RQ-L1-27 | F-04, F-09, S-35 |
| RQ-L1-28 | F-07 |
| RQ-L1-29 | F-31 |
| RQ-L1-30 | S-31 y revisión de registros del piloto |

### 9.2 Amenazas y pruebas

| Amenaza | Pruebas | Amenaza | Pruebas |
|---|---|---|---|
| T-L1-01 | S-40, S-09 | T-L1-15 | S-19 a S-22, S-29 |
| T-L1-02 | S-08, S-09 | T-L1-16 | S-14 a S-16, S-18 |
| T-L1-03 | S-10 | T-L1-17 | S-15, S-17 |
| T-L1-04 | S-11 | T-L1-18 | S-38 |
| T-L1-05 | S-12 | T-L1-19 | S-29, S-31 |
| T-L1-06 | S-13, O-07 | T-L1-20 | S-30 |
| T-L1-07 | S-01 a S-03 | T-L1-21 | S-32 |
| T-L1-08 | S-07, S-41 | T-L1-22 | S-33 |
| T-L1-09 | S-04 a S-06 | T-L1-23 | S-34 |
| T-L1-10 | S-39 | T-L1-24 | S-35 |
| T-L1-11 | S-23 a S-25, O-14 | T-L1-25 | S-36 |
| T-L1-12 | S-26 | T-L1-26 | S-37 |
| T-L1-13 | S-27 | T-L1-27 | S-07 |
| T-L1-14 | S-28 | | |

Cobertura inversa: F-33 y F-34 no tienen amenaza propia, cubren el requisito de minimización. O-17 cubre una pérdida de datos documentada, no un ataque.

## 10. Hojas de resultados imprimibles

Imprimir en A4. Una hoja de cabecera por sesión. Anotar fecha, probador, versión de la aplicación y del navegador, dispositivo y tenant sintético. Marcar una casilla por resultado.

### 10.1 Cabecera de sesión

| Campo | Valor |
|---|---|
| Fecha y hora | |
| Probador | |
| Versión de la aplicación | |
| Dispositivo, sistema y navegador | |
| Tenant sintético | A / B |
| Rol usado | operario / supervisor / dispatcher / admin / superadmin |
| Notas | |

### 10.2 Hoja de incidencias

| Nº | Prueba | Descripción | Gravedad (alta, media, baja) | Evidencia (captura, ID) | Estado |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

### 10.3 Hoja de bloques F, O y R

| ID | Pasa | Falla | No aplica | Valor medido | Evidencia | Firma |
|---|---|---|---|---|---|---|
| L1-F-__ | ☐ | ☐ | ☐ | | | |
| L1-O-__ | ☐ | ☐ | ☐ | | | |
| L1-R-__ | ☐ | ☐ | ☐ | | | |
| L1-F-__ | ☐ | ☐ | ☐ | | | |

### 10.4 Hoja del bloque S (incluye el nivel de detección observado)

| ID | Resultado esperado | Observado: Bloquea ☐ | Detecta ☐ | Parcial ☐ | Abierta ☐ | Evidencia | Firma |
|---|---|---|---|---|---|---|---|
| L1-S-__ | | | | | | | |
| L1-S-__ | | | | | | | |

### 10.5 Hoja del bloque D (matriz de resultados)

| Dispositivo | Android / iOS y versión | Navegador y versión | Alta | Toque | Cola | Sincronización | Grado observado | Notas |
|---|---|---|---|---|---|---|---|---|
| | | | ☐ | ☐ | ☐ | ☐ | | |
| | | | ☐ | ☐ | ☐ | ☐ | | |

### 10.6 Hoja del bloque U

| ID | Participante (código) | Éxito ☐ | Tiempo | Intentos | Comentario del participante | Observaciones |
|---|---|---|---|---|---|---|
| L1-U-__ | | | | | | |

Condiciones: consentimiento informado, sin grabar caras, sin datos reales, participación voluntaria.

### 10.7 Hoja de aceptación del piloto

| Criterio | Umbral | Resultado | Cumple ☐ | Comentarios |
|---|---|---|---|---|
| CA-L1-01 a CA-L1-16 | Ver sección 8 | | | |

| Cierre | |
|---|---|
| Responsable de OpskrOn (nombre, fecha, firma) | |
| Responsable del cliente (nombre, fecha, firma) | |
| Decisión | Avanzar a venta repetible ☐ Repetir pruebas ☐ Cerrar piloto ☐ |
