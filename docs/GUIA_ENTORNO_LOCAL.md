# Guía del entorno local reproducible

Esta guía explica cómo levantar con un solo comando todo lo que hace falta para recorrer la aplicación en un navegador y para ejecutar los recorridos de extremo a extremo que ya existen en `scripts/e2e`. Hasta ahora el entorno exigía arrancar a mano PostgreSQL y PostgREST, aplicar las migraciones y las semillas, lanzar el servidor simulado y después la aplicación, de modo que nadie podía repetir un recorrido completo sin conocer el orden. El guion `scripts/entorno-local.sh` hace ese trabajo en el orden correcto, guarda el identificador de cada proceso que arranca y solo para esos procesos, porque en esta máquina trabajan a la vez otras personas y otros agentes y matar procesos por nombre les dejaría sin entorno.

## Qué se levanta

El guion no inventa piezas nuevas: orquesta las que ya tenía el repositorio. Primero arranca un PostgreSQL propio, con su directorio de datos en `/tmp/opskron-entorno`, que escucha en el puerto 55432. Después llama a `scripts/e2e/preparar.sh`, que crea la base `app_ops`, aplica en orden todas las migraciones de `supabase/migrations` sobre la simulación de Supabase de `supabase/tests/support/supabase_stub.sql`, carga la biblioteca de conocimiento de la plataforma y las semillas de las empresas de ensayo y de demostración. A continuación lanza `scripts/e2e/servidor-simulado.mjs`, que imita la forma de un proyecto de Supabase en el puerto 54321: autenticación con segundo factor, el binario real de PostgREST contra la base local, el asistente con un doble del modelo y el cobro con un Stripe simulado. Por último arranca la aplicación de Next en modo desarrollo en el puerto 3100, apuntada a ese servidor con la clave anónima que el propio servidor genera.

El binario de PostgREST no se guarda en el repositorio. Si no existe ninguno, el guion descarga la versión 12.2.3 desde las publicaciones oficiales de GitHub a `/tmp/opskron-entorno/bin` la primera vez y la reutiliza después. Quien ya tenga el binario puede indicar su ruta con `E2E_POSTGREST`.

## Requisitos

Hacen falta PostgreSQL 16 con sus binarios en `/usr/lib/postgresql/16/bin` (o la ruta de `PG_BIN`), Node 22 o posterior, `curl` y las dependencias del proyecto instaladas con `npm ci`. Si el usuario que lo ejecuta es `root`, los comandos de PostgreSQL se lanzan como el usuario `postgres`, igual que hace `scripts/db-test.sh`. Para lanzar un recorrido de navegador hace falta además Playwright con Chromium; en esta máquina ya están instalados fuera del proyecto, en `/opt/node-tools/node_modules` y `/opt/pw-browsers`.

## Cómo se usa

```
scripts/entorno-local.sh arriba              # levanta todo y recrea la base desde cero
scripts/entorno-local.sh arriba --conservar  # levanta todo y deja la base si ya existe
scripts/entorno-local.sh estado              # dice qué está en marcha; sale con 0 solo si todo responde
scripts/entorno-local.sh abajo               # para la aplicación, el servidor simulado y PostgreSQL
scripts/entorno-local.sh abajo --borrar      # además elimina los datos de PostgreSQL
```

Los mismos comandos están como scripts de npm: `npm run entorno:arriba`, `npm run entorno:estado` y `npm run entorno:abajo`. El comando `arriba` es repetible: si algo ya está en marcha no lo vuelve a lanzar, y por defecto recrea la base parando antes el servidor simulado, porque PostgREST mantiene conexiones abiertas que impedirían borrarla. En una máquina limpia tarda unos veinte segundos más la descarga de PostgREST; con la compilación de Next ya caliente, menos.

Al terminar, `arriba` imprime las direcciones y las credenciales de ensayo. La aplicación queda en `http://localhost:3100`, la entrada en `/acceso`. La administradora de la empresa piloto es `admin@piloto.test` con la contraseña `Prueba-2026!` y el código TOTP que genera `scripts/e2e/totp.mjs`. Todos los datos son sintéticos y las claves de estos guiones no protegen nada: no deben usarse fuera de una máquina de pruebas. Los registros de cada pieza están en `/tmp/opskron-entorno/postgres.log`, `servidor.log` y `next.log`.

## Cambiar puertos y rutas

Si otro proceso ocupa un puerto, se cambia con variables de entorno antes del comando: `ENTORNO_PG_PORT` (por defecto 55432), `ENTORNO_API_PORT` (54321), `ENTORNO_REST_PORT` (54331) y `ENTORNO_APP_PORT` (3100). `ENTORNO_DIR` cambia el directorio de trabajo y `ENTORNO_DB` el nombre de la base. El guion exporta además las variables `E2E_*` que leen los recorridos, de modo que un recorrido lanzado en la misma sesión de terminal encuentra el entorno sin más ajustes.

## Lanzar un recorrido de navegador

El recorrido principal es `scripts/e2e/recorrido.mjs`. Se lanza sobre el entorno así:

```
NODE_PATH=/opt/node-tools/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
  E2E_APP=http://localhost:3100 E2E_CAPTURAS=/tmp/opskron-entorno/capturas \
  node scripts/e2e/recorrido.mjs
```

Cada comprobación imprime una línea `PASA` o `FALLA` y las capturas quedan en la carpeta indicada. El recorrido modifica la base, así que para repetirlo limpio hay que ejecutar `arriba` otra vez sin `--conservar`. Los demás recorridos de `scripts/e2e`, `scripts/e2e-ui` y las carpetas hermanas usan sus propios entornos (otros puertos o bases) y no pasan por este guion.

## Estado de la verificación del 19-12-2026

El guion se probó de principio a fin en esta máquina: levantó los cuatro procesos, `estado` los dio por vivos, `abajo` los paró sin dejar ninguno y `arriba` volvió a funcionar a continuación. El recorrido `scripts/e2e/recorrido.mjs` se lanzó sobre ese entorno y ejecutó 68 comprobaciones, de las que pasaron 65, y se interrumpió después. Las tres que fallan y la interrupción no vienen del entorno sino de que el recorrido se escribió antes de cambios posteriores de la interfaz: espera un campo de facturación «Centros de trabajo» que ya no existe con ese nombre, y su búsqueda `getByLabel(/Buscar/)` encuentra ahora dos elementos. Con el entorno ya reproducible, el siguiente paso es poner al día esas esperas del recorrido; hasta entonces las comprobaciones posteriores a la interrupción (consola completa, facturación y cierre) siguen sin verificar, y están marcadas NV. Se corrigió también una dependencia del día de la semana: un día «cercano» como mañana o pasado mañana cae fuera de la rejilla semanal en viernes, sábado y domingo, y ahora el recorrido toma ese día hacia atrás en esos casos.
