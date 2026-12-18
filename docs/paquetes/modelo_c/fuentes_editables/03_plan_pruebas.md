# Plan de pruebas del modelo C de OpskrOn

**Móvil del trabajador, placa NFC NTAG 424 DNA con SDM, firma de dispositivo, libro de eventos encadenado con SHA-256 y cola offline cifrada**

Versión 0.5, borrador del 24 de noviembre de 2026 (2026-11-24). Autor: ingeniería de pruebas (QA y seguridad). Estado: propuesta pendiente de aprobación. Nada de lo que aquí se prueba está implementado todavía, de modo que los resultados esperados describen el diseño de `docs/MODELO_REPORTE_ACCESO_SEGURO.md` (secciones 2.7, 4, 5, 6 y 7) y las reglas de `CLAUDE.md`, no un comportamiento observado.

Impresión: A4 vertical para las secciones 0 a 11, 13 y 14. A4 horizontal para las hojas de resultados de la sección 12. Correspondencia con el encargo: pedido (1) = sección 1, (2) = 3, (3) = 4, (4) = 5, (5) = 6, (6) = 7, (7) = 8, (8) = 9, (9) = 10, (10) = 11, (11) = 12, (12) = 13.

---

## 0. Cómo leer este plan

### 0.1 Etiquetas de confianza

* **[V]** verificado en una fuente citada de la sección 14.
* **[R]** fuente secundaria (foro oficial de NXP con respuesta de personal de NXP, espejo de la hoja técnica, resumen de búsqueda). Debe contrastarse con el documento primario antes de usarse como criterio de aceptación.
* **[NV]** propuesta o dato sin verificar. Los umbrales de aceptación llevan siempre [NV].

### 0.2 Estado de la verificación de las fuentes

Los documentos primarios de NXP se leyeron completos el 21-11-2026 (F1, F6, F8, F15 y F16 de la sección 14). El archivo `docs/descubrimiento/FUENTES_NXP.md` recoge de cada uno la URL de nxp.com, el título, la revisión, el número de páginas y la huella SHA-256. Los PDF no se incluyen en el repositorio.

* Los datos de la hoja técnica y de las notas de aplicación llevan [V] solo cuando la reverificación de 53 afirmaciones los confirma, con documento y página de NXP. Los números de página son los del PDF.
* Los datos de Web NFC marcados [V] proceden de la lectura completa de la guía de Chrome (21-11-2026) o, cuando se indica "extracto", de resultados de búsqueda de MDN y caniuse que no se leyeron completos.
* Siguen sin verificar: la especificación del W3C, el estado actual de Samsung Internet, la compatibilidad de cada lector USB con las secuencias de autenticación, el comportamiento de Chrome ante una lectura rechazada por contador agotado, el número de incrementos del contador por toque con cada móvil y si esos incrementos consumen ciclos de escritura.

### 0.2 bis Registro de cambios

* **Versión 0.5 (2026-11-24).** Se aplican dos correcciones del estudio del panorama competitivo. La variante antimanipulación deja de darse por inexistente en el mercado: Identiv lista inlays NTAG 424 DNA TT y Tageos sellos antimanipulación, ambos **[R]**, y falta pedir presupuesto (limitaciones y C-B-17). La afirmación de que Web NFC solo funciona en Chrome para Android baja a **[R]** en el resto del paquete hasta releer MDN y caniuse. Las marcas de esta sección 2.2, que proceden de la guía de Chrome leída completa, no cambian.
* **Versión 0.4 (2026-11-21).** Se aplican las correcciones de la reverificación del chip contra NXP. Los datos de la sección 2.1 pasan a [V] con página. Cambian C-B-01 a C-B-10, C-B-12, C-B-15 a C-B-17, C-S-03 a C-S-05, C-S-10 y C-A-09. La regla 3 de la sección 5.1 se redacta como excepción deliberada al mínimo de NXP, con sus controles compensatorios, y queda como decisión abierta para el propietario. CA-14 se reconcilia con la guía de instalación. La hoja del bloque U incluye la tabla de tareas C-U-01 a C-U-08. Los identificadores de las hojas ya no se parten.
* **Versión 0.3 (2026-11-21).** Lectura completa de `https://developer.chrome.com/docs/capabilities/nfc` (Chrome 89, alcance NDEF sin ISO-DEP, HTTPS, gesto del usuario, pantalla encendida, `makeReadOnly()` en Chrome 100). Pasan a [V] la versión mínima 89, el requisito de primer plano y la limitación NDEF. Se ajustan C-F-10 y la matriz de la sección 7.
* **Sin resolver desde la versión 0.3.** La especificación del W3C (`https://w3c.github.io/web-nfc/` redirige a otro dominio) y Samsung Internet (C-D-08), que se decide con un móvil real. Las decisiones C-O-15 y C-O-19 siguen abiertas (sección 5.1).

### 0.3 Convenciones

* Identificador: `C-<bloque>-<número>`. Bloques: B banco, F funcional, O offline y sincronización, S seguridad y ataques, D dispositivos, A ambiental e instalación, U usabilidad y accesibilidad, R rendimiento. Requisitos `RQ-nn`, amenazas `AM-nn`, criterios de aceptación `CA-nn`.
* Columna **HW**: el símbolo ● indica que la prueba exige hardware real (etiquetas, lector USB, móviles físicos). Las pruebas sin ese símbolo pueden empezar con simuladores o con el servidor solo.
* Niveles de detección en la sección 5: **Detecta** (el servidor rechaza o el verificador revela la alteración), **Marca a revisión** (se acepta o se retiene el evento con confianza rebajada y entra en la cola humana) y **No detecta** (el sistema no distingue el ataque de un fichaje legítimo).
* Prioridad: P1 bloquea el piloto, P2 debe resolverse antes de ampliar, P3 mejora.

---

## 1. Alcance y entornos

### 1.1 Dentro del alcance

El flujo completo del modelo C: lectura de la placa con Web NFC en una PWA, mensaje SDM con UID, contador y MAC, firma del dispositivo, validación y encadenado en el servidor, emparejamiento entrada y salida, alertas, cola offline, modelo de tiempo, Kill Switch, aislamiento por tenant, alta masiva y sustitución de etiquetas, instalación física y compatibilidad de móviles Android.

### 1.2 Fuera del alcance, con motivo

* Elección de marcas, modelos de lector o de etiqueta: la investigan otros agentes. El plan habla de clases (lector USB compatible con ISO/IEC 14443 tipo A y APDU, móvil de gama baja, etc.).
* Aplicación nativa o contenedor: la decisión PWA pura frente a contenedor sigue abierta (`CLAUDE.md`, sección 12). Las pruebas de root, emulador y atestación se limitan a confirmar que la PWA no los detecta (C-S-26).
* Biometría, QR rotativo, ancla local, corroboración externa y sello RFC 3161: otros niveles de garantía. Se menciona el sello solo donde cambia el nivel de detección (C-S-19).
* Validez legal del registro de jornada: este plan no certifica cumplimiento. Cualquier prueba con trabajadores reales requiere revisión jurídica previa (sección 9.4).

### 1.3 Entornos

| Entorno | Descripción | Uso |
|---|---|---|
| **E0 Banco** | PC con lector USB, etiquetas de repuesto y sacrificables, hojas de claves de prueba. Sin red de producción. | Bloque B, parte de A, vectores criptográficos |
| **E1 Laboratorio** | Proyecto Supabase de staging, PWA de pre-producción, flota de móviles físicos, dos tenants de prueba (T1 y T2), reloj de referencia. | Bloques F, O, D, R y parte de S |
| **ES Seguridad aislada** | Copia de staging donde el equipo puede deshabilitar el trigger o usar un rol privilegiado para simular a un administrador malicioso. Nunca producción. | C-S-18 a C-S-21 |
| **E2 Piloto** | Uno a tres centros reales, trabajadores reales, tenant de piloto. | Bloques A, U y verificación final de F, O y R |

Datos de prueba: dos tenants (T1, T2), cuatro roles por tenant (Operario, Supervisor, Dispatcher, Admin del Tenant) más un SuperAdmin de plataforma, tres centros por tenant y un mínimo de dos placas por centro (entrada y salida) más una de zona. Todos los trabajadores de E1 son cuentas ficticias. En E2 se usan seudónimos en las hojas de resultados.

### 1.4 Lo que NO se puede probar sin hardware real

Se declara aquí para que ninguna casilla verde engañe.

| Limitación | Qué falta | Cómo se cubre |
|---|---|---|
| Relé NFC (C-S-12) | Dos dispositivos NFC con software de relé y medición de latencia | Análisis documental. Opcional: prueba de laboratorio externa. El diseño ya lo declara abierto en G4. |
| Estado de la variante antimanipulación (C-B-17, C-S-10) | Etiquetas con el chip NT4H2421Tx (NXP solo lo vende en oblea) montado en un inlay con lazo, y un lector que lea su estado. Identiv lista inlays NTAG 424 DNA TT (ficha de abril de 2026) y Tageos sellos antimanipulación con un chip sin contrastar con SUN **[R]**; falta pedirles presupuesto | Solo con etiquetas de esa variante. Si no se compran, la prueba queda NA y el riesgo se acepta por escrito. |
| Distancia de lectura, fundas, metal, temperatura, humedad (bloque A) | Móviles, fundas y etiquetas reales | Solo en E0, E1 y E2. No hay simulador válido. |
| Fragmentación Android real (bloque D) | Un móvil por cada celda de la matriz | La cobertura es la de los móviles disponibles. Cada celda sin móvil se declara "no probada". |
| iPhone (C-D-07) | iPhones reales con Safari | Confirma la limitación, no la resuelve. |
| Resistencia de escritura y del contador | Miles de lecturas sobre una etiqueta real | Solo estimación aritmética (C-B-16). El comportamiento en el valor máximo del contador no se prueba (16.777.215 lecturas, ver C-B-16 y 2.1). |
| GPS simulado dentro de una geocerca real (C-S-13) | Móvil Android con opciones de desarrollador | Se prueba el caso tosco. Un GPS falso bien hecho es indistinguible desde una PWA (`MODELO`, sección 7). |
| Aislamiento ambiental a largo plazo (UV, envejecimiento del adhesivo) | Meses de exposición | El piloto de cuatro semanas da una señal parcial (C-A-11). |

---

## 2. Datos técnicos de partida y su estado de verificación

### 2.1 NTAG 424 DNA y SDM

Contraste del 21-11-2026 con los documentos de NXP leídos completos: F1 (hoja técnica NT4H2421Gx), F6 (AN12196), F8 (hoja técnica NT4H2421Tx, la variante TagTamper), F15 (AN10922) y F16 (AN12321, modo LRP, sin vectores de SDM). Los vectores de prueba de los que depende el plan se recalcularon de forma independiente (C-B-05, C-B-09). La hoja NT4H2421Gx no contiene vectores numéricos: están en AN12196 y AN10922.

| Dato | Estado | Fuente |
|---|---|---|
| Circuito seguro NFC Forum Type 4 Tag compatible con ISO/IEC 14443A capas 1 a 4. Hoja técnica Rev. 3.0 del 31-01-2019, 97 páginas | [V] | F1 p.1, p.8 (§8.1); F6 p.3 (§1.4.1) |
| Mensajes SUN (Secure Unique NFC) con integridad, autenticidad y confidencialidad, activados con SDM | [V] | F1 p.1, p.2 (§2.3), p.34 (§9.3); F6 p.6 (§3) |
| SDM viene deshabilitado de fábrica y se activa con ChangeFileSettings, solo en el fichero 02h | [V] | F1 p.10 (§8.2.3.1), p.65 a 69; F6 p.31 |
| El UID mide 7 bytes. Con Random ID el UID de anticolisión son 4 bytes aleatorios, pero PICCData sigue llevando el UID real | [V] | F1 p.2, p.8, p.37 Tabla 21; F6 p.40 |
| Cinco claves AES-128 del cliente (claves 0 a 4). Existen además cuatro claves de originalidad de NXP que no son del cliente. La clave de fábrica es de 16 bytes a cero | [V] | F1 p.14 (§8.2.4.2), p.15; F6 p.11 a 17 |
| El contador SDMReadCtr es un entero de 24 bits sin signo y se pone a 0 al activar SDM con ChangeFileSettings. Se incrementa antes de calcular la respuesta de la primera lectura, de modo que el primer valor emitido es 1 | [V] | F1 p.35 (§9.3.1); F6 p.10 |
| El contador va con el byte menos significativo primero en los cálculos y con el más significativo primero en el texto ASCII | [V] | F1 p.35; F6 p.5 (§2.1), p.9 |
| PICCData son 16 bytes: etiqueta (1), UID (7), contador (3, LSB primero) y relleno aleatorio hasta completar el bloque. Los ceros que siguen al byte significativo del contador forman parte del contador, no son relleno | [V] | F1 p.37 (§9.3.4.1); F6 p.11 (ejemplo: contador 3D0000, valor 61) |
| El contador se suma una vez por la primera lectura tras un comando distinto. Las lecturas siguientes de la misma sesión no suman, de modo que un toque puede producir más de un incremento según la secuencia de comandos del lector o del móvil | [V] | F1 p.35; F6 p.8 |
| Cualquiera puede leer la etiqueta y guardar los mensajes: SDM permite lectura libre y cada primera lectura suma, también la de terceros | [V] | F1 p.34, p.35; F6 p.46 |
| Con SDMReadCtr igual al límite no se lee sin autenticar. El límite es un ajuste por fichero, y SDM solo puede activarse en el fichero 02h, de modo que hay un único contador por chip. Sin límite equivale a FFFFFFh. Autenticado se puede seguir leyendo | [V] | F1 p.10, p.35 (§9.3.2), p.69; F6 p.46 (§6.6) |
| Al alcanzar FFFFFFh (16.777.215) la siguiente primera lectura sin autenticar devuelve error y el contador no da la vuelta. ISOReadBinary responde 6982h. ReadData lista "SDMRdCtr overflow" y responde 9Dh al alcanzar el límite | [V] | F1 p.35, p.74 Tabla 80, p.80 Tabla 89 |
| Una etiqueta agotada podría recuperarse desactivando y reactivando SDM, porque el contador solo vuelve a 0 al activar SDM. Es una inferencia | [NV] | Inferido de F1 p.35, sin probar. Si se hiciera, el servidor necesitaría guardar una época o versión de clave por etiqueta |
| Mínimo de 200.000 ciclos de escritura por celda de EEPROM a 22 °C y retención de datos de 50 años a 22 °C | [V] | F1 p.2, p.5, p.87 |
| Los incrementos del contador cuentan como escrituras | [NV] | Ninguna fuente de NXP lo dice ni explica cómo se almacena el contador. Hasta que NXP lo aclare, 200.000 lecturas es el horizonte prudente |
| Existe modo con PICCData cifrado (AES-CBC con IV cero y clave SDMMetaRead) además del modo con UID y contador en claro. Con PICCData cifrado la clave SDMMetaRead no puede diversificarse por UID. El modo LRP es irreversible y cambia los tamaños | [V] | F1 p.12, p.13 Tabla 10, p.36, p.37, p.38; F6 p.10, p.40 |
| El MAC del mensaje SDM es un CMAC de AES-128 truncado a 8 bytes. Se conservan los 8 bytes de índice par contados desde 1 (los índices 1, 3, 5, ..., 15 contando desde 0), no los 8 primeros. En ASCII son 16 caracteres. Es un código simétrico: quien tenga la clave puede producirlo y no hay no repudio | [V] | F1 p.24 (§9.1.3), p.40 (§9.3.8.1); F6 p.4 |
| Hay dos derivaciones distintas: la clave por etiqueta (decisión de OpskrOn) y las claves de sesión SDM, que chip y servidor calculan con SV1, SV2 y CMAC | [V] | F1 p.41; F6 p.9 |
| La diversificación de claves por UID de AN10922 es una recomendación de NXP, no un requisito. El chip acepta cualquier clave de 16 bytes. El algoritmo es AES-128 con CMAC (D = 01 seguido de M, con M de hasta 31 bytes) | [V] | F6 p.37 (§5.16.1), p.53; F15 p.5 a 8 |
| Los ejemplos de personalización de AN12196 (p.24 y p.31) concuerdan con la hoja técnica si se leen con el orden LSB primero. La discrepancia de los bits de derechos de acceso no se reprodujo. Las erratas corregidas constan en el historial del documento (Tablas 15, 17, 18 y 21) | [V] | F6 p.5, p.24, p.31, p.55; F1 Tablas 7, 69, 70 |
| Existe una nota AN12196 Rev. 2.0 (04-03-2025), titulada "NTAG 424 DNA and NTAG 424 DNA TagTamper features and hints", que cubre personalización, configuración de SDM y cálculos del servidor | [V] | F6 p.1, p.55 |
| El fichero NDEF viene vacío, con lectura libre (Read = Eh). Write y ReadWrite también son libres hasta personalizar, y el cambio exige la clave 0. Para que no se reescriba hay que subirlos a la clave 0 | [V] | F1 p.12 Tabla 8 y nota 1; F6 p.3, p.31 |
| Los comandos de autenticación, ChangeKey, ChangeFileSettings, SetConfiguration, GetVersion, GetFileCounters y Read_Sig son nativos (CLA 90h). Los de cambio exigen autenticación con la clave configurada y viajan en CommMode.Full | [V] | F1 p.14, p.44, p.45 Tabla 22 |
| El circuito admite tramas de hasta 128 bytes, comandos con Lc de un byte (APDU cortos) y encadenamiento. Que cada lector USB admita estas secuencias no figura en NXP | [V] (chip); [NV] (lectores) | F1 p.2, p.8 Tabla 4, p.17, p.44 Tabla 22 |
| Memoria de 416 bytes en total (CC 32, NDEF 256 y propietario 128). Temperatura ambiente de −25 a +70 °C. Es el rango del chip: el del producto final lo fija el fabricante del inlay | [V] | F1 p.1, p.2, p.10 Tabla 5, p.87 Tabla 96 |
| Firma de originalidad ECDSA (curva secp224r1) leída con Read_Sig, libre si no hay Random ID. Protege contra copias masivas de circuitos que no son de NXP, no contra la emulación de un chip concreto. GetVersion y el UID no prueban autenticidad | [V] | F1 p.58, p.59, p.83; F6 p.25, p.26, p.47, p.48 |
| Variante TagTamper (NT4H2421Tx): circuito distinto, con lazo en dos pads, solo en oblea (NT4H2421TTDUD y NT4H2421TTDUF). Viene desactivada y se activa de forma irreversible con SetConfiguration opción 07h. El estado se refleja en el mensaje como dos caracteres ASCII, TTPermStatus y TTCurrStatus: C (43h, cerrado), O (4Fh, abierto) e I (49h, no válido), en claro o cifrados en la posición TTStatusOffset. Se mide solo cuando el chip recibe energía. Cifrado dentro de SDMENCFileData, el estado queda cubierto por el MAC; en claro, solo si cae en el tramo de entrada del MAC | [V] | F8 p.4, p.39 (§9.3.5), p.44 a 46 (§10), p.92; F1 p.38, p.40 |
| La hoja técnica del NTAG 424 DNA estándar (F1) no contiene la palabra "tamper" | [V] | F1 completa, 0 apariciones en 97 páginas |
| Los ejemplos de personalización y los vectores de AN12196 y AN10922 permiten probar el verificador. No hay vectores oficiales de SDM en modo LRP en ninguno de los cinco documentos | [V] | F6 p.9 a 17, p.27 a 39, p.47, p.48; F15 p.7, p.8; F16 |

### 2.2 Web NFC

| Dato | Estado | Fuente |
|---|---|---|
| Web NFC solo funciona en marcos de nivel superior y contextos seguros (HTTPS), y el origen debe pedir el permiso "nfc" durante un gesto del usuario | [V] | F11 (extracto) |
| `NDEFReader.scan()` devuelve una promesa y el navegador puede pedir permiso | [V] | F11 (extracto) |
| El evento de lectura expone `serialNumber`, o cadena vacía si no hay | [V] | F12 (extracto) |
| `makeReadOnly()` está disponible en Chrome para Android 100 o posterior | [V] leído el 21-11-2026 | F11, página completa leída con curl |
| La API sigue siendo experimental y no es Baseline | [V] | F12, F13 |
| Safari en iOS: no soportado en ninguna versión listada, y la postura de WebKit figura como contraria | [V] | F13 (extracto de caniuse) |
| Chrome para Android: Web NFC lanzado en Chrome 89 para Android. web-features indica soporte desde la versión 100 (extracto, no leído). La versión mínima de lectura es la 89 según Chrome, y la 100 solo afecta a `makeReadOnly()`, que el campo no necesita | [V] (89, F11, 21-11-2026) / [R] (100, F14) | F11, F14 |
| Samsung Internet: el extracto de caniuse lista como no soportadas las versiones 4 a 30. El documento del proyecto dice "desde la 15" | **Discrepancia** | F13 frente a `MODELO` sección 0. La prueba C-D-08 decide. Hasta entonces no se promete Samsung Internet. |
| Chrome de escritorio y Edge: no soportados | [R] | F14 |
| La página debe estar visible cuando el usuario toca la etiqueta. El acceso a la radio NFC se bloquea con la pantalla apagada o el dispositivo bloqueado. Con la página no visible, la recepción queda suspendida y se reanuda al volver a verse | [V] leído el 21-11-2026 | F11, sección "Security and permissions" |
| Alcance: solo NDEF. No se admiten E/S de bajo nivel (ISO-DEP, NFC-A/B, NFC-F), modo punto a punto ni emulación de tarjeta (HCE). Por tanto la PWA no puede autenticarse con la etiqueta ni ejecutar comandos APDU. Frecuencia 13,56 MHz y alcance habitual de 5 a 10 cm | [V] leído el 21-11-2026 | F11 |
| La página de Chrome indica "Last updated 2020-02-12". Su contenido sobre versiones puede estar desfasado y no menciona Samsung Internet ni iOS | Nota | F11 |
| La API web solo lee y escribe mensajes NDEF y no ofrece comandos APDU ni autenticación de la etiqueta | [V] (ver fila anterior) | F11. De ahí que el servidor valide el MAC y que el alta de etiquetas se haga con lector USB. |
| NXP garantiza el mecanismo SUN en Android sin aplicación y en iOS 11 con una aplicación. Que el toque abra el navegador en iPhone no es de NXP | [V] (NXP); [NV] (iPhone) | F1 p.1 |

---

## 3. Pruebas de banco previas con el lector USB (bloque B)

Entorno E0. Todas las pruebas usan etiquetas sacrificables salvo indicación. Las etiquetas de producción se configuran solo después de que C-B-01 a C-B-12 pasen.

| ID | Prueba y pasos | Resultado esperado | HW | Etiq. | Prio |
|---|---|---|---|---|---|
| **C-B-01** Lectura de UID | Leer el UID de 10 etiquetas, tres veces cada una. Anotar longitud y tipo de protocolo. | UID estable entre lecturas (con Random ID desactivado), distinto entre etiquetas, protocolo ISO 14443-4. Longitud 7 bytes. Con Random ID activado, el UID de anticolisión serían 4 bytes aleatorios y solo PICCData llevaría el UID real (F1 p.8, F6 p.40). | ● | [V] | P1 |
| **C-B-02** Lectura NDEF de fábrica | Leer el archivo NDEF sin autenticar en una etiqueta virgen. | Contenido legible sin autenticación: Read = Eh de fábrica y el fichero NDEF viene vacío. Write y ReadWrite también son libres hasta personalizar (F1 p.12 Tabla 8, F6 p.3). Se anota el contenido inicial. | ● | [V] | P2 |
| **C-B-03** Autenticación con clave de fábrica | Autenticar con la clave AES de fábrica (16 bytes a cero) antes de cambiar nada. | Autenticación correcta con AuthenticateEV2First (F1 p.14, F6 p.27 y 28). Si falla, la etiqueta no es virgen y se descarta del lote. | ● | [V] | P1 |
| **C-B-04** Cambio de claves | Cambiar las claves a las derivadas y reintentar con la clave de fábrica. | La clave de fábrica ya no autentica. La derivada sí. Sin etiquetas bloqueadas por error en un lote de 20. | ● | [NV] | P1 |
| **C-B-05** Diversificación de claves | Derivar la clave de 20 etiquetas desde clave maestra y UID según AN10922. Repetir la derivación en servidor y en el guion de alta. Comparar con el vector de AN10922 p.7 y 8 (clave maestra 00112233445566778899AABBCCDDEEFF, UID 04782E21801D80, AID 3042F5, identificador de sistema 4E585020416275) y con un vector escrito a mano. | La clave diversificada del vector de NXP es A8DD63A3B89D54B37CA802473FDA9175. Mismas entradas dan la misma clave. UID distintos dan claves distintas. Servidor y guion coinciden bit a bit. La clave maestra nunca aparece en registros ni en la PWA. El vector de NXP solo prueba el algoritmo, no el modelo de claves de OpskrOn. | ● | [NV] | P1 |
| **C-B-06** Escritura de la plantilla NDEF | Escribir un registro URI con marcadores para UID, contador y MAC. Verificar longitud y desplazamientos. | Plantilla escrita y leída sin truncar. Longitudes de los marcadores: UID 14 caracteres, contador 6, MAC 16, PICCData cifrado en AES 32 (48 en modo LRP). El fichero NDEF mide 256 bytes e incluye NLEN de 2 bytes, y los desplazamientos se cuentan desde el inicio del fichero. Los desplazamientos coinciden con los configurados en SDM (F1 p.36 Tabla 20, p.38, p.40; F6 p.10, p.28 Tabla 15). | ● | [V] | P1 |
| **C-B-07** Configuración SDM | Activar SDM con UID, contador y MAC en la URL. Leer la etiqueta 10 veces con el lector, cada vez tras un comando distinto. Repetir con cada clase de móvil de la matriz. | El contador empieza en 0 al activar SDM y el primer valor emitido es 1. Con el lector USB cada lectura muestra contador +1 y MAC distinto. El contador suma una vez por la primera lectura tras un comando distinto y las lecturas siguientes de la misma sesión no suman (F1 p.35, F6 p.8), de modo que un toque con móvil puede producir más de un incremento. Se anota el incremento por toque de cada clase. Con red de pruebas, el servidor valida las 10 lecturas. | ● | [V] | P1 |
| **C-B-08** Alteración del mensaje | Con las 10 lecturas de C-B-07, alterar un carácter por vez. Modo en claro: un carácter del UID, otro del contador y otro del MAC. Modo cifrado: un carácter de `e=` (PICCData cifrado) y otro de `c=` (MAC), porque no hay UID ni contador visibles. | El servidor rechaza las 30 variantes del modo en claro y las 20 del modo cifrado, con motivo distinto para cada campo cuando sea posible. Alterar `e=` produce un PICCData ilegible (AES-CBC de un bloque, F1 p.37) y debe rechazarse por etiqueta o longitud inválidas o por MAC (F6 p.10). | | [V] | P1 |
| **C-B-09** Orden de bytes del contador | Calcular los vectores con el contador en ambos órdenes. Usar el vector de AN12196 p.11 y 14 a 16: claves a cero, PICCENCData EF963FF7828658A599F3041510671E88, que descifra a etiqueta C7, UID 04DE5F1EACC040 y contador 3D0000 (valor 61), con entrada de MAC vacía. Pasar también los vectores de AN12196 p.9 y 10, p.12 y 13 y p.17. Comparar con la salida del servidor. | El MAC truncado esperado es 94EED9EE65337086. Con el contador en orden inverso (00003D) saldría 7D95A7D87A1457B8, y truncando a los 8 primeros bytes del CMAC saldría E194C7EE12D9F7EE: el servidor debe distinguir ambos errores. El byte menos significativo va primero en el cálculo del MAC y el más significativo primero en el texto ASCII. Un fallo aquí rechazaría todas las lecturas válidas o aceptaría contadores erróneos. | | [V] | P1 |
| **C-B-10** Modo en claro frente a cifrado | Configurar dos lotes, uno con UID y contador en claro y otro con PICCData cifrado. Validar ambos. | Ambos modos validan. Se documenta qué se filtra en cada uno (el modo en claro expone UID y contador a quien lea la etiqueta). Con PICCData cifrado el servidor no conoce el UID hasta descifrar, de modo que la clave SDMMetaRead es común a un lote o tenant y solo la clave SDMFileRead puede diversificarse por UID (F6 p.10). Se decide el modo antes del piloto. | ● | [V] | P2 |
| **C-B-11** Rechazo de etiquetas ajenas | Presentar al servidor lecturas de: (a) otra NTAG 424 DNA con claves de otro lote; (b) una etiqueta NDEF simple con la misma URL escrita a mano; (c) una tarjeta de otro tipo; (d) una etiqueta con UID registrado pero sin SDM. | Las cuatro se rechazan con motivo claro y sin error 5xx. Ningún evento llega al libro. | ● | [NV] | P1 |
| **C-B-12** Protección tras configurar | Con un móvil Android y Chrome, intentar reescribir el NDEF y cambiar claves de una etiqueta ya configurada con Write y ReadWrite subidos a la clave 0. | Falla la escritura. La etiqueta mantiene la plantilla y las claves. El cambio de claves y de configuración son comandos nativos (CLA 90h) que exigen autenticación con la clave 0 y viajan en CommMode.Full, de modo que Web NFC ni siquiera puede enviarlos (F1 p.12 nota 1, p.14, p.44 y 45; F11). | ● | [V] | P1 |
| **C-B-13** Alta masiva | Configurar un lote de 50 etiquetas con el guion. Cortar la ejecución a la mitad y reanudar. Medir tiempo por etiqueta y fallos. | Todas quedan asociadas a su centro y zona en la base de datos. Reanudar no duplica ni deja etiquetas a medias sin marcar. Tiempo por etiqueta y tasa de fallo dentro de CA-14. | ● | [NV] | P1 |
| **C-B-14** Sustitución de etiqueta | Dar de baja una etiqueta, alta de la repuesta en el mismo centro y zona, y tocar la antigua. | La antigua se rechaza con motivo "etiqueta retirada". El historial de eventos de la antigua se conserva. | ● | [NV] | P1 |
| **C-B-15** Incremento del contador | Leer una etiqueta 1000 veces seguidas con el lector, y repetir 50 toques con cada clase de móvil. Medir el incremento por lectura y por toque. | Con el lector USB, una lectura suma 1 cuando es la primera tras un comando distinto y las lecturas siguientes de la misma sesión no suman (F1 p.35, F6 p.8). Con móviles puede haber más de un incremento por toque. Se documenta que cualquier lectura de terceros (incluida la de un móvil ajeno) incrementa el contador y crea huecos legítimos (F1 p.34 y 35). | ● | [V] | P2 |
| **C-B-16** Límite del contador | En una etiqueta sacrificable, fijar un límite bajo (por ejemplo 5) y seguir leyendo. Registrar si falla la lectura L o la L+1 y el código recibido. Aparte, calcular la vida útil: con 2 toques por jornada, 365 días y 5 años, resultan 3650 lecturas, muy por debajo de 200.000. | Tras el límite, la lectura sin autenticar falla: ReadData responde 9Dh e ISOReadBinary 6982h (F1 p.35, p.74, p.80). Con límite L se emiten los valores 1 a L y falla la lectura L+1, a confirmar en banco. La PWA muestra "etiqueta agotada, avisar al supervisor". Al llegar a 0xFFFFFF el contador no da la vuelta y la siguiente primera lectura sin autenticar devuelve error (F1 p.35), pero esa prueba no se ejecuta en banco (16.777.215 lecturas). El límite no se activará en producción, porque cualquiera puede leer la etiqueta y agotarlo (F6 p.46). El margen real es el de los toques ajenos. | ● | [V] | P2 |
| **C-B-17** Variante antimanipulación | Con etiquetas del chip TagTamper (NT4H2421Tx, que NXP solo vende en oblea, con inlay de lazo en dos pads; un lote de inlays NTAG 424 DNA TT de Identiv serviría si el presupuesto lo permite **[R]**), activar la función con SetConfiguration (irreversible), abrir el lazo y leer el estado antes y después. | El estado pasa de C (43h, cerrado) a O (4Fh, abierto), con I (49h) si no es válido. Son dos caracteres ASCII, TTPermStatus y TTCurrStatus, en claro o cifrados en la posición TTStatusOffset, y cifrados quedan cubiertos por el MAC (F8 p.39, p.45 y 46). La medición solo ocurre con el chip alimentado: si alguien abre y repara el lazo sin que reciba energía entre medias, no se registra. Si el servidor no puede leer el estado, C-S-10 baja a "marca por geocerca". | ● | [V] | P2 |

---

## 4. Pruebas funcionales (bloque F)

Entorno E1, repetidas en E2 con las etiquetas definitivas.

| ID | Prueba y pasos | Resultado esperado | HW | Etiq. | Prio |
|---|---|---|---|---|---|
| **C-F-01** Toque de entrada online | Trabajador toca la placa de entrada del centro A con red. | Evento de entrada en el libro con `anchor_type=nfc`, contador, hash anterior y hash global calculados en servidor. La app abre las tareas del centro A. Nivel G4 en Android. | ● | [NV] | P1 |
| **C-F-02** Toque de salida online | Tocar la placa de salida del mismo centro. | Salida emparejada con la entrada abierta. Duración calculada. Ambos eventos visibles al supervisor. | ● | [NV] | P1 |
| **C-F-03** Entrada sin salida | Tocar entrada y no tocar salida. Esperar el plazo configurado y el fin del cuadrante. | Alerta de "entrada sin salida" en el plazo del tenant. Al acabar el cuadrante, cierre automático con estado "salida no confirmada", visible y corregible con motivo (`MODELO`, sección 6). | | [NV] | P1 |
| **C-F-04** Dos entradas seguidas | Tocar entrada dos veces sin salida, en la misma placa y luego en dos placas distintas del mismo centro. | Alerta "dos entradas sin salida". Ninguna entrada se descarta. El emparejamiento no se rompe. | ● | [NV] | P1 |
| **C-F-05** Salida sin entrada | Tocar solo salida. | Evento registrado con marca "salida sin entrada". No se empareja ni se inventa una entrada. | ● | [NV] | P1 |
| **C-F-06** Varias placas por centro | Centro con placa de entrada, de salida y dos de zona. Tocar cada una en orden de ronda. | Cada toque se asocia a su zona. Las rondas se registran sin alterar el emparejamiento entrada y salida. Distinción clara entre placas a menos de 10 cm (ver C-A-07). | ● | [NV] | P1 |
| **C-F-07** Cambio de centro | Salida en A, desplazamiento, entrada en B. Revisar el tiempo entre ambos y la red de peticiones del móvil. | Tiempo de desplazamiento tratado según la regla configurada por el tenant. No hay peticiones de posición entre el toque de A y el de B (mínimo de datos, `MODELO` sección 1). | ● | [NV] | P1 |
| **C-F-08** Cambio de centro sin salida | Entrada en A, sin salida, entrada en B. | La entrada de A queda con alerta o cierre según configuración. Marca de posible salto sin salida. | ● | [NV] | P1 |
| **C-F-09** Placa no asignada | Un trabajador toca una placa de un centro al que no está asignado. Repetir con una placa de otro tenant. | Según la política del tenant: rechazo o registro marcado "centro no asignado". La placa de otro tenant se rechaza siempre. | ● | [NV] | P1 |
| **C-F-10** Pantalla bloqueada y segundo plano | Tocar con la pantalla bloqueada, con la app en segundo plano y con otra app delante. | Chrome documenta que la página debe estar visible, y que con pantalla apagada o dispositivo bloqueado la radio NFC queda bloqueada [V]. Se confirma en cada móvil y se documenta lo que ocurra con otra app delante. La app guía al trabajador con un mensaje claro y no registra nada si no hay lectura. | ● | [NV] | P1 |
| **C-F-11** NFC apagado o permiso denegado | Apagar el NFC del móvil. Denegar el permiso del navegador. Reintentar. | Mensajes en lenguaje llano que indican cómo activar el NFC o el permiso. Sin bucles ni pantallas en blanco. | ● | [V] | P1 |
| **C-F-12** Doble toque accidental | Tocar dos veces la misma placa en menos de 3 segundos. | Cada toque incrementa el contador y es un evento válido. El segundo se marca "toque repetido" y no cierra la entrada por error. Se fija la regla. | ● | [NV] | P2 |
| **C-F-13** Corrección | El supervisor corrige una salida olvidada, con motivo. | Se crea un evento de corrección que apunta al original, con autor y motivo. El evento original no cambia (UPDATE y DELETE bloqueados). | | [NV] | P1 |
| **C-F-14** Tareas del centro | Tocar entrada con red y luego sin red tras haber sincronizado. | La app abre las tareas del centro correcto en ambos casos. | ● | [NV] | P2 |
| **C-F-15** Alternativa sin móvil personal | Fichar con móvil de empresa, con el móvil de un supervisor y con un terminal compartido. | Los tres caminos producen eventos válidos con el dispositivo y el trabajador correctos. No se obliga a nadie a usar su móvil personal. | ● | [NV] | P1 |
| **C-F-16** Cambio de móvil | Registrar un móvil nuevo para el mismo trabajador y revocar el antiguo. | Primer uso con confianza ligeramente rebajada ("primer uso de dispositivo"). El antiguo queda revocado (ver C-S-14). | ● | [NV] | P2 |
| **C-F-17** Tareas y alertas por rol | Comprobar que Operario, Supervisor, Dispatcher y Admin ven solo lo que su rol permite. | Coincide con la matriz de roles. Ver C-S-23 para los intentos de escalada. | | [NV] | P2 |

---

## 5. Pruebas sin red y de sincronización (bloque O)

Entorno E1 con control de la red (modo avión, proxy que corta conexiones) y de la hora del móvil.

| ID | Prueba y pasos | Resultado esperado | HW | Etiq. | Prio |
|---|---|---|---|---|---|
| **C-O-01** Toque sin red | Modo avión, tocar entrada. | Evento guardado en la cola local. La pantalla dice "guardado, pendiente de enviar" y no promete que ya consta en el servidor. | ● | [NV] | P1 |
| **C-O-02** Cola cifrada | Con las herramientas de desarrollo, inspeccionar IndexedDB y el resto del almacenamiento del origen tras varios toques. | No aparecen en claro el mensaje de la etiqueta, el identificador del trabajador ni la firma. La clave de cifrado no está accesible como texto. Se anota dónde vive la clave (decisión abierta: WebAuthn o clave WebCrypto no exportable). | ● | [NV] | P1 |
| **C-O-03** Sincronización al volver la red | Acumular 10 eventos offline y reconectar. | Los 10 llegan, el servidor los encadena en el orden de recepción y valida cada uno. Cada evento conserva `t_wall`, `t_mono` y `boot_id` originales. | ● | [NV] | P1 |
| **C-O-04** Reintento idempotente tras fallo de ack | Con un proxy, dejar que el servidor reciba el evento pero cortar la respuesta. El cliente reintenta. | Exactamente una fila en el libro para ese `event_id`. El cliente marca el evento como enviado tras el reintento. | | [NV] | P1 |
| **C-O-05** Errores 5xx y tiempos de espera | Forzar 503 y tiempos de espera largos. | Reintentos con espera creciente, sin pérdida, sin duplicados y sin bloquear la interfaz. | | [NV] | P1 |
| **C-O-06** Envío concurrente | Provocar dos envíos simultáneos de la misma cola (dos pestañas o segundo plano más primer plano). | Una sola fila por `event_id`. Ninguna cadena rota. | | [NV] | P1 |
| **C-O-07** Hora anclada | Con red, obtener ancla. Pasar a modo avión, tocar, sincronizar. Comparar la hora estimada con un reloj de referencia. | `time_quality=anclada`. Hora estimada igual al ancla más el intervalo monótono, con error dentro de CA-09. | ● | [NV] | P1 |
| **C-O-08** Hora no anclada | Reiniciar el móvil sin red y tocar antes de recuperar conexión. | Cambia `boot_id`. El evento queda `no anclada` y se muestra así en informes (`MODELO` sección 5). Nunca se presenta como hora fiable. | ● | [NV] | P1 |
| **C-O-09** Reloj adelantado | Sin red, adelantar el reloj 2 horas a mano y tocar. | Evento `sospechosa` (el reloj de pared avanza distinto del monótono). El servidor no corrige el dato original. | ● | [NV] | P1 |
| **C-O-10** Reloj atrasado | Atrasar el reloj por debajo del último evento sincronizado y tocar. | Evento `sospechosa`. El orden real lo da la recepción en servidor. | ● | [NV] | P1 |
| **C-O-11** Zona horaria y cambio horario | Cambiar la zona horaria del móvil y simular un cambio de hora de verano. | Eventos en UTC, mostrados en la hora del tenant. Sin falsas alertas de "reloj sospechoso" por el cambio de zona. | ● | [NV] | P2 |
| **C-O-12** Reinicio del móvil con cola pendiente | Con 5 eventos pendientes, reiniciar el móvil y abrir la app con red. | Los 5 eventos siguen en la cola y se envían. | ● | [NV] | P1 |
| **C-O-13** Cierre forzado y borrado de datos | Forzar el cierre de la app. Cerrar el navegador. Borrar los datos del sitio con eventos pendientes. | Los dos primeros casos conservan la cola. El tercero la pierde: se documenta el riesgo y se comprueba si la PWA avisa antes de operaciones que borrarían la cola o pide almacenamiento persistente [NV]. | ● | [NV] | P1 |
| **C-O-14** Antigüedad máxima y cuarentena | Fijar una antigüedad máxima de 24 h en el tenant y sincronizar un evento de 30 h. | El evento va a cuarentena y no se acepta en silencio. Aparece en la cola de revisión. | ● | [NV] | P1 |
| **C-O-15** Sincronización fuera de orden | Dos móviles tocan la misma placa offline (contadores 10 y 11). El segundo sincroniza primero. | **Decisión abierta para el propietario.** NXP exige al verificador rechazar los contadores ya vistos o recibidos fuera de orden y lo llama requisito mínimo (F1 p.34). La regla propuesta se aparta de ese mínimo de forma deliberada (sección 5.1), porque aquí ambos eventos son legítimos. Resultado esperado propuesto [NV]: se acepta el evento de contador 10 si ese contador no se ha visto antes y su captura cae dentro de la ventana de antigüedad, con marca informativa "sincronización fuera de orden" y sin penalización de fraude. Se rechaza si el contador ya se vio (C-S-01). Esta prueba registra el comportamiento real y obliga a cerrar la regla. | ● | [NV] | P1 |
| **C-O-16** Cola grande | Acumular 500 eventos en 3 días simulados offline y sincronizar. | Sincronización completa sin errores ni pérdidas. Tiempo dentro de CA-10. | | [NV] | P2 |
| **C-O-17** Ahorro de energía | Con ahorro de batería activo y la app cerrada, esperar red. | Se documenta si hay sincronización en segundo plano. Si no la hay, la cola se vacía al abrir la app y la interfaz lo explica (no se depende de sincronización en segundo plano) [NV]. | ● | [NV] | P2 |
| **C-O-18** Datos del día offline | Tras sincronizar, quitar la red y abrir tareas y manuales del día. | Tareas y manuales descargados disponibles sin red, con su huella SHA-256 verificada. | ● | [NV] | P2 |
| **C-O-19** Revocación estando offline | Revocar el móvil desde el panel mientras está sin red. Reconectar con eventos pendientes creados antes y después de la revocación. | El Kill Switch ordena borrado local al reconectar. **Decisión abierta:** si los eventos creados antes de revocar se aceptan o se retienen. Se registra el comportamiento y se fija la regla. Los creados después se rechazan. | ● | [NV] | P1 |
| **C-O-20** Primer uso sin red | Instalar la PWA e intentar el primer registro sin red. | La app exige un registro inicial con red (sin ancla de tiempo ni dispositivo registrado no hay eventos válidos) y lo explica. | ● | [NV] | P1 |

### 5.1 Decisiones recomendadas para las dos decisiones abiertas [NV]

**C-O-15, lecturas legítimas que llegan fuera de orden. Excepción deliberada al mínimo de NXP y decisión abierta.** La hoja técnica indica que el verificador debe registrar el contador por etiqueta y rechazar los valores ya vistos o recibidos fuera de orden, y lo califica de requisito mínimo (F1 p.34). La regla 3 siguiente se aparta de ese mínimo porque dos móviles sin red pueden sincronizar en orden inverso, y rechazar el segundo castigaría un registro honesto. Se propone como excepción registrada, con controles compensatorios. La alternativa es cumplir el mínimo y rechazar todo contador menor que el máximo, a costa de perder registros honestos hechos sin red. Elegir entre ambas es una decisión del propietario que sigue abierta. La recomendación técnica es que el servidor guarde, por etiqueta, el conjunto de contadores ya aceptados y el máximo visto, no solo el máximo. Reglas:

1. Contador ya aceptado para esa etiqueta: rechazo (repetición, C-S-01).
2. Contador no visto y mayor que el máximo: se acepta.
3. Contador no visto y menor que el máximo: se acepta con la marca informativa "sincronización fuera de orden" si la captura (`t_wall` y `t_mono`, calidad de tiempo) cae dentro de la ventana de antigüedad máxima del tenant. Si el hueco entre captura y recepción la supera o la calidad de tiempo es `sospechosa`, pasa a revisión (C-S-03, C-S-08).

Controles compensatorios de la regla 3:

1. La ventana de antigüedad máxima y la calidad de tiempo limitan cuánto tiempo puede estar guardado un mensaje antes de presentarse.
2. El conjunto de contadores aceptados impide la repetición exacta, también desde otro dispositivo (C-S-01, C-S-02).
3. El evento exige la firma de un dispositivo registrado y no revocado, y se compara el dispositivo que envía con el que leyó.
4. La geocerca reciente al enviar y las reglas de anomalía siguen activas, y la marca informativa deja el evento visible en los informes.

Riesgo que queda: un atacante que lea la etiqueta y guarde el mensaje puede presentarlo después con un contador menor que el máximo y aún no visto (C-S-08). La defensa pasa a ser la ventana de antigüedad, la firma del dispositivo y la geocerca, no el contador.

Justificación: el contador demuestra que la etiqueta generó el mensaje, no que sea reciente, y no impide que un mensaje guardado se presente más tarde (F1 p.34 y 35). Aun así, rechazar un contador menor no visto castigaría el registro honesto de dos móviles offline, contra el principio de "registrar y marcar antes que bloquear" (`MODELO` sección 1, punto 5). La penalización por "hueco o retroceso" de la sección 6 del modelo debe aplicarse solo en la rama 3 con anomalía de tiempo, no a cada desorden. Los huecos puros (contadores nunca vistos entre dos aceptados) son normales, porque cualquier lectura sin autenticar suma (C-B-15, F1 p.34 y 35), y solo se marcan en informes como dato.

**C-O-19, eventos creados antes de una revocación y sincronizados después.** Recomendación: aceptar en estado retenido y revisar, no rechazar ni aceptar en silencio. Reglas:

1. Evento con captura anterior a la hora de revocación (`t_revoked`, fijada por el servidor) y calidad de tiempo `anclada`: se acepta con la marca "dispositivo revocado después", y confianza rebajada.
2. Evento con tiempo `no anclada` o `sospechosa`, o posterior a `t_revoked`: cuarentena y revisión humana, no se acepta.
3. La revocación ordena el borrado local solo después de intentar vaciar la cola. Si el borrado fuese inmediato (Kill Switch por robo), los eventos pendientes se pierden y el panel lo muestra como "eventos posiblemente no sincronizados". El Admin del Tenant elige entre "vaciar cola y borrar" y "borrar ya".

Justificación: un trabajador honesto cuyo móvil se revoca por cambio de equipo no debe perder horas trabajadas. Un atacante con un móvil robado puede fabricar horas anteriores, así que la hora no puede creerse si el reloj no estaba anclado. Esa lógica reutiliza el modelo de tiempo de la sección 5 del modelo y deja trazado quién revocó y cuándo.

---

## 6. Pruebas de seguridad y ataques (bloque S)

Entornos E1 y ES. Antes de ejecutar cualquier ataque se obtiene autorización escrita del responsable del proyecto y se usan solo cuentas y etiquetas de prueba. Estas pruebas no se ejecutan contra producción ni contra un tenant de cliente.

### 6.1 Ataques contra el mensaje de la etiqueta y el dispositivo

| ID | Ataque y procedimiento | Resultado esperado según el diseño | Nivel de detección | HW | Etiq. |
|---|---|---|---|---|---|
| **C-S-01** Repetición exacta | Capturar un mensaje válido ya aceptado (URL con contador y MAC) y reenviarlo con otro `event_id`, por la misma ruta y desde el mismo móvil. | El servidor rechaza porque el contador ya se aceptó para esa etiqueta. Si se reenvía con el mismo `event_id`, es un reintento idempotente (C-O-04), no un ataque, y no crea fila. | **Detecta** | | [NV] |
| **C-S-02** Repetición desde otro dispositivo | Reenviar el mismo mensaje desde un segundo móvil registrado. | Rechazo por contador ya visto. La firma del segundo dispositivo es válida, pero el mensaje de la etiqueta no. | **Detecta** | | [NV] |
| **C-S-03** Contador hacia atrás | Presentar un mensaje auténtico con contador menor que el último aceptado y que nunca se aceptó (por ejemplo, capturado antes con otro móvil). | Se retiene o acepta con confianza baja y entra en revisión (anomalía de retroceso del contador con anomalía de tiempo, porque el hueco hacia delante es normal). Si el contador ya se vio, rechazo (C-S-01). La frontera con C-O-15 debe quedar escrita. | **Marca a revisión** | | [NV] |
| **C-S-04** Contador manipulado | Editar a mano el contador de un mensaje válido para que sea mayor. Solo es posible en modo en claro: en modo cifrado no hay contador visible y se altera `e=` (C-B-08). | El MAC ya no coincide. Rechazo. | **Detecta** | | [R] |
| **C-S-05** UID o MAC manipulado | Cambiar el UID de la URL por el de otra placa (solo en modo en claro), o recortar y repetir el MAC. En modo cifrado, alterar `e=` y `c=`. | Rechazo por MAC inválido o, en modo cifrado, por etiqueta o longitud inválidas. Ningún evento llega al libro. | **Detecta** | | [R] |
| **C-S-06** Clonado de UID | Escribir el UID (y la URL estática capturada) en una etiqueta clonable de otro tipo. Presentar su lectura. | El clon no tiene las claves de la etiqueta, así que no puede producir un MAC válido para un contador nuevo. Un mensaje copiado se rechaza por contador ya visto. Un UID sin MAC se rechaza. | **Detecta** | ● | [R] |
| **C-S-07** Etiqueta impostora con URL de suplantación | Colocar una etiqueta propia con la URL de un dominio engañoso junto a la placa real. Tocarla con el móvil de un tester sin abrir la app. | El navegador del móvil puede abrir la URL fuera de la PWA. La PWA y el servidor solo aceptan el origen legítimo y un MAC válido. Se evalúa el riesgo de que el trabajador pulse "abrir" en una página falsa y se escribe la recomendación de formación y de verificación visual de la placa. | **Marca a revisión** (por ausencia de eventos válidos; el engaño al usuario no lo detecta el sistema) | ● | [NV] |
| **C-S-08** Mensaje guardado y presentado tarde (pre-toque) | Tocar la placa un día, guardar el mensaje sin enviarlo y presentarlo el día siguiente, tras otros toques de la placa. | Contador menor que el último aceptado, `t_received` muy posterior a la captura y calidad de tiempo baja. Anomalías de retroceso y de demora entre captura y sincronización. | **Marca a revisión** | ● | [NV] |
| **C-S-09** Mensaje reenviado a un compañero | A toca la placa en el centro y envía el mensaje (por mensajería) a B, que lo presenta desde otro lugar. Variantes: (a) B usa la app normal; (b) B lo inserta con herramientas de desarrollo y su propia firma de dispositivo. | (a) La app solo acepta lecturas de `NDEFReader`, de modo que B no puede importar el mensaje: no hay evento. (b) El servidor ve MAC y contador válidos y firma válida de B. Detección parcial por geocerca en el momento del envío, por la diferencia entre captura y recepción y por la comparación entre el dispositivo que envía y el que leyó. Es la amenaza residual declarada del diseño (`MODELO` sección 2.7). | (a) **Detecta**, (b) **Marca a revisión** si B está fuera de la geocerca; **No detecta** si B está dentro | | [NV] |
| **C-S-10** Etiqueta arrancada y recolocada | Despegar la placa de un centro y pegarla en otro lugar o en otro centro. Tocarla desde allí. | El MAC es válido y el servidor atribuye el evento al centro original. Sin variante antimanipulación, se marca solo si la geocerca está activa y el GPS contradice el centro. Con variante antimanipulación, el lazo abierto se refleja en el mensaje [V] y el servidor puede marcarlo si lee ese campo (C-B-17). | Sin variante: **Marca a revisión** con geocerca activa, **No detecta** con geocerca desactivada o GPS sin fix. Con variante legible por el servidor: **Marca a revisión** | ● | [R] |
| **C-S-11** Etiqueta sustituida por otra auténtica | Quitar la placa y poner otra NTAG 424 DNA con otras claves. | La nueva placa no valida el MAC del tenant. Rechazo con aviso "placa no reconocida" y alerta de centro sin lecturas válidas. | **Detecta** | ● | [NV] |
| **C-S-12** Relé NFC | Retransmitir en vivo el campo de una placa lejana hasta un móvil. | No ejecutable en E1 sin equipo especial. Por diseño, G4 lo deja abierto (`MODELO` sección 3). La geocerca al enviar reduce el caso de un móvil lejano. | **No detecta** | ● | [NV] |
| **C-S-13** GPS simulado | Con la opción de desarrollador de ubicación simulada, probar: (a) salto de posición entre dos centros en minutos; (b) la misma coordenada exacta y la misma precisión en cinco fichajes; (c) posición simulada dentro de la geocerca con el móvil fuera. | Una PWA no detecta ubicación simulada ni root (`MODELO` sección 7). Los casos (a) y (b) activan las anomalías "salto imposible" y "precisión idéntica". El caso (c) es indistinguible de uno honesto. | (a)(b) **Marca a revisión**; (c) **No detecta** | ● | [NV] |
| **C-S-14** Dispositivo revocado | Revocar un móvil desde el panel del Admin del Tenant y desde el SuperAdmin. Con red, tocar y enviar desde ese móvil. | El servidor rechaza sus peticiones y ordena el borrado local inmediato (Kill Switch, `CLAUDE.md` sección 5). Tiempo hasta rechazo dentro de CA-08. El caso offline se prueba en C-O-19. | **Detecta** | ● | [NV] |
| **C-S-15** Dispositivo no registrado o firma inválida | Enviar un evento con una firma de dispositivo ajena, con la firma de otro tenant y sin firma. | Rechazo en los tres casos. El servidor no corrige ni completa campos. | **Detecta** | | [NV] |
| **C-S-16** Extracción de la clave del dispositivo | Intentar exportar la clave privada del dispositivo con las herramientas de desarrollo. | La clave no es exportable (WebCrypto no exportable o WebAuthn) si el mecanismo elegido lo permite. Si el mecanismo no lo garantiza, el hallazgo se registra como riesgo de clonado de dispositivo. | **Detecta** (si la clave es no exportable); **No detecta** (si fuese exportable) | ● | [NV] |
| **C-S-17** Fichaje con el móvil de otro | Un trabajador inicia sesión en un móvil ya usado por otro. Dos trabajadores fichan desde el mismo móvil en pocos minutos. | La anomalía "un mismo dispositivo con varios trabajadores en minutos" abre revisión. El préstamo voluntario de un móvil con sesión propia no se distingue. | **Marca a revisión** (varios trabajadores); **No detecta** (préstamo con sesión propia) | ● | [NV] |

### 6.2 Ataques contra el libro de eventos y la plataforma

| ID | Ataque y procedimiento | Resultado esperado según el diseño | Nivel de detección | HW | Etiq. |
|---|---|---|---|---|---|
| **C-S-18** UPDATE o DELETE con el rol de la aplicación | Con un token de cada rol, intentar UPDATE y DELETE sobre `events` por la API y por SQL. | Rechazo por REVOKE y por el trigger solo de inserción (`CLAUDE.md` sección 5). Sin excepción ni siquiera para SuperAdmin. | **Detecta** (impide) | | [NV] |
| **C-S-19** Alteración por un administrador malicioso (ES) | En ES, desactivar el trigger o usar un rol privilegiado y: (a) modificar un campo de un evento intermedio; (b) borrar un evento intermedio; (c) insertar un evento falso en medio; (d) borrar los últimos eventos de la cadena; (e) reconstruir la cadena de ahí en adelante. | (a)(b)(c) El verificador revela la ruptura en ese evento. (d) Sin sello externo ni árbol de Merkle, el recorte de cola no se distingue de una cadena más corta. La cadena por dispositivo con cabeza firmada en el cliente aporta detección parcial (el dispositivo conserva su última cabeza). (e) Detectable solo con ancla externa. `MODELO` sección 7 marca "borrado de eventos" como parcial hasta G5. | (a)(b)(c) **Detecta**; (d)(e) **No detecta** sin sello externo, **Marca a revisión** con la cabeza del dispositivo, **Detecta** con sello RFC 3161 [NV] | | [NV] |
| **C-S-20** Verificación de la cadena | Ejecutar el verificador sobre datos limpios y sobre los de C-S-19. Medir el tiempo para 100.000 filas y extrapolar. | Datos limpios: verificación correcta de la cadena global y de las cadenas por dispositivo. Datos alterados: ubicación exacta del primer evento roto. Informe imprimible con fecha y resultado. | **Detecta** | | [NV] |
| **C-S-21** Hash enviado por el cliente | Enviar un evento con hash anterior y hash global propios. | El servidor ignora o rechaza los valores del cliente y calcula el hash él mismo (`CLAUDE.md` sección 5). | **Detecta** | | [NV] |
| **C-S-22** Bifurcación de la cadena | Lanzar 50 inserciones concurrentes de un mismo tenant. | La cadena global queda lineal, sin dos eventos con el mismo hash anterior y verificable. El coste de serialización está dentro de CA-13. | **Detecta** (impide la bifurcación) | | [NV] |
| **C-S-23** Aislamiento entre tenants y escalada de rol | Con un JWT de T1: leer, insertar y consultar datos de T2; enviar un `tenant_id` ajeno en el cuerpo; registrar el mismo UID de etiqueta en dos tenants; un Operario intentando revocar dispositivos, corregir eventos o leer fichajes de otros. | Todo denegado por RLS y por la función auxiliar única que lee el claim firmado. El `tenant_id` del cliente se ignora. Una tabla sin RLS impide fusionar la migración (`CLAUDE.md` sección 4). | **Detecta** | | [NV] |
| **C-S-24** Entradas malformadas | Enviar URL SDM con parámetros duplicados, muy largos, con Unicode, con campos vacíos y con codificaciones dudosas. | Códigos 4xx claros, sin error 5xx, sin inyección en registros ni en consultas, sin revelar detalles internos. | **Detecta** | | [NV] |
| **C-S-25** Mínimo de datos | Revisar durante una jornada simulada las peticiones de red del móvil. | La posición solo aparece en el instante del toque. Sin seguimiento continuo. Sin datos del móvil más allá de los definidos. | **Detecta** (verificación de requisito) | ● | [NV] |
| **C-S-26** Root y emulador | Ejecutar la PWA en un emulador Android y en un móvil con depuración. | La PWA no detecta root, emulador ni ubicación simulada y no tiene atestación (`MODELO` sección 7). La prueba confirma la limitación y cierra el riesgo como aceptado o como motivo para el contenedor nativo. | **No detecta** | ● | [NV] |
| **C-S-27** Kill Switch en cascada | Revocar un dispositivo con eventos aún sin enviar, y revocar a un trabajador con varios dispositivos. | Todos sus dispositivos quedan revocados. Borrado local completo, incluida la cola cifrada. Evento de revocación en el libro con autor. | **Detecta** | ● | [NV] |

### 6.3 Resumen por nivel de detección (esperado según el diseño, sin datos medidos)

| Nivel | Ataques |
|---|---|
| **Detecta** | Repetición (S-01, S-02), MAC y contador manipulados (S-04, S-05), clonado de UID (S-06), etiqueta falsa de otro lote (S-11), dispositivo revocado y no registrado (S-14, S-15), UPDATE y DELETE (S-18), alteración intermedia del libro (S-19 a, b, c), verificador (S-20), hash del cliente (S-21), aislamiento de tenant (S-23) |
| **Marca a revisión** | Contador hacia atrás (S-03), pre-toque (S-08), reenvío a compañero fuera de la geocerca (S-09), etiqueta recolocada con geocerca (S-10), GPS tosco (S-13 a, b), móvil con varios trabajadores (S-17) |
| **No detecta** | Relé NFC (S-12), GPS simulado dentro de la geocerca (S-13 c), reenvío con compañero dentro de la geocerca (S-09 b), préstamo con sesión propia (S-17), recorte de cola sin sello externo (S-19 d, e), root y emulador (S-26) |

Los límites coinciden con el diseño: las tres amenazas que ningún nivel resuelve con criptografía son el compañero que ficha por otro, el préstamo voluntario y la colusión con un supervisor. Defensa: detección, auditoría y separación de funciones.

---

## 7. Compatibilidad de dispositivos (bloque D)

### 7.1 Matriz propuesta

Se prueba por clase de dispositivo, no por marca. Cada celda se marca "lee", "no lee" o "no probada". La columna de versión de Chrome parte de la versión mínima de Chrome para Android con Web NFC: la 89 [V, F11]. La 100 solo exige `makeReadOnly()`. Las versiones reales de la flota se anotan en la hoja de la sección 12.

| Clase de dispositivo | Android mínimo y actual | Chrome mínimo (89 [V]) | Chrome estable | Samsung Internet | Otro navegador (Firefox, WebView, navegador integrado de apps) |
|---|---|---|---|---|---|
| Móvil de gama baja | ☐ | ☐ | ☐ | ☐ | ☐ |
| Móvil de gama media | ☐ | ☐ | ☐ | ☐ | ☐ |
| Móvil de gama alta | ☐ | ☐ | ☐ | ☐ | ☐ |
| Tableta económica con NFC | ☐ | ☐ | ☐ | ☐ | ☐ |
| Tableta sin NFC (control negativo) | ☐ | ☐ | ☐ | ☐ | ☐ |
| PDA rugerizada de gama baja en Modo Kiosco | ☐ | ☐ | ☐ | ☐ | ☐ |
| iPhone con Safari y PWA instalada (control de limitación) | n/a | n/a | n/a | n/a | n/a |

### 7.2 Pruebas

| ID | Prueba y pasos | Resultado esperado | HW | Etiq. | Prio |
|---|---|---|---|---|---|
| **C-D-01** Lectura Web NFC por celda | En cada celda de la matriz, instalar la PWA y leer 20 toques de una etiqueta SDM. Medir tasa de lectura. | Chrome en Android con NFC: lee. Web NFC exige HTTPS y permiso "nfc" otorgado tras un gesto [V]. Se anota `serialNumber` (cadena vacía si no hay) [V]. | ● | [V] | P1 |
| **C-D-02** Instalación de la PWA | Instalar desde el navegador y arrancar sin red. | Instalación correcta en cada celda, ícono y arranque sin red. | ● | [NV] | P1 |
| **C-D-03** Almacenamiento y claves | Comprobar IndexedDB, almacenamiento persistente y soporte de claves no exportables por celda. | Se documentan límites y las celdas donde la clave no puede ser no exportable. Celdas sin soporte quedan fuera de la lista admitida. | ● | [NV] | P1 |
| **C-D-04** Geolocalización | Pedir posición al tocar, con GPS y con solo red. Dentro del local. | Precisión y tiempo de obtención por celda. Fallo controlado sin bloquear el fichaje (se marca "sin posición"). | ● | [NV] | P1 |
| **C-D-05** NFC apagado, antena desplazada | Apagar el NFC y probar la detección de `NDEFReader`. Localizar la antena de cada móvil. | Detección de capacidad antes de ofrecer el flujo. Mapa de la zona de lectura de cada clase documentado para la formación. | ● | [V] | P1 |
| **C-D-06** Tableta sin NFC | Abrir la PWA en un dispositivo sin NFC. | La app detecta la falta de capacidad y ofrece el camino alternativo (C-F-15). Sin pantallas rotas. | ● | [V] | P1 |
| **C-D-07** iPhone | En un iPhone con Safari y PWA instalada: (a) tocar una placa con la app cerrada; (b) con la PWA abierta; (c) comprobar si el almacenamiento de Safari y el de la PWA instalada son distintos; (d) si el flujo por URL llega a registrar un evento. | La web no lee NFC en iOS: Safari está como no soportado en las versiones listadas [V]. Con la lectura de sistema, el toque abre el navegador con la dirección de la etiqueta y no la PWA, con almacenamiento separado [NV, según el documento del proyecto]. Si el servidor acepta el evento por esa vía, sale con la clave del dispositivo no ligada al hardware, y debe quedar con nivel inferior a G4 y etiquetado así [NV]. Si no, iPhone no es un dispositivo de fichaje: se usa móvil Android de empresa o supervisor. | ● | [V] / [NV] | P1 |
| **C-D-08** Samsung Internet | Repetir C-D-01 en Samsung Internet en las versiones disponibles, incluida una igual o posterior a la 15. | Resuelve la discrepancia de la sección 2.2. Hasta el resultado, Samsung Internet no figura en la lista de navegadores admitidos. | ● | **Discrepancia** | P1 |
| **C-D-09** Otros navegadores y vistas integradas | Abrir la URL de una placa desde WhatsApp, correo y Firefox. | Se documenta si la lectura funciona. Lo esperado es que no, y que la app guíe a abrir Chrome [NV]. | ● | [NV] | P2 |
| **C-D-10** Modo Kiosco en PDA | En una PDA rugerizada de gama baja en Modo Kiosco, repetir C-F-01, C-F-02 y C-O-01. | Flujo completo sin salir del Modo Kiosco, con lectura NFC y cola offline. Si el navegador de la PDA no es Chrome, se registra. | ● | [NV] | P2 |

---

## 8. Pruebas ambientales y de instalación (bloque A)

Entornos E0 y E2. Se parte de las condiciones reales de un centro de limpieza. No se declara ningún rango de funcionamiento de las etiquetas: lo fija la hoja técnica de la etiqueta elegida, que este plan no consulta. Lo que se prueba es lo que el centro real exige.

| ID | Prueba y pasos | Resultado esperado | HW | Etiq. | Prio |
|---|---|---|---|---|---|
| **C-A-01** Distancia de lectura | Con una etiqueta fija al aire, acercar cada clase de móvil desde 0 hasta 10 mm y más, en pasos de 2 mm. 10 toques por posición. Anotar la zona caliente de la antena. | Tabla de tasa de lectura por distancia y por clase. Se fija la distancia máxima operativa y el mensaje de formación ("toca con la parte trasera, sobre la placa"). Umbral en CA-02. | ● | [NV] | P1 |
| **C-A-02** Fundas | Repetir C-A-01 con: sin funda, funda fina, funda gruesa o rugerizada, funda con tarjetero, funda con placa metálica o anillo magnético. | Se anota qué fundas reducen o impiden la lectura. Se escribe una regla de uso para los trabajadores. | ● | [NV] | P1 |
| **C-A-03** Superficie metálica sin separador | Pegar la placa directamente en acero y en aluminio. Medir la lectura. | Se espera pérdida notable de alcance o fallo (el metal perjudica a las antenas de alta frecuencia) [NV]. Resultado registrado con números. | ● | [NV] | P1 |
| **C-A-04** Superficie metálica con separador | Repetir con separadores de distintos espesores o material ferrítico, sin elegir marcas. | Se determina el espesor mínimo de separador que devuelve la lectura a C-A-01. Se prueba también una etiqueta de las diseñadas para metal si el equipo de hardware la propone. | ● | [NV] | P1 |
| **C-A-05** Cubierta transparente y variante antimanipulación | Leer a través de la cubierta transparente y con la variante antimanipulación pegada. | Alcance aceptable con cubierta (dentro de CA-02). La placa no se desprende sin dejar evidencia. | ● | [NV] | P1 |
| **C-A-06** Soportes y ubicaciones | Pegar sobre pared pintada, madera, vidrio, puerta metálica y esquina. Verificar que la placa no es visible desde fuera del local. | Lectura correcta o regla de colocación. Ninguna placa visible desde la calle ni desde una ventana. | ● | [NV] | P1 |
| **C-A-07** Placas cercanas e interferencia | Dos placas (entrada y salida) separadas 5, 10 y 20 cm, y una placa de zona cerca de otra de control de accesos. | Distancia mínima entre placas para no leer la equivocada. Ninguna lectura desde un lector de accesos cercano cambia el comportamiento. | ● | [NV] | P1 |
| **C-A-08** Exterior | Placa en exterior durante una semana con sol, lluvia y limpieza con agua. | Etiqueta legible y adhesivo firme. La variante exterior de G3 del modelo (Modelo 3 de captura) se evalúa solo si el piloto incluye centros exteriores. No se afirma ningún grado de protección. | ● | [NV] | P2 |
| **C-A-09** Temperatura | Exponer placas de repuesto a: frío de cámara o nevera (de 2 a 8 grados C), calor de local caliente y de interior de vehículo al sol, con tope de 70 °C. Leer antes y después. | Lectura sin cambios tras cada exposición. El chip admite una temperatura ambiente de −25 a +70 °C [V] (F1 p.87). Por encima de 70 °C un fallo sería de especificación del chip y no de la placa. El rango del producto final lo fija la hoja de la etiqueta o del inlay elegidos. Aquí solo se confirma que lo que el centro vive no la afecta. | ● | [NV] | P2 |
| **C-A-10** Humedad, vapor y productos | Mojar con fregona, vapor y paño con los productos de limpieza reales del centro en su dilución de uso (lejía, amoniaco, alcohol). Leer antes y después. | Sin pérdida de lectura ni desprendimiento. Cubierta sin deterioro visible. | ● | [NV] | P1 |
| **C-A-11** Envejecimiento del piloto | Fotos y lectura semanales durante las cuatro semanas del piloto. | Sin degradación visible. Tasa de lectura estable. Resultados parciales (no sustituyen un ensayo de envejecimiento). | ● | [NV] | P2 |
| **C-A-12** Procedimiento de instalación | Un instalador sigue la guía de instalación en un centro sin ayuda. Cronometrar. Tocar de verificación y levantar acta fotográfica. | Instalación terminada dentro de CA-14, con acta firmada, verificación de toque con ambas placas y registro en la base de datos. Si la guía de instalación del equipo de instalación cambia, se repite. | ● | [NV] | P1 |
| **C-A-13** GPS dentro del local | Pedir posición en el interior, en sótanos y en locales con poca cobertura. | Precisión registrada por centro. Si la geocerca no es fiable, el tenant puede desactivarla y se documenta el efecto en C-S-09, C-S-10 y C-S-13. | ● | [NV] | P1 |

---

## 9. Usabilidad con trabajadores reales y accesibilidad (bloque U)

### 9.1 Planteamiento

Sesiones en E2 con un grupo de 8 a 12 trabajadores que cubra los perfiles reales: distinta edad, dominio del móvil, idioma y manos con guantes [NV, el tamaño es una propuesta]. Cada sesión es individual, de 20 a 30 minutos, con un observador y sin grabación de rostros. Se mide éxito, tiempo y errores y se pasa la escala SUS (System Usability Scale) al final.

### 9.2 Pruebas

| ID | Tarea y observación | Resultado esperado | Prio |
|---|---|---|---|
| **C-U-01** Primer uso | Instalar la PWA, registrar el móvil y entender la pantalla de inicio sin ayuda. | La mayoría completa el registro sin ayuda dentro de CA-16. Dudas anotadas literalmente. | P1 |
| **C-U-02** Toque de entrada | Llegar al centro y fichar entrada sin instrucciones. Contar intentos. | Éxito dentro de CA-02 y CA-16. El trabajador entiende que quedó registrado (confirmación táctil, visual y sonora). | P1 |
| **C-U-03** Toque de salida | Fichar salida al final. | Igual que C-U-02. Sin confundir placa de entrada y de salida (identificación por color e icono además del texto). | P1 |
| **C-U-04** Fallo de lectura | Provocar un fallo (funda gruesa, NFC apagado). | El trabajador entiende el mensaje y se recupera sin pedir ayuda. | P1 |
| **C-U-05** Sin red | Fichar en modo avión. Preguntar al trabajador: "¿Quedó registrado?". | El trabajador entiende "guardado, pendiente de enviar" y no repite el toque por duda. | P1 |
| **C-U-06** Cambio de centro | Salida en A, entrada en B. | Sin dudas sobre qué placa tocar. Las tareas del centro B aparecen correctamente. | P2 |
| **C-U-07** Solicitud de corrección | Informar de un olvido de salida. | El trabajador encuentra cómo hacerlo o a quién acudir. | P2 |
| **C-U-08** Alternativa sin móvil personal | Fichar con el móvil de empresa o del supervisor. | Mismo nivel de éxito. Ninguna presión para usar el móvil propio. | P1 |

### 9.3 Accesibilidad

Referencia propuesta: criterios WCAG 2.2 de nivel AA [NV: no consultados en esta sesión]. Pruebas:

| ID | Prueba | Resultado esperado |
|---|---|---|
| **C-U-09** | Lector de pantalla del móvil (TalkBack en Android) en el flujo de fichaje. | Todo el flujo se puede hacer con lector de pantalla. Los resultados del toque se anuncian en voz. |
| **C-U-10** | Tamaño de texto al 200 por ciento y zoom de pantalla. | Sin pérdida de contenido ni de funciones. |
| **C-U-11** | Contraste y color. | Estados (guardado, enviado, error) no dependen solo del color. Contraste suficiente a pleno sol. |
| **C-U-12** | Tamaño de las áreas pulsables, con guantes y con manos húmedas. | Botones de fichaje grandes y separados. Sin errores de pulsación en la muestra. |
| **C-U-13** | Idioma. Trabajadores con poco dominio del español. | Iconos más texto sencillo. Idiomas del tenant configurables. |
| **C-U-14** | Confirmación sin pantalla: vibración y sonido en el toque. | Confirmación perceptible sin mirar la pantalla. La vibración no está disponible en todos los navegadores [NV], por lo que no es el único canal. |
| **C-U-15** | Lectura en voz alta de pasos y valores (solo lectura en voz, sin reconocimiento de voz, `CLAUDE.md` sección 11). | Funciona sin red con las voces del dispositivo. |

### 9.4 Condiciones éticas y legales de las sesiones con trabajadores

* Informar de qué se mide, de que no se usa para evaluar a los trabajadores y de que pueden retirarse.
* Datos pseudonimizados en las hojas de resultados.
* La jurisprudencia citada en el modelo desaconseja obligar a usar el móvil personal [R]. Las sesiones usan móviles de empresa o de la flota salvo que el trabajador acepte libremente.
* Antes de la primera sesión se necesita revisión jurídica del piloto y, si procede, comunicación a la representación de los trabajadores [NV]. Este plan no sustituye esa revisión.

---

## 10. Pruebas de rendimiento básico (bloque R)

Medición en E1 con móviles de gama baja, que son el caso peor.

| ID | Prueba y pasos | Resultado esperado | HW | Etiq. | Prio |
|---|---|---|---|---|---|
| **C-R-01** Toque a confirmación, con red | Grabar la pantalla a 60 fotogramas por segundo y medir del toque a la confirmación. 50 toques. | Mediana y percentil 95 dentro de CA-03. | ● | [NV] | P1 |
| **C-R-02** Toque a confirmación, sin red | Igual con modo avión. | Confirmación local dentro de CA-03, sin esperar al servidor. | ● | [NV] | P1 |
| **C-R-03** Latencia de validación en servidor | Medir validación de MAC, comprobación de contador, firma, cálculo de hash y escritura con 50 usuarios simultáneos. | Percentil 95 dentro de CA-11. Sin errores 5xx. | | [NV] | P1 |
| **C-R-04** Sincronización de 500 eventos | Ver C-O-16. | Dentro de CA-10. | | [NV] | P2 |
| **C-R-05** Peso y carga de la PWA | Medir tamaño transferido y tiempo de carga inicial y repetida con red lenta simulada. | Peso total por debajo de 5 MB (objetivo de `CLAUDE.md` sección 3), CA-12. Arranque posterior rápido desde caché. | | [V] (objetivo) | P1 |
| **C-R-06** Batería | Jornada de 8 h con 20 toques y la app abierta, frente a la misma jornada sin la app. Registrar el porcentaje. | Consumo adicional dentro de CA-15. | ● | [NV] | P2 |
| **C-R-07** Datos móviles | Medir los datos consumidos en una jornada de 20 toques y sincronización. | Por debajo de CA-15. | ● | [NV] | P3 |
| **C-R-08** Almacenamiento local | Medir el tamaño de la cola, las tareas y los manuales descargados tras una semana. | Dentro de la cuota del navegador, con margen. Aviso antes de agotarla. | ● | [NV] | P2 |
| **C-R-09** Escala del libro | Insertar 1 millón de eventos de prueba y medir el tiempo de inserción y de verificación completa. | Sin degradación apreciable de la inserción. Tiempo de verificación documentado para el informe de integridad. | | [NV] | P2 |

---

## 11. Criterios de aceptación globales del piloto (propuestos)

Todos los umbrales son **[NV]**: propuestas que el equipo debe aprobar o corregir antes del piloto. El piloto pasa si se cumplen todos los P1 y no hay ningún hallazgo de seguridad "No detecta" que el diseño no declarara ya.

| ID | Criterio | Umbral propuesto [NV] | Pruebas |
|---|---|---|---|
| **CA-01** | Toques leídos al primer intento por clase de móvil admitida | Al menos 95 por ciento al primer toque y 99 por ciento en dos intentos | C-D-01, C-A-01, C-U-02 |
| **CA-02** | Distancia mínima operativa | Lectura fiable (95 por ciento) a 10 mm con funda fina | C-A-01, C-A-02, C-A-05 |
| **CA-03** | Tiempo del toque a la confirmación | Mediana de 1 s o menos y percentil 95 de 2 s o menos, con y sin red | C-R-01, C-R-02 |
| **CA-04** | Pérdida de eventos en pruebas offline | Cero eventos perdidos en 200 ciclos offline y reinicios | C-O-01 a C-O-13 |
| **CA-05** | Duplicados en el libro | Cero filas duplicadas por `event_id` | C-O-04, C-O-06 |
| **CA-06** | Ataques con resultado "Detecta" según el diseño | 100 por ciento de los ataques marcados "Detecta" en 6.3 funcionan como esperado | C-S-01, 02, 04, 05, 06, 11, 14, 15, 18 a 23 |
| **CA-07** | Ataques "Marca a revisión" | 100 por ciento generan alerta en la cola de revisión en las condiciones descritas | C-S-03, 08, 09, 10, 13, 17 |
| **CA-08** | Kill Switch | Dispositivo rechazado en 60 s o menos con red, borrado local ordenado | C-S-14, C-S-27 |
| **CA-09** | Calidad del tiempo | Error de hora estimada de 60 s o menos con ancla. 100 por ciento de los casos de reloj cambiado o reinicio sin red marcados `sospechosa` o `no anclada` | C-O-07 a C-O-10 |
| **CA-10** | Sincronización | 500 eventos en 60 s o menos con red estable | C-O-16, C-R-04 |
| **CA-11** | Servidor | Validación con percentil 95 de 500 ms o menos y 0 errores 5xx con 50 usuarios simultáneos | C-R-03 |
| **CA-12** | Peso de la PWA | Menos de 5 MB | C-R-05 |
| **CA-13** | Integridad del libro | Verificación de la cadena correcta al 100 por ciento y detección de toda alteración intermedia de C-S-19 | C-S-19 a C-S-22 |
| **CA-14** | Alta e instalación | Alta masiva con 2 por ciento o menos de etiquetas fallidas y menos de 60 s por etiqueta. Colocación y verificación de cada placa en 15 min o menos, y total en sitio de un centro pequeño en 60 min o menos. Prevalece la guía de instalación (Parte 2, sección 10: 10 a 15 min por placa y 45 a 60 min en total): el valor anterior de 15 min por centro no se podía cumplir con ella | C-B-13, C-A-12 |
| **CA-15** | Consumo | Batería adicional 5 por ciento o menos por jornada. Datos móviles 10 MB o menos al día | C-R-06, C-R-07 |
| **CA-16** | Usabilidad | Éxito en las tareas de fichaje de al menos 90 por ciento sin ayuda y puntuación SUS de al menos 68 (valor medio citado habitualmente) | C-U-01 a C-U-08 |
| **CA-17** | Accesibilidad | Flujo de fichaje completable con lector de pantalla y texto al 200 por ciento | C-U-09, C-U-10 |
| **CA-18** | Aislamiento de tenants | Cero lecturas cruzadas | C-S-23 |
| **CA-19** | Alertas de presencia | 100 por ciento de las entradas sin salida generan alerta o cierre marcado en el plazo configurado | C-F-03, C-F-04, C-F-08 |
| **CA-20** | Condiciones del piloto con riesgo aceptado | Cada "No detecta" y cada prueba no ejecutable de 1.4 figura en un acta de riesgos firmada por el responsable | 1.4, 6.3 |

Criterio de parada: un solo hallazgo en el que el servidor acepta un mensaje con MAC inválido, un contador ya visto o un dispositivo revocado, o en el que un tenant lee datos de otro, detiene el piloto hasta corregirlo.

---

<div style="page-break-before: always"></div>

## 12. Hojas de resultados imprimibles

Imprimir en A4 horizontal. Una hoja de cabecera por sesión de pruebas y una hoja por bloque. Resultado: marcar una casilla. Evidencia: referencia a captura, vídeo, registro o fotografía, con nombre de archivo. Firma del responsable que ejecutó la prueba. Los fallos se anotan también en la hoja de incidencias.

### 12.1 Hoja de cabecera de sesión

| Campo | Valor |
|---|---|
| Sesión n.º | |
| Fecha (aaaa-mm-dd) | |
| Entorno | ☐ E0 Banco  ☐ E1 Laboratorio  ☐ ES Seguridad  ☐ E2 Piloto |
| Versión de la PWA y del servidor | |
| Lote de etiquetas y modo SDM (claro o cifrado) | |
| Lector USB (clase y versión del guion de alta) | |
| Móviles usados (clase, Android, navegador y versión) | |
| Centro o sala y condiciones (luz, temperatura aproximada) | |
| Responsable de la sesión | |
| Firma | |

### 12.2 Hoja de incidencias

| N.º | ID de prueba | Descripción | Gravedad (P1, P2, P3) | Evidencia | Responsable | Estado (abierta, corregida, aceptada) | Fecha | Firma |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |

### 12.3 Hoja bloque B (banco)

| ID | Prueba | Pasa | Falla | Bloq. | NA | Resultado obtenido y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| C-B-01 | Lectura de UID | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-02 | Lectura NDEF de fábrica | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-03 | Autenticación con clave de fábrica | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-04 | Cambio de claves | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-05 | Diversificación de claves | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-06 | Escritura de la plantilla NDEF | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-07 | Configuración SDM | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-08 | Alteración del mensaje | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-09 | Orden de bytes del contador | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-10 | Modo en claro frente a cifrado | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-11 | Rechazo de etiquetas ajenas | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-12 | Protección tras configurar | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-13 | Alta masiva (50 etiquetas) | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-14 | Sustitución de etiqueta | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-15 | Incremento del contador | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-16 | Límite del contador | ☐ | ☐ | ☐ | ☐ | | | | |
| C-B-17 | Variante antimanipulación | ☐ | ☐ | ☐ | ☐ | | | | |

### 12.4 Hoja bloque F (funcional)

| ID | Prueba | Pasa | Falla | Bloq. | NA | Resultado obtenido y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| C-F-01 | Toque de entrada online | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-02 | Toque de salida online | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-03 | Entrada sin salida | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-04 | Dos entradas seguidas | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-05 | Salida sin entrada | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-06 | Varias placas por centro | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-07 | Cambio de centro | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-08 | Cambio de centro sin salida | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-09 | Placa no asignada | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-10 | Pantalla bloqueada y segundo plano | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-11 | NFC apagado o permiso denegado | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-12 | Doble toque accidental | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-13 | Corrección | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-14 | Tareas del centro | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-15 | Alternativa sin móvil personal | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-16 | Cambio de móvil | ☐ | ☐ | ☐ | ☐ | | | | |
| C-F-17 | Visibilidad por rol | ☐ | ☐ | ☐ | ☐ | | | | |

### 12.5 Hoja bloque O (offline y sincronización)

| ID | Prueba | Pasa | Falla | Bloq. | NA | Resultado obtenido y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| C-O-01 | Toque sin red | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-02 | Cola cifrada | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-03 | Sincronización al volver la red | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-04 | Reintento idempotente tras fallo de ack | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-05 | Errores 5xx y tiempos de espera | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-06 | Envío concurrente | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-07 | Hora anclada | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-08 | Hora no anclada | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-09 | Reloj adelantado | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-10 | Reloj atrasado | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-11 | Zona horaria y cambio horario | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-12 | Reinicio con cola pendiente | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-13 | Cierre forzado y borrado de datos | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-14 | Antigüedad máxima y cuarentena | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-15 | Sincronización fuera de orden | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-16 | Cola grande (500 eventos) | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-17 | Ahorro de energía | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-18 | Datos del día offline | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-19 | Revocación estando offline | ☐ | ☐ | ☐ | ☐ | | | | |
| C-O-20 | Primer uso sin red | ☐ | ☐ | ☐ | ☐ | | | | |

### 12.6 Hoja bloque S (seguridad). Incluye el nivel de detección observado

| ID | Ataque | Detección esperada | Detección observada | Pasa | Falla | Bloq. | NA | Evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C-S-01 | Repetición exacta | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-02 | Repetición desde otro dispositivo | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-03 | Contador hacia atrás | Marca | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-04 | Contador manipulado | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-05 | UID o MAC manipulado | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-06 | Clonado de UID | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-07 | Etiqueta impostora con URL falsa | Marca | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-08 | Pre-toque presentado tarde | Marca | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-09 | Reenvío a un compañero | Marca / No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-10 | Etiqueta arrancada y recolocada | Marca / No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-11 | Etiqueta sustituida por otra auténtica | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-12 | Relé NFC | No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-13 | GPS simulado | Marca / No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-14 | Dispositivo revocado | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-15 | Dispositivo no registrado o firma inválida | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-16 | Extracción de la clave del dispositivo | Detecta / No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-17 | Fichaje con el móvil de otro | Marca / No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-18 | UPDATE o DELETE con rol de aplicación | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-19 | Alteración por administrador malicioso | Detecta / No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-20 | Verificación de la cadena | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-21 | Hash enviado por el cliente | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-22 | Bifurcación de la cadena | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-23 | Aislamiento entre tenants y escalada | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-24 | Entradas malformadas | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-25 | Mínimo de datos | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-26 | Root y emulador | No | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |
| C-S-27 | Kill Switch en cascada | Detecta | ☐ D ☐ M ☐ N | ☐ | ☐ | ☐ | ☐ | | | | |

Leyenda: D = detecta, M = marca a revisión, N = no detecta.

### 12.7 Hoja bloque D (dispositivos), matriz de resultados

| Dispositivo (clase, Android, navegador y versión) | Lee (20 toques) | Tasa % | PWA instala | Clave no exportable | GPS interior (m) | Evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| | ☐ sí ☐ no ☐ no probada | | ☐ | ☐ | | | | | |
| | ☐ sí ☐ no ☐ no probada | | ☐ | ☐ | | | | | |
| | ☐ sí ☐ no ☐ no probada | | ☐ | ☐ | | | | | |
| | ☐ sí ☐ no ☐ no probada | | ☐ | ☐ | | | | | |
| | ☐ sí ☐ no ☐ no probada | | ☐ | ☐ | | | | | |
| | ☐ sí ☐ no ☐ no probada | | ☐ | ☐ | | | | | |

| ID | Prueba | Pasa | Falla | Bloq. | NA | Resultado obtenido y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| C-D-01 | Lectura Web NFC por celda | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-02 | Instalación de la PWA | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-03 | Almacenamiento y claves | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-04 | Geolocalización | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-05 | NFC apagado y antena | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-06 | Tableta sin NFC | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-07 | iPhone | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-08 | Samsung Internet (discrepancia) | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-09 | Otros navegadores y vistas integradas | ☐ | ☐ | ☐ | ☐ | | | | |
| C-D-10 | Modo Kiosco en PDA | ☐ | ☐ | ☐ | ☐ | | | | |

### 12.8 Hoja bloque A (ambiental e instalación)

| ID | Prueba | Pasa | Falla | Bloq. | NA | Resultado obtenido (distancia en mm, tasa %) y evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| C-A-01 | Distancia de lectura | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-02 | Fundas | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-03 | Metal sin separador | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-04 | Metal con separador | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-05 | Cubierta y variante antimanipulación | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-06 | Soportes y ubicaciones | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-07 | Placas cercanas e interferencia | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-08 | Exterior | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-09 | Temperatura | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-10 | Humedad, vapor y productos | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-11 | Envejecimiento del piloto | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-12 | Procedimiento de instalación | ☐ | ☐ | ☐ | ☐ | | | | |
| C-A-13 | GPS dentro del local | ☐ | ☐ | ☐ | ☐ | | | | |

Tabla de distancia (una fila por clase de móvil y configuración):

| Clase y funda | 0 mm | 2 mm | 4 mm | 6 mm | 8 mm | 10 mm | Más de 10 mm |
|---|---|---|---|---|---|---|---|
| | /10 | /10 | /10 | /10 | /10 | /10 | /10 |
| | /10 | /10 | /10 | /10 | /10 | /10 | /10 |
| | /10 | /10 | /10 | /10 | /10 | /10 | /10 |
| | /10 | /10 | /10 | /10 | /10 | /10 | /10 |

<div style="page-break-before: always"></div>

### 12.9 Hoja bloque U (usabilidad y accesibilidad)

Tareas de la sesión. En la columna "Tarea" de la hoja de participantes se anota el identificador.

| ID | Tarea | Prio |
|---|---|---|
| C-U-01 | Primer uso: instalar la PWA, registrar el móvil y entender la pantalla de inicio sin ayuda | P1 |
| C-U-02 | Toque de entrada: llegar al centro y fichar entrada sin instrucciones, contando los intentos | P1 |
| C-U-03 | Toque de salida: fichar salida al final, sin confundir la placa de entrada con la de salida | P1 |
| C-U-04 | Fallo de lectura: provocar un fallo (funda gruesa, NFC apagado) y recuperarse sin ayuda | P1 |
| C-U-05 | Sin red: fichar en modo avión y decir si quedó registrado | P1 |
| C-U-06 | Cambio de centro: salida en A y entrada en B | P2 |
| C-U-07 | Solicitud de corrección: informar de un olvido de salida | P2 |
| C-U-08 | Alternativa sin móvil personal: fichar con el móvil de empresa o del supervisor | P1 |

Hoja de participantes:

| Participante (seudónimo) | Perfil | Tarea (C-U-0x) | Éxito (sí, con ayuda, no) | Tiempo (s) | Errores | Comentarios literales | SUS | Observador | Firma |
|---|---|---|---|---|---|---|---|---|---|
| | | | ☐ sí ☐ ayuda ☐ no | | | | | | |
| | | | ☐ sí ☐ ayuda ☐ no | | | | | | |
| | | | ☐ sí ☐ ayuda ☐ no | | | | | | |
| | | | ☐ sí ☐ ayuda ☐ no | | | | | | |
| | | | ☐ sí ☐ ayuda ☐ no | | | | | | |

| ID | Prueba de accesibilidad | Pasa | Falla | Bloq. | NA | Evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|
| C-U-09 | Lector de pantalla | ☐ | ☐ | ☐ | ☐ | | | | |
| C-U-10 | Texto al 200 por ciento | ☐ | ☐ | ☐ | ☐ | | | | |
| C-U-11 | Contraste y color | ☐ | ☐ | ☐ | ☐ | | | | |
| C-U-12 | Áreas pulsables, guantes y manos húmedas | ☐ | ☐ | ☐ | ☐ | | | | |
| C-U-13 | Idioma | ☐ | ☐ | ☐ | ☐ | | | | |
| C-U-14 | Confirmación sin pantalla | ☐ | ☐ | ☐ | ☐ | | | | |
| C-U-15 | Lectura en voz alta | ☐ | ☐ | ☐ | ☐ | | | | |

### 12.10 Hoja bloque R (rendimiento)

| ID | Prueba | Medida obtenida (mediana, p95) | Umbral | Pasa | Falla | Bloq. | NA | Evidencia | Fecha | Responsable | Firma |
|---|---|---|---|---|---|---|---|---|---|---|---|
| C-R-01 | Toque a confirmación, con red | | CA-03 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-02 | Toque a confirmación, sin red | | CA-03 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-03 | Latencia de validación | | CA-11 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-04 | Sincronización de 500 eventos | | CA-10 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-05 | Peso y carga de la PWA | | CA-12 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-06 | Batería | | CA-15 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-07 | Datos móviles | | CA-15 | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-08 | Almacenamiento local | | cuota | ☐ | ☐ | ☐ | ☐ | | | | |
| C-R-09 | Escala del libro | | informe | ☐ | ☐ | ☐ | ☐ | | | | |

### 12.11 Hoja de aceptación del piloto

| Criterio | Cumple | No cumple | Riesgo aceptado (acta n.º) | Observaciones |
|---|---|---|---|---|
| CA-01 a CA-05 | ☐ | ☐ | | |
| CA-06 a CA-09 | ☐ | ☐ | | |
| CA-10 a CA-15 | ☐ | ☐ | | |
| CA-16 a CA-20 | ☐ | ☐ | | |

| Rol | Nombre | Fecha | Firma |
|---|---|---|---|
| Responsable de pruebas (QA y seguridad) | | | |
| Responsable técnico | | | |
| Responsable de producto | | | |
| Representante del cliente piloto | | | |

---

<div style="page-break-before: always"></div>

## 13. Trazabilidad

### 13.1 Requisitos y su cobertura

Fuente de cada requisito: `CLAUDE.md` (CL) o `MODELO_REPORTE_ACCESO_SEGURO.md` (MD), con sección.

| Req. | Requisito | Fuente | Pruebas que lo cubren |
|---|---|---|---|
| RQ-01 | Toque de entrada y de salida con emparejamiento | MD 2.7 | C-F-01, C-F-02, C-F-06, C-U-02, C-U-03 |
| RQ-02 | Entrada sin salida genera alerta; cierre automático marcado | MD 2.7, 6 | C-F-03, C-F-04, C-F-05, C-F-08 |
| RQ-03 | Lectura sin red y cola local cifrada | MD 2.7, CL 8 | C-O-01, C-O-02, C-O-12, C-O-13, C-O-20 |
| RQ-04 | Reintentos idempotentes y clave de idempotencia `event_id` | CL 8, MD 4 | C-O-04, C-O-05, C-O-06 |
| RQ-05 | El servidor valida el MAC (CMAC) de la etiqueta y el contador al sincronizar | MD 2.7 | C-B-07, C-B-08, C-B-09, C-S-01, C-S-02, C-S-04, C-S-05 |
| RQ-06 | Firma de dispositivo y rechazo de dispositivos no registrados o revocados | CL 5, MD 2.7 | C-S-14, C-S-15, C-S-16, C-S-27 |
| RQ-07 | Libro de solo inserción, UPDATE y DELETE revocados, trigger | CL 5 | C-S-18, C-F-13 |
| RQ-08 | Hash SHA-256 encadenado calculado en servidor | CL 5, MD 4 | C-S-19, C-S-20, C-S-21, C-S-22, C-R-09 |
| RQ-09 | Modelo de tiempo: ancla, monótono, `boot_id`, calidad, cuarentena | MD 5 | C-O-07, C-O-08, C-O-09, C-O-10, C-O-11, C-O-14 |
| RQ-10 | Kill Switch: revocación y borrado local inmediato | CL 5 | C-S-14, C-S-27, C-O-19 |
| RQ-11 | Aislamiento por tenant con RLS y `tenant_id` del claim firmado | CL 4 | C-S-23, C-F-09, C-F-17 |
| RQ-12 | Alta masiva, asociación de etiqueta a centro y zona, y sustitución | MD 2.7 | C-B-13, C-B-14, C-A-12 |
| RQ-13 | iPhone no lee NFC en web: opciones y nivel inferior | MD 2.7 | C-D-07, C-F-15 |
| RQ-14 | Alternativa al móvil personal | MD 2.7 | C-F-15, C-U-08 |
| RQ-15 | PWA ligera, menos de 5 MB | CL 3 | C-R-05 |
| RQ-16 | Desplazamientos entre centros configurables sin seguimiento continuo | MD 2.7 | C-F-07, C-S-25 |
| RQ-17 | Corregir añadiendo (evento nuevo con autor y motivo) | MD 1 | C-F-13 |
| RQ-18 | Puntuación de confianza, anomalías y cola de revisión | MD 6 | C-S-03, 08, 09, 10, 13, 17, C-O-15 |
| RQ-19 | Mínimo de datos: posición solo en el instante del evento | MD 1 | C-S-25, C-F-07 |
| RQ-20 | Funcionamiento sin red en primer plano para tareas y manuales | CL 8 | C-O-18, C-F-14 |
| RQ-21 | Compatibilidad Android y navegadores con Web NFC | MD 0, 2.7 | C-D-01 a C-D-10 |
| RQ-22 | Distancia, fundas, metal y entorno | MD 2.7 | C-A-01 a C-A-13 |
| RQ-23 | Claves por etiqueta diversificadas y rechazo de etiquetas ajenas | MD 2.7, 3 | C-B-04, C-B-05, C-B-11, C-S-06, C-S-11 |
| RQ-24 | Huella SHA-256 de manuales para detectar alteraciones | CL 5 | C-O-18 |
| RQ-25 | Voz solo de lectura, sin reconocimiento | CL 11 | C-U-15 |

### 13.2 Amenazas y su cobertura (sección 7 del modelo)

| Amenaza del modelo | Nivel del diseño en G4 (MD sección 7) | Pruebas | Detección esperada |
|---|---|---|---|
| Repetición de mensajes | C | C-S-01, C-S-02, C-O-04 | Detecta |
| Clonación de dispositivo o sesión | P | C-S-06, C-S-16, C-S-15 | Detecta (UID); depende de la clave (dispositivo) |
| Contador atrás o con hueco | n/a (sección 6) | C-S-03, C-S-08, C-O-15 | Marca a revisión |
| Fichaje por compañero | P | C-S-09, C-S-17 | Marca a revisión o No detecta |
| Reenvío en vivo | P | C-S-09, C-S-12 | No detecta (relé); Marca (reenvío fuera de la geocerca) |
| Etiqueta arrancada y recolocada | Abierta (G4) | C-S-10, C-S-11, C-B-17, C-A-12 | Marca a revisión o No detecta |
| GPS simulado | P | C-S-13, C-A-13 | Marca (tosco) o No detecta |
| Manipulación del reloj | P | C-O-09, C-O-10, C-O-08 | Marca a revisión |
| Préstamo del dispositivo | P | C-S-17 | No detecta (con sesión propia) |
| Emulador o root | A (PWA) | C-S-26 | No detecta |
| Borrado de eventos | P | C-S-18, C-S-19 | Detecta (rol de app); No detecta recorte de cola sin sello |
| Manipulación por el administrador del cliente | C | C-S-18, C-S-23 | Detecta |
| Manipulación por alguien interno de OpskrOn | A | C-S-19, C-S-20 | Detecta (alteración intermedia); No detecta (recorte sin sello) |
| Dispositivo revocado (Kill Switch) | n/a | C-S-14, C-S-27, C-O-19 | Detecta |
| Manipulación del libro y verificación de la cadena | n/a | C-S-18 a C-S-22 | Detecta |
| Aislamiento entre tenants | n/a (CL 4) | C-S-23, C-F-09 | Detecta |
| Etiqueta impostora y suplantación por URL | no listada | C-S-07, C-B-11 | Marca a revisión |
| Colusión con supervisor y fraude en el alta de trabajadores | P | Fuera del alcance de pruebas técnicas | Auditoría y separación de funciones |

Dos hallazgos de este plan que el modelo no cubre y que conviene decidir antes de implementar: (1) la regla para contadores legítimos que llegan fuera de orden (C-O-15, que choca con la penalización de "hueco o retroceso" de la sección 6 del modelo y se aparta del mínimo de NXP, ver 5.1) y (2) el tratamiento de eventos creados antes de una revocación y sincronizados después (C-O-19).

### 13.3 Cobertura inversa: pruebas sin requisito o amenaza propia

C-B-02, C-B-10, C-B-15 y C-B-16 sirven para decisiones de configuración de la etiqueta (modo SDM, límite de contador). C-D-09 y C-A-08 a C-A-11 dan información de piloto. C-U-09 a C-U-15 cubren accesibilidad, que no figura como requisito explícito en el proyecto y se propone aquí.

---

## 14. Fuentes

Los documentos primarios de NXP (F1, F6, F8, F15 y F16) se leyeron completos el 21-11-2026. Su URL, revisión, páginas y huella SHA-256 constan en `docs/descubrimiento/FUENTES_NXP.md`. Los PDF no se incluyen en el repositorio. Las referencias F2 a F5, F7, F9 y F10 son fuentes secundarias que la lectura de F1 y F6 supera.

| Ref. | Fuente | Uso | Estado |
|---|---|---|---|
| F1 | Hoja técnica NT4H2421Gx (NTAG 424 DNA), NXP, Rev. 3.0, 31-01-2019, doc. 465430, 97 páginas: https://www.nxp.com/docs/en/data-sheet/NT4H2421Gx.pdf | SUN, SDM, T4T, claves, contador, límite, ciclos, derechos de acceso | Leída completa el 21-11-2026. [V] |
| F2 | NXP Community, "Clarification on Padding in SDMReadCtr of NTAG 424 DNA Documentation": https://community.nxp.com/t5/NFC/Clarification-on-Padding-in-SDMReadCtr-of-NTAG-424-DNA/m-p/1835115 | Contador de 24 bits, reinicio al activar SDM, orden de bytes | Extracto de búsqueda. [R] |
| F3 | Misma consulta, otro hilo: https://community.nxp.com/t5/NFC/Clarification-on-Padding-in-SDMReadCtr-of-NTAG-424-DNA/m-p/1826166 | Relleno en PICCData | [R] |
| F4 | NXP Community, "SDMReadCtr Limit NTAG 424": https://community.nxp.com/t5/NFC/SDMReadCtr-Limit-NTAG-424/m-p/1743978 (y https://community.nxp.com/t5/NFC/SDMReadCtr-Limit-NTAG-424/m-p/1745256) | Comportamiento al alcanzar el límite | [R]. Superado por F1 p.35 (§9.3), ya leída. |
| F5 | NXP Community, "Clarification on Padding..." (hilo con mención de ciclos de escritura): https://community.nxp.com/t5/NFC/Clarification-on-Padding-in-SDMReadCtr-of-NTAG-424-DNA/m-p/1835115 | 200.000 ciclos y contador como escritura | [R] |
| F6 | Nota de aplicación AN12196, Rev. 2.0, 04-03-2025, doc. 507220, 59 páginas, "NTAG 424 DNA and NTAG 424 DNA TagTamper features and hints": https://www.nxp.com/docs/en/application-note/AN12196.pdf | Personalización, configuración de SDM, cálculos del servidor, vectores de prueba | Leída completa el 21-11-2026. [V] |
| F7 | NXP Community, "NTAG424 Personalization Example Shows Incorrect Data": https://community.nxp.com:443/t5/NFC/NTAG424-Personalization-Example-Shows-Incorrect-Data/m-p/1706397 | Discrepancias en los ejemplos de AN12196 | [R] |
| F8 | Hoja técnica NT4H2421Tx (NTAG 424 DNA TT, TagTamper), NXP, Rev. 3.0, 31-01-2019, doc. 465530, 102 páginas: https://www.nxp.com/docs/en/data-sheet/NT4H2421Tx.pdf | Variante con lazo antimanipulación, formato del estado | Leída completa el 21-11-2026. [V] |
| F9 | Página de producto NXP: https://www.nxp.com/products/NTAG424DNA y línea de producto https://www.nxp.com/docs/en/product-selector-guide/RFID-ICs-linecard.pdf | Funciones SUN, contador, espejo de UID y CMAC | [R] |
| F10 | Medium (androidcrypto), "Demystify the Secure Dynamic Message with NTAG 424 DNA NFC tags", parte 2: https://medium.com/@androidcrypto/demystify-the-secure-dynamic-message-with-ntag-424-dna-nfc-tags-android-java-part-2-1f8878faa928 | Límite de contador como ajuste, modo cifrado | [R], fuente secundaria |
| F11 | Chrome for Developers, "Interact with NFC devices on Chrome for Android": https://developer.chrome.com/docs/capabilities/nfc (copia en https://web.dev/nfc). Leída completa con curl el 21-11-2026; página con "Last updated 2020-02-12" | Chrome 89, alcance NDEF, HTTPS, gesto, permiso, visibilidad y pantalla, `scan()`, `makeReadOnly()` | [V] |
| F12 | MDN, `NDEFReadingEvent.serialNumber`: https://developer.mozilla.org/docs/Web/API/NDEFReadingEvent/serialNumber y `NDEFReader`: https://developer.mozilla.org/docs/Web/API/NDEFReader | `serialNumber`, estado experimental | [V] por extracto de búsqueda |
| F13 | caniuse, Web NFC: https://caniuse.com/webnfc | Safari iOS no soportado. Samsung Internet no soportado en las versiones listadas del extracto | [V] (iOS); Samsung Internet en discrepancia |
| F14 | web-features, Web NFC: https://web-platform-dx.github.io/web-features-explorer/features/web-nfc | Disponibilidad limitada, Chrome Android desde la versión 100 | [R] por extracto |
| F15 | Nota de aplicación AN10922, "Symmetric key diversifications", NXP, Rev. 2.2, 02-07-2019, 26 páginas: https://www.nxp.com/docs/en/application-note/AN10922.pdf | Diversificación de claves por UID, vector de prueba (p.7 y 8) | Leída completa el 21-11-2026. [V] |
| F16 | Nota de aplicación AN12321, "NTAG 424 DNA (TagTamper) features and hints", modo LRP, NXP, Rev. 1.0, 15-01-2019, 15 páginas: https://www.nxp.com/docs/en/application-note/AN12321.pdf | Autenticación y mensajería en modo LRP. No contiene vectores de SDM | Leída completa el 21-11-2026. [V] |

Acciones de reverificación pendientes antes del piloto: abrir F13 en vivo para el estado actual de Samsung Internet y resolver C-D-08 con un móvil real; probar en banco la compatibilidad de cada lector USB con las secuencias de autenticación, el incremento del contador por toque con cada clase de móvil, si los incrementos consumen ciclos de escritura y si reactivar SDM recupera una etiqueta agotada; y comprobar el comportamiento de Chrome ante una lectura rechazada por contador agotado.
