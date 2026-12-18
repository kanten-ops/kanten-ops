# OpskrOn, modelo C. Guía de instalación y puesta en marcha de placas NFC

Versión 0.5 del 2026-11-24 (versión de trabajo inicial del 2026-11-21). Destinatario: instalador sin formación en NFC. Imprimir en A4 y llevar al centro.

## Cómo leer los marcadores

* **[V]** verificada en una fuente que se cita con URL.
* **[R]** reportada por una fuente secundaria. Se cita la fuente y conviene contrastarla con el texto oficial.
* **[NV]** no verificada. Es una propuesta de OpskrOn o una práctica habitual que hay que validar en las pruebas piloto.

Estado de la verificación (tercera revisión, 2026-11-21): con curl se descargó y leyó el DB SUA de codigotecnico.org, y la franja de 0,80 a 1,20 m de los mecanismos accesibles sube a [V]. Se detectó y corrigió un error de la versión anterior (el espacio 0,80 x 1,20 m es de plazas reservadas para silla de ruedas, no de mecanismos). El documento leído es la versión de diciembre de 2019 con comentarios, archivada como "anteriores", y puede haber una versión posterior. Las páginas de NXP AN12339, AN13219 y AN11276 respondieron "Page not available" o 404 al descargarlas, de modo que lo dicho sobre metal y ferrita sigue [R] y no se leyó de la fuente. La hoja técnica NT4H2421Gx y AN12196 se descargaron después de esta revisión (ver `docs/descubrimiento/FUENTES_NXP.md`). Esta guía no cita marcas, modelos ni precios. Los componentes se describen por especificaciones, y la elección concreta la decide el equipo de hardware.

Qué se instala: una placa NFC con chip NTAG 424 DNA dentro de cada centro. El trabajador la toca con su móvil. La placa genera un mensaje único (SDM) con un contador que sube en cada lectura y un código de autenticación (CMAC), y el servidor valida el CMAC y el contador (ver docs/MODELO_REPORTE_ACCESO_SEGURO.md, sección 2.7). La placa no contiene datos personales. Que la placa no sea clonable ni reproducible depende de que se provisione bien, por eso el paso 5 es el más importante de la guía.

---

## 1. Visita previa al centro y plano de ubicaciones

La visita previa evita volver a instalar. Se hace antes del día de instalación, con el responsable del centro o con quien tenga las llaves.

1. Pida el plano del centro o dibuje un croquis a mano alzada. Marque accesos de personal, accesos de público, zonas de trabajo y cuartos de limpieza o de almacén.
2. Identifique por dónde entra y sale el personal en la práctica, que no siempre coincide con la puerta principal.
3. Anote para cada posible punto: tipo de superficie, si hay metal detrás, si queda a la vista desde la calle o desde el público, si hay cobertura móvil y si hay riesgo de golpes o de limpieza con agua.
4. Compruebe con un móvil Android con NFC activado cómo se comporta el toque en cada punto candidato. Use una placa de prueba, nunca una ya provisionada. Anote si el móvil lee a la primera [NV].
5. Haga fotos de cada punto candidato con una referencia de tamaño (una regla o una moneda).
6. Pregunte quién autoriza taladrar, pegar o dañar la pared. Obtenga la autorización por escrito del cliente o de la propiedad del local.
7. Anote el horario permitido de obras y si hay alarma o cámaras que puedan afectarse.
8. Cierre el plano con un código de zona por cada punto. Ese código es el que se registrará en la herramienta de provisión (paso 5).

Resultado de la visita: plano con puntos numerados, ficha de superficie por punto, fotos y autorización firmada.

## 2. Dónde colocar cada placa

Reglas de ubicación:

* **Entrada y salida.** Una placa de entrada y una de salida por centro. Si el centro tiene un único acceso de personal, se colocan las dos junto a esa puerta, separadas entre sí, y se rotulan con claridad (ENTRADA, SALIDA). Separe las dos placas al menos 30 cm para que un toque no active ambas por error [NV].
* **Una por zona si hay rondas.** Si el contrato exige pasar por zonas (plantas, baños, almacén), coloque una placa de tipo ronda por zona.
* **Dentro del local y no visible desde fuera.** El trabajador debe estar dentro del centro para tocar. Un punto visible desde la calle o accesible por una ventana permite fotografiar, manipular o tocar la placa sin estar dentro. Elija un punto tras la puerta, en el vestíbulo interior o en un paramento no visible desde el exterior [NV].
* **Que no estorbe ni se golpee.** Evite esquinas de paso de carros, zonas de salpicaduras y detrás de puertas que se abren contra la pared.
* **Una sola placa por punto.** No pegue una placa sobre otra ni deje placas viejas visibles.

Altura recomendada:

* La propuesta de OpskrOn es colocar el centro de la placa entre 0,80 m y 1,20 m del suelo, franja que coincide con la de los mecanismos accesibles del CTE (más abajo). Esa altura sirve a la mayoría de las personas de pie y a quienes usan silla de ruedas.
* Referencia normativa **[V]**, leída el 2026-11-21 en el documento "DB SUA con comentarios del Ministerio de Fomento" (versión de diciembre de 2019, archivada como "DB anteriores"): https://www.codigotecnico.org/pdf/Documentos/SUA/DBcomAnteriores/DccSUA_20191220-limpio.pdf . El apartado 1.2.8 de SUA 9 exige que, excepto en el interior de viviendas y zonas de ocupación nula, los interruptores, los dispositivos de intercomunicación y los pulsadores de alarma sean mecanismos accesibles. El Anejo A (Terminología) define como mecanismos accesibles los situados a una altura entre 80 y 120 cm cuando son elementos de mando y control, a una distancia de al menos 35 cm de los encuentros en rincón, con contraste cromático respecto del entorno. La tabla de condiciones de itinerario accesible del mismo documento repite la franja de 0,80 a 1,20 m para mecanismos de apertura y cierre de puertas.
* Corrección respecto a la versión anterior de esta guía: las dimensiones de 0,80 x 1,20 m (aproximación frontal) y 0,80 x 1,50 m (aproximación lateral) que se citaron como espacio de aproximación del mecanismo **no son de mecanismos**. En el Anejo A pertenecen a la definición de "plaza reservada para usuarios de silla de ruedas" **[V]**. No se ha encontrado en ese documento un espacio de aproximación específico para mecanismos, de modo que esta guía no lo cita como norma. Se recomienda dejar frente a la placa un espacio libre sin obstáculos que permita acercar el móvil a una persona en silla de ruedas **[NV]**.
* Una placa NFC de fichaje no es un interruptor, un dispositivo de intercomunicación ni un pulsador de alarma, de modo que SUA 9 no la regula directamente. La franja de 0,80 a 1,20 m se aplica como criterio de buena práctica por analogía. Falta contrastar con la versión vigente del DB SUA y con la norma autonómica del centro **[NV]**.
* La norma autonómica de Cataluña, vía Iberley, fija interruptores, pulsadores y dispositivos de intercomunicación entre 0,80 m y 1,20 m con separación de al menos 0,40 m de esquinas convexas **[R]**: https://www.iberley.es/legislacion/anexo-3f-codigo-accesibilidad-cataluna . Como mínimo, mantenga 35 cm a rincones **[V]** y 40 cm a esquinas convexas si el centro está en Cataluña **[R]**.

## 3. Tipos de superficie, soporte, separador y fijación

Principio general: el chip y su antena se descargan si hay metal pegado detrás, y la lectura se vuelve poco fiable o imposible **[NV]**. Los fabricantes de etiquetas resuelven esto con una capa de ferrita entre antena y metal, que redirige el campo del lector y evita que se pierda energía en el metal. Esta práctica aparece descrita en material de un fabricante de inlays: https://rfid.averydennison.com/en/home/product-finder/block-on-metal.html **[R]**. La ferrita puede reducir algo el alcance de lectura, según la misma fuente **[R]**. NXP describe en sus guías de antena que el metal cercano genera corrientes parásitas que absorben potencia y desafinan la antena, que una lámina de ferrita lo mitiga y debe cubrir por completo la antena, y que la antena debe caracterizarse en su entorno final cuando hay metal **[R]**, vía búsqueda en nxp.com: https://www.nxp.com/docs/en/application-note/AN12339.pdf y https://www.nxp.com/docs/en/application-note/AN13219.pdf (son guías de antena de lector y de NTAG 5 Boost, no de NTAG 424 DNA). AN11276, la guía de antena NTAG, menciona un diseño con ferrita para entorno metálico **[R]**.

Qué pedir al equipo de hardware, por especificación: placa o etiqueta NTAG 424 DNA, versión con ferrita o separador antimetal integrado para superficies metálicas, versión rígida con cubierta para exterior, y versión antimanipulación, que puede ser eléctrica (chip NTAG 424 DNA TagTamper, que detecta la rotura de un lazo, solo se ofrece en oblea y exige un inlay hecho a medida) o destructible mecánica (etiqueta que se rompe al despegarla, que no figura en NXP y que en ShopNFC y rfid.it usa otro chip). Ninguna de las dos es una pegatina estándar con NTAG 424 DNA en esas tiendas. Un fabricante, Identiv, lista inlays NTAG 424 DNA TT en seco, húmedo o etiqueta (ficha de abril de 2026), y Tageos ofrece sellos antimanipulación con un chip sin contrastar con SUN, sin distribución europea ni stock confirmados **[R]**: la especificación debe pedirse con presupuesto a ambos. No se fija marca.

| Superficie | Soporte | Separador antimetal | Fijación | Notas |
|---|---|---|---|---|
| Pared pintada (yeso, ladrillo) | Placa rígida o etiqueta con cubierta transparente | No necesario si no hay metal oculto detrás [NV] | Adhesivo de espuma acrílica de doble cara de alta adherencia y sellado perimetral. Si es zona de riesgo, un tornillo antivandálico con taco [NV] | Limpie el polvo con alcohol isopropílico y deje secar. Si hay estructura metálica oculta (perfil de pladur, tubería), mueva el punto 10 cm o use versión antimetal [NV] |
| Azulejo | Placa rígida | No necesario [NV] | Adhesivo de espuma acrílica o adhesivo estructural de montaje. No taladre azulejo salvo necesidad | Desengrase y evite pegar sobre la junta. Pegue sobre la pieza entera [NV] |
| Metal (puerta, marco, cuadro, taquilla) | Placa con ferrita o separador antimetal | Obligatorio [NV] | Adhesivo de espuma acrílica, o remache o tornillo si el metal lo permite. Si tornillo, que no pase por encima de la antena | Pruebe la lectura con el móvil antes de fijar. Si no lee, pase a una placa antimetal con mayor separación [NV] |
| Cristal | Placa con cubierta, pegada por la cara interior del local | No necesario salvo marco metálico [NV] | Adhesivo transparente para vidrio o de espuma acrílica | Nunca por la cara exterior. Evite cristal que da a la calle, porque se ve desde fuera [NV] |
| Madera | Placa rígida o etiqueta con cubierta | No necesario [NV] | Adhesivo de espuma acrílica, o tornillo de cabeza avellanada | Madera tratada o barnizada, lije ligeramente y limpie. Compruebe que no haya herrajes detrás [NV] |
| Exterior (porche, marquesina, portón) | Placa rígida sellada, grado de protección frente a agua y polvo adecuado a la intemperie (especificación a fijar por hardware) | Según el material de base | Tornillería de acero inoxidable antivandálica, sellador de silicona en el perímetro | Solo si el centro no tiene punto interior posible. Use cubierta con visera. Considere la geocerca como señal complementaria. Ver variante exterior en el apartado 11 |

Reglas comunes de fijación:

* Superficie limpia, seca y desengrasada. Temperatura de aplicación del adhesivo según su ficha técnica **[NV]**.
* Presione el adhesivo con firmeza y deje curar el tiempo que indique la ficha del fabricante antes de la prueba final. Si no hay ficha, espere al menos 24 horas para la prueba definitiva **[NV]**.
* No pinte sobre la placa ni la cubra con cinta metalizada.
* No coloque imanes ni metal a menos de 2 cm del chip **[NV]**.

## 4. Medidas antimanipulación y antivandalismo

Objetivo: que sea difícil copiar, mover, tapar o arrancar la placa sin que se note, y que, si ocurre, el sistema lo detecte.

1. **Etiqueta destructible.** Use etiquetas cuyo inlay se rompe al despegarla, de modo que la placa original queda inservible y no puede trasladarse a otro sitio **[NV]**.
2. **Cubierta transparente rígida.** Protege del roce, la limpieza y el rayado. Debe permitir la lectura con el móvil.
3. **Ocultación.** Coloque la placa en un punto no visible desde el exterior (apartado 2). Si hay que señalizarla, use un pictograma discreto y no el nombre del cliente ni del centro.
4. **Sin información útil impresa.** No imprima en la placa el identificador ni claves. El número visible, si lo hay, es solo una referencia de inventario sin valor criptográfico.
5. **Sellado.** Selle el perímetro con adhesivo o silicona para que no entre un utensilio. Aplique un precinto o sello de seguridad con número de serie sobre el borde, y anote ese número en el registro.
6. **Tornillería antivandálica** en zonas de riesgo, con cabeza que exige herramienta especial **[NV]**.
7. **Protección lógica (la principal).** La seguridad real no está en el plástico. Está en que cada placa tiene una clave diversificada propia y un contador que no puede retroceder, y el servidor rechaza mensajes repetidos o con contador atrasado. Por eso una foto del mensaje o un clon de lectura no basta **[NV]**, a validar con el plan de pruebas.

Qué hacer si alguien arranca una placa o se sospecha de manipulación:

1. No toque lo que quede. Haga una foto del punto y de los restos.
2. El responsable del centro avisa a OpskrOn por el canal de incidencias.
3. OpskrOn revoca el identificador de la placa en el servidor, de modo que cualquier lectura posterior se rechace. Esto debe hacerse antes de colocar la sustitución.
4. Se revisa el registro de eventos de esa placa en la ventana previa al incidente, para detectar lecturas anómalas **[NV]**.
5. Se programa la sustitución (apartado 8) con una placa nueva, nunca reutilizando la dañada.

## 5. Provisión por lotes con la herramienta propia de OpskrOn y lector USB PC/SC

Nota de estado: la herramienta de provisión de OpskrOn todavía no existe. Esta sección describe el flujo funcional y los datos que debe registrar, no su implementación. No se escribe código en este documento.

Regla firme: **no se usan aplicaciones de terceros para escribir, configurar o bloquear las etiquetas.** Ni aplicaciones móviles de programación NFC, ni utilidades del fabricante del lector, ni programas que guarden las claves fuera del sistema de OpskrOn. La provisión se hace únicamente con la herramienta propia de OpskrOn, conectada a la cuenta del tenant, y con un lector USB que cumpla el estándar PC/SC (el sistema operativo lo presenta como lector de tarjetas inteligentes). El equipo de hardware fijará el modelo.

### 5.1 Datos que registra la herramienta

Por cada etiqueta provisionada, la herramienta registra al menos:

| Dato | Descripción |
|---|---|
| Lote | Identificador del lote de provisión y cantidad prevista |
| Identificador de etiqueta | El número único de fábrica del chip (UID) |
| Tenant | Cliente propietario de la etiqueta |
| Centro | Sede donde se instalará |
| Zona | Código de zona del plano (apartado 1) |
| Tipo | Entrada, salida o ronda |
| Clave diversificada | La clave de esa etiqueta, derivada de una clave maestra del tenant y de su UID. La clave en sí no se muestra ni se imprime. Se guarda en el sistema de claves de OpskrOn, no en la herramienta ni en el equipo del instalador |
| Fecha y hora | Del momento de provisión |
| Operario | Instalador que provisionó, con su identidad en OpskrOn |
| Foto de la instalación | Foto del punto con la placa colocada, enlazada al registro |
| Resultado | Correcto, error o bloqueada para revisión |

Los registros de provisión forman parte de la cadena inmutable de OpskrOn (CLAUDE.md, sección 5). Un cambio posterior se hace con un evento nuevo, no editando el anterior.

### 5.2 Flujo funcional

1. **Crear el lote.** El administrador de OpskrOn o del tenant abre un lote y declara cuántas placas, para qué centros y qué tipos. El sistema genera la lista esperada.
2. **Autenticar al operario.** El instalador inicia sesión en la herramienta. Sin sesión no se puede provisionar.
3. **Conectar el lector.** La herramienta detecta el lector USB y lo identifica. Si no lo reconoce, no continúa.
4. **Leer la etiqueta virgen.** El instalador apoya la etiqueta en el lector. La herramienta lee su UID, comprueba que es una etiqueta del tipo esperado y que no está ya provisionada.
5. **Asignar centro, zona y tipo.** El instalador elige de la lista del lote a qué centro, zona y tipo corresponde esa etiqueta.
6. **Configurar.** La herramienta calcula la clave diversificada, la escribe en la etiqueta, activa el mensaje con contador y CMAC y, según decida OpskrOn, protege la configuración contra reescritura **[NV]**. Cada paso se hace con la herramienta de OpskrOn, sin intervención manual de claves.
7. **Verificar.** La herramienta lee la etiqueta como lo haría un móvil, valida el CMAC y el contador, y confirma que el servidor reconoce el UID y lo asocia al centro y zona elegidos.
8. **Registrar.** Se graba el registro de la tabla 5.1. Si algo falla, la etiqueta queda marcada como error y se aparta, sin reutilizarla.
9. **Etiquetar el envase** con la referencia de inventario, y no con claves ni UID completos, y guardar la etiqueta en su bolsa por centro.
10. **En el centro:** tras instalar la placa, el operario hace la foto de la instalación y la asocia al registro. Sin foto, el alta no se cierra.
11. **Cerrar el lote.** El sistema compara lo provisionado con lo esperado y lista faltantes, sobrantes y placas de repuesto.

### 5.3 Etiquetas de repuesto

Provisione por centro al menos una etiqueta de repuesto adicional para cada tipo, ya registrada con estado "en reserva" **[NV]**. La reserva se activa asociándola al centro y zona al sustituir una placa (apartado 8), sin tener que provisionar en campo.

### 5.4 Reglas de seguridad de la provisión

* La provisión se hace preferentemente en la oficina o en un puesto controlado, no en el centro del cliente, y se entregan etiquetas ya provisionadas **[NV]**. Si se hace en el centro, solo con la herramienta autenticada.
* El lector USB no se comparte con otras aplicaciones durante la provisión.
* Las claves nunca salen del sistema de claves de OpskrOn, ni por pantalla, ni en archivos, ni por correo.
* Las etiquetas con error se destruyen físicamente y se anotan como destruidas.

## 6. Prueba de aceptación in situ

La prueba de aceptación completa la redacta otro agente en el plan de pruebas del proyecto. Esta guía no la repite. El instalador remite a ese documento (ver el plan de pruebas de la carpeta paquete_c, referencia exacta por confirmar **[NV]**).

El instalador hace, como mínimo, estas comprobaciones rápidas antes de dar la placa por buena. Son comprobaciones de campo, no sustituyen al plan de pruebas:

1. Toque con un móvil Android con NFC activado. La aplicación abre el centro y la zona correctos.
2. Toque de entrada y toque de salida. El sistema los empareja.
3. Toque sin red. El móvil guarda el evento y lo sincroniza al recuperar conexión.
4. Toque repetido seguido. El contador avanza y el servidor no acepta el mismo mensaje dos veces.
5. Prueba con la cubierta puesta y la placa ya curada, a la distancia y altura reales de uso.
6. Prueba con un segundo móvil de otro modelo **[NV]**.
7. Si hay iPhone en la plantilla, anote que el comportamiento es distinto y de nivel de garantía inferior (docs/MODELO_REPORTE_ACCESO_SEGURO.md, sección 2.7).
8. Foto final y registro del resultado en la herramienta.

Si cualquiera falla, la placa no se entrega y se corrige o sustituye.

## 7. Qué se entrega al cliente y qué registra el instalador

Se entrega al cliente:

* Plano final del centro con las placas marcadas y numeradas.
* Lista de placas instaladas: código de zona, tipo y fecha. Sin claves ni UID completo.
* Fotos de cada instalación.
* Una o más placas de repuesto, ya provisionadas y en reserva, guardadas por el responsable del centro **[NV]**.
* Instrucciones de una página para el personal: dónde tocar, cuándo, qué hacer si el móvil no lee y a quién avisar.
* Procedimiento de incidencias: placa dañada, robada o movida.
* Acta de instalación firmada por el responsable del centro y el instalador.

Registra el instalador (en la herramienta de OpskrOn, no en papel, salvo que no haya red):

* Lote, identificador de etiqueta, centro, zona, tipo, fecha y operario.
* Foto de la instalación y número del precinto.
* Resultado de las comprobaciones del apartado 6.
* Incidencias de la visita (superficie difícil, cambio de ubicación, falta de autorización).
* Número de placas usadas, de repuestos entregados y de etiquetas destruidas.

## 8. Sustitución de una placa dañada o robada y mantenimiento

### 8.1 Sustitución

1. El responsable del centro avisa a OpskrOn y describe el motivo (daño, robo, desprendimiento, sospecha).
2. OpskrOn revoca la placa antigua en el servidor. Desde ese momento, sus lecturas se rechazan.
3. El instalador activa una etiqueta de repuesto (apartado 5.3) o provisiona una nueva con la herramienta, asignándola al mismo centro, zona y tipo.
4. Retire los restos de la placa antigua. Si se recupera, se entrega a OpskrOn para destruirla o inutilizarla.
5. Instale la nueva con las mismas reglas del apartado 3 y 4. Haga foto y registre.
6. Compruebe con las pruebas rápidas del apartado 6.
7. El historial conserva ambas placas con sus fechas. Nunca se reasigna el identificador antiguo.

### 8.2 Mantenimiento periódico

Frecuencia propuesta, a validar en piloto **[NV]**:

* **Mensual, por el responsable del centro:** comprobar a simple vista que la placa está en su sitio, limpia y con la cubierta intacta, y que el precinto no está roto. Hacer un toque de prueba.
* **Trimestral o semestral, por OpskrOn o el instalador:** revisión visual, prueba de lectura, revisión de adhesivo, sellado y precinto, y comparación con la foto original.
* **Anual:** revisión de todos los centros y cambio de placas con desgaste visible.
* **Tras una reforma o pintura del local:** repetir la prueba de aceptación.
* **Alertas del sistema:** OpskrOn vigila placas sin lecturas durante varios días en un centro activo, o con muchas lecturas rechazadas, y las trata como posible daño o manipulación **[NV]**.

## 9. Herramientas y consumibles por centro

Todo en especificación genérica, sin marcas.

Herramientas (por instalador):

* Móvil Android con NFC y la aplicación de OpskrOn, para la prueba.
* Ordenador portátil con la herramienta de provisión y lector USB PC/SC (solo si se provisiona en el centro).
* Taladro a baterías con brocas para obra y para azulejo, y destornilladores, incluido el juego para tornillería antivandálica.
* Nivel pequeño, cinta métrica y lápiz.
* Pistola de silicona o sellador.
* Espátula o rasqueta.
* Cámara del móvil para las fotos y una regla o referencia de tamaño.
* Detector de cables y tuberías si se va a taladrar **[NV]**.
* Escalera de tijera o taburete estable.
* Equipo de protección (apartado 12).

Consumibles por centro (cantidades orientativas **[NV]**):

* 2 a 4 placas o etiquetas provisionadas (entrada, salida y, si procede, rondas) más 1 de repuesto por tipo.
* Cubiertas transparentes a juego, y 1 de repuesto.
* Adhesivo de espuma acrílica doble cara, y adhesivo estructural para superficies lisas.
* Separador antimetal o ferrita, si el centro tiene superficies metálicas.
* Tornillería, tacos y tornillos antivandálicos en acero inoxidable para exterior.
* Silicona o sellador.
* Alcohol isopropílico y paños sin pelusa.
* Precintos de seguridad numerados.
* Bolsas y etiquetas de inventario.
* Hoja de acta y copia del plano.

El coste de material por centro es de 2,4 a 3,2 euros de etiquetas según la gama, a partir de los precios de la Parte 1 **[V]**. Soportes y cubiertas no tienen precio. Esta guía no fija precios.

## 10. Tiempos orientativos

Todos los tiempos son propuestas **[NV]** que se medirán en el piloto.

| Actividad | Centro pequeño | Centro mediano | Centro con exteriores |
|---|---|---|---|
| Visita previa y plano | 20 a 30 min | 45 a 60 min | 60 a 90 min |
| Provisión (si se hace en oficina, por placa) | 2 a 5 min | 2 a 5 min | 2 a 5 min |
| Instalación por placa, con preparación | 10 a 15 min | 10 a 15 min | 20 a 30 min |
| Curado del adhesivo antes de la prueba final | hasta 24 h | hasta 24 h | hasta 24 h |
| Pruebas y registro | 10 a 15 min | 20 a 30 min | 30 a 45 min |
| Entrega y acta | 10 min | 15 min | 15 min |
| **Total de instalación en sitio** | **45 a 60 min** | **1,5 a 2,5 h** | **2,5 a 4 h** |

Estos tiempos prevalecen sobre el criterio CA-14 del plan de pruebas. CA-14 pide colocar y verificar cada placa en 15 minutos o menos y terminar un centro pequeño en 60 minutos o menos en sitio. El valor anterior de 15 minutos por centro no era compatible con esta tabla.

## 11. Variantes por tamaño de centro

* **Centro pequeño (un acceso, pocos trabajadores, sin rondas).** Dos placas: entrada y salida, juntas junto a la puerta, separadas al menos 30 cm [NV]. Una reserva. Un solo toque de prueba por placa. Es el caso objetivo del modelo C.
* **Centro mediano (varios accesos o plantas, rondas).** Una placa de entrada y una de salida por cada acceso de personal, y una de ronda por zona definida en el contrato. Se numeran las zonas en el plano. Una reserva por tipo. Más tiempo de prueba y revisión del emparejamiento entre entradas y salidas de distintos accesos.
* **Centro con exteriores.** Si es posible, mantenga entrada y salida dentro del local y use placas exteriores solo para zonas que lo exijan. Las placas exteriores llevan cubierta sellada, tornillería inoxidable antivandálica y un grado de protección adecuado a la intemperie (a fijar por hardware). En exterior, la visibilidad desde fuera es inevitable, de modo que se compensa con una geocerca reciente al enviar el toque y con las reglas de anomalía del servidor (docs/MODELO_REPORTE_ACCESO_SEGURO.md, secciones 2.7 y 7). Revise estas placas con más frecuencia **[NV]**.

Limitación conocida que no cambia por la instalación: un trabajador dentro del centro puede tocar la placa y pasar el mensaje a un compañero que lo envíe desde otro sitio. Se mitiga con la geocerca, la calidad del tiempo y las reglas de anomalía, y no se elimina (docs/MODELO_REPORTE_ACCESO_SEGURO.md, sección 2.7).

## 12. Seguridad laboral básica durante la instalación

La normativa de prevención de riesgos laborales aplicable a trabajos en altura, herramientas y coordinación de actividades empresariales no se ha verificado en esta guía **[NV]**. Estas son pautas básicas de sentido común que el servicio de prevención del instalador debe contrastar.

* Lleve la formación y los equipos de protección que exija su empresa (guantes, gafas de protección al taladrar, calzado adecuado).
* Antes de taladrar, localice cables y tuberías con un detector, o confirme con el responsable del centro dónde pasan. No taladre cerca de cuadros eléctricos.
* Trabaje con escalera de tijera estable y abierta por completo, sobre suelo firme y seco. Las placas van a altura de mano, de modo que no debería hacer falta subir por encima de lo permitido para trabajar en escalera **[NV]**.
* Señalice la zona de trabajo en pasillos y vestíbulos con cono o cartel de suelo mojado si procede, y no bloquee salidas de emergencia ni recorridos de evacuación.
* No instale ni modifique nada en cuadros eléctricos, equipos de seguridad contra incendios ni puertas cortafuegos.
* Use adhesivos, sellador y alcohol con ventilación y lejos de llamas.
* Si el centro es de otra empresa, pida la información de riesgos del centro y respete sus normas de acceso.
* Si detecta amianto, humedad estructural o un riesgo que no reconoce, pare y avise al responsable y a OpskrOn.
* Avise de cualquier accidente al responsable de su empresa y anótelo en la hoja de incidencias.

---

## 13. Lista de imágenes y diagramas necesarios

Una línea cada uno, para quien los produzca. Estado respecto a lo que ya existe: fotografías instalacion_colocacion, kit_instalacion, superficie_metalica, cubierta_antimanipulacion, exterior_poste y uso_toque_placa, y diagramas de montaje por capas, flujo del dato y plano tipo.

### Ya cubierto (revisar que encaje con el texto)

* Fotografía de placa con cubierta instalada junto a una puerta: instalacion_colocacion.
* Fotografía del juego de herramientas y consumibles por centro: kit_instalacion.
* Fotografía de comparación de lectura sobre metal, o de placa sobre metal: superficie_metalica. Falta confirmar que muestre la comparación con y sin separador.
* Fotografía de cubierta y etiqueta antimanipulación: cubierta_antimanipulacion. Falta confirmar que incluya etiqueta destruida y precinto.
* Fotografía de fijación exterior en poste: exterior_poste.
* Fotografía de la prueba de toque con el móvil: uso_toque_placa.
* Cortes de pared con placa, adhesivo y cubierta, y de placa sobre metal con separador: cubiertos por el diagrama de montaje por capas.
* Esquema general móvil, placa, aplicación, servidor y registro: cubierto por el diagrama de flujo del dato.
* Plano tipo de centro con placas de entrada y salida: cubierto por el plano tipo. Falta la versión de centro mediano con rondas.

### Falta producir

1. Plano tipo de centro mediano con varios accesos y placas de ronda numeradas.
2. Diagrama de alturas con la franja de 0,80 a 1,20 m, figura de pie y en silla de ruedas.
3. Diagrama del espacio libre recomendado frente a la placa y de la distancia mínima a rincones (35 cm) [NV].
4. Esquema de lo que se ve desde la calle: punto interior frente a punto expuesto.
5. Dibujos de fijación sobre azulejo (evitando juntas), cristal (cara interior) y madera (tornillo avellanado).
6. Fotografía de etiqueta destructible rota y de precinto numerado, si cubierta_antimanipulacion no los incluye.
7. Fotografía de tornillería antivandálica y su herramienta.
8. Diagrama de flujo de qué hacer si arrancan una placa.
9. Maqueta de pantalla de la herramienta de provisión con el lote y la lista esperada.
10. Fotografía del puesto de provisión con ordenador, lector USB PC/SC y bolsa de etiquetas.
11. Diagrama de flujo de la provisión por lotes en once pasos (apartado 5.2).
12. Tabla visual de los datos registrados por placa.
13. Fotografía correcta e incorrecta de la foto de instalación.
14. Diagrama de emparejamiento entrada y salida con alerta por entrada sin salida.
15. Pictograma de placa NFC para señalización discreta.
16. Hoja de una página de instrucciones para el personal, maquetada para imprimir.
17. Modelo de acta de instalación con firmas.
18. Iconos de seguridad laboral.
19. Lámina comparativa de las tres variantes (pequeño, mediano, exterior).

---

## Lista de comprobación imprimible

Centro: ____________________  Fecha: ____________  Instalador: ____________________  Lote: ____________

**Antes de ir (visita previa)**

- [ ] Plano o croquis del centro con puntos numerados
- [ ] Superficie y presencia de metal anotadas en cada punto
- [ ] Fotos de cada punto con referencia de tamaño
- [ ] Autorización escrita del cliente para taladrar o pegar
- [ ] Cobertura móvil comprobada
- [ ] Persona de contacto y horario de obras confirmados

**Material**

- [ ] Placas provisionadas con su lote verificado contra la lista
- [ ] Placas de repuesto por tipo, con estado "en reserva"
- [ ] Cubiertas transparentes
- [ ] Adhesivos, separador antimetal y tornillería según superficie
- [ ] Silicona, alcohol y paños
- [ ] Precintos numerados
- [ ] Herramientas, escalera y detector de cables
- [ ] Equipo de protección personal
- [ ] Acta, plano y hoja de instrucciones impresos

**Colocación**

- [ ] Punto dentro del local y no visible desde fuera
- [ ] Centro de la placa entre 0,80 y 1,20 m del suelo
- [ ] Espacio libre frente a la placa y 35 cm como mínimo a rincones
- [ ] Entrada y salida separadas al menos 30 cm [NV]
- [ ] Una placa de ronda por zona, si el contrato lo exige
- [ ] Superficie limpia y desengrasada
- [ ] Separador antimetal si hay metal detrás
- [ ] Fijación según la tabla de superficies
- [ ] Cubierta puesta y perímetro sellado
- [ ] Precinto colocado y su número anotado

**Provisión y registro**

- [ ] Se usó solo la herramienta propia de OpskrOn, sin aplicaciones de terceros
- [ ] Registrados lote, identificador de etiqueta, centro, zona, tipo, fecha y operario
- [ ] Foto de la instalación enlazada al registro
- [ ] Etiquetas con error apartadas y marcadas como destruidas

**Prueba en el sitio**

- [ ] Toque correcto abre el centro y la zona esperados
- [ ] Toque de entrada y de salida emparejados
- [ ] Toque sin red guardado y sincronizado después
- [ ] Segundo toque seguido no se acepta como repetido
- [ ] Prueba con la cubierta puesta y con segundo móvil
- [ ] Pruebas del plan de pruebas realizadas o programadas

**Entrega**

- [ ] Plano final y lista de placas entregados
- [ ] Fotos entregadas
- [ ] Placas de repuesto entregadas y su custodia anotada
- [ ] Instrucciones de una página entregadas al personal
- [ ] Procedimiento de incidencias explicado
- [ ] Acta firmada por el responsable y el instalador

**Seguridad y cierre**

- [ ] Zona señalizada y salidas de emergencia libres
- [ ] No se tocó ningún cuadro eléctrico ni equipo contra incendios
- [ ] Herramientas y restos recogidos
- [ ] Incidencias anotadas

Firma del instalador: ____________________  Firma del responsable del centro: ____________________

---

## Fuentes citadas

* DB SUA con comentarios del Ministerio de Fomento (diciembre de 2019), SUA 9 apartado 1.2.8 y Anejo A, leído el 2026-11-21 **[V]**: https://www.codigotecnico.org/pdf/Documentos/SUA/DBcomAnteriores/DccSUA_20191220-limpio.pdf
* Glosario CTE DB SUA vía Normatia, fuente secundaria ya sustituida por la anterior: https://normatia.com/es/normativa/cte-db-sua/2022/anejo-a-terminologia/
* Código de accesibilidad de Cataluña, anexo 3f, vía Iberley **[R]**: https://www.iberley.es/legislacion/anexo-3f-codigo-accesibilidad-cataluna
* Documento técnico de accesibilidad de la Junta de Andalucía, abril 2012 (mencionado en la búsqueda, rango 0,70 a 1,20 m para mecanismos de descarga de aseos, no usado en la guía) **[R]**: https://www.juntadeandalucia.es/export/drupaljda/Documento_Tecnico_Accesibilidad_Abril_2012.pdf
* Separador de ferrita en etiquetas sobre metal, información de un fabricante de inlays **[R]**: https://rfid.averydennison.com/en/home/product-finder/block-on-metal.html
* Modelo interno: /home/user/Kanten-Ops/docs/MODELO_REPORTE_ACCESO_SEGURO.md, secciones 2.7 y 7, y /home/user/Kanten-Ops/CLAUDE.md.

Pendientes de verificación antes de publicar: versión vigente del DB SUA posterior a 2019, documentos AN11276, AN12339 y AN13219 de NXP (no descargables con curl), norma autonómica de cada comunidad donde se instale, y normativa de prevención de riesgos laborales para trabajos en altura y coordinación de actividades.
