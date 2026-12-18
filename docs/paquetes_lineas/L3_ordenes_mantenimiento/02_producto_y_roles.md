# L3, producto y roles

Versión 0.2, 24 de noviembre de 2026. Describe qué hace L3, para quién y con qué reglas. Las marcas V, R y NV siguen la leyenda de `00_resumen.md`. Todo lo propuesto aquí es **NV** hasta que un piloto lo valide.

## 1. Principios de producto

Seguro por defecto y mínimo privilegio: los límites los impone el servidor y no la pantalla. El cliente de la aplicación no es de confianza: anticipa las reglas, el servidor las reaplica a cada evento y `tenant_id` sale solo del claim firmado del JWT. Sin red es el caso normal. Se registra y se marca, salvo tres bloqueos: iniciar un trabajo sin la cualificación vigente, avanzar en un paso de seguridad sin su foto y reabrir una orden cerrada. En ellos una acción irreversible o peligrosa no admite corrección posterior. Nada se edita ni se borra: una corrección es un evento nuevo con autor y motivo. El producto documenta y no certifica.

## 2. Ciclo de vida de una orden

El diagrama `diagramas/ciclo_vida_orden.svg` muestra las transiciones. El estado actual es una proyección que calcula el servidor desde los eventos, no un campo editable.

| Estado | Significado y quién lo provoca | Puerta |
|---|---|---|
| SOLICITADA | Alguien pidió el trabajo y nadie lo validó: encargado del cliente, trabajador, alerta o dispatcher | Entra con sede y, si se conoce, activo |
| ABIERTA | Validada y sin responsable. El plan preventivo crea órdenes aquí | 1: validación del dispatcher o regla |
| ASIGNADA | Tiene responsable y ventana; se descarga al dispositivo | 2: sede asignada y cualificación vigente |
| EN EJECUCIÓN | El trabajador empezó con el activo identificado | 3: cualificación vigente y activo por QR o NFC |
| EN PAUSA | Detenida con motivo: material, acceso, permiso o cliente | Motivo obligatorio |
| EJECUTADA | Pasos obligatorios completos, pendiente de acta | 4: pasos y fotos de seguridad |
| CERRADA | Terminal. Acta firmada o cierre sin firma con motivo | 5: firma o motivo y revisión |
| CANCELADA y RECHAZADA | Terminales, con motivo. Lo ya ejecutado se conserva | Motivo obligatorio |

Hay cuatro tipos de orden: correctiva, preventiva, inspección y seguimiento. La de seguimiento es una orden nueva que cita la cerrada de la que nace y es la única vía para añadir trabajo a algo cerrado. Cada orden tiene prioridad y, según la regla del tenant o del centro, objetivos de respuesta y resolución que solo generan avisos de retraso, nunca penalizaciones ni cálculos económicos.

**Asignación.** Asignan el dispatcher y el supervisor; el trabajador se asigna solo si el tenant lo permite. Se rechaza si falta la sede o alguna cualificación exigida. El cuadrante de L4 se muestra como contexto y no bloquea, porque un cuadrante desactualizado no debe impedir atender una urgencia. En una orden con varias personas cada una ejecuta con su dispositivo y su cualificación, y un acompañante sin ella no ejecuta los pasos que la exijan.

## 3. Flujos por rol

**Operario.** Con red, la aplicación descarga sus órdenes, las plantillas, los manuales y fichas referidos y sus cualificaciones vigentes. En el centro abre la orden, identifica el activo (placa NFC o QR) y la aplicación comprueba cualificación y sede. Sigue las tarjetas, hace fotos, mide, dosifica y anota incidencias, y al terminar pide al encargado que lea el resumen y firme. Todo queda en la cola y sale al recuperar la red. Si no puede usar su móvil personal, usa el de empresa, el de un supervisor o la PDA del centro (alternativa heredada de L1).

**Supervisor.** Revisa ejecuciones de baja confianza, resuelve conflictos, aprueba cierres sin firma y corrige con motivo. Puede recoger por Bluetooth o NFC local los eventos de su cuadrilla sin cobertura (modelo G). No edita eventos ni se salta una cualificación.

**Dispatcher o call center.** Valida o rechaza solicitudes, prioriza y asigna según habilidad, sede y carga, cubre ausencias y abre órdenes de seguimiento. Trabaja en línea; si pierde conexión, ve el último estado con su hora y no asigna.

**Administrador del tenant.** Gestiona sedes, activos, plantillas, reglas, roles, cualificaciones, manuales, dispositivos y pases de L5. Cada cambio de regla muestra una vista previa de impacto, tiene vigencia futura y no afecta a órdenes cerradas, y queda en la auditoría.

**SuperAdmin de plataforma.** Da de alta tenants, activa módulos por flag, publica plantillas estándar, revoca dispositivos y atiende soporte. No lee datos de negocio salvo con un acceso de soporte con motivo en el libro, y para fotos y actas además autoriza el administrador del tenant **[NV]**.

**Cliente final.** El encargado de centro solicita órdenes, ve el resultado y firma sin cuenta de operario. Prevención y calidad ven actas, incidencias y cualificaciones vigentes de su sede sin datos personales de empleados de otras empresas. El auditor temporal tiene acceso de solo lectura que caduca, acotado a periodo y sede, con el verificador.

## 4. Pantallas

Todas comparten seis estados: cargando, vacío, normal, **sin red** (banda fija con eventos y fotos pendientes y hora de la última descarga), error (con la acción posible) y **bloqueado** (con la razón en lenguaje llano). Texto grande, botones amplios y uso con guantes son requisitos generales (E04 del marco). Lo que sigue es lo específico de cada pantalla.

| Pantalla | Contenido | Estados propios y comportamiento sin red |
|---|---|---|
| Mis órdenes de hoy | Lista por ventana y prioridad, con sede, activo y estado; aviso de caché de cualificación próxima a caducar | Sin red: lo descargado. Bloqueada la orden cuya cualificación el trabajador ya no tiene |
| Detalle de orden | Descripción, activo, plantilla y versión, manuales, pasos | Sin red: igual. Versión de plantilla retirada: aviso al sincronizar |
| Identificar activo | Cámara para QR o lectura NFC y confirmación del activo esperado | Sin red: usa el catálogo descargado. Activo distinto: aviso y no inicia. iPhone: solo QR |
| Tarjeta de acción única | Un paso, una acción, botón grande, lectura en voz alta | Sin red: cada avance a la cola. Bloqueada sin foto confirmada en pasos de seguridad |
| Foto | Cámara en directo, marca con orden, hora y código corto, marcadores SVG, confirmación | Sin red: a la cola de fotos. Error: cámara denegada, con instrucciones |
| Dosificación y medición | Producto, volumen, dosis, rango permitido, valor y unidad | Sin red: calcula con la ficha descargada. Fuera de rango: aviso; sobre el máximo: bloqueo |
| Incidencia | Tipo, descripción corta, foto opcional | Sin red: en cola. Genera orden de seguimiento o solicitud |
| Cierre y acta | Resumen de la carga canónica, vista previa, firma, motivo si no firma | Sin red: resguardo provisional con marca de agua. Error: la firma no coincide con la huella, se repite |
| Manuales y fichas | Lista por activo, visor, indicador de huella verificada | Sin red: abre lo descargado. Huella distinta: documento bloqueado |
| Sincronización | Pendientes, conflictos, última descarga, caducidad de caché | Vacía, pendiente, con conflicto o con error |
| Bandeja y asignación (dispatcher) | Solicitudes, órdenes abiertas, candidatos con cualificación y carga | Último estado con hora si la central pierde red. Candidato sin cualificación: no seleccionable, con motivo |
| Revisión del supervisor | Baja confianza, conflictos, cierres sin firma, excepciones | Cada elemento muestra qué ocurrió y qué opciones hay |
| Administración | Plantillas y reglas con vista previa, cualificaciones, activos con importación masiva y baja, auditoría | Solo en línea. Registrar y verificar una cualificación son roles distintos |
| Portal del cliente y verificador | Actas, incidencias y estado en solo lectura; recálculo de huellas y cadena | Portal en línea; el verificador funciona sin conexión a OpskrOn |

## 5. Tarjeta de acción única

Cada paso es una tarjeta con un solo gesto. Los tipos son instrucción, medición, foto, dosificación, confirmación y seguridad. Se muestran en el orden de la plantilla y el dispositivo no permite saltar un paso obligatorio. Si un evento llegara al servidor fuera de orden, se acepta y se marca "fuera de secuencia".

**Paso de seguridad.** Pide una foto de comprobación (el cuadro con el bloqueo colocado, la señal de suelo mojado) y mantiene bloqueado el avance hasta que la foto está tomada y el operario confirma con una casilla lo que se exige. Usa la cámara en directo, no la galería. Sobre la foto se dibujan marcadores (círculo, flecha, texto corto) en una capa SVG aparte, de modo que la original conserva su huella. Si la cámara falla, el paso no se completa y se ofrece pausar la orden con motivo: no hay excepción que permita seguir sin foto. El bloqueo es ayuda al procedimiento y no garantía criptográfica, porque un dispositivo manipulado podría enviar un evento sin foto. Por eso el servidor comprueba al sincronizar que cada paso de seguridad tiene su foto con huella coincidente, y marca y retiene el cierre si falta.

**Voz.** Cada tarjeta tiene un botón que lee título, instrucción y valores con su unidad ("veinte mililitros por litro"). Usa la síntesis de voz del navegador solo con voces locales, para que ningún texto salga del dispositivo, y no lee datos personales. Sin voz española local, el botón se desactiva con aviso. No hay reconocimiento de voz ni clonación.

## 6. Calculadora de dosificación

La ficha de producto la carga el administrador del tenant desde la ficha técnica del fabricante y la valida; OpskrOn no suministra dosis. Una ficha contiene el producto, la unidad de dosis (por ejemplo, mililitros por litro de solución), la dosis nominal, el mínimo, el máximo permitido, el diluyente, las instrucciones de seguridad enlazadas a la ficha de datos de seguridad (documento con huella) y la versión.

El operario indica el volumen de solución que va a preparar y la aplicación calcula la cantidad de producto con aritmética decimal. Un ejemplo ilustrativo, sin valor técnico: con una dosis nominal de 20 ml por litro y 10 litros de solución, la cantidad es 200 ml. La pantalla muestra el resultado, el rango permitido y lo lee en voz alta si se pide. Una dosis por debajo del mínimo genera aviso. Una dosis por encima del máximo bloquea el paso y solo un supervisor con permiso puede autorizar una excepción, que queda como evento con su autor. El servidor recalcula con la misma versión de la ficha y marca cualquier diferencia. El evento guarda producto, versión de ficha, volumen, resultado y, si se escanea, el lote. El redondeo y las unidades se fijan por ficha. Elegir la dosis correcta para una superficie o un uso sigue siendo responsabilidad del cliente y su servicio de prevención.

## 7. Trabajos con cualificación obligatoria

Una plantilla, un tipo de activo o una zona pueden exigir una o varias cualificaciones. Un ejemplo: la normativa de riesgo eléctrico define al trabajador autorizado como el que el empresario autoriza para ciertos trabajos con riesgo eléctrico y al cualificado como el autorizado con formación acreditada o experiencia certificada de dos años o más, y exige que los trabajos en tensión los hagan trabajadores cualificados y, en alta tensión, que estén autorizados por escrito tras comprobar su capacidad y con un procedimiento definido por escrito **[V, Real Decreto 614/2001, anexos I y III]**. OpskrOn no decide quién cumple esa definición. El cliente registra la cualificación del trabajador con su documento (que recibe huella SHA-256), su fecha de caducidad y quién la verificó, y L3 comprueba que existe, está vigente y es de un tipo exigido.

**Dónde bloquea.** En la asignación, en el inicio de ejecución (en línea, por una función del servidor que rechaza la llamada) y en el dispositivo sin red, con la lista de cualificaciones vigentes del propio trabajador descargada. La lista descargada declara hasta cuándo es válida: por defecto 24 horas y, como máximo, el mínimo entre la caducidad más próxima y el tope de plataforma (propuesto 72 horas). Si la caché caduca sin red, el trabajador no puede iniciar nuevos trabajos que exijan cualificación hasta volver a descargarla. Si una cualificación se revoca mientras el trabajador está sin red, el inicio se acepta al sincronizar pero se marca "inválido", se retiene el cierre de la orden y se avisa al supervisor; el hecho queda registrado y el cliente decide.

**Quién registra.** Registrar una cualificación y verificarla son dos acciones de dos personas distintas en los tipos marcados como regulados **[NV]**. Un trabajador no puede registrar ni verificar las suyas. No hay ninguna opción para saltarse el bloqueo en una orden en curso: la salida es reasignar.

## 8. Conflictos de edición sin red

Los eventos de ejecución nunca entran en conflicto: son inserciones con identificador propio y se aceptan por orden de llegada. Los conflictos solo aparecen en datos que dos personas pueden cambiar.

| Caso | Regla |
|---|---|
| Dos dispositivos editan campos de la orden | Cada edición lleva su versión base. Si coincide, se aplica. Si no, el servidor no sobrescribe: combina campos que no se solapan y, si se solapan, crea una propuesta pendiente que resuelve el supervisor o el dispatcher |
| Reasignación mientras el anterior ejecuta sin red | Sus eventos se aceptan con marca "ejecutado tras reasignación"; el supervisor confirma o reasigna |
| Cierre doble desde dos dispositivos | El primero en orden de servidor cierra; el segundo va a cuarentena visible sin perder datos |
| Cancelación durante la ejecución sin red | Se aceptan los eventos, el estado es CANCELADA y se avisa; si hay que regularizar, orden de seguimiento |
| Plantilla o manual nuevo durante el offline | Se completa con la versión descargada y se marca "versión anterior"; si fue retirada por seguridad, se bloquea el cierre hasta revisión |
| Cualificación revocada durante el offline | Ver sección 7 |

Los eventos aceptados con marca no se borran ni editan: la resolución es un evento nuevo. El tiempo usa la calidad de L1 (anclada, no anclada, sospechosa) y la antigüedad máxima por tenant, superada la cual el evento va a cuarentena y no se acepta en silencio.

## 9. Firma del cliente y acta

El acta contiene: sede, zona y activo; orden, plantilla y versión; quién ejecutó (por identificador interno si el tenant lo decide); tiempos con su calidad; pasos, mediciones y dosificaciones con producto y versión de ficha; miniaturas de fotos con huella corta; incidencias; materiales como cantidad; nivel de garantía de los eventos clave; datos y trazos del firmante; texto de conformidad del tenant; y la huella de la carga canónica. Nunca contiene precios ni totales económicos.

**Flujo** (`diagramas/flujo_acta_firma.svg`). El dispositivo construye la carga canónica, calcula su huella D y muestra al cliente una vista previa generada desde esa carga. El cliente firma con el dedo y escribe nombre y cargo; el evento de firma lleva D, la huella de los trazos y la firma del dispositivo. Sin red se emite un resguardo provisional con marca de agua "provisional, sin validez hasta sincronizar". Con red, el servidor reconstruye la carga desde los eventos, comprueba D, genera el PDF, calcula su huella H y registra el evento de acta con D, H y el resumen de los eventos. Si D no coincide, no genera el acta y abre un conflicto. La orden pasa a CERRADA.

**Sin firma.** El supervisor puede cerrar con motivo (cliente ausente, rechazo, firma diferida). El acta lo dice de forma visible y los informes distinguen ambos cierres. **Rectificación:** una corrección con autor y motivo genera el acta v2, que cita la v1, y ningún PDF se sobrescribe. **Exportación:** enlace de vida corta o portal, y un paquete de evidencia con PDF, carga canónica, fotos, huellas, prueba de cadena y sello. La firma en pantalla es una firma electrónica simple; su efecto probatorio y las opciones reforzadas se tratan en `06_legal_y_datos.md`.

## 10. Reglas configurables en tres niveles

El estándar de plataforma, los ajustes del tenant y los de cada centro son datos versionados, no código. El centro hereda del tenant y este de la plataforma. Un nivel inferior puede endurecer una regla de seguridad y relajarla solo dentro de los límites de la tabla. Cada cambio queda en la auditoría con vista previa de impacto y vigencia futura, y ninguno afecta a órdenes cerradas.

| Regla | Estándar de plataforma | Quién ajusta y límite |
|---|---|---|
| Cierre | Nueve estados, cierre con firma o con motivo | El tenant puede exigir aprobación del supervisor. Nadie reabre una cerrada |
| Pasos de seguridad con foto | Bloqueo duro en plantillas de seguridad | El tenant elige qué pasos lo son. El centro no quita el bloqueo |
| Cualificaciones | Catálogo base, caché de 24 h | El tenant define tipos y requisitos; el centro añade locales. El tope de caché de plataforma (propuesto 72 h) no se supera |
| Dosificación | Rango por ficha, máximo duro | El tenant carga y versiona fichas. El centro restringe, no amplía |
| Fotos | Cámara en directo, sin galería, retención por categoría | El tenant fija mínimo por plantilla y retención dentro del marco legal. El centro puede prohibir fotos en zonas sensibles |
| Firma | Simple; cierre sin firma con motivo | El tenant elige obligatoriedad, texto y método reforzado |
| Objetivos de respuesta y asignación | Solo avisos; autoasignación desactivada | Tenant y centro los fijan |
| Conflictos | Propuesta pendiente resuelta por el supervisor | El tenant fija quién y en qué plazo |
| Manuales | Huella obligatoria; aprobación doble en tipos críticos | El tenant define los críticos. La huella no se desactiva |
| Voz | Activada con voces locales | El tenant la desactiva. No hay voces remotas |
| Nivel mínimo de garantía por paso | Advertir y marcar | El tenant puede pasar a bloquear en plantillas concretas, sabiendo que un iPhone no alcanzará G4 |

**Plantillas estándar versionadas.** OpskrOn publica un punto de partida: PL-L3-01 correctivo con diagnóstico, PL-L3-02 preventivo con medición, PL-L3-03 trabajo eléctrico con cualificación y paso de seguridad, PL-L3-04 limpieza con producto y dosificación, PL-L3-05 inspección con lista de comprobación y PL-L3-06 cierre sin firma por cliente ausente. Son estructuras: el contenido técnico y los límites de las fichas los redacta y valida el cliente con su servicio de prevención. Una versión nueva no altera las órdenes ya asignadas, y una retirada por seguridad avisa al sincronizar y bloquea el cierre.

## 11. Modelos de captura que usa L3

* **A, QR fijo en el activo (G1):** identifica el activo e inicia la orden. Puede fotografiarse y reenviarse; en iPhone es la única opción.
* **C, placa NFC y móvil (G4 en Android):** ancla del activo o de la zona con mensaje firmado y contador. Metal, curvas y calor exigen separador y cubierta.
* **D, terminal fijo con tarjeta (G4):** quién entra en el taller o el centro; la identidad viene de L1.
* **E, ancla local (G5):** co firma del inicio en plantas con LAN sin internet, con coste de instalación por centro.
* **G, puente de cuadrilla (G3):** el supervisor recoge eventos de su cuadrilla sin cobertura.
* **H, PDA rugerizada (G4):** escáner, firma táctil y modo kiosco, con coste de gestión del equipo.
* **B y F:** B solo si el cliente tiene una pantalla en la sala técnica; F (contador de dispensador, armario de llaves) queda fuera de la primera versión.

El nivel de un evento es el de su ancla. Cada paso puede declarar un nivel mínimo y, por defecto, si no se alcanza, el evento se registra y se marca. La placa sobre un activo metálico, caliente o con vibración depende de la provisión y la instalación del paquete del modelo C (`docs/paquetes/modelo_c/`); `04_puesta_en_marcha_y_soporte.md` resume las diferencias.

## 12. Casos

**Simple, limpieza de 12 oficinas (X1 del marco).** Órdenes preventivas semanales por zona con PL-L3-04, dosificación con la ficha del producto y cierre sin firma con motivo "servicio recurrente", más un acta resumen mensual. Esencial, con QR en las zonas. El riesgo principal es comercial: el coste por sede.

**Simple, comunidad con conserje (X2).** Una avería llega como solicitud, el conserje la valida, un técnico la ejecuta con PL-L3-01 y el conserje firma. Sin cualificación especial.

**Complejo, parque solar con técnicos itinerantes (K11).** Horas sin red, subestación con trabajo eléctrico, permisos y contratistas de campaña. Reforzado a Crítico: placas IP68 con separador, cualificación con caché de 24 h, manuales descargados y puente de cuadrilla. El trabajo en solitario no se promete cubierto: L6 está aplazada.

**Complejo, parada de una planta (K9).** Decenas de contratistas con trabajos en caliente y espacios confinados. L5 emite pases y L3 comprueba cualificación y exige el paso de seguridad. Las reasignaciones frecuentes se resuelven con propuestas pendientes y el cliente recibe vista de auditor. Se registran permisos y presencia, no se certifica la seguridad de la tarea.

**Combinado, hospital con tres empresas (K1).** Un perfil por servicio y zona: en zonas limpias G4 y fotos prohibidas con personas; en oficinas G2 o G3. Los datos de pacientes quedan fuera y la vista del hospital no muestra datos personales de empleados de otras empresas. Exige decidir entre tenant con empresas hijas o tenants federados (decisión abierta 6).

**Combinado, hotel (K4) y centro comercial (K6).** En el hotel una camarera detecta una avería y crea una incidencia que se convierte en orden de mantenimiento; los tiempos por habitación son agregados, no ranking, y no se fotografían huéspedes. En el centro comercial cada empresa ve sus órdenes y la propiedad ve el agregado por zona sin mezclar datos personales.
