# Ecosistema, canales e integraciones de OpskrOn en España

Fecha: 24 de noviembre de 2026. Analista de ecosistemas y canales B2B, solo lectura: no se tocó el repositorio ni se hicieron commits. Este informe no cita precios y no es asesoramiento jurídico.

Marcas de confianza. V significa leído en el texto oficial. En esta sesión solo se pudieron leer dos fuentes oficiales: el texto consolidado del BOE por su API de datos abiertos y el PDF de la Agencia Española de Protección de Datos. R significa fuente secundaria o resumen de buscador, y es la marca de casi todo lo que sigue sobre empresas y asociaciones. NV significa sin verificar. Las webs de los fabricantes, de las asociaciones y de casi todos los organismos no resuelven desde esta red, de modo que ninguna ficha de empresa lleva V.

## 0. Veredicto en cuatro frases

OpskrOn puede ser sólido apoyándose en otros, pero solo si se apoya en lo correcto y en el orden correcto. Lo imprescindible para ser creíble es pequeño: entregar evidencia que la gestoría laboral del cliente pueda cargar en su programa de nómina sin retrabajo, convivir con el sistema de recursos humanos que el cliente ya tiene y encajar con lo que dicen el Estatuto de los Trabajadores y la AEPD. Lo que hace crecer es un canal de confianza (asesorías laborales y patronales del sector) y un ecosistema de conectores que evite construir desde cero lo que ya existe, conforme a la regla de descubrimiento del proyecto. Lo que ningún tercero puede dar es la primera referencia: esa se gana con pilotos reales y con un abogado laboral que revise el paquete de evidencia.

## 1. Fichas por tipo de entidad

Cada fila es una entidad o un grupo homogéneo de entidades del mismo convenio. Relación: INT integración, CAN canal, SOC socio, CLI cliente tipo, INF influenciador, REG regulador, SUS sustituto o competidor parcial.

### 1.1 Nómina, recursos humanos y gestorías laborales

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| N01 | Wolters Kluwer a3 (a3innuva Nómina, a3asesor nom, a3HRgo) | Suite de nómina y gestión de despachos, con a3HRgo como control horario propio. Dispone de la API Conectia y del a3Marketplace de aplicaciones certificadas | Es el programa de nómina que más se cita para asesorías. Una integración certificada es la vía más creíble hacia sus clientes. El webinar de Wolters Kluwer con Sesame y con Woffu indica que a3innuva Nómina recoge datos de fichajes de esos productos | INT, CAN, SUS parcial | Solicitud de certificación como socio de aplicaciones del a3Marketplace. Documentación técnica pública de Conectia no hallada. Condiciones y coste de la API NV | R |
| N02 | Sage (Sage 200 Laboral, Sage Despachos Connected, Sage for Accountants) | Programas de nómina, presencia y recursos humanos para empresas y asesorías | Segundo gran ecosistema de asesorías según una guía del sector. Sage 200 Laboral incluye módulo de Presencia y los cursos mencionan importación externa. El formato no se detalla | INT, SUS parcial | Portal de socios del marketplace de Sage. Formatos de importación de fichajes e incidencias NV | R |
| N03 | Cegid (DiezNOM, Ekon Despachos, Meta4) | DiezNOM es nómina para asesorías, Ekon Despachos es el ERP de despacho y Meta4 se orienta a grandes corporaciones | Cegid dice que más de 12.000 asesorías en España usan sus soluciones, afirmación propia sin verificar. Meta4 es relevante solo para clientes grandes | INT | Formatos y API NV. Un agregador lista un conector de Meta4 | R |
| N04 | TeamSystem Nominasol | Programa de nómina citado en comparativas de 2026 junto a los anteriores, con versión gratuita según un medio | Muy extendido en despachos pequeños. Cualquier plantilla de exportación debería probarse también aquí | INT | Importación NV | R |
| N05 | Sistema RED y SILTRA (Tesorería General de la Seguridad Social) | Canal oficial de afiliación y cotización. SILTRA es la aplicación de escritorio que sustituye a Winsuite y exige certificado digital. Los profesionales autorizados (gestores, graduados sociales, abogados) actúan por terceros | Es el destino final de lo que produce la nómina. OpskrOn no se conecta a él, y debe decirlo así para no parecer un sistema de cotización | Sistema aguas abajo, sin integración | No aplica | R |
| N06 | Factorial | Plataforma de recursos humanos con nómina, API REST pública, webhooks y sandbox, mercado de integraciones y programa de certificación de socios. Tiene programas para asesorías, distribuidores y afiliados | Ejemplo del modelo a imitar y a la vez competidor parcial. Su API permite leer plantilla y ausencias del cliente que ya la usa, y escribir evidencia | INT, SUS, SOC | Registro como desarrollador en su programa de integraciones. Alcance de la API pública NV | R |
| N07 | Sesame HR | Control horario y recursos humanos. API pública v3 con módulos de fichajes, entradas de trabajo, empleados, ausencias y turnos, y webhooks. La API figura como complemento activable | Es el sustituto más probable en el cliente pequeño y a la vez un origen de datos de plantilla. No se ha hallado programa de socios | INT, SUS | Documentación de la API pública. Webhooks por panel o por endpoint. Lista de eventos de fichaje NV | R |
| N08 | Woffu | Control horario con API para usuarios, departamentos y solicitudes, e integraciones oficiales con a3 y Sage. Los dispositivos biométricos de fichaje recuperan datos por API | Mismo papel que Sesame. Su integración con a3innuva Nómina, anunciada por Wolters Kluwer, muestra que el camino a la nómina pasa por el programa del despacho | INT, SUS | Documentación de API con claves por cliente. Integración con Cegid no hallada | R |
| N09 | Kenjo, Personio, Bizneo HR | Plataformas de recursos humanos. Kenjo y Personio se orientan a pymes y medianas, Bizneo se cita como opción modular | Aparecen en los clientes que ya digitalizaron recursos humanos. No hay datos propios sobre sus API | INT, SUS | Un agregador lista conector de Kenjo. API de los otros dos NV | R |
| N10 | Jibble y Clockify | Aplicaciones de fichaje gratuitas o muy baratas. Jibble tiene artículos sobre control NFC | Fijan el suelo de percepción de valor de un fichaje genérico. Obligan a que L1 se justifique por la evidencia y no por el fichaje | SUS | Pruebas como cliente anónimo | R |
| N11 | CheckingPlan (Vodafone Business, desarrollado por 480) | Registro horario con tablets, terminales biométricos y QR, dirigido también a facility y field services | Es el competidor con mejor canal comercial para grandes cuentas. No se confirmó que soporte rondas con NFC | SUS, posible CAN invertido | Ficha comercial de Vodafone Business. Capacidades de ronda NV | R |
| N12 | Consejo General de Graduados Sociales y colegios | Corporación de los profesionales laborales que gestionan nóminas y representan a las empresas. Tiene convenios con proveedores de software jurídico laboral | Es el prescriptor natural de las asesorías laborales. Un acuerdo de formación o de difusión abre la puerta a los despachos | CAN, INF | Contacto institucional y colegios provinciales. Número de asesorías NV | R |
| N13 | Consejo General de Colegios de Gestores Administrativos | Corporación de gestores administrativos con colegios territoriales | Segundo colectivo de gestorías, con menos peso en laboral. Puerta secundaria | CAN | Contacto institucional | R |
| N14 | Apideck y agregadores similares | Interfaces unificadas de API de recursos humanos y contabilidad. Lista conectores de Kenjo, Meta4 y Woffu, y declara Sesame y a3innuva como no soportados | Podrían ahorrar integraciones sueltas, pero su cobertura de los productos clave es incompleta | INT técnica | Contrato con el agregador. Cobertura actual NV | R |

### 1.2 Prevención de riesgos, coordinación de actividades y documentación de contratas

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| P01 | Nalanda (con Dokify) | Plataforma de coordinación de actividades empresariales y de control de acceso ligado a documentación. Afirma más de 500 grandes empresas y 50.000 proveedores registrados, cifras propias | La documentación de contratas decide quién puede entrar a un centro. Presencia y accesos de OpskrOn (L1 y L5) se cruzan con ella | INT, SOC | Contacto comercial y de producto. API NV | R |
| P02 | CTAIMACAE | Herramienta SaaS de gestión documental de coordinación entre empresas y contratistas | Misma lógica que P01, con presencia en el sector de construcción e industria | INT | NV | R |
| P03 | e-coordina y Metacontratas | Plataformas de coordinación documental citadas solo en una comparativa escrita por un competidor | Existen, pero su alcance real no está verificado | INT | NV | R |
| P04 | ClickObra | Plataforma de coordinación y directorio de empresas de construcción, listada en el portal de datos abiertos | Pertinente solo si OpskrOn entra en construcción | INT | NV | R |
| P05 | Eurofins EcoGestor CAE | Software de cumplimiento del artículo 24 de la Ley de Prevención y del Real Decreto 171/2004 | Indica que la CAE se compra como cumplimiento documental, no como presencia | INT | NV | R |
| P06 | Servicios de prevención ajenos | Entidades acreditadas que prestan a las empresas las actividades preventivas. Marco en el Real Decreto 39/1997 | La guía de instalación de OpskrOn remite a un servicio de prevención que OpskrOn no tiene. También son prescriptores de proveedores | CAN, SOC | Acuerdo de colaboración. Nombres concretos no verificados | R |
| P07 | Fundación Laboral de la Construcción | Emite la Tarjeta Profesional de la Construcción, con QR y banda magnética, que acredita formación preventiva | Si OpskrOn entra en obra, esa tarjeta es la credencial que ya llevan los trabajadores. Uso real en accesos NV | INT, INF | Contacto institucional | R |
| P08 | Registro de Empresas Acreditadas | Registro de la autoridad laboral que acredita a contratistas y subcontratistas de obra. Válido en todo el territorio nacional y con datos de acceso público | Condición para subcontratar en obra y fuente pública para validar a una empresa | Dato público | Consulta autonómica | V, Ley 32/2006 art. 6 |

### 1.3 ERP, facility, limpieza y mantenimiento

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| F01 | Odoo | ERP con módulo para empresas de limpieza españolas: contratos por centro, planificación recurrente, fichaje QR geolocalizado, consumibles, incidencias y seguimiento de acuerdos de nivel de servicio | Prueba que el cliente de limpieza ya puede tener un ERP con fichaje QR. OpskrOn debe ser el registro de evidencia y no su duplicado | INT, SUS parcial | Mercado de aplicaciones y API del ERP. Cuota en limpieza NV | R |
| F02 | Holded | ERP orientado a pymes y a empresas de limpieza, con programa de socios para consultoras y certificación para asesorías | Doble papel: sistema del cliente y programa de partners | INT, CAN | Programa Solution Partners | R |
| F03 | Infraspeak, Fracttal, Limble, MaintainX, UpKeep, Fiix | Sistemas de mantenimiento con órdenes de trabajo móviles | Son lo que L3 tendría que adoptar, adaptar o integrar antes de construir. Su cuota en España no consta | INT, SUS | API de cada uno NV | R |
| F04 | eSPACE y eFACiLiTY | Software de gestión de instalaciones y de espacios de tipo CAFM | Más cercanos al cliente de facility integral | INT | NV | R |
| F05 | Synchroteam | Gestión de servicios de campo con seguimiento, programación y facturación | Referente de field service para L3 | INT, SUS | NV | R |
| F06 | ISS Iberia, Ferrovial y Acciona (servicios de facility) | Grandes operadores de facility management | Cliente tipo grande y también contratante de subcontratas pequeñas. Exigencias de seguridad de la información y de cumplimiento NV | CLI, INF | Compras corporativas | R |

### 1.4 Asociaciones, patronales, sindicatos, eventos y medios

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| A01 | ASPEL, Asociación Profesional de Empresas de Limpieza | Patronal de empresas de limpieza de edificios y locales. Firmó el I Convenio sectorial de limpieza, registrado y publicado en el BOE en 2013 | Es la puerta al primer segmento. Participa en la negociación colectiva, donde el artículo 34.9 del Estatuto sitúa la organización del registro de jornada | INF, CAN | Contacto con la secretaría de la asociación. Vigencia actual de ese convenio NV | V, firma del convenio; resto R |
| A02 | AFELIN, Asociaciones Federadas de Empresarios de Limpieza Nacionales | Patronal nacional, cofirmante del mismo convenio. Celebró Junta Directiva en Vigo en 2025 | Complementa a ASPEL con red territorial | INF, CAN | Contacto institucional | V, firma; resto R |
| A03 | alianzAS | Confederación de once organizaciones de servicios esenciales constituida en octubre de 2025. Incluye a AMI | Interlocutor transversal del sector de servicios | INF | NV | R |
| A04 | CCOO Federación de Actividades Diversas y UGT Federación Estatal de Servicios | Sindicatos firmantes del convenio sectorial de limpieza | Representan a quien usa el sistema. Su aceptación pesa en la consulta de la representación legal que exige el artículo 34.9 | INF | Contacto institucional | V, firma del convenio |
| A05 | CEOE | Confederación empresarial. Presentó con ASPEL una guía sobre adjudicación de contratos de limpieza | Ruta hacia contenidos que orientan a los pliegos | INF | NV | R |
| A06 | ASFEL, ADELMA y AEFIMIL | Fabricantes de productos de limpieza, empresas de detergencia y limpieza, y fabricantes de maquinaria de limpieza | Proveedores del sector, no compradores. Útiles para llegar a las empresas de limpieza por canales que ya las visitan | CAN indirecto | Ferias y directorios de socios | R |
| A07 | AES, APROSER y FES | Asociación Española de Empresas de Seguridad, Asociación Profesional de Compañías Privadas de Servicios de Seguridad y Federación Empresarial Española de Seguridad. FES forma parte de la comisión negociadora del convenio | Segundo sector del orden de atractivo del plan, con competidores especializados en rondas | INF, CAN | Contacto institucional y feria SICUR | R |
| A08 | AMI, IFMA España y AEM | Asociación de mantenimiento integral y servicios energéticos, capítulo español de la asociación de facility management y Asociación Española del Mantenimiento | Sectores de mantenimiento y facility de L3 | INF, CAN | Contacto institucional | R |
| A09 | FENIE y FENITEL | Federaciones de instaladores eléctricos y de telecomunicaciones. FENIE pidió normas para sistemas de accesos y videoportería | Reserva de instaladores para hardware, y voz regulatoria en accesos | CAN, INF | Contacto institucional | R |
| A10 | Patronales de residencias: CEAPs, FED, AESTE, ASADE y LARES, y ACRA | Firmantes del convenio estatal de residencias y centros de día publicado en el BOE en 2023. ACRA estima una fuerte necesidad de trabajadores en la próxima década | Segmento con turnos 24 horas, afín a L1 y L4 | INF | Contacto institucional | R |
| A11 | Hygienalia más Pulire | Feria profesional de limpieza e higiene en Madrid. La edición de 2025 fue del 4 al 6 de noviembre. Fecha de la próxima NV, los agregadores discrepan | Evento donde están a la vez empresas de limpieza, fabricantes y distribuidores | Evento | Expositor o visitante | R |
| A12 | ESCLEAN | Salón de limpieza mencionado junto a Hygienalia | Sin fechas ni datos | Evento | NV | R |
| A13 | SICUR | Feria bienal de seguridad en IFEMA. La de 2026 fue del 24 al 27 de febrero. La próxima se sitúa en febrero de 2028, sin confirmar | Entorno de seguridad privada, instaladores y rondas | Evento | Expositor o visitante | R |
| A14 | Interclean Amsterdam | Feria europea de limpieza profesional, celebrada del 14 al 17 de abril de 2026 | Referencia europea, útil más adelante | Evento | NV | R |
| A15 | Interempresas, Revista Limpiezas y Escudo Digital | Medios sectoriales de limpieza, mantenimiento y seguridad privada | Vías de difusión y de lectura de la actualidad de convenios y patronales | INF | Notas de prensa | R |

### 1.5 Contratación pública, donde los pliegos pueden exigir control de presencia

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| C01 | Plataforma de Contratación del Sector Público | Plataforma estatal que aloja de forma obligatoria los perfiles de contratante del sector público estatal | Fuente para contar cuántos pliegos de limpieza piden control de presencia. Los datos abiertos de licitaciones se distribuyen en paquetes ZIP de archivos ATOM, con histórico anual y mensual del año en curso | Fuente de demanda | Descarga gratuita y filtro propio por CPV | V, art. 347 LCSP; paquetes R |
| C02 | Plataformas autonómicas y perfiles de contratante | Las comunidades pueden tener su propio servicio de información con sus perfiles | Un análisis honesto debe incluirlas, porque no todo está en la estatal | Fuente de demanda | Cada portal | V, art. 347.3 LCSP |
| C03 | ROLECE | Registro Oficial de Licitadores y Empresas Clasificadas del Sector Público | Dato de solvencia de los clientes tipo | Dato público | NV | R |
| C04 | Portales con pliegos publicados de la Junta de Andalucía y de la Comunidad de Madrid | Repositorios de pliegos de limpieza | En ellos aparecen cláusulas de control de asistencia, de presencia del cien por cien de los puestos y de medios de supervisión. Su texto exacto sobre fichaje NV | Fuente de demanda | Búsqueda de texto en los PDF | R |

### 1.6 Canales y socios posibles

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| S01 | Programa de socios de Factorial | Programas separados para asesorías, distribuidores y afiliados con comisión | Modelo de canal ya probado por un proveedor del mismo ámbito | Referencia de diseño | Web del programa | R |
| S02 | Holded Solution Partners y certificación para asesorías | Comisiones recurrentes a consultoras y certificación para despachos | Mismo modelo, con cuenta gratuita de la asesoría | Referencia de diseño | Web del programa | R |
| S03 | a3Marketplace y socios de aplicaciones de Wolters Kluwer | Aplicaciones certificadas en facturación, contabilidad y laboral | Es el escaparate por el que pasan las asesorías que usan a3 | SOC | Certificación NV | R |
| S04 | Marketplace de socios de Sage | Portal de socios con fichas de producto | Equivalente para Sage | SOC | NV | R |
| S05 | Akua.cloud y Clientify | Proveedores con programa de socios para asesorías y con comisión por ingresos recurrentes | Muestran que el canal de asesorías es habitual y está disputado | Referencia | NV | R |
| S06 | Kit Digital y agentes digitalizadores de Red.es | Ayuda a pymes. Las dos últimas convocatorias cerraron a finales de octubre de 2025 según el informe de auditoría E y sin fecha de la siguiente. El control horario no figura en el catálogo hallado | Posible financiación del cliente, no de OpskrOn. Hoy sin convocatoria confirmada | CAN condicionado | Adhesión como agente en Red.es | R |
| S07 | NXP (NTAG 424 DNA) | Fabricante del chip. Remite a su Partner Marketplace para ofertas de socios | Proveedor único de un componente crítico del producto | SOC, dependencia | Partner Marketplace | R |
| S08 | Identiv | Vende una familia de etiquetas con ese chip | Posible proveedor de etiquetas y plantillas | SOC | Contacto comercial | R |
| S09 | Registro de instaladores de telecomunicaciones del Ministerio de Transformación Digital | Clasifica como tipo F las redes de control, gestión y seguridad en edificios, incluidos los accesos | Si la instalación se subcontrata, este es el marco para elegir instaladores | CAN, REG | Registro público | R |
| S10 | Empresas de seguridad con actividad de instalación y mantenimiento | La Ley 5/2014 define esa actividad conectada a centrales de alarma o a centros de control, con técnicos acreditados | Sirve para decidir qué instalaciones de OpskrOn no entran en ese régimen. Requiere revisión jurídica | REG, CAN | Registro de empresas de seguridad | V, Ley 5/2014 art. 5 |
| S11 | Fabricantes de rondas NFC: Pancomp Secure y VigiControl | Competidores especializados | Referencia de producto y posible socio de nicho | SUS, SOC | Pruebas como cliente | R |
| S12 | Distribuidores de material de limpieza | Intermediarios que visitan a las empresas de limpieza | No se identificó ninguna asociación de distribuidores. Son un canal supuesto | CAN, NV | Ferias y fabricantes | NV |

### 1.7 Organismos y esquemas que dan credibilidad

| ID | Entidad | Qué es | Por qué importa a OpskrOn | Relación | Acceso | Fuente |
|---|---|---|---|---|---|---|
| O01 | Inspección de Trabajo y Seguridad Social | Fija el criterio de actuación con el Criterio Técnico 101/2019, que se aplica a las actuaciones desde el 12 de mayo de 2019, exige que el registro refleje la jornada diaria realizada y se haga tras el trabajo | Quien recibirá el paquete exportable. El criterio no se leyó en su texto oficial | REG | Descarga pública del criterio | R |
| O02 | Agencia Española de Protección de Datos | Su Guía sobre tratamientos de control de presencia mediante sistemas biométricos de noviembre de 2023 exige justificar por qué no sirven tarjetas, certificados, claves o sistemas de proximidad antes de recurrir a biometría, y no admite el consentimiento como base en la relación laboral | Refuerza la elección de NFC y QR frente a huella o rostro. Es una guía de biometría, no una aprobación del NFC | REG | Guía pública leída en su PDF | V |
| O03 | Centro Criptológico Nacional | Organismo del Esquema Nacional de Seguridad. Las certificaciones de categoría media y alta exigen auditoría | Solo describir. Relevante si un cliente presta servicios al sector público | REG | NV | R |
| O04 | ENAC | Entidad de acreditación. Exige acreditación a los certificadores del ENS y a los de ISO 27001 | Quien avala a los certificadores | REG | NV | R |
| O05 | AENOR, BSI y otros certificadores | Certificadores de ISO/IEC 27001 y del ENS. La norma se publica en España como UNE-EN ISO/IEC 27001:2023 | Vía de certificación futura | CAN, REG | NV | R |
| O06 | Tesorería General de la Seguridad Social | Titular de RED y de la comunicación de CNAE | Ver N05 | REG | NV | R |
| O07 | Ministerio de Trabajo, con REGCON | Registro de convenios y acuerdos colectivos, con consulta pública | Fuente de convenios aplicables | REG, dato | Consulta pública. Descarga masiva de textos NV | R |

### 1.8 Marcos normativos leídos en el BOE

| ID | Marco | Qué dice y por qué importa | Fuente |
|---|---|---|---|
| M01 | Estatuto de los Trabajadores, art. 34.9 | La empresa garantiza el registro diario de jornada con hora de inicio y fin. Se organiza por negociación colectiva, acuerdo de empresa o, en su defecto, decisión del empresario previa consulta a la representación legal. Se conserva cuatro años a disposición de las personas trabajadoras, sus representantes y la Inspección. OpskrOn no puede decidir el método por el cliente | V |
| M02 | Real Decreto-ley 8/2019, art. 10 y 11 | Introdujo el registro de jornada y tipificó infracciones. Su preámbulo cita que en 2018 el 35 por ciento de las denuncias recibidas por la Inspección se refería al tiempo de trabajo | V |
| M03 | Ley Orgánica 3/2018, arts. 87, 90 y 91 | La geolocalización laboral exige información previa expresa, clara e inequívoca. Los convenios pueden fijar garantías adicionales sobre datos y derechos digitales | V |
| M04 | Ley 31/1995, art. 24, y Real Decreto 171/2004 | Cooperación entre empresas en un mismo centro. El empresario titular informa a los demás, y quien contrata obras o servicios de su propia actividad en sus centros vigila a sus contratistas. Origen de la coordinación de actividades | V |
| M05 | Ley 9/2017 de contratos del sector público, arts. 130, 202 y 347 | El pliego debe informar de las condiciones de los contratos de los trabajadores a subrogar. Los pliegos pueden fijar condiciones especiales de ejecución con penalidades. La Plataforma de Contratación es obligatoria para el sector público estatal. El texto no impone control de presencia, de modo que cualquier exigencia hay que buscarla en cada pliego | V |
| M06 | Real Decreto 311/2022, Esquema Nacional de Seguridad, art. 2 | Alcanza a los sistemas de entidades privadas que presten servicios o provean soluciones a entidades públicas. Los pliegos contemplarán requisitos de conformidad, y la cautela se extiende a la cadena de suministro del contratista según el análisis de riesgos. Una empresa de limpieza adjudicataria podría trasladar la exigencia a OpskrOn. Es una hipótesis a comprobar en pliegos reales | V |
| M07 | Ley 32/2006, subcontratación en construcción | Registro de Empresas Acreditadas, Libro de Subcontratación y límites de niveles de subcontratación | V |
| M08 | Ley 5/2014 de seguridad privada, art. 5 | Define la instalación y mantenimiento de sistemas conectados a centrales de alarma o centros de control como actividad regulada | V |
| M09 | Real Decreto 10/2025, CNAE-2025 | Aprueba la clasificación nacional de actividades. Aplicación gradual hasta 2031 según una fuente secundaria. El código concreto de limpieza general de edificios en CNAE-2025 NV | V; plazos R |

### 1.9 Ecosistema de datos abiertos útil para el producto

| ID | Fuente | Qué ofrece | Uso en OpskrOn | Fuente |
|---|---|---|---|---|
| D01 | API de datos abiertos del BOE, legislación consolidada | Texto consolidado por identificador y bloque, en XML. Se usó en esta sesión | Alimentar una base de normas versionada y avisar de cambios | V |
| D02 | festivos.io | Plataforma abierta que normaliza calendarios oficiales con API pública, JSON y códigos INE de los 8.132 municipios. Sus fuentes declaradas son BOE, boletines autonómicos, INE y AEAT | Calendario laboral por centro para L4 y L1. Es un tercero, de modo que cada dato debe contrastarse con el boletín | R |
| D03 | Calendarios autonómicos en datos.gob.es | Conjuntos oficiales como el de Euskadi 2026, con CSV, JSON y iCal, y los de Asturias y Madrid | Respaldo oficial para festivos autonómicos y locales | R |
| D04 | REGCON, consulta pública | Datos de convenios inscritos. La estadística se elabora con las hojas estadísticas de REGCON. Acceso mensual para agentes sociales | Localizar el convenio de cada cliente. Descarga masiva del texto NV | R |
| D05 | Convenios por sección de actividad en datos.gob.es | Conjunto estadístico de un catálogo autonómico | Contexto, no texto de convenio | R |
| D06 | Paquetes de licitaciones del sector público | Ver C01 | Medir la demanda, ver sección 3 | R |
| D07 | CNAE y tabla de correspondencias del INE | Código de actividad del cliente para clasificarlo en el mapa de campos | Sirve para segmentar el piloto | R |

Total de fichas numeradas: 14 de nómina, 8 de prevención, 6 de ERP y facility, 15 de asociaciones y eventos, 4 de contratación pública, 12 de canales y socios, 7 de organismos, 9 de marcos normativos y 7 de datos abiertos, es decir 82 fichas. Varias agrupan organizaciones que firman el mismo convenio o que compiten en una categoría, por lo que el número de organizaciones nombradas es mayor, más de un centenar.

## 2. Mapa de relaciones del ecosistema

```
                      MARCO Y CREDIBILIDAD
   ITSS (criterio registro)   AEPD (guía presencia)   ET art. 34.9   LOPDGDD
   ENS / CCN / ENAC / ISO 27001 (solo si un cliente lo exige)
                               |
                               v
 PATRONALES Y SINDICATOS --------------------------> CONVENIO DEL SECTOR
 ASPEL, AFELIN, AES, AMI,                             (organiza el registro)
 CCOO, UGT                                                  |
        | influyen / canal                                  v
        v                                           +--------------+
  EMPRESA DE SERVICIOS (cliente) <==== contrata ===>| OPSKRON   |
  limpieza, mantenimiento,                          | placa NFC +  |
  seguridad, residencias                            | libro + L1   |
        ^   ^                                       +--------------+
        |   | exige control de presencia                |  |  |  |
 CLIENTE FINAL / PLIEGO                                 |  |  |  |
 (Plataforma de Contratación,                           |  |  |  |
  pliegos, grandes cuentas)  <---- informe por centro --+  |  |  |
                                                           |  |  |
   GESTORÍA / ASESORÍA LABORAL  <---- exportación ---------+  |  |
   a3innuva, Sage, Cegid, Nominasol ---> RED / SILTRA (TGSS)   |  |
   (prescriptor: Graduados Sociales)                           |  |
                                                               |  |
   RRHH DEL CLIENTE: Factorial, Sesame, Woffu, Kenjo  <--- API y webhooks
   (conviven; plantilla entra, evidencia sale)                    |
                                                                  |
   ERP / MANTENIMIENTO: Odoo, Holded, Infraspeak, Fracttal...  <--+  (L3, fase posterior)
   CAE / PRL: Nalanda, CTAIMA, SPA                              <--+  (L5, construcción, fase posterior)
                                                               
   PROVEEDORES: NXP, Identiv, instaladores (FENIE, FENITEL, registro de instaladores)
   DATOS ABIERTOS: BOE, festivos.io, calendarios autonómicos, REGCON, INE
```

El mapa tiene tres flujos que deciden si OpskrOn es creíble. El primero es el dato que baja hacia la nómina: OpskrOn entrega registros y sumas aritméticas, la gestoría los carga en el programa de nómina y la nómina llega a RED. Si ese tramo falla, OpskrOn parece una molestia para la gestoría, que es quien más influye en la decisión de un cliente pequeño. El segundo es la prueba que sube hacia el cliente final o hacia el pliego: la empresa de servicios factura por horas realizadas en cada centro y necesita demostrarlo, y ese argumento aparece en el mapa de campos y no en el plan de negocio. El tercero es la regla que baja desde el convenio: como el artículo 34.9 deja la organización del registro a la negociación colectiva, las patronales y los sindicatos del sector son los únicos que pueden convertir una práctica en costumbre sectorial.

## 3. Cómo comprobar que los pliegos exigen control de presencia

La hipótesis V2 del plan pide revisar licitaciones. La ley no responde por sí sola: la Ley 9/2017 exige que el pliego informe de la subrogación de trabajadores y permite condiciones especiales de ejecución con penalidades, pero no impone control de presencia [V]. Hay que leer pliegos. El método propuesto tiene seis pasos.

1. Descargar los paquetes de licitaciones de la Plataforma de Contratación del Sector Público, que se distribuyen en ZIP con archivos ATOM y se actualizan a diario para el mes en curso [R]. Completar con las plataformas autonómicas, porque la ley las permite [V].
2. Filtrar por el código CPV de servicios de limpieza de edificios. El código exacto y su presencia en cada entrada ATOM NV: hay que abrir un archivo de muestra antes de automatizar.
3. Tomar una muestra de cincuenta licitaciones, como pide el informe E, y descargar el pliego de cláusulas administrativas y el de prescripciones técnicas.
4. Buscar en el texto, con y sin acentos: control de presencia, control de asistencia, fichaje, registro de jornada, control horario, telemático, geolocalización, supervisión, presencia del cien por cien de los puestos y programa de trabajo. Ya se vio que existen cláusulas de ese tipo, como un apartado sobre sistema de control de asistencia del personal y la obligación de cubrir la presencia diaria del cien por cien de los puestos [R], pero no se leyó su detalle.
5. Clasificar cada hallazgo en cuatro grados: no menciona, menciona sin medio concreto, exige un medio verificable por el órgano de contratación, lo puntúa como criterio. Registrar si hay penalidad asociada.
6. Aplicar el criterio de parada del informe E, que fija un umbral del treinta por ciento como señal favorable. Ese umbral es propuesta y sigue sin calibrar.

Dos límites. Los pliegos públicos no representan a las grandes cuentas privadas, que fijan sus condiciones en contratos que no se publican, y para ellas solo sirven las entrevistas. Y una cláusula de presencia puede cumplirse con una hoja firmada, de modo que su existencia prueba la necesidad de demostrar, no la necesidad de OpskrOn.

## 4. Conclusiones

### 4.1 Las cinco integraciones o canales que más valor darían

Orden por valor, con la indicación de cuáles son imprescindibles para ser creíble.

| Puesto | Integración o canal | Valor | Imprescindible para ser creíble |
|---|---|---|---|
| 1 | Exportación de nómina validada con las gestorías piloto, con plantillas por programa para a3, Sage, Cegid y Nominasol, partiendo del CSV neutro ya diseñado | Sin ella el cliente tiene que rehacer el trabajo, y el despacho laboral veta el producto. El plan reconoce que los formatos por sistema son NV y que se definirán con la gestoría de cada piloto | Sí |
| 2 | Convivencia con el sistema de recursos humanos del cliente mediante las API públicas de Factorial y Sesame y la de Woffu: la plantilla y los turnos entran, la evidencia sale | El informe E detectó que pocos clientes pagarán dos sistemas, y que L1 no trae vacaciones ni ausencias. Importar plantilla evita doble alta y reduce la fricción | Sí en el segmento que ya digitalizó recursos humanos, no en el de papel |
| 3 | Canal de asesorías laborales a través de los Colegios de Graduados Sociales y de un programa de socios propio, con acceso de solo lectura para el despacho a la evidencia de sus clientes | La gestoría decide por el cliente pequeño. Los programas de Factorial y de Holded muestran el modelo, y ambos llevan ventaja | No como arranque, sí para crecer |
| 4 | Patronales de limpieza, ASPEL y AFELIN, y los sindicatos firmantes del convenio, como vía de presentación y de validación del método | Firmaron el convenio sectorial, y el artículo 34.9 remite a la negociación colectiva. Una opinión favorable de ese entorno vale más que cualquier anuncio | Sí para el primer segmento, como interlocución y no como respaldo comercial |
| 5 | Informe por centro para el cliente final y análisis sistemático de pliegos, con el portal de lectura de solo consulta ya previsto | Responde a quién paga, la pregunta que el informe E dejó sin validar. Un informe que el cliente final pueda ejecutar con el verificador convierte la evidencia en argumento de venta | No, pero decide si hay negocio |

Quedan fuera de los cinco las conexiones con sistemas de mantenimiento, CAE y seguridad: sirven a L3, L5 y a otros sectores, y el plan las pospone con razón. Lo que sí debe hacerse ahora respecto a ellas es no construir un mantenimiento propio sin leer antes las licencias y las API de los sistemas existentes, como obliga la regla de descubrimiento del proyecto.

Dos condiciones que no son integraciones pero sin las cuales el resto no es creíble: el paquete de evidencia debe encajar con el texto de los artículos 34.9 y 87 a 91 de la ley orgánica y con la guía de la AEPD, y debe revisarlo por escrito un abogado laboral, que es la hipótesis V7 del plan.

### 4.2 Cómo construir confianza sin clientes ni referencias

Cuando no hay referencias, se ofrece lo que cualquiera puede comprobar y se evita lo que no se puede probar. Las medidas, en orden de coste:

1. Publicar lo que se puede verificar sin creer a OpskrOn: el verificador de hashes, la descripción del paquete de evidencia, los límites declarados y la lista de lo que OpskrOn no hace. El diseño ya incluye un verificador independiente y una sección de lo que no promete.
2. Usar el marco de la AEPD a favor del producto sin exagerarlo. La guía pide justificar por qué no bastan tarjetas, claves o sistemas de proximidad antes de recurrir a la biometría [V], de modo que una placa NFC y un QR se sitúan en la parte menos intrusiva. La guía no aprueba el NFC y no debe citarse así.
3. Plantear los pilotos como diseño compartido: pocos clientes, con contrato de piloto, criterios de salida escritos y permiso expreso, por escrito, para citar cada caso solo cuando exista y solo con su texto aprobado. Hasta entonces no se publica ningún caso, ni siquiera anonimizado, y la web habla de un producto en validación.
4. Pedir opinión externa que se pueda enseñar: dictamen de un abogado laboral sobre el peso probatorio del informe, y prueba de intrusión externa antes de la primera factura. Las certificaciones ISO 27001 y ENS se describen y se planifican, pero no se anuncian antes de tenerlas. El ENS alcanza a quien provee soluciones al sector público y, por la cadena de suministro, podría llegar a OpskrOn a través de un cliente adjudicatario, hipótesis que solo los pliegos reales confirman.
5. Pedir prestada la credibilidad a quien ya la tiene, sin fingir respaldo. Presentarse en una patronal como propuesta a revisar, pedir a un colegio de graduados sociales una sesión formativa y certificar el conector en el marketplace de un programa de nómina son pasos verificables y con coste de oportunidad bajo.
6. Medir y publicar el tiempo hasta activar y la tasa de errores de importación en cada piloto, que son datos propios y no opiniones.
7. Ofrecer garantías de salida: plan de exportación completa y verificador, que ya figura en el diseño, como respuesta a la pregunta de qué pasa si OpskrOn desaparece, que será la primera objeción de una gestoría.

Lo que no se hace: tablas de competidores sin dato, cifras de ahorro, logotipos de clientes, citas con nombre inventadas, ni afirmar que una patronal avala el producto.

### 4.3 Riesgos de depender de otros

| Dependencia | Riesgo | Mitigación |
|---|---|---|
| Programas de nómina de las asesorías | El formato de importación puede cambiar, no está documentado en abierto y la API que lo permite es de pago, con certificación de socio. Un error en la carga recae sobre OpskrOn ante la gestoría | Empezar por CSV neutro y plantillas probadas con cada piloto. Versionar cada plantilla. Pruebas de regresión con ficheros reales y consentimiento |
| Sistemas de recursos humanos del cliente | Sesame, Factorial y Woffu pueden añadir NFC, rondas o niveles de garantía y absorber el caso. Sus API pueden cambiar o cerrarse | Tratarlos como socios de lectura y no como base. Ofrecer lo que ellos no tienen: libro verificable, nivel de garantía y trabajo sin red |
| Gestorías como canal | Venden a la vez el producto de su socio preferente y tienen incentivo para recomendarlo. Un despacho puede cerrar el acceso a todos sus clientes | No depender de un solo despacho. Dar acceso de lectura gratuito y transparencia sobre condiciones. Medir la fuente de cada cliente |
| Patronales y sindicatos | Lentitud, política interna, y reticencia a recomendar a un proveedor concreto. Un respaldo explícito de una asociación podría plantear dudas de competencia, punto a revisar con un abogado | Buscar interlocución y contenido compartido, no recomendación comercial |
| Marketplaces | Un marketplace puede cambiar condiciones, comisiones o retirar la aplicación | Mantener la exportación por fichero como camino independiente |
| NXP y el chip NTAG 424 DNA | Proveedor único de un componente crítico, ya señalado en las auditorías A y C | Plan alternativo documentado. Identiv es un revendedor, no una segunda fuente de chip |
| Marco regulatorio del registro | El real decreto del registro digital sigue sin confirmarse y las fuentes se contradicen sobre su estado. Si se aprueba, abre el mercado a competidores generalistas y a la vez crea demanda de interoperabilidad | Diseñar el paquete de evidencia como formato abierto y seguir el texto cuando se publique en el BOE |
| Criterio de la AEPD | La guía es de biometría. Un cambio de criterio sobre geolocalización o sobre datos del móvil afectaría al modelo C | Ficha jurídica propia por método de presencia y evaluación de impacto por cliente |
| Ayudas como Kit Digital | Sin convocatoria confirmada, no se puede planificar ventas sobre ellas | Tratarlas como un extra y no como parte del caso de negocio |
| Datos abiertos de terceros | festivos.io es un tercero. Los conjuntos autonómicos pueden quedar anticuados | Contrastar cada calendario con el boletín oficial y guardar la fuente de cada dato |
| Grandes operadores de facility | Pueden exigir ISO 27001, ENS u otras cláusulas antes de comprar, y cambiar de proveedor sin avisar | No perseguirlos antes de tener pilotos y revisión externa |

### 4.4 Extensiones lógicas para ser más: plataforma, marketplace o estándar

La palabra «más» tiene tres lecturas, y cada una exige que antes ocurra algo distinto. Ninguna debe abrirse antes de la puerta E2 del plan, y los umbrales numéricos quedan por definir con los datos de los pilotos.

**Plataforma.** Es la extensión más natural. El diseño ya prevé métodos de presencia como módulos intercambiables detrás de una interfaz común, y el plan de L1 reserva una interfaz y webhooks para clientes con madurez digital alta. Una plataforma es esa interfaz con documentación, versiones y compromiso de compatibilidad, abierta a terceros. Antes tiene que ocurrir que los pilotos usen el producto cada semana, que la interfaz haya sobrevivido a al menos un cambio sin romper a un cliente, que el aislamiento entre clientes esté probado y que haya alguien que atienda a desarrolladores externos. Sin eso, abrir la interfaz solo multiplica los fallos.

**Marketplace.** Sería un lugar donde terceros ofrecen plantillas de política por convenio, conectores a programas de nómina o a ERP, kits de hardware certificados e instaladores homologados. Es más pesado que la plataforma porque necesita oferta y demanda a la vez, reglas de certificación y alguien que responda ante el cliente. Antes tiene que ocurrir que existan varios clientes por segmento que pidan lo mismo, que haya terceros dispuestos a publicar sin recibir antes tráfico, que las plantillas por convenio estén versionadas como datos y revisadas por abogado, y que la red de instalación haya pasado del instalador propio o único a un procedimiento con contrato, tal como recomendó la auditoría C. Un marketplace de instaladores, además, hereda los riesgos laborales de falsos autónomos que esa auditoría señaló.

**Estándar.** Es la ambición más alta y la menos controlable. El candidato razonable no es el producto, sino el formato del paquete de evidencia con su verificador: un archivo con hashes, manifiesto firmado y reglas versionadas que cualquier tercero pueda verificar sin depender de OpskrOn. Un formato solo se convierte en estándar cuando otros lo adoptan, lo que pide neutralidad, especificación pública, un verificador de código abierto y una interlocución con la Inspección, las patronales y los despachos que lo hagan útil fuera de OpskrOn. Antes tiene que ocurrir que el paquete haya sido aceptado como prueba en casos reales, que un abogado laboral lo respalde por escrito, que la licencia de la especificación y del verificador esté decidida, y que se haya aclarado cómo se aplica la regla de no incorporar código AGPL, GPL ni BSL a una pieza que OpskrOn publica. Hoy no existe nada de eso, y pretender un estándar antes sería una promesa sin base.

El orden recomendado coincide con el del plan: primero cumplir y ser creíble en un segmento, después abrir conectores, y solo si hay adopción real, hablar de plataforma y de formato abierto. El marketplace es lo último y lo más dependiente de la masa crítica.

## 5. Lo que queda sin verificar

Todo dato de empresas y asociaciones procede de resúmenes de buscador, con las limitaciones propias de ese medio, que además mezcla contenido de los propios proveedores. No se ha leído ninguna web oficial de fabricante, de asociación ni de organismo de inspección. Concretamente queda NV: los formatos de importación de fichajes e incidencias de a3, Sage, Cegid y Nominasol; las condiciones y el coste de la API Conectia; los eventos de fichaje de los webhooks de Sesame; el alcance real de las API de Woffu y Factorial; la existencia de programa de socios en Sesame y Woffu; la cuota de mercado de cada programa de nómina, de cada sistema de recursos humanos y de cada software de mantenimiento; las condiciones de ASPEL, AFELIN y AES para proveedores; la vigencia del convenio sectorial de limpieza de 2013; la existencia del llamado Registro Oficial de Empresas de Limpieza, que una noticia atribuye a las patronales y otra búsqueda no confirma; las fechas de las próximas ferias; el texto exacto de las cláusulas de presencia de los pliegos; el código CPV; y el estado del real decreto del registro digital, con fuentes contradictorias. El texto del Criterio Técnico 101/2019 de la Inspección no se leyó.

## 6. Hosts bloqueados que convendría habilitar

WebFetch no resolvió ninguno de los hosts que se probaron con esa herramienta. Mediante curl solo respondieron www.boe.es y www.aepd.es. Se probó con curl un conjunto amplio de hosts y todos los demás fallaron al conectar. Por prioridad:

| Prioridad | Host | Para qué |
|---|---|---|
| Alta | www.wolterskluwer.com | Conectia, a3Marketplace, a3HRgo, importación a3innuva |
| Alta | www.sage.com y marketplacepartners.sage.com | Sage 200 Laboral, importación externa, portal de socios |
| Alta | www.cegid.com | DiezNOM y Ekon Despachos |
| Alta | factorial.es y help.factorialhr.com | API pública, programa de integraciones y de asesorías |
| Alta | apidocs.sesametime.com y help.sesamehr.com | API v3, webhooks y complemento de API |
| Alta | woffu.com | API e integraciones oficiales |
| Alta | contrataciondelsectorpublico.gob.es, plataforma.contrataciondelestado.es y www.hacienda.gob.es | Paquetes de licitaciones y pliegos |
| Alta | www.inspecciontrabajo.gob.es y www.mites.gob.es (incluido expinterweb.mites.gob.es, REGCON) | Criterio Técnico 101/2019 y consulta de convenios |
| Media | datos.gob.es y festivos.io | Calendarios y catálogos de datos abiertos |
| Media | www.ine.es | CNAE-2025 y tablas de correspondencia |
| Media | www.seg-social.es | RED y SILTRA |
| Media | www.ccn.cni.es, ens.ccn.cni.es, www.enac.es, www.aenor.com y www.bsigroup.com | ENS, acreditación y certificación |
| Media | www.nxp.com y nxp.com | Partner Marketplace y ciclo de vida del chip |
| Media | www.ifema.es | Fechas de Hygienalia, SICUR y otras ferias |
| Media | www.red.es y espanadigital.gob.es | Kit Digital y adhesión de agentes |
| Media | www.vodafone.es | Ficha de CheckingPlan |
| Media | nalandaglobal.com, dokify.net y www.ctaima.com | Plataformas CAE y sus API |
| Baja | Webs de ASPEL, AFELIN, AES, APROSER, AMI, FENIE y de los consejos de graduados sociales y de gestores | Condiciones de proveedores y eventos. Los dominios exactos no están confirmados |
| Baja | www.digital.gob.es | Registro de instaladores de telecomunicaciones |

Fuentes leídas por mí con marca V: texto consolidado del BOE por su API de datos abiertos para el Estatuto de los Trabajadores, el Real Decreto-ley 8/2019, la Ley Orgánica 3/2018, la Ley 31/1995, el Real Decreto 171/2004, la Ley 9/2017, el Real Decreto 311/2022, la Ley 32/2006, la Ley 5/2014 y el Real Decreto 10/2025; el PDF de la AEPD sobre control de presencia con sistemas biométricos; y la resolución del BOE de 23 de mayo de 2013 que publica el I Convenio colectivo sectorial de limpieza de edificios y locales. Copias de trabajo en `/tmp/claude-0/-home-user-el repositorio/b11d6841-6c0b-57fa-b51a-79c449a0789c/scratchpad/mercado/raw/`.
