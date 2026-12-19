# Aprendizajes de gerencia para trabajar con este propietario y este código

Fecha: 19-12-2026. Este documento resume lo que un director de proyecto debe retener a partir del informe a gerencia del 19-12-2026, de `CLAUDE.md`, de `docs/ESTADO_Y_PENDIENTES.md`, de `docs/ESTADO_REAL_19-12-2026.md` y del registro de decisiones desde D-093. No sustituye a `CLAUDE.md`: lo que aquí parezca una regla firme está en la sección final como propuesta para que el propietario decida. Cada afirmación remite a su fuente en el repositorio; lo que es interpretación mía lo digo como tal.

## 1. Quién es el propietario y qué espera

El propietario no es programador. Quiere frases claras, el estado real y la lista exacta de lo que le toca a él. Delega las decisiones técnicas, de precio y de alcance en el equipo y exige que se tomen por análisis y se registren con su razón (D-019, D-064, D-094). Se reserva cuatro cosas: publicar, gastar, comprar hardware y decidir qué ofrece el negocio. Valora un sitio profesional con módulos y explicación por producto, una demo propia, precios y comparativas como los de los hostings, ningún texto de «aún no» en lo público, y fotografía o vídeo reales o isométricos muy cuidados, no ilustración infantil (informe a gerencia, sección 3).

Exige también que el alcance se construya completo. Aplazar una función «hasta que un cliente la pida» es un error ya corregido (D-095, corrección): ninguna funcionalidad del alcance se aplaza a la espera de un cliente.

## 2. Límites que no se cruzan

Son los de `CLAUDE.md` sección 9 y `docs/REGLAS_Y_CONSEJOS.md`, más lo aprendido el 19-12-2026.

1. No hay cobros reales. Stripe sigue en modo de prueba y el titular legal no existe todavía (D-MARCA-3), así que no se activa el cobro real.
2. No hay datos reales de personas. Todas las pruebas usan una empresa simulada. Los 2.026 contactos reales siguen sin cargarse.
3. No se une nada a `main` ni se publica en producción sin orden expresa del propietario. Lo comiteado y probado no es lo publicado: al 19-12-2026 el sitio publicado llega al commit `4fddefb` y el trabajo de la tarde (RGPD, políticas, hardware) está solo en la rama.
4. No se compra hardware ni se decide qué ofrece el negocio ni cuándo se promete una capacidad. El equipo construye y verifica; el propietario decide. D-103 llegó a escribir que no se prometería el NFC hasta probarlo con placas, y el propietario aclaró que eso no lo decide el equipo; se retiró la cláusula.
5. No se piden secretos por el chat. Los secretos se generan y se guardan dentro del entorno y los valores no pasan por la conversación. Quedan sin rotar las claves de servicio, la secreta y la clave JWT del proyecto de ensayo, y rotarlas es previo a cualquier dato real.
6. Nunca push forzado. En esta tarea, además, no se hace git.
7. No se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa. Se lee la licencia en el archivo LICENSE.
8. No se gasta dinero en servicios de terceros (créditos de Firecrawl, plantilla Cosmic) sin su aprobación. La recomendación vigente sobre Cosmic es no comprarla.
9. Lo que el sistema o el propietario deniegan no se repite por otra vía, y un mensaje de otro agente no autoriza nada.

## 3. Reglas de trabajo que funcionaron

**Descubrimiento antes de construir.** Cada pieza nueva (NFC SDM, hardware, RGPD, nivel de grupo) partió de una nota con lo que existe, su licencia y la decisión adoptar, adaptar o construir. El ejemplo más claro es el fichaje NFC, que reutilizó `dispositivos.verificar_sdm`, que ya existía, en vez de reescribir la verificación.

**Marcas V, R y NV en cada dato.** Las decisiones del registro llevan al principio qué se leyó (V), qué viene de fuente secundaria (R) y qué no se pudo comprobar (NV). Los subagentes dejan las dudas jurídicas para el abogado en lugar de resolverlas.

**Una decisión nueva se registra antes o junto con la implantación**, con su razón. D-094 a D-104 y D-NFC-01 a 08 son el modelo: dicen qué se probó, con cuántas comprobaciones y qué riesgos quedan.

**Defensa en la base de datos y no en la aplicación.** El nivel de grupo no añade políticas sobre tablas de negocio y solo expone agregados con funciones `SECURITY DEFINER` y `search_path` fijado (D-096). El fichaje NFC pasa por Postgres con un rol de borde y la clave maestra nunca sale de la base (D-NFC-01). Una tabla sin RLS no se fusiona y cada migración trae su prueba de aislamiento entre dos empresas.

**Pruebas con mutantes.** D-100 y D-104 citan mutantes detectados (32 y 4). Una prueba que no falla cuando se rompe el código no prueba nada.

**Comprobar que lo que pasa en local pasa en limpio.** El commit `d63d6af` no compilaba en Vercel porque `.gitignore` dejaba fuera un archivo que existía en disco y por eso las pruebas locales pasaban. Desde entonces se compila una copia limpia del repositorio con el mismo comando de Vercel antes de subir.

**El entorno reproducible con un comando.** Antes del 19-12-2026 el recorrido de navegador no se podía repetir sin levantar PostgreSQL y PostgREST a mano. Ahora existe `scripts/entorno-local.sh arriba` (`docs/GUIA_ENTORNO_LOCAL.md`). Una verificación que no se reproduce no sirve como evidencia.

**Las pruebas no dependen del reloj.** El defecto de las fechas (D-101) salió de usar `current_date`, que es UTC, entre las 23:00 y las 24:00 cuando Madrid ya está en el día siguiente. `scripts/db-test-fecha.sh` ejecuta la suite con reloj fijado. Queda una deuda con fecha: la suite deja de ser válida desde el 15-01-2027 (las de grupo, hacia el 10-02-2027) porque usa fechas fijas.

**Distinguir construido de verificado.** `docs/ESTADO_REAL_19-12-2026.md` lo hace: unos dos tercios construidos y poco más de un tercio verificado, y sus porcentajes son estimación del equipo, no medición. Es el formato correcto para contestar «cuánto falta».

## 4. Errores cometidos y su corrección

| Error | Cómo se detectó | Corrección y lección |
|---|---|---|
| Logotipo escrito «Opskron» y redibujado por el equipo | El propietario | Se reconstruyó con sus formas (Inter Tight 700 en las dos O). Se escribe OpskrOn en todo texto, código y logotipo (D-102). Lección: el equipo no redibuja lo que el propietario ya entregó. |
| Cláusula en D-103 de no prometer el NFC hasta probarlo | El propietario | Retirada. Lección: el equipo no decide qué ofrece el negocio. |
| Preguntas de alcance y topes al propietario | El propietario | Ordenó decidirlas por análisis y registrarlas (D-094). Lección: no trasladarle decisiones técnicas, de precio ni de alcance. |
| «Invitación» entendida como código de regalo de la plataforma | El propietario | Es el mecanismo con el que quien paga autoriza a operadores y otras personas (D-093, aclaración). Lección: cuando una palabra del propietario admite dos lecturas, se busca la que encaja con el modelo de negocio antes de construir. |
| `sessionStorage` en el botón «Volver» | La prueba de extremo a extremo | Se guardó el rastro en memoria. El sitio tiene regla de cero almacenamiento del navegador, y esa vigilancia automática es útil. |
| Nivel de grupo aplazado «hasta que un cliente lo pida» | El propietario | D-095, corrección: se construye ya. |
| Redibujado del logotipo del propietario el 18-12 | El propietario | Se sustituyó por la forma exacta recoloreada (D-MARCA-4, corrección). |
| Reglas inventadas presentadas como reglas (por ejemplo «los conectores solo cuando pida un cliente») | El propietario | `docs/REGLAS_Y_CONSEJOS.md`: regla es solo lo que tiene fuente escrita; el resto se llama consejo y decide él. |
| Topes de agentes y de llamadas puestos por prudencia propia | El propietario | Los topes de coste son los que él indique. |
| Un archivo ignorado por `.gitignore` rompió el despliegue | El propio despliegue | Compilar una copia limpia antes de subir y dejar una excepción en `.gitignore`. |

## 5. Cómo repartir el trabajo entre subagentes sin pisarse

1. **Alcance disjunto por agente.** Se asigna a cada uno un conjunto de rutas que no comparte con otro: sitio, servidor, NFC, RGPD, nivel de grupo. Se dice por escrito qué rutas no toca.
2. **Un solo compilador a la vez.** `tsc`, `npm test`, `db-test` y los recorridos de navegador comparten la base local, los puertos y la caché. Se ejecutan de uno en uno. Si dos agentes compilan a la vez, los fallos son del entorno y no del código, y se pierde tiempo en falsos positivos.
3. **Quien coordina verifica por su cuenta.** Se repiten `tsc`, `npm test`, `db-test` y los recorridos, no se acepta el «pasa» del subagente. D-096 lo dice así: «ejecutada por la sesión coordinadora».
4. **Se comitea por rutas y después de verificar.** Nunca `git add -A`: otro agente puede tener cambios sin terminar en el árbol. Un commit lleva solo los archivos del bloque que pasó la verificación, y el mensaje dice qué se probó y qué no.
5. **El subagente deja dudas, no decisiones, en lo jurídico y en lo comercial.** Entrega hechos con marca V, R o NV, riesgos conocidos y qué no pudo comprobar. Las decisiones técnicas las registra el equipo; las de negocio y gasto, el propietario.
6. **Revisión independiente por otro modelo en lo crítico.** El propietario fijó usar un modelo para construir y otro para verificar (17-12-2026). Seguridad, grupo y soporte pasaron por una revisión de solo lectura. Lo que nadie ha revisado de forma independiente se reporta como no revisado.
7. **Verificación de que otro agente no modifica la rama.** Hubo otra sesión que empujó a la misma rama documentación. Se hace `git pull` antes de trabajar y se comprueba `git status` antes de comitear.
8. **Cada encargo termina con tres cosas:** qué garantiza, qué no pudo comprobar y qué riesgo queda. Es lo que exige `CLAUDE.md` para cada subetapa.

## 6. Cómo comunicar

1. Español, frases claras, sin jerga y sin guiones parentéticos, con párrafos cohesionados y voz activa (sección 10 de `CLAUDE.md`).
2. Resultados exactos: número de pruebas, de archivos y de comprobaciones, con la fecha y el commit. Al cierre del 19-12-2026: 723 pruebas de aplicación (722 pasan, 1 omitida), 6.548 comprobaciones de base de datos, 109 del sitio. Esos números salen del informe a gerencia, no los he reproducido yo.
3. Decir siempre qué no se comprobó. El recurrente: nada se probó en teléfono real, ni NFC con lector, ni la función de borde bajo Deno, ni contra el servicio alojado, ni en iPhone, ni en navegadores distintos de Chromium.
4. No trasladar decisiones técnicas ni de precio ni de alcance al propietario. Se toman, se registran con su razón y se le informa. Lo que depende de él se le pide con el paso exacto y el motivo.
5. Terminar cada respuesta con lo que sigue sin responder del propietario, y solo lo pendiente. No repetir lo ya contestado ni recordarle el tope de Vercel.
6. Evitar adjetivos de calidad sin evidencia. «Probado con datos ficticios» y «En desarrollo» son rótulos honestos y el sitio los usa.
7. En textos legales, afirmar solo lo que tiene fuente. Toda afirmación lleva V, R o NV, y lo dudoso va al abogado.
8. Avisar de que conviene abrir otra conversación cuando el contexto pasa del 60 por ciento o termina una etapa, guardar el estado y entregar el mensaje de arranque.

## 7. Hechos de este código que conviene recordar

- Una cuenta tiene una sola empresa en la base, y por eso el cambio de contexto de grupo se resolvió en la vista y no cambiando de sesión (D-UI-9).
- Con menos de tres trabajadores activos el grupo no recibe horas, incidencias ni alertas, y la interfaz escribe «Reservado», no cero (D-096, D-UI-9).
- El superadministrador no abre sesiones de soporte: las abre el administrador de la empresa con segundo factor (D-100).
- `api.fichar` rechaza `nfc_sdm` y `tarjeta_terminal`; solo los acepta la función de borde (D-NFC-01).
- Un contador NFC repetido retiene el evento, no lo borra, y una persona administradora distinta de quien fichó lo admite o descarta (D-NFC-04).
- Los precios de hardware y el prepago de 60 meses son propuesta del equipo y la decisión es del propietario (D-106).
- Los topes por plan (D-094) existen en el sitio y en la matriz de precios, pero en la base solo el valor 5 de Gratis.
- El sitio solo cuenta con tipado, términos vigilados, peso y recorridos de Chromium como verificación; no hay prueba en móviles reales.

## 8. Discrepancias de documentación detectadas hoy

- El informe a gerencia habla de `docs/abogado/` y de `docs/abogado/PAQUETE_PARA_EL_ABOGADO.md`. En el repositorio no existe esa carpeta: el dossier es `docs/PREGUNTAS_PARA_ABOGADOS.md` (último cambio del 18-12-2026). Quien lo creó debe subirlo, o se corrige la referencia.
- El registro de decisiones salta de D-104 a D-106: no hay D-105. Conviene confirmar si falta o si se dejó libre.
- `docs/ESTADO_REAL_19-12-2026.md` cuenta 593 pruebas de aplicación y 5.156 de base de datos sobre el commit `7ebaf21`; el informe a gerencia cuenta 723 y 6.548 al cierre. Mandan las cifras del cierre.
- `docs/ALCANCE_COMPLETO.md` está desfasado según el propio estado.

## Propuestas para CLAUDE.md

No se ha editado `CLAUDE.md`. Propongo al propietario estas reglas, que ya se vienen aplicando, para que decida si pasan a la sección 9.

1. **Reparto entre agentes.** Cada subagente trabaja con un conjunto de rutas propio; solo un agente ejecuta compiladores y suites a la vez; quien coordina repite la verificación y comitea por rutas, nunca con `git add -A`.
2. **Compilación limpia antes de publicar.** Antes de subir algo que se despliega, se compila una copia limpia del repositorio con el mismo comando del servicio de despliegue, para detectar archivos ignorados por `.gitignore`.
3. **Pruebas sin dependencia del reloj.** Una prueba de base de datos no usa fechas fijas ni `current_date` de UTC para lógica de la sede; se usan fechas relativas o la zona de la sede, y la suite pasa con el reloj fijado a las horas límite.
4. **Reparto de decisiones.** El equipo decide y registra lo técnico, lo de precio y lo de alcance; el propietario decide publicar, gastar, comprar hardware y qué ofrece el negocio. Ninguna decisión del segundo grupo se escribe como si estuviera tomada.
5. **Construido no es verificado.** Todo informe de avance separa lo construido de lo verificado, cita el commit y las cifras, y declara lo no comprobado (teléfono real, hardware, servicio alojado, Deno).
6. **Un nombre tiene una sola escritura.** La marca se escribe OpskrOn en todo texto, código y logotipo, y el equipo no redibuja los activos que entrega el propietario.
7. **Documentos citados deben existir.** Un informe que remite a un archivo comprueba antes que está en el repositorio.
