# Informe a gerencia: qué se hizo el 19-12-2026, dónde estamos y qué falta

Fecha: 19 de diciembre de 2026. Rama de trabajo: `claude/eager-dijkstra-a4k5is`. Último commit al redactar: `c871970`. El propietario pide dos cosas a quien lea esto: que tenga el cuadro completo y que aprenda de todo lo que le sea útil (por eso el informe incluye los errores y las correcciones, no solo los logros).

## 1. Resumen en seis líneas

1. OpskrOn es el nombre y el logotipo oficial (O inicial y O final en negrita, con los trazos del propietario). «Kanten» ya no existe en nada visible.
2. El sitio `opskron.com` está en producción con la demo propia `/probar`, el orden de acciones «Probar ahora, Empezar gratis, Hablar con una persona» y el logo nuevo. Lo de la tarde (plantillas RGPD, políticas legales completas, calculadora de hardware con precios) está comiteado y probado, pero **no publicado**.
3. La aplicación (PWA y Android) tiene fichaje con NFC verificado en servidor, nivel de grupo, soporte de plataforma, RGPD en el acceso y el alta, y derechos de las personas trabajadoras. Se entregó un APK de depuración de 20,3 MB.
4. Pruebas al cierre: 723 pruebas de aplicación (722 pasan, 1 omitida), 6.548 comprobaciones de base de datos, 109 del sitio, y los recorridos de navegador del sitio y de la aplicación en verde. Todo contra entornos simulados.
5. Lo que no existe todavía y bloquea abrir al público: el servidor alojado no tiene aplicadas las migraciones nuevas ni las funciones de borde, `app.opskron.com/alta` no está desplegado, falta el titular legal del sitio y falta la revisión del abogado.
6. Los límites del propietario siguen vigentes: no hay cobros reales, no hay datos reales de personas, nada se une a `main` ni se publica sin su orden.

## 2. Qué se hizo hoy, por frentes

**Marca y logotipo.** El propietario corrigió que el logo decía «Opskron». Se reconstruyó el texto con las propias formas del propietario (Inter Tight 700 en las dos O, 500 en el resto), se regeneró toda la identidad (SVG, plantillas, manual provisional), el sitio y la app, y se publicó. Registro: D-102.

**Sitio.**
- Widgets rehechos con código propio: configurador con tarjetas y barra de resumen, cuatro animaciones por módulo (fichaje, horas con aprobación, zona con pulso, cuadrante), recorrido sincronizado e informe de rentabilidad.
- Botón «Volver a {título}» con rastro en memoria (el primer intento usaba `sessionStorage` y el e2e lo rechazó: se corrigió).
- `/probar`: «Construye tu demo». El visitante elige actividad, equipo y módulos, ficha, aprueba horas y ve el plan y el precio, todo en su navegador con datos de ejemplo, sin guardar nada.
- Orden de acciones en todo el sitio (D-103).
- Plantillas RGPD: siete documentos con página y descarga, más políticas de privacidad, cookies y acceso con fuentes marcadas V, R o NV.
- Hardware: calculadora de instalación en varias sedes, lista de precios y comparación compra frente a alquiler (D-106). Los precios son propuesta del equipo, pendientes de confirmar.

**Aplicación y servidor.**
- Nivel de grupo (D-095 a D-098): esquema `grupo` con solo agregados, consentimiento `grupo-v1` con segundo factor, auditoría encadenada, invitaciones, cancelación y cuenta sin empresa.
- Soporte de plataforma (D-100): la empresa autoriza y elige agente; sesiones con rastro.
- Alta pública y compra con Stripe de pruebas (D-099), fechas por zona de sede (D-101).
- Fichaje NFC (D-NFC-01 a 08): verificación del MAC y del contador en Postgres, claves por etiqueta derivadas, lecturas con contador repetido retenidas sin borrar, registro, revocación y sustitución, modo placa de sede y modo tarjeta personal, cola sin red.
- RGPD en el acceso: capa corta, capa completa pública, aceptación separada de Términos y contrato de encargo, pantalla «Cómo se usan tus datos» y solicitud de derechos con plazo y rastro.

**Negocio.** Modelo de hardware y licencias (venta de placas y tarjetas, alquiler con permanencia de equipos, prepago de 60 meses con precio congelado, contrato marco con anexo por sede). Dossier de preguntas para el abogado actualizado en `docs/abogado/`.

## 3. Cómo se trabajó, para aprender de ello

- Subagentes en paralelo con alcance disjunto (sitio, servidor, NFC, RGPD) y verificación independiente de quien coordina: se repiten `tsc`, `npm test`, `db-test` y los recorridos antes de comitear. Solo se comitea lo verificado y por rutas, para no mezclar el trabajo de otro agente.
- Descubrimiento antes de construir: cada pieza nueva (NFC SDM, hardware, RGPD) parte de una nota de lo que ya existe, su licencia y la decisión adoptar, adaptar o construir. No se incorpora AGPL, GPL ni BSL.
- Cada afirmación legal lleva marca V (leída en la fuente), R (secundaria) o NV (sin verificar). Los subagentes dejan dudas para abogado en vez de resolverlas por su cuenta.
- Errores propios y su corrección: (a) se escribió en D-103 que no se prometería el NFC hasta probarlo con placas; el propietario aclaró que decidir qué ofrece el negocio y cuándo comprar hardware es suyo, y el rol del equipo es construir y verificar. Se retiró la cláusula. (b) Preguntas de alcance y de topes al propietario: él ordenó decidirlas por análisis y registrarlas, sin trasladárselas. (c) Se interpretó «invitación» como regalo de plataforma; es del cliente que paga. (d) `sessionStorage` en «Volver» chocaba con la regla de cero almacenamiento del navegador. (e) Aplazar el nivel de grupo «hasta que un cliente lo pida» fue un error: el propietario exige construir el alcance completo.
- Lo que el propietario valora: sitio profesional con módulos y explicación por producto, no una landing; demo propia; precios y comparativas como en los hostings; nada de textos de «aún no» en lo público; foto y vídeo reales o isométricos muy profesionales, no ilustración infantil.

## 4. Dónde estamos

| Área | Estado |
|---|---|
| Sitio público | En producción hasta el commit `4fddefb`. Falta publicar `c871970` (RGPD, políticas, hardware). |
| App PWA y Android | Funciona contra entorno simulado. APK de depuración entregado. No probada en teléfono real. |
| Base de datos | 40 archivos, 6.548 comprobaciones en verde, con RLS y pruebas de aislamiento entre dos clientes. |
| Servidor alojado (Supabase propio) | Con migraciones anteriores a las del nivel de grupo. Las nuevas no están aplicadas. |
| Cobro | Stripe en modo de prueba, 27 productos. Portal de clientes configurado, falta ponerlo en la función `cobro`. |
| Legal | Dossier para el abogado actualizado. Sin sociedad confirmada ni titular del sitio. |

## 5. Qué falta, por orden de bloqueo

**Para abrir el alta al público (bloqueantes técnicos).**
1. Aplicar al Supabase alojado las migraciones 20270113 a 20270125 y desplegar las funciones de borde `alta-publica`, `fichaje-nfc` y `cobro` con sus variables (`OPS_TOS_VERSION`, `STRIPE_PORTAL_CONFIG`). Configurar Site URL y correo (SMTP) de Auth.
2. Desplegar la aplicación en `app.opskron.com` y comprobar el alta de extremo a extremo con tarjetas de prueba de Stripe.
3. Publicar `/es/legal/encargo` en el sitio, que el alta ya enlaza.
4. Rellenar el titular del sitio en `sitio/src/datos/entidad.json` (razón social, NIF, domicilio, registro, correo de privacidad). El artículo 10 de la LSSI lo exige.

**Para vender con garantías.**
5. Revisión del abogado (ver `docs/abogado/`): reparto encargada y responsable, supresión con libro inmutable, decisión automatizada, geocerca en modo exigir, contrato de encargo, consentimiento `grupo-v1`, contratos de hardware y prepago, sociedad.
6. Pruebas con aparatos y teléfonos reales: NTAG 424 con lector, `NDEFReader` en Android, función de borde bajo Deno, iPhone, tiendas de aplicaciones. Las compra el propietario cuando decida.
7. Confirmar o ajustar los precios de hardware y el prepago de 60 meses.

**Calidad y operación.**
8. Pasar a fechas relativas las pruebas de base de datos que usan fechas fijas: la suite deja de ser válida desde el 15-01-2027 (las del grupo desde ~10-02-2027).
9. Aplicar en la base los topes por plan (D-094); hoy solo existe el valor 5 de Gratis.
10. Migrar a la base visual nueva las ~91 pantallas restantes y la pantalla de inicio por perfil.
11. Sentry, notificaciones push, correo transaccional, copias de seguridad y rotación de la clave JWT.
12. Corregir el error de ESLint de `sitio/src/componentes/Asistente.tsx` (setState dentro de un efecto).
13. Sitio: páginas «Quién responde de qué» y «Estado del servicio», asistente conversacional de atención y negociación más profundo, y las mejoras del estudio Rewire y Cosmic (precios con FAQ, plan destacado).
14. Recapturar las capturas del sitio con la marca nueva y revisar el sitio en móviles y navegadores reales (solo se probó Chromium).
15. Medir el coste real por cuenta en el primer piloto simulado y mantener la hoja de economía unitaria.

**Decisiones del propietario (dinero).** Recargar créditos de Firecrawl y comprar o no la plantilla Cosmic (recomendación: no hace falta).

## 6. Qué se pide a gerencia

1. Leer este informe, `docs/ESTADO_Y_PENDIENTES.md`, `docs/REGISTRO_DE_DECISIONES.md` (D-093 en adelante) y `docs/abogado/PAQUETE_PARA_EL_ABOGADO.md`.
2. Aprender de lo anterior: sobre todo la sección 3 (cómo se trabaja y qué errores no repetir) y los límites del propietario.
3. Proponer el siguiente paso de construcción sin trasladar al propietario decisiones técnicas, de precio o de alcance, y recordando que solo él decide publicar, gastar y comprar hardware.
