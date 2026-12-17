# Estado del bloque de métodos de fichaje (17-12-2026)

Rama `bloque/fichaje`. Migraciones `20261221000100_metodos_de_fichaje.sql` y `20261221000200_fichaje_firma_hash_y_purga.sql`; pruebas `09_metodos_de_fichaje.test.sql` (174 comprobaciones); recorrido de navegador `scripts/e2e-fichaje/` (42 comprobaciones); pruebas de Node de la lógica de borde en `supabase/functions/_shared/`.

Hecho: QR dinámico con pantalla de tableta; quiosco con PIN, cola sin red y foto; foto de evidencia con Storage por cliente; firma manuscrita (signature_pad) configurable por empresa y sede (D-FICH-13); huella SHA-256 calculada por el servidor con los bytes, sin subida directa de los clientes (D-FICH-14); purga programada por la retención de cada empresa (D-FICH-15); llave del teléfono con WebAuthn; geocerca en el servidor con mapa de dibujo; política por cliente y sede en la consola; lista de fichajes con su evidencia; funciones de borde ejecutadas bajo Deno 2.9.9 en el recorrido (D-FICH-16).

No probado o no funciona todavía (honesto):
- No hay Supabase real: Auth y Storage se imitan en `scripts/e2e-fichaje/servidor.mjs`; PostgREST y PostgreSQL sí son reales. Las funciones de borde no se han desplegado.
- pg_cron, pgmq y pg_net no están en la base local: `fich.programar_purga()` devuelve `sin_pg_cron` y la tarea diaria no se ha visto correr. La purga se probó llamando a las funciones y a la función de borde a mano.
- La llave del teléfono se probó con el autenticador virtual de Chromium, no con Face ID ni huella reales; la cámara con vídeo falso.
- Teselas de OpenStreetMap por defecto: para producción hay que fijar `NEXT_PUBLIC_TILES_URL`.
- Sin NFC ni biometría propia en el servidor: el dato biométrico nunca sale del teléfono, por diseño.

Cómo se corre todo: `npm run verifica:fichaje` (tipos, lint, `npm test`, licencias, pgTAP en `DB_TEST_PORT`, entorno del recorrido en los puertos 54400 y 3200, recorrido con capturas en el directorio de capturas del bloque, y limpieza de los procesos que arrancó). Con `SALTAR=lint,pgtap` se omiten pasos; con `E2E_DENO` se elige el binario de Deno (se busca solo en el PATH y en `/home/user/ref/deno-bin`).
