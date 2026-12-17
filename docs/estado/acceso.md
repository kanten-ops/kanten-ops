# Estado del bloque ACCESO (17-12-2026)

Migración `20261228000100_acceso_y_dispositivos.sql`, prueba `15_acceso_y_dispositivos.test.sql` (fixture `fixtures/acceso.sql`), función de borde `supabase/functions/acceso`, cliente `src/acceso`, pantallas `/consola/acceso`, `/app/cuenta/dispositivos` y los pasos nuevos de `/acceso`. Decisiones D-ACC-1 a D-ACC-12. Recorrido: `scripts/e2e-acceso/` (puertos 3700, 54900, 54910).

## Hecho y probado
Ver el informe del constructor: pgTAP, pruebas unitarias y recorrido de navegador con capturas.

## Pendiente o no probado
- Función `acceso` no ejecutada en Deno ni desplegada; hay que fijar sus secretos (KANTEN_RP_ID, KANTEN_ORIGINS) y registrar el hook de Auth ya existente.
- Probado solo con un autenticador virtual de Chromium y un servidor de Auth simulado; falta probar con móviles reales (Face ID, huella) y con Supabase Auth real (claims `session_id` y `amr`).
- Las funciones de borde de cobro y de provisión de placas solo reconocen aal2 como segundo factor (D-ACC-4).
- La lectura directa de vistas con un token ya emitido no corta al revocar hasta que caduca el token (D-ACC-3).
- No hay interfaz de alta de quioscos y tabletas compartidas con clave propia: un quiosco entra como móvil personal de su supervisor.
