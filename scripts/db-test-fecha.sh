#!/usr/bin/env bash
# Pruebas de base de datos a horas fijas del reloj del servidor, para que la fecha de Madrid y la fecha UTC no coincidan (o sí) a propósito.
# Ejecuta scripts/db-test.sh completo (o los archivos que se pasen) una vez por cada hora de la lista y falla si alguna ejecución falla.
# Necesita libfaketime (paquete faketime). Uso: scripts/db-test-fecha.sh [archivo.test.sql ...]
# Las horas deben caer entre el 10-11-2026 y el 14-01-2027: las pruebas de nómina y de horas fijan fechas de noviembre de 2026 (exigen un reloj posterior)
# y las de devengos de 11_planificacion_completa fijan enero y febrero de 2027 (fallan con un reloj posterior a esa fecha). Por eso no se barre el verano:
# para ver la hora de verano se ejecutan solo los archivos de fecha, por ejemplo
#   DB_TEST_HORAS="2026-07-15 22:30:00" scripts/db-test-fecha.sh supabase/tests/database/24_fecha_madrid_*.test.sql
# Variable DB_TEST_HORAS: horas UTC separadas por «;» (por defecto las cinco siguientes).
#   2026-12-18 23:30:00  viernes, invierno: Madrid ya está en el día siguiente (00:30)
#   2026-12-19 00:30:00  justo pasada la medianoche UTC, ambas fechas coinciden (01:30 en Madrid)
#   2026-12-19 12:00:00  mediodía, ambas fechas coinciden
#   2026-12-20 23:30:00  domingo 23:30 UTC, lunes 00:30 en Madrid: cambia también el día de la semana
#   2026-12-22 08:00:00  martes por la mañana, un día laborable cualquiera
set -uo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HORAS="${DB_TEST_HORAS:-2026-12-18 23:30:00;2026-12-19 00:30:00;2026-12-19 12:00:00;2026-12-20 23:30:00;2026-12-22 08:00:00}"
fallos=0
IFS=';' read -ra LISTA <<< "$HORAS"
for h in "${LISTA[@]}"; do
  echo "=== Reloj del servidor fijado a $h UTC ==="
  if DB_TEST_HORA="$h" "$REPO/scripts/db-test.sh" "$@" > "${TMPDIR:-/tmp}/db-test-fecha.log" 2>&1; then
    grep -E "^(Files=|Result:)" "${TMPDIR:-/tmp}/db-test-fecha.log"
  else
    fallos=$((fallos + 1))
    grep -E "^(not ok|Files=|Result:|# +Failed)" "${TMPDIR:-/tmp}/db-test-fecha.log" | head -40
  fi
done
[ "$fallos" -eq 0 ] && echo "Todas las horas pasan." || { echo "Fallan $fallos de ${#LISTA[@]} horas."; exit 1; }
