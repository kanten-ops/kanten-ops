# Medición del costo por cliente y del rendimiento (20-12-2026)

Origen: la auditoría forense del 20-12-2026 dejó el costo marginal por cliente como NO VERIFICABLE. Esta medición cierra una parte. Se hizo **solo lectura** sobre el proyecto de ensayo `opskron-ensayo` (datos ficticios, empresa de ejemplo con 12 personas y 1.651 eventos del libro) con `scripts/ensayo/medicion_costo.py`. No escribe, no borra y no cambia nada. No es una prueba de carga con concurrencia: mide coste unitario y cómo crecen las lecturas con los datos sembrados.

## 1. Almacenamiento: barato (H, medido)

| Dato | Valor |
|---|---|
| Bytes por evento del libro, contando libro, verificación y clave de cadena | 2.074 |
| Eventos por persona y día laborable en la semilla | unos 3,9 (cálculo: 1.651 eventos, 12 personas, unas 35 jornadas) |
| Datos del libro de una persona al mes (22 jornadas) | unos 180 KB |
| Una empresa de 25 personas | unos 4,5 MB al mes y unos 54 MB al año |
| Tamaño actual de toda la base de ensayo | 50,5 MB |

El plan de pago de Supabase incluye varios gigabytes de base de datos (cifra no leída hoy, NV), de modo que el libro no es un costo relevante durante años.

**Fotos de fichaje (S, no medido).** Con 100 a 300 KB por foto, dos fotos por persona y jornada y conservación de 90 días, una empresa de 25 personas llegaría a un estado estable de unos 330 MB a 1 GB. El almacenamiento de archivos del plan de pago es holgado (NV), pero conviene medirlo con fotos reales.

## 2. Lecturas de los paneles: el cuello de botella (H, medido)

Tiempo de ejecución en el servidor, mediana de ejecuciones con el rol del administrador y RLS vigente, con 12 personas:

| Llamada | Ventana | Tiempo |
|---|---|---|
| `api.mi_perfil()` | n/a | 9,7 ms |
| `api.panel_resumen` | 2 días | 404 ms |
| `api.panel_resumen` | 8 días | 778 ms |
| `api.panel_resumen` | 30 días | 2.243 ms |
| `api.panel_resumen` | 49 días | 3.475 ms |
| `api.horas_informe` con detalle | 7 días | 404 ms |
| `api.horas_informe` con detalle | 30 días | 1.094 ms |

El tiempo crece **de forma lineal con los días de la ventana**, unos 250 ms fijos más unos 5,5 ms por persona y día. La aplicación pide 30 días por defecto.

**Extrapolación lineal (S, sin medir con más personas):**

| Personas | Tiempo estimado de `panel_resumen` a 30 días |
|---|---|
| 12 (medido) | 2,2 s |
| 25 | unos 4,4 s |
| 47 | unos 8 s |
| 250 | unos 42 s |

El rol `authenticated` de Supabase tiene `statement_timeout = 8s` (leído en el ensayo). Por tanto el panel de 30 días empezaría a fallar hacia las **45 personas** de una empresa, una cifra muy normal para limpieza o mantenimiento. La función tiene además un tope interno de 400 personas por consulta. La instancia es de la familia Micro (60 conexiones y 224 MB de memoria compartida).

## 3. Qué no se midió

La concurrencia (varias personas a la vez), el tráfico de salida, las funciones de borde bajo carga, el costo real de las fotos, la entrega periódica de webhooks, el tiempo de las cuentas de nómina y de rentabilidad con muchas personas y el comportamiento de la restauración de copias. Todo ello sigue siendo NO VERIFICABLE.

## 4. Consecuencias

1. El costo de almacenamiento por cliente es despreciable. El costo que limita el negocio es la **latencia de las lecturas**, y se arregla con ingeniería (resumen precalculado por día y persona, ventana por defecto más corta, paginación) o con una instancia mayor. Una instancia mayor cuesta dinero cada mes y alarga el margen sin resolver el crecimiento lineal.
2. Hasta resolverlo no se puede ofrecer el panel de 30 días a empresas de más de unas 40 personas sin riesgo de que el panel falle.
3. Pendiente interno 111.
