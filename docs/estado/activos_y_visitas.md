# Estado: control de activos y parte de visita

Rama `bloque/activos`. Fecha: 17-12-2026. Decisiones `D-ACT-1` a `D-ACT-11` en `docs/REGISTRO_DE_DECISIONES.md`.

## Hecho y comprobado

Módulo A, activos y almacén (módulo de catálogo `activos`):
- Inventario por sede y ubicación, categorías y estados; código `AC-000001`; etiqueta QR por elemento (PDF de etiquetas).
- Entrada o alta, salida o préstamo con fecha prevista, devolución con estado, parte de avería, daño, pérdida o robo con foto y urgencia, acuse y resolución.
- Firma táctil de quien entrega y de quien recibe en cada movimiento (obligatoria salvo ajuste de empresa).
- Cadena inalterable por elemento anclada en el libro de auditoría, con verificación.
- Avisos de préstamos vencidos, seguimiento mensual con notas, importación del inventario desde el Excel del cliente (hoja «Inventario») y exportación a Excel (tres hojas), CSV y PDF; hojas imprimibles de entrada, salida, avería y combinada.
- Móvil: escaneo del QR (cámara o código manual), todo el flujo desde el móvil, trabajo sin red con envío al volver. Consola: inventario, préstamos, incidencias, seguimiento, ficha.

Módulo B, parte de visita (módulo `visitas`):
- Clientes finales, inmuebles, servicios con lista de tareas y lecturas configurables, programaciones puntuales y recurrentes, visitas asignadas.
- Ejecución en móvil con llegada comprobada por geocerca, tareas, fotos obligatorias de antes y después, lecturas con rango, incidencias con foto y urgencia, nota y firma opcional del cliente. Funciona sin red con la bandeja.
- Al cerrar: informe con la marca de la empresa, página pública `/v/?t=` de solo lectura con enlace no adivinable, PDF, huella anclada en el libro y verificación al abrir (detecta alteración). Enlace regenerable.
- Ruta del día ordenada por cercanía (vecino más cercano y 2-opt) o por hora. Portal del cliente final `/v/?p=` con el historial.

## Verificación ejecutada (salida real)

- pgTAP: `scripts/db-test.sh` (clúster temporal), Files=10, Tests=1978, Result: PASS. La prueba `12_activos_y_visitas.test.sql` aporta 145 aserciones, con aislamiento entre dos empresas y la prueba de que el enlace público solo expone ese informe.
- `npm test`: 227 pruebas, 227 correctas.
- `npm run typecheck`: sin errores. `npm run lint`: 0 errores (1 aviso previo en `supabase/functions/_shared/asistente.ts`, no tocado).
- Navegador (Playwright, Chromium, puertos 3500 y 54700 con PostgREST real sobre Postgres local): `node scripts/e2e-activos/recorrido.mjs todo` termina con «RESULTADO: todo en verde». Capturas en `/tmp/claude-0/s/079110742797/scratchpad/activos/`.
- Licencias de pdfmake (MIT), jsqr (Apache-2.0) y sus dependencias leídas en el archivo de bloqueo: todas permitidas. `npm run licenses` no pudo ejecutarse en esta copia por el `node_modules` híbrido (`npm ls` falla con paquetes «extraneous»); revisado a mano.

## Límites conocidos y no probado

- No probado contra un proyecto Supabase real ni en un móvil físico; solo Postgres local, PostgREST y Chromium con emulación móvil.
- El escaneo de cámara en vivo no está cubierto por el recorrido (solo la entrada manual del código); `camera=(self)` en `next.config.ts`.
- La llegada no es un evento firmado por un dispositivo (D-ACT-6).
- La importación de Excel lee solo la hoja «Inventario».
- Las reservas de Shelf.nu no se han construido.
- Sin limitación de frecuencia sobre los tokens públicos.
- Fotos y firmas en filas de base de datos (D-ACT-3).
- La ruta sin red cubre unos 9 días de caché local.
- Las coordenadas del trabajador son opcionales por empresa.
