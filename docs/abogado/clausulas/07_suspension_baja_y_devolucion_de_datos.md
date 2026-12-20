# Cláusula 7. Suspensión y baja del servicio y devolución de los datos

Versión 0.1, 19 de diciembre de 2026. **Borrador para revisión del abogado. No es asesoramiento legal.** Marcas V, R y NV como en `README.md`.

## 1. Finalidad

Decir cuándo puede OpskrOn suspender o terminar el servicio, qué se apaga y qué nunca se apaga, cómo recupera la empresa sus datos y cuándo se borran. Para un software de registro de jornada hay una restricción propia: si el proveedor corta el acceso por impago, la empresa puede quedarse sin poder fichar y sin el registro que la ley le exige mantener cuatro años. El propietario ya decidió que ni los datos ni los accesos se bloquean nunca (D-088), y esa decisión debe quedar reflejada en el contrato.

## 2. Qué hace el producto hoy y qué ha decidido el propietario

* Los Términos dicen: la empresa puede dejar de usar la aplicación en cualquier momento, sin permanencia y sin costes de salida, con el preaviso que fije el contrato y que nunca será superior a dos meses (D-119; texto cambiado el 20-12-2026, pregunta N104); OpskrOn puede suspender una cuenta que incumpla los términos o que ponga en riesgo la seguridad de otras; los datos son de la empresa, que puede exportarlos en cualquier momento; al terminar la relación, OpskrOn conserva los datos el plazo que fije la ley o el contrato y después los borra (`sitio/src/lib/legal.ts`, secciones «Terminación» y «Datos de la empresa cliente») [V en el código].
* D-088 y D-089: el vencimiento de la prueba o la baja del pago **nunca borra ni oculta datos y nunca cierra sesiones**; solo apaga los módulos de pago y deja el libro intacto; en el modo gratuito, el fichaje básico es gratuito para todo el equipo [R, órdenes del propietario del 19-12-2026; NV la implantación: la base de datos y el cobro todavía no la aplican].
* Anexo IV de la plantilla 03: devolución en [30] días desde la petición, en formato estructurado y de lectura mecánica con huella que permita verificar la integridad; borrado de sistemas activos en [30] días tras la confirmación por escrito; copias de seguridad purgadas en [90] días; certificado escrito de la supresión; el registro de jornada se devuelve al responsable, que garantiza su conservación cuatro años [R, plantilla 03].
* El modo gratuito conserva los datos «sin borrar nunca», que es una pregunta abierta (N83): ¿es defendible sin plazo máximo?
* Existe una función de exportación de los propios registros por persona y por empresa [V en `CAPACIDADES_A_REVISAR.md`, fila 2].

## 3. Cómo lo hacen otros

| Proveedor | Suspensión | Baja y datos | Fuente | Marca |
|---|---|---|---|---|
| Zendesk | Puede limitar o suspender por riesgo de seguridad, incumplimiento de la ley, honorarios con 30 o más días de retraso o necesidad de evitar un daño material; intentará avisar antes; la suspensión puede incluir desactivar agentes o datos (7.5). Resolución por incumplimiento sin subsanar en 30 días o por insolvencia (7.3) | Exportación durante el plazo y 30 días después; borra el servicio según su política (3.4, 7.4). Reembolso del prepago restante si el cliente termina por causa (7.4) | https://www.zendesk.com/company/agreements-and-terms/main-services-agreement/ | V |
| Factorial | Tras 30 días naturales de impago, suspensión o bloqueo; acceso restringido hasta confirmar el pago (8.5). Bloqueo temporal de cuentas con credenciales comprometidas (4.5) y suspensión por uso contrario a las condiciones (6.4) | Baja desde la plataforma; el cliente descarga sus documentos antes de la fecha efectiva; sin reembolso (15.4 y 15.6). A los 30 días, datos bloqueados un año y luego destruidos (10.5). Aviso de no renovación de 15 o 30 días (15.3) | https://factorial.es/terminos-condiciones | V |
| Sesame | Se reserva suspender si el cliente no paga y reclamar lo debido (4). Suspensión o terminación inmediata sin aviso ni reembolso por fraude o uso ilícito (6). Suspensión de cuentas de usuarios con aviso al cliente (8). Suspensión por mal uso con aviso previo salvo gravedad (15) | Cuenta bloqueada un mes y luego borrada sin aviso (7). Copia de la base de datos en formato técnico estándar pedida en el primer mes (15). Sin reembolso; factura lo debido por el año en curso (15). Aviso de baja de 30 días antes de la siguiente factura (5) | https://legal.sesamehr.com/wp-content/uploads/2026/07/EN-General-Terms-and-Conditions_Updated.docx.pdf | V |
| Kenjo | Por impago persistente, infracciones graves o riesgo para la seguridad, con aviso sin demora; levanta el bloqueo si cesa el motivo; resolución extraordinaria si dura más de cuatro semanas por culpa del cliente (8.1 y 8.2). Resolución sin preaviso tras recordatorio y plazo de gracia (12.3) | Periodo de transición obligatorio de 30 días con asistencia para exportar a otro proveedor, en formato estructurado y de lectura mecánica; no elimina datos antes; elimina después salvo obligación legal; sin derecho de retención ni embargo sobre datos (6.2 y 6.3). Plazos iniciales de 12, 24, 36, 48 o 60 meses y renovación de 12 meses con 8 semanas de aviso (12.1 y 12.2) | https://hr.kenjo.io/hubfs/offer/gtc/hp/Kenjo_ES_CGC_current.pdf | V |
| Deputy | Suspensión inmediata por riesgo a la seguridad, con aviso razonable (3.5); por impago, con al menos 10 días de preaviso (5.4) | Pedir exportación 30 días antes de la baja o expiración; si no, puede borrar; devuelve en el formato que elija (2.3 y 11.5). Renovación automática con 30 días de aviso (11.2) | https://www.deputy.com/terms/subscription-agreement | V |
| Toggl | Más de 6 días de retraso en el pago; workspaces inactivos con un mes de aviso (6.7). Cierre por el proveedor con un mes de aviso (19.5) y 14 días para subsanar (19.6) | Datos pueden borrarse o no estar disponibles tras la terminación (21.1.c); datos de organización cerrada pueden borrarse salvo obligación legal (12.3). Sin reembolso (7.5); desistimiento de 14 días para consumidores que lo acrediten (20) | https://toggl.com/legal/terms/ | V |
| Stripe | No consta | Al terminar el cliente elige borrar o devolver los datos (3.1.h) | https://stripe.com/legal/dpa | V |

**Qué se aprende.** Primero, los plazos de suspensión por impago leídos van de 6 días (Toggl) a 30 días (Zendesk y Factorial), con aviso previo de 10 días en Deputy y de 4 semanas hasta la resolución en Kenjo. Segundo, **Kenjo es el único de los leídos que garantiza por contrato un periodo de transición de 30 días con asistencia y sin borrar antes**; es el modelo más parecido a lo que debe ofrecer OpskrOn, y encaja con el compromiso del anexo IV. Tercero, nadie leído distingue expresamente un registro legal de jornada de un dato cualquiera: el requisito de que la jornada pueda seguir registrándose y conservándose es específico del producto de OpskrOn y debe escribirse. Cuarto, **todos** los proveedores leídos tratan el prepago como no reembolsable salvo por causa; eso interactúa con la cláusula 8.

## 4. Textos alternativos

### Versión A. Protectora de OpskrOn

> **Suspensión.** OpskrOn podrá suspender el Servicio, en todo o en parte, si (a) la Empresa deja de pagar [quince] días después de la fecha de vencimiento y no regulariza en [cinco] días tras el aviso, (b) el uso de la Empresa pone en riesgo la seguridad o la integridad del Servicio o de otros clientes, o (c) lo exige la ley o una autoridad. OpskrOn avisará a la Empresa antes de suspender, salvo que el riesgo lo impida.
>
> **Efectos.** La suspensión no extingue las obligaciones de pago. OpskrOn no responde de los daños derivados de una suspensión conforme a esta cláusula.
>
> **Baja.** Terminado el contrato por cualquier causa, la Empresa podrá solicitar una copia de sus datos en los [treinta] días siguientes. Pasado ese plazo, OpskrOn podrá suprimirlos, salvo los que la ley obligue a conservar bloqueados. No se reembolsará ninguna cantidad pagada.

**Riesgo que cubre.** Protege el cobro y la seguridad. **Riesgo que deja.** Contradice la decisión D-088 del propietario si la suspensión «en todo o en parte» puede cerrar el fichaje; y una empresa a la que se suspende el registro de jornada podría reclamar los daños de una infracción laboral, que la cláusula intenta excluir pero que un juez puede no aceptar. Es la versión que más se parece a los competidores y la que menos encaja con la promesa de producto.

### Versión B. Equilibrada

> **Lo que nunca se suspende.** OpskrOn no suspenderá ni borrará, por impago o por fin de prueba, (a) los datos de la Empresa, (b) el acceso de la Empresa y de sus personas usuarias a los registros propios, ni (c) el fichaje básico de su plantilla [según el plan Gratis]. La suspensión por impago afecta solo a los módulos de pago y a la parte de la cuenta que no sea necesaria para registrar y consultar la jornada.
>
> **Suspensión por impago.** Si la Empresa deja de pagar [treinta] días después del vencimiento, OpskrOn le avisará por escrito y, transcurridos [diez] días, podrá pasar la cuenta al modo gratuito. La Empresa podrá reactivar los módulos con el pago de lo debido.
>
> **Suspensión por seguridad o ilegalidad.** OpskrOn podrá suspender el acceso de una persona o de una cuenta cuando exista riesgo para la seguridad o una orden de autoridad, informando a la Empresa sin demora y levantando la suspensión cuando el motivo cese.
>
> **Baja.** A la baja, OpskrOn mantendrá la cuenta en modo lectura y exportación durante [sesenta] días, sin borrar datos y con asistencia razonable para la exportación a otro proveedor, en un formato estructurado y de lectura mecánica con la huella de verificación del libro. La Empresa podrá pedir la devolución del libro y de la herramienta de verificación. Confirmada la recepción, OpskrOn suprimirá los datos de los sistemas activos en [treinta] días y de las copias en [noventa], salvo los que la ley o el contrato obliguen a conservar bloqueados, y entregará certificado. El registro de jornada se devuelve a la Empresa, que es responsable de conservarlo.

**Riesgo que cubre.** Es coherente con D-088, protege a la empresa del incumplimiento laboral por falta de registro y se alinea con el mejor modelo leído (Kenjo). **Riesgo que deja.** Pierde palanca de cobro: el cliente que no paga sigue fichando gratis, con el coste de infraestructura para OpskrOn (el plan Gratis tiene topes de uso justo, D-094, que hoy no aplica la base de datos). La obligación de mantener datos sin borrar entra en tensión con el principio de limitación del plazo (N83).

### Versión C. Favorable al cliente

> Igual que B con estos cambios: la suspensión por impago requiere [sesenta] días de retraso y dos avisos; nada de lo que la Empresa pueda necesitar para acreditar su jornada se suspende nunca; la transición tras la baja es de [noventa] días con migración asistida gratuita a un formato estándar y a otro proveedor que designe; OpskrOn reembolsa la parte del prepago correspondiente al tiempo no consumido cuando la baja es por su causa; y si OpskrOn suspende indebidamente, indemniza los daños directos con el tope del contrato.

**Riesgo que cubre.** Es la más fácil de aceptar para un cliente grande o público. **Riesgo que deja.** Aumenta el tiempo en que OpskrOn presta servicio sin cobrar. Con un solo fundador y sin capital, el coste de infraestructura de una cola larga de clientes morosos no es trivial (NV).

## 5. Orientación provisional del equipo

La versión B, porque es la única coherente con la decisión del propietario de no cortar datos ni accesos. Es una propuesta del equipo que debe confirmar el propietario, porque afecta al cobro. Hay que fijar el plazo máximo de conservación del modo gratuito (N83) para que «nunca se borra» no se convierta en una conservación indefinida difícil de defender.

## 6. Preguntas para el abogado

1. **N83.** ¿Es defendible conservar sin límite de tiempo los datos de una empresa «durmiente» del plan Gratis? ¿Qué plazo máximo y qué aviso deben fijarse?
2. ¿Puede OpskrOn suspender módulos de pago y mantener datos y fichaje básico sin que eso se entienda como una renuncia al cobro o como una obligación de seguir prestando el servicio gratis?
3. ¿Qué plazo de aviso y de gracia es razonable antes de pasar a modo gratuito por impago en un contrato entre profesionales? ¿Y con autónomos o consumidores (N91)?
4. ¿Debe el contrato fijar una obligación de OpskrOn de entregar los datos en un formato concreto y de asistir en la migración, y quién asume el coste?
5. **M7.** ¿Quién conserva el registro de jornada durante los cuatro años posteriores a la baja y cómo se acredita la entrega?
6. ¿Es lícita la cláusula de sin reembolso del prepago cuando OpskrOn suspende o termina por su causa? Ver cláusula 8.
7. ¿Qué responsabilidad asumen las partes si una orden de autoridad obliga a suspender una cuenta?

## 7. Lo que no se pudo comprobar

La implantación de D-088 y D-089 no está en la base de datos (D-PRE-19, `cobro.politica_gratis`), de modo que lo que el contrato prometa del modo gratuito aún no existe como función. Las condiciones de Factorial y Toggl se leyeron en parte (ver `README.md`). No se leyeron los acuerdos de tratamiento de ningún proveedor, que es donde suele estar la devolución de datos personales.
