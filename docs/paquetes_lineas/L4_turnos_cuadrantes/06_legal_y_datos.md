# L4, Turnos y cuadrantes: marco legal y de datos

Versión 0.2, borrador del 24 de noviembre de 2026. Este documento **no es asesoramiento legal**. Resume lo leído, con su fuente y su marca, para que un abogado laboralista y uno de protección de datos lo revisen. Kanten Ops entrega herramientas y evidencia. La responsabilidad laboral y legal de la planificación recae en la empresa cliente, como establecen los Términos de Servicio previstos (CLAUDE.md, sección 6).

Marcas: **V** leído hoy en texto oficial consolidado del BOE (datos abiertos del BOE, consultado el 21 de noviembre de 2026, versión consolidada vigente en esa fecha), **R** fuente secundaria, **NV** sin verificar. Una lectura V acredita el texto leído, no su interpretación. Si la norma cambió después del 21 de noviembre de 2026, este documento queda desfasado.

## 1. Cómo se reparte la regulación de turnos y descansos

Tres planos distintos, que el producto no mezcla.

1. **La ley fija mínimos y máximos comunes**, con delegaciones expresas al convenio colectivo o al acuerdo entre empresa y representantes. Es lo que L4 incorpora como configuración estándar.
2. **Reales decretos sectoriales** amplían o limitan jornada y descansos para ciertos trabajos, con compensación. Son opciones desactivadas por defecto.
3. **Convenio colectivo, acuerdo de empresa y contrato** concretan o mejoran. Su contenido no se ha leído en este paquete. Cualquier valor de convenio es NV hasta que el cliente lo declare con su fuente.

## 2. Estatuto de los Trabajadores, texto refundido (Real Decreto Legislativo 2/2015)

Fuente: https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430. Versiones consolidadas leídas: art. 12 de 19 de noviembre de 2026, art. 34 de 30 de junio de 2023, art. 35 y art. 36 de 13 de noviembre de 2015, art. 37 de 23 de octubre de 2026, art. 41 de 13 de noviembre de 2015, art. 64 en su redacción vigente el 21 de noviembre de 2026.

| Materia | Texto leído | Común o del convenio | Uso en L4 | Marca |
|---|---|---|---|---|
| Jornada máxima, art. 34.1 | 40 horas semanales de trabajo efectivo de promedio anual. La duración la pactan convenio o contrato | Máximo común, pacto del convenio | Acumulado planificado informativo | V |
| Distribución irregular, art. 34.2 | Por convenio o acuerdo. Sin pacto, la empresa puede distribuir de forma irregular el 10 por ciento, respetando descansos y con preaviso mínimo de cinco días. Compensación en doce meses sin pacto | Delegada al convenio, con reglas supletorias | Parámetro de preaviso, 5 días por defecto, exigible en rigor a ese caso | V |
| Descanso y jornada diaria, art. 34.3 | Doce horas mínimo entre jornadas. Nueve horas diarias de trabajo efectivo salvo otra distribución por convenio o acuerdo. Menores: ocho | Doce: común. Nueve: supletorio | Reglas de descanso y de jornada diaria | V |
| Pausa, art. 34.4 | Quince minutos si la jornada continuada excede de seis horas, computable si lo establece convenio o contrato. Menores: treinta minutos si excede de cuatro horas y media | Pausa común. Computo del convenio | Regla de pausa y atributo "pausa computable" | V |
| Calendario laboral, art. 34.6 | La empresa lo elabora cada año y lo expone en cada centro | Común | Vista exponible. No sustituye al calendario oficial | V |
| Registro de jornada, art. 34.9 | Registro diario con horario concreto de inicio y fin, organizado por negociación colectiva, acuerdo o decisión del empresario previa consulta. Conservación de cuatro años | Común | La evidencia está en L1. El cuadrante no es el registro | V |
| Adaptación de jornada, art. 34.8 | Derecho a solicitar adaptaciones por conciliación, con negociación de hasta quince días | Común, con desarrollo del convenio | L4 solo registra tipo y estado. Lo gestiona la empresa | V |
| Horas extra, art. 35 | Horas sobre la jornada ordinaria máxima, abonadas o compensadas según convenio o contrato, máximo de ochenta al año con excepciones | Mixto | Cantidades de exceso planificado, sin abono ni compensación | V |
| Nocturno, art. 36.1 | Franja de 22:00 a 06:00. Ocho horas de promedio en quince días y sin horas extra para nocturnos. Nocturno es quien realiza normalmente al menos tres horas en esa franja o un tercio de su jornada anual. Debe informarse a la autoridad laboral si es regular | Común | Marca por turno y aviso de promedio. "Normalmente" y la base del promedio son interpretación NV | V el texto |
| Retribución nocturna, art. 36.2 | La fija la negociación colectiva | Convenio | **Fuera de L4**: es nómina | V |
| Turnos, art. 36.3 | En procesos continuos de 24 horas, ningún trabajador más de dos semanas consecutivas de noche salvo adscripción voluntaria | Común con condición | Aviso de noches consecutivas con parámetro de proceso continuo | V |
| Salud, art. 36.4 | Evaluación gratuita de salud antes y durante el trabajo nocturno. Derecho a destino diurno si hay problemas ligados | Común | L4 no guarda datos de salud | V |
| Descanso semanal, art. 37.1 | Día y medio ininterrumpido, acumulable hasta catorce días. Menores: dos días | Común, con regímenes alternativos del art. 34.7 | Regla semanal. La conversión a 36 horas y el modo de acumulación son interpretación NV | V el texto |
| Parcial, art. 12.4 y 12.5 | Con jornada partida, una sola interrupción salvo convenio. Resumen mensual conservado cuatro años. Horas complementarias con pacto escrito y preaviso de tres días | Común con delegación | Aviso de interrupciones. No gestiona pactos | V |
| Modificación sustancial, art. 41.1 | Entre otras, jornada, horario y régimen de turnos, con su procedimiento | Común | L4 no califica un cambio como sustancial | V el listado |
| Información, art. 64.4 d y 64.5 f | El comité tiene derecho a conocer los parámetros de algoritmos o sistemas de IA que afecten a condiciones de trabajo y a ser consultado sobre sistemas de organización y control del trabajo | Común | Guion de consulta. Reglas legibles | V el texto, NV el alcance sobre L4 |

## 3. Real Decreto 1561/1995, jornadas especiales de trabajo

Fuente: https://www.boe.es/buscar/act.php?id=BOE-A-1995-21346, versión consolidada leída el 21 de noviembre de 2026 (artículos 1 a 4, 19, 22, 32 y 33 en su redacción de 1995, con modificaciones posteriores en otros artículos). Se aplica en las actividades que contempla y, en sus capítulos I, II y IV, a trabajadores mayores de 18 años (art. 1, V). Las reducciones de los descansos deben compensarse con descansos alternativos y esa compensación no se sustituye por dinero salvo excepciones (art. 2, V).

| Artículo | Contenido | Marca |
|---|---|---|
| 3 | Empleados de fincas urbanas: al menos diez horas consecutivas de descanso entre jornadas, compensando la diferencia hasta doce por periodos de hasta cuatro semanas | V |
| 4 | Guardas y vigilantes no ferroviarios con cuidado de una zona limitada y lugar para descansar: tiempo de trabajo de hasta doce horas diarias | V |
| 19 | Trabajo a turnos: acumulación por hasta cuatro semanas del medio día de descanso semanal. En el cambio de turno, el descanso entre jornadas puede bajar hasta siete horas ese día, compensando hasta doce en los días siguientes | V |
| 22 | Jornadas fraccionadas del sector servicios que se extienden de forma discontinua más de doce horas diarias: descanso entre jornadas de hasta nueve horas si hay un descanso ininterrumpido de al menos cinco horas en la jornada, por convenio o acuerdo | V |
| Disposición adicional cuarta | Su título menciona la prohibición del trabajo nocturno de menores de 18 años. Texto no leído | V el título, NV el contenido |

## 4. Infracciones y sanciones

Fuente: Real Decreto Legislativo 5/2000 (LISOS), https://www.boe.es/buscar/act.php?id=BOE-A-2000-15060, art. 7, leído el 21 de noviembre de 2026.

* Constituye infracción grave la transgresión de las normas y límites legales o pactados en materia de jornada, trabajo nocturno, horas extraordinarias, horas complementarias, descansos, vacaciones, permisos, registro de jornada y, en general, el tiempo de trabajo de los arts. 12, 23 y 34 a 38 del Estatuto (art. 7.5, V).
* También es grave la modificación sustancial de condiciones impuesta unilateralmente sin acudir a los procedimientos del art. 41 o del art. 82.3 del Estatuto (art. 7.6, V).
* La horquilla de 751 a 7.500 euros por infracción grave procede de la auditoría D del repositorio (V allí, no releída en esta fase) y de fuentes secundarias (R). Cada infracción y su graduación las decide la autoridad laboral.

Consecuencia de producto: un cuadrante que incumple un límite expone al cliente, y por eso existen los avisos. Un aviso ausente no significa que el cuadrante sea conforme, y el texto de los avisos lo dice.

## 5. Protección de datos

| Materia | Contenido | Fuente | Marca |
|---|---|---|---|
| LOPDGDD art. 87 | Intimidad en el uso de dispositivos digitales puestos a disposición por el empleador. El empleador debe establecer criterios de uso con participación de los representantes e informar a los trabajadores | https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673, versión de 7 de diciembre de 2018 | V |
| LOPDGDD art. 88 | Derecho a la desconexión digital fuera del tiempo de trabajo, política interna previa audiencia de los representantes | Idem | V |
| LOPDGDD art. 90 | Geolocalización laboral con información previa, expresa, clara e inequívoca y derechos de acceso, rectificación, limitación y supresión | Idem | V |
| LOPDGDD art. 28.2 | Riesgos mayores en tratamientos que afecten a categorías especiales o puedan causar discriminación. Valoración de la evaluación de impacto | Idem | V |
| RGPD, categorías especiales (art. 9), decisiones automatizadas (art. 22), supresión (art. 17), evaluación de impacto (art. 35), transferencias (arts. 44 a 49), papel de responsable y encargado | Aplicación al cuadrante y al cruce con L1 | Reglamento (UE) 2016/679, no abierto en esta fase | NV |
| Guía de la AEPD sobre control de la jornada y biometría | La guía de noviembre de 2023 exige justificar el uso de biometría y no admite el consentimiento como base, según la lectura directa del informe E. La nota de la sentencia de la Audiencia Nacional de 30 de junio de 2026 que la anuló por razones formales procede de la documentación del repositorio. L4 no usa biometría | Documento del modelo de presencia e informe E | R |
| Reglamento (UE) 2024/1689 de IA y ómnibus 2026/1744 | El empleo y la gestión de trabajadores figura entre los usos de alto riesgo del anexo III, aplicable desde el 2 de diciembre de 2027. L4 no incluye propuesta automática ni puntuación de personas | Plan de negocio, sección 0 | R, con clasificación del producto NV |

Efecto de la desconexión digital sobre el producto: L4 incluye una ventana de silencio para los avisos push. Que un aviso no se envíe en la ventana no sustituye la política interna de la empresa ni el deber de preaviso.

## 6. Registro digital y convenios

**Real decreto del registro digital.** No se ha confirmado su publicación a 21 de noviembre de 2026. El último dato de la auditoría D es que no figuraba en el Consejo de Ministros del 15 de septiembre de 2026 (R). El estudio del panorama competitivo (24 de noviembre de 2026) añade que el Consejo de Estado emitió un dictamen crítico el 23 de marzo de 2026, que el Ministerio de Trabajo declaró a principios de octubre que esperaba llevarlo al Consejo de Ministros ese mes y que las fuentes más recientes, hasta el 21 de octubre, no confirman su aprobación (R). Falta leer el BOE y La Moncloa. Estado actual: NV. La configuración por datos de L4 permite adaptar campos y formato, pero el registro lo ofrece L1.

**Convenios colectivos.** Ninguno se ha leído, así que cualquier regla de convenio es NV. Kanten no ofrecerá plantillas por convenio sin revisar cada texto, su vigencia y su ámbito, y sin un responsable de mantenerlas.

**Jornada.** El art. 34.1 leído indica 40 horas semanales de promedio anual. Una jornada pactada inferior se parametriza con su fuente. Los cambios legales posteriores hay que vigilarlos en el BOE (NV).

## 7. Lo que L4 no hace, por diseño

* No calcula salarios, pluses (nocturnidad, festivos, otros), horas extraordinarias pagadas ni vacaciones devengadas.
* No decide si un cambio de turno es una modificación sustancial, si una distribución es irregular ni si un descanso queda compensado.
* No certifica el cumplimiento de ley ni de convenio. No hay sello de conformidad.
* No sustituye el registro de jornada, el calendario laboral, el libro de subcontratación ni el expediente de adaptación de jornada.
* No toma decisiones sobre trabajadores. Un aviso o una discrepancia los interpreta una persona.

## 8. Qué debe revisar un abogado antes de usar este paquete

**Laboralista.** La conversión del descanso semanal a 36 horas y el modo de acumulación en 14 días. La base del promedio nocturno y la definición de "normalmente". El preaviso de cinco días y cuándo es exigible. Los textos de descargo de cada aviso y de la activación del módulo. Si un cambio publicado puede ser una modificación sustancial. La consulta a la representación (art. 64.5 f) y la información sobre algoritmos (art. 64.4 d). Las suplencias con pase: alta en Seguridad Social y responsabilidad del cliente. Los regímenes sectoriales de seguridad privada, sanidad, construcción y transporte.

**Protección de datos.** Reparto de papeles y contrato de encargo, con lista de subencargados. Si el hash seudonimizado del libro es dato personal y la validez del borrado criptográfico. Evaluación de impacto del cruce con L1. Retención y la propuesta de cuatro años. Datos especiales en solicitudes y ausencias. Efecto del art. 22 del RGPD y del reglamento de IA si se añade propuesta automática. Texto informativo versionado y su aceptación.

## 9. Fuentes

* Estatuto de los Trabajadores: https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430 (consolidado, leído el 21 de noviembre de 2026).
* Real Decreto 1561/1995: https://www.boe.es/buscar/act.php?id=BOE-A-1995-21346 (consolidado, leído el 21 de noviembre de 2026).
* LISOS: https://www.boe.es/buscar/act.php?id=BOE-A-2000-15060 (consolidado, leído el 21 de noviembre de 2026).
* LOPDGDD: https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673 (consolidada, leída el 21 de noviembre de 2026).
* Plan de negocio y producto, auditoría D y documento del modelo de presencia del repositorio, para los datos marcados R.
