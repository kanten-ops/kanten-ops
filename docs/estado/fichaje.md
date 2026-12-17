# Estado del bloque de métodos de fichaje (17-12-2026)

Rama `bloque/fichaje`. Migración `20261221000100_metodos_de_fichaje.sql`, pruebas `09_metodos_de_fichaje.test.sql` (130 comprobaciones) y recorrido de navegador `scripts/e2e-fichaje/` (34 comprobaciones, 34 correctas).

Hecho: QR dinámico con pantalla de tableta; quiosco con PIN, cola y foto; foto de evidencia con Storage por cliente y huella; llave del teléfono con WebAuthn; geocerca en el servidor con mapa de dibujo; política por cliente y sede en la consola; lista de fichajes con su evidencia.

Pendiente o no probado: ver el informe de entrega y D-FICH-06, 08 y 10. Firma manuscrita al fichar (signature_pad) sin construir. La función de borde no se ha ejecutado en Deno ni contra un Supabase real; Storage y Auth se imitan en `scripts/e2e-fichaje/servidor.mjs`.

Cómo se corre: `scripts/e2e-fichaje/reiniciar.sh` y `node scripts/e2e-fichaje/recorrido.mjs` (puertos 54400 y 3200; capturas en el directorio de capturas del bloque).
