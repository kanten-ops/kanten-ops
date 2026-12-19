# Archivos de ejemplo de exportación

Los genera `node scripts/nomina-genera-ejemplos.mjs` con el código de la aplicación y un informe ficticio (`src/nomina/formatos/ejemplo-informe.ts`). Una prueba comprueba que siguen siendo idénticos a lo que genera el código.

| Archivo | Qué es | Marca del diseño |
|---|---|---|
| `generico_por_empleado.csv` | Formato propio de OpskrOn, una fila por persona, con fila de totales | V (propio, probado) |
| `generico_por_concepto.csv` | Formato propio de OpskrOn, una fila por persona y concepto | V (propio, probado) |
| `plantilla_columnas_latin1.csv` | Ejemplo de plantilla de columnas: orden propio, fechas dd/mm/aaaa, Latin-1, comillas siempre, valor fijo de empresa | V (propio, probado) |
| `a3nom_tres_campos_sin_verificar.txt` | Los tres datos que Factorial documenta para el archivo de variables de a3nom (código de empleado, código de concepto, cantidad) | NV: el orden, el separador y la cabecera se confirman con un archivo de la gestoría |
| `holded_fichaje.json` | Cuerpo de `POST /api/v2/employees/{employeeId}/times` de la API de Holded | V (documentación leída el 19-12-2026) |

Ningún archivo de un programa de nómina concreto está validado por una gestoría real.
