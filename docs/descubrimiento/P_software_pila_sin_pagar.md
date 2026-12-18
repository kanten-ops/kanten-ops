# P. Pila de software sin pagar hasta el 15-12-2026 y para el piloto

Fecha del estudio: 29-11-2026. Área: un entorno de pruebas accesible por internet y estable, sin coste, y la base técnica del piloto. Método: qué se necesita, cómo se monta, con qué piezas, para qué sirve cada una y por qué se elige. Este estudio cumple la regla de `CLAUDE.md` sección 9 (descubrimiento antes de construir) y no incorpora código de producto.

Leyenda de confianza: **V** leído hoy en la fuente primaria, con su URL en el anexo; **R** fuente secundaria o dato de un registro de paquetes que no es el archivo de licencia; **NV** sin verificar. Una licencia solo es V si se leyó el archivo LICENSE (o COPYING o COPYRIGHT) del repositorio. Las fechas de publicación de npm son V como fecha de publicación del paquete, pero no dicen nada sobre la licencia del servidor que el paquete acompaña.

## 1. Qué se pudo leer y qué no

Esta sesión llega a `raw.githubusercontent.com` y al registro de npm, y por ahí se leyeron las licencias y los README. La API de GitHub responde 403 («GitHub access to this repository is not enabled for this session»), así que no hay fechas de último release ni de último commit de los repositorios. Para los servicios comerciales no se pudo leer ninguna página de precios ni de límites: los dominios `developers.cloudflare.com`, `www.netlify.com`, `fly.io`, `render.com`, `railway.com`, `vercel.com`, `supabase.com`, `neon.tech`, `tailscale.com`, `ngrok.com`, `www.cockroachlabs.com`, `aiven.io`, `pocketbase.io` y `appwrite.io` no resuelven desde esta sesión. Según la instrucción del encargo no se buscó ninguna otra vía para llegar a esos datos. Todo precio, límite y condición de uso comercial de esos proveedores queda como **pendiente de lectura el 30-11-2026**, y en esta nota aparece como NV. Para que la lectura sea posible hace falta que el propietario permita esos dominios en la configuración de red de la sesión.

## 2. Respuesta corta

Hasta el 15-12-2026 el proyecto puede seguir sin pagar nada si el entorno se mantiene en el Mac con la Supabase CLI y Docker, y si las pruebas en teléfonos usan un túnel rápido de Cloudflare, que no exige cuenta de pago. Esa combinación ya existe y sirve para pruebas puntuales, pero no es estable: depende de que el Mac esté encendido y conectado, y la dirección del túnel cambia al reiniciar (NV, lo que se confirma en la documentación de TryCloudflare cuando se pueda leer). Para una URL estable hace falta un túnel con nombre sobre un dominio gestionado en Cloudflare, lo que exige mover los servidores de nombres del dominio, acción que corresponde al propietario. Para el piloto además hacen falta alojamiento de la PWA, de las funciones y una base Postgres en la UE, y los tres dependen de precios que hoy no se pueden leer. La recomendación es no cambiar la infraestructura antes de leer esos precios el 30-11-2026 y tomar la decisión con cifras, no con estimaciones.

## 3. Supabase autoalojado y alternativas abiertas

### 3.1 El despliegue oficial

El repositorio `supabase/supabase` trae un archivo `docker/docker-compose.yml` de 632 líneas que define el stack completo [V, https://raw.githubusercontent.com/supabase/supabase/master/docker/docker-compose.yml]. Sus instrucciones de uso son `docker compose up -d` para arrancar y `docker compose down` para parar, con un modo de desarrollo que añade otro archivo de superposición y un script `reset.sh` [V, mismo archivo]. El archivo define trece servicios: `studio`, `api-gw`, `auth`, `rest`, `realtime`, `storage`, `imgproxy`, `meta`, `functions`, `db`, `supavisor`, `db-config` y `deno-cache` [V, mismo archivo]. El gateway de entrada ya no es Kong: el servicio se llama `api-gw` y usa la imagen de Envoy, con Kong conservado solo como alias de red para compatibilidad [V, líneas 73 a 98 del mismo archivo]. Esto cambia cualquier guía antigua que hable de Kong como pieza del stack.

Las imágenes están fijadas a versiones concretas, lo que facilita reproducir un entorno y planificar actualizaciones: Studio `2026.11.23`, Envoy `v1.39.6`, GoTrue `v2.199.0`, PostgREST `v14.18`, Realtime `v2.177.1`, Storage `v1.98.7`, imgproxy `v4.0.25`, postgres-meta `v0.100.1`, Edge Runtime `v1.79.2`, Postgres `17.6.1.136` y Supavisor `2.10.2` [V, mismo archivo]. Los servicios `db-config` y `deno-cache` no declaran imagen en el archivo, así que se construyen a partir de la configuración del propio compose (V para la ausencia de imagen; NV para su contenido, que no se revisó).

### 3.2 Licencias de los componentes

| Servicio | Imagen fijada | Licencia leída | Fuente | Notas |
|---|---|---|---|---|
| studio | `supabase/studio:2026.11.23-sha-4a73166` | Apache-2.0 en el LICENSE raíz de `supabase/supabase` | V, `supabase/supabase` master | Solo se leyó el LICENSE raíz del monorepo. Si la carpeta de Studio trae un LICENSE propio no se comprobó (NV). |
| api-gw | `envoyproxy/envoy:v1.39.6` | Apache-2.0 | V, `envoyproxy/envoy` main | Sustituye a Kong en esta versión del compose. |
| auth | `supabase/gotrue:v2.199.0` | MIT | V, `supabase/auth` master | |
| rest | `postgrest/postgrest:v14.18` | MIT | V, `supabase/postgrest` main | |
| realtime | `supabase/realtime:v2.177.1` | Apache-2.0 | V, `supabase/realtime` main | |
| storage | `supabase/storage-api:v1.98.7` | Apache-2.0 | V, `supabase/storage` master | |
| imgproxy | `ghcr.io/imgproxy/imgproxy:v4.0.25` | Apache-2.0 | V, `imgproxy/imgproxy` master | Se leyó el LICENSE del repositorio; no se revisó si la imagen incluye componentes de pago. |
| meta | `supabase/postgres-meta:v0.100.1` | Apache-2.0 | V, `supabase/postgres-meta` master | |
| functions | `supabase/edge-runtime:v1.79.2` | MIT | V, `supabase/edge-runtime` main | |
| db | `supabase/postgres:17.6.1.136` | PostgreSQL License | V, `supabase/postgres` master | Las extensiones que trae la imagen tienen sus propias licencias, no revisadas (NV). |
| supavisor | `supabase/supavisor:2.10.2` | Apache-2.0 | V, `supabase/supavisor` main | |
| db-config, deno-cache | sin imagen declarada | NV | V para la ausencia de imagen | Construcción no revisada. |

La Supabase CLI, que es la herramienta con la que el Mac levanta el stack local, tiene licencia MIT [V, `supabase/cli` main], y su paquete npm `supabase` está en la versión 3.4.0, publicada el 24-11-2026 [V, registro npm]. Esa versión coincide con la que el propietario instaló (ESTADO_Y_PENDIENTES, sección 11).

Ningún componente del stack tiene licencia AGPL, GPL ni BSL, de modo que el uso del compose sin modificar no plantea el problema de copyleft que obliga a abrir el código de OpskrOn. Si OpskrOn modifica alguno de esos componentes, debe conservar sus avisos de copyright y su licencia, que en todos los casos es permisiva. Lo que no hay que hacer es tratar el compose como si fuera código propio: es infraestructura de terceros, y un servicio de infraestructura propio sin modificar se señala para revisión legal antes del piloto, en lo que toca a responsabilidades frente a los clientes, no en lo que toca a la licencia del software.

### 3.3 Lo que falta para decidir

Los requisitos de memoria, CPU y disco del stack no se pudieron leer, porque la documentación de autoalojamiento de Supabase vive en un dominio que no resuelve (NV). Eso decide si el compose cabe en un Mac de uso diario, en una máquina doméstica o en una máquina virtual gratuita. Tampoco se pudo leer qué proveedores de máquinas virtuales ofrecen un nivel gratuito utilizable, de modo que no se nombra ninguno (NV).

### 3.4 Alternativas abiertas

| Opción | Licencia leída | Publicación y versión | Motor de datos y aislamiento | Decisión | Límite y riesgo |
|---|---|---|---|---|---|
| PocketBase | MIT, `pocketbase/pocketbase` master, LICENSE.md [V] | Paquete npm de su SDK en JS `pocketbase` 0.29.0, publicado el 11-11-2026 [V, registro npm]. La fecha del servidor no se pudo leer (NV). | Base SQLite embebida con suscripciones en tiempo real [V, README]. No es Postgres. | Descartar para el producto. Vigilar solo como prototipo. | El modelo de datos no es Postgres, así que no hay RLS. Choca con `CLAUDE.md` sección 4, que exige RLS en cada tabla y `tenant_id` en el JWT. |
| Appwrite | BSD-3-Clause, `appwrite/appwrite` main, LICENSE [V] | SDK `appwrite` 29.5.0, publicado el 26-11-2026 [V, registro npm]. | Autoalojable con Docker [V, README]. Motor de datos y mecanismo de aislamiento no leídos (NV). | Vigilar. | Sin verificar si su aislamiento por equipo se puede llevar a RLS de Postgres. Hace falta leer su documentación de datos antes de decidir. |
| Nhost | MIT, `nhost/nhost` main, LICENSE [V]. Hasura-storage Apache-2.0 [V, `nhost/hasura-storage` main]. Hasura (`hasura/graphql-engine` master) Apache-2.0 [V]. | SDK `@nhost/nhost-js` 4.10.0, publicado el 27-11-2026 [V, registro npm]. El paquete `nhost` 0.1.11 es de 27-12-2023 [V]. | Postgres, Hasura para la API GraphQL, Auth y Storage [V, README]. Los permisos se definen en Hasura, no como RLS de Supabase. | Vigilar. | Sirve si se acepta un segundo sistema de permisos además de RLS. Eso contradice la sección 4 de `CLAUDE.md` tal como está escrita, y exige decidirlo antes de adoptar nada. |

PocketBase queda descartado para el producto porque su base es SQLite y no ofrece RLS de Postgres. Appwrite y Nhost se vigilan porque son autoalojables con licencias permisivas leídas, pero ninguno de los dos se puede adoptar sin una decisión sobre los permisos. Para esta semana, la opción con menos riesgo es seguir con el stack oficial de Supabase en local, que es la que el proyecto ya usa.

## 4. Hosting gratuito de la PWA Next.js y de las funciones

La PWA se construye con Next.js, cuya licencia se leyó en `vercel/next.js` rama canary, archivo `license.md`: MIT [V]. La versión publicada en npm, `next` 16.4.6, es de 09-11-2026 [V, registro npm]. Es la pieza de framework y no depende del proveedor de alojamiento.

Para llevar Next.js a Cloudflare, el adaptador de código abierto `@opennextjs/cloudflare` tiene licencia MIT [V, `opennextjs/opennextjs-cloudflare` main, LICENSE], y su versión 1.20.19 se publicó el 25-11-2026 [V, registro npm]. Lo que hace exactamente el adaptador en el tiempo de ejecución de Workers no se leyó en su README (NV). La herramienta de línea de comandos de Cloudflare, `wrangler`, tiene doble licencia MIT o Apache-2.0, confirmada en los dos archivos de `cloudflare/workers-sdk` [V, LICENSE-MIT y LICENSE-APACHE], con versión 4.169.1 publicada el 29-11-2026 [V, registro npm].

Los límites del plan gratuito de Cloudflare Workers y Pages, de Netlify, de Fly.io, de Render y de Railway, así como su condición de uso comercial, no se pudieron leer. Tampoco se pudo leer si Vercel Hobby restringe el uso comercial. El propietario comunicó que el plan de Vercel es Pro (ESTADO_Y_PENDIENTES, sección 2, punto 6). Esa afirmación es un dato del propietario y no una lectura de Vercel (R), y choca con la instrucción de no contratar Vercel hasta el 15-12-2026. Hay que resolver esa contradicción antes de que el dato entre en una decisión. Por eso la decisión sobre alojamiento de la PWA queda en espera de la lectura del 30-11-2026.

## 5. Túneles y exposición de servicios locales

| Opción | Licencia leída | Publicación | Qué hace y qué no hace (leído) | Decisión | Límite y riesgo |
|---|---|---|---|---|---|
| cloudflared (Cloudflare Tunnel) | Apache-2.0, `cloudflare/cloudflared` master, LICENSE [V] | Sin fecha de release (la API de GitHub no respondió) | El README remite a TryCloudflare para probar el túnel antes de añadir un sitio a Cloudflare [V]. Un túnel con nombre necesita una cuenta y un dominio, según la documentación que no se pudo leer (NV). | Usar ya para pruebas puntuales. Usar tras el 15-12 para una URL estable, solo cuando se lea la condición del plan gratuito. | La dirección del túnel rápido no es estable (NV). El Mac debe estar encendido y conectado. El túnel con nombre exige el dominio en Cloudflare, con una acción del propietario sobre los servidores de nombres (ESTADO_Y_PENDIENTES, sección 2, punto 4). |
| Tailscale (incluido Funnel) | BSD-3-Clause, `tailscale/tailscale` main, LICENSE [V] | Sin fecha de release (NV) | El README leído no menciona Funnel [V]. Funnel, su precio y su límite no se pudieron leer (NV). | Vigilar. | Sirve para acceso privado entre dispositivos. Para un enlace público de pruebas, depende de leer Funnel y su plan gratuito. |
| localtunnel | MIT, `localtunnel/localtunnel` master, LICENSE [V] | Última publicación npm 2.0.2, del 18-09-2021 [V, registro npm] | El README indica que el subdominio pedido puede no concederse [V]. | Descartar. | Sin publicar desde 2021 [V]. Sin mantenimiento visible, y su disponibilidad no se puede garantizar para un entorno de pruebas estable. |
| ngrok | Licencia del agente NV. El repositorio `ngrok/ngrok-javascript` no tiene LICENSE en `main` (404) [V]. | Paquete npm `ngrok` 5.0.0-beta.2, del 07-05-2023 [V] | Planes, límites y condiciones no se pudieron leer (NV). | Descartar hasta leer sus términos. | Licencia del agente no verificada, con su plan gratuito y su precio sin leer. |

El camino más sencillo para pruebas puntuales es el túnel rápido de Cloudflare, que el proyecto ya usa. Para una URL que sobreviva a reinicios, la opción es el túnel con nombre de cloudflared, que tiene licencia permisiva leída. Lo que decide si sirve para el piloto es la condición de su plan gratuito y de su uso con datos de clientes, y eso se lee el 30-11-2026. Ningún túnel resuelve la disponibilidad del Mac, que es el riesgo mayor de esta configuración.

## 6. Bases Postgres gratuitas y gestionadas

| Opción | Licencia o condición leída | Límite conocido | Decisión | Riesgo |
|---|---|---|---|---|
| Supabase, plan gratuito | Servicio comercial. La cuenta del propietario tiene dos proyectos gratuitos activos, que es el máximo permitido por persona (V, captura del propietario según ESTADO_Y_PENDIENTES, sección 7). | Dos proyectos activos por persona entre todas sus organizaciones [V, misma fuente]. Pausa por inactividad y resto de límites: NV, pendiente de lectura. | Usar tras el 15-12, solo si se libera una cuota sin tocar otros productos, o usar el pago que el propietario apruebe. | No se puede crear el proyecto de pruebas sin pausar o borrar algo de otro producto, lo que el propietario ya descartó. |
| Neon | Repositorio `neondatabase/neon` con Apache-2.0 [V, LICENSE]. README: «serverless Postgres database platform», con almacenamiento separado de cómputo [V]. Cliente `@neondatabase/serverless` MIT [V, `neondatabase/serverless` main]; versión 1.2.2 publicada el 27-11-2026 [V, registro npm]. | Plan gratuito, horas de cómputo, región UE: NV, pendiente. | Vigilar, como segunda base Postgres gestionada candidata. | El servicio es comercial y sus condiciones no están leídas. Hay que comprobar región y tratamiento de datos antes de cualquier dato de cliente. |
| CockroachDB | CockroachDB Software License (CSL), no permisiva. Su texto limita el uso gratuito a «Limited Non-Production Use», es decir, desarrollo, pruebas o un único nodo [V, `cockroachdb/cockroach` master, LICENSE]. El README confirma que las versiones desde 24.3 se publican bajo CSL [V]. | No se leyó el plan en la nube (NV). | Descartar para el producto. | Licencia que impide el uso productivo en el software que OpskrOn despliegue. Además no es una base Postgres completa, dato NV. |
| Aiven (PostgreSQL) | No leído (NV). | No leído (NV). | Pendiente de lectura. | Sin datos. |
| PostgreSQL en Docker, local | PostgreSQL License [V, `postgres/postgres` master, COPYRIGHT]. Es permisiva y sin condiciones de uso comercial. | Sin límite de proveedor, limitada por el Mac. | Usar ya. | Solo local. No es accesible por internet. |

Postgres es la pieza común a todas las opciones, y su licencia es permisiva. Lo que difiere entre proveedores es el plan gratuito, la región y las condiciones de tratamiento de datos, que no se pudieron leer. La única fuente de límites de Supabase es la captura del propietario, y el resto de límites queda pendiente.

## 7. Alojamiento en la UE para datos de clientes

No se pudo leer ningún proveedor ni ninguna región (NV). El proyecto ya fijó en el documento de decisiones que Vercel se usa solo con regiones de la UE, sin Londres, y que el modelo de datos incorporará una región por cliente con Europa al inicio (ESTADO_Y_PENDIENTES, sección 3, D-027, dato del proyecto y no lectura externa de Vercel). El Mac del propietario queda en la UE por ubicación, pero no es un entorno accesible por internet ni estable, así que no sirve para datos de clientes. Este punto no se puede decidir hasta leer la región UE de Supabase, de Neon y del proveedor de hosting, el 30-11-2026.

## 8. Decisiones por opción y periodo

| Opción | Decisión | Límite | Riesgo |
|---|---|---|---|
| Supabase CLI y stack local con Docker en el Mac | Usar ya | Sin coste. Depende del Mac y de Colima. | Sin acceso público estable. |
| Compose oficial de Supabase en un equipo propio | Vigilar | Requisitos de hardware NV. | Operación, copias y actualizaciones a cargo de OpskrOn. |
| PostgreSQL local | Usar ya | Limitado al equipo. | Sin acceso público. |
| cloudflared, túnel rápido para pruebas | Usar ya | URL no estable (NV). | Depende del Mac encendido. |
| cloudflared, túnel con nombre | Usar tras el 15-12 si la lectura del plan lo permite | Requiere dominio en Cloudflare (NV). | Acción del propietario sobre los servidores de nombres. |
| Tailscale con Funnel | Vigilar | Funnel no leído (NV). | Sin datos de uso comercial. |
| localtunnel | Descartar | Sin publicar desde 2021 [V]. | Sin mantenimiento. |
| ngrok | Descartar hasta leer sus términos | Planes NV. | Licencia del agente sin verificar. |
| PocketBase | Descartar para el producto | Base SQLite, sin RLS [V]. | Choca con la sección 4 de `CLAUDE.md`. |
| Appwrite | Vigilar | Modelo de datos NV. | Decidir si su aislamiento cumple RLS. |
| Nhost | Vigilar | Permisos en Hasura. | Segundo sistema de permisos además de RLS. |
| Next.js con MIT leído | Usar ya | Sin límite de proveedor. | Ninguno de licencia. |
| Adaptador de Next.js para Cloudflare, MIT leído | Vigilar | Límites del plan NV. | Pendiente de leer el plan. |
| Cloudflare Workers y Pages, Netlify, Fly.io, Render, Railway | Pendiente de lectura el 30-11-2026 | NV | NV |
| Vercel Hobby | Pendiente de lectura el 30-11-2026 | Condición de uso comercial NV | Contradicción con el dato de plan Pro del propietario |
| Supabase gratuito (dos proyectos) | Usar tras el 15-12 solo con cuota libre | Dos proyectos activos por persona [V] | No hay cuota libre hoy. |
| Neon | Vigilar | Plan NV | Región UE y datos NV. |
| CockroachDB | Descartar para el producto | CSL, uso no productivo [V] | Licencia que impide producción. |
| Aiven | Pendiente de lectura el 30-11-2026 | NV | NV |

## 9. Riesgos transversales y revisión legal

El primer riesgo es la disponibilidad. Un entorno en el Mac se apaga, cambia de red y depende de un solo equipo, de modo que no es estable para un piloto con clientes. El segundo riesgo es la operación de un stack propio: Supabase autoalojado implica que OpskrOn asume copias, parches y la seguridad de Studio y de la API, que en Supabase gestionado asume el proveedor. El tercer riesgo es el de los datos de terceros: un plan gratuito puede estar limitado a uso no comercial, y un tratamiento de datos fuera de la UE requiere cláusulas que hoy no se pueden verificar. Ningún dato real de personas debe entrar en ninguna de estas opciones antes de la lectura de condiciones y de la revisión jurídica.

Sobre licencias, ninguno de los componentes evaluados tiene licencia AGPL, GPL o BSL. CockroachDB usa una licencia propia que impide la producción y queda descartada para el producto. Si el propietario quiere un servicio de infraestructura propio sin modificar, por ejemplo el compose de Supabase, esa decisión se señala para revisión legal de responsabilidades y de encargo de tratamiento, no de licencia de software.

## 10. Reservas para futuras actualizaciones

Estas piezas son útiles, están leídas y no se usan todavía. Cada una lleva su licencia leída y su enlace.

- Supabase Postgres `supabase/postgres`, licencia PostgreSQL, https://raw.githubusercontent.com/supabase/postgres/master/LICENSE. Reserva para la base local y para el piloto autoalojado.
- Nhost, MIT, https://raw.githubusercontent.com/nhost/nhost/main/LICENSE. Reserva por si el proyecto acepta un segundo sistema de permisos.
- Appwrite, BSD-3-Clause, https://raw.githubusercontent.com/appwrite/appwrite/main/LICENSE. Reserva para una comparación de modelo de datos.
- Neon, Apache-2.0, https://raw.githubusercontent.com/neondatabase/neon/main/LICENSE. Reserva como segunda Postgres gestionada.
- cloudflared, Apache-2.0, https://raw.githubusercontent.com/cloudflare/cloudflared/master/LICENSE. Reserva para el túnel con nombre.
- Tailscale, BSD-3-Clause, https://raw.githubusercontent.com/tailscale/tailscale/main/LICENSE. Reserva para acceso privado entre equipos de prueba.
- `@opennextjs/cloudflare`, MIT, https://raw.githubusercontent.com/opennextjs/opennextjs-cloudflare/main/LICENSE. Reserva para el alojamiento de la PWA si se elige Cloudflare.
- Wrangler, MIT o Apache-2.0, https://raw.githubusercontent.com/cloudflare/workers-sdk/main/LICENSE-MIT. Reserva como herramienta de despliegue.
- Supabase CLI, MIT, https://raw.githubusercontent.com/supabase/cli/main/LICENSE. Ya en uso.

## 11. Esfuerzo que evita

El esfuerzo que evita no se puede cuantificar con datos de esta sesión (NV). Montar un entorno propio estable con copias, parches, túnel con nombre y una base gestionada es trabajo de infraestructura que no se ha medido en este proyecto. El ahorro concreto de este estudio es no construir una base de autenticación ni un gateway propios, y eso depende de que el compose oficial de Supabase funcione en el equipo que se elija, lo que todavía no se ha probado.

## 12. Dudas abiertas y lo que queda por leer el 30-11-2026

Lo que queda por leer, en orden de prioridad: los precios y límites del plan gratuito de Cloudflare Workers y Pages, Netlify, Fly.io, Render y Railway; la condición de uso comercial de Vercel Hobby; el plan gratuito de Supabase con pausa por inactividad y la región UE; el plan de Neon y su región UE; el plan de Aiven; el plan de Tailscale Funnel; los términos de ngrok; los requisitos de hardware del compose de Supabase; y la condición del túnel con nombre de cloudflared. Para leerlo hace falta que el propietario permita esos dominios en la configuración de red de la sesión. Además, la fecha de release de los servidores (Supabase, PocketBase, cloudflared, Tailscale) queda pendiente mientras la API de GitHub no esté habilitada.

Dudas para el propietario. Primera: su dato de que el plan de Vercel es Pro (ESTADO_Y_PENDIENTES, sección 2, punto 6) no encaja con la instrucción de no contratar Vercel hasta el 15-12-2026. Hay que confirmar cuál es el estado real antes de decidir. Segunda: si acepta el uso de un Mac encendido como entorno de pruebas accesible, o si prefiere una máquina virtual gratuita, lo que exige leer antes qué proveedor la ofrece. Tercera: si permite los dominios bloqueados para leer precios el 30-11-2026. Cuarta: si el dominio `kantenops.com` puede pasar a Cloudflare para un túnel con nombre, lo que exige su acción sobre los servidores de nombres.

## Anexo A. Fuentes leídas hoy (V)

Licencias, leídas el 29-11-2026:
- https://raw.githubusercontent.com/supabase/supabase/master/LICENSE
- https://raw.githubusercontent.com/supabase/cli/main/LICENSE
- https://raw.githubusercontent.com/supabase/postgres/master/LICENSE
- https://raw.githubusercontent.com/supabase/auth/master/LICENSE
- https://raw.githubusercontent.com/supabase/postgrest/main/LICENSE
- https://raw.githubusercontent.com/supabase/realtime/main/LICENSE
- https://raw.githubusercontent.com/supabase/storage/master/LICENSE
- https://raw.githubusercontent.com/supabase/edge-runtime/main/LICENSE
- https://raw.githubusercontent.com/supabase/postgres-meta/master/LICENSE
- https://raw.githubusercontent.com/supabase/supavisor/main/LICENSE
- https://raw.githubusercontent.com/pocketbase/pocketbase/master/LICENSE.md
- https://raw.githubusercontent.com/appwrite/appwrite/main/LICENSE
- https://raw.githubusercontent.com/nhost/nhost/main/LICENSE
- https://raw.githubusercontent.com/nhost/hasura-storage/main/LICENSE
- https://raw.githubusercontent.com/nhost/cli/main/LICENSE
- https://raw.githubusercontent.com/hasura/graphql-engine/master/LICENSE
- https://raw.githubusercontent.com/envoyproxy/envoy/main/LICENSE
- https://raw.githubusercontent.com/imgproxy/imgproxy/master/LICENSE
- https://raw.githubusercontent.com/cloudflare/cloudflared/master/LICENSE
- https://raw.githubusercontent.com/tailscale/tailscale/main/LICENSE
- https://raw.githubusercontent.com/localtunnel/localtunnel/master/LICENSE
- https://raw.githubusercontent.com/neondatabase/neon/main/LICENSE
- https://raw.githubusercontent.com/neondatabase/serverless/main/LICENSE
- https://raw.githubusercontent.com/cockroachdb/cockroach/master/LICENSE
- https://raw.githubusercontent.com/postgres/postgres/master/COPYRIGHT
- https://raw.githubusercontent.com/opennextjs/opennextjs-cloudflare/main/LICENSE
- https://raw.githubusercontent.com/cloudflare/workers-sdk/main/LICENSE-MIT y LICENSE-APACHE
- https://raw.githubusercontent.com/vercel/next.js/canary/license.md
- https://raw.githubusercontent.com/ngrok/ngrok-javascript/main/LICENSE (404, sin archivo)

README y archivos de configuración, leídos hoy:
- https://raw.githubusercontent.com/supabase/supabase/master/docker/docker-compose.yml
- https://raw.githubusercontent.com/supabase/supabase/master/README.md
- https://raw.githubusercontent.com/pocketbase/pocketbase/master/README.md
- https://raw.githubusercontent.com/appwrite/appwrite/main/README.md
- https://raw.githubusercontent.com/nhost/nhost/main/README.md
- https://raw.githubusercontent.com/cloudflare/cloudflared/master/README.md
- https://raw.githubusercontent.com/tailscale/tailscale/main/README.md
- https://raw.githubusercontent.com/localtunnel/localtunnel/master/README.md
- https://raw.githubusercontent.com/neondatabase/neon/main/README.md
- https://raw.githubusercontent.com/cockroachdb/cockroach/master/README.md

Registro de npm, metadatos de versión y fecha leídos hoy: `supabase` 3.4.0 (24-11-2026), `pocketbase` 0.29.0 (11-11-2026), `appwrite` 29.5.0 (26-11-2026), `@nhost/nhost-js` 4.10.0 (27-11-2026), `nhost` 0.1.11 (27-12-2023), `wrangler` 4.169.1 (29-11-2026), `@opennextjs/cloudflare` 1.20.19 (25-11-2026), `localtunnel` 2.0.2 (18-09-2021), `ngrok` 5.0.0-beta.2 (07-05-2023), `@neondatabase/serverless` 1.2.2 (27-11-2026), `next` 16.4.6 (09-11-2026), `@supabase/supabase-js` 2.119.2 (19-11-2026). Todas en https://registry.npmjs.org/<paquete>.

Dominios que no resolvieron (no se intentó otra vía): developers.cloudflare.com, www.netlify.com, fly.io, render.com, railway.com, vercel.com, supabase.com, neon.tech, tailscale.com, ngrok.com, www.cockroachlabs.com, aiven.io, pocketbase.io, appwrite.io. La API de GitHub (api.github.com) devuelve 403 en esta sesión.
