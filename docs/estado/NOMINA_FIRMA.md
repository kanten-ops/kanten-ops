# Estado del bloque NOMINA-FIRMA (17-12-2026)

Rama `bloque/nomina`. Decisiones D-NOM-1 a D-NOM-17 en `docs/REGISTRO_DE_DECISIONES.md`.

## Hecho y probado
- Migración `supabase/migrations/20261225000100_nomina_y_firma.sql` y pruebas `supabase/tests/database/13_nomina_y_firma.test.sql` (299 comprobaciones: estructura, RLS, dos empresas, cuatro roles, puertas de módulo, variables calculadas a mano, políticas configurables, congelado, reapertura, bolsa, perfiles, envío, hojas, firma, sello, manipulación detectada, recordatorios).
- Código de cliente en `src/nomina/` (exportación a CSV y Excel, PDF de la hoja, llamadas a la API) con pruebas de unidad, y pantallas en `src/app/consola/nomina`, `src/app/consola/hojas` y `src/app/app/hojas`.
- Recorrido en navegador `scripts/e2e/recorrido-nomina.mjs` (entorno `scripts/e2e/entorno-nomina.sh`, semilla `semilla-nomina.sql`).

## Sin hacer o sin verificar
- Formatos reales de importación de a3innuva Nómina, A3Nom, Sage y ContaSol: NV (ver D-NOM-6 y el catálogo de reutilización).
- Firma PAdES con certificado y sello de tiempo RFC 3161: no hay certificado ni autoridad. El sello actual es la cadena de auditoría del cliente.
- Envío real de correo: no se conecta (decisión del propietario); los avisos quedan en `avisos.cola`.
- La hoja de horas la firma un solo trabajador; el orden entre varias personas está en los documentos.
- Fiestas locales (las publica cada comunidad) y las insulares de Canarias y de Arán: a mano.
- Los precios de los dos módulos son provisionales.
- Los porcentajes de recargo y las tolerancias parten de cero: cada empresa pone los de su convenio. Los avisos no certifican cumplimiento legal.
- `buffers` (sin licencia) se evita con `vendor/unzipper-stub`; `npm run prueba:npm-ci` lo comprueba con un `npm ci` limpio (lenta, fuera de `npm test`).

## Segunda entrega (17-12-2026)
- Migración `20261226000100_nomina_ampliaciones.sql`, pruebas `14_nomina_ampliaciones.test.sql` (237 comprobaciones) y recorrido `scripts/e2e/recorrido-nomina-ampliaciones.mjs` (51 comprobaciones): planificador, calendario oficial por comunidad, nóminas en bloque, plantillas desde contratos, firma en orden, justificante, finiquito parcial y verificación de perfiles.
- Sin hacer o sin verificar: probar contra un pg_cron real; OCR para contratos escaneados; elegir como firmante de empresa a otra persona que no sea quien está conectado (falta un directorio de usuarios); rellenar la plantilla Excel que exporta la gestoría (su formato lo fija su aplicación); PAdES y sello de tiempo externo; probar en un móvil real.
