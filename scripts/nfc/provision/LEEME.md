# Herramienta de provisión de etiquetas NTAG 424 DNA

Esta carpeta contiene el programa que prepara una placa o una tarjeta NFC para fichar con OpskrOn. Preparar una etiqueta significa dos cosas: grabarle las cinco claves propias de esa etiqueta, que salen de la clave maestra del cliente, y activar el mensaje que cambia en cada toque y que el servidor sabe comprobar. Una etiqueta sin preparar no ficha. Una etiqueta preparada con las claves de otro cliente tampoco.

Lo escribe y lo mantiene el equipo de OpskrOn. Quien instala no necesita saber de criptografía: necesita un ordenador, un lector USB, las etiquetas y la clave maestra del cliente. Esta guía explica qué hacer y qué significa cada mensaje.

## Lo que está comprobado y lo que no

El programa se probó de tres maneras y las tres sin una etiqueta física ni un lector físico:

1. Contra los ejemplos numéricos publicados por NXP en la nota AN12196 y contra capturas de hardware real que figuran en pruebas de terceros. Coinciden byte a byte.
2. Contra una etiqueta simulada que habla el mismo protocolo que el chip, incluidos los cortes en cada una de sus órdenes, las claves erróneas y las etiquetas ajenas.
3. Contra el servicio de tarjetas inteligentes de Linux (pcscd) con un lector virtual, que ejercita la misma capa que usará el lector USB.

No se probó con un ACS ACR1552U ni con un D-Logic µFR Nano, ni con una NTAG 424 DNA de verdad. La primera etiqueta real es, por tanto, la primera prueba de la parte que depende del hardware. Por eso las instrucciones empiezan con etiquetas de ensayo que se pueden destruir, y por eso este documento no promete nada de lo que dependa del chip real. La lista exacta de lo no comprobado está en la sección 7.6 de `docs/descubrimiento/NFC_FICHAJE_SDM.md`.

## Qué necesitas

| Cosa | Detalle |
|---|---|
| Ordenador de uso exclusivo | Con disco cifrado. Es el único sitio donde existirá la clave maestra del cliente mientras trabajas. Windows, macOS o Linux. |
| Node.js 22 o posterior | Se comprueba con `node --version`. |
| Lector USB con PC/SC | Los candidatos son el ACS ACR1552U y el D-Logic µFR Nano. Cada fabricante da su controlador. En Linux se instala además `pcscd`. |
| Etiquetas NTAG 424 DNA de fábrica | Las claves de fábrica son las cinco a cero. No pidas al proveedor que las cambie (decisión D-078). |
| La clave maestra del cliente | 32 cifras hexadecimales. Quién la entrega y por qué canal es una decisión pendiente del propietario. No se escribe en un chat ni en un correo. |
| El repositorio de OpskrOn | Con sus dependencias instaladas (`npm ci` en la carpeta principal). |

## Instalación, una sola vez

1. En una terminal, entra en esta carpeta: `cd scripts/nfc/provision`.
2. Instala la biblioteca de lectores con `npm install`. Es un módulo que se compila en tu ordenador, así que necesita un compilador de C++. En Linux, antes: `sudo apt install pcscd libpcsclite-dev build-essential`. En Windows hacen falta las herramientas de compilación de Visual Studio. En macOS, las Xcode Command Line Tools.
3. Conecta el lector y comprueba que el sistema lo ve. Desde la carpeta principal del repositorio:

```
node scripts/nfc/provision/aprovisionar.mjs detectar
```

Debe decir «Lectores encontrados» y listar el tuyo. Si dice que no hay ningún lector, mira la tabla de problemas más abajo. Si apoyas una etiqueta, `detectar` añade su UID y el tipo de circuito, y no le cambia nada.

Un lector como el ACR1552U aparece con dos nombres, uno para las tarjetas sin contacto (PICC) y otro para la ranura SAM. El programa descarta la SAM solo. Si el sistema muestra varios lectores y no sabe cuál usar, te lo dice y añades `--lector "parte del nombre"` a cada orden.

## Practicar sin hardware

Antes de tocar una etiqueta de verdad, practica con una simulada. No necesita lector ni clave:

```
node scripts/nfc/provision/aprovisionar.mjs provisionar --simulado
```

Verás cada paso y el resultado «PROVISIONADA y verificada». Para ver cómo se comporta el programa cuando algo falla, añade un escenario:

| Escenario | Lo que simula |
|---|---|
| `--simular sin-lector` | No hay ningún lector conectado |
| `--simular sin-etiqueta` | Hay lector, pero nadie apoya una etiqueta |
| `--simular no-ntag` | La etiqueta apoyada no es una NTAG 424 DNA |
| `--simular otras-claves` | La etiqueta ya está preparada con las claves de otro cliente |
| `--simular ya-provisionada` | La etiqueta ya está preparada con las claves de este cliente |
| `--simular retirada` | La etiqueta se aparta a mitad y se vuelve a apoyar |

En modo simulado se usa una clave maestra de ensayo pública. Nada de lo que hagas en ese modo sirve para etiquetas reales.

## Preparar una etiqueta real

### Antes de empezar

1. Reserva dos etiquetas de ensayo del lote que puedas destruir. La primera vez, y cada vez que cambies de lector, prepara primero esas dos y comprueba que se verifican. Una etiqueta de producción no se prepara hasta que las dos de ensayo hayan pasado.
2. Decide la dirección que se grabará, por ejemplo `https://placa.cliente.example/n`. Es la que abrirá el teléfono. Va con `https://`, sin barra final y sin parámetros. Hasta que exista el dominio definitivo se usa la de ensayo, `https://placa.opskron.invalid/n`, que no abre ninguna página y el programa avisa de ello.
3. Decide la época de las claves. Para una etiqueta nueva es la `1`. Subirla invalida las lecturas anteriores de esa etiqueta, y solo se hace al reprovisionar.
4. Entrega la clave maestra al programa por el entorno, sin escribirla en la línea de órdenes y sin que quede en el historial de la terminal.

En Linux y macOS:

```
read -rs OPS_SDM_MAESTRA && export OPS_SDM_MAESTRA
```

Escribe o pega la clave (no se ve en pantalla) y pulsa Intro. En Windows (PowerShell):

```
$s = Read-Host "Clave maestra" -AsSecureString
$env:OPS_SDM_MAESTRA = [System.Net.NetworkCredential]::new("", $s).Password
```

La variable vive solo en esa terminal. Al cerrarla desaparece. El programa rechaza una clave de ensayo (todo ceros, un solo byte repetido o la clave de ejemplo de una nota técnica) cuando trabajas con etiquetas reales.

### Una etiqueta

```
node scripts/nfc/provision/aprovisionar.mjs provisionar --base https://placa.cliente.example/n --lote LOTE-1 --operario "tu nombre"
```

El programa te pide apoyar la etiqueta, espera hasta 60 segundos y hace, en este orden: reconocer la etiqueta, abrirla con la clave de fábrica, cambiar las claves 4, 3, 2 y 1, escribir la dirección y activar el mensaje dinámico, y cambiar la clave 0 la última. Después comprueba todo. Se abre con la clave nueva, lee los ajustes y las versiones de las cinco claves, comprueba el UID, y lee el fichero de la etiqueta como lo haría un teléfono para pedir al verificador del servidor que valide el mensaje. Solo si todo coincide dice **PROVISIONADA y verificada**.

La lectura de verificación gasta la lectura número 1 del contador de la etiqueta. Es normal: el primer fichaje real tendrá un contador mayor.

No muevas la etiqueta mientras el programa trabaja y no la retires hasta ver el resultado.

### Varias etiquetas seguidas

```
node scripts/nfc/provision/aprovisionar.mjs provisionar --base https://placa.cliente.example/n --cuantas 20 --lote LOTE-1
```

Después de cada etiqueta, el programa te pide retirarla y apoyar la siguiente. Si una falla, se detiene y dice cuántas había terminado. La clave maestra se pide una sola vez, al principio. `--ref` (el identificador de la etiqueta en la ruta de la URL) solo se usa con una etiqueta; las tarjetas personales lo necesitan para que la tableta anuncie a la persona sin red.

### Reprovisionar una etiqueta que ya tenía otras claves del mismo cliente

Si la etiqueta se preparó con la época 1 y quieres pasarla a la 2:

```
node scripts/nfc/provision/aprovisionar.mjs provisionar --base https://placa.cliente.example/n --epoca 2 --epoca-anterior 1
```

Las lecturas con las claves de la época 1 dejan de valer. Anota antes en la consola que esa etiqueta pasa a la época 2.

### Comprobar una etiqueta ya preparada

```
node scripts/nfc/provision/aprovisionar.mjs verificar --epoca 1
```

Lee la etiqueta como un teléfono y dice si el servidor aceptaría su mensaje. No la modifica, pero sube su contador en uno.

## Si algo falla

Cada mensaje de error empieza con un código entre paréntesis. El programa termina con un número de salida que distingue el tipo de problema (0 correcto, 1 uso o entorno, 2 etiqueta, 3 lector, 4 etiqueta retirada o ausente, 5 respuesta inesperada o verificación fallida).

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| No hay ningún lector conectado (`sin_lector`) | El sistema no ve el lector. | Conéctalo, espera unos segundos, prueba otro puerto USB y ejecuta `detectar`. En Windows comprueba el controlador del fabricante. |
| No se encuentra el servicio de tarjetas inteligentes (`pcsc_no_disponible`) | Falta o está parado el servicio PC/SC. | Linux: instala y arranca `pcscd`. Windows: arranca el servicio «Tarjeta inteligente». |
| Falta la biblioteca de lectores PC/SC (`pcsc_sin_biblioteca`) | No hiciste `npm install` en esta carpeta, o no compiló. | Repite la instalación y revisa los requisitos de compilación. |
| Otro programa está usando el lector (`lector_en_uso`) | Otra aplicación de tarjetas tiene cogido el lector. | Ciérrala (gestores de DNI, de tarjetas) y repite. |
| No se apoyó ninguna etiqueta en 60 segundos (`sin_etiqueta`) | No se detectó etiqueta. | Apóyala centrada en el lector. Una funda gruesa o una placa pegada a metal pueden impedir la lectura. Si hace falta más tiempo, añade `--espera 120`. |
| La etiqueta se apartó del lector (`etiqueta_retirada`) | Se movió o dejó de responder a mitad. | El programa espera a que la apoyes otra vez y continúa donde se quedó, hasta tres veces. Lo ya grabado se conserva. |
| La etiqueta apoyada no es una NTAG 424 DNA (`no_es_ntag424`) | Es otro tipo de etiqueta, por ejemplo una NTAG213. | Usa una del lote correcto. No se toca nada. |
| La etiqueta ya está provisionada con otras claves (`claves_desconocidas`) | No se abre con la clave de fábrica ni con las de esta clave maestra y época. | No insistas. Puede ser de otro cliente, de otra época (pásala con `--epoca-anterior`) o venir ya preparada por el proveedor. El programa solo hace dos intentos para no agotar los de la etiqueta. |
| Había más de una etiqueta cerca del lector (`uid_distinto`) | Dos etiquetas a la vez. | Aparta las demás y repite. |
| La clave N lleva una versión inesperada (`version_de_clave_inesperada`) | La etiqueta tiene una mezcla de claves que no corresponde a ninguna época conocida. | No sigas con ella. Apártala y avisa al equipo. |
| La respuesta no trae un MAC válido (`mac_de_respuesta_no_valido`) | La etiqueta contestó algo que no se puede comprobar. | Repite una vez. Si persiste, la etiqueta o el lector no son de fiar: apártalos. |
| La etiqueta rechazó «…»: … (`estado_XXXX`) | La etiqueta devolvió un código de error del chip. | Anota el código y la orden, y avisa al equipo. Con 919E o 917E en la configuración de SDM, es la primera señal de que alguna suposición del programa no coincide con el chip real. |
| Ya estaba provisionada con estas claves, pero su configuración no es la esperada (`ya_provisionada_con_diferencias`) | Las claves son correctas, pero la dirección u otros ajustes difieren. | Si la etiqueta aún no está en servicio, repite con `--reconfigurar`. Eso rehace la configuración y pone el contador a cero, así que no se hace con una etiqueta ya instalada. |
| La verificación posterior encontró diferencias (`verificacion_fallida`) | Las claves cambiaron, pero algo de la configuración no cuadra. | Repite el mismo comando: el programa reanuda y rehace lo que falte. |
| Falta la clave maestra del cliente (`maestra_ausente`) | La variable `OPS_SDM_MAESTRA` no está definida en esta terminal. | Defínela como se explica arriba. |

Un corte de corriente o un USB desconectado a mitad no deja la etiqueta inservible. Al volver a ejecutar la misma orden con la misma etiqueta, el programa mira la versión de cada clave, salta las que ya se cambiaron y termina el resto. La clave 0 se cambia la última, y por eso una etiqueta que ya se abre con la clave 0 nueva se da por completa.

## Registro de lo hecho

Cada intento deja una línea en `registro-provision.jsonl` (o en el archivo que indiques con `--registro`), con la fecha, el UID, la época, la versión de clave, el resultado, el lector, el lote y el operario. El archivo es privado de quien lo crea. **No guarda claves**, ni la maestra, ni los mensajes de la etiqueta, ni las órdenes enviadas al chip. Está en `.gitignore` para que no se suba al repositorio por error. Guárdalo con la lista de etiquetas del lote.

## Reglas de seguridad

1. Usa un ordenador de uso exclusivo con disco cifrado. Las claves nunca se guardan en el ordenador: solo la clave maestra existe en la memoria del programa mientras trabaja.
2. No guardes la clave maestra en un archivo del repositorio, en un chat ni en un correo. No la pases como argumento.
3. El cambio de las claves viaja cifrado con la clave de fábrica, que es pública, así que quien capturara por radio la comunicación de una etiqueta mientras se prepara podría deducir sus claves nuevas. Por eso se prepara en un sitio controlado, y por eso el programa no tiene un modo de traza de las órdenes que envía.
4. Una etiqueta de repuesto queda en estado «En reserva» en la consola y el servidor la rechaza hasta que se activa.
5. Una etiqueta que falla no se instala. Anótala y apártala.

## Qué no hace el programa

No activa el UID aleatorio ni el modo LRP del chip: son cambios irreversibles que cambian cómo se verifica y requieren una decisión aparte. No lee ni comprueba la firma de originalidad de NXP. No actualiza el contenedor de capacidades (CC) de la etiqueta, que solo importa a aplicaciones que quieran escribirla. No habla con el servidor: verifica con el mismo código que el servidor, pero en tu ordenador. El alta de la etiqueta en la consola (Parte D de la guía de instalación) se hace aparte.

## Para quien mantiene el programa

| Archivo | Para qué |
|---|---|
| `aprovisionar.mjs` y `cli.mjs` | Entrada y órdenes (`detectar`, `provisionar`, `verificar`). Todo lo exterior se inyecta, para probarlo sin hardware. |
| `provision.mjs` | La secuencia de provisión y la verificación. Es el equivalente con lector real de `supabase/functions/_shared/provision.ts`. |
| `ntag424.mjs` y `ev2.mjs` | Las órdenes del chip y el canal seguro EV2. |
| `ajustes.mjs` y `ndef.mjs` | Ajustes del fichero NDEF (derechos y SDM) y plantilla de la URL con sus desplazamientos. |
| `fuente-claves.mjs` | La clave maestra del entorno y la derivación ops-sdm-v1, con las funciones de `supabase/functions/_shared/sdm.ts`. Es sustituible por una fuente que pida las claves al servicio de confianza. |
| `lector.mjs` y `lector-pcsc.mjs` | Interfaz de lectores y adaptador PC/SC real. |
| `tarjeta-simulada.mjs` y `simulacion.mjs` | La etiqueta y los lectores simulados, y los escenarios. |
| `puente-vpcd.mjs` y `integracion-pcsc.mjs` | Prueba con pcscd y un lector virtual. Exige `pcscd` y `vsmartcard-vpcd` (GPL, solo como programa externo de prueba). |
| `contraste_ev2.py` | Implementación independiente del canal seguro en Python, para contrastar. |
| `registro.mjs`, `errores.mjs`, `package.json` | Registro sin claves, errores con su código de salida y la dependencia nativa aparte. |

Las pruebas son `scripts/nfc-provision.test.mjs` y forman parte de `npm test`. La de pcscd con el lector virtual solo corre con `OPS_PRUEBA_PCSC_VIRTUAL=1`, con `pcscd` en marcha y `npm install` hecho en esta carpeta. En un contenedor sin polkit, `pcscd` arranca con `--disable-polkit`.

Si al probar con el chip real aparece un rechazo que la simulación no explicaba, lo más probable es una suposición que la hoja técnica no aclara. Las candidatas están listadas en `docs/descubrimiento/NFC_FICHAJE_SDM.md`, sección 7.6, con la prueba que decide cada una.
