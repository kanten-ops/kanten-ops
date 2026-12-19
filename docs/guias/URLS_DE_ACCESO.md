# Direcciones de acceso de OpskrOn por perfil

Fecha: 19-12-2026. Esta guía no lleva contraseñas, códigos ni secretos. Complementa `docs/guias/ACCESOS_Y_ROLES.md`, que explica los roles y cuántas cuentas conviene tener. Cada dato lleva su marca: V leído en el código de `src/app`, en `src/lib/rutas.ts` o en `src/app/manifest.ts`, R razonado por el equipo a partir del comportamiento habitual de los navegadores, NV sin comprobar.

Dos advertencias de partida. Las direcciones usan el dominio previsto `https://app.opskron.com`; no se ha comprobado que el dominio publicado responda hoy con la versión actual de la rama de trabajo (NV). Y no existe un proxy ni un middleware que decida rutas (V, no hay `proxy.ts` ni `middleware.ts` en el repositorio): cada zona se protege dentro de la propia aplicación. Su marco (`layout.tsx`) manda a `/acceso` a quien no tiene sesión o no ha completado el segundo factor, y a la pantalla de su rol a quien entra en una zona que no es la suya (V, `src/lib/rutas.ts`, función `puedeEntrar`). La entrada `https://app.opskron.com/` no tiene contenido propio: lleva a cada persona a su pantalla según el rol que confirma el servidor (V, `src/app/page.tsx`). Por eso la dirección de inicio de la aplicación instalada es una sola para todos los perfiles (V, `start_url` de `src/app/manifest.ts`).

## 1. Una dirección por perfil

| Perfil | Dirección | Segundo factor para entrar |
|---|---|---|
| Operario | `https://app.opskron.com/app` | Opcional |
| Supervisor | `https://app.opskron.com/consola/planificacion` | Opcional |
| Dispatcher o call center | `https://app.opskron.com/consola/coordinacion` | Opcional |
| Administrador de la empresa | `https://app.opskron.com/consola/planificacion` | Obligatorio para actuar |
| Administrador de grupo | `https://app.opskron.com/grupo` | Obligatorio |
| Superadministrador de plataforma | `https://app.opskron.com/plataforma/empresas` | Obligatorio |
| Quiosco de la sede | `https://app.opskron.com/quiosco` | Opcional para el supervisor, obligatorio para el administrador |
| Alta de empresa | `https://app.opskron.com/alta` | Se configura después, en el primer acceso del administrador |
| Invitación por código | `https://app.opskron.com/acceso/invitacion` | Según el rol de la invitación |
| Recuperar acceso | `https://app.opskron.com/acceso/invitacion/recuperar` | No lo pide ni lo cambia |
| Privacidad | `https://app.opskron.com/privacidad` | No, es pública |
| Diagnóstico del móvil | `https://app.opskron.com/diagnostico` | No, solo en el APK |

La pantalla de inicio de cada rol sale de `destinoPorRol` y las condiciones del segundo factor de `exigeSegundoFactor` (V, `src/lib/rutas.ts`). Todas las personas con cuenta entran siempre por `https://app.opskron.com/acceso`; las direcciones de la tabla son adonde llegan o adonde pueden ir directamente con la sesión iniciada.

## 2. Detalle de cada dirección

**Operario.** Va dirigida a quien ficha: trabajadoras y trabajadores con cuenta. Muestra su turno de hoy, el botón de fichar, el saldo de vacaciones, solicitudes, tablón, tareas y chat, con la barra de pestañas Inicio, Turnos, Fichaje, Solicitudes y Más (V, `src/app/app/layout.tsx`). Un supervisor con ficha de trabajador también puede entrar en `/app` (V, `puedeEntrar`). El segundo factor es opcional salvo que la política de acceso de su empresa lo pida.

**Supervisor.** Va dirigida a quien vigila una o varias sedes. Muestra la consola con el cuadrante, las solicitudes, las ausencias, los contadores, los informes y los métodos de fichaje de las sedes de su ámbito (V, `docs/guias/ACCESOS_Y_ROLES.md`). Desde la misma sesión puede abrir `/quiosco` en la tableta de su sede.

**Dispatcher o call center.** Va dirigida a quien coordina todas las sedes. Muestra la pantalla de coordinación: turnos de hoy, incidencias, rondas y mensajes (V, `destinoPorRol`). No gestiona personas ni configuración.

**Administrador de la empresa.** Va dirigida a quien contrata y configura: sedes, personas, altas e invitaciones, métodos de fichaje, planificación, nómina, acceso y dispositivos, privacidad, facturación y periodo de gracia. Entra en `/consola/planificacion`. Sin segundo factor la sesión puede leer su estado pero no actuar (V, `exigeSegundoFactor`). Quien acaba de dar de alta su empresa llega una sola vez a `https://app.opskron.com/primeros-pasos`, la guía del primer día, que solo ve el administrador (V, `src/app/acceso/page.tsx` y `src/app/primeros-pasos/layout.tsx`).

**Administrador de grupo.** Va dirigida a quien supervisa varias empresas de un mismo grupo. Muestra cifras agregadas por empresa y la facturación consolidada, sin datos de personas; con menos de tres trabajadores activos en una empresa escribe «Reservado» en lugar de cifras (V, D-096 y `src/app/grupo/layout.tsx`). Una cuenta que solo administra un grupo entra en `/grupo` y en ningún otro sitio (V, `puedeEntrar`). Lo invita el administrador de un grupo existente y acepta la invitación con segundo factor y el texto de consentimiento vigente.

**Superadministrador de plataforma.** Va dirigida al personal de OpskrOn. Muestra las empresas con su plan y estado y, en el menú de la zona, Soporte, Auditoría, Importar personas, Plan Gratis y Periodo de gracia (V, `src/app/plataforma/layout.tsx`). No lee datos de una empresa sin una sesión de soporte que abre el administrador de esa empresa (V, D-100).

**Quiosco.** Va dirigida a una tableta fija en la sede. La abre un supervisor o el administrador, deja la sesión iniciada y muestra el teclado de PIN y el código QR de fichaje; las personas fichan sin iniciar sesión (V, `src/app/quiosco/layout.tsx`, que solo admite esos dos roles). La dirección del código QR es `https://app.opskron.com/quiosco/qr`. Cualquier otro rol que la abra vuelve a `/app`.

**Alta de empresa.** Va dirigida a quien crea una empresa nueva, sin cuenta previa. Pide correo y contraseña, envía un código de seis cifras al correo para confirmarlo y después pide los datos de la empresa y la aceptación de los términos. Con `?plan=` y, si hace falta, `&modalidad=` y `&c=` conserva el plan elegido en el sitio público hasta el final del alta (V, `leerIntencion` en `src/altas/alta-publica.ts`).

**Invitación por código.** Va dirigida a quien recibe de su empresa un código de 12 letras y números. Si la persona abre el enlace con `?c=` seguido del código, el campo llega relleno; si no, lo escribe. Comprueba el código, muestra el nombre de la empresa y la sede, y pide correo y contraseña para crear la cuenta (V, `src/componentes/altas/CanjeCodigo.tsx`). Al terminar entra en `/app`.

**Recuperar acceso.** Va dirigida a quien perdió su contraseña. Pide el código de recuperación que le da su administrador y una contraseña nueva. Cambia la contraseña y cierra sus sesiones, pero no toca el segundo factor (V, `docs/guias/ACCESOS_Y_ROLES.md`, sección 5). También acepta `?c=` con el código.

**Privacidad.** Va dirigida a cualquier persona, con o sin cuenta. Muestra «Cómo se usan tus datos» en su versión completa y no exige sesión (V, `src/app/privacidad/page.tsx`).

**Diagnóstico del móvil.** Va dirigida al equipo y al propietario, para comprobar una por una las capacidades del teléfono. Solo muestra el panel «Pruebas del móvil», el estado de la red y la cola sin conexión en la compilación del contenedor, es decir, dentro del APK, donde la pantalla de entrada enlaza a ella. En la aplicación web publicada muestra únicamente un texto provisional de la primera subetapa (V, `src/app/diagnostico/page.tsx` y `src/componentes/EnlacePruebasMovil.tsx`), así que no es una dirección para clientes.

Existen además dos direcciones públicas que no son de ningún perfil: `https://app.opskron.com/r?t=` y `https://app.opskron.com/v?t=` abren un informe de rondas o de visita con un enlace no adivinable que genera la empresa para su cliente final (V, `src/app/r/page.tsx` y `src/app/v/page.tsx`). No se anotan aquí enlaces reales.

## 3. Cómo se ve la aplicación en un ordenador

En un navegador de escritorio (pantalla de al menos 900 píxeles y puntero fino), `/acceso`, `/alta`, `/primeros-pasos` y todo `/app/...` se muestran dentro de un teléfono de 390 por 844 píxeles centrado en la página, para verlos como en un móvil. La consola, la plataforma, el grupo y el quiosco siguen a pantalla completa. En un móvil real, en una ventana estrecha y en el APK no hay marco. Añadir `?vista=completa` a la dirección lo desactiva durante esa visita (V, `src/componentes/MarcoMovil.tsx` y `src/app/globals.css`; comprobado con Playwright a 1440 y 390 píxeles, no en un teléfono real).

## 4. Instalar la aplicación web en el teléfono

La aplicación web es una PWA: se abre en el navegador y se puede instalar sin tienda. Al abrirla instalada, arranca en `https://app.opskron.com/` y esa dirección lleva a la pantalla del rol. Los pasos son los habituales de cada sistema (R) y no se han probado en un teléfono real (NV).

**Android con Chrome.**
1. Abre `https://app.opskron.com/acceso` en Chrome.
2. Pulsa los tres puntos de la esquina superior.
3. Elige «Instalar aplicación» o, si no aparece, «Añadir a la pantalla de inicio».
4. Confirma. El icono de OpskrOn queda en la pantalla de inicio y se abre sin la barra del navegador.

**iPhone con Safari.**
1. Abre `https://app.opskron.com/acceso` en Safari. En iPhone la instalación desde un navegador que no sea Safari depende de la versión del sistema.
2. Pulsa el botón Compartir, el cuadrado con la flecha hacia arriba.
3. Desplaza la lista y elige «Añadir a pantalla de inicio».
4. Pulsa «Añadir». El icono queda en la pantalla de inicio.

Dos límites que conviene decir a quien instale. La lectura de etiquetas NFC en el navegador depende del navegador y del teléfono; el APK la hace de forma nativa y nunca se ha abierto en un teléfono real (NV, `docs/guias/ACCESOS_Y_ROLES.md`, sección 3). Y para trabajar sin red con la cola cifrada conviene instalar la aplicación y abrirla una vez con conexión, de modo que sus pantallas queden guardadas (V, lista de precarga en `next.config.ts`).

## 5. Contraseñas y códigos con ojo

Todos los campos de contraseña y de código de la aplicación llevan un botón de ojo para mostrar u ocultar lo escrito: entrada, alta y repetición, recuperación, invitación, código del segundo factor, aprobación de un dispositivo nuevo, reautenticación y la clave del asistente externo. Un código se vuelve a ocultar solo al salir del campo; una contraseña se queda como la dejó la persona. El teclado de PIN del quiosco no lleva ojo a propósito: muestra puntos en una tableta compartida y quien teclea ya ve las cifras que toca.
