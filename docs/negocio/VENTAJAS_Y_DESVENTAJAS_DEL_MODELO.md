# Ventajas y desventajas del modelo de OpskrOn, con soluciones

Versión 0.1, 19 de diciembre de 2026. Análisis honesto de en qué nos desventaja, nos desmejora o nos expone nuestro modelo frente a competidores y frente a clientes, y de cómo se corrige cada punto. **Es un análisis del equipo para decisión del propietario, no asesoramiento legal**: lo que toca a contratos va marcado para el abogado. Las soluciones son propuestas; el propietario decide qué ofrece el negocio, cuándo y con qué gasto, y ninguna se ha construido ni aprobado por el hecho de aparecer aquí.

**Marcas.** V: leído en la fuente indicada (código, migración o documento del repositorio, o condiciones públicas de un tercero). R: lo afirma un documento del repositorio o una fuente secundaria sin que se haya vuelto a leer. NV: estimación o hipótesis del equipo sin contrastar. Las condiciones de terceros citadas están en `docs/abogado/clausulas/README.md`, con su URL y su marca.

**Cómo se mide la gravedad.** Alta: puede impedir vender o cobrar, o expone a OpskrOn a una responsabilidad que no puede asumir. Media: reduce ventas o margen, o genera fricción que el cliente notará. Baja: molestia o riesgo remoto. Cada punto indica a quién afecta: **competidores** (nos deja en desventaja frente a ellos), **clientes** (los perjudica o los expone a ellos) y **OpskrOn** (nos expone a nosotros).

**Una advertencia sobre la base.** Según la estimación del equipo, el producto está construido al 68 por ciento y verificado al 38 por ciento (`docs/ESTADO_REAL_19-12-2026.md`). Ninguna función se probó en un teléfono real ni con un lector NFC real y el cobro está en modo de prueba. Todo lo que aquí se dice del producto es lo que dicen el código, las migraciones y los documentos, no un despliegue probado.

## 1. Resumen, por orden de prioridad

| N.º | Desventaja | A quién afecta | Gravedad | Tipo de solución | Quién la mueve |
|---|---|---|---|---|---|
| 1 | La sociedad no existe: sin titular no se puede cobrar, firmar ni publicar los datos legales | OpskrOn | Alta | Proceso | Propietario y abogado |
| 2 | Un solo fundador: continuidad, soporte, guardia y vacaciones | OpskrOn y clientes | Alta | Proceso y contrato | Propietario |
| 3 | Evidencia inmutable frente a corregir errores del cliente | Clientes y competidores | Alta | Producto y contrato | Equipo y abogado |
| 4 | Producto construido pero poco verificado, sin pruebas en móvil ni NFC reales | Clientes y OpskrOn | Alta | Proceso | Equipo |
| 5 | No ser empresa reforzada: sin seguro, sin capital, sin departamento jurídico | OpskrOn | Alta | Proceso y contrato | Propietario y abogado |
| 6 | Ausencia de certificaciones, reseñas y clientes de referencia | Competidores | Alta en cuentas medianas, media en pymes | Proceso | Propietario |
| 7 | Alquiler de equipos que inmoviliza caja | OpskrOn | Media a alta | Precio y contrato | Propietario |
| 8 | Dependencia de pocos proveedores de hardware | OpskrOn y clientes | Media a alta | Proceso y contrato | Propietario |
| 9 | Cualquiera puede contratar: autónomos y consumidores | OpskrOn | Media a alta | Contrato | Abogado |
| 10 | Prepago de 60 meses sin respaldo financiero | Clientes y OpskrOn | Media a alta | Contrato y precio | Propietario y abogado |
| 11 | Soporte con acceso autorizado: más lento que el de otros | Clientes y competidores | Media | Producto y proceso | Equipo |
| 12 | Geocerca en modo «exigir» sin alternativa mínima | Clientes y OpskrOn | Media | Producto y contrato | Equipo y abogado |
| 13 | Trabajo sin red: hora y orden de los eventos | Clientes | Media | Producto | Equipo |
| 14 | Cobro por trabajador activo con tope y mínimo | OpskrOn | Media | Precio | Propietario |
| 15 | Modo gratuito sin límite de conservación | OpskrOn | Media | Contrato y producto | Abogado y equipo |
| 16 | Dependencia de proveedores de infraestructura | OpskrOn | Media | Proceso | Equipo |
| 17 | Competidores ya ofrecen piezas de lo que presentamos como diferencial | Competidores | Media | Producto y mensaje | Propietario |
| 18 | Nombre y marca con la raíz KRON de otros titulares | OpskrOn | Media | Proceso | Abogado |
| 19 | Margen bajo en la reventa de equipos | OpskrOn | Baja a media | Precio | Propietario |
| 20 | Comparativa pública de precios y nivel de grupo con empresas pequeñas | OpskrOn y clientes | Baja a media | Contrato y producto | Abogado |

## 2. Detalle y solución de cada punto

### 1. La sociedad no existe

**Qué ocurre.** El titular del sitio, el contrato con clientes, la marca y el cobro dependen de una sociedad que aún no está constituida. Los datos del titular están vacíos en `sitio/src/datos/entidad.json` y el artículo 10.1 de la Ley 34/2002 exige denominación, domicilio, correo, datos registrales y NIF, y ya hay un sitio publicado [V según `PAQUETE_PARA_EL_ABOGADO.md`]. Stripe sigue en modo de prueba y no se activa el cobro real mientras no haya titular (D-MARCA-3) [R, `docs/APRENDIZAJES.md`].

**Por qué nos desventaja.** Un cliente profesional no firma un contrato ni paga con una persona sin entidad; y una cuenta de cobro o un dominio a nombre del propietario mezclan su patrimonio con el negocio.

**Solución.** (Proceso) Fijar con el abogado el calendario de constitución y el titular provisional hasta entonces (N89, N99). Mientras tanto, mantener el sitio con el aviso de «datos del titular en trámite» que el abogado apruebe y no abrir el alta pública con cobro real. Decidir con la gestoría la forma societaria; el equipo no la recomienda. Preparar para ese día el cambio de titular de Stripe, del dominio `opskron.com` y de la futura marca.

### 2. Un solo fundador

**Qué ocurre.** Si el fundador enferma, se va o simplemente descansa, no hay segundo nivel de soporte, ni guardia, ni nadie que apruebe lo crítico. `docs/PERFIL_REVISOR_HUMANO.md` y `docs/GUIA_PROGRAMADOR_REVISOR.md` describen el perfil técnico que debería revisar lo crítico, pero no consta que esa persona esté contratada [R; NV si existe].

**Por qué nos desventaja.** Los clientes que registran la jornada o rondas de vigilancia necesitan que el servicio responda. Un cliente medio pregunta quién atiende un incidente de noche y quién conserva las claves maestras. La clave maestra de las placas, además, vive en el servidor y la custodia OpskrOn (D-007 y D-078): si desaparece el único que sabe operarla, las placas de todos los clientes quedan inertes.

**Solución.**
* (Proceso, sin gasto) Documentar el procedimiento de recuperación de las claves maestras y de las claves de servicio en un documento sellado, guardado fuera del repositorio con un segundo custodio de confianza (un abogado o notario, a decidir). Los secretos no pasan por el chat.
* (Proceso, gasto menor, a aprobar) Contratar a una persona técnica externa de apoyo por horas con acceso de lectura y un runbook (`docs/GUIA_PROGRAMADOR_REVISOR.md` es la base).
* (Contrato) Declarar en los Términos un horario de soporte y que no hay guardia 24 horas salvo compromiso escrito (los Términos actuales ya dicen que no hay nivel de servicio salvo pacto, `sitio/src/lib/legal.ts`, «Disponibilidad») [V].
* (Contrato, cláusula 8) Cláusula de continuidad con entrega de datos, que es lo que un cliente de prepago largo va a preguntar.
* No vender el alquiler ni el prepago de 60 meses hasta que existan el segundo custodio de claves y el plan de continuidad.

### 3. Evidencia inmutable frente a corregir errores del cliente

**Qué ocurre.** Un competidor deja que el administrador edite un fichaje equivocado. En OpskrOn el libro no admite cambios: las correcciones de horas son solo por adición, con motivo, aprobación por una persona distinta, sin autoaprobación, dentro de una ventana y con desplazamiento máximo (`CAPACIDADES_A_REVISAR.md`, fila 10) [V en `20261202000100_flujos_l1.sql`, líneas 1619 a 1695]. Esto es una ventaja de evidencia y una fricción de uso.

**Por qué nos desventaja.** Para una microempresa o un autónomo (D-093) «sin autoaprobación» puede significar que no hay nadie que apruebe la corrección de un error propio. Un cliente sin formación puede sentir que «no puede arreglar un fallo». Y frente a un competidor que edita, el cliente piensa que somos más rígidos.

**Solución.**
* (Producto) Un flujo de **corrección guiada**: el supervisor ve el fichaje, elige el motivo en una lista, indica la hora correcta y se genera una corrección enlazada. El informe muestra por defecto el valor vigente y deja el historial a un clic, de modo que parezca una edición sin serlo (NV: hay que probarlo con usuarios).
* (Producto) Una regla para empresas de una sola persona: la corrección la puede aprobar la misma persona administradora con un motivo obligatorio, un aviso a la persona afectada y una espera de [24] horas; el abogado debe decir si eso es suficiente (T4, N86).
* (Contrato) Decir en el contrato y en el sitio que «se corrige sin borrar»: la corrección no destruye el original y eso es lo que le da valor ante la Inspección. Cláusula 2 y cláusula 3 de `docs/abogado/clausulas/`.
* (Mensaje) Evitar la frase «inalterable» a secas: usar «no se puede modificar con el producto y se puede comprobar que no se ha alterado».

### 4. Producto poco verificado

**Qué ocurre.** El producto está verificado al 38 por ciento. La app nativa «nunca arrancó en un teléfono», el NFC nunca se leyó con un lector real, el asistente se probó una vez en vivo, el recorrido completo de navegador no se puede repetir con un comando (hoy sí, con `scripts/entorno-local.sh`), y el perfil de superadministrador no tiene ninguna prueba de recorrido (`ESTADO_REAL_19-12-2026.md`) [V].

**Por qué nos desventaja.** Un competidor con años de uso real tiene el producto probado; un cliente que paga un prepago de 60 meses a un producto sin pruebas asume un riesgo que no sabe que asume. Además, las cláusulas dependen de lo que funciona: la garantía de integridad (cláusula 2) o la geocerca (cláusula 6) no pueden prometer lo que no se ha probado.

**Solución.**
* (Proceso) Cumplir el orden que ya fijó el informe: campaña de verificación por perfil, repetirla en el servicio alojado, prueba en teléfonos reales y revisión independiente por otro modelo. Es lo que dice `CLAUDE.md`: ningún producto sale en vivo sin estar desarrollado, probado y garantizado.
* (Proceso) Un piloto con una o dos empresas con una realidad garantizada y no para probar, con anexo de piloto firmado (cláusula 4).
* (Mensaje) Mantener los rótulos «Probado con datos ficticios» y «En desarrollo»; no vender prepago ni alquiler hasta superar esa verificación.

### 5. No ser empresa reforzada

**Qué ocurre.** Sin departamento jurídico, sin seguro, sin capital social y sin un equipo de cumplimiento. El abogado será quien guíe y ayude a construir los contratos (`docs/abogado/PAQUETE_PARA_EL_ABOGADO.md`). Los textos legales del sitio y las plantillas RGPD son borradores sin dictamen.

**Por qué nos desventaja.** Un cliente grande o público pide seguro de responsabilidad civil, certificaciones y garantías de continuidad (ver 6). Las cláusulas más favorables al cliente (cláusulas 1, 2, 8 y 9, versión C) no se pueden ofrecer sin un respaldo económico que OpskrOn no tiene.

**Solución.**
* (Proceso) Seguro de responsabilidad civil profesional y de ciberriesgo antes del primer cliente de pago; cobertura mínima a decidir con la gestoría y el abogado (el equipo no conoce hoy la prima: NV). Es lo único que permite pasar de la versión A a la B en las cláusulas de responsabilidad.
* (Contrato) Partir de la versión B de cada cláusula y no ofrecer la C hasta que haya seguro.
* (Proceso) Mantener el estado actual de «el abogado guía»: calendario de las cuatro olas (`PAQUETE_PARA_EL_ABOGADO.md`, sección 2), empezando por la ola 1.

### 6. Ausencia de certificaciones, reseñas y clientes de referencia

**Qué ocurre.** OpskrOn no tiene ISO 27001, ENS ni SOC 2, ni reseñas ni logotipos de clientes. Sesame y Factorial dicen tener ISO 27001 y TimeTac también; Factorial dice tener un informe SOC 2 propio [R; ver `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`]. El plan de sitio prohíbe afirmar certificaciones que no se tienen.

**Por qué nos desventaja.** Los clientes medianos y las administraciones piden cuestionarios de seguridad y certificados antes de comprar. Sin ellos, una cuenta mediana nos descarta antes de la demostración.

**Solución.**
* (Proceso, coste bajo) Hoja de ruta por fases en `docs/negocio/CERTIFICACIONES_Y_NORMAS.md`: primero lo que cuesta poco (página de confianza, cuestionario de seguridad prerrellenado, prueba de intrusión externa, política de divulgación de vulnerabilidades) y después la ISO 27001 y el ENS si hay clientes que lo piden.
* (Proceso) Un piloto con un cliente real que permita citar su nombre y un testimonio (con el consentimiento de la empresa).
* (Mensaje) No afirmar ni sugerir certificación; decir «alineado con los controles de» solo cuando haya una evidencia revisada.

### 7. Alquiler que inmoviliza caja

**Qué ocurre.** Con una tableta de 300 euros a 26 euros al mes y 24 meses, OpskrOn recupera la inversión al mes 12; 100 tabletas son 30.000 euros fuera de caja. El propio modelo propone limitar el capital en equipos alquilados a doce meses de facturación recurrente de software y financiar el resto con un renting bancario [V en `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.3; NV: la cifra].

**Por qué nos desventaja.** Con un solo fundador y sin capital, la caja que se queda en un cajón de tabletas no se puede usar para el desarrollo. Y un cliente que deja de pagar o pierde el equipo agrava el problema (cláusula 9).

**Solución.**
* (Precio) Empezar por la **venta**: placas y tarjetas se venden y las tabletas las trae el cliente (camino gratuito). Ofrecer alquiler solo con depósito de [dos] cuotas por equipo y con un tope de unidades en alquiler simultáneo (por ejemplo, 20).
* (Contrato) Usar la versión B de la cláusula 9 y el seguro opcional.
* (Proceso) Explorar renting con una entidad financiera, sabiendo que traslada propiedad y riesgos (`K_modelos_de_propiedad.md`, columna «Leasing o renting con un tercero») y que exige acta y borrado previo a cualquier reventa.
* (Proceso) No alquilar hasta que haya un pedido real que contraste los costes (NV en el modelo).

### 8. Dependencia de pocos proveedores de hardware

**Qué ocurre.** Un único proveedor de pegatinas y discos NTAG 424 DNA (ShopNFC), un único chip, y tabletas, terminales y PDA de terceros (Ulefone, Oukitel). Ningún modelo se probó con una placa real (D-024) [R en el repositorio]. Un proveedor que descontinúa un modelo o sube precios deja a OpskrOn sin stock y sin plazos.

**Por qué nos desventaja.** Los competidores que no venden hardware (Factorial, Sesame: el cliente compra las tarjetas aparte, `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 2) no tienen este riesgo. Los que sí lo tienen (Samsara, Kisi) lo cubren con una política de hardware propia y una garantía (cláusula 10).

**Solución.**
* (Producto) Mantener el camino gratuito: móvil personal y QR de respaldo (`CLAUDE.md`, sección 7), de modo que el hardware no sea un requisito.
* (Proceso) Homologar un segundo proveedor de placas y dos modelos de tableta, tras probarlos con un lector y una placa real. Registrar los modelos probados en el catálogo.
* (Contrato) Cláusula 10: precio sujeto a verificación y disponibilidad, validez del presupuesto, garantía de compatibilidad solo tras la prueba.
* (Proceso) Stock mínimo de placas para clientes en curso, con el coste de reposición como gasto a aprobar.

### 9. Cualquiera puede contratar: autónomos y consumidores

**Qué ocurre.** D-093 permite que contraten autónomos y equipos pequeños. El artículo 3 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios define consumidor por el propósito ajeno a la actividad comercial o profesional [V según `PAQUETE_PARA_EL_ABOGADO.md`]. Quien contrate fuera de su actividad podría ser consumidor, con desistimiento de 14 días, información precontractual y control de cláusulas abusivas (N91). Toggl lo trata expresamente con un desistimiento de 14 días para consumidores que lo acrediten (20, V).

**Por qué nos desventaja.** Las cláusulas de permanencia, de prepago sin reembolso y de limitación de responsabilidad que valen entre profesionales pueden ser ineficaces con un consumidor.

**Solución.**
* (Contrato) Una declaración en el alta de que se contrata para una actividad profesional o empresarial, con el abogado para decidir si basta (N91).
* (Contrato) Si el abogado lo exige, un camino de contratación para consumidores sin permanencia ni prepago, o su exclusión.
* (Producto) Anotar en el alta el tipo de contratante, que alimenta la oferta de las cláusulas 8, 9 y 10.

### 10. Prepago de 60 meses sin respaldo financiero

**Qué ocurre.** Un cliente que paga cinco años por adelantado a una sociedad recién creada con un fundador asume un riesgo de concurso y de cese. Los competidores leídos no ofrecen una cláusula de continuidad por insolvencia y el único con plazos de 60 meses (Kenjo) da descuentos del 10 al 20 por ciento, no del 30 [V, `docs/abogado/clausulas/08_prepago_de_60_meses.md`].

**Solución.** (Contrato y precio) Ofrecer primero la trienal (25 por ciento, ya publicada) y dejar el prepago de 60 meses hasta que existan sociedad, seguro y un mecanismo que respalde la devolución (seguro de caución, cuenta segregada o depósito). Presentar el prepago como «pago único por cinco años de uso, con plan y cupo fijados» y no como «sin pagos recurrentes». Fijar el descuento tras consultar a la gestoría: el 30 por ciento es una propuesta (NV).

### 11. Soporte con acceso autorizado

**Qué ocurre.** El soporte solo ve datos con una sesión que abre el administrador de la empresa con motivo, duración de 1 a 8 horas y hasta 20 al día; el superadministrador no puede abrirla (D-100) [V]. Otros proveedores acceden con una autorización general (Deputy, 2.1) o con una petición previa del cliente (Sesame, 7) [V].

**Por qué nos desventaja.** Resolver una incidencia que depende de datos exige que el administrador esté disponible; de noche o en fin de semana el diagnóstico se detiene. El cliente lo percibe como lentitud.

**Solución.**
* (Producto) Un **paquete de diagnóstico sin datos personales** (versiones, errores, estado de dispositivos y de sincronización) que el administrador exporta con un clic y envía, para resolver la mayoría de incidencias sin abrir sesión.
* (Producto) Permitir a la empresa designar una segunda persona administradora y ventanas de soporte programadas por adelantado.
* (Contrato) Cláusula 5: los plazos de atención no corren mientras la empresa no abre sesión.
* No añadir un acceso de emergencia de OpskrOn sin dictamen: contradice D-100.

### 12. Geocerca «exigir» sin alternativa mínima

**Qué ocurre.** Con el modo «exigir», el servidor rechaza el fichaje fuera de zona o sin ubicación confirmada, anota un evento de rechazo en el libro y no ofrece, hasta donde se ha leído, una vía de fichaje con motivo [V en `fich.rechazar` y en la migración `20270120000100_fichaje_nfc.sql`]. Algunos competidores ofrecen el bloqueo como opción de configuración (Sesame, R). La queja más repetida sobre este tipo de productos es que la geolocalización falla [R en el repositorio].

**Por qué nos desventaja.** Si el GPS falla, la persona no puede registrar su jornada y la empresa puede incumplir el registro diario. Es un riesgo laboral y de protección de datos (N73, N86).

**Solución.** (Producto y contrato) Mantener «avisar» como valor por defecto; construir el fichaje con motivo tras un rechazo, con revisión humana y visible para la persona; no ofrecer «exigir» como opción estándar hasta tener dictamen. Ver cláusula 6.

### 13. Trabajo sin red: hora y orden de los eventos

**Qué ocurre.** Los eventos creados sin red se cifran en el dispositivo y se envían al recuperar la conexión; el servidor los ordena por recepción y marca la cadena de dispositivo, que el verificador recalcula (D-030). Falta probarlo con dispositivos reales (`CLAUDE.md`, sección 12) [V].

**Por qué nos desventaja.** Un cliente puede discutir la hora de un fichaje hecho sin red: la hora del servidor es la de recepción, no la del fichaje. Un dispositivo con el reloj manipulado puede declarar una hora distinta. Es el punto donde el producto puede decepcionar más a un cliente que trabaja en sótanos y obras.

**Solución.**
* (Producto) Guardar y mostrar a la vez la hora declarada por el dispositivo y la hora de recepción, con un aviso cuando la diferencia supere un umbral; calcular el grado de garantía en función de esa diferencia.
* (Producto) Completar el sellado de tiempo RFC 3161, que el propietario ya aprobó como subetapa 1.2b (D-031) [V].
* (Proceso) Probar con teléfonos reales sin cobertura durante horas y con el reloj cambiado.
* (Contrato) Decir en la cláusula 2 que la garantía de integridad no cubre la hora de dispositivos sin conexión hasta que lleguen al servidor.

### 14. Cobro por trabajador activo con tope y mínimo

**Qué ocurre.** El precio es por trabajador activo y mes, con una facturación mínima mensual por plan (15 euros en Esencial, 29 en Profesional y Completo) y topes de uso justo por plan (D-094) [V en `sitio/src/datos/precios.json` y en D-094; NV: la base de datos solo aplica el tope de 5 preguntas del plan Gratis]. Se interpreta aquí «tope» como estos límites de uso y el mínimo, y no como un techo de factura; si la intención es otra, hay que aclararlo.

**Por qué nos desventaja.** El ingreso depende de cuántas personas el cliente da de alta como activas: un cliente puede dar de baja y de alta para cobrar menos, y un cliente estacional paga menos en temporada baja. Un tope de uso que corta una función en el momento crítico daña la relación. Los competidores leídos tienen reglas de proporcionalidad: Kenjo prorratea por día y cobra una cuota mínima acordada (10.3, V); Sesame no reembolsa por bajar usuarios durante el periodo (4, V).

**Solución.**
* (Precio) Definir trabajador activo por una ventana de facturación (por ejemplo, haber registrado al menos un evento en el mes) o por el máximo del mes, y prorratear por día solo los aumentos, como hace Kenjo.
* (Precio) Mantener la facturación mínima; no sustituirla por un tope de factura.
* (Producto) Avisos al 70, 90 y 100 por ciento y nunca corte del fichaje (D-094 ya lo dice); aplicar los topes en la base de datos antes de cobrar.
* (Contrato) Decir en los Términos cómo se cuenta un trabajador activo y que las bajas no dan crédito durante el periodo en curso.

### 15. Modo gratuito sin límite de conservación

**Qué ocurre.** Los datos de una empresa «durmiente» no se borran nunca (D-088 y D-089) [R]. Cuesta almacenamiento sin ingreso y choca con el principio de limitación del plazo (N83).

**Solución.** (Contrato y producto) Fijar un plazo máximo de conservación en el modo gratuito (por ejemplo, [tres] años desde el último acceso, a decidir con el abogado) con avisos previos y exportación; mientras tanto, aplicar los topes de almacenamiento del plan Gratis (100 MB de documentos). Ver cláusula 7.

### 16. Dependencia de proveedores de infraestructura

**Qué ocurre.** El servicio depende de Supabase (base de datos y autenticación, región de la UE [R]), Vercel (sitio y app web), Stripe (cobro), un proveedor de correo y un modelo de lenguaje de un tercero [V según `PAQUETE_PARA_EL_ABOGADO.md`]. Una caída o un cambio de condiciones de uno de ellos afecta a todos los clientes.

**Solución.** (Proceso) Un plan de salida por proveedor (exportación de la base y del almacenamiento a un formato abierto, probada una vez), una página de estado, copias de seguridad con restauración probada (hoy sin comprobar, `ESTADO_REAL_19-12-2026.md`) y, en el contrato, la lista de subencargados con aviso de cambios (cláusula 1). La capa del asistente de IA se mantiene como módulo opcional con la variante de clave propia de la empresa.

### 17. Competidores ya ofrecen piezas de lo que presentamos como diferencial

**Qué ocurre.** El estudio de mercado del repositorio señala que FacilityApps junta NFC, QR, GPS, terminal, trabajo sin red y listas; TimeTac, NFC, trabajo sin red, ISO 27001 y DATEV; y Kronjop, hash encadenado y sello RFC 3161 [R, `docs/estudios_sector/panorama_competitivo_mundial.md` y `docs/paquetes_lineas/L1_presencia_jornada/01_descubrimiento.md`]. Ninguno de los leídos afirma encadenamiento SHA-256, firma por dispositivo y acta firmada a la vez (`docs/descubrimiento/O_region_europa.md`), pero cada pieza suelta ya existe.

**Solución.** (Mensaje y producto) No presentar la inmutabilidad como único diferencial. El diferencial defendible es la **combinación**: evidencia verificable, trabajo sin red, configuración en tres niveles y módulos por plan, con la verificación pública. Probar cada afirmación antes de publicarla (regla de V, R y NV) y vigilar las afirmaciones de los competidores con fecha.

### 18. Nombre y marca con la raíz KRON

**Qué ocurre.** La lectura técnica de TMview del 19-12-2026 no encuentra OPSKRON pero sí KRON en las clases 9 y 42 de control horario (KRONJOP, OEPM M4326352; KRONOS en la UE) [R, `docs/marca/COMPROBACION_OPSKRON_19-12-2026.md`]. No hay solicitud presentada. La alternativa preseleccionada es JORNORA (N98).

**Solución.** (Proceso) Encargar al abogado el dictamen de anterioridades antes de grabar dominios en placas o de imprimir material; la solicitud tiene sentido cuando exista titular. No grabar el dominio en un lote de placas hasta cerrar N99.

### 19. Margen bajo en la reventa de equipos

**Qué ocurre.** Con las fórmulas propuestas, el margen bruto sobre el precio de venta de tabletas, terminales y PDA es del 23 por ciento, y del 61 al 63 por ciento en placas y tarjetas [V en `MODELO_HARDWARE_Y_LICENCIAS.md`, sección 4.1; NV costes]. Una garantía propia, una devolución o el soporte pueden comerse ese margen.

**Solución.** (Precio) No ofrecer garantía propia por encima de la del fabricante; cobrar una tarifa de gestión de incidencias; priorizar la venta de placas y tarjetas y el camino gratuito para los equipos. Revisar con un pedido real.

### 20. Comparativa pública de precios y nivel de grupo con empresas pequeñas

**Qué ocurre.** El sitio publica una comparativa de precios con nombres de competidores, su fuente y fecha (N96). El nivel de grupo muestra agregados por empresa con umbral de tres personas, pero reconoce un riesgo residual de inferencia por diferencias en empresas pequeñas (N67).

**Solución.** (Contrato y producto) Dejar la comparativa bajo revisión del abogado con la fecha de consulta bien visible y retirarla si no se actualiza; en el grupo, subir el umbral o aplicar ruido o redondeo si el abogado lo considera necesario, y no activarlo para empresas con menos de [diez] personas.

## 3. Ventajas reales, y cuáles son defendibles

El equipo las enumera para equilibrar el análisis, no para afirmarlas en público sin prueba.

| Ventaja | Por qué es real | Cuándo es defendible |
|---|---|---|
| Libro de eventos de solo inserción con hash encadenado y verificador | Está construido y probado en entorno local con 6.548 comprobaciones de base de datos y mutantes (`APRENDIZAJES.md`) [V] | Cuando se pruebe en un servicio alojado y con teléfonos reales; hoy no |
| Acceso de soporte solo con sesión de la empresa | Más estricto que el de los proveedores leídos (cláusula 5) | Ya, con el matiz de que depende de la disponibilidad del administrador |
| Producto configurable por política y con vocabulario neutro | `CLAUDE.md`, sección 11 | Cuando haya una segunda vertical además de la limpieza |
| Camino gratuito de hardware (móvil, tableta propia, QR) | Reduce el coste de entrada frente a quien vende terminales | Ya |
| IA que no evalúa a las personas | Política decidida el 24-11-2026 | Ya como compromiso; a verificar en cada función |
| Reparto de papeles escrito (encargado y responsable) | Plantilla 03 y Términos | Cuando el abogado lo revise |

## 4. Qué haría primero, por orden

1. Constituir la sociedad y fijar el titular provisional (punto 1).
2. Cerrar la ola 1 con el abogado: encargo, responsabilidad, borrado y datos agregados (cláusulas 1 a 4).
3. Contratar seguro y fijar el plan de continuidad antes del primer cliente de pago (puntos 2 y 5).
4. Completar la verificación en teléfono y NFC reales y el piloto con una empresa (punto 4).
5. Construir la corrección guiada y la regla de una sola persona (punto 3).
6. Aprobar el esquema de certificaciones de coste bajo (punto 6).
7. Solo entonces abrir alquiler y prepago de 60 meses (puntos 7 y 10).

Este orden es una propuesta del equipo. El propietario decide el calendario y el gasto.

## 5. Lo que no se pudo comprobar

Todo lo que dice cada punto sobre el comportamiento de los competidores viene de las condiciones públicas leídas y de documentos del repositorio, no de pruebas con sus productos. No se ha medido ningún coste real de soporte ni de infraestructura, ni ningún precio de seguro. La interpretación del «tope» en el punto 14 es del equipo y debe confirmarla el propietario. Las referencias a normas son pistas para el abogado.
