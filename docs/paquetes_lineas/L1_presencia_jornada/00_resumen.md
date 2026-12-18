# Línea L1, Presencia y jornada: resumen del paquete

Versión 0.2, borrador para revisión, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Nada de lo descrito está implementado. Este paquete documenta la línea con el detalle necesario para construirla, instalarla, venderla y darle soporte.

## 0. Cómo leer este paquete

Cada dato lleva una marca. **V** significa leído en la fuente oficial o primaria, con fecha. **R** significa fuente secundaria. **NV** significa sin verificar o propuesta propia, y es la marca de todos los umbrales, tiempos y precios de este paquete salvo que se diga otra cosa. Cuando una marca V procede de una auditoría anterior del repositorio y no de una lectura de hoy, se indica la fuente. El vocabulario es neutro: sede (lo que otros documentos llaman centro), zona, trabajador y evento.

| Archivo | Contenido |
|---|---|
| `00_resumen.md` | Este documento |
| `01_descubrimiento.md` | Qué existe, licencias leídas, decisión adoptar, adaptar o construir |
| `02_producto_y_roles.md` | Flujos por rol, pantallas, reglas configurables, modelos de captura, exportaciones y casos |
| `03_datos_y_seguridad.md` | Modelo de datos, RLS, ledger, firmas, dispositivos, amenazas, datos personales y retención |
| `04_puesta_en_marcha_y_soporte.md` | Alta del cliente, instalación, formación, soporte, ciclo de vida y salida |
| `05_plan_pruebas.md` | Pruebas L1-F, L1-O, L1-S, L1-U, L1-D y L1-R, criterios del piloto y hojas imprimibles |
| `06_legal_y_datos.md` | Marco legal aplicable, con fuente y marca, y puntos para un abogado |
| `07_imagenes_propuestas.md` | Imágenes que ilustrarían el paquete, con su indicación de generación |
| `diagramas/` | Flujo principal, mapa de roles y arquitectura de eventos, en SVG |

## 1. Qué es la línea L1

L1 convierte cada entrada y salida de un trabajador en un evento verificable. Un trabajador llega a una sede, acerca su móvil a una placa NFC (o escanea un QR, o toca una tarjeta en un terminal), y el sistema guarda un evento con la hora, la sede, el dispositivo que lo emitió y el **nivel de garantía** alcanzado, de G1 a G5. El evento entra en un libro donde solo se puede añadir, con una cadena de hashes calculada en el servidor. Sin red, el evento espera en una cola cifrada del dispositivo y se envía al volver la conexión, con su calidad de tiempo marcada.

L1 no produce "la jornada" como un hecho. Produce evidencia de presencia con un nivel y unos motivos visibles, más un registro de jornada que el cliente exporta a su propio sistema de nómina. La decisión laboral sigue siendo de personas. El producto no usa las expresiones "prueba absoluta", "elimina el fraude" ni "cumplimiento garantizado".

## 2. Quién la compra y quién la usa

| Papel | Quién es | Qué espera de L1 |
|---|---|---|
| Comprador | Dirección o gerencia de una empresa de servicios con varias sedes pequeñas (el primer caso es limpieza multicentro), o su gestoría | Un registro de jornada fiable sin ordenador fijo en cada sede y con trabajo sin red |
| Responsable del tratamiento | La empresa cliente | Información previa, base jurídica, consulta a la representación |
| Administrador del tenant | Responsable de operaciones o de personas del cliente | Configurar sedes, política y alta de trabajadores sin escribir código |
| Supervisor | Encargado de zona o de cuadrilla | Ver quién está dentro, resolver entradas sin salida y revisar eventos dudosos |
| Dispatcher | Central de servicios | Saber qué sedes están cubiertas ahora |
| Operario | Trabajador de sede | Fichar en pocos segundos y ver su propio registro |
| Beneficiarios indirectos | Cliente final del servicio, representación de los trabajadores, Inspección | Consultar o verificar el registro con acceso de solo lectura |

## 3. Qué resuelve

1. **Registro de jornada sin infraestructura en cada sede.** El ET exige un registro diario con la hora concreta de inicio y fin, conservado cuatro años y a disposición de trabajadores, representantes e Inspección (art. 34.9, texto consolidado leído en el BOE el 21 de noviembre de 2026, **V**). L1 aporta el soporte de ese registro. La obligación sigue siendo del cliente.
2. **Evidencia con grado.** Cada evento dice cuánto respalda su presencia, de G1 (QR fijo, con riesgo declarado) a G5 (ancla local, corroboración externa y sello), con los motivos.
3. **Funcionamiento sin red.** Un sótano o una nave sin cobertura no impide fichar. La hora se estima con un ancla firmada y se marca su calidad.
4. **Detección en lugar de bloqueo.** Un fichaje anómalo baja la confianza y abre una revisión humana. No se rechaza un fichaje honesto por llegar pronto o por un cuadrante desactualizado.
5. **Exportación limpia.** El cliente descarga el registro en formatos abiertos y un paquete verificable para la Inspección, y lo lleva a su sistema de nómina.

## 4. Qué incluye

* Fichaje de entrada y salida con pares emparejados, pausas configurables y regla de desplazamiento entre sedes.
* Métodos de presencia como módulos intercambiables detrás de una interfaz común: QR fijo (A), QR rotativo (B), placa NFC con móvil (C), terminal con tarjeta (D), puente de cuadrilla (G) y PDA (H). El ancla local (E) y las señales externas (F) entran en el grado Crítico, en una segunda fase.
* Motor de política en tres niveles (plataforma, tenant, sede) con plantillas estándar versionadas.
* Puntuación de confianza con motivos y cola de revisión.
* Correcciones por adición con autor y motivo, y flujo de solicitud del trabajador.
* Portal del trabajador, texto informativo versionado con aceptación y vistas de solo lectura para auditor temporal y representación.
* Exportación del registro y paquete para la Inspección con verificador de hashes.
* Gestión de dispositivos, revocación y Kill Switch con semántica definida por plataforma.
* Registro inmutable de las acciones administrativas.
* Alta de trabajador temporal con caducidad y autorizante registrado (la pieza mínima de las suplencias).

## 5. Qué no incluye

* **Nómina, finanzas y contabilidad.** L1 no calcula salarios, pluses, horas extra pagables ni cotizaciones, ni para el cliente ni como servicio a terceros. Entrega "horas registradas" como suma aritmética de eventos, con marcas, y el cliente las exporta a su sistema.
* Gestión de vacaciones, ausencias y bajas como módulo de personas.
* Cuadrantes y turnos (L4), rondas (L2), órdenes y tareas (L3), visitantes y pases de visitante (L5) y emergencias (L6, aplazada).
* Biometría de cualquier tipo, desactivada por defecto y fuera del alcance inicial.
* Seguimiento continuo de posición. La posición se toma solo en el instante del fichaje.
* Foto o vídeo en cada fichaje.
* Valor probatorio garantizado. Lo que valga ante un tribunal lo decide el tribunal.

## 6. Paquetes comerciales (todos NV)

Los paquetes salen del plan de negocio y son hipótesis a validar en pilotos. Los precios son del plan, sin IVA y sin respaldo de clientes. Este paquete no los analiza.

| Paquete | Grados | Hardware típico | Orientación de precio del plan (NV) |
|---|---|---|---|
| Esencial | G1 a G2 | QR fijo impreso o QR rotativo, móviles de los trabajadores, sin hardware de OpskrOn | 4 a 6 euros por sede y 1,50 a 2,50 por trabajador activo al mes |
| Reforzado | G3 a G4 | Placa NFC y móvil (C), o terminal con tarjeta (D) | Esencial más 5 a 9 euros por sede y 0,80 a 1,20 por trabajador |
| Crítico | G5 | Ancla local, corroboración externa, sello cualificado, terminales gestionados | Reforzado más 25 a 60 euros por sede, hardware aparte |

La plataforma base (39 a 79 euros por tenant al mes, NV) incluye la primera línea. Los paquetes mapean el eje de garantía sobre L1: un tenant puede combinar paquetes por zona, de modo que una oficina use Esencial y una zona de caja use Reforzado. Observación de producto: el modelo de captura B (QR rotativo) es G3, así que si se vende dentro de Esencial hay que reconocer que ese paquete cubre G1 a G3 con B como excepción. Es una de las decisiones abiertas.

## 7. Estado de los datos de partida

* El comportamiento del chip NTAG 424 DNA está reverificado contra la hoja técnica NT4H2421Gx y la nota AN12196 (informe G de auditoría, **V**). Tres correcciones afectan a L1: la etiqueta emite un MAC simétrico (CMAC) y no una firma digital, los saltos del contador son normales, y rechazar contadores repetidos o fuera de orden es un mínimo que exige NXP, de modo que cualquier excepción debe registrarse como tal.
* Web NFC funciona en Chrome para Android desde la versión 89 según la guía de Chrome, y que solo funcione allí queda como **R**, porque caniuse y MDN dan versiones distintas de Chrome y falta releerlos (auditoría B y D). En iPhone el nivel es inferior mientras el cliente sea web: es una limitación del cliente web y un contenedor nativo la resuelve, como declara COREDINATE con su aplicación nativa en iOS **[V]**.
* Los costes de material (2,4 a 3,2 euros de etiquetas por sede, **V** a 21 de noviembre de 2026 según el paquete del modelo C) son los verificados. El resto de costes de hardware es NV.

## 8. Decisiones abiertas de esta línea

| Nº | Decisión | Por qué importa | Propuesta |
|---|---|---|---|
| 1 | Grado mínimo por defecto para registro de jornada: G2, G3 o G4 | Define qué se vende como "estándar" y el hardware por sede | Plantilla Estándar con mínimo G2 y marca visible en el informe por debajo de G3, plantilla Reforzada con mínimo G3 |
| 2 | PWA pura o contenedor nativo | iPhone sin NFC fiable, sin atestación, Kill Switch que solo borra datos del sitio | PWA primero, contenedor en la fase 4, con un criterio numérico de paso (porcentaje de lecturas fallidas por plataforma) |
| 3 | Regla para contadores de etiqueta legítimos fuera de orden | NXP fija como mínimo rechazar valores vistos o fuera de orden. El plan de pruebas del modelo C proponía aceptarlos con marca | Rechazar los repetidos. Retener y revisar los no vistos y menores que el máximo, y registrar la excepción con sus controles compensatorios |
| 4 | Separar datos personales y hash para poder suprimir sin romper el ledger | El ET obliga a conservar cuatro años y el RGPD reconoce supresión con excepciones | Diseño de la sección 4 de `03_datos_y_seguridad.md`, a validar por abogado |
| 5 | Quién atiende al trabajador cuando su móvil no lee la placa | Con miles de trabajadores, atenderlos desde OpskrOn no es viable | Soporte solo a administradores designados por el cliente |
| 6 | Móvil personal frente a móvil de empresa, y alternativa | La jurisprudencia citada desaconseja imponer el móvil personal (R) | Alternativa obligatoria: móvil de empresa compartido, terminal con tarjeta o fichaje asistido por supervisor (este último, con reserva normativa pendiente de un laboralista, ver `02_producto_y_roles.md`, sección 5) |
| 7 | Dónde vive el trabajador temporal: L1 o L5 | Las suplencias tocan registro de jornada y pases | L1 incluye solo el alta con caducidad y autorizante. L5 añade pases de visitante y cuota |
| 8 | Dominio de las etiquetas y custodia de claves maestras | La URL grabada en cada placa fija el dominio durante toda su vida | Dominio dedicado y registro de varios años antes de grabar la primera etiqueta. Política de claves antes del primer lote |
| 9 | Tenants federados o un tenant con varias empresas | Afecta a RLS y a quién es responsable de cada dato | Un tenant por empresa responsable, con vista agregada de cliente final solo de evidencia, sin datos personales ajenos |
| 10 | Cuándo activar reconfirmaciones aleatorias y notificaciones | Ningún grado debe depender de que llegue una notificación | Opcionales desde G2, desactivadas en la plantilla Estándar |
| 11 | Sello externo: autoridad gratuita al empezar o cualificado de pago | Valor y disponibilidad del sello | Gratuita en piloto con segunda autoridad, cualificado como opción antes de ventas a clientes grandes |
| 12 | Revisión jurídica previa al primer cliente | Todo el marco de `06_legal_y_datos.md` es de lectura, no de asesoramiento | Presupuestar revisión de protección de datos, laboral y contratos antes del piloto |

## 9. Lo que este paquete no es

* No es asesoramiento jurídico. Cualquier texto contractual o informativo debe revisarlo un abogado en España.
* Los tiempos, umbrales, tiempos de soporte y criterios de aceptación son protocolos propuestos, escritos sin hardware ni clientes delante. Se validan en el piloto.
* Las imágenes propuestas serían ilustraciones creadas con IA, no un producto concreto.
* Los paquetes de los modelos A, B, D, E, F, G y H todavía no existen. Donde esta documentación remite a ellos, indica "pendiente".
