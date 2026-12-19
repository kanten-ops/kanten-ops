# Guía de instalación y pruebas: de la mesa a la sede

Versión 0.1, 19 de diciembre de 2026. Está escrita para el propietario y para quien instale, sin conocimientos previos de NFC. Cada paso dice qué hacer, qué debes ver y qué hacer si no sale. Se complementa con `docs/GUIA_APP_EN_TU_MOVIL.md` (instalar la app), `docs/PROTOCOLO_PRUEBA_MOVILES.md` (once pruebas del móvil), `docs/paquetes/modelo_c/fuentes_editables/02_guia_instalacion.md` (instalación física) y `docs/guias/INVENTARIO_DE_COMPRA.md` (qué comprar).

**Marcas.** V: comprobado en el repositorio o en una fuente. R: dato secundario. NV: propuesta o práctica no comprobada, que esta guía hará por primera vez. Cada texto de pantalla citado entre comillas es el que lleva el código actual.

## 0. Lo que hay que saber antes de empezar

Estado real de lo que vas a probar, para que un fallo no te sorprenda ni te haga dudar de ti:

| Pieza | Estado hoy | Fuente |
|---|---|---|
| Verificación de la placa en el servidor (firma, contador, época, revocación) | Construida y probada con placas simuladas: 194 comprobaciones de base de datos, pruebas unitarias con los vectores de NXP y un recorrido de navegador de 68 comprobaciones | D-NFC-08 |
| Consola de placas y tarjetas (registrar, sustituir, revocar, revisar lecturas retenidas) | Construida (`src/componentes/fichaje/ConsolaEtiquetasNfc.tsx`). Nunca usada con una placa real | D-NFC-06 |
| Cola sin red cifrada en el teléfono | Construida. Probada en navegador. Nunca en un teléfono real con placa | `ESTADO_REAL_19-12-2026.md` |
| Herramienta de provisión (lógica, resumen de claves, reanudación) con placa simulada | Construida y probada | `supabase/functions/_shared/provision.ts` |
| **Adaptador de la herramienta al lector USB real** | **Construido** en `scripts/nfc/provision/` (PC/SC, licencia ISC) y verificado contra una etiqueta simulada a nivel de protocolo; falta la primera prueba con un lector y una etiqueta físicos | `scripts/nfc/provision/LEEME.md`; D-NFC-09 |
| App «OpskrOn Dev» Android (APK) | Compila. Nunca arrancó en un teléfono real | `ESTADO_REAL_19-12-2026.md` |
| App en iPhone | Se compila en un Mac con Xcode. NFC solo con cuenta de Apple de pago | `GUIA_APP_EN_TU_MOVIL.md`, parte B |
| Modo kiosco, atestación y avisos remotos de la app nativa | Apagados por interruptor. El modo kiosco de la app no es el bloqueo de empresa | `PROTOCOLO_PRUEBA_MOVILES.md`, prueba 9 |
| Módulo «Placas NFC» en la empresa de ensayo | **No está activo** en el proyecto alojado. Activar módulos es potestad de un superadministrador, que no existe en el ensayo, o de una compra de prueba en Stripe | D-107 |

Consecuencia práctica: **la primera placa real que toques será la primera vez que esto funciona fuera de un simulador.** Si algo falla, es información. Anota el texto exacto de la pantalla y la hora.

**Reglas que no cambian** (CLAUDE.md, sección 9, y `GUIA_APP_EN_TU_MOVIL.md`):

1. Solo datos ficticios. Ninguna persona real en la empresa de ensayo hasta que el sistema esté garantizado.
2. Ninguna contraseña, clave secreta, código TOTP, clave de servicio ni clave maestra se pega en el chat. Las claves de este flujo no deben pasar nunca por una conversación.
3. No se publica nada ni se sube a ninguna tienda de aplicaciones.
4. Si una prueba exige gastar dinero (una compra, un servicio), se pregunta antes al propietario.

## Parte A. Preparar la sede (o la mesa)

### A.1 Visita previa (20 a 60 minutos según el tamaño)

1. Pide el plano o dibuja un croquis. Marca accesos de personal y de público, zonas de trabajo y cuartos de limpieza.
2. Anota por dónde entra y sale el personal en la práctica, que no siempre es la puerta principal.
3. Para cada punto candidato apunta: tipo de superficie (pared pintada, azulejo, metal, madera), si hay metal detrás, si se ve desde la calle, si hay cobertura móvil y si hay riesgo de golpes o de agua.
4. Con un Android con NFC activado, toca el punto con una placa de prueba sin provisionar y anota si el móvil la detecta a la primera.
5. Haz una foto de cada punto con una regla o una moneda como referencia.
6. Pide por escrito a quien corresponda la autorización para taladrar o pegar. Si el local no es del cliente, la autorización es de la propiedad.
7. Pon un código a cada punto (ENTRADA, SALIDA, ZONA 1…). Ese código es el nombre que verás luego en la consola.

Resultado: croquis con puntos numerados, foto por punto y autorización firmada. Es la base del acta (Capítulo 9 del manual de seguridad y lanzamiento).

### A.2 Dónde poner cada placa

* Una de entrada y una de salida, a 30 cm como mínimo entre sí (NV), para que un toque no active las dos.
* Dentro del local y no visible desde la calle. Un punto visible desde fuera se puede tocar desde fuera.
* Centro de la placa entre 0,80 y 1,20 m del suelo, a 35 cm como mínimo de un rincón. Es un criterio de buena práctica por analogía con los mecanismos accesibles del CTE; la placa no es un mecanismo de mando y el código técnico no la regula directamente (V el criterio, NV su aplicación).
* Una sola placa por punto. No pegues una placa sobre otra.
* Frente a la placa, un espacio libre para acercar el móvil (NV).

### A.3 Preparar la superficie y fijar

1. Limpia con alcohol isopropílico y deja secar.
2. En metal usa solo disco antimetal. Una pegatina normal sobre metal no lee o lee mal (NV).
3. En pared pintada o azulejo vale la pegatina o el disco. Pega sobre una pieza entera de azulejo, nunca sobre la junta.
4. Fija con cinta de espuma acrílica de doble cara y sella el perímetro con silicona. Pon precinto numerado en el borde y anota su número.
5. **Deja curar hasta 24 horas antes de la prueba final** (NV). Los tiempos de la prueba que siguen se cuentan desde el curado.
6. No imprimas el UID ni claves en la placa. El rótulo visible es solo un número de inventario.

Tiempos orientativos de instalación (NV, se medirán): 10 a 15 minutos por placa y 45 a 60 minutos en un centro pequeño.

### A.4 Preparar los equipos

Para cada móvil, tableta o PDA de prueba:

1. Cargar al 100 % y actualizar Chrome desde Google Play. Android 10 o superior con parches vigentes (propuesta, NV).
2. Ajustes, Conexiones, **NFC activado**. Si no existe la opción, el aparato no tiene NFC.
3. Fecha y hora automáticas. Una hora puesta a mano marca el evento como de reloj dudoso.
4. Quitar fundas gruesas para la primera prueba y probar después con funda.
5. iPhone: iPhone XS o XR en adelante con iOS reciente, o iPhone 7, 8 y X con iOS 14 o posterior y el lector NFC añadido al Centro de Control. El comportamiento de Safari con el mensaje dinámico es R (ShopNFC) y está sin probar en aparato real: es la prueba P-02.
6. Apunta modelo y versión del sistema en la hoja de registro (Parte H).

## Parte B. Dejar lista la empresa de ensayo en la consola

La empresa de ensayo la prepara el equipo con datos ficticios. Lo que sigue lo haces tú en la consola. Las rutas son las del código actual.

1. **Entrar.** Dirección de la app que te da el equipo (puede ser `app.opskron.com` o una dirección `opskron-app*.vercel.app`, D-107; si no está publicada, usa la local `http://localhost:3100/acceso` del entorno local, `docs/GUIA_ENTORNO_LOCAL.md`). Entras como administrador y confirmas con el segundo factor (código TOTP de tu aplicación autenticadora). Sin segundo factor no puedes registrar placas.
2. **Activar el módulo «Placas NFC».** Sin él, la consola contesta «Las placas NFC no están contratadas». En el ensayo alojado el módulo no está activo: **pide al equipo que lo active** o haz la compra de prueba en Stripe con la tarjeta de prueba 4242 4242 4242 4242, que activa módulos por el webhook (D-107). Esto es un bloqueo conocido, no un fallo tuyo.
3. **Sedes y zonas.** Consola, «Sedes y zonas», «Nueva sede». Pon nombre, dirección, latitud y longitud, y el radio de geocerca (por defecto 150 m). Elige el modo de geocerca: «Sin control de ubicación», «Avisar si se ficha fuera» o «Exigir estar dentro para fichar». Para la prueba de geocerca empieza por «Avisar» y luego pasa a «Exigir».
4. **Zonas.** Dentro de la sede, crea una zona por cada placa de ronda (por ejemplo ZONA 1, ZONA 2). La placa de entrada y la de salida pueden ser de «Toda la sede».
5. **Personas ficticias.** Consola, «Personas». Crea al menos tres: una para el móvil Android, otra para el iPhone y otra para la tarjeta. Si el alta de personas está bloqueada por una regla de plan (D-094), pídelo al equipo.
6. **Política de métodos.** Consola, «Métodos de fichaje», pestaña «Política de métodos». Marca como permitidos los métodos `nfc_sdm` (placa de sede) y `tarjeta_terminal` (tarjeta en la tableta), además de `sesion_app` y `qr_dinamico` como respaldo. Los grados que muestra la consola: 1 Sesión o PIN, 2 QR de la sede, 3 Placa o tarjeta NFC o llave del teléfono, 4 NFC dentro de la zona, 5 varios refuerzos. Para esta campaña deja el grado mínimo en 3 en las zonas con placa.
7. **PIN de tableta.** Misma sección, pestaña «PIN y llaves». Da un PIN de 4 a 8 cifras a las personas de prueba (valor por defecto del número de cifras y de intentos, se puede cambiar).
8. **Geocerca dibujada.** Pestaña «Geocerca». El administrador dibuja la zona de fichaje con segundo factor. Sin dibujar, sirve el radio de la sede.

Comprobación: en «Métodos de fichaje», pestaña «Placas y tarjetas NFC», debe verse el botón «Registrar etiqueta» y el mensaje «No hay etiquetas registradas en esta sede».

## Parte C. Provisionar las etiquetas

«Provisionar» es poner a cada etiqueta sus claves propias, diferentes de las de fábrica, y activar el mensaje que cambia en cada toque. Quien lo hace es OpskrOn, nunca el proveedor (D-078). Las claves de cada etiqueta salen de una clave maestra del cliente, guardada cifrada en la base y abierta solo por una clave de envoltura que fija el servicio de confianza (D-NFC-02). Ni tú ni nadie ven nunca una clave.

### C.1 Con el simulador (funciona hoy, sin hardware)

El simulador `scripts/nfc/simulador.mjs` hace lo que hace una etiqueta real en cada toque, a nivel de protocolo: sube su contador de lecturas y emite una URL con el mensaje cifrado y la firma. No imita el chip, ni sus órdenes, ni el lector. Sirve para ver que el servidor acepta la firma y rechaza la repetición. Es un trabajo de quien instale en un ordenador con el repositorio.

Requisitos: Node 22 o posterior y el repositorio con sus dependencias (`npm ci`).

1. Elige una clave maestra de ensayo (32 cifras hexadecimales) y un UID de ensayo (14 cifras). **Todo dato es ficticio**: una clave maestra de verdad no se pasa nunca por la línea de órdenes.
2. En una terminal, en la carpeta del proyecto:

```
node scripts/nfc/simulador.mjs --maestra 00000000000000000000000000000000 --uid 04c10000000001 --epoca 1 --toques 3
```

3. Verás tres líneas con el contador y la URL: `1 https://placa.opskron.invalid/n?e=…&m=…`, luego 2 y luego 3. Cada URL es un toque distinto. El contador sube siempre.
4. Para el formato máquina añade `--json`. Para atar la URL a una placa registrada en la consola, añade `--ref <identificador de la etiqueta>`.
5. El contraste independiente `scripts/nfc/contraste.py` recalcula cada mensaje con otra implementación del cifrado (Python, librería `cryptography`) y dice si son válidos. Lo usa el equipo, no es un paso tuyo.
6. **El recorrido completo con navegador.** El equipo ejecuta `scripts/e2e-nfc/recorrido.mjs` sobre su entorno propio (`scripts/e2e-nfc/entorno.sh`): app, servidor simulado y base reales, etiquetas simuladas y un doble del lector del navegador. Imprime una línea PASA o FALLA por comprobación. Resultado en D-NFC-08: 68 comprobaciones. Si quieres verlo, pídelo al equipo y exige las capturas.

**Qué prueba el simulador:** que el servidor autentica, cuenta y rechaza bien. **Qué no prueba:** el chip, las órdenes con las que se cambian las claves, el lector USB ni el lector NFC del teléfono.

**Prueba de repetición con el teléfono real y sin provisión (opcional, NV, nunca ejecutada).** Con una pegatina NFC que acepte escritura libre (una de las de prueba sin provisionar, si el chip lo permite sin autenticarse, o cualquier pegatina NTAG213 genérica), escribe con una aplicación de escritura NFC una URL generada por el simulador. Al tocarla con el teléfono dos veces, la primera lectura debe entrar y la segunda, con el mismo contador, debe quedar retenida (prueba P-06). El UID que cuenta es el del mensaje simulado, que debe estar registrado en la consola.

### C.2 Con el lector real

**Estado: el adaptador al lector está construido y probado contra una etiqueta simulada (`scripts/nfc/provision/`, con `LEEME.md` para el instalador), en dos modos: el local, con la clave maestra del cliente en el ordenador, y el remoto, donde el servidor entrega las claves de cada etiqueta (apartado C.3). La primera etiqueta real es la prueba que falta: sigue el orden de abajo y anota el resultado en la hoja de registro. Si el lector falla en los pasos 1 o 3, queda descartado para provisión.**

Prueba de aceptación del lector, con una placa de fábrica y los lectores en este orden: D-Logic µFR Nano y ACR1552U.

1. El lector se enumera en el ordenador y transmite órdenes ISO/IEC 14443-4 sin filtrarlas.
2. Se selecciona la aplicación NDEF del NTAG 424 DNA y se lee su NDEF con SDM desactivado.
3. Autenticación AES con la clave de fábrica (16 bytes a cero), cambio de una clave de prueba y nueva autenticación con ella.
4. Se activa SDM, se lee la URL generada y se verifica en el servidor la firma y el contador, con el vector de referencia de la nota AN12196.
5. Se repite la lectura desde un Android con Chrome y desde un iPhone XS o posterior. NXP dice que los aparatos con NFC abren el enlace sin aplicación (V, AN12196, p. 2); en Safari de iPhone está sin probar (NV).

Si los cinco pasos pasan con el mismo lector y la misma placa, el lector queda aprobado para provisión.

**Flujo de provisión** (el de `provisionar()`, ya probado con placa simulada, `provision.ts`):

1. La persona instaladora entra con el administrador del cliente, con segundo factor, en la herramienta de provisión.
2. Conecta el lector y apoya una placa sin provisionar.
3. La herramienta lee el UID, pide al servidor las cinco claves de esa etiqueta (derivadas del UID y de su época) y se autentica en cada ranura con la clave actual.
4. Cambia las cinco claves, configura el mensaje dinámico (mensaje cifrado en la ranura 1 y firma en la ranura 2) y escribe la URL.
5. Lee la placa una vez y entrega el mensaje al servidor, que solo la activa si verifica con las claves nuevas.
6. Si algo se corta a medias, vuelves a apoyar la misma placa: la herramienta prueba en cada ranura la clave nueva y, si no, la anterior, y continúa. Una placa no queda inservible por un corte (prueba C-B-13).
7. La placa pasa a «Activa» en la consola.

**Reglas de seguridad de la provisión** (modelo C, 5.4): el ordenador de provisión es de uso exclusivo, con disco cifrado y sesión del administrador; las claves nunca se guardan en el ordenador; al terminar se registra lote, UID, sede, zona, tipo, fecha y operario; las placas de repuesto quedan en estado «En reserva» y el servidor las rechaza hasta que se activan.

### C.3 Provisión remota: etiquetas compradas en el país del cliente, sin clave maestra en el ordenador

Es la forma de trabajar con un cliente fuera de España, por ejemplo en Colombia, sin enviar hardware. La persona instaladora compra las etiquetas NTAG 424 DNA allí, conecta un lector PC/SC a su ordenador e inicia sesión como instaladora autorizada de la empresa. La herramienta pide al servidor, etiqueta por etiqueta y con el UID que acaba de leer, las claves que esa etiqueta necesita. Las claves salen de la clave maestra de la empresa, que no abandona el servidor, y no existe en ningún ordenador de provisión. El procedimiento paso a paso para el instalador, con todos los comandos y mensajes, está en la sección «Provisión remota» de `scripts/nfc/provision/LEEME.md`. Aquí va lo que hace falta preparar y comprobar.

**Antes de la primera etiqueta, quien administra la empresa (con segundo factor):**

1. Comprueba que la empresa tiene contratado el módulo «Placas NFC» y que el periodo de gracia no ha vencido.
2. Si instala otra persona, la habilita como instaladora por el tiempo que dure el trabajo (de una hora a treinta días) con la función `instalador_habilitar` de la API. Al terminar, la revoca con `instalador_revocar`: corta al instante cualquier concesión que tuviera abierta. El administrador que instala él mismo no necesita habilitación, pero sí un segundo factor verificado en las últimas cuatro horas.
3. Da a la persona instaladora el identificador de la sede (o de la persona, para una tarjeta) y la dirección y la clave pública del proyecto. Ninguno de los tres es secreto. La contraseña y los códigos de la aplicación autenticadora los escribe cada persona en su terminal y no se comparten.
4. Con `instaladores` y `provisiones` consulta quién está habilitado y qué etiquetas se han preparado, cuándo y por quién. En la cadena de auditoría de la empresa quedan además la habilitación, cada concesión, cada entrega de claves y cada confirmación, con la cuenta de quien actuó seudonimizada.

**Lo que se prueba, y cómo** (el equipo, sin hardware):

| Qué | Dónde | Resultado |
|---|---|---|
| Reglas del servidor: sin sesión, rol equivocado, UID que no coincide, otra empresa, caducidad, exceso de ritmo, etiqueta ya registrada, claves no guardadas en ninguna tabla | `supabase/tests/database/30_provision_remota_nfc.test.sql` con `scripts/db-test.sh` | 275 comprobaciones |
| La herramienta contra una etiqueta simulada a nivel de órdenes del chip y un doble del servidor | `scripts/nfc-provision-remota.test.mjs` (dentro de `npm test`) | 24 pruebas |
| La lógica de la función de borde | `supabase/functions/_shared/provision_remota.test.ts` (dentro de `npm test`) | 11 pruebas |
| Recorrido completo: la herramienta real, la base real con todas sus migraciones y la lógica de la función de borde en un servidor local | `scripts/e2e-nfc/recorrido-provision-remota.mjs`, con el entorno local en marcha (`scripts/entorno-local.sh arriba`) | 76 comprobaciones |

**Lo que sigue sin probar** y que la primera campaña con hardware debe comprobar: una NTAG 424 DNA de verdad y un lector físico; la función ejecutada bajo Deno en el proyecto de Supabase con una sesión real de Auth (los recorridos usan un Auth simulado); la pregunta de contraseña y de código en una terminal interactiva real; y los límites de ritmo con volumen real.

**Dirección grabada en las etiquetas.** El servidor la toma del secreto `OPS_NFC_URL_BASE` de la función `fichaje-nfc` (una dirección `https` sin barra final). Mientras no esté definido usa la de ensayo, `https://placa.opskron.invalid/n`, que no abre ninguna página y la herramienta lo anota en el resultado. **Antes de grabar ninguna etiqueta que vaya a quedar instalada hay que fijar ese secreto con la dirección definitiva, porque la dirección queda grabada en la etiqueta.** Qué dominio es el definitivo es una decisión del propietario; la herramienta no la toma.

## Parte D. Registrar placas y tarjetas en la consola

Antes de provisionar, o justo después, se da de alta cada etiqueta en la consola. Sin alta no ficha.

1. Consola, «Métodos de fichaje», pestaña **«Placas y tarjetas NFC»**.
2. Pulsa **«Registrar etiqueta»**.
3. En «Qué es», elige «Placa de la sede (la leen los móviles de las personas)» o «Tarjeta de una persona (se pasa por la tableta de la sede)».
4. En «Número de la etiqueta (UID, 14 cifras)», escribe el que da la herramienta o pulsa **«Leer el número acercando la etiqueta»** (solo en un navegador con NFC, es decir Chrome en Android). Debe tener 14 cifras hexadecimales. Si dice «Este lector no da el número de la etiqueta», escríbelo a mano.
5. «Nombre (opcional)»: usa el código de tu croquis (ENTRADA PRINCIPAL, SALIDA, ZONA 1).
6. Si es placa: «Zona de la placa» (o «Toda la sede»). Si es tarjeta: «Persona».
7. Pulsa **«Registrar»**. Debe aparecer: «Etiqueta registrada. Queda pendiente de provisión: la herramienta con lector graba sus claves y la activa. Hasta entonces no ficha.»
8. En la tabla, el estado dice **«Pendiente de provisión»**. Cuando la provisión termina, pasa a **«Activa»**.

Mensajes de rechazo y su causa (son los del código):

| Texto | Qué ha pasado |
|---|---|
| «Solo el administrador registra etiquetas.» | Entraste con otro rol. |
| «Confirma con tu segundo factor para registrar etiquetas.» | Falta el segundo factor. |
| «Las placas NFC no están contratadas.» | Falta el módulo. Pídelo al equipo. |
| «El número de la etiqueta debe tener 14 cifras hexadecimales.» | UID mal escrito. |
| «Esa etiqueta no se puede registrar: ya está en uso.» | El UID ya existe, también en otro cliente. No dice de quién es. |
| «Esa persona ya tiene una tarjeta: sustitúyela para darle otra.» | Una persona solo puede tener una tarjeta viva. |

**Sustituir.** En una fila activa, botón **«Sustituir»**: registras la nueva y la anterior queda revocada en la misma operación, motivo «Sustituida». Nunca se reasigna un UID antiguo.

**Puntos de ronda.** Consola, «Rondas», «Puntos»: en un punto con método NFC, botón «Placa» para asignarle una placa de sede ya registrada. Los puntos de ronda solo admiten placas de sede, no tarjetas.

## Parte E. Instalar la PWA y el APK

### E.1 La PWA (una página que se instala desde el navegador)

La PWA es la app web que se añade a la pantalla de inicio. No hace falta tienda ni APK. Para fichar con la placa en Android hace falta Chrome (V, lectura con Web NFC solo en Chrome para Android desde la versión 89, MDN, 28-11-2026).

* **Android, Chrome.** Abre la dirección de la app. Menú de los tres puntos, **«Instalar aplicación»** o «Añadir a pantalla de inicio». Aparece el icono. Ábrelo desde el icono.
* **iPhone, Safari.** Abre la dirección. Botón Compartir, **«Añadir a pantalla de inicio»**. En el iPhone, tocar una placa abre su URL en Safari y no en la PWA instalada (R, ShopNFC y Apple, lectura en segundo plano), de modo que el iPhone ficha desde el navegador.
* **Primera pantalla:** «Entrar» con correo y contraseña de una cuenta de ensayo.
* Al instalar, `src/app/sw.ts` guarda lo necesario para trabajar sin red. Para comprobarlo, activa el modo avión después de entrar y abre la app: debe cargar la pantalla de inicio (NV, nunca probado en un teléfono).

### E.2 El APK (la app nativa «OpskrOn Dev» para Android)

Los pasos completos están en `docs/GUIA_APP_EN_TU_MOVIL.md`, parte A. Resumen:

1. Consigue el archivo `opskron-dev-debug.apk` (unos 20 MB) del equipo, o compílalo con `npm run app:apk` en un ordenador con Android Studio.
2. Pásalo al teléfono por cable, correo o Drive.
3. Ábrelo. Android pide permitir instalar de esta fuente. Si Play Protect dice «Aplicación no verificada», pulsa «Instalar de todos modos». Es normal en una app de desarrollo.
4. Primera pantalla: «Entrar». Debajo, el enlace **«Conexión y pruebas del móvil»**. Ahí pegas la **clave pública** del proyecto (la «anon» o «publishable»; nunca la «service_role» ni ninguna «secret», que la app rechaza).
5. Cierra la app del todo y ábrela. Entra con la cuenta de ensayo de un operario.
6. Comprueba que la tarjeta de pruebas dice «Estás dentro de la app (Android)». Si dice «navegador», no estás probando lo nativo.

**iPhone con la app nativa:** se compila en un Mac con Xcode y tu Apple ID. Para leer NFC hace falta una cuenta de Apple de pago (parte B de la guía). No es necesario para la campaña mínima: el iPhone ficha con la PWA y Safari.

## Parte F. Configurar la tableta en modo quiosco

El quiosco sirve para fichar con PIN o con tarjeta en una tableta compartida de la sede. Lo que hay hoy:

* **Ruta del quiosco.** `/quiosco` en el navegador de la tableta. Muestra el nombre de la sede, la lista de personas, pide entrada o salida y luego el PIN, o acepta la tarjeta acercada. En la consola de fichaje hay botones «Abrir quiosco con PIN» y «Abrir quiosco QR» que abren `/quiosco` y `/quiosco/qr`.
* **Sin red.** El fichaje con PIN y con tarjeta funciona sin conexión y se guarda en la cola cifrada de la tableta. El servidor comprueba el PIN o la firma de la tarjeta al sincronizar. La tableta no descifra la tarjeta: sabe de quién es por el identificador de su URL y por la lista de tarjetas de la sede que descargó con red, y el servidor decide con el UID de dentro.

Pasos:

1. **Cuenta de la tableta.** La tableta entra con la sesión de un supervisor o administrador (D-NFC-03). Usa una cuenta de ensayo dedicada a esa tableta, nunca la tuya.
2. **Descargar con red.** Con conexión, abre `/quiosco`, elige la sede y espera a que descargue la lista de personas y de tarjetas. Sin esa descarga, la tableta no reconoce tarjetas sin red.
3. **Instalar la PWA** (parte E) para abrirla a pantalla completa.
4. **Que no se apague.** Pantalla encendida mientras carga (Ajustes del sistema, opciones de desarrollador, «Mantener activo») (NV, depende del fabricante), brillo medio, rotación bloqueada, notificaciones desactivadas, Chrome actualizado y la optimización de batería desactivada para Chrome. Cargador conectado todo el tiempo.
5. **Fijar la pantalla** para que nadie salga del quiosco. Dos vías, ninguna es seguridad fuerte:
   * Con el APK: tarjeta «Interruptores», enciende «Modo kiosco», reinicia la app, tarjeta «Modo kiosco», «Activar». Pantalla completa y teclas bloqueadas, «Salir» lo desactiva. **No es el bloqueo de empresa**: apunta qué teclas escapan (prueba 9 del protocolo del móvil).
   * Con Android: «Fijar pantalla» o «Anclar aplicación» desde Ajustes, Seguridad (NV, el nombre cambia por fabricante). Se sale con una combinación de botones.
   * El bloqueo real exige un dispositivo totalmente administrado y la lista de aplicaciones permitidas con `setLockTaskPackages()` (V, documentación de Android, desde Android 5.0). Está fuera del alcance de esta campaña.
6. **Fotos y firma.** Si la política de la sede exige foto o firma, el quiosco las pide en pantalla (`CamaraFoto`, `FirmaPad`). Ajusta en «Métodos de fichaje» el porcentaje de foto y la exigencia.
7. **Colocación física.** La tableta a 0,80 a 1,20 m del suelo, en un soporte atornillado, cargador oculto, en un punto vigilado. La placa NFC de la tableta queda en su parte trasera o lateral, según el modelo: busca el punto de lectura en la ficha (NV).

## Parte G. Pruebas de aceptación

Cada prueba tiene una clave, qué preparar, qué hacer, cuándo **APRUEBA**, cuándo **FALLA** y dónde mirarlo. Hazlas con la placa curada, la cubierta puesta, a la distancia y altura reales de uso. Anota el resultado, la hora, el modelo y el texto exacto en la hoja de la Parte H. Si falla una, no entregues la placa: corrige o sustituye.

### P-01. Fichaje con placa (Android)

* **Prepara.** Placa activa en la consola con zona. Android con NFC y Chrome, sesión iniciada con la persona de ensayo en la PWA o en el APK. Con red.
* **Haz.** Abre «Fichaje» y acerca el móvil a la placa. Repite para la salida.
* **APRUEBA** si el móvil lee a la primera, la app muestra la sede y zona correctas, el fichaje aparece en «Fichajes de hoy» con el recibo y pasa de «pendiente» a «enviado a las HH:MM» en menos de 15 segundos. En la consola, «Métodos de fichaje», pestaña «Fichajes y evidencias», aparece el fichaje con método placa NFC y grado 3 (o 4 si hay geocerca activa y dice «dentro», D-NFC-03). La entrada y la salida se emparejan.
* **FALLA** si el móvil no detecta la placa tras tres intentos, si abre otra aplicación, si el servidor rechaza una placa válida, si la entrada y la salida no se emparejan o si el grado mostrado es menor de 3.
* **Si falla.** NFC apagado, funda gruesa, placa sobre metal sin separador, Chrome desactualizado, placa en «Pendiente de provisión» o módulo sin activar.

### P-02. Fichaje con placa (iPhone)

* **Prepara.** iPhone XS o posterior, iOS actualizado, sesión en la PWA de Safari o en la app nativa (con cuenta de pago).
* **Haz.** Con la pantalla encendida y desbloqueada, acerca el iPhone a la placa. Debe aparecer una notificación del sistema con la dirección. Tócala.
* **APRUEBA** si Safari abre la URL y el servidor valida el mensaje y acepta el fichaje o muestra qué falta (por ejemplo, iniciar sesión). Esta prueba es la que despeja la mayor incógnita: si el iPhone ficha sin aplicación (NV, inferencia de OpskrOn).
* **FALLA** si no aparece notificación, si la URL no llega completa o si el servidor no ve el mensaje. Anota el modelo exacto.
* **Límite conocido.** La lectura en segundo plano no funciona con el iPhone sin desbloquear, con la cámara en uso o en modo avión (V, Apple, 28-11-2026).

### P-03. Fichaje con tarjeta en la tableta

* **Prepara.** Tarjeta registrada y activa para una persona de ensayo. Tableta con sesión de supervisor, `/quiosco` abierto y lista de tarjetas descargada.
* **Haz.** Elige entrada. Acerca la tarjeta a la tableta.
* **APRUEBA** si la tableta anuncia el nombre de la persona, muestra «entrada registrada», el fichaje llega a la consola con método tarjeta y grado 3 y sin geocerca (la tableta está en la sede). Si la política exige foto del PIN de quiosco, el quiosco la pide (D-NFC-03).
* **FALLA** si anuncia a otra persona, si el servidor acepta una tarjeta de otra persona o si no la lee. Con una tarjeta presentada con el identificador de otra persona el servidor debe rechazar con `tarjeta_de_otra_persona` (D-NFC-05). Prueba también esto con una tarjeta revocada.

### P-04. Sin red

* **Prepara.** Placa, móvil con sesión y tarjeta con tableta descargada, ambos con red al principio.
* **Haz (móvil).** Modo avión. Fichar entrada con la placa dos veces seguidas (dos toques distintos con la misma placa). Cierra la app del todo y ábrela. Quita el modo avión y espera 15 segundos.
* **APRUEBA** si tras reabrir siguen 2 fichajes «pendientes de envío», al volver la red pasan a «enviado» solos, sin duplicados, y en la consola aparecen con la hora del toque y no con la de la sincronización. Cada toque lleva su contador y el servidor los acepta en orden. Si llegan en otro orden, el aviso `contador_fuera_de_orden` es normal (D-NFC-04).
* **FALLA** si se pierde un fichaje, si se duplica o si el servidor rechaza una lectura legítima. Una lectura de más de 12 horas lleva el aviso `lectura_antigua`: no es un fallo.
* **Repite** con la tableta y la tarjeta, y reiniciando el teléfono con pendientes (prueba 4 del protocolo del móvil).
* **Medida extra.** En un Android de gama baja, guarda 50 fichajes sin red y mira si el botón tarda en responder (esperado, sin retardo apreciable).

### P-05. Geocerca

* **Prepara.** La sede con latitud, longitud y radio. Modo «Avisar si se ficha fuera» primero y «Exigir estar dentro para fichar» después. Permiso de ubicación del navegador o de la app en «Mientras se usa la app».
* **Haz.** Ficha con la placa dentro del radio. Después ficha a más de 300 metros de la sede (o simula con un lugar distinto si la placa es movible). Después niega el permiso de ubicación y repite.
* **APRUEBA** si dentro la consola muestra «dentro · N m» y grado 4; fuera, con «Avisar», el fichaje entra con el aviso de fuera de la zona; con «Exigir», se rechaza; sin permiso se puede fichar igual y la consola lo marca como sin posición (la app dice «Sin posición»). La ubicación se pide solo en el instante de fichar, nunca al abrir la app.
* **FALLA** si pide la ubicación al abrir, si guarda trayectoria, si bloquea un fichaje legítimo con «Avisar» o si la precisión es mayor que el máximo y aun así lo da por dentro.

### P-06. Contador repetido (repetición o clonado)

* **Prepara.** Una etiqueta cuya URL puedas repetir: la del simulador escrita en una pegatina libre (Parte C.1), o el equipo con el recorrido del entorno de prueba. Registrada en la consola con la persona de ensayo.
* **Haz.** Toca una vez (entra). Toca una segunda vez con el mismo mensaje.
* **APRUEBA** si la primera lectura entra en el libro y la segunda **no entra**, no se borra y queda en «Lecturas en revisión» con persona, fichaje, etiqueta y «contador repetido». Una persona administradora **distinta** de quien fichó puede «Admitir» (entra con grado 1 y los avisos `contador_repetido` y `admitido_tras_revision`) o «Descartar» (queda guardada, ya revisada). La tabla no admite borrados.
* **FALLA** si la segunda lectura entra con grado 3, si desaparece sin rastro o si la misma persona puede admitir su propia lectura.
* **Variante.** Un contador por debajo del máximo pero nunca visto se admite con el aviso `contador_fuera_de_orden`. Un salto de más de 50 genera `salto_de_contador` y alerta.

### P-07. Revocación

* **Prepara.** Una placa activa que ya haya fichado y una tarjeta activa. Dos personas administradoras.
* **Haz.** En «Placas y tarjetas NFC», botón **«Revocar»** de la placa, elige el motivo (Pérdida, Robo, Deterioro, Sospecha de copia, Baja de la persona u Otro motivo) y pulsa **«Revocar ahora»**. Debe decir: «Etiqueta revocada. El servidor ya rechaza cualquier lectura suya.» Toca la placa de nuevo.
* **APRUEBA** si el estado es «Revocada», aparece el motivo y la hora, el toque siguiente se rechaza en el servidor, el rechazo queda anotado en la cadena y la placa no se puede reactivar (hay que registrar otra). La baja de una persona revoca sus tarjetas con el motivo «Baja de la persona».
* **FALLA** si un toque posterior entra en el libro, si se puede reactivar o si la revocación tarda más de 60 segundos con red (objetivo de severidad S1, NV).
* **Extra, dispositivo.** Revoca el móvil de la persona desde «Mis dispositivos» o desde la consola de acceso: sus peticiones se rechazan al instante y, al reconectarse, la app borra solo los datos de la aplicación (en un móvil personal, nunca el teléfono).

### P-08. Ronda

* **Prepara.** Consola, «Rondas», «Puntos»: crea tres puntos con método «nfc_sdm» y asígnale una placa de sede a cada uno. En «Rutas», crea una ruta con los tres puntos y sus ventanas de tiempo. Usa un operario de ensayo con el módulo de rondas.
* **Haz.** En la app, «Rondas», ejecuta la ruta tocando las tres placas en orden. Después omite un punto y repite para ver el aviso.
* **APRUEBA** si cada toque marca su punto, la ronda completa pasa a hecha, y en la consola, «Rondas», «Informes», aparece con las horas. Si saltas un punto, la ronda queda incompleta y el evaluador de plazos del servidor abre el aviso aunque el móvil no conecte.
* **FALLA** si una placa de otra sede marca un punto de esta, si se acepta un toque fuera de la ventana sin aviso o si el informe no lista los toques.
* **No es una alarma.** Las rondas no son un servicio de vigilancia ni una central receptora (V, catálogo, L2).

### P-09. QR de respaldo

* **Haz.** Con una placa fuera de servicio (o con el NFC apagado), escanea el QR de respaldo impreso con la cámara del móvil, o abre `/quiosco/qr` en la tableta y escanéalo.
* **APRUEBA** si el fichaje entra con método QR de la sede y grado 2 (menor que la placa).
* **FALLA** si no abre la app o si pide datos innecesarios.

### P-10. Lectura con cubierta puesta y con funda

* **Haz.** Repite P-01 con la cubierta transparente puesta y con la funda del móvil.
* **APRUEBA** si lee a la primera a la distancia y altura reales. **FALLA** si necesita pegar el móvil a la placa o no lee. Si falla, pasa a un disco antimetal con más separación.

### Criterio de la campaña completa

* **Pasa** si P-01, P-03, P-04, P-06 y P-07 aprueban en al menos un Android y si P-02 está registrada, aprobada o fallida, con su causa.
* **No pasa** si falla P-06 o P-07 (seguridad), o si P-04 pierde o duplica un fichaje. Un fallo de seguridad detiene la instalación en clientes hasta corregirlo.
* **Resultado esperado de esta primera campaña:** puede haber fallos. El informe dirá qué se garantiza, qué no se pudo comprobar y qué riesgo queda (CLAUDE.md, sección 9).

## Parte H. Hoja de registro de resultados (imprimible)

Imprimir en A4 por sede y por día. Rellenar a mano con bolígrafo. Adjuntar las capturas con su número. Archivar con el acta.

```
HOJA DE REGISTRO DE PRUEBAS DE ACEPTACION          Pagina ___ de ___

Cliente / empresa de ensayo: ______________________  Sede: ____________________
Fecha: ____ / ____ / 20____     Instalador: ______________________________
Direccion de la app usada: _____________________  Version de la app: ____________
Lote de placas: ______________  Lote de tarjetas: ______________
Lector usado: ___________________________  Version de la herramienta: __________

EQUIPOS PROBADOS
N.  Modelo exacto            Version del sistema   Version de Chrome   NFC en Ajustes
1   ______________________   __________________    ______________      si / no
2   ______________________   __________________    ______________      si / no
3   ______________________   __________________    ______________      si / no
4   ______________________   __________________    ______________      si / no

PLACAS Y TARJETAS
Codigo (croquis)   Tipo (placa/tarjeta)   Ultimas 4 cifras UID   Precinto N.   Estado en consola
________________   ____________________   ___________________    __________    ________________
________________   ____________________   ___________________    __________    ________________
________________   ____________________   ___________________    __________    ________________
________________   ____________________   ___________________    __________    ________________

PRUEBAS
Clave  Prueba                       Equipo  Hora   Resultado        Texto exacto de la pantalla     Captura N.
P-01   Fichaje con placa, Android   ____    ____   Aprueba / Falla  __________________________      ____
P-02   Fichaje con placa, iPhone    ____    ____   Aprueba / Falla  __________________________      ____
P-03   Fichaje con tarjeta          ____    ____   Aprueba / Falla  __________________________      ____
P-04   Sin red (movil)              ____    ____   Aprueba / Falla  __________________________      ____
P-04b  Sin red (tableta, tarjeta)   ____    ____   Aprueba / Falla  __________________________      ____
P-05   Geocerca (dentro/fuera/sin)  ____    ____   Aprueba / Falla  __________________________      ____
P-06   Contador repetido            ____    ____   Aprueba / Falla  __________________________      ____
P-07   Revocacion                   ____    ____   Aprueba / Falla  __________________________      ____
P-08   Ronda                        ____    ____   Aprueba / Falla  __________________________      ____
P-09   QR de respaldo               ____    ____   Aprueba / Falla  __________________________      ____
P-10   Cubierta y funda             ____    ____   Aprueba / Falla  __________________________      ____

INCIDENCIAS (que, donde, cuando, que se hizo)
_______________________________________________________________________________
_______________________________________________________________________________
_______________________________________________________________________________

RESULTADO GLOBAL:  Aprobada  /  Aprobada con reservas  /  No aprobada
Reservas: _____________________________________________________________________

Firma instalador: ________________   Firma responsable de la sede: ______________
```

No escribas claves, códigos de verificación ni la clave maestra en esta hoja.

## Anexo técnico para quien administre el proyecto de ensayo

Esto no es para el propietario. Es lo que deben comprobar quien tenga acceso a la consola de gestión antes de la campaña con aparatos. Los scripts están en `scripts/ensayo/` y solo valen para el proyecto de ensayo con datos ficticios (referencia `dzpgjnicbxcvqwywfngt`).

1. **Comparar migraciones.** `python3 scripts/ensayo/aplicar_con_humo.py comparar` dice cuántas migraciones del repositorio faltan en el servicio. `aplicar` las aplica una a una, confirma antes por nombre que el proyecto es `opskron-ensayo` y ejecuta una prueba de humo de solo lectura por migración (esquemas, tablas con RLS activa, funciones). La campaña exige la migración `20270120000100_fichaje_nfc.sql` y la función `fichaje-nfc` (D-107). La provisión remota (D-109) añade la migración `20270127000100_provision_remota_nfc.sql` y una versión nueva de la misma función.
2. **Desplegar la función de borde.** `scripts/ensayo/desplegar-funciones.sh fichaje-nfc` la empaqueta y despliega con la verificación de JWT activa.
3. **Secretos.** `OPS_NFC_URL_BASE` (opcional, no es secreta en sentido estricto) es la dirección que se graba en las etiquetas; sin ella se usa la de ensayo no funcional. `OPS_KEK_SDM` es la clave que abre las claves maestras de las etiquetas. **No ejecutar `scripts/ensayo/secretos.py` otra vez una vez provisionada alguna placa**: genera una `OPS_KEK_SDM` nueva y todas las claves maestras envueltas con la anterior dejan de abrirse, y con ellas todas las placas. Los valores no se imprimen ni se pegan en ningún chat.
4. **No usar `reconstruir.py vaciar` con placas provisionadas.** Borra esquemas, roles y usuarios de prueba: las placas registradas dejan de existir en el servidor.
5. **Activar el módulo `placas_nfc`** para la empresa de ensayo con un superadministrador, que hoy no existe en el ensayo, o por la compra de prueba en Stripe.
6. **Auth.** `mailer_autoconfirm = true` sigue activo porque no hay correo configurado: no abrir el alta a personas reales hasta cambiarlo (D-107).
7. **Función de borde bajo Deno.** Quedó comprobada con peticiones sin sesión y con mensajes falsos, pero no con una lectura real firmada por una placa real. Es la primera comprobación de la campaña.

## Qué sigue sin respuesta del propietario

1. Quién activa el módulo «Placas NFC» en el ensayo: el equipo con un superadministrador o la compra de prueba que tú hagas.
2. Aprobar la compra del inventario (`INVENTARIO_DE_COMPRA.md`) para poder empezar la Parte C.
3. Decidir si la campaña incluye al iPhone nativo, que exige una cuenta de pago de Apple.
4. Decidir dónde se hace la sede de ensayo propia (oficina o local prestado) y firmar el acta de préstamo.

Lo que no se pudo comprobar al escribir esta guía: ninguna lectura con lector y placa real, la función de borde con una firma real de placa, el APK en un teléfono, el comportamiento de Safari en iPhone con el mensaje dinámico, ni el nombre exacto de los menús de «Fijar pantalla» en cada fabricante.
