## Qué es el modelo C

El trabajador acerca su móvil a una placa NFC colocada dentro del centro. La placa genera un mensaje único, con un contador que sube con cada lectura hasta 16.777.215 sin dar la vuelta y un código de autenticación (MAC de la etiqueta, CMAC) que solo produce quien tiene la clave de la placa. Es un código simétrico y no una firma digital, de modo que no ofrece no repudio. La aplicación añade la posición, la hora y la firma de su propio dispositivo, y el servidor valida el MAC de la etiqueta y la firma del dispositivo, rechaza los contadores repetidos y encadena el evento en un libro donde solo se puede añadir. Sin internet, el evento espera en una cola cifrada del móvil y se envía al volver la red.

Es el modelo prioritario para empresas con muchos centros pequeños, pocos trabajadores por centro y desplazamientos entre ellos. En Android con Chrome alcanza el nivel de garantía G4. En iPhone, el toque abre Safari y no la aplicación instalada, de modo que el nivel es inferior hasta que exista un contenedor nativo. Es una limitación del cliente web y no del chip: un contenedor nativo la resolvería, y hay competidores que declaran NFC en iOS con aplicación nativa (COREDINATE **[V]**, CleanManager **[R]**).

## Qué contiene este paquete

* **Parte 1.** Modelos de referencia concretos de etiquetas, soportes, lectores y móviles, en tres gamas, con precios fechados y su grado de confianza.
* **Parte 2.** La guía para el instalador, del plano de la visita al acta de entrega, con una lista de comprobación para imprimir.
* **Parte 3.** El plan de pruebas, con identificadores, ataques previstos, criterios de aceptación del piloto y hojas de resultados.
* **Parte 4.** Garantía y soporte en sus dos sentidos (hardware y servicio, fijaciones y asistencia técnica), normativa de producto, protección de datos y un anexo para otros países.

## Lo más importante que se ha comprobado

* **La lectura en el navegador es viable.** Chrome en Android lee mensajes NDEF mediante Web NFC, con permiso tras un gesto del usuario y con la pantalla encendida y desbloqueada **[V]**. No admite comandos de bajo nivel, por lo que la configuración de claves de las placas la hace la herramienta propia de OpskrOn con un lector USB, nunca el navegador del trabajador.
* **El coste de material por centro es bajo.** Tres etiquetas (entrada, salida y repuesto) cuestan entre 2,4 y 3,2 euros sin IVA según la gama, leídas en las páginas de ShopNFC y rfid.it el 21 de noviembre de 2026 **[V]**. Es mucho menos que los 5 a 10 euros estimados en los informes. Soportes y cubiertas siguen sin presupuesto.
* **No se encontró una etiqueta NTAG 424 DNA antimanipulación en ShopNFC ni en rfid.it.** Las destructibles que ofrecen usan otro chip, el NTAG213, que no tiene el mensaje dinámico con CMAC (SUN) **[V]**. NXP documenta antimanipulación eléctrica con el chip TagTamper (NT4H2421Tx), que detecta la rotura de un lazo, pero solo lo ofrece en oblea, de modo que exige un inlay con lazo hecho a medida **[V]**. Una destructible mecánica con el chip normal no figura en NXP, y ninguna de las dos es una pegatina estándar. El estudio del panorama competitivo (24 de noviembre de 2026) añade que Identiv lista inlays NTAG 424 DNA TT en seco, húmedo o etiqueta en una ficha de abril de 2026 y que Tageos ofrece sellos antimanipulación con un chip que no se contrastó con SUN, sin confirmar distribución europea ni stock **[R]**. Corresponde pedir presupuesto a Identiv y a Tageos. Hasta tenerlo, la protección física se resuelve con cubierta atornillada, ocultación del punto y reglas de anomalía.
* **Los discos antimetal estaban sin stock** el día de la consulta. Sobre metal hace falta un separador de ferrita **[R]**.
* **La altura de colocación** de los mecanismos accesibles en el Código Técnico de la Edificación es de 80 a 120 cm **[V]**. La guía la usa como criterio por analogía y no como obligación.
* **La garantía legal de consumo no se aplica a clientes empresa.** Entre empresas rige la garantía por vicios ocultos del Código Civil, con seis meses desde la entrega **[V]**, y el Código de Comercio solo si el comprador compra para revender. El paquete propone una garantía contractual con plazos **por definir**.

## Lo que no se ha podido verificar

* Las características del chip se contrastaron con los documentos de NXP leídos completos (ver `docs/descubrimiento/FUENTES_NXP.md`) y pasan a **[V]** con página. Siguen sin respaldo en NXP el comportamiento de Chrome ante una lectura rechazada por contador agotado, si los incrementos del contador consumen ciclos de escritura, si reactivar SDM recupera una etiqueta agotada, cuántos incrementos produce un toque con cada móvil y el comportamiento de iPhone al leer la etiqueta.
* La compatibilidad de los lectores ACR122U y ACR1252U con el NTAG 424 DNA. La prueba de banco C-B debe hacerse con un lector real antes de comprar más.
* La compatibilidad de Samsung Internet con Web NFC, la versión mínima de Chrome (la guía de Chrome dice 89 y caniuse indicaba otra) y el comportamiento de iPhone más allá de lo que documenta Apple. Que Web NFC solo funcione en Chrome para Android queda como **[R]** hasta releer MDN y caniuse.
* **Si una etiqueta NFC pasiva cuenta como equipo radioeléctrico.** Las fuentes se contradicen y la guía oficial de la Comisión no pudo abrirse. Tampoco se puede descartar que cuente como aparato eléctrico o electrónico a efectos de residuos (RAEE). Es un punto para el abogado.
* Las fuentes oficiales de la Parte 4 que no pudieron leerse están marcadas en cada punto.
* Las pruebas y los tiempos de instalación son protocolos propuestos, escritos sin hardware delante. Se validarán con el piloto.

## Decisiones que quedan para el negocio

1. Plazos y condiciones de la garantía de hardware, y quién asume la reposición por vandalismo.
2. Niveles de servicio del software, horarios de soporte y soporte in situ, con sus precios.
3. Qué hacer con los contadores legítimos que llegan fuera de orden y con los eventos anteriores a una revocación, con las recomendaciones del plan de pruebas. La regla propuesta para los contadores fuera de orden se aparta del mínimo que exige NXP (rechazar los contadores ya vistos o recibidos fuera de orden). Es una excepción deliberada, con controles compensatorios, que el propietario debe confirmar.
4. Móvil personal del trabajador o móvil de empresa, y qué alternativa se ofrece a quien no quiera usar el suyo.
5. Cuándo incorporar el contenedor nativo para iPhone.
6. Revisión por un abogado en España antes de usar cualquier cláusula del paquete, y qué variantes locales se preparan para otros países de Europa y América.

## Cómo usar el documento

Imprime la Parte 2 para el instalador y la Parte 3 para quien haga las pruebas. Cada dato lleva una marca que indica su fiabilidad: **V** verificado en la página oficial o del vendedor al preparar este documento, **R** reportado por una fuente secundaria, **NV** no verificado o propuesta, y **por definir** si es una decisión pendiente.
