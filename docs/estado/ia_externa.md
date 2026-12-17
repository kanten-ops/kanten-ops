# Estado del bloque IA-EXTERNA (17-12-2026)

Hecho y probado: ver D-IA-1 a D-IA-14 en `docs/REGISTRO_DE_DECISIONES.md`.

- Migración `20261229000100_asistente_externo.sql`, prueba pgTAP `15_asistente_externo.test.sql` (116 comprobaciones, dos empresas).
- Núcleo y utilidades en `supabase/functions/_shared/ia_externa_*.ts` con pruebas `node --test`; adaptadores del AI SDK probados con Deno (`ia_externa_proveedores.deno_test.ts`).
- Función de borde `supabase/functions/asistente-externo` ejecutada con Deno en el recorrido `scripts/e2e-ia/recorrido.mjs` (43 comprobaciones, puertos 3800, 55000 y 55001).
- Interfaz: consola «Asistente externo» y tarjeta `BusquedaExterna` en el chat y en el buscador.

Sin hacer o sin probar: desplegar la función y poner `IA_EXTERNA_KEK`; llamadas reales a Gemini, Claude o un servicio compatible; modelos propuestos sin verificar; sugerencias de búsqueda de Google (condición de sus términos); revisión jurídica de la advertencia; concurrencia real de la reserva; Vault de Supabase; prueba en móvil real.
