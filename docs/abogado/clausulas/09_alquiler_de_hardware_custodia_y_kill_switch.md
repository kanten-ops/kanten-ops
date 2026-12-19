# Cláusula 9. Alquiler de hardware con permanencia, custodia, daños y revocación remota

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Regular el alquiler de terminales, tabletas y PDA que OpskrOn mantiene como dueña: duración y permanencia, qué pasa si se rompe, se pierde o se roba, cuánto se paga si no se devuelve, quién es dueño de las claves del equipo y hasta dónde puede llegar la revocación remota (el «Kill Switch») si el cliente no paga o termina el contrato. El modelo es una **propuesta del equipo** para decisión del propietario (D-106); las cifras se ajustan con el abogado.

## 2. Qué propone el modelo y qué hace el producto

* Alquiler con permanencia de 24 o 36 meses. Cuota mensual `1,25 × (C/N + C × 12 % / 12 + C × 10 % / 12 + 2,50)`, redondeada hacia arriba a 0,50 euros: con una tableta de 300 euros sale a 26 euros al mes a 24 meses y a 20,50 euros a 36 meses [R, `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.2; NV costes de ejemplo y márgenes].
* La cuota incluye custodia y propiedad de OpskrOn, acta de entrega, reposición por avería, revocación y borrado remoto de los datos de la aplicación y soporte del equipo. No incluye la instalación ni el software.
* **Valor de rescate** si el equipo no se devuelve: `precio de venta × máx(25 %, 1 − meses cumplidos / 36)`. Una tableta de 390 euros vale 260 euros al mes 12, 130 al mes 24 y 97,50 desde el mes 36 [R, mismo documento].
* No hay opción de compra por defecto; si el propietario quiere ofrecerla, la fórmula es el valor de rescate de ese mes.
* La custodia de las claves la ejerce OpskrOn, que las revoca por defecto al salir el cliente (D-007 y D-078) [R, decisión tomada].
* El Kill Switch actual: el administrador del tenant o el superadministrador revoca un dispositivo con efecto inmediato en el servidor, que rechaza sus peticiones, y ordena el borrado de los datos de la aplicación en cuanto el dispositivo se reconecta; **en un móvil personal solo se borran los datos de la aplicación** (`CLAUDE.md`, sección 5) [V; NV: el borrado nunca se probó en un teléfono real].
* El análisis de propiedad dice que, en alquiler, «OpskrOn necesita un derecho propio e independiente de revocar y borrar ante impago, robo o fin de contrato» y que **borrar más que la aplicación exige gestión remota del equipo, hoy no diseñada** [R, `docs/descubrimiento/K_modelos_de_propiedad.md`, sección 3.3, NV].
* Pérdida y robo: «el cliente responde por la custodia, con acta de entrega, seguro y denuncia en plazo [por definir]» (K, sección 3.3).
* El modelo no considera hoy un depósito ni una fianza.

## 3. Cómo lo hacen otros

| Proveedor | Qué regula | Fuente | Marca |
|---|---|---|---|
| Samsara | El cliente es dueño del título físico del hardware que compra, salvo en pruebas gratuitas (4). El firmware se licencia y no se vende, y esa licencia depende de mantener una suscripción de software válida y funciona con la unidad concreta (4). Cualquiera de las partes puede resolver el pedido si Samsara deja de dar soporte a un modelo sin ofrecer sustituto, y el cliente puede pedir reembolso (5). La garantía y las devoluciones están en otra política | https://samsara.com/legal/samsara-hardware-terms-of-service | V |
| Samsara (política de garantía) | Según un extracto, el hardware de prueba debe llegar a Samsara en 30 días desde el fin de la prueba; si no, puede desactivarlo y cobrar sus costes. No se abrió el documento | https://www.samsara.com/hardware-warranty | R |
| Kisi | Garantía de cinco años sobre hardware fabricado por Kisi, con remedio único de reparación o sustitución a su elección (garantía). Devolución en 30 días con autorización previa, con todos los componentes y en condiciones sustancialmente iguales; el cliente paga el envío de vuelta salvo pacto escrito. Tarifa de reposición de hasta 250 dólares por dispositivo por daño no cubierto. Devolver el hardware no cancela la suscripción ni los pagos. No trata pérdida ni robo ni datos del dispositivo | https://getkisi.com/legal/hardware-policy | V |
| Movistar (terminales de consumo, histórico) | Si el terminal presenta averías, faltan componentes o no se ajusta al modelo entregado, la compañía factura el precio del terminal; la reparación de averías se factura según la cuota mensual del alquiler. Un foro de usuarios indica 15 días para devolver tras la baja y un cargo único de 10 euros si no se devuelve | https://www.movistar.es/rpmm/estaticos/residencial/fijo/lineas-individuales/historico/contrato-alquiler-terminales-hasta-030616.pdf | R |
| Mercado de relojes de fichaje | Alquiler de relojes de UKG por revendedores de 100 a 140 dólares al mes por equipo; ADP de 240 a 260 dólares al mes; contrato de cinco años con soporte y montaje incluidos; casi nunca hay opción de compra y el equipo se devuelve al terminar | Blog de TimeTrex, tal como lo recoge `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 2 (la URL no consta en ese documento) | R aquí (V en el documento de origen para lo que dice la página); NV las cifras |
| Contratos genéricos de alquiler de equipos | En las plantillas leídas, el equipo sigue siendo del arrendador; se devuelve en el mismo estado salvo desgaste normal; no se encontró una fórmula de reposición por pérdida | https://www.legalzoom.com/articles/navigating-an-equipment-lease-agreement | R |
| Hardware como servicio, crítica sectorial | Un artículo del sector de la videovigilancia describe el modelo como de «rehén» cuando el cliente depende del proveedor para seguir usando el equipo. No se pudo abrir (403) | https://ipvm.com/reports/8424 | R |

**Qué se aprende.** Primero, hardware con suscripción es un patrón habitual: Samsara y Kisi venden el equipo y condicionan la utilidad (firmware, funciones) a la suscripción. Eso se parece a las placas y tarjetas que OpskrOn vende pero revoca al salir el cliente. Segundo, ninguno de los proveedores leídos fija un valor de rescate por pérdida: Kisi cobra una tarifa de hasta 250 dólares por daño no cubierto y Movistar el precio del terminal. Una fórmula decreciente como la de OpskrOn es más transparente, pero más detallada de lo que se ve en el mercado y, por tanto, más expuesta a ser discutida como cláusula penal (NV). Tercero, nadie leído combina permanencia larga con salida anticipada gratis; el mercado de relojes usa cinco años. Cuarto, la reputación del modelo es un riesgo comercial: si se percibe como «rehén», conviene un derecho de salida claro.

## 4. Textos alternativos

### Versión A. Protectora de OpskrOn

> **Propiedad y custodia.** Los Equipos alquilados son y seguirán siendo propiedad de OpskrOn. La Empresa los recibe en depósito y custodia, con acta de entrega firmada, los usa solo para el Servicio y en la sede indicada, y los conserva en buen estado. No los transmitirá, gravará ni cederá. OpskrOn podrá inspeccionarlos y recuperarlos.
>
> **Permanencia.** El alquiler tiene una duración mínima de [veinticuatro/treinta y seis] meses. En caso de resolución anticipada por la Empresa o por impago, la Empresa pagará las cuotas pendientes hasta el final de la permanencia.
>
> **Riesgo.** La pérdida, robo, destrucción o daño de un Equipo, salvo desgaste normal, corre a cargo de la Empresa desde la entrega. La Empresa abonará el valor de rescate de la oferta, que es `precio de venta × máx(25 %, 1 − meses cumplidos / 36)`, y avisará a OpskrOn y presentará denuncia en [veinticuatro] horas desde que lo advierta.
>
> **Devolución.** Al terminar el contrato, la Empresa devolverá los Equipos en [diez] días en el lugar que indique OpskrOn; si no lo hace, se cobrará el valor de rescate.
>
> **Revocación.** OpskrOn podrá revocar la identidad de los Equipos y ordenar el borrado de los datos de su aplicación en cualquier momento por impago de [quince] días, pérdida o robo, fin del contrato o riesgo de seguridad, con o sin aviso previo.
>
> **Depósito.** La Empresa entrega un depósito de [dos] cuotas, que se devuelve al terminar si no hay deudas.

**Riesgo que cubre.** Protege el capital inmovilizado, que es el mayor riesgo económico del alquiler (100 tabletas son 30.000 euros fuera de caja, `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.3). **Riesgo que deja.** Cobrar todas las cuotas pendientes más el valor de rescate puede considerarse una cláusula penal desproporcionada o abusiva (NV: el abogado debe revisar si se aplica la facultad moderadora) y puede enfrentarse a la crítica del modelo de «rehén». Una revocación sin aviso sobre un equipo que el cliente necesita para registrar la jornada puede romper el deber de registro de la empresa (cláusula 7). El borrado remoto de datos distintos de los de la aplicación en un equipo con otros usos no está diseñado.

### Versión B. Equilibrada

> **Propiedad y custodia.** Igual que A.
>
> **Permanencia y salida.** El alquiler tiene una duración mínima de [veinticuatro/treinta y seis] meses. Después de [doce] meses, la Empresa podrá resolver con [dos] meses de aviso pagando [el cincuenta por ciento] de las cuotas pendientes, o devolver el Equipo y pagar el valor de rescate si no lo devuelve en buen estado.
>
> **Riesgo y seguro.** El riesgo de pérdida o daño corre a cargo de la Empresa desde la entrega, salvo fuerza mayor y desgaste normal. La cuota incluye la reposición por avería del equipo no causada por mal uso. Si la Empresa contrata el seguro que OpskrOn ofrece por [importe] al mes, la cobertura sustituye al valor de rescate hasta la franquicia.
>
> **Devolución.** Devolución en [treinta] días mediante recogida o envío con etiqueta de OpskrOn, a su cargo. Se aplica el valor de rescate solo si el Equipo no se devuelve en ese plazo tras [dos] requerimientos escritos.
>
> **Revocación remota.** La revocación y el borrado afectan únicamente a las claves del Equipo y a los datos de la aplicación de OpskrOn. Se activan: (a) inmediatamente, si el Equipo se declara perdido o robado, por orden de la Empresa o de OpskrOn; (b) tras [treinta] días de impago y [diez] días desde un aviso escrito; (c) al fin del contrato, con la devolución. La revocación por impago no bloquea el fichaje básico de la plantilla [según la cláusula 7].
>
> **Acta de entrega.** El acta detalla modelo, número de serie, estado, accesorios y fecha, y se firma electrónicamente por la Empresa y por OpskrOn.

**Riesgo que cubre.** Equilibra la protección del capital con salidas razonables y con la cláusula 7, y reduce el riesgo de que la penalización sea moderada por un juez. **Riesgo que deja.** Si el seguro propio no se contrata, OpskrOn asume el riesgo de siniestros no asegurados. La cifra de salida anticipada es una propuesta (NV).

### Versión C. Favorable al cliente

> Igual que B con estas diferencias: la permanencia es de [doce] meses y después se puede resolver con [un] mes de aviso sin penalización; el valor de rescate no puede superar el valor de mercado del Equipo; OpskrOn asume el riesgo de robo si hay denuncia en [cuarenta y ocho] horas; la Empresa tiene opción de compra al valor de rescate de cada mes; la revocación remota nunca afecta a datos del cliente ni a funciones distintas de las del Servicio, y OpskrOn la notifica con [quince] días.

**Riesgo que cubre.** Responde a la objeción de «rehén» y facilita la venta en clientes pequeños. **Riesgo que deja.** La cuota calculada con el modelo del equipo deja de cubrir la reposición y la financiación si el cliente se va a los doce meses; el margen del 25 por ciento se reduce o desaparece (NV).

## 5. Orientación provisional del equipo

La versión B. La decisión de si OpskrOn alquila, vende o ambas es del propietario; el equipo solo ordena las opciones. Antes de cualquier oferta hay que decidir con el abogado si el Kill Switch puede ir más allá de los datos de la aplicación (hoy no está diseñado): si no se diseña la gestión remota del equipo, el contrato no debe prometerla. Hasta tener acta, seguro y valor de rescate revisados, el alquiler no debe publicarse en el sitio.

## 6. Preguntas para el abogado

1. **N94.** ¿Qué naturaleza tiene el contrato (arrendamiento de cosa, arrendamiento de servicios, renting, suministro con servicio)? ¿Cambia algo que la cuota incluya reposición, custodia y soporte?
2. ¿Es defendible el valor de rescate como pago por no devolver el equipo? ¿Es una cláusula penal moderable? ¿Cabe un tope al valor de mercado?
3. ¿Es válida la permanencia de 24 o 36 meses con pago de cuotas pendientes en caso de salida anticipada, entre profesionales y con autónomos o consumidores?
4. ¿Qué debe decir el acta de entrega para que sirva de prueba (modelo, serie, estado, firma electrónica)?
5. **N100 y M6.** ¿Qué información previa y garantía deben darse sobre las claves custodiadas por OpskrOn y sobre la placa que queda inerte al salir el cliente?
6. ¿Qué límites tiene la revocación remota? En un móvil de la persona trabajadora solo se borran los datos de la aplicación (artículo 87 de la LOPDGDD, R). En un equipo alquilado de la empresa, ¿puede OpskrOn ordenar más borrado que el de la aplicación? ¿Qué responsabilidad hay si el borrado impide registrar la jornada o recuperar el bien?
7. **E1.** ¿Quién es productor y poseedor de residuos del equipo en alquiler, y qué dice el contrato sobre devolución y baja (RD 110/2015, R, `docs/estudios_sector`)?
8. ¿Hace falta un seguro específico, un depósito o una reserva de dominio para proteger el capital de OpskrOn, y puede OpskrOn exigir ese seguro?
9. ¿Qué ocurre con el equipo si el cliente entra en concurso? ¿Cómo se acredita que el equipo es de OpskrOn frente a terceros (identificación, inscripción)?

## 7. Lo que no se pudo comprobar

No se leyó la política de garantía y devoluciones de Samsara, solo un extracto de buscador. El artículo de IPVM sobre «Hostage as a Service» no se pudo abrir (403). Los contratos de alquiler de relojes de fichaje no se encontraron en España; la referencia de mercado es estadounidense y viene de un competidor (TimeTrex, R). El gestor remoto del equipo y el borrado más allá de la aplicación no existen (K, sección 3.3, NV). Ningún Kill Switch se probó en un teléfono real.
