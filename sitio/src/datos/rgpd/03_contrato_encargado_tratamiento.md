# Contrato de encargado del tratamiento entre la empresa cliente y el proveedor de la herramienta

> Este modelo es orientativo y no constituye asesoramiento legal; conviene que lo revise una persona profesional antes de usarlo.

| | |
|---|---|
| Finalidad | Dar forma escrita a la relación entre quien decide sobre los datos (la empresa cliente) y quien los trata por su cuenta (el proveedor), como exige el artículo 28 del RGPD. |
| Quién lo rellena | La empresa cliente y el proveedor del servicio, cada uno con su asesoría. El cliente rellena sus datos y el proveedor los suyos y el anexo de subencargados. |
| Cuándo se usa | Antes de cargar datos reales de personas en la herramienta. Revísalo cuando cambie el servicio, el proveedor de alojamiento o el listado de subencargados. |
| Versión | 0.1, 19 de diciembre de 2026 |
| Marcas de fuente | V: leído en la fuente oficial el 19-12-2026. R: fuente secundaria o dato que afirma otro documento. NV: sin verificar. |

## Cómo usar este modelo

El tratamiento por un encargado se rige por un contrato u otro acto jurídico escrito, incluido el formato electrónico, que fije el objeto, la duración, la naturaleza y la finalidad del tratamiento, el tipo de datos, las categorías de personas y las obligaciones y derechos del responsable [V, art. 28.3 y 28.9 RGPD]. Este modelo recoge las ocho obligaciones mínimas del artículo 28.3, letras a) a h), y las reparte en cláusulas numeradas.

Dos reglas del RGPD y de la LOPDGDD explican la forma del modelo. Primera: quien decide los fines y los medios del tratamiento pasa a ser responsable de ese tratamiento y deja de ser encargado [V, art. 28.10 RGPD], y lo mismo ocurre con quien figura como encargado y usa los datos para sus propias finalidades [V, art. 33.2 LOPDGDD]. Por eso la cláusula 14 separa los datos que el proveedor trata solo por cuenta del cliente de los pocos que trata por su cuenta. Segunda: al terminar el servicio, el responsable decide si los datos se destruyen, se devuelven o pasan a otro encargado, y no procede destruirlos si una ley obliga a conservarlos, caso en que se devuelven al responsable, que los conserva mientras dure esa obligación [V, art. 33.3 LOPDGDD]. El registro de jornada se conserva cuatro años [V, art. 34.9 ET], de modo que el anexo IV regula la devolución con cuidado.

Los campos que debes completar van entre corchetes, por ejemplo [empresa_nombre]. Sustituye cada campo por tu dato. La tabla siguiente explica qué poner en cada uno y da un ejemplo con datos de ejemplo. Después del modelo encontrarás el mismo texto ya rellenado con esos ejemplos.

## Campos

| Campo | Qué poner | Ejemplo |
|---|---|---|
| [ciudad_firma] Ciudad de la firma | Lugar donde se firma el contrato. | Ciudad de Ejemplo |
| [fecha_contrato] Fecha del contrato | Día de la firma. | 2027-01-10 |
| [empresa_nombre] Responsable: razón social | Nombre completo de la empresa cliente. | Limpiezas Aurora S.L. |
| [empresa_cif] Responsable: NIF o CIF | Identificador fiscal. | B00000000 |
| [empresa_domicilio] Responsable: domicilio | Domicilio social. | Calle de Ejemplo 12, 00000 Ciudad de Ejemplo |
| [empresa_representante] Responsable: representante | Persona que firma y su cargo. | Ana Ejemplo Pérez, administradora |
| [empresa_contacto] Responsable: contacto de privacidad | Correo para comunicaciones sobre protección de datos y brechas. | privacidad@limpiezasaurora.example |
| [proveedor_nombre] Encargado: razón social | Nombre completo del proveedor del servicio, tal como figure en el contrato de servicio. | Proveedor de Ejemplo S.L. |
| [proveedor_cif] Encargado: NIF o CIF | Identificador fiscal del proveedor. | B11111111 |
| [proveedor_domicilio] Encargado: domicilio | Domicilio social del proveedor. | Avenida de Muestra 5, 00000 Ciudad de Muestra |
| [proveedor_representante] Encargado: representante | Persona que firma por el proveedor y su cargo. | Luis Muestra Gómez, administrador |
| [proveedor_contacto] Encargado: contacto de privacidad | Correo para comunicaciones sobre protección de datos y brechas. | privacidad@proveedor.example |
| [contrato_principal] Contrato de servicio principal | Documento que regula el servicio: términos de servicio o contrato de suscripción, con su fecha. | los Términos de Servicio aceptados por la empresa el 2027-01-10 |
| [servicio_descripcion] Servicio contratado | Módulos y plan del servicio que implican tratamiento de datos. | registro de jornada y fichaje, partes de trabajo y planificación de turnos del plan Profesional |
| [duracion] Duración | Mientras dure el servicio, salvo que se pacte otro plazo. | la vigencia del contrato de servicio principal y el periodo de devolución del anexo IV |
| [categorias_interesados] Categorías de personas | Quién es titular de los datos que trata el proveedor. | Personas trabajadoras de la empresa, incluidas las suplencias temporales; personas de contacto de clientas finales |
| [categorias_datos] Categorías de datos | Datos que se cargan o se generan en el servicio. | Identificador seudónimo, nombre y contacto, centro, turnos, fichajes, pausas, ausencias, partes de trabajo, firma y fotos opcionales, resultado de la comprobación de lugar, cuentas de acceso y registros de auditoría |
| [plazo_aviso_horas] Plazo de aviso de brechas (horas) | Horas máximas para que el encargado avise al responsable de una brecha. La AEPD recomienda fijarlo en el contrato y que no supere las 72 horas del responsable. | 24 |
| [plazo_devolucion_dias] Plazo de devolución (días) | Días que tiene el proveedor para entregar la copia completa tras la petición del responsable. | 30 |
| [plazo_borrado_dias] Plazo de borrado (días) | Días, tras confirmar el responsable la recepción, para suprimir los datos de los sistemas activos. | 30 |
| [plazo_copias_dias] Plazo de purga de copias (días) | Días máximos en que desaparecen los datos de las copias de seguridad. | 90 |
| [region_datos] Región de tratamiento | Lugar donde se alojan los datos. El proveedor la confirma por escrito. | Unión Europea |
| [sub1] Subencargado 1 | Nombre, función, país y garantía de transferencia, en una sola línea. | Proveedor de base de datos, autenticación y almacenamiento de archivos: aloja todos los datos de la cuenta; región de la Unión Europea; sin transferencia fuera del EEE (ejemplo, el proveedor debe confirmarlo) |
| [sub2] Subencargado 2 | Igual que el anterior. | Proveedor de alojamiento de la aplicación web: sirve la aplicación al navegador; sin almacenamiento de datos de fichaje; país y garantía por confirmar (ejemplo) |
| [sub3] Subencargado 3 | Igual que el anterior. | Proveedor de envío de correo transaccional: invitaciones y avisos; país y garantía por confirmar (ejemplo) |
| [ley_fuero] Ley y fuero | Ley aplicable y juzgados competentes, según el contrato principal. | Ley española; juzgados de Ciudad de Ejemplo |

## Modelo

En [ciudad_firma], a [fecha_contrato].

**Partes**

De una parte, **[empresa_nombre]**, NIF [empresa_cif], con domicilio en [empresa_domicilio], representada por [empresa_representante] (en adelante, el «Responsable»).

De otra parte, **[proveedor_nombre]**, NIF [proveedor_cif], con domicilio en [proveedor_domicilio], representada por [proveedor_representante] (en adelante, el «Encargado»).

**Antecedentes.** El Responsable ha contratado con el Encargado [servicio_descripcion], conforme a [contrato_principal]. Para prestar ese servicio, el Encargado tratará datos personales por cuenta del Responsable. Las partes acuerdan este contrato de encargo del artículo 28 del Reglamento (UE) 2016/679.

**1. Objeto, duración y naturaleza.** El Encargado tratará los datos personales necesarios para prestar el servicio descrito en el anexo I. La duración es [duracion]. El tratamiento consiste en almacenar, consultar, organizar, conservar, exportar y suprimir datos, y se describe con detalle en el anexo I [art. 28.3 RGPD].

**2. Instrucciones.** El Encargado tratará los datos únicamente siguiendo las instrucciones documentadas del Responsable, incluso respecto de las transferencias a terceros países, salvo que una norma de la Unión o de un Estado miembro le obligue a otra cosa. En ese caso informará al Responsable antes del tratamiento, salvo que la norma lo prohíba por razones importantes de interés público. Las instrucciones son este contrato, la configuración que el Responsable fije en la herramienta y las peticiones escritas posteriores [art. 28.3.a RGPD].

**3. Confidencialidad.** El Encargado garantiza que las personas autorizadas a tratar los datos se han comprometido a respetar la confidencialidad o están sujetas a una obligación legal de confidencialidad [art. 28.3.b RGPD].

**4. Seguridad.** El Encargado aplicará las medidas técnicas y organizativas del anexo II y las revisará con regularidad, conforme al artículo 32 del RGPD [art. 28.3.c RGPD].

**5. Subencargados.** El Responsable concede una autorización general para recurrir a los subencargados del anexo III. El Encargado informará por escrito al Responsable de cualquier incorporación o sustitución con una antelación razonable que deje al Responsable la oportunidad de oponerse. El Encargado impondrá a cada subencargado, por contrato, las mismas obligaciones de protección de datos que este contrato y seguirá siendo plenamente responsable ante el Responsable del cumplimiento del subencargado [art. 28.2, 28.3.d y 28.4 RGPD].

**6. Derechos de las personas.** El Encargado asistirá al Responsable, con medidas técnicas y organizativas apropiadas, para que pueda atender las solicitudes de acceso, rectificación, supresión, limitación, oposición, portabilidad y decisiones automatizadas. Si una persona se dirige al Encargado, este lo trasladará al Responsable sin dilación y sin responder por su cuenta, salvo que el Responsable le encargue tramitarla [art. 28.3.e RGPD y art. 12.3 LOPDGDD].

**7. Asistencia en seguridad, brechas y evaluaciones de impacto.** El Encargado ayudará al Responsable a cumplir los artículos 32 a 36 del RGPD, incluida la aportación de la información necesaria para las evaluaciones de impacto y las consultas previas [art. 28.3.f RGPD].

**8. Brechas de seguridad.** El Encargado notificará al Responsable sin dilación indebida, y en todo caso en un máximo de [plazo_aviso_horas] horas desde que tenga conocimiento, cualquier violación de la seguridad de los datos personales, a la dirección [empresa_contacto], con la información del anexo V. El contacto del Encargado para brechas es [proveedor_contacto]. El Encargado no evalúa si procede notificar a la autoridad ni a las personas, porque eso corresponde al Responsable [art. 33.2 RGPD].

**9. Transferencias internacionales.** El Encargado tratará los datos en [region_datos]. Solo transferirá datos fuera del Espacio Económico Europeo con instrucción documentada del Responsable y con las garantías del capítulo V del RGPD [art. 28.3.a, 44 y 46 RGPD].

**10. Fin del servicio.** Al terminar la prestación, el Responsable decidirá por escrito si los datos se devuelven, se entregan a un nuevo encargado o se destruyen, conforme al anexo IV. No se destruirán los datos que una ley obligue a conservar: se devolverán al Responsable, que garantizará su conservación mientras persista la obligación. El Encargado suprimirá las copias existentes, salvo obligación de conservarlas. Podrá conservar bloqueados los datos solo mientras puedan derivarse responsabilidades de la relación entre las partes [art. 28.3.g RGPD y art. 33.3 y 33.4 LOPDGDD].

**11. Información y auditorías.** El Encargado pondrá a disposición del Responsable toda la información necesaria para demostrar el cumplimiento de este contrato y permitirá auditorías, incluidas inspecciones, hechas por el Responsable o por un auditor que este autorice, con aviso previo razonable y sin comprometer la confidencialidad de otros clientes del Encargado [art. 28.3.h RGPD].

**12. Instrucciones contrarias a la norma.** El Encargado informará inmediatamente al Responsable si, en su opinión, una instrucción infringe el RGPD u otra norma de protección de datos [art. 28.3, párrafo final, RGPD].

**13. Registro de actividades.** El Encargado llevará el registro de las categorías de tratamientos que realiza por cuenta del Responsable y lo pondrá a disposición de la autoridad que lo solicite [art. 30.2 y 30.4 RGPD].

**14. Datos que el Encargado trata por cuenta propia.** Las partes reconocen que el Encargado trata como responsable independiente solo estos datos, para estos fines: los datos de contacto y facturación de la persona o la empresa que contrata, para gestionar el contrato, cobrar y cumplir sus obligaciones fiscales; los registros de seguridad de la plataforma, para proteger el servicio; y las métricas técnicas agregadas y sin datos de personas identificables, para mejorar el servicio. El Encargado no usa para sus propios fines los datos de las personas trabajadoras del Responsable [art. 28.10 RGPD y art. 33.2 LOPDGDD]. Esta cláusula se redacta con asesoramiento jurídico antes de firmar y no se amplía sin acuerdo escrito.

**15. Responsabilidad, ley y fuero.** La responsabilidad entre las partes se rige por el contrato principal y por la ley. Ley y fuero: [ley_fuero].

Firmas del Responsable y del Encargado.

---

### Anexo I. Descripción del tratamiento

| Concepto | Contenido |
|---|---|
| Objeto | Prestar el servicio [servicio_descripcion] |
| Duración | [duracion] |
| Naturaleza | Almacenamiento, consulta, organización, conservación, exportación y supresión de datos en la plataforma |
| Finalidad | La que fije el Responsable en su registro de actividades: registro de jornada, partes de trabajo y planificación |
| Categorías de personas | [categorias_interesados] |
| Categorías de datos | [categorias_datos] |
| Categorías especiales de datos | No se tratan de forma intencionada. Las ausencias pueden implicar datos de salud si el Responsable carga justificantes: el Responsable decide si lo hace y cómo informa |

### Anexo II. Medidas técnicas y organizativas

Descripción general en el sentido del artículo 32 del RGPD. El Encargado confirma o corrige cada fila antes de firmar.

| Medida | Descripción | Marca |
|---|---|---|
| Aislamiento entre clientes | Cada registro lleva el identificador del cliente y se protege con seguridad a nivel de fila en cada tabla. Una prueba automática de aislamiento comprueba que dos clientes no se ven entre sí. | [V, migraciones y CLAUDE.md, apartado 4] |
| Seudonimización y cifrado | El libro de eventos usa un identificador seudónimo. El nombre y el contacto se guardan cifrados con una clave propia de cada persona. Los archivos viven en almacenamiento privado. | [V, migraciones 20261125, 20261222 y 20261221] |
| Integridad de la evidencia | El libro de eventos es de solo inserción. Cada evento incluye la huella SHA-256 del anterior y la calcula el servidor. Las fotos y firmas se guardan con huella verificada por el servidor. | [V, migraciones 20261127 y 20261221000200] |
| Dispositivos | Cada terminal se registra con una clave propia no exportable y el servidor rechaza los dispositivos no registrados o revocados. Una revocación corta la sesión de inmediato y puede ordenar el borrado de los datos de la aplicación en el dispositivo. | [V, migraciones 20261201 y 20261228] |
| Acceso de administración | Las operaciones sensibles exigen un segundo factor reciente. Los cambios de administración quedan anotados en un registro de solo inserción. | [V, migraciones 20261125 y 20261228] |
| Minimización de posición | La posición se toma solo al fichar, se usa para comprobar la zona y se descarta. Los avisos de cambio de dispositivo no guardan posición ni dirección IP. | [V, migraciones 20261221000200 y 20261228] |
| Retención y purga | La retención de fotos y de otros datos es configurable y una tarea diaria programada borra las fotos vencidas. | [V, migraciones 20261221000200 y 20270105] |
| Cifrado en tránsito, copias y restauración | Descripción del proveedor de alojamiento: cifrado de las comunicaciones, frecuencia y lugar de las copias, prueba de restauración. | [NV, el proveedor lo documenta antes de firmar] |
| Medidas organizativas | Confidencialidad del personal, formación, control de accesos del personal del proveedor, gestión de incidentes, revisión periódica de las medidas. | [NV, el proveedor lo documenta antes de firmar] |

### Anexo III. Subencargados autorizados

Lista orientativa. El Encargado debe confirmar cada nombre, función, país y garantía antes de firmar.

| Nº | Subencargado, función, país y garantía |
|---|---|
| 1 | [sub1] |
| 2 | [sub2] |
| 3 | [sub3] |

### Anexo IV. Plazos de conservación, devolución y borrado

| Concepto | Plazo o regla |
|---|---|
| Durante el servicio | El Responsable decide los plazos de cada categoría de dato en su política de conservación y los configura en la herramienta. El Encargado los aplica. |
| Registro de jornada | El Responsable debe conservarlo cuatro años a disposición de las personas trabajadoras, sus representantes y la Inspección [V, art. 34.9 ET]. Si el servicio termina antes, el Encargado devuelve el registro al Responsable, que garantiza su conservación [V, art. 33.3 LOPDGDD]. |
| Petición de devolución | El Encargado entrega la copia completa en un plazo máximo de [plazo_devolucion_dias] días desde la petición, en un formato estructurado y de lectura mecánica y con la huella que permita verificar que no se ha alterado. |
| Borrado de sistemas activos | Dentro de [plazo_borrado_dias] días desde que el Responsable confirme por escrito la recepción. |
| Copias de seguridad | Los datos desaparecen de las copias en un máximo de [plazo_copias_dias] días tras el borrado. |
| Datos bloqueados | El Encargado solo puede conservar bloqueados los datos estrictamente necesarios para atender posibles responsabilidades derivadas de este contrato [V, art. 33.4 LOPDGDD]. |
| Constancia | El Encargado entrega una constancia escrita de la supresión. |

### Anexo V. Contenido del aviso de brecha del Encargado al Responsable

El aviso contiene, como mínimo y en la medida en que se conozca, la información que el Responsable necesitará para notificar a la autoridad: naturaleza de la violación, categorías y número aproximado de personas y de registros afectados, contacto del Encargado, posibles consecuencias y medidas adoptadas o propuestas [V, art. 33.3 RGPD]. Si no se conoce toda al principio, se completa por fases sin dilación [V, art. 33.4 RGPD]. El Encargado conserva el registro de hechos, efectos y medidas para ayudar al Responsable a documentar la brecha [V, art. 33.5 RGPD].

## Ejemplo rellenado

Datos de ejemplo para entender el modelo. No son una recomendación ni una conclusión para tu caso.

En Ciudad de Ejemplo, a 2027-01-10.

**Partes**

De una parte, **Limpiezas Aurora S.L.**, NIF B00000000, con domicilio en Calle de Ejemplo 12, 00000 Ciudad de Ejemplo, representada por Ana Ejemplo Pérez, administradora (en adelante, el «Responsable»).

De otra parte, **Proveedor de Ejemplo S.L.**, NIF B11111111, con domicilio en Avenida de Muestra 5, 00000 Ciudad de Muestra, representada por Luis Muestra Gómez, administrador (en adelante, el «Encargado»).

**Antecedentes.** El Responsable ha contratado con el Encargado registro de jornada y fichaje, partes de trabajo y planificación de turnos del plan Profesional, conforme a los Términos de Servicio aceptados por la empresa el 2027-01-10. Para prestar ese servicio, el Encargado tratará datos personales por cuenta del Responsable. Las partes acuerdan este contrato de encargo del artículo 28 del Reglamento (UE) 2016/679.

**1. Objeto, duración y naturaleza.** El Encargado tratará los datos personales necesarios para prestar el servicio descrito en el anexo I. La duración es la vigencia del contrato de servicio principal y el periodo de devolución del anexo IV. El tratamiento consiste en almacenar, consultar, organizar, conservar, exportar y suprimir datos, y se describe con detalle en el anexo I [art. 28.3 RGPD].

**2. Instrucciones.** El Encargado tratará los datos únicamente siguiendo las instrucciones documentadas del Responsable, incluso respecto de las transferencias a terceros países, salvo que una norma de la Unión o de un Estado miembro le obligue a otra cosa. En ese caso informará al Responsable antes del tratamiento, salvo que la norma lo prohíba por razones importantes de interés público. Las instrucciones son este contrato, la configuración que el Responsable fije en la herramienta y las peticiones escritas posteriores [art. 28.3.a RGPD].

**3. Confidencialidad.** El Encargado garantiza que las personas autorizadas a tratar los datos se han comprometido a respetar la confidencialidad o están sujetas a una obligación legal de confidencialidad [art. 28.3.b RGPD].

**4. Seguridad.** El Encargado aplicará las medidas técnicas y organizativas del anexo II y las revisará con regularidad, conforme al artículo 32 del RGPD [art. 28.3.c RGPD].

**5. Subencargados.** El Responsable concede una autorización general para recurrir a los subencargados del anexo III. El Encargado informará por escrito al Responsable de cualquier incorporación o sustitución con una antelación razonable que deje al Responsable la oportunidad de oponerse. El Encargado impondrá a cada subencargado, por contrato, las mismas obligaciones de protección de datos que este contrato y seguirá siendo plenamente responsable ante el Responsable del cumplimiento del subencargado [art. 28.2, 28.3.d y 28.4 RGPD].

**6. Derechos de las personas.** El Encargado asistirá al Responsable, con medidas técnicas y organizativas apropiadas, para que pueda atender las solicitudes de acceso, rectificación, supresión, limitación, oposición, portabilidad y decisiones automatizadas. Si una persona se dirige al Encargado, este lo trasladará al Responsable sin dilación y sin responder por su cuenta, salvo que el Responsable le encargue tramitarla [art. 28.3.e RGPD y art. 12.3 LOPDGDD].

**7. Asistencia en seguridad, brechas y evaluaciones de impacto.** El Encargado ayudará al Responsable a cumplir los artículos 32 a 36 del RGPD, incluida la aportación de la información necesaria para las evaluaciones de impacto y las consultas previas [art. 28.3.f RGPD].

**8. Brechas de seguridad.** El Encargado notificará al Responsable sin dilación indebida, y en todo caso en un máximo de 24 horas desde que tenga conocimiento, cualquier violación de la seguridad de los datos personales, a la dirección privacidad@limpiezasaurora.example, con la información del anexo V. El contacto del Encargado para brechas es privacidad@proveedor.example. El Encargado no evalúa si procede notificar a la autoridad ni a las personas, porque eso corresponde al Responsable [art. 33.2 RGPD].

**9. Transferencias internacionales.** El Encargado tratará los datos en Unión Europea. Solo transferirá datos fuera del Espacio Económico Europeo con instrucción documentada del Responsable y con las garantías del capítulo V del RGPD [art. 28.3.a, 44 y 46 RGPD].

**10. Fin del servicio.** Al terminar la prestación, el Responsable decidirá por escrito si los datos se devuelven, se entregan a un nuevo encargado o se destruyen, conforme al anexo IV. No se destruirán los datos que una ley obligue a conservar: se devolverán al Responsable, que garantizará su conservación mientras persista la obligación. El Encargado suprimirá las copias existentes, salvo obligación de conservarlas. Podrá conservar bloqueados los datos solo mientras puedan derivarse responsabilidades de la relación entre las partes [art. 28.3.g RGPD y art. 33.3 y 33.4 LOPDGDD].

**11. Información y auditorías.** El Encargado pondrá a disposición del Responsable toda la información necesaria para demostrar el cumplimiento de este contrato y permitirá auditorías, incluidas inspecciones, hechas por el Responsable o por un auditor que este autorice, con aviso previo razonable y sin comprometer la confidencialidad de otros clientes del Encargado [art. 28.3.h RGPD].

**12. Instrucciones contrarias a la norma.** El Encargado informará inmediatamente al Responsable si, en su opinión, una instrucción infringe el RGPD u otra norma de protección de datos [art. 28.3, párrafo final, RGPD].

**13. Registro de actividades.** El Encargado llevará el registro de las categorías de tratamientos que realiza por cuenta del Responsable y lo pondrá a disposición de la autoridad que lo solicite [art. 30.2 y 30.4 RGPD].

**14. Datos que el Encargado trata por cuenta propia.** Las partes reconocen que el Encargado trata como responsable independiente solo estos datos, para estos fines: los datos de contacto y facturación de la persona o la empresa que contrata, para gestionar el contrato, cobrar y cumplir sus obligaciones fiscales; los registros de seguridad de la plataforma, para proteger el servicio; y las métricas técnicas agregadas y sin datos de personas identificables, para mejorar el servicio. El Encargado no usa para sus propios fines los datos de las personas trabajadoras del Responsable [art. 28.10 RGPD y art. 33.2 LOPDGDD]. Esta cláusula se redacta con asesoramiento jurídico antes de firmar y no se amplía sin acuerdo escrito.

**15. Responsabilidad, ley y fuero.** La responsabilidad entre las partes se rige por el contrato principal y por la ley. Ley y fuero: Ley española; juzgados de Ciudad de Ejemplo.

Firmas del Responsable y del Encargado.

---

### Anexo I. Descripción del tratamiento

| Concepto | Contenido |
|---|---|
| Objeto | Prestar el servicio registro de jornada y fichaje, partes de trabajo y planificación de turnos del plan Profesional |
| Duración | la vigencia del contrato de servicio principal y el periodo de devolución del anexo IV |
| Naturaleza | Almacenamiento, consulta, organización, conservación, exportación y supresión de datos en la plataforma |
| Finalidad | La que fije el Responsable en su registro de actividades: registro de jornada, partes de trabajo y planificación |
| Categorías de personas | Personas trabajadoras de la empresa, incluidas las suplencias temporales; personas de contacto de clientas finales |
| Categorías de datos | Identificador seudónimo, nombre y contacto, centro, turnos, fichajes, pausas, ausencias, partes de trabajo, firma y fotos opcionales, resultado de la comprobación de lugar, cuentas de acceso y registros de auditoría |
| Categorías especiales de datos | No se tratan de forma intencionada. Las ausencias pueden implicar datos de salud si el Responsable carga justificantes: el Responsable decide si lo hace y cómo informa |

### Anexo II. Medidas técnicas y organizativas

Descripción general en el sentido del artículo 32 del RGPD. El Encargado confirma o corrige cada fila antes de firmar.

| Medida | Descripción | Marca |
|---|---|---|
| Aislamiento entre clientes | Cada registro lleva el identificador del cliente y se protege con seguridad a nivel de fila en cada tabla. Una prueba automática de aislamiento comprueba que dos clientes no se ven entre sí. | [V, migraciones y CLAUDE.md, apartado 4] |
| Seudonimización y cifrado | El libro de eventos usa un identificador seudónimo. El nombre y el contacto se guardan cifrados con una clave propia de cada persona. Los archivos viven en almacenamiento privado. | [V, migraciones 20261125, 20261222 y 20261221] |
| Integridad de la evidencia | El libro de eventos es de solo inserción. Cada evento incluye la huella SHA-256 del anterior y la calcula el servidor. Las fotos y firmas se guardan con huella verificada por el servidor. | [V, migraciones 20261127 y 20261221000200] |
| Dispositivos | Cada terminal se registra con una clave propia no exportable y el servidor rechaza los dispositivos no registrados o revocados. Una revocación corta la sesión de inmediato y puede ordenar el borrado de los datos de la aplicación en el dispositivo. | [V, migraciones 20261201 y 20261228] |
| Acceso de administración | Las operaciones sensibles exigen un segundo factor reciente. Los cambios de administración quedan anotados en un registro de solo inserción. | [V, migraciones 20261125 y 20261228] |
| Minimización de posición | La posición se toma solo al fichar, se usa para comprobar la zona y se descarta. Los avisos de cambio de dispositivo no guardan posición ni dirección IP. | [V, migraciones 20261221000200 y 20261228] |
| Retención y purga | La retención de fotos y de otros datos es configurable y una tarea diaria programada borra las fotos vencidas. | [V, migraciones 20261221000200 y 20270105] |
| Cifrado en tránsito, copias y restauración | Descripción del proveedor de alojamiento: cifrado de las comunicaciones, frecuencia y lugar de las copias, prueba de restauración. | [NV, el proveedor lo documenta antes de firmar] |
| Medidas organizativas | Confidencialidad del personal, formación, control de accesos del personal del proveedor, gestión de incidentes, revisión periódica de las medidas. | [NV, el proveedor lo documenta antes de firmar] |

### Anexo III. Subencargados autorizados

Lista orientativa. El Encargado debe confirmar cada nombre, función, país y garantía antes de firmar.

| Nº | Subencargado, función, país y garantía |
|---|---|
| 1 | Proveedor de base de datos, autenticación y almacenamiento de archivos: aloja todos los datos de la cuenta; región de la Unión Europea; sin transferencia fuera del EEE (ejemplo, el proveedor debe confirmarlo) |
| 2 | Proveedor de alojamiento de la aplicación web: sirve la aplicación al navegador; sin almacenamiento de datos de fichaje; país y garantía por confirmar (ejemplo) |
| 3 | Proveedor de envío de correo transaccional: invitaciones y avisos; país y garantía por confirmar (ejemplo) |

### Anexo IV. Plazos de conservación, devolución y borrado

| Concepto | Plazo o regla |
|---|---|
| Durante el servicio | El Responsable decide los plazos de cada categoría de dato en su política de conservación y los configura en la herramienta. El Encargado los aplica. |
| Registro de jornada | El Responsable debe conservarlo cuatro años a disposición de las personas trabajadoras, sus representantes y la Inspección [V, art. 34.9 ET]. Si el servicio termina antes, el Encargado devuelve el registro al Responsable, que garantiza su conservación [V, art. 33.3 LOPDGDD]. |
| Petición de devolución | El Encargado entrega la copia completa en un plazo máximo de 30 días desde la petición, en un formato estructurado y de lectura mecánica y con la huella que permita verificar que no se ha alterado. |
| Borrado de sistemas activos | Dentro de 30 días desde que el Responsable confirme por escrito la recepción. |
| Copias de seguridad | Los datos desaparecen de las copias en un máximo de 90 días tras el borrado. |
| Datos bloqueados | El Encargado solo puede conservar bloqueados los datos estrictamente necesarios para atender posibles responsabilidades derivadas de este contrato [V, art. 33.4 LOPDGDD]. |
| Constancia | El Encargado entrega una constancia escrita de la supresión. |

### Anexo V. Contenido del aviso de brecha del Encargado al Responsable

El aviso contiene, como mínimo y en la medida en que se conozca, la información que el Responsable necesitará para notificar a la autoridad: naturaleza de la violación, categorías y número aproximado de personas y de registros afectados, contacto del Encargado, posibles consecuencias y medidas adoptadas o propuestas [V, art. 33.3 RGPD]. Si no se conoce toda al principio, se completa por fases sin dilación [V, art. 33.4 RGPD]. El Encargado conserva el registro de hechos, efectos y medidas para ayudar al Responsable a documentar la brecha [V, art. 33.5 RGPD].

## Qué hace {marca} por ti

> **Qué hace {marca} por ti**
>
> - Trata los datos como encargado: sigue tus instrucciones, que son el contrato y la configuración que fijas en la herramienta.
> - Aísla los datos de cada cliente y lo comprueba con pruebas automáticas entre dos clientes [V, CLAUDE.md, apartado 4].
> - Cifra los datos identificativos con una clave propia de cada persona y guarda los archivos en almacenamiento privado [V, migraciones].
> - Mantiene un libro de eventos de solo inserción con huellas SHA-256 calculadas en el servidor, y las fotos y firmas con huella verificada [V, migraciones].
> - Permite revocar un dispositivo con efecto inmediato y ordenar el borrado de los datos de la aplicación en ese dispositivo. En un móvil personal solo se borran los datos de la aplicación [V, CLAUDE.md, apartado 5, y migración 20261201].
> - Te ayuda con derechos, brechas y evaluaciones de impacto (cláusulas 6 a 8) y te entrega una copia completa al terminar (anexo IV).
> - Rellena los anexos II y III con su información real antes de firmar y te avisa de cada cambio de subencargado.

## Qué sigue siendo tuyo

> **Qué sigue siendo tuyo.** {marca} es proveedor de herramientas de trazabilidad: la responsabilidad laboral y de protección de datos de cada empresa es de esa empresa.
>
> - Ser quien decide los fines y los medios. Si das instrucciones que cambian el tratamiento, anótalas por escrito.
> - Llevar tu registro de actividades, la información a las personas y las respuestas a los derechos.
> - Evaluar si una brecha debe notificarse a la AEPD en 72 horas y si debe comunicarse a las personas [V, arts. 33.1 y 34 RGPD].
> - Decidir qué se devuelve, qué se destruye y cuándo, y conservar el registro de jornada los cuatro años si dejas la herramienta [V, art. 33.3 LOPDGDD].
> - Comprobar los anexos II y III, ver que la región de alojamiento y los subencargados coinciden con lo que declara el proveedor y, si no te encajan, oponerte por escrito.
> - La responsabilidad laboral y la de protección de datos de tu empresa. {marca} es proveedor de herramientas de trazabilidad [V, CLAUDE.md, apartado 6].

## Fuentes y marcas

| Fuente | Qué se leyó | Marca |
|---|---|---|
| Reglamento (UE) 2016/679 (RGPD) | Texto oficial del DOUE L 119, de 4.5.2016, alojado en boe.es (DOUE-L-2016-80807). Leídos, total o parcialmente: arts. 4.12, 5.1, 6.1, 9.1, 12 a 18, 20 a 22, 25, 28, 30, 32 a 35, 37, 44 y 46. No se comprobó la versión consolidada de EUR-Lex ni modificaciones posteriores. | V |
| Ley Orgánica 3/2018 (LOPDGDD), BOE-A-2018-16673 | Texto consolidado leído en la API de datos abiertos del BOE el 19-12-2026: arts. 11, 12, 13, 28, 29, 31, 32, 33, 87, 88, 89, 90 y 91. | V |
| Estatuto de los Trabajadores, BOE-A-2015-11430 | Texto consolidado, actualizado el 18-12-2026 según los metadatos del BOE, leído el 19-12-2026: arts. 20, 20 bis, 34.9, 64.4.d y 64.5.f. | V |
| AEPD, «Guía para la notificación de brechas de datos personales» (versión de junio de 2021) | Leída en aepd.es el 19-12-2026. Puede existir una versión posterior que no se ha comprobado. | V |
| Repositorio de {marca}: migraciones SQL de supabase/migrations, CLAUDE.md y documentos de docs/ | Lo que dicen los textos sobre el funcionamiento del producto se leyó en esas migraciones y documentos el 19-12-2026. Describe el diseño y el código, no un despliegue probado. Confírmalo con {marca} para la versión que contrates. | V |

## Dudas para tu abogado

Puntos que este modelo no resuelve y que conviene consultar con una persona profesional del derecho.

- Qué es el proveedor en cada tratamiento: encargado del registro de jornada y posible responsable de facturación, seguridad de la plataforma y métricas agregadas (cláusula 14).
- Si puede medir métricas técnicas agregadas sin pasar a ser responsable, con qué umbral de agregación y qué cláusula.
- Si el identificador seudónimo que permanece en el libro de solo inserción tras destruir la clave sigue siendo dato personal y qué debe decir el anexo IV sobre supresión.
- Qué contrato y qué mecanismo de transferencia exige cada subencargado y qué plazo contractual de aviso de brechas es compatible con las 72 horas del responsable.
- Cómo se concilian la devolución al terminar el servicio, el plazo transitorio del Reglamento de Datos y los cuatro años del registro [NV, no leído].
