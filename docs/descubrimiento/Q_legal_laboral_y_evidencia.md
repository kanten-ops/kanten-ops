# Estudio normativo: derecho laboral y valor probatorio del registro de jornada

Fecha: 29 de noviembre de 2026. Encargo: alimentar la consulta a abogados de `docs/PREGUNTAS_PARA_ABOGADOS.md`. Es un estudio normativo y no asesoramiento jurídico. Ningún dato de esta nota es un dictamen, y ninguna conclusión sustituye la lectura de un abogado.

## 0. Acceso a las fuentes y marcas

Hoy no se leyó ningún texto oficial. Las siete páginas oficiales que pidió el encargo respondieron con 403 del proxy en las pruebas con curl: boe.es, eur-lex.europa.eu, aepd.es, mites.gob.es, curia.europa.eu, dof.gob.mx y dol.gov. WebFetch no resolvió boe.es ni eur-lex.europa.eu y devolvió un error de red que indica que esos hosts están fuera de los dominios permitidos de la sesión. Como el encargo pide no usar otra vía, no se buscó la norma por medios secundarios ni se reconstruyó de memoria.

Por esa razón esta nota no tiene ningún dato con marca V propia. Todo lo que procede del repositorio se marca **R** e indica el documento de origen, que a su vez dice haber leído la fuente oficial entre el 21 y el 28 de noviembre de 2026. Esa lectura no se ha repetido hoy. Las fuentes secundarias del repositorio también se marcan R. Lo que no ha sido leído por nadie en el repositorio se marca **NV**. Los artículos que el encargo menciona y que el repositorio no contiene se listan como pendientes, sin describir su contenido. Todo queda para releer el 30 de noviembre de 2026, cuando se reintente el acceso con los dominios permitidos. El Firecrawl sigue agotado hasta esa misma fecha y no se usó. La búsqueda web genérica tampoco se usó, por la misma regla del encargo.

Para que la consulta tenga base verificable, el propietario debe permitir en la red de la sesión los siete dominios oficiales. Sin ese paso, la marca V de esta área no puede darse por ningún agente.

## 1. Resumen para el abogado

La obligación de registrar la jornada descansa en el artículo 34.9 del Estatuto de los Trabajadores, que el repositorio atribuye a un registro diario de inicio y fin con conservación de cuatro años [R]. El criterio europeo del asunto C-55/18 no impone una tecnología concreta, pero exige un sistema objetivo, fiable y accesible [R]. El real decreto de registro digital sigue sin aprobarse según las fuentes que llegan a octubre de 2026, y si se aprueba con la regla de que solo el trabajador registre su jornada, el fichaje asistido por un supervisor queda en duda [R, fuente única].

El punto que más condiciona el diseño es el valor probatorio. El repositorio asume que un registro con sello de tiempo y cadena de integridad tiene más peso que un papel, pero no tiene la regla vigente de la Ley de Enjuiciamiento Civil para este tipo de registros. Los apartados 326.3 y 326.4 de la LEC, que según el repositorio regulan los documentos con servicio de confianza, no se han leído en su versión consolidada [NV]. Además, el reglamento eIDAS modificado en 2024 parece añadir un servicio cualificado de libro electrónico que encaja con el libro de Kanten sin que Kanten pueda presentarse como prestador cualificado [R, resumen de búsqueda]. Esa es la cuestión que más importa aclarar antes de cualquier argumento comercial sobre la prueba.

En cuanto a los derechos de la plantilla, el repositorio cita con marca R los artículos 64.4.d y 64.5.f del Estatuto, que obligan a informar a la representación sobre los parámetros y reglas de los sistemas de control y sobre los algoritmos, y los artículos 87 a 91 de la LOPDGDD, que exigen información previa para la geolocalización. El artículo 20 bis, que menciona el encargo, no aparece en ningún documento del repositorio y no se describe aquí.

Las áreas de México y Estados Unidos son solo contexto. En México, un proveedor y una fuente secundaria anuncian un registro electrónico de entrada y salida desde el 1 de enero de 2027, cuya comprobación queda pendiente porque el Diario Oficial no se pudo abrir [R]. En Estados Unidos, la norma federal de registros (FLSA) acepta cualquier método exacto, y la biometría se rige por leyes estatales, de las que la de Illinois es la más exigente [R].

## 2. Obligación de registro de jornada en España

### 2.1 Qué atribuye el repositorio al artículo 34.9 del Estatuto

El repositorio recoge el artículo 34.9 con este contenido: la empresa garantiza el registro diario de jornada, con el horario concreto de inicio y fin de cada persona; la organización del registro se documenta por negociación colectiva, acuerdo de empresa o, en su defecto, decisión del empresario previa consulta con los representantes; y el registro se conserva cuatro años a disposición de las personas trabajadoras, de sus representantes y de la Inspección [R, `docs/paquetes_lineas/L1_presencia_jornada/06_legal_y_datos.md`, sección 1, que lo marca V por una lectura del 21 de noviembre de 2026 en la API del BOE; `docs/PREGUNTAS_PARA_ABOGADOS.md`, T1, que lo marca V el 25 de noviembre]. Hoy no se ha releído, por lo que la marca baja a R. El repositorio sitúa el origen de la obligación general en el Real Decreto-ley 8/2019 [R, texto no leído]. Conviene no usar la cita «Real Decreto ley 8/2026», que una página comercial emplea y que `docs/CORRECCIONES_APLICADAS_2026-11-24.md`, punto 2, descarta como error de fecha.

La horquilla de sanción por infracción grave en materia de tiempo de trabajo, de 751 a 7.500 euros, aparece en varios documentos [R]. El repositorio no ha leído el tipo concreto de la infracción en el artículo 7.5 de la LISOS [NV].

**Pregunta para el abogado:** ¿Qué dice hoy el artículo 34.9 en su versión consolidada, y cambia algún campo mínimo del registro respecto a lo que el repositorio recoge con marca R?

### 2.2 Criterios de la Inspección y guía del Ministerio

El panorama competitivo recoge el Criterio Técnico 101/2019 de la Inspección de Trabajo, que indica que el registro debe reflejar la jornada diaria realizada y hacerse tras el trabajo [R, texto no leído, `docs/estudios_sector/panorama_competitivo_mundial.md`]. No hay en el repositorio ninguna guía del Ministerio de Trabajo sobre registro de jornada ni preguntas frecuentes leídas. Tampoco hay sentencias españolas relevantes leídas, salvo la europea que se describe a continuación. Esta parte queda pendiente de lectura en mites.gob.es.

**Pregunta para el abogado:** ¿Sigue vigente el Criterio Técnico 101/2019 y qué exige, en la práctica, a un registro que se hace por una aplicación en el móvil?

### 2.3 Sentencia del TJUE C-55/18

El repositorio describe la sentencia de la Gran Sala de 14 de mayo de 2019, asunto C-55/18, CCOO contra Deutsche Bank SAE, con identificador ECLI:EU:C:2019:402 [R, `docs/estudios_sector/fuentes_panorama/R1_europa.md`, sección 2.1, que la marca V por una lectura en EUR-Lex en otra sesión]. Según ese resumen, la sentencia considera incompatible con las directivas sobre tiempo de trabajo una normativa nacional que, según su interpretación jurisprudencial, no obliga a los empleadores a establecer un sistema que permita medir la jornada diaria de cada trabajador. El apartado 60 formula el criterio como un sistema «objetivo, fiable y accesible». El apartado 63 deja a cada Estado decidir la forma del sistema, con margen por sector y tamaño de empresa. El apartado 66 dice que el coste no puede subordinar la protección de la salud y la seguridad.

La consecuencia que el repositorio extrae es que la sentencia no exige un sistema electrónico, pero que el criterio de los apartados 60 y 63 sirve de mínimo, y que Kanten puede usar el lenguaje «objetivo, fiable y accesible» solo si no promete cumplimiento legal. La sentencia posterior C-531/23, Loredas, de 19 de diciembre de 2024, aparece en el repositorio como confirmación de la obligación general de registro, con marca R y sin lectura en EUR-Lex.

**Pregunta para el abogado:** ¿Es correcta la lectura de los apartados 60 y 63, y puede un registro como el de Kanten ser parte del sistema objetivo, fiable y accesible que exige la sentencia, o solo puede ser un complemento?

### 2.4 Registro digital en preparación

Según fuentes secundarias del repositorio [R], el Consejo de Estado emitió un dictamen crítico el 23 de marzo de 2026. El Ministerio de Trabajo declaró a principios de octubre que esperaba llevar el texto al Consejo de Ministros ese mismo mes. Las fuentes encontradas llegan hasta el 21 de octubre de 2026 sin confirmar la aprobación. La aprobación y su fecha siguen **NV**. El repositorio no ha consultado el BOE ni La Moncloa para comprobar el estado del texto, y esa comprobación es lo primero que hay que hacer el 30 de noviembre.

Lo que exigiría el borrador, según esas mismas fuentes [R], son sistemas digitales, verificables e inalterables, con consulta inmediata por la Inspección. Una sola fuente secundaria afirma además que el registro lo haría solo la propia persona trabajadora con su identificación digital. Otra fuente afirma que el borrador prevé la entrada en vigor veinte días después de su publicación. Las fuentes discrepan sobre las sanciones y el repositorio no las resuelve.

Si esas exigencias se confirman, el libro de Kanten cubre en principio la inalterabilidad y el sello de tiempo. Quedan sin diseño tres puntos: el acceso remoto de la Inspección a los datos, la forma de identificar a la persona que registra, y el caso del supervisor que fiche por su cuadrilla (modelo G), que el repositorio ya marca con reserva [R, `docs/estudios_sector/hardware_estudio_exhaustivo.md`]. Esta reserva depende de la única fuente que habla de identificación personal, por lo que no puede tomarse como regla.

**Pregunta para el abogado:** Si el texto final exige que solo el trabajador registre con su identificación digital, ¿qué confirmación de la persona trabajadora debe incluir el flujo de fichaje asistido para que siga siendo válido, o debe quedar el modelo G fuera de la oferta estándar?

### 2.5 Real Decreto 723/2026 y Real Decreto-ley 39/2026

El repositorio recoge el artículo 3.2.k del Real Decreto 723/2026, identificado como BOE-A-2026-19200, que obliga a informar por escrito a cada persona trabajadora de la existencia de sistemas algorítmicos o automatizados de decisión y, si deciden jornada o asignación de tareas, de sus pautas, criterios y reglas [R, `docs/PREGUNTAS_PARA_ABOGADOS.md`, T4, marcado V el 25 de noviembre; `docs/NOTA_DISENO_CAPA_IA.md`, sección 9]. El repositorio da dos fechas de entrada en vigor que son compatibles entre sí: el 5 de octubre de 2026 según la nota de IA, y veinte días después de su publicación el 15 de septiembre según la lista de preguntas.

El Real Decreto-ley 39/2026, de 17 de noviembre, identificado como BOE-A-2026-24121, presenta una contradicción en el repositorio. La lista de preguntas afirma que el texto fue leído y que no menciona el registro de jornada, pero que aplica el capítulo II con independencia de la duración de la relación. La nota de IA lo deja como «alcance no leído» más allá de su encabezado. Ninguna de las dos versiones se ha releído hoy.

**Pregunta para el abogado:** ¿Modifica el Real Decreto-ley 39/2026 el artículo 34.9 o el artículo 64 del Estatuto, y aplica el capítulo II a una suplencia de pocas horas?

## 3. Valor probatorio ante un juzgado o la Inspección

### 3.1 Ley de Enjuiciamiento Civil y Ley 6/2020

El repositorio tiene una tabla de valor probatorio para el libro y el acta [R, `docs/paquetes_lineas/L3_ordenes_mantenimiento/06_legal_y_datos.md`, sección 3]. Según ella, la Ley 6/2020 de servicios electrónicos de confianza, artículo 3, identificada como BOE-A-2020-14046, remite la prueba de los documentos electrónicos privados con servicio de confianza no cualificado al artículo 326.3 de la LEC, y la de los cualificados al 326.4. Esa misma tabla marca la lectura como V, pero esta sesión no la ha repetido. El artículo 299 de la LEC admite como medios de prueba los instrumentos que archivan y reproducen datos. El artículo 326.1 y 326.2 establece que un documento privado hace prueba plena si no se impugna su autenticidad, y que si se impugna, se usa el cotejo u otra prueba. Esa lectura procede del texto original del BOE, anterior a la Ley 6/2020, y el propio repositorio reconoce que los apartados 3 y 4 no se leyeron [NV]. Por tanto, el repositorio no tiene la regla vigente del 326.3 y del 326.4 para un registro de fichaje.

La conclusión práctica que el encargo necesita es que el efecto probatorio de un fichaje depende de si el servicio de confianza es cualificado o no, y de lo que digan esos dos apartados en versión consolidada. Ninguna frase comercial del producto debe anticipar el resultado ante un juzgado hasta tener esa lectura.

**Pregunta para el abogado:** ¿Cuál es el efecto probatorio, según los apartados 326.3 y 326.4 de la LEC en su versión consolidada, de un registro electrónico con sello de tiempo y cadena de integridad, frente a uno cualificado, cuando la empresa lo aporta en un litigio sobre horas extra?

### 3.2 eIDAS, sellos de tiempo y libro electrónico

El repositorio recoge que el Reglamento 910/2014 da presunción de exactitud de la fecha y la hora al sello de tiempo cualificado en su artículo 41.2, y que los requisitos del 42 solo se leyeron en el encabezado [R, `docs/estudios_sector/hardware_2026-11-27/4_senales_y_ancla.md`, que dice haberlo leído el 28 de noviembre]. Un sello RFC 3161 gratuito prueba que el lote existía antes de esa hora, pero no cuándo ocurrió cada evento sin red [R, modelo de presencia].

Lo que el repositorio no contempla en los documentos jurídicos es la reforma del eIDAS de 2024. El Reglamento (UE) 2024/1183 añadiría los servicios cualificados de archivo electrónico y de libro electrónico, con presunción de unicidad y autenticidad de los datos, exactitud de las marcas de tiempo y orden correcto de las entradas [R, `docs/estudios_sector/fuentes_panorama/D_evidencia_nfc_hardware.md`, punto 7, con la advertencia de que las citas proceden de resúmenes de búsqueda y deben confirmarse en EUR-Lex]. Ese mismo documento cita los reglamentos de ejecución 2025/2531 y 2025/2532, sin lectura. La recomendación del repositorio es que Kanten no se presente como prestador cualificado de libro electrónico, que pueda anclar la raíz de Merkle a un sello cualificado, y que evite la expresión «libro cualificado» [R]. Esa recomendación depende de una lectura que no se ha hecho.

**Pregunta para el abogado:** ¿Qué exige el Reglamento 2024/1183 a un servicio cualificado de libro electrónico, y si Kanten usa un prestador cualificado para anclar sus lotes, ¿qué puede afirmar en su comunicación sobre el valor probatorio del libro sin atribuirse esa condición?

### 3.3 Valor ante la Inspección

El repositorio no tiene criterio alguno sobre el valor de un registro electrónico ante la Inspección, más allá del Criterio Técnico 101/2019, leído en fuentes secundarias [R]. Sí tiene una observación general: la Inspección aplica límites y no certifica productos, según el panorama competitivo [R]. Por tanto, la garantía técnica de un registro no equivale a su validez legal, y el registro del cliente sigue siendo el que cuenta hasta que el real decreto diga otra cosa [NV].

**Pregunta para el abogado:** Mientras no se apruebe el real decreto de registro digital, ¿qué debe poder mostrar el cliente a la Inspección, y puede un registro de Kanten complementarlo, o solo puede servir como evidencia interna sin valor de registro oficial?

## 4. Información a la representación, a las personas trabajadoras y límites del control

### 4.1 Representación

El repositorio cita con marca V, por lectura del 25 de noviembre, los artículos 64.5.f y 64.4.d del Estatuto. El primero da a la representación intervención en los sistemas de organización y control del trabajo. El segundo le da derecho a conocer los parámetros, reglas e instrucciones de los algoritmos o sistemas de IA que afecten a las condiciones de trabajo [R, `docs/PREGUNTAS_PARA_ABOGADOS.md`, T5 y `docs/NOTA_DISENO_CAPA_IA.md`, sección 9]. El artículo 20.3 sobre control empresarial figura también como citado [R, no leído en esta sesión]. El artículo 20 bis, que menciona el encargo, no aparece en el repositorio y queda **NV** y pendiente.

El repositorio no tiene el procedimiento de información y consulta previa ni los plazos. La pregunta T5 de la lista de preguntas ya lo recoge.

**Pregunta para el abogado:** ¿Qué procedimiento de información y consulta previa exige la implantación de L1 en una empresa con representación, y qué debe entregar Kanten al cliente para que lo cumpla?

### 4.2 LOPDGDD, artículos 87 a 91

El repositorio recoge los artículos 87 a 91 de la Ley Orgánica 3/2018, identificada como BOE-A-2018-16673, con marca V por lectura del 21 de noviembre [R, `docs/paquetes_lineas/L1_presencia_jornada/06_legal_y_datos.md`, sección 2]. Según ese resumen, el artículo 87 protege la intimidad en el uso de dispositivos puestos por el empleador, con criterios de uso elaborados con participación de los representantes. El 88 regula la desconexión digital. El 89 regula la videovigilancia, que L1 no usa. El 90 exige informar con carácter previo, de forma expresa, clara e inequívoca, a las personas trabajadoras y a sus representantes sobre la geolocalización, y sobre sus derechos. El 91 permite a los convenios establecer garantías adicionales.

Para L1 esto significa que el resultado de la geocerca al tocar la placa puede ser geolocalización a efectos del artículo 90, con información previa. El artículo 87 no cubre el móvil personal, lo que deja su uso en zona gris [R].

**Pregunta para el abogado:** ¿El resultado de la comprobación de la geocerca al fichar es un tratamiento de geolocalización del artículo 90, y qué texto informativo basta por capas?

### 4.3 Guía de la AEPD sobre control horario y geolocalización

El repositorio no contiene la guía de la AEPD sobre control horario y geolocalización que menciona el encargo. Queda **pendiente de lectura** en aepd.es. No se describe su contenido.

Sí hay tres documentos de la AEPD en el repositorio. El primero es la guía sobre biometría de noviembre de 2023, que según el repositorio exige justificar el uso de biometría y no admite el consentimiento como base [R, lectura directa según `docs/NOTA_DISENO_CAPA_IA.md`, anexo B]. Una fuente secundaria afirma que la Audiencia Nacional la anuló el 30 de junio de 2026 por razones formales, en el recurso 84/2024, sin entrar en el fondo [R]. Eso no se ha verificado. El segundo es una nota de la AEPD de 7 de octubre de 2026 que dice que la presencia formal de una persona no excluye el artículo 22 del RGPD y que la supervisión debe ser material, con tiempo, autoridad y registro de discrepancias [R, misma fuente de la nota de IA]. El tercero es la referencia a la sentencia SCHUFA, C-634/21, y a Dun & Bradstreet Austria, C-203/22, que la nota cita como fundamento [R, no leídas].

**Pregunta para el abogado:** ¿Qué exige la guía de la AEPD sobre control horario y geolocalización a una geocerca de radio fijo que se activa solo al fichar, y se mantiene la guía de biometría de 2023 tras la anulación que las fuentes secundarias describen?

### 4.4 Biometría y categorías especiales

El repositorio afirma que la biometría es categoría especial del artículo 9 del RGPD cuando sirve para identificar [R, `docs/NOTA_DISENO_CAPA_IA.md`, sección 9]. La nota de IA prohíbe identificar o verificar a una persona por la voz o la cara, y L1 desactiva la biometría [R]. La firma por trazos de L3 es una pregunta abierta en la lista de preguntas (D13).

**Pregunta para el abogado:** ¿La firma por trazos en la pantalla táctil de L3 es un dato biométrico del artículo 9, aunque no se use para identificar a la persona?

### 4.5 Límites del control y móvil personal

El repositorio recoge que el móvil personal del trabajador queda en zona gris porque el artículo 87 cubre solo los dispositivos del empleador, y que una jurisprudencia citada por un agente desaconseja imponerlo [R]. Además cita el artículo 14 de la Ley 31/1995 que impide cargar al trabajador el coste de las medidas de seguridad y salud [R, L6]. Ni el artículo 14 ni la jurisprudencia citada se han leído para el fichaje, y el repositorio no dice quién paga los datos y la batería en un fichaje con móvil personal [NV].

**Pregunta para el abogado:** ¿Puede el cliente exigir fichar con el móvil personal, con qué alternativa obligatoria, y quién asume el coste de datos y batería?

## 5. Suplencias, pases temporales y responsabilidad

El repositorio describe los pases de 1 a 24 horas, emitidos por un administrador del cliente, con atestación previa, registro inmutable de quién autorizó, límite de 24 horas e informe de recurrencia [R, `docs/paquetes_lineas/L5_visitantes_accesos/06_legal_y_datos.md`, sección 5 y siguientes]. Los Términos de Servicio atribuyen al cliente la responsabilidad laboral y legal de contrataciones y suplencias, y la aceptación se registra por tenant [R, `CLAUDE.md`, sección 6].

Sobre el alta, el repositorio recoge el artículo 139.1 de la Ley General de la Seguridad Social como obligación de solicitar la afiliación y comunicar el ingreso y el cese de quien entra a servicio, con marca V por lectura en BOE [R, misma fuente de L5]. El artículo 22.2 de la LISOS tipifica como grave no solicitar en tiempo y forma la afiliación o el alta, una infracción por cada trabajador afectado [R]. La copia de la ley que usó el repositorio muestra las cuantías en pesetas, por lo que la cuantía vigente queda **NV**.

El repositorio señala que el tipo de relación del suplente puede ser un empleado de otra sede, una contratación directa, un trabajador de una empresa de trabajo temporal, un empleado de una subcontrata o un autónomo, y que las consecuencias en alta y cotización no se han analizado [NV]. El artículo 28 de la Ley 31/1995 sobre trabajadores temporales se cita como leído, con la obligación de informar sobre riesgos antes de empezar [R, L5]. La Ley 14/1994 de empresas de trabajo temporal no se ha leído [NV]. Los artículos 42 y 43 del Estatuto, sobre subcontratación y cesión, no aparecen en el repositorio y quedan **pendientes**.

**Pregunta para el abogado:** ¿Cuánta responsabilidad puede acarrear a Kanten un pase que facilita la entrada de un suplente antes del alta, y bastan la cláusula de los Términos de Servicio, la atestación del administrador y el informe de recurrencia para trasladarla al cliente?

**Pregunta adicional:** ¿Qué papel tiene el pase en la subcontratación o la cesión de trabajadores, y si el pase lo emite una empresa para otra, ¿cambia la responsabilidad del cliente o la de Kanten?

## 6. México, solo como contexto

El repositorio recoge, con marca R, que la reforma de la jornada de 40 horas incorpora el registro electrónico de entrada y salida [R, `docs/estudios_sector/fuentes_panorama/R2_latinoamerica.md`, y `docs/descubrimiento/O_region_latinoamerica.md`, sección de regulación]. Según varias fuentes, entre ellas EY, las disposiciones generales de la Secretaría del Trabajo entrarían en vigor el 1 de enero de 2027, y el registro podría usarse como medio de prueba. La jornada máxima bajaría de forma gradual hasta 40 horas en 2030. Una nota del 3 de noviembre de 2026 señala que la Secretaría aún no explica cómo cumplir la regla. Las sanciones varían según la fuente, entre 5.000 UMA y un millón de pesos en reincidencia, y quedan **NV**.

Dos proveedores, FiscalCloud y Runa, afirman la misma fecha y la obligación de registro electrónico desde el 1 de enero de 2027. Son material comercial y no fuentes legales [R]. La reforma de subcontratación de 2021 aparece en la semilla del repositorio y queda **NV**, sin lectura.

En protección de datos, el repositorio recoge una nueva Ley Federal de Protección de Datos Personales en Posesión de los Particulares, publicada el 20 de marzo de 2025, que abroga la de 2010, con autoridad en la Secretaría Anticorrupción y Buen Gobierno [R]. Según firmas de abogados, la biometría exige consentimiento informado y tratamiento mínimo [R, sin verificar el artículo].

El encargo pedía comprobar la información comercial sobre el registro electrónico desde 2027. No se ha podido hacer, porque dof.gob.mx no respondió. Queda **pendiente** para el 30 de noviembre.

**Pregunta para el abogado mexicano:** ¿Entra en vigor el registro electrónico de entrada y salida el 1 de enero de 2027, con qué reglas técnicas, y puede un registro de un tercero servir como medio de prueba en esas condiciones?

## 7. Estados Unidos, solo como contexto

La norma federal sobre registros de horas, la FLSA, aparece en el repositorio a través de la hoja informativa 21 del Departamento de Trabajo, leída según el repositorio sobre una versión de 2008 y no sobre el reglamento vigente [R, `docs/estudios_sector/fuentes_panorama/R3_norteamerica.md`, sección 0 y 2]. Según ese resumen, el empleador debe llevar para cada trabajador no exento las horas trabajadas cada día y cada semana, sin forma concreta, con datos exactos y disponibles para inspección. Cualquier método vale si es completo y exacto. La conservación es de tres años para la nómina y de dos para las tarjetas de tiempo. El reglamento 29 CFR 516 no se ha leído [NV]. Según el repositorio, no hay obligación federal de soporte digital ni de evidencia con nivel de garantía [NV].

En los estados, el caso más exigente es la biometría de Illinois. La Ley BIPA, 740 ILCS 14, exige consentimiento escrito y política de conservación, y tiene acción privada [R]. Una enmienda de 2024, Public Act 103-0769, en vigor desde el 2 de agosto de 2024, limita los daños a una indemnización por persona. El Séptimo Circuito, en el caso Clay contra Union Pacific, aplicó la enmienda a casos pendientes el 1 de abril de 2026, y los tribunales estatales podrían decidir de otro modo [R]. Texas tiene su propia ley de biometría con sanciones de hasta 25.000 dólares por infracción y solo puede exigirla la fiscalía [R]. En California, la sentencia Donohue contra AMN de 25 de febrero de 2021 prohíbe redondear las pausas y presume contra el empleador cuando faltan registros [R]. Illinois tiene una ley de descanso en siete días, 820 ILCS 140, que el repositorio no termina de confirmar [R].

**Pregunta para el abogado de Estados Unidos:** ¿Basta con que una placa NFC y un móvil no capturen biometría para quedar fuera de BIPA en Illinois, y qué texto de no captura debe firmar el cliente?

## 8. Discrepancias y riesgos de fuente

1. Ningún dato de esta nota tiene marca V propia. Los V del repositorio, incluidos los de la lista de preguntas del 25 de noviembre, deben releerse antes de usarse.
2. El Real Decreto-ley 39/2026 aparece con dos lecturas contradictorias: que no menciona el registro, y que aplica el capítulo II con independencia de la duración de la relación. Hay que resolverlo con el texto.
3. La LEC que el repositorio usa para el valor probatorio es la versión original, anterior a la Ley 6/2020. Sus apartados 326.3 y 326.4 no se leyeron.
4. La regla de que solo el trabajador registre su jornada procede de una única fuente secundaria. No debe usarse como hecho.
5. Las sanciones varían según la fuente tanto en el registro digital español como en la reforma mexicana.
6. El artículo 20 bis del Estatuto y los artículos 42 y 43 no aparecen en el repositorio.
7. La reforma eIDAS de 2024 sobre libro electrónico no aparece en los documentos jurídicos del dossier, que solo recogen el artículo 41 y 42 del reglamento de 2014.
8. La copia de la LISOS que usó el repositorio muestra cuantías en pesetas.
9. La hoja informativa de la FLSA es de 2008, y el repositorio afirma haberla leído completa en una sesión anterior.
10. Algunas fuentes de la sesión anterior declaran lecturas V con herramientas que hoy no resolvieron los mismos dominios. Esta nota no confirma esas lecturas.

## 9. Decisión y esfuerzo

**Decisión: construir.** No hay en el repositorio ningún texto jurídico con licencia que se pueda adoptar ni adaptar, y ningún dictamen que sirva de base. El diseño del registro de jornada y del informe probatorio se construye como producto propio, con los campos y garantías que recoge esta nota con marca R, y se ajusta cuando el abogado responda las preguntas de la sección 12. No se incorpora ningún texto de terceros.

**Esfuerzo que evita: NV.** No se puede estimar qué esfuerzo evita este estudio hasta tener el dictamen, porque la respuesta sobre el valor probatorio y el registro digital puede cambiar el diseño del libro y de la exportación.

**Dudas que quedan.** Si el real decreto se aprueba con la regla de trabajador único, el fichaje asistido cambia. Si el apartado 326.3 de la LEC exige un servicio cualificado para dar valor probatorio pleno, el argumento comercial del libro cambia. Si el artículo 20 bis o la guía de la AEPD sobre control horario imponen un procedimiento distinto, el kit del cliente cambia. Y no se sabe si la Inspección acepta un registro electrónico sin el real decreto.

## 10. Reservas para futuras actualizaciones

Estas fuentes son útiles y no se han leído. Se guardan con su marca y su enlace para la lectura del 30 de noviembre. La licencia de los textos oficiales es NV, porque no se leyó el aviso legal de cada sitio.

| Fuente | Enlace | Para qué | Marca |
|---|---|---|---|
| BOE, Estatuto consolidado | https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430 | Artículos 20.3, 20 bis, 34.9, 42, 43, 64.4.d y 64.5.f | NV, no releído |
| BOE, Real Decreto 723/2026 | https://www.boe.es/buscar/act.php?id=BOE-A-2026-19200 | Artículo 3.2.k y fecha de entrada en vigor | NV |
| BOE, Real Decreto-ley 39/2026 | https://www.boe.es/buscar/act.php?id=BOE-A-2026-24121 | Alcance sobre el Estatuto y el capítulo II | NV |
| BOE, LOPDGDD | https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673 | Artículos 87 a 91 | NV |
| BOE, Ley 6/2020 | https://www.boe.es/buscar/act.php?id=BOE-A-2020-14046 | Artículo 3 y remisión al 326 de la LEC | NV |
| EUR-Lex, C-55/18 | https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:62018CJ0055 | Apartados 60, 63 y 66 y fallo | NV |
| EUR-Lex, Reglamento 2024/1183 | https://eur-lex.europa.eu | Libro electrónico cualificado | NV |
| AEPD, guía de control horario y geolocalización | https://www.aepd.es | Requisitos de la geocerca | Pendiente, no encontrada en el repositorio |
| DOL, hoja informativa 21 | https://www.dol.gov/agencies/whd/fact-sheets/21-flsa-recordkeeping | Registros FLSA | NV, versión de 2008 |
| DOF, reforma de jornada | https://www.dof.gob.mx | Registro electrónico desde 2027 | Pendiente |

## 11. Pendientes de lectura el 30 de noviembre de 2026

El acceso a todos los dominios oficiales se reintenta el 30 de noviembre de 2026, cuando el Firecrawl vuelve a estar disponible, y solo si el propietario permite los hosts en la red de la sesión. Las lecturas pendientes son estas.

En boe.es: el artículo 34.9 y el 20 bis del Estatuto, los artículos 42, 43, 64.4.d, 64.5.f y 20.3; el Real Decreto-ley 8/2019; el Real Decreto 723/2026 completo; el Real Decreto-ley 39/2026 completo; los artículos 87 a 91 de la LOPDGDD; los artículos 299, 326 apartados 1 a 4 de la LEC en versión consolidada; la Ley 6/2020 completa; la Ley 14/1994; los artículos 7.5 y 22 de la LISOS con cuantías vigentes; y el artículo 139 de la LGSS.

En eur-lex.europa.eu: el asunto C-55/18 completo, el C-531/23, el Reglamento 910/2014 en sus artículos 41 y 42, el Reglamento 2024/1183 sobre libro electrónico y la Directiva 2003/88.

En aepd.es: la guía de control horario y geolocalización, la nota de 7 de octubre de 2026, la guía de biometría de 2023 y el estado de la sentencia de la Audiencia Nacional del 30 de junio de 2026.

En mites.gob.es: el estado del real decreto de registro digital, los criterios técnicos de la Inspección, incluido el 101/2019, y las preguntas frecuentes sobre registro de jornada.

En curia.europa.eu: la comprobación del asunto C-55/18 y del C-531/23 desde el propio tribunal.

En dof.gob.mx: la reforma de la jornada de 40 horas con el registro electrónico, la Ley Federal de Protección de Datos Personales de 2025 y la reforma de subcontratación de 2021.

En dol.gov: la hoja informativa 21 y, si se consigue, el reglamento 29 CFR 516.

Fuera de la lista del encargo, y por decisión del propietario: la ley de Illinois sobre biometría (740 ILCS 14) y la ley de descanso (820 ILCS 140) en la fuente oficial del estado de Illinois. No se ha intentado su lectura.

## 12. Preguntas nuevas para `docs/PREGUNTAS_PARA_ABOGADOS.md`

Estas preguntas son propuestas. No se ha editado el dossier. Los identificadores son provisionales y deben asignarse al incorporarlas.

**T12, P1, antes de datos reales.** ¿Cuál es la regla de registro de jornada que el cliente debe cumplir hoy, y puede un registro de Kanten ser el sistema objetivo, fiable y accesible del apartado 60 de C-55/18, o solo un complemento? Origen: sección 2.1 y 2.3 de esta nota.

**T13, P1, antes del piloto.** Si el real decreto de registro digital exige un acceso remoto de la Inspección, ¿qué parte de los datos debe ver la Inspección y en qué formato, y qué ocurre con los datos de otros trabajadores del mismo centro? Origen: sección 2.4.

**T14, P1, antes del piloto.** ¿Qué confirmación debe dar la persona trabajadora cuando el supervisor la registra por la cuadrilla, para que el fichaje asistido siga siendo válido si la regla de identificación personal se aprueba? Origen: sección 2.4 y modelo G de T7.

**T15, P1, antes de datos reales.** ¿Modifica el Real Decreto-ley 39/2026 el artículo 34.9 o el capítulo II del Real Decreto 723/2026 en una suplencia de pocas horas, y cómo lo lee el abogado frente al encabezado que el repositorio leyó? Origen: sección 2.5.

**T16, P1, antes del piloto.** ¿Qué procedimiento de información y consulta previa a la representación exige L1 en una empresa con representación, con qué plazos, y qué debe entregar Kanten para cumplirlo? Origen: sección 4.1.

**T17, P1, antes del piloto.** ¿Qué exige la guía de la AEPD sobre control horario y geolocalización, que no está en el repositorio, a una geocerca de radio fijo activada solo al fichar? Origen: sección 4.3.

**T18, P1, antes de datos reales.** ¿Qué efecto probatorio tiene, según los apartados 326.3 y 326.4 de la LEC en versión consolidada, un registro electrónico con servicio de confianza no cualificado frente a uno cualificado, en un litigio sobre horas? Origen: sección 3.1.

**T19, P2, antes del piloto.** ¿Qué papel tiene el pase temporal en la subcontratación o la cesión de trabajadores de los artículos 42 y 43 del Estatuto, y cambia la responsabilidad de Kanten si el pase lo emite una empresa para otra? Origen: sección 5.

**T20, P2, antes del piloto.** ¿Cuál es la cuantía vigente de las infracciones del artículo 7.5 y del artículo 22.2 de la LISOS, y en qué punto deja de ser aplicable el 22.2 a una suplencia de pocas horas? Origen: sección 5.

**T21, P2, antes del piloto.** ¿Qué obligaciones tiene la empresa usuaria de una empresa de trabajo temporal sobre el registro de jornada del suplente, según la Ley 14/1994? Origen: sección 5.

**T22, P2, antes del piloto.** ¿Quién paga datos y batería cuando el cliente impone el fichaje con móvil personal, y qué alternativa obligatoria debe ofrecer? Origen: sección 4.5. Amplía T3.

**M18, P1, antes de producción.** ¿Qué exige el Reglamento 2024/1183 a un servicio cualificado de libro electrónico, y qué puede afirmar Kanten sobre el valor probatorio de su libro si ancla los lotes en un prestador cualificado sin atribuirse esa condición? Origen: sección 3.2.

**M19, P2, antes de producción.** ¿Se aplica el artículo 3.2.k del Real Decreto 723/2026 a una ficha de transparencia que describe reglas de fichaje en versión de producto y no de contrato? Origen: sección 2.5. Amplía T4.

**X5, P2, antes de otros países, México.** ¿Entra en vigor el registro electrónico de entrada y salida el 1 de enero de 2027, con qué reglas técnicas, y puede servir como medio de prueba de un registro de un tercero? Origen: sección 6.

**X6, P2, antes de otros países, México.** ¿Exige la nueva ley federal de protección de datos de 2025 consentimiento informado para la biometría de asistencia, y de qué artículo? Origen: sección 6.

**X7, P3, antes de otros países, Estados Unidos.** ¿Basta con que una placa NFC y un móvil no capturen biometría para quedar fuera de BIPA en Illinois, y qué texto de no captura debe firmar el cliente? Origen: sección 7.

**X8, P3, antes de otros países, Estados Unidos.** ¿Puede el libro de Kanten servir como registro de horas en el sentido de la FLSA, y con qué plazo de conservación? Origen: sección 7.

## 13. Lo que queda por leer

Todo lo listado en la sección 11. Además, queda sin resolver la contradicción del Real Decreto-ley 39/2026, la fecha exacta de entrada en vigor del Real Decreto 723/2026, la aprobación del registro digital en BOE y La Moncloa, la existencia de la guía de la AEPD sobre control horario y geolocalización, y la lectura de la nota de la AEPD de 7 de octubre de 2026 en su texto original. La sentencia que anularía la guía de biometría no se ha leído.

Nota de cierre: esta nota no toca otros archivos. El repositorio no se ha editado fuera de este documento, y no se ha hecho commit ni push.
