# Modelo C de OpskrOn: garantía, soporte, normativa del producto y cumplimiento

Fecha de elaboración: 2026-11-21. Mercado inicial: España, en euros. Diseño pensado para admitir variantes por país en Europa y América.

> **Nota legal.** Este documento no es asesoramiento legal. Es un análisis de trabajo para preparar decisiones de negocio y para orientar la revisión de abogados. Cada afirmación lleva una marca de verificación. Ninguna cifra de garantía, SLA o precio de este texto es una decisión tomada: todo lo marcado **[por definir]** es una propuesta.

## 0. Cómo leer este documento y limitaciones de la verificación

**Marcas de verificación**

* **[V]** Texto leído en una fuente oficial con URL y fecha de consulta (2026-11-21). Ver la aclaración siguiente.
* **[R]** Fuente secundaria (resumen de un tribunal o ministerio recuperado por buscador, despacho, asociación de industria, blog técnico) o documento interno del repositorio. Hay que contrastarlo con el texto oficial.
* **[NV]** No verificada en esta sesión. Procede de conocimiento general o de inferencia, y debe revisarse antes de usarla.

**Cómo se verificó en la revisión del 2026-11-21.** En la primera versión WebFetch no resolvía los sitios oficiales. En esta revisión descargué desde la consola, con curl, el texto consolidado de la API de datos abiertos del BOE (https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/...) y la Directiva 2014/53/UE en español desde EUR-Lex (https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:32014L0053), y la guía de la AEPD en PDF (https://www.aepd.es/guias/la-proteccion-de-datos-en-las-relaciones-laborales.pdf, versión actualizada en diciembre 2025). Todo lo marcado **[V]** lo leí en esas descargas el 2026-11-21. Siguen sin resolver desde esta sesión ec.europa.eu, avance.digital.gob.es, digital.gob.es y laboratorio.aepd.es, de modo que la guía de la Comisión sobre la RED y las preguntas frecuentes del ministerio no se pudieron leer.

**Cambios respecto a la versión anterior (registro de revisión).**

1. Corrección de fondo: el Código de Comercio solo regula la compraventa mercantil, que su artículo 325 define como la compra de cosas muebles *para revenderlas*. Un cliente que compra placas para usar en sus centros no hace una compraventa mercantil, así que el saneamiento por vicios ocultos de los artículos 1484 y siguientes del Código Civil es el marco supletorio correcto, con seis meses desde la entrega (artículo 1490). Los artículos 336 y 342 del Código de Comercio solo valen para compradores que revenden, por ejemplo instaladores o distribuidores. Se corrigieron el resumen, la tabla A.1 y la propuesta A.4.
2. Subidos a [V]: artículo 34.9 del Estatuto de los Trabajadores, artículos 1101, 1102, 1255, 1484, 1485, 1486 y 1490 del Código Civil, artículos 325, 336 y 342 del Código de Comercio, artículos 87 a 91 de la LOPDGDD, artículos 3, 114, 115 bis y ter, 118, 119, 120, 121, 122, 123, 124, 125 y 127 del TRLGDCU, artículos 1 y 2 y anexo I de la Directiva 2014/53/UE, artículos 1, 11, 12 y 13 del Real Decreto 188/2016, artículos 2, 3, 7, 11, 22 y 26 del Real Decreto 110/2015, y los apartados de la guía de la AEPD sobre registro de jornada y geolocalización.
3. Contradicción resuelta: el artículo 34.9 no tiene ninguna modificación posterior a 2019 en el texto consolidado descargado hoy (la nota de modificación solo cita el Real Decreto-ley 8/2019, y la cadena "8/2026" no aparece en el texto del Estatuto). La afirmación de un blog sobre un "Real Decreto-ley 8/2026" queda desmentida para el artículo 34.9. El estado del real decreto de registro digital sigue siendo [R].
4. Matiz nuevo en residuos: la definición de aparato eléctrico y electrónico del artículo 3.a del Real Decreto 110/2015 incluye los que necesitan "campos electromagnéticos" para funcionar, lo que impide descartar que una placa NFC pasiva lo sea. La clasificación sigue abierta.
5. Matiz nuevo en la LOPDGDD: el texto del artículo 87 protege la intimidad en dispositivos "puestos a su disposición por su empleador"; no regula el móvil personal. Esa laguna refuerza la alternativa sin móvil personal.
6. La guía de la AEPD de diciembre 2025 confirma que el registro de jornada no debe usarse para verificar la ubicación, y que la base jurídica es la obligación legal y no el consentimiento.
7. Sigue sin verificar: la posición oficial sobre etiquetas NFC pasivas (la guía de la Comisión sobre la RED no es accesible), la sentencia del Tribunal Supremo de 2021 y la anulación de la guía biométrica de la AEPD (ambas vienen del repositorio), el estado del real decreto de registro digital, la tabla internacional salvo lo ya citado y los SLA de proveedores.

**Pendiente de verificación:** todo lo marcado [R] o [NV] tras esta revisión.

## 1. Resumen ejecutivo

1. **La garantía legal de consumo del TRLGDCU no es el marco de la venta B2B de placas NFC.** Protege a personas físicas que actúan fuera de su actividad profesional y a ciertas entidades sin ánimo de lucro (artículo 3 **[V]**). Una empresa de limpieza que compra placas para sus centros no es consumidora. Hay dos riesgos de borde: un autónomo que compre a título particular y una entidad sin ánimo de lucro como cliente, que sí podría quedar protegida.
2. **Entre empresas rige el contrato y, de forma supletoria, el Código Civil.** El saneamiento por vicios ocultos obliga al vendedor aunque los ignore, salvo pacto en contrario cuando los ignorase (artículos 1484 y 1485 **[V]**), da al comprador la opción de desistir con reembolso de gastos o de rebajar el precio (artículo 1486 **[V]**) y se extingue a los seis meses desde la entrega (artículo 1490 **[V]**). El Código de Comercio solo entra si el comprador compra para revender (artículo 325 **[V]**), y entonces exige reclamar los vicios internos en treinta días (artículo 342 **[V]**). La libertad de pacto del artículo 1255 permite mejorar esos plazos por contrato, pero la responsabilidad por dolo no se puede renunciar (artículo 1102 **[V]**). Por eso OpskrOn necesita una garantía contractual propia, escrita y con procedimiento.
3. **La pieza más delicada del producto es normativa, no de garantía.** Las posiciones sobre si una etiqueta NFC pasiva es "equipo radioeléctrico" no coinciden entre sí **[R]**. El modelo C minimiza el riesgo porque el lector es el móvil del trabajador, que ya trae su propio marcado CE. Si OpskrOn vende lectores USB o terminales de otra marca, esos sí son equipos radioeléctricos y OpskrOn asume obligaciones de importador, distribuidor o, si los vende con su marca, de fabricante **[R]**.
4. **El registro de jornada del artículo 34.9 del Estatuto de los Trabajadores sigue vigente** con conservación de cuatro años y sin modificaciones posteriores a 2019 en el texto consolidado **[V]**. El real decreto de registro digital seguía sin aprobarse a octubre de 2026: el Consejo de Estado emitió un dictamen crítico el 23 de marzo de 2026, el Ministerio de Trabajo declaró a principios de octubre que esperaba llevarlo al Consejo de Ministros ese mes y las fuentes más recientes llegan al 21 de octubre sin aprobación **[R]**. La aprobación y la fecha siguen **[NV]** y hay que mirar el BOE y La Moncloa antes de usar este dato fuera. Es un riesgo de calendario para el diseño.
5. **Fechas con efecto próximo.** La nueva Directiva de responsabilidad por productos defectuosos (UE 2024/2853) se aplica a los productos puestos en el mercado después del 9 de diciembre de 2026, e incluye el software **[R]**. Las obligaciones de notificación del Reglamento de Ciberresiliencia rigen desde el 11 de septiembre de 2026 y el resto desde el 11 de diciembre de 2027 **[R]**.

## A. Garantía del hardware en venta B2B en España

### A.1 Qué aplica y qué no

| Marco | ¿Aplica a OpskrOn en venta B2B? | Contenido relevante | Estado |
|---|---|---|---|
| Garantía legal de consumo (TRLGDCU, Real Decreto Legislativo 1/2007, libro II, título IV) | No, salvo que el comprador sea consumidor | Consumidor: personas físicas con propósito ajeno a su actividad comercial, empresarial, oficio o profesión, y personas jurídicas y entidades sin personalidad que actúen sin ánimo de lucro en un ámbito ajeno a una actividad comercial o empresarial (artículo 3, vigente desde 2022-03-02). Responsabilidad del empresario por faltas de conformidad que se manifiesten en tres años desde la entrega de bienes (artículo 120); el pacto de plazo menor, con mínimo de un año, solo vale para bienes de segunda mano. Presunción de que la falta ya existía si aparece en los dos años siguientes (artículo 121). Remedios: reparación o sustitución, y después rebaja del precio o resolución (artículos 118 y 119). Prescripción de cinco años desde que se manifiesta la falta (artículo 124) | **[V]** artículos 3, 114, 118 a 121, 124. Fuente: API de datos abiertos del BOE, texto consolidado de https://www.boe.es/eli/es/rdlg/2007/11/16/1 , leído 2026-11-21 |
| Garantía comercial (TRLGDCU, artículo 127) | Solo como modelo de buena práctica | Vincula al garante según su declaración y la publicidad asociada. Debe darse en soporte duradero, al menos en castellano, con identificación del garante, procedimiento, bienes, plazo y alcance territorial | **[V]** artículo 127, misma URL |
| Código de Comercio, compraventa mercantil | Solo si el comprador compra para revender (por ejemplo instaladores o distribuidores). No aplica al cliente que usa las placas en sus propios centros | La compraventa es mercantil cuando recae sobre cosas muebles compradas para revenderlas con ánimo de lucro (artículo 325). Entonces rigen: pérdida de acción por defectos si se examinó la mercancía al recibirla y no se reclamó (artículo 336, párrafo 1), reclamación por defectos de calidad en mercancías embaladas dentro de los cuatro días siguientes a su recibo (artículo 336, párrafo 2) y reclamación por vicios internos dentro de los treinta días siguientes a la entrega, so pena de perder la acción (artículo 342) | **[V]** artículos 325, 336 y 342. Fuente: texto consolidado de https://www.boe.es/eli/es/rd/1885/08/22/(1) , leído 2026-11-21 |
| Código Civil, saneamiento por vicios ocultos | Sí, de forma supletoria, para el cliente que compra para su uso | El vendedor responde de los defectos ocultos que hagan la cosa impropia para su uso o lo disminuyan tanto que el comprador no la habría comprado o habría pagado menos, pero no de los manifiestos ni de los no visibles si el comprador es un perito que por su oficio o profesión debía conocerlos fácilmente (artículo 1484). Responde aunque los ignore, salvo pacto en contrario si de verdad los ignoraba (artículo 1485). El comprador puede desistir con reembolso de gastos o rebajar el precio, con indemnización añadida si el vendedor conocía el vicio (artículo 1486). Las acciones se extinguen a los seis meses desde la entrega (artículo 1490). La responsabilidad por dolo es exigible siempre y su renuncia es nula (artículo 1102). Los pactos son libres si no contravienen ley, moral u orden público (artículo 1255) | **[V]** artículos 1101, 1102, 1255, 1484, 1485, 1486 y 1490. Fuente: texto consolidado de https://www.boe.es/eli/es/rd/1889/07/24/(1) , leído 2026-11-21. Nota: el artículo 1485 fue modificado por la Ley 17/2021 (animales), sin efecto aquí |
| Ley 7/1998 de Condiciones Generales de la Contratación | Sí, si las condiciones de OpskrOn son predispuestas | Entre profesionales no opera la lista de cláusulas abusivas de consumo. Se aplican la no incorporación (requisitos de transparencia y entrega) y las reglas generales de nulidad | **[R]** exposición de motivos. URL: https://www.boe.es/eli/es/l/1998/04/13/7 |
| Directiva (UE) 2019/771 (venta de bienes a consumidores) | No para B2B | Armoniza la garantía legal de consumo. No obliga entre empresas | **[NV]** |

**Lectura práctica.** La garantía legal de tres años no se traslada al cliente empresa. Para el cliente que usa las placas, el marco supletorio es el Código Civil, con seis meses desde la entrega y la figura del comprador perito, que podría jugar a favor de OpskrOn frente a un cliente profesional del sector, aunque su aplicación depende del caso **[NV]**. Para canales que revenden, el Código de Comercio añade plazos de cuatro y treinta días. Un contrato bien redactado reduce la litigiosidad. Las cláusulas que limiten garantías o responsabilidades deben pasar los requisitos de incorporación de la Ley 7/1998 y no pueden excluir el dolo (artículo 1102 del Código Civil **[V]**); la exclusión de la negligencia grave debe revisarla un abogado **[NV]**.

**Quién es consumidor en la práctica.** El perfil objetivo de OpskrOn (empresas de servicios) no lo es. Pero un autónomo que compra a título personal sin vínculo con su actividad, o una fundación o asociación sin ánimo de lucro que actúa fuera de una actividad empresarial, podrían serlo según el artículo 3 **[V]**. Si OpskrOn vende a esos perfiles, la garantía legal del TRLGDCU se aplicaría y no se podría reducir por contrato. Decisión: [por definir] si se restringe la venta a empresas con alta fiscal en actividad económica y se declara en los términos.

### A.2 Cómo se traslada la garantía del fabricante

1. **OpskrOn como distribuidor de placas de un fabricante.** El fabricante responde ante OpskrOn según el contrato de suministro. OpskrOn responde ante el cliente según su propia garantía. Para evitar un desfase, la garantía de OpskrOn al cliente no debe ser más larga ni más amplia que la que OpskrOn obtiene de su proveedor **[por definir]**. Si se promete más, la diferencia la asume OpskrOn.
2. **Garantía comercial del productor frente al consumidor.** El TRLGDCU prevé que el productor que ofrezca una garantía comercial de durabilidad responde directamente de reparar o sustituir (artículo 127) **[V]**. En B2B no existe esa acción directa de forma automática: depende de lo que el fabricante declare y de que su declaración llegue al cliente final.
3. **Acción de repetición.** En el ámbito de consumo, quien haya respondido ante el consumidor puede repetir contra el responsable en el plazo de un año desde que ejecutó la medida correctora (artículo 125) **[V]**. En B2B el plazo y la acción dependen del contrato y de las reglas generales, así que conviene pactarlos en el acuerdo con el fabricante.
4. **Cadena de datos del lote.** Para poder reclamar, OpskrOn debe conservar por unidad el lote, el UID del chip y la fecha de entrega. En el modelo C el UID ya forma parte del alta del dispositivo en el sistema, así que el registro técnico sirve también como registro de garantía.

### A.3 Exclusiones habituales y su encaje

| Exclusión | Redacción orientativa | Riesgo jurídico |
|---|---|---|
| Vandalismo y daño intencionado | Quedan fuera los daños causados por actos de terceros o del personal del cliente. Se cubren con la opción de reposición de pago (ver A.5) | Bajo. Hay que definir qué se considera acreditado |
| Mal uso, instalación incorrecta o fijación distinta de la indicada | Quedan fuera los fallos por uso fuera de las instrucciones de instalación entregadas | Medio. Exige que OpskrOn entregue instrucciones claras, en castellano, antes de la instalación **[NV]** |
| Desgaste normal y envejecimiento del adhesivo o de la carcasa | Fuera, con indicación del uso previsto (interior, exterior, grado de protección) | Bajo si el uso previsto está documentado |
| Manipulación del chip, intentos de clonado, borrado de claves, apertura de la placa | Fuera, y además dispara la revocación del dispositivo en el sistema | Bajo. Coherente con el diseño de seguridad |
| Fuerza mayor y condiciones ambientales fuera de especificación | Fuera | Bajo |
| Daños consecuentes (pérdida de datos, sanciones, horas no registradas) | Limitación de responsabilidad por importe máximo y exclusión de lucro cesante | Medio a alto. No puede excluir dolo ni negligencia grave **[NV]**. Necesita revisión de abogado |

### A.4 Propuesta de estructura de garantía de hardware **[por definir]**

Todo lo siguiente es una propuesta para discutir con el negocio y con abogados. Los plazos son opciones de partida, no cifras de mercado verificadas.

| Elemento | Propuesta | Tipo de decisión |
|---|---|---|
| Naturaleza | Garantía contractual de OpskrOn al cliente empresa, sin pretender sustituir la garantía legal de consumo cuando esta sea aplicable (se declara expresamente) | Jurídica y comercial |
| Plazo para placas NFC pasivas | 24 meses desde la entrega **[por definir]**, alineado con la garantía que OpskrOn obtenga del fabricante. Alternativa: 12 meses con extensión onerosa | Comercial |
| Plazo para lectores USB o terminales revendidos | El del fabricante, trasladado y documentado, con un mínimo de 12 meses **[por definir]** | Comercial |
| Remedio | Reposición o reparación sin coste de la pieza defectuosa. Si no hay existencias o es desproporcionado, abono del precio de la pieza. Sin indemnización adicional más allá del tope contractual | Comercial y jurídica |
| Plazo de aviso | Notificación del defecto dentro de los 30 días siguientes a su descubrimiento, como carga contractual. Es más corta que los seis meses supletorios desde la entrega del artículo 1490 del Código Civil **[V]**, así que un abogado debe valorar si es admisible y cómo se redacta para que se incorpore (Ley 7/1998). Si el comprador revende, el artículo 342 del Código de Comercio ya fija treinta días para vicios internos **[V]** | Jurídica |
| Cobertura de placas sustituidas | La pieza de reposición hereda el resto del plazo original o 6 meses, lo que sea mayor **[por definir]** | Comercial |
| Cobertura de envío | Envío de reposición a cargo de OpskrOn en España peninsular. Devolución del defectuoso a cargo de OpskrOn si se confirma el defecto **[por definir]** | Comercial |
| Reposición por vandalismo o pérdida | Fuera de garantía, con tarifa de reposición publicada **[por definir]** | Comercial |
| Alta, baja y claves | La sustitución de una placa implica revocar la anterior y registrar la nueva con rotación de claves, como acto auditado (ver C.3) | Técnica y de seguridad |

### A.5 Procedimiento de reposición (RMA) propuesto

1. **Apertura.** El cliente abre un caso desde la consola o por correo con el identificador de la placa, el centro, fotos y descripción. El sistema asocia el UID, el lote y la fecha de entrega.
2. **Triaje en 2 días laborables** **[por definir]**: autoservicio guiado (comprobar lectura con otro móvil, limpiar la superficie, comprobar el estado de la clave), diagnóstico remoto o envío.
3. **Dictamen.** Si procede garantía, OpskrOn envía la placa nueva y registra el cambio. Si no procede, ofrece presupuesto de reposición.
4. **Alta de la pieza nueva.** Se provisionan claves y se asigna al centro antes del envío, para que la instalación sea inmediata.
5. **Baja de la pieza antigua.** Se revoca en el sistema en el momento de la instalación de la nueva. La baja queda en el ledger con quién la autorizó, coherente con el principio de trazabilidad inmutable del proyecto.
6. **Devolución del defectuoso** cuando el fabricante lo exija para su propia reclamación.

**Pendiente de decisión del negocio:** plazos de respuesta, quién paga el transporte de vuelta, si se mantiene un stock de reposición en España y cuántas unidades.

## B. Garantía y niveles de servicio del software

### B.1 Estructura típica de un SLA de SaaS B2B

Un SLA de SaaS suele componerse de estos bloques **[R]**:

1. **Disponibilidad mensual.** Porcentaje de tiempo en que el servicio funciona, medido por mes natural, con definición de qué cuenta como caída.
2. **Exclusiones.** Mantenimiento programado con preaviso, fuerza mayor, fallos del cliente o de su red, y fallos de terceros fuera del control del proveedor.
3. **Severidades y tiempos de respuesta.** Una escala de tres o cuatro niveles (crítica, alta, media, baja) con tiempo de primera respuesta y, a veces, objetivo de resolución.
4. **Ventanas de soporte.** Horario de atención (por ejemplo, horas laborables o 24/7 para incidencias críticas) y canales.
5. **Créditos de servicio.** Descuento sobre la cuota mensual cuando no se cumple la disponibilidad, a menudo escalonado y con tope.
6. **Remedio exclusivo y límites.** Los créditos suelen ser el único remedio por incumplimiento del SLA, y suele haber un tope de responsabilidad.
7. **Procedimiento de reclamación.** El cliente debe pedir el crédito en un plazo y aportar datos.

### B.2 Qué decide OpskrOn y qué rangos de mercado hay

**Las cifras concretas son decisión de OpskrOn.** No existe un estándar obligatorio, y lo que OpskrOn prometa debe depender de lo que pueda sostener, incluido el SLA de sus proveedores de infraestructura (Supabase y el alojamiento en la UE). No he verificado los SLA de esos proveedores **[NV]**, y OpskrOn no debería prometer más que ellos sin un diseño que lo compense.

Rangos observados en SLA públicos de otros proveedores **[R]**. Provienen de un resumen de búsqueda sobre sus páginas, no de lectura directa, y hay que abrir cada URL antes de citarlos externamente:

| Proveedor | Dato observado | URL |
|---|---|---|
| Atlassian | 99,9% mensual en plan Premium y 99,95% en Enterprise. Créditos como remedio exclusivo | https://www.atlassian.com/legal/sla/service-credits |
| Sanity | 99,9% y 99,95% según plan. Primera respuesta menor de 2 horas en un plan y menor de 30 minutos en otro | https://www.sanity.io/legal/sla |
| GitLab | Créditos del 5% de la cuota mensual entre 99,5% y menos de 99,9%, y del 10% por debajo de 99,5% | https://handbook.gitlab.com/handbook/engineering/infrastructure-platforms/service-level-agreement/ |
| LaunchDarkly | 99,99% para su servicio estándar | https://launchdarkly.com/service-level-agreement/ |
| OneUptime | Primera respuesta de 1 hora en incidencias críticas 24/7. Tope del remedio del 50% de la cuota mensual | https://oneuptime.com/legal/sla |

Lectura prudente: lo más habitual en la muestra es un compromiso mensual de 99,9%, con 99,95% en planes superiores, y créditos escalonados que no superan un porcentaje de la cuota. Es una muestra pequeña, y varias de las fuentes originales son de proveedores de infraestructura y herramientas para desarrolladores, no de aplicaciones de campo.

### B.3 Particularidades de OpskrOn (propuesta de diseño)

* **La captura no depende de la red.** Por el diseño offline del producto (sección 8 de CLAUDE.md), el fichaje se encola cifrado y se sincroniza después. Por eso la disponibilidad que importa al cliente es la de la sincronización, el sellado en el ledger y la consola. Propuesta: separar en el SLA tres métricas, a saber, disponibilidad de la API de sincronización, latencia máxima de sellado de un evento tras recibirlo y disponibilidad de la consola de administración **[por definir]**.
* **El tiempo de reloj del dispositivo no es disponibilidad.** Un retraso por falta de cobertura del cliente se excluye de la medición, pero se informa con transparencia.
* **Severidades propuestas** **[por definir]**: crítica (nadie puede sincronizar o el ledger rechaza eventos válidos), alta (un centro o un tenant degradado), media (función no esencial) y baja (consulta). Las cifras de respuesta y resolución son decisión comercial.
* **Créditos.** Decisión comercial: escala, tope y si se ofrecen como remedio exclusivo. Los créditos no cubren el riesgo legal del cliente por no tener registro de jornada, y la cláusula debe decir que OpskrOn no garantiza el cumplimiento laboral del cliente.
* **Garantía de software.** Más allá del SLA, la nueva Directiva (UE) 2024/2853 considera producto al software, incluido el servido por SaaS, a efectos de responsabilidad por daños, y se aplica a productos puestos en el mercado después del 9 de diciembre de 2026 **[R]**. Fuentes: https://www.sidley.com/en/insights/newsupdates/2026/10/revised-eu-product-liability-directive y https://www.reedsmith.com/articles/eu-product-liability-directive-software-digital-products-cybersecurity/. Su alcance para daños puramente económicos entre empresas debe revisarlo un abogado **[NV]**.

## C. Soporte técnico

### C.1 Niveles

| Nivel | Qué incluye | Quién lo presta | Decisión |
|---|---|---|---|
| 0. Autoservicio | Base de conocimiento, guías de instalación con fotos, diagnóstico guiado en la consola (estado de la placa, última lectura, estado de clave), estado del servicio | OpskrOn, con contenido publicado | Qué se incluye gratis |
| 1. Remoto | Correo y chat en la ventana de soporte contratada, revisión de configuración (turnos, políticas de presencia, plantillas), reemplazos de claves, revocación de dispositivos, kill switch | OpskrOn | Horario, canal y tiempos [por definir] |
| 2. Escalado técnico | Análisis de incidencias de sincronización, ledger, integraciones | Equipo técnico de OpskrOn | Cuándo se factura |
| 3. In situ | Instalación, sustitución o inspección de placas en el centro del cliente | OpskrOn o un instalador homologado | Si se ofrece, con qué cobertura geográfica y a qué tarifa [por definir] |

### C.2 Soporte de instalación y de fijación

* **Material entregado.** Guía de colocación (altura, distancia a metal, evitar superficies conductoras que afectan a la lectura NFC **[NV]**), plantilla, tipo de adhesivo o tornillería, y comprobación posterior desde la consola.
* **Instalación por el cliente (opción por defecto del nivel Liviano).** Kit con instrucciones, vídeo corto y la comprobación guiada de lectura al instalar. La garantía exige seguir el procedimiento.
* **Instalación por OpskrOn o un tercero (opción de pago).** Visita única con acta de instalación firmada y foto, que se registra como evento de alta en el sistema.
* **Seguridad física.** Fijación antimanipulación (tornillo de seguridad o adhesivo con indicador de retirada) **[NV]** y la posibilidad de detectar una retirada mediante lecturas anómalas. Un indicador de manipulación da a OpskrOn una base para aplicar la exclusión de manipulación de A.3.

### C.3 Soporte de reposición de placas (impacto en seguridad)

Sustituir una placa no es solo un envío. Con tags NTAG 424 DNA, cada placa tiene un UID y claves que protegen el contador de lectura y el código de autenticación (CMAC) de la lectura. La reposición exige:

1. Provisionar la nueva placa con claves propias, sin reutilizar las de la anterior.
2. Registrar en el sistema la baja de la placa antigua y el alta de la nueva, con autor y fecha, como evento en el ledger.
3. Evitar que la placa antigua pueda seguir fichando. Cualquier lectura posterior de la antigua debe generar una alerta, porque indica clonado o instalación errónea.
4. Si el cliente pierde o le roban una placa, tratarlo como incidente de seguridad del centro, no como garantía.

Esto conecta con el Kill Switch remoto y con la revocación del HMAC ligado a hardware descritos en CLAUDE.md sección 5.

## D. Normativa del producto: radio, CE y residuos

### D.1 Directiva 2014/53/UE (RED)

* **Instrumento y ámbito.** La Directiva 2014/53/UE establece un marco regulador para la comercialización y puesta en servicio en la Unión de equipos radioeléctricos y no se aplica a los equipos del anexo I (radioaficionados, equipos marinos, aeronaves y similares) ni a los usados exclusivamente en seguridad pública, defensa y seguridad del Estado (artículo 1) **[V]**. Define equipo radioeléctrico como el producto eléctrico o electrónico que emite o recibe intencionadamente ondas radioeléctricas a fines de radiocomunicación o radiodeterminación, o que debe completarse con un accesorio, como una antena, para ello (artículo 2.1.1) **[V]**. Radiocomunicación es la comunicación por medio de ondas radioeléctricas, y ondas radioeléctricas son las ondas electromagnéticas de frecuencias inferiores a 3 000 GHz propagadas sin guía artificial (artículo 2.1.2 y 2.1.4) **[V]**; 13,56 MHz está dentro de ese rango. Fabricante es quien fabrica o encarga fabricar y comercializa bajo su nombre o marca, importador quien introduce en la Unión equipos de terceros países y distribuidor quien comercializa sin ser fabricante ni importador (artículo 2.1.12, 14 y 15) **[V]**. El texto del artículo 2 que leí no menciona RFID, etiquetas ni NFC. Fuente: https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:32014L0053 , leído 2026-11-21.
* **Transposición en España.** El Real Decreto 188/2016 establece el marco para la comercialización, puesta en servicio y uso de equipos radioeléctricos en España (artículo 1) **[V]**. El importador comprueba antes de introducir el equipo que el fabricante hizo la evaluación de conformidad, que lleva marcado CE y documentación, y que va con instrucciones en castellano; indica su nombre y dirección en el equipo; y conserva diez años una copia de la declaración UE de conformidad (artículo 11, en la versión vigente desde 2024-05-02) **[V]**. El distribuidor actúa con diligencia debida, verifica el marcado CE, la documentación y las instrucciones al menos en castellano, y no comercializa equipos no conformes (artículo 12) **[V]**. Un importador o distribuidor que introduce un equipo con su nombre o marca, o lo modifica de forma que afecte a su conformidad, tiene las obligaciones del fabricante (artículo 13) **[V]**. Fuente: texto consolidado de https://www.boe.es/eli/es/rd/2016/05/06/188 (BOE-A-2016-4444), leído 2026-11-21.
* **Marcado CE y evaluación.** El ministerio competente indica que un equipo radioeléctrico que cumple la Directiva puede comercializarse sin autorización administrativa previa, que sin normas armonizadas exige un organismo notificado, y que el marcado CE se estampa en el equipo, el embalaje y el manual, con al menos 5 mm de altura **[R]**. Esa página no se pudo abrir en la revisión (avance.digital.gob.es no resuelve desde la sesión). Fuente del resumen: https://avance.digital.gob.es/equipos-telecomunicacion/Paginas/preguntas-frecuentes.aspx .

### D.2 ¿Entran las etiquetas NFC pasivas y los lectores USB?

| Elemento | Posición | Confianza |
|---|---|---|
| **Etiqueta o placa NFC pasiva** (NTAG 424 DNA sin batería, alimentada por el campo del lector) | La asociación Eurosmart sostiene que los productos RFID pasivos sin batería no son equipo radioeléctrico a efectos de la RED y que no les corresponde marcado CE por esa directiva, y cita la guía de la Comisión de 2017, sección 1.6.3.13. Hay posiciones contrarias: en un foro se afirma que el primer párrafo de esa sección dice que la etiqueta sí es equipo radioeléctrico, y los chips con memoria dinámica quedan en zona gris. Por el texto de la Directiva (artículo 2.1.1 **[V]**), la cuestión es si una etiqueta pasiva "emite o recibe intencionadamente" ondas radioeléctricas: la etiqueta recibe el campo del lector y responde modulando la carga, y el texto no la nombra. Esa lectura es mía **[NV]** | **[R]** posiciones en conflicto. Fuentes: https://www.eurosmart.com/radio-equipment-directive-and-passive-rfid-products/ y https://www.compliancegate.com/rfid-products-regulations-european-union/ . La guía de la Comisión y las preguntas frecuentes del ministerio no se pudieron abrir en la revisión, así que la contradicción sigue sin resolver |
| **Móvil del trabajador** | Es un equipo radioeléctrico con su propio marcado CE puesto por su fabricante. OpskrOn no lo comercializa, así que no asume obligación de RED | **[NV]** por inferencia. Es la razón principal por la que el modelo C tiene baja exposición |
| **Lector NFC USB o terminal que OpskrOn venda o alquile** | Un lector alimentado que genera su propio campo de 13,56 MHz y se comunica con la etiqueta por ese campo encaja en la definición del artículo 2.1.1 y 2.1.2 de la Directiva (emite intencionadamente ondas radioeléctricas a fines de radiocomunicación) **[V]** en el texto. Concluyo que queda en el ámbito de la RED, salvo que el fabricante lo declare conforme con otra directiva, y no encontré una fuente oficial que lo confirme para lectores concretos | **[NV]** la conclusión. Pedir al fabricante la declaración UE de conformidad y confirmar con el ministerio |
| **Equipo conectado a internet** | El Reglamento Delegado (UE) 2022/30 aplica requisitos de ciberseguridad del artículo 3.3 d, e y f a ciertos equipos radioeléctricos conectados a internet desde el 1 de agosto de 2025. El Reglamento Delegado (UE) 2026/339 lo deroga con efectos desde el 11 de diciembre de 2027, cuando se aplica en bloque el Reglamento de Ciberresiliencia | **[R]**. Fuentes: https://www.reedsmith.com/our-insights/blogs/viewpoints/102ktki/red-eu-cybersecurity-obligations-for-iot-products-from-august-2025/ y https://eur-lex.europa.eu/eli/reg_del/2026/339/oj/eng . El detalle de la derogación debe verificarse en el texto |

**Recomendación de proceso.** Solicitar al fabricante de las placas una declaración escrita de que el producto no es equipo radioeléctrico a efectos de la RED, o su declaración UE de conformidad si lo trata como tal. Conservarla. Si el fabricante no la da, consultar a la Secretaría de Estado competente, que presta un servicio de consultas en la web del ministerio.

**Si OpskrOn comercializa con su propia marca** una placa, un lector o un terminal, queda en el supuesto del artículo 13 del Real Decreto 188/2016 **[R]** y asume obligaciones de fabricante. El Plan de Negocio ya recoge esa cautela (apartado 7: revender solo con CE y declaración, y evaluar la RED si se marca propio).

### D.3 Reglamento de Ciberresiliencia (CRA)

Producto con elementos digitales: si OpskrOn vende hardware con firmware, o el software que lo acompaña, entra en el ámbito del Reglamento (UE) 2024/2847. Las obligaciones de notificación de vulnerabilidades y de incidentes se aplican desde el 11 de septiembre de 2026 y el régimen principal desde el 11 de diciembre de 2027 **[R]**. Fuentes: https://digital-strategy.ec.europa.eu/en/policies/cra-reporting y https://www.freshfields.com/en/our-thinking/blogs/technology-quotient/cyber-resilience-act-reporting-obligations-take-effect-on-11-september-2026-102nzmk . Si OpskrOn revende hardware de terceros sin marca propia, el impacto directo es menor, pero conviene pedir al fabricante su plan de cumplimiento. El Plan de Negocio ya menciona evaluar la ciberresiliencia antes de diciembre de 2027 si se marca hardware propio.

### D.4 Residuos de aparatos eléctricos y electrónicos (RAEE), Real Decreto 110/2015

* **Ámbito y definiciones.** El Real Decreto 110/2015 se aplica a todos los aparatos eléctricos y electrónicos con las exclusiones del artículo 2.2 (militares, bombillas de filamento, herramientas e instalaciones fijas de gran envergadura, y similares); entre las exclusiones no figuran las etiquetas ni los lectores **[V]**. Aparato eléctrico y electrónico es todo aparato que "para funcionar debidamente necesita corriente eléctrica o campos electromagnéticos", y los necesarios para generar, transmitir y medir tales corrientes y campos, con tensión nominal no superior a 1 000 V en corriente alterna y 1 500 V en continua (artículo 3.a) **[V]**. Productor es, entre otros, quien está establecido en España y fabrica aparatos con su marca, o los revende con su marca, o se dedica profesionalmente a introducir en el mercado español aparatos de terceros países o de otro Estado miembro, o vende a distancia desde otro Estado a usuarios profesionales en España (artículo 3.h); no es productor el vendedor si la marca del productor figura en el aparato (artículo 3.h.2) **[V]**. Distribuidor es quien comercializa un aparato en la cadena de suministro y puede ser a la vez productor (artículo 3.k) **[V]**. Fuente: texto consolidado de https://www.boe.es/eli/es/rd/2015/02/20/110 (BOE-A-2015-1762, con modificaciones del Real Decreto 27/2021), leído 2026-11-21.
* **Obligaciones del distribuidor.** Solo puede comercializar aparatos de productores que tengan número de identificación en el Registro Integrado Industrial (artículo 11.1) y debe difundir la información sobre la correcta recogida de RAEE (artículo 11.2) **[V]**. Cuando un usuario compra un nuevo aparato doméstico, debe aceptar gratis la entrega de un RAEE equivalente, y lo mismo en venta a distancia (artículo 22.1 y 22.4) **[V]**. Por la definición del artículo 3.l, los aparatos que pueden usarse tanto en hogares como en otros ámbitos pasan a ser RAEE domésticos al convertirse en residuo **[V]**, así que un lector de uso mixto podría quedar en el régimen doméstico, pero esa aplicación a un cliente empresa debe revisarla un abogado **[NV]**.
* **Obligaciones del productor.** Los productores organizan la recogida separada de los RAEE profesionales generados por sus aparatos puestos en el mercado después de agosto de 2005, mediante sistemas individuales o colectivos de responsabilidad ampliada, y productores y usuarios profesionales pueden pactar otra organización (artículo 26) **[V]**. Existe el Registro Integrado Industrial (artículo 8), que no leí en detalle; por tanto el contenido de la inscripción, las obligaciones de datos trimestrales y la mención del número en facturas siguen **[R]** por el resumen del ministerio: https://www.miteco.gob.es/content/dam/miteco/es/calidad-y-evaluacion-ambiental/temas/prevencion-y-gestion-residuos/faqsraeev5_tcm30-430277.pdf .
* **Etiquetado.** Los productores marcan con el símbolo del anexo V los aparatos que introduzcan en el mercado, de forma visible, indeleble y legible en cada aparato; en casos excepcionales por dimensiones o función, el símbolo va en el envase, las instrucciones y la garantía. Además, una marca en el aparato indica que se introdujo después del 13 de agosto de 2005, conforme a la norma UNE-EN 50419, y las instrucciones deben indicar que se extraigan las pilas antes de entregar el residuo (artículo 7.1 a 3) **[V]**. La forma gráfica del símbolo está en el anexo V, que no leí.
* **¿Son aparatos eléctricos y electrónicos las placas pasivas?** Sigue abierta. Un lector USB lo es de forma evidente. Para una placa NFC pasiva, la definición del artículo 3.a exige que el aparato necesite "corriente eléctrica o campos electromagnéticos" para funcionar **[V]**, y una etiqueta pasiva funciona alimentada por el campo del lector. Por tanto no puedo descartar que sea aparato eléctrico y electrónico. La clasificación debe consultarse al ministerio y no he encontrado una fuente oficial que la resuelva **[NV]**.
* **Decisión de negocio.** Si OpskrOn vende solo las placas pasivas y no marca hardware propio, la exposición puede ser pequeña. Si vende o alquila lectores, quien figure como productor debe estar inscrito y pagar el sistema colectivo o individual de responsabilidad ampliada.

### D.5 Marcado y etiquetado resumido

| Producto | Marcado esperado | Etiquetado | Confianza |
|---|---|---|---|
| Placa NFC pasiva | Depende de la posición sobre RED (ver D.2). Pedir declaración al fabricante | Identificación del fabricante o importador, UID y lote para trazabilidad propia | **[R]/[NV]** |
| Lector NFC USB | CE (RED, probablemente) y, si lleva fuente, otras directivas aplicables | Nombre y dirección de contacto del fabricante o importador, símbolo RAEE, instrucciones en castellano | **[R]/[NV]** |
| Terminal rugerizado (modelo con PDA) | CE (RED, y la directiva de baja tensión o compatibilidad electromagnética según el caso) | Igual que el anterior, más batería y su gestión de residuos | **[NV]** |

## E. Protección de datos y laboral en el modelo C

### E.1 Reparto de papeles

El cliente es el responsable del tratamiento y OpskrOn el encargado, con contrato de encargo conforme al artículo 28 del RGPD **[NV]**. Esto ya figura en el análisis del repositorio (MODELO_REPORTE_ACCESO_SEGURO.md, sección 8, **[R]** interno) y en el Plan de Negocio (apartado 7). El contrato debe cubrir seguridad, subencargados (Supabase y proveedores de alojamiento, en la UE), plazos de aviso de brecha, asistencia en derechos de los interesados y devolución o borrado al terminar.

### E.2 Registro de jornada (artículo 34.9 del Estatuto de los Trabajadores)

* **Obligación vigente.** La empresa garantizará el registro diario de jornada, que deberá incluir el horario concreto de inicio y finalización de la jornada de cada persona trabajadora, sin perjuicio de la flexibilidad horaria. Se organiza y documenta mediante negociación colectiva o acuerdo de empresa o, en su defecto, por decisión del empresario previa consulta con los representantes legales de los trabajadores. La empresa conserva los registros durante cuatro años y permanecen a disposición de las personas trabajadoras, de sus representantes legales y de la Inspección de Trabajo y Seguridad Social (artículo 34.9) **[V]**. Fuente: texto consolidado de https://www.boe.es/eli/es/rdlg/2015/10/23/2 (BOE-A-2015-11430), leído 2026-11-21. La nota de modificación del apartado 9 solo cita el Real Decreto-ley 8/2019. La guía de la AEPD añade que vale cualquier medio de conservación que garantice la preservación y la fiabilidad e invariabilidad a posteriori del contenido, y cita el Criterio técnico 101/2019 de la Inspección de Trabajo **[V]** (https://www.aepd.es/guias/la-proteccion-de-datos-en-las-relaciones-laborales.pdf, sección 8, leída 2026-11-21).
* **La guía no es norma vinculante.** Un artículo del BOE (biblioteca jurídica) recuerda que guías y criterios no son normas jurídicas vinculantes **[R]**.
* **Reforma en curso.** Un real decreto de registro digital se tramitaba a octubre de 2026 sin aprobación publicada: dictamen crítico del Consejo de Estado el 23 de marzo de 2026, declaración de Trabajo a principios de octubre de que esperaba llevarlo al Consejo de Ministros ese mes y fuentes hasta el 21 de octubre sin aprobación **[R]**. La aprobación y la fecha siguen **[NV]**. Sobre la afirmación de un blog de que un "Real Decreto-ley 8/2026" ya lo habría hecho obligatorio: el texto consolidado del Estatuto que descargué hoy no contiene esa cadena y el artículo 34.9 no registra modificaciones posteriores a 2019 **[V]**, así que la afirmación queda descartada para el artículo 34.9. Para el diseño: el sistema debe poder cambiar los campos mínimos, el formato de exportación y los derechos de acceso por configuración y no por código, como ya exige CLAUDE.md sección 11.
* **Diseño derivado.** Registro con hora de inicio y fin por trabajador, accesible a la persona, a su representación y a la Inspección, con exportación. El método de presencia (placa NFC, QR, etc.) es una fuente de evidencia, no el registro en sí.

### E.3 Protección de datos aplicable al registro y a la ubicación

* **Base jurídica del registro de jornada.** Según la guía de la AEPD (diciembre 2025), la base jurídica es la obligación legal del artículo 34.9 y no el consentimiento; el derecho a la protección de datos no limita las opciones de sistema, aunque se recomienda el menos invasivo; el registro debe constar en el registro de actividades de tratamiento (artículo 30 del RGPD); según el número de trabajadores y el formato (por ejemplo, datos biométricos) podría ser necesaria una evaluación de impacto (artículo 35.3 del RGPD); debe incluir solo los datos imprescindibles y no puede ser de acceso público; el empleador es responsable y los proveedores externos del sistema son encargados **[V]** (https://www.aepd.es/guias/la-proteccion-de-datos-en-las-relaciones-laborales.pdf, sección 8, leída 2026-11-21). La guía de la AEPD sobre biometría sitúa la base en el artículo 6.1.c del RGPD en conexión con el 34.9 **[R]**: https://www.aepd.es/guias/guia-control-presencia-biometrico.pdf . El informe E del panorama competitivo (24 de noviembre de 2026) leyó el PDF de esa guía de noviembre de 2023 y la resume así: exige justificar el uso de biometría, es decir, por qué no bastan tarjetas, claves o proximidad, y no admite el consentimiento como base **[V, lectura directa del informe E]**. Una lectura secundaria la presentaba como prohibición de hecho, y prevalece la lectura directa.
* **Finalidad limitada.** La misma guía dice que los datos del registro no pueden usarse con finalidades distintas al control de la jornada, y que el registro horario no podría usarse, por ejemplo, para comprobar la ubicación de una persona trabajadora; en el ejemplo del trabajador itinerante, la finalidad es comprobar cuándo empieza y termina el trabajo, no dónde está en cada momento **[V]**. En geolocalización, si la finalidad es el registro horario, los datos no pueden usarse para verificar la ubicación en cada momento sino las horas de inicio y fin, y se exige proporcionalidad, es decir, que no existan medios menos invasivos (sección 4 de la guía) **[V]**. De ahí el principio ya adoptado: la posición solo se consulta al fichar y no se hace seguimiento continuo.
* **Evaluación de impacto.** Las listas de la AEPD (artículo 35.4 del RGPD) incluyen la observación, monitorización o geolocalización sistemática de personas, y la guía de gestión del riesgo clasifica la geolocalización de trabajadores en ruta como riesgo alto **[R]**. Fuentes: https://www.aepd.es/sites/default/files/2019-09/listas-dpia-es-35-4.pdf y https://www.aepd.es/guias/gestion-riesgo-y-evaluacion-impacto-en-tratamientos-datos-personales.pdf . Se recomienda incluir el registro en el análisis de riesgos y valorar una evaluación de impacto según el sistema elegido. OpskrOn debe ofrecer la plantilla (ya prevista en el Plan, apartado 7).
* **Artículos 87 a 91 de la LOPDGDD** (texto consolidado de https://www.boe.es/eli/es/lo/2018/12/05/3 , BOE-A-2018-16673, vigentes desde 2018-12-07, leído 2026-11-21) **[V]**:
  * Artículo 87: derecho a la protección de la intimidad en el uso de los dispositivos digitales "puestos a su disposición por su empleador"; el empleador puede acceder a sus contenidos solo para controlar obligaciones laborales y garantizar su integridad, y debe establecer criterios de uso con participación de los representantes e informar a los trabajadores.
  * Artículo 88: derecho a la desconexión digital fuera del tiempo de trabajo; el empleador, previa audiencia de los representantes, elabora una política interna.
  * Artículo 89: imágenes de cámaras para el control laboral con información previa, expresa, clara y concisa; prohibición en vestuarios, aseos y comedores; sonido solo con riesgos relevantes y proporcionalidad. No aplica al fichaje, pero marca la cautela con la que se trata cualquier captura adicional.
  * Artículo 90: los empleadores pueden tratar datos de geolocalización para el control del artículo 20.3 del Estatuto dentro de su marco legal (apartado 1); con carácter previo deben informar de forma expresa, clara e inequívoca a trabajadores y representantes sobre la existencia y características de los dispositivos y sobre el posible ejercicio de los derechos de acceso, rectificación, limitación del tratamiento y supresión (apartado 2).
  * Artículo 91: los convenios colectivos pueden establecer garantías adicionales sobre el tratamiento de datos de los trabajadores y la salvaguarda de derechos digitales en el ámbito laboral.
* **Geolocalización en el fichaje.** Posición solo en el momento de fichar, aviso previo con texto versionado y aceptación registrada, y alternativa sin ubicación cuando el centro lo permita. Esto cumple la línea del repositorio.
* **Biometría.** Fuera por defecto, como ya decide el repositorio (MODELO_REPORTE_ACCESO_SEGURO.md sección 8, **[R]** interno). La guía de la AEPD de 2023 sobre biometría fue anulada por la Audiencia Nacional por razones formales según el repositorio, y la nota de esa sentencia sigue sin lectura directa **[R]**. Mientras tanto la guía se cita con la redacción de la lectura directa: exige justificar el uso de biometría y no admite el consentimiento como base.

### E.4 Uso del móvil personal y alternativa

* **Riesgo.** El repositorio recoge que el Tribunal Supremo anuló en 2021 un sistema que obligaba al repartidor a usar su móvil personal, y que de ahí se deriva el principio de no obligar **[R]** interno. No he verificado la sentencia, y la guía de la AEPD de diciembre 2025 no trata el móvil personal en sus apartados de registro de jornada y geolocalización **[V]**. El artículo 87 de la LOPDGDD habla solo de dispositivos "puestos a su disposición por su empleador" **[V]**, de modo que el texto no regula la intimidad en el móvil propio del trabajador. Ese vacío es el motivo de prudencia: la protección en un dispositivo personal requiere análisis de abogado **[NV]**.
* **Diseño recomendado.** BYOD voluntario, con una alternativa real sin coste para el trabajador (móvil o tablet del centro, kiosco con lector fijo, tarjeta o fichaje por el supervisor) y sin penalización por no usar el móvil personal. Que el cliente documente esa alternativa en los Términos y en su información a la plantilla. Sin lectura de datos del teléfono más allá de lo necesario para el fichaje y la clave del dispositivo.
* **Gastos y compensación.** Si el cliente exige el uso del móvil, se plantean cuestiones de compensación de gastos y de disponibilidad que son del ámbito laboral del cliente **[NV]**. Ver sección G.

### E.5 Conservación de registros

* Cuatro años para el registro de jornada (artículo 34.9 del Estatuto) **[V]**.
* Datos auxiliares (posición, IP, huella de dispositivo) con plazos menores y justificados, según el repositorio **[R]** interno.
* El ledger inmutable guarda hashes. Los datos personales viven en una tabla separada que se puede borrar, y el hash pseudonimizado permanece. Este diseño se recoge como mitigación en el Plan (apartado 7). Hay que validar con un abogado si un hash pseudonimizado deja de ser dato personal en este contexto **[NV]**.

### E.6 Qué debe aceptar el cliente en los Términos de Servicio (propuesta)

1. Que es responsable del tratamiento y que OpskrOn es encargado, con anexo de encargo.
2. Que es responsable de la información previa a los trabajadores y de la consulta a su representación, y que usa las plantillas de OpskrOn bajo su responsabilidad.
3. Que es responsable de la base jurídica y, cuando proceda, de la evaluación de impacto y del registro de actividades de tratamiento.
4. Que activa la geolocalización, el seguimiento y cualquier método de presencia solo si ha cumplido lo anterior. Que no activa biometría sin evaluación de impacto propia y alternativa.
5. Que ofrece alternativa real al móvil personal y que no sanciona su rechazo.
6. Que la responsabilidad laboral, de contratación y de suplencias es suya (según el principio de CLAUDE.md sección 6) y que OpskrOn es proveedor de herramientas de trazabilidad.
7. Que los avisos de convenio son orientativos y no certifican cumplimiento legal (CLAUDE.md sección 11).
8. Que OpskrOn no garantiza el valor probatorio de los registros ante un juzgado o la Inspección. Ofrece evidencia con un nivel de garantía declarado (Plan, apartado 7).
9. Que configura los plazos de conservación del tenant y que conoce el plazo de cuatro años del registro.
10. Política de uso aceptable: no usar el sistema para vigilancia desproporcionada. Derecho de OpskrOn a suspender.
11. Registro de aceptación de los Términos por tenant, con versión, fecha y persona (CLAUDE.md sección 6).
12. Los límites de garantía, SLA y responsabilidad de las secciones A y B, con exclusión de lo que la ley no permite excluir.

## F. Anexo de internacionalización

Cuadro de alto nivel. No pretende ser exhaustivo. La columna de confianza indica el nivel de las fuentes que he podido usar, que es bajo salvo donde se cite una fuente concreta. Todo requiere revisión de abogados locales.

| Región | Garantía de hardware B2B | Protección de datos | Registro de jornada | Radio | Confianza y fuentes |
|---|---|---|---|---|---|
| Otros países de la UE | La garantía legal de consumo se armoniza por la Directiva 2019/771, y la venta B2B se rige por el derecho nacional de cada Estado. En ventas transfronterizas B2B puede aplicar la Convención de Viena de compraventa, que conviene excluir o aceptar expresamente | RGPD directamente. Las normas laborales nacionales añaden requisitos propios | Obligación derivada de la jurisprudencia europea sobre un sistema "objetivo, fiable y accesible" y de la transposición nacional. En Alemania, obligación de registrar desde la sentencia del BAG de 2022 y ley electrónica pendiente; la codeterminación del consejo de empresa interviene | RED y marcado CE valen en toda la UE. Reglamento de Ciberresiliencia, igual | **[NV]** la Directiva 2019/771 y la Convención de Viena; **[R]** Alemania por el repositorio (MODELO_REPORTE_ACCESO_SEGURO.md sección 8). Fuentes comunes: https://eur-lex.europa.eu (sin acceso en esta sesión) |
| Reino Unido | Sale of Goods Act 1979 con términos implícitos de calidad satisfactoria e idoneidad. En B2B se pueden excluir, pero sujeto a la prueba de razonabilidad de la Unfair Contract Terms Act 1977. La carga de probar la razonabilidad recae en quien invoca la cláusula. No se puede excluir muerte o lesiones por negligencia | UK GDPR y Data Protection Act 2018. La autoridad aplica criterios estrictos sobre biometría laboral, con sanción a Serco en 2024 según el repositorio | Sin una obligación general equivalente al artículo 34.9. Hay normas de tiempo de trabajo con registros | Radio Equipment Regulations 2017 (SI 2017/1206). El fabricante elige entre UKCA, CE o CE más UKNI. El reconocimiento del CE se extendió de forma indefinida para muchos productos | **[R]** garantías y radio: https://www.legislation.gov.uk/ukpga/1977/50/data.html , https://www.gov.uk/government/publications/radio-equipment-regulations-2017/radio-equipment-regulations-2017-great-britain y https://www.gov.uk/government/publications/placing-products-on-the-gb-market-recognition-of-eu-requirements/make-use-of-recognition-of-eu-requirements-to-place-products-on-the-gb-market ; **[R]** Serco por el repositorio; **[NV]** el resto |
| México | Código de Comercio para compraventa mercantil | Ley de protección de datos en posesión de particulares, con reforma reciente por confirmar | Una fuente indica que el registro electrónico será exigible en 2027 y que la jornada máxima bajará a 40 horas en 2030 | Homologación ante el regulador de telecomunicaciones para equipos que emiten, por confirmar | **[R]** registro y jornada: https://www.pauta.cl/dato-en-pauta/2026/10/28/registro-de-jornada-en-latam-por-que-el-control-de-asistencia-ya-no-es-solo-un-tramite-para-las-empresas.html (blog de un proveedor); **[NV]** el resto. Confianza baja |
| Colombia | Estatuto del Consumidor (Ley 1480 de 2011) para consumo y Código de Comercio para B2B | Ley 1581 de 2012 de habeas data | El Código Sustantivo del Trabajo fija límites de jornada, sin mecanismo de registro detallado. Una fuente indica 42 horas semanales desde el 15 de julio de 2026 | Autorización del regulador de telecomunicaciones para equipos, por confirmar | **[R]** jornada por la misma fuente de blog; **[NV]** leyes por conocimiento general. Confianza baja |
| Chile | Ley 19.496 de consumo y Código de Comercio para B2B | Ley 21.719, que entra en vigor el 1 de diciembre de 2026 según su texto, con un proyecto en trámite que la aplazaría (fecha propuesta entre 15 de octubre y 1 de diciembre de 2027 según las fuentes) | Resolución Exenta 38 en vigor desde mayo de 2024, con certificación por tercero independiente, según el repositorio. La jornada baja a 42 horas | Homologación del regulador de telecomunicaciones para equipos, por confirmar | **[R]** Ley 21.719: https://www.garrigues.com/es_ES/noticia/evolucion-regulacion-datos-personales-chile-modernizacion-marco-normativo-nueva ; **[R]** Resolución 38 por el repositorio (marcada allí como verificación parcial; mi búsqueda no la encontró); **[NV]** el resto. Estado de la fecha: verificar antes de decidir |
| Perú | Código Civil y Código de Comercio para B2B | Ley 29733 de protección de datos | Registro de asistencia obligatorio para empleadores del régimen privado, con multas por infracción muy grave según un blog de proveedor | Autorización del ministerio de transportes y comunicaciones para equipos, por confirmar | **[R]** registro: https://www.geovictoria.com/es-pe/blog/jornada-laboral-latinoamerica-2030/ (blog de un proveedor); **[NV]** el resto. Confianza baja |
| Argentina | Código Civil y Comercial para B2B | Ley 25.326 de protección de datos | La Ley 27.802 de Modernización Laboral (publicada el 6 de marzo de 2026 según un blog) introduce el banco de horas con registro | Homologación del ente regulador de comunicaciones, por confirmar | **[R]** banco de horas por la misma fuente de blog; **[NV]** el resto. Confianza baja |
| Estados Unidos | El Uniform Commercial Code, artículo 2, regula garantías implícitas y su exclusión, que debe ser visible. Varía por estado | Sin ley federal general. Ley BIPA de Illinois para biometría con acción privada y consentimiento por escrito. Leyes estatales de privacidad | La FLSA exige conservar registros de tiempo, tres años según el repositorio. Varias leyes estatales añaden requisitos | FCC Part 15 para emisores intencionales de radiofrecuencia, que incluyen lectores NFC | **[R]** BIPA: https://www.littler.com/news-analysis/dear-littler/dear-littler-what-does-our-company-need-do-we-begin-using-biometric ; **[R]** tres años por el repositorio; **[NV]** UCC y FCC. Los casos de BIPA son de 2017 a principios de 2020 en los resultados y no confirmé su estado actual |

**Principio de diseño que se deduce.** El esquema de datos y el motor de políticas ya son neutros (sede, zona, trabajador, evento) y las reglas son datos versionados por tenant y centro (CLAUDE.md sección 11). Cada país añade un paquete de configuración: texto informativo y base jurídica, plazos de conservación, formato de exportación, reglas de descanso y métodos de presencia permitidos. La garantía y el SLA se parametrizan por país en el contrato marco.

## G. Decisiones del negocio y puntos para abogados locales

### G.1 Decisiones del negocio

| Núm. | Decisión | Opciones | Tipo |
|---|---|---|---|
| 1 | ¿Se vende solo a empresas, o también a autónomos y entidades sin ánimo de lucro? | Solo empresas con actividad económica, o también otros (aplicaría garantía legal de consumo) | Comercial y jurídica |
| 2 | Plazo de garantía de placas NFC | 12 o 24 meses, con extensión de pago | Comercial |
| 3 | Plazo de garantía de lectores o terminales revendidos | El del fabricante, con mínimo propio | Comercial |
| 4 | Remedio de hardware y coste de envío | Reposición con envío gratuito o a cargo del cliente | Comercial |
| 5 | Stock de reposición en España | Cantidad y ubicación | Operativa |
| 6 | Tarifa de reposición por vandalismo o pérdida | Precio por unidad o por lote | Comercial |
| 7 | Niveles de soporte incluidos y de pago | Autoservicio, remoto, in situ | Comercial |
| 8 | Ventana de soporte y tiempos de respuesta por severidad | Horario laboral o 24/7 para críticas | Comercial |
| 9 | Disponibilidad comprometida y métricas del SLA | Cifra y definición (API de sincronización, sellado, consola) | Comercial y técnica |
| 10 | Créditos de servicio: escala, tope y remedio exclusivo | Porcentajes y tope | Comercial y jurídica |
| 11 | Instalación in situ: propia o con instaladores homologados | Cobertura geográfica y tarifa | Comercial |
| 12 | Vender o no lectores y terminales, y con qué marca | Reventa sin marca, marca propia | Estratégica y normativa |
| 13 | Quién figura como productor a efectos de residuos de aparatos eléctricos | OpskrOn, el fabricante o un importador | Normativa |
| 14 | Tope de responsabilidad contractual | Múltiplo de la cuota anual o importe fijo, con seguro | Comercial y jurídica |
| 15 | Alternativa al móvil personal: qué ofrece OpskrOn y qué debe aportar el cliente | Tablet de centro, kiosco, tarjeta | Producto |
| 16 | Qué métodos de presencia se activan por defecto | Placa y móvil, QR, passkey, otros | Producto |
| 17 | Alcance geográfico inicial y orden de mercados | España, Chile, Brasil, Alemania y siguientes (orden del repositorio) | Estratégica |
| 18 | Seguro de responsabilidad civil y de ciberriesgo | Coberturas y límites | Financiera |

### G.2 Puntos que deben revisar abogados locales

**España.**

1. Redacción de la garantía contractual, de las exclusiones y de la limitación de responsabilidad frente a la Ley 7/1998 y a los límites sobre dolo y negligencia grave.
2. Que la venta a autónomos y entidades sin ánimo de lucro no active por error la garantía legal de consumo del artículo 3 y siguientes del TRLGDCU.
3. Plazos de aviso de defectos frente al artículo 1490 del Código Civil (seis meses) y, para canales que revenden, los artículos 336 y 342 del Código de Comercio, y si una carga contractual de aviso en 30 días resulta admisible.
4. Calificación de la placa pasiva y del lector USB a efectos de la Directiva 2014/53/UE (artículo 2.1.1), del Real Decreto 188/2016 y del Real Decreto 110/2015 (artículo 3.a, que incluye aparatos que necesitan campos electromagnéticos).
5. Obligaciones de productor de residuos si OpskrOn vende o alquila lectores.
6. Alcance del Reglamento de Ciberresiliencia para OpskrOn si revende hardware con firmware, y de la nueva Directiva de responsabilidad por productos defectuosos desde el 9 de diciembre de 2026.
7. Contrato de encargo de tratamiento, anexo de seguridad, subencargados y plazos de brecha.
8. Estado del real decreto de registro digital (el artículo 34.9 vigente ya está verificado en el BOE).
9. Aplicación del artículo 90 de la LOPDGDD y del 87 al fichaje con móvil personal, ya que el texto del 87 solo cubre dispositivos facilitados por el empleador. Sentencia del Tribunal Supremo de 2021 citada en el repositorio.
10. Si un hash pseudonimizado en un ledger inmutable deja de ser dato personal y cómo se concilia con el derecho de supresión.
11. Compensación de gastos y disponibilidad cuando el cliente exige móvil personal.
12. Efecto del SLA de OpskrOn frente a la exposición en la línea de alertas y riesgos personales (Plan, apartado 7, línea 6).

**Otros países.** Un abogado local por mercado antes de vender: Reino Unido (Unfair Contract Terms Act y UK GDPR), Alemania (BAG y codeterminación), México, Colombia, Chile (fecha de vigencia de la Ley 21.719 y Resolución Exenta 38), Perú, Argentina y Estados Unidos (UCC, BIPA y FLSA, por estado).

## Anexo: fuentes consultadas

**Fuentes oficiales leídas el 2026-11-21 (descarga directa desde boe.es, eur-lex.europa.eu y aepd.es):**
* TRLGDCU, Real Decreto Legislativo 1/2007: https://www.boe.es/eli/es/rdlg/2007/11/16/1
* Código de Comercio, Real Decreto de 22 de agosto de 1885: https://www.boe.es/eli/es/rd/1885/08/22/(1)
* Código Civil, Real Decreto de 24 de julio de 1889: https://www.boe.es/eli/es/rd/1889/07/24/(1)
* LOPDGDD, Ley Orgánica 3/2018: https://www.boe.es/eli/es/lo/2018/12/05/3
* Real Decreto 110/2015: https://www.boe.es/eli/es/rd/2015/02/20/110
* Estatuto de los Trabajadores, Real Decreto Legislativo 2/2015: https://www.boe.es/eli/es/rdlg/2015/10/23/2
* Real Decreto 188/2016, equipos radioeléctricos: https://www.boe.es/eli/es/rd/2016/05/06/188
* Guía de la AEPD, La protección de datos en las relaciones laborales (diciembre 2025): https://www.aepd.es/guias/la-proteccion-de-datos-en-las-relaciones-laborales.pdf
* Directiva 2014/53/UE, artículos 1 y 2 y anexo I (texto en español): https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:32014L0053

**Fuentes secundarias o resúmenes de buscador (citadas en el texto):** guía de registro de jornada del Ministerio de Trabajo, guías y laboratorio de la AEPD, preguntas frecuentes del ministerio de transformación digital sobre equipos, preguntas frecuentes del ministerio de transición ecológica sobre residuos de aparatos, Eurosmart, ComplianceGate, Reed Smith, Freshfields, Sidley, Garrigues, Littler, legislation.gov.uk, gov.uk y los SLA públicos de Atlassian, Sanity, GitLab, LaunchDarkly y OneUptime.

**Nota sobre Legal Data Hunter.** La primera versión usó esa herramienta, que alcanzó su límite diario gratuito (restablecimiento 2026-11-21 a las 16:08 UTC, planes en https://legaldatahunter.com/pricing). Ya no hace falta: la verificación se rehízo con descargas directas de las fuentes oficiales.
