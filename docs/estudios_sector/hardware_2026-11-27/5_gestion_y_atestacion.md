# Área 5. Gestión de dispositivos y atestación

Fecha: 27-11-2026. Repite y completa el borrador de 26-11-2026 (`hardware_2026-11-26/5_gestion_y_atestacion.md`) según D-024: sin tope de precio, por capacidad, con la marca de verificación en cada dato. Verificado en fuente primaria el 28-11-2026: ver la sección «Verificado el 28-11-2026» al final. Las marcas V del 27-11 que no se volvieron a leer ese día conservan su fecha original.

Marcas: **V** leído hoy en la fuente primaria, con URL. **R** fuente secundaria o resumen de buscador, sin lectura directa. **NV** sin verificar: conocimiento previo, inferencia o dato del borrador que no volví a leer hoy.

Herramientas: Firecrawl no tenía créditos (el error indica que el cupo diario se repone el 28-11-2026 a las 06:44 UTC; el borrador decía el 27-11, así que esa fecha queda corregida). Por eso usé WebFetch sobre las fuentes primarias y WebSearch para las secundarias. Varios dominios no resolvieron desde la sesión; la lista está al final.

---

## 1. Resumen

La base técnica del borrador se confirma. Key Attestation de Android, Play Integrity, App Attest de Apple y el modo de bloqueo de tareas (lock task) de Android se leyeron hoy en sus páginas oficiales y coinciden con lo que decía el borrador, con tres precisiones importantes.

La primera es la cuota de Play Integrity. El borrador la describía como 10 000 solicitudes diarias ampliables. La fuente dice que el límite se aplica por proyecto de Google Cloud que no esté vinculado a la app en Play Console. Una app distribuida fuera de Play no puede vincularse, así que se queda en ese tope para todo el parque (V, `developer.android.com/google/play/integrity/quota-limits`). Esto afecta a cualquier diseño en el que la app nativa no vaya por Google Play.

La segunda es la etiqueta de integridad fuerte. En Android 13 o posterior, las etiquetas opcionales `MEETS_BASIC_INTEGRITY` y `MEETS_STRONG_INTEGRITY` solo se devuelven si la app está licenciada, es decir, instalada o actualizada desde Google Play. Una app instalada por otro canal no las recibe (V, `developer.android.com/google/play/integrity/verdicts`).

La tercera es la reinstalación en iOS. Las claves de App Attest sobreviven a las actualizaciones de la app, pero no a la reinstalación, la migración de dispositivo ni la restauración desde copia de seguridad. Hay que repetir el alta en esos casos (V, `developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity.md`).

En la PWA no hay atestación de dispositivo. Ninguna de las APIs de atestación de Android o de Apple es accesible desde el navegador, porque sus páginas describen solicitudes de una app. El plan de declarar `attestation_level` ninguna sigue siendo coherente. MDN confirma el 28-11-2026 que con `extractable` en falso la clave no se puede exportar con `exportKey` ni con `wrapKey` (V). MDN no dice dónde se guarda la clave, así que el aislamiento en hardware sigue sin verificar (NV). La especificación WebAuthn de nivel 3 se leyó ese día (V): define la atestación, pero una passkey sincronizada no demuestra un dispositivo concreto (inferencia, NV).

En la gestión de flota no hay un candidato claro, pero ya hay precios de fuente primaria para varios. Intune tiene precio de lista verificado (V). Hexnode, Jamf, Miradore y Fleet tienen su página oficial de precios leída el 28-11-2026 (V). Entre los abiertos, el servidor de Headwind MDM tiene licencia Apache 2.0 leída (V), y el núcleo de Fleet tiene licencia MIT (V). Su carpeta `ee/` se rige por una licencia de producción que exige suscripción, así que no es código abierto utilizable (V, 28-11-2026). La cobertura de Android e iOS de Fleet no se verificó (NV).

El borrado remoto tiene un límite estructural. En un terminal sin conexión, el servidor puede revocar la clave y bloquear cualquier envío, pero no puede borrar datos locales sin un agente de gestión instalado. El comando `EraseDevice` de Apple existe (V) y Android tiene `wipeData`, con sus banderas leídas el 28-11-2026 (V). Si ambos comandos se ejecutan con el terminal sin conexión sigue sin verificarse (NV). Cumplir el «borrado local inmediato» de CLAUDE.md sección 5 exige MDM o aceptar que el borrado local ocurre cuando el terminal vuelve a conectarse (inferencia, NV).

Decisiones que quedan para el propietario, sin tomarlas aquí: el canal de distribución de la app nativa (Google Play o canal propio), si el parque incluirá terminales sin servicios de Google, si el MDM lo pone el cliente o OpskrOn, y si el borrado sin conexión es requisito o aspiración. Cada una cambia la ficha de atestación y la de kiosco.

Principio aplicado (D-022): el aparato es una modalidad de captura. Cada modalidad declara su nivel de garantía, y el servidor es el que verifica. Ninguna atestación se convierte en requisito del núcleo.

---

## 2. Tabla de candidatos

| Candidato | Plataforma | Qué aporta | Precio o licencia | Veredicto preliminar |
|---|---|---|---|---|
| Android Key Attestation | Android nativo | Cadena que prueba clave en TEE o StrongBox | Sin coste de API leído (NV) | Sí, según el parque. V |
| Play Integrity API | Android nativo | Dispositivo certificado, app de Play, licencia de cuenta | 10 000 solicitudes/día sin vincular. V | Sí si la app va por Play. V |
| Apple App Attest | iOS nativo | Clave en Secure Enclave certificada por Apple | Precio no leído (NV) | Sí para iOS nativo, con reinstalación. V |
| DeviceCheck (dos bits) | iOS nativo | Dos bits por dispositivo y desarrollador | Persistencia no leída (NV) | No prioritario. NV |
| Passkey WebAuthn en PWA | Navegador | Posesión de una credencial | Atestación leída (V). Sincronización R | Solo garantía baja. Sincronización R |
| Clave WebCrypto no exportable | Navegador | Clave que el script no puede exportar | MDN leído el 28-11: no exportable con `exportKey` ni `wrapKey` (V). Almacenamiento NV | Garantía baja y declarada. V para la regla de exportación |
| Device Bound Session Credentials | Chrome, Windows desde Chrome 145 | Clave de dispositivo que liga la sesión | Anuncio leído (V). Otras plataformas NV | Complemento de sesión, no identidad. Ver 3.11 |
| Web NFC | Navegador con contexto seguro | Lectura NDEF desde la PWA | Especificación leída (V). Compatibilidad NV | Ver 3.12 |
| Lock task mode | Android | Kiosco: solo apps en lista blanca | Requiere DPC. V | Sí para terminales gestionados. V |
| Single App Mode | iOS supervisado | Kiosco de una app | Requiere supervisión. R | Sí con MDM. R |
| Microsoft Intune | Multiplataforma | MDM por usuario | USD 8 por usuario/mes (Plan 1, pago anual). V | Evaluar. Precio V, funciones NV |
| Hexnode | Multiplataforma | MDM | 2,20 (Pro), 3,20 (Enterprise) y 4,70 (Ultimate) USD por dispositivo y mes, mínimo 15. V | Evaluar. Borrado sin conexión NV |
| Jamf | Apple, y Android en Jamf for Mobile | MDM | 12,50 USD (Mac) y 5,75 USD (móvil) por dispositivo y mes, anual, mínimo 25. V | Evaluar si la flota tiene Android. Cobertura Android R |
| Miradore | Multiplataforma | MDM | Gratis hasta 50 dispositivos. Premium 3,30 USD mensual o 2,75 anual, por dispositivo y mes. V | Revisar. Región de datos NV |
| Headwind MDM (servidor) | Android, iOS | MDM de código abierto | Apache 2.0. V (licencia). Funciones NV | Estudiar, no incorporar. V |
| Fleet | Multiplataforma, foco en equipos | MDM de código abierto | Núcleo MIT (V). `ee/` exige suscripción para producción (V). Premium 7 USD por host y mes (V) | Solo el núcleo, si se estudia. Cobertura móvil NV |
| Android Management API | Android | API de gestión de Google | Cuotas por extracto de búsqueda (R). Precio NV | No como atajo. R |
| Samsung Knox | Android Samsung | Enrolamiento, gestión, bloqueo, atestación | Suite Enterprise, 1 año: 52,50 USD en la tienda de EE. UU. (V). Por dispositivo y funciones NV | Módulo opcional para flota Samsung. R |
| Zebra StageNow / OEMConfig | Android Zebra | Preparación y configuración de terminales | Precio NV. Versiones mínimas R | Módulo opcional. R |
| Apple ABM/ASM + MDM | iOS, macOS | Inscripción, supervisión, borrado remoto | Condiciones NV | Necesario para kiosco y borrado en iOS. V (existencia), NV (condiciones) |

---

## 3. Fichas por candidato

Cada ficha responde a las cinco preguntas de D-024: qué es, cómo se usa, con qué se combina, para qué sirve, y por qué sí o por qué no.

### 3.1 Android Key Attestation

**Qué es.** Un certificado de cadena que demuestra a un servidor que una clave está en un almacén respaldado por hardware, con nivel `TrustedEnvironment` o `StrongBox`, y describe sus propiedades (V, `developer.android.com/privacy-and-security/security-key-attestation`).

**Cómo se usa.** La app genera la clave en el Keystore y pide la cadena con `getCertificateChain()`. La envía a un servidor propio, que no debe validar en el mismo dispositivo. El servidor verifica las firmas, comprueba que la raíz es la de Google, consulta la lista de revocación en `https://android.googleapis.com/attestation/status` y solo confía en la primera aparición de la extensión de atestación (V, misma página). Google ofrece una biblioteca Kotlin de verificación en `github.com/android/keyattestation` (V).

**Con qué se combina.** Con Remote Key Provisioning, que los dispositivos que salen con Android 16 usan de forma obligatoria y que permite revocar por dispositivo (V). Con la nueva raíz ECDSA, que empezó a firmar cadenas el 1 de febrero de 2026, así que el servidor debe incluirla (V). Con la extensión de estado de arranque y de identificadores: la página de `source.android.com` se leyó el 28-11-2026, pero su extracción no trajo la versión mínima ni el requisito de propietario (NV). El borrador afirmaba que la atestación de identificadores (serie, IMEI) requiere ser propietario del dispositivo, y eso sigue sin verificar (NV).

**Para qué sirve.** Prueba que una clave de la app está en hardware reconocido por Google y que el sistema tenía las propiedades descritas. No prueba quién usa el dispositivo, porque la página no dice nada de la persona (inferencia, NV).

**Por qué sí.** Es la base de garantía más alta en Android nativo que no depende de que la app venga de Play. Es la pieza que hace real el «HMAC ligado a hardware» en el contenedor Android para los niveles Industrial y Crítico.

**Por qué con cautela.** La página es explícita en tres límites. Los dispositivos anteriores a Android 7.0 dan atestación por software con una clave que no es secreta, y no es fiable (V). Un dispositivo que no tiene la raíz de Google no da ninguna afirmación de seguridad por parte de Google (V). Hasta ahora Google afirma que no conoce ningún fabricante que haya hecho raíces propias (V). Un parque con terminales de ROM propia sin certificación de Google queda sin garantía de hardware para esos equipos.

### 3.2 Play Integrity API

**Qué es.** Un token que la app pide a Google Play. El servidor de la app lo descifra y recibe un veredicto sobre dispositivo, app, cuenta y entorno (V, `developer.android.com/google/play/integrity/verdicts`).

**Cómo se usa.** La solicitud estándar lleva un `requestHash` que liga el token a la petición. El servidor comprueba `requestPackageName`, `requestHash` y la frescura de `timestampMillis` antes de mirar los veredictos (V, misma página). El descifrado mediante la API de servidor con cuenta de servicio viene del borrador y no se releyó (NV).

**Veredictos del dispositivo (V, misma página).**
- `MEETS_DEVICE_INTEGRITY`: dispositivo genuino y certificado. En Android 13 o posterior, prueba en hardware de que el cargador de arranque está bloqueado y el sistema es una imagen certificada.
- `MEETS_BASIC_INTEGRITY` (opcional): pasa los controles básicos. En Android 13 o posterior solo exige que la raíz de atestación sea de Google. El dispositivo puede no estar certificado.
- `MEETS_STRONG_INTEGRITY` (opcional): dispositivo certificado con parche de seguridad reciente. En Android 13 o posterior exige `MEETS_DEVICE_INTEGRITY` y actualizaciones de seguridad de todas las particiones en el último año. En Android 12 o anterior solo exige prueba de arranque por hardware, sin exigir parche. Por eso conviene comprobar también `sdkVersion`.
- `MEETS_VIRTUAL_INTEGRITY`: solo para Google Play Games para PC.

**Otros veredictos (V, misma página).** `appLicensingVerdict` (LICENSED, UNLICENSED, UNEVALUATED), que indica si la cuenta tiene la app desde Play. `appRecognitionVerdict` (PLAY_RECOGNIZED o UNRECOGNIZED_VERSION). `appAccessRiskVerdict`, que detecta apps que pueden capturar pantalla, controlar el dispositivo o dibujar superposiciones, con la biblioteca 1.4.0 o posterior para solicitudes estándar. `playProtectVerdict`. `recentDeviceActivity`, por niveles de solicitudes por hora. `deviceRecall`, en beta.

**Cuota (V, `developer.android.com/google/play/integrity/quota-limits`).** Cada proyecto de Google Cloud tiene 10 000 solicitudes diarias por defecto. Los proyectos no vinculados se limitan a ese tope aunque tengan una cuota superior configurada. Se puede vincular hasta cinco proyectos a una app en Play Console, o a un SDK en Play SDK Console. Una app distribuida solo fuera de Play no puede vincular proyecto y queda en 10 000 diarias. Las solicitudes por encima del tope fallan con `TOO_MANY_REQUESTS`, código -8. El límite ya está activo en la mayoría de proyectos y se aplica el 19 de abril de 2027 a los que recibieron aviso.

**Con qué se combina.** Con Key Attestation, que confirma la clave del dispositivo, mientras Play Integrity confirma el entorno. Con Lock task mode y con un MDM, que dan el kiosco. No con App Attest, que es de iOS.

**Para qué sirve.** Dice al servidor si la app es la de Play, si el dispositivo está certificado, si la cuenta tiene licencia y si hay riesgo en el entorno. No prueba que la clave del dispositivo sea única ni estable (coherente con el borrador, NV).

**Por qué sí.** Para una app nativa Android distribuida por Play, es la verificación más madura y barata de la plataforma.

**Por qué no como única defensa.** El borrador citaba que la documentación pide no usarla como único mecanismo. No se releyó esa frase (NV). La dependencia de Google Play Services para dar veredictos en terminales sin servicios de Google es inferencia (NV).

**Por qué no para una app fuera de Play.** El tope de 10 000 diarias afecta a todo el parque y no puede levantarse sin vincular un proyecto de Play Console. Además, en Android 13 o posterior, las etiquetas `MEETS_BASIC` y `MEETS_STRONG` no se devuelven a una app sin licencia de Play (V). Si la distribución de la app fuera de Play es una decisión del propietario, esta ficha deja de servir para los niveles altos.

### 3.3 Apple App Attest (DCAppAttestService)

**Qué es.** Un servicio de la app que crea una clave en la Secure Enclave y pide a Apple que certifique que la clave pertenece a una instancia válida de la app en hardware Apple (V, `developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity.md`).

**Cómo se usa.** La app comprueba `isSupported`. Genera una clave por usuario y dispositivo con `generateKey`, y guarda el `keyId` en almacenamiento persistente. Pide la certificación con `attestKey` y un hash de un reto de al menos 16 bytes. El servidor verifica el objeto de atestación y guarda el `keyId`, no el objeto. Para cada petición sensible, la app pide un reto y firma con `generateAssertion` (V, misma página). Si Apple responde `serverUnavailable`, se reintenta con la misma clave. Con cualquier otro error, se descarta el `keyId` y se crea una clave nueva (V).

**Con qué se combina.** Con un App ID registrado (V). Con el servidor, que es quien valida, porque la lógica de la app no puede comprobarse a sí misma (V). Con MDM, que no es necesario para App Attest, aunque sí para el kiosco. Con la extensión de Key Attestation en el lado Android, que tiene la misma estructura.

**Para qué sirve.** Prueba que una petición viene de una instancia válida de la app en un dispositivo Apple. No identifica a la persona.

**Por qué sí.** Es la verificación de integridad de la app nativa en iOS. Las firmas de aserción se generan con la clave de la Secure Enclave, así que el servicio es local una vez certificada la clave (V).

**Por qué con límites.** Las claves no sobreviven a la reinstalación, a la migración ni a la restauración (V). Eso obliga a repetir el alta y a diseñar la cadena de auditoría para que no se rompa en esos casos. Las extensiones admitidas son solo Action, extensible SSO y watchOS, así que una extensión de Safari o de otro tipo no sirve (V). La versión mínima de iOS para App Attest venía en el borrador (iOS 14 o posterior) y no se releyó (NV). Que `attestKey` necesita conexión con Apple es V, y que las aserciones se verifican offline en el servidor es inferencia (NV).

### 3.4 DeviceCheck (dos bits)

**Qué es.** Dos bits por dispositivo y desarrollador que el servidor puede leer y escribir con un token efímero firmado (V, mecanismo, según el borrador; no releído hoy).

**Por qué no es prioritario.** Su persistencia ante reinstalación no se leyó (NV). Sirve para marcar dispositivos con una señal binaria. App Attest da más información y ya cubre el caso iOS nativo. No se investigó más.

### 3.5 Passkeys WebAuthn y atestación en la PWA

**Qué es.** Credenciales del navegador que siguen WebAuthn. La especificación de nivel 3 se leyó el 28-11-2026 en `www.w3.org/TR/webauthn-3/` (V para los puntos de atestación citados abajo). Los detalles del registro y del proveedor de credenciales no se revisaron (NV).

**Cómo se usa.** Un proveedor de credenciales (Android Credential Manager, desde Android 9, según el borrador, no releído) crea la credencial. La página de Android para passkeys indica que pueden sincronizarse entre dispositivos (borrador, R).

**Con qué se combina.** Con la clave WebCrypto no exportable de la PWA, que el plan usa como base. Con el servidor, que valida la firma.

**Para qué sirve.** Una passkey sincronizada prueba posesión de una credencial de un proveedor. No prueba un dispositivo concreto (inferencia directa de la fuente del borrador, NV de la lectura).

**Por qué sí para el nivel liviano.** Es coherente con el plan de declarar garantía baja. Es el mecanismo de sesión sin coste de hardware.

**Por qué no como garantía de dispositivo.** La especificación dice que con atestación directa el autenticador entrega su declaración tal como la genera, y que con la empresarial puede incluir datos que lo identifican de forma única (V). La palabra «solo» del borrador no aparece en el texto leído, y la política de cada navegador no se leyó (NV).

### 3.6 Clave WebCrypto no exportable (PWA)

**Qué es.** Una clave ECDSA P-256 generada con `extractable` en falso. MDN confirma el 28-11-2026 que con esa opción no se puede exportar con `exportKey` ni con `wrapKey` (V). MDN no dice dónde ni cómo la guarda el navegador, así que ese punto sigue sin verificar (NV).

**Cómo se usa.** `crypto.subtle.generateKey` con la curva P-256 y `extractable` en falso. El servidor guarda la clave pública y valida las firmas. El plan la declara con `attestation_level` ninguna, como garantía baja y explícita (dato del encargo).

**Para qué sirve.** Prueba que la firma la produjo el navegador que tiene la clave privada. No prueba el hardware con certeza, porque el navegador puede ser un perfil copiado, y el borrado de la clave depende del almacenamiento del navegador (inferencia, NV).

**Por qué sí, con etiqueta.** Es lo único disponible en la PWA sin atestación de hardware. Debe mostrarse como garantía baja y no como «ligado a hardware» sin matiz.

**Por qué no como nivel alto.** Sin atestación de plataforma no hay forma de demostrar el origen de la clave en hardware desde el navegador. Las APIs de atestación de Android y de Apple no son accesibles desde la web, según la descripción de cada una (V, las dos páginas describen solicitudes de una app).

### 3.7 Lock task mode (kiosco Android)

**Qué es.** Un modo en el que el sistema solo ejecuta apps incluidas en una lista blanca que define el DPC. Oculta notificaciones, el botón de inicio y Recientes, y el usuario no puede salir por su cuenta (V, `developer.android.com/work/dpc/dedicated-devices/lock-task-mode`).

**Cómo se usa.** El DPC llama a `setLockTaskPackages()` con las apps permitidas. La app kiosco entra con `startLockTask()` o, desde Android 9, el DPC la lanza con `ActivityOptions.setLockTaskEnabled(true)`. Para salir de forma remota, el DPC quita el paquete de la lista, lo que funciona desde Android 6.0 (V).

**Versiones (V, misma página).** Dispositivo totalmente gestionado desde Android 5.0. Usuario secundario afiliado desde Android 8.0. Usuario secundario desde Android 9.0. Desde Android 9.0 el DPC puede lanzar cualquier app en este modo.

**Control de la interfaz (V).** `setLockTaskFeatures()` permite activar Inicio, Recientes, notificaciones, información del sistema, pantalla de bloqueo y el menú de apagado. Con `DISALLOW_CREATE_WINDOWS` se evitan las superposiciones de otras apps. La página advierte que, sin el menú de apagado, el usuario normalmente no puede apagar el equipo.

**Con qué se combina.** Con un DPC, que puede ser el MDM del cliente o uno propio. Con Android Enterprise en sus modos de administración. La página de dispositivos dedicados, leída el 28-11-2026, nombra el dispositivo dedicado (COSU), el totalmente gestionado y el de propiedad de la empresa, con provisión por código QR y por NFC (V, `developer.android.com/work/dpc/dedicated-devices`). La lista completa de modos sigue sin verificar (NV): la visión general de `developer.android.com/work`, leída ese día con otra pregunta, no la contiene. Con Key Attestation y Play Integrity, para verificar el terminal.

**Para qué sirve.** Convierte un terminal Android en un quiosco de placa o de fichaje, con la app de OpskrOn como única app visible.

**Por qué sí.** Es la vía nativa, documentada y madura para kiosco en Android. Funciona en terminales propios del cliente y en terminales de OpskrOn con un DPC.

**Por qué con condiciones.** Requiere que un DPC administre el dispositivo o el usuario, lo que la tabla de la página limita a dispositivos totalmente gestionados, usuarios afiliados o secundarios (V). Un móvil personal con perfil de trabajo no entra en esa tabla (inferencia, NV). Por eso el kiosco no aplica al BYOD del Nivel 1.

### 3.8 Single App Mode (kiosco iOS)

**Qué es.** Un modo de un iPhone o iPad supervisado que deja abierta una sola app. Según las guías de los proveedores de MDM, se activa por MDM y el dispositivo vuelve a esa app tras reiniciar (R, páginas de ManageEngine y Kaspersky). El 28-11-2026 la búsqueda devolvió un extracto de Apple sobre los ajustes de App Lock para iPhone y iPad inscritos en un servicio de gestión, y una nota de que algunas restricciones solo existen en dispositivos supervisados (R). La página completa no se pudo leer, porque los créditos se agotaron.

**Cómo se usa.** El MDM envía la restricción del kiosco con el identificador de la app. Para apps que gestionan su propia entrada y salida, Apple documenta un modo autónomo (R, sin lectura directa del texto de Apple).

**Requisitos.** Supervisión del dispositivo, por Apple Business Manager, Apple School Manager o Apple Configurator (R). Las versiones mínimas que dan las guías son contradictorias: iOS 6 para el modo simple y iOS 7 para el autónomo (R). No se resolvió.

**Con qué se combina.** Con MDM, que es imprescindible en la práctica. Con App Attest, para la app kiosco nativa. Con el borrado remoto de `EraseDevice`, que existe en iOS (V, ver 3.10).

**Para qué sirve.** Kiosco de placa o de quiosco de visitas en iPhone o iPad propios del cliente.

**Por qué sí, con MDM.** Es la única vía de kiosco en iOS que aparece en las fuentes leídas.

**Por qué no sin MDM.** Sin supervisión y sin MDM, el modo no se activa (R). Una PWA instalada no puede hacerlo (inferencia, NV).

### 3.9 MDM comerciales y abiertos

Esta ficha agrupa los candidatos a gestionar la flota. Ninguno está elegido. La función de OpskrOn es el canal de la modalidad, no el MDM, y el MDM sería una dependencia del cliente o un servicio tercero.

**Microsoft Intune (V para el precio).** La página de Microsoft lista Plan 1 en 8 USD por usuario y mes, Plan 2 en 4 USD por usuario y mes como complemento, y la Suite en 10 USD por usuario y mes, todos con pago anual (V, `microsoft.com/en-us/security/business/microsoft-Intune-pricing`, leída el 27-11-2026, sin fecha de actualización visible). El precio es por usuario, no por dispositivo. Un terminal compartido por turnos tiene que modelarse con el usuario asignado, y eso cambia la cuenta (inferencia, NV). Las funciones de kiosco, Android Enterprise, atestación y borrado en Intune no se leyeron (NV).

**Hexnode (V para el precio).** La página oficial, `hexnode.com/pricing/`, que redirige a `/pricing/uem/`, leída el 28-11-2026, da Pro en 2,20 USD, Enterprise en 3,20 y Ultimate en 4,70, por dispositivo y mes, con facturación mensual o anual y un mínimo de 15 dispositivos. El plan Ultra tiene precio bajo pedido. Kiosco y Android Enterprise figuran desde Pro. La tabla no muestra el borrado remoto (NV). La cifra de 1,98 USD de las comparativas no aparece en la página oficial, y el dominio `www.hexnode.com`, que el borrador daba como bloqueado, resuelve hoy. La región de Frankfurt no se releyó (NV).

**Jamf (V para el precio).** La página oficial, `jamf.com/pricing/`, leída en la caché de Firecrawl del 27-11 y consultada el 28-11-2026, da Jamf for Mac en 12,50 USD por dispositivo y mes, Jamf for Mobile en 5,75 USD y Jamf Now desde 4 USD, con facturación anual y mínimo de 25 dispositivos en los dos primeros. La extracción asocia Jamf for Mobile con Android, pero sin cita textual, así que ese punto queda en R. Por tanto, la idea de que Jamf se orienta solo a Apple no se sostiene para Jamf for Mobile. El precio de Jamf Pro no aparece en la página (NV).

**Miradore (V para el precio).** La página de planes, `miradore.com/plans-pricing/` (caché de Firecrawl del 27-11), da el plan gratuito hasta 50 dispositivos tras una prueba de 14 días, Premium en 3,30 USD mensual o 2,75 anual, y Premium+ en 4,75 o 3,95, por dispositivo y mes. La cifra de 4 USD del borrador no aparece, y la URL `/pricing/` devuelve 404. La región donde se alojan los datos no aparece en la página (NV).

**baramundi, Cortado, Appaloosa, Ivanti, SOTI (R o sin dato).** El borrador recogía cifras de baramundi (4 a 8 EUR por dispositivo y mes) y las regiones de algunos proveedores (R, no releídas). SOTI y Miradore no tienen dato de jurisdicción en el borrador.

**Headwind MDM (V para la licencia).** El repositorio del servidor, `github.com/h-mdm/hmdm-server`, tiene licencia Apache 2.0 según su archivo LICENSE leído hoy (V). El agente de Android es otro repositorio cuya licencia no se leyó (NV). Sus funciones de kiosco y borrado no se verificaron (NV).

**Fleet (V para la licencia y el precio).** El núcleo, `github.com/fleetdm/fleet`, tiene licencia MIT según su archivo LICENSE leído el 27-11-2026 (V). La carpeta `ee/` se rige por la Fleet Enterprise Edition License, leída el 28-11-2026: el software solo puede usarse en producción con una suscripción EE vigente, así que no es código abierto utilizable (V). La carpeta `docs/` es CC BY-SA 4.0 (V). La página de precios da el plan Free a 0 USD y Premium a 7 USD por host y mes (V). El plan gratuito menciona «multi-platform MDM support» sin nombrar sistemas operativos, así que la cobertura de Android e iOS no se verificó (NV).

**Lo que la política de OpskrOn exige con los abiertos.** Según el CLAUDE.md, no se incorpora código AGPL, GPL ni BSL: se estudia y se reimplementa. Headwind y Fleet núcleo, con licencias permisivas leídas, serían candidatos a estudiar, pero antes hay que leer las licencias de cada repositorio que se use, incluido el agente móvil. La carpeta `ee/` de Fleet queda fuera por su licencia de producción con suscripción.

### 3.10 Borrado remoto y kill switch

**Qué es.** La capacidad de borrar un terminal o sus datos locales de forma remota. El CLAUDE.md la pide como «borrado local inmediato» (sección 5).

**Cómo se usa, por plataforma.**
- Apple: el comando `EraseDeviceCommand` existe y se entrega por MDM. Su disponibilidad es iOS 4.0 o posterior, iPadOS 4.0, macOS 10.7, tvOS 10.2, visionOS 1.1 y watchOS 10 (V, `developer.apple.com/documentation/devicemanagement/erasedevicecommand`, leída el 28-11-2026). La página no lista los campos del comando, así que las opciones (conservar el plan de datos, mantener la proximidad, PIN, reintegrar al servicio) siguen sin verificar (NV). El modo perdido, `EnableLostModeCommand`, existe desde iOS 9.3 y muestra un mensaje y un número en la pantalla de bloqueo (V). Su exigencia de supervisión y sus parámetros no aparecen en la página leída (NV).
- Android: `DevicePolicyManager.wipeData(int)` con las banderas `WIPE_EXTERNAL_STORAGE` (desde el API 9), `WIPE_RESET_PROTECTION_DATA` (desde el API 22) y `WIPE_EUICC` (desde el API 28), leídas el 28-11-2026 (V, `developer.android.com/reference/android/app/admin/DevicePolicyManager`). La misma referencia atribuye `WIPE_EUICC` a `wipeDevice(int)`, lo que es una incoherencia de la documentación. Si el borrado es inmediato y si exige conexión no aparece en la página (NV).
- Sin MDM: el servidor puede revocar la clave del dispositivo y rechazar sus envíos, y la app borra sus datos al siguiente contacto con el servidor (inferencia, NV).

**Con qué se combina.** Con MDM, que es la única vía de borrado local en un terminal sin conexión (inferencia, NV). Con revocación en el servidor, que sí depende de OpskrOn (inferencia, NV).

**Para qué sirve.** Cumplir el kill switch de CLAUDE.md sección 5 en terminales gestionados. Sin MDM, la revocación protege los envíos futuros, pero no garantiza que los datos locales desaparezcan.

**Por qué sí, con MDM.** Es la única forma de un borrado local garantizado en terminales gestionados.

**Por qué no es un requisito que se pueda prometer sin MDM.** Un terminal sin conexión y sin agente sigue teniendo sus datos locales. Esto debe decirse al cliente antes de vender la garantía.

### 3.11 Device Bound Session Credentials (Chrome)

**Qué es.** Un mecanismo de Chrome que liga la sesión de un sitio a una clave criptográfica del dispositivo. El navegador genera el par de claves en el inicio de sesión y guarda la privada en hardware seguro, como un TPM, cuando existe. Las cookies de sesión son de vida corta y, al caducar, Chrome demuestra que posee la clave antes de renovarlas (R, extracto de búsqueda del 28-11-2026 de `developer.chrome.com/docs/web-platform/device-bound-session-credentials`).

**Plataforma.** El anuncio oficial, leído el 28-11-2026, dice que DBSC está disponible en Chrome 145 para Windows (V, `developer.chrome.com/blog/dbsc-windows-announcement`). La guía para desarrolladores no nombra plataformas en la extracción (V, lectura del 28-11-2026), así que macOS, Android e iOS quedan sin verificar (NV).

**Cómo se usa.** El sitio añade el registro de la sesión en el inicio de sesión y un endpoint de renovación que Chrome llama cuando caduca la cookie corta (R, extracto de la guía). Si el dispositivo no tiene almacenamiento seguro de claves, DBSC vuelve al comportamiento normal sin romper el inicio de sesión (R, extracto).

**Con qué se combina.** Con cualquier sesión web que OpskrOn use desde Chrome en Windows. No comparte la clave de la PWA, que es una clave WebCrypto distinta con otra garantía (inferencia, NV).

**Para qué sirve.** Dificulta que una cookie robada se use desde otro equipo. No identifica a la persona ni demuestra el modelo del dispositivo (inferencia, NV).

**Por qué no como base.** Hoy solo hay anuncio para Chrome en Windows. Safari en iPhone y Chrome en Android no tienen cobertura verificada, y el terminal de iPhone del propietario queda sin verificar en este mecanismo. Puede servir como capa extra en el escritorio de oficina, con garantía baja, y no sustituye a la atestación de la app nativa (inferencia, NV).

### 3.12 Web NFC (lectura desde la PWA)

**Qué es.** Una API del navegador para leer y escribir mensajes NDEF en etiquetas NFC. La especificación leída es un borrador de Community Group, no una Recomendación del W3C, y así se trata aquí (V, `w3c-cg.github.io/web-nfc/`, a la que redirige `w3c.github.io/web-nfc/`, leída el 28-11-2026).

**Requisitos leídos.** Solo los contextos seguros pueden acceder al contenido NFC (V). El escaneo se activa desde una interacción del usuario y se pausa cuando la página pierde el foco o la pantalla se apaga (V). Los pasos del algoritmo de `scan()` y `write()` no exigen gesto de usuario (V).

**Compatibilidad.** La página de MDN leída el 28-11-2026 no trajo tabla de compatibilidad, así que el soporte por navegador y plataforma sigue sin verificar (NV). Sin esa tabla no se puede decir qué aparatos de OpskrOn pueden leer desde la PWA.

**Por qué importa.** Si el terminal no tiene Web NFC, leer placas exigirá aplicación nativa, y eso cambia el horizonte H1 de `VISION_HARDWARE.md` (inferencia, NV).

---

## 4. Correcciones al borrador

1. Play Integrity: el tope de 10 000 diarias aplica a proyectos no vinculados, y una app fuera de Play no puede vincularse (V). El borrador lo daba como cuota ampliable sin esa condición.
2. `MEETS_STRONG_INTEGRITY`: el requisito de actualizaciones de seguridad del último año solo aplica desde Android 13 (V). El borrador no lo precisaba.
3. Etiquetas opcionales de Play Integrity en Android 13 o posterior: solo para apps con licencia de Play (V). Dato nuevo.
4. App Attest: confirmado que las claves no sobreviven a reinstalación, migración ni restauración (V).
5. Key Attestation: confirmado el calendario de la nueva raíz ECDSA (1 de febrero de 2026) y la obligatoriedad de RKP en dispositivos que salen con Android 16 (V).
6. Managed Device Attestation: el borrador lo daba por no leído tras un 404. Hoy aparece en la sección de gestión de identidad de la documentación de Device Management (V, `developer.apple.com/documentation/devicemanagement.md`). Sus condiciones siguen sin leer (NV).
7. Fecha de reposición de Firecrawl: el borrador decía el 27-11 a las 06:44 UTC. El error de hoy indica el 28-11 a las 06:44 UTC.
8. Hexnode: el precio Pro es 2,20 USD por dispositivo y mes según la página oficial (V, 28-11). La cifra de 1,98 USD del borrador no aparece en esa página.
9. Miradore: el precio de pago de Premium es 3,30 USD mensual o 2,75 anual (V, copia del 27-11). La cifra de 4 USD del borrador no es la vigente, y la URL `/pricing/` devuelve 404.
10. Jamf: el borrador decía que Jamf se orienta solo a Apple. La página publica un precio para Jamf for Mobile, que la extracción asocia con Android sin cita, así que ese punto queda en R.
11. Fleet: la carpeta `ee/` tiene una licencia de producción que exige suscripción (V, 28-11). No es una licencia propia de uso libre.
12. Passkeys: la tabla de candidatos marcaba la sincronización como V y el cuerpo la marcaba como R. Queda como R, porque ninguna fuente leída la confirma.
13. Samsung Knox: la URL `samsungknox.com/en/knox-suite` del borrador devuelve 404. El precio de la tienda de EE. UU. es 52,50 USD por licencia de un año (V), pero no sabemos si se cobra por dispositivo.
14. Dominios: `developer.mozilla.org`, `www.w3.org`, `w3c.github.io`, `developers.google.com`, `www.samsung.com`, `www.hexnode.com`, `www.jamf.com` y `support.apple.com` resolvieron en la verificación del 28-11. El borrador los daba como bloqueados.

---

## 5. Lo que sigue sin verificar

- Los campos del comando `EraseDevice` y si se ejecuta con el terminal sin conexión (NV). Las versiones mínimas ya son V.
- Política de atestación de cada navegador y si acepta la preferencia `enterprise` (NV). Los formatos y preferencias de la especificación se leyeron el 28-11-2026 (V).
- Clave WebCrypto no exportable: compatibilidad de `generateKey` con P-256 por navegador, y dónde guarda la clave el navegador (NV). La regla de exportación sí se leyó (V).
- Persistencia de DeviceCheck ante reinstalación (NV).
- Campo de estado de arranque y atestación de identificadores en Key Attestation: la página se leyó, pero no trae la versión mínima ni el requisito de propietario (NV).
- Lista completa de modos de administración de Android Enterprise: perfil de trabajo, cuenta gestionada y provisión por cero toques (NV). Dispositivo dedicado, totalmente gestionado y de propiedad de la empresa, con QR y NFC, sí se leyeron (V).
- Versiones mínimas de Android para `ID_TYPE_*` (NV).
- Condiciones de supervisión de Apple, de Apple Business Manager y el modo autónomo de Single App Mode (NV). El extracto de Apple sobre App Lock quedó sin leer por falta de créditos (R).
- Precio y uso permitido de Android Management API (R). El dominio resuelve hoy, pero la página de uso permitido no se pudo leer.
- Precio de Knox Suite Essentials y de los planes Knox por dispositivo (R o NV), y de Zebra y baramundi (R o NV). Hexnode, Jamf, Miradore, Fleet y Knox Suite Enterprise tienen fuente primaria (V).
- Funciones de kiosco, atestación y borrado de Intune, Jamf y Miradore (NV). En Hexnode, kiosco y Android Enterprise figuran en la tabla de planes (V), y el borrado remoto no (NV).
- Licencia del agente Android de Headwind (NV). La carpeta `ee/` de Fleet ya se leyó (V).
- Borrado sin conexión en Hexnode, Jamf, Miradore y Fleet, y si los comandos MDM de Apple se encolan cuando el terminal está apagado o fuera de cobertura (NV). No se pudo leer por falta de créditos.
- Cobertura de Android e iOS de Fleet (NV).
- Soberanía de datos de los MDM europeos y de los servicios de Apple y Google (R, del borrador, sin contrato leído, NV para el análisis RGPD).
- Atestación en terminales sin Google Play Services, y si Play Integrity funciona en ellos (NV).
- Comportamiento offline de App Attest, de la verificación de aserciones y de Play Integrity (NV, inferencia).
- Cobertura de Device Bound Session Credentials fuera de Windows, y sus requisitos de hardware (NV). Otros mecanismos de vinculación de sesión no se investigaron.

## 6. Lo que no pude comprobar

Firecrawl no tenía créditos el 27-11-2026. El 28-11-2026 sí los tuvo: se leyeron 23 páginas y se hicieron 6 búsquedas. Después se agotaron, y las 7 llamadas restantes fueron rechazadas sin ejecutarse. Los dominios que el 27-11 no resolvieron ahora sí resuelven, con estas excepciones: `samsungknox.com/en/knox-suite` y `miradore.com/pricing/` devuelven 404, y `docs.samsungknox.com` no trae los planes en la extracción. Las cifras que vienen solo de un extracto de búsqueda siguen marcadas R.

La página de `EraseDeviceCommand` sí se leyó el 28-11-2026, pero no lista los campos del comando, y hay que leerla en un navegador o con Firecrawl. El aviso del servicio indica que la cuota diaria se repone el 29-11-2026 a las 06:44 UTC. Quedan pendientes siete lecturas: la supervisión del modo perdido y de App Lock en Apple, el borrado sin conexión de Hexnode, Jamf, Miradore y Fleet, si los comandos MDM de Apple se encolan, la licencia del agente de Headwind y la página de uso permitido de Android Management API.

## Verificado el 28-11-2026

Lecturas hechas con Firecrawl. «Caché» indica que el servicio devolvió una copia guardada con esa fecha, y «en vivo» que la copia era de ese mismo día. Las marcas de la tabla son las que aplican a cada dato.

| Fuente (URL) | Copia | Resultado | Marca |
|---|---|---|---|
| MDN, `SubtleCrypto.generateKey` (`developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey`) | caché 27-11 | `extractable` decide si la clave se exporta con `exportKey` o `wrapKey` | V |
| W3C, WebAuthn nivel 3 (`www.w3.org/TR/webauthn-3/`) | caché 27-11 | Valores none, indirect, direct y enterprise; enterprise puede incluir datos que identifican al autenticador | V |
| W3C CG, Web NFC (`w3c.github.io/web-nfc/`, redirige a `w3c-cg.github.io`) | en vivo | Contexto seguro; escaneo activado por interacción; pausa sin foco | V |
| MDN, Web NFC API (`developer.mozilla.org/en-US/docs/Web/API/Web_NFC_API`) | caché 27-11 | Sin tabla de compatibilidad ni requisito de gesto | NV |
| Apple, `EraseDeviceCommand` | en vivo | iOS 4.0, iPadOS 4.0, macOS 10.7, tvOS 10.2, visionOS 1.1 y watchOS 10; sin campos | V (versiones), NV (campos) |
| Apple, `EnableLostModeCommand` | en vivo | iOS 9.3 o posterior; mensaje y número en la pantalla de bloqueo | V (versión y función), NV (supervisión) |
| Android, `DevicePolicyManager` (referencia) | caché 28-11 | Banderas de `wipeData` con nivel de API; `WIPE_EUICC` atribuido a `wipeDevice(int)` | V |
| Android, Key and ID attestation (`source.android.com/docs/security/features/keystore/attestation`) | caché 27-11 | Sin versión mínima ni requisito de propietario | NV |
| Android, dispositivos dedicados (`developer.android.com/work/dpc/dedicated-devices`) | caché 27-11 | COSU, totalmente gestionado, propiedad de la empresa; provisión QR y NFC | V |
| Android, visión general (`developer.android.com/work`) | en vivo | No contiene la lista de modos | V (solo la ausencia) |
| Hexnode, precios (`hexnode.com/pricing/`, redirige a `/pricing/uem/`) | en vivo | Pro 2,20; Enterprise 3,20; Ultimate 4,70; Ultra a consultar; mínimo 15; USD | V |
| Jamf, precios (`jamf.com/pricing/`) | caché 27-11 | Jamf for Mac 12,50; Jamf for Mobile 5,75; Jamf Now desde 4; mínimo 25 | V (precio), R (Android) |
| Miradore, planes (`miradore.com/plans-pricing/`) | caché 27-11 | Gratis hasta 50 tras 14 días; Premium 3,30 o 2,75 anual; Premium+ 4,75 o 3,95 | V |
| Miradore, `miradore.com/pricing/` | caché 26-11 | 404 | Sin dato |
| Fleet, precios (`fleetdm.com/pricing`) | caché 27-11 | Free 0; Premium 7 por host y mes; el plan gratuito no nombra sistemas | V (precio), NV (cobertura) |
| Fleet, licencia EE (`github.com/fleetdm/fleet/blob/main/ee/LICENSE`) | en vivo | Producción solo con suscripción EE | V |
| Samsung, `samsungknox.com/en/knox-suite` | en vivo | 404 | Sin dato |
| Samsung, tienda de EE. UU., Knox Suite Enterprise 1 año (`samsung.com/us/business/software/knox/`) | en vivo | 52,50 USD por licencia de un año; funciones no visibles | V (precio), NV (funciones y alcance por dispositivo) |
| Samsung, `docs.samsungknox.com` licencias (dos lecturas) | caché 26-11 y en vivo | No trae planes ni tipos de licencia en la extracción | NV |
| Chrome, anuncio de DBSC (`developer.chrome.com/blog/dbsc-windows-announcement`) | en vivo | Chrome 145 en Windows | V |
| Chrome, guía de DBSC (`developer.chrome.com/docs/web-platform/device-bound-session-credentials`) | caché 27-11 | No nombra plataformas en la extracción | NV |
| Búsquedas: Knox Essentials, Knox Platform for Enterprise, App Lock, Android Management API, pasos de DBSC, modos de Android | extractos | Precios de Knox Essentials (30 USD por año) y de Knox Platform for Enterprise gratis desde el 1 de julio de 2021; cuotas de la API de Android Management | R |
