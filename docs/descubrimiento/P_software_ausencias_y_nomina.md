# P. Software para ausencias, vacaciones, calendarios laborales y variables de nómina

Fecha: 29 de noviembre de 2026. Área: ausencias y vacaciones como módulo de OpskrOn Flow junto a turnos, calendarios laborales por país, comunidad y localidad, y variables de nómina (horas, ausencias y pluses) listas para exportar. Las reglas de convenio se guardan como datos versionados.

Leyenda de confianza: **[V]** leído hoy en la fuente, con URL citada; **[R]** fuente secundaria, resumen de búsqueda o descripción de un tercero; **[NV]** sin verificar. Las licencias solo son **[V]** cuando se leyó el archivo LICENSE. Las propuestas de diseño son **[NV]** por definición.

## 0. Método y límites de acceso

Las licencias se leyeron en `raw.githubusercontent.com` en la rama principal (main, master o develop según el repositorio). Las versiones y fechas de publicación salen del registro de npm y de PyPI. El código de los motores de devengo se leyó en sus ramas principales para describir su estructura. Las fechas de último commit no están disponibles porque la API de GitHub no está habilitada en esta sesión; por eso la actividad solo se mide con npm y PyPI.

Varios dominios oficiales devolvieron 403 desde el proxy de la sesión: `www.boe.es`, `datos.gob.es`, `www.sat.gob.mx`. Por política del proxy no se rodeó el bloqueo. Tampoco resolvieron `apidocs.sesametime.com`, `apidoc.factorialhr.com` y `developer.personio.de`. Por eso, el texto oficial del BOE, los portales de datos abiertos, el complemento de nómina del SAT, las APIs públicas de Sesame, Factorial y Personio, y los layouts de importación de los sistemas de nómina quedan como **pendientes de lectura**. Donde aparecen en este informe, provienen de búsquedas web o de paquetes de terceros y van marcados **[R]**. No se reconstruyen de memoria.

## 1. Resumen y decisión global

El mercado ofrece motores de ausencias maduros, pero casi todos son de licencia copyleft o son productos comerciales. Frappe HRMS y OrangeHRM son GPL v3, Odoo hr_holidays es LGPL v3 y el motor de ausencias más limpio que apareció en la búsqueda, `@substrat-run/engine-absence`, es AGPL-3.0. Ninguno se puede incorporar al producto. Por eso la decisión es **construir** el libro de ausencias y de saldos dentro de Postgres, siguiendo el modelo que describen esas piezas: un libro de solo inserción, el saldo como suma de apuntes y una máquina de estados para la solicitud. Ese patrón coincide con el libro inmutable que OpskrOn ya diseña para la evidencia.

Para los festivos existe una fuente permisiva y mantenida, la librería `holidays` de Python bajo MIT, que cubre España, las 17 comunidades, Ceuta, Melilla y la ciudad de Barcelona. Se propone **adoptarla como fuente de partida**, ejecutada en la fase de construcción de datos y no en tiempo de ejecución, con revisión humana. La librería de JavaScript `date-holidays` tiene datos bajo CC BY-SA 4.0 y queda en **vigilar**. Para las reglas de convenio se propone un formato propio, versionado y validado, que se puede inspirar en expresiones JSON de licencia permisiva. Para la exportación de variables de nómina no existe una especificación pública y utilizable de los sistemas españoles, así que la propuesta es un formato neutro con mapeo de códigos por cliente. El formato fiscal mexicano queda fuera del MVP.

## 2. Qué se necesita y para qué

Se necesita registrar ausencias y vacaciones de cada trabajador con su tipo, fechas y estado de aprobación. Se necesita un saldo por tipo que se calcule desde los apuntes, no desde un contador que pueda desfasarse. Se necesita devengo por calendario, con topes y arrastres. Se necesita un calendario de festivos por sede que combine el nacional, el autonómico, el local y el del tenant. Se necesita aplicar reglas de convenio como datos versionados y con aviso orientativo, según la decisión de producto de `CLAUDE.md` sección 11. Y se necesita exportar horas, ausencias y pluses por periodo a los sistemas de nómina de los clientes, con trazabilidad hacia los eventos de origen.

La política de IA de OpskrOn también condiciona el diseño. Ninguna decisión automatizada sobre trabajadores puede salir de este módulo. El cálculo de saldos y de variables es determinista y explicable, y cada resultado debe poder reconstruirse desde sus apuntes.

## 3. Familia 1: modelos de datos y motores de devengo de ausencias

**Frappe HRMS** (GPL v3 [V], LICENSE leído en `frappe/hrms` master, `license.txt`). Su modelo de saldos es un libro de apuntes. La entidad `Leave Ledger Entry` guarda `from_date`, `to_date`, `transaction_type` (asignación, solicitud o ajuste), `is_carry_forward`, `is_expired` e `is_lwp` (ausencia sin sueldo). Una asignación crea un apunte positivo; una solicitud aprobada crea uno negativo, y el proceso de caducidad marca las asignaciones vencidas. Al validar una solicitud comprueba que la cubra una asignación vigente del mismo periodo. El tipo de ausencia tiene un indicador `include_holiday` que decide si los festivos cuentan como días de ausencia, y los festivos llegan por una lista asignada al empleado. Actividad: versión de la rama master, fecha NV. Decisión: **estudiar y reimplementar**, porque es GPL.

**Odoo hr_holidays** (LGPL v3 [V], LICENSE leído en `odoo/odoo` master, que lo declara expresamente; el archivo COPYRIGHT lo confirma [V]). Su aporte más útil es el devengo por hitos. Un plan de devengo (`hr.leave.accrual.plan`) tiene una lista de niveles o hitos, y cada nivel (`hr.leave.accrual.level`) define el arranque por días, meses o años de antigüedad, la frecuencia (diaria, semanal, mensual o anual), la cantidad devengada, un tope por periodo y un tope anual. El plan decide si el cambio de nivel surte efecto de inmediato o al final del periodo, si el saldo no usado se arrastra y en qué fecha caduca. Su calendario de trabajo (`resource.calendar`) tiene un campo de ausencias globales (`global_leave_ids`) donde pueden registrarse los festivos de la sede. Decisión: **estudiar y reimplementar**. La LGPL permitiría enlazar, pero el código depende del ORM de Odoo y no encaja en Supabase. Si algún día se quisiera incorporar código, sería una consulta jurídica previa.

**OrangeHRM** (GPL v3 [V], LICENSE leído en `OrangeHRM/orangehrm` main). Su capa de datos de derechos (`LeaveEntitlementDao`) separa el derecho de ausencia por tipo, con fechas de vigencia, número de días y un borrado lógico (`deleted`). Calcula el saldo válido con una consulta sobre los derechos que cubren la fecha y el consumo de cada solicitud. Ofrece asignación masiva por número de empleado. Decisión: **estudiar**. Es un monolito PHP y su licencia impide copiarlo. Su mayor enseñanza es el borrado lógico de derechos, que hay que cuidar cuando el libro es inmutable.

**Substrat, motor de ausencias** (`@substrat-run/engine-absence` 0.7.0, npm del 26 de noviembre de 2026 [V]; licencia AGPL-3.0-only en el package y archivo LICENSE de GNU Affero leído en `substrat-run/substrat` main [V]). Su README describe el modelo con claridad, y es la pieza con el diseño más cercano al que necesita OpskrOn. El libro solo admite inserciones: un devengo, una reserva, una corrección o una reversión son apuntes nuevos. El saldo es una función pura sobre los apuntes, sin contador almacenado que pueda desfasarse. Una solicitud solo puede reservar saldo si pasa por la máquina de estados `requested → approved | rejected → cancelled`, sin saltos. El motor tiene un suelo de saldo por tipo: con suelo cero rechaza el saldo negativo, y con suelo negativo admite anticipos sin cambiar código. El sujeto es una referencia opaca, y cada evento lleva una clave de sujeto que permite el borrado criptográfico. El motor declara que no conoce los festivos ni las reglas de devengo, que pertenecen a la capa vertical. Decisión: **estudiar y reimplementar**, sin copiar código, por AGPL. Las ideas de libro solo de inserción, saldo como suma y suelo por tipo se incorporan al diseño propio.

**Sesame HR** (comercial, propietario [R]). Su API pública no pudo leerse porque el dominio de documentación no resuelve desde esta sesión. Como alternativa, el paquete `n8n-nodes-sesame-hr` 0.1.0 (MIT [V], LICENSE leído en `ricardonldev/n8n-nodes-sesame-hr` master) muestra en su código los puntos de acceso que usa: `/v3/info`, `/v3/employees`, `/v1/work-entries`, `/v1/vacation-day-off-requests` y `/v1/absence-day-off-requests`, con aceptación y borrado por solicitud [V en el código del paquete]. Según una búsqueda, la autenticación es un token Bearer generado en el panel de administración y la región depende de la cuenta [R]. Decisión: **vigilar** como destino de exportación o de integración. El código del paquete sirve solo como referencia de endpoints, y no se incorpora porque su autor lo publica en una versión inicial.

**Factorial y Personio** (comerciales, propietarios). Sus documentaciones de API no se pudieron leer. Según búsquedas, Personio expone periodos de ausencia con certificado y Factorial tiene un recurso de ausencias por empleado [R]. Decisión: **pendiente de lectura**. Son benchmark de modelo, no piezas a incorporar.

Tabla de la familia:

| Pieza | Licencia | Actividad | Qué resuelve | Decisión |
|---|---|---|---|---|
| Frappe HRMS | GPL v3 [V] | Rama master leída; fecha NV | Libro de apuntes de ausencias, caducidad, arrastre, festivos por lista | Estudiar y reimplementar |
| Odoo hr_holidays y resource | LGPL v3 [V] | Rama master leída; versión alfa 20.1 [V en catálogo] | Devengo por hitos, topes, arrastre, ausencias globales de calendario | Estudiar y reimplementar; LGPL requiere revisión legal si se pensara incorporar código |
| OrangeHRM | GPL v3 [V] | Rama main leída; fecha NV | Derechos de ausencia con vigencia, saldo válido, borrado lógico | Estudiar |
| Substrat engine-absence | AGPL-3.0-only [V] | npm 0.7.0, 26-11-2026 [V] | Libro solo de inserción, saldo como suma, máquina de estados, suelo por tipo, borrado criptográfico | Estudiar y reimplementar; no incorporar |
| API de Sesame HR | Propietaria [R] | Documentación no leída | Ausencias, vacaciones, fichajes y empleados | Vigilar; pendiente de lectura oficial |
| n8n-nodes-sesame-hr | MIT [V] | npm 0.1.0, 15-11-2026 [V] | Puntos de acceso de Sesame en código | Vigilar; solo referencia de endpoints |
| Factorial y Personio | Propietarias [R] | Documentación no leída | Recursos de ausencia | Pendiente de lectura |

## 4. Familia 2: festivos y calendarios laborales

**holidays** (Python, MIT [V], texto leído en `vacanza/python-holidays` main; el campo de licencia de PyPI viene vacío, lo que se anota como discrepancia; versión 0.109 publicada el 17 de noviembre de 2026 [V]). Cada país es una clase. España está en `holidays/countries/spain.py` con subdivisiones AN, AR, AS, CB, CE, CL, CM, CN, CT, EX, GA, IB, MC, MD, ML, NC, PV, RI y VC, y la ciudad de Barcelona. El propio código dice que los festivos de Barcelona se contrastaron con fuentes oficiales solo entre 2012 y 2026. Cita como referencia el calendario del BOE de cada año [V en el código; contenido NV]. No cubre municipios distintos de Barcelona, así que los festivos locales son datos del tenant, como ya decía el catálogo. Decisión: **adoptar** como fuente de partida, en un paso de construcción que genere datos versionados por año y comunidad, cada fecha con su fuente. No se usa Python en tiempo de ejecución.

**date-holidays** (JavaScript, versión 3.40.0 publicada el 29 de noviembre de 2026 [V]; campo de licencia `ISC AND CC-BY-SA-4.0` [V]). El archivo LICENSE de `commenthol/date-holidays` separa dos licencias: el código es ISC y el archivo `holidays.yaml` está bajo CC BY-SA 4.0, con datos tomados de artículos de Wikipedia [V]. Su archivo `data/countries/ES.yaml` describe España con estados según ISO 3166-2 (AN a VC) y regiones para Canarias y Cataluña [V]. La cláusula de compartir igual de CC BY-SA obliga a licenciar bajo los mismos términos cualquier obra derivada de esos datos. Por eso no se copian sus datos al producto. Decisión: **vigilar**. Se puede usar solo como oráculo en pruebas internas tras una consulta jurídica.

**workalendar** (Python, MIT [V], LICENSE leído en `peopledoc/workalendar` master; versión 17.0.0 de PyPI, última subida el 1 de enero de 2023 [V]). Tiene un módulo `spain.py` con clases por comunidad, como `Andalusia`, `Catalonia` y `CanaryIslands` [V]. El fichero `spain.py` lleva fecha de 2021 dentro del paquete y la última subida a PyPI es de 2023, así que conviene tratarlo como desactualizado hasta comprobarlo. Decisión: **vigilar** como segunda lectura independiente en pruebas, porque dos librerías que no comparten datos permiten detectar discrepancias.

**spain-holidays** (npm, versión 2027.0.0 publicada el 5 de noviembre de 2026 [V]; licencia CC BY 4.0 en el LICENSE de `RB9744/spain-public-holidays` [V]). Su README afirma que lista los 9 festivos nacionales y los de las 17 comunidades, cada uno con el boletín oficial del que procede, y que lo mantiene un equipo del sitio SueldoClaro [V en el README]. Esa afirmación no se pudo contrastar con el BOE, que está bloqueado. Además el mantenedor es un sitio comercial. Decisión: **vigilar**. No se usa como fuente de datos sin contraste con el boletín de cada comunidad.

**Nager.Date** (MIT [V], LICENSE leído en `nager/Nager.Date` main). Su cobertura de España no se evaluó. Decisión: **vigilar**.

**Fuentes oficiales.** Según búsquedas [R], el BOE publica cada año el calendario laboral por resolución, y las comunidades publican su propio calendario en sus boletines. En datos.gob.es hay conjuntos parciales: Euskadi publica el calendario de 2026 en CSV, JSON, XML, Excel e iCal; Barcelona publica su calendario de fiestas laborales bajo CC BY 4.0; Madrid tiene un calendario de 2025 y un conjunto de solo festivos para 2013 a 2026; Castilla y León tiene festivos locales que proceden de los ayuntamientos y pueden estar incompletos. No existe un conjunto nacional consolidado [R]. Como el portal está bloqueado, estos datos no se leyeron. Decisión sobre la fuente oficial: **pendiente de lectura**, y la validación de 2027 debe hacerse contra el BOE y los boletines autonómicos antes de publicar nada.

Tabla de la familia:

| Pieza | Licencia | Actividad | Qué resuelve | Decisión |
|---|---|---|---|---|
| holidays (Python) | MIT [V] | PyPI 0.109, 17-11-2026 [V] | Festivos nacionales y autonómicos de España, con Barcelona | Adoptar como fuente de partida con revisión |
| date-holidays (JS) | ISC código; CC BY-SA 4.0 datos [V] | npm 3.40.0, 29-11-2026 [V] | Festivos por ISO 3166-2 para muchos países | Vigilar; no copiar datos |
| workalendar | MIT [V] | PyPI 17.0.0, última subida 01-01-2023 [V] | Festivos de España por comunidad, desactualizado | Vigilar; segunda lectura en pruebas |
| spain-holidays | CC BY 4.0 [V] | npm 2027.0.0, 05-11-2026 [V] | Festivos de 2027 con boletín citado; mantenido por un comercial | Vigilar; contrastar con el BOE |
| Nager.Date | MIT [V] | Actividad NV | Festivos de varios países, cobertura de España NV | Vigilar |
| BOE y datos.gob.es | Públicas [R] | No leído, bloqueado | Calendario oficial por año y conjuntos autonómicos | Pendiente de lectura |

## 5. Familia 3: formatos de exportación de variables de nómina

Esta es la familia con menos evidencia pública. No se encontró ninguna especificación pública y utilizable para importar horas, ausencias o pluses a los sistemas de nómina más usados en España. Sage ofrece un asistente de migración de A3Nom y, en Sage 200, importación masiva de incidencias que requiere diseñar una guía de importación con soporte técnico [R]. Holded publica plantillas de nómina básicas en Excel sin importación de variables [R]. Senior Novasoft, de origen brasileño, publica manuales de importación de nómina, pero no es un sistema español [R]. Ninguna de estas fuentes tiene columnas ni tipos de dato públicos para horas extras o pluses. Por eso el dato de cada formato es **NV**.

Para México hay una especificación pública, aunque no se pudo leer. El complemento de nómina del SAT forma parte del CFDI y debe validarse contra su XSD oficial. Según fuentes secundarias, la versión 1.2 revisión E tiene vigencia desde el 1 de enero de 2026 y amplía los catálogos de percepciones y deducciones [R]. El SAT está bloqueado, así que no se verificó la versión actual del XSD. Para la generación de XML hay dos paquetes de npm con licencia MIT verificada: `@nodecfdi/cfdi-core` 2.0.0, de 23 de noviembre de 2026, con herramientas base de CFDI [V en npm y LICENSE], y `@cfdi/complementos` 4.0.19, de 22 de julio de 2026, que declara complementos fiscales del SAT incluido el de nómina [V en npm y LICENSE; el código no se leyó]. Para el IMSS existe el sistema SUA, con exportación a texto y archivo de pago [R]. Su estructura de registros no se encontró en búsqueda y queda pendiente. En CONTPAQi Nóminas, la ficha de producto indica que se pueden capturar percepciones, deducciones e incidencias desde Excel y que existe importación de incidencias [R]. No se encontró su layout.

Propuesta de diseño, **[NV]**. Como no hay un formato español público, OpskrOn define un formato neutro de exportación con versión propia. Cada fila es una variable por trabajador y periodo, con su código de concepto interno, una cantidad, una unidad (horas, días o importe), el periodo y las referencias a los apuntes de origen. Cada cliente aporta una tabla de equivalencias de códigos hacia su sistema de nómina, y esa tabla es un dato versionado. El exportador produce CSV y XLSX con un encabezado que incluye la versión del formato. Los adaptadores por sistema, como CFDI de nómina para México o un fichero de importación de un sistema español, se construyen solo cuando un cliente real aporte la plantilla de su gestoría y la validación con datos sintéticos. Esto evita inventar columnas que luego no existan.

Tabla de la familia:

| Pieza | Licencia | Actividad | Qué resuelve | Decisión |
|---|---|---|---|---|
| CFDI complemento de nómina (SAT) | Estándar público [R] | Lectura bloqueada | Formato fiscal de nómina en México | Pendiente de lectura; fuera del MVP |
| @nodecfdi/cfdi-core | MIT [V] | npm 2.0.0, 23-11-2026 [V] | Herramientas base de CFDI | Vigilar si México entra en alcance |
| @cfdi/complementos | MIT [V] | npm 4.0.19, 22-07-2026 [V] | Complementos del SAT, declara nómina | Vigilar; código no leído |
| SUA del IMSS | Formato público [R] | No leído | Cotizaciones y días cotizados en texto | Pendiente de lectura |
| Sage A3Nom y Sage 200 | Propietario [R] | Foros y comunidad | Migración e incidencias masivas | Pendiente; pedir plantilla a una gestoría piloto |
| Holded, CONTPAQi | Propietarios [R] | Fichas y blogs | Plantillas básicas y captura desde Excel | Pendiente de layout real |

## 6. Familia 4: convenios y reglas como datos versionados

El convenio colectivo fija días de vacaciones, jornadas máximas, descansos entre jornadas y pluses, y cambia por sector y provincia. Según fuentes secundarias, el artículo 38 del Estatuto de los Trabajadores fija un mínimo de treinta días naturales de vacaciones anuales, que los convenios pueden mejorar [R]. El texto oficial no se pudo leer. Las reglas de convenio son, por tanto, datos con fecha de vigencia, no código. Esta es la misma convención que ya se propuso para los paneles y para los turnos.

Para el registro de convenios, el Ministerio de Trabajo ofrece la consulta pública REGCON. Según un resumen de búsqueda, publica cada mes los datos procesados en el mes anterior [R]. No se pudo verificar si hay una descarga en formato legible por máquina.

Sobre motores de reglas, se leyeron cuatro opciones. `json-rules-engine` 7.3.1 (ISC [V], LICENSE leído en `cachecontrol/json-rules-engine` master; npm del 20 de febrero de 2025 [V]) expresa reglas en JSON, pero está pensado para ejecutarse en JavaScript y su última versión tiene más de un año. `json-logic-js` 2.0.5 (MIT [V], LICENSE leído en `jwadhams/json-logic-js` master; npm del 9 de julio de 2024 [V]) serializa expresiones lógicas en JSON, lo que encaja con reglas simples y auditables. `@gorules/zen-engine` 2.1.12 (MIT [V], LICENSE leído en `gorules/zen` master; npm del 20 de noviembre de 2026 [V]) ejecuta tablas de decisión; su núcleo es nativo y no se ha probado en Edge Functions [NV]. `Open Policy Agent` (Apache 2.0 [V], LICENSE leído en `open-policy-agent/opa` main) usa el lenguaje Rego y es una herramienta de políticas de infraestructura, demasiado pesada para reglas de convenio.

Propuesta de diseño, **[NV]**. Una regla de convenio es un registro con convenio, versión, vigencia desde y hasta, la condición en forma de expresión JSON y el efecto (un límite, un descanso mínimo o un plus). Los cambios crean versiones nuevas y no modifican las anteriores. Cada evaluación guarda la versión usada, de modo que el aviso de incumplimiento se puede reconstruir. El aviso es orientativo, como fija la decisión de producto. El formato de expresión puede inspirarse en `json-logic-js`, validarse con zod y ejecutarse con un evaluador propio pequeño. Decisión: **adaptar** el formato y **construir** el evaluador. Se evalúa `json-logic-js` en un prototipo antes de decidir si basta.

Tabla de la familia:

| Pieza | Licencia | Actividad | Qué resuelve | Decisión |
|---|---|---|---|---|
| json-logic-js | MIT [V] | npm 2.0.5, 09-07-2024 [V] | Expresiones JSON para reglas simples | Adaptar el formato tras prototipo |
| json-rules-engine | ISC [V] | npm 7.3.1, 20-02-2025 [V] | Reglas JSON con motor en JavaScript | Vigilar |
| @gorules/zen-engine | MIT [V] | npm 2.1.12, 20-11-2026 [V] | Tablas de decisión | Vigilar; probar en Edge Functions |
| Open Policy Agent | Apache 2.0 [V] | Rama main leída | Políticas en Rego | Descartar para el MVP |
| REGCON | Consulta pública [R] | No leído, bloqueado | Registro oficial de convenios | Pendiente de lectura |

## 7. Lo que se estudia y no se incorpora

Por las reglas de copia de `CLAUDE.md`, no se incorpora código de Frappe HRMS, OrangeHRM, Odoo ni Substrat. Se describe su modelo y se reimplementa desde cero. El formato de expresión JSON y el libro de ausencias son diseño propio. No se toma ningún texto ni imagen de los proyectos. Tampoco se incorpora el paquete `n8n-nodes-sesame-hr`, aunque es MIT, porque es una pieza inicial de un autor individual y solo aporta nombres de endpoints.

## 8. Reservas para futuras actualizaciones

Lo útil que no se usa todavía, con su licencia y su enlace:

1. `@gorules/zen-engine`, MIT [V], https://github.com/gorules/zen. Tablas de decisión para convenios si las reglas crecen y la prueba en Edge Functions funciona.
2. `workalendar`, MIT [V], https://github.com/peopledoc/workalendar. Segunda lectura de festivos de España para pruebas.
3. `@nodecfdi/cfdi-core`, MIT [V], https://github.com/nodecfdi/cfdi-core, y `@cfdi/complementos`, MIT [V], https://github.com/MisaelMa/node-cfdi. Si México entra en alcance.
4. `Nager.Date`, MIT [V], https://github.com/nager/Nager.Date. Cobertura de España por evaluar.
5. `json-logic-js`, MIT [V], https://github.com/jwadhams/json-logic-js. Candidato a formato de expresión.
6. Substrat `engine-absence`, AGPL-3.0 [V], https://github.com/substrat-run/substrat. Solo como estudio; no incorporar.

## 9. Propuesta de modelo de datos neutro, [NV]

Las tablas propuestas siguen las convenciones de la nota de paneles: `tenant_id` en todas, RLS en cada una y versiones con `valid_from` y `valid_to`.

- `leave_type`: tipo de ausencia por tenant, con indicador de si cuenta festivos, de si puede tener saldo negativo y de si es sin sueldo.
- `leave_entitlement`: derecho de devengo por trabajador o por convenio, con su plan y su vigencia.
- `leave_ledger_entry`: apunte solo de inserción con tipo (devengo, reserva, corrección, caducidad, reversión), cantidad, periodo, referencia a la solicitud y hash del apunte anterior, en línea con la cadena del libro inmutable.
- `leave_request`: solicitud con estados `requested`, `approved`, `rejected` y `cancelled`, y transiciones que solo se pueden hacer desde la acción de decisión.
- `holiday_calendar_version` y `holiday_day`: calendario por año y comunidad con la fuente de cada fecha y su revisión.
- `rule_set_version`: reglas de convenio versionadas, con su evaluación registrada.
- `payroll_variable` y `payroll_code_map`: variables de exportación y equivalencias de códigos por cliente.

El borrado de datos personales choca con un libro inmutable. Substrat resuelve la tensión con borrado criptográfico, es decir, cifrando los datos del sujeto con una clave que se destruye al ejercer el derecho de supresión. Ese patrón es una propuesta para revisar junto con el diseño del libro de evidencia, y no se decide aquí.

## 10. Riesgos y consultas legales

Hay cuatro puntos que requieren una consulta jurídica antes de construir o de publicar. Primero, la cláusula de compartir igual de CC BY-SA 4.0 de los datos de `date-holidays`. Segundo, si el uso de datos de festivos de terceros como `spain-holidays` obliga a algo más que citar la fuente. Tercero, la LGPL de Odoo, que hace falta confirmar si nunca se incorpora código. Cuarto, las ausencias por enfermedad o accidente pueden ser datos de salud en el sentido del RGPD, a confirmar con el abogado. El libro debe registrar la categoría de ausencia y no el diagnóstico, y la retención de esos apuntes debe fijarse con el abogado.

Además, el cálculo de saldos y de variables afecta a la nómina. Un error de devengo tiene coste económico para el cliente y para el trabajador. Por eso el módulo necesita pruebas con casos de convenio reales y una conciliación con el sistema del cliente antes de cualquier exportación en vivo. Ningún cálculo debe salir a un sistema de nómina sin esa prueba.

## 11. Lo que queda por leer

1. Documentación oficial de la API de Sesame HR, bloqueada en `apidocs.sesametime.com`.
2. Documentación de APIs de Factorial y Personio, bloqueada.
3. Texto consolidado del Estatuto de los Trabajadores, artículos 34 y 38, y calendario laboral del BOE para 2027, bloqueado en `www.boe.es`.
4. Conjuntos de datos autonómicos en `datos.gob.es`, bloqueado.
5. XSD y guía de llenado del complemento de nómina del SAT, bloqueado en `www.sat.gob.mx`.
6. Especificación del SUA del IMSS. La página `imss.gob.mx/patrones/sua` apareció en búsqueda y no se abrió.
7. REGCON: consulta pública y formato de descarga. No se intentó la lectura.
8. Layouts reales de importación de A3Nom, Sage 200, Holded y CONTPAQi. Para leerlos hace falta una plantilla que una gestoría piloto facilite con datos sintéticos.
9. Código de `Frappe HRMS` (`leave_application.py` y `allocation.py`) y de `Odoo` (`allocation.py`, más de 80 KB) para describir la caducidad y el arrastre con más detalle.
10. Código de `@cfdi/complementos` para confirmar qué versión de nómina implementa.
11. Cobertura de España de `Nager.Date`.
12. Fechas de último commit de los repositorios, con la API de GitHub habilitada.
13. Comportamiento de `@gorules/zen-engine` en Edge Functions de Supabase.
14. Validación de los festivos de 2027 contra el BOE y los boletines de las 17 comunidades, además de Ceuta y Melilla.

## 12. Dudas abiertas

1. Si el libro de ausencias comparte cadena con el libro de evidencia o tiene la suya propia.
2. Qué categorías de ausencia se registran, y con qué retención, según el abogado.
3. Si el borrado criptográfico por trabajador es aceptable para el libro inmutable, o si la supresión se limita a los datos personales fuera del libro.
4. Qué sistema de nómina usa el primer piloto y si acepta un fichero neutro con su tabla de códigos.
5. Si México entra en alcance en el primer año, lo que decide si se revisa el complemento de nómina del SAT.
6. Quién mantiene la tabla de festivos locales de cada sede.

## Referencias

- Frappe HRMS, LICENSE: https://raw.githubusercontent.com/frappe/hrms/master/license.txt [V]
- Frappe HRMS, leave_ledger_entry: https://raw.githubusercontent.com/frappe/hrms/master/hrms/hr/doctype/leave_ledger_entry/leave_ledger_entry.py [V]
- Odoo, LICENSE y COPYRIGHT: https://raw.githubusercontent.com/odoo/odoo/master/LICENSE [V]
- Odoo, hr_leave_accrual_plan: https://raw.githubusercontent.com/odoo/odoo/master/addons/hr_holidays/models/hr_leave_accrual_plan.py [V]
- Odoo, hr_leave_accrual_plan_level: https://raw.githubusercontent.com/odoo/odoo/master/addons/hr_holidays/models/hr_leave_accrual_plan_level.py [V]
- Odoo, resource_calendar: https://raw.githubusercontent.com/odoo/odoo/master/addons/resource/models/resource_calendar.py [V]
- OrangeHRM, LICENSE y LeaveEntitlementDao: https://raw.githubusercontent.com/OrangeHRM/orangehrm/main/LICENSE [V]
- Substrat, LICENSE: https://raw.githubusercontent.com/substrat-run/substrat/main/LICENSE [V]; README del paquete: https://registry.npmjs.org/@substrat-run%2fengine-absence [V]
- n8n-nodes-sesame-hr, LICENSE y código: https://raw.githubusercontent.com/ricardonldev/n8n-nodes-sesame-hr/master/LICENSE [V]
- holidays, LICENSE: https://raw.githubusercontent.com/vacanza/holidays/main/LICENSE [V]; PyPI: https://pypi.org/pypi/holidays/json [V]; código de España: holidays/countries/spain.py en el wheel 0.109 [V]
- date-holidays, LICENSE: https://raw.githubusercontent.com/commenthol/date-holidays/master/LICENSE [V]; npm: https://registry.npmjs.org/date-holidays [V]
- workalendar, LICENSE: https://raw.githubusercontent.com/peopledoc/workalendar/master/LICENSE [V]; PyPI: https://pypi.org/pypi/workalendar/json [V]
- spain-holidays, LICENSE: https://raw.githubusercontent.com/RB9744/spain-public-holidays/main/LICENSE [V]; npm: https://registry.npmjs.org/spain-holidays [V]
- Nager.Date, LICENSE: https://raw.githubusercontent.com/nager/Nager.Date/main/LICENSE [V]
- json-logic-js, LICENSE: https://raw.githubusercontent.com/jwadhams/json-logic-js/master/LICENSE [V]
- json-rules-engine, LICENSE: https://raw.githubusercontent.com/cachecontrol/json-rules-engine/master/LICENSE [V]
- @gorules/zen-engine, LICENSE: https://raw.githubusercontent.com/gorules/zen/master/LICENSE [V]
- Open Policy Agent, LICENSE: https://raw.githubusercontent.com/open-policy-agent/opa/main/LICENSE [V]
- @nodecfdi/cfdi-core, LICENSE: https://raw.githubusercontent.com/nodecfdi/cfdi-core/main/LICENSE [V]
- @cfdi/complementos, LICENSE: https://raw.githubusercontent.com/MisaelMa/node-cfdi/main/LICENSE [V]
- Búsquedas de contexto [R]: REGCON, Estatuto de los Trabajadores artículo 38, datos abiertos de calendarios laborales, SUA, CFDI nómina, A3Nom y Sage, Sesame HR API. Las URL concretas de cada resultado figuran en las búsquedas y no se han leído en origen.

Bloqueados y no leídos: https://www.boe.es, https://datos.gob.es, https://www.sat.gob.mx, https://apidocs.sesametime.com, https://apidoc.factorialhr.com, https://developer.personio.de.
