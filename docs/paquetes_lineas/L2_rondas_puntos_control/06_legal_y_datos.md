# L2 Rondas y puntos de control: marco legal y de datos

Versión 0.2, 24 de noviembre de 2026. Este documento solo marca y resume con su fuente. **No es asesoramiento jurídico.** Cada punto debe revisarlo un abogado en España antes de comercializar la línea. Las marcas son **[V]** leído hoy en texto oficial, **[R]** fuente secundaria o documento interno del repositorio que declara haberlo leído, **[NV]** sin verificar o inferencia. Las inferencias de este documento sobre cómo se aplica una norma a OpskrOn son siempre **[NV]**, aunque el texto de la norma sea **[V]**.

## 1. Ley 5/2014, de Seguridad Privada

### 1.1 Qué se leyó

El 21 de noviembre de 2026 se descargó el texto consolidado de la Ley 5/2014, de 4 de abril, desde la API de datos abiertos del BOE (identificador BOE-A-2014-3649). Los metadatos de esa respuesta indican estado de consolidación finalizado, norma no derogada y fecha de actualización del 26 de enero de 2026 **[V]**. Se leyeron completos los artículos 1 a 8, los artículos 40 y 41 en lo que afecta a las rondas, y el arranque de los artículos 57 a 59. No se leyó el reglamento de desarrollo ni las órdenes ministeriales que desarrollan la ley, ni la jurisprudencia o las resoluciones administrativas, y ninguna interpretación del Ministerio del Interior. Las consecuencias que siguen son inferencias **[NV]**.

### 1.2 Qué dice el texto **[V]**

| Artículo | Contenido leído |
|---|---|
| 5.1.a | Es actividad de seguridad privada «la vigilancia y protección de bienes, establecimientos, lugares y eventos, tanto públicos como privados, así como de las personas que pudieran encontrarse en los mismos» |
| 5.1.f | También lo es la instalación y mantenimiento de aparatos, equipos, dispositivos y sistemas de seguridad conectados a centrales receptoras de alarmas o a centros de control o de videovigilancia |
| 5.1.g | Y la explotación de centrales para la conexión, recepción, verificación y, en su caso, respuesta y transmisión de las señales de alarma, así como la monitorización de cualesquiera señales de dispositivos auxiliares para la seguridad de personas, de bienes o de cumplimiento de medidas impuestas, y la comunicación a las fuerzas y cuerpos de seguridad |
| 5.2 | Los servicios de las letras a a g solo pueden prestarse por empresas de seguridad privada |
| 5.3 | Las entidades públicas o privadas pueden constituir, con autorización previa, centrales receptoras de alarmas de uso propio, sin dar servicio a terceros |
| 6.1.a y 6.1.b | Quedan fuera de la ley la fabricación, comercialización, venta, entrega, instalación o mantenimiento de elementos o productos de seguridad, y de equipos técnicos de seguridad electrónica, y su instalación y mantenimiento siempre que no estén conectados a centrales de alarma o a centros de control o de videovigilancia |
| 6.2.d | Quedan fuera, salvo que impliquen la asunción o realización de servicios o funciones de seguridad privada, las tareas de comprobación y control del estado y funcionamiento de calderas, bienes e instalaciones en general, para garantizar su conservación y funcionamiento |
| 7.1, segundo párrafo | Cuando los interesados sean empresas o entidades, «en ningún caso utilizarán a sus empleados para el desarrollo de las funciones previstas en la presente ley, reservadas a las empresas y el personal de seguridad privada» |
| 41.1.e | Los servicios de ronda o de vigilancia discontinua, «consistentes en la visita intermitente y programada a los diferentes puestos de vigilancia establecidos o a los distintos lugares objeto de protección», se cuentan entre los servicios de vigilancia y protección referidos al artículo 5.1.a, que se prestan por vigilantes de seguridad o guardas rurales, y pueden prestarse fuera de los edificios sin autorización previa |
| 57.1.a | Infracción muy grave de una empresa: prestar servicios de seguridad privada a terceros sin autorización o sin la declaración responsable que corresponda |
| 59.1.a | Infracción muy grave del usuario: contratar o utilizar a sabiendas los servicios de empresas carentes de la autorización o declaración responsable necesaria |

### 1.3 Qué implica para L2 **[NV]**

**Una ronda de vigilancia en una instalación de seguridad privada sí tiene implicaciones, y son de dos clases.**

La primera clase afecta al **cliente de OpskrOn**. El artículo 41.1.e sitúa las rondas dentro de los servicios de vigilancia y protección, y el 5.2 los reserva a empresas de seguridad privada. Un cliente que sea una empresa de seguridad privada y lo use para sus vigilantes está en el ámbito de la ley y le corresponden sus obligaciones, que OpskrOn no asume ni sustituye. Un cliente que no lo sea y quiera usar L2 para que su propia plantilla haga rondas de vigilancia de sus instalaciones corre el riesgo que describe el artículo 7.1, segundo párrafo, que impide a una empresa utilizar a sus empleados para funciones reservadas. Hasta dónde llega esa reserva, y si una ronda de comprobación sin función de seguridad queda en el artículo 6.2.d, es una pregunta jurídica concreta **[NV]**. De ahí que el producto no pueda ofrecer la plantilla de vigilancia a cualquier tenant.

La segunda clase afecta a **OpskrOn**. OpskrOn vende software y hardware, que la ley deja fuera en su artículo 6.1 mientras no estén conectados a centrales de alarmas o a centros de control o de videovigilancia. Lo que no consta en los artículos leídos es la definición de «centro de control», de modo que no puede afirmarse si un panel donde un supervisor ve alertas de ronda lo es. El riesgo es que OpskrOn, o un operador suyo, pase a **monitorizar, verificar o responder** a las alertas de sus clientes, lo que se parecería a la letra g del 5.1. Por eso el diseño y la oferta toman estas decisiones **[NV, propuestas de producto, no conclusiones jurídicas]**:

1. OpskrOn nunca atiende ni monitoriza las alertas de un cliente. Las reciben las personas que el cliente designa.
2. OpskrOn no comunica nada a las fuerzas y cuerpos de seguridad. El producto no incluye una función de aviso a emergencias.
3. L2 no se vende como servicio de vigilancia ni de alarma, ni se describe con esas palabras. La oferta habla de «control de rondas» y «evidencia», no de «seguridad».
4. La plantilla P-L2-02 de vigilancia solo se activa en un tenant que declara por escrito ser una empresa de seguridad privada autorizada o sometida a declaración responsable, con su número de registro. **OpskrOn no verifica esa declaración**, solo la exige y la guarda. Esa regla pone la responsabilidad de la habilitación en el cliente, y es un compromiso contractual que debe revisar un abogado.
5. Para tenants que no se declaran de seguridad privada, la oferta y la ayuda en pantalla usan rondas de limpieza, mantenimiento, inspección y cierre, y el catálogo de vocabulario no incluye términos reservados.
6. No hay integración con centrales receptoras de alarmas ni con paneles de alarma en L2. La integración de corroboración externa del modelo F con alarmas (desarmado de alarma) está aplazada, y cuando se plantee exigirá su propia revisión.

Esto concuerda con la auditoría legal, que ya marcó la ley como «condicional» para L2 y L6 y pidió confirmar que no se presta vigilancia ni central receptora de alarmas sin autorización, con marca NV **[R, auditoría D]**. Quien revise debe decir si las seis decisiones bastan, si las declaraciones del tenant son suficientes y qué cláusulas protegen a OpskrOn.

## 2. Protección de datos

| Punto | Estado | Fuente |
|---|---|---|
| Reparto de papeles: el cliente es responsable del tratamiento y OpskrOn, encargado, con contrato de encargo del artículo 28 del RGPD | **[R]**, contenido de los artículos sin releer | Modelo de presencia sección 8 y auditoría D |
| El artículo 90 de la LOPDGDD exige información previa, expresa y clara a trabajadores y representantes cuando se usa geolocalización para el control laboral | **[R]**, el marco de dimensiones declara haber leído el texto de la ley en el BOE | `docs/mapas_de_campos/marco_dimensiones.md` sección 5 |
| Si el resultado de una geocerca en el toque de una placa es «geolocalización» a efectos del artículo 90 | **[NV]** | Pregunta para el abogado |
| Evaluación de impacto del artículo 35 del RGPD: obligación del cliente. OpskrOn aporta plantilla | **[R]** | Auditoría D |
| Decisión automatizada, artículo 22 del RGPD, y puntuación de confianza: garantizar intervención humana y no usar la puntuación como única base de una consecuencia laboral | **[NV]** | Auditoría D |
| Supresión del artículo 17 frente a un libro inmutable: separar datos personales y hash, y confirmar que el hash pseudonimizado no es dato personal | **[NV]** | Plan sección 7, auditoría D |
| Transferencias fuera del EEE y subencargados (Supabase, Vercel, correo, SMS, push, sellado) | **[NV]**, omisión del plan | Auditoría D |

## 3. Laboral, prevención, producto e IA

El registro de jornada es obligación del cliente, con cuatro años de conservación **[R, artículo 34.9 del Estatuto según el documento 04 del modelo C]**, y L2 no certifica cumplimiento. Los artículos 20.3 y 64.5 del Estatuto se citan sin texto leído **[NV]**. El artículo 24 de la Ley 31/1995 sobre coordinación de actividades fue leído en la auditoría **[V]** y afecta a OpskrOn al instalar placas en centros del cliente. Una ronda nocturna en solitario plantea riesgos de L6 que L2 no cubre, y la oferta no debe presentar la ronda tardía como una comprobación de seguridad personal **[NV]**.

La directiva de responsabilidad por productos defectuosos se aplica a productos puestos en el mercado desde el 9 de diciembre de 2026, incluido el software **[V para fecha y ámbito leídos por la auditoría, NV para su aplicación a un SaaS]**. Si una alerta no llega y hay daño personal puede tener un papel, por lo que los términos deben excluir toda promesa de entrega o de momento de los avisos, sin excluir el dolo, y el seguro debe revisarse con esa exclusión en mente **[NV]**. Los sistemas de IA de alto riesgo del anexo III se aplican desde el 2 de diciembre de 2027 **[V para la fecha]**, y la clasificación de las reglas de anomalía de L2 es cuestión abierta **[NV]**. L2 no incluye análisis de imagen ni de comportamiento. Fuera de España no se ha verificado nada de seguridad privada y la plantilla de vigilancia no se ofrece **[NV]**.

## 4. Qué debe revisar un abogado

1. La frontera de la Ley 5/2014 con L2, con las seis decisiones de la sección 1.3, la declaración del tenant y el reglamento de desarrollo.
2. Los términos de servicio, con la exclusión de promesa de entrega de avisos y la limitación de responsabilidad.
3. El contrato de encargo de tratamiento, los subencargados y las transferencias.
4. El texto informativo para trabajadores y la consulta a la representación, con el encaje del resultado de geocerca en el artículo 90 de la LOPDGDD.
5. La evaluación de impacto tipo de rondas y el artículo 22 del RGPD sobre la puntuación y las reglas de anomalía.
6. La retención de la evidencia de ronda frente a los cuatro años del registro de jornada y frente al libro inmutable.
7. Seguros: responsabilidad civil, producto y ciber, con las exclusiones relativas a lesiones.
8. La coordinación de actividades empresariales en las instalaciones in situ.
9. La clasificación del motor de anomalías frente al Reglamento de IA.
10. Cualquier ampliación de L2 fuera de España.

## 5. Fuentes

* Ley 5/2014, de 4 de abril, de Seguridad Privada, texto consolidado, API del BOE, identificador BOE-A-2014-3649, leída el 21 de noviembre de 2026 **[V]**: `https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/BOE-A-2014-3649/texto`. Metadatos en la misma API.
* Documentos internos: `docs/MODELO_REPORTE_ACCESO_SEGURO.md` sección 8, `docs/mapas_de_campos/marco_dimensiones.md` sección 5, `docs/paquetes/modelo_c/fuentes_editables/04_garantia_soporte_normativa.md` y el informe D de la auditoría **[R]**.
* Los textos de la LOPDGDD, del Estatuto de los Trabajadores, del RGPD y del Reglamento de IA no se releyeron para este documento **[NV]**.
