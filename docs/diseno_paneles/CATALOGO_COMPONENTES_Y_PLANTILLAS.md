# Catálogo de componentes y plantillas listas de OpskrOn

Versión 0.1, borrador para revisión del propietario, 25 de noviembre de 2026. Es un documento de diseño y documentación: no contiene código de aplicación ni construye nada. Enlaza el diseño de paneles de `PANELES_POR_LINEA.md` con lo que ya existe en shadcn/ui. **[V]** significa leído hoy en la fuente oficial que se cita (ui.shadcn.com, registry.npmjs.org, el archivo LICENSE del repositorio, BOE y O*NET) o en el archivo del repositorio de OpskrOn que se cita. **[R]** es una fuente secundaria o un documento interno que declara haber leído la norma o la fuente. **[NV]** es un dato sin verificar o una propuesta propia. **[por definir]** es una decisión pendiente. Todo lo propuesto es [NV] aunque no lo repita en cada línea. Los datos de las maquetas son sintéticos.

## 1. Resumen de una página

**La idea.** OpskrOn ofrece un conjunto cerrado y probado de bloques, campos y plantillas entre los que el cliente elige. El propietario no tiene que inventar nada: abre la pantalla de elegir plantilla, ve opciones con miniatura, escoge una y la ajusta dentro de límites claros. Casi todo existe ya en shadcn/ui: 65 componentes base, 97 bloques y 471 elementos de registro, con licencia MIT [V]. Lo que shadcn no trae, y OpskrOn construye, son 19 piezas a medida, como el distintivo de nivel de garantía, la franja de integridad del libro y la cola de revisión.

**Qué queda catalogado.** 65 componentes base de shadcn con su nombre exacto, 35 widgets y 17 pantallas por línea con su correspondencia, 102 campos configurables con valores por defecto, límites y nivel de cambio, 17 plantillas de panel (12 por línea y 5 por sector de arranque), 14 rutinas de tareas por sector con la licencia de cada fuente leída, y cinco maquetas nuevas de la pantalla de elegir plantilla y de formularios de configuración.

**La advertencia crítica.** Demasiadas opciones sueltas generan paneles imposibles de mantener. Si cada cliente combina libremente 35 widgets, 100 campos y rejillas a su gusto, soporte no podrá reproducir ningún panel y cada actualización romperá a alguien. Por eso el catálogo ofrece paquetes y plantillas, no piezas sueltas sin orden. El cliente elige una plantilla completa, la ajusta dentro de ranuras fijas de tres tamaños y solo añade widgets que pertenecen a una línea que ya tiene activada. Los suelos de plataforma no se quitan y todo cambio es una versión nueva con autor y motivo. Cada componente nuevo pasa por una puerta de admisión con licencia permisiva leída, prueba de accesibilidad y mapa de uso (sección 7).

**Qué se hace primero.** La fase 1 solo necesita L1: tres paneles fijos (supervisor, dispatcher y administrador), 35 componentes base de shadcn, 8 piezas a medida y 21 campos. El editor, el selector de plantillas y las líneas L2 a L6 llegan después (sección 8).

**Qué decide el propietario.** Las doce decisiones de la sección 9, con una recomendación cada una. Las más importantes son qué base de componentes usar, qué campos son suelo de plataforma, cuántas plantillas oficiales se publican y si el cliente puede añadir widgets sueltos.

**Límites de este documento.** No se probó la accesibilidad real de ningún componente y no se leyeron las licencias de los registros comunitarios de shadcn. Los textos de ESCO y del INSST se tomaron de los informes M y H del descubrimiento y no se releyeron hoy. No existe en el mapa de campos un sector de atención al cliente, de modo que su plantilla es una propuesta [NV].

## 2. Inventario real de shadcn/ui

### 2.1 Cómo se leyó

Se descargaron el índice de componentes `https://ui.shadcn.com/r/index.json`, el registro del estilo `https://ui.shadcn.com/r/styles/new-york-v4/registry.json`, las páginas de documentación de cada componente, el archivo `LICENSE.md` del repositorio `shadcn-ui/ui` y los metadatos de los paquetes en `registry.npmjs.org` [V]. La licencia es MIT (Copyright 2023 shadcn) y el paquete `shadcn` está en la versión 4.23.0, también MIT [V].

Hay tres cifras que parecen contradecirse y no lo hacen. El índice `/r/index.json` lista 65 elementos de tipo interfaz [V]. El registro del estilo `new-york-v4` contiene 471 elementos: 239 ejemplos, 97 bloques, 61 de interfaz, 52 fuentes, 13 internos, 5 temas, 2 estilos, 1 biblioteca y 1 hook [V]. La diferencia entre 65 y 61 son cuatro componentes que solo aparecen en el índice: `code-block`, `questionnaire`, `toast` y `trace` [V]. Además, el archivo `apps/v4/registry.json` de la rama principal del repositorio trae 411 elementos y 54 de interfaz, así que el repositorio y el registro publicado no coinciden en este momento [V]. OpskrOn debe trabajar contra el registro publicado y fijar la versión del CLI.

Las bases de los componentes son tres: Radix, Base UI y React Aria, y cada componente tiene una página de documentación por base [V]. Elegir una es la decisión 1.

### 2.2 Componentes base (65)

Los nombres de la columna central son los del registro y se leyeron en `/r/index.json` [V]. Las descripciones de uso son propuesta [NV].

| Grupo | Nombre exacto en el registro | Uso en OpskrOn |
|---|---|---|
| Acciones | `button`, `button-group`, `toggle`, `toggle-group`, `kbd` | Botón grande de una acción en el móvil, grupo de botones para confirmar o corregir, selector de grado G2 a G5 con `toggle-group`. |
| Campos y formularios | `field`, `form`, `input`, `input-group`, `input-otp`, `label`, `textarea`, `select`, `native-select`, `combobox`, `checkbox`, `radio-group`, `switch`, `slider` | Todos los campos de la sección 4. `input-group` sirve para número con unidad. `input-otp` para el código de alta y el PIN de coacción. |
| Fechas | `calendar` | Vigencia de versiones, rango de exportación y vacaciones. El selector de fechas no es un elemento del registro: es un patrón de `popover` más `calendar` [V, documentación]. |
| Búsqueda y comando | `command` | Buscador de trabajador, sede o activo y paleta de acciones del administrador. |
| Capas superpuestas | `dialog`, `alert-dialog`, `sheet`, `drawer`, `popover`, `hover-card`, `tooltip`, `dropdown-menu`, `context-menu` | `alert-dialog` para revocar y publicar. `sheet` para el detalle de un evento y la campana. `drawer` para hojas inferiores en móvil. `tooltip` y `popover` para los motivos de un nivel de garantía. |
| Navegación | `sidebar`, `breadcrumb`, `pagination`, `tabs`, `navigation-menu`, `menubar` | `sidebar` para las líneas activas. `tabs` para las tres pestañas de política (plataforma, cliente, centro). `menubar` y `navigation-menu` no hacen falta. |
| Datos y estados | `table`, `badge`, `avatar`, `card`, `item`, `empty`, `progress`, `skeleton`, `spinner`, `chart`, `carousel` | `table` con TanStack Table para todas las colas. `badge` para urgencia y estado. `chart` para tres gráficas con tabla alternativa. `avatar` sin fotos de rostro. |
| Avisos | `alert`, `sonner`, `toast` | `alert` para banners fijos (aviso orientativo, límite legal, integridad). `sonner` para confirmaciones breves. `toast` y `sonner` solapan: se elige uno. |
| Estructura | `separator`, `scroll-area`, `collapsible`, `accordion`, `resizable`, `aspect-ratio`, `direction` | `resizable` no sirve de rejilla de widgets, pero queda para el detalle a la derecha. `direction` solo si se añade un idioma de derecha a izquierda. |
| Conversación e IA | `attachment`, `bubble`, `marker`, `message`, `message-scroller`, `questionnaire`, `trace`, `code-block` | No se usan: son piezas de interfaces de chat. Única excepción a estudiar: `questionnaire` (cuestionario de varios pasos) como asistente para elegir plantilla [NV]. |

**Patrones documentados que no son elementos del registro.** La tabla de datos (`data-table`) se construye con el componente `table` y TanStack Table en su versión 9 [V, documentación]. El selector de fechas (`date-picker`) se compone con `popover` y `calendar` [V]. Los formularios se construyen con `field` y `form` sobre React Hook Form, TanStack Form o Formisch [V, documentación de Field].

**Lo que el registro no trae.** No hay selector de hora, ni indicador de pasos, ni rejilla de widgets arrastrables, ni cuadrante de turnos, ni mapa. El selector de hora y el indicador de pasos se resuelven con piezas a medida (K-10 y un indicador propio). La rejilla de widgets se resuelve con ranuras fijas y dnd-kit (decisión recogida en `PANELES_POR_LINEA.md`, sección 5.8), con react-grid-layout como plan B [R, informe N].

### 2.3 Bibliotecas que cargan los componentes

| Componente | Biblioteca | Versión en npm hoy | Licencia |
|---|---|---|---|
| `chart` | recharts (el registro la fija en 3.8.0) | 3.11.1 | MIT [V] |
| `calendar` | react-day-picker (el registro pide la última) y date-fns | 10.0.2 | MIT [V] |
| `command` | cmdk | 1.1.1 | MIT [V] |
| `sonner` | sonner y next-themes | 2.0.8 y 0.4.6 | MIT [V] |
| `resizable` | react-resizable-panels | 4.24.2 | MIT [V] |
| `carousel` | embla-carousel-react | 8.6.0 | MIT [V] |
| `input-otp` | input-otp | 1.5.0 | MIT [V] |
| `questionnaire`, `message-scroller` | @shadcn/react | 0.3.1 | MIT [V] |
| Base UI | @base-ui/react (`combobox`, `drawer`, `toast` en la base elegida) | 1.9.0 | MIT [V] |
| Formularios | react-hook-form, zod, @tanstack/react-form | 7.92.0, 4.6.7, 1.33.5 | MIT [V] |
| Tablas y arrastre | @tanstack/react-table, @dnd-kit/react | 9.3.1, 0.5.3 | MIT [V] |

Las dependencias de la columna de bibliotecas se leyeron en el campo `dependencies` de `/r/index.json` y cambian según la base elegida [V]. Dos puntos exigen cuidado: el registro fija Recharts en 3.8.0 mientras npm ya publica la 3.11.1, y `calendar` pide siempre la última versión de react-day-picker, que hoy es de la serie 10. OpskrOn debe fijar ambas versiones y probar antes de subirlas.

### 2.4 Bloques

Son 97 bloques [V]: `dashboard-01`, `sidebar-01` a `sidebar-16`, `login-01` a `login-05`, `signup-01` a `signup-05` y 70 variantes de gráficas. Se instalan copiando su código al repositorio, de modo que su mantenimiento pasa a ser de OpskrOn.

**Panel.** `dashboard-01` es un panel con barra lateral, gráficas y tabla de datos (descripción del registro, traducida) [V]. Depende de `sidebar`, `breadcrumb`, `separator`, `label`, `chart`, `card`, `select`, `tabs`, `table`, `toggle-group`, `badge`, `button`, `checkbox`, `dropdown-menu`, `drawer`, `input`, `avatar`, `sheet` y `sonner` [V]. Es un esqueleto fijo y no un panel reconfigurable [R, informe N]. Sirve de referencia de carcasa.

| Bloque | Qué es (descripción del registro, traducida) | Uso en OpskrOn |
|---|---|---|
| `sidebar-01` | Barra simple con navegación agrupada por secciones | Candidata |
| `sidebar-02` | Barra con secciones plegables | Candidata |
| `sidebar-03` | Barra con submenús | Candidata |
| `sidebar-04` | Barra flotante con submenús | No |
| `sidebar-05` | Barra con submenús plegables | Candidata |
| `sidebar-06` | Barra con submenús como desplegables | No |
| `sidebar-07` | Barra que se pliega a iconos | Recomendada para escritorio [NV] |
| `sidebar-08` | Barra integrada con navegación secundaria | Candidata para el bloque Gestión |
| `sidebar-09` | Barras anidadas plegables | No |
| `sidebar-10` | Barra dentro de un popover | No |
| `sidebar-11` | Barra con árbol de archivos plegable | No |
| `sidebar-12` | Barra con calendario | Vigilar para L4 |
| `sidebar-13` | Barra dentro de un diálogo | Candidata para el diálogo de ajustes |
| `sidebar-14` | Barra a la derecha | No |
| `sidebar-15` | Barras a izquierda y derecha | Vigilar para el detalle de un evento |
| `sidebar-16` | Barra con cabecera fija del sitio | Candidata: encaja con la barra superior de filtros e indicadores |

**Inicio de sesión y alta.** `login-01` formulario sencillo, `login-02` dos columnas con imagen de portada, `login-03` fondo de color suave, `login-04` formulario con imagen, `login-05` solo con correo [V]. `signup-01` a `signup-05` son las variantes de alta, con la quinta con proveedores sociales [V]. OpskrOn da de alta por código o por invitación, de modo que no usa los bloques de alta. Se propone `login-01` para supervisor y administrador, o `login-05` si se entra con enlace al correo [NV].

**Gráficas.** Hay 70 bloques de gráficas sobre `chart` y Recharts [V]: 10 de áreas, 10 de barras, 10 de líneas, 11 de tarta, 14 de radar, 6 de radiales, 9 de bocadillos de datos. Los nombres exactos van en el anexo A. OpskrOn usa tres: `chart-bar-stacked` para la garantía por zona, `chart-bar-horizontal` para la cobertura y `chart-bar-default` para las órdenes por prioridad, todas con tabla alternativa [NV]. Se descartan las gráficas de radar y de tarta para personas, porque llevan a comparar trabajadores.

## 3. Mapa de correspondencia

### 3.1 Los 35 widgets del anexo 9

Cada fila dice qué se compone con shadcn y qué hay que construir. Las piezas K-nn están en la sección 3.3.

| Widget | Componentes shadcn | A medida |
|---|---|---|
| `core.alertas` | `card`, `table`, `badge`, `tabs`, `sheet` (campana), `empty`, `skeleton` | K-04, K-07; orden por urgencia y antigüedad |
| `core.presentes` | `card`, `table`, `select`, `badge`, `pagination`, `empty` | K-01, K-02 |
| `core.dispositivos_sync` | `card`, `table`, `badge`, `progress`, `alert-dialog` | Cola local y botón de revocación conectado al servidor |
| `core.integridad` | `alert`, `badge`, `card` | K-03; la verificación SHA-256 es del servidor |
| `core.auditoria` | `table`, `select`, `calendar` con `popover`, `pagination` | Verificación de la cadena |
| `L1.cobertura` | `table`, `badge`, `progress`, `select` | Cálculo de esperado frente a presente; aviso al supervisor |
| `L1.sin_salida` | `table`, `badge`, `dialog`, `textarea`, `button` | Tolerancia y estado "salida no confirmada" |
| `L1.revision` | `table`, `sheet`, `button-group`, `textarea` | K-05, K-01 |
| `L1.correcciones` | `table`, `button`, `dialog`, `textarea` | Segunda aprobación pasados 7 días |
| `L1.garantia_zona` | `chart` (`chart-bar-stacked`), `table`, `card` | Rayado bajo el mínimo y tabla alternativa |
| `L2.rondas_vivo` | `table`, `badge`, `progress`, `tabs` | K-16 |
| `L2.alertas_ronda` | `table`, `badge`, `dialog`, `textarea`, `dropdown-menu` | Cadena de escalado visible; textos no acusatorios |
| `L2.revision` | `table`, `button-group`, `textarea` | K-05 |
| `L2.etiquetas` | `table`, `badge`, `alert` | Regla de placas sin lecturas en varias rondas |
| `L2.latido` | `card`, `badge`, `alert` | Umbral de edad que cambia el color |
| `L3.bandeja` | `table`, `dialog`, `combobox`, `badge` | Candidatos no seleccionables con motivo |
| `L3.abiertas_prioridad` | `chart` (`chart-bar-default`), `card`, `table` | Tabla alternativa |
| `L3.revision` | `table`, `sheet`, `button-group` | K-05 |
| `L3.actas` | `table`, `badge`, `button` | Comprobación de huella del acta |
| `L3.cualificaciones` | `table`, `badge`, `progress` | Solo agregado, sin detalle por persona |
| `L4.huecos` | `table`, `badge`, `tabs` | Estado provisional si el pase está pendiente |
| `L4.cruce` | `table`, `badge` | K-01 por evento; informa y no puntúa |
| `L4.avisos` | `table`, `badge`, `alert` | K-19; rótulo "ajuste del cliente" |
| `L4.solicitudes` | `table`, `dialog`, `textarea`, `button` | Vista previa de avisos de la solicitud |
| `L4.sustituciones` | `table`, `button`, `badge` | Solicitud de pase al administrador |
| `L5.presentes` | `table`, `badge`, `dialog` | Antigüedad exacta del dato y nombre enmascarado |
| `L5.pases` | `table`, `progress`, `alert-dialog`, `badge` | K-14 |
| `L5.pase_lista` | `toggle-group`, `table`, `button` | K-15 |
| `L5.excepciones` | `table`, `dialog`, `textarea` | Resolución con motivo |
| `L5.previstas` | `table`, `input`, `command`, `button` | Recepción de visita preregistrada |
| `L6.cola` | `table`, `button`, `alert-dialog`, `badge` | K-06; acusar y asumir separados |
| `L6.canales` | `card`, `badge`, `table` | Resultado del canario por canal |
| `L6.sesiones` | `card`, `badge` | Solo agregado, sin contenido de alertas |
| `L6.simulacros` | `table`, `chart` (`chart-bar-default`) | Por zona, nunca por trabajador |
| `L6.estados` | `alert`, `badge` | Cuatro estados con texto, icono y color; suelo |

### 3.2 Pantallas de las vistas por línea

| Pantalla | Contenido | Componentes shadcn | A medida |
|---|---|---|---|
| L1 operario | Hoy, toque de placa, Mi registro, Mi dispositivo | `card`, `button`, `badge`, `alert`, `table`, `progress` | K-02, K-01; lectura NFC y cola cifrada local; botón "Fichar con la placa" |
| L1 supervisor | Quién está dentro, alertas, cola de revisión, correcciones | Los cinco widgets de L1 y `core.*`, `tabs`, `sheet` | K-05, K-01 |
| L1 administrador | Asistente de arranque de cinco pasos | `card`, `field`, `button`, `progress` | Indicador de pasos (no hay `stepper` en el registro [V]); bloqueo hasta tener texto informativo y plantilla |
| L1 administrador | Sedes y zonas, placas, dispositivos, trabajadores | `table`, `dialog`, `alert-dialog`, `input` (archivo CSV), `field` | Geocerca en mapa (MapLibre y terra-draw, fuera de shadcn); revocación con borrado local |
| L1 administrador | Política, textos informativos, exportaciones | `tabs`, `field`, `calendar`, `textarea`, `select` | K-09, K-10, K-17; comparación entre versiones |
| L2 operario | Mis rondas, ronda en curso, lectura de punto, incidencia | `card`, `button`, `progress`, `dialog` | K-13 y lectura NFC; cola cifrada |
| L2 administrador | Rutas y puntos, plantillas, destinatarios, etiquetas, informes, catálogos | `table`, `field`, `select`, `dialog`, `tabs` | Croquis con puntos arrastrables, K-10, K-11, K-17 |
| L3 operario | Mis órdenes, identificar activo, tarjeta de acción única, foto, dosificación, cierre y acta | `item`, `card`, `button`, `progress`, `input-group`, `dialog` | K-13, cámara en directo con marcadores SVG, calculadora decimal, firma táctil, acta con pdfmake |
| L3 dispatcher y supervisor | Bandeja y asignación, revisión | `table`, `dialog`, `combobox`, `sheet` | K-05; candidato sin cualificación no seleccionable |
| L3 administrador | Plantillas, cualificaciones, activos, auditoría | `table`, `field`, `dialog`, `input` (CSV) | Dos personas distintas para registrar y verificar una cualificación |
| L4 operario | Mi turno, Mi mes, Pedir cambio, Avisos, Voz | `card`, `calendar`, `dialog`, `select`, `switch` | Lectura en voz alta con voces locales; sin pantalla de reglas |
| L4 supervisor y administrador | Cuadrante de sede, reglas, tipos de turno, importación, delegación | `table`, `field`, `dialog`, `switch`, `input` (archivo) | K-12, K-09, K-19, K-17 |
| L5 recepción | Quiosco de visitas, formulario, escáner, lista de presentes | `card`, `field`, `input`, `select`, `checkbox`, `table` | Modo quiosco, lectura de invitación, lista local sin red |
| L5 administrador | Emitir pase, pase de lista, excepciones, derechos del visitante | `field`, `select`, `dialog`, `toggle-group`, `table`, `accordion` | K-14, K-15; confirmación con passkey |
| L5 sustituto | Pantalla única del pase | `card`, `button`, `progress`, `badge` | K-14 |
| L6 trabajador solitario | Comprobación previa, sesión, "Estoy bien", SOS, cierre | `card`, `button`, `progress`, `alert` | Pulsación sostenida de 2 s, cuenta atrás, estados de protección |
| L6 responsable y administrador | Cola, detalle de alerta, política, cadena, canales, simulacros, activación | `table`, `button-group`, `field`, `tabs`, `calendar`, `alert` | K-06, K-11, K-19 |

### 3.3 Qué hay que construir a medida (19 piezas)

Ninguna de estas piezas existe en shadcn ni en las bibliotecas revisadas en el informe A, o existe con licencia dudosa. Cada una se compone con componentes del registro, de modo que hereda el tema y la accesibilidad básica de la base elegida.

| Id | Pieza | Se apoya en | Cuándo |
|---|---|---|---|
| `K-01` | Distintivo de nivel de garantía (G1 a G5 con motivos en lenguaje llano) | `badge`, `popover`, `tooltip` | Fase 1 |
| `K-02` | Franja del dato (última recepción, antigüedad, modo sin red) | `alert`, `badge` | Fase 1 |
| `K-03` | Franja de integridad del libro (íntegro, pendiente, fallo, enlace al verificador) | `alert`, `badge` | Fase 1 |
| `K-04` | Insignia de urgencia (Info, Aviso, Alerta, Crítica con icono y texto) | `badge` | Fase 1 |
| `K-05` | Cola de revisión (tabla con detalle lateral, confirmar, pedir aclaración, corregir con motivo) | `table`, `sheet`, `button-group`, `dialog`, TanStack Table | Fase 1 |
| `K-06` | Cola de alertas con acuse y asunción, contador fijo | `table`, `item`, `button`, `alert-dialog` | E5, solo si se aprueba L6 |
| `K-07` | Contenedor de widget (cabecera, tamaño S, M o L, candado, estados vacío, antiguo y sin red) | `card`, `empty`, `skeleton`, `tooltip` | Fase 1 |
| `K-08` | Editor de distribución por ranuras (mover, ancho, quitar, bloqueados) | `sheet`, `button`, `select`, dnd-kit | E2 |
| `K-09` | Campo con origen (chip Plataforma, Cliente o Centro, suelo, versión, fuente declarada) | `field`, `badge`, `tooltip` | Fase 1 |
| `K-10` | Campo de ventana horaria (dos horas, cruce de medianoche) | dos `input` con `field`; el registro no tiene selector de hora [V] | Fase 1 |
| `K-11` | Editor de cadena de escalado (pasos, canales, plazos, regla de dos canales) | `item`, `select`, `input-group`, dnd-kit | E3 |
| `K-12` | Rejilla de cuadrante (trabajador por día, turnos arrastrables) | `table`, dnd-kit; ninguna biblioteca gratuita lo cubre [R, informe A] | E4 |
| `K-13` | Tarjeta de acción única del operario (un paso, un gesto, bloqueo por foto) | `card`, `button`, `progress` | E3 |
| `K-14` | Estado del pase y cuenta atrás | `progress`, `badge` | E4 |
| `K-15` | Pase de lista de evacuación (tres botones por persona, hoja imprimible) | `toggle-group`, `table`, CSS de impresión | E4 |
| `K-16` | Línea de tiempo de una ronda | SVG propio | E3 |
| `K-17` | Vista previa de impacto (qué roles, usuarios y alertas cambian) | `card`, `table`, `alert` | E2 |
| `K-18` | Galería de plantillas con miniaturas (maqueta 10) | `card`, `radio-group` | E2 |
| `K-19` | Banner fijo de límite legal (orientativo en L4, complemento en L2 y L6) | `alert` que no se puede ocultar | Con cada línea |

## 4. Campos y formularios ya preparados

### 4.1 Cómo se lee

Un campo configurable lleva siempre los mismos metadatos: tipo, valor por defecto de OpskrOn, rango de cordura, si se puede delegar, si exige fuente declarada y su suelo de plataforma. L4 ya los define, con la gravedad del aviso que nunca es bloqueo [V, doc 02 de L4, sección 4], y el catálogo los generaliza. Todos los campos se pintan con el mismo envoltorio (K-09), con un chip de quién puede cambiarlo, el candado si hay suelo y la versión.

**Niveles.** P es plataforma: solo OpskrOn, con aprobación de un segundo superadministrador. C es cliente: el administrador del tenant. S es centro o sede, solo si el cliente lo marca como delegable. "Usuario" es la persona que usa la pantalla. Un nivel inferior solo puede endurecer lo que fija el superior y nunca baja un suelo [V, docs 02 de L1, L2, L4 y L6]. **Marca.** La marca de cada fila aplica al valor por defecto y al límite. Los valores de L4 que citan el Estatuto de los Trabajadores y el RD 1561 son [R]: el documento de L4 declara haberlos leído en el BOE. Este catálogo no añade ninguna norma legal ni la interpreta.

**Tipos de campo.** Se reducen a diez, todos de shadcn salvo los dos propios: número con unidad (`input-group`), elección única (`select` o `radio-group`), elección corta (`toggle-group`), elección múltiple (`checkbox` dentro de `field`), interruptor (`switch`), fecha (`popover` con `calendar`), texto (`textarea`), tabla editable (`table` con `dialog`), ventana horaria (K-10) y cadena de escalado (K-11). Con pocos tipos, el formulario se genera desde los metadatos y no se dibuja pantalla a pantalla [NV].

### 4.2 L1 Presencia y jornada (política de presencia) (20 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `grado_min` Grado mínimo por zona | `toggle-group` (G2 a G5) | G3 | No baja del mínimo de la plantilla [por definir] | C, S | [NV] |
| `metodos` Métodos permitidos por sede | `checkbox` en `field` (A a H) | B, C, D | Solo los que alcanzan el grado mínimo | C, S | [NV] |
| `offline_max` Antigüedad máxima de un evento sin red | `input-group` (h) | 72 h | Pasado el plazo, cuarentena y no aceptación en silencio | C | [NV] |
| `geocerca_radio` Radio de geocerca | `input-group` (m) | 100 m | Rango por definir | S | [NV] |
| `posicion_oblig` Posición obligatoria | `switch` | Sí, con alternativa si falla | La posición solo existe en el instante del evento | C | [NV] |
| `sin_salida_tol` Tolerancia de entrada sin salida | `input-group` (min) | Fin de horario más 60 min | Rango por definir | C | [NV] |
| `cierre_auto` Cierre automático | `switch` | Activado | Lo genera el servidor, no el móvil | C | [NV] |
| `pausas` Pausas | `select` | Registradas por toque, no computadas | Sin cómputo de nómina | C, S | [NV] |
| `desplazamiento` Cuenta el desplazamiento entre sedes | `switch` | No | Sin posición continua | C | [NV] |
| `reconfirmaciones` Reconfirmaciones por turno | `input` numérico | 0 | Si están activas, se programan también en local | C, S | [NV] |
| `correccion_ventana` Ventana de solicitud de corrección | `input-group` (días) | 14 días | Rango por definir | C | [NV] |
| `correccion_2a` Segunda aprobación de corrección | `input-group` (días) | Más de 7 días | Requiere servidor | C | [NV] |
| `bandas` Bandas de confianza | dos `input` numéricos | Alta desde 80, media desde 50 | No entra en la fase 1: no hay puntuación numérica hasta el dictamen jurídico | P, C | [NV] |
| `ret_evento` Retención del evento | `input` de solo lectura | 4 años | Suelo de plataforma | P | [NV] |
| `ret_posicion` Retención de la posición | `input-group` (días) | 90 días | Rango por definir | C | [NV] |
| `ret_ip` Retención de la IP de recepción | `input-group` (días) | 30 días | Rango por definir | C | [NV] |
| `byod` Móvil personal permitido | `switch` | Sí, con alternativa obligatoria | La alternativa no se puede quitar | C | [NV] |
| `aviso_convenio` Aviso de convenio | `select` | Orientativo, sin bloqueo | No existe el bloqueo | C | [NV] |
| `texto_info` Texto informativo antes de fichar | `textarea` y `calendar` (vigencia) | Plantilla de OpskrOn en castellano | Obligatorio: no se activa el fichaje sin versión | P, C, S | [V] |
| `esperado` Esperado por sede y día de la semana | `table` editable | Sin horario | En la fase 1 es una lista simple: el cuadrante es L4 | S | [V] |

### 4.3 L2 Rondas y puntos de control (plantilla de ronda) (15 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `l2_plantilla` Plantilla de ronda | `select` | Ninguna elegida (P-L2-01 a P-L2-05) | P-L2-02 solo con la declaración del cliente | C | [V] |
| `ventana_inicio` Ventana de inicio | K-10 | Según plantilla | Tolerancia máxima de plataforma por definir | C, S | [NV] |
| `duracion_max` Duración máxima de la ronda | `input-group` (min) | Según plantilla | Rango por definir | C, S | [NV] |
| `orden` Orden de los puntos | `radio-group` | Según plantilla: libre, flexible o estricto | - | C, S | [V] |
| `t_min_punto` Tiempo mínimo desde el punto anterior | `input-group` (s) | Según plantilla | Rango por definir | C, S | [NV] |
| `t_max_punto` Tiempo máximo desde el punto anterior | `input-group` (min) | Según plantilla | Rango por definir | C, S | [NV] |
| `permanencia_min` Permanencia mínima en el punto | `input-group` (s) | Según plantilla | Freno a la ráfaga, no prueba de presencia continua | C, S | [NV] |
| `obligatorio` Punto obligatorio u opcional | `switch` por fila de `table` | Obligatorio | - | S | [V] |
| `ventana_punto` Ventana por punto | K-10 por fila | Sin ventana | - | S | [V] |
| `severidad` Severidad por tipo de alerta (A1 a A11) | `select` por fila | Aviso o alerta según tipo | Crítica solo en zonas críticas; mínimos de plataforma | C, S | [V] |
| `escalado` Cadena de escalado | K-11 | Supervisor, dispatcher, administrador | Mínimo dos canales; destinatarios con acuse en zona crítica | C, S | [V] |
| `motivos_salto` Catálogo de motivos de salto | `table` y `dialog` | Catálogo base | - | C | [V] |
| `latido_umbral` Umbral de edad del latido del evaluador | `input-group` (min) | Por definir | Rojo al superarlo | C | [por definir] |
| `resumen_turno` Resumen de turno | `switch` bloqueado | Siempre enviado | No se puede apagar | P | [V] |
| `a9_a10` Generación de A9 y A10 | `switch` bloqueado | Activada | No se puede desactivar | P | [V] |

### 4.4 L3 Órdenes y mantenimiento (plantilla de orden) (14 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `l3_plantilla` Plantilla de orden | `select` | PL-L3-01 a PL-L3-06 | Una plantilla retirada por seguridad bloquea el cierre | C | [V] |
| `cierre_aprob` Cierre con aprobación del supervisor | `switch` | No | Nadie reabre una orden cerrada | C | [V] |
| `pasos_seg` Pasos de seguridad con foto | `checkbox` por paso | Según plantilla de seguridad | El centro no quita el bloqueo | C | [V] |
| `cualif_tipos` Tipos de cualificación y requisitos | `table` y `combobox` | Catálogo base | Registrar y verificar, dos personas en los tipos regulados | C, S | [V] |
| `cualif_cache` Caché de cualificaciones sin red | `input-group` (h) | 24 h | Tope de plataforma propuesto: 72 h | C | [NV] |
| `ficha_dosis` Ficha de dosificación | `field` en `dialog` | Vacía: la carga el cliente | Máximo duro bloquea; OpskrOn no suministra dosis | C | [V] |
| `fotos` Fotos mínimas y retención por plantilla | `input` y `select` | Según plantilla | Retención dentro del marco legal; el centro puede prohibir fotos | C, S | [V] |
| `firma` Firma del cliente | `select` y `textarea` | Firma simple; cierre sin firma con motivo | - | C | [V] |
| `plazos` Objetivos de respuesta por prioridad | `input-group` (h) | Solo avisos | Sin penalizaciones | C, S | [V] |
| `autoasignacion` Autoasignación | `switch` | Desactivada | - | C, S | [V] |
| `conflictos` Quién resuelve los conflictos y en cuánto tiempo | `select` e `input-group` | Propuesta pendiente, supervisor | - | C | [V] |
| `manuales` Aprobación doble de manuales críticos | `checkbox` | Huella obligatoria; doble en críticos | La huella no se desactiva | C | [V] |
| `voz` Lectura en voz alta | `switch` | Activada con voces locales | No hay voces remotas | C | [V] |
| `garantia_paso` Nivel mínimo de garantía por paso | `select` | Advertir y marcar | Bloquear exige saber que un iPhone no alcanza G4 | C | [V] |

### 4.5 L4 Turnos y cuadrantes (reglas de turno, plantilla estándar v1) (16 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `tipos_turno` Tipos de turno | `table` y `dialog` | M, T, N, P, C, L y cuatro ausencias | Marca de franja nocturna | C, S | [NV] |
| `descanso` Descanso mínimo entre jornadas | `input-group` (h) | 12 h | Cordura 0 a 24 h; fuente obligatoria al cambiar | C, S | [R] |
| `jornada_dia` Jornada ordinaria diaria máxima | `input-group` (h) | 9 h | Fuente obligatoria al cambiar | C | [R] |
| `pausa` Pausa en jornada continuada | `input-group` (min) e `input` (h) | 15 min si supera 6 h | Fuente obligatoria al cambiar | C | [R] |
| `desc_semanal` Descanso semanal | `input-group` (h) e `input` (días) | 36 h, acumulable en 14 días | La implementación es interpretación | C | [R] |
| `franja_noct` Franja nocturna | K-10 | 22:00 a 06:00 | Fuente obligatoria al cambiar | C | [R] |
| `noct_umbral` Horas en franja para ser trabajador nocturno | `input-group` (h) | 3 h | La frecuencia habitual es interpretación | C | [R] |
| `noct_prom` Promedio nocturno | `input-group` (h y días) | 8 h en 15 días | La base del promedio es interpretación | C | [R] |
| `noches` Noches consecutivas en proceso continuo | `input` numérico | 14 | Salvo adscripción voluntaria | C, S | [R] |
| `preaviso` Preaviso de cambios de turno | `input-group` (días) | 5 días | La ley lo fija solo para la distribución irregular | C, S | [R] |
| `menores` Parámetros de menores de 18 años | `field` en grupo | 8 h diarias, pausa de 30 min si supera 4,5 h, 2 días de descanso | Fuente obligatoria al cambiar | C | [R] |
| `jornada_anual` Jornada anual pactada por trabajador | `input-group` (h) | Por definir | Informativo, sin bloqueo | C | [por definir] |
| `alternativos` Regímenes alternativos del RD 1561 (cuatro) | `switch` por opción | Desactivados | Cada uno exige fuente | C | [R] |
| `gravedad` Gravedad del aviso por regla | `toggle-group` | Según regla: informativo, aviso o aviso fuerte | No existe el bloqueo | C | [V] |
| `fuente` Fuente declarada | `textarea` e `input` (archivo) | Vacía | Obligatoria al cambiar una regla; el archivo guarda su huella | C, S | [V] |
| `delegable` Parámetro delegable a los centros | `switch` | No | Dentro de los rangos del cliente | C | [V] |

### 4.6 L5 Visitantes y accesos (política de accesos) (16 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `l5_plantilla` Plantilla de política | `select` | Oficina con recepción; Obra o industria con contratistas; Sede desatendida con suplencias; Zona restringida | Versionadas por OpskrOn | C | [V] |
| `pase_max` Duración máxima del pase | `input` de solo lectura | 24 h | Tope de plataforma; el cliente solo puede bajarla | P, C | [V] |
| `pase_defecto` Duración por defecto del pase | `input-group` (h) | 8 h | 1 a 24 h | C, S | [NV] |
| `pase_confirma` Confirmación reforzada de emisión | `switch` bloqueado | Passkey con verificación de usuario | No puede quitarse | P | [NV] |
| `pase_2a` Segunda aprobación de pase | `switch` por zona | Apagada en Esencial, opcional en Reforzado, activa en Crítico | Por zona | C | [NV] |
| `pase_silencio` Pausa por silencio del pase | `input-group` (min) | 120 min | 15 a 480 min | C, S | [NV] |
| `sms` Canal SMS y tope mensual | `switch` e `input` | Apagado; tope del doble de la cuota de pases | Tope obligatorio y máximo de plataforma | C | [NV] |
| `id_visitante` Identificación del visitante | `select` | Nombre y empresa declarados | Documento solo exhibido, no copiado | C, S | [NV] |
| `foto_visitante` Fotografía del visitante | `switch` | Desactivada | Exige evaluación de impacto; el reconocimiento facial no existe | C | [NV] |
| `anfitrion` Aprobación del anfitrión | `checkbox` por zona | Solo zonas restringidas | - | C, S | [NV] |
| `cierre_visita` Cierre automático de visita | `input-group` (min) | Fin de ventana más 60 min | 15 a 480 min | C, S | [NV] |
| `ret_visitante` Retención de datos identificativos | `input-group` (días) | 30 días tras la salida | Mínimo de la plantilla | C | [NV] |
| `ret_prereg` Retención del contacto de preregistro | `input-group` (h) | 24 h tras la visita | Mínimo de la plantilla | C | [NV] |
| `edad_lista` Antigüedad máxima del dato en la lista de presentes | `input-group` (min) | 15 min | - | C, S | [NV] |
| `texto_visitante` Texto informativo al visitante | `textarea` versionado | Plantilla de OpskrOn en castellano | Se registra la versión aceptada | C, S | [NV] |
| `emisores` Quién puede emitir pases | `combobox` de roles | Administradores | Un administrador no se emite un pase a sí mismo | C | [V] |

### 4.7 L6 Seguridad y emergencias (política de protección, oculta hasta la puerta) (10 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `l6_modos` Modos activados: inactividad, check in, SOS | `switch` por modo | Todos apagados | El aviso de caída no existe | C | [V] |
| `l6_duracion` Duración máxima de sesión | `input-group` (min) | Por definir | Máximo de plataforma | C, S | [por definir] |
| `l6_preaviso` Preaviso al trabajador | `input-group` (s) | 60 s | Solo reduce falsas alarmas | C | [NV] |
| `l6_checkin` Intervalo de check in | `input-group` (min) | 60 min | El centro solo lo endurece | C, S | [NV] |
| `l6_margen` Margen de tolerancia | `input-group` (min) | Un check in más el preaviso | - | C | [NV] |
| `l6_sos` SOS: pulsación sostenida y cuenta atrás | `input-group` (s) dos veces | 2 s y 10 s | - | C | [NV] |
| `l6_coaccion` Código de coacción | `switch` e `input-otp` | Opcional | Distinto del PIN de cancelación | C | [V] |
| `l6_cadena` Cadena de escalado y plazos | K-11 | Acuse en 120, 120 y 180 s | Mínimo dos canales y dos personas verificadas; el centro no relaja | C, S | [NV] |
| `l6_canario` Prueba periódica de canales (canario) | `switch` bloqueado | Activa | No se desactiva | P | [V] |
| `l6_puerta` Puerta de activación | `checkbox` de solo lectura | Cerrada | Sin puerta cerrada, L6 no aparece | P | [V] |

### 4.8 Paneles, marca e idioma (11 campos)

| Campo | Tipo | Defecto de OpskrOn | Límite o suelo | Nivel | Marca |
|---|---|---|---|---|---|
| `panel_plantilla` Plantilla de panel por rol | K-18 | La de plataforma | Elegirla crea una copia propia con `based_on` | C | [NV] |
| `panel_widgets` Widgets visibles | `switch` por widget | Los de la plantilla | Los de suelo no se quitan | C, S | [NV] |
| `panel_orden` Orden y ancho de los widgets | K-08 | Según plantilla | Anchos S, M o L con mínimos del catálogo | C, S | [NV] |
| `panel_filtros` Filtros por defecto | `select`, `combobox`, `calendar` | Sede propia, periodo turno | Solo estrechan el alcance | C, S | [NV] |
| `panel_columnas` Columnas de las tablas | `checkbox` | Según widget | - | C, S | [NV] |
| `panel_antiguedad` Umbral de antigüedad del dato | `input-group` (min) | Por definir (L5 propone 15 min) | - | C, S | [por definir] |
| `panel_tope` Tope de widgets por panel | `input` de solo lectura | Por definir | Lo fija OpskrOn | P | [por definir] |
| `panel_logo` Logotipo del cliente | `input` (archivo) | Marca de OpskrOn | Se guarda con la versión del tema | C | [NV] |
| `panel_color` Color primario y texto sobre primario | `input` (color) con comprobación | #0B7A6F | Contraste mínimo 4,5 a 1 en texto; las urgencias no cambian | C | [R] |
| `panel_idioma` Idioma de la pantalla | `select` | Castellano | Una lengua cooficial en el arranque | Usuario | [V] |
| `panel_vistas` Vistas guardadas | `dialog`, `input`, `switch` | Ninguna | Compartir solo con el mismo rol y si el administrador lo permite | Usuario | [NV] |

Total: 102 campos. Las maquetas 12, 13 y 14 muestran el aspecto de tres de estos formularios: política de L1, regla de turno de L4 y plantilla de ronda de L2.

### 4.9 Metadatos de un campo (propuesta)

Cada campo del catálogo se declara con un esquema pequeño que el formulario lee. Es una propuesta [NV], sin código de aplicación. Si el esquema es el único sitio donde vive el campo, añadir un campo es añadir una fila y no una pantalla.

```json
{
  "id": "l4.preaviso",
  "tipo": "numero_con_unidad",
  "unidad": "dias",
  "defecto": 5,
  "rango_cordura": [
    0,
    60
  ],
  "delegable": false,
  "exige_fuente": true,
  "gravedad_max": "aviso_fuerte",
  "suelo": null,
  "niveles": [
    "plataforma",
    "cliente"
  ],
  "version_campo": 1
}
```

## 5. Plantillas listas de panel

### 5.1 Cómo se lee una plantilla

Una plantilla es una distribución completa de widgets en ranuras para un rol. Sigue las reglas de `PANELES_POR_LINEA.md`: 12 columnas con tres anchos, S (un tercio), M (la mitad) y L (completo), de modo que cada fila suma tres tercios, dos mitades o un completo. El orden de las filas es el orden de lectura y la primera ranura es siempre la bandeja de alertas cuando el rol la tiene. "suelo" marca un widget que el cliente no puede quitar. La plantilla se guarda con el formato de la sección 5.6 de ese documento, como una fila de plataforma versionada. Al elegirla, el cliente recibe una copia propia con `based_on`, de modo que una versión nueva de plataforma le llega como propuesta y nunca se adopta sola.

**Qué cambia el cliente en cualquier plantilla.** Orden y ancho de los widgets dentro de las tres medidas, quitar los que no tienen suelo, añadir widgets de las líneas que ya tiene activadas y que su rol puede ver, filtros por defecto, columnas, umbrales delegados y la marca. **Qué no cambia.** Los suelos de plataforma, que la bandeja de alertas va primero, la ausencia de puntuación y de ranking de personas, y los límites de cada línea. El operario no tiene plantilla: sus pantallas son estados cerrados.

### 5.2 Plantillas por línea (12)

Las tres primeras son las de la fase 1. Las demás llegan con cada línea (sección 8).

| Id | Nombre | Rol | Líneas | Filas y ranuras | Qué cambia el cliente |
|---|---|---|---|---|---|
| `PNL-L1-SUP` | Supervisor de sede | Supervisor | L1 | F1: `core.alertas` (M, suelo) + `L1.sin_salida` (M)<br>F2: `core.presentes` (M) + `L1.revision` (M)<br>F3: `L1.correcciones` (S) + `L1.garantia_zona` (S) + `core.dispositivos_sync` (S, suelo)<br>F4: `core.integridad` (L, suelo) | Orden y ancho, quitar correcciones o garantía por zona, filtro de zona, tolerancia de entrada sin salida |
| `PNL-L1-DSP` | Dispatcher: cobertura | Dispatcher | L1 | F1: `core.alertas` (M, suelo) + `core.dispositivos_sync` (M, suelo)<br>F2: `L1.cobertura` (L)<br>F3: `core.presentes` (L) | Orden, filtros por sede y empresa, umbral de antigüedad del dato |
| `PNL-L1-ADM` | Administrador del tenant | Administrador | L1 | F1: `core.alertas` (M, suelo) + `core.auditoria` (M, suelo)<br>F2: `core.dispositivos_sync` (M, suelo) + `core.integridad` (M, suelo)<br>F3: `L1.correcciones` (S) + `L1.garantia_zona` (S) + `L1.cobertura` (S)<br>F4: `core.presentes` (L) | Orden y ancho, filtros, umbrales de dispositivos |
| `PNL-L2-SUP` | Supervisor de rondas | Supervisor | L1, L2 | F1: `core.alertas` (M, suelo) + `L2.rondas_vivo` (M)<br>F2: `L2.alertas_ronda` (M) + `L2.revision` (M)<br>F3: `L2.etiquetas` (S) + `L2.latido` (S) + `core.dispositivos_sync` (S, suelo)<br>F4: `core.integridad` (L, suelo) | Orden, columnas de rondas, umbral de placas sin lecturas y de latido |
| `PNL-L2-DSP` | Dispatcher: cobertura de rondas | Dispatcher | L1, L2 | F1: `core.alertas` (M, suelo) + `L2.alertas_ronda` (M)<br>F2: `L2.rondas_vivo` (L)<br>F3: `core.dispositivos_sync` (L, suelo) | Orden, filtros por sede, columnas |
| `PNL-L3-DSP` | Dispatcher: bandeja y asignación | Dispatcher | L1, L3 | F1: `core.alertas` (M, suelo) + `L3.bandeja` (M)<br>F2: `L3.abiertas_prioridad` (M) + `L3.revision` (M)<br>F3: `core.dispositivos_sync` (L, suelo) | Orden, filtros por prioridad y sede |
| `PNL-L3-SUP` | Supervisor de órdenes | Supervisor | L1, L3 | F1: `core.alertas` (M, suelo) + `L3.revision` (M)<br>F2: `L3.actas` (M) + `L3.abiertas_prioridad` (M)<br>F3: `core.dispositivos_sync` (M, suelo) + `core.integridad` (M, suelo) | Orden, filtros, columnas de actas |
| `PNL-L4-SUP` | Supervisor de cuadrante | Supervisor | L1, L4 | F1: `core.alertas` (M, suelo) + `L4.avisos` (M, suelo)<br>F2: `L4.huecos` (M) + `L4.cruce` (M)<br>F3: `L4.solicitudes` (L)<br>F4: `core.dispositivos_sync` (M, suelo) + `core.integridad` (M, suelo) | Orden, filtros por sede, umbral del cruce |
| `PNL-L4-DSP` | Dispatcher: huecos y sustituciones | Dispatcher | L1, L4 | F1: `core.alertas` (M, suelo) + `L4.huecos` (M)<br>F2: `L4.sustituciones` (L)<br>F3: `core.dispositivos_sync` (L, suelo) | Orden, filtros por sede y turno |
| `PNL-L5-REC` | Recepción | Recepción | L5 | F1: `L5.presentes` (M) + `L5.previstas` (M)<br>F2: `L5.pases` (M) + `L5.pase_lista` (M) | Orden, umbral de antigüedad de la lista, columnas |
| `PNL-L5-ADM` | Administrador de accesos | Administrador | L5 | F1: `core.alertas` (M, suelo) + `L5.excepciones` (M)<br>F2: `L5.pases` (M) + `core.presentes` (M)<br>F3: `core.dispositivos_sync` (S, suelo) + `core.integridad` (S, suelo) + `core.auditoria` (S, suelo) | Orden, filtros, umbral de caducidad de pases |
| `PNL-L6-RESP` | Responsable de respuesta | Responsable de respuesta | L6 | F1: `L6.cola` (L, suelo)<br>F2: `L6.estados` (S, suelo) + `L6.canales` (S) + `L6.sesiones` (S) | Orden de los tres widgets inferiores; la cola y el estado no se mueven ni se quitan |

Cada plantilla de L4 lleva además el banner fijo del aviso orientativo y cada plantilla de L6 el banner de "complemento, no central de alarmas" (K-19). `PNL-L6-RESP` solo existe cuando el cliente ha cumplido la puerta de activación de L6.

### 5.3 Plantillas por sector de arranque (5)

Un sector es un paquete: elige líneas, plantillas de política y un panel para su rol principal. Las líneas núcleo y de apoyo salen de `matriz_sector_linea.csv` del mapa de campos [V]. El paquete de un sector no incluye valores de convenio, porque ninguna plantilla de L4 incorpora contenido de convenios en su primera versión [V, doc 02 de L4, sección 4.2]. Las rutinas de cada sector están en la sección 6.

**`SEC-LIM` Limpieza con varios centros.** Rol principal: Supervisor de sede. Sector del mapa: limpieza_oficinas_comercios. Líneas núcleo: L1, L2 y L4. Líneas de apoyo: L3 y L5.

| Fila | Ranuras |
|---|---|
| F1 | `core.alertas` (M, suelo) + `L1.sin_salida` (M) |
| F2 | `L2.rondas_vivo` (M) + `L2.alertas_ronda` (M) |
| F3 | `L4.huecos` (M) + `L4.cruce` (M) |
| F4 | `L1.revision` (S) + `L2.revision` (S) + `core.dispositivos_sync` (S, suelo) |
| F5 | `core.integridad` (L, suelo) |

*Políticas que acompañan:* L1 Presencia estándar v1 (oficinas y comercios, bajo riesgo de fraude) [V]; L2 P-L2-01 Inspección de limpieza por zonas [V]; L3 PL-L3-04 Limpieza con producto y dosificación [V]; L4 estándar v1. *Por qué esta composición:* Horas facturadas por sede, puntos de control por zona y cuadrantes de muchas sedes con suplencias diarias [V, matriz]. El convenio sectorial delega jornada y turnos en los provinciales, así que el cliente aporta sus valores con fuente [R, informe H]. Variante de dispatcher: `core.alertas` (M, suelo) + `L1.cobertura` (M), `L4.huecos` (M) + `L4.sustituciones` (M), `L2.rondas_vivo` (L). *Qué cambia el cliente:* Rutas y ventanas de ronda, tolerancia de entrada sin salida, orden de widgets, filtro por centro.

**`SEC-JAR` Jardinería y zonas verdes.** Rol principal: Supervisor de cuadrilla. Sector del mapa: jardineria_paisajismo (y parques_jardines_publicos). Líneas núcleo: L1, L2 y L4. Líneas de apoyo: L3 y L6.

| Fila | Ranuras |
|---|---|
| F1 | `core.alertas` (M, suelo) + `L1.sin_salida` (M) |
| F2 | `L2.rondas_vivo` (M) + `L1.cobertura` (M) |
| F3 | `L4.huecos` (M) + `L4.avisos` (M, suelo) |
| F4 | `L1.revision` (S) + `L2.revision` (S) + `core.dispositivos_sync` (S, suelo) |
| F5 | `core.integridad` (L, suelo) |

*Políticas que acompañan:* L1 Presencia estándar v1 con puente de cuadrilla (modelo G); L2 P-L2-01 Inspección por zonas o P-L2-03 Mantenimiento preventivo con lista; L3 PL-L3-05 Inspección con lista; L4 estándar v1 con tipos de turno estacionales. *Por qué esta composición:* Horas de cuadrilla facturadas y rutas por jardines con orden y frecuencia [V, matriz]. El convenio estatal de jardinería 2025-2030 obliga a registrar la jornada diaria [R, informe H]; el campo de fuente de L4 puede sugerirlo con enlace al BOE, sin precargar valores. *Qué cambia el cliente:* Rutas por jardín, fuente declarada de las reglas de turno, tipos de turno estacionales, orden de widgets.

**`SEC-ALM` Almacén con plantilla mixta.** Rol principal: Supervisor de turno. Sector del mapa: almacenes_logistica_interna. Líneas núcleo: L1 y L4. Líneas de apoyo: L2, L3, L5 y L6.

| Fila | Ranuras |
|---|---|
| F1 | `core.alertas` (M, suelo) + `L1.cobertura` (M) |
| F2 | `L1.sin_salida` (M) + `L4.huecos` (M) |
| F3 | `L4.cruce` (S) + `L1.revision` (S) + `core.dispositivos_sync` (S, suelo) |
| F4 | `core.integridad` (L, suelo) |

*Políticas que acompañan:* L1 Presencia reforzada v1, con terminal fijo con tarjeta (método D); L3 PL-L3-03 con cualificación para carretilla; L4 estándar v1. *Por qué esta composición:* Fichaje de empresas de trabajo temporal en terminal fijo y turnos con picos [V, matriz]. No se localizó convenio sectorial estatal [R, informe H]. El administrador suma `L3.cualificaciones` para los permisos de carretilla. *Qué cambia el cliente:* Grado mínimo por zona, métodos de fichaje en terminal fijo, tipos de turno, orden de widgets.

**`SEC-ATC` Atención al cliente y servicio de campo.** Rol principal: Dispatcher. Sector del mapa: no existe en el mapa de campos: es una propuesta compuesta [NV]. Líneas núcleo: L1, L3 y L4. Líneas de apoyo: L2, L5.

| Fila | Ranuras |
|---|---|
| F1 | `core.alertas` (M, suelo) + `L3.bandeja` (M) |
| F2 | `L3.abiertas_prioridad` (M) + `L4.sustituciones` (M) |
| F3 | `L1.cobertura` (M) + `L4.huecos` (M) |
| F4 | `core.dispositivos_sync` (L, suelo) |

*Políticas que acompañan:* L1 Presencia reforzada v1 (técnicos itinerantes); L3 PL-L3-01 Correctivo con diagnóstico y PL-L3-05 Inspección; L4 estándar v1. *Por qué esta composición:* Ninguno de los 55 sectores del mapa es un centro de atención al cliente [V, `sectores_resumen.csv`]. Los más cercanos son ayuda a domicilio y comercio, con L1, L3 y L4 como núcleo [V, matriz]. El convenio de contact center solo se conoce por su título [R, informe H]. *Qué cambia el cliente:* Prioridades y objetivos de plazo, plantilla de orden, quién resuelve conflictos, orden de widgets.

**`SEC-MAN` Mantenimiento técnico.** Rol principal: Supervisor de mantenimiento. Sector del mapa: mantenimiento_tecnico_edificios (y climatización). Líneas núcleo: L1 y L3. Líneas de apoyo: L2, L4, L5 y L6.

| Fila | Ranuras |
|---|---|
| F1 | `core.alertas` (M, suelo) + `L3.revision` (M) |
| F2 | `L3.abiertas_prioridad` (M) + `L3.actas` (M) |
| F3 | `L1.sin_salida` (S) + `L1.revision` (S) + `core.dispositivos_sync` (S, suelo) |
| F4 | `core.integridad` (L, suelo) |

*Políticas que acompañan:* L1 Presencia reforzada v1; L3 PL-L3-01, PL-L3-02 y PL-L3-03; L4 estándar v1. *Por qué esta composición:* Presencia por sede y tarea para facturar mano de obra, preventivo, partes con fotos y actas firmadas [V, matriz]. Requiere L3 activa, como muestra la maqueta 10. *Qué cambia el cliente:* Plantillas de orden, pasos de seguridad con foto, tipos de cualificación, orden de widgets.

### 5.4 Plantillas de configuración que ya existen en los documentos de línea

Además de las de panel, los documentos 02 de cada línea ya definen 20 plantillas de política y de contenido. La pantalla de elegir plantilla las ofrece en el mismo sitio.

| Línea | Plantillas | Marca |
|---|---|---|
| L1 | Presencia estándar v1, Presencia reforzada v1, Presencia crítica v1 (3) | [V] la existencia, [NV] los valores |
| L2 | P-L2-01 Inspección de limpieza por zonas, P-L2-02 Ronda de vigilancia nocturna (solo con declaración de empresa de seguridad privada), P-L2-03 Mantenimiento preventivo con lista, P-L2-04 Cierre de instalaciones, P-L2-05 Verificación de zona crítica (5) | [V] la existencia, [NV] los valores |
| L3 | PL-L3-01 Correctivo con diagnóstico, PL-L3-02 Preventivo con medición, PL-L3-03 Trabajo eléctrico con cualificación, PL-L3-04 Limpieza con producto y dosificación, PL-L3-05 Inspección con lista, PL-L3-06 Cierre sin firma por cliente ausente (6) | [V]; son estructuras, el contenido técnico lo redacta el cliente |
| L4 | Configuración estándar v1: tipos de turno y reglas (1) | [V] la existencia, [R] los valores legales |
| L5 | Oficina con recepción, Obra o industria con contratistas, Sede desatendida con suplencias, Zona restringida (4) | [V] la existencia, [NV] los valores |
| L6 | Política estándar con todos los modos apagados (1) | [V] |

### 5.5 Maquetas de la elección y de los formularios

Las cinco maquetas están en `maquetas/` como SVG con su PNG a doble densidad y la etiqueta "EJEMPLO, DATOS SINTÉTICOS". Se renderizaron con Playwright y se abrieron para comprobar que el texto no se solapa ni se corta. Son de baja fidelidad: fijan contenido y jerarquía, no el diseño visual final.

![Maqueta 10: elegir plantilla, con filtros por rol, línea y sector, y una plantilla bloqueada porque falta L3](maquetas/maqueta_10_elegir_plantilla.svg)

![Maqueta 11: previsualizar la plantilla de limpieza con varios centros, con ranuras numeradas y suelos](maquetas/maqueta_11_previsualizar_plantilla.svg)

![Maqueta 12: formulario de política de presencia de L1, con quién puede cambiar cada campo](maquetas/maqueta_12_formulario_politica_L1.svg)

![Maqueta 13: regla de turno de L4 con fuente declarada, gravedad sin bloqueo y regímenes apagados](maquetas/maqueta_13_formulario_regla_turno_L4.svg)

![Maqueta 14: plantilla de ronda de L2 con ventanas, tiempos, escalado y vista previa de impacto](maquetas/maqueta_14_formulario_ronda_L2.svg)

## 6. Plantillas de tareas y rutinas por sector

### 6.1 Fuentes y qué se puede hacer con cada una

Un banco de rutinas útil debe nacer de fuentes con licencia leída. Hoy se comprobaron el aviso legal del BOE y la licencia de O*NET [V]; los enunciados de tareas de O*NET y los anexos de los certificados vienen de los informes H, I y M [R]. Las condiciones de ESCO y del INSST vienen de los informes M y H y no se releyeron [R].

| Fuente | Licencia leída | Veredicto | Atribución exigida | Qué aporta |
|---|---|---|---|---|
| BOE: certificados de profesionalidad (RD 1378/2009 SSCM0108, RD 1522/2011 COML0110 y COMT0110, RD 1375/2008), convenios y CNO-11 | Reutilización comercial y no comercial; no desnaturalizar el sentido [V] | Incorporar con atribución | "Fuente de los datos: Agencia Estatal Boletín Oficial del Estado" al copiar; "Basado en datos de la Agencia Estatal Boletín Oficial del Estado" al adaptar [V] | Unidades de competencia y operaciones por puesto, en español |
| O*NET OnLine (ocupaciones 37-2011.00, 37-3011.00, 43-4051.00, 53-7062.00, 49-9071.00) | CC BY 4.0, salvo fuentes externas [V] | Incorporar con atribución y aviso de modificación | "This page includes information from O*NET OnLine by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the CC BY 4.0 license. O*NET® is a trademark of USDOL/ETA." Si se traduce o adapta, decir que lo cambió OpskrOn y que USDOL/ETA no lo ha aprobado [V] | Enunciados de tareas en inglés, a traducir y validar |
| ESCO (ocupaciones 9112.2, 9214.1, 9333.8, 4225.1) | Decisión 2011/833/UE: uso con cualquier fin, con reconocimiento y aviso de versión modificada [R] | Incorporar con atribución | "This service uses the ESCO classification of the European Commission" [R] | Descripciones y competencias en español, sinónimos de puesto |
| INSST: notas técnicas (NTP) y guías | Reutilización con cinco condiciones: no desnaturalizar, citar el origen, indicar la fecha, no sugerir apoyo y conservar metadatos [R] | Incorporar con condiciones; preferir citar y enlazar | "Origen de los datos: Instituto Nacional de Seguridad y Salud en el Trabajo" [R] | Riesgos por tarea; extractos literales, sin reformular consejos de seguridad |
| CDC y NIOSH, hojas HDO de la OIT, ICONTEC, Mapfre, ACHS, Wikipedia, réplicas de ESCO sin licencia | Dominio público con cuatro condiciones (CDC), derechos reservados o sin licencia declarada (resto) [R] | Solo citar o enlazar; las réplicas no se usan | Ninguna: no se copia texto | Referencia de riesgos |

Ninguna de estas fuentes da frecuencias por zona, tiempos de ejecución ni listas de comprobación completas [R, informe H, sección 9]. Por eso las rutinas siguientes llevan los pasos y dejan la frecuencia y los tiempos al cliente.

### 6.2 Catorce rutinas de partida

Cada paso es una propuesta [NV] derivada de la fuente que se cita y debe validarla un experto local o el servicio de prevención del cliente. Los pasos en cursiva no se leyeron: de esa unidad solo consta el título y se marca "por leer". OpskrOn no redacta procedimientos de seguridad ni dosis [V, doc 02 de L3, secciones 6 y 7].

| Id | Rutina | Pasos de partida [NV] | Fuentes | Estado |
|---|---|---|---|---|
| `RUT-LIM-01` | Limpieza de suelos, paredes y techos | Seleccionar las tareas tras observar el centro; identificar riesgos y colocar el EPI; ventilar según el protocolo; limpiar suelos; limpiar paredes y techos; eliminar residuos con recogida selectiva; reponer los objetos en su sitio | RD 1378/2009 SSCM0108 [R]; ESCO 9112.2 [R]; O*NET 37-2011.00 [R] | Con atribución |
| `RUT-LIM-02` | Limpieza de mobiliario y aseos | Limpiar el polvo del mobiliario; limpiar baños; vaciar papeleras; avisar de reparaciones necesarias | RD 1378/2009 SSCM0108 [R]; O*NET 37-2011.00 [R] | Con atribución |
| `RUT-LIM-03` | Limpieza de cristales y con maquinaria | *Por leer en el anexo del RD 1378/2009* | RD 1378/2009 SSCM0108, dos unidades de competencia [R]; NTP de altura solo para citar [R] | Con atribución; riesgos solo citar |
| `RUT-JAR-01` | Mantenimiento de una zona verde | Segar el césped; regar; limpiar el jardín; recoger restos vegetales; transportar planta | Convenio estatal de jardinería 2025-2030, BOE-A-2026-2227 [R]; O*NET 37-3011.00 [R] | Con atribución |
| `RUT-JAR-02` | Poda y recorte | Podar y recortar; manejar equipos motorizados; retirar residuos | Convenio de jardinería [R]; O*NET 37-3011.00 [R]; NTP 1.119 y 1.120 sobre poda [R] | Con atribución; NTP solo citar |
| `RUT-JAR-03` | Tratamiento fitosanitario | Preparar el producto con la ficha que carga el cliente; aplicar el tratamiento. Exige cualificación vigente en L3 | Convenio de jardinería, "preparación y uso de insecticidas" [R]; NTP 1.033 [R] | Con atribución; NTP solo citar; sin dosis |
| `RUT-ALM-01` | Recepción y colocación de cargas | Leer la orden de trabajo; recibir la mercancía; clasificar la carga; colocarla en su ubicación; proteger el inventario; expedir | RD 1522/2011 COML0110 [R]; ESCO 9333.8 [R]; O*NET 53-7062.00 [R] | Con atribución |
| `RUT-ALM-02` | Preparación de pedidos | *Por leer en el anexo del RD 1522/2011* | RD 1522/2011 COML0110, unidad de preparación de pedidos [R] | Con atribución |
| `RUT-ALM-03` | Manipulación con carretilla elevadora | *Por leer*. Exige cualificación vigente en L3 [NV] | RD 1522/2011 COML0110 [R]; NTP 713 a 715 y 1.112 [R] | Con atribución; NTP solo citar |
| `RUT-ATC-01` | Atención de una consulta y registro de una queja | Atender la consulta; registrar la interacción y la queja; verificar la resolución | O*NET 43-4051.00 [R]; ESCO 4225.1 [R]; RD 1522/2011 COMT0110, solo título [R] | Con atribución |
| `RUT-ATC-02` | Orden de servicio correctiva en campo | Identificar el activo; diagnosticar; reparar; pedir piezas; cerrar con acta | PL-L3-01 [V]; O*NET 49-9071.00 [R] | Con atribución |
| `RUT-MAN-01` | Mantenimiento preventivo con medición | Inspeccionar y probar el equipo; registrar la medición; reparar si procede; cerrar con acta | PL-L3-02 [V]; O*NET 49-9071.00 [R] | Con atribución |
| `RUT-MAN-02` | Trabajo en altura con plataforma elevadora | Los pasos los redacta el cliente con su servicio de prevención | NTP 1.039, 1.040, 1170, 1204 y 1205 [R] | Solo citar |
| `RUT-MAN-03` | Trabajo eléctrico con cualificación | Identificar el activo; comprobar la cualificación vigente; paso de seguridad con foto; ejecutar; cerrar con acta. El cliente decide quién cumple la cualificación | PL-L3-03 [V]; RD 614/2001 [V, doc 02 de L3] | Con atribución; sin criterio de aptitud |

**Cómo se incorporan.** Cada rutina guarda su procedencia en tres campos: fuente, versión de la fuente y fórmula de atribución. Si el texto se traduce o se adapta, la rutina lo dice con la fórmula de modificación de cada fuente. Los pasos nunca llevan frecuencia ni tiempo precargados. Una rutina se publica como "borrador a validar por el cliente" hasta que un experto de campo la revise. Las rutinas de seguridad, de altura y de electricidad llevan siempre un paso de seguridad con foto (L3) y ninguna fuente de la tabla aporta el procedimiento.

## 7. Reglas de gobierno del catálogo

### 7.1 Qué entra y qué no

Un componente, widget, campo o plantilla nuevo solo entra si cumple tres condiciones. **Licencia permisiva leída:** MIT, Apache-2.0, BSD o ISC, o CC BY con atribución para contenido, leída del archivo LICENSE o de la página de licencia y anotada con la fecha. **Prueba de accesibilidad:** uso completo con teclado, lector de pantalla, contraste de 4,5 a 1 en texto normal y 3 a 1 en texto grande y componentes [R, WCAG 2.x nivel AA], icono y texto en cada estado, y tabla alternativa en cada gráfica. **Mapa de uso:** una fila que diga en qué widgets, campos o plantillas se usa, qué roles lo ven y qué datos lee. Sin mapa de uso nadie sabe qué se rompe al retirarlo.

No entran, sea cual sea su utilidad: código con licencia AGPL, GPL o BSL, que se estudia y se reimplementa [V, CLAUDE.md, sección 9]; repositorios sin archivo LICENSE; licencias con restricciones éticas como Hippocratic; componentes cuya licencia declarada depende de una biblioteca con otra licencia, como el caso de `swapy` en 21st.dev [R, informe N]; piezas que envían datos fuera de la UE sin consentimiento; y cualquier widget que ordene o agregue por trabajador un indicador de rendimiento, tiempo, error o confianza.

### 7.2 Ficha, ciclo de vida y límites

Cada elemento del catálogo tiene una ficha con identificador, versión, licencia leída con archivo y fecha, estado de accesibilidad, mapa de uso, roles, datos que lee, responsable y estado. Los estados son propuesto, en prueba, aprobado, obsoleto y retirado. Un elemento publicado nunca se modifica: un cambio es una versión nueva. Un widget retirado se sustituye por el marcador "widget no disponible" y nunca por una página rota [V, PANELES, 5.7].

| Límite | Propuesta | Marca |
|---|---|---|
| Ranuras por fila | Tres tercios, dos mitades o un completo | [NV] |
| Widgets por panel | Hasta 10 en escritorio y 6 en móvil | [por definir] |
| Plantillas oficiales | Hasta 20 mientras haya menos de cinco clientes | [por definir] |
| Widget nuevo en el catálogo | Solo si lo piden al menos tres clientes y no cabe en uno existente | [NV] |
| Campos por formulario | Los de la línea más los de panel; ninguno suelto de otra línea | [NV] |
| Versiones de plataforma abiertas | Los clientes pueden conservar la actual y la anterior | [por definir] |

### 7.3 Versiones y compatibilidad

Los componentes de shadcn se copian al repositorio y dejan de actualizarse solos: su mantenimiento es de OpskrOn [V, informe N]. Se propone una revisión trimestral con el CLI fijado, diff revisado por una persona y prueba de accesibilidad. Las bibliotecas que el registro fija o deja abiertas (Recharts 3.8.0 y react-day-picker) se fijan en el repositorio. El catálogo se versiona con número mayor y menor: el menor añade widgets o campos, el mayor retira un elemento o cambia la forma de un dato guardado. Cada instancia guarda su `widget_version` y las distribuciones conservan las instancias de líneas desactivadas [R, informe N]. Una versión nueva de plataforma llega al cliente como propuesta con comparación y nunca se adopta sola [V, doc 02 de L4].

### 7.4 Quién decide qué

| Decisión | Propietario | OpskrOn (equipo técnico y agentes) | Cliente |
|---|---|---|---|
| Qué problemas resuelve el catálogo y qué líneas se ofrecen | Decide | Propone | No |
| Lista de suelos de plataforma | Decide | Propone con razones | No |
| Nombres visibles de widgets, campos y plantillas (vocabulario de campo) | Decide | Propone | No |
| Qué plantillas oficiales se publican y cuántas | Decide | Propone con uso observado | Pide mejoras |
| Base de componentes y versiones de bibliotecas | Aprueba si cambia lo que ve el cliente | Decide | No |
| Licencia, accesibilidad y mapa de uso de un componente | Recibe el informe | Decide y registra | No |
| Valores por defecto de campos legales | Aprueba con revisión de abogado | Propone con fuente | Ajusta con fuente declarada |
| Plantilla de panel de su empresa y vistas guardadas | No | Ofrece | Decide dentro de los límites |
| Rutinas y tareas de su operación | No | Ofrece borradores con atribución | Valida y es responsable |

## 8. Qué entra en la fase 1 y qué después

La fase 1 solo construye L1 con panel mínimo para supervisor, dispatcher y administrador, con distribución fija y sin editor [V, PLAN_FASE_1, sección 1.7]. El catálogo se recorta a eso.

| Elemento | Fase 1 | Después |
|---|---|---|
| Componentes base de shadcn | 35: `button`, `card`, `table`, `badge`, `alert`, `tabs`, `dialog`, `alert-dialog`, `sheet`, `select`, `input`, `input-group`, `field`, `form`, `checkbox`, `switch`, `toggle-group`, `radio-group`, `textarea`, `label`, `calendar`, `popover`, `dropdown-menu`, `tooltip`, `sidebar`, `breadcrumb`, `pagination`, `separator`, `skeleton`, `spinner`, `empty`, `sonner`, `progress`, `scroll-area`, `chart` | Los otros 30, cuando una línea los pida (`command`, `combobox`, `drawer`, `carousel`, `accordion`, `native-select`) |
| Bloques | `sidebar-07` o `sidebar-16` como carcasa, `login-01` y `dashboard-01` como referencia, `chart-bar-stacked` | `sidebar-08`, `sidebar-13`, otras gráficas |
| Widgets | Los 5 de `core.*` y los 5 de L1: 10 de 35 | Los 25 de L2 a L6 |
| Pantallas | L1 operario (3), supervisor (4), dispatcher (1) y administrador (3 grupos) | Las de L2 a L6 |
| Piezas a medida | K-01, K-02, K-03, K-04, K-05, K-07, K-09 y K-10: 8 de 19 | K-17 y K-08 en E2, y el resto con cada línea |
| Campos | 21: los 19 de L1 sin `bandas` (incluido `esperado`), `panel_idioma` y `panel_antiguedad` | Los otros 81 |
| Plantillas de panel | `PNL-L1-SUP`, `PNL-L1-DSP` y `PNL-L1-ADM` como una fila fija de plataforma | Las 14 restantes y el selector (K-18) |
| Plantillas de política | Una sola, la de la decisión 7 | Las otras 19 |
| Rutinas de tareas | Ninguna: L1 no tiene tareas | Las 14, con L3 y L2 |

En la fase 1 los tres paneles se declaran con el formato versionado de `PANELES_POR_LINEA.md`, sección 5.6, como filas de plataforma, para que el editor posterior no obligue a migrar datos. Quedan fuera el editor, la marca blanca, la consola de superadministración y la vista previa de impacto de paneles. La puerta es la del plan: L1-F-32, L1-R-06, L1-U-04, L1-U-06 y L1-U-07 pasan y un supervisor resuelve una alerta en menos de dos minutos [V, PLAN_FASE_1].

**Orden posterior [NV].** E2: editor por ranuras, selector de plantillas (K-18), vista previa de impacto (K-17) y marca blanca con control de contraste. E3: L2 y L3 con sus plantillas, rutinas de limpieza, mantenimiento y almacén, y la cadena de escalado (K-11). E4: L4 y L5. E5: L6 solo si se aprueba, con su puerta cerrada.

## 9. Decisiones para el propietario

1. **Qué base de componentes usar: Radix, Base UI o React Aria.** Recomendación: Radix, de forma provisional, porque el estilo `new-york-v4` depende de `radix-ui` [V]. Confirmar con dos días de prueba de accesibilidad en una tableta Android barata [NV].
2. **Si el cliente puede añadir widgets sueltos.** Recomendación: no. Solo widgets de líneas ya activadas y que su rol puede ver, y siempre desde la plantilla elegida. Es la defensa principal contra los paneles imposibles de mantener.
3. **Cuántas plantillas oficiales se publican.** Recomendación: Las 3 de L1 en la fase 1 y las 5 de sector con E3. No pasar de 20 hasta tener cinco clientes y observar qué cambian.
4. **Qué es suelo de plataforma en campos y widgets.** Recomendación: Los 7 widgets con candado, los campos con suelo (retención del evento, texto informativo, tope de pase, canario, resumen de turno, A9 y A10) y los banners legales. Confirmar con `PANELES_POR_LINEA.md`, sección 3.3.
5. **Tope de widgets por panel.** Recomendación: 10 en escritorio y 6 en móvil, a ajustar tras el piloto, porque cada widget en vivo consume canal de tiempo real [R, informe N].
6. **Quién aprueba un componente nuevo.** Recomendación: OpskrOn decide licencia, accesibilidad y mapa de uso. El propietario aprueba solo lo que cambia lo que ve el cliente o el vocabulario.
7. **Qué plantilla de política entra en la fase 1.** Recomendación: Presencia estándar v1 (oficinas y comercios, bajo riesgo de fraude), porque L1 mínimo no necesita el refuerzo de G3 y G4 en el primer piloto [NV].
8. **Si se precargan rutinas de sector.** Recomendación: Sí, solo las 14 con fuente leída, sin frecuencias ni tiempos, rotuladas "borrador a validar" y con la atribución de cada fuente.
9. **Cómo tratar el texto del INSST.** Recomendación: Citar y enlazar, sin reformular consejos de seguridad. Un abogado debe confirmar el alcance de las cinco condiciones antes de copiar extractos.
10. **Si se precargan valores de convenio.** Recomendación: No en la primera versión, como ya dice L4. Ofrecer el campo de fuente con una sugerencia y enlace al BOE.
11. **Si se crea el sector de atención al cliente y servicio de campo en el mapa de campos.** Recomendación: Sí, antes de publicar `SEC-ATC`. Hoy es una composición propuesta, sin base en el mapa de 55 sectores [V].
12. **Cómo se elige una plantilla: galería o asistente de preguntas.** Recomendación: Galería con filtros en E2 (maqueta 10). Estudiar `questionnaire` como asistente más adelante, tras leer la licencia de su código [NV].

**Qué debe validar un diseñador humano.** La jerarquía y la densidad de las plantillas, las miniaturas de la galería, el vocabulario de los nombres y la iconografía. **Qué debe validar un usuario del campo.** Que un supervisor elige una plantilla entre las cinco de sector en menos de un minuto, entiende qué es un suelo y sabe qué puede cambiar. Un abogado debe revisar los textos de los banners legales y los valores por defecto de L4 y L5 antes de mostrarlos a clientes.

## Anexo A. Nombres exactos de los 70 bloques de gráficas

Leídos en el registro `new-york-v4` [V]. Cada nombre completo es `chart-` más la familia más el sufijo.

| Familia | Sufijos |
|---|---|
| area | axes, default, gradient, icons, interactive, legend, linear, stacked-expand, stacked, step |
| bar | active, default, horizontal, interactive, label-custom, label, mixed, multiple, negative, stacked |
| line | default, dots-colors, dots-custom, dots, interactive, label-custom, label, linear, multiple, step |
| pie | donut-active, donut-text, donut, interactive, label-custom, label-list, label, legend, separator-none, simple, stacked |
| radar | default, dots, grid-circle-fill, grid-circle-no-lines, grid-circle, grid-custom, grid-fill, grid-none, icons, label-custom, legend, lines-only, multiple, radius |
| radial | grid, label, shape, simple, stacked, text |
| tooltip | default, indicator-line, indicator-none, label-none, label-custom, label-formatter, formatter, icons, advanced |

## Anexo B. Fuentes consultadas

Registro de shadcn (`ui.shadcn.com/r/index.json`, `ui.shadcn.com/r/styles/new-york-v4/registry.json`, páginas de documentación), `raw.githubusercontent.com/shadcn-ui/ui` (LICENSE.md y `apps/v4/registry.json`), `registry.npmjs.org` (versiones y licencias de las bibliotecas de la sección 2.3), `onetonline.org/help/license`, `boe.es/informacion/aviso_legal`, los informes A, H, I, M y N de `docs/descubrimiento/`, `PANELES_POR_LINEA.md`, los documentos 02 de `docs/paquetes_lineas/`, `docs/mapas_de_campos/`, `tokens.css`, `PLAN_FASE_1.md` y `CLAUDE.md`. No se consultó la API de GitHub. Las rutas probadas de ESCO y del INSST devolvieron 404, de modo que sus condiciones siguen en [R].
