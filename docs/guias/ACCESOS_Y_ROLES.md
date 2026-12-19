# Accesos y roles de OpskrOn

Fecha: 19-12-2026. Esta guía no lleva contraseñas ni secretos. Las cuentas de prueba del proyecto de ensayo `opskron-ensayo` están en un archivo aparte fuera del repositorio. Cada afirmación lleva su marca: V leído en el código o comprobado contra el ensayo, R razonado por el equipo a partir del modelo de datos, NV sin comprobar.

## 1. Los roles y qué ve cada uno

Una cuenta tiene un solo rol activo en una sola empresa (V, `core.rol_usuario`). Una persona puede tener roles adicionales dentro de su empresa y alternar con el selector de rol de la cabecera (V, `api.dar_rol_adicional` y `api.cambiar_rol`). El rol sale de la base y no del navegador: el servidor lo confirma contra la tabla de roles en cada llamada.

| Rol | Pantalla de inicio | Qué ve y qué puede hacer | Segundo factor |
|---|---|---|---|
| Superadministrador de plataforma | `/plataforma/empresas` | Todas las empresas con su plan y estado, altas, módulos, plan Gratis, importación, auditoría de plataforma y periodo de gracia. No lee datos de una empresa sin una sesión de soporte que abre el administrador de esa empresa (D-100). | Obligatorio |
| Administrador de la empresa | `/consola/planificacion` | Todo lo de su empresa: sedes, zonas, personas, altas e invitaciones, métodos de fichaje, planificación, nómina, acceso y dispositivos, privacidad y derechos, facturación, soporte, periodo de gracia. Es el único que cambia configuración y da altas. | Obligatorio para actuar |
| Supervisor | `/consola/planificacion` | Las sedes de su ámbito: cuadrante, solicitudes, ausencias, contadores, informes y métodos de fichaje de esas sedes. Abre el quiosco de su sede. | Opcional |
| Dispatcher o call center | `/consola/coordinacion` | Coordinación de todas las sedes: turnos de hoy, incidencias, rondas y mensajes. No gestiona personas ni configuración. | Opcional |
| Operario | `/app` | Su turno, su fichaje, sus solicitudes y ausencias, tareas, tablón y chat. Nada de otras personas. | Opcional |
| Administrador de grupo | `/grupo` | Agregados por empresa del grupo: trabajadores activos, horas, incidencias, módulos y facturación consolidada. Con menos de tres trabajadores activos en una empresa no recibe horas, incidencias ni alertas (D-096). No tiene empresa y no ve datos de personas. | Obligatorio |

El segundo factor es obligatorio para el administrador de empresa, el superadministrador y el administrador de grupo (V, `exigeSegundoFactor` en `src/lib/rutas.ts`). Sin él, la sesión puede leer su estado pero no actuar. El segundo factor puede ser el código de una aplicación de autenticación o una llave del dispositivo (huella o rostro del teléfono).

## 2. Cuántos usuarios conviene tener por cliente real

Las cifras de mínimo y recomendado son razonadas por el equipo con el modelo de datos y los topes de D-094 (R). Ningún cliente real las ha puesto a prueba.

| Rol | Mínimo | Recomendado | Razón |
|---|---|---|---|
| Administrador de empresa | 1 | 2, titular y respaldo, ambos con segundo factor | Solo el administrador da altas, cambia configuración y confirma el acta del periodo de gracia. Con un único administrador, perder su segundo factor o su teléfono deja a la empresa sin quien configure (sección 5). Dos cuentas distintas, en teléfonos distintos y con una llave de dispositivo además del código de la aplicación, cubren el caso. Más de tres amplía la superficie sin ganar nada. |
| Supervisor | 0 con una sola sede pequeña | Uno por sede, y uno por turno si la sede abre más de un turno | El rol del supervisor tiene un ámbito de sedes (V, `ops_sedes`). Quien vigila una sede ve solo esa. Un supervisor por turno evita compartir cuentas, que rompería la trazabilidad de quién aprobó qué. |
| Dispatcher | 0 | 1 si hay varias sedes con incidencias que coordinar; 3 si se cubre 24 horas | Es un rol transversal a todas las sedes. Solo aporta si alguien coordina. |
| Operario | El que ficha | Una cuenta por persona | Quien ficha desde su móvil necesita cuenta. Quien ficha con PIN en el quiosco o con tarjeta NFC en la tableta de la sede puede no tener cuenta. Una cuenta compartida impide saber quién fichó. |
| Administrador de grupo | 1 | 2 | La plataforma admite hasta 10 por organización (V, `grupo.anadir_administrador`) y no deja retirar al último. Uno es suficiente para empezar; dos evitan quedarse sin acceso. |
| Superadministrador de plataforma | 1 | 2, ambos con segundo factor | Son las personas de OpskrOn que dan de alta, prorrogan y activan módulos. No se comparte la cuenta. |

Topes de D-094 que condicionan esto (V en el sitio y la matriz de planes; en la base solo existe el valor 5 de Gratis): el plan Gratis admite 5 trabajadores y 1 centro, con lo que un cliente Gratis tiene en la práctica un administrador y hasta cuatro operarios más; Esencial y los superiores no tienen tope de trabajadores. Los dispositivos por persona tienen un límite configurable por rol, con valores por defecto de 1 para el operario y 3 para supervisor, dispatcher y administrador (V, `acceso.ajustes`).

## 3. Sitio, PWA y APK

* **El sitio `opskron.com`** es público, informativo y sin inicio de sesión. Explica el producto, los precios y las políticas, y lleva una demostración propia con datos de ejemplo. No contiene datos de ningún cliente y no tiene cuentas.
* **La PWA en `app.opskron.com`** es la aplicación completa, la misma para todos los roles. Funciona en el navegador sin instalar nada y se puede instalar desde el navegador en el móvil o en el ordenador. Tiene la consola de administración, la app del trabajador, el quiosco y la zona de plataforma. En el navegador la lectura de etiquetas NFC depende del navegador y del teléfono (NV, no se probó en teléfonos reales).
* **El APK** es la misma aplicación empaquetada con Capacitor. Añade lo que el navegador no da bien: lectura NFC, cámara y almacenamiento cifrado nativos. La versión de depuración se llama OpskrOn Dev y no es la que irá a una tienda. Nunca se ha abierto en un teléfono real (NV).

Cuál usar: el administrador y el supervisor trabajan en la consola desde un ordenador, con la PWA. El operario usa el APK en su móvil cuando necesita NFC o trabajar sin red, y la PWA el primer día o cuando no puede instalar nada. El quiosco es una tableta con la PWA abierta en `/quiosco`.

## 4. Cómo se entra por cada vía

1. **PWA o ordenador.** Abre `https://app.opskron.com/acceso`, escribe correo y contraseña y pulsa Entrar. Si tu rol exige segundo factor, escribe el código de seis cifras de tu aplicación de autenticación. Una cuenta nueva configura el segundo factor la primera vez.
2. **APK.** Abre la aplicación, escribe lo mismo en la pantalla de acceso. Si el administrador exige vincular dispositivos, el primer acceso de un dispositivo nuevo pide aprobación (V, `acceso.ajustes`, modo «avisar» por defecto).
3. **Quiosco.** Un supervisor o administrador entra en la tableta, abre `/quiosco` y la deja con la sesión iniciada. Las personas fichan con su PIN de cuatro cifras o con su tarjeta NFC. El trabajador no inicia sesión en la tableta.
4. **Alta de una persona nueva.** El administrador crea su ficha, emite una invitación con el rol (operario, supervisor o dispatcher) y la persona canjea el código con su correo y una contraseña. El administrador de respaldo se hace dando el rol de administrador a una persona que ya tiene cuenta.
5. **Administrador de grupo.** Lo invita el administrador de un grupo existente. La cuenta acepta la invitación con segundo factor y el texto de consentimiento vigente.

## 5. Si se pierde el segundo factor

* **Contraseña perdida.** La persona usa «He perdido mi acceso» con un código de recuperación que le da su administrador (V). Esto cambia la contraseña y cierra sus sesiones, pero no toca el segundo factor.
* **Segundo factor perdido de un administrador.** No hay hoy una pantalla que lo restablezca (NV, no se halló en el código). La vía es otra llave de dispositivo registrada de antemano en Acceso y dispositivos, que cuenta como segundo factor, o que quien opera la plataforma elimine el factor perdido con la API de administración de Auth tras comprobar la identidad de la persona fuera de la aplicación. Hace falta cerrar este hueco antes de un cliente real. Hasta entonces, la recomendación de la sección 2 de tener dos administradores y una llave de dispositivo es la mitigación.
* Al dar de alta el segundo factor, añade el mismo secreto en dos dispositivos o guarda los códigos de recuperación de tu aplicación de autenticación.

## 6. Higiene de las cuentas de prueba

1. Las cuentas de prueba son solo del proyecto de ensayo. No existen en producción y no se crean allí.
2. Usan un dominio inventado que no recibe correo. Nunca se sustituye por un correo real de una persona.
3. Los datos son de ejemplo: ninguna persona, sede ni identificador fiscal es real. No se cargan datos reales en el ensayo.
4. Las contraseñas y los secretos del segundo factor viven en un archivo fuera del repositorio, con permisos de lectura solo para su dueño. Nunca se pegan en un chat, un ticket ni un commit.
5. Antes de cualquier piloto con datos reales se rotan o se borran estas cuentas, se rotan las claves de servicio y la clave JWT del ensayo y se cierran sus sesiones.
6. Una cuenta por rol y por persona: no se comparten entre personas del equipo para no perder quién hizo qué.
7. Mientras el correo de Auth no esté configurado, el ensayo da por confirmado cualquier correo. Por eso no se abre el alta a personas reales hasta tener SMTP.
8. El periodo de gracia de la empresa de ejemplo vence el 18-01-2027. Pasado ese día y sin acta confirmada se cierran las altas nuevas de personas y dispositivos y los cambios de configuración de esa empresa, pero no el fichaje. La plataforma lo reabre desde su pantalla de periodo de gracia.
