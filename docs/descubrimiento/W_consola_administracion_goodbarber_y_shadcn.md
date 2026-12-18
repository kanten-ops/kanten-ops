# Consola de administración del cliente: modelo GoodBarber y plantillas shadcn (7-12-2026)

Nota de descubrimiento pedida por el propietario, que propone GoodBarber como ejemplo de plataforma que entrega a cada administrador las opciones para gestionar su propia aplicación, y pide que la primera interfaz de OpskrOn se haga con plantillas de Vercel o de shadcn.io, shadcnspace.com y allshadcn.com. Cumple la regla de descubrimiento de CLAUDE.md, sección 9. Marcas: V leído en la fuente, R extracto de buscador o fuente secundaria, NV sin verificar.

## 1. Qué aporta GoodBarber como modelo

Los datos proceden de extractos de buscador sobre la ayuda y la web de GoodBarber (R), no de una lectura completa de su panel. Es un constructor de aplicaciones nativas sin código que reserva al cliente un back office propio, con unas 190 extensiones activables, previsualización y envío de notificaciones, gestión de usuarios con notas por cliente y segmentación de avisos, un asistente de IA, un servidor MCP para administrar la aplicación conversando, un modo avanzado, un panel de revendedor y secciones con HTML y JavaScript propios. Declara que el cliente conserva sus contenidos y que no cobra comisión (R).

La idea que OpskrOn toma es de estructura, no de producto: el administrador del cliente es quien configura su aplicación, sin intervención de OpskrOn, dentro de límites que fija la plataforma. Lo que cada pieza equivale en OpskrOn:

| Opción de GoodBarber (R) | Equivalente en OpskrOn | Decisión |
|---|---|---|
| Extensiones activables | Módulos por feature flag y tenant (NFC, cuadrantes, check-in, asistente sobre manuales) | Se adopta el patrón. Ya existe en CLAUDE.md, secciones 2 y 11. |
| Gestión de usuarios y notas | Trabajadores, roles (cinco) y centros | Se adopta, con la separación de funciones ya probada en la 1.5a. |
| Notificaciones con segmentación | Avisos a operarios por sede, turno o rol | Se adopta como avisos operativos, nunca como evaluación de personas (nota de capa de IA). |
| Panel de revendedor | Panel de SuperAdmin de plataforma | Se construye aparte y sin acceso a la evidencia de ningún tenant. |
| Apariencia de la aplicación | Marca del tenant: nombre, logotipo y colores | Se adopta con un conjunto cerrado de ajustes. |
| HTML y JavaScript propios del cliente | No existe | **Se descarta.** Código del cliente dentro de una aplicación que firma evidencia rompe el aislamiento y la cadena de confianza. |
| Asistente de IA y servidor MCP | Capa de IA de OpskrOn | Queda fuera de esta consola y sujeto a la nota de diseño de la capa de IA. |
| Contenidos propiedad del cliente | Exportación del libro y verificador público | Ya es principio del producto: la evidencia es del tenant y es verificable sin OpskrOn. |

## 2. Plantillas candidatas y licencias leídas

Se leyó el archivo `LICENSE` de las dos candidatas principales, a través de `raw.githubusercontent.com` el 7-12-2026.

* **Studio Admin** (`arhamkhnz/next-shadcn-admin-dashboard`): licencia **MIT**, derechos de Mohammed Arham Khan, 2024 (V, texto leído). Next.js 16, TypeScript, Tailwind CSS 4 y shadcn/ui, con más de 25 pantallas, menú lateral plegable, anchura de contenido variable, ajustes de tema y plantillas de acceso. Hay ediciones separadas para Radix, Base UI y React Aria (R, ficha de shadcn.io). Pantallas de demostración de CRM, finanzas y comercio electrónico que OpskrOn no necesita.
* **Shadcn UI Kit, edición gratuita** (`bundui/shadcn-ui-kit`): licencia **MIT**, derechos de Mohd. Nisab, 2024 (V, texto leído). La edición de pago, con otra licencia, no se toca.
* **Otras que figuran como MIT en la ficha de shadcn.io (R, sin leer su LICENSE):** Shadboard, Tailwind Admin, Horizon AI, un panel de Vite y otro con landing. Quedan como reserva y no se incorporan sin leer su archivo.

Hechos sobre los sitios que pidió el propietario:

* **shadcn.io** (V, ficha leída): el directorio es gratuito y no concede licencia a las plantillas de terceros, de modo que manda el `LICENSE` de cada repositorio. Su plan Pro cuesta, al año, 389 dólares el Individual (solo uso personal y de código abierto), 789 el Team y 1589 el Organization, con uso comercial desde el Team. No se compra: OpskrOn construye sobre los 35 componentes de la fase 1 y sobre lo MIT.
* **shadcnspace.com** (R): ofrece bloques y plantillas gratuitos de código abierto y planes de pago. No se ha leído ninguna licencia concreta, así que no se incorpora nada de allí todavía.
* **allshadcn.com** (R): directorio que enlaza recursos, cada uno con su licencia. Sirve para encontrar, no para adoptar.
* **Plantillas de Vercel:** siguen la regla de la nota U, caso por caso y solo con MIT leída. Ninguna que traiga su propia autenticación, organizaciones o cobro se adopta, porque chocaría con el aislamiento por `tenant_id` de CLAUDE.md, sección 4.

## 3. Decisión: adaptar, no clonar

Se **adapta Studio Admin como referencia del armazón** (menú lateral, cabecera, tablas con filtros y ajustes de tema) y se completa con los componentes de shadcn ya catalogados. Se **construye a medida** todo lo que depende del dominio de OpskrOn: política de presencia en tres niveles, dispositivos, revocación, correcciones con segunda aprobación, ausencias y turnos. Se descarta todo lo de demostración de otros sectores y cualquier autenticación de la plantilla, porque la identidad la resuelve Supabase Auth con el claim firmado del JWT.

Condiciones antes de copiar una sola línea:

1. Conservar el aviso de copyright y el texto MIT en un archivo de licencias de terceros, que es lo único que la licencia exige.
2. Revisar los activos del repositorio uno a uno (imágenes, fuentes, iconos) y quedarse con código y estilos propios. Hasta hacerlo, la ausencia de activos con otra licencia es NV.
3. Pasar las dependencias por `npm run licenses` y rechazar cualquier AGPL, GPL o BSL (D-045).
4. Comprobar que la versión de Next.js y de React de la plantilla coincide con la del repositorio, 16.4.6 en la raíz y en `sitio/`, y que la interfaz sigue funcionando sin red y sin acceso a servicios externos de la plantilla.

## 4. Alcance propuesto de la consola del administrador del tenant

Se alinea con la subetapa 1.7 y con CLAUDE.md, secciones 4, 5, 6 y 11. Es una propuesta del equipo y no cambia el alcance completo.

1. **Inicio:** estado del día, alertas abiertas, terminales sin conexión reciente y pendientes de aprobar.
2. **Centros y zonas:** altas, bajas, geocercas, códigos y placas asociadas.
3. **Personas y roles:** altas y bajas de trabajadores, asignación de los cinco roles, aviso de combinaciones que rompen la separación de funciones.
4. **Dispositivos:** códigos de alta de un solo uso, estado, revocación inmediata y borrado remoto.
5. **Política de presencia:** plantillas estándar de OpskrOn, ajustes del tenant y ajustes por centro, con los mínimos de plataforma que el administrador no puede bajar.
6. **Turnos y ausencias**, activables por feature flag: borradores, publicación, ofertas, cambios y ausencias con segunda decisión.
7. **Correcciones y pases temporales:** bandeja de aprobación, con quién pidió y quién decidió.
8. **Revisión trimestral de accesos** y **informe de separación de funciones** (nota V).
9. **Evidencia y exportación:** informes, verificación de la cadena y descarga.
10. **Marca y módulos:** nombre, logotipo y colores del tenant, módulos activos y aceptación de los Términos de Servicio.

Límites que la consola nunca ofrece al administrador: escribir o borrar eventos del libro, ver datos de otro tenant, bajar los mínimos de plataforma, insertar código propio y suplantar a otra persona.

## 5. Siguiente paso, sin coste

1. Clonar `arhamkhnz/next-shadcn-admin-dashboard` en un directorio aparte, revisar activos y dependencias y registrar el resultado.
2. Esbozar el armazón de la consola con la política de presencia y los dispositivos como primeras dos pantallas, sobre datos sintéticos y contra el esquema `l1` ya construido.
3. Añadir las filas al catálogo de reutilización, con la licencia leída y la decisión.

## 6. Revisión de Studio Admin, 7-12-2026 (V sobre el repositorio clonado en un directorio aparte)

Se clonó con profundidad 1 fuera del repositorio de OpskrOn y no se instaló nada. El repositorio no declara licencia en `package.json`, pero su `LICENSE` es MIT. Tiene 35 dependencias de ejecución y 15 de desarrollo; Next.js figura en la versión 16.5.0, mientras OpskrOn usa la 16.4.6, de modo que habrá que alinear una u otra al adaptar. De las 574 entradas del archivo de bloqueo, 458 son MIT, 32 ISC, 23 Apache-2.0 y el resto permisivas. **No hay ninguna AGPL, GPL ni BSL.** Quedan tres familias que D-045 solo admite sin modificar: la LGPL de `sharp-libvips`, que viene con el optimizador de imágenes de Next.js; la MPL-2.0 de `lightningcss`, solo de desarrollo; y `caniuse-lite` con CC BY 4.0, que son datos. La fuente `geist` va con la licencia SIL Open Font. Los únicos activos propios del repositorio son capturas e imágenes para redes sociales (`media/` y `src/app/*-image.png`), que OpskrOn no copia. Las pantallas que existen son panel, correo, chat y acceso, y ninguna se parece al dominio de OpskrOn, de modo que se aprovecha el armazón y no los contenidos. Pendiente de leer, porque no se hizo aquí: `README.md`, `CONTRIBUTING.md` y el contenido de `src/components/ui/`.

## 7. Lo que queda sin comprobar

* La lectura completa del back office de GoodBarber: lo anterior sale de extractos (R).
* Los activos y el árbol de dependencias de Shadcn UI Kit, y la lectura de los componentes de `src/components/ui/` de Studio Admin (NV).
* Las licencias de Shadboard, Tailwind Admin, Horizon AI, shadcnspace.com y de cualquier plantilla de Vercel concreta.
