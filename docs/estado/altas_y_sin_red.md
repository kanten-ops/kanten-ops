# Estado del bloque de altas y funcionamiento sin red (17-12-2026)

Rama `bloque/altas`. Decisiones D-ALTA-01 a D-ALTA-20 en `docs/REGISTRO_DE_DECISIONES.md`. Piezas de terceros en `docs/descubrimiento/CATALOGO_REUTILIZACION.md` y `AVISOS_DE_TERCEROS.md`.

## Hecho y comprobado

- **Importación masiva** (`/consola/altas/importar`): CSV o Excel, propuesta de columnas, vista previa, validación fila a fila, duplicados dentro del archivo y contra la empresa, informe de rechazadas en CSV y Excel, una transacción con auditoría. **Reparto** de las filas entre sedes (administrador) o entre empresas y sedes (plataforma, `/plataforma/importar`): todas a un destino, por columna, por tramos o a partes iguales (D-ALTA-13/14).
- **Invitaciones y recuperación** por código (uno o lote, hoja imprimible con QR y enlace); alta de la cuenta en `/acceso/invitacion`; recuperación en `/acceso/invitacion/recuperar`, que además cierra las otras sesiones de la cuenta (D-ALTA-17).
- **Varios roles por cuenta**: selector de rol en la cuenta y la consola, e interfaz para que el administrador los dé y quite desde «Personas» (D-ALTA-15).
- **Sin red**: perfil, planificación, saldos, solicitudes y ofertas guardados cifrados con su hora; solicitudes de ausencia, ofertas y aceptaciones de turno en una cola con reintento idempotente y rechazo explicado (D-ALTA-16); la app abre sin red con sesión previa, también con el token caducado.
- **Service worker probado de verdad** (`recorrido-sw.mjs`): registro, activación, control de la página, pantallas guardadas al instalar, respuestas servidas por el service worker sin red, página de reserva, nada del servidor de datos ni de las cargas RSC en la caché, y una actualización real.
- **Contenedor Capacitor** (sin service worker): abre desde los archivos del paquete; probado en emulación (D-ALTA-19).
- **`alta-invitacion` bajo Deno 2.9.9**: el recorrido de altas pasa con la función real (D-ALTA-18).
- **Un único Excel**: exceljs retirado, lector propio ampliado (D-ALTA-20).

## Recorridos (se ejecutan todos con `E2E_DENO=<deno> scripts/e2e/altas/todo.sh`)

`recorrido-plataforma` 21, `recorrido-altas` 44, `recorrido-sinred` 21, `recorrido-ofertas` 16, `recorrido-sw` 12; `recorrido-contenedor` 6 (necesita `npm run build:app` con la dirección del servidor simulado y retira `sw.js`, por eso va aparte).

## Paquete de navegador de exceljs auditado antes de retirarlo (534 módulos de origen)

145 módulos propios de exceljs (MIT) y 68 paquetes ajenos. MIT: @fast-csv/format, @fast-csv/parse, asn1.js, base64-js, bn.js, brorand, browser-pack, browserify-aes, browserify-cipher, browserify-des, browserify-rsa, buffer, buffer-xor, cipher-base, core-js, core-util-is, create-ecdh, create-hash, create-hmac, crypto-browserify, dayjs, des.js, diffie-hellman, elliptic, events, evp_bytestokey, fast-csv, hash-base, hash.js, hmac-drbg, isarray, lodash.* (8), md5.js, miller-rabin, minimalistic-crypto-utils, pbkdf2, process, process-nextick-args, public-encrypt, randombytes, randomfill, readable-stream, regenerator-runtime, ripemd160, safe-buffer, safer-buffer, stream-browserify, string_decoder, timers-browserify, util, util-deprecate, uuid, xmlchars. ISC: browserify-sign, inherits, minimalistic-assert, parse-asn1, saxes. BSD-3-Clause: ieee754. MIT AND BSD-3-Clause: sha.js. jszip: MIT o GPL-3.0 (se elige MIT); lleva pako (MIT AND Zlib), lie y setimmediate (MIT). Ningún texto GPL, AGPL ni «all rights reserved» en el archivo. Los polyfills de browserify y core-js van compilados dentro del archivo y no están instalados: su licencia se leyó del registro de npm, en la última versión publicada antes que exceljs 4.4.0.

## No funciona o no se pudo probar

- Nada se probó contra un Supabase alojado ni en un móvil real; la función de borde corre bajo Deno contra un servidor que imita Auth, REST y la API de administración.
- Los .xlsx de prueba los hicieron XlsxWriter, openpyxl y LibreOffice reales y una exportación de Google Hojas imitada a mano: no hubo Microsoft Excel ni Google Hojas reales.
- Los tokens de acceso ya emitidos de una cuenta recuperada valen hasta una hora; solo se revocan los de renovación.
- Repartir entre varias empresas no es atómico entre ellas: cada empresa es una transacción; el resultado dice cuál falló y se puede reintentar sin duplicar. No hay prueba automática de un fallo a mitad de reparto (solo de la clave derivada y de la repetición).
- La vista previa muestra 100 filas; el informe trae todas.
- El contenedor Capacitor se probó en emulación (archivos servidos desde disco con la red cortada), no dentro de la app nativa.
