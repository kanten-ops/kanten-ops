# Q. Empresa y operaciones: constitución, financiación, propiedad intelectual, seguros, certificaciones, operaciones e impuestos

Estado: nota de descubrimiento, 29 de noviembre de 2026. Es un estudio de aspectos de empresa. No es asesoramiento legal ni fiscal, y ninguna de sus conclusiones sustituye el dictamen de un abogado o de una gestoría.

Marcas de confianza. V significa leído hoy en la fuente oficial con su URL. R significa fuente secundaria, con el número de la lista de fuentes del final. NV significa sin verificar o estimación propia. «Pendiente» marca lo que exige una fuente oficial que esta sesión no pudo leer. Ningún dato de esta nota lleva hoy la marca V, porque no se abrió ninguna fuente oficial.

## 0. Qué se pudo leer y qué no

Esta sesión no pudo abrir ninguna fuente oficial. El proxy de la red de la sesión rechazó con 403 los intentos de descarga a boe.es, enisa.es, cdti.es, oepm.es, euipo.europa.eu, tmdn.org, wipo.int, red.es, aepd.es, agenciatributaria.gob.es y ccn-cert.cni.es. Las consultas de lectura de páginas indicaron que boe.es, enisa.es, consultas2.oepm.es y euipo.europa.eu no resuelven desde la red de la sesión, y que hay que permitirlos en la configuración de red de la sesión. La consulta RDAP de kantenops.com a Verisign también fue rechazada. Firecrawl no estaba disponible, porque sus créditos están agotados hasta el 30 de noviembre de 2026 a las 06:44 UTC. Por eso todo lo que depende de una norma, de un registro o de una convocatoria oficial queda con marca R o NV y figura en la sección 10 como pendiente de lectura el 30 de noviembre de 2026, o en cuanto el propietario permita esos dominios.

Las búsquedas web devolvieron fuentes secundarias de despachos, gestorías, aseguradoras, proveedores de software de cumplimiento y medios del ecosistema emprendedor. Varias se contradicen entre sí, y en el texto se señala cada contradicción. Las de proveedores comerciales se tratan como indicios. No se reconstruyó ninguna cifra de memoria.

Dos datos del repositorio se usan como R sin releerlos hoy: el registro de kantenops.com el 15 de noviembre de 2026, según la búsqueda de marca del 21 de noviembre, y el calendario de VeriFactu que recoge el dossier de abogados, leído en el BOE el 25 de noviembre.

## 1. Resumen

El plan de la fase 1 condiciona la grabación de placas de producción a tres cosas: una entidad jurídica, un dominio dedicado y una política de custodia de claves (aprobación 10 de `docs/PLAN_FASE_1.md`). Las tres exigen decisiones y, en su mayoría, servicios pagados. El propietario no puede pagar servicios hasta el 15 de diciembre de 2026, de modo que el orden práctico es el siguiente: hasta esa fecha, decidir y documentar sin gastar; después, constituir la sociedad con abogado y gestoría, y solo entonces registrar el dominio a su nombre, pedir la certificación de empresa emergente y las ofertas de seguro. La marca no debe solicitarse ni usarse en un lote de producción antes del informe de anterioridades, que tampoco se ha podido comprobar en ningún registro.

Hay una corrección que importa para la financiación. NEOTEC es un programa del CDTI, no de ENISA. ENISA concede préstamos participativos y certifica que una empresa es emergente en el sentido de la Ley 28/2022. La convocatoria NEOTEC de 2026 figura como cerrada desde el 14 de mayo, según el propio CDTI tal como lo recoge una búsqueda [R4]. Las ayudas europeas más conocidas tienen sus fechas de 2026 ya vencidas, y el programa Kit Digital, que podría servir de canal de ventas, no tiene confirmada ninguna convocatoria abierta para empresas de 10 a 49 empleados.

En operaciones, el dato que más cambia el diseño es el de los niveles de servicio. Según las fuentes consultadas, el plan Pro de Supabase no incluye un SLA de disponibilidad del 99,9 %, que aparece asociado al plan Enterprise [R20]. Kanten no debe prometer ese porcentaje en un contrato mientras use Pro. En seguridad, las certificaciones ISO 27001, ENS y SOC 2 no son necesarias para el piloto y tienen costes de primer año que, según fuentes comerciales, van de unos diez mil a varias decenas de miles de euros o dólares. Conviene pedirlas cuando un cliente concreto lo exija, no antes.

En fiscalidad, el aplazamiento de VeriFactu a 2027 es un dato de fuente secundaria que hay que confirmar en el BOE, y la facturación electrónica y el IVA de las ventas de hardware dentro de la Unión necesitan gestoría antes de vender fuera de España.

## 2. Constitución: forma, coste y lo que hace falta antes de grabar placas

### 2.1 Las tres vías

El autónomo es la vía más barata de arrancar. La cuota de 2026 con tarifa plana es de unos 80 euros al mes, aunque una fuente recoge 88,64 euros por el efecto del MEI [R16]. Fuera de la tarifa plana, la cuota depende de los ingresos reales, con quince tramos y una cuota mínima que las fuentes sitúan entre 200 y 217 euros según el tramo [R16, R17]. Estas cifras no coinciden entre fuentes, así que hay que leer la tabla oficial de la Seguridad Social (pendiente). Su desventaja principal es jurídica: según la regla general, que hay que confirmar (NV), el autónomo responde con su patrimonio personal, y la marca, el dominio y los contratos quedarían a nombre de una persona física. El repositorio exige lo contrario, porque la marca y el código deben pertenecer a la sociedad y no a una persona física (`docs/descubrimiento/K_modelos_de_propiedad.md`, sección 6.1). Además, la certificación de empresa emergente exige escritura pública de constitución [R2], de modo que el autónomo queda fuera de esa vía. La responsabilidad personal ilimitada es un punto que hay que confirmar con el abogado mercantil (NV).

La sociedad limitada es la forma que encaja con lo que el repositorio ya exige: titularidad de marca, dominio, código y contratos, y acceso a la certificación de empresa emergente y al préstamo de ENISA. Según fuentes secundarias, la Ley 18/2022 permite constituir una SL con un euro de capital [R14], pero con esa cifra rige una regla de reserva legal: hasta que la suma de la reserva y del capital llegue a 3.000 euros, debe destinarse a reserva legal el 20 % del beneficio, y un abogado advierte que una sociedad con un euro puede entrar pronto en causa de disolución por pérdidas [R14]. Por tanto, la cifra de capital es una decisión del propietario con su abogado mercantil y no un dato que esta nota recomiende. Los costes de referencia son estos, todos de fuente secundaria: la escritura ante notario entre 150 y 600 euros según la notaría, la inscripción en el Registro Mercantil entre 40 y 200 euros, y un total orientativo de 1.500 a 3.000 euros con gestoría, cifra que una guía de gestoría da sin que la búsqueda permita identificarla con certeza [R12, R13, R15]. Antes de constituir hay que obtener la certificación negativa de denominación y depositar el capital en un banco, y el certificado de depósito caduca a los dos meses [R14]. La constitución telemática y el uso del notario por videoconferencia figuran en fuentes secundarias, sin lectura del texto (pendiente).

La startup de la Ley 28/2022 no es una forma jurídica, sino una certificación que puede obtener una sociedad. La Ley 28/2022, de fomento del ecosistema de las empresas emergentes, se publicó en el BOE el 22 de diciembre de 2022 [R1]. La Orden PCM/825/2023 fija los criterios para evaluar los requisitos, que se refieren a los artículos 3 y 6 de la ley, en especial el carácter innovador y escalable del proyecto [R1, R2]. Según fuentes secundarias, la documentación incluye la escritura de constitución, las cuentas anuales cerradas del último ejercicio, los certificados de estar al corriente con Hacienda y la Seguridad Social, y una declaración responsable. ENISA resuelve en tres meses con silencio positivo [R2]. Un comunicado del Ministerio de Transformación Digital del 24 de junio de 2026 recoge 2.100 empresas certificadas entre 2023 y marzo de 2026, con un plazo medio de 45 días [R3]. Hay una duda que la búsqueda no resolvió: una sociedad recién constituida no tiene cuentas anuales cerradas, y no consta si la norma admite un periodo de antigüedad o un ejercicio inicial. Los beneficios fiscales y laborales de la certificación no se han leído (pendiente).

### 2.2 Lo que hace falta antes de grabar placas de producción

La aprobación 10 pide tres cosas, y cada una tiene un coste o una decisión que espera al propietario. La primera es la entidad. La segunda es un dominio dedicado para las placas, registrado a nombre de la entidad por varios años, con un segundo administrador y un plan para el caso de que Kanten cese (dossier de abogados, M1 y PI3; `docs/descubrimiento/K_modelos_de_propiedad.md`, sección 6.2). La tercera es una política de custodia de claves por escrito, con dos titulares y una copia sellada, como exige el plan en su sección 7. El dominio tiene un problema concreto. Según la búsqueda de marca del 21 de noviembre, kantenops.com se registró el 15 de noviembre de 2026 con servidores de nombres de Bluehost y bloqueo de transferencia, [R, `docs/marca/BUSQUEDA_PRELIMINAR_MARCA.md`]. El registro de decisiones del 25 de noviembre recoge, como dato del propietario, que lo registró en Bluehost por dos años y que su DNS apunta a Vercel (D-006). El estado del repositorio anota a la vez que Vercel ve el dominio mal configurado (`docs/ESTADO_Y_PENDIENTES.md`, punto 4). Hay que confirmar ambas cosas. El dominio kanten.com lleva registrado desde 1996 por un titular desconocido. kanten-ops.com no constaba como registrado el 21 de noviembre. Los dominios .es, .io y .app no se pudieron comprobar, y la consulta de hoy al RDAP tampoco fue posible.

Como las tres piezas cuestan dinero o exigen una firma, ninguna puede completarse antes del 15 de diciembre sin que el propietario lo decida expresamente. Cualquier gasto de constitución, de notaría, de gestoría o de un abogado es un pago por servicios, y así lo trata la restricción del propietario.

## 3. Financiación y ayudas

### 3.1 ENISA

ENISA tiene dos vías que importan a Kanten. La primera es la certificación de empresa emergente descrita en la sección 2.1. La segunda es el préstamo participativo Jóvenes Emprendedores. Según fuentes secundarias, va dirigido a empresas con fundadores menores de 40 años, con la mayoría del capital en manos de personas físicas menores de 40 años, constituidas como máximo 24 meses antes de la solicitud, y exige que los socios aporten en fondos propios al menos el 50 % del préstamo pedido [R5, R6]. Ese requisito afecta directamente al propietario, porque obliga a tener fondos propios antes de recibir el préstamo. Los importes no coinciden: una fuente habla de 25.000 a 300.000 euros, y otra de 25.000 a 75.000 [R5, R6]. El tipo de interés y el plazo no se han verificado, y una fuente de línea general cita un interés variable entre el 4,5 y el 6,5 %, con siete años y cinco de carencia, sin confirmar (NV). Una fuente dice que la convocatoria está abierta todo el año y otra que el presupuesto es de 303 millones, sin fecha de cierre. Hay que leer la convocatoria y las bases en enisa.es antes de decidir (pendiente).

### 3.2 CDTI y NEOTEC

NEOTEC es una ayuda a fondo perdido del CDTI para pequeñas empresas de base tecnológica con menos de tres años [R4]. La convocatoria de 2026, de 20,38 millones de euros, admitió solicitudes del 14 de abril al 14 de mayo de 2026 y figura como cerrada [R4]. Según fuentes secundarias, cubre hasta el 70 % del presupuesto, con un tope de 250.000 euros por beneficiario, y una fuente afirma que la convocatoria de 2026 elevó el porcentaje al 85 % con topes de 250.000 y 325.000 euros [R4]. Esa contradicción hay que leerla en la convocatoria del CDTI. Según una fuente, la misma convocatoria exige un capital social mínimo de 20.000 euros [R4], que no encaja con la SL de un euro de la sección 2.1. Es el dato más importante de esta sección, porque decide la forma y el capital de la sociedad si se quiere optar a NEOTEC. La fecha de la siguiente convocatoria es desconocida (NV). Otras líneas del CDTI, como la Línea Directa de Innovación o el préstamo de innovación, no se han investigado (pendiente).

### 3.3 Unión Europea

El EIC Accelerator 2026 tenía seis fechas de corte, el 7 de enero, el 4 de marzo, el 6 de mayo, el 8 de julio, el 2 de septiembre y el 4 de noviembre [R7]. Todas han pasado. Fuentes secundarias describen la oferta como una subvención de hasta 2,5 millones de euros para trabajos de madurez tecnológica de nivel 6 a 8, con una participación de capital de 1 a 10 millones [R8, R9]. Ese perfil parece de tecnología profunda y el nivel de madurez de Kanten no está verificado (NV), así que es poco probable que encaje. Los programas de 2027 no se han leído (pendiente). EIT Jumpstarter anunció una convocatoria 2026 con hasta 240.000 euros para startups emergentes [R21], sin fecha de cierre verificada.

### 3.4 Kit Digital como canal de ventas

El programa Kit Digital ayuda a pymes a digitalizarse con bonos, y el plan lo contempla como posible canal de ventas. Según fuentes secundarias, la primera convocatoria, dirigida a empresas de 10 a menos de 50 empleados, cerró en 2025, y los ciclos III y IV cerraron el 31 de octubre de 2025 [R10]. En 2026 hay una resolución de Red.es para el segmento III, de cero a menos de tres empleados, y una orden de 2026 que obliga a reinvertir los remanentes en el propio programa [R10, R11]. Ninguna búsqueda confirmó una convocatoria abierta para empresas de 10 a 49 empleados, ni el estado del programa Acelera pyme ni la figura de los agentes digitalizadores (pendiente). Como canal, el programa no puede contar en el plan de ingresos mientras no haya una convocatoria confirmada en red.es.

### 3.5 Incubadoras y aceleradoras

La oferta encontrada es amplia, pero casi todo tiene fechas de convocatoria que no se han verificado, y ninguna condición económica se ha leído. La Nave, en Madrid, convoca un programa de incubación 2026-2027 para emprendedores individuales y equipos de hasta cuatro personas [R22]. Su programa Scale-Up, en cambio, exige producto en el mercado y clientes reales, y no es un programa de fase previa a la semilla [R23]. La Comunidad de Madrid abrió en enero de 2026 plazos para su programa de aceleración y escalado y para el de innovación abierta, con proyectos piloto [R24]. INCIBE Emprende, con Wayra, busca startups de ciberseguridad con programas de tres meses [R25], y Kanten no entra de lleno en ese campo, aunque sí en la seguridad de la evidencia. Tetuán Valley, 28DIGITAL y Founder Institute tienen convocatorias sin año verificado [R26, R27, R28]. El coste y la cesión de participaciones de cada programa son (NV) y hay que preguntarlos antes de aceptar cualquiera.

### 3.6 Financiación privada

No se investigó capital riesgo, business angels ni crowdfunding (pendiente). El dato del repositorio que condiciona cualquier ronda es que la propiedad de la marca, del código y del dominio debe quedar en la sociedad antes de la negociación.

## 4. Propiedad intelectual

### 4.1 El nombre Kanten y las submarcas

No se ha comprobado la disponibilidad de Kanten ni de Kanten Ops en ningún registro. Las bases oficiales no se pudieron abrir: el Localizador de marcas de la OEPM, eSearch plus de la EUIPO, TMview y la base de marcas de la OMPI. Un intento anterior de TMview fue rechazado por el cortafuegos y la OMPI exige un captcha (repositorio, `docs/marca/BUSQUEDA_PRELIMINAR_MARCA.md`). Una búsqueda web de esta sesión en la EUIPO no devolvió ningún registro que contenga Kanten, pero eso no demuestra nada, porque la búsqueda no consultó la base (R, sin valor probatorio). El resultado es que la disponibilidad es desconocida. No es que el nombre esté libre ni que esté ocupado.

Las coincidencias que el repositorio ya recoge son las que hay que comprobar con prioridad. Kantan Software, de gestión de calidad y con venta en España, es un riesgo alto a priori por diferir en una vocal y coincidir en sector y mercado. Kantar, de investigación de mercados y analítica, difiere en una letra y podría cubrir las clases 35 y 42. Kantata, Kanta y KantanAI/KantanMT son de riesgo medio. Existe además una marca de moda Kanten en París desde 2013, una empresa china Chengdu Kanten Technology con solicitudes de 2023 y una palabra japonesa de agar, todas de fuente secundaria (R, `docs/marca/BUSQUEDA_PRELIMINAR_MARCA.md`). Las submarcas Flow, Pulse y Veritas son términos comunes en software, lo que sugiere que estarán muy registrados (NV).

Respecto a los dominios, kantenops.com está registrado desde el 15 de noviembre de 2026 y kanten.com desde 1996, con titular desconocido. kanten-ops.com no constaba como registrado. Los demás no se comprobaron (pendiente). El repositorio ya recomienda no registrar submarcas ni dominios adicionales a ciegas, y no solicitar la marca antes del informe de anterioridades.

### 4.2 Qué conviene proteger

La marca denominativa KANTEN, y KANTEN OPS como nombre de empresa, es la primera protección que conviene valorar. El repositorio propone las clases 9, 35 y 42 como núcleo, la 45 solo si se activa la línea de seguridad, y revisar las clases 37 y 38 (repositorio, `docs/marca/BRIEF_AGENTE_PROPIEDAD_INDUSTRIAL.md`). El coste y las tasas no se han leído (pendiente). La titularidad debe ser de la sociedad, y una solicitud a título personal obliga a cederla después.

El código tiene protección por derechos de autor desde su creación. La inscripción en el Registro de la Propiedad Intelectual es voluntaria y sirve como prueba de la fecha y de la autoría. Exige depositar el código fuente completo y un ejecutable, con una memoria, y declarar si la obra se generó total o parcialmente con inteligencia artificial [R29, R30]. La tasa no consta en las fuentes (pendiente). Esta exigencia tiene relevancia para Kanten, porque el repositorio reconoce que el código se escribe con agentes de IA bajo revisión humana, y la titularidad de ese código está pendiente de dictamen (dossier, M9). La decisión sobre qué parte del código se registra y en qué momento es del abogado.

El modelo de datos del libro y el esquema son trabajo intelectual, pero su protección como base de datos o como obra no se ha investigado (pendiente), y no debe darse por hecha.

Sobre la patentabilidad del método, las fuentes de la OEPM indican que un programa de ordenador reivindicado como tal no es una invención patentable, pero una invención que lo use puede serlo si tiene un efecto técnico adicional, por ejemplo al controlar un proceso industrial o al cifrar comunicaciones. Las reivindicaciones deben incluir las características necesarias para producir ese efecto técnico, y los métodos económicos o matemáticos sin efecto técnico no son patentables [R31, R32]. El libro con cadena SHA-256 y árbol de Merkle, que se sella con una autoridad externa, tiene una parte técnica y una parte de reglas de negocio. Un agente de patentes debe decidir si una reivindicación centrada en la lectura de la placa y en el cifrado de la comunicación tiene carácter técnico (NV). Hay una regla que hay que guardar: publicar el método antes de presentar la solicitud puede impedir la patente, y esto también debe confirmarlo el agente (NV). Un estudio de patentabilidad cuesta dinero y no es prioritario mientras la marca y el código no estén protegidos.

## 5. Seguros

Conviene que un proveedor de software que da servicio a empresas tenga, como mínimo, una responsabilidad civil de explotación, una responsabilidad profesional que cubra errores y omisiones, un seguro de ciberriesgos y, si vende o presta hardware, una cobertura de producto y de daños a equipos propios. Las fuentes encontradas lo confirman en lo general. Mapfre ofrece un seguro de ciberriesgos dirigido a autónomos y pymes con domicilio social en España que tengan niveles adecuados de seguridad, con responsabilidad civil por violación de la privacidad y responsabilidad multimedia [R33]. Santander cubre la pérdida de beneficios por fallos informáticos derivados de un ciberataque y la restauración de software y datos [R34]. Zurich describe su responsabilidad civil como cobertura de indemnizaciones por errores u omisiones profesionales con culpa o negligencia, según las condiciones de la póliza [R35]. Hiscox advierte de que los términos imprecisos pueden dejar huecos de protección, y llama indemnización profesional a lo que aquí se llama error y omisión [R36]. INCIBE recomienda revisar la norma ISO/IEC 27102 sobre seguros cibernéticos antes de contratar [R37].

La búsqueda no encontró ninguna póliza de errores y omisiones concreta para desarrolladores de software en España, y tampoco precios (pendiente). Lo razonable es pedir ofertas a un corredor especializado en tecnología, con la lista de exclusiones que importan: los datos personales, el fallo del software, las lesiones y la negligencia grave. El dossier de abogados señala que una exclusión contractual puede no cubrir lesiones ni negligencia grave (NV). El seguro se pide cuando exista la sociedad, y debe estar contratado antes del piloto con datos reales, como exige el plan (aprobación 13 y dossier, M12). Esta nota no recomienda ninguna aseguradora.

## 6. Certificaciones

Tres certificaciones aparecen en los documentos del repositorio y las tres tienen plazos y costes de fuentes comerciales. El coste se da con su fuente, que no es neutral, porque los proveedores de software de cumplimiento venden la preparación.

| Certificación | Quién la pide | Coste de primer año (R) | Plazo (R) | Lectura para Kanten |
|---|---|---|---|---|
| ISO/IEC 27001 | Clientes privados grandes y algunas licitaciones (NV) | 10.500 a 21.000 euros en una pyme de 10 a 25 empleados, según Factorial [R38]; de 15.000 a 40.000 euros según Legiscope [R39] | 6 a 12 meses con madurez media, y de 12 a 18 meses partiendo de cero [R40, R39] | Certificar solo producción y datos de clientes puede reducir el alcance. El mantenimiento anual cuesta entre el 15 y el 25 % del primer año [R38] |
| Esquema Nacional de Seguridad (ENS, Real Decreto 311/2022) | Contratos con el sector público | Sin cifra verificada (NV) | Sin cifra verificada (NV) | Categorías básica, media y alta. La básica se declara con autoevaluación. La media y la alta exigen auditoría formal de una entidad certificadora [R18, R41]. La categoría de un SaaS no está verificada, y las fuentes comerciales la sitúan con frecuencia en media [R19, R42] |
| SOC 2 (Tipo I y Tipo II) | Clientes de Estados Unidos (NV) | Tipo I entre 12.000 y 40.000 dólares; Tipo II entre 15.000 y 75.000 dólares, según guías comerciales que varían mucho [R43, R44] | Tipo I de 2 a 6 meses; Tipo II de 6 a 15 meses, con un periodo de observación de 3 a 12 meses [R43, R44] | Sin demanda identificada en los pilotos previstos de España y la UE |

La lectura que se propone es la del plan: ninguna certificación antes del piloto. Si un primer cliente privado exige una, ISO 27001 es, según una práctica del sector que no se ha verificado (NV), la más pedida en Europa, y se decide con su presupuesto y su calendario. El ENS solo tiene sentido si Kanten concurre a licitaciones públicas, y entonces hay que leer el Real Decreto 311/2022 y la guía CCN-STIC-808 (pendiente). SOC 2 no está justificado mientras no exista un cliente en Estados Unidos. El plan ya lo sitúa en la fase «después».

## 7. Operaciones

### 7.1 Incidentes y brechas de seguridad

El artículo 33 del RGPD obliga al responsable a notificar a la autoridad de control una violación de seguridad en un plazo general de 72 horas, y obliga al encargado a avisar al responsable sin dilación indebida [R, dossier de abogados, leído en EUR-Lex el 25 de noviembre]. Kanten es encargada del tratamiento en el modelo de datos del repositorio (`docs/descubrimiento/K_modelos_de_propiedad.md`, sección 5), de modo que su aviso al cliente debe ser inmediato y su plazo contractual debe ser compatible con las 72 horas. El plan fija un aviso al cliente en menos de 24 horas.

Además, el Reglamento de Ciberresiliencia, en su artículo 14, obliga desde el 11 de septiembre de 2026 a los fabricantes a notificar en 24 horas una vulnerabilidad activamente explotada o un incidente grave que afecte a productos con elementos digitales, con un informe más detallado a las 72 horas y un informe final en un plazo de 14 días o de un mes según el caso [R45, R46]. Las fuentes consultadas son comentarios de despachos, de la Comisión y de ENISA. El texto oficial del artículo no se ha leído (pendiente). No se sabe si la aplicación móvil, la PWA con su backend o la placa son productos con elementos digitales en el sentido del reglamento, y esa es la pregunta E5 del dossier. Mientras tanto, conviene escribir un procedimiento que cumpla los dos plazos, el de 24 horas para la alerta y el de 72 horas para la notificación completa, sin esperar a la respuesta de la pregunta.

### 7.2 Copias, disponibilidad y niveles de servicio

El repositorio supone que el proveedor de base de datos es Supabase en plan Pro. Según la página de precios que recoge una búsqueda, el plan Pro cuesta 25 dólares al mes y hace copias diarias con retención de siete días [R20]. La recuperación a un instante (PITR) aparece como un complemento de pago por periodo de retención, aunque las fuentes no coinciden sobre su precio ni sobre el plan en el que se incluye [R20]. El SLA de disponibilidad del 99,9 % aparece asociado al plan Enterprise, y no al Pro [R20]. Esto tiene una consecuencia de diseño: el contrato con clientes debe describir objetivos de disponibilidad y no garantizar un porcentaje, hasta que el plan cambie o se verifique lo contrario en la página oficial. El plan ya prevé un volcado cifrado a otro proveedor de la Unión Europea, con clave en poder de dos personas, y ese volcado es lo que cubre la retención de cuatro años del registro de jornada (plan, sección 4.6). El destino del volcado sigue pendiente.

### 7.3 Soporte, severidad y comunicación de incidentes

No se encontró una guía de soporte para pymes de software en 2026, así que los ejemplos son de empresas concretas. Un proveedor de software de atención al cliente publica un plan Pro con primera respuesta de 45 minutos para incidencias urgentes, 2 horas para las altas, 4 horas para las medias y 8 horas para las bajas [R47]. Zendesk se compromete a publicar en su página de estado en un plazo de 15 minutos desde la apertura de un incidente [R48]. PagerDuty recomienda hacer un postmortem una vez resuelto el incidente, y una guía de inactividad recomienda que la página de estado viva fuera de la infraestructura del producto [R49, R50]. Con estos datos, la propuesta de diseño es sencilla. Tres niveles de severidad, un horario de atención que se fije en el contrato, una página de estado en infraestructura independiente, postmortems sin culpables y una regla fija: la alerta de L6 es un apoyo y no un sistema de alarma, de modo que el procedimiento de soporte no puede prometer una respuesta de emergencia. Los tiempos de respuesta concretos son una decisión del propietario, sin dato de referencia verificado (NV).

### 7.4 Observabilidad y atención al cliente

La monitorización de errores se decidió en el catálogo de reutilización, con Sentry y filtros de privacidad (`docs/descubrimiento/CATALOGO_REUTILIZACION.md`). No se investigó en esta nota la atención al cliente, la gestión de tickets ni la observabilidad de producción (pendiente).

## 8. Contabilidad y fiscalidad

### 8.1 IVA de los servicios de software

La regla general para un servicio de software vendido a una empresa de otro Estado miembro, según una fuente secundaria, es que el servicio tributa en el Estado donde está establecido el cliente, y que el cliente declara e ingresa el IVA por inversión del sujeto pasivo. El umbral de 10.000 euros no se aplica a esas operaciones [R51]. Los artículos 69 y 70 de la Ley 37/1992 no se han leído (pendiente), y la fuente no confirma la clasificación de un SaaS concreto. La prestación a consumidores finales de otros Estados sí tiene un umbral de 10.000 euros, por encima del cual tributa en el Estado de consumo, con el régimen de ventanilla única como opción [R51]. Como el modelo de Kanten es B2B, esa regla importa poco en el arranque.

### 8.2 IVA de las ventas de hardware dentro de la Unión

Las entregas intracomunitarias de bienes están exentas en España si se cumplen tres condiciones: que el transporte se haga efectivamente, que el cliente tenga un NIF-IVA válido y que la operación se declare en el modelo 349 [R52, R53]. El modelo 349 se presenta de forma trimestral entre el 1 y el 20 de abril, julio y octubre, y en enero para el último trimestre [R52]. Las fuentes no coinciden en el umbral que determina la periodicidad: una cita 15.000 euros para las entregas exentas y otra 50.000 euros para entregas y servicios combinados [R52, R53]. La verificación del NIF-IVA del cliente en el sistema VIES no se ha investigado (pendiente). Si Kanten vende placas a empresas de otros países de la Unión, hay que confirmarlo con la gestoría antes de la primera venta.

### 8.3 VeriFactu

El Real Decreto-ley 15/2025, de 2 de diciembre, aplazó un año las obligaciones de VeriFactu, según fuentes secundarias. Quedaron fijadas en el 1 de enero de 2027 para los contribuyentes del Impuesto sobre Sociedades y el 1 de julio de 2027 para el resto [R54, R55]. Una fuente periodística describe el criterio por volumen de facturación, con un límite de seis millones de euros, en lugar de por la condición de contribuyente del Impuesto sobre Sociedades, de modo que hay que leer el texto (BOE-A-2025-24446 según las fuentes, pendiente). Según las mismas fuentes, la AEAT pondrá a disposición un servicio de recepción de registros en el plazo de nueve meses [R54]. Como la sociedad recién constituida tributaría en el Impuesto sobre Sociedades, la fecha que le afecta es la de 2027. Qué fecha aplica al primer ejercicio de la sociedad es una pregunta para la gestoría (pendiente).

### 8.4 Facturación electrónica

La obligación de facturación electrónica entre empresas, que las fuentes del sector sitúan en la Ley 18/2022 (NV), y su calendario no se han leído en esta sesión (pendiente). El plan la incluye entre los requisitos antes del primer cliente de pago, y lo que sí importa es que el programa de facturación debe cumplir VeriFactu y la obligación de facturación electrónica en la fecha que fije la norma. Sobre esto no hay otra decisión que tomar ahora que la elección de la gestoría, que el repositorio ya señala como urgente (`docs/descubrimiento/CATALOGO_REUTILIZACION.md`, sección 6).

## 9. Qué decidir y en qué orden (consejo)

El orden responde a dos restricciones: el propietario no puede pagar servicios hasta el 15 de diciembre de 2026, y ninguna pieza de producción puede grabarse sin entidad, dominio y custodia. Las decisiones no se toman todas a la vez, y varias dependen de un dato que aún no se ha leído en fuente oficial.

Primero, hasta el 15 de diciembre y sin coste. El propietario debería permitir en la red de la sesión los dominios oficiales necesarios (boe.es, enisa.es, cdti.es, red.es, oepm.es, euipo.europa.eu, tmdn.org, wipo.int, aepd.es, agenciatributaria.gob.es y ccn-cert.cni.es). Sin esa autorización, la lectura la hace el propietario desde su equipo, con la lista de la sección 10. Antes de cualquier otra decisión conviene confirmar quién registró kantenops.com, porque el dominio condiciona el nombre y el lote de placas. Durante el mismo periodo se puede preparar el encargo a un abogado mercantil y a una gestoría, sin firmarlo.

Segundo, decidir la forma y el capital. La recomendación de trabajo, pendiente del abogado mercantil, es una sociedad limitada, porque es la forma que encaja con la titularidad de la marca, del dominio, del código y de los contratos, y con la certificación de empresa emergente y el préstamo de ENISA. La cifra de capital es la decisión más delicada. Un euro es legal según la fuente, pero exige reserva legal hasta 3.000 euros y deja a la sociedad expuesta a la disolución por pérdidas. El capital de 20.000 euros que pide NEOTEC es otra variable, y el propietario debe saber que elegir un capital cambia qué ayudas se pueden pedir. Si se quiere NEOTEC, hay que leer la próxima convocatoria antes de fijar el capital.

Tercero, constituir la sociedad después del 15 de diciembre, si el propietario lo decide y lo paga. Con la sociedad constituida se pueden firmar los contratos de piloto, registrar el dominio a su nombre, pedir la certificación de empresa emergente, que resuelve en tres meses con silencio positivo, y solicitar ofertas de seguro a un corredor.

Cuarto, antes de grabar placas de producción (aprobación 10). Dominio registrado a nombre de la sociedad, con segundo administrador. Política de custodia de claves por escrito, validada por el abogado. Y, si el propietario quiere protegerla, una solicitud de marca solo después del informe de anterioridades, nunca antes. Una solicitud de marca tiene tasas que no se han leído y un informe profesional que cuesta dinero, de modo que su momento depende de la caja del propietario.

Quinto, antes del piloto con datos reales (aprobación 13). Seguros contratados con su lista de exclusiones revisada. Gestoría confirmada para VeriFactu y para la facturación. Procedimiento de incidentes con dos plazos, de 24 horas para la alerta al cliente y de 72 horas para la notificación completa. Y un contrato de piloto que describa objetivos de disponibilidad y no un SLA del 99,9 %, mientras el plan de base de datos sea Pro.

Sexto, después del piloto. Certificación ISO 27001 si un cliente la pide y su presupuesto cabe en el plan de negocio. ENS solo con una licitación pública concreta. SOC 2 solo con un cliente de Estados Unidos. Revisión de las convocatorias de 2027 de NEOTEC, de ENISA, del EIC y de Kit Digital, con la decisión de postular o no.

Las decisiones que tiene que tomar el propietario son estas, en este orden: confirmar el registro de kantenops.com; decidir la forma jurídica y el capital, con el abogado; decidir si paga la constitución después del 15 de diciembre; decidir si se busca NEOTEC y, si es así, qué capital; y decidir cuándo se encarga el informe de anterioridades de la marca. Las demás son consecuencias de estas.

## 10. Lo que queda por leer (pendiente de lectura el 30 de noviembre de 2026)

| Fuente oficial | Qué leer | Qué confirmar |
|---|---|---|
| boe.es, Ley 28/2022 y Orden PCM/825/2023 | Texto consolidado, artículos 3 y 6, requisitos y ventajas de la certificación | Antigüedad, cuentas del primer ejercicio, beneficios fiscales |
| boe.es, Ley 18/2022 | Capital social, reserva legal, constitución telemática | Reserva legal, cifra de capital, documentos |
| boe.es, Ley 37/1992 (IVA) | Artículos 69, 70, 25 y 84 | Lugar de prestación de servicios electrónicos B2B, entregas intracomunitarias |
| boe.es, Real Decreto-ley 15/2025 (BOE-A-2025-24446) | Disposiciones sobre VeriFactu | Criterio de contribuyentes y fechas |
| boe.es, Real Decreto 311/2022 (ENS) | Categorías y obligaciones de proveedores | Categoría de un SaaS y certificación |
| ccn-cert.cni.es, CCN-STIC-808 | Procedimiento de verificación | Entidades certificadoras y coste |
| eur-lex.europa.eu, Reglamento (UE) 2024/2847, artículo 14 | Plazos de notificación y ámbito de aplicación | Si la PWA o la placa son productos con elementos digitales |
| enisa.es | Certificación de empresa emergente y préstamo Jóvenes Emprendedores | Convocatoria vigente, importes, tipo de interés, plazo |
| cdti.es | Convocatoria NEOTEC 2026 y bases | Porcentaje de ayuda, capital mínimo, próxima convocatoria |
| red.es y kitdigital.red.es | Convocatorias de 2026 y estado de Acelera pyme | Si hay un segmento abierto para 10 a 49 empleados |
| oepm.es, euipo.europa.eu, tmdn.org, wipo.int | Búsqueda de KANTEN, KANTEN OPS y submarcas en clases 9, 35, 37, 38, 42 y 45 | Riesgo de cada coincidencia y tasas |
| RDAP de kantenops.com, kanten-ops.com y dominios .es | Titular, fecha y estado | Propietario de kantenops.com |
| agenciatributaria.gob.es | Modelo 349, VeriFactu y umbrales de IVA | Umbral vigente de declaración y calendario |
| aepd.es | Guía de brechas y notificación | Procedimiento de notificación y plazos |
| Seguridad Social | Tabla de cuotas de autónomos de 2026 | Cuota mínima y tarifa plana |

Además quedan sin investigar el capital riesgo, los business angels, la atención al cliente, la observabilidad, el VIES y la facturación electrónica entre empresas. Las fuentes del ecosistema emprendedor (incubadoras, EIT, 28DIGITAL) necesitan leer sus condiciones económicas en su propia web.

## 11. Preguntas abiertas para el propietario

1. Confirmar lo que consta en el registro de decisiones (D-006): que registró kantenops.com el 15 de noviembre de 2026 en Bluehost, y corregir el DNS que Vercel ve mal configurado. Si no lo registró él, indicar quién lo hizo.
2. Autorizar en la red de la sesión los dominios oficiales de la sección 10, o indicar que la lectura la hará él.
3. Elegir la forma jurídica y el capital con el abogado mercantil.
4. Decidir si constituye la sociedad después del 15 de diciembre de 2026 y con qué fondos, dado que ENISA exige que los socios aporten el 50 % del préstamo en fondos propios.
5. Decidir si busca NEOTEC, que exige un capital de 20.000 euros según una fuente, y en qué momento.
6. Decidir cuándo encargar el informe de anterioridades de la marca y qué clases proteger.
7. Confirmar que la pregunta sobre el Reglamento de Ciberresiliencia (dossier de abogados, E5) entra en el encargo al abogado de producto.
8. Confirmar que el plan de base de datos sigue siendo Pro, porque condiciona el SLA que se puede prometer.

## Fuentes consultadas

Las fuentes marcadas como R se leyeron como resultados de búsqueda o como páginas de terceros. Ninguna se abrió en su versión oficial esta sesión.

R1. Ley 28/2022 y Orden PCM/825/2023: https://www.boe.es/eli/es/o/2023/07/20/pcm825 (enlace de resultado de búsqueda). Guía de criterios: https://assets.kpmg.com/content/dam/kpmg/es/pdf/2023/07/tax-alert-criterios-procedimientos-acreditar-empresas-emergentes.pdf
R2. Certificación de empresas emergentes, requisitos y plazo: https://plataformapyme.es/en-us/creacion/certificaciones/Pages/enisa-startupm.aspx
R3. Comunicado del Ministerio para la Transformación Digital, 24 de junio de 2026: https://digital.gob.es/content/dam/portal-mtdfp/comunicacion/comunicacion_sedia/2026/2026-06-24/260624NPForoEmpresasEmergentes.pdf
R4. Convocatoria NEOTEC 2026: https://www.cdti.es/en/noticias/cdti-innovacion-convocatoria-neotec-2026-subvencion-ebts-empresas-tecnologia y https://www.cdti.es/sites/default/files/2026-04/convocatoria_neotec_2026.pdf
R5. Préstamo ENISA 2026: https://ecosistemastartup.com/prestamo-enisa-2026-hasta-15me-sin-ceder-equity/
R6. Convocatoria ENISA Jóvenes Emprendedores 2026: https://ecosistemastartup.com/convocatorias/enisa-jovenes-empredendores-2026
R7. Fechas de corte del EIC Accelerator 2026: https://eic.ec.europa.eu/clone-get-funding_en
R8. Oferta del EIC Accelerator 2026: https://opportunitiesforyouth.org/2025/11/26/apply-now-eic-accelerator-2026-grants-up-to-e2-5m-and-equity-up-to-e10m-for-deep-tech-startups
R9. Estructura de capital del EIC Accelerator 2026: https://www.fundingprogrammesportal.gov.cy/en/call/eic-accelerator-2026-short-application-en-2025/
R10. Kit Digital, cierre de convocatorias y convocatoria de 2026: https://www.red.es/sites/redes/files/media/documents/Convocatorias%20Ayudas%20y%20Subvenciones2026-T1.pdf y https://finantresnoticias.com/negocios-y-autonomos/kit-digital-2026-procesos-ia-y-ciberseguridad-ganan-peso/
R11. Orden TDF/39/2026 sobre remanentes: https://www.lawandtrends.com/noticias/derecho-de-las-tics/la-orden-tdf-39-2026-abre-la-puerta-a-nuevas-ayudas-del-kit-digital-1.html
R12. Constitución de sociedades y costes: https://www.legalitas.com/actualidad/gastos-constitucion-sl y https://getquipu.com/blog/cuanto-cuesta-crear-sl/
R13. Registros y notariado, actualización de 30 de marzo de 2026: https://administracion.gob.es/pag_Home/ca/Tu-espacio-europeo/derechos-obligaciones/empresas/inicio-gestion-cierre/registro-cambio-cierre/registros-notariado.html
R14. Capital de un euro y reserva legal: https://www.garrigues.com/es_ES/noticia/publicada-boe-reforma-reduce-3000-euros-1-euro-capital-minimo-constituir-sociedad y https://www.cuatrecasas.com/es/spain/articulo/espana-ley-crea-y-crece-medidas-societarias
R15. Gastos de constitución de una SL, fuente de gestoría no identificada con certeza: https://www.lawandtrends.com/noticias/empresa/los-gastos-de-constitucion-de-una-sl-y-cuanto-cuesta-crear-una-sociedad-limitada-1.html
R16. Cuotas de autónomos 2026: https://www.wolterskluwer.com/es-es/expert-insights/cuotas-autonomos-2026 y https://www.infoautonomos.com/seguridad-social/tarifa-plana-autonomos/
R17. Enlace de ayuda de tarifa plana y tramos: https://declarando.es/blog/nuevo-sistema-cotizacion-autonomos-claves
R18. Proceso de certificación de conformidad con el ENS, BSI: https://www.bsigroup.com/siteassets/pdf/es-es/products-and-services/es-as-scert-govn-pp1926-proceso-de-certificacion-de-conformidad-con-el-esquema-nacional-de-seguridad-0026.pdf
R19. Ejemplo de certificado ENS de categoría media, INCIBE: https://www.incibe.es/sites/default/files/Certificado_RD_311_2022_ENS_MEDIA_INC.pdf
R20. Precios y copias de Supabase: https://supabase.com/pricing.md y https://supabase.com/docs/pricing
R21. EIT Jumpstarter 2026: https://elreferente.es/?p=202917
R22. La Nave, programa de incubación 2026-2027: https://elreferente.es/convocatoria/la-nave-lanza-su-convocatoria-del-programa-de-incubacion-para-convertir-diez-proyectos-en-negocios-preparados-para-salir-al-mercado/
R23. Madrid Scale-Up: https://ecosistemastartup.com/madrid-lanza-scale-up-cinco-plazas-para-startups-con-traccion/
R24. Comunidad de Madrid, programas de aceleración e innovación abierta: https://www.comunidad.madrid/file/508886/download
R25. INCIBE Emprende con Wayra: https://elreferente.es/ecosistema/incibe-emprende-by-wayra-busca-startups-de-ciberseguridad-en-su-nueva-convocatoria/
R26. Tetuán Valley, Startup School: https://elreferente.es/?p=10068
R27. 28DIGITAL, Venture Incubation Program: https://elreferente.es/?p=204508
R28. Founder Institute, Barcelona: https://fi.co/insight/build-a-startup-with-barcelona-s-top-investors-and-advisors-fi-barcelona-applications-open-now
R29. Registro de la Propiedad Intelectual y software: https://www.uc3m.es/uc3m/media/uc3m/doc/archivo/doc_guia-sobre-la-proteccion-del-software-/guia-sobre-proteccion-del-software-y-bases-de-datos.pdf
R30. Inscripción de programas de ordenador en Madrid: https://sede.comunidad.madrid/inscripciones-registro/inscrip-derechos-propiedad-intelectual
R31. Invenciones implementadas por ordenador, OEPM: https://www.oepm.es/export/sites/portal/comun/documentos_relacionados/PDF/Invenciones_Implementadas_por_Ordenador.pdf
R32. Directrices de examen de patentes, parte G, OEPM, marzo de 2023: https://www.oepm.es/export/sites/portal/comun/documentos_relacionados/PDF/Parte-G_Directrices-Patentes_Marzo-2023.pdf
R33. Mapfre, seguro de ciberriesgos: https://www.mapfre.es/empresas/seguro-ciberriesgos/
R34. Santander, ciberseguro: https://www.bancosantander.es/empresas/seguros/ciberseguro
R35. Zurich, responsabilidad civil y ciberprotección: https://www.zurich.es/seguros-empresas/pymes/ciberproteccion
R36. Hiscox, informe de infraseguro: https://www.hiscox.es/sites/spain/files/2025-11/HSX365%20%E2%80%93%202025%20Underinsurance%20Report%20FINAL_ES.pdf
R37. INCIBE, riesgo ciber en pymes y autónomos: https://www.incibe.es/empresas/blog/el-riesgo-ciber-maxima-prioridad-pymes-y-autonomos
R38. Factorial, coste de ISO 27001 en España: https://factorial.es/blog/?p=199913
R39. Legiscope, ISO 27001 y RGPD en España: https://www.legiscope.com/blog/iso-27001-rgpd-empresas-espana.html
R40. TÜV, guía de ISO 27001: https://www.tuv.com/prensa/es/noticias/iso-27001-guia-completa-certificacion-seguridad-informacion.html
R41. Legiscope, guía del ENS: https://www.legiscope.com/blog/esquema-nacional-seguridad-ens-guia.html (categorías y auditoría de media y alta, según resultado de búsqueda)
R42. Hard2bit, ENS para SaaS: https://hard2bit.com/blog/ens-para-saas-cuando-necesitas-nivel-medio/
R43. Scrut, coste de SOC 2 en 2026: https://www.scrut.io/soc-2/cost-of-soc-2-audit
R44. Soc2auditors y ComplyJet, guías de SOC 2 para startups: https://soc2auditors.org/insights/soc-2-compliance-for-startups/ y https://www.complyjet.com/blog/soc-2-for-startups
R45. Comisión Europea, notificación del Reglamento de Ciberresiliencia: https://digital-strategy.ec.europa.eu/en/policies/cra-reporting
R46. ENISA, hoja informativa de la plataforma de notificación: https://www.enisa.europa.eu/sites/default/files/2026-07/ENISA_CRA_SRP_Factsheet_v1.0_0.pdf
R47. Wati, soporte del plan Pro: https://support.wati.io/es/articles/11462989-entendiendo-el-soporte-para-el-plan-pro-estandar
R48. Zendesk, páginas de estado: https://support.zendesk.com/hc/es/articles/4408838871322
R49. PagerDuty, gestión de inactividad de SaaS: https://www.pagerduty.com/resources/learn/how-to-handle-saas-downtime/
R50. PayPro Global, guía de inactividad de SaaS: https://payproglobal.com/es/guias/gestionar-la-inactividad-de-saas/
R51. Servicios electrónicos y reglas de IVA para SaaS: https://emprendedores.es/gestion/finanzas-y-legal/problema-iva-servicios-prestados-via-electronica y https://sede.agenciatributaria.gob.es/Sede/iva/iva-comercio-electronico/iva-telecomunicaciones-servicios-electronicos.html (enlace de resultado de búsqueda, no leído)
R52. AEAT, manual de IVA, modelo 349: https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/manual-iva-2025/capitulo-09-declaraciones-informativas-iva-379/declaracion-recapitulativa-operac-intracomunitarias-modelo-349/contenido-modelo-349.html
R53. Yousign, operaciones intracomunitarias: https://yousign.com/es-es/blog/operaciones-intracomunitarias-en-espana
R54. RSM, aplazamiento de VeriFactu hasta 2027: https://www.rsm.global/spain/sites/default/files/media/VeriFactu%20aplazado%20hasta%202027.pdf y https://www.notariosyregistradores.com/web/participa/noticias/prorrogado-el-sistema-verifactu-hasta-el-1-de-julio-de-2027/
R55. Legal Today, prórroga de VeriFactu: https://www.legaltoday.com/actualidad-juridica/noticias-de-derecho/nueva-prorroga-verifactu-no-sera-obligatorio-hasta-2027-para-sociedades-y-otros-contribuyentes-2025-12-04/

Fuentes del repositorio citadas: `docs/PLAN_FASE_1.md` (secciones 4.6, 7, 10 y 11), `docs/PLAN_NEGOCIO_Y_PRODUCTO.md` (sección 7), `docs/PREGUNTAS_PARA_ABOGADOS.md` (M1, M6, M9, M12, PI1 a PI3 y E5), `docs/descubrimiento/K_modelos_de_propiedad.md` (secciones 5, 6 y 8), `docs/descubrimiento/CATALOGO_REUTILIZACION.md` y `docs/marca/BUSQUEDA_PRELIMINAR_MARCA.md` y `docs/marca/BRIEF_AGENTE_PROPIEDAD_INDUSTRIAL.md`.
