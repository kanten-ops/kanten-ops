# K. Modelos de propiedad: qué es de OpskrOn y qué es del cliente

Versión 0.1, borrador para decisión del propietario, 24 de noviembre de 2026. Mercado inicial: España, en euros, con diseño preparado para otros países. Es una nota de descubrimiento para cerrar líneas con claridad antes de que nadie redacte contratos. No hay código ni clientes de pago, de modo que todo lo que sigue es una propuesta de diseño comercial y no un hecho del producto.

**Aviso.** Este documento no es asesoramiento legal ni un borrador de contrato. Las cláusulas aparecen listadas, no redactadas. Cada punto que debe decidir un abogado en España lleva la etiqueta [ABOGADO]. No contiene precios ni tarifas: donde el reparto exige una cifra, aparece como [por definir].

**Cómo leer la confianza de los datos.**

* **[V]** significa leído en el texto oficial en eur-lex.europa.eu o boe.es durante esta preparación, el 24 de noviembre de 2026, con el artículo indicado. Se leyó la versión HTML que sirve cada sitio, sin comprobar rectificaciones ni versiones consolidadas posteriores salvo que se diga.
* **[R]** significa que lo afirma otro documento del repositorio o una fuente secundaria, y esta nota no lo ha releído.
* **[NV]** significa sin verificar o propuesta propia.
* **[por definir]** marca una decisión comercial o jurídica pendiente.

Los datos sin etiqueta describen el diseño de OpskrOn, no un hecho del mundo. La sección 10 recoge qué textos se leyeron y cuáles no.

## 1. Resumen y recomendación de arranque

La propiedad no es una sola decisión. En OpskrOn se reparten por separado tres cosas que se llaman igual: la **cosa** (placas, tarjetas, terminales, PDAs), el **derecho** (software, plantillas, marca, dominio) y la **información** (datos de negocio, datos de personas, evidencia y libro). Mezclarlas es lo que genera los conflictos típicos de cierre de contrato: un cliente que cree que al comprar placas compró el servicio, un proveedor que retiene datos para recuperar equipos, o una mejora pedida por un cliente que acaba siendo de nadie.

La recomendación para la primera pyme de limpieza con varios centros cabe en cinco líneas.

| Plano | Reparto recomendado para el arranque |
|---|---|
| Equipos | Las placas NFC, los soportes y las tarjetas se **venden** y son del cliente. Los terminales y PDAs no se ofrecen al primer cliente salvo petición, y entonces van en **alquiler con contrato de custodia**. El piloto usa **préstamo con acta**. El leasing con un tercero queda fuera del arranque. |
| Claves | OpskrOn **custodia** todas las claves de placas y terminales como credencial de servicio. Al terminar el contrato la opción por defecto es **revocar**. Entregar claves o ponerlas en depósito exige una decisión escrita aparte. |
| Software y plantillas | El software y las plantillas estándar son de OpskrOn y se licencian al cliente mientras dure el contrato. La configuración, el contenido y los valores que el cliente carga son suyos y los exporta en formato abierto. Las mejoras pedidas por un cliente son de OpskrOn y se generalizan, salvo desarrollo a medida pactado por escrito. |
| Datos | El cliente es responsable del tratamiento y OpskrOn encargada. En el arranque OpskrOn **no usa datos del cliente para entrenar nada** y solo declara métricas técnicas agregadas. La política de no biometría es un compromiso contractual de las dos partes. |
| Marca y propiedad industrial | La marca y el código pertenecen a la sociedad que se constituya, nunca a personas físicas. No hay marca blanca completa en el arranque: hay co marca (logotipo y colores del cliente con la mención de OpskrOn). Solo se incorpora código con licencia permisiva y toda contribución externa se cede o se licencia por escrito antes de entrar. |

Las tres decisiones que más condicionan lo demás son marca propia o reventa del hardware, custodia de las claves con su opción de salida, y el límite del uso de datos para mejora. Están desarrolladas en la sección 8.

## 2. Principios transversales

Seis principios gobiernan los cuatro planos. Se proponen como reglas de diseño comercial y no como derecho aplicable.

1. **La evidencia es del cliente y la capacidad de producirla es de OpskrOn.** El cliente se lleva sus eventos, sus actas y el verificador de hashes para comprobarlos sin depender de la plataforma. No se lleva el motor, el esquema ni las plantillas estándar. Es la frontera que ya adoptan los planes de salida de los paquetes L1 a L6.
2. **El hardware vendido no es autónomo.** Una placa que el cliente compra funciona solo mientras el servicio la reconoce. Esa dependencia se declara antes de la venta, porque de lo contrario el cliente puede reclamar que la placa es defectuosa cuando sale del servicio.
3. **Retirar, borrar y revocar son tres actos distintos.** Retirar es físico, borrar es eliminar los datos locales de la aplicación y revocar es invalidar la identidad criptográfica del equipo. El dueño del equipo condiciona quién puede ordenar cada acto.
4. **El Kill Switch no borra un equipo ajeno.** Sobre un móvil o una tablet del cliente solo puede invalidar el registro y ordenar el borrado de los datos de la aplicación de OpskrOn, y solo con conexión. Un equipo que no vuelve no se borra, como ya reconocen los paquetes de línea.
5. **Ni los datos ni la salida se usan como palanca.** El derecho del cliente a exportar y a cambiar de proveedor no depende de que devuelva el hardware ni de que pague una deuda. El Reglamento de Datos prohíbe poner obstáculos contractuales y comerciales al cambio de proveedor (artículo 23) [V]. Hasta qué punto vincula esto a OpskrOn es [ABOGADO].
6. **Lo que el cliente configura es suyo, lo que OpskrOn estandariza es de OpskrOn y lo que nace de un encargo tiene régimen explícito.** El caso de los cuadrantes de turnos, decidido en `CLAUDE.md` sección 11, lo ilustra: OpskrOn ofrece una configuración estándar versionada y el administrador del tenant la modifica o pide mejoras.

## 3. Plano 1: equipos

### 3.1 Qué se reparte

El ecosistema de hardware del paquete del modelo C y de la descripción ampliada (sección 12.1) mezcla piezas de naturaleza muy distinta. Para el reparto conviene separar cinco familias.

* **Piezas pasivas fijadas al local:** placas y etiquetas con chip NTAG 424 DNA, soportes, cubiertas y precintos. Son baratas, no se recuperan de la pared sin dañarse y no tienen valor de reventa.
* **Credenciales personales:** tarjetas de PVC con el mismo chip, asignadas a un trabajador.
* **Equipos activos del local:** terminal fijo del modelo D, tablet del QR rotativo o de recepción de visitantes, PDA rugerizada del modelo H y ancla local del modelo E. Llevan batería o alimentación, aplicación, clave propia y se pueden perder, robar o quedar obsoletos.
* **Herramientas de OpskrOn:** lector USB y ordenador de provisión con la herramienta autenticada. No se ceden al cliente, porque con ellos se grabarían claves.
* **Equipos del cliente o del trabajador:** móviles y tablets de empresa o personales que ejecutan la aplicación. OpskrOn no es dueña de nada de esto y no debe presentarse como si lo fuera.

### 3.2 Las claves criptográficas de cada pieza

El diseño actual ya fija el esquema. Una clave maestra por tenant vive en un sistema de gestión de claves con copia, cada placa recibe una clave diversificada por su identificador, existe una época de claves visible y la revocación en servidor precede a la rotación en campo (paquete L1, sección 3). Cada terminal se registra con una clave propia, y el mecanismo exacto, firma asimétrica o código simétrico, es una decisión abierta del propietario (`CLAUDE.md` sección 12). El identificador de una placa retirada nunca se reasigna.

Esto tiene una consecuencia de propiedad que conviene fijar con claridad. **Quien sea dueño del objeto, el secreto que lo hace útil lo custodia OpskrOn.** Las claves de placa no se pueden leer del chip y se derivan de una maestra que OpskrOn no puede entregar sin comprometer a todos los centros del tenant. Por eso se propone tratarlas como una **credencial de servicio** y no como un bien que se vende con la placa. El cliente conserva derechos sobre ellas: exigir la revocación inmediata ante una sospecha, recibir la constancia de revocación y decidir qué ocurre al salir.

Al terminar el contrato hay tres salidas posibles, que el documento del paquete L2 ya anticipa para las etiquetas: revocar todas, transferirlas con reprovisión de claves si el cliente se queda con ellas, o depositar la clave en un tercero. Transferir es una decisión de seguridad que debe quedar escrita y que OpskrOn no debe conceder por defecto, porque una placa con las claves en manos ajenas deja de ser prueba para cualquier otro cliente que comparta el mismo material de derivación.

### 3.3 Los cuatro modelos, comparados

| Aspecto | Venta al cliente | Alquiler o hardware como servicio | Préstamo en piloto | Leasing o renting con un tercero |
|---|---|---|---|---|
| **Quién es dueño** | El cliente desde la entrega y el pago. Si el pago se aplaza, la reserva de propiedad es [ABOGADO]. | OpskrOn, con contrato de custodia. El cliente es poseedor y custodio. | OpskrOn. El cliente usa el equipo durante el piloto. | La financiera. OpskrOn vende el equipo a ella o al cliente que lo financia. |
| **Garantía** | Contractual de OpskrOn al cliente empresa. Plazo y remedio [por definir], sin superar lo que obtenga del fabricante. La garantía legal de consumo no protege a una empresa, salvo excepciones como autónomos o entidades sin ánimo de lucro (modelo C, parte 4) [R]. | No hay garantía de venta: OpskrOn, como dueña, mantiene el equipo en uso. Alcance [ABOGADO]. | Sin garantía comercial. OpskrOn sustituye por avería mientras dure el piloto. | La del fabricante y la de OpskrOn como vendedora frente a su comprador. La cadena hasta el cliente depende del contrato de arrendamiento [ABOGADO]. |
| **Avería** | Dentro de garantía, reposición o reparación. Fuera, a cargo del cliente con tarifa publicada [por definir]. | OpskrOn repara o sustituye. Se excluye el mal uso. | OpskrOn sustituye, con existencias limitadas. | OpskrOn presta el servicio técnico con contrato aparte. Quién paga las cuotas durante la avería es [ABOGADO]. |
| **Pérdida y robo** | A cargo del cliente. El riesgo pasa en la entrega. OpskrOn revoca la identidad al recibir el aviso. | El cliente responde por la custodia, con acta de entrega, seguro y denuncia en plazo [por definir]. | El cliente responde por la custodia firmada en el acta. | El cliente responde ante la financiera. OpskrOn revoca y la financiera reclama su bien. |
| **Retirada** | La hace el cliente, o OpskrOn a petición. La placa revocada queda inerte. | OpskrOn recoge con acta. El cliente da acceso y no retiene. | Se recoge al terminar el piloto, o se convierte por escrito en compra o alquiler antes de esa fecha. | La financiera recupera el bien ante impago. OpskrOn debe poder borrar antes de que pase a un tercero. |
| **Borrado y Kill Switch** | OpskrOn revoca la identidad y ordena borrar los datos locales de su aplicación. Lo puede ordenar el administrador del tenant. | OpskrOn necesita un derecho propio e independiente de revocar y borrar ante impago, robo o fin de contrato. Borrar más que la aplicación exige gestión remota del equipo, hoy no diseñada [NV]. | Igual que el alquiler, con una época de claves separada para el piloto. | Hay que fijar quién ordena el borrado y quién responde si impide la recuperación del bien. |
| **Reposición** | OpskrOn provisiona las claves de la pieza nueva antes del envío y revoca la antigua con el autor registrado en el libro (descripción ampliada, 10.2) [R]. | Incluida en el servicio, salvo pérdida o vandalismo a cargo del cliente. | La hace OpskrOn dentro del piloto. | Depende del contrato de arrendamiento. OpskrOn provisiona claves igualmente. |
| **Ciclo de vida y baja** | El cliente es poseedor del residuo. Si OpskrOn es productora, financia la gestión de residuos profesionales salvo pacto en contrario (sección 3.5). | OpskrOn decide si repara, reacondiciona y reutiliza o da de baja. Al reasignar borra y cambia claves. | Equipo reutilizable tras borrado. | La financiera no es productora por ese solo hecho (sección 3.5). |
| **Fin de contrato** | El cliente conserva la placa, que queda revocada salvo decisión escrita de transferir claves. | Devolución en plazo con acta y borrado certificado. | Se devuelve o se convierte. Las placas ya pegadas en pared exigen una decisión expresa. | El cliente devuelve, compra o renueva. OpskrOn da de baja las claves y borra. |
| **Claves** | Las custodia OpskrOn. El cliente no las recibe por defecto. | De OpskrOn. La clave del terminal se revoca y destruye en la devolución. | De OpskrOn, en una época de claves de piloto. Se destruyen al terminar salvo conversión. | De OpskrOn. La financiera no recibe acceso y se pacta borrado previo a cualquier reventa. |

### 3.4 Ventajas y riesgos

**Venta.** Para OpskrOn simplifica todo: no hay inventario que recuperar, no hay custodia ni seguro, y la caja entra al principio. El riesgo es la expectativa del cliente: si no se le explica que la placa solo funciona con el servicio, la salida del cliente se convierte en una discusión sobre un producto supuestamente inútil. También obliga a OpskrOn a sostener una garantía contractual que dependa de la que dé el fabricante. Para el cliente la venta da control y claridad de coste, y el riesgo es quedarse con piezas revocadas y con la obligación de gestionar el residuo.

**Alquiler o hardware como servicio.** Para OpskrOn permite el nivel Crítico, mantiene el control de la versión y de la seguridad del equipo y genera ingreso recurrente, pero inmoviliza caja y exige permanencia, seguro, logística de recogida y borrado, y probablemente una herramienta de gestión remota de equipos que hoy no existe en el diseño. El riesgo mayor es que OpskrOn asume la responsabilidad de producto y las obligaciones del productor de residuos y de baterías, y que un equipo no devuelto es un activo perdido con datos en su interior. El plan de negocio estima que la caja de un terminal en alquiler se recupera en unos 18 meses, por lo que exige permanencia larga y recogida (R, cifra supuesta [S]). Para el cliente evita la inversión y el riesgo tecnológico, y el riesgo es la dependencia, el cargo por pérdida y el bloqueo si hay una disputa.

**Préstamo en piloto.** Para OpskrOn es la forma más barata de validar y de convertir, y el riesgo es que el piloto se eternice sin contrato claro, que el equipo se pierda sin responsable o que los datos del piloto queden sin régimen. Para el cliente no hay compromiso, y el riesgo es creer que lo prestado incluye soporte permanente. El préstamo es comercialización a efectos de residuos aunque sea gratuito (sección 3.5).

**Leasing o renting con un tercero.** Para OpskrOn libera caja y deja el riesgo de crédito en la financiera, pero introduce a un tercero con derechos propios sobre el equipo y obliga a coordinar el borrado con sus derechos de recuperación. Para el cliente evita desembolso, pero se encuentra con dos contratos que no coinciden en plazos ni en responsabilidad. No es adecuado para el primer cliente.

### 3.5 Normativa leída

**Residuos de aparatos eléctricos y electrónicos.** La Directiva 2012/19/UE define como productor, entre otros, a quien fabrica aparatos bajo su propia marca o los revende bajo su propia marca, y aclara que el vendedor no es productor si la marca del productor figura en el aparato (artículo 3.1.f) [V]. El Real Decreto 110/2015 repite esa definición (artículo 3, letra h) [V]. Las dos normas excluyen de la condición de productor a quien se limite a prestar financiación mediante un acuerdo de financiación, que definen para incluir el préstamo, el arrendamiento financiero, el alquiler y la venta diferida, salvo que además actúe como productor (Directiva artículo 3.1.f e i, Real Decreto artículo 3, letras h e i) [V]. La comercialización abarca todo suministro, remunerado o gratuito, para utilización en el mercado (Directiva artículo 3.1.j) [V], de modo que un préstamo de piloto cuenta. Los productores financian la recogida, el tratamiento y la eliminación de los residuos no procedentes de hogares derivados de aparatos introducidos tras el 13 de agosto de 2005, con libertad para pactar otros métodos de financiación con los usuarios que no sean hogares (Directiva artículo 13) [V]. El Real Decreto dice lo mismo para los residuos profesionales y permite a productores y usuarios acordar otra organización (artículo 26.1 y 26.3) [V]. Define además los aparatos usados como los que no son residuo porque su poseedor no los desecha y quiere darles un uso posterior (artículo 3, letra b) [V], lo que respalda el reacondicionado de equipos devueltos.

Tres cuestiones quedan abiertas. La primera es si una placa pasiva es un aparato eléctrico y electrónico: la definición reglamentaria incluye los aparatos que para funcionar necesitan corriente o campos electromagnéticos (artículo 3, letra a) [V], y una placa pasiva funciona con el campo del lector, pero las preguntas frecuentes del ministerio que citan los paquetes dicen que las etiquetas de control de asistencia son aparatos de este tipo mientras que una placa fijada a un edificio queda en zona gris (paquete L1, sección 4, R y NV). La segunda es qué es OpskrOn cuando alquila equipos de otra marca: ¿arrendadora que financia, sin ser productora, o productora por prestar además el servicio? La tercera es si hay obligación de inscripción y aportación a un sistema de responsabilidad ampliada, cuyo contenido no se leyó. Todo [ABOGADO].

**Baterías.** El Reglamento (UE) 2023/1542 obliga a quien introduzca en el mercado productos con pilas o baterías portátiles incorporadas a que sean fácilmente extraíbles y sustituibles por el usuario final con herramientas comerciales (artículo 11.1) [V], con excepciones, entre ellas productos que recojan y suministren datos como función principal por razones de integridad de los datos (artículo 11.3) [V]. Aplica desde el 18 de febrero de 2027 (artículo 96.2.a) [V]. Si una PDA rugerizada sellada cae en una excepción es [ABOGADO], y quién la introduce en el mercado depende de si OpskrOn la importa, la marca o solo la revende [NV].

**Reglamento de Datos.** Aplica desde el 12 de septiembre de 2025 (artículo 50) [V]. Cuatro puntos importan para el hardware. Primero, «usuario» incluye a quien tiene derechos temporales de uso por contrato (artículo 2.12) [V], así que un cliente que alquila es usuario. Segundo, antes de un contrato de compraventa, alquiler o arrendamiento de un producto conectado, el vendedor o arrendador debe informar del tipo, formato y volumen de datos, de si los genera de forma continua, de dónde se almacenan y de cómo acceder a ellos (artículo 3.2) [V]. Tercero, el deber de diseñar los productos para que sus datos sean accesibles por defecto (artículo 3.1) afecta a los productos introducidos tras el 12 de septiembre de 2026 (artículo 50) [V]. Cuarto, el titular de datos solo puede usar los datos no personales del producto sobre la base de un contrato con el usuario, y no puede ponerlos a disposición de terceros con otros fines (artículo 4.13 y 4.14) [V]. Las obligaciones de ese capítulo no se aplican a datos de productos fabricados o diseñados por microempresas o pequeñas empresas que no tengan empresa asociada o vinculada de mayor tamaño (artículo 7.1) [V], y si OpskrOn reúne ese perfil es NV porque no se leyó la recomendación sobre definición de pyme. Que un terminal de fichaje o una placa sean «producto conectado» según la definición del artículo 2.5 [V] es [ABOGADO].

**Otras normas.** El Reglamento de Ciberresiliencia y la directiva de responsabilidad por productos defectuosos se citan en los paquetes con fechas leídas por otras auditorías [R]. Esta nota no los reabrió.

### 3.6 Recomendación de arranque

* **Placas, soportes, cubiertas, precintos y tarjetas se venden.** Cuestan poco, no se recuperan y el plan de negocio ya dice que conviene venderlas y no alquilarlas [R]. Se vende un lote por centro con una pieza de repuesto en estado «en reserva».
* **Terminales y PDAs no se ofrecen al primer cliente** salvo que los pida. Si llegan, van en alquiler con custodia, con permanencia alineada con la recuperación de la caja [por definir] y con herramienta de gestión remota decidida de antemano.
* **El piloto es un préstamo con acta de entrega** que inventaría números de serie e identificadores de placa, fija fecha de fin, exige decisión escrita de convertir, devolver o retirar, y separa las claves de piloto en una época propia.
* **El leasing o renting con un tercero queda fuera del arranque.** Se retoma cuando un cliente lo exija y con un modelo de contrato tripartito ya revisado.
* **Marca del hardware: reventa sin marca propia** mientras sea posible. Poner la marca OpskrOn en una placa o terminal convierte a OpskrOn en productora y fabricante a efectos de residuos, baterías y ciberresiliencia. Es la decisión 12 de la descripción ampliada y sigue [por definir].
* **Kill Switch con doble llave.** El administrador del tenant puede ordenarlo. OpskrOn conserva un derecho propio e independiente para revocar por seguridad, robo, impago o fin de contrato, con registro en el libro del autor y del motivo, y con un procedimiento de reversión rápida para un error.
* **Declaración previa al comprador.** Antes de la venta, el cliente recibe por escrito que la placa funciona mientras haya servicio, qué ocurre al salir y qué datos genera el equipo.

### 3.7 Cláusulas por redactar

1. Objeto, inventario por número de serie e identificador de chip, y acta de entrega con foto como anexo del contrato.
2. Transmisión de la propiedad y del riesgo en la venta, con reserva de propiedad si hay pago aplazado.
3. Declaración de dependencia del servicio: el hardware solo cumple su función con suscripción activa y claves vigentes.
4. Garantía contractual de hardware: plazo, remedio, exclusiones, aviso de defectos, tope de responsabilidad que no excluya el dolo, y su relación con la del fabricante.
5. Custodia en alquiler y préstamo: uso permitido, prohibición de apertura o manipulación, lugar de instalación, deber de aviso de pérdida o robo, seguro y denuncia.
6. Responsabilidad por daño, pérdida y robo, con la lista de supuestos y la regla de desgaste normal.
7. Reposición: procedimiento de apertura de caso, aprovisionamiento de claves antes del envío, revocación de la pieza antigua con registro del autor, tarifa publicada fuera de garantía.
8. Derecho de OpskrOn a revocar y ordenar borrado, supuestos, aviso previo cuando proceda, y procedimiento de reversión.
9. Derecho del administrador del tenant a ordenar revocación y borrado, y límites del borrado sobre equipos ajenos.
10. Retirada: acceso al local, plazo, estado de las placas pegadas, daños en superficies, costes de retirada.
11. Fin de contrato: devolución, acta, borrado certificado, destino de las placas vendidas y revocadas, plazos.
12. Opciones de salida de claves: revocación por defecto, transferencia con reprovisión, depósito en tercero, y quién decide y quién paga cada una.
13. Régimen de residuos: quién es productor, quién recoge, qué se pacta con el cliente profesional, certificados de gestión.
14. Pilas y baterías: información y entrega de instrucciones de extracción en los equipos que las incorporen.
15. Información previa sobre datos del producto exigida antes de vender, alquilar o arrendar.
16. Uso de datos no personales del producto por OpskrOn con base contractual y prohibición de ceder a terceros.
17. Piloto: duración, fecha de fin, condiciones de conversión, régimen de datos del piloto y época de claves separada.
18. Tripartito de leasing o renting: quién ordena el borrado, quién responde si impide la recuperación, derechos de acceso de la financiera, borrado obligatorio antes de reventa.
19. Independencia entre devolución de equipos y exportación de datos: el cliente no pierde su derecho de exportación por no haber devuelto un equipo.
20. Seguro de OpskrOn sobre sus equipos y seguro exigido al cliente durante la custodia.

### 3.8 Preguntas para el abogado

1. ¿Qué calificación jurídica tiene el contrato de custodia de equipos de OpskrOn (alquiler, préstamo de uso u otra figura) y qué obligaciones de mantenimiento e indemnización impone a OpskrOn como dueña?
2. ¿Puede OpskrOn limitar su responsabilidad por pérdida de datos o horas no registradas cuando el equipo falla, sin excluir dolo ni negligencia grave?
3. ¿Qué es OpskrOn a efectos de residuos de aparatos eléctricos y de baterías si revende equipos de otras marcas, si los alquila, si los presta en piloto o si les pone su marca? ¿Debe inscribirse como productora y en qué momento?
4. ¿Una placa NFC pasiva o una tarjeta sin batería es un aparato eléctrico y electrónico? ¿Y una placa fijada a un edificio?
5. ¿Los terminales, las PDAs y las placas son «producto conectado» a efectos del Reglamento de Datos? ¿Se aplica a OpskrOn la excepción de microempresa o pequeña empresa?
6. ¿Está permitido ligar el derecho de salida del cliente con la devolución del hardware, o el Reglamento de Datos y el régimen de condiciones generales lo impiden?
7. ¿Puede OpskrOn borrar remotamente un equipo que es propiedad de una financiera, y qué responsabilidad asume si el borrado impide su recuperación?
8. ¿Qué información previa debe entregarse al comprador sobre dependencia del servicio para evitar una reclamación por producto defectuoso al salir?
9. ¿Es válida una cláusula que niegue la entrega de claves de placas por razones de seguridad, y es exigible un depósito de claves en caso de insolvencia de OpskrOn?
10. ¿Qué seguros de OpskrOn (producto, responsabilidad civil, daños a sus equipos) y qué seguros exigidos al cliente son razonables en alquiler y en piloto?

## 4. Plano 2: software y plantillas

### 4.1 Qué se reparte

El software no es un bloque. Conviene distinguir cinco capas con titulares distintos.

* **Plataforma y motor:** código de la aplicación, esquema de base de datos, motor del libro inmutable, verificador de placas, herramienta de provisión, motor de política. Titular: OpskrOn.
* **Plantillas estándar:** políticas de presencia por plan, tipos de turno y reglas de descanso por defecto, plantillas de rondas y de órdenes (PL-L3), textos informativos tipo, kit de cumplimiento, listas de comprobación. Titular: OpskrOn. Están versionadas y se actualizan.
* **Configuración del tenant:** valores elegidos por el administrador, plantillas duplicadas y modificadas, reglas propias, sedes, zonas, geocercas, rutas, calendarios, textos informativos propios. Titular: el cliente.
* **Contenido del cliente:** listas de activos, manuales y fichas cargados, fotos, firmas, actas generadas con sus datos. Titular: el cliente, con la reserva de que los manuales de terceros tienen sus propios derechos de autor.
* **Mejoras pedidas por clientes:** funcionalidades nuevas, ajustes de plantilla o integraciones nacidas de una petición concreta.

### 4.2 Opciones y riesgos

**Licencia al cliente.** La opción natural es una licencia de uso no exclusiva, intransferible y limitada al plazo del contrato, que cubre la plataforma, la aplicación web o nativa y el software embebido en los equipos, aunque el equipo se venda. Para OpskrOn protege la propiedad intelectual y evita que el cliente revenda o ceda el servicio. El riesgo es que una licencia demasiado restrictiva choque con el derecho de portabilidad y con el verificador externo, que debe seguir siendo utilizable tras la baja. Por eso se propone una licencia aparte, perpetua y limitada a la verificación de evidencia exportada, para el verificador de hashes. Si el verificador se publica como código abierto con licencia permisiva es una decisión de marca y de confianza que sostiene la propuesta de valor de «verificable por terceros» y que debe tomar el propietario con su abogado.

**Configuración y plantillas modificadas.** Un cliente que duplica una plantilla estándar y la adapta crea una obra derivada de una estructura de OpskrOn con valores propios. Hay tres reparto posibles. En el primero todo lo derivado es de OpskrOn y el cliente solo tiene uso: es incómodo, porque convierte los valores del cliente en activo de OpskrOn. En el segundo todo lo derivado es del cliente: es incompatible con que OpskrOn siga evolucionando la plantilla base. En el tercero, que se recomienda, la **estructura y el esquema** siguen siendo de OpskrOn y los **valores, textos y parámetros** son del cliente, que los exporta en formato abierto con el manifiesto de huellas. Los valores de convenio que el cliente declare con su fuente son suyos, y los avisos de convenio de OpskrOn siguen siendo orientativos y no certifican cumplimiento legal (`CLAUDE.md` sección 11). El Reglamento de Datos no obliga a un proveedor a revelar activos protegidos por propiedad intelectual ni secretos comerciales en un cambio de proveedor (artículo 30.6) [V], lo que respalda dejar las plantillas estándar fuera de la exportación, siempre que la especificación de datos exportables lo diga (artículo 25.2, letras e y f) [V].

**Mejoras pedidas por un cliente.** Hay cuatro regímenes. En el primero la mejora es de OpskrOn, que la generaliza para todos los tenants bajo feature flag y no debe revelar datos confidenciales del cliente que la pidió. Es el más sencillo y el que mejor encaja con un producto genérico y configurable. En el segundo el cliente la financia y OpskrOn le concede un plazo de exclusividad de uso o una contraprestación comercial acordada por escrito. En el tercero es un desarrollo a medida cuya propiedad se pacta, por ejemplo cuando el cliente es una gran empresa con integraciones propias, y entonces el servicio a medida tiene un régimen diferente en el Reglamento de Datos para los cambios de proveedor (artículo 31.1) [V]. El cuarto, la copropiedad, se desaconseja: genera bloqueos en la explotación y en la cesión. Todo cliente que haga sugerencias concede a OpskrOn una licencia sobre ellas sin confidencialidad, de modo que una idea expresada en una reunión no se convierta en reclamación.

**Código en depósito.** Algunos clientes grandes pedirán un depósito del código para el caso de que OpskrOn desaparezca. Es una opción de pago y gobernanza que se valora cuando haya un cliente que la exija, y se relaciona con el depósito de claves de la sección 3.2. Es NV si el modelo tiene sentido para una plataforma multitenant.

### 4.3 Recomendación de arranque

Para la primera pyme: licencia de uso del servicio, con el software embebido licenciado y no vendido aunque el equipo se venda. Plantillas estándar de OpskrOn, con valores del cliente exportables en CSV y JSON. Mejoras como regla general de OpskrOn, sin exclusividad. Licencia perpetua y aparte para el verificador de hashes. Ningún desarrollo a medida con cesión de propiedad en el primer cliente. Un anexo de sugerencias que licencie las ideas del cliente a OpskrOn sin obligación de confidencialidad ni de pago.

### 4.4 Cláusulas por redactar

1. Titularidad de OpskrOn sobre la plataforma, el motor, el esquema, el verificador, la documentación y las plantillas estándar.
2. Licencia de uso del servicio: alcance, no exclusividad, intransferibilidad, plazo, usuarios autorizados y restricciones (ingeniería inversa, reventa, uso fuera de la finalidad).
3. Licencia del software embebido en equipos vendidos, alquilados o prestados.
4. Licencia perpetua y limitada del verificador de hashes para evidencia exportada.
5. Definición de plantilla estándar, plantilla modificada, valores del cliente y configuración, y de quién es cada una.
6. Exportación de la configuración y del contenido del cliente en formato abierto, y exclusión expresa de las plantillas estándar y del motor.
7. Tratamiento de los valores de convenio que el cliente declara, con su fuente, y reserva de que los avisos son orientativos.
8. Manuales de terceros subidos por el cliente: garantía de que tiene derecho a cargarlos y a distribuirlos a los dispositivos sin conexión, e indemnidad.
9. Mejoras pedidas por el cliente: titularidad de OpskrOn por defecto, no revelación de confidencial, y licencia sobre sugerencias.
10. Desarrollo a medida: orden de trabajo independiente con titularidad, licencia, soporte posterior y régimen de salida.
11. Exclusividad temporal o contraprestación por financiar una mejora, si se concede.
12. Actualizaciones y cambio de versión de plantillas estándar, con aviso y sin efecto retroactivo sobre eventos ya registrados.
13. Política de uso aceptable: prohibición de usos desproporcionados y derecho de suspensión de OpskrOn.
14. Depósito de código, si algún día se pacta.

### 4.5 Preguntas para el abogado

1. ¿Es válida y suficiente una licencia de uso de plataforma con cesión de ideas del cliente sin contraprestación, y cómo evitar reclamaciones sobre sugerencias?
2. ¿Cómo se califica la plantilla modificada por el cliente y quién tiene derechos sobre la parte nueva y sobre la parte derivada?
3. ¿Puede OpskrOn excluir plantillas y motor de la exportación en un cambio de proveedor sin contravenir el Reglamento de Datos, y cómo se describe en el contrato?
4. ¿Se pueden pactar mejoras con exclusividad temporal sin crear derechos de explotación en favor del cliente?
5. ¿Qué responsabilidad tiene OpskrOn por los manuales de terceros que el cliente carga y distribuye a dispositivos sin conexión?
6. ¿Tiene sentido ofrecer depósito de código en un SaaS multitenant, y con qué agente de depósito?
7. ¿Qué régimen de titularidad aplica al código escrito por empleados, por contratistas y por agentes de inteligencia artificial bajo revisión humana?

## 5. Plano 3: datos

### 5.1 Qué se reparte

Los datos no son una masa única. Conviene separar siete categorías, porque el reparto cambia en cada una.

| Categoría | Titular o papel recomendado |
|---|---|
| Datos de negocio del cliente (sedes, órdenes, activos, rutas, cuadrantes) | Del cliente. OpskrOn los trata por cuenta suya. |
| Datos personales de trabajadores, visitantes y sustitutos | Del cliente como responsable del tratamiento. OpskrOn es encargada. Los visitantes son terceros sin relación laboral con el cliente. |
| Evidencia y libro inmutable del tenant (eventos, actas, hashes, manifiestos, sellos) | La evidencia es del cliente. La cadena y el motor que la generan son de OpskrOn. |
| Datos técnicos de operación (registros de acceso, errores, telemetría de dispositivos, uso para facturar y seguridad) | OpskrOn, con base y finalidad declaradas. Si son personales, el papel es [ABOGADO]. |
| Datos del producto de terminales y placas (Reglamento de Datos) | Dato del usuario del producto. OpskrOn es titular de datos si se cumplen las condiciones, con uso por contrato. |
| Datos anonimizados o agregados para mejora y entrenamiento | No existen en el arranque salvo métricas técnicas agregadas declaradas. Régimen en 5.4. |
| Registro de accesos de soporte y de administración de plataforma | Registro de OpskrOn a disposición del cliente afectado, con el mismo libro. |

El reparto de papeles del tratamiento se apoya en las definiciones del Reglamento general de protección de datos: responsable es quien determina los fines y medios del tratamiento y encargado quien trata datos por cuenta del responsable (artículo 4, puntos 7 y 8) [V]. El tratamiento por el encargado se rige por un contrato que fija objeto, duración, naturaleza, finalidad, tipo de datos y categorías de interesados, y que debe estipular, entre otros, que el encargado trata los datos solo con instrucciones documentadas del responsable, que asiste en derechos y en seguridad, que sigue las condiciones de recurso a subencargados, que a elección del responsable suprime o devuelve todos los datos al terminar y suprime las copias salvo conservación legal, y que permite auditorías (artículo 28.3) [V]. El encargado no recurre a otro sin autorización previa por escrito, específica o general, e informa de cambios (artículo 28.2) [V], e impone al subencargado las mismas obligaciones, sin dejar de ser plenamente responsable ante el responsable (artículo 28.4) [V]. El encargado avisa sin dilación indebida al responsable de las violaciones de seguridad (artículo 33.2) [V], y el responsable tiene a su cargo la notificación a la autoridad, en general en 72 horas (artículo 33.1) [V].

### 5.2 Evidencia y libro inmutable frente a borrado, exportación y portabilidad

**Borrado.** El libro es solo de inserción y la ley obliga a conservar el registro de jornada cuatro años, según el artículo 34.9 del Estatuto de los Trabajadores leído por otros documentos del repositorio (V en ellos). El derecho de supresión del Reglamento general no se aplica cuando el tratamiento es necesario para cumplir una obligación legal del responsable (artículo 17.3.b) [V]. La inmutabilidad no es, por sí misma, un motivo para negar una supresión. La salida de diseño de los paquetes es separar los datos personales, que viven en tablas borrables, de los hashes seudonimizados, y aplicar un borrado criptográfico de las claves de trabajador. El Reglamento dice que los datos seudonimizados siguen siendo información de una persona identificable y que la identificabilidad se valora con todos los medios razonables, incluidos coste y tiempo (considerando 26) [V]. Si el hash que queda en el libro es o no dato personal es la pregunta central de todo el modelo y es [ABOGADO].

**Exportación y portabilidad.** El cliente tiene derecho, por contrato de encargo, a que se le devuelvan todos los datos al terminar (Reglamento general, artículo 28.3.g) [V]. Además, si el servicio de OpskrOn es un «servicio de tratamiento de datos» según el Reglamento de Datos, aplican las normas de cambio de proveedor. El considerando sobre modelos de servicio menciona expresamente el software como servicio [V], pero que el producto de OpskrOn encaje es [ABOGADO]. Las reglas leídas son estas. El contrato debe constar por escrito y entregarse antes de firmar (artículo 25.1) [V]. Debe prever un preaviso máximo de dos meses (artículo 25.2.d) [V], un periodo transitorio obligatorio máximo de treinta días naturales con asistencia y continuidad del servicio (artículo 25.2.a) [V], una especificación exhaustiva de las categorías de datos y activos digitales exportables (artículo 25.2.e) [V] y de los excluidos por riesgo para secretos comerciales sin que eso retrase el cambio (artículo 25.2.f) [V], un periodo mínimo de extracción de al menos treinta días naturales (artículo 25.2.g) [V] y la supresión total de los datos exportables y activos digitales del cliente tras ese periodo (artículo 25.2.h) [V]. Si el periodo transitorio fuese técnicamente inviable, el proveedor lo notifica en catorce días hábiles con justificación y propone uno alternativo de hasta siete meses (artículo 25.4) [V], y el cliente puede prorrogar una vez (artículo 25.5) [V]. A partir del 12 de enero de 2027 el proveedor no puede imponer costes por el proceso de cambio, y hasta entonces solo costes reducidos que no excedan los suyos directamente relacionados (artículo 29.1 a 29.3) [V]. Debe informarse antes de contratar de los costes estándar y de las sanciones por resolución anticipada (artículo 29.4) [V]. Hay que informar de procedimientos, métodos y formatos de cambio, y mantener un registro en línea de estructuras y formatos de datos exportables (artículo 26) [V]. Fuera de infraestructura, el proveedor ofrece interfaces abiertas gratuitas y, sin especificaciones comunes publicadas, exporta a petición todos los datos exportables en un formato estructurado, de uso habitual y lectura mecánica (artículo 30.2 y 30.5) [V]. Las partes cooperan de buena fe (artículo 27) [V].

Dos excepciones importan al piloto y al desarrollo a medida: el capítulo de cambio de proveedor no se aplica a servicios en versión no destinada a producción con fines de ensayo y evaluación durante un tiempo limitado (artículo 31.2) [V], ni parcialmente a servicios desarrollados a medida y no ofrecidos a gran escala por catálogo (artículo 31.1) [V]. Un piloto con datos reales de trabajadores no está exento del Reglamento general aunque lo esté del capítulo de cambio de proveedor.

**Paquete de salida.** Los planes de salida de L1 a L6 ya prevén una exportación en CSV y JSON con manifiesto firmado y el verificador de hashes, la revocación de todo, la recogida del hardware, la custodia en solo lectura hasta el plazo legal y el borrado criptográfico con certificado. Esta nota propone mantener ese diseño y añadir tres reglas: la custodia en solo lectura no puede usarse para cobrar, la exportación es posible aunque no se haya devuelto un equipo, y el borrado final lo certifica OpskrOn ante el cliente.

### 5.3 Política de no biometría

La política es de producto y de contrato. En producto: OpskrOn no implementa reconocimiento facial, de huella ni de voz para identificar, no admite lectores biométricos en la integración con equipos del cliente (modelo F) y la voz se usa solo para leer en voz alta. En contrato: el cliente se compromete a no activar ni cargar tratamientos biométricos mediante la plataforma, y a no usar fotografías de trabajadores como medio de identificación automática. El texto del Reglamento general define los datos biométricos como datos personales obtenidos a partir de un tratamiento técnico específico, relativos a características físicas, fisiológicas o conductuales, que permitan o confirmen la identificación única de una persona (artículo 4, punto 14) [V]. Eso afecta a las fotos: una fotografía almacenada no es por sí misma dato biométrico, pero se convierte en tal si se somete a ese tratamiento, de modo que la plataforma no ejecuta comparaciones faciales sobre las fotos de evidencia. La guía de la AEPD de noviembre de 2023 exige justificar el uso de biometría y no admite el consentimiento como base, según los documentos del repositorio, y la nota de su anulación por la Audiencia Nacional el 30 de junio de 2026 es R y NV hasta leer la sentencia. La política no depende de esa sentencia. Su excepción, si algún día se pide, requiere evaluación de impacto del cliente, alternativa sin biometría y revisión legal previa, y no se activa por configuración.

### 5.4 Datos anonimizados para mejora y entrenamiento

Existen cinco regímenes posibles, de menor a mayor uso por OpskrOn.

1. **Ninguno.** OpskrOn trata los datos solo para prestar el servicio, con instrucciones documentadas del cliente. Es el régimen más limpio y el que mejor encaja con la posición de encargada.
2. **Métricas técnicas agregadas declaradas.** OpskrOn mide uso, errores, rendimiento, fallos de sincronización y calidad de eventos sin datos personales, para operar y mejorar el servicio. Se declaran en un anexo. Es el régimen que adoptan ya los paquetes: la analítica de producto usa agregados anonimizados y se declara (paquete L6, documento de datos y seguridad) [R].
3. **Mejora con datos anonimizados por cláusula.** OpskrOn anonimiza datos del cliente para mejorar sus modelos y su producto. Anonimizar es en sí mismo un tratamiento. El principio de limitación de la finalidad dice que los datos se recogen con fines determinados, explícitos y legítimos y no se tratan después de forma incompatible (Reglamento general, artículo 5.1.b) [V], y el encargado solo trata con instrucciones documentadas (artículo 28.3.a) [V]. Si el encargado determina fines y medios, es considerado responsable de ese tratamiento (artículo 28.10) [V]. La información verdaderamente anónima queda fuera del Reglamento (considerando 26) [V], pero demostrar que lo es depende de todos los medios razonables de identificación, incluidos coste y tiempo (considerando 26) [V]. La cláusula debe fijar finalidad, base jurídica, límites y comprobaciones. Su validez y la figura de OpskrOn son [ABOGADO] y ya figuran como NV en la nota de diseño de la capa de IA.
4. **Conjuntos de evaluación con acuerdo expreso del cliente.** Para un piloto, un conjunto pequeño, separado, con plazo y sin personas visibles, con aviso a los trabajadores y almacén aparte, tal como describe la sección 8 de la nota de diseño de la capa de IA. Es el único uso que se propone abrir en el arranque, y solo con anexo firmado.
5. **Entrenamiento general con datos de clientes.** No en el arranque. Exige la decisión de producto, la clasificación en el Reglamento de IA, la cláusula del régimen 3 y revisión legal.

**El consentimiento del trabajador** es una base frágil por el desequilibrio de la relación laboral, según la AEPD citada en la nota de diseño (V allí, R aquí), y por eso los corpus que necesiten consentimiento, como los de voz, se hacen con voluntarios ajenos a los clientes.

**Límites propuestos para cualquier uso por OpskrOn.** No ceder datos a terceros. No reidentificar. No usar secretos comerciales ni datos sensibles del cliente. No mezclar datos entre tenants en un modelo que pueda memorizar contenido de cada uno. Agregar con un umbral mínimo de población [por definir] para que ningún cliente pueda deducirse de una métrica. Permitir al cliente oponerse y salirse de los regímenes 3 y 4 sin perder el servicio. Para los datos del producto no personales, el titular de datos solo los usa con base en el contrato con el usuario y no los pone a disposición de terceros con otros fines (Reglamento de Datos, artículo 4.13 y 4.14) [V]. Las cláusulas sobre uso de datos impuestas unilateralmente por una empresa a otra no vinculan si son abusivas (artículo 13.1) [V], y se presume abusiva la cláusula que permita acceder a datos de la otra parte y usarlos causándole un grave perjuicio, sobre todo si son sensibles comercialmente o secretos comerciales, o que impida usar los datos que esa parte generó (artículo 13.5, letras b y c) [V]. También se considera abusivo excluir la responsabilidad por dolo o negligencia grave (artículo 13.4.a) [V]. Estas reglas se aplican a cláusulas sobre acceso y uso de datos y su responsabilidad. Cuánto cubren al contrato de OpskrOn es [ABOGADO]. En caso de conflicto con la normativa de protección de datos personales, esta prevalece (artículo 1.5) [V].

### 5.5 Recomendación de arranque

OpskrOn arranca como encargada estricta. La cláusula de uso para mejora se limita al régimen 2, con el anexo de métricas técnicas agregadas. El régimen 4 se abre solo para el piloto, con anexo propio, almacén separado y plazo. No hay entrenamiento con datos de clientes, y la recogida de señales para entrenar más adelante sigue la regla de la nota de diseño de la capa de IA: guardar etiquetas y rasgos, no contenido bruto. El libro mantiene los datos personales en tablas separadas y los hashes seudonimizados. La política de no biometría se firma en el contrato de las dos partes. Los datos se alojan en la Unión con lista de subencargados y autorización general con derecho de oposición.

### 5.6 Cláusulas por redactar

1. Contrato de encargo de tratamiento con todos los extremos del artículo 28.3, anexos de seguridad, medidas, lista de subencargados con país y mecanismo de transferencia, y plazo de aviso de brechas.
2. Reparto de papeles por categoría de dato, incluido qué trata OpskrOn como responsable (facturación, seguridad de la plataforma, medición de uso), si procede.
3. Titularidad de los datos del cliente y de la evidencia, y reserva de la titularidad de OpskrOn sobre la cadena y el motor.
4. Retención por categoría: cuatro años para el registro de jornada y plazos más cortos y justificados para posición, IP y dispositivo.
5. Régimen de supresión frente a conservación: separación de datos personales y hashes, borrado criptográfico, bloqueo y certificado.
6. Exportación y portabilidad: formatos, categorías exportables y excluidas, preaviso, periodo transitorio, periodo de extracción, supresión final y costes, conforme al capítulo de cambio de proveedor.
7. Independencia entre exportación y devolución de equipos o pago.
8. Custodia en solo lectura tras la baja, con plazo, responsable y coste, sin usarse para cobrar.
9. Auditorías del cliente y entrega de información de cumplimiento.
10. Asistencia a derechos de los interesados y a evaluaciones de impacto.
11. Anexo de métricas técnicas agregadas declaradas, con umbral mínimo de agregación y prohibición de reidentificación.
12. Anexo de conjunto de evaluación de piloto: finalidad, contenido, separación, plazo, borrado y aviso a trabajadores.
13. Cláusula de uso de datos del producto no personales con base contractual.
14. Política de no biometría: compromisos de producto y del cliente, prohibición de integrar lectores biométricos, excepción y requisitos.
15. Información al usuario antes del contrato sobre datos del producto y su acceso.
16. Acceso de soporte y de administración de plataforma: justificación, registro y puesta a disposición del cliente.
17. Aviso al cliente de una brecha, con plazo y contenido, coordinado con las 72 horas del responsable.
18. Servicio en versión de ensayo: duración, régimen de datos y conversión.

### 5.7 Preguntas para el abogado

1. ¿El hash seudonimizado que queda en el libro tras el borrado criptográfico es un dato personal? ¿Qué dicen las directrices del Comité Europeo de Protección de Datos sobre cadenas de bloques y registros inmutables?
2. ¿Basta el borrado criptográfico de las claves de trabajador para cumplir una supresión o hace falta eliminación física de las tablas personales?
3. ¿Qué es OpskrOn por cada tratamiento: solo encargada, responsable de facturación y seguridad, y responsable o corresponsable de la puntuación de confianza, la analítica y las reglas de anomalía?
4. ¿Cómo debe redactarse una cláusula de mejora con datos anonimizados para que sea válida entre empresas, compatible con la limitación de finalidad y no convierta a OpskrOn en responsable de ese tratamiento?
5. ¿Qué mínimo de agregación o prueba de anonimización exigirían la AEPD y los tribunales para considerar anónimas las métricas?
6. ¿El servicio de OpskrOn es un «servicio de tratamiento de datos» según el Reglamento de Datos y, si lo es, qué categorías de datos son exportables y cuáles pueden excluirse como secretos comerciales?
7. ¿Qué efecto tiene el control de cláusulas abusivas entre empresas del Reglamento de Datos sobre las condiciones de uso de datos de OpskrOn?
8. ¿Cómo se concilian el plazo de preaviso y el periodo transitorio con la permanencia mínima del hardware y con los cuatro años de conservación del registro de jornada?
9. ¿Qué base y qué aviso exige el tratamiento de datos de un piloto con trabajadores reales, y con qué información a la representación?
10. ¿Qué mínimo de cláusulas de no biometría protege a OpskrOn frente a un cliente que intente usar fotos o lectores biométricos por su cuenta?
11. ¿Necesita OpskrOn delegado de protección de datos y registro de actividades como encargada?

## 6. Plano 4: marca y propiedad industrial

### 6.1 La marca

El nombre OpskrOn y los de las capas Flow, Pulse y Veritas están pendientes de comprobación. No se pudo consultar ningún registro oficial, la búsqueda preliminar encontró nombres cercanos en el mismo sector (Kantan, Kantata, Kantar) y el informe de anterioridades profesional está por encargar (`docs/marca`). Además, ningún documento nombra todavía a la entidad que será titular de la marca y del código. Por eso la recomendación es de orden y no de nombre: la marca se registra a nombre de la sociedad que se constituya, nunca de una persona física, y si se registrase antes a título personal habrá que cederla después. Hasta tener el informe no se usa el símbolo de marca registrada ni se afirma que la marca esté protegida. El texto de las placas y terminales con la marca grabada o impresa tiene efectos de producto: convierte a OpskrOn en productora a efectos de residuos (sección 3.5).

### 6.2 Marca blanca por cliente

La marca blanca puede significar tres cosas distintas, con riesgos distintos.

* **Co marca del tenant:** logotipo, colores y nombre del cliente en el portal, las actas en PDF y los correos, con mención visible de OpskrOn. El catálogo de reutilización ya prevé aplicarlo con variables de estilo leídas de la configuración del tenant y comprobación de contraste. Es la opción recomendada para el arranque.
* **Marca blanca completa:** el cliente oculta OpskrOn y presenta el servicio como propio. Tiene sentido para un integrador, una gestoría o un integrador de seguridad que revenda. Cambia la cadena contractual (el revendedor pasa a ser encargado y OpskrOn subencargada), complica el soporte y debilita la marca. Se aplaza hasta tener un canal de reventa.
* **Marca blanca sobre el hardware:** el cliente quiere su logotipo en la placa. Si lo hace OpskrOn bajo la marca del cliente, el cliente pasa a figurar como productor de ese aparato a efectos de residuos y a asumir obligaciones de fabricante (sección 3.5). Es una razón más para no ofrecerla en el arranque.

Un problema específico de la marca blanca es el **dominio grabado en cada placa**. La dirección que cada placa transmite al móvil queda fijada en el plástico durante su vida y cambiarla exige reescribir cada etiqueta (paquete L1, secciones 3 y 7). Si el dominio es de OpskrOn, una placa vendida al cliente depende del dominio de OpskrOn mientras exista. Si OpskrOn desapareciese, las placas dejarían de funcionar. Hay que fijar en contrato quién es titular del dominio (siempre la sociedad titular de la marca), cuántos años se compromete a mantenerlo, con segundo administrador, y qué ocurre si OpskrOn cesa en su actividad, por ejemplo cesión del dominio a un depositario o al cliente. Además, el dominio por cliente en marca blanca solo es posible si se decide antes de grabar el primer lote.

### 6.3 Código abierto incorporado y su licencia

La política vigente es incorporar solo piezas con licencia permisiva y reimplementar sin copiar lo que sea copyleft. El catálogo de reutilización lista como adoptadas piezas con licencia MIT, Apache 2.0 y BSD, y excluye código AGPL, GPL y BSL, que solo se estudia y se reimplementa. No todo es limpio. Hay tres puntos con riesgo declarado en los propios documentos: la biblioteca de notificaciones web usa MPL 2.0, que es copyleft de archivo y exige cuidado con las modificaciones [R]; la extensión de geometría de la base de datos, PostGIS, es GPL v2 y conviene que la revise un abogado aunque se use como servicio; y el motor de sincronización PowerSync usa licencia FSL en su servidor, que pasa a Apache a los dos años, y se evalúa tras un experimento [R]. También hay licencias por aclarar en piezas de firma y de monitorización.

Dos matices de reparto. El primero es que lo que OpskrOn entrega al navegador o a una aplicación nativa es una distribución del software y no solo un servicio en red, de modo que el copyleft tiene más efecto que en el backend. El segundo es que el código con licencia permisiva exige conservar avisos y atribuciones, lo que debe resolverse con un inventario de licencias, que el catálogo ya propone generar con herramientas, y con un documento de avisos entregable al cliente. Ese inventario sirve también como lista de componentes de software que pedirán los clientes grandes y que los reglamentos de ciberseguridad harán más habitual [R]. Si OpskrOn publica el verificador como código abierto, elige para él una licencia permisiva y asume el régimen de contribuciones de la sección 6.4.

### 6.4 Contribuciones de terceros

Hay cinco fuentes de aportaciones externas, y cada una exige un acuerdo previo.

* **Empleados y contratistas:** cesión o titularidad de los derechos sobre el código y los documentos, y obligación de confidencialidad. El régimen concreto es [ABOGADO].
* **Agentes de inteligencia artificial que escriben código:** el proyecto trabaja así bajo revisión humana. Quién es autor y titular del código generado, y si puede contener fragmentos con licencia incompatible, es NV. La regla de procedimiento ya existente es que ningún agente revisa su propio trabajo en solitario y que todo cambio pasa por puertas de licencias.
* **Clientes que sugieren o financian funciones:** licencia de sugerencias y régimen de mejoras de la sección 4.
* **Socios e integradores:** acuerdos de integración, uso de marca y propiedad de lo que desarrollen sobre la API.
* **Comunidad, si se publica el verificador:** acuerdo de contribución o certificado de origen para aceptar parches con derechos claros.

Una consecuencia práctica: no se acepta ninguna contribución de un tercero hasta tener la licencia o cesión firmada, y el registro de procedencia se guarda con el inventario de licencias.

### 6.5 Recomendación de arranque

Marca y código a nombre de la sociedad. Informe de anterioridades antes de solicitar. Co marca del tenant, sin marca blanca completa ni marca en el hardware. Dominio de las placas a nombre de la sociedad, con compromiso de mantenimiento y plan de continuidad, antes de grabar el primer lote. Política de licencias permisivas con inventario y documento de avisos. Acuerdo de cesión y confidencialidad con todo colaborador antes de que escriba código. Decisión previa de si el verificador será abierto.

### 6.6 Cláusulas por redactar

1. Titularidad de las marcas, logotipos, nombres de capas y dominios por parte de OpskrOn, y límites del uso por el cliente (mención «funciona con», co marca, uso en materiales).
2. Licencia de marca al cliente para presentar el servicio y la co marca, con aprobación previa de usos y retirada a la baja.
3. Garantía del cliente sobre los derechos de su logotipo y contenidos, e indemnidad.
4. Condiciones de marca blanca para revendedores, cuando exista el canal: cadena de encargo, soporte, calidad, uso de marca y salida.
5. Política del dominio de las placas: titular, años de mantenimiento, segundo administrador, continuidad y cesión en caso de cese.
6. Documento de avisos y atribuciones de código abierto entregable.
7. Cesión o licencia de derechos y confidencialidad de empleados, contratistas y socios.
8. Cláusula de contribuciones para el verificador abierto, si se publica.
9. Régimen de sugerencias de clientes y de integradores.
10. Declaración de no infracción y reparto de riesgos por marcas de terceros en material comercial.

### 6.7 Preguntas para el abogado

1. ¿Quién debe ser el solicitante de la marca y cuándo se cede si se registra antes de constituir la sociedad? ¿Qué clases cubren software, hardware y servicios, y conviene proteger las capas?
2. ¿Qué riesgo de confusión hay con los nombres cercanos detectados y qué implica para el uso de la marca en el hardware?
3. ¿Qué obligaciones nacen si OpskrOn permite a un revendedor presentar el servicio como propio, tanto en protección de datos como en responsabilidad frente al cliente final?
4. ¿Qué efecto tiene el copyleft de archivo de la biblioteca de notificaciones y la licencia de PostGIS y de PowerSync sobre el producto distribuido al navegador y a las aplicaciones nativas?
5. ¿Cómo se acredita la titularidad del código escrito con ayuda de agentes de inteligencia artificial y qué cláusulas protegen a OpskrOn y a sus clientes frente a reclamaciones?
6. ¿Es conveniente publicar el verificador con licencia permisiva, qué acuerdo de contribución exige y cómo afecta a la propiedad industrial de OpskrOn?
7. ¿Cómo se garantiza la continuidad de las placas si OpskrOn pierde el dominio o cesa su actividad, y puede imponerse un depósito del dominio o de las claves?

## 7. Quién es dueño de qué

Las tres tablas siguientes reparten propiedad, con la propuesta de arranque por defecto y entre paréntesis las variantes. «Cliente» es la empresa que contrata, «OpskrOn» es la sociedad titular del servicio y «tercero» es una financiera u otro proveedor. Los niveles comerciales usan los nombres de `CLAUDE.md` sección 7 (Liviano, Industrial, Crítico). La equivalencia con los planes Esencial, Reforzado y Crítico es una propuesta pendiente de aprobación de la descripción ampliada, sección 5.

### 7.1 Por elemento

| Elemento | Propietario por defecto | Variantes | Quién custodia el secreto o decide |
|---|---|---|---|
| Placa NFC, soporte, cubierta y precinto | Cliente, por venta | OpskrOn en préstamo de piloto | Claves: OpskrOn |
| Tarjeta personal | Cliente | OpskrOn si se alquila un lote | Claves: OpskrOn. El trabajador no es dueño de la credencial de servicio |
| Terminal fijo (modelo D), PDA (modelo H), tablet del QR rotativo o de recepción | Cliente si se vende. OpskrOn en alquiler | Financiera en leasing. OpskrOn en piloto | Clave del equipo: OpskrOn. Kill Switch: administrador y OpskrOn |
| Ancla local (modelo E) | OpskrOn, como parte de un servicio gestionado | Cliente si se vende, con diagnóstico restringido | OpskrOn |
| Lector USB y ordenador de provisión | OpskrOn o instalador homologado | Ninguna | Credencial del instalador: OpskrOn |
| Móviles y tablets de trabajadores o de empresa del cliente | Cliente o trabajador | Ninguna | Kill Switch solo sobre datos de la aplicación |
| Claves de placas y de terminales | OpskrOn, como credencial de servicio | Transferencia o depósito por decisión escrita | OpskrOn |
| Código de la plataforma, esquema, motor y verificador | OpskrOn | Licencia perpetua limitada del verificador al cliente | OpskrOn |
| Plantillas estándar | OpskrOn | Ninguna | OpskrOn |
| Configuración, plantillas modificadas (valores), reglas propias | Cliente | Estructura base: OpskrOn | Cliente, que la exporta |
| Contenido cargado (activos, manuales, fotos, firmas) | Cliente | Manuales de terceros con derechos del tercero | Cliente |
| Datos personales | Cliente como responsable | OpskrOn es responsable solo de tratamientos propios declarados | Cliente decide, OpskrOn ejecuta |
| Evidencia y libro del tenant | Cliente (evidencia) y OpskrOn (motor y cadena) | Custodia en solo lectura tras la baja | Cliente decide la salida |
| Datos técnicos de operación | OpskrOn | Cliente puede acceder a los suyos | OpskrOn |
| Datos anonimizados o agregados | OpskrOn, solo métricas técnicas declaradas | Conjuntos de evaluación de piloto por anexo | OpskrOn, con límites |
| Marca, dominios y capas | OpskrOn | Co marca del tenant | OpskrOn |
| Mejoras pedidas por un cliente | OpskrOn | A medida: pacto expreso | OpskrOn |

### 7.2 Por línea

| Línea | Equipos que usa y de quién son | Software y plantillas | Configuración y contenido del cliente | Datos y evidencia | Rasgo propio |
|---|---|---|---|---|---|
| **L1 Presencia y jornada** | Placas y tarjetas vendidas al cliente. Terminales y PDAs del cliente o en alquiler. Claves de OpskrOn | Motor, política y plantillas de presencia por plan, de OpskrOn | Sedes, zonas, geocercas, horarios, textos informativos, política elegida | Evento de presencia y su nivel de garantía, del cliente. Registro de jornada con conservación de cuatro años | Es la línea que define el plan y el hardware. Su exportación a la Inspección es del cliente |
| **L2 Rondas y puntos de control** | Reutiliza las placas de L1. Numerosas placas por punto, del cliente | Plantillas de ronda y verificador de secuencia, de OpskrOn | Rutas, puntos, ventanas, plantillas propias | Eventos de ronda y alertas, del cliente | La transferencia de claves de muchas placas es una decisión de seguridad. No se vende como vigilancia |
| **L3 Órdenes y mantenimiento** | Etiquetas de activos vendidas. PDAs o tablets de firma del cliente o en alquiler | Plantillas estándar de órdenes (PL-L3) y motor de actas, de OpskrOn | Activos, jerarquías, plantillas adaptadas, manuales y fichas con huella | Órdenes, fotos, firmas y actas con sello, del cliente. Manuales de terceros con derechos ajenos | Actas con datos de terceros. Las etiquetas vendidas quedan del cliente, revocadas en el servicio |
| **L4 Turnos y cuadrantes** | Ninguno propio. Usa el hardware de L1 | Tipos de turno y reglas de descanso estándar, versionadas, de OpskrOn | Cuadrantes, valores de convenio con su fuente, ajustes por centro | Versiones de cuadrante y cruce con fichajes, del cliente | Los avisos de convenio son orientativos y no certifican cumplimiento |
| **L5 Visitantes y accesos** | Tablet de recepción del cliente o en alquiler. Credenciales de pase del cliente | Plantillas de política de visitantes y pases, de OpskrOn | Motivos, textos de cartel, retención, canal de entrega | Datos de visitantes y sustitutos, del cliente como responsable. Visitantes son terceros sin relación laboral | Mínimo de datos. El pase temporal no habilita trabajo sin alta y la responsabilidad laboral es del cliente |
| **L6 Seguridad y emergencias** | Dispositivos de empresa del cliente. Sin hardware propio de OpskrOn en la primera ola | Plantilla estándar con todo apagado, de OpskrOn | Cadena de avisos, contactos, política | Alertas y posición del cliente. OpskrOn es encargada, y es responsable de cualquier analítica propia declarada | Desactivada por defecto. No es central de alarmas. Su propiedad se repasa con el abogado antes de activarla |

### 7.3 Por nivel comercial

| Nivel | Hardware | Propiedad por defecto en el arranque | Opciones posibles | Claves y salida |
|---|---|---|---|---|
| **Liviano** (móviles personales o de empresa, QR, sin hardware de OpskrOn) | Ninguno de OpskrOn. Puede incluir QR impreso | Nada que repartir salvo el QR, que es del cliente | Si el cliente pide placas, pasa a Industrial | Claves de QR rotativo y de dispositivo: OpskrOn. Salida: revocar |
| **Industrial** (placas NFC por centro, terminal o tablet fijos) | Placas, soportes y tarjetas. Terminal del modelo D si se pide | Placas y tarjetas vendidas al cliente. Terminal en alquiler si se pide | Terminal en venta o leasing más adelante. Piloto en préstamo | Claves: OpskrOn. Salida: revocar por defecto, transferir o depositar por decisión escrita |
| **Crítico** (PDA rugerizada, ancla local, terminales gestionados, sello externo, custodia por contrato) | PDAs, ancla local, terminales gestionados | Equipos de OpskrOn en hardware como servicio con contrato de custodia | Venta de PDAs con garantía de fabricante. Leasing con tercero a futuro | Claves: OpskrOn. Salida: devolución con borrado certificado y revocación. Herramienta de gestión remota por decidir |

## 8. Decisiones para el propietario

Se ordenan por lo que condicionan.

1. **Marca propia o reventa del hardware.** Es la decisión 12 de la descripción ampliada y la más condicionante. Si OpskrOn revende equipos de otras marcas con su marcado CE, sus obligaciones son las de distribuidora y la propiedad se reparte con facilidad. Si pone su marca, asume las de fabricante y productora a efectos de residuos y baterías, y esa carga entra en cualquier alquiler y en cualquier préstamo. Recomendación: reventa sin marca propia en el arranque.
2. **Custodia de las claves y opción de salida.** OpskrOn las custodia como credencial de servicio y al terminar el contrato revoca por defecto. Hay que decidir si ofrece transferencia con reprovisión o depósito en un tercero, y si lo cobra. Es la decisión que más afecta a la confianza del cliente y a la seguridad del resto de tenants. Va unida a la política de custodia de la clave maestra que los paquetes ya piden escribir antes del primer lote.
3. **Límite del uso de datos para mejora.** Recomendación: encargada estricta, métricas técnicas agregadas declaradas, evaluación solo en piloto con anexo, sin entrenamiento con datos de clientes. Abrir más regímenes exige revisión legal previa y decisiones de producto.
4. **Entidad titular.** Ninguna sociedad está constituida y ningún documento nombra al titular de marca, código, dominio, contratos y seguros. Hasta que exista, no se puede firmar ninguna cláusula de este documento ni registrar la marca con seguridad.
5. **Quién tiene el derecho de borrado y revocación.** Aprobar el modelo de doble llave y la herramienta de gestión remota de equipos, o decidir que OpskrOn no ofrece alquiler hasta tenerla.
6. **Verificador abierto o cerrado.** Con licencia perpetua para el cliente o con publicación abierta permisiva.
7. **Dominio de las placas.** Titular, años, continuidad y marca blanca, antes de grabar el primer lote.
8. **Hardware en leasing o renting con tercero.** Posponer, o abrirlo con un contrato tripartito revisado.
9. **Mejoras pedidas.** Titularidad de OpskrOn por defecto, con excepciones por escrito.

## 9. Preguntas clave para el abogado, por prioridad

1. ¿El hash seudonimizado del libro, tras el borrado criptográfico, es dato personal? Condiciona todo el modelo de evidencia inmutable y de supresión.
2. ¿Cómo se redacta el contrato de encargo para que OpskrOn pueda usar métricas agregadas, y si algún día se quiere entrenar con datos anonimizados, sin pasar a ser responsable y con una anonimización demostrable?
3. ¿Qué es OpskrOn a efectos de residuos de aparatos y de baterías según venda, alquile, preste o marque hardware, y qué obligaciones nacen de cada caso?
4. ¿Se aplica a OpskrOn el capítulo de cambio de proveedor del Reglamento de Datos, con qué categorías exportables y con qué límites sobre plantillas y motor?
5. ¿Cómo se ordena el derecho de borrado y revocación de equipos en alquiler y en leasing sin responsabilidad desproporcionada?
6. ¿Qué cláusulas de limitación de responsabilidad son válidas entre empresas sin excluir dolo ni negligencia grave, y cómo interactúan con el control de cláusulas abusivas?
7. ¿Qué titularidad tiene el código escrito con agentes de inteligencia artificial y con contratistas, y qué acuerdos de cesión hacen falta?
8. ¿Quién debe ser titular de la marca, de los dominios y de las claves, y cómo se asegura la continuidad de las placas si OpskrOn cesa?
9. ¿Qué licencias de la lista (MPL, GPL de PostGIS, FSL de PowerSync) son compatibles con el producto distribuido al navegador y a aplicaciones nativas?
10. ¿Cuál es la información previa y el régimen de garantía correctos para vender hardware que solo funciona con el servicio?

## 10. Fuentes leídas y límites de esta nota

**Leído por esta nota en eur-lex.europa.eu y boe.es el 24 de noviembre de 2026 [V].**

* Reglamento (UE) 2023/2854, Reglamento de Datos, texto en español: artículos 1, 2 (definiciones 5, 6, 8, 12, 13, 14 y 15), 3, 4, 7, 13, 23, 25, 26, 27, 29, 30, 31 y 50, y el considerando sobre los modelos de servicio de tratamiento de datos.
* Reglamento (UE) 2016/679, texto en español: artículos 4, 5, 17, 28 y 33, y el considerando 26.
* Directiva 2012/19/UE, texto en español: artículos 3, 8 y 13.
* Reglamento (UE) 2023/1542, texto en español: artículos 11 y 96.
* Real Decreto 110/2015, texto consolidado en el BOE (BOE-A-2015-1762): artículos 3 y 26.

**No leído por esta nota (R o NV).** El artículo 34.9 del Estatuto de los Trabajadores y la LOPDGDD se citan con las marcas de los paquetes de línea. La guía de la AEPD sobre biometría y la sentencia de la Audiencia Nacional se citan con las reservas de los paquetes. No se leyó la Ley de residuos, la normativa civil y mercantil de compraventa, arrendamiento y comodato, la legislación de propiedad intelectual ni la de marcas, el Reglamento de Ciberresiliencia, la directiva de responsabilidad por productos, el Reglamento de IA, la Recomendación 2003/361/CE ni las preguntas frecuentes del ministerio. No se consultó ninguna base oficial de marcas.

**Limitaciones.**

* La versión HTML de EUR-Lex y la consolidada del BOE se leyeron sin comprobar rectificaciones posteriores.
* Que el servicio de OpskrOn, sus placas y sus terminales encajen en cada definición es una cuestión de calificación jurídica que esta nota no resuelve.
* Las cifras y los plazos que aparecen proceden del plan de negocio y de los paquetes, con las marcas que ellos llevan. Esta nota no añade cifras propias ni precios.
* Los modelos, cláusulas y preguntas son una propuesta para trabajar con un abogado en España y no sustituyen su criterio. Ninguna cláusula está redactada.
