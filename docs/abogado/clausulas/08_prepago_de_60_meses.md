# Cláusula 8. Prepago de 60 meses con precio congelado, devolución y continuidad

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

El propietario pidió una licencia «sin pagos recurrentes». El modelo propuesto (`docs/negocio/MODELO_HARDWARE_Y_LICENCIAS.md`, sección 7, propuesta del equipo, D-106) es una licencia de uso de 60 meses que se paga una vez, a 42 mensualidades de precio de lista (un 30 por ciento de descuento), con el plan y el número de trabajadores fijados por contrato y el precio por trabajador congelado durante el plazo. La cláusula debe resolver cuatro cosas: qué se compra exactamente (uso de un servicio, no propiedad del software), qué ocurre con el dinero no consumido si algo termina antes de tiempo, qué hace OpskrOn si deja de prestar el servicio o desaparece, y cómo puede anunciarse sin inducir a error («sin pagos recurrentes» es una afirmación comercial, no una descripción jurídica).

## 2. Qué dice la propuesta

* Fórmula: `pago único = 42 × precio mensual de lista × trabajadores del cupo`. Ejemplo del documento: 60 trabajadores en el plan Profesional pagan 42 × 3,20 × 60 = 8.064 euros una sola vez por cinco años; la suscripción mensual a precio de lista costaría 11.520 euros en el mismo plazo [R, cálculo del equipo; NV el descuento y el coste variable, propuestas].
* El cupo y el plan quedan fijados; los trabajadores adicionales se cobran al precio de lista vigente, prorrateado; el plazo de 60 meses incluye las actualizaciones, también las legales.
* Si OpskrOn termina el servicio por su iniciativa, devuelve el prorrateo de los meses no consumidos. «Se propone una cláusula de continuidad, que incluya la entrega de los datos y un plazo de aviso» y ambas «se redactan con el abogado antes del primer contrato» [R, sección 7, «Garantías del prepago»].
* Qué no se promete: no es propiedad del software, no hay código fuente ni instalación propia (`MODELO_HARDWARE_Y_LICENCIAS.md`, «Qué no se promete»).
* El tratamiento fiscal del ingreso del prepago y de la factura lo decide la gestoría (`MODELO_HARDWARE_Y_LICENCIAS.md`, sección 10).
* Los precios actuales del sitio ofrecen una trienal con un 25 por ciento de descuento sobre doce meses pagada en un único pago (`sitio/src/lib/legal.ts`, «Planes, precios y pagos») [V en el código].

## 3. Cómo lo hacen otros

| Proveedor | Plazo largo y descuento | Reembolso o continuidad | Fuente | Marca |
|---|---|---|---|---|
| Kenjo | Plazo inicial de 12, 24, 36, 48 o 60 meses según la oferta (12.1); descuento por pago anticipado del 10 por ciento si es anual y del 20 por ciento si es bienal (10.4.c); los descuentos de negociación caducan en las prórrogas (10.4.d); renovación de 12 meses con aviso de 8 semanas (12.2); la cuota se factura al inicio del periodo (10.2); el cliente que baja empleados activos paga la cuota mínima pactada (10.3) | Derecho especial de resolución con reembolso proporcional si una actualización perjudica de forma considerable los intereses del cliente (3.5); periodo de transición de 30 días tras la terminación (6.2) | https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V |
| Zendesk | Cargos no cancelables ni reembolsables salvo lo previsto (4.2) | Reembolso proporcional si una actualización reduce materialmente la funcionalidad sin alternativa razonable (1.6); reembolso del prepago restante si el cliente termina por incumplimiento (7.4); reembolso si falla la garantía de funcionamiento (8.2) o si termina por una reclamación de propiedad intelectual (9.1.c) | https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V |
| Factorial | Renovación automática por el mismo periodo (15.1); preaviso de 15 o 30 días (15.3); si se rescinde antes de que acabe un descuento, puede cobrar la diferencia con el precio normal (8.10) | Sin reembolso (15.4 y 15.6); cambio de precio con 45 o 60 días de aviso, con oposición por escrito (8.5) | https://factorial.es/terminos-condiciones | V |
| Sesame | Cambio de precio con 60 días de aviso y derecho a cancelar con 30 (4); sin reembolso ni crédito por reducir usuarios (4) | Sin reembolso al terminar; factura lo debido por el resto del año (5 y 15) | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| Deputy | Renovación automática con 30 días de aviso (11.2) | Reembolso de prepagos principalmente si termina por incumplimiento (11.4) | https://www.deputy.com/terms/subscription-agreement | V |
| UNCITRAL | La cláusula de terminación por insolvencia es frecuente pero las normas imperativas del derecho concursal pueden dejarla sin efecto; el contrato puede prever mecanismos de recuperación de datos si el proveedor entra en insolvencia, como la entrega del código fuente o la custodia de claves | https://uncitral.un.org/en/cloud/term%20and%20termination | R |
| Depósito de código en SaaS | Los textos especializados señalan que el depósito de código solo no basta si no incluye infraestructura y despliegue; la protección real depende de una verificación que cubra la continuidad | https://www.lewissilkin.com/insights/2024/10/28/software-escrow-why-bother-and-what-about-saas-and-escrow; https://oziellaw.ca/escrow-saas-agreements/ | R |
| Guías contables y de SaaS | Una guía de cierre de un SaaS dice que, en planes anuales y plurianuales, se reembolsan los meses no consumidos de forma proporcional desde el cierre; otra fuente, de opinión, desaconseja los reembolsos en los plurianuales pagados por adelantado | https://beancount.io/blog/2026/11/08/shutting-down-saas-deferred-revenue-refund-obligation-guide; https://www.saastr.com/should-we-allow-refunds-in-a-multi-year-saas-contract-paid-upfront | R |

**Qué se aprende.** Primero, un plazo de hasta 60 meses con descuento por pago anticipado existe en el mercado (Kenjo), aunque sus descuentos son mucho menores (del 10 al 20 por ciento) que el 30 por ciento que se propone. Segundo, el estándar leído es que el prepago no se devuelve, salvo que el proveedor incumpla, retire funcionalidad o termine por su causa: es la base de lo que la propuesta ya ofrece (devolución si OpskrOn termina por su iniciativa) y la que hay que redactar con cuidado. Tercero, ninguno de los proveedores leídos ofrece una cláusula de continuidad por insolvencia o cese; es un terreno donde OpskrOn puede diferenciarse, pero donde asume un compromiso que hoy no puede respaldar con capital. Cuarto, el descuento propuesto (30 por ciento) está muy por encima del de Kenjo (20 por ciento por pagar dos años por adelantado); es una decisión comercial del propietario que hay que ver con la gestoría y con el abogado, porque un descuento excesivo puede confundir el precio con una oferta engañosa si no se explica.

## 4. Textos alternativos

### Versión A. Protectora de OpskrOn

> **Objeto.** La Empresa adquiere una licencia de uso del Servicio, con el plan y el número de personas trabajadoras activas indicados en la oferta, durante [sesenta] meses desde el [inicio de la prestación]. El precio, que se paga íntegro por adelantado, es el indicado en la oferta. Durante el plazo, el precio por persona trabajadora activa del cupo no variará; las personas adicionales se cobran al precio de lista vigente, prorrateado.
>
> **Naturaleza.** La licencia es de uso del Servicio alojado. No transmite la propiedad del software, no incluye código fuente ni instalación propia.
>
> **Sin reembolso.** El precio pagado no es reembolsable, ni siquiera parcialmente, salvo que OpskrOn incumpla gravemente el contrato y no lo subsane en [treinta] días, caso en que devolverá la parte proporcional de los meses completos no consumidos. Si OpskrOn decide dejar de prestar el Servicio, lo comunicará con [seis] meses de antelación y devolverá la parte proporcional no consumida.
>
> **Continuidad.** En caso de cese del Servicio, OpskrOn entregará a la Empresa una copia completa de sus datos en un formato estructurado y de lectura mecánica en los [treinta] días siguientes a la comunicación del cese.

**Riesgo que cubre.** Limita las devoluciones a causas tasadas y mantiene el flujo de caja. **Riesgo que deja.** La devolución solo cuando el incumplimiento es grave y no subsanado deja desprotegido al cliente por una causa de cese ajena a su control, y es lo que más preocupa en un prepago de cinco años a un proveedor sin músculo. Un juez puede considerar que la devolución parcial en caso de cese es insuficiente si el cliente no tiene alternativa real. «Sin pagos recurrentes» no debe anunciarse sin aclarar que el cupo, el plazo y la devolución son condiciones del contrato.

### Versión B. Equilibrada

> **Objeto y precio congelado.** Igual que A.
>
> **Devolución.** OpskrOn devolverá, en [treinta] días y por la parte proporcional de los meses completos no consumidos, el precio pagado cuando (a) OpskrOn resuelva el contrato o deje de prestar el Servicio por cualquier causa que no sea un incumplimiento de la Empresa, (b) la Empresa resuelva por incumplimiento de OpskrOn no subsanado en [treinta] días, o (c) un cambio del Servicio reduzca de forma sustancial sus funciones sin alternativa equivalente y la Empresa resuelva en [sesenta] días desde el aviso. La Empresa que resuelva por su propia decisión no tiene derecho a devolución [opcional: salvo una reducción del cupo al inicio de cada año].
>
> **Continuidad.** OpskrOn avisará de un posible cese con [seis] meses de antelación, entregará a la Empresa durante ese plazo copias periódicas de sus datos y del libro de eventos en formato abierto y la herramienta de verificación, y mantendrá el Servicio en modo lectura y exportación otros [noventa] días. Si OpskrOn entrara en concurso, la Empresa podrá exportar sus datos en cualquier momento y OpskrOn adoptará las medidas razonables para permitirlo.
>
> **Información.** OpskrOn explicará en la oferta que el pago único cubre un plazo cerrado, con un cupo y un plan fijos, y que no se trata de una licencia perpetua.

**Riesgo que cubre.** Es la redacción más defendible ante un cliente profesional y la que cumple lo que dice la propuesta («devuelve el prorrateo si OpskrOn termina»). **Riesgo que deja.** Mientras OpskrOn no tenga capital ni seguro, la devolución prometida es un crédito del cliente frente a una sociedad que puede ser insolvente (NV, para el abogado). La obligación de entregar copias periódicas de datos añade un coste operativo.

### Versión C. Favorable al cliente

> Igual que B con estas diferencias: la Empresa puede resolver el contrato una vez transcurridos [veinticuatro] meses, con un aviso de [tres] meses, recuperando la parte proporcional del precio no consumido menos un [diez] por ciento de gastos de gestión; las personas trabajadoras adicionales mantienen el precio congelado de su tramo durante el plazo; y OpskrOn garantiza la devolución con un seguro de caución o con una cuenta separada por la parte del precio no consumido, o con un depósito del código y de la infraestructura de despliegue en un tercero independiente que se libere al cliente si OpskrOn cesa o entra en concurso.

**Riesgo que cubre.** Resuelve la objeción más fuerte a un prepago largo: qué pasa si el proveedor desaparece. **Riesgo que deja.** La cuenta separada o el seguro de caución cuestan dinero y congelan caja que OpskrOn no tiene. El depósito de código y de infraestructura es un proyecto en sí mismo y exige que el modelo de producto (alojado en servicios de terceros) sea transferible (NV).

## 5. Orientación provisional del equipo

La versión B, y ofrecerla solo cuando haya sociedad constituida y un mecanismo que respalde la devolución (seguro de caución, cuenta segregada o aplazar el prepago de 60 meses hasta que OpskrOn tenga capital). El equipo recomienda mostrar el prepago como «pago único por cinco años de uso, con plan y cupo fijados» y no como «licencia sin pagos recurrentes». Esta orientación es provisional y comercial; el propietario decide el negocio y la oferta.

## 6. Preguntas para el abogado

1. **N93.** ¿Es una figura válida el prepago de 60 meses de una licencia de uso de un servicio con precio y cupo congelados? ¿Cómo se califica?
2. ¿Qué ocurre ante el concurso o el cese de OpskrOn? ¿El cliente es un acreedor ordinario por el precio no consumido? ¿Qué mecanismos (seguro de caución, cuenta separada, depósito) son viables y proporcionados para una sociedad pequeña?
3. ¿Cómo debe presentarse «sin pagos recurrentes» en la oferta para no inducir a error? ¿Qué cautelas de lenguaje exige la publicidad (N96)?
4. ¿Puede excluirse totalmente el reembolso cuando la Empresa resuelve por voluntad propia, o hay un mínimo legal imperativo, sobre todo con autónomos o consumidores (N91)? ¿Hay desistimiento de 14 días en la contratación a distancia con un autónomo que contrate fuera de su actividad?
5. ¿Es válida la cláusula de precio congelado cuando cambian las exigencias legales (por ejemplo un reglamento de registro de jornada) que obligan a OpskrOn a construir nuevas funciones sin cobrarlas durante cinco años?
6. ¿Cómo se trata el cambio de funciones («una actualización que reduce materialmente la funcionalidad»), como hacen Kenjo y Zendesk, con derecho de resolución y reembolso?
7. ¿Hay obligaciones de información precontractual o de registro (condiciones generales de la contratación, Ley 7/1998, NV) para un contrato tan largo?
8. Cuestión fiscal, para la gestoría y no para el abogado: devengo del IVA y del ingreso en un prepago plurianual.

## 7. Lo que no se pudo comprobar

No se leyó la página de UNCITRAL (403) ni los textos especializados de depósito de código más allá del extracto del buscador. No se verificó qué dice la ley concursal española sobre contratos de tracto sucesivo con prepago. El descuento del 30 por ciento, el coste variable del servicio y la viabilidad económica del prepago son estimaciones del equipo (NV). No se leyó el contrato de ningún proveedor con depósito de código a favor del cliente.
