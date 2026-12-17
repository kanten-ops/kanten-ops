# Estado de la interfaz nueva (bloque UI)

Fecha: 17-12-2026. Rama `bloque/ui`. Decisiones D-UI-1 a D-UI-8 en `docs/REGISTRO_DE_DECISIONES.md`.

## Qué se hizo

1. **Base visual.** Tailwind 4 sin la hoja de restablecimiento, para que las pantallas antiguas no cambien (`src/app/tailwind.css`). 44 componentes de shadcn/ui copiados al repositorio en `src/componentes/ui/shadcn/` (MIT, atribución en `AVISOS_DE_TERCEROS.md`). `TablaDatos` (TanStack Table 8) con orden, búsqueda sin tildes, paginación, columnas visibles, detalle desplegable y exportación a CSV y Excel. Gráficos de barras, líneas, áreas y anillo (`src/componentes/ui/graficos.tsx`) con colores que siguen el tema claro y oscuro. Tema oscuro opcional (`src/lib/tema.tsx`); por defecto la aplicación sigue clara.
2. **Panel en vivo** en `/consola/panel` y `/app/panel`: presentes ahora, fichajes de hoy, ausencias, incidencias abiertas, alertas y rondas en curso, estado de terminales, horas planificadas y trabajadas en 7 y 30 días, cumplimiento de pausas y mapa de sedes con MapLibre. Filtros por sede y periodo. Vista distinta por rol. Se renueva solo cada minuto. Datos de las funciones que ya existían, más `api.panel_resumen` y `panel.config` (migración `20270112000100_panel_en_vivo.sql`, prueba `supabase/tests/database/22_panel.test.sql`).
3. **Registro de widgets** en `src/paneles/definiciones.ts`: una lista con nombre, módulo, roles y tamaño de cada widget, y las cinco plantillas por sector (general, limpieza, mantenimiento, vigilancia, servicios profesionales). Un widget de un módulo no contratado, o que el administrador oculta, sale como vista previa atenuada con la marca «Ejemplo» y un botón Activar.
4. **Galería** en `/consola/galeria` (solo administrador): cada componente con un ejemplo vivo, para qué sirve y dónde se usa, y la lista «Piezas que aún no existen».
5. **Migradas** a la base nueva: lista de personas, incidencias del día, horas netas y pausas, y ajustes de pausas.

## Pantallas: estado de las 92 existentes y las 3 nuevas

Migradas 4 de 92. Quedan 88 por migrar. Una pantalla «por migrar» sigue funcionando como antes con `globals.css`; migrarla es sustituir sus piezas antiguas por las de shadcn/ui y `TablaDatos`, sin cambiar su lógica ni sus `data-testid`.

| Ruta | Estado | Notas |
|---|---|---|
| `/` | Por migrar |  |
| `/acceso` | Por migrar |  |
| `/acceso/invitacion` | Por migrar |  |
| `/acceso/invitacion/recuperar` | Por migrar |  |
| `/app` | Por migrar |  |
| `/app/activos` | Por migrar |  |
| `/app/activos/ver` | Por migrar |  |
| `/app/asistente` | Por migrar |  |
| `/app/chat` | Por migrar |  |
| `/app/conocimiento` | Por migrar |  |
| `/app/conocimiento/ver` | Por migrar |  |
| `/app/cuenta` | Por migrar |  |
| `/app/cuenta/dispositivos` | Por migrar |  |
| `/app/documentos` | Por migrar |  |
| `/app/fichaje` | Por migrar |  |
| `/app/formularios` | Por migrar |  |
| `/app/hojas` | Por migrar |  |
| `/app/intercambios` | Por migrar |  |
| `/app/planificacion` | Por migrar |  |
| `/app/rondas` | Por migrar |  |
| `/app/rondas/ejecutar` | Por migrar |  |
| `/app/solicitudes` | Por migrar |  |
| `/app/tablon` | Por migrar |  |
| `/app/tareas` | Por migrar |  |
| `/app/turno` | Por migrar |  |
| `/app/turno/abiertos` | Por migrar |  |
| `/app/turno/ausencias` | Por migrar |  |
| `/app/turno/contadores` | Por migrar |  |
| `/app/visitas` | Por migrar |  |
| `/app/visitas/ejecutar` | Por migrar |  |
| `/consola` | Por migrar |  |
| `/consola/acceso` | Por migrar |  |
| `/consola/activos` | Por migrar |  |
| `/consola/activos/ver` | Por migrar |  |
| `/consola/altas` | Por migrar |  |
| `/consola/altas/importar` | Por migrar |  |
| `/consola/altas/invitaciones` | Por migrar |  |
| `/consola/asistente` | Por migrar |  |
| `/consola/asistente/correo` | Por migrar |  |
| `/consola/asistente/externo` | Por migrar |  |
| `/consola/ausencias` | Por migrar |  |
| `/consola/clientes` | Por migrar |  |
| `/consola/conocimiento` | Por migrar |  |
| `/consola/conocimiento/ver` | Por migrar |  |
| `/consola/contadores` | Por migrar |  |
| `/consola/documentos` | Por migrar |  |
| `/consola/equipo/canales` | Por migrar |  |
| `/consola/equipo/formularios` | Por migrar |  |
| `/consola/equipo/misiones` | Por migrar |  |
| `/consola/equipo/plantillas` | Por migrar |  |
| `/consola/equipo/tablon` | Por migrar |  |
| `/consola/equipo/tareas` | Por migrar |  |
| `/consola/equipos` | Por migrar |  |
| `/consola/fichaje` | Por migrar |  |
| `/consola/hojas` | Por migrar |  |
| `/consola/incidencias` | Migrada | Incidencias del día: tarjetas, filtros, diálogos y lote con shadcn/ui. |
| `/consola/informes` | Por migrar |  |
| `/consola/nomina` | Por migrar |  |
| `/consola/nomina/ajustes` | Por migrar |  |
| `/consola/nomina/finiquitos` | Por migrar |  |
| `/consola/nomina/perfiles` | Por migrar |  |
| `/consola/pausas` | Migrada | Horas netas y pausas: TablaDatos con detalle desplegable. |
| `/consola/pausas/ajustes` | Migrada | Ajustes de pausas: tablas y formularios de shadcn/ui. |
| `/consola/personas` | Migrada | Lista de personas: TablaDatos, diálogos y formularios de shadcn/ui. |
| `/consola/planificacion` | Por migrar |  |
| `/consola/plantillas` | Por migrar |  |
| `/consola/puestos` | Por migrar |  |
| `/consola/rentabilidad` | Por migrar |  |
| `/consola/rentabilidad/ajustes` | Por migrar |  |
| `/consola/rentabilidad/imputacion` | Por migrar |  |
| `/consola/rentabilidad/servicios` | Por migrar |  |
| `/consola/rondas` | Por migrar |  |
| `/consola/rondas/calendario` | Por migrar |  |
| `/consola/rondas/incidencias` | Por migrar |  |
| `/consola/rondas/informes` | Por migrar |  |
| `/consola/rondas/pantalla` | Por migrar |  |
| `/consola/rondas/puntos` | Por migrar |  |
| `/consola/rondas/rutas` | Por migrar |  |
| `/consola/sedes` | Por migrar |  |
| `/consola/solicitudes` | Por migrar |  |
| `/consola/visitas` | Por migrar |  |
| `/consola/visitas/ver` | Por migrar |  |
| `/diagnostico` | Por migrar |  |
| `/facturacion` | Por migrar |  |
| `/facturacion/resultado` | Por migrar |  |
| `/plataforma/gratis` | Por migrar |  |
| `/plataforma/importar` | Por migrar |  |
| `/quiosco` | Por migrar |  |
| `/quiosco/qr` | Por migrar |  |
| `/r` | Por migrar |  |
| `/v` | Por migrar |  |
| `/~offline` | Por migrar |  |

| Ruta | Estado | Notas |
|---|---|---|
| `/consola/panel` | Nueva, ya en la base nueva | Panel en vivo para administración, supervisión y dispatcher. |
| `/app/panel` | Nueva, ya en la base nueva | Mi panel para el operario. |
| `/consola/galeria` | Nueva, ya en la base nueva | Galería de componentes, solo administrador. |

## Cómo se añade un widget al panel, en cinco pasos

1. **Decide qué muestra y de dónde sale.** Anota el nombre, la frase que lo explica, qué módulo lo habilita (o ninguno), qué roles lo ven y si es pequeño, mediano o grande. Mira en `src/paneles/datos.ts` si el dato ya se carga; si no, añade la llamada a una función `api` que ya exista.
2. **Apúntalo en la lista.** Abre `src/paneles/definiciones.ts`, añade su identificador a `IDS_WIDGET` (solo minúsculas, números y guion bajo) y una línea en `WIDGETS`. Añádelo también a las plantillas de sector en las que deba salir.
3. **Escribe su vista.** En `src/paneles/componentes.tsx` crea una función que reciba los datos y devuelva la tarjeta por dentro, montándola con piezas que ya hay: `Cifra`, `Badge`, `Progress`, `TablaDatos` o los gráficos. Regístrala en `VISTAS` y di de qué datos vive en `CLAVES_DATOS`. Si falta una de las dos, el programa no compila: es la comprobación de que no se olvida nada.
4. **Ponle datos de ejemplo.** En `src/paneles/ejemplo.ts` añade lo que la vista necesita. Es lo que se ve, atenuado y con la marca «Ejemplo», cuando el módulo no está contratado.
5. **Compruébalo.** Ejecuta `npm test` y `npm run typecheck`, abre `/consola/panel` y `/consola/galeria` y mira el widget en claro, en oscuro y a 390 píxeles. El widget aparece solo en la galería y en el panel; no hay que tocar ninguna pantalla más.

## Cómo se añade un componente nuevo, en cinco pasos

1. **Mira si ya existe.** Abre la galería en `/consola/galeria` y la lista «Piezas que aún no existen». Casi todo lo que se necesita está ya.
2. **Si falta uno de shadcn/ui, cópialo.** Cópialo de `/home/user/ref/shadcn-ui/apps/v4/registry/new-york-v4/ui` a `src/componentes/ui/shadcn/`, cambia las importaciones como en los demás (`cn` viene de `@/lib/utils`) y deja la línea de atribución de la cabecera.
3. **Instala solo lo que pida.** Si necesita una librería nueva, instálala con `npm install --ignore-scripts`, comprueba su licencia con `npm run licenses` y apúntala en `AVISOS_DE_TERCEROS.md` y en el catálogo de reutilización.
4. **Anótalo en la galería.** Añade una entrada a `PIEZAS` en `src/componentes/galeria/piezas.tsx` con un ejemplo vivo, para qué sirve y dónde se usa. Si estaba en `faltan.ts`, quítalo de ahí.
5. **Compruébalo** en claro, en oscuro y a 390 píxeles con `node scripts/e2e-ui/recorrido-galeria.mjs`.

## Verificación hecha

Ver el informe de entrega. Los recorridos de navegador están en `scripts/e2e-ui/` (panel, galería, pantallas migradas y comparación de capturas antes y después) y `scripts/e2e-pausas/recorrido.mjs`. Las capturas en claro y oscuro, a escritorio y a 390 píxeles, están en `docs/estado/capturas-ui/`.

## Límites conocidos

- Las pantallas sin migrar mantienen algún color fijo claro dentro del tema oscuro (por ejemplo el fondo de la rejilla de turnos); se corrige al migrarlas. El tema oscuro solo se activa desde el panel y la galería.
- `api.panel_resumen` recorre a las personas del ámbito una a una y se corta en 400 (marca `truncado`). Con empresas más grandes habrá que pasarlo a una consulta por conjuntos.
- El panel se renueva cada minuto; Supabase Realtime no se ha conectado.
- El inicio de cada rol sigue siendo el actual (`/consola/planificacion`); pasar al panel es un cambio de una línea en `src/lib/rutas.ts`, que obliga a actualizar los recorridos antiguos que esperan esa ruta.
- Las teselas del mapa son las de OpenStreetMap; sin red el mapa queda en gris y los marcadores y la lista de sedes se ven igual.
- La selección de filas, la virtualización y el calendario no están todavía (ver la galería).
