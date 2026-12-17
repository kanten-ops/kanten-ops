# Estado: planificación completa (bloque rejilla)

Rama `bloque/rejilla`, 17-12-2026. Migración `supabase/migrations/20261223000100_planificacion_completa.sql`, prueba `supabase/tests/database/11_planificacion_completa.test.sql` (387 pruebas, fixture propio `fixtures/rejilla.sql`). Decisiones `D-REJ-1` a `D-REJ-11` en `docs/REGISTRO_DE_DECISIONES.md`.

## Hecho (verificado con base de datos y navegador)

| Punto | Qué hay | Dónde |
|---|---|---|
| 1. Copiar semana, plantillas, rotaciones | Copiar semana (con modos y sin duplicar), plantillas de turno y de semana, guardar una semana como plantilla, rotaciones por persona o equipo con desfase, vista previa y generación al borrador | `/consola/plantillas`, diálogos de `/consola/planificacion` |
| 2. Turno completo | Proyecto o cliente, descanso, nota, tareas con marca del trabajador, comentarios y archivos adjuntos | `/app/turno?ref=` |
| 3. Contadores | Contrato de horas con historial, contador semanal y anual, bolsa de horas con libro verificable, anualización, cierre de semana | `/consola/contadores`, `/app/turno/contadores` |
| 4. Ausencias | Catálogo de tipos por empresa, medio día, horas, repetición, planes de devengo, saldos, arrastre, festivos | `/consola/ausencias`, `/app/turno/ausencias` |
| 5. Abiertos, intercambios, necesidades, parcial | Turnos abiertos que se piden, cesión e intercambio con aprobación, necesidades por franja con déficit o exceso en la rejilla, publicación por días | `/app/turno/abiertos`, `/app/intercambios`, panel de pendientes de la planificación |
| 6. Informe y cierre | Planificado frente a fichado por persona y semana, comprobaciones, cierre con huella, bloqueo, reapertura con motivo, CSV y Excel | `/consola/informes` |
| 7. Propuesta automática | Planificador en TypeScript con las restricciones de Timefold; se acepta, se ajusta o se descarta; nunca se publica sola | diálogo «Proponer cuadrante» |

Recorridos de navegador (Chromium, `deviceScaleFactor` 2): `scripts/e2e/rejilla/recorrido-{1-planificacion,2-horas-y-ausencias,3-trabajador}.mjs`, 14 + 11 + 12 comprobaciones. Entorno propio: `reiniciar.sh` (base `rej_app`, puertos 54600, 54601 y 3400).

## Límites conocidos

- El planificador corre solo en el navegador; las pruebas de base de datos cubren guardar, aceptar y descartar la propuesta, no el cálculo (que tiene 19 pruebas en `src/planificacion/solver/`).
- El contador anual proyecta con lo planificado y publicado hasta hoy: con pocas semanas planificadas el desfase anual sale muy negativo (es lo que hay), y la anualización no reparte horas por semana por sí sola.
- Los archivos adjuntos usan Storage; la política de `storage.objects` no se ha ejecutado contra Supabase real.
- La subida de adjuntos y los comentarios no pasan por la cola sin red del teléfono (los ids ya son idempotentes, queda cablearlo).
- El cierre de periodo es por sede y rango; no sustituye al cierre mensual de nómina del bloque NOMINA-FIRMA (ver D-REJ-8).
- La vista de línea de tiempo al estilo de `react-calendar-timeline` no se construyó: se mantiene la rejilla por persona y día.

## Segunda ronda: lo que estaba como siguiente paso, construido

Previsión de actividad (D-REJ-15), sugerencias de reemplazo (D-REJ-16), alertas de Estatuto y convenio configurables (D-REJ-14), línea de tiempo (D-REJ-20), avisos al publicar en la cola (D-REJ-18), cola sin red de tareas, comentarios y archivos (D-REJ-19), anualización repartida (D-REJ-17), cierre de nómina que envuelve al de horas (D-REJ-13) y un único Excel (D-REJ-12). Recorridos en navegador: `scripts/e2e/rejilla/recorrido-1` a `recorrido-4` (59 comprobaciones).

## Límites que quedan

- La política de Storage del cubo `adjuntos-turno` y la subida real no se han ejecutado contra Supabase de verdad, solo contra un servidor simulado.
- Los avisos se encolan; ningún correo sale de este bloque.
- La previsión es una media, no un modelo estadístico: con menos de tres semanas de histórico lo dice (confianza baja).
- Los avisos de Estatuto y convenio son orientativos y no certifican cumplimiento legal; no se han contrastado con ningún convenio concreto.
- Pendiente: partes en PDF firmables (ya en el bloque NOMINA-FIRMA) y el contraste del reparto anual con un convenio real.
- La línea de tiempo no cubre arrastrar un turno entre días distintos en la vista semanal con precisión de minuto fuera de los pasos de 15 minutos, ni lleva la fila de necesidades.
