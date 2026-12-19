# Semilla de actividad del ensayo

Fecha: 19-12-2026. Esta nota explica cómo llenar de actividad sintética la «Empresa de ejemplo OpskrOn» del proyecto de ensayo `opskron-ensayo` para que los paneles de `app.opskron.com` muestren siete semanas de trabajo en vez de ceros. Todo es ficticio. Cada afirmación lleva su marca: V comprobado contra el ensayo el 19-12-2026, R razonado a partir del código, NV sin comprobar.

## 1. Cómo se usa

El generador es `scripts/ensayo/semilla_actividad.py`. Se ejecuta desde la raíz del repositorio y usa `scripts/ensayo/api.py`, que en la sesión de la nube ya está autenticado por el entorno. No necesita contraseñas ni claves, y no imprime ninguna.

```
python3 scripts/ensayo/semilla_actividad.py                 # todas las fases, unos 2 minutos
python3 scripts/ensayo/semilla_actividad.py --fases base turnos
python3 scripts/ensayo/semilla_actividad.py --en-seco       # ejecuta cada paso y lo revierte
python3 scripts/ensayo/semilla_actividad.py --fases verificar   # solo lee y enseña las cifras de los paneles
```

Antes de escribir comprueba que el proyecto se llama `opskron-ensayo`, que la empresa es la indicada y que las 12 personas tienen las sedes y roles esperados. Si algo no coincide, se niega a seguir. No borra nada, no cambia el esquema y no desactiva RLS. Las fases son `base`, `turnos`, `ausencias`, `fichajes`, `incidencias`, `rentabilidad`, `nomina`, `rondas` y `verificar`, y deben ir en ese orden la primera vez.

Es idempotente (V): una segunda ejecución completa sobre la base ya sembrada no cambió el recuento de las 32 tablas implicadas. Hay dos reglas al repetirla. «Hoy» puede avanzar, pero hay que mantener el mismo `--desde`, porque el número de orden de cada evento en la cadena de su aparato depende del primer día. Y las horas pasadas que ya evaluó la fase `incidencias` no se vuelven a evaluar, porque reevaluar el pasado cierra por error las incidencias posteriores.

## 2. Qué siembra

Va del 1 de noviembre al 19 de diciembre de 2026 (los paneles piden 30 días; el mes anterior entero permite cerrar la nómina) y se apoya en las funciones del servidor, sin insertar hashes ni eventos a mano.

| Qué | Cifra | Cómo entra |
|---|---|---|
| Fichajes de entrada y salida | 394 entradas y 383 salidas, más 5 salidas de corrección | `fich.fichar_interno`, que llama a `ledger.ingerir` y calcula el hash encadenado |
| Pausas | 427 (180 comidas y 188 descansos no pagados, 59 gestiones pagadas) | misma función, con el motivo de cada pausa |
| Turnos publicados | 484 en dos cuadrantes (Madrid 278, Las Palmas 206), hasta el 31-12 | `api.poner_turno` y `horario.publicar` |
| Ausencias aprobadas | 4 (dos vacaciones, dos permisos retribuidos), dos en vigor hoy | `api.solicitar_ausencia` y `api.decidir_ausencia` |
| Incidencias | 76 (5 abiertas, 70 resueltas, 1 justificada) | `pausas.evaluar` a las horas pasadas, `api.pausas_resolver` |
| Correcciones de salida | 5, propuestas por la supervisión y aprobadas por la administración | `l1.proponer_correccion` y `l1.decidir_correccion` |
| Clientes, servicios y tarifas | 5 clientes, 5 servicios (3 por hora, 2 con cuota fija mensual), 5 tarifas | `api.horas_guardar_*` |
| Costes por hora | 13, uno por persona más una subida | `api.horas_guardar_coste` |
| Facturado del mes anterior | 4 importes, uno por servicio salvo el hotel, calculados desde el informe de horas | `api.horas_guardar_facturado` |
| Nómina | periodo 01-11 a 30-11 cerrado con 12 líneas y 101.666 minutos congelados, y el de diciembre abierto | `api.nomina_crear_periodo` y `api.nomina_cerrar` |
| Informes por sede | los dos del mes anterior cerrados, sin cambios tras el cierre | `api.cerrar_periodo` |
| Rondas | 2 rutas de 4 puntos, 6 rondas de hoy, 15 lecturas, 4 alertas abiertas | `api.ron_*` |
| Terminales | 4 activos, uno sin contacto en 52 horas | inserción directa, sin función de alta |
| Sedes | coordenadas ficticias del centro de Madrid y de Las Palmas | `api.editar_sede` |

El libro de eventos verifica entero con `ledger.verificar_cadena`: 1.651 eventos de la empresa, 0 discrepancias (V).

## 3. Cómo reconocer lo sembrado

Los eventos del libro llevan «semilla_actividad_sintetica» en `trust_reasons` del contenido (las lecturas de ronda y las correcciones no, pero se reconocen por su ronda y su motivo). Los turnos llevan la nota «Semilla sintética de actividad del ensayo». Los códigos de cliente y servicio empiezan por `SEM-`, las referencias de factura por `SEM-F`, las rutas, los puntos y los terminales llevan «(semilla)» en el nombre y los periodos de nómina también. Los comentarios de las incidencias resueltas terminan en «(semilla sintética)».

## 4. Lo que se ve en los paneles

Las cifras salen de las mismas funciones y vistas que usa la aplicación, ejecutadas con el token del administrador y RLS activa (V, `--fases verificar`). El panel en vivo da 12 trabajadores, 3 presentes (2 en Las Palmas, 1 en Madrid), 3 entradas y 1 salida hoy, 1.623,6 horas trabajadas frente a 1.646 planificadas en 30 días, 2 ausencias hoy, 5 incidencias abiertas (una sin salida, una sin entrada, una sin descanso y dos pausas excedidas), 4 alertas de ronda abiertas y 4 terminales activos de los que uno lleva más de 24 horas sin contacto. La rentabilidad de los últimos 30 días calcula ingreso, coste y margen de cinco servicios y deja una alerta por exceso de horas (mantenimiento de zonas comunes, con margen casi nulo), dos por defecto y las horas sin servicio de administración y despacho, con margen negativo. La API pública devolvería 229 tramos válidos de fichajes en 30 días, 12 líneas de horas del periodo cerrado y 4 ausencias aprobadas (equivalentes calculados con las mismas funciones, NV con una clave real).

## 5. Hallazgos con datos reales

La actividad realista dejó a la vista cuatro comportamientos que conviene revisar. Los cuatro quedaron corregidos el 19-12-2026 en la migración `20270136000100` (D-114): ver la nota que sigue a la lista. Los apartados describen el comportamiento anterior a la corrección.

1. **«Presentes ahora» cuenta a quien dejó la salida sin fichar hace dos días (V).** `api.panel_resumen` dice que mira los tramos abiertos de las últimas 24 horas, pero `l1.tramos` devuelve siempre el último tramo abierto de la ventana ampliada en dos días, sin comprobar cuándo empezó. En el ensayo, una persona de Las Palmas con la entrada del 17-12 a las 07:55 y sin salida aparece hoy como presente. Se arregla filtrando por la hora de inicio o con el límite `jornada_max_abierta_h`.
2. **Tras una jornada sin salida no se puede cerrar una pausa al día siguiente (V).** Con la entrada del día anterior sin cerrar, `pausas.tramos_pausa` asocia las pausas a la entrada vieja y `pausas.estado_en` no encuentra la pausa abierta: el fin de pausa se rechaza con `sin_pausa_abierta` y la pausa queda sin cerrar. Por eso la semilla no pone pausas el día después de una jornada sin salida.
3. **La incidencia de salida olvidada se cierra sola con un texto falso (V).** Cuando la persona vuelve a fichar la entrada, `pausas.evaluar` da por resuelta la incidencia «sin salida» con el comentario «Resuelta sola: la jornada ya tiene salida», aunque no hay salida. Esas horas no computan en el informe y la administración ya no ve la incidencia. La semilla corrige cinco con una salida aprobada por una segunda persona.
4. **Reevaluar una hora pasada cierra incidencias posteriores (V).** `pausas.evaluar(tenant, hora)` resuelve las de turno o salida cuya hora de referencia es posterior a 34 horas antes de la hora que se le pasa, y eso incluye las que son posteriores a esa hora. Solo afecta a quien llame a la función con horas pasadas, como esta semilla, que lo evita.

**Corregidos el 19-12-2026 (D-114).** La migración `20270136000100_correcciones_presentes_pausas_incidencias.sql` corrige los cuatro puntos con `create or replace`, sin editar ninguna migración aplicada y sin tocar el libro. (1) El panel solo cuenta como presente una jornada abierta que empezó dentro del límite de jornada abierta de la empresa (`jornada_max_abierta_h`, 14 horas por defecto); la jornada abandonada sigue como incidencia «sin salida». (2) Las pausas cuelgan de la jornada en la que ocurrieron, de modo que se puede cerrar una pausa el día después de una jornada sin salida. (3) La incidencia «sin salida» solo se cierra sola con una salida de esa jornada o una corrección aprobada, y el texto lo dice. (4) Reevaluar una hora pasada ya no cierra incidencias de instantes posteriores.

**Qué reaplicar al ensayo.** (a) Aplicar `20270136000100` después de `20270135000200`; no hay variables ni funciones de borde nuevas. (b) Con la migración aplicada, ejecutar `select pausas.evaluar(<empresa del ensayo>, null)` una vez: la incidencia «sin salida» de la persona de Las Palmas con la entrada del 17-12 seguirá abierta y dejará de contarse como presente, y las jornadas que terminaron porque llegó otra entrada registrarán su incidencia. (c) Las cinco incidencias «sin salida» que la semilla corrigió con una salida aprobada por una segunda persona conservan su cierre; las que se cerraron solas con el texto «la jornada ya tiene salida» antes de la corrección no se reabren solas, y si se quiere comprobar el defecto resuelto en pantalla hay que reabrirlas desde la consola. El guion de siembra es idempotente y no borra nada, de modo que repetirlo no las reabre. (d) Las dos reglas de la sección 1 que nacían de estos defectos (no poner pausas el día después de una jornada sin salida y no reevaluar horas pasadas) dejan de ser necesarias con la migración aplicada; el guion no se ha cambiado y no se ha vuelto a ejecutar contra el ensayo alojado (NV).

Además, la evaluación de incidencias deja en `avisos.cola` 54 correos en cola a las cuentas de prueba (dominio `.test`) y no encontré ningún proceso del repositorio que los envíe (R). Tampoco se pudo abrir el panel en un navegador ni ejecutar el recorrido `humo_integraciones.py`, que exige las variables `OPS_ENSAYO_CUENTAS` y `OPS_ENSAYO_SALIDA`, que el entorno no tenía (NV).

## 6. Lo que no cubre

No hay historial de rondas anterior a hoy: la función de lectura fecha con la hora del servidor y solo admite horas declaradas de las últimas 12 horas. No se han sembrado contratos de horas, porque cambiarían el contenido de los informes ya cerrados y los marcarían como modificados tras el cierre. Tampoco hay actividad de equipo, activos, visitas ni conocimiento, que no se pidió.
