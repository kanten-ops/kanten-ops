# Estado del bloque EQUIPO (17-12-2026)

Rama `bloque/equipo`, migración `supabase/migrations/20270101000100_equipo.sql`, prueba `supabase/tests/database/16_equipo.test.sql` con su fixture `fixtures/equipo.sql`.

Hecho: tareas, listas y plantillas por sector, misiones con avance, series, tablón con acuse y cola de correo sin envío, canales y directos con tiempo real, moderación, retención y exportación auditable, formularios versionados, pantallas de consola y de la app, insignias y cola sin red.

Sin hacer o sin probar: validación contra Supabase Realtime alojado (solo contra un simulador propio); almacenamiento de adjuntos en Storage (hoy `bytea`); envío real de correo; notificaciones push; búsqueda de texto en mensajes; hilos de respuesta; pruebas en un móvil físico.
