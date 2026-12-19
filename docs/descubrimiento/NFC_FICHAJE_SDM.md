# Descubrimiento del fichaje con placa y tarjeta NFC (NTAG 424 DNA con SDM)

Fecha: 2026-12-19. Cumple la regla «Descubrimiento antes de construir» (CLAUDE.md, sección 9) para el bloque que añade el fichaje con placa fija de la sede y con tarjeta personal. Marcas: **V** leído en la fuente o ejecutado en esta sesión, **R** fuente secundaria o recordado sin releer, **NV** sin verificar.

## 1. Qué había ya y se reutilizó sin cambios

El bloque no parte de cero. La subetapa 1.3 y el bloque de rondas ya dejaron construido lo más difícil, y esta entrega se apoya en ello en lugar de duplicarlo [V, leído en el repositorio].

| Pieza existente | Dónde | Papel en este bloque |
|---|---|---|
| Verificador SDM en Postgres | `dispositivos.verificar_sdm(tenant, sdm)` | Descifra el PICCData, comprueba el MAC y devuelve el resultado; bloquea la fila de la etiqueta con `for update`. Se usa tal cual. |
| Registro de etiquetas, época y contador | `dispositivos.placa`, `dispositivos.lectura_placa` | La tabla ya guarda estado, época de claves, contador máximo y un registro de lecturas de solo inserción. Se amplía con tipo, persona y revocación. |
| Provisión de claves con diversificación | `dispositivos.borde_provision_claves`, `borde_provision_confirmar`, `supabase/functions/_shared/provision.ts` | El esquema de claves y el alta física de la etiqueta. Se reutilizan. |
| Verificador en TypeScript y oráculo independiente | `supabase/functions/_shared/sdm.ts`, `scripts/sdm_oraculo.py`, `supabase/tests/vectors/sdm_v1.json` | Vectores publicados de NXP y de `sdm-backend`, y una implementación de AES-CMAC distinta, en Python. |
| Libro inmutable y cola cifrada | `ledger.ingerir`, `src/cola` | El evento de fichaje entra en la cadena SHA-256 y viaja por la cola sin red. |
| Política de métodos | `fich.politica`, módulos `metodos_fichaje` y `placas_nfc` | Los métodos `nfc_sdm` y `tarjeta_terminal` ya figuraban entre los permitidos. |

## 2. Licencias leídas y decisión

| Candidato | Licencia (leída del LICENSE) | Decisión |
|---|---|---|
| `nfc-developer/sdm-backend` | MIT [V] | Solo contraste: sus vectores de prueba se usan para comprobar el verificador, sin copiar su código. |
| NXP AN12196 y AN10922 (notas de aplicación) | Documentación técnica [V en `FUENTES_NXP.md`] | Construir: el verificador y la diversificación son implementación propia a partir de la especificación. El vector `sun1` de AN12196 (UID 04de5f1eacc040, contador 61, PICCData `ef963ff7…`, MAC `94eed9ee65337086`) está en los vectores del repositorio y lo pasan el verificador de TypeScript, el de PL/pgSQL y el simulador. |
| `ntag424` (npm) | AGPL-3.0 [R] | No se incorpora ni se estudia su código. Se descarta. |
| `ntag424-pcsc` | MIT [R] | Adoptable para la herramienta de provisión con lector USB que hará el propietario; este bloque no la necesita porque la provisión se ejercita con una placa simulada. Actualizado el 19-12-2026: no se leyó ni se adoptó; la herramienta se construyó (sección 7). |
| Plugin NFC de Capgo | MPL-2.0 [R] | Se usa sin modificar en la app nativa (lectura de etiquetas y número de serie). Sin cambios en este bloque. |
| `GoogleChrome/web-nfc` | Apache-2.0 [R] | Solo estudiado para el comportamiento de `NDEFReader` (el evento `reading` entrega `serialNumber` y los registros). La capa `src/plataforma/nfc.ts` es propia. |

Decisión global: **construir** la lógica de fichaje sobre el verificador existente, **adaptar** el simulador de etiquetas a partir de la nota de NXP y **adoptar** únicamente las librerías ya admitidas. Ningún código AGPL, GPL ni BSL entra en el repositorio.

## 3. Esquema de claves (ops-sdm-v1)

Una clave maestra AES-128 por cliente, guardada envuelta en `secure.clave_maestra_sdm` y abierta solo con una clave de envoltura (KEK) que el servicio de borde fija en la transacción. Ningún rol de aplicación puede leerla. De ella se derivan, con el CMAC de la nota AN10922 sobre el UID y una etiqueta de dominio:

* `k_meta`, común a todas las etiquetas de un cliente: `AN10922(maestra, 'OPS-SDM-META1')`. Descifra el PICCData.
* `k_placa(uid, época, n)`: `AN10922(maestra, uid ‖ época (4 bytes, big endian) ‖ n ‖ 'OPS-SDM')`. Es la clave de archivo con la que se calcula el MAC por lectura. Cambiar la época (por reprovisión) invalida las lecturas de la época anterior.

Por tanto la clave de una etiqueta no sirve para otra etiqueta ni para otro cliente, y un teléfono o una tableta nunca ven una clave. La lectura lleva el PICCData cifrado (indicador, UID de 7 bytes, contador de lectura de 3 bytes y relleno aleatorio) y un MAC truncado; el servidor descifra, deriva la clave de esa etiqueta y compara.

## 4. Cómo se comprueba cada propiedad

* **Autenticidad.** MAC por lectura verificado en Postgres. Se probaron la alteración de cada dígito del mensaje, otra época, otro UID, otra clave maestra y otro cliente [V, `scripts/nfc-simulador.test.mjs` y `27_fichaje_nfc.test.sql`].
* **Anti repetición.** El contador de la etiqueta es monótono. Una lectura con un contador ya usado en la misma época no entra en el libro: queda retenida en `fich.nfc_retenido`, enlazada a la lectura original, anotada en la cadena de rechazos y pendiente de revisión por una persona administradora distinta. No se borra nunca.
* **Anti clonado.** Una etiqueta clonada que emite contadores ya vistos choca con el mismo mecanismo. Un contador por debajo del máximo pero nunca visto se admite con el aviso `contador_fuera_de_orden` (es lo que pasa al sincronizar lecturas hechas sin red en otro orden); un salto de más de 50 genera el aviso `salto_de_contador` y una alerta.
* **Sin red.** La lectura viaja dentro del evento, cifrada en la cola. El servidor valida el MAC y el contador al sincronizar. El contador solo se consume cuando el libro acepta el evento.
* **Mapeo de tarjeta a persona sin red.** La URL de la tarjeta lleva el identificador de la etiqueta, que no es de confianza: la tableta lo usa solo para saber a qué persona anunciar, y el servidor decide con el UID que va dentro del PICCData. Una tarjeta presentada con el identificador de otra persona se rechaza con `tarjeta_de_otra_persona`.

## 5. Qué se comprobó y con qué

* Vectores: AN12196 `sun1`, los de `sdm-backend` y 120 mensajes generados contrastados con el oráculo de Python en cada ejecución [V].
* Base de datos: 194 comprobaciones pgTAP en `27_fichaje_nfc.test.sql`, con aislamiento entre dos clientes y rechazos por etiqueta revocada, contador repetido, MAC inválido, etiqueta de otra sede y de otro cliente [V].
* Navegador: recorrido `scripts/e2e-nfc/recorrido.mjs` con Chromium real, la app, PostgREST real y la base real; etiquetas simuladas a nivel de protocolo y un doble de `NDEFReader` [V, 68 comprobaciones].
* Límites de esta verificación, para quien consulte: la función de borde `fichaje-nfc` se ejecutó con su misma lógica en el servidor simulado del recorrido, no bajo Deno; el chip físico, la provisión por APDU con un lector y el lector NFC del navegador en un Android real quedan fuera de este entorno. Son comprobaciones del proyecto de hardware, que decide y paga el propietario.

## 6. Qué sigue abierto

* Retención y uso de `fich.nfc_retenido` frente al derecho de supresión: lo decide el abogado en la ronda de consultas posterior a la construcción.
* Umbral del salto de contador (50) y antigüedad máxima de una lectura (12 horas): son constantes de la función `fich.fichar_interno`; moverlas a la política de cada cliente es trabajo pendiente del equipo.

## 7. Herramienta de provisión con lector PC/SC (19-12-2026)

Cumple la regla «Descubrimiento antes de construir» para el adaptador que faltaba entre `provision.ts` y un lector USB real. El propietario ordenó construirlo y verificarlo sin esperar al hardware, a nivel de protocolo. Está en `scripts/nfc/provision/`, con su guía de uso para quien instala en `scripts/nfc/provision/LEEME.md` y sus pruebas en `scripts/nfc-provision.test.mjs`. Decisión registrada como D-NFC-09 en `docs/REGISTRO_DE_DECISIONES.md`.

### 7.1 Qué había ya y se reutilizó

Se reutilizó sin cambios la derivación de claves y el verificador de `supabase/functions/_shared/sdm.ts` (`kMeta`, `kPlaca`, CMAC de RFC 4493, `verificarMensaje`), el diseño de la provisión de `supabase/functions/_shared/provision.ts` (cinco claves, reanudación por clave, clave 0 la última, confirmación con el verificador), el simulador de mensajes `scripts/nfc/simulador.mjs`, el oráculo de Python `scripts/sdm_oraculo.py` con su contraste `scripts/nfc/contraste.py`, y el analizador de URL de la app `src/fichaje/nfc.ts`, que se usa en las pruebas para comprobar que lo que se graba lo entiende el teléfono [V, leído y ejecutado].

### 7.2 Candidatos y licencias leídas

| Candidato | Licencia | Decisión |
|---|---|---|
| `@pokusew/pcsclite` 0.6.0 (npm) | ISC, `LICENSE.md` leído: Copyright 2016 Martin Endler y 2013 Santiago Gimeno [V] | **Adoptar** como dependencia, instalada aparte en `scripts/nfc/provision/package.json` para que el proyecto principal no dependa de un compilador. Es el enlace nativo con pcsc-lite en Linux y macOS y con el servicio de tarjetas de Windows. |
| `nfc-pcsc` 0.8.1 (npm) | MIT, `LICENSE.md` leído [V] | Solo estudiado: su uso de `connect` (modo compartido y protocolo por defecto). No se adopta: es una capa de más alto nivel con detección de tipos de tarjeta y lectura del UID por pseudoorden que esta herramienta no necesita. |
| `pcsclite` 1.0.1 (npm, Santiago Gimeno) | ISC, `LICENSE` leído [V] | Descartado: `@pokusew/pcsclite` es su continuación mantenida. |
| Crate `ntag424` 0.1.1 (Jannik Schürg, Codeberg) | `MIT OR Apache-2.0` en `Cargo.toml` y en las cabeceras SPDX de cada archivo; el paquete de crates.io no trae archivo LICENSE [R] | **Estudiar, no incorporar**: es Rust y es un proyecto joven. Se leyeron su secuencia de provisión, su codificación de ajustes y las pruebas de su batería, que reproducen los ejemplos numéricos de AN12196 y capturas de hardware real. De ahí salen los vectores de las pruebas y la confirmación de tres convenciones que la hoja técnica deja ambiguas (ver 7.4). No se copió código. |
| `react-native-ntag-424` 1.0.2 (npm, Justin Moroz) | MIT, `LICENSE` leído: Copyright 2024 Justin Moroz [V] | Solo estudiado, sin copiar: confirma el orden de bytes de ChangeKey, el CRC32 sin inversión final, el relleno que siempre añade un byte y los índices impares del MAC truncado. Su contador de órdenes sube también en la autenticación y en cualquier orden en claro, y eso no se imita. |
| `ntag424-pcsc` (`lucia-malickova/ntag424-pcsc`, GitHub) | MIT según los metadatos de GitHub [R]; el repositorio no es accesible desde esta sesión y no hay paquete con ese nombre en npm | No leído, no adoptado. El catálogo lo daba por adoptable sin haberlo leído (NV): queda corregido. |
| `ntag424-tt-dna-node` 1.0.3 (npm) | Declara MIT en `package.json` pero el paquete no trae archivo LICENSE [R] | No leído. |
| `AndroidCrypto/Ntag424SdmFeature`, `johnnyb/ntag424-java`, `lnbits/boltcards` (GitHub) | MIT según los metadatos de GitHub [R]; repositorios no accesibles | No leídos. |
| `pyscard` 2.3.2 (PyPI) | LGPL-2.1, `LICENSE` leído [V] | Descartado: la herramienta es de Node, igual que el simulador y el verificador. LGPL solo valdría como dependencia sin modificar. |
| `ntag424` (npm) y `nikeee/node-ntag424` | AGPL-3.0 [V, ya anotado en el catálogo] | Descartados sin leer su código. |
| `Play2BReal/ntag424-applet` | GPL-3.0 según GitHub [R] | Descartado sin leer. |
| pcsc-lite y `pcscd` (paquetes del sistema) | BSD-3-clause en el archivo de copyright de Debian [V] | No se incorporan: son el servicio del sistema operativo con el que habla el lector. |
| `vsmartcard-vpcd` (paquete de Debian, lector virtual para pcscd) | GPL-2.0 o posterior en el archivo de copyright de Debian [V] | **Solo como programa externo de prueba** en la máquina del equipo. No se enlaza, no se copia y no se distribuye. La parte propia, `puente-vpcd.mjs`, implementa el protocolo de dos bytes de longitud y datos que se observó con una conexión de prueba, sin código de vsmartcard. Las pruebas con ese lector son opcionales. |

### 7.3 Decisión

**Construir** el protocolo de la NTAG 424 DNA (canal seguro EV2, órdenes y ajustes) y la herramienta, porque la hoja técnica NT4H2421Gx y la nota AN12196 lo describen por completo y porque ninguna implementación permisiva leída es de Node con una licencia leída en archivo. **Adoptar** `@pokusew/pcsclite` para hablar con el lector. **Adaptar** el diseño de `provision.ts` (que cambiaba las claves por ranura probando la nueva y la anterior) a la realidad del chip: en la etiqueta real solo la clave 0 autoriza el cambio de las demás y el cambio de la clave 0 cierra la sesión, así que la reanudación se apoya en la versión de cada clave (`GetKeyVersion`) y no en autenticarse con cada ranura. No entra ningún código AGPL, GPL ni BSL en el repositorio.

### 7.4 Cómo funciona y qué convenciones se tomaron

La herramienta es una línea de órdenes de Node (`detectar`, `provisionar`, `verificar`) sobre una capa de tarjeta abstracta (`transmitir(apdu)`), con dos implementaciones: el lector PC/SC real y una etiqueta simulada a nivel de APDU. La clave maestra se lee de la variable `OPS_SDM_MAESTRA`, se rechaza si es de ensayo y no se imprime nunca. La secuencia es: seleccionar la aplicación NDEF y leer la versión, autenticarse con la clave 0 de partida (de fábrica, o la de la época anterior con `--epoca-anterior`), probar la clave 0 nueva si la de partida no abre (la etiqueta ya está hecha) y detenerse si ninguna abre, cambiar las claves 4, 3, 2 y 1 saltando las que ya llevan la versión nueva, escribir la URL y configurar SDM, cambiar la clave 0 la última y verificar. La verificación se abre con la clave nueva, lee ajustes, versiones y UID, y después lee el fichero NDEF sin autenticar y valida el mensaje con el verificador del servidor. La versión de clave grabada es la época, de 1 a 255; la de fábrica es 0.

La configuración del fichero NDEF es: lectura libre, escritura solo con la clave 0, comunicación en claro, SDM con PICCData cifrado por la clave 1 (UID y contador, ASCII) y MAC por la clave 2 sobre una entrada vacía, que es exactamente lo que verifica `verificarMensaje` y lo que reproduce el vector `sun1` de AN12196.

Convenciones que la hoja técnica deja abiertas y que se tomaron de trazas publicadas, con su marca: el CRC32 de ChangeKey no lleva inversión final y se escribe con el byte menos significativo primero [R, vector 789DFADC de AN12196 vía el paquete `ntag424`]; el relleno de las órdenes cifradas añade siempre al menos un byte, también con datos múltiplos de 16 [R, vector de 128 bytes de AN12196]; el MAC truncado conserva los bytes de índice impar [V, ya usado por el verificador]; la orden de autenticación lleva `LenCap` a cero [R, capturas de hardware]; cambiar la clave 0 no devuelve MAC y cierra la sesión [R]; dentro de una sesión, las órdenes nativas suben el contador de órdenes también en claro, y las ISO no [R, deducido del código del paquete `ntag424`, no de una captura de la secuencia completa].

### 7.5 Qué se comprobó y con qué

* **Vectores publicados** (R, vía el paquete `ntag424`): dos autenticaciones de AN12196 y dos capturas de hardware real (APDU de la segunda parte, TI y claves de sesión byte a byte), MAC de GetFileSettings en dos capturas reales con la respuesta que la etiqueta aceptó, GetCardUID de AN12196 (MAC de la orden, MAC y descifrado de la respuesta), WriteData cifrado, la escritura NDEF de 144 bytes cifrados, las dos órdenes ChangeKey (clave 2 con XOR y CRC, y clave 0 sin MAC) con su APDU completa, el CRC32 y las tres tramas de GetVersion.
* **Oráculo independiente en Python** (`contraste_ev2.py`, sobre `cryptography` y zlib): 200 casos aleatorios de claves de sesión, segunda parte de la autenticación, MAC de orden y de respuesta, cifrado, ChangeKey con y sin XOR, ChangeFileSettings, CRC32 y ajustes SDM, y los mensajes que emite la etiqueta provisionada contra `scripts/nfc/contraste.py`.
* **Etiqueta simulada** a nivel de APDU, escrita aparte del lado del lector: alta completa con comprobación de claves, versiones, ajustes y contenido; repetición sobre una etiqueta hecha (no cambia nada salvo el contador de lectura); reprovisión de la época 1 a la 2; cortes en cada una de las 31 órdenes de un alta, con la orden sin aplicar y aplicada (62 cortes), cada uno seguido de una reanudación que termina bien; dobles cortes; claves erróneas (dos intentos y nada tocado); etiqueta de otro tipo; MAC de respuesta alterado; error de la etiqueta traducido; dos etiquetas a la vez; contador sin avanzar; lector ausente; y el programa completo por todas sus vías de salida, sin que la clave maestra ni las claves derivadas aparezcan en la salida, los errores ni el registro.
* **Capa PC/SC real** con `pcscd`, el controlador de lector virtual y el enlace nativo: alta, retirada a mitad y reanudación. Encontró dos defectos que la biblioteca falsa no había mostrado, ya corregidos: el enlace nativo no vuelve a conectar si cree que ya lo está, y sin servicio PC/SC se queda en un bucle que acapara el proceso, por lo que la herramienta comprueba el servicio antes en un proceso aparte con límite de tiempo.
* **Mutantes**: se rompió a propósito el código en 23 puntos (CRC con inversión, relleno, truncado del MAC, vector de sesión, IV, no saltar claves ya cambiadas, no comprobar el UID, no cambiar la clave 0, no verificar el MAC de la respuesta, claves de SDM intercambiadas, derechos de escritura, SDM sin activar, desplazamiento, registro sin lista de campos, claves de ensayo, conexión a medias, reintentos y otros) y la batería detectó los 23. Uno de ellos (no exigir que el contador de verificación avance) sobrevivió a la primera batería y obligó a añadir la prueba del contador a cero [V, ejecutado el 19-12-2026].

### 7.6 Lo que no se comprobó y lo que puede fallar con el chip real

Nada de esto se probó con una NTAG 424 DNA ni con un lector físico. Cada punto indica la señal que lo delataría en la primera etiqueta y cómo se corrige.

1. **Contador de órdenes con escritura en claro.** La herramienta escribe el fichero NDEF con WriteData en claro dentro de la sesión y sube el contador de órdenes (convención del paquete `ntag424`). Si el chip no lo sube, la orden siguiente (ChangeFileSettings) fallará con 911E. Corrección prevista: escribir el NDEF antes de autenticar, que es posible porque en una etiqueta de fábrica la escritura es libre.
2. **`SDMCtrRet` a Fh con el contador dentro de PICCData cifrado.** No hay vector publicado de esta combinación. Si el chip la rechaza, ChangeFileSettings responde 919E o 917E. Corrección: poner `SDMCtrRet` con la clave 1, como en la tabla de ajustes de AN12196 §5.9 [R, vía el paquete `ntag424`].
3. **Derechos del fichero NDEF `00 EF`** (ReadWrite y Change con la clave 0, Read libre, Write sin acceso), copiados de la configuración del paquete `ntag424` [R]. Si el chip no los acepta, mismo síntoma que el punto 2.
4. **Lector.** Que el ACR1552U y el µFR Nano transmitan las APDU sin filtrarlas es la prueba de aceptación de la sección C.2 de la guía de instalación; esta herramienta es el primer uso real de esa prueba. D-Logic anuncia un SDK propio: si el µFR Nano no se presenta como lector PC/SC, hace falta otra implementación de `Tarjeta` con su SDK, cuya licencia no se ha leído (NV). Los nombres reales de los lectores PC/SC (para `--lector`) también son NV.
5. **Intentos fallidos de autenticación.** El chip lleva un contador de autenticaciones fallidas con un límite cuyo valor no se conoce (NV). La herramienta hace como mucho dos intentos rechazados por etiqueta y orden, y se detiene con un mensaje claro.
6. **Respuesta vacía de un lector que pierde la etiqueta.** Algunos lectores devuelven una respuesta vacía en lugar de un error. Se trata igual que una retirada. Se vio con el lector virtual; con uno real puede ser distinto.
7. **Lectura de 256 bytes con una sola orden ISO.** Se asume que el lector admite una respuesta de 256 bytes (Le a cero). Si no, la lectura de verificación falla con un mensaje de lectura y hay que partirla.
8. **No se hace**: UID aleatorio y modo LRP (irreversibles, decisión aparte), comprobación de la firma de originalidad, actualización del contenedor de capacidades.
9. **Dónde vive la clave maestra durante la provisión.** El diseño de producción (`provision.ts`) pide al servidor las claves de cada etiqueta y la maestra no sale de él. El modo local de esta herramienta la lee del entorno del ordenador de provisión, como pidió el propietario. Quién la entrega y por qué canal es una decisión suya pendiente. La sustitución por una fuente que pide las claves al servidor se construyó el 19-12-2026 como modo remoto (sección 8): con él, la clave maestra del cliente no pasa por ningún ordenador de provisión.

## 8. Provisión remota (19-12-2026, D-109)

Esta sección es la nota de descubrimiento previa a construir el modo remoto de la herramienta de provisión: el instalador de cualquier país prepara las etiquetas con su lector y su ordenador, y el servidor le da las claves de cada etiqueta sin que la clave maestra del cliente salga de él. La motivó que OpskrOn vende también en Colombia y no enviará hardware al extranjero por su coste, y que la clave maestra no debe entregarse a ningún ordenador de provisión.

### 8.1 Qué había ya y se reutilizó

| Existente | Uso |
|---|---|
| `dispositivos.k_placa`, `k_meta`, `maestra`, `asegurar_maestra`, `importar_maestra` y la clave de envoltura `ops.kek_sdm` (migración 20261201000100) | La derivación ops-sdm-v1 y la clave maestra envuelta por empresa. No se tocó. |
| `dispositivos.verificar_sdm` | El servidor comprueba con él el mensaje que emite la etiqueta antes de activarla. |
| `dispositivos.borde_provision_claves` y `borde_provision_confirmar` (1.3) | La ruta anterior: entrega las diez claves de una vez a un administrador con segundo factor, sin límite de ritmo ni concesión. Se deja como está y se anota su retirada como pendiente. |
| `fich.borde_registrar_etiqueta` (20270120000100) | Su alta se extrajo a una función núcleo (`fich.registrar_etiqueta_nucleo`) que ahora comparten las dos rutas. Sus tres comprobaciones previas no cambiaron. |
| `ledger.registrar_auditoria` y `ledger.seudonimo_autor` | La cadena de auditoría y la seudonimización de quien actúa. |
| `acceso.factores_de`, `acceso.sesion_id` y el rol `ops_borde` | El segundo factor de la sesión y el rol de confianza que ya usa `fichaje-nfc`. |
| La función de borde `fichaje-nfc` | Ahora atiende también `/provision/*`. |
| `scripts/nfc/provision/` (sección 7) | La secuencia de provisión, la etiqueta simulada y el registro sin claves. El modo remoto añade la fuente de claves y el cliente del servidor. |

### 8.2 Candidatos y decisión

* **Supabase Auth con segundo factor** (el de la plataforma): se adopta para la identidad y la sesión del instalador. No se escribe un sistema de sesión propio.
* **Un rol nuevo de instalador en `core.rol`**: se descartó. Habría obligado a tocar las políticas de todas las tablas que enumeran roles. Se construyó en su lugar una habilitación temporal por cuenta (`dispositivos.habilitacion_instalador`), con caducidad y revocación, que además permite dar el permiso solo por el tiempo de una instalación.
* **Servicios de gestión de claves en la nube o módulos de seguridad físicos**: no se evaluaron para esto [NV]. La clave maestra por empresa ya está envuelta con una clave que solo existe en el entorno de la función de borde, y el requisito es que no salga de ahí. Un módulo de seguridad dedicado sería una mejora posterior y no cambia la interfaz entre herramienta y servidor.
* **Servicios comerciales de personalización de etiquetas** (los que graban claves y direcciones antes de enviar las etiquetas): no se leyeron sus condiciones [NV]. No resuelven el caso de partida, que es no enviar hardware.

Decisión: **construir** el protocolo y las tablas con piezas del propio repositorio. No se incorpora código de terceros ni dependencias nuevas. La licencia de lo ya usado es la de la sección 2.

### 8.3 Protocolo

1. La herramienta inicia sesión (contraseña y segundo factor de la plataforma) y lee el UID de la etiqueta apoyada.
2. `POST /provision/solicitar` con el UID y el destino (placa de una sede o tarjeta de una persona). El servidor comprueba cuenta, rol o habilitación, segundo factor reciente, módulo contratado y límites; registra la etiqueta en provisión; decide la época y la dirección; y devuelve una concesión de diez minutos atada a la cuenta, a la sesión y al UID, con los ajustes que hay que grabar. No lleva claves.
3. `POST /provision/claves` por etapa («anteriores» solo al reprovisionar, «nuevas»). El servidor comprueba que la concesión es de esa cuenta y esa sesión, que no caducó y que el UID coincide, entrega las cinco claves y marca la etapa como entregada. No hay segunda entrega.
4. La herramienta graba, y `POST /provision/verificar` comprueba el mensaje de la etiqueta con las claves nuevas sin activarla. `POST /provision/cerrar` la activa. `POST /provision/anular` cierra la concesión si algo falla.
5. Todo rechazo queda en una tabla de solo inserción y el primero de cada ráfaga también en la cadena de auditoría. Ninguna clave se guarda en ninguna tabla ni en la auditoría.

### 8.4 Qué se comprobó y con qué

Los números figuran en D-109. Se comprobó con pgTAP contra la base real (reglas, aislamiento entre dos empresas, inmutabilidad y ausencia de claves en cualquier tabla), con pruebas de la función de borde y de la herramienta contra un doble del servidor, y con un recorrido que usa la herramienta real, la base real con todas las migraciones y la lógica de `fichaje-nfc` en un servidor local, sobre etiquetas simuladas a nivel de órdenes del chip.

### 8.5 Lo que no se comprobó

* Ninguna NTAG 424 DNA ni lector físico: todo lo de la sección 7.6 sigue vigente.
* La función de borde ejecutada bajo Deno en Supabase con una sesión real de Auth. Los recorridos usan un Auth simulado y la misma lógica ejecutada en Node.
* El comportamiento de los límites con volumen real y la pregunta de contraseña en una terminal interactiva real.
* No hubo revisión independiente del diseño.
* El dominio grabado en las etiquetas: mientras no se defina `OPS_NFC_URL_BASE` el servidor usa la dirección de ensayo, que no abre ninguna página. Qué dominio se graba es una decisión del propietario y no se debe grabar ninguna etiqueta de producción sin fijarla.
