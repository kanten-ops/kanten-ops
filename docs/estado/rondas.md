# Estado: rondas de vigilancia e inspección

Rama `bloque/rondas`. Fecha: 17-12-2026. Decisiones `D-RON-1` a `D-RON-20` en `docs/REGISTRO_DE_DECISIONES.md`. Módulo de catálogo `rondas` (precio provisional).

## Hecho y comprobado
- Migración `20261231000100_rondas.sql`; pgTAP `16_rondas.test.sql` (208 comprobaciones) con fixture propio; suite completa 20 archivos, 3862 pruebas, todas pasan; restauración del libro pasa.
- Puntos de control con cuatro métodos (placa NFC firmada, QR dinámico, QR impreso con etiqueta PDF, manual con foto y geocerca), rutas con orden y tiempos, programaciones, rondas puntuales, ejecución en móvil sin red, incidencias con foto, seguimiento en vivo con alertas, informes (PDF, Excel, huella anclada, verificación), enlace público revocable con limitación de frecuencia, consola y app.
- Recorrido en navegador real (`scripts/e2e-rondas/`, entorno propio en los puertos 3900, 54900 y 55100): 79 comprobaciones en verde, capturas a deviceScaleFactor 2.

## Sin hacer o sin probar
- La función de borde `ronda-lectura/index.ts` no se ha ejecutado bajo Deno ni desplegado.
- Programador de la evaluación en producción (pg_cron no probado); sin él, las alertas se evalúan al abrir el seguimiento.
- Enlazar el identificador de dispositivo de la app con el alta de dispositivos (D-RON-11).
- NFC real con una placa física y Web NFC en un Android real: solo con lector simulado y mensajes de placa reales generados con la clave ficticia.
- Precio del módulo y su entrada en el catálogo de cobro; pruebas en iPhone (Web NFC no existe en iOS: se usa QR o manual).
- Agrupar las alertas de dispositivo no vinculado (hoy una por lectura).
