#!/usr/bin/env bash
# Genera docs/PAQUETE_REVISION_LIBRO.md: un solo archivo con instrucciones y todo lo que un revisor
# externo necesita para leer el libro inmutable (subetapa 1.2) sin acceso al repositorio.
# Uso: scripts/paquete-revision-libro.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
OUT=docs/PAQUETE_REVISION_LIBRO.md
seccion() { # $1 título, $2 archivo, $3 lenguaje
  printf '\n\n---\n\n## %s\n\nArchivo: `%s`\n\n```%s\n' "$1" "$2" "$3"
  cat "$2"
  printf '\n```\n'
}
{
cat <<'CABECERA'
# Paquete de revisión del libro de eventos inmutable (Kanten Ops, subetapa 1.2)

Fecha de generación: ver el commit que contiene este archivo. Este documento reúne en un solo archivo lo que hace falta para revisar el diseño, sin acceso al repositorio. **Es confidencial.**

## Instrucciones para quien revisa

Eres un revisor técnico de seguridad y de bases de datos. Si eres un modelo de IA, dilo en tu informe: el propietario del proyecto necesita saber que esta revisión no es la de una persona técnica, y la tuya no la sustituye.

**Contexto.** Kanten Ops es un SaaS multi-tenant para operaciones de campo. Esta pieza es el libro de eventos inmutable: una cadena SHA-256 por cliente, calculada siempre en el servidor, en PostgreSQL sobre Supabase, que registra fichajes y otros eventos y no se puede modificar sin que se note. Es lo más caro de rehacer cuando ya hay datos, porque el contrato del evento y la fórmula del hash quedan fijados por los eventos ya escritos. Todo lo probado se hizo con datos inventados sobre una imitación de Supabase, no sobre un proyecto real.

**Tu trabajo.** Intenta romperlo, no confirmarlo. No me digas que está bien salvo que hayas buscado activamente cómo fallaría y puedas decir qué intentaste. Busca en concreto:

1. Fugas entre clientes por las funciones `SECURITY DEFINER` (`ledger.ingerir_evento`, `ledger.leer_eventos`, `ledger.verificar_mi_cadena` y las internas), y escalada de privilegios o ejecución de funciones internas por los roles de la API (`anon`, `authenticated`, `service_role`).
2. Formas de que un usuario autenticado de un cliente escriba un evento con cliente, trabajador, zona, autor, secuencia, hash u hora de recepción que no le corresponden.
3. Ambigüedad en la serialización del hash (colisiones entre campos) o fallos de la fórmula, y todo lo que el hash no cubre y debería cubrir.
4. Condiciones de carrera: duplicados, huecos de secuencia, bloqueos, creación de particiones.
5. Denegación de servicio: contenidos, llamadas repetidas al verificador, rechazos que llenan tablas.
6. Lo que el verificador no detecta de una manipulación hecha con acceso de propietario.
7. Cualquier contradicción entre lo que los documentos prometen y lo que el código hace.

**Límites ya conocidos, que no hace falta reportar.** Un propietario o superusuario de la base puede saltarse disparadores y permisos (se mitiga con cabeceras publicadas fuera de la base). La firma del dispositivo se guarda y entra en el hash, pero no se verifica hasta la subetapa 1.3. La copia externa programada de cabeceras y el sellado RFC 3161 no existen todavía. El procedimiento que borra eventos antiguos al cumplir la retención no está escrito. El entorno de pruebas imita Supabase.

**Si puedes ejecutar código.** Con PostgreSQL 16 y pgTAP, los archivos de este paquete bastan para reproducir los ataques: carga primero `supabase_stub.sql`, luego la migración de la 1.1 y la de la 1.2, y los datos de `nucleo.sql`. Marca como V (reproducido) lo que hayas ejecutado y como NV lo que solo sea razonamiento.

**Qué devolver.** Un documento corto, en español, con exactamente tres listas:

1. **Lo que hay que cambiar antes de construir encima**, con severidad (alta, media, baja), descripción, cómo reproducirlo y corrección propuesta.
2. **Lo que puede esperar al final**, con el motivo.
3. **Lo que leíste sin objeciones**, diciendo qué intentaste para encontrar un fallo.

Al final, una sola línea: si firmarías el diseño del contrato del evento y de la fórmula del hash tal cual, o qué cambiarías antes. Sin adornos.

## Contenido del paquete

1. Guía del programador revisor.
2. Decisión D-030 y el informe de cierre de la subetapa 1.2.
3. Pruebas y datos de prueba de la 1.2.
4. La migración de la 1.2 (el libro).
5. La migración de la 1.1 (núcleo multi-tenant y RLS), de la que depende.
6. El entorno simulado de Supabase y los datos de la prueba de aislamiento.
7. La implementación independiente en Node de la fórmula y los vectores compartidos.
CABECERA
seccion "1. Guía del programador revisor" docs/GUIA_PROGRAMADOR_REVISOR.md markdown
seccion "2a. Informe de cierre de la subetapa 1.2" docs/INFORME_SUBETAPA_1_2.md markdown
printf '\n\n---\n\n## 2b. Decisiones D-030 y D-033\n\n'
grep -F '**D-030.' docs/REGISTRO_DE_DECISIONES.md
printf '\n'
grep -F '**D-033.' docs/REGISTRO_DE_DECISIONES.md
seccion "3a. Pruebas pgTAP de la 1.2" supabase/tests/database/03_libro_inmutable.test.sql sql
seccion "4. Migración de la 1.2: el libro" supabase/migrations/20261127000100_libro_inmutable.sql sql
seccion "5. Migración de la 1.1: núcleo multi-tenant y RLS" supabase/migrations/20261125000100_nucleo_multitenant.sql sql
seccion "6a. Entorno simulado de Supabase" supabase/tests/support/supabase_stub.sql sql
seccion "6b. Datos de prueba (nucleo.sql)" supabase/tests/database/fixtures/nucleo.sql sql
seccion "7a. Implementación de referencia en Node" scripts/ledger-ref.mjs javascript
seccion "7b. Vectores compartidos" supabase/tests/vectors/ledger_v1.json json
} > "$OUT"
echo "$OUT: $(wc -c < "$OUT") bytes, $(wc -l < "$OUT") líneas"
