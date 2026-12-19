# Dossier de preguntas para los abogados de OpskrOn

Versión 0.1, borrador para el propietario, 25 de noviembre de 2026. Este dossier prepara la contratación y el encargo de los especialistas jurídicos. **No es asesoramiento legal**: marca y resume lo que parece aplicable y formula preguntas, y ninguna respuesta de estas páginas sustituye el dictamen de un abogado. Marcas: [V] leído en texto oficial de boe.es o eur-lex.europa.eu el 25 de noviembre de 2026 al preparar este dossier, [R] fuente secundaria o dato que afirma otro documento del repositorio, [NV] sin verificar, y [por definir] decisión pendiente. Todo lo que este dossier propone es [NV] aunque la frase no lo repita. No contiene cifras de dinero.

## 1. Resumen de una página

**Cuántos hacen falta.** Seis especialistas en España y, más adelante, uno por cada país de América donde se venda: protección de datos, derecho laboral, mercantil y contratos de servicios tecnológicos, propiedad industrial y marca, seguridad privada, y producto y normativa de equipos. Una misma firma puede cubrir dos de ellos, pero cada dictamen debe firmarlo quien domina la materia.

**Por cuál empezar.** Por protección de datos. La pregunta más cara del proyecto es si el hash que queda en el libro inmutable es dato personal y si el borrado criptográfico cumple el derecho de supresión. Esa respuesta cambia el esquema de la base de datos que se construye en las subetapas 1.1 y 1.2, y el plan ya registra que un abogado puede exigir otro diseño de supresión con probabilidad media y efecto alto [R, `PLAN_FASE_1.md` sección 10]. Cada semana de retraso encarece el cambio.

**En qué orden.**

1. **Ola 1, ahora:** protección de datos, mercantil y propiedad industrial. El mercantil constituye la sociedad, sin la cual no se firma un contrato, no se registra la marca ni se publica el sitio (aprobación 10 y aviso legal con denominación, domicilio y NIF [V, Ley 34/2002, art. 10.1]). El de marca ya tiene brief propio y plazos largos, y desbloquea el nombre, el dominio y el sitio.
2. **Ola 2, antes de abrir la subetapa 1.6:** laboralista. Comparte con protección de datos la aprobación 11 y el texto informativo a trabajadores, de modo que conviene coordinarlos. Su consulta sobre el peso probatorio del informe es la hipótesis V7 del plan de verificación [R].
3. **Ola 3, antes del piloto:** producto y equipos, porque un préstamo de piloto cuenta como comercialización a efectos de residuos [V según `K_modelos_de_propiedad.md`].
4. **Ola 4:** seguridad privada, antes de vender rondas (L2) o seguridad y emergencias (L6), que no entran en la fase 1; y abogados locales, antes de abrir otros países.

**Qué se obtiene.** Sesenta y seis preguntas ordenadas por prioridad, 31 de P1, 29 de P2 y 6 de P3. Las tablas del 25 de noviembre contenían 64 filas (30 de P1, 28 de P2 y 6 de P3) y no hay forma de saber cuáles eran las dos que faltaban, porque los identificadores de cada serie son consecutivos y ningún otro documento las cita. El 19 de diciembre de 2026 se añadieron D19 (P1) y T12 (P2), elegidas por ser las dos lagunas más importantes que se detectaron al contrastar el dossier con lo construido, de modo que el resumen y las tablas coinciden. P1 bloquea una aprobación o una decisión de diseño de su fase, P2 es importante y puede esperar a su fase, y P3 es útil. De las catorce aprobaciones de la fase 1, cinco dependen en lo esencial de un dictamen, seis dependen en parte y tres no dependen (anexo B). Ninguna respuesta se da por buena hasta que consta en una ficha escrita, fechada y firmada por el especialista (sección 5 y anexo A).

## 2. Mapa de especialistas

Las aprobaciones se numeran como en la sección 11 de `docs/PLAN_FASE_1.md`. Las fases usan estas etiquetas: antes de datos reales (subetapa 1.6), antes del piloto (subetapa 1.8), antes de producción, antes de publicar el sitio web, antes de otros países y antes de L2 o L6.

| Especialista | Por qué se necesita | Qué desbloquea | Cuándo hace falta |
|---|---|---|---|
| **Protección de datos** (RGPD, LOPDGDD, Reglamento de IA en lo que toca a datos) | OpskrOn guarda posiciones, fichajes y datos de trabajadores. El diseño de supresión, el reparto cliente y encargada, el uso de datos del piloto y la decisión automatizada son preguntas que solo él responde | 11 (encargo, texto informativo, supresión, cláusula de datos), 13, 12 y 14 en lo que toca a proveedores y transferencias, recorte 1 de la aprobación 8 | Antes de datos reales, y cuanto antes para el esquema. Parte antes de publicar el sitio |
| **Laboralista** | El producto genera el registro de jornada, controla a personas y puede alimentar sanciones. Hay norma nueva (Real Decreto 723/2026) y un proyecto de real decreto de registro digital sin aprobar | 11 (parte laboral), 13, recortes 1 y 8 de la aprobación 8, hipótesis V7 | Antes de datos reales y antes del piloto. Modelo G antes de ofrecerlo |
| **Mercantil y contratos de servicios tecnológicos** | No existe sociedad, ni Términos de Servicio, ni contrato de piloto, ni política de custodia. Es quien convierte las decisiones del propietario en contratos válidos | 10, 13, 6 y 7 en parte, 12; aviso legal del sitio | Ahora para la sociedad. Contratos antes del piloto y de producción |
| **Propiedad industrial y marca** (brief propio: `docs/marca/BRIEF_AGENTE_PROPIEDAD_INDUSTRIAL.md`) | El nombre OpskrOn y los de las capas no están comprobados en ningún registro, y kantenops.com figura registrado desde el 15 de noviembre de 2026 por un titular por aclarar [V, RDAP según `PLAN_SITIO_WEB.md`] | 10 (dominio de las placas), 2 como cautela, decisiones A2 y A3 del sitio | Antes de publicar el sitio y antes de grabar un lote de producción |
| **Seguridad privada** (Ley 5/2014) | Los artículos 5.1.a, 5.1.g, 5.2, 7.1 y 41.1.e sitúan las rondas de vigilancia y la monitorización de señales de seguridad en actividad reservada [V]. Afecta a L2 y L6, no a L1 | Ninguna de las 14 en la fase 1. Condiciona el orden de líneas tras la fase 1 | Antes de vender L2 y antes de activar L6 |
| **Producto y normativa de equipos** (CE, RED, RoHS, RAEE, baterías, ciberresiliencia, productos defectuosos) | OpskrOn compra, presta, alquila o vende placas, lectores y terminales, y su software puede ser producto. Ser distribuidora o fabricante cambia sus obligaciones | 5 (hardware del piloto), 10, 12, 13 (acta de préstamo) | Antes del piloto y antes de grabar un lote de producción |
| **Abogado local por país** (Colombia, Chile y otros) | Cada país tiene su ley de datos, su registro de jornada y su régimen de seguridad privada. Nada de esto se leyó en fuente primaria [NV, `I_fuentes_de_seguridad_laboral_america.md`] | Ninguna de las 14 | Antes de otros países |

Cuatro profesionales que no son abogados completan el mapa y quedan fuera de este dossier: un técnico de prevención para L6 [R, `L6 06_legal_y_datos.md`], un corredor de seguros para las pólizas, la gestoría para la facturación certificada que el plan fecha el 1 de enero de 2027 [R, `PLAN_FASE_1.md` sección 10] y la persona técnica independiente de la aprobación 6.

## 3. Preguntas por especialista

**Cómo leer las tablas.** Cada fila lleva el identificador de la pregunta, la prioridad con su fase (P1 bloquea una aprobación o una decisión de diseño de esa fase, P2 es importante y P3 es útil), la pregunta con su contexto, el documento de origen, la decisión de OpskrOn que depende de la respuesta y la respuesta que se necesita. «Aprob.» remite a la sección 11 del plan de la fase 1.

**Siglas de origen.** PF1 `docs/PLAN_FASE_1.md`. K `docs/descubrimiento/K_modelos_de_propiedad.md`. IA `docs/NOTA_DISENO_CAPA_IA.md`. L1 a L6 `docs/paquetes_lineas/Lx_*/06_legal_y_datos.md`, con el número de la sección. LT `docs/paquetes_lineas/README.md`. WEB `docs/PLAN_SITIO_WEB.md`. PAN `docs/diseno_paneles/PANELES_POR_LINEA.md`. MARCA `docs/marca/BRIEF_AGENTE_PROPIEDAD_INDUSTRIAL.md`. COR `docs/CORRECCIONES_APLICADAS_2026-11-24.md`. AM `docs/descubrimiento/I_fuentes_de_seguridad_laboral_america.md`. HW `docs/estudios_sector/hardware_estudio_exhaustivo.md`. G `docs/descubrimiento/G_bancos_de_datos_abiertos.md`. PVE `docs/PLAN_VERIFICACION_Y_ESCALAMIENTO.md`. CL `CLAUDE.md`.

### 3.1 Protección de datos

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| D1 | **P1**, antes de datos reales y antes de congelar el esquema | ¿El hash seudonimizado que queda en el libro tras destruir la clave del trabajador es dato personal? El libro solo guarda `worker_ref`, no admite cambios, y el considerando 26 del RGPD valora la identificabilidad con todos los medios razonables [V]. Las directrices del CEPD sobre cadenas de bloques no se han leído [NV] | PF1 §7; K §5.7 p.1; L1 §5 p.3 | Esquema de `trabajador_pii` y `ledger`; aprob. 11 | Sí o no, con fundamento. Si es sí, qué más debe salir del libro y con qué base se conserva lo demás |
| D2 | **P1**, antes de datos reales | ¿Basta destruir la clave de los datos personales de un trabajador (borrado criptográfico) para cumplir una supresión, o hace falta eliminar las tablas? El art. 17.3.b RGPD exime si la conservación es obligación legal [V], el art. 34.9 ET impone cuatro años de registro [V] y el art. 32 LOPDGDD exige bloquear al suprimir y admite una copia segura con evidencia si el sistema no permite bloquear [V] | PF1 §7; K §5.2; L3 §1 | Diseño de supresión; riesgo «el abogado exige cambiar el diseño» | Una de tres: basta, basta con bloqueo previo, o no basta y se propone alternativa |
| D3 | **P1**, antes de datos reales | ¿Qué es OpskrOn en cada tratamiento: encargada, responsable (facturación, seguridad de la plataforma, medición de uso) o corresponsable de las reglas de integridad? El art. 28.10 RGPD hace responsable al encargado que decide fines y medios [V] | K §5.7 p.3; L1 §5 p.1 | Estructura del contrato de encargo y del registro de actividades; aprob. 11 | Tabla tratamiento, papel de OpskrOn y base |
| D4 | **P1**, antes de datos reales | ¿Puede OpskrOn medir como encargada métricas técnicas agregadas (uso, errores, sincronización, tasa de revisiones por zona y dispositivo) sin pasar a responsable, con qué cláusula, qué umbral de agregación y qué prueba de anonimización? | K §5.4 a §5.7; IA §8 | Anexo de métricas del contrato; registro técnico agregado del piloto | Sí o no, texto mínimo de la cláusula y umbral |
| D5 | **P1**, antes del piloto | ¿Cómo se redacta la cláusula que permite evaluar y mejorar con datos del piloto (resultados de revisión del supervisor, motivos, versión de reglas) y qué base la sostiene, si el consentimiento del trabajador es base frágil por el desequilibrio laboral [V según IA, AEPD]? ¿Es OpskrOn encargada o responsable de ese uso, y hay que informar a la representación? | IA §8, §10.2 p.3; PF1 §2.5 y Anexo A; K §5.4 | Aprob. 11 y 13; recogida de datos del piloto | Cláusula, papel de OpskrOn y aviso a la representación; o decisión de no recoger |
| D6 | **P1**, antes de datos reales | ¿El nivel de garantía con sus motivos y la cola de revisión del supervisor son una decisión automatizada o elaboración de perfiles del art. 22 RGPD [V]? La AEPD dice que la presencia formal de una persona no excluye el art. 22 y que la supervisión debe ser material [V según IA, nota de 7 de octubre de 2026] | IA §9; PF1 §2.3 recorte 1; L1 §5 p.4 | Aprob. 8 (recorte 1); diseño de la cola de revisión | Sí o no, y requisitos de la revisión humana (tiempo, autoridad, registro de discrepancias) |
| D7 | **P1**, antes de datos reales | ¿Qué contrato y qué mecanismo de transferencia exige cada proveedor que toque datos personales (base de datos, alojamiento de la PWA, correo, monitorización de errores, dispositivos reales de prueba, sellado de tiempo)? La región de la base propuesta es de la UE, pero otros proveedores pueden transferir fuera [NV] | L1 §5 p.2; PF1 aprob. 3, 12 y 14 | Aprob. 3, 12 y 14 | Lista de proveedores admisibles con su contrato y su mecanismo |
| D8 | **P1**, antes de datos reales | ¿Qué debe decir el texto informativo a trabajadores y representantes sobre la posición al fichar y la geocerca circular? ¿El resultado de la geocerca al tocar la placa es geolocalización del art. 90 LOPDGDD, que exige información previa, expresa, clara e inequívoca [V]? | L2 §2 y §4 p.4; L1 §2; PF1 §2.5 | Aprob. 11 (texto informativo); aviso en el móvil | Texto por capas y sí o no sobre el art. 90 |
| D9 | P2, antes del piloto | ¿Quién hace la evaluación de impacto del art. 35 RGPD de L1, el cliente o OpskrOn, y basta una plantilla de OpskrOn? ¿Debe OpskrOn evaluar sus propios tratamientos? | L1 §2; L2 §2; L4 §8 | Kit del cliente; aprob. 13 | Reparto y contenido mínimo de la plantilla |
| D10 | P2, antes del piloto | ¿Qué plazos son defendibles para posición, IP, dispositivo y navegador, distintos de los cuatro años del registro, y para el registro técnico agregado, hoy [por definir]? | L1 §2; PF1 §2.5; L5 §3 | Tabla de retención | Plazo por categoría o criterio para fijarlo |
| D11 | P2, antes de producción | ¿Qué plazo contractual de aviso de OpskrOn al cliente es compatible con las 72 horas del responsable [V, art. 33.1] y con el aviso «sin dilación indebida» del encargado [V, art. 33.2]? ¿Cómo se unifica con la notificación del art. 14 del Reglamento de Ciberresiliencia, aplicable desde el 11 de septiembre de 2026 [V]? | K §5.6 cl.17; L5 §9 p.12 | Anexo de seguridad; procedimiento de incidentes; aprob. 12 | Plazo en horas y un solo flujo de notificación |
| D12 | P2, antes del piloto | ¿Es lícito ordenar el borrado local de los datos de la app en el móvil personal del trabajador (kill switch), y qué debe decir la política de uso? El art. 87 LOPDGDD cubre dispositivos facilitados por el empleador [V], y el móvil personal queda en zona gris [R] | L1 §2; PF1 §8.1 | Diseño del kill switch; aprob. 13 | Sí o no, y límites (solo el contenedor de la app) |
| D13 | P2, antes de L3 y L5 | ¿Qué compromisos de producto y de contrato bastan para la política de no biometría (fotos, firma táctil, voz, lectores de terceros)? ¿En qué estado queda la guía de la AEPD de 2023, que la Audiencia Nacional habría anulado por razones formales [R, sentencia no leída]? | K §5.3; L3 §1; COR §2 | ToS; diseño de la firma en L3 | Texto de cláusula y si la firma por trazos es dato biométrico |
| D14 | P2, antes de datos de voz (E2) | ¿Qué consentimiento, retención y revocación exige grabar un corpus de voz a voluntarios ajenos a los clientes, y qué cubre el dictado en servidor propio de la UE con borrado del audio al transcribir? ¿Entra el pulsar y hablar en el art. 89 LOPDGDD? | IA §6.1 V1, §8 | Aprobación de E2; fuera de la fase 1 | Modelo de consentimiento y sí o no sobre el art. 89 |
| D15 | P2, antes de cualquier puntuación y de L4 | ¿Una regla de integridad escrita a mano es un sistema de IA y, si supervisa o evalúa trabajo, cae en el anexo III, punto 4.b del Reglamento de IA [V]? ¿Es OpskrOn proveedora? La fecha del alto riesgo del anexo III es el 2 de diciembre de 2027 [V, considerando del Reglamento 2026/1744, artículo no leído] | IA §9, §10.2 p.8 | Funciones A0, F2, F3 y L4 | Clasificación y papel por función |
| D16 | P2, antes de L5 | ¿Qué base, qué información (art. 14 RGPD si el dato lo da un anfitrión) y qué retención de 30 días, propuesta por OpskrOn, sirven para visitantes y sustitutos? | L5 §2 y §3 | Plantillas de L5 | Texto y plazo |
| D17 | P3, antes de publicar el sitio | ¿Basta «sin cookies, sin terceros y sin analítica» para no necesitar banner (art. 22.2 de la Ley 34/2002 [V])? ¿Qué base y plazo tiene el formulario de contacto? | WEB §5.2, §5.3, §5.5 | A5 del sitio | Sí o no, y texto de privacidad |
| D18 | P3, antes del piloto | ¿Es proporcionado que el dispatcher vea nombres solo para asignar o avisar, que auditor y representación los vean enmascarados y que la plataforma acceda en soporte con motivo y consentimiento? | PAN §3.2 y §8 p.5 | Diseño de paneles | Matriz sí o no por rol |
| D19 | **P1**, antes de datos reales | ¿Qué régimen tienen los datos de ausencias, vacaciones y bajas, los saldos, las variables de nómina y los documentos por persona (nóminas, finiquitos y hojas de horas en PDF) que el producto ya trata? El libro de ausencias es una cadena propia con categorías neutras (vacaciones, permiso retribuido, asuntos propios, ausencia justificada y baja), sin diagnóstico ni justificante, y con retención por defecto de cuatro años que el propio registro marca como [NV] [R, D-057]. Pero «baja» revela por sí sola una situación de salud, y cada PDF de nómina se guarda en la base, con su huella SHA-256 y acuse de lectura, sin borrado posible y solo con anulación [R, D-NOM-11]. ¿Son datos de categorías especiales del art. 9 RGPD o equivalen a ellos, qué excepción del art. 9.2 sostiene el tratamiento de la empresa cliente [NV], qué ve cada rol (el supervisor no ve nóminas), qué plazo de conservación corresponde a cada documento y cómo se concilia un PDF que no se borra con la supresión y el bloqueo (D1, D2)? ¿Es OpskrOn encargada también de la exportación de variables a la gestoría que elige el cliente? | `docs/REGISTRO_DE_DECISIONES.md`, D-041, D-057, D-REJ-6, D-NOM-1, D-NOM-8, D-NOM-11 | Esquema de `nomina.documento` y de la cadena de ausencias; tabla de retención; aprob. 11 | Sí o no sobre el art. 9, excepción aplicable, matriz de acceso por rol, plazo por tipo de documento y, si el PDF inmutable no es admisible, qué diseño lo sustituye |

### 3.2 Derecho laboral

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| T1 | **P1**, antes de datos reales | ¿Qué debe contener hoy el registro de jornada que alimenta L1? El art. 34.9 ET exige registro diario con horario de inicio y fin, y cuatro años de conservación [V]. El real decreto digital sigue sin aprobarse según fuentes hasta el 21 de octubre, con dictamen crítico del Consejo de Estado el 23 de marzo de 2026 [R]. El Real Decreto-ley 39/2026 modifica el Estatuto sin mencionar el registro de jornada [V, búsqueda en el texto] | L1 §1; COR #2 | Campos del evento y de la exportación; aprob. 8 y 11 | Lista de campos mínimos hoy, qué vigilar y cuándo revisar |
| T2 | **P1**, antes del piloto | ¿Puede un piloto con voluntarios correr en paralelo al registro vigente del cliente sin que el sistema de OpskrOn sea el registro legal? ¿Qué debe constar en el acuerdo con el cliente y con los trabajadores? | PF1 §2.3 recorte 8, §2.4 | Aprob. 8 (recorte 8) y 13 | Sí o no, y condiciones |
| T3 | **P1**, antes del piloto | ¿Puede el cliente pedir que el trabajador fiche con su móvil personal? ¿Quién paga datos y batería? El art. 14 de la Ley 31/1995 impide cargar al trabajador el coste de las medidas de seguridad y salud [V según L6], y para el fichaje no se ha leído norma. ¿Qué alternativa mínima debe ofrecer? | L1 §2 y §5 p.6; PF1 recorte 8 | Voluntariedad del piloto; kit informativo | Condiciones: voluntariedad, alternativa y reparto de gastos |
| T4 | **P1**, antes del piloto | ¿El art. 3.2.k del Real Decreto 723/2026 obliga a informar por escrito de las reglas de L1 (emparejado de jornada, alertas, niveles de garantía) como sistema automatizado que decide jornada [V, BOE-A-2026-19200, en vigor a los veinte días de su publicación del 15 de septiembre]? El Real Decreto-ley 39/2026 aplica el capítulo II con independencia de la duración de la relación [V], lo que importa a las suplencias | IA §9; L1 | Ficha de transparencia por función; aprob. 11 | Sí o no por función y modelo de ficha |
| T5 | **P1**, antes del piloto | ¿Qué información y consulta previas a la representación son exigibles (art. 64.5.f ET sobre sistemas de organización y control del trabajo [V], art. 64.4.d sobre algoritmos [V], art. 20.3 [V], arts. 87 a 91 LOPDGDD) y qué kit entrega OpskrOn al cliente? | L1 §1; L4 §8; IA §9 | Kit del cliente; aprob. 13 | Pasos, plazos y documento |
| T6 | **P1**, antes de datos reales | ¿Cambia el peso probatorio ante la Inspección o un juzgado que un fichaje lleve nivel de garantía y motivos? ¿Qué expresiones se prohíben («prueba absoluta», «cumplimiento garantizado»)? Es la hipótesis V7, que pide opinión escrita favorable o matizada [R] | PVE V7; L1 §5 p.8 | Texto del informe y lenguaje comercial | Opinión escrita y lista de frases permitidas y prohibidas |
| T7 | **P1**, antes de ofrecer el modelo G | ¿Es compatible el fichaje asistido por el supervisor (modelo G) con el art. 34.9 ET y con el borrador de real decreto? Una sola fuente secundaria dice que el borrador reservaría el registro a la propia persona con su identificación digital [R, fuente única] | COR #3; L1 §1; HW §9 p.8 | Si G sigue como modelo estándar de la oferta Esencial | Sí, no o con condiciones |
| T8 | P2, antes del piloto | ¿Es válida la corrección de horas solo por adición, con motivo, segunda aprobación y sin que nadie revise lo propio? ¿Qué consecuencias disciplinarias pueden o no apoyarse en un informe sin revisión humana? | PF1 §8.1 | Diseño de correcciones y política de revisión | Sí o no y límites de uso disciplinario |
| T9 | P2, antes de L5 y de los temporales de L1 | ¿Qué responsabilidad asume OpskrOn si un cliente emplea a un suplente antes del alta en la Seguridad Social, y bastan la atestación del administrador, el registro inmutable de quién autorizó, el límite de 24 horas y el informe de recurrencia? Contexto: art. 139.1 LGSS y art. 22 LISOS [V según L5] | L5 §5, §6, §9 p.2; CL §6 | ToS; política de uso aceptable | Suficiente o no, y cláusulas adicionales |
| T10 | P2, antes del piloto | Al instalar placas en centros del cliente, ¿es OpskrOn empresa concurrente (art. 24 de la Ley 31/1995 [V], RD 171/2004 arts. 4, 9 y 10 [V según L1])? ¿Qué debe hacer antes de entrar y necesita servicio de prevención? | L1 §3; HW §8.7 | Guía de instalación; acta de préstamo; aprob. 5 y 13 | Sí o no y lista mínima |
| T11 | P3, antes de L4 | Cuadrantes: conversión del descanso semanal, base del promedio nocturno, preaviso de cinco días, textos de descargo de los avisos y si un cambio publicado puede ser modificación sustancial. ¿Puede OpskrOn ofrecer plantillas por convenio o solo valores que el cliente declara con su fuente? | L4 §6 y §8; CL §11 | Plantillas estándar de L4 | Respuesta por punto |
| T12 | P2, antes de vender los módulos de firma y de nómina | ¿Qué valor tiene como prueba la firma electrónica simple de una hoja de horas por la persona trabajadora (con firma masiva de varias hojas, cada una con su sello), el acuse de lectura de una nómina o de un finiquito y el recordatorio automático hasta un número de veces? ¿Sirven para acreditar la conformidad con las horas, la entrega de la nómina o la recepción del finiquito ante la Inspección o un juzgado, o solo como constancia de lectura? Pistas para el especialista, todas [NV]: art. 29 del Estatuto sobre el recibo de salarios, art. 49.2 sobre el finiquito, art. 25 del eIDAS sobre la firma electrónica simple y art. 326 de la LEC. ¿Qué frases deben evitar los módulos `firma_hojas`, `cierre_nomina` y `documentos_empleado`? | `docs/REGISTRO_DE_DECISIONES.md`, D-NOM-1, D-NOM-8, D-NOM-11, D-NOM-17; M11 | Tipo de firma de los módulos; lenguaje comercial; si hace falta firma avanzada o cualificada | Por documento: constancia, prueba o prueba reforzada; tipo de firma exigible; frases permitidas y prohibidas |

### 3.3 Mercantil y contratos de servicios tecnológicos

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| M1 | **P1**, ahora | ¿Qué forma societaria, quién la constituye y cuándo? ¿Qué debe ser titular de marca, dominio, código, contratos y seguros? ¿Qué se hace con lo que el propietario registre antes a título personal? | K §8 p.4; WEB §6 | Aprob. 10; firmar cualquier contrato | Forma, calendario y cesión de lo previo |
| M2 | **P1**, antes de publicar el sitio | Mientras no haya sociedad, ¿qué datos del prestador debe llevar el aviso legal (denominación, domicilio, correo, Registro Mercantil, NIF [V, art. 10.1 Ley 34/2002]) y puede mantenerse el sitio como prototipo privado? | WEB §5.1, §5.5 p.1 y 2 | A5 y D10 del sitio | Sí o no y texto |
| M3 | **P1**, antes del piloto | ¿Cómo se redacta la limitación de responsabilidad entre empresas sin excluir dolo ni negligencia grave, y cómo interactúa con el control de cláusulas abusivas y la Ley 7/1998 de condiciones generales [NV]? Incluye excluir el valor probatorio y entregar evidencia sin sustituir libros oficiales | K §3.8 p.2, §9 p.6; L1 §5 p.7 | Términos de Servicio; aprob. 13 | Estructura de límites válidos y cláusulas obligatorias |
| M4 | P2, antes de producción | ¿Qué cláusulas y atestaciones del administrador hacen vinculante el traslado al cliente de la responsabilidad por suplencias? ¿Qué puede preguntar aún una autoridad a OpskrOn? | CL §6; L5 §6 | ToS; política de uso aceptable | Texto y límite frente a terceros |
| M5 | **P1**, antes del piloto | ¿Qué figura es el préstamo con acta (comodato u otra) y qué cláusulas mínimas lleva: inventario por serie y chip, fecha de fin, conversión, época de claves, datos, daño y robo, seguro? ¿El piloto es servicio de ensayo exento del cambio de proveedor [V según K, art. 31.2 Reglamento de Datos]? | K §3.7, §3.8 p.1; PF1 aprob. 13 | Aprob. 13; subetapa 1.8 | Plantilla de contrato de piloto y de acta |
| M6 | **P1**, antes de grabar un lote de producción | ¿Es válida la custodia de claves por OpskrOn con revocación al terminar el contrato? ¿Cómo se ofrecen transferencia con reprovisión o depósito en tercero? ¿Es exigible un depósito de claves y del dominio de las placas si OpskrOn cesa, y con cuántos años de mantenimiento? | K §3.8 p.7 y 9, §6.7 p.6; PF1 §7 | Política de custodia, aprob. 10 | Cláusula modelo y opción por defecto |
| M7 | **P1**, antes de producción | ¿Es el servicio un «servicio de tratamiento de datos» del Reglamento de Datos, aplicable desde el 12 de septiembre de 2025 [V]? ¿Qué es exportable y qué puede excluirse (plantillas, motor)? ¿Cómo se concilian el preaviso, el periodo transitorio del art. 25 [V] y los cuatro años del registro? | K §5.7 p.6 y 8, §4.5 p.3; L1 §4 | Plan de salida; ToS | Sí o no, lista de exportables y cláusulas |
| M8 | **P1**, antes de la aprobación 6 | ¿Qué contrato de cesión de derechos, confidencialidad e independencia firma la persona técnica revisora y todo colaborador antes de escribir o revisar código? | K §6.4, §6.5 | Aprob. 6 | Plantilla firmada antes de empezar |
| M9 | P2, antes de producción | ¿Quién es titular del código escrito por agentes de IA bajo revisión humana y por contratistas, y qué ocurre si contiene fragmentos con licencia incompatible? | K §4.5 p.7, §6.4, §9 p.7 | Registro de procedencia; cláusulas | Titularidad y cláusulas protectoras |
| M10 | P2, antes de producción | ¿Qué efecto tienen sobre el producto que llega al navegador la licencia FSL de PowerSync, el MPL 2.0 de la biblioteca de notificaciones, PostGIS (GPL v2) y un servicio externo AGPL [R]? ¿Se publica el verificador del libro y con qué licencia y acuerdo de contribución? | K §6.3, §9 p.9; PF1 §2.3 y §10 | Aprob. 4; decisión verificador abierto o cerrado | Licencias admisibles y decisión sobre el verificador |
| M11 | P2, antes de producción | ¿Qué valor probatorio da un sello RFC 3161 gratuito frente a un sello cualificado? El eIDAS da presunción de exactitud y de integridad al cualificado [V, art. 41.2 del texto original; la revisión de 2024 no se leyó]. Un sello de lote prueba que el evento existía antes, no cuándo ocurrió sin red [R] | PF1 §2.1, aprob. 7; L3 §3 | Decisión posterior de aprob. 7 | Cuándo comprar cualificado y cómo describirlo al cliente |
| M12 | P2, antes del piloto | ¿Qué cobertura mínima de responsabilidad civil, producto y ciberriesgo exigen el piloto y la producción, y qué exclusiones (software, errores tecnológicos, lesiones) importan? Requiere corredor | L1 §4; K §3.8 p.10 | Aprob. 13 | Pólizas mínimas |
| M13 | P2, antes de la voz y la foto (E2) | ¿Qué usos permiten las licencias de los bancos de voz, foto y series que se quiere emplear para evaluar (CC0, CC BY, CC BY-NC, CC BY-NC-ND, solo uso académico) en un producto comercial? Varios quedan descartados por no comerciales [V según G] | G §2 a §6, §8; IA Anexo A | Elección de bancos de E2 | Lista admisible y forma de atribución |
| M14 | P2, antes del piloto | ¿Basta que las mejoras pedidas por un cliente sean de OpskrOn y que sus sugerencias se licencien sin pago? ¿De quién es la plantilla que el cliente modifica? | K §4.5 p.1 a 4 | ToS; contrato de piloto | Sí o no y cláusulas |
| M15 | P2, antes de vender hardware | ¿Qué garantía, reserva de dominio e información previa sobre la dependencia del servicio evitan una reclamación por producto defectuoso al salir el cliente? ¿Con qué tope, sin excluir el dolo? | K §3.7, §3.8 p.2 y 8, §9 p.10 | Contrato de venta y declaración previa | Texto |
| M16 | P3, tras el primer cliente | Marca blanca de revendedores, co marca del cliente, licencia de marca, leasing con tercero y borrado de equipos de una financiera, y depósito de código: ¿qué modelos se pueden ofrecer y con qué cláusulas? | K §6.2, §3.8 p.7, §4.5 p.6 | Canales posteriores | Sí o no por modelo |

### 3.4 Propiedad industrial y marca

El encargo de partida es `docs/marca/BRIEF_AGENTE_PROPIEDAD_INDUSTRIAL.md`. Las preguntas siguientes lo completan con las decisiones del plan, y la búsqueda preliminar no consultó ningún registro oficial [R, `BUSQUEDA_PRELIMINAR_MARCA.md`].

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| PI1 | **P1**, antes de publicar el sitio | ¿Quién solicita y cuándo, en qué clases (9, 35, 42, y 45, 37 y 38 si se activan), con qué estrategia en España, la UE y Madrid, y conviene registrar Flow, Pulse y Veritas? | MARCA; K §6.7 p.1 | Aprob. 10; A2 | Estrategia y orden de presentación |
| PI2 | **P1**, antes de grabar un lote | kantenops.com se registró el 15 de noviembre de 2026 y ops.com existe desde 1996 [V, RDAP según WEB]. ¿Qué dominio se graba en las placas, a nombre de quién, por cuántos años, y qué se hace si kantenops.com es de un tercero? Falta que el propietario responda si lo registró él | WEB §6 y D1; MARCA | Aprob. 10; A3 | Dominio recomendado, titular y plan |
| PI3 | P2, antes de publicar el sitio | ¿Puede el sitio usar el nombre y llevar un aviso de marca antes de presentar solicitud, sin símbolo ® ni ™? | WEB §6; MARCA | A2 del sitio | Sí o no y texto del pie |

### 3.5 Seguridad privada (Ley 5/2014)

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| S1 | **P1**, antes de vender L2 | ¿Bastan las seis decisiones de diseño de L2 (OpskrOn no atiende alertas, no avisa a las fuerzas de seguridad, no vende vigilancia, la plantilla de vigilancia solo con declaración de empresa autorizada, vocabulario neutro, sin central de alarmas) frente a los arts. 5.1.a, 5.1.g, 5.2 y 41.1.e [V]? ¿Es un panel con alertas de ronda un «centro de control» del art. 6.1.b? | L2 §1.3 y §4 p.1 | Oferta y plantilla P-L2-02 | Sí o no y ajustes |
| S2 | **P1**, antes de activar L6 | ¿Recibir un SOS y notificar a personas designadas por el cliente es «monitorización de señales de dispositivos auxiliares para la seguridad de personas» del art. 5.1.g [V]? Tres arquitecturas: solo notificación, notificación con central de terceros y pulsador conectado a central | L6 §1 y §3 p.1 | Puerta de activación de L6 | Calificación por arquitectura |
| S3 | P2, antes de vender L2 | Un cliente que no es empresa de seguridad y hace rondas con su plantilla, ¿incumple el art. 7.1, segundo párrafo [V]? ¿Basta una declaración del cliente que OpskrOn no verifica, y un cliente que atiende alertas con personal propio necesita central de uso propio (art. 5.3 [V])? | L2 §1.3; L6 §3 p.2 | Cláusula de declaración del tenant | Sí o no y texto |
| S4 | P2, antes de L2 y L6 | ¿Qué términos son reservados y qué avisos fijos deben llevar la oferta y los paneles («complemento, no central de alarmas»)? | PAN §3.3, §4.2, §4.6 | Lenguaje comercial; suelo de widgets | Lista de términos y textos |

### 3.6 Producto y normativa de equipos

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| E1 | **P1**, antes del piloto | ¿Qué es OpskrOn a efectos de RAEE según revenda, alquile, preste en piloto o ponga su marca? Productor es quien revende con su marca y quien financia no lo es salvo que actúe como productor [V, RD 110/2015 art. 3.h]. Comercializar incluye el suministro gratuito [V según K] | K §3.5, §3.8 p.3; HW §8.5 | Aprob. 5; acta de préstamo | Tabla caso, papel y obligación (inscripción, sistema colectivo) |
| E2 | **P1**, antes de grabar un lote | ¿Qué obligaciones de fabricante nacen si OpskrOn pone su marca en una placa (CE, RoHS, RED si procede, RAEE, ciberresiliencia), y cuándo un distribuidor pasa a fabricante [V según HW, RD 188/2016 art. 13]? Los documentos discrepan: K recomienda revender y HW recoge que el propietario señaló marca propia | K §8 p.1; HW §8.1, §9 p.1 | Marca del hardware; aprob. 10 | Obligaciones por caso y qué puede llevar la placa sin marca |
| E3 | **P1**, antes de producción | ¿Es una placa NFC pasiva un aparato eléctrico y electrónico y un equipo radioeléctrico? La Directiva 2014/53/UE define equipo radioeléctrico por emitir o recibir ondas intencionadamente [V]. Eurosmart dice que los pasivos no lo son [R] y el ministerio deja en zona gris la placa fijada a un edificio [R] | HW §8.2, §8.5; L1 §4 | Aprob. 5 y 10; lote de producción | Sí o no por pieza y si consultar al ministerio |
| E4 | P2, antes de producción | ¿Cómo se aplica el art. 11 del Reglamento 2023/1542, desde el 18 de febrero de 2027 [V], a PDA rugerizadas y terminales con batería incorporada? ¿Encaja alguna en las excepciones y quién introduce en el mercado un equipo alquilado? | K §3.5; HW §8.5 | Elección de terminales; modelo H | Sí o no por modelo e instrucciones |
| E5 | P2, antes de producción | El art. 14 del Reglamento de Ciberresiliencia se aplica desde el 11 de septiembre de 2026 y el resto desde el 11 de diciembre de 2027 [V]. ¿Son la PWA con su backend o la aplicación nativa productos con elementos digitales, y qué procedimiento de notificación debe existir ya? | L1 §4; HW §8.2 | Procedimiento de vulnerabilidades; aprob. 12 | Sí o no y obligaciones inmediatas |
| E6 | P2, antes del piloto | La Directiva 2024/2853 aplica a productos puestos en servicio después del 9 de diciembre de 2026 y declara producto el software [V, considerando]. ¿Entra un SaaS, cuándo se pone en servicio un piloto y en qué estado está la transposición en España? | L6 §1; L1 §4 | Seguro; ToS; lenguaje | Sí o no y fecha |
| E7 | P2, antes de producción | ¿Son placas, terminales y PDA «producto conectado» del Reglamento de Datos? ¿Qué información previa exige el art. 3.2 antes de vender o alquilar, y se aplica la excepción de pequeña empresa [V según K]? | K §3.5, §3.8 p.5 | Contrato de venta y alquiler | Sí o no y texto |
| E8 | P3, antes del piloto | Como distribuidora de hardware ajeno, ¿basta comprobar el CE, la documentación y las instrucciones en castellano y exigir la declaración UE de conformidad antes de comprar cada lote? | HW §8.2 | Aprob. 5 | Lista de comprobación |

### 3.7 Abogado local por país

El único material disponible procede de fuentes secundarias. Colombia y Chile se citan con normas que solo constan por Wikipedia y por páginas de aseguradoras y mutualidades [R, AM §9].

| ID | Prioridad y fase | Pregunta y contexto | Origen | Decisión que depende | Respuesta que se necesita |
|---|---|---|---|---|---|
| X1 | **P1**, antes de otros países | ¿Qué ley de datos, de registro de jornada y de seguridad privada aplica al fichaje con móvil y geolocalización, y siguen vigentes las normas que se citan (Ley 1562 de 2012 y Decreto 1072 de 2015 en Colombia, Ley 16.744, Ley 19.628 y Ley Karin en Chile [R])? | AM §9 a §11 | Variantes por país | Viabilidad por país |
| X2 | P2, antes de otros países | ¿Cuáles son hoy la jornada máxima y las reglas de registro, para cargarlas como datos versionados? La tabla leída está marcada «cita requerida» [R] | AM §10; CL §11 | Reglas por país | Valores con fuente |
| X3 | P2, antes de otros países | ¿Qué exige la ley local para alojar en la UE datos de trabajadores de ese país y para el contrato de encargo? | AM §10 | Región y contratos | Mecanismo y texto |
| X4 | P3, antes de otros países | ¿Qué permiten reutilizar las condiciones de uso de ICONTEC, ACHS, NIOSH y O*NET, y con qué atribución? | AM §11 | Plantillas de L3 por país | Permitido o no |

## 4. Qué entregar a cada abogado y qué no

**Regla general.** Cada abogado recibe un paquete a medida, no el repositorio. Antes de enviar nada, el propietario firma con él un acuerdo de confidencialidad. Todos los documentos son diseño y borradores, sin código ni datos reales, y cada paquete debe decirlo en la carta de remisión. Las rutas parten de `el repositorio/`.

| Abogado | Documentos que se entregan |
|---|---|
| **Todos** | Este dossier (`docs/PREGUNTAS_PARA_ABOGADOS.md`), `docs/PLAN_FASE_1.md` (resumen y secciones 2, 7, 8, 10, 11 y 12), `docs/paquetes_lineas/README.md` y la ficha de respuesta del anexo A |
| **Protección de datos** | `docs/descubrimiento/K_modelos_de_propiedad.md` (plano 3), `docs/NOTA_DISENO_CAPA_IA.md` (secciones 2, 8, 9 y 10), los `06_legal_y_datos.md` y los `03_datos_y_seguridad.md` de L1 a L5, `docs/diseno_paneles/PANELES_POR_LINEA.md`, `docs/PLAN_SITIO_WEB.md` (sección 5), `docs/descubrimiento/G_bancos_de_datos_abiertos.md` |
| **Laboralista** | `docs/paquetes_lineas/L1_presencia_jornada/` (`00_resumen`, `02_producto_y_roles` y `06_legal_y_datos`), `docs/paquetes_lineas/L4_turnos_cuadrantes/06_legal_y_datos.md`, `docs/paquetes_lineas/L5_visitantes_accesos/06_legal_y_datos.md`, `docs/NOTA_DISENO_CAPA_IA.md` (sección 9), `docs/PLAN_VERIFICACION_Y_ESCALAMIENTO.md` (V7), `docs/CORRECCIONES_APLICADAS_2026-11-24.md`, `docs/MODELO_REPORTE_ACCESO_SEGURO.md` |
| **Mercantil y contratos** | `docs/descubrimiento/K_modelos_de_propiedad.md` completo, `docs/PLAN_SITIO_WEB.md` (secciones 5, 6 y 12), `docs/descubrimiento/CATALOGO_REUTILIZACION.md`, la sección 4 de cada `04_puesta_en_marcha_y_soporte.md` (plan de salida), `docs/PLAN_NEGOCIO_Y_PRODUCTO.md` |
| **Propiedad industrial** | `docs/marca/BRIEF_AGENTE_PROPIEDAD_INDUSTRIAL.md`, `docs/PLAN_SITIO_WEB.md` (sección 6), `docs/presentacion/identidad/` si el agente pide ver la identidad provisional |
| **Seguridad privada** | `docs/paquetes_lineas/L2_rondas_puntos_control/06_legal_y_datos.md` y `02_producto_y_roles.md`, lo mismo de L6, `docs/diseno_paneles/PANELES_POR_LINEA.md` (secciones 4.2 y 4.6) |
| **Producto y equipos** | `docs/estudios_sector/hardware_estudio_exhaustivo.md` (sección 8 y 9), `docs/descubrimiento/K_modelos_de_propiedad.md` (plano 1), `docs/paquetes/modelo_c/fuentes_editables/04_garantia_soporte_normativa.md`, los `06_legal_y_datos.md` de L1 y L6 |
| **Abogado local** | Solo el dossier, `docs/descubrimiento/I_fuentes_de_seguridad_laboral_america.md` y el `06_legal_y_datos.md` de la línea que se quiera vender, con la advertencia de que las normas del país no se leyeron |

**Qué no se entrega.** Datos personales de cualquier tipo: nombres o contactos de trabajadores, de clientes piloto o de candidatos, y los datos que el piloto recoja. Claves y secretos: claves maestras de placas, material criptográfico, tokens, el rol `service_role`, variables de entorno y credenciales de Supabase, GitHub o proveedores. Código fuente y esquemas de base de datos con datos. Los informes de auditoría interna y los borradores comerciales que no se citan en la tabla. Los datos personales del propio propietario solo se facilitan cuando el abogado los necesita para la sociedad o la marca, y por el canal que él indique.

## 5. Cómo contratar, evaluar y registrar las respuestas

### 5.1 Preguntas para elegir abogado

1. ¿Ha asesorado a empresas de software como servicio con datos de trabajadores, o a fabricantes y distribuidores de equipos, según la materia? Se piden dos casos descritos sin nombres.
2. ¿Trabaja con la forma de la ficha del anexo A, y entrega una respuesta por pregunta?
3. ¿Distingue en su dictamen lo que lee en la norma de lo que interpreta, y cita el artículo?
4. ¿Tiene seguro de responsabilidad civil profesional y de qué ámbito?
5. ¿Tiene conflictos con proveedores o competidores de OpskrOn?
6. ¿Puede coordinarse con los demás especialistas en los puntos compartidos, como el texto informativo y la supresión?
7. ¿Quién firma el dictamen y quién lo revisa dentro de la firma?
8. ¿Qué parte de la pregunta considera que excede su especialidad y debe ir a otro profesional?

Se prefiere el abogado que contesta «depende» y dice de qué, sobre el que da una certeza sin fundamento.

### 5.2 Qué pedir por escrito antes de empezar

* **Alcance cerrado:** los identificadores de las preguntas del dossier que cubre y las que excluye. Cualquier ampliación se pide aparte.
* **Plazo:** fecha de entrega por pregunta P1 y por bloque P2 y P3.
* **Honorarios cerrados:** un importe por encargo, con lo que incluye y lo que no, y las tasas oficiales por separado cuando existan. Este dossier no fija cifras.
* **Entregable:** un dictamen breve con una ficha por pregunta, con la respuesta en las opciones pedidas, el fundamento con norma y artículo, las condiciones, el riesgo residual y la vigencia.
* **Confidencialidad, conflictos y seguro** firmados antes de recibir documentos.
* **Una ronda de aclaraciones** incluida, tras la cual el propietario puede preguntar por qué la respuesta cambia un documento.

### 5.3 Cómo se registran las respuestas en el repositorio

Cada respuesta se guarda como una ficha en `docs/legal/dictamenes/`, una ruta [por definir] hasta que el propietario la apruebe. El nombre del archivo es `AAAA-MM-DD_especialista_ID.md`, por ejemplo `2026-12-10_datos_D1.md`. La ficha usa la plantilla del anexo A y lleva las marcas [V], [R] y [NV] sobre cada dato que cite el abogado. El propietario aprueba la ficha por escrito. Después, un agente aplica los cambios a los documentos que la ficha nombra, anota la decisión en el archivo de decisiones antes de implementarla (CL §9) y deja la ficha como estado «aplicada». Una norma que cambia vuelve a abrir la ficha: cada una lleva fecha de revisión. Ninguna decisión del propietario se da por tomada por el solo hecho de recibir un dictamen.

## 6. Anexos

### Anexo A. Plantilla de ficha de respuesta

| Campo | Contenido |
|---|---|
| Identificador | AAAA-MM-DD_especialista_ID |
| Fecha del dictamen y de la ficha | |
| Quién responde | Nombre, despacho y colegiación o número de agente, cuando proceda |
| Preguntas del dossier que responde | IDs, por ejemplo D1 y D2 |
| Documentos entregados y versión | Rutas y fecha de cada documento |
| Respuesta | Sí, no o la opción elegida, en una frase |
| Fundamento | Norma, artículo y fuente con marca [V], [R] o [NV] |
| Condiciones y riesgo residual | Qué debe cumplirse y qué sigue abierto |
| Qué decide en OpskrOn | Decisión y número de aprobación afectada |
| Qué cambia en los documentos | Ruta y pasaje que se modifican |
| Qué no cubre | Puntos que el abogado remite a otro especialista |
| Quién aprueba y cuándo | Propietario, fecha |
| Vigencia y revisión | Fecha de revisión y norma que vigilar |
| Estado | Borrador, aprobada, aplicada o superada |

### Anexo B. Las 14 aprobaciones del plan de la fase 1

«Sí» significa que no se debe dar la aprobación sin el dictamen. «Parcial» significa que la aprobación puede darse, pero un punto concreto depende del dictamen. Todo es [NV]: es una propuesta de este dossier sobre `PLAN_FASE_1.md` sección 11.

| N.º | Aprobación | Depende de dictamen | De qué y de quién |
|---|---|---|---|
| 1 | Aprobar el plan | No | Es el plan que ordena los dictámenes |
| 2 | Crear la organización `kanten-ops` en GitHub | No | Cautela: marca, PI1 |
| 3 | Proyecto de Supabase de desarrollo | Parcial | Solo si hubiera datos personales: D7 |
| 4 | Experimento PowerSync frente a cola propia | Parcial | Licencia FSL: M10 |
| 5 | Hardware de piloto | Parcial | Residuos, CE y préstamo: E1, E3, E8 |
| 6 | Revisión técnica humana | Parcial | Cesión y confidencialidad: M8 |
| 7 | Sellado RFC 3161 | Parcial | Para la decisión posterior sobre prestador cualificado: M11 |
| 8 | Los nueve recortes | Sí, recortes 1 y 8 | D6, D15, T2 |
| 9 | Enmiendas a `CLAUDE.md` | No | Son decisiones técnicas |
| 10 | Entidad, dominio y custodia de claves | Sí | M1, M6, PI2, E2 |
| 11 | Encargo al abogado y al laboralista | Sí | D1 a D8, D19, T1 a T6 |
| 12 | Proyecto de producción de Supabase | Sí | D7, D11, E5, M7 |
| 13 | Clientes piloto, contratos y actas | Sí | M3, M5, D5, T2, T3, T5 |
| 14 | Herramientas con coste | Parcial | Proveedores y transferencias: D7 |

Resultado: cinco aprobaciones dependen de un dictamen en lo esencial (8, 10, 11, 12 y 13), seis dependen en parte (3, 4, 5, 6, 7 y 14) y tres no dependen (1, 2 y 9).

## Qué se verificó hoy y qué no

Se leyeron el 25 de noviembre de 2026 en boe.es: el Estatuto de los Trabajadores consolidado (arts. 20.3, 34.9, 64.4.d y 64.5.f), el Real Decreto 723/2026 (BOE-A-2026-19200, art. 3.2.k), el Real Decreto-ley 39/2026 (BOE-A-2026-24121, en su texto, sin mención del registro de jornada), la Ley 5/2014 (arts. 5.1.g, 7.1 y 41.1.e), la LOPDGDD (arts. 32, 87 y 90), la Ley 34/2002 (arts. 10 y 22.2) y el Real Decreto 110/2015 (art. 3.h). Se leyeron en eur-lex.europa.eu el RGPD (arts. 4.5, 17, 22, 28 y 33, considerando 26), el Reglamento de Datos (arts. 25 y 50), el Reglamento de Ciberresiliencia (arts. 14 y de aplicación), el eIDAS en su texto original (art. 41), el Reglamento de IA (art. 5.1.f y anexo III), el Reglamento 2026/1744 (considerando sobre fechas), la Directiva 2024/2853 (aplicación y considerando sobre software), el Reglamento 2023/1542 (art. 11) y la Directiva 2014/53/UE (definición de equipo radioeléctrico).

**No se leyó:** el estado actual del real decreto de registro digital en BOE y La Moncloa, la Ley 7/1998, el art. 326 de la LEC, el RD 171/2004 y el RD 188/2016 completos, el art. 139 de la LGSS y el art. 22 de la LISOS, la guía de la AEPD sobre biometría ni la sentencia que la anularía, las notas de la AEPD citadas en la nota de IA, las directrices del CEPD sobre cadenas de bloques, la transposición española de la Directiva 2024/2853, ninguna norma de Colombia, Chile ni Estados Unidos, ningún registro de marcas, y la revisión del eIDAS de 2024. Las marcas [R] de las tablas conservan lo que afirman los documentos de origen y esta lectura no las ha confirmado. Las filas D19 y T12, añadidas el 19 de diciembre de 2026, no se apoyan en la lectura de ningún texto oficial: sus normas (arts. 9 del RGPD, 29 y 49.2 del Estatuto, 25 del eIDAS y 326 de la LEC) son pistas [NV] y los hechos del producto se toman del registro de decisiones [R].
