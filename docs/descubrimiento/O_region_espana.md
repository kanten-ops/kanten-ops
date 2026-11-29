# Estudio de la oferta en España

Fecha de lectura: 29-11-2026. Región: España. Archivo de la semilla de partida: `docs/descubrimiento/O_semillas_proveedores.md`.

**Estado del estudio: incompleto.** Los créditos de Firecrawl se agotaron después de 15 consultas correctas (búsquedas y lecturas de página). Las cuatro búsquedas siguientes devolvieron error de créditos y no se ejecutaron, así que el estudio termina ahí, como indica la instrucción de parar ante un error de créditos. Los créditos diarios de MCP se renuevan el 30-11-2026 a las 06:44 UTC según la respuesta del servicio. Las familias de rondas y de nómina española quedan sin verificar, y varios proveedores de la semilla no se han comprobado.

## 1. Método y marcas

Para cada proveedor se buscaron las mismas doce columnas: país, tamaño, cliente objetivo, módulos, precio publicado, plan gratuito, evidencia verificable, trabajo sin conexión y hardware, integraciones, reseñas y marca. En la columna de tamaño, G significa gran empresa o filial de grupo grande, M mediana y P pequeña o local. La última columna, marca, indica si el dato de esa fila tiene verificación V, R o NV.

- **V**: leído hoy en la fuente primaria. Se indica la URL. Los datos de precio se leyeron en la página del proveedor salvo que se indique lo contrario.
- **R**: fuente secundaria o extracto de resultados de búsqueda que no es la página del proveedor.
- **NV**: no verificado. Donde la página no publica un dato se escribe «no publicado».

Las URL leídas el 29-11-2026 son: `woffu.com/es/precios-woffu/`, `sesamehr.es/precio/`, `factorial.es/plan-de-precios`, `infraspeak.com/es/planes`, `getmaintainx.com/pricing` y `signaturit.com/es/precios/`. Kenjo se consultó por extracto de búsqueda de `kenjo.io/es/tarifas`, porque la lectura completa devolvió un contenido demasiado grande para procesarse. Los datos de Kenjo se marcan V solo para el extracto.

## 2. Control horario y presencia

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Woffu | España (sitio en español; sede NV) | M (NV) | Micro (Lite, hasta 10 empleados); mediana y grande (Pro y Enterprise) | Fichajes, ausencias, documentos, comunicación; turnos y talento en Enterprise o como producto aparte | Lite desde 1,5 € por usuario y mes, mensual o anual. Pro y Enterprise a medida, facturación anual. IVA no publicado. | No. Solo prueba gratuita | No se publica registro inalterable ni firma de registros. Cita ISO/IEC 27001, 27018 y 27701. Restricción de fichaje por IP y geolocalización en todos los planes | Sin conexión: no publicado. Fichaje por app móvil, ordenador o tablet. Terminal biométrico y QR/PIN solo en Enterprise | API, ERP, biométricos, AD FS y Azure AD en Enterprise. WhatsApp, Slack y Teams bajo demanda | Dato propio: 4,8/5 de satisfacción. GetApp NV | V |
| Sesame HR | España (NV en la lectura) | P a M según semilla (NV). Desde 15 empleados según su precio | Pymes desde 15 empleados | Core, control horario, vacaciones y ausencias, turnos, tareas, reclutamiento, comunicación, cultura, desempeño, formación, nóminas, gastos, retribución flexible, adelanto de nómina, API y MCP, SSO, firma | Essential 5,25 €, Connect 6,00 €, Growth 6,75 €, Scale 9,00 € por empleado y mes, facturación mensual y sin IVA (tabla comparativa). Las tarjetas muestran 4,75 / 5,50 / 6,25 / 8,00 sin indicar periodo. Mínimo de 15 empleados | No. Prueba gratis | Figura «corrección de fichajes» en Business, lo que indica que el registro admite correcciones. No describe cadena de hashes ni firma del registro | Fichaje web, app, QR y terminal tablet con geolocalización. Sin conexión: no mencionado | A3innuva en Core Business. API y MCP a 0,50 € por empleado y mes. SSO SAML 2.0 a 0,50 €. Firma Signaturit | Capterra y GetApp: 4,7 con 10.432 valoraciones, según la web. Dato del proveedor | V |
| Factorial | España (sede NV) | M (NV) | Pymes y medianas. Página sin segmentación visible | Core, tiempo (ausencias, control horario, turnos), talento, finanzas (gastos, asesoría y nómina, proyectos, compras), IT | Desde 5,50 € por empleado y mes según Rankia (R). La página oficial titula «desde 5€ al mes» y en la lectura no aparecen cifras por plan | Prueba sin tarjeta (R). Plan gratuito no publicado | No se menciona registro inalterable. Aprobación de registro horario y geolocalización (V) | Sin conexión y hardware: no publicado | NV | Sin cifra verificada (R) | V para módulos. R para precio |
| Kenjo | Alemania y España. Fundada en Berlín por fundadores españoles (R, Tramitapp) | NV | Pymes | Control horario, RRHH, formación, desempeño | Starter 6,0 € y Growth 10,0 € por empleado y mes. Connect a consultar. IVA NV | No publicado en el extracto | No publicado en el extracto | Punto de fichaje: terminal instalable en el centro, fichaje por QR o PIN (V, extracto) | NV | NV | V, solo extracto |

Ausencias y vacaciones se cubren dentro de las mismas plataformas. Woffu tiene gestión de solicitudes por días u horas, anexo de justificantes y niveles de aprobación en todos sus planes, y calendario por departamentos y reglas de coincidencia desde Pro (V). Sesame incluye solicitud online, saldos, flujos de aprobación y bolsa de horas en Business, y bloqueo de periodos pico y restricciones por equipo en Enterprise (V). Factorial incluye políticas de ausencias y compensación de horas extra (V). Ninguna de las tres publica un mecanismo de evidencia verificable para las ausencias, de modo que la columna de evidencia de la tabla anterior vale también para ellas.

## 3. Variables de nómina

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Sesame HR (gestor de nóminas) | España | Ver tabla anterior | Pymes desde 15 empleados | Prenómina automática, variables de nómina (pluses, comisiones, dietas), histórico de incidencias, alertas, exportación, comunicación con la gestoría, distribución automática de nóminas | Módulo de un solo nivel dentro del precio del plan. No hay precio propio publicado | No | Histórico de incidencias, sin cadena inalterable publicada | No aplica | Exportación de datos. Portal de gestoría. A3innuva en Core | Ver tabla anterior | V |
| Factorial (asesoría y cálculo de nómina) | España | M (NV) | Pymes que externalizan la nómina | Cálculo de nómina de principio a fin, asistencia laboral y fiscal por socios certificados, datos en tiempo real | No publicado en la lectura | No | No publicado | No publicado | NV | Sin cifra verificada | V para módulos. NV para precio |
| Woffu (distribución de nómina) | España | M (NV) | Empresas con nómina propia que quieren distribuirla | Distribución de nóminas, división automatizada con IA en Enterprise, firma digital bajo demanda | Ver tabla de control horario | No | Firma digital bajo demanda (V) | No aplica | API y ERP en Enterprise | Ver tabla de control horario | V. No es un módulo de variables |
| A3innuva, Sage y otros de gestoría | España | G (NV) | Gestorías y empresas con nómina propia | NV | NV | NV | NV | NV | NV | NV | NV. Sin verificar |

La semilla citaba A3 y Sage como sistemas a los que exportar. No se han leído sus páginas, así que su tamaño y su cobertura siguen sin verificar. Sesame se integra con A3innuva en el plan Core Business (V), que es el único enlace verificado con un sistema de nómina español.

## 4. Mantenimiento y órdenes de trabajo

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Infraspeak | Portugal según semilla (NV en la lectura) | NV. Su web cita clientes como Siemens, Sotecnica y Vila Galé | Gestión de instalaciones y mantenimiento de empresas medianas y grandes | Órdenes de trabajo, activos, mantenimiento preventivo, inventario, compras, proveedores, solicitudes | No publicado. «Planes a medida» | No publicado | No publicado | App móvil y web para equipos de campo (V). Sin conexión: NV | Infraspeak Hub con ERP, CRM, BMS e IoT (V) | Dato propio: Capterra 4,8/5 (V, sitio) | V |
| MaintainX | Estados Unidos (NV en la lectura) | G según su web: más de 14.000 equipos (dato propio) | Equipos de mantenimiento en inglés; Basic para equipos pequeños; Premium y Enterprise para plantas con varios sitios | Órdenes de trabajo, procedimientos, activos, inventario, compras, tiempo y coste, mantenimiento preventivo, IA en Premium y Enterprise | Basic 0 USD. Essential 20 USD por usuario y mes con facturación anual (25 mensual). Premium 65 USD con facturación anual (75 mensual). Enterprise a medida. Impuestos según jurisdicción, sin cifra de IVA | Sí, Basic con límites: 2 órdenes con procedimientos al mes, 2 preventivas repetitivas activas, 5 órdenes con imágenes al mes (V) | SOC 2 Tipo 2, ISO 27001 y RGPD citados. Sin registro inalterable publicado | Modo sin conexión aparece en la tabla de funciones. Qué plan lo incluye no se puede asignar con seguridad en el extracto (NV). Códigos QR y de barras para activos (V) | API REST abierta en Premium. Integraciones ERP y de negocio, SSO y multisitio en Enterprise. Zapier (V) | G2 4,8/5 según la web. Capterra 4,8 con 1.080 valoraciones (R, extracto) | V |
| Fracttal One | NV | NV | Mantenimiento industrial | NV | Un plan según Capterra (R) | NV | NV | NV | NV | Capterra 4,6 con 1.785 valoraciones (R) | R |
| FreeMaint | NV | NV | Mantenimiento de pequeñas empresas | Mantenimiento preventivo, activos, inventario, app | Core con usuarios ilimitados a 0 USD según su blog (R) | Sí según su blog (R, es un competidor declarado) | NV | NV | NV | NV | R |

Otras referencias citadas en fuentes secundarias, sin leer su página oficial: Tractian como alternativa a Infraspeak (R), Connecteam desde 29 USD al mes con 4,6 en Capterra (R) y Jobber desde 39 USD al mes (R). La semilla cita UpKeep y Limble, Odoo, Planon y Praxedo sin verificar.

## 5. Rondas y visitantes

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Proxyclick (Eptura) | Origen NV en la semilla (Bélgica). Propiedad de Eptura (R) | M según semilla (NV) | Gestión de visitantes en empresas con recepción | Pases de visita, flujos de aprobación, listas de vigilancia, badges | Por presupuesto. Dos niveles de precio por cotización (R, Capterra y Softwareadvice). Una fuente secundaria cita desde 100 USD al mes por sede (R, sin verificar) | No | NV | Tabletas de recepción y badges (R) | API de Eptura y webhooks. Integración con control de accesos (R, Capterra) | Capterra y Softwareadvice con 4,4 (R) | R |
| Envoy | Estados Unidos (NV) | M según semilla (NV) | Recepción de oficinas | Visitantes y registro de entradas | Plan gratuito limitado y planes de pago desde 329 USD al mes (R, Entry2exit, sin verificar) | Sí, limitado (R) | NV | NV | NV | NV | R |
| Rondas (ningún proveedor verificado) | NV | NV | Seguridad privada y mantenimiento de instalaciones | Rondas con NFC o QR | No se pudo buscar | NV | NV | NV | NV | NV | NV. Sin verificar |

No se verificó ningún proveedor de rondas. La semilla cita Silvertrac, Patrol Points y Trackforce Valiant, todos sin verificar. Salto, Kisi, Brivo y SwipedOn tampoco se han leído.

## 6. Firma y sello con valor legal

Esta familia no estaba en el encargo, pero la semilla la vincula con la subetapa 1.2b, así que se verificó el proveedor principal.

| Proveedor | País | Tamaño | Cliente objetivo | Módulos | Precio publicado | Plan gratuito | Evidencia verificable | Sin conexión y hardware | Integraciones | Reseñas | Marca |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Signaturit Group (Namirial) | España. Prestador cualificado de servicios de confianza según la propia web (V) | G por pertenencia a Namirial (V en el banner, tamaño NV) | Profesionales, pymes y grandes empresas | Firma simple, avanzada con biometría, cualificada con certificados QSCD en IvSign desde Business+, plantillas, envío por lotes, burofax online, notificaciones, flujo secuencial | Business 35 € por usuario y mes con facturación anual (43 mensual). Business+ 57 € con facturación anual (72 mensual). Enterprise a medida. IVA NV | Solo prueba gratuita | Documento probatorio en PDF. Audit trail por firma (NV en el nivel). Firma cualificada en Business+ (V) | No aplica | Zapier en Business+. API en Enterprise. IvSign | Sin cifra verificada | V |
| Certifirm (alternativa) | NV | NV | Pymes con firma y entrega certificada | Firma y entrega certificada | Plan gratuito y planes desde 15 € al mes más IVA por cuenta (R, proveedor) | Sí (R) | NV | NV | NV | NV | R |

El sello cualificado de tiempo, que la semilla propone para Kanten, no aparece en la página de precios de Signaturit. Solo aparece en su blog, como concepto (R). Para confirmar que lo ofrece hay que leer la documentación del servicio de sellado.

## 7. Huecos por tamaño de cliente

**Microempresa (1 a 10 empleados).** Woffu Lite cubre este tamaño con 1,5 € por usuario y mes, y MaintainX Basic ofrece un plan gratuito con límites (V). Ningún proveedor verificado publica un registro inalterable en este tramo. El hueco es el que Kanten describe para el Nivel 1 Liviano: un fichaje sin hardware con evidencia que el cliente pueda comprobar. Woffu Lite comparte con Kanten la restricción por geolocalización (V), y Sesame comparte el fichaje por QR con terminal tablet (V), pero ninguno de los dos lo vende como registro verificable. Ninguna de las páginas leídas dice trabajar sin conexión en control horario, así que la resiliencia offline también queda sin competidor verificado en este tramo.

**Pyme (desde 15 empleados hasta unos cientos).** Sesame, Kenjo y Factorial publican precios por empleado, y Sesame cierra el mínimo en 15 empleados (V). Woffu no publica precio en Pro, y Factorial no publica cifras por plan en la lectura (V). El hueco está en la compra por módulos con turnos y nómina en un mismo contrato. Sesame lo ofrece con turnos y prenómina a nivel Business (V), y Factorial combina turnos, control horario y nómina (V). Kanten coincide con ambos en el modelo modular por niveles, pero ninguno dice que sus registros sean inalterables. Cuando una pyme necesite demostrar la jornada ante una inspección, la corrección de fichajes que vende Sesame sugiere que el registro original puede cambiar, y la página no explica cómo queda esa corrección en el historial.

**Gran empresa o filial de grupo.** Woffu Enterprise ofrece API, ERP, biométricos y AD FS (V). Sesame Scale ofrece SSO, API y servidor MCP (V). MaintainX Enterprise ofrece integraciones ERP, multisitio y SSO (V). Ninguna publica precio, y ninguna describe encadenamiento de eventos, firma de registros en servidor ni vinculación de terminales por clave de hardware, que son las tres piezas de la seguridad de Kanten. Las certificaciones ISO 27001 y 27701 de Woffu y el SOC 2 de MaintainX son lo más parecido a lo que dicen los proveedores (V). Hay una coincidencia: Woffu permite centros, calendarios y convenios ilimitados en Pro, y Sesame ofrece gestión multiempresa y entidades legales en Enterprise (V). Eso se parece a la configuración en tres niveles de Kanten (plataforma, tenant y centro), aunque sin la parte de reglas versionadas como datos.

**Rondas y visitantes.** No hay proveedores de rondas verificados, y los de visitantes solo se conocen por fuentes secundarias (R). Proxyclick y Envoy venden recepción y control de visitas, no rondas con verificación de paso. Ninguno dice que sus registros sean inalterables. Para este hueco falta leer al menos Silvertrac, Patrol Points y Salto antes de concluir nada.

**Mantenimiento.** Infraspeak y MaintainX cubren órdenes de trabajo con app móvil (V). Solo MaintainX publica un plan gratuito con límites (V). Ninguno de los dos publica un registro inalterable ni firma de actas. Kanten se diferencia por eso en la parte de evidencia. Los dos lo dicen con certificaciones de seguridad y no con cadenas de registros.

## 8. Correcciones a la semilla

- **Sesame HR**: confirmado. El tamaño P a M de la semilla no encaja con el mínimo de 15 empleados que publica la web. Es un producto de pyme.
- **Woffu**: confirmada la oferta Lite a 1,5 € para hasta 10 empleados. El tamaño M queda sin verificar.
- **Factorial**: confirmada la presencia en control horario y nómina. El precio por plan no aparece en la lectura y el tamaño queda sin verificar.
- **Kenjo**: confirmados los precios Starter y Growth en el extracto. Su origen es Berlín con fundadores españoles según fuente secundaria (R).
- **Infraspeak**: confirmada la oferta. El origen portugués y el tamaño M de la semilla siguen sin verificar.
- **MaintainX**: confirmado el plan Basic gratuito con límites. Su tamaño según su propia web es de 14.000 equipos o más.
- **Signaturit**: confirmado el país. La semilla lo describe como pequeño o mediano, pero la web lo presenta como parte del grupo Namirial, así que el tamaño cambia a G por pertenencia (V).
- **Proxyclick**: confirmado que pertenece a Eptura (R). El origen belga de la semilla no se ha verificado.
- **Envoy**: solo confirmado por fuente secundaria (R).
- **Sin verificar**: Personio, Planday, Quinyx, Clockodo, Papershift, Shiftbase, Zucchetti, dormakaba, Salto, Kisi, Brivo, SwipedOn, Silvertrac, Patrol Points, Trackforce, Lleida.net, Planon, Praxedo, Odoo, UpKeep, Limble, Jibble, Clockify, Buddy Punch, Deputy, Homebase y los proveedores de México.

## 9. Pendientes

- Repetir la lectura de Kenjo con una URL de página más pequeña, o con formato de enlaces, para confirmar el precio de Connect y los módulos.
- Leer Silvertrac, Patrol Points y Salto para cubrir rondas y accesos.
- Leer Zucchetti, Personio y Planday para la oferta europea de presencia.
- Leer las páginas de A3innuva y Sage para la integración de nómina española.
- Preguntar al proveedor, por escrito o en la documentación, cómo se conserva el historial de una corrección de fichaje en Sesame y Woffu. Este dato decide si su evidencia sirve para la inspección.
- Confirmar si Signaturit ofrece sello cualificado de tiempo en su servicio de sellado.
- Reanudar el estudio cuando se renueven los créditos, empezando por las familias sin verificar.

## Resumen

- Estudio de España con 29-11-2026 como fecha de lectura. Se verificaron cinco proveedores en página oficial (Woffu, Sesame HR, Infraspeak, MaintainX y Signaturit), Factorial solo en módulos, y Kenjo por extracto de búsqueda.
- Los créditos de Firecrawl se agotaron tras 15 consultas correctas. El estudio es parcial y se marca como tal.
- Rondas no tiene proveedores verificados. Visitantes solo tiene fuentes secundarias.
- Ningún proveedor verificado publica registros inalterables ni cadena de eventos en control horario, mantenimiento ni firma de jornada.
- Woffu Lite cubre microempresas hasta 10 empleados a 1,5 € por usuario y mes. MaintainX Basic es gratuito con límites. Ninguno publica evidencia verificable.
- Sesame HR publica precios por empleado y módulos, con mínimo de 15 empleados. Su corrección de fichajes sugiere que el registro se puede editar, y eso merece una pregunta directa.
- Woffu Enterprise, Sesame Scale y MaintainX Enterprise tienen API y ERP, pero no publican precios ni seguridad más allá de certificaciones.
- Signaturit ofrece firma cualificada en Business+ a 57 € por usuario y mes con facturación anual. El sello de tiempo no aparece en su página de precios.
- Se corrigieron cuatro datos de la semilla: tamaño de Sesame, tamaño de Signaturit, propietario de Proxyclick y alcance de las pruebas de Factorial.
- No se modificó `docs/ESTADO_Y_PENDIENTES.md` porque la instrucción limita la salida a este archivo.
- No se hizo commit ni push.
</content>
