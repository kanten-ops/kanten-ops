# Guía para el programador revisor: libro de eventos inmutable (subetapa 1.2)

27 de noviembre de 2026. El propietario decidió que el revisor lee el libro antes de que se construya nada encima. Hasta que dé su visto bueno por escrito, la subetapa 1.3 (que usa el libro) no empieza. Lo que ya revisaron fueron tres agentes de IA, y ninguna persona técnica ha leído este código.

## Qué se le pide

Tres cosas, en este orden. Primero, decir si la fórmula del hash y el contrato del evento son los que quiere conservar, porque cambiarlos después exige una versión nueva del algoritmo y los eventos ya escritos no se reescriben. Segundo, intentar romper el aislamiento entre clientes y la inmutabilidad. Tercero, anotar lo que habría que cambiar antes de usar datos reales. Con una hora de lectura atenta de los archivos 1 a 4 suele bastar para opinar sobre el diseño.

## Qué leer, en este orden

1. `supabase/migrations/20261127000100_libro_inmutable.sql`, secciones «Fórmulas» y «Contenido del evento»: `ledger.hash_evento` y `ledger.extraer`. Pregunta clave: ¿el hash cubre todo lo que debe cubrir y nada ambiguo?
2. La misma migración, sección «Ingestión»: `ledger.ingerir` (interna) e `ledger.ingerir_evento` (API). Pregunta clave: ¿puede un usuario de un cliente escribir o leer algo de otro, o decidir su propio número de secuencia, su hora de recepción o su autor?
3. Las últimas líneas de la migración (permisos de ejecución) y el `revoke` previo. Pregunta clave: ¿solo tres funciones son ejecutables por la API?
4. `ledger.verificar_cadena` y los disparadores `solo_insercion_*` y `auditar_core`. Pregunta clave: ¿qué manipulación de un propietario pasaría inadvertida?
5. `docs/INFORME_SUBETAPA_1_2.md`, secciones «Lo que no pude comprobar» y «Riesgo que queda», y D-030 en `docs/REGISTRO_DE_DECISIONES.md`.
6. La base de la 1.1 solo en lo que el libro toca: `app.current_tenant_id()`, `app.current_rol()` y `core.trabajador`.

## Cómo ejecutarlo

Hace falta PostgreSQL 16 con pgTAP y `pg_prove`, y Node 22.

```
scripts/db-test.sh                       # 467 comprobaciones, con un PostgreSQL temporal
scripts/db-test-restauracion.sh          # volcar, restaurar y verificar el libro
scripts/db-bench-ledger.sh 10 8 50000    # concurrencia y tiempo de verificación
node --test "scripts/*.test.mjs"         # vectores y segunda implementación en Node
```

Ninguno toca una base real: todos levantan un PostgreSQL efímero con un entorno simulado de Supabase (`supabase/tests/support/supabase_stub.sql`).

## Dónde atacar

* Un usuario con rol de operario, sin segundo factor, intentando escribir un evento de otro trabajador, otro cliente, otro dispositivo o con una secuencia propia.
* Un contenido que haga que las columnas y el texto guardado digan cosas distintas, o que dos serializaciones den el mismo hash con significado distinto.
* Una función `SECURITY DEFINER` que alcance algo que el llamante no debería. Todas llevan `search_path` vacío, y una prueba lo comprueba.
* La carrera entre dos escrituras del mismo cliente y entre la creación de una partición y una escritura.
* Lo que el verificador no mira. El informe declara que reescribir la cadena entera con hashes coherentes solo lo delata una cabecera guardada fuera de la base.

## Límites ya conocidos, que no hace falta reportar

El propietario o un superusuario de la base puede saltarse disparadores y permisos. La firma del dispositivo no se verifica hasta la 1.3. La copia externa programada de cabeceras y el sellado RFC 3161 no existen todavía. El entorno es una imitación de Supabase. El procedimiento que borra eventos antiguos al cumplir la retención no está escrito.

## Qué devolver

Un archivo en `docs/` con tres listas: lo que debe cambiar antes de construir encima (bloquea la 1.3), lo que puede esperar al final con su motivo, y lo que se leyó sin objeciones. Con eso, el equipo corrige, repite las pruebas y registra la respuesta en el estado del proyecto.
