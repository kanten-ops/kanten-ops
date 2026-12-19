# Análisis de correos, estructura societaria y logística del hardware

Versión 0.1, 19 de diciembre de 2026, borrador de trabajo para decisión del propietario y para las consultas al abogado y al asesor fiscal. **No es asesoramiento jurídico ni fiscal.** Analiza, sin afectar al sistema actual, el material que aportó el propietario sobre tres asuntos: el correo del dominio, la estructura de matriz y filiales aplicada a una empresa colombiana que vende software desde España, y la logística del hardware con pocos activos. No se ha tocado el sitio, el código ni la base de datos, y no se ha creado ningún buzón ni se ha cambiado ningún registro de dominio. Lo único que toca el propietario son los pasos de la sección 3.4, en el panel de su hosting.

**Marcas.** V: leído en la fuente el 19-12-2026 (BOE por la API de datos abiertos, páginas de ayuda de Bluehost y documentación de Stripe) o en el repositorio. R: lo afirma un documento del repositorio o un extracto de buscador, sin releer. NV: opinión o propuesta de este documento, o dato que no se ha podido comprobar.

**Sobre el material de partida.** Este análisis parte de un resumen del material, que recoge los tres asuntos pero no su texto completo. Donde el resumen es ambiguo, se dice cómo se ha interpretado y esa interpretación es NV.

## 1. Resumen y veredictos

| Asunto | Veredicto | Qué falta |
|---|---|---|
| Correo en `opskron.com` frente a `.es` o `.co` | Seguir con `opskron.com` y no contratar otro dominio para el correo. Los alias son gratuitos y caben sobre una sola bandeja, con una advertencia: un alias de reenvío no sirve para enviar | Crear los buzones y alias (sección 3.4). Decidir la marca antes de comprar dominios defensivos |
| «correo@dominio/es» | No existe como forma de dirección. Es una confusión entre la dirección de correo y la ruta del idioma de la web | Nada. Basta con aclararlo |
| Matriz y filiales «como Amazon» | Es cierto como idea general y prematuro como estructura. La cuestión decisiva no es el esquema de filiales sino dónde está la sede de dirección efectiva y quién factura | Asesor fiscal y abogado con las preguntas de la sección 4.5 |
| IVA de destino y ventanilla única | Cierto en lo esencial para servicios digitales, con matices importantes entre cliente empresa y consumidor | Decidir si se vende solo a empresas y a quién se factura |
| Hardware con pocos activos | Aplicable en parte y por fases. Choca con la custodia de claves de OpskrOn (D-078), que impide el envío directo del proveedor al cliente de todo lo que lleve claves | Un pedido real, la prueba de placas y el procedimiento de instaladores |

## 2. Lo ya decidido en el repositorio que condiciona el análisis

| Decisión | Fuente | Efecto en este análisis |
|---|---|---|
| La sociedad no existe y no se cobra de verdad hasta que lo decida el propietario | `docs/APRENDIZAJES.md`, sección 2, V | Todo lo fiscal es hipotético. No hay entidad que facture |
| El mercado del sitio es «España y Europa, en euros» | `sitio/src/datos/precios.json`, V | América no es hoy un mercado publicado. La complejidad fiscal fuera de la UE se aplaza |
| El sitio solo existe en español | `sitio/messages/es.json`, V | No hay contenido inglés. Los buzones en inglés pueden crearse pero no publicarse |
| `opskron.com` comprado por el propietario en Bluehost, con correo de contacto en Bluehost; `kantenops.com` redirige | `docs/abogado/PREGUNTAS_NUEVAS.md`, N99, y D7, R | El dominio está a nombre personal hasta que exista la sociedad |
| El correo de contacto y el de privacidad del titular están vacíos | `sitio/src/datos/entidad.json`, V | La página de contacto dice que el correo no está disponible |
| El dominio se graba en las placas | `CATALOGO_DE_PRODUCTOS.md`, sección 11, V | Hay que fijar el dominio definitivo antes de grabar placas de producción |
| Las claves de las placas las carga OpskrOn, y no se entrega ninguna clave a un tercero | D-078, V | Limita el envío directo del proveedor y el uso de una logística externa |
| Alquiler con custodia, acta de entrega y valor de rescate (propuesta) | D-106, V | La logística debe permitir la custodia y la devolución |
| Gracia de arranque y acta de aceptación: especificación sin construir | `MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md`, capítulo 7, V | La autoinstalación guiada necesita un acta que hoy es manual |
| Un solo fundador, sin segundo nivel de soporte ni guardia | `VENTAJAS_Y_DESVENTAJAS_DEL_MODELO.md`, punto 2, V | El soporte remoto y la red de instaladores dependen de una sola persona |

## 3. Correos y dominio

### 3.1 Dominio único frente a `.es` o `.co`

**El material propone** quedarse con `@opskron.com`, porque las palabras `soporte` y `ventas` ya están en español, porque se gestiona un solo dominio y un solo proveedor, y porque un `.com` inspira más confianza fuera de España. Reserva el `.es` para un negocio que opere solo en España. Propone, si se vende también en inglés, `support@` y `sales@` en el mismo `.com`.

**Veredicto: de acuerdo, con cuatro precisiones propias.**

1. **La marca no está cerrada.** La lectura de TMview del 19-12-2026 no encuentra OPSKRON pero sí la raíz KRON en las clases 9 y 42 de control horario, y la alternativa preseleccionada es JORNORA (N98, R). Comprar dominios nuevos antes del dictamen de anterioridades puede ser dinero perdido si el nombre cambia. No se compra ningún dominio adicional hasta que el abogado responda a N98 y N99.
2. **El dominio va grabado en las placas.** Hasta fijar el dominio definitivo no deben grabarse placas de producción (`CATALOGO_DE_PRODUCTOS.md`, sección 11, V). Es otra razón para decidir marca y dominio antes que ampliar direcciones.
3. **El `.co` solo tiene sentido si se vende en Colombia, y hoy no se publica ese mercado** (`precios.json`, V). Registrarlo como dominio defensivo y redirigirlo es una decisión de marca y de coste, no de correo. Lo mismo vale para `.es`. El precio de registro de cada uno no se ha consultado: NV.
4. **Más dominios para correo significan más registros que mantener** (MX, SPF, DKIM, DMARC) y más superficie de suplantación. Un dominio defensivo debe redirigir la web y no recibir correo, o recibirlo solo con reenvío a la bandeja principal.

### 3.2 «Correo@dominio/es»

La forma `correo@dominio/es` no es una dirección válida: una dirección es `buzón@dominio.extensión`, y la barra no puede formar parte del dominio. Mi interpretación, que es NV, es que el resumen mezcla dos cosas: la dirección de correo (`soporte@opskron.com`) y la ruta de idioma de la web (`opskron.com/es/`, que es como el sitio organiza el español, V en la estructura de `sitio/src/app/[locale]`). Una extensión `.es` sí existe y daría `soporte@opskron.es`, pero exige registrar ese dominio aparte. No se necesita para el correo, por lo dicho en 3.1.

### 3.3 Buzones y alias propuestos

**Cómo funciona un alias en este hosting (V, ayuda de Bluehost leída el 19-12-2026).** Un *forwarder* redirige el correo entrante de una dirección a otra, y no es un buzón: no almacena ni permite leer correo por sí mismo. La ayuda no dice si se puede enviar desde la dirección de un forwarder, de modo que eso es NV. Una cuenta de correo real se crea con nombre de usuario y contraseña y su bandeja se abre en webmail (Roundcube); el espacio por defecto es de 500 MB y los planes Starter y Basic limitan cada buzón a 100 MB. El «catch-all» (dirección por defecto) está desactivado de serie por spam y seguridad, y un artículo lo limita a servidores VPS y dedicados.

**Arquitectura propuesta (NV).** Un solo buzón real, `info@opskron.com`, o el correo que ya use el propietario como destino, y el resto como reenvíos hacia él. Esto no cuesta nada y encaja con un único fundador. Cuando el volumen o una segunda persona lo pidan, se convierten en buzones reales los de `ventas` y `soporte`, que son los que hay que contestar con su propia dirección.

| Dirección | Para qué sirve | A quién llega hoy | Quién responde | Plazo objetivo (NV) | Publicar |
|---|---|---|---|---|---|
| `info@` | Contacto general y destino del formulario de la web mientras no haya más | Propietario | Propietario | 1 día laborable | Sí, como `correoContacto` cuando exista el titular |
| `ventas@` | Peticiones de demo, de presupuesto y de venta directa. Destino del aviso «¿Te interesa otro modelo?» | Propietario | Propietario, con el abogado en lo contractual | 1 día laborable | Sí, cuando la venta directa esté abierta |
| `soporte@` | Incidencias de clientes y administradores. No es el canal de los trabajadores, que se atienden por su supervisor y administrador (manual, capítulo 8, V) | Propietario | Propietario. Segunda persona técnica pendiente | 1 día laborable. Sin guardia 24 horas salvo compromiso escrito | Sí, con las condiciones de soporte |
| `privacidad@` | Ejercicio de derechos RGPD y avisos de brechas. Es el `correoPrivacidad` del titular | Propietario | Propietario. El plazo de respuesta a un derecho es de un mes (el servidor lo calcula en la solicitud, V en `PAQUETE_PARA_EL_ABOGADO.md`) | Revisión diaria. Aviso a clientes de una brecha en menos de 24 horas (`CATALOGO_DE_PRODUCTOS.md`, sección 11, V) | Sí, obligatorio en la política de privacidad |
| `facturacion@` | Facturas, cobros, cuotas, IVA y datos fiscales de clientes | Propietario, después la gestoría | Propietario | 2 días laborables | Cuando haya titular y cobro real. No antes |
| `seguridad@` | Avisos de vulnerabilidades. Va con la política de divulgación que recomienda `CERTIFICACIONES_Y_NORMAS.md` (sección 4, V) | Propietario | Propietario, con acuse de recibo | Acuse en 2 días laborables | Sí, junto con la política de divulgación y un fichero `security.txt` (R, estándar RFC 9116, no leído aquí) |
| `legal@` | Notificaciones contractuales, requerimientos, avisos legales y comunicaciones con abogados y autoridades | Propietario | Propietario, con el abogado | Revisión diaria | Solo en el aviso legal y en los contratos |
| `postmaster@` y `abuse@` | Direcciones de función que se esperan en un dominio con correo (RFC 2142, R, no leído aquí) | Propietario | Propietario | Revisión semanal | No |
| `sales@` | Ventas en inglés | Propietario | Propietario | 1 día laborable | No hasta que exista contenido en inglés |
| `support@` | Soporte en inglés | Propietario | Propietario | 1 día laborable | No hasta que exista contenido en inglés |
| `partners@` (opcional) | Instaladores, revendedores y referidores del modelo de venta directa | Propietario | Propietario | 2 días laborables | No hasta que exista un programa de partners |

**Notas de uso.**

* Crear `sales@` y `support@` no cuesta nada, pero publicarlos antes de ofrecer el servicio en inglés crea una expectativa que hoy no se cumple. Se recomienda crearlos y no publicarlos.
* Ninguna dirección debe usarse como remitente de avisos automáticos del producto. El correo transaccional (avisos de gracia, correos de acceso) no está conectado hoy (manual, sección 7.4, V) y debe salir de un servicio y un subdominio propios, con sus propios registros, para no mezclarlo con el correo humano ni hundir la reputación del dominio. Es una decisión futura (NV).
* El WhatsApp que facilitó el propietario es un canal más de ventas y soporte. No sustituye a `soporte@`, que deja constancia, y su uso debe figurar en la política de privacidad.
* Dos direcciones no deben quedar sin atender: `privacidad@` y `seguridad@`. Con un solo fundador, una ausencia larga las deja desatendidas. Es el mismo riesgo del punto 2 de ventajas y desventajas (V) y se cubre nombrando un segundo destinatario cuando exista.

### 3.4 Pasos del propietario en el panel de Bluehost

Los pasos proceden de las páginas de ayuda de Bluehost leídas el 19-12-2026 (V). El propietario ve el panel, así que si los menús difieren, mandan los suyos. **Antes de empezar**, no modificar los servidores de nombres, ni los registros MX, A o CNAME que ya funcionan, porque el sitio y el correo actuales dependen de ellos. Guardar una captura de la zona DNS como copia.

1. **Crear la cuenta real.** En el portal, Hosting, Mis planes, botón *cPanel Email*, *Email Accounts* y Continuar. Pulsar *+ Create*, elegir el dominio `opskron.com`, escribir `info` como nombre de usuario y poner una contraseña con el generador. Guardarla en un gestor de contraseñas y no escribirla en ningún chat. Revisar el espacio del buzón en *Edit Settings* (500 MB por defecto, y 100 MB en planes Starter y Basic).
2. **Abrir la bandeja.** Pulsar *Check Email* junto a la cuenta, *Open*, y se abre Roundcube.
3. **Crear los reenvíos.** Hosting, Mis planes, *cPanel Email*, *Forwarders*, Continuar y *Add Forwarder*. Escribir el nombre de usuario (por ejemplo `ventas`), elegir el dominio, marcar *Forward to email address* y escribir `info@opskron.com`. Repetir con `soporte`, `privacidad`, `facturacion`, `seguridad`, `legal`, `postmaster`, `abuse`, `sales`, `support` y, si se quiere, `partners`. **No elegir** la opción de descartar el correo.
4. **No activar el catch-all.** Está desactivado de serie por spam y seguridad (V).
5. **Comprobar.** Enviar un correo desde una cuenta externa a cada alias y confirmar que llega a Roundcube, también a la carpeta de no deseado. Si no llega, la ayuda indica revisar que el reenvío no esté en descartar, el destino y los registros MX y SPF.
6. **Responder desde la dirección correcta.** La ayuda de Bluehost no explica cómo enviar desde un alias de reenvío (V: la página no lo dice). Dos caminos, NV: configurar el cliente de correo del propietario para que envíe «como» la dirección con los datos de servidor de saliente que muestre cPanel para la cuenta, o crear cuentas reales para `ventas` y `soporte` y abrirlas por IMAP en el cliente (la ayuda menciona IMAP y POP sin dar servidores ni puertos). Hasta decidirlo, se responde desde `info@` y se aclara la dirección de origen en el cuerpo.
7. **Comprobar la entrega.** La ayuda de Bluehost no menciona SPF ni DKIM (V). Revisar en cPanel que existan y sean válidos los registros SPF y DKIM del dominio, para lo que cPanel suele ofrecer una herramienta de entregabilidad (NV, conviene confirmar el nombre en el panel). Añadir después un registro DMARC con política `none` y una dirección de informes, que se endurece cuando los informes estén limpios (R, práctica habitual, no leída aquí). Sin esto, las respuestas pueden acabar en el correo no deseado del cliente.
8. **Proteger la cuenta.** Activar la verificación en dos pasos del panel si el portal la ofrece (NV), comprobar que el dominio tiene renovación automática y bloqueo de transferencia, y anotar a nombre de quién está registrado hasta que exista la sociedad (N99).
9. **Avisar al equipo de construcción.** Una vez creados `info@` y `privacidad@`, el equipo rellena `correoContacto` y `correoPrivacidad` en `sitio/src/datos/entidad.json` y publica una versión del sitio. El propietario aprueba antes de publicar. El artículo 10.1 de la Ley 34/2002 exige correo y demás datos del titular (V según `PAQUETE_PARA_EL_ABOGADO.md`), de modo que el titular provisional hay que decidirlo antes.

## 4. Estructura de matriz y filiales, IVA y fiscalidad

### 4.1 Lo que dice el material

Que una estructura de matriz y filiales como la de Amazon permite organizar la operación por países, con precios de transferencia entre las entidades, IVA de destino y ventanilla única, y que eso se aplicaría a una empresa colombiana que vende software desde España a clientes de la UE y de América.

### 4.2 Qué es cierto (con fuente)

1. **Las operaciones entre entidades vinculadas se valoran a precio de mercado.** El artículo 18 de la Ley del Impuesto sobre Sociedades dice que las operaciones entre personas o entidades vinculadas se valoran por su valor de mercado, el que habrían acordado partes independientes (V, BOE-A-2014-12328). Son vinculadas, entre otras, una entidad y sus socios, una entidad y sus administradores, y dos entidades de un mismo grupo (V, artículo 18.2). Dos consecuencias: una filial no permite fijar precios a conveniencia, y una sociedad y su socio fundador ya son partes vinculadas aunque no haya filiales, así que una cesión de propiedad intelectual del fundador a la sociedad, un préstamo o un sueldo deben pactarse a valor de mercado.
2. **El IVA de los servicios entre empresas se paga donde está el cliente.** Según el artículo 69.Uno.1.º de la Ley del IVA, un servicio prestado a un empresario o profesional que actúa como tal se entiende realizado en el territorio de aplicación del impuesto cuando el destinatario está establecido allí, con independencia de dónde esté el prestador (V, BOE-A-1992-28740, versión vigente desde 2015). Si el prestador no está establecido en España y el cliente es un empresario establecido en España, el sujeto pasivo es el cliente (artículo 84.Uno.2.º, V): es la inversión del sujeto pasivo.
3. **Para el consumidor la regla es otra.** Para un destinatario que no es empresario, el artículo 69.Uno.2.º sitúa el servicio en España si el prestador está establecido en España (V). Pero los servicios prestados por vía electrónica a no empresarios establecidos en España, prestados por un empresario que no sea uno establecido únicamente en otro Estado miembro, tributan en España (artículo 70.Uno.4.º b, V). Cuando el prestador está establecido solo en otro Estado miembro, el servicio tributa en España si se supera el límite de 10.000 euros anuales de ventas a distancia y servicios electrónicos intracomunitarios, o si opta por tributar en destino (artículos 70.Uno.4.º a y 73, V). Es la lógica del «IVA de destino».
4. **La ventanilla única existe** y permite declarar en un solo Estado el IVA de las ventas a consumidores de varios. Es mi conocimiento general (R) y no se ha leído en fuente en este trabajo, así que su funcionamiento exacto es NV hasta que lo confirme el asesor.
5. **El convenio de doble imposición España y Colombia existe.** Se firmó en Bogotá el 31 de marzo de 2005, el instrumento de ratificación se publicó en el BOE el 28 de octubre de 2008 (BOE-A-2008-17209, V) y en Colombia lo aprobó la Ley 1082 de 2006 (R). La fecha de entrada en vigor y los años en que surte efecto no se han leído: NV (artículo 28, V el mecanismo).

### 4.3 Qué está simplificado o es dudoso

1. **«Como Amazon» describe una organización por escala, no un punto de partida.** Un grupo con filiales exige constituir, contabilizar, auditar en su caso y declarar en cada país, y justificar los precios de transferencia con documentación (artículo 18.3, V el principio, NV el detalle de umbrales). Para un negocio sin ingresos, con un fundador y sin cliente real, el coste y el riesgo superan cualquier ahorro. La estructura de filiales responde a *dónde ocurre la actividad*, no a un deseo de repartir beneficios.
2. **El punto central no es el esquema sino la residencia de la entidad.** El material habla de una «empresa colombiana que vende desde España». Una sociedad colombiana cuyo único administrador dirige y controla su actividad desde España corre el riesgo de ser considerada residente en España, porque la Ley del Impuesto sobre Sociedades considera residentes las entidades con sede de dirección efectiva en territorio español, y define esa sede como el lugar donde radica la dirección y control del conjunto de sus actividades (artículo 8.1.c, V). El convenio resuelve la doble residencia de una entidad a favor del Estado de su sede de dirección efectiva (artículo 4.3, V). Aplicado a un fundador colombiano que vive y trabaja en España, el resultado probable es que una sociedad colombiana quedaría gravada en España como residente, con su obligación de declarar y su renta mundial, y habría pagado además los costes de una entidad extranjera. Esto es NV: lo decide el asesor con los hechos.
3. **Aun sin ser residente, podría haber establecimiento permanente.** El convenio define el establecimiento permanente como un lugar fijo de negocios mediante el cual una empresa realiza toda o parte de su actividad, e incluye una persona que habitualmente concluya contratos en nombre de la empresa (artículo 5.1 y 5.5, V). El fundador que trabaja y firma contratos desde su domicilio en España es un candidato. Si hubiera establecimiento permanente en España, España podría gravar los beneficios atribuibles a él (artículo 7.1, V). Ver preguntas de la sección 4.5.
4. **La residencia fiscal del fundador es una cuestión aparte.** Para el IRPF se es residente en España si se permanece más de 183 días al año o si radica en España el núcleo principal o la base de sus actividades o intereses económicos (artículo 9.1, V, BOE-A-2006-20764). Si fuera residente en ambos Estados, el convenio fija criterios de desempate: vivienda permanente, centro de intereses vitales, residencia habitual y nacionalidad (artículo 4.2, V). Qué ocurre con las obligaciones personales en Colombia, y si hay un régimen especial para recién llegados a España o para emprendedores de empresas emergentes (la Ley 28/2022 de empresas emergentes existe y está vigente, V en metadatos del BOE), no se ha leído: NV.
5. **Un fundador extranjero y su autorización de trabajo.** Administrar una sociedad y trabajar para ella, o ser autónomo, puede requerir una autorización de residencia y trabajo por cuenta propia. No se ha leído nada sobre extranjería: NV, es una pregunta para un abogado de extranjería y no puede darse por supuesta.
6. **El IVA de América no se sabe.** Cada país de América tiene su propio régimen de IVA, de impuesto sobre ventas y de retenciones para servicios digitales prestados desde el exterior, con registros del vendedor extranjero en algunos casos. No se ha leído ninguno: NV. El sitio solo publica España y Europa, en euros (V). Se recomienda **no vender de forma activa fuera de la UE hasta tener asesor local** y, si un cliente de América pide contrato, tratarlo como venta directa, con asesor.
7. **Las ventas a consumidores complican todo.** D-093 permite que cualquiera contrate, también autónomos y equipos pequeños. Si hay consumidores, el IVA de destino y la ventanilla única se aplican a servicios electrónicos con el límite de 10.000 euros (V, artículo 73) y las garantías del consumidor no se pueden reducir (V, nota de precios). La recomendación de la nota de precios, restringir la venta a empresas y profesionales y declararlo, **simplifica también la fiscalidad**, porque el IVA entre empresas se resuelve con el NIF-IVA del cliente y la inversión del sujeto pasivo. La comprobación del NIF-IVA comunitario se hace en el sistema oficial de la Comisión, VIES (R, no consultado aquí).
8. **El hardware y la instalación siguen reglas distintas del software.** Las entregas de bienes a otros Estados y los servicios de instalación en un local de otro país no se rigen por la regla de los servicios electrónicos. No se ha leído su tratamiento: NV.

### 4.4 Stripe y el comerciante de registro (merchant of record)

Lo leído en la documentación de Stripe el 19-12-2026 (V):

* Stripe Managed Payments es una solución en la que Stripe es el comerciante de registro y asume el cumplimiento del IVA y de impuestos equivalentes en más de 80 países, además del fraude, las disputas y el soporte por transacción.
* La ubicación del negocio debe estar en una lista de países, que incluye España y no incluye Colombia. Stripe decide el acceso tras una revisión de elegibilidad.
* Solo admite productos digitales: software, SaaS, contenido y servicios electrónicos. **Excluye bienes físicos y servicios profesionales, entre ellos el desarrollo, la consultoría y el soporte técnico**, y exige un producto completamente automatizado, sin intervención humana.
* No admite Connect, ni pagos con Elements o con la API de Payment Intents, ni crear suscripciones fuera de Checkout o de Payment Links, ni facturas puntuales sobre un cliente, ni integraciones fiscales de terceros.
* Por un extracto de buscador (R), añade una comisión del 3,5 % por transacción sobre las comisiones ordinarias, y genera sus propios documentos de facturación.

**Consecuencias para OpskrOn (NV).**

1. Podría cubrir, como mucho, la suscripción de autoservicio de la web, y nunca el hardware, la instalación, la formación, el soporte ni el desarrollo a medida, que son la parte de la venta directa.
2. Exige que la entidad esté en España u otro país de la lista, lo que apunta de nuevo a una sociedad española y no colombiana como entidad vendedora.
3. El producto cobra por trabajador activo y mes, y la integración actual de Stripe con Checkout, portal y webhook está en modo de prueba (V en `PAQUETE_PARA_EL_ABOGADO.md`). Si los cambios de cantidad de trabajadores se hacen creando o modificando suscripciones fuera de Checkout, podría no ser compatible. No se ha comprobado.
4. Con el comerciante de registro, quien factura al cliente es Stripe y no OpskrOn. Hay que ver qué significa eso para la factura que el cliente profesional espera y para la factura electrónica de 2027, y quién figura como parte del contrato de servicio. Se relaciona con N90.
5. No resuelve la fiscalidad directa (impuesto sobre sociedades, residencia, establecimiento permanente). Solo el IVA y equivalentes.

### 4.5 Retención en origen y convenio

El convenio distingue entre dos clases de renta que importan a una empresa de software.

* **Beneficios empresariales** (artículo 7): solo se gravan en el Estado de residencia de la empresa, salvo que tenga establecimiento permanente en el otro, y entonces solo se gravan los beneficios imputables a él (V).
* **Cánones o regalías** (artículo 12): el Estado de origen puede gravarlos con un límite del 10 % del importe bruto si el beneficiario efectivo es residente del otro Estado. El apartado 3 define el término de modo amplio, e incluye explícitamente los servicios de asistencia técnica, los servicios técnicos y los de consultoría (V).

La cuestión práctica es en cuál de las dos categorías cae el pago de un cliente colombiano por una suscripción de software alojado, por una licencia de uso o por una instalación con asistencia técnica. Si cae en cánones, Colombia podría retener hasta el 10 %, y el artículo 22 prevé que el Estado de residencia permita deducir el impuesto pagado en el otro (V, método de imputación, dentro de los límites de la legislación interna). No se ha leído la legislación interna de Colombia sobre retenciones ni sobre IVA de servicios digitales del exterior: NV. Es la parte que debe confirmar un asesor con presencia en ambos países.

### 4.6 Preguntas concretas para el abogado y el asesor fiscal

Se numeran con la letra F para incorporarlas al dossier cuando se decida.

**F1. Entidad vendedora y estructura.**

* F1.1. Si el propietario es un extranjero residente en España, qué estructura recomiendan para empezar: una sociedad limitada española como única entidad, o una sociedad colombiana. Qué coste y qué riesgo tiene cada una.
* F1.2. Si se mantuviera una sociedad colombiana administrada desde España, cuál es la probabilidad de que se considere residente en España por sede de dirección efectiva (artículo 8.1.c de la Ley del Impuesto sobre Sociedades y artículo 4.3 del convenio), y si el domicilio del fundador crearía además un establecimiento permanente (artículo 5 del convenio).
* F1.3. Cuándo tendría sentido una filial en Colombia (clientes, soporte o desarrollo allí) y qué contrato intragrupo y qué precio de transferencia exigiría (artículo 18 de la Ley del Impuesto sobre Sociedades).
* F1.4. Qué entidad debe facturar el software, el hardware, la instalación y el alquiler, y si conviene una sola factura o varias.

**F2. Residencia y autorización del fundador.**

* F2.1. Residencia fiscal del fundador en España y en Colombia, obligaciones de declaración en ambos Estados y aplicación del criterio de desempate del convenio (artículo 4.2).
* F2.2. Si existe un régimen especial para recién llegados o para emprendedores de empresas emergentes que le sea aplicable (Ley 28/2022 y régimen de personas desplazadas), y qué requisitos tiene.
* F2.3. Autorización de residencia y trabajo por cuenta propia para administrar la sociedad y desarrollar su actividad (abogado de extranjería).

**F3. IVA.**

* F3.1. Tratamiento del IVA de las suscripciones a empresas de España, de otros Estados de la UE y de países fuera de la UE: factura sin IVA con inversión del sujeto pasivo, mención en factura y comprobación del NIF-IVA (arts. 69.Uno.1.º y 84.Uno.2.º).
* F3.2. Si se acepta vender a consumidores, cuándo se supera el límite de 10.000 euros (art. 73), cuándo se opta por la ventanilla única y qué obligaciones tiene en cada Estado.
* F3.3. IVA de la venta de hardware a clientes de otros Estados de la UE y fuera de la UE, de la instalación en un local situado en otro país y del alquiler con custodia.
* F3.4. Si el prepago de 60 meses y los hitos de pago de la venta directa se imputan por devengo o por cobro, y cómo se factura un prepago plurianual.
* F3.5. Factura electrónica y VeriFactu de 2027 en la facturación de la sociedad y de Stripe.

**F4. Cobro, Stripe y comerciante de registro.**

* F4.1. Qué conviene más para la web de autoservicio: cobrar con Stripe como entidad española y gestionar el IVA con una herramienta de cálculo, o usar Stripe Managed Payments como comerciante de registro, y qué cambia en facturas, contrato y comisiones.
* F4.2. Cómo se separa en el cobro lo que Stripe puede cubrir del hardware, la instalación y el desarrollo a medida.
* F4.3. Qué cuenta bancaria y qué divisas, y qué efecto fiscal tiene cobrar en pesos colombianos o en dólares.

**F5. Cobros desde Colombia y América.**

* F5.1. Retención en origen sobre pagos de clientes colombianos: si una suscripción, una licencia o una instalación con asistencia son beneficios empresariales (artículo 7 del convenio) o cánones (artículo 12, con el límite del 10 % y la inclusión de servicios técnicos), y cómo se aplica la imputación del impuesto (artículo 22).
* F5.2. IVA, retención y registro del vendedor extranjero en Colombia, y régimen equivalente en los demás países de América donde se piense vender.
* F5.3. Si compensa no vender en América hasta tener asesor local.

**F6. Soporte y personal en Colombia.**

* F6.1. Si contratar soporte en Colombia crea establecimiento permanente o una obligación laboral y fiscal allí, y qué tipo de contrato conviene.
* F6.2. Si el acceso desde Colombia a datos personales de clientes europeos es una transferencia internacional y qué garantías exige (cláusulas contractuales tipo, evaluación, aviso a los clientes). Que Colombia tenga o no decisión de adecuación de la Unión Europea no se ha comprobado: NV.

## 5. Logística del hardware con pocos activos

### 5.1 Qué dice el material

Que no hay que alquilar almacén ni contratar un equipo de almacén al principio, sino pagar solo por el espacio ocupado y por cada envío de un operador externo. Que la instalación se resuelva en tres niveles: autoinstalación guiada con QR, soporte técnico remoto y, para clientes grandes, instaladores externos por servicio o una red de instaladores certificados a los que se asigna el trabajo con un software de órdenes de servicio y se les paga una tarifa fija, dando la garantía bajo la marca de OpskrOn. Y que el desarrollo y el producto se hagan desde España, con soporte remoto posible desde Colombia.

### 5.2 Lo que ya está decidido y limita el diseño

* **OpskrOn no tiene almacén ni stock hoy.** Compra al proveedor después del pedido y verifica antes las existencias (nota de precios, secciones 4.2 y 5, V).
* **Las claves de las placas las carga OpskrOn.** Se pide al proveedor etiquetas con claves de fábrica y sin bloquear, y la herramienta propia de provisión las configura con la clave maestra siempre en el servidor, de modo que no se entrega ninguna clave a un tercero. No se paga la configuración en fábrica de 500 euros (D-078, V).
* **La compra de hardware la decide el propietario** (D-016, V).
* **Alquiler con custodia, acta de entrega, borrado remoto y valor de rescate** (D-106, V), con riesgo de capital inmovilizado, y la recomendación de empezar por la venta (ventajas y desventajas, punto 7, V).
* **Gracia de arranque y acta de aceptación**: la gracia es de 72 horas por defecto, el sistema deja de crecer si vence sin acta, pero el fichaje y la revocación no se bloquean nunca (manual, capítulo 7, V). **No está construida.**

### 5.3 Qué parte es aplicable, cuándo y qué falta

| Pieza del material | ¿Aplicable hoy? | Cuándo | Qué falta | Marca |
|---|---|---|---|---|
| **Envío directo del proveedor al cliente** | **Solo para lo que no lleva claves ni registro**, como soportes y cargadores. **No para placas, tarjetas ni equipos con claves o con alta de dispositivo**, que deben pasar por OpskrOn para la recepción, la lectura de UID y la provisión (nota de precios, pasos 7 y 8) | Placas y tarjetas: solo si cambia D-078 | Una decisión del propietario si se quiere cambiar D-078. Un pedido real que contraste plazos | V la restricción, NV el resto |
| **Envío directo desde fuera de la UE** | No recomendable | Con asesor de producto y residuos | Si OpskrOn introduce profesionalmente aparatos eléctricos de otro país, puede ser considerada productora a efectos de residuos (artículo 3.h del Real Decreto 110/2015, V el texto, NV la aplicación). Eso añade registro y obligaciones | V el texto |
| **Operador logístico externo (3PL)** | No hoy | Cuando haya volumen de pedidos recurrente y existan entidad y presupuesto aprobado por el propietario | Que la provisión se pueda hacer antes de asignar la placa a un cliente, para que el operador solo almacene y envíe lo ya provisionado. No se ha comprobado que sea posible: las claves se derivan del UID con la clave maestra en el servidor, pero asignar una placa a un cliente después es NV. Contrato de custodia con borrado y devolución, y seguro | NV. El precio por espacio y envío del material es R sin contrastar |
| **Instaladores por visita** | Sí, como figura prevista, pero sin procedimiento ni contrato | Con el primer cliente que necesite instalación presencial | Contrato de instalador, formación y checklist, seguro de responsabilidad civil, tarifa fija pactada y hoja de registro de pruebas. El instalador no recibe claves ni acceso a la provisión. Tarifa de la web: 90 € por visita y 15 € por punto (V), y el coste real del instalador se desconoce (NV) | V el papel IS del manual, NV el resto |
| **Red de partners certificados** | No hoy | Tras los primeros clientes y con el producto verificado en campo | Definir «certificado», formación y examen, contrato con el abogado (¿falsa dependencia?, ¿repetición de daños?), y control de calidad. La garantía bajo la marca de OpskrOn obliga a OpskrOn frente al cliente aunque instale un tercero | NV |
| **Software de órdenes de servicio para asignar instaladores** | La propia línea L3 de OpskrOn está diseñada y sin construir (`CATALOGO_DE_PRODUCTOS.md`, sección 4.3, V) | Cuando se construya L3, y hasta entonces con una hoja de cálculo | Construir L3 o usar una herramienta externa, con coste y tratamiento de datos | V el estado |
| **Autoinstalación guiada con QR** | Sí, y ya forma parte del modelo para el nivel Básico: la instalación de autoservicio es gratuita y la web publica guías (V, `precios.json` y guías de `docs/`). Para hardware, solo en sedes pequeñas | Para sedes con placas, cuando haya provisión probada y acta de aceptación construida | El material habla de equipos «preconfigurados de fábrica», que contradice D-078: las claves las pone OpskrOn, no el fabricante. Lo viable es que OpskrOn provisione y envíe, y que el cliente active y vincule con QR. Falta la prueba real de ese flujo y el vídeo corto, que no consta en el repositorio | V D-078, NV el vídeo |
| **Soporte técnico remoto** | Sí, con límites | Ya, para clientes del autoservicio. Con más volumen, cuando haya segunda persona técnica | El acceso a datos exige una sesión abierta por el administrador del cliente (D-100, V). Una guardia 24 horas no existe (V). Un paquete de diagnóstico sin datos personales reduciría esa dependencia (propuesta del punto 11 de ventajas y desventajas, V) | V |
| **Soporte desde Colombia** | No hoy | Cuando haya un segundo nivel de soporte | Ver F6.2: puede ser una transferencia internacional de datos y puede crear establecimiento permanente o relación laboral allí. Además, cubrir el horario de América no es un mercado hoy publicado (V) | NV |

### 5.4 Alineación con D-106, el periodo de gracia y el acta de aceptación

1. **Venta frente a alquiler.** El material habla de no tener «alquiler de naves ni nóminas de almacén». Eso se refiere a almacenes y personal, no al alquiler de equipos a clientes, que sí inmoviliza caja (D-106). Para una logística con pocos activos lo coherente con el repositorio es **empezar por la venta, con el cliente trayendo su tableta**, y ofrecer el alquiler más tarde, con depósito y tope de unidades (ventajas y desventajas, punto 7, V).
2. **Hito de pago y acta.** Cuando la instalación la haga un instalador o el propio cliente, el segundo hito de pago de la venta directa debe depender del **acta de aceptación**, no de la entrega del equipo. Hoy esa acta es un documento manual, porque la gracia de arranque no está construida. Mientras tanto, el acta de aceptación se firma fuera del producto y el hito se liga a ella en el contrato.
3. **Gracia y autoinstalación.** La gracia de 72 horas separa «funciona» de «aceptado», lo que encaja con la autoinstalación: el cliente instala, usa y confirma. Si vence sin acta, se bloquean altas y cambios pero nunca el fichaje (V). Esto protege a OpskrOn frente al cliente que instala solo y no firma.
4. **Garantía en cadena.** Si OpskrOn da la garantía bajo su marca aunque instale un tercero, necesita el registro de garantía por unidad (lote, UID, fecha de entrega, proveedor, plazo) y el derecho de repetición contra el instalador y el proveedor, igual que en la nota de precios (sección 6, V). La garantía propia no debe ser mayor ni más amplia que la del proveedor.
5. **Fin de vida.** Retirada, borrado remoto, residuos de aparatos eléctricos y pilas siguen siendo del régimen de la nota de precios (secciones 8.3 y 8.4, V el texto, NV la aplicación). No se resuelven por tener un operador logístico.

### 5.5 Recomendación

1. Empezar sin operador logístico y sin partners: pedido bajo cotización, compra por el propietario, recepción y provisión por OpskrOn, envío al cliente y autoinstalación guiada, con soporte remoto.
2. Documentar el procedimiento de instalación presencial y el contrato tipo de instalador antes del primer cliente que lo pida, sin contratar nada.
3. Revisar la logística externa cuando haya pedidos recurrentes y se haya comprobado si la provisión previa es técnicamente posible.
4. Mantener el soporte en España hasta que exista una segunda persona y las respuestas de F6.

## 6. Qué falta, por orden

1. Crear los buzones y alias (sección 3.4). No cuesta nada y desbloquea el contacto de la web.
2. Decidir el titular provisional con el abogado, y rellenar los datos del titular (`entidad.json`).
3. Llevar al abogado y al asesor fiscal las preguntas de las secciones 4.6 y, para la venta directa, el grupo F de `MODELO_DE_VENTA_DIRECTA_SOFTWARE_Y_HARDWARE.md`.
4. Decidir marca y dominio antes de grabar placas y de comprar dominios defensivos.
5. Hacer un pedido real a un proveedor para contrastar plazos, costes y compatibilidad (D-024).
6. Probar el flujo de placa provisionada, envío y activación por QR.

## 7. Fuentes leídas

| Fuente | Qué se leyó | Marca |
|---|---|---|
| BOE-A-1992-28740, Ley 37/1992 del IVA, artículos 69, 70, 73 y 84 | Lugar de realización de servicios, servicios electrónicos, límite de 10.000 euros y sujeto pasivo, versión vigente | V |
| BOE-A-2014-12328, Ley 27/2014 del Impuesto sobre Sociedades, artículos 8 y 18 | Residencia de entidades y operaciones vinculadas | V |
| BOE-A-2006-20764, Ley 35/2006 del IRPF, artículo 9 | Residencia habitual del contribuyente | V |
| BOE-A-2008-17209, convenio España y Colombia, artículos 4, 5, 7, 12, 22 y 28 y protocolo | Residencia, establecimiento permanente, beneficios empresariales, cánones, eliminación de la doble imposición y entrada en vigor | V |
| BOE-A-2022-21739, Ley 28/2022 de empresas emergentes | Existencia y vigencia, solo metadatos | V el título, NV el contenido |
| Ayuda de Bluehost sobre forwarders y cuentas de correo | Pasos, límites de buzón y catch-all | V |
| Documentación de Stripe sobre Managed Payments y su elegibilidad | Alcance, países, productos y exclusiones | V |
| Extracto de buscador sobre la comisión de Stripe Managed Payments | 3,5 % por transacción | R |
| Repositorio: D-007, D-016, D-040, D-078, D-093, D-106, `LOGICA_VENTA_Y_ALQUILER.md`, `NOTA_PRECIOS_GARANTIAS_Y_RESPONSABILIDADES.md`, `MANUAL_DE_INSTALACION_SEGURIDAD_Y_LANZAMIENTO.md`, `PAQUETE_PARA_EL_ABOGADO.md`, `precios.json`, `entidad.json` | Decisiones y estado de lo construido | V |

## Qué sigue sin respuesta del propietario

1. Crear en el panel de Bluehost los buzones y reenvíos de la sección 3.4.
2. Titular provisional que contrata y cobra mientras no exista la sociedad. Queda para rellenar.
3. Si se compran o no dominios defensivos, y cuándo, tras el dictamen de marca.
4. Si se publica algún buzón en inglés.
5. Qué entidad quiere constituir y si entrega las preguntas de la sección 4.6 al asesor fiscal y al abogado.
6. Si cambia D-078 para permitir el envío directo de placas desde el proveedor. Se recomienda no cambiarlo.
7. Si se abre alguna vez el soporte desde Colombia.

## Lo que no se pudo comprobar

No se leyó la legislación interna de Colombia sobre IVA, retenciones o servicios digitales del exterior, ni la de otros países de América. No se leyó el régimen de la ventanilla única, la factura electrónica de 2027, las normas de extranjería ni el régimen de personas desplazadas. No se comprobó si Colombia tiene decisión de adecuación de la Unión Europea ni si una placa se puede asignar a un cliente después de provisionada. No se probó ningún envío, proveedor logístico ni instalador. No se comprobaron los menús reales del panel del propietario, ni el nombre de la herramienta de entregabilidad de cPanel, ni cómo enviar desde un alias en Bluehost. La interpretación de «correo@dominio/es» y de «una empresa colombiana que vende desde España» es del autor. La fecha de entrada en vigor del convenio no se verificó.
