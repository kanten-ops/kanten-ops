# Paquete para el abogado de OpskrOn

Versión 0.1, 19 de diciembre de 2026. Lectura de unos diez minutos. **No es asesoramiento legal**: presenta el producto, ordena lo que se pide y recoge los hechos construidos desde el dossier del 25 de noviembre de 2026. Ninguna frase de este paquete es una conclusión jurídica y todo lo que cita una norma es una pista para que el especialista la confirme o la descarte.

**Marcas.** V: leído en texto oficial el 19-12-2026 al preparar este paquete (boe.es: artículo 10.1 de la Ley 34/2002, artículos 89 y 90 de la LOPDGDD y artículo 3 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios) y, en dos páginas de la Comisión Europea, las fechas y los plazos de notificación del Reglamento de Ciberresiliencia (N101). R: lo afirma un documento del repositorio que dice haberlo leído. NV: sin verificar. Lo que dice cada documento enviado sobre el producto es lo que dicen el código y las migraciones del repositorio, no un despliegue probado.

## 1. Quién es OpskrOn y qué hace

OpskrOn es un software como servicio modular para empresas con trabajo de campo: servicios de limpieza y mantenimiento, control de activos y servicios profesionales. Se organiza en tres capas, Flow (órdenes de servicio, fichajes, turnos y recursos), Pulse (panel en vivo, avisos, estado de terminales) y Veritas (registro inmutable con encadenamiento SHA-256, autenticación ligada a dispositivo y actas firmadas), y en módulos que cada empresa activa por plan: registro de jornada, planificación, ausencias, rondas, visitas, activos, partes, nómina de apoyo, fichaje con placas y tarjetas NFC, asistente de IA sobre manuales y nivel de grupo. Se contrata en el sitio `opskron.com` y se usa desde una app nativa y una aplicación web instalable.

El reparto de papeles que el producto asume, y que el abogado debe poner a prueba, es este: la empresa cliente es la responsable del tratamiento de los datos de sus personas trabajadoras y de sus obligaciones laborales; OpskrOn es su encargada y solo trata esos datos por su cuenta; y OpskrOn es responsable de los datos de la cuenta de acceso, de la facturación y de la seguridad del servicio. Los Términos del servicio dicen que OpskrOn es proveedor de tecnología (en `CLAUDE.md`, de herramientas de trazabilidad), que no presta servicios laborales ni de asesoría y que los registros son un apoyo, sin garantía de que un tribunal o la Inspección los acepten como prueba. La posición del teléfono se toma solo en el instante del fichaje y no se conserva; no hay seguimiento continuo; ninguna decisión sobre salario, turnos o continuidad es automática; y el producto no usa IA para evaluar a las personas.

Estado real: según la estimación del propio equipo, el producto está construido al 68 % y verificado al 38 % (`docs/ESTADO_REAL_19-12-2026.md`). No hay clientes reales ni datos reales de personas: todas las pruebas usan datos sintéticos, ninguna función se probó en un teléfono ni con un lector NFC real y el cobro con Stripe está en modo de prueba. La sociedad no está constituida: el titular del sitio, el contrato con clientes y la marca dependen de eso. El sitio ya está publicado en producción con datos de ejemplo.

## 2. Qué se le pide, por orden de prioridad

Las olas siguen el dossier del 25 de noviembre. Cada pregunta tiene un identificador: las del dossier (D, T, M, PI, S, E, X) en `docs/PREGUNTAS_PARA_ABOGADOS.md` y las nuevas (N67 a N102) en `PREGUNTAS_NUEVAS.md`. Entre las dos hay 66 preguntas en el dossier (31 de P1, 29 de P2 y 6 de P3, dos de ellas, D19 y T12, añadidas el 19-12-2026) y 36 nuevas (19 de P1, 14 de P2 y 3 de P3).

**Ola 1, ahora: protección de datos, mercantil y marca.**

1. Protección de datos. Primero el diseño de supresión del libro inmutable (D1, D2, N71, N75), el reparto de papeles (D3, D4, N70), los datos de ausencias, nómina y documentos por persona (D19) y el nivel de grupo (N67, N68, N69). Después, la información a trabajadores y la solicitud de derechos que ya están dentro de la app (N74, N75) y el contrato de encargo que se acepta en el alta (N76, N77).
2. Mercantil. Constitución de la sociedad y calendario (M1, N89), quién contrata y cobra mientras no exista (N89, N102, N90), Términos aplicables a autónomos y consumidores (N91, N92), prepago de 60 meses (N93) y contrato marco con varias sedes (N95).
3. Propiedad industrial. Estrategia y riesgo del nombre (PI1, N98) y titularidad de dominio y marca hasta que exista la sociedad (PI2, N99).

**Ola 2, antes de datos reales de personas: laboralista.** Contenido del registro de jornada hoy (T1), el modo «exigir» de la geocerca y el registro diario (N86), fichaje asistido y tarjeta NFC (T7, N87), información a la representación (T5, N88), peso probatorio y lenguaje comercial (T6), firma y acuse de lectura de hojas y nóminas (T12) y piloto en paralelo al registro vigente (T2, T3).

**Ola 3, antes del piloto: producto y equipos.** Residuos, marcado CE y radioeléctrico de placas y terminales (E1, E2, E3), alquiler con valor de rescate (N94), custodia de claves (M6, N100) y obligaciones de ciberresiliencia de la app y del hardware, ya aplicables (N101, que conviene adelantar).

**Ola 4: seguridad privada y otros países.** Rondas de vigilancia y señales de emergencia (S1 a S4) antes de vender L2 y L6, y abogados locales (X1 a X4).

Si solo hay tiempo para cinco preguntas, las de mayor consecuencia sobre lo ya construido son: N67 y N68 (nivel de grupo), N73 y N86 (geocerca «exigir»), N74 a N77 (información, derechos y alta), N89 a N91 y N102 (sociedad, titular provisional, Stripe y consumidores), N101 (ciberresiliencia, ya aplicable), D19 (ausencias y nómina) y N98 y N99 (marca y dominio).

## 3. Cómo se pide que conteste

Una ficha por pregunta con la plantilla del anexo A del dossier (respuesta, fundamento con norma y artículo, condiciones, riesgo residual, qué cambia en los documentos y fecha de revisión). Se prefiere un «depende» con su porqué antes que una certeza sin fundamento. Si una pregunta excede su especialidad, que lo diga y la remita.

## 4. Decisiones del propietario ya tomadas, que no se reabren

Se informan para que el especialista no las discuta como producto. Si alguna es jurídicamente inviable, se pide que lo diga con su fundamento y la norma.

* OpskrOn es un producto genérico y configurable, no un software de un sector; la limpieza es el primer caso de validación (`CLAUDE.md`, sección 11). Se excluyen la paquetería masiva y la logística de última milla.
* La app nativa es el canal principal para todos; la aplicación web instalable se usa cuando hace falta (D-062 y D-063).
* La posición se toma solo en el instante del fichaje; hay un modo de la geocerca por sede (apagada, avisar o exigir).
* IA que no evalúa personas: ninguna decisión automatizada sobre trabajadores y ninguna salida de IA altera la evidencia. No se clonan voces (`CLAUDE.md`, sección 11).
* Cualquiera puede contratar, también autónomos y equipos pequeños (D-093). La invitación la hace quien paga y no es un código de regalo.
* Topes de uso por plan decididos por análisis (D-094); el modo gratuito conserva los datos y no bloquea el acceso (D-088 y D-089); el nivel de grupo se construye ya (D-095 a D-098).
* El nombre es OpskrOn, escrito así en todas partes (D-102). La acción principal del sitio es empezar y probar con datos de ejemplo (D-103).
* El soporte de plataforma solo accede a los datos de una empresa con una sesión que abre y cierra el administrador de esa empresa (D-100).
* Pases temporales de 1 a 24 horas para suplencias, emitidos por un administrador del cliente, con el registro inmutable de quién autorizó (`CLAUDE.md`, sección 6).
* El modelo de hardware y licencias (alquiler, prepago de 60 meses, margen, custodia de claves) es una **propuesta** del equipo para decisión del propietario (D-106): las cifras y la estructura se pueden ajustar con el abogado; el reparto de que OpskrOn custodia las claves y las revoca por defecto al salir el cliente (D-007 y D-078) sí es decisión tomada.
* Límites que el equipo se impone: sin datos reales de personas hasta que el sistema esté garantizado, sin gasto sin aprobación del propietario y sin publicar en producción lo que no esté probado (`CLAUDE.md`, sección 9).

## 5. Qué se construyó desde el 25 de noviembre que cambia o añade preguntas

Detalle por función en `CAPACIDADES_A_REVISAR.md`, y por pregunta en `PREGUNTAS_NUEVAS.md`.

1. **Nivel de grupo y consentimiento `grupo-v1`** (N67 a N69). Una organización agrupa empresas que aceptan entrar; el administrador de grupo recibe solo agregados por empresa, con umbral de tres personas, periodo de 7 a 63 días y límite de consultas, y nunca nombres ni datos personales. La aceptación exige una versión del texto cuya redacción jurídica no existe todavía.
2. **Acceso de soporte de plataforma** (N70, N85). La empresa abre la sesión con motivo y duración limitada; cada lectura queda en su cadena de auditoría. Una cuenta sin empresa puede aceptar una invitación de administrador de grupo con un perfil limitado.
3. **Fichaje con NFC y SDM** (N71, N72, N87). Placa fija leída por el teléfono y tarjeta personal leída por la tableta de la sede, con contador antirrepetición. Una lectura con contador repetido no entra en el libro: queda retenida sin posibilidad de borrado para su revisión por una persona distinta. La nota de descubrimiento deja la retención de esas lecturas «para la ronda con el abogado».
4. **Geocerca en modo «exigir»** (N73, N86; arts. 22 RGPD [R] y 90 LOPDGDD [V]). Rechaza en el servidor el fichaje fuera de zona o sin ubicación confirmada. El artículo 90 [V] exige información previa, expresa, clara e inequívoca a trabajadores y representantes sobre la existencia y características de estos dispositivos y sobre los derechos de acceso, rectificación, limitación y supresión.
5. **Información a trabajadores y solicitud de derechos dentro de la app** (N74, N75). Pantalla previa al fichaje con confirmación de lectura (no es consentimiento) y formulario de derechos que llega al administrador de la empresa con el plazo de un mes calculado por el servidor.
6. **Alta pública con dos aceptaciones y contrato de encargo** (N76, N77). El servidor exige aceptar por separado las condiciones y el contrato de encargo y las anota juntas en una fila inmutable.
7. **Cuenta sin empresa con invitación de grupo** (N68). Ver el punto 2.
8. **Pack de plantillas RGPD y políticas del sitio** (N78 a N81). Siete plantillas orientativas con sus dudas para el abogado, más aviso legal, privacidad del sitio, privacidad del acceso y el alta, Términos y cookies.
9. **Modelo de hardware y licencias** (N93, N94, N95, N100, N101). Alquiler con permanencia de 24 o 36 meses, prepago de 60 meses con precio congelado, margen sobre placas y tarjetas, custodia de claves y varias sedes con contrato marco.
10. **Demo pública con datos de ejemplo** (N97). Funciona en el navegador y no envía nada; hay fotografías de archivo con licencia sin verificar y un vídeo de ambiente rotulado como generado con IA.
11. **Sociedad y titular del sitio** (M1, M2, N89, N102). La sociedad no existe y los datos del titular del sitio (denominación, NIF, domicilio, correo) están vacíos. El artículo 10.1 de la Ley 34/2002 [V] exige que el prestador facilite de forma permanente su denominación o nombre, domicilio, correo electrónico, datos registrales si los hay y NIF. El sitio ya está publicado.
12. **Pagos con Stripe** (N90, N91, N92). Checkout y portal en modo de prueba, webhook firmado y activación de módulos por suscripción.
13. **Dominio y marca OpskrOn** (PI1 a PI3, N98, N99). Una lectura de TMview del 19-12-2026 no encuentra OPSKRON y sí la raíz KRON en control horario de otros titulares [R]; `opskron.com` consta comprado por el propietario y `kantenops.com` redirige. No hay solicitud de marca.
14. **Asistente de IA** (N82). Una función envía preguntas a un modelo de un tercero, con una variante en la que cada empresa pone su clave.
15. **Ausencias, nómina y documentos por persona** (D19, T12). Libro de ausencias con categorías neutras (incluida «baja»), saldos y variables de nómina, cierre de nómina, hojas de horas con firma y nóminas o finiquitos en PDF guardados de forma inmutable con acuse de lectura. Se construyó en buena parte el 17-12-2026 y no figuraba en el dossier de noviembre ni en la primera versión de `CAPACIDADES_A_REVISAR.md`; ahora es la fila 33 de ese archivo.

## 6. Incoherencias internas que conviene conocer

No son preguntas jurídicas: son defectos del propio material que no deben llegar al abogado como si fueran decisiones.

* La pantalla de alta dice que las dos aceptaciones «se anotan por separado», pero el servidor las registra juntas en una sola fila con una versión combinada (`supabase/functions/_shared/alta_publica.ts`, líneas 10 a 12). Está recogido en N76.
* La pantalla de alta enlaza a `/es/legal/encargo`, una página que no existe en el sitio (solo hay cinco páginas legales: aviso legal, privacidad, privacidad del acceso y del alta, Términos y cookies). Está recogido en N77.
* Los textos legales remiten a una «dirección de contacto del titular» y a un correo de privacidad que `sitio/src/datos/entidad.json` deja vacíos.
* El dossier del 25 de noviembre anunciaba 66 preguntas y sus tablas contenían 64. El 19-12-2026 se añadieron D19 y T12, elegidas entre las lagunas detectadas, y ahora coinciden. Las dos filas originales que faltaban no se pueden recuperar: no hay ningún documento que las cite.
* El registro de decisiones salta de D-104 a D-106: D-105 no figura en el repositorio.
* `docs/ESTADO_Y_PENDIENTES.md` encabeza su resumen con «D-001 a D-087» y su última actualización general es del 17 de diciembre, aunque contiene secciones del 19 de diciembre. Por eso se envía el registro de decisiones solo como extracto, y el estado real de `docs/ESTADO_REAL_19-12-2026.md` en lugar del estado y pendientes.

## 7. Qué se verificó y qué no

Leídos por quien prepara este paquete el 19-12-2026 en boe.es: el artículo 10.1 de la Ley 34/2002, los artículos 89 y 90 de la Ley Orgánica 3/2018 y el artículo 3 del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios. Leídas ese día en dos páginas de la Comisión Europea: las fechas (11-09-2026 y 11-12-2027) y los plazos de notificación del Reglamento de Ciberresiliencia, base de N101. Todo lo demás que se cita (Reglamento general de protección de datos, Estatuto de los Trabajadores, Real Decreto 723/2026, Ley 5/2014, Reglamento de Datos, eIDAS, Reglamento de IA, normas de residuos) es [R]: lo afirman las plantillas RGPD o el dossier del 25 de noviembre, que dicen haberlo leído en boe.es y eur-lex.europa.eu y que esta redacción no ha vuelto a leer. Mi intento de leer los artículos 22 y 26 del Reglamento general en eur-lex.europa.eu no llegó a esos artículos y por eso quedan sin marca V.

**Sin verificar en absoluto**: el estado actual del real decreto de registro de jornada digital en el BOE y La Moncloa, la Ley 7/1998 de condiciones generales de la contratación, el desistimiento en la contratación a distancia (artículo 102 y siguientes del texto refundido de consumidores), las normas de publicidad comparativa y de facturación, los arts. 9 del RGPD, 29 y 49.2 del Estatuto, 25 del eIDAS y 326 de la LEC en lo que toca a D19 y T12, el texto del Reglamento de Ciberresiliencia (la página de EUR-Lex no devolvió contenido y los números de artículo de N101 son R o NV), los criterios de la AEPD sobre cookies exentas, la guía de la AEPD sobre biometría, las directrices del CEPD sobre cadenas de bloques, cualquier norma de otros países y cualquier registro de marcas distinto de la lectura de TMview. Tampoco se comprobó si la herramienta de consulta jurisprudencial del entorno estaba disponible: pidió una autenticación del usuario y no se usó.

## 8. Qué se envía y qué no

Lista ordenada, con la ola de cada archivo, en `DOCUMENTOS_A_ENVIAR.md`; copia de los archivos en `envio/`, con `envio/LEEME.txt`. No se envía ningún secreto, clave, token, variable de entorno ni dato personal: no existen datos reales de personas en el repositorio. Antes de enviar nada, el propietario firma con cada abogado un acuerdo de confidencialidad (dossier, sección 4).
