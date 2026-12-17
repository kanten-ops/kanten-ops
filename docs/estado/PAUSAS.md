# Pausas e incidencias del día: estado

Rama `bloque/pausas`, migración `20270103000100_pausas_e_incidencias.sql`. Decisiones D-PAU-1 a D-PAU-23 en `docs/REGISTRO_DE_DECISIONES.md`.

## Qué existe

La base de datos tiene el esquema `pausas` con configuración versionada en tres niveles, detalle de cada pausa, incidencias, movimientos de resolución, avisos y latido, y las funciones `api.pausas_*`. `api.fichar` admite `pausa_inicio` y `pausa_fin` con las mismas garantías que una entrada. La app del trabajador muestra Pausar y Reanudar según el estado, funciona sin red con la cola cifrada y avisa de las incidencias abiertas. La consola tiene tres pantallas: Incidencias del día (`/consola/incidencias`), Horas netas y pausas con exportación a Excel (`/consola/pausas`) y Ajustes (`/consola/pausas/ajustes`).

## Cómo se prueba

- pgTAP: `supabase/tests/database/17_pausas_e_incidencias.test.sql` (297 comprobaciones) con `DB_TEST_PORT=<puerto> scripts/db-test.sh`.
- Unitarias: `src/pausas/pausas.test.ts` y `src/lib/navegacion.test.ts`.
- Navegador: `scripts/e2e-pausas/entorno.sh` levanta una base propia (55220), el servidor simulado (54910) y Next (3910); después `node scripts/e2e-pausas/recorrido.mjs`. Deja capturas en el directorio indicado por `E2E_CAPTURAS`. El recorrido tarda unos cuatro minutos porque espera a que una pausa pase de su máximo. Al terminar, `scripts/e2e-pausas/entorno.sh parar`.

## Qué no se probó

Móvil físico, cámara y GPS reales, pg_cron real, envío real de correo, y los tipos «sin descanso» y «duplicado» en el navegador (los cubre pgTAP).

## Riesgos

`api.fichar` es la cuarta copia literal de la función y puede chocar con otro bloque que la redefina. La nómina no descuenta pausas hasta que adopte `pausas.neto`. El informe se limita a 62 días y 400 personas. El máximo por motivo se detecta, no se impone al pausar. Una pausa olvidada hasta la salida cuenta entera y no hay flujo de corrección de pausas.
