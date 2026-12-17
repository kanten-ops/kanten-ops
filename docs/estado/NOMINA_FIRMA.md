# Estado del bloque NOMINA-FIRMA (17-12-2026)

Rama `bloque/nomina`. Decisiones D-NOM-1 a D-NOM-9 en `docs/REGISTRO_DE_DECISIONES.md`.

## Hecho y probado
- Migración `supabase/migrations/20261225000100_nomina_y_firma.sql` y pruebas `supabase/tests/database/13_nomina_y_firma.test.sql` (299 comprobaciones: estructura, RLS, dos empresas, cuatro roles, puertas de módulo, variables calculadas a mano, políticas configurables, congelado, reapertura, bolsa, perfiles, envío, hojas, firma, sello, manipulación detectada, recordatorios).
- Código de cliente en `src/nomina/` (exportación a CSV y Excel, PDF de la hoja, llamadas a la API) con pruebas de unidad, y pantallas en `src/app/consola/nomina`, `src/app/consola/hojas` y `src/app/app/hojas`.
- Recorrido en navegador `scripts/e2e/recorrido-nomina.mjs` (entorno `scripts/e2e/entorno-nomina.sh`, semilla `semilla-nomina.sql`).

## Sin hacer o sin verificar
- Formatos reales de importación de a3innuva Nómina, A3Nom, Sage y ContaSol: NV (ver D-NOM-6 y el catálogo de reutilización).
- Firma PAdES con certificado y sello de tiempo RFC 3161: no hay certificado ni autoridad. El sello actual es la cadena de auditoría del cliente.
- Planificador del servidor que llame a `nomina.procesar_recordatorios`: no existe; hoy se lanza desde la consola.
- Envío real de correo: no se conecta (decisión del propietario); los avisos quedan en `avisos.cola`.
- Finiquito parcial, envío de nóminas al portal del empleado, plantillas de documentos desde contratos y orden de firmas entre varias personas: no construidos. La hoja la firma un solo trabajador.
- Festivos por comunidad autónoma: se introducen a mano o por lista; no se cargan calendarios oficiales.
- Los precios de los dos módulos son provisionales.
- Los porcentajes de recargo y las tolerancias parten de cero: cada empresa pone los de su convenio. Los avisos no certifican cumplimiento legal.
- `buffers` (sin licencia) se evita con `vendor/unzipper-stub`; hay que comprobar que el Excel se sigue generando tras un `npm ci` limpio.
