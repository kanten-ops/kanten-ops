# Estado: control de activos y parte de visita

Rama `bloque/activos`. Fecha: 17-12-2026. Decisiones `D-ACT-1` a `D-ACT-21` en `docs/REGISTRO_DE_DECISIONES.md`.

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

## Segunda entrega (17-12-2026): huecos cerrados

- Limitación de frecuencia de los enlaces públicos (D-ACT-12), con pgTAP y comprobación por HTTP real (429 tras 20 fallos; otra dirección no se ve afectada).
- Fotos y firmas en Storage con política por empresa, solo inserción y huella comprobada al leer (D-ACT-13, D-ACT-14); función pública que sirve los bytes y rechaza lo alterado (422).
- Importación de las hojas «Movimientos y Préstamos» y «Seguimiento Mensual» (D-ACT-15), con el mes de la hoja.
- Reservas de activos con comprobación de solapes, entrega con firmas y devolución (D-ACT-16), en la consola, la ficha y el móvil.
- Escaneo del QR con la cámara en vivo ejercitado de extremo a extremo con una cámara falsa (vídeo Y4M con el QR) y jsQR; el recorrido destapó un fallo real (el lector se reiniciaba cada vez que el padre se pintaba) y está corregido.
- Llegada: geocerca decidida por el servidor, llave del teléfono como prueba (autenticador virtual de Chromium), garantía en el informe y regla de empresa; análisis de riesgo de lo que no cabe en D-ACT-17.
- Pestaña «Marca y reglas» en Visitas (marca, logotipo, firmas, fotos, posición y llave de llegada), que faltaba.

## Tercera entrega (17-12-2026): fallos del ensayo contra Supabase real

- Sede del inmueble por defecto y técnicos de esa sede (D-ACT-21), con recorrido que lo cubre y el informe público con logotipo servido desde Storage por la función pública.
- Importación idempotente, con motivo y opción de actualizar (D-ACT-18), con pgTAP y pruebas de unidad.
- Carrera de la bandeja reproducida y corregida (D-ACT-20), con tres pruebas que fallan sobre el código anterior.
- Superficie pública revisada: la ruta interna de Storage y las coordenadas de las fotos ya no salen a anon (D-ACT-19).

## Verificación ejecutada (salida real)

- pgTAP: `scripts/db-test.sh` (clúster temporal), Files=10, Tests=1978, Result: PASS. La prueba `12_activos_y_visitas.test.sql` aporta 145 aserciones, con aislamiento entre dos empresas y la prueba de que el enlace público solo expone ese informe.
- `npm test`: 227 pruebas, 227 correctas.
- `npm run typecheck`: sin errores. `npm run lint`: 0 errores (1 aviso previo en `supabase/functions/_shared/asistente.ts`, no tocado).
- Navegador (Playwright, Chromium, puertos 3500 y 54700 con PostgREST real sobre Postgres local): `node scripts/e2e-activos/recorrido.mjs todo` termina con «RESULTADO: todo en verde». Capturas en `/tmp/claude-0/s/079110742797/scratchpad/activos/`.
- Licencias de pdfmake (MIT), jsqr (Apache-2.0) y sus dependencias leídas en el archivo de bloqueo: todas permitidas. `npm run licenses` no pudo ejecutarse en esta copia por el `node_modules` híbrido (`npm ls` falla con paquetes «extraneous»); revisado a mano.

## Límites conocidos y no probado

- No probado contra un proyecto Supabase real ni en un móvil físico: solo Postgres local, PostgREST y Storage y funciones de borde imitados (la política del cubo y la lógica de las funciones son las reales), Chromium con emulación móvil, cámara falsa y autenticador virtual.
- La función de borde `publico-visita-archivo` no se ha ejecutado en Deno (su lógica sí está probada).
- La llegada sin red es «declarada» (D-ACT-17): no hay evento firmado por dispositivo sin red.
- La limitación de frecuencia depende de la cabecera de dirección del borde de la plataforma (D-ACT-12).
- La huella de cada archivo la declara quien lo sube; la comprueban quienes lo leen, no el servidor al subirlo (D-ACT-13).
- Los movimientos importados son historia sin firmas (D-ACT-15); las no coincidencias se omiten con su motivo.
- Las reservas consideran los préstamos abiertos hasta el final del día de su fecha prevista, y los sin fecha, para siempre.
- Las coordenadas del trabajador son opcionales por empresa.
