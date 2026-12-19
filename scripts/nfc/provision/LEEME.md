# Herramienta de provisión de etiquetas NTAG 424 DNA

Esta carpeta contiene el programa que prepara una placa o una tarjeta NFC para fichar con OpskrOn. Preparar una etiqueta significa dos cosas: grabarle las cinco claves propias de esa etiqueta, que salen de la clave maestra del cliente, y activar el mensaje que cambia en cada toque y que el servidor sabe comprobar. Una etiqueta sin preparar no ficha. Una etiqueta preparada con las claves de otro cliente tampoco.

Lo escribe y lo mantiene el equipo de OpskrOn. Quien instala no necesita saber de criptografía. La herramienta tiene dos modos. En el **modo remoto** (`--remoto`), que es el que se usa con clientes de cualquier país, el instalador compra las etiquetas donde esté, inicia sesión como instalador autorizado de la empresa y el servidor le entrega las claves de cada etiqueta, una por una. La clave maestra del cliente no sale nunca del servidor y no existe en el ordenador del instalador. En el **modo local**, que es el de siempre, quien instala tiene la clave maestra del cliente en la memoria del programa mientras trabaja. Esta guía explica los dos modos, qué hacer y qué significa cada mensaje. El procedimiento remoto está en la sección «Provisión remota» y el local en «Preparar una etiqueta real».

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
| La clave maestra del cliente | Solo en modo local: 32 cifras hexadecimales. Quién la entrega y por qué canal es una decisión pendiente del propietario. No se escribe en un chat ni en un correo. En modo remoto no hace falta ni debe tenerla nadie fuera del servidor. |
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

## Provisión remota (sin clave maestra en tu ordenador)

Esta es la forma de trabajar cuando el instalador y OpskrOn no están en el mismo país. Nadie envía hardware: el instalador compra las etiquetas NTAG 424 DNA donde esté, las prepara con su propio lector y su ordenador, y el servidor decide y entrega lo que cada etiqueta necesita. Las claves de cada etiqueta salen de la clave maestra de la empresa, que solo existe dentro del servidor. El instalador recibe únicamente las cinco claves de la etiqueta que tiene apoyada, para su UID, una sola vez por etapa y con una caducidad de diez minutos.

### Lo que decide el servidor y lo que hace la herramienta

El servidor fija la dirección que se graba en la etiqueta, el identificador de la etiqueta, la época de las claves y los ajustes del mensaje dinámico. La herramienta compara los ajustes que le dicta el servidor con los que ella sabe grabar y, si no coinciden, se detiene sin tocar la etiqueta y avisa de que hay que actualizarla. Por eso en modo remoto no se admiten `--base`, `--ref`, `--epoca` ni `--epoca-anterior`: no las decide el instalador. El servidor registra además la etiqueta en la consola de la empresa, con su sede o con la persona a la que pertenece, y deja constancia de quién la preparó y cuándo.

### Qué necesitas en modo remoto

| Cosa | Detalle |
|---|---|
| Una cuenta de la empresa con segundo factor | La cuenta del administrador de la empresa sirve tal cual. Para que otra persona instale, el administrador la habilita como instaladora (siguiente apartado). Ambas necesitan una aplicación autenticadora dada de alta en su cuenta. |
| La dirección del servidor | La del proyecto, por ejemplo `https://xxxx.supabase.co`. Debe ser `https`. Solo se admite `http` en la propia máquina, para desarrollo. |
| La clave pública del proyecto | La que se llama «anon» o «publishable». No es un secreto, pero el servidor la pide. |
| Tu correo | El de tu cuenta de instalador. |
| El identificador de la sede o de la persona | Te lo facilita el administrador de la empresa. Una placa pertenece a una sede (y, si quieres, a una zona de ella). Una tarjeta pertenece a una persona de la empresa. |
| Lector y etiquetas | Los mismos que en modo local. Sigue valiendo todo lo de «Instalación, una sola vez». No hace falta `OPS_SDM_MAESTRA`. |

La dirección del servidor, la clave pública y el correo pueden ir en las variables `OPS_SERVIDOR_URL`, `OPS_CLAVE_API` y `OPS_INSTALADOR_CORREO` para no repetirlos. Ninguno es secreto. La contraseña y el código de la aplicación autenticadora **no** se pasan nunca por la línea de órdenes ni por el entorno: la herramienta los pide por la terminal cuando los necesita, sin mostrarlos, y rechaza `--contrasena`, `--password`, `--codigo`, `--totp` y `--token`. Si la entrada no es una terminal interactiva, la herramienta se niega a seguir.

### Quién puede instalar

1. **El administrador de la empresa**, con el segundo factor verificado en las últimas cuatro horas, siempre puede.
2. **Cualquier otra persona de la empresa**, solo si el administrador la ha habilitado como instaladora. La habilitación dura entre una hora y treinta días, hay una sola vigente por cuenta, se revoca al instante y deja su motivo en la cadena de auditoría. Al revocarla se anulan las concesiones que esa cuenta tuviera abiertas. Hoy el administrador la crea y la revoca con las funciones `instalador_habilitar` e `instalador_revocar` de la API, y consulta quién está habilitado y qué ha preparado con `instaladores` y `provisiones`. La pantalla de la consola para hacerlo sin llamar a la API está anotada como pendiente interno.
3. **Nadie más**: ni el superadmin de la plataforma, ni una cuenta sin segundo factor, ni una cuenta de otra empresa. Una empresa cuyo periodo de gracia venció tampoco admite etiquetas nuevas hasta que el administrador confirme el acta.

El ordenador de provisión no necesita estar registrado como dispositivo: la herramienta no ficha, solo prepara etiquetas, y lo que la protege es la cuenta y su segundo factor, no el ordenador. Aun así, usa un ordenador de confianza y cierra la sesión al terminar.

### Una placa

```
node scripts/nfc/provision/aprovisionar.mjs provisionar --remoto \
  --servidor https://xxxx.supabase.co --clave-api <clave pública> --correo tu@empresa.example \
  --tipo placa --sede <id de la sede> --nombre "Entrada principal" --lote LOTE-1 --operario "tu nombre"
```

La herramienta te pide la contraseña y el código de tu aplicación autenticadora, y después te pide apoyar la etiqueta. En cuanto lee su UID, lo envía al servidor y obtiene una concesión de diez minutos para esa etiqueta. A partir de ahí hace lo mismo que en modo local, con las claves que le va dando el servidor, y al final el servidor comprueba el mensaje que emite la etiqueta con las claves nuevas y la activa en la consola. Solo entonces dice **PROVISIONADA y verificada** y que el servidor la ha activado.

Con `--zona <id>` la placa queda en una zona concreta de la sede. Con `--reserva` queda «en reserva», como repuesto, y el servidor la rechaza para fichar hasta que se active desde la consola.

### Varias placas seguidas

Añade `--cuantas 20`. La herramienta pide el inicio de sesión una sola vez y trata cada etiqueta con su propia concesión. Con `--nombre` los nombres se numeran. El servidor admite como mucho tres concesiones abiertas a la vez por cuenta, así que no hay que preparar varias etiquetas en paralelo: la herramienta las hace una tras otra.

### Una tarjeta de una persona

```
node scripts/nfc/provision/aprovisionar.mjs provisionar --remoto … --tipo tarjeta --trabajador <id de la persona>
```

Una persona tiene una sola tarjeta viva. Para darle otra porque la anterior se perdió o se estropeó, añade `--sustituye <id de la tarjeta anterior>`: la nueva queda activa y la anterior, revocada, en la misma operación.

### Reprovisionar una etiqueta ya registrada

Si una etiqueta ya está registrada y activa, la herramienta no la vuelve a preparar y lo dice, para que nadie la pise por error. Si de verdad hay que rehacerla (porque se dañó o cambia de sitio), añade `--reprovisionar`. El servidor pasa la etiqueta a la época siguiente y entrega dos juegos de claves: los anteriores, una vez, para abrir la etiqueta, y los nuevos, una vez, para grabarlos. Las lecturas hechas con las claves anteriores dejan de valer en cuanto la etiqueta se activa de nuevo. Una etiqueta admite 255 provisiones en toda su vida.

### Comprobar una etiqueta

```
node scripts/nfc/provision/aprovisionar.mjs verificar --remoto --servidor … --clave-api … --correo …
```

La herramienta lee la etiqueta como un teléfono y el servidor dice si aceptaría su mensaje, sin activarla ni cambiarla. Sube su contador en uno, como en modo local.

### Si la etiqueta se aparta o se acaba el tiempo

Si apartas la etiqueta a mitad, la herramienta espera a que la apoyes otra vez y reanuda con la misma concesión, sin pedir de nuevo las claves de una etapa que ya recibió. Si pasan diez minutos, la concesión caduca. Repite la misma orden con la misma etiqueta: el servidor emite una nueva y la herramienta, que mira la versión de cada clave en la etiqueta, salta lo que ya estaba hecho. Las claves de una etapa que el servidor ya entregó no se vuelven a entregar con la misma concesión, y la herramienta no las guarda en disco; por eso la reanudación se apoya en una concesión nueva.

### Límites que impone el servidor

| Límite | Valor |
|---|---|
| Vida de una concesión | 10 minutos |
| Concesiones abiertas a la vez por cuenta | 3 |
| Concesiones por cuenta y hora | 150 |
| Concesiones por empresa y día | 1000 |
| Concesiones por etiqueta y día | 8 |
| Concesiones sin terminar por cuenta y hora | 20 |
| Antigüedad máxima del segundo factor | 4 horas |

Al superarlos el servidor contesta con un aviso de espera (HTTP 429) y la herramienta lo traduce a minutos. Los rechazos quedan registrados, y el primero de cada ráfaga queda además en la cadena de auditoría.

### Errores propios del modo remoto

La herramienta sale con el código **6** cuando el rechazo viene del servidor. El mensaje explica el motivo en español y, cuando hace falta, qué hacer. Los más habituales:

| Motivo | Qué significa | Qué hacer |
|---|---|---|
| `sin_permiso` | Tu cuenta no está habilitada, o la habilitación venció o se revocó. | Pide al administrador que te habilite. |
| `pide_segundo_factor` o `segundo_factor_antiguo` | La sesión no tiene segundo factor, o es de hace más de cuatro horas. | Vuelve a ejecutar la herramienta y escribe un código nuevo. |
| `modulo_no_contratado` | La empresa no tiene el módulo de placas NFC. | Pídelo a OpskrOn. |
| `gracia_vencida` | El periodo de gracia venció. | El administrador debe confirmar el acta de aceptación. |
| `etiqueta_ya_registrada` | La etiqueta ya está registrada y activa. | Si hace falta rehacerla, usa `--reprovisionar`. |
| `uid_no_registrable` | La etiqueta no se puede registrar porque ya está en uso. | Aparta la etiqueta. El mensaje es el mismo que si perteneciera a otra empresa, a propósito. |
| `ya_tiene_tarjeta` | Esa persona ya tiene una tarjeta viva. | Usa `--sustituye`. |
| `uid_no_coincide` | La etiqueta que hay en el lector no es la de la concesión. | Aparta las demás y repite. |
| `etapa_ya_entregada` | El servidor ya entregó esas claves. | Repite la orden con la misma etiqueta: se emite una concesión nueva. |
| `concesion_caducada` | Pasaron diez minutos. | Repite la orden con la misma etiqueta. |
| `demasiadas_concesiones_abiertas`, `exceso_de_ritmo` | Superaste un límite. | Espera los minutos que indica el mensaje. |
| `servidor_no_responde` o `servidor_no_disponible` | No hay conexión con el servidor, o no pudo atender. | No se grabó nada por este motivo. Repite cuando haya conexión. |
| `servidor_sin_tls` | La dirección del servidor no es `https`. | Usa la dirección `https` del proyecto. |
| `ajustes_no_soportados` | Los ajustes que dicta el servidor no son los que esta herramienta sabe grabar. | La herramienta se detiene sin tocar nada. Actualiza el repositorio y avisa al equipo. |

### Qué guarda y qué no guarda esta forma de trabajar

El servidor no guarda ninguna clave en ninguna tabla, ni en la auditoría, ni en sus registros: las deriva, las entrega y las olvida, y de cada entrega solo anota que ocurrió y cuándo. Las respuestas con claves llevan `cache-control: no-store`. La herramienta tampoco las escribe en pantalla, ni en el archivo de registro, ni en disco: solo las tiene en memoria mientras prepara esa etiqueta. El archivo de registro, en modo remoto, anota además el identificador de la concesión.

### Lo que sigue sin comprobarse con hardware

Todo lo anterior está probado con etiquetas simuladas a nivel de órdenes del chip, contra la base de datos real con todas sus migraciones y contra la lógica de la función de borde ejecutada en un servidor local. No está probado con una NTAG 424 DNA de verdad, con un lector físico, con la función desplegada y ejecutada bajo Deno en Supabase, ni con la pregunta de la contraseña en una terminal interactiva real. La primera etiqueta física es la primera prueba de todo eso, y sigue valiendo lo dicho al principio sobre empezar con etiquetas de ensayo que se puedan destruir.

## Si algo falla

Cada mensaje de error empieza con un código entre paréntesis. El programa termina con un número de salida que distingue el tipo de problema (0 correcto, 1 uso o entorno, 2 etiqueta, 3 lector, 4 etiqueta retirada o ausente, 5 respuesta inesperada o verificación fallida, 6 rechazo o fallo del servidor en modo remoto).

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

No activa el UID aleatorio ni el modo LRP del chip: son cambios irreversibles que cambian cómo se verifica y requieren una decisión aparte. No lee ni comprueba la firma de originalidad de NXP. No actualiza el contenedor de capacidades (CC) de la etiqueta, que solo importa a aplicaciones que quieran escribirla. En modo local no habla con el servidor: verifica con el mismo código que el servidor, pero en tu ordenador, y el alta de la etiqueta en la consola (Parte D de la guía de instalación) se hace aparte. En modo remoto el alta la hace el servidor al activar la etiqueta, y lo único que la herramienta no hace es decidir por su cuenta la dirección, la época o los ajustes.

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
| `cliente-remoto.mjs` | Cliente del servidor en modo remoto: comprobación de TLS, inicio de sesión con contraseña y segundo factor, renovación de la sesión y traducción de cada rechazo a un mensaje en español. No muestra los tokens. |
| `fuente-remota.mjs` | La fuente de claves del modo remoto: pide la concesión con el UID leído, guarda las claves de cada etapa solo en memoria y una vez, compara el descriptor de ajustes del servidor y anula la concesión si algo falla. |
| `entrada.mjs` | Pregunta contraseña y código por la terminal, sin eco, y se niega si no es interactiva. |
| `servidor-remoto-simulado.mjs` | Doble del servidor en memoria, con la clave maestra dentro, para las pruebas de la herramienta. No es el servidor real. |
| `registro.mjs`, `errores.mjs`, `package.json` | Registro sin claves, errores con su código de salida y la dependencia nativa aparte. |

Las pruebas son `scripts/nfc-provision.test.mjs` (modo local) y `scripts/nfc-provision-remota.test.mjs` (modo remoto, contra el doble del servidor) y forman parte de `npm test`. El modo remoto se recorre además contra la base real y la lógica de la función de borde con `scripts/e2e-nfc/recorrido-provision-remota.mjs` (con el entorno local en marcha: `scripts/entorno-local.sh arriba`). Las reglas que decide el servidor las prueba `supabase/tests/database/30_provision_remota_nfc.test.sql`. La de pcscd con el lector virtual solo corre con `OPS_PRUEBA_PCSC_VIRTUAL=1`, con `pcscd` en marcha y `npm install` hecho en esta carpeta. En un contenedor sin polkit, `pcscd` arranca con `--disable-polkit`.

Si al probar con el chip real aparece un rechazo que la simulación no explicaba, lo más probable es una suposición que la hoja técnica no aclara. Las candidatas están listadas en `docs/descubrimiento/NFC_FICHAJE_SDM.md`, sección 7.6, con la prueba que decide cada una.
